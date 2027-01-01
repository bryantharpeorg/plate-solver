//! The imaging camera as the console holds it (031): a second connection to the
//! paired node for `ScopeNodeImaging` alone, the state it keeps and the routes
//! that read and change it.

pub mod align;
pub mod astap;
pub mod calibration;
pub mod collimation;
mod cooler;
pub mod fits;
pub mod focus;
pub mod frames;
pub mod plan;
pub mod preview;
pub mod relation;
pub mod routes;
pub mod run;
mod runs;
pub mod simulated;
pub mod solver;
pub mod solving;
pub mod stack;
pub mod steering;

use std::{
    future::Future,
    path::{Path, PathBuf},
    sync::{Arc, Mutex, OnceLock, Weak},
    time::Duration,
};

use axum::http::StatusCode;
use scope_link::proto;
use serde::{Deserialize, Serialize};
use tokio::{sync::watch, task::JoinHandle, time};

use crate::{
    link::{ImagingClient, LinkManager},
    session::Clock,
};

use calibration::service::Calibration;
use frames::FrameView;

/// How often the camera's status is read while `ready`.
pub const STATUS_PERIOD: Duration = Duration::from_secs(2);
/// How often the camera is asked for again in `no_service`, `no_camera` and
/// `error`; never sooner because a heartbeat was answered.
pub const RETRY_PERIOD: Duration = Duration::from_secs(5);
/// The console's exposure, in milliseconds, until set.
pub const DEFAULT_EXPOSURE_MS: f64 = 1000.0;
/// The limit on any call the imaging task makes itself.
pub const CALL_WAIT: Duration = Duration::from_secs(5);
/// The limit on the call a settings change waits for.
pub const SET_WAIT: Duration = Duration::from_secs(30);
/// The limit on the node's answer to the abort of an exposure (043).
pub const ABORT_WAIT: Duration = Duration::from_secs(5);

/// The words of a call that ran out of `CALL_WAIT`.
const NO_ANSWER: &str = "the scope node did not answer within 5 s";

/// `GET /api/imaging`, and `imaging` in the session. Non-exhaustive: later specs
/// add parts.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[non_exhaustive]
pub struct ImagingView {
    /// `off`, `no_link`, `no_service`, `no_camera`, `error` or `ready`.
    pub state: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub camera: Option<CameraView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub status: Option<StatusView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub settings: Option<SettingsView>,
    /// The latest imaging frame, from the first one asked for on (031 US2).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub frame: Option<FrameView>,
    /// The latest solve of an imaging frame, from the first accepted request
    /// on (032 FR-010).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub solve: Option<solving::SolveView>,
    /// What the console keeps between the two cameras, from the first solved
    /// imaging frame or the first focal length on (032 US3, FR-017).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub relation: Option<relation::RelationView>,
    /// The focus region, the focus record and the focus aid (033 US5, FR-029),
    /// only while the camera is `ready` and the console has a solver.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub focus: Option<focus::run::FocusView>,
    /// The collimation check, only while the camera is `ready` and the console
    /// has both the focal length and the aperture.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub collimation: Option<collimation::run::CollimationView>,
    /// The latest finder alignment, absent until its first start (050).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub align: Option<align::AlignView>,
    /// The calibration library and what matches the latest saved imaging frame (034).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub calibration: Option<calibration::service::CalibrationView>,
    /// The latest live stack, retained through camera-state changes (035).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stack: Option<stack::service::StackView>,
    /// Tracking steered by the subs, from the steering's first use (036).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub steering: Option<steering::SteeringView>,
    /// The latest imaging run, in every imaging state (037).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub run: Option<run::RunView>,
    /// The newest unfinished run record's relative folder until the first start.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unfinished_run: Option<String>,
}

impl ImagingView {
    /// The view of a console that takes no imaging frames.
    pub fn off() -> Self {
        Self {
            state: "off",
            error: None,
            camera: None,
            status: None,
            settings: None,
            frame: None,
            solve: None,
            relation: None,
            focus: None,
            collimation: None,
            align: None,
            calibration: None,
            stack: None,
            steering: None,
            run: None,
            unfinished_run: None,
        }
    }
}

/// A camera control's inclusive range.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct RangeView {
    pub min: f64,
    pub max: f64,
}

/// A region of the sensor, in unbinned pixels.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct RoiView {
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
}

impl From<proto::ImagingRoi> for RoiView {
    fn from(roi: proto::ImagingRoi) -> Self {
        Self {
            x: roi.x,
            y: roi.y,
            width: roi.width,
            height: roi.height,
        }
    }
}

/// The camera's description, as the view serializes it: `null` for an absent
/// serial, Bayer pattern, gain or offset.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct CameraView {
    pub model: String,
    pub serial: Option<String>,
    pub width: u32,
    pub height: u32,
    pub pixel_um: f64,
    pub bits: u32,
    pub bayer: Option<String>,
    pub exposure_ms: RangeView,
    pub gain: Option<RangeView>,
    pub offset: Option<RangeView>,
    pub binnings: Vec<u32>,
    pub cooler: bool,
}

impl From<proto::ImagingInfo> for CameraView {
    fn from(info: proto::ImagingInfo) -> Self {
        Self {
            model: info.model,
            serial: info.serial,
            width: info.width,
            height: info.height,
            pixel_um: info.pixel_um,
            bits: info.bits,
            bayer: (!info.bayer.is_empty()).then_some(info.bayer),
            exposure_ms: RangeView {
                min: info.exposure_ms.map(|r| r.min).unwrap_or_default(),
                max: info.exposure_ms.map(|r| r.max).unwrap_or_default(),
            },
            gain: info.gain.map(|r| RangeView {
                min: r.min,
                max: r.max,
            }),
            offset: info.offset.map(|r| RangeView {
                min: r.min,
                max: r.max,
            }),
            binnings: info.binnings,
            cooler: info.cooler,
        }
    }
}

/// The camera's sensor status, as the view serializes it.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct StatusView {
    pub temp_c: Option<f64>,
    pub cooler_power: Option<f64>,
    pub set_temp_c: Option<f64>,
    pub exposing: bool,
}

impl From<proto::ImagingStatusReply> for StatusView {
    fn from(reply: proto::ImagingStatusReply) -> Self {
        Self {
            temp_c: reply.temp_c,
            cooler_power: reply.cooler_power,
            set_temp_c: reply.set_temp_c,
            exposing: reply.exposing,
        }
    }
}

/// The settings in force, the camera's and the console's own three together.
/// Non-exhaustive: later specs add parts. An imaging plan keeps it in its file and
/// reads it back after a restart, so a later part needs a `serde(default)`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[non_exhaustive]
pub struct SettingsView {
    pub exposure_ms: f64,
    pub gain: Option<f64>,
    pub offset: Option<f64>,
    pub binning: u32,
    pub roi: RoiView,
    pub cooler_on: bool,
    pub set_temp_c: Option<f64>,
    pub forward_kib_per_s: Option<u32>,
    pub save_at_node: bool,
}

