# Implementation Plan: Dew Heaters

**Branch**: `099-dew-heaters` | **Date**: 2026-12-22, written anew 2026-12-25 | **Spec**: `spec.md`

## Summary

Eleven stories in three strands. The node takes the mount's serial port for itself (US1). The node lists the accessories it knows by
their USB names and runs one when told to (US2), through INDI's own driver as its child (US3), and sets its heat (US4). The console
finds what the node lists and has it used at the right moment (US5), judges it (US6), remembers it (US7), and sets the heat over the
API and MCP (US8). The page shows it and speaks up (US9), asks what each socket warms (US10), and sets the heat (US11). The control
loop is the box's own; nothing here decides a percentage.

What every later accessory needs is built once, in `accessories/` on the node and on the console. What only dew heaters need stands
beside it in files of their own.

## Technical Context

- **Language**: Rust in `crates/scope-link`, `crates/scope-node`, `crates/simulator` and `crates/finder`; TypeScript in
  `crates/finder/web`.
- **Gates** (`ergane.yaml` at 4eb97a12): `lint` = `cargo fmt --all --check`, `cargo clippy --workspace --all-targets --all-features
  --locked -- -D warnings` and the `cargo doc` runs; `test` = the page's build, `cargo nextest run --workspace --all-targets
  --all-features --locked`, the doc tests, then the page's checks.
- **Constraints**: no crate and no npm package added; `Cargo.toml` and `Cargo.lock` unchanged. The node has what this needs: tokio's
  `process` and `io-util`, rustix's `termios`, and its `pty` in the tests (`crates/scope-node/Cargo.toml:13`,
  `crates/scope-node/Cargo.toml:20`, `crates/scope-node/Cargo.toml:38`). `crates/scope-link/proto` gains two services and changes
  nothing.

## Constitution Check

*GATE: checked at the start of each story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | No golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Three existing tests change a count by owner approval and keep every other check, and a bench check that no gate runs lets one more request pass (approval 6). |
| III. Tests first, independent expectations | The oracles are the literals of the simulated box, which are the bench's, hand-written INDI scripts that fail on any element out of place, the page's words as spec.md lists them, and times added up from the waits named below. |
| IV. Read the critical paths twice | None on the list is touched. US1 changes how the mount's port is opened, so it is a story of its own with a test that loses the mount and gets it back. No `unsafe`: `ioctl_tiocexcl` is rustix's safe call, and `crates/scope-node/src/lib.rs:2` forbids any. |
| V. Proven open source first | See below. |

**What was looked for (V).** The control loop: the box's own Auto-Dew, taken. The serial protocol: INDI's `indi_pegasus_ppba`
(`indi-bin`, LGPL-2.1-or-later), taken; it names the Micro, it is on the node's computer already, and the bench ran it. How it is
run: INDI's drivers speak INDI's XML over their own standard input and output, which is how `indiserver` runs them, so the node can
run one without a server, a port or a config. Turned down: our own driver over the published serial commands (code only the
telescope could test, against ADR-0002's reasons); the driver behind `indiserver` (a service file to edit for each accessory, a
server that takes every driver down with it when it is restarted, and a port open to the network); INDIGO's driver (a second server
beside INDI); the maker's program (Windows only).

ADR-0002 is about cameras. Its reasons for INDI hold here, and nothing in it is changed. US4 records the decision for accessories as
an ADR of its own.

## Project Structure

```text
crates/scope-node/src/mount/skywatcher/serial.rs     Port, the lock (US1)
crates/scope-node/src/main.rs                        US1 the mount's opener; US2 the node's accessories
crates/scope-node/examples/emulated_mount.rs         clears the lock a killed node left (US1)
crates/scope-node/tests/mount_port.rs                new, US1
crates/scope-link/proto/scope_node/v1/scope_node.proto    ScopeNodeAccessories, ScopeNodeDew (US2)
crates/scope-node/src/accessories/mod.rs             new: the models, the list, use and let go (US2); the Powerbox's line (US3)
crates/scope-node/src/accessories/dew.rs             new: what dew heaters are to the node (US2)
crates/scope-node/src/accessories/synthetic.rs       new: the simulated box (US2)
crates/scope-node/src/accessories/service.rs         new: both link services (US2)
crates/scope-node/src/accessories/program.rs         new: an INDI driver as a child over its own streams (US3)
crates/scope-node/src/accessories/powerbox.rs        new: the INDI adapter, reading (US3); settings (US4)
crates/scope-node/src/{service,lib}.rs               US2
crates/scope-node/src/imaging/indi/protocol.rs       new_text (US3)
crates/scope-node/src/imaging/indi/mod.rs            the property store opened to the crate (US3)
crates/scope-node/tests/accessories.rs               new, US2
crates/scope-node/tests/powerbox.rs                  new, US3; gains tests in US4
crates/scope-node/tests/powerbox_program.rs          new, US3
docs/adr/0004-accessory-drivers-run-as-the-nodes-children.md, docs/guide/scope-node.md, docs/hardware.md, docs/parts-list.md, docs/safety-and-security.md, docs/README.md    US4
crates/simulator/src/node.rs                         the simulated box on the simulated node, and others in its place (US5)
crates/finder/src/accessories/mod.rs                 new: the poll, when to use, the view (US5)
crates/finder/src/accessories/problem.rs             new: dew likely, the one problem, and every word of it on Status (US6); names in them (US7)
crates/finder/src/accessories/kept.rs                new: accessories.json (US7)
crates/finder/src/accessories/heat.rs                new: a setting, and what is said when it fails (US8)
crates/finder/src/accessories/routes.rs              new: GET (US5); names, seen, tonight, use, forget (US7); dew (US8)
crates/finder/src/{link,api,lib,main,simulate}.rs    US5; api.rs, lib.rs and main.rs again in US7, lib.rs in US8
crates/finder/src/status.rs                          the group (US6)
crates/finder/src/mcp/tools.rs                       three tools (US8)
PRODUCT.md, README.md, docs/architecture.md, docs/guide/{quick-start,console}.md    US8
crates/finder/tests/...                              new modules in the existing binaries, named in the record
crates/finder/web/src/dew.ts                         new: every word about them (US9 to US11)
crates/finder/web/src/sheets/Dew.tsx                 new: the panel (US9 to US11)
crates/finder/web/regression/look.spec.ts            the panel's one request (US9)
crates/finder/web/src/...                            US9: api, actions, console, gear, guide, trouble, ui, Over, Part, Start, scope.css
```

## The driver

What INDI 1.9.9's `indi_pegasus_ppba` does, read in its source (`drivers/auxiliary/pegasus_ppba.cpp`,
`libs/indibase/connectionplugins/connectionserial.cpp`) and, but for the lines marked "read" or "pretend box", seen with the real
box. These are the facts the scripts of US3 and US4 are written from.

- Its device is `Pegasus PPBA`, and its handshake takes the Micro's reply. Before it is connected it defines `CONNECTION`,
  `DEVICE_PORT` (text, element `PORT`) and `DEVICE_AUTO_SEARCH` (`INDI_ENABLED`, `INDI_DISABLED`), and the search is on.
- With the search on, a connection that fails goes on to every other serial port and writes its greeting there. In a trial with a
  pretend mount on the second port it wrote there four times in eleven seconds; with the search off, never.
- Once connected it defines `AUTO_DEW` (switch, `INDI_ENABLED` and `INDI_DISABLED`), `DEW_PWM` (number, `DEW_A` and `DEW_B`,
  percent), `POWER_SENSORS` (number; this plan reads `SENSOR_DEWA_CURRENT` and `SENSOR_DEWB_CURRENT`), `WEATHER_PARAMETERS` (number;
  `WEATHER_TEMPERATURE`, `WEATHER_HUMIDITY`, `WEATHER_DEWPOINT`) and `FIRMWARE_INFO` (text; `UPTIME`, at first `NA`). Before the
  first poll the numbers are 0 and neither `AUTO_DEW` switch is on. It also defines `QUADOUT_*`, `ADJOUT_*`, `POWER_ON_BOOT`,
  `REBOOT` and `LED`, which no code here names, and `POWER_WARM` (light, `POWER_WARN_ON`; the driver's own spelling), the box's sign
  of a short or an overload on any of its outputs. Nothing here reads that, because it does not say which output.
- It polls about once a second in one order: the sensors, the consumption, the metrics. Each sends a property only when what the box
  says of it has changed since the last poll. The metrics hold the uptime, so `FIRMWARE_INFO` comes at the end of every poll whose
  metrics were answered. That is the good poll of the spec.
- Read: the metrics are sent even when the sensors' reply was missing or too short, so the uptime alone does not show that the
  sensors were ever read. The first sensors' reply turns one of the two `AUTO_DEW` switches on, and one stays on from then on.
- Read: `WEATHER_PARAMETERS` is also sent every 60 s from the values in memory, whatever the box does. It proves nothing.
- With the air sensor's plug out the temperature and the dew point are `nan` and the humidity is 0. They are right again about a
  second after it is put back.
- When the box goes silent the driver stays connected and keeps its last values; only the uptime stops. Pretend box: one that speaks
  again on the same cable is read again without help. Read: each command is tried twice for 3 s, so such a poll takes up to 18 s,
  and the driver reads no vector meanwhile.
- After the USB cable was out, or the 12 V, the driver does not find the box by itself. It has to be started anew, or disconnected
  and connected.
- `DEW_PWM` is answered `Ok` with the values as sent, or `Alert` with the old ones. Neither is what the box reports. Pretend box:
  the polls after an `Alert` carry `Alert` too, with the box's own values, until a setting is answered `Ok`, so the state of a poll
  says nothing. With the real box: the `Alert` is not to be believed: it came at 20 % and at 50 % though the box had taken both, and
  not at 100, 80, 60, 40 and 30 %. The cause is not known. With one element alone it sets that one and answers `Alert` (read).
- The box keeps 0 to 255, cut down, so 50 % reads back as 49.80 %. A new level is answered in about 0.2 s. It stood at the first
  look, 4 s later; sooner was not looked at.
- `AUTO_DEW` is answered `Ok` with the switch as asked, or `Alert` with the switch as it was; a poll that finds it off sends it as
  `Idle`. Turned on again, Auto-Dew takes up to ten seconds to change the levels.
- Taking a new `DEVICE_PORT`, the driver may send `DEVICE_AUTO_SEARCH` as well, with the search off (read).
- Pretend box: with a `HOME` that does not exist it connects, reads and sets as with one. It says that it could not save its
  configuration, and makes nothing.
- Pretend box: when its input closes it ends.
- Read: it opens its port exclusively. A port that another program holds it tries three times, a second apart, and then answers
  `CONNECT` with `Alert`.
- Pretend box: it answers every request once, in the order asked, also when that takes it longer than the asker waits. After 14 s of
  silence it answered `AUTO_DEW` off and on, one right after the other, and its polls brought no `AUTO_DEW` after that, because to
  the box nothing had changed.
- The box's lamp (manual § 4.10): steady red is running; flashing twice a second is overvoltage, with the outputs shut down; dark is
  no power, no firmware, or switched off by software.

## What the bench showed

On 2026-12-25, with the owner's Powerbox (firmware as bought), a Kendrick 2029-L ring on A and an AstroZap AZ-701 strap on B, on one
of the own USB ports of the Raspberry Pi 5 that rides on the telescope, without a hub, indoors. The driver ran as a child of a
script, with no server.

- It connects in one to two seconds with the search off, under one name in `/dev/serial/by-id` that begins with
  `usb-Pegasus_Astro_PPBMicro` and stayed the same after its cable had been out.
- Both heaters got warm. At full heat the ring draws 0.7 A and the strap 0.2 A, at 13.1 V. The box measures in steps of 0.1 A: the
  ring reads 0.7, 0.5, 0.4, 0.3, 0.3, 0.2 and 0.1 A at 100, 80, 60, 50, 40, 30 and 20 %, the strap 0.2, 0.2, 0.1, 0.1, 0.1, 0.0 and
  0.0 A. A strap whose plug is out reads 0.0 A at 100 %.
- Without 12 V the box is not on the USB at all. No reading of a low voltage is ever seen.
- With the 12 V back, Auto-Dew was on, as it had been before. A box that was by hand was not tried. The maker says that it takes up
  its settings again at each start, so it may come back by hand; and a user in its forum wrote that a level set by hand is lost, so
  perhaps at 0 %.
- **Once, connecting it cost the computer half of its USB.** The driver opened the port, the box's chip did not answer a request,
  and the kernel, cancelling it, lost the controller (`xHCI host not responding to stop endpoint command`, `HC died`). Both ports on
  that controller stayed dead until the computer was restarted. The same picture is described for the Raspberry Pi 5 in
  raspberrypi/linux issue 6079, which is open. That was once in 66 connections on one day. The last 56 of them were made in two
  hours, every two minutes or so, reading only, and none failed. Only the Wi-Fi adapter was plugged in besides the box, on the other
  of the computer's two USB controllers. Pulling the 12 V, the USB cable and the air sensor, once each, did not do it. What makes
  the chip fall silent is not known.

### Not known

- What the box does with levels set by hand when its power fails and returns, and whether they stay when the driver ends: every run
  on the bench ended on automatic.
- What the levels do when automatic is switched off while it heats: on the bench it held 0 %.
- Whether the real box, once silent with its cable in, is read again without help.
- That automatic really heats when dew is near: the room was dry, and both sockets stayed at 0 %.
- What automatic does with the air sensor out.
- How it all does in the cold.
- Whether a connection held all night, polled each second beside both cameras and the mount, leaves the USB alone. The longest on
  the bench was four and a half minutes.

The design relies on the last. US6-S3 and the words of US9-S5 for automatic rest on the maker's word for the fourth; the first damp
night shows it, and the panel says when the box keeps the heaters off in damp air. No story depends on the others.

## The rules the interfaces follow

- **The node decides nothing.** It lists, it runs what it is told to, and it says how that is. It keeps no file and tries nothing
  twice.
- **The console decides when, and judges once.** It outlives the node's restarts, and it alone knows whether the telescope is at
  something. The page, Status and the chat take its `state` and `problem` and only find words for them.
- **An `id` is the node's own business.** Today it is the serial name. Nobody else reads anything into it.
- **A kind is a word on the link and a match on the console.** A console that does not know a kind leaves it out and never uses it.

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

- `Serial::open` (`crates/scope-node/src/mount/skywatcher/serial.rs:15-24`) ends with `rustix::termios::ioctl_tiocexcl`, after
  `set_baud`. `--probe-mount` uses it as it is.
- `Port::open` takes the held descriptor out, calls `ioctl_tiocnxcl` on it and ignores its error, then calls `Serial::open`. On
  success it holds a duplicate (`OwnedFd::try_clone`) of the new one. On failure it holds nothing.
- `serve` gives `MountLink::start` a `Port` in place of the closure at `crates/scope-node/src/main.rs:177-180`.
- The emulated mount of the bench (`crates/scope-node/examples/emulated_mount.rs`) holds its terminal open past each node, so the
  lock of a node that was killed would stay. Whenever nothing has come in, its loop calls `ioctl_tiocnxcl` on the slave it holds
  (`Cable::_device`, renamed `device`) and ignores the error.

### Accessories on the node (US2)

`crates/scope-node/src/accessories/mod.rs`:

```rust
/// One model the node knows: how its serial name begins, what it is, and how one is run.
pub struct Model {
    pub prefix: &'static str,   // "usb-Pegasus_Astro_PPBMicro"
    pub kind: &'static str,     // "dew_heaters"
    pub name: &'static str,     // "Pegasus Pocket Powerbox Micro"
    pub run: Box<dyn Fn(&str) -> Arc<dyn Accessory> + Send + Sync>,
}
/// One that is in use. Dropping it ends whatever ran it.
pub trait Accessory: Send + Sync {
    fn state(&self) -> State;
    /// What it can do as dew heaters, when it is that.
    fn dew(&self) -> Option<&dyn Dew> { None }
}
pub enum State { Starting, Ready, NotAnswering(String), NoDriver }
/// One serial name, and the inode number of the device its link leads to, which is new at every plug-in.
pub type Name = (String, u64);
/// The names in `folder`; none without the folder.
pub fn names_in(folder: &Path) -> Vec<Name>;
/// The node's own table. `path` is where the drivers are looked for in place of `PATH`: US2 takes it, US3 uses it.
pub fn models(path: Option<OsString>) -> Vec<Model>;
/// One that is plugged in. No `state` is one that nobody has used.
pub struct Listed { pub id: String, pub kind: &'static str, pub model: &'static str, pub state: Option<State> }
pub struct Accessories { /* names, models, used: Mutex<HashMap<String, (u64, Arc<dyn Accessory>)>> */ }
impl Accessories {
    pub fn new(names: impl Fn() -> Vec<Name> + Send + Sync + 'static, models: Vec<Model>) -> Self;
    /// `new(|| names_in(Path::new("/dev/serial/by-id")), models(None))`
    pub fn of_this_computer() -> Self;
    pub fn list(&self) -> Vec<Listed>;
    /// None for an `id` that is not listed.
    pub fn use_accessory(&self, id: &str) -> Option<Listed>;
}
```

- `list` asks for the names, lets go of every one in use whose name is gone or leads to another device than when it was started, and
  answers the rest in the order of their names. `names_in` takes the number from `std::fs::metadata` of the link, which follows it,
  and leaves out a link that leads nowhere. The path would not do: a box that was out for a moment comes back under another one only
  while the old driver holds the old one. On the bench it was `ttyUSB0`, then `ttyUSB1` while the driver still held `ttyUSB0`, and
  `ttyUSB1` again when nobody held that one. `use_accessory` runs one that is not in use or whose state is `NotAnswering` or
  `NoDriver`, the old one dropped first, and does nothing to one that is `Starting` or `Ready`. Every call of the service lists
  first, so a name that is gone is gone for all of them.
- `accessories/dew.rs`:

```rust
pub struct Air { pub temperature_c: f64, pub humidity: f64, pub dew_point_c: f64 }
pub struct Heater { pub socket: &'static str, pub percent: f64, pub amps: f64 }
pub struct Reading { pub automatic: bool, pub air: Option<Air>, pub heaters: Vec<Heater> }
/// Levels for the sockets that are named; the others keep what they have.
pub enum Change { Automatic, Percent(Vec<(String, f64)>) }
pub enum DewError { Invalid(String), NotAnswering(String), Failed(String) }
pub trait Dew: Send + Sync {
    fn reading(&self) -> Result<Reading, DewError>;
    /// The reading after the change, once the box itself shows it.
    fn change(&self, change: Change) -> Pin<Box<dyn Future<Output = Result<Reading, DewError>> + Send>>;
}
```

- `change` hands its request over before it makes the future, and the future holds only the receiver of the answer. The service
  drops its `Arc` before it awaits, so that letting a box go ends its task at once, also in the middle of a setting.
- `synthetic::SyntheticDew` is `Clone` over shared state, and its literals are the spec's. Handles: `new(id: &str)`, `plug_in()` (a
  new device each time), `unplug()`, `starts() -> usize`, `running() -> usize` (starts not dropped yet), `set_answering(bool)`,
  `never_answer(bool)`, `without_driver(bool)`, `ignore_settings(bool)`, `take_after(Duration)`, `pull(socket)`, `put_back(socket)`,
  `pull_air_sensor()`, `put_back_air_sensor()`, `set_air(air_c, humidity, dew_point_c)`, `set_automatic_percent(f64)`,
  `set_by_hand(a, b)`, `reading()`; and `names(boxes) -> Vec<Name>`, those that are plugged in, and `model(boxes:
  Arc<Mutex<Vec<SyntheticDew>>>) -> Model`, the table's line for them.
- What they do: a start is `Ready` at once. After `never_answer(true)` it is `Starting` for 25 s and then `NotAnswering("the box has
  not answered yet")`, on tokio's clock. After `without_driver(true)` it is `NoDriver`. `set_answering(false)` makes one that is
  ready `NotAnswering("the simulated box is not answering")`. After `ignore_settings(true)` `change` leaves everything as it is and
  answers `Failed("the simulated box did not take it")`. After `take_after` a setting changes nothing until that time is over; then
  it is made, and answered.
- `NodeService::with_accessories(self, accessories: Accessories) -> Self` fills a `OnceLock` in `Runtime`, as `with_imaging` does
  (`crates/scope-node/src/service.rs:210-217`), and panics with `the accessories are already attached` the second time. `routes()`
  adds both services behind the token (`crates/scope-node/src/service.rs:234-254`). A node without them answers all four calls with
  `UNIMPLEMENTED`, as an older node does.
- `serve` attaches `Accessories::of_this_computer()` after the imaging camera. In US2 the Powerbox's `run` gives one whose state is
  `NoDriver`; no scenario covers that, no test should, and US3 replaces it.

```proto
// What is plugged into the node's computer besides its cameras and the mount (099).
// Every call requires the session's bearer token. A node built before 099 answers UNIMPLEMENTED.
service ScopeNodeAccessories {
  rpc ListAccessories(ListAccessoriesRequest) returns (ListAccessoriesReply);
  rpc UseAccessory(UseAccessoryRequest) returns (Accessory);
}
message ListAccessoriesRequest {}
message ListAccessoriesReply { repeated Accessory accessories = 1; }
message UseAccessoryRequest { string id = 1; }
message Accessory {
  string id = 1;                 // the node's own name for it; nothing is to be read into it
  string kind = 2;               // "dew_heaters"
  string model = 3;
  AccessoryState state = 4;
  string problem = 5;            // why it is not answering; else empty
}
enum AccessoryState {
  ACCESSORY_STATE_UNSPECIFIED = 0;
  ACCESSORY_STATE_UNUSED = 1;
  ACCESSORY_STATE_STARTING = 2;
  ACCESSORY_STATE_READY = 3;
  ACCESSORY_STATE_NOT_ANSWERING = 4;
  ACCESSORY_STATE_NO_DRIVER = 5;
}

// Accessories of the kind "dew_heaters" (099).
service ScopeNodeDew {
  rpc GetDew(GetDewRequest) returns (DewReply);
  rpc SetDew(SetDewRequest) returns (DewReply);
}
message GetDewRequest { string id = 1; }
message DewReply {
  bool automatic = 1;
  optional double air_c = 2;       // all three, or none without an air sensor
  optional double humidity = 3;    // percent
  optional double dew_point_c = 4;
  repeated DewHeater heaters = 5;  // in the order of the sockets
}
message DewHeater { string socket = 1; double percent = 2; double amps = 3; }
message SetDewRequest {
  string id = 1;
  oneof change { DewAutomatic automatic = 2; DewLevels levels = 3; }
}
message DewAutomatic {}
message DewLevels { repeated DewLevel levels = 1; }   // a socket left out keeps its level
message DewLevel { string socket = 1; double percent = 2; }
```

`NOT_FOUND` for an `id` that is not listed, `FAILED_PRECONDITION` for one that is not in use, is no dew heater, or has no driver
(`its driver is not on this computer`), `UNAVAILABLE` with the words for `NotAnswering` and with `the box is still being started`
for one that is starting, `INVALID_ARGUMENT` for `Invalid`, `INTERNAL` with the words for `Failed`. The settings are checked in the
service, against the sockets of the last reading, before the port is asked.

### The Powerbox (US3, US4)

`crates/scope-node/src/accessories/program.rs`: `driver(program: &'static str, path: Option<OsString>) -> IndiConnect`, the camera
adapter's connector type (`crates/scope-node/src/imaging/indi/mod.rs:31-37`). Each call starts the program with `HOME=/nonexistent`,
its standard error dropped and `kill_on_drop(true)`, and answers a stream that joins its output and input (`tokio::io::join`) and
owns the child. Dropping the stream ends the child. `path` replaces `PATH` for the search and is for the tests; the node passes
`None`. A program that is not there is `io::ErrorKind::NotFound`.

`crates/scope-node/src/accessories/powerbox.rs`: `Powerbox::new(connect: IndiConnect, port: String) -> Self`, an `Accessory` whose
`dew()` is itself. The table's line runs it with `driver("indi_pegasus_ppba", path)`, the `path` that `models` was given, and
`/dev/serial/by-id/` before the `id`.

**What it reuses.** The camera adapter's `protocol::Reader` and its property store: `State`, `Prop`, `Device` and `Devices` with
`record`, `defined`, `number_value`, `switch_on` and `text_value` (`crates/scope-node/src/imaging/indi/mod.rs:58-399`). US3 makes
those items and the fields `Devices.map`, `Device.props` and `Prop.state` `pub(crate)`, and changes nothing but visibility in that
file. `protocol` gains `new_text(device, property, &[(&str, &str)])` beside `new_number`.

Steps 1 to 4 need only the connector, the device's name and its port. They stand in `program.rs` as one function that answers the
open connection and what was defined so far, or the problem's words, so that no later serial driver can leave one out. `powerbox.rs`
begins at step 5. One task owns the one connection:

1. Connect. `NotFound` is `NoDriver`; any other failure is `the driver could not be started`.
2. Send `getProperties` and wait `SETUP_WAIT` 5 s for `CONNECTION`, `DEVICE_PORT` and `DEVICE_AUTO_SEARCH`: else `the driver said
   nothing`.
3. Turn the search off when it is on, then give the port. Each waits 5 s for its answer: `the driver did not turn its port search
   off`, `the driver did not take the port`.
4. Send `CONNECT` and wait `CONNECT_WAIT` 15 s: `the box did not answer`.
5. Keep every value the device defines or sets, but for the answers to a setting (below). The first good poll with one switch of
   `AUTO_DEW` on makes it `Ready`. Without one for `FIRST_WAIT` 25 s from step 4's answer it is `the box has not answered yet`, and
   the task goes on.
6. No good poll for `SILENT` 30 s: `the box has said nothing for 30 s`, and the task goes on. A good poll makes it `Ready` again.
7. `DISCONNECT` unasked is `the driver let the box go`; the end of the stream is `the driver has ended`.

In steps 3 and 4 an `Alert` fails the step at once, with the same words, whatever it holds. A failure of steps 1 to 4 and 7 drops
the stream and ends the task; the state stays until the box is used again.

**An answer** is a `set` that comes while a request of its property is still without one, and that holds what such a request asked,
whatever its state, or is `Alert`. The driver answers every request once and in the order asked, so it belongs to the oldest request
of that property that it fits, an `Alert` to the oldest of all, and those before that one are owed nothing any more. A request whose
step's time is over still gets its answer that way, and that answer counts for no later request. Any other `set` of that property is
a poll, whatever its state, and is kept. The values an answer to `AUTO_DEW` or `DEW_PWM` carries are not kept: they are what was
asked, not what the box says. The driver's poll sends each of them again when the box's own value has changed, so what is kept is
always what the box last reported.

**Settings (US4)** go to the task over a channel, one at a time, in the order asked. `Automatic` is `AUTO_DEW` on. `Percent` is
`AUTO_DEW` off, always, then `DEW_PWM` with both elements, the one that was not named at the level the box had last reported when
this setting began, before `AUTO_DEW` was sent, rounded up to the next hundredth (49.8039 goes out as 49.81), because the driver
cuts down. Each element has `STEP_WAIT` 10 s, from its being sent, for its answer and for a good poll after it at which the kept
values show what was asked, a level within 0.5; the first such poll ends the step. When the time is over without an answer, or
without any good poll after it, the box did not answer; with one, it did not take it. A `Percent` that found automatic on and fails
while the driver still runs is followed by `AUTO_DEW` on with the same 10 s before the caller has its answer, so that what the
console says next is what stands. A setting whose task has ended is `Failed("the driver has ended")`. In US3 `change` answers
`Failed("the heat can't be set yet")`: no scenario covers it, no test should, and US4 replaces it.

### The console (US5 to US8)

`crates/finder/src/link.rs`: `AccessoriesClient` with `list()`, `use_accessory(id)`, `dew(id)` and `set_dew(request)`, over both
services, made in `pair` and sent and cleared beside `HealthClient` (`crates/finder/src/link.rs:507-533`,
`crates/finder/src/link.rs:582`, `crates/finder/src/link.rs:602`), and `LinkManager::accessories()`.

`crates/finder/src/accessories/mod.rs`:

- `AppState::with_accessories(self) -> Self`, called last in `main` (`crates/finder/src/main.rs:284`), makes one `Accessories` and
  starts its poll. It is given a closure that says whether the telescope rests, over a clone of the state taken before the field is
  set, as `with_imaging_plan_at` does for its steps (`crates/finder/src/api.rs:494-512`). A console without that call answers an
  empty list, so no landed rig changes. US7 adds `with_accessories_file(path)`, which `main` calls in its place with
  `accessories.json` in the state folder.
- **The poll.** Every `EVERY` 5 s, with a weak reference across each await as `crates/finder/src/status.rs:198-227` does: the list,
  then `GetDew` for each that is ready and of the kind `dew_heaters`, each ask bounded by 5 s. `UNIMPLEMENTED` is an empty list. A
  list or a reading older than `FRESH` 15 s is none.
- **At rest** is: `motion_running` is false (`crates/finder/src/api.rs:1304-1315`), which covers a move, a nudge, a GoTo and Track;
  Track is not wanted either; no second sync is watched; no imaging run is under way; the plan is not active
  (`crates/finder/src/imaging/plan.rs:2246`); the imaging camera has no holder and takes no frame.
  `crates/finder/src/imaging/plan/console.rs:159-198` asks four of these the same way. It is asked once a second by a task of its
  own, not only at the poll. A move begun since counts too: the 10 s start again whenever the motion record (`AppState::motion`,
  `crates/finder/src/api.rs:1214`) has a new `since`, so that a nudge that is over within the second is seen; and so they do
  whenever the imaging camera's latest frame has a new `id` (`crates/finder/src/imaging/frames.rs:44`), so that a short photograph
  is.
- **When one is used.** One of a kind the console knows, that the node lists as unused, once the telescope has rested for `REST` 10
  s, and when fewer than `STARTS` 3 of its automatic starts lie within `STARTS_WITHIN` 6 h. The test for rest is made again in the
  moment before the call. A start that somebody asked for (US7) needs the rest and not the count, and goes out also for one that is
  not answering. A start counts from the moment it is sent, whatever comes back, and forgetting an accessory does not clear its
  count. The counts are on tokio's clock and are not kept in the file. One request is one start: it is used up when the start is
  sent, whatever comes back. Asked of an accessory that is ready or starting it is nothing. One that has not gone out yet is dropped
  when the accessory is ready or no longer listed; it outlives a lost link, but not the console.
- **The view**, one entry for each accessory the console knows, in the order it first saw them:

  | `state` | When |
  |---|---|
  | `left_out` | somebody said not tonight (US7), whatever else holds |
  | `no_link` | the link is down, or there is no fresh list |
  | `not_plugged_in` | the list does not have it |
  | `waiting` | it is unused and the console will start it by itself once the telescope rests: it has starts left, and its last one did not take the computer down (US7); or a start somebody asked for has not gone out yet |
  | `starting` | the node is starting it, or calls it ready while there is no fresh reading yet |
  | `ready` | the node says so and there is a fresh reading |
  | `not_answering` | otherwise: the node says so, or that the driver is missing, or it is unused and the console does not start it by itself |

  From the moment a start is sent the state is `starting`, until a list that was asked for after it is there; what `UseAccessory`
  answers takes the accessory's place in the list at once. `no_link` comes before that.

  `read_at` is the console clock's time of the last good reading, and stays after the box is gone. `dew` is there only in the state
  `ready`. `percent` is rounded to a whole number, and `amps` to a tenth.

`crates/finder/src/accessories/problem.rs` (US6). Pure over a tokio `Instant` handed in, as the cooler's watch is
(`crates/finder/src/imaging/cooler.rs:27-76`). For each accessory it takes every new reading and every change of state, and answers
`likely` and the first of these that holds:

| `kind` | When |
|---|---|
| `vanished` | its name went away within `AT_START` 30 s of a start and before it was ever ready after that start; until it is listed again, or for `TONIGHT` 8 h after that start |
| `no_driver` | the node says so |
| `held` | the node lists it as unused, and the console does not start it by itself: it has had its three starts, or its last one took the computer down (US7) |
| `gone` | it is `not_plugged_in` or `not_answering`, and was last read less than `TONIGHT` 8 h ago |
| `no_answer` | it is `not_answering` |
| `no_air` | every reading of the last 60 s was without air, and not every heater is named `""` |
| `no_current` | for a heater not named `""`, every reading of the last 60 s had its level at `HEATS` 45 % or more, as read, and under 0.05 A. Once found it stands until that heater reads 0.05 A or more, is named `""`, has been under 45 % for ten minutes, or the box is no longer `ready` |
| `off` | dew is likely, by hand, and a heater not named `""` reads 0 % after rounding |

The first five are judged for every kind, the last three for `dew_heaters` alone. In the states `no_link`, `waiting` and `starting`
there is no problem of any kind, and in `left_out` (US7) none but a `vanished` that would be there without it; `vanished` is there again after `no_link` when the box is still not listed. The two 60 s count from
the first such reading, for `no_current` each heater by itself, and a gap of over 30 s between readings starts them again, as in
`cooler.rs`. `sockets` is there for the last two. **Dew is likely** from a reading with `air_c - dew_point_c` at 5.0 or less until
one with it over 6.0. Without a reading of the air, or in a state that is not `ready`, it is not likely. When a reading of the air
is back within 30 s of the last one, it goes on as it was before; after a longer gap it starts anew.

`Facts` gains `accessories: Vec<AccessoryFacts>` (`crates/finder/src/status.rs:154`), and `judge` adds the group just before MCP
(`crates/finder/src/status.rs:393`). `read` leaves it empty while the scope node is not connected, whose own row says that.
`AccessoryFacts` carries the row ready made: key, name, model, state, words and short. All of it is made in `accessories/problem.rs`
from the view, with the words of US6-S9, and `status.rs` only places it. A heater in a sentence is `Heater A`, or `Heater A
(Secondary mirror)` once it has a name other than that; after `and` it begins with a small h.

`crates/finder/src/accessories/kept.rs` (US7): `accessories.json` beside `session.json`:

```json
{"format": "accessories/1", "accessories": [{"id": "...", "kind": "dew_heaters", "model": "...", "seen": true, "starting": false, "left_out_at": 1768528800.0, "names": {"A": "Secondary mirror", "B": ""}}]}
```

Written the way the session is (`crates/finder/src/session.rs:2932-2974`): a temporary file of mode 0600, synced, then renamed. Read
the way the session is (`crates/finder/src/session.rs:2624-2646`): one that cannot be read is renamed with `.bad` and nothing is
remembered. It is written when an accessory is first listed, named, seen, left out, taken back, started or forgotten, and when `starting` changes; a poll
that changes none of these writes nothing.

`starting` is set and synced before every start the console sends. When that write fails the start is not sent: it stays due and is
tried again at the next poll. When the write went well but the test for rest just before the call fails, `starting` is put back to
what it was before, and the start stays due. Otherwise `starting` is taken out:

- once that start was ready;
- once the accessory is still listed `AT_START` 30 s after the start, when the scope link was not down in between;
- once a list without it and after that a list with it have been read, both after that start and since the link last came up.

`left_out_at` is the console clock's time of the last `{"tonight": false}`; `{"tonight": true}` takes it out of the file. The
accessory is left out while `left_out_at` plus six hours is not before `setup::tonight` of the session's site and now
(`crates/finder/src/setup.rs:848-872`), which is the last solar noon, or without a site twelve hours ago. The six hours are for
somebody who sets up by day and says it before noon. While it is left out, no start goes out, one that was asked for and has not
gone out is dropped, one that went out runs on, and the poll goes on reading and judging: taken back, the view is at once what it
would have been. Status has a row for it only while it is `vanished`. Nothing is said to the node, which has no call to let one
go.

An accessory that is listed as unused while `starting` is set, because the console or the node has started anew, is started only
when asked, and its problem is `held` (US7-S10).

A write that fails is said on stderr once and, when a request asked for it, answers that with 500. A name is trimmed and at most 24
characters. The sockets of the last reading are kept in memory, and names are checked against them.

`crates/finder/src/accessories/routes.rs`: a small module like `overrides.rs`, merged at `crates/finder/src/api.rs:785`. Each write
takes `SessionWrite` first (`crates/finder/src/api.rs:627-636`), which is the 403, reads its body with `sim_json`, and answers the
whole list.

| Route | Story | Body |
|---|---|---|
| `GET /api/accessories` | US5 | |
| `PUT /api/accessories/{id}` | US7 | `{"names": {...}}`, `{"seen": true}`, `{"tonight": false}` or `true`, or several of these |
| `POST /api/accessories/{id}/use` | US7 | `{}` or none |
| `DELETE /api/accessories/{id}` | US7 | |
| `PUT /api/accessories/{id}/dew` | US8 | `{"auto": true}` or `{"percent": {"A": 50}}` |

`crates/finder/src/accessories/heat.rs` (US8): `HeatEdit`, `deny_unknown_fields`, its levels whole numbers of 0 to 100, and
`Accessories::set_heat`. One setting at a time for each accessory, bounded by 35 s from when the call goes to the node, not while it
waits for its turn: the node may need three times 10 s. The reply's reading is kept as a poll's is. When the node answers
`INTERNAL`, or nothing in time, or the link drops during the call, the console asks `GetDew` once more, and one pure function
decides from what stood before, what was asked and what stands now:

1. What was asked stands (automatic; or by hand, with every named level within 0.5): 200 with the list.
2. It was on automatic and is by hand: 502, `It didn't take that, and automatic is off now. It is at 40% and 40%`.
3. Otherwise 502, `It didn't take that. ` and `It is still automatic`, `It is still at 60%` for one heater, or `It is still at 60%
   and 100%`.
4. No answer: 502, `It doesn't answer now, so nobody can tell whether it took that`.

Heaters named `""` are left out of the words, unless all of them are: then all are said. When the node answers `UNAVAILABLE`,
`NOT_FOUND` or `FAILED_PRECONDITION`, the answer is US8-S4's 409 for a box that is not answering, not plugged in, or waiting.
A box that is left out is refused before anything goes to the node.

MCP: `get_accessories`, `set_accessory` and `set_dew_heaters`, after `get_status` (`crates/finder/src/mcp/tools.rs:1219-1230`),
modelled on `get_imaging_camera` and `set_imaging_camera` (`crates/finder/src/mcp/tools.rs:1232-1265`), with the descriptions of
US8-S6. `id` may be left out while the list has exactly one that the tool can be about: for `set_dew_heaters` one of the kind
`dew_heaters`.

`finder` depends on `scope-node` in its tests only, so the simulated box comes through `simulator`: every `SimNode` has one,
unplugged, and `SimNode::dew_heaters(&self) -> SyntheticDew` gives its handle (`crates/simulator/src/node.rs:68-93`).
`SimNode::with_dew_heaters(self, boxes: Vec<SyntheticDew>) -> Self` puts others in its place, by replacing the list that its names
and its table's line read, so that `with_accessories` is called once, in `SimNode::build`. That is for a node that starts anew with
the same box (US5-S6) and for two of them (US8-S7). `AppState::with_simulated_accessory(self, With) -> Self`, after
`with_simulation`, plugs it in; `Args::with` is a `Vec<With>`, a `ValueEnum` with `dew-heaters`, and requires `simulate`.

### The page (US9 to US11)

Every word and layout in spec.md was tried in nine sizes and two lights. What a builder needs of that is below.

- `api.ts`: `Accessory`, `DewView`, `DewHeater`, `Problem` and `Heat` as the console sends them, and the four writes, each answering
  the whole list.
- `console.ts` asks `/api/accessories` every 5 s and takes an answer without `accessories`, or a refusal, as none. `Facts` in
  `guide.ts` gains `accessories`.
- `dew.ts` is pure, like the guide, and holds every word: `dewBox` (the first box that is plugged in and not left out, else the first
  with a problem, else the first), `dewDoor`, `dewAtStart`, `dewLine`, `dewTroubles`; US10 adds `unnamed`, `canLeave`, the words for `left_out`, and the small print of `What they warm`,
  US11 `levels`. Of a problem's `sockets` those whose heater is named `""` are left out, and "all" means all of several heaters that
  are not named `""`. A problem that had `sockets` and has none left is spoken of as none, in the row, the line, the paragraph and
  on Start: the console may still send it for up to 10 s after the name was given.
- `gear.ts`: `Part` gains `dew`; `doors` puts the row after the others, without words while the telescope's computer is silent;
  `LINES.dew`; and while the box of `dewBox` is `vanished`, the help of a mount, a finder camera or a camera that is `down` is
  `Restart the telescope's computer.` (US9-S7), whatever `sayMount`, `sayFinder` or `sayCamera` would say. `LINES.finder` has
  `HANDS.finder` written into it (`crates/finder/web/src/gear.ts:548`): it takes the help of the finder camera's row from `gear(f)`
  instead, and keeps `HANDS.finder` while that row has none, as in its first seconds (`Waiting for it`). `ONE_CAUSE` stays as it is
  (`crates/finder/web/src/gear.ts:538`). `trouble.ts`: its lines come after the computer's and before the stars', but the one for
  `vanished` comes first of all. Each but `New` has a mark beside the dots, with the words of US9-S3. The `id` of a heater's line
  holds its sockets, such as `dew.cold.A`, because a pressed line is known by it; `gone` and `vanished` have one each, `dew.gone`
  and `dew.vanished`, though their words are the same. What is left unsaid at dawn goes by the same `morning` as for the other
  parts. In `listened` a heard `id` that begins with `dew.` is kept for `NIGHT_S`, as every line is while `early`, for as long as
  `accessories` is still null, which it is until the list was first answered: otherwise a pressed line comes again on a page that is
  opened anew.
- `Over.tsx`: the panel, and its line in `GONE`, so that it goes when there is no box.
- `Dew.tsx` is one panel. Its writes go through a helper in `actions.ts` that is not `run` (`crates/finder/web/src/actions.ts:266`):
  `run` greys every button of the page and gives up after a while, and a box may take half a minute. The helper takes an earlier
  refusal away when it begins, as `run` does, and puts `Dew heaters: ` before its own when the panel is not the sheet on top. The
  write of `seen` does neither: it takes no refusal away, and when it is refused nothing is said.
- US10: once the question has been on show it stays until the panel is closed, so that what one press has filled in can be seen and
  changed. The first name fills in the other socket when that has none; and when the name pressed is the one the other socket has,
  and nobody has pressed that one since the panel was opened, the other takes the other of the page's two names. Each socket's row
  has the class `warms`. `Other` is kept as the heater's own letter, `Heater A`, and spoken of like no name.
- US11: what was pressed is shown until the answer is there, in the panel's own state. `By hand` puts the sockets away. So does
  `Automatic` when `What they warm` had opened them; a question that the box asked by itself stays as in US10, answered or not.
  `What they warm` puts `Heat` back on `Automatic` when nothing was set.
- `scope.css` (US9 makes all of these, also those that only the panels of US10 and US11 need). On a phone held sideways the sheet
  that holds `.halt` and a fifth part, `.over:has(.halt):has(.door:nth-of-type(5))`, is up to 640 px wide with two equal columns 28
  px apart, the light and Stop on the left, the parts on the right; below 380 px of height the rows of every sheet are 46 px high,
  and the parts' rows keep their 44 px. Where the sheet is too narrow for both, the four answers for a socket stand on a line of
  their own under `Socket A`: `@media (max-width: 429px), (min-width: 900px) and (min-height: 560px)`, the second for the sheet at
  the side of a laptop (`.settings > .warms` wraps, and its `.choice` takes the whole width); below 340 px the buttons of a choice
  have `padding: 0 4px`. A name in one long word goes on in the next line, or it would push the levels off the screen: `.settings >
  * { overflow-wrap: anywhere }`, and `.settings > .warms, .settings .choice { overflow-wrap: normal }`, or `Socket` breaks in the
  middle. With seven rows on Start a row may be 23 px high and its small button 27 px: `.gear:has(> :nth-child(7)):has(~ .foot)
  .door { min-height: 23px; line-height: 18px }` and `.gear:has(> :nth-child(7)):has(~ .foot) .quiet { min-height: 27px; margin: 0
  }`. On a phone held sideways `What they warm` and `Not tonight` share a line, or **Done** is 13 to 43 px too low: `Row` in
  `Part.tsx` gains `beside`, a class of that name, and in the block for `(orientation: landscape) and (max-height: 559px)`
  `.settings:has(> .beside)` is a grid of two equal columns 28 px apart, in which every other row takes both, and the small print of
  the two is not shown. `Not tonight` has the class only while `What they warm` is there: alone it keeps the whole line and its small
  print.
- The lines of the panel are said through `Part`, so the page's own words for a phone without its console come first. US11 gives
  `Part` its `now` only for `One moment.` and `Pick a level. ...`, only while `known(n)`, and the second only while the box is on
  automatic and a level stands under it.

## The next accessory

What an electronic focuser or a filter wheel finds here, and what it brings:

| | Here | It brings |
|---|---|---|
| Found by its USB name, used, let go, its driver run as a child, and the safe connection of a serial driver | `accessories/mod.rs`, `program.rs` | a line in the table, and an adapter beside `powerbox.rs`; for one without a serial port, as ZWO's focuser and wheel are, also a second source of names, which `Accessories::new` takes as it is, and a narrower udev rule in `docs/guide/scope-node.md`, whose optional one restarts the cameras' INDI server for every ZWO device that is plugged in |
| Listed over the link, used when told to | `ScopeNodeAccessories` | a service of its own for what it reads and does |
| Used at the right moment, remembered, tried again, left out for a night, forgotten | the console's `accessories/` | its view, its own problems and their words on Status, and when it may be connected: a wheel that comes back during a plan cannot wait for rest |
| On the page | `GET /api/accessories`, `api.ts` | its place: the focuser on Focus, the wheel on Each photo; what a photograph waits for, and for a focuser what Stop does to it |

One thing is not built because nothing here needs it: a focuser is often a bare USB chip whose name says nothing. Then the page has
to ask "What is this?", the answer goes to `use`, and the console keeps it. `UseAccessory` can carry that as a new field.

## What was read, tried and not run

- Read: INDI 1.9.9's driver, serial plugin and default device; the box's manual v1.2; the code cited here, at 68a41ebb and again at
  4eb97a12. That a
  serial device has a new inode number at each plug-in follows from how the kernel makes `/dev`; it was not looked at with the box.
- Tried with the real box: § What the bench showed. Tried with the real driver and a pretend box: that it writes to other ports with
  the search on, that it runs over its own streams without a server, and that nothing it saves holds a heater's setting.
- Tried once, outside the repository, on a pseudo-terminal: a second open fails with `EBUSY` while the lock is on; clearing it
  through a duplicate, opening again and locking again works while the first descriptor is held.
- Tried: the page part, against recorded nights, in 43 states, nine sizes and two lights, and Start at its fullest. The page's own
  1847 tests pass with it, unedited.
- Not run: any code of the node or the console. The sizes below are estimates, those of the page from the try-out.

| Story | Estimate, raw KB |
|---|---|
| US1 | 13 |
| US2 | 46 |
| US3 | 41 |
| US4 | 30 |
| US5 | 44 |
| US6 | 41 |
| US7 | 44 |
| US8 | 41 |
| US9 | 44 |
| US10 | 25 |
| US11 | 21 |

The last stories of 101 came out at two to three times their estimates, and one of them at 131,350 bytes. The judge is given at
most 131,072 bytes, the diff and the gates' results together, and what is larger is not judged at all: the story ends there. So
tasks.md bounds each story's diff at 100,000 bytes.

## Shapes that existing tests pin

- `crates/scope-node/README.md` ends with `## The health service` (`crates/finder/tests/console/status_docs.rs:89-94`): the new
  section goes before it.
- `crates/finder/README.md` § Status holds 14 lines that start `| ` (owner approval 1), and each line named at
  `crates/finder/tests/console/status_docs.rs:32-50` stays word for word. In § MCP clients `The status has one tool:` and its bullet
  stay together; the new tools get a paragraph of their own after them.
- `crates/finder/README.md` ends with `## An imaging plan` (`crates/finder/tests/console/imaging_plan_words.rs:227-247`): the new
  section goes between § Status and § Red light.
- The tool counts (owner approvals 2 and 3). The guide's row `| Imaging plan (4) |` stays.
- `crates/finder/tests/layout/main.rs:121-137` pins the list of helper files: add none to `crates/finder/tests/support`.
- `crates/finder/web/src/test/parts.test.tsx:40-50` names the four doors of a telescope without accessories: an empty list keeps
  them four.
- The page's test server answers a path it does not know with the session (`crates/finder/web/src/test/page.tsx:46`), so
  `accessories` is then missing from the answer, which reads as none.

## Plan traps

1. **The lock breaks the mount's return if it is only a lock.** `MountLink` keeps the last board for Stop
   (`crates/scope-node/src/mount/skywatcher/mount_link.rs:23-24`) and opens the device again while it does. The second open would
   fail with `EBUSY` for ever. That is why `Port` holds a duplicate and clears the lock through it.
2. **Lock last.** If `set_baud` fails after the lock, the descriptor closes but the lock stays while the old board holds the device,
   and nothing can clear it. So the lock is `Serial::open`'s last step, and if the duplicate cannot be made, the lock is cleared
   before the error is given.
3. **A held duplicate must not outlive the device.** `Port` lets go as soon as an open fails. `MountLink` still holds the last
   board's stream then, so an adapter that comes back may get another number; the path under `/dev/serial/by-id` follows it.
4. **The lock's tests run as an ordinary user.** Root is let through. On a pseudo-terminal the lock stays while either end is open,
   the test's own included, even after the node has gone; a real serial port loses it at the last close. The bench of
   `scripts/regression.sh` opens one pseudo-terminal with two nodes in turn, which is why the emulated mount clears the lock.
5. **US1-S3 runs in real time.** The pseudo-terminal is not on tokio's clock. Copy the relay of
   `crates/scope-node/tests/exit_stops_the_mount.rs:43-108`; do not edit that file. The loss takes three failed reads of up to 1.5 s
   each.
6. **Never send `CONNECT` on hope.** The search must have been read or answered as off, and the port as taken. This is what keeps
   the driver off the mount's cable (SC-004).
7. **Zeros before the first poll.** The driver defines 0 °C and 0 % on connecting, and its uptime can come before its sensors were
   ever read. Without both rules of FR-009 the console would show a box at 0 °C that is by hand and off.
8. **`UPTIME` at `NA` is not a poll,** and nor is a `defTextVector` that holds a number. Only a `set` counts.
9. **A poll can overtake an answer.** A `set` of `AUTO_DEW` or `DEW_PWM` with the old values may arrive between the write and its
   answer, and the box may need more than one poll to show a setting. That is why the good polls *after* the answer are judged until
   the time is over, and never the answer.
10. **`DEW_PWM` with one element is applied and answered `Alert`.** Always send both.
11. **The driver's `Alert` on a level is no failure.** Taking it for one would put automatic back after half heat was set and taken.
12. **The scripts' lines hold no spaces inside a value,** and `@ expect` needs every child of the vector named
    (`crates/scope-node/tests/support/mod.rs:227-255`). The port in the scripts has none. `finish` fails on a script that was never
    served, so give each test as many scripts as it makes connections.
13. **`nan` is parsed.** `"nan".parse::<f64>()` succeeds. Test the air with `is_finite`, and take the three values as one: humidity
    reads 0, which is a number.
14. **The child's streams end first.** The driver may print its farewell after its input closed. Dropping the stream must not wait
    for it.
15. **The driver is read in a task of its own** that sends whole elements over a channel, as
    `crates/scope-node/src/imaging/indi/mod.rs:697-716` does, because a `Reader::next` that a `select!` gives up loses bytes. Unlike
    there, that task is held so that it is aborted when the connection is let go or the Powerbox is dropped: a
    `tokio::task::JoinSet` does that on drop, a dropped `JoinHandle` does not. Otherwise the read half keeps the child alive until
    the driver next prints.
16. **`List` runs on every call** and reads one small folder with `std::fs`. Do not cache it and do not watch it: a name that is
    gone, or that leads to another device, is how a box that lost its power is told.
17. **A list that is let go must not hold its lock while a child ends,** or a silent driver holds up every call.
18. **Hours are jumped, not lived.** The scenarios of an hour and of up to 28 move the paused clock with one `tokio::time::advance`
    and then wait up to 20 s for the link and the poll to be back. A simulated night that lives through six hours finds stars in
    43,000 frames. The poll's interval uses `MissedTickBehavior::Skip`. Minutes that readings must add up to, as in US6-S2 and
    US6-S8, are lived: a jump of more than a second loses the link, which ends a found `no_current`, and one of more than 30 s also
    starts every 60 s anew. Such a test first stops the finder camera's frames with `node.service().controls().stop_frames()`, which
    leaves the link up. US6-S10 does not, because it compares the other rows.
19. **The simulated box is behind the same poll as a real one.** After each change at the box a test waits for the next poll, at
    most 10 s, before it reads.
20. **The simulated box's air is damp.** It stands 1.8 °C above its dew point, so any heater at 0 % by hand is `off` there. A test
    of anything else at 0 % sets dry air first.
21. **Dew likely is one flag for the air, with a memory.** A plain `<= 5.0` passes five of US6-S1's seven steps and fails at 8.9 and
    9.0 °C.
22. **`88` and `88.0` are different JSON values to `serde_json`.** Compare the view's numbers as numbers.
23. **A state cloned into the rest test must not own the accessories,** or the poll keeps the console alive after a test: take the
    clone before the field is set.
24. **README and `main.rs` in US1 to US4.** US1 edits § The mount link and the mount's lines of `serve`; the others edit §
    Accessories, and US2 the lines after the imaging camera's.
25. **The status table's words are pinned as a whole line.** US6-S11's line goes after `| Imaging solver |`, and § Status names the
    group between the imaging camera and MCP.
26. **Playwright runs only the files its projects name** (`crates/finder/web/playwright.config.ts:50-60`). US9 adds
    `heaters.spec.ts` to `page`. US11 adds a project `heaters` with a server of its own on port 8096 with `--simulate --with
    dew-heaters` and the match `heat.spec.ts`: with the box plugged into another project's console, `New: dew heaters` would lie
    over that project's tests.
27. **In US9 nothing asks for names yet.** Its scenarios use a named box, or an unnamed one with a problem, so that US10 changes
    none of them. By hand US9 shows the levels in words, which no scenario pins, because US11 puts the choices there. US10 puts a
    row under the levels and US11 a row `Heat` above them. So a test of US9 or US10 finds the paragraph, a level, a socket or a
    button by its own name inside the panel; it never compares the panel's whole text and never counts its rows, groups or buttons.
28. **Every path in the browser's tests must answer.** The recorded night of `e2e/recorded.spec.ts` has no `/api/accessories`, and
    its catch-all answers the session. `heaters.spec.ts` has its own.
29. **Open the dots and the panel over Start** (`#start` of the night `focused`). At 667 x 375 the page to choose on has a `Search`
    button that is cut off today, and `misfits` counts the page behind too. Filter nothing out of `misfits`.
30. **`starting` in the file is written before the call goes out,** not after it was answered: the computer may be down by then. No
    write, no call.
31. **A night left out ends by the console's clock,** its six hours too. The six hours of the three starts and the eight hours go by
    tokio's. A new console on the old folder has only the first of them.

## Risks

- **The computer's USB can fail when the box is connected.** Seen once, cause unknown. The rules of FR-014 keep the connecting out
  of a photograph under way; one begun in the half minute after a start is not held up. `vanished` says what to do, and US7-S10
  keeps the console from doing it again by itself after the restart. A USB 2 hub between the two is said to help with the same fault
  elsewhere; it has not been tried. The owner decides on the day of the flip whether what is known then is enough.
- **The two numbers of dew likely** (5 °C, 6 °C) are an estimate, and the first damp nights settle them. They are two constants.
- **Another heater than these may draw less** than the box can measure at 45 %, and would then be called unplugged. It is a constant
  too, and naming its socket `""` stops it.
- **A sensors' reply that fails while the metrics still answer** leaves the last values standing as current. The driver gives no
  sign of it but a line in its log. It was not seen on the bench.
- **The lock is off for an instant** each time the mount's port is opened again after a lost link.
- **Automatic can stay off** when the driver ends between turning it off and setting the levels. Once the box has been used again
  the page and Status show it by hand, and `off` when dew is likely; until then they say only that it does not answer.
- **INDI's driver may change** with the package. The scripts are written from 1.9.9; `powerbox_program.rs` does not run the real
  one.

## Outside the factory

Nothing has to be set up on the telescope's computer: `indi-bin` is there. The box needs a USB port. The Raspberry Pi has a free one
only when the finder camera is on the imaging camera's hub; otherwise the box goes on a hub, which has not been tried. The Raspberry
Pi 5 has two USB controllers with two ports each, and what shares the box's controller may be lost with it; so the box does not
share one with the Wi-Fi adapter the phone comes in by. `lsusb -t` shows which is which. The connection check is repeated in the
socket that is chosen, with the node stopped, because the node's driver holds the port. After the build the node and the console are
installed as always, at the owner's word, and the first plug-in is done with the owner at the telescope, before the evening's
photographs. Then the cable is out and in again within two seconds, and the box has to be connected anew; and a level is set by
hand, the node restarted, and the level read again. Before the first night with photographs the box is read for a night's length
with both cameras taking frames and the mount connected, and the kernel's log is looked at. The page is installed only once all
eleven stories are in: US9's words name what US10 and US11 bring.

## Prerequisites before this spec is flipped to `ready`

- Owner decisions 1 to 3 answered, and owner approvals 1 to 6 given: done, 2026-12-25.
- The owner has weighed the USB failure, with the result of the two-hour check (§ What the bench showed): done, 2026-12-26. It is
  built now; before anything is installed the box is read for a whole night on the bench, and the owner is asked again.
- Every `path:line` and `shared_writes` entry checked against `main` on the day, and no placeholder left in the three files: done,
  2026-12-27, at 4eb97a12.

## Refinement Record

Drafted on 2026-12-25 against `main` at 68a41ebb and brought up to 4eb97a12 on 2026-12-27; nothing built or run but the
page's try-out. Each story that first writes an existing file names the landed story that last wrote it.
Files last written by no story have no entry: most of the page and its regression check, `docs/README.md`, `docs/guide/scope-node.md`,
`docs/parts-list.md` and `crates/scope-node/examples/emulated_mount.rs`.
An order between two stories that holds only through a third has no entry either: US5 before US7, for example, through US6.

```yaml
version: 1
reviewed_revision: 4eb97a1299a129c4d3cbce82b2f02a2c1feddb0d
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
      - path: crates/scope-node/tests/mount_port.rs
        status: new
        disposition: add
        assertion: "the built program: emulator off until no axes, then on: two axes within 10 s, the path EBUSY"
        decision: "spec.md:US1-S6"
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
      - crates/scope-node/examples/emulated_mount.rs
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
        other_spec: 099-dew-heaters
        other_story: US2
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 24)"
      - path: crates/scope-node/src/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US2
        disposition: merge_order
        reason: "US2 of 071 last changed it (0c55f312)"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US2
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 24)"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US3
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 24)"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US4
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 24)"
      - path: crates/scope-node/README.md
        other_spec: 097-camera-settings-after-a-restart
        other_story: US1
        disposition: merge_order
        reason: "US1 of 097 last changed it (36dfaff3)"
    open_questions: []
  US2:
    tests:
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "two serial names, one listed: its id, dew_heaters, the model, unused; a folder that is not there: an empty list"
        decision: "spec.md:US2-S1"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "ten lists: 0 starts; UseAccessory three times: ready, 1 start"
        decision: "spec.md:US2-S2"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "GetDew: automatic, 4.0, 88, 2.2, A 40 % 0.3 A, B 40 % 0.1 A; the sensor pulled: three readings missing"
        decision: "spec.md:US2-S3"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "SetDew A 50: 50 and 40, off automatic; 60 and 100: 0.4 A and 0.2 A; automatic: 40 and 40"
        decision: "spec.md:US2-S4"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "seven bad settings: INVALID_ARGUMENT, and GetDew still 60 and 100 by hand"
        decision: "spec.md:US2-S5"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "silent: not answering with its words, UNAVAILABLE; back by itself with 1 start; UseAccessory while silent: 2"
        decision: "spec.md:US2-S6"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "unplugged: an empty list, let go, NOT_FOUND; in again: unused; out and in between two lists: unused, let go"
        decision: "spec.md:US2-S7"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "unused: FAILED_PRECONDITION; another id: NOT_FOUND; a wrong token: UNAUTHENTICATED on all four calls"
        decision: "spec.md:US2-S8"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "a second table line of the test's own: two boxes, each its id, model and levels"
        decision: "spec.md:US2-S9"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "README sections in their places; two glossary terms under Equipment"
        decision: "spec.md:US2-S10"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "never answers: starting at 20 s, not answering at 30 s; no driver: FAILED_PRECONDITION; ignores settings: INTERNAL; 5 s over one: the old levels at 4 s, the new ones answered after 5 s"
        decision: "spec.md:US2-S11"
      - path: crates/scope-node/tests/accessories.rs
        status: new
        disposition: add
        assertion: "the built program without a mount: ListAccessories answers a list"
        decision: "spec.md:US2-S12"
    preserved_behavior:
      - "every landed service and message of the scope link, by name and number"
      - "a node without accessories answers every landed call as before, and these four with UNIMPLEMENTED"
    checks:
      development:
        - "cargo nextest run -p scope-node --test accessories"
        - "cargo nextest run -p scope-node --test cli --test imaging_service --test health"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-link/proto/scope_node/v1/scope_node.proto
      - crates/scope-node/src/accessories/mod.rs
      - crates/scope-node/src/accessories/dew.rs
      - crates/scope-node/src/accessories/synthetic.rs
      - crates/scope-node/src/accessories/service.rs
      - crates/scope-node/src/lib.rs
      - crates/scope-node/src/service.rs
      - crates/scope-node/src/main.rs
      - crates/scope-node/README.md
      - GLOSSARY.md
      - crates/scope-node/tests/accessories.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-link/proto/scope_node/v1/scope_node.proto
        other_spec: 071-console-reports-every-component
        other_story: US1
        disposition: merge_order
        reason: "US1 of 071 last changed it (27fba91f)"
      - path: crates/scope-node/src/accessories/mod.rs
        other_spec: 099-dew-heaters
        other_story: US3
        disposition: merge_order
        reason: "US3 edits it once US2 has merged"
      - path: crates/scope-node/src/lib.rs
        other_spec: 071-console-reports-every-component
        other_story: US1
        disposition: merge_order
        reason: "US1 of 071 last changed it (27fba91f)"
      - path: crates/scope-node/src/service.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US1
        disposition: merge_order
        reason: "US1 of 076 last changed it (1aa68edd)"
      - path: crates/scope-node/src/main.rs
        other_spec: 099-dew-heaters
        other_story: US1
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 24)"
      - path: crates/scope-node/src/main.rs
        other_spec: 071-console-reports-every-component
        other_story: US2
        disposition: merge_order
        reason: "US2 of 071 last changed it (0c55f312)"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US3
        disposition: merge_order
        reason: "US3 edits it once US2 has merged"
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US1
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 24)"
      - path: crates/scope-node/README.md
        other_spec: 097-camera-settings-after-a-restart
        other_story: US1
        disposition: merge_order
        reason: "US1 of 097 last changed it (36dfaff3)"
      - path: GLOSSARY.md
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US8
        disposition: merge_order
        reason: "US8 of 101 last changed it (ac6c14e8)"
    open_questions: []
  US3:
    tests:
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "after getProperties: search off, DEVICE_PORT, CONNECT, each after its answer; nothing more in 60 s of good polls"
        decision: "spec.md:US3-S1"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "the search or the port refused with Ok, with Alert, or unanswered: no CONNECTION, the driver let go, each its words"
        decision: "spec.md:US3-S2"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "starting before the sensors were read, even after a good poll; then ready with seven values; 25 s: its words, and ready after"
        decision: "spec.md:US3-S3"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "nan, nan and 0: ready without the three air readings; numbers again: with them"
        decision: "spec.md:US3-S4"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "120 s of uptime alone: ready with the same readings throughout"
        decision: "spec.md:US3-S5"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "T+29 ready, T+31 not answering, a weather set between; nothing sent; the next good poll: ready"
        decision: "spec.md:US3-S6"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "Alert, no answer in 15 s, disconnected, ended: each its words, one connection in 10 minutes; used again: a second"
        decision: "spec.md:US3-S7"
      - path: crates/scope-node/tests/powerbox_program.rs
        status: new
        disposition: add
        assertion: "a stand-in: ready, HOME /nonexistent, the by-id port; unplugged: process gone in 5 s; silent after an Alert: gone in 5 s; no program: no driver"
        decision: "spec.md:US3-S8"
    preserved_behavior:
      - "the camera adapter and every landed INDI test, unedited; in its file only visibility changes"
      - "US2's scenarios, unedited"
    checks:
      development:
        - "cargo nextest run -p scope-node --test powerbox --test powerbox_program"
        - "cargo nextest run -p scope-node indi"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-node/src/accessories/powerbox.rs
      - crates/scope-node/src/accessories/program.rs
      - crates/scope-node/src/accessories/mod.rs
      - crates/scope-node/src/imaging/indi/mod.rs
      - crates/scope-node/src/imaging/indi/protocol.rs
      - crates/scope-node/README.md
      - crates/scope-node/tests/powerbox.rs
      - crates/scope-node/tests/powerbox_program.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/src/accessories/powerbox.rs
        other_spec: 099-dew-heaters
        other_story: US4
        disposition: merge_order
        reason: "US4 edits it once US3 has merged"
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
        reason: "each in its own lines (plan.md trap 24)"
      - path: crates/scope-node/tests/powerbox.rs
        other_spec: 099-dew-heaters
        other_story: US4
        disposition: merge_order
        reason: "US4 edits it once US3 has merged"
    open_questions: []
  US4:
    tests:
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "A 50 alone: AUTO_DEW off, then one DEW_PWM of 50 and 40, both ways, also when the poll between brings 0 and 0; Alert, an empty poll, then 49.80 still as Alert: it succeeds; 49.8039 left alone goes out as 49.81"
        decision: "spec.md:US4-S1"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "automatic: AUTO_DEW INDI_ENABLED and nothing else; done at the first poll that has it; none in 10 s: its words"
        decision: "spec.md:US4-S2"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "three failures from automatic: AUTO_DEW on once, 10 s after the write that failed, then each its words, at most 10 s later; an off answered after 12 s: its words, and the box reads on automatic"
        decision: "spec.md:US4-S3"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "by hand, not taken: its words, nothing more sent"
        decision: "spec.md:US4-S4"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "starting or not answering: nothing sent, refused; let go in flight: its words, the stream dropped; let go by hand: nothing sent; two at once: one after the other"
        decision: "spec.md:US4-S5"
      - path: crates/scope-node/tests/powerbox.rs
        status: new
        disposition: add
        assertion: "the documents, the ADR and the list of them hold what US4-S6 names"
        decision: "spec.md:US4-S6"
    preserved_behavior:
      - "US3's scenarios, unedited"
    checks:
      development:
        - "cargo nextest run -p scope-node --test powerbox"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-node/src/accessories/powerbox.rs
      - crates/scope-node/README.md
      - docs/guide/scope-node.md
      - docs/hardware.md
      - docs/parts-list.md
      - docs/safety-and-security.md
      - docs/README.md
      - docs/adr/0004-accessory-drivers-run-as-the-nodes-children.md
      - crates/scope-node/tests/powerbox.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/README.md
        other_spec: 099-dew-heaters
        other_story: US1
        disposition: concurrent
        reason: "each in its own lines (plan.md trap 24)"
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
      - path: crates/finder/tests/console/accessories.rs
        status: new
        disposition: add
        assertion: "30 s at rest: one entry, ready, its five readings and two heaters; 1 start"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/console/accessories.rs
        status: new
        disposition: add
        assertion: "nine kinds of work: waiting at 10 and 20 s, no dew, 0 starts; at rest: 0 starts at 8 s, ready within 30 s"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/console/accessories.rs
        status: new
        disposition: add
        assertion: "four plugs in an hour: 3 starts and not_answering; six hours after the first: a fourth; a minute later: no fifth"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/accessories.rs
        status: new
        disposition: add
        assertion: "silent: not_answering within 10 s, 1 start in an hour; back: ready within 10 s"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/console/accessories.rs
        status: new
        disposition: add
        assertion: "out: not_plugged_in within 10 s; in: ready within 30 s, 2 starts; out and in within 1 s: 3 starts"
        decision: "spec.md:US5-S5"
      - path: crates/finder/tests/console/accessories.rs
        status: new
        disposition: add
        assertion: "link down: no_link, no dew; back: ready, 1 start; a new node: 2 starts"
        decision: "spec.md:US5-S6"
      - path: crates/finder/tests/console/accessories.rs
        status: new
        disposition: add
        assertion: "no accessory, no node, and one of a kind the console does not know: an empty list; the last one 0 starts"
        decision: "spec.md:US5-S7"
      - path: crates/finder/tests/cli/sim_with.rs
        status: new
        disposition: add
        assertion: "--with dew-heaters: ready within 30 s; --simulate alone: empty; the two refusals"
        decision: "spec.md:US5-S8"
      - path: crates/finder/tests/console/accessories.rs
        status: new
        disposition: add
        assertion: "README: the section with the rules, the states and the starts, and the API row"
        decision: "spec.md:US5-S9"
    preserved_behavior:
      - "every landed console test, unedited: a console without with_accessories answers an empty list"
      - "--simulate without --with, as today"
    checks:
      development:
        - "cargo nextest run -p finder --test console accessories"
        - "cargo nextest run -p finder --test cli sim_with"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/accessories/mod.rs
      - crates/finder/src/accessories/routes.rs
      - crates/finder/src/link.rs
      - crates/finder/src/api.rs
      - crates/finder/src/lib.rs
      - crates/finder/src/main.rs
      - crates/finder/src/simulate.rs
      - crates/simulator/src/node.rs
      - crates/finder/README.md
      - crates/finder/tests/console/accessories.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/cli/sim_with.rs
      - crates/finder/tests/cli/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/accessories/mod.rs
        other_spec: 099-dew-heaters
        other_story: US6
        disposition: merge_order
        reason: "US6 edits it once US5 has merged"
      - path: crates/finder/src/link.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US2
        disposition: merge_order
        reason: "US2 of 062 last changed it (f8427fd2)"
      - path: crates/finder/src/api.rs
        other_spec: 094-a-sky-position-is-a-target
        other_story: US1
        disposition: merge_order
        reason: "US1 of 094 last changed it (bb2ac423)"
      - path: crates/finder/src/lib.rs
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US1
        disposition: merge_order
        reason: "US1 of 101 last changed it (b680572d)"
      - path: crates/finder/src/main.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "US11 of 077 last changed it (7e1013f8)"
      - path: crates/finder/src/simulate.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "US15 of 062 last changed it (11e7c64f)"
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
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US8
        disposition: merge_order
        reason: "US8 of 101 last changed it (ac6c14e8)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 099-dew-heaters
        other_story: US6
        disposition: merge_order
        reason: "US6 edits it once US5 has merged"
      - path: crates/finder/tests/console/main.rs
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US8
        disposition: merge_order
        reason: "US8 of 101 last changed it (ac6c14e8)"
      - path: crates/finder/tests/cli/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "US15 of 062 last changed it (11e7c64f)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/tests/console/accessory_problems.rs
        status: new
        disposition: add
        assertion: "dew point 3.0, air 10.0, 8.1, 8.0, 8.9, 9.0, 9.1, 8.1: likely false, false, true, true, true, false, false"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/console/accessory_problems.rs
        status: new
        disposition: add
        assertion: "60 %, A pulled: none at 50 s, no_current [A] at 75 s, none within 10 s of its return; 44.7 % none in 5 minutes; 45.0 % [A, B]; found, then 25 %: still at 9 minutes, none at 11"
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/console/accessory_problems.rs
        status: new
        disposition: add
        assertion: "by hand in damp air: off [B], off [A, B]; on automatic at 0 %, and in dry air: none"
        decision: "spec.md:US6-S3"
      - path: crates/finder/tests/console/accessory_problems.rs
        status: new
        disposition: add
        assertion: "sensor pulled: three readings missing within 10 s, none at 50 s, no_air at 75 s, none within 10 s of its return"
        decision: "spec.md:US6-S4"
      - path: crates/finder/tests/console/accessory_problems.rs
        status: new
        disposition: add
        assertion: "gone within 10 s and until 8 h after the last reading; then none or no_answer; never answered: no_answer; a fourth plug: held; waiting: none"
        decision: "spec.md:US6-S5"
      - path: crates/finder/tests/console/accessory_problems.rs
        status: new
        disposition: add
        assertion: "unplugged 10 s after the start: vanished until it is plugged in or 8 h have passed; 60 s after: none"
        decision: "spec.md:US6-S6"
      - path: crates/finder/tests/console/accessory_problems.rs
        status: new
        disposition: add
        assertion: "no driver: not_answering and no_driver"
        decision: "spec.md:US6-S7"
      - path: crates/finder/tests/console/accessory_problems.rs
        status: new
        disposition: add
        assertion: "two faults at once: no_current before off, no_air before no_current"
        decision: "spec.md:US6-S8"
      - path: crates/finder/tests/console/status_accessories.rs
        status: new
        disposition: add
        assertion: "the group right before MCP, one row, its words by state, and every look row of the table; no row and no group"
        decision: "spec.md:US6-S9"
      - path: crates/finder/tests/console/status_accessories.rs
        status: new
        disposition: add
        assertion: "each problem on a console of its own: equipment stays done, and every other row keeps its state"
        decision: "spec.md:US6-S10"
      - path: crates/finder/tests/console/status_accessories.rs
        status: new
        disposition: add
        assertion: "README: the status line, each problem and its numbers"
        decision: "spec.md:US6-S11"
      - path: crates/finder/tests/console/status_docs.rs
        status: existing
        disposition: replace
        assertion: "the status table has 15 lines; every named line stays"
        decision: "spec.md:US6-S11"
    preserved_behavior:
      - "the status of a rig without accessories, group by group, and every landed status test but the count"
      - "US5's scenarios, unedited"
    checks:
      development:
        - "cargo nextest run -p finder --test console accessor status"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/accessories/problem.rs
      - crates/finder/src/accessories/mod.rs
      - crates/finder/src/status.rs
      - crates/finder/README.md
      - crates/finder/tests/console/accessory_problems.rs
      - crates/finder/tests/console/status_accessories.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status_docs.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/accessories/problem.rs
        other_spec: 099-dew-heaters
        other_story: US7
        disposition: merge_order
        reason: "US7 edits it once US6 has merged"
      - path: crates/finder/src/accessories/mod.rs
        other_spec: 099-dew-heaters
        other_story: US7
        disposition: merge_order
        reason: "US7 edits it once US6 has merged"
      - path: crates/finder/src/status.rs
        other_spec: 096-a-push-and-four-night-faults
        other_story: US4
        disposition: merge_order
        reason: "US4 of 096 last changed it (f5ecc19b)"
      - path: crates/finder/README.md
        other_spec: 099-dew-heaters
        other_story: US7
        disposition: merge_order
        reason: "US7 edits it once US6 has merged"
      - path: crates/finder/tests/console/main.rs
        other_spec: 099-dew-heaters
        other_story: US7
        disposition: merge_order
        reason: "US7 edits it once US6 has merged"
      - path: crates/finder/tests/console/status_docs.rs
        other_spec: 096-a-push-and-four-night-faults
        other_story: US4
        disposition: merge_order
        reason: "US4 of 096 last changed it (f5ecc19b)"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/tests/console/accessory_names.rs
        status: new
        disposition: add
        assertion: "PUT names: 200 with the list and both names; one alone keeps the other; Status says Heater A (Secondary mirror); 24 letters"
        decision: "spec.md:US7-S1"
      - path: crates/finder/tests/console/accessory_names.rs
        status: new
        disposition: add
        assertion: "B named empty: its no_current gone within 10 s, none at 75 s or at 0 % in damp air; both empty and no sensor: none"
        decision: "spec.md:US7-S2"
      - path: crates/finder/tests/console/accessory_names.rs
        status: new
        disposition: add
        assertion: "a new start on the same folder: not_plugged_in with id, kind and model, then both names; session.json has neither id nor name"
        decision: "spec.md:US7-S3"
      - path: crates/finder/tests/console/accessory_names.rs
        status: new
        disposition: add
        assertion: "seen false, then true, also after a new start"
        decision: "spec.md:US7-S4"
      - path: crates/finder/tests/console/accessory_names.rs
        status: new
        disposition: add
        assertion: "POST use: a fourth start within 20 s and no fifth in two minutes; with Track on waiting; ready or starting: no start; not plugged in, and link down: 409 and their words"
        decision: "spec.md:US7-S5"
      - path: crates/finder/tests/console/accessory_names.rs
        status: new
        disposition: add
        assertion: "DELETE, with and without gone: an empty list, also after a new start, then no names; plugged in, and link down: 409 and their words"
        decision: "spec.md:US7-S6"
      - path: crates/finder/tests/console/accessory_names.rs
        status: new
        disposition: add
        assertion: "each bad body: 400 and nothing changed; not read yet: 409; an unknown id: 404; another site's Origin: 403"
        decision: "spec.md:US7-S7"
      - path: crates/finder/tests/cli/accessory_names.rs
        status: new
        disposition: add
        assertion: "the built program keeps the names; not JSON, and another format: it runs, says so, the old file beside it as .bad"
        decision: "spec.md:US7-S8"
      - path: crates/finder/tests/console/accessory_names.rs
        status: new
        disposition: add
        assertion: "README: what is kept, rule 4 with the end of a night, and three API rows"
        decision: "spec.md:US7-S9"
      - path: crates/finder/tests/console/accessory_names.rs
        status: new
        disposition: add
        assertion: "both ended 10 s after a start, and the node alone: held and 0 starts in 60 s; use, or a new plug: a start; ended while ready: started by itself"
        decision: "spec.md:US7-S10"
      - path: crates/finder/tests/console/accessory_names.rs
        status: new
        disposition: add
        assertion: "tonight false: left_out, no dew, no problem, no row on Status, the box as it was, use 409; so for 60 s after a new plug, after a new start and at 14 h; 16 h, noon among them: ready by itself; tonight true: ready within 10 s with its problem, 1 start, also for a new console; said at 15:00 UTC: still at 24 h, no more at 28; no site: still at 17 h, no more at 19; one that never answers, unplugged: vanished, with its row"
        decision: "spec.md:US7-S11"
    preserved_behavior:
      - "US5's and US6's scenarios, unedited"
      - "session.json, by content: no accessory is written there"
    checks:
      development:
        - "cargo nextest run -p finder --test console accessor"
        - "cargo nextest run -p finder --test cli accessory_names"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/accessories/kept.rs
      - crates/finder/src/accessories/routes.rs
      - crates/finder/src/accessories/mod.rs
      - crates/finder/src/accessories/problem.rs
      - crates/finder/src/api.rs
      - crates/finder/src/lib.rs
      - crates/finder/src/main.rs
      - crates/finder/README.md
      - crates/finder/tests/console/accessory_names.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/cli/accessory_names.rs
      - crates/finder/tests/cli/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/accessories/routes.rs
        other_spec: 099-dew-heaters
        other_story: US8
        disposition: merge_order
        reason: "US8 edits it once US7 has merged"
      - path: crates/finder/src/accessories/mod.rs
        other_spec: 099-dew-heaters
        other_story: US8
        disposition: merge_order
        reason: "US8 edits it once US7 has merged"
      - path: crates/finder/src/lib.rs
        other_spec: 099-dew-heaters
        other_story: US8
        disposition: merge_order
        reason: "US8 edits it once US7 has merged"
      - path: crates/finder/README.md
        other_spec: 099-dew-heaters
        other_story: US8
        disposition: merge_order
        reason: "US8 edits it once US7 has merged"
      - path: crates/finder/tests/console/main.rs
        other_spec: 099-dew-heaters
        other_story: US8
        disposition: merge_order
        reason: "US8 edits it once US7 has merged"
    open_questions: []
  US8:
    tests:
      - path: crates/finder/tests/console/dew_heat.rs
        status: new
        disposition: add
        assertion: "A 50: 50 and 40 by hand, in the answer, the box and the next GET; 60 and 100; automatic: 40 and 40"
        decision: "spec.md:US8-S1"
      - path: crates/finder/tests/console/dew_heat.rs
        status: new
        disposition: add
        assertion: "with Track on: 200, and Track stays on"
        decision: "spec.md:US8-S2"
      - path: crates/finder/tests/console/dew_heat.rs
        status: new
        disposition: add
        assertion: "ten bodies: 400 with an error, and the box still at 60 and 100 by hand"
        decision: "spec.md:US8-S3"
      - path: crates/finder/tests/console/dew_heat.rs
        status: new
        disposition: add
        assertion: "waiting, starting, not answering, not plugged in, left out, link down: 409 with each one's words; 404; 403"
        decision: "spec.md:US8-S4"
      - path: crates/finder/tests/console/dew_heat.rs
        status: new
        disposition: add
        assertion: "ignored, on automatic at the level asked for, and by hand: 502 with what stands; 60 s over it: 502 after 35 s; the function's two other words"
        decision: "spec.md:US8-S5"
      - path: crates/finder/tests/mcp/accessories.rs
        status: new
        disposition: add
        assertion: "three tools, each as its routes, in answers and words; none or two arguments of set_accessory: an error; tonight false: left_out; what each description says, use, forget and tonight too"
        decision: "spec.md:US8-S6"
      - path: crates/finder/tests/mcp/accessories.rs
        status: new
        disposition: add
        assertion: "one box: no id needed; two: an error with both ids, and with an id the right one; none: an error"
        decision: "spec.md:US8-S7"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: existing
        disposition: replace
        assertion: "57 tools listed and on the four pages; seven groups; the Imaging plan row stays"
        decision: "spec.md:US8-S8"
      - path: crates/finder/tests/motion/imaging_plan_kept.rs
        status: existing
        disposition: replace
        assertion: "docs/architecture.md says 57 tools"
        decision: "spec.md:US8-S8"
      - path: crates/finder/tests/mcp/accessories.rs
        status: new
        disposition: add
        assertion: "the guide's row Accessories (3) names the three; README: the route and the tools; the architecture page's sentence"
        decision: "spec.md:US8-S8"
    preserved_behavior:
      - "every landed tool, by name and answer"
      - "US5's to US7's scenarios, unedited"
    checks:
      development:
        - "cargo nextest run -p finder --test console dew_heat"
        - "cargo nextest run -p finder --test mcp accessories imaging_plan"
        - "cargo nextest run -p finder --test motion imaging_plan_kept"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/accessories/heat.rs
      - crates/finder/src/accessories/routes.rs
      - crates/finder/src/accessories/mod.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/src/lib.rs
      - crates/finder/README.md
      - PRODUCT.md
      - README.md
      - docs/architecture.md
      - docs/guide/quick-start.md
      - docs/guide/console.md
      - crates/finder/tests/console/dew_heat.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/mcp/accessories.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/tests/mcp/imaging_plan.rs
      - crates/finder/tests/motion/imaging_plan_kept.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US8
        disposition: merge_order
        reason: "US8 of 101 last changed it (ac6c14e8)"
      - path: PRODUCT.md
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US8
        disposition: merge_order
        reason: "US8 of 101 last changed it (ac6c14e8)"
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
      - path: docs/guide/console.md
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US1
        disposition: merge_order
        reason: "US1 of 032 last changed it (e6f49080)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US8
        disposition: merge_order
        reason: "US8 of 101 last changed it (ac6c14e8)"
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
  US9:
    tests:
      - path: crates/finder/web/src/test/heaters.test.tsx
        status: new
        disposition: add
        assertion: "the row after Camera with its words and mark, for each line of the table and in no_link"
        decision: "spec.md:US9-S1"
      - path: crates/finder/web/src/test/heaters.test.tsx
        status: new
        disposition: add
        assertion: "an empty list, and a 404: no dew heaters on the page, the dots or Start; emptied: the panel closes"
        decision: "spec.md:US9-S2"
      - path: crates/finder/web/src/test/heaters.test.tsx
        status: new
        disposition: add
        assertion: "the line above the sheet for each line of the table; it leads to the panel, and once pressed it stays away; gone pressed, then vanished: its line comes, before the mount's; pressed 200 s ago, the page opened again, the list last: it stays away"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/test/heaters.test.tsx
        status: new
        disposition: add
        assertion: "at dawn, and once a night's list has ended: the two Dew likely lines, and none of the others"
        decision: "spec.md:US9-S4"
      - path: crates/finder/web/src/test/heaters.test.tsx
        status: new
        disposition: add
        assertion: "the panel's paragraph for each line of the table, the air, and the levels in words"
        decision: "spec.md:US9-S5"
      - path: crates/finder/web/src/test/heaters.test.tsx
        status: new
        disposition: add
        assertion: "the panel of a new box: one PUT of seen true; no line and no New after it"
        decision: "spec.md:US9-S6"
      - path: crates/finder/web/src/test/heaters.test.tsx
        status: new
        disposition: add
        assertion: "Start: the row last while new, not plugged in, by hand or with a problem; else not there; vanished with the mount, the finder camera and the camera silent in turn: Restart the telescope's computer., there and in that part's panel"
        decision: "spec.md:US9-S7"
      - path: crates/finder/web/e2e/heaters.spec.ts
        status: new
        disposition: add
        assertion: "nine sizes, two lights, every state: nothing cut off or scrolled, Done or Stop on the screen, only red in red light; Start with seven rows; two columns sideways"
        decision: "spec.md:US9-S8"
      - path: crates/finder/web/src/test/heaters.test.tsx
        status: new
        disposition: add
        assertion: "the tour's row and its words, and dew.ts in the README's table"
        decision: "spec.md:US9-S9"
    preserved_behavior:
      - "every landed test of the page, unedited: 1847 passed with the try-out in place"
      - "the words, the rows, their order and the layout of the menu, Start and every panel of a telescope without accessories. Only sizes change: below 380 px of height a row is 46 px high in place of 50; on an upright phone under 340 px wide the buttons of a choice have 4 px beside their words in place of 8; a Start with seven rows may have them 23 px high in place of 25, and its small button 27 px in place of 32; and a word longer than its row breaks"
    checks:
      development:
        - "npm --prefix crates/finder/web test"
        - "npm --prefix crates/finder/web run e2e -- --project page"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/regression/look.spec.ts
      - crates/finder/web/src/dew.ts
      - crates/finder/web/src/sheets/Dew.tsx
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/actions.ts
      - crates/finder/web/src/console.ts
      - crates/finder/web/src/gear.ts
      - crates/finder/web/src/guide.ts
      - crates/finder/web/src/trouble.ts
      - crates/finder/web/src/ui.ts
      - crates/finder/web/src/look/scope.css
      - crates/finder/web/src/parts/Over.tsx
      - crates/finder/web/src/sheets/Part.tsx
      - crates/finder/web/src/stages/Start.tsx
      - crates/finder/web/src/README.md
      - crates/finder/web/playwright.config.ts
      - docs/console-tour.md
      - crates/finder/web/src/test/heaters.test.tsx
      - crates/finder/web/e2e/heaters.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/actions.ts
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US10
        disposition: merge_order
        reason: "US10 of 101 last changed it (4eb97a12)"
      - path: crates/finder/web/src/guide.ts
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US10
        disposition: merge_order
        reason: "US10 of 101 last changed it (4eb97a12)"
      - path: crates/finder/web/src/console.ts
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US9
        disposition: merge_order
        reason: "US9 of 101 last changed it (70069892)"
      - path: crates/finder/web/src/README.md
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US9
        disposition: merge_order
        reason: "US9 of 101 last changed it (70069892)"
      - path: crates/finder/web/src/dew.ts
        other_spec: 099-dew-heaters
        other_story: US10
        disposition: merge_order
        reason: "US10 edits it once US9 has merged"
      - path: crates/finder/web/src/sheets/Dew.tsx
        other_spec: 099-dew-heaters
        other_story: US10
        disposition: merge_order
        reason: "US10 edits it once US9 has merged"
      - path: crates/finder/web/src/api.ts
        other_spec: 099-dew-heaters
        other_story: US10
        disposition: merge_order
        reason: "US10 edits it once US9 has merged"
      - path: crates/finder/web/src/api.ts
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US9
        disposition: merge_order
        reason: "US9 of 101 last changed it (70069892)"
      - path: crates/finder/web/src/actions.ts
        other_spec: 099-dew-heaters
        other_story: US10
        disposition: merge_order
        reason: "US10 edits it once US9 has merged"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 094-a-sky-position-is-a-target
        other_story: US3
        disposition: merge_order
        reason: "US3 of 094 last changed it (5535aaaf)"
      - path: docs/console-tour.md
        other_spec: 099-dew-heaters
        other_story: US10
        disposition: merge_order
        reason: "US10 edits it once US9 has merged"
      - path: docs/console-tour.md
        other_spec: 101-a-mosaic-lines-up-with-the-camera
        other_story: US10
        disposition: merge_order
        reason: "US10 of 101 last changed it (4eb97a12)"
      - path: crates/finder/web/e2e/heaters.spec.ts
        other_spec: 099-dew-heaters
        other_story: US10
        disposition: merge_order
        reason: "US10 edits it once US9 has merged"
    open_questions: []
  US10:
    tests:
      - path: crates/finder/web/src/test/sockets.test.tsx
        status: new
        disposition: add
        assertion: "no names, on automatic: the question, two sockets with four answers each, none picked"
        decision: "spec.md:US10-S1"
      - path: crates/finder/web/src/test/sockets.test.tsx
        status: new
        disposition: add
        assertion: "Secondary on A: one PUT for both; then Nothing on B: B alone; Nothing or Other first: A alone; Finder, then Secondary: both put right"
        decision: "spec.md:US10-S2"
      - path: crates/finder/web/src/test/sockets.test.tsx
        status: new
        disposition: add
        assertion: "the row What they warm under the levels in every ready state, its small words; pressed: the answers picked"
        decision: "spec.md:US10-S3"
      - path: crates/finder/web/src/test/sockets.test.tsx
        status: new
        disposition: add
        assertion: "with a problem, and by hand: no question; the row, and Nothing on B: B alone; the old problem still in the answer: spoken of as none"
        decision: "spec.md:US10-S4"
      - path: crates/finder/web/src/test/sockets.test.tsx
        status: new
        disposition: add
        assertion: "not_answering with four problems: Try again with its small words, one POST, no Forget it"
        decision: "spec.md:US10-S5"
      - path: crates/finder/web/src/test/sockets.test.tsx
        status: new
        disposition: add
        assertion: "not plugged in, without a problem and with gone: Forget it, one DELETE, no Try again, and the panel closes"
        decision: "spec.md:US10-S6"
      - path: crates/finder/web/src/test/sockets.test.tsx
        status: new
        disposition: add
        assertion: "every other state, vanished too: neither; a refusal stands on the panel"
        decision: "spec.md:US10-S7"
      - path: crates/finder/web/e2e/heaters.spec.ts
        status: new
        disposition: add
        assertion: "the question, What they warm, Try again, Forget it, Not tonight and Use them tonight in nine sizes and two lights; Socket A on one line, its answers within the row; sideways two rows beside each other"
        decision: "spec.md:US10-S8"
      - path: crates/finder/web/src/test/sockets.test.tsx
        status: new
        disposition: add
        assertion: "the tour says what each of them does"
        decision: "spec.md:US10-S8"
      - path: crates/finder/web/src/test/sockets.test.tsx
        status: new
        disposition: add
        assertion: "Not tonight in each state that has it and in no other, one PUT; left_out: its row's words and ring, no line, no mark, no row on Start, its paragraph, Use them tonight and one PUT; with vanished: spoken of as before"
        decision: "spec.md:US10-S9"
    preserved_behavior:
      - "US9's scenarios, unedited"
      - "every landed test of the page, unedited"
    checks:
      development:
        - "npm --prefix crates/finder/web test"
        - "npm --prefix crates/finder/web run e2e -- --project page"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/dew.ts
      - crates/finder/web/src/sheets/Dew.tsx
      - crates/finder/web/src/actions.ts
      - crates/finder/web/src/api.ts
      - docs/console-tour.md
      - crates/finder/web/src/test/sockets.test.tsx
      - crates/finder/web/e2e/heaters.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/dew.ts
        other_spec: 099-dew-heaters
        other_story: US11
        disposition: merge_order
        reason: "US11 edits it once US10 has merged"
      - path: crates/finder/web/src/sheets/Dew.tsx
        other_spec: 099-dew-heaters
        other_story: US11
        disposition: merge_order
        reason: "US11 edits it once US10 has merged"
      - path: crates/finder/web/src/actions.ts
        other_spec: 099-dew-heaters
        other_story: US11
        disposition: merge_order
        reason: "US11 edits it once US10 has merged"
      - path: crates/finder/web/src/api.ts
        other_spec: 099-dew-heaters
        other_story: US11
        disposition: merge_order
        reason: "US11 edits it once US10 has merged"
      - path: docs/console-tour.md
        other_spec: 099-dew-heaters
        other_story: US11
        disposition: merge_order
        reason: "US11 edits it once US10 has merged"
      - path: crates/finder/web/e2e/heaters.spec.ts
        other_spec: 099-dew-heaters
        other_story: US11
        disposition: merge_order
        reason: "US11 edits it once US10 has merged"
    open_questions: []
  US11:
    tests:
      - path: crates/finder/web/src/test/heat.test.tsx
        status: new
        disposition: add
        assertion: "By hand: four levels, Off picked, its sentence, nothing sent; Automatic or closed: still nothing; without names: levels, then the question again; named, after What they warm: levels, then the levels in words; What they warm while looking, by hand from elsewhere, and every heater named empty: no Pick a level"
        decision: "spec.md:US11-S1"
      - path: crates/finder/web/src/test/heat.test.tsx
        status: new
        disposition: add
        assertion: "Full on A: one PUT of 100; One moment and grey until the answer; Low 25, Half 50, Off 0"
        decision: "spec.md:US11-S2"
      - path: crates/finder/web/src/test/heat.test.tsx
        status: new
        disposition: add
        assertion: "60 and 45 stand in place of Half, 10 in place of Low, 75 in place of Half"
        decision: "spec.md:US11-S3"
      - path: crates/finder/web/src/test/heat.test.tsx
        status: new
        disposition: add
        assertion: "Automatic: one PUT of auto true, and words again"
        decision: "spec.md:US11-S4"
      - path: crates/finder/web/src/test/heat.test.tsx
        status: new
        disposition: add
        assertion: "refused: its words, and 60% picked again; pressed again at once: One moment"
        decision: "spec.md:US11-S5"
      - path: crates/finder/web/src/test/heat.test.tsx
        status: new
        disposition: add
        assertion: "unanswered and closed: the wide button and Stop work; refused then: the page says so with Dew heaters before it"
        decision: "spec.md:US11-S6"
      - path: crates/finder/web/e2e/heat.spec.ts
        status: new
        disposition: add
        assertion: "the built console with --with dew-heaters: names, Full, Automatic, and GET agrees each time"
        decision: "spec.md:US11-S7"
      - path: crates/finder/web/e2e/heaters.spec.ts
        status: new
        disposition: add
        assertion: "automatic, by hand and odd levels, also with names of 24 letters, in several words and in one, in nine sizes and two lights"
        decision: "spec.md:US11-S8"
      - path: crates/finder/web/src/test/heat.test.tsx
        status: new
        disposition: add
        assertion: "the tour says what By hand does"
        decision: "spec.md:US11-S8"
    preserved_behavior:
      - "US9's and US10's scenarios, unedited"
      - "every landed test of the page, unedited"
    checks:
      development:
        - "npm --prefix crates/finder/web test"
        - "npm --prefix crates/finder/web run e2e -- --project page --project heaters"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/dew.ts
      - crates/finder/web/src/sheets/Dew.tsx
      - crates/finder/web/src/actions.ts
      - crates/finder/web/src/api.ts
      - crates/finder/web/playwright.config.ts
      - docs/console-tour.md
      - crates/finder/web/src/test/heat.test.tsx
      - crates/finder/web/e2e/heat.spec.ts
      - crates/finder/web/e2e/heaters.spec.ts
    no_write_reason: ""
    shared_writes: []
    open_questions: []
```
