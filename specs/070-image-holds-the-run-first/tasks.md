---
description: "Task list for 070-image-holds-the-run-first: Image Holds the Run First"
---

# Tasks: Image Holds the Run First

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at d8784098. 063 (all 26
  stories), 072 and 069 (all 12 stories) have landed and #525 is merged; the trio is
  re-anchored on d8784098 (plan.md § Prerequisites 1);
- 063's shapes as landed: the page bar `Pages` and `--frame-top` (063 FR-011, FR-012),
  `kind-simulate`'s imaging kind and its wait for `solving_at` (063 US17), `e2e/frame.ts`'s
  `offRed`, `enableNight` and `fits` (063 US19), 063's edits of `ImagingPage.test.tsx`,
  `imaging.spec.ts` and `imaging-preview.spec.ts` (063 US9, US2, US18): met, read at
  d8784098;
- #534 merged: `crates/finder/web/src/designFile.test.ts` checks placements and no part on
  Setup, so US12 edits no existing test: met (656e0098) (plan.md § Prerequisites 6);
- 069's shapes as landed: `TrackControl`'s `readout` prop (069 US6, FR-012), its here hold's
  words and `SessionTrackHere` (069 US5, FR-009), its Playwright name
  `**/observe-page.spec.ts` (069 US11) and its edits of `NudgeBlock.test.tsx` and
  `nudge.spec.ts` (069 US8): met, read at d8784098;
