//! US3-S1–S8 (093): the observer sets the run's give-up limit, `centre_idle`. Oracles:
//! the literal range and refusal words, the session's own answers, the state file's
//! bytes, the script's call log, 041's words, the relation's `set_aside` count and the
//! imaging view's solves, and the README's text. Time is injected and paused.
use std::{
    collections::HashSet,
    sync::{
        atomic::{AtomicUsize, Ordering},
        Arc,
    },
    time::Duration,
};

use finder::{
    imaging::run::{
        script::Script, By, Centre, Failure, MountState, MountSteps, Reading, RunRequest,
        RunTarget, Runner, StepFuture,
    },
    session::FixedClock,
};
use serde_json::{json, Value};
use simulator::Optics;

use super::centre::{Rig, FINDER_ARCSEC_PER_PX};
use crate::support::mcp;

const SESSION: &str = "/api/session";
const RUN: &str = "/api/imaging/run";
const TRACK: &str = "/api/track";
const RANGE: &str = "centre_idle must be a whole number from 2 to 12";
const ENDED: &str =
    "Ended: M42 is 10.0′ from the sensor's centre and no new aim point could be measured.";

// S1: a number out of range or not whole is refused and changes nothing, even beside
// a valid field.
#[tokio::test(start_paused = true)]
async fn a_limit_out_of_range_or_not_whole_is_refused_and_changes_nothing() {
    let rig = Rig::new(17.0).await;
    let min_alt = rig.get(SESSION).await["min_alt_deg"].clone();
    assert_ne!(
        min_alt,
        json!(20.0),
        "the edit must differ from the session so a leak shows"
    );
    for limit in [json!(1), json!(13), json!(4.5)] {
        let (status, answer) = super::nudge::write(
            &rig.app,
            "PUT",
            SESSION,
            json!({"centre_idle": limit, "min_alt_deg": 20}),
        )
        .await;
        assert_eq!(status, 400, "{limit}: {answer}");
        assert_eq!(answer["error"], RANGE, "{limit}");
        let after = rig.get(SESSION).await;
        assert!(after.get("centre_idle").is_none(), "{limit}: {after}");
        assert_eq!(after["min_alt_deg"], min_alt, "{limit}");
    }
}

// S2: the ends of the range are accepted, and 4 is the default, so it is not carried.
#[tokio::test(start_paused = true)]
async fn the_ends_of_the_range_are_accepted_and_four_is_not_carried() {
    let rig = Rig::new(17.0).await;
    let two = rig.call("PUT", SESSION, json!({"centre_idle": 2})).await;
    assert_eq!(two["centre_idle"], 2, "{two}");
    let twelve = rig.call("PUT", SESSION, json!({"centre_idle": 12})).await;
    assert_eq!(twelve["centre_idle"], 12, "{twelve}");
    let four = rig.call("PUT", SESSION, json!({"centre_idle": 4})).await;
    assert!(four.get("centre_idle").is_none(), "{four}");
    assert!(rig.get(SESSION).await.get("centre_idle").is_none());
}

async fn call_tool(rig: &Rig, name: &str, arguments: Value) -> Value {
    let app = mcp::app(rig.state.clone(), "127.0.0.1");
    let response = mcp::send(&app, mcp::call(name, arguments)).await;
    assert_eq!(response.status(), 200);
    let rpc = mcp::body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    rpc["result"].clone()
}

fn refusal(result: &Value, words: &str) {
    assert_eq!(result["isError"], true, "{result}");
    assert_eq!(
        result["content"],
        json!([{"type": "text", "text": words}]),
        "{result}"
    );
}

// S3: `set_session` takes `centre_idle` with the same range, refuses its neighbours
// with the new words, and `set_target` refuses `centre_idle` with its own.
#[tokio::test(start_paused = true)]
async fn mcp_sets_the_limit_and_names_it_in_its_listing() {
    let rig = Rig::new(17.0).await;
    let target = rig.get(SESSION).await["target"].clone();

    refusal(
        &call_tool(&rig, "set_session", json!({"centre_idle": 13})).await,
        RANGE,
    );
    let six = call_tool(&rig, "set_session", json!({"centre_idle": 6})).await;
    assert_ne!(six["isError"], true, "{six}");
    assert_eq!(six["structuredContent"]["centre_idle"], 6, "{six}");
    refusal(
        &call_tool(
            &rig,
            "set_session",
            json!({"centre_idle": 7, "chart_rotation_deg": 90}),
        )
        .await,
        "set_session changes only site, min_alt_deg, dead_zone, centre_idle and target",
    );
    refusal(
        &call_tool(
            &rig,
            "set_target",
            json!({"target": "M1", "centre_idle": 7}),
        )
        .await,
        "set_target changes only target",
    );

    let after = rig.get(SESSION).await;
    assert_eq!(after["centre_idle"], 6, "{after}");
    assert_eq!(after["target"], target, "{after}");

    let app = mcp::app(rig.state.clone(), "127.0.0.1");
    let listing = mcp::body(
        mcp::send(
            &app,
            mcp::request(json!({"jsonrpc": "2.0", "id": 1, "method": "tools/list"})),
        )
        .await,
    )
    .await;
    let tool = listing["result"]["tools"]
        .as_array()
        .unwrap()
        .iter()
        .find(|tool| tool["name"] == "set_session")
        .expect("the listing names set_session");
    assert!(
        tool["inputSchema"]["properties"]
            .as_object()
            .unwrap()
            .contains_key("centre_idle"),
        "{tool}"
    );
    assert!(
        tool["description"]
            .as_str()
            .unwrap()
            .contains("centre_idle"),
        "{tool}"
    );
}

