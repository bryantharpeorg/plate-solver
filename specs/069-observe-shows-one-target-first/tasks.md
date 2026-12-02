---
description: "Task list for 069-observe-shows-one-target-first: Observe Shows One Target First"
---

# Tasks: Observe Shows One Target First

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: not met at 92ec58a4 (062 and 066 are
  building, 063 is a draft); the trio is re-anchored once they have;
- `session_kind` reaches the page's session through `useSession` (a finding for 063's US7):
  not yet checked on landed code;
- 062's `GET /api/activity` and `session_kind`, and 067's `goto.destination` and
  `mount.counted`, are read on landed code and match the cited shapes: 067 met at 92ec58a4;
  062 not yet;
- the owner decisions in spec.md are answered: not yet (nine); the approvals are given by the
  flip;
- a cynical review, then probe builds of US1, US2, US4, US6, US7 and US8 from this text,
  folded: not yet;
- no operator-staged file is needed: met (every session and answer a test reads is written in
  the test or in its shared fixture module).

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`, except `playwright.config.ts` as owner approval 1
  gives it (US8). If any existing test fails, stop and escalate with its exact output: with no
  session kind, `/` is today's console view, so none should (plan.md § Shapes that existing
  tests pin). A test file an earlier story of this spec created is an existing test: no story
  writes it, and each story's tests go in a new file of its own. The shared fixture modules
  `crates/finder/web/src/test/observe.ts` and `crates/finder/web/e2e/observe.ts` are not test
  files: a story whose tasks name them adds exports and changes none already there (plan.md
  § Plan traps 3).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates. No file under `crates/`
  outside `crates/finder/web/` is touched; no npm package is added; `package.json` and
  `package-lock.json` are never edited; `GuidanceBlock.tsx`, `useSession.ts` and `useLive.ts`
  are not written.
- Every new prop of a shared block (`GoToControl`, `TrackControl`, `NextTargets`,
  `ChartHeader`, `Chart`, `TopBar`) is optional, and its default renders the same elements,
  classes and attributes as today (plan.md § Plan traps 5).
- App picks Observe by `session.session_kind`, never by a setup read (plan.md § Plan traps 2).
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging camera" and "finder
  camera", never "finder" alone, and "scope node", never "the Pi", in every label and message.
- Assert each control inside its own region (`Pointing`, `Target`, `Track`, `Nudge`, `GoTo`,
  `More`, `MCP activity`, a row's list item, the chart's figure) by exact name (Playwright
  `exact: true`); count requests by URL; read times by their `dateTime` (plan.md § Plan traps
  6, 8, 9).
- No browser test outside `e2e/observe-*.spec.ts` sets a session kind.
- Every story rebuilds `crates/finder/web/dist` with `npm run build` and commits it.
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 1 - Observe shows where the finder camera points, once the night has a kind (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/web/src/test/observe.ts` with the Observe rig
  (`observe`, `LiveSource`, `setSession`, the kept requests, every default answer spec.md's
  definitions give), `TIME`, K, K without the kind, K without a mount, M42, `live` and
  `unsolved` as spec.md defines them, and
  `crates/finder/web/src/components/ObservePage.test.tsx` with one test for each of US1-S1,
  US1-S2, US1-S3, US1-S4 and US1-S5. Before T002 they fail: no region `Pointing`.

### Implementation

- [ ] T002 [US1] Create `crates/finder/web/src/components/ObservePage.tsx` with the region
  `Pointing`, the chart area (the live `Chart` as
  `crates/finder/web/src/App.tsx:255-264` draws it, or the waiting line and `Open Start`) and
  the `In the field` line (FR-002 to FR-004); in `crates/finder/web/src/App.tsx`, render it at
  `/` while `session.session_kind` is set, with the props plan.md § Interfaces names, and pass
  the top bar's `onFrame` only while it is not (FR-001, FR-002); in
  `crates/finder/web/src/components/TopBar.tsx`, make `onFrame` optional and draw the frame
  chip only with it; then rebuild `crates/finder/web/dist`.
- [ ] T003 [US1] Run the `lint` and `test` gates with every existing test unchanged and green,
  then commit the green story with `dist` (FR-001 to FR-004; US1-S1, US1-S2, US1-S3, US1-S4
  and US1-S5).

## Phase 2: User Story 2 - The target line says what the target is and where to push (Priority: P1)

### Tests first

- [ ] T004 [US2] In `crates/finder/web/src/test/observe.ts`, add `aimed`, the guidances PUSH,
  ON, BELOW, LOW, NEVER, SUN and NOSITE, `RISE`, `TRANSIT` and `SET`; create
  `crates/finder/web/src/components/ObserveTarget.test.tsx` with US2-S1, US2-S2, US2-S3, US2-S4
  and US2-S5. Before T005 they fail: no region `Target`.

### Implementation

