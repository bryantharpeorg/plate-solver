//! The collimation check on the console (collimate-on-one-star R8 to R15): the
//! task that photographs the artificial star under 031's lease, and
//! `collimation` in the imaging view. The rules are numbered as that spec
//! numbers them; R10 to R13 are [`Check`], which needs no camera.

use std::{
    collections::VecDeque,
    path::{Path, PathBuf},
    sync::{Arc, Weak},
};

use serde::{Deserialize, Serialize};
use tokio::{sync::Notify, task::JoinHandle};

use super::ring::{self, Lean, NoRing, Place, Ring};
use crate::imaging::{
    focus::{
        run::{edit, place, put_back, remember, remove, state_refusal, Remembered},
        star::Plane,
    },
    frames::FrameView,
    Held, Imaging, ImagingView, Lease, RangeView, Refusal, SettingsEdit,
};

/// The purpose label of every photo the check takes.
pub const PURPOSE: &str = "collimation";
/// The name the check holds the imaging camera's lease under.
pub const HOLDER: &str = "the collimation check";

/// R8: the binning used when the camera offers it and its pixels are smaller
/// than this.
const BIN_BELOW_UM: f64 = 6.0;
/// R9: the first exposure, the longest one, and the ring's levels outside
/// which the next one changes.
const FIRST_EXPOSURE_MS: f64 = 100.0;
const LONGEST_EXPOSURE_MS: f64 = 2000.0;
const TOO_HIGH: f64 = 0.6;
const TOO_LOW: f64 = 0.25;
/// R10: the rings kept, how many settle, and how near the median they lie.
const RINGS: usize = 5;
const SETTLED_RINGS: usize = 3;
const SETTLED_MM: f64 = 0.15;
const WIDTH_SHARE: f64 = 0.1;
/// R10 and R12: a star, or an axis, that far from where it was has moved.
const MOVED_MM: f64 = 0.3;
/// R10: the photos looked at to tell a moving star.
const PHOTOS: usize = 6;
/// R13: light and shadow further apart than this make a reading uneven, and an
/// axis no further off than this is good.
const UNEVEN_MM: f64 = 1.0;
const GOOD_WITHIN_MM: f64 = 1.0;

/// The empty JSON body of `POST /api/imaging/collimation`.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CollimationAsk {}

/// `collimation` in the imaging view (R14). Before the first start only `state`
/// is there.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[non_exhaustive]
pub struct CollimationView {
    /// `idle`, `running` or `ended`.
    pub state: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub since: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exposure_ms: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub photos: Option<u64>,
    /// The latest photo read.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub frame_id: Option<u64>,
    /// `starting`, `settled`, `settling`, `moving` or one of R4's reasons.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reading: Option<&'static str>,
    /// `first`, `other` or `both`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub side: Option<Side>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub star: Option<StarView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub axis: Option<AxisView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub off_mm: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub good: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub good_within_mm: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub advice: Option<Advice>,
    /// `stopped` or `failed`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ended_reason: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub restore_error: Option<String>,
}

/// One photo's ring (R14), in mm on the sensor.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct StarView {
    pub x_mm: f64,
    pub y_mm: f64,
    pub across_mm: f64,
}

/// Where the mirror's axis meets the sensor (R14).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct AxisView {
    pub x_mm: f64,
    pub y_mm: f64,
}

/// R11.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Side {
    #[default]
    First,
    Other,
    Both,
}

/// What to do next (R13).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(tag = "do", rename_all = "lowercase")]
pub enum Advice {
    Through,
    Centre,
    Uneven,
    Lock,
    Turn,
    Other,
    On { times: f64 },
    Back { times: f64 },
}

/// The last settled reading with `side` at `both`.
#[derive(Debug, Clone, Copy)]
struct Shown {
    axis: Place,
    off_mm: f64,
    good: bool,
}

/// R10 to R13: what the photos read so far have shown. No camera, no clock.
#[derive(Debug, Default)]
pub struct Check {
    side: Side,
    /// The latest settled ring of the first side.
    first: Option<Ring>,
    lean: Option<Lean>,
    /// The rings since the star last moved, at most [`RINGS`].
    rings: Vec<Ring>,
    /// The last [`PHOTOS`] photos: the ring's middle, and whether it settled.
    recent: VecDeque<(Option<Place>, bool)>,
    /// The list was emptied since the last settled ring.
    broken: bool,
    before: Option<Place>,
    now: Option<Place>,
    shown: Option<Shown>,
    reading: Option<&'static str>,
    star: Option<StarView>,
    advice: Option<Advice>,
}

