---
description: "Task list for 069-observe-shows-one-target-first: Observe Shows One Target First"
---

# Tasks: Observe Shows One Target First

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: not met at ef054e68 (062 landed in
  full at 39663cc2; 063 is `ready`, flipped at ef054e68, PR #497, and not built); the trio is
  re-anchored once 063 has landed, keeping 063's stories as the last writers of the files it
  shares (plan.md § Refinement Record names each, `crates/finder/README.md` 063 US14 among
  them);
- 063's shapes as landed: `session_kind` through `useSession` (063 FR-039, 063 US9), `/`
  opening Observe only with a kind and, at a page load, only once the checklist's
  `solving_at` is in (063 FR-042, FR-043 and FR-045, 063 US13, 063 US14 and 063 US16),
  `src/test/frame.ts`'s V, I and N and the `kind-simulate` project with its wait for
  `solving_at` (063 US17), the `default` and `session` helpers' press of the bar's `Observe`
  (063 US13), and 063's edits of the tests 069 edits again (`FreshTab.test.tsx`,
  `PageFirstRead.test.tsx` and `e2e/frame-pages.spec.ts` 063 US19-S3 among them): not yet;
- 062's `GET /api/activity` and `session_kind`, and 067's `goto.destination` and
  `mount.counted`, read on landed code and matching the cited shapes: 067 met at 4ad34e7c; 062
  landed at 39663cc2, read at the re-anchor;
- the owner decisions in spec.md are answered: met (1, 2, 3, 7, 8 and 9 on 2026-12-02; 4, 5,
  6 and 10 on 2026-12-03); the approvals are given by the flip;
- a cynical review, then, after 063 lands, probe builds of US1, US2, US4, US14, US16, US9,
  US18, US19, US10 and US11 from this text (plan.md § Prerequisites 5 names each one's
  trigger), folded: review rounds 1 and 2 folded 2026-12-03 and rounds 3 to 5 on 2026-12-04, probes
  not yet;
- no operator-staged file is needed: met (every session and answer a test reads is written in
  the test or in its shared fixture module).

**Rules for every story:**
- Edit an existing test only as the owner approval your story's tasks name gives it, line by
  line, keeping each check where its subject still is (plan.md § Test impact, § Plan traps 6);
  remove a test case only where that approval says removed, and an import or helper only
  where that edit leaves it unused. Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any
  other existing test fails, stop and escalate with its exact output. A test file an earlier
  story of this spec created is an existing test: no story writes it, and each story's tests
  go in a new file of its own. The shared fixture modules
  `crates/finder/web/src/test/observe.ts` and `crates/finder/web/e2e/observe.ts` are not test
  files: a story whose tasks name them adds exports and changes none already there (plan.md
  § Plan traps 3).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates. No file under `crates/`
  outside `crates/finder/web/` is touched but US9's (`crates/finder/src/goto.rs`,
  `crates/finder/src/api.rs`, `crates/finder/README.md`,
  `crates/finder/tests/console/model_docs.rs`, `crates/finder/tests/motion/goto/mod.rs` and
  the new `crates/finder/tests/motion/goto/target.rs`); no npm package or crate is added;
  `package.json`, `package-lock.json`, `Cargo.toml`, `Cargo.lock`, `useSession.ts` and
  `useLive.ts` are never edited.
- Every new prop of a shared block (`ChartHeader` `level`, `TrackControl` `readout`,
  `GoToControl` `label`, `NextTargets` `rowAction`) is optional, and its default renders the
  same elements, classes and attributes as today; `ChartHeader`'s `onRetry` becomes optional,
  and with it given the header renders as today.
- Observe has a kind whenever it shows (063 FR-039): App never branches on `session_kind`, and
  no browser test sets, switches or clears a kind (plan.md § Plan traps 2). A page load opens
  Observe only once tonight's solving evidence is in (063 FR-042): the Observe rig answers
  `GET /api/setup` with 063's V or I (each holding `solving_at`) by the session's kind and N
  with none, and `GET /api/imaging` `{"state":"off"}`; a browser test on the `default` or
  `session` console reaches `/` by the bar's `Observe` (owner approvals 4 and 5), and one on
  `simulate` by `page.goto("/")`, after `kind-simulate`'s wait for `solving_at`.
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging camera" and "finder
  camera", never "finder" alone, and "scope node", never "the Pi", in every label and message.
