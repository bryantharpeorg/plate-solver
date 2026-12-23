---
state: draft
depends_on_landed: ["030-imaging-camera-link", "039-mount-replies-in-step", "045-node-runs-finder-over-indi", "062-console-keeps-a-setup-checklist", "069-observe-shows-one-target-first", "071-console-reports-every-component", "076-small-faults-need-no-hand", "077-imaging-plan-runs-the-night", "092-imaging-plan-safety-and-endings", "094-a-sky-position-is-a-target", "096-a-push-and-four-night-faults", "097-camera-settings-after-a-restart", "098-a-mosaic-panel-for-stars-only"]
---
<!--
Drafted 2026-12-22 by the plate-solver operator session, at the owner's word ("Draft the spec"), on the
scope agreed the same evening. Read against `main` at e6253013; every `path:line` was opened there. The
driver's behaviour was read in INDI 1.9.9's source. Nothing was built, and nothing was tried on the dew
controller: plan.md § Outside the factory lists the bench check that comes before the flip. No story
carries a `persona:` line: each takes the default builder.
-->
# Feature Specification: Dew Heaters

**Feature Branch**: `099-dew-heaters`

**Created**: 2026-12-22

**Status**: Draft

**Input**: "What do we need to do to plate-solver to add support for my dew heaters and the dew
controller? ... theres one for the finder and one for the secondary." The equipment is a Pegasus Astro
Pocket Powerbox Micro with an AstroZap AZ-701 band on the finder camera and a Kendrick 2029-L heater on
the secondary mirror. On the field night of 2026-12-19 dew covered the secondary mirror by dawn and held
up the flats, and the power station's 12 V output had switched itself off without the console saying so
(`docs/field/2026-12-19-crash-test-and-a-narrowband-night.md:121`).

**The rule**: the dew controller runs the heaters, and plate-solver reads it. The console shows the air,
the dew point and each heater, says when a heater draws nothing or the 12 V input is low, and changes a
heater only when someone asks.

## Clarifications

### Session 2026-12-22 (the owner's scope)

- Q: What is in it? → A: The scope node reaches the controller through INDI, with a simulated one for
  tests; Status shows the air, the dew point and each heater; Auto-Dew, or a percentage for each heater,
  is set on the page and over MCP; and there are two warnings, a heater that draws nothing and lost 12 V.
- Q: What stays out? → A: The controller's four 12 V outputs. They switch together, so one wrong tap
  could cut the power of whatever is plugged in.

### Session 2026-12-22 (settled while drafting)

- Q: Who holds the mirrors above the dew point? → A: The controller. Its own Auto-Dew reads the air and
  sets both channels every 10 s, with no computer. A second control loop here would fight it.
- Q: What happens to the heaters when the console, the node or INDI stops? → A: Nothing. The controller goes
  on as it was. The node also changes nothing when it connects.
- Q: What does setting a percentage do while Auto-Dew is on? → A: It turns Auto-Dew off first. The heaters
  are on Auto-Dew or on two percentages, never on both.
- Q: Can one heater be set alone? → A: A change names both. The driver answers a change that names one
  channel as failed, though it has set it, and one rule is easier to read on the page and over MCP.
- Q: When are the readings stale? → A: The driver sends a value only when it changes, and says nothing when
  the controller stops answering, but it sends its uptime at the end of every poll. The readings are good
  while that uptime keeps coming, and gone 30 s after the last one.
- Q: Can INDI's driver disturb the mount? → A: Yes, today. When it cannot connect it tries every serial port,
  the mount's included, and the node leaves the mount's port open to other programs. The node turns that
  search off before anything else (US3), and it takes the mount's port for itself (US1).
- Q: What if a change fails half way? → A: The percentages need Auto-Dew off first, so a failure after that would
  leave the heaters at their last level with nothing following the air. When a change that found Auto-Dew on
  fails, the node turns Auto-Dew on again.
- Q: Does Status's INDI row count the controller? → A: No. That row's words tell the reader to check the
  cameras' cables. The controller has a row of its own.
- Q: What does lost 12 V look like? → A: Not known until the bench check. If the controller stays up on USB
  its input reads low; if it goes dark it stops answering. Both are down, each with its own words.

**What this spec tightens, quoted.** Since 024 FR-018 the node opens the mount's port again after a lost
link while it still holds the old one for Stop. A lock alone would break that, so US1 also says how the
port is opened again. 071 counts 14 lines in the README's status table; it becomes 16.
092 counts 54 MCP tools; they become 56.

### Out of scope

- The controller's 12 V outputs, its adjustable output, its lights, its settings at power-on and its reboot.
- Auto-Dew's aggressiveness. INDI's driver has no such setting; it is set once in the maker's program.
- Dew control of our own, and any other controller. The port is neutral, so another adapter can follow.
- The air's readings in a run's record, a warning at the start of an imaging run when the heaters are off,
  and phone alerts. Each is its own work.

## Owner decisions

Open. The draft is written as the first answer of each.

1. **Where the controls go on the page.** US7 puts them on today's Tools page. A new front end is being
   made at the same time. (a) Keep US7. (b) Drop US7; the new front end draws the same block from
   `/api/dew`, and until then the heaters are set over MCP. Nothing else in this spec depends on US7.
2. **Whether anything turns the heaters off.** (a) Nothing does: they stay as they were at the end of a run
   or a plan, because flats at dawn need a clear mirror. Both at full power draw about 10.5 W. (b) The
   imaging plan turns them off when it ends.

