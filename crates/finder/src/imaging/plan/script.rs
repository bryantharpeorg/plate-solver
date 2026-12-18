//! The imaging plan's scripted parts. All progress follows the supplied console
//! clock, and calls keep their console times as well as their literal words.

use std::{
    collections::{HashMap, VecDeque},
    sync::{Arc, Mutex},
    time::Duration,
};

use super::{rule, Disk, PlanSteps, RunEnd, RunReport, RunRequest, StepFuture};
use crate::session::Clock;

#[derive(Clone, Debug, PartialEq)]
pub enum Scripted {
    /// Stack from `lead_s` after the start for `stack_s`, then end with `subs`.
    Ends {
        lead_s: f64,
        stack_s: f64,
        reason: &'static str,
        subs: u64,
        saved: bool,
    },
    /// Stack until stopped, with one sub per ten seconds of stacking.
    Stacks {
        lead_s: f64,
    },
    Refused(String),
}

struct ActiveRun {
    id: String,
    started_at: f64,
    script: Scripted,
    ended: Option<RunEnd>,
}

impl ActiveRun {
    fn report(&self, now: f64) -> RunReport {
        let (lead_s, limit) = match &self.script {
            Scripted::Ends {
                lead_s,
                stack_s,
                reason,
                saved,
                ..
            } => (
                *lead_s,
                Some(RunEnd {
                    reason: (*reason).into(),
                    at: self.started_at + lead_s + stack_s,
                    saved: *saved,
                }),
            ),
            Scripted::Stacks { lead_s } => (*lead_s, None),
            Scripted::Refused(_) => unreachable!("a refused start creates no run"),
        };
        let ended = self
            .ended
            .clone()
            .filter(|end| now >= end.at)
            .or_else(|| limit.filter(|end| now >= end.at));
        let through = ended.as_ref().map_or(now, |end| end.at);
        let since = self.started_at + lead_s;
        let stacking_since = (through >= since).then_some(since);
        let seconds = (through - since).max(0.0);
        let stacked = match self.script {
            Scripted::Ends { stack_s, subs, .. } => {
                if stack_s > 0.0 {
                    (subs as f64 * (seconds / stack_s).min(1.0)).floor() as u64
                } else if stacking_since.is_some() {
                    subs
                } else {
                    0
                }
            }
            _ => (seconds / 10.0).floor() as u64,
        };
        RunReport {
            id: self.id.clone(),
            state: if ended.is_some() {
                "ended"
            } else if stacking_since.is_some() {
                "stacking"
            } else {
                "slewing"
            }
            .into(),
            stacking_since,
            stacked,
            pause_ends_at: None,
            ended,
        }
    }

    fn end(&mut self, now: f64, reason: &str, saved: bool) {
        if self.report(now).ended.is_none() {
            self.ended = Some(RunEnd {
                reason: reason.into(),
                at: now,
                saved,
            });
        }
    }
}

struct Inner {
    night: Result<rule::Night, String>,
    spans: HashMap<String, Vec<(f64, f64)>>,
    busy: Option<String>,
    runs: VecDeque<Scripted>,
    current: Option<ActiveRun>,
    next_run: u64,
    track: bool,
    rest_failure: Option<String>,
    save_delay_s: f64,
    start_delay_s: f64,
    calls: Vec<(f64, String)>,
}

/// Queued starts, literal visibility spans and calls, all under one lock.
pub struct Script {
    clock: Arc<dyn Clock>,
    start: f64,
    inner: Mutex<Inner>,
}

impl Script {
    /// Lowest altitude 16°, rest azimuth 0°, with Track initially on.
    pub fn new(clock: Arc<dyn Clock>, end: f64, sunrise: f64) -> Arc<Self> {
        Arc::new(Self {
            start: clock.now(),
            clock,
            inner: Mutex::new(Inner {
                night: Ok(rule::Night { end, sunrise }),
                spans: HashMap::new(),
                busy: None,
                runs: VecDeque::new(),
                current: None,
                next_run: 1,
                track: true,
                rest_failure: None,
                save_delay_s: 0.0,
                start_delay_s: 0.0,
                calls: Vec::new(),
            }),
        })
    }

    pub fn steps(self: &Arc<Self>) -> Arc<dyn PlanSteps> {
        self.clone()
    }

    pub fn refuse_night(&self, words: &str) {
        self.inner.lock().unwrap().night = Err(words.into());
    }

    /// Unset targets have the span (initial time − 3,600, initial time + 50,000).
    pub fn set_spans(&self, target: &str, spans: &[(f64, f64)]) {
        self.inner
            .lock()
            .unwrap()
            .spans
            .insert(target.into(), spans.into());
    }

    pub fn set_busy(&self, words: Option<&str>) {
        self.inner.lock().unwrap().busy = words.map(str::to_string);
    }

    pub fn push(&self, run: Scripted) {
        self.inner.lock().unwrap().runs.push_back(run);
    }

    /// End the current run at this console time, retaining its stacking progress.
    pub fn end_run(&self, reason: &str, saved: bool) {
        if let Some(run) = &mut self.inner.lock().unwrap().current {
            run.end(self.clock.now(), reason, saved);
        }
    }

    pub fn set_track(&self, on: bool) {
        self.inner.lock().unwrap().track = on;
    }

