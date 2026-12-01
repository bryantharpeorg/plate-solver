//! Read the rig's facts and judge every status row in one place (071).

use std::{
    sync::{Arc, Mutex},
    time::Duration,
};

use axum::{extract, routing::get, Json, Router};
use scope_link::proto;
use serde::Serialize;
use serde_json::json;
use tokio::{
    task::JoinHandle,
    time::{self, Instant},
};

use crate::{link::LinkManager, AppState};

// The console's live freshness line, crates/finder/src/pushto.rs:200.
const LIVE_FRESH_S: f64 = 5.0;

/// Ask the paired scope node for its health at this interval, bounding each ask too.
pub const HEALTH_EVERY: Duration = Duration::from_secs(10);
/// A reply can supply node health rows for this long after it arrives.
pub const HEALTH_FRESH: Duration = Duration::from_secs(30);

/// A part working, worth a look, or unable to do its next job, in severity order.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum State {
    Up,
    Look,
    Down,
}

/// A part's state and what it is doing, or what to try.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Row {
    pub key: &'static str,
    pub name: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub model: Option<String>,
    pub state: State,
    pub words: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub short: Option<String>,
}

/// The rows of a status bar item, with the first worst row's short word.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Group {
    pub name: &'static str,
    pub state: State,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub short: Option<String>,
    pub rows: Vec<Row>,
}

/// Every part of the rig, grouped as the status bar shows it.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct StatusView {
    pub state: State,
    pub summary: String,
    pub up: usize,
    pub look: usize,
    pub down: usize,
    pub groups: Vec<Group>,
}

impl StatusView {
    /// Find a row by its stable key, wherever it sits in the groups.
    pub fn row(&self, key: &str) -> Option<&Row> {
        self.groups
            .iter()
            .flat_map(|group| &group.rows)
            .find(|row| row.key == key)
    }
}

/// The stored pairing and the scope link's current connection.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct NodeFacts {
    pub paired: bool,
    pub connected: bool,
    pub health: Option<proto::HealthReply>,
}

/// What the finder camera describes and its latest star frame reports.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct FinderFacts {
    pub model: Option<String>,
    pub frame_age_s: Option<f64>,
    pub exposure_s: Option<f64>,
    pub stars: Option<usize>,
    pub out_of_range: usize,
}

/// MCP's configuration and the ages of the door's latest admitted call and refusal.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct McpFacts {
    pub enabled: bool,
    pub last_call_s: Option<f64>,
    pub last_refusal_s: Option<f64>,
}

/// Readings gathered without deciding their status.
#[derive(Clone, Debug, Default)]
pub struct Facts {
    pub node: NodeFacts,
    pub finder_camera: FinderFacts,
    pub site: bool,
    pub mcp: McpFacts,
    pub console_uptime_s: f64,
    pub build: String,
}

/// Status history shared by every clone of the console, on tokio's monotonic clock.
pub struct Board {
    started: Instant,
    mcp: Mutex<McpHistory>,
    health: Mutex<Option<(Instant, proto::HealthReply)>>,
    poll: Mutex<Option<JoinHandle<()>>>,
}

#[derive(Default)]
struct McpHistory {
    last_call: Option<Instant>,
    last_refusal: Option<Instant>,
}

impl Default for Board {
    fn default() -> Self {
        Self {
            started: Instant::now(),
            mcp: Mutex::default(),
            health: Mutex::default(),
            poll: Mutex::default(),
        }
    }
}

impl Board {
    fn start_health(self: &Arc<Self>, link: Arc<LinkManager>) {
        let mut poll = self.poll.lock().unwrap();
        if poll.is_some() {
            return;
        }
        let board = Arc::downgrade(self);
        *poll = Some(tokio::spawn(async move {
            let mut every = time::interval(HEALTH_EVERY);
            every.set_missed_tick_behavior(time::MissedTickBehavior::Skip);
            loop {
                every.tick().await;
                let Some(mut client) = link.health() else {
                    continue;
                };
                let reply = time::timeout(HEALTH_EVERY, client.health()).await;
                // No strong board reference, nor any lock, survives either await.
                let Some(board) = board.upgrade() else {
                    return;
                };
                if let Ok(Ok(reply)) = reply {
                    *board.health.lock().unwrap() = Some((Instant::now(), reply));
                }
            }
        }));
    }

    pub(crate) fn note_mcp_call(&self) {
        self.mcp.lock().unwrap().last_call = Some(Instant::now());
    }

    pub(crate) fn note_mcp_refusal(&self) {
        self.mcp.lock().unwrap().last_refusal = Some(Instant::now());
    }
}

impl Drop for Board {
    fn drop(&mut self) {
        if let Some(poll) = self.poll.get_mut().unwrap().take() {
            poll.abort();
        }
    }
}

/// The field kit's commit when supplied by its build, otherwise the package version.
pub fn build() -> String {
    match option_env!("PLATE_SOLVER_COMMIT") {
        Some(commit) => format!("kit {}", commit.chars().take(8).collect::<String>()),
        None => format!("version {}", env!("CARGO_PKG_VERSION")),
    }
}

