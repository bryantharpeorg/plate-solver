//! A refused start does not cost the night (077 FR-019, amended 2026-12-24): it
//! is tried again every minute until five minutes after the first refusal.
//! Oracles: scripted refusals, the starts the plan asks for with their console
//! times, and words written out here. Console time follows paused tokio time; a
//! time that waits on the 1 s poll allows 2 s for each try before it.

use std::{fs, sync::Arc, time::Duration};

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

use crate::support::Scratch;

const T: f64 = 1_768_528_800.0;
const AWAY: &str = "the scope node is not connected";
const WAITS: &str = "The next imaging run was refused: the scope node is not connected; it is tried again every minute for up to five minutes.";
const RUNNING: &str = "Imaging plan running.";
const PAUSED: &str = "Two runs in a row saved no stack: Track is off, and the plan tries again every 15 minutes for up to 90 minutes.";
const END_STEPS: [&str; 3] = ["track_off", "rest 16 0", "cooler_off"];

struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
    _scratch: Scratch,
}

impl Rig {
    fn new(items: Value) -> Self {
        let rig = Self::load(None);
        let items = json!({ "items": items });
        rig.plan.set(plan::validate(&items).unwrap()).unwrap();
        rig
    }

    /// An hour of M42.
    fn one() -> Self {
        Self::new(json!([{"target":"M42", "duration_s":3600}]))
    }

    /// A console that comes up with this plan on disk, or none.
    fn load(saved: Option<Value>) -> Self {
        let scratch = Scratch::new("imaging-plan-refused");
        let file = scratch.0.join("imaging-plan.json");
        if let Some(saved) = saved {
            fs::write(&file, saved.to_string()).unwrap();
        }
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let plan = Plan::with_file(script.steps(), clock.clone(), file);
        Self {
            clock,
            script,
            plan,
            _scratch: scratch,
        }
    }

    fn refuse(&self, times: usize) {
        for _ in 0..times {
            self.script.push(Scripted::Refused(AWAY.into()));
        }
    }

    async fn start(&self) {
        self.plan.start(By::Page).await.unwrap();
    }

