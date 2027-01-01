//! The focus aid and the focus check on the console (033 US5, US8): the focus
//! state the imaging state holds, the task that runs the aid under 031's
//! lease, and `focus` in the imaging view. US9 adds the tile read for the
//! time being and a frame kept for a solve.

use std::{
    path::{Path, PathBuf},
    sync::{Arc, Weak},
    time::Duration,
};

use axum::http::StatusCode;
use serde::{Deserialize, Serialize};
use tokio::{sync::Notify, task::JoinHandle};

use super::{
    aid::{Aid, Median, Sample, Step},
    carry, judge,
    star::{self, Plane, Running, Star},
    FocusReading, Kept, KeptRegion, Mark, Of, Read, Source, Tile, Unmeasurable, Verdict,
};
use crate::imaging::{
    frames::FrameView,
    preview,
    relation::CameraId,
    solver::{ImagingSolver, Region, SolveFrame},
    CameraView, Held, Imaging, ImagingView, Lease, Refusal, RoiEdit, RoiView, SettingsEdit,
};

/// The purpose label of every imaging frame the aid takes (FR-020).
pub const PURPOSE: &str = "focus";
/// The name the aid holds the imaging camera's lease under (FR-021).
pub const HOLDER: &str = "the focus aid";
/// The focus exposure when the request names none (FR-021).
pub const FOCUS_EXPOSURE_MS: f64 = 1000.0;
/// The longest a focus check's longer frames take (102 FR-003): those of the
/// whole sensor at the imaging camera's exposure, when [`FOCUS_EXPOSURE_MS`]
/// shows too few stars there.
pub const CHECK_EXPOSURE_MAX_MS: f64 = 10_000.0;
/// A check judges a whole-sensor reading against the reference times this
/// (102 FR-002): stars toward the corners are wider than the region's.
pub const WHOLE_SENSOR_WIDER: f64 = 1.10;
/// Whole-sensor Rough frames use this binning when the camera offers it (066).
pub const ROUGH_BINNING: u32 = 2;
/// Consecutive lost window frames before returning to Rough (066 FR-012).
pub const LOST_FRAMES: u32 = 3;
/// A focus check ends after this many imaging frames at the latest (FR-026).
pub const CHECK_FRAMES: u64 = 9;
/// A field read ends after this many imaging frames at the latest (096
/// FR-018).
pub const FIELD_FRAMES: u64 = 15;
/// A put-back the scope node refuses while the camera is `ready` is tried
/// again after this long (054), as the scope node waits after its own aborts.
pub const RESTORE_PAUSE: Duration = Duration::from_secs(1);
/// No put-back is tried later than this after the first (054).
pub const RESTORE_WAIT: Duration = Duration::from_secs(5);
/// The words of a search that found no tile to read (FR-022).
const NO_REGION: &str = "no tile of the imaging frame had five stars to measure";

/// The body of `POST /api/imaging/focus` (FR-020, FR-026; 066 FR-008).
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(deny_unknown_fields)]
#[non_exhaustive]
pub struct FocusAsk {
    /// Follow one focus star, starting with binned whole-sensor frames.
    #[serde(default)]
    pub star: bool,
    /// An imaging run's star window closes without reading the field (066 FR-020).
    /// Only the run's console adapter can ask for this, never a request body.
    #[serde(skip)]
    pub for_run: bool,
    /// With `check` the aid runs a focus check, which stops by itself with a
    /// verdict and notes nothing in the record (FR-026).
    #[serde(default)]
    pub check: bool,
    #[serde(default)]
    pub find: bool,
    #[serde(default)]
    pub tile: Option<TileAsk>,
    #[serde(default)]
    pub exposure_ms: Option<f64>,
}

/// The empty JSON body of `POST /api/imaging/focus/pick` (066 FR-015).
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PickAsk {}

/// A tile read for this run only in the body of `POST /api/imaging/focus` (FR-020).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TileAsk {
    pub col: u32,
    pub row: u32,
}

/// The tile asked for, read for this run only (075 FR-002).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct TileView {
    /// Column in the sensor's three by three grid, from 0 to 2.
    pub col: u32,
    /// Row in the sensor's three by three grid, from 0 to 2.
    pub row: u32,
}

/// `focus` in the imaging view (FR-029). Sizes are in `unit`, except `star`
/// and `whole`, whose sizes and places are always in sensor pixels (066).
/// Every `Option` is skipped while `None`.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[non_exhaustive]
pub struct FocusView {
    /// `arcsec` when the console knows the scale, else `px`: sensor pixels.
    pub unit: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub arcsec_per_px: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub region: Option<RegionOut>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub record: Option<RecordOut>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub aid: Option<AidView>,
}

/// The focus region in the view (FR-029): a tile's rectangle in sensor pixels.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct RegionOut {
    pub col: u32,
    pub row: u32,
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
    /// `found` or `fixed` for the kept focus region; `provisional` for a tile
    /// a running aid reads for the time being (US9).
    pub source: &'static str,
}

/// The focus record in the view (FR-029).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct RecordOut {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tonight: Option<SizeAt>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub earlier: Option<SizeAt>,
}

/// A size and when it was read (FR-029), and the altitude it was read at, when
/// known (054).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct SizeAt {
    pub value: f64,
    /// Console Unix seconds.
    pub at: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub alt_deg: Option<f64>,
    /// The earlier part is kept but out of use after Redo (075 FR-012).
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub set_aside: bool,
}

/// `follow` in the aid's view (103 FR-007): how the console stands with keeping
/// the telescope following the sky while a focus star aid runs.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "state", rename_all = "lowercase")]
pub enum Follow {
    /// Track is wanted and no longer waits for a GoTo.
    Following,
    /// Not following yet. `reason` is why, absent until the first answer.
    Waiting {
        #[serde(skip_serializing_if = "Option::is_none")]
        reason: Option<String>,
    },
    /// The observer has stopped; the console asks no more.
    Off,
}

/// The aid's part of the focus view (FR-029): the latest run, running or ended,
/// absent before the first start of this console's run. Non-exhaustive: US8
/// adds `check`.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[non_exhaustive]
pub struct AidView {
    /// `starting`, `finding`, `running` or `ended`.
    pub state: &'static str,
    /// Whether this run is a focus check (FR-026).
    pub check: bool,
    /// Present only while a focus star aid runs and the console keeps the sky
    /// followed for it (103).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub follow: Option<Follow>,
    /// The tile asked for, present while running and after ending (075 FR-002).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tile: Option<TileView>,
    /// `rough` or `fine` while following a focus star (066 FR-010).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stage: Option<&'static str>,
    /// Last Rough frame with no picked star; its preview and crop share this id
    /// (066 FR-037). Absent before the first such frame and outside Rough.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rough_frame: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub star: Option<StarView>,
    /// The observer's Fine stop is reading the field once (066 FR-017).
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub field: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub whole: Option<WholeView>,
    /// A check reads the whole sensor after finding too few stars in a tile
    /// (066 FR-019), in longer frames when they are still too few there (102
    /// FR-003). The kept region is unchanged.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub whole_sensor: bool,
    /// Console Unix seconds at the start.
    pub since: f64,
    pub exposure_ms: f64,
    /// Samples so far.
    pub readings: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cadence_ms: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last: Option<LastView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub median: Option<MedianView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub best: Option<f64>,
    /// `better`, `worse` or `same`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub trend: Option<&'static str>,
    pub found: bool,
    /// `good`, `slightly_soft`, `clearly_out`, `unmeasurable` or `no_record`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub verdict: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reference: Option<ReferenceView>,
    /// The last 120 samples, oldest first; `null` for a frame with too few
    /// stars (FR-019).
    pub history: Vec<Option<f64>>,
    /// `stopped`, `done`, `failed` or `no_region` (FR-026, FR-027).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ended_reason: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub restore_error: Option<String>,
}

/// The focus star while Fine (066 FR-010). Every size and place is in sensor
/// pixels, whatever the focus view's unit. Sizes are absent until measured
/// in a window frame; the pick's size only seeds the first measurement.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct StarView {
    pub window: RoiView,
    pub x: f64,
    pub y: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_px: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub px: Option<f64>,
    pub held: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub best_px: Option<f64>,
    pub passed: bool,
    pub found: bool,
    pub saturated: bool,
    pub lost: u32,
    pub picks: u32,
    pub history: Vec<Option<f64>>,
    /// Last window frame read; its picture is `/api/imaging/frames/N/preview.jpg`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub frame_id: Option<u64>,
}

/// A sparse field's whole-sensor reading, in sensor pixels, shown without
/// judging it or noting it in the focus record (066 FR-017).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct WholeView {
    pub px: f64,
    pub stars: u32,
}

/// The last sample in the view (FR-025): whatever the frame was.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct LastView {
    pub frame_id: u64,
    /// The middle of the exposure, console Unix seconds.
    pub at: f64,
    /// `reading`, `settling`, `too_few_stars` or `far_out`.
    pub state: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub value: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stars: Option<u32>,
    /// The altitude the frame was read at, when known (054).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub alt_deg: Option<f64>,
}

