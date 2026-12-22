# Implementation Plan: The Camera's Settings Come Back After a Restart

**Branch**: `097-camera-settings-after-a-restart` | **Date**: 2026-12-22 | **Spec**: `spec.md`

## Summary

One story in the INDI adapter. It keeps, for each camera by name, the settings changes have named,
at the values the camera last answered (FR-001). Connecting gains one last step: those that the camera
no longer reports go out as one settings change through `apply`'s own path (FR-002), and a failure
fails the connection (FR-003). A camera the server drops counts as a lost connection (FR-004). The README says so
(FR-005). Ten scenarios in one new test file; four existing tests change by owner approval.

## Technical Context

- **Language**: Rust, `crates/scope-node` only. No page code, no console code.
- **Gates** (`ergane.yaml` at c7a85c68): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings` and the `cargo doc -D
  warnings` runs; `test` = the page's build, `cargo nextest run --workspace --all-targets
  --all-features --locked`, the doc tests, then the page's own checks.
- **Constraints**: no crate added; `Cargo.toml`, `Cargo.lock` and `proto/` unchanged.

## Constitution Check

*GATE: checked at the start of the story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | No golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Four existing tests change by owner approval and keep their checks. |
| III. Tests first, independent expectations | The oracle is the hand-written scripts of the simulated INDI server, which fail on any vector out of place, and times added up from the named waits. |
| IV. Read the critical paths twice | None is touched. |
| V. Proven open source first | Looked for: a setting in INDI that restores a camera on connect. INDI can save and load a driver's configuration file, but that restores what was saved by hand, not what was last applied, and the node would have to manage a file on the server. The adapter's own `apply` is reused. No new dependency. |

## Project Structure

```text
crates/scope-node/src/imaging/indi/mod.rs     the kept settings, step 8, the dropped camera (FR-001 to FR-004)
crates/scope-node/tests/indi_restart.rs       new: US1-S1 to US1-S10
crates/scope-node/tests/indi_settings.rs      owner approval 1
crates/scope-node/tests/indi_finder.rs        owner approval 2
crates/scope-node/tests/indi_finder_node.rs   owner approvals 3 and 4
crates/scope-node/README.md                   two paragraphs (FR-005)
```

## Interfaces

All private to `crates/scope-node/src/imaging/indi/mod.rs`. The port does not change.

- **The store.** `Adapter::kept: HashMap<String, ImagingSettings>`, by device name, replaces
  `set_temp_c` (`crates/scope-node/src/imaging/indi/mod.rs:530-532`). `drop_connection` leaves it
  alone. `status` and `in_force` (`crates/scope-node/src/imaging/indi/mod.rs:1206-1258`) read the
  set temperature of the chosen camera's entry.
- **`keep(&mut self, edit: &ImagingSettings)`**, called when a change succeeds. For an edit that
  names a setting: every field the edit or the entry names takes the value `in_force()` now gives,
  and the set temperature takes the edit's or stays. An empty edit does nothing.
- **`to_send(&self) -> Option<ImagingSettings>`**: the chosen camera's entry with every field dropped
  that equals `in_force()`'s, but for the region when the binning stays, and the set temperature.
  `None` when nothing is left. `apply`'s own rule still holds a set temperature back while the
  cooler is off (`crates/scope-node/src/imaging/indi/mod.rs:1411-1428`).
- **`send_settings(&mut self, edit: ImagingSettings) -> Result<bool, ImagingError>`** is the second
  half of today's `apply` (`crates/scope-node/src/imaging/indi/mod.rs:1326-1448`): `describe`,
  `check_settings`, the vectors in today's order, the first write, the flight. `true` when a vector
  was sent and is awaited; `false` when the change needs none and is done; `apply` then calls `keep`, `step_8` does not. The set
  temperature it sends is the merged settings' (`check_settings` lays the edit over `in_force`).
- **`apply`** keeps its two `Busy` checks
  (`crates/scope-node/src/imaging/indi/mod.rs:1315-1325`), calls `send_settings` and then either
  hands its reply to the flight or answers.
- **`ApplyFlight`** (`crates/scope-node/src/imaging/indi/mod.rs:447-456`) gains `edit:
  ImagingSettings`, and its `reply` becomes an `Option`: `None` marks the change a connection
  makes by itself.
- **`settings_done(&mut self, flight, outcome: Result<(), String>)`** is the one end of a change.
  It is called where `apply_judge` and `deadline_fired` answer today
  (`crates/scope-node/src/imaging/indi/mod.rs:887-896`,
  `crates/scope-node/src/imaging/indi/mod.rs:1470-1503`). With a reply it calls `keep` on success and
  answers as today; without one it keeps nothing and makes the connection ready, or calls `fail`
  with the words.
- **`Phase::Settings`** and **`step_8`**, after step 7. The three places where step 7 becomes ready
  (`crates/scope-node/src/imaging/indi/mod.rs:956-961`,
  `crates/scope-node/src/imaging/indi/mod.rs:987-992`,
  `crates/scope-node/src/imaging/indi/mod.rs:1022-1027`) call `step_8`: when `to_send` is
  `None` it becomes ready as they do now; otherwise it calls `send_settings` and enters
  `Phase::Settings`, or becomes ready on `false`, or calls `fail` on an error. On entering
  `Phase::Settings` the waiting `status` calls are answered, and `command`
  (`crates/scope-node/src/imaging/indi/mod.rs:1092-1099`) answers a new one there; every other call
  waits, in its order. In `element`, `Phase::Settings` takes the `Ready` arm
  (`crates/scope-node/src/imaging/indi/mod.rs:753-762`).
- **The dropped camera.** At the top of `element` (`crates/scope-node/src/imaging/indi/mod.rs:723`):
  a `delProperty` with no `name` whose `device` is the chosen one calls `stream_ended`
  (`crates/scope-node/src/imaging/indi/mod.rs:671-688`) and returns. A `delProperty` that names a
  property is recorded as today.

### The README

In the finder camera's section, the paragraph at `crates/scope-node/README.md:457-466` becomes:

> When the INDI server or the camera's device program restarts, an exposure in flight is tried once
> more a second later on a new connection; when that fails too, the node logs `camera capture
> failed: ` and the reason and tries again every second until the server answers. The gain the node
> last sent is sent again on the new connection, before the exposure (see [The imaging
> camera](#the-imaging-camera)). An exposure the camera still took at another gain is not sent as a
> star frame: the node logs it the same way and sends the gain again with the next exposure.

In `## The imaging camera`, the sentence at `crates/scope-node/README.md:492-493` ("The adapter sets
the camera's settings on each connection, …") goes, and a new paragraph follows that one:

