//! The live stack as the console runs it (035): subs taken back to back,
//! solved, gated, calibrated and added until stopped. Registration comes only from
//! imaging solves; this service knows nothing of the mount or the site.

use std::{
    collections::VecDeque,
    io::Write,
    path::Path,
    sync::{Arc, Mutex, Weak},
    time::Instant,
};

use axum::http::StatusCode;
use serde::{Deserialize, Serialize};
use tokio::sync::{watch, Notify};

use super::{display, Added, Colour, Placement, Stack, SubSettings};
use crate::{
    imaging::{
        calibration::{library::FrameKey, service::Calibration, Mosaic},
        fits, focus,
        frames::FrameView,
        preview,
        run::MAX_SUBS,
        solver::{
            HintSource, ImagingSolve, ImagingSolver, Region, SolveError, SolveFrame, SolveHint,
        },
        solving::{self, Ask},
        steering::{ExposureAsk, Verdict},
        Imaging, ImagingView, Lease, Refusal, SettingsEdit,
    },
    session::{Clock, PausedView},
};

/// The name a stack holds the imaging camera's lease under.
pub const HOLDER: &str = "the stack";
pub const FAILED_IN_A_ROW: u32 = 3;
pub const QUEUE_SUBS: usize = 4;
pub const FOCUS_GATE_MIN: usize = 5;
pub const FOCUS_GATE_EXCESS: f64 = 0.3;
pub const REHINT_AFTER: u32 = 3;
pub const DISPLAY_EVERY: u32 = 8;
pub const FORMAT: &str = "finder-stack/1";

/// Every character that is not an ASCII letter or digit made `-`.
pub fn label(name: &str) -> String {
    name.chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect()
}

/// Absent is the default, or unchanged on a running stack.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(remote = "Self", deny_unknown_fields)]
pub struct StartRequest {
    #[serde(default, deserialize_with = "super::super::present_value")]
    pub reject: Option<bool>,
    #[serde(default, deserialize_with = "super::super::present_value")]
    pub focus_gate: Option<bool>,
    #[serde(default, deserialize_with = "super::super::present_value")]
    pub gains: Option<[f64; 3]>,
    #[serde(default, deserialize_with = "super::super::present_value")]
    pub stretch: Option<f64>,
    /// End the stack once this many subs are stacked.
    #[serde(default, deserialize_with = "super::super::present_value")]
    pub subs: Option<u32>,
}

impl<'de> Deserialize<'de> for StartRequest {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        // Require an object before the derived field checks: serde's ordinary
        // struct visitor also accepts a sequence of the field values.
        let object = serde_json::Map::<String, serde_json::Value>::deserialize(deserializer)?;
        Self::deserialize(serde_json::Value::Object(object)).map_err(serde::de::Error::custom)
    }
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct OptionsView {
    pub reject: bool,
    pub focus_gate: bool,
    pub gains: [f64; 3],
    pub stretch: f64,
    /// The count it ends at; absent for a stack that runs until stopped.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subs: Option<u32>,
}

/// Subs not stacked, by reason. Every key is always written, in this order.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Dropped {
    pub not_solved: u32,
    pub too_few_stars: u32,
    pub solver_failed: u32,
    pub soft: u32,
    pub off_field: u32,
    pub solve_differs: u32,
    pub settings: u32,
    pub frame_failed: u32,
    pub unreadable: u32,
    pub behind: u32,
    pub unprocessed: u32,
    pub not_steady: u32,
}

impl Dropped {
    pub fn total(&self) -> u32 {
        self.not_solved
            + self.too_few_stars
            + self.solver_failed
            + self.soft
            + self.off_field
            + self.solve_differs
            + self.settings
            + self.frame_failed
            + self.unreadable
            + self.behind
            + self.unprocessed
            + self.not_steady
    }

    fn count(&mut self, outcome: &str) {
        let count = match outcome {
            "not_solved" => &mut self.not_solved,
            "too_few_stars" => &mut self.too_few_stars,
            "solver_failed" => &mut self.solver_failed,
            "soft" => &mut self.soft,
            "off_field" => &mut self.off_field,
            "solve_differs" => &mut self.solve_differs,
            "settings" => &mut self.settings,
            "unreadable" => &mut self.unreadable,
            "unprocessed" => &mut self.unprocessed,
            "not_steady" => &mut self.not_steady,
            _ => unreachable!("an outcome supplied by the worker"),
        };
        *count += 1;
    }
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ReferenceView {
    pub frame_id: u64,
    pub width: u32,
    pub height: u32,
    pub ra_deg: f64,
    pub dec_deg: f64,
    pub up_east_of_north_deg: f64,
    pub arcsec_per_px: f64,
    pub exposure_ms: f64,
}

/// The last sub that reached the solver.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct LastView {
    pub frame_id: u64,
    /// `stacked`, or the key of Dropped it was counted under.
    pub outcome: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub turn_deg: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shift_px: Option<[f64; 2]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rejected_px: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub focus_arcsec: Option<f64>,
    /// Real milliseconds from taking the sub off the queue to its outcome.
    pub took_ms: f64,
}

/// Files written at the end, relative to the imaging folder.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct FilesView {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fits: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub png: Option<String>,
    pub json: String,
}

/// The exposure asked and the shorter exposure steering chose for this stack.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Shortened {
    /// The observer's exposure setting, in seconds.
    pub asked_s: f64,
    /// The exposure held for this stack's subs, in seconds.
    pub taken_s: f64,
}

