//! One imaging plan over the parts the console hands it, using one rule to choose
//! each run and ending with Track off, the telescope rested and the cooler off.

pub mod console;
pub mod rule;
pub mod script;

pub use super::run::{By, RunRequest, StepFuture};
pub use rule::Share;

use std::{
    sync::{Arc, Mutex},
    time::Duration,
};

use serde::Serialize;
use serde_json::Value;
use tokio::{task::JoinHandle, time};

use super::Refusal;
use crate::{session::Clock, targets};

/// How often the plan reads its run and asks the rule.
pub const POLL: Duration = Duration::from_secs(1);

/// One validated imaging target, named as an imaging run names it.
#[derive(Clone, Debug, PartialEq)]
pub struct PlanItem {
    /// Catalog id or planet's name, kept as typed for lookup and calls.
    pub target: String,
    /// Messier id when present, otherwise the catalog id.
    pub name: String,
    /// Its requested share of the night.
    pub share: Share,
    /// Whether its runs keep their subs after saving the stack.
    pub keep_subs: bool,
}

/// Validate the body's keys, then each item's keys, target and share, in order.
/// An empty list is accepted as a request to clear the imaging plan.
pub fn validate(body: &Value) -> Result<Vec<PlanItem>, String> {
    const ITEMS: &str = "items must be a list of at most 20 targets";
    const TARGET: &str = "target must be a catalog id or a planet's name";
    const SHARE: &str = "each item takes one of duration_s, until_set or subs";
    const DURATION: &str = "duration_s must be from 300 to 43200";
    const SUBS: &str = "subs must be from 1 to 100000";

    let body = body.as_object().ok_or(ITEMS)?;
    for key in body.keys() {
        if key != "items" {
            return Err(format!("unknown key {key}"));
        }
    }
    let items = body
        .get("items")
        .and_then(Value::as_array)
        .filter(|items| items.len() <= 20)
        .ok_or(ITEMS)?;
    items
        .iter()
        .map(|item| {
            let item = item.as_object().ok_or("each item must be an object")?;
            for key in item.keys() {
                if !matches!(
                    key.as_str(),
                    "target" | "duration_s" | "until_set" | "subs" | "keep_subs"
                ) {
                    return Err(format!("unknown key {key}"));
                }
            }
            let typed = item.get("target").and_then(Value::as_str).ok_or(TARGET)?;
            let target = targets::find(typed).ok_or_else(|| format!("unknown target {typed:?}"))?;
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
            Ok(PlanItem {
                target: typed.to_string(),
                name: target.messier.clone().unwrap_or_else(|| target.id.clone()),
                share,
                keep_subs,
            })
        })
        .collect()
}

/// The console's parts. Tests supply the same contract through `script`.
pub trait PlanSteps: Send + Sync {
    fn night(&self, now: f64) -> Result<rule::Night, String>;
    /// A target's spans at the lowest altitude, within the given console times.
    fn spans(&self, target: &str, from: f64, to: f64) -> Vec<(f64, f64)>;
    /// The minimum altitude plus GoTo's reach margin.
    fn lowest_alt_deg(&self) -> f64;
    /// Why another run or move prevents a start, or the imaging camera's holder.
    fn busy(&self) -> Option<String>;
    /// Make the target the session's target, then start its run and answer its id.
    fn start(&self, target: &str, request: RunRequest) -> StepFuture<'_, Result<String, String>>;
    fn run(&self) -> Option<RunReport>;
    /// Save the run's stack and leave Track as it is.
    fn stop_run(&self) -> StepFuture<'_, ()>;
    fn go_anyway(&self) -> Result<(), String>;
    fn track_on(&self) -> bool;
    /// Stop the mount without telling the plan that the observer pressed Stop.
    fn track_off(&self) -> StepFuture<'_, ()>;
    /// Read just before the rest, and pass it to `rest`.
    fn stop_count(&self) -> u64;
    /// Refuse without moving if a console Stop has come since `since` was read.
    fn rest(&self, since: u64, alt_deg: f64, az_deg: f64) -> StepFuture<'_, Result<(), String>>;
    /// Toward the visible pole: 0 north of the equator, 180 south of it.
    fn rest_az_deg(&self) -> f64;
    /// Ok at once when there is no cooler or it is already off.
    fn cooler_off(&self) -> StepFuture<'_, Result<(), String>>;
    fn disk(&self) -> Disk;
}

