//! 062 US4: the specification's ordered lists, exact words and counts are the
//! oracles; live solves and syncs come from the simulator under paused time.

use crate::{
    finder_focus_hold::{restart, rig, until},
    setup_kind::{seed, sim_console},
    status_parts::row,
    support::{live, Scratch},
};
use axum::Router;
use serde_json::{json, Value};
use std::{fs, sync::Arc};

const SETUP: &str = "/api/setup";
const EQUIPMENT: &str = "/api/setup/steps/equipment";

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (code, answer) = live::request(app, method, path, body).await;
    assert_eq!(code, 200, "{answer}");
    answer
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

fn step<'a>(setup: &'a Value, id: &str) -> &'a Value {
    setup["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == id)
        .unwrap_or_else(|| panic!("missing {id}: {setup}"))
}

fn consistent(setup: &Value, ids: &[&str], of: usize) {
    let steps = setup["steps"].as_array().unwrap();
    assert_eq!(
        steps
            .iter()
            .map(|step| step["id"].as_str().unwrap())
            .collect::<Vec<_>>(),
        ids
    );
    let next = steps.iter().find(|step| step["state"] == "not_done");
    assert_eq!(
        setup["next"],
        next.map_or(Value::Null, |step| step["id"].clone())
    );
    assert_eq!(setup["counts"]["of"], of);
    assert_eq!(
        setup["counts"]["done"],
        steps
            .iter()
            .filter(|step| step["optional"] != true && step["state"] == "done")
            .count()
    );
}

const VISUAL: &[&str] = &[
    "equipment",
    "finder_focus",
    "first_solve",
    "improve_goto",
    "line_up",
];
const IMAGING: &[&str] = &[
    "equipment",
    "finder_focus",
    "first_solve",
    "improve_goto",
    "imaging_focus",
    "line_up",
    "darks_flats",
];

async fn live_field(app: &Router) {
    until(app, "/api/status", |v| {
        row(&v["status"], "star_database").is_some_and(|r| r["state"] == "up")
    })
    .await;
}

#[tokio::test(start_paused = true)]
async fn visual_steps_tick_equipment_and_tonights_first_sync() {
    let scratch = Scratch::new("setup-visual-steps");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    ok(&app, "POST", "/api/sim/frames", json!({"running": false})).await;
    let before = ok(&app, "PUT", "/api/setup/kind", json!({"kind": "visual"})).await;
    consistent(&before["setup"], VISUAL, 5);
    assert_eq!(step(&before["setup"], "first_solve")["state"], "not_done");
    assert_eq!(
        step(&before["setup"], "first_solve")["reason"],
        "No push-to; no GoTo."
    );
    ok(&app, "POST", "/api/sim/frames", json!({"running": true})).await;
    live_field(&app).await;
    until(&app, "/api/session", |v| {
        v["model"]["syncs"].as_u64().unwrap_or(0) > 0
    })
    .await;
    let after = get(&app, SETUP).await;
    let setup = &after["setup"];
    consistent(setup, VISUAL, 5);
    assert_eq!(step(setup, "equipment")["state"], "done");
    assert_eq!(step(setup, "equipment")["reason"], Value::Null);
    assert_eq!(step(setup, "equipment")["unavailable"], Value::Null);
    assert_eq!(
        step(setup, "equipment")["checks"],
        json!(["Covers off", "Level the base", "12 V before USB"])
    );
    assert_eq!(step(setup, "first_solve")["state"], "done");
    assert_eq!(step(setup, "first_solve")["reason"], Value::Null);
    assert!(step(setup, "first_solve").get("kept").is_none());
    assert_eq!(setup["next"], "finder_focus");
    assert_eq!(setup["counts"], json!({"done": 2, "of": 5}));
    for (id, words) in [
        ("finder_focus", "Solves may fail."),
        ("improve_goto", "GoTos land a few degrees off before they correct."),
        ("line_up", "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target."),
    ] {
        assert_eq!(step(setup, id)["state"], "not_done");
        assert_eq!(step(setup, id)["reason"], words);
        assert_eq!(step(setup, id)["unavailable"], words);
    }
}

