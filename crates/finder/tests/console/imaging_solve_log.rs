//! US2 solve logs. Oracles: the stub's literal replies, the simulator's truth,
//! and the specification's paths, byte limit and words; text and JSON keys match
//! exactly (no numerical tolerance). Adapter timeouts use the real clock; the
//! console rig uses the simulator's external virtual clock.

use crate::support::{live, mcp, Scratch};
use axum::{http::StatusCode, Router};
use finder::{
    imaging::{
        self,
        astap::{AstapConfig, AstapSolver},
        solver::{
            ImagingSolver, MeasureFuture, Region, SolveError, SolveFrame, SolveFuture, SolveHint,
        },
    },
    link::Transport,
    samples::Samples,
    session::Session,
    AppState,
};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode, Simulator, Site, VirtualClock};
use std::{
    os::unix::fs::PermissionsExt,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicUsize, Ordering},
        Arc,
    },
    time::Duration,
};

const WORKED_A: &str = "PLTSOLVD=T
CRPIX1= 1.1645000000000000E+003
CRPIX2= 8.8050000000000000E+002
CRVAL1= 1.5463033992314939E+002
CRVAL2= 2.2039358425145043E+001
CDELT1=-7.4798001762187193E-004
CDELT2= 7.4845252983311850E-004
CROTA1=-1.1668387329628058E+000
CROTA2=-1.1900321176194073E+000
CD1_1=-7.4781868711882519E-004
CD1_2= 1.5241315209850368E-005
CD2_1= 1.5534412042060001E-005
CD2_2= 7.4829732842251226E-004
CMDLINE=astap_cli -f frame.fits
";

const STUB: &str = r#"#!/bin/sh
dir=$(dirname "$0")
: > "$dir/args"
base=
input=
while [ $# -gt 0 ]; do
  printf '%s\n' "$1" >> "$dir/args"
  case "$1" in
    -o) base=$2 ;;
    -f) input=$2 ;;
  esac
  shift
done
[ -n "$input" ] && cp "$input" "$dir/input.fits"
[ -n "$base" ] && [ -f "$dir/reply.ini" ] && cp "$dir/reply.ini" "$base.ini"
[ -n "$base" ] && [ -f "$dir/reply.wcs" ] && cp "$dir/reply.wcs" "$base.wcs"
[ -f "$dir/reply.stdout" ] && cat "$dir/reply.stdout"
exit "$(cat "$dir/code")"
"#;

/// The program of US1-S5: it writes its process id, then sleeps.
const SLEEPER: &str = "#!/bin/sh\necho $$ > \"$(dirname \"$0\")/pid\"\nexec sleep 30\n";

/// The stub adapter (the shared setup): the stub program, its `code` and
/// whichever `reply.*` files the scenario names beside it, and the work folder
/// `work` under the same scratch folder.
fn stub(scratch: &Path, code: &str, files: &[(&str, &str)]) -> AstapSolver {
    let program = scratch.join("stub");
    std::fs::write(&program, STUB).unwrap();
    std::fs::set_permissions(&program, std::fs::Permissions::from_mode(0o700)).unwrap();
    std::fs::write(scratch.join("code"), code).unwrap();
    for (name, text) in files {
        std::fs::write(scratch.join(name), text).unwrap();
    }
    AstapSolver::new(AstapConfig {
        program,
        database_name: "d50".to_string(),
        database_dir: Some(PathBuf::from("/opt/astap")),
        work_dir: scratch.join("work"),
    })
}

/// One 80-byte value card: the keyword padded to 8, `= `, the value.
fn card(keyword: &str, value: &str) -> Vec<u8> {
    let mut card = format!("{keyword:<8}= {value:>20}").into_bytes();
    card.resize(80, b' ');
    card
}

