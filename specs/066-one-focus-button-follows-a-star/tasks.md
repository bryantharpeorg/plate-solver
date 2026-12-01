---
description: "Task list for 066-one-focus-button-follows-a-star: One Focus Button Follows a Star"
---

# Tasks: One Focus Button Follows a Star

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at cff604b0 (068 among them);
- `main` is still as read: met, read at cff604b0 and again at 0c55f312 at the flip (071's US1 to
  US3 merged; one citation moved by a line);
- the owner decisions in spec.md are settled and the approvals given: met, decision 4
  answered on 2026-11-30 and the others, with every approval, by the owner on 2026-12-01
  with their recommendations;
- a cynical review and a probe build from this text, folded: met (the review's round 1 and
  the probe's round 1, with the owner's calls of 2026-11-30 evening);
- 068 is ordered against this spec: met, 068 landed at cff604b0 and is in
  `depends_on_landed`;
- no operator-staged file is needed: met (every frame a test reads is drawn by the test).

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`, except the replaced tests of spec.md's owner
  approval 3, each only as its task says. If any other existing test fails, stop and
  escalate with its exact output. A test file an earlier story of this spec created is an
  existing test that the later story's tasks may add to. Each story's `mod` lines go in
  `crates/finder/tests/console/main.rs` or `crates/finder/tests/mcp/main.rs` in their
  alphabetical place.
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates.
- 033's `read`, `find_region`, `judge`, `Kept` and the record's rules,
  `crates/finder/src/session.rs`, `crates/finder/src/api.rs`,
  `crates/finder/src/imaging/stack/`, `crates/scope-node`, `crates/scope-link`,
  `crates/simulator`, `proto/` and the plate solver's crates are never touched.
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging camera" and
  "finder camera", never "finder" alone, in every message and label.
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run, and do not set `CARGO_TARGET_DIR`.

## Phase 1: User Story 1 - The focus star is measured alone in its window (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/imaging_focus_star.rs` with the drawn
  frame, the Gaussian star and the glow as spec.md § User Scenarios defines them, H(σ)
  written in the test, and one `#[test]` for each of US1-S1 to US1-S6;
  add `mod imaging_focus_star;` to `crates/finder/tests/console/main.rs`. Before T002 the
  binary does not build (no `finder::imaging::focus::star`).

### Implementation

- [ ] T002 [US1] Create `crates/finder/src/imaging/focus/star.rs` with its module doc,
  US1's constants (`WINDOW_PX` and `LARGEST_PX` among them), `Plane`, `Measure`, `Star`,
  `measure_window`, `measure_at` and `window` as plan.md § Interfaces gives them (FR-001 to
  FR-004), and
  add `pub mod star;` after `pub mod run;` in `crates/finder/src/imaging/focus.rs`.
- [ ] T003 [US1] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-001 to FR-004; US1-S1, US1-S2, US1-S3, US1-S4,
  US1-S5, US1-S6).

## Phase 2: User Story 2 - The focus star is picked from a whole frame, and its shown size is the middle of five (Priority: P1)

### Tests first

- [ ] T004 [US2] Add to `crates/finder/tests/console/imaging_focus_star.rs` one `#[test]`
  for each of US2-S1 to US2-S5. Before T005 they do not build (no `candidates`, `pick` or
  `Running`).

### Implementation

- [ ] T005 [US2] Add to `crates/finder/src/imaging/focus/star.rs` US2's constants,
  `Candidate`, `candidates`, `pick` and `Running`, reading 033's `BEST_KEPT`,
  `NEAR_FRACTION` and `RISE_FRACTION` from `super::aid`, as plan.md § Interfaces gives
  them (FR-005 to FR-007).
- [ ] T006 [US2] Run the `lint` and `test` gates, then commit the green story (FR-005 to
  FR-007; US2-S1, US2-S2, US2-S3, US2-S4, US2-S5).

## Phase 3: User Story 3 - Focus starts rough and follows one star in a window (Priority: P1)