/// The median of the readings held in the view (FR-025).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct MedianView {
    pub value: f64,
    pub readings: usize,
}

/// What a reading was judged against (FR-025): the record, carried to the
/// reading's altitude when both altitudes are known (054).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct ReferenceView {
    pub value: f64,
    /// `tonight` or `earlier`.
    pub of: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub carried: Option<CarriedView>,
}

/// The record a reference was carried from, and the two altitudes (054): the
/// record's own size in the view's unit, the altitude it was read at, and the
/// reading's.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct CarriedView {
    pub from: f64,
    pub from_alt_deg: f64,
    pub alt_deg: f64,
}

/// The focus state the imaging state holds: what the console keeps about focus
/// for one camera — the `Kept` of `focus.json` — the latest run and the signal
/// its end wakes. Its fields are private; `Imaging::view` reads them through
/// [`view`].
#[derive(Debug)]
pub(in crate::imaging) struct State {
    kept: Kept,
    run: Option<Run>,
    /// Woken once the run's lifecycle is `ended`, after the lease is dropped.
    ended: Arc<Notify>,
    /// The region an aid could not take back, and its put-back's words (054):
    /// kept here, not with the run, so a later run does not lose it.
    left: Option<(RoiView, String)>,
}

impl State {
    /// Nothing known yet; the `Kept` of `path`, nothing read.
    pub(in crate::imaging) fn new(path: PathBuf) -> Self {
        Self {
            kept: Kept::new(path),
            run: None,
            ended: Arc::new(Notify::new()),
            left: None,
        }
    }

    /// The camera was described: the `Kept` reads `focus.json` for it (FR-029),
    /// and a region an aid left is no longer named (054).
    pub(in crate::imaging) fn describe(&mut self, camera: CameraId) {
        self.kept.describe(camera);
        self.left = None;
    }

    /// The observer changed the settings (054): a region an aid left is now theirs.
    pub(in crate::imaging) fn forget_left(&mut self) {
        self.left = None;
    }

    /// The words of the region an aid could not take back, while that region is
    /// still the one in force (054).
    fn left_in(&self, roi: RoiView) -> Option<&str> {
        self.left
            .as_ref()
            .filter(|(left, _)| *left == roi)
            .map(|(_, words)| words.as_str())
    }

    /// End the run's task, for `Drop` (the run's lifecycle stays as it is).
    pub(in crate::imaging) fn abort_task(&mut self) {
        if let Some(task) = self.run.as_mut().and_then(|run| run.task.take()) {
            task.abort();
        }
    }

    /// Whether an aid or a check is running (FR-029).
    fn running(&self) -> bool {
        self.run.as_ref().is_some_and(Run::running)
    }

    /// The signal the run's end wakes, to make a `Notified` of before the
    /// lifecycle is read.
    fn end_signal(&self) -> Arc<Notify> {
        self.ended.clone()
    }

    fn begin(&mut self, run: Run) {
        self.run = Some(run);
    }

    fn set_task(&mut self, task: JoinHandle<()>) {
        if let Some(run) = self.run.as_mut() {
            run.task = Some(task);
        }
    }

    /// Mark the stop; answers whether a run was running to be stopped.
    fn mark_stop(&mut self) -> bool {
        match self.run.as_mut().filter(|run| run.running()) {
            Some(run) => {
                run.stop = true;
                true
            }
            None => false,
        }
    }
}

/// One run of the aid, starting until ended. Everything the task reports lives
/// here, under the imaging state's lock; nothing is awaited while it is held.
#[derive(Debug)]
struct Run {
    /// `starting`, `finding`, `running` or `ended`.
    lifecycle: &'static str,
    /// Whether this run is a focus check (FR-026).
    check: bool,
    /// The tile asked for; its readings change nothing kept (075 FR-001).
    tile: Option<Tile>,
    /// Console Unix seconds at the start.
    since: f64,
    exposure_ms: f64,
    /// What the console says of following the sky, when it does that for this run.
    follow: Option<Follow>,
    aid: Aid,
    stage: Option<&'static str>,
    rough_frame: Option<u64>,
    star: Option<StarRun>,
    field: bool,
    whole: Option<WholeView>,
    whole_sensor: bool,
    /// Rough and window frames, never reset by a pick (066 FR-010).
    star_frames: u64,
    /// Pick another star on the next Rough frame (066 FR-015).
    repick: bool,
    /// Each picked star's last measured place, in sensor pixels (066 FR-013).
    picked: Vec<(f64, f64)>,
    /// A stop was asked for (FR-027).
    stop: bool,
    /// The run's task; taken by `abort_task`.
    task: Option<JoinHandle<()>>,
    /// When the last sample was pushed, console Unix seconds.
    sampled_at: Option<f64>,
    cadence_ms: Option<f64>,
    last: Option<LastView>,
    verdict: Option<Verdict>,
    /// The reference the verdict was judged against, as it stood before the
    /// reading was noted (FR-025).
    reference: Option<(f64, Of)>,
    /// The record the reference was carried from, its altitude and the
    /// reading's, when it was carried (054): the record's own size in pixels.
    carried: Option<(f64, f64, f64)>,
    /// What the last settled reading showed.
    shown: Option<Shown>,
    /// The median shown in place of the readings held: the last settled one,
    /// once a field read has run out of frames (096 FR-018), or the middle
    /// size a check's nine unsettled frames were judged by (102 FR-005).
    median: Option<Median>,
    ended_reason: Option<&'static str>,
    error: Option<String>,
    restore_error: Option<String>,
    /// The last frame saved, whose file goes when the next is saved (FR-024).
    previous: Option<(u64, Option<String>)>,
    /// The tile the run reads for the time being, while no tile could be
    /// measured and the far-out one with the smallest size stands in, kept as
    /// no region (FR-037); `None` once a region is kept. The view shows it as
    /// the region while the run is not `ended`.
    provisional: Option<Tile>,
}

impl Run {
    fn new(since: f64, exposure_ms: f64, check: bool, star: bool) -> Self {
        Self {
            lifecycle: "starting",
            check,
            tile: None,
            since,
            exposure_ms,
            follow: None,
            aid: Aid::new(),
            stage: star.then_some("rough"),
            rough_frame: None,
            star: None,
            field: false,
            whole: None,
            whole_sensor: false,
            star_frames: 0,
            repick: false,
            picked: Vec::new(),
            stop: false,
            task: None,
            sampled_at: None,
            cadence_ms: None,
            last: None,
            verdict: None,
            reference: None,
            carried: None,
            shown: None,
            median: None,
            ended_reason: None,
            error: None,
            restore_error: None,
            previous: None,
            provisional: None,
        }
    }

    fn running(&self) -> bool {
        matches!(self.lifecycle, "starting" | "finding" | "running")
    }
}

/// A settled reading as the run showed it, its fields those of `Run`.
#[derive(Debug, Clone, Copy)]
struct Shown {
    median: Median,
    verdict: Verdict,
    reference: Option<(f64, Of)>,
    carried: Option<(f64, f64, f64)>,
}

/// One pick's window and measurements; a fresh pick starts a fresh `Running`.
#[derive(Debug)]
struct StarRun {
    window: RoiView,
    running: Running,
    x: f64,
    y: f64,
    pick_px: f64,
    last_px: Option<f64>,
    saturated: bool,
    lost: u32,
    picks: u32,
    frame_id: Option<u64>,
}

/// The words of each state that is not `ready`, as 031's own `set` refuses
/// them (FR-020); written out here because 031's are private to its modules.
pub(in crate::imaging) fn state_refusal(state: &str, error: Option<&str>) -> Refusal {
    match state {
        "no_link" => Refusal::conflict("the scope node is not connected"),
        "no_service" => Refusal::conflict("this scope node has no imaging service"),
        "no_camera" => Refusal::conflict("this scope node has no imaging camera"),
        _ => Refusal::conflict(format!(
            "the imaging camera is not answering: {}",
            error.unwrap_or_default()
        )),
    }
}

/// The settings of one turn of the aid, or of the settings put back: exactly
/// the four keys the aid owns (FR-021).
pub(in crate::imaging) fn edit(
    exposure_ms: f64,
    binning: u32,
    roi: Option<RoiEdit>,
    save_at_node: bool,
) -> SettingsEdit {
    SettingsEdit {
        exposure_ms: Some(exposure_ms),
        binning: Some(binning),
        roi: Some(roi),
        save_at_node: Some(save_at_node),
        ..SettingsEdit::default()
    }
}

/// A file's place under the imaging folder, split for the platform's
/// separators.
pub(in crate::imaging) fn place(root: &Path, relative: &str) -> PathBuf {
    let mut path = root.to_path_buf();
    for part in relative.split('/') {
        path.push(part);
    }
    path
}

