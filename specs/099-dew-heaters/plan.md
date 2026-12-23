# Implementation Plan: Dew Heaters

**Branch**: `099-dew-heaters` | **Date**: 2026-12-22 | **Spec**: `spec.md`

## Summary

Seven stories. The node takes the mount's serial port for itself (US1). The node gains a dew controller port, a
simulated controller, a `[dew]` table and a scope link service (US2), and the INDI adapter that reads the real
controller (US3) and sets it (US4). The console reads the service every 5 s, serves the view and judges it on Status
(US5), then takes changes over the API and MCP (US6). The Tools page gets one block (US7). The control loop is the
controller's own; nothing here decides a percentage.

## Technical Context

- **Language**: Rust in `crates/scope-link`, `crates/scope-node` and `crates/finder`; TypeScript in
  `crates/finder/web` (US7 only).
- **Gates** (`ergane.yaml` at e6253013): `lint` = `cargo fmt --all --check`, `cargo clippy --workspace
  --all-targets --all-features --locked -- -D warnings` and the `cargo doc` runs; `test` = the page's build,
  `cargo nextest run --workspace --all-targets --all-features --locked`, the doc tests, then the page's checks.
- **Constraints**: no crate and no npm package added; `Cargo.toml` and `Cargo.lock` unchanged. rustix already
  carries what US1 needs: `termios` in the crate, `pty` in its tests (`crates/scope-node/Cargo.toml:20`,
  `crates/scope-node/Cargo.toml:38`). `crates/scope-link/proto` gains a service and changes nothing.

## Constitution Check

*GATE: checked at the start of each story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | No golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Three existing tests change a count by owner approval and keep every other check. |
| III. Tests first, independent expectations | The oracles are the literals of the simulated controller, hand-written INDI scripts that fail on any element out of place, and times added up from the waits named below. |
| IV. Read the critical paths twice | None on the list is touched. US1 changes how the mount's port is opened, so it is a story of its own with a test that loses the mount and gets it back. No `unsafe`: `ioctl_tiocexcl` is rustix's safe call, and `crates/scope-node/src/lib.rs:2` forbids any. |
| V. Proven open source first | See below. |

**What was looked for (V).** The control loop: the controller's own Auto-Dew, taken. The serial protocol: INDI's
`indi_pegasus_ppba`, taken; it names the Micro and `indiserver` already runs on the node's computer. Turned down:
our own driver over the published serial commands (code only the telescope could test, against ADR-0002's reasons);
INDIGO's driver (a second server beside INDI); the maker's program (Windows only). Taking INDI's driver is owner
approval 5.

ADR-0002 is about cameras. It gives the reasons INDI was chosen, they hold here, and nothing in it is changed: the
mount stays off INDI.

## Project Structure

```text
crates/scope-node/src/mount/skywatcher/serial.rs   Port, the lock (US1)
crates/scope-node/src/main.rs                      US1 the mount's opener; US2, US3 the [dew] table's controller
crates/scope-node/tests/mount_port.rs              new, US1
crates/scope-link/proto/scope_node/v1/scope_node.proto   ScopeNodeDew (US2)
crates/scope-node/src/dew/mod.rs                   new: the port (US2), `pub mod indi;` (US3)
crates/scope-node/src/dew/synthetic.rs             new: the simulated controller (US2)
crates/scope-node/src/dew/service.rs               new: the link service (US2)
crates/scope-node/src/dew/indi.rs                  new: the INDI adapter, reading (US3); changes (US4)
crates/scope-node/src/{config,service,lib}.rs      US2; config.rs again in US3
crates/scope-node/src/imaging/indi/protocol.rs     new_text (US3)
crates/scope-node/src/imaging/indi/mod.rs          the property store opened to the crate (US3)
crates/scope-node/tests/dew_config.rs, dew_service.rs    new, US2; dew_config.rs gains tests in US3
crates/scope-node/tests/indi_dew.rs                new, US3; gains tests in US4
crates/scope-node/README.md, GLOSSARY.md           the README US1 to US4, the glossary US2
docs/guide/scope-node.md, docs/hardware.md, docs/parts-list.md, docs/safety-and-security.md   US4
crates/finder/src/dew.rs                           new: poll, view, watch, GET (US5); edit, PUT (US6)
crates/finder/src/{link,status,api,lib,simulate,main}.rs   US5
crates/simulator/src/node.rs                       attach_dew (US5)
crates/finder/src/mcp/tools.rs                     two tools (US6)
crates/finder/tests/console/{dew,status_dew}.rs, crates/finder/tests/cli/sim_dew.rs   new, US5
crates/finder/tests/console/dew_set.rs, crates/finder/tests/mcp/dew.rs                new, US6
crates/finder/web/src/{useDew.ts,components/DewBlock.tsx,components/DewBlock.test.tsx}   new, US7
crates/finder/web/e2e/tools-dew.spec.ts            new, US7
```

## The driver

What INDI 1.9.9's `indi_pegasus_ppba` does, read in its source (`drivers/auxiliary/pegasus_ppba.cpp`,
`libs/indibase/connectionplugins/connectionserial.cpp`). These are the facts the scripts of US3 and US4 are written
from.

- Its device is `Pegasus PPBA`, and its handshake takes the Micro's reply. Before it is connected it defines
  `CONNECTION`, `DEVICE_PORT` (text, element `PORT`) and `DEVICE_AUTO_SEARCH` (`INDI_ENABLED`, `INDI_DISABLED`), and
  the search is on.
- With the search on, a connection that fails goes on to every other serial port and writes its greeting there.
- Once connected it defines `AUTO_DEW` (switch, `INDI_ENABLED` and `INDI_DISABLED`), `DEW_PWM` (number, `DEW_A` and
  `DEW_B`, percent), `POWER_SENSORS` (number; this plan reads `SENSOR_VOLTAGE`, `SENSOR_DEWA_CURRENT` and
  `SENSOR_DEWB_CURRENT`), `WEATHER_PARAMETERS` (number; `WEATHER_TEMPERATURE`, `WEATHER_HUMIDITY`,
  `WEATHER_DEWPOINT`) and `FIRMWARE_INFO` (text; `UPTIME`, at first `NA`). Before the first poll the numbers are 0 and
  neither `AUTO_DEW` switch is on. It also defines `QUADOUT_*`, `ADJOUT_*`, `POWER_ON_BOOT`, `REBOOT` and `LED`,
  which no code here names.
- It polls in one order: the sensors, the consumption, the metrics. Each sends a property only when its values
  changed. The metrics hold the uptime, so `FIRMWARE_INFO` comes at the end of every poll whose metrics were answered,
  though its text, in hours to three decimals, often repeats. That is the good poll of the spec.
