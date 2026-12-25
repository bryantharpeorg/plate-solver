//! 092 US4: how an imaging plan ends. Literal words, the plan script's recorded
//! calls and their console times, and the committed README are the oracles.
//! Console time follows paused tokio time; a time that waits on the 1 s poll
//! allows 2 s.

use std::{fs, path::Path, sync::Arc, time::Duration};

use finder::{
    imaging::{
        plan::{
            self,
            script::{Script, Scripted},
            Plan,
        },
        run::By,
    },
    session::Clock,
    simulate::ConsoleClock,
};
use serde_json::{json, Value};
use simulator::VirtualClock;

const T: f64 = 1_768_528_800.0;
const STOP_WORDS: &str =
    "Stop: the imaging plan ended and moved nothing. Cap the tube before sunrise.";
const REST_FAILED: &str = "The rest move failed: Sun is up. Cap the tube before sunrise. The cooler could not be turned off: no cooler answer.";
const NOT_ENDED: &str = "The imaging run on M42 had not ended 30 s after it was stopped: the plan counted it and went on.";
const RESTING_NORTH: &str = "The telescope rests due north at 16°, with the cooler off.";

struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
}

impl Rig {
    fn new(items: Value) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let plan = Plan::new(script.steps(), clock.clone());
        plan.set(plan::validate(&json!({"items": items})).unwrap())
            .unwrap();
        Self {
            clock,
            script,
            plan,
        }
    }

    /// `M45`, a time share of 1,800 s.
    fn m45() -> Self {
        Self::new(json!([{"target":"M45", "duration_s":1800}]))
    }

    /// `M42`, a time share of 3,600 s.
    fn m42() -> Self {
        Self::new(json!([{"target":"M42", "duration_s":3600}]))
    }

    /// `M42` until it sets.
    fn until_set() -> Self {
        Self::new(json!([{"target":"M42", "until_set":true}]))
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    async fn until(&self, elapsed_s: f64) {
        let left = T + elapsed_s - self.clock.now();
        assert!(left >= 0.0, "{elapsed_s} is already past");
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }

    /// The first start, a run that stacks from 120 s until it is stopped.
    async fn start_stacking(&self) {
        self.script.push(Scripted::Stacks { lead_s: 120.0 });
        self.plan.start(By::Page).await.unwrap();
    }

    fn alert(&self, kind: &str) -> Value {
        self.view()["alerts"]
            .as_array()
            .unwrap()
            .iter()
            .find(|alert| alert["kind"] == kind)
            .unwrap_or_else(|| panic!("no {kind} alert in {}", self.view()))
            .clone()
    }
}

fn kinds(view: &Value) -> Vec<&str> {
    view["alerts"]
        .as_array()
        .unwrap()
        .iter()
        .map(|alert| alert["kind"].as_str().unwrap())
        .collect()
}

/// A run that stacks from 120 s for `stack_s` and saves a stack on its own.
fn ends(stack_s: f64, subs: u64) -> Scripted {
    Scripted::Ends {
        lead_s: 120.0,
        stack_s,
        reason: "duration_limit",
        subs,
        saved: true,
    }
}

fn near(actual: f64, expected: f64) {
    assert!(
        (actual - expected).abs() <= 2.0,
        "{actual} != {expected} within 2 s"
    );
}

/// The plan has ended with this reason and rest, and says so in its alert.
fn ended(rig: &Rig, reason: &str, rested: bool) -> Value {
    let view = rig.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], reason, "{view}");
    assert_eq!(view["ended"]["rested"], rested, "{view}");
    assert!(!rig.plan.active());
    assert_eq!(
        rig.alert("plan_ended")["message"],
        view["ended"]["message"],
        "{view}"
    );
    view
}

