//! US2 oracles: the simulator's true eyepiece and M42's catalogue place, the
//! session's own view, and the README's API row; angular acceptance is 60
//! arcseconds, and a here hold is a Track run like a target's.
use crate::support::{goto::Rig, tracker};
use axum::{
    body::{to_bytes, Body},
    http::{Request, StatusCode},
};
use finder::{model::separation, targets};
use serde_json::{json, Value};
use tower::ServiceExt;
const START: f64 = 1_768_528_800.0;
const TICKS_PER_SECOND: usize = 10;

async fn write(rig: &Rig, method: &str, path: &str, body: Value) -> (StatusCode, Value) {
    let request = Request::builder()
        .method(method)
        .uri(path)
        .header("host", "localhost")
        .header("content-type", "application/json")
        .body(Body::from(body.to_string()))
        .unwrap();
    let response = rig.app.clone().oneshot(request).await.unwrap();
    let status = response.status();
    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    (status, serde_json::from_slice(&bytes).unwrap())
}

async fn track(rig: &Rig, body: Value) -> (StatusCode, Value) {
    write(rig, "POST", "/api/track", body).await
}

/// The J2000 place the tube points at now, from the simulator's own ray.
fn true_place(rig: &Rig) -> (f64, f64) {
    let direction = rig.mount.true_direction();
    let vector = tracker::equatorial(direction.alt, direction.az, rig.now());
    let (ra, dec) = vector.to_radec();
    (ra.to_degrees(), dec.to_degrees())
}

/// The Track rig with no target, its eyepiece on M42 and a live solve there.
async fn on_m42_without_target() -> Rig {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    let target = targets::find("M42").unwrap();
    rig.sim.point_eyepiece_at(target.ra_deg, target.dec_deg);
    let (status, body) = write(&rig, "PUT", "/api/session", json!({"target": null})).await;
    assert_eq!(status, 200, "{body}");
    rig.sync().await;
    assert_eq!(rig.view().await["mount"]["connected"], true);
    for _ in 0..100 {
        let view = rig.view().await;
        let pointing = &view["pointing"];
        if pointing["source"] == "live" {
            if let (Some(ra), Some(dec)) =
                (pointing["ra_deg"].as_f64(), pointing["dec_deg"].as_f64())
            {
                if separation(ra, dec, target.ra_deg, target.dec_deg) < 1.0 / 60.0 {
                    return rig;
                }
            }
        }
        rig.tick().await;
    }
    panic!("no live pointing on M42: {}", rig.view().await);
}

#[tokio::test(start_paused = true)]
async fn here_holds_the_camera_place_and_tracks_it() {
    let rig = on_m42_without_target().await;
    let (status, body) = track(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 200, "{body}");
    assert!(body["target"].is_null(), "{body}");
    assert!(body.get("goto").is_none(), "{body}");
    assert_eq!(body["track"]["state"], "tracking", "{body}");
    assert_eq!(body["track"]["wanted"], true, "{body}");
    let place = body["track"]["target"].clone();
    let ra = place["ra_deg"].as_f64().unwrap();
    let dec = place["dec_deg"].as_f64().unwrap();
    assert_eq!(
        place,
        json!({
            "id": "here",
            "messier": null,
            "common_names": [],
            "code": "Place",
            "kind": "Place",
            "family": "star",
            "ra_deg": ra,
            "dec_deg": dec,
            "constellation": "Ori",
            "major_arcmin": null,
            "minor_arcmin": null,
            "pa_deg": null,
            "mag": null,
        }),
        "{body}"
    );
    let m42 = targets::find("M42").unwrap();
    assert!(
        separation(ra, dec, m42.ra_deg, m42.dec_deg) * 3600.0 <= 60.0,
        "the held place {ra} {dec} is not M42's"
    );
    // A second here with no push held changes nothing.
    let (status, second) = track(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 200, "{second}");
    assert_eq!(second["track"]["target"], place, "{second}");
    // The mount's play is taken up, then the true place is read every second.
    for _ in 0..30 * TICKS_PER_SECOND {
        rig.tick().await;
    }
    for _ in 0..60 {
        for _ in 0..TICKS_PER_SECOND {
            rig.tick().await;
        }
        let (true_ra, true_dec) = true_place(&rig);
        assert!(
            separation(ra, dec, true_ra, true_dec) * 3600.0 <= 60.0,
            "the true place {true_ra} {true_dec} left the place held at {}",
            rig.now()
        );
    }
    let (status, body) = track(&rig, json!({"on":false})).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["track"]["wanted"], false, "{body}");
    assert_eq!(body["track"]["ended_reason"], "stopped", "{body}");
}

#[tokio::test(start_paused = true)]
async fn here_refuses_a_stale_live_solve_an_upload_and_no_target() {
    let rig = on_m42_without_target().await;
    rig.controls.stop_frames();
    for _ in 0..6 * TICKS_PER_SECOND {
        rig.tick().await;
    }
    let (status, body) = track(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(
        body,
        json!({"error": "the finder camera's last live solve is more than 5 s old"})
    );
    assert!(rig.view().await.get("track").is_none());
    // An uploaded pointing is not a live solve, whatever its place and time.
    let pointing = rig
        .state
        .session()
        .snapshot(rig.now())
        .pointing
        .expect("a live pointing before the frames stopped");
    rig.state.session().record_pointing(
        pointing.frame,
        pointing.ra_deg,
        pointing.dec_deg,
        rig.now(),
    );
    let (status, body) = track(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(
        body,
        json!({"error": "the finder camera has no live solve yet"})
    );
    assert!(rig.view().await.get("track").is_none());
    let (status, body) = track(&rig, json!({"on":true})).await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(body, json!({"error": "no target is selected"}));
    assert!(rig.view().await.get("track").is_none());
}

#[test]
fn the_readme_row_names_here_and_its_place() {
    let readme =
        std::fs::read_to_string(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md"))
            .unwrap();
    let row = readme
        .lines()
        .find(|line| line.starts_with("| `POST /api/track` |"))
        .expect("the POST /api/track row");
    assert!(row.contains(r#"{"on":true,"here":true}"#), "{row}");
    assert!(row.contains(r#""family":"star""#), "{row}");
}

#[tokio::test(start_paused = true)]
async fn here_during_a_goto_is_refused_and_changes_nothing() {
    let rig = on_m42_without_target().await;
    let (status, body) = track(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 200, "{body}");
    let (status, body) = write(&rig, "PUT", "/api/session", json!({"target": "M78"})).await;
    assert_eq!(status, 200, "{body}");
    let (status, body) = write(&rig, "POST", "/api/goto", json!({})).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body, json!({"started": true}), "{body}");
    let before = rig.view().await;
    assert_eq!(before["track"]["wanted"], true, "{before}");
    assert_eq!(before["track"]["target"]["messier"], "M78", "{before}");
    assert!(
        matches!(
            before["goto"]["state"].as_str(),
            Some("slewing" | "solving" | "correcting")
        ),
        "{before}"
    );
    let (status, body) = track(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(body, json!({"error": "the mount is already moving"}));
    let after = rig.view().await;
    assert_eq!(after["track"]["state"], before["track"]["state"], "{after}");
    assert_eq!(
        after["track"]["wanted"], before["track"]["wanted"],
        "{after}"
    );
    assert_eq!(
        after["track"]["target"], before["track"]["target"],
        "{after}"
    );
    assert_eq!(
        after["track"]["ended_reason"], before["track"]["ended_reason"],
        "{after}"
    );
    assert!(
        matches!(
            after["goto"]["state"].as_str(),
            Some("slewing" | "solving" | "correcting")
        ),
        "{after}"
    );
}
