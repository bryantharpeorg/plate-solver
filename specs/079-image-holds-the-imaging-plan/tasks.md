---
description: "Task list for 079-image-holds-the-imaging-plan: Image Holds the Imaging Plan"
---

# Tasks: Image Holds the Imaging Plan

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met (077 landed on 2026-12-18 with its
  079 amendment; this trio was re-anchored on `main` at 807a6c19 on 2026-12-19);
- the owner decisions and owner approval 1 in spec.md are answered: met (2026-12-14; D13 (b) on
  2026-12-19); the builder is not a flip gate: the seat sets the persona lines before dispatch;
- cynical review round 1, folded: met (2026-12-14); the narrow round on the rest choice across
  this spec and 077's amendment, folded: met (2026-12-14); the narrow round at the re-anchor
  (review round 2), folded: met (2026-12-19);
- no operator-staged file is needed: met (every fixture, rig and helper is written by a story).

**Rules for every story:**
- Edit no existing test but the two owner approval 1 names (US1). Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml`, `.specify/`,
  `playwright.config.ts`, `package.json` or `package-lock.json`. If any other existing test fails,
  stop and escalate with its exact output.
- Write only the files your story's tasks name; they are its `writes` in plan.md § Refinement
  Record. A story that needs another file escalates. Nothing under `crates/finder/src` and nothing
  in `crates/finder/web/dist` is written.
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging plan", "imaging run",
  "imaging camera", "Track" and "rest"; never "park", "night plan", "schedule", "sequence", "job"
  or "queue" (plan.md § Plan traps 10).
- The page runs no rule: it shows what the plan's view holds (plan.md § Plan traps 4).
- Use the page's existing ink, paper and red-only night tokens and its 44px ruled controls; add
  no colour, font or token, and no native radio input (plan.md § Plan traps 14).
- Assert times by their `dateTime` (plan.md § Plan traps 7). No test downloads anything or reads a
  file outside `crates/finder/web` but `DESIGN.md` and `.impeccable/design.json`. No committed
  text names a host, network, place, observer or machine timing.
- Run `npm run format` before handing off; `npm run typecheck` forbids unused locals and
  parameters, and components declare no return type.

## Phase 1: User Story 1 - Image holds the imaging plan's list (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/web/src/test/planViews.ts` with US1's fixtures of spec.md
  § User Scenarios (the items M45, M42 and NGC, PLAN_READY, PLAN_ONE, PLAN_RUNNING and
  V_PLAN_STACKING), typed, built by spread, importing at run time only `./imageViews`.
- [ ] T002 [US1] Create `crates/finder/web/src/test/imagePlan.ts` exporting `imagePlan`, the plan
  rig of spec.md over the shared frame rig's `stub()` (`plan` as `unknown`, `plans`,
  `planStatus`, `view`, `setup`, `answers`, `held` with `release()`; plan.md § The rig and
  fixtures).
- [ ] T003 [US1] Create `crates/finder/web/src/components/ImagingPlanBlock.test.tsx` with one
  test for each of US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8 and US1-S9,
  `crates/finder/web/src/planWords.test.ts` for US1-S10, and
  `crates/finder/web/src/components/RestChoice.test.tsx` for US1-S12. Before T006 to T010 they
  fail: the modules do not exist.
- [ ] T004 [US1] Create `crates/finder/web/e2e/plan.ts` (plan.md § The rig and fixtures:
  `answerPlan` and the re-exports) and `crates/finder/web/e2e/image-plan-list.spec.ts` with
  US1-S11, its locators scoped to the region `Imaging plan` or `exact: true`.
- [ ] T005 [US1] Owner approval 1: in
  `crates/finder/web/src/components/CalibrationBlock.test.tsx:435` and
  `crates/finder/web/src/components/CalibrationBlock.test.tsx:440-444`, and in
  `crates/finder/web/src/components/StackBlock.test.tsx:410` and
  `crates/finder/web/src/components/StackBlock.test.tsx:415-419`, read each URL list as
  `fetch.mock.calls.map(([url]) => String(url)).filter((url) => url !== "/api/imaging/plan")`;
  change nothing else there, the expected lists included.

### Implementation

- [ ] T006 [US1] In `crates/finder/web/src/api.ts`, add the plan's types (`PlanView`, `PlanItem`,
  `PlanRequestItem` and the rest, `rest_at_end` included), `planActive` and the five calls of
  plan.md § The types and calls after the run's calls (`getImagingPlan`, `putImagingPlan`,
  `putImagingPlanRestAtEnd`, `postImagingPlanStart` and `postImagingPlanStop`), and widen `by` to
  `"page" | "mcp" | "plan"` at
  `crates/finder/web/src/api.ts:579` and `crates/finder/web/src/api.ts:1100` (FR-001, FR-002).
