---
description: "Tasks for 096: an imaging run that goes back after a bump, and four night faults"
---
# Tasks: An Imaging Run That Goes Back After a Bump, and Four Night Faults

**Prerequisites**: spec.md, plan.md (read § Interfaces and § Plan traps before the first edit)

**Rules for every story**

- Write the tests first and see them fail for the reason the task gives.
- Edit no landed test but those in spec.md § Owner approvals, and there only what the approval names. If
  another landed test fails, the code is wrong: stop and say so.
- Expected values are the spec's literals or an oracle plan.md § Constitution Check names, never read from the
  code under test.
- Time comes from the console's `Clock` and waits from `tokio::time`, so tests run in paused time.
- Tests are modules of `crates/finder/tests/{console,motion,mcp}`: a new file needs its `mod` line in that
  binary's `main.rs`, in order. Add no file to `crates/finder/tests/support`.
- Commit nothing under `crates/finder/web/dist`. No committed text names a host, a network, a place, an
  observer or a machine timing.
- A README sentence a landed test pins stays on one line.

## Phase 1: User Story 1 - An imaging run goes back to its target after a push by hand (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/imaging_run_go_back.rs` with one test for each of US1-S1, US1-S2,
  US1-S3, US1-S4 and US1-S5 on `imaging::run::script::Script`, and one that reads the README (US1-S9). Add
  `mod imaging_run_go_back;` to `crates/finder/tests/console/main.rs` after `mod imaging_run_focus_restore;`. One
  helper plays the mount: it sets the scripted state at given times. Before T004 they do not compile:
  `MountState::Pushed` does not exist.
- [ ] T002 [US1] Create `crates/finder/tests/motion/imaging_run_go_back.rs` with US1-S6 on `super::imaging_run::Rig`,
  US1-S7 on `super::centre::Rig` and US1-S8 on the first with an imaging plan. Add `mod imaging_run_go_back;` to
  `crates/finder/tests/motion/main.rs` after `mod imaging_run_centring;`. Read the mount's place from the
  simulator, never from the console.
- [ ] T003 [US1] Make the edits of approval 1 in `imaging_run_words.rs`, `imaging_run_steps.rs`,
  `crates/finder/tests/motion/imaging_run.rs` and `centre_doubt.rs`.

### Implementation

- [ ] T004 [US1] `crates/finder/src/imaging/run.rs`: `MountState::Pushed`, the state `going_back` in `STATES`
  and its words, `Ending::PushedAway`'s sentence, the three warnings, `StackSteps::pause` and `resume`, `go_back` and `away`,
  `procedure` split before the stack, the two waits for a steady Track before a move, and the stacking loop
  (FR-001 to FR-006, FR-009). Read plan traps 2 to 9 before and after.
- [ ] T005 [US1] `crates/finder/src/imaging/run/console.rs`: what the mount part answers for a push, and the stack
  part's `pause` and `resume`; `crates/finder/src/imaging/run/script.rs`: both recorded as calls;
  `crates/finder/src/imaging/steering.rs`: `hold_exposures`, cleared by `hold` and `release` (FR-002, FR-004,
  FR-005).
