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
- 063's shapes as landed: `session_kind` through `useSession` (063 FR-039, its US9), `/`
  opening Observe only with a kind and, at a page load, only once the checklist's
  `solving_at` is in (063 FR-042, FR-043 and FR-045, its US13, US14 and US16),
  `src/test/frame.ts`'s V, I and N and the `kind-simulate` project with its wait for
  `solving_at` (its US17), the `default` and `session` helpers' press of the bar's `Observe`
  (its US13), and 063's edits of the tests 069 edits again (`FreshTab.test.tsx` and
  `PageFirstRead.test.tsx` among them): not yet;
- 062's `GET /api/activity` and `session_kind`, and 067's `goto.destination` and
  `mount.counted`, read on landed code and matching the cited shapes: 067 met at 4ad34e7c; 062
  landed at 39663cc2, read at the re-anchor;
- the owner decisions in spec.md are answered: met (1, 2, 3, 7, 8 and 9 on 2026-12-02; 4, 5,
  6 and 10 on 2026-12-03); the approvals are given by the flip;
- a cynical review, then probe builds of US2, US4, US7, US9 (about 23 KB), US10 and US11 from
  this text, folded: review rounds 1 and 2 folded 2026-12-03, probes not yet;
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
  build` and commits it.
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 1 - Tools tests the solver on a sample or a picture of your own (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/web/src/test/observe.ts` with the Observe rig
  (`observe`, `LiveSource`, `setSession`, the kept requests, every default answer spec.md's
  definitions give, `GET /api/setup` answered with V, I or N imported from 063's
  `crates/finder/web/src/test/frame.ts` (its US17; never edited here) by the session's kind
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
  test, from 063's US9 text), `crates/finder/web/src/components/PagePaths.test.tsx` (063's
  US9-S2), `crates/finder/web/src/components/PageFirstRead.test.tsx` (063's US18-S1 and
  US18-S2), `crates/finder/web/src/components/SettingsPage.test.tsx` (063's US7-S2),
  `crates/finder/web/src/components/FreshTab.test.tsx` (063's US13-S2 to S6, every read and
  every absence of `Chart a frame`), `crates/finder/web/e2e/console.spec.ts` (its
  device-frame test loading `/tools` itself, while `open` keeps 063's press of the bar's
  `Observe` until US4) and `crates/finder/web/e2e/live-off.spec.ts` (the read after 063's
  press) as owner approval 4 gives them from US3. Then rebuild `crates/finder/web/dist`.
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
  `crates/finder/web/src/components/SiteOnStart.test.tsx` (063's US11-S1),
  `crates/finder/web/src/components/PageFirstRead.test.tsx` (063's US18-S3, removed) and
  `crates/finder/web/e2e/console.spec.ts` (the night test's picker step, from `/tools`) as
  owner approval 4 gives them from US13, each from 063's text. Then rebuild
  `crates/finder/web/dist`.
- [ ] T012 [US13] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-006; US13-S1 and US13-S2).

## Phase 5: User Story 4 - Observe charts only what the finder camera sees (Priority: P1)

### Tests first

- [ ] T013 [US4] Create `crates/finder/web/src/components/ObserveLive.test.tsx` with US4-S1,
  US4-S2 and US4-S3. Before T014 US4-S1 and US4-S2 fail: `/` solves the stored sample and
  Tools does not.

### Implementation

- [ ] T014 [US4] In `crates/finder/web/src/App.tsx`, remove the solve state, the restore,
  the live-against-upload preference and the error note, so Observe charts only the live
  report, its header's threshold the session's `camera_settings.sigma`, else 8 (FR-008,
  plan.md § App); in `crates/finder/web/src/components/TestingSection.tsx`,
  restore the stored sample when it mounts. Edit `crates/finder/web/src/App.test.tsx`,
  `crates/finder/web/src/components/SetupPage.test.tsx`,
  `crates/finder/web/src/App.target.test.tsx`,
  `crates/finder/web/src/components/SiteOnStart.test.tsx`,
  `crates/finder/web/e2e/console.spec.ts`, `crates/finder/web/e2e/night-legibility.spec.ts`
  and `crates/finder/web/e2e/session.spec.ts` as owner approval 5 gives them (both `open`
  helpers load `/tools` with no press of the bar's `Observe`; the offline test and the
  session laptop press it after `goto("/")`). Then rebuild `crates/finder/web/dist`.
- [ ] T015 [US4] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-008; US4-S1, US4-S2, US4-S3 and US4-S4).

## Phase 6: User Story 5 - Observe says where the finder camera points (Priority: P1)

### Tests first

- [ ] T016 [US5] In `crates/finder/web/src/test/observe.ts`, add `unsolved` and `aimed` with
  PUSH as spec.md defines them; create
  `crates/finder/web/src/components/ObservePointing.test.tsx` with US5-S1, US5-S2, US5-S3 and
  US5-S4. Before T017 they fail: no region `Pointing`.

### Implementation

- [ ] T017 [US5] Create `crates/finder/web/src/components/Pointing.tsx` with `Pointing` and
  `FieldLine` (FR-009, FR-010); in `crates/finder/web/src/App.tsx`, render `Pointing` with no
  target where the chart header and the roster stood, holding US3's waiting block while
  nothing is charted (with a target the line stays after the target block), and `FieldLine`
  after the chart. Edit
  `crates/finder/web/src/App.target.test.tsx` as owner approval 6 gives it. Then rebuild
  `crates/finder/web/dist`.
- [ ] T018 [US5] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-009, FR-010; US5-S1, US5-S2, US5-S3 and US5-S4).

## Phase 7: User Story 6 - More holds the numbers and the extras (Priority: P2)

### Tests first

- [ ] T019 [US6] In `crates/finder/web/src/test/observe.ts`, add TRACKING as spec.md defines
  it; create `crates/finder/web/src/components/ObserveMore.test.tsx` with US6-S1, US6-S2 and
  US6-S3. Before T020 they fail: no button `More`.

### Implementation

- [ ] T020 [US6] Create `crates/finder/web/src/components/ObserveMore.tsx` (FR-011), its
  header's threshold the session's `camera_settings.sigma`, else 8, and no `Try again`; in
  `crates/finder/web/src/components/GuidanceBlock.tsx`, export `TurnTilt({ session, stale })`,
  drawing the turn and tilt exactly when today's block draws them, stop drawing them in the
  block, and render `TrackControl` with `readout={false}`; in `crates/finder/web/src/components/TrackControl.tsx`, export
  `TrackReadout` and the optional `readout` (FR-012); in `crates/finder/web/src/App.tsx`, move
  the chart header (with a target), the field list, the live photo, the turn and tilt and
  Track's readout into More, last in `main`. Edit
  `crates/finder/web/src/App.live.test.tsx`, `crates/finder/web/src/App.calm.test.tsx`,
  `crates/finder/web/src/App.rotation.test.tsx`, `crates/finder/web/src/App.target.test.tsx`,
  `crates/finder/web/src/components/ImagingCameraSection.test.tsx`,
  `crates/finder/web/src/components/GuidanceBlock.test.tsx`,
  `crates/finder/web/src/components/GuidancePush.test.tsx`,
  `crates/finder/web/src/components/TrackControl.test.tsx`,
  `crates/finder/web/e2e/simulate.spec.ts`, `crates/finder/web/e2e/tracking.spec.ts` and
  `crates/finder/web/e2e/goto.spec.ts` as owner approval 7 gives them. Then rebuild
  `crates/finder/web/dist`.
- [ ] T021 [US6] Run the `lint` and `test` gates, `ChartHeader.test.tsx` and
  `TrackPush.test.tsx` unchanged among them, then commit the green story with `dist`
  (FR-011, FR-012; US6-S1, US6-S2, US6-S3 and US6-S4).

## Phase 8: User Story 7 - The target line says what the target is and where to push (Priority: P1)

### Tests first

- [ ] T022 [US7] In `crates/finder/web/src/test/observe.ts`, add the guidances ON, BELOW, LOW, NEVER, SUN, NOSITE and BARE and the event times as spec.md defines
  them; create `crates/finder/web/src/components/ObserveTarget.test.tsx` with US7-S1, US7-S2,
  US7-S3, US7-S4, US7-S5 and US7-S6. Before T023 they fail: the region is named `Target` with
  no name, the status words differ, and an upload's pointing gives push words.

### Implementation

- [ ] T023 [US7] Rewrite `crates/finder/web/src/components/GuidanceBlock.tsx` as the target
  line (FR-013, FR-014): the region `Target <name>`, the level-1 heading, the kind line, and
  the status words, keeping the push rounding, the age wording and `EventTimes`; a pointing
  whose `source` is `upload` counts as none there and in `TurnTilt` (FR-014); leave its
  GoTo, Track, Nudge and MCP note where they are until US8. Edit
  `crates/finder/web/src/components/GuidanceBlock.test.tsx` and
  `crates/finder/web/src/components/GuidancePush.test.tsx` as owner approval 8 gives them.
  Then rebuild `crates/finder/web/dist`.
- [ ] T024 [US7] Run the `lint` and `test` gates, `McpNote.test.tsx` and
  `MountSkyBanner.test.tsx` unchanged among them, then commit the green story with `dist`
  (FR-013, FR-014; US7-S1, US7-S2, US7-S3, US7-S4, US7-S5, US7-S6 and US7-S7).

## Phase 9: User Story 8 - What to do next: GoTo, Track, Nudge and the rows (Priority: P1)

### Tests first

- [ ] T025 [US8] In `crates/finder/web/src/test/observe.ts`, add PUSHED and SATURN as
  spec.md defines them; create `crates/finder/web/src/components/ObserveActions.test.tsx` with
  US8-S1, US8-S2, US8-S3, US8-S4, US8-S5 and US8-S6. Before T026 they fail: the button is
  `GoTo`, and no button `Nudge`.

### Implementation

- [ ] T026 [US8] In `crates/finder/web/src/components/GoToControl.tsx`, the optional `label`;
  in `crates/finder/web/src/components/TrackControl.tsx`, export `recenterOffered`; in
  `crates/finder/web/src/components/NextTargets.tsx`, the optional `rowAction`; in
  `crates/finder/web/src/components/GuidanceBlock.tsx`, after the status Track's control
  where it is, then the actions row (`GoTo <name>` alone, whatever `goto` holds: `GoTo
  again` is US9's, FR-022), the `Nudge` button and its block, and the
  MCP note, in FR-015 to FR-017's order (the boards'); in
  `crates/finder/web/src/App.tsx`, the rows' GoTo or Choose and `Search every target`
  (FR-018, FR-019). Edit `crates/finder/web/src/components/StopButton.test.tsx`,
  `crates/finder/web/src/components/StopTrack.test.tsx`,
  `crates/finder/web/src/components/GoToControl.test.tsx`,
  `crates/finder/web/src/components/NudgeBlock.test.tsx`,
  `crates/finder/web/e2e/mcp.spec.ts`, `crates/finder/web/e2e/goto.spec.ts` and
  `crates/finder/web/e2e/nudge.spec.ts` as owner approval 9 gives them. Then rebuild
  `crates/finder/web/dist`.
- [ ] T027 [US8] Run the `lint` and `test` gates, `NextTargets.test.tsx` and
  `TrackPush.test.tsx` unchanged among them, then commit the green story with `dist` (FR-015
  to FR-019; US8-S1, US8-S2, US8-S3, US8-S4, US8-S5, US8-S6 and US8-S7).

## Phase 10: User Story 9 - The GoTo card shows the slew live and where it landed (Priority: P1)

### Tests first

- [ ] T028 [US9] In `crates/finder/web/src/test/observe.ts`, add SLEW, CORRECT, DONE,
  STOPPED, HALTED and the second sync as spec.md defines them (every GoTo with
  `"target_id":"NGC 1976"`, the second sync with none); create
  `crates/finder/web/src/components/GoToCard.test.tsx` with US9-S1, US9-S2, US9-S3, US9-S4
  and US9-S5, and `crates/finder/tests/motion/goto/target.rs` with US9-S6, adding `mod
  target;` to `crates/finder/tests/motion/goto/mod.rs`. Before T029 they fail: no region
  `GoTo`, no progress names its target, and a change of target clears nothing.

### Implementation

- [ ] T029 [US9] In `crates/finder/src/goto.rs`, the progress's `target_id` (the started
  target's id, none for a second sync, serialized only when present) and `forget_finished`
  (a finished progress that has a `target_id` only; a second sync's is kept); in
  `crates/finder/src/api.rs`, `edit_session` calls it when the edit changes the target's id;
  in `crates/finder/README.md`, both (FR-030, plan.md § The
  console); edit `crates/finder/tests/console/model_docs.rs` as owner approval 11 gives it.
  In `crates/finder/web/src/api.ts`, `GoToDestination`, `CountedPointing` and the optional
  fields with `target_id` (plan.md § api.ts); create
  `crates/finder/web/src/components/GoToCard.tsx` with `GoToCard`, `observeGoTo`,
  `useCorrections` and `progressText`, moved from
  `crates/finder/web/src/components/GoToControl.tsx` with its `role="status"` line (FR-020 to
  FR-023); in `crates/finder/web/src/components/GuidanceBlock.tsx`, the card while Observe's
  GoTo runs or has stopped, the progress line, the corrections and `GoTo again` once done;
  in `crates/finder/web/src/App.tsx`, the slewing line in the chart's place while Observe's
  GoTo slews (FR-024). Edit `crates/finder/web/src/components/GoToControl.test.tsx` and
  `crates/finder/web/e2e/goto.spec.ts` as owner approval 10 gives them. Then rebuild
  `crates/finder/web/dist`.
- [ ] T030 [US9] Run the `lint` and `test` gates, every other Rust test unchanged among them,
  then commit the green story with `dist` (FR-020 to FR-024, FR-030; US9-S1, US9-S2, US9-S3,
  US9-S4, US9-S5, US9-S6 and US9-S7).

## Phase 11: User Story 10 - A banner says what an MCP client did (Priority: P2)

### Tests first

- [ ] T031 [US10] In `crates/finder/web/src/test/observe.ts`, add A1, A2, A3 and A4 as
  spec.md defines them; create `crates/finder/web/src/components/ActivityBanner.test.tsx` with
  US10-S1, US10-S2, US10-S3 and US10-S4. Before T032 they fail: no region `MCP activity`.

### Implementation

- [ ] T032 [US10] In `crates/finder/web/src/api.ts`, `ActivityEntry` and `getActivity`; create
  `crates/finder/web/src/useActivity.ts` and
  `crates/finder/web/src/components/ActivityBanner.tsx` (FR-025, FR-026); in
  `crates/finder/web/src/App.tsx`, the hook once and the banner after `MountSkyBanner`, at every
  path and kind. Then rebuild `crates/finder/web/dist`.
- [ ] T033 [US10] Run the `lint` and `test` gates, `McpSection.test.tsx`, `McpNote.test.tsx`
  and `StopButton.test.tsx` unchanged among them, then commit the green story with `dist`
  (FR-025, FR-026; US10-S1, US10-S2, US10-S3 and US10-S4).

## Phase 12: User Story 11 - Observe fits the phone's first screen, the laptop's two columns and the night (Priority: P2)

### Tests first

- [ ] T034 [US11] In `crates/finder/web/playwright.config.ts`, add `"**/observe-*.spec.ts"` to
  the `simulate` project's `testMatch` and the `default` project's `testIgnore` (owner
  approval 1); create `crates/finder/web/e2e/observe.ts`, importing `offRed` and `fits` from
  063's `crates/finder/web/e2e/frame.ts` and exporting `aim`, `aimByTrack` and `afterAim`
  (plan.md § Playwright), and `crates/finder/web/e2e/observe-page.spec.ts` with US11-S1,
  US11-S2, US11-S3, US11-S4, US11-S5 and US11-S6. Before T035 US11-S3 fails: the chart is not
  beside the target region.

### Implementation

- [ ] T035 [US11] In `crates/finder/web/src/App.tsx`, `main`'s grid from 64rem with the chart
  column right and sticky, the document order unchanged, and what FR-028's first screen
  needs. Then rebuild `crates/finder/web/dist`.
- [ ] T036 [US11] Run the `lint` and `test` gates, the page's browser tests among them, then
  commit the green story with `dist` (FR-027, FR-028; US11-S1, US11-S2, US11-S3, US11-S4,
  US11-S5 and US11-S6).

## Phase 13: User Story 12 - The design notes name Observe and Testing (Priority: P3)

### Tests first

- [ ] T037 [US12] Create `crates/finder/web/src/observeWords.test.ts` with US12-S1. Before
  T038 it fails: no `### Observe page — built`.

### Implementation

- [ ] T038 [US12] In `DESIGN.md`, `.impeccable/design.json` and
  `.impeccable/surfaces/crates-finder-web-src-app-tsx.md`, the words owner approval 2 gives
  (FR-029): the three built sections and entries, and the survey view, the first-run card and
  the frame chip gone from the sections that name them; keep 063's FR-036 headings and
  phrases (its US8) and FR-047's nine placings with none of their six old phrases (its
  US25; the Guidance block section keeps `` links to `/start` ``), the night-picture
  sentence, the design entries FR-044 words (its US15) and `Top Bar`'s `site chip while no
  session kind is set`.
- [ ] T039 [US12] Run the `lint` and `test` gates, `nightPicture.test.ts`,
  `ImagingRunBlock.test.tsx` and 063's `frameWords.test.ts`, `designPlaces.test.ts` and
  `designFile.test.ts`
  unchanged among them, then commit the green story (FR-029; US12-S1).

## Execution Order

```text
US1 -> US2 -> US3 -> US13 -> US4 -> US5 -> US6 -> US7 -> US8 -> US9 -> US10 -> US11 -> US12
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **US2** starts once US1 has merged: its rig adds to US1's.
- **US3** starts once US2 has merged: Testing (US1) holds the sample and the uploads before
  the first-run card leaves, and the survey (US2) is gone before `console.spec.ts`'s tests
  move.
- **US13** starts once US3 has merged: the first-run card, whose `Open your own frame` opened
  App's picker, is gone before the picker leaves.
- **US4** starts once US13 has merged: the restore moves after the picker has left `/`.
- **US5** starts once US4 has merged: `Pointing` reads only the live report.
- **US6** starts once US5 has merged: More takes the chart header from where US5 left it.
- **US7** starts once US6 has merged: the turn and tilt have left the target block.
- **US8** starts once US7 has merged: the actions join US7's target line.
- **US9** starts once US8 has merged: the card hides US8's GoTo buttons while a GoTo runs.
- **US10** starts once US9 has merged: it adds to the same rig and `api.ts`.
- **US11** starts once US10 has merged: the browser tests measure the finished page, the
  banner among it.
- **US12** starts once US11 has merged: the words describe the finished page.
- **`[P]`** marks nothing here: each story's implementation follows its tests, and almost
  every story writes `App.tsx`, `GuidanceBlock.tsx`, the rig or `dist`.
