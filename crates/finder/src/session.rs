//! The shared observing session and the console's injectable clock.

use std::fmt;
use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use crate::link::{self, LinkStatus, OutOfRange};
use scope_link::proto::{Axis, CameraInfo};
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::sync::watch;

use serde::{Deserialize, Deserializer, Serialize};

use crate::constellation::{self, Constellation};
use crate::ephemeris::{self, Exposure};
use crate::live::Range;
use crate::model::{Backlash, Model, ModelView, Sync as ModelSync};
use crate::pushto::{self, Guidance};
use crate::setup;
use crate::sky::{self, Frame, Observer};
use crate::targets::{self, Target};
use crate::tracking::{self, Tracker};

/// Cloneable console journal, independent of the MCP call log.
#[derive(Clone)]
pub struct Journal(Arc<Mutex<Box<dyn Write + Send>>>);
impl Journal {
    /// Write to stderr (and the system journal under the service manager).
    pub fn stderr() -> Self {
        Self::to(io::stderr())
    }

    /// Write to a caller's sink.
    pub fn to(writer: impl Write + Send + 'static) -> Self {
        Self(Arc::new(Mutex::new(Box::new(writer))))
    }

    /// Write one line and flush; journal errors never interrupt control.
    pub fn line(&self, text: &str) {
        let mut writer = self.0.lock().unwrap();
        let _ = writeln!(writer, "{text}");
        let _ = writer.flush();
    }
}
impl Default for Journal {
    fn default() -> Self {
        Self::stderr()
    }
}

/// The console's time source, in Unix seconds. Each application owns its clock.
pub trait Clock: Send + Sync {
    /// Read the console's time.
    fn now(&self) -> f64;
}

/// The real system clock, used by the binary and by default in the library.
pub struct SystemClock;

impl Clock for SystemClock {
    fn now(&self) -> f64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or_else(|e| -e.duration().as_secs_f64(), |d| d.as_secs_f64())
    }
}

/// A fixed Unix time for tests and simulations. No binary option constructs one.
pub struct FixedClock(pub f64);

impl Clock for FixedClock {
    fn now(&self) -> f64 {
        self.0
    }
}

/// Where the telescope stands, in degrees (north and east positive).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Site {
    /// Latitude within ±90°.
    pub lat_deg: f64,
    /// Longitude within ±180°.
    pub lon_deg: f64,
}

/// Imaging camera sensor size in millimetres and pixel pitch in micrometres.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ImagingCamera {
    /// Positive sensor width, at most 100 mm.
    pub width_mm: f64,
    /// Positive sensor height, at most 100 mm.
    pub height_mm: f64,
    /// Positive pixel pitch, at most 50 µm.
    pub pitch_um: f64,
}
impl ImagingCamera {
    fn validate(self) -> Result<(), SessionError> {
        for (field, value, max, unit) in [
            ("width_mm", self.width_mm, 100.0, "mm"),
            ("height_mm", self.height_mm, 100.0, "mm"),
            ("pitch_um", self.pitch_um, 50.0, "µm"),
        ] {
            if !value.is_finite() || value <= 0.0 || value > max {
                return Err(SessionError::Invalid(format!(
                    "imaging_camera.{field} must be more than 0 and at most {max} {unit}"
                )));
            }
        }
        Ok(())
    }
}

/// The imaging camera's field-rotation exposure limit.
#[derive(Debug, Serialize)]
#[serde(untagged)]
pub enum ExposureView {
    /// Maximum exposure in seconds for one pixel of corner smear.
    Seconds(f64),
    /// The string `"no limit"` below FR-002's rate threshold.
    Text(&'static str),
}
/// Tracking readout, evaluated at the session's console time.
#[derive(Debug, Serialize)]
pub struct TrackingReadout {
    /// Root mean square of the last 60 seconds of pointing errors, in arcseconds.
    pub rms_arcsec: f64,
    /// Length of the mean east and north error over the last 60 seconds, in arcseconds.
    pub distance_arcsec: f64,
    /// RMS of the last 60 seconds of pointing errors about that mean, in arcseconds.
    pub scatter_arcsec: f64,
    /// The finder camera's frame-to-frame noise, absent until measured.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub noise_arcsec: Option<f64>,
    /// The dead zone the tracker is using, in arcseconds.
    pub dead_zone_arcsec: f64,
    /// The rate Track adds to each of the mount's two axes, in arcseconds a second.
    pub tracking_offset: [f64; 2],
    /// Signed field rotation at the tracked target, in degrees per minute.
    pub field_rotation_deg_per_min: f64,
    /// Absent until an imaging camera is set.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub longest_exposure_s: Option<ExposureView>,
}
/// Push check bounds (spec owner decisions 1 and 2), in degrees.
pub(crate) const PUSH_THRESHOLD_DEG: f64 = 5.0 / 60.0;
const PUSH_STILL_DEG: f64 = 1.0 / 60.0;
/// Seconds of stillness that settle a push, and the window after a follow.
const PUSH_SETTLE_S: f64 = 5.0;
const PUSH_REOPEN_S: f64 = 10.0;

/// Track's push state, on the live-pointing intake.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
enum Push {
    #[default]
    None,
    /// The first pointing of the current still stretch, and its console time.
    Moving {
        ra_deg: f64,
        dec_deg: f64,
        since: f64,
    },
    Following {
        ra_deg: f64,
        dec_deg: f64,
        at: f64,
    },
}

/// The `track` view's push shape: moving by hand, or following a place.
#[derive(Debug, Serialize)]
#[serde(tag = "state", rename_all = "snake_case")]
pub enum PushView {
    Moving,
    Following { ra_deg: f64, dec_deg: f64, at: f64 },
}

/// The J2000 place a Track run asked with `here` holds at the read.
#[derive(Debug, Serialize)]
pub struct HereView {
    /// Right ascension in degrees.
    pub ra_deg: f64,
    /// Declination in degrees.
    pub dec_deg: f64,
    /// Right ascension as the solve's pointing formatter writes it.
    pub ra_text: String,
    /// Declination as the solve's pointing formatter writes it.
    pub dec_text: String,
    /// The IAU constellation containing the held place.
    pub constellation: Constellation,
}

/// Run-only Track state; never written to the state file.
#[derive(Debug, Serialize)]
pub struct TrackView {
    /// Whether the observer still wants tracking, including the wait for a GoTo.
    pub wanted: bool,
    /// The tracker's stable state name, or `armed` while waiting for a GoTo.
    pub state: &'static str,
    /// Target for this Track request.
    pub target: Target,
    /// Last tracking or GoTo ending reason, absent before an end.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ended_reason: Option<String>,
    /// Scope node's words for a `mount_error`, absent for other endings.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ended_detail: Option<String>,
    /// Present while the tracker is active.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub readout: Option<TrackingReadout>,
    /// The push by hand Track is holding, absent unless it is moving or followed.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub push: Option<PushView>,
    /// For a run asked with `here`, the tracker's held place while on, else the
    /// place pressed. Absent for any other run.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub here: Option<HereView>,
}
/// Why a stack is waiting for Track, shared by the page and MCP views.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct PausedView {
    pub reason: String,
    pub words: String,
}

/// Whether the last tracked sub may be followed by another exposure.
pub enum TrackPause {
    /// Track is tracking and steady.
    Tracking,
    /// The observer explicitly turned Track off; untracked subs may go on.
    Released,
    /// Wait for Track, with public words only during a restart or after an end.
    Waiting(Option<PausedView>),
}

/// Observer words for a Track ending, and the advice for going on afterwards.
pub fn track_words(reason: &str, detail: Option<&str>) -> (String, Option<&'static str>) {
    let why = match reason {
        "link_lost" | "halted by a lost link" => "the scope link was lost".into(),
        "mount_error" => detail.map_or_else(
            || "the mount stopped answering".into(),
            |detail| format!("the mount stopped answering ({detail})"),
        ),
        "sun_up" | "halted by the Sun guard" => "the Sun is up".into(),
        "too_low" => "the target is too low".into(),
        _ => reason.to_owned(),
    };
    let advice = if reason.contains("power-cycled") {
        Some("Sync again, then turn Track on to go on.")
    } else if matches!(reason, "sun_up" | "halted by the Sun guard" | "too_low") {
        None
    } else {
        Some("Turn Track on to go on.")
    };
    (why, advice)
}

/// Where a Track request takes its place, including a re-check of a here run.
enum Source {
    /// The session's selected target.
    Selected,
    /// The latest fresh live pointing.
    Here,
    /// A here run's accepted place, independent of later pointings.
    Place(Box<Target>),
}

#[derive(Clone)]
struct TrackRun {
    wanted: bool,
    armed: bool,
    target: Target,
    /// Whether this run was asked to hold the latest live pointing's place.
    here: bool,
    tracker: Option<Arc<Tracker>>,
    ended_reason: Option<String>,
    /// The push the live pointings have shown, if any.
    push: Push,
    /// Whether the push check is armed by a pointing within the threshold.
    check_armed: bool,
    /// The follow's own sync is recorded; hand the tracker the model then.
    model_due: bool,
    /// Until when a centring's place may give the aim point (057).
    centred: Option<f64>,
}
impl TrackRun {
    fn view(&self, values: &Values, time: f64) -> TrackView {
        let tracker = self.tracker.as_ref().map(|t| t.state());
        // State names are the tracker contract, including future active states.
        let state = if self.armed {
            "armed"
        } else {
            tracker.as_ref().map_or("off", |t| t.state)
        };
        // A push never outlives the tracker: an ended tracker holds none.
        let push = match (&self.push, tracker.as_ref().filter(|t| t.state != "off")) {
            (Push::None, _) | (Push::Moving { .. }, None) => None,
            (Push::Moving { .. }, Some(_)) => Some(PushView::Moving),
            (Push::Following { .. }, None) => None,
            (
                Push::Following {
                    ra_deg,
                    dec_deg,
                    at,
                },
                Some(_),
            ) => Some(PushView::Following {
                ra_deg: *ra_deg,
                dec_deg: *dec_deg,
                at: *at,
            }),
        };
        let readout = tracker.as_ref().filter(|t| t.state != "off").and_then(|t| {
            let site = values.site?;
            // FR-010: while Track follows a push, the readout is the place followed.
            let (ra_deg, dec_deg) = match &self.push {
                Push::Following {
                    ra_deg, dec_deg, ..
                } => (*ra_deg, *dec_deg),
                _ => self.target.place(time),
            };
            let (alt, az) = sky::alt_az(
                ra_deg,
                dec_deg,
                &Observer {
                    lat: site.lat_deg,
                    lon: site.lon_deg,
                    time,
                },
            );
            let rate =
                ephemeris::altaz_rates_from_alt_az(site.lat_deg, alt, az).field_rotation_deg_per_h;
            let samples: Vec<_> = t.samples.iter().filter(|s| time - s.time <= 60.0).collect();
            let (rms, distance, scatter) = if samples.is_empty() {
                (0.0, 0.0, 0.0)
            } else {
                let count = samples.len() as f64;
                let mean_east = samples.iter().map(|s| s.east_arcsec).sum::<f64>() / count;
                let mean_north = samples.iter().map(|s| s.north_arcsec).sum::<f64>() / count;
                let rms = (samples
                    .iter()
                    .map(|s| s.east_arcsec.powi(2) + s.north_arcsec.powi(2))
                    .sum::<f64>()
                    / count)
                    .sqrt();
                let scatter = (samples
                    .iter()
                    .map(|s| {
                        (s.east_arcsec - mean_east).powi(2) + (s.north_arcsec - mean_north).powi(2)
                    })
                    .sum::<f64>()
                    / count)
                    .sqrt();
                (rms, mean_east.hypot(mean_north), scatter)
            };
            Some(TrackingReadout {
                rms_arcsec: rms,
                distance_arcsec: distance,
                scatter_arcsec: scatter,
                noise_arcsec: t.noise_arcsec,
                dead_zone_arcsec: t.dead_zone_arcsec,
                tracking_offset: t.tracking_offset,
                field_rotation_deg_per_min: rate / 60.0,
                longest_exposure_s: values.imaging_camera.map(|camera| {
                    match ephemeris::longest_exposure(
                        camera.width_mm,
                        camera.height_mm,
                        camera.pitch_um,
                        rate.to_radians() / 3600.0,
                        1.0,
                    ) {
                        Exposure::Seconds(seconds) => ExposureView::Seconds(seconds),
                        Exposure::NoLimit => ExposureView::Text("no limit"),
                    }
                }),
            })
        });
        let here = self.here.then(|| {
            let (ra_deg, dec_deg) = self
                .tracker
                .as_ref()
                .and_then(|tracker| tracker.target_at(time))
                .unwrap_or_else(|| self.target.place(time));
            HereView {
                ra_deg,
                dec_deg,
                ra_text: sky::format_ra(ra_deg),
                dec_text: sky::format_dec(dec_deg),
                constellation: constellation::containing(ra_deg, dec_deg),
            }
        });
        TrackView {
            wanted: self.wanted && state != "off",
            state,
            target: self.target.at(time),
            ended_detail: tracker.as_ref().and_then(|t| t.ended_detail.clone()),
            ended_reason: tracker
                .and_then(|t| t.ended_reason)
                .or_else(|| self.ended_reason.clone()),
            readout,
            push,
            here,
        }
    }

