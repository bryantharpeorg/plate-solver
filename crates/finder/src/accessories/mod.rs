//! What is plugged into the scope node's computer besides its cameras and the mount
//! (099). The node lists it and runs it when told to. The console reads the list and
//! what is ready every 5 s, and decides when one is used: by itself, but only while the
//! telescope rests, and not over and over, because connecting a box can cost the
//! node's computer its USB.
pub mod problem;
pub(crate) mod routes;

use crate::{api, link::LinkManager, session::Clock, AppState};
use problem::{Judge, Problem};
use scope_link::proto::{self, AccessoryState, DewReply};
use serde::Serialize;
use std::{
    future::Future,
    pin::Pin,
    sync::{Arc, Mutex, Weak},
    time::Duration,
};
use tokio::{
    task::JoinSet,
    time::{self, Instant, MissedTickBehavior},
};
use tonic::Code;

/// How often the node is asked, and how long each answer may take.
const EVERY: Duration = Duration::from_secs(5);
/// How long a list or a reading is one of now.
const FRESH: Duration = Duration::from_secs(15);
/// How long the telescope has rested before anything is started.
const REST: Duration = Duration::from_secs(10);
/// How often the console asks whether it rests.
const LOOK: Duration = Duration::from_secs(1);
/// How many starts of one accessory the console makes by itself within `STARTS_WITHIN`.
const STARTS: usize = 3;
const STARTS_WITHIN: Duration = Duration::from_secs(6 * 60 * 60);

/// The kinds this console knows. One of any other kind is left out and never used.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    DewHeaters,
}
impl Kind {
    fn from_wire(kind: &str) -> Option<Self> {
        match kind {
            "dew_heaters" => Some(Self::DewHeaters),
            _ => None,
        }
    }
}

/// One accessory as `GET /api/accessories` answers it.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct AccessoryView {
    /// The node's own name for it; nothing is to be read into it.
    pub id: String,
    pub kind: Kind,
    pub model: String,
    /// `no_link`, `not_plugged_in`, `waiting`, `starting`, `ready` or `not_answering`.
    pub state: &'static str,
    /// Console Unix seconds of the last good reading, also once the box is gone.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub read_at: Option<f64>,
    /// The one thing that is the matter with it; none when all is well.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub problem: Option<Problem>,
    /// Only while it is `ready`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub dew: Option<DewView>,
}

/// What dew heaters read. Without an air sensor there is nothing of the air.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct DewView {
    /// Whether the box runs the heaters by itself.
    pub auto: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub air_c: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub humidity: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub dew_point_c: Option<f64>,
    /// Whether dew is likely; never without the air.
    pub likely: bool,
    pub heaters: Vec<HeaterView>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct HeaterView {
    pub socket: String,
    /// To a whole number: the box keeps half heat as 49.8 %.
    pub percent: f64,
    /// To a tenth, as the box measures.
    pub amps: f64,
}

impl DewView {
    fn new(reading: &DewReply, likely: bool) -> Self {
        let heaters = reading.heaters.iter().map(|heater| HeaterView {
            socket: heater.socket.clone(),
            percent: heater.percent.round(),
            amps: (heater.amps * 10.0).round() / 10.0,
        });
        Self {
            auto: reading.automatic,
            air_c: reading.air_c,
            humidity: reading.humidity,
            dew_point_c: reading.dew_point_c,
            likely,
            heaters: heaters.collect(),
        }
    }
}

/// What the telescope did last: the start of its latest motion, and its latest imaging
/// frame. While it rests a new one tells of work that was over between two looks.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct LastWork {
    motion: Option<f64>,
    frame: Option<u64>,
}

/// Asks whether the telescope rests: what it did last, or None while it is at something.
pub(crate) type AtRest =
    Box<dyn Fn() -> Pin<Box<dyn Future<Output = Option<LastWork>> + Send>> + Send + Sync>;

