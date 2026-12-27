---
state: ready
depends_on_landed: ["030-imaging-camera-link", "032-imaging-solve-and-aim-point", "039-mount-replies-in-step", "062-console-keeps-a-setup-checklist", "071-console-reports-every-component", "076-small-faults-need-no-hand", "077-imaging-plan-runs-the-night", "092-imaging-plan-safety-and-endings", "094-a-sky-position-is-a-target", "095-an-imaging-plan-takes-a-mosaic", "096-a-push-and-four-night-faults", "097-camera-settings-after-a-restart", "098-a-mosaic-panel-for-stars-only", "101-a-mosaic-lines-up-with-the-camera"]
---
<!--
Second draft, 2026-12-25, by the plate-solver operator session, at the owner's word ("write it"). It takes the place of
the first draft of 2026-12-22 (GitHub draft PR 671, commit 17b19197), which was written before the real box had been
tried and before the new page. Read against `main` at 68a41ebb. The box's behaviour comes from a bench test with the
owner's own Powerbox and both heaters on 2026-12-25 (plan.md § What the bench showed). The page part was built as a
try-out and looked at in nine screen sizes; the owner saw a picture of its look and said "Yes looks great". On the same
evening the owner answered decisions 1 to 3 and gave approvals 1 to 6, and asked for a way to leave the heaters out of a
night, which came in then (US7-S11, US10-S9). No story carries a `persona:` line.

Brought up to `main` at 4eb97a12 on 2026-12-27, after 101 had landed: line references and last writers only, and a word on
size in tasks.md. No scenario, requirement, decision or approval was changed. The page try-out still fits that page without
a conflict. The owner gave the word to build it on 2026-12-26: "yes, build the dew heater after the mosaic finishes".
-->
# Feature Specification: Dew Heaters

**Feature Branch**: `099-dew-heaters`

**Created**: 2026-12-22, written anew 2026-12-25

**Status**: Ready

**Input**: "What do we need to do to plate-solver to add support for my dew heaters and the dew controller? ... theres
one for the finder and one for the secondary." Then, of this second draft: "Remember usability is a primary concern in
your design", and "I also expect this to not be the last accessory node well add that requires configuration.
Electronic focuser, filter wheel, etc". The equipment is a Pegasus Astro Pocket Powerbox Micro with a Kendrick 2029-L
ring on the secondary mirror (socket A) and an AstroZap AZ-701 strap on the finder camera (socket B). On the field night
of 2026-12-19 dew covered the secondary mirror by dawn and held up the flats, and the power station's 12 V output had
switched itself off without the console saying so (`docs/field/2026-12-19-crash-test-and-a-narrowband-night.md:121`).

**The rule**: plug it in, and that is all. The box runs the heaters by itself. The console finds it, shows how it is,
speaks up only when dew is likely and a heater is cold or when nobody can tell any more, and changes the heat only when
somebody asks.

## Four rules, for this accessory and every later one

An **accessory** is what is plugged into the scope node's computer besides its cameras and the mount. The dew heaters are
the first; an electronic focuser and a filter wheel are expected. The parts every accessory needs are built once here
(US2, US5, US7), and the parts only the heaters need stand beside them.

1. **Plug it in, and that is all.** The node knows a device by its USB name. Nobody types a port, a driver, an address or a line
   of a settings file, on the page or on the node's computer.
2. **Ask once, and only what nobody can know but the owner.** Here that is what each socket warms. Everything works before it is
   answered.
3. **An accessory that is missing or silent never holds up a night.** It is no part of the equipment step, on Status it is at
   worst a `look`, and nothing waits for it to come back. It gets a row behind the dots only if it belongs to no step of the
   evening: a focuser will be found at Focus, a filter wheel at Each photo.
4. **One press leaves it out for the night.** Whoever does not want it tonight says so in its panel. The console then neither
   connects it nor speaks of it until the next day. What the thing does by itself goes on.

## Clarifications

### Session 2026-12-22 (the owner's answers, which stand)

- Q: Who runs the heaters? → A: The box, from its own air sensor. plate-solver reads it, and changes it only when asked.
- Q: Should anything turn the heaters off? → A: Nothing does.
- Q: Should the console warn when the heaters are off? → A: "I only want you to warn me, if viewing conditions will likely cause
  dew". Settled as: the air is within 5 °C of the dew point by the box's own sensor, until it is more than 6 °C.
- Q: The box's four 12 V outputs? → A: Out. They switch together, so one wrong tap could cut the power of whatever is plugged
  in.

### Session 2026-12-25 (the owner's answers)

- Q: What replaces the draft? → A: A new draft with a part for the page, which he sees as a picture before anything is built. He
  saw it: "Yes looks great".
- Q: When a box that worked earlier tonight goes silent, is it said in dry air too? → A: "Yes, once, in any air", and with
  it: "it'd be nice to get the warning, but then the dew heater node could be disabled in settings if i wanted to turn it off
  for that nights session". Settled as `Not tonight` in the heaters' own panel, where the line leads: until the next day
  nothing is said about them and nothing is connected (US7-S11, US10-S9). It is no switch for the heat. The box goes on as it
  was, because nothing turns the heaters off but a hand.
- Q: Is something said when such a box comes back while the telescope works, or when automatic holds both heaters at 0 %
  although dew is likely? → A: "No, stay quiet", and "No, only when I open the heaters".

### Session 2026-12-25 (settled while drafting)

- Q: What must be set up on the node's computer? → A: Nothing. INDI's driver for the box comes with the package that is there
  for INDI cameras, and the node starts it itself. Its user may open serial devices already, for the mount. The first draft's
  `[dew]` table, the port, the change of the INDI service and its group are gone.
- Q: When does the console connect the box? → A: By itself, once each time it is plugged in, and only while the telescope rests.
  In 66 connections on the bench, one ended with the node's computer losing half of its USB ports until it was restarted
  (plan.md § What the bench showed). A box that is not connected warms just the same, so waiting costs nothing, and no
  connection is begun while a photograph is under way. For the same reason the console connects one box at most three times in
  six hours by itself, and not again by itself after a connection that took the computer down (US7-S10). The Try again button
  does it however often that was, but it too waits until the telescope rests.
- Q: What does lost 12 V look like? → A: The box leaves the USB as if its cable were out; no low voltage is ever read. So the
  words name both, and the lamp on the box tells them apart: steady red means that it has power.
- Q: When does a heater "get no current"? → A: At 45 % or more with 0.0 A for a minute. The first draft said 20 %, and the
  finder's strap reads 0.0 A up to 30 % while it warms. It reads 0.1 A from 40 % on, and "Half" on the page comes back from the
  box as 49.8 %.
- Q: Can the driver's own answer to a setting be trusted? → A: No. At 20 % and at 50 % it said `Alert` though the box had taken
  the setting. What the box reports next is what counts.
- Q: May one heater be set alone? → A: Yes, it is what a finger does. The other keeps what it has.
- Q: What does somebody answer whose heater warms neither the secondary mirror nor the finder? → A: `Other`. It is then called
  by its socket, `Heater A`, and keeps its warnings. The chat can give it any name.
- Q: What if the air sensor is out? → A: The box then reads no temperature. That is "not known", never "dry".
- Q: What does the page promise about a power loss? → A: Nothing. A box that was on automatic came back on automatic; one that
  was set by hand was not tried.

**What this spec tightens, quoted.** 024 FR-018 opens the mount's port again after a lost link while the old one is still
held for Stop; US1 says how that goes on under a lock. 071 counts 14 lines in the README's status table; it becomes 15.
092 counts 54 MCP tools in six groups; they become 57 in seven.

### Out of scope

- The box's 12 V outputs, its adjustable output, its lights, its settings at power-on and its reboot.
- Heat for a quarter of an hour that then goes back by itself ("Clear dew now"). It is worth having, and comes after the first
  nights.
- Dew control of our own.
- A focuser, a filter wheel, and the question what an unknown USB chip is. plan.md § The next accessory says what each will add
  and what it will find here.
- Two boxes on the page. The API and the chat list each of them; the page shows the first that is plugged in and not left
  out or, when none is, the first that has a problem.
- The page's older lines that already guess at dew ("A cloud, or dew on its lens?"). They can use these readings later.
- The air's readings in a run's record, and phone alerts.
- A check of the node computer's own USB. US6-S6 says what can be known of it without one.

## Owner decisions

1. **When a box goes silent that worked earlier tonight: it is said once, in any air** (US6-S5, US9-S3, US9-S4). The same
   goes for an air sensor that is missing, and for a box that went away while it was being connected (US6-S6), because the
   mount or a camera may have gone with it. Once the Sun is coming up, or a night's list has ended, none of it is said any
   more; the row and Status still have it. The owner's rule is to be warned only when dew is likely; without the box or its
   sensor nobody can tell. A box that was left at home, or that never answered, says nothing by itself. Who does not want to
   hear of it any more tonight presses `Not tonight` in the panel; one that went away while it was being connected is spoken
   of all the same. *The owner, 2026-12-25: "Yes, once, in any air".*
2. **When such a box comes back while the telescope is at something: nothing is said** (US6-S5). A followed target counts,
   and so does a night's list that waits for its hour or is paused. The box is read again once the telescope rests; with a
   night's list on, that can be in the morning. Until then its row reads `Plugged in`. If its heat was set by hand, the
   levels may be gone with the 12 V, so its heaters may be cold until then, and nobody hears of it. Nor is anything said of
   one that the console no longer connects by itself, after three starts in six hours or after one that took the computer
   down (US5-S3, US7-S10): its row reads `Not connected`, and Try again connects it. *The owner, 2026-12-25: "No, stay
   quiet".*
3. **When automatic holds both heaters at 0 % although dew is likely: nothing is said by itself** (US6-S3). The box has
   judged the air, and its own limit is not known. The panel says it when somebody looks (US9-S5). Automatic has not yet
   been seen to heat, because the bench was dry. *The owner, 2026-12-25: "No, only when I open the heaters".*

## Owner approvals

All six were given by the owner on 2026-12-25:

1. **`crates/finder/tests/console/status_docs.rs:53-56`** (US6): the count of lines in the README's status table goes from 14 to
   15. Every line it names stays.
2. **`crates/finder/tests/mcp/imaging_plan.rs:568-600`** (US8): the test's name, its count and its page counts go from 54 to 57,
   and the guide's sentence from six groups to seven. The Imaging plan row it reads stays.
3. **`crates/finder/tests/motion/imaging_plan_kept.rs:152-155`** (US8): `54 tools` becomes `57 tools`.
4. **The scope link gains two services**, `ScopeNodeAccessories` and `ScopeNodeDew` (US2). Nothing in it changes: an older node
   answers `UNIMPLEMENTED`, and an older console never calls them.
5. **The scope node starts INDI's `indi_pegasus_ppba` itself**, as a child program with no network port (US3). It is not linked,
   and no crate is added. ADR-0002 stays as it is: cameras go through INDI's server, and the mount never over INDI.