// S4: the limit is run-only: the edit answers it, the state file never holds it.
#[test]
fn the_limit_is_never_written_to_the_state_file() {
    let scratch = crate::support::Scratch::new("centre-idle");
    let path = scratch.0.join("session.json");
    let session = finder::session::Session::with_state_file(&path).unwrap();
    let view = session
        .edit(
            serde_json::from_value(json!({"centre_idle": 8})).unwrap(),
            1768528800.0,
        )
        .unwrap();
    assert_eq!(view.centre_idle, Some(8));
    assert_eq!(session.centre_idle(), 8);
    let stored: Value = serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap();
    assert!(stored.get("centre_idle").is_none(), "{stored}");
    let loaded = finder::session::Session::with_state_file(&path).unwrap();
    assert_eq!(loaded.snapshot(1768528800.0).centre_idle, None);
    assert_eq!(loaded.centre_idle(), 4);
}

/// The mount part of a scripted run: counts its `centre` calls and answers `Ok(true)`,
/// passing every other call to the script's mount part.
struct CountingMount {
    mount: Arc<dyn MountSteps>,
    calls: AtomicUsize,
}

impl MountSteps for CountingMount {
    fn target(&self) -> Result<RunTarget, String> {
        self.mount.target()
    }

    fn point(&self, by: By) -> StepFuture<'_, Result<(), String>> {
        self.mount.point(by)
    }

    fn state(&self) -> MountState {
        self.mount.state()
    }

    fn repoint(&self) -> StepFuture<'_, Result<(), Failure>> {
        self.mount.repoint()
    }

    fn stop(&self) -> StepFuture<'_, ()> {
        self.mount.stop()
    }

    fn track_on(&self) -> bool {
        self.mount.track_on()
    }

    fn steady_between(&self, start: f64, end: f64) -> bool {
        self.mount.steady_between(start, end)
    }

    fn centre(&self) -> StepFuture<'_, Result<bool, Failure>> {
        Box::pin(async move {
            self.calls.fetch_add(1, Ordering::SeqCst);
            Ok(true)
        })
    }
}

fn solve(reading: Reading) -> Result<Centre, Failure> {
    Ok(Centre {
        offset_arcsec: 600.0,
        tolerance_arcsec: 90.0,
        near_arcsec: 450.0,
        aim_moved: false,
        reading,
    })
}

/// A scripted run with this idle limit and these solves, 600″ off, queued; started and
/// read until it reads `ended`, at most 60 s. Answers the script, the counting mount
/// part and the run's last view.
async fn ended_after(
    limit: u32,
    readings: &[Reading],
) -> (
    Arc<Script>,
    Arc<CountingMount>,
    finder::imaging::run::RunView,
) {
    let script = Script::new();
    script.set_idle_limit(limit);
    for &reading in readings {
        script.push_solve(solve(reading));
    }
    let mut steps = script.steps();
    let mount = Arc::new(CountingMount {
        mount: steps.mount,
        calls: AtomicUsize::new(0),
    });
    steps.mount = mount.clone();
    let runner = Runner::new(steps, Arc::new(FixedClock(1768528800.0)));
    runner.start(RunRequest::default(), By::Page).await.unwrap();
    for _ in 0..60 {
        tokio::time::sleep(Duration::from_secs(1)).await;
        let view = runner.view().unwrap();
        if view.state == "ended" {
            return (script, mount, view);
        }
    }
    panic!("the run never read ended: {:?}", runner.view());
}

fn solves_called(script: &Script) -> usize {
    script
        .calls()
        .iter()
        .filter(|call| call.starts_with("solver.solve"))
        .count()
}

// S5: with the limit at 6, six solves that gave the relation a set-aside reading end
// the run, not four; the limit's own question is no call in the script's log.
#[tokio::test(start_paused = true)]
async fn a_limit_of_six_ends_the_run_at_the_sixth_set_aside_solve() {
    let (script, mount, view) = ended_after(6, &[Reading::SetAside; 6]).await;
    assert_eq!(mount.calls.load(Ordering::SeqCst), 0);
    assert_eq!(solves_called(&script), 6, "{:?}", script.calls());
    assert!(
        script
            .calls()
            .iter()
            .all(|call| !call.contains("idle_limit")),
        "{:?}",
        script.calls()
    );
    assert_eq!(view.message, ENDED);
}