- The metrics are sent even when the sensors' reply was missing or too short, so the uptime alone does not show that the
  sensors were ever read. The first sensors' reply turns one of the two `AUTO_DEW` switches on, and one stays on from
  then on.
- `WEATHER_PARAMETERS` is also sent every 60 s from the values in memory, whatever the controller does. It proves
  nothing.
- When the serial line goes silent the driver stays connected. Each command is tried twice for 3 s, so such a poll
  takes up to 18 s, and the driver reads no vector meanwhile: a change or a disconnection waits that long.
- `DEW_PWM` is answered `Ok` only when both elements were in the vector and both were set, with the values as sent; else
  `Alert` with the old ones, though one channel may have been set. Later sets of it keep that `Alert` until a change
  succeeds. The controller keeps 0 to 255, cut down, so 50 % reads back as 49.80 %.
- `AUTO_DEW` is answered `Ok` with the switch as asked, or `Alert` with the switch as it was; a poll that finds it off
  sends it as `Idle`.
- Taking a new `DEVICE_PORT`, the driver may send `DEVICE_AUTO_SEARCH` as well, with the search off.
- When the driver program stops, `indiserver` deletes the device and starts the program again.

## Interfaces

### The mount's port (US1)

`crates/scope-node/src/mount/skywatcher/serial.rs`:

```rust
/// The mount's serial device, kept from other programs from its first open on.
pub struct Port { device: PathBuf, held: Mutex<Option<OwnedFd>> }
impl Port {
    pub fn new(device: impl Into<PathBuf>) -> Self;
    pub fn open(&self) -> io::Result<Serial>;
}
```

- `Serial::open` (`crates/scope-node/src/mount/skywatcher/serial.rs:15-24`) ends with
  `rustix::termios::ioctl_tiocexcl`, after `set_baud`. `--probe-mount` uses it as it is.
- `Port::open` takes the held descriptor out, calls `ioctl_tiocnxcl` on it and ignores its error, then
  calls `Serial::open`. On success it holds a duplicate (`OwnedFd::try_clone`) of the new one. On failure it holds
  nothing.
- `serve` gives `MountLink::start` a `Port` in place of the closure at
  `crates/scope-node/src/main.rs:177-180`.

### The port and the simulated controller (US2)

`crates/scope-node/src/dew/mod.rs`:

```rust
pub enum Heater { A, B }
pub struct DewReading {
    pub input_v: Option<f64>, pub auto: Option<bool>,
    pub air_c: Option<f64>, pub humidity: Option<f64>, pub dew_point_c: Option<f64>,
    pub percent: [Option<f64>; 2], pub amps: [Option<f64>; 2],
}
pub enum DewChange { Auto, Percent([f64; 2]) }
pub enum DewError { Invalid(String), NotAnswering(String), Failed(String) }
pub type DewFuture<'a> = Pin<Box<dyn Future<Output = Result<(), DewError>> + Send + 'a>>;
pub trait DewController: Send + Sync {
    /// The readings now, or why there are none.
    fn reading(&self) -> Result<DewReading, String>;
    fn change(&self, change: DewChange) -> DewFuture<'_>;
}
```

`synthetic::SyntheticDew` is `Clone` over shared state: `new()`, `unplug(Heater)`, `plug_in(Heater)`,
`set_input_v(f64)`, `set_answering(bool)`, `refuse(Option<String>)`. Its literals are the spec's.

`NodeService::with_dew(self, controller: impl DewController + 'static, names: [String; 2]) -> Self` fills a
`OnceLock` in `Runtime`, as `with_imaging` does (`crates/scope-node/src/service.rs:208-216`), and panics with `a dew
controller is already attached` the second time. `routes()` adds the service behind the token
(`crates/scope-node/src/service.rs:234-253`).

```proto
// The dew heaters (099). Every call requires the session's bearer token.
// A node built before 099 lacks this service and answers UNIMPLEMENTED; a node with no
// dew controller configured answers FAILED_PRECONDITION.
service ScopeNodeDew {
  rpc GetDew(GetDewRequest) returns (DewReply);
  rpc SetDew(SetDewRequest) returns (DewReply);
}
message GetDewRequest {}
message DewReply {
  bool answering = 1;
  string problem = 2;              // why there are no readings; empty when answering
  optional double input_v = 3;
  optional bool auto_dew = 4;
  optional double air_c = 5;
  optional double humidity = 6;    // percent
  optional double dew_point_c = 7;
  repeated DewHeater heaters = 8;  // A, then B; always both, by name
}
message DewHeater {
  string name = 1;
  optional double percent = 2;
  optional double amps = 3;
}
message SetDewRequest {
  oneof change {
    AutoDew auto_dew = 1;
    DewPercents percents = 2;
  }
}
message AutoDew {}
message DewPercents { double a = 1; double b = 2; }
```

`Invalid` answers `INVALID_ARGUMENT`, `NotAnswering` `UNAVAILABLE`, `Failed` `INTERNAL`, each with its words. The range
is checked in the service, before the port.

`Config::dew: Option<DewConfig>` with `adapter: Option<DewAdapter>`, `heater_a` and `heater_b`. In US2 `DewAdapter` has
one value, `simulated`.

### The INDI adapter (US3, US4)

`crates/scope-node/src/dew/indi.rs`: `IndiDew::tcp(address: SocketAddr, device: String, port: String)` and
`IndiDew::new(connect: IndiConnect, address: SocketAddr, device: String, port: String)`, over the camera adapter's
connector type (`crates/scope-node/src/imaging/indi/mod.rs:34-36`).

**What it reuses.** The camera adapter's `protocol::Reader`, and its property store: `State`, `Prop`, `Device` and
`Devices` with `record`, `defined`, `number_value`, `switch_on` and `text_value`
(`crates/scope-node/src/imaging/indi/mod.rs:59-399`). US3 makes those items and `Prop`'s `state` field `pub(crate)`
and changes nothing else in that file. `protocol` gains `new_text(device, property, &[(&str, &str)])` beside
`new_number`.

One task owns the connection and runs one attempt after another:

1. Dial, send `getProperties`, and wait `SETUP_WAIT` 5 s for `CONNECTION`, `DEVICE_PORT` and `DEVICE_AUTO_SEARCH`.
2. When the search is on, turn it off. Then, when the driver is not connected, give it the port, then `CONNECT`. Each
   waits for its answer: 5 s for the first two, `CONNECT_WAIT` 15 s for the last. Any that fails ends the attempt.