/// A 16-bit FITS file as this test writes it (the shared setup): the structural
/// cards, `END`, the header padded with spaces and the data with zeros to
/// multiples of 2880, each big-endian sample stored as the sample less 32768.
fn fits(width: u32, height: u32, samples: &[u16]) -> Vec<u8> {
    let mut bytes = Vec::new();
    bytes.extend(card("SIMPLE", "T"));
    bytes.extend(card("BITPIX", "16"));
    bytes.extend(card("NAXIS", "2"));
    bytes.extend(card("NAXIS1", &width.to_string()));
    bytes.extend(card("NAXIS2", &height.to_string()));
    bytes.extend(card("BZERO", "32768"));
    bytes.extend(card("BSCALE", "1"));
    let mut end = vec![b' '; 80];
    end[..3].copy_from_slice(b"END");
    bytes.extend(end);
    while bytes.len() % 2880 != 0 {
        bytes.push(b' ');
    }
    for sample in samples {
        bytes.extend_from_slice(&((i32::from(*sample) - 32768) as i16).to_be_bytes());
    }
    while bytes.len() % 2880 != 0 {
        bytes.push(0);
    }
    bytes
}

/// The test frame (the shared setup): a 16-bit FITS file whose sample at column
/// c, row r is `1000 + 4·c + 8·r`, written with this test's own writer. Answers
/// the `SolveFrame` and the bytes written.
fn test_frame(
    scratch: &Path,
    name: &str,
    width: u32,
    height: u32,
    bayer: Option<&str>,
) -> (SolveFrame, Vec<u8>) {
    let samples: Vec<u16> = (0..width * height)
        .map(|i| (1000 + 4 * (i % width) + 8 * (i / width)) as u16)
        .collect();
    write_frame(scratch, name, width, height, bayer, &samples)
}

/// A 16-bit FITS file of these samples, and the `SolveFrame` that names it.
fn write_frame(
    scratch: &Path,
    name: &str,
    width: u32,
    height: u32,
    bayer: Option<&str>,
    samples: &[u16],
) -> (SolveFrame, Vec<u8>) {
    let bytes = fits(width, height, samples);
    std::fs::write(scratch.join(name), &bytes).unwrap();
    (
        SolveFrame {
            path: scratch.join(name),
            width,
            height,
            bits: 16,
            bayer: bayer.map(str::to_string),
            binning: 1,
            roi: Region {
                x: 0,
                y: 0,
                width,
                height,
            },
            start: 0.0,
            exposure_s: 1.0,
        },
        bytes,
    )
}

const FAILED_INI: &str = "PLTSOLVD=F\nCMDLINE=astap_cli -f frame.fits\n";
const LOG_TEXT: &str = "6 stars, 4 quads selected\n";
const FAILED_LOG: &str = "standard output:\n6 stars, 4 quads selected\nNo solution found!\nerror output:\n(none)\nframe.ini:\nPLTSOLVD=F\nCMDLINE=astap_cli -f frame.fits\n";
const EMPTY_LOG: &str = "standard output:\n(none)\nerror output:\n(none)\nframe.ini:\n(none)\n";
const LOG_NAME: &str = "frames/2026-01-16/000001.solve.log";

fn failed_stub(root: &Path) -> AstapSolver {
    stub(
        root,
        "1",
        &[
            ("reply.ini", FAILED_INI),
            (
                "reply.stdout",
                "6 stars, 4 quads selected\nNo solution found!\n",
            ),
        ],
    )
}

fn assert_work_empty(root: &Path) {
    assert_eq!(std::fs::read_dir(root.join("work")).unwrap().count(), 0);
}

async fn fail(solver: &AstapSolver, frame: &SolveFrame) {
    assert_eq!(
        solver.solve(frame.clone(), SolveHint::whole_sky()).await,
        Err(SolveError::NotSolved {
            detail: Some("No solution found!".into())
        })
    );
    assert_eq!(
        std::fs::read_to_string(frame.path.with_extension("solve.log")).unwrap(),
        FAILED_LOG
    );
    assert_work_empty(frame.path.parent().unwrap());
}

/// US2-S1: all three streams, in order, survive the removed work folder.
#[tokio::test]
async fn failed_reply_keeps_the_exact_log() {
    let scratch = Scratch::new("solve-log-s1");
    let solver = failed_stub(&scratch.0);
    let (frame, _) = test_frame(&scratch.0, "frame.fits", 64, 48, None);
    fail(&solver, &frame).await;
}

