---
description: "Tasks for 096: a plan that can ride out a bump, and four night faults"
---
# Tasks: A Plan That Can Ride Out a Bump, and Four Night Faults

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

## Phase 1: User Story 1 - An imaging plan can go on by itself after a push by hand (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/imaging_plan_go_back.rs` with one test for each of US1-S1,
  US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8, US1-S9, US1-S10, US1-S11, US1-S12, US1-S13
  and US1-S15, and add `mod imaging_plan_go_back;` to `crates/finder/tests/console/main.rs`
  before `mod imaging_plan_push;`. One rig on `imaging::plan::script::Script` serves S1 to S12, built as
  `crates/finder/tests/console/imaging_plan_push.rs` builds its own; it can set the hold at given times.
  S4 and S8 give the script its targets' spans. S11 writes the record as JSON in a scratch folder. S13 uses
  the router. Before T003 they do not compile: `Plan::set_go_back_after_push`, `Script::set_hold` and `Hold`
  do not exist.
- [ ] T002 [US1] Create `crates/finder/tests/motion/imaging_plan_hold.rs` with US1-S14 on
  `support::goto::Rig`, reading `finder::imaging::plan::console::steps(&rig.state).hold()`; push with
  `mount.push_by(0.0, -2.0)`, slow the frames with `controls.set_frame_interval`. Add
  `mod imaging_plan_hold;` to `crates/finder/tests/motion/main.rs` after `mod imaging_plan_guard;`.

### Implementation

- [ ] T003 [US1] In `crates/finder/src/imaging/plan.rs`, `plan/console.rs` and `plan/script.rs`: `Hold`,
  `PlanSteps::hold` with its default, the console's answer and `Script::set_hold` (plan.md § The plan after a
  push). The script does not record `hold` as a call.
- [ ] T004 [US1] In `crates/finder/src/imaging/plan.rs` and `plan/store.rs`: the state's new fields, what
  `Plan::set`, `Plan::start` and a loaded file do with them, `Plan::set_go_back_after_push`, `PushWaitView` and
  the view's two keys (FR-001, FR-007, FR-008).
- [ ] T005 [US1] In `crates/finder/src/imaging/plan.rs`: the loop's four changes, the rest's rule in
  `begin_ending` and the two alerts (FR-003 to FR-006). Read plan traps 2 to 7 before and after.
