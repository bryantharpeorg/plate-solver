//! What is plugged into the scope node's computer besides its cameras and the mount
//! (099). The node lists it and runs it when told to. The console reads the list and
//! what is ready every 5 s, and decides when one is used: by itself, but only while the
//! telescope rests, and not over and over, because connecting a box can cost the
//! node's computer its USB. What somebody said of one, and whether a start of it is
//! under way, it keeps in a file.
pub mod heat;
mod kept;
pub mod problem;
pub(crate) mod routes;

use crate::{
    api::{self, ApiError},
    link::LinkManager,
    session::{Clock, Session},
    setup, AppState,
};
use axum::http::StatusCode;
use kept::{Kept, One};
use problem::{Judge, Problem, AT_START};
use scope_link::proto::{self, AccessoryState, DewReply};
use serde::Serialize;
use std::{
    collections::{BTreeMap, HashMap},
    future::Future,
    io,
    path::Path,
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
/// The first solar noon this long after it was left out ends the night, in seconds: who
/// sets up by day says it before noon and means the coming night.
const LEFT_OUT_S: f64 = 6.0 * 3600.0;

const NO_NODE: &str = "the scope node is not connected";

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
    /// `left_out`, `no_link`, `not_plugged_in`, `waiting`, `starting`, `ready` or
    /// `not_answering`.
    pub state: &'static str,
    /// Whether somebody has looked at it since it was first listed.
    pub seen: bool,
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

/// What each socket warms, by its letter; empty for one with nothing on it.
type Names = BTreeMap<String, String>;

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
    /// What it warms, once somebody has said so; empty when nothing hangs there.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    /// To a whole number: the box keeps half heat as 49.8 %.
    pub percent: f64,
    /// To a tenth, as the box measures.
    pub amps: f64,
}

