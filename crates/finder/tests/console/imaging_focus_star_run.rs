//! 066 US3: Rough waits for a measurable star, then Fine follows its size.
//! Oracles: the simulator's PSF gives H(e) = 2 sqrt(2 ln 2) sqrt(1.2² + e²),
//! within 8%; the scenarios specify the exact settings, states and refusals.

use std::{
    path::Path,
    sync::{
        atomic::{AtomicUsize, Ordering},
        Arc,
    },
    time::Duration,
};

use axum::{
    body::Body,
    http::{Request, StatusCode},
    Router,
};
use finder::{
    imaging::{
        run::{console, script::Script},
        simulated::SimulatedSolver,
        solver::{
            ImagingSolver, MeasureFuture, Region, SolveFrame, SolveFuture, SolveHint, StarMeasure,
        },
    },
    link::Transport,
    samples::Samples,
    session::Session,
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
    star_rig_with_solver(root, None)
}

fn star_rig_with_solver(root: &Path, solver: Option<Arc<dyn ImagingSolver>>) -> Rig {
    let (state, sim) = star_state(root, solver, false);
    Rig {
        app: finder::router(state),
        sim,
    }
}

fn star_state(
    root: &Path,
    solver: Option<Arc<dyn ImagingSolver>>,
    for_run: bool,
) -> (AppState, Simulator) {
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
    let session = if for_run {
        Session::with_state_file(root.join("session.json")).unwrap()
    } else {
        Session::default()
    };
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address": "127.0.0.1:1", "token": "test-token"}
            }))
            .unwrap(),
            support::START,
        )
        .unwrap();
    if for_run {
        session
            .edit(
                serde_json::from_value(json!({"site": {"lat_deg": 40, "lon_deg": -75}})).unwrap(),
                support::START,
            )
            .unwrap();
    }
    let state = AppState::shared(support::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(support::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_imaging(root)
        .with_imaging_solver(solver.unwrap_or_else(|| Arc::new(SimulatedSolver::new(sim.clone()))));
    (state, sim)
}

/// 041's own-parts run rig: the star camera, persisted session, known scale
/// and 2% measurement noise (seed 7); only motion, solving and stacking are
/// scripted. The console owns the camera and focus steps.
fn run_rig(root: &Path) -> Rig {
    let (state, sim) = star_state(root, None, true);
    sim.set_focus_error(0.0);
    let state = state
        .with_focal_length_mm(1800.0)
        .with_imaging_solver(Arc::new(
            SimulatedSolver::new(sim.clone()).with_measure_noise(7, 0.02),
        ));
    let script = Script::new();
    let mut steps = script.steps();
    steps.camera = console::camera(&state);
    steps.focus = console::focus(&state);
    Rig {
        app: finder::router(state.with_imaging_run_steps(steps)),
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
    assert_eq!(end["focus"]["aid"]["ended_reason"], "done");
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

const PICK: &str = "/api/imaging/focus/pick";

async fn following(rig: &Rig) -> Value {
    wait_until(&rig.app, |v| v["state"] == "ready").await;
    let (status, view) = support::request(&rig.app, "POST", FOCUS, json!({"star": true})).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    wait_until(&rig.app, |v| v["focus"]["aid"]["star"]["held"] == 5).await
}

fn star_place(view: &Value) -> (f64, f64) {
    let star = &view["focus"]["aid"]["star"];
    (star["x"].as_f64().unwrap(), star["y"].as_f64().unwrap())
}

/// US4-S2 / FR-015: exact statuses and refusal words from the route contract.
/// No request accepts a hand-picked place, unknown key, other media or origin.
#[tokio::test(start_paused = true)]
async fn picking_requires_a_followed_star_and_an_empty_same_origin_json_body() {
    let scratch = Scratch::new("focus-star-pick-refusals");
    let rig = star_rig(&scratch.0);
    wait_until(&rig.app, |v| v["state"] == "ready").await;
    let (status, view) = support::request(&rig.app, "POST", PICK, json!({})).await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(view["error"], "no focus star is being followed");
    for (path, body) in [
        (PICK, json!({"at": {"x": 600, "y": 400}})),
        (FOCUS, json!({"star": true, "at": {"x": 600, "y": 400}})),
    ] {
        let (status, view) = support::request(&rig.app, "POST", path, body).await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{view}");
        assert!(
            view["error"]
                .as_str()
                .unwrap()
                .contains("unknown field `at`"),
            "{view}"
        );
    }
    let (status, view) = support::request(&rig.app, "POST", PICK, json!({"star": true})).await;
    assert_eq!(status, StatusCode::BAD_REQUEST, "{view}");
    for (content_type, origin, expected) in [
        (
            "text/plain",
            "http://localhost",
            StatusCode::UNSUPPORTED_MEDIA_TYPE,
        ),
        (
            "application/json",
            "http://elsewhere.invalid",
            StatusCode::FORBIDDEN,
        ),
    ] {
        let response = rig
            .app
            .clone()
            .oneshot(
                Request::post(PICK)
                    .header("host", "localhost")
                    .header("origin", origin)
                    .header("content-type", content_type)
                    .body(Body::from("{}"))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), expected);
    }
    // An ordinary region aid is not a star run, even when it is running.
    let (status, _) = support::request(
        &rig.app,
        "POST",
        FOCUS,
        json!({"tile": {"col": 1, "row": 1}}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let (status, view) = support::request(&rig.app, "POST", PICK, json!({})).await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(view["error"], "no focus star is being followed");
    support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
}

/// US4-S3: the scenario requires a different window's star (at least 256 px),
/// a fresh five-size history, and a strictly increasing total frame count.
#[tokio::test(start_paused = true)]
async fn pick_another_star_starts_a_fresh_window_without_resetting_readings() {
    let scratch = Scratch::new("focus-star-pick-other");
    let rig = star_rig(&scratch.0);
    let before = following(&rig).await;
    let p = star_place(&before);
    let readings = before["focus"]["aid"]["readings"].as_u64().unwrap();
    let (status, view) = support::request(&rig.app, "POST", PICK, json!({})).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    let view = wait_until(&rig.app, |v| {
        v["focus"]["aid"]["star"]["picks"] == 2 && v["focus"]["aid"]["star"]["held"] == 1
    })
    .await;
    let q = star_place(&view);
    assert!((q.0 - p.0).hypot(q.1 - p.1) >= 256.0, "{p:?} -> {q:?}");
    assert!(view["focus"]["aid"]["readings"].as_u64().unwrap() > readings);
    assert_eq!(view["focus"]["aid"]["stage"], "fine");
    let (status, _) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
}

/// US4-S4: H(45) = 106.0 px exceeds the window's 85.33 px limit.
/// Three consecutive losses hide the star at Rough (largest visible loss 2);
/// Rough continues at binning 2 and stopping restores the original binning.
#[tokio::test(start_paused = true)]
async fn a_star_grown_too_large_returns_to_rough_after_three_losses() {
    let scratch = Scratch::new("focus-star-grown");
    let rig = star_rig(&scratch.0);
    let before = wait_until(&rig.app, |v| v["state"] == "ready").await;
    following(&rig).await;
    assert!(h(45.0) > 256.0 / 3.0);
    rig.sim.set_focus_error(45.0);
    let largest_lost = std::cell::Cell::new(0);
    let view = wait_until(&rig.app, |v| {
        let aid = &v["focus"]["aid"];
        largest_lost.set(
            largest_lost
                .get()
                .max(aid["star"]["lost"].as_u64().unwrap_or(0)),
        );
        aid["stage"] == "rough" && aid["rough_frame"].is_u64()
    })
    .await;
    assert_eq!(largest_lost.get(), 2);
    let aid = &view["focus"]["aid"];
    assert_ne!(aid["state"], "ended");
    assert!(aid.get("star").is_none());
    assert_eq!(view["settings"]["binning"], 2);
    assert_eq!(view["settings"]["roi"]["width"], 1236);
    let (status, view) = support::request(&rig.app, "POST", PICK, json!({})).await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(view["error"], "no focus star is being followed");
    let (status, end) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(end["focus"]["aid"]["ended_reason"], "stopped");
    assert!(end["focus"]["aid"].get("field").is_none());
    assert_eq!(end["settings"]["roi"]["width"], 1236);
    assert_eq!(end["settings"]["binning"], before["settings"]["binning"]);
}

/// Gnomonic projection of the old centre on the new frame, minus its centre.
/// This uses only simulator truth, independently of the focus implementation.
fn sky_shift(before: simulator::ImagingTruth, after: simulator::ImagingTruth) -> (f64, f64) {
    let da = (before.ra_deg - after.ra_deg).to_radians();
    let (sd, cd) = before.dec_deg.to_radians().sin_cos();
    let (s0, c0) = after.dec_deg.to_radians().sin_cos();
    let denominator = s0 * sd + c0 * cd * da.cos();
    let east = cd * da.sin() / denominator;
    let north = (c0 * sd - s0 * cd * da.cos()) / denominator;
    let (sin, cos) = after.up_east_of_north_deg.to_radians().sin_cos();
    let scale = (after.arcsec_per_px / 3600.0).to_radians();
    (
        (-cos * east + sin * north) / scale,
        (-sin * east - cos * north) / scale,
    )
}

/// US4-S5: simulator truth predicts a 64..96 px drift, followed by a >256 px
/// jump. Drift follows within 16 px and moves the window; a jump goes Rough
/// before a fresh pick, rather than silently following a neighbouring star.
#[tokio::test(start_paused = true)]
async fn drift_moves_the_window_but_a_jump_loses_the_star_and_picks_again() {
    let scratch = Scratch::new("focus-star-push");
    let rig = star_rig(&scratch.0);
    let before = following(&rig).await;
    let p = star_place(&before);
    let truth = rig.sim.imaging_truth();
    rig.sim.push_by(-0.06, 0.0);
    let d1 = sky_shift(truth, rig.sim.imaging_truth());
    assert!(d1.0.hypot(d1.1) > 64.0 && d1.0.hypot(d1.1) < 96.0, "{d1:?}");
    let moved = wait_until(&rig.app, |v| {
        v["focus"]["aid"]["star"]["window"].is_object()
            && v["focus"]["aid"]["star"]["window"] != before["focus"]["aid"]["star"]["window"]
    })
    .await;
    assert_eq!(moved["focus"]["aid"]["star"]["picks"], 1);
    let q = star_place(&moved);
    assert!(
        (q.0 - p.0 - d1.0).hypot(q.1 - p.1 - d1.1) <= 16.0,
        "{p:?} + {d1:?} vs {q:?}"
    );
    let mut id = moved["focus"]["aid"]["star"]["frame_id"].as_u64().unwrap();
    for _ in 0..3 {
        let view = wait_until(&rig.app, |v| {
            v["focus"]["aid"]["star"]["frame_id"]
                .as_u64()
                .is_some_and(|next| next > id)
        })
        .await;
        id = view["focus"]["aid"]["star"]["frame_id"].as_u64().unwrap();
        assert_eq!(view["focus"]["aid"]["star"]["picks"], 1);
    }
    let truth = rig.sim.imaging_truth();
    rig.sim.push_by(0.0, -0.22);
    let d2 = sky_shift(truth, rig.sim.imaging_truth());
    assert!(d2.0.hypot(d2.1) > 256.0, "{d2:?}");
    let saw_rough = std::cell::Cell::new(false);
    let view = wait_until(&rig.app, |v| {
        let aid = &v["focus"]["aid"];
        if aid["stage"] == "rough" {
            saw_rough.set(true);
        }
        aid["star"]["picks"] == 2 && aid["star"]["held"] == 1
    })
    .await;
    assert!(saw_rough.get(), "the jump must lose the original star");
    assert_eq!(view["focus"]["aid"]["stage"], "fine");
    let (status, _) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
}

/// A sparse field's saved measure: 11 stars at 15.6 px over the sensor,
/// only three in each tile. Star frames still come from the simulator.
struct SparseSolver;

impl ImagingSolver for SparseSolver {
    fn name(&self) -> &'static str {
        "sparse"
    }

    fn solve(&self, _frame: SolveFrame, _hint: SolveHint) -> SolveFuture<'_> {
        panic!("the focus aid must never solve a frame")
    }

    fn measure(&self, frame: SolveFrame, region: Option<Region>) -> MeasureFuture<'_> {
        let stars = if region.is_none() && frame.roi.width == 1236 {
            11
        } else {
            3
        };
        Box::pin(async move {
            Ok(StarMeasure {
                half_flux_px: 15.6,
                stars,
            })
        })
    }
}

fn assert_record(view: &Value, error: f64) {
    let px = view["focus"]["record"]["tonight"]["value"]
        .as_f64()
        .expect("a settled field reading in tonight's record");
    assert!((px / h(error) - 1.0).abs() <= 0.02, "{px} vs H({error})");
}

/// US5-S1: a Fine stop judges the settled solver reading before noting it.
/// Oracle: simulator H(6), within 2%; exact ending, source and restored sensor.
#[tokio::test(start_paused = true)]
async fn field_read_on_stop_notes_the_solver_reading_and_restores_the_sensor() {
    let scratch = Scratch::new("focus-star-field");
    let rig = star_rig(&scratch.0);
    rig.sim.set_focus_error(6.0);
    following(&rig).await;
    assert!(!scratch.0.join("focus.json").exists());
    let (status, end) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
    let aid = &end["focus"]["aid"];
    assert_eq!(aid["ended_reason"], "done");
    assert_eq!(aid["field"], true);
    assert!(aid.get("star").is_none());
    assert_eq!(aid["verdict"], "no_record");
    assert_eq!(end["focus"]["region"]["source"], "found");
    assert_record(&end, 6.0);
    assert_eq!(end["settings"]["roi"]["width"], 1236);
    assert_eq!(end["frame"]["purpose"], "focus");
}

/// 096 US3-S5: the field read takes the five frames the record needs.
/// Oracle: simulator H(6), within 2%.
#[tokio::test(start_paused = true)]
async fn field_read_takes_five_frames_before_it_notes_the_record() {
    let scratch = Scratch::new("focus-star-field-five");
    let rig = star_rig(&scratch.0);
    rig.sim.set_focus_error(6.0);
    following(&rig).await;
    assert!(!scratch.0.join("focus.json").exists());
    let (status, end) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
    let aid = &end["focus"]["aid"];
    assert_eq!(aid["ended_reason"], "done", "{aid}");
    assert_eq!(aid["verdict"], "no_record", "{aid}");
    // The history of a star run holds the field read's frames alone.
    assert!(aid["history"].as_array().unwrap().len() >= 5, "{aid}");
    assert_record(&end, 6.0);
}

/// A field whose every tile measures, while the focus region reads `sizes`,
/// in sensor pixels, over and over.
struct Turns {
    sizes: &'static [f64],
    reads: AtomicUsize,
}

impl ImagingSolver for Turns {
    fn name(&self) -> &'static str {
        "turns"
    }

    fn solve(&self, _frame: SolveFrame, _hint: SolveHint) -> SolveFuture<'_> {
        panic!("the focus aid must never solve a frame")
    }

    fn measure(&self, _frame: SolveFrame, region: Option<Region>) -> MeasureFuture<'_> {
        // The search names each tile; the focus region's own frames name none.
        let half_flux_px = match region {
            Some(_) => 3.0,
            None => self.sizes[self.reads.fetch_add(1, Ordering::SeqCst) % self.sizes.len()],
        };
        Box::pin(async move {
            Ok(StarMeasure {
                half_flux_px,
                stars: 12,
            })
        })
    }
}