## Owner approvals

Open.

1. **`crates/finder/tests/console/status_docs.rs:53-56`** (US5): the count of lines in the README's status
   table goes from 14 to 16. Every line it names stays.
2. **`crates/finder/tests/mcp/imaging_plan.rs:568-600`** (US6): the test's name, its count and its page
   counts go from 54 to 56, and the guide's sentence from six groups to seven. The Imaging plan row it reads
   stays.
3. **`crates/finder/tests/motion/imaging_plan_kept.rs:152-155`** (US6): `54 tools` becomes `56 tools`.
4. **The scope link gains a service**, `ScopeNodeDew` (US2). Nothing in it changes: an older node answers
   `UNIMPLEMENTED`, and an older console never calls it.
5. **INDI's `indi_pegasus_ppba` runs on the scope node's computer** (US3, US4). It comes in the package that
   already gives `indiserver` there, runs as its own process and is not linked. No crate is added.

## User Scenarios & Testing *(mandatory)*

- **The gate command.** The Rust scenarios run in `cargo nextest run --workspace --all-targets
  --all-features --locked`, the page's in `npm test` and `CI=1 npm run e2e`.
- **The simulated controller** reads 12.6 V in, air at 4.0 °C, humidity 88 % and a dew point of 2.2 °C.
  Its heaters draw 0.20 A (A) and 0.70 A (B) at 100 %, and in proportion below. It starts with Auto-Dew
  on, which holds both at 40 %: 0.08 A and 0.28 A. A test can unplug a heater, set the input voltage, stop
  it answering, or have it refuse changes with given words. An unplugged heater draws 0.00 A, and so does
  every heater while the input is under 11.0 V.
- **The simulated INDI server** plays one hand-written script for each connection and fails the test when
  the adapter sends anything the script does not expect, or in another order
  (`crates/scope-node/tests/support/mod.rs:362`).
- **Oracles.** The literals above, the hand-written scripts, INDI 1.9.9's driver as plan.md § The driver
  quotes it, and times added up from the waits plan.md names. A voltage, a current, a temperature and a
  humidity agree within 0.001; a percentage from the API is exact.

### User Story 1 - The scope node keeps the mount's serial port to itself (Priority: P1)

As the observer, no other program on the scope node's computer can open the mount's cable while the node
runs, so nothing but the node ever writes to the mount.

**Why this priority**: it removes a hazard that INDI's serial drivers bring, and it holds with or without a
dew controller.

**Independent Test**: `crates/scope-node/tests/mount_port.rs`, new, on a pseudo-terminal in real time.

**Acceptance Scenarios**:

1. **US1-S1. Another program is refused.** **Given** a pseudo-terminal opened by
   `serial::Port::new(<its path>).open()`, **When** the test opens the same path for reading and writing,
   **Then** the open fails with the system error `EBUSY`; the port reads a byte written at the other end.
2. **US1-S2. The node can open its own port again.** **Given** a `serial::Port` whose first `open()` gave a
   stream that is still held, **When** `open()` is called again, **Then** it succeeds, and after it an open of
   the same path by the test still fails with `EBUSY`.
3. **US1-S3. A lost mount comes back.** **Given** a `MountLink` on a `serial::Port` over a pseudo-terminal, with
   the crate's motor-board emulator at its other end and the link connected, **When** the emulator is powered
   off, the axis is read until the link is lost, and the emulator is powered on again, **Then** within 10 s
   `connected()` is true, `resets()` is 1, and an open of the path by the test fails with `EBUSY`.
4. **US1-S4. A port that has gone is let go.** **Given** a `serial::Port` on a symbolic link to a
   pseudo-terminal, opened once, its stream dropped, and the link then removed, **When** `open()` is called,
   **Then** it fails with `NotFound`, and the test can open the pseudo-terminal itself.
5. **US1-S5. The README says so.** **Given** `crates/scope-node/README.md`, **When** its section `## The mount
   link` is read, **Then** it holds `Another program that opens the mount's serial device while the node runs
   gets "Device or resource busy"`, that this includes `--probe-mount`, and that a program run as root is not
   kept out.

### User Story 2 - The scope node has a dew controller port and a simulated controller (Priority: P1)

As the observer, I name my dew controller and its two heaters in the scope node's config, and the scope link
carries its readings and takes a change.

**Why this priority**: every later story reads or fills this port.

**Independent Test**: `crates/scope-node/tests/dew_config.rs` and `crates/scope-node/tests/dew_service.rs`, new.

**Acceptance Scenarios**:

1. **US2-S1. The config names it.** **Given** a config with
   `[dew]`, `adapter = "simulated"`, `heater_a = "Finder camera"` and `heater_b = "Secondary mirror"`, **When**
   `scope-node --check-config` prints it, **Then** the output holds the lines `[dew]`, `adapter =
   "simulated"`, `heater_a = "Finder camera"` and `heater_b = "Secondary mirror"`. With `adapter` alone the
   names print as `Heater A` and `Heater B`. With no `[dew]` table it prints `# no dew controller configured`.
2. **US2-S2. A bad table is refused by name.** **Given** the config of a node with `token = "test-token"`,
   **When** its `[dew]` table has no `adapter`, an unknown key `heater_c`, or `heater_a = ""`, **Then** parsing
   fails with a message that holds, in that order, `dew.adapter is required`, `heater_c`, and `dew.heater_a must
   not be empty`, and that never holds `test-token`.