/// The region of interest in a settings change, in unbinned sensor pixels: the
/// body's `{"x":…,"y":…,"width":…,"height":…}`. All four are required; another
/// key is refused.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct RoiEdit {
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
}

/// The body of `PUT /api/imaging/settings`. Absent is unchanged; null is
/// refused but for `roi` (the whole sensor) and `forward_kib_per_s` (no limit).
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SettingsEdit {
    #[serde(default, deserialize_with = "present_value")]
    pub exposure_ms: Option<f64>,
    #[serde(default, deserialize_with = "present_value")]
    pub gain: Option<f64>,
    #[serde(default, deserialize_with = "present_value")]
    pub offset: Option<f64>,
    #[serde(default, deserialize_with = "present_value")]
    pub binning: Option<u32>,
    #[serde(default, deserialize_with = "present_nullable")]
    pub roi: Option<Option<RoiEdit>>,
    #[serde(default, deserialize_with = "present_value")]
    pub cooler_on: Option<bool>,
    #[serde(default, deserialize_with = "present_value")]
    pub set_temp_c: Option<f64>,
    #[serde(default, deserialize_with = "present_nullable")]
    pub forward_kib_per_s: Option<Option<f64>>,
    #[serde(default, deserialize_with = "present_value")]
    pub save_at_node: Option<bool>,
}

/// A value that must be present: a JSON null is an error, not "absent".
fn present_value<'de, D, T>(deserializer: D) -> Result<Option<T>, D::Error>
where
    D: serde::Deserializer<'de>,
    T: Deserialize<'de>,
{
    T::deserialize(deserializer).map(Some)
}

/// A value that may be cleared: present-and-null is `Some(None)`.
fn present_nullable<'de, D, T>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    D: serde::Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(deserializer).map(Some)
}

/// Why a request was not carried out: 400, 409 or 502, and the words.
#[derive(Debug, Clone, PartialEq)]
pub struct Refusal {
    pub status: StatusCode,
    pub message: String,
}

impl Refusal {
    fn bad_request(message: impl Into<String>) -> Self {
        Self {
            status: StatusCode::BAD_REQUEST,
            message: message.into(),
        }
    }

    fn conflict(message: impl Into<String>) -> Self {
        Self {
            status: StatusCode::CONFLICT,
            message: message.into(),
        }
    }
}

/// What the imaging task holds: the state the view reads, the client it talks
/// over, and the console's own three settings, which last for a run and survive
/// a dropped link.
#[derive(Debug)]
struct Held {
    state: &'static str,
    error: Option<String>,
    camera: Option<CameraView>,
    status: Option<StatusView>,
    /// Outlives a dropped link and a new connection (096 FR-020).
    cooler: cooler::Watch,
    settings: Option<SettingsView>,
    client: Option<ImagingClient>,
    exposure_ms: f64,
    forward_kib_per_s: Option<u32>,
    save_at_node: bool,
    /// Whether the cooler was on when the camera was last seen, once it was away.
    cooler_last_seen: Option<bool>,
    /// What `Imaging::set` was asked for since the console started, or since an
    /// imaging plan kept the settings; the latest of each.
    asked: SettingsEdit,
    /// The latest imaging frame, and the last one that ended (031 US2).
    frame: Option<FrameView>,
    ended: Option<FrameView>,
    /// The frame in flight's task and the client to abort it with (US5),
    /// cleared when the frame ends.
    frame_task: Option<(JoinHandle<()>, ImagingClient)>,
    /// The console's own frame count, and the UTC date it was last read for
    /// (FR-011).
    count: u64,
    count_date: Option<String>,
    /// The lease out, its grant and its holder's name, and the grant to give
    /// the next one (US9, FR-028).
    lease: Option<(u64, &'static str)>,
    next_grant: u64,
    /// The current grant's save folder (035), cleared with the lease.
    lease_folder: Option<String>,
    /// The JPEG previews of the last `PREVIEWS_KEPT` saved or shown frames,
    /// by id (FR-018, 058 FR-002).
    previews: Vec<(u64, Vec<u8>)>,
    /// The JPEG crops of the last `PREVIEWS_KEPT` shown preview frames, by id
    /// (058 FR-007).
    crops: Vec<(u64, Vec<u8>)>,
    /// The console's imaging solver, and the latest solve (032 US2).
    solver: Option<solving::HeldSolver>,
    solve: Option<solving::SolveView>,
    /// The session whose pointing and target hint a solve (032 US3).
    session: Option<solving::HeldSession>,
    /// The centre of the last imaging solve since the console started, with
    /// the session's target of that moment: the `last_solve` hint's place,
    /// which stops counting once the target changes (032 US3, FR-014).
    last_solve: Option<LastSolve>,
    /// What the console keeps between the two cameras (032 US3, US4).
    relation: relation::Relation,
    /// The task that fills the history of the finder camera's live solves,
    /// started by `set_solver` and aborted with the console's own task
    /// (032 US4, FR-019).
    history_task: Option<JoinHandle<()>>,
    /// The focus state: what the console keeps about focus for one camera, and
    /// the latest run of the focus aid (033 US5, FR-029).
    focus: focus::run::State,
    /// The latest finder alignment and its task (050).
    align: align::State,
    /// The telescope's aperture and the latest collimation check.
    collimation: collimation::run::State,
}

impl Held {
    /// The camera is away: how it was set is not known any more, but its cooler
    /// goes on as it was.
    fn forget_settings(&mut self) {
        if let Some(settings) = self.settings.take() {
            self.cooler_last_seen = Some(settings.cooler_on);
        }
    }
}

impl Default for Held {
    fn default() -> Self {
        Self {
            state: "no_link",
            error: None,
            camera: None,
            status: None,
            cooler: cooler::Watch::default(),
            settings: None,
            client: None,
            exposure_ms: DEFAULT_EXPOSURE_MS,
            forward_kib_per_s: None,
            save_at_node: false,
            cooler_last_seen: None,
            asked: SettingsEdit::default(),
            frame: None,
            ended: None,
            frame_task: None,
            count: 0,
            count_date: None,
            lease: None,
            next_grant: 1,
            lease_folder: None,
            previews: Vec::new(),
            crops: Vec::new(),
            solver: None,
            solve: None,
            session: None,
            last_solve: None,
            relation: relation::Relation::new(PathBuf::new()),
            history_task: None,
            focus: focus::run::State::new(PathBuf::new()),
            align: align::State::default(),
            collimation: collimation::run::State::default(),
        }
    }
}

/// The centre of the last solved imaging frame, with the session's target of
/// that moment: the `last_solve` hint's place and the target it was solved
/// under (032 US3, FR-014).
type LastSolve = ((f64, f64), Option<String>);

/// Evidence not exposed by the imaging view (062 FR-016).
#[derive(Default)]
pub(crate) struct ChecklistReads {
    pub(crate) focus_left: Option<String>,
    pub(crate) focus_passed: bool,
    /// The record's scale and the one in force while FR-013 sets the record
    /// aside (075 FR-022).
    pub(crate) focus_scales: Option<(f64, f64)>,
    pub(crate) aim_readings: Vec<relation::AimReading>,
}

/// Whether an imaging plan refuses a holder, or a frame taken without a lease.
pub type PlanHold = Arc<dyn Fn(Option<&str>) -> bool + Send + Sync>;

/// The paired node's imaging camera as the console holds it: the task that
/// follows the link and the state it keeps. Dropping the `Imaging` ends the task.
pub struct Imaging {
    state: Arc<Mutex<Held>>,
    /// A count that rises with every change of the latest frame, which
    /// `ended` waits on.
    changes: watch::Sender<u64>,
    task: JoinHandle<()>,
    /// Where imaging frames are saved, the console's clock, and the link whose
    /// clock offset and client the frame tasks read.
    root: PathBuf,
    clock: Arc<dyn Clock>,
    link: Arc<LinkManager>,
    /// Weak because calibration owns this imaging state (034).
    calibration: OnceLock<Weak<Calibration>>,
    /// Weak because the stacker owns this imaging state (035).
    stack: OnceLock<Weak<stack::service::Stacker>>,
    /// Weak because a runner's parts may own this imaging state (037).
    run: OnceLock<Weak<run::Runner>>,
    plan_hold: Mutex<Option<PlanHold>>,
    steering: Arc<steering::Steering>,
    /// The finished pictures on disk, as far as they have been read.
    runs: runs::Runs,
}

impl Drop for Imaging {
    fn drop(&mut self) {
        self.task.abort();
        let mut held = self.state.lock().expect("imaging state");
        // The history's task ends with the console's own (FR-019), and so does
        // the focus aid's (033 US5, FR-029).
        if let Some(task) = held.history_task.take() {
            task.abort();
        }
        held.focus.abort_task();
        held.align.abort_task();
        held.collimation.abort_task();
    }
}

impl Imaging {
    /// Forget the relation's aim readings in memory and on disk (062).
    pub fn forget_aim_readings(&self) {
        self.state
            .lock()
            .expect("imaging state")
            .relation
            .forget_readings();
    }