impl DewView {
    fn new(reading: &DewReply, likely: bool, names: &Names) -> Self {
        let heaters = reading.heaters.iter().map(|heater| HeaterView {
            socket: heater.socket.clone(),
            name: names.get(&heater.socket).cloned(),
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

/// One accessory the console knows: it has listed it, or its file remembers it.
struct Known {
    kept: One,
    kind: Kind,
    /// As the node last said; None when its latest list does not have it.
    listed: Option<AccessoryState>,
    /// When the latest list without it was asked for.
    missed: Option<Instant>,
    /// When the console sent its starts, whatever came of them; the latest is last.
    starts: Vec<Instant>,
    /// Somebody asked for a start, and it has not gone out yet.
    asked_for: bool,
    /// The latest reading since it was last started.
    reading: Option<(Instant, DewReply)>,
    read_at: Option<f64>,
    /// The sockets of the latest reading there was; None before the first.
    sockets: Option<Vec<String>>,
    judge: Judge,
    /// Held while its heat is being set: one setting at a time.
    turn: Arc<tokio::sync::Mutex<()>>,
}
impl Known {
    fn new(kept: One, kind: Kind) -> Self {
        Self {
            kept,
            kind,
            listed: None,
            missed: None,
            starts: Vec::new(),
            asked_for: false,
            reading: None,
            read_at: None,
            sockets: None,
            judge: Judge::default(),
            turn: Arc::default(),
        }
    }

    /// Whether the console may start it by itself, with the link last seen `down` then:
    /// it has a start left, and its last one did not take the computer down. That one
    /// did, as far as anybody can tell, when it was under way as the link or this
    /// console went down.
    fn starts_by_itself(&self, now: Instant, down: Option<Instant>) -> bool {
        let counts = |start: &&Instant| now.duration_since(**start) < STARTS_WITHIN;
        let unharmed = self.starts.last().is_some_and(|start| Some(*start) > down);
        (!self.kept.starting || unharmed) && self.starts.iter().filter(counts).count() < STARTS
    }

    /// Whether it is to be started once the telescope rests.
    fn is_due(&self, now: Instant, down: Option<Instant>) -> bool {
        match self.listed {
            None | Some(AccessoryState::Starting | AccessoryState::Ready) => false,
            Some(AccessoryState::Unused) if self.starts_by_itself(now, down) => true,
            Some(_) => self.asked_for,
        }
    }

    /// Its state, whether or not it is left out, with the reading of now that `ready`
    /// has. `asked` is when the latest list was asked for, None when there is no link or
    /// no fresh list.
    fn state(
        &self,
        now: Instant,
        asked: Option<Instant>,
        down: Option<Instant>,
    ) -> (&'static str, Option<&DewReply>) {
        let Some(asked) = asked else {
            return ("no_link", None);
        };
        if self.starts.last().is_some_and(|start| *start >= asked) {
            // That list was from before the start.
            return ("starting", None);
        }
        let state = match self.listed {
            None => "not_plugged_in",
            Some(AccessoryState::Starting) => "starting",
            Some(AccessoryState::Ready) => {
                let fresh = |(at, _): &&(Instant, DewReply)| now.duration_since(*at) <= FRESH;
                return match self.reading.as_ref().filter(fresh) {
                    Some((_, reading)) => ("ready", Some(reading)),
                    None => ("starting", None),
                };
            }
            Some(_) if self.is_due(now, down) => "waiting",
            Some(
                AccessoryState::Unused
                | AccessoryState::NotAnswering
                | AccessoryState::NoDriver
                | AccessoryState::Unspecified,
            ) => "not_answering",
        };
        (state, None)
    }

    /// Take the state in which a list that was asked for at `asked` has it, or that it
    /// does not have it.
    fn take_listed(
        &mut self,
        asked: Instant,
        listed: Option<AccessoryState>,
        down: Option<Instant>,
    ) {
        self.listed = listed;
        self.judge.take_listed(asked, listed);
        let Some(state) = listed else {
            self.missed = Some(asked);
            self.asked_for = false;
            return;
        };
        let start = self.starts.last().copied();
        let stayed = start.is_some_and(|start| asked >= start + AT_START && Some(start) > down);
        let back = self.missed > start.max(down);
        if stayed || back {
            self.kept.starting = false;
        }
        self.take_state(state);
    }

    /// Once it is ready, its start did no harm, and nobody has to start it any more.
    fn take_state(&mut self, state: AccessoryState) {
        if state == AccessoryState::Ready {
            self.kept.starting = false;
            self.asked_for = false;
        }
    }
}

#[derive(Default)]
struct Held {
    /// When the latest list that was answered was asked for.
    asked: Option<Instant>,
    /// When the link was last seen down.
    down: Option<Instant>,
    /// In the order in which the console first saw them.
    known: Vec<Known>,
    /// The starts of those that were forgotten, which count all the same.
    forgotten: HashMap<String, Vec<Instant>>,
    /// Since when the telescope rests, and what it did last; None while it is at
    /// something.
    rest: Option<(Instant, LastWork)>,
    kept: Kept,
}
impl Held {
    fn of(&mut self, id: &str) -> Option<&mut Known> {
        self.known.iter_mut().find(|known| known.kept.id == id)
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
            if known.state(now, asked, self.down).0 != "ready" {
                known.judge.not_ready();
            }
        }
    }

    fn lose_link(&mut self, now: Instant) {
        self.down = Some(now);
        self.note_lapses(now, false);
    }

    /// What is kept of all of them.
    fn all(&self) -> Vec<One> {
        self.known.iter().map(|known| known.kept.clone()).collect()
    }

    /// Write down what has changed, if anything has. What could not be written is tried
    /// again at the next poll.
    fn save(&mut self) -> io::Result<()> {
        self.kept.write(self.all())
    }

    /// Write `next` down, and only then have it stand for what was kept of that one.
    fn keep(&mut self, next: One) -> io::Result<()> {
        let mut all = self.all();
        for one in all.iter_mut().filter(|one| one.id == next.id) {
            *one = next.clone();
        }
        self.kept.write(all)?;
        for known in self.known.iter_mut().filter(|one| one.kept.id == next.id) {
            known.kept = next.clone();
        }
        Ok(())
    }
}

/// What somebody says of an accessory; checked, but for the sockets.
#[derive(Default)]
pub(crate) struct Said {
    pub(crate) names: Option<Names>,
    pub(crate) seen: bool,
    /// False leaves it out for the night, and true takes that back.
    pub(crate) tonight: Option<bool>,
}

fn conflict(words: &str) -> ApiError {
    ApiError::new(StatusCode::CONFLICT, words)
}
fn unknown(id: &str) -> ApiError {
    ApiError::new(
        StatusCode::NOT_FOUND,
        format!("no accessory {id:?} is known here"),
    )
}
fn unkept(error: io::Error) -> ApiError {
    let words = format!("it could not be written down: {error}");
    ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, words)
}

/// The paired node's accessories as the console knows them. Dropping it ends its tasks.
pub struct Accessories {
    link: Arc<LinkManager>,
    session: Arc<Session>,
    clock: Arc<dyn Clock>,
    at_rest: AtRest,
    held: Mutex<Held>,
    /// Neither owns the accessories, not even while it waits for an answer.
    tasks: Mutex<JoinSet<()>>,
}

impl Accessories {
    /// Follow the node's accessories from now on, and keep what is said of them in
    /// `file`, or in memory only.
    pub(crate) fn start(
        link: Arc<LinkManager>,
        session: Arc<Session>,
        clock: Arc<dyn Clock>,
        at_rest: AtRest,
        file: Option<&Path>,
    ) -> Arc<Self> {
        let kept = file.map(Kept::open).unwrap_or_default();
        // One of a kind that this console does not know is left out here too.
        let known = kept.written().iter().filter_map(|one| {
            let kind = Kind::from_wire(&one.kind)?;
            Some(Known::new(one.clone(), kind))
        });
        let held = Held {
            known: known.collect(),
            kept,
            ..Held::default()
        };
        let this = Arc::new(Self {
            link,
            session,
            clock,
            at_rest,
            held: Mutex::new(held),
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
                this.held.lock().unwrap().lose_link(Instant::now());
                drop(this);
                if status.wait_for(|link| link.connected).await.is_err() {
                    return;
                }
            }
        });
        drop(tasks);
        this
    }

    /// Whether somebody does not want it tonight (FR-020): until the first solar noon
    /// that comes six hours or more after that was said.
    fn left_out(&self, one: &One) -> bool {
        one.left_out_at.is_some_and(|at| {
            let now = self.clock.now();
            let site = self.session.snapshot(now).site;
            at + LEFT_OUT_S >= setup::tonight(site, now)
        })
    }

    fn connected(&self) -> bool {
        self.link.status().borrow().connected
    }

    /// Every accessory the console knows, in the order in which it first saw them.
    pub fn view(&self) -> Vec<AccessoryView> {
        let now = Instant::now();
        let connected = self.connected();
        let held = self.held.lock().unwrap();
        let asked = held.asked(now, connected);
        let views = held.known.iter().map(|known| {
            let (kept, judge) = (&known.kept, &known.judge);
            let (state, reading) = known.state(now, asked, held.down);
            let problem = judge.problem(now, state, known.listed, reading, &kept.names);
            let view = AccessoryView {
                id: kept.id.clone(),
                kind: known.kind,
                model: kept.model.clone(),
                state,
                seen: kept.seen,
                read_at: known.read_at,
                problem,
                dew: reading.map(|read| DewView::new(read, judge.likely(read), &kept.names)),
            };
            if !self.left_out(kept) {
                return view;
            }
            // Nothing is said of it, but for what is about the computer it was in.
            AccessoryView {
                state: "left_out",
                problem: view.problem.filter(|what| *what == Problem::Vanished),
                dew: None,
                ..view
            }
        });
        views.collect()
    }

    /// Take what somebody says of `id`: all of it, or nothing when any of it is refused.
    pub(crate) fn say(&self, id: &str, said: Said) -> Result<(), ApiError> {
        let mut held = self.held.lock().unwrap();
        let known = held.of(id).ok_or_else(|| unknown(id))?;
        let mut next = known.kept.clone();
        if let Some(names) = said.names {
            let sockets = known.sockets.as_ref();
            let sockets = sockets.ok_or_else(|| conflict("it has not been read yet"))?;
            if let Some(socket) = names.keys().find(|socket| !sockets.contains(socket)) {
                let words = format!("it has no socket {socket:?}");
                return Err(ApiError::new(StatusCode::BAD_REQUEST, words));
            }
            next.names.extend(names);
        }
        next.seen |= said.seen;
        if let Some(tonight) = said.tonight {
            next.left_out_at = (!tonight).then(|| self.clock.now());
        }
        held.keep(next).map_err(unkept)?;
        let known = held.of(id).expect("it was there");
        known.judge.take_names(&known.kept.names);
        known.asked_for &= said.tonight != Some(false);
        Ok(())
    }

    /// Have `id` started once more, once the telescope rests. One that is ready or being
    /// started needs none.
    pub(crate) fn use_again(&self, id: &str) -> Result<(), ApiError> {
        let (now, connected) = (Instant::now(), self.connected());
        let mut held = self.held.lock().unwrap();
        let (asked, down) = (held.asked(now, connected), held.down);
        let known = held.of(id).ok_or_else(|| unknown(id))?;
        if self.left_out(&known.kept) {
            return Err(conflict("it is left out for tonight"));
        }
        match known.state(now, asked, down).0 {
            "no_link" => return Err(conflict(NO_NODE)),
            "not_plugged_in" => return Err(conflict("it is not plugged in")),
            "ready" | "starting" => {}
            _ => known.asked_for = true,
        }
        Ok(())
    }

    /// Forget `id`, which is not plugged in: it is new when it is listed again.
    pub(crate) fn forget(&self, id: &str) -> Result<(), ApiError> {
        let (now, connected) = (Instant::now(), self.connected());
        let mut held = self.held.lock().unwrap();
        let (asked, down) = (held.asked(now, connected), held.down);
        let known = held.of(id).ok_or_else(|| unknown(id))?;
        match known.state(now, asked, down).0 {
            "no_link" => return Err(conflict(NO_NODE)),
            "not_plugged_in" => {}
            _ => return Err(conflict("unplug it first")),
        }
        let mut all = held.all();
        all.retain(|one| one.id != id);
        held.kept.write(all).map_err(unkept)?;
        let known = held.known.extract_if(.., |known| known.kept.id == id);
        let starts: Vec<_> = known.map(|known| (known.kept.id, known.starts)).collect();
        held.forgotten.extend(starts);
        Ok(())
    }

    /// Take the node's list, asked for at `asked`, and answer what is ready there.
    fn take_list(&self, asked: Instant, list: Vec<proto::Accessory>) -> Vec<(String, Kind)> {
        let mut held = self.held.lock().unwrap();
        held.note_lapses(Instant::now(), true);
        held.asked = Some(asked);
        let mut listed = HashMap::new();
        for one in list {
            let Some(kind) = Kind::from_wire(&one.kind) else {
                continue;
            };
            listed.insert(one.id.clone(), one.state());
            if held.of(&one.id).is_none() {
                let starts = held.forgotten.remove(&one.id);
                let kept = One {
                    id: one.id,
                    kind: one.kind,
                    model: one.model,
                    seen: false,
                    starting: false,
                    left_out_at: None,
                    names: Names::new(),
                };
                held.known.push(Known {
                    starts: starts.unwrap_or_default(),
                    ..Known::new(kept, kind)
                });
            }
        }
        let down = held.down;
        let mut ready = Vec::new();
        for known in &mut held.known {
            known.take_listed(asked, listed.get(&known.kept.id).copied(), down);
            if known.listed == Some(AccessoryState::Ready) {
                ready.push((known.kept.id.clone(), known.kind));
            } else {
                // It counts for no later start.
                known.reading = None;
            }
        }
        let _ = held.save();
        ready
    }

    /// Take a reading that was asked for at `asked`, unless there is one that came after
    /// that: the heat may have been set in the meantime.
    fn take_reading(&self, id: &str, asked: Instant, reading: DewReply) {
        let (at, now) = (self.clock.now(), Instant::now());
        let mut held = self.held.lock().unwrap();
        held.note_lapses(now, true);
        if let Some(known) = held.of(id) {
            if known.reading.as_ref().is_some_and(|(at, _)| asked < *at) {
                return;
            }
            known.judge.take_reading(now, &reading);
            known.judge.take_names(&known.kept.names);
            let sockets = reading.heaters.iter().map(|heater| heater.socket.clone());
            known.sockets = Some(sockets.collect());
            known.reading = Some((now, reading));
            known.read_at = Some(at);
        }
    }

    /// Those to start now, were the telescope at rest.
    fn due(&self) -> Vec<String> {
        let now = Instant::now();
        let held = self.held.lock().unwrap();
        let due = held
            .known
            .iter()
            .filter(|known| known.is_due(now, held.down) && !self.left_out(&known.kept));
        due.map(|known| known.kept.id.clone()).collect()
    }

    /// Write down that a start of `id` is under way, and answer whether that went well:
    /// the computer may be down before anybody can write it afterwards.
    fn announce_start(&self, id: &str) -> bool {
        let mut held = self.held.lock().unwrap();
        let mut all = held.all();
        for one in all.iter_mut().filter(|one| one.id == id) {
            one.starting = true;
        }
        held.kept.write(all).is_ok()
    }

    /// Note a start in the moment in which it is sent, and answer whether it may be: the
    /// telescope still `rests`, there is a node, and nobody has said otherwise since. If
    /// not, what was announced is taken back, and the start stays due.
    fn note_start(&self, id: &str, rests: bool) -> bool {
        let (now, connected) = (Instant::now(), self.connected());
        let mut held = self.held.lock().unwrap();
        let down = held.down;
        let Some(known) = held.of(id) else {
            return false;
        };
        let due = known.is_due(now, down) && !self.left_out(&known.kept);
        let before = known.kept.starting;
        let sent = rests && connected && due;
        known.kept.starting = before || sent;
        // It is written down already, unless something else was since.
        let written = held.save().is_ok();
        let known = held.of(id).expect("it was there");
        if !(sent && written) {
            known.kept.starting = before;
            return false;
        }
        known.asked_for = false;
        let counts = |start: &Instant| now.duration_since(*start) < STARTS_WITHIN;
        known.starts.retain(counts);
        known.starts.push(now);
        known.judge.take_start(now);
        true
    }

    /// Take what the node answered to a start in the place of what it had listed.
    fn take_started(&self, id: &str, started: &proto::Accessory) {
        let mut held = self.held.lock().unwrap();
        if let Some(known) = held.of(id) {
            known.listed = Some(started.state());
            known.judge.take_started(started.state());
            known.take_state(started.state());
        }
        let _ = held.save();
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
                let asked = Instant::now();
                if let Ok(Ok(reading)) = time::timeout(EVERY, client.dew(&id)).await {
                    this.upgrade()?.take_reading(&id, asked, reading);
                }
            }
        }
    }
    let due = this.upgrade()?.due();
    for id in due {
        // Nothing is written down while the telescope is at something.
        if !look(this).await? {
            break;
        }
        if !this.upgrade()?.announce_start(&id) {
            continue;
        }
        // In the moment before each call, for something may just have begun.
        let rests = look(this).await?;
        if !this.upgrade()?.note_start(&id, rests) {
            continue;
        }
        if let Ok(Ok(started)) = time::timeout(EVERY, client.use_accessory(&id)).await {
            this.upgrade()?.take_started(&id, &started);
        }
    }
    Some(())
}