/// The run's public progress, copied by the parts without depending on RunView's
/// private fields. A retained ending belongs only to the run with this id.
#[derive(Clone, Debug, PartialEq)]
pub struct RunReport {
    pub id: String,
    pub state: String,
    pub stacking_since: Option<f64>,
    pub stacked: u64,
    pub pause_ends_at: Option<f64>,
    pub ended: Option<RunEnd>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct RunEnd {
    pub reason: String,
    pub at: f64,
    pub saved: bool,
}

/// What the parts know of an exposure and the imaging folder's space.
#[derive(Clone, Debug, PartialEq)]
pub struct Disk {
    pub exposure_s: Option<f64>,
    pub sub_bytes: Option<u64>,
    pub stack_bytes: Option<u64>,
    pub free_bytes: Option<u64>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct ItemView {
    pub target: String,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration_s: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub until_set: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subs: Option<u32>,
    pub keep_subs: bool,
    pub stacked_s: f64,
    pub stacked_subs: u64,
    pub runs: u64,
    pub failures: u64,
    pub done: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct CurrentView {
    pub item: usize,
    pub target: String,
    /// The id answered by the start, never an older retained run's id.
    pub run: String,
    pub stacking_since: Option<f64>,
    #[serde(skip)]
    started_at: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct RestView {
    pub alt_deg: f64,
    pub az_deg: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct NextView {
    pub at: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct NightView {
    pub end: f64,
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

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Alert {
    pub kind: String,
    pub at: f64,
    pub message: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Ended {
    pub reason: String,
    pub at: f64,
    pub message: String,
    pub rested: bool,
}

/// Progress of the one plan, including its last ending until it is started again.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct PlanView {
    pub state: &'static str,
    pub by: Option<&'static str>,
    pub items: Vec<ItemView>,
    pub current: Option<CurrentView>,
    pub rest: RestView,
    pub next: Option<NextView>,
    pub night: Option<NightView>,
    pub alerts: Vec<Alert>,
    pub message: String,
    pub ended: Option<Ended>,
}

struct Item {
    request: PlanItem,
    progress: rule::Item,
    runs: u64,
    failures: u64,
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
            request,
            runs: 0,
            failures: 0,
        }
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
            done: rule::done(&self.progress),
        }
    }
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
        }
    }

    fn active(&self) -> bool {
        matches!(self.state, "waiting" | "running" | "paused" | "resting")
    }

    fn next(&self, now: f64) -> rule::Next {
        let items: Vec<_> = self
            .items
            .iter()
            .map(|item| item.progress.clone())
            .collect();
        rule::next(&items, now, self.night.unwrap().end)
    }

    fn waiting(&mut self, at: f64) {
        self.state = "waiting";
        self.next = Some(NextView { at });
        self.message = "Waiting for an imaging target to rise.".into();
    }

    /// FR-016 alone: account once, close a too-low span, and judge an unasked end.
    /// Answers whether the observer ended the run without the plan asking for it.
    fn complete_run(&mut self, report: RunReport, asked: bool) -> bool {
        let current = self.current.take().unwrap();
        let end = report.ended.unwrap();
        let item = &mut self.items[current.item];
        item.runs += 1;
        if let Some(since) = report.stacking_since {
            item.progress.stacked_s += (end.at - since).max(0.0);
        }
        item.progress.stacked_subs += report.stacked;
        if end.reason == "too_low" {
            for (rise, set) in &mut item.progress.spans {
                if *rise <= current.started_at && current.started_at < *set {
                    *set = set.min(end.at);
                }
            }
        }
        let observer = !asked
            && matches!(
                end.reason.as_str(),
                "stopped" | "target_changed" | "pushed_away"
            );
        let failed =
            !asked && !observer && end.reason != "too_low" && (!end.saved || report.stacked == 0);
        if failed {
            item.failures += 1;
            item.progress.failed_at = item.progress.last_start;
        } else {
            item.progress.failed_at = None;
        }
        observer
    }
}

/// One plan per console. The task owns the state and parts, never the Plan, so
/// dropping the console can abort its task without retaining a cycle.
pub struct Plan {
    steps: Arc<dyn PlanSteps>,
    clock: Arc<dyn Clock>,
    inner: Arc<Mutex<Option<State>>>,
    task: Mutex<Option<JoinHandle<()>>>,
}

impl Drop for Plan {
    fn drop(&mut self) {
        if let Some(task) = self.task.get_mut().unwrap().take() {
            task.abort();
        }
    }
}

impl Plan {
    pub fn new(steps: Arc<dyn PlanSteps>, clock: Arc<dyn Clock>) -> Arc<Self> {
        Arc::new(Self {
            steps,
            clock,
            inner: Arc::new(Mutex::new(None)),
            task: Mutex::new(None),
        })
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
        *inner = (!items.is_empty()).then(|| {
            let mut state = State::new(items);
            state.alerts = alerts;
            state
        });
        Ok(inner.as_ref().map(|state| self.make_view(state)))
    }