3. Keep every value the device defines or sets. A good poll, a `set` of `FIRMWARE_INFO` with a number in `UPTIME`,
   stamps the time. `reading()` answers while the stamp is of this connection and at most `SILENT` 30 s old, and one
   switch of `AUTO_DEW` is on. An element the driver has not defined is left out.
4. No good poll for `SILENT`, counted from the connection or from the last one: send `DISCONNECT`, wait
   `DISCONNECT_WAIT` 20 s for its answer, and end the attempt.
5. After any end, wait `RETRY` 10 s and start at 1 with an empty store.

**An answer** is the first `set` of the awaited property that holds what was asked, whatever its state, or that is
`Alert` and does not. Any other `set` of it is a poll that was on its way, and is only kept. What was asked is the
switch, the text, or both percentages within 0.5.

**Changes (US4)** go to the task over a channel, one at a time, in the order asked. `Auto` is `AUTO_DEW` on. `Percent`
is `AUTO_DEW` off, always, then `DEW_PWM`. Each vector has `ANSWER_WAIT` 10 s. When a `Percent` fails and Auto-Dew was
on as it began, the caller gets its answer at once, and the task sends `AUTO_DEW` on and waits up to `ANSWER_WAIT` for
its answer before it takes the next change. In US3 `change` answers `Failed("this scope node does not set the Powerbox
yet")`: no scenario covers it, no test should, and US4 replaces it.

`[dew]` gains `indi` for `adapter`, and `port`, `address` and `device`. `validate` compares `dew.port` with
`mount.device` as written and, when both resolve, by `std::fs::canonicalize`.

### The console (US5, US6)

`crates/finder/src/link.rs`: `DewClient` with `dew()` and `set_dew(request)`, made in `pair` and sent and cleared beside
`HealthClient` (`crates/finder/src/link.rs:507-533`, `crates/finder/src/link.rs:571-602`), and `LinkManager::dew()`.

`crates/finder/src/dew.rs`:

- `Dew`, shared by every clone of `AppState`, starts one poll where `start_health` is called
  (`crates/finder/src/api.rs:293`, `crates/finder/src/api.rs:316-317`, `crates/finder/src/api.rs:350-351`), every
  `DEW_EVERY` 5 s, each ask bounded by the same 5 s. It holds a weak reference across the await, as
  `crates/finder/src/status.rs:203-222` does.
- `Dew::view(&self, connected: bool) -> DewView`. `none` until a node has said it has a controller, and again when one
  says it has none (`FAILED_PRECONDITION`, `UNIMPLEMENTED`). `no_link` from the moment the link is down until the
  first reading after it is back. `not_answering` with the node's `problem`, or, when the asks have failed for 30 s
  over a connected link, with `the scope node did not answer`. Else `ready`.
- `DewView` serialises as US5-S1 shows, a reading that is missing left out. `percent` is the reading rounded to a whole
  number.
- The watch: for each heater, the time since which every reading had `percent`, as read and not rounded, at 20 or
  more, `amps` under 0.01 and the input at 11.0 V or more. `DRAWS_NOTHING_FOR` is 60 s. A gap of over 30 s between
  readings, or a reading that is not so, starts it again. `crates/finder/src/imaging/cooler.rs:29-70` is the model.
- US6 adds `DewEdit`, `Dew::set(&self, link, edit) -> Result<DewView, Refusal>` and the PUT. One change at a time, each
  bounded by 25 s: the node may need 10 s twice. The reply's readings are kept as a poll's are. The route takes
  `SessionWrite` first (`crates/finder/src/api.rs:627-636`), which is US6-S6's 403.

`Facts` gains `dew: Option<DewFacts>` (`crates/finder/src/status.rs:152-170`), `None` for the state `none`, and
`judge` adds the group just before MCP (`crates/finder/src/status.rs:393`). The rows' keys are `dew_controller`,
`dew_air`, `dew_heater_a` and `dew_heater_b`. A controller that is down for its input has the air's row beside it and
no heater's: they have no power, and what they were set to says nothing. A row's `name` is a fixed text, so the
config's name for a heater goes in the row's `model`, which the panel prints after it
(`crates/finder/web/src/components/StatusPanel.tsx:70-73`).

`finder` depends on `scope-node` in its tests only, and `Cargo.toml` stays as it is, so the simulated controller comes
through `simulator`: `SimNode::attach_dew(&self, heater_a: &str, heater_b: &str) -> SyntheticDew` in
`crates/simulator/src/node.rs` gives the node's service a new one and returns a clone, which tests keep.
`AppState::with_simulated_dew(self) -> Self`, after `with_simulation`, calls it with the names `Finder camera` and
`Secondary mirror` and drops the clone; `Args::sim_dew` requires `simulate`.

MCP: `get_dew_heaters` and `set_dew_heaters`, after `get_status` (`crates/finder/src/mcp/tools.rs:1198-1209`),
modelled on `get_imaging_camera` and `set_imaging_camera` (`crates/finder/src/mcp/tools.rs:1211-1244`).

### The page (US7)

`api.ts`: `DewView`, `getDew`, `putDew`. `useDew()` polls every 2 s with `usePolling` and gives `{view, refresh}`; a
failed read keeps the last view. `DewBlock` stands between `FocusTool` and `TestingSection`
(`crates/finder/web/src/components/ToolsPage.tsx:28-30`). It renders only for a view whose `state` is `ready`,
`not_answering` or `no_link`, and nothing for any other body.

## What was read and what was not run

- A first review on 2026-12-22 found one blocker, seven major and eleven minor points. All are folded: US3 was split
  in two, a failed change puts Auto-Dew back, and the simulated controller reaches the console through `simulator`.
- Read: INDI 1.9.9's driver, serial plugin and default device; the controller's manual v1.2; the code cited here.
- Tried once, outside the repository, on a pseudo-terminal with a ten-line script: a second open fails with `EBUSY`
  while the lock is on; clearing it through a duplicate, opening again and locking again works while the first
  descriptor is held.
- Not run: any story's code, any test, the driver, the controller, or either heater. The sizes below are estimates.
- **The cameras are not disturbed by a second device on their server.** The camera adapter picks a device by its name or
  its camera bit (`crates/scope-node/src/imaging/indi/mod.rs:808-828`), and its waits count only the chosen device's
  elements (`crates/scope-node/src/imaging/indi/mod.rs:751-758`).
- **The status bar has room.** On a phone an item that is up is counted, not drawn
  (`crates/finder/web/src/components/StatusBar.tsx:45`), and two that are not show names no wider than today's.

