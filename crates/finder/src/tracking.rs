//! Feed-forward tracking, corrected by the finder camera or steered by the subs, with latched safe endings.
//!
//! The caller centres the target before starting. All UTC comes from the console's
//! injected clock; timers and heartbeat ages use tokio's (pausable) clock.

use crate::{
    ephemeris,
    goto::{sun_horizontal, Planner, Wind},
    imaging::steering::{GapFuture, Steered, Stepped, TrackingError},
    link::{stop_deadline, LinkManager, MountClient},
    model::Model,
    session::{Clock, Journal, Site, PUSH_THRESHOLD_DEG},
    sky::{self, Observer},
    targets::Target,
};
use scope_link::proto::{Axis, AxisInfo};
use std::{
    collections::VecDeque,
    future::Future,
    sync::atomic::{AtomicBool, Ordering},
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{
    sync::{oneshot, watch, Mutex as AsyncMutex, Notify},
    task::JoinHandle,
    time::{interval, interval_at, sleep, sleep_until, timeout, Instant, MissedTickBehavior},
};

/// Takes the degrees the motors turned into the console's count and answers it.
type Console = Box<dyn Fn(f64) -> Wind + Send + Sync>;
const TICK: Duration = Duration::from_millis(50);
const SECOND: Duration = Duration::from_secs(1);
/// Maximum wait for any mount call made by Track's run.
const CALL_LIMIT: Duration = SECOND;
/// Time to ride out mount errors in the once-a-second turn.
const RIDE_OUT: Duration = Duration::from_secs(3);
/// Maximum time after a mount or scope-link ending in which Track may restart.
const RESTART_WITHIN: Duration = Duration::from_secs(10);
/// Tube settling after first rates, a take-up or a keyhole pass.
const SETTLE: Duration = Duration::from_secs(2);
const AXES: [Axis; 2] = [Axis::Azimuth, Axis::Altitude];
const PROPORTIONAL_GAIN: f64 = 0.6;
/// The fastest the finder camera's proportional correction may move the
/// telescope on the sky once Track has held its place, in arcseconds per second.
const CORRECTION_LIMIT_ARCSEC_PER_S: f64 = 10.0;
const INTEGRAL_TIME_S: f64 = 60.0;
/// The backlash measurement's settled band, in axis arcseconds.
const SETTLE_BAND_ARCSEC: f64 = 10.0;
/// Default multiple of the finder camera's frame-to-frame noise.
pub const DEAD_ZONE: f64 = 3.0;
/// Minimum number of successive pointing pairs needed to measure noise.
const NOISE_PAIRS: usize = 5;
/// Longest interval between successive pointings used for noise, in seconds.
const NOISE_GAP_S: f64 = 10.0;

/// Two counts of the mount's coarser axis, in arcseconds.
pub(crate) fn dead_zone_floor_arcsec(counts: [u32; 2]) -> f64 {
    2.0 * 1_296_000.0 / f64::from(counts[0].min(counts[1]))
}

const FORECAST_S: f64 = 30.0 * 60.0;
const TAKEUP_RATE: f64 = 0.5;
/// How long an axis's corrected rate, the feed-forward rate plus the tracking offset,
/// must have had the other sign from the way its gear is loaded, at every turn, before
/// Track turns the gear round (093 D3 (a)). Longer than half the offset's swing at
/// every finder camera cadence up to one pointing each 2 s, so one swing alone never
/// turns a gear.
const REVERSE_DWELL: f64 = 45.0;
const KEYHOLE_ALT: f64 = 88.0;
/// Each axis a nudge's step moves goes this far past its end and comes back, against the
/// way Track drives it: GoTo's approach (014's `APPROACH`, `goto.rs`) (055).
const STEP_APPROACH_DEG: f64 = 0.5;

/// Shares of the sub error and measured drift taken out at each gap (036).
const SUB_STEP_SHARE: f64 = 0.5;
const SUB_RATE_SHARE: f64 = 0.3;
/// Maximum offset change in one gap, in arcseconds per second.
const SUB_RATE_STEP: f64 = 0.1;
/// The deadband is the larger of two axis counts and one arcsecond on the sky.
const SUB_DEADBAND_COUNTS: f64 = 2.0;
const SUB_DEADBAND_FLOOR_ARCSEC: f64 = 1.0;
/// Maximum displacement on the sky per axis and duration of its rate pulse.
const SUB_STEP_LIMIT_ARCSEC: f64 = 30.0;
const SUB_STEP_TIME: Duration = Duration::from_millis(500);
/// Eight idle gaps outlast the stack's four queued subs and one being solved.
const STALE_GAPS: u32 = 8;
/// Corrections remembered for late subs, oldest first.
const CORRECTIONS: usize = 16;
/// Forecast a held exposure's limit for an hour, sampled each minute.
const LIMIT_AHEAD_S: f64 = 3600.0;
const LIMIT_SAMPLE_S: f64 = 60.0;

/// A run's ending, with the node's words retained for mount failures.
#[derive(Debug)]
struct Fault {
    reason: String,
    detail: Option<String>,
    at_once: bool,
}
impl From<String> for Fault {
    fn from(reason: String) -> Self {
        Self {
            reason,
            detail: None,
            at_once: true,
        }
    }
}
impl From<&str> for Fault {
    fn from(reason: &str) -> Self {
        reason.to_owned().into()
    }
}

struct Measurement {
    baseline_deg: f64,
    saw_error: bool,
    settled_since: Option<f64>,
}
// Five per cent of 360 degrees per mean sidereal day (Meeus ch. 12).
const OFFSET_LIMIT: f64 = 0.05 * 360.985_647_366_29 * 3600.0 / 86_400.0;

/// Error of the aim point relative to the target, in the equatorial tangent plane.
#[derive(Debug, Clone, Copy)]
pub struct PointingError {
    /// Console UTC, Unix seconds.
    pub time: f64,
    /// Eastward error (RA times cos declination), arcseconds.
    pub east_arcsec: f64,
    /// Northward error (declination), arcseconds.
    pub north_arcsec: f64,
}

/// Snapshot consumed by the session. State and reason names are stable strings,
/// so later tracking phases can be reported without exhaustive enum matches.
#[derive(Debug, Clone)]
pub struct State {
    /// `off`, `restarting`, `tracking` or `keyhole_wait` (including the slew and exit solve).
    pub state: &'static str,
    /// `stopped`, `link_lost`, `mount_error`, `sun_up`, `too_low`, or a motion failure reason.
    pub ended_reason: Option<String>,
    /// Scope node's words, or the call limit's words, for `mount_error` only.
    pub ended_detail: Option<String>,
    /// The target of the latest start, retained after ending.
    pub target: Option<Target>,
    /// Pointing errors over the last 60 seconds, for the session's RMS readout.
    pub samples: Vec<PointingError>,
    /// Additional azimuth and altitude rates, arcseconds per second.
    pub tracking_offset: [f64; 2],
    /// Finder camera noise from successive pointings in the last 60 seconds.
    pub noise_arcsec: Option<f64>,
    /// Larger of the noise multiple and two counts of the coarser axis,
    /// or 10″ while a backlash measurement runs.
    pub dead_zone_arcsec: f64,
    /// Whether the session may check live pointings for a push: true while
    /// tracking with no axis's backlash being measured; false otherwise,
    /// `off` and the keyhole included.
    pub checks_push: bool,
}
impl Default for State {
    fn default() -> Self {
        Self {
            state: "off",
            ended_reason: None,
            ended_detail: None,
            target: None,
            samples: Vec::new(),
            tracking_offset: [0.0; 2],
            noise_arcsec: None,
            dead_zone_arcsec: 0.0,
            checks_push: false,
        }
    }
}

#[derive(Default)]
struct Control {
    state: State,
    previous_pointing: Option<f64>,
    proportional: [f64; 2],
    /// A pointing has been inside the dead zone while steady with the push check allowed.
    /// Starts and restarts rebuild Control; a followed push clears it below.
    has_held: bool,
    proportional_until: f64,
    measurement: [Option<Measurement>; 2],
    encoder_residual_deg: [f64; 2],
    solve_after: Option<f64>,
    resume_pointing: Option<PointingError>,
    /// Latest live pointing received while restarting, relative to the held place.
    restart_pointing: Option<PointingError>,
    /// The target has been replaced by a followed push; the rate loop's next
    /// turn clears it and refreshes every forecast made for the old place.
    followed: bool,
    /// Counts a turn and the gear directions last left by the rate task.
    counts: [u32; 2],
    direction: [f64; 2],
    /// No gap may claim before the rate task's first rates.
    settling: bool,
    steady: bool,
    unsteady: VecDeque<(f64, Option<f64>)>,
    settle_until: Option<Instant>,
    pushed: bool,
    stalled: bool,
    trouble: bool,
    trouble_since: Option<Instant>,
    /// Last azimuth tracking rate and its console time (not a take-up or slew).
    sent: Option<(f64, f64)>,
    cause: &'static str,
    pending: Option<TrackingError>,
    /// Only errors measured after the last followed push or loss of steady may steer.
    fresh_after: f64,
    subs: Option<Subs>,
    /// A stack still holds the tracker, but its errors have gone quiet.
    lapsed: bool,
    held: Held,
    corrections: VecDeque<Correction>,
    gaps: Vec<oneshot::Sender<Stepped>>,
    step_share: f64,
    rate_share: f64,
    /// The axes as `start` described them: their counts and capabilities (055).
    axes: Option<[AxisInfo; 2]>,
    /// The place a nudge moved Track's hold from, while its step is to be made or being
    /// made (055).
    stepping: Option<Target>,
    /// Until this console time, no live pointing feeds the loop and no push is checked:
    /// a step is made, and 1 s plus `SETTLE` pass after it (055).
    quiet_until: f64,
}

#[derive(Default)]
struct Subs {
    /// Time and axis errors of the last error applied in this claim.
    previous: Option<(f64, [f64; 2])>,
    idle: u32,
}

/// The newest finder proportional step after a lapse, in axis arcseconds.
/// No integral is held: the offset stays as the subs left it.
#[derive(Debug, Default, Clone, Copy)]
struct Held {
    step: [f64; 2],
}

struct Correction {
    /// Console time at the end of the gap.
    time: f64,
    /// Actual pulse displacement (axis arcseconds) and offset change (arcsec/s).
    step: [f64; 2],
    rate: [f64; 2],
}

struct Shared {
    journal: Journal,
    clock: Arc<dyn Clock>,
    link: Arc<LinkManager>,
    model: Mutex<Arc<Model>>,
    site: Site,
    min_alt_deg: Mutex<f64>,
    dead_zone: Mutex<f64>,
    wind: Mutex<Wind>,
    /// The console's count of turns: takes the degrees of azimuth the motors
    /// turned and answers the count.
    console: Option<Console>,
    /// The axes as the motors' turns were last counted from.
    counted: Mutex<Option<[i32; 2]>>,
    /// From a slew's first command until its axes have been read at rest.
    slewing: AtomicBool,
    control: Mutex<Control>,
    cancel: watch::Sender<u64>,
    wake: Notify,
}

/// One target's tracking owner. Construct with the session's current pointing
/// model, site and minimum altitude. Tracking is never persisted.
pub struct Tracker {
    shared: Arc<Shared>,
    // Serializes starts with the completion of the preceding run's StopAll.
    task: AsyncMutex<Option<JoinHandle<()>>>,
}
impl Drop for Tracker {
    fn drop(&mut self) {
        // The worker owns Shared, not Tracker: dropping the owner wakes the
        // worker so it can send StopAll before releasing its link and model.
        self.shared.end("stopped".into(), None);
    }
}
impl Tracker {
    /// Supply all planning context up front, including the console's clock and
    /// paired link. `start` only needs the already centred target.
    pub fn new(
        clock: Arc<dyn Clock>,
        link: Arc<LinkManager>,
        model: Model,
        site: Site,
        min_alt_deg: f64,
    ) -> Self {
        let mut wind = Wind::default();
        for sync in &model.syncs {
            wind.observe(sync.az_deg);
        }
        Self {
            shared: Arc::new(Shared {
                journal: Journal::default(),
                clock,
                link,
                model: Mutex::new(Arc::new(model)),
                site,
                min_alt_deg: Mutex::new(min_alt_deg),
                dead_zone: Mutex::new(DEAD_ZONE),
                wind: Mutex::new(wind),
                console: None,
                counted: Mutex::new(None),
                slewing: AtomicBool::new(false),
                control: Mutex::new(Control::default()),
                cancel: watch::channel(0).0,
                wake: Notify::new(),
            }),
            task: AsyncMutex::new(None),
        }
    }

    /// Send this tracker's ending lines to the console's journal.
    pub fn with_journal(mut self, journal: Journal) -> Self {
        Arc::get_mut(&mut self.shared)
            .expect("tracker not started")
            .journal = journal;
        self
    }

    /// Begin from the console's count of turns, in place of the syncs' own.
    pub fn with_wind(self, wind: Wind) -> Self {
        *self.shared.wind.lock().unwrap() = wind;
        self
    }

    /// Keep the console's count of turns rather than one of its own. Tracking
    /// gives `turned` the degrees of azimuth the motors have turned since it
    /// last did, at each read of them and until they rest at its end, and
    /// plans by the count that `turned` answers. What a hand turns the motors
    /// don't see, so the console counts that from the solves. `turned` must
    /// hold no strong reference to whatever owns this tracker.
    pub fn with_console(mut self, turned: impl Fn(f64) -> Wind + Send + Sync + 'static) -> Self {
        Arc::get_mut(&mut self.shared)
            .expect("tracker not started")
            .console = Some(Box::new(turned));
        self
    }

    /// Update the minimum geometric altitude for ending checks and future plans.
    /// A running target below the new limit ends as `too_low` on the next tick.
    pub fn set_min_alt_deg(&self, deg: f64) {
        *self.shared.min_alt_deg.lock().unwrap() = deg;
    }

    /// Set the session's checked multiple of the finder camera's measured noise.
    pub fn set_dead_zone(&self, multiple: f64) {
        *self.shared.dead_zone.lock().unwrap() = multiple;
        let mut control = self.shared.control.lock().unwrap();
        if control.state.dead_zone_arcsec > 0.0 {
            control.state.dead_zone_arcsec = if control.measurement.iter().any(Option::is_some) {
                SETTLE_BAND_ARCSEC
            } else {
                (multiple * control.state.noise_arcsec.unwrap_or(0.0))
                    .max(dead_zone_floor_arcsec(control.counts))
            };
        }
    }

    /// Forget noise samples measured before the aim point in force changed.
    pub fn aim_moved(&self) {
        let mut control = self.shared.control.lock().unwrap();
        clear_noise(&mut control);
    }

    /// Begin sending rates immediately, then once per second. A running tracker
    /// cannot be replaced implicitly; an ended one requires an explicit start.
    pub async fn start(&self, target: Target) -> Result<(), String> {
        self.start_with_resets(target, None).await
    }

    /// Begin with the reset count last seen by the console. With no count yet,
    /// the first tick's read supplies the baseline before any rate is sent.
    pub async fn start_with_resets(
        &self,
        target: Target,
        resets: Option<u64>,
    ) -> Result<(), String> {
        let mut task = self.task.lock().await;
        if self.state().state != "off" {
            return Err("tracking is already running".into());
        }
        let generation = *self.shared.cancel.borrow();
        if let Some(previous) = task.take() {
            let _ = previous.await;
        }
        if let Some(reason) = self.shared.ending(&target) {
            return Err(reason);
        }
        let mut client = self.shared.link.mount().ok_or("no mount is connected")?;
        let axes = timeout(SECOND, client.describe_mount())
            .await
            .map_err(|_| "mount did not answer")?
            .map_err(|_| "no mount is connected")?
            .axes;
        if axes.len() != 2 || axes.iter().any(|a| a.counts_per_revolution == 0) {
            return Err("mount must describe two axes with nonzero counts".into());
        }
        let axes: [AxisInfo; 2] = axes.try_into().unwrap();
        let counts = [axes[0].counts_per_revolution, axes[1].counts_per_revolution];
        self.shared.rates(&target, counts)?;
        // Stop may have arrived while DescribeMount or a prior stop was pending.
        // The version and publication share the state lock with end().
        {
            let mut control = self.shared.control.lock().unwrap();
            if *self.shared.cancel.borrow() != generation {
                return Err("stopped".into());
            }
            *control = Control {
                counts,
                axes: Some(axes),
                settling: true,
                cause: "starting",
                unsteady: VecDeque::from([(f64::NEG_INFINITY, None)]),
                step_share: SUB_STEP_SHARE,
                rate_share: SUB_RATE_SHARE,
                state: State {
                    state: "tracking",
                    target: Some(target.clone()),
                    ..State::default()
                },
                ..Control::default()
            };
        }
        *self.shared.counted.lock().unwrap() = None;
        let shared = self.shared.clone();
        *task = Some(tokio::spawn(async move {
            shared.run(client, axes, generation, resets).await;
        }));
        Ok(())
    }

    /// Record the reason and cancel the rate loop before sending StopAll. Wait
    /// for that run's bounded stop round; a lost link's watchdog is independent.
    pub async fn stop(&self, reason: impl Into<String>) {
        self.stop_by(reason, stop_deadline()).await;
    }

    pub(crate) async fn stop_by(&self, reason: impl Into<String>, deadline: Instant) {
        let reason = reason.into();
        self.shared.end(reason.clone(), None);
        let mut task = self.task.lock().await;
        // A concurrent start may have acquired the lifecycle lock first. Cancel
        // that run too before joining it, so Stop cannot wait on fresh tracking.
        self.shared.end(reason, None);
        if let Some(previous) = task.take() {
            let _ = previous.await;
        } else {
            self.shared
                .link
                .clone()
                .stop_until_acknowledged(None, deadline)
                .await;
        }
    }

    /// Latest state, with error samples aged using the console's clock.
    pub fn state(&self) -> State {
        let mut control = self.shared.control.lock().unwrap();
        let now = self.shared.clock.now();
        let mut state = {
            let state = &mut control.state;
            state.samples.retain(|s| now - s.time <= 60.0);
            state.clone()
        };
        state.checks_push = state.state == "tracking"
            && control.measurement[0].is_none()
            && control.measurement[1].is_none()
            && control.stepping.is_none()
            && now >= control.quiet_until;
        state
    }

    /// Feed a live solve's aim-point error (or simulator truth plus noise).
    /// Errors are aim point minus target in the J2000 tangent plane, in arcseconds
    /// (east is RA times cos declination). The caller supplies at least one solve
    /// every five seconds. Both solved frames and simulator pointings use this path.
    pub fn pointing(&self, east_arcsec: f64, north_arcsec: f64) {
        self.shared.pointing(east_arcsec, north_arcsec);
    }

    /// Hold this J2000 place in place of the target from the rate loop's next
    /// turn. The target keeps its name and takes the place's RA and Dec. Clears
    /// the proportional term, the previous pointing's time and the error
    /// samples; keeps the tracking offset. Refused, changing nothing, unless the
    /// state is `tracking` and no backlash is being measured, both read under
    /// the control lock it then writes.
    pub fn follow(&self, ra_deg: f64, dec_deg: f64) -> Result<(), String> {
        let mut control = self.shared.control.lock().unwrap();
        if control.state.state != "tracking" || control.measurement.iter().any(Option::is_some) {
            return Err("Track is not tracking; the push cannot be followed".into());
        }
        let Some(target) = control.state.target.as_mut() else {
            return Err("the tracker holds no target".into());
        };
        target.hold(ra_deg, dec_deg, self.shared.clock.now());
        control.followed = true;
        control.has_held = false;
        forget(&mut control, self.shared.clock.now());
        self.shared.mark(&mut control);
        Ok(())
    }

    /// Hold the step a nudge asks for (055): the place Track holds moves by `up`
    /// arcseconds in altitude and `right` across the sky the way azimuth grows, and the
    /// rate loop's next turn makes the step, with the session's `model`. A press the GoTo
    /// guards refuse changes nothing, nor does one while not `tracking`, while a backlash
    /// is measured, or with an earlier step still to be made or being made.
    pub async fn nudge(&self, up: f64, right: f64, model: Model) -> Result<(), String> {
        self.step_between(model, |held, now| {
            let (east, north) = self.shared.sky_step(held, up, right, now);
            (held.clone(), moved(held, east, north))
        })
        .await
    }

    /// Hold `to`, a J2000 place, in place of the place held, and have the rate
    /// loop's next turn step the telescope by `to` less `from`, the J2000 place
    /// an imaging solve found at the imaging camera's set point (057): Track's
    /// own step, as a nudge's. Each place is `(ra_deg, dec_deg, at)`, held at
    /// `at`, the console time it is the place of (060's FR-003). Refused as a
    /// nudge is.
    pub async fn centre(
        &self,
        from: (f64, f64, f64),
        to: (f64, f64, f64),
        model: Model,
    ) -> Result<(), String> {
        self.step_between(model, |held, _| {
            let place = |(ra_deg, dec_deg, at)| {
                let mut target = held.clone();
                target.hold(ra_deg, dec_deg, at);
                target
            };
            (place(from), place(to))
        })
        .await
    }

    /// Plan a nudge's or centring's step from the counts, take the session's
    /// model, hold `to` and mark the step pending from `from`. Both places are
    /// worked out from the held place and time under the lock that changes them.
    async fn step_between(
        &self,
        model: Model,
        places: impl FnOnce(&Target, f64) -> (Target, Target),
    ) -> Result<(), String> {
        let axes = {
            let control = self.shared.control.lock().unwrap();
            may_nudge(&control)?;
            control.axes.ok_or("Track is not tracking yet")?
        };
        let mut client = self.shared.link.mount().ok_or("no mount is connected")?;
        let mut current = [0; 2];
        for (i, axis) in AXES.into_iter().enumerate() {
            let reading = timeout(SECOND, client.axis_state(axis))
                .await
                .map_err(|_| "mount did not answer")?
                .map_err(|_| "link_lost")?;
            current[i] = reading.position;
        }
        // Checked and changed under one lock: the path's guards, then the place, the
        // model and the memory. Nothing awaits from here to the end.
        let mut control = self.shared.control.lock().unwrap();
        may_nudge(&control)?;
        let held = control
            .state
            .target
            .clone()
            .ok_or("Track is not tracking yet")?;
        let now = self.shared.clock.now();
        let (from, to) = places(&held, now);
        self.shared
            .step_path(&model, axes, current, control.direction, &from, &to)?;
        // The session's model goes to Track only with a step it accepts.
        *self.shared.model.lock().unwrap() = Arc::new(model);
        control.state.target = Some(to);
        control.followed = true;
        forget(&mut control, now);
        control.stepping = Some(from);
        self.shared.mark(&mut control);
        Ok(())
    }

    /// Whether a nudge's step is still to be made or under way (055).
    pub fn stepping(&self) -> bool {
        self.shared.control.lock().unwrap().stepping.is_some()
    }

    /// The J2000 place being tracked; `None` when off.
    pub fn target(&self) -> Option<(f64, f64)> {
        self.target_at(self.shared.clock.now())
    }

    /// The J2000 place being tracked as it stands at console time `time`, which
    /// a planet's moves on to (060); `None` when off.
    pub fn target_at(&self, time: f64) -> Option<(f64, f64)> {
        let control = self.shared.control.lock().unwrap();
        if control.state.state == "off" {
            None
        } else {
            control.state.target.as_ref().map(|t| t.place(time))
        }
    }

    /// Hand over a sub's error. Nothing changes until the next gap.
    pub fn steer(&self, error: TrackingError) {
        let mut control = self.shared.control.lock().unwrap();
        if control.state.state != "tracking"
            || !control.steady
            || ![error.time, error.east_arcsec, error.north_arcsec]
                .into_iter()
                .all(f64::is_finite)
            || error.time <= control.fresh_after
        {
            return;
        }
        match &control.subs {
            Some(subs) if subs.previous.is_some_and(|(time, _)| time >= error.time) => return,
            Some(_) => {}
            None if control.lapsed => {}
            None => return,
        }
        if control
            .pending
            .is_none_or(|pending| pending.time < error.time)
        {
            control.pending = Some(error);
        }
    }

    /// Queue the gap now; awaiting the answer keeps no tracker alive.
    pub fn gap(&self) -> GapFuture {
        let mut control = self.shared.control.lock().unwrap();
        if control.state.state == "off" {
            return Box::pin(async { Stepped::default() });
        }
        let (send, receive) = oneshot::channel();
        control.gaps.push(send);
        drop(control);
        self.shared.wake.notify_one();
        Box::pin(async move { receive.await.unwrap_or_default() })
    }

    /// Let the finder camera correct again, preserving the learned offset.
    pub fn release(&self) {
        let mut control = self.shared.control.lock().unwrap();
        control.subs = None;
        control.pending = None;
        control.lapsed = false;
        control.held = Held::default();
    }

    /// Whether tracking errors currently steer the tracker.
    pub fn steered_by_subs(&self) -> bool {
        self.shared.control.lock().unwrap().subs.is_some()
    }

    /// Whether the tracker is steady enough for an exposure now.
    pub fn steady(&self) -> bool {
        self.shared.control.lock().unwrap().steady
    }

    /// Whether a window touches none of the last 64 times not steady.
    /// The ending instant of a pause belongs to the steady time that follows.
    pub fn steady_between(&self, start: f64, end: f64) -> bool {
        let control = self.shared.control.lock().unwrap();
        !control.unsteady.is_empty()
            && !control
                .unsteady
                .iter()
                .any(|(from, to)| *from <= end && to.is_none_or(|to| to > start))
    }

    /// The tracker's own word for its current pause, in priority order.
    pub fn pause(&self) -> Option<&'static str> {
        let control = self.shared.control.lock().unwrap();
        if control.steady || control.state.state == "off" {
            None
        } else if control.state.state == "restarting" {
            Some("restarting")
        } else if control.trouble {
            Some("mount_trouble")
        } else if control.pushed {
            Some("pushed")
        } else if control.stepping.is_some() {
            Some("nudged")
        } else if control.measurement.iter().any(Option::is_some) {
            Some("measuring")
        } else if control.settling {
            Some(control.cause)
        } else if control.stalled {
            Some("stalled")
        } else {
            None
        }
    }

    /// The session says whether the telescope is being moved by hand.
    pub fn pushed(&self, moving: bool) {
        let mut control = self.shared.control.lock().unwrap();
        if control.state.state != "off" {
            control.pushed = moving;
            self.shared.mark(&mut control);
        }
    }

    /// The longest exposure for this turn at the target now, or no limit.
    pub fn longest_exposure_s(&self, turn_rad: f64) -> Option<f64> {
        self.exposure_limit(turn_rad, 0.0)
    }

    /// The shortest limit from now through the hour ahead, sampled each minute.
    pub fn longest_exposure_ahead_s(&self, turn_rad: f64) -> Option<f64> {
        self.longest_exposure_over_s(turn_rad, LIMIT_AHEAD_S)
    }

    /// The shortest limit at now, each whole minute and the end of this span.
    pub fn longest_exposure_over_s(&self, turn_rad: f64, span_s: f64) -> Option<f64> {
        self.exposure_limit(turn_rad, span_s)
    }

    fn exposure_limit(&self, turn_rad: f64, span_s: f64) -> Option<f64> {
        if !turn_rad.is_finite() || turn_rad <= 0.0 || !span_s.is_finite() || span_s < 0.0 {
            return None;
        }
        let target = {
            let control = self.shared.control.lock().unwrap();
            if control.state.state == "off" {
                return None;
            }
            control.state.target.clone()?
        };
        let now = self.shared.clock.now();
        let samples = (span_s / LIMIT_SAMPLE_S) as u32;
        let worst = (0..=samples)
            .map(|k| f64::from(k) * LIMIT_SAMPLE_S)
            .chain(std::iter::once(span_s))
            .map(|offset| {
                let (alt, az) = self.shared.place(&target, now + offset);
                ephemeris::altaz_rates_from_alt_az(self.shared.site.lat_deg, alt, az)
                    .field_rotation_deg_per_h
                    .to_radians()
                    .abs()
                    / 3600.0
            })
            .fold(0.0, f64::max);
        (worst >= 1e-9).then_some(turn_rad / worst)
    }

    /// Set each finite share for the next gap, held to the inclusive range 0 to 1.
    pub fn tune(&self, step_share: f64, rate_share: f64) {
        let mut control = self.shared.control.lock().unwrap();
        if step_share.is_finite() {
            control.step_share = step_share.clamp(0.0, 1.0);
        }
        if rate_share.is_finite() {
            control.rate_share = rate_share.clamp(0.0, 1.0);
        }
    }

    /// Use this pointing model for every later rate, forecast and keyhole plan.
    pub fn set_model(&self, model: Model) {
        *self.shared.model.lock().unwrap() = Arc::new(model);
    }
}

