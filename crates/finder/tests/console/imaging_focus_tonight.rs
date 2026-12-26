//! 075 US2 and 102 US1: a focus check takes its frames at 1 s whatever the
//! imaging camera's exposure, and judges against tonight's part of the focus
//! record whenever tonight has one. Oracles: the settings the test sets and
//! the stated 1000 ms, the simulator's own focus size for the run's verdict, a
//! hand-written focus.json read back through `Kept`, and the README's and
//! GLOSSARY's words.

use std::{fs, path::Path, sync::Arc, time::Duration};

use axum::{http::StatusCode, Router};
use finder::{
    imaging::{
        focus::{Kept, Of},
        relation::CameraId,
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
use simulator::{SimNode, Simulator, Site, VirtualClock};

use crate::support::{live as support, Scratch};

const FOCUS: &str = "/api/imaging/focus";

/// Every measure answers 3.2 px of 12 stars: a search keeps a region and a
/// check settles at its first three readings, whatever the exposure.
struct Scripted;

impl ImagingSolver for Scripted {
    fn name(&self) -> &'static str {
        "scripted"
    }

    fn solve(&self, _frame: SolveFrame, _hint: SolveHint) -> SolveFuture<'_> {
        Box::pin(async {
            Err(finder::imaging::solver::SolveError::Failed(
                "the scripted solver does not solve".to_string(),
            ))
        })
    }

    fn measure(&self, _frame: SolveFrame, _region: Option<Region>) -> MeasureFuture<'_> {
        Box::pin(async {
            Ok(StarMeasure {
                half_flux_px: 3.2,
                stars: 12,
            })
        })
    }
}

struct Rig {
    app: Router,
}

/// The focus rig: the simulator's database at 40° N 75° W on the virtual clock
/// from Unix 1768528800, a SimNode over it and a console with imaging, the
/// scripted solver and a focal length of 1800 mm. No mount is connected.
fn focus_rig(root: &Path) -> Rig {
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
            let service = node.service();
            tokio::spawn(async move {
                memory::serve_routes_on(server, service.routes())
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
                "node": {"address": "127.0.0.1:1", "token": "test-token"},
                "site": {"lat_deg": 40, "lon_deg": -75}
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
        .with_imaging_solver(Arc::new(Scripted))
        .with_focal_length_mm(1800.0);
    Rig {
        app: finder::router(state),
    }
}

/// The run rig, built as `imaging_focus_star_run.rs` builds it: the star
/// camera, a persisted session, a known scale and 2% measurement noise (seed
/// 7); motion, solving and stacking are scripted.
fn run_rig(root: &Path) -> Rig {
    let sim = Simulator::new(
        support::DB.clone(),
        Site::default(),
        VirtualClock::new(support::START),
    );
    sim.push_to(40.0, 0.0);
    sim.set_focus_error(0.0);
    let node = Arc::new(
        SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500)),
    );
    let transport = Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            let service = node.service();
            tokio::spawn(async move {
                memory::serve_routes_on(server, service.routes())
                    .await
                    .unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    let session = Session::with_state_file(root.join("session.json")).unwrap();
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address": "127.0.0.1:1", "token": "test-token"}
            }))
            .unwrap(),
            support::START,
        )
        .unwrap();
    session
        .edit(
            serde_json::from_value(json!({"site": {"lat_deg": 40, "lon_deg": -75}})).unwrap(),
            support::START,
        )
        .unwrap();
    let state = AppState::shared(support::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(support::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_imaging(root)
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
    }
}

fn camera() -> CameraId {
    CameraId {
        model: "simulated imaging camera".to_string(),
        serial: Some("SIM-0001".to_string()),
        width: 1236,
        height: 822,
        pixel_um: 19.12,
    }
}

/// Write a hand-made `focus.json` for the simulated imaging camera, with the
/// record given and no region.
fn write_focus(path: &Path, record: &str) {
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(
        path,
        format!(
            "{{\"format\":\"imaging-focus/1\",\
             \"camera\":{{\"model\":\"simulated imaging camera\",\"serial\":\"SIM-0001\",\
             \"width\":1236,\"height\":822,\"pixel_um\":19.12}},\
             \"record\":{record}}}"
        ),
    )
    .unwrap();
}

async fn get(app: &Router) -> (StatusCode, Value) {
    support::request(app, "GET", "/api/imaging", json!(null)).await
}

async fn post_focus(app: &Router, body: Value) -> (StatusCode, Value) {
    support::request(app, "POST", FOCUS, body).await
}