    /// Forget the relation's kept imaging scale in memory and on disk
    /// (075 FR-018).
    pub fn forget_scale(&self) {
        self.state
            .lock()
            .expect("imaging state")
            .relation
            .forget_scale();
    }

    /// Whether the cooler has stopped bringing the sensor to its set point
    /// (096 FR-020).
    pub(crate) fn cooler_not_holding(&self) -> bool {
        let held = self.state.lock().expect("imaging state");
        held.cooler.not_holding(time::Instant::now())
    }

    /// The imaging frame's width and height on the sky in arcminutes, from the
    /// measured scale: never the typed focal length (095 FR-003).
    pub(crate) fn frame_arcmin(&self) -> Option<[f64; 2]> {
        let held = self.state.lock().expect("imaging state");
        held.relation
            .sides_arcsec()
            .map(|sides| sides.map(|arcsec| arcsec / 60.0))
    }

    /// The camera's turn against the tube in degrees, as last measured (101
    /// FR-003).
    pub(crate) fn turn_deg(&self) -> Option<f64> {
        let held = self.state.lock().expect("imaging state");
        held.relation.kept_turn_deg()
    }

    /// When that turn was measured, in console Unix seconds.
    pub(crate) fn turn_measured_at(&self) -> Option<f64> {
        let held = self.state.lock().expect("imaging state");
        held.relation.kept_turn_at()
    }

    /// Read the focus record and aim readings as saved, without exposing private
    /// parts or holding an imaging guard while reading the files.
    pub(crate) fn checklist_reads(&self) -> ChecklistReads {
        let focus_left = self.focus_left();
        let (camera, scale) = {
            let held = self.state.lock().expect("imaging state");
            (
                held.camera.as_ref().map(relation::CameraId::from),
                held.relation
                    .view(None, false)
                    .and_then(|view| view.scale)
                    .map(|scale| scale.arcsec_per_px),
            )
        };
        let mut kept = focus::Kept::new(self.root.join("focus.json"));
        let mut aim_readings = camera
            .as_ref()
            .and_then(|camera| relation::load(&self.root.join("relation.json"), camera))
            .map(|stored| {
                let mut readings = stored.readings;
                readings.extend(stored.set_aside);
                readings
            })
            .unwrap_or_default();
        aim_readings.sort_by(|a, b| a.at.total_cmp(&b.at));
        if let Some(camera) = camera {
            kept.describe(camera);
        }
        ChecklistReads {
            focus_left,
            focus_passed: kept.record(self.clock.now(), scale).passed,
            focus_scales: kept.set_aside_scale(scale).zip(scale),
            aim_readings,
        }
    }

    /// Start the task that follows the link. Dropping the `Imaging` ends it.
    pub fn start(root: PathBuf, link: Arc<LinkManager>, clock: Arc<dyn Clock>) -> Arc<Self> {
        // The relation lives in `relation.json` in the imaging folder (FR-017),
        // and the focus state in `focus.json` beside it (033 FR-029).
        let relation = relation::Relation::new(root.join("relation.json"));
        let focus = focus::run::State::new(root.join("focus.json"));
        let state = Arc::new(Mutex::new(Held {
            relation,
            focus,
            ..Held::default()
        }));
        let task = tokio::spawn(follow(link.clone(), state.clone()));
        let (changes, _) = watch::channel(0);
        Arc::new(Self {
            state,
            changes,
            task,
            root,
            steering: steering::Steering::new(clock.clone()),
            clock,
            link,
            calibration: OnceLock::new(),
            stack: OnceLock::new(),
            run: OnceLock::new(),
            plan_hold: Mutex::new(None),
            runs: runs::Runs::default(),
        })
    }

    /// The imaging folder this state saves under (031).
    pub fn root(&self) -> &Path {
        &self.root
    }

    /// The console's steering (036), shared by the stack and imaging run.
    pub fn steering(&self) -> Arc<steering::Steering> {
        self.steering.clone()
    }

    /// Let every ready view carry the calibration object (034). The first call wins.
    pub(crate) fn attach_calibration(&self, calibration: &Arc<Calibration>) {
        let _ = self.calibration.set(Arc::downgrade(calibration));
    }

    /// Let every view carry the stack (035). The first call wins.
    pub(crate) fn attach_stack(&self, stacker: &Arc<stack::service::Stacker>) {
        let _ = self.stack.set(Arc::downgrade(stacker));
    }