    /// Whether Track is on: the session's `track` reads `wanted` true, the
    /// same test `view` makes for `TrackView::wanted` (032, FR-036).
    fn track_on(&self) -> bool {
        self.wanted
            && (self.armed
                || self
                    .tracker
                    .as_ref()
                    .is_some_and(|tracker| tracker.state().state != "off"))
    }
}

/// Whether the session's `track` would read `wanted` true, and false with no
/// `track` (FR-036).
fn track_on(values: &Values) -> bool {
    values.track.as_ref().is_some_and(TrackRun::track_on)
}

/// A camera control is automatic or a positive numeric value.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum CameraValue {
    /// Let the node choose the value.
    Automatic(Automatic),
    /// A fixed exposure in milliseconds, or a fixed gain.
    Fixed(f64),
}
/// The JSON string `"auto"`.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub enum Automatic {
    /// Automatic camera control.
    #[serde(rename = "auto")]
    Auto,
}
impl Default for CameraValue {
    fn default() -> Self {
        Self::Automatic(Automatic::Auto)
    }
}
impl CameraValue {
    /// The fixed value, or none for automatic control.
    pub fn number(self) -> Option<f64> {
        match self {
            Self::Automatic(_) => None,
            Self::Fixed(value) => Some(value),
        }
    }
}

/// Durable camera settings. Until set, these defaults are used but omitted from reads.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CameraSettings {
    /// Automatic, or exposure in milliseconds.
    pub exposure_ms: CameraValue,
    /// Automatic, or sensor gain.
    pub gain: CameraValue,
    /// Detection threshold, from 1 to 50 standard deviations.
    pub sigma: f64,
}
impl Default for CameraSettings {
    fn default() -> Self {
        Self {
            exposure_ms: CameraValue::default(),
            gain: CameraValue::default(),
            sigma: 8.0,
        }
    }
}

/// What the finder camera's focus aid holds while it runs (062 FR-001): each automatic
/// setting at the value it was using. Run-only: never written to `session.json`.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize)]
pub struct Held {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exposure_ms: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub gain: Option<f64>,
}

/// A partial edit of the camera settings; null values are refused.
#[derive(Debug, Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CameraSettingsEdit {
    /// Replacement exposure.
    #[serde(default, deserialize_with = "present_value")]
    pub exposure_ms: Option<CameraValue>,
    /// Replacement gain.
    #[serde(default, deserialize_with = "present_value")]
    pub gain: Option<CameraValue>,
    /// Replacement detection threshold.
    #[serde(default, deserialize_with = "present_value")]
    pub sigma: Option<f64>,
}
/// A partial pairing edit. Credentials are deliberately not Debug or Serialize.
#[derive(Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct NodeEdit {
    /// Host and port, with no scheme or whitespace.
    #[serde(default, deserialize_with = "present_value")]
    pub address: Option<String>,
    /// Non-empty bearer token, never returned by the API.
    #[serde(default, deserialize_with = "present_value")]
    pub token: Option<String>,
}
#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct NodeSettings {
    pub(crate) address: Option<String>,
    pub(crate) token: Option<String>,
}
#[derive(Clone, PartialEq)]
pub(crate) struct LinkConfig {
    pub(crate) node: Option<NodeSettings>,
    pub(crate) settings: CameraSettings,
}
impl LinkConfig {
    pub(crate) fn paired(&self) -> bool {
        self.node
            .as_ref()
            .is_some_and(|node| node.address.is_some() && node.token.is_some())
    }
}

/// A camera range, inclusive.
#[derive(Debug, Serialize)]
pub struct CameraRange {
    /// Minimum accepted value.
    pub min: f64,
    /// Maximum accepted value.
    pub max: f64,
}
/// Camera details reported by Describe.
#[derive(Debug, Serialize)]
pub struct CameraView {
    /// Camera model.
    pub model: String,
    /// Full frame width.
    pub width: u32,
    /// Full frame height.
    pub height: u32,
    /// Accepted exposure range in milliseconds.
    pub exposure_ms: CameraRange,
    /// Accepted gain range.
    pub gain: CameraRange,
}
impl From<&CameraInfo> for CameraView {
    fn from(camera: &CameraInfo) -> Self {
        Self {
            model: camera.model.clone(),
            width: camera.width,
            height: camera.height,
            exposure_ms: CameraRange {
                min: camera.exposure_min_ms,
                max: camera.exposure_max_ms,
            },
            gain: CameraRange {
                min: camera.gain_min,
                max: camera.gain_max,
            },
        }
    }
}
/// Write-only pairing credentials and current link telemetry, without the token.
#[derive(Debug, Serialize)]
pub struct NodeView {
    /// Configured host and port.
    pub address: Option<String>,
    /// Whether a token has been stored.
    pub token_set: bool,
    /// Whether a heartbeat has arrived within one second.
    pub connected: bool,
    /// Time since the latest frame arrived, in console seconds.
    pub last_frame_age_s: Option<f64>,
    /// Node time less console time.
    pub offset_s: Option<f64>,
    /// Last described camera and its ranges.
    pub camera: Option<CameraView>,
    /// Latest frame's centroid count.
    pub stars: Option<usize>,
    /// Stored controls outside the camera's ranges, sent as automatic.
    pub out_of_range: Vec<OutOfRange>,
}

/// A checked partial edit. An omitted field is retained; null clears site or target.
#[derive(Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SessionEdit {
    /// Replacement imaging camera, or explicit null to clear it.
    #[serde(default, deserialize_with = "present_nullable")]
    pub imaging_camera: Option<Option<ImagingCamera>>,
    /// A replacement site, or explicit null to clear it.
    #[serde(default, deserialize_with = "present_nullable")]
    pub site: Option<Option<Site>>,
    /// A replacement minimum altitude within 0–80°; null is invalid.
    #[serde(default, deserialize_with = "present_number")]
    pub min_alt_deg: Option<f64>,
    /// Run-only finder camera noise multiple, from 1 to 10; null is invalid.
    #[serde(default, deserialize_with = "present_number")]
    pub dead_zone: Option<f64>,
    /// Run-only centring idle limit, a whole number from 2 to 12; null is invalid.
    #[serde(default, deserialize_with = "present_number")]
    pub centre_idle: Option<f64>,
    /// A catalog id, a planet's name or a sky position, as [`targets::lookup`] reads it,
    /// or explicit null to clear the target.
    #[serde(default, deserialize_with = "present_nullable")]
    pub target: Option<Option<String>>,
    /// Partial pairing edit, or null to clear the address and token.
    #[serde(default, deserialize_with = "present_nullable")]
    pub node: Option<Option<NodeEdit>>,
    /// Partial camera settings edit.
    #[serde(default, deserialize_with = "present_value")]
    pub camera_settings: Option<CameraSettingsEdit>,
    /// Chart rotation in degrees counter-clockwise, stored within [0, 360), or explicit
    /// null to clear it.
    #[serde(default, deserialize_with = "present_nullable")]
    pub chart_rotation_deg: Option<Option<f64>>,
}

fn present_nullable<'de, D, T>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(deserializer).map(Some)
}

fn present_value<'de, D, T>(deserializer: D) -> Result<Option<T>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    T::deserialize(deserializer).map(Some)
}

fn present_number<'de, D: Deserializer<'de>>(deserializer: D) -> Result<Option<f64>, D::Error> {
    f64::deserialize(deserializer).map(Some)
}

/// Durable full-frame pixel calibrated from a detected star.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Aim {
    /// Column in full-frame pixels.
    pub x: f64,
    /// Row in full-frame pixels.
    pub y: f64,
}
impl Aim {
    fn validate(self) -> Result<(), SessionError> {
        if self.x.is_finite() && self.y.is_finite() && self.x >= 0.0 && self.y >= 0.0 {
            Ok(())
        } else {
            Err(SessionError::Invalid(
                "aim must contain finite non-negative pixel coordinates".into(),
            ))
        }
    }
}
/// The aim point as the session reports it (032). `source` is `measured`
/// when the console measured it from the imaging camera, and absent when it
/// was tapped (FR-022).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct AimView {
    pub x: f64,
    pub y: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source: Option<&'static str>,
}
/// Where the latest pointing came from.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum PointingSource {
    /// An uploaded image; it never expires.
    #[default]
    Upload,
    /// A star frame timed on the scope link.
    Live,
}
/// Pointing with its source.
#[derive(Debug, Clone, Serialize)]
pub struct LatestPointing {
    /// Original fields, flattened in JSON.
    #[serde(flatten)]
    pub pointing: Pointing,
    /// Upload or live.
    pub source: PointingSource,
    /// Exposure id, for live pointings only.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub frame_id: Option<u64>,
    /// Where the zenith points in the frame at this pointing, degrees clockwise from up,
    /// when a site is set.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub up_deg: Option<f64>,
}
impl std::ops::Deref for LatestPointing {
    type Target = Pointing;
    fn deref(&self) -> &Pointing {
        &self.pointing
    }
}
/// Field information appears only after receiving a live star frame.
#[derive(Debug, Clone, Serialize)]
pub struct FieldView {
    /// Latest solved horizontal field, in degrees.
    pub fov_deg: Option<f64>,
    /// Loaded database's lower field limit, in degrees.
    pub db_min_fov_deg: f64,
    /// Loaded database's upper field limit, in degrees.
    pub db_max_fov_deg: f64,
    /// Console seconds of rich frames without a solve.
    pub unsolved_s: f64,
    /// The database in use, its range and why (047).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub database: Option<crate::databases::InUseView>,
    /// Every database's name and range, in the order given (047).
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub databases: Vec<crate::databases::DatabaseView>,
}
#[derive(Clone)]
struct LiveField {
    fov_deg: Option<f64>,
    range: (f64, f64),
    unsolved_since: Option<f64>,
    database: Option<crate::databases::InUseView>,
    databases: Vec<crate::databases::DatabaseView>,
}

impl LiveField {
    fn update(&mut self, range: &Range) {
        match range {
            Range::Fixed(range) => self.range = *range,
            Range::Databases(databases) => {
                let database = databases.in_use();
                self.range = (database.database.min_fov_deg, database.database.max_fov_deg);
                self.database = Some(database);
            }
        }
    }
}

/// The most recent solved frame's pointing, held at its frame time.
#[derive(Debug, Clone, Serialize)]
pub struct Pointing {
    /// Monotonically increasing within this observing session, starting at one.
    pub seq: u64,
    /// The solved projection, retained for placing targets on the frame.
    pub frame: Frame,
    /// J2000 right ascension at the aim point (the frame centre until one is set).
    pub ra_deg: f64,
    /// J2000 declination at the aim point, in degrees.
    pub dec_deg: f64,
    /// Geometric altitude at frame time when a site is set, in degrees.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub alt_deg: Option<f64>,
    /// Azimuth at frame time when a site is set, north through east, in degrees.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub az_deg: Option<f64>,
    /// Frame time on the console's clock, in Unix seconds.
    pub time: f64,
}

impl Pointing {
    fn with_site(&mut self, site: Option<Site>) {
        let horizontal = site.map(|site| {
            sky::alt_az(
                self.ra_deg,
                self.dec_deg,
                &Observer {
                    lat: site.lat_deg,
                    lon: site.lon_deg,
                    time: self.time,
                },
            )
        });
        self.alt_deg = horizontal.map(|(alt, _)| alt);
        self.az_deg = horizontal.map(|(_, az)| az);
    }
}

