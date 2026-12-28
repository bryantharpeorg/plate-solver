//! Read the rig's facts and judge every status row in one place (071).

use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::Duration,
};

use axum::{extract, http::StatusCode, routing::get, Json, Router};
use scope_link::proto;
use serde::Serialize;
use serde_json::json;
use tokio::{
    task::JoinHandle,
    time::{self, Instant},
};

use crate::{
    accessories::problem, api::ApiError, imaging::solver::SolverCheck, link::LinkManager,
    session::FieldView, AppState,
};

// The console's live freshness line, crates/finder/src/pushto.rs:200.
const LIVE_FRESH_S: f64 = 5.0;
// The page says that the stars match nothing after as long, `lost` in crates/finder/web/src/guide.ts.
const UNSOLVED_S: f64 = 30.0;
// Storage's look line: an hour of frames at the exposure in force (FR-017).
const HOUR_S: f64 = 3600.0;
// How often the page reads the session while the telescope moves, crates/finder/web/src/console.ts.
const PAGE_READ_MS: u32 = 500;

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

/// The rows that belong together, with the first worst row's short word.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Group {
    pub name: &'static str,
    pub state: State,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub short: Option<String>,
    pub rows: Vec<Row>,
}

/// Every part of the rig, in its groups.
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

/// The imaging camera's view, sensor temperature and cooler readings.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct ImagingFacts {
    pub state: &'static str,
    pub model: Option<String>,
    pub temp_c: Option<f64>,
    pub cooler_on: bool,
    pub set_temp_c: Option<f64>,
    pub cooler_not_holding: bool,
    pub frame_bytes: Option<u64>,
    pub exposure_s: Option<f64>,
}

/// The imaging solver's name and optional check of its local setup.
#[derive(Clone, Debug, PartialEq)]
pub struct SolverFacts {
    pub name: String,
    pub check: Option<SolverCheck>,
}

/// The mount's connection, firmware and resets since the scope node started.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct MountFacts {
    pub connected: bool,
    pub firmware: Option<String>,
    pub resets: u64,
    /// A reset still needs a sync from a newly exposed star frame.
    pub sync_needed: bool,
}

/// An accessory's row, ready made where its problem is judged,
/// crates/finder/src/accessories/problem.rs (099).
pub type AccessoryFacts = Row;

