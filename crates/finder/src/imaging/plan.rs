//! One imaging plan over the parts the console hands it, using one rule to choose
//! each run and ending with Track off, the telescope rested and the cooler off.

#![deny(missing_docs)]

pub mod console;
pub mod grid;
pub mod mosaic;
pub mod rule;
pub mod script;
pub mod store;

pub use super::run::{By, RunRequest, StepFuture};
pub use grid::FrameUp;
pub use rule::Share;

use std::{
    collections::BTreeMap,
    future::Future,
    path::Path,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    task::Poll,
    time::Duration,
};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tokio::{task::JoinHandle, time};

use super::Refusal;
use crate::{session::Clock, targets};

/// How often the plan reads its run and asks the rule.
pub const POLL: Duration = Duration::from_secs(1);
/// How often the camera's settings are tried again, once they have to be put back.
const PUT_BACK_RETRY_S: f64 = 5.0;
/// How often a refused start is tried again, and for how long from the first refusal.
const REFUSED_RETRY_S: f64 = 60.0;
const REFUSED_TOTAL_S: f64 = 300.0;
/// How long after a list's end a cooler that is still on is asked again to go off.
const COOLER_RETRY_S: f64 = 60.0;
const RUNNING_MESSAGE: &str = "Imaging plan running.";
const STOP_MESSAGE: &str =
    "Stop: the imaging plan ended and moved nothing. Cap the tube before sunrise.";
const DONE_MESSAGE: &str =
    "Every target has had its share, or none can run again tonight: the imaging plan ended.";
const NIGHT_END_MESSAGE: &str = "Astronomical dawn: the imaging plan ended.";
const PLAN_STOPPED_MESSAGE: &str = "The imaging plan was stopped.";
const PUSHED_MESSAGE: &str = "The plan ended because the telescope was pushed by hand.";
const RESTARTED_MESSAGE: &str = "The console restarted while the imaging plan ran; it carries on.";
const COOLER_OFF_MESSAGE: &str = "The cooler is off now.";
const INTERRUPTED_MESSAGE: &str = "The console restarted after the imaging plan's night; the plan was not resumed and nothing moved. Cap the tube.";
const FOCUS_ANSWER_S: f64 = 300.0;
const TRACK_WAIT_S: f64 = 600.0;
const PAUSE_STEP_S: f64 = 900.0;
const PAUSE_RETRIES: u32 = 6;
const PAUSE_TOTAL_S: f64 = 5_400.0;
/// How long after a start only to measure ended without an angle the next one
/// may begin (101 FR-013).
const LOOK_AGAIN_S: f64 = 900.0;
/// How far ahead a mosaic's window is looked for: one that begins within 24 hours,
/// and the whole of it.
const WINDOW_AHEAD_S: f64 = 129_600.0;
/// Two starts whose nights end no further apart than this are of the same night.
const SAME_NIGHT_S: f64 = 43_200.0;
const ALL_DONE: &str = "every target has had its share: plan the list again";
const ALL_HAD: &str =
    "every target has had its time for this night: carry the list on another night";
const PAUSED_MESSAGE: &str = "Two runs in a row saved no stack: Track is off, and the plan tries again every 15 minutes for up to 90 minutes.";
const FAILING_MESSAGE: &str = "No run saved a stack for 90 minutes: the imaging plan ended.";
/// How far the angle may come out from a grid's before the grid is laid anew
/// during a run, and how often that may happen without a stacked photo.
const APART_DEG: f64 = 2.0;
const RELAID_TIMES: u32 = 3;
/// How far the frame may turn, and how long it may last, in the time taken for a
/// mosaic that is asked about without its end (101 FR-023).
const ASKED_TURN_DEG: f64 = 20.0;
const ASKED_S: f64 = 43_200.0;
/// The latest console time a question may name, some 3,000 years on: far beyond
/// it a minute no longer adds to the time, and the sky could not be read.
const LAST_TIME_S: f64 = 1e11;
const TIMES: &str = "from and until take console Unix seconds, until after from";

/// One validated imaging target, named as an imaging run names it.
#[derive(Clone, Debug, PartialEq)]
pub struct PlanItem {
    /// Catalog id, planet's name or sky position, kept as typed for lookup and calls.
    pub target: String,
    /// Messier id when present, otherwise the catalog id or a position's canonical text.
    pub name: String,
    /// Its requested share of the night.
    pub share: Share,
    /// Whether its runs keep their subs after saving the stack.
    pub keep_subs: bool,
    /// The mosaic's panel this target is, for one that is.
    pub panel: Option<mosaic::Panel>,
}

/// Validate the body's keys, then each item's keys, target and share, in order.
/// An empty list is accepted as a request to clear the imaging plan. An item
/// with a `mosaic` answers one target for each panel it keeps; one that gives
/// neither a step nor a grid is refused, as `Plan::validate` alone knows the
/// frame's size.
pub fn validate(body: &Value) -> Result<Vec<PlanItem>, String> {
    validate_with(body, &|| None)
}

fn validate_with(
    body: &Value,
    frame: &dyn Fn() -> Option<[f64; 2]>,
) -> Result<Vec<PlanItem>, String> {
    const ITEMS: &str = "items must be a list of at most 20 targets";
    const PANELS: &str = "items must be a list of at most 20 targets, a mosaic's panels counted";
    const TARGET: &str = "target must be a catalog id, a planet's name or a sky position";
    const SHARE: &str = "each item takes one of duration_s, until_set or subs";
    const DURATION: &str = "duration_s must be from 300 to 43200";
    const SUBS: &str = "subs must be from 1 to 100000";

    let body = body.as_object().ok_or(ITEMS)?;
    for key in body.keys() {
        if key != "items" {
            return Err(format!("unknown key {key}"));
        }
    }
    let items = body.get("items").and_then(Value::as_array).ok_or(ITEMS)?;
    // The limit counts a mosaic's panels, and says so for a list that has one.
    let too_many = if items.iter().any(|item| item.get("mosaic").is_some()) {
        PANELS
    } else {
        ITEMS
    };
    if items.len() > 20 {
        return Err(too_many.into());
    }
    let mut list = Vec::new();
    let mut mosaics = 0;
    for item in items {
        let item = item.as_object().ok_or("each item must be an object")?;
        for key in item.keys() {
            if !matches!(
                key.as_str(),
                "target" | "duration_s" | "until_set" | "subs" | "keep_subs" | "mosaic"
            ) {
                return Err(format!("unknown key {key}"));
            }
        }
        let typed = item.get("target").and_then(Value::as_str).ok_or(TARGET)?;
        let target = targets::lookup(typed).ok_or_else(|| format!("unknown target {typed:?}"))?;
        let shares = ["duration_s", "until_set", "subs"];
        if shares.iter().filter(|key| item.contains_key(**key)).count() != 1 {
            return Err(SHARE.into());
        }
        let share = if let Some(duration) = item.get("duration_s") {
            Share::Time(
                duration
                    .as_f64()
                    .filter(|seconds| (300.0..=43_200.0).contains(seconds))
                    .ok_or(DURATION)?,
            )
        } else if let Some(until_set) = item.get("until_set") {
            if until_set.as_bool() != Some(true) {
                return Err("until_set must be true".into());
            }
            Share::UntilSet
        } else {
            Share::Subs(
                item["subs"]
                    .as_u64()
                    .filter(|subs| (1..=100_000).contains(subs))
                    .ok_or(SUBS)? as u32,
            )
        };
        let keep_subs = match item.get("keep_subs") {
            Some(value) => value.as_bool().ok_or("keep_subs must be a boolean")?,
            None => true,
        };
        if let Some(mosaic) = item.get("mosaic") {
            let of = Arc::new(mosaic::Mosaic::read(
                mosaic, typed, share, keep_subs, frame,
            )?);
            for (number, target, share) in of.panels() {
                list.push(PlanItem {
                    name: target.clone(),
                    target,
                    share,
                    keep_subs,
                    panel: Some(mosaic::Panel {
                        of: of.clone(),
                        index: mosaics,
                        number,
                    }),
                });
            }
            mosaics += 1;
        } else {
            list.push(PlanItem {
                target: typed.to_string(),
                name: target.messier.clone().unwrap_or_else(|| target.id.clone()),
                share,
                keep_subs,
                panel: None,
            });
        }
        if list.len() > 20 {
            return Err(too_many.into());
        }
    }
    Ok(list)
}

/// The console's parts. Tests supply the same contract through `script`.
pub trait PlanSteps: Send + Sync {
    /// The night the imaging plan works within at console time `now`, or the words that refuse it.
    fn night(&self, now: f64) -> Result<rule::Night, String>;
    /// A target's spans at the lowest altitude, within the given console times.
    fn spans(&self, target: &str, from: f64, to: f64) -> Vec<(f64, f64)>;
    /// The minimum altitude plus GoTo's reach margin.
    fn lowest_alt_deg(&self) -> f64;
    /// Why another run or move prevents a start, or the imaging camera's holder.
    fn busy(&self) -> Option<String>;
    /// Make the target the session's target, then start its run and answer its id.
    fn start(&self, target: &str, request: RunRequest) -> StepFuture<'_, Result<String, String>>;
    /// The imaging run's progress, or `None` when the parts have no run to report.
    fn run(&self) -> Option<RunReport>;
    /// Save the run's stack and leave Track as it is.
    fn stop_run(&self) -> StepFuture<'_, ()>;
    /// Answer the current run's focus pause with go anyway, or refuse in words.
    fn go_anyway(&self) -> Result<(), String>;
    /// Whether Track is on.
    fn track_on(&self) -> bool;
    /// Stop the mount without telling the plan that the observer pressed Stop.
    fn track_off(&self) -> StepFuture<'_, ()>;
    /// Read just before the rest, and pass it to `rest`.
    fn stop_count(&self) -> u64;
    /// Refuse without moving if a console Stop has come since `since` was read.
    fn rest(&self, since: u64, alt_deg: f64, az_deg: f64) -> StepFuture<'_, Result<(), String>>;
    /// Toward the visible pole: 0 north of the equator, 180 south of it.
    fn rest_az_deg(&self) -> f64;
    /// Ok at once when there is no cooler or it is already off. A cooler that was on
    /// when the camera was last seen, or else by `known`, what `camera_settings` gave
    /// last, still is while the camera is away, and that is refused in words.
    fn cooler_off(&self, known: Option<Value>) -> StepFuture<'_, Result<(), String>>;
    /// `cooler_off` for a plan that is over: true once it is off, and false where it is
    /// somebody else's by now, who has switched it since `cooler_off` was refused or
    /// has something hold the camera. Nothing can take the camera meanwhile.
    fn cooler_off_later(&self, known: Option<Value>) -> StepFuture<'_, Result<bool, String>> {
        Box::pin(async move { self.cooler_off(known).await.map(|()| true) })
    }
    /// What the parts know of an exposure and the imaging folder's space.
    fn disk(&self) -> Disk;
    /// The imaging frame's width and height on the sky in arcminutes, which a
    /// mosaic is laid by, or `None` while they are not known.
    fn frame_arcmin(&self) -> Option<[f64; 2]> {
        None
    }
    /// Which way the frame's up lies at a target's place, at any console time,
    /// or `None` while that is not known.
    fn frame_up(&self, _target: &str) -> Option<FrameUp<'_>> {
        None
    }
    /// When the angle that `frame_up` goes by was last measured, in console
    /// time, or `None` while it never was. An angle that was never measured
    /// holds no panel back (101 FR-013).
    fn turn_measured_at(&self) -> Option<f64> {
        None
    }
    /// The nights within the given console times, each from its sunset to its
    /// end.
    fn nights(&self, from: f64, to: f64) -> Vec<(f64, f64)> {
        vec![(from, to)]
    }
    /// The parts' cable wind, kept without interpreting its other fields.
    fn wind(&self) -> Option<Value> {
        None
    }
    /// Give the parts back the cable wind that `wind` kept before a console restart.
    fn restore_wind(&self, _wind: Value) {}
    /// The imaging camera's settings in force, kept without interpreting them, or
    /// `None` while the camera is not ready or something holds it. What somebody
    /// sets from then on is theirs, and `restore_camera_settings` leaves it.
    fn camera_settings(&self) -> Option<Value> {
        None
    }
    /// Set the imaging camera as `camera_settings` kept it before a console restart
    /// or a run.
    fn restore_camera_settings(&self, _settings: Value) -> StepFuture<'_, Result<(), String>> {
        Box::pin(async { Ok(()) })
    }
}

/// The run's public progress, copied by the parts without depending on RunView's
/// private fields. A retained ending belongs only to the run with this id.
#[derive(Clone, Debug, PartialEq)]
pub struct RunReport {
    /// The imaging run's id.
    pub id: String,
    /// The imaging run's state, as the run names it.
    pub state: String,
    /// Console time at which the run began stacking, once it has.
    pub stacking_since: Option<f64>,
    /// How many subs the run has stacked.
    pub stacked: u64,
    /// Console time at which the run's focus pause ends, while one lasts.
    pub pause_ends_at: Option<f64>,
    /// How the run ended, once it has.
    pub ended: Option<RunEnd>,
}

/// How an imaging run ended.
#[derive(Clone, Debug, PartialEq)]
pub struct RunEnd {
    /// The run's own ending reason, such as `stopped` or `too_low`.
    pub reason: String,
    /// Console time at which the run ended.
    pub at: f64,
    /// Whether the run saved its stack.
    pub saved: bool,
}

/// What the parts know of an exposure and the imaging folder's space.
#[derive(Clone, Debug, PartialEq)]
pub struct Disk {
    /// The length of one exposure in seconds, when the imaging camera is set up.
    pub exposure_s: Option<f64>,
    /// The bytes one saved sub takes, when the imaging camera is set up.
    pub sub_bytes: Option<u64>,
    /// The bytes a run's stack reserves, when the imaging camera is set up.
    pub stack_bytes: Option<u64>,
    /// The bytes free in the imaging folder, when they can be read.
    pub free_bytes: Option<u64>,
}

/// One imaging target's request and progress, as the plan's view shows them.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct ItemView {
    /// The target as typed: a catalog id, a planet's name or a sky position.
    pub target: String,
    /// The target's Messier id when it has one, otherwise its catalog id or a position's
    /// canonical text.
    pub name: String,
    /// The target's share as seconds of stacking, when its share is a time.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration_s: Option<f64>,
    /// Set to true when the target's share is to stack until it sets.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub until_set: Option<bool>,
    /// The target's share as a count of subs, when its share is a count.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subs: Option<u32>,
    /// Whether the target's runs keep their subs after saving the stack.
    pub keep_subs: bool,
    /// Seconds stacked so far, including the current run's.
    pub stacked_s: f64,
    /// Subs stacked so far, including the current run's.
    pub stacked_subs: u64,
    /// How many of the target's runs have ended.
    pub runs: u64,
    /// How many of those runs failed.
    pub failures: u64,
    /// The ids of the runs that ended with a saved stack, in order.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub saved_runs: Vec<String>,
    /// The ids of the runs counted with no ending seen, in order: one a console
    /// restart interrupted, and one that never reported its end.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub cut_runs: Vec<String>,
    /// Whether the target has had its share. False while its run is under way.
    pub done: bool,
    /// Seconds the rule expects the target to have stacked by the night's end.
    pub expected_s: f64,
    /// Whether the expected stacking falls short of the target's share.
    pub short: bool,
    /// The nights a mosaic's panel has had, this one's part included, to 0.01:
    /// from its first stacked photo on, for a mosaic of more than one night or
    /// one held to its hours.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub nights_had: Option<f64>,
    /// Beside `nights_had`, for a time: the seconds the panel still gets in this
    /// night or, once that is over, in the next.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub left_s: Option<f64>,
    /// The same for a count of subs.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub left_subs: Option<u64>,
    /// The mosaic's panel this target is, for one that is.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub panel: Option<PanelView>,
}

/// Which panel of which mosaic a target is.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct PanelView {
    /// The mosaic's place in the view's `mosaics`.
    pub mosaic: usize,
    /// Counted from 1 along each row, the upper row first, from its left.
    pub number: u32,
}

/// How a mosaic would lie (101 FR-023): what was asked about, its grid and the
/// sky it would cover.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct MosaicAnswer {
    /// The object as asked.
    pub target: String,
    /// Panels in a row.
    pub columns: u32,
    /// Rows of panels.
    pub rows: u32,
    /// The console time the grid is laid from: the one asked, or without an
    /// `until` the first from then at which the object is high enough.
    pub from: f64,
    /// The console time it is laid until: the one asked, or the end of the time
    /// taken, which is `from` when the object is not high enough.
    pub until: f64,
    /// Where the panels would lie.
    pub grid: grid::Grid,
    /// The sky covered, across and down: columns and rows times the steps.
    #[serde(serialize_with = "grid::wholes")]
    pub covers_arcmin: [f64; 2],
}

