---
description: "Task list for 073-faults-stop-safely-and-say-so: Faults Stop Safely and Say So"
---

# Tasks: Faults Stop Safely and Say So

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met at 360dd512 (070 complete);
- the owner decisions D1 to D5 in spec.md are answered, and the Sol-only list: open (the flip
  ask);
- cynical review round 1, folded: met (this revision);
- no operator-staged file is needed: met (every request, fixture and fault a test uses is
  written in the test or added by US1).

**Rules for every story:**
- Edit no existing test but the ones owner approvals 1 to 5 name, as each says (from/to
  there). Never edit a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`,
  `ergane.yaml` or `.specify/`. If any other existing test fails, stop and escalate with its
  exact output. A test file an earlier story of this spec created is an existing test: each
  story's tests go in a new file of its own.
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates. No crate is added;
  `Cargo.toml`, `Cargo.lock` and `proto/` are never edited; no MCP tool's arguments or
  description change; nothing under `crates/finder/web/dist` is committed (#525).
- `tracking.rs`'s loop body (rates, forecasts, take-ups, keyhole, gaps) is not reshaped:
  touch only the fault sites, the turn's calls, `end`, `State`, `pointing`'s early return
  while restarting, the new constants and the run's closing lines (plan.md § Plan traps 3).
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging camera" and "finder
  camera", never "finder" alone, and "scope node", never "the Pi", in every message.
- Every new public item has its doc comment (`cargo doc -D warnings`).
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 1 - Track rides out a short mount fault and names every ending (Priority: P1)

### Tests first

- [ ] T001 [US1] In `crates/simulator/src/mount.rs` add `SimMount::set_answering` and
  `SimMount::stall_for` (FR-006, plan.md § Track's faults and endings) with their doc
  comments; nothing else in the simulator changes. Create
  `crates/finder/tests/support/faults.rs` (`#![allow(dead_code)]`) with the Track rig of
  plan.md § Interfaces, and add `pub mod faults;` to `crates/finder/tests/support/mod.rs` in
  its sorted place.
- [ ] T002 [US1] Create `crates/finder/tests/motion/tracking/faults.rs` with one test for
  each of US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, using
  `crate::support::faults::Rig`, `crate::support::live::request` and, for US1-S2's MCP call,
  `crate::support::mcp::{app, call, send, body}`; add `mod faults;` to
  `crates/finder/tests/motion/tracking/mod.rs` in its sorted place. Before T003 they fail:
  `AppState::with_journal` does not exist, Track ends `link_lost` for a refused call, writes
  no journal line and has no `ended_detail`.

### Implementation

- [ ] T003 [US1] In `crates/finder/src/session.rs` add `Journal` and `Session::set_journal`,
  hand the session's journal to each Tracker `begin_tracking` builds, and add `TrackView`'s
  `ended_detail` (FR-004, FR-005). In `crates/finder/src/api.rs` add `AppState::with_journal`
  and `ended_detail?` in the module paragraph's `track` line, and nothing else in that file
  (US5 writes it beside US1).
- [ ] T004 [US1] In `crates/finder/src/tracking.rs` add `CALL_LIMIT`, `RIDE_OUT`, the
  bounded call and its `Fault` with FR-002's classes, `State::ended_detail`,
  `Tracker::with_journal`, the ride-out at the turn's calls, and the journal line in
  `Shared::end`'s transition (FR-001 to FR-004, plan.md § Track's faults and endings).
- [ ] T005 [US1] In `crates/finder/README.md`'s `track` paragraph list `ended_detail?`, the
  reason `mount_error` with the node's words, and the line `track ended: mount_error: <the
  node's words>` beside `track ended: <reason>`, in as few words as that takes (FR-007).
- [ ] T006 [US1] Run the gates, then commit the green story (FR-001 to FR-007; US1-S1, US1-S2,
  US1-S3, US1-S4, US1-S5, US1-S6, US1-S7).

## Phase 2: User Story 2 - Track restarts by itself when the mount or the link comes back (Priority: P1)

### Tests first