3. **US2-S3. The readings cross the link.** **Given** a node with the simulated controller, its heaters named
   `Finder camera` and `Secondary mirror`, **When** a client with the node's token calls `GetDew`, **Then**
   the reply is answering, with 12.6 V, Auto-Dew on, 4.0 °C, 88 %, 2.2 °C, and two heaters in the order A, B:
   `Finder camera` at 40 % and 0.08 A, `Secondary mirror` at 40 % and 0.28 A.
4. **US2-S4. A percentage turns Auto-Dew off.** **Given** a node with the simulated controller on Auto-Dew,
   **When** a client calls `SetDew` with 50 % for A and 100 % for B, **Then** the reply has Auto-Dew off, A at
   50 % and 0.10 A and B at 100 % and 0.70 A, and `GetDew` then answers the same.
5. **US2-S5. Auto-Dew goes back on.** **Given** a node whose simulated controller holds 50 % and 100 % with
   Auto-Dew off, **When** a client calls `SetDew` for Auto-Dew, **Then** the reply has Auto-Dew on and both
   heaters at 40 %.
6. **US2-S6. A bad change changes nothing.** **Given** a node whose simulated controller holds 50 % and 100 %
   with Auto-Dew off, **When** a client calls `SetDew` with nothing set, with 101 % for A, with -1 % for B, or
   with a percentage that is not a number, **Then** each call is refused as `INVALID_ARGUMENT`, and `GetDew`
   still answers 50 % and 100 % with Auto-Dew off.
7. **US2-S7. A controller that does not answer has no readings.** **Given** a node whose simulated controller has
   stopped answering, **When** a client calls `GetDew` and then `SetDew` for Auto-Dew, **Then** `GetDew` answers
   not answering, with the words `the simulated dew controller is not answering`, the two heaters' names and no
   reading at all, and `SetDew` is refused as `UNAVAILABLE` with the same words.
8. **US2-S8. A node without one says so, and the token guards both calls.** **Given** a node with no dew
   controller, **When** a client calls `GetDew` or `SetDew`, **Then** each is refused as `FAILED_PRECONDITION`
   with `no dew controller configured`. **Given** a node with the simulated controller, **When** a client with a
   wrong token calls either, **Then** each is refused as `UNAUTHENTICATED`.
9. **US2-S9. The documents name the parts.** **Given** `crates/scope-node/README.md` and `GLOSSARY.md`, **When**
   they are read, **Then** the README has a section `## The dew controller` before `## The health service`,
   which still closes the file, and the glossary defines **Dew controller**, **Dew heater** and **Auto-Dew**
   under `### Equipment`.

### User Story 3 - The scope node reads the Powerbox through INDI (Priority: P1)

As the observer, I plug the Powerbox into the scope node's computer, and the node reads it through INDI's own
driver, without that driver ever touching the mount's cable.

**Why this priority**: this is the real controller.

**Independent Test**: `crates/scope-node/tests/indi_dew.rs`, new, in paused time over the simulated INDI server.

**Acceptance Scenarios**:

1. **US3-S1. It connects to its own port and searches no other.** **Given** a fresh driver: one that defines
   `CONNECTION` with `DISCONNECT` on, `DEVICE_PORT` at `/dev/ttyUSB0` and `DEVICE_AUTO_SEARCH` with
   `INDI_ENABLED` on for the device `Pegasus PPBA`, **When** the adapter starts with its port set to
   `/dev/serial/by-id/usb-dew`, as in every scenario of this story, **Then** after `getProperties` it sends exactly
   three elements, each once the one before was answered: `DEVICE_AUTO_SEARCH` with `INDI_DISABLED` on,
   `DEVICE_PORT` with `PORT` at `/dev/serial/by-id/usb-dew`, and `CONNECTION` with `CONNECT` on. It sends nothing
   more in the next 60 s, while a good poll comes each second: a `setTextVector` of `FIRMWARE_INFO` with a number in
   `UPTIME`, whether or not the number has changed.
2. **US3-S2. It never connects while the search is on.** **Given** a fresh driver, **When** it answers
   `DEVICE_AUTO_SEARCH` with `Alert` and `INDI_ENABLED` still on, or does not answer it for 5 s, **Then** the adapter
   sends no `CONNECTION`, closes the connection and tries again 10 s later, and its words are `the INDI driver did not
   turn its port search off`. **When** it takes that and answers `DEVICE_PORT` with `Alert` and its old value, **Then**
   the same follows with the words `the INDI driver did not take the port /dev/serial/by-id/usb-dew`.
3. **US3-S3. Readings start once the controller has been read.** **Given** a driver just connected that defines both
   switches of `AUTO_DEW` off, every number at 0 and `UPTIME` at `NA`, **When** nothing more has come, or one good poll
   alone has come, **Then** the controller is not answering, with the words `waiting for the dew controller's first
   reading`. **When** the driver then sets Auto-Dew on, `DEW_A` 35, `DEW_B` 40, `SENSOR_VOLTAGE` 12.6,
   `SENSOR_DEWA_CURRENT` 0.07, `SENSOR_DEWB_CURRENT` 0.27, `WEATHER_TEMPERATURE` 4.2, `WEATHER_HUMIDITY` 88 and
   `WEATHER_DEWPOINT` 2.4, and a good poll follows, **Then** it is answering with those nine values.
