# Implementation Plan: Image Holds the Imaging Plan

**Branch**: `079-image-holds-the-imaging-plan` | **Date**: 2026-12-14 | **Spec**: `spec.md`

## Summary

The Image page gains one block for 077's **imaging plan**, right after the Imaging run block, and
right after the stack's picture, before the run block, while the plan is active (L2 (c)). Four
stories:

1. **US1** (the block, the reader, the list and the rest choice): the plan's types and five calls
   in `api.ts`, a reader that polls `GET /api/imaging/plan`, the block (one closed `ImageRow`
   while no plan has started; open while one runs or has ended), the table `Targets` with a Remove
   on each row (removing the last clears the plan, D4), the share words, the rig and US1's
   fixtures; two components that draw nothing yet, placed in the block for US2 and US3; the rest
   choice `RestChoice`, which US2 and US3 place; `NumberField` exported for US4; the two existing
   tests that list every fetched URL leave the plan's read out (owner approval 1).
2. **US2** (the night ahead and the start): the console's expected runs, dawn and sunrise, the
   targets that fall short, the disk need against free space, the rest choice (`Rest the telescope
   when the plan ends`), Start imaging plan with its one setup question, Plan this list again for
   an ended plan; the design notes.
3. **US3** (following the plan, and its stop): the state line, the table `Progress`, `Alerts`, the
   rest choice and Stop imaging plan, which asks whether still to rest only when the choice is on;
   while a plan is active Image puts the plan's block before the run's and is laid out as during a
   run, hiding what would end the night by mistake (the run's start and stop, Centre, Nudge, the
   Focus and Calibration rows, a stack); a run the plan started says so.
4. **US4** (the Add form): `Target`, the group `Share`, `Minutes` or `Subs`, `Keep every sub` and
   `Add target` in the block, between the table and the night ahead, with the page's own words for
   a mistake and the console's for a refusal (split from US1 at the re-anchor's review, round 2).

US2, US3 and US4 build side by side after US1.

## Technical Context