/// One mosaic of the plan's list.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct MosaicView {
    /// The object's Messier id when it has one, otherwise its catalog id.
    pub name: String,
    /// Panels in a row, along the grid's upper side from its left.
    pub columns: u32,
    /// Rows of panels, the upper one first.
    pub rows: u32,
    /// The arcminutes between panels that the request typed, for one that did.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub step_arcmin: Option<u32>,
    /// Where the panels lie.
    pub grid: grid::Grid,
    /// The sky covered, across and down: columns and rows times the steps.
    #[serde(serialize_with = "grid::wholes")]
    pub covers_arcmin: [f64; 2],
    /// Each panel number's place in `items`, in turn; `None` for one left out.
    pub panels: Vec<Option<usize>>,
    /// The item that makes the same mosaic.
    pub request: Value,
    /// The present or the next time, in console Unix seconds, at which one of its
    /// panels that are not done could be photographed, for a mosaic held to its
    /// hours; left out when there is none.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub window: Option<[f64; 2]>,
}

/// The imaging run the plan has started and not yet counted.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct CurrentView {
    /// The target's place in the plan's list, in typed order.
    pub item: usize,
    /// The target as typed.
    pub target: String,
    /// The id answered by the start, never an older retained run's id.
    pub run: String,
    /// Console time at which the run began stacking, once it has.
    pub stacking_since: Option<f64>,
    #[serde(skip)]
    started_at: f64,
    /// The plan stopped this run for waiting on Track (FR-026).
    #[serde(skip)]
    track_failed: bool,
    /// The plan stopped this run to go on otherwise (101 FR-017).
    #[serde(skip)]
    broken_off: bool,
    /// A panel started only so that its first solve measures the angle, out of
    /// its hours as far as they are known (101 FR-013).
    #[serde(skip)]
    measuring: bool,
    /// The target's `last_start` and `failed_at` from before this run.
    #[serde(skip)]
    before: (Option<u64>, Option<u64>),
}

/// Where the imaging plan leaves the telescope at its end.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct RestView {
    /// The rest's altitude in degrees: the lowest altitude plus GoTo's reach margin.
    pub alt_deg: f64,
    /// The rest's azimuth in degrees, toward the visible pole: 0 north of the equator, 180 south of it.
    pub az_deg: f64,
}

/// When the plan's next imaging run is due.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct NextView {
    /// Console time at which the next run is due, as the plan waits for a target to
    /// rise or tries a refused start again.
    pub at: f64,
}

/// The night the imaging plan works within, as the plan's view shows it.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct NightView {
    /// Astronomical dawn, in console Unix seconds.
    pub end: f64,
    /// Sunrise, in console Unix seconds.
    pub sunrise: f64,
}

impl From<rule::Night> for NightView {
    fn from(night: rule::Night) -> Self {
        Self {
            end: night.end,
            sunrise: night.sunrise,
        }
    }
}

/// One note the imaging plan keeps for the observer.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Alert {
    /// What the note is about, such as `focus_pause`, `plan_paused`, `rest_failed` or `plan_ended`.
    pub kind: String,
    /// Console time at which the note was made.
    pub at: f64,
    /// The note's words.
    pub message: String,
}

/// How the imaging plan ended, kept until the plan is started again.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Ended {
    /// Why the plan ended, such as `done`, `night_end`, `failing`, `stopped`, `plan_stopped` or `pushed_away`.
    pub reason: String,
    /// Console time at which the plan ended.
    pub at: f64,
    /// The sentence that says how the plan ended.
    pub message: String,
    /// Whether the telescope was rested.
    pub rested: bool,
    /// Whether the cooler is still to be turned off, which is tried every minute.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub cooler_due: bool,
}

/// One projected run, including a run already in progress.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct ExpectedRunView {
    /// The target's place in the plan's list, in typed order.
    pub item: usize,
    /// Console time at which the run starts, or started when it is under way.
    pub start: f64,
    /// Console time at which the run begins stacking, after its allowance.
    pub stacking_from: f64,
    /// Console time at which the run ends.
    pub end: f64,
    /// What ends the run: `share`, `set` or `dawn`. `set` says that the target's
    /// time is over: it sinks too low, the camera's frame has turned out of a
    /// mosaic's grid, another mosaic's hours have begun, or the time kept for a
    /// mosaic has.
    pub until: &'static str,
}

impl From<rule::ExpectedRun> for ExpectedRunView {
    fn from(run: rule::ExpectedRun) -> Self {
        Self {
            item: run.item,
            start: run.start,
            stacking_from: run.stacking_from,
            end: run.end,
            until: run.until,
        }
    }
}

/// The imaging folder's space against what the plan expects to need.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct DiskView {
    /// The bytes the expected runs need, when the exposure and the sizes are known.
    pub need_bytes: Option<u64>,
    /// The bytes free in the imaging folder, when they can be read.
    pub free_bytes: Option<u64>,
}

/// Progress of the one plan, including its last ending until it is started again.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct PlanView {
    /// The plan's state: `ready`, `waiting`, `running`, `paused`, `resting` or
    /// `ended`. A paused list whose retry has stacked a photo reads `running`.
    pub state: &'static str,
    /// Who started the plan: `page`, `mcp` or `plan`.
    pub by: Option<&'static str>,
    /// Each target with its share and progress, in typed order.
    pub items: Vec<ItemView>,
    /// The mosaics whose panels are among the targets, in typed order.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub mosaics: Vec<MosaicView>,
    /// The run the plan has started and not yet counted.
    pub current: Option<CurrentView>,
    /// Where the plan leaves the telescope at its end.
    pub rest: RestView,
    /// When the next run is due, while the plan waits for a target to rise or tries
    /// a refused start again.
    pub next: Option<NextView>,
    /// The night the plan works within, when there is one.
    pub night: Option<NightView>,
    /// The runs the rule expects from now to the night's end.
    pub expected: Vec<ExpectedRunView>,
    /// The imaging folder's space against what the expected runs need.
    pub disk: DiskView,
    /// The notes the plan has kept for the observer.
    pub alerts: Vec<Alert>,
    /// What the plan is doing now, in words.
    pub message: String,
    /// How the plan ended, once it has.
    pub ended: Option<Ended>,
    /// Whether the plan rests the telescope at its end.
    pub rest_at_end: bool,
}

/// What a mosaic's panel has of the nights before the one it is in, and which
/// night that is (101 FR-020).
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
struct Nights {
    /// The nights it had before this one; this one too where it is `full`.
    had: f64,
    /// Seconds it had stacked before this night.
    stacked_s: f64,
    /// Subs it had stacked before this night.
    stacked_subs: u64,
    /// The end of the night the rest of its stacking belongs to.
    end: Option<f64>,
    /// This night's time is had, whatever a list set since asks of a night.
    full: bool,
}

struct Item {
    request: PlanItem,
    /// All it has stacked, of every night.
    progress: rule::Item,
    nights: Nights,
    runs: u64,
    failures: u64,
    saved_runs: Vec<String>,
    cut_runs: Vec<String>,
    /// Whether an angle holds it to its mosaic's hours (101 FR-013).
    held: bool,
    /// The spans of its height alone, for a panel of a mosaic whose hours are
    /// worked out; `progress.spans` are those it can be started in.
    height: Vec<(f64, f64)>,
    /// From when on a run that ended `too_low` has closed it for the night.
    closed: Option<f64>,
}

impl Item {
    fn new(request: PlanItem) -> Self {
        Self {
            progress: rule::Item {
                share: request.share,
                keep_subs: request.keep_subs,
                spans: Vec::new(),
                stacked_s: 0.0,
                stacked_subs: 0,
                last_start: None,
                failed_at: None,
            },
            nights: Nights::default(),
            request,
            runs: 0,
            failures: 0,
            saved_runs: Vec::new(),
            cut_runs: Vec::new(),
            held: false,
            height: Vec::new(),
            closed: None,
        }
    }

    /// Whether it is a panel of a mosaic whose hours are worked out: its grid is
    /// fixed and was not typed as a step (101 FR-013).
    fn by_hours(&self) -> bool {
        self.request
            .panel
            .as_ref()
            .is_some_and(|panel| has_hours(&panel.of))
    }

    fn is_of(&self, mosaic: usize) -> bool {
        self.request
            .panel
            .as_ref()
            .is_some_and(|panel| panel.index == mosaic)
    }

    /// The spans the rule gets for it from the height of `target` alone: for a
    /// panel of a mosaic still to be laid only the longest, or a target that is
    /// up twice could be laid for the evening and keep a panel for the morning
    /// (101 FR-016).
    fn spans_of(&self, steps: &dyn PlanSteps, target: &str, from: f64, to: f64) -> Vec<(f64, f64)> {
        let spans = steps.spans(target, from, to);
        let panel = self.request.panel.as_ref();
        if panel.is_some_and(|panel| panel.of.pending()) {
            longest(spans)
        } else {
            spans
        }
    }

    /// It with the spans of its height alone, for one that is held to hours.
    fn by_height(&self) -> rule::Item {
        let spans = if self.held {
            &self.height
        } else {
            &self.progress.spans
        };
        rule::Item {
            spans: spans.clone(),
            ..self.tonight()
        }
    }

    /// The mosaic of a panel whose light is counted in nights: every one but
    /// that of a typed step and one night (101 FR-020).
    fn counted(&self) -> Option<&mosaic::Mosaic> {
        let of = &*self.request.panel.as_ref()?.of;
        (of.nights > 1 || !matches!(of.given, mosaic::Given::Step(_))).then_some(of)
    }

    /// What it gets in a whole night, in seconds or subs.
    fn a_night(&self) -> f64 {
        match self.request.share {
            Share::Time(seconds) => seconds,
            Share::Subs(subs) => f64::from(subs),
            Share::UntilSet => f64::INFINITY,
        }
    }

    /// The share and the progress of this night alone.
    fn tonight(&self) -> rule::Item {
        self.tonight_of(&self.nights, self.progress.clone())
    }

    /// Of `total`, all it has, the share and the progress of the night that
    /// `nights` is in. Where less than a night is left of its mosaic's, the
    /// share is that part of one.
    fn tonight_of(&self, nights: &Nights, total: rule::Item) -> rule::Item {
        let Some(of) = self.counted() else {
            return total;
        };
        let left = (f64::from(of.nights) - nights.had).min(1.0);
        let share = match total.share {
            // A share of no subs is had; one of no time would not be.
            _ if nights.full || left <= 0.0 => Share::Subs(0),
            Share::Time(seconds) => Share::Time(seconds * left),
            // A rounding error must not cost a sub.
            Share::Subs(subs) => Share::Subs((f64::from(subs) * left - 1e-9).ceil() as u32),
            Share::UntilSet => Share::UntilSet,
        };
        rule::Item {
            share,
            stacked_s: total.stacked_s - nights.stacked_s,
            stacked_subs: total.stacked_subs - nights.stacked_subs,
            ..total
        }
    }

    /// The nights a panel has had, the part of the one `nights` is in included:
    /// that one in full where the rule says it is done, else with the part of a
    /// night it brought, and never more than were asked for.
    fn had(&self, nights: &Nights, total: &rule::Item) -> f64 {
        let Some(panel) = &self.request.panel else {
            return 0.0;
        };
        let tonight = self.tonight_of(nights, total.clone());
        let part = if nights.full {
            0.0
        } else if rule::done(&tonight) {
            1.0
        } else if matches!(total.share, Share::Subs(_)) {
            tonight.stacked_subs as f64 / self.a_night()
        } else {
            tonight.stacked_s / self.a_night()
        };
        let asked = f64::from(panel.of.nights);
        let had = nights.had + part;
        // Parts that make up a night may come short of it by a rounding error.
        if had > asked - 1e-6 {
            asked
        } else {
            had
        }
    }

    /// Whether it has had all of its time: a panel counted in nights, all of them.
    fn done_with(&self, nights: &Nights, total: &rule::Item) -> bool {
        match self.counted() {
            Some(of) => self.had(nights, total) >= f64::from(of.nights),
            None => rule::done(total),
        }
    }

    fn done(&self) -> bool {
        self.done_with(&self.nights, &self.progress)
    }

    /// Its nights once the one that `nights` is in has passed.
    fn after(&self, nights: &Nights) -> Nights {
        Nights {
            had: self.had(nights, &self.progress),
            stacked_s: self.progress.stacked_s,
            stacked_subs: self.progress.stacked_subs,
            end: None,
            full: false,
        }
    }

    /// Its nights as the night that ends at `night` counts them: one that ends
    /// more than 12 hours after the one its light is of begins anew. With no
    /// night to go by, it is a new one once that one has ended.
    fn nights_at(&self, night: Option<f64>, now: f64) -> Nights {
        let over = self
            .nights
            .end
            .is_some_and(|last| night.map_or(now >= last, |end| end - last > SAME_NIGHT_S));
        if over && self.counted().is_some() {
            Nights {
                end: night,
                ..self.after(&self.nights)
            }
        } else {
            self.nights
        }
    }

    /// Go on with the night a panel's light is of, or begin the next, as the
    /// night that ends at `night_end` says (101 FR-020).
    fn enter(&mut self, night_end: f64) {
        if self.request.panel.is_some() {
            self.nights = Nights {
                end: Some(night_end),
                ..self.nights_at(Some(night_end), night_end)
            };
        }
    }

    /// Take what `held` has of the same panel: what was stacked, its nights and
    /// its runs. A night it has had stays a night, whatever this list asks of
    /// one (101 FR-022).
    fn keep(&mut self, held: &Item, night: Option<f64>, now: f64) {
        let mut nights = held.nights_at(night, now);
        let tonight = held.tonight_of(&nights, held.progress.clone());
        if tonight.stacked_subs > 0 && rule::done(&tonight) {
            nights = Nights {
                had: held.had(&nights, &held.progress),
                stacked_s: held.progress.stacked_s,
                stacked_subs: held.progress.stacked_subs,
                full: true,
                ..nights
            };
        }
        nights.end = nights.end.or(night);
        self.nights = nights;
        self.progress.stacked_s = held.progress.stacked_s;
        self.progress.stacked_subs = held.progress.stacked_subs;
        self.runs = held.runs;
        self.saved_runs.clone_from(&held.saved_runs);
        self.cut_runs.clone_from(&held.cut_runs);
    }

    /// The item as a carried-on plan begins with it: its stacking and its runs
    /// are kept, its failures and turns are forgotten.
    fn carried(mut self) -> Self {
        self.progress.last_start = None;
        self.progress.failed_at = None;
        self.failures = 0;
        self.held = false;
        self
    }

    fn view(&self) -> ItemView {
        ItemView {
            target: self.request.target.clone(),
            name: self.request.name.clone(),
            duration_s: match self.request.share {
                Share::Time(seconds) => Some(seconds),
                _ => None,
            },
            until_set: matches!(self.request.share, Share::UntilSet).then_some(true),
            subs: match self.request.share {
                Share::Subs(subs) => Some(subs),
                _ => None,
            },
            keep_subs: self.request.keep_subs,
            stacked_s: self.progress.stacked_s,
            stacked_subs: self.progress.stacked_subs,
            runs: self.runs,
            failures: self.failures,
            saved_runs: self.saved_runs.clone(),
            cut_runs: self.cut_runs.clone(),
            done: self.done(),
            expected_s: 0.0,
            short: false,
            nights_had: None,
            left_s: None,
            left_subs: None,
            panel: self.request.panel.as_ref().map(|panel| PanelView {
                mosaic: panel.index,
                number: panel.number,
            }),
        }
    }
}

/// The imaging camera's exposure in seconds; unknown, one so long that a count
/// of subs cannot be spent before the object sets.
fn exposure_s(steps: &dyn PlanSteps) -> f64 {
    let exposure = steps.disk().exposure_s;
    exposure
        .filter(|s| s.is_finite() && *s > 0.0)
        .unwrap_or(f64::MAX)
}

/// Add to `item` what the run under way has stacked by `now`.
fn add_run(item: &mut rule::Item, report: &RunReport, now: f64) {
    if let Some(since) = report.stacking_since {
        let through = report.ended.as_ref().map_or(now, |end| end.at);
        item.stacked_s += (through - since).max(0.0);
    }
    item.stacked_subs += report.stacked;
}

/// The mosaics whose panels are among `items`, in the list's order.
fn mosaics(items: &[Item]) -> Vec<Arc<mosaic::Mosaic>> {
    let mut mosaics = Vec::new();
    for panel in items.iter().filter_map(|item| item.request.panel.as_ref()) {
        // Each mosaic keeps a panel, and its panels stand together.
        if panel.index == mosaics.len() {
            mosaics.push(panel.of.clone());
        }
    }
    mosaics
}