4. **US3-S4. A node that restarts changes no heater.** **Given** a driver already connected, with its search off,
   Auto-Dew off and 60 % and 30 % set, **When** the adapter starts and good polls come each second for 60 s, **Then** it
   sends `getProperties` and nothing else, and it reads Auto-Dew off, 60 % and 30 %. **Given** the same driver with
   its search on, **Then** it also sends `DEVICE_AUTO_SEARCH` with `INDI_DISABLED` on, and nothing else.
5. **US3-S5. Values that do not change are not stale.** **Given** an answering controller, **When** good polls come
   each second for 120 s and no other property is sent, **Then** it answers with the same readings throughout.
6. **US3-S6. A silent controller is gone after 30 s, and is connected again.** **Given** an answering controller whose
   last good poll was at T, **When** nothing more comes but one `setNumberVector` of `WEATHER_PARAMETERS` with the old
   values at T + 20 s, **Then** at T + 29 s it still answers, and at T + 31 s it does not: it has no reading, and its
   words are `the dew controller has not answered for 30 s`. The adapter sends `CONNECTION` with `DISCONNECT` on,
   closes the connection when the driver answers it, or after 20 s without an answer, and 10 s later connects again as
   in US3-S1. Once the controller has been read again it is answering.
7. **US3-S7. A server that is missing is tried again.** **Given** nothing at the server's address, **When** the
   adapter starts, **Then** its words are `cannot reach the INDI server at 127.0.0.1:7624: ` and the cause; with a
   server that defines no `Pegasus PPBA` within 5 s they are `the INDI server at 127.0.0.1:7624 has no device Pegasus
   PPBA`; with a server that closes the connection they are `the INDI server closed the connection`; with a driver
   that deletes the device, or reports `DISCONNECT` on unasked, they are `the dew controller was disconnected`; with
   a driver that answers `CONNECTION` with `Alert`, or not within 15 s, they are `the dew controller did not connect
   on /dev/serial/by-id/usb-dew`. Each is tried again 10 s later, without end.
8. **US3-S8. The config keeps the two cables apart.** **Given** a config whose `[dew]` table has `adapter = "indi"`,
   **When** it has no `port`, an empty `port`, the same `port` as `[mount]`'s `device`, or a `port` that is another
   link to the file that `device` leads to, **Then** parsing fails with `dew.port is required for the indi adapter`,
   `dew.port must not be empty`, and, for the last two, `dew.port is the mount's device`. With `adapter =
   "simulated"`, a `port`, `address` or `device` fails with `dew.port applies only to the indi adapter`, and likewise
   for the other two. A good table that names only its `port` prints `adapter = "indi"`, `address = "127.0.0.1:7624"`,
   `device = "Pegasus PPBA"`, the `port` and both names.

### User Story 4 - The scope node sets the Powerbox through INDI (Priority: P1)

As the observer, a change I ask for reaches both heaters or says why it did not, and a change that fails does not leave
Auto-Dew off behind my back.

**Why this priority**: without it the real controller can be read and not set.

**Independent Test**: `crates/scope-node/tests/indi_dew.rs`, which US3 creates, in paused time over the simulated INDI
server.

**Acceptance Scenarios**:

1. **US4-S1. A percentage goes to both channels at once.** **Given** an answering controller, once on Auto-Dew and once
   with Auto-Dew off, **When** A is set to 50 % and B to 60 %, **Then** in both cases the adapter sends `AUTO_DEW` with
   `INDI_DISABLED` on and, once that is answered, one `DEW_PWM` with `DEW_A` 50 and `DEW_B` 60, and the change succeeds
   when the driver answers with those two values. A later poll that sets `DEW_A` to 49.80 leaves A reading 49.80 %.
2. **US4-S2. Auto-Dew is one switch.** **Given** an answering controller with Auto-Dew off, **When** Auto-Dew is set,
   **Then** the adapter sends `AUTO_DEW` with `INDI_ENABLED` on and nothing else, and the change succeeds when the
   driver answers with that switch on. When it answers `Alert` with `INDI_DISABLED` still on, the change fails with `the
   dew controller did not turn Auto-Dew on`.
3. **US4-S3. A change that fails puts Auto-Dew back.** **Given** an answering controller on Auto-Dew, **When** A is
   set to 50 % and B to 60 % and the driver answers `AUTO_DEW` with `Alert` and `INDI_ENABLED` still on, **Then** no
   `DEW_PWM` is sent and the change fails with `the dew controller did not turn Auto-Dew off`. **When** it takes
   `AUTO_DEW` and answers `DEW_PWM` with `Alert` and the old values, **Then** the change fails with `the dew
   controller did not take the percentages`. **When** it does not answer one of the two for 10 s, **Then** the change
   fails with `the dew controller did not answer within 10 s`. After each of these the adapter sends `AUTO_DEW` with
   `INDI_ENABLED` on, once, and nothing else.
4. **US4-S4. With Auto-Dew off there is nothing to put back.** **Given** an answering controller with Auto-Dew off and
   60 % and 30 % set, **When** A is set to 50 % and B to 60 % and the driver takes `AUTO_DEW` and answers `DEW_PWM`
   with `Alert`, 60 and 30, **Then** the change fails with `the dew controller did not take the percentages`, the
   adapter sends nothing more, and it still reads Auto-Dew off, 60 % and 30 %.
