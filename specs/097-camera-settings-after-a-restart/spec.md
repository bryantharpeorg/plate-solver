---
state: draft
depends_on_landed: ["030-imaging-camera-link", "045-node-runs-finder-over-indi", "065-node-answers-the-region-it-set", "076-small-faults-need-no-hand"]
---
<!--
Drafted 2026-12-22 by a spec session started from the plate-solver operator seat, at the owner's
word: the follow-up that 045's owner decision 6 left open. Read against `main` at c7a85c68; every
`path:line` here was opened there. A throwaway copy outside the repository ran the change, the
new tests and the edited ones, to get the times and the size right; none of it is committed.
Not reviewed yet. No story carries a `persona:` line: it takes the default builder.
-->
# Feature Specification: The Camera's Settings Come Back After a Restart

**Feature Branch**: `097-camera-settings-after-a-restart`

**Created**: 2026-12-22

**Status**: Draft

**Input**: 045's owner decision 6: "the imaging camera's settings after a reconnection are the
owner's follow-up spec". When the camera's INDI server or device program restarts, the imaging
camera comes back at the device program's own settings, on the ASI071 gain 0 with the cooler off.
Nothing sends the settings again, and the console can go on showing the old ones.

**The rule**: while the scope node runs, a camera's settings are the ones it was last given. Each
time the node connects to the camera it sends them again, after the `neutral` controls and before
any call or exposure goes on. If the camera does not take them, the connection fails.

## Clarifications

### Session 2026-12-22 (the code, the bench and the field logs)

"Device program" is INDI's driver for the camera, `indi_asi_ccd` for the ZWO cameras.

- Q: What does a new connection send today? → A: Only the `neutral` controls
  (`crates/scope-node/src/imaging/indi/mod.rs:952-1001`), then every waiting call is answered and
  a waiting retry goes out (`crates/scope-node/src/imaging/indi/mod.rs:1103-1114`). The one
  setting the adapter remembers is the set temperature
  (`crates/scope-node/src/imaging/indi/mod.rs:1341-1343`), sent only with a change that names it
  or switches the cooler on (`crates/scope-node/src/imaging/indi/mod.rs:1411-1428`). The console
  reads the settings back only when it connects itself
  (`crates/finder/src/imaging/mod.rs:1234-1259`); its status poll does not
  (`crates/finder/src/imaging/mod.rs:1286-1323`).
- Q: What does a restarted device program come back with? → A:
  - *Measured on the ASI071* (bench of 2026-11-20, each run its own server): gain 0, offset 8,
    cooler off, binning 1, the sensor at room temperature, also after runs that had set another
    gain and offset, binning 2 and the cooler.
  - *Measured in the field* (2026-12-07, the server restarted twice): the finder camera's first
    frame after the restart came at gain 50, not the 100 sent, and was refused by 045's rule. The
    night does not show the imaging camera's own loss: its gain was already 0 before one restart,
    and no imaging frame was taken between the other and the next change.
  - *Measured on INDI's camera simulator* (libindi 1.9.9): after a restart the gain, offset,
    binning, region and cooler are all back at its own values, and it answers every settings
    vector, also one that changes nothing.
  - *Only read*: the ASI071's region after a restart is the whole sensor.
- Q: Does the connection always close when the device program restarts? → A: No. Measured on the
  simulator: when the server restarts, it closes. When only the device program stops, the server
  keeps the connection, sends `<delProperty device="…"/>` with no property name, starts the
  program again and defines the camera anew, not connected. Today's adapter then forgets the
  camera's properties (`crates/scope-node/src/imaging/indi/mod.rs:204-220`), stays connected to
  nothing and never sends `CONNECT` again: `describe` and every exposure answer
  `unsupported sample size 0 bits` (`crates/scope-node/src/imaging/indi/mod.rs:1157-1162`) until
  the server itself restarts. The rule cannot hold there unless the node treats it as the lost
  connection it is (FR-004).
