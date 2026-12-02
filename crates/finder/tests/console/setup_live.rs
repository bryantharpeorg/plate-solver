//! 062 US5: the simulated finder focuser and star frames are the solve oracle;
//! stopped focus-aid readings and exact FR-014/025 words are checklist evidence.

use crate::{
    finder_focus_hold::{rig, until},
    support::{live, Scratch},
};
use axum::Router;
use serde_json::{json, Value};
use std::time::Duration;

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (code, body) = live::request(app, method, path, body).await;
    assert_eq!(code, 200, "{body}");
    body
}

fn step<'a>(body: &'a Value, id: &str) -> &'a Value {
    body["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == id)
        .unwrap()
}

#[tokio::test(start_paused = true)]
async fn failing_star_frames_name_the_observers_sigma_even_with_fewer_than_ten_stars() {
    let scratch = Scratch::new("setup-failing-sigma");
    let rig = rig(&scratch.0, true);
    rig.sim.set_finder_focus_error(100.0);
    ok(
        &rig.app,
        "PUT",
        "/api/session",
        json!({"camera_settings": {"sigma": 50}}),
    )
    .await;
    ok(
        &rig.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind": "visual"}),
    )
    .await;
    let recording = ok(&rig.app, "POST", "/api/record", json!({"on": true})).await;
    let folder = scratch
        .0
        .join(recording["recording"]["folder"].as_str().unwrap());
    until(&rig.app, "/api/session", |_| {
        !crate::finder_focus_hold::frames(&folder).is_empty()
    })
    .await;
    let before = ok(&rig.app, "GET", "/api/setup", Value::Null).await;
    assert_eq!(
        step(&before, "first_solve")["reason"],
        "No push-to; no GoTo."
    );
    tokio::time::sleep(Duration::from_secs(31)).await;
    let frames = crate::finder_focus_hold::frames(&folder);
    assert!(frames.len() >= 10);
    assert!(frames
        .iter()
        .all(|frame| frame["centroids"].as_array().unwrap().len() < 10));
    let session = ok(&rig.app, "GET", "/api/session", Value::Null).await;
    assert!(session["pointing"].is_null(), "{session}");
    let setup = ok(&rig.app, "GET", "/api/setup", Value::Null).await;
    assert_eq!(step(&setup, "first_solve")["state"], "not_done");
    assert_eq!(
        step(&setup, "first_solve")["reason"],
        "Solves failing · σ is your 50, recommended 8"
    );
}

#[tokio::test(start_paused = true)]
async fn stopping_a_finder_camera_focus_aid_after_a_reading_ticks_focus_without_a_note() {
    let scratch = Scratch::new("setup-focus-aid");
    let rig = rig(&scratch.0, true);
    ok(
        &rig.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind": "visual"}),
    )
    .await;
    let recording = ok(&rig.app, "POST", "/api/record", json!({"on": true})).await;
    let folder = scratch
        .0
        .join(recording["recording"]["folder"].as_str().unwrap());
    crate::finder_focus_hold::settled(&rig.app, &folder).await;
    until(&rig.app, "/api/session", |v| {
        v["pointing"]["source"] == "live"
    })
    .await;
    let before = ok(&rig.app, "GET", "/api/setup", Value::Null).await;
    assert_eq!(step(&before, "finder_focus")["state"], "not_done");
    ok(&rig.app, "POST", "/api/finder-camera/focus", json!({})).await;
    until(&rig.app, "/api/finder-camera/focus", |v| {
        v["focus"]["readings"].as_u64().unwrap_or(0) >= 1
    })
    .await;
    let running = ok(&rig.app, "GET", "/api/setup", Value::Null).await;
    assert_eq!(step(&running, "finder_focus")["state"], "not_done");
    let stopped = ok(&rig.app, "DELETE", "/api/finder-camera/focus", Value::Null).await;
    assert_eq!(stopped["focus"]["ended"], "stopped");
    let done = ok(&rig.app, "GET", "/api/setup", Value::Null).await;
    assert_eq!(step(&done, "finder_focus")["state"], "done");
    assert_eq!(step(&done, "finder_focus")["reason"], Value::Null);
    assert!(step(&done, "finder_focus").get("note").is_none());
    let stored: Value =
        serde_json::from_slice(&std::fs::read(scratch.0.join("session.json")).unwrap()).unwrap();
    assert!(stored["setup"]["times"]["finder_focus"].is_number());
}

