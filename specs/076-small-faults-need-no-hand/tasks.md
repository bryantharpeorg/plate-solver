---
description: "Task list for 076-small-faults-need-no-hand: Small Faults Need No Hand"
---

# Tasks: Small Faults Need No Hand

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met at a228e0c1, where the seat
  re-anchored on 074 and 075 (2026-12-12); 075's `state: landed` attestation is seat PR #592;
- the owner decisions D1 to D5 in spec.md are answered, and the Sol-only list: met
  (2026-12-12, as recommended; the Sol-only list is US1);
- cynical review round 1, folded: met (2026-12-10);
- no operator-staged file is needed: met (every fixture, stub and test solver a test uses is
  written in the test).

**Rules for every story:**
- Edit no existing test but the ones owner approvals 1 (US3), 2 (US2) and 3 (US4) name, as
  they say. Never edit a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any other existing test fails, stop and
  escalate with its exact output.
- Write only the files your story's tasks name; they are its `writes` in plan.md § Refinement
  Record. A story that needs another file escalates. No crate is added; `Cargo.toml`,
  `Cargo.lock` and `proto/` are never edited; no MCP tool's arguments change, and no
  description but `stop`'s and `stop_all`'s (US3); nothing under `crates/finder/web/dist` is
  committed (#525).
- Copy the words of spec.md's scenarios and FRs exactly. Say "finder camera", "imaging
  camera", "imaging solver" and "scope node", never "finder" or "the Pi" alone, in every
  message and README line.
- Every new public item has its doc comment (`cargo doc -D warnings`).
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 1 - The finder camera's automatic gain backs off a washed-out frame (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/scope-node/tests/auto_washout.rs` with one test for each of
  US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8, US1-S9, US1-S10, US1-S11
  and US1-S12: the controller's scenarios call `scope_node::exposure::{Controller,
  Reading, background, washed_line}` directly; US1-S10 builds the node rig of spec.md § User
  Scenarios (a fake finder camera implementing `scope_node::Camera`,
  `NodeService::with_controls` with a 1 s frame interval, frames read over the in-memory
  transport as `crates/scope-node/tests/indi_finder_node.rs:373-408` reads them, paused time);
  US1-S12 reads the README with `include_str!("../README.md")`. Before T002 they fail:
  `Reading`, `next_guarded`, `background` and `washed_line` do not exist.

### Implementation

- [ ] T002 [US1] In `crates/scope-node/src/exposure.rs` add `WASHED_OUT`, `BRIGHT`, `DIM`,
  `SLOW_STEP`, `background`, `Reading`, `Controller::next_guarded` and `washed_line` (plan.md
  § The washed-out frame; FR-001 to FR-005). Keep nothing between frames. `Controller::new`,
  `Controller::next` and the module's three tests stay exactly as they are.
- [ ] T003 [US1] In `crates/scope-node/src/service.rs`'s `run`, build the frame's `Reading`
  (its background read before `frame.pixels` moves), answer `actual` through
  `controller.next_guarded`, and print `washed_line`'s line when there is one; nothing else in
  the loop changes.
- [ ] T004 [US1] In `crates/scope-node/README.md`, after the exposure cap paragraph
  (`crates/scope-node/README.md:156-163`), add a paragraph **Washed-out frames.** holding the
  five texts of US1-S12, saying that a value the console fixed is never moved, and naming how
  washed out differs from § Bright stars' white frame, which counts saturated pixels (FR-005).
  Edit no other place.

## Phase 2: User Story 2 - A failed imaging solve keeps the imaging solver's log (Priority: P2)

### Tests first

- [ ] T005 [US2] Create `crates/finder/tests/console/imaging_solve_log.rs` with one test for
  each of US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US2-S6, US2-S7, US2-S8, US2-S9 and US2-S10:
  copy the stub and sleeper programs and the FITS helpers of
  `crates/finder/tests/console/imaging_astap.rs:62-83` and
  `crates/finder/tests/console/imaging_astap.rs:105-221`, and build the solve rig of
  `crates/finder/tests/console/imaging_solve.rs:51-128` in the file, keeping its `AppState` for
  the MCP calls (`crate::support::mcp::{app, call, send, body}`), with the logging, long
  logging and silent solvers written in the file; US2-S10 reads the README with
  `include_str!`. Add `mod
  imaging_solve_log;` to `crates/finder/tests/console/main.rs` after `mod imaging_solve;`.
  Before T006 they fail: no log is written and no view carries `log`.

### Implementation

- [ ] T006 [US2] In `crates/finder/src/imaging/astap.rs`: the solve first removes the log
  beside the frame; `call` records whether the child was spawned; `run` reads `stdout.txt`,
  `stderr.txt` and `frame.ini` before removing the folder, whatever `call` answered; the solve
  writes the log beside the frame only when its answer is an error and the child was spawned
  (plan.md § The solve log; FR-006, FR-007). `measure` keeps no log. The work folder is still
  removed.
- [ ] T007 [US2] In `crates/finder/src/imaging/solving.rs` add `SolveView::log`, find the log
  beside the frame after a failed answer and before the sidecar is written, add `log` to a
  failed sidecar, and carry it through `Ended` and `ended_view` (FR-008). In
  `crates/finder/src/nudge.rs`, make owner approval 2's one edit (`log: None,` after `file:
  None,` in the test module's helper `solve`) and nothing else.
- [ ] T008 [US2] In `crates/finder/src/mcp/tools.rs`'s `solve_imaging_frame`, answer a failure
  with `log` as the error words, `the imaging solver's log: <log>` and the whole log up to
  8192 bytes, cut at a line end and marked `the imaging solver's log is cut at 8192 bytes`
  when longer (FR-009); its description stays word for word.
