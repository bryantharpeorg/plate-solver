---
description: "Tasks for 101: a mosaic lines up with the camera"
---
# Tasks: A Mosaic Lines Up With the Camera

**Prerequisites**: spec.md, plan.md (read § Interfaces and § Plan traps before the first edit)

**Rules for every story**

- Write the tests first and see them fail for the reason the task gives.
- Edit no landed test but those in spec.md § Owner approvals, and there only what the approval names. If another
  landed test fails, the code is wrong: stop and say so.
- Expected values are the spec's literals, corners worked out in the test, the simulator's own camera angle, a script's
  record of calls or a committed page. None is read from the code under test.
- Each test carries its scenario's Given, values and all, as a comment. Whoever judges the story sees the change and the
  story's own scenarios, and nothing that stands elsewhere.
- Time comes from the test's `Clock` and `tokio::time`, both paused.
- A finder test is a module of `crates/finder/tests/{console,motion,mcp}`: a new file needs its `mod` line, in order.
  Add no file to `crates/finder/tests/support`.
- Nothing under `crates/finder/src/imaging/` works out how the sky turns (plan.md § Technical Context).
- Sentences for the page, the chat and the documents are the spec's, letter for letter. A sentence that a test reads
  may break over lines; one that a landed test pins stays as it is.
- Say "mosaic", "panel" and "cell", never "tile" or "pane".
- Commit nothing under `crates/finder/web/dist`. No committed text names a host, a network, a place, an observer or a
  machine timing.

## Phase 1: User Story 1 - The console knows how the camera's frame lies (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/src/tube_up.rs` with its tests of US1-S1 and US1-S2: a place by height and
  direction at a site, and a base that leans, worked out on directions in the test. Before the code the function answers
  a wrong constant. Read plan traps 1 and 2.
- [ ] T002 [US1] Create `crates/finder/tests/console/frame_angle.rs` with US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8
  and US1-S9, and its `mod` line in `crates/finder/tests/console/main.rs`. Before the code there is no
  `relation.turn_deg`.

### Implementation

- [ ] T003 [US1] `crates/finder/src/tube_up.rs`, `crates/finder/src/lib.rs`: `up_deg`, with the fitted base;
  `parallactic` moves there from `crates/finder/src/nudge.rs`, which uses it from there (FR-001).
- [ ] T004 [US1] `crates/finder/src/imaging/relation.rs`: `Relation` holds the turn and its time beside the scale, kept,
  shown and forgotten with it; a file without them is read as today (FR-003). Read plan trap 3.
- [ ] T005 [US1] `crates/finder/src/imaging/solving.rs` and `crates/finder/src/imaging/stack/service.rs`: store the turn
  where the scale is stored, and in the stack right after its solve, before it is settled whether the photo is stacked.
  Write the file only for 0.1° or more (FR-002). Read plan trap 4.
- [ ] T006 [US1] `crates/finder/README.md`, beside `relation.scale`: what `relation.turn_deg` is.
- [ ] T007 [US1] Run the Rust commands of plan.md § Technical Context, then the gates.

---

## Phase 2: User Story 2 - The grid lies along the frame (Priority: P1)

### Tests first

- [ ] T008 [US2] `crates/finder/src/imaging/plan/script.rs`: `set_frame` and `set_frame_up`, so that the rig of the spec
  can be made. No landed test changes by it.
- [ ] T009 [US2] Create `crates/finder/tests/console/imaging_plan_grid.rs` with US2-S2, US2-S3, US2-S4, US2-S5, US2-S6,
  US2-S7, US2-S8, US2-S9 and US2-S10, and its `mod` line in `crates/finder/tests/console/main.rs`. Before the code a
  mosaic without a step is refused or has equal steps.
- [ ] T010 [US2] Owner approvals 1 and 2 in `crates/finder/tests/console/imaging_plan_mosaic.rs`: the table of US2-S1,
  and the `grid` of US2-S11. The other tests of that file stay as they are.

