//! Oracles: M42's catalogue place and Orion, and the simulator's true ray
//! within 60 arcseconds in paused time; request shapes and refusals are exact.
use crate::support::{goto::Rig, live::request, tracker};
use finder::{model::separation, targets};
use serde_json::{json, Value};

const START: f64 = 1_768_528_800.0;

async fn no_target() -> Rig {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    let m42 = targets::find("M42").unwrap();
    rig.sim.point_eyepiece_at(m42.ra_deg, m42.dec_deg);
    rig.sync().await;
    let (status, view) = request(&rig.app, "PUT", "/api/session", json!({"target":null})).await;
    assert_eq!(status, 200, "{view}");
    for _ in 0..100 {
        let view = rig.view().await;
        if let (Some(ra), Some(dec)) = (
            view["pointing"]["ra_deg"].as_f64(),
            view["pointing"]["dec_deg"].as_f64(),
        ) {
            if separation(ra, dec, m42.ra_deg, m42.dec_deg) * 3600.0 <= 60.0 {
                return rig;
            }
        }
        rig.tick().await;
    }
    panic!("no live pointing on M42: {}", rig.view().await);
}

async fn here(rig: &Rig) -> (axum::http::StatusCode, Value) {
    request(
        &rig.app,
        "POST",
        "/api/track",
        json!({"on":true,"here":true}),
    )
    .await
}

async fn seconds(rig: &Rig, count: usize) {
    for _ in 0..count * 10 {
        rig.tick().await;
    }
}

/// J2000 place from the simulator's ray, as in push.rs, independent of Track.
fn true_place(rig: &Rig) -> (f64, f64) {
    let direction = rig.mount.true_direction();
    let vector = tracker::equatorial(direction.alt, direction.az, rig.now());
    let (ra, dec) = vector.to_radec();
    (ra.to_degrees(), dec.to_degrees())
}

fn track_identity(view: &Value) -> Value {
    let track = &view["track"];
    json!({"state":track["state"], "wanted":track["wanted"],
        "target":track["target"], "ended_reason":track["ended_reason"]})
}

#[tokio::test(start_paused = true)]
async fn here_holds_the_live_place_without_a_target_or_goto_until_stopped() {
    let rig = no_target().await;
    let (status, first) = here(&rig).await;
    assert_eq!(status, 200, "{first}");
    assert_eq!(first["target"], Value::Null);
    assert!(first.get("goto").is_none(), "{first}");
    assert_eq!(first["track"]["state"], "tracking");
    assert_eq!(first["track"]["wanted"], true);
    let target = &first["track"]["target"];
    let ra = target["ra_deg"].as_f64().unwrap();
    let dec = target["dec_deg"].as_f64().unwrap();
    assert_eq!(
        target,
        &json!({"id":"here", "messier":null, "common_names":[],
        "code":"Place", "kind":"Place", "family":"star", "ra_deg":ra, "dec_deg":dec,
        "constellation":"Ori", "major_arcmin":null, "minor_arcmin":null,
        "pa_deg":null, "mag":null})
    );
    let m42 = targets::find("M42").unwrap();
    assert!(separation(ra, dec, m42.ra_deg, m42.dec_deg) * 3600.0 <= 60.0);
    let (status, second) = here(&rig).await;
    assert_eq!(status, 200, "{second}");
    assert_eq!(second["track"]["target"], *target);
    // Take up the simulated mount's play before sampling, as push.rs does.
    seconds(&rig, 30).await;
    for _ in 0..60 {
        seconds(&rig, 1).await;
        let (true_ra, true_dec) = true_place(&rig);
        assert!(
            separation(ra, dec, true_ra, true_dec) * 3600.0 <= 60.0,
            "held {ra} {dec}, true {true_ra} {true_dec} at {}",
            rig.now()
        );
    }
    let (status, stopped) = request(&rig.app, "POST", "/api/track", json!({"on":false})).await;
    assert_eq!(status, 200, "{stopped}");
    assert_eq!(stopped["track"]["wanted"], false);
    assert_eq!(stopped["track"]["ended_reason"], "stopped");
}

#[tokio::test(start_paused = true)]
async fn stale_and_uploaded_pointings_refuse_here_without_creating_a_run() {
    let rig = no_target().await;
    rig.controls.stop_frames();
    seconds(&rig, 6).await;
    let (status, stale) = here(&rig).await;
    assert_eq!(status, 409, "{stale}");
    assert_eq!(
        stale,
        json!({"error":"the finder camera's last live solve is more than 5 s old"})
    );
    assert!(rig.view().await.get("track").is_none());
    let pointing = rig.state.session().snapshot(rig.now()).pointing.unwrap();
    rig.state.session().record_pointing(
        pointing.frame,
        pointing.ra_deg,
        pointing.dec_deg,
        rig.now(),
    );
    let (status, uploaded) = here(&rig).await;
    assert_eq!(status, 409, "{uploaded}");
    assert_eq!(
        uploaded,
        json!({"error":"the finder camera has no live solve yet"})
    );
    assert!(rig.view().await.get("track").is_none());
    let (status, selected) = request(&rig.app, "POST", "/api/track", json!({"on":true})).await;
    assert_eq!(status, 409, "{selected}");
    assert_eq!(selected, json!({"error":"no target is selected"}));
    assert!(rig.view().await.get("track").is_none());
}

#[test]
fn readme_documents_here_and_the_place_family_in_the_track_row() {
    let readme =
        std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/README.md")).unwrap();
    let row = readme
        .lines()
        .find(|line| line.starts_with("| `POST /api/track` |"))
        .unwrap();
    assert!(row.contains(r#"{"on":true,"here":true}"#), "{row}");
    assert!(row.contains(r#""family":"star""#), "{row}");
}

#[tokio::test(start_paused = true)]
async fn here_during_a_goto_preserves_track_and_the_running_goto() {
    let rig = no_target().await;
    let (status, held) = here(&rig).await;
    assert_eq!(status, 200, "{held}");
    let (status, selected) =
        request(&rig.app, "PUT", "/api/session", json!({"target":"M78"})).await;
    assert_eq!(status, 200, "{selected}");
    let (status, started) = rig.call("/api/goto", false).await;
    assert_eq!(status, 200, "{started}");
    assert_eq!(started, json!({"started":true}));
    let before = rig.view().await;
    assert_eq!(before["track"]["wanted"], true);
    assert_eq!(before["track"]["target"]["messier"], "M78");
    assert!(
        matches!(
            before["goto"]["state"].as_str(),
            Some("slewing" | "solving" | "correcting")
        ),
        "{before}"
    );
    let (status, refused) = here(&rig).await;
    assert_eq!(status, 409, "{refused}");
    assert_eq!(refused, json!({"error":"the mount is already moving"}));
    let after = rig.view().await;
    assert_eq!(track_identity(&after), track_identity(&before));
    assert!(
        matches!(
            after["goto"]["state"].as_str(),
            Some("slewing" | "solving" | "correcting")
        ),
        "{after}"
    );
}
