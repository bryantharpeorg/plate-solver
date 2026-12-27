//! 101 US7: every night takes every panel. Times, shares, angles and steps of the
//! scenarios are the spec's literals, which come from a calculation outside the
//! repository; the rest follow from the script's record of calls. Console time
//! follows paused tokio time.

use std::{path::Path, sync::Arc, time::Duration};

use finder::{
    imaging::{
        plan::{
            rule::{self, Item, Next, Panel, Share},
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
const DAY: f64 = 86_400.0;
const NEVER_SETS: [(f64, f64); 1] = [(T - 10.0 * DAY, T + 10.0 * DAY)];
const HAD: &str = "every target has had its time for this night: carry the list on another night";
const DONE: &str = "every target has had its share: plan the list again";

/// The plan rig by day and night (101 US4): a frame of 45.1′ × 30.0′ whose up lies
/// 45° + 10° × h east of north, nights from 8 h before `T` to `T` + 30,000 s,
/// targets that never set unless a test says so, runs that stack from 240 s
/// after their start, and the camera's angle measured 60 s after every start.
struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
}

impl Rig {
    /// The rig at `seconds` after `T`, its plan kept in `file` when given.
    fn load(file: Option<&Path>, seconds: f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T + seconds)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        script.set_frame([45.1, 30.0]);
        script.set_frame_up(|time| {
            let h = ((time - T) / 3600.0 + 8.0).rem_euclid(24.0) - 8.0;
            Some(45.0 + 10.0 * h)
        });
        script.set_nights(
            &[-1.0, 0.0, 1.0, 2.0].map(|day| (T - 28_800.0 + day * DAY, T + 30_000.0 + day * DAY)),
        );
        script.set_turn_measured(Some(60.0));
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

    fn new() -> Self {
        Self::load(None, 0.0)
    }

    /// Set the list, every target up at every time.
    fn set(&self, items: Value) -> Value {
        for target in ["M31", "M42", "M81"] {
            self.script.set_spans(target, &NEVER_SETS);
        }
        let list = self.plan.validate(&json!({ "items": items })).unwrap();
        self.plan.set(list).unwrap();
        let view = self.view();
        self.never_set(&targets(&view));
        view
    }

    fn never_set(&self, targets: &[String]) {
        for target in targets {
            self.script.set_spans(target, &NEVER_SETS);
        }
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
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

    /// Both ways of asking to carry on are refused with `words`.
    async fn refuses_to_carry_on(&self, words: &str) {
        assert_eq!(self.plan.carry_on_refusal().unwrap().message, words);
        let refusal = self.plan.carry_on(By::Page).await.unwrap_err();
        assert_eq!(refusal.message, words);
    }

    /// Both ways of asking to start are refused with `words`.
    async fn refuses_to_start(&self, words: &str) {
        assert_eq!(self.plan.start_refusal().unwrap().message, words);
        let refusal = self.plan.start(By::Page).await.unwrap_err();
        assert_eq!(refusal.message, words);
    }

    /// Stop the plan's own way, so that the run under way ends at `at`.
    async fn stop_at(&self, at: f64) {
        self.until(at - 0.5).await;
        self.plan.stop(true);
        self.until(at + 5.0).await;
        assert_eq!(self.view()["state"], "ended", "{}", self.view());
    }

    /// Each start from `from` seconds after `T` on: its time, its target and
    /// the seconds it was asked for.
    fn starts(&self, from: f64) -> Vec<(f64, String, f64)> {
        self.script
            .timed_calls()
            .into_iter()
            .filter_map(|(at, call)| {
                let (target, rest) = call.strip_prefix("start ")?.split_once(" duration_s=")?;
                let seconds = rest.split(' ').next()?.parse().ok()?;
                (at - T >= from - 0.5).then(|| (at - T, target.to_string(), seconds))
            })
            .collect()
    }

    /// The starts from `from` on are these, each within 3 s of its time and
    /// asking for its seconds to 1 s.
    fn started(&self, from: f64, wanted: &[(f64, &str, f64)]) {
        let starts = self.starts(from);
        assert_eq!(starts.len(), wanted.len(), "{starts:?}");
        for ((at, target, seconds), (time, name, asked)) in starts.iter().zip(wanted) {
            near(*at, *time, 3.0);
            assert_eq!(target, name, "{starts:?}");
            near(*seconds, *asked, 1.0);
        }
    }
}

fn near(actual: f64, wanted: f64, by: f64) {
    assert!(
        (actual - wanted).abs() <= by,
        "{actual} not within {by} of {wanted}"
    );
}

fn number(value: &Value) -> f64 {
    value.as_f64().unwrap_or_else(|| panic!("no number"))
}

fn targets(view: &Value) -> Vec<String> {
    view["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|item| item["target"].as_str().unwrap().to_string())
        .collect()
}

fn done(view: &Value) {
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "done", "{view}");
}

/// The item at `at` has `stacked` seconds, `had` nights and `left` seconds, and
/// is `done` or not.
fn is(view: &Value, at: usize, stacked: f64, had: f64, left: f64, done: bool) {
    let item = &view["items"][at];
    near(number(&item["stacked_s"]), stacked, 1.0);
    near(number(&item["nights_had"]), had, 0.005);
    near(number(&item["left_s"]), left, 1.0);
    assert_eq!(item["done"], done, "{view}");
}

/// The item at `at` has nothing at all.
fn has_nothing(view: &Value, at: usize) {
    let item = &view["items"][at];
    assert_eq!(item["stacked_s"], 0.0, "{view}");
    assert_eq!(item["runs"], 0, "{view}");
    for key in ["saved_runs", "nights_had", "left_s", "left_subs"] {
        assert!(item.get(key).is_none(), "{key}: {view}");
    }
}

/// A run that stacks `stack_s` from 240 s after its start, then ends itself.
fn ends(stack_s: f64) -> Scripted {
    Scripted::Ends {
        lead_s: 240.0,
        stack_s,
        reason: "duration",
        subs: (stack_s / 10.0) as u64,
        saved: true,
    }
}

/// A run that stacks from 240 s after its start until it is stopped.
fn stacks() -> Scripted {
    Scripted::Stacks { lead_s: 240.0 }
}

/// The M42 pair with `nights` in its mosaic and `seconds` a panel.
fn pair_for(nights: u32, seconds: u32) -> Value {
    json!({"target":"M42","mosaic":{"columns":2,"rows":1,"nights":nights},"duration_s":seconds})
}

/// The pair for two nights, set at `T`.
fn two_nights(rig: &Rig) -> Vec<String> {
    let view = rig.set(json!([pair_for(2, 1800)]));
    assert_eq!(view["items"][0]["short"], false, "{view}");
    assert_eq!(view["items"][1]["short"], false, "{view}");
    targets(&view)
}

/// Start the list on a rig and give both its panels their first night.
async fn first_night(rig: &Rig) {
    rig.script.push(ends(1800.0));
    rig.script.push(ends(1800.0));
    rig.start().await;
    rig.until(4_100.0).await;
    done(&rig.view());
}

/// The pair for two nights with both of them had, and its targets.
async fn both_nights() -> (Rig, Vec<String>) {
    let rig = Rig::new();
    let names = two_nights(&rig);
    first_night(&rig).await;
    rig.until(DAY).await;
    rig.script.push(ends(1800.0));
    rig.script.push(ends(1800.0));
    rig.carry_on().await;
    rig.until(DAY + 4_100.0).await;
    done(&rig.view());
    (rig, names)
}

#[tokio::test(start_paused = true)]
async fn scenario_01_both_panels_get_their_first_night() {
    let rig = Rig::new();
    let names = two_nights(&rig);
    first_night(&rig).await;
    rig.started(
        0.0,
        &[(0.0, &names[0], 1800.0), (2040.0, &names[1], 1800.0)],
    );
    let view = rig.view();
    near(number(&view["ended"]["at"]) - T, 4080.0, 3.0);
    let alerts = view["alerts"].as_array().unwrap();
    assert_eq!(alerts.len(), 1, "{view}");
    assert_eq!(alerts[0]["kind"], "plan_ended", "{view}");
    for at in 0..2 {
        is(&view, at, 1800.0, 1.0, 0.0, false);
        assert_eq!(view["items"][at]["short"], false, "{view}");
    }
    let window = &view["mosaics"][0]["window"];
    near(number(&window[0]) - T, 85_326.0, 15.0);
    near(number(&window[1]) - T, 91_577.0, 15.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_02_the_second_night_takes_both_panels_again() {
    let rig = Rig::new();
    let names = two_nights(&rig);
    first_night(&rig).await;
    rig.until(5_000.0).await;
    // Also with the parts busy: what is said of the list comes first.
    rig.script.set_busy(Some("a capture is running"));
    rig.refuses_to_carry_on(HAD).await;
    rig.script.set_busy(None);

    rig.until(40_000.0).await;
    let view = rig.view();
    for at in 0..2 {
        is(&view, at, 1800.0, 1.0, 1800.0, false);
    }

    rig.until(DAY).await;
    rig.script.push(ends(1800.0));
    rig.script.push(ends(1800.0));
    rig.carry_on().await;
    rig.until(DAY + 4_100.0).await;
    let again = [
        (DAY, names[0].as_str(), 1800.0),
        (DAY + 2040.0, &names[1], 1800.0),
    ];
    rig.started(DAY, &again);
    let view = rig.view();
    done(&view);
    assert_eq!(targets(&view), names, "{view}");
    for at in 0..2 {
        is(&view, at, 3600.0, 2.0, 0.0, true);
        assert_eq!(view["items"][at]["panel"]["number"], at + 1, "{view}");
    }
    rig.refuses_to_carry_on(DONE).await;
}

#[tokio::test(start_paused = true)]
async fn scenario_03_stopped_and_carried_on_the_same_night_goes_on_with_it() {
    let scratch = Scratch::new("imaging-plan-nights-same");
    for file in [None, Some(scratch.0.join("imaging-plan.json"))] {
        let mut rig = Rig::load(file.as_deref(), 0.0);
        let names = two_nights(&rig);
        rig.script.push(ends(1800.0));
        rig.script.push(stacks());
        rig.start().await;
        rig.stop_at(3000.0).await;
        if let Some(file) = &file {
            drop(rig);
            rig = Rig::load(Some(file), 3120.0);
            rig.never_set(&names);
        }
        rig.until(3120.0).await;
        rig.script.push(ends(1080.0));
        rig.carry_on().await;
        rig.until(4_500.0).await;
        rig.started(3120.0, &[(3120.0, &names[1], 1080.0)]);
        let view = rig.view();
        done(&view);
        for at in 0..2 {
            is(&view, at, 1800.0, 1.0, 0.0, false);
        }
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_04_the_panel_with_the_fewest_nights_goes_first() {
    let rig = Rig::new();
    let names = two_nights(&rig);
    rig.script.push(ends(1800.0));
    rig.script.push(stacks());
    rig.start().await;
    rig.stop_at(2100.0).await;
    // On the second night both sink for a while, panel 1 the sooner.
    for (name, sinks) in names.iter().zip([91_000.0, 91_200.0]) {
        let spans = [(T - DAY, T + sinks), (T + 144_000.0, T + 10.0 * DAY)];
        rig.script.set_spans(name, &spans);
    }

    rig.until(DAY).await;
    rig.script.push(ends(1800.0));
    rig.script.push(ends(1800.0));
    rig.carry_on().await;
    rig.until(DAY + 4_100.0).await;
    let order = [
        (DAY, names[1].as_str(), 1800.0),
        (DAY + 2040.0, &names[0], 1800.0),
    ];
    rig.started(DAY, &order);
    let view = rig.view();
    is(&view, 0, 3600.0, 2.0, 0.0, true);
    is(&view, 1, 1800.0, 1.0, 0.0, false);

    rig.until(2.0 * DAY).await;
    rig.script.push(ends(1800.0));
    rig.carry_on().await;
    rig.until(2.0 * DAY + 2_100.0).await;
    rig.started(2.0 * DAY, &[(2.0 * DAY, &names[1], 1800.0)]);
    let view = rig.view();
    done(&view);
    is(&view, 1, 3600.0, 2.0, 0.0, true);
}

#[tokio::test(start_paused = true)]
async fn scenario_05_a_night_that_counts_is_not_made_up_for() {
    let rig = Rig::new();
    let names = two_nights(&rig);
    rig.script.push(ends(1800.0));
    rig.script.push(stacks());
    rig.start().await;
    rig.stop_at(3880.0).await;
    is(&rig.view(), 1, 1600.0, 1.0, 0.0, false);

    rig.until(DAY).await;
    rig.script.push(ends(1800.0));
    rig.script.push(stacks());
    rig.carry_on().await;
    rig.stop_at(DAY + 3880.0).await;
    let order = [
        (DAY, names[0].as_str(), 1800.0),
        (DAY + 2040.0, &names[1], 1800.0),
    ];
    rig.started(DAY, &order);
    let view = rig.view();
    is(&view, 0, 3600.0, 2.0, 0.0, true);
    is(&view, 1, 3200.0, 2.0, 0.0, true);
    rig.refuses_to_carry_on(DONE).await;
}

#[tokio::test(start_paused = true)]
async fn scenario_06_set_again_beside_another_target_the_pair_keeps_what_it_has() {
    let rig = Rig::new();
    let names = two_nights(&rig);
    first_night(&rig).await;
    let ended = rig.view();
    let request = ended["mosaics"][0]["request"].clone();
    let view = rig.set(json!([{"target":"M81","duration_s":3600}, request]));
    assert_eq!(view["state"], "ready", "{view}");
    assert_eq!(targets(&view)[1..], names, "{view}");
    has_nothing(&view, 0);
    for at in 0..2 {
        is(&view, at + 1, 1800.0, 1.0, 0.0, false);
        let kept = &view["items"][at + 1];
        assert_eq!(kept["saved_runs"], ended["items"][at]["saved_runs"]);
        assert_eq!(kept["saved_runs"].as_array().unwrap().len(), 1, "{view}");
        assert_eq!(kept["runs"], 1, "{view}");
    }
    rig.refuses_to_carry_on("there is no ended imaging plan to carry on")
        .await;

    rig.until(DAY).await;
    rig.script.push(ends(1800.0));
    rig.script.push(ends(1800.0));
    rig.script.push(ends(3600.0));
    rig.start().await;
    rig.until(DAY + 8_000.0).await;
    let order = [
        (DAY, names[0].as_str(), 1800.0),
        (DAY + 2040.0, &names[1], 1800.0),
        (DAY + 4080.0, "M81", 3600.0),
    ];
    rig.started(DAY, &order);
    let view = rig.view();
    done(&view);
    for at in 1..3 {
        is(&view, at, 3600.0, 2.0, 0.0, true);
        assert_eq!(
            view["items"][at]["saved_runs"].as_array().unwrap().len(),
            2,
            "{view}"
        );
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_07_more_nights_or_another_time_keep_the_nights_had() {
    // The night both were had in is over at T + 116,400 s. Within it, what is
    // left of this night is nothing; after it, `left_s` is the next night's.
    let next_night = DAY + 43_600.0;
    let same = |nights: u32, seconds: u32| async move {
        let (rig, names) = both_nights().await;
        let mut request = rig.view()["mosaics"][0]["request"].clone();
        request["mosaic"]["nights"] = json!(nights);
        request["duration_s"] = json!(seconds);
        let view = rig.set(json!([request]));
        assert_eq!(targets(&view), names, "{view}");
        rig
    };

    let rig = same(3, 1800).await;
    for at in 0..2 {
        is(&rig.view(), at, 3600.0, 2.0, 0.0, false);
    }
    rig.refuses_to_start(HAD).await;
    rig.until(next_night).await;
    for at in 0..2 {
        is(&rig.view(), at, 3600.0, 2.0, 1800.0, false);
    }

    let rig = same(2, 1800).await;
    rig.refuses_to_start(DONE).await;
    rig.until(next_night).await;
    rig.refuses_to_start(DONE).await;

    let rig = same(3, 3600).await;
    rig.refuses_to_start(HAD).await;
    rig.until(next_night).await;
    for at in 0..2 {
        is(&rig.view(), at, 3600.0, 2.0, 3600.0, false);
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_07_on_other_ground_or_after_a_start_from_zero_nothing_is_kept() {
    for (key, value) in [
        ("angle", json!(1.0)),
        ("step", json!(0.1)),
        ("columns", json!(3)),
        ("target", json!("M31")),
    ] {
        let (rig, _) = both_nights().await;
        let mut request = rig.view()["mosaics"][0]["request"].clone();
        let grid = &mut request["mosaic"]["grid"];
        match key {
            "angle" => grid["angle_deg"] = json!(number(&grid["angle_deg"]) + number(&value)),
            "step" => {
                grid["step_arcmin"][0] = json!(number(&grid["step_arcmin"][0]) + number(&value));
            }
            "columns" => request["mosaic"]["columns"] = value,
            _ => request["target"] = value,
        }
        request["mosaic"]["nights"] = json!(3);
        let view = rig.set(json!([request]));
        for at in 0..view["items"].as_array().unwrap().len() {
            has_nothing(&view, at);
        }
    }

    let (rig, _) = both_nights().await;
    let request = rig.view()["mosaics"][0]["request"].clone();
    rig.script.push(stacks());
    rig.start().await;
    has_nothing(&rig.view(), 1);
    assert_eq!(rig.view()["items"][0]["stacked_s"], 0.0);
    rig.stop_at(rig.now() + 30.0).await;
    let view = rig.set(json!([request]));
    has_nothing(&view, 0);
    has_nothing(&view, 1);
}

/// A run that stacks `subs` photos of the script's 10 s each.
fn photographs(subs: u64) -> Scripted {
    ends(subs as f64 * 10.0)
}

#[tokio::test(start_paused = true)]
async fn scenario_08_a_count_of_photos_is_counted_in_nights_too() {
    let rig = Rig::new();
    let view = rig.set(json!([{"target":"M42",
        "mosaic":{"columns":2,"rows":1,"nights":2},"subs":10}]));
    let names = targets(&view);
    rig.script.push(photographs(10));
    rig.script.push(photographs(10));
    rig.start().await;
    rig.until(800.0).await;
    let view = rig.view();
    done(&view);
    let photos = |view: &Value, left: u64| {
        for item in view["items"].as_array().unwrap() {
            assert_eq!(item["stacked_subs"], 10, "{view}");
            assert_eq!(item["left_subs"], left, "{view}");
            assert_eq!(item["nights_had"], 1.0, "{view}");
            assert!(item.get("left_s").is_none(), "{view}");
        }
    };
    photos(&view, 0);
    rig.until(40_000.0).await;
    photos(&rig.view(), 10);
    assert_eq!(targets(&rig.view()), names);
}

#[tokio::test(start_paused = true)]
async fn scenario_08_a_half_panel_of_one_night_gets_half_and_shows_nothing_before() {
    let rig = Rig::new();
    let view = rig.set(json!([{"target":"M42",
        "mosaic":{"columns":2,"rows":1,"half":[2]},"duration_s":600}]));
    let names = targets(&view);
    let unshown = |view: &Value, at: usize| {
        for key in ["left_s", "left_subs", "nights_had"] {
            assert!(view["items"][at].get(key).is_none(), "{key}: {view}");
        }
    };
    unshown(&view, 0);
    unshown(&view, 1);
    rig.script.push(ends(600.0));
    rig.script.push(ends(300.0));
    rig.start().await;
    rig.until(200.0).await;
    unshown(&rig.view(), 0);
    rig.until(900.0).await;
    unshown(&rig.view(), 1);
    rig.until(1_500.0).await;
    rig.started(0.0, &[(0.0, &names[0], 600.0), (840.0, &names[1], 300.0)]);
    let view = rig.view();
    done(&view);
    is(&view, 0, 600.0, 1.0, 0.0, true);
    is(&view, 1, 300.0, 1.0, 0.0, true);
}

#[tokio::test(start_paused = true)]
async fn scenario_09_a_panel_is_not_broken_off_for_its_own_mosaic() {
    let rig = Rig::new();
    let grid_pair = |target: &str, angle: f64| {
        json!({"target":target,"mosaic":{"columns":2,"rows":1,
            "grid":{"angle_deg":angle,"step_arcmin":[39.3,21.3]}},"duration_s":900})
    };
    let view = rig.set(json!([grid_pair("M42", 50.7), grid_pair("M31", 55.6)]));
    near(number(&view["mosaics"][1]["window"][0]) - T, 742.0, 15.0);
    let names = targets(&view);
    for _ in 0..4 {
        rig.script.push(ends(900.0));
    }
    rig.start().await;
    rig.until(4_700.0).await;
    let starts = rig.starts(0.0);
    assert_eq!(starts.len(), 4, "{starts:?}");
    assert_eq!(starts[0].1, names[0], "{starts:?}");
    near(starts[1].0, 1140.0, 3.0);
    assert!(!rig.script.calls().contains(&"stop_run".to_string()));
    let view = rig.view();
    done(&view);
    for item in view["items"].as_array().unwrap() {
        near(number(&item["stacked_s"]), 900.0, 1.0);
        assert_eq!(item["runs"], 1, "{view}");
        assert_eq!(item["done"], true, "{view}");
    }
}

// FR-020: a night cut short brings its part, the panel with the fewest nights
// goes first, and what is left of the last night is that part of one. The nights
// are kept over a restart.
#[tokio::test(start_paused = true)]
async fn a_night_cut_short_leaves_its_part_for_one_more() {
    let scratch = Scratch::new("imaging-plan-nights-part");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::load(Some(&file), 0.0);
    let names = two_nights(&rig);
    rig.script.push(ends(1800.0));
    rig.script.push(stacks());
    rig.start().await;
    // Panel 2 has 900 s of its 1800: half a night.
    rig.stop_at(3180.0).await;
    drop(rig);

    let rig = Rig::load(Some(&file), DAY);
    rig.never_set(&names);
    is(&rig.view(), 1, 900.0, 0.5, 1800.0, false);
    rig.script.push(ends(1800.0));
    rig.script.push(ends(1800.0));
    rig.carry_on().await;
    rig.until(DAY + 4_100.0).await;
    let order = [
        (DAY, names[1].as_str(), 1800.0),
        (DAY + 2040.0, &names[0], 1800.0),
    ];
    rig.started(DAY, &order);
    let view = rig.view();
    is(&view, 0, 3600.0, 2.0, 0.0, true);
    is(&view, 1, 2700.0, 1.5, 0.0, false);

    rig.until(2.0 * DAY).await;
    is(&rig.view(), 1, 2700.0, 1.5, 900.0, false);
    rig.script.push(ends(900.0));
    rig.carry_on().await;
    rig.until(2.0 * DAY + 1_200.0).await;
    rig.started(2.0 * DAY, &[(2.0 * DAY, &names[1], 900.0)]);
    let view = rig.view();
    done(&view);
    is(&view, 1, 3600.0, 2.0, 0.0, true);
}

// FR-020 and FR-022: a typed step of more than one night is counted in nights,
// and a list with a typed step begins with nothing.
#[tokio::test(start_paused = true)]
async fn a_typed_step_counts_its_nights_and_is_not_kept() {
    let rig = Rig::new();
    let typed = json!({"target":"M42",
        "mosaic":{"columns":2,"rows":1,"step_arcmin":19,"nights":2},"duration_s":1800});
    let view = rig.set(json!([typed]));
    let names = targets(&view);
    first_night(&rig).await;
    is(&rig.view(), 0, 1800.0, 1.0, 0.0, false);
    rig.refuses_to_carry_on(HAD).await;
    rig.until(DAY).await;
    rig.script.push(ends(1800.0));
    rig.script.push(ends(1800.0));
    rig.carry_on().await;
    rig.until(DAY + 4_100.0).await;
    let order = [
        (DAY, names[0].as_str(), 1800.0),
        (DAY + 2040.0, &names[1], 1800.0),
    ];
    rig.started(DAY, &order);
    done(&rig.view());

    let view = rig.set(json!([typed]));
    has_nothing(&view, 0);
    has_nothing(&view, 1);
}

// The owner's ruling on FR-020 (2026-12-27): carried on in the same night, a
// begun panel is finished first, in a mosaic of several nights too. On a later
// night the parts of the nights before count, and that night's still do not.
#[tokio::test(start_paused = true)]
async fn a_begun_panel_is_finished_first_in_the_same_night() {
    let rig = Rig::new();
    let names = two_nights(&rig);
    rig.script.push(stacks());
    rig.start().await;
    // Panel 1 has 600 s of its 1800, panel 2 nothing.
    rig.stop_at(840.0).await;
    rig.until(960.0).await;
    rig.script.push(stacks());
    rig.carry_on().await;
    // And 900 s, half a night, when it is stopped again.
    rig.stop_at(1500.0).await;
    rig.started(960.0, &[(960.0, &names[0], 1200.0)]);
    is(&rig.view(), 0, 900.0, 0.5, 900.0, false);

    // The next night panel 2, which has had none, goes first. With 1200 s it
    // has more than panel 1, and still goes on before it in that night.
    rig.until(DAY).await;
    rig.script.push(stacks());
    rig.carry_on().await;
    rig.stop_at(DAY + 1_440.0).await;
    rig.started(DAY, &[(DAY, &names[1], 1800.0)]);
    rig.until(DAY + 1_560.0).await;
    rig.script.push(ends(600.0));
    rig.script.push(ends(1800.0));
    rig.carry_on().await;
    rig.until(DAY + 4_600.0).await;
    let order = [
        (DAY + 1_560.0, names[1].as_str(), 600.0),
        (DAY + 2_400.0, &names[0], 1800.0),
    ];
    rig.started(DAY + 1_560.0, &order);
    let view = rig.view();
    done(&view);
    is(&view, 0, 2700.0, 1.5, 0.0, false);
    is(&view, 1, 1800.0, 1.0, 0.0, false);
}

// The owner's ruling on FR-020, by numbers worked out by hand: of a mosaic's
// panels the one with the fewest nights before this one goes first, equal ones
// by number, also as the expected night goes on.
#[test]
fn the_order_goes_by_the_nights_had_before_this_one() {
    let item = |stacked_s: f64, spans: &[(f64, f64)]| Item {
        share: Share::Time(1000.0),
        keep_subs: true,
        spans: spans.to_vec(),
        stacked_s,
        stacked_subs: 0,
        last_start: None,
        failed_at: None,
    };
    let panel = |nights: f64| {
        Some(Panel {
            mosaic: 0,
            hours: true,
            retries: true,
            nights,
        })
    };
    let night = [(0.0, 20_000.0)];
    let first = |items: &[Item], panels: &[Option<Panel>]| match rule::next_among(
        items, panels, 0.0, 30_000.0, 10.0,
    ) {
        Next::Start(start) => start.item,
        other => panic!("{other:?}"),
    };
    let items = [item(0.0, &night), item(0.0, &night), item(0.0, &night)];
    assert_eq!(first(&items, &[panel(1.0), panel(0.0), panel(0.0)]), 1);
    assert_eq!(first(&items, &[panel(1.0), panel(1.0), panel(1.0)]), 0);
    // What this night brought does not count: the begun panel 1 goes on, and
    // panel 2, with fewer nights before this one, keeps its place with 0.6 of
    // this night.
    let items = [item(600.0, &night), item(200.0, &night)];
    assert_eq!(first(&items, &[panel(0.0), panel(0.0)]), 0);
    let items = [item(0.0, &night), item(600.0, &night)];
    assert_eq!(first(&items, &[panel(0.3), panel(0.0)]), 1);

    // Panel 1's time ends at 700 s. It is up again later, and goes on before
    // panel 2, which has had nothing.
    let items = [
        item(0.0, &[(0.0, 700.0), (5000.0, 20_000.0)]),
        item(0.0, &[(0.0, 500.0), (5000.0, 20_000.0)]),
    ];
    let order: Vec<_> =
        rule::expected_among(&items, &[panel(0.0), panel(0.0)], 0.0, 30_000.0, 10.0)
            .runs
            .iter()
            .map(|run| (run.item, run.start))
            .collect();
    assert_eq!(order, [(0, 0.0), (0, 5000.0), (1, 5780.0)]);
}