impl Steered for Tracker {
    fn target(&self) -> Option<(f64, f64)> {
        self.target()
    }
    fn target_at(&self, time: f64) -> Option<(f64, f64)> {
        self.target_at(time)
    }
    fn steer(&self, error: TrackingError) {
        self.steer(error);
    }
    fn gap(&self) -> GapFuture {
        self.gap()
    }
    fn release(&self) {
        self.release();
    }
    fn steered_by_subs(&self) -> bool {
        self.steered_by_subs()
    }
    fn longest_exposure_s(&self, turn_rad: f64) -> Option<f64> {
        self.longest_exposure_s(turn_rad)
    }
    fn longest_exposure_ahead_s(&self, turn_rad: f64) -> Option<f64> {
        self.longest_exposure_ahead_s(turn_rad)
    }
    fn longest_exposure_over_s(&self, turn_rad: f64, span_s: f64) -> Option<f64> {
        self.longest_exposure_over_s(turn_rad, span_s)
    }
    fn steady(&self) -> bool {
        self.steady()
    }
    fn steady_between(&self, start: f64, end: f64) -> bool {
        self.steady_between(start, end)
    }
    fn pause(&self) -> Option<&'static str> {
        self.pause()
    }
    fn tune(&self, step_share: f64, rate_share: f64) {
        self.tune(step_share, rate_share);
    }
}