- Q: Can the code that sends a settings change send them again? → A: Yes. `apply` checks a change
  and builds its vectors in one place (`crates/scope-node/src/imaging/indi/mod.rs:1326-1428`), and
  065's answer rule judges each (`crates/scope-node/src/imaging/indi/mod.rs:1454-1503`). The kept
  settings go through it as one change (FR-002), so each setting is described once.
- Q: Which settings are kept? → A: The ones a change has named, no others: the node never sends a
  setting nobody gave it, as today. Each is kept at the value the camera last answered, because a
  camera rounds a region and changes it with the binning.
- Q: What if another camera answers? → A: Settings are kept by the camera's device name, which
  INDI gives by model. Another model is sent none of them, and the first gets its own back when
  it returns.
- Q: What if the scope node itself restarts? → A: It has no memory of the settings, and this spec
  adds none. If only the node restarted, the camera still has them. If both did, the camera is at
  the device program's own. Either way the console connects again and shows what the camera
  answers (`crates/finder/src/imaging/mod.rs:1238-1247`).
- Q: Does an exposure wait for the cooler to get cold again? → A: No. The cooler starts again from
  the sensor's present temperature, and a frame's recorded temperature says what it was.

**What this spec tightens, quoted.**
- 030 FR-021: "any of these failures SHALL fail the connection, so that the next call connects
  again". The same now holds for the settings sent after the neutral controls (FR-002, FR-003).
- 030 FR-023: `status` answers "the set temperature the adapter last asked for". It is now that
  camera's, once the change that asked for it has succeeded (FR-001).
- 030 FR-025: "The adapter SHALL connect when first used and again after a lost connection". A
  camera the server drops is a lost connection too (FR-004).
- 045 FR-004, "No frame SHALL be passed on at a gain the adapter did not send", stays as it is.
  045's US1-S7 and US2-S9 had the retried frame at the fresh device program's gain 0; it now
  comes at the gain sent (owner approvals 2 and 4).

**Out of scope**: settings kept across a restart of the scope node; the console's code; waiting
for a temperature; the udev rule that restarts the server.

## Owner decisions

None. The rule is the owner's, and the details follow from it.

## Owner approvals

Flipping this spec to `ready` approves these. Four existing tests play a second connection to a
fresh device program and expect today's silence there. Each keeps what it checks. No golden,
fixture, `scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml`, `Cargo.toml` or `Cargo.lock`
changes.

1. **`crates/scope-node/tests/indi_settings.rs`, `the_neutral_controls_are_set_on_each_connection`**
   (`crates/scope-node/tests/indi_settings.rs:396`). The second script, `let second =
   neutral_part;` (`crates/scope-node/tests/indi_settings.rs:416`), also expects and answers
   `CCD_CONTROLS Gain=120 Offset=20 WB_R=50 WB_B=50` after the neutral vector, the gain the test
   applied on the first connection. Every assertion stays.
2. **`crates/scope-node/tests/indi_finder.rs`,
   `a_retried_frame_at_a_reset_gain_fails_then_the_gain_is_sent_again`**
   (`crates/scope-node/tests/indi_finder.rs:196`). A fresh device program no longer gives a frame
   at gain 0, so the second script (`crates/scope-node/tests/indi_finder.rs:200`) takes gain 30
   and then reports gain 0 by itself while the retried exposure runs. The assertion stays: `"the
   finder camera exposed at gain 0, not at the gain 30 sent"`. It still proves that no frame
   passes at a gain the node did not send.
3. **`crates/scope-node/tests/indi_finder_node.rs`,
   `s7_the_service_recovers_after_three_refused_reconnections`**
   (`crates/scope-node/tests/indi_finder_node.rs:413`). The second script
   (`crates/scope-node/tests/indi_finder_node.rs:417`) takes gain 30 twice: from the connection,
   then from the capture loop. From `(2, 30.0, reading(6300))` to `(2, 30.0, reading(6900))`
   (`crates/scope-node/tests/indi_finder_node.rs:462`): the frame starts 0.6 s later, the time
   the script and the answer rule take for one gain. The rest stays.
