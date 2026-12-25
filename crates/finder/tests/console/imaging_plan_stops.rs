//! 077 US8: literal spans, scripted calls and elapsed console time are the
//! independent oracles. Polling times and stacking allow at most 2 s error.

use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex, Weak,
    },
    time::Duration,
};

use finder::{
    imaging::plan::{
        self, rule,
        script::{Script, Scripted},
        By, Disk, Plan, PlanSteps, RunReport, RunRequest, StepFuture,
    },
    session::Clock,
    simulate::ConsoleClock,
};
use serde_json::{json, Value};
use simulator::VirtualClock;

const T: f64 = 1_768_528_800.0;
const STOP_WORDS: &str =
    "Stop: the imaging plan ended and moved nothing. Cap the tube before sunrise.";

// The parts wrap the script to delay its steps and to let the console's Stop fall
// inside them; the run's pauses come from the script itself.
struct Parts {
    script: Arc<Script>,
    plan: Mutex<Weak<Plan>>,
    delay: Mutex<Option<(&'static str, f64)>>,
    stop_on_count: AtomicBool,
    stop_in_rest: AtomicBool,
    unknown_disk: AtomicBool,
}

impl Parts {
    async fn delay(&self, step: &str) {
        let seconds = self
            .delay
            .lock()
            .unwrap()
            .filter(|(at, _)| *at == step)
            .map_or(0.0, |(_, seconds)| seconds);
        if seconds > 0.0 {
            tokio::time::sleep(Duration::from_secs_f64(seconds)).await;
        }
    }

    fn stop(&self) {
        self.plan
            .lock()
            .unwrap()
            .upgrade()
            .unwrap()
            .observer_stopped();
    }
}

impl PlanSteps for Parts {
    fn night(&self, now: f64) -> Result<rule::Night, String> {
        self.script.night(now)
    }
    fn spans(&self, target: &str, from: f64, to: f64) -> Vec<(f64, f64)> {
        self.script.spans(target, from, to)
    }
    fn lowest_alt_deg(&self) -> f64 {
        self.script.lowest_alt_deg()
    }
    fn busy(&self) -> Option<String> {
        self.script.busy()
    }
    fn start(&self, target: &str, request: RunRequest) -> StepFuture<'_, Result<String, String>> {
        self.script.start(target, request)
    }
    fn run(&self) -> Option<RunReport> {
        self.script.run()
    }
    fn stop_run(&self) -> StepFuture<'_, ()> {
        Box::pin(async {
            self.script.stop_run().await;
            self.delay("stop_run").await;
        })
    }
    fn go_anyway(&self) -> Result<(), String> {
        self.script.go_anyway()
    }
    fn track_on(&self) -> bool {
        self.script.track_on()
    }
    fn track_off(&self) -> StepFuture<'_, ()> {
        Box::pin(async {
            self.script.track_off().await;
            self.delay("track_off").await;
        })
    }
    fn stop_count(&self) -> u64 {
        let count = self.script.stop_count();
        if self.stop_on_count.swap(false, Ordering::SeqCst) {
            self.stop();
        }
        count
    }
    fn rest(&self, since: u64, alt: f64, az: f64) -> StepFuture<'_, Result<(), String>> {
        Box::pin(async move {
            // Model the rest's generation guard refusing a Stop after the plan's
            // check, before any mount command is sent.
            if self.stop_in_rest.swap(false, Ordering::SeqCst) {
                self.stop();
                return Err("the observer stopped it".into());
            }
            let answer = self.script.rest(since, alt, az).await;
            self.delay("rest").await;
            answer
        })
    }
    fn rest_az_deg(&self) -> f64 {
        self.script.rest_az_deg()
    }
    fn cooler_off(&self, known: Option<Value>) -> StepFuture<'_, Result<(), String>> {
        Box::pin(async {
            let answer = self.script.cooler_off(known).await;
            self.delay("cooler_off").await;
            answer
        })
    }
    fn disk(&self) -> Disk {
        if self.unknown_disk.load(Ordering::SeqCst) {
            Disk {
                exposure_s: None,
                sub_bytes: None,
                stack_bytes: None,
                free_bytes: None,
            }
        } else {
            self.script.disk()
        }
    }
}

struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    parts: Arc<Parts>,
    plan: Arc<Plan>,
}

impl Rig {
    fn new(items: Value) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let parts = Arc::new(Parts {
            script: script.clone(),
            plan: Mutex::new(Weak::new()),
            delay: Mutex::new(None),
            stop_on_count: AtomicBool::new(false),
            stop_in_rest: AtomicBool::new(false),
            unknown_disk: AtomicBool::new(false),
        });
        let plan = Plan::new(parts.clone(), clock.clone());
        *parts.plan.lock().unwrap() = Arc::downgrade(&plan);
        plan.set(plan::validate(&json!({"items": items})).unwrap())
            .unwrap();
        Self {
            clock,
            script,
            parts,
            plan,
        }
    }

    fn one() -> Self {
        Self::new(json!([{"target":"M45", "duration_s":1800}]))
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    async fn until(&self, seconds: f64) {
        let left = T + seconds - self.clock.now();
        assert!(left >= 0.0);
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }

    async fn start_stacking(&self) {
        self.script.push(Scripted::Stacks { lead_s: 120.0 });
        self.plan.start(By::Page).await.unwrap();
        self.until(122.0).await;
    }

    fn ended(&self, reason: &str, rested: bool) -> Value {
        let view = self.view();
        assert_eq!(view["state"], "ended");
        assert_eq!(view["ended"]["reason"], reason);
        assert_eq!(view["ended"]["rested"], rested);
        assert!(!self.plan.active());
        assert!(view["current"].is_null());
        let alert = view["alerts"]
            .as_array()
            .unwrap()
            .iter()
            .rev()
            .find(|alert| alert["kind"] == "plan_ended")
            .unwrap();
        assert_eq!(alert["message"], view["ended"]["message"]);
        view
    }
}

fn near(value: &Value, expected: f64) {
    let actual = value.as_f64().unwrap();
    assert!((actual - expected).abs() <= 2.0, "{actual} != {expected}");
}

