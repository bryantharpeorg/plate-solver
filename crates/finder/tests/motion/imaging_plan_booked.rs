//! 101 US6: what a mosaic's panels need of its hours is booked first. Times,
//! shares, angles and steps of the scenarios are the spec's literals, which come
//! from a calculation outside the repository; the rest follow from the script's
//! record of calls. Console time follows paused tokio time.

use std::{
    sync::{Arc, Mutex},
    time::Duration,
};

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
}

impl Rig {
    fn new() -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        script.set_frame([45.1, 30.0]);
        let up = Arc::new(Mutex::new(45.0));
        script.set_frame_up(move |time| {
            let h = ((time - T) / 3600.0 + 8.0).rem_euclid(24.0) - 8.0;
            Some(*up.lock().unwrap() + 10.0 * h)
        });
        script.set_nights(
            &[-1.0, 0.0, 1.0, 2.0].map(|day| (T - 28_800.0 + day * DAY, T + 30_000.0 + day * DAY)),
        );
        script.set_turn_measured(Some(60.0));
        let plan = Plan::new(script.steps(), clock.clone());
        Self {
            clock,
            script,
            plan,
        }
    }

    /// Set the list, every target up at every time but for those in `spans`,
    /// whose seconds are after `T`. The list is set once its spans are known,
    /// and a target of the list as it is laid gets those of its own name, or of
    /// its object.
    fn set(&self, items: Value, spans: &[(&str, &[(f64, f64)])]) -> Value {
        for target in ["M31", "M42", "M81"] {
            self.script.set_spans(target, &NEVER_SETS);
        }
        let set = |name: &str, of: &str| {
            if let Some((_, spans)) = spans.iter().find(|(target, _)| *target == of) {
                let spans: Vec<_> = spans.iter().map(|&(a, b)| (T + a, T + b)).collect();
                self.script.set_spans(name, &spans);
            }
        };
        spans.iter().for_each(|&(target, _)| set(target, target));
        let list = self.plan.validate(&json!({ "items": items })).unwrap();
        self.plan.set(list).unwrap();
        let view = self.view();
        for name in targets(&view) {
            set(&name, name.split(' ').next().unwrap());
        }
        view
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    /// Sleep until `seconds` after `T`.
    async fn until(&self, seconds: f64) {
        let left = seconds - (self.clock.now() - T);
        assert!(left >= -0.5, "{left} s behind");
        tokio::time::sleep(Duration::from_secs_f64(left.max(0.0))).await;
    }

    async fn start(&self) {
        self.plan.start(By::Page).await.unwrap();
    }

    /// The starts are these targets, each within `by` seconds of its time.
    fn started(&self, wanted: &[(f64, &str)], by: f64) {
        let starts: Vec<_> = self
            .script
            .timed_calls()
            .into_iter()
            .filter_map(|(at, call)| {
                let target = call.strip_prefix("start ")?.split(" duration_s=").next()?;
                Some((at - T, target.to_string()))
            })
            .collect();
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

    /// The one stop of a run so far was within 15 s of `at`.
    fn stopped_once(&self, at: f64) {
        let stops: Vec<_> = self
            .script
            .timed_calls()
            .into_iter()
            .filter_map(|(time, call)| (call == "stop_run").then_some(time - T))
            .collect();
        assert_eq!(stops.len(), 1, "{:?}", self.script.timed_calls());
        near(stops[0], at, 15.0);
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

/// The view's expected runs are of these items, in this order, each with its start
/// and end within 15 s of these and ending as `until` says.
fn expected_is(view: &Value, wanted: &[(usize, f64, f64, &str)]) {
    let expected = view["expected"].as_array().unwrap();
    assert_eq!(expected.len(), wanted.len(), "{view}");
    for (run, &(item, start, end, until)) in expected.iter().zip(wanted) {
        assert_eq!(run["item"], item, "{view}");
        near(number(&run["start"]) - T, start, 15.0);
        near(number(&run["end"]) - T, end, 15.0);
        assert_eq!(run["until"], until, "{view}");
    }
}

fn grid_is(view: &Value, angle: f64, steps: [f64; 2]) {
    let grid = &view["mosaics"][0]["grid"];
    near(number(&grid["angle_deg"]), angle, 0.2);
    for (at, step) in steps.into_iter().enumerate() {
        near(number(&grid["step_arcmin"][at]), step, 0.1 + 1e-9);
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

/// A 2 × 1 mosaic of `target` on a grid at `angle`, with `share` beside it.
fn grid_pair(target: &str, angle: f64, share: (&str, u32)) -> Value {
    let mut item = json!({"target":target,"mosaic":{"columns":2,"rows":1,
        "grid":{"angle_deg":angle,"step_arcmin":[39.3,21.3]}}});
    item[share.0] = json!(share.1);
    item
}

/// The M42 pair with neither step nor grid, `seconds` a panel.
fn new_pair(seconds: u32) -> Value {
    json!({"target":"M42","mosaic":{"columns":2,"rows":1},"duration_s":seconds})
}

#[tokio::test(start_paused = true)]
async fn scenario_01_a_target_that_sinks_early_ends_in_time_for_all_panels() {
    let timed = json!({"target":"M31","duration_s":10_800});
    let until_set = json!({"target":"M31","until_set":true});
    for (m31, share) in [
        (timed.clone(), ("duration_s", 1800)),
        (until_set, ("duration_s", 1800)),
        // 180 photos of the script's 10 s each.
        (timed, ("subs", 180)),
    ] {
        let rig = Rig::new();
        let view = rig.set(
            json!([m31, grid_pair("M42", 75.0, share)]),
            &[("M31", &[(-DAY, 13_000.0)])],
        );
        let names = targets(&view);
        rig.script.push(stacks());
        rig.script.push(ends(1800.0));
        rig.script.push(ends(1800.0));
        rig.start().await;
        rig.until(120.0).await;
        expected_is(
            &rig.view(),
            &[
                (0, 0.0, 9729.0, "set"),
                (1, 9729.0, 11_769.0, "share"),
                (2, 11_769.0, 13_809.0, "share"),
            ],
        );

        rig.until(9_760.0).await;
        rig.stopped_once(9729.0);
        let view = rig.view();
        assert_eq!(view["items"][0]["failures"], 0, "{view}");
        assert_eq!(
            view["items"][0]["saved_runs"].as_array().unwrap().len(),
            1,
            "{view}"
        );

        rig.until(13_900.0).await;
        let order = [
            (0.0, names[0].as_str()),
            (9729.0, &names[1]),
            (11_769.0, &names[2]),
        ];
        rig.started(&order, 15.0);
        rig.stopped_once(9729.0);
        let view = rig.view();
        done(&view);
        has(&view, 1, 1800.0);
        has(&view, 2, 1800.0);
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_02_a_new_mosaic_gets_the_last_part_of_its_first_night() {
    let rig = Rig::new();
    let m81 = json!({"target":"M81","until_set":true});
    rig.set(json!([m81, new_pair(1200)]), &[]);
    rig.script.push(stacks());
    rig.script.push(ends(1200.0));
    rig.script.push(ends(1200.0));
    rig.start().await;
    rig.until(120.0).await;
    expected_is(
        &rig.view(),
        &[
            (0, 0.0, 27_000.0, "set"),
            (1, 27_000.0, 28_440.0, "share"),
            (2, 28_440.0, 29_880.0, "share"),
        ],
    );

    rig.until(27_100.0).await;
    rig.stopped_once(27_000.0);
    let view = rig.view();
    grid_is(&view, 124.0, [39.6, 22.3]);
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    assert_eq!(
        view["items"][0]["saved_runs"].as_array().unwrap().len(),
        1,
        "{view}"
    );

    rig.until(29_950.0).await;
    let names = targets(&rig.view());
    let order = [
        (0.0, names[0].as_str()),
        (27_000.0, &names[1]),
        (28_440.0, &names[2]),
    ];
    rig.started(&order, 15.0);
    rig.stopped_once(27_000.0);
    let view = rig.view();
    done(&view);
    has(&view, 1, 1200.0);
    has(&view, 2, 1200.0);
}

#[tokio::test(start_paused = true)]
async fn scenario_03_a_new_mosaic_makes_room_for_a_fixed_one_and_goes_on() {
    let rig = Rig::new();
    let m31 = grid_pair("M31", 55.6, ("duration_s", 900));
    let view = rig.set(json!([new_pair(3600), m31]), &[]);
    grid_is(&view, 59.2, [39.0, 16.1]);
    rig.script.push(stacks());
    rig.script.push(ends(900.0));
    rig.script.push(ends(900.0));
    // What is left of 3600 s after 742 − 240 s of it.
    rig.script.push(ends(3098.0));
    rig.script.push(ends(3600.0));
    rig.start().await;
    rig.until(120.0).await;
    grid_is(&rig.view(), 59.2, [39.0, 16.1]);

    rig.until(800.0).await;
    rig.stopped_once(742.0);

    rig.until(10_300.0).await;
    let names = targets(&rig.view());
    let order = [
        (0.0, names[0].as_str()),
        (742.0, &names[2]),
        (1882.0, &names[3]),
        (3022.0, &names[0]),
        (6360.0, &names[1]),
    ];
    rig.started(&order, 15.0);
    rig.stopped_once(742.0);
    let view = rig.view();
    done(&view);
    grid_is(&view, 59.2, [39.0, 16.1]);
    for (at, seconds) in [3600.0, 3600.0, 900.0, 900.0].into_iter().enumerate() {
        has(&view, at, seconds);
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_04_a_new_mosaic_that_is_up_twice_takes_the_longer_time() {
    let rig = Rig::new();
    rig.set(
        json!([new_pair(1200)]),
        &[("M42", &[(-DAY, 2400.0), (20_000.0, DAY)])],
    );
    rig.script.push(ends(1200.0));
    rig.script.push(ends(1200.0));
    rig.start().await;
    rig.until(19_900.0).await;
    rig.started(&[], 0.0);

    rig.until(23_000.0).await;
    let names = targets(&rig.view());
    rig.started(&[(20_000.0, &names[0]), (21_440.0, &names[1])], 15.0);
    let view = rig.view();
    done(&view);
    has(&view, 0, 1200.0);
    has(&view, 1, 1200.0);
}

// What the rule keeps, by numbers worked out by hand.

/// An item with `seconds` to stack, high enough in `spans`.
fn item(seconds: f64, spans: &[(f64, f64)]) -> Item {
    Item {
        share: Share::Time(seconds),
        keep_subs: true,
        spans: spans.to_vec(),
        stacked_s: 0.0,
        stacked_subs: 0,
        last_start: None,
        failed_at: None,
    }
}

fn panel(mosaic: usize, hours: bool) -> Option<Panel> {
    Some(Panel {
        mosaic,
        hours,
        retries: true,
        nights: 0.0,
    })
}

const NIGHT: f64 = 30_000.0;

fn kept(items: &[Item], panels: &[Option<Panel>], now: f64) -> Vec<(usize, f64, f64)> {
    let mut kept = rule::kept(items, panels, now, NIGHT, 10.0);
    kept.sort_by(|a, b| a.1.total_cmp(&b.1));
    kept
}

// FR-016: the last part of the hours, 300 s and what is left for each panel, also
// in pieces that lie apart; time too short to start a panel in is not kept.
#[test]
fn the_last_part_of_the_hours_is_kept_also_in_pieces() {
    let spans = [
        (1000.0, 4000.0),
        (6000.0, 7000.0),
        // Too short for a start: 240 s and 300 s.
        (8000.0, 8539.0),
    ];
    let items = [item(900.0, &spans), item(900.0, &spans)];
    let panels = [panel(0, true), panel(0, true)];
    // 2400 s are needed: the 1000 s of the second span and 1400 s of the first.
    assert_eq!(
        kept(&items, &panels, 0.0),
        [(0, 2600.0, 4000.0), (0, 6000.0, 7000.0)]
    );
    // From 6461 s on, 539 s of the second span are left, and 539 s of the third.
    assert_eq!(kept(&items, &panels, 6461.0), []);
    // More than the hours have: all of them.
    let long = [item(9000.0, &spans), item(9000.0, &spans)];
    assert_eq!(
        kept(&long, &panels, 0.0),
        [(0, 1000.0, 4000.0), (0, 6000.0, 7000.0)]
    );
    // Photos count as seconds, and a panel that has had its time as nothing.
    let mut subs = items.clone();
    subs[0].share = Share::Subs(90);
    subs[0].stacked_subs = 40;
    subs[1].stacked_s = 900.0;
    assert_eq!(kept(&subs, &panels, 0.0), [(0, 6200.0, 7000.0)]);
    // A count of photos needs 300 s of a start, however few are left.
    subs[0].stacked_subs = 85;
    assert_eq!(kept(&subs, &panels, 0.0), [(0, 6400.0, 7000.0)]);
    // 1400 s are needed: the 400 s beyond the second span would be too short to
    // start in, so 540 s of the first are kept.
    let short = [item(400.0, &spans), item(400.0, &spans)];
    assert_eq!(
        kept(&short, &panels, 0.0),
        [(0, 3460.0, 4000.0), (0, 6000.0, 7000.0)]
    );
}

// FR-016: two mosaics side by side, the one whose hours end first taking first;
// one whose last two runs failed keeps nothing.
#[test]
fn what_is_kept_for_two_mosaics_lies_side_by_side() {
    let items = [
        item(900.0, &[(0.0, 20_000.0)]),
        item(900.0, &[(0.0, 9000.0)]),
    ];
    let mut panels = [panel(0, false), panel(1, true)];
    assert_eq!(
        kept(&items, &panels, 0.0),
        [(1, 7800.0, 9000.0), (0, 18_800.0, 20_000.0)]
    );
    // With hours that end together, the second takes what lies before the first.
    let together = [item(900.0, &[(0.0, 9000.0)]), item(900.0, &[(0.0, 9000.0)])];
    assert_eq!(
        kept(&together, &panels, 0.0),
        [(1, 6600.0, 7800.0), (0, 7800.0, 9000.0)]
    );
    panels[1] = panels[1].map(|panel| Panel {
        retries: false,
        ..panel
    });
    assert_eq!(kept(&together, &panels, 0.0), [(0, 7800.0, 9000.0)]);
}

// FR-016: a target that is no panel is not started in what is kept, and what is
// kept is no end of its own time in the order. A panel is not held off.
#[test]
fn what_is_kept_holds_off_only_what_is_no_panel() {
    // 1200 s are kept: from 8800 s to 10,000 s.
    let items = [
        item(20_000.0, &[(0.0, 9500.0)]),
        item(900.0, &[(0.0, 10_000.0)]),
        item(600.0, &[(0.0, 12_000.0)]),
    ];
    let panels = [None, panel(0, true), None];
    let next = |items: &[Item], now| match rule::next_among(items, &panels, now, NIGHT, 10.0) {
        Next::Start(start) => Ok(start.item),
        Next::Wait(at) => Err(Some(at)),
        Next::End => Err(None),
    };
    // 540 s before the kept begin there is time for a run, a second later not.
    assert_eq!(next(&items, 8260.0), Ok(0));
    assert_eq!(next(&items, 8261.0), Ok(1));
    // The third sets after the mosaic, though what is kept begins before its end.
    let mut later = items.clone();
    later[0].spans = Vec::new();
    assert_eq!(next(&later, 0.0), Ok(1));
    later[1].spans = vec![(9100.0, 10_000.0)];
    later[2].spans = vec![(9200.0, 12_000.0)];
    assert_eq!(next(&later, 9050.0), Err(Some(9100.0)));
    // A failed panel does not let it in either.
    later[1].failed_at = Some(1);
    assert_eq!(next(&later, 9300.0), Ok(1));
    // With the panel's time had nothing is kept.
    later[1].stacked_s = 900.0;
    assert_eq!(next(&later, 9300.0), Ok(2));

    let room = |item| rule::makes_room(&items, &panels, item, 0.0, 240.0, NIGHT, 10.0);
    assert_eq!(room(0), Some(8800.0));
    assert_eq!(room(1), None);
    // Also a run whose share would end a little later is ended there.
    assert_eq!(room(2), Some(8800.0));
}

// FR-016: in the expected night the next panel of a new mosaic goes next after a
// run of one that was not broken off, though the order has another target.
#[test]
fn a_new_mosaics_panels_go_one_after_another_in_the_expected_night() {
    let items = [
        item(1000.0, &[(0.0, 10_000.0)]),
        item(1000.0, &[(0.0, 10_000.0)]),
        item(500.0, &[(500.0, 3500.0)]),
    ];
    let order = |hours| {
        let panels = [panel(0, hours), panel(0, hours), None];
        rule::expected_among(&items, &panels, 0.0, NIGHT, 10.0)
            .runs
            .iter()
            .map(|run| (run.item, run.start))
            .collect::<Vec<_>>()
    };
    assert_eq!(order(false), [(0, 0.0), (1, 1240.0), (2, 2480.0)]);
    // With hours the order decides, and the target that sets first goes.
    assert_eq!(order(true), [(0, 0.0), (2, 1240.0), (1, 1980.0)]);
}