    /// Let every view carry the run (037). The first call wins.
    pub(crate) fn attach_run(&self, runner: &Arc<run::Runner>) {
        let _ = self.run.set(Arc::downgrade(runner));
    }

    /// Reserve the camera while a plan is active. The probe is asked before
    /// every lease and every frame without a lease, outside the imaging lock.
    /// Settings and frames taken through a lease keep their existing checks.
    pub fn hold_for_plan(&self, refuses: PlanHold) {
        *self.plan_hold.lock().expect("imaging plan hold") = Some(refuses);
    }

    fn check_plan_hold(&self, holder: Option<&str>) -> Result<(), Refusal> {
        let refuses = self.plan_hold.lock().expect("imaging plan hold").clone();
        if refuses.is_some_and(|refuses| refuses(holder)) {
            return Err(Refusal::conflict(
                "an imaging plan is running: stop it first",
            ));
        }
        Ok(())
    }

    /// `GET /api/imaging`, and `imaging` in the session. Outside `ready` the view
    /// holds none of `camera`, `status`, `settings`, `frame` and `solve`. The
    /// aim point in force is read before the lock is taken: no lock is held
    /// across a call into the session, and every answer — this one, the take,
    /// the settings edit, the abort and `Imaging::solve`'s — measures the
    /// relation against it (FR-023).
    pub fn view(&self) -> ImagingView {
        let now = self.clock.now();
        let (in_force, aim_held) = {
            let session = self.state.lock().expect("imaging state").session.clone();
            session
                .map(|session| solving::aim_in_force(&session.0, now))
                .unwrap_or((None, false))
        };
        let held = self.state.lock().expect("imaging state");
        let ready = held.state == "ready";
        // `status.exposing` is the console's own: true while its latest frame
        // is `exposing`, whatever the camera's status, read every 2 s, last
        // said (FR-009).
        let mut status = ready.then(|| held.status.clone()).flatten();
        if let Some(status) = status.as_mut() {
            status.exposing = held
                .frame
                .as_ref()
                .is_some_and(|frame| frame.state == "exposing");
        }
        let mut view = ImagingView {
            state: held.state,
            error: if held.state == "error" {
                held.error.clone()
            } else {
                None
            },
            camera: ready.then(|| held.camera.clone()).flatten(),
            status,
            settings: ready.then(|| held.settings.clone()).flatten(),
            frame: ready.then(|| held.frame.clone()).flatten(),
            solve: ready.then(|| held.solve.clone()).flatten(),
            relation: ready
                .then(|| held.relation.view(in_force, aim_held))
                .flatten(),
            // The focus view only while `ready` with a solver (033 FR-029).
            focus: (ready && held.solver.is_some()).then(|| focus::run::view(&held, now)),
            collimation: ready.then(|| collimation::run::view(&held)).flatten(),
            align: align::view(&held),
            calibration: None,
            stack: None,
            steering: None,
            run: None,
            unfinished_run: None,
        };
        drop(held);
        // The finished view includes the relation's angle; no imaging lock is
        // held when calibration is called, since it also calls into Imaging.
        if ready {
            if let Some(calibration) = self.calibration.get().and_then(Weak::upgrade) {
                view.calibration = Some(calibration.view(Some(&view)));
            }
        }
        if let Some(stacker) = self.stack.get().and_then(Weak::upgrade) {
            view.stack = stacker.view();
        }
        let ask = view
            .camera
            .as_ref()
            .zip(view.settings.as_ref())
            .map(|(camera, settings)| steering::ExposureAsk {
                wanted_s: settings.exposure_ms / 1000.0,
                shortest_s: camera.exposure_ms.min / 1000.0,
                sensor: (camera.width, camera.height),
                roi: settings.roi.into(),
                binning: settings.binning,
            });
        view.steering = self.steering.view_for(ask);
        if let Some(runner) = self.run.get().and_then(Weak::upgrade) {
            view.run = runner.view();
            view.unfinished_run = runner.unfinished();
        }
        view
    }

    /// Apply a settings change (FR-003): the console keeps `exposure_ms`,
    /// `forward_kib_per_s` and `save_at_node`, sends the rest to the node, and
    /// answers the view of the settings then in force. While a lease is out,
    /// anyone but the holder answers its 409 (FR-029).
    pub async fn set(&self, edit: SettingsEdit) -> Result<ImagingView, Refusal> {
        let view = self.set_own(edit.clone()).await?;
        let mut held = self.state.lock().expect("imaging state");
        let before = std::mem::take(&mut held.asked);
        held.asked = SettingsEdit {
            exposure_ms: edit.exposure_ms.or(before.exposure_ms),
            gain: edit.gain.or(before.gain),
            offset: edit.offset.or(before.offset),
            binning: edit.binning.or(before.binning),
            roi: edit.roi.or(before.roi),
            cooler_on: edit.cooler_on.or(before.cooler_on),
            set_temp_c: edit.set_temp_c.or(before.set_temp_c),
            forward_kib_per_s: edit.forward_kib_per_s.or(before.forward_kib_per_s),
            save_at_node: edit.save_at_node.or(before.save_at_node),
        };
        Ok(view)
    }

    /// `set` for an imaging plan, whose changes are nobody's word on the settings.
    async fn set_own(&self, edit: SettingsEdit) -> Result<ImagingView, Refusal> {
        let view = self.set_as(None, edit).await?;
        // A region an aid left is the observer's once the settings change (054).
        let mut held = self.state.lock().expect("imaging state");
        held.focus.forget_left();
        Ok(view)
    }

    /// Whether somebody has switched the cooler since `forget_cooler_asked`, or since
    /// the settings were last kept.
    fn cooler_asked(&self) -> bool {
        let held = self.state.lock().expect("imaging state");
        held.asked.cooler_on.is_some()
    }

    /// Whether the cooler was on when the camera was last seen; it keeps cooling
    /// while the camera is away.
    fn cooler_last_seen(&self) -> Option<bool> {
        self.state.lock().expect("imaging state").cooler_last_seen
    }

    fn forget_cooler_asked(&self) {
        let mut held = self.state.lock().expect("imaging state");
        held.asked.cooler_on = None;
    }

    /// The settings in force, for an imaging plan to put back later: none while
    /// something holds the camera, which may have set it otherwise for a while.
    fn settings_to_keep(&self) -> Option<SettingsView> {
        let mut held = self.state.lock().expect("imaging state");
        if held.state != "ready" || held.lease.is_some() {
            return None;
        }
        held.asked = SettingsEdit::default();
        held.settings.clone()
    }