#[tokio::test(start_paused = true)]
async fn scenario_01_console_stop_waits_for_save_and_a_new_start_clears_it() {
    let rig = Rig::one();
    rig.start_stacking().await;
    let mark = rig.clock.now();
    rig.plan.observer_stopped();
    rig.until(131.0).await;
    assert_eq!(rig.script.calls().len(), 1, "cooler must wait for the run");
    rig.until(132.0).await;
    rig.script.end_run("stopped", true);
    rig.until(134.0).await;
    assert_eq!(&rig.script.calls()[1..], ["cooler_off"]);
    assert!(rig.script.timed_calls()[1].0 - mark >= 10.0);
    let view = rig.ended("stopped", false);
    assert_eq!(view["ended"]["message"], STOP_WORDS);

    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    assert_eq!(rig.plan.start(By::Mcp).await.unwrap().state, "running");
    rig.until(136.0).await;
    assert_eq!(rig.view()["state"], "running");
    assert_eq!(
        rig.script.calls()[2],
        "start M45 duration_s=1800 keep_subs=true"
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_02_plan_stop_answers_resting_and_obeys_its_rest_choice() {
    for rest in [true, false] {
        let rig = Rig::one();
        assert_eq!(rig.plan.stop(rest).unwrap().state, "ready");
        assert!(rig.script.calls().is_empty());
        rig.start_stacking().await;
        let before = rig.clock.now();
        let answer = rig.plan.stop(rest).unwrap();
        assert_eq!(answer.state, "resting");
        assert_eq!(rig.clock.now(), before, "stop must answer without waiting");
        assert!(rig.plan.active());
        rig.until(242.0).await;
        let expected = if rest {
            vec!["stop_run", "track_off", "rest 16 0", "cooler_off"]
        } else {
            vec!["stop_run", "track_off"]
        };
        assert_eq!(&rig.script.calls()[1..], expected);
        let view = rig.ended("plan_stopped", rest);
        let calls = rig.script.calls();
        let again = serde_json::to_value(rig.plan.stop(true).unwrap()).unwrap();
        assert_eq!(again["ended"], view["ended"]);
        rig.until(244.0).await;
        assert_eq!(rig.script.calls(), calls);
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_03_ready_and_running_views_project_the_same_night() {
    let rig = Rig::new(json!([
        {"target":"M42", "duration_s":3600},
        {"target":"M45", "duration_s":1800}
    ]));
    rig.script.set_spans("M42", &[(T - 3600.0, T + 20_000.0)]);
    rig.script.set_spans("M45", &[(T - 3600.0, T + 6000.0)]);
    let ready = rig.view();
    assert_eq!(ready["state"], "ready");
    assert_eq!(ready["night"]["end"], T + 30_000.0);
    assert_eq!(ready["night"]["sunrise"], T + 34_000.0);
    assert_eq!(ready["expected"].as_array().unwrap().len(), 2);
    assert_eq!(ready["expected"][0]["item"], 1);
    near(&ready["expected"][0]["start"], T);
    near(&ready["expected"][0]["stacking_from"], T + 240.0);
    near(&ready["expected"][0]["end"], T + 2040.0);
    assert_eq!(ready["expected"][0]["until"], "share");
    near(&ready["items"][0]["expected_s"], 3600.0);
    near(&ready["items"][1]["expected_s"], 1800.0);
    assert_eq!(ready["disk"]["need_bytes"], 17_800_000_000_u64);

    rig.start_stacking().await;
    let running = rig.view();
    assert_eq!(running["expected"].as_array().unwrap().len(), 2);
    assert_eq!(running["expected"][0]["item"], 1);
    assert_eq!(running["expected"][1]["item"], 0);
    near(&running["expected"][0]["start"], T);
    near(&running["expected"][0]["stacking_from"], T + 120.0);
    near(&running["expected"][0]["end"], T + 1920.0);
    near(&running["expected"][1]["start"], T + 1920.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_04_waiting_for_track_requires_the_current_paused_run_and_track_off() {
    let rig = Rig::one();
    assert!(!rig.plan.waiting_for_track());
    rig.script.push(Scripted::TrackerPause { after_s: 200.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(122.0).await;
    rig.script.set_track(false);
    assert!(
        !rig.plan.waiting_for_track(),
        "stacking is not a tracker pause"
    );
    rig.until(202.0).await;
    assert!(rig.plan.waiting_for_track());
    rig.script.set_track(true);
    assert!(!rig.plan.waiting_for_track());
    rig.script.set_track(false);
    rig.script.end_run("duration_limit", true);
    assert!(!rig.plan.waiting_for_track(), "an ended run is not waiting");
}

#[tokio::test(start_paused = true)]
async fn scenario_05_console_stop_during_save_skips_track_off_and_rest() {
    let rig = Rig::one();
    rig.script.set_save_delay(20.0);
    rig.start_stacking().await;
    assert_eq!(rig.plan.stop(true).unwrap().state, "resting");
    rig.until(127.0).await;
    assert_eq!(&rig.script.calls()[1..], ["stop_run"]);
    rig.plan.observer_stopped();
    rig.until(141.0).await;
    assert_eq!(&rig.script.calls()[1..], ["stop_run"]);
    rig.until(145.0).await;
    assert_eq!(&rig.script.calls()[1..], ["stop_run", "cooler_off"]);
    let view = rig.ended("plan_stopped", false);
    assert!(view["ended"]["message"]
        .as_str()
        .unwrap()
        .ends_with("Cap the tube before sunrise."));
    let calls = rig.script.timed_calls();
    assert!(calls[2].0 - calls[1].0 >= 20.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_06_view_exposes_expected_shares_runs_and_disk_space() {
    let rig = Rig::new(json!([
        {"target":"M42", "duration_s":3600},
        {"target":"M45", "until_set":true}
    ]));
    let view = rig.view();
    for item in view["items"].as_array().unwrap() {
        assert!(item["expected_s"].is_number());
        assert_eq!(item["short"], false);
    }
    let runs = view["expected"].as_array().unwrap();
    assert!(!runs.is_empty());
    for run in runs {
        for key in ["item", "start", "stacking_from", "end", "until"] {
            assert!(run.get(key).is_some(), "missing {key}");
        }
    }
    assert!(view["disk"]["need_bytes"].is_number());
    assert_eq!(view["disk"]["free_bytes"], 1_000_000_000_000_u64);

    rig.script
        .refuse_night("the night is over: astronomical dawn has passed");
    let refused = rig.view();
    assert!(refused["night"].is_null());
    assert_eq!(refused["expected"], json!([]));
    for item in refused["items"].as_array().unwrap() {
        assert_eq!(item["expected_s"], 0.0);
        assert_eq!(item["short"], false);
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_07_live_progress_is_counted_once_when_the_run_ends() {
    let rig = Rig::one();
    rig.start_stacking().await;
    rig.until(1000.0).await;
    for _ in 0..3 {
        let view = rig.view();
        near(&view["items"][0]["stacked_s"], 880.0);
        assert_eq!(view["items"][0]["stacked_subs"], 88);
        assert_eq!(view["items"][0]["runs"], 0);
        near(&view["items"][0]["expected_s"], 1800.0);
    }
    rig.script.end_run("duration_limit", true);
    // A read before the loop consumes the ending must also cap the live time.
    near(&rig.view()["items"][0]["stacked_s"], 880.0);
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.until(1002.0).await;
    let view = rig.view();
    near(&view["items"][0]["stacked_s"], 880.0);
    assert_eq!(view["items"][0]["stacked_subs"], 88);
    assert_eq!(view["items"][0]["runs"], 1);
}

#[tokio::test(start_paused = true)]
async fn scenario_08_console_stop_during_a_delayed_start_handles_success_and_refusal() {
    for refused in [false, true] {
        let rig = Rig::one();
        rig.script.set_start_delay(5.0);
        rig.script.push(if refused {
            Scripted::Refused("the scope node is not connected".into())
        } else {
            Scripted::Stacks { lead_s: 120.0 }
        });
        rig.plan.start(By::Page).await.unwrap();
        rig.until(2.0).await;
        assert_eq!(rig.script.calls().len(), 1);
        rig.plan.observer_stopped();
        rig.until(4.0).await;
        assert_eq!(rig.script.calls().len(), 1);
        rig.until(8.0).await;
        let expected = if refused {
            vec!["cooler_off"]
        } else {
            vec!["stop_run", "track_off", "cooler_off"]
        };
        assert_eq!(&rig.script.calls()[1..], expected);
        assert!(rig.script.timed_calls()[1].0 >= T + 5.0);
        let view = rig.ended("stopped", false);
        assert_eq!(view["ended"]["message"], STOP_WORDS);
    }
}

#[tokio::test(start_paused = true)]
async fn console_stop_ends_a_wait_without_starting_or_moving_anything() {
    let rig = Rig::one();
    rig.script.set_spans("M45", &[(T + 1800.0, T + 9000.0)]);
    assert_eq!(rig.plan.start(By::Page).await.unwrap().state, "waiting");
    rig.until(100.0).await;
    rig.plan.observer_stopped();
    rig.until(102.0).await;
    assert_eq!(rig.script.calls(), ["cooler_off"]);
    assert_eq!(rig.ended("stopped", false)["ended"]["message"], STOP_WORDS);
}

#[tokio::test(start_paused = true)]
async fn console_stop_waits_no_more_than_thirty_seconds_for_an_unfinished_run() {
    let rig = Rig::one();
    rig.start_stacking().await;
    rig.plan.observer_stopped();
    rig.until(151.0).await;
    assert_eq!(rig.script.calls().len(), 1);
    rig.until(154.0).await;
    assert_eq!(&rig.script.calls()[1..], ["cooler_off"]);
    near(&rig.ended("stopped", false)["ended"]["at"], T + 152.0);
}

#[tokio::test(start_paused = true)]
async fn console_stop_during_each_awaited_end_step_keeps_the_reason_and_skips_the_rest() {
    for step in ["track_off", "rest", "cooler_off"] {
        let rig = Rig::one();
        rig.start_stacking().await;
        *rig.parts.delay.lock().unwrap() = Some((step, 10.0));
        rig.plan.stop(true);
        rig.until(127.0).await;
        assert_eq!(
            rig.script.calls().last().unwrap(),
            step.replace("rest", "rest 16 0").as_str()
        );
        rig.plan.observer_stopped();
        rig.until(135.0).await;
        let expected = if step == "track_off" {
            vec!["stop_run", "track_off", "cooler_off"]
        } else {
            vec!["stop_run", "track_off", "rest 16 0", "cooler_off"]
        };
        assert_eq!(&rig.script.calls()[1..], expected);
        let view = rig.ended("plan_stopped", false);
        assert!(view["ended"]["message"]
            .as_str()
            .unwrap()
            .ends_with("Cap the tube before sunrise."));
    }
}

#[tokio::test(start_paused = true)]
async fn console_stop_on_either_side_of_the_rest_check_moves_nothing() {
    for during_count in [true, false] {
        let rig = Rig::one();
        rig.start_stacking().await;
        rig.parts
            .stop_on_count
            .store(during_count, Ordering::SeqCst);
        rig.parts
            .stop_in_rest
            .store(!during_count, Ordering::SeqCst);
        rig.plan.stop(true);
        rig.until(125.0).await;
        assert_eq!(
            &rig.script.calls()[1..],
            ["stop_run", "track_off", "cooler_off"]
        );
        rig.ended("plan_stopped", false);
    }
}

#[tokio::test(start_paused = true)]
async fn a_late_start_still_turns_track_off_when_stop_run_does_not_answer() {
    let rig = Rig::one();
    rig.script.set_start_delay(5.0);
    rig.script.set_save_delay(60.0);
    *rig.parts.delay.lock().unwrap() = Some(("stop_run", 60.0));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(2.0).await;
    rig.plan.observer_stopped();
    rig.until(34.0).await;
    assert_eq!(&rig.script.calls()[1..], ["stop_run"]);
    rig.until(37.0).await;
    assert_eq!(
        &rig.script.calls()[1..],
        ["stop_run", "track_off", "cooler_off"]
    );
    rig.ended("stopped", false);
}

#[tokio::test(start_paused = true)]
async fn expected_view_preserves_unknown_disk_values() {
    let rig = Rig::one();
    rig.parts.unknown_disk.store(true, Ordering::SeqCst);
    let view = rig.view();
    assert!(view["disk"]["need_bytes"].is_null());
    assert!(view["disk"]["free_bytes"].is_null());
    near(&view["items"][0]["expected_s"], 1800.0);
}

/// 092 US5-S2: the guard's Track exception holds only while the plan runs; a plan
/// that is resting is not waiting for Track, though its run has not yet ended.
#[tokio::test(start_paused = true)]
async fn the_track_exception_ends_when_the_plan_stops() {
    let rig = Rig::new(json!([{"target":"M42", "duration_s":3600}]));
    rig.script.set_save_delay(20.0);
    rig.script.push(Scripted::TrackerPause { after_s: 200.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(2.0).await;
    rig.script.set_track(false);
    rig.until(300.0).await;
    assert!(rig.plan.waiting_for_track());

    assert_eq!(rig.plan.stop(true).unwrap().state, "resting");
    assert!(!rig.plan.waiting_for_track(), "false at once");
    rig.until(310.0).await;
    assert_eq!(rig.view()["state"], "resting", "{}", rig.view());
    assert!(
        rig.script.run().unwrap().ended.is_none(),
        "the run is still saving"
    );
    assert!(!rig.plan.waiting_for_track(), "false while the run saves");
}
