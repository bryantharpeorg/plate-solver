//! 075 US1: exact regions, saved bytes and setup words are the oracles.
//! The scripted solver ties all nine tiles at 3 px over 12 stars; the setup
//! rig uses the simulator's focus error. Time comes from paused Tokio time.

use crate::{
    finder_focus_hold::until,
    setup_kind::{seed, sim_console},
    support::{live, Scratch},
};
use axum::Router;
use finder::{
    imaging::solver::{
        ImagingSolver, MeasureFuture, Region, SolveError, SolveFrame, SolveFuture, SolveHint,
        StarMeasure,
    },
    link::Transport,
    samples::Samples,
    session::Session,
    AppState,
};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{SimNode, Simulator, Site, VirtualClock};
use std::{fs, path::Path, path::PathBuf, sync::Arc, sync::Mutex, time::Duration};

const IMAGING: &str = "/api/imaging";
const FOCUS: &str = "/api/imaging/focus";
const REASON: &str = "Focus judged clearly_out tonight";
const WHOLE: Region = Region {
    x: 0,
    y: 0,
    width: 1236,
    height: 822,
};

#[derive(Clone, Debug)]
struct Call {
    path: PathBuf,
    roi: Region,
    region: Option<Region>,
}

#[derive(Default)]
struct Scripted(Mutex<Vec<Call>>);

impl Scripted {
    fn calls(&self) -> Vec<Call> {
        self.0.lock().unwrap().clone()
    }
}

impl ImagingSolver for Scripted {
    fn name(&self) -> &'static str {
        "scripted"
    }

    fn solve(&self, _frame: SolveFrame, _hint: SolveHint) -> SolveFuture<'_> {
        Box::pin(async { Err(SolveError::Failed("not used".into())) })
    }

    fn measure(&self, frame: SolveFrame, region: Option<Region>) -> MeasureFuture<'_> {
        self.0.lock().unwrap().push(Call {
            path: frame.path,
            roi: frame.roi,
            region,
        });
        Box::pin(async {
            Ok(StarMeasure {
                half_flux_px: 3.0,
                stars: 12,
            })
        })
    }
}

// The same imaging camera, transport, clock and focal length as the focus aid rig.
fn focus_rig(root: &Path) -> (Router, Arc<Scripted>) {
    let sim = Simulator::new(
        live::DB.clone(),
        Site::default(),
        VirtualClock::new(live::START),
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
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address":"scope.local:1", "token":"test-token"},
                "site": {"lat_deg":40, "lon_deg":-75}
            }))
            .unwrap(),
            live::START,
        )
        .unwrap();
    let solver = Arc::new(Scripted::default());
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_imaging(root)
        .with_imaging_solver(solver.clone())
        .with_focal_length_mm(1800.0);
    (finder::router(state), solver)
}

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, value) = live::request(app, method, path, body).await;
    assert_eq!(status, 200, "{path}: {value}");
    value
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}
async fn start(app: &Router, body: Value) {
    ok(app, "POST", FOCUS, body).await;
}
async fn stop(app: &Router) -> Value {
    ok(app, "DELETE", FOCUS, Value::Null).await
}
async fn readings(app: &Router) -> Value {
    until(app, IMAGING, |v| {
        v["focus"]["aid"]["readings"]
            .as_u64()
            .is_some_and(|n| n >= 3)
    })
    .await
}
fn tile(col: u32, row: u32) -> Region {
    Region {
        x: col * 412,
        y: row * 274,
        width: 412,
        height: 274,
    }
}
fn assert_found(view: &Value) {
    let region = &view["focus"]["region"];
    assert_eq!(region["col"], 0, "{view}");
    assert_eq!(region["row"], 0, "{view}");
    assert_eq!(region["source"], "found", "{view}");
}
fn assert_calls(calls: &[Call], roi: Region) {
    assert!(!calls.is_empty(), "the run must measure frames");
    for call in calls {
        assert_eq!(call.roi, roi, "{call:?}");
        assert_eq!(call.region, None, "{call:?}");
    }
}
async fn found(app: &Router) {
    until(app, IMAGING, |v| v["state"] == "ready").await;
    start(app, json!({"find":true})).await;
    until(app, IMAGING, |v| {
        v["focus"]["record"]["tonight"].is_object()
    })
    .await;
    let ended = stop(app).await;
    assert_found(&ended);
    assert!(
        ended["focus"]["record"]["tonight"]["value"].is_number(),
        "{ended}"
    );
}
async fn tile_run(app: &Router, solver: &Scripted) -> (usize, Value) {
    let before = solver.calls().len();
    start(app, json!({"tile":{"col":2,"row":2}})).await;
    let running = readings(app).await;
    let ended = stop(app).await;
    assert_calls(&solver.calls()[before..], tile(2, 2));
    (before, json!({"running":running,"ended":ended}))
}

