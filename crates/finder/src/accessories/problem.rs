//! What is the matter with an accessory, judged in one place (099), so that the list,
//! Status, the page and the chat say the same. Every word of its row on Status is here
//! too.
use super::{AccessoryView, DewView, Kind, Names};
use crate::status::{AccessoryFacts, State};
use scope_link::proto::{AccessoryState, DewHeater, DewReply};
use serde::Serialize;
use std::{collections::HashMap, time::Duration};
use tokio::time::Instant;

/// Dew is likely from the first reading with the air this close to its dew point, in °C ...
const DEW_LIKELY_C: f64 = 5.0;
/// ... until one with it further off than this.
const DEW_UNLIKELY_C: f64 = 6.0;
/// The level from which on each heater draws what the box can measure, in percent.
const HEATS: f64 = 45.0;
/// Less than this is no current: the box measures in steps of 0.1 A.
const CURRENT_A: f64 = 0.05;
/// How long every reading was without air, or a heater without current, before it is said.
const HELD_FOR: Duration = Duration::from_secs(60);
/// A longer silence than this between readings starts that time again.
const READ_GAP: Duration = Duration::from_secs(30);
/// How long under `HEATS` a heater that was found without current is still spoken of.
const LOW_FOR: Duration = Duration::from_secs(10 * 60);
/// One that goes away this soon after its start vanished while it was being connected,
/// and one that is still there by then did not take the computer down.
pub(super) const AT_START: Duration = Duration::from_secs(30);
/// How long what happened tonight counts.
const TONIGHT: Duration = Duration::from_secs(8 * 60 * 60);

/// The one thing that is the matter with an accessory, in the order in which one goes
/// before another. `sockets` are those of the heaters it is about.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Problem {
    /// It went away while it was being connected.
    Vanished,
    NoDriver,
    /// It is plugged in, and the console does not connect it by itself any more.
    Held,
    /// It was read tonight, and is not any more.
    Gone,
    NoAnswer,
    NoAir,
    NoCurrent {
        sockets: Vec<String>,
    },
    /// Off by hand although dew is likely.
    Off {
        sockets: Vec<String>,
    },
}

/// Whether what began at `since` has lasted for `wait` by `now`.
fn lasted(since: Option<Instant>, now: Instant, wait: Duration) -> bool {
    since.is_some_and(|since| now.duration_since(since) >= wait)
}
/// Whether `at` is still within `limit` of `now`.
fn within(at: Option<Instant>, now: Instant, limit: Duration) -> bool {
    at.is_some_and(|at| now.duration_since(at) < limit)
}
/// Whether a reading at `now` goes on from the one at `last`.
fn goes_on(last: Option<Instant>, now: Instant) -> bool {
    last.is_some_and(|last| now.duration_since(last) <= READ_GAP)
}

/// Whether nothing hangs on `socket`, by what somebody said.
fn is_empty(names: &Names, socket: &str) -> bool {
    names.get(socket).is_some_and(String::is_empty)
}

/// What one accessory's lists and readings have shown so far. Time is handed in.
#[derive(Default)]
pub(super) struct Judge {
    /// The latest start, while nothing has come of it: neither ready nor gone.
    connecting: Option<Instant>,
    /// When the latest list that had it was asked for.
    listed: Option<Instant>,
    /// The start at which it vanished, until it is listed again.
    vanished: Option<Instant>,
    read: Option<Instant>,
    /// When the air was last read, and whether dew was likely then.
    air: Option<Instant>,
    likely: bool,
    /// Since when every reading was without air.
    airless: Option<Instant>,
    heaters: HashMap<String, Heater>,
}

/// One heater's watch.
#[derive(Default)]
struct Heater {
    /// Since when every reading had it at `HEATS` or more, and without current.
    cold: Option<Instant>,
    /// It was found so, and nothing has shown since that it was mended.
    found: bool,
    /// Since when every reading had it under `HEATS`.
    low: Option<Instant>,
}
impl Heater {
    fn without_current(&self, now: Instant) -> bool {
        lasted(self.cold, now, HELD_FOR) || self.found && !lasted(self.low, now, LOW_FOR)
    }

    fn take(&mut self, now: Instant, read: &DewHeater) {
        let current = read.amps >= CURRENT_A;
        self.found = self.without_current(now) && !current;
        let heats = read.percent >= HEATS;
        let since = |held: Option<Instant>, still: bool| still.then_some(held.unwrap_or(now));
        self.cold = since(self.cold, heats && !current);
        self.low = since(self.low, !heats);
    }
}