- [ ] T005 [US2] Create `crates/finder/web/src/components/TargetLine.tsx` with the heading,
  the kind line and the status (the push words, `On target`, stale, below, too low, never,
  Sun guard, no site, loading), its rounding and age wording copied from
  `crates/finder/web/src/components/GuidanceBlock.tsx:23-31` and
  `crates/finder/web/src/components/GuidanceBlock.tsx:103-110` with a comment
  naming them (FR-005, FR-006); in `crates/finder/web/src/components/ObservePage.tsx`, render
  it in place of the region `Pointing` while the session has a target; then rebuild
  `crates/finder/web/dist`.
- [ ] T006 [US2] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-005, FR-006; US2-S1, US2-S2, US2-S3, US2-S4 and US2-S5).

## Phase 3: User Story 3 - What to do next: GoTo, Track, Nudge and the rows (Priority: P1)

### Tests first

- [ ] T007 [US3] In `crates/finder/web/src/test/observe.ts`, add TRACKING, PUSHED and SATURN;
  create `crates/finder/web/src/components/ObserveActions.test.tsx` with US3-S1, US3-S2,
  US3-S3, US3-S4, US3-S5 and US3-S6. Before T008 they fail: no button `GoTo M42`.

### Implementation

- [ ] T008 [US3] In `crates/finder/web/src/components/GoToControl.tsx`, the optional `label`
  and `progress` (FR-007); in `crates/finder/web/src/components/TrackControl.tsx`, the
  optional `readout` and the exported `recenterOffered` (FR-008, FR-009); in
  `crates/finder/web/src/components/NextTargets.tsx`, the optional `rowAction` as a fifth
  column of a row (FR-010); in `crates/finder/web/src/components/TargetLine.tsx`, the actions
  row, Track without its readout and the Nudge block (FR-007 to FR-009); in
  `crates/finder/web/src/components/ObservePage.tsx`, the rows' `GoTo` and `Choose` and
  `Search every target` (FR-010, FR-011); then rebuild `crates/finder/web/dist`.
- [ ] T009 [US3] Run the `lint` and `test` gates with `GoToControl.test.tsx`,
  `TrackPush.test.tsx`, `TrackControl.test.tsx`, `NextTargets.test.tsx` and every other
  existing test unchanged and green, then commit the green story with `dist` (FR-007 to
  FR-011; US3-S1, US3-S2, US3-S3, US3-S4, US3-S5 and US3-S6).

## Phase 4: User Story 4 - The GoTo card shows the slew live and where it landed (Priority: P1)

### Tests first

- [ ] T010 [US4] In `crates/finder/web/src/test/observe.ts`, add SLEW, CORRECT, DONE and
  STOPPED; create `crates/finder/web/src/components/GoToCard.test.tsx` with US4-S1, US4-S2,
  US4-S3 and US4-S4. Before T011 they fail: no region `GoTo`.

### Implementation

- [ ] T011 [US4] In `crates/finder/web/src/api.ts`, `GoToDestination`, `CountedPointing` and
  the fields plan.md § Interfaces adds (FR-012); create
  `crates/finder/web/src/components/GoToCard.tsx` with the card and `useCorrections` (FR-012
  to FR-014); in `crates/finder/web/src/components/TargetLine.tsx`, the card in place of the
  status while a GoTo runs or has stopped, the done line and the corrections list, and the
  status's and GoTo buttons' hiding (FR-013 to FR-015); in
  `crates/finder/web/src/components/ObservePage.tsx`, the slewing line in place of the chart
  (FR-015); then rebuild `crates/finder/web/dist`.
- [ ] T012 [US4] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-012 to FR-015; US4-S1, US4-S2, US4-S3 and US4-S4).

## Phase 5: User Story 5 - More holds the numbers and the extras (Priority: P2)

### Tests first

- [ ] T013 [US5] Create `crates/finder/web/src/components/ObserveMore.test.tsx` with US5-S1,
  US5-S2 and US5-S3. Before T014 they fail: no button `More`.

### Implementation

- [ ] T014 [US5] In `crates/finder/web/src/components/ChartHeader.tsx`, the optional `level`;
  in `crates/finder/web/src/components/TrackControl.tsx`, `TrackReadout` exported and drawn
  where the readout's `dl` stood
  (`crates/finder/web/src/components/TrackControl.tsx:68-85`); create
  `crates/finder/web/src/components/ObserveMore.tsx` with the button `More` and, while open,
  the region `More` with FR-016's blocks in order; in
  `crates/finder/web/src/components/ObservePage.tsx`, render it last in column 1; then rebuild
  `crates/finder/web/dist`.
- [ ] T015 [US5] Run the `lint` and `test` gates with `ChartHeader.test.tsx`,
  `TrackControl.test.tsx` and `TrackPush.test.tsx` unchanged and green, then commit the green
  story with `dist` (FR-016; US5-S1, US5-S2 and US5-S3).

## Phase 6: User Story 6 - The chart stays steady; the rings come back behind a switch (Priority: P2)

### Tests first