6. **`crates/finder/web/regression/look.spec.ts:102-103`** (US9), a check for the bench that no gate runs: beside `POST
   /api/imaging/frame` it lets `PUT /api/accessories/{id}` pass, by which the page notes that somebody has seen a new box. It
   asks nothing of the telescope. Its list of addresses gains `accessories`.

No test in `src` or `e2e` of the page changes: all 1847 passed, unedited, with the try-out of the page part in place.

## User Scenarios & Testing *(mandatory)*

- **The gate commands.** US1 to US8 run in `cargo nextest run --workspace --all-targets --all-features --locked`. US9 to US11
  run in `npm test` and `npm run e2e` in `crates/finder/web`, which the `test` gate also runs.
- **The simulated box** is `Pegasus Pocket Powerbox Micro` with the id `simulated-dew-heaters`. It starts unplugged. Plugged in,
  it reads air at 4.0 °C, humidity 88 % and a dew point of 2.2 °C, and is on automatic, which holds both sockets at 40 %. Its
  currents are the bench's: a socket draws what the highest line at or under its level says.

  | Level | A | B |
  |---|---|---|
  | 100 % | 0.7 A | 0.2 A |
  | 80 % | 0.5 A | 0.2 A |
  | 60 % | 0.4 A | 0.1 A |
  | 50 % | 0.3 A | 0.1 A |
  | 40 % | 0.3 A | 0.1 A |
  | 30 % | 0.2 A | 0.0 A |
  | 20 % | 0.1 A | 0.0 A |
  | under 20 % | 0.0 A | 0.0 A |

  A test can plug it in and out, silence it, make it never answer when it is started, take its driver away, pull a heater (0.0
  A) or the air sensor (no temperature, no dew point), set the air or the level automatic holds, have it ignore settings or take
  its time over them, and read how often it was started and how many starts are still held.
- **The scripted driver** plays one hand-written script for each connection and fails the test when the adapter sends anything
  the script does not expect, or in another order (`Scripts` in `crates/scope-node/tests/support/mod.rs`).
- **"At rest"** in a scenario means: no GoTo, no Track, no move or nudge, no second sync, no imaging run under way, no imaging
  plan that is waiting, running, paused or resting, and the imaging camera held by nobody and taking no frame.
- **Oracles.** The literals above, the hand-written scripts, and times added up from the waits plan.md names. A temperature, a
  humidity and a current agree within 0.001.

### User Story 1 - The scope node keeps the mount's serial port to itself (Priority: P1)

As the observer, no other program on the scope node's computer can open the mount's cable while the node runs, so nothing
but the node ever writes to the mount.

**Why this priority**: INDI's serial drivers search every serial port unless they are told not to. FR-008 tells this one; the
lock keeps out every other program too.

**Independent Test**: `crates/scope-node/tests/mount_port.rs`, new, on a pseudo-terminal in real time.

**Acceptance Scenarios**:

1. **US1-S1. Another program is refused.** **Given** a pseudo-terminal opened by `serial::Port::new(<its path>).open()`,
   **When** the test opens the same path for reading and writing, **Then** the open fails with the system error `EBUSY`; the
   port reads a byte written at the other end.
2. **US1-S2. The node can open its own port again.** **Given** a `serial::Port` whose first `open()` gave a stream that is still
   held, **When** `open()` is called again, **Then** it succeeds, and after it an open of the same path by the test still fails
   with `EBUSY`.
3. **US1-S3. A lost mount comes back.** **Given** a `MountLink` on a `serial::Port` over a pseudo-terminal, with the crate's
   motor-board emulator at its other end and the link connected, **When** the emulator is powered off, the axis is read until
   the link is lost, and the emulator is powered on again, **Then** within 10 s `connected()` is true, `resets()` is 1, and an
   open of the path by the test fails with `EBUSY`.
4. **US1-S4. A port that has gone is let go.** **Given** a `serial::Port` on a symbolic link to a pseudo-terminal, opened once,
   its stream dropped, and the link then removed, **When** `open()` is called, **Then** it fails with `NotFound`, and the test
   can open the pseudo-terminal itself.
5. **US1-S5. The README says so.** **Given** `crates/scope-node/README.md`, **When** its section `## The mount link` is read,
   **Then** it holds `Another program that opens the mount's serial device while the node runs gets "Device or resource busy"`,
   that this includes `--probe-mount`, and that a program run as root is not kept out.
6. **US1-S6. The program does it too.** **Given** the built `scope-node` with its `[mount]` on the pseudo-terminal of US1-S3,
   started as `crates/scope-node/tests/exit_stops_the_mount.rs` starts it, **When** the emulator is powered off, an axis is read
   until `DescribeMount` lists no axes, and the emulator is powered on again, **Then** within 10 s `DescribeMount` lists two
   axes, and an open of the path by the test fails with `EBUSY`.

### User Story 2 - The scope node lists what is plugged in, and uses it when told (Priority: P1)

As the observer, I plug a box into the telescope's computer and the console can see it there, with nothing written down
anywhere.

**Why this priority**: every later story, and every later accessory, stands on it.

**Independent Test**: `crates/scope-node/tests/accessories.rs`, new, over an in-memory link in paused time; US2-S12 alone on the
built program in real time.

**Acceptance Scenarios**:

1. **US2-S1. It is known by its USB name.** **Given** a node whose serial names are
   `usb-Pegasus_Astro_PPBMicro_revB_PPBM0000000-if00-port0` and `usb-FTDI_FT232R_USB_UART_A0000000-if00-port0`, as the files of
   a folder, with the node's own table, **When** a client calls `ListAccessories`, **Then** it lists one: its `id` is the first
   name, its `kind` `dew_heaters`, its `model` `Pegasus Pocket Powerbox Micro`, its state unused and its `problem` empty. With a
   folder that does not exist the list is empty and is no error.
2. **US2-S2. Listing starts nothing.** **Given** a node with the simulated box plugged in, **When** a client lists ten times in
   60 s, **Then** the box has been started 0 times. **When** the client calls `UseAccessory` with its id three times, **Then**
   its state is ready and it has been started once.
3. **US2-S3. Its readings cross the link.** **Given** that box in use, **When** the client calls `GetDew` with its id, **Then**
   the reply is on automatic, with 4.0 °C, 88 %, 2.2 °C, and two sockets in this order: `A` at 40 % and 0.3 A, `B` at 40 % and
   0.1 A. **When** its air sensor is pulled, **Then** the reply has no temperature, no humidity and no dew point, and everything
   else as before.
4. **US2-S4. Heat is set for one socket or both.** **Given** that box on automatic, **When** the client calls `SetDew` with 50 %
   for `A` alone, **Then** the reply is off automatic with `A` at 50 % and `B` at 40 %; with 60 % for `A` and 100 % for `B` it
   is 60 % and 0.4 A, and 100 % and 0.2 A; with automatic it is on automatic with both at 40 %. `GetDew` answers the same each
   time.
5. **US2-S5. A bad setting changes nothing.** **Given** that box with levels of 60 % and 100 % set, **When** the client calls
   `SetDew` with nothing set, with no socket at all, with the socket `C`, with `A` twice, with 101 %, with -1 % or with a
   percentage that is not a number, **Then** each is refused as `INVALID_ARGUMENT`, and `GetDew` still answers `automatic`
   false, 60 % and 100 %.
6. **US2-S6. A silent box says so, and comes back by itself.** **Given** that box in use, **When** it falls silent, **Then** the
   list has it not answering with the problem `the simulated box is not answering`, and `GetDew` and `SetDew` are refused as
   `UNAVAILABLE` with those words. **When** it answers again, **Then** it is ready without another start. **When** it is silent
   and `UseAccessory` is called, **Then** it has been started once more, and the earlier start is no longer held.
7. **US2-S7. Pulled out, it is gone.** **Given** that box in use, **When** it is unplugged, **Then** the next list is empty,
   what ran it is let go, and `GetDew` is refused as `NOT_FOUND`. **When** it is plugged in again, **Then** it is listed as
   unused. **When** it is used, and then unplugged and plugged in again between two lists, **Then** the next list has it as
   unused, and what ran it is let go.
8. **US2-S8. Calls without a box, and without the token.** **Given** a node with the simulated box plugged in and not used,
   **When** a client calls `GetDew` or `SetDew` with its id, **Then** each is refused as `FAILED_PRECONDITION`; with another id
   those two and `UseAccessory` are refused as `NOT_FOUND`; and with a wrong token all four calls are refused as
   `UNAUTHENTICATED`.
9. **US2-S9. The next model is one more line.** **Given** a node whose table has a second line, written in the test, for names
   that begin with `usb-Acme_DewBox`, and both boxes plugged in, **When** both are used and the second is set to 100 % for both
   sockets, **Then** the list has each with its own id and model, and the first still reads 40 % and 40 %.
10. **US2-S10. The documents say how it works.** **Given** `crates/scope-node/README.md` and `GLOSSARY.md`, **When** they are
   read, **Then** the README has a section `## Accessories` before `## The health service`, which still closes the file, with a
   part `### Adding an accessory`; and the glossary defines **Accessory** and **Dew heaters** under `### Equipment`.
11. **US2-S11. The simulated box can fail in each way.** **Given** a box told never to answer, **When** it is used, **Then** 20
   s later it is starting, and 30 s after the call it is not answering with the problem `the box has not answered yet`.
   **Given** a box without its driver, **When** it is used, **Then** its state says so, and `GetDew` is refused as
   `FAILED_PRECONDITION`. **Given** a box in use on automatic that ignores settings, **When** `SetDew` sets 50 % for `A`,
   **Then** it is refused as `INTERNAL` with `the simulated box did not take it`, and `GetDew` answers as before; one that takes
   5 s over a setting still has its old levels in `GetDew` 4 s after the call, and answers the call with the new ones after 5 s.
12. **US2-S12. The program does it too.** **Given** the built `scope-node`, started as
   `crates/scope-node/tests/exit_stops_the_mount.rs` starts it but without a `[mount]`, **When** a client calls
   `ListAccessories` with the token, **Then** it answers a list, which may be empty, and not `UNIMPLEMENTED`.

### User Story 3 - The scope node reads the Powerbox (Priority: P1)

As the observer, the node reads my own Powerbox through INDI's driver, with nothing to set up and without that driver ever
touching another port.

**Why this priority**: this is the real box.

**Independent Test**: `crates/scope-node/tests/powerbox.rs`, new, in paused time over the scripted driver, and
`crates/scope-node/tests/powerbox_program.rs`, new, in real time with a stand-in program.

In every scenario but the last the box's port is `/dev/serial/by-id/usb-dew`. A **good poll** is a `setTextVector` of
`FIRMWARE_INFO` with a number in `UPTIME`; plan.md § The driver says why.

**Acceptance Scenarios**:

