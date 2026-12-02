//! 062 US2: the route contract and recorded star frames are independent oracles.
//! Values compare exactly (±0); restart cleanup has a 5 s paused-clock deadline.

use crate::{
    finder_focus_aid::call,
    finder_focus_hold::{frames, restart, rig, settled, until, Rig},
    support::Scratch,
};
use axum::{
    body::{to_bytes, Body},
    http::Request,
    Router,
};
use serde_json::{json, Value};
use std::{fs, path::Path, path::PathBuf, time::Duration};
use tower::ServiceExt;

const OVERRIDES: &str = "/api/overrides";
const FOCUS: &str = "/api/finder-camera/focus";

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, body) = call(app, method, path, body).await;
    assert_eq!(status, 200, "{body}");
    body
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

async fn record(app: &Router, folder: &Path) -> PathBuf {
    let view = ok(app, "POST", "/api/record", json!({"on": true})).await;
    folder.join(view["recording"]["folder"].as_str().unwrap())
}

fn entry<'a>(view: &'a Value, setting: &str) -> &'a Value {
    view["overrides"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["setting"] == setting)
        .expect("every named setting has an entry")
}

#[tokio::test(start_paused = true)]
async fn automatic_settings_show_recommendations_and_latest_automatic_values() {
    let scratch = Scratch::new("overrides-auto");
    let rig = rig(&scratch.0, false);
    // Run-only automatic values do not exist before any star frame.
    let initial = get(&rig.app, OVERRIDES).await;
    assert!(entry(&initial, "finder_camera.exposure_ms")
        .get("auto_now")
        .is_none());
    assert!(entry(&initial, "finder_camera.gain")
        .get("auto_now")
        .is_none());
    let folder = record(&rig.app, &scratch.0).await;
    let latest = settled(&rig.app, &folder).await;
    assert!(latest["settings"]["exposure_ms"].is_null());
    assert!(latest["settings"]["gain"].is_null());
    let view = get(&rig.app, OVERRIDES).await;
    assert_eq!(
        view,
        json!({"overrides": [
            {"setting": "finder_camera.exposure_ms", "value": "auto",
             "recommended": "auto", "override": false, "auto_now": latest["exposure_ms"]},
            {"setting": "finder_camera.gain", "value": "auto",
             "recommended": "auto", "override": false, "auto_now": latest["gain"]},
            {"setting": "finder_camera.sigma", "value": 8.0,
             "recommended": 8.0, "override": false}
        ], "held": null})
    );
}

fn observer_values(view: &Value) {
    let exposure = entry(view, "finder_camera.exposure_ms");
    assert_eq!(exposure["value"], 1000.0);
    assert_eq!(exposure["recommended"], "auto");
    assert_eq!(exposure["override"], true);
    let sigma = entry(view, "finder_camera.sigma");
    assert_eq!(sigma["value"], 5.0);
    assert_eq!(sigma["recommended"], 8.0);
    assert_eq!(sigma["override"], true);
    assert_eq!(entry(view, "finder_camera.gain")["override"], false);
}