#[tokio::test(start_paused = true)]
async fn imaging_steps_include_the_optional_darks_and_flats() {
    let scratch = Scratch::new("setup-imaging-steps");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    let answer = ok(&app, "PUT", "/api/setup/kind", json!({"kind": "imaging"})).await;
    let setup = &answer["setup"];
    consistent(setup, IMAGING, 6);
    assert_eq!(step(setup, "darks_flats")["optional"], true);
    for (id, words) in [
        ("imaging_focus", "The imaging run's focus check will pause."),
        ("darks_flats", "Subs stack uncalibrated."),
    ] {
        assert_eq!(step(setup, id)["state"], "not_done");
        assert_eq!(step(setup, id)["reason"], words);
        assert_eq!(step(setup, id)["unavailable"], words);
    }
}

#[tokio::test(start_paused = true)]
async fn missing_site_uses_the_status_words_and_imaging_physical_checks() {
    let scratch = Scratch::new("setup-steps-site");
    seed(&scratch.0, false);
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", "/api/setup/kind", json!({"kind": "imaging"})).await;
    until(&app, "/api/imaging", |v| v["state"] == "ready").await;
    live_field(&app).await;
    let before = get(&app, SETUP).await;
    let setup = &before["setup"];
    consistent(setup, IMAGING, 6);
    assert_eq!(setup["next"], "equipment");
    let equipment = step(setup, "equipment");
    assert_eq!(equipment["state"], "not_done");
    assert_eq!(equipment["missing"], json!(["site"]));
    assert_eq!(equipment["reason"], "Not set · set it on Start");
    assert_eq!(equipment["unavailable"], equipment["reason"]);
    assert_eq!(
        equipment["checks"],
        json!([
            "Covers off",
            "Level the base",
            "12 V before USB",
            "Imaging camera on before INDI starts"
        ])
    );
    ok(
        &app,
        "PUT",
        "/api/session",
        json!({"site": {"lat_deg": 40, "lon_deg": -75}}),
    )
    .await;
    let after = get(&app, SETUP).await;
    consistent(&after["setup"], IMAGING, 6);
    assert_eq!(step(&after["setup"], "equipment")["state"], "done");
}

#[tokio::test(start_paused = true)]
async fn push_to_only_survives_restart_and_uses_each_consoles_live_pointing() {
    let scratch = Scratch::new("setup-steps-push-to");
    let rig = rig(&scratch.0, false);
    ok(
        &rig.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind": "visual"}),
    )
    .await;
    live_field(&rig.app).await;
    let before = get(&rig.app, SETUP).await;
    consistent(&before["setup"], VISUAL, 5);
    assert_eq!(
        step(&before["setup"], "equipment")["missing"],
        json!(["mount"])
    );
    assert_eq!(
        step(&before["setup"], "equipment")["reason"],
        "No mount answers: 12 V before USB, or choose push-to only"
    );
    assert_eq!(step(&before["setup"], "first_solve")["state"], "not_done");
    let after = ok(
        &rig.app,
        "POST",
        EQUIPMENT,
        json!({"action": "push_to_only"}),
    )
    .await;
    let push_steps = &["equipment", "finder_focus", "first_solve", "line_up"];
    consistent(&after["setup"], push_steps, 4);
    assert_eq!(step(&after["setup"], "equipment")["state"], "done");
    assert_eq!(step(&after["setup"], "first_solve")["state"], "done");
    assert_eq!(step(&after["setup"], "first_solve")["note"], "Push-to only");
    let crate::finder_focus_hold::Rig { app, sim, node } = rig;
    drop(app);
    node.service().controls().stop_frames();
    let app = restart(&sim, &node, &scratch.0);
    let before = get(&app, SETUP).await;
    consistent(&before["setup"], push_steps, 4);
    assert_eq!(step(&before["setup"], "first_solve")["state"], "not_done");
    node.service().controls().start_frames();
    live_field(&app).await;
    let after = get(&app, SETUP).await;
    consistent(&after["setup"], push_steps, 4);
    assert_eq!(step(&after["setup"], "equipment")["state"], "done");
    assert_eq!(step(&after["setup"], "first_solve")["state"], "done");
    assert_eq!(step(&after["setup"], "first_solve")["note"], "Push-to only");
    let with_mount = ok(&app, "POST", EQUIPMENT, json!({"action": "with_mount"})).await;
    consistent(&with_mount["setup"], VISUAL, 5);
    assert_eq!(
        step(&with_mount["setup"], "equipment")["missing"],
        json!(["mount"])
    );
}

