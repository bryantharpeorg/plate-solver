//! 101 US2: a mosaic set without a step is laid along the camera's frame, for the
//! hours at which its panels will be photographed. Grids, panel names, refusals and
//! the older plan file's contents are literals: the spec's, which come from a
//! calculation outside the repository, or written out here. The corners of a cell
//! are worked out in the test. Console time follows paused tokio time.

use std::{path::Path, sync::Arc};

use axum::Router;
use finder::{
    imaging::plan::{grid, script::Script, Plan},
    samples::Samples,
    session::{Clock, Session, Site},
    simulate::{ConsoleClock, SimulationTransport},
    tube_up, AppState,
};
use serde_json::{json, Value};
use simulator::VirtualClock;

use crate::{
    finder_focus_hold::until,
    support::{live, Scratch},
};

const T: f64 = 1_768_528_800.0;
const GRID: &str = "grid takes angle_deg from 0 to below 360, and step_arcmin, two numbers from 1 \
                    to 600";
const NIGHTS: &str = "nights must be a whole number from 1 to 20";
const BOTH: &str = "give grid or step_arcmin, not both";
const FAR: &str = "a mosaic's panels must lie within 600′ of its object";

/// The plan rig: a frame of 45.1′ × 30.0′ whose up lies 45° + 10° × h east of north,
/// h hours after `T`, and every target up all night.
struct Rig {
    script: Arc<Script>,
    plan: Arc<Plan>,
}

impl Rig {
    /// The plan rig at console time `at`, its plan kept in `file` when given.
    fn load(file: Option<&Path>, at: f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(at)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        script.set_frame([45.1, 30.0]);
        script.set_frame_up(|time| Some(45.0 + 10.0 * (time - T) / 3600.0));
        let plan = match file {
            Some(file) => Plan::with_file(script.steps(), clock, file),
            None => Plan::new(script.steps(), clock),
        };
        Self { script, plan }
    }

    fn new() -> Self {
        Self::load(None, T)
    }

    /// Set the list, or answer the words that refuse it.
    fn put(&self, items: Value) -> Result<Value, String> {
        let items = self.plan.validate(&json!({ "items": items }))?;
        self.plan.set(items).unwrap();
        Ok(self.view())
    }

    fn set(&self, items: Value) -> Value {
        self.put(items).unwrap()
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }
}

/// A mosaic of `target` with `mosaic`'s keys and `seconds` a panel.
fn mosaic_of(target: &str, mosaic: Value, seconds: u32) -> Value {
    json!({"target":target,"mosaic":mosaic,"duration_s":seconds})
}

/// The M42 pair, with `extra` put into its `mosaic`.
fn pair(seconds: u32, extra: Value) -> Value {
    let mut mosaic = json!({"columns":2,"rows":1});
    for (key, value) in extra.as_object().unwrap() {
        mosaic[key] = value.clone();
    }
    mosaic_of("M42", mosaic, seconds)
}

fn targets(view: &Value) -> Vec<&str> {
    view["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|item| {
            assert_eq!(item["name"], item["target"], "{view}");
            item["target"].as_str().unwrap()
        })
        .collect()
}

fn grid_of(view: &Value) -> &Value {
    &view["mosaics"][0]["grid"]
}

fn angle_of(view: &Value) -> f64 {
    grid_of(view)["angle_deg"].as_f64().unwrap()
}

