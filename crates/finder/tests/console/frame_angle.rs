//! 101 US1: after any solved imaging photo the console knows how the camera's frame lies:
//! the turn of the frame's up against the tube's up, kept beside the scale in
//! `relation.json`. Oracles: the simulator's camera angle against its tube (17°, then
//! 47°), hand-written `relation.json` files, the frame's own start and exposure, the
//! spec's literal rules and two values read back from the same console.

use std::{
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};

use axum::{http::StatusCode, Router};
use finder::{
    imaging::{
        self,
        relation::{self, CameraId, Relation},
        simulated::SimulatedSolver,
    },
    samples::Samples,
    session::Session,
    AppState,
};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{
    mount::{MountConfig, SimMount},
    ImagingOptics, Optics, SimNode, Simulator, Site, VirtualClock,
};

use crate::support::{live, Scratch};

/// The scenarios' simulator: the mount's base level, the eyepiece in the finder camera's
/// middle column, the imaging camera turned 17° against the tube.
fn sim() -> Simulator {
    let sim = Simulator::new(
        live::DB.clone(),
        Site::default(),
        VirtualClock::new(live::START),
    );
    sim.set_optics(Optics {
        eyepiece_px: (728.0, 420.0),
        ..Optics::default()
    });
    let level = MountConfig {
        base_tilt_deg: 0.0,
        ..MountConfig::default()
    };
    sim.connect_mount(SimMount::with_config(sim.clock().clone(), level));
    sim.push_to(50.0, 120.0);
    assert_eq!(sim.imaging_optics().angle_deg, 17.0);
    sim
}

/// The node's routes over a fresh duplex for each connection.
fn duplex(node: &Arc<SimNode>) -> finder::link::Transport {
    let node = node.clone();
    finder::link::Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            let service = node.service();
            tokio::spawn(async move {
                memory::serve_routes_on(server, service.routes())
                    .await
                    .unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    })
}

struct Rig {
    app: Router,
    sim: Simulator,
    imaging: Arc<imaging::Imaging>,
    root: PathBuf,
}

/// A console over `sim` on the imaging folder `root`, with a site at 40° north or none,
/// once its imaging camera is ready.
async fn console(sim: &Simulator, root: &Path, sited: bool) -> Rig {
    let node = Arc::new(
        SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500)),
    );
    let session = Session::default();
    let mut edit = json!({"node": {"address": "scope.local:1", "token": "test-token"}});
    if sited {
        edit["site"] = json!({"lat_deg": 40, "lon_deg": -75});
    }
    session
        .edit(serde_json::from_value(edit).unwrap(), live::START)
        .unwrap();
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(duplex(&node))
        .with_live()
        .with_imaging(root);
    let imaging = state.imaging().expect("the rig takes imaging frames");
    let solver = Arc::new(SimulatedSolver::new(sim.clone()));
    let state = state.with_imaging_solver(solver);
    let rig = Rig {
        app: finder::router(state),
        sim: sim.clone(),
        imaging,
        root: root.to_path_buf(),
    };
    wait(&rig.app, "/api/imaging", |view| view["state"] == "ready").await;
    rig
}

async fn get(app: &Router, path: &str) -> Value {
    let (status, value) = live::request(app, "GET", path, json!(null)).await;
    assert_eq!(status, StatusCode::OK, "{value}");
    value
}

async fn post(app: &Router, path: &str, body: Value) -> Value {
    let (status, value) = live::request(app, "POST", path, body).await;
    assert_eq!(status, StatusCode::OK, "{value}");
    value
}