    /// `kept` from before a console restart, a run or a while without the camera,
    /// but as in `now` wherever somebody has set the camera since: the later word
    /// counts.
    fn with_asked(&self, kept: SettingsView, now: &SettingsView) -> SettingsView {
        let held = self.state.lock().expect("imaging state");
        let asked = &held.asked;
        fn pick<T, A>(asked: &Option<A>, now: T, kept: T) -> T {
            if asked.is_some() {
                now
            } else {
                kept
            }
        }
        SettingsView {
            exposure_ms: pick(&asked.exposure_ms, now.exposure_ms, kept.exposure_ms),
            gain: pick(&asked.gain, now.gain, kept.gain),
            offset: pick(&asked.offset, now.offset, kept.offset),
            binning: pick(&asked.binning, now.binning, kept.binning),
            roi: pick(&asked.roi, now.roi, kept.roi),
            cooler_on: pick(&asked.cooler_on, now.cooler_on, kept.cooler_on),
            set_temp_c: pick(&asked.set_temp_c, now.set_temp_c, kept.set_temp_c),
            forward_kib_per_s: pick(
                &asked.forward_kib_per_s,
                now.forward_kib_per_s,
                kept.forward_kib_per_s,
            ),
            save_at_node: pick(&asked.save_at_node, now.save_at_node, kept.save_at_node),
        }
    }

    /// `set` for one caller (US9): no grant for anyone, a lease's grant for
    /// its holder. The lease's check is made under the state's lock, after the
    /// state's and before the frame-in-flight check.
    async fn set_as(&self, grant: Option<u64>, edit: SettingsEdit) -> Result<ImagingView, Refusal> {
        let (mut client, camera, mut settings) = {
            let held = self.state.lock().expect("imaging state");
            let (client, camera, settings) = match held.state {
                "ready" => (
                    held.client.clone().expect("a ready imaging client"),
                    held.camera.clone().expect("a described camera"),
                    held.settings.clone().expect("the settings in force"),
                ),
                "no_link" => {
                    return Err(Refusal::conflict("the scope node is not connected"));
                }
                "no_service" => {
                    return Err(Refusal::conflict("this scope node has no imaging service"));
                }
                "no_camera" => {
                    return Err(Refusal::conflict("this scope node has no imaging camera"));
                }
                _ => {
                    return Err(Refusal::conflict(format!(
                        "the imaging camera is not answering: {}",
                        held.error.as_deref().unwrap_or_default()
                    )));
                }
            };
            // A lease out to someone else answers with its holder's name
            // (FR-029), after the state's check and before the frame's.
            held_by(&held, grant)?;
            // A settings change during an exposure is refused (FR-008).
            if held
                .frame
                .as_ref()
                .is_some_and(|frame| matches!(frame.state, "exposing" | "receiving"))
            {
                return Err(Refusal::conflict("an exposure is in progress"));
            }
            (client, camera, settings)
        };
        if let Some(exposure_ms) = edit.exposure_ms {
            if !exposure_ms.is_finite()
                || exposure_ms < camera.exposure_ms.min
                || exposure_ms > camera.exposure_ms.max
            {
                return Err(Refusal::bad_request(format!(
                    "exposure_ms {exposure_ms} is outside the camera's range {}–{} ms",
                    camera.exposure_ms.min, camera.exposure_ms.max
                )));
            }
            settings.exposure_ms = exposure_ms;
        }
        if let Some(forward) = edit.forward_kib_per_s.flatten() {
            if forward.fract() != 0.0 || !(64.0..=1_048_576.0).contains(&forward) {
                return Err(Refusal::bad_request(
                    "forward_kib_per_s must be a whole number from 64 to 1048576, or null",
                ));
            }
            settings.forward_kib_per_s = Some(forward as u32);
        } else if edit.forward_kib_per_s.is_some() {
            settings.forward_kib_per_s = None;
        }
        if let Some(save_at_node) = edit.save_at_node {
            settings.save_at_node = save_at_node;
        }
        let mut wire = proto::ImagingSettings::default();
        let mut for_camera = false;
        if let Some(gain) = edit.gain {
            wire.gain = Some(gain);
            for_camera = true;
        }
        if let Some(offset) = edit.offset {
            wire.offset = Some(offset);
            for_camera = true;
        }
        if let Some(binning) = edit.binning {
            wire.binning = Some(binning);
            for_camera = true;
        }
        match edit.roi {
            Some(Some(roi)) => {
                wire.roi = Some(proto::ImagingRoi {
                    x: roi.x,
                    y: roi.y,
                    width: roi.width,
                    height: roi.height,
                });
                for_camera = true;
            }
            Some(None) => {
                wire.roi = Some(proto::ImagingRoi {
                    x: 0,
                    y: 0,
                    width: camera.width,
                    height: camera.height,
                });
                for_camera = true;
            }
            None => {}
        }
        if let Some(cooler_on) = edit.cooler_on {
            wire.cooler_on = Some(cooler_on);
            for_camera = true;
        }
        if let Some(set_temp_c) = edit.set_temp_c {
            wire.set_temp_c = Some(set_temp_c);
            for_camera = true;
        }
        if for_camera {
            let applied = match time::timeout(SET_WAIT, client.configure(wire)).await {
                Err(_) => {
                    return Err(Refusal {
                        status: StatusCode::BAD_GATEWAY,
                        message: "the scope node did not apply the settings: no answer within 30 s"
                            .to_string(),
                    });
                }
                Ok(Err(status)) => {
                    if status.code() == tonic::Code::InvalidArgument {
                        return Err(Refusal::bad_request(status.message()));
                    }
                    return Err(Refusal {
                        status: StatusCode::BAD_GATEWAY,
                        message: format!(
                            "the scope node did not apply the settings: {}",
                            status.message()
                        ),
                    });
                }
                Ok(Ok(applied)) => applied,
            };
            settings.gain = applied.gain.or(settings.gain);
            settings.offset = applied.offset.or(settings.offset);
            settings.binning = applied.binning.unwrap_or(settings.binning);
            settings.roi = applied.roi.map(RoiView::from).unwrap_or(settings.roi);
            settings.cooler_on = applied.cooler_on.unwrap_or(settings.cooler_on);
            settings.set_temp_c = applied.set_temp_c;
        }
        {
            let mut held = self.state.lock().expect("imaging state");
            held.exposure_ms = settings.exposure_ms;
            held.forward_kib_per_s = settings.forward_kib_per_s;
            held.save_at_node = settings.save_at_node;
            if held.state == "ready" {
                held.settings = Some(settings);
            }
        }
        Ok(self.view())
    }

    /// Take one imaging frame (FR-008): the checks and the id under one
    /// acquisition of the state's lock, a task in flight, and the view at once.
    /// Every frame `take` starts is saved to a file. While a lease is out,
    /// anyone but the holder answers its 409 (FR-029).
    pub async fn take(&self, purpose: &str) -> Result<ImagingView, Refusal> {
        self.take_as(None, purpose, true).await
    }

    /// Take one preview frame (058 FR-001): `take`'s checks, refusals and
    /// words with the purpose `preview`, but the frame is shown and saved
    /// nowhere, at the console or at the node. It holds no lease, as a single
    /// frame holds none.
    pub async fn take_preview(&self) -> Result<ImagingView, Refusal> {
        self.take_as(None, "preview", false).await
    }

