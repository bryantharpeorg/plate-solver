---
description: "Task list for 090-collimation-check-before-focus: A Collimation Check Before Focus"
---

# Tasks: A Collimation Check Before Focus

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met at 0a57d1cd;
- the owner decisions D1 to D8 in spec.md are answered, with the Sol-only list and the
  DeepSeek-beside-Sol exception: met (2026-12-17);
- the donut test before the flip passes (plan.md § Outside the factory, item 5): open;
- the `deepseek-implementer` persona resolves for this repository's epics: open;
- cynical review round 1, folded: met (2026-12-17);
- no operator-staged file is needed: met (every frame a test reads is drawn by the test or the
  simulator).

**Rules for every story:**
- Edit no existing test. If any existing test fails, stop and escalate with its exact output.
  Never edit a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`,
  `ergane.yaml` or `.specify/`.
- Write only the files your story's tasks name; they are its `writes` in plan.md § Refinement
  Record. No crate is added; `Cargo.toml`, `Cargo.lock` and `proto/` are never edited; no landed
  MCP tool's arguments or description change; nothing under `crates/finder/web/dist` is committed
  (#525); no file is added to `crates/finder/tests/support/`.
- Copy the words of spec.md's scenarios, FRs and plan.md § MCP exactly. Say "finder camera",
  "imaging camera", "scope node", "main mirror" and "coma-free point", never "finder" or "the
  Pi" alone, nor "axis point"; no word, page line or tool answer asks for a secondary mirror
  adjustment.
- Every new public item has its doc comment (`cargo doc -D warnings`).
- No test downloads anything, reads a file outside the repository or writes outside its scratch
  folder. No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - The simulator draws a reflector's defocused stars and turns its knobs (Priority: P1)

- [ ] T001 [US1] Create `crates/simulator/tests/reflector.rs` with one test for each of US1-S1,
  US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7 and US1-S8 (the panics as `#[should_panic]`
  tests). Before T002 they fail: `simulator::reflector` does not exist.
