//! 063 US16: the simulator's focus error ends a run of live solves without a
//! checklist read. FR-045 supplies the exact saved evidence and focus-step words;
//! paused Tokio time supplies the 40 s run and 10 s wait, with a 5 s staleness bound.

use crate::{
    finder_focus_hold::{rig, until},
    support::{live, Scratch},
};
use axum::Router;
use serde_json::{json, Value};
use std::{fs, time::Duration};

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, body) = live::request(app, method, path, body).await;
    assert_eq!(status, 200, "{method} {path}: {body}");
    body
}

#[tokio::test(start_paused = true)]
async fn solving_evidence_is_saved_before_any_checklist_reads_the_finished_run() {
    let scratch = Scratch::new("setup-solving-record");
    let rig = rig(&scratch.0, true);
    ok(
        &rig.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind": "visual"}),
    )
    .await;
    until(&rig.app, "/api/session", |session| {
        session["pointing"]["source"] == "live"
    })
    .await;
    tokio::time::sleep(Duration::from_secs(40)).await;
    rig.sim.set_finder_focus_error(100.0);
    tokio::time::sleep(Duration::from_secs(10)).await;

    let session = ok(&rig.app, "GET", "/api/session", Value::Null).await;
    assert!(
        session["pointing"]["time"].as_f64().unwrap() <= session["time"].as_f64().unwrap() - 5.0,
        "the run must have ended before the checklist read: {session}"
    );
    let stored: Value =
        serde_json::from_slice(&fs::read(scratch.0.join("session.json")).unwrap()).unwrap();
    let setup = ok(&rig.app, "GET", "/api/setup", Value::Null).await;
    let setup = &setup["setup"];
    assert!(setup["solving_at"].is_number(), "{setup}");
    assert_eq!(stored["setup"]["times"]["solving"], setup["solving_at"]);
    let focus = setup["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == "finder_focus")
        .unwrap();
    assert_eq!(focus["state"], "done");
    assert_eq!(focus["note"], "Good enough · focus anyway?");
}
