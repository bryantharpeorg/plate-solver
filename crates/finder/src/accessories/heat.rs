//! The dew heaters' heat, as somebody sets it (099): what can be asked, the setting
//! itself, and what is said when the box did not take it. It may be set whatever the
//! telescope is at, for it moves nothing.
use super::{conflict, unknown, Accessories, Names, EVERY, NO_NODE};
use crate::api::ApiError;
use axum::http::StatusCode;
use scope_link::proto::{
    set_dew_request::Change, DewAutomatic, DewLevel, DewLevels, DewReply, SetDewRequest,
};
use serde::Deserialize;
use std::{collections::BTreeMap, error::Error, sync::Arc, time::Duration};
use tokio::{
    sync::Mutex,
    time::{self, Instant},
};
use tonic::{Code, Status};

/// How long the node may take over one setting: it may need three times 10 s.
const SETTING: Duration = Duration::from_secs(35);
/// How far off a level still is the one that was asked for, in percent: the box keeps
/// half heat as 49.8 %.
const AS_ASKED: f64 = 0.5;

const WAITING: &str = "the dew heaters are read once the telescope rests";
const SILENT: &str = "the dew heaters don't answer";
const GONE: &str = "the dew heaters are not plugged in";

/// The body of `PUT /api/accessories/{id}/dew`: `auto` or `percent`, and nothing else.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct HeatEdit {
    auto: Option<bool>,
    percent: Option<BTreeMap<String, f64>>,
}
impl HeatEdit {
    /// What it asks for, unless it asks for nothing or for what nobody can mean.
    pub(crate) fn heat(self) -> Result<Heat, String> {
        let levels = match (self.auto, self.percent) {
            (None, None) => return Err("give auto or percent".into()),
            (Some(false), _) => {
                return Err("auto can only be true; give percent to set the heat by hand".into())
            }
            (Some(true), Some(_)) => return Err("give auto or percent, not both".into()),
            (Some(true), None) => return Ok(Heat::Automatic),
            (None, Some(levels)) => levels,
        };
        if levels.is_empty() {
            return Err("percent has no socket".into());
        }
        let whole = |level: &f64| (0.0..=100.0).contains(level) && level.fract() == 0.0;
        if let Some((socket, _)) = levels.iter().find(|(_, level)| !whole(level)) {
            return Err(format!(
                "the level of socket {socket:?} must be a whole number from 0 to 100"
            ));
        }
        Ok(Heat::Percent(levels))
    }
}

/// What is asked of the box.
#[derive(Clone, Debug, PartialEq)]
pub enum Heat {
    Automatic,
    /// By hand: these levels in percent, by socket. One left out keeps its own.
    Percent(BTreeMap<String, f64>),
}
impl Heat {
    /// The socket that is asked for and that the box of this `reading` does not have.
    fn unknown_socket(&self, reading: &DewReply) -> Option<&String> {
        let Self::Percent(levels) = self else {
            return None;
        };
        let has = |socket: &String| reading.heaters.iter().any(|has| has.socket == *socket);
        levels.keys().find(|socket| !has(socket))
    }

    /// Whether the box of this `reading` does what is asked.
    fn stands(&self, reading: &DewReply) -> bool {
        match self {
            Self::Automatic => reading.automatic,
            Self::Percent(levels) => {
                let as_asked = |(socket, level): (&String, &f64)| {
                    let mut heaters = reading.heaters.iter();
                    heaters
                        .any(|has| has.socket == *socket && (has.percent - level).abs() <= AS_ASKED)
                };
                !reading.automatic && levels.iter().all(as_asked)
            }
        }
    }

    fn into_wire(self) -> Change {
        match self {
            Self::Automatic => Change::Automatic(DewAutomatic {}),
            Self::Percent(levels) => {
                let levels = levels.into_iter();
                let levels = levels.map(|(socket, percent)| DewLevel { socket, percent });
                Change::Levels(DewLevels {
                    levels: levels.collect(),
                })
            }
        }
    }
}

/// Whether a setting that the node did not confirm stands after all, or else the words
/// for what stands instead: from whether the box was automatic before, what was
/// `asked`, and what it reads `now`, when it answers at all. `names` are its sockets'.
pub fn verdict(
    was_automatic: bool,
    asked: &Heat,
    now: Option<&DewReply>,
    names: &BTreeMap<String, String>,
) -> Result<(), String> {
    let Some(now) = now else {
        return Err("It doesn't answer now, so nobody can tell whether it took that".into());
    };
    if asked.stands(now) {
        return Ok(());
    }
    Err(if now.automatic {
        "It didn't take that. It is still automatic".into()
    } else if was_automatic {
        let levels = levels(now, names);
        format!("It didn't take that, and automatic is off now. It is at {levels}")
    } else {
        let levels = levels(now, names);
        format!("It didn't take that. It is still at {levels}")
    })
}