- Assert each control inside its own region (`Testing`, `Pointing`, `Target <name>`, `Track`,
  `Nudge`, `GoTo`, `More`, `MCP activity`, a row's list item, the chart's figure) by exact name
  (Playwright `exact: true`); count requests by URL; read times by their `dateTime` (plan.md
  § Plan traps 7, 9, 10).
- Every story that changes the page's source rebuilds `crates/finder/web/dist` with `npm run
  build` and commits it (US9's `api.ts` types and US12's words leave it as it is).
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 1 - Tools tests the solver on a sample or a picture of your own (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/web/src/test/observe.ts` with the Observe rig
  (`observe`, `LiveSource`, `setSession`, the kept requests, every default answer spec.md's
  definitions give, `GET /api/setup` answered with V, I or N imported from 063's
  `crates/finder/web/src/test/frame.ts` (063 US17; never edited here) by the session's kind
  as it stands, and
  `GET /api/imaging` with `{"state":"off"}`), `TIME`, K, K without the kind, K without a mount, M42 and SAMPLES as
  spec.md defines them, and `crates/finder/web/src/components/TestingSection.test.tsx` with
  one test for each of US1-S1, US1-S2, US1-S3 and US1-S4. Before T002 they fail: no region
  `Testing`.

### Implementation

- [ ] T002 [US1] Create `crates/finder/web/src/components/TestingSection.tsx` (FR-001 to
  FR-003, plan.md § Components) taking the session, with its own solve, picker (non-modal
  while a mount is described, `keepTopBarActive`), chart (with the session), error note and
  health line, reusing `FramePicker`, `SampleGrid`, `useSolve`, `ChartHeader`, `FieldRoster`,
  `Chart`, `FieldList` and `healthLine`; move `ErrorNote` from
  `crates/finder/web/src/App.tsx` into it, exported, and import it in App from there; in
  `crates/finder/web/src/components/ChartHeader.tsx`, the optional `level` and an optional
  `onRetry`; in `crates/finder/web/src/components/ToolsPage.tsx`, render the section with the
  session after `Focus a camera`. Leave App's frame chip and picker as they are. Then rebuild
  `crates/finder/web/dist`.
- [ ] T003 [US1] Run the `lint` and `test` gates with every existing test unchanged and green,
  then commit the green story with `dist` (FR-001 to FR-003; US1-S1, US1-S2, US1-S3 and US1-S4).

## Phase 2: User Story 2 - The chart's stars stay put, and the survey leaves (Priority: P1)

### Tests first

- [ ] T004 [US2] In `crates/finder/web/src/test/observe.ts`, add `live` as spec.md defines it;
  create `crates/finder/web/src/components/SteadyChart.test.tsx` with US2-S1, US2-S2 and
  US2-S3. Before T005 US2-S1 and US2-S2 fail: no `circle.dot`.

### Implementation

- [ ] T005 [US2] In `crates/finder/web/src/components/Chart.tsx`, the group `g.star-dots`
  before the star marks, one `circle.dot` per catalog star with `data-dot` and the radius of
  FR-004; in `crates/finder/web/src/index.css`, its fill from the page's colour tokens. Remove
  `crates/finder/web/src/components/SurveyView.tsx` and
  `crates/finder/web/src/components/SurveyView.test.tsx`, the `Survey` icon from
  `crates/finder/web/src/components/Icons.tsx`, and the import and element from
  `crates/finder/web/src/App.tsx` (FR-005). Edit `crates/finder/web/src/offline.test.ts` and
  `crates/finder/web/e2e/console.spec.ts:124-137` as owner approval 3 gives them. Then rebuild
  `crates/finder/web/dist`.
- [ ] T006 [US2] Run the `lint` and `test` gates with every `Chart*.test.tsx`,
  `theme.test.ts` and every other existing test green, then commit the green story with
  `dist` (FR-004, FR-005; US2-S1, US2-S2, US2-S3 and US2-S4).

## Phase 3: User Story 3 - The first-run card and the health line leave Observe (Priority: P1)

### Tests first

- [ ] T007 [US3] Create `crates/finder/web/src/components/ObserveWaiting.test.tsx` with
  US3-S1 (with and without a target) and US3-S2. Before T008 they fail: the heading `Chart a
  frame` shows and there is no `Open Start`.

### Implementation

