//! US5: console routes over the real session and GoTo, with scripted imaging runs.
//! Oracles: the specified dawn, sky altitude around a rise, recorded run calls,
//! and the simulator's axes and true direction. Time is injected and paused;
//! polls are 0.1 s, route/run tolerances 2 s, rest 120 s, and stillness 0.1°.

use std::{ops::Deref, sync::Arc};

use axum::{body::Body, http::Request};
use finder::{
    imaging::run::{script::Script, Ending, MountState},
    sky::{self, Observer},
    targets,
};
use scope_node::mount::{Axis, Mount};
use serde_json::{json, Value};
use tower::ServiceExt;

use crate::support::{goto, live, Scratch};

const PLAN: &str = "/api/imaging/plan";
const START: &str = "/api/imaging/plan/start";
const STOP: &str = "/api/imaging/plan/stop";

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
        let scratch = Scratch::new("imaging-plan");
        let root = scratch.0.join("imaging");
        std::fs::create_dir_all(&root).unwrap();
        let script = Script::new();
        mount_rig.state = mount_rig
            .state
            .with_imaging(root)
            .with_imaging_run_steps(script.steps())
            .with_imaging_plan();
        mount_rig.app = finder::router(mount_rig.state.clone());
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

    async fn plan(&self) -> Value {
        self.ok("GET", PLAN, Value::Null).await
    }

    async fn set(&self) -> Value {
        self.ok("PUT", PLAN, two_items()).await
    }

    async fn start(&self) -> Value {
        self.ok("POST", START, json!({})).await
    }

    async fn wait(&self, seconds: f64, check: impl Fn(&Value) -> bool) -> Value {
        let until = self.now() + seconds;
        loop {
            let view = self.plan().await;
            if check(&view) {
                return view;
            }
            assert!(self.now() < until, "plan did not reach its state: {view}");
            self.tick().await;
        }
    }

    async fn current(&self) -> Value {
        self.wait(2.0, |view| !view["current"].is_null()).await
    }

    async fn ended(&self, seconds: f64, reason: &str, rested: bool) -> Value {
        let view = self.wait(seconds, |v| v["state"] == "ended").await;
        assert_eq!(view["ended"]["reason"], reason, "{view}");
        assert_eq!(view["ended"]["rested"], rested, "{view}");
        view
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

    async fn unchanged_for_minute(&self, before: [f64; 2]) {
        // Sample every 0.1 s, so an excursion and return cannot count as still.
        for _ in 0..600 {
            self.holds(before).await;
            self.tick().await;
        }
    }

    // The axes as a Stop leaves them: both report still within 2 s of it.
    async fn halted(&self) -> [f64; 2] {
        let until = self.now() + 2.0;
        while !self.stationary().await {
            assert!(self.now() < until, "Stop did not halt the axes");
            self.tick().await;
        }
        self.axes().await
    }

    // Stillness from the Stop, not from the plan's end: the axes read once the Stop
    // halted them hold on every 0.1 s sample until the plan has ended with `reason`,
    // and for 60 s after.
    async fn still_for_minute(&self, halted: [f64; 2], seconds: f64, reason: &str, rested: bool) {
        let until = self.now() + seconds;
        let view = loop {
            self.holds(halted).await;
            let view = self.plan().await;
            if view["state"] == "ended" {
                break view;
            }
            assert!(self.now() < until, "plan did not reach its state: {view}");
            self.tick().await;
        };
        assert_eq!(view["ended"]["reason"], reason, "{view}");
        assert_eq!(view["ended"]["rested"], rested, "{view}");
        self.unchanged_for_minute(halted).await;
    }

    /// The last run's own `run.json`.
    fn record(&self) -> Value {
        let run = self.state.imaging_runner().unwrap().view().unwrap();
        let imaging = self.state.imaging().unwrap();
        let folder = imaging.root().join(run.folder.unwrap());
        let record = folder.join("run.json");
        serde_json::from_slice(&std::fs::read(record).unwrap()).unwrap()
    }

    async fn rested(&self) {
        assert!(self.stationary().await);
        let truth = self.mount.true_direction();
        assert!((truth.alt - 16.0).abs() <= 0.5, "{truth:?}");
        assert!(truth.az.min(360.0 - truth.az) <= 1.0, "{truth:?}");
    }
}

fn two_items() -> Value {
    json!({"items":[{"target":"M42","duration_s":3600},{"target":"M45","until_set":true}]})
}

