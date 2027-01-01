//! The collimation check over the console's routes (collimate-on-one-star T4 to
//! T6), under tokio's paused clock with the simulated node, its ring set over
//! `/api/sim/collimation`. Oracles: the places and the words the spec states.

use std::{
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};

use axum::{http::StatusCode, Router};
use finder::{
    imaging::{
        simulated::SimulatedSolver,
        solver::{
            ImagingSolver, MeasureFuture, Region, SolveError, SolveFrame, SolveFuture, SolveHint,
        },
    },
    samples::Samples,
    simulate::SimulationTransport,
    AppState,
};
use serde_json::{json, Value};
use tokio::time;

use crate::{
    calibration_console::request,
    support::{live as support, Scratch},
};

const VIEW: &str = "/api/imaging";
const CHECK: &str = "/api/imaging/collimation";
const RING: &str = "/api/sim/collimation";
const SETTINGS: &str = "/api/imaging/settings";
const HELD: &str = "the imaging camera is held by the collimation check";

struct Console {
    app: Router,
    state: AppState,
    root: Scratch,
}

/// A solve that takes five seconds, several photos of the check, and fails.
struct SlowSolve;

impl ImagingSolver for SlowSolve {
    fn name(&self) -> &'static str {
        "slow"
    }

    fn solve(&self, _frame: SolveFrame, _hint: SolveHint) -> SolveFuture<'_> {
        Box::pin(async {
            time::sleep(Duration::from_secs(5)).await;
            Err(SolveError::Failed("no solution".to_string()))
        })
    }

    fn measure(&self, _frame: SolveFrame, _region: Option<Region>) -> MeasureFuture<'_> {
        Box::pin(async { Err(SolveError::Failed("not used".to_string())) })
    }
}

async fn built(focal: bool, aperture: bool) -> Console {
    assembled(focal, aperture, false).await
}

/// The console; `slow_solve` puts [`SlowSolve`] in the simulated solver's place.
async fn assembled(focal: bool, aperture: bool, slow_solve: bool) -> Console {
    let root = Scratch::new("collimation-run");
    let state = AppState::shared(support::DB.clone(), Samples::default())
        .with_simulation(support::START, SimulationTransport::Memory)
        .await
        .unwrap()
        .with_live()
        .with_imaging(&root.0);
    let sim = state.simulator().expect("a simulated console");
    let mut state = if slow_solve {
        state.with_imaging_solver(Arc::new(SlowSolve))
    } else {
        state.with_imaging_solver(Arc::new(SimulatedSolver::new(sim)))
    };
    if focal {
        state = state.with_focal_length_mm(1800.0);
    }
    if aperture {
        state = state.with_aperture_mm(406.0);
    }
    let console = Console {
        app: finder::router(state.clone()),
        state,
        root,
    };
    wait(&console.app, |view| view["state"] == "ready").await;
    console
}

async fn console() -> Console {
    built(true, true).await
}

async fn call(app: &Router, method: &str, path: &str, body: Value) -> (StatusCode, Value) {
    request(app, method, path, body, None).await
}

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, answer) = call(app, method, path, body).await;
    assert_eq!(status, StatusCode::OK, "{method} {path}: {answer}");
    answer
}

async fn view(app: &Router) -> Value {
    ok(app, "GET", VIEW, Value::Null).await
}

/// Poll the imaging view in paused time until `check` answers true.
async fn wait(app: &Router, check: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..3000 {
        let body = view(app).await;
        if check(&body) {
            return body;
        }
        time::sleep(Duration::from_millis(100)).await;
    }
    panic!("never reached the awaited state: {}", view(app).await);
}

/// The artificial star: its place, the axis and the ring's width, with T4's
/// shade and shadow.
async fn ring(app: &Router, star: [f64; 2], axis: [f64; 2], across: f64) {
    let body = json!({"on": true, "star_x_mm": star[0], "star_y_mm": star[1],
        "axis_x_mm": axis[0], "axis_y_mm": axis[1], "across_mm": across,
        "shade": -0.1, "shadow_x": 0.03});
    ok(app, "POST", RING, body).await;
}

fn number(value: &Value) -> f64 {
    value
        .as_f64()
        .unwrap_or_else(|| panic!("a number: {value}"))
}