impl Shared {
    fn pointing(&self, east_arcsec: f64, north_arcsec: f64) {
        let mut control = self.control.lock().unwrap();
        if control.state.state == "off" || !east_arcsec.is_finite() || !north_arcsec.is_finite() {
            return;
        }
        let time = self.clock.now();
        let target = control.state.target.as_ref().unwrap();
        let (ra_deg, dec_deg) = target.place(time);
        // Retain the night's cable travel through every solved azimuth, even
        // while waiting. A fresh Wind at the keyhole would forget earlier turns.
        let (_, az) = sky::alt_az(
            ra_deg + east_arcsec / (3600.0 * dec_deg.to_radians().cos()),
            dec_deg + north_arcsec / 3600.0,
            &Observer {
                lat: self.site.lat_deg,
                lon: self.site.lon_deg,
                time,
            },
        );
        self.wind.lock().unwrap().observe(az);
        // A recovery solve is evidence of where the telescope was left. It
        // must never form a correction that would pull a push back to the target.
        if control.state.state == "restarting" {
            control.restart_pointing = Some(PointingError {
                time,
                east_arcsec,
                north_arcsec,
            });
            return;
        }
        // A nudge's step, and the window after it, feed the loop no pointing (055 FR-011).
        if control.stepping.is_some() || time < control.quiet_until {
            return;
        }
        if control.state.state == "keyhole_wait" {
            if control.solve_after.is_some_and(|after| time >= after) {
                control.resume_pointing = Some(PointingError {
                    time,
                    east_arcsec,
                    north_arcsec,
                });
            }
            return;
        }
        let state = &mut control.state;
        state.samples.retain(|s| time - s.time <= 60.0);
        state.samples.push(PointingError {
            time,
            east_arcsec,
            north_arcsec,
        });
        if control.subs.is_none() {
            let mut distances: Vec<_> = control
                .state
                .samples
                .windows(2)
                .filter(|pair| {
                    let dt = pair[1].time - pair[0].time;
                    dt > 0.0 && dt <= NOISE_GAP_S
                })
                .map(|pair| {
                    (pair[1].east_arcsec - pair[0].east_arcsec)
                        .hypot(pair[1].north_arcsec - pair[0].north_arcsec)
                })
                .collect();
            let noise = if distances.len() >= NOISE_PAIRS {
                distances.sort_unstable_by(f64::total_cmp);
                let middle = distances.len() / 2;
                let median = if distances.len().is_multiple_of(2) {
                    (distances[middle - 1] + distances[middle]) / 2.0
                } else {
                    distances[middle]
                };
                Some(median / (2.0 * 2f64.ln().sqrt()))
            } else {
                None
            };
            // FR-011, owner's refinement of FR-008: while a backlash measurement
            // runs, its own 10″ settled band is also Track's dead zone.
            let dead_zone = if control.measurement.iter().any(Option::is_some) {
                SETTLE_BAND_ARCSEC
            } else {
                (*self.dead_zone.lock().unwrap() * noise.unwrap_or(0.0))
                    .max(dead_zone_floor_arcsec(control.counts))
            };
            control.state.noise_arcsec = noise;
            control.state.dead_zone_arcsec = dead_zone;
            if control.state.state == "tracking"
                && control.steady
                && control.measurement.iter().all(Option::is_none)
                && east_arcsec.hypot(north_arcsec) < dead_zone
            {
                control.has_held = true;
            }
            let Control {
                state,
                previous_pointing,
                proportional,
                proportional_until,
                has_held,
                lapsed,
                steady,
                held,
                ..
            } = &mut *control;
            // Learn from every measured interval while the subs do not steer.
            let elapsed = previous_pointing.map(|previous| time - previous);
            let interval = elapsed.filter(|dt| *dt > 0.0).unwrap_or(1.0);
            *previous_pointing = Some(time);
            *proportional = [0.0; 2];
            *proportional_until = time + interval;
            held.step = [0.0; 2];
            let target = state.target.as_ref().unwrap();
            let axis_error = self.axis_error(target, time, east_arcsec, north_arcsec);
            if !(*lapsed && *steady) && elapsed.is_some_and(|dt| dt > 0.0) {
                for i in 0..2 {
                    state.tracking_offset[i] = (state.tracking_offset[i]
                        - PROPORTIONAL_GAIN * axis_error[i] / INTEGRAL_TIME_S)
                        .clamp(-OFFSET_LIMIT, OFFSET_LIMIT);
                }
            }
            if east_arcsec.hypot(north_arcsec) >= dead_zone {
                for i in 0..2 {
                    if *lapsed && *steady {
                        held.step[i] = -PROPORTIONAL_GAIN * axis_error[i];
                    } else {
                        proportional[i] = -PROPORTIONAL_GAIN * axis_error[i] / interval;
                    }
                }
                // The owner's rule: first catch the hold with 015's unchanged
                // correction, after a start, restart or followed push. Once a
                // pointing is inside its dead zone with the push check's steadiness
                // condition (tracking, no backlash measurement or step, quiet period
                // over) AND control.steady (040's steady enough for an exposure), cap
                // every later correction, including a newly measured aim.
                // The lapsed step stays unchanged.
                if *has_held {
                    let (_, elevation) = self.axis_frame(target, time);
                    let speed = (proportional[0] * elevation.cos()).hypot(proportional[1]);
                    if speed > CORRECTION_LIMIT_ARCSEC_PER_S {
                        let scale = CORRECTION_LIMIT_ARCSEC_PER_S / speed;
                        for rate in proportional {
                            *rate *= scale;
                        }
                    }
                }
            }
        }
        drop(control);
        self.settle(time, east_arcsec, north_arcsec);
    }
}

