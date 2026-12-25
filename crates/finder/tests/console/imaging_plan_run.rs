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

/// FR-021 must also win over a pause's pending retry. The two literal failures
/// end at 700 s and 1,400 s; the next retry (2,300 s) is after dawn (2,000 s).
/// The independent oracle is the script's calls, with 2 s for the 1 s poll.
#[tokio::test(start_paused = true)]
async fn dawn_ends_a_paused_plan_before_its_next_retry() {
    let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
    let script = Script::new(clock.clone(), T + 2000.0, T + 4000.0);
    let plan = Plan::new(script.steps(), clock.clone());
    plan.set(
        plan::validate(&json!({"items": [
            {"target": "M45", "until_set": true},
            {"target": "M42", "until_set": true}
        ]}))
        .unwrap(),
    )
    .unwrap();
    let rig = Rig {
        clock,
        script,
        plan,
    };
    for _ in 0..2 {
        rig.script.push(Scripted::Ends {
            lead_s: 700.0,
            stack_s: 0.0,
            reason: "subs_failing",
            subs: 0,
            saved: false,
        });
    }
    // A pending run must stay unused once dawn ends the plan.
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(1402.0).await;
    assert_eq!(rig.view()["state"], "paused");
    near(&rig.view()["next"]["at"], T + 2300.0);
    assert_eq!(
        rig.script.calls(),
        [
            "start M45 duration_s=43200 keep_subs=true",
            "start M42 duration_s=43200 keep_subs=true",
            "track_off"
        ]
    );
    rig.until(1999.0).await;
    assert_eq!(rig.view()["state"], "paused");
    rig.until(2002.0).await;
    let view = ended(&rig, "night_end");
    near(&view["ended"]["at"], T + 2000.0);
    assert_eq!(&rig.script.calls()[3..], END_STEPS);
    for (at, _) in &rig.script.timed_calls()[3..] {
        assert!((at - (T + 2000.0)).abs() <= 2.0);
    }
    for item in view["items"].as_array().unwrap() {
        assert_eq!(item["runs"], 1);
        assert_eq!(item["failures"], 1);
        near(&item["stacked_s"], 0.0);
    }
    rig.until(2302.0).await;
    assert_eq!(rig.script.calls().len(), 6);
}

/// FR-015 forwards all three shares to the run. Literal requests and stacking
/// durations are the oracle, with 2 s for completion and exact sub counts.
#[tokio::test(start_paused = true)]
async fn shares_forward_the_sub_count_and_keep_subs_choice_to_the_run() {
    for (share, stack_s, reason, call) in [
        (
            json!({"duration_s": 3600.0}),
            3600.0,
            "duration_limit",
            "start M42 duration_s=3600 keep_subs=false",
        ),
        (
            json!({"until_set": true}),
            2000.0,
            "too_low",
            "start M42 duration_s=43200 keep_subs=false",
        ),
        (
            json!({"subs": 200}),
            2000.0,
            "subs_limit",
            "start M42 duration_s=43200 subs=200 keep_subs=false",
        ),
    ] {
        let mut item = share;
        item["target"] = json!("M42");
        item["keep_subs"] = json!(false);
        let rig = Rig::new(json!([item]));
        rig.script.push(Scripted::Ends {
            lead_s: 120.0,
            stack_s,
            reason,
            subs: 200,
            saved: true,
        });
        rig.plan.start(By::Page).await.unwrap();
        rig.until(stack_s + 122.0).await;
        assert_eq!(
            rig.script.calls(),
            [call, "track_off", "rest 16 0", "cooler_off"]
        );
        let view = ended(&rig, "done");
        near(&view["items"][0]["stacked_s"], stack_s);
        assert_eq!(view["items"][0]["stacked_subs"], 200);
        assert_eq!(view["items"][0]["runs"], 1);
        assert_eq!(view["items"][0]["failures"], 0);
        for (key, value) in item.as_object().unwrap() {
            assert_eq!(&view["items"][0][key], value);
        }
        for key in ["duration_s", "until_set", "subs"] {
            if item.get(key).is_none() {
                assert!(view["items"][0].get(key).is_none());
            }
        }
    }
}

