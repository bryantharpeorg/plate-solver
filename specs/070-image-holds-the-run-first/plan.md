# Implementation Plan: Image Holds the Run First

**Branch**: `070-image-holds-the-run-first` | **Spec**: [spec.md](spec.md)

## Summary

Image (`/imaging`) keeps every block it shows today and arranges them as the boards draw:
the header, the region `Target <name>` with Track's control, the run's block (with a new
settings line, a list of stages, the Focus block inside a focus pause, three numbers while
it stacks and a done card with saves), the imaging frame and the preview frames (hidden
while a run holds the camera), the Stack block (the stack outside a run, i-here), the list
`Image tools` (rows `Focus`, `Centre`, `Calibration`, `Camera & settings`, one open at a
time) and `More` (Nudge, the imaging solve, tracking from the subs, and the Stack block
while a run is active). The stack's picture becomes one figure, `Stack picture`, that holds
its hold to see colour, zooms by pinch, double tap or wheel, and stands first while a run
stacks. From 64rem the picture is a right column. The console's two server changes are 072's
(carved from this spec's US7 and US13, landed first): `GET /api/imaging/stack/stack.fits`,
which the done card's `Save stack (FITS)` links to (decision 2 (a)), and `POST /api/track`'s
`here` with the session's `track.here`, which Image's Stack block sends as `Track here` and
reads for the header `No target · pointing at <constellation>` (US14, decision 3 (b)). Ten
stories, fanned out for Ergane 272 (width 4, longest chain 6, spec.md § Work Graph; US2, US4
and US9 on Ergo, the rest on Sol); 070 writes nothing under `crates/` outside
`crates/finder/web/`.

## Technical Context

- **Language**: TypeScript with React (the page, `crates/finder/web`), Vite, Vitest,
  Testing Library, Playwright (Chromium); no Rust (072 holds the server's two stories).
- **Gates** (`ergane.yaml` at d8784098, the gates as #525 left them): § Verification lists them; the
  page's build, `crates/finder/web/dist`, is not in git, and the `test` gate builds it
  first.
- **Storage**: none new; the page keeps the open row and the zoom in component state only.
- **Constraints**: no npm package or crate added; `package.json`, `package-lock.json`,
  `Cargo.toml`, `Cargo.lock`, `useImaging.ts` and `useColourHold.ts` unchanged; `api.ts`
  gains only US14's `postTrack` optional `here` (072 FR-003; 069 US5 added `SessionTrackHere`
  and `SessionTrack.here`, 072 FR-007's fields).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, solving, the run, the stack and every server judgement are untouched; the page changes no server code (the FITS route and Track's `here` are 072's). |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Existing tests change only as owner approvals 3 to 5 give them, each keeping its check after the row's or More's press, on the row itself, or against the figure the picture moved to; none is removed and none is narrowed. 063's design-file test runs unchanged (#534; approval 2). |
| III. Tests first, independent expectations | Oracles: the fixtures in spec.md's definitions (042's, 035's and 040's field names), today's block words cited by line and the zoom's arithmetic worked in spec.md. No test reads a page constant for an expected value. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `package.json`, `package-lock.json`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, in local sources only: a disclosure, a pinch-zoom and a picture download in the page's dependencies (React, Vite, Tailwind, Testing Library, Playwright). Taken: none (the constitution adds no npm package); the zoom is about 60 lines of pointer arithmetic, the download a plain `<a download>`. |

## Project Structure

```text
crates/finder/web/src/
  components/ImagingPage.tsx        US1 US2 US6 US10 US14 (arranges; each its block)
  components/ImageHeader.tsx        US1 new (today's header); US4 (one row, the target); US14 (here)
  components/ImageMore.tsx          US1 new (its children as they are); US3 (More)
  components/ImageRows.tsx          US1 new (ImageRow, rows' state words); US2 (cameraState)
  components/ImagingRunBlock.tsx    US5 (settings line, stages, pause, numbers); US6 (done)
  components/StackPicture.tsx       US6 new (figure, hold); US9 (zoom)
  components/StackSaves.tsx         US6 new (the two links)
  components/StackBlock.tsx         US6 (picture and saves props), US14 (track prop)
  components/TrackHere.tsx          US14 new (Track here)
  api.ts                            US14 (postTrack's here)
  test/image.ts                     US1 new (the Image rig); no later story writes it
  test/imageViews.ts                US1 new (every shared view and session); no later writer
  test/imageHere.ts                 US14 new (PLACE, HERE, HERE_M42)
  components/*.test.tsx             new files per story (Refinement Record)
  imageWords.test.ts                US12 new
crates/finder/web/e2e/
  image.ts                          US10 new (answerImaging, setInBrowser, aboveBar)
  image-phone.spec.ts               US10 new
  image-wide.spec.ts                US10 new
crates/finder/web/playwright.config.ts   US1 (approval 1)
crates/finder/web/e2e/image-with-track-here.spec.ts   US14 new (sorts after image-wide)
DESIGN.md, .impeccable/design.json       US12
```

No story writes `crates/finder/web/dist` (not in git since #525) or `App.tsx`.

## Interfaces

### Components

- `ImageRow({ name, state, open, onToggle, children })` (`ImageRows.tsx`): an `li` holding a
  `button` (`aria-expanded={open}`, `aria-controls`, `aria-labelledby` its name's span,
  `aria-describedby` its state's span) showing the name, the state and `›`; while `open`,
  `children` below it. The page keeps `open: "focus" | "centre" | "calibration" | "camera"
  | null`; a press sets it to the row's name or, when it is that row already, to `null`.
  `focusState(focus)`, `centreState(view, session)`, `calibrationState(calibration)` and
  `cameraState(camera, status)` return the state line (FR-002, FR-023), the first a node
  with its `time` element.
- `ImagingRunBlock({ view, refresh })` keeps its props. It gains, in its own file: from US5
  the settings line (FR-007), `RunStages` (FR-008), the pause's `Stars` line and `FocusBlock`
  last (FR-009) and the numbers' `dl` (FR-013), in its ready and active branches; from US6,
  in its ended branch only, the done lines and `StackSaves` (FR-016, FR-017). Nothing new in it has a role of `status` or `alert` (its tests read the one
  status and the alerts in order, `crates/finder/web/src/components/ImagingRunBlock.test.tsx:100`,
  `crates/finder/web/src/components/ImagingRunBlock.test.tsx:415`, `crates/finder/web/src/components/ImagingRunBlock.test.tsx:436`, `crates/finder/web/src/components/ImagingRunBlock.test.tsx:447`).
- `ImageHeader({ view, session, onChange, onBack })` (`ImageHeader.tsx`, US1): today's
  header (`crates/finder/web/src/components/ImagingPage.tsx:164-179`), moved unchanged, so
  that the page's header and target are one file wave 2's US4 alone writes. US1 destructures
  `onBack` only (the other three are in its props' type and given by the page, unused until
  US4; no binding is unused). US4 lays it on one row and renders the region `Target <name>`
  or `No target` after the `header` (a fragment), with `TrackControl` while a session is
  given (FR-005, FR-006); US14 changes that heading while Track holds here (FR-029).
- `ImageMore({ children })` (`ImageMore.tsx`, US1): renders `children` as they are, so
  that More is one file wave 2's US3 alone writes. `ImagingPage` renders it last in `main`
  holding `NudgeBlock` (whenever a session is given) and, while the view is ready,
  `ImagingSolveBlock` and `SteeringBlock`, with today's props (US1); US3 adds the button
  `More` and shows the children in the region `More` while open (FR-004); US6 passes
  `StackBlock` as its last child while a run is active (FR-012). Neither component is a
  stand-in: each renders today's elements from US1 on.
- `StackPicture({ stack, night })`: `figure` with `aria-label="Stack picture"`; a frame `div`
  (`overflow: hidden`, `touch-action: none`) holding the image; `figcaption`; at night the
  hold button and its line (`useColourHold(night)`). US9 adds the zoom inside the frame.
- `StackSaves({ stack })`: the links of FR-017, or nothing.
- `StackBlock({ view, night, onChange, picture = true, saves = false, track })`: with
  `picture` false no image and no hold; with `saves` true `StackSaves` after its ended lines
  (both US6); `track` (a node, default none) drawn after its lines and before its fields
  (US14).
- `TrackHere({ session, onChange })` (`TrackHere.tsx`, US14): nothing unless the session's
  mount is connected, Track is off (TrackControl's `on`,
  `crates/finder/web/src/components/TrackControl.tsx:36`, negated) and the session holds no
  target (FR-028); else the button `Track here` (`postTrack(true, true)`, 072's request, then
  `onChange`; disabled while pending; a refusal's
  message as `role="alert"` after it, as TrackControl shows its own). It imports nothing
  from TrackControl (069's file).

### ImagingPage's order

While the imaging view is ready and no run is active: header; `Target` (from US14, its
heading `No target · pointing at <name>` while Track holds here with no target); the run's
block; `Imaging frame`; `PreviewBlock`; `StackBlock` (from US14, with `track` = `TrackHere`
while a session is given); the figure (when the stack has a preview);
`Image tools`; `More`. While a run is active: header; `Target`; the figure; the run's block;
`Image tools` (no Centre; no Focus in a pause); `More` (with `StackBlock`). While the run
has ended (retained): header; `Target`; the run's block; the figure; `Imaging frame`;
`PreviewBlock`; `StackBlock` (no saves); `Image tools`; `More`. Not ready: header; `Target`;
a retained run's block; today's line or alert; `More` (Nudge alone). The header and
`Target` are `ImageHeader`, and `More` is `ImageMore`, each placed by US1 (§ Components).

### The server's half (072)

072 (carved from this spec's US7 and US13, landed at d6215247) serves
`GET /api/imaging/stack/stack.fits` (its FR-001) and takes `POST /api/track`
`{"on":true,"here":true}` (its FR-003), giving the session's `track` the place target (`id`
`here`, its FR-004) and, in its US3, `track.here` (`ra_deg`, `dec_deg`, `ra_text`,
`dec_text`, `constellation` `{abbr, name}`: the place Track holds, with the solve's own
coordinate text, its FR-007). 069 US5 types `track.here` in `api.ts` (`SessionTrackHere`)
and words Track's line from it (069 FR-009). 070 reads them by name only: `StackSaves`'s
`Save stack (FITS)` links to the route, `TrackHere` sends the request, the header reads
`track.here.constellation.name`, and TrackControl, unedited by 070, reads the rest.

### Playwright (US10, US14)

`e2e/image.ts` (US10's alone): `setInBrowser(page, request)` (the `PUT` and the load),
`answerImaging(page, view)` (the two routes of spec.md's "Answered V"), `aboveBar(page,
locator)` (the box's bottom against the navigation `Pages`' top) and the views imported from
`src/test/imageViews.ts`; `offRed`, `enableNight` and `fits` imported from 063's
`e2e/frame.ts` (063 US19, `crates/finder/web/e2e/frame.ts:4-37`). US14's browser file imports
063's three and writes no helper. Both run on `simulate` under US1's glob (owner approval 1).

## Every control kept

OLD-UI-MAP § "Imaging -> Image", row by row: (1) run limits, keep every sub, disk estimate,
unfinished line: the run's block, unchanged; (run stages, stacked/dropped, time) the block's
lines plus `Run stages` and the numbers; (Stop, second tap) unchanged; (focus pause) the
block, with the Focus block in it; (2) camera model and sensor line: the `Camera & settings`
row, region `Camera`; (3) settings form: the same row, region `Settings`; (4) imaging frame,
Take, Abort, progress, picture: region `Imaging frame`, unchanged; (hold to see colour) the
frame's and the figure's; (5) preview frames and their crop: `PreviewBlock`, unchanged;
(6) Nudge: More; (7) imaging solve: More; (8) Centre and the tapped point: the `Centre` row;
(9) focus: the `Focus` row (066's one button); (10) calibration: the `Calibration` row;
(11) a stack outside a run: the Stack block (i-here), with `Track here` (decision 3 (b),
US14); colour gains, stretch,
Apply colour, dropped by reason: the Stack block (in More while a run stacks); (12) tracking
from the subs: More. None is dropped.

## What was read, and what was not run

Read for the draft and its folds at `main` 7ad66b55, and read again at d6215247 for the
re-anchor of 2026-12-05 (every cite below is at d8784098 since the re-anchor of
2026-12-06, § Plan traps 16):
`crates/finder/web/src/components/ImagingPage.tsx`,
`ImagingRunBlock.tsx`, `StackBlock.tsx`, `CentreBlock.tsx`, `TrackControl.tsx`, the block
signatures of `FocusBlock`, `CalibrationBlock`, `SteeringBlock`, `ImagingSolveBlock`,
`PreviewBlock`, `NudgeBlock`; `api.ts` (the imaging view's types); every test that renders
`ImagingPage` or opens `/imaging` (§ Test impact); `playwright.config.ts`; `DESIGN.md`'s
imaging sections; `crates/finder/src/imaging/routes.rs`, `crates/finder/src/imaging/stack/service.rs:340-470`,
`crates/finder/src/session.rs:1092-1156`, `crates/finder/README.md:481-484`,
`crates/finder/tests/console/stack_console.rs:186-240`. For decision 3 (b) (the fold of
2026-12-04, built since by 072): `crates/finder/src/api.rs:20-55`, `crates/finder/src/api.rs:1047-1142`,
`crates/finder/src/api.rs:1316-1394`, `crates/finder/src/session.rs:97-317`,
`crates/finder/src/session.rs:1071-1570`, `crates/finder/src/tracking.rs:81-98`,
`crates/finder/src/tracking.rs:351-479`, `crates/finder/src/targets.rs:39-119`,
`crates/finder/src/catalog.rs:15-83`, `crates/finder/src/constellation.rs:73-81`,
`crates/finder/src/pushto.rs:103-212`, `crates/finder/src/mcp/tools.rs:846-876`
(`set_tracking`), `crates/finder/src/imaging/run/console.rs:121-300`,
`crates/finder/README.md:457`, `crates/finder/README.md:564-584`,
`crates/finder/tests/support/goto.rs`, `crates/finder/tests/support/live.rs:90-108`,
`crates/finder/tests/motion/tracking/push.rs`, `crates/finder/tests/motion/tracking/routes.rs`,
`crates/finder/web/src/components/TrackControl.tsx`,
`crates/finder/web/src/components/TrackPush.test.tsx`,
`crates/finder/web/src/components/StackBlock.tsx`, `crates/finder/web/e2e/tracking.spec.ts`,
`.specify/memory/constitution.md`, `docs/adr/` and `GLOSSARY.md` (no page and MCP parity
rule). (The server reads behind US7 and US13 are 072's, which has landed.) For the
re-anchor, at d6215247: every file 063 or 072 rewrote that this trio cites
(`ImagingPage.test.tsx`, `imaging.spec.ts`, `imaging-preview.spec.ts`,
`playwright.config.ts`, `api.ts`, `targets.ts`, `DESIGN.md`, `.impeccable/design.json`,
`crates/finder/src/session.rs`'s `TrackView`, `HereView` and here place at
`crates/finder/src/session.rs:143-180` and `crates/finder/src/session.rs:1118-1145`,
`crates/finder/src/sky.rs:279-303`, the README's rows), every test 070 edits, 063's
`src/test/frame.ts`, `e2e/frame.ts`, `designFile.test.ts`, `frameWords.test.ts`,
`designPlaces.test.ts`, `e2e/frame-pages.spec.ts` and `e2e/frame-fresh.spec.ts`, and
`git log` for each shared file's last writer. 063's trio as landed (FR-009 to FR-015,
FR-039 to FR-042, the page rig, approvals 1 and 6) and 069's trio as flipped on `main`
(FR-004 to FR-034, among them FR-009's here hold and FR-012's `readout`; US5-S8, US10-S2;
approvals 1, 2 and 9; its Clarifications, Session 2026-12-05; its Record's writes). The
boards' text. For the re-anchor of 2026-12-06, at d8784098 (069 landed): `git diff
d6215247 d8784098` of every file 069 changed that this trio cites (`api.ts`,
`TrackControl.tsx`, `GuidanceBlock.tsx`, `NudgeBlock.test.tsx`, `nudge.spec.ts`,
`session.spec.ts`, `tracking.spec.ts`, `playwright.config.ts`, `DESIGN.md`,
`.impeccable/design.json`, `ergane.yaml`, the README's and `api.rs`'s rows), 069's landed
tests that open `/imaging` (`ActivityBanner.test.tsx`, `FreshTab.test.tsx`,
`PageBar.test.tsx`, `PageFirstRead.test.tsx`, `PagePaths.test.tsx`,
`NoFrameChip.test.tsx`, `e2e/frame-pages.spec.ts`), `observeWords.test.ts`,
`e2e/observe-page.spec.ts` and `e2e/observe.ts`, `ImagingPage.tsx` whole (not changed by
069) for the pre-staging, and `git log` at d8784098 for each written file's last writer.
Not run: no build, no test, no browser; the first-screen heights in § Plan
traps 5 are worked from the classes, not measured.

## Shapes that existing tests pin (lesson 1)

Every query an earlier test makes on Image, and the story that could break it:

- **Today's block tests** render a block alone (`ImagingRunBlock`, `StackBlock`,
  `FocusBlock`, `CalibrationBlock`, `CentreBlock`, `SteeringBlock`, `ImagingSolveBlock`,
  `PreviewBlock`, `NudgeBlock`, `StackCount`): no 070 change to a block alters what they
  read. `crates/finder/web/src/components/ImagingRunBlock.test.tsx` reads `getByRole("status")` alone (`crates/finder/web/src/components/ImagingRunBlock.test.tsx:100`) and the alerts
  in order (`crates/finder/web/src/components/ImagingRunBlock.test.tsx:415`, `crates/finder/web/src/components/ImagingRunBlock.test.tsx:436`, `crates/finder/web/src/components/ImagingRunBlock.test.tsx:447`): US5 and US6 add no status or alert; its pause views
  carry no `focus`, so FR-009's Focus block renders nothing there
  (`crates/finder/web/src/components/FocusBlock.test.tsx:140-148`'s rule). `StackBlock.test.tsx`
  renders with `picture` and `saves` at their defaults. Two of these files also render Image
  whole: `crates/finder/web/src/components/PreviewBlock.test.tsx:228` and
  `crates/finder/web/src/components/FocusView.test.tsx:70` render `ImagingPage` and read only
  the regions `Imaging frame` and `Preview frames`, which stay where they are while no run is
  active (their views hold none), so both pass unedited.
- **Page placement tests** (each in owner approvals 3 to 5): the region named, its order
  against `Imaging frame`, `Imaging solve`, `Calibration`, `Stack`, `Camera`. US1 rewrites
  each order check against a part whose place no later 070 story moves while no run is
  active (`Imaging frame`, the list `Image tools`, the row buttons), so US1's own move of
  Nudge, the imaging solve and tracking from the subs to the page's end (inside
  `ImageMore`, shown as today), US3's More and US6's moves while a run is active break none
  of US1's edits. At US1's tip the three moved blocks still meet every check that reads
  their place: `crates/finder/web/src/components/NudgeBlock.test.tsx:137-155` and
  `crates/finder/web/src/components/ImagingSolveBlock.test.tsx:220-259` want them after the
  region `Imaging frame`, `crates/finder/web/src/components/SteeringBlock.test.tsx:252-261`
  after the region `Stack`, and
  `crates/finder/web/src/components/FocusBlock.test.tsx:140-148` waits for `Imaging solve`,
  still shown; the two that ordered Focus and Centre against `Imaging solve`
  (`crates/finder/web/src/components/FocusBlock.test.tsx:118-138`,
  `crates/finder/web/src/components/CentreBlock.test.tsx:163-173`) are US1's own edits. The
  one check US3 then breaks
  (`crates/finder/web/src/components/FocusBlock.test.tsx:140-148`, whose `Imaging solve` goes
  behind More) is US3's own edit. US3 builds on US1 for this: before US1's edits,
  `crates/finder/web/src/components/FocusBlock.test.tsx:118-138` waits for `Imaging solve`
  and `crates/finder/web/src/components/CentreBlock.test.tsx:163-173` orders against it, so
  both would fail at US3's tip without them.
- **070's own scenarios**: US1-S1 and US1-S3 read the list's first buttons, not its count, so
  US2's fourth row breaks neither; US3-S1's order in More has no run, so US6's Stack in More
  breaks it not; US1-S5 reads named buttons, not the list's count; US5-S2 and US5-S5 read
  the one status, which US6's done lines leave alone; US6-S1's image keeps `src` and `class`
  under US9's zoom (a `style` only); US6-S3's Stack region holds US6-S7's links, which it
  does not count; US10-S1 to US10-S3 measure below 64rem, US10-S4 and US10-S5 above.
- **Stories that build side by side** (§ Work Graph), each against the other's tip and both
  merged: US2, US5, US3 and US4 each read only their own elements and US1's (US2's row, the
  run block's lines, More, the target region), and write no file in common but
  `solve-centre.spec.ts` (US2's `openImaging`, US3's `takeAndSolve`, ten unchanged lines
  apart): US1's `ImageHeader` and `ImageMore` keep US4 and US3 out of `ImagingPage.tsx`, so
  the import US2 adds there (`cameraState`) meets no other. An old test one of them edits
  reads, at the other's tip, a block that one leaves where it was (the region `Camera` until
  US2, the region `Imaging solve` until US3). US6 builds on US5 (both write `ImagingRunBlock.tsx`, and
  both add an import at its top): US6-S5's ended lines stand in the ended fragment, before
  the ready form where US5's settings line sits, and US5-S5's numbers stand in the active
  branch, where US6 writes nothing. US9 and US10 share no element: the zoom is a `style`, and
  US10 sets the target M42 (no `Track here`, no header change). US14 builds on US10 (US10
  wraps the figure beside the no-run Stack block whose line US14 edits), and its browser file
  runs after US10's by name.
- **063's**: the heading `Imaging` and `Back to console` (063 US2-S3 to US2-S5, US9-S2,
  US13-S4, US18) stay (decision 1 (a)); Image's header is inside `main`, so it is no `banner`
  and `getAllByRole("banner")[0]` stays the top bar
  (`crates/finder/web/src/components/ImagingPage.test.tsx:142`); the button `More` is
  Image's alone (Start's `More` shows only on Start's body, which no Image render shows at
  once); 063's `openImaging` `exact: true` (063 US18) is the "from" of US2's edit. 063's
  `e2e/frame-pages.spec.ts` and `e2e/frame-fresh.spec.ts` (063 US19, the `setup` project)
  open `/imaging` and read the heading `Imaging` at level 1 (exact), the bar, the page
  fitting and night red, which FR-005, FR-019 and FR-020 keep; 063's `designFile.test.ts`,
  as #534 leaves it, checks that no design description puts a part on Setup, which US12's
  descriptions do not, so it runs unchanged (owner approval 2).
- **069's** (landed, read at d8784098): US10-S2
  (`crates/finder/web/src/components/ActivityBanner.test.tsx:49-71`) reads at `/imaging` the
  heading `Imaging` at level 1 and the region `MCP activity`, which stay; its Observe tests
  read `/`; 069 US8's `openNudge`
  (`crates/finder/web/src/components/NudgeBlock.test.tsx:28-35`) with its three calls in
  the guidance block's cases, and its `beforeEach` toggle
  (`crates/finder/web/e2e/nudge.spec.ts:77-81`), are not 070's lines (070 edits
  `crates/finder/web/src/components/NudgeBlock.test.tsx:137-155` and
  `crates/finder/web/e2e/nudge.spec.ts:173-178`, the Image tests, below them);
  `TrackControl`'s `readout` prop (069 US6) and its here hold's words (069 US5) are read, not
  written; 069 US3's edits of `FreshTab.test.tsx`, `PageBar.test.tsx`,
  `PageFirstRead.test.tsx` and `PagePaths.test.tsx`, 069's `NoFrameChip.test.tsx` and its
  edit of `e2e/frame-pages.spec.ts` open `/imaging` and read only the heading `Imaging`, the
  top bar's `banner`, the page bar and the fetch counts of `/api/session` and `/api/setup`,
  no Image part 070 adds; 069 US12's design entries, like 070's, meet `designFile.test.ts`
  as #534 leaves it, and 069's `observeWords.test.ts` asks for its three headings and three
  entries once each and forbids `survey view`, `first-run` and `frame chip` anywhere in
  `DESIGN.md`, words 070's notes do not use (owner approval 2).
- **No 070 story adds a match to a 063 or 069 query**: its new names are `Target <name>` and
  `No target` (069's `Target <name>` is on Observe, never rendered with Image), `Image
  tools`, `Run stages`, `Stack picture`, `More` (on Image only), `Save picture`, `Save stack
  (FITS)`, `Track here` and `No target · pointing at <name>` (US14); Track's region `Track`
  on Image is 069's control, and no 063 or 069 test renders Image and queries `Track`.
  `Track here` is a button (Testing Library's `name` matches whole; no Playwright test on
  `/imaging` asks for a button `Track`), and it adds no status: its one alert shows only
  after a refused press. The 063 tests that open `/imaging` (`FreshTab.test.tsx`,
  `PageBar.test.tsx`, `PageFirstRead.test.tsx`, `PagePaths.test.tsx` and
  `crates/finder/web/src/components/ImagingPage.test.tsx:136-170`, read at d8784098) count fetches, page-bar links and
  banners, never Image's buttons; `TrackHere` fetches nothing until pressed.
- **072 against these tests**: 072 changes no page file; the session's JSON gains
  `track.here` only on a here run, which no page fixture holds.
  `crates/finder/web/src/components/TrackPush.test.tsx:70` and
  `crates/finder/web/src/components/TrackPush.test.tsx:85` read `postTrack(true)`'s body
  `{"on":true}`, which US14 keeps.
- **US14 against 070's own**: `TrackHere` shows only with a session whose mount is connected,
  Track off and no target selected, and only while no run is active: US1-S1, US3-S1, US4-S1
  and US6-S1 give PAIRED (Track on, a target), US6-S3 and US6-S7 no session, so none sees
  it; US4-S3's UNTARGETED shows it in the region `Stack`, which US4-S3 does not read; US10's
  browser tests read the run, the figure and the frame, not the Stack block's buttons, set
  the target M42 (no header change), and run before US14's file, which is the only 070 file
  that turns Track on (§ Plan traps 17).

## Moved blocks and their hand-offs (lesson 2)

| Block | Today's caller passes (`ImagingPage.tsx`) | Story that moves it | Given there |
|---|---|---|---|
| `FocusBlock` | `view`, `refresh` (`crates/finder/web/src/components/ImagingPage.tsx:337`) | US1 (row), US5 (pause) | both, in both places |
| `CentreBlock` | `view`, `session`, `onChange` = page `onChange` then `refresh` (`crates/finder/web/src/components/ImagingPage.tsx:329-336`) | US1 | all three |
| `CalibrationBlock` | `calibration={view.calibration}`, `onChange={refresh}`, shown while `view.calibration` (`crates/finder/web/src/components/ImagingPage.tsx:338`) | US1 | both, same condition |
| Camera, Settings | `camera`, `settings`, `status`, the eight drafts, the seed (`crates/finder/web/src/components/ImagingPage.tsx:68-107`), `save`, `settingsAlert`, `sensorLine`, `Field` | US2 | all, kept in `ImagingPage.tsx` |
| `NudgeBlock` | `session`, `onChange`, `first="imaging_camera"`, shown whenever a session is given (`crates/finder/web/src/components/ImagingPage.tsx:325`) | US1 (into `ImageMore`, last in `main`), US3 (behind More) | all three, same condition |
| `ImagingSolveBlock` | `view`, `refresh` (`crates/finder/web/src/components/ImagingPage.tsx:328`) | US1 (into `ImageMore`), US3 (behind More) | both, while ready |
| `SteeringBlock` | `view`, `onChange={refresh}` (`crates/finder/web/src/components/ImagingPage.tsx:340`) | US1 (into `ImageMore`), US3 (behind More) | both, while ready |
| The header | `onBack` (`crates/finder/web/src/components/ImagingPage.tsx:164-179`) | US1 (into `ImageHeader`, unchanged), US4 (one row) | `onBack`, and `view`, `session`, `onChange` for US4 |
| `StackBlock` | `view`, `night`, `onChange={refresh}` (`crates/finder/web/src/components/ImagingPage.tsx:339`) | US6 (into More while a run is active) | all three, plus `picture={false}` and `saves` (US6) |
| The frame's section, `PreviewBlock` | the page's own state; `view` (`crates/finder/web/src/components/ImagingPage.tsx:322`) | not moved; hidden while a run is active (US6) | as today |

A prop a later story adds (`picture`, `saves`, US14's `track`) is optional and its default
renders today's elements. US14 moves no block: `StackBlock` gets `track` only while no run is
active (in More, during a run, it gets none).

## Rig and fixture facts (lesson 3)

- The Image rig answers `GET /api/imaging` with its view (or the next of `views`, the last
  repeated) and every other request `200` with the same view; a write changes nothing it
  answers. It renders `ImagingPage` alone, not `App`: no 063 rig, no session read, no
  checklist; the session is the prop the scenario gives. It never edits 063's
  `src/test/frame.ts` or 069's `src/test/observe.ts`.
- PAIRED holds a connected mount, M42 as the target and Track `tracking` M42 with `wanted`;
  UNTARGETED a connected mount, no target and no `track` (Track never on, as the console
  sends a session before its first Track-on). No view but V_STACKING carries a
  `status` other than READY's (20.0 °C, cooler off) or a `steering`.
- The run views hold the run's state as spec.md lists; only V_STACKING, V_ENDED and V_STACKED
  hold a stack, and only V_ENDED a retained ended run. All of them, the sessions and the
  stacks are US1's (`imageViews.ts`), since several lanes read them; no later story adds to
  that file.
- The browser's answered views change nothing on the simulate console; its camera, Track and
  target are its own, the target set by the `PUT` of "set in the browser".
- HERE (US14, in its own `imageHere.ts`) holds Track on with `here`, PAIRED's `readout`
  (the console sends one while the tracker is active, `crates/finder/src/session.rs:170-172`;
  Image's `readout={false}` shows none) and a followed push (its `here` the place followed, with 072 FR-007's `ra_text` and `dec_text` as
  `crates/finder/src/sky.rs:279-303` writes 84.05° and −3.6°); its `target` is PLACE, the
  here place the console always sends for a here run (`crates/finder/src/session.rs:1124-1145`);
  HERE_M42 the same with PAIRED's target M42; UNTARGETED has Track off and no target, so
  `Track here` shows; US14-S2's fourth render (PAIRED with no `track`) has a target, so it
  does not. The Image rig answers `POST /api/track` `200` with the view's JSON,
  which `TrackHere` does not read; US14-S3 stubs `fetch` itself for its `409`.
- "Aimed with no target in the browser" (US14-S4) changes the simulate console's target,
  site, finder camera settings, telescope and frames, and leaves an ended Track run;
  `image-with-track-here.spec.ts` runs after `image-phone.spec.ts` and `image-wide.spec.ts`,
  and § Plan traps 17 lists what each 070 file leaves for the files after it.

## Test impact (lesson 4)

Counted on the landed tests at d8784098 (063, 072 and 069 landed); 069's edits of the same
files are noted where they meet 070's.

| File | Story | Edited (breaks without) | Kind | Edit |
|---|---|---|---|---|
| `crates/finder/web/src/components/FocusBlock.test.tsx` | US1, US3 | 2 cases (2) | unit | `crates/finder/web/src/components/FocusBlock.test.tsx:118-138` waits for `Imaging frame` and presses the row (US1); `crates/finder/web/src/components/FocusBlock.test.tsx:140-148` waits for `Imaging frame` and adds no row `Focus` (US3) |
| `crates/finder/web/src/components/CentreBlock.test.tsx` | US1 | 1 (1) | unit | `crates/finder/web/src/components/CentreBlock.test.tsx:163-173` presses the row |
| `crates/finder/web/src/components/CalibrationBlock.test.tsx` | US1 | 3 (2) | unit | `crates/finder/web/src/components/CalibrationBlock.test.tsx:143-155` adds no row `Calibration` in its READY row; `crates/finder/web/src/components/CalibrationBlock.test.tsx:157-169` and `crates/finder/web/src/components/CalibrationBlock.test.tsx:401-441` press the row |
| `crates/finder/web/src/components/StackBlock.test.tsx` | US1 | 1 (1) | unit | `crates/finder/web/src/components/StackBlock.test.tsx:368-379` before `Image tools` |
| `crates/finder/web/src/components/ImagingPage.test.tsx` | US2 | 12 (10) | unit | `openCamera` in the cases from `crates/finder/web/src/components/ImagingPage.test.tsx:202` to `crates/finder/web/src/components/ImagingPage.test.tsx:304`, and `crates/finder/web/src/components/ImagingPage.test.tsx:508`, `crates/finder/web/src/components/ImagingPage.test.tsx:530`, `crates/finder/web/src/components/ImagingPage.test.tsx:549`; no list `Image tools` in `crates/finder/web/src/components/ImagingPage.test.tsx:173-188` and `crates/finder/web/src/components/ImagingPage.test.tsx:190-199` |
| `crates/finder/web/src/components/ImagingRunBlock.test.tsx` | US2 | 1 (1) | unit | `crates/finder/web/src/components/ImagingRunBlock.test.tsx:342-361` before `Image tools` |
| `crates/finder/web/src/components/ImagingSolveBlock.test.tsx` | US3 | 1 (1) | unit | `crates/finder/web/src/components/ImagingSolveBlock.test.tsx:220-259` presses `More` |
| `crates/finder/web/src/components/NudgeBlock.test.tsx` | US3 | 1 (1) | unit | `crates/finder/web/src/components/NudgeBlock.test.tsx:137-155` presses `More` in both renders (below 069 US8's `openNudge` and its calls) |
| `crates/finder/web/src/components/SteeringBlock.test.tsx` | US3 | 1 (1) | unit | `crates/finder/web/src/components/SteeringBlock.test.tsx:252-261` presses `More` |
| `crates/finder/web/e2e/imaging-focus-star.spec.ts` | US1 | 1 declaration (1) | e2e | `crates/finder/web/e2e/imaging-focus-star.spec.ts:33` presses `Focus` |
| `crates/finder/web/e2e/solve-centre.spec.ts` | US1, US2, US3 | 2 (2) | e2e | `crates/finder/web/e2e/solve-centre.spec.ts:151` and `crates/finder/web/e2e/solve-centre.spec.ts:190` press `Centre` (US1); `openImaging` at `crates/finder/web/e2e/solve-centre.spec.ts:59-64` (US2); `takeAndSolve` at `crates/finder/web/e2e/solve-centre.spec.ts:75-104` opens `More` (US3) |
| `crates/finder/web/e2e/imaging.spec.ts` | US2 | 2 (2) | e2e | `openImaging` at `crates/finder/web/e2e/imaging.spec.ts:34-38`; `crates/finder/web/e2e/imaging.spec.ts:51-52` |
| `crates/finder/web/e2e/imaging-preview.spec.ts` | US2 | 2 (2) | e2e | `openImaging` at `crates/finder/web/e2e/imaging-preview.spec.ts:34-38`; `crates/finder/web/e2e/imaging-preview.spec.ts:59-61` and `crates/finder/web/e2e/imaging-preview.spec.ts:131-133` |
| `crates/finder/web/e2e/nudge.spec.ts` | US3 | 1 (1) | e2e | `crates/finder/web/e2e/nudge.spec.ts:173-178` presses `More` (below 069 US8's `beforeEach` toggle) |
| `crates/finder/web/e2e/stack.spec.ts` | US6 | 1 (1) | e2e | `crates/finder/web/e2e/stack.spec.ts:33` and `crates/finder/web/e2e/stack.spec.ts:43` the figure |
| `crates/finder/web/e2e/stack-count.spec.ts` | US6 | 1 (1) | e2e | `crates/finder/web/e2e/stack-count.spec.ts:42` the figure |

**Counts.** Existing unit cases edited: 23 in 9 files (FocusBlock 2, CentreBlock 1,
CalibrationBlock 3, StackBlock 1, ImagingPage 12, ImagingRunBlock 1, ImagingSolveBlock 1,
NudgeBlock 1, SteeringBlock 1; an `it.each` counted once); existing e2e declarations edited:
10 in 7 files (imaging-focus-star 1, solve-centre 2, imaging 2, imaging-preview 2, nudge 1,
stack 1, stack-count 1), 10 runs (each declaration runs once). 30 of the 33 fail without
their edit (the region is closed behind a row or More, or the picture is in the figure). The
other three, `crates/finder/web/src/components/CalibrationBlock.test.tsx:143-155` (US1) and
`crates/finder/web/src/components/ImagingPage.test.tsx:173-188` and
`crates/finder/web/src/components/ImagingPage.test.tsx:190-199` (US2), would pass unedited but
check nothing, since the region they look for is behind a row whatever the view holds; each
gains a check on the row or the list (owner approval 3), as
`crates/finder/web/src/components/FocusBlock.test.tsx:140-148` does in its edit (owner
approval 4). No check is narrowed: `designFile.test.ts` runs unchanged (#534, owner approval
2). Removed: 0. New: 28 unit cases in 10 files (ImageRows 4, ImageCamera 1,
ImageMore 2, ImageTarget 3, RunStages 4, StackPicture 3, RunDone 3, StackZoom 3, ImageHere 3,
imageWords 2) and 6 e2e declarations in 3 files (image-phone 3, image-wide 2,
image-with-track-here 1). Rust tests: none edited, none new (the 8 new Rust tests in 2 files
that 3619f0df gave US7 and US13 are 072's). US14 edits no existing test and breaks none
(§ Shapes). Where 063 edited a file 070 edits again (063 US9 and US2 at
`crates/finder/web/src/components/ImagingPage.test.tsx:136-170`, which 070 does not touch;
063 US18 at `crates/finder/web/e2e/imaging.spec.ts:37` and
`crates/finder/web/e2e/imaging-preview.spec.ts:37`, which 070 rewrites), the "from" is the
landed text. Where 069 edited one (069 US8's `openNudge` at
`crates/finder/web/src/components/NudgeBlock.test.tsx:28-35` with its calls, and its
`beforeEach` toggle at `crates/finder/web/e2e/nudge.spec.ts:77-81`, which 070 does not
touch), the "from" is the landed text too, read at d8784098.

## User Story notes

- **US1**: the rows after the Stack region, with FR-001's whole rule (a run hides Centre, a
  focus pause hides Focus); Centre, Focus and Calibration leave their old places. The rig,
  every shared view and session, and the Playwright name (approval 1). `ImageHeader` (today's
  header) and `ImageMore` (Nudge, the imaging solve and tracking from the subs, as today, last
  in `main`), imported and rendered, so wave 2 writes `ImagingPage.tsx` once (US2).
- **US2**: the Camera and Settings sections move behind the last row, unchanged inside.
- **US3**: `More` last, in `ImageMore.tsx` alone; Nudge shows in it whether or not the view is
  ready.
- **US4**: the header on one row; `Target <name>`; `TrackControl` with `readout={false}`; in
  `ImageHeader.tsx` alone.
- **US5**: `ImagingRunBlock` alone: the settings line, the stages, the pause and the numbers.
- **US6**: `StackPicture`, the run-active rules and `StackBlock`'s `picture`; the done lines
  and `StackSaves` in the run's block (its ended branch) and the Stack block (`saves`; the
  FITS link to 072's route).
- **US9**: the zoom inside `StackPicture`.
- **US10**: the browser tests at the phone's and the laptop's sizes, and the wide grid.
- **US14**: `TrackHere` in the Stack block (no target selected), the header while Track holds
  here (in `ImageHeader.tsx`), `postTrack`'s `here` in `api.ts`; its own here views; a unit file and a browser file
  (`image-with-track-here.spec.ts`, under US1's glob, after `image-wide.spec.ts`).
- **US12**: words, last, so they name `Track here`; no part put on Setup, so 063's
  `designFile.test.ts` (as #534 leaves it) runs unchanged.

## Verification (every story, before proposing)

- **The factory gates** (`ergane.yaml` at d8784098, the gates as #525 left them; 069 added
  only the `packet:` block):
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

1. **The earlier specs have landed**: every spec in `depends_on_landed`: met at d8784098.
   063 in full (its 26 stories), 072 and 069 in full (its 12 stories, #533 to #553) have
   landed, and #525 (e468f856) and #534 (656e0098) are merged. The trio was re-anchored on
   d6215247 on 2026-12-05 (from 7ad66b55) and again on d8784098 on 2026-12-06: every
   `path:line` into a file 069 changed was mapped through `git diff` and read again by hand,
   each "from" that rested on 069 was read in the landed file, and the shared writes in
   § Refinement Record name each file's last landed writer, read from `git log` at d8784098
   (`ImagingPage.tsx` 066 US10, `ImagingPage.test.tsx` and `imaging.spec.ts` 063 US2,
   `imaging-preview.spec.ts` 063 US18, `playwright.config.ts` 069 US11, `api.ts` 069 US5,
   `NudgeBlock.test.tsx` and `nudge.spec.ts` 069 US8, `DESIGN.md` and
   `.impeccable/design.json` 069 US12).
2. **063's and 072's shapes as landed**: 063's frame (`Pages`, `--frame-top`), `kind-simulate`
   with its wait, `e2e/frame.ts` (`offRed`, `enableNight`, `fits`), the edits its approvals
   1 and 6 made to `ImagingPage.test.tsx`, `imaging.spec.ts` and `imaging-preview.spec.ts`;
   072's `GET /api/imaging/stack/stack.fits` and `POST /api/track`'s `here` with
   `track.here`: met, read at d8784098.
3. **069's shapes as landed**: `TrackControl`'s `readout` prop
   (`crates/finder/web/src/components/TrackControl.tsx:25`, 069 US6, FR-012), its here
   hold's words (`crates/finder/web/src/components/TrackControl.tsx:74-87`, 069 US5,
   FR-009) and `SessionTrackHere` (`crates/finder/web/src/api.ts:395-401`, 069 US5), its
   Playwright name (`crates/finder/web/playwright.config.ts:62` and
   `crates/finder/web/playwright.config.ts:89`, 069 US11, approval 1) and its edits of
   `NudgeBlock.test.tsx` and `nudge.spec.ts` (069 US8): met, read at d8784098.
4. **The owner decisions are answered** (spec.md § Owner decisions, 1 to 7): met on
   2026-12-04, six as recommended and 3 as (b), folded as US13 (now 072's US2 and US3) and
   US14; the regrouping for side-by-side builds on 2026-12-05. The approvals are given by the
   flip; none narrows a check.
5. **No probe builds.** The owner's rule of 2026-12-04 drops trial builds before a flip; the
   factory's first build is the measurement, and a spec defect it surfaces goes in the
   refinement-gaps log. The cynical review round 1 is folded, and the narrow review of the
   fan-out (2026-12-05) too.
6. **#534 merged**: `crates/finder/web/src/designFile.test.ts` checks 063 FR-044's five
   placements, each frame entry named once, and that no description puts a part on Setup.
   US12 then edits no existing test (owner approval 2). Met (656e0098), read at
   d8784098.

## Outside the factory

- **A field night** on the owner's phone and the Surface, written here and not run: Image at
  dusk with the target set and Track on (the rows' state lines against the real camera); a
  run from `Start imaging run` through its stages, a focus pause with the Focus block in it,
  stacking (the picture first, the three numbers against the real tracking, focus and
  sensor), and the done card's two saves (the FITS to the Surface; how long it takes on the
  phone's link); a stack where the mount points after a push with Track on (decision 3); the
  night picture held and zoomed by pinch on the phone and by the wheel on the Surface; Image
  wide on the Surface; with no target, `Track here` on the real mount, a stack there, a push
  of about 2° followed with the header's constellation following it, and Track off (072's
  field night checks the console's half).
- **Later specs**: 064's words; decision 3 (c) (a run here) and decision 7 (b) (a
  full-resolution crop route, additive, on the carry-forward list); the tracking briefs'
  numbers in place of today's.

## Plan traps

1. **The size line.** *Check:* each story's whole diff stays under 64 KiB (65,536 B, the
   judge's preferred diff since 2026-12-04), so its raw estimate stays under about 47 KB
   (65,536 B / 1.35 = 48,545 B), measured with `git diff <base> | wc -c` from the story's own
   base (`dist` is not in git, #525). Estimated at 063's measured rates (page code ×1.4,
   fixtures ×2, a new Vitest file 1.1 KB plus 1.45 KB a scenario, a browser file 0.6 KB plus
   1.5 KB a scenario, an edit of an existing test ×2.1 its changed text, about 650 B a hunk,
   docs ×1.39), as raw KB and a share of the line (raw × 1.35 / 65,536 B). Each merged story
   is the sum of its old parts' estimates, plus what the regrouping of 2026-12-05 moved:
   | Story | Parts (KB raw) | Total | % |
   |---|---|---|---|
   | US1 | rows 4.2, page 2.1 (the list, with FR-001's run rules), slots 3.7 (`ImageHeader.tsx` with today's header moved 2.3, `ImageMore.tsx` with the three blocks moved into it 1.2, their two imports 0.2; 2026-12-06), rig 2.1, every shared view and session 11.8 (the views the old US1, US4, US5, US6 and US8 added), config 0.65, new test 6.9 (four scenarios), 8 hunks 5.2 | 36.7 | 76 |
   | US2 | page 7.0 (the sections moved), state 0.6, new test 2.55, 18 hunks 11.7 | 21.8 | 45 |
   | US3 | More 1.3 (the button, its state and the region, in `ImageMore.tsx`; US1 moved the blocks), new test 4.0, 7 hunks 4.55 | 9.9 | 20 |
   | US4 | header 3.1 (the row and the target, in `ImageHeader.tsx`), new test 5.45 | 8.6 | 18 |
   | US5 | run block 6.3 (with the numbers, from US6), new test 6.9 (four scenarios) | 13.2 | 27 |
   | US6 | figure 3.5, saves 1.1, page 2.9, run block 2.0 (the done lines), stack 0.8 (`picture`, `saves`), two new tests 10.9, 3 hunks 1.95 (old US6 and US8, their views in US1) | 23.2 | 48 |
   | US9 | zoom 4.5, new test 5.45 | 10.0 | 21 |
   | US10 | helpers 2.1, two browser files 11.7, page 1.7 (old US10 and US11, the config in US1) | 15.5 | 32 |
   | US14 | TrackHere 2.0, stack's `track` 0.3, page 0.6, `api.ts` 0.3 (`postTrack` alone), its views 1.3, new test 6.2, browser file 3.9 | 14.6 | 30 |
   | US12 | DESIGN.md 4.4 (with `Track here`), design.json 3.5, new test 4.05 (no existing test edited, #534) | 12.0 | 25 |
   US1 is the largest, at 76 % of the line; every story is under it. Stories that would write
   one component side by side were merged (US8 into US6, US11 into US10); stories in
   different lanes were not, so the graph keeps its width. US7 (33 %) and US13 (measured by
   072's probe as its US2, 76.4 %, and US3, 60.7 %) are 072's, sized there.
2. **Blocks stay whole.** No story edits inside `FocusBlock`, `CentreBlock`,
   `CalibrationBlock`, `SteeringBlock`, `ImagingSolveBlock`, `NudgeBlock`, `PreviewBlock` or
   `TrackControl` (069's); `StackBlock` gains three optional props only (`picture`,
   `saves`, `track`); `ImagingRunBlock` gains lines that hold no status or alert. Check: `git
   diff` of a story names none of the eight files.
3. **Fixture and helper modules, one writer each.** `crates/finder/web/src/test/image.ts` and
   `crates/finder/web/src/test/imageViews.ts` are US1's, `crates/finder/web/e2e/image.ts` is
   US10's and `crates/finder/web/src/test/imageHere.ts` is US14's; no other story writes
   them, so stories that build side by side never append to one file. `imageViews.ts` and
   `imageHere.ts` import no test library. Playwright imports `imageViews.ts` (US10's
   `e2e/image.ts`), so it writes `TIME` out as `crates/finder/web/src/test/targets.ts:67`
   does, imports `session-track.json` `with { type: "json" }` as
   `crates/finder/web/e2e/observe-page.spec.ts:7` does (069 US11), and imports nothing else at run time
   (types only). Why: Playwright loads the page's tests as ES modules (`package.json`'s
   `"type": "module"`) and refuses a JSON import without that attribute, so the module may
   not import `targets.ts` (which imports `./fixtures`, whose four JSON imports carry none,
   `crates/finder/web/src/test/fixtures.ts:6-9`) or `frame.ts` (which imports Vitest and
   the same JSON without it, `crates/finder/web/src/test/frame.ts:4-8`). Vitest takes either
   form, so US1's own gates cannot catch a slip; US10's browser files would fail at load.
   Check: only its owner's diff names each module; `imageViews.ts`'s only run-time import is
   that JSON, with the attribute.
4. **One open row, page state.** The open row is `ImagingPage`'s state, kept across the
   one-second reads; a row hidden by a run's state (Centre while a run is active, Focus in
   a pause) closes if open; US1 builds the whole rule (FR-001). Check: US1-S2, US1-S5; `crates/finder/web/src/components/ImagingPage.test.tsx:530-547` as edited (the row
   stays open after a failed read).
5. **The phone's first screen** (lesson 5). Worked from the classes at 412 by 915 (about 775 px
   between 063's status bar and page bar; 704 at 390 by 844): header on one row about 64,
   `Target` about 90, the ready run card about 376 (ready: about 590 in all); starting about
   360 (about 570); pause about 380 with no stage list and the Focus block after `Stop` (about
   620); done about 280, the figure after the block (about 500); stacking: the figure about
   240 to 253, then the block's heading, message and count line (about 600 at 390), `Stop
   imaging run` about 780 (below the fold at 390, decision 5 (a)). US10 measures each with
   `aboveBar`; if a stage misses, the build stops and reports the height (tasks.md T028),
   not a changed test.
6. **No status in new lines.** `crates/finder/web/src/components/ImagingRunBlock.test.tsx:100` reads the block's one status
   with `getByRole`; the stages, the `Stars` line, the numbers and the done lines are plain
   text, a list and a `dl`. Check: `getAllByRole("status")` in the run's region is one long.
7. **Locators.** Assert inside each block's own region, row item, the region `More` or the
   figure, by exact name (`exact: true` in Playwright); the row's button is named by
   `aria-labelledby` (its name alone). Once the Focus row is open its item, inside the list,
   holds the Focus block's own `Focus` (`crates/finder/web/src/components/FocusBlock.test.tsx:132`)
   beside the row's, so the list holds two buttons `Focus`. Take a row's button by its name
   and its state: `getByRole("button", { name: "Focus", expanded: true })` within the list
   for the open row, `expanded: false` for a closed one (Playwright: `exact: true, expanded`).
   The Focus block's `Focus` has no `aria-expanded` and matches neither. Check: US1-S2's third
   press finds one button.
8. **Fake timers.** A scenario with fake timers settles with `await act(() =>
   vi.advanceTimersByTimeAsync(0))` before its first press (the one-second read runs on
   them).
9. **The zoom's numbers.** `getBoundingClientRect` of the frame is stubbed in US9's tests;
   transforms are written with the numbers as JavaScript prints them (`scale(3.2)`,
   `translate(-12.5px, …)`), no rounding.
10. **The route's state** is 072's (its § Plan traps 2): a stack with no saved FITS answers
    `404`, and `Save stack (FITS)` shows only while `files` name a `fits` (FR-017).
11. **No infrastructure in committed text.** No host, network, place, observer coordinates
    beyond the fixtures' 40° N 75° W, CPU count or machine timing.
12. **A here hold never starts a GoTo**, 13. **the session view stays additive** and 14.
    **one mechanism for a push** are 072's (its § Plan traps 3 to 5), with US13. For 070:
    `track.target` keeps its type, so `api.ts`'s `SessionTrack.target` reads the place, and
    the page's recorded fixtures (`crates/finder/web/src/test/fixtures/`) hold no `here`.
15. **The name `here`.** The place's `id` is `here` (072 FR-004). TrackControl (069's,
    untouched by 070) reads the hold's place from `track.here` while Track is on with `here`
    (069 FR-009: `Tracking <ra_text> <dec_text> · <constellation name>`, not `Tracking
    here`) and offers no Recenter (the session's target is never `here`); the pointable
    check's words read `here is below the minimum altitude`. Check: US14-S1.
16. **Lines 069 moved.** Every cite here is at d8784098, where 063, 072 and 069 have landed
    (re-anchored 2026-12-05 from 7ad66b55 and 2026-12-06 from d6215247, through `git diff`,
    each cite into a file 069 changed read again by hand). 069 edited lines above 070's in
    `crates/finder/web/src/components/NudgeBlock.test.tsx` and
    `crates/finder/web/e2e/nudge.spec.ts` (069 US8), and changed `TrackControl.tsx` (069
    US5, US6, US8), `api.ts` (069 US5, US9, US10), `playwright.config.ts` (069 US11),
    `DESIGN.md` and `.impeccable/design.json` (069 US12), `GuidanceBlock.tsx` (FR-002's time
    words, now at its lines 204-206), `crates/finder/web/e2e/tracking.spec.ts` (069 US6,
    below the steps US14-S4 copies) and `crates/finder/web/e2e/session.spec.ts` (069 US11
    moved its JSON import to `crates/finder/web/e2e/observe-page.spec.ts:7`). Find each by
    its name if a later landing moves it again.
17. **The simulate server's file order** (review round 1, major 2). The `simulate` project
    runs one worker, so its files run one at a time in name order: `goto`, `image-phone`
    and `image-wide` (US10), `image-with-track-here` (US14), `imaging-focus-star`,
    `imaging-preview`, `imaging`, `mcp`, `nudge`, 069's `observe-page`, `planets`, `simulate`,
    `solve-centre`, `stack-count`, `stack`, `tools-focus`, `tools`, `tracking`. What each 070
    file leaves: `image-phone` and `image-wide` leave the console as their "set in the
    browser" sets it (target M42, the site, `min_alt_deg` 15; their answered views live only
    in the browser) and change no Track, frames or telescope, so each measures a console that
    `goto.spec.ts` left with no Track run (its `/api/stop` creates none);
    `image-with-track-here` leaves target null, the finder camera at 200 ms and gain 1,
    frames running, the telescope where Track left it, a sync, and an ended Track run
    (`ended_reason` `stopped`, its target the place `here`). After it, `imaging-focus-star`,
    `imaging-preview`, `imaging`, `stack-count` and `stack` open `/imaging` and read only the
    imaging regions by exact name, or in the region `Stack` the names `Start stacking`, `Stop
    stacking`, `Stop after (subs)` and `Hold to see colour` and its status: with no target
    Image reads `No target` and Track's line `Tracking ended: stopped by the observer.`,
    which none reads, and `Track here` matches none of those names and adds no status;
    `mcp`, `nudge`, 069's `observe-page`, `planets`, `simulate`, `solve-centre`, `tools` and
    `tracking` set their own target, Track and frames (`nudge.spec.ts` already turns Track on
    and off, leaving an ended run, before 069's file; 069's `observe-page.spec.ts` aims with
    `aim`, `crates/finder/web/e2e/observe.ts:30-42`, which turns Track off and sets its own
    target first, and leaves Track off after each test; an ended here run's `here` shows no
    Track control on Observe, 069 FR-009). Check: US14's file name sorts after
    `image-wide.spec.ts` and before `imaging-focus-star.spec.ts`; US14 builds after US10 has
    merged, and US10's files run before its own and pass in its gate unchanged.
18. **063's design-file test** (#534). `crates/finder/web/src/designFile.test.ts`, as #534
    leaves it, checks 063 FR-044's five placements, each frame entry
    named once, and that no design description puts a part on Setup (`on`, `in`, `to`,
    `from`, `under` or `and` before `Setup` but in the name `Setup MCP Section`, or `Setup
    page`). US12 adds and rewrites eight design entries and edits no existing test: none of
    its descriptions puts a part on Setup (tasks.md T035), so the test runs unchanged; no
    other 070 story writes `.impeccable/design.json`. 069's
    `crates/finder/web/src/observeWords.test.ts` (069 US12) reads `DESIGN.md` whole and
    forbids `survey view`, `first-run` and `frame chip` in it; US12's words use none of them
    (tasks.md T035), and the headings and entries it counts (`Observe page`, `Testing
    section`, `MCP activity banner`) are not US12's. Check: US12's diff names no existing
    test, and its diff of `.impeccable/design.json` touches only the eight entries.

## Risks

- **Double tap on a phone** arrives as `dblclick` in Chromium only while the page itself is
  not zoomable; `touch-action: none` on the frame is set for that, and the field night checks
  it (§ Outside the factory).
- **The FITS on a phone** is large (decision 2); the link downloads it whole (072 reads it
  whole on the console; streaming is a later option there).
- **069's tests at `/imaging`**, read in its landed files at d8784098, read the heading
  `Imaging`, the top bar's `banner`, the page bar, the region `MCP activity` and fetch counts
  (§ Shapes); none counts statuses or regions on Image, so Track's `Tracking M42` (US4)
  meets none of them.
- **US2's size** rests on 18 edit hunks at 650 B (45 % of the line), and US1's on 11.8 KB of
  views and the 3.7 KB of slots for wave 2 (76 %); the factory's first build measures them.
- **Side-by-side collisions.** On the deployed worker a story that a sibling's landing ejects
  is rebuilt from scratch by its own builder (069 paid such full rebuilds, mostly over import
  blocks). So US1 places `ImageHeader` and `ImageMore` with their imports
  (the owner, 2026-12-05), and in wave 2 only US2 writes `ImagingPage.tsx`; US3 writes
  `ImageMore.tsx` and US4 `ImageHeader.tsx`, files no sibling writes. The one file left
  shared is `solve-centre.spec.ts` (US2's `openImaging` at its lines 59-64, US3's
  `takeAndSolve` at 75-104, ten unchanged lines apart, no import touched); a collision there
  is settled by the free rebase or a rerun of that node (D-086), and the rerun is accepted.
  US9 and US10, side by side after US6, write no file in common. US5 and US6
  (`ImagingRunBlock.tsx`'s two imports) and US10 and US14 (the figure's wrapper beside the
  no-run Stack block in `ImagingPage.tsx`) are ordered by an edge, not built side by side,
  at the cost of a longest chain of 6.
- **A focus pause between US1 and US5.** Once US1 has landed and until US5 does, a focus
  pause on `main` shows no Focus block anywhere: US1-S5 hides the Focus row in a pause, and
  US5 (T018) adds the block to the run's. Meanwhile the run's line still says `Focus aid open
  below` (`crates/finder/web/src/components/ImagingRunBlock.tsx:127`). No test fails; the
  window closes when US5 lands.
- **The three blocks at the page's end between US1 and US3.** Once US1 has landed and until
  US3 does, Nudge, the imaging solve and tracking from the subs show as today, open, at the
  end of `main` inside `ImageMore`, below the list `Image tools`, instead of their old places.
  No test fails (§ Shapes); the window closes when US3 lands, in the same wave.
- **The place's `family`** reads `star` (072 FR-004); `TrackControl` reads `messier ?? id`
  only, so the page shows no family for it.
- **The simulate console's night** for US14-S4: Track needs a sync and the Sun down, as
  `crates/finder/web/e2e/tracking.spec.ts` needs them; the test waits for `model.syncs`.

## Refinement Record

Drafted on 2026-12-04 by the plate-solver operator seat's spec agent against `main` at
7ad66b55 and folded the same day (the owner's answers, the carve of US7 and US13 to 072, the
cynical review round 1). Re-anchored on 2026-12-05 against `main` at d6215247, where 063 (all
26 stories) and 072 have landed and #525 has taken the page's build out of git, and again on
2026-12-06 against `main` at d8784098, where 069 (all 12 stories) has landed and #534 is
merged; nothing built or run (§ What was read). Writes come from the task text; no story
writes `crates/finder/web/dist`. Each existing file a story writes names, once, on its first
070 writer in the graph's order, the spec story that last changed it on `main`, read from
`git log` at d8784098 (069's stories where they are). Stories that build side by side and
write one file carry one `disposition: concurrent` entry for the pair, on the later of the
two in this order, with the reason their edits stay apart; spec.md § Work Graph declares the
matching `concurrent_with` both ways. Files written by an earlier story on the same path
(`ImagingPage.tsx`, `ImageRows.tsx`, `ImageHeader.tsx`, `ImageMore.tsx`, `StackBlock.tsx`,
`StackPicture.tsx`, `FocusBlock.test.tsx`, `solve-centre.spec.ts` after US1,
`ImagingRunBlock.tsx` after US5) carry no entry: the edge orders them. Wave 2 writes
`ImagingPage.tsx` once (the owner, 2026-12-05): US1 places `ImageHeader` and `ImageMore`,
US3 and US4 write those files instead, and their `concurrent` entries on `ImagingPage.tsx`
are gone; US2/US3 keep one, on `solve-centre.spec.ts`. The merged stories (2026-12-05) keep the lower
key: US8 into US6 and US11 into US10, each test entry's scenario renumbered (spec.md
§ Clarifications, Session 2026-12-05). Every choice the record rests on is an owner decision
or approval in spec.md: decision 1 (a) for US4; 2 (a) for US6; 3 (b) for US6 and US14 (the
Stack block stays and Track holds here); 4 (a) for what is left out; 5 (a) for US10; 6 (a)
for US5; 7 (a) for US9; approvals 1 to 6, given by the flip, for the edits each names.
The fan-out's narrow review is folded (2026-12-05, the seat's decisions): US6 waits on US5
and US14 on US10, so the pairs US5/US6 and US10/US14 and their `concurrent` entries are gone,
and US2/US3 stay `concurrent` (now on `solve-centre.spec.ts` alone) with a rerun accepted.
US12's five edges stay: its words
describe built code, each edge carrying the code its notes name, the same decision 069 made
for its US12.

```yaml
version: 1
reviewed_revision: d8784098dce9dbf68a5bcd9ebaf54a923e8da02d
stories:
  US1:
    tests:
      - path: crates/finder/web/src/components/ImageRows.test.tsx
        status: new
        disposition: add
        assertion: "ROWS and PAIRED: list Image tools after region Stack, first buttons Focus, Centre, Calibration, aria-expanded false, described 2.4 px · (time dateTime 2026-01-16T01:40:00.000Z), M42 · frame 3 solved, 1 dark · no flats; no region Focus, Centre or Calibration"
        decision: "spec.md:US1-S1"
      - path: crates/finder/web/src/components/ImageRows.test.tsx
        status: new
        disposition: add
        assertion: "press Centre, Focus, Focus: Centre open with region Centre in its item holding Centre M42; then Centre closed, Focus open with region Focus holding button Focus; then none open, no region Focus"
        decision: "spec.md:US1-S2"
      - path: crates/finder/web/src/components/ImageRows.test.tsx
        status: new
        disposition: add
        assertion: "READY with PAIRED and with no session: the list's first button Centre, described M42 then no target; no button Focus or Calibration"
        decision: "spec.md:US1-S3"
      - path: crates/finder/web/src/components/ImageRows.test.tsx
        status: new
        disposition: add
        assertion: "ROWS with run PAUSED: list Image tools holds Calibration and no Focus or Centre; ROWS with run STACKING: Focus then Calibration, no Centre"
        decision: "spec.md:US1-S5"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "US8-S1 waits for region Imaging frame (was: Imaging solve) and presses the row Focus: region Focus inside the row's item after region Imaging frame; its words, field and one Focus button as they were"
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/src/components/CentreBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "first read waits for the list's button Centre and presses it: region Centre inside its row's item holding Centre M42 (was: after Imaging solve)"
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/src/components/CalibrationBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "READY row of the no-calibration it.each: waits for the list Image tools and adds no button Calibration in it, the other rows as they were; after pressing the row Calibration: one region Calibration after region Imaging frame and the row button Focus (was: after the region Focus); US9-S6 presses the row first, its reads and drafts as they were"
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/src/components/StackBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "one region Stack before the list Image tools (was: after the region Calibration)"
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/e2e/imaging-focus-star.spec.ts
        status: existing
        disposition: replace
        assertion: "US9-S3 presses the list's Focus (exact) before the region Focus; the star, its window and night as they were"
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/e2e/solve-centre.spec.ts
        status: existing
        disposition: replace
        assertion: "US6-S5 and US6-S6 press the row Centre (exact) before the region Centre; the centring and night checks as they were"
        decision: "spec.md:US1-S4"
    preserved_behavior:
      - "every block renders as today inside its row; FocusBlock, CentreBlock and CalibrationBlock files are not edited"
      - "the Camera, Settings, Imaging frame, preview frames and Stack blocks stay where they are (US2 moves the first two); the header renders as today from ImageHeader, and Nudge, Imaging solve and tracking from the subs render as today, with today's props, last in main inside ImageMore, which shows its children as they are until US3 puts them behind More"
      - "every other Playwright project and file runs as before; the glob matches no landed file"
    checks:
      development:
        - "npm test -- ImageRows FocusBlock CentreBlock CalibrationBlock StackBlock ImagingPage NudgeBlock ImagingSolveBlock SteeringBlock"
        - "npx playwright test --project=simulate e2e/imaging-focus-star.spec.ts e2e/solve-centre.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImageRows.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/components/ImageHeader.tsx
      - crates/finder/web/src/components/ImageMore.tsx
      - crates/finder/web/src/test/image.ts
      - crates/finder/web/src/test/imageViews.ts
      - crates/finder/web/src/components/ImageRows.test.tsx
      - crates/finder/web/src/components/FocusBlock.test.tsx
      - crates/finder/web/src/components/CentreBlock.test.tsx
      - crates/finder/web/src/components/CalibrationBlock.test.tsx
      - crates/finder/web/src/components/StackBlock.test.tsx
      - crates/finder/web/e2e/imaging-focus-star.spec.ts
      - crates/finder/web/e2e/solve-centre.spec.ts
      - crates/finder/web/playwright.config.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ImagingPage.tsx
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US10
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US10 last changed it (fa3de532)"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US9 last changed it (a7256578)"
      - path: crates/finder/web/src/components/CentreBlock.test.tsx
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US6
        disposition: merge_order
        reason: "070 depends_on_landed 057, whose US6 last changed it (2ebfdec6)"
      - path: crates/finder/web/src/components/CalibrationBlock.test.tsx
        other_spec: 034-dark-and-flat-frames
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 034, whose US9 last changed it (7d659fdc)"
      - path: crates/finder/web/src/components/StackBlock.test.tsx
        other_spec: 035-live-stack
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 035, whose US9 last changed it (6e506ec6)"
      - path: crates/finder/web/e2e/imaging-focus-star.spec.ts
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US9 last changed it (a7256578)"
      - path: crates/finder/web/e2e/solve-centre.spec.ts
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US6
        disposition: merge_order
        reason: "070 depends_on_landed 057, whose US6 last changed it (2ebfdec6)"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US11
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US11 last changed it (2045e6b3), adding **/observe-page.spec.ts at its lines 62 and 89, beside which approval 1's glob goes"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/web/src/components/ImageCamera.test.tsx
        status: new
        disposition: add
        assertion: "FOCUSED: the list's last button Camera & settings described simulated imaging camera · 20.0 °C, no region Camera; pressed: regions Camera (the camera line) and Settings (Save imaging settings) in its item; then Focus pressed: no Camera or Settings, region Focus"
        decision: "spec.md:US2-S1"
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        status: existing
        disposition: replace
        assertion: "the camera and settings cases, the reads case and the draft case press Camera & settings after the first read (openCamera); every check as it was, the row open after a failed read; the four not-ready views and the state error add no list Image tools beside no region Settings"
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "US9-S6: region Imaging run before the list Image tools (was: before region Camera); the run's status and the ended and empty renders as they were"
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/e2e/imaging.spec.ts
        status: existing
        disposition: replace
        assertion: "openImaging waits for the button Camera & settings (exact) described simulated imaging camera...; the first test presses it before the exposure; frames, the Image link and night as they were"
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/e2e/imaging-preview.spec.ts
        status: existing
        disposition: replace
        assertion: "openImaging as imaging.spec; both tests press Camera & settings before the region Settings; frames, crops and night as they were"
        decision: "spec.md:US2-S2"
    preserved_behavior:
      - "the Camera and Settings sections' words, fields, key order, seed and alert are today's (ImagingPage.tsx:188-263)"
      - "ImagingPage.test.tsx:136-170 as 063 left it is not touched"
    checks:
      development:
        - "npm test -- ImageCamera ImagingPage ImagingRunBlock ImageRows"
        - "npx playwright test --project=simulate e2e/imaging.spec.ts e2e/imaging-preview.spec.ts e2e/solve-centre.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/components/ImageRows.tsx
      - crates/finder/web/src/components/ImageCamera.test.tsx
      - crates/finder/web/src/components/ImagingPage.test.tsx
      - crates/finder/web/src/components/ImagingRunBlock.test.tsx
      - crates/finder/web/e2e/imaging.spec.ts
      - crates/finder/web/e2e/imaging-preview.spec.ts
      - crates/finder/web/e2e/solve-centre.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US2
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US2 last changed it (9c1971bf)"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        other_spec: 042-imaging-run-page-and-mcp
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 042, whose US9 last changed it (5d8f5353)"
      - path: crates/finder/web/e2e/imaging.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US2
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US2 last changed it (9c1971bf)"
      - path: crates/finder/web/e2e/imaging-preview.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US18 last changed it (ddf3cecd)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/web/src/components/ImageMore.test.tsx
        status: new
        disposition: add
        assertion: "READY and PAIRED: More after Image tools, aria-expanded false, no region More, Nudge, Imaging solve or Tracking from the subs; pressed: region More holding Nudge (Arrows follow imaging_camera), Imaging solve, Tracking from the subs in order; pressed again: no region More"
        decision: "spec.md:US3-S1"
      - path: crates/finder/web/src/components/ImageMore.test.tsx
        status: new
        disposition: add
        assertion: "state off with PAIRED: after The scope node is not connected. and More pressed, region More holds Nudge and no Imaging solve"
        decision: "spec.md:US3-S2"
      - path: crates/finder/web/src/components/ImagingSolveBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "presses More first; Imaging solve after Imaging frame as it was"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/NudgeBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "US5-S4 presses More in both renders; Nudge after Imaging frame with imaging_camera, and Nudge while not ready, as they were"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/SteeringBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "presses More first; Tracking from the subs after Stack and the two reads as they were"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "no Focus region and no button Focus in the list Image tools without a focus object, after waiting for region Imaging frame (was: Imaging solve)"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/e2e/nudge.spec.ts
        status: existing
        disposition: replace
        assertion: "US5-S8 presses More (exact) before the region Nudge; imaging_camera as it was"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/e2e/solve-centre.spec.ts
        status: existing
        disposition: replace
        assertion: "takeAndSolve opens More (exact) while closed before the region Imaging solve; the solve and centre checks as they were"
        decision: "spec.md:US3-S3"
    preserved_behavior:
      - "NudgeBlock, ImagingSolveBlock and SteeringBlock render as today, with today's props, as US1 placed them in ImageMore; US3 writes no line of ImagingPage.tsx"
    checks:
      development:
        - "npm test -- ImageMore ImagingSolveBlock NudgeBlock SteeringBlock FocusBlock"
        - "npx playwright test --project=simulate e2e/nudge.spec.ts e2e/solve-centre.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImageMore.tsx
      - crates/finder/web/src/components/ImageMore.test.tsx
      - crates/finder/web/src/components/ImagingSolveBlock.test.tsx
      - crates/finder/web/src/components/NudgeBlock.test.tsx
      - crates/finder/web/src/components/SteeringBlock.test.tsx
      - crates/finder/web/src/components/FocusBlock.test.tsx
      - crates/finder/web/e2e/nudge.spec.ts
      - crates/finder/web/e2e/solve-centre.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ImagingSolveBlock.test.tsx
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US6
        disposition: merge_order
        reason: "070 depends_on_landed 032, whose US6 last changed it (b507edc8)"
      - path: crates/finder/web/src/components/NudgeBlock.test.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US8
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US8 last changed it (219929d2): openNudge at its lines 28-35 and three calls in the guidance block's cases, above 070's lines 137-155"
      - path: crates/finder/web/src/components/SteeringBlock.test.tsx
        other_spec: 040-stack-waits-for-steady
        other_story: US8
        disposition: merge_order
        reason: "070 depends_on_landed 040, whose US8 last changed it (112b3069)"
      - path: crates/finder/web/e2e/nudge.spec.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US8
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US8 last changed it (219929d2): the beforeEach's Nudge toggle at its lines 77-81, above 070's lines 173-178"
      - path: crates/finder/web/e2e/solve-centre.spec.ts
        other_spec: 070-image-holds-the-run-first
        other_story: US2
        disposition: concurrent
        reason: "US3 edits takeAndSolve (lines 75-104) and US2 edits openImaging (lines 59-64), different functions ten unchanged lines apart, no import touched; neither edit can be made in US1, since each presses a control only its own story adds; both declare concurrent_with, and a collision is settled by the free rebase or a rerun"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/web/src/components/ImageTarget.test.tsx
        status: new
        disposition: add
        assertion: "READY and PAIRED: h1 Imaging and Back to console, then region Target M42 with h2 M42 · Great Orion Nebula and region Track (switch checked, status Tracking M42, no readout term), before region Imaging run"
        decision: "spec.md:US4-S1"
      - path: crates/finder/web/src/components/ImageTarget.test.tsx
        status: new
        disposition: add
        assertion: "V_CENTRING and UNTARGETED: region Target M42 with h2 M42 · imaging run"
        decision: "spec.md:US4-S2"
      - path: crates/finder/web/src/components/ImageTarget.test.tsx
        status: new
        disposition: add
        assertion: "READY with UNTARGETED: region No target, h2 No target, switch Track unchecked; with no session: no switch Track"
        decision: "spec.md:US4-S3"
    preserved_behavior:
      - "the heading Imaging and Back to console as 063's tests read them, in US1's ImageHeader; US4 writes no line of ImagingPage.tsx"
      - "TrackControl as 069 leaves it, its readout off (069 US6, FR-012)"
    checks:
      development:
        - "npm test -- ImageTarget ImagingPage TrackControl"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImageHeader.tsx
      - crates/finder/web/src/components/ImageTarget.test.tsx
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US5:
    tests:
      - path: crates/finder/web/src/components/RunStages.test.tsx
        status: new
        disposition: add
        assertion: "READY: 1 s subs · gain 120 · sensor 20.0 °C · keeps every sub after Keep every sub; unchecked: ... · keeps the stack, not each sub"
        decision: "spec.md:US5-S1"
      - path: crates/finder/web/src/components/RunStages.test.tsx
        status: new
        disposition: add
        assertion: "V_CENTRING: status Centring M42: 41.3″ off, correction 2.; list Run stages ✓ GoTo, ✓ Track on, ✓ Focus check · 2.4 px · fine, → Centre M42 · correction 2 (aria-current step), · Stack; V_SLEWING: → GoTo current, the rest ·"
        decision: "spec.md:US5-S2"
      - path: crates/finder/web/src/components/RunStages.test.tsx
        status: new
        disposition: add
        assertion: "V_PAUSED: no Run stages; Stars 3.1 px · best tonight 2.4 px; Check focus again, Go anyway, Stop imaging run in order; region Focus after Stop inside the run region; no Focus in Image tools"
        decision: "spec.md:US5-S3"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "passes with no edit from US5, with or without US2's edit of its page case: one status, alerts in order, no Focus block in its pause views"
        decision: "spec.md:US5-S4"
      - path: crates/finder/web/src/components/RunStages.test.tsx
        status: new
        disposition: add
        assertion: "V_STACKING and PAIRED: in Imaging run after 648 stacked · 12 dropped (not solved 8, soft 4) the terms Tracking 3.2″, Focus 2.5 px, Sensor -10.0 °C; one status Stacking M42: 648 stacked, 12 dropped."
        decision: "spec.md:US5-S5"
    preserved_behavior:
      - "every line ImagingRunBlock prints today, its buttons and their requests"
      - "the ended branch of ImagingRunBlock is US6's and US5 leaves it alone"
    checks:
      development:
        - "npm test -- RunStages ImagingRunBlock ImageRows"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImagingRunBlock.tsx
      - crates/finder/web/src/components/RunStages.test.tsx
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ImagingRunBlock.tsx
        other_spec: 042-imaging-run-page-and-mcp
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 042, whose US9 last changed it (5d8f5353)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/web/src/components/StackPicture.test.tsx
        status: new
        disposition: add
        assertion: "V_STACKING and PAIRED: figure Stack picture after region Target M42 and before region Imaging run, image Stack of 648 subs (src ?n=648, class photo), caption Stack of 648 subs · 54 min 0 s of exposure; no Imaging frame or Preview frames; list Image tools holds Camera & settings and no Centre; region Stack only inside More, with no image"
        decision: "spec.md:US6-S1"
      - path: crates/finder/web/src/components/StackPicture.test.tsx
        status: new
        disposition: add
        assertion: "V_STACKING at night, fake timers: Hold to see colour in the figure aria-pressed false and class photo; pressed down: true, no photo; after 10 s photo again"
        decision: "spec.md:US6-S2"
      - path: crates/finder/web/src/components/StackPicture.test.tsx
        status: new
        disposition: add
        assertion: "V_STACKED: region Stack with status beginning Stack 2026-01-16T03-00-00Z: 1396 subs stacked and no image; figure after it with image Stack of 1396 subs"
        decision: "spec.md:US6-S3"
      - path: crates/finder/web/e2e/stack.spec.ts
        status: existing
        disposition: replace
        assertion: "the picture and Hold to see colour found in the figure Stack picture (were: in region Stack); start, stop, status and night as they were"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/e2e/stack-count.spec.ts
        status: existing
        disposition: replace
        assertion: "the picture found in the figure Stack picture (was: in region Stack); the count, its end and night as they were"
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/src/components/StackBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "StackBlock rendered alone with picture and saves at their defaults: today's picture, hold and lines"
        decision: "spec.md:FR-011"
      - path: crates/finder/web/src/components/RunDone.test.tsx
        status: new
        disposition: add
        assertion: "V_ENDED and PAIRED: in Imaging run the ended status, 44 dropped: not solved 30, soft 14, Subs were not kept., Save picture (preview.jpg, download <id>.jpg), Save stack (FITS) (stack.fits, download <id>.fits); figure after the region; no Save picture in region Stack"
        decision: "spec.md:US6-S5"
      - path: crates/finder/web/src/components/RunDone.test.tsx
        status: new
        disposition: add
        assertion: "keep_subs true: Every sub is kept in runs/2026-01-16T02-00-00Z-M42/subs.; files without fits: Save picture only; no stack: neither link"
        decision: "spec.md:US6-S6"
      - path: crates/finder/web/src/components/RunDone.test.tsx
        status: new
        disposition: add
        assertion: "V_STACKED: region Stack holds Save picture (2026-01-16T03-00-00Z.jpg) and Save stack (FITS) (2026-01-16T03-00-00Z.fits)"
        decision: "spec.md:US6-S7"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "its ended runs: one status and today's lines; its views carry no stack, so no save shows"
        decision: "spec.md:FR-016"
    preserved_behavior:
      - "StackBlock's default picture and hold; useColourHold's 10 s"
      - "today's ended lines and Track note, word for word"
      - "the ready and active branches of ImagingRunBlock are US5's and US6 leaves them alone"
    checks:
      development:
        - "npm test -- StackPicture RunDone StackBlock StackCount ImagingRunBlock ImageRows ImageMore ImageTarget"
        - "npx playwright test --project=simulate e2e/stack.spec.ts e2e/stack-count.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/StackPicture.tsx
      - crates/finder/web/src/components/StackSaves.tsx
      - crates/finder/web/src/components/StackBlock.tsx
      - crates/finder/web/src/components/ImagingRunBlock.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/components/StackPicture.test.tsx
      - crates/finder/web/src/components/RunDone.test.tsx
      - crates/finder/web/e2e/stack.spec.ts
      - crates/finder/web/e2e/stack-count.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/StackBlock.tsx
        other_spec: 059-stack-stops-at-a-count
        other_story: US3
        disposition: merge_order
        reason: "070 depends_on_landed 059, whose US3 last changed it (959c5c86)"
      - path: crates/finder/web/e2e/stack.spec.ts
        other_spec: 035-live-stack
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 035, whose US9 last changed it (6e506ec6)"
      - path: crates/finder/web/e2e/stack-count.spec.ts
        other_spec: 059-stack-stops-at-a-count
        other_story: US3
        disposition: merge_order
        reason: "070 depends_on_landed 059, whose US3 last changed it (959c5c86)"
    open_questions: []
  US9:
    tests:
      - path: crates/finder/web/src/components/StackZoom.test.tsx
        status: new
        disposition: add
        assertion: "frame box 0,0,400,266: double click at (100,50) gives translate(-200px, -100px) scale(3); again, no transform"
        decision: "spec.md:US9-S1"
      - path: crates/finder/web/src/components/StackZoom.test.tsx
        status: new
        disposition: add
        assertion: "wheel -100 at (0,0): scale(1.25); ten more: scale(4); one +100: scale(3.2), translate 0 0 throughout"
        decision: "spec.md:US9-S2"
      - path: crates/finder/web/src/components/StackZoom.test.tsx
        status: new
        disposition: add
        assertion: "pinch 100 to 200 px about (200,100): translate(-200px, -100px) scale(2); drag (-40,-20): translate(-240px, -120px); drag far: clamped translate(0px, 0px) scale(2)"
        decision: "spec.md:US9-S3"
    preserved_behavior:
      - "the image's src, alt and class, and the hold, as US6 leaves them"
    checks:
      development:
        - "npm test -- StackZoom StackPicture"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/StackPicture.tsx
      - crates/finder/web/src/components/StackZoom.test.tsx
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US10:
    tests:
      - path: crates/finder/web/e2e/image-phone.spec.ts
        status: new
        disposition: add
        assertion: "set in the browser at 390x844 and 412x915: heading Imaging, h2 M42 · Great Orion Nebula and Start imaging run above the page bar; fits"
        decision: "spec.md:US10-S1"
      - path: crates/finder/web/e2e/image-phone.spec.ts
        status: new
        disposition: add
        assertion: "answered V_CENTRING, V_PAUSED, V_STACKING, V_ENDED at both sizes: Run stages and Stop; Check focus again and Go anyway; the figure's image and the count line; Save picture; each above the page bar; fits"
        decision: "spec.md:US10-S2"
      - path: crates/finder/web/e2e/image-phone.spec.ts
        status: new
        disposition: add
        assertion: "answered V_STACKING at 412x915: red by day, red at night, the held figure off red, none after release"
        decision: "spec.md:US10-S3"
      - path: crates/finder/web/e2e/image-wide.spec.ts
        status: new
        disposition: add
        assertion: "set in the browser at 1280x800 and 1440x900: region Imaging frame's left at or right of region Imaging run's right, its top above the viewport's bottom; fits"
        decision: "spec.md:US10-S4"
      - path: crates/finder/web/e2e/image-wide.spec.ts
        status: new
        disposition: add
        assertion: "answered V_STACKING at 1440x900: figure right of Imaging run, its top at or above the region's; fits; red at night"
        decision: "spec.md:US10-S5"
    preserved_behavior:
      - "every other Playwright project and file runs as before"
      - "below 64rem the page is one column in document order, as US10 measures"
    checks:
      development:
        - "npx playwright test --project=simulate e2e/image-phone.spec.ts e2e/image-wide.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/e2e/image.ts
      - crates/finder/web/e2e/image-phone.spec.ts
      - crates/finder/web/e2e/image-wide.spec.ts
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US14:
    tests:
      - path: crates/finder/web/src/components/ImageHere.test.tsx
        status: new
        disposition: add
        assertion: "READY and HERE: region No target with h2 No target · pointing at Orion, region Track with switch checked and status Tracking 05h 36m 12s −03° 36′ 00″ · Orion (069 FR-009's words), no Track here; HERE_M42: region Target M42 with h2 M42 · Great Orion Nebula, the same status, no Recenter button, no Track here"
        decision: "spec.md:US14-S1"
      - path: crates/finder/web/src/components/ImageHere.test.tsx
        status: new
        disposition: add
        assertion: "READY and UNTARGETED: region Stack holds Track here after the Turn Track on first line and before Start stacking, h2 No target; pressed: one POST /api/track with body on true and here true, onChange once; PAIRED, V_STACKING with More open, and PAIRED with no track (a target selected): no Track here"
        decision: "spec.md:US14-S2"
      - path: crates/finder/web/src/components/ImageHere.test.tsx
        status: new
        disposition: add
        assertion: "TrackHere alone, fetch 409 the finder camera has no live solve yet: that alert after the button, the button enabled, onChange not called; mount not connected: no button; fetch never settling: after the press the button disabled, no alert, onChange not called"
        decision: "spec.md:US14-S3"
      - path: crates/finder/web/e2e/image-with-track-here.spec.ts
        status: new
        disposition: add
        assertion: "simulate console aimed with no target at 390x844 and 412x915: Track here in view above the page bar, pressed, the session tracking with track.here; region No target h2 No target · pointing at the session's track.here.constellation.name above the page bar; Track status Tracking <ra_text> <dec_text> · <name> from that read; no Track here; fits; at 412x915 red by day and red at night"
        decision: "spec.md:US14-S4"
      - path: crates/finder/web/src/components/StackBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "StackBlock alone with no track: today's lines, fields and buttons"
        decision: "spec.md:FR-028"
      - path: crates/finder/web/src/components/TrackPush.test.tsx
        status: existing
        disposition: preserve
        assertion: "postTrack(true) still sends the body on true alone"
        decision: "spec.md:FR-028"
    preserved_behavior:
      - "TrackControl.tsx untouched (069's); Observe unchanged"
      - "with Track on, a target selected, no session, the mount not connected or a run active, Image holds no Track here"
      - "US14 builds after US10 has merged; US10's browser files run before US14's (name order, plan.md § Plan traps 17) and pass unchanged"
    checks:
      development:
        - "npm test -- ImageHere StackBlock TrackPush TrackControl ImageTarget StackPicture"
        - "npx playwright test --project=simulate e2e/image-with-track-here.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/TrackHere.tsx
      - crates/finder/web/src/components/StackBlock.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/components/ImageHeader.tsx
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/test/imageHere.ts
      - crates/finder/web/src/components/ImageHere.test.tsx
      - crates/finder/web/e2e/image-with-track-here.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US5
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US5 last changed it (0cbdf3da), adding SessionTrackHere and SessionTrack's here at its lines 395-407, after its US9 (the GoTo and mount types) and US10 (ActivityEntry, getActivity); postTrack is at its line 1227"
    open_questions: []
  US12:
    tests:
      - path: crates/finder/web/src/imageWords.test.ts
        status: new
        disposition: add
        assertion: "DESIGN.md: Imaging page and Imaging run built headings once each; the list Image tools, More, Run stages, Stack picture, Save stack (FITS), Track here, two columns from 64rem; the Focus block sentence kept"
        decision: "spec.md:US12-S1"
      - path: crates/finder/web/src/imageWords.test.ts
        status: new
        disposition: add
        assertion: "design.json: one entry each named Image Rows, Stack Picture, Image More and Imaging run"
        decision: "spec.md:US12-S2"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "042's Imaging run heading and design entry once each (unchanged)"
        decision: "spec.md:FR-022"
      - path: crates/finder/web/e2e/imaging-focus-star.spec.ts
        status: existing
        disposition: preserve
        assertion: "US9-S4: the Focus block sentence and entry words (unchanged)"
        decision: "spec.md:FR-022"
      - path: crates/finder/web/src/nightPicture.test.ts
        status: existing
        disposition: preserve
        assertion: "the night picture's sentence in DESIGN.md (unchanged)"
        decision: "spec.md:FR-022"
      - path: crates/finder/web/src/designFile.test.ts
        status: existing
        disposition: preserve
        assertion: "063 US15-S1's two cases as #534 leaves them (FR-044's five placements, each frame entry once, no description putting a part on Setup), unchanged: 070's new and rewritten entries put no part on Setup"
        decision: "spec.md:FR-022"
    preserved_behavior:
      - "every DESIGN.md sentence and design.json entry 063's frameWords, designPlaces and designFile tests and 069's observeWords test read stays, every design entry outside the eight is unchanged, no description puts a part on Setup, and DESIGN.md gains none of survey view, first-run or frame chip; US12 edits no existing test"
    checks:
      development:
        - "npm test -- imageWords nightPicture ImagingRunBlock frameWords designPlaces designFile"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - DESIGN.md
      - .impeccable/design.json
      - crates/finder/web/src/imageWords.test.ts
    no_write_reason: ""
    shared_writes:
      - path: DESIGN.md
        other_spec: 069-observe-shows-one-target-first
        other_story: US12
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US12 last changed it (d8784098): the Observe, Testing and MCP activity banner sections and the guidance block's, none of the five sections US12 rewrites"
      - path: .impeccable/design.json
        other_spec: 069-observe-shows-one-target-first
        other_story: US12
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US12 last changed it (d8784098): Observe Page, Testing Section and MCP Activity Banner added, Top Bar and Guidance Block rewritten, none of the eight entries US12 adds or rewrites"
    open_questions: []
```