1. **US3-S1. It opens its own port and searches no other.** **Given** a driver that defines `CONNECTION` with `DISCONNECT` on,
   `DEVICE_PORT` at `/dev/ttyUSB0` and `DEVICE_AUTO_SEARCH` with `INDI_ENABLED` on for the device `Pegasus PPBA`, **When** the
   box is used, **Then** after `getProperties` the node sends exactly three elements, each once the one before was answered:
   `DEVICE_AUTO_SEARCH` with `INDI_DISABLED` on, `DEVICE_PORT` with `PORT` at `/dev/serial/by-id/usb-dew`, and `CONNECTION` with
   `CONNECT` on. It sends nothing more in the next 60 s, while a good poll comes each second.
2. **US3-S2. It never connects while the search is on.** **Given** the same driver, **When** it answers `DEVICE_AUTO_SEARCH`
   with `INDI_ENABLED` still on, once with `Ok` and once with `Alert`, or not within 5 s, **Then** no `CONNECTION` is sent, the
   driver's stream is dropped, and the box is not answering with the problem `the driver did not turn its port search off`.
   **When** it takes that and answers `DEVICE_PORT` with its old value, once with `Ok` and once with `Alert`, **Then** the same
   follows with `the driver did not take the port`.
3. **US3-S3. It is ready once the box has been read.** **Given** a driver just connected that defines both switches of
   `AUTO_DEW` off, every number at 0 and `UPTIME` at `NA`, **When** nothing more has come, or one good poll alone has come,
   **Then** the box is starting. **When** the driver then sets Auto-Dew on, `DEW_A` 34.9, `DEW_B` 40, `SENSOR_DEWA_CURRENT` 0.2,
   `SENSOR_DEWB_CURRENT` 0.1, `WEATHER_TEMPERATURE` 4.2, `WEATHER_HUMIDITY` 88 and `WEATHER_DEWPOINT` 2.4, and a good poll
   follows, **Then** it is ready with those values. **When** 25 s pass from the connection with no such poll, **Then** it is not
   answering with the problem `the box has not answered yet`; the driver is kept, and the first such poll makes it ready.
4. **US3-S4. A missing air sensor is not dry air.** **Given** a box that is ready, **When** the driver sets
   `WEATHER_TEMPERATURE` and `WEATHER_DEWPOINT` to `nan` and `WEATHER_HUMIDITY` to 0, and a good poll follows, **Then** it is
   ready with no temperature, no humidity and no dew point, and with everything else. **When** they are numbers again, so are
   the readings.
5. **US3-S5. Values that do not change are not stale.** **Given** a box that is ready, **When** good polls come each second for
   120 s and nothing else is sent, **Then** it is ready with the same readings throughout.
6. **US3-S6. Silence for 30 s is a box that does not answer.** **Given** a box that is ready, whose last good poll was at T,
   **When** nothing more comes but one `setNumberVector` of `WEATHER_PARAMETERS` with the old values at T + 20 s, **Then** at T
   + 29 s it is ready, and at T + 31 s it is not answering with the problem `the box has said nothing for 30 s`. The node sends
   nothing and keeps the driver, and the next good poll makes it ready again.
7. **US3-S7. What fails is not tried again by itself.** **Given** a driver that answers `CONNECTION` with `Alert`, or not within
   15 s, that says `DISCONNECT` unasked, or whose stream ends, **When** 10 minutes pass, **Then** the box is not answering, with
   the problems `the box did not answer`, `the box did not answer`, `the driver let the box go` and `the driver has ended`, and
   no other connection was made. **When** the box is used again, **Then** one is.
8. **US3-S8. The driver is the node's child.** **Given** a stand-in program named `indi_pegasus_ppba`, alone on the search path
   the test gives, that writes down its `HOME` and its process number and plays the driver, and the node's own table, **When** a
   box with the serial name `usb-Pegasus_Astro_PPBMicro_revB_PPBM0000000-if00-port0` is used, **Then** it is ready, the
   program's `HOME` was `/nonexistent`, and the port it was given is
   `/dev/serial/by-id/usb-Pegasus_Astro_PPBMicro_revB_PPBM0000000-if00-port0`. **When** the box is unplugged and the list is
   read, **Then** within 5 s that process is gone. **Given** a stand-in that answers `CONNECT` with `Alert` and says nothing
   after it, **When** the box is used, **Then** within 5 s of `the box did not answer` its process is gone. **Given** a search
   path with no such program, **When** the box is used, **Then** its state says that the driver is missing.

### User Story 4 - The scope node sets the Powerbox's heat (Priority: P2)

As the observer, a level I ask for reaches the box or I am told that it did not, and a setting that fails does not leave
the heaters without automatic behind my back.

**Why this priority**: automatic is on from the factory, so the heaters work before this lands.

**Independent Test**: `crates/scope-node/tests/powerbox.rs`, which US3 creates.

A **good poll** is a `setTextVector` of `FIRMWARE_INFO` with a number in `UPTIME`. The driver sends `AUTO_DEW` or `DEW_PWM` with
a poll only when the box's own value has changed.

**Acceptance Scenarios**:

1. **US4-S1. Levels go to both sockets at once, and the box's next word counts.** **Given** a box that is ready with 40 % on
   both, once on automatic and once by hand, **When** 50 % is set for `A` alone, **Then** the node sends `AUTO_DEW` with
   `INDI_DISABLED` on and, once that is answered and a good poll after the answer has automatic off, one `DEW_PWM` with `DEW_A`
   50 and `DEW_B` 40; it is the same `DEW_PWM` when that poll brings 0 for both levels. **When** the driver answers that with
   `Alert` and the old values, the next good poll brings nothing new, and the one after it, still with the state `Alert`,
   `DEW_A` 49.80 and `DEW_B` 40, **Then** the setting succeeds with those values. **Given** a box by hand whose driver reported
   `DEW_B` 49.8039, **When** 100 % is set for `A` alone, **Then** the `DEW_PWM` has `DEW_B` 49.81, because the driver cuts down.
2. **US4-S2. Automatic is one switch.** **Given** a box that is ready at 60 % and 30 % by hand, **When** automatic is set,
   **Then** the node sends `AUTO_DEW` with `INDI_ENABLED` on and nothing else, and it succeeds at the first good poll after the
   answer that has that switch on. **When** none has it within 10 s, **Then** the test reads the refusal `the box stayed by
   hand`, and nothing more is sent.
3. **US4-S3. A setting that fails puts automatic back.** **Given** a box on automatic, **When** 50 % is set for both, the driver
   answers `AUTO_DEW` and the polls show it off, it answers `DEW_PWM` with `Ok` and the asked levels, and the good polls of the
   10 s after `DEW_PWM` was sent bring no levels, **Then** the words are `the box did not take the levels`. **When** the driver
   answers `AUTO_DEW` with `Ok`, and the good polls of the 10 s after it was sent bring no change of it, **Then** no `DEW_PWM`
   is sent, and the words are `the box stayed on automatic`. **When** one of the two is not answered, or is answered after 6 s
   and no good poll follows, **Then** the words are `the box did not answer`. In each of these cases `AUTO_DEW` with
   `INDI_ENABLED` on is sent once, 10 s after the element that failed was sent, and only then does the setting fail with its
   words: at the first good poll after the answer to it that has automatic on, or 10 s after it was sent. **When** the driver
   answers the `AUTO_DEW` that turns automatic off only after 12 s, with `Ok`, and right after it the one that puts automatic
   back, with `Ok`, and good polls follow that bring no `AUTO_DEW`, **Then** the setting fails with `the box did not answer`,
   and the box reads on automatic.
4. **US4-S4. By hand there is nothing to put back.** **Given** a box at 60 % and 30 % by hand, **When** 50 % is set for both,
   the driver answers `DEW_PWM` with `Alert` and the old values, and no good poll of the 10 s after it was sent brings new
   levels, **Then** the setting fails with `the box did not take the levels`, and the node sends nothing more.
5. **US4-S5. Nothing is sent to a box that is not ready, and nothing twice.** **Given** a box that is starting or not answering,
   **When** heat is set, **Then** nothing is sent and it is refused as `UNAVAILABLE`. **Given** a setting whose `AUTO_DEW` is
   not answered yet, **When** the driver ends, **Then** the setting fails with `the driver has ended`, and after the box is used
   again neither `AUTO_DEW` nor `DEW_PWM` is sent. **Given** a setting whose `AUTO_DEW` is not answered yet, **When** the box is
   let go, **Then** the driver's stream is dropped at once and the setting fails with `the driver has ended`. **Given** a box at
   60 % and 30 % by hand, **When** it is let go, **Then** nothing was sent before the stream ended. **Given** two settings asked
   for at once, **When** the first is done, **Then** the second's first element is sent, and not before.
6. **US4-S6. The guides name it.** **Given** `docs/guide/scope-node.md`, `docs/hardware.md`, `docs/parts-list.md`,
   `docs/safety-and-security.md` and `docs/adr/0004-accessory-drivers-run-as-the-nodes-children.md`, **When** they are read,
   **Then** the first says that an accessory needs `indi-bin`, and the node's user the group `dialout`, which the guide's unit
   already gives it, and nothing else, and how to look when it is not found; the next two name the box and both heaters, and say
   that they were tried on one of the Raspberry Pi's own USB ports, without a hub, on a bench and not yet at the telescope;
   `docs/hardware.md` says that connecting the box once cost the Raspberry Pi 5 two of its USB ports until it was restarted; the
   parts list has `—` for their price, with its totals as they were; the fourth says that the driver has no network port and
   that no call of the console switches the box's 12 V outputs; the ADR says that accessories run as the node's children, that
   cameras stay on INDI's server and that the mount never goes over INDI; and `docs/README.md` names the ADR.

### User Story 5 - The console finds the box and connects it at the right moment (Priority: P1)

As the observer, a box I plug in is there a few seconds later, and never at a photograph's cost.

**Why this priority**: the console's view, the page and the chat all read this.

**Independent Test**: `crates/finder/tests/console/accessories.rs` and `crates/finder/tests/cli/sim_with.rs`, new. The first in
paused time on the simulated box.

**Acceptance Scenarios**:

1. **US5-S1. It is there by itself.** **Given** a console at rest, paired with a node with the simulated box plugged in,
   **When** 30 s have passed, **Then** `GET /api/accessories` answers `{"accessories": [...]}` with one entry: `id`
   `simulated-dew-heaters`, `kind` `dew_heaters`, `model` `Pegasus Pocket Powerbox Micro`, `state` `ready`, a `read_at` at most
   10 s old by the console's clock, and a `dew` with `auto` true, `air_c` 4.0, `humidity` 88, `dew_point_c` 2.2 and two
   `heaters`: `{"socket": "A", "percent": 40, "amps": 0.3}` and `{"socket": "B", "percent": 40, "amps": 0.1}`, each of these
   fields at least. The box was started once.
2. **US5-S2. Never while the telescope is at something.** **Given**, each on a console of its own, a GoTo of more than 90° just
   begun, Track on, a move of an axis for 30 s just begun, a nudge every 4 s with Track off, a photograph of 0.1 s every 4 s, an
   imaging run, an imaging plan that runs, darks being taken, and one long exposure by itself, **When** the simulated box is
   plugged in, **Then** 10 s and 20 s later, while that still goes on, its `state` is `waiting`, it has no `dew`, and it was
   started 0 times. **When** the telescope then comes to rest, **Then** 8 s later the box has still been started 0 times, and
   within 30 s of coming to rest it is `ready`.
