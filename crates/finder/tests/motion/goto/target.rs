//! US9-S1: a GoTo's progress names the target it was started for; a second
//! sync's names none. A change of target through `PUT /api/session` forgets a
//! finished GoTo's progress, keeps a second sync's, and keeps a running GoTo's.
use crate::support::goto as api;
use api::Rig;
use axum::{
    body::{to_bytes, Body},
    http::{Request, StatusCode},
};
use serde_json::{json, Value};
use tower::ServiceExt;

const START: f64 = 1_768_528_800.0;

// Inverse Rodrigues rotation, independent of the pointing model, puts the first
// sync at true azimuth 120°, altitude 50°, as second_sync.rs's first test does.
fn initial_zero() -> [f64; 2] {
    let (a, e, t) = (
        120_f64.to_radians(),
        50_f64.to_radians(),
        130_f64.to_radians(),
    );
    let v = [e.cos() * a.cos(), e.cos() * a.sin(), e.sin()];
    let k = [-t.sin(), t.cos(), 0.0];
    let (s, c) = (-1_f64).to_radians().sin_cos();
    let dot = k[0] * v[0] + k[1] * v[1];
    let cross = [k[1] * v[2], -k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
    let v = [0, 1, 2].map(|i| v[i] * c + cross[i] * s + k[i] * dot * (1.0 - c));
    [
        v[1].atan2(v[0]).to_degrees() - 0.85,
        v[2].asin().to_degrees() - 0.85,
    ]
}

/// Send `PUT /api/session`; its answer holds the session's fields but no `goto`,
/// so the caller reads `GET /api/session` after it, as the page does.
async fn put_target(rig: &Rig, target: &str) {
    let response = rig
        .app
        .clone()
        .oneshot(
            Request::put("/api/session")
                .header("host", "localhost")
                .header("content-type", "application/json")
                .body(Body::from(json!({"target": target}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    let status = response.status();
    let body: Value =
        serde_json::from_slice(&to_bytes(response.into_body(), usize::MAX).await.unwrap()).unwrap();
    assert_eq!(status, StatusCode::OK, "{body}");
}

#[tokio::test(start_paused = true)]
async fn a_goto_names_its_target_and_a_change_of_target_forgets_a_finished_one() {
    // The second sync's rig: one sync, M42 the target, as second_sync.rs:29-42.
    let zero = initial_zero();
    let rig = Rig::new(START, zero[1], zero[0], true).await;
    rig.move_to([4500, 4500]).await;
    for _ in 0..15 {
        rig.tick().await;
    }
    rig.state.session().reset_model(false, rig.now()).unwrap();
    rig.sync().await;
    let first = rig.state.session().model(rig.now());
    assert_eq!(first.syncs.len(), 1);
    assert!((first.syncs[0].az_deg - 120.0).abs() * 3600.0 < 30.0);
    assert!(first.base_tilt.is_none());
    assert!((rig.mount.true_direction().az - 120.0).abs() < 0.001);
    assert_eq!(rig.view().await["target"]["id"], "NGC 1976");

    // Run the second sync to its end by its route and Rig::finish, as
    // second_sync.rs:43-46 does.
    let (status, body) = rig.call("/api/model/second-sync", false).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["started"], true);
    let second = rig.finish(Some(15.0), true).await;
    assert_eq!(second.last().unwrap()["state"], "done", "{second:?}");
    assert!(
        second.iter().all(|p| p.get("target_id").is_none()),
        "{second:?}"
    );

    // A change of target keeps the second sync's finished progress, which
    // names no target, and it still names none after either edit.
    put_target(&rig, "M45").await;
    let view = rig.view().await;
    assert_ne!(view["target"]["id"], "NGC 1976", "{view}");
    assert_eq!(view["goto"]["state"], "done", "{view}");
    assert!(view["goto"].get("target_id").is_none(), "{view}");
    put_target(&rig, "M42").await;
    let view = rig.view().await;
    assert_eq!(view["target"]["id"], "NGC 1976");
    assert_eq!(view["goto"]["state"], "done", "{view}");
    assert!(view["goto"].get("target_id").is_none(), "{view}");

    // Run a GoTo to M42 to its end the same way.
    let (status, body) = rig.call("/api/goto", false).await;
    assert_eq!(status, 200, "{body}");
    let goto = rig.finish(Some(15.0), true).await;
    assert_eq!(goto.last().unwrap()["state"], "done", "{goto:?}");
    assert!(
        goto.iter().all(|p| p["target_id"] == "NGC 1976"),
        "{goto:?}"
    );

    // The same target's id keeps the done progress; a different id clears it.
    put_target(&rig, "M42").await;
    let view = rig.view().await;
    assert_eq!(view["goto"]["state"], "done", "{view}");
    assert_eq!(view["goto"]["target_id"], "NGC 1976", "{view}");
    put_target(&rig, "M45").await;
    let view = rig.view().await;
    assert!(view.get("goto").is_none(), "{view}");
}
