//! 077 US3: literal spans, shares and recorded calls are the oracle. Console time
//! follows paused tokio time; timed assertions allow at most 2 s for the 1 s poll.

use std::{sync::Arc, time::Duration};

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
const ACTIVE: &str = "an imaging plan is running: stop it first";
const END_STEPS: [&str; 3] = ["track_off", "rest 16 0", "cooler_off"];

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

    fn one() -> Self {
        Self::new(json!([{"target":"M42", "duration_s":3600}]))
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    async fn until(&self, elapsed_s: f64) {
        let left = T + elapsed_s - self.clock.now();
        assert!(left >= 0.0);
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

fn near(actual: &Value, expected: f64) {
    let actual = actual.as_f64().unwrap();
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

fn ended(rig: &Rig, reason: &str) -> Value {
    let view = rig.view();
    assert_eq!(view["state"], "ended");
    assert_eq!(view["ended"]["reason"], reason);
    assert!(!rig.plan.active());
    assert!(view["current"].is_null());
    assert!(view["next"].is_null());
    let alerts = view["alerts"].as_array().unwrap();
    let alert = alerts.iter().find(|a| a["kind"] == "plan_ended").unwrap();
    assert_eq!(alert["at"], view["ended"]["at"]);
    assert_eq!(alert["message"], view["ended"]["message"]);
    view
}

#[tokio::test(start_paused = true)]
async fn scenario_01_runs_the_earliest_set_first_and_finishes_both_shares() {
    let rig = Rig::new(json!([
        {"target":"M42", "duration_s":3600},
        {"target":"M45", "duration_s":1800}
    ]));
    rig.script.set_spans("M42", &[(T - 3600.0, T + 20_000.0)]);
    rig.script.set_spans("M45", &[(T - 3600.0, T + 6000.0)]);
    rig.script.push(ends(1800.0, 180));
    rig.script.push(ends(3600.0, 360));
    let start = rig.plan.start(By::Page).await.unwrap();
    assert_eq!(serde_json::to_value(start).unwrap()["state"], "running");
    rig.until(122.0).await;
    let current = rig.view();
    assert_eq!(current["by"], "page");
    assert_eq!(current["current"]["item"], 1);
    assert_eq!(current["current"]["target"], "M45");
    assert_eq!(current["current"]["run"], "run-1");
    near(&current["current"]["stacking_since"], T + 120.0);
    rig.until(5642.0).await;
    assert_eq!(
        rig.script.calls(),
        [
            "start M45 duration_s=1800 keep_subs=true",
            "start M42 duration_s=3600 keep_subs=true",
            "track_off",
            "rest 16 0",
            "cooler_off"
        ]
    );
    let view = ended(&rig, "done");
    near(&view["ended"]["at"], T + 5640.0);
    for (item, seconds, subs) in [(0, 3600.0, 360), (1, 1800.0, 180)] {
        near(&view["items"][item]["stacked_s"], seconds);
        assert_eq!(view["items"][item]["stacked_subs"], subs);
        assert_eq!(view["items"][item]["done"], true);
        assert_eq!(view["items"][item]["runs"], 1);
        assert_eq!(view["items"][item]["failures"], 0);
    }
    assert_eq!(view["ended"]["rested"], true);
}

#[tokio::test(start_paused = true)]
async fn scenario_02_dawn_saves_the_run_before_resting_and_turning_the_cooler_off() {
    let rig = Rig::new(json!([{"target":"M42", "until_set":true}]));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Mcp).await.unwrap();
    rig.until(30_002.0).await;
    assert_eq!(
        rig.script.calls(),
        [
            "start M42 duration_s=43200 keep_subs=true",
            "stop_run",
            "track_off",
            "rest 16 0",
            "cooler_off"
        ]
    );
    let view = ended(&rig, "night_end");
    near(&view["ended"]["at"], T + 30_000.0);
    near(&view["items"][0]["stacked_s"], 29_880.0);
    assert_eq!(view["items"][0]["stacked_subs"], 2988);
    assert_eq!(view["items"][0]["runs"], 1);
    assert_eq!(view["items"][0]["failures"], 0);
    assert_eq!(view["by"], "mcp");
    let calls = rig.script.timed_calls();
    assert!((calls[1].0 - (T + 30_000.0)).abs() <= 2.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_03_waits_without_starting_until_the_target_rises() {
    let rig = Rig::one();
    rig.script.set_spans("M42", &[(T + 1800.0, T + 9000.0)]);
    rig.script.push(ends(3600.0, 360));
    let start = rig.plan.start(By::Page).await.unwrap();
    assert_eq!(serde_json::to_value(start).unwrap()["state"], "waiting");
    rig.until(1000.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "waiting");
    assert_eq!(view["next"]["at"], T + 1800.0);
    assert!(rig.script.calls().is_empty());
    rig.until(1802.0).await;
    assert_eq!(
        rig.script.calls(),
        ["start M42 duration_s=3600 keep_subs=true"]
    );
    assert!((rig.script.timed_calls()[0].0 - (T + 1800.0)).abs() <= 2.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_04_too_low_closes_only_the_span_that_was_running() {
    let rig = Rig::new(json!([{"target":"M42", "until_set":true}]));
    rig.script.set_spans(
        "M42",
        &[(T - 600.0, T + 20_000.0), (T + 25_000.0, T + 29_000.0)],
    );
    rig.script.push(Scripted::Ends {
        lead_s: 120.0,
        stack_s: 2880.0,
        reason: "too_low",
        subs: 288,
        saved: true,
    });
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(24_999.0).await;
    assert_eq!(
        rig.script.calls(),
        ["start M42 duration_s=43200 keep_subs=true"]
    );
    assert_eq!(rig.view()["next"]["at"], T + 25_000.0);
    rig.until(25_002.0).await;
    assert_eq!(rig.script.calls().len(), 2);
    assert_eq!(
        rig.script.calls()[1],
        "start M42 duration_s=43200 keep_subs=true"
    );
    assert!((rig.script.timed_calls()[1].0 - (T + 25_000.0)).abs() <= 2.0);
    rig.until(30_002.0).await;
    let view = ended(&rig, "night_end");
    assert_eq!(view["items"][0]["runs"], 2);
    assert_eq!(view["items"][0]["failures"], 0);
    near(&view["items"][0]["stacked_s"], 7760.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_05_a_failed_item_yields_to_the_other_target() {
    let rig = Rig::new(json!([
        {"target":"M45", "duration_s":3600}, {"target":"M42", "duration_s":3600}
    ]));
    rig.script.set_spans("M45", &[(T - 3600.0, T + 6000.0)]);
    rig.script.set_spans("M42", &[(T - 3600.0, T + 20_000.0)]);
    rig.script.push(Scripted::Ends {
        lead_s: 700.0,
        stack_s: 0.0,
        reason: "subs_failing",
        subs: 0,
        saved: false,
    });
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(702.0).await;
    assert_eq!(
        rig.script.calls(),
        [
            "start M45 duration_s=3600 keep_subs=true",
            "start M42 duration_s=3600 keep_subs=true"
        ]
    );
    let view = rig.view();
    assert_eq!(view["items"][0]["failures"], 1);
    assert_eq!(view["items"][0]["runs"], 1);
    assert_eq!(view["items"][0]["stacked_subs"], 0);
    assert_eq!(view["current"]["run"], "run-2");
    // Re-reading the runner's retained ending must not count it twice.
    rig.until(704.0).await;
    assert_eq!(rig.view()["items"][0]["runs"], 1);
}

#[tokio::test(start_paused = true)]
async fn scenario_06_a_lasting_refusal_ends_with_its_words_and_the_end_steps() {
    let rig = Rig::one();
    for _ in 0..6 {
        rig.script
            .push(Scripted::Refused("the imaging camera is not ready".into()));
    }
    rig.plan.start(By::Page).await.unwrap();
    rig.until(310.0).await;
    let view = ended(&rig, "refused");
    assert!(view["ended"]["message"]
        .as_str()
        .unwrap()
        .contains("the imaging camera is not ready"));
    assert_eq!(&rig.script.calls()[6..], END_STEPS);
    assert_eq!(view["items"][0]["runs"], 0);
}

#[tokio::test(start_paused = true)]
async fn scenario_07_an_unasked_stop_or_target_change_is_the_observer() {
    // A push by hand is no longer the observer's rest: imaging_plan_push.rs.
    for reason in ["stopped", "target_changed"] {
        let rig = Rig::one();
        rig.script.push(Scripted::Stacks { lead_s: 120.0 });
        rig.plan.start(By::Page).await.unwrap();
        rig.until(1000.0).await;
        rig.script.end_run(reason, true);
        rig.until(1002.0).await;
        let view = ended(&rig, "observer");
        assert_eq!(&rig.script.calls()[1..], END_STEPS);
        near(&view["items"][0]["stacked_s"], 880.0);
        assert_eq!(view["items"][0]["stacked_subs"], 88);
        assert_eq!(view["items"][0]["runs"], 1);
        assert_eq!(view["items"][0]["failures"], 0);
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_08_the_cooler_is_turned_off_even_when_rest_fails() {
    for rest_fails in [true, false] {
        let rig = Rig::one();
        if rest_fails {
            rig.script.fail_rest("Sun is up");
        }
        rig.script.push(ends(3600.0, 360));
        rig.plan.start(By::Page).await.unwrap();
        rig.until(3722.0).await;
        let view = ended(&rig, "done");
        assert_eq!(view["ended"]["rested"], !rest_fails);
        assert_eq!(&rig.script.calls()[1..], END_STEPS);
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_09_start_and_set_refuse_in_the_required_order_without_start_calls() {
    let rig = Rig::new(json!([]));
    rig.script
        .set_busy(Some("an imaging run is running: stop it first"));
    refused(rig.plan.start(By::Page).await, "no imaging plan is set");
    assert!(rig.script.calls().is_empty());

    let rig = Rig::one();
    rig.script.set_spans("M42", &[(T + 1800.0, T + 9000.0)]);
    rig.plan.start(By::Page).await.unwrap();
    rig.script
        .set_busy(Some("an imaging run is running: stop it first"));
    refused(rig.plan.start(By::Page).await, ACTIVE);
    refused(
        rig.plan
            .set(plan::validate(&json!({"items":[{"target":"M45", "subs":200}]})).unwrap()),
        ACTIVE,
    );
    assert!(rig.script.calls().is_empty());

    let rig = Rig::one();
    rig.script
        .set_busy(Some("an imaging run is running: stop it first"));
    rig.script
        .refuse_night("the night is over: astronomical dawn has passed");
    refused(
        rig.plan.start(By::Page).await,
        "an imaging run is running: stop it first",
    );
    rig.script.set_busy(None);
    refused(
        rig.plan.start(By::Page).await,
        "the night is over: astronomical dawn has passed",
    );
    assert!(rig.script.calls().is_empty());
    assert!(rig.view()["night"].is_null());
    assert_eq!(
        rig.view()["message"],
        "the night is over: astronomical dawn has passed"
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_10_starting_an_ended_plan_resets_all_progress() {
    let rig = Rig::one();
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3722.0).await;
    ended(&rig, "done");
    assert_eq!(rig.view()["alerts"].as_array().unwrap().len(), 1);
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    let restarted = serde_json::to_value(rig.plan.start(By::Mcp).await.unwrap()).unwrap();
    assert_eq!(restarted["state"], "running");
    for key in ["stacked_s", "stacked_subs", "runs", "failures"] {
        assert_eq!(restarted["items"][0][key].as_f64().unwrap(), 0.0);
    }
    assert!(restarted["ended"].is_null());
    assert!(restarted["alerts"].as_array().unwrap().is_empty());
    rig.until(3724.0).await;
    assert_eq!(
        rig.script.calls().last().unwrap(),
        "start M42 duration_s=3600 keep_subs=true"
    );
    rig.script.end_run("stopped", true);
    rig.until(3726.0).await;
    let alerts = rig.view()["alerts"].clone();
    assert_eq!(alerts.as_array().unwrap().len(), 1);
    let replaced = rig
        .plan
        .set(
            plan::validate(&json!({
                "items":[{"target":"M45", "subs":200}]
            }))
            .unwrap(),
        )
        .unwrap()
        .unwrap();
    let replaced = serde_json::to_value(replaced).unwrap();
    assert_eq!(replaced["alerts"], alerts);
    assert_eq!(replaced["state"], "ready");
    assert_eq!(replaced["items"][0]["target"], "M45");
    assert_eq!(replaced["items"][0]["runs"], 0);
}

#[tokio::test(start_paused = true)]
async fn scenario_11_ready_items_keep_only_their_requested_share_key() {
    let rig = Rig::new(json!([
        {"target":"M42", "duration_s":3600},
        {"target":"M45", "until_set":true},
        {"target":"NGC 752", "subs":200, "keep_subs":false}
    ]));
    let view = rig.view();
    assert_eq!(view["state"], "ready");
    assert_eq!(view["rest"], json!({"alt_deg":16.0,"az_deg":0.0}));
    assert_eq!(
        view["night"],
        json!({"end":T+30_000.0,"sunrise":T+34_000.0})
    );
    for (index, key, value, target) in [
        (0, "duration_s", json!(3600.0), "M42"),
        (1, "until_set", json!(true), "M45"),
        (2, "subs", json!(200), "NGC 752"),
    ] {
        let item = &view["items"][index];
        assert_eq!(item[key], value);
        assert_eq!(item["target"], target);
        assert_eq!(item["name"], target);
        for other in ["duration_s", "until_set", "subs"] {
            if other != key {
                assert!(item.get(other).is_none(), "{item}");
            }
        }
    }
    assert_eq!(view["items"][2]["keep_subs"], false);
    assert!(!rig.plan.active());
}

#[tokio::test(start_paused = true)]
async fn scenario_12_empty_items_clear_a_ready_plan_but_leave_an_active_plan_running() {
    let rig = Rig::one();
    assert!(rig.plan.set(vec![]).unwrap().is_none());
    assert!(rig.plan.view().is_none());
    refused(rig.plan.start(By::Page).await, "no imaging plan is set");
    assert!(rig.script.calls().is_empty());

    let rig = Rig::one();
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    refused(rig.plan.set(vec![]), ACTIVE);
    rig.until(122.0).await;
    assert_eq!(rig.view()["state"], "running");
    assert!(rig.plan.active());
    assert_eq!(rig.view()["items"][0]["target"], "M42");
    rig.until(3722.0).await;
    ended(&rig, "done");
}

/// FR-021 takes priority over FR-019's retry wait. Literal dawn and the script's
/// delayed refusal are the oracle; the 1 s poll has the same 2 s tolerance as S2.
#[tokio::test(start_paused = true)]
async fn dawn_ends_the_plan_before_a_refused_starts_next_try() {
    let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
    let script = Script::new(clock.clone(), T + 600.0, T + 4000.0);
    let plan = Plan::new(script.steps(), clock.clone());
    plan.set(
        plan::validate(&json!({
            "items": [{"target": "M42", "until_set": true}]
        }))
        .unwrap(),
    )
    .unwrap();
    let rig = Rig {
        clock,
        script,
        plan,
    };
    // A start is possible with 600 s of night left (540 s are required), but
    // its refusal arrives only 50 s before dawn. Its next try is after dawn.
    rig.script.set_start_delay(550.0);
    rig.script
        .push(Scripted::Refused("the imaging camera is not ready".into()));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(552.0).await;
    let retrying = rig.view();
    assert!(rig.plan.active());
    assert!(retrying["ended"].is_null());
    near(&retrying["next"]["at"], T + 610.0);
    assert!(retrying["message"]
        .as_str()
        .unwrap()
        .contains("the imaging camera is not ready"));
    rig.until(599.0).await;
    assert!(rig.plan.active());
    assert_eq!(
        rig.script.calls(),
        ["start M42 duration_s=43200 keep_subs=true"]
    );

    rig.until(602.0).await;
    let view = ended(&rig, "night_end");
    near(&view["ended"]["at"], T + 600.0);
    assert_eq!(&rig.script.calls()[1..], END_STEPS);
    assert_eq!(view["ended"]["rested"], true);
    for key in ["stacked_s", "stacked_subs", "runs", "failures"] {
        assert_eq!(view["items"][0][key].as_f64().unwrap(), 0.0);
    }
    for (at, _) in &rig.script.timed_calls()[1..] {
        assert!((at - (T + 600.0)).abs() <= 2.0);
    }
    // The pending retry must never start another run after the end steps.
    rig.until(620.0).await;
    assert_eq!(rig.script.calls().len(), 4);
}
