//! 095 US1: a mosaic in the imaging plan. Panel names, counts, shares, steps and
//! refusals are literals worked out by hand from the layout; the runs a plan asks
//! for are read from the scripted parts' recorded calls. Console time follows
//! paused tokio time.

use std::{path::Path, sync::Arc, time::Duration};

use axum::Router;
use finder::{
    imaging::{
        plan::{
            self, grid,
            script::{Script, Scripted},
            Plan, PlanItem, Share,
        },
        run::By,
    },
    samples::Samples,
    session::{Clock, Session},
    simulate::{ConsoleClock, SimulationTransport},
    AppState,
};
use serde_json::{json, Value};
use simulator::{SimNode, VirtualClock};

use crate::{
    finder_focus_hold::until,
    support::{live, Scratch},
};

const T: f64 = 1_768_528_800.0;
const PLAN: &str = "/api/imaging/plan";
const UNKNOWN_SIZE: &str =
    "the imaging frame's size is not known yet: solve one imaging frame, or give step_arcmin";

/// A mosaic of M42 at a 19′ step, with `extra`'s keys put over the item's.
fn mosaic_of(columns: u32, rows: u32, extra: Value) -> Value {
    let mut item = json!({
        "target":"M42",
        "mosaic":{"columns":columns,"rows":rows,"step_arcmin":19},
        "duration_s":1200
    });
    for (key, value) in extra.as_object().unwrap() {
        if key == "mosaic" {
            for (key, value) in value.as_object().unwrap() {
                item["mosaic"][key] = value.clone();
            }
        } else {
            item[key] = value.clone();
        }
    }
    item
}

fn read(item: Value) -> Vec<PlanItem> {
    plan::validate(&json!({"items":[item]})).unwrap()
}

/// Each item's target and share. A panel's name is its target's own text.
fn panels(items: &[PlanItem]) -> Vec<(&str, Share)> {
    items
        .iter()
        .map(|item| {
            assert_eq!(item.name, item.target);
            (item.target.as_str(), item.share)
        })
        .collect()
}

#[test]
fn scenario_01_a_3_by_3_mosaic_is_nine_panels_from_the_north_east() {
    let items = read(mosaic_of(3, 3, json!({"keep_subs":false})));
    assert_eq!(
        panels(&items),
        [
            "M42 19' E 19' N",
            "M42 19' N",
            "M42 19' W 19' N",
            "M42 19' E",
            "M42",
            "M42 19' W",
            "M42 19' E 19' S",
            "M42 19' S",
            "M42 19' W 19' S",
        ]
        .map(|name| (name, Share::Time(1200.0)))
    );
    assert!(items.iter().all(|item| !item.keep_subs));
}

#[test]
fn scenario_02_half_panels_take_half_and_left_out_ones_are_not_imaged() {
    let items = read(json!({
        "target":"NGC 7000",
        "mosaic":{"columns":2,"rows":1,"step_arcmin":19,"half":[2]},
        "subs":101
    }));
    assert_eq!(
        panels(&items),
        [
            ("NGC 7000 9.5' E", Share::Subs(101)),
            ("NGC 7000 9.5' W", Share::Subs(51)),
        ]
    );

    let items = read(mosaic_of(
        3,
        3,
        json!({"mosaic":{"half":[1],"leave_out":[7,9]}}),
    ));
    let full = Share::Time(1200.0);
    assert_eq!(
        panels(&items),
        [
            ("M42 19' E 19' N", Share::Time(600.0)),
            ("M42 19' N", full),
            ("M42 19' W 19' N", full),
            ("M42 19' E", full),
            ("M42", full),
            ("M42 19' W", full),
            ("M42 19' S", full),
        ]
    );
}