- **Language**: TypeScript and React 19, `crates/finder/web` only. No console code
  (`crates/finder/src`), no Rust test, no `dist` (#525).
- **Gates** (`ergane.yaml` at 807a6c19): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings` and two `cargo doc` runs;
  `test` = the page's `npm ci --no-audit --no-fund && npm run build`, `cargo nextest run
  --workspace --all-targets --all-features --locked`, `cargo test --workspace --locked --doc`,
  then in `crates/finder/web` `npm run typecheck`, `npm run format:check`, `npm test` and `CI=1
  npm run e2e`.
- **Tests**: Vitest with Testing Library and jsdom (`npm test`); Playwright on the simulate
  console (`CI=1 npm run e2e`): any new `e2e/image-*.spec.ts` runs in the `simulate` project
  (`crates/finder/web/playwright.config.ts:76-94`) with no config change.
- **Storage**: none. The page keeps only the Add form's fields, the open state and its two
  questions; the plan, its rest choice included, lives in the console (077).
- **Constraints**: no dependency, no `package.json`, `package-lock.json` or `playwright.config.ts`
  change; the TypeScript settings forbid unused locals and parameters
  (`crates/finder/web/tsconfig.json:9-10`), and React 19's types have no global `JSX` namespace, so
  components here declare no return type.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched; the page adds no sky arithmetic. |
| II. Never weaken a gate | No golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or Playwright config is edited. Two existing tests change by owner approval 1, keeping their meaning (each still proves a write is followed by one imaging read); every story adds its own test files. |
| III. Tests first, independent expectations | Oracles: the fixtures in spec.md (077's field names and words, each cited), literal page words, ISO times for time elements, and 063's pixel scanner for night. No expected value comes from page code; the expected night is the console's, never recomputed. |
| IV. Read the critical paths twice | None touched: no `Cargo.toml`, `Cargo.lock`, `proto/`, `unsafe`, `math-core`, `pattern-database`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Nothing new to adopt. The page reuses its own parts: the shared frame rig's `stub()` for the plan rig (`crates/finder/web/src/test/frame.ts:237-310`), `ImageRow` for the closed row (`crates/finder/web/src/components/ImageRows.tsx:11-53`), the run block's `NumberField` (exported), the Step buttons' pattern for the share (`crates/finder/web/src/components/NudgeBlock.tsx:101-112`), `usePolling` as `useSetup` uses it, `readWebFile` for the design test, and 070's browser helpers. The scheduler itself was surveyed for 077 (research note § 4, verdict build). Taken: none new. |

## Project Structure

```text
crates/finder/web/src/api.ts                          US1  the plan's types, planActive, five calls; `by` learns "plan" (api.ts:579, :1100)
crates/finder/web/src/useImagingPlan.ts               US1 new  the reader
crates/finder/web/src/planWords.tsx                   US1 new  span, shareWords, keepsWords, requestItem, At
crates/finder/web/src/components/ImagingPlanBlock.tsx US1 new  the block: row, region, table Targets, Remove; US4 the Add form
crates/finder/web/src/components/RestChoice.tsx       US1 new  the rest choice; US2 and US3 place it
crates/finder/web/src/components/PlanNight.tsx        US1 new (draws nothing); US2 fills it
crates/finder/web/src/components/PlanProgress.tsx     US1 new (draws nothing); US3 fills it
crates/finder/web/src/components/ImagingPage.tsx      US1 (the reader and the block's place); US3 (a plan's layout: the block before the run (L2 (c)), the hidden tools, the run block's plan prop)
crates/finder/web/src/components/ImagingRunBlock.tsx  US1 (`export` on NumberField, for US4); US3 (the plan prop: no start form, no Stop, no Track note; Started by the imaging plan)
crates/finder/web/src/components/StartPage.tsx        US2  `export` on stepNames (StartPage.tsx:41)
crates/finder/web/src/test/planViews.ts               US1 new  US1's fixtures (browser-safe)
crates/finder/web/src/test/planNightViews.ts          US2 new  US2's fixtures
crates/finder/web/src/test/planRunViews.ts            US3 new  US3's fixtures
crates/finder/web/src/test/imagePlan.ts               US1 new  the plan rig, over stub()
crates/finder/web/src/components/ImagingPlanBlock.test.tsx  US1 new
crates/finder/web/src/planWords.test.ts               US1 new
crates/finder/web/src/components/RestChoice.test.tsx  US1 new
crates/finder/web/src/components/ImagingPlanAdd.test.tsx  US4 new
crates/finder/web/src/components/CalibrationBlock.test.tsx  US1  owner approval 1 (two URL lists filtered)
crates/finder/web/src/components/StackBlock.test.tsx  US1  owner approval 1 (two URL lists filtered)
crates/finder/web/src/components/PlanNight.test.tsx   US2 new
crates/finder/web/src/components/PlanProgress.test.tsx US3 new
crates/finder/web/e2e/plan.ts                         US1 new  answerPlan and re-exports
crates/finder/web/e2e/image-plan-list.spec.ts         US1 new
crates/finder/web/e2e/image-plan-night.spec.ts        US2 new
crates/finder/web/e2e/image-plan-run.spec.ts          US3 new
crates/finder/web/e2e/image-plan-add.spec.ts          US4 new
DESIGN.md, .impeccable/design.json                    US2  § Imaging plan — built; § Imaging page's order; one component entry
```

## Interfaces

### The types and calls (US1): `crates/finder/web/src/api.ts`

After the run's calls (`crates/finder/web/src/api.ts:633-639`), with a comment naming 077. The
view's types follow 077's code (`crates/finder/src/imaging/plan.rs:191-208`,
`crates/finder/src/imaging/plan.rs:295-309`): every key is present, and an item's share keys
other than its own are absent.

```ts
export type PlanState = "ready" | "waiting" | "running" | "paused" | "resting" | "ended";
export type PlanShare = { duration_s: number } | { until_set: true } | { subs: number };
export type PlanRequestItem = { target: string; keep_subs: boolean } & PlanShare;
export interface PlanItem {
  target: string;
  name: string;
  duration_s?: number | null;
  until_set?: boolean | null;
  subs?: number | null;
  keep_subs: boolean;
  stacked_s: number;      // the run in progress included (D3)
  stacked_subs: number;   // the run in progress included (D3)
  runs: number;
  failures: number;
  done: boolean;
  expected_s: number;     // stacked by the night's end, its stacking so far included
  short: boolean;
}
export interface PlanExpectedRun {
  item: number;
  start: number;
  stacking_from: number;
  end: number;
  until: "share" | "set" | "dawn";
}
export interface PlanAlert { kind: string; at: number; message: string }
export interface PlanView {
  state: PlanState;
  by: "page" | "mcp" | null;  // who started it; the page does not read it
  items: PlanItem[];
  current: { item: number; target: string; run: string; stacking_since: number | null } | null;
  rest: { alt_deg: number; az_deg: number };
  rest_at_end: boolean;   // D5, in D3's amendment
  next: { at: number } | null;
  night: { end: number; sunrise: number } | null;
  expected: PlanExpectedRun[];
  disk: { need_bytes: number | null; free_bytes: number | null };
  alerts: PlanAlert[];
  message: string;
  ended: { reason: string; at: number; message: string; rested: boolean } | null;
}
/** waiting, running, paused or resting (077 FR-030). */
export function planActive(plan: PlanView | null | undefined): boolean;
/** undefined: not served (404, 405, or 409 "this console runs no imaging plan"); null: no plan, or
 *  a 200 JSON body without an items list; else the view. Throws for anything else. */
export async function getImagingPlan(): Promise<PlanView | null | undefined>;
/** null when the list sent is empty: the plan is cleared (D4). */
export async function putImagingPlan(items: PlanRequestItem[]): Promise<PlanView | null>;
export async function putImagingPlanRestAtEnd(restAtEnd: boolean): Promise<PlanView>;
export async function postImagingPlanStart(): Promise<PlanView>;
/** null when no plan is set (`crates/finder/src/imaging/plan.rs:754-767`). */
export async function postImagingPlanStop(rest: boolean): Promise<PlanView | null>;
```

The four writes go through one private helper like `imagingRunCall`
(`crates/finder/web/src/api.ts:607-615`): a fetch that throws becomes `The console did not
answer. Try again.`; any other refusal is `json()`'s `ApiError` with the console's `error`
(`crates/finder/web/src/api.ts:1314-1326`). `getImagingPlan` reads the body as JSON itself: a body
that does not parse (an older console's `index.html`) throws, as a failed read.
`ImagingRun["by"]` and `SessionMotion["by"]` become `"page" | "mcp" | "plan"`; `McpNote` and
`TopBar` compare with `"mcp"` and are unchanged.

### The reader (US1): `crates/finder/web/src/useImagingPlan.ts`

```ts
export function useImagingPlan(): {
  served: boolean;            // false until the first answer, and after a not-served answer
  plan: PlanView | null;
  show: (plan: PlanView | null) => void;  // a write's answer; marks the write's time
  refresh: () => Promise<void>;
};
```

Written as `useSetup` is (`crates/finder/web/src/useSetup.ts:5-13`): a `useCallback` read with no
changing dependency (it reads the plan's state through a ref), and
`usePolling(read, planActive(plan) ? 1000 : 5000)` (`crates/finder/web/src/usePolling.ts:4-17`).
Each read notes when it began; `show` notes when the last write was shown; an answer to a read
that began before that is dropped (FR-001). A read that throws changes nothing.

### The words (US1): `crates/finder/web/src/planWords.tsx`

```ts
export function span(seconds: number): string;        // "0 min", "30 min", "1 h", "1 h 30 min"
export function shareWords(item: PlanItem): string;   // "<span(duration_s)>", "until it sets", "<subs> subs"
export function keepsWords(item: PlanItem): string;   // "every sub" | "stack only"
export function requestItem(item: PlanItem): PlanRequestItem; // {target, <share key>, keep_subs}, keys in that order
export function At({ t }: { t: number }) { /* <time dateTime={ISO}>{HH:MM}</time> */ }
```

A share key is present when it is neither absent nor `null` (D3). `At`'s text is `new Date(t *
1000).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })`, as the Focus row's
(`crates/finder/web/src/components/ImageRows.tsx:57-66`).

### The block (US1, US4): `crates/finder/web/src/components/ImagingPlanBlock.tsx`

```tsx
export function ImagingPlanBlock({ plan, show }: { plan: PlanView | null; show: (plan: PlanView | null) => void }) { … }
```

- Its state (US1): `open` (closed at first, set true by a layout effect whenever the plan is active
  or `ended`, so a list set again afterwards keeps the region open), its `pending` (the write that
  is out) and its refusal; US4 adds the Add form's fields (target, share, minutes, subs, keep). The
  state lives in the block, never inside the region, so a change between the row and the bare
  region keeps it.
- Not active and not `ended`: `<ul aria-label="Imaging plan">` holding one `ImageRow` named
  `Imaging plan`, its state the words of FR-003, its children the region. Active or `ended`: the
  region alone with its `<h2>` `Imaging plan`. The region is `<section aria-label="Imaging plan">`.
- The region, in order: `<PlanProgress plan show />` when active or `ended`; then, while not
  active, the table `Targets` when the list holds an item (`<table aria-label="Targets">`, a
  `<thead>` row of `<th scope="col">` `Target`, `Share`, `Keeps` and an empty fourth, one `<tr>`
  per item with the name, `shareWords`, `keepsWords` and the Remove button, whose text is
  `Remove` and whose `aria-label` is `Remove <name>`), the Add form (US4), and `<PlanNight plan
  show />` when the plan is `ready` or `ended`. It is the page's first table: its rows take the
  rows' own rule and height (`border-t border-ink`, `min-h-11`,
  `crates/finder/web/src/components/ImageRows.tsx:26-29`) and no new colour, font or token, and
  US4-S9 proves the region fits a 390px phone. Refusals are one `role="alert"` paragraph; `pending`
  disables every Remove (and, from US4, `Add target`) while a write is out, as the run block's
  does (`crates/finder/web/src/components/ImagingRunBlock.tsx:89-107`). Remove (US1) builds the
  list without the item at the pressed index, the last one included (`[]`), and shows the answer,
  `null` for an empty list.
- The Add form (US4), woven in between the table and `PlanNight`: the share is a `role="group"`
  `aria-label="Share"` of three `aria-pressed` buttons, as the Step group's; the numbers use the
  run block's `NumberField` (exported by US1, since US3 writes `ImagingRunBlock.tsx` beside US4,
  `crates/finder/web/src/components/ImagingRunBlock.tsx:286-311`); the checkbox copies the run
  block's `Keep every sub` markup (`crates/finder/web/src/components/ImagingRunBlock.tsx:221-229`).
  Add builds `[...plan.items.map(requestItem), newItem]` (`[newItem]` with no plan); its
  refusals go to the block's one alert.

### The rest choice (US1): `crates/finder/web/src/components/RestChoice.tsx`

```tsx
export function RestChoice({ plan, show, disabled, onPending }: {
  plan: PlanView;
  show: (plan: PlanView | null) => void;
  disabled?: boolean;
  onPending?: (pending: boolean) => void;
}) { … }
```

The checkbox `Rest the telescope when the plan ends` copies the run block's `Keep every sub`
markup (`crates/finder/web/src/components/ImagingRunBlock.tsx:221-229`), checked by
`plan.rest_at_end`; a press gives `onPending` true, sends
`putImagingPlanRestAtEnd(!plan.rest_at_end)`, hands its answer to `show` and gives `onPending`
false; the checkbox is disabled while its request is out or `disabled` is set. While `rest_at_end`
is false, the line `At the plan's end the telescope stays where it points, with Track off: cap the
tube before sunrise.` is a plain paragraph under it (D10); a refusal is a `role="alert"` paragraph
(FR-022). US2 places it before Start imaging plan, US3 before Stop imaging plan (trap 16).

### The two components US1 places and draws nothing with

```tsx
// crates/finder/web/src/components/PlanNight.tsx (US1; US2 replaces its body)
export function PlanNight(_props: { plan: PlanView; show: (plan: PlanView | null) => void }) { return null; }
// crates/finder/web/src/components/PlanProgress.tsx (US1; US3 replaces its body)
export function PlanProgress(_props: { plan: PlanView; show: (plan: PlanView | null) => void }) { return null; }
```

The leading underscore keeps `noUnusedParameters` quiet; US2 and US3 rename it when they use it.
`show` takes `null` because `putImagingPlan` and `postImagingPlanStop` can answer it.
Each file's first line is a comment naming the story that fills it. Each later component holds its
own `pending` and refusal (FR-008).

### Image (US1, US3): `crates/finder/web/src/components/ImagingPage.tsx`

US1: `const imagingPlan = useImagingPlan();` beside `useImaging()`
(`crates/finder/web/src/components/ImagingPage.tsx:66`), and after the retained run's picture
(`crates/finder/web/src/components/ImagingPage.tsx:186`):

```tsx
{imagingPlan.served && (planActive(imagingPlan.plan) || !activeRun) && (
  <ImagingPlanBlock plan={imagingPlan.plan} show={imagingPlan.show} />
)}
```

US3 moves the block while a plan is active (L2 (c)): `{imagingPlan.served && planOn && <ImagingPlanBlock
…/>}` right after `{asRun && stackPicture}` and before the run block, and the place US1 wrote
becomes `imagingPlan.served && !planOn && !activeRun`. The move remounts the block: its `open`
comes back from its layout effect, and the Add form is not drawn while a plan is active, so
nothing typed is lost (trap 6).

US3: `const planOn = planActive(imagingPlan.plan); const asRun = activeRun || planOn;`. The name
`busy` is taken (`crates/finder/web/src/components/ImagingPage.tsx:174`, the frame's own exposure
state): leave it as it is. `asRun` replaces `activeRun` in the layout: the effect that closes
Centre (`crates/finder/web/src/components/ImagingPage.tsx:77-79`), the picture's places
(`crates/finder/web/src/components/ImagingPage.tsx:184`, `crates/finder/web/src/components/ImagingPage.tsx:186`),
Imaging frame and Preview frames (`crates/finder/web/src/components/ImagingPage.tsx:194`), Stack
(`crates/finder/web/src/components/ImagingPage.tsx:262`) and the Centre row
(`crates/finder/web/src/components/ImagingPage.tsx:284`); the third picture place becomes
`view.run == null && !asRun && stackPicture` (`crates/finder/web/src/components/ImagingPage.tsx:272`,
plan trap 5). `showFocus` (`crates/finder/web/src/components/ImagingPage.tsx:73`) and the
Calibration row's condition (`crates/finder/web/src/components/ImagingPage.tsx:301`) also need
`!planOn`, and the effect that closes a hidden row closes Calibration too. More's Stack becomes
`activeRun && !planOn` (`crates/finder/web/src/components/ImagingPage.tsx:411`): its `Stop
stacking` would end a plan's run `stopped`, and so the plan (077 FR-016). Nudge becomes `session &&
!planOn && <NudgeBlock …/>` (`crates/finder/web/src/components/ImagingPage.tsx:406`), and the run
block gets `plan={planOn}` (`crates/finder/web/src/components/ImagingPage.tsx:185`).

### The run block (US1, US3): `crates/finder/web/src/components/ImagingRunBlock.tsx`

US1 adds `export` to `NumberField` and changes nothing else. US3 adds a prop `plan?: boolean`
(absent in every 070 test, so they pass unchanged). With `plan` true: no run → the block draws
only the unfinished run's alert (`crates/finder/web/src/components/ImagingRunBlock.tsx:211-213`),
or nothing; a run → no idle branch (`crates/finder/web/src/components/ImagingRunBlock.tsx:209-242`),
no Stop row (`crates/finder/web/src/components/ImagingRunBlock.tsx:265-277`) and no Track note
(`crates/finder/web/src/components/ImagingRunBlock.tsx:158`); the focus pause's row
(`crates/finder/web/src/components/ImagingRunBlock.tsx:245-264`) stays. Beside the MCP line
(`crates/finder/web/src/components/ImagingRunBlock.tsx:184`): `{run.by === "plan" && <p
className="min-w-0 break-words text-sm text-ink-2">Started by the imaging plan</p>}`.

### The night ahead (US2): `PlanNight.tsx`

While `plan.state === "ready"`: with `night`, the list `The night ahead` (`<ol aria-label="The
night ahead">`, one `<li>` per expected run: `<At t={start} />–<At t={end} /> <name> · <until>`),
the dawn line, the short lines (FR-011) and the disk line (FR-012, only for a `need_bytes` over 0,
`toFixed(1)` of bytes ÷ 1e9); without `night`, `plan.message` as an alert; then
`<RestChoice plan show />` (US1's, FR-022); then `Start imaging plan`.
The press reads
`getSetup()` (`crates/finder/web/src/api.ts:66-77`); with a `kind` and any of `imaging_focus`,
`line_up`, `darks_flats` `not_done`, the group (`role="group"`, `aria-label="Not done on Start"`)
with the words of FR-014 and `stepNames` (`crates/finder/web/src/components/StartPage.tsx:41-49`,
exported by US2); else `postImagingPlanStart()`, its answer to `show`. While `ended`: `Plan this
list again`, `putImagingPlan(plan.items.map(requestItem))`, its answer to `show`.

### Following the plan (US3): `PlanProgress.tsx`

The state line (FR-015) as `role="status"`, or `role="alert"` for `paused` and for an ending with
`rested` false; the table `Progress` (`<table aria-label="Progress">`, FR-016: a `<thead>` row of
`<th scope="col">` `Target`, `Stacked` and `Status`; one `<tr>` per item, the current one with
`aria-current="true"` and marked in the page's ink alone (a `border-l-4 border-ink` on its first
cell, its Status cell `font-semibold`), its Target cell the name and, on a line under it,
`shareWords`); the list `Alerts` (`<ol aria-label="Alerts">`, newest first, each `<li>` an
`At` and the message), leaving out each alert whose message the state line's text includes
(FR-017); while `waiting`, `running` or `paused`, US1's `RestChoice` (trap 16) with `disabled`
while the stop's request is out and `onPending` feeding the same `pending`, so both are disabled
while either request is out, then
`Stop imaging plan`: with `plan.rest_at_end` its group (`role="group"`, `aria-label="Stop the
imaging plan"`, FR-018), the direction `north` for `rest.az_deg` 0 and `south` for 180, the
altitude as `rest.alt_deg` prints; without it, `postImagingPlanStop(false)` at once. No resume
control (FR-021).

