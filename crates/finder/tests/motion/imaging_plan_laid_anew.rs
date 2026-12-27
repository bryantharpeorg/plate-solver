//! 101 US3: the grid follows the camera until its first stacked photo. Panel names,
//! angles and steps are the spec's literals, which come from a calculation outside
//! the repository; the rest follow from the script's record of calls. Console time
//! follows paused tokio time.

use std::{
    path::Path,
    sync::{Arc, Mutex},
    time::Duration,
};

use finder::{
    imaging::{
        plan::{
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

/// The plan rig: a frame of 45.1′ × 30.0′ whose up lies 45° + 10° × h east of north,
/// h hours after `T`, and every target up all night.
struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
    /// Degrees the frame's up has jumped by since, as a solve shows a turned camera.
    jumped: Arc<Mutex<f64>>,
}

impl Rig {
    /// The rig at `seconds` after `T`, its plan kept in `file` when given. The
    /// angle is known from `known_from` seconds after `T` on.
    fn load(file: Option<&Path>, seconds: f64, known_from: f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T + seconds)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        script.set_frame([45.1, 30.0]);
        let jumped = Arc::new(Mutex::new(0.0));
        let by = jumped.clone();
        script.set_frame_up(move |time| {
            (time >= T + known_from)
                .then(|| 45.0 + 10.0 * (time - T) / 3600.0 + *by.lock().unwrap())
        });
        let plan = match file {
            Some(file) => Plan::with_file(script.steps(), clock.clone(), file),
            None => Plan::new(script.steps(), clock.clone()),
        };
        Self {
            clock,
            script,
            plan,
            jumped,
        }
    }

    fn new() -> Self {
        Self::load(None, 0.0, -100_000.0)
    }

    fn set(&self, items: Value) -> Value {
        let items = self.plan.validate(&json!({ "items": items })).unwrap();
        self.plan.set(items).unwrap();
        self.view()
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    fn jump(&self, by: f64) {
        *self.jumped.lock().unwrap() += by;
    }

    fn now(&self) -> f64 {
        self.clock.now() - T
    }

    /// Sleep until `seconds` after `T`.
    async fn until(&self, seconds: f64) {
        let left = seconds - self.now();
        assert!(left >= -0.5, "{left} s behind");
        tokio::time::sleep(Duration::from_secs_f64(left.max(0.0))).await;
    }

    async fn start(&self) {
        self.plan.start(By::Page).await.unwrap();
    }

    async fn carry_on(&self) {
        self.plan.carry_on(By::Page).await.unwrap();
    }

    /// Stop the plan's own way, and see that it has ended.
    async fn stop(&self) {
        self.plan.stop(true);
        self.until(self.now() + 5.0).await;
        assert_eq!(self.view()["state"], "ended", "{}", self.view());
    }

    /// Each start so far: its seconds after `T` and its target.
    fn starts(&self) -> Vec<(f64, String)> {
        self.script
            .timed_calls()
            .into_iter()
            .filter_map(|(at, call)| {
                let target = call.strip_prefix("start ")?.split(" duration_s=").next()?;
                Some((at - T, target.to_string()))
            })
            .collect()
    }

    /// The seconds after `T` of each stop of a run.
    fn stops(&self) -> Vec<f64> {
        self.script
            .timed_calls()
            .into_iter()
            .filter_map(|(at, call)| (call == "stop_run").then_some(at - T))
            .collect()
    }

    /// The last start's target, once there are `count` starts.
    fn started(&self, count: usize) -> String {
        let starts = self.starts();
        assert_eq!(starts.len(), count, "{:?}", self.script.timed_calls());
        starts[count - 1].1.clone()
    }
}

/// The M42 pair with `seconds` a panel, `extra` put into its `mosaic`.
fn pair(seconds: u32, extra: Value) -> Value {
    let mut mosaic = json!({"columns":2,"rows":1});
    for (key, value) in extra.as_object().unwrap() {
        mosaic[key] = value.clone();
    }
    json!({"target":"M42","mosaic":mosaic,"duration_s":seconds})
}

/// A run that stacks from 240 s after its start until it is stopped.
fn stacks() -> Scripted {
    Scripted::Stacks { lead_s: 240.0 }
}

/// A run that stacks nothing and ends `after_s` after its start.
fn fails(after_s: f64) -> Scripted {
    Scripted::Ends {
        lead_s: after_s,
        stack_s: 0.0,
        reason: "subs_failing",
        subs: 0,
        saved: false,
    }
}

fn grid_of(view: &Value) -> &Value {
    &view["mosaics"][0]["grid"]
}

fn angle_is(view: &Value, wanted: f64) {
    let angle = grid_of(view)["angle_deg"].as_f64().unwrap();
    assert!((angle - wanted).abs() <= 0.1 + 1e-9, "{wanted}: {view}");
}

fn targets(view: &Value) -> Vec<String> {
    view["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|item| item["target"].as_str().unwrap().to_string())
        .collect()
}

fn within(at: f64, from: f64) {
    assert!(
        (from..=from + 3.0).contains(&at),
        "{at} not within {from}+3"
    );
}

/// The pair's targets on the grid laid at `T` for a start at `T`.
const FIRST: [&str; 2] = ["M42 13.6' E 14.7' S", "M42 13.6' W 14.7' N"];

#[tokio::test(start_paused = true)]
async fn scenario_01_a_late_start_lays_the_grid_for_the_later_time() {
    let rig = Rig::new();
    angle_is(&rig.set(json!([pair(600, json!({}))])), 47.3);
    rig.until(3600.0).await;
    rig.script.push(stacks());
    rig.start().await;
    rig.until(3601.0).await;
    assert_eq!(rig.started(1), "M42 10.8' E 16.9' S");
    angle_is(&rig.view(), 57.3);
}

#[tokio::test(start_paused = true)]
async fn scenario_01_carrying_on_later_before_anything_is_stacked_lays_it_too() {
    let rig = Rig::new();
    rig.set(json!([pair(600, json!({}))]));
    rig.script.push(stacks());
    rig.start().await;
    rig.until(100.0).await;
    rig.stop().await;
    rig.until(3600.0).await;
    rig.script.push(stacks());
    rig.carry_on().await;
    rig.until(3601.0).await;
    assert_eq!(rig.started(2), "M42 10.8' E 16.9' S");
    angle_is(&rig.view(), 57.3);
}

#[tokio::test(start_paused = true)]
async fn scenario_02_the_next_panel_after_a_run_that_stacked_nothing_is_on_a_new_grid() {
    let rig = Rig::new();
    rig.set(json!([pair(600, json!({}))]));
    rig.script.push(fails(600.0));
    rig.script.push(stacks());
    rig.start().await;
    rig.until(603.0).await;
    assert_eq!(rig.started(2), "M42 13.2' W 15.1' N");
    let view = rig.view();
    angle_is(&view, 49.0);
    assert_eq!(view["current"]["item"], 1, "{view}");
    assert_eq!(view["items"][1]["panel"]["number"], 2, "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_03_a_camera_found_turned_stops_the_run_which_counts_for_nothing() {
    let rig = Rig::new();
    rig.set(json!([pair(600, json!({}))]));
    rig.script.push(stacks());
    rig.script.push(stacks());
    rig.start().await;
    rig.until(60.0).await;
    rig.jump(30.0);
    rig.until(63.0).await;
    assert_eq!(rig.stops().len(), 1, "{:?}", rig.script.timed_calls());
    within(rig.stops()[0], 60.0);
    assert_eq!(rig.started(2), "M42 4.3' E 19.6' S");
    within(rig.starts()[1].0, 60.0);
    let view = rig.view();
    angle_is(&view, 77.5);
    assert_eq!(view["current"]["item"], 0, "{view}");
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    assert_eq!(view["items"][0]["runs"], 0, "{view}");
    assert_eq!(view["alerts"], json!([]), "{view}");
    assert_eq!(view["state"], "running", "{view}");
}

/// The pair of an hour a panel, its camera found turned by `by` after 60 s.
async fn hour_pair_jumping(by: f64) -> Rig {
    let rig = Rig::new();
    angle_is(&rig.set(json!([pair(3600, json!({}))])), 55.7);
    rig.script.push(stacks());
    rig.script.push(stacks());
    rig.start().await;
    rig.until(60.0).await;
    rig.jump(by);
    rig
}

#[tokio::test(start_paused = true)]
async fn scenario_04_a_jump_of_20_degrees_lays_the_grid_anew() {
    let rig = hour_pair_jumping(20.0).await;
    rig.until(63.0).await;
    assert_eq!(rig.stops().len(), 1);
    assert_eq!(rig.started(2), "M42 4.8' E 18.8' S");
    let view = rig.view();
    angle_is(&view, 75.8);
    assert_eq!(grid_of(&view)["step_arcmin"], json!([38.8, 18.3]), "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_04_a_jump_of_1_5_degrees_changes_nothing() {
    let rig = hour_pair_jumping(1.5).await;
    rig.until(200.0).await;
    assert_eq!(rig.stops(), Vec::<f64>::new());
    rig.started(1);
    angle_is(&rig.view(), 55.7);
}

#[tokio::test(start_paused = true)]
async fn scenario_05_an_angle_first_known_during_the_run_replaces_it() {
    let rig = Rig::load(None, 0.0, 60.0);
    rig.set(json!([pair(600, json!({}))]));
    rig.script.push(stacks());
    rig.script.push(stacks());
    rig.start().await;
    rig.until(59.0).await;
    assert_eq!(rig.started(1), "M42 9.5' E");
    assert_eq!(rig.stops(), Vec::<f64>::new());
    rig.until(63.0).await;
    within(rig.stops()[0], 60.0);
    assert_eq!(rig.started(2), "M42 13.5' E 14.8' S");
}

/// Let the pair's camera be found turned by 30° more 60 s after each of the
/// first four starts.
async fn jump_after_every_start(rig: &Rig) {
    for count in 1..=4 {
        rig.started(count);
        let started = rig.starts()[count - 1].0;
        rig.until(started + 60.0).await;
        rig.jump(30.0);
        rig.until(started + 3.0 + 60.0).await;
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_06_the_grid_is_laid_anew_three_times_and_no_more() {
    let rig = Rig::new();
    rig.set(json!([pair(600, json!({}))]));
    for _ in 0..4 {
        rig.script.push(stacks());
    }
    rig.start().await;
    rig.until(1.0).await;
    for (count, angle) in [(1, 77.5), (2, 107.7), (3, 137.8)] {
        rig.started(count);
        let started = rig.starts()[count - 1].0;
        rig.until(started + 60.0).await;
        rig.jump(30.0);
        rig.until(started + 63.0).await;
        assert_eq!(rig.stops().len(), count, "{:?}", rig.script.timed_calls());
        rig.started(count + 1);
        angle_is(&rig.view(), angle);
    }
    let fourth = rig.starts()[3].0;
    rig.until(fourth + 60.0).await;
    rig.jump(30.0);
    // Its first photo is stacked 250 s after its start.
    rig.until(fourth + 260.0).await;
    assert_eq!(rig.stops().len(), 3, "{:?}", rig.script.timed_calls());
    rig.started(4);
    let view = rig.view();
    angle_is(&view, 137.8);
    assert_eq!(grid_of(&view)["fixed"], true, "{view}");
}

#[tokio::test(start_paused = true)]
async fn the_three_times_are_counted_over_a_restart_too() {
    let scratch = Scratch::new("imaging-plan-laid-anew-count");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::load(Some(&file), 0.0, -100_000.0);
    rig.set(json!([pair(600, json!({}))]));
    for _ in 0..5 {
        rig.script.push(stacks());
    }
    rig.start().await;
    rig.until(1.0).await;
    jump_after_every_start(&rig).await;
    assert_eq!(rig.stops().len(), 3);
    let at = rig.now();
    drop(rig);
    let rig = Rig::load(Some(&file), at, -100_000.0);
    rig.script.push(stacks());
    rig.until(at + 62.0).await;
    rig.started(1);
    rig.jump(30.0);
    rig.until(at + 70.0).await;
    assert_eq!(rig.stops(), Vec::<f64>::new());
}

/// The M42 pair started at `T`, its first run stacking, with a plan file.
async fn stacked_pair(file: &Path) -> Rig {
    let rig = Rig::load(Some(file), 0.0, -100_000.0);
    rig.set(json!([pair(600, json!({}))]));
    rig.script.push(stacks());
    rig.start().await;
    // The first photo is stacked at T + 250.
    rig.until(249.0).await;
    assert_eq!(grid_of(&rig.view())["fixed"], false, "{}", rig.view());
    rig.until(253.0).await;
    rig
}

/// The view's grid and targets are those of the first photo at `T`.
fn still_fixed(view: &Value) {
    assert_eq!(
        grid_of(view),
        &json!({"angle_deg":47.3,"step_arcmin":[40.1,23.3],"fixed":true,"turn_deg":4.7}),
        "{view}"
    );
    assert_eq!(targets(view), FIRST, "{view}");
}

fn request_of(view: &Value) -> Value {
    view["mosaics"][0]["request"].clone()
}

#[tokio::test(start_paused = true)]
async fn scenario_07_the_first_stacked_photo_fixes_the_grid_for_carrying_on() {
    let scratch = Scratch::new("imaging-plan-laid-anew-fixed");
    let rig = stacked_pair(&scratch.0.join("imaging-plan.json")).await;
    let view = rig.view();
    still_fixed(&view);
    assert_eq!(
        request_of(&view)["mosaic"]["grid"],
        json!({"angle_deg":47.3,"step_arcmin":[40.1,23.3]}),
        "{view}"
    );
    rig.stop().await;
    rig.until(1200.0).await;
    rig.script.push(stacks());
    rig.carry_on().await;
    rig.until(1201.0).await;
    still_fixed(&rig.view());
    assert_eq!(rig.started(2), FIRST[0]);
}

#[tokio::test(start_paused = true)]
async fn scenario_08_a_start_from_zero_lays_anew_and_the_fixed_request_does_not() {
    let scratch = Scratch::new("imaging-plan-laid-anew-zero");
    let file = scratch.0.join("imaging-plan.json");
    let rig = stacked_pair(&file).await;
    rig.stop().await;
    let request = request_of(&rig.view());
    drop(rig);

    let rig = Rig::load(Some(&file), 3600.0, -100_000.0);
    still_fixed(&rig.view());
    rig.script.push(stacks());
    rig.start().await;
    rig.until(3601.0).await;
    let view = rig.view();
    assert_eq!(grid_of(&view)["fixed"], false, "{view}");
    angle_is(&view, 57.3);
    assert_eq!(
        targets(&view),
        ["M42 10.8' E 16.9' S", "M42 10.8' W 16.9' N"]
    );
    assert_eq!(rig.started(1), "M42 10.8' E 16.9' S");

    let rig = Rig::load(None, 3600.0, -100_000.0);
    rig.set(json!([request]));
    rig.script.push(stacks());
    rig.start().await;
    rig.until(3601.0).await;
    assert_eq!(targets(&rig.view()), FIRST);
    assert_eq!(rig.started(1), FIRST[0]);
}

#[tokio::test(start_paused = true)]
async fn scenario_09_a_console_started_anew_in_the_run_keeps_the_grid() {
    let scratch = Scratch::new("imaging-plan-laid-anew-restart");
    let file = scratch.0.join("imaging-plan.json");
    let rig = stacked_pair(&file).await;
    rig.until(300.0).await;
    drop(rig);

    let rig = Rig::load(Some(&file), 300.0, -100_000.0);
    still_fixed(&rig.view());
    rig.script.push(stacks());
    rig.until(363.0).await;
    assert_eq!(rig.started(1), FIRST[0]);
    still_fixed(&rig.view());
}

#[tokio::test(start_paused = true)]
async fn scenario_10_a_paused_plan_goes_on_at_once_and_has_used_no_try() {
    let rig = Rig::new();
    rig.set(json!([pair(600, json!({}))]));
    rig.script.push(fails(100.0));
    rig.script.push(fails(100.0));
    rig.script.push(stacks());
    for _ in 0..6 {
        rig.script.push(fails(100.0));
    }
    rig.start().await;
    rig.until(210.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "paused", "{view}");
    let paused = view["next"]["at"].as_f64().unwrap() - T - 900.0;

    rig.until(paused + 903.0).await;
    let first = rig.started(3);
    let tried = rig.starts()[2].0;
    rig.until(tried + 60.0).await;
    rig.jump(30.0);
    rig.until(tried + 63.0).await;
    assert_eq!(rig.stops().len(), 1, "{:?}", rig.script.timed_calls());
    assert_ne!(rig.started(4), first);
    within(rig.starts()[3].0, tried + 60.0);
    let view = rig.view();
    assert_eq!(view["state"], "paused", "{view}");
    // The middle of the two panels' 1680 s from the new start on, 30° further.
    angle_is(&view, 75.0 + 10.0 * (tried + 61.0 + 840.0) / 3600.0);

    // That run fails: it was the pause's first try, so the second is next.
    rig.until(tried + 170.0).await;
    let view = rig.view();
    let next = view["next"]["at"].as_f64().unwrap() - T;
    assert!((next - (paused + 1800.0)).abs() <= 3.0, "{next}: {view}");

    rig.until(paused + 5600.0).await;
    rig.started(9);
    assert_eq!(rig.view()["ended"]["reason"], "failing", "{}", rig.view());
}

#[tokio::test(start_paused = true)]
async fn a_run_stopped_with_a_photo_fixes_the_grid_and_ends_a_row_of_failures() {
    let rig = Rig::new();
    rig.set(json!([pair(600, json!({}))]));
    rig.script.push(fails(100.0));
    rig.script.push(Scripted::Stacks { lead_s: 55.0 });
    rig.script.push(fails(100.0));
    rig.script.push(stacks());
    rig.start().await;
    rig.until(103.0).await;
    let started = rig.starts()[1].0;
    // The stop takes 10 s to save, and the first photo is stacked meanwhile.
    rig.script.set_save_delay(10.0);
    rig.until(started + 60.0).await;
    rig.jump(30.0);
    rig.until(started + 75.0).await;
    assert_eq!(rig.stops().len(), 1, "{:?}", rig.script.timed_calls());
    rig.started(3);
    let view = rig.view();
    assert_eq!(grid_of(&view)["fixed"], true, "{view}");
    angle_is(&view, 47.5);
    assert_eq!(view["items"][1]["runs"], 1, "{view}");
    assert_eq!(view["items"][1]["failures"], 0, "{view}");
    assert_eq!(view["items"][1]["stacked_subs"], 1, "{view}");

    rig.until(started + 180.0).await;
    let view = rig.view();
    assert_ne!(view["state"], "paused", "{view}");
    rig.started(4);
}

#[tokio::test(start_paused = true)]
async fn a_typed_step_or_grid_is_never_laid_anew() {
    for extra in [
        json!({"step_arcmin":19}),
        json!({"grid":{"angle_deg":47.3,"step_arcmin":[40,23]}}),
    ] {
        let rig = Rig::new();
        let set = rig.set(json!([pair(600, extra)]));
        rig.script.push(stacks());
        rig.until(3600.0).await;
        rig.start().await;
        rig.until(3660.0).await;
        rig.jump(30.0);
        rig.until(3800.0).await;
        assert_eq!(rig.stops(), Vec::<f64>::new(), "{set}");
        assert_eq!(rig.started(1), targets(&set)[0]);
        assert_eq!(rig.view()["mosaics"], set["mosaics"]);
    }
}

#[tokio::test(start_paused = true)]
async fn a_paused_plan_with_no_time_for_another_run_turns_track_off() {
    let rig = Rig::new();
    // 558 s are left at the first try, 498 s when it is broken off: under the 540.
    for panel in FIRST {
        rig.script.set_spans(panel, &[(T - 3600.0, T + 1660.0)]);
    }
    rig.set(json!([pair(600, json!({}))]));
    rig.script.push(fails(100.0));
    rig.script.push(fails(100.0));
    rig.script.push(stacks());
    rig.start().await;
    rig.until(1105.0).await;
    let tried = rig.starts()[2].0;
    rig.until(tried + 60.0).await;
    rig.jump(30.0);
    rig.until(tried + 63.0).await;
    rig.started(3);
    let calls = rig.script.calls();
    let stopped = calls.iter().position(|call| call == "stop_run").unwrap();
    assert_eq!(calls[stopped + 1..], ["track_off"], "{calls:?}");
    assert_eq!(rig.view()["state"], "paused", "{}", rig.view());
}

#[tokio::test(start_paused = true)]
async fn a_file_with_a_photo_and_a_grid_not_yet_fixed_is_read_as_fixed() {
    let scratch = Scratch::new("imaging-plan-laid-anew-unfixed-file");
    let file = scratch.0.join("imaging-plan.json");
    let rig = stacked_pair(&file).await;
    drop(rig);
    // As a checkpoint between the photo and the fixing of the grid would hold it.
    let mut record: Value = serde_json::from_slice(&std::fs::read(&file).unwrap()).unwrap();
    record["grids"][0]["grid"]["fixed"] = json!(false);
    record["current"]["stacked_subs"] = json!(1);
    std::fs::write(&file, record.to_string()).unwrap();

    still_fixed(&Rig::load(Some(&file), 300.0, -100_000.0).view());
}