### Implementation

- [ ] T011 [US2] Create `crates/finder/src/imaging/plan/grid.rs`: `Grid`, `cell`, `lay` (FR-004, FR-006). Read plan trap
  13.
- [ ] T012 [US2] `crates/finder/src/imaging/plan/mosaic.rs`: `nights`, `grid`, the typed step as a grid, panels along
  the grid, the refusals and the request (FR-005, FR-007, FR-008).
- [ ] T013 [US2] `crates/finder/src/imaging/plan.rs`, `crates/finder/src/imaging/plan/console.rs` and
  `crates/finder/src/imaging/mod.rs`: `PlanSteps` gets `frame_arcmin` in place of `frame_shorter_arcmin`, and
  `frame_up`; laying in `set`, and the view (FR-006, FR-008). Read plan traps 4, 5 and 6.
- [ ] T014 [US2] `crates/finder/src/imaging/plan/store.rs`: the grids in the file, and what each request gave (FR-009).
  Read plan trap 15.
- [ ] T015 [US2] Run the Rust commands of plan.md § Technical Context, then the gates.

---

## Phase 3: User Story 3 - The grid follows the camera until the first photo (Priority: P1)

### Tests first

- [ ] T016 [US3] Create `crates/finder/tests/motion/imaging_plan_laid_anew.rs` (read plan trap 20) with US3-S1, US3-S2,
  US3-S3, US3-S4, US3-S5, US3-S6, US3-S7, US3-S8, US3-S9 and US3-S10, and its `mod` line in
  `crates/finder/tests/motion/main.rs`. Before the code the first run goes to the places of the grid that was set.

### Implementation

- [ ] T017 [US3] `crates/finder/src/imaging/plan.rs`: `Plan` lays again in `begin` and `start_run`, and fixes the grid
  with the first stacked photo (FR-010, FR-011). Read plan traps 5 and 12.
- [ ] T018 [US3] `crates/finder/src/imaging/plan.rs`: the time a grid was laid for, the tick's look at a run of a mosaic
  that is not fixed, and a stop that counts for nothing, also not in `runs` (FR-012, FR-017). Read plan traps 7, 9 and
  13.
- [ ] T019 [US3] `crates/finder/src/imaging/plan/store.rs`: whether a grid is fixed and the time it was laid for come
  back after a restart, and a start from zero knows what the request gave (FR-009, FR-011).
- [ ] T020 [US3] Run the Rust commands of plan.md § Technical Context, then the gates.

---

## Phase 4: User Story 4 - A panel is photographed only while the frame lies along it (Priority: P1)

### Tests first

- [ ] T021 [US4] `crates/finder/src/imaging/plan/script.rs`: `set_turn_measured` and `set_nights`. Create
  `crates/finder/tests/motion/imaging_plan_hours.rs` (read plan trap 20) with US4-S1, US4-S2, US4-S3, US4-S4, US4-S5,
  US4-S6, US4-S7, US4-S8, US4-S9, US4-S10 and US4-S11, and its `mod` line in `crates/finder/tests/motion/main.rs`.
  Before the code no panel waits. US4-S5, US4-S10 and US4-S11 pass before the code too: they guard what stays.

### Implementation

- [ ] T022 [US4] `crates/finder/src/imaging/plan/grid.rs`: `holds`, the grid's lines at a panel's place, and the times
  in which the cells fit (FR-013).
- [ ] T023 [US4] `crates/finder/src/imaging/plan.rs` and `crates/finder/src/imaging/plan/console.rs`:
  `turn_measured_at`, `nights`, when the list was last started, and the times of the panels at the moments of FR-019
  (FR-013, FR-019). Read plan traps 4, 8, 9 and 14.