- the owner decisions in spec.md are answered: met (the owner, 2026-12-04: 1, 2, 4, 5, 6
  and 7 as recommended, 3 as (b), folded as US13, now 072's US2 and US3, and US14);
- no probe builds: the owner's rule of 2026-12-04 drops them; the cynical review round 1 is
  folded;
- no operator-staged file is needed: met (every view, session and answer a test reads is
  written in the test or in its story's fixture module).

**Rules for every story:**
- Edit an existing test only as the owner approval your story's tasks name gives it, keeping
  each check where its subject still is (plan.md § Test impact); remove no test case, and an
  import or helper only where that edit leaves it unused. Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any
  other existing test fails, stop and escalate with its exact output. A test file an earlier
  story of this spec created is an existing test: no story writes it, and each story's tests
  go in a new file of its own.
- The fixture and helper modules each have one writer: `crates/finder/web/src/test/image.ts`
  and `crates/finder/web/src/test/imageViews.ts` are US1's, `crates/finder/web/e2e/image.ts`
  is US10's and `crates/finder/web/src/test/imageHere.ts` is US14's; a later story imports
  them and writes none of them. `imageViews.ts` and `imageHere.ts` import no test library.
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates. No file under `crates/`
  outside `crates/finder/web/` is touched (072 holds the console's FITS route and Track's
  `here`); no npm package or crate is added; `package.json`, `package-lock.json`,
  `Cargo.toml`, `Cargo.lock`, `useImaging.ts` and `useColourHold.ts` are never edited, and
  `api.ts` only by US14 (`postTrack`'s optional `here`; 069 US5 added `SessionTrackHere` and
  `SessionTrack`'s `here`). No story writes `App.tsx` or `crates/finder/web/dist` (not in git
  since #525; the `test` gate builds the page first).
- No two stories that build side by side write `ImagingPage.tsx` (the owner, 2026-12-05):
  US1 adds the imports and the two slot components, `ImageHeader.tsx` and `ImageMore.tsx`,
  that US4 and US3 fill in their own files, and US2 is the one writer of `ImagingPage.tsx`
  in its wave. Whoever writes a page file, keep the edit small and local to the block your
  story's tasks name, and never reformat, reorder or move code outside it. The one file two
  side-by-side stories write is `solve-centre.spec.ts` (US2's `openImaging`, US3's
  `takeAndSolve`; plan.md § Refinement Record, `concurrent`): the same holds there.
- The blocks stay whole (plan.md § Plan traps 2): never edit `FocusBlock.tsx`,
  `CentreBlock.tsx`, `CalibrationBlock.tsx`, `SteeringBlock.tsx`, `ImagingSolveBlock.tsx`,
  `NudgeBlock.tsx`, `PreviewBlock.tsx` or `TrackControl.tsx` (069's);
  `StackBlock.tsx` gains only the optional `picture` and `saves` (US6) and `track` (US14);
  `ImagingRunBlock.tsx` gains lines with no role of `status` or `alert` (plan.md § Plan traps
  6). Give a moved block every prop today's page passes it (plan.md § Moved blocks).
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging camera" and "finder
  camera", never "finder" alone, and "scope node", never "the Pi", in every label and message.
- Assert each control inside its own region, row item, the region `More` or the figure
  `Stack picture`, by exact name (Playwright `exact: true`); a row's button is named by its
  name alone (`aria-labelledby`), its state its description, and taken by its name and
  `expanded` (plan.md § Plan traps 7). With
  fake timers, settle before the first press (plan.md § Plan traps 8).
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 1 - Focus, Centre and Calibration open from rows (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/web/src/test/imageViews.ts` with `TIME` written out
  (`Date.parse("2026-01-16T02:00:00Z") / 1000`, as `crates/finder/web/src/test/targets.ts:67`
  writes it; not re-exported) and every view, run, stack and session spec.md defines but
  PLACE, HERE and HERE_M42: READY, FOCUSED, DARK, SOLVED, ROWS, PAIRED, UNTARGETED, RUN,
  SLEWING, CENTRING, PAUSED, STACKING, ENDED, DROPS, LIVE, DONE, ALONE, STEER, V_SLEWING,
  V_CENTRING, V_PAUSED, V_STACKING, V_ENDED and V_STACKED. PAIRED's `base` comes from
  `import track from "./fixtures/session-track.json" with { type: "json" }` (the attribute
  as `crates/finder/web/e2e/observe-page.spec.ts:7` writes it); the module imports nothing else at
  run time, only types (plan.md § Plan traps 3); and
  `crates/finder/web/src/test/image.ts` with the Image rig (`image(view, options)`, the kept
  requests); then `crates/finder/web/src/components/ImageRows.test.tsx` with one test for each
  of US1-S1, US1-S2, US1-S3 and US1-S5. Before T004 they fail: no list `Image tools`.
- [ ] T002 [US1] Make owner approval 3's US1 edits, line by line:
  `crates/finder/web/src/components/FocusBlock.test.tsx:118-138`,
  `crates/finder/web/src/components/CentreBlock.test.tsx:163-173`,
  `crates/finder/web/src/components/CalibrationBlock.test.tsx:143-155` (its READY row: no
  button `Calibration` in the list `Image tools`),
  `crates/finder/web/src/components/CalibrationBlock.test.tsx:157-169` and
  `crates/finder/web/src/components/CalibrationBlock.test.tsx:401-441`,
  `crates/finder/web/src/components/StackBlock.test.tsx:368-379`,
  `crates/finder/web/e2e/imaging-focus-star.spec.ts:33`,
  `crates/finder/web/e2e/solve-centre.spec.ts:151` and
  `crates/finder/web/e2e/solve-centre.spec.ts:190` (US1-S4).
- [ ] T003 [US1] In `crates/finder/web/playwright.config.ts` make owner approval 1's edit (the
  glob `**/image-*.spec.ts` in `simulate`'s `testMatch` and `default`'s `testIgnore`, beside
  069's `**/observe-page.spec.ts`), and nothing else.

### Implementation

- [ ] T004 [US1] Create `crates/finder/web/src/components/ImageRows.tsx` with `ImageRow` and
  the state words of `Focus`, `Centre` and `Calibration` (FR-001, FR-002, plan.md
  § Interfaces); in `crates/finder/web/src/components/ImagingPage.tsx`, in the ready block
  only (where `CentreBlock`, `FocusBlock` and `CalibrationBlock` stand), keep the open row in
  state and render, after `StackBlock`, the list `Image tools` with the rows `Focus` (while
  `view.focus` and the run is not in `focus_pause`), `Centre` (while no run is active) and
  `Calibration` (while `view.calibration`), each block with today's props (FR-003), closing
  an open row that a run hides; remove the three blocks from their old places. Then make
  `ImagingPage.tsx` ready for wave 2 (the owner, 2026-12-05; plan.md § Interfaces), so US3
  and US4 write no line of it: create
  `crates/finder/web/src/components/ImageHeader.tsx` with `ImageHeader`, its props `{ view,
  session, onChange, onBack }` (`view` the page's `ImagingView | null`, `session` and
  `onChange` optional; it destructures and uses only `onBack`, and US4 reads the rest),
  rendering today's header (`crates/finder/web/src/components/ImagingPage.tsx:164-179`)
  unchanged, and render it in the header's place, given all four; create
  `crates/finder/web/src/components/ImageMore.tsx` with `ImageMore({ children })`, which
  renders its children as they are, and render it last in `main` holding, in order, today's
  `NudgeBlock` (whenever a session is given) and, while the view is ready,
  `ImagingSolveBlock` and `SteeringBlock`, each with today's props, removed from their old
  lines. Import both in `ImagingPage.tsx`, beside `ImageRows.tsx`'s; add no other import,
  and use every import you add (`noUnusedLocals`, the `test` gate's `npm run typecheck`).
  Neither component holds a stand-in: the header is today's and the three blocks render as
  today, so no test reads a placeholder.
- [ ] T005 [US1] Run the `lint` and `test` gates with every other existing test unchanged and
  green, then commit the green story (FR-001 to FR-003; US1-S1 to US1-S5).

## Phase 2: User Story 2 - Camera & settings opens from its row (Priority: P1)

### Tests first

- [ ] T006 [US2] Create `crates/finder/web/src/components/ImageCamera.test.tsx` with one test
  for US2-S1. Before T008 it fails: no button `Camera & settings`.
- [ ] T007 [US2] Make owner approval 3's US2 edits:
  `crates/finder/web/src/components/ImagingPage.test.tsx` (a helper `openCamera`, called in
  the ten cases it names, and no list `Image tools` in
  `crates/finder/web/src/components/ImagingPage.test.tsx:173-188` and
  `crates/finder/web/src/components/ImagingPage.test.tsx:190-199`),
  `crates/finder/web/src/components/ImagingRunBlock.test.tsx:342-361`,
  `crates/finder/web/e2e/imaging.spec.ts:34-38` and `crates/finder/web/e2e/imaging.spec.ts:51-52`,
  `crates/finder/web/e2e/imaging-preview.spec.ts:34-38`,
  `crates/finder/web/e2e/imaging-preview.spec.ts:59-61` and
  `crates/finder/web/e2e/imaging-preview.spec.ts:131-133`, and
  `crates/finder/web/e2e/solve-centre.spec.ts:59-64` (`openImaging` only), each "from" as
  063 left it.

### Implementation

- [ ] T008 [US2] In `crates/finder/web/src/components/ImagingPage.tsx`, in the camera block,
  move today's `Camera` and `Settings` sections
  (`crates/finder/web/src/components/ImagingPage.tsx:188-263`, with their drafts, seed,
  save, sensor line and alert, unchanged) into the list's last row, `Camera & settings`,
  leaving the `Imaging frame` section and `PreviewBlock` where they stand, and touch no other
  block; in `crates/finder/web/src/components/ImageRows.tsx` add `cameraState` (FR-023).
- [ ] T009 [US2] Run the gates, then commit the green story (FR-023; US2-S1, US2-S2).

## Phase 3: User Story 3 - More holds Nudge, the imaging solve and tracking from the subs (Priority: P2)

### Tests first

- [ ] T010 [US3] Create `crates/finder/web/src/components/ImageMore.test.tsx` with one test
  for each of US3-S1 and US3-S2. Before T012 they fail: no button `More`.
- [ ] T011 [US3] Make owner approval 4's edits:
  `crates/finder/web/src/components/ImagingSolveBlock.test.tsx:220-259`,
  `crates/finder/web/src/components/NudgeBlock.test.tsx:137-155`,
  `crates/finder/web/src/components/SteeringBlock.test.tsx:252-261`,
  `crates/finder/web/src/components/FocusBlock.test.tsx:140-148` (with no button `Focus` in
  the list `Image tools`),
  `crates/finder/web/e2e/nudge.spec.ts:173-178` and
  `crates/finder/web/e2e/solve-centre.spec.ts:75-104` (`takeAndSolve` only).

### Implementation

- [ ] T012 [US3] In `crates/finder/web/src/components/ImageMore.tsx` (US1's, which
  `ImagingPage.tsx` renders last in `main` holding `NudgeBlock` whenever a session is given
  and, while ready, `ImagingSolveBlock` and `SteeringBlock`, each with today's props) render
  the button `More`, always, and, while open, the region `More` below it holding the
  children (FR-004). Write no line of `ImagingPage.tsx`: US1 placed the three blocks.
- [ ] T013 [US3] Run the gates, then commit the green story (FR-004; US3-S1 to US3-S3).

## Phase 4: User Story 4 - Image names its target and Track (Priority: P1)

### Tests first

- [ ] T014 [US4] Create `crates/finder/web/src/components/ImageTarget.test.tsx` with one test
  for each of US4-S1, US4-S2 and US4-S3, with US1's views. Before T015 they fail: no region
  `Target M42`.

### Implementation

- [ ] T015 [US4] In `crates/finder/web/src/components/ImageHeader.tsx` (US1's, which
  `ImagingPage.tsx` already gives `view`, `session`, `onChange` and `onBack`), lay the
  heading and `Back to console` on one row (FR-005) and render after the header the region
  `Target <name>` or `No target` with its level-2 heading and, while a session is given,
  `TrackControl` with `readout={false}` (FR-006; the prop is 069 US6's). Write no line of
  `ImagingPage.tsx`.
- [ ] T016 [US4] Run the gates, then commit the green story (FR-005, FR-006; US4-S1 to
  US4-S3).

## Phase 5: User Story 5 - The run says the settings it will use, its stages, its focus pause and its numbers (Priority: P1)

### Tests first

- [ ] T017 [US5] Create `crates/finder/web/src/components/RunStages.test.tsx` with one test for
  each of US5-S1, US5-S2, US5-S3 and US5-S5, with US1's views. Before T018 they fail: no
  settings line, no list `Run stages`, no numbers.

### Implementation

- [ ] T018 [US5] In `crates/finder/web/src/components/ImagingRunBlock.tsx` add the settings
  line after `Keep every sub` (FR-007), the list `Run stages` in the active branch after the
  run's message (FR-008), in a focus pause the `Stars` line and `FocusBlock` last in the
  block (FR-009), and while the run's state is `stacking` or `paused_by_tracker` the
  numbers' `dl` after today's lines (FR-013), none with a role of `status` or `alert`; leave
  the ended branch alone (US6 writes it after US5 merges).
- [ ] T019 [US5] Run the gates with `ImagingRunBlock.test.tsx` unedited (US5-S4), then commit
  the green story (FR-007 to FR-009, FR-013; US5-S1 to US5-S5).

## Phase 6: User Story 6 - While a run stacks the stack's picture leads, and the done card saves it (Priority: P1)

### Tests first

- [ ] T020 [US6] Create `crates/finder/web/src/components/StackPicture.test.tsx` with one test
  for each of US6-S1, US6-S2 and US6-S3, and
  `crates/finder/web/src/components/RunDone.test.tsx` with one test for each of US6-S5,
  US6-S6 and US6-S7, with US1's views. Before T022 they fail: no figure `Stack picture`, no
  link `Save picture`.
- [ ] T021 [US6] Make owner approval 5's edits: `crates/finder/web/e2e/stack.spec.ts:33` and
  `crates/finder/web/e2e/stack.spec.ts:43`, `crates/finder/web/e2e/stack-count.spec.ts:42`
  (US6-S4).

### Implementation

- [ ] T022 [US6] Create `crates/finder/web/src/components/StackPicture.tsx` (FR-010) and
  `crates/finder/web/src/components/StackSaves.tsx` (FR-017); in
  `crates/finder/web/src/components/StackBlock.tsx` add the optional `picture` (default
  `true`) and `saves` (default `false`, rendering `StackSaves` after its ended lines)
  (FR-011); in `crates/finder/web/src/components/ImagingRunBlock.tsx`, in the ended branch
  only, the done lines and `StackSaves` (FR-016); in
  `crates/finder/web/src/components/ImagingPage.tsx` place the figure as FR-010 says (after
  the region `Target` and before the run's block while a run is active, after the run's block
  while it has ended, after `StackBlock` while no run is retained), pass `picture={false}`
  and, while no run is retained, `saves`, hide the `Imaging frame` section and `PreviewBlock`
  while a run is active (nothing else in the camera block), and while a run is active pass
  `StackBlock` to US1's `ImageMore` as its last child, after `SteeringBlock` (FR-004,
  FR-012).
- [ ] T023 [US6] Run the gates, then commit the green story (FR-010 to FR-012, FR-016,
  FR-017; US6-S1 to US6-S7).

## Phase 7: User Story 9 - The stack's picture zooms (Priority: P2)

### Tests first

- [ ] T024 [US9] Create `crates/finder/web/src/components/StackZoom.test.tsx` with one test for
  each of US9-S1, US9-S2 and US9-S3, stubbing the frame's `getBoundingClientRect`. Before T025
  they fail: no transform.

### Implementation

- [ ] T025 [US9] In `crates/finder/web/src/components/StackPicture.tsx` add the zoom (FR-018)
  inside the frame, by pointer, wheel and double-click events, leaving the image's `src`,
  `alt` and `class` alone.
- [ ] T026 [US9] Run the gates, then commit the green story (FR-018; US9-S1 to US9-S3).

## Phase 8: User Story 10 - Image fits the phone in each stage and takes two columns on a laptop, by day and at night (Priority: P2)

### Tests first

- [ ] T027 [US10] Create `crates/finder/web/e2e/image.ts` (`setInBrowser`, `answerImaging`,
  `aboveBar`, the views imported from `../src/test/imageViews.ts`, `offRed`, `enableNight`
  and `fits` from 063's `./frame.ts`), `crates/finder/web/e2e/image-phone.spec.ts` with one
  test for each of US10-S1, US10-S2 and US10-S3, and `crates/finder/web/e2e/image-wide.spec.ts`
  with one test for each of US10-S4 and US10-S5. Before T028 the wide tests fail: one column.

### Implementation

- [ ] T028 [US10] In `crates/finder/web/src/components/ImagingPage.tsx`, on `main`'s classes
  and a wrapper for the figure and the `Imaging frame` section only, from 64rem make `main`
  two columns by grid placement over the same order: the figure and the `Imaging frame`
  section right, sticky under `--frame-top`, everything else left (FR-021). If a stage misses
  its first screen, stop and report the heights measured (plan.md § Plan traps 5); change no
  scenario.
- [ ] T029 [US10] Run the gates, then commit the green story (FR-019 to FR-021; US10-S1 to
  US10-S5).

## Phase 9: User Story 14 - Image turns Track on where the finder camera points (Priority: P2)

### Tests first

- [ ] T030 [US14] Create `crates/finder/web/src/test/imageHere.ts` with PLACE, HERE and
  HERE_M42 (from US1's UNTARGETED and PAIRED, importing no test library) and
  `crates/finder/web/src/components/ImageHere.test.tsx` with one test for each of US14-S1,
  US14-S2 and US14-S3 (US14-S3 renders `TrackHere` alone and stubs `fetch` itself). Before
  T032 they fail: no button `Track here`, no heading `No target · pointing at Orion`.
- [ ] T031 [US14] Create `crates/finder/web/e2e/image-with-track-here.spec.ts` (the name sorts
  after `image-wide.spec.ts` and before `imaging-focus-star.spec.ts`: plan.md § Plan traps
  17) with one test for US14-S4 (at 390 by 844 and at 412 by 915), importing `offRed`,
  `enableNight` and `fits` from 063's `crates/finder/web/e2e/frame.ts`, writing no shared
  helper, and turning Track off when it ends.

### Implementation

- [ ] T032 [US14] Create `crates/finder/web/src/components/TrackHere.tsx` (FR-028: shown only
  with no target selected, among its other conditions; sends 072's `here`); in
  `crates/finder/web/src/api.ts` add `postTrack`'s optional second argument, sending
  `{"on":…}` alone without it, and nothing else; in
  `crates/finder/web/src/components/StackBlock.tsx` the optional `track`, drawn after its
  lines and before its fields; in `crates/finder/web/src/components/ImagingPage.tsx` pass
  `track={<TrackHere …/>}` to the `StackBlock` that stands while no run is active (with a
  session given), and in `crates/finder/web/src/components/ImageHeader.tsx` (US4's target
  block) the heading `No target · pointing at <name>` while Track holds here (FR-029);
  touch no other block.
- [ ] T033 [US14] Run the gates with US10's browser files unchanged (they run before US14's
  file), then commit the green story (FR-028, FR-029; US14-S1 to US14-S4).

## Phase 10: User Story 12 - The design notes name Image's parts (Priority: P3)

### Tests first

- [ ] T034 [US12] Create `crates/finder/web/src/imageWords.test.ts` with one test for each of
  US12-S1 and US12-S2. Before T035 they fail: no `the list Image tools`.

### Implementation

- [ ] T035 [US12] Edit `DESIGN.md` and `.impeccable/design.json` as owner approval 2 says,
  keeping every sentence and entry it names, changing no design entry outside the eight, and
  putting no part on Setup in any description it adds or rewrites (no `on`, `in`, `to`,
  `from`, `under` or `and` before `Setup`, no `Setup page`), so
  `crates/finder/web/src/designFile.test.ts` as #534 leaves it passes unchanged, and writing
  none of `survey view`, `first-run` or `frame chip`, which 069's
  `crates/finder/web/src/observeWords.test.ts` forbids in `DESIGN.md`. Edit no existing
  test.
- [ ] T036 [US12] Run the gates with `designFile.test.ts`, `frameWords.test.ts`,
  `designPlaces.test.ts`, `observeWords.test.ts`, `nightPicture.test.ts`,
  `ImagingRunBlock.test.tsx` and `imaging-focus-star.spec.ts` unchanged, then commit the
  green story (FR-022; US12-S1, US12-S2).

## Execution Order

```text
US1
  -> US2, US3, US4, US5                 (side by side; Ergo US2, US4; Sol US3, then US5)
  -> US6     after US2, US3, US4, US5
  -> US9     after US6                  (beside US10, then US14; Ergo)
  -> US10    after US2, US4, US5, US6   (beside US9)
  -> US14    after US4, US6, US10       (beside US9)
  -> US12    after US5, US6, US9, US10, US14
```

spec.md § Work Graph names what each edge carries.

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **US2**, **US3**, **US4** and **US5** start once US1 has merged and build side by side: US2's
  row joins US1's list, and US2 alone writes `ImagingPage.tsx`; US3 fills US1's `ImageMore`
  and builds on US1's edits of the two tests that stop waiting for the imaging solve; US4
  fills US1's `ImageHeader`; the run block uses US1's rig and views. US2 and US4 build on
  Ergo; US3, first in the spec's order, takes the Sol lease before US5.
- **US6** starts once US2, US3, US4 and US5 have merged: its first scenario reads the row
  `Camera & settings`, the Stack block in More and the region `Target M42`, and it writes
  `ImagingRunBlock.tsx` after US5 (both add an import at its top).
- **US9** and **US10** start once US6 has merged (US10 also after US2, US4 and US5) and build
  side by side, writing no file in common: the zoom is inside US6's figure (US9, on Ergo);
  the browser tests measure the finished page.
- **US14** starts once US10 has merged (and after US4 and US6): `Track here` goes into US6's
  `StackBlock`, beside the figure US10 wraps for the right column.
- **US12** starts once US5, US6, US9, US10 and US14 have merged: the words describe the
  finished page.
- **`[P]`** marks nothing: the graph declares what builds side by side.