/// The latest stack, running or ended.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[non_exhaustive]
pub struct StackView {
    /// Why this stack waits for Track after a fault; absent at other times.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub paused: Option<PausedView>,
    /// Steering's shorter exposure, retained after this stack ends.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shortened: Option<Shortened>,
    /// `stacking` or `ended`.
    pub state: &'static str,
    pub id: String,
    pub started_at: f64,
    pub options: OptionsView,
    pub taken: u32,
    pub stacked: u32,
    pub queued: u32,
    pub dropped: Dropped,
    pub exposure_s: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reference: Option<ReferenceView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last: Option<LastView>,
    /// What calibration found absent for the last sub calibrated.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub missing: Option<Vec<&'static str>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub focus_median_arcsec: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preview: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ended_at: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ended_reason: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub files: Option<FilesView>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub save_error: Option<String>,
}

#[derive(Clone, Serialize)]
struct Camera {
    model: String,
    serial: Option<String>,
}

#[derive(Clone, Serialize)]
struct Manifest {
    format: &'static str,
    finder: &'static str,
    id: String,
    started_at: f64,
    started_utc: String,
    target: Option<String>,
    options: OptionsView,
    camera: Camera,
    #[serde(flatten)]
    ended: Option<EndManifest>,
}

#[derive(Clone, Serialize)]
struct EndManifest {
    ended_at: f64,
    ended_reason: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
    taken: u32,
    stacked: u32,
    dropped: Dropped,
    exposure_s: f64,
    reference: Option<SavedReference>,
    subs: Vec<Sub>,
}

#[derive(Clone, Serialize)]
struct SavedReference {
    #[serde(flatten)]
    view: ReferenceView,
    cd_deg: [[f64; 2]; 2],
    file: String,
    #[serde(skip)]
    start: f64,
    #[serde(skip)]
    binning: u32,
}

#[derive(Clone, Serialize)]
struct Sub {
    frame_id: u64,
    file: Option<String>,
    outcome: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    turn_deg: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    shift_px: Option<[f64; 2]>,
    #[serde(skip_serializing_if = "Option::is_none")]
    rejected_px: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    focus_arcsec: Option<f64>,
}

impl Sub {
    fn new(frame: &FrameView, id: &str, outcome: &'static str) -> Self {
        Self {
            frame_id: frame.id,
            file: frame
                .file
                .as_deref()
                .and_then(|file| file.strip_prefix(&format!("runs/{id}/")))
                .map(str::to_owned),
            outcome,
            turn_deg: None,
            shift_px: None,
            rejected_px: None,
            focus_arcsec: None,
        }
    }
}

struct Ending {
    reason: &'static str,
    error: Option<String>,
}

struct Run {
    view: StackView,
    /// Saved subs, oldest first. Kept with the counts so queued is exact.
    waiting: VecDeque<FrameView>,
    stopping: watch::Sender<bool>,
    finished: watch::Sender<bool>,
    ending: Option<Ending>,
    displayed_subs: u32,
    manifest: Manifest,
    reference: Option<SavedReference>,
    subs: Vec<Sub>,
}

struct Picture {
    rgb: preview::Rgb,
    jpeg: Vec<u8>,
}

#[derive(Default)]
struct Pixels {
    stack: Option<Stack>,
    picture: Option<Picture>,
    made: u64,
}

/// Counts and pixels have separate locks: a view never waits for a pixel pass.
/// Neither lock is held across an await or a call into Imaging.
pub struct Stacker {
    imaging: Arc<Imaging>,
    calibration: Arc<Calibration>,
    clock: Arc<dyn Clock>,
    counts: Mutex<Option<Run>>,
    pixels: Arc<Mutex<Pixels>>,
    /// Serializes picture making alone, including across blocking-pool awaits.
    pictures: Arc<tokio::sync::Mutex<()>>,
}

impl Stacker {
    pub fn new(
        imaging: Arc<Imaging>,
        calibration: Arc<Calibration>,
        clock: Arc<dyn Clock>,
    ) -> Arc<Self> {
        Arc::new(Self {
            imaging,
            calibration,
            clock,
            counts: Mutex::new(None),
            pixels: Arc::new(Mutex::new(Pixels::default())),
            pictures: Arc::new(tokio::sync::Mutex::new(())),
        })
    }