/// FR-016's predicate is the oracle: any ordinary ending fails iff no stack
/// was saved or no sub was stacked. `too_low` is exempt. Progress is counted
/// even for failed runs; exact counts and 2 s of stacking tolerance apply.
#[tokio::test(start_paused = true)]
async fn run_failures_depend_on_the_saved_stack_and_not_the_ending_name() {
    for (reason, saved, subs, failures) in [
        ("duration_limit", false, 60, 1),
        ("duration_limit", true, 0, 1),
        ("subs_failing", true, 60, 0),
        ("too_low", false, 0, 0),
    ] {
        let rig = Rig::one();
        rig.script.push(Scripted::Ends {
            lead_s: 120.0,
            stack_s: 600.0,
            reason,
            subs,
            saved,
        });
        rig.script.push(Scripted::Stacks { lead_s: 120.0 });
        rig.plan.start(By::Page).await.unwrap();
        rig.until(722.0).await;
        let item = &rig.view()["items"][0];
        near(&item["stacked_s"], 600.0);
        assert_eq!(item["stacked_subs"], subs, "{reason}, saved={saved}");
        assert_eq!(item["runs"], 1, "{reason}, saved={saved}");
        assert_eq!(item["failures"], failures, "{reason}, saved={saved}");
        if reason == "too_low" {
            ended(&rig, "done");
            assert_eq!(&rig.script.calls()[1..], END_STEPS);
        } else {
            assert_eq!(rig.view()["current"]["run"], "run-2");
            assert_eq!(
                rig.script.calls()[1],
                "start M42 duration_s=3000 keep_subs=true"
            );
        }
    }
}

// The story's scenarios as whole evenings: every call the plan made, each with
// its console time, which the scenario_* tests above pin only in part.

const UNTIL_SET: &str = "start M42 duration_s=43200 keep_subs=true";
const HOUR: &str = "start M42 duration_s=3600 keep_subs=true";

/// These calls and no others, in order, each within 2 s of its second after T.
fn evening(rig: &Rig, expected: &[(f64, &str)]) {
    let calls: Vec<_> = expected.iter().map(|(_, call)| *call).collect();
    assert_eq!(rig.script.calls(), calls);
    for ((at, call), (second, _)) in rig.script.timed_calls().iter().zip(expected) {
        let at = at - T;
        assert!((at - second).abs() <= 2.0, "{call}: {at} != {second}");
    }
}

/// The calls so far, then Track off, the rest and the cooler off at `at`.
fn then_end_steps(mut calls: Vec<(f64, &str)>, at: f64) -> Vec<(f64, &str)> {
    calls.extend(END_STEPS.map(|call| (at, call)));
    calls
}

/// US3-S1.
#[tokio::test(start_paused = true)]
async fn evening_01_the_first_to_set_runs_first_and_both_shares_finish() {
    let rig = Rig::new(json!([
        {"target":"M42", "duration_s":3600},
        {"target":"M45", "duration_s":1800}
    ]));
    rig.script.set_spans("M42", &[(T - 3600.0, T + 20_000.0)]);
    rig.script.set_spans("M45", &[(T - 3600.0, T + 6000.0)]);
    rig.script.push(ends(1800.0, 180));
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(5642.0).await;
    let starts = vec![
        (0.0, "start M45 duration_s=1800 keep_subs=true"),
        (1920.0, HOUR),
    ];
    evening(&rig, &then_end_steps(starts, 5640.0));
    let view = ended(&rig, "done");
    near(&view["ended"]["at"], T + 5640.0);
    for (item, target, stacked_s) in [(0, "M42", 3600.0), (1, "M45", 1800.0)] {
        assert_eq!(view["items"][item]["target"], target);
        near(&view["items"][item]["stacked_s"], stacked_s);
        assert_eq!(view["items"][item]["done"], true);
    }
}

