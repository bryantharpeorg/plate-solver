# Implementation Plan: The Console Reports Every Component

**Branch**: `071-console-reports-every-component` | **Date**: 2026-11-30 | **Spec**: `specs/071-console-reports-every-component/spec.md`

**Input**: Feature specification from `specs/071-console-reports-every-component/spec.md`

## Summary

The scope node gains a fourth token service on the scope link, `ScopeNodeHealth`, and
answers it with its node health: its uptime and, read when asked, its firmware's
throttled bits (now, and at boot when its first reading came within a minute of boot),
its temperature, the free space of its data folder, whether its clock is synchronised,
the INDI servers its config names (asked together, for the `CONNECTION` of each named
device), and its UPS board's power source and charge. A `Host` trait stands between the
service and the computer, so the gates read a fake one and the rig `LinuxHost`. The
console gains `finder::status`: it gathers what it already knows of each part (the
link, the session's node view, field report and mount, the imaging view and solver,
MCP's door) and the node's latest health, which it asks for every 10 s once the status
is first read, into `Facts`, and one function, `judge`, decides every row's state,
words and short word by one rule (spec.md § Owner decisions). Rows sit in groups that
are the status bar's items. `GET /api/status` answers the judged status, and the MCP
tool `get_status` the same without the viewer's rows. The viewer hands in its round
trip and its clock with the read. No page changes; 063 draws the status.

## Technical Context

**Language/Version**: Rust (workspace MSRV 1.96; the factory's toolchain builds it).

**Primary Dependencies**: `tonic`/`prost` for the scope link (already); `axum` for the
route and `rmcp` for the tool (already); in the scope node, `rustix::fs::statvfs` and
`rustix::time::clock_gettime(ClockId::Boottime)` (the `fs` and `time` features already
on, `crates/scope-node/Cargo.toml:20`) and `tokio::process` (the `process` feature
already on, `crates/scope-node/Cargo.toml:13`). No `Cargo.toml` or `Cargo.lock` change.

**Storage**: none. The status keeps, in memory, the console's start, the node's latest
reply and its time, the poll task, and MCP's last admitted call and last refusal.

**Testing**: `cargo nextest`, the `test` gate's first command. The gates reach the node's
computer through a fake `Host`, captured outputs, scratch programs and in-test INDI
servers, and the console through the simulator's node, cameras and mount.

**Target Platform**: the scope node on Linux (the Pi 5 rig: Raspberry Pi OS's firmware
tools, systemd, i2c-tools); the console wherever it runs.

**Performance Goals**: each part of a health reading is bounded by 2 s, the parts read
together; the console asks every 10 s. A status read holds no lock across an await: it
awaits ASTAP's check, on a blocking thread, before it takes the session's snapshot or
the board's locks.

**Constraints**: no row names a network, an address, a host or a token; no row repeats
an error's text; nothing in `session.rs` changes (062 stage 2's file).

**Scale/Scope**: nine stories, 16 rows in six groups, one route, one tool, one proto
service.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, the plate solver and the live solve are untouched; no row compares anything with cedar. |
| II. Never weaken a gate | No existing test, golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. The only edits to existing test files are `mod` lines in `crates/finder/tests/console/main.rs` and `crates/finder/tests/mcp/main.rs` (SC-002). No test pins the count of MCP tools, before or after: US9's test reads only that a row of `docs/guide/console.md` names `get_status` (run: every test passed at the probe's tip, § What was run). |
| III. Tests first, independent expectations | The oracles are the fake host's readings, captured command outputs written as literals, an in-test INDI server's devices and the lines it keeps, the files and configs the tests write, the simulator's camera models and the region `GET /api/imaging` reports, 056's words and the scenarios' words; no test reads `HEALTH_EVERY`, `HEALTH_FRESH`, `READ_LIMIT` or `BOOT_WINDOW` or calls `judge` for an expected value. Each rules test builds `Facts` with `..Default::default()`, so a later story's facts change no earlier case. Time is tokio's paused clock and the simulator's virtual clock. |
| IV. Read the critical paths twice | `proto/**` on the list is the plate solver's gRPC API; the scope link's proto is not on it, but it is the scope node's public API, so it is treated as one: the reason is FR-001; the diff is one appended service with three messages and no existing field changed; US1-S1 calls it through tonic's generated client with and without the token, and US5-S1 end to end. No `Cargo.toml` or `Cargo.lock` change, no `unsafe` (`crates/scope-node/src/lib.rs:2` forbids it), no `build.rs`. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no download): the cargo registries of this machine and `Cargo.lock`. **`sysinfo` and `systemstat`**, crates that read temperatures, disks and uptime, are in neither, and either is a dependency change for readings a file and two calls give; turned down. **`nix`** 0.29 and 0.31 are in the registry, not the lock; turned down for the same reason. **`tonic-health`** (gRPC's health service) answers serving or not, nothing of the computer, and is not in the lock; turned down. **`rustix`** 1.1.6 is in the lock and the scope node already enables `fs` and `time`: taken for `statvfs` and `CLOCK_BOOTTIME`. Nothing in `rustix` reads the kernel's clock discipline (`adjtimex`), so **`timedatectl`**, systemd's (LGPL-2.1-or-later, read from this machine's `/usr/share/doc/systemd/copyright`), answers whether the clock is synchronised. **`vcgencmd`** and **`pinctrl`**, the Raspberry Pi's utilities (BSD-3-Clause, from the seat's memory), answer the throttled bits and the UPS board's power-loss line; **`i2cget`**, i2c-tools' (GPL-2.0-or-later, from memory), answers its fuel gauge. Each program runs as its own process and is never linked, so none of their licences reaches the binary; the scope-node README names each with its licence (FR-021), as it names INDI's (`crates/scope-node/README.md:364`), and the licences from memory are checked on the rig (§ Outside the factory 9). The gates reach them through captured outputs (US2-S1) and scratch programs (US2-S2). The INDI servers are asked with the node's own INDI reader (045, `crates/scope-node/src/imaging/indi/protocol.rs:55`). A monitoring service (a metrics exporter on the node and a client in the console) was considered from the seat's knowledge: another service to run for a handful of readings, knowing nothing of the console's parts; turned down. Reading the node's own INDI connections instead of asking (decision 7 (d)) is larger and sits in 065's file; turned down. |

## Project Structure

```text
crates/scope-link/proto/scope_node/v1/scope_node.proto   US1: ScopeNodeHealth appended
crates/scope-node/src/health.rs                          US1 new (types, HealthService); US2 adds LinuxHost
crates/scope-node/src/lib.rs                             US1: pub mod health
crates/scope-node/src/service.rs                         US1: with_host, the service in routes()
crates/scope-node/src/main.rs                            US2: attaches LinuxHost::for_config
crates/scope-node/tests/health.rs                        US1: new
crates/scope-node/tests/health_linux.rs                  US2: new
crates/finder/src/status.rs                              US3 new; US4 to US8 add
crates/finder/src/api.rs                                 US3: field, accessor, routes.merge
crates/finder/src/lib.rs                                 US3: pub mod status, the route's doc line
crates/finder/src/mcp/door.rs                            US4: a refusal and a tool call noted
crates/finder/src/link.rs                                US5: HealthClient, LinkManager::health
crates/finder/src/imaging/solver.rs                      US7: ImagingSolver::check, SolverCheck
crates/finder/src/imaging/astap.rs                       US7: ASTAP's check
crates/finder/src/mcp/tools.rs                           US8: get_status
crates/finder/tests/console/status.rs                    US3: new
crates/finder/tests/console/status_rules.rs              US3: new
crates/finder/tests/console/status_counts.rs             US4: new
crates/finder/tests/mcp/status.rs                        US4: new
crates/finder/tests/console/status_node.rs               US5: new
crates/finder/tests/console/status_parts.rs              US6: new
crates/finder/tests/console/status_imaging.rs            US7: new
crates/finder/tests/console/status_viewer.rs             US8: new
crates/finder/tests/mcp/status_tool.rs                   US8: new
crates/finder/tests/console/status_docs.rs               US9: new
crates/finder/tests/console/main.rs                      US3 to US9: mod lines
crates/finder/tests/mcp/main.rs                          US4, US8: mod lines
crates/finder/README.md, crates/scope-node/README.md,
GLOSSARY.md, README.md, docs/architecture.md,
docs/guide/quick-start.md, docs/guide/console.md         US9
```

## Interfaces

### The proto (US1)

Appended to `crates/scope-link/proto/scope_node/v1/scope_node.proto`, after its last
message, with a comment naming 071 and saying that a node built before it answers
`UNIMPLEMENTED`, each field commented as FR-001 and FR-002 say:

```proto
service ScopeNodeHealth {
  rpc Health(HealthRequest) returns (HealthReply);
}
message HealthRequest {}
message HealthReply {
  double uptime_s = 1;
  optional uint32 throttled = 2;
  optional uint32 throttled_at_boot = 3;
  optional double temp_c = 4;
  optional bool clock_synced = 5;
  optional IndiHealth indi = 6;
  optional uint64 free_bytes = 7;
  optional bool on_mains = 8;
  optional double cell_pct = 9;
}
message IndiHealth {
  bool reachable = 1;
  uint32 devices = 2;
  uint32 named = 3;
}
```

