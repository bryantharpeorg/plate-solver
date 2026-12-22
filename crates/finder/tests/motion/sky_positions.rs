//! 094 US1-S8–S11: GoTo, Track, an imaging run and the imaging plan take a sky
//! position. Oracles: `M42 34' W 20' N`'s place worked out by adding tangent-plane
//! vectors outside the code under test, the simulator's true directions, axes and
//! imaging centre, and the spec's literal words. Time is injected and paused.
use std::{ops::Deref, sync::Arc};

use finder::imaging::run::script::Script;
use scope_node::mount::{Axis, Mount};
use serde_json::{json, Value};

use crate::support::{goto, live, Scratch};

const OFFSET: &str = "M42 34' W 20' N";
/// J2000 degrees of `OFFSET`; M42 itself is 39′ away.
const PLACE: (f64, f64) = (83.24980, -5.05609);

async fn positions(rig: &goto::Rig) -> [i32; 2] {
    [
        rig.mount.state(Axis::Azimuth).await.position,
        rig.mount.state(Axis::Altitude).await.position,
    ]
}

#[tokio::test(start_paused = true)]
async fn goto_goes_to_an_offset_from_m42() {
    let rig = goto::Rig::new(live::START, 40.0, 120.0, true).await;
    rig.sync().await;
    rig.target(OFFSET);
    let (status, body) = rig.call("/api/goto", false).await;
    assert_eq!(status, 200, "{body}");
    let progress = rig.finish(None, false).await;
    // `finish` returns on the sample that first reads the GoTo ended, with no
    // time passed since: the eyepiece is where the GoTo left it.
    let truth = rig.sim.telescope().eyepiece;
    let end = progress.last().unwrap();
    assert_eq!(end["state"], "done", "{end}");
    assert_eq!(end["target_id"], OFFSET, "{end}");
    let off = super::centre::sep((truth.ra, truth.dec), PLACE);
    assert!(off <= 60.0, "{off} arcsec from the place");
}

#[tokio::test(start_paused = true)]
async fn track_refuses_a_position_below_the_horizon_without_moving() {
    let rig = goto::Rig::new(live::START, 40.0, 120.0, true).await;
    rig.sync().await;
    rig.target("12h -60d");
    assert!(rig.stationary().await);
    let before = positions(&rig).await;
    let (status, body) = live::request(&rig.app, "POST", "/api/track", json!({"on": true})).await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(body["error"], "12h00m00.0s -60d00m00s is below the horizon");
    for _ in 0..50 {
        rig.tick().await;
        assert!(rig.stationary().await);
        assert_eq!(positions(&rig).await, before);
    }
}

#[tokio::test(start_paused = true)]
async fn an_imaging_run_centres_on_an_offset() {
    let rig = super::centre::Rig::new(17.0).await;
    let view = rig
        .call("PUT", "/api/session", json!({"target": OFFSET}))
        .await;
    assert_eq!(view["target"]["id"], OFFSET);
    rig.call("POST", "/api/imaging/run", json!({})).await;
    let view = rig
        .wait("/api/imaging", |v| {
            matches!(v["run"]["state"].as_str(), Some("stacking" | "ended"))
        })
        .await;
    assert_eq!(view["run"]["state"], "stacking", "{view}");
    let off = rig.off(PLACE);
    assert!(off <= 110.0, "{off} arcsec from the place");
}

const PLAN: &str = "/api/imaging/plan";

struct PlanRig {
    mount_rig: goto::Rig,
    _script: Arc<Script>,
    scratch: Scratch,
}

impl Deref for PlanRig {
    type Target = goto::Rig;

    fn deref(&self) -> &Self::Target {
        &self.mount_rig
    }
}

impl PlanRig {
    /// `imaging_plan.rs`'s rig, keeping the plan in a file so its hours show.
    async fn new() -> Self {
        let mut mount_rig = goto::Rig::new(live::START, 40.0, 120.0, true).await;
        let scratch = Scratch::new("sky-position-plan");
        let root = scratch.0.join("imaging");
        std::fs::create_dir_all(&root).unwrap();
        let script = Script::new();
        mount_rig.state = mount_rig
            .state
            .with_imaging(root)
            .with_imaging_run_steps(script.steps())
            .with_imaging_plan_file(scratch.0.join("imaging-plan.json"));
        mount_rig.app = finder::router(mount_rig.state.clone());
        mount_rig.sync().await;
        Self {
            mount_rig,
            _script: script,
            scratch,
        }
    }

    async fn send(&self, method: &str, path: &str, body: Value) -> (u16, Value) {
        let (status, answer) = live::request(&self.app, method, path, body).await;
        (status.as_u16(), answer)
    }

    async fn ok(&self, method: &str, path: &str, body: Value) -> Value {
        let (status, answer) = self.send(method, path, body).await;
        assert_eq!(status, 200, "{answer}");
        answer
    }

    async fn current(&self) -> Value {
        for _ in 0..20 {
            let view = self.ok("GET", PLAN, Value::Null).await;
            if !view["current"].is_null() {
                return view;
            }
            self.tick().await;
        }
        panic!("no run began: {}", self.ok("GET", PLAN, Value::Null).await);
    }

    fn saved(&self) -> Value {
        let file = self.scratch.0.join("imaging-plan.json");
        serde_json::from_slice(&std::fs::read(file).unwrap()).unwrap()
    }
}

#[tokio::test(start_paused = true)]
async fn an_imaging_plan_runs_an_offset_and_guards_it() {
    let rig = PlanRig::new().await;
    rig.ok(
        "PUT",
        PLAN,
        json!({"items": [{"target": "m42 20'n 34'w", "duration_s": 3600}]}),
    )
    .await;
    rig.ok("POST", "/api/imaging/plan/start", json!({})).await;
    let view = rig.current().await;
    assert_eq!(view["items"][0]["name"], OFFSET, "{view}");
    let saved = rig.saved();
    assert!(
        !saved["items"][0]["spans"].as_array().unwrap().is_empty(),
        "{saved}"
    );
    let session = rig.ok("GET", "/api/session", Value::Null).await;
    assert_eq!(session["target"]["id"], OFFSET, "{session}");

    rig.ok("PUT", "/api/session", json!({"target": OFFSET}))
        .await;
    let (status, answer) = rig
        .send("PUT", "/api/session", json!({"target": "M42 34' E"}))
        .await;
    assert_eq!(status, 409, "{answer}");
    assert_eq!(answer["error"], "an imaging plan is running: stop it first");
    rig.ok("POST", "/api/stop", Value::Null).await;
}