/// A star aid over `Turns` stopped into its field read, which takes fifteen
/// frames: the view it ended in, and `focus.json`, which keeps the region.
async fn fifteen_frames(root: &Path, sizes: &'static [f64]) -> (Value, Value) {
    let reads = AtomicUsize::new(0);
    let rig = star_rig_with_solver(root, Some(Arc::new(Turns { sizes, reads })));
    following(&rig).await;
    let (status, end) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK, "{end}");
    let aid = &end["focus"]["aid"];
    assert_eq!(aid["ended_reason"], "done", "{aid}");
    assert_eq!(aid["field"], true, "{aid}");
    let history = aid["history"].as_array().unwrap();
    assert_eq!(history.len(), 15, "{aid}");
    assert_eq!(history[14], sizes[14 % sizes.len()], "{aid}");
    let saved: Value =
        serde_json::from_slice(&std::fs::read(root.join("focus.json")).unwrap()).unwrap();
    assert_eq!(saved["region"]["source"], "found", "{saved}");
    (end, saved)
}

/// 096 US3-S6: nothing settles in fifteen frames. Oracle: the scripted 3.0 and
/// 4.0 turn and turn about, each more than 15% from the other.
#[tokio::test(start_paused = true)]
async fn field_read_where_nothing_settles_ends_unmeasurable_at_fifteen_frames() {
    let scratch = Scratch::new("focus-star-field-unsettled");
    let (end, saved) = fifteen_frames(&scratch.0, &[3.0, 4.0]).await;
    assert_eq!(end["focus"]["aid"]["verdict"], "unmeasurable", "{end}");
    assert!(end["focus"].get("record").is_none(), "{end}");
    assert!(saved.get("record").is_none(), "{saved}");
}