/// Mount telemetry, omitted until a node describes two axes.
#[derive(Debug, Clone, Serialize)]
pub struct MountView {
    /// Connected scope link and responding mount.
    pub connected: bool,
    /// Board identity, when the mount protocol reports it.
    pub board: Option<String>,
    /// Firmware version, when reported by the mount protocol.
    pub firmware: Option<String>,
    /// Either axis is moving.
    pub moving: bool,
    /// Motor board resets seen by the scope node since it started.
    #[serde(skip_serializing_if = "is_zero")]
    pub resets: u64,
    /// Where the pointing model puts the telescope from the axis positions last
    /// read, with no solve: present once the night has a sync (067).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub counted: Option<CountedPointing>,
}

/// The counted pointing: the pointing model's direction for the axis
/// positions read at `time`, marked as from the counts (067).
#[derive(Debug, Clone, Serialize)]
pub struct CountedPointing {
    /// Always `counts`.
    pub source: &'static str,
    /// Altitude in degrees, with refraction removed.
    pub alt_deg: f64,
    /// Azimuth in degrees north through east.
    pub az_deg: f64,
    /// J2000 right ascension in degrees, within [0, 360).
    pub ra_deg: f64,
    /// J2000 declination in degrees.
    pub dec_deg: f64,
    /// Console time of the axis reading, in Unix seconds.
    pub time: f64,
}

fn is_zero(n: &u64) -> bool {
    *n == 0
}

#[derive(Default)]
pub(crate) struct MountReading {
    pub(crate) counts: Option<[u32; 2]>,
    pub(crate) positions: Option<[i32; 2]>,
    pub(crate) connected: bool,
    pub(crate) moving: bool,
    pub(crate) firmware: Option<String>,
    pub(crate) board: Option<String>,
    pub(crate) resets: Option<u64>,
}

pub(crate) const POWER_CYCLED: &str = "The mount was power-cycled: sync again first";

/// One consistent read of the observing session and its console time.
#[derive(Debug, Serialize)]
pub struct SessionView {
    /// Run-only Track state, absent before the first accepted Track-on request.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub track: Option<TrackView>,
    /// Durable imaging camera, absent until set or after being cleared.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub imaging_camera: Option<ImagingCamera>,
    /// Measured mount backlash, absent until at least one axis is measured.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub backlash: Option<Backlash>,
    /// Nightly pointing model, or retained fixed terms.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub model: Option<ModelView>,
    /// Connected mount telemetry, absent before a mount is described.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mount: Option<MountView>,
    /// The telescope's site, if set.
    pub site: Option<Site>,
    /// The minimum altitude in degrees.
    pub min_alt_deg: f64,
    /// Run-only finder camera noise multiple, absent at its default of 3.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub dead_zone: Option<f64>,
    /// Run-only centring idle limit, absent at its default of 4.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub centre_idle: Option<u32>,
    /// The resolved canonical catalog object, if selected; a planet where it
    /// stands at this read's time (060).
    pub target: Option<Target>,
    /// The latest pointing, if a frame has solved in this session.
    pub pointing: Option<LatestPointing>,
    /// Unix seconds from the application's clock.
    pub time: f64,
    /// The selected target's guidance, derived at this read's console time.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub guidance: Option<Guidance>,
    /// Pairing and telemetry; omitted before pairing has ever been set.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub node: Option<NodeView>,
    /// Camera settings; omitted until a camera control has been set.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub camera_settings: Option<CameraSettings>,
    /// Calibrated pixel, omitted until set. `source` is `measured` when the
    /// console measured it from the imaging camera (032, FR-022).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub aim: Option<AimView>,
    /// Chart rotation in degrees counter-clockwise, within [0, 360); omitted until set.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chart_rotation_deg: Option<f64>,
    /// Live field report, omitted before the first star frame.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub field: Option<FieldView>,
    /// The observing session's kind, absent until chosen (062 FR-006).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub session_kind: Option<setup::Kind>,
}

#[derive(Clone)]
struct Values {
    track: Option<TrackRun>,
    track_generation: u64,
    imaging_camera: Option<ImagingCamera>,
    backlash: Option<Backlash>,
    model: Model,
    /// Console time of the last explicit reset. In-flight exposures from the
    /// previous model must not seed its replacement (067, owner decision).
    /// Run-only: never written to the state file.
    model_reset_at: Option<f64>,
    mount: Option<MountView>,
    mount_resets: Option<u64>,
    sync_needed: Option<f64>,
    counts_per_revolution: Option<[u32; 2]>,
    mount_positions: Option<([i32; 2], f64)>,
    site: Option<Site>,
    min_alt_deg: f64,
    /// Run-only noise multiple: never written to session.json.
    dead_zone: f64,
    /// Run-only: never written to session.json.
    centre_idle: u32,
    target: Option<Target>,
    pointing: Option<Pointing>,
    node: Option<NodeSettings>,
    camera_settings: Option<CameraSettings>,
    held: Option<Held>,
    link_status: LinkStatus,
    aim: Option<Aim>,
    /// Whether the aim point was measured from the imaging camera (032,
    /// FR-022).
    aim_measured: bool,
    /// The aim point in force was measured by the relation, not a centring.
    aim_from_relation: bool,
    /// Console time of the latest aim change. Run-only.
    aim_changed_at: Option<f64>,
    /// The measured aim point held back while Track is on (032, FR-036).
    /// Run-only: never written to the state file.
    held_aim: Option<Aim>,
    chart_rotation_deg: Option<f64>,
    source: PointingSource,
    frame_id: Option<u64>,
    field: Option<LiveField>,
    /// Receipt times of uninterrupted fresh / stale live-pointing reports (062).
    /// Run-only, including reports with fewer than ten stars.
    solving_since: Option<f64>,
    /// Last fresh receipt in that run, retained when frames stop arriving.
    /// Run-only, like the run's start.
    solving_last: Option<f64>,
    /// Earliest receipt allowed to retry a failed evidence write. Run-only.
    solving_retry: Option<f64>,
    failing_since: Option<f64>,
    setup: setup::Record,
}

impl Default for Values {
    fn default() -> Self {
        Self {
            track: None,
            track_generation: 0,
            imaging_camera: None,
            backlash: None,
            model: Model::default(),
            model_reset_at: None,
            mount: None,
            mount_resets: None,
            sync_needed: None,
            counts_per_revolution: None,
            mount_positions: None,
            site: None,
            min_alt_deg: 15.0,
            dead_zone: tracking::DEAD_ZONE,
            centre_idle: crate::imaging::run::CENTRE_IDLE,
            target: None,
            pointing: None,
            node: None,
            camera_settings: None,
            held: None,
            link_status: LinkStatus::default(),
            aim: None,
            aim_measured: false,
            aim_from_relation: false,
            aim_changed_at: None,
            held_aim: None,
            chart_rotation_deg: None,
            source: PointingSource::Upload,
            frame_id: None,
            field: None,
            solving_since: None,
            solving_last: None,
            solving_retry: None,
            failing_since: None,
            setup: setup::Record::default(),
        }
    }
}

impl Values {
    fn live_finder_scale(&self) -> Option<f64> {
        self.pointing
            .as_ref()
            .filter(|_| self.source == PointingSource::Live)
            .map(|pointing| pointing.frame.arcsec_per_px())
    }

    /// Apply a relation measurement without changing the push or its check.
    fn with_measured_aim(&self, aim: Aim, time: f64, finder_scale: Option<f64>) -> Self {
        let mut next = self.clone();
        // A refinement keeps the first measurement's night (062 FR-017).
        if next.setup.kind.is_some() && !next.aim_measured {
            next.setup.times.aim = Some(time);
        }
        if next.setup.kind.is_some() {
            next.setup.aim_finder_arcsec_per_px = finder_scale;
        }
        next.aim = Some(aim);
        next.aim_measured = true;
        next.aim_from_relation = true;
        next.aim_changed_at = Some(time);
        next.held_aim = None;
        next.setup.set_aside_aim = None;
        next
    }

    /// An applied aim change starts a new history for the camera's noise.
    fn aim_moved(&self) {
        if let Some(tracker) = self.track.as_ref().and_then(|run| run.tracker.as_ref()) {
            tracker.aim_moved();
        }
    }

    fn counted(&self) -> Option<CountedPointing> {
        let (positions, time) = self.mount_positions?;
        let site = self.site?;
        let prediction = self
            .model
            .predict(positions.map(f64::from), self.counts_per_revolution?)?;
        let alt_deg = ephemeris::true_from_apparent(prediction.alt_deg);
        let date = simulator::sky::horizontal_to_date(
            alt_deg,
            prediction.az_deg,
            simulator::sky::Site {
                lat_deg: site.lat_deg,
                lon_deg: site.lon_deg,
            },
            time,
        );
        let (ra, dec) = simulator::sky::to_j2000(date, sky::julian_date(time)).to_radec();
        Some(CountedPointing {
            source: "counts",
            alt_deg,
            az_deg: prediction.az_deg,
            ra_deg: ra.to_degrees().rem_euclid(360.0),
            dec_deg: dec.to_degrees(),
            time,
        })
    }

    fn view(&self, time: f64) -> SessionView {
        SessionView {
            track: self.track.as_ref().map(|t| t.view(self, time)),
            imaging_camera: self.imaging_camera,
            backlash: self.backlash,
            model: self.model.view(),
            mount: self.mount.clone().map(|mut mount| {
                mount.counted = self.counted();
                mount
            }),
            site: self.site,
            min_alt_deg: self.min_alt_deg,
            dead_zone: (self.dead_zone != tracking::DEAD_ZONE).then_some(self.dead_zone),
            centre_idle: (self.centre_idle != crate::imaging::run::CENTRE_IDLE)
                .then_some(self.centre_idle),
            target: self.target.as_ref().map(|target| target.at(time)),
            pointing: self.pointing.clone().map(|pointing| LatestPointing {
                up_deg: self.site.and_then(|site| {
                    pushto::up_deg(
                        &pointing.frame,
                        pointing.ra_deg,
                        pointing.dec_deg,
                        &Observer {
                            lat: site.lat_deg,
                            lon: site.lon_deg,
                            time: pointing.time,
                        },
                    )
                }),
                pointing,
                source: self.source,
                frame_id: self.frame_id,
            }),
            aim: self.aim.map(|aim| AimView {
                x: aim.x,
                y: aim.y,
                source: self.aim_measured.then_some("measured"),
            }),
            chart_rotation_deg: self.chart_rotation_deg,
            session_kind: self.setup.kind,
            field: self.field.as_ref().map(|field| FieldView {
                fov_deg: field.fov_deg,
                db_min_fov_deg: field.range.0,
                db_max_fov_deg: field.range.1,
                unsolved_s: field
                    .unsolved_since
                    .map_or(0.0, |since| (time - since).max(0.0)),
                database: field.database.clone(),
                databases: field.databases.clone(),
            }),
            time,
            node: (self.node.is_some() || self.link_status.connected).then(|| {
                let status = &self.link_status;
                let outside = status.camera.as_ref().map_or_else(Vec::new, |camera| {
                    link::camera_settings(&self.camera_settings.clone().unwrap_or_default(), camera)
                        .1
                });
                NodeView {
                    address: self.node.as_ref().and_then(|node| node.address.clone()),
                    token_set: self.node.as_ref().is_some_and(|node| node.token.is_some()),
                    connected: status.connected,
                    last_frame_age_s: status.last_frame_at.map(|at| (time - at).max(0.0)),
                    offset_s: status.offset_s,
                    camera: status.camera.as_ref().map(CameraView::from),
                    stars: status.stars,
                    out_of_range: outside,
                }
            }),
            camera_settings: self.camera_settings.clone(),
            guidance: self.target.as_ref().map(|target| {
                pushto::guidance_with_source(
                    target,
                    self.site,
                    self.min_alt_deg,
                    time,
                    self.pointing.as_ref(),
                    self.source,
                )
            }),
        }
    }
}

/// One shared observing session. By default it lives entirely in memory.
pub struct Session {
    journal: Mutex<Journal>,
    track_gate: tokio::sync::Mutex<()>,
    values: Arc<Mutex<Values>>,
    state_file: Option<PathBuf>,
    changes: watch::Sender<LinkConfig>,
}
impl Default for Session {
    fn default() -> Self {
        Self::from_values(Values::default(), None)
    }
}