### `scope_node::health` (US1; US2 adds)

```rust
pub const READ_LIMIT: Duration = Duration::from_secs(2);
pub const BOOT_WINDOW: Duration = Duration::from_secs(60);
#[derive(Clone, Debug, Default, PartialEq)]
pub struct HostReading {
    pub throttled: Option<u32>, pub boot_s: Option<f64>, pub temp_c: Option<f64>,
    pub clock_synced: Option<bool>, pub indi: Option<IndiReading>,
    pub free_bytes: Option<u64>, pub on_mains: Option<bool>, pub cell_pct: Option<f64>,
}
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct IndiReading { pub reachable: bool, pub devices: u32, pub named: u32 }
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct IndiServer { pub address: SocketAddr, pub devices: Vec<String> }
pub type HostFuture<'a> = Pin<Box<dyn Future<Output = HostReading> + Send + 'a>>;
pub trait Host: Send + Sync { fn read(&self) -> HostFuture<'_>; }
#[derive(Clone)]
pub struct HealthService { /* started; the host; the bits at boot, a OnceLock */ }
impl Default for HealthService;
impl HealthService { pub fn attach(&self, host: Arc<dyn Host>); }
impl ScopeNodeHealth for HealthService { /* FR-002 */ }

// US2
#[derive(Clone, Debug)]
pub struct LinuxHost {
    pub vcgencmd: PathBuf,     // "vcgencmd", run as `vcgencmd get_throttled`
    pub thermal: PathBuf,      // "/sys/class/thermal/thermal_zone0/temp"
    pub timedatectl: PathBuf,  // "timedatectl", run as `timedatectl show --property=NTPSynchronized --value`
    pub pinctrl: PathBuf,      // "pinctrl", run as `pinctrl get 6`
    pub i2cget: PathBuf,       // "i2cget", run as `i2cget -y 1 0x36 0x04 w`
    pub indi: Vec<IndiServer>, // each address once, its devices in order
    pub data: PathBuf,         // "/"
}
impl LinuxHost {
    pub fn new(indi: impl IntoIterator<Item = (SocketAddr, Option<String>)>) -> Self;
    pub fn for_config(config: &Config) -> Self;
}
impl Host for LinuxHost { /* FR-003: every part under tokio::join! */ }
pub fn parse_throttled(text: &str) -> Option<u32>;    // "throttled=0x50000\n"
pub fn parse_millidegrees(text: &str) -> Option<f64>; // "48312\n" -> 48.312
pub fn parse_synced(text: &str) -> Option<bool>;      // "yes\n" / "no\n"
pub fn parse_level(text: &str) -> Option<bool>;       // " 6: ip    pu | hi // …" -> true
pub fn parse_charge(text: &str) -> Option<f64>;       // "0x8057\n" -> 87.5
pub async fn devices(server: &IndiServer) -> Option<u32>;
```

In US1, `HealthService` keeps the bits at boot from the first reading that has bits: its
`throttled` when its `boot_s` is at most `BOOT_WINDOW`, else none. `NodeService` keeps a
`HealthService` in its runtime; `with_host(self, host: impl Host + 'static) -> Self`
attaches one; `routes()` adds `ScopeNodeHealthServer::with_interceptor(health, token)`
after the imaging service. In US2, each program runs through `tokio::process::Command`
with `kill_on_drop(true)` under `time::timeout(READ_LIMIT, …)`; `statvfs` runs in
`spawn_blocking` under the same timeout; `devices` connects and reads until
`Instant::now() + READ_LIMIT` with the node's `protocol::Reader`; `indi` spawns one task
a server and sums them. The binary's `serve` attaches `LinuxHost::for_config(config)`
to the service it serves.

### `finder::status` (US3; US4 to US8 add)

```rust
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum State { Up, Look, Down }
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Row { pub key: &'static str, pub name: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")] pub model: Option<String>,
    pub state: State, pub words: String,
    #[serde(skip_serializing_if = "Option::is_none")] pub short: Option<String> }
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Group { pub name: &'static str, pub state: State,
    #[serde(skip_serializing_if = "Option::is_none")] pub short: Option<String>,
    pub rows: Vec<Row> }
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct StatusView { pub state: State,
    pub summary: String, pub up: usize, pub look: usize, pub down: usize, // US4
    pub groups: Vec<Group> }
impl StatusView { pub fn row(&self, key: &str) -> Option<&Row>; }
pub struct NodeFacts { pub paired: bool, pub connected: bool,
    pub health: Option<proto::HealthReply> }                                       // US5
pub struct FinderFacts { pub model: Option<String>, pub frame_age_s: Option<f64>,
    pub exposure_s: Option<f64>, pub stars: Option<usize>, pub out_of_range: usize }
pub struct McpFacts { pub enabled: bool, pub last_call_s: Option<f64>,
    pub last_refusal_s: Option<f64> }                                              // US4
pub struct ImagingFacts { pub state: &'static str, pub model: Option<String>,
    pub temp_c: Option<f64>, pub cooler_on: bool, pub set_temp_c: Option<f64>,
    pub cooler_power: Option<f64>,                                                 // US6
    pub frame_bytes: Option<u64>, pub exposure_s: Option<f64> }                    // US7
pub struct MountFacts { pub connected: bool, pub firmware: Option<String>,
    pub resets: u64 }                                                              // US6
pub struct SolverFacts { pub name: String, pub check: Option<SolverCheck> }       // US7
pub struct Viewer { pub round_trip_ms: Option<u32>, pub device_time: Option<f64> } // US8
#[derive(Clone, Debug, Default)]
pub struct Facts {
    pub node: NodeFacts, pub finder_camera: FinderFacts,
    pub site: bool, pub mcp: McpFacts, pub console_uptime_s: f64, pub build: String, // US4
    pub field: Option<FieldView>, pub imaging: Option<ImagingFacts>,
    pub mount: Option<MountFacts>,                                                 // US6
    pub solver: Option<Option<SolverFacts>>,                                       // US7
    pub viewer: Viewer, pub console_time: f64,                                     // US8
}
pub fn judge(facts: &Facts) -> StatusView;
pub fn build() -> String;                                                          // US4
pub const HEALTH_EVERY: Duration = Duration::from_secs(10);                        // US5
pub const HEALTH_FRESH: Duration = Duration::from_secs(30);                        // US5
pub struct Board { /* US4: started, MCP's call and refusal; US5: the reply, its time, the poll;
                      every time a tokio::time::Instant */ }
impl Default for Board;
impl Board { pub(crate) fn note_mcp_call(&self); pub(crate) fn note_mcp_refusal(&self); } // US4
pub async fn read(state: &AppState, viewer: Viewer) -> StatusView;  // US3 to US7: read(state)
pub fn routes() -> Router<AppState>;                                // GET /api/status
```

Every fact struct but `Facts` derives `Clone, Debug, Default, PartialEq` (`Viewer`,
`NodeFacts` and `McpFacts` also `Copy`; `SolverFacts` no `Default`); `Facts` cannot
derive `PartialEq`, because `FieldView` does not. The lines `judge` reads are private
constants beside the line they copy: `LIVE_FRESH_S` 5.0 (`crates/finder/src/pushto.rs:200`) in
US3, `UNSOLVED_S` 30.0 (`crates/finder/web/src/components/FieldWarning.tsx:18`) in US6, `HOUR_S` 3600.0 in US7 and
`PAGE_READ_MS` 500 (`crates/finder/web/src/useSession.ts:64`) in US8. Groups and rows, in order:

| Group | Rows (key, name), in order | Story |
|---|---|---|
| `Scope node` | `scope_node` `Scope node`, `power` `Power`, `power_source` `Power source`, `temperature` `Temperature`, `storage` `Storage`, `clock` `Clock`, `indi` `INDI server` | US3; US5; US7 storage |
| `Mount` | `mount` `Mount` | US6 |
| `Finder camera` | `finder_camera` `Finder camera`, `star_database` `Star database` | US3; US6 |
| `Imaging camera` | `imaging_camera` `Imaging camera`, `imaging_solver` `Imaging solver` | US6; US7 |
| `MCP` | `mcp` `MCP` | US4 |
| `Console` | `device` `This device`, `site` `Site`, `console` `Console` | US8; US4 |