### The rig and fixtures (US1, US2, US3; US4 uses US1's)

`crates/finder/web/src/test/imagePlan.ts` (US1) holds `imagePlan(plan: unknown, options)` as
spec.md defines it: it builds `stub()`'s `answers` (`"GET /api/imaging/plan"` from `plan`,
`planStatus` or `plans`; `options.answers`; writes default 200 with `plan`), passes `imaging` and
`setup`, wraps `stub()`'s `fetch` for `options.held` (a deferred promise, as
`crates/finder/web/src/components/CalibrationBlock.test.tsx:409-414` holds an answer), renders
`ImagingPage`, and returns the render, `fetch` and `release`. Fixtures (spec.md § User Scenarios)
live in three browser-safe files, one per story: `planViews.ts` (US1), `planNightViews.ts` (US2)
and `planRunViews.ts` (US3), each typed (`PlanView`, `PlanItem`, `ImagingView`, `SetupView`) and
built by spread from PLAN_READY and the items, importing at run time only `./imageViews` and
`./planViews`. `crates/finder/web/e2e/plan.ts` (US1) re-exports `setInBrowser`, `answerImaging`,
`enableNight`, `fits` and `offRed` from `./image` and US1's fixtures, and adds
`answerPlan(page, plan)`: `page.route` on `**/api/imaging/plan`, fulfilling a `GET` with the
plan's JSON and falling back otherwise, after an `unroute` (as `answerImaging` does,
`crates/finder/web/e2e/image.ts:24-40`). US2's and US3's browser tests import their own fixture
file directly.

## What was read and what was not run