impl Shared {
    /// Publish transitions under the control lock. A lost steady time ends the
    /// subs' claim and invalidates even errors still queued in the stack worker.
    fn mark(&self, control: &mut Control) {
        let steady = control.state.state == "tracking"
            && !control.settling
            && !control.pushed
            && !control.stalled
            && !control.trouble
            && control.measurement.iter().all(Option::is_none)
            && control.stepping.is_none();
        if steady == control.steady {
            return;
        }
        let now = self.clock.now();
        control.steady = steady;
        if steady {
            if let Some((_, to)) = control.unsteady.back_mut() {
                *to = Some(now);
            }
        } else {
            control.unsteady.push_back((now, None));
            if control.unsteady.len() > 64 {
                control.unsteady.pop_front();
            }
            control.subs = None;
            control.pending = None;
            control.held = Held::default();
            control.fresh_after = now;
        }
    }

    /// The model the loop currently plans through; a handed-over replacement
    /// shares the same backlash and crossing state through `Model::motion`.
    fn model(&self) -> Arc<Model> {
        self.model.lock().unwrap().clone()
    }

    fn end(&self, reason: String, detail: Option<String>) {
        let model = self.model();
        let mut control = self.control.lock().unwrap();
        let state = &mut control.state;
        if state.state != "off" {
            let line = match detail.as_deref().filter(|_| reason == "mount_error") {
                Some(detail) => format!("track ended: {reason}: {detail}"),
                None => format!("track ended: {reason}"),
            };
            self.journal.line(&line);
            state.state = if restartable(&reason) {
                "restarting"
            } else {
                "off"
            };
            state.ended_detail = detail.filter(|_| reason == "mount_error");
            state.ended_reason = Some(reason);
            state.tracking_offset = [0.0; 2];
        }
        control.proportional = [0.0; 2];
        control.previous_pointing = None;
        control.restart_pointing = None;
        control.subs = None;
        control.pending = None;
        control.lapsed = false;
        control.held = Held::default();
        control.corrections.clear();
        control.gaps.clear();
        control.pushed = false;
        control.trouble = false;
        control.trouble_since = None;
        control.stepping = None;
        self.mark(&mut control);
        for (i, measurement) in control.measurement.iter_mut().enumerate() {
            if measurement.take().is_some() {
                model.motion.crossing(i, false);
            }
        }
        self.cancel
            .send_modify(|generation| *generation = generation.wrapping_add(1));
    }

    /// Bound one exchange, classifying its failure with the link at that moment.
    async fn call<T>(
        &self,
        call: impl Future<Output = Result<T, tonic::Status>>,
    ) -> Result<T, Fault> {
        let words = match timeout(CALL_LIMIT, call).await {
            Ok(Ok(answer)) => return Ok(answer),
            Ok(Err(status)) => status.message().to_owned(),
            Err(_) => "no answer within 1 s".to_owned(),
        };
        let status = self.link.status().borrow().clone();
        if !status.connected
            || status
                .last_heartbeat_at
                .is_none_or(|at| at.elapsed() >= SECOND)
            || matches!(
                words.as_str(),
                "heartbeat required after link loss" | "mount command discarded by Stop"
            )
        {
            Err("link_lost".into())
        } else {
            Err(Fault {
                reason: "mount_error".into(),
                detail: Some(words),
                at_once: false,
            })
        }
    }

    /// A failed turn sends nothing else. Only a fully answered turn clears trouble.
    fn ride_out(&self, fault: Fault) -> Result<(), Fault> {
        if fault.at_once {
            return Err(fault);
        }
        let mut control = self.control.lock().unwrap();
        if control.state.state != "tracking" {
            return Err(fault);
        }
        let since = *control.trouble_since.get_or_insert_with(Instant::now);
        control.trouble = true;
        self.mark(&mut control);
        if since.elapsed() >= RIDE_OUT {
            Err(fault)
        } else {
            Ok(())
        }
    }

    fn place(&self, target: &Target, time: f64) -> (f64, f64) {
        let (ra_deg, dec_deg) = target.place(time);
        sky::alt_az(
            ra_deg,
            dec_deg,
            &Observer {
                lat: self.site.lat_deg,
                lon: self.site.lon_deg,
                time,
            },
        )
    }

    /// Parallactic angle of J2000 north and apparent altitude, in radians.
    fn axis_frame(&self, target: &Target, time: f64) -> (f64, f64) {
        let (alt, az) = self.place(target, time);
        let (ra_deg, dec_deg) = target.place(time);
        // The direction of J2000 north in the horizon tangent plane gives the
        // parallactic angle, including precession of north (as Sync::from_frame
        // does for camera up). This also avoids mixing J2000 errors with q of date.
        let (north_alt, north_az) = sky::alt_az(
            ra_deg,
            dec_deg + 1e-5,
            &Observer {
                lat: self.site.lat_deg,
                lon: self.site.lon_deg,
                time,
            },
        );
        let cross = ((north_az - az + 180.0).rem_euclid(360.0) - 180.0) * alt.to_radians().cos();
        let q = cross.atan2(north_alt - alt);
        (q, ephemeris::apparent_from_true(alt).to_radians())
    }

    fn axis_error(&self, target: &Target, time: f64, east: f64, north: f64) -> [f64; 2] {
        let (q, elevation) = self.axis_frame(target, time);
        let (sin_q, cos_q) = q.sin_cos();
        // North-through-east azimuth reverses the equatorial east direction.
        // Wallace (2002): rotate to cross-elevation/elevation, then divide by cos E.
        [
            (-cos_q * east + sin_q * north) / elevation.cos(),
            sin_q * east + cos_q * north,
        ]
    }