    /// `take` for one caller (US9), as `set_as`: the lease's check is passed
    /// to `frames::take`, which makes it under its one lock acquisition.
    /// `keep` false is a preview frame (058).
    async fn take_as(
        &self,
        grant: Option<u64>,
        purpose: &str,
        keep: bool,
    ) -> Result<ImagingView, Refusal> {
        if grant.is_none() {
            self.check_plan_hold(None)?;
        }
        let task = frames::take(self, purpose, keep, |held| {
            held_by(held, grant)?;
            Ok(grant.and_then(|grant| {
                held.lease
                    .filter(|(out, _)| *out == grant)
                    .and(held.lease_folder.clone())
            }))
        })?;
        let client = task.client.clone();
        let task = tokio::spawn(frames::run(task));
        let mut held = self.state.lock().expect("imaging state");
        held.frame_task = Some((task, client));
        drop(held);
        Ok(self.view())
    }

    /// Take the imaging camera for `holder`, a name that reads well after
    /// "held by" (`"the focus aid"`, `"the stack"`), for one taker at a time
    /// (FR-028). It never waits. After the plan's hold, while another taker
    /// holds the camera it answers a `Refusal` of 409 with
    /// `the imaging camera is held by` and that holder's name.
    pub fn lease(self: &Arc<Self>, holder: &'static str) -> Result<Lease, Refusal> {
        self.check_plan_hold(Some(holder))?;
        let mut held = self.state.lock().expect("imaging state");
        if let Some((_, who)) = held.lease {
            return Err(Refusal::conflict(format!(
                "the imaging camera is held by {who}"
            )));
        }
        let grant = held.next_grant;
        held.next_grant += 1;
        held.lease = Some((grant, holder));
        Ok(Lease {
            imaging: Arc::downgrade(self),
            grant,
        })
    }

    /// The holder's name while a lease is out (FR-028).
    pub fn holder(&self) -> Option<&'static str> {
        self.state
            .lock()
            .expect("imaging state")
            .lease
            .map(|(_, holder)| holder)
    }

    /// The latest frame's id, and whether it is still being taken, also while the
    /// camera's state is not `ready` and the view has no frame (099).
    pub(crate) fn latest_frame(&self) -> Option<(u64, bool)> {
        let held = self.state.lock().expect("imaging state");
        let frame = held.frame.as_ref()?;
        Some((frame.id, matches!(frame.state, "exposing" | "receiving")))
    }

    /// A client's abort (092 FR-003): the plan's hold first, asked as for a
    /// frame under no lease, so a call from a client cannot end the plan's run
    /// behind its back; then `abort`. With no plan active it is `abort`, 043's
    /// 5 s bound included. The run's own parts call `abort`, which stays open.
    pub async fn abort_unleased(&self) -> Result<ImagingView, Refusal> {
        self.refuse_for_plan()?;
        // A client's abort ends a collimation check, also between its photos.
        self.state
            .lock()
            .expect("imaging state")
            .collimation
            .mark_stop();
        Ok(self.abort().await)
    }

    /// The plan's hold for a client that would stop the stack, and so abort
    /// the sub in flight (092 FR-022): the same check as `abort_unleased`,
    /// alone. The run's own stops of its stack do not ask it.
    pub fn refuse_for_plan(&self) -> Result<(), Refusal> {
        self.check_plan_hold(None)
    }

    /// Abort the exposure or the imaging frame in flight (FR-013): the node's
    /// exposure is stopped through `AbortExposure`, and the frame task ends
    /// the frame `aborted` when the node's `Aborted` arrives; a frame still
    /// being received is ended here, its task stopped and its stream dropped,
    /// and it is ended here too when the console holds no task for it (107
    /// FR-002). With nothing in progress nothing changes.
    /// A call the node fails, or does not answer within `ABORT_WAIT`, ends the
    /// frame here too, and the call is dropped (043).
    pub async fn abort(&self) -> ImagingView {
        enum Stop {
            /// The exposure is still running on the node.
            Exposing(Box<ImagingClient>, JoinHandle<()>),
            /// The samples are still arriving, with or without their task.
            Receiving(Option<JoinHandle<()>>),
        }
        let stop = {
            let mut held = self.state.lock().expect("imaging state");
            let latest = held.frame.as_ref().map(|frame| (frame.id, frame.state));
            match latest {
                Some((id, "exposing")) => held
                    .frame_task
                    .take()
                    .map(|(task, client)| (id, Stop::Exposing(Box::new(client), task))),
                Some((id, "receiving")) => Some((
                    id,
                    Stop::Receiving(held.frame_task.take().map(|(task, _)| task)),
                )),
                _ => None,
            }
        };
        // `id` is the photo this Abort is meant for: a later one is left alone.
        let Some((id, stop)) = stop else {
            return self.view();
        };
        match stop {
            Stop::Receiving(task) => {
                // The task is ended, dropping its stream, and the frame ends
                // here (FR-013).
                if let Some(task) = task {
                    task.abort();
                }
                self.end_aborted(id);
            }
            Stop::Exposing(mut client, task) => {
                // The task ends the frame when the node's `Aborted` arrives;
                // a failed call, or one not answered within `ABORT_WAIT`, ends
                // it here (043).
                if !matches!(time::timeout(ABORT_WAIT, client.abort()).await, Ok(Ok(()))) {
                    task.abort();
                    self.end_aborted(id);
                }
            }
        }
        self.view()
    }

    /// End the latest frame `aborted` if it is frame `id` and is still in
    /// flight (FR-013).
    fn end_aborted(&self, id: u64) {
        let mut held = self.state.lock().expect("imaging state");
        if let Some(frame) = held.frame.as_mut() {
            if frame.id == id && matches!(frame.state, "exposing" | "receiving") {
                frame.state = "aborted";
                held.ended = Some(frame.clone());
                drop(held);
                self.changes.send_modify(|count| *count += 1);
            }
        }
    }

    /// The frame with this id as it ended: the last ended frame when its id is
    /// `id`, otherwise the latest frame if its id is `id` and it has ended; for
    /// an older id, the last ended frame. Waits while the frame asked for is
    /// still in flight.
    pub async fn ended(&self, id: u64) -> FrameView {
        let mut changes = self.changes.subscribe();
        loop {
            {
                let held = self.state.lock().expect("imaging state");
                if held.ended.as_ref().is_some_and(|frame| frame.id == id) {
                    return held.ended.clone().expect("the frame just found");
                }
                if let Some(frame) = held.frame.clone().filter(|frame| frame.id == id) {
                    if matches!(frame.state, "saved" | "failed" | "aborted") {
                        return frame;
                    }
                } else if let Some(ended) = held.ended.clone() {
                    // An older id: the last ended frame.
                    return ended;
                }
            }
            // The frame asked for is still in flight: wait for it to move on.
            if changes.changed().await.is_err() {
                let held = self.state.lock().expect("imaging state");
                return held
                    .ended
                    .clone()
                    .or_else(|| held.frame.clone())
                    .expect("a frame to answer with");
            }
        }
    }