`read` takes the link's status and latest star frame, the session's snapshot at the
console's clock, and, as each story adds them, the board, MCP's config, the imaging view
and solver and the viewer. From US7, `read` awaits the imaging solver's check (in
`spawn_blocking`) first, before it takes the session's snapshot or the board's guard:
either held across that await makes the route's future not `Send`, and axum refuses the
handler. From US5 it starts the board's poll once a link exists: a task holding a
`Weak<Board>` that asks `LinkManager::health()`'s client every `HEALTH_EVERY`, each ask
bounded by `HEALTH_EVERY`, keeps each reply with its time, and ends when the board is
dropped (the board's `Drop` aborts it). The board's times (the status's start, MCP's
last call and refusal, the reply's time) are `tokio::time::Instant`s, so a paused test
moves them (US4-S3, US5-S2). In US3 `AppState` gains `status: Arc<crate::status::Board>`
(`Arc::default()` in `shared`) and `pub(crate) fn status_board(&self) ->
Arc<crate::status::Board>`, and `read(state)` takes the board through
`state.status_board()`, which US4 reads for its start, so neither is dead code in US3
(§ Plan traps 11); `console_routes` merges `crate::status::routes()` after
`crate::finder_focus::routes()`; `lib.rs` gains `pub mod status;` and, before `GET
/api/imaging`'s, the doc line `* GET /api/status: every part of the rig at once, each
row's state (up, look or down) and its words (071).` US3's board holds nothing; US4 adds
the status's start.

### `link.rs` (US5)

`pub struct HealthClient` (`Clone`) with `new(channel, token) -> Result<Self, Status>`
and `async fn health(&mut self) -> Result<proto::HealthReply, Status>`, made in `pair`
beside `MountClient` and `RawClient` on the same channel and token, and handed out
through a `watch` channel as they are: `LinkManager::health(&self) ->
Option<HealthClient>`, absent while unpaired or disconnected.

### The imaging solver's check (US7)

```rust
pub trait ImagingSolver: Send + Sync {
    // name, solve, measure as before 071
    fn check(&self) -> Option<SolverCheck> { None }
}
#[derive(Clone, Debug, PartialEq)]
pub struct SolverCheck { pub program: String, pub program_found: bool,
    pub database: String, pub database_found: Option<bool> }
```

### MCP's door and tool (US4, US8)

In `door` (US4), a flag is set while the body is parsed when any JSON-RPC message in it
has `method` `tools/call`; `state.status_board().note_mcp_refusal()` is called before
each of the door's three refusals, its two 403s (origin or host, then peer) and
`admits_mcp`'s 401 or 429, and, after `admits_mcp` lets the request in, the flag calls
`note_mcp_call()`. The 413 for a body over the door's limit comes before any message is
read and is not noted (decision 6 names 401, 403 and 429). Nothing the door answers
changes. `get_status` in
`tools.rs` (US8), between `get_link` and `get_imaging_camera`
(`crates/finder/src/mcp/tools.rs:774`, `crates/finder/src/mcp/tools.rs:779`), takes `arguments: JsonObject`, refuses a non-empty one, and answers
`CallToolResult::structured(json!({"status": crate::status::read(&self.state,
Default::default()).await}))`, with `output_schema = object_schema()` and
`annotations(read_only_hint = true)` and the description `Read the status, as GET
/api/status does: every part of the rig at once, each row's state (up, look or down) and
its words, in groups, with the counts. A down row's words say what to try.`

### The finder README (US9)

The section, inserted before `## Night mode`, as the probe wrote it. The lines US9-S1
reads are exact; the rest may be worded better without changing what it says:

````markdown
## Status

`GET /api/status`, and the MCP tool `get_status`, read every part of the rig at
once, in the groups the status bar shows: the scope node, the mount, the finder
camera, the imaging camera, MCP, and the console. Each row has a `state`, `up`
(working), `look` (working, but worth a look) or `down` (not working), `words`:
what it is doing, or what to try, and, when it is not up, a `short` word for the
bar. A camera's row also has its `model`, as the camera describes itself. Each
group has its worst row's `state` and `short` word. The status's own `state` is
the worst row's, and `summary` counts the rows, such as `14 up · 1 to look at ·
nothing down`. A row is absent when the rig has no such part, and a part reached
through a scope node that is not connected is down with the words `No scope node`.

One rule decides every row: a part is down when it cannot do its next job by its
own measure, a look when it reports trouble itself or will reach its own limit
within the hour, and up otherwise. Numbers are shown, not judged: the temperature
is the firmware's to judge, through its throttled bits on the power row.

Each reading is taken beside what it reads. The scope node reads the computer it
runs on through the scope link's health service, and the console asks for that
every 10 s (crates/scope-node/README.md § The health service): the firmware's
throttled bits, the temperature, the free space of the node's data folder,
whether its clock is synchronised, the INDI servers its config names, and the UPS
board's power source and charge. The console reads its own parts. What only the
viewer can measure, it hands in with its read:
`round_trip_ms`, the round trip of its previous read, and `device_time`, its own
clock in Unix seconds. `get_status` has neither, so it has no row for the device
and compares the clock with nothing.

| Row | Look | Down |
|-----|------|------|
| Power | a low voltage, a capped speed, throttling or the soft temperature limit now, or since the computer started unless seen at boot | never |
| Power source | on battery | never |
| Storage | under an hour of the imaging camera's frames at the exposure in force | no room for one frame |
| Clock | the scope node's clock not synchronised | never |
| INDI server | a named device not answering | the server not answering |
| Mount | reset since the scope node started | not answering |
| Finder camera | a setting outside its range | no star frame for its exposure and 5 s |
| Star database | no solve for 30 s, or a field outside 5 % of the database in use's range | never |
| Imaging camera | its cooler at full power and more than 1 °C above its set point | not answering |
| Imaging solver | none set up | its program or its database not found |
| MCP | its latest request refused | never |
| This device | a round trip of 500 ms or more | never |
| Site | not set | never |

The scope node is down while it is not connected. The temperature and the console
are up whenever they are read; MCP turned off with `--no-mcp` reads `Off`.
Throttled bits already set when the node first read them within a minute of the
computer's boot are said and leave the power row up.
No row names a network, an address or a
host, and a camera's error text is never repeated.
````

The row in `## API`, after `POST /api/record/raw`'s and before `GET /api/imaging`'s,
exactly:

````markdown
| `GET /api/status` | `{"status": ...}`: every part of the rig at once, each row's `state` (`up`, `look` or `down`) and `words`, in groups, with the counts (§ Status). The query may hold `round_trip_ms`, a whole number of milliseconds, and `device_time`, Unix seconds, and nothing else; else 400 with a JSON `error`. |
````

The paragraph, after the centring tool's and before `A planet is a target by its name`,
followed by a blank line, exactly:

````markdown
The status has one tool:

- `get_status` takes no arguments and reads `{"status": ...}`, as
  `GET /api/status` does without a query: every part of the rig, each row's
  state and words (§ Status).
````

### The scope-node README (US9)

Appended at its end after a blank line, as the probe wrote it. The lines US9-S1 reads
are exact; the rest may be worded better without changing what it says, and each program
the node runs keeps its licence beside it:

````markdown
## The health service

The node answers the scope link's `ScopeNodeHealth` service (071) with its node
health: its uptime and, read when asked, together and each part within 2 s:

- the firmware's throttled bits, from `vcgencmd get_throttled` (the node's user is
  in the `video` group, § Config and systemd), and the same bits as first read when
  that reading came within a minute of the computer's boot (`CLOCK_BOOTTIME`);
- the temperature, from `/sys/class/thermal/thermal_zone0/temp`;
- whether the kernel's clock is synchronised, from
  `timedatectl show --property=NTPSynchronized --value`;
- the free space of the filesystem holding `[imaging] save_dir`, or `/` without one;
- the INDI servers the config names (`adapter = "indi"` and an `[imaging]` table on
  INDI), all asked at once for the `CONNECTION` property of each device the config
  names on them: whether each server answered, and how many of those devices did;
- a Geekworm X1208 UPS board's power-loss line, from `pinctrl get 6` (`hi` while
  its charger has power), and its fuel gauge's charge, from
  `i2cget -y 1 0x36 0x04 w`; the node's user needs the `gpio` and `i2c` groups.

The node runs each program as its own process and links none of them: `vcgencmd`
and `pinctrl` are the Raspberry Pi's utilities (BSD-3-Clause), `timedatectl` is
systemd's (LGPL-2.1-or-later), and `i2cget` is i2c-tools' (GPL-2.0-or-later).

A part the node cannot read is left out of the answer, and the console's status
leaves its row out. A node built before 071 answers `UNIMPLEMENTED`, and the
console's status shows the scope node as connected with none of these rows.
````

### The glossary (US9)

Inserted before `### Solving`, after **Settled reading**'s entry and its blank line,
each entry followed by a blank line, exactly:

````markdown
**Status**:
Every part of the rig read at once, each a row with its state, up, look or down, and its words: what it is doing, or what to try, in groups that are the status bar's items. The console judges every row in one place, by one rule; `GET /api/status` and the MCP tool `get_status` read it.
_Avoid_: health (alone), dashboard

**Node health**:
What the scope node reads of the computer it runs on, through the scope link's health service: its uptime, the firmware's throttled bits now and at boot, the temperature, the free space of its data folder, whether its clock is synchronised, its INDI servers and its UPS board.
_Avoid_: telemetry, the Pi's status
````

### The public docs (US9)

One more MCP tool than each says at the story's base, and `get_status` named; at
21d5354a, 39 becomes 40:

- `README.md`: `- **MCP.** 39 tools let` becomes `- **MCP.** 40 tools let`.
- `docs/architecture.md`: `with 39 tools.` becomes `with 40 tools.`, and `all 39 MCP
  tools` becomes `all 40 MCP tools`.
- `docs/guide/quick-start.md`: `with 39 tools for pointing, the mount, the` followed on
  the next line by `finder camera and imaging.` becomes `with 40 tools for pointing, the
  mount, the` followed by `finder camera, imaging and the status.`