    /// Start a stack, or change the gains, stretch and count of the one running.
    pub async fn start(
        self: &Arc<Self>,
        request: StartRequest,
        target: Option<&str>,
    ) -> Result<StackView, Refusal> {
        if request.gains.is_some_and(|g| {
            g.iter()
                .any(|v| !v.is_finite() || !(0.1..=10.0).contains(v))
        }) {
            return Err(Refusal::bad_request(
                "gains must be three numbers from 0.1 to 10",
            ));
        }
        if request
            .stretch
            .is_some_and(|v| !v.is_finite() || !(1.0..=1000.0).contains(&v))
        {
            return Err(Refusal::bad_request(
                "stretch must be a number from 1 to 1000",
            ));
        }
        if request.subs.is_some_and(|n| !(1..=MAX_SUBS).contains(&n)) {
            return Err(Refusal::bad_request(
                "subs must be a whole number from 1 to 100000",
            ));
        }
        if request.subs.is_some()
            && self
                .imaging
                .run
                .get()
                .and_then(Weak::upgrade)
                .and_then(|runner| runner.view())
                .is_some_and(|run| run.state != "ended")
        {
            return Err(Refusal::conflict(
                "an imaging run is running: stop it to change subs",
            ));
        }
        let running = {
            let mut counts = self.counts.lock().expect("stack counts");
            if let Some(run) = counts.as_mut().filter(|run| run.view.state == "stacking") {
                if request.reject.is_some() || request.focus_gate.is_some() {
                    return Err(Refusal::conflict(
                        "the stack is running: stop it to change reject or focus_gate",
                    ));
                }
                if let Some(subs) = request.subs {
                    if subs <= run.view.stacked
                        || run.ending.is_some()
                        || run.view.ended_reason.is_some()
                    {
                        return Err(Refusal::conflict(format!(
                            "the stack already holds {} subs",
                            run.view.stacked
                        )));
                    }
                    run.view.options.subs = Some(subs);
                }
                if let Some(gains) = request.gains {
                    run.view.options.gains = gains;
                }
                if let Some(stretch) = request.stretch {
                    run.view.options.stretch = stretch;
                }
                let refresh = (request.gains.is_some() || request.stretch.is_some())
                    && run.view.preview.is_some();
                Some((run.view.clone(), refresh))
            } else {
                None
            }
        };
        if let Some((view, refresh)) = running {
            if refresh {
                self.make_picture(&view.id).await;
                return Ok(self.view().expect("the latest stack"));
            }
            return Ok(view);
        }
        let imaging = self.imaging.view();
        if imaging.state != "ready" {
            return Err(Refusal::conflict(state_words(&imaging)));
        }
        let solver = self
            .imaging
            .solver()
            .ok_or_else(|| Refusal::conflict("this console has no imaging solver"))?;
        if self.imaging.holder().is_none()
            && imaging
                .frame
                .as_ref()
                .is_some_and(|f| matches!(f.state, "exposing" | "receiving"))
        {
            return Err(Refusal::conflict("an exposure is in progress"));
        }
        // The lease alone excludes simultaneous starts and other camera users.
        let lease = self.imaging.lease(HOLDER)?;
        let started_at = self.clock.now();
        let (_, utc) = fits::utc(started_at);
        let mut id = format!("{}Z", utc[..19].replace(':', "-"));
        if let Some(target) = target {
            id.push('-');
            id.push_str(target);
        }
        let root = self.imaging.root().to_path_buf();
        let folder = tokio::task::spawn_blocking(move || make_folder(&root, &id))
            .await
            .expect("the stack folder maker cannot be cancelled");
        let id = match folder {
            Ok(id) => id,
            Err(error) => {
                drop(lease);
                return Err(Refusal {
                    status: StatusCode::INTERNAL_SERVER_ERROR,
                    message: format!("cannot make the stack folder: {error}"),
                });
            }
        };
        lease.save_in(&format!("runs/{id}/subs"));
        let view = StackView {
            paused: None,
            shortened: None,
            state: "stacking",
            id,
            started_at,
            options: OptionsView {
                reject: request.reject.unwrap_or(true),
                focus_gate: request.focus_gate.unwrap_or(true),
                gains: request.gains.unwrap_or([1.0; 3]),
                stretch: request.stretch.unwrap_or(display::DEFAULT_STRETCH),
                subs: request.subs,
            },
            taken: 0,
            stacked: 0,
            queued: 0,
            dropped: Dropped::default(),
            exposure_s: 0.0,
            reference: None,
            last: None,
            missing: None,
            focus_median_arcsec: None,
            preview: None,
            ended_at: None,
            ended_reason: None,
            error: None,
            files: None,
            save_error: None,
        };
        let camera = imaging.camera.as_ref().expect("a ready imaging camera");
        let manifest = Manifest {
            format: FORMAT,
            finder: env!("CARGO_PKG_VERSION"),
            id: view.id.clone(),
            started_at,
            started_utc: utc,
            target: target.map(str::to_owned),
            options: view.options.clone(),
            camera: Camera {
                model: camera.model.clone(),
                serial: camera.serial.clone(),
            },
            ended: None,
        };
        let root = self.imaging.root().to_path_buf();
        let initial = manifest.clone();
        let saved = tokio::task::spawn_blocking(move || {
            write_manifest(&root.join("runs").join(&initial.id), &initial)
        })
        .await
        .expect("the initial stack writer cannot be cancelled");
        if let Err(error) = saved {
            drop(lease);
            return Err(Refusal {
                status: StatusCode::INTERNAL_SERVER_ERROR,
                message: format!("cannot make the stack folder: {error}"),
            });
        }
        let (stopping, _) = watch::channel(false);
        let (finished, _) = watch::channel(false);
        let taker_stop = stopping.subscribe();
        let worker_stop = stopping.subscribe();
        *self.pixels.lock().expect("stack pixels") = Pixels::default();
        *self.counts.lock().expect("stack counts") = Some(Run {
            view: view.clone(),
            waiting: VecDeque::with_capacity(QUEUE_SUBS),
            stopping,
            finished,
            ending: None,
            displayed_subs: 0,
            manifest,
            reference: None,
            subs: Vec::new(),
        });
        let waiting = Arc::new(Notify::new());
        let notify = waiting.clone();
        let stacker = self.clone();
        let taker = tokio::spawn(async move {
            stacker.take_subs(lease, notify, taker_stop).await;
        });
        let stacker = self.clone();
        let worker = tokio::spawn(async move {
            Worker {
                stacker,
                solver,
                stopping: worker_stop,
                reference: None,
                reference_settings: None,
                last_solve: None,
                misses: 0,
                focus_readings: Vec::new(),
            }
            .run(waiting)
            .await
        });
        let stacker = self.clone();
        // Only this task finalizes the stack. Awaiting the taker releases the
        // camera before the worker's last work and before the ended view.
        tokio::spawn(async move {
            taker.await.expect("the stack taker");
            worker.await.expect("the stack worker");
            // An option request can also be rendering. Finish it before ending;
            // queued requests check the run's identity and state under this lock.
            let root = stacker.imaging.root().to_path_buf();
            let _pictures = stacker.pictures.lock().await;
            let ended_at = stacker.clock.now();
            let manifest = {
                let mut counts = stacker.counts.lock().expect("stack counts");
                let run = counts.as_mut().expect("the ending stack");
                run.view.dropped.unprocessed += run.waiting.len() as u32;
                // Waiting subs already have the provisional outcome unprocessed.
                run.waiting.clear();
                run.view.queued = 0;
                let ending = run.ending.take().expect("a requested ending");
                run.view.ended_at = Some(ended_at);
                run.view.ended_reason = Some(ending.reason);
                run.view.error = ending.error;
                let mut manifest = run.manifest.clone();
                manifest.options = run.view.options.clone();
                manifest.ended = Some(EndManifest {
                    ended_at,
                    ended_reason: ending.reason,
                    error: run.view.error.clone(),
                    taken: run.view.taken,
                    stacked: run.view.stacked,
                    dropped: run.view.dropped.clone(),
                    exposure_s: run.view.exposure_s,
                    reference: run.reference.clone(),
                    subs: std::mem::take(&mut run.subs),
                });
                manifest
            };
            let writer = stacker.clone();
            let saved = tokio::task::spawn_blocking(move || writer.save(&root, &manifest))
                .await
                .expect("the final stack writer cannot be cancelled");
            let mut counts = stacker.counts.lock().expect("stack counts");
            let run = counts.as_mut().expect("the ending stack");
            match saved {
                Ok(files) => run.view.files = Some(files),
                Err(error) => {
                    run.view.save_error = Some(format!("could not save the stack: {error}"))
                }
            }
            run.view.state = "ended";
            run.finished.send_replace(true);
        });
        Ok(view)
    }

