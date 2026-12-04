//! US1: saved stack downloads. Oracles: the route contract and the stand-in
//! stack folder's FITS bytes; statuses, headers and bytes agree exactly.

use axum::{
    body::{to_bytes, Body},
    http::{header, Request, StatusCode},
    Router,
};
use serde_json::{json, Value};
use std::fs;
use tower::ServiceExt;

use crate::{
    stack_loop::{stand_in_rig, wait_stack, ScriptedSolver},
    support::live::request,
};

const STACK: &str = "/api/imaging/stack";
const FITS: &str = "/api/imaging/stack/stack.fits";

async fn no_saved_stack(app: &Router) {
    let (status, body) = request(app, "GET", FITS, Value::Null).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body, json!({"error":"the console holds no saved stack"}));
}

/// US1-S1: neither an absent stack nor a running or unsaved stack has a FITS.
#[tokio::test(start_paused = true)]
async fn no_stack_or_running_stack_has_no_download() {
    let rig = stand_in_rig("stack-save-missing", ScriptedSolver::new(), None).await;
    no_saved_stack(&rig.app).await;

    let (status, view) = request(&rig.app, "POST", STACK, json!({})).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    assert_eq!(view["stack"]["state"], "stacking");
    no_saved_stack(&rig.app).await;
    let stack = wait_stack(&rig, |s| s["stacked"].as_u64().unwrap() >= 3).await;
    no_saved_stack(&rig.app).await;

    // A failed save also has no download, even though the stack has ended.
    let folder = rig.root.join("runs").join(stack["id"].as_str().unwrap());
    fs::create_dir(folder.join("stack.fits.part")).unwrap();
    let (status, ended) = request(&rig.app, "DELETE", STACK, Value::Null).await;
    assert_eq!(status, StatusCode::OK, "{ended}");
    assert_eq!(ended["stack"]["state"], "ended");
    assert!(ended["stack"]["save_error"].is_string());
    assert!(ended["stack"].get("files").is_none());
    no_saved_stack(&rig.app).await;
}

/// US1-S2: any reader receives the saved file unchanged, named for its stack.
#[tokio::test(start_paused = true)]
async fn stopped_stack_download_matches_the_saved_fits() {
    let rig = stand_in_rig("stack-save-fits", ScriptedSolver::new(), None).await;
    let (status, started) = request(&rig.app, "POST", STACK, json!({})).await;
    assert_eq!(status, StatusCode::OK, "{started}");
    wait_stack(&rig, |s| s["stacked"].as_u64().unwrap() >= 3).await;
    let (status, ended) = request(&rig.app, "DELETE", STACK, Value::Null).await;
    assert_eq!(status, StatusCode::OK, "{ended}");
    let stack = &ended["stack"];
    assert_eq!(stack["state"], "ended");
    let id = stack["id"].as_str().unwrap();
    assert_eq!(stack["id"], started["stack"]["id"]);
    let path = rig.root.join("runs").join(id).join("stack.fits");
    assert_eq!(stack["files"]["fits"], format!("runs/{id}/stack.fits"));
    let expected = fs::read(&path).unwrap();
    assert!(!expected.is_empty());

    let response = rig
        .app
        .clone()
        .oneshot(
            Request::builder()
                .uri(FITS)
                .header(header::ORIGIN, "null")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(response.headers()[header::CONTENT_TYPE], "application/fits");
    assert_eq!(
        response.headers()[header::CONTENT_DISPOSITION],
        format!("attachment; filename=\"{id}.fits\"")
    );
    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    assert_eq!(bytes.as_ref(), expected);

    // The view alone cannot promise a download after its file disappears.
    let kept = path.with_extension("kept");
    fs::rename(&path, &kept).unwrap();
    no_saved_stack(&rig.app).await;
    fs::rename(kept, &path).unwrap();

    // A new stack replaces the latest one; its predecessor is not served.
    let (status, next) = request(&rig.app, "POST", STACK, json!({})).await;
    assert_eq!(status, StatusCode::OK, "{next}");
    assert_ne!(next["stack"]["id"], id);
    assert!(path.is_file());
    no_saved_stack(&rig.app).await;
    let (status, ended) = request(&rig.app, "DELETE", STACK, Value::Null).await;
    assert_eq!(status, StatusCode::OK, "{ended}");
}

/// US1-S3: the documented download immediately follows the stack preview.
#[test]
fn readme_lists_the_fits_after_the_preview() {
    let readme = include_str!("../../README.md");
    let mut rows = readme.lines();
    rows.find(|line| line.starts_with("| `GET /api/imaging/stack/preview.jpg` |"))
        .expect("the stack preview route row");
    assert!(rows
        .next()
        .unwrap()
        .starts_with("| `GET /api/imaging/stack/stack.fits` |"));
}
