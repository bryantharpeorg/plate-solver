//! US1-S6–S8 (096): a push by hand during an imaging run on the simulated telescope.
//! Oracles: the simulator's own direction and axes, the imaging view's frame ids, the
//! session's push and Track states, and the run's and plan's views. Time is injected
//! and paused.

use std::{collections::BTreeSet, sync::Arc, time::Duration};

use finder::{
    imaging::run::{console, script::Script, By, RunRequest, Runner, Steps},
    session::Aim,
};
use scope_node::mount::{Axis, Mount};
use serde_json::{json, Value};
use tokio::time::sleep;

use super::{
    centre::{self, sep},
    imaging_run::Rig,
};

const RUN_PATH: &str = "/api/imaging/run";
const PLAN: &str = "/api/imaging/plan";
const STACK: &str = "/api/imaging/stack";
const TICK: Duration = Duration::from_millis(100);
const HALF_SECOND: Duration = Duration::from_millis(500);
const WENT_BACK: &str = "The telescope was pushed by hand, and went back to M42 by itself.";

/// The J2000 place the simulator's telescope points at.
fn place(rig: &Rig) -> (f64, f64) {
    let eyepiece = rig.sim.telescope().eyepiece;
    (eyepiece.ra, eyepiece.dec)
}

async fn run(rig: &Rig) -> Value {
    rig.get("/api/imaging").await["run"].clone()
}

/// Wait until the session reads `following`, with the run `going_back` within 15 s of
/// the push; answers when `following` was first read.
async fn follows(rig: &Rig, pushed: f64) -> f64 {
    let (mut following, mut going_back) = (None, false);
    while following.is_none() || !going_back {
        assert!(rig.now() - pushed <= 15.0, "{}", run(rig).await);
        sleep(TICK).await;
        let session = rig.get("/api/session").await;
        if following.is_none() && session["track"]["push"]["state"] == "following" {
            following = Some(rig.now());
        }
        going_back |= run(rig).await["state"] == "going_back";
    }
    following.unwrap()
}

/// A stacking run of M42 whose telescope is pushed 2° down, once Track follows it:
/// the rig, the run's id, and the push's and the follow's times.
async fn pushed_and_followed() -> (Rig, Value, f64, f64) {
    let rig = Rig::new().await;
    let id = rig.stacking().await["run"]["id"].clone();
    let pushed = rig.now();
    rig.mount.push_by(0.0, -2.0);
    let following = follows(&rig, pushed).await;
    (rig, id, pushed, following)
}

/// The same run stacks on M42 again within 5 minutes of the push.
async fn stacks_again(rig: &Rig, id: &Value, pushed: f64) {
    loop {
        let view = run(rig).await;
        if view["state"] == "stacking" && rig.true_offset("M42") <= 120.0 {
            assert_eq!(view["id"], *id);
            assert_eq!(view["warnings"], json!([WENT_BACK]));
            return;
        }
        assert_ne!(view["state"], "ended", "{view}");
        assert!(rig.now() - pushed <= 300.0, "{view}");
        sleep(TICK).await;
    }
}

// US1-S6: left alone for a minute, then back to M42 and stacking.
#[tokio::test(start_paused = true)]
async fn a_telescope_left_for_a_minute_goes_back_and_the_run_stacks_on() {
    let rig = Rig::new().await;
    let id = rig.stacking().await["run"]["id"].clone();
    let pushed = rig.now();
    rig.mount.push_by(0.0, -2.0);
    let left = place(&rig);
    assert!(rig.true_offset("M42") > 7000.0);
    let following = follows(&rig, pushed).await;
    while rig.now() < following + 60.0 {
        assert!(sep(place(&rig), left) <= 60.0, "moved before its minute");
        sleep(HALF_SECOND).await;
    }
    stacks_again(&rig, &id, pushed).await;
    rig.ok("DELETE", RUN_PATH, Value::Null).await;
    rig.ok("POST", "/api/stop", Value::Null).await;
}

// US1-S6: a second push, 3 s after the follow, starts the minute again.
#[tokio::test(start_paused = true)]
async fn a_second_push_starts_the_minute_again() {
    let (rig, id, pushed, following) = pushed_and_followed().await;
    while rig.now() < following + 3.0 {
        sleep(TICK).await;
    }
    // Under 5′, Track takes it for the end of the push and corrects it: only the run
    // still knows that the telescope is away, and its minute starts again.
    rig.mount.push_by(0.0, -2.0 / 60.0);
    let second = rig.now();
    let left = place(&rig);
    while rig.now() < second + 60.0 {
        sleep(HALF_SECOND).await;
        assert_eq!(run(&rig).await["state"], "going_back");
        let session = rig.get("/api/session").await;
        assert_eq!(session["track"]["state"], "tracking", "a GoTo started");
        assert!(sep(place(&rig), left) <= 300.0, "a GoTo started");
    }
    while rig.true_offset("M42") > 120.0 {
        let view = run(&rig).await;
        assert_eq!(view["state"], "going_back", "{view}");
        assert!(rig.now() - pushed <= 300.0, "{view}");
        sleep(TICK).await;
    }
    stacks_again(&rig, &id, pushed).await;
    rig.ok("DELETE", RUN_PATH, Value::Null).await;
    rig.ok("POST", "/api/stop", Value::Null).await;
}