3. **US5-S3. At most three times in six hours by itself.** **Given** a console at rest, **When** the box is plugged in four
   times within an hour, the second time at least 30 minutes after the first, and is pulled out again after each of the first
   three once it was `ready`, **Then** it was started three times, and within 10 s of the fourth time it is `not_answering` and
   stays so. **When** it is still plugged in six hours after the first start, **Then** it is started a fourth time. **When** it
   is pulled out and plugged in once more a minute later, **Then** it is not started a fifth time.
4. **US5-S4. A silent box is left alone.** **Given** a console that has read the box, **When** it falls silent, **Then** within
   10 s its `state` is `not_answering` with no `dew`, and an hour later it has been started no more than once. **When** it
   answers again, **Then** it is `ready` within 10 s.
5. **US5-S5. Out and in again.** **Given** a console that has read the box, **When** it is unplugged, **Then** within 10 s its
   `state` is `not_plugged_in` with no `dew`. **When** it is plugged in again, **Then** within 30 s it is `ready`, and has been
   started twice. **When** it is unplugged and plugged in again within 1 s, **Then** within 30 s it is `ready`, and has been
   started three times.
6. **US5-S6. A lost link has no readings.** **Given** a console that has read the box, **When** the scope link drops, **Then**
   within 10 s its `state` is `no_link` with no `dew`. **When** `node.connected` of `GET /api/session` is true again, **Then**
   it is `ready` within 10 s and was started once. **When** the node itself starts anew, so that it lists the box as unused,
   **Then** it is started once more.
7. **US5-S7. Nothing plugged in is nothing.** **Given** a console whose node has no accessory, or that has no node, **When**
   `GET /api/accessories` is read, **Then** it answers `{"accessories": []}`. **Given** a node whose table, written in the test,
   gives the simulated box the kind `focuser`, **When** it has been plugged in for 30 s at rest, **Then** the list is empty and
   the box was started 0 times.
8. **US5-S8. The desk console can have one.** **Given** `finder --simulate --with dew-heaters`, **When** `GET /api/accessories`
   is read, **Then** the box is `ready` within 30 s. With `--simulate` alone the list is empty after 30 s, `--with` without
   `--simulate` ends the program with an error that names `--simulate`, and `--with toaster` with one that names `dew-heaters`.
9. **US5-S9. The README says so.** **Given** `crates/finder/README.md`, **When** it is read, **Then** it has a section `##
   Accessories` between `## Status` and `## Red light` that holds rules 1 to 3, the states, when the console connects an
   accessory, that a night's list counts as work also while it waits or is paused, and how often, and its API table has a row
   for `GET /api/accessories`.

### User Story 6 - The console knows what is wrong, and when dew is likely (Priority: P1)

As the observer, one judge says what is the matter with the heaters, so the page and the chat never disagree.

**Why this priority**: this is what the night of 2026-12-19 lacked.

**Independent Test**: `crates/finder/tests/console/accessory_problems.rs` and
`crates/finder/tests/console/status_accessories.rs`,
new, in paused time on the simulated box.

An entry of `GET /api/accessories` has at most one `problem`, `{"kind": ..., "sockets": [...]}`, with `sockets` only for the
kinds that are about heaters, and none when all is well. "By hand" below is set at the simulated box.

**Acceptance Scenarios**:

1. **US6-S1. Dew is likely within 5 °C of the dew point.** **Given** a console that reads the box on automatic with a dew point
   of 3.0 °C, **When** the air goes through 10.0, 8.1, 8.0, 8.9, 9.0, 9.1 and 8.1 °C, each held for 10 s, **Then** at the end of
   each `dew.likely` is false, false, true, true, true, false and false.
2. **US6-S2. A heater that gets no current.** **Given** a console that reads the box at 60 % on both by hand, **When** heater
   `A` is pulled, **Then** 50 s later there is no problem, and 75 s later it is `no_current` with `["A"]`. **When** it is put
   back, **Then** within 10 s there is none. **Given** both pulled at 44.7 % by hand in air at 20.0 °C, **When** 5 minutes pass,
   **Then** there is none, for the level counts as the box reports it and not rounded; at 45.0 % it is `no_current` with `["A",
   "B"]` within 75 s. **Given** `A` found without current at 60 % and still pulled, **When** the level goes to 25 %, **Then** it
   is `no_current` with `["A"]` 9 minutes later, for nothing was mended, and there is none 11 minutes later.
3. **US6-S3. A heater that is off when dew is likely.** **Given** a console that reads the box by hand in air at 4.0 °C with a
   dew point of 2.2 °C, **When** `B` is at 0 % and `A` at 40 %, **Then** within 10 s the problem is `off` with `["B"]`; with
   both at 0 % it is `off` with `["A", "B"]`; on automatic that holds both at 0 % there is none; and off automatic at 0 % in air
   at 20.0 °C there is none.
4. **US6-S4. An air sensor that is missing.** **Given** a console that reads the box, **When** its air sensor is pulled,
   **Then** within 10 s `dew` has no `air_c`, no `humidity` and no `dew_point_c` and `likely` is false; 50 s after the pull
   there is no problem, and 75 s after it is `no_air`. **When** it is put back, **Then** within 10 s there is none.
5. **US6-S5. A box that worked tonight and is gone.** **Given** a console that has read the box, **When** it is unplugged or
   falls silent, **Then** within 10 s the problem is `gone`, and it stays so until 8 hours after the last reading, from when an
   unplugged box has none and a silent one has `no_answer`. **Given** a box that never answers when it is started, **When** 60 s
   have passed, **Then** the problem is `no_answer`. **Given** a box plugged in a fourth time as in US5-S3, **Then** the problem
   is `held`, and not `gone`. Whatever the problem was, a box that is plugged in again and `waiting` has none.
6. **US6-S6. A box that vanished while it was being connected.** **Given** a box that never answers when it is started, **When**
   it is unplugged 10 s after its start, **Then** within 10 s its `state` is `not_plugged_in` and the problem is `vanished`; it
   stays so until the box is plugged in again or 8 hours have passed since that start. Unplugged 60 s after its start, the
   problem is none.
7. **US6-S7. A missing driver.** **Given** a node whose box says that its driver is missing, **When** it was used, **Then** its
   `state` is `not_answering` and the problem `no_driver`.
8. **US6-S8. One problem at a time.** **Given** a box by hand with `A` at 60 % and pulled for two minutes and `B` at 0 %, in air
   where dew is likely, **When** the list is read, **Then** the problem is `no_current` with `["A"]`; with `A` put back it is
   `off` with `["B"]`; and with the air sensor pulled and `A` pulled again, both for two minutes, it is `no_air`.
9. **US6-S9. Status has a row for it, at worst a look.** **Given** a console that reads the box on automatic, **When** `GET
   /api/status` is read, **Then** the group `Accessories` stands right before `MCP` with one row: `key` `dew_heaters`, `name`
   `Dew heaters`, the box's `model`, `up`, with the words `Automatic · air 4.0 °C, dew forms at 2.2 °C`. Off automatic they
   begin with `By hand`, as a committed test shows. While it waits they are `Plugged in · it is read once the telescope rests
   and no imaging plan is on`, and while it starts `Plugged in`. With each problem the row is `look`:

   | Problem | Words | Short |
   |---|---|---|
   | `gone`, not plugged in | `Not answering · check its 12 V and its USB cable` | `not answering` |
   | `gone` or `no_answer`, plugged in | `Plugged in, but not answering · when no photograph runs, try it again, or pull its USB cable out and put it back` | `not answering` |
   | `held` | `Plugged in · it is not connected by itself any more, try it again when no photograph is due` | `not connected` |
   | `vanished` | `Went away while it was being connected · check its cables, and if it stays away, restart the scope node's computer` | `went away` |
   | `no_driver` | `The scope node has no program for it · install indi-bin there` | `no driver` |
   | `no_air` | `No air sensor · check its plug` | `no air sensor` |
   | `no_current`, `["A"]` | `Heater A gets no current · check its plug` | `no current` |
   | `no_current`, `["A", "B"]` | `Heater A and heater B get no current · check their plugs` | `no current` |
   | `off`, `["B"]` | `Heater B is off, and dew is likely · give it heat, or set the heat to automatic` | `heater off, dew likely` |
   | `off`, `["A", "B"]` | `Heater A and heater B are off, and dew is likely · set the heat to automatic` | `heater off, dew likely` |

   Without a reading of the air the words are `Automatic` or `By hand` alone. A box that is not plugged in and has no problem
   has no row, and with no row there is no group. In the state `no_link` there is none either.
10. **US6-S10. A night starts without it.** **Given**, for each of the problems above, a console of its own whose equipment step
   is done, **When** the box has that problem, **Then** the step `equipment` of `GET /api/setup` stays done, and every other row
   of Status has the `state` it had before.
11. **US6-S11. The README says what they mean.** **Given** `crates/finder/README.md`, **When** it is read, **Then** its status
   table has the line `| Accessory | not answering, without its driver or its air sensor, a dew heater without current, or one
   that is off when dew is likely | never |`, the section around it says in a sentence that an accessory has no row while the
   scope node is not connected and is never `down`, and § Accessories has each `problem`, the 5 °C and the 6 °C, the 45 %, the
   minute and the ten minutes, and the 8 hours.

### User Story 7 - The console remembers the box, and what each socket warms (Priority: P1)

As the observer, I say once what hangs on each socket, and every phone and the chat know it from then on.

**Why this priority**: "Heater A gets no current" is no help in the dark; "Secondary mirror" is.

**Independent Test**: `crates/finder/tests/console/accessory_names.rs`, new, in paused time on the simulated box, and
`crates/finder/tests/cli/accessory_names.rs`, new, on the built program.

**Acceptance Scenarios**:

1. **US7-S1. Names.** **Given** a console that reads the box, whose heaters have no `name`, **When** `PUT
   /api/accessories/simulated-dew-heaters` is sent `{"names": {"A": "Secondary mirror", "B": "Finder camera"}}`, **Then** it
   answers 200 with the list of `GET /api/accessories`, whose two heaters have those `name`s. With `{"names": {"B": "Guide
   scope"}}` alone, `A` keeps its name. With heater `A` pulled at 60 %, Status then says `Heater A (Secondary mirror) gets no
   current · check its plug`, and with both pulled `Heater A (Secondary mirror) and heater B (Guide scope) get no current ·
   check their plugs`. A name that is `Heater A` itself has no brackets. A name of 24 letters is taken.
2. **US7-S2. Nothing hangs there.** **Given** a box at 60 % on both by hand whose heater `B` was pulled until the problem was
   `no_current` with `["B"]`, **When** `B` is named `""`, **Then** within 10 s there is no problem, and there is none 75 s
   later; and there is none with `B` at 0 % when dew is likely. **When** `A` is named `""` too and the air sensor is pulled,
   **Then** there is none after 75 s either.