/// US3-S2.
#[tokio::test(start_paused = true)]
async fn evening_02_dawn_stops_the_run_and_then_makes_the_end_steps() {
    let rig = Rig::new(json!([{"target":"M42", "until_set":true}]));
    rig.script.set_spans("M42", &[(T - 3600.0, T + 50_000.0)]);
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(30_002.0).await;
    let run = vec![(0.0, UNTIL_SET), (30_000.0, "stop_run")];
    evening(&rig, &then_end_steps(run, 30_000.0));
    let view = ended(&rig, "night_end");
    near(&view["items"][0]["stacked_s"], 29_880.0);
}

/// US3-S3.
#[tokio::test(start_paused = true)]
async fn evening_03_nothing_is_asked_until_the_target_rises() {
    let rig = Rig::one();
    rig.script.set_spans("M42", &[(T + 1800.0, T + 9000.0)]);
    rig.script.push(ends(3600.0, 360));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(1000.0).await;
    assert_eq!(rig.view()["state"], "waiting");
    assert_eq!(rig.view()["next"]["at"], T + 1800.0);
    evening(&rig, &[]);
    rig.until(1802.0).await;
    evening(&rig, &[(1800.0, HOUR)]);
}

/// US3-S4.
#[tokio::test(start_paused = true)]
async fn evening_04_after_too_low_the_next_span_is_waited_for() {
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
    evening(&rig, &[(0.0, UNTIL_SET)]);
    rig.until(30_002.0).await;
    let runs = vec![
        (0.0, UNTIL_SET),
        (25_000.0, UNTIL_SET),
        (30_000.0, "stop_run"),
    ];
    evening(&rig, &then_end_steps(runs, 30_000.0));
    let view = ended(&rig, "night_end");
    assert_eq!(view["items"][0]["runs"], 2);
    assert_eq!(view["items"][0]["failures"], 0);
}