fn mosaic_views(items: &[Item]) -> Vec<MosaicView> {
    mosaics(items)
        .into_iter()
        .enumerate()
        .map(|(index, of)| MosaicView {
            name: of.name.clone(),
            columns: of.columns,
            rows: of.rows,
            step_arcmin: match of.given {
                mosaic::Given::Step(step) => Some(step),
                _ => None,
            },
            grid: of.grid,
            covers_arcmin: covers(&of, &of.grid),
            panels: (1..=of.columns * of.rows)
                .map(|number| {
                    items.iter().position(|item| {
                        item.request
                            .panel
                            .as_ref()
                            .is_some_and(|panel| panel.index == index && panel.number == number)
                    })
                })
                .collect(),
            request: of.request(),
            window: None,
        })
        .collect()
}

/// The sky `of` covers on `grid`, across and down.
fn covers(of: &mosaic::Mosaic, grid: &grid::Grid) -> [f64; 2] {
    [(of.columns, 0), (of.rows, 1)]
        .map(|(panels, side)| grid::tenth(f64::from(panels) * grid.step_arcmin[side]))
}

fn has_hours(of: &mosaic::Mosaic) -> bool {
    of.grid.fixed && !matches!(of.given, mosaic::Given::Step(_))
}

/// The times that both lists of spans, each in time order, have.
fn both(a: &[(f64, f64)], b: &[(f64, f64)]) -> Vec<(f64, f64)> {
    a.iter()
        .flat_map(|&(a, z)| b.iter().map(move |&(b, y)| (a.max(b), z.min(y))))
        .filter(|(from, to)| from < to)
        .collect()
}

/// The present or the next of these times that has begun within 24 hours of
/// `now`, those that touch taken together.
fn window(times: Vec<(f64, f64)>, now: f64) -> Option<(f64, f64)> {
    rule::joined(times)
        .into_iter()
        .find(|&(from, to)| to > now && from <= now + 86_400.0)
}

/// The longest of these spans, the first of two as long.
fn longest(spans: Vec<(f64, f64)>) -> Vec<(f64, f64)> {
    let length = |span: &(f64, f64)| span.1 - span.0;
    let longest = spans
        .into_iter()
        .min_by(|a, b| length(b).total_cmp(&length(a)));
    longest.into_iter().collect()
}

/// What was last worked out of the mosaics' hours (101 FR-019).
struct Worked {
    night_end: f64,
    /// When the first of its ends passes, and it is worked out anew.
    until: f64,
    /// Each mosaic's window, by its place.
    windows: Vec<Option<(f64, f64)>>,
}

/// Give every item of the mosaic `index` the mosaic `of` and the target its
/// panel has in it. The mosaic is one for all its items.
fn lay_items(items: &mut [Item], index: usize, of: Arc<mosaic::Mosaic>) {
    let panels = of.panels();
    for item in items {
        let request = &mut item.request;
        let Some(panel) = request.panel.as_mut().filter(|panel| panel.index == index) else {
            continue;
        };
        panel.of = of.clone();
        if let Some((_, target, _)) = panels.iter().find(|(number, ..)| *number == panel.number) {
            request.target.clone_from(target);
            request.name.clone_from(target);
        }
    }
}

/// Whether `set` is the same mosaic as `held`, on the same grid: the target,
/// columns, rows and grid of one that is fixed (101 FR-022).
fn same_ground(set: &mosaic::Mosaic, held: &mosaic::Mosaic) -> bool {
    let grid = |of: &mosaic::Mosaic| {
        let [across, down] = of.grid.step_arcmin;
        [of.grid.angle_deg, across, down].map(grid::tenth)
    };
    held.grid.fixed
        && (&set.name, set.columns, set.rows) == (&held.name, held.columns, held.rows)
        && grid(set) == grid(held)
}

/// A start from zero lays anew the grids the console has laid (101 FR-011).
fn unfix(items: &mut [Item]) {
    for (index, of) in mosaics(items).into_iter().enumerate() {
        if of.given == mosaic::Given::Neither && of.grid.fixed {
            let mut of = mosaic::Mosaic::clone(&of);
            of.grid.fixed = false;
            lay_items(items, index, Arc::new(of));
        }
    }
}

/// Whether what is known now says that a mosaic's frame does not lie as its grid
/// was laid: for the very time it was laid for, the angle comes out more than 2°
/// off, or is known where it was not (101 FR-012).
fn lies_otherwise(steps: &dyn PlanSteps, of: &mosaic::Mosaic) -> bool {
    let Some(((frame, up), hours)) = steps
        .frame_arcmin()
        .zip(steps.frame_up(&of.name))
        .zip(of.laid_for)
    else {
        return false;
    };
    let angle = grid::lay(frame, Some(&up), Some(hours)).angle_deg;
    let apart = ((angle - of.grid.angle_deg + 180.0).rem_euclid(360.0) - 180.0).abs();
    of.grid.turn_deg.is_none() || grid::tenth(apart) > APART_DEG
}

/// A focus pause seen on the current run.
struct FocusWait {
    began: f64,
    answered: bool,
}

/// What a completed run says to the breaker.
struct Finished {
    observer: bool,
    failed: bool,
    saved_stack: bool,
    /// The plan stopped the run to go on otherwise.
    broken_off: bool,
    /// The run's own ending reason, named in an observer ending's words.
    reason: String,
    /// A start only to measure that ended without an angle: it was no try.
    unmeasured: bool,
}

/// The one more try a list has for a move that went wrong: unused, due at the
/// next poll for the target at that place, or used until a run saves a stack.
#[derive(Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Again {
    #[default]
    Unused,
    Due(usize),
    Used,
}

struct State {
    state: &'static str,
    items: Vec<Item>,
    current: Option<CurrentView>,
    next: Option<NextView>,
    night: Option<rule::Night>,
    turn: u64,
    by: Option<&'static str>,
    alerts: Vec<Alert>,
    message: String,
    ended: Option<Ended>,
    ending: Option<store::Ending>,
    /// Recovery timing is local to this process; each restart waits anew.
    resume_at: Option<f64>,
    /// While starts are refused: until when they are tried again, and the next try.
    refusal_until: Option<f64>,
    retry_at: Option<f64>,
    /// The camera's settings as they were when no run was current: a run
    /// changes the exposure for a while.
    camera: Option<Value>,
    /// After a console restart, after a run and once the camera was away, when
    /// `camera` is next tried on the camera; `None` once it is set, or with nothing
    /// to put back.
    put_back_at: Option<f64>,
    rest_at_end: bool,
    stop_marked: bool,
    stop_rest: Option<bool>,
    /// The end steps have begun: set as `finish` decides the ending, and for a
    /// plan restored while `resting`. Kept in memory only (092 FR-007); until
    /// then the console's Stop still decides the reason.
    begun: bool,
    /// Consecutive failed runs, for the breaker.
    fail_streak: u64,
    /// Whether the try after a `mount_failed` run has been made.
    again: Again,
    /// How many of each mosaic's runs, by its place, have failed in a row.
    failed_in_row: Vec<u32>,
    /// The order has been asked about the hours that began up to here, since
    /// the run under way was started (101 FR-015).
    asked_to: f64,
    /// The angle was first measured since the start, and the order is still to
    /// be asked about the hours it shows under way.
    shown: bool,
    /// When the paused state began.
    paused_at: Option<f64>,
    /// The last retry mark of the pause that has been processed.
    retry: u32,
    /// The current run's focus pause, while it lasts.
    focus: Option<FocusWait>,
    /// When the current run became waiting for Track, while it waits.
    track_wait: Option<f64>,
    /// How often each mosaic, by its place, has had its grid laid anew during a
    /// run since this start or carrying on.
    relaid: Vec<u32>,
    /// When the list was last started or carried on.
    started_at: Option<f64>,
    /// The earliest next start only to measure, after one that saw no angle.
    measure_after: Option<f64>,
    /// The mosaics, by place, whose alert this start has had.
    warned: Vec<usize>,
    /// The hours have been worked out with an angle measured since the start.
    seen: bool,
    /// `None` while the hours are to be worked out.
    worked: Option<Worked>,
}

impl State {
    fn new(items: Vec<PlanItem>) -> Self {
        Self {
            state: "ready",
            items: items.into_iter().map(Item::new).collect(),
            current: None,
            next: None,
            night: None,
            turn: 0,
            by: None,
            alerts: Vec::new(),
            message: "Imaging plan ready.".into(),
            ended: None,
            ending: None,
            resume_at: None,
            refusal_until: None,
            retry_at: None,
            camera: None,
            put_back_at: None,
            rest_at_end: true,
            stop_marked: false,
            stop_rest: None,
            begun: false,
            fail_streak: 0,
            again: Again::Unused,
            failed_in_row: Vec::new(),
            asked_to: 0.0,
            shown: false,
            paused_at: None,
            retry: 0,
            focus: None,
            track_wait: None,
            relaid: Vec::new(),
            started_at: None,
            measure_after: None,
            warned: Vec::new(),
            seen: false,
            worked: None,
        }
    }

    /// Whether the angle has been measured since the list was last started or
    /// carried on.
    fn measured(&self, steps: &dyn PlanSteps) -> bool {
        self.started_at
            .zip(steps.turn_measured_at())
            .is_some_and(|(started, at)| at >= started)
    }

    /// Work out the hours of the mosaics that have them, where that is due: the
    /// times each of their panels can be started in, and each one's window
    /// (101 FR-013, FR-019).
    fn refresh(&mut self, steps: &dyn PlanSteps, now: f64) {
        if !self.seen && self.measured(steps) {
            self.seen = true;
            self.shown = true;
            self.worked = None;
        }
        let night = match self.state {
            "ready" => steps.night(now).ok(),
            _ => self.night,
        };
        let Some(night) = night else {
            return;
        };
        if self
            .worked
            .as_ref()
            .is_some_and(|worked| now < worked.until && (worked.night_end - night.end).abs() < 60.0)
        {
            return;
        }
        // A run under way began within its span, which has to hold its start.
        let from = self
            .current
            .as_ref()
            .map_or(now, |current| current.started_at);
        let ahead = now + WINDOW_AHEAD_S;
        // In the night the list is in all the time counts, of a later one the
        // time from sunset on.
        let mut nights = vec![(from, night.end)];
        nights.retain(|(from, to)| from < to);
        nights.extend(steps.nights(night.end.max(now), ahead));
        let frame = steps
            .frame_arcmin()
            .filter(|_| steps.turn_measured_at().is_some());
        let (mut windows, mut ends) = (Vec::new(), Vec::new());
        for (index, of) in mosaics(&self.items).into_iter().enumerate() {
            if !has_hours(&of) {
                windows.push(None);
                continue;
            }
            let dec_deg = targets::lookup(&of.name).map_or(0.0, |object| object.dec_deg);
            // The cells of all the panels kept that are not done, each at its place.
            let cells: Option<Vec<_>> = self
                .items
                .iter()
                .filter(|item| item.is_of(index) && !item.done())
                .map(|item| {
                    let number = item.request.panel.as_ref()?.number - 1;
                    let at = (number % of.columns, number / of.columns);
                    let place = of.grid.place(at, (of.columns, of.rows));
                    Some(grid::Cell {
                        up: steps.frame_up(&item.request.target)?,
                        lines_deg: grid::lines_deg(of.grid.angle_deg, dec_deg, place),
                    })
                })
                .collect();
            // While no angle is known, height alone counts.
            let fits = frame.zip(cells).map(|(frame, cells)| {
                let step = of.grid.step_arcmin;
                let times = |&(a, b): &(f64, f64)| grid::times(frame, step, &cells, a, b);
                nights.iter().flat_map(times).collect::<Vec<_>>()
            });
            let mut usable = Vec::new();
            for item in self.items.iter_mut().filter(|item| item.is_of(index)) {
                let mut height = steps.spans(&item.request.target, from, ahead);
                if let Some(closed) = item.closed {
                    height = both(&height, &[(from, closed), (night.end, ahead)]);
                }
                let spans = fits
                    .as_ref()
                    .map_or_else(|| height.clone(), |fits| both(&height, fits));
                item.held = fits.is_some();
                item.height = both(&height, &[(from, night.end)]);
                item.progress.spans = both(&spans, &[(from, night.end)]);
                ends.extend(item.progress.spans.last().map(|span| span.1));
                if item.held {
                    // A later night has its own share, by what this one leaves.
                    let nights = item.nights_at(Some(night.end), now);
                    let tonight = item.tonight_of(&nights, item.progress.clone());
                    let later = item.tonight_of(&item.after(&nights), item.progress.clone());
                    let runs = |span: &(f64, f64)| {
                        let of = if span.0 < night.end { &tonight } else { &later };
                        rule::usable(of, span.0, span.1)
                    };
                    usable.extend(spans.into_iter().filter(runs));
                }
            }
            windows.push(window(usable, now));
        }
        // The last end of the panels' times, and each window's.
        let last = ends.into_iter().max_by(f64::total_cmp);
        let until = windows
            .iter()
            .flatten()
            .map(|window| window.1)
            .chain(last)
            .filter(|&end| end > now)
            .min_by(f64::total_cmp)
            .unwrap_or(f64::INFINITY);
        self.worked = Some(Worked {
            night_end: night.end,
            until,
            windows,
        });
    }

    /// One alert in a start for each mosaic of which, by an angle measured since,
    /// a panel could still be started tonight by its height alone and cannot for
    /// its hours (101 FR-018).
    fn warn(&mut self, steps: &dyn PlanSteps, now: f64) {
        let (Some(night), true) = (self.night, self.measured(steps)) else {
            return;
        };
        if !matches!(self.state, "waiting" | "running" | "paused") {
            return;
        }
        let running = self.current.as_ref().map(|current| current.item);
        for (index, of) in mosaics(&self.items).into_iter().enumerate() {
            let kept_out = self.items.iter().enumerate().any(|(at, item)| {
                item.held
                    && item.is_of(index)
                    && Some(at) != running
                    && rule::startable(&item.by_height(), now, night.end)
                    && !rule::startable(&item.tonight(), now, night.end)
            });
            if !kept_out || self.warned.contains(&index) {
                continue;
            }
            let again = self
                .worked
                .as_ref()
                .is_some_and(|worked| worked.windows.get(index).is_some_and(Option::is_some));
            let name = &of.name;
            let (kind, message) = if again {
                (
                    "mosaic_waits",
                    format!("The sky has turned the camera's frame out of the grid of {name}. Carry the list on another night at about the same hours."),
                )
            } else {
                (
                    "camera_turned",
                    format!("The camera's frame lies along the panels of {name} at no hour of the next night: the camera has been turned since they were laid, or their season is over. Turn it back, or lay the mosaic anew."),
                )
            };
            self.warned.push(index);
            self.alerts.push(Alert {
                kind: kind.into(),
                at: now,
                message,
            });
        }
    }

    /// What the rule has to know, item by item, of the panels of mosaics without
    /// a typed step (101 FR-015).
    fn panels(&self) -> Vec<Option<rule::Panel>> {
        self.panels_by(self.items.iter().map(|item| item.nights))
    }

    /// `panels` with each item's nights as given.
    fn panels_by(&self, nights: impl Iterator<Item = Nights>) -> Vec<Option<rule::Panel>> {
        self.items
            .iter()
            .zip(nights)
            .map(|(item, nights)| {
                let panel = item.request.panel.as_ref()?;
                let failed = self.failed_in_row.get(panel.index);
                (!matches!(panel.of.given, mosaic::Given::Step(_))).then(|| rule::Panel {
                    mosaic: panel.index,
                    hours: panel.of.grid.fixed,
                    retries: failed.is_none_or(|&runs| runs < 2),
                    nights: nights.had,
                })
            })
            .collect()
    }

    /// The share and the progress of this night alone, item by item.
    fn tonight(&self) -> Vec<rule::Item> {
        self.items.iter().map(Item::tonight).collect()
    }

    /// A mosaic of the list with the target, columns, rows and grid of a fixed
    /// one of the list held keeps, panel by panel, what that one has of it
    /// (101 FR-022).
    fn keep(&mut self, held: &State, night: Option<f64>, now: f64) {
        let theirs = mosaics(&held.items);
        for (index, of) in mosaics(&self.items).into_iter().enumerate() {
            // A typed step begins with nothing, and a grid yet to be laid is none.
            if of.given != mosaic::Given::Grid {
                continue;
            }
            let Some(from) = theirs.iter().position(|held| same_ground(&of, held)) else {
                continue;
            };
            let number = |item: &Item| item.request.panel.as_ref().map(|panel| panel.number);
            for item in self.items.iter_mut().filter(|item| item.is_of(index)) {
                let same = |other: &&Item| other.is_of(from) && number(other) == number(item);
                if let Some(other) = held.items.iter().find(same) {
                    item.keep(other, night, now);
                }
            }
        }
    }