#[tokio::test(start_paused = true)]
async fn imaging_without_a_camera_names_the_absent_status_row() {
    let scratch = Scratch::new("setup-steps-no-imaging-camera");
    let rig = rig(&scratch.0, true);
    ok(
        &rig.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind": "imaging"}),
    )
    .await;
    live_field(&rig.app).await;
    let answer = get(&rig.app, SETUP).await;
    consistent(&answer["setup"], IMAGING, 6);
    let equipment = step(&answer["setup"], "equipment");
    assert_eq!(equipment["state"], "not_done");
    assert_eq!(equipment["missing"], json!(["imaging_camera"]));
    assert_eq!(
        equipment["reason"],
        "Turn the imaging camera on before INDI starts"
    );
    assert_eq!(equipment["unavailable"], equipment["reason"]);
}

#[tokio::test(start_paused = true)]
async fn a_mount_answering_clears_the_saved_push_to_choice() {
    let scratch = Scratch::new("setup-steps-mount-returns");
    let rig = rig(&scratch.0, false);
    ok(
        &rig.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind": "visual"}),
    )
    .await;
    live_field(&rig.app).await;
    ok(
        &rig.app,
        "POST",
        EQUIPMENT,
        json!({"action": "push_to_only"}),
    )
    .await;
    // The scope node describes its mount at startup; restart it with the mount.
    let crate::finder_focus_hold::Rig { app, sim, node: _ } = rig;
    drop(app);
    sim.connect_mount(simulator::mount::SimMount::new(sim.clock().clone()));
    let node =
        Arc::new(simulator::SimNode::new(sim.clone(), "test-token", Default::default()).unwrap());
    let app = restart(&sim, &node, &scratch.0);
    until(&app, "/api/status", |v| {
        row(&v["status"], "mount").is_some_and(|r| r["state"] == "up")
    })
    .await;
    live_field(&app).await;
    let setup = get(&app, SETUP).await;
    consistent(&setup["setup"], VISUAL, 5);
    assert_eq!(step(&setup["setup"], "equipment")["state"], "done");
    assert!(step(&setup["setup"], "first_solve").get("note").is_none());
    let saved: Value =
        serde_json::from_slice(&fs::read(scratch.0.join("session.json")).unwrap()).unwrap();
    assert!(saved["setup"].get("push_to_only").is_none());
}

#[tokio::test(start_paused = true)]
async fn ordered_missing_parts_copy_the_first_status_rows_words() {
    let scratch = Scratch::new("setup-steps-missing-rows");
    seed(&scratch.0, false);
    let session =
        finder::session::Session::with_state_file(scratch.0.join("session.json")).unwrap();
    let state = finder::AppState::shared(live::DB.clone(), finder::samples::Samples::default())
        .with_session(session)
        .with_clock(Arc::new(finder::session::FixedClock(live::START)));
    let app = finder::router(state);
    let setup = ok(&app, "PUT", "/api/setup/kind", json!({"kind": "imaging"})).await;
    let equipment = step(&setup["setup"], "equipment");
    assert_eq!(
        equipment["missing"],
        json!([
            "site",
            "scope_node",
            "star_database",
            "mount",
            "imaging_camera"
        ])
    );
    let status = get(&app, "/api/status").await;
    assert_eq!(
        equipment["reason"],
        row(&status["status"], "site").unwrap()["words"]
    );
    let setup = ok(
        &app,
        "PUT",
        "/api/session",
        json!({"site": {"lat_deg": 40, "lon_deg": -75}}),
    )
    .await;
    assert!(setup["site"].is_object());
    let setup = get(&app, SETUP).await;
    assert_eq!(
        step(&setup["setup"], "equipment")["reason"],
        row(&status["status"], "scope_node").unwrap()["words"]
    );
}

#[tokio::test(start_paused = true)]
async fn equipment_actions_reject_unknown_inputs_and_do_not_commit_a_failed_write() {
    let scratch = Scratch::new("setup-steps-actions");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", "/api/setup/kind", json!({"kind": "visual"})).await;
    for (id, action, words) in [
        ("bogus", "push_to_only", "unknown step \"bogus\""),
        (
            "equipment",
            "bogus",
            "unknown action \"bogus\" for equipment",
        ),
        (
            "finder_focus",
            "push_to_only",
            "unknown action \"push_to_only\" for finder_focus",
        ),
        ("line_up", "bogus", "unknown action \"bogus\" for line_up"),
    ] {
        let (code, body) = live::request(
            &app,
            "POST",
            &format!("/api/setup/steps/{id}"),
            json!({"action": action}),
        )
        .await;
        assert_eq!(code, 400);
        assert_eq!(body["error"], words);
    }
    for body in [
        json!({}),
        json!({"action": 1}),
        json!({"action": "with_mount", "extra": true}),
    ] {
        let (code, body) = live::request(&app, "POST", EQUIPMENT, body).await;
        assert_eq!(code, 400);
        assert!(!body["error"].as_str().unwrap().is_empty());
    }
    fs::remove_file(scratch.0.join("session.json")).unwrap();
    fs::create_dir(scratch.0.join("session.json")).unwrap();
    let (code, body) =
        live::request(&app, "POST", EQUIPMENT, json!({"action": "push_to_only"})).await;
    assert_eq!(code, 500, "{body}");
    assert!(!body["error"].as_str().unwrap().is_empty());
    consistent(&get(&app, SETUP).await["setup"], VISUAL, 5);
}