- [ ] T007 [US2] Create `crates/finder/tests/motion/tracking/restart.rs` with one test for
  each of US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US2-S6, US2-S7, US2-S8, US2-S9, US2-S10, using
  US1's `crate::support::faults::Rig`; add `mod restart;` to
  `crates/finder/tests/motion/tracking/mod.rs` in its sorted place. Edit
  `crates/finder/tests/motion/tracking/tracker.rs:393-423` as owner approval 1 says and
  `crates/finder/tests/motion/imaging_run.rs:362-368` as owner approval 2 says (from/to
  there). Before T008 they fail: Track ends `off` for good on a fault.

### Implementation

- [ ] T008 [US2] In `crates/finder/src/tracking.rs` add `RESTART_WITHIN`, the state
  `restarting` (set by `end` for `mount_error` and `link_lost`, read by `pause()` and
  `mark`), `pointing`'s record while restarting, and the restart wait in the run's closing
  lines with its guards, its generation check under the control lock, its select on the
  cancel watch, the push hold and its journal lines (FR-008 to FR-011, plan.md § Track
  restarts). In `crates/finder/src/session.rs` mark a push followed in the live intake while
  Track reads `restarting` and the pointing lies beyond the push threshold of the held place
  (FR-008).
- [ ] T009 [US2] In `crates/finder/README.md`'s `track` paragraph add `restarting` and the two
  journal lines (FR-012).
- [ ] T010 [US2] Run the gates, then commit the green story (FR-008 to FR-012; US2-S1, US2-S2,
  US2-S3, US2-S4, US2-S5, US2-S6, US2-S7, US2-S8, US2-S9, US2-S10; owner approvals 1 and 2).

## Phase 3: User Story 3 - A stack or a run pauses while Track is down and says why (Priority: P1)

### Tests first

