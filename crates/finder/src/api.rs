//! The HTTP surface: the JSON API and the embedded page.
//!
//! `POST /api/model/second-sync` takes no body and starts a guarded slew to the
//! nearest pointable spot at least 90° in azimuth from every nightly sync. It
//! settles, solves and takes a sync without corrections or changing the target.
//! Answers 200 with `{"started":true}`, or 409 with a JSON `error` on refusal.
//! After a mount reset it refuses with `The mount was power-cycled: sync again first`
//! until a sync from a star frame exposed after the console saw the reset.
//! `POST /api/goto` refuses the same way.
//!
//! `GET /api/session` includes `backlash: {alt_deg?, az_deg?}` once measured.
//! It survives nights and restarts; resetting fixed terms clears it.
//!
//! `POST /api/model/reset` accepts exactly `{"what":"night"}` or
//! `{"what":"fixed"}` and returns the session. The night reset clears syncs,
//! zero points and base tilt, retaining fixed terms; the fixed reset clears backlash and
//! those hardware terms. Both routes enforce the console's same-origin rule:
//! a foreign Origin answers 403 with a JSON `error` before any model or axis change.

//! `POST /api/track` accepts `{"on":true}` or `{"on":false}`, with optional
//! boolean `here` (default false), and refuses other fields. With on and here
//! true it holds the J2000 place of the latest live solve at once, whatever the
//! selected target, with no GoTo. It first refuses an active imaging run or a
//! running GoTo, then applies today's guards and refuses a missing or uploaded
//! solve, or a live solve more than five console seconds old. A refusal changes
//! nothing. With on false, here changes nothing. The route
//! returns the session. It enforces the same-origin rule. Track on answers 409
//! with a JSON `error` without moving unless a mount, a nightly sync, a site,
//! a set Sun and a pointable target are available.
//! It refuses after a mount reset with `The mount was power-cycled: sync again first`
//! until a sync from a star frame exposed after the console saw the reset.
//! It arms behind a running GoTo,
//! or starts a GoTo first when the target is more than one arcminute off the aim
//! point. Track off stops both axes; the bodiless, any-origin `POST /api/stop`
//! also clears arming and ends tracking with `ended_reason: "stopped"`.
//! Stop cancels a GoTo concurrently with ending tracking and takes no motion lock.
//! It sends `StopAll` immediately, allowing 200 ms per attempt and pausing 50 ms
//! between attempts in a bounded 2 s round. The round runs in its own task so
//! dropping the request cannot cancel it. Stop always answers 200 after the round:
//! `{"stopped":true,"acknowledged":true}` when the scope node answers OK or there
//! is no scope link, otherwise `{"stopped":true,"acknowledged":false}`. An
//! unacknowledged stop means the scope node did not answer and the mount may still
//! be moving; call it again.
//! MCP `stop` and `stop_all` return the same reply, including stops carried out
//! before the MCP door's checks.
//!
//! Session reads include run-only `track: {wanted, state, target, ended_reason?,
//! ended_detail?, readout?, push?, here?}` after the first accepted Track-on request. `here`
//! gives the held place and its constellation for a run asked with `here`.
//! `state` is `armed` or the tracker's stable state name. The readout contains
//! `rms_arcsec` over the last 60 seconds of live pointing errors, `distance_arcsec`,
//! the length of their mean, and `scatter_arcsec`, their RMS about it, so a steady
//! offset reads as distance and not as scatter; `noise_arcsec`, the finder camera's
//! frame-to-frame noise, once measured; `dead_zone_arcsec`; and `tracking_offset`,
//! the rate Track adds to each of the mount's two axes, in arcseconds a second,
//! and `field_rotation_deg_per_min`;
//! `longest_exposure_s` is added with an imaging camera, as seconds or `"no limit"` for one pixel of
//! corner smear. Tracking is off at every binary start and is never persisted.
//!
//! `PUT /api/session` also accepts `imaging_camera: {width_mm, height_mm,
//! pitch_um}`. Dimensions must be positive and at most 100 mm, pitch positive
//! and at most 50 µm. Invalid edits answer 400 with a JSON `error` and change
//! nothing. Explicit null clears it. The camera survives restarts and is
//! omitted from session bodies until set, or after being cleared.

use std::collections::HashMap;
use std::convert::Infallible;
use std::future::Future;
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use axum::body::Bytes;
use axum::extract::multipart::{Field, MultipartError};
use axum::extract::rejection::{JsonRejection, QueryRejection};
use axum::extract::{DefaultBodyLimit, FromRequestParts, Multipart, Path, Query, State};
use axum::http::{header, request::Parts, uri::Authority, StatusCode, Uri};
use axum::response::{
    sse::{Event, KeepAlive, Sse},
    IntoResponse, Response,
};
use axum::routing::{any, get, post};
use axum::{Json, Router};
use pattern_database::PatternDatabase;
use rust_embed::RustEmbed;
use serde::{Deserialize, Serialize};
use tokio::sync::{OwnedSemaphorePermit, Semaphore};

use crate::catalog::{self, SimilarReport};
use crate::databases::{Databases, DatabasesSolver};
use crate::link::{stop_deadline, LinkManager, Transport};
use crate::live::{Live, Solver};
use crate::recording::{RawRefusal, Recorder, Sources, FRAME_LIMIT, MAX_RAW_FRAMES};
use crate::samples::{self, SampleInfo, Samples};
use crate::session::{Clock, Session, SessionEdit, SessionError, SessionView, SystemClock};
use crate::simulate::{Answers, Push, Simulation, SimulationTransport, Telescope};
use crate::sky::Observer;
use crate::solve::{self, DecodeError, SolveOptions, SolveReport};
use crate::targets::{self, SearchResult};

/// Largest request body `/api/solve` accepts, in bytes.
pub const SOLVE_BODY_LIMIT: usize = 32 * 1024 * 1024;
/// Longest solve timeout a request may ask for, in milliseconds.
const MAX_TIMEOUT_MS: u64 = 30_000;
/// How long a request holding the solve gate may take to send its form, by default.
const FORM_READ_TIMEOUT: Duration = Duration::from_secs(30);
/// Longer side of a sample's preview, in pixels.
const THUMB_SIDE: u32 = 320;
/// Most suggestions `/api/similar` returns.
const MAX_SIMILAR: usize = 20;

/// What every handler shares.
#[derive(Clone)]
pub struct AppState {
    db: Arc<PatternDatabase>,
    /// Every database, the first being db (047).
    databases: Arc<Databases>,
    samples: Arc<Samples>,
    /// One solve at a time, upload included: a request takes the gate before its form is
    /// read, so a burst of uploads waits on the network instead of in memory.
    solve_gate: Arc<Semaphore>,
    /// How long a request holding the gate may take to send its form.
    form_timeout: Duration,
    thumbs: Arc<Mutex<HashMap<String, Bytes>>>,
    session: Arc<Session>,
    pub(crate) clock: Arc<dyn Clock>,
    pub(crate) allowed_hosts: Arc<Vec<String>>,
    pub(crate) pairing: Option<Arc<crate::pairing::Pairing>>,
    pub(crate) mcp: crate::mcp::McpConfig,
    link: Option<Arc<LinkManager>>,
    live: Option<Arc<Live>>,
    recordings: Option<Arc<Recorder>>,
    finder_focus: Arc<crate::finder_focus::FinderFocus>,
    pub(crate) second_sync: Arc<Mutex<crate::setup::SecondSync>>,
    pub(crate) activity: Arc<Mutex<crate::activity::Log>>,
    status: Arc<crate::status::Board>,
    accessories: Option<Arc<crate::accessories::Accessories>>,
    /// The imaging camera's frame for the nudge arrows, kept from the latest imaging
    /// solve that solved (055 FR-005).
    pub(crate) nudge_kept: Arc<Mutex<Option<crate::nudge::Kept>>>,
    imaging: Option<Arc<crate::imaging::Imaging>>,
    imaging_runner: Option<Arc<crate::imaging::run::Runner>>,
    imaging_plan: Option<Arc<crate::imaging::plan::Plan>>,
    calibration: Option<Arc<crate::imaging::calibration::service::Calibration>>,
    stack: Option<Arc<crate::imaging::stack::service::Stacker>>,
    mount_monitor: Option<Arc<crate::live::MountMonitor>>,
    mount_sky: Option<Arc<crate::mount_sky::MountSky>>,
    /// The UTC label of `--mount-sky-night`, when the console runs on a night clock.
    night_utc: Option<String>,
    simulation: Option<Arc<Simulation>>,
    goto: Option<Arc<crate::goto::GoTo>>,
    tracking_owner: Option<Arc<crate::session::TrackingOwner>>,
    /// Raised twice by each of the observer's Stops, in [`stop`] (103 FR-004).
    observer_stops: Arc<AtomicU64>,
    /// The run's motion, which a nudge with Track on holds for its step (055 FR-010).
    pub(crate) motion: Arc<tokio::sync::Mutex<Option<Motion>>>,
    call_log: Arc<Mutex<Box<dyn Write + Send>>>,
    pub(crate) axis_move: Arc<Mutex<Option<crate::mcp::guard::Progress>>>,
    move_limit: Arc<Mutex<crate::mcp::limit::MoveLimit>>,
}

impl AppState {
    /// State over a loaded database and a set of samples.
    pub fn new(db: PatternDatabase, samples: Samples) -> Self {
        Self::shared(Arc::new(db), samples)
    }

    /// State over a database another owner keeps too.
    pub fn shared(db: Arc<PatternDatabase>, samples: Samples) -> Self {
        Self {
            databases: Arc::new(Databases::one(db.clone())),
            db,
            samples: Arc::new(samples),
            solve_gate: Arc::new(Semaphore::new(1)),
            form_timeout: FORM_READ_TIMEOUT,
            thumbs: Arc::new(Mutex::new(HashMap::new())),
            session: Arc::new(Session::default()),
            clock: Arc::new(SystemClock),
            allowed_hosts: Arc::new(Vec::new()),
            pairing: None,
            mcp: crate::mcp::McpConfig::default(),
            link: None,
            live: None,
            recordings: None,
            finder_focus: Arc::default(),
            second_sync: Arc::default(),
            activity: Arc::default(),
            status: Arc::default(),
            accessories: None,
            nudge_kept: Arc::default(),
            imaging: None,
            imaging_runner: None,
            imaging_plan: None,
            calibration: None,
            stack: None,
            mount_monitor: None,
            mount_sky: None,
            night_utc: None,
            simulation: None,
            goto: None,
            tracking_owner: None,
            observer_stops: Arc::default(),
            motion: Arc::new(tokio::sync::Mutex::new(None)),
            call_log: Arc::new(Mutex::new(Box::new(std::io::stderr()))),
            axis_move: Arc::new(Mutex::new(None)),
            move_limit: Arc::new(Mutex::new(crate::mcp::limit::MoveLimit::default())),
        }
    }