5. **US4-S5. No change without a controller, and none sent twice.** **Given** a controller that is not answering,
   **When** a change is asked for, **Then** nothing is sent and it fails with that state's words. **Given** a change
   whose `AUTO_DEW` has not been answered yet, **When** the server closes the connection, **Then** the change fails
   with `the INDI server closed the connection`, and after the adapter has connected again it sends neither `AUTO_DEW`
   nor `DEW_PWM`.
6. **US4-S6. The guides say how to set it up.** **Given** `docs/guide/scope-node.md`, `docs/safety-and-security.md`,
   `docs/hardware.md` and `docs/parts-list.md`, **When** they are read, **Then** the first shows the `[dew]` table, an
   `ExecStart` that names `indi_asi_ccd indi_pegasus_ppba`, and `dialout` among that unit's groups; the second says that
   anyone who reaches port 7624 can also switch the Powerbox's 12 V outputs; and the last two name the controller and
   both heaters and say they have not been used at the telescope yet.

### User Story 5 - Status shows the air, the heaters and what is wrong with them (Priority: P1)

As the observer, one look at Status tells me the dew point and what each heater is doing, and it warns me when a
heater that is on draws nothing or the 12 V is gone.

**Why this priority**: this is what the night of 2026-12-19 lacked.

**Independent Test**: `crates/finder/tests/console/dew.rs` and `crates/finder/tests/console/status_dew.rs`, new, in
paused time on the simulated controller, and `crates/finder/tests/cli/sim_dew.rs`, new.

In each scenario the simulated controller's heaters are named `Finder camera` and `Secondary mirror`.

**Acceptance Scenarios**:

