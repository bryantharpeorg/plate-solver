//! 102 US1: a focus check takes its frames at 1 s, goes on to the camera's own
//! exposure only when the whole sensor shows too few stars at 1 s, and then
//! never reads `clearly_out`. Oracles: every size, star count and exposure is a
//! literal the scripted imaging solver answers or records, against a record of
//! 3.0 sensor pixels (3.5 / 3.3 = 1.06, 4.2 / 3.3 = 1.27, 4.4 / 3.3 = 1.33,
//! 6.0 / 3.3 = 1.82); the setup checklist's case takes the simulator's focuser.
//! No rig has a focal length, so sizes are in sensor pixels.

use std::{
    fs,
    path::Path,
    sync::{Arc, Mutex},
    time::Duration,
};

use axum::{http::StatusCode, Router};
use finder::{
    imaging::{
        run::{console, script::Script},
        solver::{
            ImagingSolver, MeasureFuture, Region, SolveError, SolveFrame, SolveFuture, SolveHint,
            StarMeasure,
        },
    },
    link::Transport,
    samples::Samples,
    session::Session,
    AppState,
};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{SimNode, Simulator, Site, VirtualClock};

use crate::{
    finder_focus_hold::until,
    setup_kind::{seed, sim_console},
    support::{live as support, Scratch},
};

const IMAGING: &str = "/api/imaging";
const FOCUS: &str = "/api/imaging/focus";
/// Three stars, too few to measure.
const FEW: (f64, u32) = (3.0, 3);

/// What the three kinds of frame show, each in turn and over again, as (size in
/// sensor pixels, stars): the focus region or one tile of a search, the whole
/// sensor at 1 s, and the whole sensor in longer frames.
struct Sky {
    region: Vec<(f64, u32)>,
    whole: Vec<(f64, u32)>,
    longer: Vec<(f64, u32)>,
}

impl Sky {
    fn everywhere(size: (f64, u32)) -> Self {
        Self {
            region: vec![size],
            whole: vec![size],
            longer: vec![size],
        }
    }

    /// Too few stars in the region and on the whole sensor at 1 s.
    fn sparse(longer: Vec<(f64, u32)>) -> Self {
        Self {
            region: vec![FEW],
            whole: vec![FEW],
            longer,
        }
    }
}

/// One frame the solver was given: its exposure, and whether the whole sensor
/// was measured rather than one tile of it.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Call {
    exposure_ms: f64,
    whole: bool,
}

struct Scripted {
    sky: Sky,
    calls: Mutex<Vec<Call>>,
}

impl ImagingSolver for Scripted {
    fn name(&self) -> &'static str {
        "scripted"
    }

    fn solve(&self, _frame: SolveFrame, _hint: SolveHint) -> SolveFuture<'_> {
        Box::pin(async {
            Err(SolveError::Failed(
                "the scripted solver does not solve".into(),
            ))
        })
    }

    fn measure(&self, frame: SolveFrame, region: Option<Region>) -> MeasureFuture<'_> {
        // A kept region's frame has a smaller region of interest and names no
        // region; a search names each tile of a whole frame.
        let call = Call {
            exposure_ms: frame.exposure_s * 1000.0,
            whole: region.is_none() && frame.roi.width == 1236,
        };
        let sizes = match (call.whole, call.exposure_ms > 1000.0) {
            (false, _) => &self.sky.region,
            (true, false) => &self.sky.whole,
            (true, true) => &self.sky.longer,
        };
        let mut calls = self.calls.lock().unwrap();
        let turn = calls
            .iter()
            .filter(|c| c.whole == call.whole && c.exposure_ms == call.exposure_ms)
            .count();
        calls.push(call);
        let (half_flux_px, stars) = sizes[turn % sizes.len()];
        Box::pin(async move {
            Ok(StarMeasure {
                half_flux_px,
                stars,
            })
        })
    }
}

struct Rig {
    app: Router,
    solver: Arc<Scripted>,
}

impl Rig {
    fn calls(&self) -> Vec<Call> {
        self.solver.calls.lock().unwrap().clone()
    }

