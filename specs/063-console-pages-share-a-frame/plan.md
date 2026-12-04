# Implementation Plan: The Console's Pages Share a Frame

**Branch**: `063-console-pages-share-a-frame` | **Date**: 2026-12-01 | **Spec**: `spec.md`

## Summary

The page gains one frame. A new Start page at `/start` reads 062's checklist
(`GET /api/setup`) and shows the session kind and one card per step, each holding today's tool
for that step (the site form, the finder camera's focus aid, the mount and pointing model, the
aim tap, the finder alignment, the imaging camera's focus block, the calibration block) with
062's actions (skip, keep, redo, the switch of kind with its stop question, the four resets).
The typed pages show only once the session says a kind is set (the owner's D1): with no
`session_kind`, `/`, `/imaging` and any other typed path open Start, and before the session's
first read a typed path shows Start's body; once a kind is set `/` opens Observe (today's
console view) and `/imaging` Image. Each night a fresh tab opens Start until tonight's
solving evidence is in (062's `times.solving`, the end of tonight's first 30 s of steady live
solves, kept for the night), then the typed page; a page opened in the tab always opens (the
owner, 2026-12-03). Two server stories lead the chain: US14 shows that evidence as
`solving_at` in the checklist's view, and US16 records it when the solves come, not only when
the checklist is read; the rule counts a run already going at tonight's start or at *Start setup
again* 30 s after it (the owner's answer 7, which changes 062's rule and so its
`finder_focus` step), only while the run's frames still solve (review round 4); App reads it with the checklist it already reads at load. A page
bar, `Pages`, its links by kind (Start; Start and
Observe; Start, Observe and Image), sits at the window's bottom on a phone and in the top bar
from 80rem, replacing the top bar's Imaging link. A status bar under the top bar reads 071's
`GET /api/status` every 5 s and opens a Status panel. Setup's evening sections (the site, the
field warning, the mount and pointing model, the aim tap) live on Start's cards alone; Setup
becomes Settings at `/settings`, and `/setup` opens Start. The site chip opens Start while no
kind is set and leaves the top bar once one is (D9). Start, Settings and Tools get two columns
from 64rem. Every existing test that opened today's view gets a session kind and, where it
reads that view at load, a checklist holding tonight's solving evidence; the shared browser
consoles get a kind before their files, the simulated one once it holds that evidence; the
browser tests on the consoles that never solve live open Observe from the page bar; and the
tests that drove Setup's evening sections drive them where they now live (§ Test impact).
063 is no longer page-only: US14 and US16 change `crates/finder/src/setup.rs` and
`crates/finder/src/session.rs`, and add one README sentence (US14) and one Rust test file
each; no route
or MCP tool is added, no existing Rust test changes, and no npm package is added. US15 fixes
the design file's five entries that still place a part on Setup.

## Technical Context

- **Language**: TypeScript, React 19, Vite, Tailwind, Vitest with Testing Library (jsdom),
  Playwright (Chromium), in `crates/finder/web`.
- **Crates touched**: `crates/finder/web/` (the page and its committed `dist`), and in
  US14 and US16 `crates/finder` itself: `src/setup.rs`, `src/session.rs`, `README.md` and
  `tests/console/` (Rust, `cargo nextest` and clippy in the gates). `DESIGN.md`,
  `.impeccable/design.json` and `GLOSSARY.md` at the root (US8, US15).
- **Server routes read**: 062's `GET /api/setup`, `PUT /api/setup/kind`,
  `POST /api/setup/steps/{id}`, `POST /api/setup/reset`, `GET /api/overrides`,
  `DELETE /api/overrides/{setting}` and `session_kind` in `GET /api/session` (062 FR-004 to
  FR-010, FR-020 to FR-023); `solving_at` in the checklist's view, which US14 adds (FR-042,
  FR-043); 071's `GET /api/status`
  (`crates/finder/src/status.rs:905-945`); today's `POST /api/model/reset`
  (`crates/finder/web/src/api.ts:1178`) and `/api/mcp` (`crates/finder/web/src/App.tsx:62-80`).
  Every path without a dot answers the page (`crates/finder/src/api.rs:2054-2065`), so `/start`
  and `/settings` need nothing of the server.
- **Testing**: Vitest page tests over stubbed `fetch`; Playwright on simulated consoles; a new
  Playwright project, `setup`, with a simulated console of its own for 063's browser tests,
  which set its visual kind; three setup projects, `kind-default`, `kind-session` and
  `kind-simulate`, which give the shared consoles the imaging kind before their files and
  wait for a simulated console's `solving_at`; and in US14 one Rust test file of the
  console's tests, `crates/finder/tests/console/setup_solving.rs`, on simulated consoles and
  a fixed clock.
- **Constraints**: no host name, network name, place, observer coordinates, CPU count or
  machine timing in any committed text; fixtures use 40° N 75° W and the documentation numbers
  the existing tests use.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, solving and every server judgement are untouched: US14 records 062's solving evidence by 062's own rule when the solves come, rather than only when the checklist is read, and shows it; the page shows 062's and 071's views as they answer. |
| II. Never weaken a gate | No golden, recorded fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited; the `test` gate's `cargo nextest` and the `lint` gate's clippy and docs already cover US14's Rust. Every edit of an existing test is owner approval 1, 2, 6, 7 or 8: a page's new name, a session kind and a checklist holding tonight's solving evidence (healthy setup), a press of the page bar's `Observe` on a console that never solves live, or a section's new host, keeping the test's checks; the hand-written `src/test/targets.ts` gains one field (approval 6); no existing Rust test changes; every other existing test passes unchanged (§ Shapes that existing tests pin, § Test impact). `playwright.config.ts` gains four projects and a server (owner approval 3). `dist` is rebuilt by every story that changes the page and checked by the gate's freshness command. |
| III. Tests first, independent expectations | Oracles: 062's FR-010 view shape and words, 071's FR-005 and FR-008 view shape, the fixtures written in spec.md's definitions, and the scenarios' words. No test reads a constant of page code for an expected value; the status test's round trip comes from the stub's own delay. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `package.json`, `package-lock.json`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. US14's write to `session.json` follows `update_setup`'s path (`crates/finder/src/session.rs:2060-2072`): written before it is committed. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no network): a router or a status-bar component in the page's dependencies (`crates/finder/web/package.json`: React, Vite, Tailwind, Testing Library, Playwright; no router, none needed for five paths, as 031 found for `/imaging`; the page already uses the History API and native `<dialog>`) and in the repository's `reference-solutions/` (solvers only). Taken: none as a dependency (the constitution adds no npm package). Reused inside the repository where it makes stories smaller: one `PageLink` (US1) for the plain-left-press handler, used by Start's foot, the page bar and ③'s link (today's three copies in `TopBar.tsx` and two in `SetupPage.tsx` stay: US2 drops the Imaging anchor whole and changes only the reticle's `href`, and US7 only the Setup anchor's `href` and word, leaving Settings' `Tools` and `Back to console` anchors as they are, so swapping any of them for a `PageLink` would add about 0.4 KB of diff to its story, not save it); one `usePolling` (US1) for `useSetup` and `useStatus`, following `useSession`'s visible-only cadence; the sheets' pattern (`TargetSheet.tsx`) for the Status panel. No licence changes. |

## Project Structure

```text
crates/finder/src/setup.rs                        US14 (`solving_at` in SetupView, the helper
                                                  `solving_evidence`; `tonight` shared), US16
                                                  (`keep_solving` in `checklist`'s closure)
crates/finder/src/session.rs                      US14 (the run's last live frame), US16
                                                  (the record at the receipt, its back-off)
crates/finder/README.md                           US14 (one sentence in ## Setup checklist)
crates/finder/tests/console/main.rs               US14 (`mod setup_solving;`), US16
                                                  (`mod setup_solving_record;`)
crates/finder/tests/console/setup_solving.rs      US14 new
crates/finder/tests/console/setup_solving_record.rs   US16 new
crates/finder/web/src/api.ts                      US17 (setup view with `solving_at`, kind,
                                                  `getSetup`), US1 (`putSetupKind`), US9
                                                  (session_kind), US3 (step), US20 (reset),
                                                  US21 (overrides), US22 (status)
crates/finder/web/src/useSession.ts               US9 (session_kind passed on)
crates/finder/web/src/usePolling.ts               US17 new (read at mount, every 5 s while visible)
crates/finder/web/src/useSetup.ts                 US17 new
crates/finder/web/src/useSetup.test.ts            US17 new (US17-S1, the reader; US17-S3, the rig)
crates/finder/web/src/useStatus.ts                US22 new
crates/finder/web/src/useStatus.test.ts           US22 new
crates/finder/web/src/components/PageLink.tsx     US1 new (an `<a href>` that navigates on a plain left press)
crates/finder/web/src/test/frame.ts               US17 new (the rig's `stub` and `rig` with its
                                                  kind rule, sessions, R, V, I, N); US13 (V0,
                                                  I0), US21 (O), US5 (imaging views), US22 (S) add
crates/finder/web/src/test/targets.ts             US9 (SESSION's kind, approval 6)
crates/finder/web/src/App.tsx                     US1 (/start, useSetup), US9 (the paths by
                                                  kind), US18 (Start's body before the first
                                                  read, the frame picker's rule, the session
                                                  re-read), US2 (bar), US19 (sticky top), US13
                                                  (a load's first choice by `solving_at`), US5
                                                  (`live` and `onSession` to Start), US6
                                                  (useStatus), US12 (panel), US11 (the site chip
                                                  only with no kind, to Start; Set your site to
                                                  Start), US7 (/settings), US26 (/setup)
crates/finder/web/src/index.css                   US2 (the bar's height kept clear), US19 (the
                                                  frame's heights), US6 (the status bar's 2rem)
crates/finder/web/src/components/StartPage.tsx    US1 new; US18 (onKind), US3 (the cards'
                                                  actions), US20 (switch, More), US4 (①), US21
                                                  (③), US5 (② ④ ⑤ ⑥ ⑦), US12 (① Open Status),
                                                  US24 (wide)
crates/finder/web/src/components/PageBar.tsx      US2 new; US19 (its height, FR-011)
crates/finder/web/src/components/TopBar.tsx       US2 (bar, no Imaging link, reticle), US19
                                                  (the row's own cap), US6 (status bar), US12
                                                  (the status bar's opener from App,
                                                  `onStatus`), US11 (the site chip only while no
                                                  kind is set), US7 (Settings link)
crates/finder/web/src/components/GuidanceBlock.tsx   US11 (Set your site on Start)
crates/finder/web/src/components/Chart.tsx, TargetSheet.tsx, FramePicker.tsx   US19 (heights);
                                                  Chart.tsx US6 (the legend behind `Layers`
                                                  below 40rem, FR-049)
crates/finder/web/src/components/ChartHeader.tsx  US6 (no field line and no `Solved in` below
                                                  40rem, FR-048)
crates/finder/web/src/components/SiteSection.tsx  US4 new (moved from SetupPage.tsx)
crates/finder/web/src/components/SetupPage.tsx    US4 (SiteSection), US10 (no site, no field
                                                  warning), US23 (no model, no aim tap), US7
                                                  (Settings), US24 (wide)
crates/finder/web/src/components/FocusTool.tsx    US5 (`camera`)
crates/finder/web/src/components/ToolsPage.tsx    US24 (wide)
crates/finder/web/src/components/StatusBar.tsx    US6 new; US12 (the press, aria-haspopup)
crates/finder/web/src/components/StatusPanel.tsx  US12 new
crates/finder/web/src/components/StartPage.test.tsx      US1 new
crates/finder/web/src/components/PagePaths.test.tsx      US9 new
crates/finder/web/src/components/PageFirstRead.test.tsx  US18 new
crates/finder/web/src/components/FreshTab.test.tsx       US13 new
crates/finder/web/src/components/PageBar.test.tsx        US2 new
crates/finder/web/src/components/StartActions.test.tsx   US3 new
crates/finder/web/src/components/StartSwitch.test.tsx    US20 new
crates/finder/web/src/components/StartCards.test.tsx     US4 new
crates/finder/web/src/components/StartFirstSolve.test.tsx   US21 new
crates/finder/web/src/components/StartTools.test.tsx     US5 new
crates/finder/web/src/components/StatusBar.test.tsx      US6 new
crates/finder/web/src/components/StatusPanel.test.tsx    US12 new
crates/finder/web/src/components/SettingsSections.test.tsx   US10 new
crates/finder/web/src/components/SettingsModel.test.tsx  US23 new
crates/finder/web/src/components/SiteOnStart.test.tsx    US11 new
crates/finder/web/src/components/SettingsPage.test.tsx   US7 new
crates/finder/web/src/components/OldSetupPath.test.tsx   US26 new
crates/finder/web/src/frameWords.test.ts                 US8 new
crates/finder/web/src/designPlaces.test.ts               US25 new
crates/finder/web/src/designFile.test.ts                 US15 new
crates/finder/web/src/App.test.tsx and the component files approval 6 names   US9 (approval 6)
crates/finder/web/src/App.{calm,live,rotation,target}.test.tsx   US18 (approval 6: `/api/setup` answered)
crates/finder/web/src/components/ImagingPage.test.tsx    US9 (approval 6), US2 (approval 1)
crates/finder/web/src/components/{FieldWarning,FieldDatabases}.test.tsx   US10 (approval 7)
crates/finder/web/src/components/{AimTap,AimSource,MountSection,RecordingSection}.test.tsx   US23 (approval 7)
crates/finder/web/src/components/GuidanceBlock.test.tsx   US11 (approval 8)
crates/finder/web/src/components/{SetupPage,ImagingCameraSection,McpSection,McpNote,
  MountSkyBanner,StopButton,StopTrack,ToolsPage}.test.tsx   US9, US18, US10, US23, US7 and US26 (approvals 6, 7, 2)
crates/finder/web/playwright.config.ts            US17 (projects `kind-*`), US19 (project `setup`)
crates/finder/web/e2e/kind.setup.ts               US17 new (the shared consoles' kind, a simulated
                                                  console's `solving_at`)
crates/finder/web/e2e/frame.ts                    US19 new (shared helpers, not a spec file;
                                                  `enableNight`; `setKind` waits for
                                                  `solving_at`); US6 adds T2, T3
crates/finder/web/e2e/frame-pages.spec.ts         US19 new
crates/finder/web/e2e/frame-fresh.spec.ts         US13 new
crates/finder/web/e2e/frame-start.spec.ts         US20 new
crates/finder/web/e2e/frame-status.spec.ts        US6 new
crates/finder/web/e2e/observe-phone.spec.ts       US6 new (the owner's phone, 448 by 838)
crates/finder/web/e2e/frame-panel.spec.ts         US12 new
crates/finder/web/e2e/frame-settings.spec.ts      US24 new
crates/finder/web/e2e/imaging.spec.ts             US18 (:37, approval 6), US2 (:54, approval 1)
crates/finder/web/e2e/imaging-preview.spec.ts     US18 (:37, approval 6)
crates/finder/web/e2e/{console,night-legibility,live-off}.spec.ts   US13 (approval 6); console
                                                  US6 (`open`'s wait, the phone's first
                                                  screen, approval 9)
crates/finder/web/e2e/{session,goto,simulate}.spec.ts   US13 (session's `openConsole`, approval
                                                  6), US6 (session's phone first screen,
                                                  approval 9), US10 (session, approval 7), US23 (goto,
                                                  simulate, approval 7), US11 (session,
                                                  approval 8), US7 (session, goto) and US26 (simulate)
                                                  (approval 2)
crates/finder/web/e2e/{mcp,tools}.spec.ts         US7 (mcp), US26 (tools) (approval 2)
crates/finder/web/dist                            every story that changes the page's source
DESIGN.md, .impeccable/design.json, GLOSSARY.md   US8; DESIGN.md US25 (nine placings);
                                                  .impeccable/design.json US15 (five entries)
```

## Interfaces

### `api.ts` (US17, US1, US9, US3, US20, US21, US22)

```ts
export type SessionKind = "visual" | "imaging";
export interface SetupStep {
  id: string; // 062's StepId; an id the page does not know is shown by its id
  state: "done" | "not_done" | "skipped";
  reason: string | null;
  unavailable: string | null;
  optional?: boolean;
  note?: string;
  check?: string;
  kept?: { what: string; from: number | null };
  missing?: string[];
  checks?: string[];
  flats?: "present" | "missing";
}
export interface SetupReset { what: string; name: string; clears: string }
export interface SetupView {
  kind?: SessionKind; kind_set_at?: number; needs_kind: boolean; simulated: boolean;
  steps: SetupStep[]; next: string | null; counts: { done: number; of: number }; resets: SetupReset[];
  solving_at?: number; // US14's tonight's solving evidence (FR-043); read by App from US13 (FR-042)
}
/** null for any answer that is not 200 with an object under `setup` (FR-002); never throws. */
export async function getSetup(): Promise<SetupView | null>;
/** 062 answers every setup write `{"setup": view}` (setup.rs `write_kind` at 59f1a82d). On 200
 *  resolves `{ setup }`, the view under `setup` or null by FR-002's rule; on a 409 whose body
 *  holds a `running` list, `{ running }`; throws ApiError(error) on any other refusal
 *  (FR-001, FR-003, FR-018). */
export async function putSetupKind(kind: SessionKind, stop?: boolean): Promise<{ setup: SetupView | null } | { running: string[] }>;
/** Each resolves the view under `setup` of its 200 answer, or null; throws ApiError(error) on a refusal. */
export async function postSetupStep(id: string, action: "skip" | "unskip" | "keep" | "redo" | "push_to_only" | "with_mount"): Promise<SetupView | null>; // US3, US4
export async function postSetupReset(what: "setup" | "aim_point"): Promise<SetupView | null>; // US20; night and fixed use resetModel
export interface FinderOverride { setting: string; value: number | "auto"; recommended: number | "auto"; override: boolean; auto_now?: number }
export async function getOverrides(): Promise<FinderOverride[] | null>; // US21: null unless `overrides` is a list
export async function deleteOverride(setting: string): Promise<void>; // US21
export type StatusState = "up" | "look" | "down"; // US22
export interface StatusRow { key: string; name: string; state: StatusState; words: string; model?: string; short?: string }
export interface StatusGroup { name: string; state: StatusState; short?: string; rows: StatusRow[] }
export interface StatusView { state: StatusState; summary: string; up: number; look: number; down: number; groups: StatusGroup[] }
// ObservingSession gains `session_kind?: SessionKind` (US9; 062 FR-006), and useSession's read
// passes it on only when the body holds one, as it passes the other optional fields:
// crates/finder/web/src/useSession.ts:29-53 keeps only the fields it names (US9).
// FR-042 (US13) reads SetupView.solving_at from useSetup's first good answer, never the
// session's `field`.
```

### The checklist's `solving_at` (US14 and US16, Rust)

```rust
// crates/finder/src/setup.rs: SetupView gains, after `resets`,
#[serde(skip_serializing_if = "Option::is_none")]
pub solving_at: Option<f64>, // record.times.solving while it is >= `after` and a kind is set
// `checklist` fills it from the record it already computes (setup.rs:205-229), so the route,
// the setup writes and the four MCP tools that answer the view carry it with no other change.
// `tonight` (setup.rs:710-736) becomes pub(crate) for the session's use below.
// The one helper both callers SHALL use (US14 writes it; US16's record calls it), pure,
// replacing the rule at setup.rs:225-229:
pub(crate) fn solving_evidence(
    run: (f64, f64),     // the run's start and its last live frame (`live_runs`)
    after: f64,          // tonight's start or the last Start setup again (setup.rs:206-207)
    moving: bool,        // no site and no Start setup again within it: `after` is now - 12 h
    kept: Option<f64>,   // record.times.solving
) -> Option<f64> {
    if kept.is_some_and(|at| at >= after) { return None; } // tonight holds evidence
    let (since, last) = run;
    let due = since.max(after) + 30.0;                       // answer 7
    (due <= last).then_some(if moving && since < after { last } else { due }) // clippy: then_some
}
// `due <= last` holds only while the run's frames still solve at its evidence time, and
// implies 062's `at <= now`; `due >= after` always holds.
```

**The run's last live frame.** `Values` (`crates/finder/src/session.rs:780-783`) gains
`solving_last: Option<f64>`, in memory only like `solving_since`: `receive_live_frame` sets it
to the receipt's `time` where it sets `solving_since` (`crates/finder/src/session.rs:1905-1911`,
a fresh receipt) and clears it where it clears `solving_since`. When frames stop arriving
both stay as they were, so a stopped run's last live frame stays before any later
`after`, and the helper never counts it. `live_runs` (`crates/finder/src/session.rs:1931-1936`)
returns the run as `(since, last)` beside `failing_since`; its only caller is `checklist`
(`crates/finder/src/setup.rs:215`).

