//! 067 US3: catalog places and the simulator's true eyepiece are the oracles.
//! Track stays within 120 arcseconds; signed errors agree with frame truth
//! sampled every 0.1 s within 10 arcseconds, and their norm within 0.5 arcseconds.
use crate::support::goto::Rig;
use axum::{
    body::{to_bytes, Body},
    http::Request,
};
use finder::targets;
use serde_json::{json, Value};
use tower::ServiceExt;

const START: f64 = 1_768_528_800.0;

async fn track_on(rig: &Rig) {
    let response = rig
        .app
        .clone()
        .oneshot(
            Request::post("/api/track")
                .header("host", "localhost")
                .header("content-type", "application/json")
                .body(Body::from(json!({"on": true}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), 200);
    let body: Value =
        serde_json::from_slice(&to_bytes(response.into_body(), usize::MAX).await.unwrap()).unwrap();
    assert_eq!(body["track"]["wanted"], true, "{body}");
}

async fn tracking(rig: &Rig, id: &str) {
    for _ in 0..5000 {
        let view = rig.view().await;
        if view["track"]["state"] == "tracking" && view["track"]["target"]["id"] == id {
            return;
        }
        assert!(
            !matches!(view["goto"]["state"].as_str(), Some("failed" | "halted")),
            "{view}"
        );
        rig.tick().await;
    }
    panic!("Track never held {id}: {}", rig.view().await);
}

async fn holds_for_three_seconds(rig: &Rig, name: &str, id: &str) {
    for read in 0..=30 {
        let view = rig.view().await;
        assert_eq!(view["track"]["state"], "tracking", "{view}");
        assert_eq!(view["track"]["target"]["id"], id, "{view}");
        assert_ne!(view["goto"]["state"], "slewing", "{view}");
        assert!(view.get("goto_refusal").is_none(), "{view}");
        assert!(
            rig.error_arcsec(name) < 120.0,
            "{name}: {}",
            rig.error_arcsec(name)
        );
        if read < 30 {
            rig.tick().await;
        }
    }
}

#[tokio::test(start_paused = true)]
async fn page_goto_hands_track_the_target_and_selection_alone_keeps_the_old_target() {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    rig.second().await;
    track_on(&rig).await;
    tracking(&rig, "NGC 1976").await;

    let (status, body) = rig.call("/api/goto", false).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body, json!({"started": true}));
    holds_for_three_seconds(&rig, "M42", "NGC 1976").await;

    rig.target("M45");
    holds_for_three_seconds(&rig, "M42", "NGC 1976").await;
    let (status, body) = rig.call("/api/model/second-sync", false).await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(body, json!({"error": "Track is on: turn Track off first"}));

    let (status, body) = rig.call("/api/goto", false).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body, json!({"started": true}));
    tracking(&rig, "Mel 22").await;
    holds_for_three_seconds(&rig, "M45", "Mel 22").await;
}

#[tokio::test(start_paused = true)]
async fn goto_error_has_east_and_north_parts_from_the_measuring_frames() {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    rig.second().await;
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let mut samples = Vec::new();
    let mut reads = Vec::new();
    let mut pushed = false;
    let progress = rig
        .finish_with(Some(15.0), true, |value| {
            let truth = rig.sim.telescope().eyepiece;
            samples.push((rig.now(), truth.ra, truth.dec));
            reads.push(value.clone());
            if !pushed && value["state"] == "solving" {
                rig.mount.push_by(0.1, 0.0);
                pushed = true;
            }
        })
        .await;
    assert!(pushed);
    assert_eq!(progress.last().unwrap()["state"], "done", "{progress:?}");
    assert!(progress.last().unwrap()["correction"].as_u64().unwrap() > 0);
    assert!(reads[0]["error_arcsec"].is_null());
    assert!(reads[0].get("error_east_arcsec").is_none());
    assert!(reads[0].get("error_north_arcsec").is_none());

    let target = targets::find("M42").unwrap();
    let mut frames = Vec::new();
    for read in &reads {
        let Some(error) = read["error_arcsec"].as_f64() else {
            assert!(read.get("error_east_arcsec").is_none(), "{read}");
            assert!(read.get("error_north_arcsec").is_none(), "{read}");
            continue;
        };
        let east = read["error_east_arcsec"]
            .as_f64()
            .expect("error_east_arcsec");
        let north = read["error_north_arcsec"]
            .as_f64()
            .expect("error_north_arcsec");
        assert!((east.hypot(north) - error).abs() < 0.5, "{read}");
        let time = read["frame_time"].as_f64().unwrap();
        let &(at, ra, dec) = samples
            .iter()
            .min_by(|a, b| (a.0 - time).abs().total_cmp(&(b.0 - time).abs()))
            .unwrap();
        assert!(
            (at - time).abs() < 0.051,
            "no truth at frame time {time}: {at}"
        );
        let truth_east = ((ra - target.ra_deg + 180.0).rem_euclid(360.0) - 180.0)
            * target.dec_deg.to_radians().cos()
            * 3600.0;
        let truth_north = (dec - target.dec_deg) * 3600.0;
        assert!(
            (east - truth_east).abs() < 10.0,
            "{read}: east truth {truth_east}"
        );
        assert!(
            (north - truth_north).abs() < 10.0,
            "{read}: north truth {truth_north}"
        );
        if frames.last() != Some(&read["frame_id"]) {
            frames.push(read["frame_id"].clone());
        }
    }
    assert!(frames.len() >= 2, "{progress:?}");
}