- [ ] T008 [US3] In `crates/finder/web/src/App.tsx`, remove `FirstRun`, the footer and the
  health read, and render the waiting block of FR-007 where `FirstRun` stood: with no target
  the heading `Observe`, the line and `Open Start`; with a target the line and `Open Start`
  after the target block, and no heading of its own. Leave the top bar's frame chip and
  App's picker as they are (US13). Edit `crates/finder/web/src/App.test.tsx` (its first
  test, from 063 US9's text), `crates/finder/web/src/components/PagePaths.test.tsx` (063
  US9-S2), `crates/finder/web/src/components/PageFirstRead.test.tsx` (063 US18-S1 and
  063 US18-S2), `crates/finder/web/src/components/SettingsPage.test.tsx` (063 US7-S2),
  `crates/finder/web/src/components/FreshTab.test.tsx` (063 US13-S2 to 063 US13-S6, every
  read and every absence of `Chart a frame`), `crates/finder/web/e2e/frame-pages.spec.ts`
  (063 US19-S3's wait: `Pages`' link `Observe` with `aria-current` `page` where it waited for
  the heading `Chart a frame`), `crates/finder/web/e2e/console.spec.ts` (its device-frame
  test loading `/tools` itself, while `open` keeps 063's press of the bar's `Observe` until
  US4) and `crates/finder/web/e2e/live-off.spec.ts` (the read after 063's press) as owner
  approval 4 gives them from US3. Then rebuild `crates/finder/web/dist`.
- [ ] T009 [US3] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-007; US3-S1, US3-S2 and US3-S3).

## Phase 4: User Story 13 - The frame chip leaves the top bar (Priority: P1)

### Tests first

- [ ] T010 [US13] Create `crates/finder/web/src/components/NoFrameChip.test.tsx` with
  US13-S1. Before T011 it fails: the button `Frames` shows.

### Implementation

- [ ] T011 [US13] In `crates/finder/web/src/components/TopBar.tsx`, remove the frame chip and
  its props (FR-006); in `crates/finder/web/src/App.tsx`, remove the picker and its state.
  Edit `crates/finder/web/src/App.calm.test.tsx`, `crates/finder/web/src/App.live.test.tsx`,
  `crates/finder/web/src/components/StopButton.test.tsx`,
  `crates/finder/web/src/components/ToolsPage.test.tsx`,
  `crates/finder/web/src/components/SiteOnStart.test.tsx` (063 US11-S1),
  `crates/finder/web/src/components/PageFirstRead.test.tsx` (063 US18-S3, removed) and
  `crates/finder/web/e2e/console.spec.ts` (the night test's picker step, from `/tools`) as
  owner approval 4 gives them from US13, each from 063's text. Then rebuild
  `crates/finder/web/dist`.
- [ ] T012 [US13] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-006; US13-S1 and US13-S2).

## Phase 5: User Story 4 - Tools brings back the last sample (Priority: P1)

### Tests first

- [ ] T013 [US4] Create `crates/finder/web/src/components/TestingRestore.test.tsx` with
  US4-S1. Before T014 it fails: no heading `Orion` in the region `Testing` (App's own restore
  solves the stored sample but draws it only at `/`).

### Implementation

- [ ] T014 [US4] In `crates/finder/web/src/components/TestingSection.tsx`, solve the stored
  sample (`finder.frame`) when it mounts (FR-031), as `crates/finder/web/src/App.tsx:101-105`
  does; `App.tsx` is not edited (its own restore stays until US14). Edit
  `crates/finder/web/e2e/console.spec.ts` (`open` loads `/tools` with no press of the bar's
  `Observe`; the phone test retitled and scrolled to Testing; the offline test presses
  `Observe` after `goto("/")`, then calls `open`; the wide test removed) and
  `crates/finder/web/e2e/night-legibility.spec.ts` (its helper loads `/tools`) as owner
  approval 5 gives them from US4. Then rebuild `crates/finder/web/dist`.
- [ ] T015 [US4] Run the `lint` and `test` gates, `TestingSection.test.tsx`,
  `ToolsPage.test.tsx` and `FocusToolPage.test.tsx` unchanged among them, then commit the
  green story with `dist` (FR-031; US4-S1 and US4-S2).

## Phase 6: User Story 14 - Observe charts only what the finder camera sees (Priority: P1)

### Tests first

- [ ] T016 [US14] In `crates/finder/web/src/test/observe.ts`, add `unsolved` as spec.md defines
  it; create `crates/finder/web/src/components/ObserveLive.test.tsx` with US14-S1
  and US14-S2. Before T017 US14-S1 fails: `/` solves the stored sample.

### Implementation