// S1: an unset plan is JSON null, not an empty or missing view.
#[tokio::test(start_paused = true)]
async fn unset_plan_is_null() {
    let rig = Rig::new().await;
    assert_eq!(rig.plan().await, Value::Null);
}

// S2: literal dawn oracle from the spec, and a rest toward the visible pole.
#[tokio::test(start_paused = true)]
async fn set_view_has_night_expected_disk_and_polar_rest_and_empty_clears() {
    let rig = Rig::new().await;
    let view = rig.set().await;
    assert_eq!(view["state"], "ready");
    assert_eq!(view["items"][0]["name"], "M42");
    assert_eq!(view["items"][1]["name"], "M45");
    assert!((view["night"]["end"].as_f64().unwrap() - 1_768_560_246.0).abs() <= 120.0);
    assert!(!view["expected"].as_array().unwrap().is_empty());
    assert!(view["disk"]["free_bytes"].as_u64().unwrap() > 0);
    assert_eq!(view["rest"], json!({"alt_deg":16.0,"az_deg":0.0}));
    rig.ok(
        "PUT",
        "/api/session",
        json!({"site":{"lat_deg":-35,"lon_deg":-75}}),
    )
    .await;
    assert_eq!(rig.plan().await["rest"]["az_deg"], 180.0);
    rig.ok(
        "PUT",
        "/api/session",
        json!({"site":{"lat_deg":0,"lon_deg":-75}}),
    )
    .await;
    assert_eq!(rig.plan().await["rest"]["az_deg"], 0.0);
    assert_eq!(rig.ok("PUT", PLAN, json!({"items":[]})).await, Value::Null);
    assert_eq!(rig.plan().await, Value::Null);
}

// S3: independently evaluate the public sky transform on both sides of the rise.
#[tokio::test(start_paused = true)]
async fn expected_waits_for_m3_to_cross_the_reach_altitude() {
    let rig = Rig::new().await;
    let view = rig
        .ok(
            "PUT",
            PLAN,
            json!({"items":[{"target":"M3","duration_s":3600}]}),
        )
        .await;
    let at = view["expected"][0]["start"].as_f64().unwrap();
    let altitude = |time| {
        let place = targets::find("M3").unwrap().at(time);
        sky::alt_az(
            place.ra_deg,
            place.dec_deg,
            &Observer {
                lat: 40.0,
                lon: -75.0,
                time,
            },
        )
        .0
    };
    assert!(altitude(rig.now()) < 16.0);
    assert!(altitude(at - 2.0) < 16.0);
    assert!(altitude(at + 2.0) >= 16.0);
}

// S4: a plan changes the real session and starts its run under its own attribution.
#[tokio::test(start_paused = true)]
async fn start_sets_session_target_and_asks_the_run_to_point() {
    let rig = Rig::new().await;
    rig.set().await;
    let own = rig.ok("GET", "/api/session", Value::Null).await;
    assert_eq!(own["target"]["messier"], "M42", "the rig's own target");
    let view = rig.start().await;
    assert!(matches!(
        view["state"].as_str(),
        Some("running" | "waiting")
    ));
    let current = rig.current().await;
    let session = rig.ok("GET", "/api/session", Value::Null).await;
    // The plan's first run is M45's, not the rig's own M42: the plan set the
    // session's target.
    assert_eq!(current["current"]["target"], "M45", "{current}");
    assert_eq!(session["target"]["messier"], "M45", "{session}");
    assert_eq!(session["target"]["messier"], current["current"]["target"]);
    assert!(rig.script.calls().contains(&"mount.point plan".into()));
    assert_eq!(
        rig.state.imaging_runner().unwrap().view().unwrap().by,
        "plan"
    );
    rig.ok("POST", "/api/stop", Value::Null).await;
    rig.script.set_mount(MountState::Ended(Ending::Stopped));
    rig.ended(2.0, "stopped", false).await;
    let record = rig.record();
    assert_eq!(record["by"], "plan");
    assert!(record.get("mosaic").is_none(), "{record}");
}

// The middle panel of three goes by its target's own name. Only its run's own
// record still tells the two apart once the plan has made room for another.
#[tokio::test(start_paused = true)]
async fn a_panels_run_records_what_its_mosaic_is_of() {
    let rig = Rig::new().await;
    let mosaic = json!({"columns":3,"rows":1,"step_arcmin":19,"leave_out":[1,3]});
    let item = json!({"target":"M45","duration_s":3600,"mosaic":mosaic});
    rig.ok("PUT", PLAN, json!({"items":[item]})).await;
    rig.start().await;
    assert_eq!(rig.current().await["current"]["target"], "M45");
    rig.ok("POST", "/api/stop", Value::Null).await;
    rig.script.set_mount(MountState::Ended(Ending::Stopped));
    rig.ended(2.0, "stopped", false).await;
    assert_eq!(rig.record()["mosaic"], "M45");
}