4. **`crates/scope-node/tests/indi_finder_node.rs`,
   `s9_automatic_gain_recovers_from_a_server_restart_over_stars`**
   (`crates/scope-node/tests/indi_finder_node.rs:496`). The second script
   (`crates/scope-node/tests/indi_finder_node.rs:540-544`) takes gain 1 before the retried
   exposure, whose frame is now the next star frame, so the discarded exposure goes. From
   `(2, 1.0, reading(5000))` to `(2, 1.0, reading(3300))`
   (`crates/scope-node/tests/indi_finder_node.rs:575`): the frame comes 1.7 s sooner. The rest
   stays, and the doc comment says so. The discarded frame at gain 0 that this test also showed is
   still shown by approval 2's test.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate command.** Every scenario runs in `cargo nextest run --workspace --all-targets
  --all-features --locked`, in paused time, over the crate's simulated INDI server (`Scripts`,
  `crates/scope-node/tests/support/mod.rs:577`). It plays one script per connection and fails the
  test when the adapter sends anything the script does not expect, or in another order
  (`crates/scope-node/tests/support/mod.rs:639-672`).
- **A fresh device program** is `colour()` (`crates/scope-node/tests/support/mod.rs:835`): the
  camera `ZWO CCD ASI071MC Pro`, not connected, at gain 90, offset 20, WB_R 52, WB_B 95, binning
  1, the whole 4944 × 3284 region and the cooler off. Every connection to it starts there.
- **Oracles.** The hand-written scripts and settings, and durations added up from the waits the
  code names: 200 ms to settle, 500 ms of quiet for an answer, 1 s before a retry.

### User Story 1 - A camera that restarts goes on with the settings it had (Priority: P1)

As the observer, when the camera's INDI server or device program restarts in the night, the
camera goes on at the gain, offset, binning, region and cooling I gave it, and no exposure is
taken at any other.

**Why this priority**: today one restart in an unattended night leaves the exposures after it at
gain 0 with the cooler off until a change sets them, and the console may not show it. **Independent Test**:
`crates/scope-node/tests/indi_restart.rs`, new, under `cargo nextest run`
(`-p scope-node --test indi_restart`).

**Acceptance Scenarios**:

1. **Given** a camera with the neutral controls `CCD_CONTROLS.WB_R` 50 and `CCD_CONTROLS.WB_B` 50
   over two connections to a fresh device program, and on the first one an `apply` of set
   temperature −10 while the cooler is off, then one of gain 120, offset 30, binning 2, the region
   x 8, y 8, 1001 × 999 and cooler on, whose region the camera answers as 1000 × 998, **When** the
   first connection closes and the test calls `status()`, **Then** the first `apply` had sent the
   camera nothing and answered set temperature −10; the second connection is sent these vectors and
   no others after `enableBLOB`, each after the answer to the one before: `CCD_CONTROLS` Gain 90, Offset
   20, WB_R 50, WB_B 50; `CCD_BINNING` 2 and 2; `CCD_FRAME` 8, 8, 1000, 998; `CCD_CONTROLS` Gain
   120, Offset 30, WB_R 50, WB_B 50; `CCD_COOLER` `COOLER_ON`; `CCD_TEMPERATURE` −10; `status()`
   answers set temperature −10, 2,700 ms after the call (200 ms to settle and 500 ms for each of
   the five answers after the neutral one); and an empty `apply` then answers the same settings
   as the second `apply` did.
2. **Given** a camera over two connections to a fresh device program at gain 90, with gain 120
   applied on the first, **When** a 500 ms exposure is asked for and the server closes the
   connection 100 ms later, **Then** the second connection is sent `CCD_CONTROLS` Gain 120, Offset
   20, WB_R 52, WB_B 95 and, only after its answer, `CCD_FRAME_TYPE` `FRAME_LIGHT` and
   `CCD_EXPOSURE` 0.5; the exposure answers a frame whose `gain` is 120, 2,500 ms after it was
   asked for; and two connections were made.
3. **Given** a camera over two connections to a fresh device program at gain 90, with gain 120
   applied on the first, **When** a 500 ms exposure is asked for and 100 ms later the server
   sends `<delProperty device="ZWO CCD ASI071MC Pro"/>` and keeps the connection open, as it does
   when only the device program restarts, **Then** the adapter makes a second connection, which
   is sent `CONNECT`, then `CCD_CONTROLS` Gain 120, Offset 20, WB_R 52, WB_B 95 and, only after
   its answer, `CCD_FRAME_TYPE` `FRAME_LIGHT` and `CCD_EXPOSURE` 0.5; and the exposure answers a
   frame whose `gain` is 120, 2,500 ms after it was asked for.
4. **Given** a camera over four connections to a fresh device program at gain 90, with gain 120
   applied on the first, where the second answers the gain sent again with `Alert` and the
   message `control failed`, the third never answers it and the fourth takes it, **When** a
   500 ms exposure is asked for and the first connection closes 100 ms later, then a second
   exposure is asked for, then an empty `apply`, **Then** the first exposure fails with
   `the exposure failed twice: the camera refused CCD_CONTROLS: control failed`; the second fails
   with `the camera did not answer CCD_CONTROLS within 5 s`; the second and third connections are
   sent no `CCD_FRAME_TYPE` and no `CCD_EXPOSURE`; and the empty `apply` answers gain 120, on the
   fourth connection.
5. **Given** a camera with no device named over three connections, the first and third to a fresh
   `ZWO CCD ASI071MC Pro` at gain 90 and the second to `CCD Simulator` at gain 90 with no cooler,
   and gain 120, cooler on and set temperature −10 applied on the first, **When** each of the
   first two connections closes and the test calls `describe()` and an empty `apply` on the
   second and an empty `apply` on the third, **Then** the second describes the model
   `CCD Simulator`, is sent no gain, cooler or temperature vector, and answers gain 90 and no set
   temperature; and the third is sent `CCD_CONTROLS` Gain 120, Offset 20, WB_R 52, WB_B 95, then
   `CCD_COOLER` `COOLER_ON`, then `CCD_TEMPERATURE` −10, and answers gain 120 and set temperature
   −10.
6. **Given** a camera over two connections to a fresh device program at gain 90, with gain 120
   applied on the first and then gain 200 refused there with `Alert` and the message `control
   failed`, the camera reporting gain 120, **When** the first connection closes and the test
   makes an empty `apply`, **Then** the refused change had answered `the camera refused
   CCD_CONTROLS: control failed`; the second connection is sent one settings vector,
   `CCD_CONTROLS` Gain 120, Offset 20, WB_R 52, WB_B 95; and the empty `apply` answers gain 120.
7. **Given** a camera over two connections to a fresh device program at binning 1, with the region
   x 8, y 8, 1001 × 999 applied on the first and then binning 2 alone, which the camera answers
   by sending the region again as 1000 × 998, **When** the first connection closes and the test
   makes an empty `apply`, **Then** the second connection is sent `CCD_BINNING` 2 and 2, then
   `CCD_FRAME` 8, 8, 1000, 998, and no other settings vector; and the empty `apply` answers the
   same settings as the binning change did.
8. **Given** `crates/scope-node/README.md`, **When** a test reads it with every run of whitespace
   as one space, **Then** its section `## The imaging camera` holds these three sentences: "On
   each connection the adapter sets the `neutral` controls and then, before any exposure, sends
   again every setting the camera was given since the node started, at the value the camera last
   answered."; "A camera that refuses one of them, or does not answer, fails the connection, so
   no exposure is taken at other settings."; and "A node that restarted has none to send, and the
   camera stays at the settings its device program has."; and the README no longer holds "sends
   it only its `neutral` controls".