    /// Stop the running stack and answer once its taker and worker have ended.
    /// None before the first start; otherwise the latest view when already ended.
    pub async fn stop(&self) -> Option<StackView> {
        let mut finished = {
            let counts = self.counts.lock().expect("stack counts");
            let run = counts.as_ref()?;
            if run.view.state == "ended" {
                return Some(run.view.clone());
            }
            run.finished.subscribe()
        };
        if self.end("stopped", None) {
            self.imaging.abort().await;
        }
        let _ = finished.wait_for(|ended| *ended).await;
        self.view()
    }

    pub fn view(&self) -> Option<StackView> {
        let mut view = self
            .counts
            .lock()
            .expect("stack counts")
            .as_ref()
            .map(|run| run.view.clone())?;
        if view.state == "stacking" {
            view.paused = self.imaging.steering().paused();
        }
        Some(view)
    }

    /// The latest stack's mean; None before a sub is stacked.
    pub fn mean(&self) -> Option<Colour> {
        self.pixels
            .lock()
            .expect("stack pixels")
            .stack
            .as_ref()
            .map(Stack::mean)
    }

    /// A copy of the latest JPEG, retained when the stack ends.
    pub fn preview(&self) -> Option<Vec<u8>> {
        self.pixels
            .lock()
            .expect("stack pixels")
            .picture
            .as_ref()
            .map(|picture| picture.jpeg.clone())
    }

    /// Copy the kept picture, then shrink and encode it with the pixels unlocked.
    pub fn preview_within(&self, max_width: u32) -> Option<Vec<u8>> {
        let picture = self
            .pixels
            .lock()
            .expect("stack pixels")
            .picture
            .as_ref()?
            .rgb
            .clone();
        preview::jpeg(&display::shrink(&picture, max_width))
    }

    /// Runs only on the blocking pool, after both tasks released the camera.
    fn save(&self, root: &Path, manifest: &Manifest) -> std::io::Result<FilesView> {
        use image::{codecs::png::PngEncoder, ExtendedColorType, ImageEncoder};
        let folder = root.join("runs").join(&manifest.id);
        let mut files = FilesView {
            fits: None,
            png: None,
            json: format!("runs/{}/stack.json", manifest.id),
        };
        let ended = manifest.ended.as_ref().expect("an ended manifest");
        if let Some(reference) = &ended.reference {
            // The full-size mean and encoded cube live only through this write.
            {
                let mean = self
                    .pixels
                    .lock()
                    .expect("stack pixels")
                    .stack
                    .as_ref()
                    .expect("stacked pixels")
                    .mean();
                let cube = fits::RealCube {
                    width: mean.width,
                    height: mean.height,
                    planes: 3,
                    samples: mean.planes,
                    cards: stack_cards(manifest, reference),
                };
                write_file(&folder, "stack.fits", &fits::encode_cube(&cube))?;
            }
            let reduced = {
                let pixels = self.pixels.lock().expect("stack pixels");
                let stack = pixels.stack.as_ref().expect("stacked pixels");
                display::reduce(
                    stack.sum(),
                    stack.weight(),
                    stack.width(),
                    stack.height(),
                    stack.width(),
                )
            };
            let planes = display::background(&reduced);
            let picture = display::tone_rolled(
                &reduced,
                &planes,
                manifest.options.gains,
                manifest.options.stretch,
            );
            let mut png = Vec::new();
            PngEncoder::new(&mut png)
                .write_image(
                    &picture.pixels,
                    picture.width,
                    picture.height,
                    ExtendedColorType::Rgb8,
                )
                .map_err(std::io::Error::other)?;
            write_file(&folder, "stack.png", &png)?;
            // The page's own size, for whoever opens it later. Where it cannot be
            // written it is made from the full-size one when asked for.
            let jpeg = self
                .page_picture(&manifest.options)
                .and_then(|(rgb, _)| preview::jpeg(&rgb));
            if let Some(jpeg) = jpeg {
                let _ = write_file(&folder, "stack.jpg", &jpeg);
            }
            files.fits = Some(format!("runs/{}/stack.fits", manifest.id));
            files.png = Some(format!("runs/{}/stack.png", manifest.id));
        }
        write_manifest(&folder, manifest)?;
        Ok(files)
    }

    /// The stack as the page shows it, and how many subs are in it.
    fn page_picture(&self, options: &OptionsView) -> Option<(preview::Rgb, u32)> {
        // Hold the pixels for reduction alone, with no full-size mean.
        let (reduced, subs) = {
            let pixels = self.pixels.lock().expect("stack pixels");
            let stack = pixels.stack.as_ref()?;
            (
                display::reduce(
                    stack.sum(),
                    stack.weight(),
                    stack.width(),
                    stack.height(),
                    display::DISPLAY_WIDTH,
                ),
                stack.subs(),
            )
        };
        let planes = display::background(&reduced);
        let rgb = display::tone_rolled(&reduced, &planes, options.gains, options.stretch);
        Some((rgb, subs))
    }