#[test]
fn scenario_03_a_wrong_mosaic_is_refused_in_words() {
    const SIZE: &str = "a mosaic takes columns and rows from 1 to 20, and at least 2 panels";
    const COUNT: &str = "items must be a list of at most 20 targets, a mosaic's panels counted";
    const SHARE: &str = "a mosaic's panels take duration_s or subs";
    const OBJECT: &str = "a mosaic's target must be a catalog object";
    const NUMBERS: &str =
        "half, stars_only and leave_out take panel numbers of the mosaic, each once";
    const NONE_KEPT: &str = "a mosaic must keep at least one panel";
    const HALF: &str = "half a panel's duration_s must be at least 300";
    const STEP: &str = "step_arcmin must be a whole number from 1 to 60";
    let refused = |items: Value, words: &str| {
        let body = json!({ "items": items });
        assert_eq!(plan::validate(&body).unwrap_err(), words, "body: {body}");
    };
    let one = |extra: Value| json!([mosaic_of(3, 3, extra)]);

    for size in [
        json!({"columns":1,"rows":1}),
        json!({"columns":0}),
        json!({"rows":2.5}),
        json!({"columns":21}),
    ] {
        refused(one(json!({ "mosaic": size })), SIZE);
    }
    refused(json!([mosaic_of(5, 5, json!({}))]), COUNT);
    let five_out = json!({"mosaic":{"leave_out":[1,2,3,4,5]}});
    assert_eq!(read(mosaic_of(5, 5, five_out)).len(), 20);
    // Panels count beside the other targets of the list.
    let mut list = vec![json!({"target":"M45","duration_s":600}); 18];
    list.push(mosaic_of(2, 1, json!({})));
    assert_eq!(
        plan::validate(&json!({ "items": list })).unwrap().len(),
        20,
        "18 targets and 2 panels"
    );
    list.push(list[0].clone());
    refused(json!(list), COUNT);
    refused(json!(vec![mosaic_of(2, 1, json!({})); 21]), COUNT);

    let mut until_set = mosaic_of(3, 3, json!({"until_set":true}));
    until_set.as_object_mut().unwrap().remove("duration_s");
    refused(json!([until_set]), SHARE);
    for target in ["Saturn", "05h33m -05d", "M42 34' W"] {
        refused(one(json!({ "target": target })), OBJECT);
    }
    refused(one(json!({"target":"M999"})), "unknown target \"M999\"");
    for numbers in [
        json!({"half":[10]}),
        json!({"leave_out":[0]}),
        json!({"half":[2],"leave_out":[2]}),
        json!({"leave_out":[2,2]}),
    ] {
        refused(one(json!({ "mosaic": numbers })), NUMBERS);
    }
    refused(
        one(json!({"mosaic":{"leave_out":[1,2,3,4,5,6,7,8,9]}})),
        NONE_KEPT,
    );
    refused(one(json!({"mosaic":{"half":[1]},"duration_s":500})), HALF);
    for step in [json!(0), json!(19.5), json!(61)] {
        refused(one(json!({"mosaic":{"step_arcmin":step}})), STEP);
    }
    refused(one(json!({"mosaic":{"angle":30}})), "unknown key angle");
}

#[test]
fn scenario_04_the_cell_stays_in_the_frame_as_it_turns() {
    // The frame less twice the tolerance, turned by up to that either way.
    for (frame, turn, cell) in [
        ([45.1, 30.0], 0.0, [42.1, 27.0]),
        ([45.1, 30.0], 2.0, [41.2, 25.5]),
        ([45.1, 30.0], 5.0, [40.1, 23.5]),
        ([45.1, 30.0], 10.0, [39.1, 20.5]),
        ([45.1, 30.0], 15.0, [38.8, 17.5]),
        ([45.1, 30.0], 20.0, [39.4, 14.3]),
        ([45.1, 30.0], 30.0, [27.0, 15.5]),
        ([45.1, 30.0], 45.0, [19.0, 19.0]),
        ([45.1, 30.0], 80.0, [19.0, 19.0]),
        ([30.0, 45.1], 10.0, [20.5, 39.1]),
        ([180.0, 120.0], 0.0, [168.0, 108.0]),
        ([3.0, 2.0], 45.0, [1.0, 1.0]),
    ] {
        for turn in [turn, -turn] {
            assert_eq!(grid::cell(frame, turn), cell, "{frame:?} turned {turn}");
        }
    }
}

/// A simulated console on `folder`, with its imaging camera and a typed focal
/// length, which is not a measured scale.
async fn console(folder: &Path) -> Router {
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(folder.join("session.json")).unwrap())
        .with_simulation(live::START, SimulationTransport::Memory)
        .await
        .unwrap()
        .with_live()
        .with_imaging(folder.join("imaging"))
        .with_focal_length_mm(1800.0)
        .with_imaging_run()
        .with_imaging_plan_file(folder.join("imaging-plan.json"));
    let app = finder::router(state);
    until(&app, "/api/imaging", |view| view["state"] == "ready").await;
    app
}

/// A console on `folder` whose scope node has no imaging camera: the node
/// serves none, so the console describes no camera.
async fn console_without_a_camera(folder: &Path) -> Router {
    let sim = live::sim();
    let node =
        Arc::new(SimNode::without_imaging(sim.clone(), "test-token", Default::default()).unwrap());
    let session = Session::with_state_file(folder.join("session.json")).unwrap();
    let paired = json!({"node":{"address":"scope.local:50051","token":"test-token"}});
    session
        .edit(serde_json::from_value(paired).unwrap(), live::START)
        .unwrap();
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(live::transport(node))
        .with_live()
        .with_imaging(folder.join("imaging"))
        .with_imaging_run()
        .with_imaging_plan_file(folder.join("imaging-plan.json"));
    let app = finder::router(state);
    let view = until(&app, "/api/imaging", |view| view["state"] == "no_service").await;
    assert!(view.get("camera").is_none(), "{view}");
    app
}