### Tests first

- [ ] T007 [US3] Create `crates/finder/tests/console/imaging_focus_star_run.rs` with the
  star rig and one `#[tokio::test(start_paused = true)]` for each of US3-S1 to US3-S3, and
  add `mod imaging_focus_star_run;` to `crates/finder/tests/console/main.rs`. Before T008
  `{"star": true}` answers 400 (`FocusAsk` denies unknown fields).

### Implementation

- [ ] T008 [US3] In `crates/finder/src/imaging/focus/run.rs`, add `FocusAsk::star` and its
  refusal, `ROUGH_BINNING`, the star run's Rough frames, its window and window frames
  (Fine), `StarView`, `AidView::stage` and `star`, and `star_frames` in `readings` (FR-008
  to FR-010); in `crates/finder/src/lib.rs`, `star` on the focus route's line (FR-011).
  Rough's `rough_frame` and close-up are US11's (T032).
- [ ] T009 [US3] Run the `lint` and `test` gates with 033's, 041's and 054's tests
  unchanged and green, then commit the green story (FR-008 to FR-011; US3-S1, US3-S2,
  US3-S3).

## Phase 4: User Story 4 - Back to Rough when the star is lost, and another star when asked (Priority: P1)

### Tests first

- [ ] T010 [US4] Add to `crates/finder/tests/console/imaging_focus_star.rs` a `#[test]` for
  US4-S1, and to `crates/finder/tests/console/imaging_focus_star_run.rs` one
  `#[tokio::test(start_paused = true)]` for each of US4-S2 to US4-S5. Before T011 they do
  not build (no `pick_other`).

### Implementation

- [ ] T011 [US4] Add `pick_other` to `crates/finder/src/imaging/focus/star.rs` (FR-013); in
  `crates/finder/src/imaging/focus/run.rs`, FR-012's window-frame limits and `LOST_FRAMES`
  back to Rough, `PickAsk` (`{}` only, so `at` stays an unknown key: FR-014) and
  `Imaging::focus_pick` (FR-015); in `crates/finder/src/imaging/routes.rs`, the route
  `POST /api/imaging/focus/pick` (FR-015); and in `crates/finder/src/lib.rs`, the route's
  line (FR-016).
- [ ] T012 [US4] Run the `lint` and `test` gates, then commit the green story (FR-012 to
  FR-016; US4-S1, US4-S2, US4-S3, US4-S4, US4-S5).

## Phase 5: User Story 5 - A stop reads the field once (Priority: P1)

### Tests first

- [ ] T013 [US5] Add to `crates/finder/tests/console/imaging_focus_star_run.rs` the sparse
  solver and one `#[tokio::test(start_paused = true)]` for each of US5-S1 to US5-S4.
  Before T014 a stop ends `stopped` with no field read and no record.

### Implementation

- [ ] T014 [US5] In `crates/finder/src/imaging/focus/run.rs`, add the field read, which
  reads a kept `fixed` region without a search and otherwise searches, `Found::Whole`,
  `AidView::field` and `whole`, `WholeView`, `star` left out once the field read begins,
  the field read begun only by a stop while Fine, and `note`'s field rule (FR-017,
  FR-018).
- [ ] T015 [US5] Run the `lint` and `test` gates with 033's and 054's tests unchanged and
  green, then commit the green story (FR-017, FR-018; US5-S1, US5-S2, US5-S3, US5-S4).

## Phase 6: User Story 6 - A check reads where five stars stand, and a run's pause changes no region (Priority: P1)

### Tests first

- [ ] T016 [US6] Add to `crates/finder/tests/console/imaging_focus_star_run.rs` the run rig
  and one `#[tokio::test(start_paused = true)]` for each of US6-S1 to US6-S3. Before T017
  a sparse check ends `unmeasurable` at its first frame, a check with no region ends
  `no_region`, and the run's pause runs 033's aid.

### Implementation