/// Wait until the check reads the ring just set as settled, two photos or more
/// after now, so that no older photo answers.
async fn settled(app: &Router, star: [f64; 2], across: f64) -> Value {
    let from = view(app).await["collimation"]["photos"]
        .as_u64()
        .unwrap_or(0);
    let body = wait(app, |view| {
        let check = &view["collimation"];
        check["reading"] == "settled"
            && check["photos"].as_u64().is_some_and(|n| n >= from + 2)
            && (number(&check["star"]["x_mm"]) - star[0]).abs() < 0.1
            && (number(&check["star"]["y_mm"]) - star[1]).abs() < 0.1
            && (number(&check["star"]["across_mm"]) - across.abs()).abs() < 0.1
    })
    .await;
    body["collimation"].clone()
}

async fn read(app: &Router, star: [f64; 2], axis: [f64; 2], across: f64) -> Value {
    ring(app, star, axis, across).await;
    settled(app, star, across).await
}

/// Through the sharp point: a ring too small to read, waited for.
async fn through(app: &Router, star: [f64; 2], axis: [f64; 2]) -> Value {
    ring(app, star, axis, 0.3).await;
    wait(app, |view| view["collimation"]["reading"] == "too_small").await["collimation"].clone()
}

/// The first side, through focus and the other side.
async fn both_sides(app: &Router, star: [f64; 2], axis: [f64; 2]) -> Value {
    let first = read(app, star, axis, 1.2).await;
    assert_eq!(first["side"], "first", "{first}");
    assert_eq!(first["advice"], json!({"do": "through"}), "{first}");
    assert!(first.get("off_mm").is_none(), "{first}");
    assert!(first.get("axis").is_none(), "{first}");
    let small = through(app, star, axis).await;
    assert_eq!(small["side"], "other", "{small}");
    assert!(small.get("advice").is_none(), "{small}");
    read(app, star, axis, -1.2).await
}

fn off(check: &Value, axis: [f64; 2]) {
    let [x, y] = axis;
    assert!(
        (number(&check["off_mm"]) - x.hypot(y)).abs() <= 0.4,
        "{axis:?}: {check}"
    );
}

/// T4: both sides, then a turn that helped, one that went too far, one that
/// was good, and one that went to the side.
#[tokio::test(start_paused = true)]
async fn the_check_reads_both_sides_and_says_what_to_do_next() {
    let console = console().await;
    let app = &console.app;
    assert_eq!(view(app).await["collimation"], json!({"state": "idle"}));
    ring(app, [1.2, -0.8], [1.5, -1.0], 1.2).await;
    let started = ok(app, "POST", CHECK, json!({})).await;
    let check = &started["collimation"];
    assert_eq!(check["state"], "running", "{check}");
    assert_eq!(check["reading"], "starting", "{check}");
    assert_eq!(check["side"], "first", "{check}");
    assert_eq!(check["exposure_ms"], 100.0, "{check}");
    assert_eq!(check["good_within_mm"], 1.0, "{check}");
    assert!(check.get("frame_id").is_none(), "{check}");

    let both = both_sides(app, [1.2, -0.8], [1.5, -1.0]).await;
    assert_eq!(both["side"], "both", "{both}");
    off(&both, [1.5, -1.0]);
    assert_eq!(both["good"], false, "{both}");
    assert_eq!(both["advice"], json!({"do": "turn"}), "{both}");

    // The knob moves the axis, and the star twice as far.
    let on = read(app, [0.0, 0.0], [0.9, -0.6], -1.2).await;
    off(&on, [0.9, -0.6]);
    assert_eq!(on["advice"]["do"], "on", "{on}");
    let times = number(&on["advice"]["times"]);
    assert!((1.0..=2.0).contains(&times), "{on}");

    // Past the middle.
    // Turned, and pushed back towards the middle.
    let back = read(app, [1.0, -0.5], [-1.2, 0.8], -1.2).await;
    assert_eq!(back["advice"]["do"], "back", "{back}");

    let lock = read(app, [-1.0, 0.5], [0.2, 0.1], -1.2).await;
    assert_eq!(lock["good"], true, "{lock}");
    assert_eq!(lock["advice"], json!({"do": "lock"}), "{lock}");

    // From (2, 0) to (1, 1) the axis ends off to the side of the last turn.
    let far = read(app, [2.0, 0.0], [2.0, 0.0], -1.2).await;
    assert_eq!(far["advice"]["do"], "back", "{far}");
    let other = read(app, [0.0, 2.0], [1.0, 1.0], -1.2).await;
    assert_eq!(other["advice"], json!({"do": "other"}), "{other}");

    // A push of the telescope moves the star alone: no turn of a knob.
    let pushed = read(app, [-1.5, -1.0], [1.0, 1.0], -1.2).await;
    assert_eq!(pushed["advice"], json!({"do": "other"}), "{pushed}");

    // Far from the middle, the star is to be brought back first.
    let away = read(app, [5.0, 0.0], [1.0, 1.0], -1.2).await;
    assert_eq!(away["advice"], json!({"do": "centre"}), "{away}");

    // Through focus again starts over.
    let small = through(app, [0.0, 0.0], [1.0, 1.0]).await;
    assert_eq!(small["side"], "first", "{small}");
    assert!(small.get("off_mm").is_none(), "{small}");
    assert!(small.get("good").is_none(), "{small}");
    let again = read(app, [0.0, 0.0], [1.0, 1.0], 1.2).await;
    assert_eq!(again["advice"], json!({"do": "through"}), "{again}");
}