#[test]
fn scenario_02_every_turned_cell_stays_inside_the_frame() {
    for frame in [[45.1_f64, 30.0], [30.0, 45.1], [180.0, 120.0]] {
        let tolerance = (frame[0].min(frame[1]) / 20.0).max(1.5);
        // Half of each side once it is made shorter by twice the tolerance.
        let room = frame.map(|side| (side - 2.0 * tolerance) / 2.0);
        for turn in 0..=45 {
            let cell = grid::cell(frame, f64::from(turn));
            for by in -turn..=turn {
                let (sin, cos) = f64::from(by).to_radians().sin_cos();
                for (right, up) in [(1.0, 1.0), (1.0, -1.0), (-1.0, 1.0), (-1.0, -1.0)] {
                    let (x, y) = (right * cell[0] / 2.0, up * cell[1] / 2.0);
                    let corner = [x * cos - y * sin, x * sin + y * cos];
                    assert!(
                        corner[0].abs() <= room[0] + 0.01 && corner[1].abs() <= room[1] + 0.01,
                        "{frame:?}: the cell {cell:?} for {turn} turned {by} has a corner at {corner:?}"
                    );
                }
            }
        }
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_03_the_pair_is_laid_for_the_time_its_panels_take() {
    let rig = Rig::new();
    let view = rig.set(json!([pair(600, json!({}))]));
    assert_eq!(
        grid_of(&view),
        &json!({"angle_deg":47.3,"step_arcmin":[40.1,23.3],"fixed":false,"turn_deg":4.7}),
        "{view}"
    );
    let mosaic = &view["mosaics"][0];
    assert_eq!(mosaic["covers_arcmin"], json!([80.2, 23.3]), "{view}");
    assert!(mosaic.get("step_arcmin").is_none(), "{view}");
    assert_eq!(
        targets(&view),
        ["M42 13.6' E 14.7' S", "M42 13.6' W 14.7' N"]
    );
    assert_eq!(view["items"][0]["panel"], json!({"mosaic":0,"number":1}));
    assert_eq!(view["items"][1]["panel"], json!({"mosaic":0,"number":2}));
    assert_eq!(
        mosaic["request"]["mosaic"],
        json!({"columns":2,"rows":1}),
        "{view}"
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_04_a_typed_grid_is_fixed_where_it_says() {
    let grid = json!({"angle_deg":30,"step_arcmin":[40,24]});
    let of = |columns: u32, rows: u32| {
        mosaic_of(
            "M42",
            json!({"columns":columns,"rows":rows,"grid":grid}),
            600,
        )
    };
    let rig = Rig::new();
    let view = rig.set(json!([of(2, 2)]));
    assert_eq!(
        targets(&view),
        [
            "M42 23.3' E 0.4' N",
            "M42 11.3' W 20.4' N",
            "M42 11.3' E 20.4' S",
            "M42 23.3' W 0.4' S",
        ]
    );
    assert_eq!(
        grid_of(&view),
        &json!({"angle_deg":30,"step_arcmin":[40,24],"fixed":true}),
        "{view}"
    );
    assert_eq!(
        view["mosaics"][0]["request"]["mosaic"],
        json!({"columns":2,"rows":2,"grid":grid}),
        "{view}"
    );
    assert!(view["mosaics"][0].get("step_arcmin").is_none(), "{view}");

    let view = rig.set(json!([of(3, 3)]));
    assert_eq!(view["items"][4]["target"], "M42", "{view}");
    assert_eq!(view["items"][4]["panel"]["number"], 5, "{view}");
}

/// The expected runs, as each one's item and the seconds it stacks.
fn expected(view: &Value) -> Vec<(u64, f64)> {
    view["expected"]
        .as_array()
        .unwrap()
        .iter()
        .map(|run| {
            (
                run["item"].as_u64().unwrap(),
                run["end"].as_f64().unwrap() - run["stacking_from"].as_f64().unwrap(),
            )
        })
        .collect()
}

#[tokio::test(start_paused = true)]
async fn scenario_05_longer_panels_are_laid_for_a_longer_time_and_nights_change_nothing() {
    let rig = Rig::new();
    let long = json!({"angle_deg":55.7,"step_arcmin":[38.8,18.3],"fixed":false,"turn_deg":21.3});
    let view = rig.set(json!([pair(3600, json!({}))]));
    assert_eq!(grid_of(&view), &long, "{view}");

    let view = rig.set(json!([pair(3600, json!({"nights":2}))]));
    assert_eq!(grid_of(&view), &long, "{view}");
    assert_eq!(
        view["mosaics"][0]["request"]["mosaic"],
        json!({"columns":2,"rows":1,"nights":2}),
        "{view}"
    );
    assert_eq!(expected(&view), [(0, 3600.0), (1, 3600.0)], "{view}");

    let view = rig.set(json!([pair(1800, json!({"nights":2}))]));
    assert_eq!(
        grid_of(&view),
        &json!({"angle_deg":50.7,"step_arcmin":[39.3,21.3],"fixed":false,"turn_deg":11.3}),
        "{view}"
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_06_the_grid_is_laid_for_the_time_its_panels_are_expected() {
    let rig = Rig::new();
    rig.script.set_spans("M81", &[(T - 3600.0, T + 4000.0)]);
    let view = rig.set(json!([
        {"target":"M81","duration_s":3000},
        pair(600, json!({}))
    ]));
    assert_eq!(angle_of(&view), 56.3, "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_07_with_no_angle_or_no_hours_the_panels_meet_at_any_angle() {
    let squares = json!({"angle_deg":0,"step_arcmin":[19,19],"fixed":false});
    let check = |view: &Value| {
        assert_eq!(grid_of(view), &squares, "{view}");
        assert_eq!(targets(view), ["M42 9.5' E", "M42 9.5' W"]);
    };
    let unknown = Rig::new();
    unknown.script.set_frame_up(|_| None);
    check(&unknown.set(json!([pair(600, json!({}))])));

    let never_up = Rig::new();
    never_up.script.set_spans("M42", &[]);
    check(&never_up.set(json!([pair(600, json!({}))])));

    let no_night = Rig::new();
    no_night.script.refuse_night("a site is needed");
    check(&no_night.set(json!([pair(600, json!({}))])));
}

#[tokio::test(start_paused = true)]
async fn scenario_08_wrong_nights_grids_and_widths_are_refused_and_change_nothing() {
    let rig = Rig::new();
    let before = rig.set(json!([pair(600, json!({}))]));
    let refused = |mosaic: Value, words: &str| {
        let item = mosaic_of("M42", mosaic.clone(), 600);
        assert_eq!(rig.put(json!([item])).unwrap_err(), words, "{mosaic}");
        assert_eq!(rig.view(), before, "{mosaic}");
    };
    let one = |key: &str, value: Value| {
        let mut mosaic = json!({"columns":2,"rows":1});
        mosaic[key] = value;
        mosaic
    };
    for nights in [json!(0), json!(1.5), json!(21), json!("2")] {
        refused(one("nights", nights), NIGHTS);
    }
    let grid = |angle: Value, steps: Value| json!({"angle_deg":angle,"step_arcmin":steps});
    for wrong in [
        json!(30),
        json!([0, [40, 24]]),
        json!({"angle_deg":0}),
        json!({"step_arcmin":[40,24]}),
        json!({"angle_deg":0,"step_arcmin":[40,24],"fixed":true}),
        grid(json!(-0.1), json!([40, 24])),
        grid(json!(360), json!([40, 24])),
        grid(json!("0"), json!([40, 24])),
        grid(json!(0), json!(40)),
        grid(json!(0), json!([40])),
        grid(json!(0), json!([40, 24, 1])),
        grid(json!(0), json!([0.9, 24])),
        grid(json!(0), json!([40, 600.1])),
        grid(json!(0), json!(["40", 24])),
    ] {
        refused(one("grid", wrong), GRID);
    }
    let mut both = one("grid", grid(json!(0), json!([40, 24])));
    both["step_arcmin"] = json!(19);
    refused(both, BOTH);

    let wide = json!({"columns":20,"rows":1,"grid":grid(json!(0), json!([70, 20]))});
    refused(wide.clone(), FAR);
    // Only the panels that are kept count: without its two ends the row is near enough.
    let mut kept = wide;
    kept["leave_out"] = json!([1, 20]);
    let taken = rig.put(json!([mosaic_of("M42", kept, 600)])).unwrap();
    assert_eq!(taken["items"].as_array().unwrap().len(), 18, "{taken}");
    let before = rig.set(json!([pair(600, json!({}))]));

    rig.script.set_frame([180.0, 120.0]);
    let item = mosaic_of("M42", json!({"columns":20,"rows":1}), 600);
    assert_eq!(rig.put(json!([item])).unwrap_err(), FAR);
    assert_eq!(rig.view(), before);

    // The ends of the ranges are taken, and an angle that rounds to 360° is 0°.
    let edges = [
        (json!(359.96), json!([1, 600]), 0, json!([1, 600])),
        (json!(0), json!([600, 1]), 0, json!([600, 1])),
    ];
    for (angle, steps, laid, held) in edges {
        let view = rig.set(json!([mosaic_of(
            "M42",
            json!({"columns":2,"rows":1,"nights":20,"grid":grid(angle, steps)}),
            600
        )]));
        assert_eq!(grid_of(&view)["angle_deg"], laid, "{view}");
        assert_eq!(grid_of(&view)["step_arcmin"], held, "{view}");
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_09_a_typed_step_is_what_it_was() {
    let rig = Rig::new();
    let view = rig.set(json!([mosaic_of(
        "M42",
        json!({"columns":3,"rows":1,"step_arcmin":19}),
        600
    )]));
    a_step_of_19(&view);
}

/// The view of a 3 × 1 mosaic of M42 with a typed step of 19′.
fn a_step_of_19(view: &Value) {
    let mosaic = &view["mosaics"][0];
    assert_eq!(mosaic["step_arcmin"], 19, "{view}");
    assert_eq!(mosaic["covers_arcmin"], json!([57, 19]), "{view}");
    assert_eq!(
        mosaic["grid"],
        json!({"angle_deg":0,"step_arcmin":[19,19],"fixed":true}),
        "{view}"
    );
    assert_eq!(targets(view), ["M42 19' E", "M42", "M42 19' W"]);
    assert_eq!(
        mosaic["request"]["mosaic"],
        json!({"columns":3,"rows":1,"step_arcmin":19}),
        "{view}"
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_10_a_new_console_reads_the_grid_and_what_was_asked() {
    let scratch = Scratch::new("imaging-plan-grid-restart");
    let file = scratch.0.join("imaging-plan.json");
    let typed = mosaic_of(
        "M31",
        json!({"columns":2,"rows":2,"nights":3,"leave_out":[4],
            "grid":{"angle_deg":30,"step_arcmin":[40,24]}}),
        600,
    );
    let items = json!([pair(600, json!({})), typed]);
    let before = Rig::load(Some(&file), T).set(items);
    // An hour later the pair would be laid at 57.3°.
    let view = Rig::load(Some(&file), T + 3600.0).view();
    assert_eq!(view["mosaics"], before["mosaics"], "{view}");
    assert_eq!(targets(&view), targets(&before));
    assert_eq!(angle_of(&view), 47.3, "{view}");
}

/// A plan file in the form of before this story: no grid anywhere, and two of its
/// three panels photographed for 600 s and 201 s.
const OLDER: &str = r#"{"format":"imaging-plan/1","state":"ended","items":[
{"target":"M42 19' E","name":"M42 19' E","duration_s":600.0,"keep_subs":true,
 "spans":[[1768528800.0,1768558800.0]],"stacked_s":600.0,"stacked_subs":60,"runs":1,
 "failures":0,"last_start":1,"failed_at":null,"saved_runs":["run-1"],
 "panel":{"mosaic":0,"number":1}},
{"target":"M42","name":"M42","duration_s":600.0,"keep_subs":true,
 "spans":[[1768528800.0,1768558800.0]],"stacked_s":201.0,"stacked_subs":20,"runs":1,
 "failures":0,"last_start":2,"failed_at":null,"saved_runs":["run-2"],
 "panel":{"mosaic":0,"number":2}},
{"target":"M42 19' W","name":"M42 19' W","duration_s":600.0,"keep_subs":true,
 "spans":[[1768528800.0,1768558800.0]],"stacked_s":0.0,"stacked_subs":0,"runs":0,
 "failures":0,"last_start":null,"failed_at":null,"panel":{"mosaic":0,"number":3}}],
"mosaics":[{"duration_s":600.0,"keep_subs":true,
 "mosaic":{"columns":3,"rows":1,"step_arcmin":19},"target":"M42"}],
"rest_at_end":true,"stop_marked":false,"stop_rest":false,
"night":{"end":1768558800.0,"sunrise":1768562800.0},"turn":2,"alerts":[],
"ended":{"reason":"plan_stopped","at":1768529841.0,
 "message":"The imaging plan was stopped.","rested":false,"rest":false,"track_off":true,
 "rest_done":true,"cooler_off":false,"outcome":"StopNoRest","cooler_failure":null},
"paused_at":null,"fail_streak":0,"retry":0,"by":"page","next":null,
"message":"The imaging plan was stopped.","current":null,"wind":null}"#;

#[tokio::test(start_paused = true)]
async fn scenario_10_an_older_plan_file_is_a_step_both_ways_north_up_and_fixed() {
    let scratch = Scratch::new("imaging-plan-grid-older");
    let file = scratch.0.join("imaging-plan.json");
    std::fs::write(&file, OLDER).unwrap();
    let view = Rig::load(Some(&file), T + 3600.0).view();
    a_step_of_19(&view);
    let stacked: Vec<_> = view["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|item| item["stacked_s"].as_f64().unwrap())
        .collect();
    assert_eq!(stacked, [600.0, 201.0, 0.0], "{view}");
}

// FR-006, FR-016: neither another mosaic nor another target that could come
// between makes the time longer. M81's panels come after the pair, though they set
// long before it, because a new mosaic's next panel goes next.
#[tokio::test(start_paused = true)]
async fn neither_a_mosaic_nor_a_target_that_could_come_between_makes_the_time_longer() {
    // Up only after the pair's first panel has begun, and setting long before it.
    let between = [(T + 600.0, T + 5000.0)];
    let rig = Rig::new();
    for panel in ["M81 9.5' E", "M81 9.5' W"] {
        rig.script.set_spans(panel, &between);
    }
    let fixed = mosaic_of("M81", json!({"columns":2,"rows":1,"step_arcmin":19}), 600);
    let view = rig.set(json!([pair(600, json!({})), fixed]));
    // The pair's panels run from T to T+1680, those of M81 after them.
    assert_eq!(angle_of(&view), 47.3, "{view}");
    assert_eq!(grid_of(&view)["turn_deg"], 4.7, "{view}");

    let rig = Rig::new();
    rig.script.set_spans("M81", &between);
    let view = rig.set(json!([
        pair(600, json!({})),
        {"target":"M81","duration_s":600}
    ]));
    assert_eq!(angle_of(&view), 47.3, "{view}");
}

// FR-006: the time begins when the object is high enough, ends when it sinks too low
// or the night ends, and is as long as what each panel kept takes.
#[tokio::test(start_paused = true)]
async fn the_time_goes_by_the_objects_height_and_by_what_the_panels_take() {
    // Up from an hour on: the time runs from T+3600 to T+5280.
    let late = Rig::new();
    late.script.set_spans("M42", &[(T + 3600.0, T + 50_000.0)]);
    assert_eq!(angle_of(&late.set(json!([pair(600, json!({}))]))), 57.3);

    // Too low from T+1000, before the second panel can be done.
    let sinks = Rig::new();
    sinks.script.set_spans("M42", &[(T - 3600.0, T + 1000.0)]);
    let view = sinks.set(json!([pair(600, json!({}))]));
    assert_eq!(angle_of(&view), 46.4, "{view}");
    assert_eq!(grid_of(&view)["turn_deg"], 2.8, "{view}");

    // Two panels of 12 hours: the time ends with the night.
    let view = Rig::new().set(json!([pair(43_200, json!({}))]));
    assert_eq!(angle_of(&view), 86.7, "{view}");
    assert_eq!(grid_of(&view)["turn_deg"], 83.3, "{view}");

    // 120 subs of 10 s are 1200 s: two panels take 2880 s.
    let subs = json!({"target":"M42","mosaic":{"columns":2,"rows":1},"subs":120});
    let view = Rig::new().set(json!([subs]));
    assert_eq!(angle_of(&view), 49.0, "{view}");
    assert_eq!(grid_of(&view)["turn_deg"], 8.0, "{view}");

    // A half panel takes half: 840 s and 540 s.
    let view = Rig::new().set(json!([pair(600, json!({"half":[2]}))]));
    assert_eq!(angle_of(&view), 46.9, "{view}");
    assert_eq!(grid_of(&view)["turn_deg"], 3.8, "{view}");
}

const SITE: Site = Site {
    lat_deg: 40.0,
    lon_deg: -75.0,
};

/// A simulated console at the site on `folder`, with or without an imaging camera.
async fn console(folder: &Path, camera: bool) -> Router {
    let session = Session::default();
    let edit = json!({"site":{"lat_deg":SITE.lat_deg,"lon_deg":SITE.lon_deg}});
    session
        .edit(serde_json::from_value(edit).unwrap(), live::START)
        .unwrap();
    let state = AppState::shared(live::DB.clone(), Samples::default()).with_session(session);
    let state = if camera {
        state
            .with_simulation(live::START, SimulationTransport::Memory)
            .await
    } else {
        state
            .with_visual_simulation(live::START, SimulationTransport::Memory)
            .await
    };
    let state = state
        .unwrap()
        .with_live()
        .with_imaging(folder.join("imaging"))
        .with_imaging_run()
        .with_imaging_plan_file(folder.join("imaging-plan.json"));
    let app = finder::router(state);
    let ready = if camera { "ready" } else { "no_camera" };
    until(&app, "/api/imaging", |view| view["state"] == ready).await;
    app
}

/// The view of the M42 pair set on a console whose `relation.json` holds `turn`.
async fn laid_with(folder: &Path, relation: &Value, turn: f64, camera: bool) -> Value {
    let mut relation = relation.clone();
    relation["turn_deg"] = json!(turn);
    relation["turn_at"] = json!(live::START);
    std::fs::write(folder.join("imaging/relation.json"), relation.to_string()).unwrap();
    let app = console(folder, camera).await;
    let body = json!({"items":[pair(600, json!({}))]});
    let (status, view) = live::request(&app, "PUT", "/api/imaging/plan", body).await;
    assert_eq!(status.as_u16(), 200, "{view}");
    view
}

// FR-006: the console's own parts read the kept turn and lay the tube's up with it,
// with a camera and without one.
#[tokio::test(start_paused = true)]
async fn the_console_lays_the_grid_by_the_tubes_up_and_the_cameras_turn() {
    let scratch = Scratch::new("imaging-plan-grid-console");
    let app = console(&scratch.0, true).await;
    let (_, imaging) = live::request(&app, "GET", "/api/imaging", Value::Null).await;
    let camera = &imaging["camera"];
    let relation = json!({
        "format":"imaging-relation/1",
        "camera":{"model":camera["model"],"serial":camera["serial"],"width":1236,
            "height":822,"pixel_um":camera["pixel_um"]},
        "scale":{"arcsec_per_px":2.197,"frame_id":1,"at":live::START}
    });
    drop(app);
    std::fs::create_dir_all(scratch.0.join("imaging")).unwrap();

    let square = laid_with(&scratch.0, &relation, 0.0, true).await;
    // The tube's up at M42 halfway through the 1680 s from the first run's start.
    let start = square["expected"][0]["start"].as_f64().unwrap();
    let m42 = finder::targets::lookup("M42").unwrap();
    let up = tube_up::up_deg(m42.ra_deg, m42.dec_deg, SITE, None, start + 840.0);
    let apart = |a: f64, b: f64| ((a - b + 180.0).rem_euclid(360.0) - 180.0).abs();
    assert!(apart(angle_of(&square), up) <= 0.3, "{up}: {square}");
    assert!(
        grid_of(&square)["turn_deg"].as_f64().unwrap() > 1.0,
        "{square}"
    );

    let turned = laid_with(&scratch.0, &relation, 90.0, true).await;
    assert!(
        apart(angle_of(&turned), angle_of(&square) + 90.0) <= 0.2,
        "{turned}"
    );
    let without = laid_with(&scratch.0, &relation, 90.0, false).await;
    assert!(
        apart(angle_of(&without), angle_of(&turned)) <= 0.2,
        "{without}"
    );
    assert!(grid_of(&without).get("turn_deg").is_some(), "{without}");
}