/// US2-S2: the sleeper produces no streams before the 500 ms deadline.
#[tokio::test]
async fn timeout_keeps_three_empty_sections() {
    let scratch = Scratch::new("solve-log-s2");
    let solver = failed_stub(&scratch.0).with_limits(
        Duration::from_millis(500),
        Duration::from_millis(500),
        Duration::from_millis(500),
    );
    std::fs::write(scratch.0.join("stub"), SLEEPER).unwrap();
    let (frame, _) = test_frame(&scratch.0, "frame.fits", 64, 48, None);
    assert_eq!(
        solver.solve(frame, SolveHint::whole_sky()).await,
        Err(SolveError::TimedOut { seconds: 1 })
    );
    assert_eq!(
        std::fs::read_to_string(scratch.0.join("frame.solve.log")).unwrap(),
        EMPTY_LOG
    );
    assert_work_empty(&scratch.0);
}

/// US2-S3: a solved reply after S1 removes that frame's old log.
#[tokio::test]
async fn a_later_solve_removes_the_failed_log() {
    let scratch = Scratch::new("solve-log-s3");
    let solver = failed_stub(&scratch.0);
    let (frame, _) = test_frame(&scratch.0, "frame.fits", 64, 48, None);
    fail(&solver, &frame).await;
    std::fs::write(scratch.0.join("code"), "0").unwrap();
    std::fs::write(scratch.0.join("reply.ini"), WORKED_A).unwrap();
    let solved = solver.solve(frame, SolveHint::whole_sky()).await.unwrap();
    assert_eq!((solved.width, solved.height), (64, 48));
    assert!(!scratch.0.join("frame.solve.log").exists());
    assert_work_empty(&scratch.0);
}

/// US2-S4: no program started means no log, even after S1 left one.
#[tokio::test]
async fn missing_program_removes_the_failed_log() {
    let scratch = Scratch::new("solve-log-s4");
    let solver = failed_stub(&scratch.0);
    let (frame, _) = test_frame(&scratch.0, "frame.fits", 64, 48, None);
    fail(&solver, &frame).await;
    std::fs::remove_file(scratch.0.join("stub")).unwrap();
    let error = solver
        .solve(frame, SolveHint::whole_sky())
        .await
        .unwrap_err();
    assert!(
        matches!(&error, SolveError::Failed(words) if words.starts_with("the imaging solver could not be started")),
        "{error:?}"
    );
    assert!(!scratch.0.join("frame.solve.log").exists());
    assert_work_empty(&scratch.0);
}

/// Writes its own log on the first call, then answers from simulator truth.
struct LoggingSolver {
    simulated: imaging::simulated::SimulatedSolver,
    calls: AtomicUsize,
    log: Vec<u8>,
}

impl ImagingSolver for LoggingSolver {
    fn name(&self) -> &'static str {
        "logging"
    }
    fn solve(&self, frame: SolveFrame, hint: SolveHint) -> SolveFuture<'_> {
        Box::pin(async move {
            if self.calls.fetch_add(1, Ordering::Relaxed) == 0 {
                std::fs::write(frame.path.with_extension("solve.log"), &self.log).unwrap();
                Err(SolveError::NotSolved { detail: None })
            } else {
                self.simulated.solve(frame, hint).await
            }
        })
    }
    fn measure(&self, frame: SolveFrame, region: Option<Region>) -> MeasureFuture<'_> {
        self.simulated.measure(frame, region)
    }
}

struct SilentSolver;
impl ImagingSolver for SilentSolver {
    fn name(&self) -> &'static str {
        "silent"
    }
    fn solve(&self, _: SolveFrame, _: SolveHint) -> SolveFuture<'_> {
        Box::pin(async { Err(SolveError::NotSolved { detail: None }) })
    }
    fn measure(&self, _: SolveFrame, _: Option<Region>) -> MeasureFuture<'_> {
        Box::pin(async { Err(SolveError::NotSolved { detail: None }) })
    }
}

/// The existing solve rig's site, clock, mount, saved imaging frames and link.
/// Keep AppState too, so MCP calls exercise the same imaging state.
struct Rig {
    app: Router,
    state: AppState,
    root: PathBuf,
}

fn rig(root: &Path, log: Option<Vec<u8>>) -> Rig {
    let sim = Simulator::new(
        live::DB.clone(),
        Site::default(),
        VirtualClock::new(live::START),
    );
    sim.connect_mount(SimMount::new(sim.clock().clone()));
    sim.push_to(50.0, 120.0);
    let solver: Arc<dyn ImagingSolver> = match log {
        Some(log) => Arc::new(LoggingSolver {
            simulated: imaging::simulated::SimulatedSolver::new(sim.clone()),
            calls: AtomicUsize::new(0),
            log,
        }),
        None => Arc::new(SilentSolver),
    };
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
                "node": {"address": "scope.local:1", "token": "test-token"},
                "site": {"lat_deg": 40, "lon_deg": -75}
            }))
            .unwrap(),
            live::START,
        )
        .unwrap();
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_imaging(root)
        .with_imaging_solver(solver);
    Rig {
        app: finder::router(state.clone()),
        state,
        root: root.to_path_buf(),
    }
}