- [ ] T011 [US3] Create `crates/finder/tests/motion/track_pause.rs` with the run rig of
  spec.md (built as `crates/finder/tests/motion/imaging_run_stack.rs:24-105` builds its rig,
  the console's own run parts) and one test for each of US3-S1, US3-S2, US3-S3, US3-S4,
  US3-S5, US3-S6, US3-S7; add `mod track_pause;` to `crates/finder/tests/motion/main.rs` in
  its sorted place. Edit `crates/finder/tests/motion/imaging_run_stack.rs:265-286` as owner
  approval 3 says (from/to there). Before T012 they fail: the stack takes subs after Track
  ends and its view has no `paused`; the run ends `mount_failed`.

### Implementation

- [ ] T012 [US3] In `crates/finder/src/session.rs` add `track_words` and
  `Session::track_pause`; in `crates/finder/src/imaging/steering.rs` apply FR-013's rule in
  `before_exposure` before `read_steady`, setting `waiting` and the pause word and keeping
  the words; in `crates/finder/src/imaging/stack/service.rs` add `StackView`'s `paused`
  (FR-013 to FR-015).
- [ ] T013 [US3] In `crates/finder/src/imaging/run.rs` add `MountState::Paused`, keep its
  words in the run and use them in the `paused_by_tracker` message, and end the run as today
  at every poll but the stacking loop's; in `crates/finder/src/imaging/run/console.rs` answer
  `Paused` where today's mapping gives `LinkLost` or `MountFailed` (FR-016).
- [ ] T014 [US3] In `crates/finder/README.md` describe the stack's `paused`, `Turn Track on to
  go on.`, the `paused_by_tracker` row's new message, and in the `link_lost` and
  `mount_failed` rows that a stacking run pauses (FR-017).
- [ ] T015 [US3] Run the gates, then commit the green story (FR-013 to FR-017; US3-S1, US3-S2,
  US3-S3, US3-S4, US3-S5, US3-S6, US3-S7; owner approval 3).

## Phase 4: User Story 4 - The scope node stops a mount on every connect, and journals its watchdog (Priority: P2)

### Tests first

- [ ] T016 [P] [US4] Create `crates/scope-node/tests/mount_faults.rs` with one test for each
  of US4-S1, US4-S2, US4-S3, US4-S4, US4-S5: S1 to S3 on the emulator rig as
  `crates/scope-node/tests/mount_reset.rs:30-56` builds and polls it, S4 with the shipped
  binary as `crates/scope-node/tests/mount_link.rs:159-199` runs it, reading its stderr line
  by line, S5 reading `crates/scope-node/README.md`. Before T017 they fail: no stop on
  connect, no watchdog line.

### Implementation

- [ ] T017 [US4] In `crates/scope-node/src/mount/skywatcher/mount_link.rs` stop both axes in
  `attempt` on every connect, before the board is offered (FR-018, FR-019); in
  `crates/scope-node/src/mount/watchdog.rs` log the fire by the stop's answer (FR-020); in
  `crates/scope-node/README.md` name both lines and the stop on connect (FR-021).
- [ ] T018 [US4] Run the gates, then commit the green story (FR-018 to FR-021; US4-S1, US4-S2,
  US4-S3, US4-S4, US4-S5).

## Phase 5: User Story 5 - The status shows a missing mount and the node's rows at once (Priority: P2)

### Tests first

- [ ] T019 [P] [US5] Create `crates/finder/tests/console/status_faults.rs` with one test for
  each of US5-S1, US5-S2, US5-S3, US5-S4 on the rigs spec.md names; add `mod status_faults;`
  to `crates/finder/tests/console/main.rs` in its sorted place. Edit
  `crates/finder/tests/console/status_parts.rs:512-517` as owner approval 4 says and
  `crates/finder/tests/console/status_node.rs:67-69` and
  `crates/finder/tests/console/status_node.rs:157-159` as owner approval 5 says
  (from/to there). Before T020 they fail: no Mount row with no mount, no node rows on the first
  read, "sync again" after the sync.

### Implementation

- [ ] T020 [US5] In `crates/finder/src/status.rs` add `MountFacts::sync_needed`,
  `Facts::mount_missing` and its row, the row's words by `sync_needed`, and a `start_health`
  that waits for the link's health client; in `crates/finder/src/api.rs` start it beside each
  of the three mount monitor starts, and nothing else in that file (FR-022 to FR-024).
- [ ] T021 [US5] Run the gates, then commit the green story (FR-022 to FR-024; US5-S1, US5-S2,
  US5-S3, US5-S4; owner approvals 4 and 5).

## Phase 6: User Story 6 - The page says why Track and the stack stopped (Priority: P2)

### Tests first

- [ ] T022 [P] [US6] Create `crates/finder/web/src/components/TrackFaults.test.tsx` with one
  test for each of US6-S1, US6-S2, US6-S3, US6-S4, US6-S5, its session, stack and steering
  objects written in the test. Before T023 they fail: no `mount_error` words, no restarting
  line, nothing without a mount, no paused line, the generic steering words.

### Implementation

- [ ] T023 [US6] In `crates/finder/web/src/api.ts` add the types; in
  `crates/finder/web/src/components/TrackControl.tsx` the words, the restarting line and the
  lines without a mount; in `crates/finder/web/src/components/StackBlock.tsx` the paused line;
  in `crates/finder/web/src/components/SteeringBlock.tsx` the three pause words (FR-025 to
  FR-028). Commit nothing in `dist`.
- [ ] T024 [US6] Run the gates, then commit the green story (FR-025 to FR-028; US6-S1, US6-S2,
  US6-S3, US6-S4, US6-S5).

## Execution Order

```text
US1 -> US2 -> US3
US4
US5
US6
```

- **US1, US4, US5 and US6** start from a `main` that holds every spec of `depends_on_landed`
  (360dd512 does). US1 and US5 both write `crates/finder/src/api.rs`, in hunks far apart
  (plan.md § Refinement Record, `concurrent`); no other pair of them writes one file.
- **US2** starts once US1 has merged: it writes `tracking.rs`, `session.rs`,
  `crates/finder/README.md` and `crates/finder/tests/motion/tracking/mod.rs` after US1, and its
  tests use US1's rig and the simulated mount's faults.
- **US3** starts once US2 has merged: it reads Track's `restarting`, writes `session.rs` and
  `crates/finder/README.md` after US1 and US2, and uses the simulated mount's faults.
- **`[P]`** marks US4, US5 and US6, which may build beside the chain.