- [ ] T002 [US1] Create `crates/simulator/src/reflector.rs`: `Reflector`, `PUPIL_GRID`,
  `FRESNEL_K`, `FRESNEL_LAMBDA_MM`, `Spread`, `spread`, `coma_px`, `fresnel_sigma_px` (plan.md §
  The simulator's reflector; FR-001, FR-002); export the module in `crates/simulator/src/lib.rs`.
- [ ] T003 [US1] In `crates/simulator/src/optics.rs` keep the reflector beside the imaging bench
  and add `reflector`, `set_reflector` (FR-001's asserts) and `turn_knob` (FR-004).
- [ ] T004 [US1] In `crates/simulator/src/imaging.rs` read the reflector into the `Shot` at the
  exposure's start; with one, move each chief ray by twice the coma-free point (FR-003), trace
  each star's spread once (its sigma √(PSF_SIGMA_PX² + σ_F²)) and lay it at each smear step's
  place with that step's share, through the mosaic's colour; without one, leave the Gaussian
  path exactly as it is (FR-005).

## Phase 2: User Story 2 - One defocused star measured two ways (Priority: P1)

- [ ] T005 [US2] Create `crates/finder/tests/console/collimation_donut.rs` with the pupil
  generator (spec.md § User Scenarios; its own 256 × 256 trace, never `simulator::reflector`,
  with the off-centre shadow, the brightening, the chord and the second ring) and one test for
  each of US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US2-S6, US2-S7, US2-S8, US2-S9 and US2-S10;
  add `mod collimation_donut;` after `mod calibration_library;` in
  `crates/finder/tests/console/main.rs`. Before T006 they fail.
- [ ] T006 [US2] In `crates/finder/src/imaging/focus/star.rs` add `Plane::at` and
  `Plane::saturated_at` and make `level` `pub(crate)` (FR-009); nothing else in the file changes.
- [ ] T007 [US2] Create `crates/finder/src/imaging/collimation.rs` with `Donut`, `Unmeasured`, the
  constants and `measure_donut` (FR-006 to FR-008, plan.md § One ring and traps 3 and 4); add
  `pub mod collimation;` after `pub mod calibration;` in `crates/finder/src/imaging/mod.rs`.

## Phase 3: User Story 3 - The coma-free point read from a frame, and its verdict (Priority: P1)

- [ ] T008 [US3] Create `crates/finder/tests/console/collimation_reading.rs` with the six-star
  field (stars placed through the frame truth's tangent plane, 100 ms frames) and one test for
  each of US3-S1, US3-S2, US3-S3, US3-S4, US3-S5, US3-S6, US3-S7, US3-S8, US3-S9, US3-S10,
  US3-S11 and US3-S12 (US3-S11 and US3-S12 build their `Donut` values in the test); add `mod
  collimation_reading;` after `mod collimation_donut;`. Before T009 they fail.
- [ ] T009 [US3] Create `crates/finder/src/imaging/collimation/reading.rs` (`Optics`, `Reading`,
  `NoReading`, `read_frame`, `read_rings`, `judge`, `words`, the constants; FR-010 to FR-013,
  plan.md § The reading and the verdict) and add `pub mod reading;` to
  `crates/finder/src/imaging/collimation.rs`.

## Phase 4: User Story 4 - One press checks collimation (Priority: P1)

- [ ] T010 [US4] Create `crates/finder/tests/console/imaging_collimation.rs` with the collimation
  rig as a `pub` function (synced, Track on; its variants of US4-S6 and US4-S9) and one test for
  each of US4-S1, US4-S2, US4-S3, US4-S4, US4-S5, US4-S6, US4-S7, US4-S8, US4-S9, US4-S10 and
  US4-S11; add `mod imaging_collimation;` after `mod imaging_checks;`. Before T011 they fail.
- [ ] T011 [US4] Create `crates/finder/src/imaging/collimation/check.rs` (the holder, the start's
  refusals with Track and the imaging run, the run, the frames kept, the view,
  `collimation_start`, `collimation_stop`, `collimation_running`, `collimation_ended`; FR-014 to
  FR-019) and add `pub mod check;` to `crates/finder/src/imaging/collimation.rs`; in
  `crates/finder/src/imaging/mod.rs` hold its state in `Held`, add `collimation` to
  `ImagingView` (`None` in `off()`) and abort its task with the others.
- [ ] T012 [US4] In `crates/finder/src/imaging/routes.rs` add `POST` and `DELETE
  /api/imaging/collimation`, read as the focus routes are, the imaging run's refusal read from
  the runner as `stop_holder` reads it; in `crates/finder/src/api.rs` add
  `with_reflector(aperture_mm, knobs)` beside `with_focal_length_mm`.
- [ ] T013 [US4] In `crates/finder/src/imaging/calibration/service.rs` leave `collimation` out of
  the match beside `dark`, `flat` and focus (FR-016); nothing else in the file changes.

## Phase 5: User Story 5 - Adjust: a live loop that learns the knobs (Priority: P1)

- [ ] T014 [US5] Create `crates/finder/tests/console/imaging_collimation_aid.rs` on the
  collimation rig (`crate::imaging_collimation`) with one test for each of US5-S1, US5-S2,
  US5-S3, US5-S4, US5-S5, US5-S6, US5-S7, US5-S8, US5-S9 and US5-S10; add `mod
  imaging_collimation_aid;` after `mod imaging_collimation;`. Before T015 they fail.
- [ ] T015 [US5] Create `crates/finder/src/imaging/collimation/aid.rs` (`Loop`, `moved`, the
  constants; FR-021 to FR-024, FR-026) and add `pub mod aid;` to
  `crates/finder/src/imaging/collimation.rs`; in `check.rs` run the aid when `aid` is true and
  compare every settled point with the last (FR-039); keep the lines, `changed_at` and the last
  settled point in `Imaging` (`crates/finder/src/imaging/mod.rs`), with `forget_knob_lines`.
- [ ] T016 [US5] In `crates/finder/src/imaging/routes.rs` add `POST
  /api/imaging/collimation/knob` (FR-023).

## Phase 6: User Story 6 - MCP tools and the simulator's knobs on the console (Priority: P2)

- [ ] T017 [US6] Create `crates/finder/tests/mcp/imaging_collimation.rs` (US6-S1, US6-S2,
  US6-S3, US6-S4, US6-S5, US6-S6 and US6-S8) with `mod imaging_collimation;` after `mod
  imaging_align;` in `crates/finder/tests/mcp/main.rs`, and
  `crates/finder/tests/cli/collimation_flags.rs` (US6-S7) with `mod collimation_flags;` after
  `mod backlash;` in `crates/finder/tests/cli/main.rs`. Before T018 they fail.
- [ ] T018 [US6] In `crates/finder/src/mcp/tools.rs` add `get_collimation`,
  `set_collimation_check` and `name_collimation_knob` with plan.md § MCP's descriptions and the
  watch link (FR-029, FR-030).
- [ ] T019 [US6] In `crates/finder/src/main.rs` add `--aperture-mm` and `--mirror-knobs` (FR-031)
  and pass them to `with_reflector`, and with `--simulate` to the simulator's reflector; in
  `crates/finder/src/api.rs` add `GET` and `POST /api/sim/collimation` with the simulate routes
  (FR-032).
- [ ] T020 [US6] In `crates/finder/README.md` add the three tools' paragraph after line 192 and the
  simulator route's row after line 827 (US6-S8).

## Phase 7: User Story 7 - The page shows the check before Focus (Priority: P1)

- [ ] T021 [US7] Create `crates/finder/web/src/components/CollimationBlock.test.tsx` (US7-S1,
  US7-S2, US7-S3, US7-S4, US7-S5 and US7-S6, fixtures in the file) and
  `crates/finder/web/e2e/collimation.spec.ts` (US7-S7, with `aim` from `e2e/observe.ts` and
  Track on); in `crates/finder/web/playwright.config.ts` add a `collimation` project for that
  spec on its own console (port 8101, `--simulate --sim-start 2026-01-16T02:00:00Z --aperture-mm
  406 --mirror-knobs 12,4,8`) after its own kind setup, leaving the other projects and servers
  as they are. Before T022 they fail.
- [ ] T022 [US7] Create `crates/finder/web/src/components/CollimationBlock.tsx` (FR-034, FR-035);
  add the types and calls to `crates/finder/web/src/api.ts`; render the block in
  `StartPage.tsx`'s imaging focus step before `FocusTool` and as the `Collimation` row before
  `Focus` in `ImagingPage.tsx`, with `collimationState` in `ImageRows.tsx` (FR-033).

## Phase 8: User Story 8 - The live stack watches collimation in focus (Priority: P3)

- [ ] T023 [US8] Create `crates/finder/tests/console/stack_coma.rs` (US8-S1, US8-S2, US8-S3 and
  US8-S4); add `mod stack_coma;` after `mod stack_colour;`. Before T024 they fail.
- [ ] T024 [US8] Create `crates/finder/src/imaging/stack/coma.rs` (`axis_from`, `NoAxis`; FR-036)
  with `pub mod coma;` in `crates/finder/src/imaging/stack.rs`; in
  `crates/finder/src/imaging/stack/service.rs` note the coma-free point on every 10th stacked sub
  off the executor and add `axis` to `StackView`, changing no sub's fate (FR-037).
- [ ] T025 [US8] In `crates/finder/README.md` add one bullet after line 2041 with US8-S4's texts.

## Phase 9: User Story 9 - The setup checklist meets collimation (Priority: P1)

- [ ] T026 [US9] Create `crates/finder/tests/console/collimation_setup.rs` on the collimation rig
  (`crate::imaging_collimation`) with one test for each of US9-S1, US9-S2, US9-S3, US9-S4,
  US9-S5, US9-S6 and US9-S7; add `mod collimation_setup;` after `mod setup_optics;`. Before T027
  they fail.
- [ ] T027 [US9] In `crates/finder/src/setup.rs`'s `stop_holder` add `the collimation check` to
  the holders and its stop arm (FR-020); insert the two redo marks from `changed_at` (FR-027)
  where the focus aid's verdict is read, and call `forget_knob_lines` in the optics reset
  (FR-028).
- [ ] T028 [US9] In `crates/finder/README.md` add `## Collimation` after line 1615 (before `##
  Finder alignment`) with the texts of US9-S7 and the three route rows after line 477, leaving
  the `PUT /api/setup/kind` sentence as it is; in `GLOSSARY.md` add **Collimation** (the main
  mirror's; avoid: collimation error, which is the pointing model's), **Collimation check**
  (avoid: star test), **Coma-free point** (avoid: axis point, aim point, optical centre, sweet
  spot), **Collimation aid** and **Knob line**, change Fixed terms' "collimation" to "collimation
  error", add `the collimation check` to the Lease's holders, and add a sentence after the
  Purpose label's list: "The collimation check adds `collimation`." (FR-040).

## Phase 10: User Story 10 - The aid plans the turns and checks each step (Priority: P2)

- [ ] T029 [US10] Create `crates/finder/tests/console/collimation_plan.rs` on the collimation rig
  (`crate::imaging_collimation`) with one test for each of US10-S1, US10-S2, US10-S3, US10-S4 and
  US10-S5; add `mod collimation_plan;` after `mod collimation_reading;`. Before T030 they fail.
- [ ] T030 [US10] Create `crates/finder/src/imaging/collimation/plan.rs` (`plan`,
  `step_followed`, `words`, the constants; FR-025, FR-038) with `pub mod plan;` in
  `crates/finder/src/imaging/collimation.rs`; in `aid.rs` plan at each settled point from the one
  after a learning, keep the shown step, and check it at the next change.

## Dependencies

US1 and US2 start at once; US3 after both; US8 after US1; US4 after US3; US5 and US6 after US4;
US7 after US5 and US6; US9 and US10 after US5 (spec.md § Work Graph).