### Edge Cases

- **Nothing was applied yet**: nothing is sent after the neutral controls, as today.
- **The cooler was switched off by a change**: `COOLER_OFF` is sent again. A set temperature given
  while it is off is remembered and not sent, as today.
- **The camera has no control for a kept setting**: the connection fails with the words a change
  would get, such as `this camera has no gain control`.
- **The camera keeps refusing**: every call answers the refusal and the next one connects and
  tries again, as with a refused neutral control. Restarting the node forgets the settings.
- **A change is in flight when the connection is lost**: it fails, as today, and is not kept.
- **A change comes while the settings are being sent**: it waits for the connection and then goes
  on, as a change made while connecting does today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: For each camera, by its INDI device name, the INDI adapter SHALL keep every setting
  a settings change has named since the node started. When a change that names a setting succeeds,
  each kept setting SHALL take the value the camera then answers; the set temperature, which the
  camera does not report, SHALL take the value asked for. A change that fails SHALL change nothing
  that is kept. The set temperature that `status` and `apply` answer SHALL be the kept one of the
  camera connected. **Refs**: tightens 030 FR-023; replaces the one remembered set temperature
  (`crates/scope-node/src/imaging/indi/mod.rs:530-532`).
- **FR-002**: On each new connection, after the last `neutral` control is answered and before any
  waiting call or exposure goes on, the adapter SHALL send the connected camera's kept settings as
  one settings change, with the checks, vectors, order and answer rule of `apply` (030 FR-024, 065
  FR-001). With none kept it SHALL send nothing. **Refs**: tightens 030 FR-021.