/// 096 US3-S7: readings settle but five are never held, so the fifteenth frame
/// ends the read on the last settled reading and nothing is noted. Oracle: the
/// scripted sizes, and 3.0 against an earlier record of 3.0.
#[tokio::test(start_paused = true)]
async fn field_read_that_never_holds_five_shows_its_last_settled_reading() {
    for (earlier, verdict) in [(false, "no_record"), (true, "good")] {
        let scratch = Scratch::new("focus-star-field-four");
        if earlier {
            std::fs::write(
                scratch.0.join("focus.json"),
                json!({
                    "format":"imaging-focus/1",
                    "camera":{"model":"simulated imaging camera","serial":"SIM-0001",
                        "width":1236,"height":822,"pixel_um":19.12},
                    "record":{"earlier":{"px":3.0,"at":1768428000.0}}
                })
                .to_string(),
            )
            .unwrap();
        }
        let (end, saved) = fifteen_frames(&scratch.0, &[3.0, 3.0, 3.0, 3.0, 4.0]).await;
        let aid = &end["focus"]["aid"];
        assert_eq!(aid["median"]["value"], 3.0, "{aid}");
        assert_eq!(aid["verdict"], verdict, "{aid}");
        assert_eq!(aid["reference"]["value"] == 3.0, earlier, "{aid}");
        assert!(saved["record"].get("tonight").is_none(), "{saved}");
    }
}