Read at bb1dee2f: spec 077's trio (the contract), the research note §§ 7 and 9, the owner's two
decision docs, `PRODUCT.md`, `GLOSSARY.md`, `docs/architecture.md`, the constitution, the ADRs,
specs 042, 063, 069 and 070 for the page's rules and format, `DESIGN.md` § Imaging page and §
Imaging run, `.impeccable/design.json`'s Image entries, and in `crates/finder/web`: `api.ts`,
`useImaging.ts`, `usePolling.ts`, `useSetup.ts`, `ImagingPage.tsx`, `ImagingRunBlock.tsx`,
`ImageRows.tsx`, `ImageMore.tsx`, `ImageHeader.tsx`, `StartPage.tsx` (step names),
`NudgeBlock.tsx` (the Step group), `TargetSheet.tsx`, `PreviewBlock.tsx`, `StackBlock.tsx`, the
rigs `test/image.ts`, `test/imageViews.ts` and `test/frame.ts`, the browser helpers `e2e/image.ts`
and `e2e/frame.ts`, `e2e/image-phone.spec.ts`, `playwright.config.ts`, `tsconfig.json`, and every
test that renders `ImagingPage` (for what they pin). In the console: `crates/finder/src/api.rs`
(`motion_refusal`, `start_motion`, the page's catch-all), `crates/finder/src/imaging/routes.rs`
(the run's continue) and the imaging camera's lease (`crates/finder/src/imaging/mod.rs`,
`crates/finder/src/imaging/run.rs`), for what 077's guard leaves open. Cynical review round 1
(Lenses B and C) re-read every cite and test. Nothing was built, run or probed.

Re-read at 807a6c19 (the re-anchor, 2026-12-19), with 077 landed: its code, read for every route,
view key, word, alert and fixture this trio takes from it (`crates/finder/src/imaging/plan.rs`: the
view, `set`, `start`, `stop`, `set_rest_at_end` and the endings' words; `plan/console.rs`: the
camera hold, `busy`, the rest's altitude and direction; `plan/rule.rs`: `expected` and
`disk_need`; the plan's routes in `crates/finder/src/imaging/routes.rs`; the guard and Stop in
`crates/finder/src/api.rs`; the lease in `crates/finder/src/imaging/mod.rs`) and its tests
(`crates/finder/tests/motion/imaging_plan.rs`, `crates/finder/tests/motion/imaging_plan_kept.rs`,
`crates/finder/tests/mcp/imaging_plan.rs`, `crates/finder/tests/console/imaging_plan_words.rs`);
the catch-up grades of 077's eleven stories (2026-12-18); every cite of this trio (nothing under
`crates/finder/web`, `DESIGN.md` or `.impeccable/` changed since bb1dee2f, so their lines stand);
and spec 092's draft, not on `main`, for where it meets this page (§ Meets 092). Nothing was built,
run or probed.

## Shapes that existing tests pin

- Image tools' rows: Focus, Centre and Calibration first
  (`crates/finder/web/src/components/ImageRows.test.tsx:22-27`), Centre first when alone
  (`crates/finder/web/src/components/ImageRows.test.tsx:67`), Camera & settings last
  (`crates/finder/web/src/components/ImageCamera.test.tsx:20`). The block is not in that list.
- Every test that renders `ImagingPage` answers every request with its imaging view
  (`crates/finder/web/src/test/image.ts:18-24`,
  `crates/finder/web/src/components/ImagingRunBlock.test.tsx:76-80`), so `GET
  /api/imaging/plan` answers an object with no `items`: the reader reads no plan, the page shows
  one closed `Imaging plan` row, and no 070 assertion names it. Orders are asserted only as
  "follows" (`compareDocumentPosition`), never as adjacency, and the block comes after everything
  those tests order before it.
- Two tests list every fetched URL
  (`crates/finder/web/src/components/CalibrationBlock.test.tsx:435-444`,
  `crates/finder/web/src/components/StackBlock.test.tsx:410-419`): owner approval 1 filters the
  plan's read out of both, and US1 writes them. No other test lists the page's requests whole.
- `crates/finder/web/src/components/ImagingRunBlock.test.tsx:107` counts one region `Imaging
  run`; the plan's region is `Imaging plan`. `crates/finder/web/src/components/CalibrationBlock.test.tsx:297`
  queries buttons ending `anyway`: `Start anyway` exists only after Start imaging plan is pressed.
- `crates/finder/web/src/imageWords.test.ts:9-27` and
  `crates/finder/web/src/components/ImagingRunBlock.test.tsx:365-370` pin `### Imaging page —
  built`, `### Imaging run — built` and their phrases; US2 adds a section and one phrase of order,
  keeping every pinned phrase.
- `crates/finder/web/e2e/image-phone.spec.ts:22-36` pins `Start imaging run` above the page bar
  on two phones: the block comes after the run block, so it pushes nothing above it. On wide
  screens the two-column grid keeps the frame beside the run with one more item in its first
  column.

## Plan traps

1. **Size** (the 64 KiB line, 65,536 B; raw × 1.35; a new file × 1.05, a body that replaces a
   file this spec made × 1.2, an edit woven into existing code × 2.2, a block appended to an
   existing file × 1.2, design notes × 1.4, design-note edits × 1.6), sized against comparable
   files (`ImagingRunBlock.tsx` 12.3 KB, `CalibrationBlock.tsx` 10.3 KB,
   `ImagingRunBlock.test.tsx` 24.5 KB):

   | Story | Code | Docs | Tests | Raw | % of the line |
   |---|---|---|---|---|---|
   | US1 | api 4.15 × 1.2 = 5.0; reader 1.2 + words 1.3 + block 5.3 + two empty 0.5 + RestChoice 1.0 = 9.3 × 1.05 = 9.8; Image 0.5 + run block 0.05 = 0.55 × 2.2 = 1.2 | 0 | rig 1.5 + fixtures 3.05 + block tests 10.5 + RestChoice test 1.2 + words 0.6 + e2e 1.5 = 18.35 × 1.05 = 19.3; two test edits 0.4 × 2.2 = 0.9 | 36.1 KB | 74 % |
   | US2 | night 6.3 × 1.2 = 7.6; StartPage 0.1 × 2.2 = 0.2 | DESIGN 2.6 × 1.4 + 0.4 × 1.6 = 4.3; design.json 1.5 × 1.2 = 1.8 | fixtures 1.78 + tests 12.65 + e2e 2 = 16.43 × 1.05 = 17.3 | 31.1 KB | 64 % |
   | US3 | progress 7.3 × 1.2 = 8.8; Image 2.1 × 2.2 = 4.6; run block 1.2 × 2.2 = 2.6 | 0 | fixtures 3.53 + tests 17.41 + e2e 2.5 = 23.44 × 1.05 = 24.6 | 40.6 KB | 84 % |
   | US4 | the Add form 4.0, woven into US1's block, × 2.2 = 8.8 | 0 | add tests 8.1 + e2e 3.8 = 11.9 × 1.05 = 12.5 | 21.3 KB | 44 % |

   Re-anchor (807a6c19): the view's `by`, the code's `message` words, the stop's `null` and the
   ended and paused fixtures following the code add about 0.1 KB to US1, 0.05 KB to US2 (US2-S5's
   added clause) and 0.03 KB to US3 (the interrupted ending's words). Review round 2 split the Add
   form out of US1 (95 % before) into US4 and moved the rest choice, drawn twice before, into
   US1's `RestChoice` (about 0.8 KB less in each of `PlanNight` and `PlanProgress`), bringing US3
   from 85.4 % to 84 %.

   US3 is now the largest. Do not grow any story: no helper the scenarios do not need, and each
   story's own fixtures only; the block's place while a plan runs is US3's (trap 6).
2. **The reader takes only a plan.** An answer is a plan only when it is a JSON object with an
   `items` list (FR-001). Every older Image test answers the plan's route with an imaging view,
   whose `state` may read `ready`: never take `state` alone as proof of a plan. An older console
   answers HTML at 200: a body that does not parse is a failed read, never "served, no plan".
3. **Two components, placed and empty.** US1 creates `PlanNight.tsx` and `PlanProgress.tsx`
   drawing nothing, imports them in `ImagingPlanBlock.tsx` and renders them where the block
   section says; US2 and US3 replace their bodies and write no other block file, and US4 alone
   writes `ImagingPlanBlock.tsx` after US1 (the Add form). No US1 scenario asserts that something
   US2, US3 or US4 draw is absent (no stand-in is pinned): US1's block tests never look for `The
   night ahead`, `Rest the telescope when the plan ends`, `Start imaging plan`, `Plan this list
   again`, `Progress`, `Alerts`, `Stop imaging plan`, `Target`, `Share` or `Add target`; US1's
   `RestChoice` test renders that component alone.
4. **The page runs no rule.** It shows the console's `expected`, `expected_s`, `short`, `done`,
   `stacked_s`, `night` and `disk`; it never computes when a target sets, whether a share is done,
   how far the run in progress has stacked, or how many subs fit. Browser time is not console time
   (the simulate console runs a virtual clock, `crates/finder/web/playwright.config.ts:118`). The
   only arithmetic is the words: minutes × 60 for a request, `span`, and bytes ÷ 10⁹.
5. **The stack picture has three places** (`crates/finder/web/src/components/ImagingPage.tsx:184`,
   `crates/finder/web/src/components/ImagingPage.tsx:186`, `crates/finder/web/src/components/ImagingPage.tsx:272`).
   With `asRun`, the third must also check `!asRun`, or a plan waiting before its first run draws
   the picture twice.
6. **Two places for the block** (L2 (c)). While a plan is active the block sits right after the
   stack's picture and before the run block (US3); otherwise after the run block (US1). Its state
   (open, the Add form, pending) lives in the block, never in the region, so a list set again keeps
   it. A start or an ending moves it and remounts it: `open` comes back from the layout effect
   (active or `ended`), and the Add form is not drawn while a plan is active, so nothing typed is
   lost. US1's tests never assert where an active plan's block sits; US3-S1 does.
7. **Times by `dateTime`.** Every time is an `At` (a `<time>` with an ISO `dateTime`); scenarios
   assert the `dateTime`, so they hold in any time zone. Never assert a clock's text.
8. **The browser tests and the simulate console.** US4-S9 sets a real plan of `M42` on the
   simulate console and removes it again at its end, which clears it (D4); were it left, a plan
   that is set and not started guards nothing (077 FR-030) and draws only one closed row, after
   Imaging run. Every other plan scenario in the browser answers `GET /api/imaging/plan` itself
   (`answerPlan`). `setInBrowser` turns night off at every load
   (`crates/finder/web/e2e/image.ts:15`): turn the switch on again after a reload. Wait for
   `document.fonts.ready` before a screenshot, and take night screenshots with `animations:
   "disabled"`, as 070's do (`crates/finder/web/e2e/image-phone.spec.ts:85-87`). Scope locators to
   the region `Imaging plan` or use `exact: true`: the run block has `Minutes to stack` and `Keep
   every sub` too. A plan's ended state with a run still answered as active hides the block
   (FR-003): answer an ended run with an ended plan (US3-S13).
9. **Reads are slow while nothing runs.** The reader polls every 5 s when no plan is active, so a
   Vitest scenario never waits for a second read: it acts on the first read and on write answers.
10. **Words.** "imaging plan", "imaging run", "imaging camera", "Track", "rest" (the glossary's
    word, 077 FR-010; never "park"), "scope node"; never "night plan", "schedule", "sequence",
    "job" or "queue" for the plan.
11. **Step names are Start's own.** US2 exports `stepNames` from `StartPage.tsx` and imports it;
    it does not copy the names.
12. **Hidden, not disabled.** What would end the night by mistake while a plan runs (FR-019) is not
    drawn, as Centre is not drawn during a run today; nothing is shown greyed.
13. **077 is the contract, read in its code.** Field names come from 077 FR-017 with D3's keys, as
    077's code serves them (`crates/finder/src/imaging/plan.rs:191-208`,
    `crates/finder/src/imaging/plan.rs:295-309`). The re-anchor at 807a6c19 read the view's JSON,
    the routes, their refusals and the endings' words in 077's code and tests, and this trio follows
    the code where it differs from the contract: every view key is present (`by` included, which
    the page does not read); the plan's stop answers `null` when no plan is set; `expected_s`
    counts the stacking so far; an ended plan's view keeps projecting its night; a refused night's
    `need_bytes` is 0 when the exposure is known (so the disk line, like the night list, is drawn
    only with a night, FR-012); and the interrupted ending ends `Cap the tube.`. Alerts are
    appended and never removed, across a list set again and a new start, until the list is
    cleared (`crates/finder/src/imaging/plan.rs:680-692`, `crates/finder/src/imaging/plan.rs:722-725`).
    D13 (b), the owner's answer (2026-12-19), has 092's Start drop the carried alerts, so
    `Alerts` holds tonight's alone once 092 lands; until then it also shows earlier nights' alerts
    after tonight's, newest first.
14. **No radio inputs.** The share is three `aria-pressed` buttons, as the Step group's: the page
    draws no native radio, and Chromium rings an unchecked one in grey under night mode's dark
    colour scheme (`crates/finder/web/src/index.css:67`), which the night check counts.
15. **The alerts the state line already says.** 077 adds a `plan_ended` alert at every ending, a
    `rest_failed` after a failed rest and a `restarted` for an interrupted plan, and the paused
    state line is the last `plan_paused` alert. `Alerts` leaves out every alert whose message the
    state line includes, so `Cap the tube before sunrise.` shows once per night (FR-017; with 092's
    Start dropping the carried alerts, D13 (b)). Every other alert, `waiting_for_track` (`Track ended on <name>: the
    run waits for Track. ...`, `crates/finder/src/imaging/plan.rs:1141-1146`) and a second
    `focus_pause` after a restart included, shows by its message: never filter `Alerts` by kind.
16. **The rest choice is drawn once.** US1 builds `RestChoice` (FR-022, US1-S12): the checkbox,
    its D10 line, `disabled` and the call. US2 places it in `PlanNight` before Start imaging plan,
    US3 in `PlanProgress` before Stop imaging plan; neither copies its markup. The choice moves
    nothing, so 077 serves its route while a plan runs (D3's amendment), and the page offers it
    then. Stop asks only when `rest_at_end` is true: never ask about a rest the owner has turned
    off (D5). In `PlanProgress` the choice and the stop share one `pending` (`disabled` and
    `onPending`), so a stop never reads a choice whose change is still out.
17. **No picture per target** (D8). `Progress` has no picture column: the live stack stays the
    page's big picture. A finished target's picture needs a console route, a later spec's.

## Risks

- **077's view is code; 092 changes some of its words.** The re-anchor read the view, D3's keys
  included, in 077's code at 807a6c19 (trap 13). Spec 092 (a draft) changes endings and alerts that
  this page shows only by their message (§ Meets 092); no scenario here names 092's words.
- **Reads cost the console a computed night.** 077 computes the expected night at each read; the
  page reads every 5 s while nothing runs, every second while a plan runs.
- **Sizes** (trap 1): US3 at 84 % is the largest after review round 2's split. A factory diff over
  64 KiB draws a warning, not a refusal; log it in the refinement-gaps file if one fails on size.
- **The rest choice landed under these names.** `rest_at_end`, `PUT /api/imaging/plan/rest_at_end`
  and the empty list's `null` are in 077's code (`crates/finder/src/imaging/routes.rs:548-564`,
  `crates/finder/src/imaging/plan.rs:673-697`), read at the re-anchor.
- **The run's own hand-offs.** 077's camera hold lets the focus aid and the stack through while a
  plan's run is in progress, since the run takes them under those names; a client's focus aid in
  that gap is not told apart, so this page hides its tools while a plan is active either way.
- **Cites move** if another spec lands in `ImagingPage.tsx`, `ImagingRunBlock.tsx`, `api.ts` or
  `StartPage.tsx` first (078 may add a settings section; 092 writes no page file); re-read them
  before the flip if one does.

## Meets 092

Spec 092 (077's safety gates and owner calls, a draft not on `main`) writes no file under
`crates/finder/web`, `DESIGN.md` or `.impeccable/`. Either spec may land first: they share no
file, and no answer this trio's fixtures copy changes under 092; only this trio's line cites into
the console drift, and no judge reads them. Where this page meets its behaviour, nothing here
changes:

- **G2, an Abort refused while a plan runs.** Image's `Abort exposure` sits in Imaging frame and
  Preview frames, which Image hides while a plan is active (FR-019); were one reached, its refusal
  would show as the frame's alert, as any refusal does.
- **G3, a push by hand ends the plan without the rest.** The ending (`pushed_away`, `rested` false)
  and its words reach the page as `ended.message`, an alert in the state line (FR-015); its
  `plan_ended` alert repeats it and `Alerts` leaves it out (FR-017).
- **P2, Start on an ended plan turns the rest back on.** The page never starts an ended plan: it
  offers `Plan this list again`, a `PUT`, which already does (D11).
- **P3, the `rest_failed` alert with both sentences.** 077's ending message already ends with the
  rest's sentence and then the cooler's, so the alert stays a part of the state line and `Alerts`
  leaves it out (FR-017): `Cap the tube before sunrise.` shows once if 092 keeps that order.
- **T1, a run still going 30 s after its stop.** Its new alert kind shows in `Alerts` by its
  message; the page reads no kind but `plan_paused`.
- **092 FR-015, Track's exception only while the plan runs.** While a plan is `resting`, Track on
  answers 409 with the guard's words (`crates/finder/src/api.rs:1128-1132`). This page offers no
  Track control of its own for a plan's run: the header's `TrackControl`
  (`crates/finder/web/src/components/ImageHeader.tsx:52`, unchanged, 070) stays, and shows the
  409's words as it shows any refusal (Edge Cases, Track while a plan runs).
- **G1 and P1** (the Stop's order of halt and save; the two stops together ending `stopped`)
  change nothing the page sends or reads.
- **D13 (b)**, the owner's answer (2026-12-19), lands in 092 (Start drops the carried alerts);
  this trio changes nothing for it beyond plan.md § Plan traps 13 and 15.

## Builders

Scored on the five factors (the owner, 2026-12-05):

| Story | Size | Run/Track state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Tier | Builder |
|---|---|---|---|---|---|---|---|
| US1 | 74 % | none; the contract types, the reader and the rest choice every later story uses | 2 (owner approval 1) | none (alone in its wave) | `ImagingPage.tsx` (070), lightly | either; on the chain | Sol (D6) |
| US2 | 64 % | the start's setup question | 0 | none | `StartPage.tsx` (075), one word | Ergo | Ergo |
| US3 | 84 % | what Image hides while a plan runs and where the block sits; the stop | 0 | none | `ImagingPage.tsx`, `ImagingRunBlock.tsx` (070) | either | Sol (D6) |
| US4 | 44 % | none; the Add form's words and request shape | 0 | none (US1's block, which no story beside it writes) | none | Ergo | the owner's call (D6 predates the split) |

US1 builds alone on Sol; then US3 on Sol, US2 on Ergo and US4 build at once (one Sol lease). The
Sol-only list (US1, US3) is the owner's call (D6, agreed 2026-12-14). The builder is not a flip
gate: the owner has not named this weekend's builder, and the seat sets the persona lines before
dispatch (US2 keeps its `ergo-implementer` line until then; US4 has none).

## Prerequisites before this spec is flipped to `ready`

1. Spec 077 has landed on `main`, with D3's amendment (its view keys, D4's empty list and D5's
   `rest_at_end` with its route) and D7's, both agreed by the owner on 2026-12-14, and this trio
   is re-anchored on it: every cite re-read, the fixtures and types checked against 077's code and
   tests (trap 13). Met: 077 landed on 2026-12-18 with the amendment (#605), and this trio was
   re-anchored on `main` at 807a6c19 on 2026-12-19.
2. The owner answers every decision and approval in spec.md: met (L1 to L3, D3 to D12 and
   approval 1 on 2026-12-14, the reading of their D4 and D5 notes and D10 to D12 included; D13 (b)
   on 2026-12-19). The builder is not a flip gate: the seat sets the persona lines before dispatch
   (§ Builders).
3. Cynical review round 1 (Lenses B and C), folded: met (2026-12-14; 2 blockers, 6 major, 27
   minor, every one folded). The narrow round on the rest choice across this spec and 077's
   amendment (the owner, decisions doc E3), folded: met (2026-12-14; 2 blockers, 5 major, 12
   minor across both; in this spec More's Stack hidden while a plan runs, the line under a
   cleared choice, the choice and the stop disabled together, stale words). The narrow round at
   the re-anchor (review round 2, Lenses B and C), folded: met (2026-12-19; 0 blockers, 2 major, 8
   minor, every one folded: D13 raised, US1 split into US1 and US4, `RestChoice`).
4. No operator-staged file is needed: met (every fixture and helper is written by a story).

## Refinement Record

Drafted on 2026-12-14 against `main` at bb1dee2f, cynical review round 1 folded the same day;
re-anchored on 2026-12-19 on `main` at 807a6c19, where 077 has landed (its code read for every
route, key, word and fixture), and review round 2 folded the same day (US4 split out of US1);
nothing built or run (§ What was read). Writes come from the task text. Each story that first
writes an existing file names the landed spec story that last wrote it on `main` (`merge_order`;
every such spec is in `depends_on_landed`). Later stories of this spec that write a file an
earlier one wrote follow it through their `depends_on_merged` edges (US4 writes US1's block, US3
US1's `ImagingPage.tsx` and `ImagingRunBlock.tsx`). US2, US3 and US4 build side by side and write
no file in common. Every choice the record rests on is an owner decision or approval in spec.md:
all answered (2026-12-14; D13 on 2026-12-19). The builders are not a flip gate: the seat sets
them before dispatch.

```yaml
version: 1
reviewed_revision: 807a6c19
stories:
  US1:
    tests:
      - path: crates/finder/web/src/components/ImagingPlanBlock.test.tsx
        status: new
        disposition: add
        assertion: "the button has aria-expanded false and its description is the text no targets; it follows the region Imaging run and comes before the region Imaging frame in the document; and no region Imaging plan is shown."
        decision: "spec.md:US1-S1"
      - path: crates/finder/web/src/components/ImagingPlanBlock.test.tsx
        status: new
        disposition: add
        assertion: "no button Imaging plan and no region Imaging plan are shown."
        decision: "spec.md:US1-S2"
      - path: crates/finder/web/src/components/ImagingPlanBlock.test.tsx
        status: new
        disposition: add
        assertion: "its description is the text no targets."
        decision: "spec.md:US1-S3"
      - path: crates/finder/web/src/components/ImagingPlanBlock.test.tsx
        status: new
        disposition: add
        assertion: "the button's description before the press is the text 3 targets · ready; the table Targets in the region has the column headers Target, Share and Keeps and three rows under them, whose first three cells read, in order, M45, 1 ..."
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/src/components/ImagingPlanBlock.test.tsx
        status: new
        disposition: add
        assertion: "exactly one PUT /api/imaging/plan is sent, with the body {'items':[{'target':'M45','duration_s':3600,'keep_subs':true},{'target':'NGC 752','subs':200,'keep_subs':true}]}."
        decision: "spec.md:US1-S5"
      - path: crates/finder/web/src/components/ImagingPlanBlock.test.tsx
        status: new
        disposition: add
        assertion: "exactly one PUT /api/imaging/plan is sent, with the body {'items':[]}; and once it is answered the region holds no table Targets, and the button Imaging plan's description is the text no targets."
        decision: "spec.md:US1-S6"
      - path: crates/finder/web/src/components/ImagingPlanBlock.test.tsx
        status: new
        disposition: add
        assertion: "while the answer is held the buttons Remove M42 and Remove NGC 752 are disabled, and after it is released they are enabled; and with PLAN_READY whose PUT /api/imaging/plan answers 409 with {'error':'an imaging plan is running: ..."
        decision: "spec.md:US1-S7"
      - path: crates/finder/web/src/components/ImagingPlanBlock.test.tsx
        status: new
        disposition: add
        assertion: "no button Imaging plan is shown, the region has a level-2 heading Imaging plan, and it holds no table Targets."
        decision: "spec.md:US1-S8"
      - path: crates/finder/web/src/components/ImagingPlanBlock.test.tsx
        status: new
        disposition: add
        assertion: "no button Imaging plan and no region Imaging plan are shown."
        decision: "spec.md:US1-S9"
      - path: crates/finder/web/src/planWords.test.ts
        status: new
        disposition: add
        assertion: "it answers 0 min, 0 min, 30 min, 1 h, 1 h 30 min and 12 h."
        decision: "spec.md:US1-S10"
      - path: crates/finder/web/e2e/image-plan-list.spec.ts
        status: new
        disposition: add
        assertion: "the day screenshot has more than 10,000 pixels off night red (a pixel is off night red when its red is over 226 or its green or blue is over 0) and the night screenshot has none."
        decision: "spec.md:US1-S11"
      - path: crates/finder/web/src/components/RestChoice.test.tsx
        status: new
        disposition: add
        assertion: "the checkbox is checked before the press, with no text cap the tube before sunrise; exactly one PUT /api/imaging/plan/rest_at_end is sent, with the body {'rest_at_end':false}; while its answer is held the checkbox is disabled ..."
        decision: "spec.md:US1-S12"
      - path: crates/finder/web/src/components/CalibrationBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "US9-S6's two URL lists leave out /api/imaging/plan and still equal ['/api/imaging', '/api/imaging/calibration/darks'] and then those two and '/api/imaging'"
        decision: "spec.md:Owner approvals 1"
      - path: crates/finder/web/src/components/StackBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "its two URL lists leave out /api/imaging/plan and still equal ['/api/imaging', '/api/imaging/stack'] and then those two and '/api/imaging'"
        decision: "spec.md:Owner approvals 1"
    preserved_behavior:
      - "every other 070 Image test passes unchanged: an imaging view answered on the plan's route reads as no plan (one closed Imaging plan row), and Image tools keep their rows and order (ImageRows.test.tsx:22-27, ImageCamera.test.tsx:20)"
      - "CalibrationBlock.test.tsx and StackBlock.test.tsx still prove a write is followed by one imaging read, in that order (owner approval 1)"
      - "Start imaging run stays above the page bar on both phones (image-phone.spec.ts:22-36): with no plan active the block comes after the run block"
      - "a run's by page or mcp keeps its words (ImagingRunBlock.tsx:184, McpNote.tsx:4, TopBar.tsx:51); NumberField, exported for US4, draws as before"
    checks:
      development:
        - "cd crates/finder/web && npx vitest run src/components/ImagingPlanBlock.test.tsx src/components/RestChoice.test.tsx src/planWords.test.ts"
        - "cd crates/finder/web && npm run typecheck && npm run format:check"
        - "cd crates/finder/web && npm run e2e -- --project=simulate e2e/image-plan-list.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/useImagingPlan.ts
      - crates/finder/web/src/planWords.tsx
      - crates/finder/web/src/components/ImagingPlanBlock.tsx
      - crates/finder/web/src/components/PlanNight.tsx
      - crates/finder/web/src/components/PlanProgress.tsx
      - crates/finder/web/src/components/RestChoice.tsx
      - crates/finder/web/src/components/RestChoice.test.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/test/planViews.ts
      - crates/finder/web/src/test/imagePlan.ts
      - crates/finder/web/src/components/ImagingPlanBlock.test.tsx
      - crates/finder/web/src/planWords.test.ts
      - crates/finder/web/e2e/plan.ts
      - crates/finder/web/e2e/image-plan-list.spec.ts
      - crates/finder/web/src/components/ImagingRunBlock.tsx
      - crates/finder/web/src/components/CalibrationBlock.test.tsx
      - crates/finder/web/src/components/StackBlock.test.tsx
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 075-focus-knows-tonights-optics
        other_story: US6
        disposition: merge_order
        reason: "079 depends_on_landed 075, whose US6 last changed api.ts (7338b938), still its last writer at 807a6c19"
      - path: crates/finder/web/src/components/ImagingPage.tsx
        other_spec: 070-image-holds-the-run-first
        other_story: US14
        disposition: merge_order
        reason: "079 depends_on_landed 070, whose US14 last changed ImagingPage.tsx (efe1f28e), still its last writer at 807a6c19"
      - path: crates/finder/web/src/components/ImagingRunBlock.tsx
        other_spec: 070-image-holds-the-run-first
        other_story: US6
        disposition: merge_order
        reason: "079 depends_on_landed 070, whose US6 last changed ImagingRunBlock.tsx (1261a3a7), still its last writer at 807a6c19"
      - path: crates/finder/web/src/components/CalibrationBlock.test.tsx
        other_spec: 070-image-holds-the-run-first
        other_story: US1
        disposition: merge_order
        reason: "079 depends_on_landed 070, whose US1 last changed CalibrationBlock.test.tsx (b7f49444), still its last writer at 807a6c19"
      - path: crates/finder/web/src/components/StackBlock.test.tsx
        other_spec: 070-image-holds-the-run-first
        other_story: US1
        disposition: merge_order
        reason: "079 depends_on_landed 070, whose US1 last changed StackBlock.test.tsx (b7f49444), still its last writer at 807a6c19"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "it holds three items in order; each holds two time elements, whose dateTimes are 2026-01-16T02:00:00.000Z and 2026-01-16T03:04:00.000Z, 2026-01-16T03:04:00.000Z and 2026-01-16T06:28:00.000Z, and 2026-01-16T06:28:00.000Z and ..."
        decision: "spec.md:US2-S1"
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "it holds a paragraph whose text begins Astronomical dawn at  with a time element of dateTime 2026-01-16T10:44:06.000Z and then ; sunrise at  with a time element of dateTime 2026-01-16T12:19:31.000Z."
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "it holds the text NGC 752 falls short: about 25 min of stacking expected. and no text Every target gets its share.; and with PLAN_ONE instead, it holds the text Every target gets its share.; and with PLAN_READY whose NGC 752 ..."
        decision: "spec.md:US2-S3"
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "it holds a status with the text The night needs about 22.0 GB; 950.3 GB is free.; with PLAN_FULL an alert with the text The night needs about 22.0 GB, but only 12.0 GB is free.; with PLAN_NO_FREE a status with the text The ..."
        decision: "spec.md:US2-S4"
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "it shows an alert with the text the night is over: astronomical dawn has passed, no list The night ahead and no text beginning The night needs."
        decision: "spec.md:US2-S5"
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "exactly one POST /api/imaging/plan/start is sent, with the body {}, after one GET /api/setup."
        decision: "spec.md:US2-S6"
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "no POST /api/imaging/plan/start is sent; the region holds a group Not done on Start with the text Not done on Start: Focus the imaging camera, Darks & flats. Start the imaging plan anyway? Its runs will not ask again. and ..."
        decision: "spec.md:US2-S7"
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "the region shows an alert with the text an imaging run is running: stop it first."
        decision: "spec.md:US2-S8"
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "it holds a button Plan this list again and no button Start imaging plan and no list The night ahead; pressing Plan this list again sends exactly one PUT /api/imaging/plan with the body ..."
        decision: "spec.md:US2-S9"
      - path: crates/finder/web/e2e/image-plan-night.spec.ts
        status: new
        disposition: add
        assertion: "the button Start imaging plan is visible, the page's scrollWidth is at most the viewport's width, the day screenshot has more than 10,000 pixels off night red (a pixel is off night red when its red is over 226 or its green or ..."
        decision: "spec.md:US2-S10"
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "DESIGN.md holds the line ### Imaging plan — built once, after the line ### Imaging run — built, and the texts one closed row after Imaging run, the table Targets, The night ahead, Rest the telescope when the plan ends, Start ..."
        decision: "spec.md:US2-S11"
      - path: crates/finder/web/src/components/PlanNight.test.tsx
        status: new
        disposition: add
        assertion: "it holds a checkbox Rest the telescope when the plan ends, checked, before the button Start imaging plan in the document; pressing it sends exactly one PUT /api/imaging/plan/rest_at_end with the body {'rest_at_end':false}; the ..."
        decision: "spec.md:US2-S12"
    preserved_behavior:
      - "US1's tests pass unchanged: PlanNight draws only while the plan is ready or ended"
      - "Start draws its step names as before: the StartPage tests pass unchanged"
      - "DESIGN.md's Imaging page and Imaging run sections and their pinned phrases are unchanged (imageWords.test.ts:9-27, ImagingRunBlock.test.tsx:365-370)"
    checks:
      development:
        - "cd crates/finder/web && npx vitest run src/components/PlanNight.test.tsx src/components/StartPage.test.tsx src/imageWords.test.ts"
        - "cd crates/finder/web && npm run e2e -- --project=simulate e2e/image-plan-night.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/PlanNight.tsx
      - crates/finder/web/src/components/StartPage.tsx
      - DESIGN.md
      - .impeccable/design.json
      - crates/finder/web/src/test/planNightViews.ts
      - crates/finder/web/src/components/PlanNight.test.tsx
      - crates/finder/web/e2e/image-plan-night.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/StartPage.tsx
        other_spec: 075-focus-knows-tonights-optics
        other_story: US6
        disposition: merge_order
        reason: "079 depends_on_landed 075, whose US6 last changed StartPage.tsx (7338b938), still its last writer at 807a6c19"
      - path: DESIGN.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US6
        disposition: merge_order
        reason: "079 depends_on_landed 075, whose US6 last changed DESIGN.md (7338b938), still its last writer at 807a6c19"
      - path: .impeccable/design.json
        other_spec: 075-focus-knows-tonights-optics
        other_story: US6
        disposition: merge_order
        reason: "079 depends_on_landed 075, whose US6 last changed .impeccable/design.json (7338b938), still its last writer at 807a6c19"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "it holds a status whose text begins Imaging M42, target 2 of 3. Until  with one time element of dateTime 2026-01-16T06:28:00.000Z; the table Progress has the column headers Target, Stacked and Status and three rows under them: ..."
        decision: "spec.md:US3-S1"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "it holds a status whose text is Waiting: NGC 752 can start at  followed by one time element of dateTime 2026-01-16T06:30:00.000Z and a full stop; the table Progress's second row's Stacked cell reads 3 h 20 min and its Status ..."
        decision: "spec.md:US3-S2"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "it holds an alert with the text Two runs in a row saved no stack: Track is off, and the plan tries again every 15 minutes for up to 90 minutes., and the list Alerts holds one item, whose text ends Focus needs you on M42: going ..."
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "it holds a status with the text Astronomical dawn: the imaging plan ended. The telescope rests due north at 16°, with the cooler off.; with PLAN_CAP an alert with the text Every target has had its share, or none can run again ..."
        decision: "spec.md:US3-S4"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "the list Alerts holds two items, the first holding a time element of dateTime 2026-01-16T03:40:00.000Z and the text The console restarted while the imaging plan ran; it carries on., the second a time element of dateTime ..."
        decision: "spec.md:US3-S5"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "no POST is sent yet; the region holds a group Stop the imaging plan with the text Still rest the telescope? It moves due north to 16° and the cooler turns off. and the buttons Stop and rest the telescope, Stop and leave it ..."
        decision: "spec.md:US3-S6"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "the group's text begins Still rest the telescope? It moves due south to 16°."
        decision: "spec.md:US3-S7"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "the region shows an alert with the text this console runs no imaging plan."
        decision: "spec.md:US3-S8"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "no button Start imaging run, no text Track is still on: the top bar's Stop stops the mount., no region Imaging frame, no region Preview frames and no region Stack are shown; the list Image tools holds no button Focus, Centre ..."
        decision: "spec.md:US3-S9"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "it holds the text Started by the imaging plan and no button Stop imaging run; after pressing More, the region More holds no region Stack and no button Stop stacking; and with V_PLAN_PAUSED as the view, it holds the buttons ..."
        decision: "spec.md:US3-S10"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "the button Start imaging run and the region Imaging frame are shown."
        decision: "spec.md:US3-S11"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "no region Imaging run is shown; and with V_UNFINISHED as the view, the page shows an alert with the text The last imaging run did not finish: the console stopped while it ran. Its subs are in ..."
        decision: "spec.md:US3-S12"
      - path: crates/finder/web/e2e/image-plan-run.spec.ts
        status: new
        disposition: add
        assertion: "the page's scrollWidth is at most the viewport's width in both, the day screenshot has more than 10,000 pixels off night red (a pixel is off night red when its red is over 226 or its green or blue is over 0), and both night ..."
        decision: "spec.md:US3-S13"
      - path: crates/finder/web/src/components/PlanProgress.test.tsx
        status: new
        disposition: add
        assertion: "it holds a checkbox Rest the telescope when the plan ends, checked, before the button Stop imaging plan in the document; pressing it sends exactly one PUT /api/imaging/plan/rest_at_end with the body {'rest_at_end':false}, and ..."
        decision: "spec.md:US3-S14"
    preserved_behavior:
      - "with no plan active, Image is laid out as 070 built it and the block stays after the run block: every 070 test passes unchanged"
      - "the run block without the plan prop behaves as before: ImagingRunBlock.test.tsx, RunStages.test.tsx and RunDone.test.tsx pass unchanged"
      - "US1's tests pass unchanged, RestChoice.test.tsx included"
    checks:
      development:
        - "cd crates/finder/web && npx vitest run src/components/PlanProgress.test.tsx src/components/ImagingRunBlock.test.tsx src/components/ImagingPage.test.tsx"
        - "cd crates/finder/web && npm run e2e -- --project=simulate e2e/image-plan-run.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/PlanProgress.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/components/ImagingRunBlock.tsx
      - crates/finder/web/src/test/planRunViews.ts
      - crates/finder/web/src/components/PlanProgress.test.tsx
      - crates/finder/web/e2e/image-plan-run.spec.ts
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US4:
    tests:
      - path: crates/finder/web/src/components/ImagingPlanAdd.test.tsx
        status: new
        disposition: add
        assertion: "the button has aria-expanded true and the region Imaging plan holds a textbox Target, a group Share of three buttons Time (aria-pressed true), Until it sets and Subs (aria-pressed false), an empty number field (role ..."
        decision: "spec.md:US4-S1"
      - path: crates/finder/web/src/components/ImagingPlanAdd.test.tsx
        status: new
        disposition: add
        assertion: "exactly one PUT /api/imaging/plan is sent, with the body {'items':[{'target':'M45','duration_s':3600,'keep_subs':true},{'target':'M42','until_set':true,'keep_subs':false},{'target':'NGC ..."
        decision: "spec.md:US4-S2"
      - path: crates/finder/web/src/components/ImagingPlanAdd.test.tsx
        status: new
        disposition: add
        assertion: "the two bodies sent are, in order, {'items':[{'target':'M81','until_set':true,'keep_subs':true}]} and {'items':[{'target':'M45','duration_s':3600,'keep_subs':true},{'target':'M82','subs':150,'keep_subs':true}]}, and the region ..."
        decision: "spec.md:US4-S3"
      - path: crates/finder/web/src/components/ImagingPlanAdd.test.tsx
        status: new
        disposition: add
        assertion: "after each press the region shows one alert, with the text, in turn, Give a target: a catalog id such as M42, or a planet's name., Minutes must be from 5 to 720., Minutes must be from 5 to 720. and Subs must be a whole number ..."
        decision: "spec.md:US4-S4"
      - path: crates/finder/web/src/components/ImagingPlanAdd.test.tsx
        status: new
        disposition: add
        assertion: "the region shows an alert with the text unknown target 'M999', the textbox Target still holds M999, and the table Targets still holds three rows under its headers."
        decision: "spec.md:US4-S5"
      - path: crates/finder/web/src/components/ImagingPlanAdd.test.tsx
        status: new
        disposition: add
        assertion: "once it is answered the region still holds the textbox Target and the button Add target."
        decision: "spec.md:US4-S6"
      - path: crates/finder/web/src/components/ImagingPlanAdd.test.tsx
        status: new
        disposition: add
        assertion: "while the answer is held the button Add target is disabled, and after it is released it is enabled."
        decision: "spec.md:US4-S7"
      - path: crates/finder/web/src/components/ImagingPlanAdd.test.tsx
        status: new
        disposition: add
        assertion: "it holds no textbox Target, no group Share and no button Add target."
        decision: "spec.md:US4-S8"
      - path: crates/finder/web/e2e/image-plan-add.spec.ts
        status: new
        disposition: add
        assertion: "before the Remove the table Targets holds one row whose first three cells read M42, 1 h and every sub, GET /api/imaging/plan read by the test answers a view whose first item has target M42 and duration_s 3600, the region shows ..."
        decision: "spec.md:US4-S9"
      - path: crates/finder/web/e2e/image-plan-add.spec.ts
        status: new
        disposition: add
        assertion: "the region's group Share and button Add target are visible, the day screenshot has more than 10,000 pixels off night red (a pixel is off night red when its red is over 226 or its green or blue is over 0) and the night ..."
        decision: "spec.md:US4-S10"
    preserved_behavior:
      - "US1's tests pass unchanged: the Add form sits between the table Targets and the night ahead, and no US1 scenario names its controls"
      - "the run block's NumberField draws as before; ImagingRunBlock.test.tsx passes unchanged"
    checks:
      development:
        - "cd crates/finder/web && npx vitest run src/components/ImagingPlanAdd.test.tsx src/components/ImagingPlanBlock.test.tsx"
        - "cd crates/finder/web && npm run typecheck && npm run format:check"
        - "cd crates/finder/web && npm run e2e -- --project=simulate e2e/image-plan-add.spec.ts e2e/image-plan-list.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImagingPlanBlock.tsx
      - crates/finder/web/src/components/ImagingPlanAdd.test.tsx
      - crates/finder/web/e2e/image-plan-add.spec.ts
    no_write_reason: ""
    shared_writes: []
    open_questions: []
```