impl Check {
    /// Take one photo's reading. `centre_mm` is how far from the middle the
    /// star may be before the advice is to bring it back.
    pub fn push(&mut self, read: Result<Ring, NoRing>, centre_mm: f64) {
        self.advice = None;
        let ring = match read {
            Err(reason) => {
                self.empty();
                if reason == NoRing::TooSmall {
                    self.through_focus();
                }
                self.note_photo(None, false);
                self.reading = Some(reason_word(reason));
                self.star = None;
                return;
            }
            Ok(ring) => ring,
        };
        if !self.rings.is_empty() {
            let middle = middle_of(&self.rings);
            if apart(ring.p, middle.p) > MOVED_MM
                || (ring.w - middle.w).abs() > WIDTH_SHARE * middle.w
            {
                self.empty();
            }
        }
        self.rings.push(ring);
        if self.rings.len() > RINGS {
            self.rings.remove(0);
        }
        self.star = Some(StarView {
            x_mm: ring.p[0],
            y_mm: ring.p[1],
            across_mm: ring.w,
        });
        let settled = settled(&self.rings);
        self.note_photo(Some(ring.p), settled.is_some());
        match settled {
            Some(ring) => {
                self.reading = Some("settled");
                self.settle(&ring, centre_mm);
            }
            None => self.reading = Some(if self.moving() { "moving" } else { "settling" }),
        }
    }

    fn empty(&mut self) {
        self.rings.clear();
        self.broken = true;
    }

    /// R11: a photo too small to read means the focuser is on its way through
    /// focus.
    fn through_focus(&mut self) {
        match self.side {
            Side::First if self.first.is_some() => self.side = Side::Other,
            Side::Both => {
                self.side = Side::First;
                self.first = None;
                self.lean = None;
                self.before = None;
                self.now = None;
                self.shown = None;
            }
            _ => {}
        }
    }

    fn note_photo(&mut self, place: Option<Place>, settled: bool) {
        self.recent.push_back((place, settled));
        if self.recent.len() > PHOTOS {
            self.recent.pop_front();
        }
    }

    fn moving(&self) -> bool {
        if self.recent.len() < PHOTOS || self.recent.iter().any(|(_, settled)| *settled) {
            return false;
        }
        let Some(places) = self
            .recent
            .iter()
            .map(|(place, _)| *place)
            .collect::<Option<Vec<_>>>()
        else {
            return false;
        };
        places
            .iter()
            .any(|&one| places.iter().any(|&two| apart(one, two) > MOVED_MM))
    }

    /// R11 to R13 for a settled ring.
    fn settle(&mut self, ring: &Ring, centre_mm: f64) {
        let broken = std::mem::take(&mut self.broken);
        match (self.side, self.first) {
            (Side::First, _) => {
                self.first = Some(*ring);
                self.advice = Some(Advice::Through);
                return;
            }
            (Side::Other, Some(first)) => {
                self.lean = Some(ring::lean(&first, ring));
                self.side = Side::Both;
            }
            _ => {}
        }
        let Some(lean) = self.lean else {
            return;
        };
        let axis = lean.axis(ring);
        // R12: a new place of the axis is a step when it moved far enough.
        if let Some(now) = self.now {
            if broken && apart(axis.b, now) >= MOVED_MM {
                self.before = Some(now);
            }
        }
        self.now = Some(axis.b);
        let off_mm = apart(axis.b, [0.0, 0.0]);
        let uneven = apart(axis.a, axis.b) > UNEVEN_MM;
        let good = off_mm <= GOOD_WITHIN_MM && !uneven;
        self.shown = Some(Shown {
            axis: axis.b,
            off_mm,
            good,
        });
        self.advice = Some(if apart(ring.p, [0.0, 0.0]) > centre_mm {
            Advice::Centre
        } else if uneven {
            Advice::Uneven
        } else if good {
            Advice::Lock
        } else {
            step(self.before, axis.b)
        });
    }

