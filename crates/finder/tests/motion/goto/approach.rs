//! Oracles: the simulated mount's own counts and the simulated telescope's true
//! direction, under 60 arcseconds from catalog M42. No photo sees the second
//! GoTo move, so only the console's own knowledge of its approach can help it.
use crate::support::{
    goto::{Rig, START},
    Scratch,
};
use axum::{body::Body, http::Request};
use finder::session::Session;
use scope_node::mount::{Axis, Mount};
use serde_json::json;
use tower::ServiceExt;

/// Track M31 while it sinks, which loads the altitude gear from above, then go
/// to M42 with the node's frames stopped whenever the telescope is slewing.
async fn sinking_track_then_unseen_goto(session: Session) {
    let rig = Rig::with_session(START, 45.0, 180.0, true, session).await;
    rig.sync().await;
    rig.target("M31");
    let (status, body) = rig.call("/api/goto", false).await;
    assert_eq!(status, 200, "{body}");
    let progress = rig.finish(Some(15.0), true).await;
    assert_eq!(progress.last().unwrap()["state"], "done", "{progress:?}");
    let on = Request::post("/api/track")
        .header("host", "localhost")
        .header("content-type", "application/json")
        .body(Body::from(json!({"on": true}).to_string()))
        .unwrap();
    assert_eq!(rig.app.clone().oneshot(on).await.unwrap().status(), 200);
    for _ in 0..80 {
        rig.tick().await;
    }
    let (status, body) = rig.call("/api/stop", false).await;
    assert_eq!(status, 200, "{body}");
    for _ in 0..30 {
        rig.tick().await;
    }

    rig.target("M42");
    rig.controls.stop_frames();
    let (status, body) = rig.call("/api/goto", false).await;
    assert_eq!(status, 200, "{body}");
    let mut slewing = true;
    let progress = rig
        .finish_with(Some(15.0), true, |p| {
            let now = p["state"] == "slewing";
            if now != slewing {
                slewing = now;
                if now {
                    rig.controls.stop_frames();
                } else {
                    rig.controls.start_frames();
                }
            }
        })
        .await;
    assert_eq!(progress.last().unwrap()["state"], "done", "{progress:?}");
    let error = rig.error_arcsec("M42");
    assert!(error < 60.0, "{error}\" from M42");
    let model = rig.state.session().model(rig.now());
    let newest = model.syncs.last().unwrap();
    for (i, axis) in [Axis::Azimuth, Axis::Altitude].into_iter().enumerate() {
        let count = f64::from(rig.mount.state(axis).await.position);
        assert!(
            (newest.axis[i] - count).abs() <= 1.0,
            "axis {i}: sync {} mount {count}",
            newest.axis[i]
        );
    }
}

#[tokio::test(start_paused = true)]
async fn an_unseen_approach_is_known_with_no_play_measured() {
    sinking_track_then_unseen_goto(Session::default()).await;
}

#[tokio::test(start_paused = true)]
async fn an_unseen_approach_is_known_with_the_play_measured() {
    let directory = Scratch::new("approach");
    let file = directory.0.join("session.json");
    std::fs::write(
        &file,
        r#"{"site":{"lat_deg":40,"lon_deg":-75},"min_alt_deg":15,"target":null,
            "backlash":{"az_deg":0.3,"alt_deg":0.3}}"#,
    )
    .unwrap();
    sinking_track_then_unseen_goto(Session::with_state_file(file).unwrap()).await;
}