3. **US7-S3. It is remembered.** **Given** a console with a state folder that has named the box and then the box unplugged,
   **When** the console is started anew on the same folder, **Then** the list has the box as `not_plugged_in` with its `id`,
   `kind` and `model` and no problem; and once it is plugged in and read, both names are there. `session.json` in that folder
   holds neither the box's `id` nor a name.
4. **US7-S4. New until somebody has looked.** **Given** a box the console has never listed, **When** it is plugged in, **Then**
   its `seen` is false. **When** `{"seen": true}` is sent, **Then** it is true, and still is after the console is started anew.
5. **US7-S5. Try again.** **Given** a console whose box was started three times by itself and does not answer, **When** `POST
   /api/accessories/simulated-dew-heaters/use` is sent, **Then** it answers 200, and at rest the box has been started a fourth
   time within 20 s; when it does not answer that one either, it has been started no fifth time two minutes later, and its
   `state` is `not_answering`. With Track on it is `waiting` and not started until the telescope has rested for 10 s. On a box
   that is `ready` or `starting` it answers 200 and starts nothing. On one that is not plugged in it answers 409 with `it is not
   plugged in`, and while the scope link is down 409 with `the scope node is not connected`.
6. **US7-S6. Forget it.** **Given** a named box that is not plugged in, once without a problem and once with `gone`, **When**
   `DELETE /api/accessories/simulated-dew-heaters` is sent, **Then** it answers 200 with an empty list, which is empty after a
   new start as well; and when the box is plugged in again it has no names and its `seen` is false. On one that is plugged in it
   answers 409 with `unplug it first`, and while the scope link is down 409 with `the scope node is not connected`.
7. **US7-S7. What is refused.** **Given** a console that reads the box, **When** `PUT` is sent `{}`, `[]`, `{"seen":
   false}`, `{"names": {}}`, `{"names": {"C": "Eyepiece"}}`, `{"names": {"A": " "}}`, `{"tonight": 0}`, a name of 25
   letters, or `{"name": "x"}`, **Then** each answers 400 with a JSON `error` and nothing has changed; each of the three
   writes answers 404 for an `id` that is not listed, and 403 with the `Origin` of another site. `names` for a box that has
   not been read since the console started answers 409 with `it has not been read yet`; `{"seen": true}` alone is taken then
   too.
8. **US7-S8. The program keeps it, and a file that cannot be read stops nothing.** **Given** the built `finder` with `--simulate
   --with dew-heaters` and a state folder of its own, **When** the box is `ready` and named and the program is started again on
   that folder, **Then** the box has those names once it is `ready`. **Given** such a folder whose `accessories.json` is not
   JSON, or has another `format`, **When** the program starts, **Then** it runs with nothing remembered, says so on stderr, and
   the old file is beside it as `accessories.json.bad`.
9. **US7-S9. The README says so.** **Given** `crates/finder/README.md`, **When** it is read, **Then** § Accessories says
   what is kept and where, has rule 4 with when a night is over, and its API table has a row for each of the three writes.
10. **US7-S10. A connection that took the computer down is not repeated.** **Given** a console on a state folder, and a box that
   is plugged in while the console runs, after a list without it, and never answers when it is started, **When** the box is
   unplugged 10 s after its start, and the console and the node are started anew, the console on the same folder, with the box
   plugged in, **Then** for 60 s the box is not started, and from at most 10 s after the console's start on its `state` is
   `not_answering` and its problem `held`. **When** the node alone is started anew 10 s after the box's start, and the console
   runs on, **Then** the same holds from at most 10 s after the link is back. **When** `POST .../use` is sent, or the box is
   unplugged for 10 s and plugged in again, **Then** it is started at rest. **Given** a box that was `ready` when both ended,
   **Then** after the new start it is started by itself.
11. **US7-S11. Not tonight.** **Given** a console with a state folder and the site 40° N, 75° W, whose clock starts at
   2026-01-16 02:00 UTC, and that reads a box by hand at 60 % and 0 % in damp air, whose problem is `off` with `["B"]`,
   **When** `PUT /api/accessories/simulated-dew-heaters` is sent `{"tonight": false}`, **Then** it answers 200 with the
   list, in which the box has the `state` `left_out`, no `dew` and no problem; Status has no row for it; and the box itself
   still has its two levels. `POST .../use` then answers 409 with `it is left out for tonight`. It is `left_out` still, and
   has not been started again, 60 s after it was unplugged and plugged in again, after a new start of the console on the
   same folder, and 14 hours after the `PUT`. **When** 16 hours have passed since the `PUT`, solar noon among them, **Then**
   it is `ready` within 30 s without anybody's asking. **Given** a box left out while it is `ready`, **When** `{"tonight":
   true}` is sent, **Then** it is `ready` within 10 s, with its problem again, and was started no second time; and it is not
   left out after a new start of the console either. **Given** a box left out at 15:00 UTC, which is two hours before solar
   noon there, **Then** it is left out still after 24 hours, and no more after 28. **Given** a console without a site,
   **Then** a box is left out still after 17 hours, and no more after 19. **Given** a box that never answers when it is
   started, left out 5 s after its start and unplugged 5 s later, **Then** within 10 s its `state` is `left_out` and its
   problem `vanished`, with its row on Status.

### User Story 8 - The heat is set over the API and in the chat (Priority: P2)

As the observer, or as the assistant at my side, I can read the heaters, name them, and set the heat.

**Why this priority**: automatic is on from the factory, so the heaters work before this lands.

**Independent Test**: `crates/finder/tests/console/dew_heat.rs` and `crates/finder/tests/mcp/accessories.rs`, new.

**Acceptance Scenarios**:

1. **US8-S1. One level, both, and automatic.** **Given** a console that reads the box on automatic, **When** `PUT
   /api/accessories/simulated-dew-heaters/dew` is sent `{"percent": {"A": 50}}`, **Then** it answers 200 with the list after the
   change: `auto` false, `A` at 50 % and `B` at 40 %; the box itself holds that, and so does the next `GET`. With `{"percent":
   {"A": 60, "B": 100}}` it is 60 % and 100 %, and with `{"auto": true}` it is automatic with both at 40 %.
2. **US8-S2. It may be set while the telescope works.** **Given** the same console with Track on, **When** `{"percent": {"A":
   50}}` is sent, **Then** it answers 200 and Track stays on.
3. **US8-S3. A body that is neither is refused.** **Given** a console whose box holds 60 % and 100 % by hand, **When** the same
   `PUT` is sent `{}`, `[]`, `{"auto": false}`, `{"auto": true, "percent": {"A": 1}}`, `{"percent": {}}`, `{"percent": {"A":
   50.5}}`, `{"percent": {"A": 101}}`, `{"percent": {"A": -1}}`, `{"percent": {"C": 1}}` or `{"auto": true, "led": true}`,
   **Then** each answers 400 with a JSON `error`, and the box still has those levels.
4. **US8-S4. A box that cannot be set.** **Given** a box that is waiting, one that is starting, one that is not answering,
   one that is not plugged in, one that is left out, and one whose scope link is down, **When** `{"auto": true}` is sent,
   **Then** the six answer 409 with `the dew heaters are read once the telescope rests`, `the dew heaters are just starting,
   try again in half a minute`, `the dew heaters don't answer`, `the dew heaters are not plugged in`, `the dew heaters are
   left out for tonight` and `the scope node is not connected`. An `id` that is not listed answers 404, and the `Origin` of
   another site 403.
5. **US8-S5. A setting the box does not take.** **Given** a box on automatic that ignores settings, **When** `{"percent": {"A":
   40}}` is sent, the level that automatic holds just then, **Then** it answers 502 with `It didn't take that. It is still
   automatic`, and the next `GET` has it on automatic. With levels of 60 % and 100 % set, `{"percent": {"A": 50}}` is answered
   with `It didn't take that. It is still at 60% and 100%`; and so it is, after 35 s, on a box with those levels that takes 60 s
   over a setting. A committed test of the function that finds the words shows two more: a box that was on automatic and is by
   hand now at 40 % and 40 %, asked for 50 % on `A`, gives `It didn't take that, and automatic is off now. It is at 40% and
   40%`; one that no longer answers gives `It doesn't answer now, so nobody can tell whether it took that`. When what was asked
   stands after all, the answer is 200 with the list.
6. **US8-S6. The assistant has three tools.** **Given** a console that reads the box, **When** an MCP client calls
   `get_accessories`, **Then** the answer equals `GET /api/accessories`'s. `set_dew_heaters` with the bodies of US8-S1
   answers what the route answers, and with `{"auto": false}` is an error with the route's words. `set_accessory` with
   `names` `{"B": "Guide scope"}` names that heater; with `use` true on a box that is `ready` it starts nothing and gives
   the list; with `forget` true on one that is plugged in it is an error with `unplug it first`; with `tonight` false on a
   box that is `ready` the box is `left_out`; exactly one of `names`, `use` true, `forget` true and `tonight` must be given:
   with none or with more than one it is an error, and nothing has changed. `get_accessories` is marked read-only, and its
   description says that the box runs the heaters by itself, also while its state is `waiting`, that nothing is to be
   stopped for it, and that `get_status` has the words for each problem. That of `set_dew_heaters` says: only when the
   observer asks; `auto` true, or `percent` with whole numbers from 0 to 100 by socket, where a socket left out keeps its
   level; and, as a committed test reads there, a level set by hand stays until `auto` is set again. That of `set_accessory`
   says that `use` true is what `try it again` on Status means, that the box is started once the telescope rests, that an
   imaging plan which waits or is paused counts as no rest, so the answer may still say `waiting`, that `forget` true is for
   one that is not plugged in, and that `tonight` false leaves it out until the next day, so that nothing is said about it
   and it is not connected, while the box itself goes on, and `tonight` true takes that back; it names `Secondary mirror`
   and `Finder camera` as the page's own names, and the empty name for a socket with nothing on it.
7. **US8-S7. One box needs no id.** **Given** one box, **When** `set_dew_heaters` or `set_accessory` is called without `id`,
   **Then** it is about that one. **Given** two, **Then** it is an error that names both ids, and with an `id` it is about that
   one. **Given** none, **Then** it is an error, `no dew heaters are known here` and `no accessory is known here`.
8. **US8-S8. The tools are counted.** **Given** the MCP router, **When** its tools are listed, **Then** there are 57, and
   `README.md`, `docs/architecture.md`, `docs/guide/quick-start.md` and `docs/guide/console.md` each say 57 wherever they count
   them. The guide's sentence is `The 57 tools fall into seven groups:`, and its table has the row `| Accessories (3) | ` with
   the three. `crates/finder/README.md` has the route in its API table and a paragraph on the tools in § MCP clients,
   `docs/architecture.md` says, in its list of what runs at the telescope, that `scope-node` starts an accessory's INDI driver
   as its own child and speaks INDI's XML with it over the program's own streams, with no network port, and `PRODUCT.md` has a
   line for the dew heaters under § Capabilities and Constraints.