async fn wait_until(app: &Router, check: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..600 {
        let (_, view) = live::request(app, "GET", "/api/imaging", json!(null)).await;
        if check(&view) {
            return view;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!("imaging never reached the awaited state");
}

async fn saved_frame(rig: &Rig) -> Value {
    wait_until(&rig.app, |view| view["state"] == "ready").await;
    let (status, view) = live::request(&rig.app, "POST", "/api/imaging/frame", json!(null)).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    wait_until(&rig.app, |v| {
        v["frame"]["id"] == view["frame"]["id"] && v["frame"]["state"] == "saved"
    })
    .await
}

async fn route_solve(rig: &Rig) -> Value {
    let (status, view) = live::request(&rig.app, "POST", "/api/imaging/solve", json!(null)).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    wait_until(&rig.app, |v| v["solve"]["state"] != "solving").await
}

fn sidecar(rig: &Rig, view: &Value) -> Value {
    serde_json::from_slice(
        &std::fs::read(rig.root.join(view["solve"]["file"].as_str().unwrap())).unwrap(),
    )
    .unwrap()
}

async fn failed_route(rig: &Rig) -> Value {
    saved_frame(rig).await;
    let view = route_solve(rig).await;
    assert_eq!(view["solve"]["state"], "failed");
    assert_eq!(view["solve"]["log"], LOG_NAME);
    assert_eq!(
        std::fs::read_to_string(rig.root.join(LOG_NAME)).unwrap(),
        LOG_TEXT
    );
    assert_eq!(sidecar(rig, &view)["log"], LOG_NAME);
    view
}

async fn mcp_solve(rig: &Rig) -> Value {
    let app = mcp::app(rig.state.clone(), "127.0.0.1");
    let response = mcp::send(&app, mcp::call("solve_imaging_frame", json!({}))).await;
    assert_eq!(response.status(), StatusCode::OK);
    let reply = mcp::body(response).await;
    assert!(reply.get("error").is_none(), "{reply}");
    let result = reply["result"].clone();
    assert_eq!(result["isError"], true, "{result}");
    result
}

fn error_text(result: &Value) -> &str {
    assert_eq!(result["content"][0]["type"], "text");
    result["content"][0]["text"].as_str().unwrap()
}

fn assert_in_order(text: &str, parts: &[&str]) {
    let mut rest = text;
    for part in parts {
        let found = rest
            .find(part)
            .unwrap_or_else(|| panic!("missing {part:?} in {text:?}"));
        rest = &rest[found + part.len()..];
    }
}

/// US2-S5: the failed route and sidecar name the log relative to imaging.
#[tokio::test(start_paused = true)]
async fn failed_view_and_sidecar_carry_the_log() {
    let scratch = Scratch::new("solve-log-s5");
    let rig = rig(
        &scratch.0.join("imaging"),
        Some(LOG_TEXT.as_bytes().to_vec()),
    );
    failed_route(&rig).await;
}

/// US2-S6: a second, solved frame carries no log; the first log stays.
#[tokio::test(start_paused = true)]
async fn solved_view_and_sidecar_omit_the_log() {
    let scratch = Scratch::new("solve-log-s6");
    let rig = rig(
        &scratch.0.join("imaging"),
        Some(LOG_TEXT.as_bytes().to_vec()),
    );
    failed_route(&rig).await;
    let frame = saved_frame(&rig).await;
    assert_eq!(frame["frame"]["id"], 2);
    let view = route_solve(&rig).await;
    assert_eq!(view["solve"]["state"], "solved", "{view}");
    assert!(view["solve"].get("log").is_none());
    assert!(sidecar(&rig, &view).get("log").is_none());
    assert_eq!(
        std::fs::read_to_string(rig.root.join(LOG_NAME)).unwrap(),
        LOG_TEXT
    );
}

/// US2-S7: the MCP error includes the whole short log after the error words.
#[tokio::test(start_paused = true)]
async fn mcp_failure_carries_the_short_log() {
    let scratch = Scratch::new("solve-log-s7");
    let rig = rig(
        &scratch.0.join("imaging"),
        Some(LOG_TEXT.as_bytes().to_vec()),
    );
    saved_frame(&rig).await;
    let result = mcp_solve(&rig).await;
    let text = error_text(&result);
    assert_in_order(
        text,
        &[
            "the imaging solver found no solution",
            &format!("the imaging solver's log: {LOG_NAME}"),
            "6 stars, 4 quads selected",
        ],
    );
    assert_eq!(
        text,
        format!(
            "the imaging solver found no solution\nthe imaging solver's log: {LOG_NAME}\n{LOG_TEXT}"
        )
    );
    assert!(!text.contains("cut at"));
}

/// US2-S8: the 13,226-byte log is cut to its last whole line within 8192 bytes.
#[tokio::test(start_paused = true)]
async fn mcp_failure_cuts_a_long_log_at_a_line_end() {
    let scratch = Scratch::new("solve-log-s8");
    let log = format!("{LOG_TEXT}{}", "0123456789\n".repeat(1200));
    assert_eq!(log.len(), 13_226);
    let rig = rig(&scratch.0.join("imaging"), Some(log.into_bytes()));
    saved_frame(&rig).await;
    let result = mcp_solve(&rig).await;
    let text = error_text(&result);
    assert_in_order(
        text,
        &[
            &format!("the imaging solver's log: {LOG_NAME}"),
            "6 stars, 4 quads selected",
            "the imaging solver's log is cut at 8192 bytes",
        ],
    );
    let prefix =
        format!("the imaging solver found no solution\nthe imaging solver's log: {LOG_NAME}\n");
    let expected_log = format!("{LOG_TEXT}{}", "0123456789\n".repeat(742));
    assert_eq!(
        text,
        format!("{prefix}{expected_log}the imaging solver's log is cut at 8192 bytes")
    );
    assert!(text.len() <= 8_600, "{} bytes", text.len());
}

/// US2-S9: solvers without a log preserve the route and MCP error contract.
#[tokio::test(start_paused = true)]
async fn silent_solver_omits_the_log_and_keeps_the_exact_error() {
    let scratch = Scratch::new("solve-log-s9");
    let rig = rig(&scratch.0.join("imaging"), None);
    saved_frame(&rig).await;
    let view = route_solve(&rig).await;
    assert_eq!(view["solve"]["state"], "failed");
    assert!(view["solve"].get("log").is_none());
    assert!(sidecar(&rig, &view).get("log").is_none());
    saved_frame(&rig).await;
    let result = mcp_solve(&rig).await;
    assert_eq!(error_text(&result), "the imaging solver found no solution");
}

/// US2-S10: the README documents the file, retention and MCP log lines exactly.
#[test]
fn readme_explains_the_log_and_its_lifetime() {
    let readme = include_str!("../../README.md");
    for words in [
        "<id>.solve.log",
        "until a later solve of that frame or until removed by hand",
        "the imaging solver's log:",
        "cut at 8192 bytes",
    ] {
        assert!(readme.contains(words), "README missing {words:?}");
    }
}

/// FR-006: every post-spawn failure keeps stdout, stderr and the answer, even
/// empty or missing, and adds a final newline to each stream when needed.
#[tokio::test]
async fn other_solver_failures_keep_all_three_streams() {
    for (code, ini, reason) in [
        ("2", Some("PLTSOLVD=F"), "too_few_stars"),
        ("32", Some("PLTSOLVD=F"), "no_database"),
        ("16", Some("PLTSOLVD=F"), "failed"),
        ("7", Some("PLTSOLVD=F"), "failed"),
        ("0", Some("PLTSOLVD=F"), "failed"),
        ("0", Some(""), "failed"),
        ("0", None, "failed"),
    ] {
        let scratch = Scratch::new("solve-log-errors");
        let mut files = vec![("reply.stdout", "solver output")];
        if let Some(ini) = ini {
            files.push(("reply.ini", ini));
        }
        let solver = stub(&scratch.0, code, &files);
        // The same stub with an error stream too, deliberately without a newline.
        std::fs::write(
            scratch.0.join("stub"),
            STUB.replace("exit ", "printf 'solver warning' >&2\nexit "),
        )
        .unwrap();
        let (frame, _) = test_frame(&scratch.0, "frame.fits", 64, 48, None);
        let error = solver
            .solve(frame, SolveHint::whole_sky())
            .await
            .unwrap_err();
        assert_eq!(error.reason(), reason);
        let ini = ini.filter(|text| !text.is_empty()).unwrap_or("(none)");
        assert_eq!(std::fs::read_to_string(scratch.0.join("frame.solve.log")).unwrap(),
            format!("standard output:\nsolver output\nerror output:\nsolver warning\nframe.ini:\n{ini}\n"));
        assert_work_empty(&scratch.0);
    }
}

/// FR-006: unreadable input or an unwritable work folder removes the old log
/// before attempting to start the program, and writes no replacement.
#[tokio::test]
async fn early_failures_clear_the_old_log() {
    for bad_work in [false, true] {
        let scratch = Scratch::new("solve-log-early");
        let mut solver = failed_stub(&scratch.0);
        let (frame, _) = test_frame(&scratch.0, "frame.fits", 64, 48, None);
        fail(&solver, &frame).await;
        let prefix = if bad_work {
            let work = scratch.0.join("not-a-folder");
            std::fs::write(&work, "a file").unwrap();
            solver = AstapSolver::new(AstapConfig {
                program: scratch.0.join("stub"),
                database_name: "d50".into(),
                database_dir: None,
                work_dir: work,
            });
            "the imaging solver's work folder could not be written"
        } else {
            std::fs::remove_file(&frame.path).unwrap();
            "the imaging frame could not be read"
        };
        let error = solver
            .solve(frame, SolveHint::whole_sky())
            .await
            .unwrap_err();
        assert!(
            matches!(error, SolveError::Failed(ref words) if words.starts_with(prefix)),
            "{error:?}"
        );
        assert!(!scratch.0.join("frame.solve.log").exists());
        assert_work_empty(&scratch.0);
    }
}

/// FR-006: star measures neither replace a solve log nor write a new one.
#[tokio::test]
async fn measuring_stars_leaves_solve_logs_alone() {
    let scratch = Scratch::new("solve-log-measure");
    let solver = failed_stub(&scratch.0);
    let (frame, _) = test_frame(&scratch.0, "frame.fits", 64, 48, None);
    fail(&solver, &frame).await;
    std::fs::write(scratch.0.join("reply.stdout"), "HFD_MEDIAN=2.5\nSTARS=6\n").unwrap();
    let measure = solver.measure(frame.clone(), None).await.unwrap();
    assert_eq!(measure.stars, 6);
    assert_eq!(measure.half_flux_px, 2.5);
    let log = frame.path.with_extension("solve.log");
    assert_eq!(std::fs::read_to_string(&log).unwrap(), FAILED_LOG);
    std::fs::remove_file(&log).unwrap();
    solver.measure(frame, None).await.unwrap();
    assert!(!log.exists());
    assert_work_empty(&scratch.0);
}

/// FR-009: exactly 8192 bytes is whole, even without a final newline. A longer
/// log with no line end contributes no partial line. A UTF-8 character across
/// the boundary cannot panic or leak a partial line; an unreadable log falls
/// back to the error words alone.
#[tokio::test(start_paused = true)]
async fn mcp_respects_the_byte_boundary_and_unreadable_logs() {
    let prefix =
        format!("the imaging solver found no solution\nthe imaging solver's log: {LOG_NAME}\n");
    let marker = "the imaging solver's log is cut at 8192 bytes";
    let exact = "x".repeat(8192);
    let utf8 = format!("{LOG_TEXT}{}é\n", "x".repeat(8165));
    for (log, expected) in [
        (exact.as_bytes().to_vec(), format!("{prefix}{exact}")),
        (vec![b'x'; 8193], format!("{prefix}{marker}")),
        (utf8.into_bytes(), format!("{prefix}{LOG_TEXT}{marker}")),
        (vec![0xff], "the imaging solver found no solution".into()),
    ] {
        let scratch = Scratch::new("solve-log-boundary");
        let rig = rig(&scratch.0.join("imaging"), Some(log));
        saved_frame(&rig).await;
        let result = mcp_solve(&rig).await;
        assert_eq!(error_text(&result), expected);
    }
}