/// T4: back to the side it came from, light and shadow disagree.
#[tokio::test(start_paused = true)]
async fn a_return_to_the_same_side_reads_uneven() {
    let console = console().await;
    let app = &console.app;
    let axis = [1.5, -1.0];
    ring(app, [0.0, 0.0], axis, 1.2).await;
    ok(app, "POST", CHECK, json!({})).await;
    read(app, [0.0, 0.0], axis, 1.2).await;
    through(app, [0.0, 0.0], axis).await;
    let same = read(app, [0.0, 0.0], axis, 1.2).await;
    assert_eq!(same["side"], "both", "{same}");
    assert_eq!(same["advice"], json!({"do": "uneven"}), "{same}");
    assert_eq!(same["good"], false, "{same}");
}

/// The settings a check changes, set to something else beforehand.
async fn mine(app: &Router) -> Value {
    let body = json!({"exposure_ms": 750.0, "binning": 2, "save_at_node": true,
        "roi": {"x": 100, "y": 100, "width": 400, "height": 300}});
    ok(app, "PUT", SETTINGS, body).await["settings"].clone()
}

fn files(root: &Path) -> Vec<PathBuf> {
    let mut found = Vec::new();
    let mut folders = vec![root.to_path_buf()];
    while let Some(folder) = folders.pop() {
        for entry in std::fs::read_dir(folder).unwrap() {
            let path = entry.unwrap().path();
            if path.is_dir() {
                folders.push(path);
            } else if path.extension().is_some_and(|kind| kind == "fits") {
                found.push(path);
            }
        }
    }
    found
}

async fn running(app: &Router, photos: u64) {
    wait(app, |view| {
        view["collimation"]["photos"]
            .as_u64()
            .is_some_and(|n| n >= photos)
    })
    .await;
}

/// T5: the settings are back and one photo's file is left after a stop, an
/// abort and a failed photo.
#[tokio::test(start_paused = true)]
async fn the_settings_are_back_after_a_stop_an_abort_and_a_failed_photo() {
    let console = console().await;
    let app = &console.app;
    let settings = mine(app).await;
    ring(app, [0.0, 0.0], [0.0, 0.0], 1.2).await;

    // Stopped by DELETE; before that, a DELETE with nothing running.
    let idle = ok(app, "DELETE", CHECK, Value::Null).await;
    assert_eq!(idle["collimation"], json!({"state": "idle"}));
    ok(app, "POST", CHECK, json!({})).await;
    running(app, 3).await;
    let during = view(app).await;
    assert_eq!(during["settings"]["binning"], 1, "{during}");
    assert_eq!(during["settings"]["save_at_node"], false, "{during}");
    assert_eq!(during["settings"]["roi"]["width"], 1236, "{during}");
    assert_eq!(during["frame"]["purpose"], "collimation", "{during}");
    let stopped = ok(app, "DELETE", CHECK, Value::Null).await;
    let check = &stopped["collimation"];
    assert_eq!(check["state"], "ended", "{check}");
    assert_eq!(check["ended_reason"], "stopped", "{check}");
    assert!(check.get("error").is_none(), "{check}");
    assert!(check.get("restore_error").is_none(), "{check}");
    assert_eq!(stopped["settings"], settings);
    assert_eq!(files(&console.root.0).len(), 1);

    // Aborted by a client. A new start clears the last run's values.
    let again = ok(app, "POST", CHECK, json!({})).await;
    assert!(
        again["collimation"].get("ended_reason").is_none(),
        "{again}"
    );
    assert_eq!(again["collimation"]["photos"], 0, "{again}");
    running(app, 2).await;
    ok(app, "POST", "/api/imaging/abort", Value::Null).await;
    let aborted = wait(app, |view| view["collimation"]["state"] == "ended").await;
    assert_eq!(
        aborted["collimation"]["ended_reason"], "stopped",
        "{aborted}"
    );
    assert_eq!(aborted["settings"], settings);

    // A failed photo: a file stands where its folder was, so it isn't saved.
    ok(app, "POST", CHECK, json!({})).await;
    running(app, 2).await;
    let saved = files(&console.root.0);
    let folder = saved[0].parent().unwrap().to_path_buf();
    assert_ne!(folder, console.root.0);
    std::fs::remove_dir_all(&folder).unwrap();
    std::fs::write(&folder, b"in the way").unwrap();
    let failed = wait(app, |view| view["collimation"]["state"] == "ended").await;
    let check = &failed["collimation"];
    assert_eq!(check["ended_reason"], "failed", "{check}");
    assert!(check["error"].as_str().is_some_and(|e| !e.is_empty()));
    assert!(check.get("restore_error").is_none(), "{check}");
    assert_eq!(failed["settings"], settings);
}