### User Story 9 - The page shows the heaters, and speaks up only when it matters (Priority: P1)

As the observer, on most nights I see one more row behind the dots and nothing else. When dew is likely and something is cold,
one line says which, and its panel says where to put my hand.

**Why this priority**: "Remember usability is a primary concern in your design".

**Independent Test**: `crates/finder/web/src/test/heaters.test.tsx` and `crates/finder/web/e2e/heaters.spec.ts`, new, on
recorded
nights with an answer of `/api/accessories` written in the test.

"Named" below is `Secondary mirror` on `A` and `Finder camera` on `B`. "Plugged in" is each of the states `waiting`, `starting`
and `ready`. "Without a name" is also a heater whose name is its own letter, `Heater A` on `A`. The words are the page's,
exactly.

**Acceptance Scenarios**:

1. **US9-S1. A row behind the dots, last of the parts.** **Given** a recorded night with a named box that has been seen,
   **When** the dots are pressed, **Then** the row `Dew heaters` stands after `Camera` and says, as a committed test shows for
   each line:

   | The box | The row says | Mark |
   |---|---|---|
   | automatic, both at 0 % | `Automatic` | full dot |
   | automatic, one above 0 % | `Automatic, on` | full dot |
   | by hand, one above 0 % | `By hand` | full dot |
   | by hand, both at 0 %, dry air | `Off, by hand` | full dot |
   | waiting or starting | `Plugged in` | full dot |
   | never seen, plugged in, no problem | `New` | full dot |
   | not plugged in, no problem | `Not plugged in` | open ring |
   | `held` | `Not connected` | open ring |
   | `gone`, `no_answer`, `vanished`, `no_driver` | `Not answering` | triangle |
   | `no_air` | `No air sensor` | triangle |
   | `no_current`, `["A"]` | `Check socket A` | triangle |
   | `off`, `["B"]` | `Finder not heated` | triangle |
   | `off`, `["B"]`, `B` with a name from the chat of nine letters or fewer, such as `telrad` | `Telrad not heated` | triangle |
   | `off`, `["B"]`, `B` without a name, or with one from the chat of more than nine letters | `Heater B is off` | triangle |
   | `no_current` or `off`, with all of several sockets | `Not heating` | triangle |

   In the state `no_link`, and while the telescope's computer does not answer, the row has no words and the open ring. In the
   row, the line, the mark and the paragraph a heater whose name the other socket has as well is spoken of like one without a
   name, `heater B`.
2. **US9-S2. Without accessories the page is as it was.** **Given** a console whose list is empty, or one built before 099 that
   answers 404, **When** the page, the dots and Start are opened, **Then** nothing on them names dew heaters. **When** the list
   becomes empty while the panel is open, **Then** the panel closes.
3. **US9-S3. When it speaks up.** **Given** a night on the page to choose a target, **When** the box is in each state, **Then**
   the line above the sheet says, and leads to the panel:

   | The box | Dew likely | The line |
   |---|---|---|
   | `no_current` or `off`, `["A"]` | yes | `Dew likely: secondary is cold` |
   | the same, all sockets | yes | `Dew likely: nothing is heated` |
   | `no_current` | no | none |
   | `gone` or `vanished` | – | `The dew heaters don't answer` |
   | `no_air` | – | `The dew sensor is missing` |
   | `no_answer`, `no_driver`, `held`, `no_link`, or not plugged in without a problem | – | none |
   | never seen, plugged in, no problem | – | `New: dew heaters` |

   A socket without a name, or with one from the chat of more than nine letters, is `heater A` in that line, and a shorter name
   stands as it is. While the telescope's computer does not answer there is no line. The line for `vanished` comes before every
   other, the mount's too, because its panel says what helps them both. Once a line has been pressed it does not come again for
   the same thing, as with every other line, nor on a page that is opened again that night while it is still so, also when the
   list of accessories is the last to be answered; another heater is another thing, so after `Dew likely: finder is cold` was
   pressed, `Dew likely: secondary is cold` still comes. So are `gone` and `vanished`, though their words are the same: when the
   line for `gone` was pressed and the box vanishes half a minute later, its line comes all the same, before the mount's. Each
   pressed line but `New` leaves the triangle beside the dots, read out as `Dew heaters: secondary not heated`, `Dew heaters:
   not heating`, `Dew heaters: not answering` or `Dew heaters: no air sensor`.
4. **US9-S4. At dawn only what matters for flats.** **Given** the same states once the Sun is coming up, or once a night's list
   has ended, **When** the page is open, **Then** the two lines that begin with `Dew likely` are said, and none of the others.
5. **US9-S5. The panel says what to do with one's hands.** **Given** a named box that has been seen, **When** its row is
   pressed, **Then** a panel `Dew heaters` opens with one paragraph, as a committed test shows for each line:

   | The box | The paragraph |
   |---|---|
   | automatic, both at 0 %, dew not likely | `They come on by themselves when dew is near.` |
   | the same, dew likely | `Dew is near, but the box hasn't turned them on yet. You can heat by hand.` |
   | automatic, one above 0 % | `They are on, as much as the air needs.` |
   | by hand | `By hand, until you set it back to automatic.` |
   | every heater named `""` | `Nothing is plugged into its sockets.` |
   | waiting | `The box has power. Its heaters can be read and set once nothing is followed or photographed and no list is on.` |
   | starting | `It is being connected. One moment.` |
   | not plugged in, no problem | `The box is not plugged in here. On automatic it needs only its 12 V, but nobody can see how it is.` |
   | `no_link` | `How they are can't be read now.` |
   | `gone`, not plugged in | `The box doesn't answer. Is its lamp steady red? Then it has its 12 V, so check its USB cable. If it flashes or is dark, check its 12 V.` |
   | `gone` or `no_answer`, plugged in | `The box has power, but it doesn't answer. When no photograph runs, try again, or pull its USB cable out and put it back.` |
   | `held` | `The box has power, but it isn't connected by itself any more. Try again when no photograph is due: the mount or a camera may go with it.` |
   | `vanished` | `The box went away while it was being connected. Check its cables. If it stays away, restart the telescope's computer: the mount or a camera may have gone with it.` |
   | `no_driver` | `The program for it is missing on the telescope's computer. Install indi-bin there, then try again.` |
   | `no_air`, automatic | `The air sensor is missing, so automatic can't tell. Check its plug, or set the heat by hand.` |
   | `no_air`, by hand | `The air sensor is missing, so nobody can tell when dew is near. Check its plug.` |
   | `no_current`, `["A"]` | `The heater on the secondary mirror gets no current. Check its plug in socket A.` |
   | `no_current`, `["A"]`, `A` without a name | `Heater A gets no current. Check its plug.` |
   | `no_current`, all | `The heaters get no current. Check their plugs.` |
   | `no_current`, each heater it names under 45 % | the same, and after it `Then try half heat.` |
   | `off`, `["B"]` | `Dew is likely, and the finder camera isn't heated. Pick a level for it, or go back to automatic.` |
   | `off`, `["B"]`, `B` without a name | `Dew is likely, and heater B is off. Pick a level for it, or go back to automatic.` |
   | `off`, all | `Dew is likely, and nothing is heated. Set the heat to automatic.` |

   With a reading of the air it goes on `Air 4 °C, dew forms at 2 °C.` While the box is automatic there stands under it each
   heater that is not named `""`, with its name, or `Heater A` without one, and its level, such as `40%`, or `Off for now` at 0
   %. Two with the same name have their socket behind it, `Secondary mirror, A`. In the paragraph the page's own two names are
   in small letters, and any other stands as it was given. While the telescope's computer does not answer, the paragraph is the
   one the page already has then for the mount and the camera; the row `no_link` is for the moment in which only the list is
   missing. While the phone can't reach the console the paragraph is `This phone can't reach it now. It keeps trying.`, whatever
   was read before.
6. **US9-S6. New is news until it could be looked at.** **Given** a box never seen, **When** its panel is open while the box is
   `ready` and has no problem, **Then** the page sends one `PUT` with `{"seen": true}`, and neither the line nor the word `New`
   is there afterwards. In every other state, and beside a problem, nothing is sent.
7. **US9-S7. Start has it only while there is something to know.** **Given** Start, **When** the box is never seen and plugged
   in, is not plugged in, is set by hand, or has a problem, **Then** the row `Dew heaters` stands last among the parts, with the
   words and the mark of US9-S1. In every other state, in `no_link`, and while the telescope's computer does not answer, it is
   not there. **When** the problem is `vanished` and the mount, the finder camera or the camera does not answer either, **Then**
   the help the page gives for that part, on Start and in its own panel, is `Restart the telescope's computer.` Only where the
   page puts a silent mount down to the 12 V, because the camera isn't cold either, does the mount's panel say that, as before.
8. **US9-S8. It fits in the hand.** **Given** the sizes 448 × 838, 390 × 844, 360 × 640, 320 × 568, 998 × 344, 844 × 390, 740 ×
   360, 667 × 375 and 1440 × 800, in daylight and in red light, **When** the dots and the panel are open over Start in every
   state of US9-S5, and when Start itself is at its fullest (the state `fullest` of `e2e/recorded.spec.ts`) with a box that is
   `gone`, seven rows, **Then** a committed browser test shows that nothing is cut off, nothing has to be scrolled, **Done** is
   on the screen with the panel and **Stop the telescope** with the dots, and in red light every pixel is red. On a phone held
   sideways a menu with five parts has the light and **Stop the telescope** on its left half and the parts on its right; with
   fewer parts it is laid out as before.
9. **US9-S9. The documents name it.** **Given** `docs/console-tour.md` and `crates/finder/web/src/README.md`, **When** they are
   read, **Then** the tour's § Behind the dots has a row **Dew heaters**, its § When something is wrong says when the page
   speaks up about dew, that a heater whose plug is out is only noticed at half heat or more, and that the telescope's computer
   is to be restarted when the box's cable is in, its lamp is steady red and it still does not come back, or when the mount or a
   camera went with it, and the README's table has `dew.ts`.

### User Story 10 - The page asks what each socket warms, and helps when the box is silent (Priority: P1)

As the observer, I say once, with one press, what hangs where. When the box has been silent I can have it tried again, and one I
have sold can be forgotten.

**Why this priority**: from then on every line says "secondary" and not "heater A".

**Independent Test**: `crates/finder/web/src/test/sockets.test.tsx`, new, and `crates/finder/web/e2e/heaters.spec.ts`, which US9
creates.

**Acceptance Scenarios**:

1. **US10-S1. It asks where it can be answered.** **Given** a box on automatic without a problem, whose heaters have no names,
   **When** its panel is opened, **Then** the paragraph ends with `What does each one warm?`, and in place of the levels stand
   `Socket A` and `Socket B`, each with `Secondary`, `Finder`, `Other` and `Nothing` and none of them picked.
