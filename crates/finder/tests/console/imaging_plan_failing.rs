//! 077 US4: scripted calls, their console times and the alerts are the
//! independent oracles. Polling times and stacking allow at most 2 s error.

use std::{sync::Arc, time::Duration};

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
const PAUSED_WORDS: &str = "Two runs in a row saved no stack: Track is off, and the plan tries again every 15 minutes for up to 90 minutes.";
const FAILING_WORDS: &str = "No run saved a stack for 90 minutes: the imaging plan ended.";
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

fn subs_failing(lead_s: f64) -> Scripted {
    Scripted::Ends {
        lead_s,
        stack_s: 0.0,
        reason: "subs_failing",
        subs: 0,
        saved: false,
    }
}

fn near(actual: f64, expected: f64) {
    assert!(
        (actual - expected).abs() <= 2.0,
        "{actual} != {expected} within 2 s"
    );
}

fn alert<'a>(view: &'a Value, kind: &str) -> &'a Value {
    view["alerts"]
        .as_array()
        .unwrap()
        .iter()
        .find(|alert| alert["kind"] == kind)
        .unwrap_or_else(|| panic!("no {kind} alert in {view}"))
}

fn starts(script: &Script) -> Vec<(f64, String)> {
    script
        .timed_calls()
        .into_iter()
        .filter(|(_, call)| call.starts_with("start "))
        .collect()
}