    /// Hold these databases. Call before `with_simulation`, `with_mount_sky` and `with_live`.
    pub fn with_databases(mut self, databases: Databases) -> Self {
        self.db = databases.first().db.clone();
        self.databases = Arc::new(databases);
        self
    }

    /// The same state with another limit on how long a request holding the solve gate may
    /// take to send its form (30 s by default). A request over it is answered 408.
    pub fn with_form_timeout(mut self, timeout: Duration) -> Self {
        self.form_timeout = timeout;
        self
    }

    /// Serialize uploaded and live solves through the same gate.
    pub(crate) async fn solve_permit(&self) -> Result<OwnedSemaphorePermit, ApiError> {
        self.solve_gate.clone().acquire_owned().await.map_err(|_| {
            ApiError::new(
                StatusCode::SERVICE_UNAVAILABLE,
                "the solver is shutting down",
            )
        })
    }

    /// Share this observing session among all clients. The default is in memory.
    pub fn with_session(mut self, session: Session) -> Self {
        self.session = Arc::new(session);
        self
    }

    /// Set the console journal's writer. Call after `with_session`.
    pub fn with_journal(self, writer: impl Write + Send + 'static) -> Self {
        self.session()
            .set_journal(crate::session::Journal::to(writer));
        self
    }

    /// Use another console clock for tests or simulations. The default is system time.
    pub fn with_clock(mut self, clock: Arc<dyn Clock>) -> Self {
        self.clock = clock;
        self
    }

    /// Build the desk-only node and its isolated link. Call before `with_live`.
    /// The saved session supplies the site and camera settings, never pairing.
    pub async fn with_simulation(
        self,
        start_unix_s: f64,
        transport: SimulationTransport,
    ) -> Result<Self, Box<dyn std::error::Error>> {
        self.with_simulated_node(start_unix_s, transport, true)
            .await
    }

    /// Build a desk-only scope node with no imaging camera. Call before `with_live`.
    pub async fn with_visual_simulation(
        self,
        start_unix_s: f64,
        transport: SimulationTransport,
    ) -> Result<Self, Box<dyn std::error::Error>> {
        self.with_simulated_node(start_unix_s, transport, false)
            .await
    }

    async fn with_simulated_node(
        mut self,
        start_unix_s: f64,
        transport: SimulationTransport,
        imaging: bool,
    ) -> Result<Self, Box<dyn std::error::Error>> {
        let simulation = Arc::new(
            Simulation::start(
                self.db.clone(),
                self.session.clone(),
                start_unix_s,
                transport,
                imaging,
            )
            .await?,
        );
        self.clock = simulation.clock.clone();
        self.link = Some(simulation.link.clone());
        self.mount_monitor = Some(Arc::new(crate::live::MountMonitor::start(
            simulation.link.clone(),
            self.session.clone(),
            self.clock.clone(),
        )));
        self.status_board().start_health(simulation.link.clone());
        self.simulation = Some(simulation);
        Ok(self)
    }

    /// Ground-truth controls, available only when constructed in simulate mode.
    pub fn simulator(&self) -> Option<simulator::Simulator> {
        self.simulation.as_ref().map(|s| s.simulator.clone())
    }

    /// Start the session's paired scope link, using TCP or a reusable connector.
    /// Set the session and clock before calling this builder.
    pub fn with_link(mut self, transport: Transport) -> Self {
        self.link = Some(Arc::new(LinkManager::start(
            self.session.clone(),
            self.clock.clone(),
            transport,
        )));
        self.mount_monitor = Some(Arc::new(crate::live::MountMonitor::start(
            self.link.as_ref().unwrap().clone(),
            self.session.clone(),
            self.clock.clone(),
        )));
        self.status_board()
            .start_health(self.link.as_ref().unwrap().clone());
        self
    }

    /// The night clock of `--mount-sky-night` (026 US2). Call before `with_mount_sky`.
    pub fn with_night_clock(mut self, start_unix_s: f64, utc: impl Into<String>) -> Self {
        self.clock = Arc::new(crate::simulate::ConsoleClock(simulator::VirtualClock::new(
            start_unix_s,
        )));
        self.night_utc = Some(utc.into());
        self
    }

    /// The paired real node, with every frame's stars drawn from its encoders. Call
    /// before `with_live`, in place of `with_link`.
    pub fn with_mount_sky(mut self, transport: Transport, tube_alt_deg: f64) -> Self {
        let mut sky =
            crate::mount_sky::MountSky::new(self.db.clone(), self.session.clone(), tube_alt_deg);
        if let Some(utc) = self.night_utc.take() {
            sky = sky.with_night_utc(utc);
        }
        let sky = Arc::new(sky);
        self.link = Some(Arc::new(LinkManager::start_with_filter(
            self.session.clone(),
            self.clock.clone(),
            transport,
            Some(sky.clone()),
        )));
        self.mount_monitor = Some(Arc::new(crate::live::MountMonitor::start(
            self.link.as_ref().unwrap().clone(),
            self.session.clone(),
            self.clock.clone(),
        )));
        self.status_board()
            .start_health(self.link.as_ref().unwrap().clone());
        self.mount_sky = Some(sky);
        self
    }

    /// Plug one of the simulated node's accessories in (099). Call after `with_simulation`.
    pub fn with_simulated_accessory(self, with: crate::simulate::With) -> Self {
        self.simulation
            .as_ref()
            .expect("with_simulated_accessory requires with_simulation first")
            .plug_in(with);
        self
    }

    /// Read the node's accessories and have them used at the right moment (099). Call
    /// last: what the telescope is at is asked of the parts this state has by now.
    /// Without a link it changes nothing.
    pub fn with_accessories(self) -> Self {
        self.with_accessories_at(None)
    }

    /// As `with_accessories`, keeping what is said of them in `accessories.json` at
    /// `path`, so that a console started again on the same state folder knows it.
    pub fn with_accessories_file(self, path: impl AsRef<std::path::Path>) -> Self {
        self.with_accessories_at(Some(path.as_ref()))
    }

    fn with_accessories_at(mut self, path: Option<&std::path::Path>) -> Self {
        if let Some(link) = &self.link {
            // Taken before the field is set, so that no accessories own themselves.
            let console = self.clone();
            let rest: crate::accessories::AtRest = Box::new(move || {
                let console = console.clone();
                Box::pin(async move { crate::accessories::at_rest(&console).await })
            });
            self.accessories = Some(crate::accessories::Accessories::start(
                link.clone(),
                self.session.clone(),
                self.clock.clone(),
                rest,
                path,
            ));
        }
        self
    }

    /// The node's accessories, when the console reads them.
    pub(crate) fn accessories(&self) -> Option<&Arc<crate::accessories::Accessories>> {
        self.accessories.as_ref()
    }

    /// The running link, including its newest-frame and health subscriptions.
    pub fn link(&self) -> Option<Arc<LinkManager>> {
        self.link.clone()
    }

    /// Shared session, for integrations recording live pointings.
    pub fn session(&self) -> Arc<Session> {
        self.session.clone()
    }

    pub(crate) fn status_board(&self) -> Arc<crate::status::Board> {
        self.status.clone()
    }

    /// Start live solving after setting the session, clock and link.
    pub fn with_live(self) -> Self {
        let solver = Arc::new(DatabasesSolver(self.databases.clone()));
        self.with_live_solver(solver)
    }

    /// Start with an injected async solver, for delayed and failing solves in tests.
    pub fn with_live_solver(mut self, solver: Arc<dyn Solver>) -> Self {
        let link = self
            .link
            .as_ref()
            .expect("with_live requires with_link first");
        self.live = Some(Arc::new(Live::start_with_databases(
            self.session.clone(),
            self.clock.clone(),
            link.frames(),
            link.status(),
            solver,
            self.solve_gate.clone(),
            self.databases.clone(),
        )));
        self.tracking_owner = Some(Arc::new(self.session.tracking_owner()));
        self.goto = Some(Arc::new(crate::goto::GoTo::new(
            self.session.clone(),
            self.clock.clone(),
            link.clone(),
            self.live.as_ref().unwrap().clone(),
        )));
        self
    }

    /// Record on request under `root` (025). The binary passes `recordings/` in its state folder.
    pub fn with_recordings(mut self, root: impl Into<PathBuf>) -> Self {
        self.recordings = Some(Arc::new(Recorder::new(root.into(), FRAME_LIMIT)));
        self
    }

    /// End each recording after `frames` star frames instead of `FRAME_LIMIT`.
    /// Call after `with_recordings`; without it this changes nothing.
    pub fn with_recording_limit(mut self, frames: u64) -> Self {
        if let Some(old) = &self.recordings {
            self.recordings = Some(Arc::new(Recorder::new(old.root().to_path_buf(), frames)));
        }
        self
    }

    /// Follow the paired node's imaging camera and keep frames under `root` (031).
    /// Call after `with_link` or `with_simulation`; without a link it changes
    /// nothing.
    pub fn with_imaging(mut self, root: impl Into<PathBuf>) -> Self {
        if let Some(link) = &self.link {
            let root = root.into();
            let imaging =
                crate::imaging::Imaging::start(root.clone(), link.clone(), self.clock.clone());
            let calibration = crate::imaging::calibration::service::Calibration::new(
                imaging.clone(),
                root.join("calibration"),
                self.clock.clone(),
            );
            let stacker = crate::imaging::stack::service::Stacker::new(
                imaging.clone(),
                calibration.clone(),
                self.clock.clone(),
            );
            imaging.attach_calibration(&calibration);
            imaging.attach_stack(&stacker);
            self.stack = Some(stacker);
            self.imaging = Some(imaging);
            self.calibration = Some(calibration);
        }
        self
    }

    /// Give the console its imaging run parts (037). Call after `with_imaging`;
    /// without imaging it changes nothing.
    pub fn with_imaging_run_steps(mut self, steps: crate::imaging::run::Steps) -> Self {
        if let Some(imaging) = &self.imaging {
            let runner = crate::imaging::run::Runner::with_folder(
                steps,
                self.clock.clone(),
                imaging.root().to_path_buf(),
            );
            imaging.attach_run(&runner);
            self.imaging_runner = Some(runner);
        }
        self
    }

    /// Give the console its own run parts: Track, imaging frames and lease,
    /// imaging solve, focus check and stack. Call after `with_live`,
    /// `with_imaging` and `with_imaging_solver`; without imaging it changes nothing.
    pub fn with_imaging_run(self) -> Self {
        if self.imaging.is_none() {
            return self;
        }
        use crate::imaging::run::{console, Steps};
        // Build the parts before keeping the runner, so their state has no runner.
        let steps = Steps {
            mount: console::mount(&self),
            camera: console::camera(&self),
            focus: console::focus(&self),
            solver: console::solver(&self),
            stack: console::stack(&self),
        };
        self.with_imaging_run_steps(steps)
    }