    pub fn fail_rest(&self, words: &str) {
        self.inner.lock().unwrap().rest_failure = Some(words.into());
    }

    /// A stop asks at once; its run reports ended after this save delay.
    pub fn set_save_delay(&self, seconds: f64) {
        assert!(seconds.is_finite() && seconds >= 0.0);
        self.inner.lock().unwrap().save_delay_s = seconds;
    }

    /// Delay the next start's answer, whether it succeeds or refuses.
    pub fn set_start_delay(&self, seconds: f64) {
        assert!(seconds.is_finite() && seconds >= 0.0);
        self.inner.lock().unwrap().start_delay_s = seconds;
    }

    pub fn calls(&self) -> Vec<String> {
        self.inner
            .lock()
            .unwrap()
            .calls
            .iter()
            .map(|(_, call)| call.clone())
            .collect()
    }

    pub fn timed_calls(&self) -> Vec<(f64, String)> {
        self.inner.lock().unwrap().calls.clone()
    }

    fn called(&self, call: impl Into<String>) {
        self.inner
            .lock()
            .unwrap()
            .calls
            .push((self.clock.now(), call.into()));
    }
}

impl PlanSteps for Script {
    fn night(&self, _now: f64) -> Result<rule::Night, String> {
        self.inner.lock().unwrap().night.clone()
    }

    fn spans(&self, target: &str, from: f64, to: f64) -> Vec<(f64, f64)> {
        let inner = self.inner.lock().unwrap();
        let spans = inner
            .spans
            .get(target)
            .cloned()
            .unwrap_or_else(|| vec![(self.start - 3600.0, self.start + 50_000.0)]);
        spans
            .into_iter()
            .filter_map(|(a, b)| {
                let (a, b) = (a.max(from), b.min(to));
                (a < b).then_some((a, b))
            })
            .collect()
    }

    fn lowest_alt_deg(&self) -> f64 {
        16.0
    }

    fn busy(&self) -> Option<String> {
        self.inner.lock().unwrap().busy.clone()
    }

    fn start(&self, target: &str, request: RunRequest) -> StepFuture<'_, Result<String, String>> {
        let target = target.to_string();
        Box::pin(async move {
            let (id, script, delay) = {
                let mut inner = self.inner.lock().unwrap();
                let subs = request
                    .subs
                    .map(|subs| format!(" subs={subs}"))
                    .unwrap_or_default();
                inner.calls.push((
                    self.clock.now(),
                    format!(
                        "start {target} duration_s={}{} keep_subs={}",
                        request.duration_s.unwrap_or(rule::LONGEST_S),
                        subs,
                        request.keep_subs.unwrap_or(true)
                    ),
                ));
                let id = format!("run-{}", inner.next_run);
                inner.next_run += 1;
                (
                    id,
                    inner.runs.pop_front(),
                    std::mem::take(&mut inner.start_delay_s),
                )
            };
            if delay > 0.0 {
                tokio::time::sleep(Duration::from_secs_f64(delay)).await;
            }
            let script = script.ok_or("no scripted run")?;
            if let Scripted::Refused(words) = script {
                return Err(words);
            }
            let mut inner = self.inner.lock().unwrap();
            inner.current = Some(ActiveRun {
                id: id.clone(),
                started_at: self.clock.now(),
                script,
                ended: None,
            });
            inner.track = true;
            Ok(id)
        })
    }

    fn run(&self) -> Option<RunReport> {
        self.inner
            .lock()
            .unwrap()
            .current
            .as_ref()
            .map(|run| run.report(self.clock.now()))
    }

    fn stop_run(&self) -> StepFuture<'_, ()> {
        Box::pin(async move {
            self.called("stop_run");
            let mut inner = self.inner.lock().unwrap();
            let at = self.clock.now() + inner.save_delay_s;
            if let Some(run) = &mut inner.current {
                run.end(at, "stopped", true);
            }
        })
    }

    fn go_anyway(&self) -> Result<(), String> {
        self.called("go_anyway");
        Ok(())
    }

    fn track_on(&self) -> bool {
        self.inner.lock().unwrap().track
    }

    fn track_off(&self) -> StepFuture<'_, ()> {
        Box::pin(async move {
            self.called("track_off");
            self.set_track(false);
        })
    }

    fn stop_count(&self) -> u64 {
        0
    }

    fn rest(&self, _since: u64, alt_deg: f64, az_deg: f64) -> StepFuture<'_, Result<(), String>> {
        Box::pin(async move {
            self.called(format!("rest {alt_deg} {az_deg}"));
            match self.inner.lock().unwrap().rest_failure.clone() {
                Some(words) => Err(words),
                None => Ok(()),
            }
        })
    }

    fn rest_az_deg(&self) -> f64 {
        0.0
    }

    fn cooler_off(&self) -> StepFuture<'_, Result<(), String>> {
        Box::pin(async move {
            self.called("cooler_off");
            Ok(())
        })
    }

    fn disk(&self) -> Disk {
        Disk {
            exposure_s: Some(10.0),
            sub_bytes: Some(32_000_000),
            stack_bytes: Some(260_000_000),
            free_bytes: Some(1_000_000_000_000),
        }
    }
}
