//! 066 US3: Rough waits for a measurable star, then Fine follows its size.
//! Oracles: the simulator's PSF gives H(e) = 2 sqrt(2 ln 2) sqrt(1.2² + e²),
//! within 8%; the scenarios specify the exact settings, states and refusals.

use std::{path::Path, sync::Arc, time::Duration};

use axum::{
    body::Body,
    http::{Request, StatusCode},
    Router,
};
use finder::{
    imaging::simulated::SimulatedSolver, link::Transport, samples::Samples, session::Session,
    AppState,
};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{LightPath, SimNode, Simulator, Site, VirtualClock};
use tower::ServiceExt;

use crate::support::{live as support, Scratch};

const FOCUS: &str = "/api/imaging/focus";

struct Rig {
    app: Router,
    sim: Simulator,
}

/// The specified star rig, with its own saved frames and an in-memory link.
fn star_rig(root: &Path) -> Rig {
    let sim = Simulator::new(
        support::DB.clone(),
        Site::default(),
        VirtualClock::new(support::START),
    );
    sim.push_to(40.0, 0.0);
    sim.set_focus_error(3.0);
    let node = Arc::new(
        SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500)),
    );
    let transport = Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                memory::serve_routes_on(server, node.service().routes())
                    .await
                    .unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address": "127.0.0.1:1", "token": "test-token"}
            }))
            .unwrap(),
            support::START,
        )
        .unwrap();
    let state = AppState::shared(support::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(support::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_imaging(root)
        .with_imaging_solver(Arc::new(SimulatedSolver::new(sim.clone())));
    Rig {
        app: finder::router(state),
        sim,
    }
}

/// Poll every 100 ms for at most 300 s of paused time, as the rig specifies.
async fn wait_until(app: &Router, check: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..3000 {
        let (status, view) = support::request(app, "GET", "/api/imaging", json!(null)).await;
        assert_eq!(status, StatusCode::OK);
        if check(&view) {
            return view;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    let (_, view) = support::request(app, "GET", "/api/imaging", json!(null)).await;
    panic!("star run never reached the awaited state: {view}");
}

async fn picture(app: &Router, path: &str) -> (StatusCode, String) {
    let response = app
        .clone()
        .oneshot(Request::get(path).body(Body::empty()).unwrap())
        .await
        .unwrap();
    let content_type = response
        .headers()
        .get("content-type")
        .map(|value| value.to_str().unwrap().to_owned())
        .unwrap_or_default();
    (response.status(), content_type)
}

fn h(error: f64) -> f64 {
    2.0 * (2.0 * 2.0_f64.ln()).sqrt() * (1.2_f64.powi(2) + error.powi(2)).sqrt()
}

fn near(value: &Value, expected: f64) -> bool {
    value
        .as_f64()
        .is_some_and(|px| (px / expected - 1.0).abs() <= 0.08)
}

fn no_field_reading(aid: &Value) {
    for key in ["verdict", "reference", "median"] {
        assert!(aid.get(key).is_none(), "{key}: {aid}");
    }
    assert_eq!(aid["found"], false);
}

/// US3-S1: H(3) = 7.609 px and H(6) = 14.409 px, each within 8%;
/// best remains below H(4) = 9.834 px after the rise. Settings are exact.
#[tokio::test(start_paused = true)]
async fn rough_picks_a_star_and_fine_follows_the_focuser() {
    let scratch = Scratch::new("focus-star-fine");
    let rig = star_rig(&scratch.0);
    let before = wait_until(&rig.app, |v| v["state"] == "ready").await;
    let (status, start) = support::request(&rig.app, "POST", FOCUS, json!({"star": true})).await;
    assert_eq!(status, StatusCode::OK, "{start}");
    assert_eq!(start["focus"]["aid"]["stage"], "rough");
    assert!(start["focus"]["aid"].get("star").is_none());
    let picked = wait_until(&rig.app, |v| v["focus"]["aid"]["star"]["held"] == 0).await;
    for key in ["last_px", "px", "best_px", "frame_id"] {
        assert!(
            picked["focus"]["aid"]["star"].get(key).is_none(),
            "{picked}"
        );
    }
    let view = wait_until(&rig.app, |v| v["focus"]["aid"]["star"]["held"] == 5).await;
    let aid = &view["focus"]["aid"];
    let star = &aid["star"];
    assert_eq!(aid["stage"], "fine");
    assert!(near(&star["px"], h(3.0)), "{star}");
    assert_eq!(star["window"]["width"], 256);
    assert_eq!(star["window"]["height"], 256);
    assert!(star["frame_id"].is_u64());
    assert_eq!(view["settings"]["roi"], star["window"]);
    assert_eq!(view["settings"]["binning"], 1);
    assert_eq!(view["frame"]["purpose"], "focus");
    assert_eq!(star["picks"], 1);
    no_field_reading(aid);
    let (status, refused) = support::request(
        &rig.app,
        "PUT",
        "/api/imaging/settings",
        json!({"binning": 2}),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert!(refused["error"].as_str().unwrap().contains("the focus aid"));

    rig.sim.set_focus_error(6.0);
    let view = wait_until(&rig.app, |v| near(&v["focus"]["aid"]["star"]["px"], h(6.0))).await;
    let aid = &view["focus"]["aid"];
    assert!(aid["star"]["best_px"].as_f64().unwrap() < h(4.0));
    assert_eq!(aid["star"]["passed"], true);
    no_field_reading(aid);
    assert!(!scratch.0.join("focus.json").exists());
    let (status, end) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(end["focus"]["aid"]["ended_reason"], "stopped");
    assert!(end["focus"]["aid"].get("stage").is_none());
    assert!(end["focus"]["aid"].get("star").is_none());
    assert_eq!(end["settings"], before["settings"]);
    // FR-024 keeps the latest saved frame only, with no accumulating FITS files.
    let files = std::fs::read_dir(scratch.0.join("frames/2026-01-16"))
        .unwrap()
        .filter_map(Result::ok)
        .filter(|file| file.path().extension().is_some_and(|ext| ext == "fits"))
        .count();
    assert_eq!(files, 1);
}

/// US3-S2: exact refusal words; the earlier find/tile refusal keeps precedence.
#[tokio::test(start_paused = true)]
async fn star_is_given_alone_without_find_tile_or_check() {
    let scratch = Scratch::new("focus-star-refusals");
    let rig = star_rig(&scratch.0);
    wait_until(&rig.app, |v| v["state"] == "ready").await;
    for body in [
        json!({"star": true, "find": true}),
        json!({"star": true, "check": true}),
        json!({"star": true, "tile": {"col": 1, "row": 1}}),
    ] {
        let (status, answer) = support::request(&rig.app, "POST", FOCUS, body).await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(
            answer["error"],
            "give star alone, without find, tile or check"
        );
    }
    let (status, answer) = support::request(
        &rig.app,
        "POST",
        FOCUS,
        json!({"star": true, "find": true, "tile": {"col": 1, "row": 1}}),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(answer["error"], "give find or tile, not both");
}

/// US3-S3: covered frames never end Rough, count in readings and use the
/// whole 1236-pixel sensor at binning 2. Uncovering starts Fine on its first pick.
#[tokio::test(start_paused = true)]
async fn rough_keeps_waiting_for_a_star_until_the_cover_is_removed() {
    let scratch = Scratch::new("focus-star-rough");
    let rig = star_rig(&scratch.0);
    rig.sim.set_light_path(LightPath {
        cover: true,
        ..Default::default()
    });
    let before = wait_until(&rig.app, |v| v["state"] == "ready").await;
    let (status, start) = support::request(&rig.app, "POST", FOCUS, json!({"star": true})).await;
    assert_eq!(status, StatusCode::OK, "{start}");
    let view = wait_until(&rig.app, |v| v["focus"]["aid"]["readings"] == 3).await;
    let aid = &view["focus"]["aid"];
    assert_ne!(aid["state"], "ended");
    assert_eq!(aid["stage"], "rough");
    assert!(aid.get("star").is_none());
    no_field_reading(aid);
    assert_eq!(view["settings"]["binning"], 2);
    assert_eq!(view["settings"]["roi"]["width"], 1236);
    assert_eq!(view["settings"]["exposure_ms"], 1000.0);
    rig.sim.set_light_path(LightPath::default());
    let view = wait_until(&rig.app, |v| v["focus"]["aid"]["star"]["held"] == 1).await;
    assert_eq!(view["focus"]["aid"]["stage"], "fine");
    assert_eq!(view["focus"]["aid"]["star"]["picks"], 1);
    assert!(view["focus"]["aid"]["readings"].as_u64().unwrap() > 3);
    let (status, end) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(end["settings"], before["settings"]);
}

/// US11-S1: the scenario's exact oracle is a JPEG crop of the last Rough
/// frame at readings 3, and no rough_frame key once Fine holds a reading.
#[tokio::test(start_paused = true)]
async fn rough_keeps_its_frame_and_crop_until_fine() {
    let scratch = Scratch::new("focus-star-rough-crop");
    let rig = star_rig(&scratch.0);
    rig.sim.set_light_path(LightPath {
        cover: true,
        ..Default::default()
    });
    wait_until(&rig.app, |v| v["state"] == "ready").await;
    let (status, start) = support::request(&rig.app, "POST", FOCUS, json!({"star": true})).await;
    assert_eq!(status, StatusCode::OK, "{start}");
    assert!(start["focus"]["aid"].get("rough_frame").is_none());

    let view = wait_until(&rig.app, |v| v["focus"]["aid"]["readings"] == 3).await;
    let aid = &view["focus"]["aid"];
    assert_eq!(aid["stage"], "rough");
    let id = aid["rough_frame"].as_u64().expect("the last Rough frame");
    assert_eq!(id, 3);
    for name in ["crop", "preview"] {
        let (status, content_type) =
            picture(&rig.app, &format!("/api/imaging/frames/{id}/{name}.jpg")).await;
        assert_eq!(status, StatusCode::OK, "{name} of frame {id}");
        assert_eq!(content_type, "image/jpeg");
    }

    rig.sim.set_light_path(LightPath::default());
    let view = wait_until(&rig.app, |v| v["focus"]["aid"]["star"]["held"] == 1).await;
    assert_eq!(view["focus"]["aid"]["stage"], "fine");
    assert!(view["focus"]["aid"].get("rough_frame").is_none());
    let (status, _) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
}