- [ ] T009 [US2] In `crates/finder/README.md`: the `solve_imaging_frame` bullet
  (`crates/finder/README.md:142-146`) names the log lines; after the ASTAP paragraph's sidecar
  sentence (`crates/finder/README.md:1333-1336`) add where the log is kept, for how long and
  how it is reached, with the texts of US2-S10, and that each log is a few kilobytes
  (FR-007, FR-010). Edit no other place in the README.

## Phase 3: User Story 3 - Stop always says whether the scope node acknowledged it (Priority: P2)

### Tests first

- [ ] T010 [US3] Create `crates/finder/tests/motion/stop/reply.rs` with one test for each of
  US3-S1, US3-S2, US3-S3, US3-S4, US3-S5 and US3-S6, using `crate::support::stop::{Rig, Mode, app, state, send, body, stop,
  rpc}`; add `mod reply;` to `crates/finder/tests/motion/stop/mod.rs` in its sorted place.
  Before T012 S1 to S3 and S5 fail: the reply has no `acknowledged` when the node answered.
- [ ] T011 [US3] Make owner approval 1's 15 edits, exactly as it says, in
  `crates/finder/tests/motion/stop/motion_ends.rs`, `crates/finder/tests/motion/stop/retry.rs`,
  `crates/finder/tests/mcp/motion.rs`, `crates/finder/tests/mcp/axis_moves.rs`,
  `crates/finder/tests/mcp/tracking.rs`, `crates/finder/tests/console/pairing.rs` and
  `crates/finder/tests/mcp/pairing.rs`, and nothing else in those files.

### Implementation

- [ ] T012 [US3] In `crates/finder/src/api.rs`, answer `{"stopped": true, "acknowledged":
  acknowledged}` (`crates/finder/src/api.rs:1521-1525`) and give both replies in the module
  paragraph (`crates/finder/src/api.rs:35-44`); in `crates/finder/src/lib.rs` the same in its
  Stop paragraph (`crates/finder/src/lib.rs:25-34`). Nothing else in either file (073's and
  074's lines in `api.rs`'s session-reads paragraph stay as they are).
- [ ] T013 [US3] In `crates/finder/src/mcp/tools.rs`, reword the `stop` and `stop_all`
  descriptions as plan.md § Stop's reply gives them (FR-012), keeping `acknowledged: false`
  and `may still be moving`.
- [ ] T014 [US3] In `crates/finder/README.md`'s `POST /api/stop` row
  (`crates/finder/README.md:491`), give `{"stopped":true,"acknowledged":true}` and
  `{"stopped":true,"acknowledged":false}` and drop "exactly `{"stopped":true}`" (FR-013).

