---
description: "Task list for 069-observe-shows-one-target-first: Observe Shows One Target First"
---

# Tasks: Observe Shows One Target First

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at 85ec36a1 (063 landed in full,
  its last story 063 US15 as 8e9f0ce1; 072 landed; #525, the page build out of git, merged as
  e468f856); the trio is re-anchored on that head, naming 063's stories as the last writers of
  the files it shares (plan.md § Refinement Record);
- 063's shapes as landed: `session_kind` through `useSession` (063 FR-039, 063 US9), `/`
  opening Observe only with a kind and, at a page load, only once the checklist's
  `solving_at` is in (063 FR-042, FR-043 and FR-045, 063 US13, 063 US14 and 063 US16),
  `src/test/frame.ts`'s V, I and N and the `kind-simulate` project with its wait for
  `solving_at` (063 US17), the `default` and `session` helpers' press of the bar's `Observe`
  (063 US13), 063 US6's phone (the card's trim, `Layers` and its menu, the 448 by 838 check),
  and 063's edits of the tests 069 edits again: met, read at 85ec36a1;
- 062's `GET /api/activity` and `session_kind`, 067's `goto.destination` and
  `mount.counted`, and 072's `track.here`, read on landed code and matching the cited shapes:
  met at 85ec36a1;
- the owner decisions in spec.md are answered: met (1, 2, 3, 7, 8 and 9 on 2026-12-02; 4, 5,
  6 and 10 on 2026-12-03; Track during a hold on 2026-12-04); the approvals are given by the
  flip;
- a cynical review, folded: rounds 1 and 2 on 2026-12-03, rounds 3 to 5 on 2026-12-04 and the
  fan-out's narrow review on 2026-12-05; no probe builds (the owner's rule of 2026-12-04);
- no operator-staged file is needed: met (every session and answer a test reads is written in
  the test or in its fixture module).

**Rules for every story:**
- Edit an existing test only as the owner approval your story's tasks name gives it, line by
  line, keeping each check where its subject still is (plan.md § Test impact, § Plan traps 6);
  remove a test case only where that approval says removed, and an import or helper only
  where that edit leaves it unused. Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any
  other existing test fails, stop and escalate with its exact output. A test file another
  story of this spec created is an existing test: no story writes it, and each story's tests
  go in a new file of its own.
- **Fixture modules.** `crates/finder/web/src/test/observe.ts` is US1's: the rig and the
  fixtures more than one story reads (K and its variants, M42, SAMPLES, `live`, `aimed`, PUSH
  and TRACKING). Each other story's fixtures go in a module of its own, which imports from
  `observe.ts`: `src/test/observeLive.ts` (US5), `src/test/observeTarget.ts` (US7, then US8,
  which merges after it), `src/test/observeGoTo.ts` (US18) and `src/test/observeActivity.ts`
  (US10); `crates/finder/web/e2e/observe.ts` is US11's. These modules are not test files: a
  story adds exports only to a module its tasks name, and changes none already there
  (plan.md § Plan traps 3).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates. No file under `crates/`
  outside `crates/finder/web/` is touched but US9's (`crates/finder/src/goto.rs`,
  `crates/finder/src/api.rs`, `crates/finder/README.md`,
  `crates/finder/tests/console/model_docs.rs`, `crates/finder/tests/motion/goto/mod.rs` and
  the new `crates/finder/tests/motion/goto/target.rs`); no npm package or crate is added;
  `package.json`, `package-lock.json`, `Cargo.toml`, `Cargo.lock`, `useSession.ts` and
  `useLive.ts` are never edited.