impl Imaging {
    /// Start the focus aid (FR-020, FR-021): the eight refusals in order, then
    /// the lease asked for as [`HOLDER`], a new run in the focus state and the
    /// task that runs it. A refused start has changed nothing.
    pub async fn focus_start(self: &Arc<Self>, ask: FocusAsk) -> Result<ImagingView, Refusal> {
        // Checks 1 to 7 under one acquisition of the state's lock, from its own
        // fields: `Imaging::solver`, `holder` and the view take the lock
        // themselves and are not called while it is held.
        let tile;
        let exposure_ms;
        let longer_ms;
        let (solver, camera) = {
            let held = self.state.lock().expect("imaging state");
            // 1. The camera's state, with 031's words (FR-020).
            if held.state != "ready" {
                return Err(state_refusal(held.state, held.error.as_deref()));
            }
            // 2. No solver (FR-020).
            let Some(solver) = held.solver.clone().map(|held| held.0) else {
                return Err(Refusal::conflict("this console has no imaging solver"));
            };
            // 3. An aid is running (FR-020).
            if held.focus.running() {
                return Err(Refusal::conflict("the focus aid is already running"));
            }
            // 4. A frame in flight that no lease guards (FR-020): while a
            //    lease is out this is passed over, whatever the frame's state,
            //    and check 8 answers with the holder's name.
            if held.lease.is_none()
                && held
                    .frame
                    .as_ref()
                    .is_some_and(|frame| matches!(frame.state, "exposing" | "receiving"))
            {
                return Err(Refusal::conflict("an exposure is in progress"));
            }
            // 5. Both (FR-020).
            if ask.find && ask.tile.is_some() {
                return Err(Refusal::bad_request("give find or tile, not both"));
            }
            if ask.star && (ask.find || ask.tile.is_some() || ask.check) {
                return Err(Refusal::bad_request(
                    "give star alone, without find, tile or check",
                ));
            }
            // 6. A tile the grid does not hold (FR-020).
            tile = match ask.tile {
                Some(tile) => match Tile::new(tile.col, tile.row) {
                    Some(tile) => Some(tile),
                    None => {
                        return Err(Refusal::bad_request(
                            "tile col and row must each be 0, 1 or 2",
                        ))
                    }
                },
                None => None,
            };
            // 7. The exposure against the camera's range, with 031's words
            //    (FR-020).
            if let Some(exposure_ms) = ask.exposure_ms {
                let camera = held.camera.as_ref().expect("a ready camera");
                if !exposure_ms.is_finite()
                    || exposure_ms < camera.exposure_ms.min
                    || exposure_ms > camera.exposure_ms.max
                {
                    return Err(Refusal::bad_request(format!(
                        "exposure_ms {exposure_ms} is outside the camera's range {}–{} ms",
                        camera.exposure_ms.min, camera.exposure_ms.max
                    )));
                }
            }
            // A check takes the focus exposure too, unless its request names
            // one (102 FR-001). Without one it may go on to longer frames: the
            // imaging camera's exposure in force, held to the check's bound,
            // when that is longer (102 FR-003).
            exposure_ms = ask.exposure_ms.unwrap_or(FOCUS_EXPOSURE_MS);
            longer_ms = held
                .settings
                .as_ref()
                .filter(|_| ask.check && ask.exposure_ms.is_none())
                .map(|settings| settings.exposure_ms.min(CHECK_EXPOSURE_MAX_MS))
                .filter(|&longer| longer > FOCUS_EXPOSURE_MS);
            (solver, held.camera.clone().expect("a described camera"))
        };
        // 8. The lease, asked for last so a refused start never held the
        //    camera (FR-021); it also keeps two starts apart.
        let lease = self.lease(HOLDER)?;
        let config = Config {
            solver,
            camera,
            check: ask.check,
            star: ask.star,
            for_run: ask.for_run,
            find: ask.find,
            tile,
            exposure_ms,
            longer_ms,
        };
        {
            let mut held = self.state.lock().expect("imaging state");
            held.focus.begin(Run::new(
                self.clock.now(),
                config.exposure_ms,
                config.check,
                config.star,
            ));
        }
        let task = tokio::spawn(run(Arc::downgrade(self), lease, config, self.root.clone()));
        self.state
            .lock()
            .expect("imaging state")
            .focus
            .set_task(task);
        Ok(self.view())
    }

    /// Ask a Fine star run for another pick between frames (066 FR-015).
    pub fn focus_pick(&self, _ask: PickAsk) -> Result<ImagingView, Refusal> {
        {
            let mut held = self.state.lock().expect("imaging state");
            let run = held
                .focus
                .run
                .as_mut()
                .filter(|run| run.running() && run.stage == Some("fine") && !run.stop)
                .ok_or_else(|| Refusal::conflict("no focus star is being followed"))?;
            run.repick = true;
        }
        Ok(self.view())
    }

    /// Stop the aid and wait until it has ended, so the camera is free and the
    /// settings are back (FR-028). With nothing running: the view, changed
    /// nothing.
    pub async fn focus_stop(&self) -> ImagingView {
        let running = self.state.lock().expect("imaging state").focus.mark_stop();
        if running {
            // The exposure in flight is the aid's own; ending it lets the task
            // see the stop within one frame.
            self.abort().await;
            // The `Notified` is made first and the lifecycle read after, so an
            // end between the two cannot be missed.
            let signal = self.state.lock().expect("imaging state").focus.end_signal();
            loop {
                let notified = signal.notified();
                if !self.focus_running() {
                    break;
                }
                notified.await;
            }
        }
        self.view()
    }

    /// Say how following the sky stands for the aid that began at `since`
    /// (103 FR-007). Answers false, changing nothing, once that aid no longer
    /// runs, so a late answer never lands on the next one.
    pub(crate) fn set_focus_follow(&self, since: f64, follow: Follow) -> bool {
        let mut held = self.state.lock().expect("imaging state");
        match held.focus.run.as_mut() {
            Some(run) if run.running() && run.since == since => {
                run.follow = Some(follow);
                true
            }
            _ => false,
        }
    }

    /// Whether the aid that began at `since` still runs.
    pub(crate) fn focus_runs_since(&self, since: f64) -> bool {
        let held = self.state.lock().expect("imaging state");
        held.focus
            .run
            .as_ref()
            .is_some_and(|run| run.running() && run.since == since)
    }

    /// The observer has stopped: an aid that was following the sky says `off`
    /// at once (103 FR-007).
    pub(crate) fn stop_focus_follow(&self) {
        let mut held = self.state.lock().expect("imaging state");
        if let Some(follow) = held.focus.run.as_mut().and_then(|run| run.follow.as_mut()) {
            *follow = Follow::Off;
        }
    }

    /// Whether an aid or a check is running, whatever the camera's state
    /// (FR-029). It keeps nobody out: the lease does that.
    pub fn focus_running(&self) -> bool {
        self.state.lock().expect("imaging state").focus.running()
    }

    /// The focus view once no aid or check is running (FR-026), so the camera
    /// is free and the settings are back; `None` when the view has no
    /// `focus`. With nothing running: that view at once.
    pub async fn focus_ended(&self) -> Option<FocusView> {
        // The `Notified` is made first and the lifecycle read after, so an
        // end between the two cannot be missed.
        let signal = self.state.lock().expect("imaging state").focus.end_signal();
        loop {
            let notified = signal.notified();
            if !self.focus_running() {
                break;
            }
            notified.await;
        }
        self.view().focus
    }
}

/// What the task needs beside the `Imaging` it serves and the lease it owns.
struct Config {
    solver: Arc<dyn ImagingSolver>,
    camera: CameraView,
    /// Whether this run is a focus check (FR-026).
    check: bool,
    star: bool,
    for_run: bool,
    find: bool,
    tile: Option<Tile>,
    exposure_ms: f64,
    /// The exposure a check's longer frames take, when it has any (102 FR-003).
    longer_ms: Option<f64>,
}

/// The settings the aid remembered and puts back (FR-021, FR-027). `roi: None`
/// is the whole sensor.
#[derive(Debug, Clone)]
pub(in crate::imaging) struct Remembered {
    exposure_ms: f64,
    binning: u32,
    save_at_node: bool,
    roi: Option<RoiEdit>,
}

impl Remembered {
    pub(in crate::imaging) fn edit(&self) -> SettingsEdit {
        edit(self.exposure_ms, self.binning, self.roi, self.save_at_node)
    }
}

/// How the run ended (FR-027), and what is put back first.
struct Ended {
    reason: &'static str,
    /// The words, for every reason but `stopped`.
    error: Option<String>,
    restore: Option<Remembered>,
}

impl Ended {
    fn failed(error: String) -> Self {
        Self {
            reason: "failed",
            error: Some(error),
            restore: None,
        }
    }

    fn stopped() -> Self {
        Self {
            reason: "stopped",
            error: None,
            restore: None,
        }
    }

    /// A check ended by itself (FR-026).
    fn done() -> Self {
        Self {
            reason: "done",
            error: None,
            restore: None,
        }
    }
}

/// The task that runs the aid (FR-021 to FR-027): it owns the lease from its
/// first line to its last, and holds the `Imaging` weakly, so dropping the last
/// `Arc` ends it.
async fn run(imaging: Weak<Imaging>, lease: Lease, config: Config, root: PathBuf) {
    let Some(imaging) = imaging.upgrade() else {
        return;
    };
    let end = steps(&imaging, &lease, &config, &root).await;
    finish(&imaging, lease, end).await;
}

