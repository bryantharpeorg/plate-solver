//! 062 US7: saved timestamps, exact FR-020/021/022 words, and simulator optics
//! are independent oracles. Times compare exactly or within the solve span;
//! measured pixels allow 2 px and the evidence distance rounds to whole arcseconds.

use crate::{
    finder_focus_hold::{frames, restart, rig, until},
    setup_kind::{seed, sim_console},
    support::{live, Scratch},
};
use axum::Router;
use finder::{
    imaging::simulated::SimulatedSolver, samples::Samples, session::Session,
    simulate::SimulationTransport, AppState,
};
use serde_json::{json, Value};
use simulator::Optics;
use std::{fs, path::Path, sync::Arc, time::Duration};

const LINE_UP: &str =
    "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.";
const EARLIER: f64 = live::START - 3.0 * 86400.0;

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (code, body) = live::request(app, method, path, body).await;
    assert_eq!(code, 200, "{path}: {body}");
    body
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

async fn act(app: &Router, id: &str, action: &str) -> Value {
    ok(
        app,
        "POST",
        &format!("/api/setup/steps/{id}"),
        json!({"action":action}),
    )
    .await
}

fn step<'a>(body: &'a Value, id: &str) -> &'a Value {
    body["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == id)
        .unwrap()
}

fn saved(folder: &Path) -> Value {
    serde_json::from_slice(&fs::read(folder.join("session.json")).unwrap()).unwrap()
}

async fn synced(app: &Router) {
    until(app, "/api/session", |v| {
        v["model"]["syncs"].as_u64().unwrap_or(0) > 0
    })
    .await;
}

#[tokio::test(start_paused = true)]
async fn skipped_steps_pass_next_and_allow_goto_then_setup_reset_preserves_results() {
    let scratch = Scratch::new("setup-skip");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", "/api/setup/kind", json!({"kind":"visual"})).await;
    synced(&app).await;
    let skipped = act(&app, "line_up", "skip").await;
    assert_eq!(step(&skipped, "line_up")["state"], "skipped");
    assert_eq!(step(&skipped, "line_up")["reason"], LINE_UP);
    assert_eq!(step(&skipped, "line_up")["unavailable"], LINE_UP);
    assert_eq!(
        step(&act(&app, "line_up", "unskip").await, "line_up")["state"],
        "not_done"
    );
    act(&app, "line_up", "skip").await;
    // Skip the earlier unfinished steps so next must pass line_up as well.
    for id in ["finder_focus", "improve_goto"] {
        act(&app, id, "skip").await;
    }
    let setup = get(&app, "/api/setup").await;
    assert_eq!(setup["setup"]["next"], Value::Null);
    assert_eq!(setup["setup"]["counts"], json!({"done":2,"of":5}));
    assert_eq!(get(&app, "/api/session").await["target"]["id"], "NGC 1976");
    ok(&app, "POST", "/api/goto", Value::Null).await;
    assert_eq!(get(&app, "/api/session").await["goto"]["state"], "slewing");
    ok(&app, "POST", "/api/stop", Value::Null).await;
    until(&app, "/api/session", |v| v["goto"]["state"] == "halted").await;
    let before = get(&app, "/api/session").await;
    let reset = ok(&app, "POST", "/api/setup/reset", json!({"what":"setup"})).await;
    assert_eq!(step(&reset, "line_up")["state"], "not_done");
    let after = get(&app, "/api/session").await;
    for key in ["model", "site", "aim"] {
        assert_eq!(after[key], before[key], "{key}");
    }
    assert_eq!(after["target"]["id"], before["target"]["id"]);
    assert!(saved(&scratch.0)["setup"].get("skips").is_none());
}