/// Set the imaging camera's exposure and answer the settings in force.
async fn set_exposure(app: &Router, exposure_ms: f64) -> Value {
    let (status, view) = support::request(
        app,
        "PUT",
        "/api/imaging/settings",
        json!({"exposure_ms": exposure_ms}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{view}");
    assert_eq!(
        view["settings"]["exposure_ms"],
        json!(exposure_ms),
        "{view}"
    );
    view
}

/// Read `GET /api/imaging` every 100 ms until `check` holds, for at most 300 s,
/// and answer the view in which it first held.
async fn wait_until(app: &Router, check: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..3000 {
        let (_, view) = get(app).await;
        if check(&view) {
            return view;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    let (_, view) = get(app).await;
    panic!("imaging never reached the awaited state: {view}");
}

async fn wait_ready(app: &Router) -> Value {
    wait_until(app, |view| view["state"] == "ready").await
}

/// 102 US1-S1: a check takes 1000 ms whatever the camera's exposure; one with
/// `exposure_ms` takes that; the focus aid keeps its own 1000 ms (oracle: the
/// settings the test sets and the spec's 1000 ms, compared exactly).
#[tokio::test(start_paused = true)]
async fn a_check_reads_at_one_second() {
    let scratch = Scratch::new("imaging-focus-check-exposure");
    let rig = focus_rig(&scratch.0.join("imaging"));
    wait_ready(&rig.app).await;

    for (set, expected) in [(5000.0, 1000.0), (30000.0, 1000.0), (200.0, 1000.0)] {
        set_exposure(&rig.app, set).await;
        let (status, view) = post_focus(&rig.app, json!({"check": true})).await;
        assert_eq!(status, StatusCode::OK, "{view}");
        let view = wait_until(&rig.app, |view| view["focus"]["aid"]["state"] == "ended").await;
        assert_eq!(view["focus"]["aid"]["check"], json!(true), "{view}");
        assert_eq!(
            view["focus"]["aid"]["exposure_ms"],
            json!(expected),
            "{view}"
        );
        assert_eq!(view["settings"]["exposure_ms"], json!(set), "{view}");
    }

    // At 5000 ms, a check that names 2000 ms takes that, and the camera's
    // 5000 ms comes back after it.
    set_exposure(&rig.app, 5000.0).await;
    let (status, view) = post_focus(&rig.app, json!({"check": true, "exposure_ms": 2000.0})).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    let view = wait_until(&rig.app, |view| view["focus"]["aid"]["state"] == "ended").await;
    assert_eq!(view["focus"]["aid"]["exposure_ms"], json!(2000.0), "{view}");
    assert_eq!(view["settings"]["exposure_ms"], json!(5000.0), "{view}");

    // A plain aid keeps 1000 ms and leaves the camera's 5000 ms in force.
    let (status, view) = post_focus(&rig.app, json!({})).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    wait_until(&rig.app, |view| {
        view["focus"]["aid"]["readings"]
            .as_u64()
            .is_some_and(|n| n >= 1)
    })
    .await;
    let (status, stopped) = support::request(&rig.app, "DELETE", FOCUS, json!(null)).await;
    assert_eq!(status, StatusCode::OK, "{stopped}");
    assert_eq!(
        stopped["focus"]["aid"]["exposure_ms"],
        json!(1000.0),
        "{stopped}"
    );
    assert_eq!(
        stopped["settings"]["exposure_ms"],
        json!(5000.0),
        "{stopped}"
    );
}

/// 102 US1-S1: the run's check is a check with no `exposure_ms`, so with the
/// imaging camera at 5000 ms it takes 1000 ms, and tonight's part judges it
/// good (oracle: the
/// simulator's own H(0) = 2 sqrt(2 ln 2) × 1.2 sensor pixels; the 2% seeded
/// noise stays well inside `good`'s 10%; the settings are exact).
#[tokio::test(start_paused = true)]
async fn an_imaging_run_checks_at_one_second() {
    let scratch = Scratch::new("imaging-focus-tonight-run");
    let root = scratch.0.clone();
    let px = 2.0 * (2.0 * 2.0_f64.ln()).sqrt() * 1.2;
    write_focus(
        &root.join("focus.json"),
        &format!(
            "{{\"tonight\":{{\"px\":{px},\"at\":{0},\"since\":{0}}}}}",
            support::START
        ),
    );
    let rig = run_rig(&root);
    wait_ready(&rig.app).await;
    set_exposure(&rig.app, 5000.0).await;

    let (status, view) = support::request(&rig.app, "POST", "/api/imaging/run", json!({})).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    let view = wait_until(&rig.app, |view| view["run"]["state"] == "stacking").await;
    assert_eq!(view["focus"]["aid"]["check"], json!(true), "{view}");
    assert_eq!(view["focus"]["aid"]["exposure_ms"], json!(1000.0), "{view}");
    assert_eq!(view["run"]["focus"]["verdict"], json!("good"), "{view}");

    let (status, _) = support::request(&rig.app, "DELETE", "/api/imaging/run", json!(null)).await;
    assert_eq!(status, StatusCode::OK);
}

/// US2-S3: `Kept::reference` answers tonight's part whenever tonight has one,
/// whether or not it is marked passed, and the earlier part only without
/// tonight's (oracle: the hand-written files, compared exactly).
#[test]
fn the_reference_is_tonights_part_whenever_tonight_has_one() {
    let scratch = Scratch::new("imaging-focus-tonight-reference");
    let path = scratch.0.join("focus.json");
    let now = support::START;
    let earlier_at = now - 86_400.0;
    let cases = [
        (
            "tonight not passed",
            format!(
                "{{\"tonight\":{{\"px\":3.2,\"at\":{now},\"since\":{now}}},\
                 \"earlier\":{{\"px\":2.4,\"at\":{earlier_at}}}}}"
            ),
            Some((3.2, Of::Tonight)),
        ),
        (
            "tonight passed",
            format!(
                "{{\"tonight\":{{\"px\":3.2,\"at\":{now},\"since\":{now},\"passed\":true}},\
                 \"earlier\":{{\"px\":2.4,\"at\":{earlier_at}}}}}"
            ),
            Some((3.2, Of::Tonight)),
        ),
        (
            "earlier alone",
            format!("{{\"earlier\":{{\"px\":2.4,\"at\":{earlier_at}}}}}"),
            Some((2.4, Of::Earlier)),
        ),
    ];
    for (name, record, expected) in cases {
        write_focus(&path, &record);
        let mut kept = Kept::new(path.clone());
        kept.describe(camera());
        assert_eq!(kept.reference(now, None), expected, "{name}");
    }
}

fn words(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// The text from `heading` to the next heading of the same level, with line
/// breaks read as spaces.
fn section(text: &str, heading: &str, next: &str) -> String {
    let (_, body) = text
        .split_once(heading)
        .unwrap_or_else(|| panic!("missing {heading:?}"));
    let (body, _) = body
        .split_once(next)
        .unwrap_or_else(|| panic!("no {next:?} after {heading:?}"));
    words(body)
}

/// 075 US2-S4 and 102 US1-S10: the README's `## Focus` says the check's
/// exposures and tonight's reference, and the glossary's **Focus check** and
/// **Focus record** theirs, in the stories' words (oracle: those words, exact
/// once line breaks are read as spaces).
#[test]
fn the_readme_and_glossary_say_the_checks_exposure_and_tonights_reference() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let readme = fs::read_to_string(root.join("README.md")).unwrap();
    let focus = section(&readme, "\n## Focus\n", "\n## ");
    for words in [
        "A focus check without `exposure_ms` takes its frames at 1 s, as the focus aid does",
        "Only when the whole sensor shows too few stars at 1 s does it take frames at the imaging \
         camera's exposure, at most 10 s",
        "can warn but never reads `clearly_out`",
        "The whole sensor's stars may be 10% wider than the region's before they are judged",
        "after nine imaging frames with the verdict of the middle one of their sizes",
        "Tonight's part judges every reading whenever tonight has one",
    ] {
        assert!(focus.contains(words), "## Focus lacks {words:?}");
    }
    for words in [
        "held between 1 s and 10 s",
        "so it sees the stars the subs see",
    ] {
        assert!(!focus.contains(words), "## Focus still says {words:?}");
    }

    let glossary = fs::read_to_string(root.join("../../GLOSSARY.md")).unwrap();
    let entry = |name: &str| {
        let (_, after) = glossary
            .split_once(&format!("**{name}**:"))
            .unwrap_or_else(|| panic!("the {name} entry"));
        words(after.split("\n\n**").next().unwrap())
    };
    assert!(
        entry("Focus check").contains("1 s each, as the focus aid's are"),
        "{}",
        entry("Focus check")
    );
    let entry = entry("Focus record");
    for words in [
        "judged against tonight's part whenever tonight has one",
        "a pass through focus on the focus aid or the focus star",
    ] {
        assert!(entry.contains(words), "Focus record lacks {words:?}");
    }
}