// S6: with the limit at 2, the count of solves that gave no reading reaches it on its
// own, whatever the reading count holds.
#[tokio::test(start_paused = true)]
async fn a_limit_of_two_ends_the_run_at_the_second_solve_without_a_reading() {
    let (script, mount, view) =
        ended_after(2, &[Reading::SetAside, Reading::None, Reading::None]).await;
    assert_eq!(mount.calls.load(Ordering::SeqCst), 0);
    assert_eq!(solves_called(&script), 3, "{:?}", script.calls());
    assert_eq!(view.message, ENDED);
}

/// Move the simulator's eyepiece pixel `size` arcseconds along `angle` degrees in the
/// finder camera's frame, leaving the telescope where it is.
fn move_eyepiece(rig: &Rig, size: f64, angle: f64) {
    let optics = rig.sim.optics();
    let (x, y) = optics.eyepiece_px;
    let angle = angle.to_radians();
    rig.sim.set_optics(Optics {
        eyepiece_px: (
            x + size * angle.cos() / FINDER_ARCSEC_PER_PX,
            y + size * angle.sin() / FINDER_ARCSEC_PER_PX,
        ),
        ..optics
    });
}

/// A doubted aim of `size`″ at `angle`°: Track on with the aim point 60″ from the
/// eyepiece pixel, three imaging solves 3 s apart so that the relation measures it, then,
/// with Track off, the telescope moved 2° up and the eyepiece pixel moved.
async fn doubted(rig: &Rig, size: f64, angle: f64) {
    let (x, y) = rig.sim.optics().eyepiece_px;
    let first = 30.0_f64.to_radians();
    rig.state
        .session()
        .set_aim(
            Some(finder::session::Aim {
                x: x + 60.0 * first.cos() / FINDER_ARCSEC_PER_PX,
                y: y + 60.0 * first.sin() / FINDER_ARCSEC_PER_PX,
            }),
            rig.now(),
        )
        .unwrap();
    rig.track_on().await;
    rig.sleep(30.0).await;
    for _ in 0..3 {
        rig.solve().await;
        rig.sleep(3.0).await;
    }
    rig.sleep(20.0).await;
    rig.call("POST", TRACK, json!({"on": false})).await;
    rig.sleep(2.0).await;
    rig.sim.push_by(0.0, 2.0);
    move_eyepiece(rig, size, angle);
    rig.sleep(3.0).await;
}

// S7: a run that waits on a doubted aim with finder camera frames stopped reads the
// limit at each solve, so lowering it ends the run at its next solve, and until then
// it neither stacks nor ends.
#[tokio::test(start_paused = true)]
async fn lowering_the_limit_ends_a_waiting_run_at_its_next_solve() {
    let rig = Rig::new(17.0).await;
    doubted(&rig, 614.0, 30.0).await;
    let raised = rig.call("PUT", SESSION, json!({"centre_idle": 12})).await;
    assert_eq!(raised["centre_idle"], 12, "{raised}");
    rig.call("POST", RUN, json!({})).await;
    let posted = rig.now();

    // Solves read before the finder camera's frames stop, and solved ones after it.
    let mut known = HashSet::new();
    let mut fresh = HashSet::new();
    let mut stopped = false;
    while fresh.len() < 6 {
        let imaging = rig.get("/api/imaging").await;
        let run = &imaging["run"];
        assert!(
            !matches!(run["state"].as_str(), Some("stacking" | "ended")),
            "the run read {} before the limit was lowered: {run}",
            run["state"]
        );
        assert!(rig.now() - posted <= 300.0, "{imaging}");
        let solve = &imaging["solve"];
        if let Some(id) = solve["frame_id"].as_u64() {
            if !stopped {
                known.insert(id);
            } else if solve["state"] == "solved" && !known.contains(&id) {
                fresh.insert(id);
            }
        }
        if !stopped && imaging["relation"]["set_aside"] == 1 {
            rig.sim.stop_frames();
            stopped = true;
        }
        rig.sleep(0.1).await;
    }

    let lowered = rig.call("PUT", SESSION, json!({"centre_idle": 2})).await;
    assert_eq!(lowered["centre_idle"], 2, "{lowered}");
    let lowered_at = rig.now();
    let run = loop {
        let run = rig.get("/api/imaging").await["run"].clone();
        if run["state"] == "ended" || rig.now() - lowered_at > 60.0 {
            break run;
        }
        rig.sleep(0.1).await;
    };
    assert_eq!(run["state"], "ended", "{run}");
    assert_eq!(run["ended"]["reason"], "not_centred", "{run}");
    assert!(
        run["message"]
            .as_str()
            .unwrap()
            .ends_with("no new aim point could be measured."),
        "{run}"
    );
}

// S8: the README says it, whatever its line breaks.
#[test]
fn the_readme_says_what_the_limit_is_and_how_it_is_set() {
    let readme = include_str!("../../README.md")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    for phrase in [
        "a running run uses a new value from its next solve, and a restart restores 4",
        "{site?, min_alt_deg?, dead_zone?, centre_idle?, target?}",
        "`centre_idle`: 2 to 12, run-only",
        "The four is the session's `centre_idle`, 4 unless set.",
    ] {
        assert!(readme.contains(phrase), "the README lacks: {phrase}");
    }
}