// US1-S6: with no finder camera solve, nothing moves and the run ends at 10 minutes.
#[tokio::test(start_paused = true)]
async fn with_no_finder_frames_nothing_moves_and_the_run_ends_at_ten_minutes() {
    let (rig, _, pushed, _) = pushed_and_followed().await;
    rig.sim.stop_frames();
    let left = place(&rig);
    let view = loop {
        sleep(HALF_SECOND).await;
        // With no solve, Track alone drifts under 2′ in ten minutes; M42 is 2° off.
        assert!(sep(place(&rig), left) <= 120.0, "moved with no solve");
        let view = run(&rig).await;
        if view["state"] == "ended" {
            break view;
        }
        assert!(rig.now() - pushed <= 620.0, "{view}");
    };
    assert_eq!(view["ended"]["reason"], "pushed_away", "{view}");
    let after = rig.now() - pushed;
    assert!((600.0..=620.0).contains(&after), "ended {after} s after");
    rig.ok("POST", "/api/stop", Value::Null).await;
}

/// The centre rig, whose stack is the console's own, with the finder's true aim point.
async fn stack_rig() -> centre::Rig {
    let rig = centre::Rig::new(17.0).await;
    rig.sim.set_focus_error(0.0);
    let (x, y) = rig.sim.optics().eyepiece_px;
    rig.state
        .session()
        .set_aim(Some(Aim { x, y }), rig.now())
        .unwrap();
    rig
}

/// The id of the imaging camera's latest exposure; each one started takes the next.
async fn exposure(rig: &centre::Rig) -> u64 {
    rig.get("/api/imaging").await["frame"]["id"]
        .as_u64()
        .unwrap_or(0)
}

/// Push 10′ and wait until Track follows it.
async fn push_followed(rig: &centre::Rig) {
    rig.sim.push_by(0.0, -10.0 / 60.0);
    rig.wait("/api/session", |v| {
        v["track"]["push"]["state"] == "following"
    })
    .await;
}

// US1-S7: a run's stack takes nothing from the follow until it is back.
#[tokio::test(start_paused = true)]
async fn a_runs_stack_holds_its_exposures_until_it_is_back() {
    let rig = stack_rig().await;
    let steps = Steps {
        mount: console::mount(&rig.state),
        camera: console::camera(&rig.state),
        solver: console::solver(&rig.state),
        focus: Script::new().steps().focus,
        stack: console::stack(&rig.state),
    };
    let clock = Arc::new(crate::support::live::ConsoleClock(rig.sim.clock().clone()));
    let runner = Runner::new(steps, clock);
    runner.start(RunRequest::default(), By::Page).await.unwrap();
    rig.wait("/api/imaging", |v| {
        v["stack"]["stacked"].as_u64() >= Some(1)
    })
    .await;
    let view = rig.get("/api/imaging").await;
    let id = view["stack"]["id"].clone();
    push_followed(&rig).await;
    let at_follow = exposure(&rig).await;
    let stacked = rig.get("/api/imaging").await["stack"]["stacked"]
        .as_u64()
        .unwrap();
    let mut since = BTreeSet::new();
    let mut away = false;
    for tick in 0.. {
        assert!(tick < 3000, "never stacking again: {:?}", runner.view());
        let state = runner.view().unwrap().state;
        away |= state == "going_back";
        if away && state == "stacking" {
            break;
        }
        let latest = exposure(&rig).await;
        if latest > at_follow {
            since.insert(latest);
        }
        sleep(TICK).await;
    }
    assert!(since.len() <= 1, "exposures while away: {since:?}");
    let view = rig
        .wait("/api/imaging", |v| {
            v["stack"]["stacked"].as_u64() > Some(stacked + 1)
        })
        .await;
    assert_eq!(view["stack"]["id"], id);
    runner.stop().await;
    rig.call("POST", "/api/stop", Value::Null).await;
}