- [ ] T017 [US14] In `crates/finder/web/src/App.tsx`, remove the solve state, the restore,
  the live-against-upload preference and the error note (with App's `ErrorNote` import), so
  Observe charts only the live report, its header's threshold the session's
  `camera_settings.sigma`, else 8 (FR-008, plan.md § App). Edit
  `crates/finder/web/src/App.test.tsx`,
  `crates/finder/web/src/components/SetupPage.test.tsx`,
  `crates/finder/web/src/App.target.test.tsx`,
  `crates/finder/web/src/components/SiteOnStart.test.tsx` (063 US11-S5) and
  `crates/finder/web/e2e/session.spec.ts` as owner approval 5 gives them from US14 (the
  session laptop presses `Observe` after `goto("/")`). Then rebuild `crates/finder/web/dist`.
- [ ] T018 [US14] Run the `lint` and `test` gates, `TestingRestore.test.tsx` and the browser
  tests US4 edited unchanged among them, then commit the green story with `dist` (FR-008;
  US14-S1, US14-S2 and US14-S3).

## Phase 7: User Story 5 - Observe says where the finder camera points (Priority: P1)

### Tests first

- [ ] T019 [US5] In `crates/finder/web/src/test/observe.ts`, add `aimed` with PUSH as
  spec.md defines them (`unsolved` is US14's, T016); create
  `crates/finder/web/src/components/ObservePointing.test.tsx` with US5-S1, US5-S2, US5-S3 and
  US5-S4. Before T020 they fail: no region `Pointing`.

### Implementation

- [ ] T020 [US5] Create `crates/finder/web/src/components/Pointing.tsx` with `Pointing` and
  `FieldLine` (FR-009, FR-010); in `crates/finder/web/src/App.tsx`, render `Pointing` with no
  target where the chart header and the roster stood, holding US3's waiting block while
  nothing is charted (with a target the line stays after the target block), and `FieldLine`
  after the chart. Edit
  `crates/finder/web/src/App.target.test.tsx` as owner approval 6 gives it. Then rebuild
  `crates/finder/web/dist`.
- [ ] T021 [US5] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-009, FR-010; US5-S1, US5-S2, US5-S3 and US5-S4).

## Phase 8: User Story 6 - More holds the chart header, the field list and the live photo (Priority: P2)

### Tests first

- [ ] T022 [US6] Create `crates/finder/web/src/components/ObserveMore.test.tsx` with US6-S1,
  US6-S2 and US6-S3. Before T023 they fail: no button `More`.

### Implementation

- [ ] T023 [US6] Create `crates/finder/web/src/components/ObserveMore.tsx` (FR-011): the
  button `More` and, while open, the region `More` with the chart header (level 2, its
  threshold the session's `camera_settings.sigma`, else 8, its `stale` App's `showLive && stale` as
  `crates/finder/web/src/App.tsx:229` passes it today, and no `Try again`), the field
  list drawn `live` (as `crates/finder/web/src/App.tsx:282` draws it, so App.calm.test.tsx's
  `[data-named-stars]` line stays) and the live photo; in `crates/finder/web/src/App.tsx`, move the chart header (with a
  target), the field list and the live photo into More, last in `main`. Leave the turn and
  tilt in the target block and Track's readout in Track until US15. Edit
  `crates/finder/web/src/App.live.test.tsx`, `crates/finder/web/src/App.calm.test.tsx`,
  `crates/finder/web/src/App.rotation.test.tsx`, `crates/finder/web/src/App.target.test.tsx`,
  `crates/finder/web/e2e/simulate.spec.ts` and `crates/finder/web/e2e/goto.spec.ts` as owner
  approval 7 gives them from US6. Then rebuild `crates/finder/web/dist`.
- [ ] T024 [US6] Run the `lint` and `test` gates, `ChartHeader.test.tsx` unchanged among
  them, then commit the green story with `dist` (FR-011; US6-S1, US6-S2, US6-S3 and US6-S4).

## Phase 9: User Story 15 - More holds the turn and tilt and Track's readout (Priority: P2)

### Tests first

- [ ] T025 [US15] In `crates/finder/web/src/test/observe.ts`, add TRACKING as spec.md defines
  it; create `crates/finder/web/src/components/ObserveMoreTrack.test.tsx` with US15-S1.
  Before T026 it fails: More holds no turn words and no readout.

### Implementation

- [ ] T026 [US15] In `crates/finder/web/src/components/GuidanceBlock.tsx`, export `TurnTilt({
  session, stale })`, drawing the turn and tilt exactly when today's block draws them, stop
  drawing them in the block, and render `TrackControl` with `readout={false}`; in
  `crates/finder/web/src/components/TrackControl.tsx`, export `TrackReadout` and the optional
  `readout` (FR-012); in `crates/finder/web/src/components/ObserveMore.tsx`, take `session`
  (it has `stale` from T023) and draw `TurnTilt` and `TrackReadout` after the chart header (FR-032); in
  `crates/finder/web/src/App.tsx`, pass it. Edit `crates/finder/web/src/App.live.test.tsx`,
  `crates/finder/web/src/components/ImagingCameraSection.test.tsx`,
  `crates/finder/web/src/components/GuidanceBlock.test.tsx`,
  `crates/finder/web/src/components/GuidancePush.test.tsx`,
  `crates/finder/web/src/components/TrackControl.test.tsx`,
  `crates/finder/web/e2e/simulate.spec.ts` and `crates/finder/web/e2e/tracking.spec.ts` as
  owner approval 7 gives them from US15. Then rebuild `crates/finder/web/dist`.
- [ ] T027 [US15] Run the `lint` and `test` gates, `TrackPush.test.tsx` and
  `ObserveMore.test.tsx` unchanged among them, then commit the green story with `dist`
  (FR-012, FR-032; US15-S1 and US15-S2).

## Phase 10: User Story 7 - The target line says what the target is, or why it cannot be pointed at (Priority: P1)

### Tests first

- [ ] T028 [US7] In `crates/finder/web/src/test/observe.ts`, add the guidances BELOW, LOW,
  NEVER, SUN and NOSITE and the event times as spec.md defines them; create
  `crates/finder/web/src/components/ObserveTarget.test.tsx` with US7-S1, US7-S2 and US7-S3.
  Before T029 they fail: the region is named `Target <messier ?? id> · <common names>` (for M42,
  `Target M42 · Great Orion Nebula, Orion Nebula`, `crates/finder/web/src/components/GuidanceBlock.tsx:33-37`), not US7-S1's
  exact `Target M42`, and the status words differ.

### Implementation

- [ ] T029 [US7] Rewrite `crates/finder/web/src/components/GuidanceBlock.tsx` as the target
  line (FR-013, FR-014): the region `Target <name>`, the level-1 heading, the kind line, and
  the status words of every status but `pointable`, keeping the push rounding, the age
  wording, `EventTimes` and the classes plan.md § Components names; a `pointable` status
  keeps today's words, less the turn and tilt, until US16; leave its GoTo, Track, Nudge and
  MCP note where they are until US8. Edit
  `crates/finder/web/src/components/GuidanceBlock.test.tsx` as owner approval 8 gives it
  from US7. Then rebuild `crates/finder/web/dist`.
- [ ] T030 [US7] Run the `lint` and `test` gates, `McpNote.test.tsx`,
  `MountSkyBanner.test.tsx` and `GuidancePush.test.tsx` (as US15 left it) unchanged among
  them, then commit the green story with `dist` (FR-013, FR-014; US7-S1, US7-S2, US7-S3 and
  US7-S4).

## Phase 11: User Story 16 - The target line says where to push, or that you are on it (Priority: P1)

### Tests first

- [ ] T031 [US16] In `crates/finder/web/src/test/observe.ts`, add the guidances ON and BARE as
  spec.md defines them; create `crates/finder/web/src/components/ObservePush.test.tsx` with
  US16-S1, US16-S2, US16-S3 and US16-S4. Before T032 they fail: no `On target`, the away and
  age words are apart, and an upload's pointing gives push words.

### Implementation

- [ ] T032 [US16] In `crates/finder/web/src/components/GuidanceBlock.tsx`, the `pointable`
  status as FR-033 says: the push words, `On target` once both axes round to zero (decision
  4), the away-and-age line, and `Waiting for a live solve.` with no live pointing; a
  pointing whose `source` is `upload` counts as none there and in `TurnTilt`. Edit
  `crates/finder/web/src/components/GuidanceBlock.test.tsx` and
  `crates/finder/web/src/components/GuidancePush.test.tsx` as owner approval 8 gives them
  from US16. Then rebuild `crates/finder/web/dist`.
- [ ] T033 [US16] Run the `lint` and `test` gates, `McpNote.test.tsx`,
  `MountSkyBanner.test.tsx` and `ObserveTarget.test.tsx` unchanged among them, then commit
  the green story with `dist` (FR-033; US16-S1, US16-S2, US16-S3, US16-S4 and US16-S5).

## Phase 12: User Story 8 - GoTo names its target, after Track's line (Priority: P1)

### Tests first

- [ ] T034 [US8] In `crates/finder/web/src/test/observe.ts`, add SATURN as spec.md defines
  it; create `crates/finder/web/src/components/ObserveActions.test.tsx` with US8-S1 and
  US8-S2. Before T035 they fail: the button is `GoTo`.

### Implementation

- [ ] T035 [US8] In `crates/finder/web/src/components/GoToControl.tsx`, the optional `label`;
  in `crates/finder/web/src/components/GuidanceBlock.tsx`, after the status Track's control
  (moved before the actions row; today's block draws GoTo first), then the actions row (`GoTo <name>` alone, whatever `goto` holds: `GoTo
  again` is US18's, FR-022; `or push the tube there`; the Track-is-on line), today's Nudge
  block, and the MCP note, in FR-015 and FR-017's order (the boards'). Edit
  `crates/finder/web/src/components/StopButton.test.tsx`,
  `crates/finder/web/src/components/StopTrack.test.tsx`,
  `crates/finder/web/src/components/GoToControl.test.tsx`,
  `crates/finder/web/e2e/mcp.spec.ts` and `crates/finder/web/e2e/goto.spec.ts` as owner
  approval 9 gives them from US8. Then rebuild `crates/finder/web/dist`.
- [ ] T036 [US8] Run the `lint` and `test` gates, `TrackPush.test.tsx`,
  `NudgeBlock.test.tsx` and `e2e/nudge.spec.ts` unchanged among them, then commit the green
  story with `dist` (FR-015, FR-017; US8-S1, US8-S2 and US8-S3).

## Phase 13: User Story 17 - Nudge, the next target and the rows (Priority: P1)

### Tests first

- [ ] T037 [US17] In `crates/finder/web/src/test/observe.ts`, add PUSHED as spec.md defines
  it; create `crates/finder/web/src/components/ObserveNext.test.tsx` with US17-S1, US17-S2,
  US17-S3, US17-S4 and US17-S5. Before T038 they fail: no button `Nudge` and no `Next
  target`.

### Implementation

- [ ] T038 [US17] In `crates/finder/web/src/components/TrackControl.tsx`, export
  `recenterOffered`; in `crates/finder/web/src/components/NextTargets.tsx`, the optional
  `rowAction`; in `crates/finder/web/src/components/GuidanceBlock.tsx`, `Next target` and the
  `Nudge` button in the actions row (no `Nudge` while Recenter is offered) and the Nudge
  block only while open (FR-016); in `crates/finder/web/src/App.tsx`, the rows' GoTo or
  Choose and `Search every target` (FR-018, FR-019). Edit
  `crates/finder/web/src/components/NudgeBlock.test.tsx` and
  `crates/finder/web/e2e/nudge.spec.ts` as owner approval 9 gives them from US17. Then
  rebuild `crates/finder/web/dist`.
- [ ] T039 [US17] Run the `lint` and `test` gates, `NextTargets.test.tsx`,
  `TrackPush.test.tsx` and `ObserveActions.test.tsx` unchanged among them, then commit the
  green story with `dist` (FR-016, FR-018, FR-019; US17-S1 to US17-S6).

## Phase 14: User Story 9 - The console names a GoTo's target (Priority: P1)

### Tests first

- [ ] T040 [US9] Create `crates/finder/tests/motion/goto/target.rs` with US9-S1, adding `mod
  target;` to `crates/finder/tests/motion/goto/mod.rs`. Before T041 it fails: no progress
  names its target, and a change of target clears nothing.

### Implementation

- [ ] T041 [US9] In `crates/finder/src/goto.rs`, the progress's `target_id` (the started
  target's id, none for a second sync, serialized only when present) and `forget_finished`
  (a finished progress that has a `target_id` only; a second sync's is kept); in
  `crates/finder/src/api.rs`, `edit_session` calls it when the edit changes the target's id;
  in `crates/finder/README.md`, the two sentences owner approval 11 gives (FR-030, plan.md
  § The console); edit `crates/finder/tests/console/model_docs.rs` as owner approval 11 gives
  it. In `crates/finder/web/src/api.ts`, `GoToDestination`, `CountedPointing` and the optional
  fields with `target_id` (plan.md § api.ts): types only, so `dist` builds as it is.
- [ ] T042 [US9] Run the `lint` and `test` gates, every other Rust test unchanged among them,
  then commit the green story (FR-030; US9-S1 and US9-S2).

## Phase 15: User Story 18 - The GoTo card shows the slew and where it landed (Priority: P1)

### Tests first

- [ ] T043 [US18] In `crates/finder/web/src/test/observe.ts`, add SLEW, CORRECT, DONE,
  STOPPED, HALTED and the second sync as spec.md defines them (every GoTo with
  `"target_id":"NGC 1976"`, the second sync with none); create
  `crates/finder/web/src/components/GoToCard.test.tsx` with US18-S1, US18-S2, US18-S3 and
  US18-S4. Before T044 they fail: no region `GoTo`.

### Implementation

- [ ] T044 [US18] Create `crates/finder/web/src/components/GoToCard.tsx` with `GoToCard`,
  `observeGoTo` and `progressText`, moved from
  `crates/finder/web/src/components/GoToControl.tsx` with its `role="status"` line (FR-020,
  FR-023); in `crates/finder/web/src/components/GuidanceBlock.tsx`, the card while Observe's
  GoTo runs or has stopped, no `GoTo <name>` while it runs, and the progress line after the
  status and `GoTo again` once done (FR-022). Edit
  `crates/finder/web/src/components/GoToControl.test.tsx` and
  `crates/finder/web/e2e/goto.spec.ts` as owner approval 10 gives them. Then rebuild
  `crates/finder/web/dist`.
- [ ] T045 [US18] Run the `lint` and `test` gates, `ObserveActions.test.tsx` and
  `ObserveNext.test.tsx` unchanged among them, then commit the green story with `dist`
  (FR-020, FR-022, FR-023; US18-S1 to US18-S5).

## Phase 16: User Story 19 - While a GoTo runs: Cancel, the corrections and the chart's pause (Priority: P1)

### Tests first

- [ ] T046 [US19] Create `crates/finder/web/src/components/GoToRunning.test.tsx` with
  US19-S1, US19-S2 and US19-S3. Before T047 they fail: no button `Cancel GoTo`, no list `GoTo
  corrections`, and the chart shows while the mount slews.

### Implementation

- [ ] T047 [US19] In `crates/finder/web/src/components/GoToCard.tsx`, `Cancel GoTo` while it
  runs (FR-034), a `corrections` prop the card draws as the list, and the exported hook
  `useCorrections` (FR-021); in `crates/finder/web/src/components/GuidanceBlock.tsx`, call
  `useCorrections` (the block stays mounted when the card unmounts at done), hand the list to
  the card, and draw it after the done line; in
  `crates/finder/web/src/App.tsx`, the slewing line in the chart's place while Observe's
  GoTo slews (FR-024). Then rebuild `crates/finder/web/dist`.
- [ ] T048 [US19] Run the `lint` and `test` gates, `GoToCard.test.tsx` and
  `GoToControl.test.tsx` unchanged among them, then commit the green story with `dist`
  (FR-021, FR-024, FR-034; US19-S1, US19-S2 and US19-S3).

## Phase 17: User Story 10 - A banner says what an MCP client did (Priority: P2)

### Tests first

- [ ] T049 [US10] In `crates/finder/web/src/test/observe.ts`, add A1, A2, A3 and A4 as
  spec.md defines them; create `crates/finder/web/src/components/ActivityBanner.test.tsx` with
  US10-S1, US10-S2, US10-S3 and US10-S4. Before T050 they fail: no region `MCP activity`.

### Implementation

- [ ] T050 [US10] In `crates/finder/web/src/api.ts`, `ActivityEntry` and `getActivity`; create
  `crates/finder/web/src/useActivity.ts` and
  `crates/finder/web/src/components/ActivityBanner.tsx` (FR-025, FR-026); in
  `crates/finder/web/src/App.tsx`, the hook once and the banner after `MountSkyBanner`, at every
  path and kind. Then rebuild `crates/finder/web/dist`.
- [ ] T051 [US10] Run the `lint` and `test` gates, `McpSection.test.tsx`, `McpNote.test.tsx`
  and `StopButton.test.tsx` unchanged among them, then commit the green story with `dist`
  (FR-025, FR-026; US10-S1, US10-S2, US10-S3 and US10-S4).

## Phase 18: User Story 11 - Observe fits the phone's first screen, the laptop's two columns and the night (Priority: P2)

### Tests first

- [ ] T052 [US11] In `crates/finder/web/playwright.config.ts`, add `"**/observe-*.spec.ts"` to
  the `simulate` project's `testMatch` and the `default` project's `testIgnore` (owner
  approval 1); create `crates/finder/web/e2e/observe.ts`, importing `offRed` and `fits` from
  063's `crates/finder/web/e2e/frame.ts` and exporting `aim`, `aimByTrack` and `afterAim`
  (plan.md § Playwright), and `crates/finder/web/e2e/observe-page.spec.ts` with US11-S1,
  US11-S2, US11-S3, US11-S4, US11-S5 and US11-S6. Before T053 US11-S3 fails: the chart is not
  beside the target region.

### Implementation

- [ ] T053 [US11] In `crates/finder/web/src/App.tsx`, `main`'s grid from 64rem with the chart
  column right and sticky, the document order unchanged, and what FR-028's first screen
  needs. Then rebuild `crates/finder/web/dist`.
- [ ] T054 [US11] Run the `lint` and `test` gates, the page's browser tests among them, then
  commit the green story with `dist` (FR-027, FR-028; US11-S1, US11-S2, US11-S3, US11-S4,
  US11-S5 and US11-S6).

## Phase 19: User Story 12 - The design notes name Observe and Testing (Priority: P3)

### Tests first

- [ ] T055 [US12] Create `crates/finder/web/src/observeWords.test.ts` with US12-S1. Before
  T056 it fails: no `### Observe page — built`.

### Implementation

- [ ] T056 [US12] In `DESIGN.md`, `.impeccable/design.json` and
  `.impeccable/surfaces/crates-finder-web-src-app-tsx.md`, the words owner approval 2 gives
  (FR-029): the three built sections and entries, and the survey view, the first-run card and
  the frame chip gone from the sections that name them; keep 063's FR-036 headings and
  phrases (063 US8) and 063 FR-047's nine placings with none of their six old phrases
  (063 US25; the Guidance block section keeps `` links to `/start` ``), the night-picture
  sentence, the design entries 063 FR-044 words (063 US15) and `Top Bar`'s `site chip while no
  session kind is set`.
- [ ] T057 [US12] Run the `lint` and `test` gates, `nightPicture.test.ts`,
  `ImagingRunBlock.test.tsx` and 063's `frameWords.test.ts`, `designPlaces.test.ts` and
  `designFile.test.ts`
  unchanged among them, then commit the green story (FR-029; US12-S1).

## Execution Order

```text
US1 -> US2 -> US3 -> US13 -> US4 -> US14 -> US5 -> US6 -> US15 -> US7 -> US16 -> US8 -> US17
-> US9 -> US18 -> US19 -> US10 -> US11 -> US12
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **US2** starts once US1 has merged: its rig adds to US1's.
- **US3** starts once US2 has merged: Testing (US1) holds the sample and the uploads before
  the first-run card leaves, and the survey (US2) is gone before `console.spec.ts`'s tests
  move.
- **US13** starts once US3 has merged: the first-run card, whose `Open your own frame` opened
  App's picker, is gone before the picker leaves.
- **US4** starts once US13 has merged: Testing takes the restore after the picker has left
  `/`.
- **US14** starts once US4 has merged: `/` stops restoring once Testing restores, so the
  browser tests US4 moved never lose their frame.
- **US5** starts once US14 has merged: `Pointing` reads only the live report.
- **US6** starts once US5 has merged: More takes the chart header from where US5 left it.
- **US15** starts once US6 has merged: the turn and tilt and Track's readout join US6's More.
- **US7** starts once US15 has merged: the turn and tilt have left the target block.
- **US16** starts once US7 has merged: the `pointable` status joins US7's target line.
- **US8** starts once US16 has merged: the actions follow the finished status.
- **US17** starts once US8 has merged: Nudge, `Next target` and the rows join US8's actions.
- **US9** starts once US17 has merged: the server names a GoTo's target before the card
  reads it.
- **US18** starts once US9 has merged: the card shows only Observe's GoTo, which needs
  `target_id`; it hides US8's GoTo button while a GoTo runs.
- **US19** starts once US18 has merged: `Cancel GoTo` and the corrections join US18's card.
- **US10** starts once US19 has merged: it adds to the same rig and `api.ts`.
- **US11** starts once US10 has merged: the browser tests measure the finished page, the
  banner among it.
- **US12** starts once US11 has merged: the words describe the finished page.
- **`[P]`** marks nothing here: each story's implementation follows its tests, and almost
  every story writes `App.tsx`, `GuidanceBlock.tsx`, the rig or `dist`.
