//! 077 US9: literal messages, alert order and the README's words are the
//! independent oracles; scripted calls are checked in order. Polling times
//! allow at most 2 s.

use std::{fs, path::Path, sync::Arc, time::Duration};

use finder::{
    imaging::{
        plan::{
            self,
            script::{Script, Scripted},
            Plan,
        },
        run::By,
        Refusal,
    },
    session::Clock,
    simulate::ConsoleClock,
};
use serde_json::{json, Value};
use simulator::VirtualClock;

const T: f64 = 1_768_528_800.0;
const DONE_SENTENCE: &str =
    "Every target has had its share, or none can run again tonight: the imaging plan ended.";
const REST_FAILED: &str = "The rest move failed: Sun is up. Cap the tube before sunrise.";
const NOT_RESTING: &str = "The plan was set not to rest the telescope: Track and the cooler are off, and the telescope was not moved. Cap the tube before sunrise.";
const README_TEXTS: [&str; 16] = [
    "starts one imaging run at a time",
    "it starts the one that sets soonest",
    "A target whose run failed waits until every other target that can run has had a turn",
    "At astronomical dawn",
    "toward the visible pole, 1° above the minimum altitude",
    // 092 added the push by hand; US9's sentence stays as the rule without one.
    "Only the console's Stop, or the plan's own stop without the rest, ends a plan set to rest with nothing moved",
    "Only the console's Stop, a push by hand, or the plan's own stop without the rest, ends a plan set to rest with nothing moved",
    "A second sync makes the rest land where it aims",
    "waits 5 minutes, then goes on anyway",
    "still paused with Track off after 10 minutes",
    "two runs in a row",
    "every 15 minutes for up to 90 minutes",
    "A run that ends too low never counts as failed",
    "The copy a scope node keeps is not counted",
    "A plan set not to rest ends its night with Track and the cooler off and the telescope where it is",
    "Every target has had its share, or none can run again tonight",
];

struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
}

impl Rig {
    fn bare() -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let plan = Plan::new(script.steps(), clock.clone());
        Self {
            clock,
            script,
            plan,
        }
    }

    fn new(items: Value) -> Self {
        let rig = Self::bare();
        rig.plan
            .set(plan::validate(&json!({"items": items})).unwrap())
            .unwrap();
        rig
    }

    fn m42() -> Self {
        Self::new(json!([{"target":"M42", "duration_s":3600}]))
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    async fn until(&self, seconds: f64) {
        let left = T + seconds - self.clock.now();
        assert!(left >= 0.0, "{left} s behind");
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }
}

fn ends(stack_s: f64, subs: u64) -> Scripted {
    Scripted::Ends {
        lead_s: 120.0,
        stack_s,
        reason: "duration_limit",
        subs,
        saved: true,
    }
}

fn near(value: &Value, expected: f64) {
    let actual = value.as_f64().unwrap();
    assert!(
        (actual - expected).abs() <= 2.0,
        "{actual} != {expected} within 2 s"
    );
}

fn refused<T: std::fmt::Debug>(result: Result<T, Refusal>, words: &str) {
    let refusal = result.unwrap_err();
    assert_eq!(refusal.status, 409);
    assert_eq!(refusal.message, words);
}

fn kinds(view: &Value) -> Vec<String> {
    view["alerts"]
        .as_array()
        .unwrap()
        .iter()
        .map(|alert| alert["kind"].as_str().unwrap().to_string())
        .collect()
}

/// US9-S1: a failed rest says so in the ending's message and adds a
/// `rest_failed` alert after the `plan_ended` alert.
#[tokio::test(start_paused = true)]
async fn scenario_01_a_failed_rest_says_so_and_alerts_after_the_ending() {
    let rig = Rig::m42();
    rig.script.fail_rest("Sun is up");
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3722.0).await;

    let view = rig.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "done", "{view}");
    assert_eq!(view["ended"]["rested"], false, "{view}");
    let message = view["ended"]["message"].as_str().unwrap();
    assert!(message.starts_with(DONE_SENTENCE), "{message}");
    assert!(message.contains(REST_FAILED), "{message}");

    let alerts = view["alerts"].as_array().unwrap();
    let kinds = kinds(&view);
    let ending = kinds.iter().position(|k| k == "plan_ended").unwrap();
    let failed = kinds.iter().position(|k| k == "rest_failed").unwrap();
    assert!(
        ending < failed,
        "rest_failed must follow plan_ended: {kinds:?}"
    );
    let last_two: Vec<_> = kinds.iter().rev().take(2).rev().cloned().collect();
    assert_eq!(last_two, ["plan_ended", "rest_failed"], "{kinds:?}");
    for alert in [&alerts[ending], &alerts[failed]] {
        assert!(alert["at"].is_number(), "{alert}");
        assert!(alert["message"].is_string(), "{alert}");
    }
    assert_eq!(alerts[ending]["message"], view["ended"]["message"]);
    assert_eq!(alerts[ending]["at"], view["ended"]["at"]);
    assert_eq!(alerts[failed]["message"], REST_FAILED);
}

