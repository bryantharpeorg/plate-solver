---
description: "Task list for 063-console-pages-share-a-frame: The Console's Pages Share a Frame"
---

# Tasks: The Console's Pages Share a Frame

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at 39663cc2 (062 landed in
  full, its US16 last); the trio's every `path:line` and last writer were re-read there;
- 062's view as built is read and matches the cited shapes: met, read at 39663cc2;
- the owner decisions in spec.md are answered: met (2026-12-02, all six as recommended;
  decision 2 (c) superseded in part by D1, 2026-12-03; D9; on 2026-12-03 the seat's four
  readings: the page bar by kind and "stay on Start" as read, later nights as a fresh tab's
  Start each night, and the site chip kept while no kind is set; and review round 3's two
  questions, "1b 2a": 062's tonight, kept, read from the checklist's `solving_at` (US14,
  US13), and the site chip with no kind as drafted; and the owner's answer 7, a steady run
  counting 30 s after *Start setup again*, carried by US14); the approvals are given by the
  flip;
- a cynical review, then probe builds from this text, folded: review rounds 1 to 4, the D1
  answer, the four readings' answers, "1b 2a" and answer 7; the seat's probe of US14, US1,
  US9, US2 and US13 (2026-12-03) folded with its re-cut into twenty-five stories, and review
  round 6 the same day, which cut US7 into US7 and US26; no later probe is planned
  (plan.md § Prerequisites 4);
- no operator-staged file is needed: met (every view a test reads is written in the test or in
  its shared fixture module, and US14's tests build their consoles as 062's tests do).

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`, except the edits of spec.md's owner approvals 1,
  2, 6, 7 and 8 and the one field approval 6 adds to `crates/finder/web/src/test/targets.ts`,
  each only in the story and as its task says. Fix an old test by healthy setup (a kind, a
  checklist answer, a host, a positive control still on the page), never by expecting the new
  value or dropping a check. If any other existing test fails, stop and escalate with its
  exact output. A test file an earlier story of this spec created is an existing test: no
  story writes it, and each story's tests go in a new file of its own. The shared fixture
  modules `crates/finder/web/src/test/frame.ts` and `crates/finder/web/e2e/frame.ts` are not
  test files: a story whose tasks name them adds exports and changes none already there
  (plan.md § Plan traps 7).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates. Only US14 and US16 touch files
  under `crates/` outside `crates/finder/web/` (those their tasks name); no npm package or
  crate is added; `package.json`, `package-lock.json`, `Cargo.toml` and `Cargo.lock` are
  never edited.
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging camera" and "finder
  camera", never "finder" alone, and "scope node", never "the Pi", in every label and message.
- Assert each control inside its own region: a card's inside the card, the status items
  inside the status bar's button, the panel's rows inside the dialog, Start's foot links
  inside the navigation `Start's foot` and the page bar's inside `Pages`, by exact name
  (Playwright `exact: true`; Testing Library's `*ByRole` takes the name as a string, which
  matches whole, and has no `exact` option). The top bar's banner is the first `banner`
  (Imaging and Tools render a `<header>` of their own). Read a card's lines from its region's text, the cards' order
  from each named region's position, the open card from the headers' `aria-expanded`, and
  count requests by URL (plan.md § Plan traps 7, 10). A test of a typed page (`/`,
  `/imaging`) gives its session a kind, answers `GET /api/setup` with a checklist holding
  `solving_at` (V or I, never V₀ or I₀ unless it tests Start), and waits for the reads
  (plan.md § Plan traps 16).
- The shared consoles of the projects `default`, `session` and `simulate` hold the imaging
  kind with `line_up` skipped, set once by the projects `kind-*` (US17), the simulated one
  once `GET /api/setup` holds `solving_at`; the `default` and `session` consoles never solve
  live, so from US13 a test there reaches Observe by the page bar after the load; no other
  browser test there sets a kind but `crates/finder/web/e2e/simulate.spec.ts`'s
  eyepiece-star tap (US23), which restores the imaging kind in a `finally`; every
  `e2e/frame-*.spec.ts` runs on the `setup` console, sets the kind it needs itself (with
  `setKind`, which waits for `solving_at` in a test raised to 120 s, before it opens a typed
  page) and leaves the mount still (plan.md § Plan traps 2). Every setup or test that polls
  for up to 60 s raises its own timeout to 120 s (`setup.setTimeout(120_000)` or
  `test.setTimeout(120_000)`).
- Every story that changes the page's source rebuilds `crates/finder/web/dist` with
  `npm run build` and commits it.
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run.

## Phase 1: User Story 14 - The checklist says when tonight's live solving began to count (Priority: P1)

### Tests first

- [ ] T001 [US14] Add `mod setup_solving;` to `crates/finder/tests/console/main.rs` and create
  `crates/finder/tests/console/setup_solving.rs` with one test for each of US14-S1, US14-S2,
  US14-S3, US14-S4 and US14-S5, building its consoles as
  `crates/finder/tests/console/setup_kind.rs`'s `sim_console` and `fixed_console` do, and
  calling `setup_status` as the console's MCP tests call a tool; the tests of US14-S1 and
  US14-S5 stop the frames as their first request, US14-S1's sends *Start setup again* with the
  frames running and US14-S5's with them stopped, and both read `setup.again_at` from
  `session.json`. Before T002 the tests of US14-S1, US14-S3, US14-S4 and US14-S5 fail (the
  view has no `solving_at`, and the README lacks the sentence); US14-S2's passes, since it
  asserts only absences 062 already gives, and guards the change.

### Implementation