/// The task's five steps: remember, choose the region, set, one frame after
/// another, end (FR-021 to FR-027).
async fn steps(imaging: &Arc<Imaging>, lease: &Lease, config: &Config, root: &Path) -> Ended {
    set_tile(imaging, config.tile);
    // 1. Remember the settings in force (FR-021). A camera that left `ready`
    //    after the start's checks ends the run at once: nothing is remembered,
    //    so nothing is put back.
    let Some(remembered) = remember(imaging) else {
        return state_ended(imaging);
    };
    if config.star {
        let mut end = star_steps(imaging, lease, config, root).await;
        // Only the observer's stop while Fine starts a field read. Keep the
        // star's Running for the record's passed flag, but hide its view now.
        let field = {
            let mut held = imaging.state.lock().expect("imaging state");
            let run = held.focus.run.as_mut().expect("the run");
            if !config.for_run && end.reason == "stopped" && run.stop && run.stage == Some("fine") {
                run.stop = false;
                run.field = true;
                run.stage = None;
                true
            } else {
                false
            }
        };
        if field {
            end = field_read(imaging, lease, config, root).await;
        }
        return with(end, remembered);
    }
    let sensor = Region {
        x: 0,
        y: 0,
        width: config.camera.width,
        height: config.camera.height,
    };
    let b0 = *config.camera.binnings.iter().min().unwrap_or(&1);
    // 2. Choose the region (FR-021): the tile asked for, for this run only; else
    //    a search, with `find` or with nothing kept; else the kept one. A
    //    search that no tile could be measured leaves the aid on the far-out
    //    tile with the smallest size, read for the time being and kept as no
    //    region (FR-037).
    let kept = imaging
        .state
        .lock()
        .expect("imaging state")
        .focus
        .kept
        .region()
        .map(|region| region.tile());
    let (mut tile, mut provisional) = match config.tile {
        Some(tile) => (tile, false),
        None => match (!config.find, kept) {
            (true, Some(tile)) => (tile, false),
            _ => match search(imaging, lease, config, root, b0).await {
                Ok(Found::Best(best, reading)) => {
                    keep_tile(imaging, KeptRegion::found(sensor, b0, best, &reading));
                    (best, false)
                }
                Ok(Found::FarOut(far_out)) => (far_out, true),
                Ok(Found::Whole(reading)) if config.check => {
                    let (ms, first) = (config.exposure_ms, Some(reading));
                    let end = whole_sensor_check(imaging, lease, config, root, ms, first).await;
                    return with(end, remembered);
                }
                Ok(found @ (Found::None | Found::Sparse | Found::Whole(_))) => {
                    // A check whose search frame held too few stars goes on in
                    // longer frames, when it has any (102 FR-003).
                    if let (Found::Sparse, Some(longer)) = (found, config.longer_ms) {
                        let end =
                            whole_sensor_check(imaging, lease, config, root, longer, None).await;
                        return with(end, remembered);
                    }
                    return Ended {
                        reason: "no_region",
                        error: Some(NO_REGION.to_string()),
                        restore: Some(remembered),
                    };
                }
                Err(end) => return with(end, remembered),
            },
        },
    };
    set_provisional(imaging, provisional.then_some(tile));
    // 3. Set the focus exposure, the smallest binning, that region and no node
    //    copy (FR-021). A failed set ends the run with the refusal's words.
    if let Err(refusal) = set_region(lease, config.exposure_ms, sensor, b0, tile).await {
        return with(Ended::failed(refusal.message), remembered);
    }
    set_lifecycle(imaging, "running");
    // 4. One frame, repeated (FR-023 to FR-025).
    loop {
        // a. A stop asked for ends the run (FR-027).
        if stop_asked(imaging) {
            return with(Ended::stopped(), remembered);
        }
        let frame = match one_frame(imaging, lease, root).await {
            Ok(frame) => frame,
            Err(end) => return with(end, remembered),
        };
        // e. The saved frame as the solver needs it, and the reading of the
        //    whole of it (FR-023). The scale is read again at each use, since a
        //    solve can end while the aid runs.
        let read = match read_frame(imaging, config, root, &frame).await {
            Ok(read) => read,
            Err(end) => return with(end, remembered),
        };
        if config.check && matches!(read, Err(Unmeasurable::TooFewStars { .. })) {
            // The sparse tile contributes no sample. Continue on whole frames,
            // keeping the region and judging against the same record (066 FR-019).
            let ms = config.exposure_ms;
            let end = whole_sensor_check(imaging, lease, config, root, ms, None).await;
            return with(end, remembered);
        }
        // f to h: one critical section, no await inside it. `at` is the middle
        // of the exposure, and `alt` the altitude Track's target had then (054).
        let at = frame.start.expect("a saved frame") + frame.exposure_ms / 2000.0;
        let settled = note(imaging, &read, frame.id, at, altitude(imaging, at)).settled;
        // i. A check ends by itself (FR-026): at its first settled reading,
        //    with that reading's verdict; at its first unmeasurable frame,
        //    with that frame's verdict; or after `CHECK_FRAMES` imaging frames
        //    with neither, with the verdict on their middle size (102 FR-005).
        //    It never reaches step j.
        if config.check && check_ends(imaging, settled.is_some(), read.is_err()) {
            return with(Ended::done(), remembered);
        }
        // j. While the run's tile is one read for the time being, each settled
        //    reading starts the search again (FR-037). A best tile is kept
        //    and the aid goes on there; without one, whether or not that
        //    search found a far-out tile, the aid goes on with the tile it had
        //    and never ends `no_region`. The `Aid` is not reset: the readings
        //    held carry over, and a reading on the new tile that differs by
        //    more than 15% is a change like any other. Only the readings held
        //    for the record go when the tile moves (096 FR-016).
        if provisional && settled.is_some() {
            match search(imaging, lease, config, root, b0).await {
                Ok(Found::Best(best, reading)) => {
                    keep_tile(imaging, KeptRegion::found(sensor, b0, best, &reading));
                    if best != tile {
                        another_tile(imaging);
                    }
                    tile = best;
                    provisional = false;
                    set_provisional(imaging, None);
                }
                Ok(_) => {}
                Err(end) => return with(end, remembered),
            }
            if let Err(refusal) = set_region(lease, config.exposure_ms, sensor, b0, tile).await {
                return with(Ended::failed(refusal.message), remembered);
            }
            set_lifecycle(imaging, "running");
        }
    }
}

/// A check's whole-sensor fallback (066 FR-019) in frames of `exposure_ms`,
/// with the search frame's reading as its first sample when no tile was found.
/// Each exposure is a step that starts with no readings: a frame with too few
/// stars while the check has longer ones to take is not counted, and the step
/// starts again in those (102 FR-003). The check's ordinary settlement,
/// unmeasurable and frame-count limits apply; nothing is noted.
async fn whole_sensor_check(
    imaging: &Arc<Imaging>,
    lease: &Lease,
    config: &Config,
    root: &Path,
    mut exposure_ms: f64,
    mut first: Option<FocusReading>,
) -> Ended {
    let b0 = *config.camera.binnings.iter().min().unwrap_or(&1);
    'step: loop {
        if let Err(refusal) = lease.set(edit(exposure_ms, b0, None, false)).await {
            return Ended::failed(refusal.message);
        }
        {
            let mut held = imaging.state.lock().expect("imaging state");
            let run = held.focus.run.as_mut().expect("the run");
            run.whole_sensor = true;
            run.provisional = None;
            run.lifecycle = "running";
            run.exposure_ms = exposure_ms;
            run.aid = Aid::new();
        }
        loop {
            if stop_asked(imaging) {
                return Ended::stopped();
            }
            let (read, id, at) = match first.take() {
                Some(reading) => (Ok(reading), reading.frame_id, reading.at),
                None => {
                    let frame = match one_frame(imaging, lease, root).await {
                        Ok(frame) => frame,
                        Err(end) => return end,
                    };
                    let read = match read_frame(imaging, config, root, &frame).await {
                        Ok(read) => read,
                        Err(end) => return end,
                    };
                    let at = frame.start.expect("a saved frame") + frame.exposure_ms / 2000.0;
                    (read, frame.id, at)
                }
            };
            if matches!(read, Err(Unmeasurable::TooFewStars { .. })) {
                if let Some(longer) = config.longer_ms.filter(|&longer| longer > exposure_ms) {
                    exposure_ms = longer;
                    continue 'step;
                }
            }
            let settled = note(imaging, &read, id, at, altitude(imaging, at)).settled;
            if check_ends(imaging, settled.is_some(), read.is_err()) {
                return Ended::done();
            }
        }
    }
}