    /// The owner of the console's imaging runs, when it has one.
    pub fn imaging_runner(&self) -> Option<Arc<crate::imaging::run::Runner>> {
        self.imaging_runner.clone()
    }

    /// Give the console its imaging plan after its imaging runner is built.
    /// Without an imaging runner this changes nothing.
    pub fn with_imaging_plan(self) -> Self {
        self.with_imaging_plan_at(None)
    }

    /// As `with_imaging_plan`, keeping the plan in `imaging-plan.json` at `path`
    /// so a console started again on the same state folder carries it on.
    pub fn with_imaging_plan_file(self, path: impl AsRef<std::path::Path>) -> Self {
        self.with_imaging_plan_at(Some(path.as_ref()))
    }

    fn with_imaging_plan_at(mut self, path: Option<&std::path::Path>) -> Self {
        if let Some(runner) = &self.imaging_runner {
            let steps = crate::imaging::plan::console::steps(&self);
            let plan = match path {
                Some(path) => {
                    crate::imaging::plan::Plan::with_file(steps, self.clock.clone(), path)
                }
                None => crate::imaging::plan::Plan::new(steps, self.clock.clone()),
            };
            if let Some(imaging) = &self.imaging {
                imaging.hold_for_plan(crate::imaging::plan::console::camera_hold(
                    Arc::downgrade(&plan),
                    Arc::downgrade(runner),
                ));
            }
            self.imaging_plan = Some(plan);
        }
        self
    }

    /// The console's imaging plan, when it runs one.
    pub fn imaging_plan(&self) -> Option<Arc<crate::imaging::plan::Plan>> {
        self.imaging_plan.clone()
    }

    /// The console's imaging camera, when it takes imaging frames.
    pub fn imaging(&self) -> Option<Arc<crate::imaging::Imaging>> {
        self.imaging.clone()
    }

    /// The calibration library and its sets (034); present whenever `imaging()` is.
    pub fn calibration(&self) -> Option<Arc<crate::imaging::calibration::service::Calibration>> {
        self.calibration.clone()
    }

    /// The live stack (035); present whenever imaging and calibration are.
    pub fn stack(&self) -> Option<Arc<crate::imaging::stack::service::Stacker>> {
        self.stack.clone()
    }

    /// The target's Messier name, or id, through the shared folder-label rule.
    pub(crate) fn target_label(&self) -> Option<String> {
        self.session
            .snapshot(self.clock.now())
            .target
            .map(|target| {
                crate::imaging::stack::service::label(
                    target.messier.as_deref().unwrap_or(&target.id),
                )
            })
    }

    /// Give the console its imaging solver (032). Call after `with_live` and
    /// `with_imaging`; without imaging it changes nothing.
    pub fn with_imaging_solver(
        self,
        solver: Arc<dyn crate::imaging::solver::ImagingSolver>,
    ) -> Self {
        if let Some(imaging) = &self.imaging {
            imaging.set_solver(solver, self.session.clone(), self.live.clone());
        }
        self
    }

    /// The focal length, in millimetres, that sizes a solve's field until a
    /// scale is kept (032). Call after `with_imaging`; a value that is not
    /// above 0 is ignored.
    pub fn with_focal_length_mm(self, mm: f64) -> Self {
        if let Some(imaging) = &self.imaging {
            imaging.set_focal_length_mm(mm);
        }
        self
    }

    /// The telescope's aperture, in millimetres, which the collimation check
    /// needs beside the focal length. Call after `with_imaging`; a value that
    /// is not above 0 is ignored.
    pub fn with_aperture_mm(self, mm: f64) -> Self {
        if let Some(imaging) = &self.imaging {
            imaging.set_aperture_mm(mm);
        }
        self
    }

    /// Session motion controller, present alongside live solving.
    pub fn goto(&self) -> Option<Arc<crate::goto::GoTo>> {
        self.goto.clone()
    }

    /// The finder camera's focus aid (051).
    pub fn finder_focus(&self) -> Arc<crate::finder_focus::FinderFocus> {
        self.finder_focus.clone()
    }

    /// Live reports and preview history for stream and calibration consumers.
    pub fn live(&self) -> Option<Arc<Live>> {
        self.live.clone()
    }

    /// A count that every Stop of the observer has raised.
    pub(crate) fn observer_stops(&self) -> u64 {
        self.observer_stops.load(Ordering::SeqCst)
    }

    pub(crate) fn limit_move(&self) -> Result<(), String> {
        self.move_limit.lock().unwrap().accept(self.clock.now())
    }

    /// Configure MCP on the console's bound address. The default enables it on localhost.
    /// The allowed host names are kept unchanged.
    pub fn with_mcp(mut self, config: crate::mcp::McpConfig) -> Self {
        self.mcp = config;
        self
    }

    /// Write moving and stopping MCP calls to this sink; defaults to stderr.
    pub fn with_call_log(mut self, writer: impl Write + Send + 'static) -> Self {
        self.call_log = Arc::new(Mutex::new(Box::new(writer)));
        self
    }

    pub(crate) fn log_call(
        &self,
        tool: &str,
        arguments: &serde_json::Value,
        result: Result<&serde_json::Value, &str>,
    ) {
        let result = match result {
            Ok(value) => value.to_string(),
            Err(reason) => format!("error: {reason}"),
        };
        let line = format!("mcp {tool} {arguments} -> {result}\n");
        let mut writer = self.call_log.lock().unwrap();
        let _ = writer.write_all(line.as_bytes());
        let _ = writer.flush();
    }

    /// Allow these DNS names for same-origin writes and `/mcp`, besides IPs and localhost.
    /// Names have no scheme or port; matching is case insensitive and exact.
    pub fn with_allowed_hosts(mut self, hosts: impl IntoIterator<Item = String>) -> Self {
        self.allowed_hosts = Arc::new(hosts.into_iter().collect());
        self
    }
}

/// Checked before either write route extracts its body (RFC 6454 sections 5 and 7).
/// No Origin is allowed for non-browser clients; browser writes also need a trusted Host
/// to prevent DNS rebinding. Forwarded headers cannot override the request's origin.
pub(crate) struct SessionWrite;

impl FromRequestParts<AppState> for SessionWrite {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, ApiError> {
        check_origin(parts, &state.allowed_hosts)?;
        Ok(Self)
    }
}

/// The existing write-origin policy, also used before MCP dispatch.
pub(crate) fn check_origin(parts: &Parts, allowed_hosts: &[String]) -> Result<(), ApiError> {
    let denied = || {
        ApiError::new(
            StatusCode::FORBIDDEN,
            "writes require the console's own origin and an allowed host",
        )
    };
    let mut origins = parts.headers.get_all(header::ORIGIN).iter();
    let Some(origin) = origins.next() else {
        return Ok(());
    };
    if origins.next().is_some() {
        return Err(denied());
    }
    let origin = origin.to_str().map_err(|_| denied())?;
    let origin_uri: Uri = origin.parse().map_err(|_| denied())?;
    let scheme = parts.uri.scheme_str().unwrap_or("http");
    let origin_authority = origin_uri.authority().ok_or_else(denied)?;
    // An Origin is only a scheme and authority, never a path, query or user info.
    if origin_uri.scheme_str() != Some(scheme)
        || !origin.eq_ignore_ascii_case(&format!("{scheme}://{origin_authority}"))
        || origin_authority.as_str().contains('@')
    {
        return Err(denied());
    }
    let host = request_host(parts).ok_or_else(denied)?;
    let default_port = match scheme {
        "http" => 80,
        "https" => 443,
        _ => return Err(denied()),
    };
    let port = |authority: &Authority| authority_port(authority, default_port);
    if !host.host().eq_ignore_ascii_case(origin_authority.host())
        || port(&host).is_none()
        || port(&host) != port(origin_authority)
    {
        return Err(denied());
    }
    if !host_allowed(parts, allowed_hosts) {
        return Err(denied());
    }
    Ok(())
}

fn authority_port(authority: &Authority, default_port: u16) -> Option<u16> {
    // Authority::port() also returns None for an invalid explicit port.
    let suffix = &authority.as_str()[authority.host().len()..];
    if suffix.is_empty() {
        Some(default_port)
    } else {
        suffix.strip_prefix(':')?.parse().ok()
    }
}

fn request_host(parts: &Parts) -> Option<Authority> {
    let mut hosts = parts.headers.get_all(header::HOST).iter();
    let host: Authority = hosts.next()?.to_str().ok()?.parse().ok()?;
    if hosts.next().is_some() || host.as_str().contains('@') || authority_port(&host, 80).is_none()
    {
        return None;
    }
    Some(host)
}

/// Exact, ASCII case-insensitive DNS names; literals and localhost need no listing.
pub(crate) fn host_allowed(parts: &Parts, allowed_hosts: &[String]) -> bool {
    let Some(host) = request_host(parts) else {
        return false;
    };
    let name = host.host();
    let ip = name.trim_start_matches('[').trim_end_matches(']');
    ip.parse::<std::net::IpAddr>().is_ok()
        || name.eq_ignore_ascii_case("localhost")
        || allowed_hosts
            .iter()
            .any(|allowed| name.eq_ignore_ascii_case(allowed))
}

/// The console's routes, behind the console token's gate (056).
pub fn router(state: AppState) -> Router {
    console_routes(state.clone()).layer(axum::middleware::from_fn_with_state(
        state,
        crate::pairing::gate,
    ))
}