- [ ] T002 [US14] In `crates/finder/src/setup.rs`: `solving_at` in `SetupView`, skipped when
  absent, filled by `checklist` from the record it computes while a kind is set and the
  evidence is at or after `after` (FR-043); the pure helper `solving_evidence` of plan.md
  § Interfaces (with `then_some`, which clippy takes), replacing the evidence rule at
  `crates/finder/src/setup.rs:225-229`: the later of the run's start and `after`, plus 30 s
  (the owner's answer 7), counted only while the run's last live frame is at or after it, and
  without a site a run older than 12 h recorded at its last live frame (062's `finder_focus`,
  `crates/finder/src/setup.rs:310-319`, follows unchanged); `tonight` made `pub(crate)`; and a
  `#[cfg(test)]` test of `solving_evidence` with plan.md's four rows (kept evidence, a run
  across `after`, a stopped run, the no-site 12 h re-record). `checklist`'s write
  (`crates/finder/src/setup.rs:295-307`) stays 062's. In `crates/finder/src/session.rs`:
  `solving_last` in `Values`, in memory only, set and cleared with `solving_since`
  (`crates/finder/src/session.rs:1905-1911`), and `live_runs` returning the run as
  `(since, last)`. In `crates/finder/README.md`'s `## Setup checklist`, US14-S4's sentence
  after the `GET /api/setup` sentence. Change no MCP tool's description.
- [ ] T003 [US14] Run the `lint` and `test` gates with every existing Rust and page test
  unchanged and green (the setup view's whole-view comparisons among them), then commit the
  green story (FR-043; US14-S1, US14-S2, US14-S3, US14-S4 and US14-S5).

## Phase 2: User Story 16 - The console records tonight's solving evidence as the solves arrive (Priority: P1)

### Tests first

- [ ] T004 [US16] Add `mod setup_solving_record;` to `crates/finder/tests/console/main.rs`
  and create `crates/finder/tests/console/setup_solving_record.rs` with US16-S1, on
  `crates/finder/tests/console/finder_focus_hold.rs`'s rig (as
  `crates/finder/tests/console/setup_live.rs:78` builds it). Before T005 it fails: with no
  read while the run lasted, the checklist holds no `solving_at`.

### Implementation

