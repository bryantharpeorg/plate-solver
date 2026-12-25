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

/*
US3 development evidence, 2026-12-25.

The twelve scenario_* tests earlier in this module predate this dispatch; the
named results below record their execution with their source in
crates/finder/tests/console/imaging_plan_run.rs. The rule tests are defined in
crates/finder/tests/console/imaging_plan_rule.rs. Existing tests and assertions
are unchanged. The extra tests above cover FR-015, FR-016 and FR-021.

Assumption: retain the later owner decisions already in this checkout. S6 uses
FR-019's lasting refusal after minute retries for five minutes. For S7, an
unasked stopped/target_changed ending is observer; 092 G3's pushed_away ending
turns Track and the cooler off without resting. The old immediate-refusal and
rest-after-a-hand-push expectations were not restored. Recovery's 60 s grace
period is also retained; ordinary pauses are covered by the new dawn test.

Environment for the cargo commands:
export PATH="$CARGO_HOME/bin:$PATH" CC=gcc CXX=g++ CARGO_TARGET_DIR="$PWD/target" CARGO_TARGET_X86_64_UNKNOWN_LINUX_GNU_LINKER=gcc
export RUSTFLAGS="-D warnings -C link-arg=-fuse-ld=lld -C link-arg=-B$(rustc --print sysroot)/lib/rustlib/x86_64-unknown-linux-gnu/bin/gcc-ld"

Negative control: temporarily replace the fixed wait with the base's unbounded
retry wait, run the regression, then restore the source in a finally block.
cargo nextest run -p finder --test console imaging_plan_run::dawn_ends_the_plan_before_a_refused_starts_next_try --locked --color never
Output excerpts (expected failure, exit 100):
    assertion `left == right` failed
      left: String("running")
     right: "ended"
     Summary [   0.011s] 1 test run: 0 passed, 1 failed, 1029 skipped

After restoring the fix, the story's development command (exit 0):
cargo nextest run -p finder --test console imaging_plan_run:: imaging_plan_rule:: --locked --color never
   Compiling finder v0.1.0 (<worktree>/crates/finder)
    Finished `test` profile [optimized + debuginfo] target(s) in 7.80s
────────────
 Nextest run ID 4a052121-bbe8-49c0-ac6c-6c960bcbc962 with nextest profile: default
    Starting 42 tests across 1 binary (988 tests skipped)
        PASS [   0.003s] ( 1/42) finder::console imaging_plan_rule::disk_rounds_each_run_up_and_keeps_only_the_largest_temporary_run
        PASS [   0.003s] ( 2/42) finder::console imaging_plan_rule::scenario_01_finds_the_analytic_rise_and_set
        PASS [   0.003s] ( 3/42) finder::console imaging_plan_rule::scenario_02_clips_an_up_span_to_the_requested_window
        PASS [   0.003s] ( 4/42) finder::console imaging_plan_rule::scenario_03_finds_both_periodic_spans_in_order
        PASS [   0.003s] ( 5/42) finder::console imaging_plan_rule::scenario_06_refuses_a_summer_without_astronomical_darkness
        PASS [   0.003s] ( 6/42) finder::console imaging_plan_rule::expected_sub_shares_use_the_exposure_and_spend_exactly_the_sub_count
        PASS [   0.003s] ( 7/42) finder::console imaging_plan_rule::scenario_05_refuses_after_dawn_before_sunrise
        PASS [   0.003s] ( 8/42) finder::console imaging_plan_rule::scenario_04_night_agrees_with_the_independent_solar_oracle
        PASS [   0.003s] ( 9/42) finder::console imaging_plan_rule::expected_waits_and_names_share_set_and_dawn_in_tie_order
        PASS [   0.010s] (10/42) finder::console imaging_plan_rule::scenario_07_target_crossings_bracket_the_altitude_level
        PASS [   0.010s] (11/42) finder::console imaging_plan_run::scenario_06_a_lasting_refusal_ends_with_its_words_and_the_end_steps
        PASS [   0.010s] (12/42) finder::console imaging_plan_run::scenario_09_start_and_set_refuse_in_the_required_order_without_start_calls
        PASS [   0.010s] (13/42) finder::console imaging_plan_run::scenario_11_ready_items_keep_only_their_requested_share_key
        PASS [   0.013s] (14/42) finder::console imaging_plan_run::scenario_05_a_failed_item_yields_to_the_other_target
        PASS [   0.014s] (15/42) finder::console imaging_plan_run::scenario_07_an_unasked_stop_or_target_change_is_the_observer
        PASS [   0.014s] (16/42) finder::console imaging_plan_run::scenario_12_empty_items_clear_a_ready_plan_but_leave_an_active_plan_running
        PASS [   0.017s] (17/42) finder::console imaging_plan_run::scenario_10_starting_an_ended_plan_resets_all_progress
        PASS [   0.020s] (18/42) finder::console imaging_plan_run::scenario_08_the_cooler_is_turned_off_even_when_rest_fails
        PASS [   0.024s] (19/42) finder::console imaging_plan_rule::scenario_14_waits_for_a_rise_only_when_it_leaves_a_stretch_before_dawn
        PASS [   0.024s] (20/42) finder::console imaging_plan_rule::scenario_15_until_set_and_sub_count_starts_carry_the_run_limits
        PASS [   0.025s] (21/42) finder::console imaging_plan_rule::scenario_08_starts_the_target_that_sets_first
        PASS [   0.025s] (22/42) finder::console imaging_plan_rule::scenario_12_holds_a_failed_item_until_other_items_have_had_a_turn
        PASS [   0.004s] (23/42) finder::console imaging_plan_rule::scenario_20_glossary_defines_imaging_plan_and_rest_in_place
        PASS [   0.004s] (24/42) finder::console imaging_plan_rule::scenario_11_a_time_share_needs_at_least_300_seconds_left
        PASS [   0.004s] (25/42) finder::console imaging_plan_rule::scenario_17_disk_counts_kept_subs_or_the_largest_temporary_run
        PASS [   0.026s] (26/42) finder::console imaging_plan_rule::scenario_09_equal_sets_at_dawn_keep_typed_order
        PASS [   0.005s] (27/42) finder::console imaging_plan_rule::scenario_18_sub_size_is_two_bytes_per_binned_pixel
        PASS [   0.026s] (28/42) finder::console imaging_plan_rule::scenario_10_requires_300_seconds_after_the_240_second_allowance
        PASS [   0.026s] (29/42) finder::console imaging_plan_rule::scenario_13_retries_a_failed_item_when_it_is_alone
        PASS [   0.006s] (30/42) finder::console imaging_plan_rule::spans_sample_the_bounds_and_never_miss_a_300_second_span
        PASS [   0.027s] (31/42) finder::console imaging_plan_rule::sets_after_the_nights_end_tie_there_and_typed_order_decides
        PASS [   0.006s] (32/42) finder::console imaging_plan_rule::scenario_16_expected_night_uses_the_same_rule_and_counts_the_short_share
        PASS [   0.020s] (33/42) finder::console imaging_plan_run::shares_forward_the_sub_count_and_keep_subs_choice_to_the_run
        PASS [   0.031s] (34/42) finder::console imaging_plan_rule::validation_keeps_typed_aliases_and_planets_and_rejects_wrong_value_kinds
        PASS [   0.033s] (35/42) finder::console imaging_plan_rule::scenario_19_validates_each_request_in_the_declared_order
        PASS [   0.013s] (36/42) finder::console imaging_plan_run::dawn_ends_the_plan_before_a_refused_starts_next_try
        PASS [   0.014s] (37/42) finder::console imaging_plan_run::dawn_ends_a_paused_plan_before_its_next_retry
        PASS [   0.015s] (38/42) finder::console imaging_plan_run::scenario_03_waits_without_starting_until_the_target_rises
        PASS [   0.015s] (39/42) finder::console imaging_plan_run::run_failures_depend_on_the_saved_stack_and_not_the_ending_name
        PASS [   0.018s] (40/42) finder::console imaging_plan_run::scenario_01_runs_the_earliest_set_first_and_finishes_both_shares
        PASS [   0.047s] (41/42) finder::console imaging_plan_run::scenario_04_too_low_closes_only_the_span_that_was_running
        PASS [   0.067s] (42/42) finder::console imaging_plan_run::scenario_02_dawn_saves_the_run_before_resting_and_turning_the_cooler_off
────────────
     Summary [   0.068s] 42 tests run: 42 passed, 988 skipped

Broader imaging-plan regression command (exit 0):
cargo nextest run -p finder --test console imaging_plan_ --locked --color never --status-level fail --final-status-level fail
    Finished `test` profile [optimized + debuginfo] target(s) in 0.05s
────────────
 Nextest run ID 9a4f7470-d078-407f-b3e2-cf481d902688 with nextest profile: default
    Starting 165 tests across 1 binary (865 tests skipped)
────────────
     Summary [  12.716s] 165 tests run: 165 passed, 865 skipped

Focused Clippy (exit 0):
cargo clippy -p finder --test console --all-features --locked -- -D warnings
   Compiling finder v0.1.0 (<worktree>/crates/finder)
    Checking scope-node v0.1.0 (<worktree>/crates/scope-node)
    Checking simulator v0.1.0 (<worktree>/crates/simulator)
    Finished `dev` profile [unoptimized + debuginfo] target(s) in 13.63s

Formatting (exit 0, no output):
cargo fmt --all --check

The complete declared gates remain the factory's handoff checks.
*/