impl Judge {
    /// A start is sent.
    pub(super) fn take_start(&mut self, now: Instant) {
        self.connecting = Some(now);
    }

    /// The node answers a start with this state.
    pub(super) fn take_started(&mut self, state: AccessoryState) {
        if state == AccessoryState::Ready {
            self.connecting = None;
        }
    }

    /// A list that was asked for at `asked` has it in this state, or does not have it.
    /// The name counts as gone since the last list that had it, for nobody saw it later.
    pub(super) fn take_listed(&mut self, asked: Instant, state: Option<AccessoryState>) {
        if let Some(state) = state {
            self.vanished = None;
            self.listed = Some(asked);
            self.take_started(state);
        } else if let Some(start) = self.connecting.take() {
            let soon = self.listed.is_none_or(|last| last < start + AT_START);
            self.vanished = soon.then_some(start);
        }
    }

    /// It was not `ready`, if only for a moment: a heater has to be found anew.
    pub(super) fn not_ready(&mut self) {
        for heater in self.heaters.values_mut() {
            heater.found = false;
        }
    }

    /// Its sockets have these names: where nothing hangs, nothing is found any more.
    pub(super) fn take_names(&mut self, names: &Names) {
        for (socket, heater) in &mut self.heaters {
            heater.found &= !is_empty(names, socket);
        }
    }

    pub(super) fn take_reading(&mut self, now: Instant, reading: &DewReply) {
        if !goes_on(self.read, now) {
            self.airless = None;
            self.heaters.clear();
        }
        self.read = Some(now);
        for heater in &reading.heaters {
            let watch = self.heaters.entry(heater.socket.clone()).or_default();
            watch.take(now, heater);
        }
        let Some((air_c, dew_point_c)) = reading.air_c.zip(reading.dew_point_c) else {
            self.airless.get_or_insert(now);
            return;
        };
        self.airless = None;
        let as_before = self.likely && goes_on(self.air, now);
        self.air = Some(now);
        // As the decimals have it: 8.3 - 3.3 is a little more than 5 in binary.
        let above = ((air_c - dew_point_c) * 1000.0).round() / 1000.0;
        self.likely = above <= DEW_LIKELY_C || as_before && above <= DEW_UNLIKELY_C;
    }

    /// Whether dew is likely, by the latest `reading`. Without the air nobody can tell.
    pub(super) fn likely(&self, reading: &DewReply) -> bool {
        self.likely && reading.air_c.is_some()
    }

    /// What is the matter with it in this `state`, listed as the node last said, with the
    /// `reading` that `ready` has and its sockets' `names`.
    pub(super) fn problem(
        &self,
        now: Instant,
        state: &str,
        listed: Option<AccessoryState>,
        reading: Option<&DewReply>,
        names: &Names,
    ) -> Option<Problem> {
        let read_tonight = within(self.read, now, TONIGHT);
        match (state, listed) {
            ("not_plugged_in", _) if within(self.vanished, now, TONIGHT) => Some(Problem::Vanished),
            ("not_plugged_in", _) => read_tonight.then_some(Problem::Gone),
            ("not_answering", Some(AccessoryState::NoDriver)) => Some(Problem::NoDriver),
            // Unused, and yet it does not wait for a start.
            ("not_answering", Some(AccessoryState::Unused)) => Some(Problem::Held),
            ("not_answering", _) if read_tonight => Some(Problem::Gone),
            ("not_answering", _) => Some(Problem::NoAnswer),
            ("ready", _) => self.dew_problem(now, reading?, names),
            _ => None,
        }
    }

    fn dew_problem(&self, now: Instant, reading: &DewReply, names: &Names) -> Option<Problem> {
        // Nothing is the matter with a socket on which nothing hangs.
        let sockets = |of: &dyn Fn(&DewHeater) -> bool| -> Vec<String> {
            let heaters = reading.heaters.iter();
            let those = heaters.filter(|heater| !is_empty(names, &heater.socket) && of(heater));
            those.map(|heater| heater.socket.clone()).collect()
        };
        if sockets(&|_| true).is_empty() {
            return None;
        }
        if lasted(self.airless, now, HELD_FOR) {
            return Some(Problem::NoAir);
        }
        let cold = sockets(&|heater| {
            let watch = self.heaters.get(&heater.socket);
            watch.is_some_and(|watch| watch.without_current(now))
        });
        if !cold.is_empty() {
            return Some(Problem::NoCurrent { sockets: cold });
        }
        let off = sockets(&|heater| heater.percent.round() == 0.0);
        let unheated = !reading.automatic && self.likely(reading) && !off.is_empty();
        unheated.then_some(Problem::Off { sockets: off })
    }
}