    async fn make_picture(self: &Arc<Self>, id: &str) {
        let picture = self.pictures.clone().lock_owned().await;
        let options = {
            let counts = self.counts.lock().expect("stack counts");
            let Some(run) = counts
                .as_ref()
                .filter(|run| run.view.id == id && run.view.state == "stacking")
            else {
                return;
            };
            run.view.options.clone()
        };
        let stacker = self.clone();
        tokio::task::spawn_blocking(move || {
            // The blocking job keeps the guard even if its caller is cancelled.
            let _picture = picture;
            let Some((rgb, subs)) = stacker.page_picture(&options) else {
                return;
            };
            let Some(jpeg) = preview::jpeg(&rgb) else {
                return;
            };
            let count = {
                let mut pixels = stacker.pixels.lock().expect("stack pixels");
                pixels.picture = Some(Picture { rgb, jpeg });
                pixels.made += 1;
                pixels.made
            };
            let mut counts = stacker.counts.lock().expect("stack counts");
            let run = counts.as_mut().expect("the displayed stack");
            run.displayed_subs = subs;
            run.view.preview = Some(format!("/api/imaging/stack/preview.jpg?n={count}"));
        })
        .await
        .expect("the stack picture maker cannot be cancelled");
    }

    /// First requester chooses the reason. Both tasks observe the same mark.
    fn end(&self, reason: &'static str, error: Option<String>) -> bool {
        let mut counts = self.counts.lock().expect("stack counts");
        let run = counts.as_mut().expect("a started stack");
        mark(run, reason, error)
    }

    async fn take_subs(
        &self,
        lease: Lease,
        waiting: Arc<Notify>,
        mut stopping: watch::Receiver<bool>,
    ) {
        let steering = self.imaging.steering();
        let session = self
            .imaging
            .state
            .lock()
            .expect("imaging state")
            .session
            .as_ref()
            .map(|session| Arc::downgrade(&session.0));
        steering.set_session(session);
        let _hold = steering.hold();
        let view = self.imaging.view();
        // A camera that stopped being ready has no ask; its take below refuses.
        let ask = match (&view.camera, &view.settings) {
            (Some(camera), Some(settings)) => Some((
                settings.exposure_ms,
                ExposureAsk {
                    wanted_s: settings.exposure_ms / 1000.0,
                    shortest_s: camera.exposure_ms.min / 1000.0,
                    sensor: (camera.width, camera.height),
                    roi: Region::from(settings.roi),
                    binning: settings.binning,
                },
            )),
            _ => None,
        };
        let subs = self
            .counts
            .lock()
            .expect("stack counts")
            .as_ref()
            .expect("the taking stack")
            .view
            .options
            .subs;
        steering.set_span(ask.and_then(|(_, ask)| subs.map(|n| f64::from(n) * ask.wanted_s)));
        let mut first = true;
        let mut restore_ms = None;
        async {
            let mut failed = 0;
            loop {
                if *stopping.borrow() {
                    return;
                }
                if let Some((observer_ms, ask)) = ask {
                    let go = tokio::select! {
                        biased;
                        _ = stopping.wait_for(|stopping| *stopping) => return,
                        go = steering.before_exposure(ask) => go,
                    };
                    if first {
                        first = false;
                        if go.limited {
                            let mut counts = self.counts.lock().expect("stack counts");
                            let run = counts.as_mut().expect("the taking stack");
                            run.view.shortened = Some(Shortened {
                                asked_s: ask.wanted_s,
                                taken_s: go.exposure_s,
                            });
                        }
                        let wanted_ms = go.exposure_s * 1000.0;
                        if (wanted_ms - observer_ms).abs() > 0.0005 {
                            let edit = SettingsEdit {
                                exposure_ms: Some(wanted_ms),
                                ..Default::default()
                            };
                            match lease.set(edit).await {
                                Ok(_) => restore_ms = Some(observer_ms),
                                Err(refusal) => {
                                    self.end(
                                        "camera",
                                        Some(format!(
                                            "the exposure could not be set to {wanted_ms} ms: {}",
                                            refusal.message
                                        )),
                                    );
                                    return;
                                }
                            }
                        }
                    }
                }
                let view = match lease.take("sub").await {
                    Ok(view) => view,
                    Err(refusal) => {
                        self.end("camera", Some(refusal.message));
                        return;
                    }
                };
                let Some(frame) = view.frame else {
                    self.end("camera", Some(state_words(&view)));
                    return;
                };
                // Stop's abort may have run just before this take created its frame.
                if *stopping.borrow() {
                    self.imaging.abort().await;
                }
                let frame = self.imaging.ended(frame.id).await;
                match frame.state {
                    "saved" => {
                        failed = 0;
                        {
                            let mut counts = self.counts.lock().expect("stack counts");
                            let run = counts.as_mut().expect("the taking stack");
                            run.view.taken += 1;
                            run.subs.push(Sub::new(&frame, &run.view.id, "unprocessed"));
                            if run.waiting.len() == QUEUE_SUBS {
                                let behind = run.waiting.pop_front().expect("a full queue");
                                run.subs
                                    .iter_mut()
                                    .rev()
                                    .find(|sub| sub.frame_id == behind.id)
                                    .expect("a taken sub")
                                    .outcome = "behind";
                                run.view.dropped.behind += 1;
                            }
                            run.waiting.push_back(frame);
                            run.view.queued = run.waiting.len() as u32;
                        }
                        waiting.notify_one();
                    }
                    "failed" => {
                        {
                            let mut counts = self.counts.lock().expect("stack counts");
                            let run = counts.as_mut().expect("the taking stack");
                            run.subs
                                .push(Sub::new(&frame, &run.view.id, "frame_failed"));
                            run.view.taken += 1;
                            run.view.dropped.frame_failed += 1;
                        }
                        failed += 1;
                        if failed == FAILED_IN_A_ROW {
                            self.end("camera", frame.error);
                            return;
                        }
                    }
                    "aborted" => {
                        self.end("stopped", None);
                        return;
                    }
                    _ => unreachable!("Imaging::ended answers an ended frame"),
                }
            }
        }
        .await;
        // Restore before the task's lease drops, on every way out of the loop.
        if let Some(ms) = restore_ms.take() {
            lease.put_back_own(&SettingsEdit {
                exposure_ms: Some(ms),
                ..Default::default()
            });
        }
    }