- [ ] T006 [US1] `crates/finder/README.md` (FR-008): § An imaging run: the row of `going_back`, the row of
  `pushed_away`, US1-S9's sentence in place of `if it settles away, Track follows the place left instead and the
  run ends`, and that the run stops a slewing mount also at the 10 minutes; § An imaging plan: one sentence. Keep
  every sentence plan.md § Shapes names.
- [ ] T007 [US1] Run the commands of plan.md's record for US1, then the gates.

---

## Phase 2: User Story 2 - The dark test takes its noise from the set's own offset frame (Priority: P2)

### Tests first

- [ ] T009 [US2] In `crates/finder/tests/console/calibration.rs`: pass each mosaic's own `levels` in the five
  landed calls (approval 2), and add US2-S1 and US2-S2 at the end.
- [ ] T010 [US2] In `crates/finder/tests/console/calibration_darks.rs`: the new ending of the refusal and the `Script`
  field that gives the bright samples of each exposure (approval 3); add US2-S3, US2-S4 and US2-S6 at the end.
  US2-S5 is the landed test of the uncovered camera.

### Implementation

- [ ] T011 [US2] `lit_samples` takes the noise to count with (`crates/finder/src/imaging/calibration.rs`), and `collect_darks`
  passes the offset frame's (`crates/finder/src/imaging/calibration/service.rs`) (FR-013, FR-014).
- [ ] T012 [US2] `crates/finder/README.md`: the third refusal, and the sentence after it that says the constants
  have not been measured, which now says what was: capped darks up to 12.5 s, no sensor glow. Keep the warning
  about glow and the one about an uncovered field with few stars. `docs/hardware.md`: rewrite the row on amp
  glow to say the same (FR-015).
- [ ] T013 [US2] Run `cargo nextest run -p finder --test console calibration`, then the gates.

---

## Phase 3: User Story 3 - The focus record needs five steady readings (Priority: P2)

### Tests first

- [ ] T014 [US3] Add US3-S1, US3-S2 and US3-S9 to `crates/finder/tests/console/imaging_focus_arithmetic.rs`,
  US3-S5, US3-S6 and US3-S7 to `imaging_focus_star_run.rs` (S6 and S7 over a solver of the test's own, as
  `SparseSolver` there) and US3-S8 to `imaging_focus_check.rs`.
- [ ] T015 [US3] Make the edits of approvals 4 to 7 in `imaging_focus_aid.rs` (US3-S3), `imaging_focus_far_out.rs`
  (US3-S4), `imaging_focus_check.rs`, `focus_tile_once.rs` and `setup_optics.rs`. US3-S4 also reads
  `focus.json` before the fifth reading of the new tile.

### Implementation

- [ ] T016 [US3] `crates/finder/src/imaging/focus/aid.rs`: the last five readings, `Step::record`, `Aid::another_tile`
  (FR-016).
- [ ] T017 [US3] `crates/finder/src/imaging/focus/run.rs`: `note()` notes the record reading, `field_read` ends on
  one or at fifteen frames, showing its last settled reading, and the second search calls `another_tile` when
  it moves (FR-017, FR-018). Judge before noting.
- [ ] T018 [US3] `crates/finder/README.md` (the field read and the focus record), `GLOSSARY.md` (Focus record, Field
  read, Settled reading) and `docs/console-tour.md` (FR-019).
- [ ] T019 [US3] Run `cargo nextest run -p finder --test console focus`, `--test console setup_` and `--test motion
  imaging`, then the gates.

---

## Phase 4: User Story 4 - Status says when the cooler is not holding its set point (Priority: P3)

### Tests first

- [ ] T020 [US4] Create `crates/finder/tests/console/status_cooler.rs` with US4-S1, US4-S2, US4-S3, US4-S4, US4-S5
  and US4-S6, over an imaging camera
  that wraps `SyntheticImagingCamera` and reports the temperature, set point, power and cooler the test sets
  and fails a status read when told to,
  as `ScriptedCamera` in `crates/finder/tests/console/calibration_darks.rs` wraps it; add `mod status_cooler;`
  to `crates/finder/tests/console/main.rs` after `mod status;`.
- [ ] T021 [US4] Make the edits of approval 8 in `status_parts.rs`, row by row, and `status_docs.rs` (US4-S7).

### Implementation

- [ ] T022 [US4] Create `crates/finder/src/imaging/cooler.rs`, feed it in `poll_status`
  (`crates/finder/src/imaging/mod.rs`), and let the imaging camera's row read it
  (`crates/finder/src/status.rs`) in place of the full-power rule (FR-020).
- [ ] T023 [US4] The Status row in `crates/finder/README.md` (FR-021).
- [ ] T024 [US4] Run `cargo nextest run -p finder --test console status`, then the gates.

---

## Phase 5: User Story 5 - A GoTo waits 60 s for its first solve after settling (Priority: P3)

### Tests first

- [ ] T025 [US5] Create `crates/finder/tests/motion/goto/wait.rs` with US5-S1, US5-S2 and US5-S3, over a solver that
  answers
  no solve from the first `solving` for a set time, built as `Scale` in
  `crates/finder/tests/motion/goto/field.rs:16-55`; add `mod wait;` to
  `crates/finder/tests/motion/goto/mod.rs` after `mod tilt;`.
- [ ] T026 [US5] Make the edits of approval 9 in `goto/field.rs` (US5-S4) and `model_docs.rs` (US5-S5).

### Implementation

- [ ] T027 [US5] `crates/finder/src/goto.rs:1485`: wait `SOLVE_WAIT`, 60 s (FR-022); the README's sentence
  (FR-023).
- [ ] T028 [US5] Run `cargo nextest run -p finder --test motion goto` and `--test console model_docs`, then the
  gates.

---

## Phase 6: User Story 6 - The page and the safety pages say that the telescope goes back by itself (Priority: P1)

After US1 has landed.

### Tests first

- [ ] T029 [US6] Create `crates/finder/web/src/components/ImagingRunGoBack.test.tsx` with US6-S1.
- [ ] T030 [US6] Create `crates/finder/tests/console/imaging_run_go_back_docs.rs` with US6-S2; add
  `mod imaging_run_go_back_docs;` to `crates/finder/tests/console/main.rs` after `mod imaging_run_go_back;`.

### Implementation

- [ ] T031 [US6] `crates/finder/web/src/api.ts` and `crates/finder/web/src/components/ImagingRunBlock.tsx` (FR-007):
  nothing new above the start button.
- [ ] T032 [US6] `docs/safety-and-security.md`, `docs/architecture.md` and `GLOSSARY.md` (Followed push) (FR-010). Keep
  every sentence plan.md § Shapes names.
- [ ] T033 [US6] Run the commands of plan.md's record for US6, then the gates.