> On each connection the adapter sets the `neutral` controls and then, before any exposure, sends
> again the settings the camera took since the node started and no longer reports. So a device
> program that restarted, or a camera that was power-cycled, goes on with the settings it had. A
> camera that refuses one of them, or does not answer, fails the connection, so no exposure is taken
> at other settings. While it keeps refusing, restart the scope node: that forgets the settings, and
> stops the mount. A camera with another device name is sent none of these. A node that restarted has
> none to send, and the camera stays at the settings its device program has: set them once more for
> them to be kept. The cooler starts again from the sensor's present temperature, and no exposure
> waits for it. Switch the cooler off before you unplug a camera, or it cools again when it is back.

### The test file: `crates/scope-node/tests/indi_restart.rs`

It declares `mod support;` and builds its scripts from `colour()`, `mono()` and the `set_…`
helpers. A script ends a connection with `@ close`; the dropped camera of US1-S3 is an `@ send` of
the `delProperty` line with no `@ close` after it, since a script that ends leaves its connection
open (`crates/scope-node/tests/support/mod.rs:557-565`). `@ send after 600` before a `@ close` lets
the last answer's 500 ms of quiet pass first.

## What was read and what was run

Read at c7a85c68: `crates/scope-node/src/imaging/indi/mod.rs` and `crates/scope-node/src/imaging/mod.rs`
whole, the finder camera's client, the console's imaging task, the simulated server and every test
file that uses it, the README, 030, 045 and 065's requirements, the ASI071 bench results of
2026-11-20 and the field journal of 2026-12-07.

Run, outside the repository, with no camera attached:
- INDI's camera simulator (libindi 1.9.9): the whole server restarted, and the device program alone
  killed (spec.md § Clarifications).
- A throwaway copy of the first draft of this change, which sent every kept setting: `cargo nextest
  run -p scope-node` passed with its eight new tests and the four edited ones, and those four were
  the only existing tests that failed before their edits. The rule of sending only what differs,
  `status` while the settings go out, US1-S9 and US1-S10 came after it and were not run. The new tests for US1-S1 to US1-S7 fail on the unchanged adapter. The workspace gates were
  not run.

Not run: the change against a real camera.

## Plan traps

1. **The settings are not more neutral vectors.** The gain and offset go in one `CCD_CONTROLS`
   vector with every other control at its latest value. Built before the neutral answer, it would
   put the white balance back to the device program's own. `step_8` builds it after (US1-S1).
2. **Keep the answered value, and refresh it on every change that succeeds.** A binning change moves
   the region (US1-S7). A region kept from before it could be refused at the new binning, and the
   camera would then never connect.
   A change that needs no vector is kept too: a set temperature given while the cooler is off
   (US1-S1; no existing test covers it).
3. **Keep nothing from a failed change.** A refused value sent on every connection would lock the
   camera out until the node restarts (US1-S6).
