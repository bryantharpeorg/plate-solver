//! Oracles: the simulator's true eyepiece direction (60 arcseconds), M42's
//! catalogue place, the README's own row and the routes' refusals (exact).
use crate::support::live::request;
use crate::support::{goto::Rig, tracker};
use finder::{model::separation, sky::Frame, targets};
use serde_json::{json, Value};

const START: f64 = 1_768_528_800.0;
const STALE: &str = "the finder camera's last live solve is more than 5 s old";
const NO_SOLVE: &str = "the finder camera has no live solve yet";

async fn edit(rig: &Rig, body: Value) -> (axum::http::StatusCode, Value) {
    request(&rig.app, "POST", "/api/track", body).await
}

/// The J2000 place the tube points at now, from the simulator's own ray.
fn true_place(rig: &Rig) -> (f64, f64) {
    let direction = rig.mount.true_direction();
    let vector = tracker::equatorial(direction.alt, direction.az, rig.now());
    let (ra, dec) = vector.to_radec();
    (ra.to_degrees(), dec.to_degrees())
}

fn within(arcsec: f64, a: (f64, f64), b: (f64, f64)) -> bool {
    separation(a.0, a.1, b.0, b.1) * 3600.0 <= arcsec
}

fn place(target: &Value) -> (f64, f64) {
    (
        target["ra_deg"].as_f64().unwrap(),
        target["dec_deg"].as_f64().unwrap(),
    )
}

async fn wait(seconds: usize, rig: &Rig) {
    for _ in 0..seconds * 10 {
        rig.tick().await;
    }
}

/// The Track rig with no target, pointed at M42 and holding a live pointing
/// solved on it, as `push.rs`'s rig does.
async fn on_m42() -> Rig {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    let target = targets::find("M42").unwrap();
    rig.sim.point_eyepiece_at(target.ra_deg, target.dec_deg);
    let (status, body) = request(&rig.app, "PUT", "/api/session", json!({"target":null})).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body["target"], Value::Null, "{body}");
    rig.sync().await;
    for _ in 0..20 {
        let pointing = rig.view().await["pointing"].clone();
        if pointing["ra_deg"].is_number()
            && within(60.0, place(&pointing), (target.ra_deg, target.dec_deg))
        {
            break;
        }
        rig.tick().await;
    }
    rig
}

fn held(view: &Value) -> Value {
    let track = &view["track"];
    json!([
        track["state"],
        track["wanted"],
        track["target"],
        track["ended_reason"]
    ])
}

#[tokio::test(start_paused = true)]
async fn here_holds_where_the_finder_camera_points() {
    let rig = on_m42().await;
    let m42 = targets::find("M42").unwrap();
    let (status, first) = edit(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 200, "{first}");
    assert_eq!(first["target"], Value::Null, "{first}");
    assert!(first.get("goto").is_none(), "{first}");
    assert_eq!(first["track"]["state"], "tracking", "{first}");
    assert_eq!(first["track"]["wanted"], true, "{first}");
    let target = &first["track"]["target"];
    let (ra, dec) = place(target);
    assert_eq!(
        target,
        &json!({
            "id":"here","messier":null,"common_names":[],"code":"Place","kind":"Place",
            "family":"star","ra_deg":ra,"dec_deg":dec,"constellation":"Ori",
            "major_arcmin":null,"minor_arcmin":null,"pa_deg":null,"mag":null
        })
    );
    assert!(
        within(60.0, (ra, dec), (m42.ra_deg, m42.dec_deg)),
        "the place held {ra} {dec} is not M42's"
    );
    let (status, second) = edit(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 200, "{second}");
    assert_eq!(second["track"]["target"], *target, "{second}");
    // The mount's play is taken up, as `push.rs`'s rig waits for it.
    wait(30, &rig).await;
    for _ in 0..60 {
        wait(1, &rig).await;
        assert!(
            within(60.0, true_place(&rig), (ra, dec)),
            "the eyepiece left the place held at {}",
            rig.now()
        );
    }
    let (status, last) = edit(&rig, json!({"on":false})).await;
    assert_eq!(status, 200, "{last}");
    assert_eq!(last["track"]["wanted"], false, "{last}");
    assert_eq!(last["track"]["ended_reason"], "stopped", "{last}");
}