/// US5-S2: only a return after a rise on both sides marks the record passed.
/// Oracle: the simulator's H(3) / H(0), within 2%, and the persisted flag;
/// star sizes used to await each turn are within the specified 8% of H(3).
#[tokio::test(start_paused = true)]
async fn field_read_marks_passed_only_when_the_star_has_found_focus_again() {
    for both_sides in [false, true] {
        let scratch = Scratch::new("focus-star-field-passed");
        let rig = star_rig(&scratch.0);
        rig.sim.set_focus_error(if both_sides { 6.0 } else { 3.0 });
        following(&rig).await;
        if both_sides {
            rig.sim.set_focus_error(0.0);
            wait_until(&rig.app, |v| {
                v["focus"]["aid"]["star"]["px"]
                    .as_f64()
                    .is_some_and(|px| px < h(1.0))
            })
            .await;
            rig.sim.set_focus_error(3.0);
        } else {
            rig.sim.set_focus_error(6.0);
        }
        wait_until(&rig.app, |v| v["focus"]["aid"]["star"]["passed"] == true).await;
        let error = if both_sides { 0.0 } else { 3.0 };
        rig.sim.set_focus_error(error);
        let view = wait_until(&rig.app, |v| {
            if both_sides {
                v["focus"]["aid"]["star"]["found"] == true
            } else {
                near(&v["focus"]["aid"]["star"]["px"], h(3.0))
            }
        })
        .await;
        assert_eq!(view["focus"]["aid"]["star"]["found"], both_sides);
        let (status, end) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(end["focus"]["aid"]["ended_reason"], "done");
        assert_record(&end, error);
        let saved: Value =
            serde_json::from_slice(&std::fs::read(scratch.0.join("focus.json")).unwrap()).unwrap();
        assert_eq!(saved["record"]["tonight"]["passed"] == true, both_sides);
    }
}