// The link task owns the session. The console owns this separate lifetime
// guard so dropping it releases Session -> Tracker -> Link -> Session even
// when the link is healthy. Tracker's Drop cancels rates before its final stop.
pub(crate) struct TrackingOwner(std::sync::Weak<Session>);
impl Drop for TrackingOwner {
    fn drop(&mut self) {
        if let Some(session) = self.0.upgrade() {
            let track = {
                let mut values = session.values.lock().expect("observing session");
                values.track_generation = values.track_generation.wrapping_add(1);
                values.track.take()
            };
            drop(track);
        }
    }
}

/// An edit failed without changing the observing session.
#[derive(Debug)]
pub enum SessionError {
    /// An invalid site or minimum altitude.
    Invalid(String),
    /// The text names no target.
    UnknownTarget(String),
    /// The state file could not be written.
    Storage(io::Error),
}

impl fmt::Display for SessionError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Invalid(message) => f.write_str(message),
            Self::UnknownTarget(id) => write!(f, "unknown target {id:?}"),
            Self::Storage(error) => write!(f, "could not write the session state file: {error}"),
        }
    }
}

impl std::error::Error for SessionError {}

impl Session {
    fn from_values(values: Values, state_file: Option<PathBuf>) -> Self {
        let changes = watch::channel(values.link_config()).0;
        values
            .model
            .motion
            .restore(values.backlash.unwrap_or_default());
        let motion = values.model.motion.clone();
        let values = Arc::new(Mutex::new(values));
        let weak = Arc::downgrade(&values);
        let path = state_file.clone();
        motion.persist_with(Arc::new(move |backlash| {
            let Some(values) = weak.upgrade() else {
                return Ok(());
            };
            let mut values = values.lock().expect("observing session");
            let mut next = values.clone();
            next.backlash = backlash.present();
            if let Some(path) = &path {
                write_state(path, &next).map_err(|e| format!("could not persist backlash: {e}"))?;
            }
            *values = next;
            Ok(())
        }));
        Self {
            journal: Mutex::new(Journal::default()),
            track_gate: tokio::sync::Mutex::new(()),
            values,
            state_file,
            changes,
        }
    }
    /// Set the journal handed to each tracker this session subsequently builds.
    pub fn set_journal(&self, journal: Journal) {
        *self.journal.lock().unwrap() = journal;
    }

    /// The console's journal, for the lines of the console's own parts.
    pub(crate) fn journal(&self) -> Journal {
        self.journal.lock().unwrap().clone()
    }

    pub(crate) fn tracking_owner(self: &Arc<Self>) -> TrackingOwner {
        TrackingOwner(Arc::downgrade(self))
    }

    /// Current tracker, for live pointing intake and timestamped error samples.
    pub fn tracker(&self) -> Option<Arc<Tracker>> {
        self.values
            .lock()
            .expect("observing session")
            .track
            .as_ref()
            .and_then(|t| t.tracker.clone())
    }

    /// The running tracker as the stack sees it (036): none while Track is
    /// off, armed or ended.
    pub fn steered(&self) -> Option<Arc<dyn crate::imaging::steering::Steered>> {
        self.tracker()
            .filter(|tracker| tracker.state().state != "off")
            .map(|tracker| tracker as Arc<dyn crate::imaging::steering::Steered>)
    }

    /// Read the exposure rule even when Track has ended or is arming a GoTo.
    pub fn track_pause(&self) -> TrackPause {
        let values = self.values.lock().expect("observing session");
        let Some(track) = &values.track else {
            return TrackPause::Waiting(None);
        };
        if track.armed {
            return TrackPause::Waiting(None);
        }
        let tracker = track.tracker.as_ref().map(|tracker| tracker.state());
        let state = tracker.as_ref().map_or("off", |tracker| tracker.state);
        if state == "tracking"
            && track
                .tracker
                .as_ref()
                .is_some_and(|tracker| tracker.steady())
        {
            return TrackPause::Tracking;
        }
        let reason = tracker
            .as_ref()
            .and_then(|tracker| tracker.ended_reason.as_deref())
            .or(track.ended_reason.as_deref());
        // A start also stops the old tracker. Only the observer's off releases
        // exposures through that stop and the GoTo that can follow it.
        if reason == Some("stopped") && !track.wanted {
            return TrackPause::Released;
        }
        let paused = reason
            .filter(|_| matches!(state, "restarting" | "off"))
            .filter(|reason| *reason != "stopped")
            .map(|reason| {
                let detail = tracker
                    .as_ref()
                    .and_then(|tracker| tracker.ended_detail.as_deref());
                let (why, advice) = track_words(reason, detail);
                let words = if state == "restarting" {
                    format!("Track is restarting after {why}.")
                } else {
                    let mut words = format!("Track ended: {why}.");
                    if let Some(advice) = advice {
                        words.push(' ');
                        words.push_str(advice);
                    }
                    words
                };
                PausedView {
                    reason: reason.into(),
                    words,
                }
            });
        TrackPause::Waiting(paused)
    }

    /// Check today's guards and the pointability of the requested Track place.
    fn track_target(
        &self,
        time: f64,
        link: &link::LinkManager,
        source: Source,
    ) -> Result<Target, String> {
        let view = self.snapshot(time);
        if !link.status().borrow().connected || !view.mount.as_ref().is_some_and(|m| m.connected) {
            return Err("no mount is connected".into());
        }
        if self.model(time).syncs.is_empty() {
            return Err("the night has no sync yet".into());
        }
        if self.sync_needed() {
            return Err(POWER_CYCLED.into());
        }
        let site = view.site.ok_or("a site is needed")?;
        if crate::goto::sun_horizontal(site.lat_deg, site.lon_deg, time).0 >= -0.83 {
            return Err("Sun is up".into());
        }
        let target = match source {
            Source::Selected => view.target.ok_or("no target is selected")?,
            Source::Here => {
                let values = self.values.lock().expect("observing session");
                let pointing = values
                    .pointing
                    .as_ref()
                    .filter(|_| values.source == PointingSource::Live)
                    .ok_or("the finder camera has no live solve yet")?;
                if time - pointing.time > pushto::LIVE_MAX_AGE_S {
                    return Err("the finder camera's last live solve is more than 5 s old".into());
                }
                Target {
                    id: "here".into(),
                    messier: None,
                    common_names: vec![],
                    code: "Place".into(),
                    kind: "Place",
                    family: crate::catalog::Family::of("Place"),
                    ra_deg: pointing.ra_deg,
                    dec_deg: pointing.dec_deg,
                    constellation: crate::constellation::containing(
                        pointing.ra_deg,
                        pointing.dec_deg,
                    )
                    .abbr
                    .into(),
                    major_arcmin: None,
                    minor_arcmin: None,
                    pa_deg: None,
                    mag: None,
                    body: None,
                    at: pointing.time,
                }
            }
            Source::Place(target) => *target,
        };
        let name = target.messier.as_ref().unwrap_or(&target.id);
        match pushto::class(&target, Some(site), view.min_alt_deg, time) {
            pushto::Class::Pointable => Ok(target.clone()),
            pushto::Class::BelowHorizon => Err(format!("{name} is below the horizon")),
            pushto::Class::TooLow => Err(format!("{name} is below the minimum altitude")),
            _ => Err(format!("{name} is not pointable: Sun guard")),
        }
    }

    /// Hold the latest live pointing with `here`, or arm Track for the selected
    /// target, starting a GoTo first above one arcminute. A here hold refuses a
    /// running GoTo and starts at once without one.
    /// Track on while a push by hand is held goes back the same way: the tracker
    /// ends, the push state clears, and the axes rest before the GoTo (FR-008).
    /// All context is taken from the session's console clock and current model.
    pub async fn start_tracking(
        self: &Arc<Self>,
        clock: Arc<dyn Clock>,
        link: Arc<link::LinkManager>,
        goto: Arc<crate::goto::GoTo>,
        here: bool,
    ) -> Result<(), String> {
        self.start_tracking_decided(clock, link, goto, here, None)
            .await
    }

    /// [`Session::start_tracking`] for a start that was decided earlier, when
    /// [`Session::track_generation`] read `decided`: if a Stop or another Track
    /// request has come since, it answers `stopped` and changes nothing
    /// (103 FR-005). With `None` it is decided now.
    pub async fn start_tracking_decided(
        self: &Arc<Self>,
        clock: Arc<dyn Clock>,
        link: Arc<link::LinkManager>,
        goto: Arc<crate::goto::GoTo>,
        here: bool,
        decided: Option<u64>,
    ) -> Result<(), String> {
        let _gate = self.track_gate.lock().await;
        if here
            && goto
                .progress()
                .is_some_and(|p| matches!(p.state, "slewing" | "solving" | "correcting"))
        {
            return Err("the mount is already moving".into());
        }
        let generation = self.track_generation();
        if decided.is_some_and(|decided| decided != generation) {
            return Err("stopped".into());
        }
        let target = self.track_target(
            clock.now(),
            &link,
            if here { Source::Here } else { Source::Selected },
        )?;
        // Track on is the no-op it is today only with no push by hand held
        // (FR-008). The effective push is read before the values lock below,
        // because reading it takes that lock itself.
        if self.effective_push() == Push::None {
            let values = self.values.lock().expect("observing session");
            if let Some(track) = &values.track {
                if track.wanted
                    && track.target.id == target.id
                    && (track.armed
                        || track
                            .tracker
                            .as_ref()
                            .is_some_and(|t| t.state().state != "off"))
                {
                    return Ok(());
                }
            }
        }
        {
            let mut values = self.values.lock().expect("observing session");
            if let Some(aim) = values.held_aim {
                let next = values.with_measured_aim(aim, clock.now(), values.live_finder_scale());
                if let Some(path) = &self.state_file {
                    write_state(path, &next).map_err(|error| error.to_string())?;
                }
                *values = next;
                values.aim_moved();
            }
        }
        let old = self.tracker();
        if let Some(tracker) = &old {
            tracker.stop("stopped").await;
            // StopAll only brakes the axes, and a GoTo refuses a moving mount:
            // read both axes until neither is moving, every 50 ms for at most
            // 2 s. A missing link or a failed read ends the wait; the GoTo
            // reports the mount. A Track change meanwhile answers as stopped.
            for _ in 0..40 {
                if self.track_replaced(generation) {
                    return Err("stopped".into());
                }
                let Some(mut client) = link.mount() else {
                    break;
                };
                let (Ok(azimuth), Ok(altitude)) = (
                    client.axis_state(Axis::Azimuth).await,
                    client.axis_state(Axis::Altitude).await,
                ) else {
                    break;
                };
                if !azimuth.moving && !altitude.moving {
                    break;
                }
                tokio::time::sleep(std::time::Duration::from_millis(50)).await;
            }
            if self.track_replaced(generation) {
                return Err("stopped".into());
            }
        }
        let running = !here
            && goto
                .progress()
                .is_some_and(|p| matches!(p.state, "slewing" | "solving" | "correcting"));
        let pointing = self.snapshot(clock.now()).pointing;
        let off_target = !here
            && pointing.is_none_or(|p| {
                crate::model::separation(p.ra_deg, p.dec_deg, target.ra_deg, target.dec_deg)
                    > 1.0 / 60.0
            });
        if !running && off_target {
            goto.start().await?;
        }
        let armed = running || off_target;
        let generation = {
            let mut values = self.values.lock().expect("observing session");
            if values.track_generation != generation {
                return Err("stopped".into());
            }
            // A changed target supersedes any older armed watcher too.
            values.track_generation = values.track_generation.wrapping_add(1);
            values.track = Some(TrackRun {
                wanted: true,
                armed,
                target,
                here,
                tracker: None,
                ended_reason: None,
                push: Push::None,
                check_armed: false,
                model_due: false,
                centred: None,
            });
            values.track_generation
        };
        if !armed {
            return self.begin_tracking(generation, clock, link, &goto).await;
        }
        let session = Arc::downgrade(self);
        tokio::spawn(async move {
            loop {
                tokio::time::sleep(std::time::Duration::from_millis(50)).await;
                let Some(session) = session.upgrade() else {
                    return;
                };
                let _gate = session.track_gate.lock().await;
                if session
                    .values
                    .lock()
                    .expect("observing session")
                    .track_generation
                    != generation
                {
                    return;
                }
                if let Some(progress) = goto.progress() {
                    if progress.state == "done" {
                        let _ = session.begin_tracking(generation, clock, link, &goto).await;
                        return;
                    }
                    if matches!(progress.state, "failed" | "halted") {
                        session.end_armed(progress.reason.unwrap_or_else(|| progress.state.into()));
                        return;
                    }
                }
            }
        });
        Ok(())
    }