    fn fill(&self, view: &mut CollimationView) {
        view.reading = Some(self.reading.unwrap_or("starting"));
        view.side = Some(self.side);
        view.star = self.star;
        view.axis = self.shown.map(|shown| AxisView {
            x_mm: shown.axis[0],
            y_mm: shown.axis[1],
        });
        view.off_mm = self.shown.map(|shown| shown.off_mm);
        view.good = self.shown.map(|shown| shown.good);
        view.good_within_mm = Some(GOOD_WITHIN_MM);
        view.advice = self.advice;
    }
}

/// R13: which way the last turn took the axis, and how much of it is left.
fn step(before: Option<Place>, now: Place) -> Advice {
    let Some(before) = before else {
        return Advice::Turn;
    };
    let d = [now[0] - before[0], now[1] - before[1]];
    let length = d[0].hypot(d[1]);
    if length == 0.0 {
        return Advice::Turn;
    }
    let t = -(now[0] * d[0] + now[1] * d[1]) / length;
    if t.abs() < now[0].hypot(now[1]) / 4.0 {
        Advice::Other
    } else if t > 0.0 {
        Advice::On { times: t / length }
    } else {
        Advice::Back { times: -t / length }
    }
}

fn apart(one: Place, two: Place) -> f64 {
    (one[0] - two[0]).hypot(one[1] - two[1])
}

fn median(values: impl Iterator<Item = f64>) -> f64 {
    let mut values: Vec<f64> = values.collect();
    values.sort_by(f64::total_cmp);
    let half = values.len() / 2;
    if values.len() % 2 == 1 {
        values[half]
    } else {
        (values[half - 1] + values[half]) / 2.0
    }
}

/// The median of each of the rings' values, x and y each by itself. At least
/// one ring.
fn middle_of(rings: &[Ring]) -> Ring {
    let place =
        |of: fn(&Ring) -> Place| [0, 1].map(|i| median(rings.iter().map(|ring| of(ring)[i])));
    Ring {
        p: place(|ring| ring.p),
        w: median(rings.iter().map(|ring| ring.w)),
        a: place(|ring| ring.a),
        b: place(|ring| ring.b),
        level: median(rings.iter().map(|ring| ring.level)),
    }
}

/// R10: the settled ring, when there is one.
fn settled(rings: &[Ring]) -> Option<Ring> {
    if rings.len() < SETTLED_RINGS {
        return None;
    }
    let middle = middle_of(rings);
    rings
        .iter()
        .all(|ring| {
            apart(ring.p, middle.p) <= SETTLED_MM
                && (ring.w - middle.w).abs() <= WIDTH_SHARE * middle.w
        })
        .then_some(middle)
}

fn reason_word(reason: NoRing) -> &'static str {
    match reason {
        NoRing::NoStar => "no_star",
        NoRing::TooSmall => "too_small",
        NoRing::TooLarge => "too_large",
        NoRing::Edge => "edge",
        NoRing::TooBright => "too_bright",
        NoRing::Unclear => "unclear",
    }
}

/// R9: the exposure after one that read `read`.
fn next_exposure(exposure_ms: f64, read: &Result<Ring, NoRing>, range: &RangeView) -> f64 {
    let bright = match read {
        Err(NoRing::TooBright) => true,
        Ok(ring) => ring.level > TOO_HIGH,
        Err(_) => false,
    };
    let faint = match read {
        Err(NoRing::NoStar) => true,
        Ok(ring) => ring.level < TOO_LOW,
        Err(_) => false,
    };
    if bright {
        (exposure_ms / 2.0).max(range.min)
    } else if faint {
        // Never shorter than it was, also where the camera's shortest is long.
        (exposure_ms * 2.0)
            .min(LONGEST_EXPOSURE_MS.max(exposure_ms))
            .min(range.max)
    } else {
        exposure_ms
    }
}

/// What the imaging state keeps for the check: the telescope's aperture, the
/// latest run and the signal its end wakes.
#[derive(Debug, Default)]
pub(in crate::imaging) struct State {
    aperture_mm: Option<f64>,
    run: Option<Run>,
    ended: Arc<Notify>,
}

impl State {
    /// End the run's task, for `Drop`.
    pub(in crate::imaging) fn abort_task(&mut self) {
        if let Some(task) = self.run.as_mut().and_then(|run| run.task.take()) {
            task.abort();
        }
    }

    fn running(&self) -> bool {
        self.run
            .as_ref()
            .is_some_and(|run| run.ended_reason.is_none())
    }