- [ ] T005 [US16] In `crates/finder/src/session.rs`: `solving_retry` in `Values`, in memory
  only; and in `Session::receive_live_frame` (`crates/finder/src/session.rs:1896-1929`), under
  the guard it already holds, for a fresh receipt at least 30 s into its run while a kind is
  set, `solving_evidence`'s answer written by cloning `values`, `write_state` on the clone,
  then on success the commit (write first, then commit, as `update_setup` at
  `crates/finder/src/session.rs:2060-2072`), never calling `update_setup`, `setup_record`,
  `live_runs` or anything else that locks `values`; a failed write on stderr as the checklist
  reports its own and no further write from the receipt path for 60 s (FR-045). In
  `crates/finder/src/setup.rs`: the pure helper `keep_solving` of plan.md § Interfaces, which
  `checklist`'s `update_setup` closure uses to set `times.solving`, returning the record's
  value for the view, and its `#[cfg(test)]` test in a module of its own (the record's
  evidence at or after `after` kept over the read's older copy; none, or one before `after`,
  taking the read's).
- [ ] T006 [US16] Run the `lint` and `test` gates with every existing Rust and page test
  unchanged and green, US14's `setup_solving.rs` among them, then commit the green story
  (FR-045; US16-S1).

## Phase 3: User Story 17 - The page's test rigs, and the checklist read every 5 s (Priority: P1)

### Tests first

- [ ] T007 [US17] Create `crates/finder/web/src/test/frame.ts` with the page rig (every
  answer spec.md § User Scenarios gives it, the setup write rule and the session's kind from
  the checklist's among them, `/api/health` and `/api/similar` as written there), as `stub`
  (the stubbed `fetch` and `EventSource`) and `rig` (`stub`, the path and `<App />`), the
  paired and unpaired sessions, R, V, I and N as spec.md defines them (V and I holding
  `solving_at`), and `crates/finder/web/src/useSetup.test.ts` with US17-S1 (`renderHook` over
  `stub`) and US17-S3 (`rig` itself at `/tools`). In `crates/finder/web/playwright.config.ts`, add the projects `kind-default`,
  `kind-session` and `kind-simulate` (with `FINDER_URL`, `kind-default` alone, before the
  chain `default`, `session`, `simulate`) and their places in `dependencies`, and create
  `crates/finder/web/e2e/kind.setup.ts`, which raises its timeout with
  `setup.setTimeout(120_000)`, skips only a `not_done` `line_up`, reads the checklist again
  and asserts the imaging kind and `line_up` `skipped`, and, on a simulated console, polls `GET /api/setup` until `solving_at` is a number, as plan.md § Interfaces gives them
  (owner approval 3; US17-S2). Before T008 US17-S1 fails: no `useSetup`. US17-S3 drives the
  rig this task writes, so it has no before: it fails if any answer, the kind rule or the
  setup write rule departs from spec.md's words, and no later story edits `frame.ts` to
  correct one.

### Implementation

- [ ] T008 [US17] In `crates/finder/web/src/api.ts`, add `SessionKind`, `SetupStep`,
  `SetupReset`, `SetupView` (with the optional `solving_at`) and `getSetup` as plan.md
  § Interfaces gives them (FR-002); create `crates/finder/web/src/usePolling.ts` and
  `crates/finder/web/src/useSetup.ts` (FR-002); then rebuild `crates/finder/web/dist` (no
  page calls them yet).
- [ ] T009 [US17] Run the `lint` and `test` gates, every browser test of the projects
  `default`, `session` and `simulate` among them on its console's imaging kind, with every
  existing test unchanged and green, then commit the green story with `dist` (FR-002;
  US17-S1, US17-S2 and US17-S3).

## Phase 4: User Story 1 - Start shows the session kind and the setup checklist (Priority: P1)

### Tests first

- [ ] T010 [US1] Create `crates/finder/web/src/components/StartPage.test.tsx` with one test
  for each of US1-S1, US1-S2, US1-S3, US1-S4 and US1-S5, on US17's rig. Before T011 they
  fail: no `/start` page.

### Implementation

- [ ] T011 [US1] In `crates/finder/web/src/api.ts`, add `putSetupKind` (FR-003); create
  `crates/finder/web/src/components/PageLink.tsx`; create
  `crates/finder/web/src/components/StartPage.tsx` with the kind group, the checklist's cards,
  the one-open rule and the foot, the navigation `Start's foot` of `PageLink`s (FR-001, FR-003
  to FR-007); in `crates/finder/web/src/App.tsx`, call `useSetup` once and render `StartPage`
  at `/start`; then rebuild `crates/finder/web/dist`.
- [ ] T012 [US1] Run the `lint` and `test` gates with every existing test unchanged and green,
  then commit the green story with `dist` (FR-001, FR-003 to FR-007; US1-S1, US1-S2, US1-S3,
  US1-S4 and US1-S5).

## Phase 5: User Story 9 - The typed pages open once a kind is set (Priority: P1)

### Tests first

- [ ] T013 [US9] Create `crates/finder/web/src/components/PagePaths.test.tsx` with US9-S1 and
  US9-S2. Make owner approval 6's edits from US9, each only as it says: `SESSION`'s
  `session_kind` in `crates/finder/web/src/test/targets.ts`; the sessions' kind, and the
  stub's answer to `GET /api/setup` with V or I (imported from
  `crates/finder/web/src/test/frame.ts`) where approval 6 says, in `App.test.tsx` under
  `crates/finder/web/src/` and in `ImagingCameraSection.test.tsx`, `ImagingPage.test.tsx`,
  `McpNote.test.tsx`, `SetupPage.test.tsx`, `StopButton.test.tsx`, `StopTrack.test.tsx` and
  `ToolsPage.test.tsx` (the kind alone) under `crates/finder/web/src/components/` (US9-S3).
  Before T014 US9-S1 fails: every path opens its page with no kind. US9-S2 passes before
  (with a kind `/`, `/imaging` and any other path open their pages today) and guards the
  change.

### Implementation

- [ ] T014 [US9] In `crates/finder/web/src/api.ts`, the optional `session_kind`; in
  `crates/finder/web/src/useSession.ts`, `session_kind` passed on when the body holds one
  (`crates/finder/web/src/useSession.ts:29-53`); in `crates/finder/web/src/App.tsx`, the typed
  paths: with no kind after the first good read, replace a typed path by `/start` with its
  query and hash, at load, on `popstate` and after a push, and with a kind open Observe at any
  typed path but `/imaging` (FR-039); then rebuild `crates/finder/web/dist`.
- [ ] T015 [US9] Run the `lint` and `test` gates, every browser test of the projects
  `default`, `session` and `simulate` among them on its console's kind, with every test
  approval 6 names from US9 passing as edited and every other existing test unchanged and
  green, then commit the green story with `dist` (FR-039; US9-S1, US9-S2 and US9-S3).

## Phase 6: User Story 18 - A typed path before the first read, a kind chosen there, and a frame picked away from Observe (Priority: P1)

### Tests first

- [ ] T016 [US18] Create `crates/finder/web/src/components/PageFirstRead.test.tsx` with
  US18-S1, US18-S2 and US18-S3. Make owner approval 6's edits from US18, each only as it says:
  the `serve` helpers of `App.calm.test.tsx`, `App.live.test.tsx`, `App.rotation.test.tsx` and
  `App.target.test.tsx` under `crates/finder/web/src/` and of `MountSkyBanner.test.tsx` under
  `crates/finder/web/src/components/` answering `GET /api/setup` with V; and `exact: true` on
  `openImaging`'s region `Camera` in `crates/finder/web/e2e/imaging.spec.ts:37` and
  `crates/finder/web/e2e/imaging-preview.spec.ts:37` (US18-S4). Before T017 US18-S1, US18-S2
  and US18-S3 fail: today's view shows before the first read, a kind chosen on Start brings no
  session read before the 5 s poll, and a frame picked on Start stays on Start.

### Implementation

- [ ] T017 [US18] In `crates/finder/web/src/App.tsx`, Start's body, chosen in render, at a
  typed path with no kind, before or after the first read, under today's session error
  alert, the path kept (FR-040); the frame picker opening Observe from any path but `/`
  (`path !== "/"`, where `crates/finder/web/src/App.tsx:318` lists three paths) (FR-038); in
  `crates/finder/web/src/components/StartPage.tsx`, `onKind`, which `App` answers by
  replacing a typed path by `/start` first and then reading the session again (FR-041); then
  rebuild `crates/finder/web/dist`.
- [ ] T018 [US18] Run the `lint` and `test` gates, the projects `default`, `session` and
  `simulate` among them, with every test approval 6 names from US18 passing as edited and
  every other existing test unchanged and green, US9's `PagePaths.test.tsx` among them, then
  commit the green story with `dist` (FR-038, FR-040, FR-041; US18-S1, US18-S2, US18-S3 and
  US18-S4).

## Phase 7: User Story 2 - One page bar on every page (Priority: P1)

### Tests first

- [ ] T019 [US2] Create `crates/finder/web/src/components/PageBar.test.tsx` with US2-S1,
  US2-S2, US2-S3 and US2-S4. In `crates/finder/web/src/components/ImagingPage.test.tsx:134-166`,
  make owner approval 1's three edits, and in `crates/finder/web/e2e/imaging.spec.ts:54` its
  fourth (US2-S5). Before T020 they fail: no navigation `Pages`.

### Implementation

- [ ] T020 [US2] Create `crates/finder/web/src/components/PageBar.tsx` of `PageLink`s with
  FR-009's table by kind as one constant (FR-009, FR-010), fixed to the window's bottom below
  80rem, 3.5rem tall with its top border inside, and in the top bar's row from 80rem; in
  `crates/finder/web/src/components/TopBar.tsx`, render it in the top bar's row before the
  McpNote and Stop wrapper, drop the `Imaging` link and point `Finder home` at `/start`
  (FR-013); in `crates/finder/web/src/index.css`, `--page-bar`, `#root`'s bottom padding and
  `scroll-padding-bottom`, so no page's end hides under the bar; in
  `crates/finder/web/src/App.tsx`, the props and `onHome` to `/start`; then rebuild
  `crates/finder/web/dist`.
- [ ] T021 [US2] Run the `lint` and `test` gates, the page's commands among them, then commit
  the green story with `dist` (FR-009, FR-010, FR-013; US2-S1, US2-S2, US2-S3, US2-S4 and
  US2-S5).

## Phase 8: User Story 19 - The frame's heights and widths in a browser (Priority: P1)

### Tests first

- [ ] T022 [US19] In `crates/finder/web/playwright.config.ts`, add the project `setup`,
  depending on `kind-default` for order alone, and its server and the `default` project's
  ignore, as plan.md § Interfaces gives them, the project left out with its comment when
  `FINDER_URL` is set (owner approval 3); create `crates/finder/web/e2e/frame.ts` with
  `offRed`, `fits`, `enableNight` (the switch pressed, then `data-theme` `night` awaited, as
  `crates/finder/web/e2e/imaging.spec.ts:26-31` does) and `setKind` (which calls
  `test.setTimeout(120_000)`, sends the kind's `PUT` and polls `GET /api/setup` until
  `solving_at` is a number); create `crates/finder/web/e2e/frame-pages.spec.ts` with US19-S1,
  US19-S2 and US19-S3. Before T023 US19-S3 fails (the sheet runs under the bar). US19-S1 passes on
  US2's bar and guards it; US19-S2 likely passes too and guards the row's width (with the
  simulated 4:3 frame the chart-aspect cap is about 89.5rem at 1280 by 800 and 90rem at 1440
  by 900, wider than either window); the row's 90rem cap is read from the diff.

### Implementation

- [ ] T023 [US19] In `crates/finder/web/src/index.css`, `--frame-top`,
  `scroll-padding-top` and the page width's cap (FR-011, FR-012); in
  `crates/finder/web/src/components/TopBar.tsx`, the row's own 90rem cap in place of
  `.page-width` (FR-011); in `crates/finder/web/src/components/Chart.tsx:276`, the chart's
  cap; in `crates/finder/web/src/App.tsx`, the chart column's sticky top
  (`crates/finder/web/src/App.tsx:254`); in `crates/finder/web/src/components/TargetSheet.tsx:85`
  and `crates/finder/web/src/components/FramePicker.tsx:51`, the nonmodal inset and height
  (FR-012, FR-015); and in `crates/finder/web/src/components/PageBar.tsx`, the bar's height
  if US19-S1 or US19-S3 finds it other than 3.5rem with its top border inside (FR-011); then
  rebuild `crates/finder/web/dist`.
- [ ] T024 [US19] Run the `lint` and `test` gates, the page's commands and the console's
  laptop tests among them, then commit the green story with `dist` (FR-011, FR-012, FR-015;
  US19-S1, US19-S2 and US19-S3).

## Phase 9: User Story 13 - A fresh tab opens Start until tonight's solving evidence is in (Priority: P1)

### Tests first

- [ ] T025 [US13] Add V0 and I0 (V and I without `solving_at` and with F′ for ②, their
  `next` and `counts` as spec.md defines them) to `crates/finder/web/src/test/frame.ts`;
  create `crates/finder/web/src/components/FreshTab.test.tsx` with US13-S1, US13-S2, US13-S3,
  US13-S4, US13-S5 and US13-S6, and `crates/finder/web/e2e/frame-fresh.spec.ts` with US13-S8.
  Make owner approval 6's edits from US13, each only as it says: after `page.goto("/")`, the
  press of the navigation `Pages`' link `Observe` (exact) and the wait for the path `/` in the
  `open` helpers of `crates/finder/web/e2e/console.spec.ts` and
  `crates/finder/web/e2e/night-legibility.spec.ts` and in the `openConsole` helper of
  `crates/finder/web/e2e/session.spec.ts`; and `crates/finder/web/e2e/live-off.spec.ts`'s new
  expectation, Start first, then the press, and no `solving_at` in `GET /api/setup` beside no
  `node` (US13-S7, US13-S9). Before T026 US13-S1, US13-S2, US13-S3, US13-S5, US13-S6 and
  US13-S7 fail: a load with a kind opens the typed page. US13-S4 passes before and guards
  the typed page with tonight's evidence.

### Implementation

- [ ] T026 [US13] In `crates/finder/web/src/App.tsx`, `solvedAtLoad`, set once at
  `useSetup`'s first good answer to whether it holds `solving_at`, and `moved`, set by the
  first `navigate` or `popstate`; Start's body chosen in render at a typed path while a kind
  is set, nothing has moved and `solvedAtLoad` is not true; once the session's first good read
  and `solvedAtLoad` false, the typed path replaced by `/start` with its query and hash, as
  with no kind; never the session's `field`, and no browser storage (FR-042, plan.md
  § Components); then rebuild `crates/finder/web/dist`.