    // The lifecycle gate is held by the caller, so no competing on request can
    // replace a tracker while DescribeMount or its preceding StopAll is pending.
    async fn begin_tracking(
        &self,
        generation: u64,
        clock: Arc<dyn Clock>,
        link: Arc<link::LinkManager>,
        goto: &Arc<crate::goto::GoTo>,
    ) -> Result<(), String> {
        let result: Result<(), String> = async {
            // Re-check a here run's own place after braking the old tracker:
            // guards and pointability still apply, but the solve cannot age out.
            let source = self
                .values
                .lock()
                .expect("observing session")
                .track
                .as_ref()
                .filter(|track| track.here)
                .map_or(Source::Selected, |track| {
                    Source::Place(Box::new(track.target.clone()))
                });
            self.track_target(clock.now(), &link, source)?;
            let view = self.snapshot(clock.now());
            // Track counts on from the console's turns and hands them back. The
            // GoTo holds the session, so the tracker holds it only weakly.
            let (wind, night) = goto.wind_for_track();
            let owner = Arc::downgrade(goto);
            let tracker = Arc::new(
                Tracker::new(
                    clock.clone(),
                    link,
                    self.model(clock.now()),
                    view.site.ok_or("a site is needed")?,
                    view.min_alt_deg,
                )
                .with_journal(self.journal.lock().unwrap().clone())
                .with_wind(wind)
                .on_end(move |wind| {
                    if let Some(goto) = owner.upgrade() {
                        goto.wind_from_track(wind, night);
                    }
                }),
            );
            let target = {
                let mut values = self.values.lock().expect("observing session");
                if values.track_generation != generation {
                    return Err("stopped".into());
                }
                tracker.set_dead_zone(values.dead_zone);
                let track = values.track.as_mut().unwrap();
                track.tracker = Some(tracker.clone());
                track.target.clone()
            };
            tracker
                .start_with_resets(target, self.mount_resets())
                .await?;
            // Armed until the tracker runs: it reads `off` until then, and an imaging
            // run that looks at Track in between would take that for its end.
            let mut values = self.values.lock().expect("observing session");
            if values.track_generation == generation {
                values.track.as_mut().unwrap().armed = false;
            }
            Ok(())
        }
        .await;
        if let Err(reason) = &result {
            self.end_armed(reason.clone());
        }
        result
    }

    fn end_armed(&self, reason: String) {
        if let Some(track) = &mut self.values.lock().expect("observing session").track {
            track.armed = false;
            track.wanted = false;
            track.ended_reason = Some(reason);
        }
    }

    /// Clear arming before awaiting any motor operation, so Stop wins over GoTo
    /// completion and no later session tick can restart the axes.
    pub async fn stop_tracking(&self) {
        let deadline = link::stop_deadline();
        {
            let mut values = self.values.lock().expect("observing session");
            values.track_generation = values.track_generation.wrapping_add(1);
            if let Some(track) = &mut values.track {
                track.wanted = false;
                track.armed = false;
                track.ended_reason = Some("stopped".into());
                track.push = Push::None;
                track.check_armed = false;
                track.model_due = false;
            }
        }
        if let Some(tracker) = self.tracker() {
            tracker.stop_by("stopped", deadline).await;
        }
        let _gate = self.track_gate.lock().await;
        if let Some(tracker) = self.tracker() {
            tracker.stop_by("stopped", deadline).await;
        }
    }

    /// Feed only successful live solves, at the calibrated aim point. Uploads
    /// never call this entry point. The tracker accepts every active state name.
    /// A live pointing more than the push threshold from the place the tracker
    /// holds is a push by hand: it is handed over to nobody, and once the
    /// pointings have stayed still for long enough, the tracker follows it.
    pub(crate) fn track_live_pointing(&self) {
        // Step 1: a running tracker with a target, its generation read in the
        // same lock as the tracker itself.
        let (tracker, generation) = {
            let values = self.values.lock().expect("observing session");
            (
                values.track.as_ref().and_then(|run| run.tracker.clone()),
                values.track_generation,
            )
        };
        let Some(tracker) = tracker else {
            return;
        };
        let state = tracker.state();
        if state.state == "off" {
            return;
        }
        let Some(target) = state.target else {
            return;
        };
        let (pointing, push, armed) = {
            let mut values = self.values.lock().expect("observing session");
            let (push, armed) = match &mut values.track {
                Some(run) => {
                    if state.state != "tracking" {
                        run.check_armed = false;
                    }
                    (run.push, run.check_armed)
                }
                None => return,
            };
            (values.pointing.clone(), push, armed)
        };
        let Some(pointing) = pointing else {
            return;
        };
        let now = pointing.time;
        let (target_ra, target_dec) = target.place(now);
        let hand_over = |east: f64, north: f64| tracker.pointing(east, north);
        let error = |pointing: &Pointing| {
            (
                ((pointing.ra_deg - target_ra + 180.0).rem_euclid(360.0) - 180.0)
                    * target_dec.to_radians().cos()
                    * 3600.0,
                (pointing.dec_deg - target_dec) * 3600.0,
            )
        };
        let separation = |ra_deg: f64, dec_deg: f64| {
            crate::model::separation(ra_deg, dec_deg, target_ra, target_dec)
        };
        // While Track is down a push is already followed: recovery holds the
        // newest live place instead of driving back toward the previous hold.
        if state.state == "restarting" {
            let (east, north) = error(&pointing);
            hand_over(east, north);
            if separation(pointing.ra_deg, pointing.dec_deg) > PUSH_THRESHOLD_DEG {
                self.edit_push(generation, |run| {
                    run.push = Push::Following {
                        ra_deg: pointing.ra_deg,
                        dec_deg: pointing.dec_deg,
                        at: now,
                    };
                });
            }
            return;
        }
        // Step 2: the check does not run while the tracker waits in the keyhole
        // or measures a backlash, and until a pointing within the threshold has
        // armed it. The error is handed over as today.
        if state.state != "tracking" || !state.checks_push || !armed {
            let (east, north) = error(&pointing);
            let within = separation(pointing.ra_deg, pointing.dec_deg) <= PUSH_THRESHOLD_DEG;
            if matches!(push, Push::Moving { .. }) {
                tracker.pushed(false);
            }
            hand_over(east, north);
            {
                let mut values = self.values.lock().expect("observing session");
                if values.track_generation != generation {
                    return;
                }
                if let Some(run) = &mut values.track {
                    // Only a moving state is ended here; a followed push stays
                    // while the tracker runs, even through a backlash pass.
                    if matches!(run.push, Push::Moving { .. }) {
                        run.push = Push::None;
                    }
                    if within && state.state == "tracking" {
                        run.check_armed = true;
                    }
                }
            }
            return;
        }
        // Step 4: a move within the window after a follow makes the telescope
        // moving by hand again before it can be read as a plain error.
        if let Push::Following {
            ra_deg,
            dec_deg,
            at,
        } = push
        {
            if now - at < PUSH_REOPEN_S
                && crate::model::separation(pointing.ra_deg, pointing.dec_deg, ra_deg, dec_deg)
                    > PUSH_STILL_DEG
            {
                self.mark_slip();
                self.edit_push(generation, |run| {
                    run.push = Push::Moving {
                        ra_deg: pointing.ra_deg,
                        dec_deg: pointing.dec_deg,
                        since: now,
                    }
                });
                tracker.pushed(true);
                return;
            }
        }
        // Step 5: at or under the threshold the error is handed over as today;
        // a pointing back at the place held ends the moving state.
        if separation(pointing.ra_deg, pointing.dec_deg) <= PUSH_THRESHOLD_DEG {
            if matches!(push, Push::Moving { .. }) {
                self.edit_push(generation, |run| run.push = Push::None);
                tracker.pushed(false);
            }
            let (east, north) = error(&pointing);
            hand_over(east, north);
            return;
        }
        // Over the threshold: the telescope is moving by hand.
        match push {
            // Step 6: a first push marks the model's slip and hands nothing over.
            Push::None | Push::Following { .. } => {
                self.edit_push(generation, |run| {
                    run.push = Push::Moving {
                        ra_deg: pointing.ra_deg,
                        dec_deg: pointing.dec_deg,
                        since: now,
                    }
                });
                tracker.pushed(true);
                self.mark_slip();
            }
            // Step 7: still within a minute of arc of the stretch's first
            // pointing, the push settles once the pointings have held for
            // five seconds, and the tracker follows the place it was left at.
            Push::Moving {
                ra_deg,
                dec_deg,
                since,
            } => {
                if crate::model::separation(pointing.ra_deg, pointing.dec_deg, ra_deg, dec_deg)
                    > PUSH_STILL_DEG
                {
                    self.edit_push(generation, |run| {
                        run.push = Push::Moving {
                            ra_deg: pointing.ra_deg,
                            dec_deg: pointing.dec_deg,
                            since: now,
                        }
                    });
                    tracker.pushed(true);
                } else if now - since >= PUSH_SETTLE_S
                    && tracker.follow(pointing.ra_deg, pointing.dec_deg).is_ok()
                {
                    self.edit_push(generation, |run| {
                        run.push = Push::Following {
                            ra_deg: pointing.ra_deg,
                            dec_deg: pointing.dec_deg,
                            at: now,
                        };
                        run.model_due = true;
                    });
                }
            }
        }
    }

    /// Write the run's push under the values lock, only if the Track run read
    /// before is still the run in force.
    fn edit_push(&self, generation: u64, edit: impl FnOnce(&mut TrackRun)) {
        let mut values = self.values.lock().expect("observing session");
        if values.track_generation != generation {
            return;
        }
        if let Some(run) = &mut values.track {
            edit(run);
        }
    }

    /// The push the live pointings have shown, read as none whenever the run's
    /// tracker is off, so a push never outlives the Track that held it.
    fn effective_push(&self) -> Push {
        let values = self.values.lock().expect("observing session");
        match &values.track {
            Some(run)
                if run
                    .tracker
                    .as_ref()
                    .is_some_and(|t| t.state().state != "off") =>
            {
                run.push
            }
            _ => Push::None,
        }
    }

    /// The number of the Track run in force: every accepted Track request and
    /// every Stop changes it.
    pub fn track_generation(&self) -> u64 {
        self.values
            .lock()
            .expect("observing session")
            .track_generation
    }

    /// Whether the Track run in force when this request began has since been
    /// replaced or ended, by an observer's Stop or a dropped console.
    fn track_replaced(&self, generation: u64) -> bool {
        self.track_generation() != generation
    }

    /// Mark the model's next sync as a slip, persisting as `reset_model` does.
    /// The mark is kept in memory even when the state file cannot be written.
    fn mark_slip(&self) {
        let mut values = self.values.lock().expect("observing session");
        let mut next = values.clone();
        next.model.mark_slip();
        if let Some(path) = &self.state_file {
            if let Err(error) = write_state(path, &next) {
                eprintln!("could not persist the pending slip: {error}");
            }
        }
        *values = next;
    }

    pub(crate) fn link_changes(&self) -> watch::Receiver<LinkConfig> {
        self.changes.subscribe()
    }
    pub(crate) fn set_link_status(&self, status: LinkStatus) {
        self.values.lock().expect("observing session").link_status = status;
    }

    /// Latest automatically controlled values received from the scope link, run-only.
    pub fn auto_now(&self) -> crate::link::AutoNow {
        self.values
            .lock()
            .expect("observing session")
            .link_status
            .auto_now
    }

    /// Read all session fields together, using time from the application's clock.
    pub fn snapshot(&self, time: f64) -> SessionView {
        let mut values = self.values.lock().expect("observing session");
        if values.model.expire(time) {
            if let Some(path) = &self.state_file {
                if let Err(error) = write_state(path, &values) {
                    eprintln!("could not persist expired pointing model: {error}");
                }
            }
        }
        values.view(time)
    }