fn console_routes(state: AppState) -> Router {
    let mut routes = crate::pairing::routes(&state)
        .route("/api/health", get(health))
        .route("/api/samples", get(list_samples))
        .route("/api/samples/{name}", get(sample_file))
        .route("/api/samples/{name}/thumb", get(sample_thumb))
        .route(
            "/api/solve",
            post(solve).layer(DefaultBodyLimit::max(SOLVE_BODY_LIMIT)),
        )
        .route("/api/similar", get(similar))
        .route("/api/targets", get(search_targets))
        .route("/api/session", get(get_session).put(put_session))
        .route("/api/mcp", get(get_mcp))
        .route("/api/goto", post(start_goto))
        .route("/api/goto/cable-free", post(cable_free))
        .route("/api/track", post(set_track))
        .route("/api/record", post(set_record))
        .route("/api/record/raw", post(record_raw))
        .route("/api/stop", post(stop_mount))
        .route("/api/model/second-sync", post(second_sync))
        .route("/api/model/reset", post(reset_model))
        .route("/api/aim", post(set_aim).delete(reset_aim))
        .route("/api/live", get(live_stream))
        .route("/api/live/preview.jpg", get(live_preview))
        .route("/api/sim", any(api_not_found))
        .route("/api/sim/{*rest}", any(api_not_found))
        .route("/api/{*rest}", get(api_not_found))
        .fallback(get(page));
    if state.simulation.is_some() {
        routes = routes
            .route("/api/sim/telescope", get(sim_telescope).post(sim_push))
            .route("/api/sim/frames", post(sim_frames))
            .route("/api/sim/focus", get(sim_focus).post(sim_set_focus))
            .route(
                "/api/sim/collimation",
                get(sim_collimation).post(sim_set_collimation),
            )
            .route(
                "/api/sim/finder-focus",
                get(sim_finder_focus).post(sim_set_finder_focus),
            )
            .route(
                "/api/sim/ring-screws",
                get(sim_screws).post(sim_turn_screws),
            )
            .route("/api/sim/light-path", get(sim_light).post(sim_set_light))
            .route("/api/sim/mount/power-cycle", post(sim_power_cycle))
            .route("/api/sim/answers", get(sim_answers).post(sim_set_answers));
    }
    if state.mcp.enabled {
        routes = routes.merge(
            Router::new()
                .route_service("/mcp", crate::mcp::service(state.clone()))
                .layer(axum::middleware::from_fn_with_state(
                    state.clone(),
                    crate::mcp::door::door,
                )),
        );
    }
    routes = routes.merge(crate::imaging::routes::routes());
    routes = routes.merge(crate::finder_focus::routes());
    routes = routes.merge(crate::status::routes());
    routes = routes.merge(crate::nudge::routes());
    routes = routes.merge(crate::centre::routes());
    routes = routes.merge(crate::overrides::routes());
    routes = routes.merge(crate::setup::routes());
    routes = routes.merge(crate::activity::routes());
    routes = routes.merge(crate::accessories::routes::routes());
    routes.with_state(state)
}

async fn live_stream(State(state): State<AppState>) -> Result<impl IntoResponse, ApiError> {
    let receiver = state
        .live
        .as_ref()
        .ok_or_else(|| ApiError::new(StatusCode::NOT_FOUND, "no live loop"))?
        .subscribe();
    let stream = futures_util::stream::unfold(receiver, |mut receiver| async move {
        loop {
            match receiver.recv().await {
                Ok(report) => {
                    let event = Event::default()
                        .event("live")
                        .json_data(report)
                        .expect("finite live report");
                    return Some((Ok::<_, Infallible>(event), receiver));
                }
                Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => continue,
                Err(tokio::sync::broadcast::error::RecvError::Closed) => return None,
            }
        }
    });
    Ok(Sse::new(stream).keep_alive(KeepAlive::new().interval(Duration::from_secs(15))))
}

#[derive(Deserialize)]
struct PreviewQuery {
    seq: u64,
}
async fn live_preview(
    State(state): State<AppState>,
    Query(query): Query<PreviewQuery>,
) -> Result<impl IntoResponse, ApiError> {
    let preview = state
        .live
        .as_ref()
        .and_then(|live| live.preview(query.seq))
        .ok_or_else(|| {
            ApiError::new(
                StatusCode::NOT_FOUND,
                "the console no longer holds that preview",
            )
        })?;
    Ok(([(header::CONTENT_TYPE, "image/jpeg")], preview.jpeg))
}

async fn sim_telescope(State(state): State<AppState>, _write: SessionWrite) -> Json<Telescope> {
    Json(
        state
            .simulator()
            .expect("simulate route")
            .telescope()
            .into(),
    )
}

async fn sim_power_cycle(
    State(state): State<AppState>,
    _write: SessionWrite,
) -> Result<Json<serde_json::Value>, ApiError> {
    power_cycle(&state).await.map(Json)
}

pub(crate) async fn power_cycle(state: &AppState) -> Result<serde_json::Value, ApiError> {
    state
        .simulator()
        .expect("simulate route")
        .mount()
        .ok_or_else(|| ApiError::new(StatusCode::CONFLICT, "no mount is connected"))?
        .power_cycle_reported();
    let mut mount = state
        .link
        .as_ref()
        .and_then(|link| link.mount())
        .ok_or_else(|| ApiError::new(StatusCode::CONFLICT, "no mount is connected"))?;
    let mut counts = [0; 2];
    for (count, axis) in counts.iter_mut().zip([
        scope_link::proto::Axis::Azimuth,
        scope_link::proto::Axis::Altitude,
    ]) {
        *count = mount
            .axis_state(axis)
            .await
            .map_err(|error| ApiError::new(StatusCode::BAD_GATEWAY, error.message()))?
            .position;
    }
    Ok(serde_json::json!({"counts": counts}))
}
async fn sim_push(
    State(state): State<AppState>,
    _write: SessionWrite,
    push: Result<Json<Push>, JsonRejection>,
) -> Result<Json<Telescope>, ApiError> {
    push_telescope(&state, sim_json(push)?).map(Json)
}

pub(crate) fn push_telescope(state: &AppState, push: Push) -> Result<Telescope, ApiError> {
    let sim = state.simulator().expect("simulate route");
    push.apply(&sim, &state.db).map_err(ApiError::bad_request)?;
    Ok(sim.telescope().into())
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct FramesControl {
    running: bool,
}
async fn sim_frames(
    State(state): State<AppState>,
    _write: SessionWrite,
    control: Result<Json<FramesControl>, JsonRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let running = sim_json(control)?.running;
    let sim = state.simulator().expect("simulate route");
    if running {
        sim.start_frames();
    } else {
        sim.stop_frames();
    }
    Ok(Json(serde_json::json!({"running":running})))
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct FocusControl {
    focus_error: f64,
}
async fn sim_focus(State(state): State<AppState>, _write: SessionWrite) -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "focus_error": state.simulator().expect("simulate route").focus_error()
    }))
}
async fn sim_set_focus(
    State(state): State<AppState>,
    _write: SessionWrite,
    control: Result<Json<FocusControl>, JsonRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    set_imaging_focus(&state, sim_json(control)?).map(Json)
}

pub(crate) fn set_imaging_focus(
    state: &AppState,
    control: FocusControl,
) -> Result<serde_json::Value, ApiError> {
    let focus_error = control.focus_error;
    let sim = state.simulator().expect("simulate route");
    if !(-100.0..=100.0).contains(&focus_error) {
        return Err(ApiError::bad_request(
            "focus_error must be a number from -100 to 100",
        ));
    }
    sim.set_focus_error(focus_error);
    Ok(serde_json::json!({"focus_error": sim.focus_error()}))
}

/// A number that is there: `null` is refused, not taken for a missing key.
fn number<'de, D: serde::Deserializer<'de>>(value: D) -> Result<Option<f64>, D::Error> {
    f64::deserialize(value).map(Some)
}

/// `{on: false}`, or `on` true with all seven numbers of the ring.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct CollimationControl {
    on: bool,
    #[serde(default, deserialize_with = "number")]
    star_x_mm: Option<f64>,
    #[serde(default, deserialize_with = "number")]
    star_y_mm: Option<f64>,
    #[serde(default, deserialize_with = "number")]
    axis_x_mm: Option<f64>,
    #[serde(default, deserialize_with = "number")]
    axis_y_mm: Option<f64>,
    #[serde(default, deserialize_with = "number")]
    across_mm: Option<f64>,
    #[serde(default, deserialize_with = "number")]
    shade: Option<f64>,
    #[serde(default, deserialize_with = "number")]
    shadow_x: Option<f64>,
}

impl CollimationControl {
    fn ring(&self) -> Result<Option<simulator::CollimationRing>, ApiError> {
        let fields = [
            ("star_x_mm", self.star_x_mm, 12.0),
            ("star_y_mm", self.star_y_mm, 12.0),
            ("axis_x_mm", self.axis_x_mm, 12.0),
            ("axis_y_mm", self.axis_y_mm, 12.0),
            ("across_mm", self.across_mm, 3.0),
            ("shade", self.shade, 0.5),
            ("shadow_x", self.shadow_x, 0.1),
        ];
        if !self.on {
            return match fields.iter().all(|(_, value, _)| value.is_none()) {
                true => Ok(None),
                false => Err(ApiError::bad_request("with on false, send nothing else")),
            };
        }
        let mut values = [0.0; 7];
        for (slot, (name, value, limit)) in values.iter_mut().zip(fields) {
            *slot = value
                .filter(|value| (-limit..=limit).contains(value))
                .ok_or_else(|| {
                    ApiError::bad_request(format!(
                        "{name} must be a number from -{limit} to {limit}"
                    ))
                })?;
        }
        let [star_x_mm, star_y_mm, axis_x_mm, axis_y_mm, across_mm, shade, shadow_x] = values;
        Ok(Some(simulator::CollimationRing {
            star_x_mm,
            star_y_mm,
            axis_x_mm,
            axis_y_mm,
            across_mm,
            shade,
            shadow_x,
        }))
    }
}

fn collimation_view(sim: &simulator::Simulator) -> serde_json::Value {
    match sim.collimation() {
        None => serde_json::json!({"on": false}),
        Some(ring) => serde_json::json!({
            "on": true,
            "star_x_mm": ring.star_x_mm,
            "star_y_mm": ring.star_y_mm,
            "axis_x_mm": ring.axis_x_mm,
            "axis_y_mm": ring.axis_y_mm,
            "across_mm": ring.across_mm,
            "shade": ring.shade,
            "shadow_x": ring.shadow_x,
        }),
    }
}

async fn sim_collimation(
    State(state): State<AppState>,
    _write: SessionWrite,
) -> Json<serde_json::Value> {
    Json(collimation_view(
        &state.simulator().expect("simulate route"),
    ))
}

async fn sim_set_collimation(
    State(state): State<AppState>,
    _write: SessionWrite,
    control: Result<Json<CollimationControl>, JsonRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let ring = sim_json(control)?.ring()?;
    let sim = state.simulator().expect("simulate route");
    sim.set_collimation(ring);
    Ok(Json(collimation_view(&sim)))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct FinderFocusControl {
    focus_error: f64,
}

async fn sim_finder_focus(
    State(state): State<AppState>,
    _write: SessionWrite,
) -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "focus_error": state.simulator().expect("simulate route").finder_focus_error()
    }))
}

async fn sim_set_finder_focus(
    State(state): State<AppState>,
    _write: SessionWrite,
    control: Result<Json<FinderFocusControl>, JsonRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    set_finder_focus(&state, sim_json(control)?).map(Json)
}