- [ ] T024 [US4] `crates/finder/src/imaging/plan.rs`: the start that only measures and what it does not count for, the
  tick's look at a run of a fixed mosaic (FR-013, FR-014, FR-017). Read plan traps 7, 10, 11 and 27.
- [ ] T025 [US4] `crates/finder/src/imaging/plan.rs`: the waiting words, the two alerts and the `window` of `MosaicView`
  (FR-018). The comments on `until` in `crates/finder/src/imaging/plan/rule.rs` say what `set` means now.
- [ ] T026 [US4] `crates/finder/src/imaging/plan/store.rs`: when the list was started and what `too_low` has closed come
  back after a restart (FR-013).
- [ ] T027 [US4] Run the Rust commands of plan.md § Technical Context, then the gates.

---

## Phase 5: User Story 5 - A mosaic gets its hours beside other targets (Priority: P1)

### Tests first

- [ ] T028 [US5] Create `crates/finder/tests/motion/imaging_plan_order.rs` (read plan trap 20) with US5-S1, US5-S2,
  US5-S3, US5-S4, US5-S5, US5-S6, US5-S7, US5-S8 and US5-S9, and its `mod` line in `crates/finder/tests/motion/main.rs`.
  Before the code M81 is not broken off, and a failed panel waits for the others. US5-S3, US5-S4, US5-S8 and US5-S9 pass
  before the code too: they guard what stays.

### Implementation

- [ ] T029 [US5] `crates/finder/src/imaging/plan/rule.rs`: `Panel`, `makes_room`, `next_among` and `expected_among`;
  `next` and `expected` call the last two with no panels, and every landed test of the rule stays as it is (FR-015).
  Read plan traps 8 and 26.
- [ ] T030 [US5] `crates/finder/src/imaging/plan.rs`: the list that both are given, a mosaic's panels by number, the end
  of the run under way in `Plan::expected`, and how many of a mosaic's runs in a row have failed, which
  `crates/finder/src/imaging/plan/store.rs` keeps (FR-015). Read plan traps 8 and 24.
- [ ] T031 [US5] `crates/finder/src/imaging/plan.rs`: the tick asks once when a mosaic's hours begin and at the first
  angle measured after a start (FR-015, FR-017). Read plan traps 7, 10 and 26.
- [ ] T032 [US5] Run the Rust commands of plan.md § Technical Context, then the gates.

---

## Phase 6: User Story 6 - The mosaic's time is booked first (Priority: P1)

### Tests first

- [ ] T033 [US6] Create `crates/finder/tests/motion/imaging_plan_booked.rs` (read plan trap 20) with US6-S1, US6-S2,
  US6-S3 and US6-S4, and its `mod` line in `crates/finder/tests/motion/main.rs`. Before the code M31 and M81 take the
  mosaic's time.

### Implementation

- [ ] T034 [US6] `crates/finder/src/imaging/plan/rule.rs`: `kept`, and its part in `next_among`, `makes_room` and
  `expected_among`, with a new mosaic's panels one after another (FR-016). Read plan traps 8, 10 and 26.
- [ ] T035 [US6] `crates/finder/src/imaging/plan.rs`: the longest time a new mosaic is up, the forecast that the laying
  goes by (FR-006), and the tick that ends a run where something kept begins (FR-016, FR-017). Read plan traps 6, 7 and
  10.
- [ ] T036 [US6] Run the Rust commands of plan.md § Technical Context, then the gates.

---

## Phase 7: User Story 7 - Every night takes every panel (Priority: P1)

### Tests first

- [ ] T037 [US7] Create `crates/finder/tests/motion/imaging_plan_nights.rs` (read plan trap 20) with US7-S1, US7-S2,
  US7-S3, US7-S4, US7-S5, US7-S6, US7-S7, US7-S8 and US7-S9, and its `mod` line in `crates/finder/tests/motion/main.rs`.
  Before the code `nights` changes nothing, and a list that is set begins from zero. US7-S9 passes before the code too:
  it guards that a panel is not broken off for its own mosaic.