2. **US10-S2. One press answers for both.** **Given** that question, **When** `Secondary` is pressed on `A`, **Then** the page
   sends one `PUT` with `{"names": {"A": "Secondary mirror", "B": "Finder camera"}}`, and both answers stand picked until the
   panel is closed. **When** `Nothing` is then pressed on `B`, **Then** it sends `{"names": {"B": ""}}` alone. With `Nothing`
   pressed first on `A` it sends `{"names": {"A": ""}}` alone, with `Other` `{"names": {"A": "Heater A"}}` alone, and `B` still
   asks. **When** `Finder` and then `Secondary` are pressed on `A`, and nothing on `B`, **Then** the second press sends
   `{"names": {"A": "Secondary mirror", "B": "Finder camera"}}`: a wrong first answer is put right with one press.
3. **US10-S3. Afterwards it asks no more, and it can be changed.** **Given** a box that is `ready`, **When** the panel has the
   levels, **Then** a committed test finds under them a row `What they warm`, on automatic and by hand, with a problem and
   without, with `A: secondary mirror, B: finder camera` in small. There `B: nothing` stands for a name of `""`, `B: something
   else` for `Other`, `B: not named yet` for none, and a name from the chat as it was given. **When** that row is pressed,
   **Then** `Socket A` and `Socket B` are there with the answers picked, none for a name from the chat, and the paragraph stays
   as it was.
4. **US10-S4. It asks nothing by itself beside a fault.** **Given** a box without names that has a problem, or that is set by
   hand, **When** the panel is opened, **Then** the question is not there. **Given** a heater `B` that is `no_current` because
   nothing hangs there, **When** `What they warm` and then `Nothing` on `B` are pressed, **Then** the page sends `{"names":
   {"B": ""}}`; **when** that is answered with a list in which the problem still stands, **then** the panel says how the heaters
   are as without a problem, and the page is whole.
5. **US10-S5. Try again.** **Given** a box in the state `not_answering`, with each of the problems `gone`, `no_answer`, `held`
   and `no_driver`, **When** its panel is opened, **Then** it has `Try again` with `Once nothing is followed or photographed` in
   small, or `Once it is there` for `no_driver`, which sends one `POST` to its `/use`, and no `Forget it`.
6. **US10-S6. Forget it.** **Given** a box in the state `not_plugged_in`, without a problem and with `gone`, **When** its panel
   is opened, **Then** it has `Forget it` with `It is new again once it is plugged in` in small, which sends one `DELETE`, and
   no `Try again`; the panel closes once the list is empty.
7. **US10-S7. Nowhere else, and a refusal is said.** **Given** a box that is `waiting`, `starting`, `ready` with or without a
   problem, `no_link`, or `not_plugged_in` with `vanished`, **When** the panel is opened, **Then** neither `Try again` nor
   `Forget it` is there. **Given** `Try again` refused with `it is not plugged in`, **Then** `It is not plugged in.` stands on
   the panel.
8. **US10-S8. It still fits, and the tour says so.** **Given** the panel over Start at 448 × 838, 390 × 844, 360 × 640, 320
   × 568, 998 × 344, 844 × 390, 740 × 360, 667 × 375 and 1440 × 800, in daylight and in red light, **When** the question,
   the answers beside a problem, `What they warm`, `Try again`, `Forget it`, `Not tonight` and `Use them tonight` are on
   show, **Then** a committed browser test shows that on a phone held sideways `What they warm` and `Not tonight` stand
   beside each other, by their names alone, that nothing is cut off, nothing has to be scrolled, `Socket A` and `Socket B`
   each stand on one line, their answers end where the row ends, **Done** is on the screen, and in red light every pixel is
   red; and § Behind the dots of `docs/console-tour.md` says what each of them does, that `Other` keeps the socket's letter,
   that a box once forgotten asks again, and that `Not tonight` leaves the heat as it is.
9. **US10-S9. Not tonight.** **Given** a box that is `waiting`, `ready` with or without a problem, `not_answering`, or
   `not_plugged_in` with `gone`, **When** its panel is opened, **Then** it has the row `Not tonight` with `Nothing is said
   about them until tomorrow` in small, after `What they warm` or `Try again` and before `Forget it`, but not while the
   sockets are on show; in every other state it is not there. **When** it is pressed, **Then** the page sends one `PUT` with
   `{"tonight": false}`. **Given** a box in the state `left_out` without a problem, seen or never seen, **Then** its row
   behind the dots says `Not tonight` with the open ring, Start has no row for it, no line is said, and the triangle that a
   pressed line had left beside the dots is gone; and its panel has the paragraph `You left them out for tonight, so nothing
   is said about them. That turns nothing off: with its 12 V the box goes on as it was.` and one row, `Use them tonight`
   with `Tomorrow they are back by themselves` in small, which sends one `PUT` with `{"tonight": true}`. With the problem
   `vanished` it is spoken of as in US9, and has that row too.

### User Story 11 - The heat is set by hand on the page (Priority: P2)

As the observer, when the mirror has fogged I give it full heat with one finger, and go back to automatic with another.

**Why this priority**: automatic is right on most nights.

**Independent Test**: `crates/finder/web/src/test/heat.test.tsx` and `crates/finder/web/e2e/heat.spec.ts`, new; the second on
the built console with `--simulate --with dew-heaters`.

A "named" box has `Secondary mirror` on `A` and `Finder camera` on `B`.

**Acceptance Scenarios**:

1. **US11-S1. To look sets nothing.** **Given** a named box on automatic with both at 0 % in dry air, **When** `By hand` is
   pressed in the panel's row `Heat`, which has `Automatic` and `By hand`, **Then** each heater has `Off`, `Low`, `Half` and
   `Full` with `Off` picked, the paragraph begins `Pick a level. Until then they stay automatic.`, whatever problem the box has,
   and the page has sent nothing. **When** `Automatic` is pressed, or the panel closed, **Then** it has still sent nothing. On a
   box without names a committed test finds that `By hand` shows the levels in place of the question, and after `Automatic` the
   question is there again. On any box whose sockets are on show because `What they warm` was pressed, `By hand` shows the
   levels in their place, and after `Automatic` the panel is as it would be when opened then. The other way round, `What they
   warm` pressed while somebody only looks at the levels puts `Heat` back on `Automatic` and sends nothing. `Pick a level. Until
   then they stay automatic.` stands only while the box is on automatic and there is a level to pick: once it is set by hand
   from elsewhere, and with every heater named `""`, the paragraph is that of US9-S5.
2. **US11-S2. One tap sets it.** **Given** those levels, **When** `Full` is pressed for the secondary mirror, **Then** the page
   sends one `PUT` with `{"percent": {"A": 100}}`; until it is answered, `Full` is picked, the paragraph is `One moment.` and
   every choice of the panel is grey; after it a committed test finds in the panel what the box reports, with the paragraph `By
   hand, until you set it back to automatic.` `Low` is 25, `Half` 50 and `Off` 0.
3. **US11-S3. A level from elsewhere is shown as it is.** **Given** a box by hand at 60 % and 45 %, **When** the panel is
   opened, **Then** `60%` and `45%` stand picked in place of `Half`. At 0 % and 10 % it is `Off` and, in place of `Low`, `10%`.
   A level above 0 % that is none of the four stands in place of the nearest of `Low`, `Half` and `Full`; 75 % stands in place
   of `Half`.
4. **US11-S4. Back to automatic.** **Given** a box by hand, **When** `Automatic` is pressed, **Then** the page sends one `PUT`
   with `{"auto": true}`, and with the answer the levels are words again.
5. **US11-S5. Refused is said, and undone on screen.** **Given** a box at 60 % by hand on both, **When** a level is refused with
   `It didn't take that. It is still at 60% and 60%`, **Then** `It didn't take that. It is still at 60% and 60%.` stands on the
   panel and `60%` is picked again. **When** a level is pressed again at once, **Then** the paragraph is `One moment.` until
   that is answered.