    /// Why a start at `now` has nothing to do for this list: every item is done,
    /// or has had its time for the night (101 FR-021).
    fn spent(&self, steps: &dyn PlanSteps, now: f64) -> Option<&'static str> {
        if self.items.iter().all(Item::done) {
            return Some(ALL_DONE);
        }
        let night = steps.night(now).ok()?.end;
        let had = |item: &Item| {
            let nights = item.nights_at(Some(night), now);
            item.done_with(&nights, &item.progress)
                || rule::done(&item.tonight_of(&nights, item.progress.clone()))
        };
        self.items.iter().all(had).then_some(ALL_HAD)
    }

    /// The first stacked photo of the target at `item` fixes the grid of its
    /// mosaic where it is (101 FR-011). True when that fixed it.
    fn fix_grid(&mut self, item: usize) -> bool {
        let panel = self.items[item].request.panel.as_ref();
        let Some(panel) = panel.filter(|panel| panel.of.pending()) else {
            return false;
        };
        let index = panel.index;
        let mut of = mosaic::Mosaic::clone(&panel.of);
        of.grid.fixed = true;
        of.laid_for = None;
        lay_items(&mut self.items, index, Arc::new(of));
        self.worked = None;
        true
    }

    fn active(&self) -> bool {
        matches!(self.state, "waiting" | "running" | "paused" | "resting")
    }

    /// Whether the plan is over with a cooler that was to go off and has not.
    fn cooler_due(&self) -> bool {
        self.state == "ended"
            && self
                .ending
                .as_ref()
                .is_some_and(|ending| !ending.cooler_off && ending.cooler_failure.is_some())
    }

    /// The rest the end steps make, decided as they begin and kept with the
    /// ending (FR-022, FR-038): the console's Stop and a push by hand move
    /// nothing, the plan's own stop follows its own `rest`, and any other
    /// ending follows `rest_at_end`.
    fn rests_at_end(&self, reason: &str) -> bool {
        match reason {
            "stopped" | "pushed_away" => false,
            "plan_stopped" => self.stop_rest.unwrap_or(true),
            _ => self.rest_at_end,
        }
    }

    /// The rest choice a start carries (FR-038): a ready plan keeps the
    /// observer's choice, and an ended plan starts resting again.
    fn rest_at_end_for_start(&self) -> bool {
        self.state == "ended" || self.rest_at_end
    }

    fn begin_ending(&mut self, reason: &str, sentence: String, at: f64) {
        self.state = "resting";
        self.next = None;
        if self.stop_marked && !self.begun {
            // The console's Stop decides the reason until the end steps begin:
            // the plan's own stop, or any other ending, becomes `stopped` with
            // nothing moved and only the cooler off (092 FR-007).
            if self
                .ending
                .as_ref()
                .is_none_or(|ending| ending.reason != "stopped")
            {
                self.ending = Some(store::Ending::new(
                    "stopped",
                    STOP_MESSAGE.into(),
                    false,
                    at,
                ));
            }
        } else if self.ending.is_none() {
            let rest = self.rests_at_end(reason);
            self.ending = Some(store::Ending::new(reason, sentence, rest, at));
        }
        self.message = self.ending.as_ref().unwrap().message.clone();
    }

    /// A push by hand read before the rest step turns an ending still set to
    /// rest into the push's ending: Track off, the cooler off, nothing moved.
    fn push_cancels_rest(&mut self) {
        let Some(ending) = self.ending.as_mut() else {
            return;
        };
        if ending.rest && !ending.rest_done {
            ending.reason = "pushed_away".into();
            ending.message = PUSHED_MESSAGE.into();
            ending.rest = false;
            self.message = PUSHED_MESSAGE.into();
        }
    }

    /// The rule's next action, and whether it is a start only to measure: where
    /// nothing can be started and the angle has not been measured since the
    /// start, a panel that is high enough is started all the same, by the order
    /// among the panels alone. A paused plan takes no such look (101 FR-013).
    fn next(&self, steps: &dyn PlanSteps, now: f64) -> (rule::Next, bool) {
        let night_end = self.night.unwrap().end;
        let items = self.tonight();
        let (order, exposure) = (self.panels(), exposure_s(steps));
        let next = rule::next_among(&items, &order, now, night_end, exposure);
        if matches!(next, rule::Next::Start(_))
            || self.state == "paused"
            || !self.items.iter().any(|item| item.held)
            || self.measured(steps)
        {
            return (next, false);
        }
        let panels: Vec<_> = self
            .items
            .iter()
            .map(|item| rule::Item {
                spans: if item.held {
                    item.height.clone()
                } else {
                    Vec::new()
                },
                ..item.tonight()
            })
            .collect();
        let from = self.measure_after.map_or(now, |at| at.max(now));
        let look = match rule::next_among(&panels, &order, from, night_end, exposure) {
            start @ rule::Next::Start(_) if from <= now => return (start, true),
            rule::Next::Start(_) => rule::Next::Wait(from),
            other => other,
        };
        // The earlier of two waits, and the end only when both say so.
        let next = match (next, look) {
            (rule::Next::Wait(a), rule::Next::Wait(b)) => rule::Next::Wait(a.min(b)),
            (wait @ rule::Next::Wait(_), rule::Next::End) => wait,
            (_, look) => look,
        };
        (next, false)
    }

    /// The start of a due second try, asked for its target alone, and whether
    /// it is a start only to measure. Asking uses the try up, whether or not
    /// there is a start.
    fn try_once_more(&mut self, steps: &dyn PlanSteps, now: f64) -> Option<(rule::Start, bool)> {
        let Again::Due(at) = self.again else {
            return None;
        };
        if self.state == "paused" {
            return None;
        }
        self.again = Again::Used;
        let night_end = self.night.unwrap().end;
        let (items, panels) = (self.tonight(), self.panels());
        let exposure = exposure_s(steps);
        let item = self.items.get(at)?;
        // A target that is no panel has to make room for what is kept.
        let until = match panels[at] {
            Some(_) => f64::INFINITY,
            None => rule::kept(&items, &panels, now, night_end, exposure)
                .into_iter()
                .filter(|&(_, _, to)| now < to)
                .map(|(_, from, _)| from.max(now))
                .fold(f64::INFINITY, f64::min),
        };
        // The rule's answer where this target alone has any times.
        let ask = |spans: &[(f64, f64)]| {
            let mut alone = items.clone();
            alone.iter_mut().for_each(|other| other.spans.clear());
            alone[at].spans = spans
                .iter()
                .map(|&(rise, set)| (rise, set.min(until)))
                .collect();
            match rule::next_among(&alone, &panels, now, night_end, exposure) {
                rule::Next::Start(start) => Some(start),
                rule::Next::Wait(_) | rule::Next::End => None,
            }
        };
        if let Some(start) = ask(&items[at].spans) {
            return Some((start, false));
        }
        // By its height, as `next` looks while no angle has been measured.
        let look =
            item.held && !self.measured(steps) && self.measure_after.is_none_or(|from| from <= now);
        look.then(|| ask(&item.height))
            .flatten()
            .map(|start| (start, true))
    }

    /// Try a refused start again in a minute, until five minutes after the first
    /// refusal; false once they are over.
    fn try_again(&mut self, words: &str, now: f64) -> bool {
        let until = *self.refusal_until.get_or_insert(now + REFUSED_TOTAL_S);
        if now >= until {
            return false;
        }
        let at = now + REFUSED_RETRY_S;
        self.retry_at = Some(at);
        self.next = Some(NextView { at });
        self.message = format!(
            "The next imaging run was refused: {words}; it is tried again every minute for up to five minutes."
        );
        true
    }

    /// No start is refused any more: the message goes back to what the plan does.
    fn going_on(&mut self) {
        self.refusal_until = None;
        self.next = None;
        self.message = if self.state == "paused" {
            PAUSED_MESSAGE.into()
        } else {
            RUNNING_MESSAGE.into()
        };
    }

    /// Wait until `at`: for a target to rise or, where the heights alone would
    /// let a panel be started sooner, for the frame to lie along the panels.
    fn waiting(&mut self, at: f64, now: f64) {
        self.state = "waiting";
        self.refusal_until = None;
        self.next = Some(NextView { at });
        let night_end = self.night.unwrap().end;
        let for_the_frame = self.items.iter().find(|item| {
            item.held
                && match rule::next(&[item.by_height()], now, night_end) {
                    rule::Next::Start(_) => true,
                    rule::Next::Wait(rise) => rise < at - 1.0,
                    rule::Next::End => false,
                }
        });
        self.message = match for_the_frame.and_then(|item| item.request.panel.as_ref()) {
            Some(panel) => format!(
                "Waiting for the camera's frame to lie along the panels of {}.",
                panel.of.name
            ),
            None => "Waiting for an imaging target to rise.".into(),
        };
    }

    /// FR-016 alone: account once, close a too-low span, and judge an unasked end.
    /// The item's failure and the breaker's count follow FR-026 and FR-027.
    /// `measured` says whether the angle has been measured since the start.
    /// The first `mount_failed` run without a saved stack makes a second try
    /// due instead of counting as failed.
    fn complete_run(&mut self, report: RunReport, asked: bool, measured: bool) -> Finished {
        let current = self.current.take().unwrap();
        let end = report.ended.unwrap();
        // A start only to measure that saw no angle was no try (101 FR-013).
        let unmeasured = current.measuring && !measured;
        // Every run has the hours worked out anew (101 FR-019).
        self.worked = None;
        // A stop of the plan's own, to go on otherwise (101 FR-017). With
        // nothing stacked it was no run, and no turn, of its target's.
        let broken_off = current.broken_off && end.reason == "stopped";
        let asked = asked || broken_off;
        let void = unmeasured || (broken_off && report.stacked == 0);
        if report.stacked > 0 {
            self.fix_grid(current.item);
        }
        let item = &mut self.items[current.item];
        if !void {
            item.runs += 1;
            if let Some(since) = report.stacking_since {
                item.progress.stacked_s += (end.at - since).max(0.0);
            }
        }
        item.progress.stacked_subs += report.stacked;
        if end.reason == "too_low" {
            item.closed = Some(end.at);
            for (rise, set) in &mut item.progress.spans {
                if *rise <= current.started_at && current.started_at < *set {
                    *set = set.min(end.at);
                }
            }
        }
        let track_stopped = current.track_failed;
        let observer = !asked
            && !track_stopped
            && matches!(
                end.reason.as_str(),
                "stopped" | "target_changed" | "pushed_away"
            );
        let saved_stack = end.saved && report.stacked > 0;
        let again = self.again == Again::Unused
            && self.state != "paused"
            && !asked
            && !track_stopped
            && !saved_stack
            && end.reason == "mount_failed";
        if again {
            self.again = Again::Due(current.item);
        } else if saved_stack {
            self.again = Again::Unused;
        }
        // The second try of a start only to measure begins at once.
        if unmeasured && !again {
            self.measure_after = Some(end.at + LOOK_AGAIN_S);
        }
        if saved_stack {
            item.saved_runs.push(current.run);
        }
        let too_low = end.reason == "too_low";
        let failed = !unmeasured
            && !again
            && (track_stopped || (!asked && !observer && !too_low && !saved_stack));
        // A too-low run with no stack neither fails nor breaks the count.
        let neutral = !asked && !observer && !track_stopped && too_low && !saved_stack;
        if failed {
            item.failures += 1;
            item.progress.failed_at = item.progress.last_start;
        } else {
            item.progress.failed_at = None;
        }
        // A saved stack ends a mosaic's row of failures, also of a run that the
        // plan stopped (101 FR-017).
        if let Some(index) = item.request.panel.as_ref().map(|panel| panel.index) {
            let length = self.failed_in_row.len().max(index + 1);
            self.failed_in_row.resize(length, 0);
            if failed {
                self.failed_in_row[index] += 1;
            } else if saved_stack {
                self.failed_in_row[index] = 0;
            }
        }
        // Neither was a turn of its target's.
        if void || again {
            (item.progress.last_start, item.progress.failed_at) = current.before;
        }
        if !asked || track_stopped {
            if failed {
                self.fail_streak += 1;
            } else if !neutral && saved_stack {
                self.fail_streak = 0;
            }
        } else if broken_off && saved_stack {
            self.fail_streak = 0;
        }
        self.focus = None;
        self.track_wait = None;
        // With the link gone in the middle, the run could not leave the camera as
        // it found it.
        self.put_back_at = self.camera.is_some().then_some(end.at);
        Finished {
            observer,
            failed,
            saved_stack,
            broken_off,
            reason: end.reason,
            unmeasured,
        }
    }
}

/// One plan per console. The task owns the state and parts, never the Plan, so
/// dropping the console can abort its task without retaining a cycle.
pub struct Plan {
    steps: Arc<dyn PlanSteps>,
    clock: Arc<dyn Clock>,
    inner: Arc<Mutex<Option<State>>>,
    task: Mutex<Option<JoinHandle<()>>>,
    store: Option<Arc<store::Store>>,
    /// The console's Stop, set before anything else: it takes no lock, and the
    /// task reads it beside the mark (077 FR-020), which it becomes.
    stop_flag: Arc<AtomicBool>,
}

impl Drop for Plan {
    fn drop(&mut self) {
        if let Some(task) = self.task.get_mut().unwrap().take() {
            task.abort();
        }
    }
}

impl Plan {
    /// A plan with no record on disk: it keeps nothing across a console restart.
    pub fn new(steps: Arc<dyn PlanSteps>, clock: Arc<dyn Clock>) -> Arc<Self> {
        Self::build(steps, clock, None)
    }

    /// Keep a standalone checkpoint and carry an active plan on automatically.
    /// An unreadable record is reported without asking the parts to move.
    pub fn with_file(
        steps: Arc<dyn PlanSteps>,
        clock: Arc<dyn Clock>,
        path: impl AsRef<Path>,
    ) -> Arc<Self> {
        Self::build(
            steps,
            clock,
            Some(Arc::new(store::Store::new(path.as_ref()))),
        )
    }

    fn build(
        steps: Arc<dyn PlanSteps>,
        clock: Arc<dyn Clock>,
        store: Option<Arc<store::Store>>,
    ) -> Arc<Self> {
        let loaded = store.as_ref().and_then(|store| {
            let loaded = store.load().and_then(|record| {
                record
                    .map(|record| {
                        let wind = record.wind.clone();
                        record.restore().map(|state| (state, wind))
                    })
                    .transpose()
            });
            match loaded {
                Ok(record) => record,
                Err(error) => {
                    eprintln!("could not read imaging plan: {error}");
                    None
                }
            }
        });
        let mut resume = false;
        let state = loaded.map(|(mut state, wind)| {
            if state.active() {
                let now = clock.now();
                if now >= state.night.unwrap().sunrise {
                    let message = INTERRUPTED_MESSAGE.to_string();
                    state.state = "ended";
                    state.next = None;
                    state.message = message.clone();
                    state.ending = Some(store::Ending::new(
                        "interrupted",
                        message.clone(),
                        false,
                        now,
                    ));
                    state.ended = Some(Ended {
                        reason: "interrupted".into(),
                        at: now,
                        message: message.clone(),
                        rested: false,
                        cooler_due: false,
                    });
                    state.alerts.push(Alert {
                        kind: "restarted".into(),
                        at: now,
                        message,
                    });
                } else {
                    resume = true;
                    // An older file says nothing of the start: from here on, then.
                    state.started_at.get_or_insert(now);
                    state.begun = state.state == "resting";
                    if state.stop_marked {
                        if state.state != "resting" {
                            state.begin_ending("stopped", STOP_MESSAGE.into(), now);
                        }
                    } else {
                        if let Some(wind) = wind {
                            steps.restore_wind(wind);
                        }
                        state.alerts.push(Alert {
                            kind: "restarted".into(),
                            at: now,
                            message: RESTARTED_MESSAGE.into(),
                        });
                        if state.state != "resting" {
                            let at = now + 60.0;
                            state.resume_at = Some(at);
                            if state.state != "waiting" {
                                // A start refused before the restart waits no longer.
                                state.going_on();
                            }
                            state.put_back_at = state.camera.is_some().then_some(now);
                            if let Some(p) = state.paused_at {
                                let passed = (((at - p) / PAUSE_STEP_S).ceil() as i64 - 1)
                                    .clamp(0, i64::from(PAUSE_RETRIES))
                                    as u32;
                                state.retry = state.retry.max(passed);
                                if state.state == "paused" && state.retry < PAUSE_RETRIES {
                                    let at = p + PAUSE_STEP_S * f64::from(state.retry + 1);
                                    state.next = Some(NextView { at });
                                }
                            }
                        }
                    }
                }
            }
            state
        });
        let cooler_due = state.as_ref().is_some_and(State::cooler_due);
        let plan = Arc::new(Self {
            steps,
            clock,
            inner: Arc::new(Mutex::new(state)),
            task: Mutex::new(None),
            store,
            stop_flag: Arc::new(AtomicBool::new(false)),
        });
        {
            let inner = plan.inner.lock().unwrap();
            if inner.is_some() {
                plan.save(inner.as_ref());
            }
        }
        if resume {
            *plan.task.lock().unwrap() = Some(tokio::spawn(plan.make_task().run()));
        } else if cooler_due {
            let task = plan.make_task();
            *plan.task.lock().unwrap() =
                Some(tokio::spawn(async move { task.cooler_later().await }));
        }
        plan
    }