/// US3-S5.
#[tokio::test(start_paused = true)]
async fn evening_05_a_failed_run_gives_the_other_target_its_turn() {
    let rig = Rig::new(json!([
        {"target":"M45", "duration_s":3600},
        {"target":"M42", "duration_s":3600}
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
    evening(
        &rig,
        &[
            (0.0, "start M45 duration_s=3600 keep_subs=true"),
            (700.0, HOUR),
        ],
    );
    assert_eq!(rig.view()["items"][0]["failures"], 1);
}

/// US3-S6 under FR-019 as amended on 2026-12-24: the start is tried every
/// minute, and only a refusal that has lasted five minutes ends the plan.
#[tokio::test(start_paused = true)]
async fn evening_06_a_lasting_refusal_ends_the_plan_in_its_words() {
    let rig = Rig::one();
    for _ in 0..6 {
        rig.script
            .push(Scripted::Refused("the imaging camera is not ready".into()));
    }
    rig.plan.start(By::Page).await.unwrap();
    rig.until(310.0).await;
    let tries = (0..6).map(|n| (60.0 * f64::from(n), HOUR)).collect();
    evening(&rig, &then_end_steps(tries, 300.0));
    let view = ended(&rig, "refused");
    let message = view["ended"]["message"].as_str().unwrap();
    assert!(message.contains("the imaging camera is not ready"));
}

/// US3-S7. Spec 092 FR-005 (owner, 2026-12-19) replaces its `pushed_away`
/// half: somebody is at the telescope, so the plan ends with nothing rested.
#[tokio::test(start_paused = true)]
async fn evening_07_an_unasked_stop_rests_but_a_push_by_hand_does_not() {
    for (end, reason, rests) in [
        ("stopped", "observer", true),
        ("pushed_away", "pushed_away", false),
    ] {
        let rig = Rig::one();
        rig.script.push(Scripted::Stacks { lead_s: 120.0 });
        rig.plan.start(By::Page).await.unwrap();
        rig.until(1000.0).await;
        rig.script.end_run(end, true);
        rig.until(1002.0).await;
        let mut calls = then_end_steps(vec![(0.0, HOUR)], 1000.0);
        calls.retain(|(_, call)| rests || *call != "rest 16 0");
        evening(&rig, &calls);
        ended(&rig, reason);
    }
}

/// US3-S8.
#[tokio::test(start_paused = true)]
async fn evening_08_the_cooler_goes_off_after_a_rest_made_or_failed() {
    for (failure, rested) in [(Some("Sun is up"), false), (None, true)] {
        let rig = Rig::one();
        if let Some(words) = failure {
            rig.script.fail_rest(words);
        }
        rig.script.push(ends(3600.0, 360));
        rig.plan.start(By::Page).await.unwrap();
        rig.until(3722.0).await;
        evening(&rig, &then_end_steps(vec![(0.0, HOUR)], 3720.0));
        assert_eq!(ended(&rig, "done")["ended"]["rested"], rested);
    }
}

/// US3-S9: each refusal is asked for while the later ones hold too.
#[tokio::test(start_paused = true)]
async fn evening_09_refusals_come_in_their_order_and_ask_for_no_start() {
    const BUSY: &str = "an imaging run is running: stop it first";
    const NIGHT: &str = "the night is over: astronomical dawn has passed";
    let unable = |script: &Script| {
        script.set_busy(Some(BUSY));
        script.refuse_night(NIGHT);
    };

    let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
    let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
    let unset = Plan::new(script.steps(), clock);
    unable(&script);
    refused(unset.start(By::Page).await, "no imaging plan is set");
    assert!(script.calls().is_empty());

    let running = Rig::one();
    running.script.push(Scripted::Stacks { lead_s: 120.0 });
    running.plan.start(By::Page).await.unwrap();
    running.until(2.0).await;
    unable(&running.script);
    refused(running.plan.start(By::Page).await, ACTIVE);
    let other = plan::validate(&json!({"items":[{"target":"M45", "subs":200}]}));
    refused(running.plan.set(other.unwrap()), ACTIVE);
    evening(&running, &[(0.0, HOUR)]);

    let idle = Rig::one();
    unable(&idle.script);
    refused(idle.plan.start(By::Page).await, BUSY);
    idle.script.set_busy(None);
    refused(idle.plan.start(By::Page).await, NIGHT);
    evening(&idle, &[]);
}

/// US3-S10.
#[tokio::test(start_paused = true)]
async fn evening_10_a_done_plan_starts_again_from_nothing() {
    let rig = Rig::one();
    rig.script.push(ends(3600.0, 360));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(3722.0).await;
    assert_eq!(ended(&rig, "done")["items"][0]["runs"], 1);
    let again = serde_json::to_value(rig.plan.start(By::Page).await.unwrap()).unwrap();
    assert_eq!(again["state"], "running");
    for key in ["stacked_s", "runs", "failures"] {
        assert_eq!(again["items"][0][key].as_f64(), Some(0.0), "{key}");
    }
}

/// US3-S11.
#[tokio::test(start_paused = true)]
async fn evening_11_each_item_shows_its_share_under_one_key() {
    let rig = Rig::new(json!([
        {"target":"M42", "duration_s":3600},
        {"target":"M45", "until_set":true},
        {"target":"NGC 752", "subs":200}
    ]));
    let shares: Vec<_> = rig.view()["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|item| {
            let mut share = item.as_object().unwrap().clone();
            share.retain(|key, _| ["duration_s", "until_set", "subs"].contains(&key.as_str()));
            Value::Object(share)
        })
        .collect();
    assert_eq!(
        json!(shares),
        json!([{"duration_s":3600.0}, {"until_set":true}, {"subs":200}])
    );
}

/// US3-S12.
#[tokio::test(start_paused = true)]
async fn evening_12_no_items_clear_a_ready_plan_and_leave_a_running_one() {
    let ready = Rig::one();
    assert!(ready.plan.set(vec![]).unwrap().is_none());
    assert!(ready.plan.view().is_none());
    refused(ready.plan.start(By::Page).await, "no imaging plan is set");

    let running = Rig::one();
    running.script.push(Scripted::Stacks { lead_s: 120.0 });
    running.plan.start(By::Page).await.unwrap();
    running.until(122.0).await;
    refused(running.plan.set(vec![]), ACTIVE);
    running.until(1000.0).await;
    assert_eq!(running.view()["state"], "running");
    assert_eq!(running.view()["current"]["run"], "run-1");
    evening(&running, &[(0.0, HOUR)]);
}