/// Read a saved frame through the imaging solver, just as a check reads it.
async fn read_frame(
    imaging: &Arc<Imaging>,
    config: &Config,
    root: &Path,
    frame: &FrameView,
) -> Result<Read, Ended> {
    let (Some(width), Some(height), Some(bits), Some(binning), Some(start), Some(file)) = (
        frame.width,
        frame.height,
        frame.bits,
        frame.binning,
        frame.start,
        frame.file.as_ref(),
    ) else {
        return Err(Ended::failed("the imaging frame was not saved".into()));
    };
    let solve_frame = SolveFrame {
        path: place(root, file),
        width,
        height,
        bits,
        bayer: frame.bayer.clone(),
        binning,
        roi: Region::from(frame.roi),
        start,
        exposure_s: frame.exposure_ms / 1000.0,
    };
    super::read(
        config.solver.as_ref(),
        solve_frame,
        frame.id,
        None,
        imaging.scale_arcsec_per_px(),
    )
    .await
    .map_err(|error| Ended::failed(error.message()))
}

/// The observer's Fine stop searches once for a best tile. A sparse field's
/// whole reading is shown only; far-out tiles give no reading. A chosen tile
/// is read until its first record reading, its first unmeasurable frame or
/// `FIELD_FRAMES` frames (096 FR-018).
async fn field_read(imaging: &Arc<Imaging>, lease: &Lease, config: &Config, root: &Path) -> Ended {
    let b0 = *config.camera.binnings.iter().min().unwrap_or(&1);
    let sensor = Region {
        x: 0,
        y: 0,
        width: config.camera.width,
        height: config.camera.height,
    };
    let found = match search(imaging, lease, config, root, b0).await {
        Ok(found) => found,
        Err(end) => return end,
    };
    if stop_asked(imaging) {
        return Ended::stopped();
    }
    let tile = match found {
        Found::Best(tile, reading) => {
            keep_tile(imaging, KeptRegion::found(sensor, b0, tile, &reading));
            tile
        }
        Found::Whole(reading) => {
            let mut held = imaging.state.lock().expect("imaging state");
            held.focus.run.as_mut().expect("the run").whole = Some(WholeView {
                px: reading.px,
                stars: reading.stars,
            });
            return Ended::done();
        }
        Found::FarOut(_) | Found::Sparse | Found::None => return Ended::done(),
    };
    if let Err(refusal) = set_region(lease, config.exposure_ms, sensor, b0, tile).await {
        return Ended::failed(refusal.message);
    }
    set_lifecycle(imaging, "running");
    loop {
        if stop_asked(imaging) {
            return Ended::stopped();
        }
        let frame = match one_frame(imaging, lease, root).await {
            Ok(frame) => frame,
            Err(end) => return end,
        };
        let read = match read_frame(imaging, config, root, &frame).await {
            Ok(read) => read,
            Err(end) => return end,
        };
        if stop_asked(imaging) {
            return Ended::stopped();
        }
        let at = frame.start.expect("a saved frame") + frame.exposure_ms / 2000.0;
        let record = note(imaging, &read, frame.id, at, altitude(imaging, at)).record;
        if field_ends(imaging, record.is_some(), read.is_err()) {
            return Ended::done();
        }
    }
}

/// Rough retries whole-sensor frames until a pick; Fine reads every window
/// frame directly, without the imaging solver or the focus record (066 FR-009).
async fn star_steps(imaging: &Arc<Imaging>, lease: &Lease, config: &Config, root: &Path) -> Ended {
    let b0 = *config.camera.binnings.iter().min().unwrap_or(&1);
    let rough = if config.camera.binnings.contains(&ROUGH_BINNING) {
        ROUGH_BINNING
    } else {
        b0
    };
    if let Err(refusal) = lease
        .set(edit(config.exposure_ms, rough, None, false))
        .await
    {
        return Ended::failed(refusal.message);
    }
    set_lifecycle(imaging, "finding");
    let mut windowed = false;
    loop {
        if stop_asked(imaging) {
            return Ended::stopped();
        }
        let fine = {
            let mut held = imaging.state.lock().expect("imaging state");
            let run = held.focus.run.as_mut().expect("the run");
            if run.repick {
                run.stage = Some("rough");
                run.lifecycle = "finding";
            }
            run.stage == Some("fine")
        };
        if !fine && windowed {
            if let Err(refusal) = lease
                .set(edit(config.exposure_ms, rough, None, false))
                .await
            {
                return Ended::failed(refusal.message);
            }
            windowed = false;
        }
        let frame = match one_frame(imaging, lease, root).await {
            Ok(frame) => frame,
            Err(end) => return end,
        };
        let expect = {
            let held = imaging.state.lock().expect("imaging state");
            held.focus
                .run
                .as_ref()
                .expect("the run")
                .star
                .as_ref()
                .filter(|_| fine)
                .map(|star| star.running.median().unwrap_or(star.pick_px))
        };
        let (plane, crop) = match star_frame(root, &frame, expect.is_none()).await {
            Ok(decoded) => decoded,
            Err(end) => return end,
        };
        {
            let mut held = imaging.state.lock().expect("imaging state");
            let run = held.focus.run.as_mut().expect("the run");
            run.star_frames += 1;
            let now = imaging.clock.now();
            run.cadence_ms = run.sampled_at.map(|at| (now - at) * 1000.0);
            run.sampled_at = Some(now);
        }
        match expect {
            None => {
                let before = {
                    let held = imaging.state.lock().expect("imaging state");
                    let run = held.focus.run.as_ref().expect("the run");
                    run.repick.then(|| run.picked.clone())
                };
                let picked = match before {
                    Some(before) => star::pick_other(&plane, &before),
                    None => star::pick(&plane),
                };
                let Some(picked) = picked else {
                    let mut held = imaging.state.lock().expect("imaging state");
                    if let Some(jpeg) = crop {
                        held.crops.push((frame.id, jpeg));
                        while held.crops.len() > preview::PREVIEWS_KEPT {
                            held.crops.remove(0);
                        }
                    }
                    held.focus.run.as_mut().expect("the run").rough_frame = Some(frame.id);
                    continue;
                };
                let window = match set_window(lease, config, b0, picked.x, picked.y).await {
                    Ok(window) => window,
                    Err(refusal) => return Ended::failed(refusal.message),
                };
                let mut held = imaging.state.lock().expect("imaging state");
                let run = held.focus.run.as_mut().expect("the run");
                let picks = run.star.as_ref().map_or(1, |star| star.picks + 1);
                run.picked.push((picked.x, picked.y));
                run.repick = false;
                run.star = Some(StarRun {
                    window,
                    running: Running::new(),
                    x: picked.x,
                    y: picked.y,
                    pick_px: picked.px,
                    last_px: None,
                    saturated: false,
                    lost: 0,
                    picks,
                    frame_id: None,
                });
                run.stage = Some("fine");
                run.rough_frame = None;
                run.lifecycle = "running";
                windowed = true;
            }
            Some(expect) => {
                let reading = star::measure_window(&plane, expect);
                let recenter = note_star(imaging, &frame, &reading);
                if let Some((x, y)) = recenter {
                    let window = match set_window(lease, config, b0, x, y).await {
                        Ok(window) => window,
                        Err(refusal) => return Ended::failed(refusal.message),
                    };
                    let mut held = imaging.state.lock().expect("imaging state");
                    let star = held.focus.run.as_mut().unwrap().star.as_mut().unwrap();
                    star.window = window;
                }
            }
        }
    }
}

/// Read the saved linear samples off the async executor, one decode per frame.
/// Rough also makes its crop here from the same samples (066 FR-037).
async fn star_frame(
    root: &Path,
    frame: &FrameView,
    rough: bool,
) -> Result<(Plane, Option<Vec<u8>>), Ended> {
    let (Some(file), Some(binning)) = (&frame.file, frame.binning) else {
        return Err(Ended::failed("the imaging frame was not saved".into()));
    };
    let path = place(root, file);
    let bayer = frame.bayer.clone();
    tokio::task::spawn_blocking(move || {
        let bytes = std::fs::read(path).map_err(|error| Ended::failed(error.to_string()))?;
        let image = crate::imaging::fits::decode(&bytes)
            .map_err(|error| Ended::failed(error.to_string()))?;
        let plane = Plane::new(
            &image.samples,
            image.width,
            image.height,
            image.bits,
            bayer.as_deref(),
            binning,
        );
        let crop = if rough {
            preview::jpeg(&preview::crop(
                &image.samples,
                image.width,
                image.height,
                image.bits,
                bayer.as_deref(),
            ))
        } else {
            None
        };
        Ok((plane, crop))
    })
    .await
    .unwrap_or_else(|error| Err(Ended::failed(error.to_string())))
}

/// Binning and the window are always set together through the held lease.
async fn set_window(
    lease: &Lease,
    config: &Config,
    b0: u32,
    x: f64,
    y: f64,
) -> Result<RoiView, Refusal> {
    let (x, y, width, height) = star::window(x, y, config.camera.width, config.camera.height);
    lease
        .set(edit(
            config.exposure_ms,
            b0,
            Some(RoiEdit {
                x,
                y,
                width,
                height,
            }),
            false,
        ))
        .await?;
    Ok(RoiView {
        x,
        y,
        width,
        height,
    })
}