async fn put(app: &Router, body: &Value) -> (u16, Value) {
    let (status, answer) = live::request(app, "PUT", PLAN, body.clone()).await;
    (status.as_u16(), answer)
}

#[tokio::test(start_paused = true)]
async fn scenario_05_without_a_step_the_measured_frame_spaces_the_panels() {
    let scratch = Scratch::new("imaging-plan-mosaic");
    let body = json!({"items":[
        {"target":"M42","mosaic":{"columns":3,"rows":3},"duration_s":1200}
    ]});

    let app = console(&scratch.0).await;
    let (status, answer) = put(&app, &body).await;
    assert_eq!((status, &answer["error"]), (400, &json!(UNKNOWN_SIZE)));
    let (status, plan) = live::request(&app, "GET", PLAN, Value::Null).await;
    assert_eq!((status.as_u16(), plan), (200, Value::Null));
    let (_, imaging) = live::request(&app, "GET", "/api/imaging", Value::Null).await;
    let camera = &imaging["camera"];
    drop(app);

    // 1236 × 822 pixels at 2.197″ is 45.3′ by 30.1′.
    let relation = json!({
        "format":"imaging-relation/1",
        "camera":{"model":camera["model"],"serial":camera["serial"],"width":1236,
            "height":822,"pixel_um":camera["pixel_um"]},
        "scale":{"arcsec_per_px":2.197,"frame_id":1,"at":live::START}
    });
    let folder = scratch.0.join("imaging");
    std::fs::create_dir_all(&folder).unwrap();
    std::fs::write(folder.join("relation.json"), relation.to_string()).unwrap();

    // With no turn kept the frame may lie at any angle: its squares are 19.1′ a side.
    let squares = json!({"angle_deg":0,"step_arcmin":[19.1,19.1],"fixed":false});
    let app = console(&scratch.0).await;
    let (status, view) = put(&app, &body).await;
    assert_eq!(status, 200, "{view}");
    assert_eq!(view["mosaics"][0]["grid"], squares, "{view}");
    drop(app);

    let app = console_without_a_camera(&scratch.0).await;
    let (status, view) = put(&app, &body).await;
    assert_eq!(status, 200, "{view}");
    assert_eq!(view["mosaics"][0]["grid"], squares, "{view}");
    drop(app);

    // With no camera and nothing kept, the size is not known.
    std::fs::remove_file(folder.join("relation.json")).unwrap();
    let app = console_without_a_camera(&scratch.0).await;
    let (status, answer) = put(&app, &body).await;
    assert_eq!((status, &answer["error"]), (400, &json!(UNKNOWN_SIZE)));
}

struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
}

impl Rig {
    /// Scripted parts at console time `at`, their plan kept in `file` when given.
    fn load(file: Option<&Path>, at: f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(at)));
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
        let items = plan::validate(&json!({ "items": items })).unwrap();
        self.plan.set(items).unwrap();
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    async fn until(&self, at: f64) {
        let left = at - self.clock.now();
        assert!(left >= 0.0);
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }
}

fn saved(file: &Path) -> Value {
    serde_json::from_slice(&std::fs::read(file).unwrap()).unwrap()
}