- [ ] T027 [US13] Run the `lint` and `test` gates, every browser test of the projects
  `default`, `session`, `simulate` and `setup` among them, with every test approval 6 names
  passing as edited and every other existing test unchanged and green, then commit the green
  story with `dist` (FR-042; US13-S1, US13-S2, US13-S3, US13-S4, US13-S5, US13-S6, US13-S7,
  US13-S8 and US13-S9).

## Phase 10: User Story 3 - Skip, keep and redo from Start (Priority: P1)

### Tests first

- [ ] T028 [US3] Create `crates/finder/web/src/components/StartActions.test.tsx` with US3-S1
  and US3-S2. Before T029 they fail: no `Skip`, `Keep` or `Redo`.

### Implementation

- [ ] T029 [US3] In `crates/finder/web/src/api.ts`, add `postSetupStep`; in
  `crates/finder/web/src/components/StartPage.tsx`, `Skip`, `Undo skip`, `Keep` and `Redo`
  with a refusal's alert in the card (FR-016, FR-017, FR-020); then rebuild
  `crates/finder/web/dist`.
- [ ] T030 [US3] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-016, FR-017, FR-020; US3-S1 and US3-S2).

## Phase 11: User Story 20 - Switch kind, reset by name, and Start in a browser (Priority: P1)