/// Measures only the viewer can supply, from its previous read and its own clock.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Viewer {
    pub round_trip_ms: Option<u32>,
    pub device_time: Option<f64>,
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
    pub field: Option<FieldView>,
    pub imaging: Option<ImagingFacts>,
    pub mount: Option<MountFacts>,
    /// The node is connected, no mount was described, and push-to only is not chosen.
    pub mount_missing: bool,
    /// No imaging, imaging without a solver, or the configured solver.
    pub solver: Option<Option<SolverFacts>>,
    /// Empty while the scope node is not connected, whose own row says that.
    pub accessories: Vec<AccessoryFacts>,
    pub viewer: Viewer,
    pub console_time: f64,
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
    pub(crate) fn start_health(self: &Arc<Self>, link: Arc<LinkManager>) {
        let mut poll = self.poll.lock().unwrap();
        if poll.is_some() {
            return;
        }
        let board = Arc::downgrade(self);
        *poll = Some(tokio::spawn(async move {
            let mut status = link.status();
            while link.health().is_none() {
                if status.changed().await.is_err() {
                    return;
                }
            }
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
            "Not paired · pair it on Start",
            Some("not paired"),
        )
    };
    let mut node_rows = vec![node];
    if let Some(health) = facts.node.health.filter(|_| facts.node.connected) {
        node_rows.extend(health_rows(&health, facts));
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
    let mut finder_rows = vec![finder_camera];
    if let Some(field) = &facts.field {
        finder_rows.push(star_database(field));
    }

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
    let mut groups = vec![group("Scope node", node_rows)];
    if let Some(mount) = &facts.mount {
        groups.push(group("Mount", vec![mount_row(mount, &facts.node)]));
    } else if facts.mount_missing {
        groups.push(group(
            "Mount",
            vec![row(
                "mount",
                "Mount",
                State::Down,
                "No mount answers: 12 V before USB, or choose push-to only",
                Some("not answering"),
            )],
        ));
    }
    groups.push(group("Finder camera", finder_rows));
    if let Some(camera) = facts
        .imaging
        .as_ref()
        .and_then(|camera| imaging_camera(camera, &facts.node))
    {
        let mut rows = vec![camera];
        if let Some(solver) = &facts.solver {
            rows.push(imaging_solver(solver.as_ref()));
        }
        groups.push(group("Imaging camera", rows));
    }
    if !facts.accessories.is_empty() {
        groups.push(group("Accessories", facts.accessories.clone()));
    }
    groups.push(group("MCP", vec![mcp]));
    let mut console_rows = Vec::new();
    if let Some(ms) = facts.viewer.round_trip_ms {
        console_rows.push(if ms < PAGE_READ_MS {
            row(
                "device",
                "This device",
                State::Up,
                format!("{ms} ms round trip"),
                None,
            )
        } else {
            row(
                "device",
                "This device",
                State::Look,
                format!("{:.1} s round trip · slow", f64::from(ms) / 1000.0),
                Some("slow link"),
            )
        });
    }
    console_rows.extend([site, console]);
    groups.push(group("Console", console_rows));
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

fn star_database(field: &FieldView) -> Row {
    let (state, words, short) = if field.unsolved_s >= UNSOLVED_S {
        (
            State::Look,
            format!(
                "No solve for {} · check that a database fits the field",
                duration(field.unsolved_s)
            ),
            Some("no solve"),
        )
    } else if let Some(fov) = field.fov_deg {
        // The database in use's sync line, crates/finder/src/session.rs (053).
        if (0.95 * field.db_min_fov_deg..=1.05 * field.db_max_fov_deg).contains(&fov) {
            (State::Up, format!("Fits the {fov:.2}° field"), None)
        } else {
            (
                State::Look,
                format!("The {fov:.2}° field is outside the range of the database in use"),
                Some("field outside range"),
            )
        }
    } else {
        (
            State::Look,
            "Not solved yet · waiting for a live solve to measure the field".into(),
            Some("not solved yet"),
        )
    };
    row("star_database", "Star database", state, words, short)
}

fn imaging_camera(camera: &ImagingFacts, node: &NodeFacts) -> Option<Row> {
    if matches!(camera.state, "off" | "no_service" | "no_camera") {
        return None;
    }
    let (state, words, short) = if !node.connected || camera.state == "no_link" {
        (State::Down, "No scope node".into(), Some("no scope node"))
    } else if camera.state == "ready" {
        let mut words = "Ready".to_owned();
        if let Some(temp) = camera.temp_c {
            words.push_str(&format!(
                " · {temp:.1} °C, cooler {}",
                if camera.cooler_on { "on" } else { "off" }
            ));
        }
        let missed_set_point = camera
            .set_temp_c
            .filter(|_| camera.cooler_on && camera.cooler_not_holding);
        if let Some(set) = missed_set_point {
            words.push_str(&format!(" · not holding its set point of {set:.1} °C"));
            (State::Look, words, Some("cooler not holding"))
        } else {
            (State::Up, words, None)
        }
    } else {
        let indi_down = node
            .health
            .and_then(|health| health.indi)
            .is_some_and(|indi| !indi.reachable);
        (
            State::Down,
            if indi_down {
                "Not answering · check that indiserver is running"
            } else {
                "Not answering · check its cable, and turn it on before INDI starts"
            }
            .into(),
            Some("not answering"),
        )
    };
    let mut row = row("imaging_camera", "Imaging camera", state, words, short);
    row.model = camera.model.clone();
    Some(row)
}

fn mount_row(mount: &MountFacts, node: &NodeFacts) -> Row {
    let (state, words, short) = if !node.connected {
        (State::Down, "No scope node".into(), Some("no scope node"))
    } else if !mount.connected {
        (
            State::Down,
            "Not answering · check its power and its cable".into(),
            Some("not answering"),
        )
    } else {
        let mut words = "Connected".to_owned();
        if let Some(firmware) = &mount.firmware {
            words.push_str(&format!(" · firmware {firmware}"));
        }
        if mount.resets > 0 {
            let resets = if mount.resets == 1 {
                "once".into()
            } else {
                format!("{} times", mount.resets)
            };
            words.push_str(&format!(" · reset {resets} since the scope node started"));
        }
        if mount.resets > 0 && mount.sync_needed {
            words.push_str(": sync again");
            (State::Look, words, Some("reset"))
        } else {
            (State::Up, words, None)
        }
    };
    row("mount", "Mount", state, words, short)
}

fn imaging_solver(solver: Option<&SolverFacts>) -> Row {
    let (state, words, short) = match solver {
        None => (
            State::Look,
            "Not set up · start the console with --astap".into(),
            Some("not set up"),
        ),
        Some(SolverFacts {
            check: Some(check), ..
        }) => {
            let program = &check.program;
            let database = check.database.to_uppercase();
            if !check.program_found {
                (
                    State::Down,
                    format!("{program} not found · check --astap"),
                    Some("not found"),
                )
            } else if check.database_found == Some(false) {
                (
                    State::Down,
                    format!("{program} found · no {database} database · check --astap-db"),
                    Some("no database"),
                )
            } else {
                (State::Up, format!("{program} found · {database}"), None)
            }
        }
        Some(solver) => {
            let mut letters = solver.name.chars();
            let first = letters
                .next()
                .map(|letter| letter.to_uppercase().to_string())
                .unwrap_or_default();
            (State::Up, format!("{first}{}", letters.as_str()), None)
        }
    };
    row("imaging_solver", "Imaging solver", state, words, short)
}

fn storage(free_bytes: u64, imaging: Option<&ImagingFacts>) -> Row {
    // Integer division rounds down without rounding the displayed tenth back up.
    let gb = free_bytes / 1_000_000_000;
    let gigabytes = if gb >= 100 {
        gb.to_string()
    } else {
        format!("{gb}.{}", free_bytes / 100_000_000 % 10)
    };
    let mut words = format!("{gigabytes} GB free");
    let mut state = State::Up;
    let mut short = None;
    if let Some((frame_bytes, exposure_s)) = imaging
        .and_then(|camera| camera.frame_bytes.zip(camera.exposure_s))
        .filter(|(bytes, _)| *bytes > 0)
    {
        let frames = free_bytes / frame_bytes;
        if frames == 0 {
            words.push_str(" · no room for a frame");
            state = State::Down;
            short = Some("full");
        } else {
            words.push_str(&format!(" · {frames} frames"));
            if frames as f64 * exposure_s < HOUR_S {
                words.push_str(&format!(", under an hour at {exposure_s} s"));
                state = State::Look;
                short = Some("little room");
            }
        }
    }
    row("storage", "Storage", state, words, short)
}

fn health_rows(health: &proto::HealthReply, facts: &Facts) -> Vec<Row> {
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
    if let Some(bytes) = health.free_bytes {
        rows.push(storage(bytes, facts.imaging.as_ref()));
    }
    if let Some(synced) = health.clock_synced {
        let mut words = if synced { "Synced" } else { "Not synced" }.to_owned();
        if let Some(device_time) = facts.viewer.device_time.filter(|_| !synced) {
            let difference = device_time - facts.console_time;
            if difference.abs() < 1.0 {
                words.push_str(" · within 1 s of this device");
            } else {
                let direction = if difference > 0.0 {
                    "behind"
                } else {
                    "ahead of"
                };
                words.push_str(&format!(
                    " · {} {direction} this device",
                    duration(difference.abs())
                ));
            }
        }
        rows.push(row(
            "clock",
            "Clock",
            if synced { State::Up } else { State::Look },
            words,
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
pub async fn read(state: &AppState, viewer: Viewer) -> StatusView {
    // Await the blocking filesystem check before taking the session snapshot or
    // any board guard; neither lock may be held across an await.
    let solver = match state.imaging() {
        Some(imaging) => Some(match imaging.solver() {
            Some(solver) => Some(
                tokio::task::spawn_blocking(move || SolverFacts {
                    name: solver.name().into(),
                    check: solver.check(),
                })
                .await
                .expect("the imaging solver's check did not finish"),
            ),
            None => None,
        }),
        None => None,
    };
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
    let imaging = state.imaging().map(|imaging| {
        let view = imaging.view();
        let frame_bytes =
            view.camera
                .as_ref()
                .zip(view.settings.as_ref())
                .map(|(camera, settings)| {
                    let (width, height) = if settings.roi.width == 0 {
                        (camera.width, camera.height)
                    } else {
                        (settings.roi.width, settings.roi.height)
                    };
                    let binning = settings.binning.max(1);
                    2 * u64::from(width / binning) * u64::from(height / binning)
                });
        ImagingFacts {
            state: view.state,
            model: view.camera.as_ref().map(|camera| camera.model.clone()),
            temp_c: view.status.as_ref().and_then(|status| status.temp_c),
            cooler_on: view
                .settings
                .as_ref()
                .is_some_and(|settings| settings.cooler_on),
            set_temp_c: view.status.as_ref().and_then(|status| status.set_temp_c),
            cooler_not_holding: imaging.cooler_not_holding(),
            frame_bytes,
            exposure_s: view
                .settings
                .as_ref()
                .map(|settings| settings.exposure_ms / 1000.0),
        }
    });
    let accessories = state
        .accessories()
        .filter(|_| status.connected)
        .map(|them| problem::rows(&them.view()))
        .unwrap_or_default();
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
        field: session.field,
        imaging,
        solver,
        accessories,
        viewer,
        console_time: now,
        mount_missing: status.connected
            && session.mount.is_none()
            && !state.session().setup_record().push_to_only,
        mount: session.mount.map(|mount| MountFacts {
            connected: mount.connected,
            firmware: mount.firmware,
            resets: mount.resets,
            sync_needed: state.session().sync_needed(),
        }),
    })
}

/// The status route, merged inside the console's pairing gate.
pub fn routes() -> Router<AppState> {
    Router::new().route("/api/status", get(get_status))
}

async fn get_status(
    extract::State(state): extract::State<AppState>,
    extract::Query(query): extract::Query<HashMap<String, String>>,
) -> Result<Json<serde_json::Value>, ApiError> {
    if query
        .keys()
        .any(|key| key != "round_trip_ms" && key != "device_time")
    {
        return Err(ApiError::new(
            StatusCode::BAD_REQUEST,
            "the status takes round_trip_ms and device_time and nothing else",
        ));
    }
    let round_trip_ms = query
        .get("round_trip_ms")
        .map(|value| {
            value.parse::<u32>().map_err(|_| {
                ApiError::new(
                    StatusCode::BAD_REQUEST,
                    "round_trip_ms must be a whole number of milliseconds",
                )
            })
        })
        .transpose()?;
    let device_time = query
        .get("device_time")
        .map(|value| {
            value
                .parse::<f64>()
                .ok()
                .filter(|time| time.is_finite() && *time > 0.0)
                .ok_or_else(|| {
                    ApiError::new(StatusCode::BAD_REQUEST, "device_time must be Unix seconds")
                })
        })
        .transpose()?;
    let viewer = Viewer {
        round_trip_ms,
        device_time,
    };
    Ok(Json(json!({"status": read(&state, viewer).await})))
}