// S5: observer Stop marks the plan, and no rest follows the run's acknowledgement.
#[tokio::test(start_paused = true)]
async fn observer_stop_ends_without_moving_again() {
    let rig = Rig::new().await;
    rig.set().await;
    rig.start().await;
    rig.current().await;
    rig.mount.rate(Axis::Azimuth, 1.0).await;
    rig.tick().await;
    assert!(
        !rig.stationary().await,
        "negative control: the axis must be moving before Stop"
    );
    rig.ok("POST", "/api/stop", Value::Null).await;
    let halted = rig.halted().await;
    rig.script.set_mount(MountState::Ended(Ending::Stopped));
    rig.still_for_minute(halted, 2.0, "stopped", false).await;
}

// FR-028/029: the real run's mount stop must leave the plan's observer mark alone.
// The same plan still reaches its normal, rested ending after that internal halt.
#[tokio::test(start_paused = true)]
async fn runs_own_mount_stop_does_not_mark_observer_stop() {
    let rig = Rig::new().await;
    rig.second().await;
    rig.ok(
        "PUT",
        PLAN,
        json!({"items":[{"target":"M42","until_set":true}]}),
    )
    .await;
    rig.start().await;
    rig.current().await;
    finder::imaging::run::console::mount(&rig.state)
        .stop()
        .await;
    for _ in 0..20 {
        rig.tick().await;
        assert_eq!(rig.plan().await["state"], "running");
    }
    rig.script.set_mount(MountState::Ended(Ending::TooLow));
    rig.ended(120.0, "done", true).await;
    rig.rested().await;
}

// FR-028: a plan run's own re-point starts real Track with the plan's tool word.
#[tokio::test(start_paused = true)]
async fn plan_repoint_keeps_plan_motion_attribution() {
    use finder::imaging::run::{console, By};

    let rig = Rig::new().await;
    rig.second().await;
    let mount = console::mount(&rig.state);
    mount.target().unwrap();
    mount.point(By::Plan).await.unwrap();
    mount.repoint().await.unwrap();
    let session = rig.ok("GET", "/api/session", Value::Null).await;
    assert_eq!(session["motion"]["by"], "plan");
    assert_eq!(session["motion"]["tool"], "imaging_plan");
    mount.stop().await;
}

// FR-028: the console's parts hand the exact Stop generation to GoTo's rest.
#[tokio::test(start_paused = true)]
async fn rest_with_an_old_stop_count_refuses_without_moving() {
    let rig = Rig::new().await;
    rig.second().await;
    let parts = finder::imaging::plan::console::steps(&rig.state);
    let before = rig.axes().await;
    let since = parts.stop_count();
    rig.ok("POST", "/api/stop", Value::Null).await;
    assert_ne!(parts.stop_count(), since);
    assert_eq!(
        parts.rest(since, 16.0, 0.0).await,
        Err("the observer stopped it".into())
    );
    rig.unchanged_for_minute(before).await;
}

// FR-028: a retained ended run is not busy; focus pauses resume through Runner.
#[tokio::test(start_paused = true)]
async fn parts_report_runs_resume_focus_and_refuse_busy_starts() {
    use finder::imaging::run::{By, FocusCheck, RunRequest, Unit, Verdict};

    let rig = Rig::new().await;
    rig.set().await;
    let parts = finder::imaging::plan::console::steps(&rig.state);
    assert_eq!(parts.busy(), None);
    rig.script.push_focus(Ok(FocusCheck {
        verdict: Verdict::ClearlyOut,
        reading: Some(9.8),
        record: Some(3.1),
        unit: Unit::Arcsec,
    }));
    let runner = rig.state.imaging_runner().unwrap();
    let started = runner.start(RunRequest::default(), By::Page).await.unwrap();
    let until = rig.now() + 2.0;
    while parts.run().unwrap().state != "focus_pause" {
        assert!(rig.now() < until);
        rig.tick().await;
    }
    let paused = parts.run().unwrap();
    assert_eq!(paused.id, started.id);
    assert!(paused.pause_ends_at.is_some());
    assert!(paused.ended.is_none());
    let (status, error) = rig.send("POST", START, json!({})).await;
    assert_eq!(status, 409);
    assert_eq!(error["error"], "an imaging run is running: stop it first");
    assert_eq!(rig.plan().await["state"], "ready");
    parts.go_anyway().unwrap();
    let until = rig.now() + 2.0;
    while parts.run().unwrap().state != "stacking" {
        assert!(rig.now() < until);
        rig.tick().await;
    }
    assert_eq!(
        rig.script
            .calls()
            .iter()
            .filter(|call| *call == "focus.check")
            .count(),
        1
    );
    rig.script.set_stack(7, &[], false);
    let until = rig.now() + 2.0;
    while parts.run().unwrap().stacked != 7 {
        assert!(rig.now() < until);
        rig.tick().await;
    }
    let stacking = parts.run().unwrap();
    assert_eq!(stacking.stacked, 7);
    assert!(stacking.stacking_since.is_some());
    parts.stop_run().await;
    let ended = parts.run().unwrap().ended.unwrap();
    assert_eq!(ended.reason, "stopped");
    assert!(ended.saved);
    assert!((ended.at - rig.now()).abs() <= 0.1);
    assert_eq!(parts.busy(), None);
    rig.ok("POST", "/api/goto", Value::Null).await;
    let (status, error) = rig.send("POST", START, json!({})).await;
    assert_eq!(status, 409);
    assert_eq!(error["error"], "the mount is moving: stop it first");
    rig.ok("POST", "/api/stop", Value::Null).await;
}