/// US9-S2: a rested ending says where the telescope is, reports a cooler
/// failure, and `plan.stop(false)` says Track is off and nothing moved.
#[tokio::test(start_paused = true)]
async fn scenario_02_a_rested_ending_says_so_reports_a_cooler_failure_and_stops_without_rest() {
    let rig = Rig::m42();
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3722.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["rested"], true, "{view}");
    let message = view["ended"]["message"].as_str().unwrap();
    assert!(
        message.contains("Every target has had its share, or none can run again tonight"),
        "{message}"
    );
    assert!(
        message.contains("The telescope rests due north at 16°, with the cooler off."),
        "{message}"
    );
    let alert_kinds = kinds(&view);
    assert_eq!(
        alert_kinds
            .iter()
            .filter(|k| k.as_str() == "plan_ended")
            .count(),
        1,
        "{alert_kinds:?}"
    );
    assert!(
        !alert_kinds.iter().any(|k| k == "rest_failed"),
        "{alert_kinds:?}"
    );

    // When the cooler could not be turned off, the ending names it instead.
    let rig = Rig::m42();
    rig.script.fail_cooler("no cooler answer");
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3722.0).await;
    let view = rig.view();
    let message = view["ended"]["message"].as_str().unwrap();
    assert!(
        message.contains("the cooler could not be turned off: no cooler answer"),
        "{message}"
    );
    assert!(!kinds(&view).iter().any(|k| k == "rest_failed"));

    // A stop without the rest moves nothing and says to cap the tube.
    let rig = Rig::m42();
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(122.0).await;
    rig.plan.stop(false);
    rig.until(126.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "plan_stopped", "{view}");
    assert_eq!(view["ended"]["rested"], false, "{view}");
    let message = view["ended"]["message"].as_str().unwrap();
    assert!(
        message.contains(
            "The imaging plan was stopped. Track is off; the telescope was not moved. Cap the tube before sunrise."
        ),
        "{message}"
    );
}

/// US9-S3: `README.md` ends with `## An imaging plan`, after the field
/// checklist, holding every text the story names.
#[test]
fn scenario_03_the_readme_ends_with_an_imaging_plan_section() {
    let readme = fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md"))
        .expect("finder's committed README must be readable");
    let checklist = readme
        .find("### Field checklist: the first imaging run")
        .expect("missing field checklist heading");
    let (before, section) = readme
        .split_once("\n## An imaging plan\n")
        .expect("missing ## An imaging plan heading");
    assert!(
        before.len() > checklist,
        "## An imaging plan must follow the field checklist"
    );
    assert!(
        !section.contains("\n## "),
        "## An imaging plan must be the last section"
    );
    for text in README_TEXTS {
        assert!(section.contains(text), "missing {text:?}");
    }
}

/// US9-S4: `rest_at_end` false skips the rest move and says so, both when the
/// plan ends `done` and when it reaches the night's end.
#[tokio::test(start_paused = true)]
async fn scenario_04_a_plan_set_not_to_rest_skips_the_rest_and_says_so() {
    let rig = Rig::m42();
    rig.script.set_spans("M42", &[(T - 3600.0, T + 20_000.0)]);
    rig.script.push(ends(3600.0, 360));
    assert_eq!(
        serde_json::to_value(rig.plan.set_rest_at_end(false).unwrap()).unwrap()["rest_at_end"],
        false
    );
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3722.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "done", "{view}");
    assert_eq!(view["ended"]["rested"], false, "{view}");
    assert_eq!(
        rig.script.calls(),
        [
            "start M42 duration_s=3600 keep_subs=true",
            "track_off",
            "cooler_off"
        ]
    );
    let message = view["ended"]["message"].as_str().unwrap();
    assert!(message.contains(NOT_RESTING), "{message}");
    let kinds = kinds(&view);
    assert_eq!(
        kinds.iter().filter(|k| k.as_str() == "plan_ended").count(),
        1,
        "{kinds:?}"
    );
    assert!(!kinds.iter().any(|k| k == "rest_failed"), "{kinds:?}");

    let rig = Rig::new(json!([{"target":"M42", "until_set":true}]));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.set_rest_at_end(false).unwrap();
    rig.plan.start(By::Page).await.unwrap();
    rig.until(30_002.0).await;
    let view = rig.view();
    assert_eq!(view["ended"]["reason"], "night_end", "{view}");
    assert_eq!(
        rig.script.calls(),
        [
            "start M42 duration_s=43200 keep_subs=true",
            "stop_run",
            "track_off",
            "cooler_off"
        ]
    );
    near(&view["ended"]["at"], T + 30_000.0);
}