4. **No async cycle.** `answer_waiting` can reach `apply`, and `apply` reaches `send_settings`, so
   `send_settings` must not reach `answer_waiting`. That is why it returns `bool` and lets its
   caller go on.
5. **A connection with nothing to send must not call `describe`.** A camera with an unsupported sample
   size connects today and answers `describe` with that error; it must go on doing so.
6. **`fail` and `drop_connection` take the flight too.** With `reply` `None` they only drop it.
7. **US1-S3 is empty if the script closes the connection.** The adapter must leave by itself.
8. **The size line.** The throwaway copy's whole diff was 39.3 KB raw: the adapter 14.9, the new test
   file 14.4, the three edited test files 6.5, the README 3.5. What came after it adds about 4 KB. The
   limit is about 47 KB. Copy no helper the ten tests do not call.
9. **Compare before you send, not after.** `to_send` reads what the camera reports after the neutral
   answer. Compared with an older reading, a restarted camera would look as if it still had its
   settings (US1-S1, US1-S9).

## Risks

| Risk | What answers it |
|---|---|
| The ASI071 does not answer a vector that changes nothing | Only the set temperature, and a region sent with a binning, can go out unchanged. If one is not answered, the connection fails with that property's name, and no frame is taken. The bench check below looks for it. |
| A camera that refuses for good blocks every call | The same as a refused neutral control today; the console shows the words, and the README the way out (D1). |

## Outside the factory

At the next bench check with the ASI071: set gain 120, cooler on and −10 °C, take a frame, restart
the INDI server, take another. Its gain must be 120 and the cooler on. Then kill only the device
program and do it again, and then unplug the camera and plug it in again. Each time write down what
the camera reports before the settings are sent, and how long it takes to open.

## Prerequisites before this spec is flipped to `ready`

All met on 2026-12-22:

1. Every spec in `depends_on_landed` has landed on `main`.
2. The owner took D1 (a) and approved the four test edits (spec.md § Owner approvals).
3. A cynical review of this draft, folded: round 1, 2026-12-22.

## Refinement Record

Drafted on 2026-12-22 against `main` at c7a85c68; review round 1 folded the same day,
and checked again at c8b73d0f. One story, so no edge and no concurrent pair.
Each existing file it writes names the landed spec story that last wrote it.

