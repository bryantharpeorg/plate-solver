---
description: "Task list for 076-small-faults-need-no-hand: Small Faults Need No Hand"
---

# Tasks: Small Faults Need No Hand

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: open (074 and 075 have not; the
  seat re-anchors on them when they land);
- the owner decisions D1 to D5 in spec.md are answered, and the Sol-only list: open (the flip
  ask);
- cynical review round 1, folded: open;
- no operator-staged file is needed: met (every fixture, stub and test solver a test uses is
  written in the test).

**Rules for every story:**
- Edit no existing test but the ones owner approval 1 names, as it says (US3 only). Never edit
  a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or
  `.specify/`. If any other existing test fails, stop and escalate with its exact output.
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
  US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8 and US1-S9: the controller's scenarios call `scope_node::exposure::{Controller,
  Ceilings, Reading}` directly; US1-S8 builds the node rig of spec.md § User Scenarios (a fake
  finder camera implementing `scope_node::Camera`, `NodeService::with_controls` with a 1 s
  frame interval, frames read over the in-memory transport as
  `crates/scope-node/tests/indi_finder_node.rs:373-408` reads them, paused time); US1-S9 reads
  the README with `include_str!("../README.md")`. Before T002 they fail: `Ceilings`,
  `Reading`, `background` and `WASHED_OUT` do not exist.

### Implementation

- [ ] T002 [US1] In `crates/scope-node/src/exposure.rs` add `WASHED_OUT`, `CEILING_S`,
  `background`, `Reading` and `Ceilings` with `Ceilings::next` (plan.md § The washed-out
  frame; FR-001 to FR-004). `Controller::new`, `Controller::next` and the module's three tests
  stay exactly as they are.
- [ ] T003 [US1] In `crates/scope-node/src/service.rs`'s `run`, keep one `Ceilings` beside
  `actual` and answer `actual` through `ceilings.next` with the frame's `Reading` (its
  background read before `frame.pixels` moves); nothing else in the loop changes.
- [ ] T004 [US1] In `crates/scope-node/README.md`, after the exposure cap paragraph
  (`crates/scope-node/README.md:156-163`), add a paragraph **Washed-out frames.** holding the
  texts `A frame whose median sample is 192 or more is washed out` and `does not raise it above
  that for 10 minutes`, and saying that a value the console fixed is never moved (FR-005).

## Phase 2: User Story 2 - A failed imaging solve keeps the imaging solver's log (Priority: P2)

### Tests first

- [ ] T005 [US2] Create `crates/finder/tests/console/imaging_solve_log.rs` with one test for
  each of US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US2-S6, US2-S7 and US2-S8: copy the stub and sleeper programs and the FITS helpers of
  `crates/finder/tests/console/imaging_astap.rs:62-83` and
  `crates/finder/tests/console/imaging_astap.rs:105-221`, and build the solve rig of
  `crates/finder/tests/console/imaging_solve.rs:51-128` in the file, keeping its `AppState` for
  the MCP calls (`crate::support::mcp::{app, call, send, body}`), with the logging and silent
  solvers written in the file; US2-S8 reads the README with `include_str!`. Add `mod
  imaging_solve_log;` to `crates/finder/tests/console/main.rs` after `mod imaging_solve;`.
  Before T006 they fail: no log is written and no view carries `log`.

### Implementation

- [ ] T006 [US2] In `crates/finder/src/imaging/astap.rs`: `call` records whether the child was
  spawned; `run` reads `stdout.txt`, `stderr.txt` and `frame.ini` before removing the folder,
  whatever `call` answered; the solve writes the log beside the frame when its answer is an
  error and the child was spawned, and removes that file when its answer is a solve (plan.md
  § The solve log; FR-006, FR-007). `measure` keeps no log. The work folder is still removed.
- [ ] T007 [US2] In `crates/finder/src/imaging/solving.rs` add `SolveView::log`, find the log
  beside the frame after a failed answer and before the sidecar is written, add `log` to a
  failed sidecar, and carry it through `Ended` and `ended_view` (FR-008).
- [ ] T008 [US2] In `crates/finder/src/mcp/tools.rs`'s `solve_imaging_frame`, answer a failure
  with `log` as the error words, `the imaging solver's log: <log>` and the log's last 50 lines
  (FR-009); its description stays word for word.