    async fn next_sub(&self, waiting: &Notify) -> FrameView {
        loop {
            let sub = {
                let mut counts = self.counts.lock().expect("stack counts");
                let run = counts.as_mut().expect("the working stack");
                let sub = run.waiting.pop_front();
                run.view.queued = run.waiting.len() as u32;
                sub
            };
            if let Some(sub) = sub {
                return sub;
            }
            // notify_one retains a permit if a save arrives before this await.
            waiting.notified().await;
        }
    }
}

/// Mark an ending under the counts lock the caller already holds.
fn mark(run: &mut Run, reason: &'static str, error: Option<String>) -> bool {
    if run.view.state == "ended" || run.ending.is_some() {
        return false;
    }
    run.ending = Some(Ending { reason, error });
    run.stopping.send_replace(true);
    true
}

fn state_words(view: &ImagingView) -> String {
    match view.state {
        "no_link" => "the scope node is not connected".to_string(),
        "no_service" => "this scope node has no imaging service".to_string(),
        "no_camera" => "this scope node has no imaging camera".to_string(),
        _ => format!(
            "the imaging camera is not answering: {}",
            view.error.as_deref().unwrap_or_default()
        ),
    }
}

/// Reserve one folder atomically; another start in the same second takes -2.
fn make_folder(root: &Path, id: &str) -> std::io::Result<String> {
    let runs = root.join("runs");
    std::fs::create_dir_all(&runs)?;
    let mut suffix = 1_u64;
    loop {
        let name = if suffix == 1 {
            id.to_string()
        } else {
            format!("{id}-{suffix}")
        };
        let folder = runs.join(&name);
        match std::fs::create_dir(&folder) {
            Ok(()) => {
                std::fs::create_dir(folder.join("subs"))?;
                return Ok(name);
            }
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => suffix += 1,
            Err(error) => return Err(error),
        }
    }
}

/// Write only in the reserved folder, never recreating it at the end. A part
/// already present belongs to somebody else and must not be overwritten.
fn write_file(folder: &Path, name: &str, bytes: &[u8]) -> std::io::Result<()> {
    let part = folder.join(format!("{name}.part"));
    let mut file = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&part)?;
    let result = file.write_all(bytes).and_then(|()| {
        drop(file);
        std::fs::rename(&part, folder.join(name))
    });
    if result.is_err() {
        let _ = std::fs::remove_file(&part);
    }
    result
}

fn write_manifest(folder: &Path, manifest: &Manifest) -> std::io::Result<()> {
    let bytes = serde_json::to_vec_pretty(manifest).map_err(std::io::Error::other)?;
    write_file(folder, "stack.json", &bytes)
}

fn stack_cards(manifest: &Manifest, reference: &SavedReference) -> Vec<(String, fits::CardValue)> {
    use fits::CardValue::{Int, Real, Text};
    let ended = manifest.ended.as_ref().expect("an ended manifest");
    let r = &reference.view;
    let round = |value: f64, factor: f64| (value * factor).round() / factor;
    let (_, date) = fits::utc(reference.start);
    [
        ("IMAGETYP", Text("STACK".into())),
        ("STACKID", Text(manifest.id.clone())),
        ("NSUBS", Int(i64::from(ended.stacked))),
        ("EXPTIME", Real(ended.exposure_s)),
        ("SUBEXP", Real(r.exposure_ms / 1000.0)),
        ("DATE-OBS", Text(date)),
        ("INSTRUME", Text(manifest.camera.model.clone())),
        ("XBINNING", Int(i64::from(reference.binning))),
        ("YBINNING", Int(i64::from(reference.binning))),
        ("ROWORDER", Text("TOP-DOWN".into())),
        ("CTYPE1", Text("RA---TAN".into())),
        ("CTYPE2", Text("DEC--TAN".into())),
        ("CRPIX1", Real(f64::from(r.width) / 2.0 + 0.5)),
        ("CRPIX2", Real(f64::from(r.height) / 2.0 + 0.5)),
        ("CRVAL1", Real(round(r.ra_deg, 1e9))),
        ("CRVAL2", Real(round(r.dec_deg, 1e9))),
        ("CD1_1", Real(round(reference.cd_deg[0][0], 1e13))),
        ("CD1_2", Real(round(reference.cd_deg[0][1], 1e13))),
        ("CD2_1", Real(round(reference.cd_deg[1][0], 1e13))),
        ("CD2_2", Real(round(reference.cd_deg[1][1], 1e13))),
    ]
    .into_iter()
    .map(|(key, value)| (key.to_owned(), value))
    .collect()
}

struct Worker {
    stacker: Arc<Stacker>,
    solver: Arc<dyn ImagingSolver>,
    stopping: watch::Receiver<bool>,
    reference: Option<ImagingSolve>,
    reference_settings: Option<SubSettings>,
    last_solve: Option<ImagingSolve>,
    misses: u32,
    /// Only accepted subs join this history.
    focus_readings: Vec<f64>,
}

struct Accepted {
    frame: SolveFrame,
    solve: ImagingSolve,
    missing: Vec<&'static str>,
    reference: Option<ReferenceView>,
}