### Tests first

- [ ] T031 [US20] Create `crates/finder/web/src/components/StartSwitch.test.tsx` with
  US20-S1, US20-S2 and US20-S3, and `crates/finder/web/e2e/frame-start.spec.ts` with US20-S4.
  Before T032 US20-S1, US20-S2 and US20-S3 fail: no dialog or `More`.

### Implementation

- [ ] T032 [US20] In `crates/finder/web/src/api.ts`, add `postSetupReset`; in
  `crates/finder/web/src/components/StartPage.tsx`, the switch dialog (FR-018) and `More` with
  the resets, `night` and `fixed` through today's `resetModel` (FR-019), Start fitting the
  phone by day and at night (FR-008); then rebuild `crates/finder/web/dist`.
- [ ] T033 [US20] Run the `lint` and `test` gates, US3's `StartActions.test.tsx` among them
  unchanged, then commit the green story with `dist` (FR-008, FR-018, FR-019; US20-S1,
  US20-S2, US20-S3 and US20-S4).

## Phase 12: User Story 4 - The equipment card holds the site (Priority: P1)

### Tests first

- [ ] T034 [US4] Create `crates/finder/web/src/components/StartCards.test.tsx` with US4-S1
  and US4-S2. Before T035 they fail. `SetupPage.test.tsx` is not edited (US4-S3).

### Implementation

- [ ] T035 [US4] Create `crates/finder/web/src/components/SiteSection.tsx` with the site
  form moved whole from `crates/finder/web/src/components/SetupPage.tsx:138-183` and `Field`
  from `crates/finder/web/src/components/SetupPage.tsx:250-281`, and render `<SiteSection>` in
  `SetupPage.tsx` where the form stood (FR-021); in
  `crates/finder/web/src/components/StartPage.tsx`, ①'s checks, site and push-to choice
  (FR-021, FR-022); then rebuild `crates/finder/web/dist`.
- [ ] T036 [US4] Run the `lint` and `test` gates with `SetupPage.test.tsx` unchanged and
  green, then commit the green story with `dist` (FR-021, FR-022; US4-S1, US4-S2 and US4-S3).

## Phase 13: User Story 21 - The first-solve card holds the finder camera's settings (Priority: P1)

### Tests first

- [ ] T037 [US21] Add O to `crates/finder/web/src/test/frame.ts`, and create
  `crates/finder/web/src/components/StartFirstSolve.test.tsx` with US21-S1 and US21-S2.
  Before T038 they fail: ③ holds no link, field warning or overrides.

### Implementation

- [ ] T038 [US21] In `crates/finder/web/src/api.ts`, add `FinderOverride`, `getOverrides` and
  `deleteOverride`; in `crates/finder/web/src/components/StartPage.tsx`, ③'s `PageLink`
  `Open Observe to watch it`, field warning and overrides (FR-023); then rebuild
  `crates/finder/web/dist`.
- [ ] T039 [US21] Run the `lint` and `test` gates, US4's `StartCards.test.tsx` among them
  unchanged, then commit the green story with `dist` (FR-023; US21-S1 and US21-S2).

## Phase 14: User Story 5 - The focus, GoTo, line-up and calibration cards hold today's tools (Priority: P2)

### Tests first

- [ ] T040 [US5] Add the bare and the ready imaging views to
  `crates/finder/web/src/test/frame.ts`, and create
  `crates/finder/web/src/components/StartTools.test.tsx` with US5-S1, US5-S2, US5-S3 and
  US5-S4. Before T041 they fail. US4's `StartCards.test.tsx`, `FocusTool.test.tsx` and
  `FocusToolPage.test.tsx` are not edited (US5-S5).

### Implementation

- [ ] T041 [US5] In `crates/finder/web/src/components/FocusTool.tsx`, the optional `camera`
  (FR-024); in `crates/finder/web/src/components/StartPage.tsx`, ②, ④, ⑤, ⑥ and ⑦'s
  bodies, ⑤ holding Track's control (`TrackControl`, unchanged) after the imaging camera's
  focus aid (FR-024, FR-025), and `useImaging` in an imaging session only (FR-026); in
  `crates/finder/web/src/App.tsx`, App's `live` handed to Start for the aim tap, with no
  `useLive` of Start's own (FR-026), and App's session `refresh` as `onSession` for Track's
  control (FR-024); then rebuild `crates/finder/web/dist`.
- [ ] T042 [US5] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-024 to FR-026; US5-S1, US5-S2, US5-S3, US5-S4 and US5-S5).

## Phase 15: User Story 22 - The status read (Priority: P1)

### Tests first

- [ ] T043 [US22] Add S to `crates/finder/web/src/test/frame.ts` as spec.md defines it, and
  create `crates/finder/web/src/useStatus.test.ts` with US22-S1. Before T044 it fails: no
  `useStatus`.

### Implementation

- [ ] T044 [US22] In `crates/finder/web/src/api.ts`, add the status types; create
  `crates/finder/web/src/useStatus.ts` on `usePolling` (FR-027); then rebuild
  `crates/finder/web/dist` (no page calls it yet).
- [ ] T045 [US22] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story with `dist` (FR-027; US22-S1).

## Phase 16: User Story 6 - The status bar (Priority: P1)

### Tests first