    /// Mark the stop; answers whether a run was running to be stopped.
    pub(in crate::imaging) fn mark_stop(&mut self) -> bool {
        match self.run.as_mut().filter(|run| run.ended_reason.is_none()) {
            Some(run) => {
                run.stop = true;
                true
            }
            None => false,
        }
    }
}

/// One run of the check, running until `ended_reason` is set.
#[derive(Debug)]
struct Run {
    since: f64,
    exposure_ms: f64,
    photos: u64,
    frame_id: Option<u64>,
    check: Check,
    stop: bool,
    task: Option<JoinHandle<()>>,
    ended_reason: Option<&'static str>,
    error: Option<String>,
    restore_error: Option<String>,
    /// The last photo saved, whose file goes when the next is saved.
    previous: Option<(u64, Option<String>)>,
}

/// `collimation` in the view, or none without both flags. Only `Imaging::view`
/// calls it, while it holds the state's lock and the camera is `ready`.
pub(in crate::imaging) fn view(held: &Held) -> Option<CollimationView> {
    held.collimation.aperture_mm?;
    held.relation.focal_length_mm()?;
    let Some(run) = held.collimation.run.as_ref() else {
        return Some(CollimationView {
            state: "idle",
            ..CollimationView::default()
        });
    };
    let mut view = CollimationView {
        state: if run.ended_reason.is_none() {
            "running"
        } else {
            "ended"
        },
        since: Some(run.since),
        exposure_ms: Some(run.exposure_ms),
        photos: Some(run.photos),
        frame_id: run.frame_id,
        ended_reason: run.ended_reason,
        error: run.error.clone(),
        restore_error: run.restore_error.clone(),
        ..CollimationView::default()
    };
    run.check.fill(&mut view);
    Some(view)
}

/// What the task needs of the camera and the telescope, read at the start.
struct Config {
    binning: u32,
    exposure_range: RangeView,
    pixel_um: f64,
    /// The focal length over the aperture.
    f: f64,
    /// Half the sensor's shorter half side (R13).
    centre_mm: f64,
}

impl Imaging {
    /// The telescope's aperture in millimetres, which the check needs. A value
    /// that is not finite or not above 0 is ignored.
    pub fn set_aperture_mm(&self, mm: f64) {
        if mm.is_finite() && mm > 0.0 {
            self.state
                .lock()
                .expect("imaging state")
                .collimation
                .aperture_mm = Some(mm);
        }
    }

    /// Start the collimation check: R7's refusals in order, the lease as
    /// [`HOLDER`], and the task. A refused start has changed nothing.
    pub async fn collimation_start(
        self: &Arc<Self>,
        _ask: CollimationAsk,
    ) -> Result<ImagingView, Refusal> {
        let config = {
            let held = self.state.lock().expect("imaging state");
            if held.state != "ready" {
                return Err(state_refusal(held.state, held.error.as_deref()));
            }
            let (Some(aperture), Some(focal)) = (
                held.collimation.aperture_mm,
                held.relation.focal_length_mm(),
            ) else {
                return Err(Refusal::conflict(
                    "the collimation check needs --aperture-mm and --focal-length-mm",
                ));
            };
            if held.collimation.running() {
                return Err(Refusal::conflict(
                    "the collimation check is already running",
                ));
            }
            if held.lease.is_none()
                && held
                    .frame
                    .as_ref()
                    .is_some_and(|frame| matches!(frame.state, "exposing" | "receiving"))
            {
                return Err(Refusal::conflict("an exposure is in progress"));
            }
            let camera = held.camera.as_ref().expect("a ready camera");
            Config {
                binning: if camera.binnings.contains(&2) && camera.pixel_um < BIN_BELOW_UM {
                    2
                } else {
                    1
                },
                exposure_range: camera.exposure_ms.clone(),
                pixel_um: camera.pixel_um,
                f: focal / aperture,
                centre_mm: f64::from(camera.width.min(camera.height)) * camera.pixel_um
                    / 1000.0
                    / 4.0,
            }
        };
        let lease = self.lease(HOLDER)?;
        let exposure_ms = FIRST_EXPOSURE_MS
            .max(config.exposure_range.min)
            .min(config.exposure_range.max);
        let mut held = self.state.lock().expect("imaging state");
        held.collimation.run = Some(Run {
            since: self.clock.now(),
            exposure_ms,
            photos: 0,
            frame_id: None,
            check: Check::default(),
            stop: false,
            task: None,
            ended_reason: None,
            error: None,
            restore_error: None,
            previous: None,
        });
        // Spawned under the lock, which the task needs before it can end.
        let task = tokio::spawn(run(
            Arc::downgrade(self),
            lease,
            config,
            self.root.clone(),
            exposure_ms,
        ));
        if let Some(run) = held.collimation.run.as_mut() {
            run.task = Some(task);
        }
        drop(held);
        Ok(self.view())
    }