impl Worker {
    async fn run(mut self, waiting: Arc<Notify>) {
        loop {
            let sub = tokio::select! {
                biased;
                _ = self.stopping.wait_for(|stopping| *stopping) => break,
                sub = self.stacker.next_sub(&waiting) => sub,
            };
            let began = Instant::now();
            let mut last = None;
            let result = self.process(&sub, &mut last).await;
            let outcome = match &result {
                Ok(_) => "stacked",
                Err(reason) => *reason,
            };
            if let Some(last) = &mut last {
                last.outcome = outcome;
                last.took_ms = began.elapsed().as_secs_f64() * 1000.0;
            }
            let (display, counted) = {
                let mut counts = self.stacker.counts.lock().expect("stack counts");
                let run = counts.as_mut().expect("the working stack");
                let record = run
                    .subs
                    .iter_mut()
                    .rev()
                    .find(|record| record.frame_id == sub.id)
                    .expect("a taken sub");
                record.outcome = outcome;
                if let Some(last) = &last {
                    record.turn_deg = last.turn_deg;
                    record.shift_px = last.shift_px;
                    record.rejected_px = last.rejected_px;
                    record.focus_arcsec = last.focus_arcsec;
                }
                let view = &mut run.view;
                match &result {
                    Ok(accepted) => {
                        view.stacked += 1;
                        view.exposure_s += sub.exposure_ms / 1000.0;
                        view.missing = Some(accepted.missing.clone());
                        view.focus_median_arcsec = median(&self.focus_readings);
                        if let Some(reference) = &accepted.reference {
                            view.reference = Some(reference.clone());
                            run.reference = Some(SavedReference {
                                view: reference.clone(),
                                cd_deg: accepted.solve.cd_deg,
                                file: record.file.clone().expect("a saved reference sub"),
                                start: accepted.frame.start,
                                binning: accepted.frame.binning,
                            });
                        }
                    }
                    Err(reason) => view.dropped.count(reason),
                }
                if last.is_some() {
                    view.last = last;
                }
                let counted =
                    result.is_ok() && view.options.subs.is_some_and(|n| view.stacked >= n);
                let display = result.is_ok()
                    && (run.waiting.is_empty()
                        || view.stacked - run.displayed_subs >= DISPLAY_EVERY
                        || counted);
                (display, counted && mark(run, "count", None))
            };
            if counted {
                self.stacker.imaging.abort().await;
            }
            if let Ok(accepted) = result {
                // Only an accepted sub measures the aim point; the view's solve and
                // kept scale are untouched. No stack lock is held here.
                self.stacker
                    .imaging
                    .note_solve(&accepted.frame, sub.id, &accepted.solve);
                self.stacker
                    .imaging
                    .steering()
                    .accepted(&accepted.frame, &accepted.solve);
                if display {
                    let id = self.stacker.view().expect("the working stack").id;
                    self.stacker.make_picture(&id).await;
                }
            }
        }
    }