    /// Read the nightly fit, applying solar-noon expiry with the supplied clock.
    pub fn model(&self, time: f64) -> Model {
        self.snapshot(time);
        self.values.lock().expect("observing session").model.clone()
    }

    /// Whether a board reset requires a sync from a newly exposed star frame.
    pub fn sync_needed(&self) -> bool {
        self.values
            .lock()
            .expect("observing session")
            .sync_needed
            .is_some()
    }

    pub(crate) fn mount_resets(&self) -> Option<u64> {
        self.values.lock().expect("observing session").mount_resets
    }

    /// The site, counts per revolution and last-seen count of the node's mount resets
    /// that a drawn sky needs (026).
    pub fn mount_sky_terms(&self) -> (Option<Site>, Option<[u32; 2]>, Option<u64>) {
        let values = self.values.lock().expect("observing session");
        (
            values.site,
            values.counts_per_revolution,
            values.mount_resets,
        )
    }

    pub(crate) fn set_mount(&self, reading: MountReading, time: f64) {
        let mut values = self.values.lock().expect("observing session");
        if let Some(resets) = reading.resets {
            if values.mount_resets.is_some_and(|last| resets > last) {
                values.sync_needed = Some(time);
            }
            values.mount_resets = Some(resets);
        }
        values.counts_per_revolution = reading.counts.filter(|_| reading.connected);
        values.mount_positions = reading
            .positions
            .filter(|_| reading.connected)
            .map(|positions| (positions, time));
        if reading.counts.is_some() {
            values.mount = Some(MountView {
                connected: reading.connected,
                moving: reading.moving,
                board: reading.board,
                firmware: reading.firmware,
                resets: values.mount_resets.unwrap_or(0),
                counted: None,
            });
        } else if let Some(mount) = &mut values.mount {
            mount.connected = false;
            mount.moving = false;
        }
    }

    /// Persist a qualified sync, starting this night's expiry at the next solar
    /// upper transit. Writes are atomic and a failed write leaves the fit intact.
    pub fn record_sync(&self, sync: ModelSync) -> Result<bool, SessionError> {
        self.record_sync_exposure(sync, None)
    }

    fn record_sync_exposure(
        &self,
        sync: ModelSync,
        exposure_start: Option<f64>,
    ) -> Result<bool, SessionError> {
        let mut values = self.values.lock().expect("observing session");
        // Recheck under the same lock that commits the sync: a reset may have
        // overtaken the pointing intake or the construction of this sync.
        if exposure_start
            .is_some_and(|start| values.model_reset_at.is_some_and(|reset| start < reset))
        {
            return Ok(false);
        }
        let Some(site) = values.site else {
            return Ok(false);
        };
        let mut next = values.clone();
        next.model.expire(sync.time);
        let time = sync.time;
        if !next.model.add_sync(sync) {
            return Ok(false);
        }
        if next.model.expires_at.is_none() {
            let mut observer = Observer {
                lat: site.lat_deg,
                lon: site.lon_deg,
                time,
            };
            let transit = |observer: &Observer| {
                let jd = sky::julian_date(observer.time.div_euclid(86_400.0) * 86_400.0);
                let sun = crate::ephemeris::Position::Daily {
                    epoch_jd: jd,
                    coordinates: [-1.0, 0.0, 1.0].map(|offset| crate::ephemeris::sun(jd + offset)),
                    delta_t_seconds: 0.0,
                };
                crate::ephemeris::on_date(sun, observer, -0.83).transit
            };
            let mut noon = transit(&observer);
            if noon <= time {
                observer.time += 86_400.0;
                noon = transit(&observer);
            }
            next.model.expires_at = Some(noon);
        }
        if let Some(path) = &self.state_file {
            write_state(path, &next).map_err(SessionError::Storage)?;
        }
        *values = next;
        Ok(true)
    }

    pub(crate) fn record_frame_sync(
        &self,
        frame: &scope_link::proto::StarFrame,
        solved: Frame,
        time: f64,
        rms: f64,
    ) -> Result<bool, SessionError> {
        // A frame taken while the telescope moves by hand is no sync: its axes
        // did not follow the pointing. FR-006, answered before anything else.
        if matches!(self.effective_push(), Push::Moving { .. }) {
            return Ok(false);
        }
        let (aim, site, counts, range) = {
            let values = self.values.lock().expect("observing session");
            let start = time - (frame.end_s - frame.start_s) / 2.0;
            if values.model_reset_at.is_some_and(|reset| start < reset) {
                return Ok(false);
            }
            (
                values.aim,
                values.site,
                values.counts_per_revolution,
                values.field.as_ref().map(|field| field.range),
            )
        };
        let (Some(site), Some(counts)) = (site, counts) else {
            return Ok(false);
        };
        // A solve of a field the database in use was not built for is no sync (053).
        if range.is_some_and(|(min, max)| !(0.95 * min..=1.05 * max).contains(&solved.fov_deg())) {
            return Ok(false);
        }
        // Tracking owns reversal direction, including fast take-up exposures.
        // A later GoTo approaches from below: observing that positive approach
        // restores its side of the gears, retained through the following stop.
        // A frame alone cannot identify an intermediate slew as a reversal.
        if let (Some(start), Some(end)) = (&frame.axis_start, &frame.axis_end) {
            let model = self.values.lock().expect("observing session").model.clone();
            for (i, delta) in [
                f64::from(end.azimuth) - f64::from(start.azimuth),
                f64::from(end.altitude) - f64::from(start.altitude),
            ]
            .into_iter()
            .enumerate()
            {
                if delta > 0.0 {
                    model.motion.moving(i, delta);
                }
            }
        }
        let observer = Observer {
            lat: site.lat_deg,
            lon: site.lon_deg,
            time,
        };
        let exposure_start = time - (frame.end_s - frame.start_s) / 2.0;
        let recorded = match ModelSync::from_frame(frame, solved, aim, observer, counts, rms) {
            Some(sync) => self.record_sync_exposure(sync, Some(exposure_start))?,
            None => false,
        };
        if recorded {
            let mut hand_over = None;
            {
                let mut values = self.values.lock().expect("observing session");
                if values.sync_needed.is_some_and(|rise| exposure_start > rise) {
                    values.sync_needed = None;
                }
                // FR-007: the follow's own sync is recorded, so the tracker
                // takes the session's model for its later plans.
                if let Some(run) = values.track.as_mut() {
                    if run.model_due {
                        run.model_due = false;
                        if let Some(tracker) = run.tracker.clone() {
                            hand_over = Some((tracker, values.model.clone()));
                        }
                    }
                }
            }
            if let Some((tracker, model)) = hand_over {
                if tracker.state().state != "off" {
                    tracker.set_model(model);
                }
            }
        }
        Ok(recorded)
    }

    /// Reset nightly or hardware terms, persisting before committing the change.
    pub fn reset_model(&self, fixed: bool, time: f64) -> Result<SessionView, SessionError> {
        let mut values = self.values.lock().expect("observing session");
        let mut next = values.clone();
        next.model.expire(time);
        if fixed {
            next.model.reset_fixed();
            next.backlash = None;
        } else {
            next.model.reset_night();
        }
        next.model_reset_at = Some(time);
        if let Some(path) = &self.state_file {
            write_state(path, &next).map_err(SessionError::Storage)?;
        }
        *values = next;
        if fixed {
            values.model.motion.restore(Backlash::default());
        }
        Ok(values.view(time))
    }

    /// Record a successful solve and return its sequence. Pointings are never persisted.
    /// The position is the solve report's J2000 centre, in degrees.
    pub fn record_pointing(&self, frame: Frame, ra_deg: f64, dec_deg: f64, time: f64) -> u64 {
        let mut values = self.values.lock().expect("observing session");
        let seq = values.pointing.as_ref().map_or(1, |p| p.seq + 1);
        let mut pointing = Pointing {
            seq,
            frame,
            ra_deg,
            dec_deg,
            time,
            alt_deg: None,
            az_deg: None,
        };
        pointing.with_site(values.site);
        values.pointing = Some(pointing);
        values.source = PointingSource::Upload;
        values.frame_id = None;
        seq
    }

    /// A centring (057) has brought the place Track holds to the imaging
    /// camera's set point: while the relation has measured no aim point, the
    /// first live pointing recorded before `until` with Track steady takes the
    /// aim point from that place, persisted as measured and in force at once.
    pub fn centred(&self, until: f64) {
        if let Some(run) = &mut self.values.lock().expect("observing session").track {
            run.centred = Some(until);
        }
    }

    /// Forget a running Track's pending centring mark (062, Forget aim point).
    pub fn forget_centred(&self) {
        if let Some(run) = &mut self.values.lock().expect("observing session").track {
            run.centred = None;
        }
    }

    /// Record a live solve at the current aim pixel, timed at mapped mid-exposure,
    /// with no exposure window of its own: the instant `time` stands for it.
    pub fn record_live_pointing(&self, frame: Frame, time: f64, frame_id: u64) -> Option<u64> {
        self.record_exposed_pointing(frame, time, (time, time), frame_id)
    }

    /// Record a live solve at the current aim pixel, timed at mapped mid-exposure,
    /// whose exposure ran over `exposure`, on the same clock as `time`. A centring's
    /// aim point (057) is taken only from a frame Track was steady through for its
    /// whole exposure, so a frame exposed while a step or a settle went on cannot set
    /// it. A measured aim point held back while Track was on is applied first, when
    /// Track is off, before this pointing is taken, so the pointing is the
    /// first at the new aim point (032, FR-036). A failed write is printed,
    /// the held aim point dropped and the aim point left as it was: the next
    /// aim reading measures it again.
    pub fn record_exposed_pointing(
        &self,
        frame: Frame,
        time: f64,
        exposure: (f64, f64),
        frame_id: u64,
    ) -> Option<u64> {
        let mut values = self.values.lock().expect("observing session");
        if values
            .model_reset_at
            .is_some_and(|reset| exposure.0 < reset)
        {
            return None;
        }
        if values.held_aim.is_some() && !track_on(&values) {
            let aim = values.held_aim.take().expect("held_aim just checked");
            let next = values.with_measured_aim(aim, time, Some(frame.arcsec_per_px()));
            let written = match &self.state_file {
                Some(path) => write_state(path, &next)
                    .map_err(|error| eprintln!("could not persist the measured aim point: {error}"))
                    .is_ok(),
                None => true,
            };
            if written {
                *values = next;
                values.aim_moved();
            }
        }
        let aim_from_relation = values.aim_from_relation;
        if let Some(run) = &mut values.track {
            if aim_from_relation {
                run.centred = None;
            }
            if let Some(until) = run.centred {
                let held = run
                    .tracker
                    .as_ref()
                    .filter(|tracker| {
                        tracker.state().state == "tracking"
                            && tracker.steady()
                            && tracker.steady_between(exposure.0, exposure.1)
                    })
                    .and_then(|tracker| tracker.target());
                if time > until || held.is_some() {
                    run.centred = None;
                }
                if time <= until {
                    if let Some((ra, dec)) = held {
                        if let Some((x, y)) = frame.project(math_core::UnitVector::from_radec(
                            ra.to_radians(),
                            dec.to_radians(),
                        )) {
                            let aim = Aim { x, y };
                            if aim.validate().is_ok() {
                                let mut next = values.clone();
                                if next.setup.kind.is_some() && !next.aim_measured {
                                    next.setup.times.aim = Some(time);
                                }
                                if next.setup.kind.is_some() {
                                    next.setup.aim_finder_arcsec_per_px =
                                        Some(frame.arcsec_per_px());
                                }
                                next.aim = Some(aim);
                                next.aim_measured = true;
                                next.aim_changed_at = Some(time);
                                next.held_aim = None;
                                next.setup.set_aside_aim = None;
                                let written = match &self.state_file {
                                    Some(path) => write_state(path, &next)
                                        .map_err(|error| {
                                            eprintln!(
                                                "could not persist the centred aim point: {error}"
                                            )
                                        })
                                        .is_ok(),
                                    None => true,
                                };
                                if written {
                                    *values = next;
                                    values.aim_moved();
                                }
                            }
                        }
                    }
                }
            }
        }
        let direction = match values.aim {
            Some(aim) => frame.unproject((aim.x, aim.y))?,
            None => frame.center,
        };
        let (ra, dec) = direction.to_radec();
        let seq = values.pointing.as_ref().map_or(1, |p| p.seq + 1);
        let mut pointing = Pointing {
            seq,
            frame,
            ra_deg: ra.to_degrees(),
            dec_deg: dec.to_degrees(),
            time,
            alt_deg: None,
            az_deg: None,
        };
        pointing.with_site(values.site);
        values.pointing = Some(pointing);
        values.source = PointingSource::Live;
        values.frame_id = Some(frame_id);
        if let Some(field) = &mut values.field {
            field.fov_deg = Some(frame.fov_deg());
            field.unsolved_since = None;
        }
        Some(seq)
    }