### Implementation

- [ ] T038 [US7] `crates/finder/src/imaging/plan.rs`: `tonight`, the nights a panel has had, the order they give (also
  in `crates/finder/src/imaging/plan/rule.rs`), and `nights_had`, `left_s` and `left_subs` of `ItemView` (FR-015,
  FR-020, FR-021). Read plan traps 22, 23 and 24.
- [ ] T039 [US7] `crates/finder/src/imaging/plan.rs`: `set` keeps the light of a mosaic on its own grid, a start goes on
  from it, and the two refusals (FR-021, FR-022).
- [ ] T040 [US7] `crates/finder/src/imaging/plan/store.rs`: each panel's nights and its light before this one come back
  after a restart (FR-021).
- [ ] T041 [US7] Run the Rust commands of plan.md § Technical Context, then the gates.

---

## Phase 8: User Story 8 - The console says how a mosaic would lie (Priority: P2)

### Tests first

- [ ] T042 [US8] Create `crates/finder/tests/console/imaging_plan_mosaic_route.rs` with US8-S1, US8-S2, US8-S3, US8-S4
  and US8-S5, and its `mod` line in `crates/finder/tests/console/main.rs`. Before the code the route answers 404.
- [ ] T043 [US8] Create `crates/finder/tests/mcp/imaging_plan_grid_words.rs` with US8-S6, US8-S7 and US8-S8, and its
  `mod` line in `crates/finder/tests/mcp/main.rs`. Owner approval 3 in
  `crates/finder/tests/mcp/imaging_plan_stars_only.rs`.

### Implementation

- [ ] T044 [US8] `crates/finder/src/imaging/plan/grid.rs`, `crates/finder/src/imaging/plan.rs` and
  `crates/finder/src/imaging/routes.rs`: the route, and the longest time within 20° (FR-023).
- [ ] T045 [US8] `crates/finder/src/mcp/tools.rs`: the descriptions of `set_imaging_plan` and `start_imaging_plan` and
  the schema, also what a left out panel leaves (FR-024).
- [ ] T046 [US8] `crates/finder/README.md` § A mosaic, § Carrying on and the table of routes: the grid, `nights`,
  `grid`, the cell, the first photo, the hours and what they do to the order, the start that only measures, the two
  alerts, a list set again (a sentence after "Changing the list starts the count again"), the route, and what a typed
  step still does. `GLOSSARY.md`, `PRODUCT.md`, `docs/console-tour.md` (FR-024). Read plan.md § Shapes that existing
  tests pin.
- [ ] T047 [US8] Run the Rust commands of plan.md § Technical Context, then the gates.

---

## Phase 9: User Story 9 - The page draws the mosaic as the camera will see it (Priority: P2)

### Tests first

- [ ] T048 [US9] Create `crates/finder/web/src/laid.test.ts` with US9-S2 and the counts of US9-S3. Add US9-S9 to
  `crates/finder/web/src/rule.test.ts` as lists of its own beside those of today.
- [ ] T049 [US9] Owner approval 6: the pretend console of `crates/finder/web/src/test/mosaic.test.tsx` answers the
  route. Add US9-S1, US9-S3, US9-S4, US9-S5, US9-S6, US9-S7 and US9-S8 there.
- [ ] T050 [US9] Owner approvals 4 and 5, only on the lines they name, in `crates/finder/web/src/mosaic.test.ts`,
  `crates/finder/web/src/guide.test.ts`, `crates/finder/web/src/several.test.ts`,
  `crates/finder/web/src/viewfinder.test.ts`, `crates/finder/web/src/test/cleanup.test.tsx`,
  `crates/finder/web/src/test/photographs.test.tsx` and `crates/finder/web/src/test/mosaic.test.tsx`, and the line of
  `crates/finder/web/e2e/lists.spec.ts` (US9-S10). Before the code each of them shows the old number, count or caption.