    async fn until(&self, elapsed_s: f64) {
        let left = T + elapsed_s - self.clock.now();
        assert!(left >= 0.0, "{elapsed_s} is already past");
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    /// The target and the time of each start asked for, from the plan's start.
    fn starts(&self) -> Vec<(String, f64)> {
        let calls = self.script.timed_calls().into_iter();
        calls
            .filter_map(|(at, call)| {
                let target = call.strip_prefix("start ")?.split(' ').next()?;
                Some((target.to_string(), at - T))
            })
            .collect()
    }

    /// The starts came at these times.
    fn started_at(&self, expected: &[f64]) {
        let starts = self.starts();
        assert_eq!(starts.len(), expected.len(), "{starts:?}");
        for ((_, at), expected) in starts.iter().zip(expected) {
            assert!((at - expected).abs() <= 12.0, "{starts:?}");
        }
    }

    /// It waits to try again, a minute after the last try, and says so.
    fn waits(&self) {
        let view = self.view();
        assert!(self.plan.active());
        assert_eq!(view["message"], WAITS, "{view}");
        let last = self.starts().last().unwrap().1;
        let at = view["next"]["at"].as_f64().unwrap() - T;
        assert!((at - last - 60.0).abs() <= 2.0, "{view}");
        assert!(view["ended"].is_null() && view["current"].is_null());
    }
}

fn ends(reason: &'static str, saved: bool) -> Scripted {
    Scripted::Ends {
        lead_s: 0.0,
        stack_s: 100.0,
        reason,
        subs: if saved { 10 } else { 0 },
        saved,
    }
}

#[tokio::test(start_paused = true)]
async fn a_refused_start_is_tried_again_and_then_the_night_goes_on() {
    let rig = Rig::one();
    rig.refuse(3);
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.start().await;
    rig.until(5.0).await;
    rig.waits();
    assert_eq!(rig.view()["state"], "running");
    // It stays said while a try is on its way.
    rig.script.set_start_delay(20.0);
    rig.until(70.0).await;
    assert_eq!(rig.starts().len(), 2);
    assert_eq!(rig.view()["message"], WAITS);
    assert!(!rig.view()["next"].is_null());
    rig.until(150.0).await;
    rig.waits();
    rig.until(210.0).await;
    rig.started_at(&[0.0, 60.0, 140.0, 200.0]);
    let view = rig.view();
    assert_eq!(view["message"], RUNNING, "{view}");
    assert!(view["next"].is_null(), "{view}");
    assert_eq!(view["current"]["target"], "M42");
    // Nothing was put to rest meanwhile, and no run counts as failed.
    assert_eq!(rig.script.calls().len(), 4);
    assert_eq!(view["items"][0]["failures"], 0);
    assert_eq!(view["items"][0]["runs"], 0);
}

#[tokio::test(start_paused = true)]
async fn after_five_minutes_the_plan_ends_as_it_did() {
    let rig = Rig::one();
    rig.refuse(20);
    rig.start().await;
    rig.until(298.0).await;
    rig.waits();
    rig.until(312.0).await;
    let view = rig.view();
    assert_eq!(view["ended"]["reason"], "refused", "{view}");
    let words = view["ended"]["message"].as_str().unwrap();
    let sentence = "The next imaging run was refused: the scope node is not connected. The imaging plan ended.";
    assert!(words.starts_with(sentence), "{words}");
    assert!(view["next"].is_null());
    rig.started_at(&[0.0, 60.0, 120.0, 180.0, 240.0, 300.0]);
    assert!(rig.script.calls().ends_with(&END_STEPS.map(String::from)));
}

#[tokio::test(start_paused = true)]
async fn a_run_that_starts_ends_the_count() {
    let rig = Rig::one();
    for _ in 0..3 {
        rig.refuse(4);
        rig.script.push(ends("duration_limit", true));
    }
    rig.script.push(Scripted::Stacks { lead_s: 0.0 });
    rig.start().await;
    // Twelve refusals over a quarter of an hour, but never five minutes of them.
    rig.until(1_200.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "running", "{view}");
    assert_eq!(view["current"]["run"], "run-16");
    assert_eq!(view["message"], RUNNING);
}

#[tokio::test(start_paused = true)]
async fn waiting_for_a_target_to_rise_ends_the_count_too() {
    let rig =
        Rig::new(json!([{"target":"M45","until_set":true},{"target":"M42","until_set":true}]));
    // M45 has room for a start until it has 540 s left, and M42 rises an hour later.
    rig.script.set_spans("M45", &[(T - 10.0, T + 700.0)]);
    rig.script.set_spans("M42", &[(T + 3_600.0, T + 20_000.0)]);
    rig.refuse(4);
    rig.script.push(Scripted::Stacks { lead_s: 0.0 });
    rig.start().await;
    rig.until(400.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "waiting", "{view}");
    assert_eq!(view["next"]["at"], T + 3_600.0);
    assert_eq!(view["message"], "Waiting for an imaging target to rise.");
    rig.until(3_605.0).await;
    rig.waits();
    rig.until(3_670.0).await;
    let targets: Vec<_> = rig.starts().into_iter().map(|(target, _)| target).collect();
    assert_eq!(targets, ["M45", "M45", "M45", "M42", "M42"]);
    assert_eq!(rig.view()["state"], "running");
    assert_eq!(rig.view()["message"], RUNNING);
}

#[tokio::test(start_paused = true)]
async fn both_stops_end_the_wait_at_once() {
    for (stop, reason, calls) in [
        ("console", "stopped", &["cooler_off"] as &[&str]),
        ("plan", "plan_stopped", &END_STEPS),
    ] {
        let rig = Rig::one();
        rig.refuse(20);
        rig.start().await;
        rig.until(70.0).await;
        rig.waits();
        match stop {
            "console" => rig.plan.observer_stopped(),
            _ => drop(rig.plan.stop(true)),
        }
        rig.until(73.0).await;
        assert_eq!(rig.view()["ended"]["reason"], reason);
        assert_eq!(&rig.script.calls()[2..], calls);
        rig.until(400.0).await;
        assert_eq!(rig.starts().len(), 2);
    }
}

#[tokio::test(start_paused = true)]
async fn the_night_ends_in_the_wait_when_nothing_can_run_any_more() {
    let rig = Rig::new(json!([{"target":"M42","until_set":true}]));
    // Up only for the last 560 s before dawn, 20 s more than a start needs.
    rig.script.set_spans("M42", &[(T + 29_440.0, T + 40_000.0)]);
    rig.refuse(20);
    rig.start().await;
    rig.until(29_450.0).await;
    rig.waits();
    rig.until(29_510.0).await;
    assert_eq!(rig.view()["ended"]["reason"], "done");
    assert_eq!(rig.starts().len(), 1);
    assert_eq!(&rig.script.calls()[1..], END_STEPS);
}

/// The plan has paused at about 200 s: two runs of 100 s saved nothing.
async fn paused(rig: &Rig) {
    rig.script.push(ends("camera_failed", false));
    rig.script.push(ends("camera_failed", false));
    rig.start().await;
    rig.until(210.0).await;
    assert_eq!(rig.view()["state"], "paused");
}

#[tokio::test(start_paused = true)]
async fn a_paused_plan_tries_a_refused_start_again_too() {
    for lasts in [false, true] {
        let rig = Rig::one();
        paused(&rig).await;
        rig.refuse(if lasts { 20 } else { 2 });
        rig.script.push(Scripted::Stacks { lead_s: 0.0 });
        // The first try of the pause comes a quarter of an hour after it began.
        rig.until(1_110.0).await;
        rig.waits();
        assert_eq!(rig.view()["state"], "paused");
        if lasts {
            rig.until(1_425.0).await;
            assert_eq!(rig.view()["ended"]["reason"], "refused");
            assert_eq!(rig.starts().len(), 2 + 6);
        } else {
            rig.until(1_240.0).await;
            rig.started_at(&[0.0, 100.0, 1_100.0, 1_160.0, 1_220.0]);
            let view = rig.view();
            assert_eq!(view["state"], "running");
            assert_eq!(view["message"], "Photos are coming in again.");
            assert!(view["next"].is_null(), "{view}");
            assert!(!view["current"].is_null(), "{view}");
        }
    }
}

#[tokio::test(start_paused = true)]
async fn a_pause_goes_on_when_the_refused_target_cannot_run_any_more() {
    let rig = Rig::new(json!([{"target":"M42","until_set":true}]));
    rig.script.set_spans(
        "M42",
        &[(T - 10.0, T + 1_660.0), (T + 9_000.0, T + 20_000.0)],
    );
    paused(&rig).await;
    rig.refuse(20);
    rig.until(1_110.0).await;
    rig.waits();
    rig.until(1_180.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "paused", "{view}");
    assert_eq!(view["message"], PAUSED);
    let at = view["next"]["at"].as_f64().unwrap() - T;
    assert!((at - 2_000.0).abs() <= 6.0, "{view}");
    assert_eq!(rig.starts().len(), 3);
}

#[tokio::test(start_paused = true)]
async fn a_refused_start_is_not_its_targets_turn() {
    // M45 sets first and fails. M42 has its turn next, although it is refused once.
    let rig =
        Rig::new(json!([{"target":"M45","until_set":true},{"target":"M42","until_set":true}]));
    rig.script.set_spans("M45", &[(T - 10.0, T + 8_000.0)]);
    rig.script.push(ends("subs_failing", false));
    rig.refuse(1);
    rig.script.push(Scripted::Stacks { lead_s: 0.0 });
    rig.start().await;
    rig.until(200.0).await;
    let targets: Vec<_> = rig.starts().into_iter().map(|(target, _)| target).collect();
    assert_eq!(targets, ["M45", "M42", "M42"]);
}

/// A plan that a restart cut in the minute between two tries.
fn cut() -> Value {
    json!({
        "format":"imaging-plan/1", "state":"running", "by":"page",
        "items":[{"target":"M42","name":"M42","duration_s":3600,"keep_subs":true,
            "spans":[[T,T+30_000.0]],"stacked_s":0.0,"stacked_subs":0,
            "runs":0,"failures":0,"last_start":null,"failed_at":null}],
        "night":{"end":T+30_000.0,"sunrise":T+34_000.0}, "turn":0,
        "rest_at_end":true,"stop_marked":false,"stop_rest":null,
        "alerts":[],"ended":null,"message":WAITS,"next":{"at":T-30.0},
        "paused_at":null,"fail_streak":0,"retry":0,"current":null,"wind":null
    })
}

#[tokio::test(start_paused = true)]
async fn after_a_restart_the_same_rule_holds_whenever_the_first_refusal_comes() {
    let rig = Rig::load(Some(cut()));
    // The try it waited for is past: it goes on in a minute, as after any restart.
    assert_eq!(rig.view()["message"], RUNNING);
    assert!(rig.view()["next"].is_null());
    rig.refuse(2);
    rig.script.push(Scripted::Stacks { lead_s: 0.0 });
    rig.until(70.0).await;
    rig.waits();
    rig.until(190.0).await;
    rig.started_at(&[60.0, 120.0, 180.0]);
    assert_eq!(rig.view()["message"], RUNNING);
    drop(rig);

    // Cut in a pause, it goes on with the pause: its next try is at the second mark.
    let mut saved = cut();
    saved["state"] = json!("paused");
    saved["paused_at"] = json!(T - 950.0);
    saved["fail_streak"] = json!(2);
    saved["retry"] = json!(1);
    let rig = Rig::load(Some(saved));
    rig.refuse(1);
    rig.script.push(Scripted::Stacks { lead_s: 0.0 });
    // It says so from the first moment.
    for elapsed_s in [0.0, 58.0, 70.0] {
        rig.until(elapsed_s).await;
        assert_eq!(rig.view()["message"], PAUSED);
        assert_eq!(rig.view()["next"]["at"], T + 850.0, "{elapsed_s}");
    }
    rig.until(860.0).await;
    rig.waits();
    rig.until(920.0).await;
    rig.started_at(&[850.0, 910.0]);
    assert_eq!(rig.view()["message"], "Photos are coming in again.");
    drop(rig);

    // Its first start is due only an hour after the restart.
    let mut saved = cut();
    saved["state"] = json!("waiting");
    saved["items"][0]["spans"] = json!([[T + 3_600.0, T + 20_000.0]]);
    let rig = Rig::load(Some(saved));
    rig.refuse(2);
    rig.script.push(Scripted::Stacks { lead_s: 0.0 });
    rig.until(3_610.0).await;
    rig.waits();
    rig.until(3_730.0).await;
    rig.started_at(&[3_600.0, 3_660.0, 3_720.0]);
    assert_eq!(rig.view()["state"], "running");
}