    /// `validate`, with a mosaic that gives neither a step nor a grid taken by
    /// the imaging frame the parts know.
    pub fn validate(&self, body: &Value) -> Result<Vec<PlanItem>, String> {
        validate_with(body, &|| self.steps.frame_arcmin())
    }

    /// How the mosaic that `question` asks about would lie: `target`, `columns`,
    /// `rows`, `from` and optional `until`, by the rule that lays a mosaic of the
    /// list, for the time given (101 FR-023). Without `until` that is the
    /// longest time in which the frame turns no more than 20° and the object
    /// stays high enough. It reads the parts and changes nothing.
    pub fn would_lie(&self, question: &BTreeMap<String, String>) -> Result<MosaicAnswer, String> {
        let keys = ["target", "columns", "rows", "from", "until"];
        if let Some(key) = question.keys().find(|key| !keys.contains(&key.as_str())) {
            return Err(format!("unknown key {key}"));
        }
        // It is read as a list's mosaic that gives neither a step nor a grid.
        let count = |key| question.get(key).and_then(|text| text.parse::<u64>().ok());
        let frame = self.steps.frame_arcmin();
        let of = mosaic::Mosaic::read(
            &json!({"columns": count("columns"), "rows": count("rows")}),
            question.get("target").map_or("", String::as_str),
            Share::Time(rule::STRETCH_S),
            true,
            &|| frame,
        )?;
        let frame = frame.expect("such a mosaic is read only with a frame");
        let time = |key| {
            let read = |text: &String| {
                let time = text.parse::<f64>().ok();
                time.filter(|time| (0.0..=LAST_TIME_S).contains(time))
                    .ok_or(TIMES)
            };
            question.get(key).map(read).transpose()
        };
        let from = time("from")?.ok_or(TIMES)?;
        let until = time("until")?;
        if until.is_some_and(|until| until <= from) {
            return Err(TIMES.into());
        }
        // The first time the object is high enough before the night's end, and
        // before an `until` that was asked.
        let up_for = self.steps.night(from).ok().and_then(|night| {
            let end = until.map_or(night.end, |until| until.min(night.end));
            self.steps.spans(&of.name, from, end).first().copied()
        });
        let up = self.steps.frame_up(&of.name);
        let (from, until, hours) = match (until, up_for) {
            (Some(until), up_for) => (from, until, up_for),
            (None, Some((rise, set))) => {
                let last = set.min(rise + ASKED_S);
                let until = grid::steady_until(up.as_ref(), rise, last, ASKED_TURN_DEG);
                (rise, until, Some((rise, until)))
            }
            (None, None) => (from, from, None),
        };
        let grid = grid::lay(frame, up.as_ref(), hours);
        Ok(MosaicAnswer {
            target: of.target.clone(),
            columns: of.columns,
            rows: of.rows,
            from,
            until,
            covers_arcmin: covers(&of, &grid),
            grid,
        })
    }

    /// Lay each mosaic that gave neither a step nor a grid and has nothing
    /// stacked, or only the one at `only`, by the frame as the parts know it, for
    /// the time its panels are expected to take from `now` on (101 FR-006,
    /// FR-010). That changes its panels' targets.
    fn lay(steps: &dyn PlanSteps, state: &mut State, now: f64, only: Option<usize>) {
        let pending: Vec<_> = mosaics(&state.items)
            .into_iter()
            .enumerate()
            .filter(|(index, of)| of.pending() && only.is_none_or(|only| only == *index))
            .collect();
        let frame = steps.frame_arcmin().filter(|_| !pending.is_empty());
        let Some(frame) = frame else {
            return;
        };
        let night = state.night.or_else(|| steps.night(now).ok());
        let exposure = exposure_s(steps);
        let panels = state.panels();
        let runs = night.map_or_else(Vec::new, |night| {
            Self::forecast(steps, &state.items, &panels, now, night.end, exposure)
        });
        for (index, of) in pending {
            let hours = night.and_then(|night| {
                let sets = steps.spans(&of.name, now, night.end);
                Self::hours(&state.items, &runs, index, &sets, exposure)
            });
            let up = steps.frame_up(&of.name);
            let mut of = mosaic::Mosaic::clone(&of);
            of.grid = grid::lay(frame, up.as_ref(), hours);
            of.laid_for = hours;
            lay_items(&mut state.items, index, Arc::new(of));
        }
    }

    /// The runs the rule expects from `now`. The panels of a mosaic that is
    /// still to be laid count by their object's height alone, as their places
    /// follow from the grid.
    fn forecast(
        steps: &dyn PlanSteps,
        items: &[Item],
        panels: &[Option<rule::Panel>],
        now: f64,
        night_end: f64,
        exposure: f64,
    ) -> Vec<rule::ExpectedRun> {
        let items: Vec<_> = items
            .iter()
            .map(|item| {
                let target = match &item.request.panel {
                    Some(panel) if panel.of.pending() => &panel.of.name,
                    _ => &item.request.target,
                };
                // A mosaic held to its hours counts by those.
                let spans = if item.held {
                    item.progress.spans.clone()
                } else {
                    item.spans_of(steps, target, now, night_end)
                };
                rule::Item {
                    spans,
                    ..item.tonight()
                }
            })
            .collect();
        rule::expected_among(&items, panels, now, night_end, exposure).runs
    }

    /// When the kept panels of the mosaic `index` that are not done will be
    /// photographed (FR-006), by the forecast's `runs` and the object's `spans`,
    /// which end with the night; `None` when no panel is expected.
    fn hours(
        items: &[Item],
        runs: &[rule::ExpectedRun],
        index: usize,
        spans: &[(f64, f64)],
        exposure: f64,
    ) -> Option<(f64, f64)> {
        let panel = |item: usize| items[item].request.panel.as_ref();
        let own = |item: usize| panel(item).is_some_and(|panel| panel.index == index);
        let first = runs.iter().position(|run| own(run.item))?;
        let last = runs.iter().rposition(|run| own(run.item))?;
        let start = runs[first].start;
        // A fixed mosaic keeps its own hours, so its panels stay between these.
        let between = runs[first..last]
            .iter()
            .any(|run| panel(run.item).is_some_and(|panel| panel.of.grid.fixed));
        let end = if between {
            runs[last].end
        } else {
            let left = |item: &rule::Item| match item.share {
                Share::Time(seconds) => seconds - item.stacked_s,
                Share::Subs(subs) => {
                    u64::from(subs).saturating_sub(item.stacked_subs) as f64 * exposure
                }
                Share::UntilSet => f64::INFINITY,
            };
            let needed: f64 = (0..items.len())
                .filter(|&item| own(item))
                .map(|item| items[item].tonight())
                .filter(|tonight| !rule::done(tonight))
                .map(|tonight| rule::ALLOWANCE_S + left(&tonight))
                .sum();
            start + needed
        };
        // The span the first run starts in ends when the object sinks too low.
        let sinks = spans
            .iter()
            .find(|&&(rise, set)| rise <= start && start < set)
            .map_or(start, |&(_, set)| set);
        Some((start, end.min(sinks)))
    }

    fn save(&self, state: Option<&State>) {
        if let Some(store) = &self.store {
            store.checkpoint(state, &*self.steps, self.clock.now());
        }
    }

    fn make_task(&self) -> PlanTask {
        PlanTask {
            steps: self.steps.clone(),
            clock: self.clock.clone(),
            inner: self.inner.clone(),
            store: self.store.clone(),
            stop_flag: self.stop_flag.clone(),
        }
    }

    /// The rest choice a list set now carries (FR-038): kept on a `ready`
    /// plan, and true again on a plan set after its night has ended.
    fn rest_at_end_for_set(state: Option<&State>) -> bool {
        state
            .filter(|state| state.state == "ready")
            .is_none_or(|state| state.rest_at_end)
    }

    /// Replace the list and progress; an empty list clears the plan entirely.
    pub fn set(&self, items: Vec<PlanItem>) -> Result<Option<PlanView>, Refusal> {
        let mut inner = self.inner.lock().unwrap();
        if inner.as_ref().is_some_and(State::active) {
            return Err(Refusal::conflict(
                "an imaging plan is running: stop it first",
            ));
        }
        let alerts = inner
            .as_mut()
            .map(|state| std::mem::take(&mut state.alerts))
            .unwrap_or_default();
        let rest_at_end = Self::rest_at_end_for_set(inner.as_ref());
        let held = inner.take();
        *inner = (!items.is_empty()).then(|| {
            let mut state = State::new(items);
            state.alerts = alerts;
            state.rest_at_end = rest_at_end;
            let now = self.clock.now();
            let night = self.steps.night(now).ok().map(|night| night.end);
            if let Some(held) = &held {
                state.keep(held, night, now);
            }
            if let Some(night) = night {
                state.items.iter_mut().for_each(|item| item.enter(night));
            }
            state.refresh(&*self.steps, now);
            Self::lay(&*self.steps, &mut state, now, None);
            state
        });
        self.save(inner.as_ref());
        Ok(inner.as_ref().map(|state| self.make_view(state)))
    }

    /// The refusal `start` would give now, in its order; it changes nothing.
    pub fn start_refusal(&self) -> Option<Refusal> {
        let inner = self.inner.lock().unwrap();
        self.check_start(inner.as_ref(), self.clock.now()).err()
    }

    /// The refusals of a start, in 077 FR-014's order: no plan is set, a plan is
    /// active, the parts are busy, the night is refused. Answers the night.
    fn check_start(&self, state: Option<&State>, now: f64) -> Result<rule::Night, Refusal> {
        let state = state.ok_or_else(|| Refusal::conflict("no imaging plan is set"))?;
        if state.active() {
            return Err(Refusal::conflict(
                "an imaging plan is running: stop it first",
            ));
        }
        // A list that was set again goes on, where that leaves it something.
        if state.state == "ready" {
            if let Some(words) = state.spent(&*self.steps, now) {
                return Err(Refusal::conflict(words));
            }
        }
        if let Some(words) = self.steps.busy() {
            return Err(Refusal::conflict(words));
        }
        self.steps.night(now).map_err(Refusal::conflict)
    }

    /// The refusal `carry_on` would give now, in its order; it changes nothing.
    pub fn carry_on_refusal(&self) -> Option<Refusal> {
        let inner = self.inner.lock().unwrap();
        self.check_carry_on(inner.as_ref(), self.clock.now()).err()
    }

    /// The refusals of carrying on, in 095 FR-005's order: `check_start`'s first
    /// two, a plan that has not ended, one with every item done or with its time
    /// had for the night, then the rest of `check_start`'s. Answers the night.
    fn check_carry_on(&self, state: Option<&State>, now: f64) -> Result<rule::Night, Refusal> {
        if let Some(state) = state.filter(|state| !state.active()) {
            if state.state != "ended" {
                return Err(Refusal::conflict(
                    "there is no ended imaging plan to carry on",
                ));
            }
            if let Some(words) = state.spent(&*self.steps, now) {
                return Err(Refusal::conflict(words));
            }
        }
        self.check_start(state, now)
    }

    /// Refuse before changing progress or moving anything, then start the same
    /// list from zero, or a list that was set again with what its mosaics kept.
    /// The returned view is running or waiting, even if the first run will
    /// subsequently refuse in the task.
    pub async fn start(self: &Arc<Self>, by: By) -> Result<PlanView, Refusal> {
        let mut inner = self.inner.lock().unwrap();
        let now = self.clock.now();
        let night = self.check_start(inner.as_ref(), now)?;
        let state = inner
            .as_mut()
            .ok_or_else(|| Refusal::conflict("no imaging plan is set"))?;
        // A ready plan keeps its rest choice; an ended one starts resting again.
        // The last night's alerts are dropped (092 FR-008, FR-023).
        let rest_at_end = state.rest_at_end_for_start();
        let mut fresh = State::new(Vec::new());
        if state.state == "ready" {
            // What a mosaic set again kept is gone on from (101 FR-022).
            fresh.items = std::mem::take(&mut state.items)
                .into_iter()
                .map(Item::carried)
                .collect();
        } else {
            let requests = state.items.iter().map(|item| item.request.clone());
            fresh.items = requests.map(Item::new).collect();
            unfix(&mut fresh.items);
        }
        fresh.rest_at_end = rest_at_end;
        Ok(self.begin(state, fresh, by, night, now))
    }

    /// Refuse before changing anything, then start an ended plan again with what
    /// each item has stacked and the runs it has had, and with the camera as it was
    /// set for them, but for what somebody has set since. Its failures, turns, alerts,
    /// pause and spans begin anew, and it rests at its end.
    pub async fn carry_on(self: &Arc<Self>, by: By) -> Result<PlanView, Refusal> {
        let mut inner = self.inner.lock().unwrap();
        let now = self.clock.now();
        let night = self.check_carry_on(inner.as_ref(), now)?;
        let state = inner
            .as_mut()
            .ok_or_else(|| Refusal::conflict("no imaging plan is set"))?;
        let mut fresh = State::new(Vec::new());
        fresh.items = std::mem::take(&mut state.items)
            .into_iter()
            .map(Item::carried)
            .collect();
        // What `too_low` has closed stays closed for its night.
        if state
            .night
            .is_none_or(|last| (night.end - last.end).abs() > SAME_NIGHT_S)
        {
            for item in &mut fresh.items {
                item.closed = None;
            }
        }
        fresh.camera = state.camera.take();
        fresh.put_back_at = fresh.camera.is_some().then_some(now);
        Ok(self.begin(state, fresh, by, night, now))
    }

    /// Put `fresh` in the plan's place and start its task, the console's old Stop
    /// cleared before the new state runs.
    fn begin(
        self: &Arc<Self>,
        state: &mut State,
        fresh: State,
        by: By,
        night: rule::Night,
        now: f64,
    ) -> PlanView {
        *state = fresh;
        self.stop_flag.store(false, Ordering::SeqCst);
        state.night = Some(night);
        state.by = Some(by.as_str());
        state.started_at = Some(now);
        state.state = "running";
        state.message = RUNNING_MESSAGE.into();
        state
            .items
            .iter_mut()
            .for_each(|item| item.enter(night.end));
        state.refresh(&*self.steps, now);
        Self::lay(&*self.steps, state, now, None);
        for item in state.items.iter_mut().filter(|item| !item.by_hours()) {
            let target = &item.request.target;
            item.progress.spans = item.spans_of(&*self.steps, target, now, night.end);
        }
        if let (rule::Next::Wait(at), _) = state.next(&*self.steps, now) {
            state.waiting(at, now);
        }
        self.save(Some(state));
        let view = self.make_view(state);
        let task = self.make_task();
        *self.task.lock().unwrap() = Some(tokio::spawn(task.run()));
        view
    }

    /// Whether the plan is waiting, running, paused or ending.
    pub fn active(&self) -> bool {
        self.inner
            .lock()
            .unwrap()
            .as_ref()
            .is_some_and(State::active)
    }

    /// The plan's own stop: answer immediately while the task saves the run.
    /// Repeated stops during an ending keep the original rest decision.
    pub fn stop(&self, rest: bool) -> Option<PlanView> {
        let mut inner = self.inner.lock().unwrap();
        let state = inner.as_mut()?;
        if matches!(state.state, "waiting" | "running" | "paused") {
            if self.stop_flag.load(Ordering::SeqCst) {
                state.stop_marked = true;
            }
            state.stop_rest = Some(rest);
            state.begin_ending(
                "plan_stopped",
                PLAN_STOPPED_MESSAGE.into(),
                self.clock.now(),
            );
            self.save(Some(state));
        }
        state.refresh(&*self.steps, self.clock.now());
        Some(self.make_view(state))
    }

