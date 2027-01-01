//! 108 US1, US2 and US3: a move that went wrong is tried once more, a list that
//! is photographing says that it is, and done means that it is over. The
//! scripted parts' calls, their console times and the saved records are the
//! oracles. A time may be off by 2 s, the plan's own poll.

use axum::http::StatusCode;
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
            script::{Script, Scripted},
            Plan,
        },
        run::{script::Script as RunScript, By},
    },
    session::Clock,
    simulate::ConsoleClock,
};
use serde_json::{json, Value};
use simulator::VirtualClock;

use crate::support::{goto, live, mcp, Scratch as Folder};

const T: f64 = 1_768_528_800.0;

/// M42 and M45, an hour each.
fn both() -> Value {
    json!([
        {"target":"M42", "duration_s":3600},
        {"target":"M45", "duration_s":3600}
    ])
}

/// A plan file of its own, removed with its folder.
struct Scratch(PathBuf);

impl Scratch {
    fn new() -> Self {
        static NEXT: AtomicU64 = AtomicU64::new(0);
        let path = std::env::temp_dir().join(format!(
            "imaging-plan-again-{}-{}",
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
    /// The parts at `seconds` after T, the plan kept in `file` when given.
    fn load(file: Option<&Path>, seconds: f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T + seconds)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let plan = match file {
            Some(file) => Plan::with_file(script.steps(), clock.clone(), file),
            None => Plan::new(script.steps(), clock.clone()),
        };
        Self {
            clock,
            script,
            plan,
        }
    }

    fn set(&self, items: Value) {
        let items = self.plan.validate(&json!({ "items": items })).unwrap();
        self.plan.set(items).unwrap();
    }

    /// M42 and M45 with these runs, started at T.
    async fn started(runs: impl IntoIterator<Item = Scripted>) -> Self {
        let rig = Self::load(None, 0.0);
        rig.set(both());
        for run in runs {
            rig.script.push(run);
        }
        rig.plan.start(By::Page).await.unwrap();
        rig
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    /// Sleep until `seconds` after T.
    async fn until(&self, seconds: f64) {
        let left = T + seconds - self.clock.now();
        assert!(left >= 0.0, "{left} s behind");
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }

    /// Exactly these starts so far: seconds after T and target.
    fn assert_starts(&self, wanted: &[(f64, &str)]) {
        let starts: Vec<_> = self
            .script
            .timed_calls()
            .into_iter()
            .filter(|(_, call)| call.starts_with("start "))
            .collect();
        assert_eq!(
            starts.len(),
            wanted.len(),
            "{:?}",
            self.script.timed_calls()
        );
        for ((at, call), (time, target)) in starts.iter().zip(wanted) {
            assert!((at - T - time).abs() <= 2.0, "{starts:?} != {wanted:?}");
            // A panel's name has spaces in it.
            let named = call
                .strip_prefix("start ")
                .and_then(|rest| rest.split_once(" duration_s="));
            assert_eq!(named.map(|(name, _)| name), Some(*target), "{starts:?}");
        }
    }

    fn called(&self, name: &str) -> bool {
        self.script.calls().iter().any(|call| call == name)
    }
}

/// A run that ends `reason` after `lead_s` with nothing stacked.
fn ends_empty(lead_s: f64, reason: &'static str) -> Scripted {
    Scripted::Ends {
        lead_s,
        stack_s: 0.0,
        reason,
        subs: 0,
        saved: false,
    }
}

fn fails_to_move() -> Scripted {
    ends_empty(30.0, "mount_failed")
}

/// A run that stacks its hour and ends by itself.
fn stacks_its_hour() -> Scripted {
    Scripted::Ends {
        lead_s: 30.0,
        stack_s: 3600.0,
        reason: "duration_limit",
        subs: 360,
        saved: true,
    }
}

/// US3-S1: the mark waits for the run to end.
#[tokio::test(start_paused = true)]
async fn us3_s1_the_target_under_way_is_not_done_until_its_run_has_ended() {
    let rig = Rig::started([stacks_its_hour(), Scripted::Stacks { lead_s: 30.0 }]).await;
    rig.until(3432.0).await;
    let view = rig.view();
    assert!(
        view["items"][0]["stacked_s"].as_f64().unwrap() >= 3398.0,
        "{view}"
    );
    assert_eq!(view["items"][0]["done"], false, "{view}");
    rig.until(3632.0).await;
    let view = rig.view();
    assert_eq!(view["items"][0]["done"], true, "{view}");
}

/// US3-S2: a run that ends too low short of its share, but past what counts as
/// spent, leaves the tick on the target once the next one is under way.
#[tokio::test(start_paused = true)]
async fn us3_s2_a_target_left_with_little_to_go_is_done_while_the_next_runs() {
    let too_low = Scripted::Ends {
        lead_s: 30.0,
        stack_s: 3400.0,
        reason: "too_low",
        subs: 340,
        saved: true,
    };
    let rig = Rig::started([too_low, Scripted::Stacks { lead_s: 30.0 }]).await;
    rig.until(3432.0).await;
    rig.assert_starts(&[(0.0, "M42"), (3430.0, "M45")]);
    let view = rig.view();
    assert_eq!(view["items"][0]["done"], true, "{view}");
    assert_eq!(view["items"][1]["done"], false, "{view}");
}

/// US3-S3: the 30th photo of 30 is in, and the run is still on.
#[tokio::test(start_paused = true)]
async fn us3_s3_a_count_of_photos_is_not_done_while_its_run_goes_on() {
    let rig = Rig::load(None, 0.0);
    rig.set(json!([{"target":"M42", "subs":30}]));
    rig.script.push(Scripted::Stacks { lead_s: 30.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(332.0).await;
    let view = rig.view();
    assert_eq!(view["items"][0]["stacked_subs"], 30, "{view}");
    assert_eq!(view["items"][0]["done"], false, "{view}");
    rig.script.end_run("count_limit", true);
    rig.until(336.0).await;
    let view = rig.view();
    assert_eq!(view["items"][0]["done"], true, "{view}");
}

/// US3-S4: the rule still goes by the mark as before, on 077 US3's first list:
/// each target runs once, the one that sets soonest first.
#[tokio::test(start_paused = true)]
async fn us3_s4_the_runs_start_when_and_for_what_they_did() {
    let rig = Rig::load(None, 0.0);
    rig.set(json!([
        {"target":"M42", "duration_s":3600},
        {"target":"M45", "duration_s":1800}
    ]));
    rig.script.set_spans("M42", &[(T - 3600.0, T + 20_000.0)]);
    rig.script.set_spans("M45", &[(T - 3600.0, T + 6000.0)]);
    for (stack_s, subs) in [(1800.0, 180), (3600.0, 360)] {
        rig.script.push(Scripted::Ends {
            lead_s: 120.0,
            stack_s,
            reason: "duration_limit",
            subs,
            saved: true,
        });
    }
    rig.plan.start(By::Page).await.unwrap();
    rig.until(5642.0).await;
    rig.assert_starts(&[(0.0, "M45"), (1920.0, "M42")]);
    let view = rig.view();
    assert_eq!(view["ended"]["reason"], "done", "{view}");
    assert_eq!(view["items"][0]["done"], true, "{view}");
    assert_eq!(view["items"][1]["done"], true, "{view}");
}

#[tokio::test(start_paused = true)]
async fn us1_s1_the_target_is_started_again_at_once() {
    let rig = Rig::started([fails_to_move(), Scripted::Stacks { lead_s: 30.0 }]).await;
    rig.until(32.0).await;
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M42")]);
    assert!(!rig.called("track_off"), "{:?}", rig.script.timed_calls());
    let view = rig.view();
    assert_eq!(view["state"], "running", "{view}");
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    assert_eq!(view["items"][0]["runs"], 1, "{view}");
}

#[tokio::test(start_paused = true)]
async fn us1_a_refused_second_try_is_tried_again_each_minute() {
    let rig = Rig::started([
        fails_to_move(),
        Scripted::Refused("the mount is moving".into()),
        Scripted::Stacks { lead_s: 30.0 },
    ])
    .await;
    rig.until(88.0).await;
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M42")]);
    rig.until(92.0).await;
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M42"), (90.0, "M42")]);
}

#[tokio::test(start_paused = true)]
async fn us1_s2_a_second_run_that_stacks_its_hour_goes_on_to_the_next_target() {
    let rig = Rig::started([fails_to_move(), stacks_its_hour()]).await;
    rig.until(3662.0).await;
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M42"), (3660.0, "M45")]);
    let view = rig.view();
    assert_eq!(view["items"][0]["done"], true, "{view}");
    assert_eq!(view["alerts"], json!([]), "{view}");
}

#[tokio::test(start_paused = true)]
async fn us1_s3_the_second_failure_counts_and_the_next_target_has_no_try() {
    let rig = Rig::started([fails_to_move(), fails_to_move(), fails_to_move()]).await;
    rig.until(62.0).await;
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M42"), (60.0, "M45")]);
    assert_eq!(rig.view()["items"][0]["failures"], 1, "{}", rig.view());
    assert_eq!(rig.view()["items"][0]["runs"], 2, "{}", rig.view());
    rig.until(92.0).await;
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M42"), (60.0, "M45")]);
    let view = rig.view();
    assert_eq!(view["state"], "paused", "{view}");
    assert_eq!(view["alerts"][0]["kind"], "plan_paused", "{view}");
    let at = view["alerts"][0]["at"].as_f64().unwrap();
    assert!((at - T - 90.0).abs() <= 2.0, "{view}");
}

#[tokio::test(start_paused = true)]
async fn us1_s4_a_saved_stack_gives_the_try_back() {
    let rig = Rig::started([
        fails_to_move(),
        stacks_its_hour(),
        fails_to_move(),
        Scripted::Stacks { lead_s: 30.0 },
    ])
    .await;
    rig.until(3692.0).await;
    rig.assert_starts(&[
        (0.0, "M42"),
        (30.0, "M42"),
        (3660.0, "M45"),
        (3690.0, "M45"),
    ]);
    assert_eq!(rig.view()["state"], "running", "{}", rig.view());
}

#[tokio::test(start_paused = true)]
async fn us1_s5_other_failures_go_on_as_before() {
    for reason in ["camera_failed", "subs_failing", "link_lost"] {
        let rig = Rig::started([ends_empty(30.0, reason), ends_empty(30.0, reason)]).await;
        rig.until(62.0).await;
        rig.assert_starts(&[(0.0, "M42"), (30.0, "M45")]);
        assert_eq!(rig.view()["state"], "paused", "{reason}: {}", rig.view());
    }
}

#[tokio::test(start_paused = true)]
async fn us1_s6_a_target_the_rule_cannot_start_again_is_left_to_the_rule() {
    let rig = Rig::load(None, 0.0);
    rig.set(both());
    // Enough for a start at T, and not for one at T + 30.
    rig.script.set_spans("M42", &[(T - 3600.0, T + 560.0)]);
    rig.script.push(fails_to_move());
    rig.script.push(fails_to_move());
    rig.script.push(Scripted::Stacks { lead_s: 30.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(62.0).await;
    // M45's failure finds the try used up: it counts, and the rule, with no
    // other target to give it, starts M45 as it would have before.
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M45"), (60.0, "M45")]);
    let view = rig.view();
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    assert_eq!(view["items"][1]["failures"], 1, "{view}");
}

#[tokio::test(start_paused = true)]
async fn us1_s7_a_stop_within_the_next_second_starts_no_run() {
    let rig = Rig::started([ends_empty(30.5, "mount_failed")]).await;
    rig.until(30.7).await;
    rig.plan.observer_stopped();
    rig.until(100.0).await;
    rig.assert_starts(&[(0.0, "M42")]);
    assert_eq!(rig.view()["ended"]["reason"], "stopped", "{}", rig.view());
}

/// A list saved at T + 30, after M42's run failed to move and before anything
/// else was started, with `again` as given.
fn saved_after_a_failure(again: Option<Value>) -> Value {
    let item = |target: &str, runs: u64| {
        json!({"target":target,"name":target,"duration_s":3600,"keep_subs":true,
            "spans":[[T,T+30_000.0]],"stacked_s":0.0,"stacked_subs":0,
            "runs":runs,"failures":0,"last_start":null,"failed_at":null})
    };
    let mut saved = json!({
        "format":"imaging-plan/1", "state":"running", "by":"page",
        "items":[item("M42", 1), item("M45", 0)],
        "night":{"end":T+30_000.0,"sunrise":T+34_000.0}, "turn":1,
        "rest_at_end":true,"stop_marked":false,"stop_rest":null,
        "alerts":[],"ended":null,"message":"Imaging plan running.","next":null,
        "paused_at":null,"fail_streak":0,"retry":0,"current":null,"wind":null
    });
    if let Some(again) = again {
        saved["again"] = again;
    }
    saved
}

#[tokio::test(start_paused = true)]
async fn us1_s8_after_a_restart_the_target_gets_at_most_one_more_try() {
    let file = Scratch::new();
    file.write(&saved_after_a_failure(Some(json!({"due":0}))));
    let rig = Rig::load(Some(&file.0), 30.0);
    rig.script.push(fails_to_move());
    rig.until(92.0).await;
    rig.assert_starts(&[(90.0, "M42")]);
    assert_eq!(file.read()["again"], "used");
    rig.until(122.0).await;
    // That was the one: M42 is not tried a third time.
    rig.assert_starts(&[(90.0, "M42"), (120.0, "M45")]);
    assert_eq!(rig.view()["items"][0]["failures"], 1, "{}", rig.view());
}

#[tokio::test(start_paused = true)]
async fn us1_a_saved_list_without_the_field_has_its_try_and_a_used_one_has_none() {
    let file = Scratch::new();
    file.write(&saved_after_a_failure(None));
    let rig = Rig::load(Some(&file.0), 30.0);
    rig.script.push(fails_to_move());
    rig.until(122.0).await;
    rig.assert_starts(&[(90.0, "M42"), (120.0, "M42")]);
    assert_eq!(file.read()["again"], "used");
    assert_eq!(rig.view()["items"][0]["failures"], 0, "{}", rig.view());

    let file = Scratch::new();
    file.write(&saved_after_a_failure(Some(json!("used"))));
    let rig = Rig::load(Some(&file.0), 30.0);
    rig.script.push(fails_to_move());
    rig.until(122.0).await;
    rig.assert_starts(&[(90.0, "M42"), (120.0, "M45")]);
    assert_eq!(rig.view()["items"][0]["failures"], 1, "{}", rig.view());
}

#[tokio::test(start_paused = true)]
async fn us1_s9_a_paused_list_waits_for_its_next_mark() {
    let rig = Rig::started([
        ends_empty(30.0, "subs_failing"),
        ends_empty(30.0, "subs_failing"),
        fails_to_move(),
    ])
    .await;
    rig.until(60.0 + 900.0 + 32.0).await;
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M45"), (960.0, "M42")]);
    assert_eq!(rig.view()["state"], "paused", "{}", rig.view());
    rig.until(60.0 + 1800.0 + 2.0).await;
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M45"), (960.0, "M42"), (1860.0, "M45")]);
}

/// A 2 × 1 mosaic of M42 whose hours lie before T by the angle last measured,
/// under a frame whose up is 45° at T and turns 10° an hour.
#[tokio::test(start_paused = true)]
async fn us1_s10_a_start_only_to_measure_gets_its_second_try_at_once() {
    let rig = Rig::load(None, 0.0);
    rig.script.set_frame([45.1, 30.0]);
    rig.script
        .set_frame_up(|time| Some(45.0 + 10.0 * (time - T) / 3600.0));
    rig.set(json!([{"target":"M42","mosaic":{"columns":2,"rows":1,
        "grid":{"angle_deg":15,"step_arcmin":[39.3,21.3]}},"duration_s":1800}]));
    let items = rig.view()["items"].clone();
    let panels: Vec<String> = items
        .as_array()
        .unwrap()
        .iter()
        .map(|item| item["target"].as_str().unwrap().to_string())
        .collect();
    for panel in &panels {
        rig.script.set_spans(panel, &[(T - 3600.0, T + 30_000.0)]);
    }
    rig.script.set_turn_measured(None);
    rig.script.push(fails_to_move());
    rig.script.push(fails_to_move());
    rig.plan.start(By::Page).await.unwrap();

    rig.until(32.0).await;
    rig.assert_starts(&[(0.0, &panels[0]), (30.0, &panels[0])]);
    // Both were starts only to measure: neither was a run of the panel's.
    rig.until(62.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "waiting", "{view}");
    assert_eq!(view["items"][0]["runs"], 0, "{view}");
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    rig.until(958.0).await;
    rig.assert_starts(&[(0.0, &panels[0]), (30.0, &panels[0])]);
    rig.until(962.0).await;
    rig.assert_starts(&[(0.0, &panels[0]), (30.0, &panels[0]), (960.0, &panels[0])]);
}

const PAUSED: &str = "Two runs in a row saved no stack: Track is off, and the plan tries again every 15 minutes for up to 90 minutes.";
const AGAIN: &str = "Photos are coming in again.";

/// M42 and M45 paused after two runs that saved nothing, at T + 60, with
/// `retry` as the first try of the pause, at T + 960.
async fn paused_then(file: Option<&Path>, retry: Scripted) -> Rig {
    let rig = Rig::load(file, 0.0);
    rig.set(both());
    rig.script.push(ends_empty(30.0, "subs_failing"));
    rig.script.push(ends_empty(30.0, "subs_failing"));
    rig.script.push(retry);
    rig.plan.start(By::Page).await.unwrap();
    rig
}

fn assert_paused(view: &Value) {
    assert_eq!(view["state"], "paused", "{view}");
    assert_eq!(view["message"], PAUSED, "{view}");
}

fn assert_coming_in(view: &Value) {
    assert_eq!(view["state"], "running", "{view}");
    assert_eq!(view["message"], AGAIN, "{view}");
    assert!(view["next"].is_null(), "{view}");
}

#[tokio::test(start_paused = true)]
async fn us2_s1_a_retry_with_nothing_stacked_reads_paused() {
    let rig = paused_then(None, Scripted::Stacks { lead_s: 30.0 }).await;
    // The retry starts at T + 960 and stacks its first photo 40 s on.
    rig.until(995.0).await;
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M45"), (960.0, "M42")]);
    let view = rig.view();
    assert!(!view["current"].is_null(), "{view}");
    assert_paused(&view);
}

#[tokio::test(start_paused = true)]
async fn us2_s2_the_first_photo_of_a_retry_reads_running_and_the_file_stays_paused() {
    let file = Scratch::new();
    let rig = paused_then(Some(&file.0), Scripted::Stacks { lead_s: 30.0 }).await;
    rig.until(995.0).await;
    assert_paused(&rig.view());
    let before = file.read();
    rig.until(1_002.0).await;
    assert_coming_in(&rig.view());
    let saved = file.read();
    assert_eq!(saved["state"], "paused", "{saved}");
    assert!(!saved["paused_at"].is_null(), "{saved}");
    assert_eq!(saved["paused_at"], before["paused_at"]);
    assert_eq!(saved["retry"], before["retry"]);
}

#[tokio::test(start_paused = true)]
async fn us2_s3_a_retry_that_saves_nothing_leaves_the_pause_and_its_marks() {
    let rig = paused_then(
        None,
        Scripted::Ends {
            lead_s: 30.0,
            stack_s: 60.0,
            reason: "subs_failing",
            subs: 6,
            saved: false,
        },
    )
    .await;
    rig.until(1_002.0).await;
    assert_coming_in(&rig.view());
    rig.until(1_054.0).await;
    assert_paused(&rig.view());
    // The pause began at T + 60: its second mark is at T + 1,860.
    rig.until(1_858.0).await;
    rig.assert_starts(&[(0.0, "M42"), (30.0, "M45"), (960.0, "M42")]);
    rig.until(1_862.0).await;
    rig.assert_starts(&[
        (0.0, "M42"),
        (30.0, "M45"),
        (960.0, "M42"),
        (1_860.0, "M45"),
    ]);
}

#[tokio::test(start_paused = true)]
async fn us2_s4_a_retry_that_saves_its_stack_ends_the_pause() {
    let file = Scratch::new();
    let rig = paused_then(Some(&file.0), stacks_its_hour()).await;
    rig.until(1_002.0).await;
    assert_coming_in(&rig.view());
    // The retry ends at T + 4,590.
    rig.until(4_594.0).await;
    let saved = file.read();
    assert_eq!(saved["state"], "running", "{saved}");
    assert!(saved["paused_at"].is_null(), "{saved}");
    let view = rig.view();
    assert_eq!(view["state"], "running", "{view}");
    assert_ne!(view["message"], AGAIN, "{view}");
}

/// The console's own plan over the run's scripted parts, on its router.
struct ConsoleRig {
    mount: goto::Rig,
    script: Arc<RunScript>,
    _folder: Folder,
}

impl ConsoleRig {
    /// A console that comes up with M42 and M45 paused, 100 s before
    /// the first try of the pause.
    async fn paused() -> Self {
        let mut mount = goto::Rig::new(live::START, 40.0, 120.0, true).await;
        let folder = Folder::new("imaging-plan-again-chat");
        let root = folder.0.join("imaging");
        fs::create_dir_all(&root).unwrap();
        mount.sync().await;
        let now = mount.now();
        let item = |target: &str| {
            json!({"target":target,"name":target,"duration_s":3600,"keep_subs":true,
                "spans":[[now,now+30_000.0]],"stacked_s":0.0,"stacked_subs":0,
                "runs":1,"failures":1,"last_start":null,"failed_at":null})
        };
        let saved = json!({
            "format":"imaging-plan/1", "state":"paused", "by":"page",
            "items":[item("M42"), item("M45")],
            "night":{"end":now+30_000.0,"sunrise":now+34_000.0}, "turn":2,
            "rest_at_end":true,"stop_marked":false,"stop_rest":null,
            "alerts":[],"ended":null,"message":PAUSED,"next":null,
            "paused_at":now-800.0,"fail_streak":2,"retry":0,"current":null,"wind":null
        });
        let file = folder.0.join("imaging-plan.json");
        fs::write(&file, saved.to_string()).unwrap();
        let script = RunScript::new();
        mount.state = mount
            .state
            .with_imaging(root)
            .with_imaging_run_steps(script.steps())
            .with_imaging_plan_file(&file);
        mount.app = mcp::app(mount.state.clone(), "127.0.0.1");
        Self {
            mount,
            script,
            _folder: folder,
        }
    }

    async fn plan(&self) -> Value {
        let (status, view) =
            live::request(&self.mount.app, "GET", "/api/imaging/plan", Value::Null).await;
        assert_eq!(status, StatusCode::OK, "{view}");
        view
    }

    /// Wait up to `seconds` for the plan's view to pass `check`.
    async fn wait(&self, seconds: u32, check: impl Fn(&Value) -> bool) -> Value {
        for _ in 0..seconds * 10 {
            let view = self.plan().await;
            if check(&view) {
                return view;
            }
            self.mount.tick().await;
        }
        panic!("the plan did not get there: {}", self.plan().await);
    }

    /// `get_imaging_plan`, as the chat reads it.
    async fn chat(&self) -> Value {
        let request = mcp::call("get_imaging_plan", json!({}));
        let rpc = mcp::body(mcp::send(&self.mount.app, request).await).await;
        rpc["result"]["structuredContent"]["plan"].clone()
    }
}

#[tokio::test(start_paused = true)]
async fn us2_s5_the_chat_answers_the_same_state_and_message() {
    let rig = ConsoleRig::paused().await;
    // The retry is at its stack, with no photo yet.
    let view = rig
        .wait(150, |view| view["current"]["stacking_since"].is_number())
        .await;
    assert_paused(&view);
    assert_paused(&rig.chat().await);

    rig.script.set_stack(1, &[], false);
    let view = rig.wait(30, |view| view["state"] == "running").await;
    assert_coming_in(&view);
    assert_coming_in(&rig.chat().await);
}