    /// The JPEG preview of the frame with this id, among the last
    /// `PREVIEWS_KEPT` saved or shown frames, or none (FR-018, 058 FR-002).
    pub fn preview(&self, id: u64) -> Option<Vec<u8>> {
        let held = self.state.lock().expect("imaging state");
        held.previews
            .iter()
            .find(|(kept, _)| *kept == id)
            .map(|(_, jpeg)| jpeg.clone())
    }

    /// The JPEG crop of the preview frame with this id, among the last
    /// `PREVIEWS_KEPT` shown, or none (058 FR-007, FR-008).
    pub fn crop(&self, id: u64) -> Option<Vec<u8>> {
        let held = self.state.lock().expect("imaging state");
        held.crops
            .iter()
            .find(|(kept, _)| *kept == id)
            .map(|(_, jpeg)| jpeg.clone())
    }
}

/// The imaging camera, held for one taker (031 US9). Dropping it releases the
/// camera at once, also when the task that owns it is aborted. It holds no
/// strong reference to the `Imaging` (FR-032).
#[derive(Debug)]
pub struct Lease {
    /// The `Imaging` the camera belongs to, held weakly: a lease keeps no
    /// console alive.
    imaging: Weak<Imaging>,
    /// Which grant this is; the `Drop` clears the holder only while it is
    /// still this one.
    grant: u64,
}

/// The refusal of a lease whose `Imaging` is gone (FR-032).
fn gone() -> Refusal {
    Refusal::conflict("this console takes no imaging frames")
}

impl Lease {
    /// Save this lease's frames in an existing folder relative to the imaging
    /// folder, as `<folder>/<id as six digits>.fits` (035). With Imaging gone,
    /// this does nothing. Dropping the lease clears the folder with its grant.
    pub fn save_in(&self, folder: &str) {
        if let Some(imaging) = self.imaging.upgrade() {
            let mut held = imaging.state.lock().expect("imaging state");
            if held.lease.is_some_and(|(grant, _)| grant == self.grant) {
                held.lease_folder = Some(folder.to_string());
            }
        }
    }

    /// `Imaging::set` for the holder (FR-030): the same checks, refusals,
    /// words and order, less the lease's own. With the `Imaging` gone: 409
    /// `this console takes no imaging frames`.
    pub async fn set(&self, edit: SettingsEdit) -> Result<ImagingView, Refusal> {
        match self.imaging.upgrade() {
            Some(imaging) => imaging.set_as(Some(self.grant), edit).await,
            None => Err(gone()),
        }
    }

    /// Put back the settings of `edit` that are the console's own: the exposure and
    /// the node's copy. They ask nothing of the camera, so unlike `set` this is never
    /// refused while the camera or the link is away, and what a procedure changed for
    /// a while does not stay for the rest of the night.
    pub(crate) fn put_back_own(&self, edit: &SettingsEdit) {
        let Some(imaging) = self.imaging.upgrade() else {
            return;
        };
        let mut guard = imaging.state.lock().expect("imaging state");
        let held: &mut Held = &mut guard;
        if held.lease.is_none_or(|(grant, _)| grant != self.grant) {
            return;
        }
        if let Some(exposure_ms) = edit.exposure_ms {
            held.exposure_ms = exposure_ms;
            if let Some(settings) = &mut held.settings {
                settings.exposure_ms = exposure_ms;
            }
        }
        if let Some(save_at_node) = edit.save_at_node {
            held.save_at_node = save_at_node;
            if let Some(settings) = &mut held.settings {
                settings.save_at_node = save_at_node;
            }
        }
    }

    /// `Imaging::take` for the holder, as `set` (FR-030).
    pub async fn take(&self, purpose: &str) -> Result<ImagingView, Refusal> {
        match self.imaging.upgrade() {
            Some(imaging) => imaging.take_as(Some(self.grant), purpose, true).await,
            None => Err(gone()),
        }
    }
}

impl Drop for Lease {
    /// Release the camera at once (FR-032): nothing is awaited, so a
    /// cancelled task's drop of its lease releases the camera in the instant
    /// the task ends. A lease whose `Imaging` is gone does nothing.
    fn drop(&mut self) {
        if let Some(imaging) = self.imaging.upgrade() {
            let mut held = imaging.state.lock().expect("imaging state");
            if held.lease.is_some_and(|(grant, _)| grant == self.grant) {
                held.lease = None;
                held.lease_folder = None;
            }
        }
    }
}

/// The lease's check (FR-029): a caller whose grant is not the one out is
/// refused with its holder's name. Made under the state's lock, after the
/// state's check and before the frame-in-flight check.
fn held_by(held: &Held, grant: Option<u64>) -> Result<(), Refusal> {
    match held.lease {
        Some((out, holder)) if Some(out) != grant => Err(Refusal::conflict(format!(
            "the imaging camera is held by {holder}"
        ))),
        _ => Ok(()),
    }
}

/// The imaging task's phase: what it is waiting for besides the link.
enum Phase {
    /// No link: waiting for `connected` to turn true.
    NoLink,
    /// A retry state: ask again at the deadline.
    Retry(time::Instant),
    /// Ready: read the status at the deadline.
    Ready(time::Instant),
}

impl Phase {
    fn deadline(&self) -> Option<time::Instant> {
        match self {
            Self::NoLink => None,
            Self::Retry(at) | Self::Ready(at) => Some(*at),
        }
    }
}