**The record at the solve (US16).** `receive_live_frame` holds the session's `values` guard, a
`std::sync::Mutex`, from its first line (`crates/finder/src/session.rs:1897`) to its end.
Under that guard, after it updates the run, for a fresh receipt at least 30 s into its run
(`time >= since + 30`, which the helper needs in any case, so `tonight` is computed only
then) while `values.setup.kind` is set, it computes `after` and `moving` from `values.site`
and `values.setup.again_at` at `time` as `checklist` does (setup.rs:206-207) and calls the
helper with `(since, time)`. When the helper answers `Some(at)` and no failed write's
back-off is running, it clones `values`, sets the clone's `setup.times.solving` to `at`,
writes the clone with `write_state` (`crates/finder/src/session.rs:2361-2403`, the free
function `update_setup` calls; a session with no state file only commits, as there), and
only on success assigns `values.setup.times.solving`.
Write first, then commit, as `update_setup` (`crates/finder/src/session.rs:2060-2072`) and
`edit` do, and for their reason: memory never holds evidence the file lacks, so a failed
write leaves the console and `session.json` agreeing and the rule still due, and every
other writer of `session.json` holds the same guard while it writes, so none interleaves.
It SHALL NOT call `update_setup`, `setup_record`, `live_runs` or anything else that locks
`values` (a second lock of a `std::sync::Mutex` on the same thread hangs the live task), and
it takes no other lock, so US16 adds no lock order. A failed write is reported on stderr
(`could not persist setup's live evidence`, as `crates/finder/src/setup.rs:303` reports the
checklist's) and starts a 60 s back-off: `values` gains `solving_retry: Option<f64>`, in
memory only, set to the failure's `time` plus 60, and the receipt path does not write while
`time` is before it; so a refusing disk costs one write and one line a minute while a run
lasts, not one per frame. The checklist's reads still record the evidence by their own
write, as 062's do.

**`checklist`'s write.** It reads the run from `live_runs` and calls the same helper with
the record it cloned at `crates/finder/src/setup.rs:193` (US14). Its one write
(`crates/finder/src/setup.rs:295-307`) changes in its closure alone, in US16: inside
`update_setup`'s closure, under the guard, it sets `record.times.solving` to what a second
pure helper answers, `keep_solving(stored: Option<f64>, read: Option<f64>, after: f64) ->
Option<f64>` (the record's value while it holds one at or after `after`, else the read's),
so evidence recorded at the solve between the clone and the write stands, and the closure
returns the record's `times.solving`, which the view then shows. No await lies between the
clone and the write, so no test runtime can put a receipt between them: the rule is bitten
by `keep_solving`'s own `#[cfg(test)]` test, in a module of its own in `setup.rs` (063-P-5).
In US14, before any receipt writes, the closure stays 062's. So `checklist` and the record at the solve
cannot differ, and 062's step `finder_focus` (`crates/finder/src/setup.rs:310-319`) reads
the same `times.solving` and follows.

**How often it writes.** With a site, `after` moves only at the solar transit and at *Start
setup again*, and the helper answers nothing while tonight holds evidence: at most one write
per run per night, and one more after each *Start setup again* while the run goes on. With
no site, `after` is `now - 12 h`: a run's evidence `due` leaves that window 12 h after it,
when the run, older than 12 h by then, is recorded at its last live frame (`moving`), which
leaves the window 12 h later again: at most one write per 12 h while a run lasts. A run whose
frames stopped is never recorded for a tonight that began after its last live frame, by
either caller.
The README's `## Setup checklist` gains US14-S4's sentence after its `GET /api/setup`
sentence (US14; it says the console keeps `solving_at` for the night, true from US14 on); `setup_status`'s description and the README's tool line stay ("as GET /api/setup
does").

Every write uses `headers: { "Content-Type": "application/json" }` and `JSON.stringify` of
exactly the body the scenario names; `putSetupKind` sends `stop` only when true. After a setup
write answers `200`, the page shows the view it answered and reads again (FR-001); the page
rig's `GET /api/setup` then answers that same view, so both agree.

### Hooks

- `usePolling(read, ms)` (`src/usePolling.ts`, US17): calls `read` at mount, then every `ms` by
  `setInterval`, skipping a tick while `document.visibilityState` is `hidden` and calling it
  again on `visibilitychange` to visible, as `useSession` does
  (`crates/finder/web/src/useSession.ts:86-112`).
- `useSetup()` (`src/useSetup.ts`, US17): `{ setup: SetupView | null; show(view): void;
  refresh(): Promise<void> }`. Called once, in `App` (from US1), and in US17's own test by
  `renderHook` over the rig's `stub`; reads through `usePolling(…, 5000)`;
  keeps the last good view (FR-001, FR-002); `show` puts a write's answered view in place.
  Start and the page bar take its `setup`.
- `useStatus()` (`src/useStatus.ts`, US22; called once in `App` from US6): `{ status: StatusView | null; readAt: number | null }`.
  Reads through `usePolling(…, 5000)`; measures each read with `performance.now()` and keeps
  the last good read's whole milliseconds for the next query; builds
  `/api/status?round_trip_ms=<n>&device_time=<t>` with `(Date.now() / 1000).toFixed(3)`
  (FR-027). Its test fakes `Date` and `performance` with the timers.

### Components

- `PageLink({ href, onNavigate, ...anchor })` (`src/components/PageLink.tsx`, US1): an
  `<a href>` that calls `onNavigate(href)` on a plain left press and lets any other press
  through (as `crates/finder/web/src/components/TopBar.tsx:64-76` does).
- `StartPage({ session, live, setup, show, refresh, onNavigate, onKind, onSession, onStatus })` (US1;
  `onKind` US18, `live` and `onSession` US5, `onStatus` US12): a `<main>` with, in this document order, the heading, the group `Session
  kind`, the region `Setup checklist` and the foot, `<nav aria-label="Start's foot">`. Each
  card is a `<section aria-label={name}>` whose header is a `<button aria-label={name}
  aria-expanded aria-describedby={stateWordId}>` holding the glyph (`aria-hidden`), the name,
  `optional` and the state word. The open card is component state: set to `setup.next` at the
  first view with a kind and whenever `setup.kind` changes; a header press toggles. US3 adds
  the cards' actions, US20 the dialog and More (inside the foot); US4, US21 and US5 the bodies; US12 the `Open
  Status` button in ①. The circled numbers are `①②③④⑤⑥⑦`, by place. `live` is App's
  (`crates/finder/web/src/App.tsx:36`), handed to the aim tap (FR-026). `onKind` is App's,
  called once a kind's write answers `200`: at a typed path it first replaces the path by
  `/start` with its query and hash, then calls the session's `refresh` (FR-041).
  `onSession` is App's session `refresh`, handed to Track's control in ⑤ of an imaging
  session as its `onChange`, as the guidance hands it (FR-024).
- `PageBar({ shown, kind, setup, paired, onNavigate })` (US2): `shown` the page shown (`start`
  while Start's body shows at a typed path, FR-040), `kind` the session's `session_kind`;
  its links by FR-009's table, kept in one constant so an answer from the owner changes one
  place. `<nav aria-label="Pages">` rendered by `TopBar` inside the top bar's row, before the McpNote and Stop wrapper; below 80rem
  `fixed inset-x-0 bottom-0` with the safe-area padding; from 80rem static in the row. Each link
  a `PageLink`. The Start badge `<span aria-hidden="true">2/5</span>` and a visually hidden
  description span referenced by `aria-describedby`. In US19 the top bar's row drops `.page-width`
  for `mx-auto max-w-[90rem]`, so the chart's aspect never caps it (FR-011).
- `StatusBar({ status, onOpen })` (US6; `onOpen` and `aria-haspopup="dialog"` US12): rendered
  by `TopBar` under the top bar's row, a full-width `<button aria-label={"Status: " +
  summary}>`, 2rem tall, `overflow-hidden whitespace-nowrap` (`Status` before the first view);
  items `<span data-state>` with an `aria-hidden` SVG shape, the group's name and its `short`;
  the up items and the shorts carry `max-xl:hidden`, the count and `All up` `xl:hidden`, and,
  while three or more groups are not up, the names `max-xl:hidden` too (FR-028). Until US12
  its press does nothing (FR-028); US12 keeps the panel's open state in `App` and threads its
  opener through `TopBar`'s new prop `onStatus` to `StatusBar`'s `onOpen`, the one way from
  App to the bar (no module store, no DOM event). `StatusPanel({ status, readAt, onClose })` (US12): `<dialog open
  aria-labelledby>` (never `showModal`, and not in the
  document while closed), fixed between `--frame-top` and `--page-bar`, its shapes `<svg
  role="img" aria-label="Up|Look at this|Down">`.
- `SiteSection({ session, put })` (US4): today's site form
  (`crates/finder/web/src/components/SetupPage.tsx:138-183`) with its state, `save`, `locate`
  and messages, moved whole, and `Field` (`crates/finder/web/src/components/SetupPage.tsx:250-281`) exported from it for
  Setup's other fields. SetupPage renders `<SiteSection>` where the form stood.
- `FocusTool({ view, refresh, camera? })` (US5): with `camera` `finder` it renders only
  `FinderAid`, with `imaging` only the imaging branch
  (`crates/finder/web/src/components/FocusTool.tsx:138-166`), each without the section heading
  and select; with no `camera` it is today's. ⑤ `Focus the imaging camera` renders it, then
  `<TrackControl session onChange={onSession}>` unchanged (`crates/finder/web/src/components/TrackControl.tsx:11`; it renders
  nothing while no mount is connected).
- Settings (US10, US23, US7, US24) keeps the component name `SetupPage` in `SetupPage.tsx`, with a comment
  that it is the Settings page: five existing test files (`SetupPage`, `SetupRotation`,
  `ScopeNodeSection`, `RecordingSection`, `ImagingCameraSection`) and US10's own still render
  `<SetupPage>` as a host, and renaming them would be edits with no behaviour behind them. US10 removes
  `<SiteSection>` and `<FieldWarning>` from it (FR-033) and US23 `<MountSection>` and `<AimTap>` (FR-046); US24
  makes its `main` one grid from 64rem (`lg:grid lg:grid-cols-2`, the header `lg:col-span-2`),
  the sections still its children in Setup's order (FR-035).
- The page's paths (in `App`). US9: `const kind = session.session_kind`; `typed(path)` is true
  for `/`, `/imaging` and any path but `/start`, `/tools`, `/setup` (and, from US7,
  `/settings`); US18: while `typed(path) && !kind`, before or after the first read, App renders
  `StartPage` and keeps the path: a choice made in render, so no other page renders at a
  typed path with no kind for one commit (FR-040; in US9 alone, before the first read a typed
  path renders as today). US9: an effect, once `loaded` is true with no
  `kind` and `typed(path)`, calls
  `history.replaceState(null, "", "/start" + location.search + location.hash)` and sets the
  path, whether the path came at load, on `popstate` or from `navigate`. With a kind, a typed
  path other than `/imaging` renders the console view, as today's last branch does (FR-039).
  US18: the frame picker pushes `/` from any path but `/` (FR-038). `onKind`, at a typed path,
  replaces it by `/start` the same way, then calls `refresh` (FR-041). US7: `/settings` renders the
  Settings page, as `/setup` still does until US26. US26: a `/setup` met at load, on
  `popstate` or from `navigate` is replaced at once by `/start` (with its query and hash),
  with no wait for the session (FR-032). US13: App keeps two flags, `solvedAtLoad` (`null` until `useSetup`'s first
  good answer, then `typeof setup.solving_at === "number"`, never set again) and `moved`,
  set true by the first `navigate` or `popstate`; while `typed(path) && kind && !moved &&
  solvedAtLoad !== true`, App renders Start's body (in render, as with no kind), and once
  `loaded && kind && !moved && solvedAtLoad === false` the effect that replaces a typed path
  with no kind replaces it too, `/start` with its query and hash (FR-042). No
  `localStorage` or `sessionStorage`: a reload starts both flags again. US11: TopBar renders
  the site chip only while App hands it `onSite`, which App does only once `loaded` (the
  session's first good read) and while `!kind`, and `onSite` calls `navigate("/start")`;
  `Set your site` in the guidance and the next targets calls `navigate("/start")` (FR-034).

### CSS (US2, US19, US6)

```css
:root { --frame-top: 3.5rem; --page-bar: calc(3.5rem + env(safe-area-inset-bottom)); }
@media (min-width: 40rem) { :root { --frame-top: 4rem; } }
@media (min-width: 80rem) { :root { --page-bar: 0rem; } }
/* US6 adds the status bar: 5.5rem and 6rem. */
#root { padding-bottom: var(--page-bar); }
html { scroll-padding-top: var(--frame-top); scroll-padding-bottom: var(--page-bar); }
```

Today's `11rem` in the chart's and the page width's caps is the 4rem top bar plus 7rem; they
become `100dvh - 7rem - var(--frame-top) - var(--page-bar)` (`crates/finder/web/src/components/Chart.tsx:276`,
`crates/finder/web/src/index.css:157`), and the chart column's `lg:top-24` (`crates/finder/web/src/App.tsx:254`) becomes the frame's top
plus 2rem. The two sheets' nonmodal style (`crates/finder/web/src/components/TargetSheet.tsx:85`, `crates/finder/web/src/components/FramePicker.tsx:51`)
becomes `inset: "var(--frame-top) 0 var(--page-bar)"` and
`maxHeight: "calc(100dvh - var(--frame-top) - var(--page-bar))"`. Keep the existing
arbitrary-value pattern (Tailwind spaces the operators).

US2 writes `--page-bar`, `#root`'s bottom padding and `scroll-padding-bottom` with the bar,
so no page's end hides under it from the bar's first story (read from the diff in US2,
asserted in a browser by US19-S1); the bar's 3.5rem includes its 1 px top border
(`box-sizing: border-box`), as the probe found. US19 adds `--frame-top`, `scroll-padding-top`,
the row's 90rem cap, the caps, the sticky top and the sheets' inset, and holds the bar's
height: FR-011 is US19's and US2's tests read the DOM alone, so if US19-S1 or US19-S3 finds
the bar other than 3.5rem with its top border inside, US19 corrects it in `PageBar.tsx`.

### Playwright (US17, US19)

US19, after US17 (below): `setupURL = "http://127.0.0.1:8100"`; the `default` project's `testIgnore`
gains `"**/frame-*.spec.ts"`; a project `{ name: "setup", testMatch: "**/frame-*.spec.ts",
workers: 1, use: { baseURL: setupURL }, dependencies: ["kind-default"] }` spread into
`projects` only when `externalURL` is unset, with the comment "The frame tests set the visual
kind on a console of their own. The other projects need the imaging kind, and a kind is kept
(062 FR-007, FR-024), so this project never runs against FINDER_URL. It depends on
kind-default for order alone, so it runs beside default, session and simulate, not before
them."; and `server(8100, "setup", "--simulate --sim-start 2026-01-16T02:00:00Z")` in the
servers list, which is already left out with `FINDER_URL`. `e2e/frame.ts` exports `offRed`
(as `crates/finder/web/e2e/imaging.spec.ts:7-24`), `fits` and `setKind(request, kind)`, which
calls `test.setTimeout(120_000)` (the running test's or hook's, so a slow first solve fails
on the poll, not on the configuration's `timeout: 60_000`), sends `PUT /api/setup/kind`
(`ok`) and then polls `GET /api/setup` until `setup.solving_at` is a number, within 60 s,
with a comment saying why (the setup console is simulated and solves live from its start,
about 30 s of steady solves make tonight's solving evidence, FR-043, and from US13 a fresh
tab opens a typed page only once it is in, FR-042); US6 adds T2 and T3 (spec.md § User
Scenarios).

US17, before US19: without `FINDER_URL`, three projects `{ name: "kind-default" |
"kind-session" | "kind-simulate", testMatch: "**/kind.setup.ts", use: { baseURL: consoleURL |
sessionURL | simulateURL } }`; with it, `kind-default` alone, `use: { baseURL: externalURL }`.
`default` gains `dependencies: ["kind-default"]`; `session`'s become `externalURL ?
["default"] : ["kind-session"]` and `simulate`'s `externalURL ? ["session"] :
["kind-simulate"]`, so against `FINDER_URL` the one setup runs once, before the chain
`default`, `session`, `simulate`, and no two setups read and write one console at once.
Playwright's default `testMatch` (`*.spec.*`, `*.test.*`) leaves `kind.setup.ts` out of every
other project. `e2e/kind.setup.ts`, with a comment saying why (the typed pages show only once
a kind is set, FR-039; a kind cannot be unset; 062 FR-031 warns no skipped step, so only a
`not_done` `line_up` is skipped and a skipped one is left as it is; a simulated console solves
live from its start, about 30 s of steady solves make tonight's solving evidence, FR-043, and
from US13 a fresh tab opens a typed page only once it is in, FR-042; the test's timeout is
raised to 120 s so a slow first solve fails on the poll, not on the configuration's 60 s):

```ts
import { expect, test as setup } from "@playwright/test";
setup("the console has a session kind", async ({ request }) => {
  setup.setTimeout(120_000);
  const read = async () => (await (await request.get("/api/setup")).json()).setup;
  if ((await read()).needs_kind)
    expect((await request.put("/api/setup/kind", { data: { kind: "imaging" } })).ok()).toBe(true);
  const lineUp = (await read()).steps.find((s: { id: string }) => s.id === "line_up");
  if (lineUp?.state === "not_done")
    expect((await request.post("/api/setup/steps/line_up", { data: { action: "skip" } })).ok()).toBe(true);
  const solving = async () => (await read()).solving_at;
  const set = await read();
  expect(set.kind).toBe("imaging");
  expect(set.steps.find((s: { id: string }) => s.id === "line_up")?.state).not.toBe("not_done");
  if (set.simulated) await expect.poll(solving, { timeout: 60_000 }).toEqual(expect.any(Number));
});
```

Why the imaging kind on all three, and why set once (spec.md owner approval 6): Observe is the
same page in either kind until 069; the imaging bar lists every typed page, so
`crates/finder/web/e2e/imaging.spec.ts:54`'s `Image` is there; one kind keeps a `FINDER_URL`
run, one server, the same; and a kind cannot be unset, so giving each of the simulate
project's fourteen files a console of its own would mean fourteen more release servers with
the star database for one field of state, while the files already run one at a time on one
console. The one visual subject on a shared console, `crates/finder/web/e2e/simulate.spec.ts`'s
eyepiece-star tap, sets the visual kind itself and the imaging kind again after it (US23).

US13: the `default` and `session` consoles run `finder` with no scope node, so they never
solve live, and from US13 a fresh tab at `/` there opens Start (FR-042). The three helpers
that open the console on them, `open` (`crates/finder/web/e2e/console.spec.ts:14-26`,
`crates/finder/web/e2e/night-legibility.spec.ts:5-14`) and `openConsole`
(`crates/finder/web/e2e/session.spec.ts:14-22`), gain after `page.goto("/")`:

```ts
await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Observe", exact: true }).click();
await expect(page).toHaveURL(/\/$/);
```

and `crates/finder/web/e2e/live-off.spec.ts` asserts Start (`/start`, the heading `Start`)
before the same press, and no `solving_at` in `GET /api/setup` beside no `node` in
`GET /api/session` (spec.md owner approval 6). A `FINDER_URL` console that holds tonight's
solving evidence opens Observe at once; the press keeps it there.
`crates/finder/web/e2e/night-picture.spec.ts` reads only the theme and a row it draws, so it
passes on Start unedited.

## What was read, and what was not run

Read at 8915fbd1: the page's `App.tsx`, `TopBar.tsx`, `SetupPage.tsx`, `ToolsPage.tsx`,
`FocusTool.tsx`, `ImagingPage.tsx`, `MountSection.tsx`, `AimTap.tsx`, `AlignmentBlock.tsx`,
`CalibrationBlock.tsx`, `FieldWarning.tsx`, `ScopeNodeSection.tsx`, `TargetSheet.tsx`,
`FramePicker.tsx`, `StopButton.tsx`, `Chart.tsx`, `index.css`, `api.ts`, `useSession.ts`,
`useImaging.ts`, `playwright.config.ts`; every test that names `Setup`, `/setup`, `Imaging`,
`Finder home`, `Frames`, `Site 40.0° N`, `Back to console` or `Tools`; every test that counts
`fetch` calls or queries an unnamed role; the status route (`crates/finder/src/status.rs:905`)
and the page fallback (`crates/finder/src/api.rs:2055`); 062's and 071's trios; 066's for its
shared files; `DESIGN.md`, `.impeccable/design.json`, `GLOSSARY.md`; the boards and the
decisions named in spec.md's frontmatter. For the review's fold (2026-12-02), also read:
`origin/main` at 59f1a82d for 062's landed shapes (`crates/finder/src/setup.rs`'s `read` and
`write_kind`, both answering `{"setup": view}`; `overrides.rs`'s `held: Option<HeldView>`),
`crates/finder/web/src/components/MountSection.tsx:10` with `crates/finder/web/src/components/StopButton.tsx:5-16`'s `mountMayMove`, `crates/finder/web/src/components/FocusTool.tsx:58-96`,
`useLive.ts`, `crates/finder/web/src/components/GuidanceBlock.tsx:55-63`, `crates/finder/web/src/components/RecordingSection.test.tsx:68`,
`crates/finder/web/src/components/ImagingPage.test.tsx:134-166`, `crates/finder/web/src/App.live.test.tsx:86-106`, every e2e locator by role and name
without `exact`, and every App test that counts or orders what it finds (§ Plan traps 7).
For the D1 fold (2026-12-03), read at `main` 0cd0f034 (its page files as at fa3de532):
`App.tsx`, `useSession.ts`, `TopBar.tsx`, `SetupPage.tsx`, `GuidanceBlock.tsx`,
`NextTargets.tsx`, `ImagingCameraSection.tsx`, `playwright.config.ts`; every test that renders
or imports `App` (fourteen component and App test files and `useSession.test.ts`), every test
that renders `<SetupPage>` (ten), every test that reads the site chip or `Set your site`, and
every browser test's paths, `Setup` and site locators (twenty spec files); the Rust tests that
name a page path (`crates/finder/tests/console/pairing.rs:76`,
`crates/finder/tests/console/pairing_prompt.rs:63`, `crates/finder/tests/console/pairing_retry.rs:118`:
server-side pairing of any path, untouched); 062's relaunch trio (7ace7c52) for FR-007,
FR-008, FR-023, FR-026, FR-028, FR-029, FR-031 and Q6; and `GLOSSARY.md`, `DESIGN.md:276`,
`DESIGN.md:335` and `.impeccable/design.json:574` for the site chip's words.
For review round 2's fold (2026-12-03), read at `main` 700d443c (its page files as at
0cd0f034): `TopBar.tsx`, `SetupPage.tsx`'s anchors, `TrackControl.tsx`,
`crates/finder/web/src/components/ImagingPage.test.tsx:134-166`, `playwright.config.ts`,
`DESIGN.md:296-385`,
`crates/finder/src/setup.rs:390` (`needs_kind`), and 062's trio for FR-007, FR-016, FR-024 and its note to
the page spec; the review's reading of Playwright 1.64.1's phases is taken as given.
For the owner's answers (2026-12-03), read at `main` ed7ebd13 (062 landed but its US15 and
US16; page files as at 0cd0f034): `crates/finder/src/session.rs` (`SessionView`'s `field`,
`LiveField`, `record_exposed_pointing`, `receive_live_frame`, `live_runs`,
`StoredSession`), `crates/finder/src/setup.rs` (`checklist`, `equipment`, `tonight`),
`crates/finder/src/status.rs`'s `star_database` row, `crates/finder/README.md`'s simulate
mode, `useSession.ts`, `api.ts`'s `field`, `TopBar.tsx`'s site chip, `App.tsx`'s stored
frame, every recorded session fixture's `field`, `playwright.config.ts`, every browser
test's paths and helpers (twenty spec files), and the tests of approvals 6 and 8 again.
For review round 3's fold and the owner's answers "1b 2a" (2026-12-03), read at `main`
11e7c64f (062 landed but its US16; the page's files and `DESIGN.md`,
`.impeccable/design.json` and `GLOSSARY.md` as at 0cd0f034): `crates/finder/src/setup.rs`
(`SetupView`, `checklist`'s evidence and its one write, `tonight`, the routes and `act`,
`reset`, `set_kind`), `crates/finder/src/session.rs` (`receive_live_frame`, `live_runs`,
`update_setup`, `StoredSession`), `crates/finder/src/live.rs`'s receipt and solve,
`crates/finder/src/mcp/tools.rs`'s setup tools, the README's `## Setup checklist`, every
Rust test that reads `/api/setup` or an MCP setup tool (`crates/finder/tests/console/setup_*.rs`,
`crates/finder/tests/mcp/setup_*.rs`, `advisory.rs`, `activity.rs`,
`crates/finder/tests/motion/setup_goto.rs`, `sim_power_cycle.rs`,
`crates/finder/tests/cli/sim_flags.rs`), `ergane.yaml`'s gates, every Vitest file that
renders `<App />` for its `fetch` stub and load path, and the five design file entries.
For the owner's answer 7 (2026-12-03), read at `main` 39663cc2 (062 landed in full; the
page's files and the root documents unchanged since fa3de532): `checklist`'s evidence rule
and `finder_focus` (`crates/finder/src/setup.rs:205-319`), `reset`
(`crates/finder/src/setup.rs:863-892`), `receive_live_frame` and `live_runs`
(`crates/finder/src/session.rs:1896-1936`), every Rust test that sends *Start setup again*
(`crates/finder/tests/console/setup_kept.rs:96`, `crates/finder/tests/console/setup_kept.rs:189`,
`crates/finder/tests/mcp/setup_tools.rs:267`, `crates/finder/tests/mcp/setup_tools.rs:316`,
`crates/finder/tests/mcp/setup_actions.rs:81-85`) or reads `finder_focus`'s state
(`crates/finder/tests/console/setup_live.rs:96-112`,
`crates/finder/tests/motion/setup_goto.rs:95-162`), and every `path:line` of the trio and
every last writer again there.
For review round 4 (2026-12-03), read at the same commit: `Values`' runs
(`crates/finder/src/session.rs:780-783`), `receive_live_frame`'s guard and runs
(`crates/finder/src/session.rs:1897`, `crates/finder/src/session.rs:1905-1911`),
`update_setup` and `write_state` (`crates/finder/src/session.rs:2060-2072`,
`crates/finder/src/session.rs:2361-2403`), `checklist`'s clone and its one write
(`crates/finder/src/setup.rs:193`, `crates/finder/src/setup.rs:295-307`), the receipt's
clock (`crates/finder/src/live.rs:114-116`), the 062 tests that stop the frames
(`crates/finder/tests/motion/setup_goto.rs:89-91` and `crates/finder/tests/motion/setup_goto.rs:155-162`
among them, the last reading `finder_focus` `done` 10 s after the stop, from evidence
recorded before it), and `crates/finder/web/src/components/StopButton.test.tsx:54-62` and
`crates/finder/web/src/components/McpNote.test.tsx:18-75` for their counts.
Nothing was built or run (the owner's rule of 2026-12-01: probes after review,
§ Prerequisites).

Sizes were estimated from landed page stories, each whole diff with `dist` left out
(`git diff <parent> <commit> -- . ':(exclude)crates/finder/web/dist' | wc -c`): 050 US5, the
Tools page with its route, block, tests and browser test, 28,304 B; 051 US4, the focus block
on Tools, 26,398 B; 042 US9, the imaging run block, 44,188 B; 056 US1 to US4 (the pairing
page), 26,178, 22,092, 29,048 and 23,284 B; 055 US5 (App and the top bar's nudge) 27,504 B;
058 US4 28,089 B; 057 US6 29,027 B; 060 US4 26,167 B; 059 US3 17,456 B; 047 US3 19,394 B;
054 US4 15,041 B.

## Read from the diff, not from a test

- No `package.json` or lock change; no new npm package.
- `SiteSection` is the site form moved whole, rendered where it stood in Setup.
- Settings keeps the component name `SetupPage`, with a comment.
- The page bar's links are anchors with `href`s (a middle press opens a tab).
- `/setup` never stays in history: wherever it appears it is replaced at once by `/start`
  with `history.replaceState` (US26). A typed path with no kind is replaced by `/start` once
  the session's first good read has answered (US9), and shows Start's body before (US18).
- `useSession` passes `session_kind` only when the body holds one.
- A load's first good checklist answer alone decides a fresh tab's page by `solving_at`
  (US13); the page never reads `field` for it, no later answer and no browser storage
  enters that choice, and every navigation in the tab opens by the kind alone.
- `SetupView.solving_at` is skipped when absent, as `kind_set_at` is; `checklist` fills it
  from the record it already computes; the session records `times.solving` at the live
  frame's receipt by the checklist's own rule, writing before committing (US14, and the
  record at the receipt US16).
- No existing Rust test, MCP tool description or README sentence is edited; the README
  gains one sentence after the `GET /api/setup` one (US14).
- The page bar's table by kind is one constant (FR-009).
- `e2e/kind.setup.ts` sets a kind only while `GET /api/setup` answers `needs_kind`, and skips
  only `line_up`, only while it is `not_done`; it waits for `solving_at` only while that
  answer says `simulated`, in a test raised to 120 s; with `FINDER_URL` one kind project
  runs it.
- `setup` depends on `kind-default` and on nothing else.
- Typed paths with no kind render Start's body in `App`'s render, not only after an effect.
- `TopBar.tsx` renders the site chip only while App hands it `onSite`, which App does only
  after the session's first good read and with no `session_kind`; `onSite` opens `/start`.
- `.impeccable/design.json`'s five entries change only in the words FR-044 names (US15).
- The frame adds no element with the role `status` or `alert` at rest, and the Status panel
  is not in the document while closed.
- The top bar's row and the status bar are capped at 90rem, not by `.page-width`.
- Start opens no `EventSource` and no `useLive` of its own; the aim tap takes App's `live`.
- `PageLink` serves Start's foot, the page bar and ③'s link; `usePolling` serves `useSetup`
  and `useStatus`.
- No committed text names a host, network, place, observer or machine timing.
- `dist` is the build of the story's source.

## Shapes that existing tests pin

- `<SetupPage>` is rendered as a host by `SetupPage.test.tsx`, `SetupRotation.test.tsx`,
  `ScopeNodeSection.test.tsx`, `RecordingSection.test.tsx`, `ImagingCameraSection.test.tsx`,
  `MountSection.test.tsx`, `FieldWarning.test.tsx`, `FieldDatabases.test.tsx`,
  `AimTap.test.tsx` and `AimSource.test.tsx`. US10 takes the site and the field warning off it
  (FR-033), US23 the model and the aim tap (FR-046): the tests that drove those get their own
  component as host (owner approval 7); the minimum altitude, chart rotation, scope node,
  imaging camera and recording tests pass unchanged.
- `crates/finder/web/src/components/McpSection.test.tsx:89`: the MCP section is its parent's last element child: Settings'
  grid is its `main` itself, the sections still siblings in Setup's order (FR-035), so it
  holds. `crates/finder/web/src/components/RecordingSection.test.tsx:68` (`Recording` after `Aim point`) follows `Aim point`
  off the page: after `Imaging camera` (approval 7).
- `crates/finder/web/src/components/StopButton.test.tsx:45`, `crates/finder/web/src/components/StopTrack.test.tsx:50` and `crates/finder/web/src/components/McpNote.test.tsx:56` find the top bar
  as the `header` holding `Finder home`, and Stop outside any `dialog`, `[inert]` or
  `[aria-hidden="true"]`: the page bar and the status bar are inside the header, the reticle
  keeps its name, and the switch dialog and the Status panel are never modal.
- `crates/finder/web/src/components/MountSkyBanner.test.tsx:57-60` opens Settings (`/settings` from US26, approval 2) and expects
  one `status`: Settings shows none at rest, as Setup today; `crates/finder/web/src/components/MountSkyBanner.test.tsx:37` and
  `:92` count statuses at `/`, with `SESSION`'s visual kind (approval 6), where the frame adds
  none.
- `crates/finder/web/src/components/ToolsPage.test.tsx:60` finds one link `Tools`: the page bar has no Tools, and Start's foot
  and Settings each have one. `crates/finder/web/e2e/tools.spec.ts:50-53` does the same through
  `/settings` (approval 2).
- `crates/finder/web/src/components/ImagingPage.test.tsx:139` takes `getAllByRole("banner")[0]`: the top bar stays the first
  banner (Settings' inner `header` sits in `main` and is no banner).
- `crates/finder/web/src/App.live.test.tsx:86-106` counts `EventSource`s at `/`: the frame opens none (the status is polled).
- `crates/finder/web/src/components/McpNote.test.tsx:55` finds one button `Stop`, and `crates/finder/web/src/components/SetupPage.test.tsx:199` the list items
  starting with a Messier id: the frame adds no button `Stop` and no such item.
- `crates/finder/web/src/useSession.test.ts:106`, `:111` and `:120` read the site chip with no
  kind, where it stays (FR-034): unchanged. `crates/finder/web/e2e/session.spec.ts:130` reads
  it on the `session` console's imaging kind, where it leaves (US11): dropped (approval 8).
  `crates/finder/web/src/components/StopButton.test.tsx:97` and `crates/finder/web/src/components/ToolsPage.test.tsx:82` press `Frames`: the frame chip stays.
- `crates/finder/web/src/components/GuidanceBlock.test.tsx:115` pins the guidance's `href`: `/start` from US11 (approval 8).
- Every App-level `fetch` stub today answers `/api/setup` with health data or `{}` (the
  default branch of each `serve`), which FR-002 ignores, so from US13 such a test opens
  Start at a typed path with a kind. Every one that reads the console view or Image at load
  answers `/api/setup` with V or I (approval 6), in 12 files, 7 in US9 and the five that read
  `SESSION` in US18; the tests that only
  return to `/` in the tab (`ToolsPage.test.tsx`) or read only the top bar or the page bar
  there (`crates/finder/web/src/components/ImagingPage.test.tsx:150-166`, StopButton's `/` rows, StopTrack's `/` Stop cases)
  pass on Start's body.
- An App test whose session answer has no `session_kind` lands on Start at `/` and
  `/imaging`: every one that reads the console view or Image gets a kind (approval 6);
  `crates/finder/web/src/components/McpSection.test.tsx:59-94` and `crates/finder/web/src/useSession.test.ts:125-138` read nothing there and pass
  unchanged. A test that reads the console at once after `render` waits for the reads
  (`crates/finder/web/src/App.test.tsx:35-40`); the others already wait for an element the read
  brings, or flush with `act` (`App.calm`, `App.live`, `App.rotation`), as the console's
  guidance needed the read before.
- Three Rust tests compare the setup view whole, each between two answers of the one
  `checklist`: `crates/finder/tests/console/setup_kind.rs:64-138` (a `GET` against the
  `PUT`'s answer, before and after a restart), `crates/finder/tests/mcp/setup_tools.rs:215-277`'s `status_and_overrides_equal_the_routes_through_all_six_states`
  (`setup_status`'s `structuredContent` against `GET /api/setup`, five times, through
  `same`, which retries until two route reads agree) and
  `crates/finder/tests/mcp/setup_actions.rs:58-208`'s `acting_tools_equal_the_routes_and_preserve_their_refusals` (the acting tools' `structuredContent`
  and text against the routes' answers). The additive field is in both sides, so each holds;
  no Rust test compares the view with a literal. `setup_status`'s description is pinned whole
  (`crates/finder/tests/mcp/setup_tools.rs:116-188`'s `read_tools_are_listed_without_losing_any_existing_tool`) and stays; the README's setup sentences
  are pinned by `contains` (`crates/finder/tests/console/setup_switch.rs:337-363`'s `readme_names_every_setup_route_with_its_contract`), so a
  sentence added after them leaves them; `crates/finder/tests/motion/setup_goto.rs:85-163`
  reads `finder_focus` not done at 28 s and done at 31 s, which recording at the solve keeps
  (the same 30 s).
- `crates/finder/web/src/useLive.test.ts:140-152` and `crates/finder/web/src/useSession.test.ts:92-97` compare a read session whole:
  `session_kind` is passed on only when present (FR-039), so `SESSION`'s kind reads back and
  the health data reads as an empty session.
- `crates/finder/web/e2e/console.spec.ts:103-120` (1440 by 900): the chart beside the facts,
  even margins, the chart in view before and after scrolling. FR-012's caps shrink the page
  width and the chart together, so the margins stay even; the chart's sticky top stays 2rem
  under the frame.
- `crates/finder/web/e2e/console.spec.ts:65-78` and `crates/finder/web/e2e/session.spec.ts:78-102`
  (390 by 844, 412 by 915): `toBeInViewport` ignores the fixed bar; the status bar moves the
  first screen down 2rem, and below 40rem the legend is behind `Layers` and the card is
  shorter (approval 9: `Layers` where they read the legend; § Risks).
- `crates/finder/web/e2e/console.spec.ts:26`: `open` waits for `stars matched`, the solve's
  line every width shows, where it waits for `Solved in` (approval 9). `crates/finder/web/e2e/console.spec.ts:160`
  and `crates/finder/web/e2e/night-legibility.spec.ts:14` wait for `Solved in` at the default and 1440 px widths,
  where the card keeps it: unchanged.
- The chips' unit tests (`Chart.test.tsx`, `ChartAim.test.tsx`, `ChartSeen.test.tsx`,
  `TargetMark.test.tsx`, `App.live.test.tsx`, `App.target.test.tsx`) and `ChartHeader.test.tsx`
  run without the stylesheet, so a group hidden below 40rem by class alone stays in their
  tree: unchanged. `crates/finder/web/e2e/simulate.spec.ts:176` reads the legend at the default 1280 px: unchanged.
- Unscoped `getByRole("status")` (`crates/finder/web/e2e/session.spec.ts:117`, scoped to `Equipment & site` by
  approval 7, and `crates/finder/web/e2e/simulate.spec.ts:318`'s aim tap, on Start from US23) and
  `getByRole("dialog")` (`crates/finder/web/e2e/console.spec.ts:96`): the frame adds neither while closed, and
  Start adds no `status` at rest (FR-007).
- Playwright's default viewport is 1280 by 720, at 80rem: every e2e test without a viewport
  sees the page bar in the top bar and the status bar's names. No existing e2e locator
  matches them: none finds by text a group name or `up`, and no role-and-name locator
  without `exact` is a part of `Start`, `Observe`, `Image`, `Settings`, `Pages` or
  `Status:` (`crates/finder/web/e2e/imaging-preview.spec.ts:59`'s region `Settings` is a region, not a link).
- App-level stubs answer junk for unknown URLs (`crates/finder/web/src/components/ToolsPage.test.tsx:45-51` answers
  `{status:"ok",…}`, `McpSection.test.tsx` `{site:null,target:null}`): FR-002 ignores them.
- `crates/finder/web/src/components/ImagingRunBlock.test.tsx:365-370` and `crates/finder/web/src/nightPicture.test.ts:64` read `DESIGN.md` and the
  design file: US8 leaves those lines.
- Rust tests read the README's page names (`crates/finder/tests/mcp/imaging_preview_frames.rs:216-246`):
  the README's page words are not touched; US14 adds one sentence to its `## Setup
  checklist` section.
- 066's US8 edits `FocusTool.test.tsx`; FocusTool with no `camera` is unchanged.

## User Story 14 - The checklist's `solving_at`

`SetupView.solving_at`, filled by `checklist`; the rule counted from the later of the run's
start and tonight's start (the owner's answer 7) and bounded by the run's last live frame
(review round 4), in the one pure helper `solving_evidence` (with `then_some`, 063-P-4) and
its `#[cfg(test)]` test; `solving_last` in `Values` and `live_runs` returning `(since, last)`;
`tonight` shared; the README's sentence; `mod setup_solving;` and
`crates/finder/tests/console/setup_solving.rs` with US14-S1 to US14-S5, on `setup_kind.rs`'s
`sim_console` and `fixed_console`. First in the chain: every page story's fixtures (V and I
hold `solving_at` from US17) and the browser setups' waits (US17, US19) rely on it. No page
file. Measured by the probe at about 19.5 KB (67 %) once US16's parts leave it.

## User Story 16 - The record at the solve

In `Session::receive_live_frame`, under the guard it holds, the record of `times.solving`
through `solving_evidence` with its 60 s back-off (`solving_retry`), write first, then commit
(§ Interfaces); `checklist`'s closure through the pure helper `keep_solving` and its own
`#[cfg(test)]` test (063-P-5); `mod setup_solving_record;` and
`crates/finder/tests/console/setup_solving_record.rs` with US16-S1 on
`finder_focus_hold.rs`'s rig. Cut from US14 along the probe's lines (its `record_solving`
and the run that ends before any read); about 7.5 KB (26 %) from the probe's bytes.

## User Story 17 - The page's test rigs

`src/test/frame.ts` (the rig's `stub` and `rig`, its kind and write rules, the sessions, R, V,
I and N), the setup view's types and `getSetup` in `api.ts`, `usePolling`, `useSetup` and
`src/useSetup.test.ts` (US17-S1, by `renderHook`; US17-S3, `rig` itself at `/tools`, so a wrong
answer, kind rule or write rule fails here and no later story edits `frame.ts` for it); the
projects `kind-*` and `e2e/kind.setup.ts` with its wait for a simulated console's `solving_at`
(approval 3, US17-S2). No page renders anything new: `useSetup` is first called by `App` in
US1. Cut from US1 along the probe's lines; about 22.7 KB (78 %): 19.9 from the probe's bytes,
and estimated: about 1.0 for what the probe's rig lacked (063-P-1's answers, 063-P-9's merge,
`stub`, the `first()` fix), US17-S3 about 1.9 and the kind setup's last read 0.2 (review
rounds 6 and 7).

## User Story 1 - Start

The route, `useSetup` once in `App`, `putSetupKind`, `PageLink`, `StartPage` with the kind
group, the checklist's cards and the foot (the navigation `Start's foot`), and
`StartPage.test.tsx` with US1-S1 to US1-S5. No browser test: US19 adds the project and US20
Start's. About 18.6 KB (64 %) from the probe's bytes.

## User Story 9 - The typed pages by kind, and the tests they change

`session_kind` in `api.ts` and `useSession.ts`; `App`'s typed paths after the first read
(FR-039); `PagePaths.test.tsx` with US9-S1 and US9-S2; owner approval 6's US9 edits
(`src/test/targets.ts` and the eight test files it names, each given its kind and, where it
reads its page at load, a stub answering `/api/setup` with V or I, so no file is edited again
in US13). It merges before the page bar, so every later story's tests are written with the
paths by kind in place. About 19.8 KB (68 %) from the probe's bytes.

## User Story 18 - Before the first read, a kind chosen there, the frame picker

Start's body chosen in render at a typed path with no kind before the first read (FR-040),
`onKind`'s replace and the session's re-read (FR-041), the frame picker's rule (FR-038);
`PageFirstRead.test.tsx` with US18-S1 to US18-S3; owner approval 6's US18 edits: the
`serve` helpers of the five files that read `SESSION` (the four `App.*` files and
MountSkyBanner) answering `/api/setup` with V, ahead of US13's rule, and `exact: true` in
`crates/finder/web/e2e/imaging.spec.ts:37` and
`crates/finder/web/e2e/imaging-preview.spec.ts:37` (063-P-3). Cut from US9 (and
US13's checklist answers) along the probe's lines; about 18.1 KB (62 %).

## User Story 2 - The page bar

`PageBar` with FR-009's table by kind (its 3.5rem including its top border), the top bar's
changes (no Imaging link, `Finder home` to `/start`, the bar in the row), `--page-bar` with
`#root`'s padding, `PageBar.test.tsx` with US2-S1 to US2-S4, and approval 1's edits (US2-S5).
About 15.7 KB (54 %) from the probe's bytes.

## User Story 19 - The frame's heights and widths in a browser

`--frame-top`, the caps and the sticky top, the sheets' inset, the top bar's row's own 90rem
cap; the project `setup`, `e2e/frame.ts` (`offRed`, `fits`, `enableNight`, `setKind`) and
`frame-pages.spec.ts` with US19-S1 to US19-S3 (US19-S3 waiting for the session's first read,
the sheet's opening animation and the night theme, 063-P-2). About 14.3 KB (49 %) from the
probe's bytes.

## User Story 13 - A fresh tab opens Start until tonight's solving evidence is in

`App`'s `solvedAtLoad` and `moved` (FR-042, § Components); V0 and I0 in `src/test/frame.ts`;
`FreshTab.test.tsx` (US13-S4 with its third render, 063-P-8); `frame-fresh.spec.ts`; owner
approval 6's edits from US13: the page bar's `Observe` pressed in `console.spec.ts`'s and
`night-legibility.spec.ts`'s `open` and `session.spec.ts`'s `openConsole`; and
`live-off.spec.ts`'s new expectation. The five `SESSION` readers' checklist answers are
US18's now (the probe measured US13 at 91 % with them). About 17.7 KB (61 %).

## User Story 3 - Skip, keep and redo

`postSetupStep`; `Skip`, `Undo skip`, `Keep`, `Redo` and a refusal's alert in its card;
`StartActions.test.tsx` with US3-S1 and US3-S2. Estimate 8.3 KB (28 %).

## User Story 20 - The switch, the resets and Start in a browser

`postSetupReset`; the switch dialog (FR-018); `More` with the resets (FR-019); Start fitting
the phone by day and at night (FR-008); `StartSwitch.test.tsx` with US20-S1 to US20-S3 and
`frame-start.spec.ts` with US20-S4. Estimate 15.2 KB (52 %).

## User Story 4 - ①

`SiteSection` moved whole from `SetupPage`; ①'s checks, site and push-to choice;
`StartCards.test.tsx` with US4-S1 and US4-S2; `SetupPage.test.tsx` unchanged (US4-S3).
Estimate 16.1 KB (55 %).

## User Story 21 - ③

`FinderOverride`, `getOverrides`, `deleteOverride`; ③'s link, field warning and overrides;
O in `src/test/frame.ts`; `StartFirstSolve.test.tsx` with US21-S1 and US21-S2. Estimate
8.8 KB (30 %).

## User Story 5 - ②, ④, ⑤, ⑥ and ⑦

`FocusTool`'s `camera`; the cards' tools, Track's control in ⑤ of an imaging session among
them (062's note to the page spec); `useImaging` only for an imaging session; App's `live` to
the aim tap; the bare and ready imaging views in `src/test/frame.ts`; `StartTools.test.tsx`.
Estimate 18.1 KB (62 %).

## User Story 22 - The status read

The status types in `api.ts`; `useStatus` on `usePolling`; S in `src/test/frame.ts`;
`useStatus.test.ts` with US22-S1 by `renderHook`. No page reads it until US6. Estimate
8.8 KB (30 %).

## User Story 6 - The status bar

`useStatus` once in `App`; `StatusBar` (with the phone's rule for three or more parts not up)
under the top bar's row; the status bar's 2rem; T2 and T3 in `e2e/frame.ts`;
`StatusBar.test.tsx` with US6-S1 and US6-S2 and `frame-status.spec.ts` with US6-S3 and
US6-S4. The owner's answers of 2026-12-04 (spec.md § Clarifications) add, below 40rem
(Tailwind's `sm`): `ChartHeader` hides the field line and `Solved in` while fresh
(`Pointing stale` stays; FR-048), and `Chart`'s legend is hidden until a `Layers` button in a
corner of the chart, inside its box, opens it as a menu under the button (FR-049, the
owner's choice A): the card's double rule (`ChartHeader.tsx`'s `Frame`, `border border-ink
p-[3px]` around `border border-ink`) on `--color-paper`; the heading in the card's label
style (`text-sm font-semibold tracking-[0.12em] text-ink-2 uppercase`); then the chips' own
buttons as rows below 40rem (full width, at least 2.75rem tall, `border-t` in the rule colour,
a check box drawn from `aria-pressed`, the swatch, the name, `chip-count` pushed right), and
as today's chips from 40rem. Hide by class only, for example `hidden sm:flex` on the one
group with `Layers` `sm:hidden` toggling it, so the chips stay one group named `Show on the
chart` and the unit tests that press them keep their tree; the open menu is absolute in the
chart's box, so the page does not move. `observe-phone.spec.ts`, new, with US6-S5 and US6-S6 at 448 by 838 on the
`default` console with `jan1_g90_e100ms.jpg` (1280 by 960), using `e2e/frame.ts`'s
`offRed`, `fits` and `enableNight` without changing them; approval 9's three edits. The
first attempt measured 15.4 KB raw (14.2 KB without `dist`); estimate 25 KB (the card 0.6,
`Layers` 2.5, the new file 4.5, approval 9 1.5, `dist` 1.0 more).

## User Story 12 - The Status panel

`StatusPanel`, the status bar's press and `aria-haspopup`, the panel's open state in `App`,
its opener threaded through `TopBar` (`onStatus`) to the status bar, ①'s `Open Status`,
`StatusPanel.test.tsx` and `frame-panel.spec.ts`. Estimate 13.6 KB (47 %).

## User Story 10 - The site and the field warning on Start alone

`SetupPage` without `<SiteSection>` and `<FieldWarning>` (FR-033); `SettingsSections.test.tsx`;
owner approval 7's US10 edits: `FieldWarning.test.tsx`, `FieldDatabases.test.tsx`,
`SetupPage.test.tsx`'s site cases and its wait, `ToolsPage.test.tsx`'s wait, and
`session.spec.ts`'s site and fields tests on Start's ①. Estimate 10.8 KB (37 %).

## User Story 23 - The model and the aim tap on Start alone

`SetupPage` without `<MountSection>` and `<AimTap>` (FR-046); `SettingsModel.test.tsx`;
owner approval 7's US23 edits: `AimTap.test.tsx`, `AimSource.test.tsx`,
`MountSection.test.tsx`, `RecordingSection.test.tsx`, `StopTrack.test.tsx`'s positive
control, and `goto.spec.ts`'s and `simulate.spec.ts`'s tests on Start's cards. Estimate about
19.5 KB (67 %; restated by review round 6: approval 7's `finally` around
`crates/finder/web/e2e/simulate.spec.ts:280-330` re-indents about 45 lines, about 8 KB).

## User Story 11 - The site chip leaves the top bar once a kind is set

`TopBar`'s site chip shown only while no kind is set, pushing `/start`; the guidance's line
`Set your site on Start.` with `href` `/start`; `Set your site` in the guidance and the next
targets pushing `/start`; `SiteOnStart.test.tsx`; owner approval 8's two edits
(`useSession.test.ts`'s chip checks stay, unedited). Estimate 13.9 KB (48 %).

## User Story 7 - Settings at `/settings`

`/settings` serving Settings (and `/setup` still, until US26), the `Settings` link, the
heading `Settings`; `SettingsPage.test.tsx` with US7-S1 and US7-S2, and approval 2's US7
renames (US7-S3: 17 hunks in 9 files, 13,269 B when made on 39663cc2's lines). The frame
picker's rule (US18) already covers `/settings`. Estimate 19.2 KB (66 %): the renames 13.3,
the code 1.8, two scenarios 4.1.

## User Story 26 - The old path to Start

`/setup` replaced at once by `/start` with its query and hash, at load, on `popstate` and
after a push (FR-032); `OldSetupPath.test.tsx` with US26-S1, and approval 2's US26 renames
(US26-S2: 8 hunks in 6 files, 5,224 B made the same way). Estimate 8.8 KB (30 %): the
renames 5.2, the code 1.0, one scenario with its file's head 2.6.

## User Story 24 - The wide pages

The two-column Start, Settings and Tools (grid placement over the same document order,
FR-014, FR-035) and `frame-settings.spec.ts` with US24-S1. Estimate 4.8 KB (16 %).

## User Story 8 - The words

`DESIGN.md`'s frame sections (Layout, Navigation with the site chip's words, the phone note,
the four page and bar sections), `.impeccable/design.json`'s four entries and top bar,
`GLOSSARY.md`, `frameWords.test.ts`. Estimate about 19 KB (66 %; restated by review round 6:
the design file's new entries carry `html` and `css`, and `DESIGN.md:276`'s and `DESIGN.md:335`'s
paragraphs are long lines, each edit costing its whole paragraph twice).

## User Story 25 - The nine placings

`DESIGN.md`'s nine sections that place on Setup a part US10, US23 or US11 moves, in FR-047's
words (each one long line, so each costs its whole paragraph twice in the diff), and
`designPlaces.test.ts`. Estimate about 21 KB (72 %; restated by review round 6: the nine
lines merge into three hunks whose context lines are whole paragraphs, and a same-length edit
of them diffs to 18,230 B).

## User Story 15 - The design file's five entries

`.impeccable/design.json`'s `Stop`, `Setup MCP Section`, `Mount and Pointing Model`,
`Imaging Camera` and `Recording` descriptions in FR-044's words (`.impeccable/design.json:694` is one 2,075 B line,
so its edit alone is about 4.5 KB of diff); `designFile.test.ts` (US15-S1), reading the file
as `crates/finder/web/src/test/files.ts`'s `readWebFile` does. Estimate 16.7 KB (57 %).

## Test impact

Every existing test a story edits, counted by test case (an `it.each` row is a case), and the
tests whose shared setup changes while their file does not (owner approvals 1, 2, 6, 7 and
8; spec.md § Clarifications, Session 2026-12-03). Vitest under `npm test`; Playwright under
`CI=1 npm run e2e`. "Breaks without" counts the cases that would fail with the code change
and no edit; the rest are edited so they keep testing the page they meant to.

| File | Story | Cases changed (breaks without) | Kind | The fix |
|---|---|---|---|---|
| `src/test/targets.ts` (fixture) | US9 | 20 cases read `SESSION` (counted in their files' rows) | unit | `SESSION` gains `session_kind` visual |
| `src/App.calm.test.tsx` | US18 | 5 (5) | unit | `serve` answers `/api/setup` with V (its kind from `SESSION`, US9) |
| `src/App.live.test.tsx` | US18 | 7 (5; its two stream cases pass either way) | unit | the same |
| `src/App.rotation.test.tsx` | US18 | 1 (1) | unit | the same |
| `src/App.target.test.tsx` | US18 | 2 (2) | unit | the same |
| `src/components/MountSkyBanner.test.tsx` | US18, US26 | 5 (4; the `/setup` case opens Setup, then Settings) | unit | `serve` answers `/api/setup` with V; `/setup` to `/settings` |
| `src/App.test.tsx` | US9 | 2 (2) | unit | session answered with the visual kind and `/api/setup` with V; first test waits for the reads |
| `src/components/ImagingCameraSection.test.tsx` | US9, US7 | 1 (1) | unit | imaging kind and `/api/setup` with I; then `Setup` to `Settings` |
| `src/components/ImagingPage.test.tsx` | US9, US2 | 3 (3) | unit | imaging kind and `serveApp` answering `/api/setup` with I; `Imaging` to `Image`, `Setup` to `Start` |
| `src/components/McpNote.test.tsx` | US9, US26 | 2 (1: the `/` case; the `/setup` row reads only the top bar's Stop, `Choose target` and MCP line, which pass on Start) | unit | visual kind and `/api/setup` with V; `/setup` case to `/settings` |
| `src/components/SetupPage.test.tsx` | US9, US10, US7 | 9 (9) | unit | visual kind and `/api/setup` with V in the pushState case; site cases on `SiteSection`; wait on minimum altitude; renames |
| `src/components/StopButton.test.tsx` | US9, US7, US26 | 7 (2: the GoTo case, and `crates/finder/web/src/components/StopButton.test.tsx:54-62`, which expects the heading `Setup` at `/setup`, named Settings from US7; the others pass on Start from US26) | unit | visual kind and `/api/setup` with V in `serve`; `/setup` cases to `/settings` |
| `src/components/StopTrack.test.tsx` | US9, US23, US7, US26 | 10 (7) | unit | visual kind and `/api/setup` with V in `serve`; positive control on the scope node address; renames |
| `src/components/ToolsPage.test.tsx` | US9, US10, US7 | 3 (3) | unit | visual kind; wait on minimum altitude 30; `/settings` |
| `src/components/McpSection.test.tsx` | US7 | 4 (4) | unit | `Setup` to `Settings` |
| `src/components/FieldWarning.test.tsx` | US10 | 13 (13) | unit | host `<FieldWarning>` |
| `src/components/FieldDatabases.test.tsx` | US10 | 5 (5) | unit | host `<FieldWarning>` |
| `src/components/AimTap.test.tsx` | US23 | 6 (6) | unit | host `<AimTap>` fed by `useLive` |
| `src/components/AimSource.test.tsx` | US23 | 1 (1) | unit | host `<AimTap>` |
| `src/components/MountSection.test.tsx` | US23 | 1 (1) | unit | host `<MountSection>` |
| `src/components/RecordingSection.test.tsx` | US23 | 1 (1) | unit | after `Imaging camera` (its subject, the place, moves) |
| `src/useSession.test.ts` | US11 | 0 (its two site cases keep their three chip checks: no kind, and each reads the chip after the session's read) | unit | none |
| `src/components/GuidanceBlock.test.tsx` | US11 | 1 (1) | unit | `href` `/start` |
| `playwright.config.ts`, `e2e/kind.setup.ts` (new) | US17, US19 | 23 declarations open `/` or `/imaging` on the `simulate` console, 16 of them unedited in 9 files, each after its kind and its `solving_at` (without the kind all 23 would land on Start) | e2e | projects `kind-*` and `setup`; a simulated console's `solving_at` awaited in a 120 s setup test |
| `e2e/console.spec.ts` | US13, US6 | 6 (6) | e2e | `open` presses `Pages`' `Observe` after the load (US13); `open` waits for `stars matched`, and the phone's first screen reads `Layers` for the legend (US6, approval 9) |
| `e2e/night-legibility.spec.ts` | US13 | 4 (4) | e2e | the same in its `open` |
| `e2e/live-off.spec.ts` | US13 | 1 (1) | e2e | Start first (its subject's page), then `Observe` by the bar; no `solving_at` |
| `e2e/night-picture.spec.ts` | US13 | 0 (its 2 open `/` and pass on Start: they read the theme and a row they draw) | e2e | none |
| `e2e/imaging.spec.ts` | US2, US18 | 2 (2) | e2e | `Imaging` to `Image` (US2, :54); `openImaging`'s region `Camera` with `exact: true` (US18, :37; it fails whenever the checklist answers before the session, three times in the probe's two runs) |
| `e2e/imaging-preview.spec.ts` | US18 | 2 (2) | e2e | `openImaging`'s region `Camera` with `exact: true` (:37) |
| `e2e/session.spec.ts` | US13, US6, US10, US11, US7 | 5 (5), and US6's phone first screen | e2e | `openConsole` presses `Observe`; `Layers` for the legend on a phone (US6, approval 9); site on Start's ①; Settings' own fields; renames |
| `e2e/goto.spec.ts` | US23, US7 | 2 (2) | e2e | preview on `/`, second sync in `Improve GoTo`; `Settings` link |
| `e2e/simulate.spec.ts` | US23, US26 | 2 (2) | e2e | aim tap on `Line up` with the visual kind; `/settings` |
| `e2e/mcp.spec.ts` | US7 | 1 (1) | e2e | `Settings` link |
| `e2e/tools.spec.ts` | US26 | 1 (0) | e2e | `/settings` |
| `crates/finder/tests/**` (Rust) | US14 | 0 (0) | Rust | none: three tests compare the view whole, two answers of one `checklist` each, and hold; one pins `setup_status`'s description and one the README's setup sentences, both unchanged (§ Shapes); answer 7's rule and its bound by the run's last live frame change no 062 expectation (below) |

Totals: **unit**, 89 cases edited (directly or through their file's helper) in 21 test
files, 77 of which break without their edit: the 70 in 17 files of the earlier count
(StopButton's 2 and McpNote's 1 among them, as review round 4 recounted them) and
the 19 `SESSION` readers (four `App.*` files and MountSkyBanner's other four), which US9's
kind in `targets.ts` serves and US18's checklist answer edits in their files (17 of the 19
break without it; App.live's two stream cases pass either way). `src/useSession.test.ts`'s
two site cases keep their three chip checks unedited (the owner kept the chip with no kind;
each reads it after the session's read). **e2e**, 26 of the 47 test declarations as written
(49 runs: two phone pairs) edited in 10 spec files, 25 of which break without their edit, 13
of those from US13 (the `default` and `session` consoles never solve live) and 3 more from
US18 (the two `openImaging` helpers, 063-P-3); of the 21 others, 16 open `/` or `/imaging`
on the `simulate` console and run unedited after its kind
and its `solving_at`, `night-picture.spec.ts`'s 2 open `/` on the `default` console and pass
on Start, and `pairing.spec.ts`, `tools-focus.spec.ts` and `imaging-focus-star.spec.ts`'s
design test open no typed page. Unchanged although they open `/` with no kind:
`src/components/McpSection.test.tsx`'s 4 cases (until US7's rename) and
`crates/finder/web/src/useSession.test.ts:125-138`. **Rust**, no existing test edited and
none breaking: `crates/finder/tests/console/setup_kind.rs:64-138`,
`crates/finder/tests/mcp/setup_tools.rs:215-277`'s `status_and_overrides_equal_the_routes_through_all_six_states` and
`crates/finder/tests/mcp/setup_actions.rs:58-208`'s `acting_tools_equal_the_routes_and_preserve_their_refusals` compare the view whole and hold;
`crates/finder/tests/mcp/setup_tools.rs:116-188`'s `read_tools_are_listed_without_losing_any_existing_tool` (the pinned description) and
`crates/finder/tests/console/setup_switch.rs:337-363`'s `readme_names_every_setup_route_with_its_contract` (the README's sentences) hold; the
pairing tests pair any path and the README's page words stay (064's). The owner's answer 7
changes 062's rule for a run already going at tonight's start, and no 062 test's
expectation: of the five that send *Start setup again*,
`crates/finder/tests/console/setup_kept.rs:96` stops the frames first and reads no step
after it, `crates/finder/tests/console/setup_kept.rs:189` reads only `line_up` and
`equipment` after it, `crates/finder/tests/mcp/setup_tools.rs:267` reads `line_up` and
compares the route with the tool, `crates/finder/tests/mcp/setup_tools.rs:316` stops the
frames at its console's start and waits no time after the reset, and `crates/finder/tests/mcp/setup_actions.rs:81-85` compares
the route with the tool; the tests that read `finder_focus`
(`crates/finder/tests/console/setup_live.rs:96-112`,
`crates/finder/tests/motion/setup_goto.rs:95-162`) send no reset and run less than a night;
and `crates/finder/tests/console/setup_steps.rs:397-500` moves tonight's start with no live
run. Review round 4's bound (a run counts only while its last live frame is at or after its
evidence time) only takes evidence away from a run whose frames stopped before its evidence
time, so the tests that expect `finder_focus` `not_done` hold; those that expect it `done`
from solving read it with the frames running
(`crates/finder/tests/motion/setup_goto.rs:116-121`, 31 s after the first sync, the frames
arriving steadily, so a live frame has come at or after the run's due time before the read;
it passed at the probe's US14 tip) or 10 s after a stop, from evidence recorded before it
(`crates/finder/tests/motion/setup_goto.rs:155-162`). So no owner approval is needed for
either. New tests: 22 Vitest
files, 6 browser files and `e2e/kind.setup.ts`, and 2 Rust files (spec.md, 82 scenarios).

## Verification (every story, before proposing)

- **The factory gates** (`ergane.yaml` at 8915fbd1):
  - `lint` = `cargo fmt --all --check`,
    `cargo clippy --workspace --all-targets --all-features --locked -- -D warnings`,
    `RUSTDOCFLAGS="-D warnings" cargo doc --workspace --no-deps --all-features --locked`
    and `RUSTDOCFLAGS="-D warnings" cargo doc -p finder --no-deps`;
  - `test` = `cargo nextest run --workspace --all-targets --all-features --locked`,
    `cargo test --workspace --locked --doc`, and then, in `crates/finder/web`,
    `npm ci --no-audit --no-fund`, `npm run typecheck`, `npm run format:check`,
    `npm test`, `npm run build`, `git status --porcelain -- dist | (! grep .)` and
    `CI=1 npm run e2e`.

  Every story runs both, and the judge sees their results: US14's Rust tests run in `test`'s
  `cargo nextest` line and its code in `lint`'s clippy and docs, with no change to
  `ergane.yaml` (read again at 39663cc2).
- **CI in the merge queue** runs every required `ci.yml` job.

## Prerequisites before this spec is flipped to `ready`

1. **The earlier specs have landed**: every spec in `depends_on_landed`. At 0cd0f034, 066 has
   landed (fa3de532) and 062 in part (US1 to US6, US13 and US14); 062's US7 to US16 rebuild from
   its relaunch trio (#488). The D1 fold re-anchored every `path:line` and every last writer at
   0cd0f034 (066's stories now name `api.ts`, `playwright.config.ts`, `DESIGN.md`,
   `.impeccable/design.json`, `ImagingPage.test.tsx`, `GLOSSARY.md` and `dist`). Once 062 has
   landed, read again the lines this spec cites from 062's later stories and re-run the
   validator and the dry preflight. Met at 39663cc2: 062 has landed in full (its US16, the
   simulator's tools as MCP tools, wrote `api.rs`, `mcp/tools.rs`, the README and the MCP
   tests), and the fold of the owner's answer 7 re-read every `path:line` of this trio and
   every last writer there (the page's files and the root documents are as at fa3de532).
2. **062's view as built**: read on 062's landed code that its `GET /api/setup` shape, its 409
   body with `running`, its `resets` and `session_kind` in `GET /api/session` are as cited, and
   whether a step keeps `kept` after a `redo` (§ Risks).
3. **The owner decisions are answered and the approvals given.** The decisions: met, all six
   as recommended (2026-12-02), decision 2 (c) superseded in part by D1 (2026-12-03), and D9
   (spec.md § Clarifications). Met: the seat's four readings, answered by the owner on
   2026-12-03 (spec.md § Clarifications, Session 2026-12-03): the page bar by kind as the
   seat's table (FR-009); "shows up" as "stay on Start" (FR-041, US18-S2); later nights, a
   new rule, a fresh tab opening Start each night until tonight's solving evidence is in
   (FR-042, US13); and the site chip kept while no kind is set (FR-034, US11). Met: review
   round 3's two questions, answered "1b 2a" the same day: 062's tonight, kept, read from
   the checklist (FR-043, US14), and the chip with no kind as drafted (FR-034). Met: the
   owner's answer 7 the same day, a steady run counting 30 s after *Start setup again*
   (FR-043, US14-S1), which changes 062's rule and no 062 test. The
   approvals, eight, with the test impact counted in § Test impact: given by the flip.
4. **A cynical review of this trio, then probe builds from this text alone** of the stories
   estimated at 22 KB or more, or with a new rule (the owner's rule of 2026-12-01). Review
   rounds 1 to 4 are folded (2026-12-02 and 2026-12-03), with D1, the owner's answers to the
   four readings, "1b 2a" and answer 7. The seat's probe built US14, US1, US9, US2 and US13
   from the trio at 21cc9bc7 on 2026-12-03 (`probe/063`): its three blocking and eight
   clarity defects (063-P-1 to 063-P-11) and its measure are folded (spec.md § Clarifications,
   the probe's fold). The stories cut from the five carry the probe's bytes: US14, US16, US17,
   US1, US9, US18, US2, US19 and US13 are measured (US16 and US18 in part estimated: US16's
   helper and new test file, US18's new test file); the rest are estimates at the probe's
   ratios (§ Plan traps 1). No later probe is planned: no unmeasured story is estimated at 22 KB or more
   (US17, about 22.7 KB, is mostly the probe's measured bytes),
   and the new rules (the record at the solve, the paths by kind, the fresh tab) were built by
   the probe. Review round 6 (2026-12-03) measured approval 2's renames by making them on
   39663cc2's lines and cut US7 into US7 and US26 (§ Plan traps 1); the largest is
   now US17's 22.7 KB (78 %). US3, US20, US4, US21, US5, US22, US6, US12, US10, US23, US11, US7,
   US26, US24, US8, US25 and US15 are read only and their old tests checked by reading.

## Outside the factory

- **A field night** on the owner's phone and the Surface: the page bar under the thumb; the
  status bar's shapes told apart at night by shape alone; Start, the switch question and the
  Status panel at night; Settings and Start wide on the Surface; whether the page bar or
  the status bar crowds the phone's first screen of Observe (§ Risks); and a fresh tab on
  the phone and on the Surface opening Start before tonight's solving evidence and the typed
  page after it, the same on both, and again after *Start setup again*.
- **069** puts Observe's content under the frame and fits its first screen to it; **070** the
  same for Image; **064** rewrites the cards' words, the step names and the switch's lines, and
  renames the README's and the tour's pages; the MCP activity banner goes to 069 or its own
  spec (decision 6).

## Plan traps

They bind every story.

1. **One evidence budget.** *Check:* each story's whole diff stays under 60 % of 65,536 B
   (39,321 B), measured with `git diff <base> -- . ':(exclude)crates/finder/web/dist' | wc -c`
   from the previous story's tip; the plan holds each at 75 % or less of the line at 1.35
   times its size (21,845 B raw). **The probe's measure** (2026-12-03, 21cc9bc7): US14 23,745 B
   against 17 KB estimated (1.40), US1 34,017 against 22.8 KB (1.49), US9 29,795 against
   21.8 KB (1.37), US2 28,849 against 22 KB (1.31), US13 26,502 against 19.5 KB (1.36): 1.39
   over the five. **By kind**, where the estimate named the part: Rust code 5.4 KB to 9.1 KB
   (1.68); Rust tests 11.3 to 13.7 KB with the helper's unit test and the `mod` line (1.21);
   the README's one sentence about 0.3 to 0.9 KB (3.1, the hunk's context); page code
   1.3 to 1.8 KB (1.36, US13's flags); new Vitest and browser test files 9.7 to 10.2 KB
   (1.05); fixture additions 0.9 to 1.8 KB (2.0, V0 and I0); edits of existing tests
   12.8 to 27.1 KB (2.1: US9's 5.2 to 14.3, US13's 7.6 to 12.8), about 650 B per edit of a
   line or two, each hunk with its context (a rate that misses long context lines and
   re-indents: review round 6 made approval 2's renames on 39663cc2's lines, 18 KB, not 13,
   and restated US8, US23 and US25). Re-estimates use these: a new Vitest scenario
   about 1.45 KB and a new file's head 1.1 KB; a browser scenario about 1.5 KB and its file's
   head 0.6 KB; an edited test about 650 B a hunk; page code at 1.4 times; fixtures at 2;
   documentation at 1.39 (no documentation story was probed). **Sizes** in chain order, raw and
   as a share of the line at 1.35 times (m: from the probe's bytes; e: estimate): US14 19.5 KB
   (67 %, m: the view, the rule and its bound, the README, five Rust tests); US16 7.5 KB (26 %,
   m and e: the record at the solve, `keep_solving` and its test, one Rust test); US17 22.7 KB
   (78 %, m and e: the rig 9.5, the types, `usePolling`, `useSetup` and its test, the kind
   projects 3.6, measured; the rig's missing parts 1.0, US17-S3 1.9 and the kind setup's last read 0.2); US1 18.6 KB (64 %,
   m: Start 6.6, `App` 1.9, `PageLink`, five Vitest scenarios 8.9); US9 19.8 KB (68 %, m: the
   paths 2.2, two scenarios 3.2, approval 6's US9 edits 14.3); US18 18.1 KB (62 %, m: the
   render rule, `onKind` and the picker 2.0, three scenarios 5.8, the five `serve` answers 9.2,
   two `exact: true` edits 1.1); US2 15.7 KB (54 %, m: the bar 2.9, the top bar 2.0, `App` 1.2,
   the bar's CSS 0.5, four scenarios 5.8, approval 1's edits 3.3); US19 14.3 KB (49 %, m: the
   heights 3.4, `App`'s sticky top 1.2, the project 1.9, `e2e/frame.ts` 2.6, three browser
   scenarios with 063-P-2's waits 5.2); US13 17.7 KB (61 %, m: 26.5 less the five `serve`
   answers, plus 063-P-8's render); US3 8.3 KB (28 %, e); US20 15.2 KB (52 %, e: the dialog and
   More 7.6, three scenarios 5.6, the browser test 2.0); US4 16.1 KB (55 %, e: the site form's
   move about 9.9); US21 8.8 KB (30 %, e); US5 18.1 KB (62 %, e: 13 at 1.39); US22 8.8 KB (30
   %, e: the types and hook 3.1, S 3.0, one scenario 2.7); US6 25 KB (86 % of this record's 39 KB line
   at x1.35, 51 % of the judge's 64 KiB, the line since 2026-12-04; m: the first attempt's
   15.4, plus the owner's answers of 2026-12-04, about 9.6); US12 13.6 KB
   (47 %, e: 9.8 at 1.39); US10 10.8 KB (37 %, e: six hunks of Vitest edits and the two session
   tests); US23 19.5 KB (67 %, e: approval 7's re-indented `finally`); US11 13.9 KB (48 %, e:
   five Vitest scenarios and two edits); US7 19.2 KB (66 %, e: its renames 13.3, made on
   39663cc2's lines, the code 1.8, two scenarios 4.1); US26 8.8 KB (30 %, e: its renames 5.2,
   made the same way, the code 1.0, one scenario with its file 2.6); US24 4.8 KB (16 %, e); US8
   19 KB (66 %, e: new design file entries with `html` and `css`, two long paragraphs); US25 21
   KB (72 %, e: the nine lines in three hunks of whole paragraphs, 18.2 made the same way);
   US15 16.7 KB (57 %, e: 12 at 1.39). None is over 75 %; US17 is the closest, then US25.
   Earlier folds made six cuts (US13 from US9, FR-038 to US9 from US1, Start's browser test to
   US3 from US2, the panel to US12 from US6, the evening sections and the chip to US10 and US11
   from US7, the design file to US15 from US8); the probe's fold made ten more (US16, US17,
   US18, US19 from the probed stories; US20 to US25 from the re-estimated ones), and moved
   US13's five checklist answers to US18; review round 6 made one more (US26 from US7, by its
   renames' measure). A story that measures over 29,127 B (1.35 times it under the line) is cut
   again by the seat before the flip.
2. **A kind cannot be unset; the shared consoles hold one.** *Check:* the projects
   `kind-default`, `kind-session` and `kind-simulate` (with `FINDER_URL`, `kind-default`
   alone) set the imaging kind and skip `line_up` once, and on a simulated console wait for
   its `solving_at` in a 120 s setup test, before the projects that depend on them (US17); `setup` depends on
   `kind-default` for order alone (US19); no test in the `default`, `session` or
   `simulate` project sets a kind but `crates/finder/web/e2e/simulate.spec.ts`'s eyepiece-star
   tap (US23), which switches to visual with `setKind` while nothing runs (062 FR-008) and, in
   a `finally`, back to imaging, skipping `line_up` again if the switch left it `not_done`, so
   a failed tap leaves the console as the next file needs it (the `simulate` project runs one
   file at a time, `workers: 1`); every `frame-*.spec.ts` sets the kind it needs with
   `setKind` on the `setup` console (which waits for its `solving_at` in a 120 s test) and
   leaves the mount still, no lease holder running and no *Start setup again* sent (on a
   console that solves without a break, the evidence would not return for 30 s, so fresh tabs
   would open Start meanwhile, FR-043).
3. **The top bar's width.** Nothing is added to the top bar's row below 80rem: the Imaging link
   goes (US2) and Setup becomes Settings (US7). From 64rem the chips show their labels, and
   today's row with the three page links would need about 1,185 px against 1,024 (estimated:
   wordmark 100, frame chip 150, Target 95, site chip 140, Settings 80, the three links 245,
   Stop 80, Night 95, gaps 120, padding 80), so the bar joins the row only from 80rem, where
   about 95 px are left (about 235 px with a kind, once US11 takes the site chip out; with
   no kind the chip stays and the bar holds Start alone). The row is capped at 90rem, not by
   `.page-width`, whose
   chart-aspect cap would give it about 980 px at 1280 by 720 with a turned frame (FR-011).
   *Check:* US19-S1 fits 390 and 412 px and US19-S2 1280 and 1440 px; the row's class read from
   the diff; 360 px is not measured (today's bar is not either).
4. **Junk from App-level stubs.** *Check:* `getSetup`, `getOverrides` and `useStatus` accept
   only `200` with an object under `setup`, a list under `overrides`, and an object under
   `status` with a list `groups`; US17-S1, US21-S2 and US22-S1.
5. **No `status` or `alert` at rest.** *Check:* US1-S1 (in `main`); `crates/finder/web/src/components/MountSkyBanner.test.tsx:37`,
   `:57-60` and `:92` unchanged.
6. **The fixed bar lives in the sticky header** (`z-30`), above the nonmodal sheets (`z-20`):
   *Check:* US19-S3 (a sheet ends above the bar); the Status panel sits between the frame's
   heights.
7. **A later story never changes what an earlier story's test finds.** Every query a
   committed test makes (a role and name, a count, an order, a `nextElementSibling`, a first
   or last child) finds the same elements at every later story's tip; a later story adds no
   match to it and moves nothing it finds. An earlier story's test file is an existing test:
   no story writes a test file an earlier one created, and each adds its own (US5 writes
   `StartTools.test.tsx`, not US4's `StartCards.test.tsx`). `src/test/frame.ts` and
   `e2e/frame.ts` are shared fixture modules, not test files: a later story adds exports to
   them, lists them in its `writes`, and changes no export already there. *Check:* every
   earlier test passes unchanged at each story's tip, and its queries are written so:
   (a) Start's foot is the navigation `Start's foot`; its links `Observe`, `Image` and `Tools`
   are found inside it by exact name (Playwright `exact: true`), never in `main` at large,
   since ③ holds `Open Observe to watch it` (US21) and the banner holds `Pages`' `Observe`
   and `Image` (US2); the page bar's links are found inside the navigation `Pages`, and
   `Finder home` inside the banner. The bar's items vary by kind (FR-009), so a test that
   reads the bar sets the kind it reads, and a test of a typed page sets a kind (US9's rig
   rule: the session carries the checklist's kind) and a checklist with `solving_at` (V or
   I, FR-042). (b) The cards' order is read from each named region's
   document position, never from a list of every region inside `Setup checklist`, since US5
   puts regions inside open cards (`Mount and pointing model`, `Aim point`, `Focus`,
   `Calibration`, `Align the finder camera`). (c) The open card is read from the step headers'
   `aria-expanded`, never from a count of expanded buttons (More is one, US3). (d) A card's
   lines (`reason`, `note`, `Kept from …`) are read from its region's text, never by
   `getByText`, since US3 describes `Skip` by the step's `unavailable`, often the words of its
   `reason`; glyphs and state words from the header button's text. (e) `status` and `alert`
   are counted inside `main` or a card; the frame adds neither at rest (the status bar is a
   button, the Status panel is not in the document while closed), so `MountSkyBanner.test.tsx`
   (:37, :57-60, :92) and `crates/finder/web/e2e/session.spec.ts:117`'s unscoped `status` hold. (f) Dialogs are
   found by name (`Choose a target`, `Choose a frame`, `Switch to …`, `Status`); the frame
   adds none while closed, so `crates/finder/web/e2e/console.spec.ts:96`'s and `crates/finder/web/src/components/StopButton.test.tsx:98`'s unscoped
   `dialog` hold. (g) Document order never changes: Start's is the heading, the kind group,
   the checklist, the foot; Settings' the header, then Setup's sections as siblings in
   Setup's order, `Recording` after `Imaging camera` from US23 (approval 7) and `MCP` last
   (`crates/finder/web/src/components/RecordingSection.test.tsx:68`,
   `crates/finder/web/src/components/McpSection.test.tsx:89`); US24's columns are grid placement over that order. (h) The status
   bar's button is found by the pattern `^Status:` or exactly `Status`; ①'s is `Open Status`.
   (i) Requests are counted by URL (`/api/setup`, `/api/status`, `/api/imaging`,
   `/api/overrides`), never as all `fetch` calls, since US6 reads `/api/status` every 5 s,
   US21 reads `/api/overrides` when ③ opens and US5's finder camera's focus aid reads its own
   every second; `EventSource`s are counted only by `App.live.test.tsx` at `/` and US5-S4, and
   Start opens none. (j) The top bar stays the first `banner` (`crates/finder/web/src/components/ImagingPage.test.tsx:139`) and
   the `header` that holds `Finder home` (`crates/finder/web/src/components/StopButton.test.tsx:45`, `crates/finder/web/src/components/StopTrack.test.tsx:50`,
   `crates/finder/web/src/components/McpNote.test.tsx:56`); one button `Stop` (`crates/finder/web/src/components/McpNote.test.tsx:55`); one link `Tools` per
   page and none in `Pages` (`crates/finder/web/src/components/ToolsPage.test.tsx:60`, `crates/finder/web/e2e/tools.spec.ts:51`).
8. **Settings stays `SetupPage`.** *Check:* the host tests of § Shapes pass unchanged; the MCP
   section stays last.
9. **The paths read the session; a load's choice reads the checklist.** `App` decides the
   typed paths and the bar by `session.session_kind` (062 FR-006), never by the checklist's
   `kind`, and a load's first choice by `solving_at` of `useSetup`'s first good answer
   (FR-042), never by `session.field`; Settings holds the same sections at every kind.
   *Check:* US9-S1, US9-S2, US18-S1, US13-S1 to US13-S6; US7-S1 renders Settings at both kinds.
10. **Locators in the block's own region.** Each card's controls are asserted inside the card's
    region, the status items inside the status bar's button, the panel's rows inside the
    dialog, the foot's inside `Start's foot` (trap 7).
11. **Night mode.** Start (US20-S4), the bar (US19-S3), the status bar (US6-S3), the panel
    (US12-S2) and Settings (US24-S1) each have a night screenshot with no off-red pixel.
12. **A replaced path never loops Back.** `/setup` at every kind (US26) and, with no kind, `/`
    and `/imaging` (US9) are replaced in history, never pushed, at load, on `popstate` and
    after a push, query and hash kept; so is a typed path at a load before tonight's solving
    evidence (US13). *Check:* US9-S1, US13-S1, US26-S1.
13. **Fake timers with `<App />`.** `useSession` polls every 500 ms with a mount: assertions
    count only `/api/setup` or `/api/status` requests.
14. **Dates in the test's time zone.** Fixtures' kept times are at 12:00 UTC, so `13 Jan` in
    any zone within 11 hours of UTC.
15. **No timing, place or host in committed text.**
16. **Typed paths wait for the session.** Until the session's first good read a typed path
    shows Start's body and keeps its path (FR-040), so a test of `<App />` at `/` or
    `/imaging` with a kind finds the typed page's elements with `findBy…`, after that read,
    never with `getBy…` at once (`crates/finder/web/src/App.test.tsx`'s first test, approval 6);
    from US13 its stub also answers `/api/setup` with a checklist holding `solving_at`, or the
    load opens Start (FR-042). *Check:* US18-S1, US13-S4.

## Risks

- **The phone's first screen.** The page bar covers the window's last 3.5rem at every scroll
  position and the status bar (US6) moves every page down 2rem; below 64rem nothing shrinks for
  either (FR-012). The console's first-screen tests
  (`crates/finder/web/e2e/console.spec.ts:65-76`,
  `crates/finder/web/e2e/session.spec.ts:78-102`) check the viewport with `toBeInViewport` and
  `bottom <= height`, which see nothing that covers an element. No first-screen scenario is
  added and no later probe measures it: the probe's full browser runs at its US2 and US13 tips
  passed both with the page bar (their only failures were 063-P-2's and 063-P-3's, folded). The
  status bar's 2rem was not probed, and US6's first attempt failed both at 390 by 844 and
  escalated; the owner answered on 2026-12-04 (spec.md § Clarifications): the card is shorter
  and the legend opens from `Layers` below 40rem (FR-048, FR-049, approval 9), and US6-S5
  checks the owner's own phone, 448 by 838 in Chrome with a 4:3 frame, against the page bar's
  top, which `toBeInViewport` alone does not see. Measured on the first attempt's build at
  448 by 838 with the shorter card, the 4:3 chart ends 133 px above the page bar.
- **Presses at a box's centre on a phone.** `crates/finder/web/e2e/imaging.spec.ts:70-74` and
  `crates/finder/web/e2e/stack.spec.ts:43-47` (412 by 915) call `scrollIntoViewIfNeeded` and
  press with `page.mouse` at the box's centre, and `crates/finder/web/e2e/simulate.spec.ts:309-316`
  (412 by 915) taps the preview by raw coordinates, on Setup and from US23 in Start's
  `Line up` card.
  `scrollIntoViewIfNeeded` does not scroll a control that is already fully in the viewport, so
  one in the bottom 56 px would press the page bar instead. The probe's run at its US2 tip
  passed the three with the page bar (at its US13 tip `imaging.spec.ts`'s failed earlier, on
  063-P-3, before its press); simulate.spec's tap moves to Start's `Line up`
  card in US23, unprobed, and a failure there escalates from US23 to the seat.
- **`/imaging` and `/tools` at 390 px** are not asserted (US19-S1 checks them at 412): 063
  changes neither's content below 64rem (Tools gains its columns from 64rem, US24), no test
  measures them below 412 today, and Image's content is 070's.
- **360 px and narrower** are not measured.
- **062's view after a redo**: if a redone step carries no `kept`, `Keep` never shows (062's
  MCP `set_setup_step` still undoes it).
- **The owner's answers** (2026-12-03, spec.md § Clarifications) are folded: the bar by kind
  and "stay on Start" as written; later nights as FR-042 and US13, on 062's tonight read
  from the checklist (US14, answer 5); the site chip kept with no kind; it opens Start, whose kind
  choice comes first; ① with the site follows the kind (FR-034, US11, answer 6).
- **A console that never solves live** (no finder camera, no scope node, clouds, a finder
  camera far out of focus) opens Start in every fresh tab and reload at a typed path;
  Observe and Image are one tap away. That is the owner's rule as written; the field night
  (§ Outside the factory) shows whether it irks.
- **Recording at the solve writes `session.json`** from the live loop's receipt path, under
  the session guard it already holds (§ Interfaces): with a site at most once per run per
  night and once more after each *Start setup again*; without a site at most once per 12 h
  while a run lasts (its time then the run's last live frame); never for a run whose frames
  stopped. Each is one small write with `sync_all` while the receipt holds the guard, as
  every `update_setup` holds it. A failed write is reported on stderr and tried again from
  the receipt path at most once a minute; the checklist's reads still record it by their own
  write, as 062's do. *Probed:* US14's scenarios and `setup_goto.rs` passed on the paused
  clock at the probe's US14 tip.
- **The kind setup's 60 s wait** for a simulated console's `solving_at`, in a test raised to
  120 s: the simulated consoles stream and solve from their start, which
  `crates/finder/web/e2e/simulate.spec.ts` relies on today, and about 30 s of steady solves
  make the evidence; a console that fails to solve fails `kind-simulate` (or `setKind`) on
  the poll, which names the cause, rather than on the test's timeout or a later test
  landing on Start.
- **The helpers' press of `Observe`** on the `default` and `session` consoles runs before the
  first-screen checks (`crates/finder/web/e2e/console.spec.ts:65-76`,
  `crates/finder/web/e2e/session.spec.ts:78-102`): a link press in the fixed page bar moves
  no scroll, so the first screen is read at the top as before. *Probed:* they passed at the
  probe's US13 tip.
- **The e2e phases.** Playwright 1.64.1 starts a project only once its dependencies have
  finished: a phase holds every project whose dependencies are done, and the next phase
  starts when its last test ends. The `kind-*` projects make the first phase (one short test
  each); `default`, `session`, `simulate` and `setup` share the second, as `default`,
  `session` and `simulate` share one phase today, because `setup` depends on `kind-default`
  for order alone. Without that dependency `setup` would join the first phase, and the three
  others would wait for the whole frame suite on every gate and CI run. The cost kept: a
  failed `kind-default` skips `setup` as well as `default` (the run still fails), and
  `--project=setup` runs `kind-default` too.
- **A `FINDER_URL` console that already holds the visual kind** keeps it: `kind.setup.ts` sets
  a kind only while none is set, so its last read finds `kind` `visual` and fails before any
  test of `default` runs, naming the cause. Such a run switches the console to imaging first;
  CI never uses `FINDER_URL`.
- **The eyepiece tap's switch to visual** answers 409 if a lease holder runs (062 FR-008);
  simulate.spec's earlier tests leave none running today; US23's gate runs the file whole,
  unprobed, and a 409 there escalates. Whether 062's switch back to imaging leaves `line_up`
  skipped is read on 062's landed code; the restore skips it again either way (trap 2).
- **Two model-reset buttons** show when ④ and More are both open; each test scopes its press
  (More's inside `Start's foot`, ④'s inside `Improve GoTo`).
- **One more request every 5 s per window for each of the checklist and the status**; 071's
  status keeps the scope node's health read alive while it is read (071 FR-009).

## Refinement Record

Drafted on 2026-12-01 by the plate-solver operator seat's spec agent against `main` at
8915fbd1, from the owner's split and UX decisions of 2026-11-30, the old-to-new map, the boards,
062's and 071's trios and 066's for its shared files; review round 1 folded on 2026-12-02; the
owner's D1 and D9 folded on 2026-12-03 against `main` at 0cd0f034, with 062's relaunch trio
(#488) for its later stories; review round 2 folded the same day (`main` at 700d443c); the
owner's answers to the four readings folded the same day (`main` at ed7ebd13); review round 3
and the owner's answers "1b 2a" folded the same day against `main` at 11e7c64f (062 landed but
its US16); the owner's answer 7 (a steady run counts 30 s after *Start setup again*, a change
to 062's rule carried by US14) folded the same day against `main` at 39663cc2 (062 landed in
full), the revision this record reviews, and review round 4 (a run counts only while its
frames still solve; the record at the solve bounded and written under the guard it holds)
folded the same day at the same revision, and the seat's trial build of US14, US1, US9, US2
and US13 (its defects 063-P-1 to 063-P-11 and its measure, which cut the chain into
twenty-five stories) and review round 6 (US7 cut into US7 and US26; the page rig proven
in US17) folded the same day at the same revision: every `path:line` and every
last writer was read there, and its page files and root documents are as at fa3de532;
nothing built or run for this record but the probe
(§ What was read). 063 is no longer page-only: US14 changes the console's server, under
the same gates (`ergane.yaml`'s `cargo nextest run --workspace` among them). Writes come from
the task text. Shared writes name, for the first 063 story in chain order that writes an
existing file, the spec story that last wrote it on `main` at 39663cc2 (066, landed, now for
`api.ts`, `playwright.config.ts`, `DESIGN.md`, `.impeccable/design.json`,
`ImagingPage.test.tsx`, `imaging-preview.spec.ts`, `GLOSSARY.md` and `dist`; 062 for US14's
four existing files). Within the spec, each story's files written by an earlier one are
ordered by `depends_on_merged` (the chain US14, US16, US17, US1, US9, US18, US2, US19, US13,
US3, US20, US4, US21, US5, US22, US6, US12, US10, US23, US11, US7, US26, US24, US8, US25, US15);
`src/test/frame.ts` and `e2e/frame.ts` are shared fixture modules (§ Plan traps 7). Six
existing files have no spec story as their last writer and so no shared-writes entry:
`crates/finder/web/src/App.test.tsx` and `crates/finder/web/e2e/console.spec.ts` (the
console's first commit, 11989bc6), `crates/finder/web/src/components/RecordingSection.test.tsx`
and `crates/finder/web/src/App.target.test.tsx` (fixes, 6eb1e337, 80cbd51d), and
`crates/finder/web/e2e/mcp.spec.ts` and `crates/finder/web/e2e/simulate.spec.ts` (e2e fixes,
032b34db, dfe31ea7). Every choice the record rests on is an owner decision or approval in
spec.md: decisions 1 to 6 as answered on 2026-12-02, decision 2 (c) as D1 supersedes it in
part, D9, the owner's answers of 2026-12-03 to the seat's four readings (the bar by kind,
"stay on Start", a fresh tab's Start each night, the site chip kept with no kind) and to
review round 3 ("1b": 062's tonight, kept, decides a fresh tab; "2a": the site chip with no
kind as drafted), all in § Clarifications; decisions 2 and 3 and D1 for US17, US1, US9,
US18, US2, US19, US22, US6 and US12; 1 for US2, US19, US7, US26 and US24; 5 for US3 and US20; 4 for
US4 and US21; 062's note to the page spec for US5's Track control; answer 1b, answer 7 and
review round 4's fold for US14 and US16, answer 1b for US13; D1 for US10 and US23; D9 with the
no-kind answer and answer 2a for US11; 6 for what is left out; review round 3's design file
finding, FR-044, for US15, and FR-036's nine placings, now FR-047, for US25; the probe's fold
and review round 6 of 2026-12-03 for the cut of each story; approvals 1 to 8, given by the flip, for the edits
each names (plan.md § Test impact).

```yaml
version: 1
reviewed_revision: 39663cc2969295b5f3b87e7c0b6074527772bada
stories:
  US14:
    tests:
      - path: crates/finder/tests/console/setup_solving.rs
        status: new
        disposition: add
        assertion: "sim_console, tokio clock paused, frames stopped as the first request, then site 40 N 75 W and visual kind; the noted session read holds no pointing; frames started: GET /api/setup, then GET /api/session, and setup_status read once a second until a read holds solving_at, within 120 s, then twice more; no solving_at in any answer read under 30 s after the noted time; then a number at least 30 s after it and at most the time of the GET /api/session read right after that answer, structuredContent the same, both unchanged later; session.json setup.times.solving equal to it; then POST /api/setup/reset setup with the frames running: the reset's answer has no solving_at and finder_focus not_done; GET /api/setup once a second until solving_at again, within 120 s: equal to session.json's setup.again_at plus 30, finder_focus done with the note Good enough · focus anyway?, setup.times.solving equal to it"
        decision: "spec.md:US14-S1"
      - path: crates/finder/tests/console/setup_solving.rs
        status: new
        disposition: add
        assertion: "no kind after 40 s of live solves: needs_kind true, no solving_at, no setup key in session.json; visual kind with finder focus error 100 from the start after 40 s of frames: no solving_at while the session's field has fov_deg null"
        decision: "spec.md:US14-S2"
      - path: crates/finder/tests/console/setup_solving.rs
        status: new
        disposition: add
        assertion: "fixed_console at live::START, site 40 N 75 W, seeded visual kind: times.solving START-60 gives solving_at START-60; START-86400 none; START-60 with again_at START-30 none; POST /api/setup/reset setup's answer none"
        decision: "spec.md:US14-S3"
      - path: crates/finder/tests/console/setup_solving.rs
        status: new
        disposition: add
        assertion: "README's ## Setup checklist, whitespace collapsed, holds the solving_at sentence (counted from the later of the run's start and tonight's start, kept for the night) after the sentence beginning GET /api/setup answers the setup checklist"
        decision: "spec.md:US14-S4"
      - path: crates/finder/tests/console/setup_solving.rs
        status: new
        disposition: add
        assertion: "set up as US14-S1; frames started, GET /api/setup once a second until solving_at, within 120 s; frames stopped, 10 s, POST /api/setup/reset setup, 40 s, GET /api/setup: the reset's answer and that read hold no solving_at and finder_focus not_done; session.json setup.times.solving equals the first solving_at and is before setup.again_at"
        decision: "spec.md:US14-S5"
      - path: crates/finder/src/setup.rs
        status: new
        disposition: add
        assertion: "a #[cfg(test)] test of solving_evidence, four rows: evidence kept at or after after gives None; since before after, not moving, last at or after after + 30, gives after + 30; due after last gives None; without a site, a run older than 12 h with no evidence in the last 12 h gives last"
        decision: "spec.md:US14-S5"
      - path: crates/finder/tests/motion/setup_goto.rs
        status: existing
        disposition: preserve
        assertion: ":116-121 and :155-162 pass unchanged under answer 7 and the stopped-run bound: the 31 s read finds a live frame at or after since + 30, and the done reads come with frames running or from evidence recorded before the stop"
        decision: "spec.md:US14-S4"
      - path: crates/finder/tests/console/setup_kind.rs
        status: existing
        disposition: preserve
        assertion: ":64-138 compare the setup view whole and pass unchanged: solving_at is skipped when absent, and none of their consoles solves live for 30 s with a kind set"
        decision: "spec.md:US14-S4"
      - path: crates/finder/tests/mcp/setup_tools.rs
        status: existing
        disposition: preserve
        assertion: ":215-277 status_and_overrides_equal_the_routes_through_all_six_states passes unchanged: setup_status's structuredContent equals the route's answer, solving_at or not; after its Start setup again it reads line_up alone at once; :116-188 read_tools_are_listed_without_losing_any_existing_tool keeps setup_status's description"
        decision: "spec.md:US14-S4"
      - path: crates/finder/tests/mcp/setup_actions.rs
        status: existing
        disposition: preserve
        assertion: ":58-208 acting_tools_equal_the_routes_and_preserve_their_refusals passes unchanged: each acting tool, reset_setup among them, answers what its route answers"
        decision: "spec.md:US14-S4"
      - path: crates/finder/tests/console/setup_switch.rs
        status: existing
        disposition: preserve
        assertion: ":337-363 readme_names_every_setup_route_with_its_contract passes unchanged: each of its README sentences is found by contains, and US14 adds one beside them"
        decision: "spec.md:US14-S4"
    preserved_behavior:
      - "the checklist's steps, times, notes, next step and counts are as 062 computes them but for the owner's answer 7 and review round 4's bound: a run already going at tonight's start (the solar transit, 12 h back without a site, or the last Start setup again) counts 30 s after it, only while its last live frame is at or after that time, and without a site a run older than 12 h is recorded again at its last live frame; checklist and the record at the solve use the one helper solving_evidence, and finder_focus follows; the record at the solve sets times.solving as checklist would at its next read, and checklist never writes an older copy over it"
      - "no 062 test's expectation changes with answer 7 or the bound: crates/finder/tests/console/setup_kept.rs:96 and :189, crates/finder/tests/mcp/setup_tools.rs:267 and :316 and crates/finder/tests/mcp/setup_actions.rs:81-85 send Start setup again and read no finder_focus, next, counts or solving_at 30 s or more after it with frames running; setup_live.rs and setup_goto.rs read finder_focus with no reset, setup_goto.rs's done reads with frames running or from evidence recorded before its stop (plan.md § Test impact)"
      - "no setup record is written while no kind is set; GET /api/session and its field are unchanged"
      - "setup_status's description and the README's tool line stay as 062 wrote them"
    checks:
      development:
        - "cargo nextest run -p finder --test console --test mcp --test motion setup_"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/setup.rs
      - crates/finder/src/session.rs
      - crates/finder/README.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/setup_solving.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/setup.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "063 depends_on_landed 062-console-keeps-a-setup-checklist, whose US15 last changed setup.rs (11e7c64f)"
      - path: crates/finder/src/session.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 062-console-keeps-a-setup-checklist, whose US8 last changed session.rs (5ead4087)"
      - path: crates/finder/README.md
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US16
        disposition: merge_order
        reason: "063 depends_on_landed 062-console-keeps-a-setup-checklist, whose US16 last changed README.md (39663cc2)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 062-console-keeps-a-setup-checklist, whose US8 last changed tests/console/main.rs (5ead4087)"
    open_questions: []
  US16:
    tests:
      - path: crates/finder/tests/console/setup_solving_record.rs
        status: new
        disposition: add
        assertion: "finder_focus_hold's rig, visual kind: only GET /api/session until pointing.source live, 40 s more, finder focus error 100, 10 s more, then the session (pointing.time at least 5 s before its time) and only then GET /api/setup: solving_at a number, session.json setup.times.solving equal, finder_focus done with Good enough · focus anyway?"
        decision: "spec.md:US16-S1"
      - path: crates/finder/src/setup.rs
        status: new
        disposition: add
        assertion: "a #[cfg(test)] test of keep_solving in a module of its own: the record under the lock holding evidence at or after after keeps it (the read's older copy is not written back); holding none, or one before after, takes the read's; None from the read keeps the record's"
        decision: "spec.md:US16-S1"
    preserved_behavior:
      - "solving_at and times.solving take the value FR-043's helper gives, as in US14; US14's tests pass unchanged"
      - "receive_live_frame writes under the guard it holds, write first then commit, and calls nothing that locks the session again; a failed write is retried from the receipt path at most once a minute"
      - "no setup record is written while no kind is set; GET /api/session and its field are unchanged; the README is as US14 left it"
    checks:
      development:
        - "cargo nextest run -p finder --test console --test mcp --test motion setup_"
        - "cargo nextest run -p finder --lib setup::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/setup.rs
      - crates/finder/src/session.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/setup_solving_record.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US17:
    tests:
      - path: crates/finder/web/src/useSetup.test.ts
        status: new
        disposition: add
        assertion: "renderHook(useSetup) over the rig's stub (no App), fake timers, /api/setup answering V, junk {status: ok}, 500, a rejection: four reads at 0, 5, 10 and 15 s while visible, none in 10 s hidden; the hook's checklist stays V; no uncaught error"
        decision: "spec.md:US17-S1"
      - path: crates/finder/web/e2e/kind.setup.ts
        status: new
        disposition: add
        assertion: "sets the imaging kind while GET /api/setup says needs_kind, skips line_up only while not_done, reads it again for kind imaging and line_up not not_done (skipped, or done on a console that kept an aim), and while it says simulated polls GET /api/setup until solving_at is a number within 60 s, in a setup test of 120 s, as the projects kind-default, kind-session and kind-simulate, before default, session and simulate; with FINDER_URL as kind-default alone, before the chain default, session, simulate"
        decision: "spec.md:US17-S2"
      - path: crates/finder/web/src/useSetup.test.ts
        status: new
        disposition: add
        assertion: "rig at /tools, unpaired, N, GET /api/setup answering 500, a rejection, junk, then V for every later read, GET /api/session the unpaired session named as the scenario's answer, and PUT /api/setup/kind I: path /tools, heading Tools; session_kind visual (the first checklist past the error, rejection and junk); /api/health the catalogue, /api/similar SIMILAR_M42, /api/elsewhere {version: test}; PUT 200 I, then session_kind imaging; a second rig, only the PUT named: no session_kind, PUT 200 I, then /api/setup I and session_kind imaging"
        decision: "spec.md:US17-S3"
    preserved_behavior:
      - "every existing page test passes unchanged: no page reads the new reader yet"
      - "every browser test of default, session and simulate passes unchanged on its console's imaging kind, line_up not not_done"
    checks:
      development:
        - "npm test -- useSetup"
        - "npx playwright test --project=default --project=session --project=simulate"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/usePolling.ts
      - crates/finder/web/src/useSetup.ts
      - crates/finder/web/src/useSetup.test.ts
      - crates/finder/web/src/test/frame.ts
      - crates/finder/web/playwright.config.ts
      - crates/finder/web/e2e/kind.setup.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 066-one-focus-button-follows-a-star, whose US8 last changed api.ts (afc2fc1f)"
      - path: crates/finder/web/dist
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US10
        disposition: merge_order
        reason: "063 depends_on_landed 066-one-focus-button-follows-a-star, whose US10 last changed dist (fa3de532)"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "063 depends_on_landed 066-one-focus-button-follows-a-star, whose US9 last changed playwright.config.ts (a7256578)"
    open_questions: []
  US1:
    tests:
      - path: crates/finder/web/src/components/StartPage.test.tsx
        status: new
        disposition: add
        assertion: "N with the paired session at /start: heading Start level 1; group Session kind with Visual session and Imaging session not pressed, each with its line; Choose what is at the focuser tonight.; no region Setup checklist; the navigation Start's foot holds the link Tools /tools and no link Observe or Image; in main no status or alert"
        decision: "spec.md:US1-S1"
      - path: crates/finder/web/src/components/StartPage.test.tsx
        status: new
        disposition: add
        assertion: "V with the paired session: Visual session pressed; 2 of 5 done; regions Equipment & site, Focus the finder camera, First solve, Improve GoTo, Line up in order by document position, each with one named header button whose text shows 1 to 5 and the state words Done, Done, Next, Not done, Skipped; of the five headers only First solve's expanded, its region's text holding No push-to; no GoTo.; after the checklist the navigation Start's foot holds Observe / and Tools"
        decision: "spec.md:US1-S2"
      - path: crates/finder/web/src/components/StartPage.test.tsx
        status: new
        disposition: add
        assertion: "V: opening Equipment & site leaves it the only expanded card, its text holding Kept from 13 Jan and First solve's text no longer No push-to; no GoTo.; opening Focus the finder camera leaves it the only one, its text holding Good enough, focus anyway?; pressing it again leaves none expanded"
        decision: "spec.md:US1-S3"
      - path: crates/finder/web/src/components/StartPage.test.tsx
        status: new
        disposition: add
        assertion: "I with the unpaired session: Imaging session pressed; seven regions in order numbered 1 to 7, Darks & flats showing optional; Equipment & site expanded with Next, its text holding Not paired, pair it in Settings; Focus the imaging camera Done; 2 of 6 done; the navigation Start's foot holds no Image and no Tools; with the paired session and I, Start's foot holds Image /imaging and Tools"
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/src/components/StartPage.test.tsx
        status: new
        disposition: add
        assertion: "N then PUT answered V then 409: Visual session sends PUT /api/setup/kind {kind: visual} and reads again, then pressed with First solve expanded; pressing it again sends nothing; Imaging session sends {kind: imaging} and shows the alert the kind could not be saved in the group, no read after"
        decision: "spec.md:US1-S5"
    preserved_behavior:
      - "every existing page test passes unchanged: Start is a new path and no other page changes"
      - "App-level stubs that answer junk for /api/setup change nothing on any page"
    checks:
      development:
        - "npm test -- StartPage ToolsPage"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/PageLink.tsx
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/components/StartPage.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/App.tsx
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "063 depends_on_landed 055-nudge-arrows-follow-the-frame, whose US5 last changed App.tsx (936b140d)"
    open_questions: []
  US9:
    tests:
      - path: crates/finder/web/src/components/PagePaths.test.tsx
        status: new
        disposition: add
        assertion: "N, unpaired, after the first read: /, /imaging?from=old#here and /elsewhere each replaceState to /start, /start?from=old#here and /start, no pushState, path /start, heading Start level 1; /tools keeps /tools with heading Tools"
        decision: "spec.md:US9-S1"
      - path: crates/finder/web/src/components/PagePaths.test.tsx
        status: new
        disposition: add
        assertion: "paired with V and with I: / keeps / with heading Chart a frame, /imaging keeps /imaging with heading Imaging and /elsewhere keeps /elsewhere with heading Chart a frame, in both kinds, no replaceState"
        decision: "spec.md:US9-S2"
      - path: crates/finder/web/src/App.test.tsx
        status: existing
        disposition: replace
        assertion: "the session answers {site:null,target:null,session_kind:visual} and /api/setup V where the health data answered them; the first test finds Chart a frame after the reads; its three checks as they were"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/components/ImagingCameraSection.test.tsx
        status: existing
        disposition: replace
        assertion: "each session answer gains session_kind imaging, and the stub answers /api/setup with I; the save, its request and the return to guidance as they were"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        status: existing
        disposition: replace
        assertion: "the three sessions of :134-166 gain session_kind imaging, and serveApp answers /api/setup with I; every check as it was"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/components/McpNote.test.tsx
        status: existing
        disposition: replace
        assertion: "the it.each session gains session_kind visual, and the stub answers /api/setup with V; one enabled Stop on / and /setup as it was"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/components/SetupPage.test.tsx
        status: existing
        disposition: replace
        assertion: "the pushState case's session gains session_kind visual, the file's SESSION as it is, and its stub answers /api/setup with V; its steps and checks as they were"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        status: existing
        disposition: replace
        assertion: "serve and the GoTo case's session gain session_kind visual, and serve answers /api/setup with V, which the GoTo case's stub falls back to; every check as it was"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/components/StopTrack.test.tsx
        status: existing
        disposition: replace
        assertion: "serve's session gains session_kind visual, and serve answers /api/setup with V; the / cases wait for the guidance's GoTo as they did"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/components/ToolsPage.test.tsx
        status: existing
        disposition: replace
        assertion: "serve's session gains session_kind visual; US5-S5's and FR-017's returns to / as they were"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/App.calm.test.tsx
        status: existing
        disposition: preserve
        assertion: "passes unchanged on SESSION's visual kind (src/test/targets.ts): the star hold's five cases; its checklist answer comes in US18"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/App.live.test.tsx
        status: existing
        disposition: preserve
        assertion: "passes unchanged on SESSION's visual kind: the stream, the live reports, staleness and the uploaded chart; its checklist answer comes in US18"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/App.rotation.test.tsx
        status: existing
        disposition: preserve
        assertion: "passes unchanged on SESSION's visual kind; its checklist answer comes in US18"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/App.target.test.tsx
        status: existing
        disposition: preserve
        assertion: "passes unchanged on SESSION's visual kind; its checklist answer comes in US18"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/components/MountSkyBanner.test.tsx
        status: existing
        disposition: preserve
        assertion: "the four cases at / pass unchanged on SESSION's visual kind, each finding the region Target; its checklist answer comes in US18"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/src/components/McpSection.test.tsx
        status: existing
        disposition: preserve
        assertion: "passes unchanged with no kind: it counts MCP reads on Setup and leaves by Back to console, checking nothing on the console view"
        decision: "spec.md:US9-S3"
    preserved_behavior:
      - "with a kind, / and any other typed path open today's console view and /imaging the Imaging page, unchanged"
      - "/start, /tools and /setup open their own pages at every kind (US26 replaces /setup)"
      - "useLive.test.ts:140-152 and useSession.test.ts:92-97 pass unchanged: useSession passes session_kind on only when the body holds one"
      - "each edited stub answers /api/setup with V or I where it answered health data, which FR-002 ignores; until US13 no page reads it, and with US13 each page opened is the page opened before"
      - "every edited test keeps every check it had"
    checks:
      development:
        - "npm test -- PagePaths App ImagingCameraSection ImagingPage McpNote McpSection SetupPage StopButton StopTrack ToolsPage MountSkyBanner useSession useLive"
        - "npx playwright test --project=default --project=session --project=simulate"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/useSession.ts
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/test/targets.ts
      - crates/finder/web/src/test/frame.ts
      - crates/finder/web/src/components/PagePaths.test.tsx
      - crates/finder/web/src/App.test.tsx
      - crates/finder/web/src/components/ImagingCameraSection.test.tsx
      - crates/finder/web/src/components/ImagingPage.test.tsx
      - crates/finder/web/src/components/McpNote.test.tsx
      - crates/finder/web/src/components/SetupPage.test.tsx
      - crates/finder/web/src/components/StopButton.test.tsx
      - crates/finder/web/src/components/StopTrack.test.tsx
      - crates/finder/web/src/components/ToolsPage.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/useSession.ts
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "063 depends_on_landed 055-nudge-arrows-follow-the-frame, whose US5 last changed useSession.ts (936b140d)"
      - path: crates/finder/web/src/test/targets.ts
        other_spec: 012-targets-and-push-to
        other_story: US7
        disposition: merge_order
        reason: "063 depends_on_landed 012-targets-and-push-to, whose US7 last changed targets.ts (cf093625)"
      - path: crates/finder/web/src/components/ImagingCameraSection.test.tsx
        other_spec: 015-tracking
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 015-tracking, whose US8 last changed ImagingCameraSection.test.tsx (3c04f8cd)"
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US10
        disposition: merge_order
        reason: "063 depends_on_landed 066-one-focus-button-follows-a-star, whose US10 last changed ImagingPage.test.tsx (fa3de532)"
      - path: crates/finder/web/src/components/McpNote.test.tsx
        other_spec: 016-mcp
        other_story: US7
        disposition: merge_order
        reason: "063 depends_on_landed 016-mcp, whose US7 last changed McpNote.test.tsx (2d1afd78)"
      - path: crates/finder/web/src/components/SetupPage.test.tsx
        other_spec: 012-targets-and-push-to
        other_story: US6
        disposition: merge_order
        reason: "063 depends_on_landed 012-targets-and-push-to, whose US6 last changed SetupPage.test.tsx (5f61b89e)"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        other_spec: 014-goto
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 014-goto, whose US8 last changed StopButton.test.tsx (1c928e3e)"
      - path: crates/finder/web/src/components/StopTrack.test.tsx
        other_spec: 015-tracking
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 015-tracking, whose US8 last changed StopTrack.test.tsx (3c04f8cd)"
      - path: crates/finder/web/src/components/ToolsPage.test.tsx
        other_spec: 050-tools-page-aligns-finder-camera
        other_story: US5
        disposition: merge_order
        reason: "063 depends_on_landed 050-tools-page-aligns-finder-camera, whose US5 last changed ToolsPage.test.tsx (c75a6e76)"
    open_questions: []
  US18:
    tests:
      - path: crates/finder/web/src/components/PageFirstRead.test.tsx
        status: new
        disposition: add
        assertion: "fake timers, checklist V, first /api/session 500 down then the unpaired session: at once and after the first read path / with heading Start and group Session kind, alert down outside main after the read; after 5 s path /, heading Chart a frame, no Session kind, no alert; never replaceState"
        decision: "spec.md:US18-S1"
      - path: crates/finder/web/src/components/PageFirstRead.test.tsx
        status: new
        disposition: add
        assertion: "fake timers, the unpaired session (read every 5 s), N at /start, PUT kind answered V: a GET /api/session after the PUT's answer and before 5 s from the press; path /start, heading Start, Visual session pressed; after a popstate to / the heading Chart a frame"
        decision: "spec.md:US18-S2"
      - path: crates/finder/web/src/components/PageFirstRead.test.tsx
        status: new
        disposition: add
        assertion: "V at /start: Frames then Orion2 gives path / and heading Orion; with N the path /start, heading Start and no heading Orion"
        decision: "spec.md:US18-S3"
      - path: crates/finder/web/src/App.calm.test.tsx
        status: existing
        disposition: replace
        assertion: "serve answers /api/setup with V where it answered health data; the star hold's five cases and every check as they were"
        decision: "spec.md:US18-S4"
      - path: crates/finder/web/src/App.live.test.tsx
        status: existing
        disposition: replace
        assertion: "serve answers /api/setup with V where it answered health data; its seven cases and every check as they were"
        decision: "spec.md:US18-S4"
      - path: crates/finder/web/src/App.rotation.test.tsx
        status: existing
        disposition: replace
        assertion: "serve answers /api/setup with V where it answered health data; its case and every check as they were"
        decision: "spec.md:US18-S4"
      - path: crates/finder/web/src/App.target.test.tsx
        status: existing
        disposition: replace
        assertion: "serve answers /api/setup with V where it answered health data; its two cases and every check as they were"
        decision: "spec.md:US18-S4"
      - path: crates/finder/web/src/components/MountSkyBanner.test.tsx
        status: existing
        disposition: replace
        assertion: "serve answers /api/setup with V where it answered health data; the four cases at / find the region Target and the /setup case opens Setup, every check as it was"
        decision: "spec.md:US18-S4"
      - path: crates/finder/web/e2e/imaging.spec.ts
        status: existing
        disposition: replace
        assertion: ":37 openImaging's getByRole region Camera gains exact: true (Start's body at /imaging before the session's first read holds the cards Focus the finder camera and Focus the imaging camera); its check that the region Camera holds simulated imaging camera as it was"
        decision: "spec.md:US18-S4"
      - path: crates/finder/web/e2e/imaging-preview.spec.ts
        status: existing
        disposition: replace
        assertion: ":37 openImaging's getByRole region Camera gains exact: true (Start's body at /imaging before the session's first read holds the cards Focus the finder camera and Focus the imaging camera); its check that the region Camera holds simulated imaging camera as it was"
        decision: "spec.md:US18-S4"
    preserved_behavior:
      - "after the session's first good read every typed path opens as US9 opens it; US9's PagePaths tests pass unchanged"
      - "each edited stub answers /api/setup with V where it answered health data, which FR-002 ignores; until US13 no page reads it at load"
      - "every edited test keeps every check it had; the two browser files' region Camera is the Image page's"
    checks:
      development:
        - "npm test -- PageFirstRead PagePaths StartPage App MountSkyBanner"
        - "npx playwright test --project=simulate e2e/imaging.spec.ts e2e/imaging-preview.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/components/PageFirstRead.test.tsx
      - crates/finder/web/src/App.calm.test.tsx
      - crates/finder/web/src/App.live.test.tsx
      - crates/finder/web/src/App.rotation.test.tsx
      - crates/finder/web/src/App.target.test.tsx
      - crates/finder/web/src/components/MountSkyBanner.test.tsx
      - crates/finder/web/e2e/imaging.spec.ts
      - crates/finder/web/e2e/imaging-preview.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/App.calm.test.tsx
        other_spec: 020-live-chart-calm
        other_story: US2
        disposition: merge_order
        reason: "063 depends_on_landed 020-live-chart-calm, whose US2 last changed App.calm.test.tsx (f8dab49c)"
      - path: crates/finder/web/src/App.live.test.tsx
        other_spec: 013-live-finder
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 013-live-finder, whose US8 last changed App.live.test.tsx (da787908)"
      - path: crates/finder/web/src/App.rotation.test.tsx
        other_spec: 021-chart-orientation
        other_story: US2
        disposition: merge_order
        reason: "063 depends_on_landed 021-chart-orientation, whose US2 last changed App.rotation.test.tsx (2f6a7775)"
      - path: crates/finder/web/src/components/MountSkyBanner.test.tsx
        other_spec: 026-mount-sky
        other_story: US3
        disposition: merge_order
        reason: "063 depends_on_landed 026-mount-sky, whose US3 last changed MountSkyBanner.test.tsx (6cc8724c)"
      - path: crates/finder/web/e2e/imaging.spec.ts
        other_spec: 031-imaging-frames-on-console
        other_story: US7
        disposition: merge_order
        reason: "063 depends_on_landed 031-imaging-frames-on-console, whose US7 last changed imaging.spec.ts (11e9f60f)"
      - path: crates/finder/web/e2e/imaging-preview.spec.ts
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US10
        disposition: merge_order
        reason: "063 depends_on_landed 066-one-focus-button-follows-a-star, whose US10 last changed imaging-preview.spec.ts (fa3de532)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/web/src/components/PageBar.test.tsx
        status: new
        disposition: add
        assertion: "paired V and I at /start: Pages holds Start (/start, current) and Observe (/) for V, and Start, Observe and Image (/imaging) for I, no other link; Start shows 2/5 described Visual session · 2 of 5 done, or 2/6 described Imaging session · 2 of 6 done; Finder home /start; no link Imaging"
        decision: "spec.md:US2-S1"
      - path: crates/finder/web/src/components/PageBar.test.tsx
        status: new
        disposition: add
        assertion: "unpaired N at /: path /start; Pages holds Start alone, current, with no description and no badge"
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/src/components/PageBar.test.tsx
        status: new
        disposition: add
        assertion: "paired I at /start: Image, Start, Finder home and Observe give /imaging, /start, /start and / by pushState, headings Imaging, Start, Start, and one current link each"
        decision: "spec.md:US2-S3"
      - path: crates/finder/web/src/components/PageBar.test.tsx
        status: new
        disposition: add
        assertion: "V at /tools and at /imaging: headings Tools and Imaging, and no link of Pages current"
        decision: "spec.md:US2-S4"
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        status: existing
        disposition: replace
        assertion: "opens with the Image link current, after Start, and goes back: the banner's Image current after Start, heading Imaging, Back to console to / and no heading Imaging; on the imaging kind (approval 6)"
        decision: "spec.md:US2-S5"
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        status: existing
        disposition: replace
        assertion: "shows the Image link only while a scope node is paired: the link Start as the positive control and no link Image; on the imaging kind (approval 6)"
        decision: "spec.md:US2-S5"
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        status: existing
        disposition: replace
        assertion: "links to /imaging when a node is paired: pressing Image opens /imaging with the heading Imaging; on the imaging kind (approval 6)"
        decision: "spec.md:US2-S5"
      - path: crates/finder/web/e2e/imaging.spec.ts
        status: existing
        disposition: replace
        assertion: "a frame taken from the Imaging page: the banner's link Image (exact) is current where it read Imaging; every other step as 031 words it; on the simulate console's imaging kind"
        decision: "spec.md:US2-S5"
    preserved_behavior:
      - "every page keeps its content and links; Observe and Image are drawn as today under the bar"
      - "the console's laptop layout keeps its even margins and its chart in view (console.spec.ts:103-120)"
      - "the frame and site chips, Stop, Night and the reticle's name stay in the top bar"
      - "the bar's placement (fixed below 80rem, in the row from 80rem) and #root's bottom padding land with it, so no page's end hides under it; US19 asserts them in a browser"
    checks:
      development:
        - "npm test -- PageBar PagePaths ImagingPage StopButton StopTrack McpNote"
        - "npx playwright test --project=simulate e2e/imaging.spec.ts e2e/goto.spec.ts"
        - "npx playwright test --project=default e2e/console.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/PageBar.tsx
      - crates/finder/web/src/components/PageBar.test.tsx
      - crates/finder/web/src/components/TopBar.tsx
      - crates/finder/web/src/components/ImagingPage.test.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/index.css
      - crates/finder/web/e2e/imaging.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/TopBar.tsx
        other_spec: 031-imaging-frames-on-console
        other_story: US7
        disposition: merge_order
        reason: "063 depends_on_landed 031-imaging-frames-on-console, whose US7 last changed TopBar.tsx (11e9f60f)"
      - path: crates/finder/web/src/index.css
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "063 depends_on_landed 060-goto-and-track-follow-a-planet, whose US4 last changed index.css (c46e735d)"
    open_questions: []
  US19:
    tests:
      - path: crates/finder/web/e2e/frame-pages.spec.ts
        status: new
        disposition: add
        assertion: "setup console, visual by setKind, which waits for GET /api/setup's solving_at: at 390 and 412 the bar ends within 1 px of the viewport's bottom and spans it, links at least 44 px tall; current Start on /start, Observe on /, none on /imaging and /tools; fits; Start's foot's Tools above the bar's top"
        decision: "spec.md:US19-S1"
      - path: crates/finder/web/e2e/frame-pages.spec.ts
        status: new
        disposition: add
        assertion: "1280 x 800 and 1440 x 900 on /start and /: Pages inside the banner's first 64 px, left of Night mode; the page fits"
        decision: "spec.md:US19-S2"
      - path: crates/finder/web/e2e/frame-pages.spec.ts
        status: new
        disposition: add
        assertion: "412 x 915: after the session's first read and the sheet's opening animation, Choose a target's bottom at or above Pages' top; /start with the bar red by day and at night, night after enableNight's data-theme night, screenshots with animations disabled"
        decision: "spec.md:US19-S3"
    preserved_behavior:
      - "every page keeps its content and links; the chart's size below 64rem is unchanged"
      - "the console's laptop layout keeps its even margins and its chart in view (console.spec.ts:103-120)"
      - "default, session and simulate run in one phase as before, setup beside them (it depends on kind-default for order alone)"
    checks:
      development:
        - "npx playwright test --project=setup e2e/frame-pages.spec.ts"
        - "npx playwright test --project=default e2e/console.spec.ts"
        - "npm test -- PageBar ImagingPage"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/index.css
      - crates/finder/web/src/components/TopBar.tsx
      - crates/finder/web/src/components/PageBar.tsx
      - crates/finder/web/src/components/Chart.tsx
      - crates/finder/web/src/components/TargetSheet.tsx
      - crates/finder/web/src/components/FramePicker.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/playwright.config.ts
      - crates/finder/web/e2e/frame.ts
      - crates/finder/web/e2e/frame-pages.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/Chart.tsx
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US6
        disposition: merge_order
        reason: "063 depends_on_landed 032-imaging-solve-and-aim-point, whose US6 last changed Chart.tsx (b507edc8)"
      - path: crates/finder/web/src/components/TargetSheet.tsx
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "063 depends_on_landed 060-goto-and-track-follow-a-planet, whose US4 last changed TargetSheet.tsx (c46e735d)"
      - path: crates/finder/web/src/components/FramePicker.tsx
        other_spec: 014-goto
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 014-goto, whose US8 last changed FramePicker.tsx (1c928e3e)"
    open_questions: []
  US13:
    tests:
      - path: crates/finder/web/src/components/FreshTab.test.tsx
        status: new
        disposition: add
        assertion: "unpaired with V0, then with I0: /, /imaging?from=old#here and /elsewhere each replaceState to /start, /start?from=old#here and /start after the reads, no pushState, path /start, heading Start level 1, Pages holding Observe"
        decision: "spec.md:US13-S1"
      - path: crates/finder/web/src/components/FreshTab.test.tsx
        status: new
        disposition: add
        assertion: "V0 at / with the unpaired session plus field fov_deg null and unsolved_s 40, and with the paired session (fov_deg 11.9997): replaceState with /start, path /start, heading Start level 1, no heading Chart a frame"
        decision: "spec.md:US13-S2"
      - path: crates/finder/web/src/components/FreshTab.test.tsx
        status: new
        disposition: add
        assertion: "fake timers, / unpaired, first /api/setup V0 and later V: after 5 s a second setup read answered and still /start with heading Start; Pages' Observe pushes / with heading Chart a frame; popstate to /start then / shows Start then Chart a frame"
        decision: "spec.md:US13-S3"
      - path: crates/finder/web/src/components/FreshTab.test.tsx
        status: new
        disposition: add
        assertion: "unpaired: / with V keeps / and heading Chart a frame; /imaging with I keeps /imaging and heading Imaging; / with V then V0 after the load, fake timers, 5 s on: still / and Chart a frame; no replaceState"
        decision: "spec.md:US13-S4"
      - path: crates/finder/web/src/components/FreshTab.test.tsx
        status: new
        disposition: add
        assertion: "/ unpaired with V, setup reads after the first unmount V0: / with Chart a frame after the reads and after Pages' Observe; after unmount, replaceState to / and a second render, path /start and heading Start; replaceState with /start once in all"
        decision: "spec.md:US13-S5"
      - path: crates/finder/web/src/components/FreshTab.test.tsx
        status: new
        disposition: add
        assertion: "fake timers at /tools, first session and setup reads 500 down, later unpaired and V0: Back to console before a good read pushes /; after 5 s path /, heading Chart a frame, no group Session kind; at / with the unpaired session of kind visual, first setup read 500 and later V: at once and after the session's read path /, heading Start, no Chart a frame, after 5 s heading Chart a frame; the same session with every setup read 500: at once, after the session's read, after 5 s and 15 s path /, heading Start, no Chart a frame; no replaceState in any render"
        decision: "spec.md:US13-S6"
      - path: crates/finder/web/e2e/live-off.spec.ts
        status: existing
        disposition: replace
        assertion: "default console, imaging kind, no scope node: after goto / the path /start and heading Start level 1; Pages' Observe (exact) gives / and Chart a frame (exact); GET /api/session with no node and GET /api/setup with no solving_at; no /api/live request throughout"
        decision: "spec.md:US13-S7"
      - path: crates/finder/web/e2e/frame-fresh.spec.ts
        status: new
        disposition: add
        assertion: "setup console, visual by setKind, which waits for solving_at: a new page at / keeps /, Pages' Observe aria-current page, no heading Start; a new page at /imaging keeps /imaging with heading Imaging and no heading Start"
        decision: "spec.md:US13-S8"
      - path: crates/finder/web/e2e/console.spec.ts
        status: existing
        disposition: replace
        assertion: "open presses Pages' Observe (exact) after page.goto(/) and waits for the path /; its six tests and every check as they were"
        decision: "spec.md:US13-S9"
      - path: crates/finder/web/e2e/night-legibility.spec.ts
        status: existing
        disposition: replace
        assertion: "open presses Pages' Observe (exact) after page.goto(/) and waits for the path /; its four tests and every check as they were"
        decision: "spec.md:US13-S9"
      - path: crates/finder/web/e2e/session.spec.ts
        status: existing
        disposition: replace
        assertion: "openConsole presses Pages' Observe (exact) after page.goto(/) and waits for the path /; the phone layout, the laptop of the site test and orion2 at night as they were"
        decision: "spec.md:US13-S9"
      - path: crates/finder/web/e2e/night-picture.spec.ts
        status: existing
        disposition: preserve
        assertion: "passes unchanged on Start at /: it reads the theme and a row it draws over the page"
        decision: "spec.md:US13-S9"
    preserved_behavior:
      - "with a kind and solving_at in a load's first good checklist answer, every typed path opens as in US9"
      - "a page opened in the tab opens by the kind alone: the page bar's links, Start's foot, Back to console, Set your site, the frame picker and popstate"
      - "no later read moves the page shown, and no browser storage holds the choice"
      - "the Vitest files US9 and US18 gave V or I pass unchanged: each reads its page after a good checklist answer holding solving_at"
      - "the simulate project's files pass unchanged after their kind setup's wait for solving_at"
    checks:
      development:
        - "npm test -- FreshTab PagePaths PageBar App ImagingCameraSection ImagingPage SetupPage StopButton StopTrack McpNote ToolsPage MountSkyBanner"
        - "npx playwright test --project=default --project=session"
        - "npx playwright test --project=setup e2e/frame-fresh.spec.ts e2e/frame-pages.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/test/frame.ts
      - crates/finder/web/src/components/FreshTab.test.tsx
      - crates/finder/web/e2e/frame-fresh.spec.ts
      - crates/finder/web/e2e/console.spec.ts
      - crates/finder/web/e2e/night-legibility.spec.ts
      - crates/finder/web/e2e/session.spec.ts
      - crates/finder/web/e2e/live-off.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/e2e/night-legibility.spec.ts
        other_spec: 019-night-legibility
        other_story: US1
        disposition: merge_order
        reason: "063 depends_on_landed 019-night-legibility, whose US1 last changed night-legibility.spec.ts (ce80f671)"
      - path: crates/finder/web/e2e/session.spec.ts
        other_spec: 012-targets-and-push-to
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 012-targets-and-push-to, whose US8 last changed session.spec.ts (108a5a8d)"
      - path: crates/finder/web/e2e/live-off.spec.ts
        other_spec: 013-live-finder
        other_story: US10
        disposition: merge_order
        reason: "063 depends_on_landed 013-live-finder, whose US10 last changed live-off.spec.ts (0675455c)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/web/src/components/StartActions.test.tsx
        status: new
        disposition: add
        assertion: "V: Improve GoTo's Skip described GoTos land a few degrees off before they correct. sends POST /api/setup/steps/improve_goto {action: skip}; Line up's Undo skip sends {action: unskip}; each reads again; no Skip on Line up, no Undo skip on Improve GoTo"
        decision: "spec.md:US3-S1"
      - path: crates/finder/web/src/components/StartActions.test.tsx
        status: new
        disposition: add
        assertion: "V's kept equipment: Redo sends {action: redo} and reads again, no Keep; a not-done equipment with kept: Keep sends {action: keep}, a 409 only tonight's result closes equipment now shows as the alert in Equipment & site, no read; no Redo there"
        decision: "spec.md:US3-S2"
    preserved_behavior:
      - "the cards' lines, the one open card and Start's foot as US1 left them"
    checks:
      development:
        - "npm test -- StartActions StartPage"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/components/StartActions.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US20:
    tests:
      - path: crates/finder/web/src/components/StartSwitch.test.tsx
        status: new
        disposition: add
        assertion: "V, PUT {kind: imaging} answered 409 running [the stack]: the nonmodal dialog Switch to an imaging session? with The stack stops and is saved. and the nothing-else line, focus on Keep visual; Keep visual and Escape close it sending nothing more; Switch to imaging sends {kind: imaging, stop: true}, closes it, reads again, Imaging session pressed"
        decision: "spec.md:US20-S1"
      - path: crates/finder/web/src/components/StartSwitch.test.tsx
        status: new
        disposition: add
        assertion: "V: More expanded lists, inside Start's foot, Start setup again, Forget aim point, Reset night's model, Reset fixed terms described by their clears; each sends POST /api/setup/reset {what: setup}, {what: aim_point}, POST /api/model/reset {what: night}, {what: fixed}, reads again and shows Done: <name>.; with session-goto-m42.json's first session (slewing) the model's two are disabled, the others not"
        decision: "spec.md:US20-S2"
      - path: crates/finder/web/src/components/StartSwitch.test.tsx
        status: new
        disposition: add
        assertion: "409s running the imaging run, the focus aid, the finder alignment, the guider: The imaging run stops and its stack is saved., The focus aid stops., The finder alignment stops., The guider stops.; from I with the stack: Switch to a visual session? with Switch to visual and Keep imaging"
        decision: "spec.md:US20-S3"
      - path: crates/finder/web/e2e/frame-start.spec.ts
        status: new
        disposition: add
        assertion: "setup console, 412 x 915, kind visual by PUT: heading Start, Visual session pressed, five regions by exact name in order in Setup checklist, of their headers exactly one expanded, its word Next and its step GET /api/setup's next, Start's foot holding Observe and Tools by exact name, fits by day and night, red by day and at night"
        decision: "spec.md:US20-S4"
    preserved_behavior:
      - "Mount and pointing model keeps its own two resets and their messages"
      - "the switch dialog and More never make the top bar inert; US3's cards and their actions as US3 left them"
    checks:
      development:
        - "npm test -- StartSwitch StartActions StartPage"
        - "npx playwright test --project=setup e2e/frame-start.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/components/StartSwitch.test.tsx
      - crates/finder/web/e2e/frame-start.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US4:
    tests:
      - path: crates/finder/web/src/components/StartCards.test.tsx
        status: new
        disposition: add
        assertion: "I paired, Equipment & site open: the checks list Covers off, Level the base, 12 V before USB, Imaging camera on before INDI starts in order; Latitude 40 and Longitude -75; Latitude 41 and Save site send PUT /api/session {site: {lat_deg: 41, lon_deg: -75}} and show Site saved. in the region"
        decision: "spec.md:US4-S1"
      - path: crates/finder/web/src/components/StartCards.test.tsx
        status: new
        disposition: add
        assertion: "equipment missing [mount]: Push-to only sends POST /api/setup/steps/equipment {action: push_to_only}; with no improve_goto: I have a mount sends {action: with_mount}; each reads again; Line up numbered 4 there; V's own card holds neither"
        decision: "spec.md:US4-S2"
      - path: crates/finder/web/src/components/SetupPage.test.tsx
        status: existing
        disposition: preserve
        assertion: "the site cases (crates/finder/web/src/components/SetupPage.test.tsx:47-106) pass unchanged with the form in SiteSection: the site refusals, typed coordinates saved with the wire names and forgotten, the device's location and its refusals"
        decision: "spec.md:US4-S3"
    preserved_behavior:
      - "Setup's site form keeps its fields, buttons, messages, saves and place"
    checks:
      development:
        - "npm test -- StartCards SetupPage"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/SiteSection.tsx
      - crates/finder/web/src/components/SetupPage.tsx
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/components/StartCards.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/SetupPage.tsx
        other_spec: 050-tools-page-aligns-finder-camera
        other_story: US5
        disposition: merge_order
        reason: "063 depends_on_landed 050-tools-page-aligns-finder-camera, whose US5 last changed SetupPage.tsx (c75a6e76)"
    open_questions: []
  US21:
    tests:
      - path: crates/finder/web/src/components/StartFirstSolve.test.tsx
        status: new
        disposition: add
        assertion: "V with O, First solve open: link Open Observe to watch it /, Exposure 1000 ms, yours, recommended 400 ms and Detection threshold 5 sigma, yours, recommended 8 sigma, no Gain line, Database range: 10-30 degrees, the two Use recommended buttons; Use recommended exposure sends DELETE /api/overrides/finder_camera.exposure_ms; /api/overrides read at open and after"
        decision: "spec.md:US21-S1"
      - path: crates/finder/web/src/components/StartFirstSolve.test.tsx
        status: new
        disposition: add
        assertion: "an exposure override with no auto_now reads recommended automatic; an answer {overrides: none} shows no Exposure line and throws nothing"
        decision: "spec.md:US21-S2"
    preserved_behavior:
      - "Equipment & site holds what US4 placed there; Setup's field warning stays until US10"
    checks:
      development:
        - "npm test -- StartFirstSolve StartCards StartPage"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/components/StartFirstSolve.test.tsx
      - crates/finder/web/src/test/frame.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US5:
    tests:
      - path: crates/finder/web/src/components/StartTools.test.tsx
        status: new
        disposition: add
        assertion: "V paired: Focus the finder camera holds Start the finder camera's focus aid and no select Camera or heading Focus a camera; Improve GoTo holds the region Mount and pointing model with Second sync; Line up holds the region Aim point; each inside its card"
        decision: "spec.md:US5-S1"
      - path: crates/finder/web/src/components/StartTools.test.tsx
        status: new
        disposition: add
        assertion: "I paired with the ready imaging view: Focus the imaging camera holds the region Focus and the region Track with the switch Track checked; Line up the region Align the finder camera with Start aligning; Darks & flats the region Calibration; no select Camera on the page"
        decision: "spec.md:US5-S2"
      - path: crates/finder/web/src/components/StartTools.test.tsx
        status: new
        disposition: add
        assertion: "I with the bare imaging view: The imaging camera's focus aid shows here once the imaging camera is ready. and The darks and flats show here once the imaging camera is ready."
        decision: "spec.md:US5-S3"
      - path: crates/finder/web/src/components/StartTools.test.tsx
        status: new
        disposition: add
        assertion: "V with Line up open: no request to /api/imaging in 3 s and one EventSource in all (App's /api/live); I: at least one /api/imaging request in 3 s"
        decision: "spec.md:US5-S4"
      - path: crates/finder/web/src/components/FocusTool.test.tsx
        status: existing
        disposition: preserve
        assertion: "FocusTool with no camera: the Tools page's block with its heading, select and both cameras, as 051 and 066 word it (unchanged)"
        decision: "spec.md:US5-S5"
      - path: crates/finder/web/src/components/FocusToolPage.test.tsx
        status: existing
        disposition: preserve
        assertion: "the Tools page's focus block through the page, unchanged"
        decision: "spec.md:US5-S5"
    preserved_behavior:
      - "Tools, Setup and Image keep their blocks unchanged"
      - "TrackControl is reused unchanged; the guidance keeps its own"
      - "US4's StartCards.test.tsx is not written; it passes unchanged"
    checks:
      development:
        - "npm test -- StartTools StartCards FocusTool FocusToolPage TrackControl TrackPush"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/FocusTool.tsx
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/components/StartTools.test.tsx
      - crates/finder/web/src/test/frame.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/FocusTool.tsx
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "063 depends_on_landed 051-tools-page-focuses-either-camera, whose US4 last changed FocusTool.tsx (f6d4f5fd)"
    open_questions: []
  US22:
    tests:
      - path: crates/finder/web/src/useStatus.test.ts
        status: new
        disposition: add
        assertion: "useStatus with fake timers: /api/status?device_time=1768530000.000, ?round_trip_ms=38&device_time=1768530005.000 and ?round_trip_ms=38&device_time=1768530010.000, none while hidden; the view S after each; no uncaught error"
        decision: "spec.md:US22-S1"
    preserved_behavior:
      - "no page reads the status yet: every existing test passes unchanged, and no request count changes"
    checks:
      development:
        - "npm test -- useStatus"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/useStatus.ts
      - crates/finder/web/src/useStatus.test.ts
      - crates/finder/web/src/test/frame.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US6:
    tests:
      - path: crates/finder/web/src/components/StatusBar.test.tsx
        status: new
        disposition: add
        assertion: "paired V and S at /: the banner's button Status: 6 up · 1 to look at · 1 down with items up Scope node, up Mount, look Finder camera setting out of range, down Imaging camera not found, up MCP, then up 3 up; no item Console"
        decision: "spec.md:US6-S1"
      - path: crates/finder/web/src/components/StatusBar.test.tsx
        status: new
        disposition: add
        assertion: "every group up: the five items then All up and no other item ending ' up'; Console look with short site not set: the five up items, look Console site not set, then up 5 up"
        decision: "spec.md:US6-S2"
      - path: crates/finder/web/e2e/frame-status.spec.ts
        status: new
        disposition: add
        assertion: "setup console, visual, 412 x 915 at /: the button ^Status: \\d+ up · inside the banner below its first 56 px; fits; red by day and at night; at 1440 x 900 the texts Scope node, Mount, Finder camera, Imaging camera and MCP shown and the page fits"
        decision: "spec.md:US6-S3"
      - path: crates/finder/web/e2e/frame-status.spec.ts
        status: new
        disposition: add
        assertion: "390 x 844 with T2 then T3 routed: T2 shows Finder camera and Imaging camera; T3 three items look, down, down, the three names hidden and 2 up shown; the button within the viewport's width and 32 px tall within 1 px; fits"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/e2e/observe-phone.spec.ts
        status: new
        disposition: add
        assertion: "default console, site, jan1_g90_e100ms.jpg (4:3), 448 x 838, Observe by the page bar, stars matched: unscrolled the card (region Taurus), the Chart of image and the button Layers in the viewport with bottoms at or above Pages' top; Layers inside the chart's box within 1 px, aria-expanded false; no visible Field , roll or Solved in; stars matched and RMS visible; the group Show on the chart hidden; fits"
        decision: "spec.md:US6-S5"
      - path: crates/finder/web/e2e/observe-phone.spec.ts
        status: new
        disposition: add
        assertion: "same at 448 x 838: Layers pressed -> aria-expanded true, the group visible inside the chart's box and above Pages' top, with the heading Show on the chart and its layer buttons each >= 44 px tall and as wide as the widest within 1 px, the chart's top and bottom unchanged within 1 px; Centroids pressed -> aria-pressed flipped; Escape -> group hidden, aria-expanded false; night with the chips open -> no off-red pixel; at 1440 x 900 no Layers, the group visible, Field and Solved in visible"
        decision: "spec.md:US6-S6"
      - path: crates/finder/web/e2e/console.spec.ts
        status: existing
        disposition: replace
        assertion: "open waits for /stars matched|No match/; at 390 x 844 and 412 x 915 the first screen's list and order hold the button Layers where they held the group Show on the chart; the card, roster and chart checks as they were"
        decision: "spec.md:US6-S5"
      - path: crates/finder/web/e2e/session.spec.ts
        status: existing
        disposition: replace
        assertion: "390 x 844 and 412 x 915 with M78: guidance, title and chart stacked in the viewport as before; Layers fully in the viewport and inside the chart's box within 1 px; the roster below the chart's bottom"
        decision: "spec.md:US6-S5"
    preserved_behavior:
      - "the console's laptop layout keeps its even margins and its chart in view (console.spec.ts:103-120)"
      - "the status bar adds no status or alert role at rest (MountSkyBanner.test.tsx:37, :57-60, :92)"
      - "from 40rem the card keeps its field line and Solved in, and the legend shows inline with no Layers (console.spec.ts:103-120, simulate.spec.ts:176)"
      - "the chips stay one group, Show on the chart, pressed as before by Chart.test.tsx, ChartAim.test.tsx, ChartSeen.test.tsx and TargetMark.test.tsx"
      - "Pointing stale shows at every width"
    checks:
      development:
        - "npm test -- StatusBar StartPage StopButton StopTrack McpNote MountSkyBanner Chart ChartHeader ChartAim ChartSeen TargetMark"
        - "npx playwright test --project=setup e2e/frame-status.spec.ts"
        - "npx playwright test --project=default e2e/observe-phone.spec.ts"
        - "npx playwright test --project=default e2e/console.spec.ts"
        - "npx playwright test --project=session e2e/session.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/index.css
      - crates/finder/web/src/components/StatusBar.tsx
      - crates/finder/web/src/components/TopBar.tsx
      - crates/finder/web/src/components/StatusBar.test.tsx
      - crates/finder/web/src/components/ChartHeader.tsx
      - crates/finder/web/src/components/Chart.tsx
      - crates/finder/web/e2e/frame.ts
      - crates/finder/web/e2e/frame-status.spec.ts
      - crates/finder/web/e2e/observe-phone.spec.ts
      - crates/finder/web/e2e/console.spec.ts
      - crates/finder/web/e2e/session.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ChartHeader.tsx
        other_spec: 013-live-finder
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 013-live-finder, whose US8 last changed ChartHeader.tsx (da787908)"
    open_questions: []
  US12:
    tests:
      - path: crates/finder/web/src/components/StatusPanel.test.tsx
        status: new
        disposition: add
        assertion: "/start, V and S, fake timers: aria-haspopup dialog; the dialog Status, not modal, holding 6 up · 1 to look at · 1 down · 0 s ago then · 3 s ago; headings Scope node, Mount, Finder camera, Imaging camera, MCP, Console in order; the Finder camera row Look at this with its two lines; Imaging camera Down, Not found; Console's rows This device, Site, Console each Up; Close and Escape close it; ①'s Open Status opens it"
        decision: "spec.md:US12-S1"
      - path: crates/finder/web/e2e/frame-panel.spec.ts
        status: new
        disposition: add
        assertion: "setup console, visual, 412 x 915 at /: the dialog Status with the six headings in order, its bottom at or above Pages' top; fits; red by day and at night with the panel open; no dialog after Escape"
        decision: "spec.md:US12-S2"
    preserved_behavior:
      - "Stop stays outside any dialog while the Status panel is open"
      - "the status bar's items and label as US6 left them; TopBar gains only the opener's prop"
    checks:
      development:
        - "npm test -- StatusPanel StatusBar StartPage StopButton StopTrack McpNote PageBar"
        - "npx playwright test --project=setup e2e/frame-panel.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/StatusPanel.tsx
      - crates/finder/web/src/components/StatusBar.tsx
      - crates/finder/web/src/components/TopBar.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/components/StatusPanel.test.tsx
      - crates/finder/web/e2e/frame-panel.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US10:
    tests:
      - path: crates/finder/web/src/components/SettingsSections.test.tsx
        status: new
        disposition: add
        assertion: "SetupPage with the paired session, and with visual: no Latitude, Longitude, Save site, Camera field or Database range text; Minimum altitude, Chart rotation, Scope node and camera, Imaging camera and Recording in order by document position"
        decision: "spec.md:US10-S1"
      - path: crates/finder/web/src/components/FieldWarning.test.tsx
        status: existing
        disposition: replace
        assertion: "host <FieldWarning field> with the same field where it rendered SetupPage (13 cases); every check as it was"
        decision: "spec.md:US10-S2"
      - path: crates/finder/web/src/components/FieldDatabases.test.tsx
        status: existing
        disposition: replace
        assertion: "host <FieldWarning field> (5 cases); every check as it was"
        decision: "spec.md:US10-S2"
      - path: crates/finder/web/src/components/SetupPage.test.tsx
        status: existing
        disposition: replace
        assertion: "the seven site cases on <SiteSection session put>; the opens-directly case waits for Minimum altitude 30 where it waited for Latitude 40, its check that the site fills in after loading dropped, not moved"
        decision: "spec.md:US10-S2"
      - path: crates/finder/web/src/components/ToolsPage.test.tsx
        status: existing
        disposition: replace
        assertion: "US5-S6's session gains min_alt_deg 30 and it waits for Minimum altitude 30 where it waited for Latitude 40"
        decision: "spec.md:US10-S2"
      - path: crates/finder/web/e2e/session.spec.ts
        status: existing
        disposition: replace
        assertion: "the phone saves the site on /start's Equipment & site, opened where closed (its aria-expanded read first), with Site saved. within it, and the laptop reads Latitude 40 and Longitude -75 there by Pages' Start; /setup's fields test reads Chart rotation and Scope node address"
        decision: "spec.md:US10-S3"
    preserved_behavior:
      - "Settings keeps Minimum altitude, Chart rotation, Scope node and camera, Imaging camera, Recording and MCP in Setup's order, MCP last"
      - "Start's cards keep the site, the field warning, the model and the aim tap as US4 and US5 placed them"
      - "every moved test keeps every check it had"
    checks:
      development:
        - "npm test -- SettingsSections SetupPage FieldWarning FieldDatabases AimTap AimSource MountSection RecordingSection StopTrack ToolsPage StartCards StartTools"
        - "npx playwright test --project=session e2e/session.spec.ts"
        - "npx playwright test --project=simulate e2e/goto.spec.ts e2e/simulate.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/SetupPage.tsx
      - crates/finder/web/src/components/SettingsSections.test.tsx
      - crates/finder/web/src/components/FieldWarning.test.tsx
      - crates/finder/web/src/components/FieldDatabases.test.tsx
      - crates/finder/web/src/components/SetupPage.test.tsx
      - crates/finder/web/src/components/ToolsPage.test.tsx
      - crates/finder/web/e2e/session.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/FieldWarning.test.tsx
        other_spec: 013-live-finder
        other_story: US9
        disposition: merge_order
        reason: "063 depends_on_landed 013-live-finder, whose US9 last changed FieldWarning.test.tsx (2a2f9d28)"
      - path: crates/finder/web/src/components/FieldDatabases.test.tsx
        other_spec: 047-console-uses-the-database-that-fits
        other_story: US3
        disposition: merge_order
        reason: "063 depends_on_landed 047-console-uses-the-database-that-fits, whose US3 last changed FieldDatabases.test.tsx (28f436df)"
    open_questions: []
  US23:
    tests:
      - path: crates/finder/web/src/components/SettingsModel.test.tsx
        status: new
        disposition: add
        assertion: "SetupPage as SetupPage.test.tsx:10-14 renders it, EventSource stubbed, paired session and again with session_kind visual: no region Mount and pointing model or Aim point; Recording the next element sibling of the region Imaging camera"
        decision: "spec.md:US23-S1"
      - path: crates/finder/web/src/components/AimTap.test.tsx
        status: existing
        disposition: replace
        assertion: "host a test component rendering <AimTap session live> with live from useLive(session) (6 cases); every check as it was"
        decision: "spec.md:US23-S2"
      - path: crates/finder/web/src/components/AimSource.test.tsx
        status: existing
        disposition: replace
        assertion: "Page renders <AimTap session live={null}> where it rendered SetupPage; every check as it was"
        decision: "spec.md:US23-S2"
      - path: crates/finder/web/src/components/MountSection.test.tsx
        status: existing
        disposition: replace
        assertion: "host <MountSection session>, named in its section; every check as it was"
        decision: "spec.md:US23-S2"
      - path: crates/finder/web/src/components/RecordingSection.test.tsx
        status: existing
        disposition: replace
        assertion: "Recording immediately after Imaging camera, the region Imaging camera's nextElementSibling, since Aim point leaves; its other checks as they were"
        decision: "spec.md:US23-S2"
      - path: crates/finder/web/src/components/StopTrack.test.tsx
        status: existing
        disposition: replace
        assertion: "the /setup cases' positive control is the textbox Scope node address holding scope.local:1 where it was the model's line"
        decision: "spec.md:US23-S2"
      - path: crates/finder/web/e2e/goto.spec.ts
        status: existing
        disposition: replace
        assertion: "one sync: the preview read on /, then /start with Improve GoTo opened where closed (its aria-expanded read first) and Mount and pointing model inside it; the title on Start; every other step as 014 words it"
        decision: "spec.md:US23-S3"
      - path: crates/finder/web/e2e/simulate.spec.ts
        status: existing
        disposition: replace
        assertion: "the aim tap: visual kind first, /start with Line up opened where closed (its aria-expanded read first), the tap and its (700, 420) within 0.5 px; the imaging kind again in a finally, line_up skipped again if not_done"
        decision: "spec.md:US23-S3"
    preserved_behavior:
      - "Settings keeps Minimum altitude, Chart rotation, Scope node and camera, Imaging camera, Recording and MCP in Setup's order, MCP last; US10's SettingsSections test passes unchanged"
      - "Start's cards keep the model and the aim tap as US5 placed them"
      - "every moved test keeps every check it had"
    checks:
      development:
        - "npm test -- SettingsModel SettingsSections SetupPage AimTap AimSource MountSection RecordingSection StopTrack StartTools"
        - "npx playwright test --project=simulate e2e/goto.spec.ts e2e/simulate.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/SetupPage.tsx
      - crates/finder/web/src/components/SettingsModel.test.tsx
      - crates/finder/web/src/components/AimTap.test.tsx
      - crates/finder/web/src/components/AimSource.test.tsx
      - crates/finder/web/src/components/MountSection.test.tsx
      - crates/finder/web/src/components/RecordingSection.test.tsx
      - crates/finder/web/src/components/StopTrack.test.tsx
      - crates/finder/web/e2e/goto.spec.ts
      - crates/finder/web/e2e/simulate.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/AimTap.test.tsx
        other_spec: 013-live-finder
        other_story: US9
        disposition: merge_order
        reason: "063 depends_on_landed 013-live-finder, whose US9 last changed AimTap.test.tsx (2a2f9d28)"
      - path: crates/finder/web/src/components/AimSource.test.tsx
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US6
        disposition: merge_order
        reason: "063 depends_on_landed 032-imaging-solve-and-aim-point, whose US6 last changed AimSource.test.tsx (b507edc8)"
      - path: crates/finder/web/src/components/MountSection.test.tsx
        other_spec: 014-goto
        other_story: US8
        disposition: merge_order
        reason: "063 depends_on_landed 014-goto, whose US8 last changed MountSection.test.tsx (1c928e3e)"
      - path: crates/finder/web/e2e/goto.spec.ts
        other_spec: 014-goto
        other_story: US9
        disposition: merge_order
        reason: "063 depends_on_landed 014-goto, whose US9 last changed goto.spec.ts (a43747f7)"
    open_questions: []
  US11:
    tests:
      - path: crates/finder/web/src/components/SiteOnStart.test.tsx
        status: new
        disposition: add
        assertion: "/ paired V and /start paired I: the banner holds Frames and Choose target, no button beginning Site and nothing named Set your site"
        decision: "spec.md:US11-S1"
      - path: crates/finder/web/src/components/SiteOnStart.test.tsx
        status: new
        disposition: add
        assertion: "N with the unpaired session at /start and at /tools, and with its site null at /start: at once no banner button beginning Site and none Set your site; after the first read the banner's button Site 40.0° N in the first two and Set your site in the third"
        decision: "spec.md:US11-S2"
      - path: crates/finder/web/src/components/SiteOnStart.test.tsx
        status: new
        disposition: add
        assertion: "N at /tools, PUT kind answered V: the chip Site 40.0° N pushes /start with heading Start and Choose what is at the focuser tonight.; after Visual session a session read after the PUT's answer and no button beginning Site in the banner"
        decision: "spec.md:US11-S3"
      - path: crates/finder/web/src/components/SiteOnStart.test.tsx
        status: new
        disposition: add
        assertion: "/ paired, site null, guidance no_site, V: the link Set your site with href /start, the guidance's text holding Set your site on Start., the press pushing /start and the heading Start"
        decision: "spec.md:US11-S4"
      - path: crates/finder/web/src/components/SiteOnStart.test.tsx
        status: new
        disposition: add
        assertion: "/ unpaired, site null, V, orion2 stored: the next targets' Set your site pushes /start and shows the heading Start"
        decision: "spec.md:US11-S5"
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "the no-site link's href /start where it was /setup; named links to Start"
        decision: "spec.md:US11-S6"
      - path: crates/finder/web/e2e/session.spec.ts
        status: existing
        disposition: replace
        assertion: "the laptop's chip check before the ranking is dropped, not moved: on the imaging kind no chip shows, and the laptop reads the site once, in the ① readback at the test's end"
        decision: "spec.md:US11-S6"
      - path: crates/finder/web/src/useSession.test.ts
        status: existing
        disposition: preserve
        assertion: "the two site cases pass unchanged with their three chip checks, Site 40.0° N and Site 51.0° N, rendered with no kind, where the chip stays"
        decision: "spec.md:US11-S6"
    preserved_behavior:
      - "the frame chip, Target, Stop and Night stay in the top bar"
      - "with no kind the site chip shows as today, its words and its hiding below 380 px with a mount unchanged"
      - "Start's ① site form as US4 left it"
    checks:
      development:
        - "npm test -- SiteOnStart useSession GuidanceBlock PageBar PagePaths"
        - "npx playwright test --project=session e2e/session.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/TopBar.tsx
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/GuidanceBlock.tsx
      - crates/finder/web/src/components/SiteOnStart.test.tsx
      - crates/finder/web/src/components/GuidanceBlock.test.tsx
      - crates/finder/web/e2e/session.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/GuidanceBlock.tsx
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "063 depends_on_landed 055-nudge-arrows-follow-the-frame, whose US5 last changed GuidanceBlock.tsx (936b140d)"
      - path: crates/finder/web/src/components/GuidanceBlock.test.tsx
        other_spec: 012-targets-and-push-to
        other_story: US7
        disposition: merge_order
        reason: "063 depends_on_landed 012-targets-and-push-to, whose US7 last changed GuidanceBlock.test.tsx (cf093625)"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/web/src/components/SettingsPage.test.tsx
        status: new
        disposition: add
        assertion: "/settings, paired and paired V: heading Settings; the banner's link Settings /settings current; no link Setup; Minimum altitude, Chart rotation, Scope node and camera, Tools and Back to console; no Latitude, Mount and pointing model, Aim point or Database range: 10–30°"
        decision: "spec.md:US7-S1"
      - path: crates/finder/web/src/components/SettingsPage.test.tsx
        status: new
        disposition: add
        assertion: "/ paired V: the banner's Settings then Back to console give /settings with heading Settings, then / with Chart a frame, each by pushState, never /setup"
        decision: "spec.md:US7-S2"
      - path: crates/finder/web/src/components/SetupPage.test.tsx
        status: existing
        disposition: replace
        assertion: "the pushState case opens Settings at /settings (link, path, popstate, heading, name); the opens-directly case opens /settings with heading Settings"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/src/components/ImagingCameraSection.test.tsx
        status: existing
        disposition: replace
        assertion: "presses the banner's Settings where it pressed Setup"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/src/components/McpSection.test.tsx
        status: existing
        disposition: replace
        assertion: "the four cases press Settings where they pressed Setup; named on entering Settings"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        status: existing
        disposition: replace
        assertion: "Settings' top bar at /settings with heading Settings (its case list is US26's)"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/src/components/StopTrack.test.tsx
        status: existing
        disposition: replace
        assertion: "the Stop case list runs on / and /settings, heading Settings where it read Setup (the idle list is US26's)"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/src/components/ToolsPage.test.tsx
        status: existing
        disposition: replace
        assertion: "the helper opens /settings; US5-S6's heading Settings; the names' Settings"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/e2e/session.spec.ts
        status: existing
        disposition: replace
        assertion: "/settings directly answers 200 text/html with URL /settings and heading Settings; Settings has no off-red pixel at night"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/e2e/goto.spec.ts
        status: existing
        disposition: replace
        assertion: "Stop from the console and Settings presses the banner's Settings; the title's Settings"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/e2e/mcp.spec.ts
        status: existing
        disposition: replace
        assertion: "presses Settings where it pressed Setup to reach the region MCP"
        decision: "spec.md:US7-S3"
    preserved_behavior:
      - "Settings holds the same sections at every kind, in Setup's order, MCP last (McpSection.test.tsx:89)"
      - "a frame picked on /settings opens Observe by US18's rule"
      - "/setup serves Settings until US26, so the tests approval 2 renames in US26 pass unrenamed"
      - "/start and /tools open at every kind; Start's foot keeps its Tools link"
    checks:
      development:
        - "npm test -- SettingsPage SetupPage ImagingCameraSection McpSection StopButton StopTrack ToolsPage McpNote MountSkyBanner RecordingSection PagePaths"
        - "npx playwright test --project=session e2e/session.spec.ts"
        - "npx playwright test --project=simulate e2e/goto.spec.ts e2e/mcp.spec.ts e2e/simulate.spec.ts e2e/tools.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/TopBar.tsx
      - crates/finder/web/src/components/SetupPage.tsx
      - crates/finder/web/src/components/SettingsPage.test.tsx
      - crates/finder/web/src/components/SetupPage.test.tsx
      - crates/finder/web/src/components/ImagingCameraSection.test.tsx
      - crates/finder/web/src/components/McpSection.test.tsx
      - crates/finder/web/src/components/StopButton.test.tsx
      - crates/finder/web/src/components/StopTrack.test.tsx
      - crates/finder/web/src/components/ToolsPage.test.tsx
      - crates/finder/web/e2e/session.spec.ts
      - crates/finder/web/e2e/goto.spec.ts
      - crates/finder/web/e2e/mcp.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/McpSection.test.tsx
        other_spec: 016-mcp
        other_story: US7
        disposition: merge_order
        reason: "063 depends_on_landed 016-mcp, whose US7 last changed McpSection.test.tsx (2d1afd78)"
    open_questions: []
  US26:
    tests:
      - path: crates/finder/web/src/components/OldSetupPath.test.tsx
        status: new
        disposition: add
        assertion: "/setup?from=old#here, paired and paired V: replaceState /start?from=old#here at once, no pushState; path /start and heading Start after the read and after a popstate to /setup"
        decision: "spec.md:US26-S1"
      - path: crates/finder/web/src/components/StopButton.test.tsx
        status: existing
        disposition: replace
        assertion: "the case list's two /setup to /settings"
        decision: "spec.md:US26-S2"
      - path: crates/finder/web/src/components/StopTrack.test.tsx
        status: existing
        disposition: replace
        assertion: "the idle case list and its condition on /settings where they were /setup"
        decision: "spec.md:US26-S2"
      - path: crates/finder/web/src/components/McpNote.test.tsx
        status: existing
        disposition: replace
        assertion: "the case list's /setup to /settings"
        decision: "spec.md:US26-S2"
      - path: crates/finder/web/src/components/MountSkyBanner.test.tsx
        status: existing
        disposition: replace
        assertion: "the banner at /settings, which has no guidance region, where it was /setup"
        decision: "spec.md:US26-S2"
      - path: crates/finder/web/e2e/simulate.spec.ts
        status: existing
        disposition: replace
        assertion: "Settings shows the simulated camera at /settings, its title Settings"
        decision: "spec.md:US26-S2"
      - path: crates/finder/web/e2e/tools.spec.ts
        status: existing
        disposition: replace
        assertion: "opens /settings, then its link Tools, where it opened /setup"
        decision: "spec.md:US26-S2"
    preserved_behavior:
      - "/settings, its link and its heading as US7 left them"
      - "/start and /tools open at every kind; Start's foot keeps its Tools link"
    checks:
      development:
        - "npm test -- OldSetupPath SettingsPage StopButton StopTrack McpNote MountSkyBanner PagePaths"
        - "npx playwright test --project=simulate e2e/simulate.spec.ts e2e/tools.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/App.tsx
      - crates/finder/web/src/components/OldSetupPath.test.tsx
      - crates/finder/web/src/components/StopButton.test.tsx
      - crates/finder/web/src/components/StopTrack.test.tsx
      - crates/finder/web/src/components/McpNote.test.tsx
      - crates/finder/web/src/components/MountSkyBanner.test.tsx
      - crates/finder/web/e2e/simulate.spec.ts
      - crates/finder/web/e2e/tools.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/e2e/tools.spec.ts
        other_spec: 050-tools-page-aligns-finder-camera
        other_story: US5
        disposition: merge_order
        reason: "063 depends_on_landed 050-tools-page-aligns-finder-camera, whose US5 last changed tools.spec.ts (c75a6e76)"
    open_questions: []
  US24:
    tests:
      - path: crates/finder/web/e2e/frame-settings.spec.ts
        status: new
        disposition: add
        assertion: "setup console, visual: /settings at 412 by day and night and at 1440: heading Settings, no Latitude, Scope node and camera; each page fits; red; at 1440 side by side Settings' two regions, Start's Setup checklist and Tools, Tools' two regions; /setup ends at /start with heading Start"
        decision: "spec.md:US24-S1"
    preserved_behavior:
      - "each page keeps its document order: the columns are grid placement over it (RecordingSection.test.tsx:68, McpSection.test.tsx:89)"
      - "below 64rem every page is one column, as before"
    checks:
      development:
        - "npx playwright test --project=setup e2e/frame-settings.spec.ts"
        - "npm test -- SettingsPage StartPage ToolsPage RecordingSection McpSection"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/components/SetupPage.tsx
      - crates/finder/web/src/components/ToolsPage.tsx
      - crates/finder/web/e2e/frame-settings.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ToolsPage.tsx
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "063 depends_on_landed 051-tools-page-focuses-either-camera, whose US4 last changed ToolsPage.tsx (f6d4f5fd)"
    open_questions: []
  US8:
    tests:
      - path: crates/finder/web/src/frameWords.test.ts
        status: new
        disposition: add
        assertion: "DESIGN.md lines hold Start page, Page bar, Status bar and panel and Settings page built headings once each and no Setup page heading; its joined text holds Breakpoints in use: 40rem, 80rem (the page bar moves into the top bar), the exception to the 44px rule and the site chip while no session kind is set once and with the site set on Start, and no the Setup link and no available in Setup; design.json components Start Page, Page Bar, Status Bar, Settings Page once each, no Setup Page, and the Top Bar entry's description site chip while no session kind is set; GLOSSARY's Chart rotation says set in Settings, not set in Setup"
        decision: "spec.md:US8-S1"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "US9-S7 of 042: the Imaging run heading and design entry once each, unchanged"
        decision: "spec.md:FR-036"
    preserved_behavior:
      - "every DESIGN.md section and design.json entry FR-036 does not name is unchanged, the four DESIGN.md sections that only name Setup (DESIGN.md:304, :329, :331, :362) among them; the five design.json entries FR-044 names are US15's"
    checks:
      development:
        - "npm test -- frameWords ImagingRunBlock nightPicture"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - DESIGN.md
      - .impeccable/design.json
      - GLOSSARY.md
      - crates/finder/web/src/frameWords.test.ts
    no_write_reason: ""
    shared_writes:
      - path: DESIGN.md
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "063 depends_on_landed 066-one-focus-button-follows-a-star, whose US9 last changed DESIGN.md (a7256578)"
      - path: .impeccable/design.json
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "063 depends_on_landed 066-one-focus-button-follows-a-star, whose US9 last changed design.json (a7256578)"
      - path: GLOSSARY.md
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US7
        disposition: merge_order
        reason: "063 depends_on_landed 066-one-focus-button-follows-a-star, whose US7 last changed GLOSSARY.md (f8fdb468)"
    open_questions: []
  US25:
    tests:
      - path: crates/finder/web/src/designPlaces.test.ts
        status: new
        disposition: add
        assertion: "DESIGN.md read as readWebFile reads it, white space joined: FR-047's nine placings present (links to /start, the model actions on Start, last section, after Recording, ImagingCameraSection below Scope node and camera, in Start's Improve GoTo card, on Start's Equipment & site card, chart rotation on Settings, in Start's Line up card, On the Settings page, after Imaging camera) and none of after Aim point, links to /setup, Setup's MountSection, site latitude and longitude, Setup's Aim point, after the aim point"
        decision: "spec.md:US25-S1"
    preserved_behavior:
      - "every DESIGN.md section FR-047 does not name is as US8 left it; US8's frameWords test passes unchanged"
    checks:
      development:
        - "npm test -- designPlaces frameWords"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - DESIGN.md
      - crates/finder/web/src/designPlaces.test.ts
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US15:
    tests:
      - path: crates/finder/web/src/designFile.test.ts
        status: new
        disposition: add
        assertion: "design.json by readWebFile: Stop holds shared by every page and with the site set on Start; Setup MCP Section Settings' last section, after Recording; Mount and Pointing Model in Start's Improve GoTo card; Imaging Camera on Settings below Scope node and camera; Recording on Settings after Imaging camera; none of the five holds Setup, remains available in Setup, after Aim point or below Mount and pointing model; Start Page, Page Bar, Status Bar and Settings Page once each"
        decision: "spec.md:US15-S1"
    preserved_behavior:
      - "US8's frameWords test passes unchanged: the five entries keep their names, and US8's entries are as it wrote them"
      - "every design.json entry FR-044 does not name is unchanged"
    checks:
      development:
        - "npm test -- designFile frameWords ImagingRunBlock"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - .impeccable/design.json
      - crates/finder/web/src/designFile.test.ts
    no_write_reason: ""
    shared_writes: []
    open_questions: []
```