/// Read `path` every 100 ms until `done` holds, for at most 300 s.
async fn wait(app: &Router, path: &str, done: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..3000 {
        let view = get(app, path).await;
        if done(&view) {
            return view;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!(
        "{path} never reached the awaited state: {}",
        get(app, path).await
    );
}

/// Wait for the finder camera's live pointing near a height and direction, and 5 s more,
/// so that the solve's hint is from there. Without a site the pointing has neither.
async fn pointed(rig: &Rig, alt: f64, az: f64) {
    wait(&rig.app, "/api/session", |session| {
        let pointing = &session["pointing"];
        pointing["source"] == "live"
            && pointing["alt_deg"]
                .as_f64()
                .is_none_or(|seen| (seen - alt).abs() < 2.0)
            && pointing["az_deg"]
                .as_f64()
                .is_none_or(|seen| apart(seen, az).abs() < 4.0)
    })
    .await;
    tokio::time::sleep(Duration::from_secs(5)).await;
}

/// One frame taken, saved and solved: the imaging view once the solve has ended.
async fn solve_frame(rig: &Rig) -> Value {
    let id = post(&rig.app, "/api/imaging/frame", json!(null)).await["frame"]["id"].clone();
    wait(&rig.app, "/api/imaging", |view| {
        view["frame"]["id"] == id && view["frame"]["state"] == "saved"
    })
    .await;
    post(&rig.app, "/api/imaging/solve", json!(null)).await;
    let view = wait(&rig.app, "/api/imaging", |view| {
        view["solve"]["frame_id"] == id && view["solve"]["state"] != "solving"
    })
    .await;
    assert_eq!(view["solve"]["state"], json!("solved"), "{}", view["solve"]);
    view
}

/// Push the telescope there and solve a frame.
async fn solve_at(rig: &Rig, alt: f64, az: f64) -> Value {
    rig.sim.push_to(alt, az);
    pointed(rig, alt, az).await;
    solve_frame(rig).await
}

/// `a` less `b` the nearer way around.
fn apart(a: f64, b: f64) -> f64 {
    (a - b + 180.0).rem_euclid(360.0) - 180.0
}

fn assert_turn(view: &Value, expected: f64) {
    let relation = &view["relation"];
    let turn = relation["turn_deg"]
        .as_f64()
        .unwrap_or_else(|| panic!("no turn_deg: {relation}"));
    assert!((0.0..360.0).contains(&turn), "{turn}");
    assert!(
        apart(turn, expected).abs() <= 0.3,
        "turn_deg {turn}, not {expected}"
    );
}

fn file(root: &Path) -> Value {
    serde_json::from_slice(&std::fs::read(root.join("relation.json")).unwrap()).unwrap()
}

/// The simulator's imaging camera, as `relation.json` names it.
fn camera_id() -> CameraId {
    CameraId {
        model: "simulated imaging camera".into(),
        serial: Some("SIM-0001".into()),
        width: 1236,
        height: 822,
        pixel_um: 19.12,
    }
}

/// A `relation.json` written by hand for that camera, with a scale and `turn`'s keys. The
/// scale is near the simulator's own, so that a solve hinted by it is not refused.
fn write_file(root: &Path, turn: Value) {
    let mut file = json!({
        "format": "imaging-relation/1",
        "camera": camera_id(),
        "scale": {"arcsec_per_px": 2.2, "frame_id": 7, "at": 1_768_000_000.0},
    });
    for (key, value) in turn.as_object().unwrap() {
        file[key] = value.clone();
    }
    std::fs::create_dir_all(root).unwrap();
    std::fs::write(
        root.join("relation.json"),
        serde_json::to_vec(&file).unwrap(),
    )
    .unwrap();
}

/// Scenario 3: the console after a solve at 50°, 120° and one at 60°, 200°, each checked
/// there.
async fn scenario_3(root: &Path) -> Rig {
    let sim = sim();
    let rig = console(&sim, root, true).await;
    let mut ups = Vec::new();
    for (alt, az) in [(50.0, 120.0), (60.0, 200.0)] {
        let view = solve_at(&rig, alt, az).await;
        ups.push(view["solve"]["up_east_of_north_deg"].as_f64().unwrap());
        assert_turn(&get(&rig.app, "/api/imaging").await, 17.0);
        // FR-002: the time it was measured is the middle of the exposure.
        let frame = &view["frame"];
        let middle =
            frame["start"].as_f64().unwrap() + frame["exposure_ms"].as_f64().unwrap() / 2000.0;
        let at = file(&rig.root)["turn_at"].as_f64().unwrap();
        assert!((at - middle).abs() < 1e-6, "turn_at {at}, middle {middle}");
    }
    assert!(
        apart(ups[0], ups[1]).abs() > 20.0,
        "the two solves' up east of north: {ups:?}"
    );
    rig
}

/// US1-S3: after each of two solves the turn is the camera's 17°, though the frames' up
/// east of north differ by more than 20°.
#[tokio::test(start_paused = true)]
async fn each_solve_tells_how_the_camera_is_turned_against_the_tube() {
    let scratch = Scratch::new("frame-angle-s3");
    let rig = scenario_3(&scratch.0.join("imaging")).await;
    let view = get(&rig.app, "/api/imaging").await;
    assert_eq!(file(&rig.root)["turn_deg"], view["relation"]["turn_deg"]);
}

/// US1-S4: a new console on the same folder gives the same turn before any solve.
#[tokio::test(start_paused = true)]
async fn a_new_console_on_the_folder_has_the_turn_before_any_solve() {
    let scratch = Scratch::new("frame-angle-s4");
    let root = scratch.0.join("imaging");
    let first = scenario_3(&root).await;
    let kept = get(&first.app, "/api/imaging").await["relation"]["turn_deg"]
        .as_f64()
        .expect("a turn");
    drop(first);
    let second = console(&sim(), &root, true).await;
    let view = get(&second.app, "/api/imaging").await;
    assert!(view.get("solve").is_none(), "{view}");
    assert_eq!(view["relation"]["turn_deg"].as_f64(), Some(kept), "{view}");
}

/// US1-S5 / FR-003: a file written before this story, with a scale and no turn, is read
/// as it was.
#[tokio::test(start_paused = true)]
async fn an_older_file_keeps_its_scale_and_has_no_turn() {
    let scratch = Scratch::new("frame-angle-s5");
    let root = scratch.0.join("imaging");
    write_file(&root, json!({}));
    let rig = console(&sim(), &root, true).await;
    let view = get(&rig.app, "/api/imaging").await;
    assert_eq!(
        view["relation"]["scale"],
        json!({"arcsec_per_px": 2.2, "frame_id": 7, "at": 1_768_000_000.0}),
        "{view}"
    );
    assert!(view["relation"].get("turn_deg").is_none(), "{view}");
}

/// US1-S6: after the camera is turned to 47°, one more solve tells it.
#[tokio::test(start_paused = true)]
async fn a_camera_turned_to_47_degrees_is_told_by_the_next_solve() {
    let scratch = Scratch::new("frame-angle-s6");
    let rig = scenario_3(&scratch.0.join("imaging")).await;
    rig.sim.set_imaging_optics(ImagingOptics {
        angle_deg: 47.0,
        ..rig.sim.imaging_optics()
    });
    solve_frame(&rig).await;
    assert_turn(&get(&rig.app, "/api/imaging").await, 47.0);
    assert!(apart(file(&rig.root)["turn_deg"].as_f64().unwrap(), 47.0).abs() <= 0.3);
}

/// US1-S7: with no site a solve gives a scale and no turn.
#[tokio::test(start_paused = true)]
async fn without_a_site_a_solve_gives_a_scale_and_no_turn() {
    let scratch = Scratch::new("frame-angle-s7");
    let rig = console(&sim(), &scratch.0.join("imaging"), false).await;
    pointed(&rig, 50.0, 120.0).await;
    solve_frame(&rig).await;
    let view = get(&rig.app, "/api/imaging").await;
    assert!(
        view["relation"]["scale"]["arcsec_per_px"].is_f64(),
        "{view}"
    );
    assert!(view["relation"].get("turn_deg").is_none(), "{view}");
    let file = file(&rig.root);
    assert!(
        file.get("turn_deg").is_none() && file.get("turn_at").is_none(),
        "{file}"
    );
}

/// FR-002: without a site the turn stored before stays, while the scale is measured anew.
#[tokio::test(start_paused = true)]
async fn without_a_site_the_turn_stored_before_stays() {
    let scratch = Scratch::new("frame-angle-kept");
    let root = scratch.0.join("imaging");
    write_file(
        &root,
        json!({"turn_deg": 123.4, "turn_at": 1_768_000_000.0}),
    );
    let rig = console(&sim(), &root, false).await;
    pointed(&rig, 50.0, 120.0).await;
    solve_frame(&rig).await;
    let view = get(&rig.app, "/api/imaging").await;
    assert_eq!(view["relation"]["turn_deg"], json!(123.4), "{view}");
    assert_ne!(view["relation"]["scale"]["frame_id"], json!(7), "{view}");
    let file = file(&rig.root);
    assert_eq!(file["turn_deg"], json!(123.4), "{file}");
    assert_eq!(file["turn_at"], json!(1_768_000_000.0), "{file}");
}

/// US1-S8: forgetting the imaging scale forgets the turn, also for a new console.
#[tokio::test(start_paused = true)]
async fn forgetting_the_scale_forgets_the_turn() {
    let scratch = Scratch::new("frame-angle-s8");
    let root = scratch.0.join("imaging");
    let first = scenario_3(&root).await;
    first.imaging.forget_scale();
    let forgotten = |view: &Value| {
        assert!(view["relation"].get("scale").is_none(), "{view}");
        assert!(view["relation"].get("turn_deg").is_none(), "{view}");
    };
    forgotten(&get(&first.app, "/api/imaging").await);
    drop(first);
    let second = console(&sim(), &root, true).await;
    forgotten(&get(&second.app, "/api/imaging").await);
    let file = file(&root);
    assert!(
        file.get("turn_deg").is_none() && file.get("turn_at").is_none(),
        "{file}"
    );
}

/// FR-003: with no camera described, forgetting the readings keeps the turn in the file
/// and forgetting the scale drops it.
#[test]
fn the_file_form_keeps_the_turn_until_the_scale_is_forgotten() {
    let scratch = Scratch::new("frame-angle-file");
    let root = scratch.0.clone();
    write_file(&root, json!({"turn_deg": 12.5, "turn_at": 1_768_000_000.0}));
    let path = root.join("relation.json");
    Relation::new(path.clone()).forget_readings();
    assert_eq!(file(&root)["turn_deg"], json!(12.5));
    assert_eq!(file(&root)["turn_at"], json!(1_768_000_000.0));
    Relation::new(path.clone()).forget_scale();
    let after = file(&root);
    assert!(
        after.get("scale").is_none()
            && after.get("turn_deg").is_none()
            && after.get("turn_at").is_none(),
        "{after}"
    );
    assert!(relation::load(&path, &camera_id()).is_some(), "{after}");
}

/// FR-002: the file is written for the turn only when it differs by 0.1° or more, the
/// nearer way around, from the one it holds; the latest turn is held in memory.
#[test]
fn the_file_is_written_for_a_turn_a_tenth_of_a_degree_from_the_one_it_holds() {
    let scratch = Scratch::new("frame-angle-write");
    let root = scratch.0.clone();
    let path = root.join("relation.json");
    let mut relation = Relation::new(path);
    relation.describe(camera_id());
    let filed = |turn: f64, at: f64| {
        assert_eq!(file(&root)["turn_deg"], json!(turn));
        assert_eq!(file(&root)["turn_at"], json!(at));
    };
    relation.store_turn(359.96, 1.0);
    filed(359.96, 1.0);
    relation.store_turn(0.02, 2.0);
    filed(359.96, 1.0);
    assert_eq!(relation.turn(), Some((0.02, 2.0)));
    relation.store_turn(0.07, 3.0);
    filed(0.07, 3.0);
}

/// A stack over the console of scenario 3 that has added one photo.
async fn stacking(root: &Path) -> Rig {
    let rig = scenario_3(root).await;
    post(&rig.app, "/api/imaging/stack", json!({})).await;
    wait(&rig.app, "/api/imaging", |view| {
        view["stack"]["stacked"].as_u64() >= Some(1)
    })
    .await;
    rig
}

/// Wait until the stack has solved two more photos than the last: the first may have been
/// solved before the change.
async fn solved_anew(rig: &Rig) -> Value {
    let last = get(&rig.app, "/api/imaging").await["stack"]["last"]["frame_id"]
        .as_u64()
        .expect("a solved photo");
    wait(&rig.app, "/api/imaging", |view| {
        view["stack"]["last"]["frame_id"].as_u64() >= Some(last + 2)
    })
    .await
}

/// US1-S9: a stack's next photo tells a turned camera while the stack goes on, and leaves
/// the scale as it was.
#[tokio::test(start_paused = true)]
async fn a_running_stack_tells_a_turned_camera_and_keeps_the_scale() {
    let scratch = Scratch::new("frame-angle-s9");
    let rig = stacking(&scratch.0.join("imaging")).await;
    let scale = get(&rig.app, "/api/imaging").await["relation"]["scale"].clone();
    assert!(scale.is_object(), "{scale}");
    rig.sim.set_imaging_optics(ImagingOptics {
        angle_deg: 47.0,
        ..rig.sim.imaging_optics()
    });
    let view = solved_anew(&rig).await;
    assert_turn(&view, 47.0);
    assert_eq!(view["stack"]["state"], json!("stacking"), "{view}");
    assert_eq!(view["relation"]["scale"], scale, "{view}");
    assert!(apart(file(&rig.root)["turn_deg"].as_f64().unwrap(), 47.0).abs() <= 0.3);
}

/// FR-002: a photo the stack solves and does not stack tells the turn too: the telescope
/// is pushed a degree off the stack's field.
#[tokio::test(start_paused = true)]
async fn a_photo_the_stack_does_not_stack_tells_the_turn_too() {
    let scratch = Scratch::new("frame-angle-dropped");
    let rig = stacking(&scratch.0.join("imaging")).await;
    rig.sim.push_to(61.0, 200.0);
    rig.sim.set_imaging_optics(ImagingOptics {
        angle_deg: 47.0,
        ..rig.sim.imaging_optics()
    });
    let view = wait(&rig.app, "/api/imaging", |view| {
        view["stack"]["last"]["outcome"] == "off_field"
    })
    .await;
    assert_turn(&view, 47.0);
}