- **Stories build side by side** (spec.md § Work Graph). Several stories that share no merge
  edge write `crates/finder/web/src/App.tsx`, and a few share another file (the
  `concurrent_with` pairs). Keep such edits small and local: change only the lines your tasks
  name, add a block at the place your task names (never at the end of `main` or of the file
  as a default), and move no code your tasks do not name.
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
- The page's build, `crates/finder/web/dist`, is not in git (#525): no story writes or commits
  it. The `test` gate runs `npm ci` and `npm run build` first, and `npm run e2e` builds the
  page itself before the browser tests.
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 1 - Tools tests the solver on a sample or a picture of your own, and brings back the last sample (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/web/src/test/observe.ts` with the Observe rig
  (`observe`, `LiveSource`, `setSession`, the kept requests, every default answer spec.md's
  definitions give, `GET /api/setup` answered with V, I or N imported from 063's
  `crates/finder/web/src/test/frame.ts` (063 US17; never edited here) by the session's kind
  as it stands, and
  `GET /api/imaging` with `{"state":"off"}`), `TIME`, K, K without the kind, K without a mount,
  M42, SAMPLES, `live`, `aimed`, PUSH and TRACKING as spec.md defines them, and
  `crates/finder/web/src/components/TestingSection.test.tsx` with one test for each of US1-S1,
  US1-S2, US1-S3 and US1-S4. Before T003 they fail: no region `Testing`.
- [ ] T002 [US1] Create `crates/finder/web/src/components/TestingRestore.test.tsx` with
  US1-S5. Before T004 it fails: no heading `Orion` in the region `Testing` (App's own restore
  solves the stored sample but draws it only at `/`).

### Implementation

- [ ] T003 [US1] Create `crates/finder/web/src/components/TestingSection.tsx` (FR-001 to
  FR-003, plan.md § Components) taking the session, with its own solve, picker (non-modal
  while a mount is described, `keepTopBarActive`), chart (with the session), error note and
  health line, reusing `FramePicker`, `SampleGrid`, `useSolve`, `ChartHeader`, `FieldRoster`,
  `Chart`, `FieldList` and `healthLine`; move `ErrorNote` from
  `crates/finder/web/src/App.tsx` into it, exported, and import it in App from there; in
  `crates/finder/web/src/components/ChartHeader.tsx`, the optional `level` and an optional
  `onRetry`; in `crates/finder/web/src/components/ToolsPage.tsx`, render the section with the
  session after `Focus a camera`. Leave App's frame chip and picker as they are (US3).
- [ ] T004 [US1] In `crates/finder/web/src/components/TestingSection.tsx`, solve the stored
  sample (`finder.frame`) when it mounts (FR-031), as `crates/finder/web/src/App.tsx:143-147`
  does; App's own restore is left as it is (US5 removes it). Edit
  `crates/finder/web/e2e/console.spec.ts` (`open` loads `/tools` with no press of the bar's
  `Observe`; the phone test retitled and scrolled to Testing; the offline test presses
  `Observe` after `goto("/")` and waits for `Pages`' link `Observe` with `aria-current`
  `page`, then calls `open`; the device-frame test presses `Open your own frame` in the
  region `Testing` and sets the file input of the open dialog `Choose a frame`; the wide test
  removed),
  `crates/finder/web/e2e/night-legibility.spec.ts` (its helper loads `/tools`) and
  `crates/finder/web/e2e/observe-phone.spec.ts` (its `open` loads `/tools`, its checks read in
  the region `Testing`) as owner approval 5 gives them from US1.
- [ ] T005 [US1] Run the `lint` and `test` gates with every existing test but those T004 edits
  unchanged and green, `ToolsPage.test.tsx` and `FocusToolPage.test.tsx` among them, then
  commit the green story (FR-001 to FR-003, FR-031; US1-S1, US1-S2, US1-S3, US1-S4, US1-S5 and US1-S6).

## Phase 2: User Story 2 - The chart's stars stay put, and the survey leaves (Priority: P1)

### Tests first

- [ ] T006 [US2] Create `crates/finder/web/src/components/SteadyChart.test.tsx` with US2-S1,
  US2-S2 and US2-S3, reading `live` from `crates/finder/web/src/test/observe.ts`. Before T007
  US2-S1 and US2-S2 fail: no `circle.dot`.

### Implementation

- [ ] T007 [US2] In `crates/finder/web/src/components/Chart.tsx`, the group `g.star-dots`
  before the star marks, one `circle.dot` per catalog star with `data-dot` and the radius of
  FR-004; in `crates/finder/web/src/index.css`, its fill from the page's colour tokens. Remove
  `crates/finder/web/src/components/SurveyView.tsx` and
  `crates/finder/web/src/components/SurveyView.test.tsx`, the `Survey` icon from
  `crates/finder/web/src/components/Icons.tsx`, and the import and element from
  `crates/finder/web/src/App.tsx` (FR-005; those two lines only). Edit
  `crates/finder/web/src/offline.test.ts` and the offline test of
  `crates/finder/web/e2e/console.spec.ts` as owner approval 3 gives them.
- [ ] T008 [US2] Run the `lint` and `test` gates with every `Chart*.test.tsx`,
  `theme.test.ts` and every other existing test green, then commit the green story (FR-004,
  FR-005; US2-S1, US2-S2, US2-S3 and US2-S4).

## Phase 3: User Story 3 - The first-run card, the health line and the frame chip leave Observe (Priority: P1)

### Tests first

- [ ] T009 [US3] Create `crates/finder/web/src/components/ObserveWaiting.test.tsx` with
  US3-S1 (with and without a target) and US3-S2, and
  `crates/finder/web/src/components/NoFrameChip.test.tsx` with US3-S4. Before T010 they fail:
  the heading `Chart a frame` shows, there is no `Open Start`, and the button `Frames` shows.

### Implementation

- [ ] T010 [US3] In `crates/finder/web/src/App.tsx`, remove `FirstRun`, the footer and the
  health read, and render the waiting block of FR-007 where `FirstRun` stood: with no target
  the heading `Observe`, the line and `Open Start`; with a target the line and `Open Start`
  after the target block, and no heading of its own. In
  `crates/finder/web/src/components/TopBar.tsx`, remove the frame chip and its props (FR-006);
  in `crates/finder/web/src/App.tsx`, remove the picker and its state.
- [ ] T011 [US3] Edit, as owner approval 4 gives them, each from 063's text:
  `crates/finder/web/src/App.test.tsx` (its first test),
  `crates/finder/web/src/components/PagePaths.test.tsx` (063 US9-S2),
  `crates/finder/web/src/components/PageFirstRead.test.tsx` (063 US18-S1 and 063 US18-S2;
  063 US18-S3 removed), `crates/finder/web/src/components/SettingsPage.test.tsx` (063 US7-S2),
  `crates/finder/web/src/components/FreshTab.test.tsx` (063 US13, every read and every
  absence of `Chart a frame`), `crates/finder/web/src/components/PageBar.test.tsx` (063 US2-S3's
  `Observe` row), `crates/finder/web/src/components/SiteOnStart.test.tsx` (063 US11-S1),
  `crates/finder/web/src/App.calm.test.tsx`, `crates/finder/web/src/App.live.test.tsx`,
  `crates/finder/web/src/components/StopButton.test.tsx`,
  `crates/finder/web/src/components/ToolsPage.test.tsx`,
  `crates/finder/web/e2e/frame-pages.spec.ts` (the `open` helper's `/` branch: `Pages`' link
  `Observe` with `aria-current` `page` where it waited for the heading `Chart a frame`),
  `crates/finder/web/e2e/console.spec.ts` (the night test's picker step, in the region
  `Testing`) and `crates/finder/web/e2e/live-off.spec.ts` (the read after
  063's press).
- [ ] T012 [US3] Run the `lint` and `test` gates, then commit the green story (FR-006,
  FR-007; US3-S1, US3-S2, US3-S3 and US3-S4).

## Phase 4: User Story 5 - Observe charts only what the finder camera sees, and says where it points (Priority: P1)

### Tests first

- [ ] T013 [US5] Create `crates/finder/web/src/test/observeLive.ts` with `unsolved` and HERE as
  spec.md defines them (HERE with its `target`, the place `here`); create `crates/finder/web/src/components/ObserveLive.test.tsx` with
  US5-S5 and US5-S6, and `crates/finder/web/src/components/ObservePointing.test.tsx` with
  US5-S1, US5-S2, US5-S3, US5-S4 and US5-S8. Before T014 they fail: `/` solves the stored
  sample, there is no region `Pointing`, and a here hold shows no Track control.

### Implementation

- [ ] T014 [US5] In `crates/finder/web/src/App.tsx`, remove the solve state, the restore,
  the live-against-upload preference and the error note (with App's `ErrorNote` import), so
  Observe charts only the live report, its header's threshold the session's
  `camera_settings.sigma`, else 8 (FR-008, plan.md § App).
- [ ] T015 [US5] Create `crates/finder/web/src/components/Pointing.tsx` with `Pointing` and
  `FieldLine` (FR-009, FR-010), `Pointing` (its props as plan.md § Components names them)
  holding Track's control (`TrackControl`) while Track is on with `here` and there is no
  target; in `crates/finder/web/src/App.tsx`, render
  `Pointing` with no target where the chart header and the roster stood, holding US3's
  waiting block while nothing is charted (with a target the line stays after the target
  block), and `FieldLine` after the chart. In
  `crates/finder/web/src/components/TrackControl.tsx`, while Track is on with `here` its
  status names the place (`track.here` before `track.target`), `Tracking <ra_text> <dec_text> · <constellation name>`, where it
  names the target (FR-009); in `crates/finder/web/src/api.ts`, `SessionTrackHere` (072
  FR-007's fields) and the optional `here` on `SessionTrack`, beside it, and nothing else.
- [ ] T016 [US5] Edit `crates/finder/web/src/App.test.tsx`,
  `crates/finder/web/src/components/SetupPage.test.tsx`,
  `crates/finder/web/src/App.target.test.tsx`,
  `crates/finder/web/src/components/SiteOnStart.test.tsx` (063 US11-S5) and
  `crates/finder/web/e2e/session.spec.ts` as owner approval 5 gives them from US5 (the
  session laptop presses `Observe` after `goto("/")`), and
  `crates/finder/web/src/App.target.test.tsx` again as owner approval 6 gives it.
- [ ] T017 [US5] Run the `lint` and `test` gates, `TestingRestore.test.tsx` and the browser
  tests US1 edited unchanged among them, then commit the green story (FR-008, FR-009, FR-010;
  US5-S1, US5-S2, US5-S3, US5-S4, US5-S5, US5-S6, US5-S7 and US5-S8).

## Phase 5: User Story 7 - The target line says what the target is, where to push, or why it cannot be pointed at (Priority: P1)

### Tests first

- [ ] T018 [US7] Create `crates/finder/web/src/test/observeTarget.ts` with the guidances BELOW,
  LOW, NEVER, SUN, NOSITE, ON and BARE and the event times as spec.md defines them; create
  `crates/finder/web/src/components/ObserveTarget.test.tsx` with US7-S1, US7-S2 and US7-S3,
  and `crates/finder/web/src/components/ObservePush.test.tsx` with US7-S5, US7-S6, US7-S7 and
  US7-S8. Before T019 they fail: the region is named `Target <messier ?? id> · <common names>`
  (for M42, `Target M42 · Great Orion Nebula, Orion Nebula`,
  `crates/finder/web/src/components/GuidanceBlock.tsx:33-37`), not US7-S1's exact
  `Target M42`; the status words differ; there is no `On target`; the away and age words are
  apart; and an upload's pointing gives push words.

### Implementation

- [ ] T019 [US7] Rewrite `crates/finder/web/src/components/GuidanceBlock.tsx` as the target
  line (FR-013, FR-014, FR-033): the region `Target <name>`, the level-1 heading, the kind
  line, the status words of every status, keeping the push rounding, the age wording,
  `EventTimes` and the classes plan.md § Components names; the `pointable` status as FR-033
  says: the push words, `On target` once both axes round to zero (decision 4), the
  away-and-age line, and `Waiting for a live solve.` with no live pointing; a pointing whose
  `source` is `upload` counts as none there and for the turn and tilt line, which stays in the
  block, as today, until US6 moves it to More. Leave its GoTo, Track, Nudge and MCP note where
  they are (US8). Edit `crates/finder/web/src/components/GuidanceBlock.test.tsx` and
  `crates/finder/web/src/components/GuidancePush.test.tsx` as owner approval 8 gives them.
- [ ] T020 [US7] Run the `lint` and `test` gates, `McpNote.test.tsx` and
  `MountSkyBanner.test.tsx` unchanged among them, then commit the green story (FR-013,
  FR-014, FR-033; US7-S1, US7-S2, US7-S3, US7-S4, US7-S5, US7-S6, US7-S7 and US7-S8).

## Phase 6: User Story 8 - GoTo names its target after Track's line; Nudge, the next target and the rows (Priority: P1)

### Tests first

- [ ] T021 [US8] In `crates/finder/web/src/test/observeTarget.ts`, add SATURN and PUSHED as
  spec.md defines them; create `crates/finder/web/src/components/ObserveActions.test.tsx` with
  US8-S1 and US8-S2, and `crates/finder/web/src/components/ObserveNext.test.tsx` with US8-S4,
  US8-S5, US8-S6, US8-S7 and US8-S8. Before T022 they fail: the button is `GoTo`, and there is
  no button `Nudge` and no `Next target`.

### Implementation

- [ ] T022 [US8] In `crates/finder/web/src/components/GoToControl.tsx`, the optional `label`;
  in `crates/finder/web/src/components/GuidanceBlock.tsx`, after the status Track's control
  (moved before the actions row; today's block draws GoTo first), then the actions row
  (`GoTo <name>` alone, whatever `goto` holds: `GoTo again` is US18's, FR-022; `or push the
  tube there`; the Track-is-on line; `Next target` on target; the `Nudge` button, none while
  Recenter is offered), the Nudge block only while open, and the MCP note, in FR-015, FR-016
  and FR-017's order (the boards'). In `crates/finder/web/src/components/TrackControl.tsx`,
  export `recenterOffered` (the rule where it stands, made an export); in
  `crates/finder/web/src/components/NextTargets.tsx`, the optional `rowAction`; in
  `crates/finder/web/src/App.tsx`, the rows' GoTo or Choose and `Search every target`
  (FR-018, FR-019), inside the `NextTargets` block, and `onTarget` on the `GuidanceBlock`
  element (`Next target`, US8-S5), and nowhere else.
- [ ] T023 [US8] Edit `crates/finder/web/src/components/StopButton.test.tsx`,
  `crates/finder/web/src/components/StopTrack.test.tsx`,
  `crates/finder/web/src/components/GoToControl.test.tsx`,
  `crates/finder/web/src/components/NudgeBlock.test.tsx`,
  `crates/finder/web/e2e/mcp.spec.ts`, `crates/finder/web/e2e/goto.spec.ts` and
  `crates/finder/web/e2e/nudge.spec.ts` as owner approval 9 gives them.
- [ ] T024 [US8] Run the `lint` and `test` gates, `TrackPush.test.tsx` and
  `NextTargets.test.tsx` unchanged among them, then commit the green story (FR-015 to FR-019;
  US8-S1, US8-S2, US8-S3, US8-S4, US8-S5, US8-S6, US8-S7 and US8-S8).

## Phase 7: User Story 6 - More holds the chart header, the field list, the live photo, the turn and tilt and Track's readout (Priority: P2)

### Tests first

- [ ] T025 [US6] Create `crates/finder/web/src/components/ObserveMore.test.tsx` with US6-S1,
  US6-S2 and US6-S3, and `crates/finder/web/src/components/ObserveMoreTrack.test.tsx` with
  US6-S5, reading TRACKING from `crates/finder/web/src/test/observe.ts`. Before T026 they fail:
  no button `More`.

### Implementation

- [ ] T026 [US6] Create `crates/finder/web/src/components/ObserveMore.tsx` (FR-011, FR-032):
  the button `More` and, while open, the region `More` with the chart header (level 2, its
  threshold the session's `camera_settings.sigma`, else 8, its `stale` App's live `stale` as
  `crates/finder/web/src/App.tsx:288` passes it today, and no `Try again`), the turn and tilt
  and Track's readout after it, the field list drawn `live` (as
  `crates/finder/web/src/App.tsx:341` draws it, so App.calm.test.tsx's `[data-named-stars]`
  line stays) and the live photo; in `crates/finder/web/src/App.tsx`, move the chart header
  (with a target), the field list and the live photo into More, last in `main` (after the
  rows' block), and hand it the session.
- [ ] T027 [US6] Create `crates/finder/web/src/components/TurnTilt.tsx` with `TurnTilt({
  session, stale })`, drawing the turn and tilt line exactly when the target line (as US7 and
  US8 leave it) draws it, a pointing from an upload counting as none (FR-033); in
  `crates/finder/web/src/components/GuidanceBlock.tsx`, stop drawing that line and render
  `TrackControl` with `readout={false}` (those two lines only); in
  `crates/finder/web/src/components/TrackControl.tsx`, export `TrackReadout` and the optional
  `readout` (FR-012); in `crates/finder/web/src/components/Pointing.tsx`, its `TrackControl`
  with `readout={false}`.
- [ ] T028 [US6] Edit `crates/finder/web/src/App.live.test.tsx`,
  `crates/finder/web/src/App.calm.test.tsx`, `crates/finder/web/src/App.rotation.test.tsx`,
  `crates/finder/web/src/App.target.test.tsx`,
  `crates/finder/web/src/components/ImagingCameraSection.test.tsx`,
  `crates/finder/web/src/components/GuidanceBlock.test.tsx`,
  `crates/finder/web/src/components/GuidancePush.test.tsx`,
  `crates/finder/web/src/components/TrackControl.test.tsx`,
  `crates/finder/web/e2e/simulate.spec.ts`, `crates/finder/web/e2e/goto.spec.ts` and
  `crates/finder/web/e2e/tracking.spec.ts` as owner approval 7 gives them.
- [ ] T029 [US6] Run the `lint` and `test` gates, `ChartHeader.test.tsx` and
  `TrackPush.test.tsx` unchanged among them, then commit the green story (FR-011, FR-012,
  FR-032; US6-S1, US6-S2, US6-S3, US6-S4 and US6-S5).

## Phase 8: User Story 9 - The console names a GoTo's target (Priority: P1)

### Tests first

- [ ] T030 [US9] Create `crates/finder/tests/motion/goto/target.rs` with US9-S1, adding `mod
  target;` to `crates/finder/tests/motion/goto/mod.rs`. Before T031 it fails: no progress
  names its target, and a change of target clears nothing.

### Implementation

- [ ] T031 [US9] In `crates/finder/src/goto.rs`, the progress's `target_id` (the started
  target's id, none for a second sync, serialized only when present) and `forget_finished`
  (a finished progress that has a `target_id` only; a second sync's is kept); in
  `crates/finder/src/api.rs`, `edit_session` calls it when the edit changes the target's id;
  in `crates/finder/README.md`, the two sentences owner approval 11 gives (FR-030, plan.md
  § The console); edit `crates/finder/tests/console/model_docs.rs` as owner approval 11 gives
  it. In `crates/finder/web/src/api.ts`, `GoToDestination`, `CountedPointing` and the optional
  fields with `target_id` (plan.md § api.ts), each beside the type it extends: types only.
- [ ] T032 [US9] Run the `lint` and `test` gates, every other Rust test unchanged among them,
  then commit the green story (FR-030; US9-S1 and US9-S2).

## Phase 9: User Story 18 - The GoTo card shows the slew, where it landed, Cancel and the corrections (Priority: P1)

### Tests first

- [ ] T033 [US18] Create `crates/finder/web/src/test/observeGoTo.ts` with SLEW, CORRECT, DONE,
  STOPPED, HALTED and the second sync as spec.md defines them (every GoTo with
  `"target_id":"NGC 1976"`, the second sync with none; DONE's ON from
  `crates/finder/web/src/test/observeTarget.ts`); create
  `crates/finder/web/src/components/GoToCard.test.tsx` with US18-S1, US18-S2, US18-S3 and
  US18-S4, and `crates/finder/web/src/components/GoToRunning.test.tsx` with US18-S6, US18-S7
  and US18-S8. Before T034 they fail: no region `GoTo`, no button `Cancel GoTo`, no list `GoTo
  corrections`, and the chart and `In the field:` show while the mount slews.

### Implementation

- [ ] T034 [US18] Create `crates/finder/web/src/components/GoToCard.tsx` with `GoToCard`,
  `observeGoTo` and `progressText`, moved from
  `crates/finder/web/src/components/GoToControl.tsx` with its `role="status"` line (FR-020,
  FR-023), `Cancel GoTo` while it runs (FR-034), a `corrections` prop the card draws as the
  list, and the exported hook `useCorrections` (FR-021); in
  `crates/finder/web/src/components/GuidanceBlock.tsx`, the card while Observe's GoTo runs or
  has stopped, no `GoTo <name>` while it runs, the progress line after the status and `GoTo
  again` once done (FR-022), and `useCorrections` called there (the block stays mounted when
  the card unmounts at done), its list handed to the card and drawn after the done line; in
  `crates/finder/web/src/App.tsx`, the slewing line in the chart's place and no `FieldLine`
  (US5's) while Observe's GoTo slews (FR-024), inside the chart's column and `FieldLine`'s
  block only.
- [ ] T035 [US18] Edit `crates/finder/web/src/components/GoToControl.test.tsx` and
  `crates/finder/web/e2e/goto.spec.ts` as owner approval 10 gives them.
- [ ] T036 [US18] Run the `lint` and `test` gates, `ObserveActions.test.tsx` and
  `ObserveNext.test.tsx` unchanged among them, then commit the green story (FR-020 to FR-024,
  FR-034; US18-S1, US18-S2, US18-S3, US18-S4, US18-S5, US18-S6, US18-S7 and US18-S8).

## Phase 10: User Story 10 - A banner says what an MCP client did (Priority: P2)

### Tests first

- [ ] T037 [US10] Create `crates/finder/web/src/test/observeActivity.ts` with A1, A2, A3 and A4
  as spec.md defines them; create `crates/finder/web/src/components/ActivityBanner.test.tsx`
  with US10-S1, US10-S2, US10-S3 and US10-S4. Before T038 they fail: no region `MCP activity`.

### Implementation

- [ ] T038 [US10] In `crates/finder/web/src/api.ts`, `ActivityEntry` and `getActivity`, beside
  the session's reads rather than at the file's end; create
  `crates/finder/web/src/useActivity.ts` and
  `crates/finder/web/src/components/ActivityBanner.tsx` (FR-025, FR-026); in
  `crates/finder/web/src/App.tsx`, the hook once and the banner after `MountSkyBanner`, at every
  path and kind.
- [ ] T039 [US10] Run the `lint` and `test` gates, `McpSection.test.tsx`, `McpNote.test.tsx`
  and `StopButton.test.tsx` unchanged among them, then commit the green story (FR-025,
  FR-026; US10-S1, US10-S2, US10-S3 and US10-S4).

## Phase 11: User Story 11 - Observe fits the phone's first screen, the laptop's two columns and the night (Priority: P2)

### Tests first

- [ ] T040 [US11] In `crates/finder/web/playwright.config.ts`, add `"**/observe-page.spec.ts"`
  to the `simulate` project's `testMatch` and the `default` project's `testIgnore` (owner
  approval 1); create `crates/finder/web/e2e/observe.ts`, importing `offRed` and `fits` from
  063's `crates/finder/web/e2e/frame.ts` and exporting `aim`, `aimByTrack` and `afterAim`
  (plan.md § Playwright), and `crates/finder/web/e2e/observe-page.spec.ts` with US11-S1,
  US11-S2, US11-S3, US11-S4, US11-S5 and US11-S6. Before T041 US11-S3 fails: the chart is not
  beside the target region.

### Implementation

- [ ] T041 [US11] In `crates/finder/web/src/App.tsx`, `App`'s `main` grid from 64rem with the chart
  column right and sticky, the document order unchanged, and what FR-028's first screen
  needs.
- [ ] T042 [US11] Run the `lint` and `test` gates, the page's browser tests among them, then
  commit the green story (FR-027, FR-028; US11-S1, US11-S2, US11-S3, US11-S4, US11-S5 and
  US11-S6).

## Phase 12: User Story 12 - The design notes name Observe and Testing (Priority: P3)

### Tests first

- [ ] T043 [US12] Create `crates/finder/web/src/observeWords.test.ts` with US12-S1. Before
  T044 it fails: no `### Observe page — built`.

### Implementation

- [ ] T044 [US12] In `DESIGN.md`, `.impeccable/design.json` and
  `.impeccable/surfaces/crates-finder-web-src-app-tsx.md`, the words owner approval 2 gives
  (FR-029): the three built sections and entries, and the survey view, the first-run card and
  the frame chip gone from the sections that name them; keep 063's FR-036 headings and
  phrases (063 US8) and 063 FR-047's nine placings with none of their six old phrases
  (063 US25; the Guidance block section keeps `` links to `/start` ``), the night-picture
  sentence, the design entries 063 FR-044 words (063 US15) and `Top Bar`'s `site chip while no
  session kind is set`.
- [ ] T045 [US12] Run the `lint` and `test` gates, `nightPicture.test.ts`,
  `ImagingRunBlock.test.tsx` and 063's `frameWords.test.ts`, `designPlaces.test.ts` and
  `designFile.test.ts` unchanged among them, then commit the green story (FR-029; US12-S1).

## Execution Order

```text
US1 -> US2, US3, US7, US10      US9 -> US18, US11
US3 -> US5      US7 -> US8      US5, US8 -> US6      US5, US8 -> US18
US6, US9, US10 -> US11          US2, US6, US7, US10, US11 -> US12
```

Each edge below carries code the later story uses (spec.md § Work Graph); every other pair
builds side by side.
- **US1** and **US9** start from a `main` that holds every spec of `depends_on_landed`.
- **US2**, **US3**, **US7** and **US10** start once US1 has merged: each renders `<App />`
  with US1's rig (`src/test/observe.ts`), and US3's edits read the region `Testing`.
- **US5** starts once US3 has merged: it removes the solve state that the first-run card and
  App's picker called, and `Pointing` holds US3's waiting block.
- **US8** starts once US7 has merged: the actions follow US7's rewritten target line.
- **US6** starts once US5 and US8 have merged: More takes the chart header from where US5
  left it, and the turn and tilt line and Track's readout leave the block US8 reordered.
- **US18** starts once US5, US8 and US9 have merged: it hides US5's `FieldLine` while the
  mount slews, the card moves US8's `GoToControl` lines, and it shows only Observe's GoTo,
  which needs US9's `target_id`.
- **US11** starts once US6, US9 and US10 have merged: the browser tests measure the finished
  page, More and the banner among it, on a console whose change of target forgets a GoTo an
  earlier file finished (US9's `edit_session`).
- **US12** starts last, once US2, US6, US7, US10 and US11 have merged: its docs describe the
  code they built, the wide columns among it.
- **`[P]`** marks nothing: each story's implementation follows its tests.
