//! US7: literal saved records, scripted calls and console times are the oracles.
//! Polls allow 2 s error; periodic stacking snapshots allow 60 s of staleness.

use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc,
    },
    time::Duration,
};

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
const RESTARTED: &str = "The console restarted while the imaging plan ran; it carries on.";
const TOO_LATE: &str = "The console restarted after the imaging plan's night; the plan was not resumed and nothing moved. Cap the tube.";
const END_STEPS: [&str; 3] = ["track_off", "rest 16 0", "cooler_off"];

struct Scratch(PathBuf);
impl Scratch {
    fn new() -> Self {
        static NEXT: AtomicU64 = AtomicU64::new(0);
        let path = std::env::temp_dir().join(format!(
            "imaging-plan-restart-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&path).unwrap();
        Self(path.join("imaging-plan.json"))
    }
    fn read(&self) -> Value {
        serde_json::from_slice(&fs::read(&self.0).unwrap()).unwrap()
    }
    fn write(&self, value: &Value) {
        fs::write(&self.0, serde_json::to_vec(value).unwrap()).unwrap();
    }
}
impl Drop for Scratch {
    fn drop(&mut self) {
        fs::remove_dir_all(self.0.parent().unwrap()).unwrap();
    }
}

struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
}
impl Rig {
    fn load(path: &Path, at: f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(at)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let plan = Plan::with_file(script.steps(), clock.clone(), path);
        Self {
            clock,
            script,
            plan,
        }
    }
    fn new(path: &Path) -> Self {
        let rig = Self::load(path, T);
        rig.plan
            .set(plan::validate(&json!({"items":[{"target":"M42","duration_s":3600}]})).unwrap())
            .unwrap();
        rig
    }
    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }
    async fn until(&self, at: f64) {
        let left = at - self.clock.now();
        assert!(left >= 0.0);
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }
    async fn start(&self) {
        self.script.set_wind(json!({"travel_deg":120.0}));
        self.script.push(Scripted::Stacks { lead_s: 120.0 });
        self.plan.start(By::Page).await.unwrap();
        tokio::task::yield_now().await;
    }
}