- [ ] T007 [US1] Create `crates/finder/web/src/useImagingPlan.ts` (plan.md § The reader; FR-001)
  and `crates/finder/web/src/planWords.tsx` with `span`, `shareWords`, `keepsWords`, `requestItem`
  and `At` (plan.md § The words; FR-004).
- [ ] T008 [US1] Create `crates/finder/web/src/components/PlanNight.tsx` (exporting `PlanNight`)
  and `crates/finder/web/src/components/PlanProgress.tsx` (exporting `PlanProgress`), each a
  component that draws nothing, with a first-line comment naming the story that fills it (plan.md
  § Plan traps 3); and `crates/finder/web/src/components/RestChoice.tsx` (exporting `RestChoice`,
  plan.md § The rest choice; FR-022), which US2 and US3 place.
- [ ] T009 [US1] In `crates/finder/web/src/components/ImagingRunBlock.tsx`, add `export` to
  `NumberField` (for US4) and change nothing else. Create
  `crates/finder/web/src/components/ImagingPlanBlock.tsx`: the `ImageRow` in its own list, the
  region, the table `Targets` and a Remove on every row (the last sends `{"items":[]}` and shows
  `null`), the refusal and `pending`, and `PlanProgress` and `PlanNight` placed as plan.md § The
  block says; no Add form, which is US4's (FR-003, FR-004, FR-007, FR-008).
- [ ] T010 [US1] In `crates/finder/web/src/components/ImagingPage.tsx`, call `useImagingPlan()`
  and place the block after the retained run's picture (plan.md § Image, US1's part; FR-003).
  Change nothing else there.

**Checkpoint**: `npm run typecheck`, `npm run format:check`, `npm test` and `CI=1 npm run e2e`
pass in `crates/finder/web`, every 070 test unchanged and the two of owner approval 1 changed only
as it says.

---

## Phase 2: User Story 2 - Image shows the night ahead and starts the plan (Priority: P1)

### Tests first

- [ ] T011 [US2] Create `crates/finder/web/src/test/planNightViews.ts` with US2's fixtures of
  spec.md § User Scenarios (PLAN_FULL, PLAN_NO_FREE, PLAN_NO_NEED, PLAN_OVER, PLAN_ENDED,
  SETUP_UNSET and SETUP_OPEN), built by spread from US1's fixtures.
- [ ] T012 [US2] Create `crates/finder/web/src/components/PlanNight.test.tsx` with one test for
  each of US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US2-S6, US2-S7, US2-S8, US2-S9, US2-S11 and
  US2-S12,
  using US1's rig `imagePlan` and its fixtures (import them from `../test/imagePlan` and
  `../test/planViews`; write neither) and `readWebFile` for US2-S11, as `imageWords.test.ts` reads
  the design files; and `crates/finder/web/e2e/image-plan-night.spec.ts` with US2-S10, importing
  US1's browser helper `./plan` (do not write it).

### Implementation

- [ ] T013 [US2] Replace the body of `crates/finder/web/src/components/PlanNight.tsx` with the
  night ahead, the dawn line, the short lines, the disk line, the night's refusal, US1's
  `RestChoice` placed before Start imaging plan, Start imaging plan with the
  group `Not done on Start`,
  and Plan this list again for an ended plan (plan.md § The night ahead, trap 16; FR-010 to
  FR-014). Write no other component of the block.
- [ ] T014 [US2] In `crates/finder/web/src/components/StartPage.tsx`, export `stepNames`
  (`crates/finder/web/src/components/StartPage.tsx:41`) and change nothing else; import it in
  `PlanNight.tsx` (plan.md § Plan traps 11).