- [ ] T046 [US6] Add T2 and T3 to `crates/finder/web/e2e/frame.ts` as spec.md defines them;
  create `crates/finder/web/src/components/StatusBar.test.tsx` with US6-S1 and US6-S2,
  `crates/finder/web/e2e/frame-status.spec.ts` with US6-S3 and US6-S4, and
  `crates/finder/web/e2e/observe-phone.spec.ts` with US6-S5 and US6-S6 (448 by 838, the
  `default` console, `jan1_g90_e100ms.jpg`; `offRed`, `fits` and `enableNight` imported from
  `e2e/frame.ts`, unchanged). Make spec.md's owner approval 9 edits, and only those, in
  `crates/finder/web/e2e/console.spec.ts:26` (the wait), `crates/finder/web/e2e/console.spec.ts:67-78`
  (the list holds `Layers`) and `crates/finder/web/e2e/session.spec.ts:80-102` (`Layers` inside
  the chart's box). Before
  T047 they fail: no status bar, no `Layers`, the card unchanged.

### Implementation

- [ ] T047 [US6] Create `crates/finder/web/src/components/StatusBar.tsx` with the phone's
  rule for three or more parts not up (FR-028), a button whose press opens nothing until US12
  (FR-028); in `crates/finder/web/src/components/TopBar.tsx`, the status bar under the top
  bar's row, with the row's 90rem cap; in `crates/finder/web/src/App.tsx`, `useStatus` once;
  in `crates/finder/web/src/index.css`, the frame's top heights grown by the status bar's
  2rem; in `crates/finder/web/src/components/ChartHeader.tsx`, below 40rem no field line and
  no `Solved in` while fresh, `Pointing stale` kept (FR-048); in
  `crates/finder/web/src/components/Chart.tsx`, below 40rem the group `Show on the chart`
  hidden by class until a `Layers` button in a corner of the chart, inside its box, with
  `aria-expanded` and `aria-controls`, shows it as the owner's menu A under the button: the
  card's double rule, the small-caps heading `Show on the chart`, the chips' own buttons as
  full-width rows at least 44 px tall with a check box, swatch, name and count; a second press
  or Escape hides it; from 40rem the group as today and no `Layers` (FR-049); then rebuild
  `crates/finder/web/dist`.
- [ ] T048 [US6] Run the `lint` and `test` gates, the console's first-screen browser tests
  among them with approval 9's edits alone, then commit the green story with `dist` (FR-028,
  FR-048, FR-049; US6-S1 to US6-S6).

## Phase 17: User Story 12 - The Status panel (Priority: P2)

### Tests first

- [ ] T049 [US12] Create `crates/finder/web/src/components/StatusPanel.test.tsx` with
  US12-S1 and `crates/finder/web/e2e/frame-panel.spec.ts` with US12-S2. Before T050 they fail:
  the status bar opens nothing.

### Implementation

- [ ] T050 [US12] Create `crates/finder/web/src/components/StatusPanel.tsx` (FR-029); in
  `crates/finder/web/src/components/StatusBar.tsx`, the press and `aria-haspopup="dialog"`
  (FR-029); in `crates/finder/web/src/App.tsx`, the panel's open state and its opener; in
  `crates/finder/web/src/components/TopBar.tsx`, the prop `onStatus` that carries App's
  opener to the status bar's `onOpen` (FR-029); in
  `crates/finder/web/src/components/StartPage.tsx`, ①'s `Open Status` (FR-030); then rebuild
  `crates/finder/web/dist`.
- [ ] T051 [US12] Run the `lint` and `test` gates, then commit the green story with `dist`
  (FR-029, FR-030; US12-S1 and US12-S2).

## Phase 18: User Story 10 - Setup's evening sections live on Start alone (Priority: P1)

### Tests first

- [ ] T052 [US10] Create `crates/finder/web/src/components/SettingsSections.test.tsx` with
  US10-S1. Make owner approval 7's edits from US10, each only as it says, in
  `FieldWarning.test.tsx`, `FieldDatabases.test.tsx`, `SetupPage.test.tsx` and
  `ToolsPage.test.tsx` under `crates/finder/web/src/components/` (US10-S2), and in
  `crates/finder/web/e2e/session.spec.ts` (US10-S3). Before T053 US10-S1 fails: Setup holds
  the site form and the field warning.

### Implementation

- [ ] T053 [US10] In `crates/finder/web/src/components/SetupPage.tsx`, remove
  `<SiteSection>` and `<FieldWarning>` and what fed them alone, the other sections kept in
  their order (FR-033); then rebuild `crates/finder/web/dist`.
- [ ] T054 [US10] Run the `lint` and `test` gates with every test approval 7 names from US10
  passing as edited, then commit the green story with `dist` (FR-033; US10-S1, US10-S2 and
  US10-S3).

## Phase 19: User Story 23 - The mount and pointing model and the aim tap live on Start alone (Priority: P1)

### Tests first

- [ ] T055 [US23] Create `crates/finder/web/src/components/SettingsModel.test.tsx` with
  US23-S1. Make owner approval 7's edits from US23, each only as it says, in
  `AimTap.test.tsx`, `AimSource.test.tsx`, `MountSection.test.tsx`,
  `RecordingSection.test.tsx` and `StopTrack.test.tsx` under
  `crates/finder/web/src/components/` (US23-S2), and in `goto.spec.ts` and `simulate.spec.ts`
  under `crates/finder/web/e2e/` (US23-S3). Before T056 US23-S1 fails: Setup holds the model
  and the aim tap.

### Implementation

- [ ] T056 [US23] In `crates/finder/web/src/components/SetupPage.tsx`, remove
  `<MountSection>` and `<AimTap>` and what fed them alone, the other sections kept in their
  order (FR-046); then rebuild `crates/finder/web/dist`.
- [ ] T057 [US23] Run the `lint` and `test` gates with every test approval 7 names from US23
  passing as edited and US10's `SettingsSections.test.tsx` unchanged, then commit the green
  story with `dist` (FR-046; US23-S1, US23-S2 and US23-S3).

## Phase 20: User Story 11 - The site chip leaves the top bar once a kind is set (Priority: P2)

### Tests first

