//! An Abort ends only its own photo. The camera takes 8 s to answer an abort,
//! so the console gives up at 5 s, by when another photo may be the latest.
//! Oracles: the console's own answers over its routes, with the photo's id and
//! state as literal values, and the file on disk. All timing uses injected
//! paused Tokio time.

use std::{sync::Arc, time::Duration};

use axum::{http::StatusCode, Router};
use scope_node::{
    clock::NodeClock,
    imaging::{
        synthetic::SyntheticImagingCamera, Exposure, ImagingCamera, ImagingFrame, ImagingFuture,
        ImagingInfo, ImagingSettings, ImagingStatus,
    },
};
use serde_json::{json, Value};
use simulator::VirtualClock;
use tokio::{
    task::JoinHandle,
    time::{self, Instant},
};

use crate::{
    stack_loop::{stand_in_rig, Rig, ScriptedSolver},
    support::live as support,
};

const VIEW: &str = "/api/imaging";
const FRAME: &str = "/api/imaging/frame";
const ABORT: &str = "/api/imaging/abort";
const SETTINGS: &str = "/api/imaging/settings";

/// The synthetic camera, but slow to answer an abort and, when `large`, with a
/// photo big enough to be seen arriving.
struct SlowCamera {
    camera: SyntheticImagingCamera,
    large: bool,
}

impl ImagingCamera for SlowCamera {
    fn describe(&self) -> ImagingFuture<'_, ImagingInfo> {
        self.camera.describe()
    }

    fn status(&self) -> ImagingFuture<'_, ImagingStatus> {
        self.camera.status()
    }

    fn apply<'a>(&'a self, settings: &'a ImagingSettings) -> ImagingFuture<'a, ImagingSettings> {
        self.camera.apply(settings)
    }

    fn expose<'a>(&'a self, exposure: &'a Exposure) -> ImagingFuture<'a, ImagingFrame> {
        Box::pin(async move {
            let mut frame = self.camera.expose(exposure).await?;
            if self.large {
                (frame.width, frame.height) = (1024, 1024);
                frame.samples = vec![0; 2_097_152];
            }
            Ok(frame)
        })
    }

    fn abort(&self) -> ImagingFuture<'_, ()> {
        Box::pin(async move {
            time::sleep(Duration::from_secs(8)).await;
            self.camera.abort().await
        })
    }
}

struct NodeTime(VirtualClock);

impl NodeClock for NodeTime {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}

/// A console on the slow camera, with photo 1 of 2 s asked for and its Abort
/// sent 1.5 s into it, still waiting for the camera.
async fn aborting(name: &str, large: bool) -> (Rig, JoinHandle<(Duration, Value)>) {
    let camera = SlowCamera {
        camera: SyntheticImagingCamera::new(Arc::new(NodeTime(VirtualClock::new(support::START)))),
        large,
    };
    let rig = stand_in_rig(name, ScriptedSolver::new(), Some(Box::new(camera))).await;
    let forward = large.then_some(64);
    edit(
        &rig.app,
        json!({"exposure_ms": 2000, "forward_kib_per_s": forward}),
    )
    .await;
    take(&rig.app, 1).await;
    time::sleep(Duration::from_millis(1500)).await;
    let app = rig.app.clone();
    let abort = tokio::spawn(async move { abort(&app).await });
    (rig, abort)
}

async fn edit(app: &Router, settings: Value) {
    let (status, view) = support::request(app, "PUT", SETTINGS, settings).await;
    assert_eq!(status, StatusCode::OK, "{view}");
}

/// Ask for a photo, which must be accepted as photo `id`.
async fn take(app: &Router, id: u64) {
    let (status, view) = support::request(app, "POST", FRAME, Value::Null).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    assert_eq!(view["frame"]["id"], id, "{view}");
    assert_eq!(view["frame"]["state"], "exposing", "{view}");
}

/// Send an Abort: how long its answer took, and the answer, which must be 200.
async fn abort(app: &Router) -> (Duration, Value) {
    let sent = Instant::now();
    let (status, view) = support::request(app, "POST", ABORT, Value::Null).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    (sent.elapsed(), view)
}

/// Read the view every 100 ms until photo `id` reads `state`, for at most 60 s.
async fn wait_frame(app: &Router, id: u64, state: &str) -> Value {
    let mut last = Value::Null;
    for _ in 0..600 {
        last = support::request(app, "GET", VIEW, Value::Null).await.1;
        if last["frame"]["id"] == id && last["frame"]["state"] == state {
            return last["frame"].clone();
        }
        time::sleep(Duration::from_millis(100)).await;
    }
    panic!("photo {id} never read {state}: {last}");
}

fn gave_up(elapsed: Duration) {
    assert!(
        (Duration::from_millis(5000)..=Duration::from_millis(5100)).contains(&elapsed),
        "answered after {elapsed:?}, expected 5000..=5100 ms"
    );
}

/// T1: the aborted photo is saved while its Abort still waits.
#[tokio::test(start_paused = true)]
async fn an_abort_that_gives_up_leaves_the_photo_started_after_a_saved_one() {
    let (rig, first) = aborting("abort-later-saved", false).await;
    wait_frame(&rig.app, 1, "saved").await;
    edit(&rig.app, json!({"exposure_ms": 10000})).await;
    take(&rig.app, 2).await;
    assert!(!first.is_finished(), "the Abort must still be waiting");

    let (elapsed, answer) = first.await.unwrap();
    gave_up(elapsed);
    assert_eq!(answer["frame"]["id"], 2, "{answer}");
    assert_eq!(answer["frame"]["state"], "exposing", "{answer}");
    let frame = wait_frame(&rig.app, 2, "saved").await;
    let file = frame["file"].as_str().expect("the saved photo's file");
    assert!(rig.root.join(file).is_file(), "{frame}");
}

/// T2: the photo the Abort was meant for is still arriving, so it is ended.
#[tokio::test(start_paused = true)]
async fn an_abort_that_gives_up_ends_its_own_photo_while_it_arrives() {
    let (rig, first) = aborting("abort-later-arriving", true).await;
    wait_frame(&rig.app, 1, "receiving").await;
    assert!(!first.is_finished(), "the Abort must still be waiting");

    let (elapsed, answer) = first.await.unwrap();
    gave_up(elapsed);
    assert_eq!(answer["frame"]["id"], 1, "{answer}");
    assert_eq!(answer["frame"]["state"], "aborted", "{answer}");
}

/// T3: a second Abort ends the arriving photo while the first still waits.
#[tokio::test(start_paused = true)]
async fn an_abort_that_gives_up_leaves_the_photo_started_after_a_second_abort() {
    let (rig, first) = aborting("abort-later-second", true).await;
    wait_frame(&rig.app, 1, "receiving").await;
    let (_, second) = abort(&rig.app).await;
    assert_eq!(second["frame"]["id"], 1, "{second}");
    assert_eq!(second["frame"]["state"], "aborted", "{second}");
    edit(&rig.app, json!({"exposure_ms": 10000})).await;
    take(&rig.app, 2).await;
    assert!(
        !first.is_finished(),
        "the first Abort must still be waiting"
    );

    let (elapsed, answer) = first.await.unwrap();
    gave_up(elapsed);
    assert_eq!(answer["frame"]["id"], 2, "{answer}");
    assert_eq!(answer["frame"]["state"], "exposing", "{answer}");
}