/// US1-S1: a one-off tile reads only its rectangle, carries its tile while
/// running and ended, and preserves the found region and focus.json exactly.
#[tokio::test(start_paused = true)]
async fn a_tile_changes_nothing_kept() {
    let scratch = Scratch::new("focus-tile-once-kept");
    let root = scratch.0.join("imaging");
    let (app, solver) = focus_rig(&root);
    found(&app).await;
    let bytes = fs::read(root.join("focus.json")).unwrap();
    let (_, views) = tile_run(&app, &solver).await;
    for view in [&views["running"], &views["ended"]] {
        assert_eq!(
            view["focus"]["aid"]["tile"],
            json!({"col":2,"row":2}),
            "{view}"
        );
        assert_found(view);
    }
    assert_eq!(fs::read(root.join("focus.json")).unwrap(), bytes);
}

/// US1-S2: after the tile, a check reads the kept found region and has no tile.
#[tokio::test(start_paused = true)]
async fn the_next_check_reads_the_kept_region() {
    let scratch = Scratch::new("focus-tile-once-check");
    let (app, solver) = focus_rig(&scratch.0.join("imaging"));
    found(&app).await;
    tile_run(&app, &solver).await;
    let before = solver.calls().len();
    start(&app, json!({"check":true})).await;
    let ended = until(&app, IMAGING, |v| v["focus"]["aid"]["state"] == "ended").await;
    assert_calls(&solver.calls()[before..], tile(0, 0));
    assert_eq!(ended["focus"]["aid"]["ended_reason"], "done", "{ended}");
    assert!(ended["focus"]["aid"].get("tile").is_none(), "{ended}");
}