/// What `console`'s telescope did last, or None while it is at something: a move, a
/// nudge, a GoTo, Track, a second sync, an imaging run, an imaging plan that has not
/// ended, or a frame or a holder of the imaging camera.
pub(crate) async fn at_rest(console: &AppState) -> Option<LastWork> {
    // The record is held while a motion is being started, which may take a while.
    let record = time::timeout(LOOK, console.motion.lock()).await.ok()?;
    let motion = record.as_ref().map(|motion| motion.since);
    drop(record);
    let session = console.session().snapshot(console.clock.now());
    let goto = console.goto().and_then(|goto| goto.progress());
    let axis_move = console.axis_move.lock().unwrap().clone();
    let second_sync = {
        let second = console.second_sync.lock().unwrap();
        let watch = second.watch.as_ref();
        watch.is_some_and(|watch| !watch.is_finished())
    };
    let run = console.imaging_runner().and_then(|runner| runner.view());
    let imaging = console.imaging();
    let frame = imaging.as_ref().and_then(|imaging| imaging.latest_frame());
    let works = api::motion_running(axis_move.as_ref(), goto.as_ref(), &session)
        || session.track.is_some_and(|track| track.wanted)
        || second_sync
        || run.is_some_and(|run| run.ended.is_none())
        || console.imaging_plan().is_some_and(|plan| plan.active())
        || imaging.is_some_and(|imaging| imaging.holder().is_some())
        || frame.is_some_and(|(_, taking)| taking);
    (!works).then_some(LastWork {
        motion,
        frame: frame.map(|(id, _)| id),
    })
}

/// One accessory the console has seen since it started.
struct Known {
    id: String,
    kind: Kind,
    model: String,
    /// As the node last said; None when its latest list does not have it.
    listed: Option<AccessoryState>,
    /// When the console sent its starts, whatever came of them; the latest is last.
    starts: Vec<Instant>,
    /// The latest reading since it was last started.
    reading: Option<(Instant, DewReply)>,
    read_at: Option<f64>,
    judge: Judge,
}
impl Known {
    /// Whether the console may start it by itself.
    fn has_starts_left(&self, now: Instant) -> bool {
        let counts = |start: &&Instant| now.duration_since(**start) < STARTS_WITHIN;
        self.starts.iter().filter(counts).count() < STARTS
    }

    /// Its state, with the reading of now that `ready` has. `asked` is when the latest
    /// list was asked for, None when there is no link or no fresh list.
    fn state(&self, now: Instant, asked: Option<Instant>) -> (&'static str, Option<&DewReply>) {
        let Some(asked) = asked else {
            return ("no_link", None);
        };
        if self.starts.last().is_some_and(|start| *start >= asked) {
            // That list was from before the start.
            return ("starting", None);
        }
        let Some(listed) = self.listed else {
            return ("not_plugged_in", None);
        };
        let state = match listed {
            AccessoryState::Unused if self.has_starts_left(now) => "waiting",
            AccessoryState::Starting => "starting",
            AccessoryState::Ready => {
                let fresh = |(at, _): &&(Instant, DewReply)| now.duration_since(*at) <= FRESH;
                return match self.reading.as_ref().filter(fresh) {
                    Some((_, reading)) => ("ready", Some(reading)),
                    None => ("starting", None),
                };
            }
            AccessoryState::Unused
            | AccessoryState::NotAnswering
            | AccessoryState::NoDriver
            | AccessoryState::Unspecified => "not_answering",
        };
        (state, None)
    }
}

#[derive(Default)]
struct Held {
    /// When the latest list that was answered was asked for.
    asked: Option<Instant>,
    /// In the order in which the console first saw them.
    known: Vec<Known>,
    /// Since when the telescope rests, and what it did last; None while it is at
    /// something.
    rest: Option<(Instant, LastWork)>,
}
impl Held {
    fn of(&mut self, id: &str) -> Option<&mut Known> {
        self.known.iter_mut().find(|known| known.id == id)
    }

