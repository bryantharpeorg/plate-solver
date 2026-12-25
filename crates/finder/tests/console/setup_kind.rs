//! 062 US3: the saved session fixture and injected console clock are the oracles.
//! Kinds, timestamps, reset words and retained values compare exactly (no tolerance).

use crate::support::{live, mcp, Scratch};
use axum::Router;
use finder::{
    imaging::simulated::SimulatedSolver,
    samples::Samples,
    session::{FixedClock, Session},
    simulate::SimulationTransport,
    AppState,
};
use serde_json::{json, Value};
use std::{fs, path::Path, sync::Arc, time::Duration};

pub fn seed(folder: &Path, site: bool) {
    fs::create_dir_all(folder).unwrap();
    fs::write(
        folder.join("session.json"),
        json!({
            "site": site.then(|| json!({"lat_deg": 40.0, "lon_deg": -75.0})),
            "min_alt_deg": 15.0,
            "target": "M42"
        })
        .to_string(),
    )
    .unwrap();
}

pub async fn sim_console(folder: &Path) -> Router {
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(folder.join("session.json")).unwrap())
        .with_simulation(live::START, SimulationTransport::Memory)
        .await
        .unwrap()
        .with_live()
        .with_imaging(folder.join("imaging"));
    let solver = SimulatedSolver::new(state.simulator().unwrap())
        .with_measure_noise(32, 0.02)
        .with_sharpest_at(0.60, 0.45, 3.0);
    mcp::app(
        state
            .with_imaging_solver(Arc::new(solver))
            .with_focal_length_mm(1800.0)
            .with_imaging_run(),
        "127.0.0.1",
    )
}

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, value) = live::request(app, method, path, body).await;
    assert_eq!(status, 200, "{value}");
    value
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

fn stored(folder: &Path) -> Value {
    serde_json::from_slice(&fs::read(folder.join("session.json")).unwrap()).unwrap()
}

#[tokio::test(start_paused = true)]
async fn kind_is_shared_and_survives_a_restart_without_changing_the_session() {
    let scratch = Scratch::new("setup-kind");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    let before = get(&app, "/api/session").await;
    assert!(before.get("session_kind").is_none());
    assert_eq!(before["site"], json!({"lat_deg": 40.0, "lon_deg": -75.0}));
    assert_eq!(before["target"]["id"], "NGC 1976");
    let setup = get(&app, "/api/setup").await["setup"].clone();
    assert_eq!(setup["needs_kind"], true);
    assert_eq!(setup["simulated"], true);
    assert_eq!(setup["steps"], json!([]));
    assert_eq!(setup["next"], Value::Null);
    assert_eq!(setup["counts"], json!({"done": 0, "of": 0}));
    assert_eq!(
        setup["resets"],
        json!([
            {"what": "setup", "name": "Start setup again", "clears": "Re-opens every step. Clears nothing."},
            {"what": "aim_point", "name": "Forget aim point", "clears": "Clears the aim point and its aim readings."},
            {"what": "optics", "name": "I changed the optics", "clears": "Re-opens the focus and line-up steps, sets aside their kept results and the flats taken until now, and forgets tonight's focus record and the imaging scale."},
            {"what": "night", "name": "Reset night's model", "clears": "Clears tonight's syncs, zero points and base tilt."},
            {"what": "fixed", "name": "Reset fixed terms", "clears": "Clears the mount's fixed terms and backlash."}
        ])
    );
    assert!(setup.get("kind").is_none());
    assert!(setup.get("kind_set_at").is_none());
    assert!(stored(&scratch.0).get("setup").is_none());

    tokio::time::sleep(Duration::from_secs(2)).await;
    let at = get(&app, "/api/session").await["time"].clone();
    let answer = ok(&app, "PUT", "/api/setup/kind", json!({"kind": "visual"})).await;
    assert_eq!(answer["setup"]["kind"], "visual");
    assert_eq!(answer["setup"]["kind_set_at"], at);
    assert_eq!(answer["setup"]["needs_kind"], false);
    assert_eq!(
        answer["setup"]["steps"]
            .as_array()
            .unwrap()
            .iter()
            .map(|step| step["id"].as_str().unwrap())
            .collect::<Vec<_>>(),
        [
            "equipment",
            "finder_focus",
            "first_solve",
            "improve_goto",
            "line_up"
        ]
    );
    assert_eq!(answer["setup"]["next"], "finder_focus");
    assert_eq!(answer["setup"]["counts"], json!({"done": 2, "of": 5}));
    let other_client = app.clone();
    assert_eq!(
        get(&other_client, "/api/session").await["session_kind"],
        "visual"
    );
    assert_eq!(get(&other_client, "/api/setup").await, answer);
    assert_eq!(stored(&scratch.0)["setup"]["kind"], "visual");
    drop(other_client);
    drop(app);

    let app = sim_console(&scratch.0).await;
    crate::finder_focus_hold::until(&app, "/api/status", |value| {
        ["scope_node", "star_database"].into_iter().all(|key| {
            crate::status_parts::row(&value["status"], key).is_some_and(|row| row["state"] == "up")
        })
    })
    .await;
    let restarted = get(&app, "/api/session").await;
    assert_eq!(restarted["session_kind"], "visual");
    assert_eq!(restarted["site"], before["site"]);
    assert_eq!(restarted["target"]["id"], before["target"]["id"]);
    assert_eq!(get(&app, "/api/setup").await, answer);
    assert_eq!(stored(&scratch.0)["setup"]["kind_set_at"], at);
}

