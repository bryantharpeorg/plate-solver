//! 101 US5: a mosaic gets its hours beside other targets. Times, shares and panel
//! angles are the spec's literals, which come from a calculation outside the
//! repository; the rest follow from the script's record of calls. Console time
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
const DAY: f64 = 86_400.0;
const NEVER_SETS: [(f64, f64); 1] = [(T - 10.0 * DAY, T + 10.0 * DAY)];

/// The plan rig by day and night (101 US4): a frame of 45.1′ × 30.0′ whose up lies
/// 45° + 10° × h east of north, nights from 8 h before `T` to `T` + 30,000 s,
/// targets that never set unless a test says so, runs that stack from 240 s
/// after their start, and the camera's angle measured 60 s after every start.
struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
    /// Degrees the frame's up has jumped by since.
    jumped: Arc<Mutex<f64>>,
}

/// The frame's up `h` hours after `T`, the same again every day.
fn turning(h: f64) -> f64 {
    45.0 + 10.0 * h
}

impl Rig {
    /// The rig at `seconds` after `T`, its plan kept in `file` when given.
    fn load(file: Option<&Path>, seconds: f64, up: fn(f64) -> f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T + seconds)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        script.set_frame([45.1, 30.0]);
        let jumped = Arc::new(Mutex::new(0.0));
        let by = jumped.clone();
        script.set_frame_up(move |time| {
            let h = ((time - T) / 3600.0 + 8.0).rem_euclid(24.0) - 8.0;
            Some(up(h) + *by.lock().unwrap())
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
            jumped,
        }
    }

    fn new() -> Self {
        Self::load(None, 0.0, turning)
    }

    /// The rig whose frame's up stays at 45°.
    fn still() -> Self {
        Self::load(None, 0.0, |_| 45.0)
    }