- [ ] T058 [US11] Create `crates/finder/web/src/components/SiteOnStart.test.tsx` with
  US11-S1, US11-S2, US11-S3, US11-S4 and US11-S5. Make owner approval 8's edits, each only as
  it says, in `crates/finder/web/src/components/GuidanceBlock.test.tsx` and
  `crates/finder/web/e2e/session.spec.ts`; `crates/finder/web/src/useSession.test.ts` is not
  edited (US11-S6). Before T059 US11-S1, US11-S2, US11-S3, US11-S4 and US11-S5 fail: the chip
  shows at once and with a kind and opens Setup, and `Set your site` opens Setup.

### Implementation

- [ ] T059 [US11] In `crates/finder/web/src/components/TopBar.tsx`, the site chip rendered
  only while `onSite` is given; in `crates/finder/web/src/App.tsx`, `onSite` handed to the
  top bar only after the session's first good read and while it has no `session_kind`,
  calling `navigate("/start")`, and `Set your site` from the guidance and the next targets
  pushing `/start`; in `crates/finder/web/src/components/GuidanceBlock.tsx`, the line `Set
  your site on Start.` and its `href` `/start` (FR-034); then rebuild
  `crates/finder/web/dist`.
- [ ] T060 [US11] Run the `lint` and `test` gates with every test approval 8 names passing as
  edited and `useSession.test.ts` unchanged and green, then commit the green story with
  `dist` (FR-034; US11-S1, US11-S2, US11-S3, US11-S4, US11-S5 and US11-S6).

## Phase 21: User Story 7 - Settings at `/settings` (Priority: P1)

### Tests first

- [ ] T061 [US7] Create `crates/finder/web/src/components/SettingsPage.test.tsx` with US7-S1
  and US7-S2. Make owner approval 2's US7 renames, each only as it says, in
  `SetupPage.test.tsx`, `ImagingCameraSection.test.tsx`, `McpSection.test.tsx`,
  `StopButton.test.tsx` (its first case), `StopTrack.test.tsx` (its Stop cases) and
  `ToolsPage.test.tsx` under `crates/finder/web/src/components/`, and in `session.spec.ts`,
  `goto.spec.ts` and `mcp.spec.ts` under `crates/finder/web/e2e/` (US7-S3); leave its US26
  renames to US26. Before T062 they fail: no Settings.

### Implementation

- [ ] T062 [US7] In `crates/finder/web/src/App.tsx`, `/settings` rendering the Settings page
  and the `/api/mcp` read there (FR-031), `/setup` still rendering it as today; US18's frame
  picker rule already covers `/settings`, so it stays as it is; in
  `crates/finder/web/src/components/TopBar.tsx`, the `Settings` link where `Setup` was
  (FR-031); in `crates/finder/web/src/components/SetupPage.tsx`, the heading `Settings` and
  its comment (FR-031); then rebuild `crates/finder/web/dist`.
- [ ] T063 [US7] Run the `lint` and `test` gates with every test approval 2 renames in US7
  passing as renamed and those it renames in US26 passing unrenamed, then commit the green
  story with `dist` (FR-031; US7-S1, US7-S2 and US7-S3).

## Phase 22: User Story 26 - The old path to Setup opens Start (Priority: P1)

### Tests first

- [ ] T064 [US26] Create `crates/finder/web/src/components/OldSetupPath.test.tsx` with
  US26-S1. Make owner approval 2's US26 renames, each only as it says, in
  `StopButton.test.tsx` (its case list), `StopTrack.test.tsx` (its idle cases),
  `McpNote.test.tsx` and `MountSkyBanner.test.tsx` under
  `crates/finder/web/src/components/`, and in `simulate.spec.ts` and `tools.spec.ts` under
  `crates/finder/web/e2e/` (US26-S2). Before T065 US26-S1 fails: `/setup` serves Settings.

### Implementation

- [ ] T065 [US26] In `crates/finder/web/src/App.tsx`, `/setup` replaced by `/start` with its
  query and hash at once, at every kind, at load, on `popstate` and after a push (FR-032);
  then rebuild `crates/finder/web/dist`.
- [ ] T066 [US26] Run the `lint` and `test` gates with every test approval 2 renames in US26
  passing as renamed, then commit the green story with `dist` (FR-032; US26-S1 and US26-S2).

## Phase 23: User Story 24 - Start, Settings and Tools in two columns on a laptop (Priority: P2)

### Tests first

- [ ] T067 [US24] Create `crates/finder/web/e2e/frame-settings.spec.ts` with US24-S1. Before
  T068 it fails: Settings, Start and Tools are one column at 1440 px.

### Implementation

- [ ] T068 [US24] In `crates/finder/web/src/components/SetupPage.tsx`, the two columns, one
  grid on its `main` with the header spanning and the sections still siblings in Setup's order
  (FR-035); in `crates/finder/web/src/components/StartPage.tsx` and
  `crates/finder/web/src/components/ToolsPage.tsx`, the two columns by grid placement over the
  same document order (FR-014); then rebuild `crates/finder/web/dist`.
- [ ] T069 [US24] Run the `lint` and `test` gates, every earlier story's tests among them
  unchanged, then commit the green story with `dist` (FR-014, FR-035; US24-S1).

## Phase 24: User Story 8 - The design notes and the glossary name the frame (Priority: P3)

### Tests first

- [ ] T070 [US8] Create `crates/finder/web/src/frameWords.test.ts` with US8-S1, reading the
  files as `crates/finder/web/src/test/files.ts`'s `readWebFile` reads them. Before T071 it
  fails.

### Implementation