/// Judge every row by the part's own ability to do its next job.
pub fn judge(facts: &Facts) -> StatusView {
    let node = if facts.node.connected {
        row(
            "scope_node",
            "Scope node",
            State::Up,
            facts.node.health.map_or_else(
                || "Connected".into(),
                |health| format!("Up {}", duration(health.uptime_s)),
            ),
            None,
        )
    } else if facts.node.paired {
        row(
            "scope_node",
            "Scope node",
            State::Down,
            "Not connected · check that scope-node is running",
            Some("not connected"),
        )
    } else {
        row(
            "scope_node",
            "Scope node",
            State::Down,
            "Not paired · pair it in Settings",
            Some("not paired"),
        )
    };
    let mut node_rows = vec![node];
    if let Some(health) = facts.node.health.filter(|_| facts.node.connected) {
        node_rows.extend(health_rows(&health));
    }

    let camera = &facts.finder_camera;
    let (state, words, short) = if !facts.node.connected {
        (State::Down, "No scope node".into(), Some("no scope node"))
    } else if let Some(age) = camera.frame_age_s {
        if age >= camera.exposure_s.unwrap_or(0.0) + LIVE_FRESH_S {
            (
                State::Down,
                format!("No frame for {} · check its cable", duration(age)),
                Some("no frames"),
            )
        } else {
            let words = format!("Live · {} stars", camera.stars.unwrap_or(0));
            if camera.out_of_range > 0 {
                (
                    State::Look,
                    format!("{words} · a setting outside its range, sent as automatic"),
                    Some("setting out of range"),
                )
            } else {
                (State::Up, words, None)
            }
        }
    } else {
        (
            State::Down,
            "No frame yet · check its cable".into(),
            Some("no frames"),
        )
    };
    let mut finder_camera = row("finder_camera", "Finder camera", state, words, short);
    finder_camera.model = camera.model.clone();

    let site = if facts.site {
        row("site", "Site", State::Up, "Set", None)
    } else {
        row(
            "site",
            "Site",
            State::Look,
            "Not set · set it on Start",
            Some("site not set"),
        )
    };
    let mcp = &facts.mcp;
    let (state, words, short) = if !mcp.enabled {
        (State::Up, "Off".into(), None)
    } else if let Some(age) = mcp
        .last_refusal_s
        .filter(|age| mcp.last_call_s.is_none_or(|call| *age < call))
    {
        (
            State::Look,
            format!("On · refused a request {} ago", duration(age)),
            Some("refused"),
        )
    } else if let Some(age) = mcp.last_call_s {
        (
            State::Up,
            format!("On · last call {} ago", duration(age)),
            None,
        )
    } else {
        (State::Up, "On · no call yet".into(), None)
    };
    let mcp = row("mcp", "MCP", state, words, short);
    let console = row(
        "console",
        "Console",
        State::Up,
        format!("Up {} · {}", duration(facts.console_uptime_s), facts.build),
        None,
    );
    let groups = vec![
        group("Scope node", node_rows),
        group("Finder camera", vec![finder_camera]),
        group("MCP", vec![mcp]),
        group("Console", vec![site, console]),
    ];
    let (mut up, mut look, mut down) = (0, 0, 0);
    for row in groups.iter().flat_map(|group| &group.rows) {
        match row.state {
            State::Up => up += 1,
            State::Look => look += 1,
            State::Down => down += 1,
        }
    }
    let look_words = if look == 0 {
        "nothing to look at".into()
    } else {
        format!("{look} to look at")
    };
    let down_words = if down == 0 {
        "nothing down".into()
    } else {
        format!("{down} down")
    };
    StatusView {
        state: groups
            .iter()
            .map(|group| group.state)
            .max()
            .unwrap_or(State::Up),
        summary: format!("{up} up · {look_words} · {down_words}"),
        up,
        look,
        down,
        groups,
    }
}

fn health_rows(health: &proto::HealthReply) -> Vec<Row> {
    let mut rows = Vec::new();
    if let Some(bits) = health.throttled {
        rows.push(power(bits, health.throttled_at_boot));
    }
    if let Some(on_mains) = health.on_mains {
        let mut words = if on_mains { "On mains" } else { "On battery" }.to_owned();
        if let Some(charge) = health.cell_pct {
            let percent = charge.floor().clamp(0.0, 100.0) as u32;
            if on_mains {
                words.push_str(&format!(" · cell {percent} %"));
            } else {
                words.push_str(&format!(" · {percent} %"));
            }
        }
        rows.push(row(
            "power_source",
            "Power source",
            if on_mains { State::Up } else { State::Look },
            words,
            if on_mains { None } else { Some("on battery") },
        ));
    }
    if let Some(temp) = health.temp_c {
        rows.push(row(
            "temperature",
            "Temperature",
            State::Up,
            format!("{} °C", temp.floor()),
            None,
        ));
    }
    if let Some(synced) = health.clock_synced {
        rows.push(row(
            "clock",
            "Clock",
            if synced { State::Up } else { State::Look },
            if synced { "Synced" } else { "Not synced" },
            if synced { None } else { Some("not synced") },
        ));
    }
    if let Some(indi) = health.indi {
        let (state, words, short) = if !indi.reachable {
            (
                State::Down,
                "Not answering · check that indiserver is running".into(),
                Some("INDI not answering"),
            )
        } else if indi.devices < indi.named {
            (
                State::Look,
                format!(
                    "Up · {} of {} devices · check the cameras' cables",
                    indi.devices, indi.named
                ),
                Some("camera missing"),
            )
        } else {
            let words = match indi.devices {
                0 => "Up".into(),
                1 => "Up · 1 device".into(),
                devices => format!("Up · {devices} devices"),
            };
            (State::Up, words, None)
        };
        rows.push(row("indi", "INDI server", state, words, short));
    }
    rows
}