    /// The console's Stop with nothing to halt: the flag, the mark, then the
    /// write at once. Starting again resets both.
    pub fn observer_stopped(&self) {
        self.stop_flag.store(true, Ordering::SeqCst);
        self.mark_stop();
    }

    /// The console's Stop: set the flag (no lock), poll `halt` once, yield once so
    /// that the halt's commands go out, then mark the Stop under the plan's lock and
    /// write the plan file, and last await the rest of `halt` and answer what it
    /// answers. Nothing is locked, written or awaited before the halt's first poll,
    /// so a slow disk or a held lock never delays the halt (092 FR-001).
    pub async fn observer_stop<F: Future>(&self, halt: F) -> F::Output {
        self.stop_flag.store(true, Ordering::SeqCst);
        let mut halt = std::pin::pin!(halt);
        let first = std::future::poll_fn(|cx| Poll::Ready(halt.as_mut().poll(cx))).await;
        tokio::task::yield_now().await;
        self.mark_stop();
        match first {
            Poll::Ready(answer) => answer,
            Poll::Pending => halt.await,
        }
    }

    /// Mark the console's Stop until this plan ends, and write it.
    fn mark_stop(&self) {
        if let Some(state) = self.inner.lock().unwrap().as_mut() {
            if state.active() {
                state.stop_marked = true;
                if state.state == "resting" && !state.begun {
                    state.begin_ending("stopped", STOP_MESSAGE.into(), self.clock.now());
                }
                self.save(Some(state));
            }
        }
    }

    /// Only the current run's tracker pause permits the observer to turn Track on,
    /// and only while the plan runs: never while it rests or after it ends
    /// (092 FR-015).
    pub fn waiting_for_track(&self) -> bool {
        let inner = self.inner.lock().unwrap();
        let Some(state) = inner
            .as_ref()
            .filter(|state| matches!(state.state, "waiting" | "running" | "paused"))
        else {
            return false;
        };
        let Some(current) = state.current.as_ref() else {
            return false;
        };
        self.steps.run().is_some_and(|report| {
            report.id == current.run
                && report.ended.is_none()
                && report.state == "paused_by_tracker"
                && !self.steps.track_on()
        })
    }

    /// The plan's progress, or `None` when none is set.
    pub fn view(&self) -> Option<PlanView> {
        self.inner.lock().unwrap().as_mut().map(|state| {
            state.refresh(&*self.steps, self.clock.now());
            self.make_view(state)
        })
    }

    /// The observer's choice to rest the telescope at the plan's end
    /// (FR-038): changed while the plan is `ready`, `waiting`, `running` or
    /// `paused`, refused with `no imaging plan is set` when none is set, and
    /// with `the imaging plan is ending or has ended` while `resting` or
    /// `ended`.
    pub fn set_rest_at_end(&self, on: bool) -> Result<PlanView, Refusal> {
        let mut inner = self.inner.lock().unwrap();
        let state = inner
            .as_mut()
            .ok_or_else(|| Refusal::conflict("no imaging plan is set"))?;
        match state.state {
            "ready" | "waiting" | "running" | "paused" => {}
            _ => {
                return Err(Refusal::conflict("the imaging plan is ending or has ended"));
            }
        }
        state.rest_at_end = on;
        self.save(Some(state));
        state.refresh(&*self.steps, self.clock.now());
        Ok(self.make_view(state))
    }

    fn make_view(&self, state: &State) -> PlanView {
        let now = self.clock.now();
        let (night, message) = if state.state == "ready" {
            match self.steps.night(now) {
                Ok(night) => (Some(night), state.message.clone()),
                Err(words) => (None, words),
            }
        } else {
            (state.night, state.message.clone())
        };
        let disk = self.steps.disk();
        let mut progress: Vec<_> = state
            .items
            .iter()
            .map(|item| item.progress.clone())
            .collect();
        if state.state == "ready" {
            if let Some(night) = night {
                // Those held to hours keep the times worked out for them.
                let unheld = state.items.iter().zip(&mut progress);
                for (item, progress) in unheld.filter(|(item, _)| !item.by_hours()) {
                    let target = &item.request.target;
                    progress.spans = item.spans_of(&*self.steps, target, now, night.end);
                }
            }
        }
        let mut current = state.current.clone();
        let report = current
            .as_ref()
            .and_then(|current| self.steps.run().filter(|report| report.id == current.run));
        if let (Some(current), Some(report)) = (&mut current, &report) {
            current.stacking_since = report.stacking_since;
            add_run(&mut progress[current.item], report, now);
        }
        // A list that runs is in its night; another shows what a start now finds.
        let of_a_start =
            (!state.active()).then(|| self.steps.night(now).ok().map(|night| night.end));
        let nights: Vec<_> = state
            .items
            .iter()
            .map(|item| of_a_start.map_or(item.nights, |night| item.nights_at(night, now)))
            .collect();
        let mut items: Vec<_> = state.items.iter().map(Item::view).collect();
        let each = state.items.iter().zip(&nights).zip(&mut progress);
        for (view, ((item, nights), progress)) in items.iter_mut().zip(each) {
            view.stacked_s = progress.stacked_s;
            view.stacked_subs = progress.stacked_subs;
            view.done = item.done_with(nights, progress);
            let tonight = item.tonight_of(nights, progress.clone());
            let shown = item.request.panel.as_ref().is_some_and(|panel| {
                view.stacked_subs > 0 && (panel.of.nights > 1 || has_hours(&panel.of))
            });
            if shown {
                view.nights_had = Some((item.had(nights, progress) * 100.0).round() / 100.0);
                let had = rule::done(&tonight);
                match (item.request.share, tonight.share) {
                    (Share::Time(_), Share::Time(seconds)) if !had => {
                        view.left_s = Some(seconds - tonight.stacked_s);
                    }
                    (Share::Time(_), _) => view.left_s = Some(0.0),
                    (_, Share::Subs(subs)) if !had => {
                        view.left_subs = Some(u64::from(subs) - tonight.stacked_subs);
                    }
                    _ => view.left_subs = Some(0),
                }
            }
            // The rule, and what follows, goes by the night.
            *progress = tonight;
        }
        // Without an exposure, a sub-count share cannot be projected as spent:
        // its run reaches set or dawn instead. Time shares remain computable.
        let exposure_s = disk.exposure_s.filter(|s| s.is_finite() && *s > 0.0);
        let exposure = exposure_s.unwrap_or(f64::MAX);
        let mut mosaics = mosaic_views(&state.items);
        if let Some(worked) = &state.worked {
            for (index, (mosaic, window)) in mosaics.iter_mut().zip(&worked.windows).enumerate() {
                let left =
                    |item: &ItemView| item.panel.is_some_and(|p| p.mosaic == index) && !item.done;
                mosaic.window = window
                    .filter(|_| items.iter().any(left))
                    .map(<[f64; 2]>::from);
            }
        }
        // The forecast leaves out a start that only measures (101 FR-015).
        let measured = state.measured(&*self.steps);
        let forecast = current
            .as_ref()
            .filter(|current| !current.measuring || measured);
        // What was stacked before this night, which the rule does not get.
        let before: Vec<_> = items
            .iter()
            .zip(&progress)
            .map(|(item, tonight)| item.stacked_s - tonight.stacked_s)
            .collect();
        let expected = match night {
            Some(night) => Self::expected(
                &mut progress,
                &mut state.panels_by(nights.iter().copied()),
                forecast,
                report.as_ref(),
                (now, state.asked_to),
                night.end,
                exposure,
            ),
            None => rule::Expected {
                runs: Vec::new(),
                stacked_s: vec![0.0; items.len()],
                short: vec![false; items.len()],
            },
        };
        for (index, item) in items.iter_mut().enumerate() {
            item.expected_s = before[index] + expected.stacked_s[index];
            item.short = expected.short[index];
        }
        let need_bytes =
            exposure_s
                .zip(disk.sub_bytes)
                .zip(disk.stack_bytes)
                .map(|((exposure, sub), stack)| {
                    rule::disk_need(&expected, &progress, exposure, sub, stack)
                });
        // The one under way is not done yet, however much of its share it has had.
        // Only now: the mosaics' windows and the expected runs read the mark.
        if let Some(current) = &current {
            items[current.item].done = false;
        }
        // A paused list whose retry has stacked a photo reads as running; the
        // kept state stays `paused`, and the pause goes by that.
        let retrying =
            state.state == "paused" && report.as_ref().is_some_and(|report| report.stacked > 0);
        let (shown, message, next) = if retrying {
            ("running", "Photos are coming in again.".into(), None)
        } else {
            (state.state, message, state.next)
        };
        PlanView {
            state: shown,
            by: state.by,
            items,
            mosaics,
            current,
            rest: RestView {
                alt_deg: self.steps.lowest_alt_deg(),
                az_deg: self.steps.rest_az_deg(),
            },
            next,
            night: night.map(NightView::from),
            expected: expected
                .runs
                .into_iter()
                .map(ExpectedRunView::from)
                .collect(),
            disk: DiskView {
                need_bytes,
                free_bytes: disk.free_bytes,
            },
            alerts: state.alerts.clone(),
            message,
            ended: state.ended.clone().map(|ended| Ended {
                cooler_due: state.cooler_due(),
                ..ended
            }),
            rest_at_end: state.rest_at_end,
        }
    }

    /// Project the current run without adding another allowance, then ask the
    /// same rule for the rest of the night. Only these copies gain progress.
    /// The order is still to be asked about the hours that begin after
    /// `asked_to`.
    fn expected(
        items: &mut [rule::Item],
        panels: &mut [Option<rule::Panel>],
        current: Option<&CurrentView>,
        report: Option<&RunReport>,
        (now, asked_to): (f64, f64),
        night_end: f64,
        exposure: f64,
    ) -> rule::Expected {
        let running = current
            .zip(report)
            .filter(|(_, report)| report.ended.is_none());
        let mut first = None;
        let mut from = now;
        let mut then = None;
        if let Some((current, report)) = running {
            let stacking_from = report
                .stacking_since
                .unwrap_or((current.started_at + rule::ALLOWANCE_S).max(now));
            // It may have to make room, at the latest now. What is kept goes by
            // the run's start, as the tick takes it.
            let room = rule::makes_room(
                items,
                panels,
                current.item,
                asked_to,
                stacking_from.max(now),
                night_end,
                exposure,
            );
            let kept = rule::kept_begin(
                items,
                panels,
                current.item,
                current.started_at,
                night_end,
                exposure,
            );
            let room = room.into_iter().chain(kept).min_by(f64::total_cmp);
            let item = &mut items[current.item];
            let ending = |time: f64| {
                item.spans
                    .iter()
                    .filter(|&&(a, b)| a <= time && time < b)
                    .map(|&(_, b)| b)
                    .min_by(f64::total_cmp)
            };
            // A look that found the frame along the panels may have its span only now.
            let set = ending(current.started_at)
                .or_else(|| ending(now))
                .unwrap_or(now);
            let set = room.map_or(set, |at| set.min(at.max(now)));
            let remaining = match item.share {
                Share::Time(seconds) => (seconds - item.stacked_s).max(0.0),
                Share::Subs(subs) => {
                    let left = u64::from(subs).saturating_sub(item.stacked_subs);
                    if left == 0 {
                        0.0
                    } else {
                        left as f64 * exposure
                    }
                }
                Share::UntilSet => f64::INFINITY,
            };
            let share_end = stacking_from.max(now) + remaining;
            let end = share_end.min(set).min(night_end);
            let until = if share_end <= set && share_end <= night_end {
                "share"
            } else if set <= night_end {
                "set"
            } else {
                "dawn"
            };
            let seconds = (end - stacking_from.max(now)).max(0.0);
            item.stacked_s += seconds;
            item.stacked_subs = match (item.share, until) {
                (Share::Subs(subs), "share") => u64::from(subs),
                _ => item.stacked_subs + (seconds / exposure).floor() as u64,
            };
            item.failed_at = None;
            first = Some(rule::ExpectedRun {
                item: current.item,
                start: current.started_at,
                stacking_from,
                end,
                until,
            });
            from = end.max(now);
            // As for any run of a panel's that does not fail; one that adds
            // nothing ends no failures.
            let stacks = seconds > 0.0 || report.stacked > 0;
            if let Some(panel) = panels[current.item].filter(|_| stacks) {
                rule::retry(panels, panel.mosaic);
            }
            let broken_off = current.broken_off || room.is_some_and(|at| end >= at.max(now));
            then = panels[current.item]
                .filter(|panel| !panel.hours && !broken_off)
                .map(|panel| panel.mosaic);
        }
        let mut expected = rule::expected_after(items, panels, from, night_end, exposure, then);
        if let Some(first) = first {
            expected.runs.insert(0, first);
        }
        expected
    }
}

struct PlanTask {
    steps: Arc<dyn PlanSteps>,
    clock: Arc<dyn Clock>,
    inner: Arc<Mutex<Option<State>>>,
    store: Option<Arc<store::Store>>,
    stop_flag: Arc<AtomicBool>,
}

impl PlanTask {
    fn save(&self, state: &State) {
        if let Some(store) = &self.store {
            store.checkpoint(Some(state), &*self.steps, self.clock.now());
        }
    }

    fn checkpoint(&self) {
        self.save(self.inner.lock().unwrap().as_ref().unwrap());
    }

    /// The mark, read beside the Stop flag: a set flag becomes the mark here, so
    /// the task sees the Stop as soon as the flag is set.
    fn read_mark(&self, state: &mut State) -> bool {
        if self.stop_flag.load(Ordering::SeqCst) {
            state.stop_marked = true;
        }
        state.stop_marked
    }

    fn stopped(&self) -> bool {
        let mut inner = self.inner.lock().unwrap();
        self.read_mark(inner.as_mut().unwrap())
    }

    async fn finish_requested(&self, late_start: bool) -> bool {
        let request = {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            if self.read_mark(state) {
                Some(("stopped", STOP_MESSAGE.to_string()))
            } else {
                state
                    .stop_rest
                    .map(|_| ("plan_stopped", PLAN_STOPPED_MESSAGE.to_string()))
            }
        };
        if let Some((reason, sentence)) = request {
            self.finish(reason, sentence, late_start && reason == "stopped")
                .await;
            true
        } else {
            false
        }
    }

    /// Read only the run whose id the plan's start answered. Returns its
    /// completion after counting its progress just as for every other run.
    fn read_run(&self, asked: bool) -> Option<Finished> {
        let report = self.steps.run()?;
        let mut inner = self.inner.lock().unwrap();
        let state = inner.as_mut().unwrap();
        let Some(current) = &mut state.current else {
            return None;
        };
        if current.run != report.id {
            return None;
        }
        current.stacking_since = report.stacking_since;
        if report.ended.is_some() {
            let measured = state.measured(&*self.steps);
            let done = state.complete_run(report, asked, measured);
            self.save(state);
            return Some(done);
        }
        None
    }

    /// With no run current, keep the camera's settings in force. After a restart, a
    /// run or a while without the camera, which may come back at settings of its own,
    /// put the kept ones back first, while the plan has a run to go on with.
    async fn see_to_camera(&self) {
        let now = self.clock.now();
        let due = {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            if state.current.is_some() {
                return;
            }
            let Some(at) = state.put_back_at else {
                match self.steps.camera_settings() {
                    Some(settings) => state.camera = Some(settings),
                    None => state.put_back_at = state.camera.is_some().then_some(now),
                }
                return;
            };
            now >= at && !matches!(state.next(&*self.steps, now).0, rule::Next::End)
        };
        if due {
            // Refused, it is tried again: only a run that is due has to have it.
            let _ = self.put_camera_back().await;
        }
    }

    /// Put the kept settings back if they have to be.
    async fn put_camera_back(&self) -> Result<(), String> {
        let kept = {
            let inner = self.inner.lock().unwrap();
            let state = inner.as_ref().unwrap();
            state.put_back_at.and(state.camera.clone())
        };
        let Some(settings) = kept else {
            return Ok(());
        };
        let answer = self.steps.restore_camera_settings(settings).await;
        let again = self.clock.now() + PUT_BACK_RETRY_S;
        self.inner.lock().unwrap().as_mut().unwrap().put_back_at = answer.is_err().then_some(again);
        answer
    }

    fn has_current(&self) -> bool {
        self.inner
            .lock()
            .unwrap()
            .as_ref()
            .unwrap()
            .current
            .is_some()
    }

    fn paused(&self) -> bool {
        self.inner.lock().unwrap().as_ref().unwrap().state == "paused"
    }

    /// The current run's report, only while it has not ended.
    fn current_report(&self) -> Option<RunReport> {
        let report = self.steps.run()?;
        let inner = self.inner.lock().unwrap();
        let current = inner.as_ref()?.current.as_ref()?;
        (current.run == report.id && report.ended.is_none()).then_some(report)
    }