/// US5-S3: the saved sparse-field measure is shown verbatim, never judged
/// or persisted. No tolerance: the scripted port returns exactly 15.6 / 11.
#[tokio::test(start_paused = true)]
async fn field_read_of_a_sparse_field_shows_the_whole_without_keeping_a_record() {
    let scratch = Scratch::new("focus-star-field-sparse");
    let rig = star_rig_with_solver(&scratch.0, Some(Arc::new(SparseSolver)));
    following(&rig).await;
    let (status, end) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
    let focus = &end["focus"];
    let aid = &focus["aid"];
    assert_eq!(aid["ended_reason"], "done");
    assert_eq!(aid["field"], true);
    assert_eq!(aid["whole"], json!({"px": 15.6, "stars": 11}));
    assert!(aid.get("star").is_none());
    assert!(aid.get("verdict").is_none());
    assert!(focus.get("record").is_none());
    assert!(focus.get("region").is_none());
    assert!(!scratch.0.join("focus.json").exists());
}

/// US5-S4: the field read searches again and keeps a found region.
/// Oracle: the prior found tile (0, 0), verdict against H(6), and H(3) within 2%.
#[tokio::test(start_paused = true)]
async fn field_read_searches_keeps_a_found_region_and_judges_against_the_old_record() {
    let scratch = Scratch::new("focus-star-field-found");
    let rig = star_rig(&scratch.0);
    rig.sim.set_focus_error(6.0);
    wait_until(&rig.app, |v| v["state"] == "ready").await;
    let (status, _) = support::request(&rig.app, "POST", FOCUS, json!({"find": true})).await;
    assert_eq!(status, StatusCode::OK);
    let before = wait_until(&rig.app, |v| v["focus"]["record"]["tonight"].is_object()).await;
    assert_record(&before, 6.0);
    let (status, _) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
    rig.sim.set_focus_error(3.0);
    following(&rig).await;
    let app = rig.app.clone();
    let stopping =
        tokio::spawn(async move { support::request(&app, "DELETE", FOCUS, json!(null)).await });
    let field = wait_until(&rig.app, |v| {
        v["focus"]["aid"]["field"] == true && v["settings"]["roi"]["width"] == 1236
    })
    .await;
    assert_eq!(field["focus"]["aid"]["field"], true);
    assert_eq!(field["settings"]["roi"]["width"], 1236);
    let (status, end) = stopping.await.unwrap();
    assert_eq!(status, StatusCode::OK);
    let aid = &end["focus"]["aid"];
    assert_eq!(aid["ended_reason"], "done");
    assert_eq!(aid["field"], true);
    assert_eq!(aid["verdict"], "good");
    assert_eq!(end["focus"]["region"], before["focus"]["region"]);
    assert_eq!(end["focus"]["region"]["source"], "found");
    assert_eq!(end["focus"]["region"]["col"], 0);
    assert_eq!(end["focus"]["region"]["row"], 0);
    assert_record(&end, 3.0);
}