    /// When the latest list was asked for; None when there is no link, or that list is
    /// not one of now.
    fn asked(&self, now: Instant, connected: bool) -> Option<Instant> {
        let fresh = |asked: &Instant| now.duration_since(*asked) <= FRESH;
        self.asked.filter(fresh).filter(|_| connected)
    }

    /// Tell the judge of each that is not ready now. It is done before anything new is
    /// taken, so that no lapse between two polls is missed.
    fn note_lapses(&mut self, now: Instant, connected: bool) {
        let asked = self.asked(now, connected);
        for known in &mut self.known {
            if known.state(now, asked).0 != "ready" {
                known.judge.not_ready();
            }
        }
    }
}

/// The paired node's accessories as the console knows them. Dropping it ends its tasks.
pub struct Accessories {
    link: Arc<LinkManager>,
    clock: Arc<dyn Clock>,
    at_rest: AtRest,
    held: Mutex<Held>,
    /// Neither owns the accessories, not even while it waits for an answer.
    tasks: Mutex<JoinSet<()>>,
}

impl Accessories {
    /// Follow the node's accessories from now on.
    pub(crate) fn start(
        link: Arc<LinkManager>,
        clock: Arc<dyn Clock>,
        at_rest: AtRest,
    ) -> Arc<Self> {
        let this = Arc::new(Self {
            link,
            clock,
            at_rest,
            held: Mutex::default(),
            tasks: Mutex::default(),
        });
        let mut tasks = this.tasks.lock().unwrap();
        let (looking, polling) = (Arc::downgrade(&this), Arc::downgrade(&this));
        let (linked, mut status) = (Arc::downgrade(&this), this.link.status());
        tasks.spawn(async move {
            let mut every = every(LOOK);
            loop {
                every.tick().await;
                if look(&looking).await.is_none() {
                    return;
                }
            }
        });
        tasks.spawn(async move {
            let mut every = every(EVERY);
            loop {
                every.tick().await;
                if poll(&polling).await.is_none() {
                    return;
                }
            }
        });
        tasks.spawn(async move {
            // A link that is lost and back between two polls was lost all the same.
            while status.wait_for(|link| !link.connected).await.is_ok() {
                let Some(this) = linked.upgrade() else {
                    return;
                };
                let now = Instant::now();
                this.held.lock().unwrap().note_lapses(now, false);
                drop(this);
                if status.wait_for(|link| link.connected).await.is_err() {
                    return;
                }
            }
        });
        drop(tasks);
        this
    }

    /// Every accessory the console knows, in the order in which it first saw them.
    pub fn view(&self) -> Vec<AccessoryView> {
        let now = Instant::now();
        let connected = self.link.status().borrow().connected;
        let held = self.held.lock().unwrap();
        let asked = held.asked(now, connected);
        let views = held.known.iter().map(|known| {
            let (state, reading) = known.state(now, asked);
            AccessoryView {
                id: known.id.clone(),
                kind: known.kind,
                model: known.model.clone(),
                state,
                read_at: known.read_at,
                problem: known.judge.problem(now, state, known.listed, reading),
                dew: reading.map(|read| DewView::new(read, known.judge.likely(read))),
            }
        });
        views.collect()
    }

    /// Take the node's list, asked for at `asked`, and answer what is ready there.
    fn take_list(&self, asked: Instant, list: Vec<proto::Accessory>) -> Vec<(String, Kind)> {
        let mut held = self.held.lock().unwrap();
        held.note_lapses(Instant::now(), true);
        held.asked = Some(asked);
        for known in &mut held.known {
            known.listed = None;
        }
        for one in list {
            let Some(kind) = Kind::from_wire(&one.kind) else {
                continue;
            };
            let listed = Some(one.state());
            if let Some(known) = held.of(&one.id) {
                known.listed = listed;
            } else {
                held.known.push(Known {
                    id: one.id,
                    kind,
                    model: one.model,
                    listed,
                    starts: Vec::new(),
                    reading: None,
                    read_at: None,
                    judge: Judge::default(),
                });
            }
        }
        let mut ready = Vec::new();
        for known in &mut held.known {
            known.judge.take_listed(asked, known.listed);
            if known.listed == Some(AccessoryState::Ready) {
                ready.push((known.id.clone(), known.kind));
            } else {
                // It counts for no later start.
                known.reading = None;
            }
        }
        ready
    }