- `docs/guide/console.md`: `The 39 tools fall into four groups:` becomes `The 40 tools
  fall into four groups:`, and the row ``| Session and pointing (8) | … `get_link` |``
  becomes ``| Session, pointing and status (9) | `get_session`, `set_session`,
  `set_target`, `search_targets`, `get_guidance`, `solve_frame`, `get_pointing`,
  `get_link`, `get_status` |``.

If another spec has added tools first, each count is its own plus one; no test reads a
count (FR-022).

## What was run and what was read

The probe, on `probe/071` cut from 21d5354a, and round 1 from this text, on
`probe/071-r1`, neither pushed. Their logs are in the seat's probe folder for 071.

**Run.**

- The draft's probe: a first cut (8db03071, 3f55d93c, ad057985, 646753b4) and a re-cut
  into six stories (64bff021 to 029bc99d), both Rust gates passing at 029bc99d (1695
  tests).
- The fold of review round 1, on top of 029bc99d: 5cdcda53 (the one rule and the lines
  it derives, `connected` judged first, the boot baseline, INDI asked by device and
  together, `statvfs` bounded, the UPS board, groups with a state and a short word,
  MCP's refusals, the build label, the device's row), 8a1bc17c (the READMEs, the
  glossary, the licences, no tool count pinned), 534e5184 (the console's tests cut to
  US3 to US8) and 5a65ef83 (the node's tests cut to US1 and US2).
- Each changed rule failed before it: the node's new tests do not build at 029bc99d's
  `health.rs` (no `boot_s`, `named`, `on_mains`, `cell_pct`, `IndiServer`,
  `parse_level`, `parse_charge`); the console's status tests do not build against
  029bc99d's `status.rs` (the reply's field is now `throttled_at_boot`); the docs test
  fails on 029bc99d's READMEs.
- Mutations, each applied alone with the tests run and the code put back, every one
  bitten. The node: the boot window ignored; the servers asked one after another; a
  200 ms quiet from the ask; a full property dump asked first; a hung program not
  bounded; the gauge's bytes read in order; the power line's level inverted. The
  console: `paired` judged before `connected`; the finder camera's exposure ignored; the
  database's exact range; the temperature judged at 70 °C; storage's hour line dropped;
  storage's frame line dropped; no baseline read as a clean boot; on battery read as up;
  the named devices ignored; `no_camera` kept as down; an imaging error ignoring the
  INDI row; MCP's refusals ignored; the door noting no refusal; this device's line at
  1 s; the device's clock beside a synchronised one; a group's short word from its first
  row; the build label unused; and, after the test split, storage's two lines and the
  build label again, gigabytes to a tenth at every size, and the summary's `nothing`
  words. The docs: the node README without `pinctrl`; `console.md` without
  `get_status`.
- The `lint` gate and the `test` gate's two Rust commands at 8a1bc17c (1696 tests) and
  at the tip 5a65ef83 (1698 tests, the doc tests too): all passed. At each split, the
  status tests (24) and the node's health tests (5) passed.
- **Round 1 from this text alone**, on `probe/071-r1` from 787127cb, tip a6091f4e, never
  pushed: the nine stories built tests first, both Rust gates passing at every story's
  tip (1673 to 1699 tests), 74 citations checked; 2 blocking defects (clippy refused
  the text of US3 and US6) and 18 clarity. Each story's tests ran before it: US1 to US7
  do not build (US1 `scope_node::health`; US2 `LinuxHost` and the parsers; US3
  `finder::status`; US4 `McpFacts` and the view's `summary`; US5 `NodeFacts::health`;
  US6 `ImagingFacts` and `MountFacts`; US7 `ImagingFacts::frame_bytes`); US8's console
  tests do not build (no `Viewer`) and its `status_tool.rs` builds and fails, the call
  answering no `structuredContent` (run again in this fold); US9's tests build and
  fail, the README having no `## Status`. Its mutations that no scenario bit: the INDI
  servers asked one after another, a device name not escaped, an exit-1 program read, a
  request that calls no tool counted as a call, a reply standing forever, the unsolved
  line at 40 s, the exposure in force ignored, the region's binning ignored, the
  database's name taken without its `_`, and an INDI error's text in the imaging row.