/// FR-017: a second stop cancels the field read, with no settled record.
/// Oracle: exact states, absent star and restored whole-sensor settings.
#[tokio::test(start_paused = true)]
async fn field_read_is_visible_and_a_second_stop_cancels_it() {
    let scratch = Scratch::new("focus-star-field-cancel");
    let rig = star_rig(&scratch.0);
    following(&rig).await;
    let app = rig.app.clone();
    let stopping =
        tokio::spawn(async move { support::request(&app, "DELETE", FOCUS, json!(null)).await });
    let field = wait_until(&rig.app, |v| {
        v["focus"]["aid"]["field"] == true
            && v["frame"]["state"] == "exposing"
            && v["settings"]["roi"]["width"] == 1236
    })
    .await;
    assert!(field["focus"]["aid"].get("star").is_none());
    let (status, end) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(end["focus"]["aid"]["ended_reason"], "stopped");
    assert_eq!(end["focus"]["aid"]["field"], true);
    assert_eq!(end["settings"]["roi"]["width"], 1236);
    assert!(end["focus"].get("record").is_none());
    assert_eq!(stopping.await.unwrap().0, StatusCode::OK);
    assert!(!scratch.0.join("focus.json").exists());
}

fn assert_sparse_check(view: &Value) {
    let focus = &view["focus"];
    let aid = &focus["aid"];
    assert_eq!(aid["state"], "ended");
    assert_eq!(aid["ended_reason"], "done");
    assert_eq!(aid["check"], true);
    assert_eq!(aid["whole_sensor"], true);
    assert_eq!(aid["readings"], 3);
    assert_eq!(aid["median"]["value"], 15.6);
    assert_eq!(aid["verdict"], "no_record");
    assert!(focus.get("record").is_none());
    assert_eq!(view["settings"]["roi"]["width"], 1236);
}