    fn take_reading(&self, id: &str, reading: DewReply) {
        let (at, now) = (self.clock.now(), Instant::now());
        let mut held = self.held.lock().unwrap();
        held.note_lapses(now, true);
        if let Some(known) = held.of(id) {
            known.judge.take_reading(now, &reading);
            known.reading = Some((now, reading));
            known.read_at = Some(at);
        }
    }

    /// Those the console would start by itself now, were the telescope at rest.
    fn unused(&self) -> Vec<String> {
        let now = Instant::now();
        let held = self.held.lock().unwrap();
        let due = held.known.iter().filter(|known| {
            known.listed == Some(AccessoryState::Unused) && known.has_starts_left(now)
        });
        due.map(|known| known.id.clone()).collect()
    }

    /// Note a start in the moment in which it is sent.
    fn note_start(&self, id: &str) {
        let now = Instant::now();
        if let Some(known) = self.held.lock().unwrap().of(id) {
            let counts = |start: &Instant| now.duration_since(*start) < STARTS_WITHIN;
            known.starts.retain(counts);
            known.starts.push(now);
            known.judge.take_start(now);
        }
    }

    /// Take what the node answered to a start in the place of what it had listed.
    fn take_started(&self, id: &str, started: &proto::Accessory) {
        if let Some(known) = self.held.lock().unwrap().of(id) {
            known.listed = Some(started.state());
            known.judge.take_started(started.state());
        }
    }

    /// Note what a look at the telescope found, and answer whether it has rested enough.
    fn take_look(&self, found: Option<LastWork>) -> bool {
        let now = Instant::now();
        let mut held = self.held.lock().unwrap();
        held.rest = match (found, held.rest) {
            (Some(work), Some((since, last))) if work == last => Some((since, last)),
            (Some(work), _) => Some((now, work)),
            (None, _) => None,
        };
        held.rest
            .is_some_and(|(since, _)| now.duration_since(since) >= REST)
    }
}

fn every(period: Duration) -> time::Interval {
    let mut every = time::interval(period);
    every.set_missed_tick_behavior(MissedTickBehavior::Skip);
    every
}

/// Look at the telescope once: whether it has rested enough, or None when the console
/// is gone.
async fn look(this: &Weak<Accessories>) -> Option<bool> {
    let found = (this.upgrade()?.at_rest)();
    let found = found.await;
    Some(this.upgrade()?.take_look(found))
}

/// Ask the node for its list and for what is ready, and have used what is due. None
/// when the console is gone.
async fn poll(this: &Weak<Accessories>) -> Option<()> {
    let Some(mut client) = this.upgrade()?.link.accessories() else {
        return Some(());
    };
    let asked = Instant::now();
    let list = match time::timeout(EVERY, client.list()).await {
        Ok(Ok(list)) => list,
        // A node built before accessories has none.
        Ok(Err(status)) if status.code() == Code::Unimplemented => Vec::new(),
        Ok(Err(_)) | Err(_) => return Some(()),
    };
    let ready = this.upgrade()?.take_list(asked, list);
    for (id, kind) in ready {
        match kind {
            Kind::DewHeaters => {
                if let Ok(Ok(reading)) = time::timeout(EVERY, client.dew(&id)).await {
                    this.upgrade()?.take_reading(&id, reading);
                }
            }
        }
    }
    let unused = this.upgrade()?.unused();
    for id in unused {
        // In the moment before each call, for something may just have begun.
        if !look(this).await? {
            break;
        }
        this.upgrade()?.note_start(&id);
        if let Ok(Ok(started)) = time::timeout(EVERY, client.use_accessory(&id)).await {
            this.upgrade()?.take_started(&id, &started);
        }
    }
    Some(())
}