1. **US5-S1. The console reads it.** **Given** a console paired with a node that has the simulated controller,
   **When** `GET /api/dew` is read within 10 s of the link's start, **Then** it answers `{"state": "ready", "auto":
   true, "input_v": 12.6, "air_c": 4.0, "humidity": 88, "dew_point_c": 2.2, "heaters": [{"key": "a", "name": "Finder
   camera", "percent": 40, "amps": 0.08, "drawing_nothing": false}, {"key": "b", "name": "Secondary mirror",
   "percent": 40, "amps": 0.28, "drawing_nothing": false}]}`.
2. **US5-S2. Status has a group for it.** **Given** the same console, **When** `GET /api/status` is read, **Then**
   the group `Dew heaters` comes right before `MCP`, is `up`, and has four rows, all `up`: `Dew controller`, `Auto-Dew
   on · 12.6 V in`; `Air`, `4.0 °C · humidity 88 % · dew point 2.2 °C`; `Dew heater A` with the model `Finder
   camera`, `40 % · 0.08 A`; `Dew heater B` with the model `Secondary mirror`, `40 % · 0.28 A`. With Auto-Dew off
   the first row's words are `Auto-Dew off · 12.6 V in`.
3. **US5-S3. A heater that draws nothing is a look after a minute.** **Given** a console that reads both heaters at 40
   %, **When** heater B is unplugged, **Then** from 10 s to 50 s later its row is `up` with `40 % · 0.00 A`, and from
   70 s later it is `look` with the words `40 % but drawing nothing · check its plug` and the short word `heater
   drawing nothing`; `drawing_nothing` is true for B and false for A. When it is plugged in again, the row is `up`
   within 10 s.
4. **US5-S4. A heater that is hardly on is not judged.** **Given** a console whose controller holds A at 0 % and B at
   19.6 %, both unplugged, **When** 5 minutes pass, **Then** both rows are `up`, B's as `20 % · 0.00 A`; when B is
   then set to 20.0 %, its row is `look` within 70 s.
5. **US5-S5. Low 12 V is down.** **Given** a console that reads both heaters at 40 %, **When** the controller's input
   falls to 3.2 V, **Then** from 10 s to 5 minutes later the group holds two rows: `Dew controller`, `down`, with `12
   V input reads 3.2 V · check the power station` and the short word `low 12 V`, and `Air`, `up`; `drawing_nothing` is
   false for both heaters. When the input reads exactly 11.0 V, the four rows are `up` within 10 s.
6. **US5-S6. A controller that does not answer is down.** **Given** a console that reads the controller, **When** it
   stops answering, **Then** within 10 s the group holds one row, `Dew controller`, `down` with `Not answering · check
   its 12 V and its USB cable` and the short word `not answering`, and `GET /api/dew` answers `{"state":
   "not_answering", "problem": "the simulated dew controller is not answering"}`.
7. **US5-S7. A lost link says so, and what was read is not shown.** **Given** a console that reads the controller,
   **When** the scope link drops, **Then** within 10 s the group holds one row, `Dew controller`, `down` with `No
   scope node` and the short word `no scope node`, and `GET /api/dew` answers `{"state": "no_link"}`. When the link is
   back, the four rows are `up` again within 10 s.
8. **US5-S8. Without a controller there is nothing.** **Given** a console paired with a node that has none, or
   with no node at all, **When** `GET /api/dew` and `GET /api/status` are read, **Then** the first answers `{"state":
   "none"}` and the second has no group `Dew heaters`.
9. **US5-S9. The desk console can have one.** **Given** `finder --simulate --sim-dew`, **When** `GET /api/dew` is
   read, **Then** its state is `ready` within 10 s, with the heaters `Finder camera` and `Secondary mirror`. With
   `--simulate` alone its state is `none` after 10 s, and `--sim-dew` without `--simulate` ends the program with an
   error that names `--simulate`.
10. **US5-S10. The README says what the rows mean.** **Given** `crates/finder/README.md`, **When** it is read, **Then**
    its status table has the lines `| Dew controller | never | not answering, or its 12 V input under 11.0 V |` and
    `| Dew heater | at 20 % or more and drawing nothing for a minute | never |`, and its API table a row for `GET
    /api/dew`.

### User Story 6 - The heaters are set over the API and MCP (Priority: P2)

As the observer, or as the assistant at my side, I turn Auto-Dew on, or hold each heater at a percentage.

**Why this priority**: Auto-Dew is on from the factory, so the heaters work before this lands.

**Independent Test**: `crates/finder/tests/console/dew_set.rs` and `crates/finder/tests/mcp/dew.rs`, new.

**Acceptance Scenarios**:

1. **US6-S1. Two percentages.** **Given** a console that reads the simulated controller on Auto-Dew, **When** `PUT
   /api/dew` is sent `{"percent": {"a": 50, "b": 100}}`, **Then** it answers 200 with the view of `GET /api/dew` after
   the change: `auto` false, A at 50 % and 0.10 A, B at 100 % and 0.70 A; the simulated controller itself holds 50 %
   and 100 %; and the next `GET /api/dew` answers the same.
2. **US6-S2. Auto-Dew.** **Given** a console whose controller holds 50 % and 100 % with Auto-Dew off, **When** `PUT
   /api/dew` is sent `{"auto": true}`, **Then** it answers 200 with `auto` true and both heaters at 40 %.
3. **US6-S3. A body that is neither is refused.** **Given** a console whose controller holds 50 % and 100 % with
   Auto-Dew off, **When** `PUT /api/dew` is sent `{}`, `[]`, `{"auto": false}`, `{"auto": true, "percent": {"a": 1,
   "b": 1}}`, `{"percent": {"a": 50}}`, `{"percent": {"a": 50.5, "b": 1}}`, `{"percent": {"a": 101, "b": 1}}`,
   `{"percent": {"a": -1, "b": 1}}` or `{"auto": true, "led": true}`, **Then** each answers 400 with a JSON `error`,
   and the controller still holds 50 % and 100 % with Auto-Dew off.
4. **US6-S4. Nothing to set.** **Given** a console whose node has no controller, one whose controller is not
   answering, and one whose link is down after it read the controller, **When** `PUT /api/dew` is sent `{"auto":
   true}`, **Then** the three answer 409 with `the scope node has no dew controller`, `the simulated dew controller is
   not answering`, and `the scope node is not connected`.
5. **US6-S5. A change the controller does not take.** **Given** a console whose controller refuses changes with `the
   dew controller did not turn Auto-Dew off`, **When** `PUT /api/dew` is sent `{"percent": {"a": 50, "b": 60}}`,
   **Then** it answers 502 with those words, and the next `GET /api/dew` still shows Auto-Dew on and 40 % for both.
6. **US6-S6. Another site cannot do it.** **Given** a console that reads the controller on Auto-Dew, **When** `PUT
   /api/dew` is sent `{"percent": {"a": 0, "b": 0}}` with the `Origin` of another site, **Then** it answers 403 and
   the controller still has Auto-Dew on.
7. **US6-S7. The assistant has the same two.** **Given** a console that reads the simulated controller, **When** an
   MCP client calls `get_dew_heaters` with no arguments, **Then** the answer equals `GET /api/dew`'s; **When** it calls
   `set_dew_heaters` with the bodies of US6-S1, US6-S2 and `{"auto": false}`, **Then** the first two answer what the
   route answers and the third is an error with the route's words.
8. **US6-S8. The tools are counted.** **Given** the MCP router, **When** its tools are listed, **Then** there are 56,
   and `README.md`, `docs/architecture.md`, `docs/guide/quick-start.md` and `docs/guide/console.md` each say 56
   wherever they count them. The guide's sentence is `The 56 tools fall into seven groups:` and its table has the row
   `| Dew heaters (2) | ` with both tools.

### User Story 7 - The Tools page has the dew heaters (Priority: P3)

As the observer, I see the air and both heaters on my phone and change them with two taps.

**Why this priority**: Status shows the readings and MCP sets them without it, and owner decision 1 may move it.

**Independent Test**: `crates/finder/web/src/components/DewBlock.test.tsx` and
`crates/finder/web/e2e/tools-dew.spec.ts`, new.

**Acceptance Scenarios**:

1. **US7-S1. The block shows the readings.** **Given** the Tools page and a view that is ready, with Auto-Dew on, air
   at 4.0 °C, humidity 88 %, dew point 2.2 °C, `Finder camera` (a) at 40 % and 0.08 A and `Secondary mirror` (b) at 40
   % and 0.28 A, neither drawing nothing, **When** it shows, **Then** a region `Dew heaters` holds `Air 4.0 °C ·
   humidity 88 % · dew point 2.2 °C`, a switch `Auto-Dew` that is on, `Finder camera` with `40 % · 0.08 A` and
   `Secondary mirror` with `40 % · 0.28 A`, and no field to type in. The region comes before `Testing`, which stays
   last.
2. **US7-S2. Turning Auto-Dew off holds what it was doing.** **Given** that block, **When** the switch is pressed,
   **Then** one `PUT /api/dew` goes out with `{"percent": {"a": 40, "b": 40}}`, and once the answer shows Auto-Dew
   off, two number fields named `Finder camera, percent` and `Secondary mirror, percent` hold 40, beside a button `Set
   heaters`.
3. **US7-S3. Set both.** **Given** the block with Auto-Dew off and both fields at 40, **When** the observer types 20 and
   80 and presses `Set heaters`, **Then** one `PUT /api/dew` goes out with `{"percent": {"a": 20, "b": 80}}`. A field
   that is empty, is not a whole number, or is outside 0 to 100 keeps the button from sending and says `Give each
   heater a whole number from 0 to 100`. A read that arrives while the observer types changes neither field.
4. **US7-S4. Auto-Dew back on.** **Given** the block with Auto-Dew off, **When** the switch is pressed, **Then** one
   `PUT /api/dew` goes out with `{"auto": true}`.
5. **US7-S5. Trouble is said in the block.** **Given** the block, **When** heater B's `drawing_nothing` is true,
   **Then** its line reads `40 % but drawing nothing · check its plug`; when the state is `not_answering`, the block
   holds the view's `problem` and no switch, field or button, and when it is `no_link`, `No scope node` in the same
   way; when a change answers 502, its words show as an alert and the switch is where the last reading has it.
6. **US7-S6. No controller, no block.** **Given** a view whose state is `none`, a read that failed before any
   answered, or a body that is none of the four states, such as `{"version": "test"}`, **When** the Tools page shows,
   **Then** it has no region `Dew heaters`.
7. **US7-S7. It works on a phone, by day and night.** **Given** the simulated console of the end-to-end tests with a
   dew controller, at 390 × 844, **When** the observer turns Auto-Dew off, sets 20 and 80, and turns it on again,
   **Then** the block shows `20 % · 0.04 A` and `80 % · 0.56 A` and then `40 % · 0.08 A` and `40 % · 0.28 A`; the page
   is no wider than the screen; the switch, the fields and the button are at least 44 px high; and a picture of the
   whole page has more than 10,000 pixels with green or blue in them by day, and none with night mode on.
8. **US7-S8. The documents have the block.** **Given** `DESIGN.md`, `docs/console-tour.md` and
   `docs/guide/first-night.md`, **When** they are read, **Then** each describes the block or says when to look at it.

### Edge Cases

- **A ZWO camera plugged in at night.** The guide's rule restarts `indiserver`, and the driver with it. The
  controller goes on by itself. The node loses its connection, tries again 10 s later and finds a fresh driver
  (US3-S7, then US3-S1). A change in flight fails (US4-S5). If it had already turned Auto-Dew off, Auto-Dew stays
  off with the heaters at their last level, and Status says `Auto-Dew off`.
- **The controller's USB cable is pulled and put back.** The driver holds a dead port and says nothing. US3-S6 covers
  it: 30 s of silence, a disconnect, and a new connection by the same `/dev/serial/by-id` path.
- **The driver is slow.** With a silent controller one poll takes up to 18 s, which is under the 30 s of US3-S6, so one
  slow poll that ends well is not a lost controller.
- **A heater reads 0 % on Auto-Dew.** The air is dry enough. It is up, and it is not judged (US5-S4).
- **The heater's name is long.** The panel wraps it as it wraps a camera's model.
- **An older node or console.** An older node answers `UNIMPLEMENTED`, which reads as `none` (US5-S8). An older console
  never asks.
- **The mount's port, when the node runs as root.** The lock does not keep root out, nor does it need to: the guide
  runs both programs as `scope-node`.

## Requirements *(mandatory)*

### Functional Requirements

**The mount's port (US1)**

- **FR-001**: The scope node SHALL hold the mount's serial device in exclusive mode from the moment it opens it, so
  that another program's open fails, and SHALL still be able to open it again itself while it holds an earlier stream.
  A failed open SHALL leave the device free. (US1-S1 to US1-S4)
- **FR-002**: The node's README SHALL say so. (US1-S5)

**The port and the link (US2)**

- **FR-003**: The scope node SHALL have a port for a dew controller with two named heaters: its readings now, or why
  there are none, and a change that is either Auto-Dew or a percentage for each heater. A percentage SHALL turn
  Auto-Dew off. Nothing in the port SHALL name a maker or INDI. (US2-S3 to US2-S7)
- **FR-004**: The scope link SHALL carry both in a service of its own behind the node's token, SHALL refuse a change
  outside 0 to 100 %, and SHALL answer `FAILED_PRECONDITION` when none is configured. (US2-S3 to US2-S8)
- **FR-005**: The node's config SHALL take an optional `[dew]` table with `adapter`, `heater_a` and `heater_b`, refuse a
  bad one by its key, and print it with `--check-config`. (US2-S1, US2-S2)
- **FR-006**: The README and the glossary SHALL name the controller, a heater and Auto-Dew. (US2-S9)

**The Powerbox (US3)**

- **FR-007**: The INDI adapter SHALL connect the driver only after the driver has taken the configured port and turned
  its search of other ports off. A driver that is already connected SHALL keep its connection. (US3-S1, US3-S2, US3-S4)
- **FR-008**: The adapter SHALL send nothing to the driver but those settings, a connection, a disconnection, and the
  changes it is asked for. (US3-S1, US3-S4, US3-S6, US4-S1 to US4-S5)
- **FR-009**: Readings SHALL be given only from the first good poll of a connection at which Auto-Dew reads on or off,
  until 30 s after the last good poll.
  (US3-S3, US3-S5, US3-S6)
- **FR-010**: Any end of a connection SHALL be tried again 10 s later, without end, with its reason in words. (US3-S2,
  US3-S6, US3-S7)
- **FR-011**: A change SHALL name both channels in one vector, and SHALL succeed only when the driver answers within
  10 s with what was asked. A change of the percentages that found Auto-Dew on and fails SHALL be followed by Auto-Dew
  on. (US4-S1 to US4-S5)
- **FR-012**: `[dew]` SHALL take `port`, `address` and `device` for the INDI adapter, and SHALL refuse the mount's own
  device as the port, by whichever path it is named. (US3-S8)
- **FR-013**: The setup guide, the safety page, the hardware page and the parts list SHALL cover the controller.
  (US4-S6)

**The console's readings (US5)**

- **FR-014**: The console SHALL read the controller every 5 s over a connected link and serve the view at `GET
  /api/dew`, in one of the states `none`, `no_link`, `not_answering` and `ready`. (US5-S1, US5-S6 to US5-S8)
- **FR-015**: Status SHALL have a group `Dew heaters` with the rows, words and states of US5-S2 to US5-S7, only for a
  node that has a controller, and the pages that list Status's groups SHALL name it. (US5-S2 to US5-S8)
- **FR-016**: A heater SHALL be a look when it has read 20 % or more and under 0.01 A for 60 s, while the input reads
  11.0 V or more, and up again at the first reading that is not. (US5-S3 to US5-S5)
- **FR-017**: `finder --simulate --sim-dew` SHALL give the simulated node a controller. (US5-S9)
- **FR-018**: The README SHALL document the rows, the route and the flag. (US5-S10)

**The controls (US6, US7)**

- **FR-019**: `PUT /api/dew` SHALL take Auto-Dew or both percentages, answer the view after the change, and refuse as
  US6-S3 to US6-S6 say. (US6-S1 to US6-S6)
- **FR-020**: The MCP tools `get_dew_heaters` and `set_dew_heaters` SHALL do what the routes do, and every page that
  counts the tools SHALL count 56. (US6-S7, US6-S8)
- **FR-021**: The Tools page SHALL have the block of US7-S1 to US7-S7, and the design, tour and first-night pages SHALL
  describe it. (US7-S1 to US7-S8)

### Key Entities

- **Dew controller**: the box that powers the dew heaters and reads the air. Today a Pegasus Pocket Powerbox Micro.
- **Dew heater**: a heater that keeps one surface just above the dew point; the controller has two, A and B, and the
  config names what each one heats.
- **Auto-Dew**: the controller's own control of both heaters from its air sensor.
- **The dew view**: what `GET /api/dew` answers: a state and, when ready, the input voltage, the air and the heaters.

## Success Criteria *(mandatory)*

- **SC-001**: A heater that is unplugged while on shows on Status within 70 s, and lost 12 V within 45 s: 30 s for a
  controller that goes dark, one adapter step and one console read.
- **SC-002**: The node never has INDI's driver open the mount's port: the driver connects only with its search off and
  on a port that is not the mount's. While the node holds the mount's port, any other open of it fails.
- **SC-003**: Stopping the console, the node or INDI changes neither heater.
- **SC-004**: A rig with no dew controller shows nothing new.

## Assumptions

- INDI's driver works with the owner's Powerbox as its source reads. plan.md § Outside the factory checks it.
- A heater's reported current is an average over the pulses, so 20 % of the finder band's 0.21 A reads about 0.04 A,
  and an unplugged channel reads 0.00 A. The bench check confirms both numbers of FR-016 or changes them.
- Under 11.0 V is low: it is the lowest input the maker's manual gives.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002]
  concurrent_with: [US2, US3, US4, US5, US6, US7]
US2:
  depends_on: []
  consumes: {}
  implements: [FR-003, FR-004, FR-005, FR-006]
  concurrent_with: [US1]
US3:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/scope-node/src/dew/mod.rs::DewController]}
  implements: [FR-007, FR-009, FR-010, FR-012]
  concurrent_with: [US1, US5, US6, US7]
US4:
  depends_on: []
  depends_on_merged: [US3]
  consumes: {US3: [crates/scope-node/src/dew/indi.rs::IndiDew]}
  implements: [FR-008, FR-011, FR-013]
  concurrent_with: [US1, US5, US6, US7]
US5:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/scope-node/src/service.rs::with_dew]}
  implements: [FR-014, FR-015, FR-016, FR-017, FR-018]
  concurrent_with: [US1, US3, US4]
US6:
  depends_on: []
  depends_on_merged: [US5]
  consumes: {US5: [crates/finder/src/dew.rs::DewView]}
  implements: [FR-019, FR-020]
  concurrent_with: [US1, US3, US4]
US7:
  depends_on: []
  depends_on_merged: [US5, US6]
  consumes: {US5: [crates/finder/src/dew.rs::DewView], US6: [crates/finder/src/dew.rs::DewEdit]}
  implements: [FR-021]
  concurrent_with: [US1, US3, US4]
```

US1 and US2 start together. After US2, the Powerbox (US3, then US4) and the console (US5, US6, US7) go side by side. US1
shares `crates/scope-node/src/main.rs` and the node's README with US2, US3 and US4, each in its own lines.