/// US6-S1: the too-sparse tile is not counted; three whole-sensor samples
/// settle. Oracle: SparseSolver's exact 15.6 px, and the found region's file
/// remains byte-for-byte identical, with no record noted by the check.
#[tokio::test(start_paused = true)]
async fn sparse_check_reads_the_whole_sensor_and_keeps_the_kept_region() {
    let scratch = Scratch::new("focus-star-check-kept");
    std::fs::write(scratch.0.join("focus.json"), json!({
        "format":"imaging-focus/1",
        "camera":{"model":"simulated imaging camera","serial":"SIM-0001","width":1236,"height":822,"pixel_um":19.12},
        "region":{"col":1,"row":1,"x":412,"y":274,"width":412,"height":274,"source":"found","at":1768528000.0}
    }).to_string()).unwrap();
    let rig = star_rig_with_solver(&scratch.0, Some(Arc::new(SparseSolver)));
    let before = wait_until(&rig.app, |v| v["state"] == "ready").await;
    let saved = std::fs::read(scratch.0.join("focus.json")).unwrap();

    let (status, _) = support::request(&rig.app, "POST", FOCUS, json!({"check": true})).await;
    assert_eq!(status, StatusCode::OK);
    let end = wait_until(&rig.app, |v| v["focus"]["aid"]["state"] == "ended").await;
    assert_sparse_check(&end);
    assert_eq!(end["focus"]["region"]["source"], "found");
    assert_eq!(end["focus"]["region"], before["focus"]["region"]);
    assert_eq!(std::fs::read(scratch.0.join("focus.json")).unwrap(), saved);
}

/// US6-S2: no measurable tile starts the check on whole-sensor readings.
/// Oracle: the sparse solver's exact 15.6 px, three samples to settle, and
/// no region or record ever persisted.
#[tokio::test(start_paused = true)]
async fn sparse_check_without_a_kept_region_reads_the_whole_sensor() {
    let scratch = Scratch::new("focus-star-check-no-region");
    let rig = star_rig_with_solver(&scratch.0, Some(Arc::new(SparseSolver)));
    wait_until(&rig.app, |v| v["state"] == "ready").await;
    let (status, _) = support::request(&rig.app, "POST", FOCUS, json!({"check": true})).await;
    assert_eq!(status, StatusCode::OK);
    let end = wait_until(&rig.app, |v| v["focus"]["aid"]["state"] == "ended").await;
    assert_sparse_check(&end);
    assert!(end["focus"].get("region").is_none());
    assert!(!scratch.0.join("focus.json").exists());
}