#[tokio::test(start_paused = true)]
async fn earlier_site_and_tap_can_be_redone_or_kept_but_first_solve_is_never_kept() {
    let scratch = Scratch::new("setup-kept-tap");
    let rig = rig(&scratch.0, true);
    drop(rig.app);
    let mut stored = saved(&scratch.0);
    stored["aim"] = json!({"x":700,"y":420});
    stored["setup"] = json!({"kind":"visual","kind_set_at":EARLIER,
        "times":{"site":EARLIER,"aim":EARLIER},"skips":{"line_up":EARLIER}});
    fs::write(scratch.0.join("session.json"), stored.to_string()).unwrap();
    let app = restart(&rig.sim, &rig.node, &scratch.0);
    until(&app, "/api/session", |v| v["pointing"]["source"] == "live").await;
    let setup = get(&app, "/api/setup").await;
    for (id, what) in [("equipment", "site"), ("line_up", "aim_point")] {
        assert_eq!(step(&setup, id)["state"], "done");
        assert_eq!(
            step(&setup, id)["kept"],
            json!({"what":what,"from":EARLIER})
        );
    }
    assert!(step(&setup, "first_solve").get("kept").is_none());
    let (code, error) = live::request(
        &app,
        "POST",
        "/api/setup/steps/first_solve",
        json!({"action":"redo"}),
    )
    .await;
    assert_eq!(code, 409);
    assert_eq!(error["error"], "nothing is kept for first_solve");
    assert_eq!(
        step(&act(&app, "line_up", "redo").await, "line_up")["state"],
        "not_done"
    );
    assert_eq!(
        step(&act(&app, "line_up", "keep").await, "line_up")["state"],
        "done"
    );
    assert_eq!(
        act(&app, "line_up", "keep").await,
        get(&app, "/api/setup").await
    );
    act(&app, "line_up", "redo").await;
    tokio::time::sleep(Duration::from_secs(2)).await;
    assert_eq!(
        step(&get(&app, "/api/setup").await, "line_up")["state"],
        "not_done"
    );
    let recording = ok(&app, "POST", "/api/record", json!({"on":true})).await;
    let folder = scratch
        .0
        .join(recording["recording"]["folder"].as_str().unwrap());
    until(&app, "/api/session", |_| {
        frames(&folder)
            .iter()
            .any(|frame| frame.get("preview").is_some())
    })
    .await;
    let frame = frames(&folder)
        .into_iter()
        .rev()
        .find(|frame| frame.get("preview").is_some())
        .unwrap();
    let star = &frame["centroids"][0];
    ok(
        &app,
        "POST",
        "/api/aim",
        json!({"frame_id":frame["id"],"x":star[0],"y":star[1]}),
    )
    .await;
    assert_eq!(
        step(&get(&app, "/api/setup").await, "line_up")["state"],
        "done"
    );
    let redo = act(&app, "equipment", "redo").await;
    assert_eq!(step(&redo, "equipment")["state"], "not_done");
    assert_eq!(step(&redo, "equipment")["missing"], json!(["site"]));
    assert_eq!(
        step(&redo, "equipment")["reason"],
        "Set the site again on Start"
    );
    assert_eq!(
        step(&act(&app, "equipment", "keep").await, "equipment")["state"],
        "done"
    );
    act(&app, "equipment", "redo").await;
    tokio::time::sleep(Duration::from_secs(1)).await;
    ok(
        &app,
        "PUT",
        "/api/session",
        json!({"site":{"lat_deg":40,"lon_deg":-75}}),
    )
    .await;
    assert_eq!(
        step(&get(&app, "/api/setup").await, "equipment")["state"],
        "done"
    );
}

async fn solved(app: &Router) -> Value {
    let frame = ok(app, "POST", "/api/imaging/frame", Value::Null).await;
    let id = frame["frame"]["id"].clone();
    until(app, "/api/imaging", |v| {
        v["frame"]["id"] == id && v["frame"]["state"] == "saved"
    })
    .await;
    ok(app, "POST", "/api/imaging/solve", Value::Null).await;
    let view = until(app, "/api/imaging", |v| {
        v["solve"]["frame_id"] == id && v["solve"]["state"] != "solving"
    })
    .await;
    assert_eq!(view["solve"]["state"], "solved", "{view}");
    view
}

