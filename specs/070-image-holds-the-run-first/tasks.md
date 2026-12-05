---
description: "Task list for 070-image-holds-the-run-first: Image Holds the Run First"
---

# Tasks: Image Holds the Run First

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: not met at 65ab1e74 (063 is `ready`
  and building, 11 of 26 landed; 069 is a reviewed draft at `specs/069-draft` 05b172ad, not
  flipped; 072, this spec's US7 and US13 carved out on 2026-12-04, is drafted beside it and
  lands first); the trio is re-anchored once 063 and 069 have landed, keeping their stories
  as the last writers of the files they share (plan.md § Refinement Record);
- 063's and 069's shapes as landed: the page bar `Pages` and `--frame-top` (063 FR-011,
  FR-012), `kind-simulate`'s imaging kind and its wait for `solving_at` (063 US17), `e2e/frame.ts`'s
  `offRed` and `enableNight` (063 US19), 063's edits of `ImagingPage.test.tsx`,
  `imaging.spec.ts` and `imaging-preview.spec.ts` (063 US9, US2, US18); `TrackControl`'s
  `readout` prop (069 US15), 069's Playwright glob (069 US11) and its edits of
  `NudgeBlock.test.tsx` and `nudge.spec.ts` (069 US17): not yet;
- the owner decisions in spec.md are answered: met (the owner, 2026-12-04: 1, 2, 4, 5, 6
  and 7 as recommended, 3 as (b), folded as US13, now 072's US2 and US3, and US14);
- a cynical review (round 1, folded 2026-12-04), then probe builds of US5, US6, US9, and
  US10 with US11 from this text (plan.md § Prerequisites 4 names each one's trigger; US13's is
  072's), folded: not yet;
- no operator-staged file is needed: met (every view, session and answer a test reads is
  written in the test or in its shared fixture module).

**Rules for every story:**
- Edit an existing test only as the owner approval your story's tasks name gives it, keeping
  each check where its subject still is (plan.md § Test impact); remove no test case, and an
  import or helper only where that edit leaves it unused. Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any
  other existing test fails, stop and escalate with its exact output. A test file an earlier
  story of this spec created is an existing test: no story writes it, and each story's tests
  go in a new file of its own. The shared fixture modules
  `crates/finder/web/src/test/image.ts`, `crates/finder/web/src/test/imageViews.ts` and
  `crates/finder/web/e2e/image.ts` are not test files: a story whose tasks name them adds
  exports and changes none already there (plan.md § Plan traps 3); `imageViews.ts` imports
  no test library.
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates. No file under `crates/`
  outside `crates/finder/web/` is touched (072 holds the console's FITS route and Track's
  `here`); no npm package or crate is added;
  `package.json`, `package-lock.json`, `Cargo.toml`, `Cargo.lock`, `useImaging.ts` and
  `useColourHold.ts` are never edited, and `api.ts` only by US14 (`SessionTrack`'s `here`,
  `postTrack`'s optional `here`).
- The blocks stay whole (plan.md § Plan traps 2): never edit `FocusBlock.tsx`,
  `CentreBlock.tsx`, `CalibrationBlock.tsx`, `SteeringBlock.tsx`, `ImagingSolveBlock.tsx`,
  `NudgeBlock.tsx`, `PreviewBlock.tsx` or `TrackControl.tsx`; `StackBlock.tsx` gains only the
  optional `picture` (US6), `saves` (US8) and `track` (US14); `ImagingRunBlock.tsx` gains lines with no role
  of `status` or `alert` (plan.md § Plan traps 6). Give a moved block every prop today's page
  passes it (plan.md § Moved blocks).
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging camera" and "finder
  camera", never "finder" alone, and "scope node", never "the Pi", in every label and message.
- Assert each control inside its own region, row item, the region `More` or the figure
  `Stack picture`, by exact name (Playwright `exact: true`); a row's button is named by its
  name alone (`aria-labelledby`), its state its description (plan.md § Plan traps 7). With
  fake timers, settle before the first press (plan.md § Plan traps 8).
- Every story that changes the page's source rebuilds `crates/finder/web/dist` with `npm run
  build` and commits it (US10's and US12's leave it as it is).
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 1 - Focus, Centre and Calibration open from rows (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/web/src/test/imageViews.ts` with `TIME` (re-exported
  from `crates/finder/web/src/test/targets.ts`), READY, FOCUSED, DARK, SOLVED, ROWS and PAIRED
  as spec.md defines them, and `crates/finder/web/src/test/image.ts` with the Image rig
  (`image(view, options)`, the kept requests); then
  `crates/finder/web/src/components/ImageRows.test.tsx` with one test for each of US1-S1,
  US1-S2 and US1-S3. Before T003 they fail: no list `Image tools`.
- [ ] T002 [US1] Make owner approval 3's US1 edits, line by line:
  `crates/finder/web/src/components/FocusBlock.test.tsx:118-138`,
  `crates/finder/web/src/components/CentreBlock.test.tsx:163-173`,
  `crates/finder/web/src/components/CalibrationBlock.test.tsx:157-169` and
  `crates/finder/web/src/components/CalibrationBlock.test.tsx:401-441`,
  `crates/finder/web/src/components/StackBlock.test.tsx:368-379`,
  `crates/finder/web/e2e/imaging-focus-star.spec.ts:33`,
  `crates/finder/web/e2e/solve-centre.spec.ts:151` and
  `crates/finder/web/e2e/solve-centre.spec.ts:190`.

### Implementation

- [ ] T003 [US1] Create `crates/finder/web/src/components/ImageRows.tsx` with `ImageRow` and
  the state words of `Focus`, `Centre` and `Calibration` (FR-001, FR-002, plan.md
  § Interfaces); in `crates/finder/web/src/components/ImagingPage.tsx` keep the open row in
  state and render, after `StackBlock` and before `SteeringBlock`, the list `Image tools`
  with the rows `Focus` (while `view.focus`), `Centre` and `Calibration` (while
  `view.calibration`), each block with today's props (FR-003); remove the three blocks from
  their old places. Then rebuild `crates/finder/web/dist`.
- [ ] T004 [US1] Run the `lint` and `test` gates with every other existing test unchanged and
  green, then commit the green story with `dist` (FR-001 to FR-003; US1-S1 to US1-S4).

## Phase 2: User Story 2 - Camera & settings opens from its row (Priority: P1)

### Tests first

- [ ] T005 [US2] Create `crates/finder/web/src/components/ImageCamera.test.tsx` with one test
  for US2-S1. Before T007 it fails: no button `Camera & settings`.
- [ ] T006 [US2] Make owner approval 3's US2 edits:
  `crates/finder/web/src/components/ImagingPage.test.tsx` (a helper `openCamera`, called in
  the ten cases it names), `crates/finder/web/src/components/ImagingRunBlock.test.tsx:342-361`,
  `crates/finder/web/e2e/imaging.spec.ts:34-38` and `crates/finder/web/e2e/imaging.spec.ts:51-52`,
  `crates/finder/web/e2e/imaging-preview.spec.ts:34-38`,
  `crates/finder/web/e2e/imaging-preview.spec.ts:59-61` and
  `crates/finder/web/e2e/imaging-preview.spec.ts:131-133`, and
  `crates/finder/web/e2e/solve-centre.spec.ts:59-64`, each "from" as 063 leaves it.

### Implementation

- [ ] T007 [US2] In `crates/finder/web/src/components/ImagingPage.tsx` render today's `Camera`
  and `Settings` sections (`crates/finder/web/src/components/ImagingPage.tsx:188-263`, with their drafts, seed, save, sensor line and alert,
  unchanged) as the block of the last row, `Camera & settings`, and the `Imaging frame`
  section and `PreviewBlock` where they stand after the run's block; in
  `crates/finder/web/src/components/ImageRows.tsx` add `cameraState` (FR-023). Then rebuild
  `crates/finder/web/dist`.
- [ ] T008 [US2] Run the gates, then commit the green story with `dist` (FR-023; US2-S1,
  US2-S2).

## Phase 3: User Story 3 - More holds Nudge, the imaging solve and tracking from the subs (Priority: P2)

### Tests first

- [ ] T009 [US3] Create `crates/finder/web/src/components/ImageMore.test.tsx` with one test
  for each of US3-S1 and US3-S2. Before T011 they fail: no button `More`.
- [ ] T010 [US3] Make owner approval 4's edits:
  `crates/finder/web/src/components/ImagingSolveBlock.test.tsx:220-259`,
  `crates/finder/web/src/components/NudgeBlock.test.tsx:125-143`,
  `crates/finder/web/src/components/SteeringBlock.test.tsx:252-261`,
  `crates/finder/web/src/components/FocusBlock.test.tsx:140-148`,
  `crates/finder/web/e2e/nudge.spec.ts:168-173` and `crates/finder/web/e2e/solve-centre.spec.ts:75-104`.

### Implementation

- [ ] T011 [US3] In `crates/finder/web/src/components/ImagingPage.tsx` render, last in `main`,
  the button `More` and, while open, the region `More` holding `NudgeBlock` (whenever a
  session is given), and while ready `ImagingSolveBlock` and `SteeringBlock`, each with
  today's props (FR-004); remove them from their old places. Then rebuild `dist`.
- [ ] T012 [US3] Run the gates, then commit the green story with `dist` (FR-004; US3-S1 to
  US3-S3).

## Phase 4: User Story 4 - Image names its target and Track (Priority: P1)

### Tests first

- [ ] T013 [US4] Add UNTARGETED, RUN, CENTRING and V_CENTRING to
  `crates/finder/web/src/test/imageViews.ts` and create
  `crates/finder/web/src/components/ImageTarget.test.tsx` with one test for each of US4-S1,
  US4-S2 and US4-S3. Before T014 they fail: no region `Target M42`.

### Implementation

- [ ] T014 [US4] In `crates/finder/web/src/components/ImagingPage.tsx` lay the header's heading
  and `Back to console` on one row (FR-005) and render after it the region `Target <name>` or
  `No target` with its level-2 heading and `TrackControl` with `readout={false}` (FR-006).
  Then rebuild `dist`.
- [ ] T015 [US4] Run the gates, then commit the green story with `dist` (FR-005, FR-006;
  US4-S1 to US4-S3).

## Phase 5: User Story 5 - The run says the settings it will use, its stages and its focus pause (Priority: P1)

### Tests first

- [ ] T016 [US5] Add SLEWING, PAUSED, V_SLEWING and V_PAUSED to
  `crates/finder/web/src/test/imageViews.ts` and create
  `crates/finder/web/src/components/RunStages.test.tsx` with one test for each of US5-S1,
  US5-S2 and US5-S3. Before T017 they fail: no settings line, no list `Run stages`.

### Implementation

- [ ] T017 [US5] In `crates/finder/web/src/components/ImagingRunBlock.tsx` add the settings
  line (FR-007), the list `Run stages` (FR-008) and, in a focus pause, the `Stars` line and
  `FocusBlock` last in the block (FR-009), none with a role of `status` or `alert`; in
  `crates/finder/web/src/components/ImagingPage.tsx` leave the `Focus` row out while the run
  is in `focus_pause`, closing it if open. Then rebuild `dist`.
- [ ] T018 [US5] Run the gates with `ImagingRunBlock.test.tsx` unchanged (US5-S4), then commit
  the green story with `dist` (FR-007 to FR-009; US5-S1 to US5-S4).

## Phase 6: User Story 6 - While a run stacks, the stack's picture and three numbers lead (Priority: P1)

### Tests first

- [ ] T019 [US6] Add DROPS, LIVE, DONE, ALONE, STEER, STACKING, V_STACKING and V_STACKED to
  `crates/finder/web/src/test/imageViews.ts` and create
  `crates/finder/web/src/components/StackPicture.test.tsx` with one test for each of US6-S1,
  US6-S2 and US6-S3. Before T021 they fail: no figure `Stack picture`.
- [ ] T020 [US6] Make owner approval 5's edits: `crates/finder/web/e2e/stack.spec.ts:33` and
  `crates/finder/web/e2e/stack.spec.ts:43`, `crates/finder/web/e2e/stack-count.spec.ts:42`.

### Implementation

- [ ] T021 [US6] Create `crates/finder/web/src/components/StackPicture.tsx` (FR-010); in
  `crates/finder/web/src/components/StackBlock.tsx` add the optional `picture` (default
  `true`) (FR-011); in `crates/finder/web/src/components/ImagingRunBlock.tsx` add the numbers'
  `dl` while the run stacks (FR-013); in `crates/finder/web/src/components/ImagingPage.tsx`
  place the figure as FR-010 says, pass `picture={false}`, and while a run is active hide the
  `Imaging frame` section, `PreviewBlock` and the `Centre` row and put `StackBlock` in More
  (FR-012). Then rebuild `dist`.
- [ ] T022 [US6] Run the gates, then commit the green story with `dist` (FR-010 to FR-013;
  US6-S1 to US6-S4).

## Phase 7: User Story 8 - The done card saves the stack and the picture (Priority: P2)

### Tests first

- [ ] T023 [US8] Add ENDED and V_ENDED to `crates/finder/web/src/test/imageViews.ts` and create
  `crates/finder/web/src/components/RunDone.test.tsx` with one test for each of US8-S1, US8-S2
  and US8-S3. Before T024 they fail: no link `Save picture`.

### Implementation

- [ ] T024 [US8] Create `crates/finder/web/src/components/StackSaves.tsx` (FR-017); in
  `crates/finder/web/src/components/ImagingRunBlock.tsx` add the done lines and `StackSaves`
  (FR-016); in `crates/finder/web/src/components/StackBlock.tsx` the optional `saves`
  (default `false`) rendering `StackSaves` after its ended lines; in
  `crates/finder/web/src/components/ImagingPage.tsx` pass `saves` while no run is retained.
  Then rebuild `dist`.
- [ ] T025 [US8] Run the gates, then commit the green story with `dist` (FR-016, FR-017;
  US8-S1 to US8-S3).

## Phase 8: User Story 9 - The stack's picture zooms (Priority: P2)

### Tests first

- [ ] T026 [US9] Create `crates/finder/web/src/components/StackZoom.test.tsx` with one test for
  each of US9-S1, US9-S2 and US9-S3, stubbing the frame's `getBoundingClientRect`. Before T027
  they fail: no transform.

### Implementation

- [ ] T027 [US9] In `crates/finder/web/src/components/StackPicture.tsx` add the zoom (FR-018)
  inside the frame, by pointer, wheel and double-click events, leaving the image's `src`,
  `alt` and `class` alone. Then rebuild `dist`.
- [ ] T028 [US9] Run the gates, then commit the green story with `dist` (FR-018; US9-S1 to
  US9-S3).

## Phase 9: User Story 10 - Image fits the phone in each stage, by day and at night (Priority: P2)

### Tests first

- [ ] T029 [US10] Create `crates/finder/web/e2e/image.ts` (`setInBrowser`, `answerImaging`,
  `aboveBar`, the views imported from `../src/test/imageViews.ts`, `offRed` and `enableNight`
  from 063's `./frame.ts`) and `crates/finder/web/e2e/image-phone.spec.ts` with one test for
  each of US10-S1, US10-S2 and US10-S3; in `crates/finder/web/playwright.config.ts` make owner
  approval 1's edit.

### Implementation

- [ ] T030 [US10] If a stage misses its first screen, stop and report the heights measured
  (plan.md § Plan traps 5); change no scenario.
- [ ] T031 [US10] Run the gates, then commit the green story (FR-019, FR-020; US10-S1 to
  US10-S3).

## Phase 10: User Story 11 - Image takes two columns on a laptop (Priority: P3)

### Tests first

- [ ] T032 [US11] Create `crates/finder/web/e2e/image-wide.spec.ts` with one test for each of
  US11-S1 and US11-S2, adding to `crates/finder/web/e2e/image.ts` only what they need. Before
  T033 they fail: one column.

### Implementation

- [ ] T033 [US11] In `crates/finder/web/src/components/ImagingPage.tsx` from 64rem make `main`
  two columns by grid placement over the same order: the figure and the `Imaging frame`
  section right, sticky under `--frame-top`, everything else left (FR-021). Then rebuild
  `dist`.
- [ ] T034 [US11] Run the gates with US10's browser test unchanged, then commit the green story
  with `dist` (FR-021; US11-S1, US11-S2).

## Phase 11: User Story 14 - Image turns Track on where the finder camera points (Priority: P2)

### Tests first

- [ ] T035 [US14] Add PLACE, HERE and HERE_M42 to `crates/finder/web/src/test/imageViews.ts`
  and create `crates/finder/web/src/components/ImageHere.test.tsx` with one test for each of
  US14-S1, US14-S2 and US14-S3 (US14-S3 renders `TrackHere` alone and stubs `fetch` itself).
  Before T037 they fail: no button `Track here`, no heading `No target · pointing at Orion`.
- [ ] T036 [US14] Create `crates/finder/web/e2e/image-with-track-here.spec.ts` (the name sorts
  after `image-wide.spec.ts` and before `imaging-focus-star.spec.ts`: plan.md § Plan traps
  17) with one test for US14-S4 (at 390 by 844 and at 412 by 915), importing `offRed`,
  `enableNight` and `fits` from 063's `crates/finder/web/e2e/frame.ts` (as US10's helpers
  do), writing no shared helper, and turning Track off when it ends.

### Implementation

- [ ] T037 [US14] Create `crates/finder/web/src/components/TrackHere.tsx` (FR-028: shown only
  with no target selected, among its other conditions; sends 072's `here`); in
  `crates/finder/web/src/api.ts` add `SessionTrack`'s optional `here` and `postTrack`'s
  optional second argument, sending `{"on":…}` alone without it; in
  `crates/finder/web/src/components/StackBlock.tsx` the optional `track`, drawn after its
  lines and before its fields; in `crates/finder/web/src/components/ImagingPage.tsx` pass
  `track={<TrackHere …/>}` while no run is active and a session is given, and the heading
  `No target · pointing at <name>` while Track holds here (FR-029). Then rebuild `dist`.
- [ ] T038 [US14] Run the gates with US10's and US11's browser tests unchanged (they run
  before US14's file), then commit the green story with `dist` (FR-028, FR-029; US14-S1 to
  US14-S4).

## Phase 12: User Story 12 - The design notes name Image's parts (Priority: P3)

### Tests first

- [ ] T039 [US12] Create `crates/finder/web/src/imageWords.test.ts` with one test for each of
  US12-S1 and US12-S2. Before T040 they fail: no `the list Image tools`.

### Implementation

- [ ] T040 [US12] Edit `DESIGN.md` and `.impeccable/design.json` as owner approval 2 says,
  keeping every sentence and entry it names.
- [ ] T041 [US12] Run the gates, then commit the green story (FR-022; US12-S1, US12-S2).

## Execution Order

```text
US1 -> US2 -> US3 -> US4 -> US5 -> US6 -> US8 -> US9 -> US10 -> US11 -> US14 -> US12
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **US2** starts once US1 has merged: the last row joins US1's list.
- **US3** starts once US2 has merged: More follows the finished list.
- **US4** starts once US3 has merged: the target region goes above the arranged page.
- **US5** starts once US4 has merged: the run's block gains its stages under the target.
- **US6** starts once US5 has merged: the numbers join US5's block, and the Stack block's
  place in More needs US3's More.
- **US8** starts once US6 has merged: `Save stack (FITS)` links to 072's route (landed
  before 070).
- **US9** starts once US8 has merged: the zoom is inside US6's figure.
- **US10** starts once US9 has merged: the browser tests measure the finished page.
- **US11** starts once US10 has merged: the wide grid leaves the phone's order alone.
- **US14** starts once US11 has merged: `Track here` sends 072's `here`, and its browser
  file runs under the glob US10 adds, after US10's and US11's files.
- **US12** starts once US14 has merged: the words describe the finished page, `Track here`
  included.
- **`[P]`** marks nothing here: almost every story writes `ImagingPage.tsx`, a fixture module
  or `dist`.