/// US6-S3: a run's pause follows one star without reading the field at close.
/// Oracle: the simulator's H(0), within 2% when recording; its defocus makes
/// a check clearly_out, and refocusing makes the run's next check good.
/// The persisted found region, including frame_id and at, is exactly equal.
#[tokio::test(start_paused = true)]
async fn run_pause_follows_a_star_and_resume_keeps_the_regions_frame_and_time() {
    let scratch = Scratch::new("focus-star-run-pause");
    let rig = run_rig(&scratch.0);
    wait_until(&rig.app, |v| v["state"] == "ready").await;
    // for_run is internal, never accepted from a request body.
    let (status, _) = support::request(
        &rig.app,
        "POST",
        FOCUS,
        json!({"star": true, "for_run": true}),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    let (status, _) = support::request(&rig.app, "POST", FOCUS, json!({})).await;
    assert_eq!(status, StatusCode::OK);
    let recorded = wait_until(&rig.app, |v| v["focus"]["record"]["tonight"].is_object()).await;
    let value = recorded["focus"]["record"]["tonight"]["value"]
        .as_f64()
        .unwrap();
    let expected = h(0.0) * 206_264.806 * (19.12 / 1000.0) / 1800.0;
    assert!(
        (value / expected - 1.0).abs() <= 0.02,
        "{recorded}; expected {expected}"
    );
    let (status, _) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK);
    let file = scratch.0.join("focus.json");
    let before: Value = serde_json::from_slice(&std::fs::read(&file).unwrap()).unwrap();
    let region = &before["region"];
    assert_eq!(region["source"], "found");
    assert!(region["frame_id"].is_u64());
    assert!(region["at"].is_number());

    rig.sim.set_focus_error(3.0);
    let (status, _) = support::request(&rig.app, "POST", FOCUS, json!({"check": true})).await;
    assert_eq!(status, StatusCode::OK);
    let checked = wait_until(&rig.app, |v| v["focus"]["aid"]["state"] == "ended").await;
    assert_eq!(checked["focus"]["aid"]["verdict"], "clearly_out");
    let (status, _) = support::request(&rig.app, "POST", "/api/imaging/run", json!({})).await;
    assert_eq!(status, StatusCode::OK);
    let paused = wait_until(&rig.app, |v| {
        v["run"]["state"] == "focus_pause"
            && v["focus"]["aid"]["state"] == "running"
            && (v["focus"]["aid"]["star"]["held"] == 5 || v["focus"]["aid"]["median"].is_object())
    })
    .await;
    assert_eq!(paused["focus"]["aid"]["star"]["held"], 5);
    assert_eq!(paused["focus"]["aid"]["star"]["picks"], 1);
    assert_eq!(paused["settings"]["roi"]["width"], 256);

    rig.sim.set_focus_error(0.0);
    let (status, _) = support::request(
        &rig.app,
        "POST",
        "/api/imaging/run/continue",
        json!({"anyway": false}),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let resumed = wait_until(&rig.app, |v| v["run"]["state"] == "stacking").await;
    assert_eq!(resumed["run"]["focus"]["verdict"], "good");
    assert_eq!(resumed["focus"]["aid"]["check"], true);
    assert!(resumed["focus"]["aid"].get("field").is_none());
    let after: Value = serde_json::from_slice(&std::fs::read(file).unwrap()).unwrap();
    assert_eq!(&after["region"], region);
    let (status, _) = support::request(&rig.app, "DELETE", "/api/imaging/run", json!(null)).await;
    assert_eq!(status, StatusCode::OK);
}