/// R8: a photo a solve is running on stays, with the sidecar the solve writes.
#[tokio::test(start_paused = true)]
async fn a_photo_under_a_solve_keeps_its_file_and_its_sidecar() {
    let console = assembled(true, true, true).await;
    let app = &console.app;
    let imaging = console.state.imaging().unwrap();
    ring(app, [0.0, 0.0], [0.0, 0.0], 1.2).await;
    ok(app, "POST", CHECK, json!({})).await;
    running(app, 2).await;

    // Ask for a solve as soon as a photo is saved, before the next is taken.
    loop {
        let exposing = wait(app, |view| view["frame"]["state"] == "exposing").await;
        imaging
            .ended(exposing["frame"]["id"].as_u64().unwrap())
            .await;
        if imaging.solve().await.is_ok() {
            break;
        }
    }
    let solving = view(app).await;
    assert_eq!(solving["solve"]["state"], "solving", "{solving}");
    let photos = solving["collimation"]["photos"].as_u64().unwrap();
    let failed = wait(app, |view| view["solve"]["state"] == "failed").await;
    assert!(
        failed["collimation"]["photos"].as_u64().unwrap() >= photos + 2,
        "the solve outlasts the next photo: {failed}"
    );
    let sidecar = console
        .root
        .0
        .join(failed["solve"]["file"].as_str().unwrap());
    let fits = PathBuf::from(sidecar.to_str().unwrap().replace(".solve.json", ".fits"));
    assert!(sidecar.exists(), "{sidecar:?}");
    assert!(fits.exists(), "{fits:?}");

    ok(app, "DELETE", CHECK, Value::Null).await;
    let kept = files(&console.root.0);
    assert_eq!(kept.len(), 2, "that photo and the last: {kept:?}");
    assert!(kept.contains(&fits), "{kept:?}");
    assert!(sidecar.exists(), "{sidecar:?}");
}

/// T5: up for a missing star to the longest, down for one that saturates.
#[tokio::test(start_paused = true)]
async fn the_exposure_follows_the_star_within_its_limits() {
    let console = console().await;
    let app = &console.app;
    ok(app, "PUT", SETTINGS, json!({"gain": 300.0})).await;
    // A ring wholly off the sensor: no star.
    ring(app, [0.0, 12.0], [0.0, 0.0], 1.2).await;
    ok(app, "POST", CHECK, json!({})).await;
    let faint = wait(app, |view| view["collimation"]["exposure_ms"] == 2000.0).await;
    assert_eq!(faint["collimation"]["reading"], "no_star", "{faint}");
    let from = faint["collimation"]["photos"].as_u64().unwrap();
    let later = wait(app, |view| {
        view["collimation"]["photos"].as_u64() >= Some(from + 2)
    })
    .await;
    assert_eq!(later["collimation"]["exposure_ms"], 2000.0, "{later}");

    ring(app, [0.0, 0.0], [0.0, 0.0], 1.2).await;
    wait(app, |view| view["collimation"]["reading"] == "too_bright").await;
    let bright = wait(app, |view| view["collimation"]["reading"] == "settled").await;
    let exposure = number(&bright["collimation"]["exposure_ms"]);
    assert!((100.0..=500.0).contains(&exposure), "{bright}");
}