/// Keep the last window reading in sensor coordinates and the middle of five.
/// A drift over a quarter window asks the task to move it, retaining `Running`.
fn note_star(imaging: &Arc<Imaging>, frame: &FrameView, reading: &Star) -> Option<(f64, f64)> {
    let mut held = imaging.state.lock().expect("imaging state");
    let run = held.focus.run.as_mut()?;
    let star = run.star.as_mut()?;
    star.frame_id = Some(frame.id);
    match reading {
        Star::Measured(m)
            if m.px <= star::LARGEST_PX
                && (f64::from(frame.roi.x) + m.x - star.x)
                    .hypot(f64::from(frame.roi.y) + m.y - star.y)
                    <= star::FOLLOW_PX =>
        {
            star.running.push(reading);
            star.x = f64::from(frame.roi.x) + m.x;
            star.y = f64::from(frame.roi.y) + m.y;
            if let Some(place) = run.picked.last_mut() {
                *place = (star.x, star.y);
            }
            star.last_px = Some(m.px);
            star.saturated = m.saturated;
            star.lost = 0;
            let dx = m.x - f64::from(frame.roi.width) / 2.0;
            let dy = m.y - f64::from(frame.roi.height) / 2.0;
            (dx.hypot(dy) > f64::from(star::WINDOW_PX) / 4.0).then_some((star.x, star.y))
        }
        _ => {
            let snr = match reading {
                Star::Measured(m) => m.snr,
                Star::Lost { snr } => *snr,
            };
            star.running.push(&Star::Lost { snr });
            star.lost += 1;
            if star.lost >= LOST_FRAMES {
                run.stage = Some("rough");
                run.lifecycle = "finding";
            }
            None
        }
    }
}

/// Give the ending its remembered settings (step 1's), whatever made it.
fn with(mut end: Ended, remembered: Remembered) -> Ended {
    if end.restore.is_none() {
        end.restore = Some(remembered);
    }
    end
}

/// The settings in force, remembered for the end (FR-021); `None` when the
/// camera left `ready`. A region an earlier aid could not put back is taken as
/// the whole sensor (054): an aid never keeps another aid's leftovers.
pub(in crate::imaging) fn remember(imaging: &Arc<Imaging>) -> Option<Remembered> {
    let held = imaging.state.lock().expect("imaging state");
    let settings = held.settings.clone()?;
    let whole = held.focus.left_in(settings.roi).is_some()
        || held.camera.as_ref().is_some_and(|camera| {
            settings.roi.x == 0
                && settings.roi.y == 0
                && settings.roi.width == camera.width
                && settings.roi.height == camera.height
        });
    Some(Remembered {
        exposure_ms: settings.exposure_ms,
        binning: settings.binning,
        save_at_node: settings.save_at_node,
        roi: (!whole).then_some(RoiEdit {
            x: settings.roi.x,
            y: settings.roi.y,
            width: settings.roi.width,
            height: settings.roi.height,
        }),
    })
}

/// The ending for a camera that is not `ready` (FR-027): 031's words, nothing
/// put back.
fn state_ended(imaging: &Arc<Imaging>) -> Ended {
    let held = imaging.state.lock().expect("imaging state");
    Ended::failed(state_refusal(held.state, held.error.as_deref()).message)
}

/// Keep a region and write `focus.json` (FR-021).
fn keep_tile(imaging: &Arc<Imaging>, region: KeptRegion) {
    imaging
        .state
        .lock()
        .expect("imaging state")
        .focus
        .kept
        .keep_region(region);
}

/// The stop mark, read by the task at each step's turn.
fn stop_asked(imaging: &Arc<Imaging>) -> bool {
    imaging
        .state
        .lock()
        .expect("imaging state")
        .focus
        .run
        .as_ref()
        .is_some_and(|run| run.stop)
}

fn set_lifecycle(imaging: &Arc<Imaging>, lifecycle: &'static str) {
    let mut held = imaging.state.lock().expect("imaging state");
    if let Some(run) = held.focus.run.as_mut() {
        run.lifecycle = lifecycle;
    }
}

/// What a search found (FR-022, FR-037): the sharpest tile with its reading;
/// or, with no tile measurable, the far-out tile with the smallest size,
/// which the aid reads for the time being; or no tile and none far out.
enum Found {
    Best(Tile, FocusReading),
    FarOut(Tile),
    Whole(FocusReading),
    /// No tile to read, and too few stars on the whole frame (102 FR-003).
    Sparse,
    None,
}

/// The search (FR-022): one whole-sensor frame, whose nine tiles are measured,
/// and the sharpest tile with its reading — or, with no tile measurable, the
/// far-out tile with the smallest size, to read for the time being (FR-037).
async fn search(
    imaging: &Arc<Imaging>,
    lease: &Lease,
    config: &Config,
    root: &Path,
    b0: u32,
) -> Result<Found, Ended> {
    set_lifecycle(imaging, "finding");
    // The whole sensor for the search's own frame (FR-022).
    if let Err(refusal) = lease.set(edit(config.exposure_ms, b0, None, false)).await {
        return Err(Ended::failed(refusal.message));
    }
    let frame = one_frame(imaging, lease, root).await?;
    let (Some(width), Some(height), Some(bits), Some(binning), Some(start), Some(file)) = (
        frame.width,
        frame.height,
        frame.bits,
        frame.binning,
        frame.start,
        frame.file.clone(),
    ) else {
        return Err(Ended::failed("the imaging frame was not saved".into()));
    };
    let solve_frame = SolveFrame {
        path: place(root, &file),
        width,
        height,
        bits,
        bayer: frame.bayer.clone(),
        binning,
        roi: Region::from(frame.roi),
        start,
        exposure_s: frame.exposure_ms / 1000.0,
    };
    let found = match super::find_region(
        config.solver.as_ref(),
        solve_frame.clone(),
        frame.id,
        imaging.scale_arcsec_per_px(),
    )
    .await
    {
        Ok(found) => found,
        Err(error) => return Err(Ended::failed(error.message())),
    };
    Ok(
        match found.best.and_then(|best| {
            found
                .tiles
                .iter()
                .find(|tile| tile.tile == best)
                .and_then(|tile| tile.read.ok())
                .map(|reading| (best, reading))
        }) {
            Some((best, reading)) => Found::Best(best, reading),
            None => match found.far_out {
                Some(tile) => Found::FarOut(tile),
                None => match super::read(
                    config.solver.as_ref(),
                    solve_frame,
                    frame.id,
                    None,
                    imaging.scale_arcsec_per_px(),
                )
                .await
                {
                    Ok(Ok(reading)) => Found::Whole(reading),
                    Ok(Err(Unmeasurable::TooFewStars { .. })) => Found::Sparse,
                    Ok(Err(Unmeasurable::FarOut { .. })) => Found::None,
                    Err(error) => return Err(Ended::failed(error.message())),
                },
            },
        },
    )
}

/// Set the focus exposure, the smallest binning, `tile`'s region and no node
/// copy (FR-021), the region worked out again from the tile so a region kept
/// for another binning cannot be refused.
async fn set_region(
    lease: &Lease,
    exposure_ms: f64,
    sensor: Region,
    b0: u32,
    tile: Tile,
) -> Result<(), Refusal> {
    let region = super::tile_region(sensor, b0, tile);
    lease
        .set(edit(
            exposure_ms,
            b0,
            Some(RoiEdit {
                x: region.x,
                y: region.y,
                width: region.width,
                height: region.height,
            }),
            false,
        ))
        .await
        .map(|_| ())
}

/// Remember the tile asked for without changing the kept focus region.
fn set_tile(imaging: &Arc<Imaging>, tile: Option<Tile>) {
    let mut held = imaging.state.lock().expect("imaging state");
    if let Some(run) = held.focus.run.as_mut() {
        run.tile = tile;
    }
}

/// The run's tile moved: no reading of the old one counts toward the record
/// (096 FR-016).
fn another_tile(imaging: &Arc<Imaging>) {
    let mut held = imaging.state.lock().expect("imaging state");
    if let Some(run) = held.focus.run.as_mut() {
        run.aid.another_tile();
    }
}

/// Note in the run whether its tile is one read for the time being (FR-037),
/// which the view shows as the region while the run is not `ended`.
fn set_provisional(imaging: &Arc<Imaging>, tile: Option<Tile>) {
    let mut held = imaging.state.lock().expect("imaging state");
    if let Some(run) = held.focus.run.as_mut() {
        run.provisional = tile;
    }
}

