//! The imaging plan's scripted parts. All progress follows the supplied console
//! clock, and calls keep their console times as well as their literal words.

use std::{
    collections::{HashMap, VecDeque},
    sync::{Arc, Mutex},
    time::Duration,
};

use super::{grid::FrameUp, rule, Disk, PlanSteps, RunEnd, RunReport, RunRequest, StepFuture};
use crate::session::Clock;

/// The frame's up, degrees east of north, at a console time, where it is known.
type Up = Arc<dyn Fn(f64) -> Option<f64> + Send + Sync>;

/// One imaging run the scripted parts will answer a start with.
#[derive(Clone, Debug, PartialEq)]
pub enum Scripted {
    /// Stack from `lead_s` after the start for `stack_s`, then end with `subs`.
    Ends {
        /// Seconds after the start at which stacking begins.
        lead_s: f64,
        /// Seconds the run stacks for.
        stack_s: f64,
        /// The ending reason the run reports.
        reason: &'static str,
        /// How many subs the run has stacked when it ends.
        subs: u64,
        /// Whether the run saved its stack.
        saved: bool,
    },
    /// Stack until stopped, with one sub per ten seconds of stacking.
    Stacks {
        /// Seconds after the start at which stacking begins.
        lead_s: f64,
    },
    /// A start the parts refuse with these words.
    Refused(String),
    /// `focus_pause` from `after_s`, its `pause_ends_at` 900 s on; stacking
    /// from `go_anyway` until `stop_run`.
    FocusPause {
        /// Seconds after the start at which the focus pause begins.
        after_s: f64,
    },
    /// Stacking from 120 s, `paused_by_tracker` from `after_s` until `stop_run`.
    TrackerPause {
        /// Seconds after the start at which the tracker pause begins.
        after_s: f64,
    },
}

struct ActiveRun {
    id: String,
    started_at: f64,
    script: Scripted,
    ended: Option<RunEnd>,
    /// When a focus pause was answered with go anyway.
    resumed: Option<f64>,
    /// How long after its start the run measures the camera's angle, if it does.
    measures_after_s: Option<f64>,
}