### Implementation

- [ ] T051 [US9] `crates/finder/web/src/api.ts`, `crates/finder/web/src/laid.ts` and `crates/finder/web/src/console.ts`:
  the question, its answers in `Night`, and the size in words (FR-025). Read plan trap 21.
- [ ] T052 [US9] `crates/finder/web/src/mosaic.ts`, `crates/finder/web/src/several.ts` and
  `crates/finder/web/src/finished.ts`: a laid grid beside a typed step, how many panels, what is sent back, one night
  more for a finished one, the order, the time that is kept, the longest time a new mosaic is up
  (`crates/finder/web/src/sky/tonight.ts` gives the first), and the window; `stepOf` goes (FR-026, FR-027, FR-029, by
  FR-013, FR-015 and FR-016). Read plan traps 17 and 18.
- [ ] T053 [US9] `crates/finder/web/src/mosaic.ts`, `crates/finder/web/src/guide.ts`,
  `crates/finder/web/src/parts/runs.ts` and `crates/finder/web/src/stages/Shoot.tsx`: a panel is called by its number in
  the grid; `placeWas` goes (FR-028).
- [ ] T054 [US9] `crates/finder/web/src/parts/Panels.tsx`, `crates/finder/web/src/parts/Chart.tsx`,
  `crates/finder/web/src/stages/Mosaic.tsx` and `crates/finder/web/src/stages/Night.tsx`: upright panels in the cell's
  shape, turned stars, the mark for north, the caption and the page before the first answer (FR-025). Read plan traps 16
  and 19.
- [ ] T055 [US9] `docs/console-tour.md`: what the mosaic's page shows now. `crates/finder/web/src/README.md`: a row for
  `laid.ts` in its table of files.
- [ ] T056 [US9] Run the page's commands of plan.md § Technical Context, then the gates.

---

## Phase 10: User Story 10 - The page shows what time and nights do to the picture (Priority: P3)

### Tests first

- [ ] T057 [US10] Add US10-S1 to `crates/finder/web/src/laid.test.ts`, US10-S5 to `crates/finder/web/src/rule.test.ts`,
  and US10-S2, US10-S3, US10-S4, US10-S6, US10-S7, US10-S8 and US10-S9 to `crates/finder/web/src/test/mosaic.test.tsx`.
  Before the code the page knows no nights. What US10-S1 says of the time for each panel passes before the code too: it
  guards what stays.

### Implementation

- [ ] T058 [US10] `crates/finder/web/src/laid.ts` and `crates/finder/web/src/several.ts`: the question and the size for
  every length (FR-030). Read plan trap 21.
- [ ] T059 [US10] `crates/finder/web/src/stages/Mosaic.tsx` and `crates/finder/web/src/mosaic.ts`: the number of nights,
  the light in words, the same light over two nights and all in one again (FR-031).
- [ ] T060 [US10] `crates/finder/web/src/several.ts`, `crates/finder/web/src/api.ts` and `crates/finder/web/src/got.ts`:
  what is left for the night in the forecast, all nights in what is said of a panel's time, the row of a mosaic, all
  times of a target that is photographed in parts, and when carrying on is offered (FR-032). Read plan traps 22, 25 and
  28.
- [ ] T061 [US10] `crates/finder/web/src/guide.ts`, `crates/finder/web/src/got.ts` and
  `crates/finder/web/src/stages/Night.tsx`: what a list waits for, when a mosaic can go on, a camera that was turned,
  and the chart's pieces of a target in parts (FR-031, FR-032). Read plan trap 28.
- [ ] T062 [US10] `docs/console-tour.md`: the size for every length, and the nights.
- [ ] T063 [US10] Run the page's commands of plan.md § Technical Context, then the gates.

## Dependencies

US1 → US2 → US3 → US4 → US5 → US6 → US7 → US8 → US9 → US10. Each story lands before the next begins.