    /// A run in progress: alert a focus pause and go on 300 s after it began;
    /// alert each wait for Track and stop the run after 600 s. Returns true
    /// when a Stop has already finished the plan.
    async fn run_timers(&self, now: f64) -> bool {
        let Some(report) = self.current_report() else {
            return false;
        };
        let name = {
            let inner = self.inner.lock().unwrap();
            let state = inner.as_ref().unwrap();
            let item = state.current.as_ref().unwrap().item;
            state.items[item].request.name.clone()
        };
        if report.state == "focus_pause" {
            let go = {
                let mut inner = self.inner.lock().unwrap();
                let state = inner.as_mut().unwrap();
                match &mut state.focus {
                    None => {
                        state.focus = Some(FocusWait {
                            began: now,
                            answered: false,
                        });
                        state.alerts.push(Alert {
                            kind: "focus_pause".into(),
                            at: now,
                            message: format!(
                                "Focus needs you on {name}: going on anyway in 5 minutes."
                            ),
                        });
                        false
                    }
                    Some(focus) if !focus.answered && now >= focus.began + FOCUS_ANSWER_S => {
                        focus.answered = true;
                        true
                    }
                    _ => false,
                }
            };
            self.checkpoint();
            if go {
                if let Err(words) = self.steps.go_anyway() {
                    // The parts refused: leave the observer a record of it. The
                    // plan answers a pause once (092 FR-014).
                    self.inner
                        .lock()
                        .unwrap()
                        .as_mut()
                        .unwrap()
                        .alerts
                        .push(Alert {
                            kind: "focus_pause".into(),
                            at: now,
                            message: format!("Going on anyway on {name} was refused: {words}."),
                        });
                    self.checkpoint();
                }
                if self.finish_requested(false).await {
                    return true;
                }
            }
        } else {
            self.inner.lock().unwrap().as_mut().unwrap().focus = None;
        }
        let track_failed = {
            let inner = self.inner.lock().unwrap();
            let state = inner.as_ref().unwrap();
            state
                .current
                .as_ref()
                .is_some_and(|current| current.track_failed)
        };
        let waiting =
            !track_failed && report.state == "paused_by_tracker" && !self.steps.track_on();
        let stop = {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            if waiting {
                match state.track_wait {
                    None => {
                        state.track_wait = Some(now);
                        state.alerts.push(Alert {
                            kind: "waiting_for_track".into(),
                            at: now,
                            message: format!(
                                "Track ended on {name}: the run waits for Track. Turn Track on within 10 minutes, or the plan moves on."
                            ),
                        });
                        false
                    }
                    Some(since) if now >= since + TRACK_WAIT_S => {
                        state.track_wait = None;
                        if let Some(current) = state.current.as_mut() {
                            current.track_failed = true;
                        }
                        true
                    }
                    _ => false,
                }
            } else {
                state.track_wait = None;
                false
            }
        };
        self.checkpoint();
        if stop {
            self.steps.stop_run().await;
            if self.finish_requested(false).await {
                return true;
            }
        }
        false
    }

    /// The current run of a mosaic that is not fixed. Its first stacked photo
    /// fixes the grid (101 FR-011). While it has stacked nothing, it is broken
    /// off where the frame no longer lies as the grid was laid, at most three
    /// times without a photo (FR-012). True when a Stop has finished the plan.
    async fn watch_grid(&self) -> bool {
        let Some(report) = self.current_report() else {
            return false;
        };
        let (index, of) = {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            let Some(current) = &state.current else {
                return false;
            };
            let (item, stopping) = (current.item, current.broken_off || current.track_failed);
            if report.stacked > 0 {
                if state.fix_grid(item) {
                    self.save(state);
                }
                return false;
            }
            let panel = state.items[item].request.panel.as_ref();
            let Some(panel) = panel.filter(|panel| !stopping && panel.of.pending()) else {
                return false;
            };
            if state.relaid.get(panel.index) >= Some(&RELAID_TIMES) {
                return false;
            }
            (panel.index, panel.of.clone())
        };
        if !lies_otherwise(&*self.steps, &of) {
            return false;
        }
        {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            state.relaid.resize(state.relaid.len().max(index + 1), 0);
            state.relaid[index] += 1;
            state.current.as_mut().unwrap().broken_off = true;
            self.save(state);
        }
        self.steps.stop_run().await;
        self.finish_requested(false).await
    }

    /// Work out the mosaics' hours where that is due, and say what they keep out.
    fn look(&self, now: f64) {
        let mut inner = self.inner.lock().unwrap();
        let state = inner.as_mut().unwrap();
        state.refresh(&*self.steps, now);
        state.warn(&*self.steps, now);
    }

    /// The current run of a panel held to its mosaic's hours is broken off once
    /// its own cell no longer lies inside the frame, by an angle measured since
    /// the start (101 FR-014). True when a Stop has finished the plan.
    async fn watch_hours(&self, now: f64) -> bool {
        if self.current_report().is_none() {
            return false;
        }
        {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            let measured = state.measured(&*self.steps);
            let Some(current) = &mut state.current else {
                return false;
            };
            if !measured || current.broken_off || current.track_failed {
                return false;
            }
            let item = &state.items[current.item];
            let Some(panel) = item.request.panel.as_ref().filter(|_| item.held) else {
                return false;
            };
            let of = &panel.of;
            let number = panel.number - 1;
            let at = (number % of.columns, number / of.columns);
            let place = of.grid.place(at, (of.columns, of.rows));
            let dec_deg = targets::lookup(&of.name).map_or(0.0, |object| object.dec_deg);
            let lines = grid::lines_deg(of.grid.angle_deg, dec_deg, place);
            let frame = self.steps.frame_arcmin();
            let up = self.steps.frame_up(&item.request.target);
            let out = frame.zip(up).is_some_and(|(frame, up)| {
                !grid::still_holds(frame, of.grid.step_arcmin, up(now) - lines)
            });
            if !out {
                return false;
            }
            current.broken_off = true;
            self.save(state);
        }
        self.steps.stop_run().await;
        self.finish_requested(false).await
    }

    /// The order is asked once as the hours of a mosaic with a fixed grid begin,
    /// and where the first angle measured since the start shows them under way.
    /// The current run is broken off where the order has another target by then
    /// (101 FR-015), and a run of a target that is no panel where something kept
    /// begins (FR-016). True when a Stop has finished the plan.
    async fn watch_order(&self, now: f64) -> bool {
        let Some(report) = self.current_report() else {
            return false;
        };
        {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            // A second on, so that hours worked out anew still hold this time.
            let (asked_to, until) = (state.asked_to, now - 1.0);
            state.asked_to = asked_to.max(until);
            let shown = std::mem::take(&mut state.shown);
            let night_end = state.night.unwrap().end;
            let panels = state.panels();
            let mut items = state.tonight();
            let Some(current) = &mut state.current else {
                return false;
            };
            if current.broken_off || current.track_failed {
                return false;
            }
            // What is kept is taken by the clock, by the hours as they stand for
            // the run's start: worked out then, and again at the first angle
            // measured since the list was started.
            let exposure = exposure_s(&*self.steps);
            let kept = rule::kept_begin(
                &items,
                &panels,
                current.item,
                current.started_at,
                night_end,
                exposure,
            );
            if kept.is_none_or(|at| at > until) {
                let begun = rule::others_hours(&items, &panels, current.item)
                    .any(|(rise, set)| (shown || rise > asked_to) && rise <= until && now < set);
                if !begun {
                    return false;
                }
                add_run(&mut items[current.item], &report, now);
                let taken =
                    rule::takes_over(&items, &panels, current.item, now, night_end, exposure);
                // Nor for a panel of its own mosaic, typed steps and all.
                let own = state.items[current.item].request.panel.as_ref();
                let own = own.map(|panel| panel.index);
                if taken.is_none_or(|other| own.is_some_and(|own| state.items[other].is_of(own))) {
                    return false;
                }
            }
            current.broken_off = true;
            self.save(state);
        }
        self.steps.stop_run().await;
        self.finish_requested(false).await
    }

    /// The breaker: two failed runs in a row pause the plan with Track off;
    /// its retries come every 15 minutes for up to 90 minutes. Returns true
    /// when the plan has finished.
    async fn after_ending(&self, done: Finished) -> bool {
        enum Mode {
            Retry(u32, f64),
            Normal(u64),
        }
        let mode = {
            let inner = self.inner.lock().unwrap();
            let state = inner.as_ref().unwrap();
            if state.state == "paused" {
                Mode::Retry(
                    state.retry,
                    state.paused_at.unwrap_or_else(|| self.clock.now()),
                )
            } else {
                Mode::Normal(state.fail_streak)
            }
        };
        match mode {
            Mode::Retry(k, p) => {
                if done.saved_stack && !done.failed {
                    // A run that saves a stack ends the pause.
                    let mut inner = self.inner.lock().unwrap();
                    let state = inner.as_mut().unwrap();
                    state.state = "running";
                    state.paused_at = None;
                    state.retry = 0;
                    state.next = None;
                    state.message = RUNNING_MESSAGE.into();
                    return false;
                }
                let now = self.clock.now();
                if k >= PAUSE_RETRIES || now >= p + PAUSE_TOTAL_S {
                    self.finish("failing", FAILING_MESSAGE.into(), false).await;
                    return true;
                }
                // Turn Track off again after a retry that saves no stack.
                self.steps.track_off().await;
                if self.finish_requested(false).await {
                    return true;
                }
                // The next retry is the next 15-minute mark from the pause.
                let passed = (((now - p) / PAUSE_STEP_S).ceil() as i64 - 1)
                    .clamp(0, i64::from(PAUSE_RETRIES)) as u32;
                let mut inner = self.inner.lock().unwrap();
                let state = inner.as_mut().unwrap();
                state.retry = state.retry.max(k).max(passed);
                false
            }
            Mode::Normal(streak) => {
                if streak < 2 {
                    return false;
                }
                self.steps.track_off().await;
                if self.finish_requested(false).await {
                    return true;
                }
                let p = self.clock.now();
                let mut inner = self.inner.lock().unwrap();
                let state = inner.as_mut().unwrap();
                state.state = "paused";
                state.paused_at = Some(p);
                state.retry = 0;
                state.next = Some(NextView {
                    at: p + PAUSE_STEP_S,
                });
                state.message = PAUSED_MESSAGE.into();
                state.alerts.push(Alert {
                    kind: "plan_paused".into(),
                    at: p,
                    message: PAUSED_MESSAGE.into(),
                });
                false
            }
        }
    }

    /// One poll while paused: at each 15-minute mark start the run the rule
    /// picks; a mark at which nothing can run counts as a retry with no stack.
    async fn paused_tick(&self, now: f64) -> bool {
        let (next_k, mark, next) = {
            let inner = self.inner.lock().unwrap();
            let state = inner.as_ref().unwrap();
            let p = state.paused_at.unwrap_or(now);
            let next_k = state.retry + 1;
            (
                next_k,
                p + PAUSE_STEP_S * f64::from(next_k),
                state.next(&*self.steps, now).0,
            )
        };
        if next_k > PAUSE_RETRIES {
            self.finish("failing", FAILING_MESSAGE.into(), false).await;
            return true;
        }
        if now < mark {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            state.next = Some(NextView { at: mark });
            return false;
        }
        {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            state.retry = next_k;
        }
        match next {
            rule::Next::Start(start) => self.start_run(start, false).await,
            rule::Next::Wait(_) | rule::Next::End => {
                // Nothing can run at this mark: a retry that saves no stack.
                self.steps.track_off().await;
                if self.finish_requested(false).await {
                    return true;
                }
                if next_k >= PAUSE_RETRIES {
                    self.finish("failing", FAILING_MESSAGE.into(), false).await;
                    return true;
                }
                let mut inner = self.inner.lock().unwrap();
                let state = inner.as_mut().unwrap();
                state.next = Some(NextView {
                    at: mark + PAUSE_STEP_S,
                });
                false
            }
        }
    }

    /// Start the run the rule picked. Returns true when the plan has finished:
    /// a Stop during the start ends it `stopped`, a refusal that lasts `refused`.
    async fn start_run(&self, start: rule::Start, measuring: bool) -> bool {
        let decided = self.clock.now();
        let (target, mosaic) = {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            if state.state != "paused" {
                state.state = "running";
            }
            // What was refused stays said until a try succeeds.
            if state.refusal_until.is_none() {
                state.going_on();
            }
            state.focus = None;
            state.track_wait = None;
            // A mosaic that is not fixed is laid anew before each of its panels
            // (101 FR-010).
            let panel = state.items[start.item].request.panel.as_ref();
            if let Some(index) = panel.map(|panel| panel.index) {
                Plan::lay(&*self.steps, state, self.clock.now(), Some(index));
            }
            let item = &state.items[start.item].request;
            let mosaic = item.panel.as_ref().map(|panel| panel.of.name.clone());
            (item.target.clone(), mosaic)
        };
        let request = RunRequest {
            duration_s: Some(start.duration_s),
            subs: start.subs,
            keep_subs: Some(start.keep_subs),
            mosaic,
        };
        // No run goes on at the settings of a console that has just started.
        let restored = self.put_camera_back().await;
        if self.finish_requested(false).await {
            return true;
        }
        self.see_to_camera().await;
        let now = self.clock.now();
        self.checkpoint();
        let started = match restored {
            Ok(()) => self.steps.start(&target, request).await,
            Err(words) => Err(words),
        };
        match started {
            Ok(run) => {
                {
                    let mut inner = self.inner.lock().unwrap();
                    let state = inner.as_mut().unwrap();
                    state.going_on();
                    // A refused start was no turn of its target's.
                    state.turn += 1;
                    (state.asked_to, state.shown) = (decided, false);
                    let progress = &mut state.items[start.item].progress;
                    let before = (progress.last_start, progress.failed_at);
                    progress.last_start = Some(state.turn);
                    state.current = Some(CurrentView {
                        item: start.item,
                        target,
                        run,
                        stacking_since: None,
                        started_at: now,
                        track_failed: false,
                        broken_off: false,
                        measuring,
                        before,
                    });
                    self.save(state);
                }
                // A start can read its own Stop generation after the console's
                // Stop. Halt that newly started run and Track even though the
                // mark is already set.
                self.finish_requested(true).await
            }
            Err(words) => {
                if self.finish_requested(false).await {
                    return true;
                }
                {
                    let mut inner = self.inner.lock().unwrap();
                    let state = inner.as_mut().unwrap();
                    if state.try_again(&words, self.clock.now()) {
                        self.save(state);
                        return false;
                    }
                }
                self.finish(
                    "refused",
                    format!("The next imaging run was refused: {words}. The imaging plan ended."),
                    false,
                )
                .await;
                true
            }
        }
    }