fn power(bits: u32, boot: Option<u32>) -> Row {
    let now = bits & 0xf;
    let history = (bits >> 16) & 0xf;
    let since = history & !(boot.unwrap_or(0) >> 16);
    let (state, bits, suffix) = if now != 0 {
        (State::Look, now, "now")
    } else if since != 0 {
        (State::Look, since, "since the computer started")
    } else if history != 0 {
        (State::Up, history, "at boot · OK since")
    } else {
        return row("power", "Power", State::Up, "OK", None);
    };
    let mut names = [
        "low voltage",
        "speed capped",
        "throttled",
        "soft temperature limit",
    ]
    .into_iter()
    .enumerate()
    .filter_map(|(bit, name)| (bits & (1 << bit) != 0).then_some(name))
    .collect::<Vec<_>>();
    let last = names.pop().expect("at least one known power bit");
    let names = if names.is_empty() {
        last.to_owned()
    } else {
        format!("{} and {last}", names.join(", "))
    };
    let mut words = names.clone();
    words[..1].make_ascii_uppercase();
    row(
        "power",
        "Power",
        state,
        format!("{words} {suffix}"),
        (state == State::Look).then_some(names.as_str()),
    )
}

fn row(
    key: &'static str,
    name: &'static str,
    state: State,
    words: impl Into<String>,
    short: Option<&str>,
) -> Row {
    Row {
        key,
        name,
        model: None,
        state,
        words: words.into(),
        short: short.map(str::to_owned),
    }
}

fn group(name: &'static str, rows: Vec<Row>) -> Group {
    let state = rows.iter().map(|row| row.state).max().unwrap_or(State::Up);
    let short = rows
        .iter()
        .find(|row| row.state == state)
        .and_then(|row| row.short.clone());
    Group {
        name,
        state,
        short,
        rows,
    }
}

fn duration(seconds: f64) -> String {
    let seconds = seconds.max(0.0) as u64;
    if seconds < 60 {
        format!("{seconds} s")
    } else if seconds < 3600 {
        format!("{} min", seconds / 60)
    } else {
        format!("{} h {} min", seconds / 3600, seconds % 3600 / 60)
    }
}

/// Gather the console's current readings and pass them to the one judge.
pub async fn read(state: &AppState) -> StatusView {
    let board = state.status_board();
    let now = state.clock.now();
    let link = state.link();
    if let Some(link) = &link {
        board.start_health(link.clone());
    }
    let status = link
        .as_ref()
        .map(|link| link.status().borrow().clone())
        .unwrap_or_default();
    let exposure_s = link.as_ref().and_then(|link| {
        link.frames()
            .borrow()
            .as_ref()
            .map(|frame| frame.exposure_ms / 1000.0)
    });
    let session = state.session().snapshot(now);
    let history = board.mcp.lock().unwrap();
    let at = Instant::now();
    let health = board
        .health
        .lock()
        .unwrap()
        .as_ref()
        .filter(|(received, _)| at.duration_since(*received) < HEALTH_FRESH)
        .map(|(_, reply)| *reply);
    judge(&Facts {
        node: NodeFacts {
            paired: session
                .node
                .as_ref()
                .is_some_and(|node| node.address.is_some() && node.token_set),
            connected: status.connected,
            health,
        },
        finder_camera: FinderFacts {
            model: status.camera.map(|camera| camera.model),
            frame_age_s: status.last_frame_at.map(|at| (now - at).max(0.0)),
            exposure_s,
            stars: status.stars,
            out_of_range: session
                .node
                .as_ref()
                .map_or(0, |node| node.out_of_range.len()),
        },
        site: session.site.is_some(),
        mcp: McpFacts {
            enabled: state.mcp.enabled,
            last_call_s: history
                .last_call
                .map(|call| at.duration_since(call).as_secs_f64()),
            last_refusal_s: history
                .last_refusal
                .map(|refusal| at.duration_since(refusal).as_secs_f64()),
        },
        console_uptime_s: at.duration_since(board.started).as_secs_f64(),
        build: build(),
    })
}

/// The status route, merged inside the console's pairing gate.
pub fn routes() -> Router<AppState> {
    Router::new().route("/api/status", get(get_status))
}

async fn get_status(extract::State(state): extract::State<AppState>) -> Json<serde_json::Value> {
    Json(json!({"status": read(&state).await}))
}