/// US9-S5: `set_rest_at_end` is refused with no plan, kept by `set` on a
/// ready plan, and changed while the plan runs.
#[tokio::test(start_paused = true)]
async fn scenario_05_the_rest_choice_is_refused_unset_kept_by_set_and_changed_while_running() {
    let rig = Rig::bare();
    refused(rig.plan.set_rest_at_end(false), "no imaging plan is set");

    let rig = Rig::m42();
    assert_eq!(rig.view()["rest_at_end"], true, "{}", rig.view());
    let view = serde_json::to_value(rig.plan.set_rest_at_end(false).unwrap()).unwrap();
    assert_eq!(view["rest_at_end"], false, "{view}");
    let replaced = rig
        .plan
        .set(
            plan::validate(&json!({
                "items": [
                    {"target":"M42", "duration_s":3600},
                    {"target":"M45", "until_set":true}
                ]
            }))
            .unwrap(),
        )
        .unwrap()
        .unwrap();
    assert_eq!(
        serde_json::to_value(replaced).unwrap()["rest_at_end"],
        false
    );
    assert_eq!(rig.view()["rest_at_end"], false, "{}", rig.view());

    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    let view = serde_json::to_value(rig.plan.set_rest_at_end(true).unwrap()).unwrap();
    assert_eq!(view["rest_at_end"], true, "{view}");
    assert!(
        matches!(view["state"].as_str().unwrap(), "running" | "waiting"),
        "{view}"
    );
    rig.until(30_002.0).await;
    assert_eq!(
        rig.script.calls(),
        [
            "start M42 duration_s=3600 keep_subs=true",
            "stop_run",
            "track_off",
            "rest 16 0",
            "cooler_off"
        ]
    );
}

/// US9-S6: the plan's own stop follows its own `rest`, whatever `rest_at_end`
/// says.
#[tokio::test(start_paused = true)]
async fn scenario_06_the_plan_stops_own_rest_decides_over_the_choice() {
    let rig = Rig::m42();
    rig.plan.set_rest_at_end(false).unwrap();
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(122.0).await;
    rig.plan.stop(true);
    rig.until(126.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "plan_stopped", "{view}");
    assert_eq!(view["ended"]["rested"], true, "{view}");
    assert_eq!(
        &rig.script.calls()[1..],
        ["stop_run", "track_off", "rest 16 0", "cooler_off"]
    );
    let message = view["ended"]["message"].as_str().unwrap();
    assert!(
        message.contains("The telescope rests due north at 16°, with the cooler off."),
        "{message}"
    );
}

/// US9-S7: a list set on an ended plan starts with `rest_at_end` true again,
/// and an ended plan refuses a change to its rest choice.
#[tokio::test(start_paused = true)]
async fn scenario_07_a_list_set_on_an_ended_plan_starts_resting_again() {
    let rig = Rig::m42();
    rig.plan.set_rest_at_end(false).unwrap();
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(122.0).await;
    rig.plan.stop(false);
    rig.until(126.0).await;
    assert_eq!(rig.view()["state"], "ended", "{}", rig.view());

    refused(
        rig.plan.set_rest_at_end(true),
        "the imaging plan is ending or has ended",
    );
    let view = rig
        .plan
        .set(plan::validate(&json!({"items":[{"target":"M42","duration_s":3600}]})).unwrap())
        .unwrap()
        .unwrap();
    let view = serde_json::to_value(view).unwrap();
    assert_eq!(view["state"], "ready", "{view}");
    assert_eq!(view["rest_at_end"], true, "{view}");
}
