//! Versioned, atomic checkpoints of an imaging plan. Progress here excludes the
//! current run; recovery transfers that snapshot to its item exactly once.

use std::{
    fs::{self, OpenOptions},
    io,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use super::{
    grid::Grid,
    mosaic::{Given, Mosaic, Panel},
    Again, Alert, Ended, Item, NextView, NightView, Nights, PlanItem, PlanSteps, RestOutcome,
    Share, State,
};

const FORMAT: &str = "imaging-plan/1";
const CHECKPOINT_S: f64 = 60.0;

/// End-step decisions and acknowledgements are saved before the next step.
#[derive(Clone, Serialize, Deserialize)]
pub(super) struct Ending {
    pub reason: String,
    pub at: f64,
    pub message: String,
    pub rested: bool,
    pub rest: bool,
    pub track_off: bool,
    pub rest_done: bool,
    pub cooler_off: bool,
    #[serde(default)]
    pub outcome: Option<RestOutcome>,
    #[serde(default)]
    pub cooler_failure: Option<String>,
}

impl Ending {
    pub fn new(reason: &str, message: String, rest: bool, at: f64) -> Self {
        Self {
            reason: reason.into(),
            at,
            message,
            rest,
            rested: false,
            track_off: false,
            rest_done: false,
            cooler_off: false,
            outcome: None,
            cooler_failure: None,
        }
    }

    fn ended(&self) -> Ended {
        Ended {
            reason: self.reason.clone(),
            at: self.at,
            message: self.message.clone(),
            rested: self.rested,
            cooler_due: false,
        }
    }
}

#[derive(Clone, Serialize, Deserialize)]
struct SavedItem {
    target: String,
    name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    duration_s: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    until_set: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    subs: Option<u32>,
    keep_subs: bool,
    spans: Vec<(f64, f64)>,
    stacked_s: f64,
    stacked_subs: u64,
    runs: u64,
    failures: u64,
    last_start: Option<u64>,
    failed_at: Option<u64>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    saved_runs: Vec<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    cut_runs: Vec<String>,
    /// The panel of one of the record's mosaics that this item is.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    panel: Option<SavedPanel>,
    /// From when on a run that ended `too_low` has closed it for the night.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    closed: Option<f64>,
    /// A panel's nights and its light before this one, and the night the rest
    /// belongs to (101 FR-021).
    #[serde(default, skip_serializing_if = "is_first")]
    nights: Nights,
}

fn is_first(nights: &Nights) -> bool {
    *nights == Nights::default()
}

#[derive(Clone, Copy, Serialize, Deserialize)]
struct SavedPanel {
    mosaic: usize,
    number: u32,
}

/// Where a mosaic's panels lie, what its request said of that, and the times
/// its grid was laid for (101 FR-009).
#[derive(Clone, Copy, Serialize, Deserialize)]
struct SavedGrid {
    grid: Grid,
    given: Given,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    laid_for: Option<(f64, f64)>,
    /// How often it was laid anew during a run, without a stacked photo.
    #[serde(default, skip_serializing_if = "is_zero")]
    relaid: u32,
    /// How many of its runs in a row have failed (101 FR-015).
    #[serde(default, skip_serializing_if = "is_zero")]
    failed_in_row: u32,
}

fn is_unused(again: &Again) -> bool {
    *again == Again::Unused
}

fn is_zero(count: &u32) -> bool {
    *count == 0
}

impl SavedItem {
    fn capture(item: &Item) -> Self {
        let view = item.view();
        Self {
            target: view.target,
            name: view.name,
            duration_s: view.duration_s,
            until_set: view.until_set,
            subs: view.subs,
            keep_subs: view.keep_subs,
            spans: item.progress.spans.clone(),
            stacked_s: view.stacked_s,
            stacked_subs: view.stacked_subs,
            runs: view.runs,
            failures: view.failures,
            last_start: item.progress.last_start,
            failed_at: item.progress.failed_at,
            saved_runs: view.saved_runs,
            cut_runs: view.cut_runs,
            panel: item.request.panel.as_ref().map(|panel| SavedPanel {
                mosaic: panel.index,
                number: panel.number,
            }),
            closed: item.closed,
            nights: item.nights,
        }
    }

    fn restore(self, mosaics: &[Arc<Mosaic>]) -> io::Result<Item> {
        let share = match (self.duration_s, self.until_set, self.subs) {
            (Some(s), None, None) if (300.0..=43_200.0).contains(&s) => Share::Time(s),
            (None, Some(true), None) => Share::UntilSet,
            (None, None, Some(n)) if (1..=100_000).contains(&n) => Share::Subs(n),
            _ => return Err(invalid("invalid imaging plan share")),
        };
        let panel = self.panel.map(|saved| {
            mosaics
                .get(saved.mosaic)
                .map(|of| Panel {
                    of: of.clone(),
                    index: saved.mosaic,
                    number: saved.number,
                })
                .ok_or_else(|| invalid("invalid imaging plan panel"))
        });
        let mut item = Item::new(PlanItem {
            target: self.target,
            name: self.name,
            share,
            keep_subs: self.keep_subs,
            panel: panel.transpose()?,
        });
        item.progress.spans = self.spans;
        item.progress.stacked_s = self.stacked_s;
        item.progress.stacked_subs = self.stacked_subs;
        item.progress.last_start = self.last_start;
        item.progress.failed_at = self.failed_at;
        item.runs = self.runs;
        item.failures = self.failures;
        item.saved_runs = self.saved_runs;
        item.cut_runs = self.cut_runs;
        item.closed = self.closed;
        item.nights = self.nights;
        Ok(item)
    }
}

#[derive(Clone, Serialize, Deserialize)]
pub(super) struct Current {
    item: usize,
    stacking_since: Option<f64>,
    stacked_s: f64,
    stacked_subs: u64,
    #[serde(default)]
    run: String,
    /// It was started only to measure the angle.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    measuring: bool,
}

#[derive(Clone, Serialize, Deserialize)]
pub(super) struct Record {
    format: String,
    state: String,
    items: Vec<SavedItem>,
    /// The request of each mosaic among the items, as the view gives it.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    mosaics: Vec<Value>,
    /// The grid of each of them, in turn; absent from an older file.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    grids: Vec<SavedGrid>,
    rest_at_end: bool,
    stop_marked: bool,
    stop_rest: Option<bool>,
    night: Option<NightView>,
    turn: u64,
    alerts: Vec<Alert>,
    ended: Option<Ending>,
    paused_at: Option<f64>,
    fail_streak: u64,
    /// Whether the try after a `mount_failed` run has been made; absent from
    /// an older file, which has made none.
    #[serde(default, skip_serializing_if = "is_unused")]
    again: Again,
    retry: u32,
    by: Option<String>,
    next: Option<NextView>,
    message: String,
    current: Option<Current>,
    pub wind: Option<Value>,
    /// The camera's settings the runs go on with, as the parts gave them.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    camera_settings: Option<Value>,
    /// When the list was last started or carried on (101 FR-013).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    started_at: Option<f64>,
    /// The earliest next start only to measure.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    measure_after: Option<f64>,
    /// The mosaics whose alert this start has had.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    warned: Vec<usize>,
}

impl Record {
    fn capture(state: &State, steps: &dyn PlanSteps, now: f64) -> Self {
        let current = state.current.as_ref().map(|current| {
            let report = steps.run().filter(|report| report.id == current.run);
            let since = report
                .as_ref()
                .and_then(|r| r.stacking_since)
                .or(current.stacking_since);
            let through = report
                .as_ref()
                .and_then(|r| r.ended.as_ref())
                .map_or(now, |end| end.at);
            Current {
                item: current.item,
                stacking_since: since,
                stacked_s: since.map_or(0.0, |since| (through - since).max(0.0)),
                stacked_subs: report.map_or(0, |r| r.stacked),
                run: current.run.clone(),
                measuring: current.measuring,
            }
        });
        let mut ended = state.ending.clone();
        if let (Some(saved), Some(end)) = (&mut ended, &state.ended) {
            saved.at = end.at;
            saved.message = end.message.clone();
            saved.rested = end.rested;
        }
        let mosaics = super::mosaics(&state.items);
        Self {
            format: FORMAT.into(),
            state: state.state.into(),
            items: state.items.iter().map(SavedItem::capture).collect(),
            mosaics: mosaics.iter().map(|mosaic| mosaic.request()).collect(),
            grids: mosaics
                .iter()
                .enumerate()
                .map(|(index, mosaic)| SavedGrid {
                    grid: mosaic.grid,
                    given: mosaic.given,
                    laid_for: mosaic.laid_for,
                    relaid: state.relaid.get(index).copied().unwrap_or(0),
                    failed_in_row: state.failed_in_row.get(index).copied().unwrap_or(0),
                })
                .collect(),
            rest_at_end: state.rest_at_end,
            stop_marked: state.stop_marked,
            stop_rest: state.stop_rest,
            night: state.night.map(NightView::from),
            turn: state.turn,
            alerts: state.alerts.clone(),
            ended,
            paused_at: state.paused_at,
            fail_streak: state.fail_streak,
            again: state.again,
            retry: state.retry,
            by: state.by.map(str::to_string),
            next: state.next,
            message: state.message.clone(),
            current,
            wind: steps.wind(),
            camera_settings: state.camera.clone(),
            started_at: state.started_at,
            measure_after: state.measure_after,
            warned: state.warned.clone(),
        }
    }

    pub fn restore(self) -> io::Result<State> {
        if self.format != FORMAT {
            return Err(invalid("unknown imaging plan format"));
        }
        let status = match self.state.as_str() {
            "ready" => "ready",
            "waiting" => "waiting",
            "running" => "running",
            "paused" => "paused",
            "resting" => "resting",
            "ended" => "ended",
            _ => return Err(invalid("unknown imaging plan state")),
        };
        if !self.grids.is_empty() && self.grids.len() != self.mosaics.len() {
            return Err(invalid("invalid imaging plan mosaic"));
        }
        let mosaics = self
            .mosaics
            .iter()
            .enumerate()
            .map(|(index, request)| restore_mosaic(request, self.grids.get(index)))
            .collect::<io::Result<Vec<_>>>()?;
        let mut state = State::new(Vec::new());
        state.state = status;
        state.items = self
            .items
            .into_iter()
            .map(|item| item.restore(&mosaics))
            .collect::<io::Result<_>>()?;
        state.rest_at_end = self.rest_at_end;
        state.stop_marked = self.stop_marked;
        state.stop_rest = self.stop_rest;
        state.night = self.night.map(|night| super::rule::Night {
            end: night.end,
            sunrise: night.sunrise,
        });
        // An older file names no night for a panel's light: it is of the list's.
        let night = state.night.map(|night| night.end);
        for item in state
            .items
            .iter_mut()
            .filter(|item| item.request.panel.is_some())
        {
            item.nights.end = item.nights.end.or(night);
        }
        state.turn = self.turn;
        state.relaid = self.grids.iter().map(|saved| saved.relaid).collect();
        state.failed_in_row = self.grids.iter().map(|saved| saved.failed_in_row).collect();
        state.alerts = self.alerts;
        state.ending = self.ended;
        state.paused_at = self.paused_at;
        state.fail_streak = self.fail_streak;
        state.again = self.again;
        state.retry = self.retry;
        state.camera = self.camera_settings;
        state.started_at = self.started_at;
        state.measure_after = self.measure_after;
        state.warned = self.warned;
        state.by = match self.by.as_deref() {
            Some("page") => Some("page"),
            Some("mcp") => Some("mcp"),
            Some("plan") => Some("plan"),
            None => None,
            _ => return Err(invalid("unknown imaging plan caller")),
        };
        state.next = self.next;
        state.message = self.message;
        if state.items.is_empty()
            || (state.active() && state.night.is_none())
            || (matches!(status, "resting" | "ended") && state.ending.is_none())
        {
            return Err(invalid("incomplete imaging plan record"));
        }
        if status == "ended" {
            state.ended = state.ending.as_ref().map(Ending::ended);
        }
        // An interrupted run counts once, without judging its missing ending.
        if state.active() {
            if let Some(current) = self.current {
                let item = state
                    .items
                    .get_mut(current.item)
                    .ok_or_else(|| invalid("invalid current imaging plan item"))?;
                item.progress.stacked_s += current.stacked_s;
                item.progress.stacked_subs += current.stacked_subs;
                item.progress.failed_at = None;
                // A look that stacked nothing was no run of its panel's.
                if !current.measuring || current.stacked_subs > 0 {
                    item.runs += 1;
                    // An older file names no run.
                    if !current.run.is_empty() {
                        item.cut_runs.push(current.run);
                    }
                }
            }
        }
        // A photo stacked before the restart fixes its mosaic's grid (101 FR-011).
        for item in 0..state.items.len() {
            if state.items[item].progress.stacked_subs > 0 {
                state.fix_grid(item);
            }
        }
        Ok(state)
    }
}

/// A mosaic's saved request, read as the plan reads any request, with the grid
/// kept beside it. An older file keeps none, and its request says all of it: a
/// step both ways, north up, fixed.
fn restore_mosaic(request: &Value, saved: Option<&SavedGrid>) -> io::Result<Arc<Mosaic>> {
    let bad = || invalid("invalid imaging plan mosaic");
    let mut request = request.clone();
    // A grid that is not fixed stands in no request, and the plan reads none
    // without it: any grid serves, as the kept one takes its place.
    if saved.is_some_and(|saved| saved.given == Given::Neither) {
        request
            .get_mut("mosaic")
            .and_then(Value::as_object_mut)
            .ok_or_else(bad)?
            .insert("grid".into(), json!({"angle_deg":0,"step_arcmin":[1,1]}));
    }
    let of = super::validate(&json!({ "items": [request] }))
        .ok()
        .and_then(|items| items.into_iter().next()?.panel)
        .map(|panel| panel.of)
        .ok_or_else(bad)?;
    Ok(match saved {
        Some(saved) => Arc::new(Mosaic {
            given: saved.given,
            grid: saved.grid,
            laid_for: saved.laid_for,
            ..Arc::unwrap_or_clone(of)
        }),
        None => of,
    })
}

struct Checkpoint {
    signature: Vec<u8>,
    wind: Option<Value>,
    at: f64,
}

pub(super) struct Store {
    path: PathBuf,
    last: Mutex<Option<Checkpoint>>,
}

impl Store {
    pub fn new(path: &Path) -> Self {
        Self {
            path: path.into(),
            last: Mutex::new(None),
        }
    }

    pub fn load(&self) -> io::Result<Option<Record>> {
        match fs::read(&self.path) {
            Ok(bytes) => serde_json::from_slice(&bytes)
                .map(Some)
                .map_err(io::Error::other),
            Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
            Err(error) => Err(error),
        }
    }

    /// Called under the plan's state lock, including the synchronous Stop mark.
    pub fn checkpoint(&self, state: Option<&State>, steps: &dyn PlanSteps, now: f64) {
        if let Err(error) = self.write(state, steps, now) {
            eprintln!(
                "could not save imaging plan {}: {error}",
                self.path.display()
            );
        }
    }

    fn write(&self, state: Option<&State>, steps: &dyn PlanSteps, now: f64) -> io::Result<()> {
        let mut last = self.last.lock().unwrap();
        let Some(state) = state else {
            match fs::remove_file(&self.path) {
                Ok(()) => {}
                Err(error) if error.kind() == io::ErrorKind::NotFound => {}
                Err(error) => return Err(error),
            }
            *last = None;
            return Ok(());
        };
        let record = Record::capture(state, steps, now);
        // Live progress does not itself force a write every second. A new run,
        // stacking beginning, and every other state change still do.
        let mut stable = record.clone();
        stable.wind = None;
        if let Some(current) = &mut stable.current {
            current.stacked_s = 0.0;
            current.stacked_subs = 0;
        }
        let signature = serde_json::to_vec(&stable).map_err(io::Error::other)?;
        if last.as_ref().is_some_and(|last| {
            last.signature == signature
                && !wind_changed(&last.wind, &record.wind)
                && (record.current.is_none() || now - last.at < CHECKPOINT_S)
        }) {
            return Ok(());
        }
        self.atomic_write(&record)?;
        *last = Some(Checkpoint {
            signature,
            wind: record.wind,
            at: now,
        });
        Ok(())
    }

    fn atomic_write(&self, record: &Record) -> io::Result<()> {
        if let Some(parent) = self
            .path
            .parent()
            .filter(|path| !path.as_os_str().is_empty())
        {
            fs::create_dir_all(parent)?;
        }
        let temporary = self.path.with_added_extension("tmp");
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
        serde_json::to_writer(&file, record).map_err(io::Error::other)?;
        file.sync_all()?;
        fs::rename(temporary, &self.path)
    }
}

fn wind_changed(before: &Option<Value>, after: &Option<Value>) -> bool {
    match (
        before.as_ref().and_then(|v| v["travel_deg"].as_f64()),
        after.as_ref().and_then(|v| v["travel_deg"].as_f64()),
    ) {
        (Some(a), Some(b)) => (b - a).abs() >= 45.0,
        _ => before != after,
    }
}

fn invalid(message: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, message)
}