- [ ] T017 [US6] In `crates/finder/src/imaging/focus/run.rs`, add the check's whole sensor
  and `AidView::whole_sensor` (FR-019), and `FocusAsk::for_run`, read from no body, whose
  star run reads no field at any stop (FR-020); in
  `crates/finder/src/imaging/run/console.rs`, open the star window for the run (FR-020).
- [ ] T018 [US6] Run the `lint` and `test` gates with 033's, 041's and 054's tests
  unchanged and green, then commit the green story (FR-019, FR-020; US6-S1, US6-S2,
  US6-S3).

## Phase 7: User Story 7 - MCP, the README and the tour carry the focus star (Priority: P2)

### Tests first

- [ ] T019 [US7] Create `crates/finder/tests/mcp/imaging_focus_star.rs` with a test for
  each of US7-S2 and US7-S3, add `mod imaging_focus_star;` to
  `crates/finder/tests/mcp/main.rs`, and in `crates/finder/tests/mcp/imaging_focus.rs`
  replace, in `the_two_focus_tools_are_listed_as_specified` only, the expected
  description and keys with US7-S1's (owner approval 3). Before T020 US7-S1 and US7-S3
  fail; US7-S2 already passes, since US3's `FocusAsk` carries `star` through MCP: it guards
  MCP's first answer (no `aid.star` while `starting`).

### Implementation

- [ ] T020 [US7] In `crates/finder/src/mcp/tools.rs`, add `star` to `FocusAidArguments`
  and set `set_focus_aid`'s description to US7-S1's (FR-021); in
  `crates/finder/README.md`, write FR-022's words and rows; in `GLOSSARY.md`, add
  **Focus star** and **Field read** after **Focus aid** and name the focus star in it and
  in **Focus record** (FR-023); in `docs/console-tour.md`, the Focus step (FR-024).
- [ ] T021 [US7] Run the `lint` and `test` gates, then commit the green story (FR-021 to
  FR-024; US7-S1, US7-S2, US7-S3).

## Phase 8: User Story 8 - The Focus block's one button follows the star (Priority: P2)

### Tests first

- [ ] T022 [US8] In `crates/finder/web/src/components/FocusBlock.test.tsx`, replace the
  tests owner approval 3 names with US8-S1, US8-S2 and US8-S4, and add US8-S3; in
  `crates/finder/web/src/components/FocusTool.test.tsx`, wait for the button `Focus` where
  US4-S4 waited for `Start focus aid`; and in `crates/finder/web/e2e/tools-focus.spec.ts`,
  wait for `Focus` (exact) where it waited for `Start focus aid` (FR-030).

### Implementation

- [ ] T023 [US8] In `crates/finder/web/src/api.ts`, add FR-030's types and
  `postImagingFocusPick`; in `crates/finder/web/src/components/FocusBlock.tsx`, the one
  button, the star's size and history, `Pick another star` and the endings (FR-025 to
  FR-027, FR-029), and no window picture and no state lines, which are US9's (T026); then
  rebuild `crates/finder/web/dist` with `npm run build`.
- [ ] T024 [US8] Run the `lint` and `test` gates, the page's commands among them, then
  commit the green story with `dist` (FR-025 to FR-027, FR-029, FR-030; US8-S1, US8-S2,
  US8-S3, US8-S4).

## Phase 9: User Story 9 - The Focus block shows Rough and the star's states, in a browser and in the design words (Priority: P2)

### Tests first

- [ ] T025 [US9] Add to `crates/finder/web/src/components/FocusBlock.test.tsx` US9-S1 and
  US9-S2; create `crates/finder/web/e2e/imaging-focus-star.spec.ts` with US9-S3 and
  US9-S4, and add `"**/imaging-focus-star.spec.ts"` to
  `crates/finder/web/playwright.config.ts`'s default `testIgnore` and simulate
  `testMatch` (FR-031). Before T026 US9-S1, US9-S2 and US9-S4 fail, and US9-S3 finds no
  window picture.

### Implementation