- **Its fold**, on top of a6091f4e: ccf38042 (US2-S2: both servers after 1.2 s, each
  failing program named, `pinctrl` and `i2cget` printing and exiting 1, `ZWO CCD A&B`
  escaped), 35016e3d (US4-S3's `tools/list`), 3898416b (US5-S2's hanging host),
  cade9578 (US6's rig hands its node back beside it; US6-S2's 29.9 s and 30 s) and
  c780f619 (US7-S1's `d500_0101.1476`, US7-S2's binning 2, US7-S3's 117 GB at 0.5 s).
  Each mutation above but the INDI error's text now bitten, by the clause named:
  servers one after another, the escape and the exit-1 program by US2-S2; the call by
  US4-S3; the reply by US5-S2; the 40 s line by US6-S2; the database's `_` by US7-S1;
  the binning by US7-S2; the exposure by US7-S3; and `get_status` taking arguments, not
  run in round 1, by US8-S3. Each focused command three times at c780f619; the `lint`
  gate and the `test` gate's Rust commands there (1699 tests, and the doc tests), with
  `cargo deny --offline check advisories bans sources licenses` and `cargo machete`;
  and clippy's gate command at every story's own tip with the fold's tests in place
  (each story's tip on `probe/071-r1` with the fold's versions of its and every earlier
  story's test files): all passed.
- Sizes: § Plan traps 1.

**Not run.**

- The `test` gate's page half (`npm ci` to `CI=1 npm run e2e`): no file under
  `crates/finder/web` changes (`git diff 21d5354a 5a65ef83 -- crates/finder/web` and the
  same to c780f619 are empty).
- Every reading on the rig, a real `indiserver`, and the licences named from memory:
  § Outside the factory.

**Read.** Every `path:line` of spec.md and this plan at 21d5354a; the link, the session,
the imaging view and solver, ASTAP's adapter, MCP's door and tools, the pairing gate,
the node's clock, config, service, INDI reader and binary; the mockups of 2026-11-30;
the field night's report and journal; the constitution, the glossary,
`ENVIRONMENT.md` § Critical paths; the trios of 013, 016, 031, 032, 045, 051 and 056;
062's stage 2 trio at c6123595; and the writes of 065's, 067's and 068's drafts.

## Read from the diff, not from a test

- The binary attaches `LinuxHost::for_config` of its config (FR-004): `serve` in
  `crates/scope-node/src/main.rs`; US2-S3 tests the function, not the binary.
- `statvfs` runs in `spawn_blocking` under `READ_LIMIT` (FR-003): a stalled drive holds
  only its blocking thread; no test stalls a drive.
- ASTAP's check runs in `spawn_blocking` (FR-016).
- The build label's `kit` branch (FR-008): the gates build without
  `PLATE_SOLVER_COMMIT`; US4-S2 judges the label `build` hands `judge`, and § Outside the
  factory 10 checks the kit.
- The health client is made in `pair` and dropped with the mount and raw clients when
  the link drops (FR-009).
- The poll's task ends with the board, through a `Weak` and the board's `Drop`.
- No program runs through a shell (FR-003).
- No word of `status.rs` is built from an error, an address or a host name (FR-006). No
  test reaches the imaging view's `error` state end to end, so none sees an INDI
  error's text, which names the server's address, kept out of the imaging camera's row,
  its words or its `model`: US6-S3 judges `error` from facts that carry no text, and a
  mutation that put the view's `error` in the row's `model` survived round 1. A test
  that would reach it needs an imaging camera stand-in whose description fails naming
  an address, which no support file has; the diff is read instead.

## Shapes that existing tests pin

- `crates/finder/README.md` keeps `The imaging camera has sixteen tools of its own`
  (`crates/finder/tests/mcp/finder_focus.rs:206`, and seven more tests): `get_status` is
  in a paragraph of its own.
- `## API` comes before `## Planets` (`crates/finder/tests/mcp/planets.rs:99`) and its
  section runs to the next `## ` (`crates/finder/tests/console/imaging_run_docs.rs:127`):
  `## Status` is inserted before `## Night mode`, above both, and the API row inside
  `## API`.
- The glossary's other entries are read by `crates/finder/tests/mcp/planets.rs`,
  `crates/finder/tests/mcp/nudge.rs`, `crates/finder/tests/mcp/centre.rs`,
  `crates/finder/tests/console/model_docs.rs`, `crates/finder/tests/console/pairing_docs.rs`
  and `crates/scope-node/tests/saturated_readme.rs`: the new entries go between two
  sections and change none.
- The scope link's existing services and messages: `crates/scope-node/tests/imaging_service.rs`,
  `crates/scope-node/tests/raw_frame.rs` and `crates/finder/tests/console/link.rs` pass
  unchanged.
- MCP's door: `crates/finder/tests/mcp/endpoint.rs` and `crates/finder/tests/mcp/pairing.rs`
  pass unchanged.
- ASTAP's adapter: `crates/finder/tests/console/imaging_astap.rs` passes unchanged.

## Decisions and the alternatives rejected

spec.md § Owner decisions holds each with its options and evidence. In short: readings
taken beside what they read, over a new service (1); the lines the one rule derives from
each part's own limit (2); a boot-time baseline within 60 s of boot (3); an ask every
10 s, standing 30 s (4); the row's own words, pointing at the part the readings blame
(5); one tool, the same status, MCP's refusals noted (6); INDI asked by device and
together (7); the node's data folder (8); the node's flag, with the device's clock beside
it (9); the glossary's names, groups that are the bar's items, a build label (10); a
power-source row (11).

## Verification (every story, before proposing)

The gates, copied from `ergane.yaml`:

```yaml
lint: >-
  export PATH="$CARGO_HOME/bin:$PATH" CARGO_TARGET_DIR="$PWD/target"
  CC=gcc CXX=g++ CARGO_TARGET_X86_64_UNKNOWN_LINUX_GNU_LINKER=gcc &&
  export RUSTFLAGS="-D warnings -C link-arg=-fuse-ld=lld
  -C link-arg=-B$(rustc --print sysroot)/lib/rustlib/x86_64-unknown-linux-gnu/bin/gcc-ld" &&
  cargo fmt --all --check &&
  cargo clippy --workspace --all-targets --all-features --locked -- -D warnings &&
  RUSTDOCFLAGS="-D warnings" cargo doc --workspace --no-deps --all-features --locked &&
  RUSTDOCFLAGS="-D warnings" cargo doc -p finder --no-deps
test: >-
  export PATH="$CARGO_HOME/bin:$PATH" CARGO_TARGET_DIR="$PWD/target"
  CC=gcc CXX=g++ CARGO_TARGET_X86_64_UNKNOWN_LINUX_GNU_LINKER=gcc &&
  export RUSTFLAGS="-D warnings -C link-arg=-fuse-ld=lld
  -C link-arg=-B$(rustc --print sysroot)/lib/rustlib/x86_64-unknown-linux-gnu/bin/gcc-ld" &&
  cargo nextest run --workspace --all-targets --all-features --locked &&
  cargo test --workspace --locked --doc &&
  cd crates/finder/web &&
  npm ci --no-audit --no-fund &&
  npm run typecheck &&
  npm run format:check &&
  npm test &&
  npm run build &&
  git status --porcelain -- dist | (! grep .) &&
  CI=1 npm run e2e
```

Before proposing, each story runs its development command (spec.md, its Independent
Test), then both gates.

## Prerequisites before this spec is flipped to `ready`

- Every spec in `depends_on_landed` has landed: **met**; each is in `main` at cff604b0.
- `main` is still as read, or the trio is re-anchored: **met**; re-anchored on 2026-12-01
  from 21d5354a to cff604b0, after 065 and 068 landed: one citation moved (spec.md's
  `indi/mod.rs` line, 562 to 583), and the shared writes of the scope-node README, the
  finder README and `crates/finder/tests/console/main.rs` now name 065's and 068's stories.
- A cynical review folded: **met**; round 1 (8 majors, 14 minors) folded, and round 1
  of the probe from this text built on that fold.
- A probe from this text alone, folded: **met**; round 1 (tip a6091f4e: 2 blocking, 18
  clarity) folded here, each new case committed on `probe/071-r1` with the mutation it
  bites, and the gates passing (§ What was run).
- The owner decisions are answered: **met**; the owner took every recommendation and
  flipped the spec on 2026-11-30.
- The landing order with 062 stage 2 (§ Interplay: 071 first) agreed: **met**, with the
  decisions. 065 and 068 landed and the trio is re-anchored on them at cff604b0;
  067 has not landed, and re-anchors the trio if it lands first (§ Risks 1 to 3).

## Outside the factory

Once, after US2 and US5 land, on the rig, with the scope node and the console built at
the landed commit, each new reading against the computer's own command. Nothing here is
a gate; each result goes in the rig's field notes, and a result that differs from what
the trio rests on changes the trio before the next spec builds on it.

1. **Power and the boot window.** As the node's user, `vcgencmd get_throttled`; the power
   row's words name exactly the bits it prints, by the firmware's own meanings (checked
   against its documentation on the rig). `systemctl show scope-node -p
   ExecMainStartTimestampMonotonic` against `/proc/uptime` gives the node's start after
   boot: under 60 s, so a boot dip reads `… at boot · OK since`. Restart the node: a
   since-boot bit then reads `look` `… since the computer started`.
2. **Temperature.** `cat /sys/class/thermal/thermal_zone0/temp` and `vcgencmd
   measure_temp`: the row's degrees are the file's, rounded down, within 1 °C of the
   tool's.
3. **Storage.** `df -B1 --output=avail` of the folder `[imaging] save_dir` names, or of
   `/`: the row's gigabytes are those bytes over 10⁹, rounded down, and its frames those
   bytes over one frame at the settings in force.
4. **Clock.** `timedatectl show --property=NTPSynchronized --value`: `yes` reads `Synced`;
   right after a boot before network time, `no` reads `Not synced`.
5. **INDI server.** While the imaging camera exposes and the finder camera streams,
   10 min of asks: each answers both devices within 2 s, and neither camera's own
   connection drops, re-connects or loses a frame (the node's journal and frame ids).
   Stop `indiserver`: the row reads `down` within 40 s. Start it with a camera
   unplugged: `Up · 1 of 2 devices · check the cameras' cables`.
6. **Cameras and mount.** Unplug the imaging camera: its row reads `down` `Not answering ·
   check its cable, and turn it on before INDI starts`. Stop the finder camera's frames:
   `No frame for … · check its cable` within its exposure and 5 s, plus one read. Power
   the mount off and on: `Not answering …`, then a reset `look`.
7. **Privacy.** Save one `GET /api/status` answer and search it for the rig's network
   names, addresses and host names: none.
8. **UPS board.** `pinctrl get 6` on mains and with the board's charger unplugged: `hi`
   on mains and `lo` on the cell, and the power source row follows within 10 s. `i2cget
   -y 1 0x36 0x04 w` beside the board's own charge reading: the row's percent agrees.
   The node's user is in the `gpio` and `i2c` groups (`id`), and GPIO 6 and address 0x36
   are the board's, both from the seat's memory until then.
9. **Licences.** The copyright files under `/usr/share/doc/` of the packages that ship
   `vcgencmd`, `pinctrl`, `i2cget` and `timedatectl`: each licence is the one the
   scope-node README names, else the README changes.
10. **The build label.** The field kit's build sets `PLATE_SOLVER_COMMIT` to its commit:
    the console's row reads `kit <its first 8 characters>`.

## Plan traps

1. **Sizes.** Each story's own diff as round 1 from this text built it on `probe/071-r1`
   (US1 from 787127cb, each later story from the tip of the one before), with this
   fold's tests in place: each story's tip there with c780f619's versions of its own and
   every earlier story's test files: US1 15,294 B, US2 21,926 B, US3 21,043 B, US4
   18,295 B, US5 27,970 B, US6 20,958 B, US7 19,370 B, US8 17,723 B, US9 17,743 B. At
   1.35 times each is under 39,321 B (60 % of 65,536 B); the largest, US5, would be
   37,759 B (96.0 %; 93.7 % before US5-S2's hanging host). Keep each story to its files
   and its words; a US5 test longer than this one's could pass the line.
2. **`State` meets axum's `State`.** `status.rs` defines `State`; import `axum::extract`
   and write `extract::State(state): extract::State<AppState>`.
3. **`HealthReply` is `Copy`** (every field is a scalar, or an `Option` of one or of
   `IndiHealth`): clippy's `clone_on_copy` refuses `.clone()`.
4. **`Facts` built with `..Default::default()`** in every rules test, so a later story's
   facts change no case. Where a story's struct has no other field yet, clippy's
   `needless_update` refuses the update: US3's scope node helper and finder camera test,
   US4's node helper and US6's imaging camera test carry
   `#[allow(clippy::needless_update)]` with a comment saying the facts grow later.
5. **`Facts` cannot derive `PartialEq`**: `FieldView` does not.
6. **`with_host` spawns** the first read, so it needs a tokio runtime; the tests attach
   inside one, and US7-S2 attaches to the node US6's rig hands back, before the status's
   first read.
7. **The console's clock moves while a test waits**: a test that hands in
   `device_time` reads the simulator's clock for each request.
8. **No float range patterns**: the storage and clock lines are `if`/`else`.
9. **`link.rs`'s `run` takes a ninth argument**: it already carries
   `#[allow(clippy::too_many_arguments)]` (`crates/finder/src/link.rs:488`).
10. **`Option::is_none_or`** for MCP's refusal (stable under the MSRV): clippy's
    `unnecessary_map_or` refuses `map_or(true, …)`.
11. **No field before its row**: under `-D warnings`, rustc's `dead_code` refuses a
    private field or constant nothing reads, so each story adds the board's fields and
    `judge`'s lines with the row that reads them. US3's board is empty, and US3's
    `read(state)` takes it through `state.status_board()` (bound as `_board` until US4
    reads its start), so neither `AppState`'s `status` field nor `status_board` is dead
    in US3's own diff (round 1: clippy refused both without it).
12. **US7 uses US6's rig**: `status_parts.rs`'s `rig`, `row` and `until` are
    `pub(crate)`, and `rig` answers `(Rig, Arc<SimNode>)`: its routes and scratch folder
    in `Rig`, its node beside it, not in a field, which nothing in US6 reads and
    `dead_code` would refuse (round 1). US6's test binds the node as `_node`; US7's
    attaches its host to it, reaching all of them as `crate::status_parts::…` without
    editing US6's file. No `#[allow(dead_code)]`: the tuple is the smaller fix.

## Risks

1. **062 stage 2 writes `crates/finder/src/api.rs`** and `session.rs`. 071 writes three
   lines of `api.rs` and nothing of `session.rs`, and lands first (spec.md § Interplay);
   if 062 lands first, the trio is re-anchored on it.
2. **065 writes `crates/scope-node/src/imaging/indi/mod.rs`** and the scope-node README
   (mid-file; US9 appends at its end). US2 reads the node's `protocol::Reader`. 065 landed
   (cff604b0 carries it) and left `protocol::Reader` as it was; the trio is re-anchored on it.
3. **067 writes `crates/finder/src/api.rs`, the finder README and `GLOSSARY.md`**, and
   **068 the finder README and `crates/finder/tests/console/main.rs`**: whichever lands
   second takes the other's lines. 068 landed, and the record names its US2 for the
   finder README and `console/main.rs`; 067 has not, and re-anchors on 071 if 071 lands first.
4. **The INDI ask every 10 s** re-asks each named device's `CONNECTION`, never
   `enableBLOB`, so it receives no frame; that the drivers' answer disturbs neither
   camera's own connection is the rig's to show (§ Outside the factory 5).
5. **The boot window** rests on the node starting within 60 s of boot (§ Outside the
   factory 1); a node that starts later says `look` for every boot dip.
6. **The clock row joins two computers' facts** on a laptop console (owner decision 9).
7. **A `save_dir` not yet made** has no `statvfs`: the storage row is absent until the
   first saved frame makes it.

## Refinement Record

Drafted on 2026-11-30 by the plate-solver operator seat's spec session against `main` at
21d5354a, from a probe of that day on `probe/071` and its fold of review round 1 (each
changed rule with a test that fails before it and a mutation it bites, the tests cut to
the nine stories, both Rust gates passing at the tip 5a65ef83), then round 1 of a probe
from this text alone on `probe/071-r1` (tip a6091f4e) and its fold, each new case
committed there with the mutation it bites (ccf38042 to c780f619, the Rust gates
passing at c780f619 and clippy at every story's own tip; § What was run and what was
read), and a reading of the link, the session, the imaging view and solver, MCP's
door and tools, the pairing gate, the scope node's clock, config, service and INDI
reader, the mockups of 2026-11-30, the field night's report, the constitution, the
glossary, 062's stage 2 trio and the trios named there. Writes come from the task text.
Shared writes name the spec story that last wrote the same file on `main`; `README.md`,
`docs/architecture.md`, `docs/guide/console.md` and `docs/guide/quick-start.md` were
last changed by #441, not a spec's story, and have no entry. Within the spec, each
story's files written by an earlier one are ordered by `depends_on_merged`.

The owner answered all eleven decisions with their recommendations on 2026-11-30, so the
scenarios and this record are written to the answers and each story's `open_questions`
is empty. The stories rest on them so: US1 on decisions 1, 3 and 11;
US2 on 4, 7, 8 and 11; US3 on 2, 5 and 10; US4 on 6 and 10; US5 on 2, 3, 4, 7, 9 and
11; US6 on 2 and 5; US7 on 2 and 8; US8 on 1, 2, 6 and 9; US9 on 2 and 10. The owner flipped the
spec with every story on GPT 6.1 Sol.

```yaml
version: 1
reviewed_revision: cff604b050f1b2e6f00cda848601e8f3c9466604
stories:
  US1:
    tests:
      - path: crates/scope-node/tests/health.rs
        status: new
        disposition: add
        assertion: "node rig, fake host reads throttled 0x50000 at 20 s and 110 s after boot, then 0x50005, each 52.5 C, synced, INDI reachable 2 of 2, 797000000000 free bytes, on mains, cell 87.5; after 90 s paused, Health twice with test-token and once with wrong-token: first uptime_s within 1 of 90, throttled 0x50000, throttled_at_boot 0x50000, temp_c 52.5, clock_synced true, free_bytes 797000000000, on_mains true, cell_pct 87.5, indi reachable 2 of 2; second throttled 0x50005, at boot 0x50000; third Unauthenticated"
        decision: "spec.md:US1-S1"
      - path: crates/scope-node/tests/health.rs
        status: new
        disposition: add
        assertion: "after 30 s paused: node rig with no host, uptime_s within 1 of 30 and the reply equal to HealthReply { uptime_s, ..Default::default() }; fake host reading 0x50000 3600 s after boot, two replies with throttled 0x50000 and no throttled_at_boot"
        decision: "spec.md:US1-S2"
      - path: crates/scope-node/tests/imaging_service.rs
        status: existing
        disposition: preserve
        assertion: "the imaging service and the node's token interceptor as before 071"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/scope-node/tests/raw_frame.rs
        status: existing
        disposition: preserve
        assertion: "the raw frame service as before 071"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "no existing message, field or service of scope_node.proto changes"
      - "the node serves every service it served at 21d5354a, behind the same token"
    checks:
      development:
        - "cargo nextest run -p scope-node --locked -E 'binary(health)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-link/proto/scope_node/v1/scope_node.proto
      - crates/scope-node/src/health.rs
      - crates/scope-node/src/lib.rs
      - crates/scope-node/src/service.rs
      - crates/scope-node/tests/health.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-link/proto/scope_node/v1/scope_node.proto
        other_spec: 030-imaging-camera-link
        other_story: US3
        disposition: merge_order
        reason: "071 depends_on_landed 030, whose US3 last changed the proto (209edcba)"
      - path: crates/scope-node/src/lib.rs
        other_spec: 045-node-runs-finder-over-indi
        other_story: US1
        disposition: merge_order
        reason: "071 depends_on_landed 045, whose US1 last changed the node's lib.rs (22d41bf9)"
      - path: crates/scope-node/src/service.rs
        other_spec: 048-node-detects-stars-on-a-dark-sky
        other_story: US2
        disposition: merge_order
        reason: "071 depends_on_landed 048, whose US2 last changed service.rs (75cb2c8c)"
    open_questions: []
  US2:
    tests:
      - path: crates/scope-node/tests/health_linux.rs
        status: new
        disposition: add
        assertion: "parse_throttled 'throttled=0x50000\\n' 0x50000, 'throttled=0x0\\n' 0, 'error=1 error_msg=\"Command not registered\"\\n' None; parse_millidegrees '48312\\n' 48.312, '\\n' None; parse_synced 'yes\\n' true, 'no\\n' false, '' None; parse_level ' 6: ip    pu | hi // GPIO6 = input\\n' true, lo false, '' None; parse_charge '0x8057\\n' 87.5, '0x0064\\n' 100, 'Error: Read failed\\n' None"
        decision: "spec.md:US2-S1"
      - path: crates/scope-node/tests/health_linux.rs
        status: new
        disposition: add
        assertion: "LinuxHost over scratch programs (throttled=0x50005, no, a pinctrl lo line, 0x8057), a thermal file 48312, the scratch folder, an in-test server answering the ASI071 and ASI120 after 1.2 s and another the ASI071 after 1.2 s: under 2 s, 0x50005, 48.312, not synced, off mains, 87.5, INDI reachable 3 of 3, free bytes and boot_s above 0, the first server asked exactly each device's CONNECTION line and the other the first alone; vcgencmd a 10 s sleeper, thermal file missing, timedatectl a missing program, pinctrl printing ' 6: ip    pu | lo // GPIO6 = input' and exiting 1, i2cget printing 0x8057 and exiting 1, data folder missing, the first server naming 'ZWO CCD A&B' and a closed port the ASI071: under 3 s, all None, INDI not reachable 0 of 2, the first server asked exactly '<getProperties version=\"1.7\" device=\"ZWO CCD A&amp;B\" name=\"CONNECTION\"/>'; first server naming no device: reachable 0 of 0; no server: indi None"
        decision: "spec.md:US2-S2"
      - path: crates/scope-node/tests/health_linux.rs
        status: new
        disposition: add
        assertion: "LinuxHost::for_config: no INDI, indi empty, data /; finder camera and imaging on INDI at one address with ASI120MM Mini and ASI071MC Pro and save_dir /srv/frames, that address once with both devices, the finder camera's first, data /srv/frames; finder camera on INDI at the default and imaging at another, neither naming a device, the default then the other, data /; simulated imaging with save_dir /srv/frames, indi empty, data /srv/frames"
        decision: "spec.md:US2-S3"
      - path: crates/scope-node/tests/indi.rs
        status: existing
        disposition: preserve
        assertion: "the node's INDI adapter and reader as before 071"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "the node's INDI connections and its config are unchanged; the health reading opens its own short connection"
      - "US1's tests pass unchanged"
    checks:
      development:
        - "cargo nextest run -p scope-node --locked -E 'binary(health_linux)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-node/src/health.rs
      - crates/scope-node/src/main.rs
      - crates/scope-node/tests/health_linux.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/src/main.rs
        other_spec: 045-node-runs-finder-over-indi
        other_story: US2
        disposition: merge_order
        reason: "071 depends_on_landed 045, whose US2 last changed the node's main.rs (ea3d6a9b)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/console/status.rs
        status: new
        disposition: add
        assertion: "bare console GET /api/status: 200, status.state down, groups[0] exactly Scope node down short 'not paired' [scope_node down 'Not paired · pair it in Settings' short 'not paired'], groups[1] exactly Finder camera down short 'no scope node' [finder_camera down 'No scope node' short 'no scope node']; an unpaired phone behind the pairing gate: 401, error 'this device is not paired: open the console's page and enter the console token'"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/console/status.rs
        status: new
        disposition: add
        assertion: "status rig: finder camera awaited up, model simulator, words 'Live · <n> stars' n above 0, scope node up; after stop_frames, awaited down 'No frame for 5 s · check its cable', scope node still up; simulated console (with_simulation): finder camera awaited up, scope node up"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/console/status_rules.rs
        status: new
        disposition: add
        assertion: "judge: scope node down 'Not paired · pair it in Settings', down 'Not connected · check that scope-node is running', up 'Connected' connected paired or not; finder camera ASI120MM Mini 34 stars: 0.4 and 4.9 s no exposure up 'Live · 34 stars'; one out of range look '... · a setting outside its range, sent as automatic'; 5.0 s down 'No frame for 5 s · check its cable'; 9.9 s at 5 s up; 10.0 s at 5 s down 'No frame for 10 s'; 754 s at 1 s 'No frame for 12 min'; none 'No frame yet · check its cable', model kept, short 'no frames'; node not connected down 'No scope node'"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/console/pairing.rs
        status: existing
        disposition: preserve
        assertion: "the pairing gate's refusals of every /api/ path, as 056 set them"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "every route the console served at 21d5354a answers as before"
      - "session.rs is unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked -E 'test(/status/)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/status.rs
      - crates/finder/src/api.rs
      - crates/finder/src/lib.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status.rs
      - crates/finder/tests/console/status_rules.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/api.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "071 depends_on_landed 060, whose US3 last changed api.rs (fc5435f5)"
      - path: crates/finder/src/lib.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US1
        disposition: merge_order
        reason: "071 depends_on_landed 060, whose US1 last changed lib.rs (6b6aa571)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "071 depends_on_landed 068, whose US2 last changed console/main.rs (cff604b0)"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/console/status_counts.rs
        status: new
        disposition: add
        assertion: "bare console GET /api/status: 200, status exactly state down, summary '2 up · 1 to look at · 2 down', up 2 look 1 down 2, groups Scope node, Finder camera, MCP [mcp up 'On · no call yet'], Console look short 'site not set' [site look 'Not set · set it on Start' short 'site not set', console up 'Up 0 s · version ' + CARGO_PKG_VERSION]"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/status_counts.rs
        status: new
        disposition: add
        assertion: "judge, connected node: site look 'Not set · set it on Start', up Set; MCP off up Off (with or without a call 3 s and a refusal 1 s before), 'On · no call yet', 'On · last call 40 s ago' at 40.9, 'On · last call 3 h 12 min ago' at 11520, look 'On · refused a request 3 s ago' (call 40.9, refusal 3), up 'On · last call 2 s ago' (call 2, refusal 40), look 'On · refused a request 1 min ago' (refusal 75, no call); console up 'Up 12 min · kit c46e735d' at 720; site, no frame: down 4/0/1 '4 up · nothing to look at · 1 down'; frame 0.1 s, no site: look '4 up · 1 to look at · nothing down', groups Scope node up, Finder camera up, MCP up, Console look 'site not set', row(mount) none; site: up '5 up · nothing to look at · nothing down'"
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/mcp/status.rs
        status: new
        disposition: add
        assertion: "MCP rig: get_session from a public peer 403, then mcp row exactly {mcp, MCP, look, 'On · refused a request 0 s ago', short refused}; get_session from the loopback peer answers a structuredContent object, then 'On · last call 0 s ago', 75 s later 'On · last call 1 min ago'; MCP off: exactly {mcp, MCP, up, Off}; a fresh rig: tools/list from the loopback peer answered 200, mcp row 'On · no call yet'"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/mcp/endpoint.rs
        status: existing
        disposition: preserve
        assertion: "MCP's door: Stop first, origin and peer rules, as before 071"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/mcp/pairing.rs
        status: existing
        disposition: preserve
        assertion: "MCP's door behind the pairing gate, as 056 set it"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "MCP's door answers every request as at 21d5354a; a refusal is noted before it is answered and a tool call only after it is admitted"
      - "US3's tests pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked -E 'test(/status/)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/status.rs
      - crates/finder/src/mcp/door.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status_counts.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/tests/mcp/status.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/door.rs
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US3
        disposition: merge_order
        reason: "071 depends_on_landed 056, whose US3 last changed door.rs (c7c8ebb3)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "071 depends_on_landed 068, whose US2 last changed console/main.rs (cff604b0)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "071 depends_on_landed 060, whose US4 last changed mcp/main.rs (c46e735d)"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/console/status_node.rs
        status: new
        disposition: add
        assertion: "status rig, fake host 0x50000 20 s after boot, 52.7, synced, INDI reachable 2 of 2, on mains, cell 87.5: power up 'Low voltage and throttled at boot · OK since', power source up 'On mains · cell 87 %', temperature up '52 °C', clock up Synced, indi up 'Up · 2 devices', scope node up 'Up ... s'; at 0x50005 power look 'Low voltage and throttled now', status look; at 0x70000 power look 'Speed capped since the computer started'"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/console/status_node.rs
        status: new
        disposition: add
        assertion: "status rig with a fake host reading as US5-S1's first: power row awaited, every later host read hangs, 45 s paused later no power row and scope node up 'Connected'; status rig with no host: scope node up, words beginning 'Up '; node served as one built before 071: up 'Connected'; after 25 s paused, both still so, and power, power source, temperature, clock and indi rows absent from both"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/console/status_node.rs
        status: new
        disposition: add
        assertion: "judge, connected node with health: scope node up 'Up 40 s' at 40.9, 'Up 12 min' at 720, 'Up 3 h 12 min' at 11520"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/status_node.rs
        status: new
        disposition: add
        assertion: "judge power (bits, at boot): none absent; 0,0 up OK; 0x50000,0x50000 up 'Low voltage and throttled at boot · OK since'; 0x50005,0x50000 look '... now'; 0x70000,0x50000 look 'Speed capped since the computer started'; 0x8,0 look 'Soft temperature limit now'; 0x50000,none look 'Low voltage and throttled since the computer started'; 0xF0000,none look 'Low voltage, speed capped, throttled and soft temperature limit since the computer started'; 0x50000,none short and group look 'low voltage and throttled'; node not connected with bit 0 and 80 C: power and temperature absent"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/console/status_node.rs
        status: new
        disposition: add
        assertion: "judge: power source up 'On mains · cell 87 %' at 87.5, up 'On mains' no charge, look 'On battery · 41 %' at 41.9; temperature up '45 °C' at 45.0, up '81 °C' at 81.3; a charge alone: power source, temperature, clock, indi absent; clock up Synced, look 'Not synced'; indi 2 of 2 up 'Up · 2 devices', 1 of 1 'Up · 1 device', 0 of 0 'Up', 1 of 2 look 'Up · 1 of 2 devices · check the cameras' cables', unreachable down 'Not answering · check that indiserver is running'"
        decision: "spec.md:US5-S5"
      - path: crates/finder/tests/console/link.rs
        status: existing
        disposition: preserve
        assertion: "the scope link's pairing, heartbeat and link status as before 071"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "the heartbeat, its period and the link status are unchanged; the health client rides the paired channel beside the mount and raw clients"
      - "US3's and US4's tests pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked -E 'test(status_node)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/link.rs
      - crates/finder/src/status.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status_node.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/link.rs
        other_spec: 031-imaging-frames-on-console
        other_story: US1
        disposition: merge_order
        reason: "071 depends_on_landed 031, whose US1 last changed link.rs (1baecaaa)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "071 depends_on_landed 068, whose US2 last changed console/main.rs (cff604b0)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/tests/console/status_parts.rs
        status: new
        disposition: add
        assertion: "status rig with imaging, no solver: imaging camera awaited up, model 'simulated imaging camera', words beginning Ready; goto rig: mount and star database awaited, mount up 'Connected', site words Set, imaging camera absent"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/console/status_parts.rs
        status: new
        disposition: add
        assertion: "judge star database, in use 10 to 30, another 1 to 2.5: no report absent; no field look 'Not solved yet · waiting for a live solve to measure the field'; up 'Fits the 12.50° field', 'Fits the 9.60° field', 'Fits the 31.40° field'; look 'The 9.40° field is outside the range of the database in use', the same at 31.60 and 1.62; 12.5 with 29.9 s unsolved up 'Fits the 12.50° field'; 30 s unsolved look 'No solve for 30 s · check that a database fits the field'; 45 s look 'No solve for 45 s · check that a database fits the field'"
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/console/status_parts.rs
        status: new
        disposition: add
        assertion: "judge imaging camera ASI071MC Pro: off, no_service, no_camera absent; no_link down 'No scope node'; error down 'Not answering · check its cable, and turn it on before INDI starts'; ready up Ready; 18.24 off 'Ready · 18.2 °C, cooler off'; -10.0 on set -10.0 45 % up; -8.9 on set -10.0 100 % look '... · at full power above its set point'; -9.0 same up; error with INDI not reachable down 'Not answering · check that indiserver is running'; mount none absent, up Connected, up 'Connected · firmware 3.40', 1 reset look '... reset once since the scope node started: sync again', 3 look 'Connected · reset 3 times ...', not connected down 'Not answering · check its power and its cable', node not connected down 'No scope node'"
        decision: "spec.md:US6-S3"
    preserved_behavior:
      - "the imaging view, the mount and the field report are read, never changed"
      - "US3's to US5's tests pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked -E 'test(status_parts)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/status.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status_parts.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/tests/console/main.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "071 depends_on_landed 068, whose US2 last changed console/main.rs (cff604b0)"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/tests/console/status_imaging.rs
        status: new
        disposition: add
        assertion: "status rig with imaging, imaging_solver row exactly {imaging_solver, Imaging solver, state, words} with short when not up: no solver look 'Not set up · start the console with --astap' 'not set up'; ASTAP, no program, d50_0101.1476: down 'ASTAP not found · check --astap' 'not found'; program, only h18_0101.1476 and d500_0101.1476: down 'ASTAP found · no D50 database · check --astap-db' 'no database'; program, d50_0101.1476: up 'ASTAP found · D50'; simulated: up Simulated"
        decision: "spec.md:US7-S1"
      - path: crates/finder/tests/console/status_imaging.rs
        status: new
        disposition: add
        assertion: "status rig with imaging, no solver, a host reading 797000000000 free bytes attached to its node before the first read: imaging camera awaited up, storage row exactly {storage, Storage, up, '797 GB free · <n> frames'}, n = 797000000000 over 2 bytes x (roi width / binning) x (roi height / binning) of GET /api/imaging's settings; after PUT /api/imaging/settings {binning: 2}, the answer's binning 2 and the row the same with n from the answer's settings, each side halved"
        decision: "spec.md:US7-S2"
      - path: crates/finder/tests/console/status_imaging.rs
        status: new
        disposition: add
        assertion: "judge storage: no free bytes absent; no imaging 797400000000 up '797 GB free', 800000000 up '0.8 GB free'; ready camera frame 4944x3284x2: 797000000000 at 5 s up '797 GB free · 24544 frames'; 23400000000 up '23.4 GB free · 720 frames'; 23300000000 look '23.3 GB free · 717 frames, under an hour at 5 s'; same at 0.5 s look '... under an hour at 0.5 s'; 117000000000 at 0.5 s look '117 GB free · 3603 frames, under an hour at 0.5 s'; 30000000 down '0.0 GB free · no room for a frame', short full"
        decision: "spec.md:US7-S3"
      - path: crates/finder/tests/console/imaging_astap.rs
        status: existing
        disposition: preserve
        assertion: "ASTAP's arguments, answers and errors as 032 set them"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "ImagingSolver's solve and measure, and every adapter's answers, are unchanged; check is a provided method"
      - "US3's to US6's tests pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked -E 'test(status_imaging)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/astap.rs
      - crates/finder/src/imaging/solver.rs
      - crates/finder/src/status.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status_imaging.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/astap.rs
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US1
        disposition: merge_order
        reason: "071 depends_on_landed 032, whose US1 last changed astap.rs (5ccebb6f)"
      - path: crates/finder/src/imaging/solver.rs
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US1
        disposition: merge_order
        reason: "071 depends_on_landed 032, whose US1 last changed solver.rs (5ccebb6f)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "071 depends_on_landed 068, whose US2 last changed console/main.rs (cff604b0)"
    open_questions: []
  US8:
    tests:
      - path: crates/finder/tests/console/status_viewer.rs
        status: new
        disposition: add
        assertion: "bare console on a simulator's clock: ?round_trip_ms=38&device_time=<t> 200, fourth group's first row exactly {device, This device, up, '38 ms round trip'}, no clock row, summary '3 up · 1 to look at · 2 down'; ?round_trip_ms=1400&device_time=<t+75> device exactly {device, This device, look, '1.4 s round trip · slow', short 'slow link'}; ?x=1 400 'the status takes round_trip_ms and device_time and nothing else'; ?round_trip_ms=fast and =-3 400 'round_trip_ms must be a whole number of milliseconds'; ?device_time=-1 and =NaN 400 'device_time must be Unix seconds'"
        decision: "spec.md:US8-S1"
      - path: crates/finder/tests/console/status_viewer.rs
        status: new
        disposition: add
        assertion: "judge at console time t: no round trip, device time or node: device and clock absent; device 38 up '38 ms round trip', 499 up '499 ms round trip', 500 look '0.5 s round trip · slow', 1400 look '1.4 s round trip · slow'; connected node: synced up Synced with no device time and with t+75; not synced look 'Not synced'; t+0.9 'Not synced · within 1 s of this device'; t+1 '1 s behind this device'; t-720 '12 min ahead of this device'; t+12600 '3 h 30 min behind this device'; device time and no node: clock absent"
        decision: "spec.md:US8-S2"
      - path: crates/finder/tests/mcp/status_tool.rs
        status: new
        disposition: add
        assertion: "MCP rig, loopback: get_status {} not an error, structuredContent.status equal to GET /api/status's status read after it, summary '2 up · 1 to look at · 2 down', third group exactly {MCP, up, [mcp up 'On · last call 0 s ago']}; get_status {x: 1} tool error 'get_status takes no arguments'; tools/list holds get_status with readOnlyHint true"
        decision: "spec.md:US8-S3"
      - path: crates/finder/tests/mcp/endpoint.rs
        status: existing
        disposition: preserve
        assertion: "the endpoint's tools answer as before 071"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "a read without a query answers as US3 to US7 left it"
      - "US3's to US7's tests pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked -E 'test(status_viewer) | test(status_tool)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/mcp/tools.rs
      - crates/finder/src/status.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status_viewer.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/tests/mcp/status_tool.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "071 depends_on_landed 060, whose US4 last changed tools.rs (c46e735d)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "071 depends_on_landed 068, whose US2 last changed console/main.rs (cff604b0)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "071 depends_on_landed 060, whose US4 last changed mcp/main.rs (c46e735d)"
    open_questions: []
  US9:
    tests:
      - path: crates/finder/tests/console/status_docs.rs
        status: new
        disposition: add
        assertion: "finder README: ## Status before ## Night mode, holding its opening line, the table header, the Power, Storage and Clock rows, the viewer's line and the privacy sentence of plan.md § Interfaces, 14 lines beginning '| '; ## API holds the GET /api/status row; 'The status has one tool:' then the get_status entry; scope-node README ## The health service holds vcgencmd get_throttled, the thermal zone path, the timedatectl command, pinctrl get 6, i2cget -y 1 0x36 0x04 w and 'A node built before 071 answers UNIMPLEMENTED'; glossary **Status**: and **Node health**: each followed by its definition's opening words"
        decision: "spec.md:US9-S1"
      - path: crates/finder/tests/console/status_docs.rs
        status: new
        disposition: add
        assertion: "docs/guide/console.md: a line beginning '| ' names `get_status`; no count is read"
        decision: "spec.md:US9-S2"
      - path: crates/finder/tests/mcp/finder_focus.rs
        status: existing
        disposition: preserve
        assertion: "the README holds 'The imaging camera has sixteen tools of its own'"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/mcp/planets.rs
        status: existing
        disposition: preserve
        assertion: "## API before ## Planets before the simulated night, and the glossary's Planet"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/console/imaging_run_docs.rs
        status: existing
        disposition: preserve
        assertion: "## API's routes and the imaging run's section and tools"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/scope-node/tests/saturated_readme.rs
        status: existing
        disposition: preserve
        assertion: "the scope-node README's saturated stars section and the glossary's Saturated star"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "every README and glossary passage an existing test reads is unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked -E 'test(status_docs)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - GLOSSARY.md
      - README.md
      - crates/finder/README.md
      - crates/scope-node/README.md
      - docs/architecture.md
      - docs/guide/console.md
      - docs/guide/quick-start.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status_docs.rs
    no_write_reason: ""
    shared_writes:
      - path: GLOSSARY.md
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "071 depends_on_landed 060, whose US4 last changed the glossary (c46e735d)"
      - path: crates/finder/README.md
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "071 depends_on_landed 068, whose US2 last changed the finder README (cff604b0)"
      - path: crates/scope-node/README.md
        other_spec: 065-node-answers-the-region-it-set
        other_story: US1
        disposition: merge_order
        reason: "071 depends_on_landed 065, whose US1 last changed the scope-node README (a8f7d4c5)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "071 depends_on_landed 068, whose US2 last changed console/main.rs (cff604b0)"
    open_questions: []
```