/// `60% and 100%`: the level of each heater, but for sockets on which nothing hangs
/// while something hangs on another.
fn levels(reading: &DewReply, names: &Names) -> String {
    let level = |percent: f64| format!("{}%", percent.round());
    let all = || reading.heaters.iter();
    let is_empty = |socket: &String| names.get(socket).is_some_and(String::is_empty);
    let hanging = all().filter(|heater| !is_empty(&heater.socket));
    let mut said: Vec<_> = hanging.map(|heater| level(heater.percent)).collect();
    if said.is_empty() {
        said = all().map(|heater| level(heater.percent)).collect();
    }
    said.join(" and ")
}

/// The words for a refusal of the node's own. A call that broke off has none: its
/// status was made on this side, from the error that it still has.
fn refusal(status: &Status) -> Option<&'static str> {
    match status.code() {
        _ if status.source().is_some() => None,
        Code::Unavailable => Some(SILENT),
        Code::NotFound => Some(GONE),
        Code::FailedPrecondition => Some(WAITING),
        _ => None,
    }
}

impl Accessories {
    /// Have the dew heaters `id` take `heat`, and come back once they have. They take
    /// one setting after the other.
    pub(crate) async fn set_heat(&self, id: &str, heat: Heat) -> Result<(), ApiError> {
        // What cannot be set now is refused at once, and not after another setting.
        let (turn, _) = self.settable(id, &heat)?;
        let _turn = turn.lock().await;
        let (_, before) = self.settable(id, &heat)?;
        let mut client = self.link.accessories().ok_or_else(|| conflict(NO_NODE))?;
        let mut link = self.link.status();
        let request = SetDewRequest {
            id: id.into(),
            change: Some(heat.clone().into_wire()),
        };
        // Without an answer in time, or once the link is lost, there will be none.
        let answered = tokio::select! {
            biased;
            answered = client.set_dew(request) => Some(answered),
            _ = link.wait_for(|link| !link.connected) => None,
            () = time::sleep(SETTING) => None,
        };
        match answered {
            Some(Ok(reading)) => {
                self.take_reading(id, Instant::now(), reading);
                return Ok(());
            }
            Some(Err(status)) => {
                if let Some(words) = refusal(&status) {
                    return Err(conflict(words));
                }
            }
            None => {}
        }
        let now = self.read_once(id).await;
        let names = self.names_of(id);
        let found = verdict(before.automatic, &heat, now.as_ref(), &names);
        found.map_err(|words| ApiError::new(StatusCode::BAD_GATEWAY, words))
    }

    /// Whose turn it is to set `id`, and what it reads now, when it can take `heat`.
    fn settable(&self, id: &str, heat: &Heat) -> Result<(Arc<Mutex<()>>, DewReply), ApiError> {
        let (now, connected) = (Instant::now(), self.connected());
        let mut held = self.held.lock().unwrap();
        let (asked, down) = (held.asked(now, connected), held.down);
        let known = held.of(id).ok_or_else(|| unknown(id))?;
        if self.left_out(&known.kept) {
            return Err(conflict("the dew heaters are left out for tonight"));
        }
        let (state, reading) = known.state(now, asked, down);
        let reading = reading.ok_or_else(|| {
            conflict(match state {
                "no_link" => NO_NODE,
                "not_plugged_in" => GONE,
                "waiting" => WAITING,
                "starting" => "the dew heaters are just starting, try again in half a minute",
                _ => SILENT,
            })
        })?;
        if let Some(socket) = heat.unknown_socket(reading) {
            let words = format!("the dew heaters have no socket {socket:?}");
            return Err(ApiError::new(StatusCode::BAD_REQUEST, words));
        }
        Ok((known.turn.clone(), reading.clone()))
    }

    /// Ask for one more reading of `id`, and take it as a poll's.
    async fn read_once(&self, id: &str) -> Option<DewReply> {
        let mut client = self.link.accessories()?;
        let asked = Instant::now();
        let reading = time::timeout(EVERY, client.dew(id)).await.ok()?.ok()?;
        self.take_reading(id, asked, reading.clone());
        Some(reading)
    }

    fn names_of(&self, id: &str) -> Names {
        let mut held = self.held.lock().unwrap();
        let known = held.of(id);
        known.map_or_else(Names::new, |known| known.kept.names.clone())
    }
}
