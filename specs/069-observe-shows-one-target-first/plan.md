# Implementation Plan: Observe Shows One Target First

**Branch**: `069-observe-shows-one-target-first` | **Date**: 2026-12-02 | **Spec**: `spec.md`

## Summary

Once the observing session holds a session kind, the page at `/` shows Observe in place of
today's console view: with no target the region `Pointing` (where the finder camera points),
with one the region `Target` (what it is, pointable or why not, the push words or `On
target`), then the live chart, `In the field`, what to do next (GoTo, Track, Nudge, `Next
target`, the rows of `What to look at next` each with GoTo), a live GoTo card over 067's
counted pointing and destination, and More (the chart header, the turn and tilt, Track's
readout, the field list, the live photo, the sky survey and the switch `Solve rings`). The
chart draws steady dots by brightness unless that switch is on. Under the top bar on every page
a banner says what an MCP client did (062's `GET /api/activity`). From 64rem Observe is two
columns. With no session kind, `/` is today's console view, so no existing test changes. No
route, tool or file of the console's server changes; no npm package is added.

## Technical Context

- **Language**: TypeScript, React 19, Vite, Tailwind, Vitest with Testing Library (jsdom),
  Playwright (Chromium), in `crates/finder/web`.
- **Crates touched**: none outside `crates/finder/web/` (the page and its committed `dist`).
  `DESIGN.md` and `.impeccable/design.json` at the root (US8).
- **Server fields read**: `session_kind` in `GET /api/session` (062 FR-006); `goto.destination`
  (`alt_deg`, `az_deg`, `to_go_deg`) and `mount.counted` (`source`, `alt_deg`, `az_deg`,
  `ra_deg`, `dec_deg`, `time`) (067, `crates/finder/src/goto.rs:680-722`,
  `crates/finder/src/session.rs:639-673`, `crates/finder/src/api.rs:1103-1117`); 062's
  `GET /api/activity` → `{"activity":[{seq, tool, words, target?, at, watch?}]}` (062 FR-033,
  062 plan § US11); today's `POST /api/goto`, `POST /api/stop`, `PUT /api/session`,
  `GET /api/similar`, `/api/live` and `/api/live/preview.jpg`. `useSession` passes `goto` and
  `mount` through whole (`crates/finder/web/src/useSession.ts:42-44`), so their new fields
  reach the page with no change there.
- **Testing**: Vitest page tests over the Observe rig; Playwright on a simulated console of
  069's own (project `observe`, owner approval 1).
- **Constraints**: no host name, network name, place, observer coordinates, CPU count or
  machine timing in any committed text; fixtures use 40° N 75° W and the documentation numbers
  the existing tests use.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, solving, guidance and every server judgement are untouched; the page shows the session, the live report and 067's fields as they answer. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited, and no existing test: every one passes unchanged (§ Shapes that existing tests pin). `playwright.config.ts` gains a project and a server (owner approval 1). `dist` is rebuilt by every story and checked by the gate's freshness command. |
| III. Tests first, independent expectations | Oracles: the fixtures written in spec.md's definitions (ORION2, ROOF and SIMILAR_M42 are real reports), 062's and 067's field names and words, and the scenarios' words. No test reads a constant of page code for an expected value; the dot radius is checked as a ratio of the rule's own numbers. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `package.json`, `package-lock.json`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no network): a disclosure, a steady star chart or a status banner in the page's dependencies (`crates/finder/web/package.json`: React, Vite, Tailwind, Testing Library, Playwright) and in `reference-solutions/` (solvers only). Taken: none as a dependency (the constitution adds no npm package). Reused inside the repository: today's `Chart`, `ChartHeader`, `GoToControl`, `TrackControl`, `NudgeBlock`, `NextTargets`, `FieldList`, `LivePreview`, `SurveyView` and `TargetSheet`, each with an optional prop whose default keeps it as it is; 063's `PageLink` for `Open Start` and `Watch`, and 063's `usePolling` for the activity read; the native `button` with `aria-expanded` for More and Nudge, as 063's cards use. No licence changes. |

## Project Structure

```text
crates/finder/web/src/App.tsx                          US1 (the kind rule, Observe's props, the frame
                                                       chip's prop), US7 (useActivity, the banner)
crates/finder/web/src/components/TopBar.tsx            US1 (the frame chip only with `onFrame`)
crates/finder/web/src/components/ObservePage.tsx       US1 new; US2 (TargetLine), US3 (rows, Search),
                                                       US4 (the slewing line), US5 (More), US6 (steady),
                                                       US8 (the wide grid)
crates/finder/web/src/components/TargetLine.tsx        US2 new; US3 (actions, Track, Nudge), US4 (card,
                                                       done line)
crates/finder/web/src/components/GoToCard.tsx          US4 new
crates/finder/web/src/components/ObserveMore.tsx       US5 new; US6 (the switch)
crates/finder/web/src/components/ActivityBanner.tsx    US7 new
crates/finder/web/src/useActivity.ts                   US7 new
crates/finder/web/src/components/GoToControl.tsx       US3 (`label`, `progress`)
crates/finder/web/src/components/TrackControl.tsx      US3 (`readout`, `recenterOffered`), US5 (`TrackReadout`)
crates/finder/web/src/components/NextTargets.tsx       US3 (`rowAction`)
crates/finder/web/src/components/ChartHeader.tsx       US5 (`level`)
crates/finder/web/src/components/Chart.tsx             US6 (`steady`)
crates/finder/web/src/index.css                        US6 (the dot)
crates/finder/web/src/api.ts                           US4 (destination, counted), US7 (activity)
crates/finder/web/src/test/observe.ts                  US1 new (the rig, K, M42, live, unsolved);
                                                       US2 (aimed, the guidances, the times), US3 (Track),
                                                       US4 (the GoTos), US7 (A1 to A3) add
crates/finder/web/src/components/ObservePage.test.tsx      US1 new
crates/finder/web/src/components/ObserveTarget.test.tsx    US2 new
crates/finder/web/src/components/ObserveActions.test.tsx   US3 new
crates/finder/web/src/components/GoToCard.test.tsx         US4 new
crates/finder/web/src/components/ObserveMore.test.tsx      US5 new
crates/finder/web/src/components/SteadyChart.test.tsx      US6 new
crates/finder/web/src/components/ActivityBanner.test.tsx   US7 new
crates/finder/web/src/observeWords.test.ts                 US8 new
crates/finder/web/playwright.config.ts                 US8 (project `observe`, approval 1)
crates/finder/web/e2e/observe.ts                       US8 new (shared helpers, not a spec file)
crates/finder/web/e2e/observe-page.spec.ts             US8 new
crates/finder/web/dist                                 US1 to US8
DESIGN.md, .impeccable/design.json                     US8
```

## Interfaces

### `api.ts` (US4, US7)

```ts
// US4: 067's fields, as crates/finder/src/goto.rs:680-722 and session.rs:639-673 serialize them.
export interface GoToDestination { alt_deg: number; az_deg: number; to_go_deg?: number }
// GoToProgress gains: destination?: GoToDestination; error_east_arcsec?: number; error_north_arcsec?: number;
export interface CountedPointing { source: "counts"; alt_deg: number; az_deg: number; ra_deg: number; dec_deg: number; time: number }
// SessionMount gains: counted?: CountedPointing;

// US7: 062 FR-033.
export interface ActivityEntry { seq: number; tool: string; words: string; target?: string; at: number; watch?: string }
/** The list under `activity` of a 200 answer, or null for any other answer; never throws. */
export async function getActivity(): Promise<ActivityEntry[] | null>;
```

### App (US1, US7)

- `const guided = session.session_kind !== undefined` (063 plan trap 9: the session, never a
  checklist read). At `/` App renders `ObservePage` while `guided`, else today's `main`
  (`crates/finder/web/src/App.tsx:202-308`) untouched. The top bar's `onFrame` is passed only
  while not `guided` (FR-002). Every other path, the frame picker, the target sheet, the
  sample restore (`crates/finder/web/src/App.tsx:101-105`) and the live, calm and solve state
  stay as they are.
- Observe's props are App's, computed as today (US1 passes them all, so no later story writes
  `App.tsx` but US7): `session` (useLive's `session`), `live`, `report` (App's `report` while
  `showLive`, else null), `label`, `stale`, `previewSeq`, `rotation`, `layers`, `onLayers`,
  `reference`, `selected`, `onSelect` (`setSelected`), `site`, `sigma` (`settings.sigma ?? 8`),
  `put`, `onChange` (`changed`), `onTarget` (opens the target sheet), `onSetup`
  (`navigate("/setup")`, which 063 FR-034 maps) and `onNavigate` (`navigate`).
- US7: `useActivity(guided)` once in App and `<ActivityBanner …>` after `MountSkyBanner`
  (`crates/finder/web/src/App.tsx:182`), outside the top bar and every page's `main`.

### Components

- `ObservePage(props)` (`src/components/ObservePage.tsx`, US1): a `<main>` with today's console
  view's classes (`page-width grid … px-4 pt-3 pb-16 …`) and, in document order: the region
  `Pointing` (`<section aria-label="Pointing">`) or, from US2, `TargetLine`; the chart area
  (Chart, live, as `crates/finder/web/src/App.tsx:255-264`, inside a `div`; or the waiting
  line with `<PageLink href="/start">Open Start</PageLink>`; from US4 the slewing line); the
  `In the field` line (`<p data-field>`); from US3 `NextTargets` with `rowAction` and `Search
  every target`; from US5 `ObserveMore`. US8 places the chart area by grid (`lg:col-start-2
  lg:row-start-1 lg:row-span-5` and the inner `lg:sticky` of
  `crates/finder/web/src/App.tsx:253-254`), the rest in column 1, the order unchanged.
- `TargetLine({ session, stale, onSetup, onChange, onTarget })` (`src/components/TargetLine.tsx`,
  US2): `<section aria-label="Target">` with the `<h1>`, the kind line and the status (FR-006).
  The push words follow GuidanceBlock's rounding
  (`crates/finder/web/src/components/GuidanceBlock.tsx:103-110`) and its age wording
  (`:23-31`): `GuidanceBlock.tsx` is not written, so TargetLine carries its own copies with a
  comment naming their source, and the console view keeps its file. US3 adds, in order after the status: the actions row (GoToControl with
  `label` and `progress={false}`, `or push the tube there`, the Track-is-on line, `Next
  target`, `GoTo again`, the `Nudge` button), `TrackControl` with `readout={false}`, and the
  Nudge block while open. US4 puts `GoToCard` in place of the status while a GoTo runs or has
  stopped, and the done line and `GoTo corrections` after the status while it is done.
- `GoToCard({ session, onChange, corrections })` (`src/components/GoToCard.tsx`, US4):
  `<section aria-label="GoTo">`. `useCorrections(session)` (exported from the same file,
  called in TargetLine) keeps FR-013's list in component state: it empties at a read with
  `goto.state` `slewing` and `correction` 0 and at a change of `session.target?.id`, and
  appends `{ correction, error }` when `goto.error_arcsec` is not null and differs from the
  last kept. The phase words: `slewing` → `slewing`, `solving` → `solving`, `correcting` →
  `planning correction`; the steps' current one: `Slew`, `Solve`, `Correct`. `Cancel GoTo`
  calls `postMotion("/api/stop")` then `onChange`.
- `ObserveMore({ report, label, sigma, session, previewSeq, rotation, reference, onSelect })`
  (`src/components/ObserveMore.tsx`, US5): the button `More` (`aria-expanded`,
  `aria-controls`) and, while open, `<section aria-label="More">` holding FR-016's blocks in
  order; US6 adds `rings` and `onRings` and the switch `Solve rings` (`role="switch"`,
  `aria-checked`) after the field list.
- `ActivityBanner({ entry, path, onClose, onNavigate })` (`src/components/ActivityBanner.tsx`,
  US7): `<section aria-label="MCP activity">` with `<p>` of the words, the `Watch` `PageLink`
  and `Close`; `useActivity(on)` (`src/useActivity.ts`) reads `getActivity` through 063's
  `usePolling(read, 5000)` while `on`, keeps the highest `seq` seen at the first good read and
  the highest closed, and answers the newest entry above both.
- **Optional props, defaults as today** (FR-007 to FR-010, FR-016, FR-017): `GoToControl`
  `label?: string` (`"GoTo"`) and `progress?: boolean` (`true`); `TrackControl`
  `readout?: boolean` (`true`), with `recenterOffered(session)` exported (the expression at
  `crates/finder/web/src/components/TrackControl.tsx:35-36`, used by TrackControl itself) and,
  from US5, `TrackReadout({ session })` exported and rendered by TrackControl where its `dl`
  stands (`:68-85`), the same elements; `NextTargets` `rowAction?: (row: { id: string; down:
  boolean }) => ReactNode`, drawn as a fifth grid column of `Row`
  (`crates/finder/web/src/components/NextTargets.tsx:55-85`) only when given, `down` true for
  a suggestion with `up` false; `ChartHeader` `level?: 1 | 2` (`1`); `Chart`
  `steady?: boolean` (`false`); `TopBar` `onFrame?: () => void`, the chip
  (`crates/finder/web/src/components/TopBar.tsx:77-93`) drawn only with it.

### The steady chart (US6)

`dotRadius(mag) = Math.min(3, Math.max(1, 3 - 0.3 * mag))` CSS pixels, in image pixels
`dotRadius(mag) * u` (`u` as `crates/finder/web/src/components/Chart.tsx:159`). With `steady`,
`stars` is the whole `report.stars` (not filtered by `matched` and `expected`,
`crates/finder/web/src/components/Chart.tsx:165`), and `StarSymbol` draws `<g class="mark-dot"
data-star>` with `<circle class="dot">`, the hit circle and the name as today; the figcaption
holds `PickedLine` when a mark is picked and nothing else. CSS: `.mark-dot circle.dot { fill:
var(--color-on-photo-2); stroke: none; }`, no new colour (`crates/finder/web/src/theme.test.ts`
reads every colour's night value). Label layout keeps its obstacles from `ringRadius`.

### Playwright (US8)

`observeURL = "http://127.0.0.1:8101"`; the `default` project's `testIgnore` gains
`"**/observe-*.spec.ts"`; a project `{ name: "observe", testMatch: "**/observe-*.spec.ts",
workers: 1, use: { baseURL: observeURL } }` spread into `projects` only when `externalURL` is
unset, with the comment "A session kind, once set, cannot be unset (062 FR-007): the Observe
tests run only on a console of their own, never against FINDER_URL."; and
`server(8101, "observe", "--simulate --sim-start 2026-01-16T02:00:00Z")` in the servers list,
left out with `FINDER_URL` as the others are. `e2e/observe.ts` exports `offRed` (as
`crates/finder/web/e2e/imaging.spec.ts:7-24`), `fits` and `aim(request)`, the steps of spec.md's
"aimed in the browser". 063's project `setup` and its port 8100 stay as 063 writes them.

## What was read, and what was not run

Read at 92ec58a4: the page's `App.tsx`, `TopBar.tsx`, `GuidanceBlock.tsx`, `GoToControl.tsx`,
`TrackControl.tsx`, `NudgeBlock.tsx`, `Chart.tsx`, `ChartHeader.tsx`, `FieldList.tsx`,
`NextTargets.tsx`, `SurveyView.tsx`, `LivePreview.tsx`, `TargetSheet.tsx`, `McpNote.tsx`,
`calm.ts`, `labels.ts`, `useLive.ts`, `useSession.ts`, `useSolve.ts`, `api.ts`, `index.css`,
`playwright.config.ts`, `scripts/e2e.sh`; every test that renders `<App />` (14 Vitest files)
or opens `/` in a browser (17 e2e files), and every test of a block this spec gives a prop
(§ Shapes that existing tests pin); the fixtures `orion2.json`, `roof.json`,
`similar-m42.json`, `session-track.json` and `session-goto-m42.json`; the server's guidance
(`crates/finder/src/pushto.rs:82-165`), 067's progress and counted pointing
(`crates/finder/src/goto.rs:680-722`, `crates/finder/src/session.rs:639-673`,
`crates/finder/src/api.rs:1086-1117`), the routes (`crates/finder/src/api.rs:640-679`) and the
target lookup (`crates/finder/src/targets.rs:316-325`); 062's, 063's (folded draft at
7cddac8b, its cynical review round 1), 066's, 067's and 071's trios; `DESIGN.md`,
`.impeccable/design.json`, `GLOSSARY.md`, the constitution, `docs/adr/` and `ergane.yaml`; the
boards and decision files named in spec.md's frontmatter. Nothing was built or run (the
owner's rule of 2026-12-01: probes after review, § Prerequisites).

Sizes were estimated from landed page stories, each whole diff with `dist` left out
(`git diff <parent> <commit> -- . ':(exclude)crates/finder/web/dist' | wc -c`), measured here:
055 US5 (936b140d, NudgeBlock with its test and browser test, 9 files, 497 lines) 27,504 B;
058 US4 (e6b92e5d, PreviewBlock, 6 files, 597 lines) 28,089 B; 050 US5 (c75a6e76, the Tools
page's alignment block, 9 files, 547 lines) 28,304 B; 051 US4 (f6d4f5fd, the focus block on
Tools, 7 files, 505 lines) 26,398 B; 042 US9 (5d8f5353, the imaging run block and its words,
893 lines) 44,188 B; 060 US4 (c46e735d) 26,167 B; 038 US3 (1c2b427b, Track's Recenter, 159
lines) 17,322 B; about 55 B per changed line. 063's estimates (US1 23.5 KB, US6 23.8 KB) were
read for the same kinds of story.

## Read from the diff, not from a test

- No `package.json` or lock change; no new npm package.
- `App.tsx`'s console view (`crates/finder/web/src/App.tsx:202-308`), `FirstRun` and
  `ErrorNote` are unchanged; only the branch that picks Observe and the frame chip's prop are
  added (US1), and the banner (US7).
- Every optional prop's default leaves its block's DOM as it is.
- `TargetLine`'s `push`, `tenths` and age wording are copies of GuidanceBlock's, with a
  comment naming the source; `GuidanceBlock.tsx` is not written.
- Observe opens no `EventSource` of its own; it takes App's live report.
- The activity is read only while the session holds a kind, through `usePolling`.
- `playwright.config.ts` gains only the project, its server, its comment and the ignore.
- No committed text names a host, network, place, observer or machine timing.
- `dist` is the build of the story's source.

## Shapes that existing tests pin

Every test that touches a file a story writes, with why it passes unchanged. None is edited.

- **`App.tsx` (US1, US7).** The 14 Vitest files that render `<App />`
  (`App.test.tsx`, `App.calm.test.tsx`, `App.live.test.tsx`, `App.rotation.test.tsx`,
  `App.target.test.tsx`, `components/ImagingCameraSection.test.tsx`, `ImagingPage.test.tsx`,
  `McpNote.test.tsx`, `McpSection.test.tsx`, `MountSkyBanner.test.tsx`, `SetupPage.test.tsx`,
  `StopButton.test.tsx`, `StopTrack.test.tsx`, `ToolsPage.test.tsx`) and the 17 e2e files that
  open `/` stub or run sessions with no `session_kind` (no stub names it; no browser test sends
  `PUT /api/setup/kind`, 063 plan trap 2): `/` is today's console view, the frame chip stays,
  no activity is read. `crates/finder/web/src/App.live.test.tsx:86-106` counts `EventSource`s
  at `/`: Observe opens none.
- **063's tests (by the time this spec builds, existing tests).** With no `session_kind`
  (`StartPage.test.tsx`, `PageBar.test.tsx`, `StartActions.test.tsx`, `StartCards.test.tsx`,
  `StartTools.test.tsx`, `StatusPanel.test.tsx` and US7-S1 of `SettingsPage.test.tsx`), nothing
  changes; US1-S7 presses `Frames` with V's checklist and a session with no `session_kind`, so
  the chip is there. With `session_kind` (`SettingsPage.test.tsx`'s US7-S2 to US7-S4): US7-S4
  renders `/`, now Observe, and presses the banner's `Site 40.0° N` and `Settings`, both kept
  (decision 9 (a)); its rig answers `/api/activity` with junk, which FR-019 ignores. 063's
  `frame-*.spec.ts` on the setup console with a kind open `/` and assert the page bar, the
  status bar, the dialog `Choose a target` and that the page fits: the top bar keeps `Choose
  target`, and FR-022 makes Observe fit at 390, 412, 1280 and 1440 px.
- **`TopBar.tsx` (US1).** `crates/finder/web/src/components/StopButton.test.tsx:97`,
  `crates/finder/web/src/components/ToolsPage.test.tsx:82`,
  `crates/finder/web/src/App.live.test.tsx:171` and `crates/finder/web/src/App.calm.test.tsx:143`
  press the frame chip (named `Frames`, or `Live frame 42` and `Live frame 44` once a frame is
  charted) with no kind: App passes `onFrame`. The header holding `Finder home`, one
  `Stop` and the site chip (`crates/finder/web/src/useSession.test.ts:106`,
  `crates/finder/web/e2e/session.spec.ts:130`) are untouched.
- **`Chart.tsx`, `index.css` (US6).** `Chart.test.tsx`, `ChartAim.test.tsx`,
  `ChartLive.test.tsx`, `ChartRotation.test.tsx` (it also reads `index.css`'s rotation rules,
  `:99-101`, kept), `ChartSeen.test.tsx`, `ChartUp.test.tsx`, `ImagingField.test.tsx`,
  `PlanetTarget.test.tsx`, `TargetMark.test.tsx` and `labels.test.ts` render `Chart` without
  `steady`; `theme.test.ts` finds no new colour; `offline.test.ts` finds no URL in the new rule.
- **`ChartHeader.tsx` (US5).** `ChartHeader.test.tsx` renders it with no `level`: `h1`.
- **`GoToControl.tsx` (US3).** `GoToControl.test.tsx`, and `GuidanceBlock.test.tsx`,
  `GuidancePush.test.tsx`, `NudgeBlock.test.tsx` and `TrackControl.test.tsx` through
  `GuidanceBlock`, render it with no `label` or `progress`: the button `GoTo` and its progress
  line.
- **`TrackControl.tsx` (US3, US5).** `TrackPush.test.tsx`, `TrackControl.test.tsx`,
  `StopTrack.test.tsx` and `crates/finder/web/e2e/tracking.spec.ts:114-119` find its region,
  switch, status, Recenter and readout terms: with no `readout` prop it renders the same
  elements, `TrackReadout` drawing the `dl` where it stood.
- **`NextTargets.tsx` (US3).** `NextTargets.test.tsx`, `ChartRotation.test.tsx`,
  `SetupPage.test.tsx` and `crates/finder/web/e2e/session.spec.ts:148-156` (each row's
  `listitem`, its `span.italic`, `47° up` and `below 15°`, and no button `Set your site`)
  render it with no `rowAction`: no button in a row.
- **`api.ts` (US4, US7).** Type additions and one new function; no test reads the types.
- **`playwright.config.ts` (US8).** Every browser test: the `default`, `session`, `simulate`
  and 063's `setup` projects keep their files; `default` ignores `observe-*.spec.ts`.
- **`DESIGN.md`, `.impeccable/design.json` (US8).**
  `crates/finder/web/src/components/ImagingRunBlock.test.tsx:365-372` (`### Imaging run —
  built` and its entry once), `crates/finder/web/src/nightPicture.test.ts:64-69` (the night
  picture sentence), 063's `frameWords.test.ts` (its four headings once, `Breakpoints in use:
  40rem`, `80rem (the page bar moves into the top bar)` and `the exception to the 44px rule`
  once, no `the Setup link`) and 066's words test (US9): US8 adds three sections and three
  entries, repeats none of those phrases and changes no line they read.

## User Story 1 - Observe and its rule

The kind rule in App, the frame chip's prop, `ObservePage` with the region `Pointing`, the
chart area, the waiting line and `In the field`; the Observe rig `src/test/observe.ts` (the
rig, K, M42, `live`, `unsolved`); `ObservePage.test.tsx`. No browser test: US8 adds the
project and Observe's.

## User Story 2 - The target line

`TargetLine` with the heading, the kind line and the status; `aimed`, the guidances and the
times in `src/test/observe.ts`; `ObserveTarget.test.tsx`.

## User Story 3 - What to do next

`GoToControl`'s `label` and `progress`; `TrackControl`'s `readout` and `recenterOffered`;
`NextTargets`' `rowAction`; TargetLine's actions row, Track and Nudge; Observe's rows and
`Search every target`; TRACKING, PUSHED and SATURN in `src/test/observe.ts`;
`ObserveActions.test.tsx`.

## User Story 4 - The GoTo card

The `api.ts` types; `GoToCard` and `useCorrections`; TargetLine's card, done line and list;
Observe's slewing line; the GoTos in `src/test/observe.ts`; `GoToCard.test.tsx`.

## User Story 5 - More

`ChartHeader`'s `level`; `TrackReadout`; `ObserveMore`; `ObserveMore.test.tsx`.

## User Story 6 - The steady chart

`Chart`'s `steady` and the dot's CSS; the switch `Solve rings` in More; Observe's `steady`;
`SteadyChart.test.tsx`.

## User Story 7 - The MCP activity banner

`getActivity`; `useActivity`; `ActivityBanner`; App's banner; A1 to A3 in
`src/test/observe.ts`; `ActivityBanner.test.tsx`.

## User Story 8 - Wide, in a browser, and the words

Observe's grid; the Playwright project; `e2e/observe.ts`; `observe-page.spec.ts`;
`DESIGN.md`, `.impeccable/design.json` and `observeWords.test.ts`.

## Verification (every story, before proposing)

- **The factory gates** (`ergane.yaml` at 92ec58a4):
  - `lint` = `cargo fmt --all --check`,
    `cargo clippy --workspace --all-targets --all-features --locked -- -D warnings`,
    `RUSTDOCFLAGS="-D warnings" cargo doc --workspace --no-deps --all-features --locked`
    and `RUSTDOCFLAGS="-D warnings" cargo doc -p finder --no-deps`;
  - `test` = `cargo nextest run --workspace --all-targets --all-features --locked`,
    `cargo test --workspace --locked --doc`, and then, in `crates/finder/web`,
    `npm ci --no-audit --no-fund`, `npm run typecheck`, `npm run format:check`,
    `npm test`, `npm run build`, `git status --porcelain -- dist | (! grep .)` and
    `CI=1 npm run e2e`.

  Every story runs both, and the judge sees their results.
- **CI in the merge queue** runs every required `ci.yml` job.

## Prerequisites before this spec is flipped to `ready`

1. **The earlier specs have landed**: every spec in `depends_on_landed`. Not met at 92ec58a4:
   062 (US13, US1 to US3 merged), 063 (a draft on `specs/063-draft`; the validator reports its
   folder missing until it lands, which is expected) and 066 (US1 to US5 and US11 merged) have
   not landed. Once they have, re-anchor: read every `path:line` again, re-run the validator
   and the dry preflight, name 066's and 063's stories as the last writers of `api.ts`,
   `App.tsx`, `TopBar.tsx`, `Chart.tsx`, `index.css`, `playwright.config.ts`, `DESIGN.md`,
   `.impeccable/design.json` and `dist` in § Refinement Record, and take 063's final names
   for `PageLink`, `usePolling`, `Pages`, the setup console and its port.
2. **`session_kind` reaches the page's session.** `useSession`'s `request` keeps only the
   fields it names (`crates/finder/web/src/useSession.ts:29-53`), and 063's plan names
   `session_kind` in `api.ts` alone (063 US7). A finding for 063's fold: its US7 adds the one
   line (`...(body?.session_kind != null && { session_kind: body.session_kind })`) and its
   `useSession.ts` write, or its own US7-S2 fails. Check at the re-anchor that 063 landed with
   it; this spec writes no `useSession.ts`.
3. **062's shapes as built**: `GET /api/activity`'s `{"activity":[…]}`, its words and
   `watch`, `session_kind` in `GET /api/session` and `PUT /api/setup/kind`, read on 062's
   landed code.
4. **The owner decisions are answered and the approvals given.** Not yet (nine decisions).
5. **A cynical review of this trio, then probe builds from this text alone** (the owner's
   rule of 2026-12-01: stories estimated at 22 KB or more, or with a new number or state
   rule): US1 (22 KB, 76 %; the kind rule), US2 (`On target`, decision 4), US4 (the
   corrections' log and the card's states), US6 (the dot's radius rule), US7 (the banner's
   seen and closed rule) and US8 (the phone's first screen, measured, § Risks). US3 and US5
   are read only and their old tests checked by reading.

## Outside the factory

- **A field night** on the owner's phone and the Surface, written here and not run: with a
  kind set, Observe's first screen with a target at night (the heading, the push words, Track
  and the chart above the page bar); the steady dots against the real sky and the switch
  `Solve rings` when a solve looks wrong; a GoTo's card while the mount slews (the counted
  pointing moving, the distance falling, each correction listed), and Cancel; a push by hand
  with Track on (Recenter in place of Nudge, Track following every push, even while no frame
  solves); the rows' GoTo; the banner while an MCP client acts; Observe wide on the Surface;
  and whether the owner opens the sky survey under More (U7).
- **Later specs**: 064's words for every line here; 070's Image; decision 6 (b)'s server
  story with G20's sheet; the eyepiece question with the line-up (decision 8); 066's preview
  frames block, whose place on Observe is More.

## Plan traps

They bind every story.

1. **One evidence budget.** *Check:* each story's whole diff stays under 60 % of 65,536 B
   (39,321 B), measured with `git diff <base> -- . ':(exclude)crates/finder/web/dist' | wc -c`
   from the previous story's tip. Estimates (× 1.35 for the factory's overrun, as a share of
   the line), against § What was read's stories: US1 22.0 KB (76 %: a page, the rig module,
   five page tests, App's branch); US2 16.0 KB (55 %); US3 21.0 KB (72 %: three blocks' props,
   the actions row, the rows' handler, six tests); US4 19.5 KB (67 %); US5 13.5 KB (46 %: the
   readout's move is about 2 KB of it); US6 9.0 KB (31 %); US7 14.5 KB (50 %); US8 18.0 KB
   (62 %: a browser file like 055 US5's, the config, the words). A probe story must measure
   under 29,127 B. If US1's probe measures over it, `In the field` and US1-S3 move to US2; if
   US3's does, the rows (FR-010, FR-011, US3-S5, US3-S6) become a story of their own after it;
   if US8's does, the words (FR-023, US8-S5) do. Each cut is the seat's, before the flip.
2. **No kind, no guide.** *Check:* App decides by `session.session_kind`, never by
   `GET /api/setup` (063 plan trap 9); no test in the `default`, `session`, `simulate` or
   `setup` projects of 069 sets a kind (only `observe-*.spec.ts` does, on its own console);
   every Vitest scenario that wants Observe puts `session_kind` in its session (K); US1-S4 and
   US7-S3 prove the rule's other side.
3. **A later story never changes what an earlier story's test finds** (the lesson of 062's
   US3/US4 and 063's review). An earlier story's test file is an existing test: no story
   writes a test file an earlier one created, and each adds its own. `src/test/observe.ts` and
   `e2e/observe.ts` are shared fixture modules: a later story adds exports to them, lists them
   in its `writes`, and changes no export already there (`observe(session, answers)` takes the
   later stories' answers, so its own code never changes). The queries each story's tests
   make, and why no later story changes what they find:
   (a) **US1**: the region `Pointing` (exact) and its heading level 1 (`Observe`, `Orion`,
   `No match`): US2 replaces the region only with a target, and US1's sessions (K) have none;
   US5's chart header is level 2 and in More, which no US1 test opens. The text `Waiting for
   the finder camera's first live solve.` and the link `Open Start`: no later story adds
   either. No `footer` in `main`: none is added. The banner's no `Frames` and no `Live frame
   42`: kept. The image
   `Chart of Live frame 42 with the solution drawn on it` (exact): US6 changes the marks, not
   the name; US4 hides it only while a GoTo slews, and K has no `goto`. The text `In the
   field: M42 · M78 · M43 · 67 stars` (exact): US5's field list heading `In the field` is in
   closed More and is not that text. Document order (region, image, line): US8 places by
   grid, the order unchanged. `Frame Live frame 43`, `Chart a frame`, `Chart the Orion
   sample` and `POST /api/solve` (by URL): unchanged by every later story.
   (b) **US2**: the region `Target` (exact), its heading, texts it holds (`contains`, never
   the region's whole text), `[data-push]`'s exact text and its absence for ON and stale, one
   `<time>` for NEVER, and no `Pointable now` without guidance: US3 adds to the region the
   actions, Track (with no `<time>`, no `[data-push]`, and with no `track` in US2's sessions
   only the switch) and Nudge; US4 adds the card and the done line only with a `goto`, which
   US2's sessions (aimed) do not have; More and the banner sit outside the region.
   (c) **US3**: buttons by exact name inside the region `Target` (`GoTo M42`, `Nudge`, `Next
   target`, `GoTo again`, `Recenter M42`), the region `Track` and its status by role and text,
   the region `Nudge`, the rows' buttons by exact name inside their list items, and "no button
   whose name begins `GoTo`" with no mount: US4's card shows only with a `goto` (none in US3's
   sessions); More is closed; the banner shows nothing (the rig answers `{"activity":[]}`). "No
   text `Tracking error (RMS, last minute)` in the region": US5 puts the readout in More,
   outside the region. Requests by URL and their order.
   (d) **US4**: the region `GoTo` within `Target`, the lists `GoTo steps` and `GoTo
   corrections` by name, `aria-current`, the alert by role and text, `Cancel GoTo`, the
   slewing line and the chart's absence while slewing: US5 to US8 add nothing inside
   `Target` and keep the chart's name.
   (e) **US5**: `More`'s `aria-expanded`, the region `More`, the region labelled by the level-2
   heading `Orion`, the texts, terms and values, the heading `In the field`, the images and
   the survey button, "one heading `Orion`", and for K no level-2 heading, no text beginning
   `turn ` and no survey button: US6 adds to More only the switch `Solve rings`, which is
   none of those.
   (f) **US6**: `circle.dot` and `circle.ring` counted inside the chart's figure (never in the
   document), the switch, and the group `Show on the chart`: US7 and US8 change neither.
   (g) **US7**: the region `MCP activity`, its words, `Watch` and `Close`, requests to
   `/api/activity` by URL, the path and the heading `Imaging`: US8 changes none.
   (h) **063's queries at `/` with a kind** (`SettingsPage.test.tsx` US7-S4 and the
   `frame-*.spec.ts` files): the banner's `Site 40.0° N`, `Settings`, `Pages`, the status
   bar's button, `Choose target` and the dialog `Choose a target`, and fitting: 069 removes
   from the banner only `Frames` (no 063 test with a kind presses it) and adds the region `MCP
   activity` outside the banner.
   *Check:* every earlier test passes unchanged at each story's tip.
4. **Every rig and fixture fact stated and true** (the lesson of 063's review). The rig
   answers what spec.md's definitions say and nothing else: `PUT /api/session` answers the
   session as it stands, so a row's GoTo leaves M42 the target in the rig (US3-S5 asserts the
   requests, not a new target); every write but that `PUT` answers `200` `{}`; `/api/activity`
   answers `{"activity":[]}` unless the scenario's `answers` say otherwise. A live report
   carries the session's guidance, because a live pointing newer than the session's
   (`pointing_seq` 8 against aimed's `seq` 7) replaces the session's guidance
   (`crates/finder/web/src/useLive.ts:44-57`); US4-S3 emits live(DONE) for that reason. K's
   mount is connected and still; SLEW's moves (`moving` true, `counted` present); CORRECT,
   DONE and STOPPED are still. aimed's pointing is one second old at `TIME`, so a scenario
   that advances 6 s sees it stale. TRACKING's readout shows `Longest exposure (1 px smear)`
   only with `imaging_camera`, which each scenario using it adds. ROOF does not solve; ORION2's
   facts are in spec.md's definition of live(s). *Check:* each scenario's Given names only
   these, and US3's, US2's and US1's sessions carry no `goto`.
5. **The shared blocks' defaults keep today.** *Check:* each new prop's default renders the
   same elements, classes and attributes (§ Shapes); the blocks' own tests run unchanged in
   each story's development checks.
6. **Locators in the block's own region.** Observe's controls are asserted inside the region
   `Target`, `Pointing`, `GoTo`, `More`, `Track`, `Nudge`, `MCP activity` or the row's list
   item, by exact name; the chart's marks inside its `figure`.
7. **Night mode.** Observe (with More open) and the banner each have a night screenshot with no
   off-red pixel (US8-S2, US8-S4); every new element uses the page's colour tokens.
8. **Fake timers with `<App />`.** `useSession` polls every 500 ms with a mount
   (`crates/finder/web/src/useSession.ts:64`): assertions count requests by URL only.
9. **Times by their `dateTime`**, never by the formatted text, which follows the test's time
   zone.
10. **The phone's first screen** (the lesson of 063's review). With 063's 2rem status bar and
    3.5rem fixed page bar, a 390 by 844 phone keeps about 788 px above the bar; Observe with a
    target spends, by today's classes, about 88 px on the top bar and status bar, about 330 px
    on the region `Target` (heading on two lines, kind line, push words, the actions row on two
    lines, Track) and about 250 px on the chart's image, about 700 px in all. *Check:* US8-S1
    measures it at 390 by 844 and 412 by 915; US8's probe reports the margin.
11. **No timing, place or host in committed text.**

## Risks

- **The first screen** (trap 10): if US8's probe finds the chart's image under the page bar
  at 390 by 844, the seat takes it to the owner before the flip; the smallest change is
  Track's line after the chart (o-on-target draws it above).
- **063 is a draft.** Its names (`PageLink`, `usePolling`, `Pages`, the setup console and port
  8100) and its `TopBar.tsx`, `App.tsx`, `Chart.tsx`, `index.css` and `playwright.config.ts`
  edits land first; the re-anchor reads them (§ Prerequisites 1). Its US7-S4 renders Observe
  once this spec lands (§ Shapes).
- **`session_kind` through `useSession`** (§ Prerequisites 2).
- **066 lands between the draft and the flip** and writes `api.ts`, `playwright.config.ts`,
  `DESIGN.md`, `.impeccable/design.json` and `dist`.
- **The corrections' log** is the page's: a reload starts it from the read it meets, and a GoTo
  whose error repeats a value lists it once.
- **One more request every 5 s per window** for the activity, only with a kind.
- **The steady dots' size** (decision 2) is the boards'; the field night judges it.
- **Two GoTo buttons** cannot show at once: the card's `GoTo again` replaces the row's while a
  GoTo has stopped (FR-015); the rows' `GoTo <id>` names another target.

## Refinement Record

Drafted on 2026-12-02 by the plate-solver operator seat's spec agent against `main` at
92ec58a4, from the owner's split and UX decisions of 2026-11-30, the old-to-new map, the
boards, 063's folded draft and 062's, 066's, 067's and 071's trios; nothing built or run
(§ What was read). Writes come from the task text. Shared writes name the spec story that
last wrote the same file on `main` at 92ec58a4; 063 (a draft, in `depends_on_landed`) writes
`App.tsx`, `TopBar.tsx`, `Chart.tsx`, `index.css`, `playwright.config.ts`, `DESIGN.md`,
`.impeccable/design.json` and `dist`, and 066 (building, in `depends_on_landed`) `api.ts`,
`playwright.config.ts`, `DESIGN.md`, `.impeccable/design.json` and `dist`; the re-anchor names
their stories (§ Prerequisites 1). Within the spec, each story's files written by an earlier
one are ordered by `depends_on_merged`; `src/test/observe.ts` and `e2e/observe.ts` are shared
fixture modules (§ Plan traps 3). Every choice the record rests on is an owner decision or
approval in spec.md, none answered yet: decision 1 for US1 and US7; 4 for US2; 5 for US4; 3
for US5; 2 for US6; 7 for US7; 6, 8 and 9 for what is left out; approvals 1 and 2, given by
the flip, for US8.

```yaml
version: 1
reviewed_revision: 92ec58a4b2510c375016c19b53d541a38b4e98d3
stories:
  US1:
    tests:
      - path: crates/finder/web/src/components/ObservePage.test.tsx
        status: new
        disposition: add
        assertion: "K, no live report: main's region Pointing holds the heading level 1 Observe; main holds Waiting for the finder camera's first live solve. and the link Open Start /start; no footer in main; no banner button Frames; no heading Chart a frame and no button Chart the Orion sample"
        decision: "spec.md:US1-S1"
      - path: crates/finder/web/src/components/ObservePage.test.tsx
        status: new
        disposition: add
        assertion: "K with live(K) emitted: region Pointing holds Pointing at, heading level 1 Orion, 05h 40m 46s, -04 14 46, solved 0 s ago; image Chart of Live frame 42 with the solution drawn on it; In the field: M42, M78, M43, 67 stars; region before image before that line; no banner button Live frame 42; no waiting line"
        decision: "spec.md:US1-S2"
      - path: crates/finder/web/src/components/ObservePage.test.tsx
        status: new
        disposition: add
        assertion: "K with the unsolved live report: region Pointing holds heading level 1 No match and 12 stars in the last frame; image Frame Live frame 43; no text beginning In the field:"
        decision: "spec.md:US1-S3"
      - path: crates/finder/web/src/components/ObservePage.test.tsx
        status: new
        disposition: add
        assertion: "K without session_kind: today's console view, heading Chart a frame, button Chart the Orion sample, the banner's button Frames, and no region Pointing"
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/src/components/ObservePage.test.tsx
        status: new
        disposition: add
        assertion: "K with finder.frame orion2.jpg stored and POST /api/solve answered ORION2: the restore sends POST /api/solve, yet region Pointing keeps the heading Observe and main the waiting line, with no image named Chart of"
        decision: "spec.md:US1-S5"
      - path: crates/finder/web/src/App.live.test.tsx
        status: existing
        disposition: preserve
        assertion: "the live console with no session kind: streams, live charts, the preview below the legend and one EventSource at /, as 013 and 020 word them (unchanged)"
        decision: "spec.md:FR-001"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        status: existing
        disposition: preserve
        assertion: "Frames pressed at / with no session kind opens the frame picker beside Stop (unchanged)"
        decision: "spec.md:FR-002"
    preserved_behavior:
      - "with no session kind / is today's console view: frame chip, Chart a frame, sample restore, layers, rings, health line"
      - "every page but / is as 063 leaves it"
    checks:
      development:
        - "npm test -- ObservePage App StopButton ToolsPage StopTrack McpNote MountSkyBanner"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/TopBar.tsx
      - crates/finder/web/src/components/ObservePage.tsx
      - crates/finder/web/src/components/ObservePage.test.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/App.tsx
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "069 depends_on_landed 055, whose US5 last changed App.tsx (936b140d); 063 (a draft, in depends_on_landed) writes it in its US1, US2, US5, US6 and US7: plan.md § Prerequisites 1"
      - path: crates/finder/web/src/components/TopBar.tsx
        other_spec: 031-imaging-frames-on-console
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 031, whose US7 last changed TopBar.tsx (11e9f60f); 063 writes it in its US2, US6 and US7: plan.md § Prerequisites 1"
      - path: crates/finder/web/dist
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US3
        disposition: merge_order
        reason: "069 depends_on_landed 068, whose US3 last rebuilt dist (63ca57be); 063 and 066 rebuild it: plan.md § Prerequisites 1"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/web/src/components/ObserveTarget.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH): region Target (exact) holds heading level 1 M42, Great Orion Nebula; Nebula with cluster, Pointable now; [data-push] reading right 2.7 degrees, down 1.4 degrees; 5.5 degrees away, pointing 1 s ago; heading before [data-push]; no region Pointing"
        decision: "spec.md:US2-S1"
      - path: crates/finder/web/src/components/ObserveTarget.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON): the region's text holds On target, 14 arcsec and no [data-push]; ON less separation_deg: On target and no text matching On target followed by a dot"
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/src/components/ObserveTarget.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) after 6 s: Pointing stale and no solve for 7 s, no [data-push]"
        decision: "spec.md:US2-S3"
      - path: crates/finder/web/src/components/ObserveTarget.test.tsx
        status: new
        disposition: add
        assertion: "BELOW: Below the horizon class line, M42 below the horizon, time elements 09:30Z, 12:00Z and 16:00Z after Rises, Transits, Sets; LOW: M42 too low, under your 15 degrees and the three times; NEVER: It never reaches 15 degrees at this site. and one time after Transits; SUN: inside the Sun guard and the 15 degree sentence; NOSITE: A site is needed. and Set your site /setup, whose press leaves the path /start by pushState"
        decision: "spec.md:US2-S4"
      - path: crates/finder/web/src/components/ObserveTarget.test.tsx
        status: new
        disposition: add
        assertion: "K with target M42 and no guidance: heading M42, Great Orion Nebula, the text Nebula with cluster, Loading guidance..., and no Pointable now"
        decision: "spec.md:US2-S5"
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "today's guidance block keeps its push words, away line, turn and tilt line, pointing age and why-not words (unchanged; GuidanceBlock.tsx is not written)"
        decision: "spec.md:FR-006"
    preserved_behavior:
      - "the console view's guidance block, with no session kind, is unchanged"
    checks:
      development:
        - "npm test -- ObserveTarget ObservePage GuidanceBlock GuidancePush"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/TargetLine.tsx
      - crates/finder/web/src/components/ObservePage.tsx
      - crates/finder/web/src/components/ObserveTarget.test.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US3:
    tests:
      - path: crates/finder/web/src/components/ObserveActions.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH): within region Target the enabled GoTo M42, or push the tube there, Nudge aria-expanded false, region Track with the switch Track unchecked and no readout terms; no Next target or GoTo again; the press sends POST /api/goto"
        decision: "spec.md:US3-S1"
      - path: crates/finder/web/src/components/ObserveActions.test.tsx
        status: new
        disposition: add
        assertion: "goto_refusal the night has no sync yet: GoTo M42 disabled and described by it, no or push line; Track SATURN: GoTo M42 enabled and Track is on: GoTo hands Track the new target."
        decision: "spec.md:US3-S2"
      - path: crates/finder/web/src/components/ObserveActions.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON) with TRACKING and an imaging camera: Nudge, Next target, GoTo again, no GoTo M42, a status Tracking M42 in region Track and no readout terms in region Target; Nudge opens region Nudge with the four arrows and closes it; GoTo again sends POST /api/goto; Next target opens the dialog Choose a target"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/ObserveActions.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON) with PUSHED: Recenter M42 in region Track and no button Nudge in region Target"
        decision: "spec.md:US3-S4"
      - path: crates/finder/web/src/components/ObserveActions.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON) with live: What to look at next holds GoTo M78, Choose M8, Choose M20, Choose M17, GoTo M79, GoTo M50 in their list items; GoTo M78 sends PUT /api/session {target: M78} then POST /api/goto; with no mount Choose M78 and Choose M79, no button beginning GoTo, and Choose M78 sends the PUT and no POST /api/goto"
        decision: "spec.md:US3-S5"
      - path: crates/finder/web/src/components/ObserveActions.test.tsx
        status: new
        disposition: add
        assertion: "K with live: Search every target in main after What to look at next; its press opens the dialog Choose a target"
        decision: "spec.md:US3-S6"
      - path: crates/finder/web/src/components/GoToControl.test.tsx
        status: existing
        disposition: preserve
        assertion: "GoToControl with no label or progress: the button GoTo, its progress line, refusal and error, as 014 and 067 word them (unchanged)"
        decision: "spec.md:FR-007"
      - path: crates/finder/web/src/components/TrackPush.test.tsx
        status: existing
        disposition: preserve
        assertion: "TrackControl with no readout prop: switch, Recenter after a push, status and readout, as 038 words them (unchanged)"
        decision: "spec.md:FR-009"
      - path: crates/finder/web/src/components/NextTargets.test.tsx
        status: existing
        disposition: preserve
        assertion: "NextTargets with no rowAction: Like rows, just off the frame rows, no button in a row (unchanged)"
        decision: "spec.md:FR-010"
    preserved_behavior:
      - "GoToControl, TrackControl and NextTargets render as today without the new props"
      - "session.spec.ts:148-156's rows keep their list items, ids and altitude words"
    checks:
      development:
        - "npm test -- ObserveActions ObserveTarget ObservePage GoToControl TrackControl TrackPush NextTargets NudgeBlock GuidanceBlock StopTrack"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/GoToControl.tsx
      - crates/finder/web/src/components/TrackControl.tsx
      - crates/finder/web/src/components/NextTargets.tsx
      - crates/finder/web/src/components/TargetLine.tsx
      - crates/finder/web/src/components/ObservePage.tsx
      - crates/finder/web/src/components/ObserveActions.test.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/GoToControl.tsx
        other_spec: 014-goto
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 014, whose US8 last changed GoToControl.tsx (1c928e3e)"
      - path: crates/finder/web/src/components/TrackControl.tsx
        other_spec: 038-track-follows-a-push
        other_story: US3
        disposition: merge_order
        reason: "069 depends_on_landed 038, whose US3 last changed TrackControl.tsx (1c2b427b)"
      - path: crates/finder/web/src/components/NextTargets.tsx
        other_spec: 021-chart-orientation
        other_story: US2
        disposition: merge_order
        reason: "069 depends_on_landed 021, whose US2 last changed NextTargets.tsx (2f6a7775)"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/web/src/components/GoToCard.test.tsx
        status: new
        disposition: add
        assertion: "SLEW with live: region GoTo in region Target holds GoTo, slewing; 11.7 degrees to go; GoTo steps Slew, Solve, Correct, On target with Slew current; Mount now, from its own counts: alt 41.2, az 121.5; Going to alt 29.6, az 119.8; Cancel GoTo; no [data-push], GoTo M42 or GoTo again in Target; the slewing line and no Chart of image in main"
        decision: "spec.md:US4-S1"
      - path: crates/finder/web/src/components/GoToCard.test.tsx
        status: new
        disposition: add
        assertion: "SLEW: Cancel GoTo sends POST /api/stop with no body, then GET /api/session"
        decision: "spec.md:US4-S2"
      - path: crates/finder/web/src/components/GoToCard.test.tsx
        status: new
        disposition: add
        assertion: "SLEW then CORRECT: planning correction, Correct current, GoTo corrections Arrived 250 arcsec off, no to go, the chart image back; then DONE with live(DONE): no region GoTo, On target, 14 arcsec, GoTo done, 21 arcsec from the target, corrections Arrived 250 arcsec off then Correction 1, 21 arcsec off; then SLEW: no GoTo corrections"
        decision: "spec.md:US4-S3"
      - path: crates/finder/web/src/components/GoToCard.test.tsx
        status: new
        disposition: add
        assertion: "STOPPED: region GoTo holds an alert reading GoTo stopped, the reason the azimuth axis turned 2.2 degrees but the telescope moved 0.1 arcmin: check the mount..., GoTo again; region Target shows [data-push] and no GoTo M42; GoTo again sends POST /api/goto"
        decision: "spec.md:US4-S4"
    preserved_behavior:
      - "GoToControl's progress line on the console view with no session kind is unchanged"
    checks:
      development:
        - "npm test -- GoToCard ObserveActions ObserveTarget ObservePage GoToControl"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/GoToCard.tsx
      - crates/finder/web/src/components/TargetLine.tsx
      - crates/finder/web/src/components/ObservePage.tsx
      - crates/finder/web/src/components/GoToCard.test.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "069 depends_on_landed 060, whose US4 last changed api.ts (c46e735d); 063 and 066 (in depends_on_landed) write it: plan.md § Prerequisites 1"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/web/src/components/ObserveMore.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) with TRACKING, an imaging camera and live: More aria-expanded false and no region More before; after the press the region More holds the region labelled by heading level 2 Orion with 30 of 67 stars matched, turn clockwise 3, tilt down 1, the readout terms with 5 arcsec, 0.25 per min and 3.7 s, the heading In the field, the image Live preview, frame 42 and Show the survey image; one heading Orion in the document"
        decision: "spec.md:US5-S1"
      - path: crates/finder/web/src/components/ObserveMore.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) with live: More pressed twice leaves no region More, aria-expanded false, no Live preview image"
        decision: "spec.md:US5-S2"
      - path: crates/finder/web/src/components/ObserveMore.test.tsx
        status: new
        disposition: add
        assertion: "K with no live report: region More holds no level-2 heading, no text beginning turn and no Show the survey image"
        decision: "spec.md:US5-S3"
      - path: crates/finder/web/src/components/ChartHeader.test.tsx
        status: existing
        disposition: preserve
        assertion: "ChartHeader with no level: its h1 title, coordinates, clauses and Try again (unchanged)"
        decision: "spec.md:FR-016"
      - path: crates/finder/web/src/components/TrackControl.test.tsx
        status: existing
        disposition: preserve
        assertion: "Track's readout terms and values on the console view, drawn by TrackReadout where the dl stood (unchanged)"
        decision: "spec.md:FR-016"
    preserved_behavior:
      - "ChartHeader and TrackControl render as today without the new props"
    checks:
      development:
        - "npm test -- ObserveMore ObserveActions GoToCard ChartHeader TrackControl TrackPush"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ObserveMore.tsx
      - crates/finder/web/src/components/ChartHeader.tsx
      - crates/finder/web/src/components/TrackControl.tsx
      - crates/finder/web/src/components/ObservePage.tsx
      - crates/finder/web/src/components/ObserveMore.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ChartHeader.tsx
        other_spec: 013-live-finder
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 013, whose US8 last changed ChartHeader.tsx (da787908)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/web/src/components/SteadyChart.test.tsx
        status: new
        disposition: add
        assertion: "Chart steady live with ORION2, then with every star unmatched: 55 [data-star] each with one circle.dot and no circle.ring; HIP 26727's radius over HIP 28413's equals (3 - 0.3 x 1.74) / (3 - 0.3 x 4.53) within 1 percent; each radius the same in both renders; no group Show on the chart"
        decision: "spec.md:US6-S1"
      - path: crates/finder/web/src/components/SteadyChart.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) with live: the figure holds circle.dot and no circle.ring and there is no group Show on the chart; after More and the switch Solve rings: switch checked, circle.ring and no circle.dot in the figure, the group Show on the chart with buttons beginning Grid, Matched and Deep sky"
        decision: "spec.md:US6-S2"
      - path: crates/finder/web/src/components/Chart.test.tsx
        status: existing
        disposition: preserve
        assertion: "Chart with no steady: rings, legend chips with counts, picked lines (unchanged)"
        decision: "spec.md:FR-017"
      - path: crates/finder/web/src/components/ChartSeen.test.tsx
        status: existing
        disposition: preserve
        assertion: "the calm hold of seen stars on the live chart with no steady (unchanged)"
        decision: "spec.md:FR-017"
      - path: crates/finder/web/src/theme.test.ts
        status: existing
        disposition: preserve
        assertion: "every colour the page uses has a night value on the red channel: the dot adds no colour (unchanged)"
        decision: "spec.md:FR-017"
    preserved_behavior:
      - "the console view's chart, with no session kind, keeps its rings and legend"
    checks:
      development:
        - "npm test -- SteadyChart ObserveMore Chart ChartSeen ChartLive ChartRotation ChartAim ChartUp TargetMark PlanetTarget ImagingField theme offline labels"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/Chart.tsx
      - crates/finder/web/src/index.css
      - crates/finder/web/src/components/ObserveMore.tsx
      - crates/finder/web/src/components/ObservePage.tsx
      - crates/finder/web/src/components/SteadyChart.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/Chart.tsx
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US6
        disposition: merge_order
        reason: "069 depends_on_landed 032, whose US6 last changed Chart.tsx (b507edc8); 063 writes it in its US2: plan.md § Prerequisites 1"
      - path: crates/finder/web/src/index.css
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "069 depends_on_landed 060, whose US4 last changed index.css (c46e735d); 063 writes it in its US2 and US6: plan.md § Prerequisites 1"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/web/src/components/ActivityBanner.test.tsx
        status: new
        disposition: add
        assertion: "K, activity [A1] then [A1, A2]: no region MCP activity after the first read; after 5 s the region with An MCP client started a GoTo to M42, Close and no Watch; after Close and the next read no region"
        decision: "spec.md:US7-S1"
      - path: crates/finder/web/src/components/ActivityBanner.test.tsx
        status: new
        disposition: add
        assertion: "K, activity [A1] then [A1, A2, A3]: the region with An MCP client started an imaging run on M42 and Watch /imaging; Watch opens /imaging by pushState with the heading Imaging, the region still showing those words without Watch"
        decision: "spec.md:US7-S2"
      - path: crates/finder/web/src/components/ActivityBanner.test.tsx
        status: new
        disposition: add
        assertion: "K without session_kind: no request to /api/activity in 10 s and no region MCP activity"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/src/components/ActivityBanner.test.tsx
        status: new
        disposition: add
        assertion: "activity answered junk, a 500, [A1, A2], then [A1, A2, A3]: four reads in 15 s, no region until the fourth answer, then An MCP client started an imaging run on M42; no uncaught error"
        decision: "spec.md:US7-S4"
      - path: crates/finder/web/src/components/McpNote.test.tsx
        status: existing
        disposition: preserve
        assertion: "the top bar's Moved by an MCP client note and Stop at / and /setup with no session kind (unchanged)"
        decision: "spec.md:FR-020"
      - path: crates/finder/web/src/components/MountSkyBanner.test.tsx
        status: existing
        disposition: preserve
        assertion: "the drawn-sky banner's one status at / and /setup with no session kind (unchanged; no activity region)"
        decision: "spec.md:FR-020"
    preserved_behavior:
      - "with no session kind no page reads /api/activity"
      - "the page never changes its path by itself"
    checks:
      development:
        - "npm test -- ActivityBanner McpNote MountSkyBanner ObservePage App"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/useActivity.ts
      - crates/finder/web/src/components/ActivityBanner.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/ActivityBanner.test.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US8:
    tests:
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "observe console aimed, 390 x 844 and 412 x 915, day: the region Target's heading M42, Great Orion Nebula, its region Track and the chart's image wholly in the viewport, the image's bottom at or above the top of Pages, Target above the image, and the page fits"
        decision: "spec.md:US8-S1"
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "observe console aimed, 412 x 915, More open: region More visible, fits by day and night, red by day (over 10,000 off-red pixels) and red at night (none)"
        decision: "spec.md:US8-S2"
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "observe console aimed, 1280 x 800 and 1440 x 900: the chart's image right of the region Target, both tops in the first 300 px, the image wholly in view before and after scrolling to the end, and the page fits"
        decision: "spec.md:US8-S3"
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "observe console aimed, 390 x 844, /api/activity routed to [] then [A2]: region MCP activity with An MCP client started a GoTo to M42 and Close within 15 s, fits, red at night"
        decision: "spec.md:US8-S4"
      - path: crates/finder/web/src/observeWords.test.ts
        status: new
        disposition: add
        assertion: "DESIGN.md lines hold Observe page, Steady chart and MCP activity banner built headings once each; design.json components Observe Page, Steady Chart and MCP Activity Banner once each"
        decision: "spec.md:US8-S5"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "US9-S7 of 042: the Imaging run heading and design entry once each (unchanged)"
        decision: "spec.md:FR-023"
      - path: crates/finder/web/src/nightPicture.test.ts
        status: existing
        disposition: preserve
        assertion: "the night picture's sentence in DESIGN.md (unchanged)"
        decision: "spec.md:FR-023"
      - path: crates/finder/web/e2e/console.spec.ts
        status: existing
        disposition: preserve
        assertion: "the console view with no session kind: first screen, laptop margins, survey, uploads and Try again at 5 sigma (unchanged; its project does not run observe-*.spec.ts)"
        decision: "spec.md:FR-001"
    preserved_behavior:
      - "every DESIGN.md section and design.json entry already there is unchanged"
      - "the default, session, simulate and 063's setup projects run the same files on the same servers"
    checks:
      development:
        - "npx playwright test --project=observe"
        - "npx playwright test --project=setup"
        - "npx playwright test --project=default e2e/console.spec.ts"
        - "npm test -- observeWords ImagingRunBlock nightPicture frameWords"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ObservePage.tsx
      - crates/finder/web/playwright.config.ts
      - crates/finder/web/e2e/observe.ts
      - crates/finder/web/e2e/observe-page.spec.ts
      - crates/finder/web/src/observeWords.test.ts
      - DESIGN.md
      - .impeccable/design.json
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/playwright.config.ts
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "069 depends_on_landed 060, whose US4 last changed playwright.config.ts (c46e735d); 063 (its US2) and 066 (its US9) write it: plan.md § Prerequisites 1"
      - path: DESIGN.md
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US3
        disposition: merge_order
        reason: "069 depends_on_landed 068, whose US3 last changed DESIGN.md (63ca57be); 063 (its US8) and 066 (its US9) write it: plan.md § Prerequisites 1"
      - path: .impeccable/design.json
        other_spec: 042-imaging-run-page-and-mcp
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 042, whose US9 last changed design.json (5d8f5353); 063 (its US8) and 066 (its US9) write it: plan.md § Prerequisites 1"
    open_questions: []
```