- [ ] T026 [US9] In `crates/finder/web/src/components/FocusBlock.tsx`, Rough's view read
  from `stage` and `rough_frame`, the star's state lines and its window picture from
  `star.frame_id` (FR-028); in `DESIGN.md` and `.impeccable/design.json`, describe the
  Focus block's one button, Rough and the star view (FR-032); then rebuild
  `crates/finder/web/dist`.
- [ ] T027 [US9] Run the `lint` and `test` gates, the page's commands among them, then
  commit the green story with `dist` (FR-028, FR-031, FR-032; US9-S1, US9-S2, US9-S3,
  US9-S4).

## Phase 10: User Story 10 - Preview frames show on every page, and Take frame says its cost (Priority: P3)

### Tests first

- [ ] T028 [US10] Add to `crates/finder/web/src/components/PreviewBlock.test.tsx` US10-S1
  to US10-S3, to `crates/finder/web/src/components/ImagingPage.test.tsx` US10-S4, and to
  `crates/finder/web/e2e/imaging-preview.spec.ts` US10-S5 as a test of its own. Before
  T029 they fail, and `npm run typecheck` fails on `view`, not yet a prop.

### Implementation

- [ ] T029 [US10] In `crates/finder/web/src/components/PreviewBlock.tsx`, take the
  optional `view`, show other pages' preview frames until they go stale, and stop them with
  a second button (FR-033, FR-035); in
  `crates/finder/web/src/components/ImagingPage.tsx`, pass the view at the block's one
  line and add the cost line beside `Take imaging frame` (FR-034); then rebuild
  `crates/finder/web/dist`.
- [ ] T030 [US10] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-033 to FR-036; US10-S1, US10-S2, US10-S3, US10-S4, US10-S5).

## Phase 11: User Story 11 - Rough keeps its last frame and that frame's close-up for the page (Priority: P2)

US11 merges after US3 and before US4 (§ Execution Order); it is numbered last so that no
other story's number changes.

### Tests first

- [ ] T031 [US11] Add to `crates/finder/tests/console/imaging_focus_star_run.rs` one
  `#[tokio::test(start_paused = true)]` for US11-S1, with a helper that reads a picture's
  status and `content-type`. Before T032 the aid has no `rough_frame`.

### Implementation

- [ ] T032 [US11] In `crates/finder/src/imaging/focus/run.rs`, add `AidView::rough_frame`,
  shown while Rough and forgotten in Fine, and the close-up of each Rough frame whose pick
  finds no star: 058's `preview::crop` and `preview::jpeg` made in the same blocking step
  as the frame's `Plane`, kept among the last `preview::PREVIEWS_KEPT` crops under the
  frame's id (FR-037).
- [ ] T033 [US11] Run the `lint` and `test` gates, then commit the green story (FR-037;
  US11-S1).

## Execution Order

```text
US1 -> US2 -> US3 -> US11 -> US4 -> US5 -> US6 -> US7 -> US8 -> US9 -> US10
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **US2** starts once US1 has merged: it adds to US1's module and test file.
- **US3** starts once US2 has merged: the run calls `pick`, `measure_window` and `Running`.
- **US11** starts once US3 has merged: it keeps US3's Rough frames for the page.
- **US4** starts once US11 has merged: it takes US3's star run back to Rough, and US4-S4
  awaits US11's `rough_frame`.
- **US5** starts once US4 has merged: the field read ends US3's and US4's star run.
- **US6** starts once US5 has merged: the check's whole sensor reads as the field read's
  `Found::Whole` does, and the pause's star window must not read the field.
- **US7** starts once US6 has merged: its words and MCP test describe the field read.
- **US8** starts once US7 has merged: the page reads US3's to US6's view and routes.
- **US9** starts once US8 has merged: it adds to US8's block, and its browser test drives it.
- **US10** starts once US9 has merged: it, US8 and US9 each rebuild `dist`.
- **`[P]`** marks nothing here: each story's implementation follows its tests.