| Story | Estimate, raw KB |
|---|---|
| US1 | 10 |
| US2 | 40 |
| US3 | 42 |
| US4 | 24 |
| US5 | 46 |
| US6 | 25 |
| US7 | 28 |

## Shapes that existing tests pin

- `crates/scope-node/README.md` ends with `## The health service`
  (`crates/finder/tests/console/status_docs.rs:89-94`): the new section goes before it.
- `crates/finder/README.md` § Status holds 14 lines that start `| ` (owner approval 1), and each line named at
  `crates/finder/tests/console/status_docs.rs:32-50` stays word for word. In § MCP clients `The status has one tool:`
  and its bullet stay together; the two new tools get a paragraph of their own after them.
- The tool counts (owner approvals 2 and 3). The guide's row `| Imaging plan (4) |` stays.
- `crates/finder/tests/layout/main.rs:121-137` pins the list of helper files: add none to `crates/finder/tests/support`.
- `--check-config`'s landed lines (`crates/scope-node/tests/imaging_config.rs:186-207`,
  `crates/scope-node/tests/mount_config.rs:36-49`): the `[dew]` lines are printed after them.

## Plan traps

1. **The lock breaks the mount's return if it is only a lock.** `MountLink` keeps the last board for Stop
   (`crates/scope-node/src/mount/skywatcher/mount_link.rs:24-25`) and opens the device again while it does. The
   second open would fail with `EBUSY` for ever. That is why `Port` holds a duplicate and clears the lock through it.
2. **Lock last.** If `set_baud` fails after the lock, the descriptor closes but the lock stays while the old board
   holds the device, and nothing can clear it. So the lock is `Serial::open`'s last step, and if the duplicate cannot
   be made, the lock is cleared before the error is given.
3. **A held duplicate must not outlive the device.** `Port` lets go as soon as an open fails. `MountLink` still holds
   the last board's stream then, so an adapter that comes back may get another number; the path under
   `/dev/serial/by-id` follows it.
4. **The lock's tests run as an ordinary user.** Root is let through. On a pseudo-terminal the lock stays while either
   end is open, the test's own included, even after the node has gone; a real serial port loses it at the last close.
5. **US1-S3 runs in real time.** The pseudo-terminal is not on tokio's clock. Copy the relay of
   `crates/scope-node/tests/exit_stops_the_mount.rs:43-108`; do not edit that file. The loss takes three failed reads
   of up to 1.5 s each.
6. **A new required `adapter` key would be reported as `imaging.adapter`** (`crates/scope-node/src/config.rs:289-297`).
   `DewConfig::adapter` is an `Option` that `validate` refuses when absent.
7. **Never send `CONNECT` on hope.** The search must have been read or answered as off. A driver already connected
   gets no port and no `CONNECT`.
8. **Zeros before the first poll.** The driver defines 0 V, 0 °C and 0 % on connecting, and its uptime can come before
   its sensors were ever read. Without both rules the console would say the power is gone.
9. **`UPTIME` at `NA` is not a poll,** and nor is a `defTextVector` that holds a number: a driver that was connected
   all along defines its last one. Only a `set` counts.
10. **A poll can overtake an answer.** A `set` of `AUTO_DEW` or `DEW_PWM` with the old values may arrive between the
    write and its answer. Judge the values, not the arrival. After one refused `DEW_PWM` such a `set` is an `Alert`
    too and reads as a refusal: the change then fails and Auto-Dew is put back, which is safe.
11. **`DEW_PWM` with one element is applied and answered `Alert`.** Always send both.
12. **The simulated INDI server's lines hold no spaces inside a value,** and `@ expect` needs every child of the vector
    named. The port in the scripts has none.
13. **`with_dew` after the service has been cloned works,** because the clones share `Runtime`. That is how
    `attach_dew` reaches a node that is already serving. The console's first ask may come before it; the next is
    5 s later.
14. **Every test rig with a link gains a poll.** It is a call a node may answer `UNIMPLEMENTED`. Do not wait for it
    anywhere, and do not log it.
15. **`88` and `88.0` are different JSON values to `serde_json`.** Compare the view's numbers as numbers.
16. **`judge` knows nothing of time.** The watch's outcome is a fact handed to it, as the cooler's is.
17. **The page's fields belong to the observer while typing.** They take the reading when Auto-Dew goes off and when a
    change is answered, not at each read (US7-S3).
18. **The end-to-end server.** `--sim-dew` joins the arguments of port 8099 in
    `crates/finder/web/playwright.config.ts:120`, and `**/tools-dew.spec.ts` joins both lists that name
    `**/tools.spec.ts`. The spec leaves Auto-Dew on when it ends.
19. **README and `main.rs` in US1, US2, US3 and US4.** US1 edits § The mount link and the mount's lines of `serve`;
    the others edit § The dew controller and the lines after the imaging camera's.
20. **The page's tests answer an unknown path with some JSON,** such as `{"version": "test"}` or `{"focus": null}`
    (`crates/finder/web/src/test/observe.ts:118`, `crates/finder/web/src/components/FocusToolPage.test.tsx:12-15`). A
    block that trusts the body crashes them.
21. **Status's groups are listed in two more pages.** `docs/console-tour.md:50-51` and `DESIGN.md:414` name them in
    order: the new group goes between Imaging camera and MCP in both, and in `crates/finder/README.md` § Status.

## Risks

- **The driver may not behave as read.** The bench check comes first, and only US3 and US4 depend on it.
- **The two numbers of FR-016** (20 %, 0.01 A) rest on a data sheet. The bench check settles them.
- **A 12 V loss may look like either of two things.** Both are written, and one will never be seen.
- **The page may be replaced** while this is built (owner decision 1). US7 is last and nothing follows it.
- **A sensors' reply that fails while the metrics still answer** leaves the last values standing as current. The
  driver gives no sign of it but a log line. The bench check looks for that line.
- **The lock is off for an instant** each time the mount's port is opened again after a lost link.
- **Auto-Dew can stay off** when the connection ends between turning it off and setting the percentages. Status then
  says so.

## Outside the factory

The bench check, on the owner's Powerbox, before the flip. It moves nothing, and it needs the owner's word because it
adds a driver to the telescope's computer.

1. The controller's cable appears under `/dev/serial/by-id/`, apart from the mount's.
2. With the search off and that path as the port, `indi_getprop -p 7624 "Pegasus PPBA.*.*"` shows the connection and
   the properties of § The driver, one `AUTO_DEW` switch is on, `UPTIME` keeps coming, and the driver logs no `wrong
   number` of sensor data.
