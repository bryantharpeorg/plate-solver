//! US10: the plan owns motion, target edits and imaging-camera access.
//! Oracles: FR-030/039's literal refusals, the unchanged session target, and
//! the run script's mount/stack states. Comparisons are exact; state waits
//! allow 2 s on the injected clock, polled every 0.1 s in paused time.

use std::{ops::Deref, sync::Arc, time::Duration};

use axum::{body::Body, http::Request};
use finder::{
    imaging::{
        plan::{
            self,
            script::{Script as PlanScript, Scripted},
            By, Plan,
        },
        run::{script::Script, MountState},
    },
    session::Clock,
    sky::{self, Observer},
    targets,
};
use scope_node::mount::{Axis, Mount};
use serde_json::{json, Value};
use simulator::VirtualClock;

use crate::support::{goto, live, mcp, Scratch};

const PLAN: &str = "/api/imaging/plan";
const WORDS: &str = "an imaging plan is running: stop it first";

struct Rig {
    mount_rig: goto::Rig,
    script: Arc<Script>,
    _scratch: Scratch,
}

impl Deref for Rig {
    type Target = goto::Rig;

    fn deref(&self) -> &Self::Target {
        &self.mount_rig
    }
}

impl Rig {
    async fn new() -> Self {
        let mut mount_rig = goto::Rig::new(live::START, 40.0, 120.0, true).await;
        let scratch = Scratch::new("imaging-plan-guard");
        let root = scratch.0.join("imaging");
        std::fs::create_dir_all(&root).unwrap();
        let script = Script::new();
        mount_rig.state = mount_rig
            .state
            .with_imaging(root)
            .with_imaging_run_steps(script.steps())
            .with_imaging_plan();
        mount_rig.app = mcp::app(mount_rig.state.clone(), "127.0.0.1");
        mount_rig.sync().await;
        Self {
            mount_rig,
            script,
            _scratch: scratch,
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

    async fn start(&self, items: Value) -> Value {
        self.ok("PUT", PLAN, json!({"items": items})).await;
        self.ok("POST", "/api/imaging/plan/start", json!({})).await
    }

    async fn run_state(&self, expected: &str) {
        let until = self.now() + 2.0;
        loop {
            let view = self.state.imaging_runner().unwrap().view();
            if view.as_ref().is_some_and(|run| run.state == expected) {
                assert!(self.state.imaging_plan().unwrap().active());
                return;
            }
            assert!(self.now() < until, "run did not reach {expected}: {view:?}");
            self.tick().await;
        }
    }

    async fn stop(&self) {
        self.ok("POST", "/api/imaging/plan/stop", json!({"rest": false}))
            .await;
        let until = self.now() + 2.0;
        while self.state.imaging_plan().unwrap().active() {
            assert!(self.now() < until, "plan did not end");
            self.tick().await;
        }
        let view = self.ok("GET", PLAN, Value::Null).await;
        assert_eq!(view["state"], "ended");
        assert_eq!(view["ended"]["reason"], "plan_stopped");
    }

    async fn axes(&self) -> [f64; 2] {
        let mut angles = [0.0; 2];
        for (i, axis) in [Axis::Azimuth, Axis::Altitude].into_iter().enumerate() {
            angles[i] = f64::from(self.mount.state(axis).await.position) * 360.0
                / f64::from(self.mount.axes()[i].counts_per_revolution);
        }
        angles
    }

    // One 0.1 s sample: both axes report still and read within 0.1° of `before`.
    async fn holds(&self, before: [f64; 2]) {
        assert!(self.stationary().await);
        for (now, then) in self.axes().await.into_iter().zip(before) {
            assert!((now - then).abs() <= 0.1, "axis moved: {then} -> {now}");
        }
    }

    async fn tool(&self, name: &str, arguments: Value) -> Value {
        let response = mcp::send(&self.app, mcp::call(name, arguments)).await;
        assert_eq!(response.status(), 200);
        let answer = mcp::body(response).await;
        assert!(answer.get("error").is_none(), "{answer}");
        answer["result"].clone()
    }
}

fn two_items() -> Value {
    json!([{"target": "M42", "duration_s": 3600}, {"target": "M45", "until_set": true}])
}

// S1: every caller reaches the same guard before any ordinary motion refusal.
#[tokio::test(start_paused = true)]
async fn page_and_mcp_starts_and_target_changes_are_refused() {
    let rig = Rig::new().await;
    rig.start(two_items()).await;
    rig.run_state("stacking").await;
    let before = rig.ok("GET", "/api/session", Value::Null).await["target"].clone();
    for (method, path, body) in [
        ("POST", "/api/goto", Value::Null),
        ("POST", "/api/track", json!({"on": true})),
        ("POST", "/api/imaging/run", json!({})),
        ("PUT", "/api/session", json!({"target": "M1"})),
        ("PUT", "/api/session", json!({"target": null})),
        ("POST", "/api/model/second-sync", Value::Null),
    ] {
        let (status, answer) = rig.send(method, path, body).await;
        assert_eq!(status, 409, "{path}: {answer}");
        assert_eq!(answer["error"], WORDS, "{path}: {answer}");
        assert_eq!(
            rig.ok("GET", "/api/session", Value::Null).await["target"],
            before,
            "{path} changed the target"
        );
    }
    for tool in ["set_target", "set_session"] {
        let result = rig.tool(tool, json!({"target": "M1"})).await;
        assert_eq!(result["isError"], true, "{tool}: {result}");
        assert_eq!(result["content"][0]["text"], WORDS, "{tool}: {result}");
        assert_eq!(
            rig.ok("GET", "/api/session", Value::Null).await["target"],
            before
        );
    }
    // Repeating the same target under its canonical id is not a target change.
    let repeated = rig
        .ok("PUT", "/api/session", json!({"target": before["id"]}))
        .await;
    assert_eq!(repeated["target"], before);
    rig.ok("PUT", "/api/session", json!({"dead_zone": 4})).await;
    rig.stop().await;
    let changed = rig.ok("PUT", "/api/session", json!({"target": "M1"})).await;
    assert_eq!(changed["target"]["messier"], "M1");
}

// S2: only a tracker-paused run with the session's Track off gets the exception.
#[tokio::test(start_paused = true)]
async fn track_on_passes_the_plan_guard_while_the_run_waits_for_track() {
    let rig = Rig::new().await;
    rig.start(two_items()).await;
    rig.run_state("stacking").await;
    let track = rig.ok("GET", "/api/session", Value::Null).await["track"].clone();
    assert!(track.is_null() || track["state"] == "off", "{track}");
    assert!(!rig.state.imaging_plan().unwrap().waiting_for_track());
    let (status, answer) = rig.send("POST", "/api/track", json!({"on": true})).await;
    assert_eq!(status, 409);
    assert_eq!(answer["error"], WORDS);

    rig.script.set_mount(MountState::Paused {
        reason: "off".into(),
        words: "Track is off".into(),
    });
    rig.run_state("paused_by_tracker").await;
    assert!(rig.state.imaging_plan().unwrap().waiting_for_track());
    // MCP Track here still meets the run's own refusal, beyond the plan guard.
    let result = rig
        .tool("set_tracking", json!({"on": true, "here": true}))
        .await;
    assert_eq!(result["isError"], true, "{result}");
    assert_eq!(
        result["content"][0]["text"],
        "an imaging run is already running"
    );
    let (status, answer) = rig.send("POST", "/api/track", json!({"on": true})).await;
    assert_ne!(answer["error"], WORDS, "{status}: {answer}");
    assert_eq!(status, 200, "{answer}");
    let track = rig.ok("GET", "/api/session", Value::Null).await["track"].clone();
    assert!(track.is_object(), "{track}");
    assert_ne!(track["state"], "off", "{track}");
    rig.stop().await;
}

// S3: the real camera's two doors enforce the plan before camera/lease checks.
#[tokio::test(start_paused = true)]
async fn camera_is_reserved_while_waiting_and_allows_the_runs_handoffs() {
    let rig = Rig::new().await;
    let place = targets::find("M3").unwrap().at(rig.now());
    assert!(
        sky::alt_az(
            place.ra_deg,
            place.dec_deg,
            &Observer {
                lat: 40.0,
                lon: -75.0,
                time: rig.now(),
            },
        )
        .0 < 16.0
    );
    rig.start(json!([{"target": "M3", "duration_s": 3600}]))
        .await;
    // Let the plan's first poll establish the wait, rather than assuming it.
    rig.tick().await;
    let view = rig.ok("GET", PLAN, Value::Null).await;
    assert_eq!(view["state"], "waiting");
    assert_eq!(view["current"], Value::Null);
    assert!(rig.state.imaging_runner().unwrap().view().is_none());
    let imaging = rig.state.imaging().unwrap();
    for holder in [
        "the focus aid",
        "the stack",
        "a set of darks or flats",
        "the finder alignment",
    ] {
        let error = imaging.lease(holder).expect_err("plan must refuse lease");
        assert_eq!(error.status, 409, "{holder}");
        assert_eq!(error.message, WORDS, "{holder}");
    }
    // The run's lease is allowed even during the wait. Its presence must not
    // replace the plan's words with an ordinary held-camera refusal.
    let run_lease = imaging.lease("the imaging run").unwrap();
    let error = imaging.lease("the stack").unwrap_err();
    assert_eq!(error.message, WORDS);
    for path in ["/api/imaging/frame", "/api/imaging/preview"] {
        let response = mcp::send(&rig.app, Request::post(path).body(Body::empty()).unwrap()).await;
        assert_eq!(response.status(), 409);
        assert_eq!(mcp::body(response).await["error"], WORDS);
    }
    drop(run_lease);
    rig.stop().await;
    drop(imaging.lease("the stack").unwrap());

    rig.start(two_items()).await;
    rig.run_state("stacking").await;
    for holder in ["the focus aid", "the stack", "the imaging run"] {
        drop(imaging.lease(holder).unwrap());
    }
    let error = imaging
        .lease("a set of darks or flats")
        .expect_err("only the run and its handoffs may lease the camera");
    assert_eq!(error.status, 409);
    assert_eq!(error.message, WORDS);
    rig.stop().await;
    drop(imaging.lease("the stack").unwrap());
}

// US6-S5: a plan that waits holds every motion start but the plan's own: five MCP
// tools and the page's nudge each answer the guard's words, and nothing moves.
#[tokio::test(start_paused = true)]
async fn a_waiting_plan_refuses_the_mcp_motion_starts_and_the_pages_nudge() {
    let rig = Rig::new().await;
    rig.start(json!([{"target": "M3", "duration_s": 3600}]))
        .await;
    rig.tick().await;
    let view = rig.ok("GET", PLAN, Value::Null).await;
    assert_eq!(view["state"], "waiting");
    assert_eq!(view["current"], Value::Null);
    assert!(rig.state.imaging_runner().unwrap().view().is_none());
    let before = rig.axes().await;
    let nudge = json!({"direction": "up", "step": "fine", "view": "mount"});
    for (name, arguments) in [
        ("goto_target", json!({})),
        ("start_imaging_run", json!({})),
        (
            "move_axis",
            json!({"axis": "altitude", "deg_per_s": 0.5, "duration_s": 5.0}),
        ),
        (
            "goto_axis_position",
            json!({"axis": "azimuth", "position": 10_000}),
        ),
        ("nudge", nudge.clone()),
    ] {
        let result = rig.tool(name, arguments).await;
        assert_eq!(result["isError"], true, "{name}: {result}");
        assert_eq!(result["content"][0]["text"], WORDS, "{name}: {result}");
        // A second apart, as the moving tools' rate limit asks; sampled every 0.1 s.
        for _ in 0..10 {
            rig.tick().await;
            rig.holds(before).await;
        }
    }
    let (status, answer) = rig.send("POST", "/api/mount/nudge", nudge).await;
    assert_eq!(status, 409, "{answer}");
    assert_eq!(answer["error"], WORDS, "{answer}");
    for _ in 0..10 {
        rig.tick().await;
        rig.holds(before).await;
    }
    rig.stop().await;
}

// US6-S6: the plan's own scripted parts; a plan is active while paused and while
// resting, and not once ended. Oracles: literal times of the scripted runs.
struct PlanRig {
    clock: Arc<dyn Clock>,
    script: Arc<PlanScript>,
    plan: Arc<Plan>,
}

impl PlanRig {
    fn new() -> Self {
        let clock: Arc<dyn Clock> = Arc::new(live::ConsoleClock(VirtualClock::new(live::START)));
        let script = PlanScript::new(
            clock.clone(),
            live::START + 30_000.0,
            live::START + 34_000.0,
        );
        let plan = Plan::new(script.steps(), clock.clone());
        plan.set(plan::validate(&json!({"items": two_items()})).unwrap())
            .unwrap();
        Self {
            clock,
            script,
            plan,
        }
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    async fn until(&self, seconds: f64) {
        let left = live::START + seconds - self.clock.now();
        assert!(left >= 0.0, "{left} s behind");
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }
}

fn subs_failing_after(seconds: f64) -> Scripted {
    Scripted::Ends {
        lead_s: seconds,
        stack_s: 0.0,
        reason: "subs_failing",
        subs: 0,
        saved: false,
    }
}

#[tokio::test(start_paused = true)]
async fn a_plan_is_active_while_paused_and_while_resting_and_not_once_ended() {
    // Two runs ending subs_failing 300 s after their starts pause the plan at T + 600.
    let first = PlanRig::new();
    first.script.push(subs_failing_after(300.0));
    first.script.push(subs_failing_after(300.0));
    first.plan.start(By::Page).await.unwrap();
    first.until(602.0).await;
    assert_eq!(first.view()["state"], "paused", "{}", first.view());
    assert!(first.plan.active());
    // The pause lasts 900 s before its retry: sampled on the way, it stays active.
    for seconds in [700.0, 800.0, 890.0] {
        first.until(seconds).await;
        assert_eq!(first.view()["state"], "paused", "{}", first.view());
        assert!(first.plan.active());
    }

    // A run that stacks until stopped and takes 20 s to end after stop_run.
    let second = PlanRig::new();
    second.script.set_save_delay(20.0);
    second.script.push(Scripted::Stacks { lead_s: 120.0 });
    second.plan.start(By::Page).await.unwrap();
    second.until(122.0).await;
    assert_eq!(second.view()["state"], "running", "{}", second.view());
    assert!(second.plan.active());
    assert_eq!(second.plan.stop(true).unwrap().state, "resting");
    // Sampled every second: active exactly while the plan has not ended, and the
    // wait for the run's save is seen as resting, not skipped.
    let mut resting = 0;
    for seconds in 123..=170 {
        second.until(f64::from(seconds)).await;
        let view = second.view();
        let ended = view["state"] == "ended";
        assert_eq!(second.plan.active(), !ended, "at T + {seconds}: {view}");
        if view["state"] == "resting" {
            resting += 1;
        }
    }
    assert!(resting >= 15, "resting for {resting} s only");
    let view = second.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "plan_stopped", "{view}");
    assert!(!second.plan.active());
}