- [ ] T015 [US2] In `DESIGN.md`, add `### Imaging plan — built` right after the section `###
  Imaging run — built` with US2-S11's texts, describing the whole block (its places, the table
  Targets and Add with the Share buttons, The night ahead and its lines, the rest choice, Start
  imaging plan and Not done on Start, Plan this list again, the state line, the table Progress and
  Alerts, Stop imaging plan and its question `Still rest the telescope?` asked only with the rest
  choice on, what Image hides while a plan runs, Started by the imaging plan, red at night); in §
  Imaging page — built, name the block in the page's order (`Imaging run, Imaging plan, Imaging
  frame`) and add one sentence on the layout while a plan is active (the plan's block right after
  the stack's picture, `before the Imaging run block`), keeping every
  phrase `crates/finder/web/src/imageWords.test.ts` pins; and in `.impeccable/design.json`, add one
  component `Imaging plan` after `Imaging run`, in the shape of its neighbours (FR-009). Edit no
  other section or entry.

**Checkpoint**: `npm run typecheck`, `npm run format:check`, `npm test` and `CI=1 npm run e2e`
pass, US1's tests unchanged.

---

## Phase 3: User Story 3 - Image follows the running plan and stops it (Priority: P1)

### Tests first

- [ ] T016 [US3] Create `crates/finder/web/src/test/planRunViews.ts` with US3's fixtures of
  spec.md § User Scenarios (PLAN_SOUTH, PLAN_RESTARTED, PLAN_WAITING, PLAN_NO_CURRENT,
  PLAN_PAUSED, PLAN_RESTING, PLAN_DONE, PLAN_CAP, PLAN_INTERRUPTED, V_PLAN_ENDED, V_PLAN_PAUSED and
  V_UNFINISHED), built by spread from US1's fixtures and 070's views.
- [ ] T017 [US3] Create `crates/finder/web/src/components/PlanProgress.test.tsx` with one test
  for each of US3-S1, US3-S2, US3-S3, US3-S4, US3-S5, US3-S6, US3-S7, US3-S8, US3-S9, US3-S10,
  US3-S11, US3-S12 and US3-S14, using US1's rig `imagePlan` and its fixtures (import them from
  `../test/imagePlan` and `../test/planViews`; write neither), and
  `crates/finder/web/e2e/image-plan-run.spec.ts` with US3-S13, importing US1's browser helper
  `./plan`, which re-exports 070's `answerImaging` (do not write it).

### Implementation

- [ ] T018 [US3] Replace the body of `crates/finder/web/src/components/PlanProgress.tsx` with the
  state line, the table `Progress`, `Alerts` (leaving out what the state line says), US1's
  `RestChoice` placed before Stop imaging plan, and Stop imaging plan with its group `Stop the
  imaging plan` only while `rest_at_end` is true, the choice and the stop disabled while either's
  request is out (`disabled` and `onPending`) (plan.md § Following the plan, trap 16; FR-015 to FR-018,
  FR-021). Write no other component of the block.
- [ ] T019 [US3] In `crates/finder/web/src/components/ImagingPage.tsx`, apply plan.md § Image,
  US3's part: `planOn` and `asRun` (leave the existing `busy` as it is), the third picture place's
  `!asRun` (plan.md § Plan traps 5), the Focus and Calibration rows and Nudge only while no plan is
  active, More's Stack on `activeRun && !planOn`, and `plan={planOn}` on the run block; and the block
  right after `{asRun && stackPicture}` and before the run block while a plan is active, US1's
  place becoming `!planOn && !activeRun` (plan.md § Image, trap 6; FR-019, L2 (c)).
- [ ] T020 [US3] In `crates/finder/web/src/components/ImagingRunBlock.tsx`, add the `plan` prop:
  with no run, only the unfinished run's alert or nothing; with a run, no idle form, no Stop row
  and no Track note, the focus pause's buttons kept; and the line `Started by the imaging plan`
  for a run whose `by` is `plan` (FR-019, FR-020).

**Checkpoint**: `npm run typecheck`, `npm run format:check`, `npm test` and `CI=1 npm run e2e`
pass, US1's tests and every 070 test unchanged.

---

## Phase 4: User Story 4 - Image adds targets to the imaging plan (Priority: P1)

### Tests first

- [ ] T021 [US4] Create `crates/finder/web/src/components/ImagingPlanAdd.test.tsx` with one test
  for each of US4-S1, US4-S2, US4-S3, US4-S4, US4-S5, US4-S6, US4-S7 and US4-S8, using US1's rig
  `imagePlan` and its fixtures (import them from `../test/imagePlan` and `../test/planViews`; write
  neither), and `crates/finder/web/e2e/image-plan-add.spec.ts` with US4-S9 and US4-S10, importing
  US1's browser helper `./plan` (do not write it), its locators scoped to the region `Imaging
  plan` or `exact: true`.

### Implementation

- [ ] T022 [US4] In `crates/finder/web/src/components/ImagingPlanBlock.tsx`, add the Add form
  between the table `Targets` and `PlanNight`: `Target`, the group `Share` of three `aria-pressed`
  buttons, the `NumberField` `Minutes` or `Subs` (US1's export), `Keep every sub` and `Add target`;
  the page's own words for a mistake, the request built with `requestItem`, a refusal into the
  block's one alert with the form kept as typed, and `Add target` disabled while any write of the
  block is out (plan.md § The block; FR-005, FR-006). Write no other file of the block.

**Checkpoint**: `npm run typecheck`, `npm run format:check`, `npm test` and `CI=1 npm run e2e`
pass, US1's tests unchanged.
