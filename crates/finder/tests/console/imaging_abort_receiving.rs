//! 107 US1: stopping while a photo arrives frees the camera. Oracles: the
//! console's own view over its routes, and the photo's id and state as literal
//! values. The photo is paced so that its transfer can be stopped at many
//! moments, under tokio's paused clock.

use std::{path::Path, sync::Arc, time::Duration};

use axum::{http::StatusCode, Router};
use finder::{session::Session, AppState};
use scope_link::memory;
use scope_node::Settings;
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode};

use crate::support::{live as support, Scratch};

const VIEW: &str = "/api/imaging";
const FRAME: &str = "/api/imaging/frame";
const ABORT: &str = "/api/imaging/abort";
/// The simulated camera's frame.
const BYTES: u64 = 2_031_984;

/// The console with the simulated imaging camera, as in `imaging_frames`,
/// paced at 64 KiB/s: a transfer takes about 28 s.
async fn console_rig(root: &Path) -> Router {
    let sim = support::sim();
    sim.connect_mount(SimMount::new(sim.clock().clone()));
    sim.push_to(50.0, 120.0);
    let node = Arc::new(
        SimNode::new(sim.clone(), "test-token", Settings::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500)),
    );
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address": "scope.local:1", "token": "test-token"},
                "site": {"lat_deg": 40, "lon_deg": -75}
            }))
            .unwrap(),
            support::START,
        )
        .unwrap();
    let transport = finder::link::Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            let service = node.service();
            tokio::spawn(async move {
                memory::serve_routes_on(server, service.routes())
                    .await
                    .unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    let state = AppState::shared(support::DB.clone(), finder::samples::Samples::default())
        .with_session(session)
        .with_clock(Arc::new(support::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_imaging(root);
    let app = finder::router(state);
    wait_until(&app, |view| view["state"] == "ready").await;
    let (status, _) = support::request(
        &app,
        "PUT",
        "/api/imaging/settings",
        json!({"exposure_ms": 200, "forward_kib_per_s": 64}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    app
}

async fn view(app: &Router) -> Value {
    support::request(app, "GET", VIEW, json!(null)).await.1
}

/// Read `GET /api/imaging` every 100 ms until `check` holds, for at most 60 s.
async fn wait_until(app: &Router, check: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..600 {
        let view = view(app).await;
        if check(&view) {
            return view;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!(
        "imaging never reached the awaited state: {}",
        view(app).await
    );
}

/// Ask for a photo, which must be accepted as photo `id`.
async fn take(app: &Router, id: u64) {
    let (status, answer) = support::request(app, "POST", FRAME, json!(null)).await;
    assert_eq!(status, StatusCode::OK, "{answer}");
    assert_eq!(answer["frame"]["id"], json!(id), "{answer}");
}

/// US1-S5.
#[tokio::test(start_paused = true)]
async fn a_photo_stopped_at_any_moment_of_its_transfer_frees_the_camera() {
    let scratch = Scratch::new("imaging-abort-receiving");
    let app = console_rig(&scratch.0.join("imaging")).await;
    for round in 0..20_u64 {
        let id = round + 1;
        take(&app, id).await;
        wait_until(&app, |view| view["frame"]["state"] == "receiving").await;
        tokio::time::sleep(Duration::from_millis(round * 1_300)).await;
        assert_eq!(view(&app).await["frame"]["state"], "receiving", "{round}");

        let (status, _) = support::request(&app, "POST", ABORT, json!(null)).await;
        assert_eq!(status, StatusCode::OK);
        tokio::time::sleep(Duration::from_secs(1)).await;
        let frame = view(&app).await["frame"].clone();
        assert_eq!(frame["id"], json!(id), "{frame}");
        assert_eq!(frame["state"], "aborted", "{frame}");
    }
    take(&app, 21).await;
}

/// US1-S6.
#[tokio::test(start_paused = true)]
async fn a_photo_nobody_stops_is_saved() {
    let scratch = Scratch::new("imaging-abort-receiving-saved");
    let root = scratch.0.join("imaging");
    let app = console_rig(&root).await;
    take(&app, 1).await;

    let view = wait_until(&app, |view| view["frame"]["state"] == "saved").await;
    let frame = &view["frame"];
    assert_eq!(frame["bytes"], json!(BYTES), "{frame}");
    assert_eq!(frame["received"], json!(BYTES), "{frame}");
    assert_eq!(frame["file"], "frames/2026-01-16/000001.fits", "{frame}");
    // One 2,880-byte block of header, then the samples in whole blocks.
    let file = std::fs::metadata(root.join("frames/2026-01-16/000001.fits")).unwrap();
    assert_eq!(file.len(), 2_880 + BYTES.div_ceil(2_880) * 2_880);
}