- [ ] T006 [US1] In `crates/finder/src/imaging/routes.rs`: `put_go_back_after_push` (FR-002).
- [ ] T007 [US1] `crates/finder/README.md` (the API row after `rest_at_end`'s and § An imaging plan),
  `docs/safety-and-security.md` and `docs/architecture.md` (FR-009). Keep every sentence plan.md § Shapes names.
- [ ] T008 [US1] Run `cargo nextest run -p finder --test console imaging_plan` and `--test motion imaging_plan`,
  then the gates.

---

## Phase 2: User Story 2 - The page and MCP show the setting (Priority: P1)

### Tests first

- [ ] T009 [US2] Create `crates/finder/web/src/components/GoBackChoice.test.tsx` with US2-S1, US2-S2, US2-S3, US2-S4
  and US2-S5, rendering
  `PlanNight` and `PlanProgress` on the rig in `crates/finder/web/src/test/imagePlan.ts`. Add
  `go_back_after_push: false` to the view in `crates/finder/web/src/test/planViews.ts` and the route to the
  allowed writes in `imagePlan.ts` (approval 1).
- [ ] T010 [US2] Create `crates/finder/tests/mcp/imaging_plan_go_back.rs` with US2-S6 and US2-S7, and add its `mod`
  line to `crates/finder/tests/mcp/main.rs` after `mod imaging_plan;`.

### Implementation

- [ ] T011 [US2] `crates/finder/web/src/api.ts`: the view's two keys and `putImagingPlanGoBackAfterPush`;
  `crates/finder/web/src/components/GoBackChoice.tsx`; show it after the rest choice in both
  `PlanNight.tsx` and `PlanProgress.tsx`, holding Start and Stop while a change is out; the state line and the
  stop during a push wait in `PlanProgress.tsx` (FR-010).
- [ ] T012 [US2] `crates/finder/src/mcp/tools.rs`: the sentences in `get_imaging_plan`, `start_imaging_plan` and
  `stop_imaging_plan`
  (FR-011). `crates/finder/README.md` § MCP clients and `docs/console-tour.md` § The imaging plan (FR-012).
- [ ] T013 [US2] Run `npm --prefix crates/finder/web test` and `cargo nextest run -p finder --test mcp
  imaging_plan`, then the gates.

---

## Phase 3: User Story 3 - The dark test takes its noise from the set's own offset frame (Priority: P2)

### Tests first

- [ ] T014 [US3] In `crates/finder/tests/console/calibration.rs`: pass each mosaic's own `levels` in the five
  landed calls (approval 2), and add US3-S1 and US3-S2 at the end.
- [ ] T015 [US3] In `crates/finder/tests/console/calibration_darks.rs`: the new ending of the refusal and the `Script`
  field that gives the bright samples of each exposure (approval 3); add US3-S3, US3-S4 and US3-S6 at the end.
  US3-S5 is the landed test of the uncovered camera.

### Implementation

- [ ] T016 [US3] `lit_samples` takes the noise to count with (`crates/finder/src/imaging/calibration.rs`), and `collect_darks`
  passes the offset frame's (`crates/finder/src/imaging/calibration/service.rs`) (FR-013, FR-014).
- [ ] T017 [US3] `crates/finder/README.md`: the third refusal, and the sentence after it that says the constants
  have not been measured, which now says what was: capped darks up to 12.5 s, no sensor glow. Keep the warning
  about glow and the one about an uncovered field with few stars. `docs/hardware.md`: rewrite the row on amp
  glow to say the same (FR-015).
- [ ] T018 [US3] Run `cargo nextest run -p finder --test console calibration`, then the gates.

---

## Phase 4: User Story 4 - The focus record needs five steady readings (Priority: P2)

### Tests first

- [ ] T019 [US4] Add US4-S1, US4-S2 and US4-S9 to `crates/finder/tests/console/imaging_focus_arithmetic.rs`,
  US4-S5, US4-S6 and US4-S7 to `imaging_focus_star_run.rs` (S6 and S7 over a solver of the test's own, as
  `SparseSolver` there) and US4-S8 to `imaging_focus_check.rs`.
- [ ] T020 [US4] Make the edits of approvals 4 to 7 in `imaging_focus_aid.rs` (US4-S3), `imaging_focus_far_out.rs`
  (US4-S4), `imaging_focus_check.rs`, `focus_tile_once.rs` and `setup_optics.rs`. US4-S4 also reads
  `focus.json` before the fifth reading of the new tile.

### Implementation

- [ ] T021 [US4] `crates/finder/src/imaging/focus/aid.rs`: the last five readings, `Step::record`, `Aid::another_tile`
  (FR-016).
- [ ] T022 [US4] `crates/finder/src/imaging/focus/run.rs`: `note()` notes the record reading, `field_read` ends on
  one or at fifteen frames, showing its last settled reading, and the second search calls `another_tile` when it moves (FR-017, FR-018). Judge before noting.
- [ ] T023 [US4] `crates/finder/README.md` (the field read and the focus record), `GLOSSARY.md` (Focus record, Field
  read, Settled reading) and `docs/console-tour.md` (FR-019).
- [ ] T024 [US4] Run `cargo nextest run -p finder --test console focus`, `--test console setup_` and `--test motion
  imaging`, then the gates.

---

## Phase 5: User Story 5 - Status says when the cooler is not holding its set point (Priority: P3)

### Tests first

- [ ] T025 [US5] Create `crates/finder/tests/console/status_cooler.rs` with US5-S1, US5-S2, US5-S3, US5-S4, US5-S5
  and US5-S6, over an imaging camera
  that wraps `SyntheticImagingCamera` and reports the temperature, set point, power and cooler the test sets
  and fails a status read when told to,
  as `ScriptedCamera` in `crates/finder/tests/console/calibration_darks.rs` wraps it; add `mod status_cooler;`
  to `crates/finder/tests/console/main.rs` after `mod status;`.
- [ ] T026 [US5] Make the edits of approval 8 in `status_parts.rs`, row by row, and `status_docs.rs` (US5-S7).

### Implementation

- [ ] T027 [US5] Create `crates/finder/src/imaging/cooler.rs`, feed it in `poll_status`
  (`crates/finder/src/imaging/mod.rs`), and let the imaging camera's row read it
  (`crates/finder/src/status.rs`) in place of the full-power rule (FR-020).
- [ ] T028 [US5] The Status row in `crates/finder/README.md` (FR-021).
- [ ] T029 [US5] Run `cargo nextest run -p finder --test console status`, then the gates.

---

## Phase 6: User Story 6 - A GoTo waits 60 s for its first solve after settling (Priority: P3)

### Tests first

- [ ] T030 [US6] Create `crates/finder/tests/motion/goto/wait.rs` with US6-S1, US6-S2 and US6-S3, over a solver that
  answers
  no solve from the first `solving` for a set time, built as `Scale` in
  `crates/finder/tests/motion/goto/field.rs:16-55`; add `mod wait;` to
  `crates/finder/tests/motion/goto/mod.rs` after `mod tilt;`.
- [ ] T031 [US6] Make the edits of approval 9 in `goto/field.rs` (US6-S4) and `model_docs.rs` (US6-S5).

### Implementation

- [ ] T032 [US6] `crates/finder/src/goto.rs:1485`: wait `SOLVE_WAIT`, 60 s (FR-022); the README's sentence
  (FR-023).
- [ ] T033 [US6] Run `cargo nextest run -p finder --test motion goto` and `--test console model_docs`, then the
  gates.