#[tokio::test(start_paused = true)]
async fn tonight_uses_solar_noon_and_twelve_hours_without_a_site() {
    use finder::{
        session::{FixedClock, Session},
        setup::{Kind, StepId},
        sky::Frame,
    };
    let state = finder::AppState::shared(live::DB.clone(), finder::samples::Samples::default())
        .with_session(Session::default())
        .with_clock(Arc::new(FixedClock(live::START)));
    let session = state.session();
    session
        .edit(
            serde_json::from_value(json!({"site": {"lat_deg": 40, "lon_deg": -75}})).unwrap(),
            live::START,
        )
        .unwrap();
    session
        .update_setup(|record| {
            record.kind = Some(Kind::Visual);
            record.push_to_only = true;
            record.times.site = Some(live::START - 11.0 * 3600.0);
        })
        .unwrap();
    let frame = Frame::from_solution(&plate_solver::Solution {
        ra: Some(1.0),
        dec: Some(0.1),
        roll: Some(0.0),
        camera: Some(math_core::PinholeCamera::new(
            1456.0,
            1088.0,
            12_f64.to_radians(),
        )),
        ..Default::default()
    })
    .unwrap();
    let first_state = |view: &finder::setup::SetupView| {
        view.steps
            .iter()
            .find(|step| step.id == StepId::FirstSolve)
            .unwrap()
            .state
    };
    // Fixture: START is 2026-01-16 02:00 UTC. At 75° W the previous solar
    // noon is near 17:10 UTC: 15:00 belongs to the prior night, 18:00 to this one.
    // These instants are over an hour from the boundary; classification is exact.
    session.record_pointing(frame, 1.0, 0.1, live::START);
    assert_eq!(
        first_state(&finder::setup::checklist(&state).await),
        "not_done"
    );
    session
        .record_live_pointing(frame, live::START - 11.0 * 3600.0, 1)
        .unwrap();
    let view = finder::setup::checklist(&state).await;
    assert_eq!(first_state(&view), "not_done");
    assert_eq!(
        view.steps[0].kept.as_ref().unwrap().from,
        Some(live::START - 11.0 * 3600.0)
    );
    session
        .record_live_pointing(frame, live::START - 8.0 * 3600.0, 2)
        .unwrap();
    session
        .update_setup(|record| record.times.site = Some(live::START - 8.0 * 3600.0))
        .unwrap();
    let view = finder::setup::checklist(&state).await;
    assert_eq!(first_state(&view), "done");
    assert!(view.steps[0].kept.is_none());
    assert!(view
        .steps
        .iter()
        .find(|step| step.id == StepId::FirstSolve)
        .unwrap()
        .kept
        .is_none());
    session
        .update_setup(|record| record.again_at = Some(live::START - 7.0 * 3600.0))
        .unwrap();
    assert_eq!(
        first_state(&finder::setup::checklist(&state).await),
        "not_done"
    );
    // Yesterday's reset no longer restricts evidence from tonight.
    session
        .update_setup(|record| record.again_at = Some(live::START - 86400.0))
        .unwrap();
    assert_eq!(first_state(&finder::setup::checklist(&state).await), "done");
    session
        .edit(
            serde_json::from_value(json!({"site": null})).unwrap(),
            live::START,
        )
        .unwrap();
    for (age, expected) in [(12.0 * 3600.0 + 1.0, "not_done"), (12.0 * 3600.0, "done")] {
        session
            .record_live_pointing(frame, live::START - age, 3)
            .unwrap();
        assert_eq!(
            first_state(&finder::setup::checklist(&state).await),
            expected
        );
    }
}