/// Why a call of the task's failed, and the state it leaves.
enum Failure {
    /// `no_service` or `no_camera`: the describe status said which.
    Classified(&'static str),
    /// An error state, with the node's or the timeout's words.
    Error(String),
}

/// Classify a status the way a failed describe is classified.
fn classify_status(status: tonic::Status) -> Failure {
    match status.code() {
        tonic::Code::Unimplemented => Failure::Classified("no_service"),
        tonic::Code::FailedPrecondition => Failure::Classified("no_camera"),
        _ => Failure::Error(status.message().to_string()),
    }
}

/// One call of the task's, within `CALL_WAIT`.
async fn call<T, F>(future: F) -> Result<T, Failure>
where
    F: Future<Output = Result<T, tonic::Status>>,
{
    match time::timeout(CALL_WAIT, future).await {
        Err(_) => Err(Failure::Error(NO_ANSWER.to_string())),
        Ok(Err(status)) => Err(classify_status(status)),
        Ok(Ok(value)) => Ok(value),
    }
}

/// Write the state of a failed call: the client is dropped, and outside `error`
/// the view holds nothing of the camera.
fn classify(held: &Arc<Mutex<Held>>, failure: Failure) {
    let mut held = held.lock().expect("imaging state");
    held.client = None;
    held.camera = None;
    held.status = None;
    held.forget_settings();
    match failure {
        Failure::Classified(state) => {
            held.state = state;
            held.error = None;
        }
        Failure::Error(message) => {
            held.state = "error";
            held.error = Some(message);
        }
    }
}

/// Clear everything but the console's own settings, for a dropped link.
fn drop_link(held: &Arc<Mutex<Held>>) {
    let mut held = held.lock().expect("imaging state");
    held.state = "no_link";
    held.error = None;
    held.camera = None;
    held.status = None;
    held.forget_settings();
    held.client = None;
}

/// The settings in force, from the node's answer and the console's own three.
fn settings_view(
    applied: &proto::ImagingSettings,
    camera: &CameraView,
    exposure_ms: f64,
    forward_kib_per_s: Option<u32>,
    save_at_node: bool,
) -> SettingsView {
    SettingsView {
        exposure_ms: exposure_ms.clamp(camera.exposure_ms.min, camera.exposure_ms.max),
        gain: applied.gain,
        offset: applied.offset,
        binning: applied.binning.unwrap_or(1),
        roi: applied.roi.map(RoiView::from).unwrap_or(RoiView {
            x: 0,
            y: 0,
            width: camera.width,
            height: camera.height,
        }),
        cooler_on: applied.cooler_on.unwrap_or(false),
        set_temp_c: applied.set_temp_c,
        forward_kib_per_s,
        save_at_node,
    }
}

/// Connect and describe the camera, and on success read the settings in force
/// and the status, storing the ready state. Answers `Ok(())` or the failure.
async fn attempt(link: &LinkManager, held: &Arc<Mutex<Held>>) -> Result<(), Failure> {
    let mut client = call(link.connect_imaging()).await?;
    let info = call(client.describe()).await?;
    let camera = CameraView::from(info);
    let applied = call(client.configure(proto::ImagingSettings::default())).await?;
    let status = call(client.status()).await?;
    let mut held = held.lock().expect("imaging state");
    held.settings = Some(settings_view(
        &applied,
        &camera,
        held.exposure_ms,
        held.forward_kib_per_s,
        held.save_at_node,
    ));
    held.camera = Some(camera.clone());
    // The camera was described: the relation reads `relation.json` for this
    // camera, and a file made for another is ignored (FR-017); the focus state
    // reads `focus.json` beside it (033 FR-029).
    held.relation.describe(relation::CameraId::from(&camera));
    held.focus.describe(relation::CameraId::from(&camera));
    held.status = Some(StatusView::from(status));
    held.state = "ready";
    held.error = None;
    held.client = Some(client);
    Ok(())
}

/// Race one attempt against the link dropping. Answers the next phase.
async fn establish(
    link: &Arc<LinkManager>,
    held: &Arc<Mutex<Held>>,
    status: &mut watch::Receiver<crate::link::LinkStatus>,
) -> Option<Phase> {
    let attempt = attempt(link, held);
    tokio::select! {
        outcome = status.wait_for(|s| !s.connected) => {
            outcome.ok()?;
            drop_link(held);
            Some(Phase::NoLink)
        }
        result = attempt => match result {
            Ok(()) => Some(Phase::Ready(time::Instant::now() + STATUS_PERIOD)),
            Err(failure) => {
                classify(held, failure);
                Some(Phase::Retry(time::Instant::now() + RETRY_PERIOD))
            }
        },
    }
}

/// Read the camera's status once, racing the link dropping, and answer the next
/// phase. Answers `None` when the link manager is gone.
async fn poll_status(
    held: &Arc<Mutex<Held>>,
    status: &mut watch::Receiver<crate::link::LinkStatus>,
) -> Option<Phase> {
    let poll = {
        let held = held.clone();
        async move {
            let mut client = held
                .lock()
                .expect("imaging state")
                .client
                .clone()
                .expect("a ready imaging client");
            match time::timeout(CALL_WAIT, client.status()).await {
                Err(_) => Err(Failure::Error(NO_ANSWER.to_string())),
                Ok(Err(status)) => Err(classify_status(status)),
                Ok(Ok(reply)) => Ok(StatusView::from(reply)),
            }
        }
    };
    tokio::select! {
        outcome = status.wait_for(|s| !s.connected) => {
            outcome.ok()?;
            drop_link(held);
            Some(Phase::NoLink)
        }
        result = poll => match result {
            Ok(view) => {
                let mut held = held.lock().expect("imaging state");
                let cooler_on = held.settings.as_ref().is_some_and(|s| s.cooler_on);
                held.cooler.note(
                    time::Instant::now(),
                    cooler_on,
                    view.cooler_power,
                    view.temp_c,
                    view.set_temp_c,
                );
                held.status = Some(view);
                Some(Phase::Ready(time::Instant::now() + STATUS_PERIOD))
            }
            Err(failure) => {
                classify(held, failure);
                Some(Phase::Retry(time::Instant::now() + RETRY_PERIOD))
            }
        },
    }
}

/// What woke the task: the connected flag changed, or the phase's deadline came.
#[derive(Clone, Copy)]
enum Wake {
    Link(bool),
    Tick,
}

/// The task that follows the link: it waits on the link's `connected` flag alone,
/// never on a change of the whole status, which every heartbeat changes (031
/// FR-006).
async fn follow(link: Arc<LinkManager>, held: Arc<Mutex<Held>>) {
    let mut status = link.status();
    let mut acted: Option<bool> = None;
    let mut phase = Phase::NoLink;
    loop {
        // Wake on the connected flag differing from the value last acted on, or
        // on the phase's deadline, whichever is first. With no deadline there is
        // nothing to race: waiting on a `None` future would spin.
        let wake = match phase.deadline() {
            None => match status.wait_for(|s| acted != Some(s.connected)).await {
                Ok(value) => Wake::Link(value.connected),
                Err(_) => return,
            },
            Some(deadline) => {
                let flip = status.wait_for(|s| acted != Some(s.connected));
                tokio::select! {
                    outcome = flip => match outcome {
                        Ok(value) => Wake::Link(value.connected),
                        Err(_) => return,
                    },
                    _ = time::sleep_until(deadline) => Wake::Tick,
                }
            }
        };
        let next = match (wake, &phase) {
            (Wake::Link(false), _) => {
                drop_link(&held);
                Some(Phase::NoLink)
            }
            (Wake::Link(true), _) => establish(&link, &held, &mut status).await,
            (Wake::Tick, Phase::Retry(_)) => establish(&link, &held, &mut status).await,
            (Wake::Tick, Phase::Ready(_)) => poll_status(&held, &mut status).await,
            (Wake::Tick, Phase::NoLink) => Some(Phase::NoLink),
        };
        phase = match next {
            Some(phase) => phase,
            None => return,
        };
        if let Wake::Link(connected) = wake {
            acted = Some(connected);
        }
    }
}