#[tokio::test(start_paused = true)]
async fn overrides_survive_restart_and_clear_through_the_session_edit() {
    let scratch = Scratch::new("overrides-kept");
    let Rig { app, sim, node } = rig(&scratch.0, false);
    let folder = record(&app, &scratch.0).await;
    let automatic = settled(&app, &folder).await;
    let before = get(&app, OVERRIDES).await;
    assert_eq!(
        entry(&before, "finder_camera.exposure_ms")["auto_now"],
        automatic["exposure_ms"]
    );
    ok(
        &app,
        "PUT",
        "/api/session",
        json!({"camera_settings": {"exposure_ms": 1000, "sigma": 5}}),
    )
    .await;
    observer_values(&get(&app, OVERRIDES).await);
    until(&app, "/api/session", |_| {
        frames(&folder)
            .last()
            .is_some_and(|frame| frame["settings"]["exposure_ms"] == 1000.0)
    })
    .await;
    // Fixed star frames must not replace the last automatically controlled value.
    assert_eq!(
        entry(&get(&app, OVERRIDES).await, "finder_camera.exposure_ms")["auto_now"],
        automatic["exposure_ms"]
    );
    drop(app);
    let app = restart(&sim, &node, &scratch.0);
    let view = get(&app, OVERRIDES).await;
    observer_values(&view);
    assert!(entry(&view, "finder_camera.exposure_ms")
        .get("auto_now")
        .is_none());
    let folder = record(&app, &scratch.0).await;
    let before = settled(&app, &folder).await;
    assert_eq!(before["exposure_ms"], 1000.0);
    assert_eq!(
        ok(&app, "POST", FOCUS, json!({})).await["focus"]["state"],
        "running"
    );
    until(&app, FOCUS, |view| {
        view["focus"]["readings"].as_u64().unwrap_or(0) >= 3
    })
    .await;
    let view = get(&app, OVERRIDES).await;
    observer_values(&view);
    assert_eq!(
        view["held"],
        json!({"by": "the finder camera's focus aid", "gain": before["gain"]})
    );
    for frame in frames(&folder)
        .iter()
        .filter(|frame| !frame["settings"]["gain"].is_null())
    {
        assert_eq!(frame["settings"]["gain"], view["held"]["gain"]);
        assert_eq!(frame["settings"]["exposure_ms"], 1000.0);
    }
    ok(&app, "DELETE", FOCUS, Value::Null).await;
    assert_eq!(get(&app, OVERRIDES).await["held"], Value::Null);

    let response = app
        .clone()
        .oneshot(
            Request::builder()
                .method("DELETE")
                .uri("/api/overrides/finder_camera.exposure_ms")
                .header("host", "localhost")
                .header("origin", "http://elsewhere.example")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), 403);
    observer_values(&get(&app, OVERRIDES).await);
    let view = ok(
        &app,
        "DELETE",
        "/api/overrides/finder_camera.exposure_ms",
        Value::Null,
    )
    .await;
    assert_eq!(entry(&view, "finder_camera.exposure_ms")["value"], "auto");
    assert_eq!(entry(&view, "finder_camera.exposure_ms")["override"], false);
    assert_eq!(entry(&view, "finder_camera.sigma")["value"], 5.0);
    let session = get(&app, "/api/session").await;
    assert_eq!(session["camera_settings"]["exposure_ms"], "auto");
    assert_eq!(session["camera_settings"]["sigma"], 5.0);
    let (status, body) = call(
        &app,
        "DELETE",
        "/api/overrides/finder_camera.focus",
        Value::Null,
    )
    .await;
    assert_eq!(status, 400);
    assert_eq!(
        body,
        json!({"error": "unknown setting \"finder_camera.focus\""})
    );
    // All three named settings clear independently through the same core.
    ok(
        &app,
        "PUT",
        "/api/session",
        json!({"camera_settings": {"gain": 2}}),
    )
    .await;
    let view = ok(
        &app,
        "DELETE",
        "/api/overrides/finder_camera.gain",
        Value::Null,
    )
    .await;
    assert_eq!(entry(&view, "finder_camera.gain")["value"], "auto");
    assert_eq!(entry(&view, "finder_camera.sigma")["value"], 5.0);
    let view = ok(
        &app,
        "DELETE",
        "/api/overrides/finder_camera.sigma",
        Value::Null,
    )
    .await;
    assert_eq!(entry(&view, "finder_camera.sigma")["value"], 8.0);
    assert_eq!(entry(&view, "finder_camera.sigma")["override"], false);
    // Read the rejected response too, so a non-JSON refusal cannot go unnoticed.
    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    assert!(serde_json::from_slice::<Value>(&bytes).unwrap()["error"].is_string());
}

#[tokio::test(start_paused = true)]
async fn dropping_a_holding_console_restarts_automatic_within_five_seconds() {
    let scratch = Scratch::new("overrides-restart-hold");
    let Rig { app, sim, node } = rig(&scratch.0, false);
    let folder = record(&app, &scratch.0).await;
    let before = settled(&app, &folder).await;
    ok(&app, "POST", FOCUS, json!({})).await;
    until(&app, FOCUS, |view| {
        view["focus"]["readings"].as_u64().unwrap_or(0) >= 3
    })
    .await;
    assert_eq!(
        get(&app, OVERRIDES).await["held"],
        json!({
            "by": "the finder camera's focus aid", "exposure_ms": before["exposure_ms"], "gain": before["gain"]
        })
    );
    let held = frames(&folder).pop().unwrap();
    assert_eq!(held["settings"]["exposure_ms"], before["exposure_ms"]);
    assert_eq!(held["settings"]["gain"], before["gain"]);
    drop(app);
    let app = restart(&sim, &node, &scratch.0);
    until(&app, "/api/session", |v| v["node"]["connected"] == true).await;
    let connected = sim.clock().now();
    let folder = record(&app, &scratch.0).await;
    for _ in 0..50 {
        tokio::time::sleep(Duration::from_millis(100)).await;
        if let Some(frame) = frames(&folder).last() {
            assert!(frame["settings"]["exposure_ms"].is_null(), "{frame}");
            assert!(frame["settings"]["gain"].is_null(), "{frame}");
            assert!(sim.clock().now() - connected <= 5.0);
            assert_eq!(get(&app, OVERRIDES).await["held"], Value::Null);
            let stored: Value =
                serde_json::from_slice(&fs::read(scratch.0.join("session.json")).unwrap()).unwrap();
            assert!(stored.get("camera_settings").is_none());
            return;
        }
    }
    panic!("no automatic star frame within 5 s of the new connection");
}
