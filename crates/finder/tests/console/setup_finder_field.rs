//! 075 US5: the simulator's field and eyepiece pixel are independent oracles.
//! Aim positions allow 1 px; the pinhole scales allow 0.01 arcsec/px. Words,
//! retained aims, file keys and reading counts compare exactly. Time is injected.

use crate::{
    finder_focus_hold::until,
    setup_kind::seed,
    support::{live, Scratch},
};
use axum::Router;
use finder::{
    imaging::simulated::SimulatedSolver, samples::Samples, session::Session,
    simulate::SimulationTransport, AppState,
};
use serde_json::{json, Value};
use std::{fs, path::Path, sync::Arc, time::Duration};

const EARLIER: f64 = live::START - 3.0 * 86_400.0;
const REASON: &str =
    "The finder camera's scale changed from 29.8″ to 37.3″ a pixel since the aim point was set";

struct Console {
    app: Router,
    state: AppState,
}

async fn console_at(folder: &Path, start: f64) -> Console {
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(folder.join("session.json")).unwrap())
        .with_simulation(start, SimulationTransport::Memory)
        .await
        .unwrap();
    let solver = Arc::new(SimulatedSolver::new(state.simulator().unwrap()));
    let state = state
        .with_live()
        .with_imaging(folder.join("imaging"))
        .with_imaging_solver(solver)
        .with_focal_length_mm(1800.0)
        .with_imaging_run();
    Console {
        app: finder::router(state.clone()),
        state,
    }
}

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (code, value) = live::request(app, method, path, body).await;
    assert_eq!(code, 200, "{path}: {value}");
    value
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

async fn act(app: &Router, action: &str) -> Value {
    ok(
        app,
        "POST",
        "/api/setup/steps/line_up",
        json!({"action":action}),
    )
    .await
}