    /// Refuse before changing progress or moving anything, then start the same
    /// list from zero. The returned view is running or waiting, even if the first
    /// run will subsequently refuse in the task.
    pub async fn start(self: &Arc<Self>, by: By) -> Result<PlanView, Refusal> {
        let mut inner = self.inner.lock().unwrap();
        let state = inner
            .as_mut()
            .ok_or_else(|| Refusal::conflict("no imaging plan is set"))?;
        if state.active() {
            return Err(Refusal::conflict(
                "an imaging plan is running: stop it first",
            ));
        }
        if let Some(words) = self.steps.busy() {
            return Err(Refusal::conflict(words));
        }
        let now = self.clock.now();
        let night = self.steps.night(now).map_err(Refusal::conflict)?;
        let requests = state
            .items
            .iter()
            .map(|item| item.request.clone())
            .collect();
        let alerts = std::mem::take(&mut state.alerts);
        *state = State::new(requests);
        state.alerts = alerts;
        state.night = Some(night);
        state.by = Some(by.as_str());
        for item in &mut state.items {
            item.progress.spans = self.steps.spans(&item.request.target, now, night.end);
        }
        state.state = "running";
        state.message = "Imaging plan running.".into();
        if let rule::Next::Wait(at) = state.next(now) {
            state.waiting(at);
        }
        let view = self.make_view(state);
        let task = PlanTask {
            steps: self.steps.clone(),
            clock: self.clock.clone(),
            inner: self.inner.clone(),
        };
        *self.task.lock().unwrap() = Some(tokio::spawn(task.run()));
        Ok(view)
    }

    pub fn active(&self) -> bool {
        self.inner
            .lock()
            .unwrap()
            .as_ref()
            .is_some_and(State::active)
    }

    pub fn view(&self) -> Option<PlanView> {
        self.inner
            .lock()
            .unwrap()
            .as_ref()
            .map(|state| self.make_view(state))
    }