#[tokio::test(start_paused = true)]
async fn scenario_01_a_focus_pause_alerts_and_goes_anyway_after_five_minutes() {
    let rig = Rig::m42();
    rig.script.push(Scripted::FocusPause { after_s: 60.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(62.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "running");
    let pause = alert(&view, "focus_pause");
    assert_eq!(
        pause["message"],
        "Focus needs you on M42: going on anyway in 5 minutes."
    );
    near(pause["at"].as_f64().unwrap(), T + 60.0);
    assert!(!rig.script.calls().iter().any(|call| call == "go_anyway"));

    rig.until(359.0).await;
    assert!(
        !rig.script.calls().iter().any(|call| call == "go_anyway"),
        "go_anyway before T + 359: {:?}",
        rig.script.timed_calls()
    );
    rig.until(362.0).await;
    let calls = rig.script.timed_calls();
    let go: Vec<_> = calls
        .iter()
        .filter(|(_, call)| call == "go_anyway")
        .collect();
    assert_eq!(go.len(), 1, "{calls:?}");
    near(go[0].0, T + 360.0);
    assert!(go[0].0 >= T + 359.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_02_a_run_waiting_for_track_alerts_and_is_stopped_after_ten_minutes() {
    let rig = Rig::m42();
    rig.script.set_spans("M42", &[(T - 3600.0, T + 1300.0)]);
    rig.script.push(Scripted::TrackerPause { after_s: 600.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(2.0).await;
    rig.script.set_track(false);

    rig.until(602.0).await;
    let view = rig.view();
    let wait = alert(&view, "waiting_for_track");
    assert_eq!(
        wait["message"],
        "Track ended on M42: the run waits for Track. Turn Track on within 10 minutes, or the plan moves on."
    );
    near(wait["at"].as_f64().unwrap(), T + 600.0);

    rig.until(1199.0).await;
    assert!(
        !rig.script.calls().iter().any(|call| call == "stop_run"),
        "stop_run before T + 1,199: {:?}",
        rig.script.timed_calls()
    );
    rig.until(1202.0).await;
    let stops: Vec<_> = rig
        .script
        .timed_calls()
        .into_iter()
        .filter(|(_, call)| call == "stop_run")
        .collect();
    assert_eq!(stops.len(), 1, "{:?}", rig.script.timed_calls());
    near(stops[0].0, T + 1200.0);
    let view = rig.view();
    assert_eq!(view["items"][0]["failures"], 1, "{view}");
    assert_eq!(view["items"][0]["runs"], 1);
    assert!(
        view["items"][0]["stacked_subs"].as_u64().unwrap() > 0,
        "the run saved a stack: {view}"
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_03_track_on_and_off_again_restarts_the_ten_minute_wait() {
    let rig = Rig::m42();
    rig.script.set_spans("M42", &[(T - 3600.0, T + 1700.0)]);
    rig.script.push(Scripted::TrackerPause { after_s: 600.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(2.0).await;
    rig.script.set_track(false);
    rig.until(900.5).await;
    rig.script.set_track(true);
    rig.until(1000.5).await;
    rig.script.set_track(false);

    rig.until(1599.0).await;
    assert!(
        !rig.script.calls().iter().any(|call| call == "stop_run"),
        "stop_run before T + 1,599: {:?}",
        rig.script.timed_calls()
    );
    rig.until(1602.0).await;
    let stops: Vec<_> = rig
        .script
        .timed_calls()
        .into_iter()
        .filter(|(_, call)| call == "stop_run")
        .collect();
    assert_eq!(stops.len(), 1, "{:?}", rig.script.timed_calls());
    near(stops[0].0, T + 1600.0);
    let view = rig.view();
    let waits = view["alerts"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|alert| alert["kind"] == "waiting_for_track")
        .count();
    assert_eq!(waits, 2, "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_04_two_failed_runs_pause_and_a_retry_that_saves_ends_the_pause() {
    let rig = Rig::new(json!([
        {"target":"M42", "duration_s":3600},
        {"target":"M45", "duration_s":3600}
    ]));
    rig.script.push(subs_failing(120.0));
    rig.script.push(subs_failing(120.0));
    rig.script.push(Scripted::Ends {
        lead_s: 120.0,
        stack_s: 600.0,
        reason: "duration_limit",
        subs: 60,
        saved: true,
    });
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    let p = T + 240.0;
    rig.until(242.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "paused", "{view}");
    let paused = alert(&view, "plan_paused");
    assert_eq!(paused["message"], PAUSED_WORDS);
    near(paused["at"].as_f64().unwrap(), p);
    let track_off = rig
        .script
        .timed_calls()
        .into_iter()
        .find(|(_, call)| call == "track_off")
        .expect("a track_off call at once");
    near(track_off.0, p);
    assert_eq!(starts(&rig.script).len(), 2);

    rig.until(240.0 + 899.0).await;
    assert_eq!(
        starts(&rig.script).len(),
        2,
        "a start before P + 899: {:?}",
        rig.script.timed_calls()
    );
    rig.until(240.0 + 902.0).await;
    let starts = starts(&rig.script);
    assert_eq!(starts.len(), 3, "{:?}", rig.script.timed_calls());
    near(starts[2].0, p + 900.0);

    // The third run starts at P + 900, stacks 600 s after its 120 s lead.
    rig.until(240.0 + 900.0 + 722.0).await;
    let view = rig.view();
    assert!(
        matches!(view["state"].as_str().unwrap(), "running" | "waiting"),
        "{view}"
    );
    let runs: u64 = view["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|item| item["runs"].as_u64().unwrap())
        .sum();
    assert_eq!(runs, 3);
}

#[tokio::test(start_paused = true)]
async fn scenario_05_six_failed_retries_end_the_plan_failing() {
    let rig = Rig::new(json!([
        {"target":"M42", "duration_s":3600},
        {"target":"M45", "duration_s":3600}
    ]));
    for _ in 0..8 {
        rig.script.push(subs_failing(300.0));
    }
    rig.plan.start(By::Page).await.unwrap();
    let p = T + 600.0;
    rig.until(602.0).await;
    assert_eq!(rig.view()["state"], "paused", "{}", rig.view());

    for k in 1..=6u64 {
        rig.until(900.0 + 900.0 * k as f64 + 2.0).await;
        let at = starts(&rig.script);
        assert_eq!(at.len(), 2 + k as usize, "{:?}", rig.script.timed_calls());
        near(at[at.len() - 1].0, p + 900.0 * k as f64);
    }
    assert_eq!(starts(&rig.script).len(), 8);

    rig.until(900.0 + 5_400.0 + 302.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "failing", "{view}");
    let message = view["ended"]["message"].as_str().unwrap();
    assert!(message.starts_with(FAILING_WORDS), "{message}");
    let calls = rig.script.calls();
    let tail = &calls[calls.len() - 3..];
    assert_eq!(tail, END_STEPS, "{calls:?}");
    let starts = starts(&rig.script);
    near(starts[1].0, T + 300.0);
    for k in 1..=6u64 {
        near(starts[1 + k as usize].0, p + 900.0 * k as f64);
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_06_a_too_low_run_with_no_stack_neither_fails_nor_breaks_the_count() {
    let rig = Rig::m42();
    rig.script.set_spans(
        "M42",
        &[(T - 3600.0, T + 5000.0), (T + 10_000.0, T + 20_000.0)],
    );
    rig.script.push(subs_failing(120.0));
    rig.script.push(Scripted::Ends {
        lead_s: 120.0,
        stack_s: 0.0,
        reason: "too_low",
        subs: 0,
        saved: false,
    });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(242.0).await;
    let view = rig.view();
    assert!(
        !rig.script.calls().iter().any(|call| call == "track_off"),
        "a track_off call was made: {:?}",
        rig.script.calls()
    );
    assert_ne!(view["state"], "paused", "{view}");
    assert_eq!(view["state"], "waiting", "{view}");
    assert_eq!(view["items"][0]["failures"], 1, "{view}");
    assert_eq!(view["items"][0]["runs"], 2, "{view}");
    assert_eq!(view["next"]["at"], T + 10_000.0);
}