    /// Note receipt, including frames dropped while solving.
    pub(crate) fn receive_live_frame(&self, stars: usize, time: f64, range: &Range) {
        let mut values = self.values.lock().expect("observing session");
        // Use the live pointing itself, never the model's counted pointing. This
        // is the same five-second age rule as push-to, at receipt rather than read.
        let fresh = values.source == PointingSource::Live
            && values
                .pointing
                .as_ref()
                .is_some_and(|pointing| time - pointing.time <= pushto::LIVE_MAX_AGE_S);
        if fresh {
            let since = *values.solving_since.get_or_insert(time);
            values.solving_last = Some(time);
            values.failing_since = None;
            if values.setup.kind.is_some()
                && time >= since + 30.0
                && values.solving_retry.is_none_or(|retry| time >= retry)
            {
                let night = setup::tonight(values.site, time);
                let after = values
                    .setup
                    .again_at
                    .filter(|at| *at >= night)
                    .unwrap_or(night);
                let moving =
                    values.site.is_none() && values.setup.again_at.is_none_or(|at| at < night);
                if let Some(at) = setup::solving_evidence(
                    (since, time),
                    after,
                    moving,
                    values.setup.times.solving,
                ) {
                    // This guard serializes every state-file writer. Persist the
                    // clone before committing evidence; never take a second lock.
                    let mut next = values.clone();
                    next.setup.times.solving = Some(at);
                    match self
                        .state_file
                        .as_ref()
                        .map_or(Ok(()), |path| write_state(path, &next))
                    {
                        Ok(()) => values.setup.times.solving = Some(at),
                        Err(error) => {
                            eprintln!("could not persist setup's live evidence: {error}");
                            values.solving_retry = Some(time + 60.0);
                        }
                    }
                }
            }
        } else {
            values.failing_since.get_or_insert(time);
            values.solving_since = None;
            values.solving_last = None;
        }
        let field = values.field.get_or_insert_with(|| {
            let mut field = LiveField {
                fov_deg: None,
                range: (0.0, 0.0),
                unsolved_since: None,
                database: None,
                databases: match range {
                    Range::Fixed(_) => Vec::new(),
                    Range::Databases(databases) => databases.views(),
                },
            };
            field.update(range);
            field
        });
        if stars >= 10 {
            field.unsolved_since.get_or_insert(time);
        }
    }

    /// First and last receipts of the uninterrupted fresh live-pointing run,
    /// beside the first receipt with none fresh (062 FR-014, FR-025).
    /// These instants are never persisted.
    pub fn live_runs(&self) -> (Option<(f64, f64)>, Option<f64>) {
        let values = self.values.lock().expect("observing session");
        (
            values.solving_since.zip(values.solving_last),
            values.failing_since,
        )
    }

    /// Refresh the database in use after the frame's tries, before its report snapshot.
    pub(crate) fn use_database(&self, range: &Range) {
        let mut values = self.values.lock().expect("observing session");
        if let Some(field) = &mut values.field {
            field.update(range);
        }
    }

    /// Persist the aim for subsequent solves, or reset it. A changed aim point
    /// disarms the push check until a pointing within the threshold is handed
    /// over again. A tap or a reset clears both measured marks and drops a held
    /// aim point (032 FR-022, FR-036).
    pub fn set_aim(&self, aim: Option<Aim>, time: f64) -> Result<SessionView, SessionError> {
        if let Some(aim) = aim {
            aim.validate()?;
        }
        let mut values = self.values.lock().expect("observing session");
        let mut next = values.clone();
        next.aim = aim;
        if next.setup.kind.is_some() {
            next.setup.times.aim = aim.map(|_| time);
            next.setup.aim_finder_arcsec_per_px = aim.and_then(|_| next.live_finder_scale());
        }
        next.aim_measured = false;
        next.aim_from_relation = false;
        next.aim_changed_at = Some(time);
        next.held_aim = None;
        next.setup.set_aside_aim = None;
        if let Some(path) = &self.state_file {
            write_state(path, &next).map_err(SessionError::Storage)?;
        }
        *values = next;
        if let Some(run) = &mut values.track {
            run.check_armed = false;
        }
        values.aim_moved();
        Ok(values.view(time))
    }

    /// Take the aim point out of use on Redo, keeping its own time and both
    /// measured marks for Keep (075 FR-013). Drop any pending centring or held
    /// aim point, as Forget aim point does. Repeated Redo preserves the stash.
    pub fn set_aside_aim(&self, time: f64) -> Result<SessionView, SessionError> {
        let mut values = self.values.lock().expect("observing session");
        let mut next = values.clone();
        if let Some(aim) = next.aim {
            next.setup.set_aside_aim = Some(setup::SetAside {
                x: aim.x,
                y: aim.y,
                aim_measured: next.aim_measured,
                aim_from_relation: next.aim_from_relation,
                at: next.setup.times.aim,
                aim_finder_arcsec_per_px: next.setup.aim_finder_arcsec_per_px,
            });
        }
        next.aim = None;
        next.aim_measured = false;
        next.aim_from_relation = false;
        next.aim_changed_at = Some(time);
        next.held_aim = None;
        next.setup.times.aim = None;
        next.setup.aim_finder_arcsec_per_px = None;
        if let Some(run) = &mut next.track {
            run.centred = None;
            run.check_armed = false;
        }
        if let Some(path) = &self.state_file {
            write_state(path, &next).map_err(SessionError::Storage)?;
        }
        *values = next;
        values.aim_moved();
        Ok(values.view(time))
    }

    /// Restore the aim point Redo set aside, with its own time and measured
    /// marks (075 FR-014). A new aim or Forget aim point discards the stash.
    pub fn restore_aim(&self, time: f64) -> Result<SessionView, SessionError> {
        let mut values = self.values.lock().expect("observing session");
        let Some(kept) = values.setup.set_aside_aim else {
            return Ok(values.view(time));
        };
        let mut next = values.clone();
        next.aim = Some(Aim {
            x: kept.x,
            y: kept.y,
        });
        next.aim_measured = kept.aim_measured;
        next.aim_from_relation = kept.aim_from_relation;
        next.aim_changed_at = Some(time);
        next.held_aim = None;
        next.setup.times.aim = kept.at;
        next.setup.aim_finder_arcsec_per_px = kept.aim_finder_arcsec_per_px;
        next.setup.set_aside_aim = None;
        if let Some(run) = &mut next.track {
            run.check_armed = false;
        }
        if let Some(path) = &self.state_file {
            write_state(path, &next).map_err(SessionError::Storage)?;
        }
        *values = next;
        values.aim_moved();
        Ok(values.view(time))
    }

    /// Persist a measured aim point (032, FR-022, FR-036). Like `set_aim`, and
    /// the read then carries `source: "measured"` until the next `set_aim`.
    /// With Track on, apply it within 5′ of the aim in force through the latest
    /// live frame; otherwise hold it until a live solve with Track off or a
    /// Track-on request that starts a tracker. No aim change touches a push.
    pub fn set_measured_aim(&self, aim: Aim, time: f64) -> Result<SessionView, SessionError> {
        self.set_measured_aim_at_scale(aim, time, None)
    }

    /// An immediately applied single reading carries its paired finder solve's
    /// scale (075 FR-023). Refinements and later applications use the live frame.
    pub(crate) fn set_measured_aim_at_scale(
        &self,
        aim: Aim,
        time: f64,
        finder_scale: Option<f64>,
    ) -> Result<SessionView, SessionError> {
        aim.validate()?;
        let mut values = self.values.lock().expect("observing session");
        let nearby = (values.source == PointingSource::Live)
            .then_some(values.pointing.as_ref())
            .flatten()
            .and_then(|pointing| {
                let frame = &pointing.frame;
                let old = match values.aim {
                    Some(old) => frame.unproject((old.x, old.y))?,
                    None => frame.center,
                };
                let new = frame.unproject((aim.x, aim.y))?;
                Some(math_core::angular_distance(old, new).to_degrees() <= PUSH_THRESHOLD_DEG)
            })
            .unwrap_or(false);
        if track_on(&values) && !nearby {
            values.held_aim = Some(aim);
            return Ok(values.view(time));
        }
        let next = values.with_measured_aim(
            aim,
            time,
            finder_scale.or_else(|| values.live_finder_scale()),
        );
        if let Some(path) = &self.state_file {
            write_state(path, &next).map_err(SessionError::Storage)?;
        }
        *values = next;
        values.aim_moved();
        Ok(values.view(time))
    }

    /// The measured aim point held back while Track is on, if any (032,
    /// FR-036). Never persisted: a restart forgets it.
    pub fn held_aim(&self) -> Option<Aim> {
        self.values.lock().expect("observing session").held_aim
    }

    /// Console time when the aim point in force last changed; never persisted.
    pub fn aim_changed_at(&self) -> Option<f64> {
        self.values
            .lock()
            .expect("observing session")
            .aim_changed_at
    }

    /// Send the scope node these values as fixed, in place of the session's automatic
    /// ones, through the link's settings, a reconnection included.
    pub fn hold_camera(&self, held: Held) {
        let mut values = self.values.lock().expect("observing session");
        values.held = Some(held);
        self.changes.send_replace(values.link_config());
    }

    /// Send the session's own camera settings again.
    pub fn release_camera(&self) {
        let mut values = self.values.lock().expect("observing session");
        values.held = None;
        self.changes.send_replace(values.link_config());
    }

    /// The focus aid's run-only hold, absent when no automatic value is held.
    pub fn held_camera(&self) -> Option<Held> {
        self.values.lock().expect("observing session").held
    }

    /// The run's centring idle limit (093 FR-008): how many solves in a row its centring
    /// waits without getting nearer, from 2 to 12, 4 unless set.
    pub fn centre_idle(&self) -> u32 {
        self.values.lock().expect("observing session").centre_idle
    }

    /// Validate the entire edit and persist it before changing any field.
    /// A new minimum altitude also reaches a running tracker, so raising it above
    /// the target ends tracking as `too_low` on the tracker's next check (FR-007).
    pub fn edit(&self, edit: SessionEdit, time: f64) -> Result<SessionView, SessionError> {
        let min_alt_deg = edit.min_alt_deg;
        let dead_zone = edit.dead_zone;
        let sets_site = matches!(edit.site, Some(Some(_)));
        let mut values = self.values.lock().expect("observing session");
        let mut next = values.edited(edit)?;
        if sets_site && next.setup.kind.is_some() {
            next.setup.times.site = Some(time);
        }
        if let Some(path) = &self.state_file {
            write_state(path, &next).map_err(SessionError::Storage)?;
        }
        let previous = values.link_config();
        *values = next;
        let config = values.link_config();
        if config != previous {
            self.changes.send_replace(config);
        }
        if let (Some(min), Some(tracker)) = (
            min_alt_deg,
            values.track.as_ref().and_then(|t| t.tracker.as_ref()),
        ) {
            tracker.set_min_alt_deg(min);
        }
        if let (Some(multiple), Some(tracker)) = (
            dead_zone,
            values.track.as_ref().and_then(|t| t.tracker.as_ref()),
        ) {
            tracker.set_dead_zone(multiple);
        }
        Ok(values.view(time))
    }

    /// Read the observing session's setup evidence without holding its lock.
    pub fn setup_record(&self) -> setup::Record {
        self.values.lock().expect("observing session").setup.clone()
    }

    /// Change the setup record and persist it before committing, as `edit` does.
    pub fn update_setup<T>(
        &self,
        change: impl FnOnce(&mut setup::Record) -> T,
    ) -> Result<T, SessionError> {
        let mut values = self.values.lock().expect("observing session");
        let mut next = values.clone();
        let result = change(&mut next.setup);
        if let Some(path) = &self.state_file {
            write_state(path, &next).map_err(SessionError::Storage)?;
        }
        *values = next;
        Ok(result)
    }