    fn make_view(&self, state: &State) -> PlanView {
        let (night, message) = if state.state == "ready" {
            match self.steps.night(self.clock.now()) {
                Ok(night) => (Some(night), state.message.clone()),
                Err(words) => (None, words),
            }
        } else {
            (state.night, state.message.clone())
        };
        PlanView {
            state: state.state,
            by: state.by,
            items: state.items.iter().map(Item::view).collect(),
            current: state.current.clone(),
            rest: RestView {
                alt_deg: self.steps.lowest_alt_deg(),
                az_deg: self.steps.rest_az_deg(),
            },
            next: state.next,
            night: night.map(NightView::from),
            alerts: state.alerts.clone(),
            message,
            ended: state.ended.clone(),
        }
    }
}

struct PlanTask {
    steps: Arc<dyn PlanSteps>,
    clock: Arc<dyn Clock>,
    inner: Arc<Mutex<Option<State>>>,
}

impl PlanTask {
    /// Read only the run whose id the plan's start answered. Returns true for an
    /// observer ending, after counting its progress just as for every other run.
    fn read_run(&self, asked: bool) -> bool {
        let Some(report) = self.steps.run() else {
            return false;
        };
        let mut inner = self.inner.lock().unwrap();
        let state = inner.as_mut().unwrap();
        let Some(current) = &mut state.current else {
            return false;
        };
        if current.run != report.id {
            return false;
        }
        current.stacking_since = report.stacking_since;
        if report.ended.is_some() {
            return state.complete_run(report, asked);
        }
        false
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

    async fn run(self) {
        loop {
            let now = self.clock.now();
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
                self.finish(
                    "night_end",
                    "The imaging plan reached the night's end.".into(),
                )
                .await;
                return;
            }
            if self.read_run(false) {
                self.finish("observer", "The observer ended the imaging run.".into())
                    .await;
                return;
            }
            if !self.has_current() {
                let next = self.inner.lock().unwrap().as_ref().unwrap().next(now);
                match next {
                    rule::Next::Start(start) => {
                        let target = {
                            let mut inner = self.inner.lock().unwrap();
                            let state = inner.as_mut().unwrap();
                            state.turn += 1;
                            state.items[start.item].progress.last_start = Some(state.turn);
                            state.state = "running";
                            state.next = None;
                            state.message = "Imaging plan running.".into();
                            state.items[start.item].request.target.clone()
                        };
                        let request = RunRequest {
                            duration_s: Some(start.duration_s),
                            subs: start.subs,
                            keep_subs: Some(start.keep_subs),
                        };
                        match self.steps.start(&target, request).await {
                            Ok(run) => {
                                self.inner.lock().unwrap().as_mut().unwrap().current =
                                    Some(CurrentView {
                                        item: start.item,
                                        target,
                                        run,
                                        stacking_since: None,
                                        started_at: now,
                                    });
                            }
                            Err(words) => {
                                self.finish("refused", format!("Imaging run refused: {words}"))
                                    .await;
                                return;
                            }
                        }
                    }
                    rule::Next::Wait(at) => {
                        self.inner.lock().unwrap().as_mut().unwrap().waiting(at);
                    }
                    rule::Next::End => {
                        self.finish("done", "The imaging plan is done.".into())
                            .await;
                        return;
                    }
                }
            }
            time::sleep(POLL).await;
        }
    }

    async fn finish(&self, reason: &str, message: String) {
        {
            let mut inner = self.inner.lock().unwrap();
            let state = inner.as_mut().unwrap();
            state.state = "resting";
            state.next = None;
            state.message = message.clone();
        }
        self.read_run(true);
        if self.has_current() {
            // Bound the stop call as well as the wait: a real stop can itself
            // wait for the stack to save. Track off follows the save or timeout.
            let _ = time::timeout(Duration::from_secs(30), async {
                self.steps.stop_run().await;
                loop {
                    self.read_run(true);
                    if !self.has_current() {
                        break;
                    }
                    time::sleep(POLL).await;
                }
            })
            .await;
            self.read_run(true);
        }
        self.steps.track_off().await;
        let since = self.steps.stop_count();
        let rested = self
            .steps
            .rest(since, self.steps.lowest_alt_deg(), self.steps.rest_az_deg())
            .await
            .is_ok();
        let _ = self.steps.cooler_off().await;
        let at = self.clock.now();
        let mut inner = self.inner.lock().unwrap();
        let state = inner.as_mut().unwrap();
        state.state = "ended";
        state.current = None;
        state.ended = Some(Ended {
            reason: reason.into(),
            at,
            message: message.clone(),
            rested,
        });
        state.alerts.push(Alert {
            kind: "plan_ended".into(),
            at,
            message,
        });
    }
}