#[tokio::test(start_paused = true)]
async fn an_outlying_imaging_reading_reopens_a_kept_aim_and_cannot_be_kept_again() {
    let scratch = Scratch::new("setup-kept-measured");
    seed(&scratch.0, true);
    // This earlier console needs its own injected start and optics. The new
    // console below uses US3's shared sim console at START and its default optics.
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(scratch.0.join("session.json")).unwrap())
        .with_simulation(EARLIER, SimulationTransport::Memory)
        .await
        .unwrap()
        .with_live()
        .with_imaging(scratch.0.join("imaging"));
    let sim = state.simulator().unwrap();
    sim.set_optics(Optics {
        eyepiece_px: (750.0, 420.0),
        ..sim.optics()
    });
    let state = state
        .with_imaging_solver(Arc::new(SimulatedSolver::new(sim)))
        .with_focal_length_mm(1800.0)
        .with_imaging_run();
    let app = finder::router(state);
    ok(&app, "PUT", "/api/setup/kind", json!({"kind":"imaging"})).await;
    synced(&app).await;
    until(&app, "/api/imaging", |v| v["state"] == "ready").await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    let from = get(&app, "/api/session").await["time"].as_f64().unwrap();
    for _ in 0..3 {
        assert_eq!(
            solved(&app).await["relation"]["last"]["outcome"],
            "measured"
        );
    }
    let end = get(&app, "/api/session").await["time"].as_f64().unwrap();
    let aim = get(&app, "/api/session").await["aim"].clone();
    assert!((aim["x"].as_f64().unwrap() - 750.0).abs() <= 2.0);
    assert!((aim["y"].as_f64().unwrap() - 420.0).abs() <= 2.0);
    drop(app);
    let app = sim_console(&scratch.0).await;
    synced(&app).await;
    until(&app, "/api/imaging", |v| v["state"] == "ready").await;
    let before = get(&app, "/api/setup").await;
    let line = step(&before, "line_up");
    assert_eq!(line["state"], "done");
    assert_eq!(line["kept"]["what"], "aim_point");
    let kept_at = line["kept"]["from"].as_f64().unwrap();
    assert!(kept_at >= from && kept_at <= end);
    tokio::time::sleep(Duration::from_secs(5)).await;
    let view = solved(&app).await;
    assert_eq!(view["relation"]["last"]["outcome"], "set_aside");
    assert_eq!(get(&app, "/api/session").await["aim"], aim);
    let relation: Value =
        serde_json::from_slice(&fs::read(scratch.0.join("imaging/relation.json")).unwrap())
            .unwrap();
    let reading = &relation["set_aside"][0];
    let distance = (reading["x"].as_f64().unwrap() - aim["x"].as_f64().unwrap())
        .hypot(reading["y"].as_f64().unwrap() - aim["y"].as_f64().unwrap())
        * reading["finder_arcsec_per_px"].as_f64().unwrap();
    assert!(distance > 120.0);
    let reason = format!(
        "The aim reading of imaging frame {} is {:.0}″ from the kept aim point",
        reading["frame_id"], distance
    );
    let reopened = get(&app, "/api/setup").await;
    assert_eq!(step(&reopened, "line_up")["state"], "not_done");
    assert_eq!(step(&reopened, "line_up")["reason"], reason);
    assert_eq!(
        saved(&scratch.0)["setup"]["redos"]["line_up"],
        json!({"at":reading["at"],"reason":reason})
    );
    let (code, error) = live::request(
        &app,
        "POST",
        "/api/setup/steps/line_up",
        json!({"action":"keep"}),
    )
    .await;
    assert_eq!(code, 409);
    assert_eq!(error["error"], "only tonight's result closes line_up now");
    // Re-reading old evidence, or an explicit redo, must not erase its reason.
    assert_eq!(
        step(&act(&app, "line_up", "redo").await, "line_up")["reason"],
        reason
    );
    drop(app);
    let app = sim_console(&scratch.0).await;
    until(&app, "/api/imaging", |v| v["state"] == "ready").await;
    assert_eq!(
        step(&get(&app, "/api/setup").await, "line_up")["reason"],
        reason
    );
}