    fn ending(&self, target: &Target) -> Option<String> {
        let status = self.link.status().borrow().clone();
        if !status.connected
            || status
                .last_heartbeat_at
                .is_none_or(|t| t.elapsed() >= SECOND)
        {
            return Some("link_lost".into());
        }
        let now = self.clock.now();
        if sun_horizontal(self.site.lat_deg, self.site.lon_deg, now).0 >= -0.83 {
            return Some("sun_up".into());
        }
        if self.place(target, now).0 < *self.min_alt_deg.lock().unwrap() {
            return Some("too_low".into());
        }
        None
    }

    fn rates(&self, target: &Target, counts: [u32; 2]) -> Result<[f64; 2], String> {
        self.rates_at(target, counts, self.clock.now())
    }

    fn positions(&self, target: &Target, counts: [u32; 2], time: f64) -> Option<[f64; 2]> {
        let (alt, az) = self.place(target, time);
        self.model()
            .inverse(az, ephemeris::apparent_from_true(alt), counts)
    }

    fn rates_at(&self, target: &Target, counts: [u32; 2], now: f64) -> Result<[f64; 2], String> {
        let model = self.model();
        let positions = [now, now + 1.0].map(|time| {
            let (alt, az) = self.place(target, time);
            model.inverse(az, ephemeris::apparent_from_true(alt), counts)
        });
        let [Some(here), Some(next)] = positions else {
            return Err("cannot invert the pointing model".into());
        };
        // Both inverse outputs are fractional counts. Use the short angular
        // difference across the azimuth wrap (zero points need not be zero).
        Ok([0, 1].map(|i| {
            let delta = (next[i] - here[i]) * 360.0 / f64::from(counts[i]);
            if i == 0 {
                (delta + 180.0).rem_euclid(360.0) - 180.0
            } else {
                delta
            }
        }))
    }

    fn bisect(mut lo: f64, mut hi: f64, before: impl Fn(f64) -> bool) -> f64 {
        while hi - lo > TICK.as_secs_f64() {
            let mid = (lo + hi) / 2.0;
            if before(mid) {
                lo = mid;
            } else {
                hi = mid;
            }
        }
        hi
    }

    // Forecast the next 30 minutes. US1's geometric altitude rate locates a
    // maximum between samples, so even a short, grazing passage is detected.
    fn keyhole_entry(&self, target: &Target) -> Option<f64> {
        let now = self.clock.now();
        if self.place(target, now).0 >= KEYHOLE_ALT {
            return Some(now);
        }
        let rising = |t| {
            let (alt, az) = self.place(target, t);
            ephemeris::altaz_rates_from_alt_az(self.site.lat_deg, alt, az).alt_arcsec_per_s > 0.0
        };
        let mut lo = now;
        for step in 1..=30 {
            let hi = now + f64::from(step) * FORECAST_S / 30.0;
            let peak = if rising(lo) && !rising(hi) {
                Self::bisect(lo, hi, rising)
            } else {
                hi
            };
            if self.place(target, peak).0 >= KEYHOLE_ALT {
                return Some(Self::bisect(lo, peak, |t| {
                    self.place(target, t).0 < KEYHOLE_ALT
                }));
            }
            lo = hi;
        }
        None
    }

    fn keyhole_exit(&self, target: &Target) -> Result<f64, String> {
        let now = self.clock.now();
        let mut lo = now;
        // Complete the crossing already forecast. At high latitudes its exit
        // can be beyond the entry forecast's 30-minute horizon. One rotation
        // also bounds the search for a direction permanently inside the circle.
        for minute in 1..=1440 {
            let hi = now + f64::from(minute) * 60.0;
            if self.place(target, hi).0 < KEYHOLE_ALT {
                return Ok(Self::bisect(lo, hi, |t| {
                    self.place(target, t).0 >= KEYHOLE_ALT
                }));
            }
            lo = hi;
        }
        Err("target does not leave the zenith circle".into())
    }

    // Observe continuously, including long cable-unwinding slews. Wind::observe
    // takes successive directions less than half a revolution apart.
    async fn at_rest(
        &self,
        client: &mut MountClient,
        counts: [u32; 2],
        resets: u64,
    ) -> Result<[i32; 2], Fault> {
        let model = self.model();
        loop {
            let az = self.call(client.axis_state(Axis::Azimuth)).await?;
            if az.mount_resets != resets {
                return Err("the mount was power-cycled".into());
            }
            let alt = self.call(client.axis_state(Axis::Altitude)).await?;
            if alt.mount_resets != resets {
                return Err("the mount was power-cycled".into());
            }
            let positions = [az.position, alt.position];
            self.motors_at(&model, positions, counts);
            if !az.moving && !alt.moving {
                self.slewing.store(false, Ordering::Relaxed);
                return Ok(positions);
            }
            sleep(TICK).await;
        }
    }

    async fn keyhole(
        &self,
        target: &Target,
        client: &mut MountClient,
        axes: [AxisInfo; 2],
        resets: u64,
    ) -> Result<[f64; 2], Fault> {
        {
            let mut control = self.control.lock().unwrap();
            if control.state.state == "off" {
                return Err("stopped".into());
            }
            control.state.state = "keyhole_wait";
            control.settling = true;
            control.settle_until = None;
            control.cause = "overhead";
            self.mark(&mut control);
            control.state.tracking_offset = [0.0; 2];
            control.proportional = [0.0; 2];
            control.previous_pointing = None;
            control.solve_after = None;
            control.resume_pointing = None;
            let model = self.model();
            for (i, measurement) in control.measurement.iter_mut().enumerate() {
                *measurement = None;
                model.motion.crossing(i, true);
            }
        }
        self.call(client.stop_all()).await?;
        let counts = axes.map(|a| a.counts_per_revolution);
        let mut current = self.at_rest(client, counts, resets).await?;
        let exit = self.keyhole_exit(target)?;
        // The planner borrows the model this keyhole began with, even if the
        // session hands a newer one over while the slew runs.
        let model = self.model();
        let mut planner = Planner {
            model: &model,
            axes,
            current,
            wind: *self.wind.lock().unwrap(),
            site: self.site,
            min_alt: *self.min_alt_deg.lock().unwrap(),
            start: exit,
        };
        // Planner::plan aims at start + travel. The first plan estimates that
        // travel; the second subtracts it so the destination is the exit itself.
        let first = planner.plan(target)?;
        planner.start = exit - first.duration;
        let plan = planner.plan(target)?;
        for waypoint in plan.waypoints {
            for (i, axis) in AXES.into_iter().enumerate() {
                model
                    .motion
                    .moving(i, f64::from(waypoint[i]) - f64::from(current[i]));
                model.motion.crossing(i, true);
                self.slewing.store(true, Ordering::Relaxed);
                self.call(client.goto_axis(axis, waypoint[i])).await?;
            }
            current = self.at_rest(client, counts, resets).await?;
        }
        for i in 0..2 {
            model.motion.crossing(i, false);
        }
        // Neither PI nor reversal take-up runs during this wait. Solves made
        // here still observe cable wind but cannot provide the resume pointing.
        sleep(Duration::from_millis(500)).await;
        while self.clock.now() < exit || self.place(target, self.clock.now()).0 >= KEYHOLE_ALT {
            sleep(TICK).await;
        }
        self.control.lock().unwrap().solve_after = Some(self.clock.now());
        let pointing = loop {
            if let Some(p) = self.control.lock().unwrap().resume_pointing {
                break p;
            }
            sleep(TICK).await;
        };
        // The planner's last approach drove both axes positively. Take up a
        // measured gear before reversing it.
        let rates = self.rates(target, counts)?;
        let mut direction = [1.0; 2];
        for i in 0..2 {
            if rates[i] < 0.0 {
                if let Some(b) = self.model().motion.backlash().axis(i) {
                    self.take_up(client, i, -1.0, b).await?;
                    direction[i] = -1.0;
                }
            }
        }
        {
            let mut control = self.control.lock().unwrap();
            if control.state.state == "off" {
                return Err("stopped".into());
            }
            control.state.state = "tracking";
            control.solve_after = None;
            control.resume_pointing = None;
        }
        self.pointing(pointing.east_arcsec, pointing.north_arcsec);
        Ok(direction)
    }

    fn settle(&self, time: f64, east: f64, north: f64) {
        let mut measured = [None; 2];
        {
            let mut control = self.control.lock().unwrap();
            let Some(target) = control.state.target.as_ref() else {
                return;
            };
            let errors = self.axis_error(target, time, east, north);
            for i in 0..2 {
                let residual = control.encoder_residual_deg[i];
                let Some(m) = &mut control.measurement[i] else {
                    continue;
                };
                m.saw_error |= errors[i].abs() >= SETTLE_BAND_ARCSEC;
                if m.saw_error && errors[i].abs() < SETTLE_BAND_ARCSEC {
                    let since = *m.settled_since.get_or_insert(time);
                    if time - since >= 10.0 {
                        // Encoder drive minus the inverse model's feed-forward
                        // travel, removing the remaining solved error. This is
                        // the settled optical/count shift across the dead band,
                        // equivalent to integrating drive added by the PI loop.
                        measured[i] = Some((residual - m.baseline_deg - errors[i] / 3600.0).abs());
                        control.measurement[i] = None;
                    }
                } else {
                    m.settled_since = None;
                }
            }
            self.mark(&mut control);
        }
        for (i, degrees) in measured.into_iter().enumerate() {
            if let Some(degrees) = degrees {
                let model = self.model();
                if let Err(reason) = model.motion.measured(i, degrees) {
                    self.end(reason, None);
                    return;
                }
                model.motion.crossing(i, false);
            }
        }
    }