// US1-S7: a stack started by hand, with no run, goes on as before.
#[tokio::test(start_paused = true)]
async fn a_stack_with_no_run_goes_on_taking_exposures_while_track_follows() {
    let rig = stack_rig().await;
    rig.track_on().await;
    rig.call("POST", STACK, json!({})).await;
    rig.wait("/api/imaging", |v| {
        v["stack"]["stacked"].as_u64() >= Some(1)
    })
    .await;
    push_followed(&rig).await;
    let at_follow = exposure(&rig).await;
    rig.sleep(30.0).await;
    let taken = exposure(&rig).await - at_follow;
    assert!(taken >= 3, "only {taken} exposures while Track follows");
    rig.call("DELETE", STACK, Value::Null).await;
    rig.call("POST", "/api/stop", Value::Null).await;
}

// US1-S7: a hold left by one stack is not the next one's.
#[tokio::test(start_paused = true)]
async fn a_stack_started_after_a_held_one_takes_its_first_exposure() {
    let rig = stack_rig().await;
    rig.track_on().await;
    let part = console::stack(&rig.state);
    rig.call("POST", STACK, json!({})).await;
    rig.wait("/api/imaging", |v| v["stack"]["taken"].as_u64() >= Some(1))
        .await;
    part.pause();
    rig.sleep(20.0).await;
    let held = exposure(&rig).await;
    rig.sleep(20.0).await;
    assert_eq!(exposure(&rig).await, held, "the hold does not hold");
    rig.call("DELETE", STACK, Value::Null).await;
    // As a push seen just after that stack's last exposure leaves it.
    part.pause();
    rig.call("POST", STACK, json!({})).await;
    rig.wait("/api/imaging", |v| v["stack"]["taken"].as_u64() >= Some(1))
        .await;
    rig.call("DELETE", STACK, Value::Null).await;
    rig.call("POST", "/api/stop", Value::Null).await;
}

/// An imaging plan of M42 alone whose run is stacking: the rig and the run's id.
async fn planned() -> (Rig, Value) {
    let mut rig = Rig::new().await;
    rig.state = rig.state.clone().with_imaging_plan();
    rig.app = finder::router(rig.state.clone());
    let items = json!({"items":[{"target":"M42","duration_s":3600}]});
    rig.ok("PUT", PLAN, items).await;
    rig.ok("POST", "/api/imaging/plan/start", json!({})).await;
    let view = rig
        .wait("/api/imaging", |v| v["run"]["state"] == "stacking")
        .await;
    let id = view["run"]["id"].clone();
    assert_eq!(rig.get(PLAN).await["current"]["run"], id);
    (rig, id)
}

// US1-S8: a plan's run goes back by itself.
#[tokio::test(start_paused = true)]
async fn a_plans_run_goes_back_and_the_plan_goes_on() {
    let (rig, id) = planned().await;
    let pushed = rig.now();
    rig.mount.push_by(0.0, -2.0);
    let mut away = false;
    loop {
        sleep(TICK).await;
        let plan = rig.get(PLAN).await;
        assert_eq!(plan["state"], "running", "{plan}");
        assert_eq!(plan["current"]["run"], id);
        assert_eq!(plan["items"][0]["failures"], 0, "{plan}");
        let alerts = plan["alerts"].as_array().unwrap();
        assert!(alerts.iter().all(|a| a["kind"] != "waiting_for_track"));
        let state = run(&rig).await["state"].clone();
        away |= state == "going_back";
        if away && state == "stacking" && rig.true_offset("M42") <= 120.0 {
            break;
        }
        assert!(rig.now() - pushed <= 300.0, "{state}");
    }
    rig.ok("POST", "/api/stop", Value::Null).await;
}

// US1-S8: a push below the minimum altitude ends the plan with nothing moved.
#[tokio::test(start_paused = true)]
async fn a_plan_pushed_below_the_minimum_altitude_ends_with_nothing_moved() {
    let (rig, _) = planned().await;
    let pushed = rig.now();
    rig.mount.push_to(10.0, rig.mount.true_direction().az);
    let plan = loop {
        let plan = rig.get(PLAN).await;
        if plan["state"] == "ended" {
            break plan;
        }
        assert!(rig.now() - pushed <= 30.0, "{plan}");
        sleep(TICK).await;
    };
    assert_eq!(plan["ended"]["reason"], "pushed_away", "{plan}");
    // With a rest asked for and none made, 092 adds that it was not rested.
    assert_eq!(
        plan["ended"]["message"],
        "The plan ended because the telescope was pushed by hand. It has not been rested: cap it before sunrise."
    );
    let left = rig.mount.true_direction();
    let until = rig.now() + 300.0;
    while rig.now() < until {
        sleep(HALF_SECOND).await;
        for axis in [Axis::Azimuth, Axis::Altitude] {
            assert!(!rig.mount.state(axis).await.moving, "the mount turned");
        }
        let now = rig.mount.true_direction();
        assert!((now.az - left.az).abs() < 1e-6 && (now.alt - left.alt).abs() < 1e-6);
    }
}