/// T6: R7's refusals, in its order.
#[tokio::test(start_paused = true)]
async fn a_start_is_refused_in_order() {
    // The camera is not ready, before the flags are looked at.
    let state = AppState::shared(support::DB.clone(), Samples::default())
        .with_visual_simulation(support::START, SimulationTransport::Memory)
        .await
        .unwrap()
        .with_live()
        .with_imaging(&Scratch::new("collimation-no-camera").0);
    let app = finder::router(state);
    wait(&app, |view| view["state"] == "no_camera").await;
    let (status, body) = call(&app, "POST", CHECK, json!({})).await;
    assert_eq!(status, StatusCode::CONFLICT, "{body}");
    assert_eq!(body["error"], "this scope node has no imaging camera");

    // A flag is missing: no `collimation` in the view either.
    for (focal, aperture) in [(true, false), (false, true)] {
        let console = built(focal, aperture).await;
        assert!(view(&console.app).await.get("collimation").is_none());
        let (status, body) = call(&console.app, "POST", CHECK, json!({})).await;
        assert_eq!(status, StatusCode::CONFLICT, "{body}");
        assert_eq!(
            body["error"],
            "the collimation check needs --aperture-mm and --focal-length-mm"
        );
    }

    let console = console().await;
    let app = &console.app;
    let refused = |body: Value, words: &'static str| {
        assert_eq!(body["error"], words, "{body}");
    };
    // A photo nobody's lease guards.
    ok(app, "PUT", SETTINGS, json!({"exposure_ms": 5000.0})).await;
    ok(app, "POST", "/api/imaging/frame", Value::Null).await;
    refused(
        call(app, "POST", CHECK, json!({})).await.1,
        "an exposure is in progress",
    );
    // The node has begun the exposure by now, so the abort reaches it.
    time::sleep(Duration::from_millis(500)).await;
    ok(app, "POST", "/api/imaging/abort", Value::Null).await;
    wait(app, |view| view["frame"]["state"] == "aborted").await;

    // Another holder, and a plan.
    ok(app, "POST", "/api/imaging/focus", json!({})).await;
    refused(
        call(app, "POST", CHECK, json!({})).await.1,
        "the imaging camera is held by the focus aid",
    );
    ok(app, "DELETE", "/api/imaging/focus", Value::Null).await;
    let imaging = console.state.imaging().unwrap();
    imaging.hold_for_plan(Arc::new(|_| true));
    refused(
        call(app, "POST", CHECK, json!({})).await.1,
        "an imaging plan is running: stop it first",
    );
    imaging.hold_for_plan(Arc::new(|_| false));

    // Running, which comes before the lease's words.
    ok(app, "POST", CHECK, json!({})).await;
    refused(
        call(app, "POST", CHECK, json!({})).await.1,
        "the collimation check is already running",
    );
    ok(app, "DELETE", CHECK, Value::Null).await;

    let (status, _) = call(app, "POST", CHECK, json!({"more": 1})).await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
}

/// T6: other takers get the lease's words, and the switch to an eyepiece ends
/// the check only with `stop`.
#[tokio::test(start_paused = true)]
async fn the_check_keeps_the_camera_until_it_is_stopped() {
    let console = console().await;
    let app = &console.app;
    ok(app, "POST", CHECK, json!({})).await;
    for (path, body) in [
        ("/api/imaging/frame", Value::Null),
        ("/api/imaging/focus", json!({})),
        ("/api/imaging/stack", json!({})),
    ] {
        let (status, answer) = call(app, "POST", path, body).await;
        assert_eq!(status, StatusCode::CONFLICT, "{path}: {answer}");
        assert_eq!(answer["error"], HELD, "{path}");
    }
    let (status, answer) = call(app, "PUT", "/api/setup/kind", json!({"kind": "visual"})).await;
    assert_eq!(status, StatusCode::CONFLICT, "{answer}");
    assert_eq!(
        answer["error"],
        "the collimation check is running: switch with stop true to stop it"
    );
    assert_eq!(view(app).await["collimation"]["state"], "running");
    ok(
        app,
        "PUT",
        "/api/setup/kind",
        json!({"kind": "visual", "stop": true}),
    )
    .await;
    let after = view(app).await;
    assert_eq!(after["collimation"]["state"], "ended", "{after}");
    assert_eq!(after["collimation"]["ended_reason"], "stopped", "{after}");
}