3. Each heater's current at 100 % and at 20 %, and with its plug out.
4. A percentage set after Auto-Dew was turned off stays; Auto-Dew turned on takes over again.
5. With the 12 V taken away and USB left in: what the input reads, or that the uptime stops.
6. The USB cable pulled and put back: a disconnect and a connect bring it back.

After the build: `indi_pegasus_ppba` joins the node's INDI service and `[dew]` its config, both at the owner's word.

## Prerequisites before this spec is flipped to `ready`

- Owner decisions 1 and 2 answered, and approvals 1 to 5 given.
- The bench check done, and FR-016's numbers and § The driver corrected by it.
- Every `path:line` and `shared_writes` entry checked against `main` on the day.

## Refinement Record

Drafted on 2026-12-22 against `main` at e6253013; nothing built or run. Each story that first writes an existing
file names the landed story that last wrote it. Three guides were last written by no story, so they have no entry:
`docs/guide/scope-node.md`, `docs/parts-list.md` and `docs/guide/first-night.md`.

```yaml
version: 1
reviewed_revision: e6253013f71160ddc334d40537ec64cc74f4d9fb
stories:
  US1:
    tests:
      - path: crates/scope-node/tests/mount_port.rs
        status: new
        disposition: add
        assertion: "a second open of the pseudo-terminal fails with EBUSY; the port still reads a byte"
        decision: "spec.md:US1-S1"
      - path: crates/scope-node/tests/mount_port.rs
        status: new
        disposition: add
        assertion: "open() again with the first stream held succeeds, and others still get EBUSY"
        decision: "spec.md:US1-S2"
      - path: crates/scope-node/tests/mount_port.rs
        status: new
        disposition: add
        assertion: "emulator off, link lost, emulator on: connected within 10 s, resets 1, the path EBUSY"
        decision: "spec.md:US1-S3"
      - path: crates/scope-node/tests/mount_port.rs
        status: new
        disposition: add
        assertion: "the link removed: open() is NotFound and the pseudo-terminal opens for the test"
        decision: "spec.md:US1-S4"
      - path: crates/scope-node/tests/mount_port.rs
        status: new
        disposition: add
        assertion: "README: the sentence of Device or resource busy, --probe-mount and root"
        decision: "spec.md:US1-S5"
    preserved_behavior:
      - "Stop over the last board while the link is lost (024 FR-018), and every landed mount test, unedited"
      - "--probe-mount prints its report when no node holds the port"
    checks:
      development:
        - "cargo nextest run -p scope-node mount"
        - "cargo nextest run -p scope-node --test exit_stops_the_mount"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-node/src/mount/skywatcher/serial.rs
      - crates/scope-node/src/main.rs
      - crates/scope-node/README.md
      - crates/scope-node/tests/mount_port.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/src/mount/skywatcher/serial.rs
        other_spec: 039-mount-replies-in-step
        other_story: US1
        disposition: merge_order
        reason: "US1 of 039 last changed it (c99947b4)"
      - path: crates/scope-node/src/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US2
        disposition: merge_order
        reason: "US2 of 071 last changed it (0c55f312)"
      - path: crates/scope-node/src/main.rs
        other_spec: 099-dew-heaters
        other_story: US2
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 19)"
      - path: crates/scope-node/src/main.rs
        other_spec: 099-dew-heaters
        other_story: US3
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 19)"
      - path: crates/scope-node/README.md
        other_spec: 097-camera-settings-after-a-restart
        other_story: US1
        disposition: merge_order
        reason: "US1 of 097 last changed it (36dfaff3)"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US2
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 19)"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US3
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 19)"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US4
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 19)"
    open_questions: []
  US2:
    tests:
      - path: crates/scope-node/tests/dew_config.rs
        status: new
        disposition: add
        assertion: "--check-config prints the four lines; default names Heater A and Heater B; the no-controller line"
        decision: "spec.md:US2-S1"
      - path: crates/scope-node/tests/dew_config.rs
        status: new
        disposition: add
        assertion: "dew.adapter is required; heater_c; dew.heater_a must not be empty; never the token"
        decision: "spec.md:US2-S2"
      - path: crates/scope-node/tests/dew_service.rs
        status: new
        disposition: add
        assertion: "GetDew: 12.6 V, Auto-Dew, 4.0, 88, 2.2, Finder camera 40 % 0.08 A, Secondary mirror 40 % 0.28 A"
        decision: "spec.md:US2-S3"
      - path: crates/scope-node/tests/dew_service.rs
        status: new
        disposition: add
        assertion: "SetDew 50 and 100: Auto-Dew off, 0.10 A and 0.70 A, and GetDew the same"
        decision: "spec.md:US2-S4"
      - path: crates/scope-node/tests/dew_service.rs
        status: new
        disposition: add
        assertion: "SetDew Auto-Dew from 50 and 100: on, 40 % both"
        decision: "spec.md:US2-S5"
      - path: crates/scope-node/tests/dew_service.rs
        status: new
        disposition: add
        assertion: "nothing set, 101, -1, not a number: INVALID_ARGUMENT, and GetDew still 50 and 100, off"
        decision: "spec.md:US2-S6"
      - path: crates/scope-node/tests/dew_service.rs
        status: new
        disposition: add
        assertion: "not answering: the words, both names, no reading; SetDew UNAVAILABLE with the words"
        decision: "spec.md:US2-S7"
      - path: crates/scope-node/tests/dew_service.rs
        status: new
        disposition: add
        assertion: "no controller: FAILED_PRECONDITION with its words; a wrong token: UNAUTHENTICATED"
        decision: "spec.md:US2-S8"
      - path: crates/scope-node/tests/dew_config.rs
        status: new
        disposition: add
        assertion: "README section before The health service; three glossary terms under Equipment"
        decision: "spec.md:US2-S9"
    preserved_behavior:
      - "every landed service and message of the scope link, by name and number"
      - "a config without [dew] parses and prints as before, one comment line added"
    checks:
      development:
        - "cargo nextest run -p scope-node dew"
        - "cargo nextest run -p scope-node --test imaging_config --test mount_config --test cli"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-link/proto/scope_node/v1/scope_node.proto
      - crates/scope-node/src/dew/mod.rs
      - crates/scope-node/src/dew/synthetic.rs
      - crates/scope-node/src/dew/service.rs
      - crates/scope-node/src/lib.rs
      - crates/scope-node/src/config.rs
      - crates/scope-node/src/service.rs
      - crates/scope-node/src/main.rs
      - crates/scope-node/README.md
      - GLOSSARY.md
      - crates/scope-node/tests/dew_config.rs
      - crates/scope-node/tests/dew_service.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-link/proto/scope_node/v1/scope_node.proto
        other_spec: 071-console-reports-every-component
        other_story: US1
        disposition: merge_order
        reason: "US1 of 071 last changed it (27fba91f)"
      - path: crates/scope-node/src/dew/mod.rs
        other_spec: 099-dew-heaters
        other_story: US3
        disposition: merge_order
        reason: "US3 edits it once US2 has merged"
      - path: crates/scope-node/src/lib.rs
        other_spec: 071-console-reports-every-component
        other_story: US1
        disposition: merge_order
        reason: "US1 of 071 last changed it (27fba91f)"
      - path: crates/scope-node/src/config.rs
        other_spec: 099-dew-heaters
        other_story: US3
        disposition: merge_order
        reason: "US3 edits it once US2 has merged"
      - path: crates/scope-node/src/config.rs
        other_spec: 045-node-runs-finder-over-indi
        other_story: US2
        disposition: merge_order
        reason: "US2 of 045 last changed it (ea3d6a9b)"
      - path: crates/scope-node/src/service.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US1
        disposition: merge_order
        reason: "US1 of 076 last changed it (1aa68edd)"
      - path: crates/scope-node/src/main.rs
        other_spec: 099-dew-heaters
        other_story: US3
        disposition: merge_order
        reason: "US3 edits it once US2 has merged"
      - path: crates/scope-node/src/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US2
        disposition: merge_order
        reason: "US2 of 071 last changed it (0c55f312)"
      - path: crates/scope-node/src/main.rs
        other_spec: 099-dew-heaters
        other_story: US1
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 19)"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US3
        disposition: merge_order
        reason: "US3 edits it once US2 has merged"
      - path: crates/scope-node/README.md
        other_spec: 097-camera-settings-after-a-restart
        other_story: US1
        disposition: merge_order
        reason: "US1 of 097 last changed it (36dfaff3)"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US1
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 19)"
      - path: GLOSSARY.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US3
        disposition: merge_order
        reason: "US3 of 096 last changed it (e6253013)"
      - path: crates/scope-node/tests/dew_config.rs
        other_spec: 099-dew-heaters
        other_story: US3
        disposition: merge_order
        reason: "US3 edits it once US2 has merged"
    open_questions: []
  US3:
    tests:
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "after getProperties: search off, DEVICE_PORT, CONNECT, each after its answer; nothing more in 60 s of good polls"
        decision: "spec.md:US3-S1"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "the search refused or unanswered, or the port refused: no CONNECTION, closed, again 10 s later, each its words"
        decision: "spec.md:US3-S2"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "no reading and the waiting words before the sensors were read, even after a good poll; then nine values"
        decision: "spec.md:US3-S3"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "already connected: getProperties alone in 60 s; reads off, 60 and 30; with the search on, that switch alone"
        decision: "spec.md:US3-S4"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "120 s of uptime alone: the same readings throughout"
        decision: "spec.md:US3-S5"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "T+29 answers, T+31 does not, a weather set between; DISCONNECT, closed on its answer or after 20 s, again 10 s later"
        decision: "spec.md:US3-S6"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "unreachable, no device, closed, disconnected, not connected: each its words, each again 10 s later"
        decision: "spec.md:US3-S7"
      - path: crates/scope-node/tests/dew_config.rs
        status: new
        disposition: add
        assertion: "port required, empty, the mount's device as written or by a link; three keys refused for simulated; the printed table with its defaults"
        decision: "spec.md:US3-S8"
    preserved_behavior:
      - "the camera adapter and every landed indi test, unedited; in its file only visibility changes"
      - "the simulated controller's config"
    checks:
      development:
        - "cargo nextest run -p scope-node --test indi_dew --test dew_config"
        - "cargo nextest run -p scope-node indi"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-node/src/dew/indi.rs
      - crates/scope-node/src/dew/mod.rs
      - crates/scope-node/src/config.rs
      - crates/scope-node/src/main.rs
      - crates/scope-node/src/imaging/indi/mod.rs
      - crates/scope-node/src/imaging/indi/protocol.rs
      - crates/scope-node/README.md
      - crates/scope-node/tests/indi_dew.rs
      - crates/scope-node/tests/dew_config.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/src/dew/indi.rs
        other_spec: 099-dew-heaters
        other_story: US4
        disposition: merge_order
        reason: "US4 edits it once US3 has merged"
      - path: crates/scope-node/src/main.rs
        other_spec: 099-dew-heaters
        other_story: US1
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 19)"
      - path: crates/scope-node/src/imaging/indi/mod.rs
        other_spec: 097-camera-settings-after-a-restart
        other_story: US1
        disposition: merge_order
        reason: "US1 of 097 last changed it (36dfaff3)"
      - path: crates/scope-node/src/imaging/indi/protocol.rs
        other_spec: 030-imaging-camera-link
        other_story: US4
        disposition: merge_order
        reason: "US4 of 030 last changed it (2ed589c5)"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US4
        disposition: merge_order
        reason: "US4 edits it once US3 has merged"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US1
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 19)"
      - path: crates/scope-node/tests/indi_dew.rs
        other_spec: 099-dew-heaters
        other_story: US4
        disposition: merge_order
        reason: "US4 edits it once US3 has merged"
    open_questions: []
  US4:
    tests:
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "AUTO_DEW off, then one DEW_PWM with 50 and 60, from Auto-Dew on and off; a poll of 49.80 stands"
        decision: "spec.md:US4-S1"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "Auto-Dew: AUTO_DEW INDI_ENABLED and nothing else; an Alert fails with its words"
        decision: "spec.md:US4-S2"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "three failures with their words, no DEW_PWM after the first; each followed by one AUTO_DEW on and nothing else"
        decision: "spec.md:US4-S3"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "a refused DEW_PWM with Auto-Dew off: the words, nothing more sent, off, 60 and 30"
        decision: "spec.md:US4-S4"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "not answering: nothing sent, the words; closed in flight: its words, and no change sent after the new connection"
        decision: "spec.md:US4-S5"
      - path: crates/scope-node/tests/indi_dew.rs
        status: new
        disposition: add
        assertion: "the four documents hold what US4-S6 names"
        decision: "spec.md:US4-S6"
    preserved_behavior:
      - "US3's scenarios, unedited"
      - "the unit and the rule of the setup guide for a rig without a dew controller"
    checks:
      development:
        - "cargo nextest run -p scope-node --test indi_dew"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-node/src/dew/indi.rs
      - crates/scope-node/README.md
      - docs/guide/scope-node.md
      - docs/hardware.md
      - docs/parts-list.md
      - docs/safety-and-security.md
      - crates/scope-node/tests/indi_dew.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US1
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 19)"
      - path: docs/hardware.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US2
        disposition: merge_order
        reason: "US2 of 096 last changed it (51dcafb0)"
      - path: docs/safety-and-security.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US6
        disposition: merge_order
        reason: "US6 of 096 last changed it (e319d339)"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/console/dew.rs
        status: new
        disposition: add
        assertion: "GET /api/dew within 10 s: ready with the ten values, names and drawing_nothing false"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/console/status_dew.rs
        status: new
        disposition: add
        assertion: "the group right before MCP: four rows up with their words and models; Auto-Dew off in words"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/console/status_dew.rs
        status: new
        disposition: add
        assertion: "B unplugged: up at 0.00 A from 10 to 50 s, look from 70 s with its words; up again within 10 s"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/status_dew.rs
        status: new
        disposition: add
        assertion: "0 % and 19.6 % unplugged: up for 5 minutes; 20.0 %: look within 70 s"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/console/status_dew.rs
        status: new
        disposition: add
        assertion: "3.2 V: two rows, down with its words and Air up, to 5 minutes; 11.0 V: four rows up within 10 s"
        decision: "spec.md:US5-S5"
      - path: crates/finder/tests/console/status_dew.rs
        status: new
        disposition: add
        assertion: "not answering: one row down with its words; the view's problem"
        decision: "spec.md:US5-S6"
      - path: crates/finder/tests/console/status_dew.rs
        status: new
        disposition: add
        assertion: "link down: one row, No scope node, and no_link; the four rows back within 10 s"
        decision: "spec.md:US5-S7"
      - path: crates/finder/tests/console/dew.rs
        status: new
        disposition: add
        assertion: "no controller and no node: none, and no group"
        decision: "spec.md:US5-S8"
      - path: crates/finder/tests/cli/sim_dew.rs
        status: new
        disposition: add
        assertion: "--simulate --sim-dew: ready within 10 s with both names; --simulate: none; --sim-dew alone names --simulate"
        decision: "spec.md:US5-S9"
      - path: crates/finder/tests/console/dew.rs
        status: new
        disposition: add
        assertion: "README: the two status lines and the API row"
        decision: "spec.md:US5-S10"
      - path: crates/finder/tests/console/status_docs.rs
        status: existing
        disposition: replace
        assertion: "the status table has 16 lines; every named line stays"
        decision: "spec.md:US5-S10"
    preserved_behavior:
      - "the status of a rig with no dew controller, group by group, and every landed status test but the count"
      - "the bar's rules on the page"
    checks:
      development:
        - "cargo nextest run -p finder --test console dew status"
        - "cargo nextest run -p finder --test cli sim_dew"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/dew.rs
      - crates/finder/src/link.rs
      - crates/finder/src/status.rs
      - crates/finder/src/api.rs
      - crates/finder/src/lib.rs
      - crates/finder/src/simulate.rs
      - crates/finder/src/main.rs
      - crates/simulator/src/node.rs
      - crates/finder/README.md
      - docs/guide/console.md
      - docs/console-tour.md
      - DESIGN.md
      - crates/finder/tests/console/dew.rs
      - crates/finder/tests/console/status_dew.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status_docs.rs
      - crates/finder/tests/cli/sim_dew.rs
      - crates/finder/tests/cli/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/dew.rs
        other_spec: 099-dew-heaters
        other_story: US6
        disposition: merge_order
        reason: "US6 edits it once US5 has merged"
      - path: crates/finder/src/link.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US2
        disposition: merge_order
        reason: "US2 of 062 last changed it (f8427fd2)"
      - path: crates/finder/src/status.rs
        other_spec: 096-a-push-and-four-night-faults
        other_story: US4
        disposition: merge_order
        reason: "US4 of 096 last changed it (f5ecc19b)"
      - path: crates/finder/src/api.rs
        other_spec: 094-a-sky-position-is-a-target
        other_story: US1
        disposition: merge_order
        reason: "US1 of 094 last changed it (bb2ac423)"
      - path: crates/finder/src/lib.rs
        other_spec: 099-dew-heaters
        other_story: US6
        disposition: merge_order
        reason: "US6 edits it once US5 has merged"
      - path: crates/finder/src/lib.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US3
        disposition: merge_order
        reason: "US3 of 076 last changed it (9a2b6850)"
      - path: crates/finder/src/simulate.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "US15 of 062 last changed it (11e7c64f)"
      - path: crates/finder/src/main.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "US11 of 077 last changed it (7e1013f8)"
      - path: crates/simulator/src/node.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "US15 of 062 last changed it (11e7c64f)"
      - path: crates/finder/README.md
        other_spec: 099-dew-heaters
        other_story: US6
        disposition: merge_order
        reason: "US6 edits it once US5 has merged"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US3
        disposition: merge_order
        reason: "US3 of 096 last changed it (e6253013)"
      - path: docs/guide/console.md
        other_spec: 099-dew-heaters
        other_story: US6
        disposition: merge_order
        reason: "US6 edits it once US5 has merged"
      - path: docs/guide/console.md
        other_spec: 094-a-sky-position-is-a-target
        other_story: US2
        disposition: merge_order
        reason: "US2 of 094 last changed it (d149fd0c)"
      - path: docs/console-tour.md
        other_spec: 099-dew-heaters
        other_story: US7
        disposition: merge_order
        reason: "US7 edits it once US5 has merged"
      - path: docs/console-tour.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US3
        disposition: merge_order
        reason: "US3 of 096 last changed it (e6253013)"
      - path: DESIGN.md
        other_spec: 099-dew-heaters
        other_story: US7
        disposition: merge_order
        reason: "US7 edits it once US5 has merged"
      - path: DESIGN.md
        other_spec: 098-a-mosaic-panel-for-stars-only
        other_story: US1
        disposition: merge_order
        reason: "US1 of 098 last changed it (c8b73d0f)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 099-dew-heaters
        other_story: US6
        disposition: merge_order
        reason: "US6 edits it once US5 has merged"
      - path: crates/finder/tests/console/main.rs
        other_spec: 096-a-push-and-four-night-faults
        other_story: US6
        disposition: merge_order
        reason: "US6 of 096 last changed it (e319d339)"
      - path: crates/finder/tests/console/status_docs.rs
        other_spec: 096-a-push-and-four-night-faults
        other_story: US4
        disposition: merge_order
        reason: "US4 of 096 last changed it (f5ecc19b)"
      - path: crates/finder/tests/cli/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "US15 of 062 last changed it (11e7c64f)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/tests/console/dew_set.rs
        status: new
        disposition: add
        assertion: "percent 50 and 100: 200 with the view after it; the controller holds them; the next read the same"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/console/dew_set.rs
        status: new
        disposition: add
        assertion: "auto true from 50 and 100: on, 40 % both"
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/console/dew_set.rs
        status: new
        disposition: add
        assertion: "nine bodies: 400 with an error, and the controller still at 50 and 100, off"
        decision: "spec.md:US6-S3"
      - path: crates/finder/tests/console/dew_set.rs
        status: new
        disposition: add
        assertion: "no controller, not answering, link down: 409 with each one's words"
        decision: "spec.md:US6-S4"
      - path: crates/finder/tests/console/dew_set.rs
        status: new
        disposition: add
        assertion: "a refused change: 502 with its words; the next read Auto-Dew on, 40 % both"
        decision: "spec.md:US6-S5"
      - path: crates/finder/tests/console/dew_set.rs
        status: new
        disposition: add
        assertion: "another site's Origin: 403, Auto-Dew still on"
        decision: "spec.md:US6-S6"
      - path: crates/finder/tests/mcp/dew.rs
        status: new
        disposition: add
        assertion: "get_dew_heaters equals the route; set_dew_heaters twice as the route; auto false an error with its words"
        decision: "spec.md:US6-S7"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: existing
        disposition: replace
        assertion: "56 tools listed and on the four pages; seven groups; the Imaging plan row stays"
        decision: "spec.md:US6-S8"
      - path: crates/finder/tests/motion/imaging_plan_kept.rs
        status: existing
        disposition: replace
        assertion: "docs/architecture.md says 56 tools"
        decision: "spec.md:US6-S8"
      - path: crates/finder/tests/mcp/dew.rs
        status: new
        disposition: add
        assertion: "the guide's row Dew heaters (2) names both tools"
        decision: "spec.md:US6-S8"
    preserved_behavior:
      - "every landed tool, by name and answer"
      - "GET /api/dew as US5 has it"
    checks:
      development:
        - "cargo nextest run -p finder --test console dew"
        - "cargo nextest run -p finder --test mcp dew imaging_plan"
        - "cargo nextest run -p finder --test motion imaging_plan_kept"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/dew.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/src/lib.rs
      - crates/finder/README.md
      - README.md
      - docs/architecture.md
      - docs/guide/quick-start.md
      - docs/guide/console.md
      - crates/finder/tests/console/dew_set.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/mcp/dew.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/tests/mcp/imaging_plan.rs
      - crates/finder/tests/motion/imaging_plan_kept.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 098-a-mosaic-panel-for-stars-only
        other_story: US1
        disposition: merge_order
        reason: "US1 of 098 last changed it (c8b73d0f)"
      - path: README.md
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US5
        disposition: merge_order
        reason: "US5 of 092 last changed it (c4883e9b)"
      - path: docs/architecture.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US6
        disposition: merge_order
        reason: "US6 of 096 last changed it (e319d339)"
      - path: docs/guide/quick-start.md
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US5
        disposition: merge_order
        reason: "US5 of 092 last changed it (c4883e9b)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 098-a-mosaic-panel-for-stars-only
        other_story: US1
        disposition: merge_order
        reason: "US1 of 098 last changed it (c8b73d0f)"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US5
        disposition: merge_order
        reason: "US5 of 092 last changed it (c4883e9b)"
      - path: crates/finder/tests/motion/imaging_plan_kept.rs
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US3
        disposition: merge_order
        reason: "US3 of 092 last changed it (c269bcf4)"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/web/src/components/DewBlock.test.tsx
        status: new
        disposition: add
        assertion: "the region's air line, the switch on, two readings, no field; before Testing"
        decision: "spec.md:US7-S1"
      - path: crates/finder/web/src/components/DewBlock.test.tsx
        status: new
        disposition: add
        assertion: "the switch off: one PUT of 40 and 40; then two named fields at 40 and Set heaters"
        decision: "spec.md:US7-S2"
      - path: crates/finder/web/src/components/DewBlock.test.tsx
        status: new
        disposition: add
        assertion: "20 and 80: one PUT; three bad fields send nothing and say so; a read leaves the typing alone"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/src/components/DewBlock.test.tsx
        status: new
        disposition: add
        assertion: "the switch on: one PUT of auto true"
        decision: "spec.md:US7-S4"
      - path: crates/finder/web/src/components/DewBlock.test.tsx
        status: new
        disposition: add
        assertion: "drawing nothing; not_answering and no_link with no control; a 502 as an alert with the switch as read"
        decision: "spec.md:US7-S5"
      - path: crates/finder/web/src/components/DewBlock.test.tsx
        status: new
        disposition: add
        assertion: "none, no read yet, or a body of no known state: no region"
        decision: "spec.md:US7-S6"
      - path: crates/finder/web/e2e/tools-dew.spec.ts
        status: new
        disposition: add
        assertion: "390 by 844: off, 20 and 80, on, with the four currents; fits; 44 px; no green or blue at night"
        decision: "spec.md:US7-S7"
      - path: crates/finder/web/src/components/DewBlock.test.tsx
        status: new
        disposition: add
        assertion: "DESIGN.md, the tour and the first night name the block"
        decision: "spec.md:US7-S8"
    preserved_behavior:
      - "the Tools page without a controller, block by block"
      - "every landed end-to-end spec on the simulated server"
    checks:
      development:
        - "npm --prefix crates/finder/web test -- DewBlock ToolsPage"
        - "npm --prefix crates/finder/web run e2e -- tools-dew.spec.ts tools.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/useDew.ts
      - crates/finder/web/src/components/DewBlock.tsx
      - crates/finder/web/src/components/DewBlock.test.tsx
      - crates/finder/web/src/components/ToolsPage.tsx
      - crates/finder/web/playwright.config.ts
      - crates/finder/web/e2e/tools-dew.spec.ts
      - DESIGN.md
      - docs/console-tour.md
      - docs/guide/first-night.md
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 096-a-push-and-four-night-faults
        other_story: US6
        disposition: merge_order
        reason: "US6 of 096 last changed it (e319d339)"
      - path: crates/finder/web/src/components/ToolsPage.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US1
        disposition: merge_order
        reason: "US1 of 069 last changed it (aad3c854)"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 094-a-sky-position-is-a-target
        other_story: US3
        disposition: merge_order
        reason: "US3 of 094 last changed it (5535aaaf)"
    open_questions: []
```