#[tokio::test(start_paused = true)]
async fn scenario_06_the_view_groups_the_panels_of_each_mosaic() {
    let scratch = Scratch::new("imaging-plan-mosaic-view");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::load(Some(&file), T);
    rig.set(json!([
        {"target":"M45","duration_s":3600},
        mosaic_of(3, 1, json!({"mosaic":{"leave_out":[1]}}))
    ]));
    let view = rig.view();
    let items = view["items"].as_array().unwrap();
    assert_eq!(items.len(), 3, "{view}");
    assert!(items[0].get("panel").is_none(), "{view}");
    assert_eq!(items[1]["panel"], json!({"mosaic":0,"number":2}));
    assert_eq!(items[2]["panel"], json!({"mosaic":0,"number":3}));

    let mosaics = view["mosaics"].as_array().unwrap();
    assert_eq!(mosaics.len(), 1, "{view}");
    assert_eq!(mosaics[0]["name"], "M42");
    assert_eq!(mosaics[0]["columns"], 3);
    assert_eq!(mosaics[0]["rows"], 1);
    assert_eq!(mosaics[0]["step_arcmin"], 19);
    assert_eq!(mosaics[0]["covers_arcmin"], json!([57, 19]));
    assert_eq!(mosaics[0]["panels"], json!([null, 1, 2]));
    let again = read(mosaics[0]["request"].clone());
    assert_eq!(
        panels(&again),
        [
            ("M42", Share::Time(1200.0)),
            ("M42 19' W", Share::Time(1200.0))
        ]
    );

    // A second mosaic has its own entry, and its request keeps half and subs.
    rig.set(json!([
        mosaic_of(2, 1, json!({})),
        {"target":"NGC 7000","subs":101,"keep_subs":false,
            "mosaic":{"columns":2,"rows":1,"step_arcmin":19,"half":[2]}}
    ]));
    let view = rig.view();
    assert_eq!(view["items"][2]["panel"], json!({"mosaic":1,"number":1}));
    assert_eq!(view["mosaics"][0]["panels"], json!([0, 1]));
    assert_eq!(view["mosaics"][1]["panels"], json!([2, 3]));
    let again = read(view["mosaics"][1]["request"].clone());
    assert_eq!(
        panels(&again),
        [
            ("NGC 7000 9.5' E", Share::Subs(101)),
            ("NGC 7000 9.5' W", Share::Subs(51)),
        ]
    );
    assert!(again.iter().all(|item| !item.keep_subs));

    rig.set(json!([{"target":"M45","duration_s":3600}]));
    let view = rig.view();
    assert!(view.get("mosaics").is_none(), "{view}");
    assert!(view["items"][0].get("panel").is_none(), "{view}");
    let file = saved(&file);
    assert!(file.get("mosaics").is_none(), "{file}");
    assert!(file["items"][0].get("panel").is_none(), "{file}");
}

/// A run that stacks for its 600 s share and saves its stack.
fn saves() -> Scripted {
    Scripted::Ends {
        lead_s: 120.0,
        stack_s: 600.0,
        reason: "duration_limit",
        subs: 60,
        saved: true,
    }
}

fn two_panels() -> Value {
    json!([mosaic_of(2, 1, json!({"duration_s":600}))])
}

#[tokio::test(start_paused = true)]
async fn scenario_07_the_panels_are_imaged_one_after_another() {
    let rig = Rig::load(None, T);
    rig.set(two_panels());
    rig.script.push(saves());
    rig.script.push(saves());
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 1500.0).await;
    assert_eq!(
        rig.script.calls(),
        [
            "start M42 9.5' E duration_s=600 keep_subs=true",
            "start M42 9.5' W duration_s=600 keep_subs=true",
            "track_off",
            "rest 16 0",
            "cooler_off",
        ]
    );
    let view = rig.view();
    assert_eq!(view["items"][0]["done"], true, "{view}");
    assert_eq!(view["items"][1]["done"], true, "{view}");
    assert_eq!(view["state"], "ended");
    assert_eq!(view["ended"]["reason"], "done");
    assert_eq!(view["ended"]["rested"], true);
}

#[tokio::test(start_paused = true)]
async fn scenario_08_a_restart_keeps_the_mosaic_and_the_stacking_done() {
    let scratch = Scratch::new("imaging-plan-mosaic-restart");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::load(Some(&file), T);
    rig.set(two_panels());
    rig.script.push(saves());
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    // The second run starts about T+721 and has stacked 200 s by T+1041.
    rig.until(T + 1041.0).await;
    let before = rig.view();
    assert_eq!(before["items"][0]["done"], true, "{before}");
    assert_eq!(before["current"]["target"], "M42 9.5' W", "{before}");
    let kept = saved(&file)["current"]["stacked_s"].as_f64().unwrap();
    assert!((140.0..=200.0).contains(&kept), "{kept}");
    drop(rig);

    let rig = Rig::load(Some(&file), T + 1041.0);
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    let view = rig.view();
    assert_eq!(view["mosaics"], before["mosaics"], "{view}");
    assert_eq!(view["items"][0]["done"], true, "{view}");
    assert_eq!(view["items"][1]["panel"], json!({"mosaic":0,"number":2}));
    rig.until(T + 1105.0).await;
    let calls = rig.script.calls();
    let asked: Vec<_> = calls
        .iter()
        .filter_map(|call| call.strip_prefix("start "))
        .collect();
    let [asked] = asked[..] else {
        panic!("one start after the restart: {calls:?}");
    };
    let seconds: f64 = asked
        .strip_prefix("M42 9.5' W duration_s=")
        .and_then(|rest| rest.strip_suffix(" keep_subs=true"))
        .unwrap_or_else(|| panic!("{asked}"))
        .parse()
        .unwrap();
    assert!((400.0..=460.0).contains(&seconds), "{seconds}");
}
