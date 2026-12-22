---
description: "Task list for 095-an-imaging-plan-takes-a-mosaic: An Imaging Plan Takes a Mosaic"
---

# Tasks: An Imaging Plan Takes a Mosaic

**Prerequisites**: plan.md § Prerequisites before this spec is flipped to `ready`.

**Rules for every story:**
- Edit no existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`,
  `ergane.yaml` or `.specify/`; a `mod` line in a test crate's `main.rs` is the only change to a
  landed test file. If any landed test fails, stop and escalate with its exact output.
- Write only the files the tasks name; they are the story's `writes` in plan.md § Refinement
  Record. No crate or npm package is added; `Cargo.toml`, `Cargo.lock`, `package.json` and `proto/`
  are never edited; nothing under `crates/finder/web/dist` is committed.
- Copy the words of spec.md's scenarios exactly. Say "mosaic" and "panel", never "tile", "pane" or
  "grid cell".
- Every new public item has a doc comment (`cargo doc -D warnings`; the plan module denies missing
  docs).
- Time comes from the console's clock; tests run in paused time.
- No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - The imaging plan takes a mosaic and images its panels (Priority: P1)

- [ ] T001 [US1] Create `crates/finder/tests/console/imaging_plan_mosaic.rs` with one test for each of
  US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7 and US1-S8, and add its `mod` line to
  `crates/finder/tests/console/main.rs`. Write every name, count and share as a literal from spec.md.
- [ ] T002 [US1] Create `crates/finder/src/imaging/plan/mosaic.rs` with the request's reader, the
  step rule and the panels (FR-001, FR-002, FR-003; plan.md § Interfaces).
- [ ] T003 [US1] In `crates/finder/src/imaging/plan.rs` let an item carry its panel, add
  `Plan::validate` and `PlanSteps::frame_shorter_arcmin`, and give `panel` and `mosaics` in the view
  (`ItemView` and `PlanView`, FR-004); keep them in `crates/finder/src/imaging/plan/store.rs`; answer the frame's shorter side in
  `crates/finder/src/imaging/plan/console.rs`, from what `crates/finder/src/imaging/mod.rs` and
  `crates/finder/src/imaging/relation.rs` measure or keep; and call `Plan::validate` from
  `crates/finder/src/imaging/routes.rs` and `crates/finder/src/mcp/tools.rs`.

## Phase 2: User Story 2 - An ended plan carries on another night (Priority: P1)

- [ ] T004 [US2] Create `crates/finder/tests/console/imaging_plan_carry_on.rs` with one test for each of
  US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US2-S6 and US2-S7, and add its `mod` line to
  `crates/finder/tests/console/main.rs`.
- [ ] T005 [US2] Add `Plan::carry_on` and its refusal, and each item's `saved_runs` and `cut_runs` in
  `crates/finder/src/imaging/plan.rs`, keep both in
  `crates/finder/src/imaging/plan/store.rs`, and read `carry_on` in
  `crates/finder/src/imaging/routes.rs` (FR-005, FR-006; plan.md § Plan traps 5 and 6).

## Phase 3: User Story 3 - MCP and the documents say how to run a mosaic (Priority: P2)

- [ ] T006 [US3] Create `crates/finder/tests/mcp/imaging_plan_mosaic.rs` with one test for each of
  US3-S1, US3-S2, US3-S3, US3-S4 and US3-S5, and add its `mod` line to
  `crates/finder/tests/mcp/main.rs`.
- [ ] T007 [US3] In `crates/finder/src/mcp/tools.rs` describe `mosaic` in the plan item's schema and
  words, and take `carry_on` in `start_imaging_plan`, asking the plan's carry-on refusal before the setup
  warning (FR-005, FR-007).
- [ ] T008 [US3] Write the mosaic and carrying on into `## An imaging plan` of
  `crates/finder/README.md`, `GLOSSARY.md`, `PRODUCT.md` and `docs/console-tour.md` (FR-007).

## Phase 4: User Story 4 - The page registers a mosaic (Priority: P1)

- [ ] T009 [US4] Create `crates/finder/web/src/test/mosaicViews.ts`,
  `crates/finder/web/src/components/MosaicAdd.test.tsx` for US4-S1, US4-S2, US4-S3, US4-S4, US4-S5 and
  US4-S7,
  and `crates/finder/web/e2e/image-mosaic.spec.ts` for US4-S6 (plan.md § Plan traps 7).
- [ ] T010 [US4] Add the types to `PlanItem` and `PlanView` in `crates/finder/web/src/api.ts` and the grouping and words to
  `crates/finder/web/src/planWords.tsx`; create `crates/finder/web/src/components/PanelMap.tsx`; add
  the choice, the map and the mosaic's row to
  `crates/finder/web/src/components/ImagingPlanBlock.tsx`; send a mosaic back whole from *Plan this
  list again* in `crates/finder/web/src/components/PlanNight.tsx` (FR-008); add them to the plan's section of
  `DESIGN.md`.

## Phase 5: User Story 5 - The page shows a mosaic's progress and carries it on (Priority: P1)

- [ ] T011 [US5] Create `crates/finder/web/src/components/MosaicProgress.test.tsx` for US5-S1, US5-S2,
  US5-S3, US5-S4, US5-S5, US5-S6 and US5-S8 and `crates/finder/web/e2e/image-mosaic-run.spec.ts` for US5-S7,
  adding its views to `crates/finder/web/src/test/mosaicViews.ts`.
- [ ] T012 [US5] Draw a mosaic's progress in `crates/finder/web/src/components/PlanProgress.tsx` with
  `crates/finder/web/src/components/PanelMap.tsx` and words from
  `crates/finder/web/src/planWords.tsx` (FR-009); sum its runs and add *Carry on* in
  `crates/finder/web/src/components/PlanNight.tsx`, with the start's body and
  `PlanItem.cut_runs?` in `crates/finder/web/src/api.ts` (FR-010); add both to `DESIGN.md`.

## Dependencies

US1 first. US2 and US4 start after it has merged, side by side. US3 starts after US2; US5 after US2
and US4. In each story the tests come first.