/// Steps 4a to 4d: one frame through the lease, awaited until it ended, the
/// previous saved frame's file and sidecar removed (FR-024) and this one kept
/// as the previous. Answers the saved frame.
async fn one_frame(imaging: &Arc<Imaging>, lease: &Lease, root: &Path) -> Result<FrameView, Ended> {
    // b. Take (FR-023). The frame's id is the answered view's `frame.id`.
    let view = match lease.take(PURPOSE).await {
        Ok(view) => view,
        Err(refusal) => return Err(Ended::failed(refusal.message)),
    };
    let Some(frame) = view.frame else {
        // The camera left `ready` between the take and its answer.
        return Err(state_ended(imaging));
    };
    let id = frame.id;
    let frame = imaging.ended(id).await;
    // c. A stop or an abort ends the run `stopped`; a failed frame ends it
    //    `failed` with the frame's error (FR-027).
    if stop_asked(imaging) || frame.state == "aborted" {
        return Err(Ended::stopped());
    }
    if frame.state == "failed" {
        return Err(Ended::failed(frame.error.unwrap_or_default()));
    }
    // The previous saved frame goes now that this one is saved (FR-024), unless
    // an imaging solve is running on it: then it stays in place for good, and
    // so does the solve sidecar its solve will write; the aid forgets it and
    // never comes back to it (FR-039).
    let (previous, solving) = {
        let mut guard = imaging.state.lock().expect("imaging state");
        let held: &mut Held = &mut guard;
        let solving = held
            .solve
            .as_ref()
            .filter(|solve| solve.state == "solving")
            .map(|solve| solve.frame_id);
        let run = held.focus.run.as_mut().expect("the run");
        let previous = run.previous.replace((id, frame.file.clone()));
        let solving = previous
            .as_ref()
            .is_some_and(|(previous, _)| Some(*previous) == solving);
        (previous, solving)
    };
    if !solving {
        remove(root, previous);
    }
    Ok(frame)
}

/// Remove a frame's file and its solve sidecar (FR-024), ignoring a missing one
/// and printing any other failure to standard error.
pub(in crate::imaging) fn remove(root: &Path, previous: Option<(u64, Option<String>)>) {
    let Some((_, Some(file))) = previous else {
        return;
    };
    if let Err(error) = std::fs::remove_file(place(root, &file)) {
        if error.kind() != std::io::ErrorKind::NotFound {
            eprintln!("focus: could not remove {}: {error}", file);
        }
    }
    let Some(base) = file.strip_suffix(".fits") else {
        return;
    };
    let sidecar = format!("{base}.solve.json");
    if let Err(error) = std::fs::remove_file(place(root, &sidecar)) {
        if error.kind() != std::io::ErrorKind::NotFound {
            eprintln!("focus: could not remove {}: {error}", sidecar);
        }
    }
}

/// The altitude, in degrees, at `at`, of the place Track holds (054): while the
/// session's Track is `tracking` and a site is set, its target's geometric
/// altitude then; none otherwise, and none at or below the horizon. The session
/// is read with the imaging state's lock released.
fn altitude(imaging: &Arc<Imaging>, at: f64) -> Option<f64> {
    let session = imaging
        .state
        .lock()
        .expect("imaging state")
        .session
        .clone()?;
    let view = session.0.snapshot(at);
    let track = view.track.filter(|track| track.state == "tracking")?;
    let site = view.site?;
    let observer = crate::sky::Observer {
        lat: site.lat_deg,
        lon: site.lon_deg,
        time: at,
    };
    let (alt, _) = crate::sky::alt_az(track.target.ra_deg, track.target.dec_deg, &observer);
    (alt > 0.0).then_some(alt)
}

/// Steps 4f to 4h (FR-023, FR-025): the sample pushed, the cadence and the
/// last sample set, the reference read before the verdict is set, the verdict
/// kept with it, and a record reading noted (096 FR-017). One critical
/// section; no await falls inside it. Answers what the sample did. `alt`
/// is the altitude the frame was read at, when known (054): the reference is
/// the record carried to it when the record's own altitude is known too. A
/// check's verdict has 102's rules: the middle size of nine unsettled frames
/// (FR-005), the whole sensor's allowance (FR-002) and, in longer frames, no
/// `clearly_out` (FR-004).
fn note(imaging: &Arc<Imaging>, read: &Read, id: u64, at: f64, alt: Option<f64>) -> Step {
    let mut guard = imaging.state.lock().expect("imaging state");
    let held: &mut Held = &mut guard;
    let now = imaging.clock.now();
    let run = held.focus.run.as_mut().expect("the run");
    // f. The sample, the cadence and the last sample.
    let step = run.aid.push(Sample::from(read));
    run.cadence_ms = run.sampled_at.map(|at| (now - at) * 1000.0);
    run.sampled_at = Some(now);
    let state = run
        .aid
        .phase()
        .map(|phase| phase.as_str())
        .unwrap_or("reading");
    let (value, stars) = match read {
        Ok(reading) => (Some(reading.px), Some(reading.stars)),
        Err(Unmeasurable::TooFewStars { stars }) => (None, Some(*stars)),
        Err(Unmeasurable::FarOut { px, stars }) => (Some(*px), Some(*stars)),
    };
    run.last = Some(LastView {
        frame_id: id,
        at,
        state,
        value,
        stars,
        alt_deg: alt,
    });
    // g. The reference as it stood before the reading is noted, so a settled
    //    reading is never judged against itself. Only a measured scale reaches
    //    the record (FR-025). The record is carried to the reading's altitude
    //    when both are known (054): the reference is then the carried size,
    //    and the record's own size and both altitudes are kept with it.
    let measured = held
        .relation
        .view(None, false)
        .and_then(|view| view.scale)
        .map(|scale| scale.arcsec_per_px);
    let (reference, carried) = match (held.focus.kept.reference_at(now, measured), alt) {
        (Some((px, of, Some(from_alt))), Some(to_alt)) => (
            Some((carry(px, from_alt, to_alt), of)),
            Some((px, from_alt, to_alt)),
        ),
        (found, _) => (found.map(|(px, of, _)| (px, of)), None),
    };
    // A check that settled nothing in `CHECK_FRAMES` frames is judged by the
    // middle one of their sizes, shown as its median (102 FR-005).
    let judged = step.settled.or_else(|| {
        let middle = run
            .aid
            .middle()
            .filter(|_| run.check && read.is_ok() && run.aid.readings() >= CHECK_FRAMES)?;
        run.median = Some(middle);
        Some(middle.px)
    });
    // The whole sensor's stars may be wider than the region's (102 FR-002);
    // the reference shown stays the record's.
    let wider = if run.check && run.whole_sensor {
        WHOLE_SENSOR_WIDER
    } else {
        1.0
    };
    let against = reference.map(|(px, _)| px * wider);
    let warns = run.check && run.exposure_ms > FOCUS_EXPOSURE_MS;
    match (judged, read) {
        (Some(m), _) => {
            let found =
                run.aid.found() || run.star.as_ref().is_some_and(|star| star.running.found());
            let verdict = verdict_of(Ok(m), against, warns);
            run.verdict = Some(verdict);
            run.reference = reference;
            run.carried = carried;
            run.shown = run.aid.median().map(|median| Shown {
                median,
                verdict,
                reference,
                carried,
            });
            // h. The record's reading, when there is one (096 FR-017), noted
            //    with the aid's `found` of this moment — but never by a check
            //    or a tile asked for: both are judged and change nothing in
            //    the record (FR-025, FR-026, 075 FR-001).
            if let Some(record) = step.record {
                if run.tile.is_none() && (!run.check || run.field) {
                    held.focus.kept.note_at(record, at, measured, found, alt);
                }
            }
        }
        (None, Err(unmeasurable)) => {
            run.verdict = Some(verdict_of(Err(*unmeasurable), against, warns));
            run.reference = reference;
            run.carried = carried;
        }
        // A measurable frame that did not settle: no verdict and no reference
        // (FR-025).
        _ => {
            run.verdict = None;
            run.reference = None;
            run.carried = None;
        }
    }
    step
}

/// [`judge`], but where `warns`, in a check whose frames are longer than the
/// focus exposure, what would read `clearly_out` reads `slightly_soft` against
/// a record and `no_record` without one (102 FR-004).
fn verdict_of(px: Result<f64, Unmeasurable>, reference: Option<f64>, warns: bool) -> Verdict {
    match judge(px, reference) {
        Verdict::ClearlyOut if warns && reference.is_some() => Verdict::SlightlySoft,
        Verdict::ClearlyOut if warns => Verdict::NoRecord,
        verdict => verdict,
    }
}

/// Step 4i (FR-026): whether a check ends at this frame — at once at its
/// first settled reading or unmeasurable frame, and at the count of its step's
/// frames reaching `CHECK_FRAMES`. `note` has set the verdict each time.
fn check_ends(imaging: &Arc<Imaging>, settled: bool, unmeasurable: bool) -> bool {
    let held = imaging.state.lock().expect("imaging state");
    let run = held.focus.run.as_ref().expect("the run");
    settled || unmeasurable || run.aid.readings() >= CHECK_FRAMES
}

/// Whether the field read ends at this frame (096 FR-018): at once at its
/// first record reading or unmeasurable frame, or at `FIELD_FRAMES` imaging
/// frames. Out of frames it shows its last settled reading again, with that
/// reading's verdict, and reads `unmeasurable` only when none settled.
fn field_ends(imaging: &Arc<Imaging>, record: bool, unmeasurable: bool) -> bool {
    let mut held = imaging.state.lock().expect("imaging state");
    let run = held.focus.run.as_mut().expect("the run");
    if record || unmeasurable {
        return true;
    }
    if run.aid.readings() < FIELD_FRAMES {
        return false;
    }
    match run.shown {
        Some(shown) => {
            run.median = Some(shown.median);
            run.verdict = Some(shown.verdict);
            run.reference = shown.reference;
            run.carried = shown.carried;
        }
        None => run.verdict = Some(Verdict::Unmeasurable),
    }
    true
}