    async fn process(
        &mut self,
        sub: &FrameView,
        last: &mut Option<LastView>,
    ) -> Result<Accepted, &'static str> {
        let (Some(width), Some(height), Some(bits), Some(binning), Some(start), Some(file)) = (
            sub.width,
            sub.height,
            sub.bits,
            sub.binning,
            sub.start,
            sub.file.as_deref(),
        ) else {
            return Err("unreadable");
        };
        let frame = SolveFrame {
            path: self.stacker.imaging.root().join(file),
            width,
            height,
            bits,
            bayer: sub.bayer.clone(),
            binning,
            roi: sub.roi.into(),
            start,
            exposure_s: sub.exposure_ms / 1000.0,
        };
        if let Verdict::Drop(reason) = self.stacker.imaging.steering().check(&frame) {
            return Err(reason);
        }
        let settings = SubSettings {
            width,
            height,
            bits,
            bayer: sub.bayer.clone(),
            binning,
            roi: sub.roi.into(),
            gain: sub.gain,
            offset: sub.offset,
            exposure_ms: sub.exposure_ms,
        };
        if self
            .reference_settings
            .as_ref()
            .is_some_and(|reference| !super::same_settings(reference, &settings))
        {
            return Err("settings");
        }
        *last = Some(LastView {
            frame_id: sub.id,
            outcome: "unprocessed",
            turn_deg: None,
            shift_px: None,
            rejected_px: None,
            focus_arcsec: None,
            took_ms: 0.0,
        });
        let mut hint = self.stacker.imaging.hint(&frame);
        if hint.source != HintSource::Pointing
            && self.reference.is_some()
            && self.misses < REHINT_AFTER
        {
            if let Some(solve) = &self.last_solve {
                let scale = solve.arcsec_per_px / 3600.0;
                hint = SolveHint {
                    source: HintSource::LastSolve,
                    position: Some((solve.ra_deg, solve.dec_deg)),
                    radius_deg: f64::from(width).hypot(f64::from(height)) * scale,
                    fov_deg: Some(f64::from(height) * scale),
                };
            }
        }
        let ask = Ask {
            root: self.stacker.imaging.root(),
            file,
            frame_id: sub.id,
            frame: frame.clone(),
            hint,
            requested_at: self.stacker.clock.now(),
        };
        let ended = tokio::select! {
            biased;
            _ = self.stopping.wait_for(|stopping| *stopping) => return Err("unprocessed"),
            ended = solving::solve_frame(self.solver.as_ref(), self.stacker.clock.as_ref(), ask) => ended,
        };
        // Misses change only here: a focus failure after a solve is no miss.
        let solve = match ended.outcome {
            Ok(solve) => {
                self.misses = 0;
                solve
            }
            Err(SolveError::NotSolved { .. }) => {
                self.misses += 1;
                return Err("not_solved");
            }
            Err(SolveError::TooFewStars { .. }) => {
                self.misses += 1;
                return Err("too_few_stars");
            }
            Err(_) => return Err("solver_failed"),
        };
        self.last_solve = Some(solve.clone());
        // Every solved photo tells how the camera is turned, stacked or not (101).
        self.stacker.imaging.note_turn(&frame, &solve);
        let options = self.stacker.view().expect("a working stack").options;
        let focus_arcsec = if options.focus_gate {
            let region = self
                .stacker
                .imaging
                .view()
                .focus
                .and_then(|focus| focus.region)
                .and_then(|region| {
                    let roi = frame.roi;
                    (region.x >= roi.x
                        && region.y >= roi.y
                        && u64::from(region.x) + u64::from(region.width)
                            <= u64::from(roi.x) + u64::from(roi.width)
                        && u64::from(region.y) + u64::from(region.height)
                            <= u64::from(roi.y) + u64::from(roi.height))
                    .then(|| Region {
                        x: (region.x - roi.x) / binning,
                        y: (region.y - roi.y) / binning,
                        width: region.width / binning,
                        height: region.height / binning,
                    })
                });
            let scale = Some(solve.arcsec_per_px / f64::from(binning));
            let mut read = tokio::select! {
                biased;
                _ = self.stopping.wait_for(|stopping| *stopping) => return Err("unprocessed"),
                read = focus::read(self.solver.as_ref(), frame.clone(), sub.id, region, scale) => read,
            };
            // A sparse kept region is read again over the whole sub, as a
            // region outside the sub is (068).
            if region.is_some() && matches!(read, Ok(Err(focus::Unmeasurable::TooFewStars { .. })))
            {
                read = tokio::select! {
                    biased;
                    _ = self.stopping.wait_for(|stopping| *stopping) => return Err("unprocessed"),
                    read = focus::read(self.solver.as_ref(), frame.clone(), sub.id, None, scale) => read,
                };
            }
            let reading = match read {
                Err(_) => return Err("solver_failed"),
                // A solved sub with too few stars even over the whole sub has
                // no focus reading and goes on as with the gate off (068).
                Ok(Err(focus::Unmeasurable::TooFewStars { .. })) => None,
                Ok(Err(focus::Unmeasurable::FarOut { .. })) => return Err("soft"),
                Ok(Ok(reading)) => Some(reading.arcsec.expect("the sub's solve supplies a scale")),
            };
            if let Some(reading) = reading {
                last.as_mut()
                    .expect("this sub reached the solve")
                    .focus_arcsec = Some(reading);
                if self.focus_readings.len() >= FOCUS_GATE_MIN
                    && reading
                        > (1.0 + FOCUS_GATE_EXCESS)
                            * median(&self.focus_readings).expect("five readings")
                {
                    return Err("soft");
                }
            }
            reading
        } else {
            None
        };
        let placement = match &self.reference {
            Some(reference) => {
                let placement = Placement::between(reference, &solve).ok_or("off_field")?;
                super::judge(
                    &placement,
                    (reference.width, reference.height),
                    (width, height),
                )?;
                placement
            }
            None => Placement::identity(),
        };
        let reject = options.reject;
        let angle = self
            .stacker
            .imaging
            .view()
            .relation
            .and_then(|r| r.angle_deg);
        let calibration = self.stacker.calibration.clone();
        let pixels = self.stacker.pixels.clone();
        let path = frame.path.clone();
        let (added, missing) = tokio::task::spawn_blocking(
            move || -> Result<(Added, Vec<&'static str>), &'static str> {
                let bytes = std::fs::read(path).map_err(|_| "unreadable")?;
                let image = fits::decode(&bytes).map_err(|_| "unreadable")?;
                drop(bytes);
                let key = FrameKey::from_image(&image).map_err(|_| "unreadable")?;
                let mut mosaic = Mosaic::from_samples(
                    &image.samples,
                    image.width,
                    image.height,
                    image.bits,
                    key.bayer.as_deref(),
                )
                .ok_or("unreadable")?;
                drop(image);
                let applied = calibration
                    .library()
                    .calibrate(&key, &mut mosaic, None, angle);
                let colour = super::colour(&mosaic);
                let mut pixels = pixels.lock().expect("stack pixels");
                let stack = pixels.stack.get_or_insert_with(|| {
                    let stack = Stack::new(colour.width, colour.height).with_background_match();
                    if reject {
                        stack.with_rejection()
                    } else {
                        stack
                    }
                });
                Ok((stack.add(&colour, &placement), applied.selection.missing))
            },
        )
        .await
        .expect("the stack pixel pass cannot be cancelled")?;
        let reference = if self.reference.is_none() {
            self.reference = Some(solve.clone());
            self.reference_settings = Some(settings);
            Some(ReferenceView {
                frame_id: sub.id,
                width,
                height,
                ra_deg: solve.ra_deg,
                dec_deg: solve.dec_deg,
                up_east_of_north_deg: solve.up_east_of_north_deg,
                arcsec_per_px: solve.arcsec_per_px,
                exposure_ms: sub.exposure_ms,
            })
        } else {
            None
        };
        let reference_size = self
            .reference
            .as_ref()
            .map(|r| (r.width, r.height))
            .expect("the accepted reference sub");
        let last = last.as_mut().expect("this sub reached the solve");
        last.turn_deg = Some(placement.turn_deg());
        last.shift_px = placement
            .centre_shift(reference_size, (width, height))
            .map(|(x, y)| [x, y]);
        last.rejected_px = Some(added.rejected);
        if let Some(reading) = focus_arcsec {
            self.focus_readings.push(reading);
        }
        Ok(Accepted {
            frame,
            solve,
            missing,
            reference,
        })
    }
}

fn median(readings: &[f64]) -> Option<f64> {
    if readings.is_empty() {
        return None;
    }
    let mut sorted = readings.to_vec();
    sorted.sort_by(f64::total_cmp);
    Some(sorted[(sorted.len() - 1) / 2])
}