6. **US11-S6. Nothing else waits for it.** **Given** a level that is not answered yet, **When** the panel is closed, **Then**
   the page's wide button and **Stop** can be pressed and do what they say. **When** that level is then refused with `It didn't
   take that. It is still at 60% and 60%`, **Then** the page says `Dew heaters: It didn't take that. It is still at 60% and
   60%.`
7. **US11-S7. The whole way.** **Given** the built console with the simulated box, **When** somebody opens the dots and the
   heaters' panel, names both sockets, sets the secondary to `Full` and goes back to `Automatic`, **Then** the page says so at
   each step, and `GET /api/accessories` agrees.
8. **US11-S8. It still fits, and the tour says how.** **Given** the panel over Start at 448 × 838, 390 × 844, 360 × 640, 320 ×
   568, 998 × 344, 844 × 390, 740 × 360, 667 × 375 and 1440 × 800, in daylight and in red light, **When** it is on automatic, by
   hand, and at levels from elsewhere, each also with `Main mirror, warm Newton` and `Guide camera, new mounts` as the names,
   and with `Hauptspiegelheizungsband` on both sockets, **Then** a committed browser test shows that nothing is cut off, nothing
   has to be scrolled, **Done** is on the screen, and in red light every pixel is red; and § Behind the dots of
   `docs/console-tour.md` says what `By hand` does, and that a level set by hand may be gone after the box has lost its 12 V.

### Edge Cases

- **The console starts anew while the box is in use.** The node has kept it, so the console reads on and starts nothing. Its
  count of starts begins at zero, and `gone` needs a new reading.
- **The node's computer starts anew.** The box is listed as unused and is connected once more, at rest, unless the computer went
  down while it was being connected (US7-S10).
- **A cable is knocked while a photograph runs.** The box comes back as unused, so it waits, and the panel says when it can be
  read. It has its power, for without 12 V it would not be on the USB at all. A knock too short for the console to see is seen
  by the node, because the box comes back as another device.
- **A percentage reads 49.8.** The box keeps 0 to 255, so half heat comes back that way. The view rounds it to 50, and the rule
  of US6-S2 takes it as read.
- **A heater reads 0 % on automatic when dew is likely.** The box has judged the air, and nothing is said by itself; the panel
  says that they are off.
- **Automatic changes the levels only every ten seconds or so.** After a change to automatic the old levels can stand for that
  long.
- **Not tonight is pressed in the morning,** when the telescope is set up by day. It holds for the coming night: only a
  solar noon that comes six hours or more later ends it.
- **A box is left out, and plugged in again later that night.** What was said stands: it is not connected and nothing is said,
  and its row and its panel say so. `Use them tonight` is one press away.
- **Two people set the heat at once.** The node takes one setting after the other, and both see what the box reports.
- **A name that is as long as it may be.** The panel wraps it, one in a single word too, and the line uses the socket's letter
  (US9-S3, US11-S8).
- **An older node or an older console.** Neither shows any accessory (US5-S7, US9-S2).
- **An accessory of a kind this console does not know.** The console leaves it out of its list, never has it used, and gives it
  no row.

## Requirements *(mandatory)*

### Functional Requirements

**The mount's port (US1)**

- **FR-001**: The scope node SHALL hold the mount's serial device in exclusive mode from the moment it opens it, so that another
  program's open fails, and SHALL still be able to open it again itself while it holds an earlier stream. A failed open SHALL
  leave the device free. (US1-S1 to US1-S4, US1-S6)
- **FR-002**: The node's README SHALL say so. (US1-S5)

**What every accessory shares, on the node (US2)**

- **FR-003**: The node SHALL list the accessories that are plugged in by comparing the names of its serial devices with a table
  of the models it knows, each with an `id` of the node's own making, its kind, its model and its state. Listing SHALL open
  nothing. (US2-S1, US2-S2, US2-S7, US2-S9, US2-S12)
- **FR-004**: The node SHALL run an accessory only when told to, SHALL start one that does not answer anew when told again, and
  SHALL let it go once its name is gone or leads to another device. (US2-S2, US2-S6, US2-S7, US2-S11)
- **FR-005**: The scope link SHALL carry the list and the order in one service for every kind, and the dew heaters' readings and
  settings in one of their own, all with the accessory's `id` and behind the node's token. (US2-S3 to US2-S8)
- **FR-006**: The README and the glossary SHALL name an accessory and say how the next one is added. (US2-S10)

**The Powerbox (US3, US4)**

- **FR-007**: The node SHALL run INDI's driver for the box as its own child program, over the program's own streams, with a
  `HOME` that does not exist, so that it neither finds nor keeps settings, and SHALL end it with the box. (US3-S8)
- **FR-008**: The driver SHALL be told to connect only after it has turned its search of other ports off and taken the box's own
  port. (US3-S1, US3-S2)
- **FR-009**: Readings SHALL be given only from the first good poll at which automatic reads on or off, until 30 s after the
  last good poll. A temperature that is not a number SHALL be no reading of the air at all. (US3-S3 to US3-S6)
- **FR-010**: A start that failed SHALL not be repeated by the node itself. (US3-S7)
- **FR-011**: A setting SHALL succeed at the first good poll after the driver's answer that shows what was asked, and SHALL fail
  when none has within 10 s of its being sent. What the driver answers SHALL count as no reading. It SHALL name both sockets in
  one message and be over within 30 s. One that found automatic on and fails while the driver still runs SHALL be followed by
  automatic on. (US4-S1 to US4-S5)
- **FR-012**: The guides and an ADR SHALL cover the box and how accessories are driven. (US4-S6)

**The console (US5 to US8)**

- **FR-013**: The console SHALL read the node's list and each ready accessory every 5 s and serve them at `GET
  /api/accessories`, with no readings that are not of now. (US5-S1, US5-S4 to US5-S7)
- **FR-014**: The console SHALL have an unused accessory of a kind it knows used by itself, only once the telescope has been at
  rest for 10 s, one accessory at most three times in any six hours of one run of the console, and none that is left out.
  (US5-S2, US5-S3, US5-S5 to US5-S7, US7-S11)
- **FR-015**: `finder --simulate --with dew-heaters` SHALL plug the simulated box in. (US5-S8)
- **FR-016**: Dew SHALL count as likely from the first reading with the air 5.0 °C or less above the dew point until one with it
  more than 6.0 °C above, and never without a reading of the air. After more than 30 s without one it starts anew. (US6-S1,
  US6-S4)
- **FR-017**: The console SHALL give each accessory at most one problem, by the rules and in the order of US6-S2 to US6-S8.
  (US6-S2 to US6-S8)
- **FR-018**: Status SHALL have a row for each accessory of a kind it knows that is plugged in and not left out, or that has
  a problem, never `down`, and no accessory SHALL be part of the equipment step. (US6-S9, US6-S10, US7-S11)
- **FR-019**: The console SHALL keep each accessory's kind and model, its names, whether it was seen, when it was left out,
  and whether a start is under way, in a file of its own, which outlives the program, and never in the observing session.
  One whose start was under way when the computer or the link went down, and that is unused after it, SHALL not be started
  by the console itself until it has been unplugged and plugged in again. (US7-S1 to US7-S4, US7-S6, US7-S8, US7-S10,
  US7-S11)
- **FR-020**: Somebody SHALL be able to have an accessory used again, to forget one that is not plugged in, and to leave one
  out for the night: until the first solar noon that comes six hours or more after that was said, so that said in the
  morning it holds for the coming night, or for eighteen hours without a site. One that is left out SHALL be neither started
  nor told anything, and SHALL have no problem but `vanished`, which is about the computer it was plugged into. (US7-S5,
  US7-S6, US7-S11)
- **FR-021**: The heat SHALL be set over the API, for one socket, for both or to automatic, whatever the telescope is at, and a
  setting that was not taken SHALL say what stands instead. (US8-S1 to US8-S5)
- **FR-022**: Three MCP tools SHALL do what the routes do, and every page that counts the tools SHALL count 57. (US8-S6 to
  US8-S8)
- **FR-023**: Every write SHALL refuse what US7-S5 to US7-S7, US7-S11, US8-S3 and US8-S4 name. (US7-S5 to US7-S7, US7-S11,
  US8-S3, US8-S4)
- **FR-024**: The console's README SHALL document accessories, their problems, their file, the routes and the tools. (US5-S9,
  US6-S11, US7-S9, US8-S8)

**The page (US9 to US11)**

- **FR-025**: The page SHALL show the heaters as one row behind the dots with a panel, in the words of US9, and on Start only
  while there is something to know or the heat is set by hand. (US9-S1, US9-S2, US9-S5, US9-S7)
- **FR-026**: The page SHALL speak up about them only as US9-S3 and US9-S4 say, and of a new box only until somebody has looked.
  (US9-S3, US9-S4, US9-S6)
- **FR-027**: The page SHALL ask what each socket warms in the panel, once, with the readings already at work, and SHALL let the
  answer be changed whenever the box is read. (US10-S1 to US10-S4)
- **FR-028**: The panel SHALL offer another try, forgetting, and leaving them out for the night where they help, and nowhere
  else; and one that is left out SHALL be spoken of only behind the dots, unless its problem is `vanished`. (US10-S5 to
  US10-S7, US10-S9)
- **FR-029**: The panel SHALL show the levels at `By hand` without setting any, SHALL set a level and go back to automatic with
  one press each, and SHALL hold up no button outside the panel while it does. (US11-S1 to US11-S7)
- **FR-030**: Every screen of it SHALL fit the sizes of US9-S8 in both lights. (US9-S8, US10-S8, US11-S8)
- **FR-031**: The tour of the page SHALL cover it. (US9-S9, US10-S8, US11-S8)

### Key Entities

- **Accessory**: a device plugged into the scope node's computer besides its cameras and the mount. It has an `id`, a kind and a
  model.
- **Dew heaters**: the first kind of accessory: a box with an air sensor and two sockets, A and B, each with a heater that keeps
  one surface just above the dew point. Today a Pegasus Pocket Powerbox Micro.
- **Automatic**: the box's own control of both heaters from its air sensor. **By hand**: a level for each, until it is changed.
- **Left out**: somebody does not want it tonight. The console leaves it alone and says nothing about it until the next day.
- **Problem**: the one thing that is the matter with an accessory, as the console judges it.

## Success Criteria *(mandatory)*

- **SC-001**: While the telescope rests, it takes no more than 30 s from plugging the box in to its readings on the page, and
  nothing but the plug. Saying what each socket warms takes one more press on the panel.
- **SC-002**: On a night when nothing is wrong, the page says nothing about the heaters by itself after they were first seen.
- **SC-003**: The console asks for no start of an accessory, its own or one somebody asked for, unless the telescope has rested
  for 10 s.
- **SC-004**: INDI's driver never opens a port that is not the box's own, and never the mount's.
- **SC-005**: Stopping the console or the node sends nothing to either heater.
- **SC-006**: A telescope without accessories shows nothing new, and one whose accessory is left out, and has not vanished,
  shows one row behind the dots.
- **SC-007**: A heater whose plug is out at half heat or more shows within 75 s, and a box that lost its 12 V within 45 s.

## Assumptions

- The box behaves at the telescope as it did on the bench. plan.md § What the bench showed says what was tried and § Not known
  what was not.
- Within 5 °C of the dew point is an estimate the owner accepted on 2026-12-22. The sensor reads the air at the box, and a
  mirror under an open sky can be colder than that air.
- Socket A warms the secondary mirror and B the finder on the owner's telescope. Nothing in the code assumes it.
- The two heaters draw together about 12 W at full heat.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002]
  concurrent_with: [US2, US3, US4, US5, US6, US7, US8, US9, US10, US11]
US2:
  depends_on: []
  consumes: {}
  implements: [FR-003, FR-004, FR-005, FR-006]
  concurrent_with: [US1]
US3:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/scope-node/src/accessories/mod.rs::Accessory]}
  implements: [FR-007, FR-008, FR-009, FR-010]
  concurrent_with: [US1, US5, US6, US7, US8, US9, US10, US11]
US4:
  depends_on: []
  depends_on_merged: [US3]
  consumes: {US3: [crates/scope-node/src/accessories/powerbox.rs::Powerbox]}
  implements: [FR-011, FR-012]
  concurrent_with: [US1, US5, US6, US7, US8, US9, US10, US11]
US5:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/scope-node/src/accessories/synthetic.rs::SyntheticDew]}
  implements: [FR-013, FR-014, FR-015]
  concurrent_with: [US1, US3, US4]
US6:
  depends_on: []
  depends_on_merged: [US5]
  consumes: {US5: [crates/finder/src/accessories/mod.rs::AccessoryView]}
  implements: [FR-016, FR-017, FR-018]
  concurrent_with: [US1, US3, US4]
US7:
  depends_on: []
  depends_on_merged: [US6]
  consumes: {US6: [crates/finder/src/accessories/problem.rs::Problem]}
  implements: [FR-019, FR-020, FR-023]
  concurrent_with: [US1, US3, US4]
US8:
  depends_on: []
  depends_on_merged: [US7]
  consumes: {US7: [crates/finder/src/accessories/kept.rs::Kept]}
  implements: [FR-021, FR-022, FR-024]
  concurrent_with: [US1, US3, US4, US9, US10]
US9:
  depends_on: []
  depends_on_merged: [US7]
  consumes: {US7: [crates/finder/src/accessories/kept.rs::Kept]}
  implements: [FR-025, FR-026, FR-030, FR-031]
  concurrent_with: [US1, US3, US4, US8]
US10:
  depends_on: []
  depends_on_merged: [US9]
  consumes: {US9: [crates/finder/web/src/dew.ts::dewLine]}
  implements: [FR-027, FR-028]
  concurrent_with: [US1, US3, US4, US8]
US11:
  depends_on: []
  depends_on_merged: [US8, US10]
  consumes: {US8: [crates/finder/src/accessories/heat.rs::HeatEdit], US10: [crates/finder/web/src/dew.ts::unnamed]}
  implements: [FR-029]
  concurrent_with: [US1, US3, US4]
```

US1 and US2 start together. After US2 the Powerbox (US3, then US4) and the console (US5, US6, US7) go side by side. After US7 the
API's settings (US8) and the page (US9, US10) go side by side, and US11 needs both. With US3 and US10 in, the heaters are on the page
and every warning works; US4, US8 and US11 are the settings.