impl Imaging {
    /// Set aside the earlier focus record and forget the kept region on Redo
    /// (075 FR-012). A past night's record joins the earlier part first, at the
    /// console's time (091 FR-005). The caller stops any imaging holder first.
    pub fn set_aside_focus(&self) {
        let mut held = self.state.lock().expect("imaging state");
        let now = self.clock.now();
        held.focus.kept.region = None;
        held.focus.kept.set_aside_earlier(now);
    }

    /// The optics changed (075 FR-018): set aside the earlier focus record,
    /// forget tonight's part and the kept region, with a past night's record
    /// joining the earlier part first (091 FR-001), and with no imaging camera
    /// described yet make the same change to `focus.json` itself (091
    /// FR-002).
    pub fn set_aside_optics(&self) {
        let mut held = self.state.lock().expect("imaging state");
        let now = self.clock.now();
        held.focus.kept.forget_tonight(now);
    }

    /// Restore the earlier focus record on Keep or Start setup again
    /// (075 FR-014), a past night's record joining it first (091 FR-003). The
    /// forgotten region stays forgotten.
    pub fn restore_focus(&self) {
        let mut held = self.state.lock().expect("imaging state");
        let now = self.clock.now();
        held.focus.kept.restore_earlier(now);
    }

    /// The words of a put-back that failed, while the region the aid could not
    /// take back is still in force (054); 041's region refusal names it.
    pub(in crate::imaging) fn focus_left(&self) -> Option<String> {
        let held = self.state.lock().expect("imaging state");
        let roi = held.settings.as_ref()?.roi;
        held.focus.left_in(roi).map(str::to_string)
    }
}

/// Put the remembered settings back through the lease (FR-027, 054): the scope
/// node's refusal (502) while the camera is `ready` is followed by another try
/// `RESTORE_PAUSE` later, so long as that try starts within `RESTORE_WAIT` of
/// the first; any other refusal is the last at once. Answers the last refusal's
/// words, or none once a try takes. No lock is held across the pause.
pub(in crate::imaging) async fn put_back(
    imaging: &Arc<Imaging>,
    lease: &Lease,
    remembered: &Remembered,
) -> Option<String> {
    let first = tokio::time::Instant::now();
    loop {
        let refusal = match lease.set(remembered.edit()).await {
            Ok(_) => return None,
            Err(refusal) => refusal,
        };
        let ready = imaging.state.lock().expect("imaging state").state == "ready";
        if !ready
            || refusal.status != StatusCode::BAD_GATEWAY
            || first.elapsed() + RESTORE_PAUSE > RESTORE_WAIT
        {
            // The exposure and the node copy are not the camera's to refuse.
            lease.put_back_own(&remembered.edit());
            return Some(refusal.message);
        }
        tokio::time::sleep(RESTORE_PAUSE).await;
    }
}

/// Step 5 (FR-027): wait out a frame in flight, put the remembered settings
/// back through the lease, drop the lease and only then let the lifecycle say
/// `ended`, so a reader who sees it finds the camera free and the settings as
/// they will stay. A put-back that fails leaves the region in force named as
/// the aid's (054).
async fn finish(imaging: &Arc<Imaging>, lease: Lease, end: Ended) {
    if let Some(id) = {
        let held = imaging.state.lock().expect("imaging state");
        held.frame
            .as_ref()
            .filter(|frame| matches!(frame.state, "exposing" | "receiving"))
            .map(|frame| frame.id)
    } {
        imaging.ended(id).await;
    }
    let remembered = end.restore.is_some();
    let restore_error = match end.restore {
        Some(settings) => put_back(imaging, &lease, &settings).await,
        None => None,
    };
    drop(lease);
    {
        let mut guard = imaging.state.lock().expect("imaging state");
        let held: &mut Held = &mut guard;
        if remembered {
            let roi = held.settings.as_ref().map(|settings| settings.roi);
            held.focus.left = match (restore_error.as_ref(), roi) {
                (Some(words), Some(roi)) => Some((roi, words.clone())),
                _ => None,
            };
        }
        let run = held.focus.run.as_mut().expect("the run");
        run.lifecycle = "ended";
        run.stage = None;
        run.rough_frame = None;
        run.ended_reason = Some(end.reason);
        run.error = end.error;
        run.restore_error = restore_error;
        held.focus.ended.notify_waiters();
    }
}

/// The focus view of one moment (FR-029), from the focus state and the two
/// scales: `shown`, which sizes what the view shows, and `measured`, which the
/// record keeps. Only `Imaging::view` calls it, while it holds the state's
/// lock.
pub(in crate::imaging) fn view(held: &Held, now: f64) -> FocusView {
    let shown = held.relation.scale_arcsec_per_px();
    let s = shown.unwrap_or(1.0);
    let measured = held
        .relation
        .view(None, false)
        .and_then(|view| view.scale)
        .map(|scale| scale.arcsec_per_px);
    let record = held.focus.kept.record(now, measured);
    let altitudes = held.focus.kept.altitudes(now, measured);
    let sized = |mark: Mark, alt_deg: Option<f64>, set_aside: bool| SizeAt {
        value: mark.px * s,
        at: mark.at,
        alt_deg,
        set_aside,
    };
    // The region is the tile a running aid reads for the time being, shown as
    // `provisional`, in place of the kept one; without one, the kept region
    // with its own source; with neither, nothing (FR-029, FR-037).
    let region = match (
        held.focus
            .run
            .as_ref()
            .filter(|run| run.running())
            .and_then(|run| run.provisional),
        held.camera.as_ref(),
    ) {
        (Some(tile), Some(camera)) => {
            let sensor = Region {
                x: 0,
                y: 0,
                width: camera.width,
                height: camera.height,
            };
            let b0 = *camera.binnings.iter().min().unwrap_or(&1);
            let rect = super::tile_region(sensor, b0, tile);
            Some(RegionOut {
                col: tile.col,
                row: tile.row,
                x: rect.x,
                y: rect.y,
                width: rect.width,
                height: rect.height,
                source: "provisional",
            })
        }
        _ => held.focus.kept.region().map(|region| RegionOut {
            col: region.col,
            row: region.row,
            x: region.x,
            y: region.y,
            width: region.width,
            height: region.height,
            source: match region.source {
                Source::Found => "found",
                Source::Fixed => "fixed",
            },
        }),
    };
    FocusView {
        unit: if shown.is_some() { "arcsec" } else { "px" },
        arcsec_per_px: shown,
        region,
        record: (record.tonight.is_some() || record.earlier.is_some()).then_some(RecordOut {
            tonight: record
                .tonight
                .map(|mark| sized(mark, altitudes.tonight, false)),
            earlier: record.earlier.map(|mark| {
                sized(
                    mark,
                    altitudes.earlier,
                    held.focus.kept.earlier_set_aside_at(now),
                )
            }),
        }),
        aid: held.focus.run.as_ref().map(|run| AidView {
            state: run.lifecycle,
            check: run.check,
            follow: run.follow.clone().filter(|_| run.running()),
            tile: run.tile.map(|tile| TileView {
                col: tile.col,
                row: tile.row,
            }),
            stage: run.stage,
            rough_frame: run.rough_frame.filter(|_| run.stage == Some("rough")),
            star: run
                .star
                .as_ref()
                .filter(|_| run.stage == Some("fine"))
                .map(|star| StarView {
                    window: star.window,
                    x: star.x,
                    y: star.y,
                    last_px: star.last_px,
                    px: star.running.median(),
                    held: star.running.held(),
                    best_px: star.running.best(),
                    passed: star.running.passed(),
                    found: star.running.found(),
                    saturated: star.saturated,
                    lost: star.lost,
                    picks: star.picks,
                    history: star.running.history(),
                    frame_id: star.frame_id,
                }),
            field: run.field,
            whole: run.whole,
            whole_sensor: run.whole_sensor,
            since: run.since,
            exposure_ms: run.exposure_ms,
            readings: run.aid.readings() + run.star_frames,
            cadence_ms: run.cadence_ms,
            last: run.last.map(|last| LastView {
                value: last.value.map(|value| value * s),
                ..last
            }),
            median: run
                .median
                .or_else(|| run.aid.median())
                .map(|median| MedianView {
                    value: median.px * s,
                    readings: median.readings,
                }),
            best: run.aid.best().map(|best| best * s),
            trend: run.aid.trend().map(|trend| trend.as_str()),
            found: run.aid.found(),
            verdict: run.verdict.map(|verdict| verdict.as_str()),
            reference: run.reference.map(|(px, of)| ReferenceView {
                value: px * s,
                of: match of {
                    Of::Tonight => "tonight",
                    Of::Earlier => "earlier",
                },
                carried: run
                    .carried
                    .map(|(from, from_alt_deg, alt_deg)| CarriedView {
                        from: from * s,
                        from_alt_deg,
                        alt_deg,
                    }),
            }),
            history: run
                .aid
                .history()
                .into_iter()
                .map(|value| value.map(|value| value * s))
                .collect(),
            ended_reason: run.ended_reason,
            error: run.error.clone(),
            restore_error: run.restore_error.clone(),
        }),
    }
}