    /// Serve all live callers together, only from the once-a-second rate task.
    async fn serve_gaps(&self, movement: &mut MountClient) -> Result<(), Fault> {
        let senders: Vec<_> = std::mem::take(&mut self.control.lock().unwrap().gaps)
            .into_iter()
            .filter(|sender| !sender.is_closed())
            .collect();
        if senders.is_empty() {
            return Ok(());
        }
        let (target, counts, direction, offset, want, changed, applied, held_step) = {
            let mut control = self.control.lock().unwrap();
            // Dropping these senders answers zero, including before the first rates.
            if control.state.state != "tracking" || !control.steady {
                return Ok(());
            }
            let target = control.state.target.clone().unwrap();
            let counts = control.counts;
            let direction = control.direction;
            let claimed = control.subs.is_none() && (!control.lapsed || control.pending.is_some());
            if claimed {
                control.subs = Some(Subs::default());
                control.lapsed = false;
                control.held = Held::default();
                control.proportional = [0.0; 2];
                control.proportional_until = 0.0;
                control.previous_pointing = None;
            }
            let (_, elevation) = self.axis_frame(&target, self.clock.now());
            let sky = [elevation.cos(), 1.0];
            let deadband = [0, 1].map(|i| {
                (SUB_DEADBAND_COUNTS * 1_296_000.0 / f64::from(counts[i]))
                    .max(SUB_DEADBAND_FLOOR_ARCSEC / sky[i])
            });
            let limit = sky.map(|scale| SUB_STEP_LIMIT_ARCSEC / scale);
            let mut want = [0.0; 2];
            let mut changed = [0.0; 2];
            let mut applied = None;
            let mut held_step = false;
            if control.subs.is_none() {
                let held = std::mem::take(&mut control.held);
                held_step = held.step.iter().any(|step| *step != 0.0);
                want = [0, 1].map(|i| held.step[i].clamp(-limit[i], limit[i]));
                control.proportional = [0.0; 2];
                control.proportional_until = 0.0;
            } else if let Some(error) = control.pending.take() {
                let t1 = error.time;
                let a = self.axis_error(&target, t1, error.east_arcsec, error.north_arcsec);
                let previous = control.subs.as_ref().unwrap().previous;
                control.subs.as_mut().unwrap().idle = 0;
                for i in 0..2 {
                    if let Some((t0, a0)) = previous {
                        let dt = t1 - t0;
                        if dt > 0.0 {
                            let between: f64 = control
                                .corrections
                                .iter()
                                .filter(|c| t0 < c.time && c.time <= t1)
                                .map(|c| c.step[i])
                                .sum();
                            // Offset changes after t0 were absent for this much of
                            // the measurement. Account for even changes after t1.
                            let unseen: f64 = control
                                .corrections
                                .iter()
                                .filter(|c| c.time > t0)
                                .map(|c| c.rate[i] * (c.time.min(t1) - t0))
                                .sum();
                            let drift_rate = (a[i] - a0[i] - between + unseen) / dt;
                            if drift_rate.abs() <= 2.0 * OFFSET_LIMIT
                                && between.abs() <= 2.0 * deadband[i]
                            {
                                let old = control.state.tracking_offset[i];
                                let new = (old
                                    - (control.rate_share * drift_rate)
                                        .clamp(-SUB_RATE_STEP, SUB_RATE_STEP))
                                .clamp(-OFFSET_LIMIT, OFFSET_LIMIT);
                                changed[i] = new - old;
                                control.state.tracking_offset[i] = new;
                            }
                        }
                    }
                    let after: f64 = control
                        .corrections
                        .iter()
                        .filter(|c| c.time > t1)
                        .map(|c| c.step[i])
                        .sum();
                    let seen = a[i] + after;
                    if seen.abs() >= deadband[i] {
                        want[i] = (-control.step_share * seen).clamp(-limit[i], limit[i]);
                    }
                }
                applied = Some((t1, a));
            } else if !claimed {
                let subs = control.subs.as_mut().unwrap();
                subs.idle += 1;
                if subs.idle >= STALE_GAPS {
                    control.subs = None;
                    control.lapsed = true;
                    // Last rates have no finder proportional term: leave them in
                    // force at the lapse itself. Later gaps always refresh both.
                    return Ok(());
                }
            }
            (
                target,
                counts,
                direction,
                control.state.tracking_offset,
                want,
                changed,
                applied,
                held_step,
            )
        };
        let rates = self.rates(&target, counts)?;
        let base = [0, 1].map(|i| commanded(rates[i], direction[i], offset[i] / 3600.0, 0.0));
        let pulsed = [0, 1].map(|i| {
            commanded(
                rates[i],
                direction[i],
                offset[i] / 3600.0,
                want[i] / SUB_STEP_TIME.as_secs_f64() / 3600.0,
            )
        });
        let pulse = [0, 1].map(|i| pulsed[i] - base[i]);
        let mut began = [Instant::now(); 2];
        let has_pulse = pulse.iter().any(|p| *p != 0.0);
        let model = self.model();
        if has_pulse {
            for (i, axis) in AXES.into_iter().enumerate() {
                model.motion.moving(i, pulsed[i]);
                self.call(movement.rate_axis(axis, pulsed[i])).await?;
                began[i] = Instant::now();
            }
            sleep(SUB_STEP_TIME).await;
        }
        // Recompute feed-forward after the pulse, retaining its original base
        // for the displacement: sky motion is not part of the correction.
        let rates = self.rates(&target, counts)?;
        let mut step = [0.0; 2];
        for (i, axis) in AXES.into_iter().enumerate() {
            let rate = commanded(rates[i], direction[i], offset[i] / 3600.0, 0.0);
            model.motion.moving(i, rate);
            self.call(movement.rate_axis(axis, rate)).await?;
            if axis == Axis::Azimuth {
                self.control.lock().unwrap().sent = Some((rate, self.clock.now()));
            }
            if has_pulse {
                step[i] = pulse[i] * 3600.0 * began[i].elapsed().as_secs_f64();
            }
        }
        {
            let mut control = self.control.lock().unwrap();
            if let (Some(error), Some(subs)) = (applied, control.subs.as_mut()) {
                subs.previous = Some(error);
            }
            if applied.is_some() || held_step {
                control.corrections.push_back(Correction {
                    time: self.clock.now(),
                    step,
                    rate: changed,
                });
                if control.corrections.len() > CORRECTIONS {
                    control.corrections.pop_front();
                }
            }
        }
        let (q, elevation) = self.axis_frame(&target, self.clock.now());
        let (sin_q, cos_q) = q.sin_cos();
        let x = step[0] * elevation.cos();
        let answer = Stepped {
            east_arcsec: -cos_q * x + sin_q * step[1],
            north_arcsec: sin_q * x + cos_q * step[1],
        };
        for sender in senders {
            let _ = sender.send(answer);
        }
        Ok(())
    }

    /// `[up, right]` arcseconds in the mount's view as east and north of J2000 at `time`:
    /// the inverse of `axis_error`'s turn, with the parallactic angle at `time` (055).
    fn sky_step(&self, target: &Target, up: f64, right: f64, time: f64) -> (f64, f64) {
        let (q, _) = self.axis_frame(target, time);
        let (sin_q, cos_q) = q.sin_cos();
        (sin_q * up - cos_q * right, cos_q * up + sin_q * right)
    }

    /// The model's counts for a J2000 place at `time`, under `model` (055).
    fn inverse_at(
        &self,
        model: &Model,
        target: &Target,
        counts: [u32; 2],
        time: f64,
    ) -> Option<[f64; 2]> {
        let (alt, az) = self.place(target, time);
        model.inverse(az, ephemeris::apparent_from_true(alt), counts)
    }

    /// The two waypoints of a nudge's step (055): the end on each axis the step moves, and
    /// 0.5° before it, against the way Track drives that axis, so the gears come to rest on
    /// Track's flank. The end is the counts at `to`'s arrival less those at `from` now, added
    /// to the counts read. `Planner::through` checks the path, as a GoTo's is checked.
    fn step_path(
        &self,
        model: &Model,
        axes: [AxisInfo; 2],
        current: [i32; 2],
        direction: [f64; 2],
        from: &Target,
        to: &Target,
    ) -> Result<([i32; 2], [i32; 2]), String> {
        let now = self.clock.now();
        let counts = axes.map(|a| a.counts_per_revolution);
        let planner = Planner {
            model,
            axes,
            current,
            wind: *self.wind.lock().unwrap(),
            site: self.site,
            start: now,
            min_alt: *self.min_alt_deg.lock().unwrap(),
        };
        let here = self
            .inverse_at(model, from, counts, now)
            .ok_or("cannot invert the pointing model")?;
        let mut duration = 0.0;
        let mut waypoints = (current, current);
        // Two passes: the end is the place's counts at the arrival the first one gives.
        for _ in 0..2 {
            let there = self
                .inverse_at(model, to, counts, now + duration)
                .ok_or("cannot invert the pointing model")?;
            let mut last = current;
            for i in 0..2 {
                let mut turn = (there[i] - here[i]) * 360.0 / f64::from(counts[i]);
                if i == 0 {
                    // Azimuth turns the nearer way round.
                    turn = (turn + 180.0).rem_euclid(360.0) - 180.0;
                }
                let counted = (turn * f64::from(counts[i]) / 360.0).round();
                if !counted.is_finite() || counted.abs() > f64::from(i32::MAX) {
                    return Err("axis position is outside the mount's range".into());
                }
                last[i] = current[i]
                    .checked_add(counted as i32)
                    .ok_or("axis position is outside the mount's range")?;
            }
            let mut first = last;
            for i in 0..2 {
                if last[i] != current[i] {
                    let approach =
                        (STEP_APPROACH_DEG * f64::from(counts[i]) / 360.0).round() as i32;
                    first[i] = if direction[i] >= 0.0 {
                        last[i] - approach
                    } else {
                        last[i] + approach
                    };
                }
            }
            duration = planner.through(first, last)?;
            waypoints = (first, last);
        }
        Ok(waypoints)
    }

    /// Make a nudge's step (055): stop both axes and read them at rest, plan the step from
    /// those counts, drive each waypoint with the model's motion marked as a GoTo marks it
    /// and correction held out of the fit, then hold correction off for 1 s plus `SETTLE`.
    async fn step(
        &self,
        client: &mut MountClient,
        axes: [AxisInfo; 2],
        resets: u64,
    ) -> Result<(), Fault> {
        let model = self.model();
        let counts = axes.map(|a| a.counts_per_revolution);
        let (from, to, direction) = {
            let control = self.control.lock().unwrap();
            (
                control.stepping.clone(),
                control.state.target.clone(),
                control.direction,
            )
        };
        let (Some(from), Some(to)) = (from, to) else {
            return Err("stopped".into());
        };
        self.call(client.stop_all()).await?;
        let mut current = self.at_rest(client, counts, resets).await?;
        let (first, last) = self.step_path(&model, axes, current, direction, &from, &to)?;
        let waypoints = if first == last {
            vec![last]
        } else {
            vec![first, last]
        };
        for i in 0..2 {
            model.motion.crossing(i, true);
        }
        let driven = async {
            for waypoint in waypoints {
                for (i, axis) in AXES.into_iter().enumerate() {
                    model
                        .motion
                        .moving(i, f64::from(waypoint[i]) - f64::from(current[i]));
                    self.slewing.store(true, Ordering::Relaxed);
                    self.call(client.goto_axis(axis, waypoint[i])).await?;
                }
                current = self.at_rest(client, counts, resets).await?;
            }
            Ok::<(), Fault>(())
        }
        .await;
        for i in 0..2 {
            model.motion.crossing(i, false);
        }
        driven?;
        let mut control = self.control.lock().unwrap();
        control.stepping = None;
        control.quiet_until = self.clock.now() + 1.0 + SETTLE.as_secs_f64();
        control.settling = true;
        control.settle_until = None;
        control.cause = "nudged";
        self.mark(&mut control);
        Ok(())
    }

