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
- **Crates touched**: `crates/finder/web/` (the page; its build is not in git since #525); in US9 alone,
  `crates/finder/src/goto.rs` (the progress's `target_id`, a `forget_finished`),
  `crates/finder/src/api.rs` (`edit_session` clears a finished GoTo's progress on a change
  of target), `crates/finder/README.md`, one edited Rust test and one new. `DESIGN.md` and
  `.impeccable/` at the root (US12).
- **Server fields read**: `session_kind` in `GET /api/session` (062 FR-006, through 063's
  `useSession` change); `goto.destination` (`alt_deg`, `az_deg`, `to_go_deg`) and
  `mount.counted` (`source`, `alt_deg`, `az_deg`, `ra_deg`, `dec_deg`, `time`) (067,
  `crates/finder/src/goto.rs:680-722`, `crates/finder/src/session.rs:686-720`,
  `crates/finder/src/api.rs:1190-1204`); US9's `goto.target_id`; `pointing.source`
  (`upload` for a frame solved on Tools); `camera_settings.sigma`; 062's `GET /api/activity` →
  `{"activity":[{seq, tool, words, target?, at, watch?}]}` (062 FR-033); today's
  `POST /api/goto`, `POST /api/stop`, `PUT /api/session`, `POST /api/solve`, `GET /api/samples`,
  `GET /api/health`, `GET /api/similar`, `/api/live` and `/api/live/preview.jpg`. `useSession`
  passes `goto` and `mount` through whole (`crates/finder/web/src/useSession.ts:43-45`).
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
crates/finder/web/src/components/TestingSection.tsx   US1 new (with `ErrorNote`, moved; the last sample
                                                      comes back)
crates/finder/web/src/components/ToolsPage.tsx        US1 (Testing last, given the session)
crates/finder/web/src/components/ChartHeader.tsx      US1 (`level`, `onRetry` optional)
crates/finder/web/src/components/Chart.tsx            US2 (the dots)
crates/finder/web/src/index.css                       US2 (the dot)
crates/finder/web/src/components/SurveyView.tsx       US2 removed (with its test)
crates/finder/web/src/components/Icons.tsx            US2 (`Survey` removed)
crates/finder/web/src/App.tsx                         US1 (`ErrorNote` imported from Testing), US2 (no
                                                      survey), US3 (no first-run, footer, health read,
                                                      chip or picker; the waiting line), US5 (live only;
                                                      Pointing, the line), US8 (rows, Search), US6 (More,
                                                      given the session), US18 (the slewing line), US10
                                                      (the banner), US11 (grid): each a local edit
crates/finder/web/src/components/TopBar.tsx          US3 (no frame chip)
crates/finder/web/src/components/Pointing.tsx        US5 new (`Pointing`, `FieldLine`, Track while it holds
                                                      `here`); US6 (its Track's `readout={false}`)
crates/finder/web/src/components/ObserveMore.tsx     US6 new (`TurnTilt`, `TrackReadout` inside)
crates/finder/web/src/components/TurnTilt.tsx        US6 new (the turn and tilt line, moved)
crates/finder/web/src/components/TrackControl.tsx    US5 (the here hold's status), US8 (`recenterOffered`),
                                                      US6 (`readout`, `TrackReadout`)
crates/finder/web/src/components/GuidanceBlock.tsx   US7 (the target line, `pointable`, the upload rule),
                                                      US8 (Track first, the actions, Nudge, McpNote), US6
                                                      (the turn line out, Track's readout off), US18 (the
                                                      card's place, the done line, the list)
crates/finder/web/src/components/GoToControl.tsx     US8 (`label`), US18 (the progress line leaves)
crates/finder/web/src/components/NextTargets.tsx     US8 (`rowAction`)
crates/finder/web/src/components/GoToCard.tsx        US18 new (`GoToCard`, `observeGoTo`, `progressText`,
                                                      `Cancel GoTo`, `useCorrections`)
crates/finder/web/src/api.ts                         US5 (`SessionTrackHere`), US9 (destination, counted,
                                                      `target_id`), US10 (activity): types beside the ones
                                                      they extend
crates/finder/src/goto.rs                            US9 (`target_id`, `forget_finished`)
crates/finder/src/api.rs                             US9 (`edit_session` forgets a finished GoTo)
crates/finder/README.md                              US9 (the two sentences of FR-030)
crates/finder/tests/console/model_docs.rs            US9 (approval 11's sentence)
crates/finder/tests/motion/goto/target.rs            US9 new (US9-S1), with `mod target;` in its `mod.rs`
crates/finder/web/src/useActivity.ts                 US10 new
crates/finder/web/src/components/ActivityBanner.tsx  US10 new
crates/finder/web/src/test/observe.ts                US1 new (the rig, K, SAMPLES, M42, and what more than
                                                      one story reads: live, aimed, PUSH, TRACKING)
crates/finder/web/src/test/observeLive.ts            US5 new (unsolved, HERE)
crates/finder/web/src/test/observeTarget.ts          US7 new (BELOW, LOW, NEVER, SUN, NOSITE, ON, BARE, the
                                                      times); US8 adds SATURN and PUSHED
crates/finder/web/src/test/observeGoTo.ts            US18 new (the GoTos, HALTED, the second sync)
crates/finder/web/src/test/observeActivity.ts        US10 new (A1 to A4)
crates/finder/web/src/components/{TestingSection,TestingRestore,SteadyChart,ObserveWaiting,NoFrameChip,
  ObserveLive,ObservePointing,ObserveMore,ObserveMoreTrack,ObserveTarget,ObservePush,ObserveActions,
  ObserveNext,GoToCard,GoToRunning,ActivityBanner}.test.tsx
                                                      US1, US2, US3, US5, US6, US7, US8, US18, US10 new
crates/finder/web/src/observeWords.test.ts           US12 new
crates/finder/web/playwright.config.ts               US11 (approval 1)
crates/finder/web/e2e/observe.ts                     US11 new (helpers, not a spec file; `offRed` and
                                                      `fits` imported from 063's `e2e/frame.ts`, 063 US19)
crates/finder/web/e2e/observe-page.spec.ts           US11 new
existing tests                                       US1, US2, US3, US5, US6, US7, US8, US9, US18, as
                                                      approvals 3 to 11 (§ Test impact)
DESIGN.md, .impeccable/design.json, .impeccable/surfaces/crates-finder-web-src-app-tsx.md   US12
```

## Interfaces

### `api.ts` (US9, US10)

```ts
// US9: 067's fields, as crates/finder/src/goto.rs:680-722 and session.rs:686-720 serialize them.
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
a second sync's finished progress leaves its watcher (`crates/finder/src/api.rs:1423-1445`,
a read once a second that returns, recording nothing, when it finds no progress) no window
in which a target change loses `The second sync failed: …`.

### App

- **US2**: the `SurveyView` import and element go (`crates/finder/web/src/App.tsx:18`, `crates/finder/web/src/App.tsx:357`).
- **US3**: App renders no `FirstRun` and no footer, and drops `getHealth` and `health`; where
  `!hasFrame` rendered `FirstRun` (`crates/finder/web/src/App.tsx:305-309`) it renders the waiting block:
  with no target `<h1 className="chart-title …">Observe</h1>`, and with or without one
  `<p>Waiting for the finder camera's first live solve.</p>` and `<PageLink href="/start"
  onNavigate={navigate}>Open Start</PageLink>` (with a target it follows the target block,
  FR-007). Until US3 the top bar's frame chip and App's picker still pick a frame at `/`.
- **US3**: the top bar loses `onFrame`, `source` and `label`; App renders no `FramePicker` and
  drops `picker` (063's FR-038 push of a frame picked away from Observe goes with it). Until
  US5 the restore of the last sample (`crates/finder/web/src/App.tsx:143-147`) still charts at `/`, with no way to pick
  another there.
- **US1**: App does not change; Testing restores the stored sample (§ Components). App's own
  restore still solves it at load on every path until US5, `/tools` among them, where it
  renders nothing (Tools draws no console chart).
- **US5**: App drops `useSolve`, `useLastSample`, the restore, `open`, `settings`,
  `preferLive`, `uploadedReport`, `source`, `busy`, its `ErrorNote` import and `ChartHeader`'s
  `onRetry` use; `showLive` becomes `live !== null` and `report` `useCalm(liveReport,
  live?.time ?? null, live !== null)`; `label` is `Live frame <id>`; the live header's
  `sigma` is `session.camera_settings?.sigma ?? 8` (the threshold the scope node solves live
  frames at, 8 the console's default), where it was the upload's `settings.sigma ?? 8`. The
  `--chart-aspect` wrapper stays App's root `div` (`crates/finder/web/src/App.rotation.test.tsx:104` reads it).
- **US5**: with no target, `<Pointing report live stale session onChange onNavigate />` leads `main` where the chart
  header and the roster stood, and holds US3's waiting block while nothing is charted; with a
  target the waiting line and `Open Start` stay after the target block; with or without a
  target, `<FieldLine report stars />` follows
  the chart where the roster stood (`crates/finder/web/src/App.tsx:340`); the chart header stays after the target block
  until US6.
- **US6**: the chart header (with a target), the field list and the live photo leave `main`'s
  flow for `<ObserveMore …>`, last in `main`; App hands it `stale={showLive && stale}` for the
  chart header, as today, and More draws its field list `live`, as App does today.
- **US6**: App gives `ObserveMore` the session for `TurnTilt` and `TrackReadout` (`stale` is there from US6).
- **US8**: `NextTargets` gets `rowAction` (`GoTo <id>` or `Choose <id>`, FR-018) and, with no
  target, `Search every target` follows it; the target line gets `onTarget` for `Next target`.
- **US18**: while Observe's GoTo (`observeGoTo(session)`, FR-020) is `slewing`, the chart
  column holds the slewing line `The chart comes back when the mount stops.` in place of
  `Chart` and `FieldLine`.
- **US10**: `useActivity()` once in App and `<ActivityBanner …>` after `MountSkyBanner`
  (`crates/finder/web/src/App.tsx:229`), outside the top bar's `header` and every page's
  `main`, at every path and kind.
- **US11**: `main`'s grid places the chart column right from 64rem (`lg:col-start-2
  lg:row-start-1` spanning the rows, the inner `lg:sticky`) and everything else left, the
  document order unchanged.

### Components

- `TestingSection({ session })` (`src/components/TestingSection.tsx`, US1): `<section
  aria-label="Testing">` with `<h2>Testing</h2>`, the line, `Chart the Orion sample` (`open({
  kind: "sample", name: "orion2.jpg" })`), `Open your own frame` (opens its `FramePicker`, with
  `keepTopBarActive={Boolean(session?.mount)}` as `crates/finder/web/src/App.tsx:372`),
  `<SampleGrid heading="h3">`; its own `useSolve`, solve settings, layers and selection; once a
  frame is charted `ChartHeader level={3}` (its `onRetry` re-solving at the offered sigma),
  `FieldRoster`, `Chart` (not live, with `session`), `FieldList` and `Choose another frame`;
  for an error, `ErrorNote`, moved once in US1 from `App.tsx` into `TestingSection.tsx` and
  exported (App imports it from there until US5 drops App's use); last, the health line from
  `getHealth`. The sample grid and the health line draw from a good answer only (FR-001: a
  list from `getSamples`, an object holding `database` from `getHealth`), and a junk answer or
  a failed read leaves them out and throws nothing, as 063's reads treat junk. Opening a
  sample sets `finder.frame` as App's `open` does. US1 adds the restore:
  at mount, the stored sample is solved, as `crates/finder/web/src/App.tsx:143-147` did.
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
- `Pointing({ report, live, stale, session, onChange, onNavigate })` and `FieldLine({ report,
  stars })` (`src/components/Pointing.tsx`, US5): `<section aria-label="Pointing">` with the
  three states of FR-009 (the waiting block of US3 moves inside it, its `Open Start` a
  `PageLink` given `onNavigate`, App's `navigate`), and, while Track is on with `here`,
  `<TrackControl session={session} onChange={onChange} />` (`session` for the hold and the
  mount, `onChange` App's `changed`, as the target line passes them); and `<p data-field>`.
- `ObserveMore({ report, label, sigma, stale, previewSeq, rotation, reference, onSelect })`
  (`src/components/ObserveMore.tsx`, US6): the button `More` (`aria-expanded`,
  `aria-controls`) and, while open, `<section aria-label="More">` with FR-011's blocks in
  order; `sigma` is App's `session.camera_settings?.sigma ?? 8`, and `stale` is App's
  `showLive && stale`, handed to the chart header as `crates/finder/web/src/App.tsx:288` does today
  (`Pointing stale`, which App.live.test.tsx:158 and :206 and simulate.spec.ts:199 read in More from
  US6). Its field list is drawn `live` (More holds only the live report), as
  `crates/finder/web/src/App.tsx:341` passes `live={showLive}` today, so the named-stars line
  keeps its `data-named-stars` (`crates/finder/web/src/components/FieldList.tsx:51-52`), which
  App.calm.test.tsx:87's `namedLine()` reads in More from US6. US6 gives it `session` and draws
  `TurnTilt` and `TrackReadout` after the chart header (FR-032).
  `TurnTilt({ session, stale })` is exported from its own module, `TurnTilt.tsx` (US6): the words of
  `crates/finder/web/src/components/GuidanceBlock.tsx:86-89`, which the block stops drawing,
  under the same condition as today's (`crates/finder/web/src/components/GuidanceBlock.tsx:42-76`:
  a pointable guidance with turn and tilt, a pointing, no stale mark), and no words for a
  pointing whose `source` is `upload` (FR-033, which US7 applies in the block first). `TrackReadout({ session })` is exported
  from `TrackControl.tsx` (US6) and drawn by it where its `dl` stood while `readout` (default
  true).
- `GuidanceBlock({ session, stale, onSetup, onChange, onTarget? })` (US7, the target line; `onTarget`
  optional, US8's, so the tests that render the block bare keep type-checking):
  `<section aria-label={"Target " + name}>` with the `<h1>`, the kind line and the status of
  FR-014; it keeps the push rounding and age wording (`crates/finder/web/src/components/GuidanceBlock.tsx:23-31`, `crates/finder/web/src/components/GuidanceBlock.tsx:103-110`) and `EventTimes`,
  and the classes existing tests read: `text-ink` on the region
  (`crates/finder/web/src/components/GuidancePush.test.tsx:20`,
  `crates/finder/web/src/components/GuidanceBlock.test.tsx:33`, from
  `crates/finder/web/src/components/GuidanceBlock.tsx:33`) and `text-2xl leading-tight
  font-semibold` on `[data-push]` (`crates/finder/web/src/components/GuidancePush.test.tsx:17-19`,
  from `crates/finder/web/src/components/GuidanceBlock.tsx:78`). Until US7 a `pointable`
  status draws today's words (`crates/finder/web/src/components/GuidanceBlock.tsx:76-93`, less
  the turn and tilt, US6). US6 renders its `TrackControl` with `readout={false}`. US7
  draws `pointable` as FR-033 says and treats a pointing whose `source` is `upload` as none.
  US8 orders, after the status (FR-017): `TrackControl` (moved before
  the actions row; today's block draws `GoToControl` first, `crates/finder/web/src/components/GuidanceBlock.tsx:95-96`), then the actions row (`GoToControl` with `label` `GoTo <name>`
  whatever `goto` holds, never `GoTo again` before US18, `or push the tube there`, the
  Track-is-on line), today's Nudge block, `McpNote`. US8 adds `Next target` and the
  `Nudge` button to the actions row and shows the Nudge block only while open. US18 puts
  `GoToCard` after the status's place while Observe's
  GoTo (`observeGoTo(session)`, exported from `GoToCard.tsx`: `session.goto` when it has a
  `target_id` and either runs or names `session.target?.id`, else null, FR-020) runs or has
  stopped, the progress line after the status once it is done, the
  label `GoTo again` once it is done, and no `GoTo <name>` while it runs; US18 adds `GoTo
  corrections` after the done line. A `goto` that is
  not Observe's draws nothing; `GoTo <name>` keeps GoToControl's disabled state.
- `GoToControl` (US8) gains `label?: string` (default `GoTo`); US18 moves `progressText` and
  its `<p role="status">` (`crates/finder/web/src/components/GoToControl.tsx:8-20`, `crates/finder/web/src/components/GoToControl.tsx:57`) to `GoToCard.tsx`, so GoToControl is the button,
  its refusal and its error.
- `GoToCard({ session, onChange })` (US18; US18 adds the optional `corrections?`, none drawn
  without it, so GoToControl.test's bare `GoToCard` keeps type-checking): `<section aria-label="GoTo">` for
  `session.goto` as given (the caller decides whether it is Observe's), with the progress line
  (`progressText` and its `<p role="status">`), `<d>° to go`, the steps, `Counted pointing: alt
  <a>° · az <z>°`, `Going to …` while it runs, `GoTo again` once stopped. The steps' current
  one: `slewing` `Slew`, `solving` `Solve`, `correcting` `Correct`. US18 adds `Cancel GoTo`
  while it runs, which calls `postMotion("/api/stop")` then `onChange`, the card's `corrections`
  prop, and `useCorrections(session)`, exported from `GoToCard.tsx` and called in the target line
  (`GuidanceBlock`, which stays mounted when the card unmounts at done, FR-022), which hands the
  list to the card: it keeps FR-021's list in component state, fed only Observe's GoTo:
  it empties at a read with `goto.state` `slewing` and `correction` 0, and at a change of
  `session.target?.id`, after which it stays empty until the next such start; it appends `{
  correction, error }` when `goto.error_arcsec` is not null and differs from the last kept, so
  a repeated read adds nothing; the card and the done line draw the list `GoTo corrections`.
- `NextTargets` (US8) gains `rowAction?: (row: { id: string; down: boolean }) => ReactNode`,
  a fifth grid column of `Row` (`crates/finder/web/src/components/NextTargets.tsx:55-85`)
  only when given; `TrackControl` exports `recenterOffered(session)` (US8, `crates/finder/web/src/components/TrackControl.tsx:35-36`).
- `ActivityBanner({ entry, path, onClose, onNavigate })` and `useActivity()` (US10): `<section
  aria-label="MCP activity">` with the words, the `Watch` `PageLink` and `Close`; the hook reads
  `getActivity` through 063's `usePolling(read, 5000)`, keeps the highest `seq` of the first
  good read and the highest closed, and answers the newest entry above both.

### Playwright (US11)

The `simulate` project's `testMatch` gains `"**/observe-page.spec.ts"` (an exact name, so 063's `observe-phone.spec.ts` stays on `default`) and the `default`
project's `testIgnore` the same name; nothing else changes, so with `FINDER_URL` the file runs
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

Re-read on 2026-12-05 at `main` 85ec36a1 (063, 072 and #525 landed): every cite was mapped
from 4ad34e7c through `git diff`, and every cite into a file 063 rewrote, every approval's
"from", and 063's tests that 069 edits (`FreshTab`, `PagePaths`, `PageFirstRead`,
`SettingsPage`, `SiteOnStart`, `PageBar`, `e2e/frame-pages.spec.ts`,
`e2e/observe-phone.spec.ts`) were read by hand there; `ergane.yaml`'s gates and
`scripts/e2e.sh`; 072's `track.here` (072 FR-007). Nothing was built or run. The first
reading follows.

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
- Nothing of today's console view renders at `/` after US5 but what moved into Observe's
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
- `playwright.config.ts` gains only the one file name in two lists.
- Each existing test's edit is the one approvals 3 to 11 name and nothing else.
- No committed text names a host, network, place, observer or machine timing.

## Shapes that existing tests pin

Tests that read the page and pass unchanged, with why (the edited ones are § Test impact's).

- `crates/finder/web/src/components/McpNote.test.tsx:19-78` (its `/` row) finds the target
  block as the region `/^Target/` and the note inside it, one `Stop`: the target line is
  named `Target <name>` (FR-013) and keeps `McpNote` (FR-017); Observe adds no `Stop`.
- `crates/finder/web/src/components/MountSkyBanner.test.tsx:38-40`, `crates/finder/web/src/components/MountSkyBanner.test.tsx:93-94` find the region
  `/Target/` and count statuses on `/`: Observe adds no `status` at rest (the waiting line,
  `Pointing`, the target line and the banner have none; GoTo's progress and Track's status
  show only with a GoTo or Track on, which its sessions lack).
- `crates/finder/web/src/components/StopButton.test.tsx:67-93` finds the unnamed-by-region
  `Close` on `/` with the target sheet open: the activity banner shows `Close` only for an
  entry, and its stub answers no activity list; Testing's dialog is on Tools.
- `crates/finder/web/src/App.live.test.tsx:89-108` counts `EventSource`s at `/`: Observe opens
  none of its own.
- `crates/finder/web/src/components/StopTrack.test.tsx:44-60`, `crates/finder/web/src/App.calm.test.tsx:160-168`,
  `crates/finder/web/src/components/ImagingPage.test.tsx:137-169`,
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
  that one, throwing nothing, as 063's reads treat junk (063 spec.md:2099-2102).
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
  GoTo` (US18), not `Stop`, so `getByRole("banner")` and the one `Stop` hold; the note is read by its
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

Every existing test a story edits or removes, counted on 063 as landed (85ec36a1) by test case
(an `it.each` row is a case) and, for the browser, by declaration and run (a loop or a shared
helper's caller counts once per declaration, its runs beside it). "Breaks" counts the cases
that would fail with the code change and no edit. Vitest under `npm test`; Playwright under
`CI=1 npm run e2e`; Rust under `cargo nextest`. Every "from" is the landed test's (spec.md
§ Owner approvals 3 to 11).

| File | Story | Cases changed (removed) | Breaks | New expectation |
|---|---|---|---|---|
| `src/components/SurveyView.test.tsx` | US2 | 3 (3) | 3 | removed with the survey (D3) |
| `src/offline.test.ts` | US2 | 1 | 1 | no external URL in the page's source |
| `src/App.test.tsx` | US3, US5 | 2 | 2 | first-run and restore on Tools' Testing (063's `serve` and `findByRole` kept) |
| `src/App.calm.test.tsx` | US3, US6 | 4 | 4 | upload rows on Testing (the next live report read on both pages); named stars in More |
| `src/App.live.test.tsx` | US3, US6 | 4 | 4 | the preference case reads Testing's chart and `/`'s live one; header, preview and turn words in More |
| `src/App.rotation.test.tsx` | US6 | 1 | 1 | preview in More |
| `src/App.target.test.tsx` | US5, US6 | 2 | 2 | a live report; the line after the chart; title and list in More |
| `src/components/StopButton.test.tsx` | US3, US8 | 2 | 2 | frame sheet from Testing; `GoTo M42` |
| `src/components/StopTrack.test.tsx` | US8 | 2 | 2 | `GoTo M42` in the `/` rows |
| `src/components/ToolsPage.test.tsx` | US3 | 1 | 1 | a frame picked on Tools charts there |
| `src/components/SetupPage.test.tsx` | US5 | 1 | 1 | a live report where a sample was restored |
| `src/components/ImagingCameraSection.test.tsx` | US6 | 1 | 1 | the exposure readout in More |
| `src/components/GuidanceBlock.test.tsx` | US7, US6 | 4 (+3) | 4 | `M8 · too low`, `pointing 2 min ago`, `Waiting for a live solve.` (US7); turn and tilt from `TurnTilt`, `noDirections` also asks `TurnTilt` (US6; 3 more cases pass either way) |
| `src/components/GuidancePush.test.tsx` | US7, US6 | 4 | 4 | `On target`, one away-and-age line, `crates/finder/web/src/components/GuidancePush.test.tsx:105` too (US7); the turn line's class on `TurnTilt`, the order without it (US6) |
| `src/components/TrackControl.test.tsx` | US6 | 2 | 2 | `TrackControl` rendered itself for its readout |
| `src/components/NudgeBlock.test.tsx` | US8 | 3 | 3 | `Nudge` pressed first |
| `src/components/GoToControl.test.tsx` | US8, US18 | 12 | 11 | `GoTo <target>` (5), `/^GoTo /` (1, passes either way) (US8); progress read in `GoToCard` (5), the recorded slew names `NGC 1976` (1) (US18) |
| 063 `src/components/FreshTab.test.tsx` (063 US13) | US3 | 16 | 7 | `main` holds the waiting line where its helpers and 063 US13-S4's `/` row read `Chart a frame`; 9 cases read only the negative, which passes with nothing to find |
| 063 `src/components/PagePaths.test.tsx` (063 US9) | US3 | 4 | 4 | 063 US9-S2's rows: `main` holds the waiting line |
| 063 `src/components/PageFirstRead.test.tsx` (063 US18) | US3 | 3 (1) | 3 | 063 US18-S1 and 063 US18-S2: the waiting line; 063 US18-S3 removed, 063 FR-038 withdrawn |
| 063 `src/components/SettingsPage.test.tsx` (063 US7) | US3 | 1 | 1 | 063 US7-S2: load and `Back to console` read the waiting line |
| 063 `src/components/SiteOnStart.test.tsx` (063 US11) | US3, US5 | 3 | 3 | no `Frames` (063 US11-S1's two rows, US3); 063 US11-S5's unpaired session gains a node and a live report (US5) |
| 063 `src/components/PageBar.test.tsx` (063 US2) | US3 | 1 | 1 | 063 US2-S3's `Observe` row reads the waiting line |
| `e2e/console.spec.ts` | US1, US2, US3 | 6 (1), 7 runs | 6 | testing on Tools, the phone test retitled, the device frame picked in Testing's dialog, wide test removed (US1); survey half gone (US2); the night picker on Testing (US3) |
| `e2e/night-legibility.spec.ts` | US1 | 4 | 4 | its helper charts the sample on Tools |
| 063 `e2e/observe-phone.spec.ts` (063 US6) | US1 | 2 | 2 | the stored 4:3 sample's card, chart and `Layers` read on Testing |
| `e2e/live-off.spec.ts` | US3 | 1 | 1 | the waiting line in `main` |
| 063 `e2e/frame-pages.spec.ts` (063 US19) | US3 | 3, 5 runs | 3 | the `open` helper's `/` branch waits for `Pages`' link `Observe` with `aria-current` `page` |
| `e2e/session.spec.ts` | US5 | 3 (2), 4 runs | 3 | chart tests removed (US11-S1, -S2, -S5); site half kept |
| `e2e/simulate.spec.ts` | US6 | 3 | 3 | header figures, preview and turn words in More |
| `e2e/tracking.spec.ts` | US6 | 2 | 2 | readout in More |
| `e2e/goto.spec.ts` | US6, US8, US18 | 3 | 3 | preview in More; `GoTo M42`, `GoTo M31`; the Stop test's second pass presses `GoTo again` |
| `e2e/mcp.spec.ts` | US8 | 1 | 1 | `GoTo M42` |
| `e2e/nudge.spec.ts` | US8 | 4 (one `beforeEach`) | 4 | `Nudge` pressed in the `beforeEach` |
| `playwright.config.ts` | US11 | (config) | | `observe-page.spec.ts` in `simulate` |
| `crates/finder/tests/console/model_docs.rs` | US9 | 1 | 1 | the README's "until the next GoTo or a change of target" |

**Totals.**
- **Unit:** 77 cases in 23 files (17 that 063 found on `main`, 6 of 063's own): 73 edited, 4
  removed (SurveyView 3, PageFirstRead 063 US18-S3 1); 67 break without their edit. Ten pass
  without it and are edited so their check still finds something:
  `crates/finder/web/src/components/GoToControl.test.tsx:71-75`
  and FreshTab's 9 negative-only cases. GuidanceBlock's helper edit reaches 3 more cases, which
  pass either way and keep their subject. Eleven unit files are edited by more than one story
  (App.test, App.calm, App.live, App.target, StopButton, GuidanceBlock, GuidancePush,
  GoToControl, SiteOnStart, and, within one story each, FreshTab and PageFirstRead's two
  scenarios); each story edits only the lines its change breaks, and every pair that edits one
  file is joined by a merge edge except US3 and US8 on `StopButton.test.tsx` (different cases,
  `concurrent_with`).
- **E2e:** 32 declarations in 11 files, 36 runs: 29 edited, 3 removed (console.spec's wide
  test, session.spec's first-screen and night tests); all break without their edit. 063 wrote
  or last edited every one of these files; each edit starts from the landed text. Their
  removed checks are US11's (S1, S2, S3, S5), and session.spec's ranking moves to US11-S5 with
  its numbers; the session and default consoles make no live frames, so `/` charts nothing
  there, and their tests reach `/` by the bar's `Observe` (063's fresh-tab press) or load
  `/tools` directly. US2 and US3 both edit `console.spec.ts` (the offline test; the night
  test's picker step), `concurrent_with`.
- **Rust:** 1 case edited (model_docs.rs, US9, approval 11); it breaks with the README edit.
- **Unchanged:** 063's other tests, every other Vitest file (§ Shapes), the other e2e
  declarations, and every other Rust test (§ Shapes).
- **New:** 18 Vitest files, 1 browser file and 1 Rust file (spec.md, 64 scenarios).

## User Story 1 - Testing on Tools, and the last sample

`TestingSection` with the picker, the solve, the chart and its header, roster and list, the
error note (`ErrorNote` moved here from `App.tsx`, App importing it) and the health line, the
grid and the line from a good answer only; `ToolsPage` renders it last with the session;
`ChartHeader`'s `level` and optional `onRetry`; Testing's restore (FR-031): at mount the stored
sample is solved, while App's own restore still solves it at load on every path until US5,
`/tools` among them, where it renders nothing of it. The rig `src/test/observe.ts` (the rig,
with 063's V, I and N, imported from 063 US17's `src/test/frame.ts`, which no 069 story writes,
answering `/api/setup` by the session's kind and `{"state":"off"}` for `/api/imaging`; K,
SAMPLES, M42, and the fixtures more than one story reads: `live`, `aimed`, PUSH and TRACKING);
`TestingSection.test.tsx` and `TestingRestore.test.tsx`; approval 5's edits from US1:
console.spec's `open` (to `/tools`) and the tests that use it (the phone test retitled, the
night and no-match tests, the offline test, which waits for `Pages`' link `Observe` marked
`aria-current` `page`, and the device-frame test, its file set in the open dialog), its wide
test removed, night-legibility's helper and 063's `observe-phone.spec.ts`. Until US3 the top
bar's frame chip and App's picker still work at `/`, beside Testing (plan trap 4). About 35.5
KB raw (74 % of the 64 KiB line).

## User Story 2 - The steady dots, and the survey leaves

`Chart`'s dots and their CSS; `SurveyView.tsx`, its test, the `Survey` icon and App's two
lines removed; `SteadyChart.test.tsx` (with US1's `live`); approval 3's edits of
`crates/finder/web/src/offline.test.ts` and console.spec's offline test. Builds beside US3,
US5, US6, US8, US10, US11 and US18 (App's two lines; with US3, console.spec's other tests).
About 16.5 KB (34 %).

## User Story 3 - The first-run card, the health line and the frame chip leave Observe

App without the first-run card, the footer and the health read, with the waiting block (with
no target after the heading `Observe`, with one after the target block, FR-007); `TopBar`
without the frame chip and its props, App without the picker (FR-006);
`ObserveWaiting.test.tsx` and `NoFrameChip.test.tsx`; approval 4's edits: `App.test.tsx`'s
first test, `App.calm.test.tsx`'s and `App.live.test.tsx`'s upload cases,
`StopButton.test.tsx`'s frame sheet, `ToolsPage.test.tsx`'s FR-017 case, console.spec's
night picker, live-off.spec, and 063's `FreshTab.test.tsx`,
`PagePaths.test.tsx`, `PageFirstRead.test.tsx` (063 US18-S3 removed), `SettingsPage.test.tsx`,
`SiteOnStart.test.tsx` 063 US11-S1, `PageBar.test.tsx` 063 US2-S3 and `e2e/frame-pages.spec.ts`
(the `open` helper's `/` branch). About 34 KB (71 %).

## User Story 5 - Observe charts only live, and the region Pointing

App without the solve state, the restore, the preference and the error note, the live
header's threshold from `camera_settings.sigma`; `Pointing` and `FieldLine`; App's top of page
and the line after the chart; Track's control in `Pointing` while Track is on with `here` and
there is no target, its status naming the place from 072's `track.here` (`SessionTrackHere` in
`api.ts`); `unsolved` and HERE (with the server's here-place `target`) in `src/test/observeLive.ts`; `ObserveLive.test.tsx` and
`ObservePointing.test.tsx`; approval 5's edits from US5 (`App.test.tsx`'s restore test,
`SetupPage.test.tsx`, `App.target.test.tsx`, 063's `SiteOnStart.test.tsx` 063 US11-S5 and
session.spec) and approval 6's. About 38.5-41.5 KB (80-86 %), the largest story.

## User Story 7 - The target line

`GuidanceBlock` rewritten as the target line: the heading, the kind line and every status
(FR-014), the `pointable` one as FR-033 says (the push words, `On target`, the away-and-age
line, an `upload` pointing counted as none, the turn and tilt line kept in the block until
US6); BELOW, LOW, NEVER, SUN, NOSITE, ON, BARE and the times in `src/test/observeTarget.ts`;
`ObserveTarget.test.tsx` and `ObservePush.test.tsx`; approval 8's edits. About 29.5 KB (61 %).

## User Story 8 - GoTo names its target; Nudge, the next target and the rows

`GoToControl`'s `label`; in the target line Track's control first, then the actions row
(`GoTo <name>`, `or push the tube there`, the Track-is-on line, `Next target`, `Nudge`), the
Nudge block only while open, and the MCP note (FR-015 to FR-017); `recenterOffered`;
`NextTargets`' `rowAction`; App's rows and `Search every target` (FR-018, FR-019); SATURN and
PUSHED in `src/test/observeTarget.ts`; `ObserveActions.test.tsx` and `ObserveNext.test.tsx`;
approval 9's edits. Builds beside US3 and US5 (App; with US5, `TrackControl.tsx`'s status, and
with US3, `StopButton.test.tsx`'s other case). About 30.5 KB (64 %).

## User Story 6 - More

`ObserveMore` with FR-011's blocks; App's More (the chart header, the field list and the
preview move into it); `TurnTilt` in a module of its own, the target line's turn and tilt line
moved there and its Track drawn with `readout={false}`, as `Pointing`'s is; `TrackReadout` and
`readout` in `TrackControl.tsx`; `ObserveMore` drawing both (FR-012, FR-032);
`ObserveMore.test.tsx` and `ObserveMoreTrack.test.tsx`; approval 7's edits. Builds beside US18
(`GuidanceBlock.tsx`, App and goto.spec, each at other lines). About 34 KB (71 %).

## User Story 9 - The console names a GoTo's target

`goto.rs`'s `target_id` and `forget_finished` (a progress naming a target only),
`edit_session`'s clear on a change of target, the README's two sentences,
`tests/motion/goto/target.rs` (US9-S1) and approval 11's line; `api.ts`'s types (types only).
No page story is its parent, so it builds beside the whole page chain; US18 and US11 wait on it.
About 11 KB (23 %).

## User Story 18 - The GoTo card

`GoToCard`, `observeGoTo` and `progressText` (moved from `GoToControl`); in the target line
the card, the done line and `GoTo again`, and no `GoTo <name>` while it runs (FR-020, FR-022,
FR-023); `Cancel GoTo` in the card (FR-034); `useCorrections` and the list `GoTo corrections`
in the card and after the done line (FR-021); App's slewing line, with US5's `FieldLine`
hidden while the mount slews (FR-024; so US18 waits on US5); the GoTos, HALTED
and the second sync in `src/test/observeGoTo.ts`; `GoToCard.test.tsx` and
`GoToRunning.test.tsx`; approval 10's edits. About 32-33.5 KB (66-70 %).

## User Story 10 - The MCP activity banner

`getActivity`; `useActivity`; `ActivityBanner`; App's banner; A1 to A4 in
`src/test/observeActivity.ts`; `ActivityBanner.test.tsx`. Builds beside every story but US1
(its parent), US11 and US12. About 12 KB (25 %).

## User Story 11 - Wide and in a browser

App's grid; approval 1's file; `e2e/observe.ts` (063's `offRed` and `fits` imported, `aim`,
`aimByTrack`, `afterAim`); `observe-page.spec.ts`, its phone checks at 448 by 838 (as 063
US6-S5 checks the phone), 390 by 844 and 412 by 915. It waits on US9 as well as US6 and US10:
its aimed console relies on FR-030 to forget a GoTo an earlier file finished (`edit_session`).
About 16.5 KB (34 %).

## User Story 12 - The words

`DESIGN.md`, `.impeccable/design.json` and the surfaces note as approval 2 gives them;
`observeWords.test.ts`. About 17 KB (35 %). Its edges are real, not caution: its docs describe
built code (FR-029: US2's dots, US6's More, US7's target line, US10's banner, US11's wide
columns), so each parent's code is in its base when it writes `— built`.

## Verification (every story, before proposing)

- **The factory gates** (`ergane.yaml` at 85ec36a1, as #525 left it):
  - `lint` = `cargo fmt --all --check`,
    `cargo clippy --workspace --all-targets --all-features --locked -- -D warnings`,
    `RUSTDOCFLAGS="-D warnings" cargo doc --workspace --no-deps --all-features --locked`
    and `RUSTDOCFLAGS="-D warnings" cargo doc -p finder --no-deps`;
  - `test` = in `crates/finder/web`, `npm ci --no-audit --no-fund` and `npm run build` (the
    page's build, which is not in git); then `cargo nextest run --workspace --all-targets
    --all-features --locked` and `cargo test --workspace --locked --doc`; then, in
    `crates/finder/web`, `npm run typecheck`, `npm run format:check`, `npm test` and
    `CI=1 npm run e2e` (which builds the page itself before the browser tests).

  Every story runs both, and the judge sees their results.
- **CI in the merge queue** runs every required `ci.yml` job.

## Prerequisites before this spec is flipped to `ready`

1. **The earlier specs have landed**: every spec in `depends_on_landed`. Met at 85ec36a1: 062
   (39663cc2), 063 in full (its 26 stories, the last 063 US15 as 8e9f0ce1) and 072 have landed.
   The trio was re-anchored on that head on 2026-12-05: every `path:line` was mapped from
   4ad34e7c through `git diff` and every cite into a file 063 rewrote was read again by hand;
   the shared writes in § Refinement Record name each file's last landed writer, read from
   `git log` at 85ec36a1 (`App.tsx` 063 US26, `TopBar.tsx` 063 US7, `Chart.tsx`,
   `ChartHeader.tsx`, `index.css` and `console.spec.ts` 063 US6, `api.ts` 063 US22,
   `GuidanceBlock.tsx` 063 US11, `ToolsPage.tsx` 063 US24, `playwright.config.ts` 063 US19,
   `DESIGN.md` 063 US25, `.impeccable/design.json` 063 US15, `crates/finder/README.md` 063 US14,
   and the tests 063 edits or creates).
2. **063's shapes as landed**: `session_kind` through `useSession` (063 FR-039, 063 US9), `/`
   opening Observe only with a kind and, at a page load, only once the checklist's
   `solving_at` is in (063 FR-042, 063 US13, over 063 FR-043 and FR-045, 063 US14 and 063
   US16), the `kind-simulate` project's imaging kind with `line_up` skipped and its wait for
   `solving_at` (063 US17), the `default` and `session` helpers' press of the bar's `Observe`
   (063 US13), `e2e/frame-pages.spec.ts`'s shared `open` helper (063 US19), 063 US6's phone
   (the card's trim, `Layers` and its menu, `e2e/observe-phone.spec.ts` at 448 by 838), and the
   edits its approvals make to the tests 069 edits again: met, read at 85ec36a1 (spec.md
   approvals 3 to 11 cite the landed lines).
3. **062's and 072's shapes as built**: `GET /api/activity`'s `{"activity":[…]}`, its words
   (among them "made this a visual session") and `watch`, and `session_kind` (062); `track.here`
   with `ra_text`, `dec_text` and `constellation` (072 FR-007): met.
4. **The owner decisions are answered and the approvals given.** Every decision is answered
   (4, 5, 6 and 10 on 2026-12-03; Track during a hold on 2026-12-04; the fan-out on
   2026-12-05); the approvals are given by the flip.
5. **No probe builds.** The owner's rule of 2026-12-04 drops trial builds before a flip; the
   factory's first build is the measurement, and a spec defect it surfaces goes in the
   refinement-gaps log. The cynical reviews r1 to r5 are folded.
6. **The merge window.** #525 is merged (e468f856): `crates/finder/web/dist` is not in git, the
   `test` gate builds the page first and `npm run e2e` builds it again, so page stories no
   longer collide on a committed build and the graph fans out (spec.md § Work Graph). The flip
   can come whenever the seat's review of this pass is done; nothing else is waiting.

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

1. **One evidence budget.** *Check:* each story's whole diff stays under 64 KiB (65,536 B, the
   judge's preferred diff since 2026-12-04), so its raw estimate stays under about 47 KB
   (65,536 B / 1.35 = 48,545 B), measured with `git diff <base> | wc -c` from the story's own
   base (`dist` is not in git, #525). Estimates by 063's measured rates (edits to existing
   tests ×2.1 their changed text, about 650 B an edit hunk; page code ×1.4; a new Vitest file
   1.1 KB and 1.45 KB a scenario; a browser file 0.6 KB and 1.5 KB a test; Rust code ×1.68,
   Rust tests ×1.21, fixtures ×2, the README ×3.1, docs ×1.39; removals at their bytes), as raw
   KB and a share of the line (raw × 1.35 / 65,536 B). Each merged story is the sum of its old
   parts' estimates of 2026-12-04, plus what this pass adds:

   | Story | Old parts | Raw KB | % | How |
   |---|---|---|---|---|
   | US1 | US1 22, US4 10 | 35.5 | 74 | the parts 32; `live`, `aimed`, PUSH and TRACKING moved into the rig 1.3; 063's `observe-phone.spec.ts` (two tests, `open` and four reads) about 2; the device-frame test from US3 0.5 |
   | US2 | US2 17 | 16.5 | 34 | `live` moved to US1's rig, -0.5 |
   | US3 | US3 16.4, US13 16 | 34 | 71 | the parts 32.4; `PageBar.test.tsx`'s row 1.3; FreshTab's helpers in place of its reads, about even; the frame-pages helper 0.8; the device-frame test to US1, -0.5 |
   | US5 | US14 20-23, US5 14 | 38.5-41.5 | 80-86 | the parts 34-37 less `aimed` and PUSH moved, 0.8; the here hold 5.3 (TrackControl's status and `SessionTrackHere` 1.2 at ×1.4, `Pointing`'s Track 0.4, HERE with its `target` 0.9, US5-S8 with its off render 2.8) |
   | US7 | US7 13.5, US16 15.5 | 29.5 | 61 | the parts 29; `observeTarget.ts`'s imports 0.3 |
   | US8 | US8 13.5, US17 17 | 30.5 | 64 | the parts |
   | US6 | US6 16.5, US15 17 | 34 | 71 | the parts 33.5 less TRACKING moved, 0.8; `TurnTilt.tsx` in place of an export about even; `Pointing`'s `readout={false}` 0.2; US6-S5's upload render 1.1 |
   | US9 | US9 11 | 11 | 23 | as drafted |
   | US18 | US18 20.5-22, US19 11 | 32-33.5 | 66-70 | the parts; `FieldLine` hidden while the mount slews and US18-S8's check 0.5 |
   | US10 | US10 12 | 12 | 25 | as drafted |
   | US11 | US11 15.5 | 16.5 | 34 | the phone checks at 448 by 838, 390 by 844 and 412 by 915 with `Layers` 1 |
   | US12 | US12 17 | 17 | 35 | drafted 13 KB × 1.39 (063's docs stories measured 16.7 to 19) |

   US5 is the largest, at 80-86 % of the line; every story is under it. Stories that write one
   component were merged (the old pairs above); stories in different lanes were not, so the
   graph keeps its width. US1 edits the browser tests whose subject, the stored frame, moves to
   Testing with their helper, before US5 stops `/` restoring it; each passes at both tips
   (trap 4).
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
   US3/US1 and 063's reviews). An earlier story's test file is an existing test: no story
   writes a test file an earlier story of 069 created, and each adds its own.
   `src/test/observe.ts` and `e2e/observe.ts` are shared fixture modules: a later story adds
   exports to them, lists them in its `writes`, and changes no export already there. The
   queries each story's tests make, and why no later story changes what they find:
   (a) **US1** (at `/tools`): the region `Testing` (exact), the headings `Tools` (1), `Testing`
   (2), `Sample frames`, `Orion` and `No match` (3) inside it, its buttons by exact name, the
   image `Chart of orion2.jpg …` and the group `Show on the chart` inside it, the dialog
   `Choose a frame` by name, the alert inside it, `POST /api/solve` by URL and its form, and
   "no heading `Orion` outside the region": US3 removes App's picker (closed dialogs are not
   exposed, so the name finds Testing's either way); US2's dots add circles only; US1 adds the
   restore, which US1's scenarios do not trigger (no `finder.frame`); no later story puts a
   chart or an `Orion` heading on Tools.
   (b) **US2**: `circle.dot`, `.mark-matched`, `.mark-expected` and `[data-star]` counted
   inside the figure; the image `Chart of Live frame 42 …` (exact); no survey button or
   heading: later stories keep the image's name and hide the chart only while a GoTo slews
   (US18), which K never does.
   (c) **US3**: in `main` the heading `Observe` (level 1), the waiting text and the link `Open
   Start`; with a target, the waiting text and `Open Start` after the region whose name
   begins `Target` and no heading `Observe`; no `footer` in `main`; no `Chart a frame`, `Chart
   the Orion sample` or `Open your own frame`; `Open Start`'s push to `/start` and the heading
   `Start`: US3 removes only the chip and App's picker (the dialog is closed in US3's
   renders); US5 moves the heading inside the region `Pointing`, still in `main` and still
   the one `Observe` heading; US7 renames the target region `Target M42`, still beginning
   `Target`, and gives it the page's one level-1 heading; no later story adds a link `Open
   Start`, a footer or an `Observe` heading with a target.
   (c2) **US3**: in the banner, at `/`, `/start`, `/settings`, `/tools` and `/imaging`,
   `Choose target` and no `Frames` or `Live frame…` (after live(K) is emitted at `/`): no
   later story adds a frame chip; the activity banner (US10) is a region outside the top
   bar's `header`.
   (d) **US1** (at `/tools`): a request `POST /api/solve` (one or more: App's own restore also
   solves there until US5) and the heading `Orion` (3) in the region `Testing`: US5 removes
   App's restore and leaves Testing's; no later story changes Testing.
   (d2) **US5**: no `POST /api/solve` at `/`; the waiting text; no image `Chart of` before a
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
   and for K no level-2 heading and no text beginning `turn `: US6 adds to More the turn and
   tilt and Track's readout, which hold no heading and which K (no target, no Track) draws
   neither of; US7 to US12 add nothing else inside More.
   (f2) **US6**: in the region `More` the turn and tilt text and the readout's terms and
   values, in the region `Track` no readout term, and after 6 s no text beginning `turn ` in
   More: US7 takes the turn words away only for an `upload` pointing (US6's is live); no
   later story puts a readout term in `Track` or the turn words elsewhere.
   (g) **US7**: the region `Target M42` (exact), its heading, texts it holds (`contains`,
   never the region's whole text), no `[data-push]` once stale, the `<time>` elements by
   `dateTime` (one for NEVER), `Set your site`'s `href` and push, `Loading guidance…` and no
   `Pointable now`: US7 changes only the fresh `pointable` status, which none of US7's
   renders holds; US8 adds buttons, Track (with no `<time>` or `[data-push]`) and the
   MCP note; US18 adds the card and the progress line only with Observe's GoTo, which `aimed`
   has not; More and the banner sit outside the region.
   (g2) **US7**: the region `Target M42` (exact), its heading before `[data-push]`,
   `[data-push]`'s exact text and its absence for ON, BARE and an `upload` pointing, the
   away-and-age line, `On target · 14″`, no text matching `On target ·` without a separation,
   `Waiting for a live solve.`, no region `Pointing`, and in More no text beginning `turn `
   for an `upload` pointing: US8 adds buttons, Track and the MCP note, none holding
   `[data-push]` or `On target`; US18's progress line, which may read `On target ·`, shows only
   with Observe's GoTo, which `aimed` has not.
   (h) **US8**: inside the region `Target M42` the button `GoTo M42` by exact name (enabled,
   or disabled and described by the refusal), `or push the tube there`, the Track-is-on line,
   the region `Track` and its switch before `GoTo M42`, no `GoTo again`, and `POST /api/goto`
   by URL: US8 adds `Nudge` and `Next target` to the row and changes neither `GoTo M42` nor
   Track; US18's card and `GoTo again` show only with Observe's GoTo (no `goto` in US8's
   sessions); the banner shows nothing (the rig answers `{"activity":[]}`).
   (h2) **US8**: buttons by exact name inside the region `Target M42` (`Nudge` and its
   `aria-expanded`, `Next target`, `GoTo M42`, `Recenter M42` inside `Track`), the region
   `Track` before `Nudge` and before the region `Nudge`, Track's status by role and text, the
   region `Nudge` and its four buttons, the rows' buttons by exact name inside their list
   items, "no button whose name begins `GoTo`" with no mount, `Search every target` after the
   rows, the dialog `Choose a target`, and requests by URL and their order: US18's card and
   `GoTo again` show only with Observe's GoTo (no `goto` in US8's sessions); the banner shows
   nothing.
   (i) **US9**: the Rust test's `GET /api/session` reads (`goto` and its `target_id`) and
   `model_docs.rs`'s README sentence: no later story changes the server or the README.
   (i2) **US18**: the region `GoTo` within the target region, the list `GoTo steps` by name,
   `aria-current`, the status by role and text inside the region `GoTo` (or the target region
   once done, where no Track status shows in its sessions), `… to go`, `Counted pointing: …`
   and `Going to …`, `GoTo again`, `GoTo Saturn`, `GoTo M42` disabled during a second sync, no
   region `GoTo` for a second sync or another target's finished GoTo, and `POST /api/goto`:
   US18 adds `Cancel GoTo` and the list `GoTo corrections`, names none of US18's queries
   uses, and hides the chart while slewing, which US18 does not read; US10 to US12 change none.
   (i3) **US18**: `Cancel GoTo` and its `POST /api/stop` and `GET /api/session`, the list `GoTo
   corrections` and its items, the slewing line, the chart's absence while slewing and its
   presence during a second sync: US10 to US12 change none.
   (j) **US10**: the region `MCP activity`, its words, `Watch` and `Close`, requests to
   `/api/activity` by URL, the path, the headings `Imaging` and `Start`: US11 and US12 change
   none.
   (j2) **US11**: the regions `Target M42`, `Track` and `Pointing`, the image whose name
   begins `Chart of`, the button `Layers`, the navigation `Pages`, `More`, `MCP
   activity`, the heading `What to look at next` and `Like M42: other diffuse nebulae` and the
   rows' buttons; the `/api/similar` response: US12 changes none.
   (k) **063's queries at `/` with a kind** (`frame-pages.spec.ts` 063 US19-S1 and 063
   US19-S2 and `PageBar.test.tsx` 063 US2-S3 as approval 4 edits them, `frame-status.spec.ts`
   063 US6-S3 and 063 US6-S4, `frame-panel.spec.ts` 063 US12-S2, `frame-fresh.spec.ts` 063
   US13-S8, 063 US6-S1 and 063 US6-S2, and 063 US11-S1 as approval 4 edits it): the bar, the status bar, the panel, `Choose target`, the
   dialog `Choose a target`, `aria-current` and fitting: 069 removes from the banner only
   `Frames` (US3) and adds the region `MCP activity` outside it, and adds nothing those
   queries also find: `Open Start` is no link `Start` (063 reads its page links inside `Pages`
   or `Start's foot`), the rows' `Choose <id>` is no `Choose target`, Observe keeps one
   level-1 heading and no `status` at rest, and Testing on Tools names none of Tools' regions.
   `frame-pages.spec.ts`'s shared `open` helper waited at `/` for the heading `Chart a frame`,
   which US3 removes: US3 edits that branch to wait for `Pages`' link `Observe` with
   `aria-current` `page` (approval 4), which every story keeps at `/`, for 063 US19-S1 to S3,
   and PageBar 063 US2-S3's `Observe` row reads the waiting line; and the rest of it (`Choose target`, the dialog `Choose a target` and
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
   Testing's own buttons at `/tools`; US3's press no chip; US3-S4 then asserts it gone, a
   new story's own test); US1 to US1, the last sample still restored at `/` (none of their
   scenarios stores `finder.frame` but US1-S5, which renders `/tools`; US5-S5 then asserts
   the opposite at `/`, a new story's own test); US1, App's restore and Testing's both solving the stored sample at `/tools` (US1-S5
   asserts a request `POST /api/solve`, not their number, and the heading in `Testing`, which
   App's restore never draws on Tools; US5 leaves Testing's alone). US1 edits the browser
   tests of approval 5 whose subject, the stored frame, moves to Testing with their helper
   `open`, before US5's change breaks them at `/`: each reads Testing at `/tools`, so it
   passes at US1's tip, where both restores run, and at US5's, where only Testing's does;
   the offline test reads `/` and `/tools` both and passes at both tips. US5 to US6, the
   chart header after today's target block (US5's scenarios read no chart header with a
   target); US5 to US7, today's target block (US5 and US6 name no target region; US6-S1 reads
   More and the document's one heading `Orion`, which US7's `M42 · …` leaves one); US6 to US6, the turn and tilt still in the target block and Track still
   drawing its readout (US6's scenarios read no turn words but with K, which has none at
   either tip, and no readout); US7 to US7, a `pointable` status in today's words less the
   turn and tilt (US7's renders hold no fresh `pointable` guidance: S1's is stale, S2's are
   not pointable, S3's is loading); US7, today's GoTo, Track and Nudge in the target line
   (US7's scenarios press none); US8 to US8, today's Nudge block always drawn and no `Next
   target` (US8's scenarios read neither); US8, GoToControl's progress line (US8's sessions
   have no `goto`). US8 draws `GoTo <name>` alone, whatever `goto` holds; `GoTo again`
   arrives with FR-022 in US18, whose rule names Observe's GoTo, so approval 9's GoToControl
   rows (recorded `done` progress naming no target) read `GoTo <name>` at US8 and at US18
   alike. US18 to US18, the card with no `Cancel GoTo` and no list `GoTo corrections`, and
   the chart drawn while the mount slews (US18's scenarios read none of the three). *Check:*
   no scenario's Given holds what a later story changes.
5. **Every rig and fixture fact stated and true.** The rig answers what spec.md's definitions
   say and nothing else: `PUT /api/session` answers the session as it stands, so a row's GoTo
   leaves M42 the target (US8-S7 asserts the requests, not a new target); every write but that
   `PUT` answers `200` `{}` unless the scenario's `answers` say otherwise (`POST /api/solve`
   among them, which US1's, US1's and US5's scenarios answer); `/api/activity` answers
   `{"activity":[]}` and `/api/samples` `[]` unless answered. A live report carries the
   session's guidance, because a live pointing newer than the session's (`pointing_seq` 8
   against aimed's `seq` 7) replaces the session's guidance
   (`crates/finder/web/src/useLive.ts:44-57`); US18-S2 and US18-S7 emit live(DONE) for that reason. K's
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
   `crates/finder/web/e2e/console.spec.ts:85-101`; every new element uses the page's colour
   tokens.
9. **Fake timers with `<App />`.** `useSession` polls every 500 ms with a mount
   (`crates/finder/web/src/useSession.ts:65`), and 063's setup and status reads and 069's
   activity read every 5 s: assertions count requests by URL only.
10. **Times by their `dateTime`**, never by the formatted text, which follows the test's time
    zone.
11. **The phone's first screen** (063's lesson, 063 US6). With 063's 2rem status bar and
    3.5rem fixed page bar, the owner's phone (448 by 838 in Chrome) keeps about 782 px above
    the bar; Observe with a target spends, by today's classes, about 88 px on the top bar and
    status bar, about 330 px on the target region (heading on two lines, kind line, push
    words, Track, the actions row on two lines) and about 312 px on a 4:3 chart's image (the
    simulate console's 1456 by 1088 frame), about 730 px in all; below 40rem the legend sits
    behind `Layers` inside the image (063 FR-049) and adds nothing, and the chart header's trim
    (063 FR-048) holds in More and in Testing. With no target, about 550 px (the region
    `Pointing`, the image). At 390 by 844 (about 788 px above the bar, a 358 px column) the
    4:3 image is about 268 px and the target region, with the kind line on one more line,
    about 354 px, about 710 px in all; at 412 by 915 (about 859 px, a 380 px column) about
    284 px and 340 px, about 712 px. Both widths are below 40rem, so `Layers` and the trim hold
    there too, and both keep more room than 448 by 838: the narrower column shortens the image
    by more than a wrapped line adds. These are estimates from the classes, not measured.
    *Check:* US11-S1 and US11-S6 measure it at 448 by 838, as 063 US6-S5 measures the phone,
    and at 390 by 844 and 412 by 915, as `crates/finder/web/e2e/session.spec.ts:73-113`
    measures the old view's first screen at both today.
12. **The words keep 063's.** *Check:* US12 leaves 063's FR-036 headings and phrases
    (`frameWords.test.ts`, 063 US8), its 063 FR-047 nine placings with none of their six old
    phrases (`designPlaces.test.ts`, 063 US25; the Guidance block section keeps `` links to
    `/start` ``), keeps the night-picture sentence, and leaves the design entries 063's
    `designFile.test.ts` (063 US15) and `frameWords.test.ts` read (FR-044's five, its four
    components, `Top Bar`'s `site chip while no session kind is set`) as they are.
13. **No timing, place or host in committed text.**

## Risks

- **The first screen** (trap 11, about 730 of 782 px, the legend behind `Layers`): if US11's build
  finds the image under the page bar at 448 by 838, 390 by 844 or 412 by 915, the story escalates and the seat takes it
  to the owner; the smallest change is Track's line after the chart (o-on-target draws it above).
- **The server change** (US9, FR-030) is the chain's only one: a field the page reads and a
  clear on a change of target. A client that read a finished GoTo after changing the target
  now reads none; no test or tool does (approval 11). A second sync's progress is never
  cleared, so Start's message stays. One narrow race is left: Track armed for a GoTo polls
  its progress every 50 ms (`crates/finder/src/session.rs:1275-1300`) and waits on while it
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
  console's start; neither is measured here. US11's build confirms both; if Track does not
  centre M42 within 120 s, the story escalates.
- **The corrections' log** (US18) is the page's: a reload starts it from the read it meets, and a GoTo
  whose error repeats a value lists it once. The card itself survives a reload (the server
  keeps a finished progress until the next GoTo or a change of target; US9, US18).
- **The largest stories** (trap 1): US5 at 80-86 % of the 64 KiB line, and US1, US3 and US6
  at 71-74 %, are estimates, with no probe to measure them (the owner's rule of 2026-12-04);
  a story whose diff the judge finds over the line is a spec defect for the refinement-gaps
  log, and the seat cuts it.
- **Side-by-side collisions** (§ Work Graph): 18 pairs build in parallel and share a file,
  most of them `App.tsx` (US6 and US18 at neighbouring lines of the field line's block); each edit is local to its own block (tasks.md rules), and a
  collision is settled by the free rebase or one rerun (Ergane D-086). The seat measures the
  reruns when 069 lands.
- **One more request every 5 s per window** for the activity, on every page.
- **The steady dots' size** (decision 2) is the boards'; the field night judges it.
- **Two `On target` lines once a GoTo is done**: the status (the live separation) and the
  progress line (the GoTo's last error), as the console words them today; 064 rewords.

## Refinement Record

Drafted on 2026-12-02 by the plate-solver operator seat's spec agent against `main` at
92ec58a4; folded with the owner's answers and five cynical reviews through 2026-12-04 (spec.md
§ Clarifications). Re-anchored on 2026-12-05 against `main` at 85ec36a1, where 062, 063 (all
26 stories) and 072 have landed and #525 has taken the page's build out of git; nothing built
or run (§ What was read). Writes come from the task text; no story writes
`crates/finder/web/dist`. Each existing file a story writes names, once, on its first 069
writer in the graph's order, the spec story that last changed it on `main`, read from
`git log` at 85ec36a1 (where a commit outside any spec changed it since, the reason says so).
063's test files that 069 edits now exist and have their test entries. Stories that build
side by side and write one file carry one `disposition: concurrent` entry for the pair, on
the later of the two, with the reason their edits stay apart; spec.md § Work Graph declares
the matching `concurrent_with` both ways. The merged stories (2026-12-05) keep the lower key:
US4 into US1, US13 into US3, US14 into US5, US15 into US6, US16 into US7, US17 into US8, US19
into US18, each test entry's scenario renumbered (spec.md § Clarifications, Session
2026-12-05). The fan-out's narrow review, folded the same day, moved console.spec's
device-frame test to US1, added the edges US5 → US18, US9 → US11 and US11 → US12, and dropped
four repeated scenarios, their test entries now citing the twin each repeated.

```yaml
version: 1
reviewed_revision: 85ec36a140399eb2bae64a7a4fb987d64dec67ba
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
      - path: crates/finder/web/src/components/TestingRestore.test.tsx
        status: new
        disposition: add
        assertion: "K at /tools with finder.frame orion2.jpg: POST /api/solve sent and heading 3 Orion in region Testing"
        decision: "spec.md:US1-S5"
      - path: crates/finder/web/e2e/console.spec.ts
        status: existing
        disposition: replace
        assertion: "open loads /tools, dropping 063's press of the bar's Observe, so the phone (retitled: Testing, scrolled to, shows what is in the sample and the whole chart with its Layers button), night, offline and no-match tests chart the frame in region Testing (the phone test scrolls region Orion to the top first; the offline test first loads /, presses Pages' Observe and waits for / and for that link with aria-current page); the wide-margins test is removed (its checks are US11-S3's); each passes at US1's tip and at US5's"
        decision: "spec.md:US1-S6"
      - path: crates/finder/web/e2e/console.spec.ts
        status: existing
        disposition: replace
        assertion: "the device-frame test: open (now /tools, no frame, no press of the bar's Observe), Open your own frame in region Testing, the file set through the open dialog Choose a frame's input (App's closed picker holds a second input until US3), Taurus and M45 in the region"
        decision: "spec.md:US1-S6"
      - path: crates/finder/web/e2e/night-legibility.spec.ts
        status: existing
        disposition: replace
        assertion: "its helper loads /tools, dropping 063's press of the bar's Observe, and charts orion2.jpg in region Testing; the four tests' checks as they were"
        decision: "spec.md:US1-S6"
      - path: crates/finder/web/e2e/observe-phone.spec.ts
        status: existing
        disposition: replace
        assertion: "063 US6-S5 and US6-S6 open /tools with jan1_g90_e100ms.jpg stored (no press of the bar's Observe) and wait for stars matched in region Testing; S5 scrolls region Taurus to the viewport's top and reads the card, the image and Layers above Pages, Layers inside the image, no Field, roll or Solved in, stars matched and RMS, the group hidden, the page fitting; S6's menu, Escape, night and 1440 by 900 checks as they are, its reload at /tools"
        decision: "spec.md:US1-S6"
    preserved_behavior:
      - "Tools' header, Align the finder camera and Focus a camera are as they were, in that order"
      - "the top bar's frame chip and App's picker still work at / until US3"
      - "App's error note is the moved ErrorNote, the same words (App imports it until US5)"
      - "App does not change: until US5 it still restores the last sample at load on every path, at /tools drawing nothing of it"
      - "063's observe-phone.spec.ts keeps its card, 4:3 chart, Layers and menu checks, read on Testing (063 FR-048, FR-049)"
    checks:
      development:
        - "npm test -- TestingSection TestingRestore ToolsPage FocusToolPage ChartHeader FramePicker App"
        - "npx playwright test --project=default e2e/console.spec.ts e2e/night-legibility.spec.ts e2e/observe-phone.spec.ts"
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
      - crates/finder/web/src/components/TestingRestore.test.tsx
      - crates/finder/web/e2e/console.spec.ts
      - crates/finder/web/e2e/night-legibility.spec.ts
      - crates/finder/web/e2e/observe-phone.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/e2e/console.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US6
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US6 last changed it (33949ac8)"
      - path: crates/finder/web/e2e/night-legibility.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US13
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US13 last changed it (5e1bf45c)"
      - path: crates/finder/web/e2e/observe-phone.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US6
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US6 last changed it (33949ac8)"
      - path: crates/finder/web/src/App.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US26
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US26 last changed it (454baad1)"
      - path: crates/finder/web/src/components/ChartHeader.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US6
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US6 last changed it (33949ac8)"
      - path: crates/finder/web/src/components/ToolsPage.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US24
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US24 last changed it (16f07368)"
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
      - path: crates/finder/README.md
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US1
        disposition: merge_order
        reason: "069 depends_on_landed 072, whose US1 last changed it (129d24b1); #525 (e468f856) touched it since, outside any spec"
      - path: crates/finder/src/api.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US3
        disposition: merge_order
        reason: "069 depends_on_landed 072, whose US3 last changed it (99aa8f92); #525 (e468f856) touched it since, outside any spec"
      - path: crates/finder/src/goto.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "069 depends_on_landed 067, whose US4 last changed it (42e241af)"
      - path: crates/finder/tests/console/model_docs.rs
        other_spec: 053-second-sync-fits-base-tilt
        other_story: US3
        disposition: merge_order
        reason: "069 depends_on_landed 053, whose US3 last changed it (ff5aa07f)"
      - path: crates/finder/tests/motion/goto/mod.rs
        other_spec: 067-goto-lands-where-it-measures
        other_story: US4
        disposition: merge_order
        reason: "069 depends_on_landed 067, whose US4 last changed it (42e241af)"
      - path: crates/finder/web/src/api.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US22
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US22 last changed it (c8a4f45b)"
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
      - crates/finder/web/src/components/SteadyChart.test.tsx
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/Chart.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US6
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US6 last changed it (33949ac8)"
      - path: crates/finder/web/src/index.css
        other_spec: 063-console-pages-share-a-frame
        other_story: US6
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US6 last changed it (33949ac8); #525 (e468f856) touched it since, outside any spec"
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
      - path: crates/finder/web/src/components/NoFrameChip.test.tsx
        status: new
        disposition: add
        assertion: "K at /, /start, /settings, /tools and /imaging: the banner holds Choose target and no button Frames or beginning Live frame"
        decision: "spec.md:US3-S4"
      - path: crates/finder/web/src/App.calm.test.tsx
        status: existing
        disposition: replace
        assertion: "with serve as 063's US18 leaves it (/api/setup V), the two upload rows pick the frame in region Testing at /tools after three live sightings at /, mark and named-stars checks read there; the next live report, emitted at /tools, leaves Testing's chart of frame.jpg or orion2.jpg with the star unseen, and / then shows Chart of Live frame 142"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/App.live.test.tsx
        status: existing
        disposition: replace
        assertion: "with serve as 063's US18 leaves it, the preference case picks Virgo in region Testing at /tools; heading 3 Virgo stays there after the older and the newer live report; / then shows Chart of Live frame 43; renamed: a live solve never replaces Testing's chart, and / keeps the live chart"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        status: existing
        disposition: replace
        assertion: "with serve as 063's US9 leaves it, the frame sheet opens from Testing's Open your own frame at /tools; the dialog and Stop's checks as they were"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/ToolsPage.test.tsx
        status: existing
        disposition: replace
        assertion: "a frame picked on Tools in region Testing charts there: path /tools, heading 3 Orion in the region (063's FR-038 push withdrawn)"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/e2e/console.spec.ts
        status: existing
        disposition: replace
        assertion: "the night test opens the picker from Testing after page.goto(/tools); its night checks as they were"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/McpNote.test.tsx
        status: existing
        disposition: preserve
        assertion: "the MCP note in the top bar and the target block, one Stop, at / and /settings (unchanged)"
        decision: "spec.md:FR-006"
      - path: crates/finder/web/src/components/FreshTab.test.tsx
        status: existing
        disposition: replace
        assertion: "063 US13: its observe() helper and 063 US13-S4's / row read main holding Waiting for the finder camera's first live solve. where they read heading 1 Chart a frame; its start() helper's negative reads no such text"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/PagePaths.test.tsx
        status: existing
        disposition: replace
        assertion: "063 US9-S2's rows that read heading Chart a frame read main holding the waiting line"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/PageFirstRead.test.tsx
        status: existing
        disposition: replace
        assertion: "063 US18-S1 and 063 US18-S2 read the waiting line where they read Chart a frame, and its negative reads no waiting line; 063 US18-S3 (a frame picked from the chip on Start pushes /) removed with 063 FR-038"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/SettingsPage.test.tsx
        status: existing
        disposition: replace
        assertion: "063 US7-S2 reads main holding the waiting line at load and after Back to console where it read Chart a frame"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/SiteOnStart.test.tsx
        status: existing
        disposition: replace
        assertion: "063 US11-S1's two rows: the banner holds Choose target and no button Frames"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/PageBar.test.tsx
        status: existing
        disposition: replace
        assertion: "063 US2-S3's Observe row reads main holding the waiting line where it read heading 1 Chart a frame; the other rows, pushes, paths and marked link as they are"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/e2e/frame-pages.spec.ts
        status: existing
        disposition: replace
        assertion: "063 US19's open helper: its / branch waits for Pages' link Observe with aria-current page where it waited for heading 1 Chart a frame; 063 US19-S1, S2 and S3 otherwise as they are"
        decision: "spec.md:US3-S3"
    preserved_behavior:
      - "the top bar keeps Finder home, Choose target, Settings, the page bar, Stop and Night"
      - "until US5 the last sample is still restored at /, with no picker there"
      - "063's other tests at / with a kind (the frame-status, frame-panel and frame-fresh specs, StatusBar 063 US6-S1 and 063 US6-S2) pass unchanged; FreshTab, PagePaths, PageFirstRead, SettingsPage, PageBar 063 US2-S3 and frame-pages.spec's open helper are edited as approval 4 gives them"
    checks:
      development:
        - "npm test -- ObserveWaiting NoFrameChip App StopButton ToolsPage PagePaths PageFirstRead SettingsPage FreshTab SiteOnStart PageBar McpNote MountSkyBanner"
        - "npx playwright test --project=default e2e/console.spec.ts e2e/live-off.spec.ts"
        - "npx playwright test --project=setup e2e/frame-pages.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/TopBar.tsx
      - crates/finder/web/src/components/ObserveWaiting.test.tsx
      - crates/finder/web/src/components/NoFrameChip.test.tsx
      - crates/finder/web/src/App.test.tsx
      - crates/finder/web/src/App.calm.test.tsx
      - crates/finder/web/src/App.live.test.tsx
      - crates/finder/web/src/components/StopButton.test.tsx
      - crates/finder/web/src/components/ToolsPage.test.tsx
      - crates/finder/web/src/components/PagePaths.test.tsx
      - crates/finder/web/src/components/PageFirstRead.test.tsx
      - crates/finder/web/src/components/SettingsPage.test.tsx
      - crates/finder/web/src/components/FreshTab.test.tsx
      - crates/finder/web/src/components/SiteOnStart.test.tsx
      - crates/finder/web/src/components/PageBar.test.tsx
      - crates/finder/web/e2e/console.spec.ts
      - crates/finder/web/e2e/live-off.spec.ts
      - crates/finder/web/e2e/frame-pages.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/e2e/frame-pages.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US19
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US19 last changed it (96365542)"
      - path: crates/finder/web/e2e/live-off.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US13
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US13 last changed it (5e1bf45c)"
      - path: crates/finder/web/src/App.calm.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US18 last changed it (ddf3cecd)"
      - path: crates/finder/web/src/App.live.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US18 last changed it (ddf3cecd)"
      - path: crates/finder/web/src/App.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US9 last changed it (c8c3f476)"
      - path: crates/finder/web/src/components/FreshTab.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US13
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US13 last changed it (5e1bf45c)"
      - path: crates/finder/web/src/components/PageBar.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US2
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US2 last changed it (9c1971bf)"
      - path: crates/finder/web/src/components/PageFirstRead.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US18 last changed it (ddf3cecd)"
      - path: crates/finder/web/src/components/PagePaths.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US9 last changed it (c8c3f476)"
      - path: crates/finder/web/src/components/SettingsPage.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 last changed it (5d75462e)"
      - path: crates/finder/web/src/components/SiteOnStart.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US11
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US11 last changed it (f85fcd99)"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US26
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US26 last changed it (454baad1)"
      - path: crates/finder/web/src/components/ToolsPage.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 last changed it (5d75462e)"
      - path: crates/finder/web/src/components/TopBar.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 last changed it (5d75462e)"
      - path: crates/finder/web/e2e/console.spec.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US2
        disposition: concurrent
        reason: "US3 edits the night test's picker step and US2 edits the offline test, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US2
        disposition: concurrent
        reason: "US3 removes the first-run card, footer, health read and picker and adds the waiting block and US2 removes the survey's import and element, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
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
      - path: crates/finder/web/src/components/ObservePush.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH): region Target M42 (exact) holds heading 1 M42, Great Orion Nebula; Nebula with cluster, Pointable now; [data-push] right 2.7 degrees, down 1.4 degrees; 5.5 degrees away, pointing 1 s ago; heading before [data-push]; no region Pointing"
        decision: "spec.md:US7-S5"
      - path: crates/finder/web/src/components/ObservePush.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON): On target, 14 arcsec and no [data-push]; ON less separation_deg: On target and no text matching On target followed by a dot"
        decision: "spec.md:US7-S6"
      - path: crates/finder/web/src/components/ObservePush.test.tsx
        status: new
        disposition: add
        assertion: "BARE: Waiting for a live solve. and no [data-push] in region Target M42"
        decision: "spec.md:US7-S7"
      - path: crates/finder/web/src/components/ObservePush.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) and aimed(ON) with an upload pointing: in region Target M42 Waiting for a live solve., no [data-push], no text beginning On target and no text beginning turn"
        decision: "spec.md:US7-S8"
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "pointing 2 min ago in lower case; Waiting for a live solve. where Solve a frame was"
        decision: "spec.md:US7-S4"
      - path: crates/finder/web/src/components/GuidancePush.test.tsx
        status: existing
        disposition: replace
        assertion: "both axes rounding to zero read On target, and one axis at zero keeps right 0.0 and up 2.0; [data-away] reads 2.8 degrees away, pointing 2 min ago, and with no separation the line reads pointing 2 min ago with no [data-away]; the order list is push, that line, then the turn and tilt line (until US6); the last check of the no-directions case reads 2.8 degrees away, pointing 2 min ago (:105)"
        decision: "spec.md:US7-S4"
    preserved_behavior:
      - "the push rounding, the age wording and the event times as before"
      - "the turn and tilt line stays in the target line, under the upload rule, until US6"
    checks:
      development:
        - "npm test -- ObserveTarget ObservePush GuidanceBlock GuidancePush McpNote MountSkyBanner App.live App.target"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/test/observeTarget.ts
      - crates/finder/web/src/components/ObserveTarget.test.tsx
      - crates/finder/web/src/components/ObservePush.test.tsx
      - crates/finder/web/src/components/GuidanceBlock.test.tsx
      - crates/finder/web/src/components/GuidancePush.test.tsx
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US11
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US11 last changed it (f85fcd99)"
      - path: crates/finder/web/src/components/GuidanceBlock.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US11
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US11 last changed it (f85fcd99)"
      - path: crates/finder/web/src/components/GuidancePush.test.tsx
        other_spec: 022-altaz-guidance
        other_story: US1
        disposition: merge_order
        reason: "069 depends_on_landed 022, whose US1 last changed it (9e23cb1f)"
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
      - crates/finder/web/src/test/observeActivity.ts
      - crates/finder/web/src/components/ActivityBanner.test.tsx
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US9
        disposition: concurrent
        reason: "US10 adds ActivityEntry and getActivity beside the session's reads and US9 adds the GoTo and mount types beside theirs, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US2
        disposition: concurrent
        reason: "US10 adds the activity hook and the banner after MountSkyBanner and US2 removes the survey's import and element, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US3
        disposition: concurrent
        reason: "US10 adds the activity hook and the banner after MountSkyBanner and US3 removes the first-run card, footer, health read and picker and adds the waiting block, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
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
      - path: crates/finder/web/src/components/ObserveLive.test.tsx
        status: new
        disposition: add
        assertion: "K at / with finder.frame orion2.jpg: no POST /api/solve after 1 s; heading 1 Observe and the waiting line; no image beginning Chart of"
        decision: "spec.md:US5-S5"
      - path: crates/finder/web/src/components/ObserveLive.test.tsx
        status: new
        disposition: add
        assertion: "live(K) then unsolved: image Chart of Live frame 42 after the first; after the second image Chart of Live frame 43 with the solution drawn on it and no image Frame Live frame 43 (the solve held, named by the newest frame); no button beginning Try again, no That frame did not go through."
        decision: "spec.md:US5-S6"
      - path: crates/finder/web/src/App.test.tsx
        status: existing
        disposition: replace
        assertion: "the restore test opens /tools: heading Orion, roster, chart, In the field and the named stars in order inside region Testing; its What to look at next check leaves it (the rows' place is App.target's order, approval 7)"
        decision: "spec.md:US5-S7"
      - path: crates/finder/web/src/components/SetupPage.test.tsx
        status: existing
        disposition: replace
        assertion: "the shared 30 degree minimum test emits ORION2 live with a connected scope node where it restored a sample; its checks as they were"
        decision: "spec.md:US5-S7"
      - path: crates/finder/web/src/App.target.test.tsx
        status: existing
        disposition: replace
        assertion: "both cases emit ORION2 live with a connected scope node where they restored a sample; their checks as they were"
        decision: "spec.md:US5-S7"
      - path: crates/finder/web/e2e/session.spec.ts
        status: existing
        disposition: replace
        assertion: "the first-screen and night tests are removed (US11-S1, US11-S2); the site test's laptop loads /, presses Pages' Observe, waits for / and the waiting line, keeps finder.site and 063's Start readback; its ranking checks move to US11-S5; unused helpers and imports go"
        decision: "spec.md:US5-S7"
      - path: crates/finder/web/src/components/ObservePointing.test.tsx
        status: new
        disposition: add
        assertion: "K plus track HERE (its target the place here) with live: region Pointing holds region Track, its switch Track checked and Tracking 05h 36m 24s −03° 36′ 00″ · Orion, no region beginning Target; K alone: no region Track; HERE with wanted false and state off: no region Track"
        decision: "spec.md:US5-S8"
      - path: crates/finder/web/src/components/SiteOnStart.test.tsx
        status: existing
        disposition: replace
        assertion: "063 US11-S5's unpaired session gains K's connected node, EventSource stubbed and ORION2 emitted as a live report where finder.frame was stored; V and Set your site as they are"
        decision: "spec.md:US5-S7"
    preserved_behavior:
      - "with a target the chart header still follows the target block until US6"
      - "the live chart's calm hold and its hold through two unsolved frames are as before"
      - "Testing restores and charts the last sample at /tools as US1 does, now its one solve there"
      - "console.spec's and night-legibility's tests, edited in US1, pass unchanged"
      - "until US6 Track's control draws its readout, in Pointing as in the target line"
    checks:
      development:
        - "npm test -- ObservePointing ObserveLive ObserveWaiting TestingRestore TestingSection App SetupPage SiteOnStart FieldList TrackControl"
        - "npx playwright test --project=default"
        - "npx playwright test --project=session"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/Pointing.tsx
      - crates/finder/web/src/components/TrackControl.tsx
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/test/observeLive.ts
      - crates/finder/web/src/components/ObserveLive.test.tsx
      - crates/finder/web/src/components/ObservePointing.test.tsx
      - crates/finder/web/src/App.test.tsx
      - crates/finder/web/src/components/SetupPage.test.tsx
      - crates/finder/web/src/App.target.test.tsx
      - crates/finder/web/src/components/SiteOnStart.test.tsx
      - crates/finder/web/e2e/session.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/e2e/session.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 last changed it (5d75462e)"
      - path: crates/finder/web/src/App.target.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US18 last changed it (ddf3cecd)"
      - path: crates/finder/web/src/components/SetupPage.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 last changed it (5d75462e)"
      - path: crates/finder/web/src/components/TrackControl.tsx
        other_spec: 038-track-follows-a-push
        other_story: US3
        disposition: merge_order
        reason: "069 depends_on_landed 038, whose US3 last changed it (1c2b427b)"
      - path: crates/finder/web/src/api.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US9
        disposition: concurrent
        reason: "US5 adds SessionTrackHere beside SessionTrack and US9 adds the GoTo and mount types beside theirs, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US2
        disposition: concurrent
        reason: "US5 removes the solve state and adds Pointing and the line after the chart and US2 removes the survey's import and element, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US10
        disposition: concurrent
        reason: "US5 removes the solve state and adds Pointing and the line after the chart and US10 adds the activity hook and the banner after MountSkyBanner, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/api.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US10
        disposition: concurrent
        reason: "US5 adds SessionTrackHere beside SessionTrack and US10 adds ActivityEntry and getActivity beside the session's reads, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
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
      - path: crates/finder/web/src/components/ObserveNext.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH): within region Target M42 the button Nudge with aria-expanded false and no button Next target"
        decision: "spec.md:US8-S4"
      - path: crates/finder/web/src/components/ObserveNext.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON) with TRACKING: Nudge, Next target and GoTo M42, no GoTo again, no or push the tube there, status Tracking M42 in region Track before Nudge; Nudge opens region Nudge with its four arrows after region Track, and closes it; GoTo M42 sends POST /api/goto; Next target opens the dialog Choose a target"
        decision: "spec.md:US8-S5"
      - path: crates/finder/web/src/components/ObserveNext.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON) with PUSHED: Recenter M42 in region Track and no button Nudge in the target region"
        decision: "spec.md:US8-S6"
      - path: crates/finder/web/src/components/ObserveNext.test.tsx
        status: new
        disposition: add
        assertion: "aimed(ON) with live: rows GoTo M78, Choose M8, Choose M20, Choose M17, GoTo M79, GoTo M50 in their list items; GoTo M78 sends PUT /api/session target M78 then POST /api/goto; with no mount Choose M78 and Choose M79, no button beginning GoTo, the PUT and no POST /api/goto"
        decision: "spec.md:US8-S7"
      - path: crates/finder/web/src/components/ObserveNext.test.tsx
        status: new
        disposition: add
        assertion: "K with live: Search every target in main after What to look at next; its press opens the dialog Choose a target"
        decision: "spec.md:US8-S8"
      - path: crates/finder/web/src/components/NudgeBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "press Nudge (aria-expanded false to true) before the region Nudge in its three target-block cases; the region Nudge after the region Track as before"
        decision: "spec.md:US8-S3"
      - path: crates/finder/web/e2e/nudge.spec.ts
        status: existing
        disposition: replace
        assertion: "the beforeEach presses Nudge in the target region before waiting for the region Nudge"
        decision: "spec.md:US8-S3"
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
      - "GoToControl's refusal, description and error as before"
      - "SetupPage's below 30 count holds; session.spec's exact ranking is US11-S5's"
      - "until US6 Track's control in the target line draws its readout and the turn and tilt line stays"
    checks:
      development:
        - "npm test -- ObserveActions ObserveNext ObserveTarget ObservePush StopButton StopTrack GoToControl NudgeBlock NextTargets TrackPush TrackControl SetupPage"
        - "npx playwright test --project=simulate e2e/mcp.spec.ts e2e/goto.spec.ts e2e/nudge.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/GoToControl.tsx
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/components/TrackControl.tsx
      - crates/finder/web/src/components/NextTargets.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/test/observeTarget.ts
      - crates/finder/web/src/components/ObserveActions.test.tsx
      - crates/finder/web/src/components/ObserveNext.test.tsx
      - crates/finder/web/src/components/StopButton.test.tsx
      - crates/finder/web/src/components/StopTrack.test.tsx
      - crates/finder/web/src/components/GoToControl.test.tsx
      - crates/finder/web/src/components/NudgeBlock.test.tsx
      - crates/finder/web/e2e/mcp.spec.ts
      - crates/finder/web/e2e/goto.spec.ts
      - crates/finder/web/e2e/nudge.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/e2e/goto.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 last changed it (5d75462e)"
      - path: crates/finder/web/e2e/mcp.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 last changed it (5d75462e)"
      - path: crates/finder/web/e2e/nudge.spec.ts
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "069 depends_on_landed 055, whose US5 last changed it (936b140d)"
      - path: crates/finder/web/src/components/GoToControl.test.tsx
        other_spec: 014-goto
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 014, whose US8 last changed it (1c928e3e)"
      - path: crates/finder/web/src/components/GoToControl.tsx
        other_spec: 014-goto
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 014, whose US8 last changed it (1c928e3e)"
      - path: crates/finder/web/src/components/NextTargets.tsx
        other_spec: 021-chart-orientation
        other_story: US2
        disposition: merge_order
        reason: "069 depends_on_landed 021, whose US2 last changed it (2f6a7775)"
      - path: crates/finder/web/src/components/NudgeBlock.test.tsx
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "069 depends_on_landed 055, whose US5 last changed it (936b140d)"
      - path: crates/finder/web/src/components/StopTrack.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US26
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US26 last changed it (454baad1)"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US2
        disposition: concurrent
        reason: "US8 adds the rows' buttons and Search inside the NextTargets block and onTarget on the GuidanceBlock element, and US2 removes the survey's import and element, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US3
        disposition: concurrent
        reason: "US8 adds the rows' buttons and Search inside the NextTargets block and onTarget on the GuidanceBlock element, and US3 removes the first-run card, footer, health read and picker and adds the waiting block, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US3
        disposition: concurrent
        reason: "US8 edits the GoTo case and US3 edits the frame-sheet case, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US10
        disposition: concurrent
        reason: "US8 adds the rows' buttons and Search inside the NextTargets block and onTarget on the GuidanceBlock element, and US10 adds the activity hook and the banner after MountSkyBanner, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US5
        disposition: concurrent
        reason: "US8 adds the rows' buttons and Search inside the NextTargets block and onTarget on the GuidanceBlock element, and US5 removes the solve state and adds Pointing and the line after the chart, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/components/TrackControl.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US5
        disposition: concurrent
        reason: "US8 exports the Recenter rule where it stands and US5 names a here hold in the status, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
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
      - path: crates/finder/web/src/components/ObserveMoreTrack.test.tsx
        status: new
        disposition: add
        assertion: "aimed(PUSH) with TRACKING, an imaging camera and live: after More's press region More holds turn clockwise 3° · tilt down 1° and the terms Tracking error (RMS, last minute), Field rotation and Longest exposure (1 px smear) with 5″, 0.25°/min and 3.7 s; region Track holds no Tracking error term; after 6 s more no text beginning turn in region More; a second render with an upload pointing: after the press no text beginning turn in region More"
        decision: "spec.md:US6-S5"
      - path: crates/finder/web/src/App.live.test.tsx
        status: existing
        disposition: replace
        assertion: "every turn read and every no-turn-once-stale check reads region More after its press; the target block's stale checks as they were"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/src/components/ImagingCameraSection.test.tsx
        status: existing
        disposition: replace
        assertion: "no camera, no Longest exposure in region More after its press; after Back to console, Longest exposure (1 px smear) and 3.7 s read in region More after its press"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "the turn and tilt words read from TurnTilt rendered with the same session; noDirections asserts no [data-push] in the block and nothing drawn by TurnTilt"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/src/components/GuidancePush.test.tsx
        status: existing
        disposition: replace
        assertion: "the turn line's quiet class read on TurnTilt; its after-the-push order check removed (the line is in More, whose content US6-S5 reads); the order list loses the turn line"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/src/components/TrackControl.test.tsx
        status: existing
        disposition: replace
        assertion: "the readout cases render TrackControl itself, its readout drawn as before"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/e2e/simulate.spec.ts
        status: existing
        disposition: replace
        assertion: "in the stale test the turn words, and their absence once stale, read region More; Pointing stale read in the target region"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/e2e/tracking.spec.ts
        status: existing
        disposition: replace
        assertion: "press More where closed; the readout's three values read in region More"
        decision: "spec.md:US6-S4"
    preserved_behavior:
      - "TrackControl with no readout prop draws its readout as before (063's Start card ⑤, Focus the imaging camera)"
      - "the target line's statuses, push words and actions as US7 and US8 left them"
    checks:
      development:
        - "npm test -- ObserveMore ObserveMoreTrack ObservePush ObservePointing App.live App.calm App.rotation App.target ChartHeader ImagingCameraSection GuidanceBlock GuidancePush TrackControl TrackPush"
        - "npx playwright test --project=simulate e2e/simulate.spec.ts e2e/goto.spec.ts e2e/tracking.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ObserveMore.tsx
      - crates/finder/web/src/components/TurnTilt.tsx
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/components/TrackControl.tsx
      - crates/finder/web/src/components/Pointing.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/ObserveMore.test.tsx
      - crates/finder/web/src/components/ObserveMoreTrack.test.tsx
      - crates/finder/web/src/App.live.test.tsx
      - crates/finder/web/src/App.calm.test.tsx
      - crates/finder/web/src/App.rotation.test.tsx
      - crates/finder/web/src/App.target.test.tsx
      - crates/finder/web/src/components/ImagingCameraSection.test.tsx
      - crates/finder/web/src/components/GuidanceBlock.test.tsx
      - crates/finder/web/src/components/GuidancePush.test.tsx
      - crates/finder/web/src/components/TrackControl.test.tsx
      - crates/finder/web/e2e/simulate.spec.ts
      - crates/finder/web/e2e/goto.spec.ts
      - crates/finder/web/e2e/tracking.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/e2e/simulate.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US26
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US26 last changed it (454baad1)"
      - path: crates/finder/web/e2e/tracking.spec.ts
        other_spec: 015-tracking
        other_story: US9
        disposition: merge_order
        reason: "069 depends_on_landed 015, whose US9 last changed it (a02dc35b)"
      - path: crates/finder/web/src/App.rotation.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US18 last changed it (ddf3cecd)"
      - path: crates/finder/web/src/components/ImagingCameraSection.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US7
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US7 last changed it (5d75462e)"
      - path: crates/finder/web/src/components/TrackControl.test.tsx
        other_spec: 015-tracking
        other_story: US8
        disposition: merge_order
        reason: "069 depends_on_landed 015, whose US8 last changed it (3c04f8cd)"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US2
        disposition: concurrent
        reason: "US6 moves the chart header, field list and photo into More after the rows and US2 removes the survey's import and element, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US10
        disposition: concurrent
        reason: "US6 moves the chart header, field list and photo into More after the rows and US10 adds the activity hook and the banner after MountSkyBanner, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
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
      - path: crates/finder/web/src/components/GoToRunning.test.tsx
        status: new
        disposition: add
        assertion: "SLEW: Cancel GoTo in region GoTo sends POST /api/stop with no body, then GET /api/session"
        decision: "spec.md:US18-S6"
      - path: crates/finder/web/src/components/GoToRunning.test.tsx
        status: new
        disposition: add
        assertion: "SLEW, CORRECT read twice, DONE with live(DONE), SLEW, then CORRECT with Saturn's target: at CORRECT the corrections list one item Arrived 250 arcsec off and Chart of Live frame 42 in main; at DONE the list Arrived 250 arcsec off then Correction 1, 21 arcsec off in the target region with GoTo again; at SLEW again no list; at the last region Target Saturn holds region GoTo with no list"
        decision: "spec.md:US18-S7"
      - path: crates/finder/web/src/components/GoToRunning.test.tsx
        status: new
        disposition: add
        assertion: "SLEW: The chart comes back when the mount stops. in main, no image beginning Chart of and no text beginning In the field:; a second sync: no corrections list, no slewing line, Chart of Live frame 42 in main"
        decision: "spec.md:US18-S8"
    preserved_behavior:
      - "the progress words as 014 and 067 wrote them"
      - "a second sync shows no card and keeps the chart"
    checks:
      development:
        - "npm test -- GoToCard GoToRunning GoToControl ObserveActions ObserveNext ObserveTarget ObservePush StopButton"
        - "npx playwright test --project=simulate e2e/goto.spec.ts e2e/mcp.spec.ts e2e/nudge.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/GoToCard.tsx
      - crates/finder/web/src/components/GoToControl.tsx
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/test/observeGoTo.ts
      - crates/finder/web/src/components/GoToCard.test.tsx
      - crates/finder/web/src/components/GoToRunning.test.tsx
      - crates/finder/web/src/components/GoToControl.test.tsx
      - crates/finder/web/e2e/goto.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US2
        disposition: concurrent
        reason: "US18 adds the slewing line inside the chart's column and hides FieldLine's block while the mount slews, and US2 removes the survey's import and element, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US10
        disposition: concurrent
        reason: "US18 adds the slewing line inside the chart's column and hides FieldLine's block while the mount slews, and US10 adds the activity hook and the banner after MountSkyBanner, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/e2e/goto.spec.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US6
        disposition: concurrent
        reason: "US18 starts the Stop test's second pass with GoTo again and US6 presses More in the one-sync test, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US6
        disposition: concurrent
        reason: "US18 adds the slewing line inside the chart's column and hides FieldLine's block while the mount slews, and US6 moves the chart header, field list and photo into More after the rows, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/components/GuidanceBlock.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US6
        disposition: concurrent
        reason: "US18 adds the card, the done line and the corrections and US6 drops the turn and tilt line and turns Track's readout off, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
    open_questions: []
  US11:
    tests:
      - path: crates/finder/web/e2e/observe-page.spec.ts
        status: new
        disposition: add
        assertion: "simulate console aimed, 448 x 838 (the owner's phone), 390 x 844 and 412 x 915, day, in each: the target heading, its region Track and the chart's image wholly in view, each below the one before, the button Layers wholly inside the image (063 FR-049); the image's bottom at or above Pages' top; the page fits"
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
        assertion: "aimed with no target, 448 x 838, 390 x 844 and 412 x 915, day, in each: region Pointing's level-1 heading and the chart's image wholly in view, each below the one before, the button Layers wholly inside the image, the image's bottom at or above Pages' top; no region beginning Target; the page fits"
        decision: "spec.md:US11-S6"
      - path: crates/finder/web/e2e/tracking.spec.ts
        status: existing
        disposition: preserve
        assertion: "runs in the simulate project beside observe-page.spec.ts, one file at a time (unchanged by this story)"
        decision: "spec.md:FR-027"
    preserved_behavior:
      - "the default, session, simulate, kind-* and setup projects run the same files on the same servers"
      - "063's observe-phone.spec.ts stays in the default project: approval 1 names observe-page.spec.ts alone"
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
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/playwright.config.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US19
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US19 last changed it (96365542)"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US2
        disposition: concurrent
        reason: "US11 changes main's grid and its blocks' column classes and US2 removes the survey's import and element, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
      - path: crates/finder/web/src/App.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US18
        disposition: concurrent
        reason: "US11 changes main's grid and its blocks' column classes and US18 adds the slewing line inside the chart's column, different lines; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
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
      - path: .impeccable/design.json
        other_spec: 063-console-pages-share-a-frame
        other_story: US15
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US15 last changed it (8e9f0ce1)"
      - path: DESIGN.md
        other_spec: 063-console-pages-share-a-frame
        other_story: US25
        disposition: merge_order
        reason: "069 depends_on_landed 063, whose US25 last changed it (befd6f62)"
    open_questions: []
```