fn fixed_console(folder: &Path, time: f64) -> Router {
    mcp::app(
        AppState::shared(live::DB.clone(), Samples::default())
            .with_session(Session::with_state_file(folder.join("session.json")).unwrap())
            .with_clock(Arc::new(FixedClock(time))),
        "127.0.0.1",
    )
}

#[tokio::test]
async fn repeated_kind_keeps_its_time_and_switching_preserves_saved_evidence() {
    let scratch = Scratch::new("setup-kind-switch");
    seed(&scratch.0, true);
    let mut saved = stored(&scratch.0);
    // Persisted sessions use the catalog's canonical id for M42.
    saved["target"] = json!("NGC 1976");
    saved["aim"] = json!({"x": 700.0, "y": 420.0});
    saved["camera_settings"] = json!({"exposure_ms": 500.0, "gain": "auto", "sigma": 8.0});
    saved["setup"] = json!({"kind": "visual", "kind_set_at": live::START - 10.0,
        "times": {"site": live::START - 20.0, "aim": live::START - 15.0},
        "skips": {"line_up": live::START - 5.0},
        "redos": {"line_up": {"at": live::START - 2.0}}, "push_to_only": true,
        "again_at": live::START - 1.0});
    fs::write(scratch.0.join("session.json"), saved.to_string()).unwrap();
    let app = fixed_console(&scratch.0, live::START);
    let before = get(&app, "/api/session").await;
    let same = ok(
        &app,
        "PUT",
        "/api/setup/kind",
        json!({"kind": "visual", "stop": true}),
    )
    .await;
    assert_eq!(same["setup"]["kind_set_at"], live::START - 10.0);
    assert_eq!(stored(&scratch.0), saved);
    let switched = ok(&app, "PUT", "/api/setup/kind", json!({"kind": "imaging"})).await;
    assert_eq!(switched["setup"]["kind"], "imaging");
    assert_eq!(switched["setup"]["kind_set_at"], live::START);
    assert_eq!(
        switched["setup"]["steps"]
            .as_array()
            .unwrap()
            .iter()
            .map(|step| step["id"].as_str().unwrap())
            .collect::<Vec<_>>(),
        [
            "equipment",
            "finder_focus",
            "first_solve",
            "imaging_focus",
            "line_up",
            "darks_flats"
        ]
    );
    assert_eq!(switched["setup"]["counts"], json!({"done": 0, "of": 5}));
    let mut after = get(&app, "/api/session").await;
    after["session_kind"] = json!("visual");
    assert_eq!(after, before);
    saved["setup"]["kind"] = json!("imaging");
    saved["setup"]["kind_set_at"] = json!(live::START);
    saved["setup"]["switched_from"] = json!("visual");
    assert_eq!(stored(&scratch.0), saved);
}

#[tokio::test]
async fn site_evidence_starts_only_after_a_kind_and_uses_the_edit_time() {
    let scratch = Scratch::new("setup-site-time");
    seed(&scratch.0, false);
    let app = fixed_console(&scratch.0, live::START);
    let site = json!({"site": {"lat_deg": 40, "lon_deg": -75}});
    ok(&app, "PUT", "/api/session", site.clone()).await;
    assert!(stored(&scratch.0).get("setup").is_none());
    ok(&app, "PUT", "/api/setup/kind", json!({"kind": "visual"})).await;
    assert!(stored(&scratch.0)["setup"].get("times").is_none());
    ok(&app, "PUT", "/api/session", site).await;
    assert_eq!(
        stored(&scratch.0)["setup"]["times"],
        json!({"site": live::START})
    );
    ok(&app, "PUT", "/api/session", json!({"min_alt_deg": 20})).await;
    assert_eq!(
        stored(&scratch.0)["setup"]["times"],
        json!({"site": live::START})
    );
}

#[tokio::test]
async fn bad_kind_bodies_and_failed_storage_leave_the_record_unset() {
    let scratch = Scratch::new("setup-kind-errors");
    seed(&scratch.0, true);
    let app = fixed_console(&scratch.0, live::START);
    let before = stored(&scratch.0);
    for body in [
        json!({"kind": "night"}),
        json!({}),
        json!({"kind": "visual", "extra": true}),
        json!({"kind": "visual", "stop": "yes"}),
    ] {
        let (status, error) = live::request(&app, "PUT", "/api/setup/kind", body).await;
        assert_eq!(status, 400, "{error}");
        assert!(error["error"].as_str().is_some_and(|text| !text.is_empty()));
        assert_eq!(stored(&scratch.0), before);
    }
    fs::remove_file(scratch.0.join("session.json")).unwrap();
    fs::create_dir(scratch.0.join("session.json")).unwrap();
    let (status, error) =
        live::request(&app, "PUT", "/api/setup/kind", json!({"kind": "visual"})).await;
    assert_eq!(status, 500, "{error}");
    assert!(error["error"].as_str().is_some_and(|text| !text.is_empty()));
    assert_eq!(get(&app, "/api/setup").await["setup"]["needs_kind"], true);
    assert!(get(&app, "/api/session")
        .await
        .get("session_kind")
        .is_none());
}