    async fn stop_axis(&self, client: &mut MountClient, axis: Axis) -> Result<(), Fault> {
        self.call(client.rate_axis(axis, 0.0)).await?;
        loop {
            let state = self.call(client.axis_state(axis)).await?;
            if !state.moving {
                return Ok(());
            }
            sleep(TICK).await;
        }
    }

    async fn take_up(
        &self,
        client: &mut MountClient,
        i: usize,
        direction: f64,
        degrees: f64,
    ) -> Result<(), Fault> {
        {
            let mut control = self.control.lock().unwrap();
            control.settling = true;
            control.settle_until = None;
            if control.state.state == "tracking" {
                control.cause = "reversing";
            }
            self.mark(&mut control);
        }
        let model = self.model();
        model.motion.moving(i, direction);
        model.motion.crossing(i, true);
        self.stop_axis(client, AXES[i]).await?;
        self.call(client.rate_axis(AXES[i], direction * TAKEUP_RATE))
            .await?;
        // Acceleration and braking have equal areas about this rectangular
        // pulse. Wait for rest before resuming feed-forward; never interleave
        // the one-second rate refresh with the take-up pulse.
        sleep(Duration::from_secs_f64(degrees / TAKEUP_RATE)).await;
        self.stop_axis(client, AXES[i]).await?;
        model.motion.moving(i, direction);
        model.motion.crossing(i, false);
        Ok(())
    }

    async fn guard(&self, generation: u64) -> Fault {
        let mut cancel = self.cancel.subscribe();
        let mut tick = interval(TICK);
        tick.set_missed_tick_behavior(MissedTickBehavior::Skip);
        loop {
            if *cancel.borrow_and_update() != generation {
                return "stopped".into();
            }
            let target = self.control.lock().unwrap().state.target.clone();
            if let Some(reason) = target.and_then(|target| self.ending(&target)) {
                return reason.into();
            }
            tokio::select! { biased; _ = cancel.changed() => {}, _ = tick.tick() => {} }
        }
    }

    async fn run(
        self: Arc<Self>,
        mut client: MountClient,
        axes: [AxisInfo; 2],
        mut generation: u64,
        mut resets: Option<u64>,
    ) {
        loop {
            let fault = self
                .run_until_fault(&client, axes, generation, &mut resets)
                .await;
            // Publish before StopAll; the dropped rate future cannot refresh again.
            let ended = Instant::now();
            let ended_at = self.clock.now();
            let may_restart = restartable(&fault.reason);
            self.end(fault.reason, fault.detail);
            // end() itself changes the generation. A later Stop must win both
            // while waiting and while a restart's axis reads are pending.
            generation = *self.cancel.borrow();
            let stopped = self
                .link
                .clone()
                .stop_until_acknowledged(Some(client), stop_deadline())
                .await;
            let reconnected = if may_restart {
                self.restart(axes, generation, resets, ended, ended_at)
                    .await
            } else {
                None
            };
            let Some(reconnected) = reconnected else {
                // A mount that confirmed no stop, and could not be restarted,
                // is not asked where it is.
                if stopped || may_restart {
                    self.count_the_end(axes, resets).await;
                }
                return;
            };
            client = reconnected;
        }
    }

    /// The end of tracking: count the axes, after a slew until they rest.
    async fn count_the_end(&self, axes: [AxisInfo; 2], resets: Option<u64>) {
        if self.console.is_none() {
            return;
        }
        let Some(mut client) = self.link.mount() else {
            return;
        };
        let counts = axes.map(|a| a.counts_per_revolution);
        let deadline = Instant::now() + RESTART_WITHIN;
        while Instant::now() < deadline {
            let Ok(still) = self.count(&mut client, counts, resets).await else {
                break;
            };
            // A slew brakes over a degree or two; the brake from a rate
            // of tracking covers nothing, so it is not waited out.
            if still || !self.slewing.load(Ordering::Relaxed) {
                break;
            }
            sleep(TICK).await;
        }
    }

    /// Count the turn to the axes' `positions`: into the console's count, by
    /// the degrees since the positions counted last, or without a console into
    /// this tracker's own, by the azimuth there.
    fn motors_at(&self, model: &Model, positions: [i32; 2], counts: [u32; 2]) {
        let az = |p: [i32; 2]| Some(model.predict(p.map(f64::from), counts)?.az_deg);
        let Some(turned) = &self.console else {
            if let Some(az) = az(positions) {
                self.wind.lock().unwrap().observe(az);
            }
            return;
        };
        let before = self.counted.lock().unwrap().replace(positions);
        // One model for both ends, so that a new one adds no turn.
        let by = before
            .and_then(|before| {
                Some((az(positions)? - az(before)? + 180.0).rem_euclid(360.0) - 180.0)
            })
            .unwrap_or(0.0);
        let wind = turned(by);
        *self.wind.lock().unwrap() = wind;
    }

    /// Read both axes into the count of turns, unless the mount has lost its
    /// power since `resets`, and say whether both are at rest.
    async fn count(
        &self,
        client: &mut MountClient,
        counts: [u32; 2],
        resets: Option<u64>,
    ) -> Result<bool, Fault> {
        let az = self.call(client.axis_state(Axis::Azimuth)).await?;
        let alt = self.call(client.axis_state(Axis::Altitude)).await?;
        if resets.is_none_or(|n| az.mount_resets == n && alt.mount_resets == n) {
            self.motors_at(&self.model(), [az.position, alt.position], counts);
        }
        Ok(!az.moving && !alt.moving)
    }