impl ActiveRun {
    fn report(&self, now: f64) -> RunReport {
        if let Scripted::FocusPause { after_s } = &self.script {
            return self.focus_report(now, *after_s);
        }
        if let Scripted::TrackerPause { after_s } = &self.script {
            return self.tracker_report(now, *after_s);
        }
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
            Scripted::FocusPause { .. } | Scripted::TrackerPause { .. } => unreachable!(),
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

    /// `focus_pause` from `after_s`, its `pause_ends_at` 15 minutes on; stacking
    /// from go anyway until stopped.
    fn focus_report(&self, now: f64, after_s: f64) -> RunReport {
        let pause_at = self.started_at + after_s;
        let ended = self.ended.clone().filter(|end| now >= end.at);
        let through = ended.as_ref().map_or(now, |end| end.at);
        let stacking_since = self.resumed.filter(|since| through >= *since);
        let seconds = stacking_since.map_or(0.0, |since| (through - since).max(0.0));
        let state = if ended.is_some() {
            "ended"
        } else if now < pause_at {
            "slewing"
        } else if self.resumed.is_none() {
            "focus_pause"
        } else {
            "stacking"
        };
        RunReport {
            id: self.id.clone(),
            state: state.into(),
            stacking_since,
            stacked: (seconds / 10.0).floor() as u64,
            pause_ends_at: (state == "focus_pause").then_some(pause_at + 900.0),
            ended,
        }
    }

    /// Stacking from 120 s, `paused_by_tracker` from `after_s` until stopped.
    fn tracker_report(&self, now: f64, after_s: f64) -> RunReport {
        let stack_from = self.started_at + 120.0;
        let pause_at = self.started_at + after_s;
        let ended = self.ended.clone().filter(|end| now >= end.at);
        let through = ended.as_ref().map_or(now, |end| end.at);
        let stacking_since = (through >= stack_from).then_some(stack_from);
        let seconds = (through.min(pause_at) - stack_from).max(0.0);
        let state = if ended.is_some() {
            "ended"
        } else if now < stack_from {
            "slewing"
        } else if now < pause_at {
            "stacking"
        } else {
            "paused_by_tracker"
        };
        RunReport {
            id: self.id.clone(),
            state: state.into(),
            stacking_since,
            stacked: (seconds / 10.0).floor() as u64,
            pause_ends_at: None,
            ended,
        }
    }

    fn resume(&mut self, now: f64) {
        if matches!(self.script, Scripted::FocusPause { .. })
            && self.resumed.is_none()
            && self.report(now).state == "focus_pause"
        {
            self.resumed = Some(now);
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
    cooler_failure: Option<String>,
    cooler_taken_over: bool,
    go_anyway_failure: Option<String>,
    rest_az_deg: f64,
    wind: Option<serde_json::Value>,
    frame_arcmin: Option<[f64; 2]>,
    frame_up: Option<Up>,
    /// `set_turn_measured`'s answer, for every run started from now on.
    measures_after_s: Option<f64>,
    /// When the angle was last measured, before the run under way.
    measured_at: Option<f64>,
    nights: Vec<(f64, f64)>,
    camera: Option<serde_json::Value>,
    camera_failure: Option<String>,
    camera_delay_s: f64,
    save_delay_s: f64,
    start_delay_s: f64,
    rest_delay_s: f64,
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
                cooler_failure: None,
                cooler_taken_over: false,
                go_anyway_failure: None,
                rest_az_deg: 0.0,
                wind: None,
                frame_arcmin: None,
                frame_up: None,
                measures_after_s: None,
                measured_at: None,
                nights: Vec::new(),
                camera: None,
                camera_failure: None,
                camera_delay_s: 0.0,
                save_delay_s: 0.0,
                start_delay_s: 0.0,
                rest_delay_s: 0.0,
                calls: Vec::new(),
            }),
        })
    }

    /// The scripted parts as the `PlanSteps` the plan takes.
    pub fn steps(self: &Arc<Self>) -> Arc<dyn PlanSteps> {
        self.clone()
    }

    /// Make every later night refuse with these words.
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

    /// Set the words that say why a start is busy, or clear them.
    pub fn set_busy(&self, words: Option<&str>) {
        self.inner.lock().unwrap().busy = words.map(str::to_string);
    }

    /// Queue a run for a later start to answer with.
    pub fn push(&self, run: Scripted) {
        self.inner.lock().unwrap().runs.push_back(run);
    }

    /// End the current run at this console time, retaining its stacking progress.
    pub fn end_run(&self, reason: &str, saved: bool) {
        if let Some(run) = &mut self.inner.lock().unwrap().current {
            run.end(self.clock.now(), reason, saved);
        }
    }

    /// Turn Track on or off, as the parts report it.
    pub fn set_track(&self, on: bool) {
        self.inner.lock().unwrap().track = on;
    }

    /// Make every later rest fail with these words.
    pub fn fail_rest(&self, words: &str) {
        self.inner.lock().unwrap().rest_failure = Some(words.into());
    }

    /// Make every later cooler-off fail with these words; the call is still
    /// recorded.
    pub fn fail_cooler(&self, words: &str) {
        self.inner.lock().unwrap().cooler_failure = Some(words.into());
    }

    /// Make every later cooler-off succeed again.
    pub fn mend_cooler(&self) {
        self.inner.lock().unwrap().cooler_failure = None;
    }

    /// Say from now on that the cooler is somebody else's.
    pub fn take_cooler_over(&self) {
        self.inner.lock().unwrap().cooler_taken_over = true;
    }

    /// Answer every later go anyway with `Err(words)` and leave the run paused. The
    /// call is still recorded.
    pub fn refuse_go_anyway(&self, words: &str) {
        self.inner.lock().unwrap().go_anyway_failure = Some(words.into());
    }

    /// The scripted rest azimuth: 0 (due north) until set, 180 for due south.
    pub fn set_rest_az(&self, az_deg: f64) {
        assert!(az_deg.is_finite());
        self.inner.lock().unwrap().rest_az_deg = az_deg;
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

    /// Delay the next rest's answer, as a long move would.
    pub fn set_rest_delay(&self, seconds: f64) {
        assert!(seconds.is_finite() && seconds >= 0.0);
        self.inner.lock().unwrap().rest_delay_s = seconds;
    }

    /// The cable wind is opaque to the plan, just as the console parts give it.
    pub fn set_wind(&self, wind: serde_json::Value) {
        self.inner.lock().unwrap().wind = Some(wind);
    }

    /// The camera's settings in force, opaque to the plan, or none while it is not ready.
    pub fn set_camera(&self, settings: Option<serde_json::Value>) {
        self.inner.lock().unwrap().camera = settings;
    }

    /// Refuse to put the camera's settings back with these words, or take them again.
    pub fn fail_camera(&self, words: Option<&str>) {
        self.inner.lock().unwrap().camera_failure = words.map(str::to_string);
    }

    /// Delay the next answer to putting the camera's settings back.
    pub fn set_camera_delay(&self, seconds: f64) {
        assert!(seconds.is_finite() && seconds >= 0.0);
        self.inner.lock().unwrap().camera_delay_s = seconds;
    }

    /// The imaging frame's width and height on the sky in arcminutes, which a
    /// mosaic is laid by; none until set.
    pub fn set_frame(&self, arcmin: [f64; 2]) {
        self.inner.lock().unwrap().frame_arcmin = Some(arcmin);
    }

    /// Which way the frame's up lies at a console time, degrees east of north,
    /// for every target. While it answers none for the time it is asked, the
    /// parts do not know the angle.
    pub fn set_frame_up(&self, up: impl Fn(f64) -> Option<f64> + Send + Sync + 'static) {
        self.inner.lock().unwrap().frame_up = Some(Arc::new(up));
    }

    /// From now on every run measures the camera's angle this long after its
    /// start, or with `None` not at all. Parts that measure the angle have
    /// measured it before, too: a day before these parts began, unless a run has
    /// since. Until this is called they have measured none, and then no angle
    /// holds a panel back.
    pub fn set_turn_measured(&self, after_start_s: Option<f64>) {
        let mut inner = self.inner.lock().unwrap();
        inner.measures_after_s = after_start_s;
        inner.measured_at.get_or_insert(self.start - 86_400.0);
    }

    /// The nights, each from its sunset to its end; none until set, and then all
    /// time is one. `night` then answers the end of the present or next one.
    pub fn set_nights(&self, spans: &[(f64, f64)]) {
        self.inner.lock().unwrap().nights = spans.into();
    }

    /// The words of every call the plan has made, in order.
    pub fn calls(&self) -> Vec<String> {
        self.inner
            .lock()
            .unwrap()
            .calls
            .iter()
            .map(|(_, call)| call.clone())
            .collect()
    }

    /// Every call the plan has made, in order, with its console time.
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

impl Inner {
    /// When the camera's angle was last measured, by `now`.
    fn measured(&self, now: f64) -> Option<f64> {
        let running = self.current.as_ref().and_then(|run| {
            let at = run.started_at + run.measures_after_s?;
            let ran = run.report(now).ended.is_none_or(|end| end.at >= at);
            (at <= now && ran).then_some(at)
        });
        running.or(self.measured_at)
    }
}

impl PlanSteps for Script {
    fn night(&self, now: f64) -> Result<rule::Night, String> {
        let inner = self.inner.lock().unwrap();
        let night = inner.night.clone()?;
        let next = inner.nights.iter().find(|&&(_, end)| end > now);
        Ok(next.map_or(night, |&(_, end)| rule::Night {
            end,
            sunrise: end + (night.sunrise - night.end),
        }))
    }

    fn turn_measured_at(&self) -> Option<f64> {
        let now = self.clock.now();
        self.inner.lock().unwrap().measured(now)
    }

    fn nights(&self, from: f64, to: f64) -> Vec<(f64, f64)> {
        let nights = &self.inner.lock().unwrap().nights;
        if nights.is_empty() {
            return vec![(from, to)];
        }
        nights
            .iter()
            .map(|&(a, b)| (a.max(from), b.min(to)))
            .filter(|(a, b)| a < b)
            .collect()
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
            inner.measured_at = inner.measured(self.clock.now());
            inner.current = Some(ActiveRun {
                id: id.clone(),
                started_at: self.clock.now(),
                script,
                ended: None,
                resumed: None,
                measures_after_s: inner.measures_after_s,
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
        let now = self.clock.now();
        let mut inner = self.inner.lock().unwrap();
        if let Some(words) = inner.go_anyway_failure.clone() {
            return Err(words);
        }
        if let Some(run) = &mut inner.current {
            run.resume(now);
        }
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
            let delay = std::mem::take(&mut self.inner.lock().unwrap().rest_delay_s);
            if delay > 0.0 {
                tokio::time::sleep(Duration::from_secs_f64(delay)).await;
            }
            match self.inner.lock().unwrap().rest_failure.clone() {
                Some(words) => Err(words),
                None => Ok(()),
            }
        })
    }

    fn rest_az_deg(&self) -> f64 {
        self.inner.lock().unwrap().rest_az_deg
    }

    fn cooler_off(&self, _known: Option<serde_json::Value>) -> StepFuture<'_, Result<(), String>> {
        Box::pin(async move {
            self.called("cooler_off");
            match self.inner.lock().unwrap().cooler_failure.clone() {
                Some(words) => Err(words),
                None => Ok(()),
            }
        })
    }

    fn cooler_off_later(
        &self,
        known: Option<serde_json::Value>,
    ) -> StepFuture<'_, Result<bool, String>> {
        Box::pin(async move {
            if self.inner.lock().unwrap().cooler_taken_over {
                return Ok(false);
            }
            self.cooler_off(known).await.map(|()| true)
        })
    }

    fn frame_arcmin(&self) -> Option<[f64; 2]> {
        self.inner.lock().unwrap().frame_arcmin
    }

    fn frame_up(&self, _target: &str) -> Option<FrameUp<'_>> {
        let up = self.inner.lock().unwrap().frame_up.clone()?;
        let now = up(self.clock.now())?;
        Some(Box::new(move |time| up(time).unwrap_or(now)))
    }

    fn wind(&self) -> Option<serde_json::Value> {
        self.inner.lock().unwrap().wind.clone()
    }

    fn restore_wind(&self, wind: serde_json::Value) {
        self.called("restore_wind");
        self.set_wind(wind);
    }

    fn camera_settings(&self) -> Option<serde_json::Value> {
        self.inner.lock().unwrap().camera.clone()
    }

    fn restore_camera_settings(
        &self,
        settings: serde_json::Value,
    ) -> StepFuture<'_, Result<(), String>> {
        Box::pin(async move {
            self.called(format!("restore_camera_settings {settings}"));
            let delay = std::mem::take(&mut self.inner.lock().unwrap().camera_delay_s);
            if delay > 0.0 {
                tokio::time::sleep(Duration::from_secs_f64(delay)).await;
            }
            let mut inner = self.inner.lock().unwrap();
            if let Some(words) = inner.camera_failure.clone() {
                return Err(words);
            }
            inner.camera = Some(settings);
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
