# Implementation Plan: Observe Shows One Target First

**Branch**: `069-observe-shows-one-target-first` | **Date**: 2026-12-02, folded 2026-12-03 and 2026-12-04 | **Spec**: `spec.md`

## Summary

Observe replaces today's console view at `/` (and at every typed path 063 opens with a kind):
with no target the region `Pointing` (where the finder camera points), with one the region
`Target <name>` (what it is, pointable or why not, the push words or `On target`), then the
live chart with steady star dots, `In the field`, what to do next (GoTo, Track, Nudge, `Next
target`, the rows of `What to look at next` each with GoTo), a live GoTo card over 067's
counted pointing and destination, and More (the chart header, the turn and tilt, Track's
readout, the field list, the live photo). Nothing of today's view survives: the frame chip,
the sample frames, the uploads, the first-run card, the error note and the health line move
to a `Testing` section last on Tools (decision 10 (a), the owner's answer); the sky survey goes
(D3). Under the top bar on every page a banner says what an MCP client did (062's
`GET /api/activity`). From 64rem Observe is two columns. Every existing test that read today's
view gets Observe's or Testing's expectation (§ Test impact). The server changes once, in
US9 (FR-030): a GoTo's progress names its target (`target_id`), and a change of target
through a session edit clears a finished GoTo's (never a second sync's, which names none),
so a stopped GoTo's card belongs to its target and Start's second sync never shows as
Observe's GoTo. No route or tool is added; no npm
package is added.

## Technical Context

- **Language**: TypeScript, React 19, Vite, Tailwind, Vitest with Testing Library (jsdom),
  Playwright (Chromium), in `crates/finder/web`.
