//! 062 US7: exact route words and saved timestamps are the checklist oracles.
//! Imaging evidence comes from the simulator's eyepiece pixels; aim readings
//! allow 2 px for the live solve fit, and the outlier bound is 120 arcseconds.

use crate::{
    finder_focus_hold::{frames, restart, until},
    setup_kind::{seed, sim_console},
    support::{live, Scratch},
};
use axum::{
    body::{to_bytes, Body},
    http::Request,
    Router,
};
use finder::{
    imaging::simulated::SimulatedSolver,
    samples::Samples,
    session::{FixedClock, Session},
    simulate::SimulationTransport,
    AppState,
};
use serde_json::{json, Value};
use simulator::{mount::SimMount, Optics, SimNode};
use std::{fs, path::Path, sync::Arc, time::Duration};
use tower::ServiceExt;

const SETUP: &str = "/api/setup";
const LINE_UP: &str = "/api/setup/steps/line_up";
const WORDS: &str =
    "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.";
const EARLIER: f64 = live::START - 3.0 * 86400.0;

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, answer) = live::request(app, method, path, body).await;
    assert_eq!(status, 200, "{path}: {answer}");
    answer
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

async fn act(app: &Router, id: &str, action: &str) -> Value {
    ok(
        app,
        "POST",
        &format!("/api/setup/steps/{id}"),
        json!({"action": action}),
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

fn stored(folder: &Path) -> Value {
    serde_json::from_slice(&fs::read(folder.join("session.json")).unwrap()).unwrap()
}

async fn ready(app: &Router) {
    until(app, "/api/session", |v| v["pointing"]["source"] == "live").await;
    until(app, SETUP, |v| step(v, "equipment")["state"] == "done").await;
}

#[tokio::test(start_paused = true)]
async fn skips_pass_the_next_step_leave_goto_reachable_and_reset_clears_only_marks() {
    let scratch = Scratch::new("setup-skip");
    seed(&scratch.0, true);
    let mut saved = stored(&scratch.0);
    saved["aim"] = json!({"x":700.0,"y":420.0});
    saved["setup"] = json!({"kind":"visual","kind_set_at":live::START,
        "times":{"aim":live::START}});
    fs::write(scratch.0.join("session.json"), saved.to_string()).unwrap();
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", "/api/setup/kind", json!({"kind":"visual"})).await;
    ready(&app).await;
    let skipped = act(&app, "line_up", "skip").await;
    assert_eq!(step(&skipped, "line_up")["state"], "skipped");
    assert_eq!(step(&skipped, "line_up")["reason"], WORDS);
    assert_eq!(step(&skipped, "line_up")["unavailable"], WORDS);
    assert_eq!(skipped["setup"]["counts"]["of"], 5);
    act(&app, "finder_focus", "skip").await;
    let passed = act(&app, "improve_goto", "skip").await;
    assert_eq!(passed["setup"]["next"], Value::Null);
    assert_eq!(passed["setup"]["counts"]["done"], 2);
    let unskipped = act(&app, "line_up", "unskip").await;
    assert_eq!(unskipped["setup"]["next"], Value::Null);
    assert_eq!(step(&unskipped, "line_up")["state"], "done");
    act(&app, "line_up", "skip").await;
    ok(&app, "POST", "/api/goto", Value::Null).await;
    ok(&app, "POST", "/api/stop", Value::Null).await;
    until(&app, "/api/session", |v| v["goto"]["state"] == "halted").await;
    // Freeze new sync evidence before comparing the reset's retained model.
    ok(&app, "POST", "/api/sim/frames", json!({"running":false})).await;
    tokio::time::sleep(Duration::from_secs(2)).await;
    let before = get(&app, "/api/session").await;
    assert_eq!(before["target"]["id"], "NGC 1976");
    assert!(before["model"]["syncs"].as_u64().unwrap() > 0);
    assert_eq!(before["aim"]["x"], 700.0);
    tokio::time::sleep(Duration::from_secs(1)).await;
    let response = app
        .clone()
        .oneshot(
            Request::post("/api/setup/reset")
                .header("content-type", "application/json")
                .body(Body::from(json!({"what":"setup"}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(
        response.status(),
        200,
        "Start setup again must reopen the skipped step"
    );
    let reset: Value =
        serde_json::from_slice(&to_bytes(response.into_body(), usize::MAX).await.unwrap()).unwrap();
    assert_eq!(step(&reset, "line_up")["state"], "not_done");
    let record = stored(&scratch.0)["setup"].clone();
    assert!(record.get("skips").is_none());
    assert!(record.get("redos").is_none());
    assert!(record["again_at"].as_f64().unwrap() > live::START);
    let after = get(&app, "/api/session").await;
    for key in ["model", "site", "aim"] {
        assert_eq!(after[key], before[key], "{key}");
    }
    assert_eq!(after["target"]["id"], before["target"]["id"]);
}

#[tokio::test]
async fn old_marks_are_ignored_without_rewriting_them_and_reset_is_transactional() {
    let scratch = Scratch::new("setup-kept-marks");
    seed(&scratch.0, true);
    let mut saved = stored(&scratch.0);
    saved["target"] = json!("NGC 1976");
    saved["aim"] = json!({"x":700.0,"y":420.0});
    saved["setup"] = json!({"kind":"visual","kind_set_at":EARLIER,
        "times":{"site":EARLIER,"aim":EARLIER},
        "skips":{"line_up":EARLIER,"first_solve":EARLIER},
        "redos":{"equipment":{"at":EARLIER+1.0},"line_up":{"at":EARLIER+1.0}}});
    let file = scratch.0.join("session.json");
    fs::write(&file, saved.to_string()).unwrap();
    let app = finder::router(
        AppState::shared(live::DB.clone(), Samples::default())
            .with_session(Session::with_state_file(file.clone()).unwrap())
            .with_clock(Arc::new(FixedClock(live::START))),
    );
    let bytes = fs::read(&file).unwrap();
    let before = get(&app, SETUP).await;
    assert_eq!(step(&before, "first_solve")["state"], "not_done");
    assert_eq!(step(&before, "line_up")["state"], "not_done");
    assert_eq!(fs::read(&file).unwrap(), bytes);
    for body in [
        json!({}),
        json!({"what":1}),
        json!({"what":"setup","extra":true}),
    ] {
        let (code, _) = live::request(&app, "POST", "/api/setup/reset", body).await;
        assert_eq!(code, 400);
        assert_eq!(fs::read(&file).unwrap(), bytes);
    }
    let (code, error) =
        live::request(&app, "POST", "/api/setup/reset", json!({"what":"bogus"})).await;
    assert_eq!(code, 400);
    assert_eq!(error["error"], "unknown reset \"bogus\"");
    fs::remove_file(&file).unwrap();
    fs::create_dir(&file).unwrap();
    let (code, error) =
        live::request(&app, "POST", "/api/setup/reset", json!({"what":"setup"})).await;
    assert_eq!(code, 500);
    assert!(!error["error"].as_str().unwrap().is_empty());
    assert_eq!(get(&app, SETUP).await, before);
    fs::remove_dir(&file).unwrap();
    fs::write(&file, &bytes).unwrap();
    let reset = ok(&app, "POST", "/api/setup/reset", json!({"what":"setup"})).await;
    // Start setup again keeps earlier results, even while clearing their redo marks.
    assert_eq!(step(&reset, "line_up")["state"], "done");
    assert_eq!(step(&reset, "line_up")["kept"]["from"], EARLIER);
    let record = stored(&scratch.0)["setup"].clone();
    assert!(record.get("skips").is_none());
    assert!(record.get("redos").is_none());
    assert_eq!(record["again_at"], live::START);
    assert_eq!(record["times"], saved["setup"]["times"]);
}

#[tokio::test(start_paused = true)]
async fn old_site_and_tapped_aim_are_kept_until_redone_and_tapped_tonight() {
    let scratch = Scratch::new("setup-kept-tap");
    seed(&scratch.0, true);
    let mut saved = stored(&scratch.0);
    saved["node"] = json!({"address":"scope.local:1","token":"test-token"});
    saved["aim"] = json!({"x":700.0,"y":420.0});
    saved["setup"] = json!({"kind":"visual","kind_set_at":EARLIER,
        "times":{"site":EARLIER,"aim":EARLIER}});
    fs::write(scratch.0.join("session.json"), saved.to_string()).unwrap();
    let sim = live::sim();
    sim.connect_mount(SimMount::new(sim.clock().clone()));
    sim.push_to(50.0, 120.0);
    let node = Arc::new(
        SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500)),
    );
    let app = restart(&sim, &node, &scratch.0);
    ready(&app).await;
    let kept = get(&app, SETUP).await;
    for (id, what) in [("equipment", "site"), ("line_up", "aim_point")] {
        assert_eq!(step(&kept, id)["state"], "done");
        assert_eq!(step(&kept, id)["kept"], json!({"what":what,"from":EARLIER}));
    }
    assert!(step(&kept, "first_solve").get("kept").is_none());
    // A manual redo can be undone, unlike one caused by contrary evidence.
    let redone = act(&app, "line_up", "redo").await;
    assert_eq!(step(&redone, "line_up")["state"], "not_done");
    let kept = act(&app, "line_up", "keep").await;
    assert_eq!(step(&kept, "line_up")["state"], "done");
    assert_eq!(act(&app, "line_up", "keep").await, kept);
    act(&app, "line_up", "redo").await;
    tokio::time::sleep(Duration::from_secs(2)).await;
    assert_eq!(
        step(&get(&app, SETUP).await, "line_up")["state"],
        "not_done"
    );
    let recording = ok(&app, "POST", "/api/record", json!({"on":true})).await;
    let folder = scratch
        .0
        .join(recording["recording"]["folder"].as_str().unwrap());
    until(&app, "/api/session", |_| {
        frames(&folder).iter().any(|v| v.get("preview").is_some())
    })
    .await;
    let frame = frames(&folder)
        .into_iter()
        .rev()
        .find(|v| v.get("preview").is_some())
        .unwrap();
    let tap = ok(
        &app,
        "POST",
        "/api/aim",
        json!({
            "frame_id":frame["id"],"x":frame["centroids"][0][0],"y":frame["centroids"][0][1]
        }),
    )
    .await;
    let done = get(&app, SETUP).await;
    assert_eq!(step(&done, "line_up")["state"], "done");
    assert!(step(&done, "line_up").get("kept").is_none());
    assert_eq!(stored(&scratch.0)["setup"]["times"]["aim"], tap["time"]);
    for action in ["keep", "redo"] {
        let (code, answer) = live::request(&app, "POST", LINE_UP, json!({"action":action})).await;
        assert_eq!(code, 409);
        assert_eq!(answer["error"], "nothing is kept for line_up");
    }
    let site = act(&app, "equipment", "redo").await;
    assert_eq!(step(&site, "equipment")["state"], "not_done");
    assert_eq!(step(&site, "equipment")["missing"], json!(["site"]));
    assert_eq!(
        step(&site, "equipment")["reason"],
        "Set the site again on Start"
    );
    tokio::time::sleep(Duration::from_secs(1)).await;
    ok(
        &app,
        "PUT",
        "/api/session",
        json!({"site":{"lat_deg":40,"lon_deg":-75}}),
    )
    .await;
    assert_eq!(step(&get(&app, SETUP).await, "equipment")["state"], "done");
}

// A different start time is essential: these are real saved measurements,
// made by an earlier console, rather than a hand-written measured aim point.
async fn earlier_console(folder: &Path) -> (Router, simulator::Simulator) {
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(folder.join("session.json")).unwrap())
        .with_simulation(EARLIER, SimulationTransport::Memory)
        .await
        .unwrap()
        .with_live()
        .with_imaging(folder.join("imaging"));
    let sim = state.simulator().unwrap();
    let state = state
        .with_imaging_solver(Arc::new(SimulatedSolver::new(sim.clone())))
        .with_focal_length_mm(1800.0)
        .with_imaging_run();
    (finder::router(state), sim)
}

async fn solved(app: &Router) -> Value {
    let frame = ok(app, "POST", "/api/imaging/frame", Value::Null).await;
    let id = &frame["frame"]["id"];
    until(app, "/api/imaging", |v| {
        &v["frame"]["id"] == id && v["frame"]["state"] == "saved"
    })
    .await;
    ok(app, "POST", "/api/imaging/solve", Value::Null).await;
    let result = until(app, "/api/imaging", |v| {
        &v["solve"]["frame_id"] == id && v["solve"]["state"] != "solving"
    })
    .await;
    assert_eq!(result["solve"]["state"], "solved", "{result}");
    result
}

#[tokio::test(start_paused = true)]
async fn a_set_aside_imaging_reading_reopens_the_kept_aim_and_cannot_be_kept_again() {
    let scratch = Scratch::new("setup-kept-measured");
    seed(&scratch.0, true);
    let (app, sim) = earlier_console(&scratch.0).await;
    sim.set_optics(Optics {
        eyepiece_px: (750.0, 420.0),
        ..Optics::default()
    });
    ok(&app, "PUT", "/api/setup/kind", json!({"kind":"imaging"})).await;
    ready(&app).await;
    until(&app, "/api/imaging", |v| v["state"] == "ready").await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    let from = get(&app, "/api/session").await["time"].as_f64().unwrap();
    for _ in 0..3 {
        assert_eq!(
            solved(&app).await["relation"]["last"]["outcome"],
            "measured"
        );
    }
    let before = get(&app, "/api/session").await;
    assert!((before["aim"]["x"].as_f64().unwrap() - 750.0).abs() < 2.0);
    assert!((before["aim"]["y"].as_f64().unwrap() - 420.0).abs() < 2.0);
    let to = before["time"].as_f64().unwrap();
    drop(app);
    drop(sim);
    let app = sim_console(&scratch.0).await;
    ready(&app).await;
    until(&app, "/api/imaging", |v| v["state"] == "ready").await;
    let kept = get(&app, SETUP).await;
    let line = step(&kept, "line_up");
    assert_eq!(line["state"], "done");
    assert_eq!(line["kept"]["what"], "aim_point");
    let at = line["kept"]["from"].as_f64().unwrap();
    assert!(at >= from && at <= to);
    assert_eq!(get(&app, "/api/session").await["aim"], before["aim"]);
    tokio::time::sleep(Duration::from_secs(5)).await;
    let evidence = solved(&app).await;
    assert_eq!(evidence["relation"]["last"]["outcome"], "set_aside");
    assert_eq!(evidence["relation"]["readings"], 3);
    assert_eq!(evidence["relation"]["set_aside"], 1);
    assert_eq!(get(&app, "/api/session").await["aim"], before["aim"]);
    let reopened = get(&app, SETUP).await;
    let line = step(&reopened, "line_up");
    assert_eq!(line["state"], "not_done");
    let prefix = format!(
        "The aim reading of imaging frame {} is ",
        evidence["solve"]["frame_id"]
    );
    let reason = line["reason"].as_str().unwrap();
    let n = reason
        .strip_prefix(&prefix)
        .unwrap()
        .strip_suffix("″ from the kept aim point")
        .unwrap()
        .parse::<u64>()
        .unwrap();
    assert!(n > 120);
    let redo = stored(&scratch.0)["setup"]["redos"]["line_up"].clone();
    assert_eq!(redo["reason"], reason);
    assert_eq!(get(&app, SETUP).await, reopened);
    for action in ["keep", "redo"] {
        let (code, error) = live::request(&app, "POST", LINE_UP, json!({"action":action})).await;
        assert_eq!(code, 409);
        assert_eq!(error["error"], "only tonight's result closes line_up now");
        assert_eq!(stored(&scratch.0)["setup"]["redos"]["line_up"], redo);
    }
}

#[tokio::test(start_paused = true)]
async fn focus_record_redo_needs_a_new_verdict_and_evidence_cannot_be_undone() {
    let scratch = Scratch::new("setup-kept-focus");
    seed(&scratch.0, true);
    let root = scratch.0.join("imaging");
    fs::create_dir_all(&root).unwrap();
    // Saved camera identity and focus record format from 033; a 3 px record
    // independently predates tonight, so it is a kept result.
    fs::write(
        root.join("focus.json"),
        json!({
            "format":"imaging-focus/1", "camera":{
                "model":"simulated imaging camera","serial":"SIM-0001",
                "width":1236,"height":822,"pixel_um":19.12
            },"record":{"earlier":{"px":3.0,"at":EARLIER}}
        })
        .to_string(),
    )
    .unwrap();
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", "/api/setup/kind", json!({"kind":"imaging"})).await;
    ready(&app).await;
    until(&app, "/api/imaging", |v| v["state"] == "ready").await;
    let before = get(&app, SETUP).await;
    assert_eq!(
        step(&before, "imaging_focus")["kept"],
        json!({"what":"focus_record","from":EARLIER})
    );
    let redo = act(&app, "imaging_focus", "redo").await;
    assert_eq!(step(&redo, "imaging_focus")["state"], "not_done");
    let kept = act(&app, "imaging_focus", "keep").await;
    assert_eq!(step(&kept, "imaging_focus")["state"], "done");
    act(&app, "imaging_focus", "redo").await;
    let redo = stored(&scratch.0)["setup"]["redos"].clone();
    tokio::time::sleep(Duration::from_secs(1)).await;
    ok(&app, "POST", "/api/imaging/focus", json!({"check":true})).await;
    until(&app, "/api/imaging", |v| {
        v["focus"]["aid"]["state"] == "ended"
    })
    .await;
    assert_eq!(
        step(&get(&app, SETUP).await, "imaging_focus")["state"],
        "done"
    );
    // New evidence satisfies a redo; checklist reads keep the stored mark intact.
    assert_eq!(stored(&scratch.0)["setup"]["redos"], redo);
    // Re-reading the old good verdict must not silently undo a later redo.
    act(&app, "imaging_focus", "redo").await;
    assert_eq!(
        step(&get(&app, SETUP).await, "imaging_focus")["state"],
        "not_done"
    );
    act(&app, "imaging_focus", "keep").await;
    ok(&app, "POST", "/api/sim/focus", json!({"focus_error":3})).await;
    tokio::time::sleep(Duration::from_secs(1)).await;
    ok(&app, "POST", "/api/imaging/focus", json!({"check":true})).await;
    until(&app, "/api/imaging", |v| {
        v["focus"]["aid"]["state"] == "ended" && v["focus"]["aid"]["verdict"] == "clearly_out"
    })
    .await;
    let bad = get(&app, SETUP).await;
    assert_eq!(step(&bad, "imaging_focus")["state"], "not_done");
    assert_eq!(
        step(&bad, "imaging_focus")["reason"],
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
    ok(&app, "POST", "/api/sim/focus", json!({"focus_error":0})).await;
    tokio::time::sleep(Duration::from_secs(1)).await;
    ok(&app, "POST", "/api/imaging/focus", json!({"check":true})).await;
    until(&app, "/api/imaging", |v| {
        v["focus"]["aid"]["state"] == "ended" && v["focus"]["aid"]["verdict"] == "good"
    })
    .await;
    assert_eq!(
        step(&get(&app, SETUP).await, "imaging_focus")["state"],
        "done"
    );
}