// FR-028: known sensor dimensions are from the simulator, not the size functions
// under test. The ROI must not shrink the whole-sensor disk estimate.
#[tokio::test(start_paused = true)]
async fn parts_read_sensor_disk_and_turn_the_real_camera_cooler_off() {
    use finder::{
        api::AppState,
        imaging::{self, SettingsEdit},
        samples::Samples,
    };
    use simulator::SimNode;

    let scratch = Scratch::new("plan-camera");
    let sim = live::sim();
    let node = Arc::new(SimNode::new(sim.clone(), "test-token", Default::default()).unwrap());
    let transport = finder::link::Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                scope_link::memory::serve_routes_on(server, node.service().routes())
                    .await
                    .unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_imaging(&scratch.0);
    state
        .session()
        .edit(
            serde_json::from_value(
                json!({"node":{"address":"scope.local:1","token":"test-token"}}),
            )
            .unwrap(),
            sim.clock().now(),
        )
        .unwrap();
    let imaging = state.imaging().unwrap();
    let until = sim.clock().now() + 10.0;
    while imaging.view().state != "ready" {
        assert!(sim.clock().now() < until, "{:?}", imaging.view());
        tokio::time::sleep(std::time::Duration::from_millis(100)).await;
    }
    let parts = imaging::plan::console::steps(&state);
    assert_eq!(
        parts.night(sim.clock().now()),
        Err("a site is needed".into())
    );
    imaging
        .set(SettingsEdit {
            exposure_ms: Some(2500.0),
            binning: Some(2),
            roi: Some(Some(imaging::RoiEdit {
                x: 0,
                y: 0,
                width: 100,
                height: 100,
            })),
            cooler_on: Some(true),
            ..Default::default()
        })
        .await
        .unwrap();
    let disk = parts.disk();
    assert_eq!(disk.exposure_s, Some(2.5));
    assert_eq!(disk.sub_bytes, Some(2 * 618 * 411));
    assert_eq!(disk.stack_bytes, Some(15 * 618 * 411 + 16 * 1024 * 1024));
    assert!(disk.free_bytes.unwrap() > 0);
    assert!(imaging.view().settings.unwrap().cooler_on);
    parts.cooler_off(None).await.unwrap();
    assert!(!imaging.view().settings.unwrap().cooler_on);
    // Already off is successful even when another taker holds the camera.
    let _lease = imaging.lease("the focus aid").unwrap();
    parts.cooler_off(None).await.unwrap();
    let bare = goto::Rig::new(live::START, 40.0, 120.0, true).await;
    let bare_parts = imaging::plan::console::steps(&bare.state);
    bare_parts.cooler_off(None).await.unwrap();
    let disk = bare_parts.disk();
    assert_eq!(
        (
            disk.exposure_s,
            disk.sub_bytes,
            disk.stack_bytes,
            disk.free_bytes
        ),
        (None, None, None, None)
    );
}

// S6: a too-low run closes this share and rests through the real GoTo/model.
#[tokio::test(start_paused = true)]
async fn too_low_finishes_until_set_share_and_rests_the_telescope() {
    let rig = Rig::new().await;
    rig.second().await;
    rig.ok(
        "PUT",
        PLAN,
        json!({"items":[{"target":"M42","until_set":true}]}),
    )
    .await;
    rig.start().await;
    rig.current().await;
    rig.script.set_mount(MountState::Ended(Ending::TooLow));
    rig.ended(120.0, "done", true).await;
    rig.rested().await;
}