#[tokio::test(start_paused = true)]
async fn here_is_refused_with_no_fresh_live_solve_or_no_target() {
    let rig = on_m42().await;
    rig.controls.stop_frames();
    wait(6, &rig).await;
    assert!(rig.view().await.get("track").is_none());
    let (status, body) = edit(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(body, json!({"error":STALE}));
    assert!(
        rig.view().await.get("track").is_none(),
        "a refusal left a track key"
    );
    // An uploaded pointing is no live solve.
    let pointing = rig.view().await["pointing"].clone();
    let (ra_deg, dec_deg) = place(&pointing);
    let frame = uploaded_frame(ra_deg, dec_deg, &pointing["frame"]);
    rig.state
        .session()
        .record_pointing(frame, ra_deg, dec_deg, rig.now());
    let (status, body) = edit(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(body, json!({"error":NO_SOLVE}));
    assert!(
        rig.view().await.get("track").is_none(),
        "a refusal left a track key"
    );
    let (status, body) = edit(&rig, json!({"on":true})).await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(body, json!({"error":"no target is selected"}));
    assert!(
        rig.view().await.get("track").is_none(),
        "a refusal left a track key"
    );
}

#[tokio::test]
async fn readme_says_how_track_holds_here() {
    let readme = include_str!("../../../README.md");
    let row = readme
        .lines()
        .find(|line| line.starts_with("| `POST /api/track` |"))
        .expect("the README's POST /api/track row");
    assert!(row.contains(r#"{"on":true,"here":true}"#), "{row}");
    assert!(row.contains(r#""family":"star""#), "{row}");
}

#[tokio::test(start_paused = true)]
async fn here_is_refused_while_a_goto_runs_and_changes_nothing() {
    let rig = on_m42().await;
    let (status, _) = edit(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 200);
    let (status, body) = request(&rig.app, "PUT", "/api/session", json!({"target":"M78"})).await;
    assert_eq!(status, 200, "{body}");
    let (status, body) = request(&rig.app, "POST", "/api/goto", json!(null)).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body, json!({"started":true}));
    let view = rig.view().await;
    assert_eq!(view["track"]["wanted"], true, "{view}");
    assert_eq!(view["track"]["target"]["messier"], "M78", "{view}");
    assert!(
        matches!(
            view["goto"]["state"].as_str(),
            Some("slewing" | "solving" | "correcting")
        ),
        "{view}"
    );
    let (status, body) = edit(&rig, json!({"on":true,"here":true})).await;
    assert_eq!(status, 409, "{body}");
    assert_eq!(body, json!({"error":"the mount is already moving"}));
    let after = rig.view().await;
    assert_eq!(held(&after), held(&view), "{after}");
    assert!(
        matches!(
            after["goto"]["state"].as_str(),
            Some("slewing" | "solving" | "correcting")
        ),
        "{after}"
    );
}

/// The latest pointing's own frame, as an upload carries it: its place is the
/// solve's J2000 centre, with the view's camera, level.
fn uploaded_frame(ra_deg: f64, dec_deg: f64, view: &Value) -> Frame {
    let camera = &view["camera"];
    Frame::from_solution(&plate_solver::Solution {
        ra: Some(ra_deg),
        dec: Some(dec_deg),
        roll: Some(0.0),
        camera: Some(math_core::PinholeCamera::new(
            camera["width"].as_f64().unwrap(),
            camera["height"].as_f64().unwrap(),
            camera["fov"].as_f64().unwrap(),
        )),
        distortion: Some(view["distortion"].as_f64().unwrap()),
        ..Default::default()
    })
    .expect("the pointing's frame")
}