- [ ] T071 [US8] In `DESIGN.md`, the Layout breakpoints line, Navigation, `### Start page —
  built`, `### Page bar — built`, `### Status bar and panel — built` (with the status bar
  written in as the exception to the 44px rule), `### Setup page — built` renamed and
  rewritten as `### Settings page — built`, the site chip named in the top bar's words as
  shown only while no session kind is set and the phone note's `with the site set on Start`
  (FR-036); in `.impeccable/design.json`, `Start Page`, `Page Bar` and `Status Bar` added,
  `Setup Page` renamed `Settings Page` with its description, and the top bar entry's `site
  chip` made `site chip while no session kind is set` (FR-036); in `GLOSSARY.md`, **Chart
  rotation**'s "set in Settings" (FR-037). Leave `### Imaging run — built`, the nine sections
  FR-047 names (US25's), the sections that only name Setup (`DESIGN.md:304`,
  `DESIGN.md:329`, `DESIGN.md:331`, `DESIGN.md:362`), the five design file entries FR-044
  names (US15's) and every other entry as it is.
- [ ] T072 [US8] Run the `lint` and `test` gates, then commit the green story (FR-036,
  FR-037; US8-S1).

## Phase 25: User Story 25 - The design notes place every moved part where it is (Priority: P3)

### Tests first

- [ ] T073 [US25] Create `crates/finder/web/src/designPlaces.test.ts` with US25-S1, reading
  `DESIGN.md` as `crates/finder/web/src/test/files.ts`'s `readWebFile` reads it. Before T074
  it fails: the nine sections still place their parts on Setup.

### Implementation

- [ ] T074 [US25] In `DESIGN.md`, the nine sections that place on Setup a part US10, US23 or
  US11 moves, rewritten in FR-047's words, Setup named as the page becoming Settings in those
  nine (FR-047); every other section as US8 left it.
- [ ] T075 [US25] Run the `lint` and `test` gates, US8's `frameWords.test.ts` among them
  unchanged and green, then commit the green story (FR-047; US25-S1).

## Phase 26: User Story 15 - The design file places every part where it is (Priority: P3)

### Tests first

- [ ] T076 [US15] Create `crates/finder/web/src/designFile.test.ts` with US15-S1, reading
  `.impeccable/design.json` as `crates/finder/web/src/test/files.ts`'s `readWebFile` reads
  it. Before T077 it fails: the five entries still place their parts on Setup.

### Implementation

- [ ] T077 [US15] In `.impeccable/design.json`, the descriptions of `Stop`, `Setup MCP
  Section`, `Mount and Pointing Model`, `Imaging Camera` and `Recording` changed in FR-044's
  words, each entry's name and every other entry as they are (FR-044).
- [ ] T078 [US15] Run the `lint` and `test` gates, US8's `frameWords.test.ts` among them
  unchanged and green, then commit the green story (FR-044; US15-S1).

## Execution Order

```text
US14 -> US16 -> US17 -> US1 -> US9 -> US18 -> US2 -> US19 -> US13 -> US3 -> US20 -> US4 -> US21 -> US5 -> US22 -> US6 -> US12 -> US10 -> US23 -> US11 -> US7 -> US26 -> US24 -> US8 -> US25 -> US15
```

- **US14** starts from a `main` that holds every spec of `depends_on_landed`: every page
  story's fixtures (V and I hold `solving_at`) and the browser setups' waits read it.
- **US16** starts once US14 has merged: it records US14's evidence at the solve, by US14's
  helper.
- **US17** starts once US16 has merged: its kind setup waits for US14's `solving_at` on the
  simulated console.
- **US1** starts once US17 has merged: Start reads the checklist through US17's reader, and
  its tests use US17's rig.
- **US9** starts once US1 has merged: with no kind the typed paths open US1's Start, and
  every later story's tests are written with the paths by kind in place.
- **US18** starts once US9 has merged: Start's body before the first read completes US9's
  paths, and its tests read them.
- **US2** starts once US18 has merged: the bar's items follow the kind US9 reads, and its
  Start link reads US1's checklist.
- **US19** starts once US2 has merged: its browser tests measure US2's bar.
- **US13** starts once US19 has merged: the browser tests on the consoles that never solve
  live reach Observe by US2's page bar, and every later story's tests are written with the
  fresh tab's rule in place.
- **US3** starts once US13 has merged: it adds to US1's cards; its tests scope Start's links
  to `Start's foot`, past the bar.
- **US20** starts once US3 has merged: the dialog and More join Start beside US3's actions,
  and its browser test drives Start under the bar.
- **US4** starts once US20 has merged: ①'s push-to choice uses US3's step action.
- **US21** starts once US4 has merged: ③ joins ① on Start, with a test file of its own.
- **US5** starts once US21 has merged: it adds to the same cards, with a test file of its
  own, and to US17's shared fixture module.
- **US22** starts once US5 has merged: the status read uses US17's `usePolling`.
- **US6** starts once US22 has merged: the status bar shows US22's read and grows US2's and
  US19's frame heights.
- **US12** starts once US6 has merged: the panel opens from US6's status bar, and ①'s
  `Open Status` joins US4's card.
- **US10** starts once US12 has merged: the site and the field warning leave Setup once
  Start's cards hold them (US4, US21).
- **US23** starts once US10 has merged: the model and the aim tap leave Setup once Start's
  cards hold them (US5).
- **US11** starts once US23 has merged: the site is set on ① alone, so the chip goes once a
  kind is set and opens Start before.
- **US7** starts once US11 has merged: the renamed tests run with the bar, the status bar,
  the moved sections and the site chip's rule in place.
- **US26** starts once US7 has merged: the old path's renamed tests open `/settings`, which
  US7 serves.
- **US24** starts once US26 has merged: the wide pages hold every card and Settings' own name,
  and its browser test reads `/setup` ending at `/start`.
- **US8** starts once US24 has merged: the words describe the finished frame.
- **US25** starts once US8 has merged: the nine placings, after US8's sections.
- **US15** starts once US25 has merged: the design file's last five entries, after US8's.
- **`[P]`** marks nothing here: each story's implementation follows its tests, and every
  story writes `App.tsx`, `StartPage.tsx`, `SetupPage.tsx`, the console's checklist or the
  words that describe them.