    /// Every frame the solver was given was of `exposure_ms`, and it was given
    /// some.
    fn assert_all_at(&self, exposure_ms: f64) {
        let calls = self.calls();
        assert!(!calls.is_empty());
        assert!(
            calls.iter().all(|c| c.exposure_ms == exposure_ms),
            "not all at {exposure_ms} ms: {calls:?}"
        );
    }
}

/// What `focus.json` holds: the focus region in the middle tile, tonight's
/// record of 3.0 px, both, or neither.
#[derive(Clone, Copy)]
struct FocusFile {
    region: bool,
    record: bool,
}

const BOTH: FocusFile = FocusFile {
    region: true,
    record: true,
};

fn write_focus(root: &Path, file: FocusFile) {
    let mut focus = json!({
        "format": "imaging-focus/1",
        "camera": {"model": "simulated imaging camera", "serial": "SIM-0001",
            "width": 1236, "height": 822, "pixel_um": 19.12}
    });
    if file.region {
        focus["region"] = json!({"col": 1, "row": 1, "x": 412, "y": 274,
            "width": 412, "height": 274, "source": "found", "at": support::START});
    }
    if file.record {
        focus["record"] =
            json!({"tonight": {"px": 3.0, "at": support::START, "since": support::START}});
    }
    fs::create_dir_all(root).unwrap();
    fs::write(root.join("focus.json"), focus.to_string()).unwrap();
}

