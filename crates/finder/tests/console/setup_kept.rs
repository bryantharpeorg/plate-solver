//! 062 US7: FR-020/021/022 words and saved timestamps compare exactly.
//! Three simulated imaging solves establish an earlier night's aim; the simulator's
//! changed eyepiece pixel supplies independent contrary evidence (>120 arcsec).
//! Time is injected, with no tolerance except the stated span of the three solves.

use crate::{
    finder_focus_hold::until,
    setup_kind::{seed, sim_console},
    support::{live, Scratch},
};
use axum::Router;
use finder::{
    imaging::simulated::SimulatedSolver, samples::Samples, session::Session,
    simulate::SimulationTransport, AppState,
};
use serde_json::{json, Value};
use std::{fs, path::Path, sync::Arc, time::Duration};

const COST: &str =
    "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.";
const EARLIER: f64 = live::START - 3.0 * 86400.0;

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, body) = live::request(app, method, path, body).await;
    assert_eq!(status, 200, "{path}: {body}");
    body
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

fn step<'a>(body: &'a Value, id: &str) -> &'a Value {
    body["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == id)
        .unwrap()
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

fn saved(folder: &Path) -> Value {
    serde_json::from_slice(&fs::read(folder.join("session.json")).unwrap()).unwrap()
}

fn store(folder: &Path, value: &Value) {
    fs::write(folder.join("session.json"), value.to_string()).unwrap();
}

async fn synced(app: &Router) {
    until(app, "/api/session", |v| {
        v["pointing"]["source"] == "live" && v["model"]["syncs"].as_u64().unwrap_or(0) > 0
    })
    .await;
}

#[tokio::test(start_paused = true)]
async fn skip_passes_the_step_without_blocking_goto_and_setup_reset_clears_no_result() {
    let scratch = Scratch::new("setup-skipped");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", "/api/setup/kind", json!({"kind":"visual"})).await;
    synced(&app).await;
    assert_eq!(get(&app, "/api/session").await["target"]["messier"], "M42");
    for id in ["finder_focus", "improve_goto", "line_up"] {
        act(&app, id, "skip").await;
    }
    let skipped = get(&app, "/api/setup").await;
    assert_eq!(step(&skipped, "line_up")["state"], "skipped");
    assert_eq!(step(&skipped, "line_up")["reason"], COST);
    assert_eq!(step(&skipped, "line_up")["unavailable"], COST);
    assert_eq!(skipped["setup"]["next"], Value::Null);
    assert_eq!(skipped["setup"]["counts"], json!({"done":2,"of":5}));
    act(&app, "line_up", "unskip").await;
    assert_eq!(
        step(&get(&app, "/api/setup").await, "line_up")["state"],
        "not_done"
    );
    act(&app, "line_up", "skip").await;
    ok(&app, "POST", "/api/goto", Value::Null).await;
    ok(&app, "POST", "/api/stop", Value::Null).await;
    until(&app, "/api/session", |v| v["goto"]["state"] == "halted").await;
    ok(&app, "POST", "/api/sim/frames", json!({"running":false})).await;
    tokio::time::sleep(Duration::from_secs(2)).await;
    let before = get(&app, "/api/session").await;
    let reset = ok(&app, "POST", "/api/setup/reset", json!({"what":"setup"})).await;
    assert_eq!(step(&reset, "line_up")["state"], "not_done");
    let after = get(&app, "/api/session").await;
    for key in ["model", "site", "aim"] {
        assert_eq!(after[key], before[key], "{key}");
    }
    assert_eq!(after["target"]["id"], before["target"]["id"]);
    assert!(saved(&scratch.0)["setup"].get("skips").is_none());
    assert!(saved(&scratch.0)["setup"].get("redos").is_none());
    assert_eq!(saved(&scratch.0)["setup"]["again_at"], after["time"]);
    let (code, error) =
        live::request(&app, "POST", "/api/setup/reset", json!({"what":"bogus"})).await;
    assert_eq!(code, 400);
    assert_eq!(error["error"], "unknown reset \"bogus\"");
}

/// This builder owns the variable start required by US7-S3; the shared US3
/// console keeps its fixed start. No network or real hardware is involved.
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

async fn tap(console: &Console) -> Value {
    let mut events = console.state.live().unwrap().subscribe();
    loop {
        let report = live::event(&mut events).await;
        if let Some(id) = report.preview_seq {
            let star = report.report.detected[0];
            return ok(
                &console.app,
                "POST",
                "/api/aim",
                json!({
                    "frame_id":id,"x":star[0],"y":star[1]
                }),
            )
            .await;
        }
    }
}

#[tokio::test(start_paused = true)]
async fn old_site_and_tapped_aim_can_be_kept_or_redone_until_tonights_result() {
    let scratch = Scratch::new("setup-kept-tap");
    seed(&scratch.0, true);
    let mut file = saved(&scratch.0);
    file["aim"] = json!({"x":700.0,"y":420.0});
    file["setup"] = json!({"kind":"visual","kind_set_at":EARLIER,
        "times":{"site":EARLIER,"aim":EARLIER}});
    store(&scratch.0, &file);
    let console = console_at(&scratch.0, live::START).await;
    let app = &console.app;
    synced(app).await;
    let kept = get(app, "/api/setup").await;
    for (id, what) in [("equipment", "site"), ("line_up", "aim_point")] {
        assert_eq!(step(&kept, id)["state"], "done");
        assert_eq!(step(&kept, id)["kept"], json!({"what":what,"from":EARLIER}));
    }
    assert!(step(&kept, "first_solve").get("kept").is_none());
    let unchanged = saved(&scratch.0);
    act(app, "line_up", "keep").await;
    assert_eq!(saved(&scratch.0), unchanged);
    let redo = act(app, "line_up", "redo").await;
    assert_eq!(step(&redo, "line_up")["state"], "not_done");
    let keep = act(app, "line_up", "keep").await;
    assert_eq!(step(&keep, "line_up")["state"], "done");
    act(app, "line_up", "redo").await;
    tokio::time::sleep(Duration::from_secs(1)).await;
    assert_eq!(
        step(&get(app, "/api/setup").await, "line_up")["state"],
        "not_done"
    );
    // A kept result also survives Start setup again, which clears no result.
    let reset = ok(app, "POST", "/api/setup/reset", json!({"what":"setup"})).await;
    assert_eq!(step(&reset, "line_up")["state"], "done");
    act(app, "line_up", "redo").await;
    let tapped = tap(&console).await;
    let done = get(app, "/api/setup").await;
    assert_eq!(step(&done, "line_up")["state"], "done");
    assert!(step(&done, "line_up").get("kept").is_none());
    assert_eq!(saved(&scratch.0)["setup"]["times"]["aim"], tapped["time"]);
    let redo = act(app, "equipment", "redo").await;
    assert_eq!(step(&redo, "equipment")["state"], "not_done");
    assert_eq!(step(&redo, "equipment")["missing"], json!(["site"]));
    assert_eq!(
        step(&redo, "equipment")["reason"],
        "Set the site again on the page, under Mount"
    );
    tokio::time::sleep(Duration::from_secs(1)).await;
    ok(
        app,
        "PUT",
        "/api/session",
        json!({"site":{"lat_deg":40,"lon_deg":-75}}),
    )
    .await;
    assert_eq!(
        step(&get(app, "/api/setup").await, "equipment")["state"],
        "done"
    );
    for action in ["keep", "redo"] {
        let (code, error) = live::request(
            app,
            "POST",
            "/api/setup/steps/first_solve",
            json!({"action":action}),
        )
        .await;
        assert_eq!(code, 409);
        assert_eq!(error["error"], "nothing is kept for first_solve");
    }
}

async fn solve(app: &Router) -> Value {
    let frame = ok(app, "POST", "/api/imaging/frame", Value::Null).await;
    let id = frame["frame"]["id"].clone();
    until(app, "/api/imaging", |v| {
        v["frame"]["id"] == id && v["frame"]["state"] == "saved"
    })
    .await;
    ok(app, "POST", "/api/imaging/solve", Value::Null).await;
    let solved = until(app, "/api/imaging", |v| {
        v["solve"]["frame_id"] == id && v["solve"]["state"] != "solving"
    })
    .await;
    assert_eq!(solved["solve"]["state"], "solved", "{solved}");
    solved
}

#[tokio::test(start_paused = true)]
async fn a_set_aside_imaging_reading_reopens_the_kept_aim_and_keep_is_refused() {
    let scratch = Scratch::new("setup-kept-measured");
    seed(&scratch.0, true);
    let old = console_at(&scratch.0, EARLIER).await;
    let sim = old.state.simulator().unwrap();
    sim.set_optics(simulator::Optics {
        eyepiece_px: (750.0, 420.0),
        ..sim.optics()
    });
    ok(
        &old.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind":"imaging"}),
    )
    .await;
    synced(&old.app).await;
    until(&old.app, "/api/imaging", |v| v["state"] == "ready").await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    let start = get(&old.app, "/api/session").await["time"]
        .as_f64()
        .unwrap();
    for _ in 0..3 {
        let frame = solve(&old.app).await;
        assert_eq!(frame["relation"]["last"]["outcome"], "measured", "{frame}");
    }
    let end = get(&old.app, "/api/session").await["time"]
        .as_f64()
        .unwrap();
    let aim = get(&old.app, "/api/session").await["aim"].clone();
    assert!((aim["x"].as_f64().unwrap() - 750.0).abs() < 0.1);
    let from = saved(&scratch.0)["setup"]["times"]["aim"].as_f64().unwrap();
    assert!((start..=end).contains(&from));
    drop(old);
    let tonight = console_at(&scratch.0, live::START).await;
    assert_eq!(
        tonight.state.simulator().unwrap().optics().eyepiece_px,
        (700.0, 420.0)
    );
    synced(&tonight.app).await;
    until(&tonight.app, "/api/imaging", |v| v["state"] == "ready").await;
    let before = get(&tonight.app, "/api/setup").await;
    assert_eq!(step(&before, "line_up")["state"], "done");
    assert_eq!(
        step(&before, "line_up")["kept"],
        json!({"what":"aim_point","from":from})
    );
    tokio::time::sleep(Duration::from_secs(5)).await;
    let solved = solve(&tonight.app).await;
    assert_eq!(
        solved["relation"]["last"]["outcome"], "set_aside",
        "{solved}"
    );
    assert_eq!(get(&tonight.app, "/api/session").await["aim"], aim);
    let relation: Value =
        serde_json::from_slice(&fs::read(scratch.0.join("imaging/relation.json")).unwrap())
            .unwrap();
    let reading = relation["set_aside"].as_array().unwrap().last().unwrap();
    let distance = (reading["x"].as_f64().unwrap() - aim["x"].as_f64().unwrap())
        .hypot(reading["y"].as_f64().unwrap() - aim["y"].as_f64().unwrap())
        * reading["finder_arcsec_per_px"].as_f64().unwrap();
    assert!(distance > 120.0);
    let reopened = get(&tonight.app, "/api/setup").await;
    assert_eq!(step(&reopened, "line_up")["state"], "not_done");
    let reason = format!(
        "The aim reading of imaging frame {} is {:.0}″ from the kept aim point",
        reading["frame_id"], distance
    );
    assert_eq!(step(&reopened, "line_up")["reason"], reason);
    assert_eq!(
        saved(&scratch.0)["setup"]["redos"]["line_up"],
        json!({"at":reading["at"],"reason":reason})
    );
    let (code, error) = live::request(
        &tonight.app,
        "POST",
        "/api/setup/steps/line_up",
        json!({"action":"keep"}),
    )
    .await;
    assert_eq!(code, 409);
    assert_eq!(error["error"], "only tonight's result closes line_up now");
    let persisted = saved(&scratch.0);
    get(&tonight.app, "/api/setup").await;
    assert_eq!(saved(&scratch.0), persisted, "a read preserves the redo");
    act(&tonight.app, "line_up", "redo").await;
    let (code, error) = live::request(
        &tonight.app,
        "POST",
        "/api/setup/steps/line_up",
        json!({"action":"keep"}),
    )
    .await;
    assert_eq!(code, 409, "an explicit redo cannot erase contrary evidence");
    assert_eq!(error["error"], "only tonight's result closes line_up now");
    // Tonight's fresh tap closes the re-opened step when observing visually.
    ok(
        &tonight.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind":"visual"}),
    )
    .await;
    tap(&tonight).await;
    assert_eq!(
        step(&get(&tonight.app, "/api/setup").await, "line_up")["state"],
        "done"
    );
}

#[tokio::test(start_paused = true)]
async fn skips_expire_without_pruning_and_tonights_evidence_wins_over_a_skip() {
    let scratch = Scratch::new("setup-skip-night");
    seed(&scratch.0, true);
    let mut file = saved(&scratch.0);
    file["aim"] = json!({"x":700.0,"y":420.0});
    file["setup"] = json!({"kind":"visual","kind_set_at":EARLIER,
        "skips":{"finder_focus":EARLIER,"first_solve":live::START},
        "redos":{"line_up":{"at":EARLIER,"reason":"Earlier evidence"}}});
    store(&scratch.0, &file);
    let console = console_at(&scratch.0, live::START).await;
    let before = get(&console.app, "/api/setup").await;
    assert_eq!(step(&before, "finder_focus")["state"], "not_done");
    assert_eq!(
        step(&before, "line_up")["kept"],
        json!({"what":"aim_point","from":null})
    );
    assert_eq!(step(&before, "line_up")["state"], "not_done");
    let equipment = act(&console.app, "equipment", "skip").await;
    assert_eq!(step(&equipment, "equipment")["state"], "skipped");
    synced(&console.app).await;
    let done = get(&console.app, "/api/setup").await;
    assert_eq!(step(&done, "equipment")["state"], "done");
    assert_eq!(step(&done, "first_solve")["state"], "done");
    assert_eq!(
        step(&done, "equipment")["kept"],
        json!({"what":"site","from":null})
    );
    assert_eq!(saved(&scratch.0)["setup"]["skips"]["finder_focus"], EARLIER);
    assert_eq!(saved(&scratch.0)["setup"]["redos"], file["setup"]["redos"]);
    tap(&console).await;
    assert_eq!(
        step(&get(&console.app, "/api/setup").await, "line_up")["state"],
        "done"
    );
    let stored = saved(&scratch.0);
    get(&console.app, "/api/setup").await;
    assert_eq!(saved(&scratch.0), stored);
}

#[tokio::test(start_paused = true)]
async fn a_kept_focus_record_can_be_redone_and_contrary_focus_requires_a_new_reading() {
    let scratch = Scratch::new("setup-kept-focus");
    seed(&scratch.0, true);
    let mut file = saved(&scratch.0);
    file["setup"] = json!({"kind":"imaging","kind_set_at":EARLIER});
    store(&scratch.0, &file);
    let root = scratch.0.join("imaging");
    fs::create_dir_all(&root).unwrap();
    fs::write(
        root.join("focus.json"),
        json!({"format":"imaging-focus/1",
            "camera":{"model":"simulated imaging camera","serial":"SIM-0001",
                "width":1236,"height":822,"pixel_um":19.12},
            "record":{"earlier":{"px":3.0,"at":EARLIER}}
        })
        .to_string(),
    )
    .unwrap();
    let app = sim_console(&scratch.0).await;
    synced(&app).await;
    until(&app, "/api/imaging", |v| v["state"] == "ready").await;
    let kept = get(&app, "/api/setup").await;
    assert_eq!(
        step(&kept, "imaging_focus")["kept"],
        json!({"what":"focus_record","from":EARLIER})
    );
    assert_eq!(step(&kept, "imaging_focus")["state"], "done");
    let redo = act(&app, "imaging_focus", "redo").await;
    assert_eq!(step(&redo, "imaging_focus")["state"], "not_done");
    let keep = act(&app, "imaging_focus", "keep").await;
    assert_eq!(step(&keep, "imaging_focus")["state"], "done");
    act(&app, "imaging_focus", "redo").await;
    ok(&app, "POST", "/api/track", json!({"on":true})).await;
    until(&app, "/api/session", |v| v["track"]["state"] == "tracking").await;
    tokio::time::sleep(Duration::from_secs(1)).await;
    ok(&app, "POST", "/api/imaging/focus", json!({"find":true})).await;
    until(&app, "/api/imaging", |v| {
        v["focus"]["aid"]["verdict"] == "good"
    })
    .await;
    let done = get(&app, "/api/setup").await;
    assert_eq!(step(&done, "imaging_focus")["state"], "done");
    let redos = saved(&scratch.0)["setup"]["redos"].clone();
    assert!(
        redos["imaging_focus"].is_object(),
        "reading does not prune a met redo"
    );
    // Replaying the same successful aid cannot satisfy a later redo.
    tokio::time::sleep(Duration::from_secs(1)).await;
    ok(&app, "DELETE", "/api/imaging/focus", Value::Null).await;
    let redo = act(&app, "imaging_focus", "redo").await;
    assert_eq!(step(&redo, "imaging_focus")["state"], "not_done");
    ok(&app, "POST", "/api/sim/focus", json!({"focus_error":3})).await;
    tokio::time::sleep(Duration::from_secs(1)).await;
    ok(&app, "POST", "/api/imaging/focus", json!({"check":true})).await;
    until(&app, "/api/imaging", |v| {
        v["focus"]["aid"]["state"] == "ended"
    })
    .await;
    let bad = get(&app, "/api/setup").await;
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
        v["focus"]["aid"]["state"] == "ended"
    })
    .await;
    let good = get(&app, "/api/setup").await;
    assert_eq!(step(&good, "imaging_focus")["state"], "done");
    assert_eq!(step(&good, "imaging_focus")["reason"], Value::Null);
}