fn step(view: &Value) -> &Value {
    view["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|s| s["id"] == "imaging_focus")
        .unwrap()
}
async fn setup_done(folder: &Path) -> Router {
    seed(folder, true);
    let app = sim_console(folder).await;
    ok(&app, "PUT", "/api/setup/kind", json!({"kind":"imaging"})).await;
    until(&app, "/api/session", |v| {
        v["model"]["syncs"].as_u64().unwrap_or(0) >= 1
    })
    .await;
    until(&app, IMAGING, |v| v["state"] == "ready").await;
    ok(&app, "POST", "/api/track", json!({"on":true})).await;
    until(&app, "/api/session", |v| v["track"]["state"] == "tracking").await;
    start(&app, json!({"find":true})).await;
    until(&app, IMAGING, |v| v["focus"]["aid"]["verdict"] == "good").await;
    let setup = get(&app, "/api/setup").await;
    assert_eq!(step(&setup)["state"], "done", "{setup}");
    assert_eq!(step(&setup)["reason"], Value::Null);
    stop(&app).await;
    app
}
async fn focus_error(app: &Router, error: f64) {
    ok(app, "POST", "/api/sim/focus", json!({"focus_error":error})).await;
}
async fn judged_tile(app: &Router, verdict: &str) {
    start(app, json!({"tile":{"col":1,"row":1}})).await;
    until(app, IMAGING, |v| v["focus"]["aid"]["verdict"] == verdict).await;
    // Poll setup during the run as well, so a transient verdict cannot leave evidence.
    get(app, "/api/setup").await;
    stop(app).await;
}
fn assert_done(setup: &Value) {
    assert_eq!(step(setup)["state"], "done", "{setup}");
    assert_eq!(step(setup)["reason"], Value::Null, "{setup}");
}

/// US1-S3: a clearly_out tile neither re-opens the done step nor writes a redo.
#[tokio::test(start_paused = true)]
async fn a_bad_tile_does_not_reopen_setup() {
    let scratch = Scratch::new("focus-tile-once-setup-done");
    let app = setup_done(&scratch.0).await;
    focus_error(&app, 3.0).await;
    judged_tile(&app, "clearly_out").await;
    assert_done(&get(&app, "/api/setup").await);
    let saved: Value =
        serde_json::from_slice(&fs::read(scratch.0.join("session.json")).unwrap()).unwrap();
    assert!(
        saved["setup"]["redos"].get("imaging_focus").is_none(),
        "{saved}"
    );
}

/// US1-S4: a good tile neither closes a check's redo nor changes the record.
#[tokio::test(start_paused = true)]
async fn a_good_tile_does_not_close_setup() {
    let scratch = Scratch::new("focus-tile-once-setup-redo");
    let app = setup_done(&scratch.0).await;
    focus_error(&app, 3.0).await;
    judged_tile(&app, "clearly_out").await;
    start(&app, json!({"check":true})).await;
    let bad = until(&app, IMAGING, |v| v["focus"]["aid"]["state"] == "ended").await;
    assert_eq!(bad["focus"]["aid"]["verdict"], "clearly_out", "{bad}");
    let reopened = get(&app, "/api/setup").await;
    assert_eq!(step(&reopened)["state"], "not_done", "{reopened}");
    assert_eq!(step(&reopened)["reason"], REASON, "{reopened}");
    let record = get(&app, IMAGING).await["focus"]["record"].clone();
    focus_error(&app, 0.0).await;
    judged_tile(&app, "good").await;
    let after = get(&app, "/api/setup").await;
    assert_eq!(step(&after)["state"], "not_done", "{after}");
    assert_eq!(step(&after)["reason"], REASON, "{after}");
    assert_eq!(get(&app, IMAGING).await["focus"]["record"], record);
}

/// US1-S5: an older fixed region is no region; a check searches one whole
/// frame's nine tiles and keeps the first of the scripted solver's ties.
#[tokio::test(start_paused = true)]
async fn a_stored_fixed_region_is_ignored() {
    let scratch = Scratch::new("focus-tile-once-legacy");
    let root = scratch.0.join("imaging");
    fs::create_dir_all(&root).unwrap();
    fs::write(root.join("focus.json"), json!({
        "format":"imaging-focus/1",
        "camera":{"model":"simulated imaging camera","serial":"SIM-0001","width":1236,"height":822,"pixel_um":19.12},
        "region":{"col":2,"row":2,"x":824,"y":548,"width":412,"height":274,"source":"fixed","at":1768528000.0}
    }).to_string()).unwrap();
    let (app, solver) = focus_rig(&root);
    let ready = until(&app, IMAGING, |v| v["state"] == "ready").await;
    assert!(ready["focus"].get("region").is_none(), "{ready}");
    start(&app, json!({"check":true})).await;
    let ended = until(&app, IMAGING, |v| v["focus"]["aid"]["state"] == "ended").await;
    let calls = solver.calls();
    assert!(calls.len() >= 9, "{calls:?}");
    for (n, call) in calls[..9].iter().enumerate() {
        assert_eq!(call.roi, WHOLE, "{call:?}");
        assert_eq!(call.path, calls[0].path, "one search frame");
        assert_eq!(call.region, Some(tile(n as u32 % 3, n as u32 / 3)));
    }
    assert_found(&ended);
}

/// US1-S6: the literal documentation contract, with whitespace normalised only.
#[test]
fn the_docs_describe_a_tile_read_once() {
    let readme = include_str!("../../README.md")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let focus = readme
        .split("## Focus ")
        .nth(1)
        .unwrap()
        .split(" ## ")
        .next()
        .unwrap();
    assert!(focus.contains("`tile` (`{col, row}`, each 0 to 2) reads that tile for this run only and changes nothing kept"));
    for old in ["fixes one", "A region fixed", "region was fixed"] {
        assert!(!focus.contains(old), "{old}");
    }
    let glossary = include_str!("../../../../GLOSSARY.md")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let region = glossary
        .split("**Focus region**: ")
        .nth(1)
        .unwrap()
        .split(" _Avoid_:")
        .next()
        .unwrap();
    assert_eq!(region, "The part of the imaging camera's frame where focus readings are taken: the tile of a full frame with the smallest reading. A tile asked for is read for that run only.");
    let field = glossary
        .split("**Field read**: ")
        .nth(1)
        .unwrap()
        .split(" _Avoid_:")
        .next()
        .unwrap();
    assert!(!field.contains("as it stands"));
}