// S7: the explicit rest choice controls movement; a missing choice is refused.
#[tokio::test(start_paused = true)]
async fn plan_stop_requires_rest_and_obeys_both_choices() {
    for rest in [true, false] {
        let rig = Rig::new().await;
        rig.second().await;
        rig.set().await;
        rig.start().await;
        rig.current().await;
        if !rest {
            rig.mount.rate(Axis::Azimuth, 1.0).await;
            rig.tick().await;
            assert!(
                !rig.stationary().await,
                "negative control: the axis must be moving before the plan's stop"
            );
        }
        let (status, error) = rig.send("POST", STOP, json!({})).await;
        assert_eq!(status, 400);
        assert_eq!(error["error"], "rest must be true or false");
        rig.ok("POST", STOP, json!({"rest":rest})).await;
        if rest {
            rig.ended(120.0, "plan_stopped", true).await;
            rig.rested().await;
        } else {
            let halted = rig.halted().await;
            rig.still_for_minute(halted, 120.0, "plan_stopped", false)
                .await;
        }
    }
}

// S8: a different camera taker refuses the start before any motion or state change.
#[tokio::test(start_paused = true)]
async fn focus_aid_lease_refuses_start_with_nothing_moved() {
    let rig = Rig::new().await;
    rig.set().await;
    let _lease = rig.state.imaging().unwrap().lease("the focus aid").unwrap();
    let before = rig.axes().await;
    let (status, view) = rig.send("POST", START, json!({})).await;
    assert_eq!(status, 409);
    assert_eq!(view["error"], "the imaging camera is held by the focus aid");
    assert_eq!(rig.plan().await["state"], "ready");
    assert!(rig.script.calls().is_empty());
    rig.unchanged_for_minute(before).await;
}

// FR-031 negative controls: unavailable parts, validation and same-origin writes.
#[tokio::test(start_paused = true)]
async fn routes_require_a_plan_and_validate_writes_before_changing_it() {
    let bare = goto::Rig::new(live::START, 40.0, 120.0, true).await;
    let state = bare.state.clone().with_imaging_plan();
    assert!(
        state.imaging_plan().is_none(),
        "no runner must mean no plan"
    );
    let app = finder::router(state);
    for (method, path, body) in [
        ("GET", PLAN, Value::Null),
        ("PUT", PLAN, two_items()),
        ("POST", START, json!({})),
        ("POST", STOP, json!({"rest":false})),
    ] {
        let (status, error) = live::request(&app, method, path, body).await;
        assert_eq!(status, 409);
        assert_eq!(error["error"], "this console runs no imaging plan");
    }
    let rig = Rig::new().await;
    rig.set().await;
    for (path, body, words) in [
        (START, json!({"anyway":true}), "unknown key anyway"),
        (STOP, json!({"rest":null}), "rest must be true or false"),
        (STOP, json!({"rest":1}), "rest must be true or false"),
    ] {
        let (status, error) = rig.send("POST", path, body).await;
        assert_eq!(status, 400);
        assert_eq!(error["error"], words);
        assert_eq!(rig.plan().await["state"], "ready");
    }
    let (status, error) = rig
        .send(
            "PUT",
            PLAN,
            json!({"items":[{"target":"M42","duration_s":1}]}),
        )
        .await;
    assert_eq!(status, 400);
    assert_eq!(error["error"], "duration_s must be from 300 to 43200");
    for (method, path, body) in [
        ("PUT", PLAN, json!({"items":[]})),
        ("POST", START, json!({})),
        ("POST", STOP, json!({"rest":false})),
    ] {
        let response = rig
            .app
            .clone()
            .oneshot(
                Request::builder()
                    .method(method)
                    .uri(path)
                    .header("host", "localhost")
                    .header("origin", "http://foreign.invalid")
                    .header("content-type", "application/json")
                    .body(Body::from(body.to_string()))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), 403);
        assert_eq!(rig.plan().await["state"], "ready");
    }
    rig.start().await;
    let (status, _) = rig.send("PUT", PLAN, json!({"items":[]})).await;
    assert_eq!(status, 409, "an active plan cannot be cleared");
    rig.current().await;
    rig.ok("POST", "/api/stop", Value::Null).await;
    rig.script.set_mount(MountState::Ended(Ending::Stopped));
    rig.ended(2.0, "stopped", false).await;
}