    async fn run_until_fault(
        &self,
        client: &MountClient,
        axes: [AxisInfo; 2],
        generation: u64,
        resets: &mut Option<u64>,
    ) -> Fault {
        let mut movement = client.clone();
        let counts = axes.map(|a| a.counts_per_revolution);
        let rates = async {
            let mut second = interval(SECOND);
            second.set_missed_tick_behavior(MissedTickBehavior::Skip);
            let mut direction = [0.0_f64; 2];
            // When each axis's corrected rate first had the other sign from the way
            // its gear is loaded, while every turn since has agreed (093 FR-001).
            let mut opposed_since: [Option<f64>; 2] = [None; 2];
            let mut keyhole_entry = None;
            let mut refresh_at = 0.0;
            'turn: loop {
                tokio::select! {
                    biased;
                    _ = self.wake.notified() => {
                        if let Err(reason) = self.serve_gaps(&mut movement).await {
                            return reason;
                        }
                        continue;
                    }
                    _ = second.tick() => {}
                }
                let state = match self.call(movement.axis_state(Axis::Azimuth)).await {
                    Ok(state) => state,
                    Err(fault) => {
                        if let Err(fault) = self.ride_out(fault) {
                            return fault;
                        }
                        continue 'turn;
                    }
                };
                {
                    let mut control = self.control.lock().unwrap();
                    if let Some((rate, sent)) = control.sent {
                        if !state.moving && rate != 0.0 {
                            control.stalled = true;
                            self.mark(&mut control);
                            if let Some((from, _)) = control.unsteady.back_mut() {
                                *from = from.min(sent);
                            }
                        }
                    }
                }
                let resets = *resets.get_or_insert(state.mount_resets);
                if state.mount_resets != resets {
                    return "the mount was power-cycled".into();
                }
                // With the finder silent only the motors say how far Track
                // turns. The azimuth just read serves, with the altitude read
                // now: high in the sky a lean moves the azimuth by degrees as
                // the altitude changes, and an old one would show that as a
                // turn at the next read of both axes.
                if self.console.is_some() {
                    // A read that fails leaves this count to the next turn.
                    if let Ok(altitude) = self.call(movement.axis_state(Axis::Altitude)).await {
                        if altitude.mount_resets == resets {
                            let positions = [state.position, altitude.position];
                            self.motors_at(&self.model(), positions, counts);
                        }
                    }
                }
                let mut now = self.clock.now();
                // The rate loop plans for the place the tracker holds, which a
                // followed push or a nudge can change between turns.
                let (followed, stepping, target) = {
                    let mut control = self.control.lock().unwrap();
                    (
                        std::mem::take(&mut control.followed),
                        control.stepping.is_some(),
                        control.state.target.clone(),
                    )
                };
                let Some(target) = target else {
                    return "stopped".into();
                };
                let model = self.model();
                if followed {
                    refresh_at = 0.0;
                }
                // A nudge's step is made in this turn, and the rates follow it (055).
                if stepping {
                    if let Err(reason) = self.step(&mut movement, axes, resets).await {
                        return reason;
                    }
                    // The dwell's count restarts from the place the step reached, as
                    // after a keyhole's slew, with the rate loop's second restarted.
                    opposed_since = [None; 2];
                    refresh_at = 0.0;
                    second.reset();
                    now = self.clock.now();
                }
                if now >= refresh_at {
                    keyhole_entry = self.keyhole_entry(&target);
                    refresh_at = now + 60.0;
                }
                if keyhole_entry.is_some_and(|entry| now >= entry) {
                    direction = match self.keyhole(&target, &mut movement, axes, resets).await {
                        Ok(direction) => direction,
                        Err(reason) => return reason,
                    };
                    keyhole_entry = None;
                    opposed_since = [None; 2];
                    refresh_at = 0.0;
                    second.reset();
                    now = self.clock.now();
                }
                let rates = match self.rates(&target, counts) {
                    Ok(rates) => rates,
                    Err(reason) => return reason.into(),
                };
                // One reading of the tracking offset serves the whole turn: the gear's
                // way, the dwell's count and every rate sent below.
                let offset = self.control.lock().unwrap().state.tracking_offset;
                for i in 0..2 {
                    let corrected = rates[i] + offset[i] / 3600.0;
                    let next = if corrected == 0.0 {
                        direction[i]
                    } else {
                        corrected.signum()
                    };
                    if next == 0.0 {
                        continue;
                    }
                    // A start's first turn takes the gear's way at once (015). A gear
                    // loaded the other way is turned round only once the corrected rate
                    // has had `next`'s sign at every turn for the dwell (093 FR-001).
                    let first = direction[i] == 0.0;
                    let turn = if first {
                        next < 0.0
                    } else if next == direction[i] {
                        opposed_since[i] = None;
                        false
                    } else {
                        let since = *opposed_since[i].get_or_insert(now);
                        now - since >= REVERSE_DWELL
                    };
                    if turn {
                        opposed_since[i] = None;
                        if let Some(b) = model.motion.backlash().axis(i) {
                            if let Err(reason) = self.take_up(&mut movement, i, next, b).await {
                                return reason;
                            }
                        } else {
                            if let Err(reason) = self.stop_axis(&mut movement, AXES[i]).await {
                                return reason;
                            }
                            let state = match self.call(movement.axis_state(AXES[i])).await {
                                Ok(s) => s,
                                Err(fault) => return fault,
                            };
                            let expected =
                                self.positions(&target, counts, self.clock.now()).unwrap();
                            {
                                let mut control = self.control.lock().unwrap();
                                control.measurement[i] = Some(Measurement {
                                    baseline_deg: (f64::from(state.position) - expected[i]) * 360.0
                                        / f64::from(counts[i]),
                                    saw_error: false,
                                    settled_since: None,
                                });
                                self.mark(&mut control);
                            }
                            model.motion.crossing(i, true);
                        }
                    }
                    if turn || first {
                        direction[i] = next;
                    }
                }
                // Read counts at the same model time as the rates. Pointings
                // use this residual only to measure a settled dead band.
                for i in 0..2 {
                    if self.control.lock().unwrap().measurement[i].is_some() {
                        let state = match self.call(movement.axis_state(AXES[i])).await {
                            Ok(s) => s,
                            Err(fault) => {
                                if let Err(fault) = self.ride_out(fault) {
                                    return fault;
                                }
                                continue 'turn;
                            }
                        };
                        let expected = self.positions(&target, counts, self.clock.now()).unwrap();
                        self.control.lock().unwrap().encoder_residual_deg[i] =
                            (f64::from(state.position) - expected[i]) * 360.0
                                / f64::from(counts[i]);
                    }
                }
                let proportional = {
                    let control = self.control.lock().unwrap();
                    [0, 1].map(|i| {
                        if self.clock.now() < control.proportional_until {
                            control.proportional[i] / 3600.0
                        } else {
                            0.0
                        }
                    })
                };
                self.control.lock().unwrap().direction = direction;
                for (i, axis) in AXES.into_iter().enumerate() {
                    let rate =
                        commanded(rates[i], direction[i], offset[i] / 3600.0, proportional[i]);
                    model.motion.moving(i, rate);
                    if let Err(fault) = self.call(movement.rate_axis(axis, rate)).await {
                        if let Err(fault) = self.ride_out(fault) {
                            return fault;
                        }
                        continue 'turn;
                    }
                    if axis == Axis::Azimuth {
                        self.control.lock().unwrap().sent = Some((rate, self.clock.now()));
                    }
                }
                let mut control = self.control.lock().unwrap();
                control.stalled = false;
                control.trouble = false;
                control.trouble_since = None;
                if control.settling {
                    match control.settle_until {
                        None => control.settle_until = Some(Instant::now() + SETTLE),
                        Some(until) if Instant::now() >= until => {
                            control.settling = false;
                            control.settle_until = None;
                        }
                        Some(_) => {}
                    }
                }
                self.mark(&mut control);
            }
        };
        tokio::select! {
            biased;
            reason = self.guard(generation) => reason,
            reason = rates => reason,
        }
    }

    /// Wait for a fresh pointing and both axes, without outliving Stop or the
    /// ten-second window. No motion is sent until publication under the state lock.
    async fn restart(
        &self,
        axes: [AxisInfo; 2],
        generation: u64,
        resets: Option<u64>,
        ended: Instant,
        ended_at: f64,
    ) -> Option<MountClient> {
        let mut cancel = self.cancel.subscribe();
        let attempt = async {
            let mut second = interval_at(ended + SECOND, SECOND);
            second.set_missed_tick_behavior(MissedTickBehavior::Skip);
            loop {
                second.tick().await;
                let target = {
                    let control = self.control.lock().unwrap();
                    if *self.cancel.borrow() != generation || control.state.state != "restarting" {
                        return None;
                    }
                    control.state.target.clone()?
                };
                if let Some(reason) = self.ending(&target) {
                    if reason != "link_lost" {
                        self.end(reason, None);
                        return None;
                    }
                    continue;
                }
                if !self
                    .control
                    .lock()
                    .unwrap()
                    .restart_pointing
                    .is_some_and(|p| p.time > ended_at)
                {
                    continue;
                }
                let Some(mut client) = self.link.mount() else {
                    continue;
                };
                let mut answered = true;
                for axis in AXES {
                    match self.call(client.axis_state(axis)).await {
                        Ok(state) if resets.is_some_and(|n| state.mount_resets != n) => {
                            self.end("the mount was power-cycled".into(), None);
                            return None;
                        }
                        Ok(_) => {}
                        Err(_) => {
                            answered = false;
                            break;
                        }
                    }
                }
                if !answered {
                    continue;
                }
                // Guards can change while the axes answer, too.
                if let Some(reason) = self.ending(&target) {
                    if reason != "link_lost" {
                        self.end(reason, None);
                        return None;
                    }
                    continue;
                }
                let mut control = self.control.lock().unwrap();
                if *self.cancel.borrow() != generation || control.state.state != "restarting" {
                    return None;
                }
                let mut target = control.state.target.clone()?;
                let p = control.restart_pointing?;
                if p.east_arcsec.hypot(p.north_arcsec) > PUSH_THRESHOLD_DEG * 3600.0 {
                    let (ra, dec) = target.place(p.time);
                    target.hold(
                        (ra + p.east_arcsec / (3600.0 * dec.to_radians().cos())).rem_euclid(360.0),
                        dec + p.north_arcsec / 3600.0,
                        p.time,
                    );
                }
                let reason = control.state.ended_reason.clone()?;
                *control = Control {
                    counts: axes.map(|a| a.counts_per_revolution),
                    axes: Some(axes),
                    settling: true,
                    cause: "starting",
                    unsteady: VecDeque::from([(f64::NEG_INFINITY, None)]),
                    step_share: SUB_STEP_SHARE,
                    rate_share: SUB_RATE_SHARE,
                    state: State {
                        state: "tracking",
                        target: Some(target),
                        ..State::default()
                    },
                    ..Control::default()
                };
                self.journal
                    .line(&format!("track restarted after {reason}"));
                return Some(client);
            }
        };
        tokio::select! {
            biased;
            _ = cancel.changed() => None,
            _ = sleep_until(ended + RESTART_WITHIN) => {
                let mut control = self.control.lock().unwrap();
                if *self.cancel.borrow() == generation && control.state.state == "restarting" {
                    control.state.state = "off";
                    self.mark(&mut control);
                    let reason = control.state.ended_reason.as_deref().unwrap();
                    self.journal.line(&format!("track not restarted: {reason} lasted 10 s"));
                }
                None
            }
            result = attempt => result,
        }
    }
}

fn restartable(reason: &str) -> bool {
    matches!(reason, "mount_error" | "link_lost")
}

/// Forget the correction's memory for the place now held: the proportional term, the
/// previous pointing, the error samples and their noise, the subs' claim, the pending
/// and held steps, a lapse and a push by hand. Errors measured at the old place, or steps held for it,
/// would steer back toward it by up to 30 arcseconds a gap (036 FR-011).
fn forget(control: &mut Control, now: f64) {
    control.proportional = [0.0; 2];
    control.previous_pointing = None;
    clear_noise(control);
    control.subs = None;
    control.pending = None;
    control.lapsed = false;
    control.held = Held::default();
    control.fresh_after = now;
    control.pushed = false;
}

/// Drop the pointing pairs and their measurement without changing the learned rate.
fn clear_noise(control: &mut Control) {
    control.state.samples.clear();
    control.state.noise_arcsec = None;
    control.state.dead_zone_arcsec = if control.counts.contains(&0) {
        0.0
    } else {
        dead_zone_floor_arcsec(control.counts)
    };
}

/// Whether Track can take a nudge now (055): tracking, with no backlash measured, and no
/// earlier step still to be made or being made.
fn may_nudge(control: &Control) -> Result<(), String> {
    if control.state.state != "tracking" || control.measurement.iter().any(Option::is_some) {
        return Err("Track is not tracking yet".into());
    }
    if control.stepping.is_some() {
        return Err("the mount is already moving".into());
    }
    Ok(())
}

/// The J2000 place `east` and `north` arcseconds from `target`, as `Shared::pointing`
/// measures a place's errors (east is RA times cos declination) (055).
fn moved(target: &Target, east: f64, north: f64) -> Target {
    Target {
        ra_deg: (target.ra_deg + east / (3600.0 * target.dec_deg.to_radians().cos()))
            .rem_euclid(360.0),
        dec_deg: target.dec_deg + north / 3600.0,
        ..target.clone()
    }
}

/// The corrected rate, feed-forward plus the tracking offset, plus an extra rate, or zero
/// instead of unloading an axis's gear: zero where the corrected rate has the other sign
/// from the way the gear is loaded, or where the total is against that way (093 FR-002).
/// Inputs and answer are degrees per second.
fn commanded(rate: f64, direction: f64, offset: f64, extra: f64) -> f64 {
    let base = rate + offset;
    if base.signum() != direction || (base + extra) * direction < 0.0 {
        0.0
    } else {
        base + extra
    }
}

#[cfg(test)]
mod tests {
    // US2-S6 oracle: two counts of the coarser axis, 2 * 1,296,000 / 1,620,000.
    #[test]
    fn dead_zone_floor_uses_the_coarser_axis_in_either_order() {
        for counts in [[1_620_000, 3_240_000], [3_240_000, 1_620_000]] {
            assert!((super::dead_zone_floor_arcsec(counts) - 1.6).abs() <= 1e-12);
        }
    }
}