## Phase 4: User Story 4 - The finder alignment shortens an ask that would trail, and says so (Priority: P2)

### Tests first

- [ ] T015 [US4] Create `crates/finder/tests/console/imaging_align_trail.rs` with one test for
  each of US4-S1, US4-S2, US4-S3, US4-S4, US4-S5 and US4-S6, using `super::imaging_align::{rig, ready, call, wait_until,
  Setup}` and `GET /api/session`'s `pointing.dec_deg` for the declination; US4-S5 pushes the
  rig to the pole with `rig.sim.push_to(40.0, 0.0)` before `ready`; US4-S6 reads the README
  with `include_str!`. Add `mod imaging_align_trail;` to `crates/finder/tests/console/main.rs`
  after `mod imaging_align_stop;`. Make owner approval 3's one edit in
  `crates/finder/tests/console/imaging_align_stop.rs` (`rig.sim.push_to(40.0, 0.0);` before
  `ready` in `stop_aborts_a_long_exposure_before_it_finishes`) and nothing else there. Before
  T016 they fail: `trail_arcsec` and `trail_limit_ms` do not exist and no ask is shortened.

### Implementation

- [ ] T016 [US4] In `crates/finder/src/imaging/align.rs` add `SIDEREAL_ARCSEC_PER_S`,
  `TRAIL_LIMIT_ARCSEC`, `trail_arcsec` and `trail_limit_ms`; in `align_start`, after the range
  check, shorten an ask over the limit at the latest live solve's declination to the limit,
  and fill `AlignView`'s new `asked_ms` and `warning` (plan.md § The trail limit; FR-014 to
  FR-016). The default stays `ALIGN_EXPOSURE_MS`. Every refusal and its order stay as they
  are.
- [ ] T017 [US4] In `crates/finder/README.md`, in the MCP paragraph on the alignment
  (`crates/finder/README.md:180-184`) and § Finder alignment
  (`crates/finder/README.md:1613-1630`), say the limit and the shortened ask with the texts of
  US4-S6 (FR-017). Edit no other place.

## Phase 5: User Story 5 - Firmware 2.09 gets a note, not a warning (Priority: P3)

### Tests first

- [ ] T018 [US5] Create `crates/scope-node/tests/firmware_note.rs` with one test for each of
  US5-S1, US5-S2, US5-S3, US5-S4 and US5-S5, connecting `SkyWatcher` over the emulator as
  `crates/scope-node/tests/skywatcher.rs:27-34` does, in paused time; US5-S5 reads the README
  with `include_str!("../README.md")` and `docs/hardware.md` with
  `include_str!("../../../docs/hardware.md")`. Before T019 S1 fails: 2.09 draws the 3.39 warning and
  the report has no notes or journal.

### Implementation

- [ ] T019 [US5] In `crates/scope-node/src/mount/skywatcher/protocol.rs` add
  `BoardReport::notes` and `BoardReport::journal`, and give firmware 2.09 the note in place of
  the warning (FR-018, FR-019); every other firmware keeps its words.
- [ ] T020 [US5] In `crates/scope-node/src/mount/skywatcher/mount_link.rs`, print each line of
  `report.journal()` where the warnings are printed today
  (`crates/scope-node/src/mount/skywatcher/mount_link.rs:224-226`); 073's stop on connect above
  it stays as it is.
- [ ] T021 [US5] In `crates/scope-node/README.md`, at the warnings line
  (`crates/scope-node/README.md:262`), say that notes follow as `mount info: <text>`, and give
  the 2.09 note's line; in `docs/hardware.md`, on the 3.39 line (`docs/hardware.md:153`), say
  that 2.09 draws a note instead, with the text of US5-S5 (FR-020). Edit no other place.

## Execution Order

All five stories are independent (no edge) and ready at the start. Sol builds US1, then US2,
then US3; Ergo builds US4 and US5 at once. Within a story: its tests first, then its
implementation, then the README. Pairs that build side by side share only the files spec.md
§ Work Graph names, in the places plan.md § Plan traps 8 and 11 give.