    /// Set the list, every target up at every time but for those in `spans`,
    /// whose seconds are after `T`. The list is set once its spans are known.
    fn set(&self, items: Value, spans: &[(&str, (f64, f64))]) -> Value {
        for target in ["M31", "M33", "M42", "M81"] {
            self.script.set_spans(target, &NEVER_SETS);
        }
        let list = self.plan.validate(&json!({ "items": items })).unwrap();
        for item in &list {
            self.script.set_spans(&item.target, &NEVER_SETS);
        }
        for &(target, (from, to)) in spans {
            self.script.set_spans(target, &[(T + from, T + to)]);
        }
        self.plan.set(list).unwrap();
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

    /// The starts are these targets, each within `by` seconds of its time.
    fn started(&self, wanted: &[(f64, &str)], by: f64) {
        let starts = self.starts();
        assert_eq!(
            starts.len(),
            wanted.len(),
            "{:?}",
            self.script.timed_calls()
        );
        for ((at, target), (time, name)) in starts.iter().zip(wanted) {
            near(*at, *time, by);
            assert_eq!(target, name, "{starts:?}");
        }
    }
}

fn near(actual: f64, wanted: f64, by: f64) {
    assert!(
        (actual - wanted).abs() <= by,
        "{actual} not within {by} of {wanted}"
    );
}

/// The M42 pair on a grid at `angle`, `seconds` a panel: the late pair at 75°.
fn pair(angle: f64, seconds: u32) -> Value {
    json!({"target":"M42","mosaic":{"columns":2,"rows":1,
        "grid":{"angle_deg":angle,"step_arcmin":[39.3,21.3]}},"duration_s":seconds})
}

fn alone(target: &str, seconds: u32) -> Value {
    json!({"target":target,"duration_s":seconds})
}

/// A run that stacks `stack_s` from 240 s after its start, then ends itself.
fn ends(stack_s: f64) -> Scripted {
    ended_by(stack_s, "duration")
}

fn ended_by(stack_s: f64, reason: &'static str) -> Scripted {
    Scripted::Ends {
        lead_s: 240.0,
        stack_s,
        reason,
        subs: (stack_s / 10.0) as u64,
        saved: true,
    }
}

/// A run that stacks from 240 s after its start until it is stopped.
fn stacks() -> Scripted {
    Scripted::Stacks { lead_s: 240.0 }
}

/// A run that stacks nothing and ends after 600 s.
fn cloud() -> Scripted {
    Scripted::Ends {
        lead_s: 600.0,
        stack_s: 0.0,
        reason: "subs_failing",
        subs: 0,
        saved: false,
    }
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

/// The view's expected runs are of these items, in this order, each with a start
/// within 15 s of its time and ending as `until` says.
fn expected_is(view: &Value, wanted: &[(usize, f64, &str)]) {
    let expected = view["expected"].as_array().unwrap();
    assert_eq!(expected.len(), wanted.len(), "{view}");
    for (run, &(item, start, until)) in expected.iter().zip(wanted) {
        assert_eq!(run["item"], item, "{view}");
        near(number(&run["start"]) - T, start, 15.0);
        assert_eq!(run["until"], until, "{view}");
    }
}

fn done(view: &Value) {
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "done", "{view}");
}

/// Item `at` has `seconds` stacked and no failure.
fn has(view: &Value, at: usize, seconds: f64) {
    let item = &view["items"][at];
    assert!(number(&item["stacked_s"]) >= seconds - 1.0, "{view}");
    assert_eq!(item["failures"], 0, "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_01_a_target_up_all_night_steps_aside_when_the_hours_begin() {
    let rig = Rig::new();
    let view = rig.set(json!([alone("M81", 14_400), pair(75.0, 1800)]), &[]);
    let names = targets(&view);
    rig.script.push(stacks());
    rig.script.push(ends(1800.0));
    rig.script.push(ends(1800.0));
    // What is left of 14,400 s after 7671 − 240 s of it.
    rig.script.push(ends(6969.0));
    rig.start().await;
    rig.until(120.0).await;
    expected_is(
        &rig.view(),
        &[
            (0, 0.0, "set"),
            (1, 7671.0, "share"),
            (2, 9711.0, "share"),
            (0, 11_751.0, "share"),
        ],
    );

    rig.until(7_700.0).await;
    assert_eq!(rig.stops().len(), 1, "{:?}", rig.script.timed_calls());
    near(rig.stops()[0], 7671.0, 15.0);
    let view = rig.view();
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    assert_eq!(view["items"][0]["runs"], 1, "{view}");
    assert_eq!(
        view["items"][0]["saved_runs"].as_array().unwrap().len(),
        1,
        "{view}"
    );

    rig.until(19_000.0).await;
    let order = [
        (0.0, names[0].as_str()),
        (7671.0, &names[1]),
        (9711.0, &names[2]),
        (11_751.0, &names[0]),
    ];
    rig.started(&order, 15.0);
    let view = rig.view();
    done(&view);
    has(&view, 0, 14_400.0 - 20.0);
    has(&view, 1, 1800.0);
    has(&view, 2, 1800.0);
    assert_eq!(rig.stops().len(), 1, "{:?}", rig.script.timed_calls());
}

#[tokio::test(start_paused = true)]
async fn scenario_02_a_failed_panel_waits_for_its_mosaics_other_panels_only() {
    let rig = Rig::new();
    let view = rig.set(json!([pair(50.7, 1200), alone("M81", 7200)]), &[]);
    let names = targets(&view);
    rig.script.push(cloud());
    rig.script.push(ends(1200.0));
    rig.script.push(ends(1200.0));
    rig.script.push(ends(7200.0));
    rig.start().await;
    rig.until(11_000.0).await;
    let order = [
        (0.0, names[0].as_str()),
        (600.0, &names[1]),
        (2040.0, &names[0]),
        (3480.0, &names[2]),
    ];
    rig.started(&order, 3.0);
    let view = rig.view();
    done(&view);
    assert_eq!(view["items"][0]["failures"], 1, "{view}");
    has(&view, 1, 1200.0);
    has(&view, 2, 7200.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_03_after_two_failed_panels_the_other_targets_go_first() {
    let rig = Rig::new();
    let view = rig.set(json!([pair(50.7, 1200), alone("M81", 7200)]), &[]);
    let names = targets(&view);
    rig.script.push(cloud());
    rig.script.push(cloud());
    rig.script.push(ends(7200.0));
    rig.start().await;
    rig.until(1_203.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "paused", "{view}");
    near(number(&view["next"]["at"]) - T, 2100.0, 3.0);

    rig.until(9_600.0).await;
    let order = [
        (0.0, names[0].as_str()),
        (600.0, &names[1]),
        (2100.0, &names[2]),
    ];
    rig.started(&order, 3.0);
    let view = rig.view();
    has(&view, 2, 7200.0);
    assert_eq!(view["items"][2]["runs"], 1, "{view}");
    assert_eq!(rig.stops(), Vec::<f64>::new());
}

// FR-015: that two of a mosaic's runs in a row failed is kept over a restart.
#[tokio::test(start_paused = true)]
async fn two_failed_panels_still_wait_for_the_other_targets_after_a_restart() {
    let scratch = Scratch::new("imaging-plan-order-failed");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::load(Some(&file), 0.0, turning);
    let view = rig.set(json!([pair(50.7, 1200), alone("M81", 7200)]), &[]);
    let names = targets(&view);
    rig.script.push(cloud());
    rig.script.push(cloud());
    rig.start().await;
    rig.until(1_300.0).await;
    drop(rig);

    let rig = Rig::load(Some(&file), 1_300.0, turning);
    for name in &names {
        rig.script.set_spans(name, &NEVER_SETS);
    }
    rig.script.push(ends(7200.0));
    rig.until(2_103.0).await;
    rig.started(&[(2100.0, &names[2])], 3.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_04_what_sinks_first_goes_first_when_the_hours_last_all_night() {
    let rig = Rig::still();
    let mosaic = json!({"target":"M42","mosaic":{"columns":4,"rows":1,
        "grid":{"angle_deg":45,"step_arcmin":[40.8,24.8]}},"duration_s":1200});
    let view = rig.set(
        json!([mosaic, alone("M31", 3600)]),
        &[("M31", (-DAY, 5000.0))],
    );
    let names = targets(&view);
    rig.script.push(ends(3600.0));
    for _ in 0..4 {
        rig.script.push(ends(1200.0));
    }
    rig.start().await;
    rig.until(120.0).await;
    expected_is(
        &rig.view(),
        &[
            (4, 0.0, "share"),
            (0, 3840.0, "share"),
            (1, 5280.0, "share"),
            (2, 6720.0, "share"),
            (3, 8160.0, "share"),
        ],
    );

    rig.until(9_650.0).await;
    let mut order = vec![(0.0, names[4].as_str())];
    order.extend((0..4).map(|at| (3840.0 + 1440.0 * at as f64, names[at].as_str())));
    rig.started(&order, 3.0);
    let view = rig.view();
    done(&view);
    has(&view, 4, 3600.0);
    for at in 0..4 {
        has(&view, at, 1200.0);
    }
    assert_eq!(view["items"][4]["runs"], 1, "{view}");
    assert_eq!(rig.stops(), Vec::<f64>::new());
}

#[tokio::test(start_paused = true)]
async fn scenario_05_hours_shown_by_the_first_angle_break_the_run_off_without_a_count() {
    let rig = Rig::new();
    let view = rig.set(json!([alone("M81", 14_400), pair(75.0, 1800)]), &[]);
    let names = targets(&view);
    rig.script.push(stacks());
    rig.script.push(ends(1800.0));
    rig.script.push(ends(1800.0));
    rig.script.push(ends(14_400.0));
    rig.start().await;
    rig.until(59.5).await;
    assert_eq!(rig.stops(), Vec::<f64>::new());
    rig.jump(25.0);

    rig.until(63.0).await;
    assert_eq!(rig.stops().len(), 1, "{:?}", rig.script.timed_calls());
    near(rig.stops()[0], 60.0, 3.0);
    let view = rig.view();
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    assert_eq!(view["items"][0]["runs"], 0, "{view}");

    rig.until(18_800.0).await;
    let order = [
        (0.0, names[0].as_str()),
        (60.0, &names[1]),
        (2100.0, &names[2]),
        (4140.0, &names[0]),
    ];
    rig.started(&order, 3.0);
    let view = rig.view();
    done(&view);
    has(&view, 0, 14_400.0);
    has(&view, 1, 1800.0);
    has(&view, 2, 1800.0);
    assert_eq!(view["items"][0]["runs"], 1, "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_06_the_panels_of_a_mosaic_end_together_and_go_by_number() {
    let names = targets(&Rig::new().set(json!([pair(50.7, 1200)]), &[]));
    // Panel 2 sinks first; then it is high enough only from T + 200 s as well.
    for from in [-DAY, 200.0] {
        let rig = Rig::new();
        rig.set(
            json!([pair(50.7, 1200)]),
            &[(&names[0], (-DAY, 4000.0)), (&names[1], (from, 3800.0))],
        );
        rig.script.push(ends(1200.0));
        rig.script.push(ends(1200.0));
        rig.start().await;
        rig.until(2_900.0).await;
        rig.started(&[(0.0, &names[0]), (1440.0, &names[1])], 3.0);
        let view = rig.view();
        done(&view);
        has(&view, 0, 1200.0);
        has(&view, 1, 1200.0);
        assert_eq!(rig.stops(), Vec::<f64>::new(), "from {from}");
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_07_the_run_stops_for_whatever_the_order_takes_then() {
    let rig = Rig::new();
    let view = rig.set(
        json!([alone("M81", 14_400), alone("M33", 1800), pair(75.0, 1800)]),
        &[("M33", (3000.0, 12_000.0))],
    );
    let names = targets(&view);
    rig.script.push(stacks());
    for _ in 0..3 {
        rig.script.push(ends(1800.0));
    }
    rig.script.push(ends(6969.0));
    rig.start().await;
    rig.until(21_100.0).await;
    assert_eq!(rig.stops().len(), 1, "{:?}", rig.script.timed_calls());
    near(rig.stops()[0], 7671.0, 15.0);
    let order = [
        (0.0, names[0].as_str()),
        (7671.0, &names[1]),
        (9711.0, &names[2]),
        (11_751.0, &names[3]),
        (13_791.0, &names[0]),
    ];
    rig.started(&order, 15.0);
    let view = rig.view();
    done(&view);
    for (at, seconds) in [14_380.0, 1800.0, 1800.0, 1800.0].into_iter().enumerate() {
        has(&view, at, seconds);
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_08_a_mosaic_that_only_comes_later_does_not_lengthen_the_hours() {
    let rig = Rig::new();
    let m31 = json!({"target":"M31","mosaic":{"columns":2,"rows":1},"duration_s":1800});
    let view = rig.set(json!([pair(75.0, 1800), m31]), &[]);
    assert_eq!(view["mosaics"][1]["grid"]["angle_deg"], 50.7, "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_09_what_sinks_before_the_mosaic_goes_on_until_it_is_too_low() {
    let rig = Rig::new();
    let view = rig.set(
        json!([alone("M31", 10_800), pair(75.0, 1800)]),
        &[("M31", (-DAY, 8200.0))],
    );
    let names = targets(&view);
    // M31 stacks from 240 s after its start until it is too low at T + 8200 s.
    rig.script.push(ended_by(7960.0, "too_low"));
    rig.script.push(ends(1800.0));
    rig.script.push(ends(1800.0));
    rig.start().await;
    rig.until(12_400.0).await;
    assert_eq!(rig.stops(), Vec::<f64>::new());
    let order = [
        (0.0, names[0].as_str()),
        (8200.0, &names[1]),
        (10_240.0, &names[2]),
    ];
    rig.started(&order, 3.0);
    let view = rig.view();
    done(&view);
    has(&view, 1, 1800.0);
    has(&view, 2, 1800.0);
}
