//! 101 US4: a panel is photographed only while the frame lies along it. Times,
//! angles, panel names and words are the spec's literals, which come from a
//! calculation outside the repository; the rest follow from the script's record of
//! calls. Console time follows paused tokio time.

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
const WAITING: &str = "Waiting for the camera's frame to lie along the panels of M42.";
const WAITS: &str = "The sky has turned the camera's frame out of the grid of M42. Carry the \
                     list on another night at about the same hours.";
const TURNED: &str = "The camera's frame lies along the panels of M42 at no hour of the next \
                      night: the camera has been turned since they were laid, or their season is \
                      over. Turn it back, or lay the mosaic anew.";

/// The plan rig by day and night: a frame of 45.1′ × 30.0′, nights from 8 h before
/// `T` to `T` + 30,000 s and at those hours of every day, targets that never set,
/// and the camera's angle measured 60 s after the start of every run.
struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
    /// Degrees the frame's up has jumped by since.
    jumped: Arc<Mutex<f64>>,
}

/// The frame's up `h` hours after `T`, the same again every day.
fn turning(h: f64) -> Option<f64> {
    Some(45.0 + 10.0 * h)
}

impl Rig {
    /// The rig at `seconds` after `T`, its plan kept in `file` when given.
    fn load(file: Option<&Path>, seconds: f64, up: fn(f64) -> Option<f64>) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T + seconds)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        script.set_frame([45.1, 30.0]);
        let jumped = Arc::new(Mutex::new(0.0));
        let by = jumped.clone();
        script.set_frame_up(move |time| {
            let h = ((time - T) / 3600.0 + 8.0).rem_euclid(24.0) - 8.0;
            up(h).map(|up| up + *by.lock().unwrap())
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
        Self::load(None, 0.0, |_| Some(45.0))
    }

    fn set(&self, items: Value) -> Value {
        let items = self.plan.validate(&json!({ "items": items })).unwrap();
        self.plan.set(items).unwrap();
        for target in targets(&self.view()) {
            self.script.set_spans(&target, &NEVER_SETS);
        }
        for target in ["M42", "M81"] {
            self.script.set_spans(target, &NEVER_SETS);
        }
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

    /// The run was stopped `count` times, the last within 3 s of `from`.
    fn stopped(&self, count: usize, from: f64) {
        let stops = self.stops();
        assert_eq!(stops.len(), count, "{:?}", self.script.timed_calls());
        let last = stops[count - 1];
        assert!(
            (from - 0.5..=from + 3.0).contains(&last),
            "{last}: not {from}"
        );
    }
}

fn near(actual: f64, wanted: f64, by: f64) {
    assert!(
        (actual - wanted).abs() <= by,
        "{actual} not within {by} of {wanted}"
    );
}

/// The M42 pair on its grid at `angle`, `seconds` a panel.
fn grid_pair(angle: f64, seconds: u32) -> Value {
    json!({"target":"M42","mosaic":{"columns":2,"rows":1,
        "grid":{"angle_deg":angle,"step_arcmin":[39.3,21.3]}},"duration_s":seconds})
}

/// An M42 mosaic of `columns` by 1 with `extra` put into its `mosaic`.
fn mosaic(columns: u32, seconds: u32, extra: Value) -> Value {
    let mut mosaic = json!({"columns":columns,"rows":1});
    for (key, value) in extra.as_object().unwrap() {
        mosaic[key] = value.clone();
    }
    json!({"target":"M42","mosaic":mosaic,"duration_s":seconds})
}

/// A run that stacks from `lead_s` after its start until it is stopped.
fn stacks(lead_s: f64) -> Scripted {
    Scripted::Stacks { lead_s }
}

/// A run that stacks `stack_s` from `lead_s` after its start, then ends itself.
fn ends(lead_s: f64, stack_s: f64) -> Scripted {
    ended_by(lead_s, stack_s, "duration")
}

fn ended_by(lead_s: f64, stack_s: f64, reason: &'static str) -> Scripted {
    Scripted::Ends {
        lead_s,
        stack_s,
        reason,
        subs: (stack_s / 10.0) as u64,
        saved: true,
    }
}

/// A run under cloud: nothing is stacked, and it ends after 600 s.
fn cloud() -> Scripted {
    Scripted::Ends {
        lead_s: 600.0,
        stack_s: 0.0,
        reason: "subs_failing",
        subs: 0,
        saved: false,
    }
}

fn targets(view: &Value) -> Vec<String> {
    view["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|item| item["target"].as_str().unwrap().to_string())
        .collect()
}

fn kinds(view: &Value) -> Vec<&str> {
    view["alerts"]
        .as_array()
        .unwrap()
        .iter()
        .map(|alert| alert["kind"].as_str().unwrap())
        .collect()
}

/// The plan has one alert of `kind`, with these words.
fn alerted_once(view: &Value, kind: &str, message: &str) {
    let alerts: Vec<_> = view["alerts"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|alert| alert["kind"] == kind)
        .collect();
    assert_eq!(alerts.len(), 1, "{view}");
    assert_eq!(alerts[0]["message"], message, "{view}");
}

fn number(value: &Value) -> f64 {
    value.as_f64().unwrap_or_else(|| panic!("no number"))
}

/// The view's window is these seconds after `T`, to 15 s.
fn window_is(view: &Value, from: f64, to: f64) {
    let window = &view["mosaics"][0]["window"];
    assert!(window.is_array(), "no window: {view}");
    near(number(&window[0]) - T, from, 15.0);
    near(number(&window[1]) - T, to, 15.0);
}

fn done(view: &Value) {
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "done", "{view}");
}

/// Every item has `seconds` stacked and no failure.
fn all_have(view: &Value, seconds: f64) {
    for item in view["items"].as_array().unwrap() {
        assert!(number(&item["stacked_s"]) >= seconds - 1.0, "{view}");
        assert_eq!(item["failures"], 0, "{view}");
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_01_and_02_a_panel_stops_when_its_cell_is_out_and_says_so_once() {
    let rig = Rig::new();
    let names = targets(&rig.set(json!([grid_pair(50.7, 3600)])));
    rig.script.push(ends(120.0, 3600.0));
    rig.script.push(stacks(120.0));
    rig.start().await;
    rig.until(3_725.0).await;
    rig.started(&[(0.0, &names[0]), (3720.0, &names[1])], 3.0);

    rig.until(5_250.0).await;
    assert_eq!(rig.stops().len(), 1, "{:?}", rig.script.timed_calls());
    near(rig.stops()[0], 5192.0, 15.0);
    let view = rig.view();
    let stacked = number(&view["items"][1]["stacked_s"]);
    assert!((1300.0..1400.0).contains(&stacked), "{view}");
    assert_eq!(view["items"][1]["runs"], 1, "{view}");
    assert_eq!(
        view["items"][1]["saved_runs"].as_array().unwrap().len(),
        1,
        "{view}"
    );
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    assert_eq!(view["items"][1]["failures"], 0, "{view}");
    done(&view);
    rig.started(&[(0.0, &names[0]), (3720.0, &names[1])], 3.0);
    window_is(&view, 85_326.0, 91_591.0);
    alerted_once(&view, "mosaic_waits", WAITS);
}

#[tokio::test(start_paused = true)]
async fn scenario_03_out_of_its_hours_one_run_measures_and_the_list_waits() {
    let rig = Rig::new();
    let names = targets(&rig.set(json!([grid_pair(75.0, 1800)])));
    assert_eq!(names[0], "M42 5.1' E 19' S");
    rig.script.push(stacks(240.0));
    rig.script.push(ends(240.0, 1800.0));
    rig.script.push(ends(240.0, 1800.0));
    rig.start().await;
    rig.until(1.0).await;
    rig.started(&[(0.0, &names[0])], 1.0);

    rig.until(63.0).await;
    rig.stopped(1, 60.0);
    let view = rig.view();
    assert_eq!(view["state"], "waiting", "{view}");
    near(number(&view["next"]["at"]) - T, 7671.0, 15.0);
    assert_eq!(view["message"], WAITING, "{view}");
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    assert_eq!(view["items"][0]["runs"], 0, "{view}");
    assert!(view["items"][0].get("saved_runs").is_none(), "{view}");
    let expected = view["expected"].as_array().unwrap();
    assert_eq!(expected.len(), 2, "{view}");
    assert_eq!(expected[0]["item"], 0, "{view}");
    assert_eq!(expected[1]["item"], 1, "{view}");
    near(number(&expected[0]["start"]) - T, 7671.0, 15.0);
    assert_eq!(expected[1]["start"], expected[0]["end"], "{view}");

    rig.until(11_790.0).await;
    let after = [
        (0.0, names[0].as_str()),
        (7671.0, &names[0]),
        (9711.0, &names[1]),
    ];
    rig.started(&after, 15.0);
    let view = rig.view();
    done(&view);
    all_have(&view, 1800.0);
    assert_eq!(kinds(&view), ["plan_ended"], "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_03_with_an_angle_never_known_both_panels_go_at_once() {
    let rig = Rig::load(None, 0.0, |_| None);
    let names = targets(&rig.set(json!([grid_pair(75.0, 1800)])));
    rig.script.push(ends(240.0, 1800.0));
    rig.script.push(ends(240.0, 1800.0));
    rig.start().await;
    rig.until(4_100.0).await;
    rig.started(&[(0.0, &names[0]), (2040.0, &names[1])], 3.0);
    let view = rig.view();
    done(&view);
    all_have(&view, 1800.0);
    assert!(view["mosaics"][0].get("window").is_none(), "{view}");
    assert_eq!(kinds(&view), ["plan_ended"], "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_04_under_cloud_it_looks_again_a_quarter_of_an_hour_on() {
    let rig = Rig::new();
    let names = targets(&rig.set(json!([grid_pair(75.0, 1800)])));
    rig.script.set_turn_measured(None);
    rig.script.push(cloud());
    rig.script.push(stacks(240.0));
    rig.script.push(ends(240.0, 1800.0));
    rig.script.push(ends(240.0, 1800.0));
    rig.start().await;
    rig.until(1.0).await;
    rig.script.set_turn_measured(Some(60.0));

    rig.until(700.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "waiting", "{view}");
    near(number(&view["next"]["at"]) - T, 1500.0, 3.0);
    assert_eq!(view["message"], WAITING, "{view}");
    assert_eq!(view["items"][0]["runs"], 0, "{view}");
    assert_eq!(view["items"][0]["failures"], 0, "{view}");

    rig.until(1_503.0).await;
    rig.started(&[(0.0, &names[0]), (1500.0, &names[0])], 3.0);
    rig.until(1_563.0).await;
    rig.stopped(1, 1560.0);

    rig.until(11_790.0).await;
    let after = [
        (0.0, names[0].as_str()),
        (1500.0, &names[0]),
        (7671.0, &names[0]),
        (9711.0, &names[1]),
    ];
    rig.started(&after, 15.0);
    let view = rig.view();
    done(&view);
    all_have(&view, 1800.0);
    // A pause would have left its alert.
    assert_eq!(kinds(&view), ["plan_ended"], "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_05_a_frame_that_does_not_turn_takes_the_panels_by_number() {
    let rig = Rig::still();
    let view = rig.set(json!([mosaic(4, 1200, json!({}))]));
    assert_eq!(
        view["mosaics"][0]["grid"],
        json!({"angle_deg":45,"step_arcmin":[40.8,24.8],"fixed":false,"turn_deg":0}),
        "{view}"
    );
    let names = targets(&view);
    for _ in 0..4 {
        rig.script.push(ends(240.0, 1200.0));
    }
    rig.start().await;
    rig.until(5_770.0).await;
    let order: Vec<_> = (0..4)
        .map(|at| (1440.0 * at as f64, names[at].as_str()))
        .collect();
    rig.started(&order, 3.0);
    let view = rig.view();
    done(&view);
    for (number, item) in view["items"].as_array().unwrap().iter().enumerate() {
        assert_eq!(item["panel"]["number"], number + 1, "{view}");
        assert_eq!(item["done"], true, "{view}");
    }
    assert_eq!(kinds(&view), ["plan_ended"], "{view}");
}

/// The 4 × 1 of the frame that does not turn, its up jumping by 30° in the middle
/// of the second run.
async fn turned() -> Rig {
    let rig = Rig::still();
    rig.set(json!([mosaic(4, 1200, json!({}))]));
    rig.script.push(ends(240.0, 1200.0));
    rig.script.push(stacks(240.0));
    rig.start().await;
    rig.until(2_000.0).await;
    rig.jump(30.0);
    rig.until(2_003.0).await;
    rig
}

#[tokio::test(start_paused = true)]
async fn scenario_06_a_turned_camera_stops_the_panel_and_starts_no_other() {
    let rig = turned().await;
    rig.stopped(1, 2000.0);
    rig.until(2_050.0).await;
    assert_eq!(rig.starts().len(), 2, "{:?}", rig.script.timed_calls());
    let view = rig.view();
    done(&view);
    assert_eq!(
        view["items"][1]["saved_runs"].as_array().unwrap().len(),
        1,
        "{view}"
    );
    alerted_once(&view, "camera_turned", TURNED);
    assert_eq!(kinds(&view), ["camera_turned", "plan_ended"], "{view}");
    assert!(view["mosaics"][0].get("window").is_none(), "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_07_carrying_on_looks_once_and_goes_on_when_turned_back() {
    let rig = turned().await;
    rig.until(2_100.0).await;
    rig.script.push(stacks(240.0));
    rig.carry_on().await;
    rig.until(2_163.0).await;
    rig.stopped(2, 2160.0);
    rig.until(2_200.0).await;
    assert_eq!(rig.starts().len(), 3, "{:?}", rig.script.timed_calls());
    near(rig.starts()[2].0, 2100.0, 3.0);
    let view = rig.view();
    done(&view);
    alerted_once(&view, "camera_turned", TURNED);

    rig.until(2_400.0).await;
    let left = 1200.0 - number(&view["items"][1]["stacked_s"]);
    rig.script.push(ends(240.0, left));
    rig.script.push(ends(240.0, 1200.0));
    rig.script.push(ends(240.0, 1200.0));
    rig.carry_on().await;
    rig.until(2_401.0).await;
    assert_eq!(rig.starts().len(), 4, "{:?}", rig.script.timed_calls());
    near(rig.starts()[3].0, 2400.0, 1.0);
    rig.until(2_430.0).await;
    rig.jump(-30.0);

    rig.until(6_450.0).await;
    let names = targets(&view);
    let order: Vec<_> = rig.starts()[3..].iter().map(|(_, t)| t.clone()).collect();
    assert_eq!(order, names[1..]);
    assert_eq!(rig.stops().len(), 2, "{:?}", rig.script.timed_calls());
    let view = rig.view();
    done(&view);
    all_have(&view, 1200.0);
    assert_eq!(kinds(&view), ["plan_ended"], "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_08_the_window_is_the_next_night_and_not_the_day() {
    let rig = Rig::new();
    rig.set(json!([grid_pair(155.0, 1800)]));
    rig.until(24_000.0).await;
    rig.script.push(stacks(240.0));
    rig.start().await;
    rig.until(24_063.0).await;
    rig.stopped(1, 24_060.0);
    rig.until(24_100.0).await;
    assert_eq!(rig.starts().len(), 1, "{:?}", rig.script.timed_calls());
    let view = rig.view();
    done(&view);
    alerted_once(&view, "mosaic_waits", WAITS);
    window_is(&view, 58_078.0, 64_323.0);
}

/// The pair of 1800 s a panel, panel 1 with these spans when given.
fn pair_of_a_half_hour(rig: &Rig, panel_1: Option<&[(f64, f64)]>) -> Vec<String> {
    let names = targets(&rig.set(json!([grid_pair(50.7, 1800)])));
    if let Some(spans) = panel_1 {
        rig.script.set_spans(&names[0], spans);
    }
    names
}

#[tokio::test(start_paused = true)]
async fn scenario_09_what_ended_too_low_is_not_started_again_that_night() {
    // Panel 1 is high enough until T + 1000 s by its spans, then by its run alone.
    let until_then = [(T - DAY, T + 1000.0)];
    for spans in [Some(&until_then[..]), None] {
        let rig = Rig::new();
        let names = pair_of_a_half_hour(&rig, spans);
        rig.script.push(ended_by(240.0, 760.0, "too_low"));
        rig.script.push(ends(240.0, 1800.0));
        rig.start().await;
        rig.until(3_060.0).await;
        rig.started(&[(0.0, &names[0]), (1000.0, &names[1])], 3.0);
        let view = rig.view();
        done(&view);
        assert!(number(&view["items"][1]["stacked_s"]) >= 1799.0, "{view}");
        assert_eq!(kinds(&view), ["plan_ended"], "{view}");
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_09_a_panel_high_enough_at_no_time_brings_no_alert() {
    let rig = Rig::new();
    let names = pair_of_a_half_hour(&rig, Some(&[]));
    rig.script.push(ends(240.0, 1800.0));
    rig.start().await;
    rig.until(2_060.0).await;
    rig.started(&[(0.0, &names[1])], 3.0);
    let view = rig.view();
    done(&view);
    assert_eq!(kinds(&view), ["plan_ended"], "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_10_a_typed_step_has_no_hours() {
    let rig = Rig::new();
    rig.set(json!([
        {"target":"M81","duration_s":600},
        mosaic(2, 3600, json!({"step_arcmin":19})),
    ]));
    rig.script.push(ends(240.0, 600.0));
    rig.script.push(ends(240.0, 3600.0));
    rig.script.push(ends(240.0, 3600.0));
    rig.start().await;
    rig.until(8_550.0).await;
    let order = [(0.0, "M81"), (840.0, "M42 9.5' E"), (4680.0, "M42 9.5' W")];
    rig.started(&order, 3.0);
    let view = rig.view();
    done(&view);
    assert_eq!(rig.stops(), Vec::<f64>::new());
    assert_eq!(kinds(&view), ["plan_ended"], "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_11_the_evenings_last_light_counts_in_the_night_the_list_is_in() {
    let rig = Rig::new();
    rig.script
        .set_nights(&[(T + 2400.0, T + 30_000.0), (T + 57_600.0, T + 116_400.0)]);
    rig.set(json!([mosaic(2, 600, json!({}))]));
    rig.script.push(ends(240.0, 600.0));
    rig.script.push(ends(240.0, 600.0));
    rig.start().await;
    rig.until(1_700.0).await;
    let starts = rig.starts();
    assert_eq!(starts.len(), 2, "{:?}", rig.script.timed_calls());
    near(starts[1].0, 840.0, 3.0);
    assert_ne!(starts[0].1, starts[1].1);
    let view = rig.view();
    done(&view);
    all_have(&view, 600.0);
    assert_eq!(kinds(&view), ["plan_ended"], "{view}");
}

#[tokio::test(start_paused = true)]
async fn a_list_that_is_set_shows_its_hours_before_it_is_started() {
    let rig = Rig::new();
    let view = rig.set(json!([grid_pair(75.0, 1800)]));
    assert_eq!(view["state"], "ready", "{view}");
    window_is(&view, 7671.0, 13_929.0);
    near(number(&view["expected"][0]["start"]) - T, 7671.0, 15.0);
    assert_eq!(view["alerts"], json!([]), "{view}");
}

#[tokio::test(start_paused = true)]
async fn what_ended_too_low_stays_closed_when_carried_on_the_same_night() {
    let rig = Rig::new();
    let names = pair_of_a_half_hour(&rig, None);
    rig.script.push(ended_by(240.0, 760.0, "too_low"));
    rig.script.push(stacks(240.0));
    rig.start().await;
    rig.until(1_100.0).await;
    rig.plan.stop(true);
    rig.until(1_200.0).await;
    rig.script.push(ends(240.0, 1800.0));
    rig.carry_on().await;
    rig.until(1_201.0).await;
    assert_eq!(rig.starts()[2].1, names[1], "{:?}", rig.starts());
}

#[tokio::test(start_paused = true)]
async fn what_ended_too_low_stays_closed_over_a_restart() {
    let scratch = Scratch::new("imaging-plan-hours-closed");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::load(Some(&file), 0.0, turning);
    let names = pair_of_a_half_hour(&rig, None);
    rig.script.push(ended_by(240.0, 760.0, "too_low"));
    rig.script.push(stacks(240.0));
    rig.start().await;
    rig.until(1_100.0).await;
    drop(rig);

    let rig = Rig::load(Some(&file), 1_100.0, turning);
    for name in &names {
        rig.script.set_spans(name, &NEVER_SETS);
    }
    rig.script.push(stacks(240.0));
    rig.until(1_163.0).await;
    rig.started(&[(1160.0, &names[1])], 3.0);
}

#[tokio::test(start_paused = true)]
async fn a_console_started_anew_keeps_when_the_list_was_started() {
    let scratch = Scratch::new("imaging-plan-hours-started");
    let file = scratch.0.join("imaging-plan.json");
    let mut rig = Rig::load(Some(&file), 0.0, turning);
    let names = targets(&rig.set(json!([grid_pair(75.0, 1800)])));
    rig.script.push(stacks(240.0));
    rig.script.push(ends(240.0, 1800.0));
    rig.start().await;
    rig.until(200.0).await;

    // The same parts, which keep what was measured, under a new console.
    rig.plan = Plan::with_file(rig.script.steps(), rig.clock.clone(), &file);
    // The angle was measured since the list was started: it does not look again.
    rig.until(2_000.0).await;
    rig.started(&[(0.0, &names[0])], 1.0);
    let view = rig.view();
    assert_eq!(view["message"], WAITING, "{view}");
    rig.until(7_690.0).await;
    rig.started(&[(0.0, &names[0]), (7671.0, &names[0])], 15.0);
}