    /// Stop the check and wait until it has ended, so the camera is free and
    /// the settings are back. With nothing running: the view, changed nothing.
    pub async fn collimation_stop(&self) -> ImagingView {
        let (running, signal) = {
            let mut held = self.state.lock().expect("imaging state");
            (held.collimation.mark_stop(), held.collimation.ended.clone())
        };
        if running {
            // The exposure in flight is the check's own.
            self.abort().await;
            // The `Notified` is made first and the run read after, so an end
            // between the two cannot be missed.
            loop {
                let notified = signal.notified();
                if !self
                    .state
                    .lock()
                    .expect("imaging state")
                    .collimation
                    .running()
                {
                    break;
                }
                notified.await;
            }
        }
        self.view()
    }
}

/// How the run ended, and what is put back.
struct Ended {
    /// The words of a failure; none for a stop.
    error: Option<String>,
    restore: Option<Remembered>,
}

/// The task: it owns the lease from its first line to its last, and holds the
/// `Imaging` weakly, so dropping the last `Arc` ends it.
async fn run(
    imaging: Weak<Imaging>,
    lease: Lease,
    config: Config,
    root: PathBuf,
    exposure_ms: f64,
) {
    let Some(imaging) = imaging.upgrade() else {
        return;
    };
    let end = match remember(&imaging) {
        Some(remembered) => Ended {
            error: photographs(&imaging, &lease, &config, &root, exposure_ms)
                .await
                .err()
                .flatten(),
            restore: Some(remembered),
        },
        None => Ended {
            error: Some(state_words(&imaging)),
            restore: None,
        },
    };
    finish(&imaging, lease, end).await;
}

/// One photo after another until a stop (`Err(None)`) or a failure
/// (`Err(Some(words))`).
async fn photographs(
    imaging: &Arc<Imaging>,
    lease: &Lease,
    config: &Config,
    root: &Path,
    mut exposure_ms: f64,
) -> Result<(), Option<String>> {
    lease
        .set(edit(exposure_ms, config.binning, None, false))
        .await
        .map_err(|refusal| Some(refusal.message))?;
    loop {
        if stop_asked(imaging) {
            return Err(None);
        }
        let frame = one_photo(imaging, lease, root).await?;
        let read = read_ring(config, root, &frame).await?;
        let next = next_exposure(exposure_ms, &read, &config.exposure_range);
        if next != exposure_ms {
            exposure_ms = next;
            lease
                .set(SettingsEdit {
                    exposure_ms: Some(exposure_ms),
                    ..SettingsEdit::default()
                })
                .await
                .map_err(|refusal| Some(refusal.message))?;
        }
        let mut held = imaging.state.lock().expect("imaging state");
        let run = held.collimation.run.as_mut().expect("the run");
        run.check.push(read, config.centre_mm);
        run.photos += 1;
        run.frame_id = Some(frame.id);
        run.exposure_ms = exposure_ms;
    }
}