- [ ] T016 [US6] Create `crates/finder/web/src/components/SteadyChart.test.tsx` with US6-S1
  and US6-S2. Before T017 they fail: no `circle.dot`.

### Implementation

- [ ] T017 [US6] In `crates/finder/web/src/components/Chart.tsx`, the optional `steady`: every
  catalog star as one dot of FR-017's radius, no legend (FR-017); in
  `crates/finder/web/src/index.css`, the dot's rule with an existing colour token; in
  `crates/finder/web/src/components/ObserveMore.tsx`, the switch `Solve rings` (FR-018); in
  `crates/finder/web/src/components/ObservePage.tsx`, `steady` unless the switch is on, and
  the layers kept across it (FR-018); then rebuild `crates/finder/web/dist`.
- [ ] T018 [US6] Run the `lint` and `test` gates with every `Chart*.test.tsx`,
  `theme.test.ts` and `offline.test.ts` unchanged and green, then commit the green story with
  `dist` (FR-017, FR-018; US6-S1 and US6-S2).

## Phase 7: User Story 7 - A banner says what an MCP client did (Priority: P2)

### Tests first

- [ ] T019 [US7] In `crates/finder/web/src/test/observe.ts`, add A1, A2 and A3; create
  `crates/finder/web/src/components/ActivityBanner.test.tsx` with US7-S1, US7-S2, US7-S3 and
  US7-S4. Before T020 they fail: no region `MCP activity`.

### Implementation

- [ ] T020 [US7] In `crates/finder/web/src/api.ts`, `ActivityEntry` and `getActivity`
  (FR-019); create `crates/finder/web/src/useActivity.ts` over 063's `usePolling` (FR-019) and
  `crates/finder/web/src/components/ActivityBanner.tsx` (FR-020); in
  `crates/finder/web/src/App.tsx`, `useActivity` once while the session has a kind, and the
  banner after `MountSkyBanner`, outside every page's `main` (FR-019, FR-020); then rebuild
  `crates/finder/web/dist`.
- [ ] T021 [US7] Run the `lint` and `test` gates with `McpNote.test.tsx`,
  `MountSkyBanner.test.tsx` and every other existing test unchanged and green, then commit the
  green story with `dist` (FR-019, FR-020; US7-S1, US7-S2, US7-S3 and US7-S4).

## Phase 8: User Story 8 - Observe fits the phone's first screen, the laptop's two columns and the night (Priority: P2)

### Tests first

- [ ] T022 [US8] In `crates/finder/web/playwright.config.ts`, the project `observe`, its
  server on port 8101 and the `default` project's ignore, as plan.md § Interfaces gives them,
  the project and server left out with their comment when `FINDER_URL` is set (owner
  approval 1); create `crates/finder/web/e2e/observe.ts` with `offRed`, `fits` and `aim`, and
  `crates/finder/web/e2e/observe-page.spec.ts` with US8-S1, US8-S2, US8-S3 and US8-S4; create
  `crates/finder/web/src/observeWords.test.ts` with US8-S5, reading the files as
  `crates/finder/web/src/test/files.ts`'s `readWebFile` reads them. Before T023 US8-S3 and
  US8-S5 fail: one column, and no words.

### Implementation

- [ ] T023 [US8] In `crates/finder/web/src/components/ObservePage.tsx`, the two columns from
  64rem by grid placement over the same document order, the chart area sticky (FR-021), and
  what FR-022's first screen needs; in `DESIGN.md`, `### Observe page — built`, `### Steady
  chart — built` and `### MCP activity banner — built`, and in `.impeccable/design.json`,
  `Observe Page`, `Steady Chart` and `MCP Activity Banner` (FR-023, owner approval 2). Leave
  every section and entry already there as it is. Then rebuild `crates/finder/web/dist`.
- [ ] T024 [US8] Run the `lint` and `test` gates, the page's browser tests among them, then
  commit the green story with `dist` (FR-021 to FR-023; US8-S1, US8-S2, US8-S3, US8-S4 and
  US8-S5).

## Execution Order

```text
US1 -> US2 -> US3 -> US4 -> US5 -> US6 -> US7 -> US8
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **US2** starts once US1 has merged: the target line takes the region `Pointing`'s place in
  US1's page and adds to US1's rig.
- **US3** starts once US2 has merged: the actions join US2's target line.
- **US4** starts once US3 has merged: the card replaces the status and hides US3's GoTo
  buttons while a GoTo runs.
- **US5** starts once US4 has merged: More goes after the rows and moves Track's readout
  US3 left out of the target line.
- **US6** starts once US5 has merged: the switch `Solve rings` lives in US5's More.
- **US7** starts once US6 has merged: the banner reads with US1's rule and adds to its rig.
- **US8** starts once US7 has merged: the browser tests measure the finished page, the banner
  among it, and the words describe it.
- **`[P]`** marks nothing here: each story's implementation follows its tests, and every
  story writes `ObservePage.tsx`, `TargetLine.tsx` or the words that describe them, or `dist`.