/// A console over the simulated telescope with the scripted solver, its imaging
/// camera set to `camera_ms`. With `run`, an imaging run whose motion, solving
/// and stacking are scripted, and whose camera and focus are the console's.
async fn rig(root: &Path, camera_ms: f64, file: FocusFile, sky: Sky, run: bool) -> Rig {
    write_focus(root, file);
    let sim = Simulator::new(
        support::DB.clone(),
        Site::default(),
        VirtualClock::new(support::START),
    );
    sim.push_to(40.0, 0.0);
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
    let session = if run {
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
    if run {
        session
            .edit(
                serde_json::from_value(json!({"site": {"lat_deg": 40, "lon_deg": -75}})).unwrap(),
                support::START,
            )
            .unwrap();
    }
    let solver = Arc::new(Scripted {
        sky,
        calls: Mutex::new(Vec::new()),
    });
    let mut state = AppState::shared(support::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(support::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_imaging(root)
        .with_imaging_solver(solver.clone());
    if run {
        let mut steps = Script::new().steps();
        steps.camera = console::camera(&state);
        steps.focus = console::focus(&state);
        state = state.with_imaging_run_steps(steps);
    }
    let rig = Rig {
        app: finder::router(state),
        solver,
    };
    wait_until(&rig.app, |v| v["state"] == "ready").await;
    ok(
        &rig.app,
        "PUT",
        "/api/imaging/settings",
        json!({"exposure_ms": camera_ms}),
    )
    .await;
    rig
}

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, value) = support::request(app, method, path, body).await;
    assert_eq!(status, StatusCode::OK, "{path}: {value}");
    value
}

/// Read `GET /api/imaging` every 100 ms of paused time, for at most 300 s.
async fn wait_until(app: &Router, check: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..3000 {
        let view = ok(app, "GET", IMAGING, Value::Null).await;
        if check(&view) {
            return view;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    let view = ok(app, "GET", IMAGING, Value::Null).await;
    panic!("imaging never reached the awaited state: {view}");
}

/// Start a check, or whatever `body` asks, and answer the view it ended in.
async fn check(app: &Router, body: Value) -> Value {
    ok(app, "POST", FOCUS, body).await;
    wait_until(app, |v| v["focus"]["aid"]["state"] == "ended").await
}

/// A check with no `exposure_ms` on a rig of its own: the view it ended in,
/// the camera's own exposure being in force again.
async fn checked(root: &Path, camera_ms: f64, file: FocusFile, sky: Sky) -> (Rig, Value) {
    let rig = rig(root, camera_ms, file, sky, false).await;
    let view = check(&rig.app, json!({"check": true})).await;
    assert_eq!(view["settings"]["exposure_ms"], camera_ms, "{view}");
    (rig, view)
}

fn assert_end(view: &Value, verdict: &str, readings: u64, exposure_ms: f64) {
    let aid = &view["focus"]["aid"];
    assert_eq!(aid["ended_reason"], "done", "{aid}");
    assert_eq!(aid["verdict"], verdict, "{aid}");
    assert_eq!(aid["readings"], readings, "{aid}");
    assert_eq!(aid["exposure_ms"], exposure_ms, "{aid}");
}

fn at(exposure_ms: f64, whole: bool) -> Call {
    Call { exposure_ms, whole }
}

/// US1-S2: a focus out at 1 s stops the run, whatever the camera's 10 s.
#[tokio::test(start_paused = true)]
async fn a_run_stops_for_a_focus_out_at_one_second_and_takes_no_longer_frame() {
    let scratch = Scratch::new("focus-one-second-run-out");
    let rig = rig(&scratch.0, 10_000.0, BOTH, Sky::everywhere((4.2, 12)), true).await;
    ok(&rig.app, "POST", "/api/imaging/run", json!({})).await;
    let view = wait_until(&rig.app, |v| v["run"]["state"] == "focus_pause").await;
    assert_eq!(view["run"]["focus"]["verdict"], "clearly_out", "{view}");
    rig.assert_all_at(1000.0);
    ok(&rig.app, "DELETE", "/api/imaging/run", Value::Null).await;
}

/// US1-S3: a sparse region goes to the whole sensor at 1 s, whose stars may be
/// 10% wider than the region's, and whose readings start afresh.
#[tokio::test(start_paused = true)]
async fn a_sparse_region_is_judged_on_the_whole_sensor_with_its_allowance() {
    let scratch = Scratch::new("focus-one-second-whole");
    let soft = |px| (vec![FEW], px);
    // The last case's region is read twice before it shows too few stars.
    let cases = [
        (soft(3.5), "good"),
        (soft(4.2), "slightly_soft"),
        (soft(4.4), "clearly_out"),
        ((vec![(3.0, 12), (3.0, 12), FEW], 4.4), "clearly_out"),
    ];
    for (n, ((region, px), verdict)) in cases.into_iter().enumerate() {
        let sky = Sky {
            region,
            whole: vec![(px, 12)],
            longer: vec![(px, 12)],
        };
        let (rig, view) = checked(&scratch.0.join(n.to_string()), 10_000.0, BOTH, sky).await;
        assert_end(&view, verdict, 3, 1000.0);
        let aid = &view["focus"]["aid"];
        assert_eq!(aid["whole_sensor"], true, "{aid}");
        assert_eq!(aid["reference"]["value"], 3.0, "{aid}");
        assert_eq!(aid["median"]["value"], px, "{aid}");
        rig.assert_all_at(1000.0);
    }
}

/// US1-S4: only a whole sensor that is sparse at 1 s is read at the camera's
/// exposure, at most 10 s; a wide star there only warns, and too few stars end
/// as before.
#[tokio::test(start_paused = true)]
async fn longer_frames_follow_a_sparse_whole_sensor_and_never_read_clearly_out() {
    let scratch = Scratch::new("focus-one-second-longer");
    let folder = |name: &str| scratch.0.join(name);
    let no_record = FocusFile {
        region: true,
        record: false,
    };

    for (px, verdict, readings) in [
        (3.5, "good", 3),
        (6.0, "slightly_soft", 3),
        (25.0, "slightly_soft", 1),
    ] {
        let sky = Sky::sparse(vec![(px, 12)]);
        let (rig, view) = checked(&folder(&format!("{px}")), 5000.0, BOTH, sky).await;
        assert_end(&view, verdict, readings, 5000.0);
        assert_eq!(view["focus"]["aid"]["whole_sensor"], true, "{view}");
        // The sparse region and the sparse whole sensor are one frame each.
        let mut expected = vec![at(1000.0, false), at(1000.0, true)];
        expected.extend(vec![at(5000.0, true); readings as usize]);
        assert_eq!(rig.calls(), expected);
    }

    let sky = Sky::sparse(vec![(3.5, 12)]);
    let (rig, view) = checked(&folder("30s"), 30_000.0, BOTH, sky).await;
    assert_end(&view, "good", 3, 10_000.0);
    assert_eq!(rig.calls()[2..], vec![at(10_000.0, true); 3]);

    let sky = Sky::sparse(vec![FEW]);
    let (_, view) = checked(&folder("sparse"), 5000.0, BOTH, sky).await;
    assert_end(&view, "unmeasurable", 1, 5000.0);

    for px in [6.0, 25.0] {
        let sky = Sky::sparse(vec![(px, 12)]);
        let root = folder(&format!("no-record-{px}"));
        let (_, view) = checked(&root, 5000.0, no_record, sky).await;
        let readings = if px > 20.0 { 1 } else { 3 };
        assert_end(&view, "no_record", readings, 5000.0);
    }

    // With no longer frame to take, too few stars stop the photograph.
    let (rig, view) = checked(&folder("1s"), 1000.0, BOTH, Sky::everywhere(FEW)).await;
    assert_end(&view, "unmeasurable", 1, 1000.0);
    rig.assert_all_at(1000.0);
}

/// US1-S5: a soft reading in longer frames lets the run go on.
#[tokio::test(start_paused = true)]
async fn a_run_goes_on_after_a_soft_reading_in_longer_frames() {
    let scratch = Scratch::new("focus-one-second-run-on");
    let sky = Sky::sparse(vec![(6.0, 12)]);
    let rig = rig(&scratch.0, 5000.0, BOTH, sky, true).await;
    ok(&rig.app, "POST", "/api/imaging/run", json!({})).await;
    // A pause lasts 900 s unanswered, far beyond this wait, so none is missed.
    let view = wait_until(&rig.app, |v| {
        assert_ne!(v["run"]["state"], "focus_pause", "{v}");
        v["run"]["state"] == "stacking"
    })
    .await;
    assert_eq!(view["run"]["focus"]["verdict"], "slightly_soft", "{view}");
    assert_eq!(view["focus"]["aid"]["exposure_ms"], 5000.0, "{view}");
    ok(&rig.app, "DELETE", "/api/imaging/run", Value::Null).await;
}

/// US1-S6: the search's own whole frame goes on to longer frames when it is
/// sparse, and ends the check as before when it is far out.
#[tokio::test(start_paused = true)]
async fn a_search_with_no_tile_goes_on_to_longer_frames_but_not_from_far_out() {
    let scratch = Scratch::new("focus-one-second-search");
    let no_region = FocusFile {
        region: false,
        record: true,
    };

    let sky = Sky::sparse(vec![(3.5, 12)]);
    let (rig, view) = checked(&scratch.0.join("sparse"), 5000.0, no_region, sky).await;
    assert_end(&view, "good", 3, 5000.0);
    let mut expected = vec![at(1000.0, false); 9];
    expected.push(at(1000.0, true));
    expected.extend([at(5000.0, true); 3]);
    assert_eq!(rig.calls(), expected);

    let sky = Sky {
        region: vec![FEW],
        whole: vec![(25.0, 9)],
        longer: vec![(3.5, 12)],
    };
    let (rig, view) = checked(&scratch.0.join("far"), 5000.0, no_region, sky).await;
    assert_eq!(view["focus"]["aid"]["ended_reason"], "no_region", "{view}");
    rig.assert_all_at(1000.0);
}

/// US1-S7: a check that names its exposure takes no other, and over 1 s it
/// never reads `clearly_out`.
#[tokio::test(start_paused = true)]
async fn a_named_exposure_is_the_only_one_and_over_a_second_it_never_stops() {
    let scratch = Scratch::new("focus-one-second-named");
    for (size, verdict, readings) in [((4.2, 12), "slightly_soft", 3), (FEW, "unmeasurable", 1)] {
        let root = scratch.0.join(verdict);
        let rig = rig(&root, 10_000.0, BOTH, Sky::everywhere(size), false).await;
        let view = check(&rig.app, json!({"check": true, "exposure_ms": 5000})).await;
        assert_end(&view, verdict, readings, 5000.0);
        rig.assert_all_at(5000.0);
    }
}

/// US1-S8: nine frames that never settle are judged by their middle size: of
/// nine taken in turn, five are of the first.
#[tokio::test(start_paused = true)]
async fn nine_unsettled_frames_are_judged_by_their_middle_size() {
    let scratch = Scratch::new("focus-one-second-nine");
    let region = |a, b| Sky {
        region: vec![(a, 12), (b, 12)],
        whole: vec![FEW],
        longer: vec![FEW],
    };
    let cases = [
        (region(3.0, 4.0), "good", 3.0, 1000.0),
        (region(4.5, 6.0), "clearly_out", 4.5, 1000.0),
        (
            Sky::sparse(vec![(4.5, 12), (6.0, 12)]),
            "slightly_soft",
            4.5,
            5000.0,
        ),
    ];
    for (sky, verdict, px, exposure_ms) in cases {
        let (_, view) = checked(&scratch.0.join(verdict), 5000.0, BOTH, sky).await;
        assert_end(&view, verdict, 9, exposure_ms);
        let aid = &view["focus"]["aid"];
        assert_eq!(aid["median"], json!({"value": px, "readings": 9}), "{aid}");
        assert_eq!(aid["reference"]["value"], 3.0, "{aid}");
    }
}

/// The `imaging_focus` step of `GET /api/setup`, which also takes the evidence
/// of the latest check, and the time `session.json` keeps for the step.
async fn step(app: &Router, folder: &Path) -> (String, Value) {
    let body = ok(app, "GET", "/api/setup", Value::Null).await;
    let state = body["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == "imaging_focus")
        .unwrap()["state"]
        .as_str()
        .unwrap()
        .to_string();
    let saved: Value =
        serde_json::from_slice(&fs::read(folder.join("session.json")).unwrap()).unwrap();
    (state, saved["setup"]["times"]["imaging_focus"].clone())
}

/// US1-S9: a check of longer frames neither closes nor reopens the setup step.
/// Oracle: the simulator's focuser, 3 from best focus.
#[tokio::test(start_paused = true)]
async fn a_longer_check_changes_nothing_in_the_setup_checklist() {
    let scratch = Scratch::new("focus-one-second-setup");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", "/api/setup/kind", json!({"kind": "imaging"})).await;
    until(&app, "/api/session", |v| {
        v["model"]["syncs"].as_u64().unwrap_or(0) >= 1
    })
    .await;
    until(&app, IMAGING, |v| v["state"] == "ready").await;
    ok(&app, "POST", "/api/track", json!({"on": true})).await;
    until(&app, "/api/session", |v| v["track"]["state"] == "tracking").await;
    ok(&app, "POST", FOCUS, json!({"find": true})).await;
    until(&app, IMAGING, |v| v["focus"]["aid"]["verdict"] == "good").await;
    let (state, good_at) = step(&app, &scratch.0).await;
    assert_eq!(state, "done");
    assert!(good_at.is_number(), "{good_at}");
    ok(&app, "DELETE", FOCUS, Value::Null).await;
    ok(&app, "POST", "/api/sim/focus", json!({"focus_error": 3})).await;

    let longer = json!({"check": true, "exposure_ms": 2000});
    let view = check(&app, longer.clone()).await;
    assert_eq!(view["focus"]["aid"]["verdict"], "slightly_soft", "{view}");
    assert_eq!(view["focus"]["aid"]["exposure_ms"], 2000.0, "{view}");
    assert_eq!(step(&app, &scratch.0).await, ("done".into(), good_at));

    let view = check(&app, json!({"check": true})).await;
    assert_eq!(view["focus"]["aid"]["verdict"], "clearly_out", "{view}");
    assert_eq!(step(&app, &scratch.0).await.0, "not_done");

    let view = check(&app, longer).await;
    assert_eq!(view["focus"]["aid"]["verdict"], "slightly_soft", "{view}");
    assert_eq!(step(&app, &scratch.0).await.0, "not_done");
}