// A worked record at T+1320, independent of the writer: 1200 s and 120 subs
// since T+120. Saved progress excludes this interrupted run until recovery.
fn running() -> Value {
    json!({
        "format":"imaging-plan/1", "state":"running", "by":"page",
        "items":[{"target":"M42","name":"M42","duration_s":3600,"keep_subs":true,
            "spans":[[T,T+30_000.0]],"stacked_s":0.0,"stacked_subs":0,
            "runs":0,"failures":0,"last_start":1,"failed_at":null}],
        "night":{"end":T+30_000.0,"sunrise":T+34_000.0}, "turn":1,
        "rest_at_end":true,"stop_marked":false,"stop_rest":null,
        "alerts":[],"ended":null,"message":"Imaging plan running.","next":null,
        "paused_at":null,"fail_streak":0,"retry":0,
        "current":{"item":0,"stacking_since":T+120.0,"stacked_s":1200.0,"stacked_subs":120},
        "wind":{"travel_deg":120.0}
    })
}
fn resting(reason: &str, rest: bool, track_off: bool) -> Value {
    let mut saved = running();
    saved["state"] = json!("resting");
    saved["current"] = Value::Null;
    saved["wind"] = Value::Null;
    saved["ended"] = json!({"reason":reason,"at":T+1320.0,"message":"The imaging plan ended.",
        "rest":rest,"rested":false,"track_off":track_off,"rest_done":false,"cooler_off":false});
    saved
}
fn starts(script: &Script) -> Vec<f64> {
    script
        .timed_calls()
        .into_iter()
        .filter(|(_, call)| call.starts_with("start "))
        .map(|(at, _)| at)
        .collect()
}
fn near(actual: f64, expected: f64, tolerance: f64) {
    assert!(
        (actual - expected).abs() <= tolerance,
        "{actual} != {expected} within {tolerance} s"
    );
}
fn last_alert(view: &Value, message: &str) {
    let alert = view["alerts"].as_array().unwrap().last().unwrap();
    assert_eq!(alert["kind"], "restarted");
    assert!(
        alert["message"].as_str().unwrap().contains(message),
        "{view}"
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_01_running_plan_writes_its_share_rest_choice_and_opaque_wind() {
    let file = Scratch::new();
    let rig = Rig::new(&file.0);
    rig.start().await;
    let saved = file.read();
    assert_eq!(saved["format"], "imaging-plan/1");
    assert_eq!(saved["state"], "running");
    assert_eq!(saved["items"][0]["target"], "M42");
    assert_eq!(saved["items"][0]["duration_s"], 3600.0);
    assert_eq!(saved["rest_at_end"], true);
    assert_eq!(saved["wind"], json!({"travel_deg":120.0}));
    assert!(!file.0.with_added_extension("tmp").exists());
}

#[tokio::test(start_paused = true)]
async fn scenario_02_wind_is_checked_every_poll_against_the_last_write() {
    let file = Scratch::new();
    let rig = Rig::new(&file.0);
    rig.start().await;
    rig.script.set_wind(json!({"travel_deg":170.0}));
    rig.until(T + 2.0).await;
    assert_eq!(file.read()["wind"], json!({"travel_deg":170.0}));
    rig.script.set_wind(json!({"travel_deg":180.0}));
    rig.until(T + 4.0).await;
    assert_eq!(file.read()["wind"], json!({"travel_deg":170.0}));
}

#[tokio::test(start_paused = true)]
async fn scenario_03_current_stacking_is_checkpointed_at_least_every_minute() {
    let file = Scratch::new();
    let rig = Rig::new(&file.0);
    rig.start().await;
    for (at, stacked) in [(300.0, 180.0), (1320.0, 1200.0)] {
        rig.until(T + at).await;
        let saved = file.read();
        assert_eq!(saved["current"]["stacking_since"], T + 120.0);
        near(
            saved["current"]["stacked_s"].as_f64().unwrap(),
            stacked,
            60.0,
        );
        near(
            saved["current"]["stacked_subs"].as_f64().unwrap(),
            stacked / 10.0,
            6.0,
        );
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_04_restart_counts_the_interrupted_run_once_and_waits_a_minute() {
    let file = Scratch::new();
    file.write(&running());
    let rig = Rig::load(&file.0, T + 1320.0);
    rig.script.refuse_night("the saved night must be used");
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    let view = rig.view();
    last_alert(&view, RESTARTED);
    assert_eq!(rig.script.calls(), ["restore_wind"]);
    assert_eq!(view["items"][0]["stacked_s"], 1200.0);
    assert_eq!(view["items"][0]["stacked_subs"], 120);
    assert_eq!(view["items"][0]["runs"], 1);
    assert_eq!(view["items"][0]["failures"], 0);
    assert_eq!(view["night"], running()["night"]);
    rig.until(T + 1379.0).await;
    assert!(starts(&rig.script).is_empty());
    rig.until(T + 1382.0).await;
    assert_eq!(starts(&rig.script).len(), 1);
    near(starts(&rig.script)[0], T + 1380.0, 2.0);
    // The next restart must not count the same interrupted run twice.
    drop(rig);
    let again = Rig::load(&file.0, T + 1382.0);
    assert_eq!(again.view()["items"][0]["stacked_s"], 1200.0);
    assert_eq!(again.view()["items"][0]["runs"], 2);
}

#[tokio::test(start_paused = true)]
async fn scenario_05_refused_restarts_retry_every_minute_for_five_minutes() {
    for succeeds in [true, false] {
        let file = Scratch::new();
        file.write(&running());
        let rig = Rig::load(&file.0, T + 1320.0);
        for _ in 0..if succeeds { 2 } else { 6 } {
            rig.script
                .push(Scripted::Refused("the scope node is not connected".into()));
        }
        if succeeds {
            rig.script.push(Scripted::Stacks { lead_s: 0.0 });
        }
        rig.until(T + 1502.0).await;
        let calls = starts(&rig.script);
        assert_eq!(calls.len(), 3);
        for (actual, delta) in calls.iter().zip([60.0, 120.0, 180.0]) {
            near(*actual, T + 1320.0 + delta, 2.0);
        }
        if succeeds {
            assert_eq!(rig.view()["state"], "running");
        } else {
            rig.until(T + 1679.0).await;
            assert_ne!(rig.view()["state"], "ended");
            rig.until(T + 1682.0).await;
            let view = rig.view();
            assert_eq!(view["ended"]["reason"], "refused");
            near(view["ended"]["at"].as_f64().unwrap(), T + 1680.0, 2.0);
            assert_eq!(starts(&rig.script).len(), 6);
            assert!(rig.script.calls().ends_with(&END_STEPS.map(str::to_string)));
        }
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_06_resting_plan_finishes_its_saved_stop_without_starting() {
    let file = Scratch::new();
    file.write(&resting("plan_stopped", true, false));
    let rig = Rig::load(&file.0, T + 1320.0);
    rig.until(T + 1322.0).await;
    assert_eq!(rig.script.calls(), END_STEPS);
    assert_eq!(rig.view()["ended"]["reason"], "plan_stopped");
    assert_eq!(file.read()["state"], "ended");
}

#[tokio::test(start_paused = true)]
async fn scenario_07_inactive_plans_stay_put_and_recovery_obeys_saved_dawn_and_sunrise() {
    for state in ["ready", "ended"] {
        let file = Scratch::new();
        let mut saved = running();
        saved["state"] = json!(state);
        saved["current"] = Value::Null;
        if state == "ended" {
            saved["ended"] = resting("done", true, true)["ended"].clone();
        }
        file.write(&saved);
        let rig = Rig::load(&file.0, T + 40_000.0);
        rig.until(T + 40_002.0).await;
        assert_eq!(rig.view()["state"], state);
        assert!(rig.view()["alerts"].as_array().unwrap().is_empty());
        assert!(rig.script.calls().is_empty());
    }
    let file = Scratch::new();
    file.write(&running());
    let rig = Rig::load(&file.0, T + 40_000.0);
    assert_eq!(rig.view()["state"], "ended");
    assert_eq!(rig.view()["ended"]["reason"], "interrupted");
    assert!(!rig.plan.active());
    last_alert(&rig.view(), TOO_LATE);
    rig.until(T + 40_600.0).await;
    assert!(rig.script.calls().is_empty());
    drop(rig);
    let mut saved = running();
    saved["wind"] = Value::Null;
    file.write(&saved);
    let rig = Rig::load(&file.0, T + 31_000.0);
    rig.script.refuse_night("do not recalculate the night");
    rig.until(T + 31_059.0).await;
    assert!(rig.script.calls().is_empty());
    rig.until(T + 31_062.0).await;
    assert_eq!(rig.script.calls(), END_STEPS);
    assert_eq!(rig.view()["ended"]["reason"], "night_end");
}

#[tokio::test(start_paused = true)]
async fn scenario_08_rest_choice_survives_and_clearing_removes_the_file() {
    let file = Scratch::new();
    let rig = Rig::new(&file.0);
    rig.plan.set_rest_at_end(false).unwrap();
    assert_eq!(file.read()["rest_at_end"], false);
    drop(rig);
    let rig = Rig::load(&file.0, T);
    assert_eq!(rig.view()["rest_at_end"], false);
    assert!(rig.plan.set(Vec::new()).unwrap().is_none());
    assert!(!file.0.exists());
    drop(rig);
    assert!(Rig::load(&file.0, T).plan.view().is_none());
}

#[tokio::test(start_paused = true)]
async fn scenario_09_resting_uses_the_decided_rest_for_every_reason() {
    let file = Scratch::new();
    file.write(&resting("night_end", false, false)); // choice was false when ending began
    let rig = Rig::load(&file.0, T + 1320.0);
    rig.until(T + 1322.0).await;
    assert_eq!(rig.script.calls(), ["track_off", "cooler_off"]);
    assert_eq!(rig.view()["ended"]["reason"], "night_end");
    assert_eq!(rig.view()["ended"]["rested"], false);
    assert_eq!(file.read()["ended"]["rest"], false);
}

#[tokio::test(start_paused = true)]
async fn scenario_10_stop_mark_is_durable_and_recovery_only_turns_the_cooler_off() {
    for mut saved in [resting("night_end", true, true), running()] {
        let resting = saved["state"] == "resting";
        saved["stop_marked"] = json!(true);
        let file = Scratch::new();
        file.write(&saved);
        let rig = Rig::load(&file.0, T + 1320.0);
        rig.until(T + 1440.0).await;
        assert_eq!(rig.script.calls(), ["cooler_off"]);
        assert_eq!(rig.view()["ended"]["rested"], false);
        assert_eq!(
            rig.view()["ended"]["reason"],
            if resting { "night_end" } else { "stopped" }
        );
        assert_eq!(file.read()["stop_marked"], true);
    }
    let file = Scratch::new();
    let rig = Rig::new(&file.0);
    rig.start().await;
    rig.until(T + 122.0).await;
    rig.plan.observer_stopped();
    assert_eq!(file.read()["stop_marked"], true); // synchronous, before another poll
}

#[tokio::test(start_paused = true)]
async fn paused_restart_preserves_the_original_retry_marks_and_failure_streak() {
    let file = Scratch::new();
    let mut saved = running();
    saved["state"] = json!("paused");
    saved["current"] = Value::Null;
    saved["wind"] = Value::Null;
    saved["paused_at"] = json!(T + 500.0);
    saved["fail_streak"] = json!(2);
    saved["retry"] = json!(0);
    file.write(&saved);
    let rig = Rig::load(&file.0, T + 1000.0);
    rig.script.push(Scripted::Ends {
        lead_s: 0.0,
        stack_s: 0.0,
        reason: "subs_failing",
        subs: 0,
        saved: false,
    });
    rig.script.push(Scripted::Stacks { lead_s: 0.0 });
    rig.until(T + 1399.0).await;
    assert!(starts(&rig.script).is_empty());
    rig.until(T + 1402.0).await;
    near(starts(&rig.script)[0], T + 1400.0, 2.0);
    assert_eq!(rig.view()["state"], "paused");
    assert_eq!(file.read()["paused_at"], T + 500.0);
    assert_eq!(file.read()["fail_streak"], 3);
    rig.until(T + 2302.0).await;
    near(starts(&rig.script)[1], T + 2300.0, 2.0);
}

#[tokio::test(start_paused = true)]
async fn wind_threshold_includes_exactly_45_degrees_and_opaque_changes() {
    let file = Scratch::new();
    let rig = Rig::new(&file.0);
    rig.start().await;
    rig.script
        .set_wind(json!({"travel_deg":75.0,"last_az_deg":22.0,"night":T+34000.0}));
    rig.until(T + 2.0).await;
    assert_eq!(
        file.read()["wind"],
        json!({"travel_deg":75.0,"last_az_deg":22.0,"night":T+34000.0})
    );
    rig.script.set_wind(json!({"turns":2}));
    rig.until(T + 4.0).await;
    assert_eq!(file.read()["wind"], json!({"turns":2}));
    rig.script.set_wind(json!({"turns":3}));
    rig.until(T + 6.0).await;
    assert_eq!(file.read()["wind"], json!({"turns":3}));
}

#[tokio::test(start_paused = true)]
async fn every_acknowledged_end_step_is_skipped_after_restart() {
    for (track_off, rest_done, cooler_off, calls) in [
        (true, false, false, vec!["rest 16 0", "cooler_off"]),
        (true, true, false, vec!["cooler_off"]),
        (true, true, true, vec![]),
    ] {
        let file = Scratch::new();
        let mut saved = resting("night_end", true, track_off);
        saved["ended"]["rest_done"] = json!(rest_done);
        saved["ended"]["rested"] = json!(rest_done);
        saved["ended"]["cooler_off"] = json!(cooler_off);
        file.write(&saved);
        let rig = Rig::load(&file.0, T + 1320.0);
        rig.until(T + 1322.0).await;
        assert_eq!(rig.script.calls(), calls);
        assert_eq!(rig.view()["ended"]["reason"], "night_end");
        assert_eq!(rig.view()["ended"]["rested"], true);
        let saved = file.read();
        assert_eq!(saved["ended"]["track_off"], true);
        assert_eq!(saved["ended"]["rest_done"], true);
        assert_eq!(saved["ended"]["cooler_off"], true);
    }
}

#[tokio::test(start_paused = true)]
async fn a_written_run_recovers_progress_without_counting_downtime() {
    let file = Scratch::new();
    let rig = Rig::new(&file.0);
    rig.start().await;
    rig.until(T + 1322.0).await;
    let saved = file.read();
    let seconds = saved["current"]["stacked_s"].as_f64().unwrap();
    let subs = saved["current"]["stacked_subs"].as_u64().unwrap();
    near(seconds, 1202.0, 60.0);
    drop(rig);
    let rig = Rig::load(&file.0, T + 2000.0);
    assert_eq!(rig.view()["items"][0]["stacked_s"], seconds);
    assert_eq!(rig.view()["items"][0]["stacked_subs"], subs);
    assert_eq!(rig.view()["items"][0]["runs"], 1);
    assert_eq!(rig.view()["items"][0]["failures"], 0);
    // Another crash during the restart wait cannot account for the run twice.
    drop(rig);
    let rig = Rig::load(&file.0, T + 2001.0);
    assert_eq!(rig.view()["items"][0]["stacked_s"], seconds);
    assert_eq!(rig.view()["items"][0]["runs"], 1);
}

#[tokio::test(start_paused = true)]
async fn waiting_recovery_keeps_saved_spans_and_sunrise_is_an_inclusive_limit() {
    let file = Scratch::new();
    let mut saved = running();
    saved["state"] = json!("waiting");
    saved["current"] = Value::Null;
    saved["wind"] = Value::Null;
    saved["items"][0]["spans"] = json!([[T + 2000.0, T + 5000.0]]);
    file.write(&saved);
    let rig = Rig::load(&file.0, T + 1320.0);
    rig.script.refuse_night("use the saved night");
    rig.script.set_spans("M42", &[]);
    rig.script.push(Scripted::Stacks { lead_s: 0.0 });
    rig.until(T + 1999.0).await;
    assert!(rig.script.calls().is_empty());
    rig.until(T + 2002.0).await;
    near(starts(&rig.script)[0], T + 2000.0, 2.0);
    drop(rig);
    file.write(&running());
    let rig = Rig::load(&file.0, T + 34000.0);
    assert_eq!(rig.view()["state"], "ended");
    assert_eq!(rig.view()["ended"]["reason"], "interrupted");
    assert!(!rig.plan.active());
    last_alert(&rig.view(), TOO_LATE);
    rig.until(T + 34600.0).await;
    assert!(rig.script.calls().is_empty());
}

// FR-034 reads the wind every poll. The rest move at the end turns the cable
// furthest, and lasts long enough for a console restart to fall within it.
#[tokio::test(start_paused = true)]
async fn a_restart_during_the_rest_move_keeps_the_wind_it_had_reached() {
    let file = Scratch::new();
    let mut saved = resting("night_end", true, true);
    saved["wind"] = json!({"travel_deg":120.0});
    file.write(&saved);
    let rig = Rig::load(&file.0, T + 1320.0);
    rig.script.set_rest_delay(120.0);
    rig.until(T + 1322.0).await;
    assert_eq!(rig.script.calls(), ["restore_wind", "rest 16 0"]);
    rig.script.set_wind(json!({"travel_deg":290.0}));
    rig.until(T + 1324.0).await;
    assert_eq!(file.read()["wind"], json!({"travel_deg":290.0}));
    assert_eq!(file.read()["ended"]["rest_done"], false);
    // Under 45° from that write: not written.
    rig.script.set_wind(json!({"travel_deg":300.0}));
    rig.until(T + 1326.0).await;
    assert_eq!(file.read()["wind"], json!({"travel_deg":290.0}));
    drop(rig);
    // The new console's parts have no wind of their own until they are handed one.
    let rig = Rig::load(&file.0, T + 1326.0);
    assert_eq!(file.read()["wind"], json!({"travel_deg":290.0}));
    rig.until(T + 1328.0).await;
    assert_eq!(
        rig.script.calls(),
        ["restore_wind", "rest 16 0", "cooler_off"]
    );
    assert_eq!(rig.view()["ended"]["rested"], true);
}

#[tokio::test(start_paused = true)]
async fn the_wind_is_written_while_the_end_waits_for_its_run_to_save() {
    let file = Scratch::new();
    let rig = Rig::new(&file.0);
    rig.start().await;
    rig.until(T + 122.0).await;
    rig.script.set_save_delay(20.0);
    rig.plan.stop(true);
    rig.until(T + 124.0).await;
    rig.script.set_wind(json!({"travel_deg":170.0}));
    rig.until(T + 126.0).await;
    assert_eq!(rig.script.calls().last().unwrap(), "stop_run");
    assert_eq!(file.read()["wind"], json!({"travel_deg":170.0}));
}