/// The rows of those that are plugged in or have a problem.
pub(crate) fn rows(accessories: &[AccessoryView]) -> Vec<AccessoryFacts> {
    accessories.iter().filter_map(row).collect()
}

fn row(accessory: &AccessoryView) -> Option<AccessoryFacts> {
    let (words, short) = match (&accessory.problem, accessory.state) {
        (Some(problem), state) => {
            let (words, short) = said(problem, state != "not_plugged_in", accessory.dew.as_ref());
            (words, Some(short))
        }
        (None, "waiting") => (
            "Plugged in · it is read once the telescope rests and no imaging plan is on".into(),
            None,
        ),
        (None, "starting") => ("Plugged in".into(), None),
        (None, "ready") => (heat(accessory.dew.as_ref()?), None),
        (None, _) => return None,
    };
    let (key, name) = match accessory.kind {
        Kind::DewHeaters => ("dew_heaters", "Dew heaters"),
    };
    Some(AccessoryFacts {
        key,
        name,
        model: Some(accessory.model.clone()),
        state: short.map_or(State::Up, |_| State::Look),
        words,
        short: short.map(str::to_owned),
    })
}

/// How dew heaters without a problem are.
fn heat(dew: &DewView) -> String {
    let who = if dew.auto { "Automatic" } else { "By hand" };
    match dew.air_c.zip(dew.dew_point_c) {
        Some((air, dew_point)) => {
            format!("{who} · air {air:.1} °C, dew forms at {dew_point:.1} °C")
        }
        None => who.into(),
    }
}

/// A problem's words, with what to try, and its short word. `dew` has the heaters' names.
fn said(problem: &Problem, plugged_in: bool, dew: Option<&DewView>) -> (String, &'static str) {
    let (words, short) = match problem {
        Problem::Gone if !plugged_in => (
            "Not answering · check its 12 V and its USB cable",
            "not answering",
        ),
        Problem::Gone | Problem::NoAnswer => (
            "Plugged in, but not answering · when no photograph runs, try it again, or pull its USB cable out and put it back",
            "not answering",
        ),
        Problem::Held => (
            "Plugged in · it is not connected by itself any more, try it again when no photograph is due",
            "not connected",
        ),
        Problem::Vanished => (
            "Went away while it was being connected · check its cables, and if it stays away, restart the scope node's computer",
            "went away",
        ),
        Problem::NoDriver => (
            "The scope node has no program for it · install indi-bin there",
            "no driver",
        ),
        Problem::NoAir => ("No air sensor · check its plug", "no air sensor"),
        Problem::NoCurrent { sockets } => {
            let what = match sockets.len() {
                1 => "gets no current · check its plug",
                _ => "get no current · check their plugs",
            };
            return (format!("{} {what}", heaters(sockets, dew)), "no current");
        }
        Problem::Off { sockets } => {
            let what = match sockets.len() {
                1 => "is off, and dew is likely · give it heat, or set the heat to automatic",
                _ => "are off, and dew is likely · set the heat to automatic",
            };
            return (
                format!("{} {what}", heaters(sockets, dew)),
                "heater off, dew likely",
            );
        }
    };
    (words.into(), short)
}

/// `Heater A`, or `Heater A (Secondary mirror) and heater B`: each with its name, once it
/// has one that says more than its socket.
fn heaters(sockets: &[String], dew: Option<&DewView>) -> String {
    let named = sockets.iter().map(|socket| {
        let mut heaters = dew.iter().flat_map(|dew| &dew.heaters);
        let heater = heaters.find(|heater| heater.socket == *socket);
        match heater.and_then(|heater| heater.name.as_ref()) {
            Some(name) if *name != format!("Heater {socket}") => format!("{socket} ({name})"),
            _ => socket.clone(),
        }
    });
    format!("Heater {}", named.collect::<Vec<_>>().join(" and heater "))
}