    /// Load a durable observing session, creating its state file and parent folder.
    ///
    /// An unreadable or invalid file is reported on stderr and renamed with a `.bad`
    /// suffix before a fresh session is written. Site, minimum altitude, canonical
    /// target id, pairing and camera settings are durable; clock and pointing are not.
    pub fn with_state_file(path: impl Into<PathBuf>) -> io::Result<Self> {
        let path = path.into();
        let values = match read_state(&path) {
            Ok(values) => values,
            Err(error) if error.kind() == io::ErrorKind::NotFound => {
                let values = Values::default();
                write_state(&path, &values)?;
                values
            }
            Err(error) => {
                eprintln!(
                    "could not read session state file {}: {error}; keeping it as .bad",
                    path.display()
                );
                fs::rename(&path, path.with_added_extension("bad"))?;
                let values = Values::default();
                write_state(&path, &values)?;
                values
            }
        };
        Ok(Self::from_values(values, Some(path)))
    }
}

impl Values {
    fn link_config(&self) -> LinkConfig {
        let mut settings = self.camera_settings.clone().unwrap_or_default();
        if let Some(held) = self.held {
            if let Some(value) = held
                .exposure_ms
                .filter(|_| settings.exposure_ms.number().is_none())
            {
                settings.exposure_ms = CameraValue::Fixed(value);
            }
            if let Some(value) = held.gain.filter(|_| settings.gain.number().is_none()) {
                settings.gain = CameraValue::Fixed(value);
            }
        }
        LinkConfig {
            node: self.node.clone(),
            settings,
        }
    }
    fn edited(&self, edit: SessionEdit) -> Result<Self, SessionError> {
        if let Some(Some(camera)) = edit.imaging_camera {
            camera.validate()?;
        }
        if let Some(Some(site)) = edit.site {
            check_range("site.lat_deg", site.lat_deg, -90.0, 90.0)?;
            check_range("site.lon_deg", site.lon_deg, -180.0, 180.0)?;
        }
        if let Some(min) = edit.min_alt_deg {
            check_range("min_alt_deg", min, 0.0, 80.0)?;
        }
        if let Some(multiple) = edit.dead_zone {
            if !(1.0..=10.0).contains(&multiple) {
                return Err(SessionError::Invalid(
                    "dead_zone must be a number from 1 to 10".into(),
                ));
            }
        }
        if let Some(limit) = edit.centre_idle {
            if !(limit.is_finite() && limit.fract() == 0.0 && (2.0..=12.0).contains(&limit)) {
                return Err(SessionError::Invalid(
                    "centre_idle must be a whole number from 2 to 12".into(),
                ));
            }
        }
        if let Some(Some(rotation)) = edit.chart_rotation_deg {
            if !rotation.is_finite() {
                return Err(SessionError::Invalid(
                    "chart_rotation_deg must be a finite number of degrees".into(),
                ));
            }
        }
        let target = edit
            .target
            .map(|id| {
                id.map(|id| targets::lookup(&id).ok_or(SessionError::UnknownTarget(id)))
                    .transpose()
            })
            .transpose()?;
        let mut next = self.clone();
        if let Some(camera) = edit.imaging_camera {
            next.imaging_camera = camera;
        }
        if let Some(site) = edit.site {
            next.site = site;
            if let Some(pointing) = &mut next.pointing {
                pointing.with_site(site);
            }
        }
        if let Some(min) = edit.min_alt_deg {
            next.min_alt_deg = min;
        }
        if let Some(multiple) = edit.dead_zone {
            next.dead_zone = multiple;
        }
        if let Some(limit) = edit.centre_idle {
            next.centre_idle = limit as u32;
        }
        if let Some(target) = target {
            next.target = target;
        }
        if let Some(rotation) = edit.chart_rotation_deg {
            // `rem_euclid` rounds a tiny negative angle up to 360 and keeps -0: both are 0.
            next.chart_rotation_deg = rotation.map(|deg| {
                let deg = deg.rem_euclid(360.0);
                if deg == 0.0 || deg >= 360.0 {
                    0.0
                } else {
                    deg
                }
            });
        }
        if let Some(node) = edit.node {
            next.node = match node {
                None => None,
                Some(edit) => {
                    let mut node = self.node.clone().unwrap_or_default();
                    if let Some(address) = edit.address {
                        validate_address(&address)?;
                        node.address = Some(address);
                    }
                    if let Some(token) = edit.token {
                        if token.is_empty() || scope_link::BearerToken::new(&token).is_err() {
                            return Err(SessionError::Invalid(
                                "node.token must be a non-empty bearer token".into(),
                            ));
                        }
                        node.token = Some(token);
                    }
                    (node.address.is_some() || node.token.is_some()).then_some(node)
                }
            };
            if next.node != self.node {
                next.link_status = LinkStatus::default();
            }
        }
        if let Some(edit) = edit.camera_settings {
            let is_set = edit.exposure_ms.is_some() || edit.gain.is_some() || edit.sigma.is_some();
            let mut settings = self.camera_settings.clone().unwrap_or_default();
            for (field, value) in [("exposure_ms", edit.exposure_ms), ("gain", edit.gain)] {
                if let Some(value) = value {
                    if let Some(number) = value.number() {
                        if !number.is_finite() || number <= 0.0 {
                            return Err(SessionError::Invalid(format!(
                                "camera_settings.{field} must be auto or a positive finite number"
                            )));
                        }
                        if self.link_status.connected {
                            if let Some(camera) = &self.link_status.camera {
                                let (min, max) = if field == "exposure_ms" {
                                    (camera.exposure_min_ms, camera.exposure_max_ms)
                                } else {
                                    (camera.gain_min, camera.gain_max)
                                };
                                if !(min..=max).contains(&number) {
                                    return Err(SessionError::Invalid(format!(
                                        "{field} is outside the camera's range {min}–{max}"
                                    )));
                                }
                            }
                        }
                    }
                    if field == "exposure_ms" {
                        settings.exposure_ms = value;
                    } else {
                        settings.gain = value;
                    }
                }
            }
            if let Some(sigma) = edit.sigma {
                if !(1.0..=50.0).contains(&sigma) {
                    return Err(SessionError::Invalid(
                        "camera_settings.sigma must be within 1–50".into(),
                    ));
                }
                settings.sigma = sigma;
            }
            if is_set {
                next.camera_settings = Some(settings);
            }
        }
        Ok(next)
    }
}

fn validate_address(address: &str) -> Result<(), SessionError> {
    let invalid = || {
        SessionError::Invalid(
            "node.address must be a host and port (1–65535), without whitespace or a scheme".into(),
        )
    };
    if address.chars().any(char::is_whitespace) || address.contains('@') {
        return Err(invalid());
    }
    let authority: axum::http::uri::Authority = address.parse().map_err(|_| invalid())?;
    let host = authority.host();
    let valid_host = if host.starts_with('[') {
        host.trim_start_matches('[')
            .trim_end_matches(']')
            .parse::<std::net::Ipv6Addr>()
            .is_ok()
    } else {
        !host.is_empty()
            && host.split('.').all(|label| {
                !label.is_empty()
                    && label.len() <= 63
                    && label
                        .bytes()
                        .all(|b| b.is_ascii_alphanumeric() || b == b'-')
                    && !label.starts_with('-')
                    && !label.ends_with('-')
            })
    };
    if !valid_host || authority.port_u16().is_none_or(|port| port == 0) {
        return Err(invalid());
    }
    Ok(())
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct StoredSession {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    setup: Option<setup::Record>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    imaging_camera: Option<ImagingCamera>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    backlash: Option<Backlash>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    model: Option<Model>,
    site: Option<Site>,
    min_alt_deg: f64,
    target: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    node: Option<NodeSettings>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    camera_settings: Option<CameraSettings>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    aim: Option<Aim>,
    /// Written only while true: the aim point was measured from the imaging
    /// camera (032, FR-022).
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    aim_measured: bool,
    /// Written only while the relation's measured aim point is in force.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    aim_from_relation: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    chart_rotation_deg: Option<f64>,
}

fn read_state(path: &Path) -> io::Result<Values> {
    let bytes = fs::read(path)?;
    let stored: StoredSession = serde_json::from_slice(&bytes)
        .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "invalid session state JSON"))?;
    if stored.backlash.is_some_and(|b| {
        [b.alt_deg, b.az_deg]
            .into_iter()
            .flatten()
            .any(|v| !v.is_finite() || v < 0.0)
    }) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "invalid mount backlash",
        ));
    }
    let aim = stored.aim;
    let aim_measured = stored.aim_measured;
    if let Some(aim) = aim {
        aim.validate()
            .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))?;
    }
    Values::default()
        .edited(SessionEdit {
            imaging_camera: Some(stored.imaging_camera),
            site: Some(stored.site),
            min_alt_deg: Some(stored.min_alt_deg),
            dead_zone: None,
            centre_idle: None,
            target: Some(stored.target),
            chart_rotation_deg: Some(stored.chart_rotation_deg),
            node: stored.node.map(|node| {
                Some(NodeEdit {
                    address: node.address,
                    token: node.token,
                })
            }),
            camera_settings: stored.camera_settings.map(|settings| CameraSettingsEdit {
                exposure_ms: Some(settings.exposure_ms),
                gain: Some(settings.gain),
                sigma: Some(settings.sigma),
            }),
        })
        .map(|mut values| {
            values.aim = aim;
            // The mark is read as true only with an aim point (FR-022).
            values.aim_measured = aim_measured && values.aim.is_some();
            values.aim_from_relation = stored.aim_from_relation && values.aim.is_some();
            values.backlash = stored.backlash.and_then(Backlash::present);
            values.model = stored.model.unwrap_or_default();
            values.setup = stored.setup.unwrap_or_default();
            values
        })
        .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))
}

fn write_state(path: &Path, values: &Values) -> io::Result<()> {
    if let Some(parent) = path
        .parent()
        .filter(|parent| !parent.as_os_str().is_empty())
    {
        fs::create_dir_all(parent)?;
    }
    let temporary = path.with_added_extension("tmp");
    // Remove an interrupted temporary write before creating a new owner-only file.
    match fs::remove_file(&temporary) {
        Ok(()) => {}
        Err(error) if error.kind() == io::ErrorKind::NotFound => {}
        Err(error) => return Err(error),
    }
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let file = options.open(&temporary)?;
    serde_json::to_writer(
        &file,
        &StoredSession {
            setup: values.setup.kind.map(|_| values.setup.clone()),
            imaging_camera: values.imaging_camera,
            backlash: values.backlash,
            model: (values.model.view().is_some()).then(|| values.model.clone()),
            site: values.site,
            min_alt_deg: values.min_alt_deg,
            target: values.target.as_ref().map(|target| target.id.clone()),
            node: values.node.clone(),
            camera_settings: values.camera_settings.clone(),
            aim: values.aim,
            aim_measured: values.aim_measured,
            aim_from_relation: values.aim_from_relation,
            chart_rotation_deg: values.chart_rotation_deg,
        },
    )
    .map_err(io::Error::other)?;
    file.sync_all()?;
    fs::rename(temporary, path)
}

fn check_range(field: &str, value: f64, min: f64, max: f64) -> Result<(), SessionError> {
    if (min..=max).contains(&value) {
        Ok(())
    } else {
        Err(SessionError::Invalid(format!(
            "{field} must be within {min}–{max} degrees"
        )))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Oracle: a failed durable write must leave the previously observed session intact.
    #[test]
    fn failed_state_write_does_not_commit_the_edit() {
        let folder = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../target")
            .join(format!("session-write-failure-{}", std::process::id()));
        std::fs::create_dir_all(&folder).unwrap();
        let path = folder.join("session.json");
        let session = Session::with_state_file(&path).unwrap();
        // A directory at the required temporary filename makes writing fail even as root.
        std::fs::create_dir(path.with_added_extension("tmp")).unwrap();
        let edit = SessionEdit {
            min_alt_deg: Some(30.0),
            ..SessionEdit::default()
        };
        assert!(matches!(
            session.edit(edit, 0.0),
            Err(SessionError::Storage(_))
        ));
        assert_eq!(session.snapshot(0.0).min_alt_deg, 15.0);
        let restored = Session::with_state_file(&path).unwrap();
        assert_eq!(restored.snapshot(0.0).min_alt_deg, 15.0);
        std::fs::remove_dir_all(folder).unwrap();
    }
}