- **FR-003**: When that change is refused, not answered or not valid for the camera, the connection
  SHALL fail with the words `apply` would answer, as it does for a refused neutral control, so that
  the next call connects and sends the settings again. **Refs**: 030 FR-021.
- **FR-004**: When the server sends a `delProperty` that names the chosen device and no property,
  the adapter SHALL treat the connection as closed by the server. **Refs**: tightens 030 FR-025.
- **FR-005**: `crates/scope-node/README.md` SHALL say what FR-001 to FR-003 do, in the words of
  US1-S8, in place of the sentences that say the imaging camera's settings are lost
  (`crates/scope-node/README.md:462-466`) and that every connection sets them
  (`crates/scope-node/README.md:492-493`).
- **FR-006**: Nothing else SHALL change: the camera port and its types, the scope link, the
  `[imaging]` and `[indi]` tables, the console, and what a connection sends before the kept
  settings.

### Key Entities

- **Kept settings**: for one camera by name, the settings changes have named, at the values it last
  answered. Held in memory by the adapter, one adapter for each camera the node runs.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With gain and cooler set, restarting the INDI server leaves the next imaging frame at
  the same gain, with the cooler on, with no hand at the console.
- **SC-002**: Once a gain was given, no imaging frame is saved at the device program's own gain
  after a restart.

## Assumptions

- **The finder camera gets the rule too.** Both cameras use this adapter
  (`crates/scope-node/src/main.rs:107`, `crates/scope-node/src/main.rs:199`). After a restart its
  gain is back before the retried exposure, so one frame fewer is thrown away.
- **A new connection takes about half a second longer for each setting sent**, 2.5 s for all five,
  by 065's answer rule. The console waits 150 s and twice the exposure for a frame
  (`crates/finder/src/imaging/frames.rs:27-34`). A status poll that passes its 5 s shows the camera
  as not answering until the next try 5 s later, as in any slow reconnection today
  (`crates/finder/src/imaging/mod.rs:43-50`).
- **A dropped connection with the device program still running** gets the same values again, which
  changes nothing.
- **A setting another INDI program changed** is put back on the next connection, if a change ever
  named it here.
- **Two cameras of one model** share a name only if INDI gives them one; the settings then fit both.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006]
```

One story, in `crates/scope-node` only: the adapter, one new test file, four edited tests and the
README.