- **Crates touched**: `crates/finder/web/` (the page and its committed `dist`); in US9 alone,
  `crates/finder/src/goto.rs` (the progress's `target_id`, a `forget_finished`),
  `crates/finder/src/api.rs` (`edit_session` clears a finished GoTo's progress on a change
  of target), `crates/finder/README.md`, one edited Rust test and one new. `DESIGN.md` and
  `.impeccable/` at the root (US12).
- **Server fields read**: `session_kind` in `GET /api/session` (062 FR-006, through 063's
  `useSession` change); `goto.destination` (`alt_deg`, `az_deg`, `to_go_deg`) and
  `mount.counted` (`source`, `alt_deg`, `az_deg`, `ra_deg`, `dec_deg`, `time`) (067,
  `crates/finder/src/goto.rs:680-722`, `crates/finder/src/session.rs:639-673`,
  `crates/finder/src/api.rs:1183-1197`); US9's `goto.target_id`; `pointing.source`
  (`upload` for a frame solved on Tools); `camera_settings.sigma`; 062's `GET /api/activity` →
  `{"activity":[{seq, tool, words, target?, at, watch?}]}` (062 FR-033); today's
  `POST /api/goto`, `POST /api/stop`, `PUT /api/session`, `POST /api/solve`, `GET /api/samples`,
  `GET /api/health`, `GET /api/similar`, `/api/live` and `/api/live/preview.jpg`. `useSession`
  passes `goto` and `mount` through whole (`crates/finder/web/src/useSession.ts:42-44`).
- **Testing**: Vitest page tests over the Observe rig; Playwright on 063's shared `simulate`
  console (owner approval 1); the existing tests of approvals 3 to 11, edited; one new Rust
  test under `cargo nextest` (US9).
- **Constraints**: no host name, network name, place, observer coordinates, CPU count or
  machine timing in any committed text; fixtures use 40° N 75° W and the documentation numbers
  the existing tests use.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, solving, guidance and every server judgement are untouched; the page shows the session, the live report, a test frame's report and 067's fields as they answer. US9's server change only names a GoTo's target in its progress and forgets a finished GoTo's progress (one naming a target) when the target changes; no motion, refusal or measurement changes. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Existing tests change only as approvals 3 to 11 give them, each keeping its check where its subject still exists (moved with it where it moved: to Testing, More, `TurnTilt` or US11), by healthy setup or the new design's expectation, and each removal listed with why (the survey, 063's FR-038, one order check of the turn line, three browser tests whose checks move to US11); one Rust test's pinned README sentence changes with the README (approval 11). `playwright.config.ts` gains one glob in two lists (approval 1). `dist` is rebuilt by every story that changes source and checked by the gate's freshness command. |
| III. Tests first, independent expectations | Oracles: the fixtures written in spec.md's definitions (ORION2, ROOF and SIMILAR_M42 are real reports), 062's and 067's field names and words, the landed progress words, and the scenarios' words. No test reads a constant of page code for an expected value; the dot radius is checked as a ratio of the rule's own numbers. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `package.json`, `package-lock.json`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no network): a disclosure, a star chart's steady layer or a status banner in the page's dependencies (React, Vite, Tailwind, Testing Library, Playwright) and in `reference-solutions/` (solvers only). Taken: none as a dependency (the constitution adds no npm package). Reused: today's `Chart`, `ChartHeader`, `FieldList`, `FramePicker`, `SampleGrid`, `useSolve`, `healthLine`, `GoToControl`, `TrackControl`, `NudgeBlock`, `NextTargets`, `LivePreview`, `McpNote` and `TargetSheet`; 063's `PageLink` and `usePolling`; the native `button` with `aria-expanded`. Removed: `SurveyView` (D3) with the one third-party script the page loaded. No licence changes. |

## Project Structure

```text
crates/finder/web/src/components/TestingSection.tsx   US1 new (with `ErrorNote`, moved); US4 (the last sample
                                                      comes back)
crates/finder/web/src/components/ToolsPage.tsx        US1 (Testing last, given the session)
crates/finder/web/src/components/ChartHeader.tsx      US1 (`level`, `onRetry` optional)
crates/finder/web/src/components/Chart.tsx            US2 (the dots)
crates/finder/web/src/index.css                       US2 (the dot)
crates/finder/web/src/components/SurveyView.tsx       US2 removed (with its test)
crates/finder/web/src/components/Icons.tsx            US2 (`Survey` removed)
crates/finder/web/src/App.tsx                         US1 (`ErrorNote` imported from Testing), US2 (no
                                                      survey), US3 (no first-run, footer, health read;
                                                      the waiting line), US13 (no chip, no picker),
                                                      US14 (live only), US5
                                                      (Pointing, the line), US6 (More), US15 (More's
                                                      `session`), US17 (rows, Search,
                                                      `Next target`), US19 (the slewing line), US10 (the
                                                      banner), US11 (grid)
crates/finder/web/src/components/TopBar.tsx          US13 (no frame chip)
crates/finder/web/src/components/Pointing.tsx        US5 new (`Pointing`, `FieldLine`)
crates/finder/web/src/components/ObserveMore.tsx     US6 new; US15 (`TurnTilt`, `TrackReadout` inside)
crates/finder/web/src/components/TrackControl.tsx    US15 (`readout`, `TrackReadout`), US17 (`recenterOffered`)
crates/finder/web/src/components/GuidanceBlock.tsx   US15 (`TurnTilt` out), US7 (the target line), US16
                                                      (`pointable`, the upload rule), US8 (Track first, the
                                                      actions, McpNote), US17 (`Next target`, Nudge), US18
                                                      (the card's place, the done line), US19 (the list)
crates/finder/web/src/components/GoToControl.tsx     US8 (`label`), US18 (the progress line leaves)
crates/finder/web/src/components/NextTargets.tsx     US17 (`rowAction`)
crates/finder/web/src/components/GoToCard.tsx        US18 new (`GoToCard`, `observeGoTo`, `progressText`); US19
                                                      (`Cancel GoTo`, `useCorrections`)
crates/finder/web/src/api.ts                         US9 (destination, counted, `target_id`), US10 (activity)
crates/finder/src/goto.rs                            US9 (`target_id`, `forget_finished`)
crates/finder/src/api.rs                             US9 (`edit_session` forgets a finished GoTo)
crates/finder/README.md                              US9 (the two sentences of FR-030)
crates/finder/tests/console/model_docs.rs            US9 (approval 11's sentence)
crates/finder/tests/motion/goto/target.rs            US9 new (US9-S1), with `mod target;` in its `mod.rs`
crates/finder/web/src/useActivity.ts                 US10 new
crates/finder/web/src/components/ActivityBanner.tsx  US10 new
crates/finder/web/src/test/observe.ts                US1 new (the rig, K, SAMPLES); US2 (live), US14
                                                      (unsolved), US5 (aimed, PUSH), US15 (TRACKING), US7 (BELOW,
                                                      LOW, NEVER, SUN, NOSITE, times), US16 (ON, BARE), US8
                                                      (SATURN), US17 (PUSHED), US18 (the GoTos, HALTED,
                                                      the second sync), US10 (A1 to A4) add
crates/finder/web/src/components/{TestingSection,SteadyChart,ObserveWaiting,NoFrameChip,TestingRestore,
  ObserveLive,ObservePointing,ObserveMore,ObserveMoreTrack,ObserveTarget,ObservePush,ObserveActions,
  ObserveNext,GoToCard,GoToRunning,ActivityBanner}.test.tsx
                                                      US1, US2, US3, US13, US4, US14, US5, US6, US15, US7,
                                                      US16, US8, US17, US18, US19, US10 new, one each
crates/finder/web/src/observeWords.test.ts           US12 new
crates/finder/web/playwright.config.ts               US11 (approval 1)
crates/finder/web/e2e/observe.ts                     US11 new (helpers, not a spec file; `offRed` and
                                                      `fits` imported from 063's `e2e/frame.ts`, 063 US19)
crates/finder/web/e2e/observe-page.spec.ts           US11 new
existing tests                                       US2, US3, US13, US4, US14, US5, US6, US15, US7, US16,
                                                      US8, US17, US9, US18, as approvals 3 to 11 (§ Test impact)
crates/finder/web/dist                               every story but US9 (types only) and US12
DESIGN.md, .impeccable/design.json, .impeccable/surfaces/crates-finder-web-src-app-tsx.md   US12
```

## Interfaces

### `api.ts` (US9, US10)

```ts
// US9: 067's fields, as crates/finder/src/goto.rs:680-722 and session.rs:639-673 serialize them.
export interface GoToDestination { alt_deg: number; az_deg: number; to_go_deg?: number }
// GoToProgress gains: destination?: GoToDestination; target_id?: string (FR-030, absent for a second sync);
export interface CountedPointing { source: "counts"; alt_deg: number; az_deg: number; ra_deg: number; dec_deg: number; time: number }
// SessionMount gains: counted?: CountedPointing;
// US10: 062 FR-033.
export interface ActivityEntry { seq: number; tool: string; words: string; target?: string; at: number; watch?: string }
/** The list under `activity` of a 200 answer, or null for any other answer; never throws. */
export async function getActivity(): Promise<ActivityEntry[] | null>;
```

### The console (US9, FR-030)

```rust
// crates/finder/src/goto.rs: Progress gains, serialized only when present,
//   #[serde(skip_serializing_if = "Option::is_none")] pub target_id: Option<String>,
// set by start_request from its target's id (None for second_sync) and carried by update();
// State keeps that id for update(). And:
/// Forget a finished progress (done, failed, halted) that has a target_id; a running one, and
/// a second sync's (which names none, and whose watcher reads its end for Start), are kept.
pub fn forget_finished(&self);
// crates/finder/src/api.rs, edit_session: read the target's id before the edit and, when the
// edit succeeds with another id (to or from none too), call goto.forget_finished().
```

`Rig::target` (`crates/finder/tests/support/goto.rs:278-286`) edits the session directly and
so clears nothing, which keeps every Rust test that sets a target that way as it is. Keeping
a second sync's finished progress leaves its watcher (`crates/finder/src/api.rs:1392-1414`,
a read once a second that returns, recording nothing, when it finds no progress) no window
in which a target change loses `The second sync failed: …`.

### App

- **US2**: the `SurveyView` import and element go (`crates/finder/web/src/App.tsx:16`, `crates/finder/web/src/App.tsx:298`).
- **US3**: App renders no `FirstRun` and no footer, and drops `getHealth` and `health`; where
  `!hasFrame` rendered `FirstRun` (`crates/finder/web/src/App.tsx:246-250`) it renders the waiting block:
  with no target `<h1 className="chart-title …">Observe</h1>`, and with or without one
  `<p>Waiting for the finder camera's first live solve.</p>` and `<PageLink href="/start"
  onNavigate={navigate}>Open Start</PageLink>` (with a target it follows the target block,
  FR-007). Until US13 the top bar's frame chip and App's picker still pick a frame at `/`.
- **US13**: the top bar loses `onFrame`, `source` and `label`; App renders no `FramePicker` and
  drops `picker` (063's FR-038 push of a frame picked away from Observe goes with it). Until
  US14 the restore of the last sample (`crates/finder/web/src/App.tsx:101-105`) still charts at `/`, with no way to pick
  another there.
- **US4**: App does not change; Testing restores the stored sample (§ Components). App's own
  restore still solves it at load on every path until US14, `/tools` among them, where it
  renders nothing (Tools draws no console chart).
- **US14**: App drops `useSolve`, `useLastSample`, the restore, `open`, `settings`,
  `preferLive`, `uploadedReport`, `source`, `busy`, its `ErrorNote` import and `ChartHeader`'s
  `onRetry` use; `showLive` becomes `live !== null` and `report` `useCalm(liveReport,
  live?.time ?? null, live !== null)`; `label` is `Live frame <id>`; the live header's
  `sigma` is `session.camera_settings?.sigma ?? 8` (the threshold the scope node solves live
  frames at, 8 the console's default), where it was the upload's `settings.sigma ?? 8`. The
  `--chart-aspect` wrapper stays App's root `div` (`crates/finder/web/src/App.rotation.test.tsx:102` reads it).
- **US5**: with no target, `<Pointing report live stale />` leads `main` where the chart
  header and the roster stood, and holds US3's waiting block while nothing is charted; with a
  target the waiting line and `Open Start` stay after the target block; with or without a
  target, `<FieldLine report stars />` follows
  the chart where the roster stood (`crates/finder/web/src/App.tsx:281`); the chart header stays after the target block
  until US6.
- **US6**: the chart header (with a target), the field list and the live photo leave `main`'s
  flow for `<ObserveMore …>`, last in `main`; App hands it `stale={showLive && stale}` for the
  chart header, as today, and More draws its field list `live`, as App does today.
- **US15**: App gives `ObserveMore` the session for `TurnTilt` and `TrackReadout` (`stale` is there from US6).
- **US17**: `NextTargets` gets `rowAction` (`GoTo <id>` or `Choose <id>`, FR-018) and, with no
  target, `Search every target` follows it; the target line gets `onTarget` for `Next target`.
- **US19**: while Observe's GoTo (`observeGoTo(session)`, FR-020) is `slewing`, the chart
  column holds the slewing line `The chart comes back when the mount stops.` in place of
  `Chart` and `FieldLine`.
- **US10**: `useActivity()` once in App and `<ActivityBanner …>` after `MountSkyBanner`
  (`crates/finder/web/src/App.tsx:182`), outside the top bar's `header` and every page's
  `main`, at every path and kind.
- **US11**: `main`'s grid places the chart column right from 64rem (`lg:col-start-2
  lg:row-start-1` spanning the rows, the inner `lg:sticky`) and everything else left, the
  document order unchanged.

### Components

- `TestingSection({ session })` (`src/components/TestingSection.tsx`, US1): `<section
  aria-label="Testing">` with `<h2>Testing</h2>`, the line, `Chart the Orion sample` (`open({
  kind: "sample", name: "orion2.jpg" })`), `Open your own frame` (opens its `FramePicker`, with
  `keepTopBarActive={Boolean(session?.mount)}` as `crates/finder/web/src/App.tsx:312`),
  `<SampleGrid heading="h3">`; its own `useSolve`, solve settings, layers and selection; once a
  frame is charted `ChartHeader level={3}` (its `onRetry` re-solving at the offered sigma),
  `FieldRoster`, `Chart` (not live, with `session`), `FieldList` and `Choose another frame`;
  for an error, `ErrorNote`, moved once in US1 from `App.tsx` into `TestingSection.tsx` and
  exported (App imports it from there until US14 drops App's use); last, the health line from
  `getHealth`. The sample grid and the health line draw from a good answer only (FR-001: a
  list from `getSamples`, an object holding `database` from `getHealth`), and a junk answer or
  a failed read leaves them out and throws nothing, as 063's reads treat junk. Opening a
  sample sets `finder.frame` as App's `open` does. US4 adds the restore:
  at mount, the stored sample is solved, as `crates/finder/web/src/App.tsx:101-105` did.
  `ToolsPage` takes the session it already reads and renders it after `FocusTool`, last in
  its `main`. From 64rem Tools is 063's two-column grid (063 FR-014, 063 US24: the finder
  alignment left, the focus block right, by grid placement over the document order); 069
  places Testing no further: it comes after both in document order, so the grid puts it in a
  later row and 063 US24-S1's pair stays side by side (§ Shapes).
- `ChartHeader` gains `level?: 1 | 2 | 3` (default `1`, its own test's), the heading's tag,
  and its `onRetry` becomes optional (US1): without it, no `Try again` (Observe's, US6).
- `Chart` (US2): a `g.star-dots` group drawn before the star marks, one `<circle class="dot"
  data-dot={id} r={dotRadius(mag) * u}>` per `report.stars` entry, keyed by id, unfiltered by
  layers or `seen`; `dotRadius(mag) = Math.min(3, Math.max(1, 3 - 0.3 * mag))`; CSS
  `.star-dots circle.dot { fill: var(--color-on-photo-2); stroke: none; }`, no new colour
  (`crates/finder/web/src/theme.test.ts` reads every colour's night value).
- `Pointing({ report, live, stale })` and `FieldLine({ report, stars })`
  (`src/components/Pointing.tsx`, US5): `<section aria-label="Pointing">` with the three
  states of FR-009 (the waiting block of US3 moves inside it), and `<p data-field>`.
- `ObserveMore({ report, label, sigma, stale, previewSeq, rotation, reference, onSelect })`
  (`src/components/ObserveMore.tsx`, US6): the button `More` (`aria-expanded`,
  `aria-controls`) and, while open, `<section aria-label="More">` with FR-011's blocks in
  order; `sigma` is App's `session.camera_settings?.sigma ?? 8`, and `stale` is App's
  `showLive && stale`, handed to the chart header as `crates/finder/web/src/App.tsx:229` does today
  (`Pointing stale`, which App.live.test.tsx:156 and :204 and simulate.spec.ts:198 read in More from
  US6). Its field list is drawn `live` (More holds only the live report), as
  `crates/finder/web/src/App.tsx:282` passes `live={showLive}` today, so the named-stars line
  keeps its `data-named-stars` (`crates/finder/web/src/components/FieldList.tsx:51-52`), which
  App.calm.test.tsx:85's `namedLine()` reads in More from US6. US15 gives it `session` and draws
  `TurnTilt` and `TrackReadout` after the chart header (FR-032).
  `TurnTilt({ session, stale })` is exported from `GuidanceBlock.tsx` (US15): the words of
  `crates/finder/web/src/components/GuidanceBlock.tsx:86-89`, which the block stops drawing,
  under the same condition as today's (`crates/finder/web/src/components/GuidanceBlock.tsx:42-76`:
  a pointable guidance with turn and tilt, a pointing, no stale mark), and from US16 no words
  for a pointing whose `source` is `upload` (FR-033). `TrackReadout({ session })` is exported
  from `TrackControl.tsx` (US15) and drawn by it where its `dl` stood while `readout` (default
  true).
- `GuidanceBlock({ session, stale, onSetup, onChange, onTarget? })` (US7, the target line; `onTarget`
  optional, US17's, so the tests that render the block bare keep type-checking):
  `<section aria-label={"Target " + name}>` with the `<h1>`, the kind line and the status of
  FR-014; it keeps the push rounding and age wording (`crates/finder/web/src/components/GuidanceBlock.tsx:23-31`, `crates/finder/web/src/components/GuidanceBlock.tsx:103-110`) and `EventTimes`,
  and the classes existing tests read: `text-ink` on the region
  (`crates/finder/web/src/components/GuidancePush.test.tsx:20`,
  `crates/finder/web/src/components/GuidanceBlock.test.tsx:33`, from
  `crates/finder/web/src/components/GuidanceBlock.tsx:33`) and `text-2xl leading-tight
  font-semibold` on `[data-push]` (`crates/finder/web/src/components/GuidancePush.test.tsx:17-19`,
  from `crates/finder/web/src/components/GuidanceBlock.tsx:78`). Until US16 a `pointable`
  status draws today's words (`crates/finder/web/src/components/GuidanceBlock.tsx:76-93`, less
  the turn and tilt, US15). US15 renders its `TrackControl` with `readout={false}`. US16
  draws `pointable` as FR-033 says and treats a pointing whose `source` is `upload` as none.
  US8 orders, after the status (FR-017): `TrackControl` (moved before
  the actions row; today's block draws `GoToControl` first, `crates/finder/web/src/components/GuidanceBlock.tsx:95-96`), then the actions row (`GoToControl` with `label` `GoTo <name>`
  whatever `goto` holds, never `GoTo again` before US18, `or push the tube there`, the
  Track-is-on line), today's Nudge block, `McpNote`. US17 adds `Next target` and the
  `Nudge` button to the actions row and shows the Nudge block only while open. US18 puts
  `GoToCard` after the status's place while Observe's
  GoTo (`observeGoTo(session)`, exported from `GoToCard.tsx`: `session.goto` when it has a
  `target_id` and either runs or names `session.target?.id`, else null, FR-020) runs or has
  stopped, the progress line after the status once it is done, the
  label `GoTo again` once it is done, and no `GoTo <name>` while it runs; US19 adds `GoTo
  corrections` after the done line. A `goto` that is
  not Observe's draws nothing; `GoTo <name>` keeps GoToControl's disabled state.
- `GoToControl` (US8) gains `label?: string` (default `GoTo`); US18 moves `progressText` and
  its `<p role="status">` (`crates/finder/web/src/components/GoToControl.tsx:8-20`, `crates/finder/web/src/components/GoToControl.tsx:57`) to `GoToCard.tsx`, so GoToControl is the button,
  its refusal and its error.
- `GoToCard({ session, onChange })` (US18; US19 adds the optional `corrections?`, none drawn
  without it, so GoToControl.test's bare `GoToCard` keeps type-checking): `<section aria-label="GoTo">` for
  `session.goto` as given (the caller decides whether it is Observe's), with the progress line
  (`progressText` and its `<p role="status">`), `<d>° to go`, the steps, `Counted pointing: alt
  <a>° · az <z>°`, `Going to …` while it runs, `GoTo again` once stopped. The steps' current
  one: `slewing` `Slew`, `solving` `Solve`, `correcting` `Correct`. US19 adds `Cancel GoTo`
  while it runs, which calls `postMotion("/api/stop")` then `onChange`, the card's `corrections`
  prop, and `useCorrections(session)`, exported from `GoToCard.tsx` and called in the target line
  (`GuidanceBlock`, which stays mounted when the card unmounts at done, FR-022), which hands the
  list to the card: it keeps FR-021's list in component state, fed only Observe's GoTo:
  it empties at a read with `goto.state` `slewing` and `correction` 0, and at a change of
  `session.target?.id`, after which it stays empty until the next such start; it appends `{
  correction, error }` when `goto.error_arcsec` is not null and differs from the last kept, so
  a repeated read adds nothing; the card and the done line draw the list `GoTo corrections`.
- `NextTargets` (US17) gains `rowAction?: (row: { id: string; down: boolean }) => ReactNode`,
  a fifth grid column of `Row` (`crates/finder/web/src/components/NextTargets.tsx:55-85`)
  only when given; `TrackControl` exports `recenterOffered(session)` (US17, `crates/finder/web/src/components/TrackControl.tsx:35-36`).
- `ActivityBanner({ entry, path, onClose, onNavigate })` and `useActivity()` (US10): `<section
  aria-label="MCP activity">` with the words, the `Watch` `PageLink` and `Close`; the hook reads
  `getActivity` through 063's `usePolling(read, 5000)`, keeps the highest `seq` of the first
  good read and the highest closed, and answers the newest entry above both.

### Playwright (US11)

The `simulate` project's `testMatch` gains `"**/observe-*.spec.ts"` and the `default`
project's `testIgnore` the same glob; nothing else changes, so with `FINDER_URL` the file runs
in `simulate`'s place in the chain 063 draws. 063's `kind-simulate` waits until the
checklist holds `solving_at` before any `simulate` file runs (063 approval 3), which is why
`page.goto("/")` opens Observe there (063 FR-042) with no press of the bar's `Observe`; `aim`
sets 40° N 75° W before each load, which keeps that evidence inside tonight's bound (063
FR-043) whatever site an earlier file left. `e2e/observe.ts` imports `offRed` and `fits`
from 063's `e2e/frame.ts` (one copy of each) and exports `aim(request, target)`, the steps
of spec.md's "aimed in the browser" (its first `PUT /api/session` `{"target":null}`, so no
GoTo of an earlier file stands), `aimByTrack(request)`, the steps of "aimed by Track" (Track
on, a wait of up to 120 s for `tracking`, as `crates/finder/web/e2e/tracking.spec.ts:60-71`),
and `afterAim(request)`, which turns Track and the frames back as
`crates/finder/web/e2e/tracking.spec.ts` leaves them.

## What was read, and what was not run

Read at `main` 4ad34e7c (page files as at fa3de532): the page's `App.tsx`, `TopBar.tsx`,
`GuidanceBlock.tsx`, `GoToControl.tsx`, `TrackControl.tsx`, `NudgeBlock.tsx`, `Chart.tsx`,
`ChartHeader.tsx`, `FieldList.tsx`, `NextTargets.tsx`, `SurveyView.tsx`, `LivePreview.tsx`,
`FramePicker.tsx`, `ToolsPage.tsx`, `TargetSheet.tsx`, `McpNote.tsx`, `calm.ts`, `labels.ts`,
`healthLine.ts`, `useLive.ts`, `useSession.ts`, `useSolve.ts`, `api.ts`, `index.css`,
`playwright.config.ts`; the console's `goto.rs`, `api.rs` (`edit_session` and its callers),
`mcp/tools.rs`, `overrides.rs`, `README.md`, and the Rust tests that read `goto` or pin the
README (`tests/motion/`, `tests/support/goto.rs`, `tests/console/model_docs.rs`); every test
that renders `<App />` (14 Vitest files), every e2e file
that opens `/` (11 files, 47 declarations in all), and every test of a block a story writes
(the inventory of locators, by file and line, behind § Test impact); the fixtures; the
server's guidance and 067's progress; 062's trio and its relaunch shapes, 063's trio at
4e964c0e (its Clarifications of 2026-12-03, FR-009, FR-032 to FR-041, its approvals and
§ Test impact) and again at 6465a5fc for review r2 (its page rig and `src/test/frame.ts`'s V,
I, N, V₀ and I₀, FR-042, FR-043, 063 US11, 063 US13 with `FreshTab.test.tsx`, 063 US14, 063 US15 and approval
6's fresh-tab presses) and its fold reports, and again as flipped to `ready` (PR #497, `main`
ef054e68: its 26 stories and their record, FR-001 to FR-047, its page rig and 063 US17, 063 US18's
`PageFirstRead.test.tsx`, 063 US13's renders, 063 US25's `designPlaces.test.ts`, its approvals 2 and
6 to 8 on the tests 069 edits, § Test impact, and its fold reports r3b, r4, P and r6 and the
trial build's report; page and test files are the same at 39663cc2 as at 4ad34e7c); `goto.rs`, `api.rs` and `session.rs` again at
`main` 11e7c64f (`goto.rs` unchanged; the cited `api.rs` code unchanged, 71 lines lower) and at
39663cc2, where the cited `api.rs` code is unchanged and 80 lines lower, its cites now
39663cc2's (every other cited file's lines are the same at 39663cc2 as at 4ad34e7c); 066's, 067's and 071's trios; `DESIGN.md`,
`.impeccable/design.json`, `GLOSSARY.md`, the constitution, `docs/adr/` and `ergane.yaml`.
For review r3 (2026-12-04): 063's `frame-pages.spec.ts` 063 US19-S3 in its plan and its trial
build, and at `main` ef054e68 `GuidancePush.test.tsx`, `GuidanceBlock.test.tsx`,
`FocusToolPage.test.tsx`, `ToolsPage.tsx`, `console.spec.ts`, `model_docs.rs` and the
README's GoTo sentences again, with 063's measured rates for the re-cut (plan trap 1).
For reviews r4 and r5 (2026-12-04): `App.tsx`, `App.live.test.tsx`, `App.calm.test.tsx`,
`FieldList.tsx`, `FramePicker.tsx`, `GuidanceBlock.tsx` and `simulate.spec.ts` at `main`
ef054e68. Nothing was built or run.

Sizes are estimated from landed page stories, each whole diff with `dist` left out (`git diff
<parent> <commit> -- . ':(exclude)crates/finder/web/dist' | wc -c`): 055 US5 (936b140d)
27,504 B; 058 US4 (e6b92e5d) 28,089 B; 050 US5 (c75a6e76) 28,304 B; 051 US4 (f6d4f5fd)
26,398 B; 042 US9 (5d8f5353) 44,188 B; 060 US4 (c46e735d) 26,167 B; 038 US3 (1c2b427b)
17,322 B; about 55 B per changed line, a removed line costing as much as an added one; 063's
fold estimates for the same kinds of story; and the sizes of the files removed or moved
(`SurveyView.tsx` 5,199 B and its test 1,933 B; `App.tsx`'s first-run and error blocks 1,558
B, its console view 4,390 B; `TopBar.tsx`'s frame chip about 1.3 KB).

## Read from the diff, not from a test

- No `package.json` or lock change; no new npm package.
- Nothing of today's console view renders at `/` after US14 but what moved into Observe's
  parts; `FirstRun` and App's footer are gone; `ErrorNote` exists once, in
  `TestingSection.tsx` (moved in US1), and the health line is drawn only by Testing.
- The server diff (US9) is `goto.rs`'s `target_id` and `forget_finished`, `edit_session`'s
  compare of the target's id, the README's two sentences, approval 11's line and the new
  Rust test: no route, tool, motion, refusal or guard changes.
- `TopBar.tsx` renders no frame chip and takes no `onFrame`, `source` or `label`.
- `SurveyView.tsx`, its test and the `Survey` icon are gone, and no source names another host.
- Every optional prop added (`ChartHeader` `level` and its now optional `onRetry`,
  `TrackControl` `readout`, `GoToControl` `label`, `NextTargets` `rowAction`) is used by
  Observe or Testing, and its default by a page that still renders it (063's Start card ⑤
  `Focus the imaging camera`, 063 FR-024, for `readout`) or by the block's own test.
- Observe opens no `EventSource` of its own; it takes App's live report.
- `playwright.config.ts` gains only the glob in two lists.
- Each existing test's edit is the one approvals 3 to 11 name and nothing else.
- No committed text names a host, network, place, observer or machine timing.
- `dist` is the build of the story's source.

## Shapes that existing tests pin

Tests that read the page and pass unchanged, with why (the edited ones are § Test impact's).

- `crates/finder/web/src/components/McpNote.test.tsx:18-75` (its `/` row) finds the target
  block as the region `/^Target/` and the note inside it, one `Stop`: the target line is
  named `Target <name>` (FR-013) and keeps `McpNote` (FR-017); Observe adds no `Stop`.
- `crates/finder/web/src/components/MountSkyBanner.test.tsx:36-38`, `crates/finder/web/src/components/MountSkyBanner.test.tsx:91-92` find the region
  `/Target/` and count statuses on `/`: Observe adds no `status` at rest (the waiting line,
  `Pointing`, the target line and the banner have none; GoTo's progress and Track's status
  show only with a GoTo or Track on, which its sessions lack).
- `crates/finder/web/src/components/StopButton.test.tsx:64-90` finds the unnamed-by-region
  `Close` on `/` with the target sheet open: the activity banner shows `Close` only for an
  entry, and its stub answers no activity list; Testing's dialog is on Tools.
- `crates/finder/web/src/App.live.test.tsx:87-106` counts `EventSource`s at `/`: Observe opens
  none of its own.
- `crates/finder/web/src/components/StopTrack.test.tsx:41-57`, `crates/finder/web/src/App.calm.test.tsx:158-166`,
  `crates/finder/web/src/components/ImagingPage.test.tsx:134-166`,
  `crates/finder/web/src/components/McpSection.test.tsx:59-94`: they read the top bar's Stop,
  a chart mark, the Imaging page or Settings, none of which 069 changes.
- `Chart.test.tsx`, `ChartSeen.test.tsx`, `ChartLive.test.tsx`, `ChartAim.test.tsx`,
  `ChartRotation.test.tsx`, `ChartUp.test.tsx`, `ImagingField.test.tsx`,
  `PlanetTarget.test.tsx`, `TargetMark.test.tsx`, `labels.test.ts`: the dots are a group of
  their own (`g.star-dots`), outside every `[data-star]`, `.mark-*`, `.ring` and aim or
  planet symbol they count; `theme.test.ts` finds no new colour.
- `ChartHeader.test.tsx` renders it with no `level`: `h1`. `FieldList.test.tsx`,
  `LivePreview.test.tsx`, `FramePicker.test.tsx`, `healthLine.test.ts`, `calm.test.ts`,
  `NextTargets.test.tsx` and `TrackPush.test.tsx` render their blocks as they are.
- `crates/finder/web/src/components/FocusToolPage.test.tsx:19` (Align before Focus), `crates/finder/web/e2e/tools.spec.ts:28`
  and `crates/finder/web/e2e/tools-focus.spec.ts:26`: Testing is appended after both regions.
  `crates/finder/web/src/components/FocusToolPage.test.tsx:12-16` answers every URL but
  `/api/imaging` with `{"focus":null}`, `/api/samples` and `/api/health` among them: Testing draws the
  sample grid and the health line from a good answer only (FR-001) and leaves them out for
  that one, throwing nothing, as 063's reads treat junk (063 spec.md:2040-2043).
- `crates/finder/web/src/components/GuidancePush.test.tsx:13-21` reads `text-ink` on the
  target block's region and `text-2xl`, `leading-tight` and `font-semibold` on `[data-push]`,
  and `crates/finder/web/src/components/GuidanceBlock.test.tsx:33` reads `text-ink` on the
  region: the target line keeps both (`crates/finder/web/src/components/GuidanceBlock.tsx:33`,
  `crates/finder/web/src/components/GuidanceBlock.tsx:78`; § Components).
- `crates/finder/web/e2e/planets.spec.ts:45-49` finds `/^Target Jupiter/` and fits 412 px:
  the region is `Target Jupiter`, and Observe fits (FR-028).
- `crates/finder/web/e2e/night-picture.spec.ts` injects its own row on `/`.
- `crates/finder/web/e2e/mcp.spec.ts:79-112`: an MCP GoTo now also shows the activity banner
  (a region, not a `banner`, with no `Stop`), and its GoTo card (US18) cancels with `Cancel
  GoTo` (US19), not `Stop`, so `getByRole("banner")` and the one `Stop` hold; the note is read by its
  own words.
- `crates/finder/web/e2e/nudge.spec.ts` reads the regions `Nudge` and `Track` and the
  mount's answers only. mcp.spec leaves M42's halted GoTo, and nudge.spec's first
  `beforeEach` sets M42 again (the same id, so its card stands for that one test, beside
  those regions); its `afterEach` sets no target, which clears it (FR-030). Later browser
  files set another target or none first (simulate.spec M78, `e2e/observe.ts`'s helpers).
- The Rust tests that read `goto` (`crates/finder/tests/motion/`, the MCP tests) read it
  while it runs, at its end before any change of target, or after a target set straight on
  the session (`crates/finder/tests/support/goto.rs:278-286`, no `edit_session`); `target_id`
  is one more field, which none counts (owner approval 11).
- 063's tests with a kind at `/` (`frame-pages.spec.ts` 063 US19-S1 and 063 US19-S2,
  `frame-status.spec.ts` 063 US6-S3 and 063 US6-S4, `frame-panel.spec.ts` 063 US12-S2 and
  `frame-fresh.spec.ts` 063 US13-S8 on its `setup` console; `PageBar.test.tsx` 063 US2-S3,
  `StatusBar.test.tsx` 063 US6-S1 and 063 US6-S2) read the
  bar, the status bar, the panel, `Choose target`, the sheet `Choose a target`, `aria-current`,
  no heading `Start`, and fitting: kept (FR-028). 063 US19-S3 waits for the heading `Chart a
  frame`, which US3 removes from `/`: US3 edits it (owner approval 4). 063's
  `frameWords.test.ts` (063 US8) reads
  FR-036's headings and phrases and the design file's `Top Bar` description `site chip while
  no session kind is set`, which US12 keeps; its `designPlaces.test.ts` (063 US25, FR-047) reads
  the nine `DESIGN.md` placings (the guidance's `` links to `/start` `` among them) and none
  of six old phrases, which US12's rewrite of the Guidance block section keeps; its
  `designFile.test.ts` (063 US15, FR-044) reads five design entries' words and `Start Page`,
  `Page Bar`, `Status Bar` and `Settings Page` once each: US12 edits `Top Bar` and `Guidance
  Block`, none of those, and adds `Observe Page`, `Testing Section` and `MCP Activity Banner`.
- 063's `frame-settings.spec.ts` 063 US24-S1 reads, at 1440 by 900 on `/tools`, the regions
  `Align the finder camera` and `Focus a camera` side by side and the page fitting: Testing
  (US1) is a third region, named neither, after both in `ToolsPage`'s `main` (its fourth
  child, after the header), so the grid places it in a row below them and their row is
  unchanged; it is as wide as one column or more and fits (FR-028).
- 063's page rig (063 US17) answers `GET /api/activity` with `{"version":"test"}`, no list under
  `activity`, which FR-025 ignores, so no 063 test sees the banner; its tests at `/tools`
  (063 US17-S3, 063 US2-S4, 063 US11-S2, 063 US11-S3, 063 US13-S6's first render) read the heading `Tools`, the
  bar, the banner's site chip and the rig's answers by URL, none of which Testing (US1) holds
  or changes. 063's `setup_solving.rs` 063 US14-S4 reads the README's `## Setup checklist`, which
  US9's README edit (the GoTo sentences) does not touch.
- 063's `SiteOnStart.test.tsx` 063 US11-S4 (paired, `site` null, `no_site`, V, at `/`) reads the
  guidance's link `Set your site` (`href` `/start`), its text holding `Set your site on
  Start.`, and the press: from US7 the region is `Target M42` (it was `Target M42 · Great
  Orion Nebula, Orion Nebula`, `crates/finder/web/src/components/GuidanceBlock.tsx:33-37`)
  and holds `A site is needed. Set your site on Start.` and that link (FR-014), so it holds
  if 063 finds the guidance as `/^Target/`, as `McpNote.test.tsx` does, or the link by
  name. The re-anchor reads 063's landed query; one that names the region whole gains an
  edit in approval 8 (US7).
- `crates/finder/web/src/components/ImagingRunBlock.test.tsx:365-372` and
  `crates/finder/web/src/nightPicture.test.ts:63-68` read `DESIGN.md` lines US12 does not
  touch (the night-picture sentence keeps its words; only "and the survey view" before it
  goes).

## Test impact

Every existing test a story edits or removes, counted by test case (an `it.each` row is a
case; a Playwright declaration counts once however many times it loops). "Breaks" counts the
cases that would fail with the code change and no edit; every case here would but
`crates/finder/web/src/components/GoToControl.test.tsx:71-75` and 063's `FreshTab.test.tsx` 063 US13-S2, whose checks would pass with nothing to find and so are pointed at
the renamed button and at Observe's waiting line (063 US13-S6 holds such negatives too, re-pointed the same way, but its
positive reads break, so it counts as breaking). Vitest under `npm test`; Playwright under `CI=1 npm run e2e`; Rust under
`cargo nextest`. 063's tests are counted as 063's approvals leave them.

| File | Story | Cases changed (removed) | Kind | New expectation |
|---|---|---|---|---|
| `src/components/SurveyView.test.tsx` | US2 | 3 (3) | unit | removed with the survey (D3) |
| `src/offline.test.ts` | US2 | 1 | unit | no external URL in the page's source |
| `src/App.test.tsx` | US3, US14 | 2 | unit | first-run and restore on Tools' Testing (063's `serve` and `findByRole`, 063 US9, kept) |
| `src/App.calm.test.tsx` | US13, US6 | 4 | unit | upload rows on Testing (the next live report read on both pages); named stars in More |
| `src/App.live.test.tsx` | US13, US6, US15 | 4 | unit | the preference case reads Testing's chart and `/`'s live one; header and preview in More (US6), turn words in More (US15) |
| `src/App.rotation.test.tsx` | US6 | 1 | unit | preview in More |
| `src/App.target.test.tsx` | US14, US5, US6 | 2 | unit | a live report; the line after the chart; title and list in More |
| `src/components/StopButton.test.tsx` | US13, US8 | 2 | unit | frame sheet from Testing; `GoTo M42` (in the GoTo case as 063 US9 leaves it) |
| `src/components/StopTrack.test.tsx` | US8 | 2 | unit | `GoTo M42` |
| `src/components/ToolsPage.test.tsx` | US13 | 1 | unit | a frame picked on Tools charts there |
| `src/components/SetupPage.test.tsx` | US14 | 1 | unit | a live report where a sample was restored |
| `src/components/ImagingCameraSection.test.tsx` | US15 | 1 | unit | the exposure readout in More |
| `src/components/GuidanceBlock.test.tsx` | US15, US7, US16 | 4 | unit | turn and tilt from `TurnTilt` (US15); `M8 · too low` (US7); `pointing 2 min ago`, `Waiting for a live solve.` (US16); `noDirections` also asks `TurnTilt` (3 more cases keep their subject) |
| `src/components/GuidancePush.test.tsx` | US15, US16 | 4 | unit | the turn line's class on `TurnTilt` (US15); `On target`, one away-and-age line, `:105` too (US16) |
| `src/components/TrackControl.test.tsx` | US15 | 2 | unit | `TrackControl` rendered itself for its readout |
| `src/components/NudgeBlock.test.tsx` | US17 | 3 | unit | `Nudge` pressed first |
| `src/components/GoToControl.test.tsx` | US8, US18 | 12 | unit | `GoTo <target>` (5), `/^GoTo /` (1) (US8); progress read in `GoToCard` (5), the recorded slew names `NGC 1976` (1) (US18) |
| 063 `src/components/PagePaths.test.tsx` (063 US9) | US3 | 1 | unit | 063 US9-S2: `main` holds the waiting line |
| 063 `src/components/PageFirstRead.test.tsx` (063 US18) | US3, US13 | 3 (1) | unit | 063 US18-S1 and 063 US18-S2: `main` holds the waiting line (US3); 063 US18-S3 removed, 063 FR-038 withdrawn (US13) |
| 063 `src/components/SettingsPage.test.tsx` (063 US7) | US3 | 1 | unit | 063 US7-S2: `Back to console` lands on the waiting line |
| 063 `src/components/SiteOnStart.test.tsx` (063 US11) | US13, US14 | 2 | unit | no `Frames` (063 US11-S1, US13); 063 US11-S5's unpaired session gains a node and a live report, no site (US14) |
| 063 `src/components/FreshTab.test.tsx` (063 US13) | US3 | 5 | unit | `main` holds the waiting line where 063 US13-S3 to 063 US13-S6 read `Chart a frame`; 063 US13-S2's and 063 US13-S6's negatives read no waiting line |
| `e2e/console.spec.ts` | US2, US3, US13, US4 | 6 (1) | e2e | survey half gone; testing on Tools, the phone test retitled (US4); wide test removed (US4, its checks US11-S3's) |
| `e2e/live-off.spec.ts` | US3 | 1 | e2e | the waiting line in `main` |
| `e2e/night-legibility.spec.ts` | US4 | 4 | e2e | its helper charts the sample on Tools |
| `e2e/session.spec.ts` | US14 | 3 (2) | e2e | chart tests removed (US11-S1, -S2, -S5); site half kept |
| `e2e/simulate.spec.ts` | US6, US15 | 3 | e2e | header figures and preview in More (US6); turn words in More (US15) |
| `e2e/tracking.spec.ts` | US15 | 2 | e2e | readout in More |
| `e2e/goto.spec.ts` | US6, US8, US18 | 3 | e2e | preview in More; `GoTo M42`, `GoTo M31`; the Stop test's second pass presses `GoTo again` |
| `e2e/mcp.spec.ts` | US8 | 1 | e2e | `GoTo M42` |
| `e2e/nudge.spec.ts` | US17 | 4 | e2e | `Nudge` pressed in the `beforeEach` |
| 063 `e2e/frame-pages.spec.ts` (063 US19) | US3 | 1 | e2e | 063 US19-S3 waits for `Pages`' link `Observe` with `aria-current` `page`, not the heading `Chart a frame` |
| `playwright.config.ts` | US11 | (config) | e2e | `observe-*.spec.ts` in `simulate` |
| `crates/finder/tests/console/model_docs.rs` | US9 | 1 | Rust | the README's "until the next GoTo or a change of target" |

**Totals.**
- **Unit:** 61 cases in 22 files (17 existing on `main`, 5 of 063's): 57 edited, 4 removed
  (SurveyView 3, 063's PageFirstRead 063 US18-S3 1); 59 break without their edit, and
  `crates/finder/web/src/components/GoToControl.test.tsx:71-75` and 063's FreshTab 063 US13-S2 would pass with nothing to find. GuidanceBlock's helper edit
  reaches 3 more cases, which pass either way and keep their subject.
  Ten unit files (App.test, App.calm, App.live, App.target, StopButton, GuidanceBlock,
  GuidancePush, GoToControl, SiteOnStart, PageFirstRead) and three browser files (console.spec,
  simulate.spec, goto.spec) are edited by more than one story; each story edits only the
  lines its change breaks. Of the 61, 36 are in 16 files 063 also edits (11) or creates (5);
  each edit starts from 063's text (spec.md approvals 4 to 10 name 063's approval and story
  for each).
- **E2e:** 28 declarations in 10 files: 27 of the 47 on `main` (39663cc2, the same files as at
  4ad34e7c), in 9 files, and 063's `frame-pages.spec.ts` 063 US19-S3 (US3); 25 edited, 3
  removed (console.spec's wide test, session.spec's first-screen and night tests); all 28
  break without their edit. 21 of the 27 are in the 7 files 063 also edits (console.spec,
  live-off.spec, night-legibility.spec and session.spec from 063 US13, session.spec from
  063 US10, 063 US11 and 063 US7 too, simulate.spec, goto.spec and mcp.spec), each edited from 063's text,
  and 063 US19-S3 is edited from 063's own. Their removed checks are US11's (S1, S2, S3, S5),
  and session.spec's ranking moves to US11-S5 with its numbers; the session console and the
  default console make no frames, so `/` charts nothing there, and their tests reach `/` by
  the bar's `Observe` (063's fresh-tab press, its approval 6 from 063 US13; 069's approvals 4
  and 5) or load `/tools` directly.
- **Rust:** 1 case edited (model_docs.rs, US9, approval 11); it breaks with the README edit.
- **Unchanged:** 063's other tests (its 17 other new Vitest files, its 6 browser files' other
  declarations and `e2e/kind.setup.ts`, its 2 Rust files), every other Vitest file (§ Shapes),
  the 20 other e2e declarations on `main`, and every other Rust test (§ Shapes).
- **New:** 17 Vitest files, 1 browser file and 1 Rust file (spec.md, 67 scenarios).

## User Story 1 - Testing on Tools

`TestingSection` with the picker, the solve, the chart and its header, roster and list, the
error note (`ErrorNote` moved here from `App.tsx`, App importing it) and the health line, the
grid and the line from a good answer only; `ToolsPage` renders it last with the session;
`ChartHeader`'s `level` and optional `onRetry`; the rig `src/test/observe.ts` (the rig, with
063's V, I and N, imported from 063 US17's `src/test/frame.ts`, which no 069 story writes,
answering `/api/setup` by the session's kind and `{"state":"off"}` for `/api/imaging`; K,
SAMPLES, M42); `TestingSection.test.tsx`. Until US13 the top bar's frame chip and App's picker
still work at `/`, beside Testing; until US14 App still restores the last sample at load (plan
trap 4). About 22 KB at 063's rates (76 %; probed, § Prerequisites 5).

## User Story 2 - The steady dots, and the survey leaves

`Chart`'s dots and their CSS; `SurveyView.tsx`, its test, the `Survey` icon and App's two
lines removed; `live` in the rig; `SteadyChart.test.tsx`; approval 3's edits of
`crates/finder/web/src/offline.test.ts` and `crates/finder/web/e2e/console.spec.ts:124-137`.
About 17 KB (58 %).

## User Story 3 - The first-run card and the health line leave Observe

App without the first-run card, the footer and the health read, with the waiting block (with
no target after the heading `Observe`, with one after the target block, FR-007);
`ObserveWaiting.test.tsx`; approval 4's edits from US3: `App.test.tsx`'s first test,
console.spec's device-frame test, live-off.spec, and 063's `FreshTab.test.tsx`,
`PagePaths.test.tsx`, `PageFirstRead.test.tsx` (063 US18-S1, 063 US18-S2),
`SettingsPage.test.tsx` and `e2e/frame-pages.spec.ts` (063 US19-S3's wait). About 16.4 KB
at 063's rates (56 %).

## User Story 13 - The frame chip leaves the top bar

`TopBar` without the frame chip and its props; App without the picker (FR-006);
`NoFrameChip.test.tsx`; approval 4's edits from US13: `App.calm.test.tsx`'s and
`App.live.test.tsx`'s upload cases, `StopButton.test.tsx`'s frame sheet, `ToolsPage.test.tsx`'s
FR-017 case, console.spec's night picker, and 063's `SiteOnStart.test.tsx` 063 US11-S1 and
`PageFirstRead.test.tsx` 063 US18-S3 (removed). About 16 KB at 063's rates (55 %).

## User Story 4 - Tools brings back the last sample

Testing's restore (FR-031): at mount the stored sample is solved. App does not change: its own
restore still solves the sample at load on every path until US14, `/tools` among them, where
it renders nothing of it. `TestingRestore.test.tsx`; approval 5's edits from US4:
console.spec's `open` (to `/tools`) and the tests that use it (the phone test retitled, the
night and no-match tests, the offline test), its wide test removed, and night-legibility's
helper. About 10 KB (34 %).

## User Story 14 - Observe charts only live

App without the solve state, the restore, the preference and the error note, the live
header's threshold from `camera_settings.sigma`; `unsolved` in the rig (US14-S2 emits it);
`ObserveLive.test.tsx`; approval 5's edits
from US14: `App.test.tsx`'s restore test, `SetupPage.test.tsx`, `App.target.test.tsx`, 063's
`SiteOnStart.test.tsx` 063 US11-S5 and session.spec. About 22 KB (about 75 %, 69-79 %).

## User Story 5 - The region Pointing

`Pointing` and `FieldLine`; App's top of page and the line after the chart; `aimed` and
PUSH in the rig (`unsolved` is US14's); `ObservePointing.test.tsx`; approval 6's edits. About 14 KB (48 %).

## User Story 6 - More: the chart header, the field list and the live photo

`ObserveMore` with FR-011's blocks; App's More (the chart header, the field list and the
preview move into it); `ObserveMore.test.tsx`; approval 7's edits from US6. About 16.5 KB (57 %).

## User Story 15 - More: the turn and tilt and Track's readout

`TurnTilt` out of the target block (exported from `GuidanceBlock.tsx`) and its Track drawn
with `readout={false}`; `TrackReadout` and `readout` in `TrackControl.tsx`; `ObserveMore`
given `session` (it has `stale` from US6) and drawing both (FR-032); TRACKING in the rig;
`ObserveMoreTrack.test.tsx`; approval 7's edits from US15. About 17 KB (58 %).

## User Story 7 - The target line

`GuidanceBlock` rewritten as the target line: the heading, the kind line and the statuses
that are not `pointable` (FR-014), a `pointable` one keeping today's words less the turn and
tilt until US16; BELOW, LOW, NEVER, SUN, NOSITE and the times in the rig;
`ObserveTarget.test.tsx`; approval 8's edits from US7. About 13.5 KB (46 %).

## User Story 16 - Where to push, or On target

The `pointable` status (FR-033): the push words, `On target`, the away-and-age line; an
`upload` pointing counted as none in the target line and in `TurnTilt`; ON and BARE in the
rig; `ObservePush.test.tsx`; approval 8's edits from US16. About 15.5 KB (53 %).

## User Story 8 - GoTo names its target

`GoToControl`'s `label`; in the target line Track's control first, then the actions row
(`GoTo <name>`, `or push the tube there`, the Track-is-on line), today's Nudge block, and the
MCP note (FR-015, FR-017); SATURN in the rig; `ObserveActions.test.tsx`; approval 9's edits
from US8. About 13.5 KB (46 %).

## User Story 17 - Nudge, the next target and the rows

`Next target` and the `Nudge` button in the actions row, the Nudge block only while open
(FR-016); `recenterOffered`; `NextTargets`' `rowAction`; App's rows and `Search every target`
(FR-018, FR-019); PUSHED in the rig; `ObserveNext.test.tsx`; approval 9's edits from US17.
About 17 KB (58 %).

## User Story 9 - The console names a GoTo's target

`goto.rs`'s `target_id` and `forget_finished` (a progress naming a target only),
`edit_session`'s clear on a change of target, the README's two sentences,
`tests/motion/goto/target.rs` (US9-S1) and approval 11's line; `api.ts`'s types (types only,
so `dist` is not rebuilt). About 11 KB (38 %).

## User Story 18 - The GoTo card

`GoToCard`, `observeGoTo` and `progressText` (moved from `GoToControl`); in the target line
the card, the done line and `GoTo again`, and no `GoTo <name>` while it runs (FR-020, FR-022,
FR-023); the GoTos, HALTED and the second sync in the rig; `GoToCard.test.tsx`; approval 10's
edits. About 21 KB (70-75 %).

## User Story 19 - Cancel, the corrections and the chart's pause

`Cancel GoTo` in the card (FR-034); `useCorrections` and the list `GoTo corrections` in the
card and after the done line (FR-021); App's slewing line (FR-024); `GoToRunning.test.tsx`.
About 11 KB (38 %).

## User Story 10 - The MCP activity banner

`getActivity`; `useActivity`; `ActivityBanner`; App's banner; A1 to A4 in the rig;
`ActivityBanner.test.tsx`. About 12 KB (41 %).

## User Story 11 - Wide and in a browser

App's grid; approval 1's glob; `e2e/observe.ts` (063's `offRed` and `fits` imported, `aim`,
`aimByTrack`, `afterAim`); `observe-page.spec.ts`. About 15.5 KB (53 %).

## User Story 12 - The words

`DESIGN.md`, `.impeccable/design.json` and the surfaces note as approval 2 gives them;
`observeWords.test.ts`. No source changes, so `dist` is not rebuilt. About 17 KB (58 %).

## Verification (every story, before proposing)

- **The factory gates** (`ergane.yaml` at 4ad34e7c):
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

1. **The earlier specs have landed**: every spec in `depends_on_landed`. 062 has landed in
   full (`main` 39663cc2). 063 has not: it was flipped to `ready` at `main` ef054e68 (PR #497)
   and is not built. Its trio is on `main`, so the validator and the dry preflight read it and
   report nothing; only `depends_on_landed` holds 069 until 063 lands. Once it has, re-anchor: read every `path:line` again (page and test files are
   the same at 39663cc2 as at 4ad34e7c, the cites' base), re-run the validator and the dry
   preflight, and keep the shared writes § Refinement Record names for 063 as its last
   writers (`App.tsx` 063 US26, `TopBar.tsx` 063 US7, `Chart.tsx` 063 US19, `index.css` 063 US6, `api.ts`
   063 US22, `GuidanceBlock.tsx` 063 US11, `ToolsPage.tsx` 063 US24, `playwright.config.ts` 063 US19,
   `DESIGN.md` 063 US25, `.impeccable/design.json` 063 US15, `crates/finder/README.md` 063 US14, `dist`
   063 US24, and the tests it edits or creates), dropping the `main` writer beside each once 063
   has replaced it; 063's names for `PageLink`, `usePolling`, `useSetup`, `Pages`,
   `src/test/frame.ts`'s V, I and N, its test files and their scenarios are taken from its
   flipped trio (spec.md § Clarifications, the alignment session).
2. **063's shapes as landed**: `session_kind` through `useSession` (063 FR-039, 063 US9), `/`
   opening Observe only with a kind and, at a page load, only once the checklist's
   `solving_at` is in (063 FR-042, US13, over FR-043 and FR-045, 063 US14 and 063 US16), the
   `kind-simulate` project's imaging kind with `line_up` skipped and its wait for
   `solving_at` (063 US17), the `default` and `session` helpers' press of the bar's `Observe`
   (063 US13), the heading-free wait of 063 US19-S3 as US3 edits it (approval 4: the seat
   re-anchors its "from" text, taken from 063's plan and its probe, to the landed test), and the edits its approvals 2, 6, 7 and 8 make to the tests 069 edits again
   (`FreshTab.test.tsx` and live-off.spec as 063 US13 leaves them, `PageFirstRead.test.tsx`
   as 063 US18 writes it).
3. **062's shapes as built**: `GET /api/activity`'s `{"activity":[…]}`, its words (among them
   "made this a visual session") and `watch`, and `session_kind`.
4. **The owner decisions are answered and the approvals given.** Every decision is answered
   (4, 5, 6 and 10 on 2026-12-03); the approvals are given by the flip.
5. **A cynical review of this trio, then probe builds from this text alone, after 063 lands**
   (the owner's rule of 2026-12-01: a story of 22 KB raw or more not yet measured, or one with
   a new or changed number or state rule since its last probe; no 069 story has been probed).
   Probed, each with its trigger:
   - US1: about 22 KB raw (76 %), unmeasured.
   - US2: a new number rule, the dot's radius from the magnitude.
   - US4: a changed state rule, the restore moved to Testing (App's and Testing's both solve
     at `/tools` until US14), and the moved browser tests.
   - US14: a changed state rule, `/` charts only live (the preference and the restore leave).
   - US16: a new number rule, `On target` (decision 4), and a new state rule, the upload one.
   - US9: a new state rule, the server's `target_id` and its clear on a change of target.
   - US18: a new state rule, the card's states and `observeGoTo`.
   - US19: a new state rule, the corrections' list (when it empties and when it appends).
   - US10: a new state rule, the banner's seen and closed entries.
   - US11: new number rules, the phone's first screen and the exact ranking, measured (§ Risks).
   US3, US13, US5, US6, US15, US7, US8, US17 and US12 are read only (under 22 KB, no new rule),
   their old tests checked by reading.

## Outside the factory

- **A field night** on the owner's phone and the Surface, written here and not run: with a
  kind set, Observe's first screen with a target at night (the heading, the push words, Track
  and the chart above the page bar); the steady dots against the real sky; a GoTo's card
  while the mount slews (the counted pointing moving, the distance falling, each correction
  listed), and Cancel; a push by hand with Track on (Recenter in place of Nudge, Track
  following every push, even while no frame solves); the rows' GoTo; the banner while an MCP
  client acts; Observe wide on the Surface; Testing on Tools at the bench.
- **Later specs**: 064's words for every line here; 070's Image; decision 6 (b)'s server
  story with G20's sheet; the eyepiece question with the line-up (decision 8); 066's preview
  frames block, whose place on Observe is More.

## Plan traps

They bind every story.

1. **One evidence budget.** *Check:* each story's whole diff stays under 60 % of 65,536 B
   (39,321 B), measured with `git diff <base> -- . ':(exclude)crates/finder/web/dist' | wc -c`
   from the previous story's tip. Estimates, re-made on 2026-12-04 by 063's measured rates
   (its trial build and re-cut: an edit hunk of an existing test 650 B; page code ×1.4; a new
   Vitest file 1.1 KB and 1.45 KB a scenario; a browser file 0.6 KB and 1.5 KB a test; Rust
   code ×1.68, Rust tests ×1.21, fixtures ×2, the README ×3.1, docs ×1.39; removals at their
   bytes on `main`), as raw KB and a share of the line (raw × 1.35 / 39,321 B, so 29,127 B
   raw is 100 %):

   | Story | Raw KB | % | How |
   |---|---|---|---|
   | US1 | 22 | 76 | moved blocks about 5.5 KB of code, the rig about 5, four scenarios 6.9, `ChartHeader`, `ToolsPage` and App 1.4; probed |
   | US2 | 17 | 58 | the survey's removal 7.4 measured, the dots 1.2, three scenarios 5.45, two hunks |
   | US3 | 16.4 | 56 | code 3.4, two scenarios 4.5, 12 hunks (063 US19-S3's wait among them) |
   | US13 | 16 | 55 | code 3.2, one scenario 2.55, edits about 10 (`App.calm` 3.1, `App.live` 2.6, 063 US18-S3's removal 1.4) |
   | US4 | 10 | 34 | Testing's restore 0.8, one scenario 2.55, browser edits about 6.5 (console.spec's `open` and its tests, the wide test's removal, night-legibility's helper) |
   | US14 | 20-23 | 69-79 | App's removals 4.5 measured, `ObserveLive` 4.0, Vitest edits 3.9-6 (SetupPage.test:118-163, App.target and 063 US11-S5 each gain an `EventSource` stub, a live report and a connected node; App.test.tsx:42-59 rewritten), session.spec 7.5 (its removals and helpers), `unsolved` 0.5 |
   | US5 | 14 | 48 | code 3.5, fixtures 1.6, four scenarios 6.9, three hunks |
   | US6 | 16.5 | 57 | code about 4, three scenarios 5.45, 11 hunks 7.2 |
   | US15 | 17 | 58 | the turn and tilt and the readout moved about 3.5, TRACKING 0.8, one long scenario 2.9, about 14 hunks 9.5 |
   | US7 | 13.5 | 46 | the target line rewritten about 5, five fixtures 1.6, three scenarios (S2 renders five) 6.3, one hunk |
   | US16 | 15.5 | 53 | code about 3.5, ON and BARE 0.6, four scenarios 6.9, seven hunks 4.5 |
   | US8 | 13.5 | 46 | code 2.8, SATURN 0.7, two scenarios 4.0, nine hunks 5.85 |
   | US17 | 17 | 58 | code 5.0, PUSHED 0.6, five scenarios (S2 and S4 long) 8.8, four hunks 2.6 |
   | US9 | 11 | 38 | Rust code 2.5 and `mod.rs` 0.3, the Rust test 5.5, the README 0.9, `model_docs.rs` 0.65, `api.ts`'s types 1.0 |
   | US18 | 20.5-22 | 70-75 | `GoToCard` with `observeGoTo` and the steps 3.1-3.9, GoToControl's moved lines 1.35, the target line 2, six GoTo fixtures with `destination`, `counted` and `target_id` 3-3.6, four scenarios 7.6, approval 10's edits 3.3 |
   | US19 | 11 | 38 | `useCorrections`, `Cancel GoTo` and the slewing line about 3.4, three scenarios 5.45, hunks about 2 |
   | US10 | 12 | 41 | code 3.9, A1 to A4 1.2, four scenarios 6.9 |
   | US11 | 15.5 | 53 | the grid 1.4, the config 1.3, `e2e/observe.ts` 2.1, six browser tests about 10.6 |
   | US12 | 17 | 58 | drafted 13 KB × 1.39 (063's docs stories measured 16.7 to 19) |

   All but US1 (about 76 %) and US14 (about 75 %, 69-79 %) are at or under 75 %, US18 at 70-75 %;
   all three are under 81 % and probed (§ Prerequisites 5), which measures them. A probe story must measure under 29,127 B (1.35
   times it under the line); one over it is cut again by the seat before the flip. US4 edits
   the browser tests whose subject, the stored frame, moves to Testing with their helper,
   before US14 stops `/` restoring it; each passes at both tips (trap 4).
2. **Observe always has a kind, and a load needs tonight's evidence.** *Check:* every Vitest
   scenario that renders `<App />` at a typed path puts `session_kind` in its session (K), and
   the Observe rig answers `GET /api/setup` with 063's V (I for an imaging session, N with no
   kind), whose `solving_at` lets the load open the typed page (063 FR-042, its plan trap
   16), and `GET /api/imaging` `{"state":"off"}`; no browser test sets or switches a kind;
   Observe's browser file runs on the `simulate` console 063 gives the imaging kind, after
   `kind-simulate` has waited for `solving_at`, so `page.goto("/")` opens Observe; the tests
   069 edits on the `default` and `session` consoles, which never solve live, reach `/` by
   the bar's `Observe` (owner approvals 4 and 5) or load `/tools`; nothing on Observe differs
   by kind.
3. **A later story never changes what an earlier story's test finds** (the lesson of 062's
   US3/US4 and 063's reviews). An earlier story's test file is an existing test: no story
   writes a test file an earlier story of 069 created, and each adds its own.
   `src/test/observe.ts` and `e2e/observe.ts` are shared fixture modules: a later story adds
   exports to them, lists them in its `writes`, and changes no export already there. The
   queries each story's tests make, and why no later story changes what they find:
   (a) **US1** (at `/tools`): the region `Testing` (exact), the headings `Tools` (1), `Testing`
   (2), `Sample frames`, `Orion` and `No match` (3) inside it, its buttons by exact name, the
   image `Chart of orion2.jpg …` and the group `Show on the chart` inside it, the dialog
   `Choose a frame` by name, the alert inside it, `POST /api/solve` by URL and its form, and
   "no heading `Orion` outside the region": US13 removes App's picker (closed dialogs are not
   exposed, so the name finds Testing's either way); US2's dots add circles only; US4 adds the
   restore, which US1's scenarios do not trigger (no `finder.frame`); no later story puts a
   chart or an `Orion` heading on Tools.
   (b) **US2**: `circle.dot`, `.mark-matched`, `.mark-expected` and `[data-star]` counted
   inside the figure; the image `Chart of Live frame 42 …` (exact); no survey button or
   heading: later stories keep the image's name and hide the chart only while a GoTo slews
   (US19), which K never does.
   (c) **US3**: in `main` the heading `Observe` (level 1), the waiting text and the link `Open
   Start`; with a target, the waiting text and `Open Start` after the region whose name
   begins `Target` and no heading `Observe`; no `footer` in `main`; no `Chart a frame`, `Chart
   the Orion sample` or `Open your own frame`; `Open Start`'s push to `/start` and the heading
   `Start`: US13 removes only the chip and App's picker (the dialog is closed in US3's
   renders); US5 moves the heading inside the region `Pointing`, still in `main` and still
   the one `Observe` heading; US7 renames the target region `Target M42`, still beginning
   `Target`, and gives it the page's one level-1 heading; no later story adds a link `Open
   Start`, a footer or an `Observe` heading with a target.
   (c2) **US13**: in the banner, at `/`, `/start`, `/settings`, `/tools` and `/imaging`,
   `Choose target` and no `Frames` or `Live frame…` (after live(K) is emitted at `/`): no
   later story adds a frame chip; the activity banner (US10) is a region outside the top
   bar's `header`.
   (d) **US4** (at `/tools`): a request `POST /api/solve` (one or more: App's own restore also
   solves there until US14) and the heading `Orion` (3) in the region `Testing`: US14 removes
   App's restore and leaves Testing's; no later story changes Testing.
   (d2) **US14**: no `POST /api/solve` at `/`; the waiting text; no image `Chart of` before a
   live report; after an unsolved frame 43 the image `Chart of Live frame 43 …` (the solve
   held, named by the newest frame) and no image `Frame Live frame 43`; no `Try again…`
   button and no error note: no later story sends a solve from `/` or adds a button
   beginning `Try again`.
   (e) **US5**: the region `Pointing` (exact) and its texts; with aimed(PUSH) and nothing
   charted, no region `Pointing`, no heading `Observe` and the waiting text after the target
   region; one heading `Orion` (US6's chart
   header is level 2 inside closed More; US7's heading is `M42 · …`, only with a target), the
   image's exact name, `In the field: …` (exact) and the order region, image, line (US11
   places by grid, the order unchanged), `No match`, `Frame Live frame 43`: unchanged by every
   later story.
   (f) **US6**: `More`'s `aria-expanded`, the region `More`, the region labelled by the level-2
   heading `Orion`, its texts, the heading `In the field`, the preview, one heading `Orion`,
   and for K no level-2 heading and no text beginning `turn `: US15 adds to More the turn and
   tilt and Track's readout, which hold no heading and which K (no target, no Track) draws
   neither of; US7 to US12 add nothing else inside More.
   (f2) **US15**: in the region `More` the turn and tilt text and the readout's terms and
   values, in the region `Track` no readout term, and after 6 s no text beginning `turn ` in
   More: US16 takes the turn words away only for an `upload` pointing (US15's is live); no
   later story puts a readout term in `Track` or the turn words elsewhere.
   (g) **US7**: the region `Target M42` (exact), its heading, texts it holds (`contains`,
   never the region's whole text), no `[data-push]` once stale, the `<time>` elements by
   `dateTime` (one for NEVER), `Set your site`'s `href` and push, `Loading guidance…` and no
   `Pointable now`: US16 changes only the fresh `pointable` status, which none of US7's
   renders holds; US8 and US17 add buttons, Track (with no `<time>` or `[data-push]`) and the
   MCP note; US18 adds the card and the progress line only with Observe's GoTo, which `aimed`
   has not; More and the banner sit outside the region.
   (g2) **US16**: the region `Target M42` (exact), its heading before `[data-push]`,
   `[data-push]`'s exact text and its absence for ON, BARE and an `upload` pointing, the
   away-and-age line, `On target · 14″`, no text matching `On target ·` without a separation,
   `Waiting for a live solve.`, no region `Pointing`, and in More no text beginning `turn `
   for an `upload` pointing: US8 and US17 add buttons, Track and the MCP note, none holding
   `[data-push]` or `On target`; US18's progress line, which may read `On target ·`, shows only
   with Observe's GoTo, which `aimed` has not.
   (h) **US8**: inside the region `Target M42` the button `GoTo M42` by exact name (enabled,
   or disabled and described by the refusal), `or push the tube there`, the Track-is-on line,
   the region `Track` and its switch before `GoTo M42`, no `GoTo again`, and `POST /api/goto`
   by URL: US17 adds `Nudge` and `Next target` to the row and changes neither `GoTo M42` nor
   Track; US18's card and `GoTo again` show only with Observe's GoTo (no `goto` in US8's
   sessions); the banner shows nothing (the rig answers `{"activity":[]}`).
   (h2) **US17**: buttons by exact name inside the region `Target M42` (`Nudge` and its
   `aria-expanded`, `Next target`, `GoTo M42`, `Recenter M42` inside `Track`), the region
   `Track` before `Nudge` and before the region `Nudge`, Track's status by role and text, the
   region `Nudge` and its four buttons, the rows' buttons by exact name inside their list
   items, "no button whose name begins `GoTo`" with no mount, `Search every target` after the
   rows, the dialog `Choose a target`, and requests by URL and their order: US18's card and
   `GoTo again` show only with Observe's GoTo (no `goto` in US17's sessions); the banner shows
   nothing.
   (i) **US9**: the Rust test's `GET /api/session` reads (`goto` and its `target_id`) and
   `model_docs.rs`'s README sentence: no later story changes the server or the README.
   (i2) **US18**: the region `GoTo` within the target region, the list `GoTo steps` by name,
   `aria-current`, the status by role and text inside the region `GoTo` (or the target region
   once done, where no Track status shows in its sessions), `… to go`, `Counted pointing: …`
   and `Going to …`, `GoTo again`, `GoTo Saturn`, `GoTo M42` disabled during a second sync, no
   region `GoTo` for a second sync or another target's finished GoTo, and `POST /api/goto`:
   US19 adds `Cancel GoTo` and the list `GoTo corrections`, names none of US18's queries
   uses, and hides the chart while slewing, which US18 does not read; US10 to US12 change none.
   (i3) **US19**: `Cancel GoTo` and its `POST /api/stop` and `GET /api/session`, the list `GoTo
   corrections` and its items, the slewing line, the chart's absence while slewing and its
   presence during a second sync: US10 to US12 change none.
   (j) **US10**: the region `MCP activity`, its words, `Watch` and `Close`, requests to
   `/api/activity` by URL, the path, the headings `Imaging` and `Start`: US11 and US12 change
   none.
   (j2) **US11**: the regions `Target M42`, `Track` and `Pointing`, the image whose name
   begins `Chart of`, the group `Show on the chart`, the navigation `Pages`, `More`, `MCP
   activity`, the heading `What to look at next` and `Like M42: other diffuse nebulae` and the
   rows' buttons; the `/api/similar` response: US12 changes none.
   (k) **063's queries at `/` with a kind** (`frame-pages.spec.ts` 063 US19-S1 and 063
   US19-S2, `frame-status.spec.ts` 063 US6-S3 and 063 US6-S4, `frame-panel.spec.ts` 063
   US12-S2, `frame-fresh.spec.ts` 063 US13-S8, 063 US2-S3, 063 US6-S1 and 063 US6-S2, and 063
   US11-S1 as approval 4 edits it): the bar, the status bar, the panel, `Choose target`, the
   dialog `Choose a target`, `aria-current` and fitting: 069 removes from the banner only
   `Frames` (US13) and adds the region `MCP activity` outside it, and adds nothing those
   queries also find: `Open Start` is no link `Start` (063 reads its page links inside `Pages`
   or `Start's foot`), the rows' `Choose <id>` is no `Choose target`, Observe keeps one
   level-1 heading and no `status` at rest, and Testing on Tools names none of Tools' regions.
   063 US19-S3 waited for the heading `Chart a frame`, which US3 removes from `/`: US3 edits
   that wait to `Pages`' link `Observe` with `aria-current` `page` (approval 4), which every
   story keeps at `/`, and the rest of it (`Choose target`, the dialog `Choose a target` and
   its measure, `/start`'s screenshots) reads nothing 069 changes. PagePaths 063 US9-S2,
   PageFirstRead 063 US18-S1 and 063 US18-S2 and SettingsPage 063 US7-S2, as approval 4 edits
   them, read `main` holding the waiting text: their sessions chart nothing (no live report)
   and hold no GoTo, and the text shows with and without a target at every story from US3
   (FR-007); so do `FreshTab.test.tsx` 063 US13-S3 to 063 US13-S6 and live-off.spec, and 063
   US13-S2's and 063 US13-S6's negatives read its absence on Start, which never shows it.
   SiteOnStart 063 US11-S4 finds the guidance's link and text, which US7's region keeps
   (§ Shapes).
   *Check:* every earlier test passes unchanged at each story's tip.
4. **No stand-in is pinned** (062's lesson: an early story's placeholder that its own test
   pins and a later story fills). The chain's transitional states, and why none is pinned:
   US1 to US3, Testing beside the frame chip and App's picker at `/` (US1's scenarios use
   Testing's own buttons at `/tools`; US3's press no chip; US13-S1 then asserts it gone, a
   new story's own test); US1 to US4, the last sample still restored at `/` (none of their
   scenarios stores `finder.frame` but US4-S1, which renders `/tools`; US14-S1 then asserts
   the opposite at `/`, a new story's own test); US4, App's restore and Testing's both solving the stored sample at `/tools` (US4-S1
   asserts a request `POST /api/solve`, not their number, and the heading in `Testing`, which
   App's restore never draws on Tools; US14 leaves Testing's alone). US4 edits the browser
   tests of approval 5 whose subject, the stored frame, moves to Testing with their helper
   `open`, before US14's change breaks them at `/`: each reads Testing at `/tools`, so it
   passes at US4's tip, where both restores run, and at US14's, where only Testing's does;
   the offline test reads `/` and `/tools` both and passes at both tips. US5 to US6, the
   chart header after today's target block (US5's scenarios read no chart header with a
   target); US5 to US7, today's target block (US5 and US6 name no target region; US6-S1 reads
   More and the document's one heading `Orion`, which US7's `M42 · …` leaves one); US6 to US15, the turn and tilt still in the target block and Track still
   drawing its readout (US6's scenarios read no turn words but with K, which has none at
   either tip, and no readout); US7 to US16, a `pointable` status in today's words less the
   turn and tilt (US7's renders hold no fresh `pointable` guidance: S1's is stale, S2's are
   not pointable, S3's is loading); US7, today's GoTo, Track and Nudge in the target line
   (US7's scenarios press none); US8 to US17, today's Nudge block always drawn and no `Next
   target` (US8's scenarios read neither); US8, GoToControl's progress line (US8's sessions
   have no `goto`). US8 draws `GoTo <name>` alone, whatever `goto` holds; `GoTo again`
   arrives with FR-022 in US18, whose rule names Observe's GoTo, so approval 9's GoToControl
   rows (recorded `done` progress naming no target) read `GoTo <name>` at US8 and at US18
   alike. US18 to US19, the card with no `Cancel GoTo` and no list `GoTo corrections`, and
   the chart drawn while the mount slews (US18's scenarios read none of the three). *Check:*
   no scenario's Given holds what a later story changes.
5. **Every rig and fixture fact stated and true.** The rig answers what spec.md's definitions
   say and nothing else: `PUT /api/session` answers the session as it stands, so a row's GoTo
   leaves M42 the target (US17-S4 asserts the requests, not a new target); every write but that
   `PUT` answers `200` `{}` unless the scenario's `answers` say otherwise (`POST /api/solve`
   among them, which US1's, US4's and US14's scenarios answer); `/api/activity` answers
   `{"activity":[]}` and `/api/samples` `[]` unless answered. A live report carries the
   session's guidance, because a live pointing newer than the session's (`pointing_seq` 8
   against aimed's `seq` 7) replaces the session's guidance
   (`crates/finder/web/src/useLive.ts:44-57`); US18-S2 and US19-S2 emit live(DONE) for that reason. K's
   mount is connected and still; SLEW's moves (`moving` true, `counted` present); CORRECT,
   DONE, STOPPED and HALTED are still. Every GoTo of the rig names M42 (`"target_id":"NGC
   1976"`) but the second sync, which names none and moves (`motion` `second_sync`). The
   browser helpers' first `PUT /api/session` sets no target, so a GoTo an earlier browser file
   left finished is cleared (FR-030) before Observe opens. aimed's pointing is one second old at `TIME`, so a scenario
   that advances 6 s sees it stale. TRACKING's readout shows `Longest exposure (1 px smear)`
   only with `imaging_camera`, which each scenario using it adds. ROOF does not solve. 063's
   checklist read gets V, I or N by the session's kind as it stands (V and I hold
   `solving_at`, so a load at a typed path opens its page, 063 FR-042; K without the kind
   gets N), `GET /api/imaging` `{"state":"off"}` (US3-S2 then renders Image at `/imaging`),
   and 063's status read junk, which keeps no view (063 FR-027, under its FR-002's rule). A finished second sync an
   earlier browser file left stays (FR-030) and shows no card (FR-020). *Check:* each
   scenario's Given names only these.
6. **Each existing test's edit is its approval's, and keeps its check.** *Check:* the diff of
   every existing test file changes only the lines its approval names; a check that moves
   (to Testing, to More, to US11) is present at its new place in the same story or, for the
   three removed browser tests, in US11; a removed case is one approvals 3 to 5 list.
7. **Locators in the block's own region.** Observe's and Testing's controls are asserted
   inside the region `Testing`, `Pointing`, `Target <name>`, `GoTo`, `More`, `Track`, `Nudge`,
   `MCP activity` or the row's list item, by exact name; the chart's marks and dots inside its
   `figure`.
8. **Night mode.** Observe with More open, Observe with a target, and the banner each have a
   night screenshot with no off-red pixel (US11-S2, US11-S4); Testing's is the edited
   `crates/finder/web/e2e/console.spec.ts:83-99`; every new element uses the page's colour
   tokens.
9. **Fake timers with `<App />`.** `useSession` polls every 500 ms with a mount
   (`crates/finder/web/src/useSession.ts:64`), and 063's setup and status reads and 069's
   activity read every 5 s: assertions count requests by URL only.
10. **Times by their `dateTime`**, never by the formatted text, which follows the test's time
    zone.
11. **The phone's first screen** (063's lesson). With 063's 2rem status bar and 3.5rem fixed
    page bar, a 390 by 844 phone keeps about 788 px above the bar; Observe with a target
    spends, by today's classes, about 88 px on the top bar and status bar, about 330 px on the
    target region (heading on two lines, kind line, push words, Track, the actions row on two
    lines) and about 250 px on the chart's image, about 700 px in all, and about 40 px more
    for the legend, about 740 px. With no target, about 540 px (the region `Pointing`, the
    image, the legend). *Check:* US11-S1 and US11-S6 measure it at 390 by 844 and 412 by 915;
    US11's probe reports the margin.
12. **The words keep 063's.** *Check:* US12 leaves 063's FR-036 headings and phrases
    (`frameWords.test.ts`, 063 US8), its 063 FR-047 nine placings with none of their six old
    phrases (`designPlaces.test.ts`, 063 US25; the Guidance block section keeps `` links to
    `/start` ``), keeps the night-picture sentence, and leaves the design entries 063's
    `designFile.test.ts` (063 US15) and `frameWords.test.ts` read (FR-044's five, its four
    components, `Top Bar`'s `site chip while no session kind is set`) as they are.
13. **No timing, place or host in committed text.**

## Risks

- **The first screen** (trap 11, now with the legend, about 740 of 788 px): if US11's probe
  finds the legend under the page bar at 390 by 844, the seat takes it to the owner before
  the flip; the smallest change is Track's line after the chart (o-on-target draws it above).
- **The server change** (US9, FR-030) is the chain's only one: a field the page reads and a
  clear on a change of target. A client that read a finished GoTo after changing the target
  now reads none; no test or tool does (approval 11). A second sync's progress is never
  cleared, so Start's message stays. One narrow race is left: Track armed for a GoTo polls
  its progress every 50 ms (`crates/finder/src/session.rs:1162-1187`) and waits on while it
  reads none, so a change of target within 50 ms of that GoTo's end would leave Track armed
  until the observer turns it off. The page changes the target only on a press, so the
  window is small; it is recorded here, not designed out.
- **063 is ready, not built** (flipped 2026-12-03, PR #497). Its names (`PageLink`,
  `usePolling`, `useSetup`, `Pages`, the `kind-*` projects, `src/test/frame.ts`'s V, I and N,
  its test files) and its edits of the same files and tests land first; the re-anchor reads
  them (§ Prerequisites 1). 069 now names them as flipped (spec.md § Clarifications, the
  alignment session). A change in 063's build of the scenarios 069 edits (063 US9-S2, 063
  US18-S1 to 063 US18-S3, 063 US7-S2, 063 US11-S1, 063 US11-S5, 063 US13-S2 to 063 US13-S7,
  063 US19-S3) changes approval 4's and 5's wording only; 063 US11-S4's query is read then
  (§ Shapes).
- **Rows in a browser on the simulate console** (US11-S5): the exact ranking moves there from
  session.spec, which needs M42 as the reference (the first object inside the live field) and
  the request at `similar-m42.json`'s time. Track centres M42 ("aimed by Track", as
  tracking.spec does) and the browser's clock is fixed at that time, which is the simulate
  console's start; neither is measured here. US11's probe confirms both; if Track does not
  centre M42 within 120 s, the seat takes it back before the flip.
- **The corrections' log** (US19) is the page's: a reload starts it from the read it meets, and a GoTo
  whose error repeats a value lists it once. The card itself survives a reload (the server
  keeps a finished progress until the next GoTo or a change of target; US9, US18).
- **The re-cut's parts close to the line** (trap 1): US14 at about 75 % (69-79 %) and US18
  at 70-75 % are estimates; both are probed, and a probe that measures a story over 29,127 B
  (1.35 times it over the line) is cut again by the seat before the flip.
- **One more request every 5 s per window** for the activity, on every page.
- **The steady dots' size** (decision 2) is the boards'; the field night judges it.
- **Two `On target` lines once a GoTo is done**: the status (the live separation) and the
  progress line (the GoTo's last error), as the console words them today; 064 rewords.

## Refinement Record

Drafted on 2026-12-02 by the plate-solver operator seat's spec agent against `main` at
92ec58a4; folded on 2026-12-03 against `main` at 4ad34e7c with the owner's answers of
2026-12-02 and 063's trio at 4e964c0e; nothing built or run (§ What was read). Writes come from
the task text. Shared writes name, for the first 069 story in chain order that writes an
existing file, the spec story that last wrote it on `main` (read at 39663cc2, where 062 has
landed in full; page and test files are as at 4ad34e7c, where the line cites are) and, in a
second entry beside it, 063's last writer of that file as 063's flipped chain orders them (a
file 063 writes in several stories names the last; 063 is in `depends_on_landed`, not yet
landed, but its trio is on `main`, so the validator and the dry preflight read each 063 entry
and report nothing, and only `depends_on_landed` holds 069; the re-anchor drops the `main`
entry 063 has replaced, § Prerequisites 1). 063's six test files that 069 edits
(`PagePaths`, `PageFirstRead`, `SettingsPage`, `SiteOnStart`, `FreshTab`, `e2e/frame-pages.spec.ts`)
are not on `main`, so the validator refuses an `existing` test entry for them; they are in
their stories' `writes` and `shared_writes`, and the re-anchor adds their test entries
(approval 4 edits PagePaths 063 US9-S2, PageFirstRead 063 US18-S1 and 063 US18-S2,
SettingsPage 063 US7-S2, FreshTab 063 US13-S2 to 063 US13-S6 and frame-pages 063 US19-S3 in
US3, and SiteOnStart 063 US11-S1 and removes PageFirstRead 063 US18-S3 in US13; approval 5
edits SiteOnStart 063 US11-S5 in US14).
Existing files with no spec story as their last writer on `main` have only 063's entry, where
063 writes them (`crates/finder/web/src/App.test.tsx`, `crates/finder/web/e2e/console.spec.ts`,
`crates/finder/web/src/App.target.test.tsx`, `crates/finder/web/e2e/simulate.spec.ts`,
`crates/finder/web/e2e/mcp.spec.ts`), or none: `crates/finder/web/src/offline.test.ts`,
`crates/finder/web/src/components/Icons.tsx`, `crates/finder/web/src/components/SurveyView.tsx`
and its test and `.impeccable/surfaces/crates-finder-web-src-app-tsx.md` (the console's first
commit, 11989bc6), each a fix. Within the spec, each story's files written by an earlier one
are ordered by `depends_on_merged`; `src/test/observe.ts` and `e2e/observe.ts` are shared
fixture modules (§ Plan traps 3), and 063's `src/test/frame.ts` is imported, never written.
Every choice the record rests on is an owner decision or approval in spec.md: D1 (decision 1)
for US3, US13, US4, US14 and US5 to US8 with their parts US15 to US17; decision 10 (a) for
US1, US3, US13, US4 and US14; D2 and D3 for US2; 4 (a) for US16; 5 (a) for US19; D7 for US10; 6 (a), 8 and 9 for what is left out; approvals 1
to 11, given by the flip, for the edits each names. Cynical review r1 was folded on
2026-12-03 at the seat's direction (spec.md Clarifications): US9 now writes the console's
`goto.rs`, `api.rs` and `README.md` and two Rust tests, and US1 writes `App.tsx` first (the
`ErrorNote` move), so `App.tsx`'s shared write is US1's. Review r2 was folded the same day
against 063 at 6465a5fc (spec.md Clarifications): the rig answers 063's checklist, US3 writes
063's `FreshTab.test.tsx`, and a change of target keeps a second sync's progress. The trio
was aligned the same day with 063 as flipped (PR #497, `main` ef054e68; spec.md
Clarifications): 063's names and last writers, and US3 cut in two by 063's measured ratios,
US13 taking the frame chip after US3 and before US4. Review r3 was folded on 2026-12-04 at
the seat's direction (spec.md Clarifications): US3 edits 063 US19-S3's wait, and the stories
over 75 % of the line are cut by 063's measured rates (plan trap 1): US4 into US4 and US14,
US6 into US6 and US15, US7 into US7 and US16, US8 into US8 and US17, US9 into US9, US18 and
US19, each new part right after its first in the one-line chain; each part's `writes` and
`shared_writes` follow its own diff, a file's shared write going to its first 069 writer.

```yaml
version: 1
reviewed_revision: 4ad34e7c66702d41a7a2877aded87459fb1f7aa2
stories:
  US1:
    tests:
      - path: crates/finder/web/src/components/TestingSection.test.tsx
        status: new
        disposition: add
        assertion: "at /tools with K and SAMPLES: heading Tools; region Testing after Focus a camera holding heading 2 Testing, its line, Chart the Orion sample, Open your own frame, heading 3 Sample frames with Orion2, and the health line last; no Chart of image"
        decision: "spec.md:US1-S1"
      - path: crates/finder/web/src/components/TestingSection.test.tsx
        status: new
        disposition: add
        assertion: "Chart the Orion sample sends POST /api/solve; region Testing holds heading 3 Orion, image Chart of orion2.jpg with the solution drawn on it, group Show on the chart, heading In the field, Choose another frame; the heading before the image, the image before In the field, In the field before heading Sample frames; path /tools; no heading Orion outside it"
        decision: "spec.md:US1-S2"
      - path: crates/finder/web/src/components/TestingSection.test.tsx
        status: new
        disposition: add
        assertion: "with URL.createObjectURL and revokeObjectURL stubbed: Open your own frame opens dialog Choose a frame; a file solved as ROOF shows heading 3 No match and Try again at 5 sigma; its press sends a solve whose form holds sigma 5, and ORION2 then shows heading 3 Orion"
        decision: "spec.md:US1-S3"
      - path: crates/finder/web/src/components/TestingSection.test.tsx
        status: new
        disposition: add
        assertion: "a 500 solve shows within Testing an alert with That frame did not go through. and no stars, and Try again"
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/src/components/ChartHeader.test.tsx
        status: existing
        disposition: preserve
        assertion: "ChartHeader with no level: its h1 title, coordinates, clauses and Try again (unchanged)"
        decision: "spec.md:FR-003"
    preserved_behavior:
      - "Tools' header, Align the finder camera and Focus a camera are as they were, in that order"
      - "the top bar's frame chip and App's picker still work at / until US13"
      - "App's error note is the moved ErrorNote, the same words (App imports it until US14)"
    checks:
      development:
        - "npm test -- TestingSection ToolsPage FocusToolPage ChartHeader FramePicker App"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/TestingSection.tsx
      - crates/finder/web/src/components/ToolsPage.tsx
      - crates/finder/web/src/components/ChartHeader.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/TestingSection.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/App.tsx
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "069 depends_on_landed 055, whose US5 last changed App.tsx (936b140d); 063's last writer is the next entry"
      - path: crates/finder/web/src/App.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US26
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US26 writes App.tsx last of its US1, US9, US18, US2, US19, US13, US5, US6, US12, US11, US7 and US26"
      - path: crates/finder/web/src/components/ToolsPage.tsx
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "069 depends_on_landed 051, whose US4 last changed ToolsPage.tsx (f6d4f5fd); 063's last writer is the next entry"
      - path: crates/finder/web/src/components/ToolsPage.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US24
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US24 writes ToolsPage.tsx, its one writer of it"
      - path: crates/finder/web/src/components/ChartHeader.tsx
        other_spec: 013-live-finder
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 013, whose US8 last changed ChartHeader.tsx (da787908)"
      - path: crates/finder/web/dist
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US10
        disposition: merge_order
        reason: "069 depends_on_landed 066, whose US10 last rebuilt dist (fa3de532); 063's last writer is the next entry"
      - path: crates/finder/web/dist
        other_spec: 063-console-pages-share-a-frame
        other_story: US24
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US24 rebuilds dist last (its US8, US25 and US15 change no source)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/web/src/components/SteadyChart.test.tsx
        status: new
        disposition: add
        assertion: "Chart live with ORION2, then every star unmatched: 55 circle.dot by data-dot in the figure each time; HIP 26727's radius over HIP 28413's equals (3 - 0.3 x 1.74) / (3 - 0.3 x 4.53) within 1 percent; each dot the same element and radius in both; 30 matched and 25 expected rings, then 0 and 55"
        decision: "spec.md:US2-S1"
      - path: crates/finder/web/src/components/SteadyChart.test.tsx
        status: new
        disposition: add
        assertion: "Matched and Unseen chips pressed off: no [data-star] and 55 circle.dot in the figure"
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/src/components/SteadyChart.test.tsx
        status: new
        disposition: add
        assertion: "K with live(K) at /: image Chart of Live frame 42 with the solution drawn on it, no button Show the survey image, no heading The same field in a sky survey"
        decision: "spec.md:US2-S3"
      - path: crates/finder/web/src/offline.test.ts
        status: existing
        disposition: replace
        assertion: "the page's source names no URL of another host (was: exactly the survey's script)"
        decision: "spec.md:US2-S4"
      - path: crates/finder/web/e2e/console.spec.ts
        status: existing
        disposition: replace
        assertion: "the offline test keeps every request on the console's host; its survey half is removed (D3)"
        decision: "spec.md:US2-S4"
      - path: crates/finder/web/src/components/SurveyView.test.tsx
        status: existing
        disposition: replace
        assertion: "removed with SurveyView.tsx (3 cases): the survey leaves the console's pages, D3"
        decision: "spec.md:FR-005"
      - path: crates/finder/web/src/components/ChartSeen.test.tsx
        status: existing
        disposition: preserve
        assertion: "rings, the calm hold, captions and chip filtering of [data-star] as 020 words them (unchanged; the dots are a group of their own)"
        decision: "spec.md:FR-004"
      - path: crates/finder/web/src/theme.test.ts
        status: existing
        disposition: preserve
        assertion: "every colour the page uses has a night value: the dot adds no colour (unchanged)"
        decision: "spec.md:FR-004"
    preserved_behavior:
      - "every ring, label, mark, chip and count of the chart is as before"
      - "the server is unchanged: no console route served the survey"
    checks:
      development:
        - "npm test -- SteadyChart Chart ChartSeen ChartLive ChartRotation ChartAim ChartUp TargetMark PlanetTarget ImagingField theme offline labels"
        - "npx playwright test --project=default e2e/console.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/Chart.tsx
      - crates/finder/web/src/index.css
      - crates/finder/web/src/components/SurveyView.tsx
      - crates/finder/web/src/components/SurveyView.test.tsx
      - crates/finder/web/src/components/Icons.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/offline.test.ts
      - crates/finder/web/e2e/console.spec.ts
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/SteadyChart.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/Chart.tsx
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US6
        disposition: merge_order
        reason: "069 depends_on_landed 032, whose US6 last changed Chart.tsx (b507edc8); 063's last writer is the next entry"
      - path: crates/finder/web/src/components/Chart.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US19
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US19 writes Chart.tsx, its one writer of it"
      - path: crates/finder/web/src/index.css
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "069 depends_on_landed 060, whose US4 last changed index.css (c46e735d); 063's last writer is the next entry"
      - path: crates/finder/web/src/index.css
        other_spec: 063-console-pages-share-a-frame
        other_story: US6
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US6 writes index.css last of its US2, US19 and US6"
      - path: crates/finder/web/e2e/console.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US13
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US13 edits console.spec.ts's open (approval 6), its one writer of it; on main its last writer is no spec story"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/web/src/components/ObserveWaiting.test.tsx
        status: new
        disposition: add
        assertion: "K at /: main holds heading 1 Observe, Waiting for the finder camera's first live solve. and link Open Start /start; no footer in main; no heading Chart a frame, no button Chart the Orion sample or Open your own frame; K plus target M42: that text and link after the region beginning Target, no heading Observe"
        decision: "spec.md:US3-S1"
      - path: crates/finder/web/src/components/ObserveWaiting.test.tsx
        status: new
        disposition: add
        assertion: "Open Start pushes /start and shows heading 1 Start"
        decision: "spec.md:US3-S2"
      - path: crates/finder/web/src/App.test.tsx
        status: existing
        disposition: replace
        assertion: "with serve as 063's US9 leaves it (visual kind, /api/setup V), the first-run test opens /tools and finds Chart the Orion sample and Open your own frame in region Testing after the reads"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/e2e/console.spec.ts
        status: existing
        disposition: replace
        assertion: "the device-frame test loads /tools itself (no press of the bar's Observe), uploads in Testing through the open dialog Choose a frame's file input and finds Taurus and M45 there"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/e2e/live-off.spec.ts
        status: existing
        disposition: replace
        assertion: "as 063 US13-S7 leaves it (goto /, path /start and heading Start, then Pages' Observe and path /): after that press main holds Waiting for the finder camera's first live solve. (exact) where it read heading Chart a frame; no /api/live request as before"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/McpNote.test.tsx
        status: existing
        disposition: preserve
        assertion: "its / case, as 063's US9 leaves it, reads the MCP note in the target block and one Stop (unchanged)"
        decision: "spec.md:FR-007"
    preserved_behavior:
      - "063's other tests at / with a kind (frame-pages.spec 063 US19-S1 and 063 US19-S2, the frame-status, frame-panel and frame-fresh specs, PageBar 063 US2-S3, StatusBar 063 US6-S1 and 063 US6-S2) pass unchanged; its FreshTab, PagePaths, PageFirstRead and SettingsPage cases and frame-pages.spec 063 US19-S3 (its wait: Pages' link Observe with aria-current page, not the heading Chart a frame) are edited as approval 4 gives them (no existing entry until 063 lands)"
      - "until US13 the top bar's frame chip and App's picker still pick a frame at /"
      - "until US14 the last sample is still restored at /"
    checks:
      development:
        - "npm test -- ObserveWaiting App PagePaths PageFirstRead SettingsPage FreshTab McpNote MountSkyBanner"
        - "npx playwright test --project=default e2e/console.spec.ts e2e/live-off.spec.ts"
        - "npx playwright test --project=setup e2e/frame-pages.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/ObserveWaiting.test.tsx
      - crates/finder/web/src/App.test.tsx
      - crates/finder/web/src/components/PagePaths.test.tsx
      - crates/finder/web/src/components/PageFirstRead.test.tsx
      - crates/finder/web/src/components/SettingsPage.test.tsx
      - crates/finder/web/src/components/FreshTab.test.tsx
      - crates/finder/web/e2e/console.spec.ts
      - crates/finder/web/e2e/live-off.spec.ts
      - crates/finder/web/e2e/frame-pages.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/App.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US9 last writes App.test.tsx (its serve and first test); on main its last writer is no spec story"
      - path: crates/finder/web/src/components/PagePaths.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US9 writes PagePaths.test.tsx"
      - path: crates/finder/web/src/components/PageFirstRead.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US18 writes PageFirstRead.test.tsx"
      - path: crates/finder/web/src/components/SettingsPage.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 writes SettingsPage.test.tsx"
      - path: crates/finder/web/src/components/FreshTab.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US13
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US13 writes FreshTab.test.tsx"
      - path: crates/finder/web/e2e/live-off.spec.ts
        other_spec: 013-live-finder
        other_story: US10
        disposition: merge_order
        reason: "069 depends_on_landed 013, whose US10 last changed live-off.spec.ts (0675455c) on main; 063's last writer is the next entry"
      - path: crates/finder/web/e2e/live-off.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US13
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US13 rewrites live-off.spec.ts (approval 6), its one writer of it"
      - path: crates/finder/web/e2e/frame-pages.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US19
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US19 creates frame-pages.spec.ts, its one writer of it; US3 edits 063 US19-S3's wait (approval 4)"
    open_questions: []
  US13:
    tests:
      - path: crates/finder/web/src/components/NoFrameChip.test.tsx
        status: new
        disposition: add
        assertion: "K at /, /start, /settings, /tools and /imaging: the banner holds Choose target and no button Frames or beginning Live frame"
        decision: "spec.md:US13-S1"
      - path: crates/finder/web/src/App.calm.test.tsx
        status: existing
        disposition: replace
        assertion: "with serve as 063's US18 leaves it (/api/setup V), the two upload rows pick the frame in region Testing at /tools after three live sightings at /, mark and named-stars checks read there; the next live report, emitted at /tools, leaves Testing's chart of frame.jpg or orion2.jpg with the star unseen, and / then shows Chart of Live frame 142"
        decision: "spec.md:US13-S2"
      - path: crates/finder/web/src/App.live.test.tsx
        status: existing
        disposition: replace
        assertion: "with serve as 063's US18 leaves it, the preference case picks Virgo in region Testing at /tools; heading 3 Virgo stays there after the older and the newer live report; / then shows Chart of Live frame 43; renamed: a live solve never replaces Testing's chart, and / keeps the live chart"
        decision: "spec.md:US13-S2"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        status: existing
        disposition: replace
        assertion: "with serve as 063's US9 leaves it, the frame sheet opens from Testing's Open your own frame at /tools; the dialog and Stop's checks as they were"
        decision: "spec.md:US13-S2"
      - path: crates/finder/web/src/components/ToolsPage.test.tsx
        status: existing
        disposition: replace
        assertion: "a frame picked on Tools in region Testing charts there: path /tools, heading 3 Orion in the region (063's FR-038 push withdrawn)"
        decision: "spec.md:US13-S2"
      - path: crates/finder/web/e2e/console.spec.ts
        status: existing
        disposition: replace
        assertion: "the night test opens the picker from Testing after page.goto(/tools); its night checks as they were"
        decision: "spec.md:US13-S2"
      - path: crates/finder/web/src/components/McpNote.test.tsx
        status: existing
        disposition: preserve
        assertion: "the MCP note in the top bar and the target block, one Stop, at / and /settings (unchanged)"
        decision: "spec.md:FR-006"
    preserved_behavior:
      - "063's SiteOnStart 063 US11-S2 to 063 US11-S6 pass unchanged by US13; its 063 US11-S1 and PageFirstRead 063 US18-S3 are edited and removed as approval 4 gives them (no existing entry until 063 lands)"
      - "the top bar keeps Finder home, Choose target, Settings, the page bar, Stop and Night"
      - "until US14 the last sample is still restored at /, with no picker there"
    checks:
      development:
        - "npm test -- NoFrameChip App StopButton ToolsPage SiteOnStart PageFirstRead McpNote MountSkyBanner"
        - "npx playwright test --project=default e2e/console.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/TopBar.tsx
      - crates/finder/web/src/components/NoFrameChip.test.tsx
      - crates/finder/web/src/App.calm.test.tsx
      - crates/finder/web/src/App.live.test.tsx
      - crates/finder/web/src/components/StopButton.test.tsx
      - crates/finder/web/src/components/ToolsPage.test.tsx
      - crates/finder/web/src/components/SiteOnStart.test.tsx
      - crates/finder/web/src/components/PageFirstRead.test.tsx
      - crates/finder/web/e2e/console.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/TopBar.tsx
        other_spec: 031-imaging-frames-on-console
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 031, whose US7 last changed TopBar.tsx (11e9f60f) on main; 063's last writer is the next entry"
      - path: crates/finder/web/src/components/TopBar.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 writes TopBar.tsx last of its US2, US19, US6, US12, US11 and US7"
      - path: crates/finder/web/src/App.calm.test.tsx
        other_spec: 020-live-chart-calm
        other_story: US2
        disposition: merge_order
        reason: "069 depends_on_landed 020, whose US2 last changed App.calm.test.tsx (f8dab49c) on main; 063's last writer is the next entry"
      - path: crates/finder/web/src/App.calm.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US18 edits App.calm.test.tsx's serve, its one writer of it"
      - path: crates/finder/web/src/App.live.test.tsx
        other_spec: 013-live-finder
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 013, whose US8 last changed App.live.test.tsx (da787908) on main; 063's last writer is the next entry"
      - path: crates/finder/web/src/App.live.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US18 edits App.live.test.tsx's serve, its one writer of it"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        other_spec: 014-goto
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 014, whose US8 last changed StopButton.test.tsx (1c928e3e) on main; 063's last writer is the next entry"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US26
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US26 edits StopButton.test.tsx last of its US9, US7 and US26"
      - path: crates/finder/web/src/components/ToolsPage.test.tsx
        other_spec: 050-tools-page-aligns-finder-camera
        other_story: US5
        disposition: merge_order
        reason: "069 depends_on_landed 050, whose US5 last changed ToolsPage.test.tsx (c75a6e76) on main; 063's last writer is the next entry"
      - path: crates/finder/web/src/components/ToolsPage.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 edits ToolsPage.test.tsx last of its US9, US10 and US7"
      - path: crates/finder/web/src/components/SiteOnStart.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US11
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US11 writes SiteOnStart.test.tsx"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/web/src/components/TestingRestore.test.tsx
        status: new
        disposition: add
        assertion: "K at /tools with finder.frame orion2.jpg: POST /api/solve sent and heading 3 Orion in region Testing"
        decision: "spec.md:US4-S1"
      - path: crates/finder/web/e2e/console.spec.ts
        status: existing
        disposition: replace
        assertion: "open loads /tools, dropping 063's press of the bar's Observe, so the phone (retitled: Testing, scrolled to, shows what is in the sample and the whole chart with its legend), night, offline and no-match tests chart the frame in region Testing (the phone test scrolls region Orion to the top first; the offline test first loads /, presses Pages' Observe and waits for / and its waiting line); the wide-margins test is removed (its checks are US11-S3's); each passes at US4's tip and at US14's"
        decision: "spec.md:US4-S2"
      - path: crates/finder/web/e2e/night-legibility.spec.ts
        status: existing
        disposition: replace
        assertion: "its helper loads /tools, dropping 063's press of the bar's Observe, and charts orion2.jpg in region Testing; the four tests' checks as they were"
        decision: "spec.md:US4-S2"
    preserved_behavior:
      - "Testing charts a sample or upload as US1 does"
      - "App does not change: until US14 it still restores the last sample at load on every path, at /tools drawing nothing of it"
    checks:
      development:
        - "npm test -- TestingRestore TestingSection ToolsPage FocusToolPage"
        - "npx playwright test --project=default e2e/console.spec.ts e2e/night-legibility.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/TestingSection.tsx
      - crates/finder/web/src/components/TestingRestore.test.tsx
      - crates/finder/web/e2e/console.spec.ts
      - crates/finder/web/e2e/night-legibility.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/e2e/night-legibility.spec.ts
        other_spec: 019-night-legibility
        other_story: US1
        disposition: merge_order
        reason: "069 depends_on_landed 019, whose US1 last changed night-legibility.spec.ts (ce80f671); 063's last writer is the next entry"
      - path: crates/finder/web/e2e/night-legibility.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US13
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US13 edits night-legibility.spec.ts's open (approval 6), its one writer of it"
    open_questions: []
  US14:
    tests:
      - path: crates/finder/web/src/components/ObserveLive.test.tsx
        status: new
        disposition: add
        assertion: "K at / with finder.frame orion2.jpg: no POST /api/solve after 1 s; heading 1 Observe and the waiting line; no image beginning Chart of"
        decision: "spec.md:US14-S1"
      - path: crates/finder/web/src/components/ObserveLive.test.tsx
        status: new
        disposition: add
        assertion: "live(K) then unsolved: image Chart of Live frame 42 after the first; after the second image Chart of Live frame 43 with the solution drawn on it and no image Frame Live frame 43 (the solve held, named by the newest frame); no button beginning Try again, no That frame did not go through."
        decision: "spec.md:US14-S2"
      - path: crates/finder/web/src/App.test.tsx
        status: existing
        disposition: replace
        assertion: "the restore test opens /tools: heading Orion, roster, chart, In the field and the named stars in order inside region Testing; its What to look at next check leaves it (the rows' place is App.target's order, approval 7)"
        decision: "spec.md:US14-S3"
      - path: crates/finder/web/src/components/SetupPage.test.tsx
        status: existing
        disposition: replace
        assertion: "the shared 30 degree minimum test emits ORION2 live with a connected scope node where it restored a sample; its checks as they were"
        decision: "spec.md:US14-S3"
      - path: crates/finder/web/src/App.target.test.tsx
        status: existing
        disposition: replace
        assertion: "both cases emit ORION2 live with a connected scope node where they restored a sample; their checks as they were"
        decision: "spec.md:US14-S3"
      - path: crates/finder/web/e2e/session.spec.ts
        status: existing
        disposition: replace
        assertion: "the first-screen and night tests are removed (US11-S1, US11-S2); the site test's laptop loads /, presses Pages' Observe, waits for / and the waiting line, keeps finder.site and 063's Start readback; its ranking checks move to US11-S5; unused helpers and imports go"
        decision: "spec.md:US14-S3"
    preserved_behavior:
      - "the live chart's calm hold and its hold through two unsolved frames are as before"
      - "Testing restores and charts the last sample at /tools as US4 does, now its one solve there"
      - "console.spec's and night-legibility's tests, edited in US4, pass unchanged"
    checks:
      development:
        - "npm test -- ObserveLive TestingRestore TestingSection App SetupPage App.target SiteOnStart App.live App.calm"
        - "npx playwright test --project=default"
        - "npx playwright test --project=session"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/ObserveLive.test.tsx
      - crates/finder/web/src/App.test.tsx
      - crates/finder/web/src/components/SetupPage.test.tsx
      - crates/finder/web/src/App.target.test.tsx
      - crates/finder/web/src/components/SiteOnStart.test.tsx
      - crates/finder/web/e2e/session.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/SetupPage.test.tsx
        other_spec: 012-targets-and-push-to
        other_story: US6
        disposition: merge_order
        reason: "069 depends_on_landed 012, whose US6 last changed SetupPage.test.tsx (5f61b89e); 063's last writer is the next entry"
      - path: crates/finder/web/src/components/SetupPage.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 edits SetupPage.test.tsx last of its US9, US10 and US7"
      - path: crates/finder/web/e2e/session.spec.ts
        other_spec: 012-targets-and-push-to
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 012, whose US8 last changed session.spec.ts (108a5a8d); 063's last writer is the next entry"
      - path: crates/finder/web/e2e/session.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 edits session.spec.ts last of its US13, US10, US11 and US7"
      - path: crates/finder/web/src/App.target.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US18 edits App.target.test.tsx's serve, its one writer of it; on main its last writer is no spec story"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/web/src/components/ObservePointing.test.tsx
        status: new
        disposition: add
        assertion: "K with live(K): region Pointing holds Pointing at, heading 1 Orion, 05h 40m 46s, -04 14 46, solved 0 s ago; image Chart of Live frame 42 with the solution drawn on it; In the field: M42, M78, M43, 67 stars; region before image before line; one heading Orion; no waiting line"
        decision: "spec.md:US5-S1"
      - path: crates/finder/web/src/components/ObservePointing.test.tsx
        status: new
        disposition: add
        assertion: "unsolved: region Pointing holds heading 1 No match and 12 stars in the last frame; image Frame Live frame 43; no text beginning In the field:"
        decision: "spec.md:US5-S2"
      - path: crates/finder/web/src/components/ObservePointing.test.tsx
        status: new
        disposition: add
        assertion: "K with no live report: region Pointing holds heading 1 Observe and the waiting line; aimed(PUSH) with no live report: no region Pointing, no heading Observe, the waiting line after the region beginning Target"
        decision: "spec.md:US5-S3"
      - path: crates/finder/web/src/components/ObservePointing.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) with live: no region Pointing; In the field: M42, M78, M43, 67 stars after the chart's image"
        decision: "spec.md:US5-S4"
      - path: crates/finder/web/src/App.target.test.tsx
        status: existing
        disposition: replace
        assertion: "the roster's place becomes the In the field: line after the chart; the no-target layout reads region Pointing before the chart"
        decision: "spec.md:FR-010"
      - path: crates/finder/web/src/components/FieldList.test.tsx
        status: existing
        disposition: preserve
        assertion: "FieldRoster and FieldList as 020 words them (unchanged; the roster stays Testing's)"
        decision: "spec.md:FR-010"
    preserved_behavior:
      - "with a target the chart header still follows the target block until US6"
    checks:
      development:
        - "npm test -- ObservePointing ObserveWaiting ObserveLive App.target SetupPage FieldList"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/Pointing.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/ObservePointing.test.tsx
      - crates/finder/web/src/App.target.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US6:
    tests:
      - path: crates/finder/web/src/components/ObserveMore.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) with live: More aria-expanded false and no region More; after the press aria-expanded true and region More holds the region labelled by heading 2 Orion with 30 of 67 stars matched, the heading In the field and the image Live preview, frame 42; one heading Orion in the document"
        decision: "spec.md:US6-S1"
      - path: crates/finder/web/src/components/ObserveMore.test.tsx
        status: new
        disposition: add
        assertion: "More pressed twice: no region More, aria-expanded false, no Live preview image"
        decision: "spec.md:US6-S2"
      - path: crates/finder/web/src/components/ObserveMore.test.tsx
        status: new
        disposition: add
        assertion: "K: region More holds no level-2 heading and no text beginning turn"
        decision: "spec.md:US6-S3"
      - path: crates/finder/web/src/App.live.test.tsx
        status: existing
        disposition: replace
        assertion: "press More before the regions Orion and No match and the preview; region Orion found inside region More; the turn words and the target block's stale checks as they were"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/src/App.calm.test.tsx
        status: existing
        disposition: replace
        assertion: "press More before the named-stars line in its first two cases"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/src/App.rotation.test.tsx
        status: existing
        disposition: replace
        assertion: "press More before reading the turned preview's aspect"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/src/App.target.test.tsx
        status: existing
        disposition: replace
        assertion: "order: target block, chart, legend, In the field: line, What to look at next, then with More open the title and the field list"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/e2e/simulate.spec.ts
        status: existing
        disposition: replace
        assertion: "press More where closed before the chart header's figures and the preview; in the stale test the chart header reads region More; the turn words as they were"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/e2e/goto.spec.ts
        status: existing
        disposition: replace
        assertion: "063's preview read on / presses More first"
        decision: "spec.md:US6-S4"
    preserved_behavior:
      - "until US15 the turn and tilt words stay in the target block and Track draws its readout there"
    checks:
      development:
        - "npm test -- ObserveMore App.live App.calm App.rotation App.target ChartHeader"
        - "npx playwright test --project=simulate e2e/simulate.spec.ts e2e/goto.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ObserveMore.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/ObserveMore.test.tsx
      - crates/finder/web/src/App.live.test.tsx
      - crates/finder/web/src/App.calm.test.tsx
      - crates/finder/web/src/App.rotation.test.tsx
      - crates/finder/web/src/App.target.test.tsx
      - crates/finder/web/e2e/simulate.spec.ts
      - crates/finder/web/e2e/goto.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/App.rotation.test.tsx
        other_spec: 021-chart-orientation
        other_story: US2
        disposition: merge_order
        reason: "069 depends_on_landed 021, whose US2 last changed App.rotation.test.tsx (2f6a7775); 063's last writer is the next entry"
      - path: crates/finder/web/src/App.rotation.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US18 edits App.rotation.test.tsx's serve, its one writer of it"
      - path: crates/finder/web/e2e/goto.spec.ts
        other_spec: 014-goto
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 014, whose US9 last changed goto.spec.ts (a43747f7); 063's last writer is the next entry"
      - path: crates/finder/web/e2e/goto.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 edits goto.spec.ts last of its US23 and US7"
      - path: crates/finder/web/e2e/simulate.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US26
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US26 edits simulate.spec.ts last of its US23 and US26; on main its last writer is no spec story"
    open_questions: []
  US15:
    tests:
      - path: crates/finder/web/src/components/ObserveMoreTrack.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) with TRACKING, an imaging camera and live: after More's press region More holds turn clockwise 3° · tilt down 1° and the terms Tracking error (RMS, last minute), Field rotation and Longest exposure (1 px smear) with 5″, 0.25°/min and 3.7 s; region Track holds no Tracking error term; after 6 s more no text beginning turn in region More"
        decision: "spec.md:US15-S1"
      - path: crates/finder/web/src/App.live.test.tsx
        status: existing
        disposition: replace
        assertion: "every turn read and every no-turn-once-stale check reads region More after its press; the target block's stale checks as they were"
        decision: "spec.md:US15-S2"
      - path: crates/finder/web/src/components/ImagingCameraSection.test.tsx
        status: existing
        disposition: replace
        assertion: "no camera, no Longest exposure in region More after its press; after Back to console, Longest exposure (1 px smear) and 3.7 s read in region More after its press"
        decision: "spec.md:US15-S2"
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "the turn and tilt words read from TurnTilt rendered with the same session; noDirections asserts no [data-push] in the block and nothing drawn by TurnTilt"
        decision: "spec.md:US15-S2"
      - path: crates/finder/web/src/components/GuidancePush.test.tsx
        status: existing
        disposition: replace
        assertion: "the turn line's quiet class read on TurnTilt; its after-the-push order check removed (the line is in More, whose content US15-S1 reads); the order list loses the turn line"
        decision: "spec.md:US15-S2"
      - path: crates/finder/web/src/components/TrackControl.test.tsx
        status: existing
        disposition: replace
        assertion: "the readout cases render TrackControl itself, its readout drawn as before"
        decision: "spec.md:US15-S2"
      - path: crates/finder/web/e2e/simulate.spec.ts
        status: existing
        disposition: replace
        assertion: "in the stale test the turn words, and their absence once stale, read region More; Pointing stale read in the target region"
        decision: "spec.md:US15-S2"
      - path: crates/finder/web/e2e/tracking.spec.ts
        status: existing
        disposition: replace
        assertion: "press More where closed; the readout's three values read in region More"
        decision: "spec.md:US15-S2"
    preserved_behavior:
      - "TrackControl with no readout prop draws its readout as before (063's Start card ⑤, Focus the imaging camera)"
      - "ObserveMore's chart header, field list and live photo as US6 draws them"
    checks:
      development:
        - "npm test -- ObserveMoreTrack ObserveMore App.live ImagingCameraSection GuidanceBlock GuidancePush TrackControl TrackPush"
        - "npx playwright test --project=simulate e2e/simulate.spec.ts e2e/tracking.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ObserveMore.tsx
      - crates/finder/web/src/components/TrackControl.tsx
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/ObserveMoreTrack.test.tsx
      - crates/finder/web/src/App.live.test.tsx
      - crates/finder/web/src/components/ImagingCameraSection.test.tsx
      - crates/finder/web/src/components/GuidanceBlock.test.tsx
      - crates/finder/web/src/components/GuidancePush.test.tsx
      - crates/finder/web/src/components/TrackControl.test.tsx
      - crates/finder/web/e2e/simulate.spec.ts
      - crates/finder/web/e2e/tracking.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/TrackControl.tsx
        other_spec: 038-track-follows-a-push
        other_story: US3
        disposition: merge_order
        reason: "069 depends_on_landed 038, whose US3 last changed TrackControl.tsx (1c2b427b)"
      - path: crates/finder/web/src/components/GuidanceBlock.tsx
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "069 depends_on_landed 055, whose US5 last changed GuidanceBlock.tsx (936b140d); 063's last writer is the next entry"
      - path: crates/finder/web/src/components/GuidanceBlock.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US11
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US11 writes GuidanceBlock.tsx, its one writer of it"
      - path: crates/finder/web/src/components/ImagingCameraSection.test.tsx
        other_spec: 015-tracking
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 015, whose US8 last changed ImagingCameraSection.test.tsx (3c04f8cd); 063's last writer is the next entry"
      - path: crates/finder/web/src/components/ImagingCameraSection.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 edits ImagingCameraSection.test.tsx last of its US9 and US7"
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        other_spec: 012-targets-and-push-to
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 012, whose US7 last changed GuidanceBlock.test.tsx (cf093625); 063's last writer is the next entry"
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US11
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US11 edits GuidanceBlock.test.tsx (approval 8), its one writer of it"
      - path: crates/finder/web/src/components/GuidancePush.test.tsx
        other_spec: 022-altaz-guidance
        other_story: US1
        disposition: merge_order
        reason: "069 depends_on_landed 022, whose US1 last changed GuidancePush.test.tsx (9e23cb1f)"
      - path: crates/finder/web/src/components/TrackControl.test.tsx
        other_spec: 015-tracking
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 015, whose US8 last changed TrackControl.test.tsx (3c04f8cd)"
      - path: crates/finder/web/e2e/tracking.spec.ts
        other_spec: 015-tracking
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 015, whose US9 last changed tracking.spec.ts (a02dc35b)"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/web/src/components/ObserveTarget.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) after 6 s: region Target M42 holds Pointing stale and no solve for 7 s, no [data-push]"
        decision: "spec.md:US7-S1"
      - path: crates/finder/web/src/components/ObserveTarget.test.tsx
        status: new
        disposition: add
        assertion: "BELOW, LOW, NEVER, SUN and NOSITE: class lines, below the horizon, too low, under your 15, never reaches, the three or one time elements by dateTime, the Sun guard words; NOSITE A site is needed. Set your site on Start. and Set your site /start pushing /start"
        decision: "spec.md:US7-S2"
      - path: crates/finder/web/src/components/ObserveTarget.test.tsx
        status: new
        disposition: add
        assertion: "K plus target M42 and no guidance: region Target M42 holds heading 1 M42, Great Orion Nebula, Nebula with cluster, Loading guidance..., no Pointable now"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "M8, too low and under your 15 where below the minimum altitude was"
        decision: "spec.md:US7-S4"
      - path: crates/finder/web/src/components/McpNote.test.tsx
        status: existing
        disposition: preserve
        assertion: "the note inside the region named beginning Target at / (unchanged)"
        decision: "spec.md:FR-013"
      - path: crates/finder/web/src/components/MountSkyBanner.test.tsx
        status: existing
        disposition: preserve
        assertion: "the region named holding Target and one status at / (unchanged)"
        decision: "spec.md:FR-013"
    preserved_behavior:
      - "the push rounding, the age wording and the event times as before"
      - "until US16 a pointable status draws today's words, less the turn and tilt (US15)"
    checks:
      development:
        - "npm test -- ObserveTarget ObserveMoreTrack GuidanceBlock GuidancePush McpNote MountSkyBanner App.live App.target"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/ObserveTarget.test.tsx
      - crates/finder/web/src/components/GuidanceBlock.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US16:
    tests:
      - path: crates/finder/web/src/components/ObservePush.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH): region Target M42 (exact) holds heading 1 M42, Great Orion Nebula; Nebula with cluster, Pointable now; [data-push] right 2.7 degrees, down 1.4 degrees; 5.5 degrees away, pointing 1 s ago; heading before [data-push]; no region Pointing"
        decision: "spec.md:US16-S1"
      - path: crates/finder/web/src/components/ObservePush.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON): On target, 14 arcsec and no [data-push]; ON less separation_deg: On target and no text matching On target followed by a dot"
        decision: "spec.md:US16-S2"
      - path: crates/finder/web/src/components/ObservePush.test.tsx
        status: new
        disposition: add
        assertion: "BARE: Waiting for a live solve. and no [data-push] in region Target M42"
        decision: "spec.md:US16-S3"
      - path: crates/finder/web/src/components/ObservePush.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) and aimed(ON) with an upload pointing, More pressed: in region Target M42 Waiting for a live solve., no [data-push], no text beginning On target; in region More no text beginning turn"
        decision: "spec.md:US16-S4"
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "pointing 2 min ago in lower case; Waiting for a live solve. where Solve a frame was"
        decision: "spec.md:US16-S5"
      - path: crates/finder/web/src/components/GuidancePush.test.tsx
        status: existing
        disposition: replace
        assertion: "both axes rounding to zero read On target, and one axis at zero keeps right 0.0 and up 2.0; [data-away] reads 2.8 degrees away, pointing 2 min ago, and with no separation the line reads pointing 2 min ago with no [data-away]; the order list is push then that line; the last check of the no-directions case reads 2.8 degrees away, pointing 2 min ago (:105)"
        decision: "spec.md:US16-S5"
    preserved_behavior:
      - "the push rounding and the age wording as before"
      - "the statuses that are not pointable as US7 draws them"
    checks:
      development:
        - "npm test -- ObservePush ObserveTarget ObserveMoreTrack GuidanceBlock GuidancePush McpNote MountSkyBanner App.live App.target"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/ObservePush.test.tsx
      - crates/finder/web/src/components/GuidanceBlock.test.tsx
      - crates/finder/web/src/components/GuidancePush.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US8:
    tests:
      - path: crates/finder/web/src/components/ObserveActions.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH): within region Target M42 the enabled GoTo M42, or push the tube there, region Track with the switch Track unchecked before GoTo M42; no GoTo again; the press sends POST /api/goto"
        decision: "spec.md:US8-S1"
      - path: crates/finder/web/src/components/ObserveActions.test.tsx
        status: new
        disposition: add
        assertion: "goto_refusal the night has no sync yet: GoTo M42 disabled and described by it, no or push line; Track SATURN: GoTo M42 enabled and Track is on: GoTo hands Track the new target."
        decision: "spec.md:US8-S2"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        status: existing
        disposition: replace
        assertion: "the accepted-GoTo case presses GoTo M42"
        decision: "spec.md:US8-S3"
      - path: crates/finder/web/src/components/StopTrack.test.tsx
        status: existing
        disposition: replace
        assertion: "its two / rows wait for GoTo M42"
        decision: "spec.md:US8-S3"
      - path: crates/finder/web/src/components/GoToControl.test.tsx
        status: existing
        disposition: replace
        assertion: "the refusal rows find GoTo M8, GoTo M31, GoTo M42 and GoTo M42 (US8 draws GoTo <name> alone whatever goto holds; from US18 their recorded done names no target, so the name stays), the accepted GoTo presses GoTo M42; the no-mount case queries a name matching ^GoTo followed by a space"
        decision: "spec.md:US8-S3"
      - path: crates/finder/web/e2e/mcp.spec.ts
        status: existing
        disposition: replace
        assertion: "GoTo M42 (exact) where GoTo was"
        decision: "spec.md:US8-S3"
      - path: crates/finder/web/e2e/goto.spec.ts
        status: existing
        disposition: replace
        assertion: "GoTo M42 and GoTo M31 (exact) where GoTo was (lines 192 and 260)"
        decision: "spec.md:US8-S3"
    preserved_behavior:
      - "GoToControl's refusal, description and error as before"
      - "until US17 today's Nudge block is drawn as before, with no Nudge button and no Next target"
    checks:
      development:
        - "npm test -- ObserveActions ObserveTarget ObservePush StopButton StopTrack GoToControl TrackPush TrackControl"
        - "npx playwright test --project=simulate e2e/mcp.spec.ts e2e/goto.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/GoToControl.tsx
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/ObserveActions.test.tsx
      - crates/finder/web/src/components/StopButton.test.tsx
      - crates/finder/web/src/components/StopTrack.test.tsx
      - crates/finder/web/src/components/GoToControl.test.tsx
      - crates/finder/web/e2e/mcp.spec.ts
      - crates/finder/web/e2e/goto.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/GoToControl.tsx
        other_spec: 014-goto
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 014, whose US8 last changed GoToControl.tsx (1c928e3e)"
      - path: crates/finder/web/src/components/StopTrack.test.tsx
        other_spec: 015-tracking
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 015, whose US8 last changed StopTrack.test.tsx (3c04f8cd); 063's last writer is the next entry"
      - path: crates/finder/web/src/components/StopTrack.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US26
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US26 edits StopTrack.test.tsx last of its US9, US23, US7 and US26"
      - path: crates/finder/web/src/components/GoToControl.test.tsx
        other_spec: 014-goto
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 014, whose US8 last changed GoToControl.test.tsx (1c928e3e)"
      - path: crates/finder/web/e2e/mcp.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 edits mcp.spec.ts (approval 2), its one writer of it; on main its last writer is no spec story"
    open_questions: []
  US17:
    tests:
      - path: crates/finder/web/src/components/ObserveNext.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH): within region Target M42 the button Nudge with aria-expanded false and no button Next target"
        decision: "spec.md:US17-S1"
      - path: crates/finder/web/src/components/ObserveNext.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON) with TRACKING: Nudge, Next target and GoTo M42, no GoTo again, no or push the tube there, status Tracking M42 in region Track before Nudge; Nudge opens region Nudge with its four arrows after region Track, and closes it; GoTo M42 sends POST /api/goto; Next target opens the dialog Choose a target"
        decision: "spec.md:US17-S2"
      - path: crates/finder/web/src/components/ObserveNext.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON) with PUSHED: Recenter M42 in region Track and no button Nudge in the target region"
        decision: "spec.md:US17-S3"
      - path: crates/finder/web/src/components/ObserveNext.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON) with live: rows GoTo M78, Choose M8, Choose M20, Choose M17, GoTo M79, GoTo M50 in their list items; GoTo M78 sends PUT /api/session target M78 then POST /api/goto; with no mount Choose M78 and Choose M79, no button beginning GoTo, the PUT and no POST /api/goto"
        decision: "spec.md:US17-S4"
      - path: crates/finder/web/src/components/ObserveNext.test.tsx
        status: new
        disposition: add
        assertion: "K with live: Search every target in main after What to look at next; its press opens the dialog Choose a target"
        decision: "spec.md:US17-S5"
      - path: crates/finder/web/src/components/NudgeBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "press Nudge (aria-expanded false to true) before the region Nudge in its three target-block cases; the region Nudge after the region Track as before"
        decision: "spec.md:US17-S6"
      - path: crates/finder/web/e2e/nudge.spec.ts
        status: existing
        disposition: replace
        assertion: "the beforeEach presses Nudge in the target region before waiting for the region Nudge"
        decision: "spec.md:US17-S6"
      - path: crates/finder/web/src/components/NextTargets.test.tsx
        status: existing
        disposition: preserve
        assertion: "NextTargets with no rowAction draws no button in a row (unchanged)"
        decision: "spec.md:FR-018"
      - path: crates/finder/web/src/components/TrackPush.test.tsx
        status: existing
        disposition: preserve
        assertion: "TrackControl's switch, Recenter after a push, status and readout (unchanged)"
        decision: "spec.md:FR-017"
    preserved_behavior:
      - "GoTo <name>, its refusal and Track's place as US8 draws them"
      - "SetupPage's below 30 count holds; session.spec's exact ranking is US11-S5's"
    checks:
      development:
        - "npm test -- ObserveNext ObserveActions ObserveTarget NudgeBlock NextTargets TrackPush TrackControl SetupPage"
        - "npx playwright test --project=simulate e2e/nudge.spec.ts e2e/mcp.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/TrackControl.tsx
      - crates/finder/web/src/components/NextTargets.tsx
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/ObserveNext.test.tsx
      - crates/finder/web/src/components/NudgeBlock.test.tsx
      - crates/finder/web/e2e/nudge.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/NextTargets.tsx
        other_spec: 021-chart-orientation
        other_story: US2
        disposition: merge_order
        reason: "069 depends_on_landed 021, whose US2 last changed NextTargets.tsx (2f6a7775); 063 does not write it"
      - path: crates/finder/web/src/components/NudgeBlock.test.tsx
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "069 depends_on_landed 055, whose US5 last changed NudgeBlock.test.tsx (936b140d)"
      - path: crates/finder/web/e2e/nudge.spec.ts
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "069 depends_on_landed 055, whose US5 last changed nudge.spec.ts (936b140d)"
    open_questions: []
  US9:
    tests:
      - path: crates/finder/tests/motion/goto/target.rs
        status: new
        disposition: add
        assertion: "a second sync's progress reads hold no target_id, and its finished progress is still read after PUT target M45 and then M42; the GoTo's hold target_id NGC 1976; its done progress is still read after PUT target M42; after PUT target M45 the session holds no goto"
        decision: "spec.md:US9-S1"
      - path: crates/finder/tests/console/model_docs.rs
        status: existing
        disposition: replace
        assertion: "the README sentence pinned reads retaining its result until the next GoTo or a change of target (was: until the next GoTo); its field list as before"
        decision: "spec.md:US9-S2"
      - path: crates/finder/tests/motion/goto/second_sync.rs
        status: existing
        disposition: preserve
        assertion: "the second sync's moves, answers and end as 053 and 067 wrote them (unchanged; target_id is one more field)"
        decision: "spec.md:FR-030"
    preserved_behavior:
      - "every GoTo and second sync moves, refuses and ends as before; only a change of target through a session edit forgets a finished progress, and only one that names a target (a second sync's stays, so Start's second sync message is kept)"
      - "the page draws nothing new: api.ts gains types only, so dist is not rebuilt"
    checks:
      development:
        - "cargo nextest run -p finder --test motion --test console"
        - "npm run typecheck"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/goto.rs
      - crates/finder/src/api.rs
      - crates/finder/README.md
      - crates/finder/tests/console/model_docs.rs
      - crates/finder/tests/motion/goto/mod.rs
      - crates/finder/tests/motion/goto/target.rs
      - crates/finder/web/src/api.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/goto.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "069 depends_on_landed 067, whose US4 last changed goto.rs (42e241af)"
      - path: crates/finder/src/api.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US16
        disposition: merge_order
        reason: "069 depends_on_landed 062, whose US16 last changed api.rs (39663cc2, 062 landed in full)"
      - path: crates/finder/README.md
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US16
        disposition: merge_order
        reason: "069 depends_on_landed 062, whose US16 last changed README.md (39663cc2, 062 landed in full); 063's last writer is the next entry"
      - path: crates/finder/README.md
        other_spec: 063-console-pages-share-a-frame
        other_story: US14
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US14 writes the README's setup checklist sentence, its one writer of it"
      - path: crates/finder/tests/console/model_docs.rs
        other_spec: 053-second-sync-fits-base-tilt
        other_story: US3
        disposition: merge_order
        reason: "069 depends_on_landed 053, whose US3 last changed model_docs.rs (ff5aa07f)"
      - path: crates/finder/tests/motion/goto/mod.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "069 depends_on_landed 067, whose US4 last changed the goto tests' mod.rs (42e241af)"
      - path: crates/finder/web/src/api.ts
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 066, whose US8 last changed api.ts (afc2fc1f); 063's last writer is the next entry"
      - path: crates/finder/web/src/api.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US22
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US22 writes api.ts last of its US17, US1, US9, US3, US20, US21 and US22"
    open_questions: []
  US18:
    tests:
      - path: crates/finder/web/src/components/GoToCard.test.tsx
        status: new
        disposition: add
        assertion: "SLEW with live: region GoTo in region Target M42 holds the status Slewing..., 11.7 degrees to go, GoTo steps Slew, Solve, Correct, On target with Slew alone current, Counted pointing: alt 41.2, az 121.5 and Going to alt 29.6, az 119.8; no [data-push], GoTo M42 or GoTo again in the target region"
        decision: "spec.md:US18-S1"
      - path: crates/finder/web/src/components/GoToCard.test.tsx
        status: new
        disposition: add
        assertion: "SLEW then CORRECT: status Correction 1, Planning correction..., 250.4 arcsec, Correct alone current, no text ending to go; then DONE with live(DONE): no region GoTo, the status Correction 1, On target, 21.3 arcsec and On target, 14 arcsec in the target region, GoTo again and no GoTo M42"
        decision: "spec.md:US18-S2"
      - path: crates/finder/web/src/components/GoToCard.test.tsx
        status: new
        disposition: add
        assertion: "STOPPED: region GoTo holds the status GoTo failed with 067's reason and GoTo again; the target region shows [data-push] and no GoTo M42; GoTo again sends POST /api/goto; HALTED: status Halted, the observer stopped it, and GoTo again"
        decision: "spec.md:US18-S3"
      - path: crates/finder/web/src/components/GoToCard.test.tsx
        status: new
        disposition: add
        assertion: "STOPPED with target Saturn: region Target Saturn, no region GoTo, no text beginning GoTo failed, GoTo Saturn enabled; a second sync: no region GoTo and GoTo M42 disabled"
        decision: "spec.md:US18-S4"
      - path: crates/finder/web/src/components/GoToControl.test.tsx
        status: existing
        disposition: replace
        assertion: "the running and the halted or failed rows read the status in GoToCard rendered with the same session; the recorded M42 slew's sessions gain target_id NGC 1976 in the test, its running reads find the status in the card and its done read the progress line after the status"
        decision: "spec.md:US18-S5"
      - path: crates/finder/web/e2e/goto.spec.ts
        status: existing
        disposition: replace
        assertion: "the Stop test's second pass starts the GoTo with GoTo again in region GoTo, where it pressed GoTo M31; its status reads as they were"
        decision: "spec.md:US18-S5"
    preserved_behavior:
      - "the progress words as 014 and 067 wrote them"
      - "until US19 the card has no Cancel GoTo and no corrections list, and the chart stays while the mount slews"
    checks:
      development:
        - "npm test -- GoToCard GoToControl ObserveActions ObserveNext ObserveTarget ObservePush StopButton"
        - "npx playwright test --project=simulate e2e/goto.spec.ts e2e/mcp.spec.ts e2e/nudge.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/GoToCard.tsx
      - crates/finder/web/src/components/GoToControl.tsx
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/GoToCard.test.tsx
      - crates/finder/web/src/components/GoToControl.test.tsx
      - crates/finder/web/e2e/goto.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US19:
    tests:
      - path: crates/finder/web/src/components/GoToRunning.test.tsx
        status: new
        disposition: add
        assertion: "SLEW: Cancel GoTo in region GoTo sends POST /api/stop with no body, then GET /api/session"
        decision: "spec.md:US19-S1"
      - path: crates/finder/web/src/components/GoToRunning.test.tsx
        status: new
        disposition: add
        assertion: "SLEW, CORRECT read twice, DONE with live(DONE), SLEW, then CORRECT with Saturn's target: at CORRECT the corrections list one item Arrived 250 arcsec off and Chart of Live frame 42 in main; at DONE the list Arrived 250 arcsec off then Correction 1, 21 arcsec off in the target region with GoTo again; at SLEW again no list; at the last region Target Saturn holds region GoTo with no list"
        decision: "spec.md:US19-S2"
      - path: crates/finder/web/src/components/GoToRunning.test.tsx
        status: new
        disposition: add
        assertion: "SLEW: The chart comes back when the mount stops. in main and no image beginning Chart of; a second sync: no corrections list, no slewing line, Chart of Live frame 42 in main"
        decision: "spec.md:US19-S3"
    preserved_behavior:
      - "the card's states, the done line and GoTo again as US18 draws them"
      - "a second sync shows no card and keeps the chart"
    checks:
      development:
        - "npm test -- GoToRunning GoToCard GoToControl ObserveTarget StopButton"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/GoToCard.tsx
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/GoToRunning.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US10:
    tests:
      - path: crates/finder/web/src/components/ActivityBanner.test.tsx
        status: new
        disposition: add
        assertion: "K, activity [A1] then [A1, A2]: no region MCP activity after the first read; after 5 s the region with An MCP client started a GoTo to M42, Close and no Watch; after Close and the next read no region"
        decision: "spec.md:US10-S1"
      - path: crates/finder/web/src/components/ActivityBanner.test.tsx
        status: new
        disposition: add
        assertion: "K, activity [A1] then [A1, A2, A3]: the region with An MCP client started an imaging run on M42 and Watch /imaging; Watch pushes /imaging with heading Imaging, the region keeping the words without Watch"
        decision: "spec.md:US10-S2"
      - path: crates/finder/web/src/components/ActivityBanner.test.tsx
        status: new
        disposition: add
        assertion: "at /start with K without the kind, activity [A1] then [A1, A4]: heading Start and the region with An MCP client made this a visual session"
        decision: "spec.md:US10-S3"
      - path: crates/finder/web/src/components/ActivityBanner.test.tsx
        status: new
        disposition: add
        assertion: "activity answered junk, a 500, [A1, A2], then [A1, A2, A3]: four reads in 15 s, no region until the fourth answer, then An MCP client started an imaging run on M42; no uncaught error"
        decision: "spec.md:US10-S4"
      - path: crates/finder/web/src/components/McpSection.test.tsx
        status: existing
        disposition: preserve
        assertion: "MCP read only on entering Settings, counted by URL (unchanged; the activity read has its own URL)"
        decision: "spec.md:FR-025"
    preserved_behavior:
      - "the page never changes its path by itself"
    checks:
      development:
        - "npm test -- ActivityBanner McpNote MountSkyBanner McpSection StopButton App"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/useActivity.ts
      - crates/finder/web/src/components/ActivityBanner.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/test/observe.ts
      - crates/finder/web/src/components/ActivityBanner.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US11:
    tests:
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "simulate console aimed, 390 x 844 and 412 x 915, day: the target heading, its region Track, the chart's image and its legend group Show on the chart wholly in view, each below the one before; the legend's bottom at or above Pages' top; the page fits"
        decision: "spec.md:US11-S1"
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "412 x 915, More open: region More visible, fits by day and night, red by day and red at night"
        decision: "spec.md:US11-S2"
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "1280 x 800 and 1440 x 900: the image right of the target region, both tops in the first 300 px, margins of at least 40 px within 32 px of each other, the image in view before and after a scroll, the page fits"
        decision: "spec.md:US11-S3"
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "390 x 844, /api/activity routed to [] then [A2]: region MCP activity with An MCP client started a GoTo to M42 and Close within 15 s, fits, red at night"
        decision: "spec.md:US11-S4"
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "aimed by Track, clock fixed at similar-m42.json's time, 1440 x 900: GET /api/similar with lat 40 answers 200, lon -75, that file's observer, reference M42, its ids in order then M16, each row's up and alt_deg within 0.000001; under Like M42: other diffuse nebulae one list item per id in order, the first 47 degrees up with GoTo <id>, each other below 15 with Choose <id>; no Set your site button"
        decision: "spec.md:US11-S5"
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "aimed with no target, 390 x 844 and 412 x 915, day: region Pointing's level-1 heading, the chart's image and its legend wholly in view, each below the one before, the legend's bottom at or above Pages' top; no region beginning Target; the page fits"
        decision: "spec.md:US11-S6"
      - path: crates/finder/web/e2e/tracking.spec.ts
        status: existing
        disposition: preserve
        assertion: "runs in the simulate project beside observe-page.spec.ts, one file at a time (unchanged by this story)"
        decision: "spec.md:FR-027"
    preserved_behavior:
      - "the default, session, simulate, kind-* and setup projects run the same files on the same servers"
    checks:
      development:
        - "npx playwright test --project=simulate"
        - "npx playwright test --project=default"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/playwright.config.ts
      - crates/finder/web/e2e/observe.ts
      - crates/finder/web/e2e/observe-page.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/playwright.config.ts
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 066, whose US9 last changed playwright.config.ts (a7256578); 063's last writer is the next entry"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US19
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US19 writes playwright.config.ts last of its US17 and US19"
    open_questions: []
  US12:
    tests:
      - path: crates/finder/web/src/observeWords.test.ts
        status: new
        disposition: add
        assertion: "DESIGN.md holds the Observe page, Testing section and MCP activity banner built headings once each, the phrases steady dot, the target line and Testing section on Tools, and none of survey view, first-run and frame chip; design.json holds Observe Page, Testing Section and MCP Activity Banner once each"
        decision: "spec.md:US12-S1"
      - path: crates/finder/web/src/nightPicture.test.ts
        status: existing
        disposition: preserve
        assertion: "the night picture's sentence in DESIGN.md (unchanged)"
        decision: "spec.md:FR-029"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "042's Imaging run heading and design entry once each (unchanged)"
        decision: "spec.md:FR-029"
    preserved_behavior:
      - "every DESIGN.md sentence 063's frameWords.test.ts (063 US8) reads stays"
      - "063's designPlaces.test.ts (063 US25) holds: 063 FR-047's nine placings, links to /start in the Guidance block section among them, and none of its six old phrases"
      - "every design.json entry 063's designFile.test.ts (063 US15) and frameWords.test.ts read (063 FR-044's five, Start Page, Page Bar, Status Bar, Settings Page, Top Bar's site chip while no session kind is set) stays"
    checks:
      development:
        - "npm test -- observeWords nightPicture ImagingRunBlock frameWords designPlaces designFile"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - DESIGN.md
      - .impeccable/design.json
      - .impeccable/surfaces/crates-finder-web-src-app-tsx.md
      - crates/finder/web/src/observeWords.test.ts
    no_write_reason: ""
    shared_writes:
      - path: DESIGN.md
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 066, whose US9 last changed DESIGN.md (a7256578); 063's last writer is the next entry"
      - path: DESIGN.md
        other_spec: 063-console-pages-share-a-frame
        other_story: US25
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US25 writes DESIGN.md last of its US8 and US25"
      - path: .impeccable/design.json
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 066, whose US9 last changed design.json (a7256578); 063's last writer is the next entry"
      - path: .impeccable/design.json
        other_spec: 063-console-pages-share-a-frame
        other_story: US15
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US15 writes design.json last of its US8 and US15"
    open_questions: []
```