/// One photo through the lease, awaited until it ended; the one before it is
/// removed, unless an imaging solve is running on it: then it stays with the
/// sidecar its solve will write, as the focus aid leaves it.
async fn one_photo(
    imaging: &Arc<Imaging>,
    lease: &Lease,
    root: &Path,
) -> Result<FrameView, Option<String>> {
    let view = lease
        .take(PURPOSE)
        .await
        .map_err(|refusal| Some(refusal.message))?;
    let Some(frame) = view.frame else {
        // The camera left `ready` between the take and its answer.
        return Err(Some(state_words(imaging)));
    };
    let frame = imaging.ended(frame.id).await;
    if stop_asked(imaging) || frame.state == "aborted" {
        return Err(None);
    }
    if frame.state == "failed" {
        return Err(Some(frame.error.unwrap_or_default()));
    }
    let (previous, solving) = {
        let mut guard = imaging.state.lock().expect("imaging state");
        let held: &mut Held = &mut guard;
        let solving = held
            .solve
            .as_ref()
            .filter(|solve| solve.state == "solving")
            .map(|solve| solve.frame_id);
        let run = held.collimation.run.as_mut().expect("the run");
        let previous = run.previous.replace((frame.id, frame.file.clone()));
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

/// Measure the ring in a saved photo, off the async executor.
async fn read_ring(
    config: &Config,
    root: &Path,
    frame: &FrameView,
) -> Result<Result<Ring, NoRing>, Option<String>> {
    let (Some(file), Some(binning)) = (&frame.file, frame.binning) else {
        return Err(Some("the imaging frame was not saved".into()));
    };
    let path = place(root, file);
    let bayer = frame.bayer.clone();
    let (pixel_um, f) = (config.pixel_um, config.f);
    tokio::task::spawn_blocking(move || {
        let bytes = std::fs::read(path).map_err(|error| Some(error.to_string()))?;
        let image =
            crate::imaging::fits::decode(&bytes).map_err(|error| Some(error.to_string()))?;
        let plane = Plane::new(
            &image.samples,
            image.width,
            image.height,
            image.bits,
            bayer.as_deref(),
            binning,
        );
        // A cell sums a square of samples, `cell_px / binning` on a side.
        let side = plane.cell_px / f64::from(binning);
        let full = side * side * f64::from((1_u32 << image.bits) - 1);
        let cell_mm = plane.cell_px * pixel_um / 1000.0;
        Ok(ring::read(&plane, cell_mm, f, full))
    })
    .await
    .unwrap_or_else(|error| Err(Some(error.to_string())))
}

fn stop_asked(imaging: &Arc<Imaging>) -> bool {
    let held = imaging.state.lock().expect("imaging state");
    held.collimation.run.as_ref().is_some_and(|run| run.stop)
}

/// The words of a camera that is not `ready`.
fn state_words(imaging: &Arc<Imaging>) -> String {
    let held = imaging.state.lock().expect("imaging state");
    state_refusal(held.state, held.error.as_deref()).message
}

/// Wait out a photo in flight, put the remembered settings back, drop the
/// lease and only then say `ended`, so a reader who sees it finds the camera
/// free.
async fn finish(imaging: &Arc<Imaging>, lease: Lease, end: Ended) {
    let in_flight = {
        let held = imaging.state.lock().expect("imaging state");
        held.frame
            .as_ref()
            .filter(|frame| matches!(frame.state, "exposing" | "receiving"))
            .map(|frame| frame.id)
    };
    if let Some(id) = in_flight {
        imaging.ended(id).await;
    }
    let restore_error = match end.restore {
        Some(settings) => put_back(imaging, &lease, &settings).await,
        None => None,
    };
    drop(lease);
    let mut held = imaging.state.lock().expect("imaging state");
    let run = held.collimation.run.as_mut().expect("the run");
    run.ended_reason = Some(if end.error.is_some() {
        "failed"
    } else {
        "stopped"
    });
    run.error = end.error;
    run.restore_error = restore_error;
    held.collimation.ended.notify_waiters();
}

#[cfg(test)]
mod tests {
    use super::*;

    /// R9: halved and doubled, and held to the camera's range and 2000 ms.
    #[test]
    fn the_next_exposure_stays_within_its_limits() {
        let camera = RangeView {
            min: 60.0,
            max: 1500.0,
        };
        let ring = |level| {
            Ok(Ring {
                p: [0.0, 0.0],
                w: 1.0,
                a: [0.0, 0.0],
                b: [0.0, 0.0],
                level,
            })
        };
        for (exposure, read, next) in [
            (400.0, ring(0.61), 200.0),
            (400.0, ring(0.60), 400.0),
            (400.0, ring(0.25), 400.0),
            (400.0, ring(0.24), 800.0),
            (400.0, Err(NoRing::TooBright), 200.0),
            (400.0, Err(NoRing::NoStar), 800.0),
            (400.0, Err(NoRing::TooSmall), 400.0),
            (100.0, Err(NoRing::TooBright), 60.0),
            (1000.0, Err(NoRing::NoStar), 1500.0),
        ] {
            assert_eq!(
                next_exposure(exposure, &read, &camera),
                next,
                "{exposure} {read:?}"
            );
        }
        let long = RangeView {
            min: 1.0,
            max: 10_000.0,
        };
        assert_eq!(next_exposure(1600.0, &Err(NoRing::NoStar), &long), 2000.0);
    }
}