fn line_up(value: &Value) -> &Value {
    value["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == "line_up")
        .unwrap()
}

fn file(folder: &Path, name: &str) -> Value {
    serde_json::from_slice(&fs::read(folder.join(name)).unwrap()).unwrap()
}

fn scale_is(value: &Value, expected: f64) {
    assert!(
        (value.as_f64().expect("aim's saved scale") - expected).abs() <= 0.01,
        "scale {value}, expected {expected}"
    );
}

fn aim_is(value: &Value, x: f64) {
    let aim = &value["aim"];
    assert!(
        (aim["x"].as_f64().unwrap() - x).hypot(aim["y"].as_f64().unwrap() - 420.0) <= 1.0,
        "aim {aim}, expected ({x}, 420)"
    );
}

fn no_redo(folder: &Path) {
    assert!(file(folder, "session.json")["setup"]["redos"]
        .get("line_up")
        .is_none());
}

async fn ready(app: &Router) {
    until(app, "/api/imaging", |v| v["state"] == "ready").await;
    until(app, "/api/session", |v| {
        v["pointing"]["source"] == "live" && v["model"]["syncs"].as_u64().unwrap_or(0) > 0
    })
    .await;
}

async fn solve(app: &Router) -> Value {
    let taken = ok(app, "POST", "/api/imaging/frame", Value::Null).await;
    let id = &taken["frame"]["id"];
    until(app, "/api/imaging", |v| {
        &v["frame"]["id"] == id && v["frame"]["state"] == "saved"
    })
    .await;
    ok(app, "POST", "/api/imaging/solve", Value::Null).await;
    let solved = until(app, "/api/imaging", |v| {
        &v["solve"]["frame_id"] == id && v["solve"]["state"] != "solving"
    })
    .await;
    assert_eq!(solved["solve"]["state"], "solved", "{solved}");
    solved
}

fn optics(console: &Console, fov_deg: f64, x: f64) {
    let sim = console.state.simulator().unwrap();
    sim.set_optics(simulator::Optics {
        fov_deg,
        eyepiece_px: (x, 420.0),
        ..sim.optics()
    });
}

/// Only saved files cross the night boundary. Three actual earlier solves
/// establish the window and its aim; tonight's optics change before any reads.
async fn kept_rig(folder: &Path, field: f64, x: f64, legacy: bool) -> (Console, Value) {
    seed(folder, true);
    let old = console_at(folder, EARLIER).await;
    ok(
        &old.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind":"imaging"}),
    )
    .await;
    ready(&old.app).await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    for _ in 0..3 {
        assert_eq!(
            solve(&old.app).await["relation"]["last"]["outcome"],
            "measured"
        );
    }
    let previous = get(&old.app, "/api/session").await;
    aim_is(&previous, 700.0);
    drop(old);
    if legacy {
        let mut saved = file(folder, "session.json");
        saved["setup"]
            .as_object_mut()
            .unwrap()
            .remove("aim_finder_arcsec_per_px");
        fs::write(folder.join("session.json"), saved.to_string()).unwrap();
        let stored = file(folder, "imaging/relation.json");
        let mut scales: Vec<_> = stored["readings"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v["finder_arcsec_per_px"].as_f64().unwrap())
            .collect();
        scales.sort_by(f64::total_cmp);
        assert_eq!(scales.len(), 3);
        scale_is(&json!(scales[1]), 29.78);
    }
    let tonight = console_at(folder, live::START).await;
    optics(&tonight, field, x);
    ready(&tonight.app).await;
    (tonight, previous["aim"].clone())
}

/// S1 / FR-025: the read re-opens only the view, with the same legacy fallback.
#[tokio::test(start_paused = true)]
async fn changed_scale_reopens_without_changing_the_aim_or_recording_a_redo() {
    for legacy in [false, true] {
        let scratch = Scratch::new("finder-field-reopen");
        let (console, aim) = kept_rig(&scratch.0, 15.0, 750.0, legacy).await;
        let setup = get(&console.app, "/api/setup").await;
        assert_eq!(line_up(&setup)["state"], "not_done");
        assert_eq!(line_up(&setup)["reason"], REASON);
        assert_eq!(get(&console.app, "/api/session").await["aim"], aim);
        no_redo(&scratch.0);
    }
}

/// S2 / FR-024,026: both a large displacement and a sub-10″ one must apply
/// the first new-scale reading, without turning it into contrary 120″ evidence.
#[tokio::test(start_paused = true)]
async fn first_new_scale_reading_replaces_the_window_whatever_its_distance() {
    let mut applied_scales = Vec::new();
    let mut reading_scales = Vec::new();
    for x in [750.0, 700.0] {
        let scratch = Scratch::new("finder-field-replace");
        let (console, _) = kept_rig(&scratch.0, 15.0, x, false).await;
        let app = &console.app;
        assert!(get(app, "/api/session").await.get("track").is_none());
        tokio::time::sleep(Duration::from_secs(5)).await;
        let solved = solve(app).await;
        assert_eq!(solved["relation"]["last"]["outcome"], "measured");
        let stored = file(&scratch.0, "imaging/relation.json");
        let readings = stored["readings"].as_array().unwrap();
        assert_eq!(readings.len(), 1);
        assert_eq!(readings[0]["frame_id"], solved["solve"]["frame_id"]);
        assert!(stored.get("set_aside").is_none());
        aim_is(&get(app, "/api/session").await, x);
        applied_scales
            .push(file(&scratch.0, "session.json")["setup"]["aim_finder_arcsec_per_px"].clone());
        reading_scales.push(readings[0]["finder_arcsec_per_px"].clone());
        let setup = get(app, "/api/setup").await;
        assert_eq!(line_up(&setup)["state"], "done");
        assert_eq!(line_up(&setup)["reason"], Value::Null);
        no_redo(&scratch.0);
    }
    assert_eq!(applied_scales, reading_scales);
}

/// S3 / FR-023,029: Track holds a distant reading and its new scale until
/// the first live solve with Track off; the scale reason itself records nothing.
#[tokio::test(start_paused = true)]
async fn track_holds_the_new_scale_aim_until_a_new_live_pointing_with_track_off() {
    let scratch = Scratch::new("finder-field-held");
    let (console, aim) = kept_rig(&scratch.0, 15.0, 750.0, false).await;
    let app = &console.app;
    ok(app, "POST", "/api/track", json!({"on":true})).await;
    until(app, "/api/session", |v| v["track"]["state"] == "tracking").await;
    until(app, "/api/imaging", |v| v["steering"]["steady"] == true).await;
    // Let the 10 s fitting reach clear the GoTo that started Track.
    tokio::time::sleep(Duration::from_secs(11)).await;
    let solved = solve(app).await;
    assert_eq!(solved["relation"]["held"], true, "{solved}");
    let held = get(app, "/api/session").await;
    assert_eq!(held["aim"], aim);
    let setup = get(app, "/api/setup").await;
    assert_eq!(line_up(&setup)["state"], "not_done");
    assert_eq!(line_up(&setup)["reason"], REASON);
    no_redo(&scratch.0);
    scale_is(
        &file(&scratch.0, "session.json")["setup"]["aim_finder_arcsec_per_px"],
        29.78,
    );
    ok(app, "POST", "/api/track", json!({"on":false})).await;
    let after = until(app, "/api/session", |v| {
        v["pointing"]["source"] == "live"
            && v["pointing"]["seq"].as_u64() > held["pointing"]["seq"].as_u64()
    })
    .await;
    aim_is(&after, 750.0);
    scale_is(
        &file(&scratch.0, "session.json")["setup"]["aim_finder_arcsec_per_px"],
        37.30,
    );
    assert_eq!(line_up(&get(app, "/api/setup").await)["state"], "done");
}

/// S4: a 3.4% scale change is inside the specified 5% tolerance.
#[tokio::test(start_paused = true)]
async fn a_nearby_scale_keeps_the_earlier_aim_done() {
    let scratch = Scratch::new("finder-field-nearby");
    let (console, _) = kept_rig(&scratch.0, 12.4, 700.0, false).await;
    let setup = get(&console.app, "/api/setup").await;
    assert_eq!(line_up(&setup)["state"], "done");
    assert_eq!(line_up(&setup)["kept"]["what"], "aim_point");
    assert_eq!(line_up(&setup)["reason"], Value::Null);
}

async fn tap(console: &Console) {
    let mut events = console.state.live().unwrap().subscribe();
    loop {
        let report = live::event(&mut events).await;
        if let Some(id) = report.preview_seq {
            if id != report.frame_id {
                continue;
            }
            let star = report.report.detected[0];
            ok(
                &console.app,
                "POST",
                "/api/aim",
                json!({"frame_id":id,"x":star[0],"y":star[1]}),
            )
            .await;
            return;
        }
    }
}

/// S5 / FR-023: taps remember the latest live scale; forgetting drops it.
#[tokio::test(start_paused = true)]
async fn tapping_at_each_scale_records_it_and_forgetting_the_aim_removes_it() {
    let scratch = Scratch::new("finder-field-tap");
    seed(&scratch.0, true);
    let console = console_at(&scratch.0, live::START).await;
    let app = &console.app;
    ok(app, "PUT", "/api/setup/kind", json!({"kind":"visual"})).await;
    ready(app).await;
    tap(&console).await;
    scale_is(
        &file(&scratch.0, "session.json")["setup"]["aim_finder_arcsec_per_px"],
        29.78,
    );
    let before = get(app, "/api/session").await;
    optics(&console, 15.0, 700.0);
    until(app, "/api/session", |v| {
        v["pointing"]["source"] == "live"
            && v["pointing"]["seq"].as_u64() > before["pointing"]["seq"].as_u64()
            && v["pointing"]["frame"]["camera"]["fov"]
                .as_f64()
                .is_some_and(|fov| (fov.to_degrees() - 15.0).abs() < 0.01)
    })
    .await;
    let setup = get(app, "/api/setup").await;
    assert_eq!(line_up(&setup)["state"], "not_done");
    assert_eq!(line_up(&setup)["reason"], REASON);
    tap(&console).await;
    scale_is(
        &file(&scratch.0, "session.json")["setup"]["aim_finder_arcsec_per_px"],
        37.30,
    );
    assert_eq!(line_up(&get(app, "/api/setup").await)["state"], "done");
    ok(app, "POST", "/api/setup/reset", json!({"what":"aim_point"})).await;
    assert!(file(&scratch.0, "session.json")["setup"]
        .get("aim_finder_arcsec_per_px")
        .is_none());
}

/// S6 / FR-027: evidence refuses Keep, but Keep may undo the observer's own
/// Redo, bringing back its original scale and therefore its scale reason.
#[tokio::test(start_paused = true)]
async fn keep_refuses_scale_evidence_and_undoes_only_the_observers_redo() {
    let scratch = Scratch::new("finder-field-keep");
    let (console, aim) = kept_rig(&scratch.0, 15.0, 750.0, false).await;
    let app = &console.app;
    let (code, error) = live::request(
        app,
        "POST",
        "/api/setup/steps/line_up",
        json!({"action":"keep"}),
    )
    .await;
    assert_eq!(code, 409);
    assert_eq!(error["error"], "only tonight's result closes line_up now");
    act(app, "redo").await;
    let saved = file(&scratch.0, "session.json");
    let stash = &saved["setup"]["set_aside_aim"];
    scale_is(&stash["aim_finder_arcsec_per_px"], 29.78);
    assert_eq!(stash["x"], aim["x"]);
    assert_eq!(stash["y"], aim["y"]);
    assert!(saved["setup"].get("aim_finder_arcsec_per_px").is_none());
    let kept = act(app, "keep").await;
    assert_eq!(line_up(&kept)["state"], "not_done");
    assert_eq!(line_up(&kept)["reason"], REASON);
    assert_eq!(get(app, "/api/session").await["aim"], aim);
    scale_is(
        &file(&scratch.0, "session.json")["setup"]["aim_finder_arcsec_per_px"],
        29.78,
    );
    no_redo(&scratch.0);
}

/// S7 / FR-028: the owner's exact words belong to the measured aim section.
#[test]
fn readme_describes_the_scale_drop_and_line_up_rule() {
    let readme = include_str!("../../README.md");
    let section = readme
        .split("### The measured aim point")
        .nth(1)
        .unwrap()
        .split("\n##")
        .next()
        .unwrap()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    for words in [
        "An aim reading made at a finder camera scale more than 5% from the newest one held drops everything held and hands its aim point to the session whatever its distance",
        "`line_up` is not done while the finder camera's scale differs by more than 5% from the scale the aim point was set at",
    ] {
        assert!(section.contains(words), "measured aim section lacks {words}");
    }
}