#[tokio::test(start_paused = true)]
async fn failing_overrides_use_ms_and_automatic_when_no_automatic_frame_has_arrived() {
    let scratch = Scratch::new("setup-failing-fixed");
    let rig = rig(&scratch.0, true);
    rig.node.service().controls().stop_frames();
    rig.sim.set_finder_focus_error(100.0);
    ok(
        &rig.app,
        "PUT",
        "/api/session",
        json!({"camera_settings": {
            "exposure_ms": 1000, "gain": 2, "sigma": 50
        }}),
    )
    .await;
    ok(
        &rig.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind": "visual"}),
    )
    .await;
    until(&rig.app, "/api/session", |v| v["node"]["connected"] == true).await;
    tokio::time::sleep(Duration::from_secs(1)).await;
    rig.node.service().controls().start_frames();
    tokio::time::sleep(Duration::from_secs(31)).await;
    let setup = ok(&rig.app, "GET", "/api/setup", Value::Null).await;
    assert_eq!(step(&setup, "first_solve")["reason"],
        "Solves failing · exposure is your 1000 ms, recommended automatic · gain is your 2, recommended automatic · σ is your 50, recommended 8");
    rig.node.service().controls().stop_frames();
    tokio::time::sleep(Duration::from_secs(10)).await;
    let status = ok(&rig.app, "GET", "/api/status", Value::Null).await;
    assert_eq!(
        crate::status_parts::row(&status["status"], "finder_camera").unwrap()["state"],
        "down"
    );
    let stopped = ok(&rig.app, "GET", "/api/setup", Value::Null).await;
    assert_eq!(
        step(&stopped, "first_solve")["reason"],
        "No push-to; no GoTo."
    );
}

#[tokio::test(start_paused = true)]
async fn failing_without_overrides_and_with_last_automatic_values() {
    let scratch = Scratch::new("setup-failing-auto");
    let rig = rig(&scratch.0, true);
    rig.sim.set_finder_focus_error(100.0);
    ok(
        &rig.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind": "visual"}),
    )
    .await;
    let recording = ok(&rig.app, "POST", "/api/record", json!({"on": true})).await;
    let folder = scratch
        .0
        .join(recording["recording"]["folder"].as_str().unwrap());
    until(&rig.app, "/api/session", |_| {
        !crate::finder_focus_hold::frames(&folder).is_empty()
    })
    .await;
    tokio::time::sleep(Duration::from_secs(31)).await;
    let setup = ok(&rig.app, "GET", "/api/setup", Value::Null).await;
    assert_eq!(step(&setup, "first_solve")["reason"], "Solves failing");
    ok(
        &rig.app,
        "PUT",
        "/api/session",
        json!({"camera_settings": {"exposure_ms": 1000, "gain": 2}}),
    )
    .await;
    until(&rig.app, "/api/session", |_| {
        crate::finder_focus_hold::frames(&folder)
            .last()
            .is_some_and(|frame| {
                frame["settings"]["exposure_ms"] == 1000.0 && frame["settings"]["gain"] == 2.0
            })
    })
    .await;
    // Independent oracle: the last recorded frame made under automatic control.
    let frames = crate::finder_focus_hold::frames(&folder);
    let exposure = frames
        .iter()
        .rev()
        .find(|frame| frame["settings"]["exposure_ms"].is_null())
        .unwrap()["exposure_ms"]
        .as_f64()
        .unwrap();
    let gain = frames
        .iter()
        .rev()
        .find(|frame| frame["settings"]["gain"].is_null())
        .unwrap()["gain"]
        .as_f64()
        .unwrap();
    let setup = ok(&rig.app, "GET", "/api/setup", Value::Null).await;
    assert_eq!(step(&setup, "first_solve")["reason"], format!(
        "Solves failing · exposure is your 1000 ms, recommended {exposure} ms · gain is your 2, recommended {gain}"));
}