    async fn run(self) {
        let ending = self.inner.lock().unwrap().as_ref().unwrap().ending.clone();
        if let Some(ending) = ending {
            self.finish(&ending.reason, ending.message.clone(), false)
                .await;
            return;
        }
        loop {
            if self.finish_requested(false).await {
                return;
            }
            let now = self.clock.now();
            let (wait, retrying) = {
                let mut inner = self.inner.lock().unwrap();
                let state = inner.as_mut().unwrap();
                // A refused start's retry wait must not postpone astronomical dawn.
                let wait = state.resume_at.is_some_and(|at| now < at)
                    || (now < state.night.unwrap().end
                        && state.retry_at.is_some_and(|at| now < at));
                let retrying = !wait && state.retry_at.take().is_some();
                if !wait {
                    state.resume_at = None;
                }
                self.save(state);
                (wait, retrying)
            };
            if wait {
                self.see_to_camera().await;
                time::sleep(POLL).await;
                continue;
            }
            let night_end = self
                .inner
                .lock()
                .unwrap()
                .as_ref()
                .unwrap()
                .night
                .unwrap()
                .end;
            if now >= night_end {
                self.finish("night_end", NIGHT_END_MESSAGE.into(), false)
                    .await;
                return;
            }
            if self.has_current() && self.watch_grid().await {
                return;
            }
            self.look(now);
            if self.has_current() && self.watch_hours(now).await {
                return;
            }
            if self.has_current() && self.watch_order(now).await {
                return;
            }
            let finished = self.read_run(false);
            if self.finish_requested(false).await {
                return;
            }
            if let Some(done) = finished.as_ref().filter(|done| done.observer) {
                // A push by hand means someone is at the telescope: nothing moves.
                let (reason, sentence) = if done.reason == "pushed_away" {
                    ("pushed_away", PUSHED_MESSAGE.to_string())
                } else {
                    (
                        "observer",
                        format!(
                            "The imaging run ended {}, which the imaging plan did not ask for: the imaging plan ended.",
                            done.reason
                        ),
                    )
                };
                self.finish(reason, sentence, false).await;
                return;
            }
            if self.has_current() && self.run_timers(now).await {
                return;
            }
            // A run broken off with no stack is not judged (101 FR-017), and the
            // next one starts at once, also while the plan is paused (FR-012).
            let broken_off = finished.as_ref().is_some_and(|done| done.broken_off);
            let judged =
                |done: &Finished| !done.unmeasured && (done.saved_stack || !done.broken_off);
            if let Some(done) = finished.filter(judged) {
                if self.after_ending(done).await {
                    return;
                }
            }
            if !self.has_current() {
                self.look(now);
                // A move that went wrong is tried once more before the rule
                // picks among all.
                let second = self
                    .inner
                    .lock()
                    .unwrap()
                    .as_mut()
                    .unwrap()
                    .try_once_more(&*self.steps, now);
                if let Some((start, measuring)) = second {
                    // Refused, it waits its minute like any start.
                    if self.start_run(start, measuring).await {
                        return;
                    }
                    self.see_to_camera().await;
                    self.checkpoint();
                    time::sleep(POLL).await;
                    continue;
                }
                let (next, measuring) = self
                    .inner
                    .lock()
                    .unwrap()
                    .as_ref()
                    .unwrap()
                    .next(&*self.steps, now);
                let at_once = retrying || broken_off;
                if self.paused() && !(at_once && matches!(next, rule::Next::Start(_))) {
                    if broken_off {
                        // Nothing takes the run's place: the pause has Track off.
                        self.steps.track_off().await;
                        if self.finish_requested(false).await {
                            return;
                        }
                    }
                    if retrying {
                        // Nothing is left to try before the pause's next mark.
                        self.inner.lock().unwrap().as_mut().unwrap().going_on();
                    }
                    if self.paused_tick(now).await {
                        return;
                    }
                } else {
                    match next {
                        rule::Next::Start(start) => {
                            if self.start_run(start, measuring).await {
                                return;
                            }
                        }
                        rule::Next::Wait(at) => {
                            let mut inner = self.inner.lock().unwrap();
                            inner.as_mut().unwrap().waiting(at, now);
                        }
                        rule::Next::End => {
                            self.finish("done", DONE_MESSAGE.into(), false).await;
                            return;
                        }
                    }
                }
            }
            self.see_to_camera().await;
            self.checkpoint();
            time::sleep(POLL).await;
        }
    }

    async fn finish(&self, reason: &str, sentence: String, late_start: bool) {
        let ending = {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            self.read_mark(state);
            state.begin_ending(reason, sentence, self.clock.now());
            state.begun = true;
            self.save(state);
            state.ending.clone().unwrap()
        };
        let mut pushed = self
            .read_run(true)
            .is_some_and(|done| done.reason == "pushed_away");
        if late_start || self.has_current() {
            // Bound the stop call and save together. A console Stop already
            // stopped an established run; only a start answering after the Stop
            // needs an additional stop_run and Track off.
            let deadline = time::Instant::now() + Duration::from_secs(30);
            if late_start || !self.stopped() {
                let _ = time::timeout_at(deadline, self.steps.stop_run()).await;
            }
            if late_start {
                // The save timeout must never swallow this stop: Track can
                // have started after the observer's original Stop.
                self.steps.track_off().await;
            }
            loop {
                pushed |= self
                    .read_run(true)
                    .is_some_and(|done| done.reason == "pushed_away");
                if !self.has_current() {
                    break;
                }
                self.checkpoint();
                if time::timeout_at(deadline, time::sleep(POLL)).await.is_err() {
                    break;
                }
            }
            pushed |= self
                .read_run(true)
                .is_some_and(|done| done.reason == "pushed_away");
            if self.has_current() {
                self.count_unended_run();
            }
        }
        // A push read before the rest step, with no console Stop, cancels the
        // rest of an ending set to rest, asked or not (D3 (a)).
        let ending = if pushed && !self.stopped() {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            state.push_cancels_rest();
            self.save(state);
            state.ending.clone().unwrap()
        } else {
            ending
        };
        let reason = ending.reason.as_str();
        let sentence = if reason == "pushed_away" {
            PUSHED_MESSAGE.to_string()
        } else {
            ending.message.clone()
        };
        let plan = EndPlan::decide(reason, ending.rest);
        if !ending.track_off && !self.stopped() {
            self.steps.track_off().await;
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            state.ending.as_mut().unwrap().track_off = true;
            self.save(state);
        }
        // Read the generation BEFORE the mark: a Stop between this check and
        // rest is then refused by rest_since, including while it awaits axes.
        let since = self.steps.stop_count();
        let outcome = if ending.rest_done {
            ending.outcome.clone().unwrap_or(if ending.rested {
                RestOutcome::Made
            } else {
                RestOutcome::Skipped
            })
        } else {
            let outcome = match plan {
                EndPlan::Stopped => RestOutcome::Stopped,
                EndPlan::StopNoRest => RestOutcome::StopNoRest,
                EndPlan::NoRest => RestOutcome::NoRestChosen,
                EndPlan::Pushed => RestOutcome::Pushed,
                EndPlan::Rest if self.stopped() => RestOutcome::Skipped,
                EndPlan::Rest => {
                    let (alt, az) = (self.steps.lowest_alt_deg(), self.steps.rest_az_deg());
                    match self.reading_wind(self.steps.rest(since, alt, az)).await {
                        Ok(()) => RestOutcome::Made,
                        Err(words) => RestOutcome::Failed(words),
                    }
                }
            };
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            let ending = state.ending.as_mut().unwrap();
            ending.rest_done = true;
            ending.rested = matches!(outcome, RestOutcome::Made);
            ending.outcome = Some(outcome.clone());
            self.save(state);
            outcome
        };
        let cooler_asked = !matches!(plan, EndPlan::StopNoRest) || self.stopped();
        let mut cooler_failure = ending.cooler_failure.clone();
        if cooler_asked && !ending.cooler_off {
            cooler_failure = self.turn_cooler_off().await;
        }
        if !self.record_end(reason, &sentence, &outcome, cooler_failure, cooler_asked) {
            // A Stop can arrive between a no-rest ending's cooler check and
            // committing `ended`. The state lock makes that final mark count.
            let cooler_failure = self.turn_cooler_off().await;
            self.record_end(reason, &sentence, &outcome, cooler_failure, true);
        }
        self.cooler_later().await;
    }

    /// Await a move of the end steps, still reading the wind every poll
    /// (077 FR-034): a restart during the move hands back the last one written.
    async fn reading_wind<T>(&self, moving: impl Future<Output = T>) -> T {
        let mut moving = std::pin::pin!(moving);
        loop {
            match time::timeout(POLL, moving.as_mut()).await {
                Ok(answer) => return answer,
                Err(_) => self.checkpoint(),
            }
        }
    }

    /// A run still current 30 s after it was stopped is counted as a restart counts
    /// an interrupted run: one run, not failed, its stacking since `stacking_since`
    /// and its stacked subs now. It is never read again, and a `run_not_ended`
    /// alert names it before the end steps go on (092 FR-010).
    fn count_unended_run(&self) {
        let report = self.steps.run();
        let now = self.clock.now();
        let mut inner = self.inner.lock().unwrap();
        let state = inner.as_mut().unwrap();
        let Some(current) = state.current.take() else {
            return;
        };
        let report = report.filter(|report| report.id == current.run);
        let since = report
            .as_ref()
            .and_then(|report| report.stacking_since)
            .or(current.stacking_since);
        let through = report
            .as_ref()
            .and_then(|report| report.ended.as_ref())
            .map_or(now, |end| end.at);
        let stacked = report.map_or(0, |report| report.stacked);
        if stacked > 0 {
            state.fix_grid(current.item);
        }
        let unmeasured = current.measuring && !state.measured(&*self.steps);
        state.worked = None;
        let item = &mut state.items[current.item];
        item.progress.stacked_s += since.map_or(0.0, |since| (through - since).max(0.0));
        item.progress.stacked_subs += stacked;
        item.progress.failed_at = None;
        if !unmeasured {
            item.runs += 1;
            item.cut_runs.push(current.run);
        }
        let name = item.request.name.clone();
        state.focus = None;
        state.track_wait = None;
        state.alerts.push(Alert {
            kind: "run_not_ended".into(),
            at: now,
            message: format!(
                "The imaging run on {name} had not ended 30 s after it was stopped: the plan counted it and went on."
            ),
        });
        self.save(state);
    }

    /// Turn the cooler off and write down whether it is, answering the failure's words.
    async fn turn_cooler_off(&self) -> Option<String> {
        let known = self.inner.lock().unwrap().as_ref().unwrap().camera.clone();
        let failure = self.steps.cooler_off(known).await.err();
        let mut inner = self.inner.lock().unwrap();
        let state = inner.as_mut().unwrap();
        let ending = state.ending.as_mut().unwrap();
        ending.cooler_off = failure.is_none();
        ending.cooler_failure = failure.clone();
        self.save(state);
        failure
    }

    /// Once the plan is over, ask a cooler that is still on again every minute until
    /// it is off: with the link or the camera away nobody could tell it. It is let be
    /// once somebody has switched it, photographs again or has started a list.
    async fn cooler_later(&self) {
        // The list's last run may still be saving, and holds the camera meanwhile.
        let own = self.steps.run().map(|run| run.id);
        let known = {
            let inner = self.inner.lock().unwrap();
            let Some(state) = inner.as_ref().filter(|state| state.cooler_due()) else {
                return;
            };
            state.camera.clone()
        };
        loop {
            time::sleep(Duration::from_secs_f64(COOLER_RETRY_S)).await;
            if self
                .inner
                .lock()
                .unwrap()
                .as_ref()
                .is_some_and(State::active)
            {
                return;
            }
            let run = self.steps.run().filter(|run| run.ended.is_none());
            let answer = match run {
                Some(run) if Some(&run.id) == own.as_ref() => continue,
                Some(_) => Ok(false),
                None => self.steps.cooler_off_later(known.clone()).await,
            };
            if let Ok(off) = answer {
                self.settle_cooler(off);
                return;
            }
        }
    }

    /// Nothing is left to do about the cooler; `off` corrects what the ending said.
    fn settle_cooler(&self, off: bool) {
        let at = self.clock.now();
        let mut inner = self.inner.lock().unwrap();
        // The list may have been replaced or cleared meanwhile.
        let Some(state) = inner.as_mut().filter(|state| state.cooler_due()) else {
            return;
        };
        let ending = state.ending.as_mut().unwrap();
        ending.cooler_off = true;
        if off {
            let failure = ending.cooler_failure.take().unwrap_or_default();
            if let Some(ended) = &mut state.ended {
                ended.message = without_cooler_failure(&ended.message, &failure);
                state.message = ended.message.clone();
            }
            state.alerts.push(Alert {
                kind: "cooler_off".into(),
                at,
                message: COOLER_OFF_MESSAGE.into(),
            });
        }
        self.save(state);
    }

    /// Commit the ending under the same lock that marks Stop. False asks the
    /// caller to turn the cooler off before releasing the plan's active state.
    fn record_end(
        &self,
        reason: &str,
        sentence: &str,
        outcome: &RestOutcome,
        cooler_failure: Option<String>,
        cooler_asked: bool,
    ) -> bool {
        let at = self.clock.now();
        let mut inner = self.inner.lock().unwrap();
        let state = inner.as_mut().unwrap();
        let stopped = self.read_mark(state);
        if stopped && !cooler_asked {
            return false;
        }
        let rested = matches!(outcome, RestOutcome::Made) && !stopped;
        let message = ending_message(
            sentence,
            outcome,
            cooler_failure.as_deref(),
            stopped,
            self.steps.rest_az_deg(),
            self.steps.lowest_alt_deg(),
        );
        let rest_failed = match (outcome, stopped) {
            (RestOutcome::Failed(words), false) => Some(format!(
                "The rest move failed: {words}. Cap the tube before sunrise.{}",
                cooler_sentence(cooler_failure.as_deref())
            )),
            _ => None,
        };
        state.state = "ended";
        state.message = message.clone();
        state.current = None;
        state.ended = Some(Ended {
            reason: reason.into(),
            at,
            message: message.clone(),
            rested,
            cooler_due: false,
        });
        state.alerts.push(Alert {
            kind: "plan_ended".into(),
            at,
            message,
        });
        if let Some(words) = rest_failed {
            state.alerts.push(Alert {
                kind: "rest_failed".into(),
                at,
                message: words,
            });
        }
        self.save(state);
        true
    }
}

/// An ending's message (FR-023): its own sentence, then where the telescope
/// is and the cooler's state after the end steps. `rest_az_deg` is the
/// direction the rest aims, 0 for due north and 180 for due south.
fn ending_message(
    sentence: &str,
    outcome: &RestOutcome,
    cooler_failure: Option<&str>,
    stopped: bool,
    rest_az_deg: f64,
    lowest_alt_deg: f64,
) -> String {
    if matches!(outcome, RestOutcome::Stopped) {
        return STOP_MESSAGE.into();
    }
    if stopped {
        return format!("{sentence} Cap the tube before sunrise.");
    }
    let cooler = cooler_sentence(cooler_failure);
    match outcome {
        RestOutcome::Made => {
            let direction = if rest_az_deg == 0.0 { "north" } else { "south" };
            match cooler_failure {
                Some(words) => format!(
                    "{sentence} The telescope rests due {direction} at {lowest_alt_deg}°; the cooler could not be turned off: {words}."
                ),
                None => format!(
                    "{sentence} The telescope rests due {direction} at {lowest_alt_deg}°, with the cooler off."
                ),
            }
        }
        RestOutcome::Failed(words) => format!(
            "{sentence} The rest move failed: {words}. Cap the tube before sunrise.{cooler}"
        ),
        RestOutcome::StopNoRest => format!(
            "{sentence} Track is off; the telescope was not moved. Cap the tube before sunrise."
        ),
        RestOutcome::Pushed => {
            format!("{sentence} It has not been rested: cap it before sunrise.{cooler}")
        }
        // With the cooler failed only Track is known off, as the plan's own stop says.
        RestOutcome::NoRestChosen if cooler_failure.is_some() => format!(
            "{sentence} The plan was set not to rest the telescope: Track is off; the telescope was not moved. Cap the tube before sunrise.{cooler}"
        ),
        RestOutcome::NoRestChosen => format!(
            "{sentence} The plan was set not to rest the telescope: Track and the cooler are off, and the telescope was not moved. Cap the tube before sunrise."
        ),
        RestOutcome::Skipped | RestOutcome::Stopped => {
            format!("{sentence} Cap the tube before sunrise.")
        }
    }
}

/// An ending's message once the cooler that `words` were about is off after all.
fn without_cooler_failure(message: &str, words: &str) -> String {
    message
        .replace(
            &format!("; the cooler could not be turned off: {words}."),
            ", with the cooler off.",
        )
        .replace(&cooler_sentence(Some(words)), "")
}

/// The cooler's failure as an ending's last sentence, with its leading space.
fn cooler_sentence(failure: Option<&str>) -> String {
    failure
        .map(|words| format!(" The cooler could not be turned off: {words}."))
        .unwrap_or_default()
}

/// What the end steps do about the rest, decided as they begin.
#[derive(Clone, Copy, PartialEq)]
enum EndPlan {
    /// The console's Stop: no rest, only the cooler off.
    Stopped,
    /// Rest the telescope, then turn the cooler off.
    Rest,
    /// The plan's own stop with `rest` false: nothing after Track off.
    StopNoRest,
    /// `rest_at_end` is false: Track and the cooler off, nothing moved.
    NoRest,
    /// A push by hand: Track and the cooler off and nothing moved, whatever
    /// `rest_at_end` says.
    Pushed,
}

impl EndPlan {
    /// The one condition on the rest move, decided when the end steps begin
    /// (FR-038): the console's Stop and a push by hand move nothing, the
    /// plan's own stop follows its own `rest` whatever `rest_at_end` says, and
    /// every other ending follows the choice read when the ending began.
    fn decide(reason: &str, rest: bool) -> Self {
        match (reason, rest) {
            ("stopped", _) => Self::Stopped,
            ("pushed_away", _) => Self::Pushed,
            (_, true) => Self::Rest,
            ("plan_stopped", false) => Self::StopNoRest,
            (_, false) => Self::NoRest,
        }
    }
}

/// What the rest step did, for the ending's words.
#[derive(Clone, Serialize, Deserialize)]
enum RestOutcome {
    Made,
    Failed(String),
    Stopped,
    StopNoRest,
    Skipped,
    NoRestChosen,
    Pushed,
}