#[tokio::test(start_paused = true)]
async fn a_kept_focus_record_needs_a_later_result_after_redo_and_cannot_override_bad_focus() {
    let scratch = Scratch::new("setup-kept-focus");
    seed(&scratch.0, true);
    let mut stored = saved(&scratch.0);
    stored["setup"] = json!({"kind":"imaging","kind_set_at":EARLIER});
    fs::write(scratch.0.join("session.json"), stored.to_string()).unwrap();
    let root = scratch.0.join("imaging");
    fs::create_dir_all(&root).unwrap();
    fs::write(
        root.join("focus.json"),
        json!({"format":"imaging-focus/1",
        "camera":{"model":"simulated imaging camera","serial":"SIM-0001",
            "width":1236,"height":822,"pixel_um":19.12},
        "record":{"earlier":{"px":3.0,"at":EARLIER}}})
        .to_string(),
    )
    .unwrap();
    let app = sim_console(&scratch.0).await;
    synced(&app).await;
    until(&app, "/api/imaging", |v| v["state"] == "ready").await;
    let kept = get(&app, "/api/setup").await;
    assert_eq!(step(&kept, "imaging_focus")["state"], "done");
    assert_eq!(
        step(&kept, "imaging_focus")["kept"],
        json!({"what":"focus_record","from":EARLIER})
    );
    assert_eq!(
        step(&act(&app, "imaging_focus", "redo").await, "imaging_focus")["state"],
        "not_done"
    );
    assert_eq!(
        step(&act(&app, "imaging_focus", "keep").await, "imaging_focus")["state"],
        "done"
    );
    // Start setup again clears no result kept from an earlier night.
    let reset = ok(&app, "POST", "/api/setup/reset", json!({"what":"setup"})).await;
    assert_eq!(step(&reset, "imaging_focus")["state"], "done");
    act(&app, "imaging_focus", "redo").await;
    tokio::time::sleep(Duration::from_secs(1)).await;
    ok(&app, "POST", "/api/track", json!({"on":true})).await;
    until(&app, "/api/session", |v| v["track"]["state"] == "tracking").await;
    ok(&app, "POST", "/api/imaging/focus", json!({"find":true})).await;
    until(&app, "/api/imaging", |v| {
        v["focus"]["aid"]["verdict"] == "good"
    })
    .await;
    assert_eq!(
        step(&get(&app, "/api/setup").await, "imaging_focus")["state"],
        "done"
    );
    // Later evidence meets the redo without pruning its persisted mark.
    let redo = saved(&scratch.0)["setup"]["redos"]["imaging_focus"].clone();
    assert!(redo["at"].is_number());
    get(&app, "/api/setup").await;
    assert_eq!(saved(&scratch.0)["setup"]["redos"]["imaging_focus"], redo);
    ok(&app, "DELETE", "/api/imaging/focus", Value::Null).await;
    ok(&app, "POST", "/api/sim/focus", json!({"focus_error":3})).await;
    ok(&app, "POST", "/api/imaging/focus", json!({"check":true})).await;
    until(&app, "/api/imaging", |v| {
        v["focus"]["aid"]["state"] == "ended"
    })
    .await;
    let reopened = get(&app, "/api/setup").await;
    assert_eq!(step(&reopened, "imaging_focus")["state"], "not_done");
    assert_eq!(
        step(&reopened, "imaging_focus")["reason"],
        "Focus judged clearly_out tonight"
    );
    let (code, error) = live::request(
        &app,
        "POST",
        "/api/setup/steps/imaging_focus",
        json!({"action":"keep"}),
    )
    .await;
    assert_eq!(code, 409);
    assert_eq!(
        error["error"],
        "only tonight's result closes imaging_focus now"
    );
}