pub(crate) fn set_finder_focus(
    state: &AppState,
    control: FinderFocusControl,
) -> Result<serde_json::Value, ApiError> {
    if !(-100.0..=100.0).contains(&control.focus_error) {
        return Err(ApiError::bad_request(
            "focus_error must be a number from -100 to 100",
        ));
    }
    let sim = state.simulator().expect("simulate route");
    sim.set_finder_focus_error(control.focus_error);
    Ok(serde_json::json!({"focus_error": sim.finder_focus_error()}))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct RingScrews {
    eyepiece_px: ScrewPixel,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ScrewPixel {
    x: f64,
    y: f64,
}

fn screws_view(sim: &simulator::Simulator) -> serde_json::Value {
    let (x, y) = sim.optics().eyepiece_px;
    serde_json::json!({"eyepiece_px": {"x": x, "y": y}})
}

async fn sim_screws(
    State(state): State<AppState>,
    _write: SessionWrite,
) -> Json<serde_json::Value> {
    Json(screws_view(&state.simulator().expect("simulate route")))
}

async fn sim_turn_screws(
    State(state): State<AppState>,
    _write: SessionWrite,
    control: Result<Json<RingScrews>, JsonRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    turn_screws(&state, sim_json(control)?).map(Json)
}

pub(crate) fn turn_screws(
    state: &AppState,
    control: RingScrews,
) -> Result<serde_json::Value, ApiError> {
    let ScrewPixel { x, y } = control.eyepiece_px;
    if !x.is_finite() || !y.is_finite() {
        return Err(ApiError::bad_request("eyepiece_px must be a finite pixel"));
    }
    let sim = state.simulator().expect("simulate route");
    sim.turn_ring_screws((x, y));
    Ok(screws_view(&sim))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct LightControl {
    cover: bool,
    flat_panel: Option<PanelControl>,
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct PanelControl {
    electrons_per_s: f64,
    colour: [f64; 3],
}

fn light_view(sim: &simulator::Simulator) -> serde_json::Value {
    let path = sim.light_path();
    let panel = path.flat_panel.map(|panel| PanelControl {
        electrons_per_s: panel.electrons_per_s,
        colour: panel.colour,
    });
    serde_json::json!({"cover": path.cover, "flat_panel": panel})
}

async fn sim_light(State(state): State<AppState>, _write: SessionWrite) -> Json<serde_json::Value> {
    Json(light_view(&state.simulator().expect("simulate route")))
}

async fn sim_set_light(
    State(state): State<AppState>,
    _write: SessionWrite,
    control: Result<Json<LightControl>, JsonRejection>,
) -> Result<Json<serde_json::Value>, ApiError> {
    set_light(&state, sim_json(control)?).map(Json)
}

pub(crate) fn set_light(
    state: &AppState,
    control: LightControl,
) -> Result<serde_json::Value, ApiError> {
    if control.flat_panel.as_ref().is_some_and(|panel| {
        !panel.electrons_per_s.is_finite()
            || panel.electrons_per_s < 0.0
            || panel.colour.iter().any(|c| !c.is_finite() || *c < 0.0)
    }) {
        return Err(ApiError::bad_request(
            "flat_panel needs electrons_per_s and colour, finite and not negative",
        ));
    }
    let sim = state.simulator().expect("simulate route");
    sim.set_light_path(simulator::LightPath {
        cover: control.cover,
        flat_panel: control.flat_panel.map(|panel| simulator::FlatPanel {
            electrons_per_s: panel.electrons_per_s,
            colour: panel.colour,
        }),
        ..sim.light_path()
    });
    Ok(light_view(&sim))
}

async fn sim_answers(State(state): State<AppState>, _write: SessionWrite) -> Json<Answers> {
    Json(state.simulation.as_ref().expect("simulate route").answers())
}

async fn sim_set_answers(
    State(state): State<AppState>,
    _write: SessionWrite,
    control: Result<Json<Answers>, JsonRejection>,
) -> Result<Json<Answers>, ApiError> {
    let answers = sim_json(control)?;
    let simulation = state.simulation.as_ref().expect("simulate route");
    simulation
        .set_answers(answers)
        .map(Json)
        .map_err(|error| ApiError::new(StatusCode::CONFLICT, error))
}

pub(crate) fn sim_json<T>(result: Result<Json<T>, JsonRejection>) -> Result<T, ApiError> {
    result.map(|Json(value)| value).map_err(|error| {
        ApiError::new(
            if error.status() == StatusCode::UNPROCESSABLE_ENTITY {
                StatusCode::BAD_REQUEST
            } else {
                error.status()
            },
            error.body_text(),
        )
    })
}

/// Run-only attribution, serialized only while its motion is active.
#[derive(Clone, Serialize)]
pub(crate) struct Motion {
    by: &'static str,
    tool: &'static str,
    pub(crate) since: f64,
}

/// The page's answer to a second sync while Track is on (067).
pub(crate) const TRACK_ON: &str = "Track is on: turn Track off first";

fn track_on(state: &AppState) -> bool {
    state
        .session
        .snapshot(state.clock.now())
        .track
        .as_ref()
        .is_some_and(|track| track.state != "off")
}

/// Refusals knowable before a start, shared with MCP setup advisories.
/// The actual start checks again while holding the motion lock.
pub(crate) fn motion_refusal(
    state: &AppState,
    by: &'static str,
    tool: &'static str,
) -> Option<ApiError> {
    if by != "plan" {
        if let Some(plan) = state.imaging_plan() {
            let track = matches!((by, tool), ("page", "track") | ("mcp", "set_tracking"));
            if plan.active() && !(track && plan.waiting_for_track()) {
                return Some(ApiError::new(
                    StatusCode::CONFLICT,
                    "an imaging plan is running: stop it first",
                ));
            }
        }
    }
    if by == "mcp"
        && matches!(tool, "goto_target" | "goto_axis_position" | "move_axis")
        && state
            .session
            .snapshot(state.clock.now())
            .track
            .as_ref()
            .is_some_and(|t| t.state != "off")
    {
        return Some(ApiError::new(StatusCode::CONFLICT, "Track is on"));
    }
    if by == "page" && tool == "second_sync" && track_on(state) {
        return Some(ApiError::new(StatusCode::CONFLICT, TRACK_ON));
    }
    // Reserve the whole direct move, including a zero rate or a Stop whose
    // watcher has not finished yet. Telemetry alone may already report rest.
    let direct_move_running = state
        .axis_move
        .lock()
        .unwrap()
        .as_ref()
        .is_some_and(|m| m.state == "moving");
    if by == "mcp" && matches!(tool, "set_tracking" | "start_imaging_run") && direct_move_running {
        return Some(ApiError::new(
            StatusCode::CONFLICT,
            "a direct axis move is running",
        ));
    }
    if matches!(
        tool,
        "goto"
            | "second_sync"
            | "goto_target"
            | "goto_axis_position"
            | "move_axis"
            | "nudge"
            | "centre"
            | "track"
    ) && direct_move_running
    {
        return Some(ApiError::new(
            StatusCode::CONFLICT,
            "the mount is already moving",
        ));
    }
    None
}

/// Serialize starts and session reads together: attribution precedes motion and
/// a refusal restores the previous owner without exposing a partial start.
pub(crate) async fn start_motion<F, Fut>(
    state: &AppState,
    by: &'static str,
    tool: &'static str,
    start: F,
) -> Result<(), ApiError>
where
    F: FnOnce() -> Fut,
    Fut: Future<Output = Result<(), ApiError>>,
{
    let mut record = state.motion.lock().await;
    if let Some(error) = motion_refusal(state, by, tool) {
        return Err(error);
    }
    let previous = record.replace(Motion {
        by,
        tool,
        since: state.clock.now(),
    });
    if let Err(error) = start().await {
        *record = previous;
        return Err(error);
    }
    Ok(())
}

#[derive(Serialize)]
pub(crate) struct SessionResponse {
    #[serde(flatten)]
    pub(crate) session: SessionView,
    #[serde(skip_serializing_if = "Option::is_none")]
    recording: Option<crate::recording::RecordingView>,
    /// The imaging camera's view, whenever the console was built with imaging
    /// (031).
    #[serde(skip_serializing_if = "Option::is_none")]
    imaging: Option<crate::imaging::ImagingView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    goto: Option<crate::goto::Progress>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) goto_refusal: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    motion: Option<Motion>,
    #[serde(skip_serializing_if = "Option::is_none")]
    axis_move: Option<crate::mcp::guard::Progress>,
    #[serde(skip_serializing_if = "Option::is_none")]
    mount_sky: Option<crate::mount_sky::MountSkyView>,
}
async fn get_mcp(State(state): State<AppState>) -> Json<crate::mcp::McpStatus> {
    Json(state.mcp.status(&state.allowed_hosts))
}

async fn get_session(State(state): State<AppState>) -> Json<SessionResponse> {
    Json(session_response(&state).await)
}

pub(crate) async fn session_response(state: &AppState) -> SessionResponse {
    let record = state.motion.lock().await;
    let session = state.session.snapshot(state.clock.now());
    let goto_refusal = if session
        .track
        .as_ref()
        .is_some_and(|track| track.state != "off")
    {
        None
    } else if session.mount.as_ref().is_some_and(|m| m.connected) {
        match &state.goto {
            Some(goto) => goto.refusal().await,
            None => None,
        }
    } else {
        None
    };
    let mut goto = state.goto.as_ref().and_then(|g| g.progress());
    if let Some(destination) = goto.as_mut().and_then(|g| g.destination.as_mut()) {
        destination.to_go_deg = session
            .mount
            .as_ref()
            .and_then(|mount| mount.counted.as_ref())
            .map(|counted| {
                crate::model::separation(
                    counted.az_deg,
                    counted.alt_deg,
                    destination.az_deg,
                    destination.alt_deg,
                )
            });
    }
    let axis_move = state.axis_move.lock().unwrap().clone();
    let running = motion_running(axis_move.as_ref(), goto.as_ref(), &session);
    SessionResponse {
        recording: state.recordings.as_ref().and_then(|r| r.view()),
        session,
        imaging: state.imaging.as_ref().map(|imaging| imaging.view()),
        goto,
        goto_refusal,
        motion: record.clone().filter(|_| running),
        axis_move,
        mount_sky: state.mount_sky.as_ref().map(|sky| sky.view()),
    }
}
pub(crate) fn motion_running(
    axis_move: Option<&crate::mcp::guard::Progress>,
    goto: Option<&crate::goto::Progress>,
    session: &SessionView,
) -> bool {
    axis_move.is_some_and(|m| m.state == "moving")
        || goto.is_some_and(|g| matches!(g.state, "slewing" | "solving" | "correcting"))
        || session
            .track
            .as_ref()
            .is_some_and(|t| matches!(t.state, "armed" | "tracking" | "keyhole_wait"))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RawEdit {
    frames: u8,
}
async fn record_raw(
    State(state): State<AppState>,
    _write: SessionWrite,
    edit: Result<Json<RawEdit>, JsonRejection>,
) -> Result<Json<SessionResponse>, ApiError> {
    let frames = sim_json(edit)?.frames;
    if !(1..=MAX_RAW_FRAMES).contains(&frames) {
        return Err(ApiError::new(
            StatusCode::BAD_REQUEST,
            "frames must be a whole number from 1 to 10",
        ));
    }
    let recorder = state.recordings.as_ref().ok_or_else(|| {
        ApiError::new(
            StatusCode::CONFLICT,
            "this console has no recordings folder",
        )
    })?;
    let shared = state.clone();
    let moving = Arc::new(move || {
        let session = shared.session.snapshot(shared.clock.now());
        let goto = shared.goto.as_ref().and_then(|g| g.progress());
        let axis_move = shared.axis_move.lock().unwrap();
        motion_running(axis_move.as_ref(), goto.as_ref(), &session)
            || session.mount.as_ref().is_some_and(|m| m.moving)
    });
    recorder
        .request_raw(frames, state.link().and_then(|link| link.raw()), moving)
        .map_err(|reason| {
            ApiError::new(
                StatusCode::CONFLICT,
                match reason {
                    RawRefusal::NotRecording => "start a recording first",
                    RawRefusal::Busy => "raw frames are already being saved",
                    RawRefusal::Moving => "wait until the mount is still",
                    RawRefusal::NotConnected => "the scope node is not connected",
                },
            )
        })?;
    Ok(get_session(State(state)).await)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RecordEdit {
    on: bool,
}
async fn set_record(
    State(state): State<AppState>,
    _write: SessionWrite,
    edit: Result<Json<RecordEdit>, JsonRejection>,
) -> Result<Json<SessionResponse>, ApiError> {
    if sim_json(edit)?.on {
        let recorder = state.recordings.as_ref().ok_or_else(|| {
            ApiError::new(
                StatusCode::CONFLICT,
                "this console has no recordings folder",
            )
        })?;
        let (link, live) = state
            .link
            .as_ref()
            .zip(state.live.as_ref())
            .ok_or_else(|| ApiError::new(StatusCode::CONFLICT, "this console has no live link"))?;
        recorder
            .start(Sources {
                frames: link.frames(),
                status: link.status(),
                reports: live.subscribe(),
                clock: state.clock.clone(),
                session: state.session.clone(),
            })
            .map_err(|error| ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, error.to_string()))?;
    } else if let Some(recorder) = &state.recordings {
        recorder.stop();
    }
    Ok(get_session(State(state)).await)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct TrackEdit {
    on: bool,
    #[serde(default)]
    here: bool,
}
async fn set_track(
    State(state): State<AppState>,
    _write: SessionWrite,
    edit: Result<Json<TrackEdit>, JsonRejection>,
) -> Result<Json<SessionResponse>, ApiError> {
    let edit = sim_json(edit)?;
    if edit.on && edit.here {
        start_motion(&state, "page", "track", || start_tracking_here(&state)).await?;
    } else if edit.on {
        start_motion(&state, "page", "track", || start_tracking(&state)).await?;
    } else {
        let _ = stop_mount(State(state.clone())).await;
    }
    Ok(get_session(State(state)).await)
}

async fn start_goto(
    State(state): State<AppState>,
    _write: SessionWrite,
) -> Result<Json<serde_json::Value>, ApiError> {
    if track_on(&state) {
        start_motion(&state, "page", "track", || start_tracking(&state)).await?;
    } else {
        start_motion(&state, "page", "goto", || goto_target(&state)).await?;
    }
    Ok(Json(serde_json::json!({"started": true})))
}

/// The observer has looked: the cables are free (106). Track that is on or about
/// to begin, and a direct move under way, count as moving the mount.
async fn cable_free(
    State(state): State<AppState>,
    _write: SessionWrite,
) -> Result<Json<SessionResponse>, ApiError> {
    {
        // Held so that no move begins meanwhile.
        let _motion = state.motion.lock().await;
        let direct_move_running = state
            .axis_move
            .lock()
            .unwrap()
            .as_ref()
            .is_some_and(|m| m.state == "moving");
        if direct_move_running || track_on(&state) {
            return Err(ApiError::new(
                StatusCode::CONFLICT,
                "the mount is already moving",
            ));
        }
        let goto = state
            .goto
            .clone()
            .ok_or_else(|| ApiError::new(StatusCode::CONFLICT, "no mount is connected"))?;
        goto.cable_free()
            .await
            .map_err(|reason| ApiError::new(StatusCode::CONFLICT, reason))?;
    }
    Ok(get_session(State(state)).await)
}

pub(crate) async fn goto_target(state: &AppState) -> Result<(), ApiError> {
    let goto = state
        .goto
        .as_ref()
        .ok_or_else(|| ApiError::new(StatusCode::CONFLICT, "no mount is connected"))?;
    goto.start()
        .await
        .map_err(|reason| ApiError::new(StatusCode::CONFLICT, reason))
}

pub(crate) async fn start_tracking(state: &AppState) -> Result<(), ApiError> {
    track(state, false, None).await
}

/// Hold the latest live pointing, refusing an active imaging run before Track's guards.
pub(crate) async fn start_tracking_here(state: &AppState) -> Result<(), ApiError> {
    start_tracking_here_decided(state, None).await
}

/// [`start_tracking_here`] for a start decided at an earlier Track generation
/// ([`Session::start_tracking_decided`]).
pub(crate) async fn start_tracking_here_decided(
    state: &AppState,
    decided: Option<u64>,
) -> Result<(), ApiError> {
    if state
        .imaging_runner()
        .and_then(|runner| runner.view())
        .is_some_and(|run| run.state != "ended")
    {
        return Err(ApiError::new(
            StatusCode::CONFLICT,
            "an imaging run is already running",
        ));
    }
    track(state, true, decided).await
}

/// The shared Track entry point for a selected target or a live pointing's place.
async fn track(state: &AppState, here: bool, decided: Option<u64>) -> Result<(), ApiError> {
    let link = state
        .link
        .clone()
        .ok_or_else(|| ApiError::new(StatusCode::CONFLICT, "no mount is connected"))?;
    let goto = state
        .goto
        .clone()
        .ok_or_else(|| ApiError::new(StatusCode::CONFLICT, "no mount is connected"))?;
    state
        .session
        .start_tracking_decided(state.clock.clone(), link, goto, here, decided)
        .await
        .map_err(|reason| ApiError::new(StatusCode::CONFLICT, reason))
}

async fn second_sync(
    State(state): State<AppState>,
    _write: SessionWrite,
) -> Result<Json<serde_json::Value>, ApiError> {
    start_second_sync(&state, "page").await?;
    Ok(Json(serde_json::json!({"started": true})))
}

/// Start the page's second sync and retain only this run's terminal reason.
pub(crate) async fn start_second_sync(state: &AppState, by: &'static str) -> Result<(), ApiError> {
    start_motion(state, by, "second_sync", || async {
        let goto = state
            .goto
            .as_ref()
            .ok_or_else(|| ApiError::new(StatusCode::CONFLICT, "no mount is connected"))?;
        goto.second_sync()
            .await
            .map_err(|reason| ApiError::new(StatusCode::CONFLICT, reason))
    })
    .await?;
    let mut second = state.second_sync.lock().expect("second sync");
    if let Some(watch) = second.watch.take() {
        watch.abort();
    }
    second.reason = None;
    let kept = Arc::downgrade(&state.second_sync);
    let goto = Arc::downgrade(state.goto.as_ref().expect("second sync started"));
    second.watch = Some(tokio::spawn(async move {
        loop {
            // Weak references let dropping the console cancel the watch as well.
            let progress = goto.upgrade().and_then(|goto| goto.progress());
            let Some(progress) = progress else { return };
            if matches!(progress.state, "done" | "failed" | "halted") {
                if let Some(kept) = kept.upgrade() {
                    kept.lock().expect("second sync").reason = match progress.state {
                        "failed" => Some(format!(
                            "The second sync failed: {}",
                            progress.reason.as_deref().unwrap_or_default()
                        )),
                        "halted" => Some(format!(
                            "The second sync was halted: {}",
                            progress.reason.as_deref().unwrap_or_default()
                        )),
                        _ => None,
                    };
                }
                return;
            }
            tokio::time::sleep(Duration::from_secs(1)).await;
        }
    }));
    Ok(())
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum ModelPart {
    Night,
    Fixed,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ModelReset {
    what: ModelPart,
}

async fn reset_model(
    State(state): State<AppState>,
    _write: SessionWrite,
    reset: Result<Json<ModelReset>, JsonRejection>,
) -> Result<Json<SessionView>, ApiError> {
    let Json(reset) = reset.map_err(|error| {
        ApiError::new(
            if error.status() == StatusCode::UNPROCESSABLE_ENTITY {
                StatusCode::BAD_REQUEST
            } else {
                error.status()
            },
            error.body_text(),
        )
    })?;
    state
        .session
        .reset_model(matches!(reset.what, ModelPart::Fixed), state.clock.now())
        .map(Json)
        .map_err(session_error)
}
// Intentionally no SessionWrite and no body extractor: stopping is accepted
// from every origin, even while another route is waiting on a solve.
async fn stop_mount(State(state): State<AppState>) -> Json<serde_json::Value> {
    Json(stop(&state).await)
}

/// The console's Stop: the plan, when there is one, marks it after the halt's
/// first poll (092 FR-002); the answer is the halt's. Focusing asks for Track no
/// more after it (103 FR-004).
pub(crate) async fn stop(state: &AppState) -> serde_json::Value {
    // Counted before anything halts, so that an ask decided earlier is seen to
    // be, and again once Track is off, so that a look at Track made in between
    // does not take it for one wanted after this Stop.
    state.observer_stops.fetch_add(1, Ordering::SeqCst);
    let answer = match state.imaging_plan() {
        Some(plan) => plan.observer_stop(halt(state)).await,
        None => halt(state).await,
    };
    state.observer_stops.fetch_add(1, Ordering::SeqCst);
    if let Some(imaging) = state.imaging() {
        imaging.stop_focus_follow();
    }
    answer
}

/// Halt motion for a run or plan without marking an observer's Stop.
pub(crate) async fn halt(state: &AppState) -> serde_json::Value {
    // Neither side waits for the other: a GoTo is cancelled and the first attempt
    // sent even while tracking is still finishing.
    let (_, acknowledged) = tokio::join!(state.session.stop_tracking(), async {
        match (&state.goto, &state.link) {
            (Some(goto), _) => goto.stop().await,
            (None, Some(link)) => {
                link.clone()
                    .stop_until_acknowledged(None, stop_deadline())
                    .await
            }
            (None, None) => true,
        }
    });
    serde_json::json!({"stopped": true, "acknowledged": acknowledged})
}

async fn put_session(
    State(state): State<AppState>,
    _write: SessionWrite,
    edit: Result<Json<SessionEdit>, JsonRejection>,
) -> Result<Json<SessionView>, ApiError> {
    let Json(edit) = edit.map_err(session_edit_error)?;
    edit_session(&state, edit).map(Json)
}

pub(crate) fn session_edit_error(error: JsonRejection) -> ApiError {
    let status = if error.status() == StatusCode::UNPROCESSABLE_ENTITY {
        StatusCode::BAD_REQUEST
    } else {
        error.status()
    };
    ApiError::new(status, error.body_text())
}

pub(crate) fn edit_session(state: &AppState, edit: SessionEdit) -> Result<SessionView, ApiError> {
    if let Some(target) = &edit.target {
        if state.imaging_plan().is_some_and(|plan| plan.active()) {
            let current = state.session.snapshot(state.clock.now()).target;
            let next = target.as_deref().and_then(crate::targets::lookup);
            if current.as_ref().map(|target| target.id.as_str())
                != next.as_ref().map(|target| target.id.as_str())
            {
                return Err(ApiError::new(
                    StatusCode::CONFLICT,
                    "an imaging plan is running: stop it first",
                ));
            }
        }
    }
    edit_session_unguarded(state, edit)
}

/// The plan's own session edit, using the same body as the observer's edit.
pub(crate) fn edit_session_unguarded(
    state: &AppState,
    edit: SessionEdit,
) -> Result<SessionView, ApiError> {
    // The page's PUT, an MCP client and the overrides all set the target here:
    // a change of its id forgets a finished GoTo's progress (FR-030).
    let before = state
        .session
        .snapshot(state.clock.now())
        .target
        .map(|target| target.id);
    let view = state
        .session
        .edit(edit, state.clock.now())
        .map_err(session_error)?;
    if before.as_deref() != view.target.as_ref().map(|target| target.id.as_str()) {
        if let Some(goto) = &state.goto {
            goto.forget_finished();
        }
    }
    Ok(view)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct AimTap {
    pub(crate) frame_id: u64,
    pub(crate) x: f64,
    pub(crate) y: f64,
}

async fn set_aim(
    State(state): State<AppState>,
    _write: SessionWrite,
    tap: Result<Json<AimTap>, JsonRejection>,
) -> Result<Json<SessionView>, ApiError> {
    let tap = sim_json(tap)?;
    aim_tap(&state, tap.frame_id, tap.x, tap.y).map(Json)
}

/// Apply the page's tap to a held finder camera preview for either caller.
pub(crate) fn aim_tap(
    state: &AppState,
    frame_id: u64,
    x: f64,
    y: f64,
) -> Result<SessionView, ApiError> {
    let preview = state
        .live
        .as_ref()
        .and_then(|live| live.preview(frame_id))
        .ok_or_else(|| {
            ApiError::new(
                StatusCode::CONFLICT,
                "the console no longer holds that frame",
            )
        })?;
    let star = preview
        .centroids
        .iter()
        .filter_map(|star| {
            let distance = (star.x - x).hypot(star.y - y);
            (distance <= 10.0).then_some((distance, star))
        })
        .min_by(|a, b| a.0.total_cmp(&b.0))
        .map(|(_, star)| star)
        .ok_or_else(|| {
            ApiError::new(
                StatusCode::UNPROCESSABLE_ENTITY,
                "no star is close enough to the tap",
            )
        })?;
    state
        .session
        .set_aim(
            Some(crate::session::Aim {
                x: star.x,
                y: star.y,
            }),
            state.clock.now(),
        )
        .map_err(session_error)
}
async fn reset_aim(
    State(state): State<AppState>,
    _write: SessionWrite,
) -> Result<Json<SessionView>, ApiError> {
    state
        .session
        .set_aim(None, state.clock.now())
        .map(Json)
        .map_err(session_error)
}
fn session_error(error: SessionError) -> ApiError {
    let status = match error {
        SessionError::Invalid(_) => StatusCode::BAD_REQUEST,
        SessionError::UnknownTarget(_) => StatusCode::NOT_FOUND,
        SessionError::Storage(_) => StatusCode::INTERNAL_SERVER_ERROR,
    };
    ApiError::new(status, error.to_string())
}

/// An error answered as JSON `{"error": "..."}`.
#[derive(Debug)]
pub struct ApiError {
    status: StatusCode,
    pub(crate) message: String,
}

impl ApiError {
    pub(crate) fn new(status: StatusCode, message: impl Into<String>) -> Self {
        Self {
            status,
            message: message.into(),
        }
    }

    fn bad_request(message: impl Into<String>) -> Self {
        Self::new(StatusCode::BAD_REQUEST, message)
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        #[derive(Serialize)]
        struct Body {
            error: String,
        }
        (
            self.status,
            Json(Body {
                error: self.message,
            }),
        )
            .into_response()
    }
}

impl From<MultipartError> for ApiError {
    fn from(e: MultipartError) -> Self {
        // `status()` tells a body over the limit (413) from a malformed one (400).
        Self::new(
            e.status(),
            format!("could not read the form: {}", e.body_text()),
        )
    }
}

impl From<DecodeError> for ApiError {
    fn from(e: DecodeError) -> Self {
        let status = match e {
            DecodeError::TooLarge(_) => StatusCode::PAYLOAD_TOO_LARGE,
            DecodeError::Unreadable(_) => StatusCode::UNSUPPORTED_MEDIA_TYPE,
        };
        Self::new(status, e.to_string())
    }
}

#[derive(Serialize)]
struct Health {
    status: &'static str,
    version: &'static str,
    database: DatabaseInfo,
    databases: Vec<DatabaseEntry>,
    samples: usize,
}

#[derive(Serialize)]
struct DatabaseInfo {
    catalog: String,
    stars: usize,
    patterns: u32,
    min_fov: f32,
    max_fov: f32,
}

#[derive(Serialize)]
struct DatabaseEntry {
    name: String,
    catalog: String,
    stars: usize,
    patterns: u32,
    min_fov: f32,
    max_fov: f32,
}

async fn health(State(state): State<AppState>) -> Json<Health> {
    let p = &state.db.properties;
    Json(Health {
        status: "ok",
        version: env!("CARGO_PKG_VERSION"),
        database: DatabaseInfo {
            catalog: p.star_catalog.clone(),
            stars: state.db.num_stars,
            patterns: p.num_patterns,
            min_fov: p.min_fov,
            max_fov: p.max_fov,
        },
        databases: state
            .databases
            .list()
            .iter()
            .map(|database| {
                let p = &database.db.properties;
                DatabaseEntry {
                    name: database.name.clone(),
                    catalog: p.star_catalog.clone(),
                    stars: database.db.num_stars,
                    patterns: p.num_patterns,
                    min_fov: p.min_fov,
                    max_fov: p.max_fov,
                }
            })
            .collect(),
        samples: state.samples.len(),
    })
}

async fn list_samples(State(state): State<AppState>) -> Json<Vec<SampleInfo>> {
    Json(state.samples.list())
}

async fn read_sample(state: &AppState, name: &str) -> Result<Vec<u8>, ApiError> {
    let path = state
        .samples
        .path(name)
        .ok_or_else(|| ApiError::new(StatusCode::NOT_FOUND, format!("no sample named {name:?}")))?;
    tokio::fs::read(&path).await.map_err(|e| {
        ApiError::new(
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("could not read the sample {name:?}: {e}"),
        )
    })
}

async fn sample_file(State(state): State<AppState>, Path(name): Path<String>) -> Response {
    match read_sample(&state, &name).await {
        Ok(bytes) => (
            [
                (header::CONTENT_TYPE, samples::content_type(&name)),
                (header::CACHE_CONTROL, "public, max-age=3600"),
            ],
            bytes,
        )
            .into_response(),
        Err(e) => e.into_response(),
    }
}

async fn sample_thumb(State(state): State<AppState>, Path(name): Path<String>) -> Response {
    let cached = state
        .thumbs
        .lock()
        .expect("thumb cache")
        .get(&name)
        .cloned();
    let jpeg = match cached {
        Some(jpeg) => jpeg,
        None => {
            let bytes = match read_sample(&state, &name).await {
                Ok(bytes) => bytes,
                Err(e) => return e.into_response(),
            };
            let made =
                tokio::task::spawn_blocking(move || solve::thumbnail_jpeg(&bytes, THUMB_SIDE))
                    .await
                    .map_err(|_| ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, "preview failed"))
                    .and_then(|r| r.map_err(ApiError::from));
            match made {
                Ok(jpeg) => {
                    let jpeg = Bytes::from(jpeg);
                    let mut thumbs = state.thumbs.lock().expect("thumb cache");
                    thumbs.insert(name, jpeg.clone());
                    jpeg
                }
                Err(e) => return e.into_response(),
            }
        }
    };
    (
        [
            (header::CONTENT_TYPE, "image/jpeg"),
            (header::CACHE_CONTROL, "public, max-age=3600"),
        ],
        jpeg,
    )
        .into_response()
}

/// Where a solve's frame comes from.
enum Source {
    Upload {
        bytes: Vec<u8>,
        name: Option<String>,
    },
    Sample(String),
}

/// The fields of a `/api/solve` form.
struct SolveForm {
    source: Source,
    options: SolveOptions,
}

async fn text(field: Field<'_>) -> Result<String, ApiError> {
    Ok(field.text().await?.trim().to_string())
}

fn parse<T: std::str::FromStr>(name: &str, value: &str) -> Result<T, ApiError> {
    value
        .parse()
        .map_err(|_| ApiError::bad_request(format!("{name} is not a number: {value:?}")))
}

impl SolveForm {
    /// Read and check the form: a frame (`image` file or `sample` name) and options.
    async fn read(multipart: &mut Multipart) -> Result<Self, ApiError> {
        let mut source = None;
        let mut o = SolveOptions::default();
        while let Some(field) = multipart.next_field().await? {
            let name = field.name().unwrap_or("").to_string();
            match name.as_str() {
                "image" => {
                    let file_name = field.file_name().map(str::to_string);
                    let bytes = field.bytes().await?.to_vec();
                    source = Some(Source::Upload {
                        bytes,
                        name: file_name,
                    });
                }
                "sample" => source = Some(Source::Sample(text(field).await?)),
                "fov" => {
                    let v = text(field).await?;
                    o.fov = if v.is_empty() {
                        None
                    } else {
                        Some(parse(&name, &v)?)
                    };
                }
                "fov_max_error" => o.fov_max_error = parse(&name, &text(field).await?)?,
                "distortion" => o.distortion = parse(&name, &text(field).await?)?,
                "bin" => o.binning = parse(&name, &text(field).await?)?,
                "sigma" => o.sigma = parse(&name, &text(field).await?)?,
                "stars" => o.stars = parse(&name, &text(field).await?)?,
                "timeout_ms" => o.timeout_ms = parse(&name, &text(field).await?)?,
                _ => {
                    field.bytes().await?;
                }
            }
        }
        let source = source.ok_or_else(|| {
            ApiError::bad_request("send a frame: an `image` file or a `sample` name")
        })?;
        check(&o)?;
        o.timeout_ms = o.timeout_ms.min(MAX_TIMEOUT_MS);
        Ok(Self { source, options: o })
    }
}

fn check(o: &SolveOptions) -> Result<(), ApiError> {
    let fail = |m: &str| Err(ApiError::bad_request(m));
    // A positive, finite number: NaN fails every comparison, so test finiteness first.
    let positive = |v: f64| v.is_finite() && v > 0.0;
    if let Some(fov) = o.fov {
        if !positive(fov) || fov >= 180.0 {
            return fail("fov must be between 0 and 180 degrees");
        }
    }
    if !positive(o.fov_max_error) {
        return fail("fov_max_error must be a positive number of degrees");
    }
    if !o.distortion.is_finite() || o.distortion.abs() >= 1.0 {
        return fail("distortion must be between -1 and 1");
    }
    if ![1, 2, 4, 8].contains(&o.binning) {
        return fail("bin must be 1, 2, 4 or 8");
    }
    if !positive(o.sigma) {
        return fail("sigma must be a positive number");
    }
    if !(4..=200).contains(&o.stars) {
        return fail("stars must be between 4 and 200");
    }
    if o.timeout_ms == 0 {
        return fail("timeout_ms must be positive");
    }
    Ok(())
}

async fn solve(
    State(state): State<AppState>,
    _write: SessionWrite,
    mut multipart: Multipart,
) -> Result<Json<SolveReport>, ApiError> {
    // Take the gate before reading the form. Each upload may be up to SOLVE_BODY_LIMIT, and
    // reading them first would hold every queued one in memory at once; this way a waiting
    // request's body stays unread. A client that stalls while holding the gate is cut off.
    let permit = state.solve_permit().await?;
    let form = tokio::time::timeout(state.form_timeout, SolveForm::read(&mut multipart))
        .await
        .map_err(|_| {
            ApiError::new(
                StatusCode::REQUEST_TIMEOUT,
                "the form took too long to arrive",
            )
        })??;
    let (bytes, name) = match form.source {
        Source::Upload { bytes, name } => (bytes, name),
        Source::Sample(name) => (read_sample(&state, &name).await?, Some(name)),
    };
    solve_upload(&state, permit, bytes, name, form.options)
        .await
        .map(Json)
}

/// Solve an upload and record its latest pointing, for `POST /api/solve` and MCP alike.
/// The caller takes the gate before reading the multipart form or starting a solve.
pub(crate) async fn solve_upload(
    state: &AppState,
    permit: OwnedSemaphorePermit,
    bytes: Vec<u8>,
    name: Option<String>,
    options: SolveOptions,
) -> Result<SolveReport, ApiError> {
    let databases = state.databases.clone();
    let session = state.session.clone();
    let clock = state.clock.clone();
    let report = tokio::task::spawn_blocking(move || {
        let _permit = permit;
        let t = Instant::now();
        let image = solve::decode_gray(&bytes)?;
        let decode = t.elapsed().as_secs_f64() * 1e3;
        let (mut report, frame, database) = databases.solve_frame(&image, &options);
        report.database = Some(database);
        if let (Some(frame), Some(pointing)) = (frame, &report.pointing) {
            report.pointing_seq = Some(session.record_pointing(
                frame,
                pointing.ra_deg,
                pointing.dec_deg,
                clock.now(),
            ));
        }
        report.timing_ms.decode = decode;
        report.name = name;
        Ok::<_, DecodeError>(report)
    })
    .await
    .map_err(|_| {
        ApiError::new(
            StatusCode::INTERNAL_SERVER_ERROR,
            "the solver stopped unexpectedly",
        )
    })??;
    Ok(report)
}

/// `/api/similar` query: an object and, optionally, where and when it is seen from.
#[derive(Debug, Deserialize)]
struct SimilarQuery {
    id: String,
    lat: Option<f64>,
    lon: Option<f64>,
    /// Unix time in seconds; now when absent.
    time: Option<f64>,
    limit: Option<usize>,
}

async fn similar(
    State(state): State<AppState>,
    Query(q): Query<SimilarQuery>,
) -> Result<Json<SimilarReport>, ApiError> {
    let reference = catalog::find(&q.id).ok_or_else(|| {
        ApiError::new(
            StatusCode::NOT_FOUND,
            format!("no Messier object {:?}", q.id),
        )
    })?;
    let session = state.session.snapshot(state.clock.now());
    let observer = match (q.lat, q.lon) {
        (Some(lat), Some(lon)) => {
            if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
                return Err(ApiError::bad_request(
                    "lat must be within ±90 degrees and lon within ±180",
                ));
            }
            Some(Observer {
                lat,
                lon,
                time: q.time.unwrap_or(session.time),
            })
        }
        (None, None) => session.site.map(|site| Observer {
            lat: site.lat_deg,
            lon: site.lon_deg,
            time: q.time.unwrap_or(session.time),
        }),
        _ => return Err(ApiError::bad_request("give both lat and lon, or neither")),
    };
    let limit = q.limit.unwrap_or(8).clamp(1, MAX_SIMILAR);
    Ok(Json(catalog::similar_above(
        reference,
        observer.as_ref(),
        limit,
        session.min_alt_deg,
    )))
}

#[derive(Deserialize)]
struct TargetsQuery {
    q: Option<String>,
    limit: Option<usize>,
}

async fn search_targets(
    State(state): State<AppState>,
    query: Result<Query<TargetsQuery>, QueryRejection>,
) -> Result<Json<Vec<SearchResult>>, ApiError> {
    let Query(query) = query.map_err(|error| ApiError::bad_request(error.body_text()))?;
    search(&state, query.q.as_deref().unwrap_or(""), query.limit).map(Json)
}

pub(crate) fn search(
    state: &AppState,
    q: &str,
    limit: Option<usize>,
) -> Result<Vec<SearchResult>, ApiError> {
    let q = q.trim();
    if q.is_empty() {
        return Err(ApiError::bad_request(
            "give a nonempty q to search for a target",
        ));
    }
    let session = state.session.snapshot(state.clock.now());
    let limit = limit.unwrap_or(20).clamp(1, 50);
    let typed = q.to_lowercase();
    // A query that is a sky position is answered with that position first (094).
    let position = targets::position(q);
    Ok(position
        .iter()
        .chain(
            targets::planets()
                .iter()
                .filter(|planet| planet.id.to_lowercase().starts_with(&typed)),
        )
        .chain(targets::search(q, limit))
        .take(limit)
        .map(|object| SearchResult::at(object, session.site, session.min_alt_deg, session.time))
        .collect())
}

async fn api_not_found(uri: Uri) -> ApiError {
    ApiError::new(
        StatusCode::NOT_FOUND,
        format!("no API route {}", uri.path()),
    )
}

/// The page's production build, embedded at compile time (read from disk in debug
/// builds). `npm run build` in `web/` writes it; it is not committed. Without it the
/// crate still compiles, so cargo never needs Node, and [`page_built`] is false.
#[derive(RustEmbed)]
#[folder = "web/dist"]
#[allow_missing = true]
struct Page;

/// Whether this build holds the page: false for a release build compiled before
/// `npm run build`, which serves the API but answers the page's paths 404.
pub fn page_built() -> bool {
    Page::get("index.html").is_some()
}

/// The media type of a page file, by extension.
fn page_type(path: &str) -> &'static str {
    match path.rsplit('.').next().unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "woff2" => "font/woff2",
        "json" | "webmanifest" => "application/json",
        _ => "application/octet-stream",
    }
}

/// Serve a page file. Fingerprinted assets cache forever; everything else revalidates.
/// A path with no file extension is a route inside the page and gets `index.html`.
async fn page(uri: Uri) -> Response {
    let path = uri.path().trim_start_matches('/');
    let path = if path.is_empty() { "index.html" } else { path };
    let (path, file) = match Page::get(path) {
        Some(file) => (path, file),
        None if !path.contains('.') => match Page::get("index.html") {
            Some(file) => ("index.html", file),
            None => return StatusCode::NOT_FOUND.into_response(),
        },
        None => return StatusCode::NOT_FOUND.into_response(),
    };
    let cache = if path.starts_with("assets/") {
        "public, max-age=31536000, immutable"
    } else {
        "no-cache"
    };
    (
        [
            (header::CONTENT_TYPE, page_type(path)),
            (header::CACHE_CONTROL, cache),
        ],
        file.data,
    )
        .into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn options_are_checked() {
        let ok = SolveOptions::default();
        assert!(check(&ok).is_ok());
        let bad = [
            SolveOptions {
                fov: Some(0.0),
                ..ok
            },
            SolveOptions {
                fov: Some(f64::NAN),
                ..ok
            },
            SolveOptions {
                fov_max_error: -1.0,
                ..ok
            },
            SolveOptions {
                distortion: 1.5,
                ..ok
            },
            SolveOptions { binning: 3, ..ok },
            SolveOptions { sigma: 0.0, ..ok },
            SolveOptions { stars: 3, ..ok },
            SolveOptions {
                timeout_ms: 0,
                ..ok
            },
        ];
        for o in bad {
            let e = check(&o).unwrap_err();
            assert_eq!(e.status, StatusCode::BAD_REQUEST, "{o:?}");
        }
    }

    #[test]
    fn page_types() {
        assert_eq!(page_type("index.html"), "text/html; charset=utf-8");
        assert_eq!(
            page_type("assets/app-1.js"),
            "text/javascript; charset=utf-8"
        );
        assert_eq!(page_type("assets/app-1.css"), "text/css; charset=utf-8");
        assert_eq!(page_type("favicon.svg"), "image/svg+xml");
        assert_eq!(page_type("a.woff2"), "font/woff2");
        assert_eq!(page_type("manifest.webmanifest"), "application/json");
        assert_eq!(page_type("blob"), "application/octet-stream");
    }

    #[test]
    fn decode_errors_map_to_statuses() {
        let e: ApiError = DecodeError::TooLarge("x".into()).into();
        assert_eq!(e.status, StatusCode::PAYLOAD_TOO_LARGE);
        let e: ApiError = DecodeError::Unreadable("x".into()).into();
        assert_eq!(e.status, StatusCode::UNSUPPORTED_MEDIA_TYPE);
    }
}