```yaml
version: 1
reviewed_revision: c8b73d0f83c7f2cfc9f70803ef4b3006021f1306
stories:
  US1:
    tests:
      - path: crates/scope-node/tests/indi_restart.rs
        status: new
        disposition: add
        assertion: "second connection sent, in order and nothing else after enableBLOB: CCD_CONTROLS 90 20 50 50, CCD_BINNING 2 2, CCD_FRAME 8 8 1000 998, CCD_CONTROLS 120 30 50 50, COOLER_ON, CCD_TEMPERATURE -10; status set temperature -10 after 200 ms, describe after 2,700 ms; an empty apply equals the second apply's answer; the first, set temperature -10 with the cooler off, sent nothing"
        decision: "spec.md:US1-S1"
      - path: crates/scope-node/tests/indi_restart.rs
        status: new
        disposition: add
        assertion: "server closes 100 ms into a 500 ms exposure: second connection sent CCD_CONTROLS Gain 120 before FRAME_LIGHT and CCD_EXPOSURE 0.5; frame gain 120 after 2,500 ms; 2 connections"
        decision: "spec.md:US1-S2"
      - path: crates/scope-node/tests/indi_restart.rs
        status: new
        disposition: add
        assertion: "delProperty of another device and of one property: nothing; of the whole device with the connection left open: the adapter connects again, sends CONNECT, CCD_CONTROLS Gain 120, then FRAME_LIGHT and CCD_EXPOSURE 0.5; frame gain 120 after 2,500 ms"
        decision: "spec.md:US1-S3"
      - path: crates/scope-node/tests/indi_restart.rs
        status: new
        disposition: add
        assertion: "refused: the exposure failed twice: the camera refused CCD_CONTROLS: control failed; unanswered: the camera did not answer CCD_CONTROLS within 5 s; no CCD_FRAME_TYPE or CCD_EXPOSURE on either; the fourth connection answers gain 120"
        decision: "spec.md:US1-S4"
      - path: crates/scope-node/tests/indi_restart.rs
        status: new
        disposition: add
        assertion: "CCD Simulator after ZWO CCD ASI071MC Pro is sent no settings vector and answers gain 90, no set temperature; the ASI071 back again is sent gain 120, COOLER_ON, -10 and answers gain 120, set temperature -10"
        decision: "spec.md:US1-S5"
      - path: crates/scope-node/tests/indi_restart.rs
        status: new
        disposition: add
        assertion: "after gain 120 taken and gain 200 refused, the second connection is sent only CCD_CONTROLS Gain 120 and answers gain 120"
        decision: "spec.md:US1-S6"
      - path: crates/scope-node/tests/indi_restart.rs
        status: new
        disposition: add
        assertion: "region 1001 x 999 then binning 2 answered with 1000 x 998: the second connection is sent CCD_BINNING 2 2 then CCD_FRAME 8 8 1000 998 only; an empty apply equals the binning change's answer"
        decision: "spec.md:US1-S7"
      - path: crates/scope-node/tests/indi_restart.rs
        status: new
        disposition: add
        assertion: "README section The imaging camera holds the three sentences of US1-S8; the README no longer holds: sends it only its `neutral` controls"
        decision: "spec.md:US1-S8"
      - path: crates/scope-node/tests/indi_restart.rs
        status: new
        disposition: add
        assertion: "a camera found at gain 120 is sent no settings vector and describe answers after 200 ms; one also cooling at -10 is sent CCD_TEMPERATURE -10 alone"
        decision: "spec.md:US1-S9"
      - path: crates/scope-node/tests/indi_restart.rs
        status: new
        disposition: add
        assertion: "a second connection with no gain control: this camera has no gain control, and no CCD_EXPOSURE; a resend answered Ok at gain 100 leaves 120 kept: the third connection is sent Gain 120"
        decision: "spec.md:US1-S10"
      - path: crates/scope-node/tests/indi_settings.rs
        status: existing
        disposition: replace
        assertion: "the_neutral_controls_are_set_on_each_connection: the second script also takes CCD_CONTROLS 120 20 50 50 after the neutral vector; every assertion stays"
        decision: "spec.md:FR-002"
      - path: crates/scope-node/tests/indi_finder.rs
        status: existing
        disposition: replace
        assertion: "a_retried_frame_at_a_reset_gain_fails_then_the_gain_is_sent_again: the second script takes gain 30, then reports gain 0 during the retried exposure; every assertion stays"
        decision: "spec.md:FR-002"
      - path: crates/scope-node/tests/indi_finder_node.rs
        status: existing
        disposition: replace
        assertion: "s7: the second script takes gain 30 twice, second frame at reading(6900) (was 6300); s9: the second script takes gain 1 before the retried exposure, second frame at reading(3300) (was 5000); every other assertion stays"
        decision: "spec.md:FR-002"
    preserved_behavior:
      - "a connection with nothing kept sends what it sends today: crates/scope-node/tests/indi.rs and crates/scope-node/tests/indi_expose.rs pass unchanged"
      - "a settings change's vectors, order, answer rule and failure words: crates/scope-node/tests/indi_settings.rs but for approval 1, and crates/scope-node/tests/indi_region_answer.rs, pass unchanged"
      - "no finder frame passes at a gain the node did not send: crates/scope-node/tests/indi_finder.rs"
      - "the README's sentences on how a settings change is answered: crates/scope-node/tests/indi_region_answer.rs:343-366 passes unchanged"
    checks:
      development:
        - "cargo nextest run -p scope-node --test indi_restart"
        - "cargo nextest run -p scope-node"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-node/src/imaging/indi/mod.rs
      - crates/scope-node/tests/indi_restart.rs
      - crates/scope-node/tests/indi_settings.rs
      - crates/scope-node/tests/indi_finder.rs
      - crates/scope-node/tests/indi_finder_node.rs
      - crates/scope-node/README.md
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/src/imaging/indi/mod.rs
        other_spec: 065-node-answers-the-region-it-set
        other_story: US2
        disposition: merge_order
        reason: "097 depends_on_landed 065, whose US2 last changed indi/mod.rs (36b5828e)"
      - path: crates/scope-node/tests/indi_settings.rs
        other_spec: 065-node-answers-the-region-it-set
        other_story: US1
        disposition: merge_order
        reason: "097 depends_on_landed 065, whose US1 last changed indi_settings.rs (a8f7d4c5)"
      - path: crates/scope-node/tests/indi_finder.rs
        other_spec: 065-node-answers-the-region-it-set
        other_story: US1
        disposition: merge_order
        reason: "097 depends_on_landed 065, whose US1 last changed indi_finder.rs (a8f7d4c5)"
      - path: crates/scope-node/tests/indi_finder_node.rs
        other_spec: 065-node-answers-the-region-it-set
        other_story: US1
        disposition: merge_order
        reason: "097 depends_on_landed 065, whose US1 last changed indi_finder_node.rs (a8f7d4c5)"
      - path: crates/scope-node/README.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US5
        disposition: merge_order
        reason: "097 depends_on_landed 076, whose US5 was the last spec story to change the README (e33f1f2b)"
    open_questions: []
```