- [ ] T009 [US2] In `crates/finder/README.md`: the `solve_imaging_frame` bullet
  (`crates/finder/README.md:142-146`) names the log lines; after the ASTAP paragraph's sidecar
  sentence (`crates/finder/README.md:1303-1306`) add where the log is kept, for how long and
  how it is reached, with the texts `<id>.solve.log`, `never removes a solve log` and `the
  imaging solver's log:` (FR-010). Edit no other place in the README.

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
  acknowledged}` (`crates/finder/src/api.rs:1516-1520`) and give both replies in the module
  paragraph (`crates/finder/src/api.rs:35-44`); in `crates/finder/src/lib.rs` the same in its
  Stop paragraph (`crates/finder/src/lib.rs:25-34`). Nothing else in either file (074 US6 edits
  `api.rs` elsewhere).
- [ ] T013 [US3] In `crates/finder/src/mcp/tools.rs`, reword the `stop` and `stop_all`
  descriptions as plan.md § Stop's reply gives them (FR-012), keeping `acknowledged: false`
  and `may still be moving`.
- [ ] T014 [US3] In `crates/finder/README.md`'s `POST /api/stop` row
  (`crates/finder/README.md:492`), give `{"stopped":true,"acknowledged":true}` and
  `{"stopped":true,"acknowledged":false}` and drop "exactly `{"stopped":true}`" (FR-013).

## Phase 4: User Story 4 - The finder alignment keeps stars round, and says when an ask will trail (Priority: P2)

### Tests first

- [ ] T015 [US4] Create `crates/finder/tests/console/imaging_align_trail.rs` with one test for
  each of US4-S1, US4-S2, US4-S3, US4-S4, US4-S5 and US4-S6, using `super::imaging_align::{rig, ready, call, wait_until,
  Setup}` and `GET /api/session`'s `pointing.dec_deg` for the declination; US4-S6 reads the
  README with `include_str!`. Add `mod imaging_align_trail;` to
  `crates/finder/tests/console/main.rs` after `mod imaging_align_stop;`. Before T016 they fail:
  `trail_px` and `trail_limit_ms` do not exist and no warning is given.

### Implementation

- [ ] T016 [US4] In `crates/finder/src/imaging/align.rs` add `SIDEREAL_ARCSEC_PER_S`,
  `TRAIL_LIMIT_PX`, `trail_px` and `trail_limit_ms`; in `align_start` take the default as the
  shorter of `ALIGN_EXPOSURE_MS` and the limit, and fill `AlignView`'s new `trail_px` and
  `warning` for a longer ask (plan.md § The trail limit; FR-014 to FR-016). Every refusal and
  its order stay as they are.
- [ ] T017 [US4] In `crates/finder/README.md`, in the MCP paragraph on the alignment
  (`crates/finder/README.md:180-184`) and § Finder alignment
  (`crates/finder/README.md:1568-1585`), say the default and the limit with the texts `16
  sensor pixels`, `trail_px` and `keeps them under 16 px` (FR-017). Edit no other place.

## Phase 5: User Story 5 - Firmware 2.09 gets a note, not a warning (Priority: P3)

### Tests first

- [ ] T018 [US5] Create `crates/scope-node/tests/firmware_note.rs` with one test for each of
  US5-S1, US5-S2, US5-S3, US5-S4 and US5-S5, connecting `SkyWatcher` over the emulator as
  `crates/scope-node/tests/skywatcher.rs:27-34` does, in paused time; US5-S5 reads the README
  with `include_str!("../README.md")`. Before T019 S1 fails: 2.09 draws the 3.39 warning and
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
  the 2.09 note's line (FR-020). Edit no other place.

## Execution Order

All five stories are independent (no edge) and ready at the start. Sol builds US1, then US2,
then US3; Ergo builds US4 and US5 at once. Within a story: its tests first, then its
implementation, then the README. Pairs that build side by side share only the files spec.md
§ Work Graph names, in the places plan.md § Plan traps 8 and 11 give.