/// The console's Stop ended the plan: its words, nothing moved, the cooler off
/// once the run had ended at `not_before` seconds after the start.
fn stopped(rig: &Rig, not_before: f64) {
    let view = ended(rig, "stopped", false);
    assert_eq!(view["ended"]["message"], STOP_WORDS, "{view}");
    let calls = rig.script.timed_calls();
    assert_eq!(calls.len(), 2, "{calls:?}");
    assert_eq!(calls[1].1, "cooler_off");
    assert!(
        calls[1].0 >= T + not_before,
        "the cooler went off at {} before the run ended",
        calls[1].0 - T
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_01_the_plans_stop_then_the_consoles_stop_ends_the_plan_stopped() {
    let rig = Rig::m45();
    rig.start_stacking().await;
    rig.until(122.0).await;
    // No await between the two.
    rig.plan.stop(true);
    rig.plan.observer_stopped();
    rig.until(132.0).await;
    rig.script.end_run("stopped", true);
    rig.until(140.0).await;
    stopped(&rig, 132.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_02_the_consoles_stop_then_the_plans_stop_ends_the_plan_stopped() {
    let rig = Rig::m45();
    rig.start_stacking().await;
    rig.until(122.0).await;
    rig.plan.observer_stopped();
    let answer = rig.plan.stop(true).unwrap();
    assert_eq!(answer.state, "resting");
    rig.until(132.0).await;
    rig.script.end_run("stopped", true);
    rig.until(140.0).await;
    stopped(&rig, 132.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_03_starting_an_ended_plan_rests_again() {
    let rig = Rig::until_set();
    rig.plan.set_rest_at_end(false).unwrap();
    rig.start_stacking().await;
    rig.until(122.0).await;
    rig.plan.stop(false);
    rig.until(126.0).await;
    ended(&rig, "plan_stopped", false);
    let first = rig.script.calls().len();

    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    let started = rig.plan.start(By::Page).await.unwrap();
    assert!(started.rest_at_end);
    rig.until(30_002.0).await;
    let calls = rig.script.calls();
    assert!(calls[first].starts_with("start M42 "), "{calls:?}");
    assert_eq!(
        &calls[first + 1..],
        ["stop_run", "track_off", "rest 16 0", "cooler_off"]
    );
    ended(&rig, "night_end", true);
}

#[tokio::test(start_paused = true)]
async fn scenario_04_a_failed_rest_and_a_failed_cooler_share_the_rest_failed_alert() {
    let rig = Rig::m42();
    rig.script.fail_rest("Sun is up");
    rig.script.fail_cooler("no cooler answer");
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3730.0).await;
    let view = ended(&rig, "done", false);
    assert_eq!(kinds(&view), ["plan_ended", "rest_failed"], "{view}");
    assert_eq!(view["alerts"][1]["message"], REST_FAILED);
    assert!(
        view["ended"]["message"]
            .as_str()
            .unwrap()
            .ends_with(REST_FAILED),
        "{view}"
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_05_a_run_not_ended_after_30_s_is_counted_and_named() {
    let rig = Rig::until_set();
    rig.script.set_save_delay(40.0);
    rig.start_stacking().await;
    rig.until(30_040.0).await;
    let timed = rig.script.timed_calls();
    let names: Vec<_> = timed.iter().map(|(_, call)| call.as_str()).collect();
    assert_eq!(
        names[1..],
        ["stop_run", "track_off", "rest 16 0", "cooler_off"]
    );
    near(timed[1].0, T + 30_000.0);
    assert!(
        timed[2].0 >= T + 30_029.0,
        "Track went off at {} before the 30 s wait ended",
        timed[2].0 - T
    );
    near(timed[2].0, T + 30_030.0);

    let view = rig.view();
    assert_eq!(kinds(&view), ["run_not_ended", "plan_ended"], "{view}");
    assert_eq!(view["alerts"][0]["message"], NOT_ENDED);
    near(view["alerts"][0]["at"].as_f64().unwrap(), T + 30_030.0);
    for until in [30_040.0, 30_100.0] {
        rig.until(until).await;
        let item = &rig.view()["items"][0];
        assert_eq!(item["runs"], 1);
        assert_eq!(item["failures"], 0);
        near(item["stacked_s"].as_f64().unwrap(), 29_910.0);
    }
    assert!(rig.view()["current"].is_null());
}

#[tokio::test(start_paused = true)]
async fn scenario_06_the_night_refused_and_observer_endings_keep_their_words() {
    let rig = Rig::until_set();
    rig.start_stacking().await;
    rig.until(30_010.0).await;
    let view = ended(&rig, "night_end", true);
    assert_eq!(
        view["ended"]["message"],
        format!("Astronomical dawn: the imaging plan ended. {RESTING_NORTH}")
    );

    // A refusal ends the plan once it has lasted five minutes.
    let rig = Rig::until_set();
    for _ in 0..6 {
        rig.script
            .push(Scripted::Refused("the imaging camera is not ready".into()));
    }
    rig.plan.start(By::Page).await.unwrap();
    rig.until(310.0).await;
    let view = ended(&rig, "refused", true);
    assert_eq!(
        view["ended"]["message"],
        format!(
            "The next imaging run was refused: the imaging camera is not ready. The imaging plan ended. {RESTING_NORTH}"
        )
    );

    let rig = Rig::until_set();
    rig.start_stacking().await;
    rig.until(1_000.0).await;
    rig.script.end_run("stopped", true);
    rig.until(1_010.0).await;
    let view = ended(&rig, "observer", true);
    assert_eq!(
        view["ended"]["message"],
        format!(
            "The imaging run ended stopped, which the imaging plan did not ask for: the imaging plan ended. {RESTING_NORTH}"
        )
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_07_the_rest_azimuth_and_the_cooler_failure_of_a_plan_set_not_to_rest() {
    let rig = Rig::m42();
    rig.script.set_rest_az(180.0);
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3730.0).await;
    let view = ended(&rig, "done", true);
    assert_eq!(
        rig.script.calls()[1..],
        ["track_off", "rest 16 180", "cooler_off"]
    );
    assert!(
        view["ended"]["message"]
            .as_str()
            .unwrap()
            .contains("The telescope rests due south at 16°, with the cooler off."),
        "{view}"
    );

    let rig = Rig::m42();
    rig.plan.set_rest_at_end(false).unwrap();
    rig.script.fail_cooler("no cooler answer");
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3730.0).await;
    let view = ended(&rig, "done", false);
    assert!(
        view["ended"]["message"].as_str().unwrap().ends_with(
            "The plan was set not to rest the telescope: Track is off; the telescope was not moved. Cap the tube before sunrise. The cooler could not be turned off: no cooler answer."
        ),
        "{view}"
    );
    assert_eq!(rig.script.calls()[1..], ["track_off", "cooler_off"]);
}

/// When the cooler was asked to go off, in seconds since T.
fn cooler_asked(rig: &Rig) -> Vec<f64> {
    let calls = rig.script.timed_calls().into_iter();
    calls
        .filter(|(_, call)| call == "cooler_off")
        .map(|(at, _)| (at - T).round())
        .collect()
}

#[tokio::test(start_paused = true)]
async fn a_cooler_left_on_is_asked_again_until_it_is_off() {
    let rig = Rig::m42();
    rig.script.fail_cooler("no cooler answer");
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3730.0).await;
    let first = cooler_asked(&rig)[0];
    let view = ended(&rig, "done", true);
    let message = view["ended"]["message"].as_str().unwrap();
    assert!(
        message.ends_with("; the cooler could not be turned off: no cooler answer."),
        "{message}"
    );

    rig.until(first + 90.0).await;
    rig.script.mend_cooler();
    rig.until(first + 1000.0).await;
    assert_eq!(cooler_asked(&rig), [first, first + 60.0, first + 120.0]);
    // The ending no longer says that it is on; what was said then stays in the alerts.
    let view = rig.view();
    let message = view["ended"]["message"].as_str().unwrap();
    assert!(message.ends_with(", with the cooler off."), "{message}");
    assert_eq!(view["message"], message);
    assert_eq!(kinds(&view), ["plan_ended", "cooler_off"], "{view}");
    assert_eq!(view["alerts"][1]["message"], "The cooler is off now.");
    near(view["alerts"][1]["at"].as_f64().unwrap(), T + first + 120.0);
}

#[tokio::test(start_paused = true)]
async fn a_cooler_left_on_is_let_be_once_somebody_uses_it() {
    for another_list in [false, true] {
        let rig = Rig::m42();
        rig.script.fail_cooler("no cooler answer");
        rig.script.push(ends(3600.0, 360));
        rig.plan.start(By::Page).await.unwrap();
        rig.until(3730.0).await;
        rig.script.mend_cooler();
        if another_list {
            rig.script.push(Scripted::Stacks { lead_s: 120.0 });
            rig.plan.start(By::Page).await.unwrap();
        } else {
            rig.script.take_cooler_over();
        }
        rig.until(4500.0).await;
        assert_eq!(cooler_asked(&rig).len(), 1);
        if !another_list {
            // It is still on, as far as the ending knows.
            let view = ended(&rig, "done", true);
            assert_eq!(kinds(&view), ["plan_ended"], "{view}");
            let message = view["ended"]["message"].as_str().unwrap();
            assert!(message.contains("could not be turned off"), "{message}");
        }
    }
}

#[test]
fn scenario_09_the_readme_says_how_a_plan_ends() {
    let readme = fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md"))
        .expect("finder's committed README must be readable");
    let at = readme
        .find("\n## An imaging plan\n")
        .expect("README lacks a line that is exactly ## An imaging plan");
    let section = &readme[at + 1..];
    let section = section.find("\n## ").map_or(section, |end| &section[..end]);
    for text in [
        "When the console's Stop and the plan's own stop come together, before the end steps begin, the plan ends `stopped`",
        "a list set on an ended plan, or a start of an ended plan, starts with it true again",
        "which also carries `The cooler could not be turned off: <words>.` when the cooler failed too",
        "A run that has not ended 30 s after it was stopped is counted as it stands, with a `run_not_ended` alert, and the end steps go on",
        "A plan whose console Stop was saved comes back ending with nothing moved and only the cooler turned off",
        "Starting a plan again clears its alerts; setting its list again keeps them",
    ] {
        assert!(
            section.contains(text),
            "README § An imaging plan lacks {text:?}"
        );
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_10_starting_a_plan_clears_its_alerts_and_setting_its_list_keeps_them() {
    let rig = Rig::m42();
    rig.script.fail_rest("Sun is up");
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3730.0).await;
    let view = ended(&rig, "done", false);
    assert_eq!(kinds(&view), ["plan_ended", "rest_failed"], "{view}");

    let set = rig
        .plan
        .set(plan::validate(&json!({"items":[{"target":"M42", "duration_s":3600}]})).unwrap())
        .unwrap()
        .unwrap();
    let set = serde_json::to_value(set).unwrap();
    assert_eq!(set["alerts"], view["alerts"]);

    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    let started = serde_json::to_value(rig.plan.start(By::Page).await.unwrap()).unwrap();
    assert_eq!(started["state"], "running");
    assert!(
        started["alerts"].as_array().unwrap().is_empty(),
        "{started}"
    );
}
