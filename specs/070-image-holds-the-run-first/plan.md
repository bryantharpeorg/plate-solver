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
reads for the header `No target · pointing at <constellation>` (US14, decision 3 (b)). Twelve
stories in one chain; 070 writes nothing under `crates/` outside `crates/finder/web/`.

## Technical Context

- **Language**: TypeScript with React (the page, `crates/finder/web`), Vite, Vitest,
  Testing Library, Playwright (Chromium); no Rust (072 holds the server's two stories).
- **Gates** (`ergane.yaml` at 7ad66b55): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D
  warnings" cargo doc --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D
  warnings" cargo doc -p finder --no-deps`; `test` = `cargo nextest run --workspace
  --all-targets --all-features --locked`, `cargo test --workspace --locked --doc`, then in
  `crates/finder/web` `npm ci --no-audit --no-fund`, `npm run typecheck`, `npm run
  format:check`, `npm test`, `npm run build`, `git status --porcelain -- dist | (! grep .)`
  and `CI=1 npm run e2e`.
- **Storage**: none new; the page keeps the open row and the zoom in component state only.
- **Constraints**: no npm package or crate added; `package.json`, `package-lock.json`,
  `Cargo.toml`, `Cargo.lock`, `useImaging.ts` and `useColourHold.ts` unchanged; `api.ts`
  gains only US14's `SessionTrack.here` and `postTrack`'s optional `here` (072's fields).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, solving, the run, the stack and every server judgement are untouched; the page changes no server code (the FITS route and Track's `here` are 072's). |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Existing tests change only as owner approvals 3 to 5 give them, each keeping its check after the row's or More's press, or against the figure the picture moved to; none is removed. |
| III. Tests first, independent expectations | Oracles: the fixtures in spec.md's definitions (042's, 035's and 040's field names), today's block words cited by line and the zoom's arithmetic worked in spec.md. No test reads a page constant for an expected value. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `package.json`, `package-lock.json`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, in local sources only: a disclosure, a pinch-zoom and a picture download in the page's dependencies (React, Vite, Tailwind, Testing Library, Playwright). Taken: none (the constitution adds no npm package); the zoom is about 60 lines of pointer arithmetic, the download a plain `<a download>`. |

## Project Structure

```text
crates/finder/web/src/
  components/ImagingPage.tsx        US1 US2 US3 US4 US5 US6 US8 US11 (arranges)
  components/ImageRows.tsx          US1 new (ImageRow, rows' state words); US2
  components/ImagingRunBlock.tsx    US5 US6 US8 (settings line, stages, pause, numbers, done)
  components/StackPicture.tsx       US6 new (figure, hold); US9 (zoom)
  components/StackSaves.tsx         US8 new (the two links)
  components/StackBlock.tsx         US6 (picture prop), US8 (saves prop), US14 (track prop)
  components/TrackHere.tsx          US14 new (Track here)
  api.ts                            US14 (SessionTrack.here, postTrack's here)
  test/image.ts                     US1 new (the Image rig); later stories add exports
  test/imageViews.ts                US1 new (views, sessions); US4 US5 US6 US8 US14 add exports
  components/*.test.tsx             new files per story (Refinement Record)
  imageWords.test.ts                US12 new
crates/finder/web/e2e/
  image.ts                          US10 new (answerImaging, setInBrowser, aboveBar); US11
  image-phone.spec.ts               US10 new
  image-wide.spec.ts                US11 new
crates/finder/web/playwright.config.ts   US10 (approval 1)
crates/finder/web/e2e/image-with-track-here.spec.ts   US14 new (sorts after image-wide)
DESIGN.md, .impeccable/design.json       US12
crates/finder/web/dist                   every page story
```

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
- `ImagingRunBlock({ view, refresh })` keeps its props. It gains, in its own file: the
  settings line (FR-007), `RunStages` (FR-008), the pause's `Stars` line and `FocusBlock`
  last (FR-009), the numbers' `dl` (FR-013), the done lines and `StackSaves` (FR-016,
  FR-017). Nothing new in it has a role of `status` or `alert` (its tests read the one
  status and the alerts in order, `crates/finder/web/src/components/ImagingRunBlock.test.tsx:100`,
  `crates/finder/web/src/components/ImagingRunBlock.test.tsx:415`, `crates/finder/web/src/components/ImagingRunBlock.test.tsx:436`, `crates/finder/web/src/components/ImagingRunBlock.test.tsx:447`).
- `StackPicture({ stack, night })`: `figure` with `aria-label="Stack picture"`; a frame `div`
  (`overflow: hidden`, `touch-action: none`) holding the image; `figcaption`; at night the
  hold button and its line (`useColourHold(night)`). US9 adds the zoom inside the frame.
- `StackSaves({ stack })`: the links of FR-017, or nothing.
- `StackBlock({ view, night, onChange, picture = true, saves = false, track })`: with
  `picture` false no image and no hold; with `saves` true `StackSaves` after its ended lines;
  `track` (a node, default none) drawn after its lines and before its fields (US14).
- `TrackHere({ session, onChange })` (`TrackHere.tsx`, US14): nothing unless the session's
  mount is connected, Track is off (TrackControl's `on`,
  `crates/finder/web/src/components/TrackControl.tsx:17`, negated) and the session holds no
  target (FR-028); else the button `Track here` (`postTrack(true, true)`, 072's request, then
  `onChange`; disabled while pending; a refusal's
  message as `role="alert"` after it, as TrackControl shows its own). It imports nothing
  from TrackControl (069 writes that file).

### ImagingPage's order

While the imaging view is ready and no run is active: header; `Target` (from US14, its
heading `No target · pointing at <name>` while Track holds here with no target); the run's
block; `Imaging frame`; `PreviewBlock`; `StackBlock` (from US14, with `track` = `TrackHere`
while a session is given); the figure (when the stack has a preview);
`Image tools`; `More`. While a run is active: header; `Target`; the figure; the run's block;
`Image tools` (no Centre; no Focus in a pause); `More` (with `StackBlock`). While the run
has ended (retained): header; `Target`; the run's block; the figure; `Imaging frame`;
`PreviewBlock`; `StackBlock` (no saves); `Image tools`; `More`. Not ready: header; `Target`;
a retained run's block; today's line or alert; `More` (Nudge alone).

### The server's half (072)

072 (carved from this spec's US7 and US13, landed before 070) serves
`GET /api/imaging/stack/stack.fits` (its FR-001) and takes `POST /api/track`
`{"on":true,"here":true}` (its FR-003), giving the session's `track` the place target (`id`
`here`, its FR-004) and, in its US3, `track.here` (`ra_deg`, `dec_deg`, `ra_text`,
`dec_text`, `constellation` `{abbr, name}`: the place Track holds, with the solve's own
coordinate text, its FR-007). 070 reads them by name only: `StackSaves`'s `Save stack (FITS)` links to
the route, `TrackHere` sends the request, and the header reads `track.here`.

### Playwright (US10, US11)

`e2e/image.ts`: `setInBrowser(page, request)` (the `PUT` and the load), `answerImaging(page,
view)` (the two routes of spec.md's "Answered V"), `aboveBar(page, locator)` (the box's
bottom against the navigation `Pages`' top) and the views imported from
`src/test/imageViews.ts`; `offRed` and `enableNight` imported from 063's `e2e/frame.ts`
(063 US19).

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

Read at `main` 7ad66b55: `crates/finder/web/src/components/ImagingPage.tsx`,
`ImagingRunBlock.tsx`, `StackBlock.tsx`, `CentreBlock.tsx`, `TrackControl.tsx`, the block
signatures of `FocusBlock`, `CalibrationBlock`, `SteeringBlock`, `ImagingSolveBlock`,
`PreviewBlock`, `NudgeBlock`; `api.ts` (the imaging view's types); every test that renders
`ImagingPage` or opens `/imaging` (§ Test impact); `playwright.config.ts`; `DESIGN.md`'s
imaging sections; `crates/finder/src/imaging/routes.rs`, `crates/finder/src/imaging/stack/service.rs:340-470`,
`crates/finder/src/session.rs:1041-1063`, `crates/finder/README.md:476-478`,
`crates/finder/tests/console/stack_console.rs:186-240`. For decision 3 (b) (the fold of
2026-12-04): `crates/finder/src/api.rs:20-48`, `crates/finder/src/api.rs:1040-1135`,
`crates/finder/src/api.rs:1309-1363`, `crates/finder/src/session.rs:96-270`,
`crates/finder/src/session.rs:1021-1449`, `crates/finder/src/tracking.rs:81-98`,
`crates/finder/src/tracking.rs:351-479`, `crates/finder/src/targets.rs:39-119`,
`crates/finder/src/catalog.rs:15-83`, `crates/finder/src/constellation.rs:73-81`,
`crates/finder/src/pushto.rs:100-209`, `crates/finder/src/mcp/tools.rs:841-869`
(`set_tracking`), `crates/finder/src/imaging/run/console.rs:121-300`,
`crates/finder/README.md:452`, `crates/finder/README.md:558-571`,
`crates/finder/tests/support/goto.rs`, `crates/finder/tests/support/live.rs:90-108`,
`crates/finder/tests/motion/tracking/push.rs`, `crates/finder/tests/motion/tracking/routes.rs`,
`crates/finder/web/src/components/TrackControl.tsx`,
`crates/finder/web/src/components/TrackPush.test.tsx`,
`crates/finder/web/src/components/StackBlock.tsx`, `crates/finder/web/e2e/tracking.spec.ts`,
`.specify/memory/constitution.md`, `docs/adr/` and `GLOSSARY.md` (no page and MCP parity
rule), and 069's FR-009, FR-012, FR-015 to FR-017. (The server reads behind US7 and US13 are
072's now, re-read there at 65ab1e74.)
063's trio as flipped (FR-009 to FR-015, FR-039 to FR-042, the page rig, approvals 1 and 6)
and 069's reviewed draft (FR-004 to FR-034, approvals 1, 9; US10). The boards' text. Not
run: no build, no test, no browser; the first-screen heights in § Plan traps 5 are worked
from the classes, not measured.

## Shapes that existing tests pin (lesson 1)

Every query an earlier test makes on Image, and the story that could break it:

- **Today's block tests** render a block alone (`ImagingRunBlock`, `StackBlock`,
  `FocusBlock`, `CalibrationBlock`, `CentreBlock`, `SteeringBlock`, `ImagingSolveBlock`,
  `PreviewBlock`, `NudgeBlock`, `StackCount`): no 070 change to a block alters what they
  read. `crates/finder/web/src/components/ImagingRunBlock.test.tsx` reads `getByRole("status")` alone (`crates/finder/web/src/components/ImagingRunBlock.test.tsx:100`) and the alerts
  in order (`crates/finder/web/src/components/ImagingRunBlock.test.tsx:415`, `crates/finder/web/src/components/ImagingRunBlock.test.tsx:436`, `crates/finder/web/src/components/ImagingRunBlock.test.tsx:447`): US5, US6 and US8 add no status or alert; its pause views
  carry no `focus`, so FR-009's Focus block renders nothing there
  (`crates/finder/web/src/components/FocusBlock.test.tsx:140-148`'s rule). `StackBlock.test.tsx`
  renders with `picture` and `saves` at their defaults.
- **Page placement tests** (each in owner approvals 3 to 5): the region named, its order
  against `Imaging frame`, `Imaging solve`, `Calibration`, `Stack`, `Camera`. US1 rewrites
  each order check against a part whose place no later 070 story moves while no run is
  active (`Imaging frame`, the list `Image tools`, the row buttons), so US3's move of the
  imaging solve and US6's moves while a run is active break none of US1's edits; the one
  check US3 then breaks (`crates/finder/web/src/components/FocusBlock.test.tsx:140-148`, which waits for `Imaging solve`) is
  US3's own edit.
- **070's own scenarios**: US1-S1 and US1-S3 read the list's first buttons, not its count, so
  US2's fourth row breaks neither; US3-S1's order in More has no run, so US6's Stack in More
  breaks it not; US5-S2 reads the one status, which US6's and US8's lines leave alone;
  US6-S1's image keeps `src` and `class` under US9's zoom (a `style` only); US6-S3's Stack
  region gains US8's links, which it does not count; US10 measures below 64rem, US11 above.
- **063's**: the heading `Imaging` and `Back to console` (063 US2-S3 to US2-S5, US9-S2,
  US13-S4, US18) stay (decision 1 (a)); Image's header is inside `main`, so it is no `banner`
  and `getAllByRole("banner")[0]` stays the top bar
  (`crates/finder/web/src/components/ImagingPage.test.tsx:139`); the button `More` is
  Image's alone (Start's `More` shows only on Start's body, which no Image render shows at
  once); 063's `openImaging` `exact: true` (063 US18) is the "from" of US2's edit.
- **069's**: US10-S2's heading `Imaging` and region `MCP activity` stay; its Observe tests read
  `/`; its edits of `crates/finder/web/src/components/NudgeBlock.test.tsx:59-121` and
  `crates/finder/web/e2e/nudge.spec.ts:72-79` are not 070's
  lines (070 edits `crates/finder/web/src/components/NudgeBlock.test.tsx:125-143` and `crates/finder/web/e2e/nudge.spec.ts:168-173`, the Image tests); `TrackControl`'s `readout`
  prop is read, not written.
- **No 070 story adds a match to a 063 or 069 query**: its new names are `Target <name>` and
  `No target` (069's `Target <name>` is on Observe, never rendered with Image), `Image
  tools`, `Run stages`, `Stack picture`, `More` (on Image only), `Save picture`, `Save stack
  (FITS)`, `Track here` and `No target · pointing at <name>` (US14); Track's region `Track`
  on Image is 069's control, and no 063 or 069 test renders Image and queries `Track`.
  `Track here` is a button (Testing Library's `name` matches whole; no Playwright test on
  `/imaging` asks for a button `Track`), and it adds no status: its one alert shows only
  after a refused press. The 063 tests that open `/imaging` (`FreshTab.test.tsx`,
  `PageBar.test.tsx`, `PageFirstRead.test.tsx`, `PagePaths.test.tsx` and
  `crates/finder/web/src/components/ImagingPage.test.tsx:134-166`, read on `main` 5e1bf45c) count fetches, page-bar links and
  banners, never Image's buttons; `TrackHere` fetches nothing until pressed.
- **072 against these tests**: 072 changes no page file; the session's JSON gains
  `track.here` only on a here run, which no page fixture holds.
  `crates/finder/web/src/components/TrackPush.test.tsx:70` and
  `crates/finder/web/src/components/TrackPush.test.tsx:85` read `postTrack(true)`'s body
  `{"on":true}`, which US14 keeps.
- **US14 against 070's own**: `TrackHere` shows only with a session whose mount is connected,
  Track off and no target selected, and only while no run is active: US1-S1, US3-S1, US4-S1
  and US6-S1 give PAIRED (Track on, a target), US6-S3 and US8-S3 no session, so none sees it;
  US4-S3's UNTARGETED shows it in the region `Stack`, which US4-S3 does not read; US10's and
  US11's browser tests read the run, the figure and the frame, not the Stack block's
  buttons, set the target M42 (no header change), and run before US14's file, which is the
  only 070 file that turns Track on (§ Plan traps 17).

## Moved blocks and their hand-offs (lesson 2)

| Block | Today's caller passes (`ImagingPage.tsx`) | Story that moves it | Given there |
|---|---|---|---|
| `FocusBlock` | `view`, `refresh` (`crates/finder/web/src/components/ImagingPage.tsx:337`) | US1 (row), US5 (pause) | both, in both places |
| `CentreBlock` | `view`, `session`, `onChange` = page `onChange` then `refresh` (`crates/finder/web/src/components/ImagingPage.tsx:329-336`) | US1 | all three |
| `CalibrationBlock` | `calibration={view.calibration}`, `onChange={refresh}`, shown while `view.calibration` (`crates/finder/web/src/components/ImagingPage.tsx:338`) | US1 | both, same condition |
| Camera, Settings | `camera`, `settings`, `status`, the eight drafts, the seed (`crates/finder/web/src/components/ImagingPage.tsx:68-107`), `save`, `settingsAlert`, `sensorLine`, `Field` | US2 | all, kept in `ImagingPage.tsx` |
| `NudgeBlock` | `session`, `onChange`, `first="imaging_camera"`, shown whenever a session is given (`crates/finder/web/src/components/ImagingPage.tsx:325`) | US3 | all three, same condition |
| `ImagingSolveBlock` | `view`, `refresh` (`crates/finder/web/src/components/ImagingPage.tsx:328`) | US3 | both |
| `SteeringBlock` | `view`, `onChange={refresh}` (`crates/finder/web/src/components/ImagingPage.tsx:340`) | US3 | both |
| `StackBlock` | `view`, `night`, `onChange={refresh}` (`crates/finder/web/src/components/ImagingPage.tsx:339`) | US6 (into More while a run is active) | all three, plus `picture={false}`; US8 `saves` |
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
  UNTARGETED a connected mount, no target, Track off. No view but V_STACKING carries a
  `status` other than READY's (20.0 °C, cooler off) or a `steering`.
- The run views hold the run's state as spec.md lists; only V_STACKING, V_ENDED and V_STACKED
  hold a stack, and only V_ENDED a retained ended run.
- The browser's answered views change nothing on the simulate console; its camera, Track and
  target are its own, the target set by the `PUT` of "set in the browser".
- HERE (US14) holds Track on with `here` and a followed push (its `here` the place
  followed); HERE_M42 the same with PAIRED's target M42; UNTARGETED has Track off and no
  target, so `Track here` shows; US14-S2's fourth render (PAIRED with Track off) has a
  target, so it does not. The Image rig answers `POST /api/track` `200` with the view's JSON,
  which `TrackHere` does not read; US14-S3 stubs `fetch` itself for its `409`.
- "Aimed with no target in the browser" (US14-S4) changes the simulate console's target,
  site, finder camera settings, telescope and frames, and leaves an ended Track run;
  `image-with-track-here.spec.ts` runs after `image-phone.spec.ts` and `image-wide.spec.ts`,
  and § Plan traps 17 lists what each 070 file leaves for the files after it.

## Test impact (lesson 4)

| File | Story | Edited (breaks without) | Kind | Edit |
|---|---|---|---|---|
| `crates/finder/web/src/components/FocusBlock.test.tsx` | US1, US3 | 2 cases (2) | unit | `crates/finder/web/src/components/FocusBlock.test.tsx:118-138` press the row (US1); `crates/finder/web/src/components/FocusBlock.test.tsx:140-148` wait for `Imaging frame` (US3) |
| `crates/finder/web/src/components/CentreBlock.test.tsx` | US1 | 1 (1) | unit | `crates/finder/web/src/components/CentreBlock.test.tsx:163-173` press the row |
| `crates/finder/web/src/components/CalibrationBlock.test.tsx` | US1 | 2 (2) | unit | `crates/finder/web/src/components/CalibrationBlock.test.tsx:157-169` and `crates/finder/web/src/components/CalibrationBlock.test.tsx:401-441` press the row |
| `crates/finder/web/src/components/StackBlock.test.tsx` | US1 | 1 (1) | unit | `crates/finder/web/src/components/StackBlock.test.tsx:368-379` before `Image tools` |
| `crates/finder/web/src/components/ImagingPage.test.tsx` | US2 | 10 (10) | unit | `openCamera` in the cases from `crates/finder/web/src/components/ImagingPage.test.tsx:199` to `crates/finder/web/src/components/ImagingPage.test.tsx:301`, and `crates/finder/web/src/components/ImagingPage.test.tsx:505`, `crates/finder/web/src/components/ImagingPage.test.tsx:527`, `crates/finder/web/src/components/ImagingPage.test.tsx:546` |
| `crates/finder/web/src/components/ImagingRunBlock.test.tsx` | US2 | 1 (1) | unit | `crates/finder/web/src/components/ImagingRunBlock.test.tsx:342-361` before `Image tools` |
| `crates/finder/web/src/components/ImagingSolveBlock.test.tsx` | US3 | 1 (1) | unit | `crates/finder/web/src/components/ImagingSolveBlock.test.tsx:220-259` press `More` |
| `crates/finder/web/src/components/NudgeBlock.test.tsx` | US3 | 1 (1) | unit | `crates/finder/web/src/components/NudgeBlock.test.tsx:125-143` press `More` in both renders |
| `crates/finder/web/src/components/SteeringBlock.test.tsx` | US3 | 1 (1) | unit | `crates/finder/web/src/components/SteeringBlock.test.tsx:252-261` press `More` |
| `crates/finder/web/e2e/imaging-focus-star.spec.ts` | US1 | 1 declaration (1) | e2e | `crates/finder/web/e2e/imaging-focus-star.spec.ts:33` press `Focus` |
| `crates/finder/web/e2e/solve-centre.spec.ts` | US1, US2, US3 | 2 (2) | e2e | `crates/finder/web/e2e/solve-centre.spec.ts:151` and `crates/finder/web/e2e/solve-centre.spec.ts:190` press `Centre` (US1); `openImaging` at `crates/finder/web/e2e/solve-centre.spec.ts:59-64` (US2); `takeAndSolve` at `crates/finder/web/e2e/solve-centre.spec.ts:75-104` opens `More` (US3) |
| `crates/finder/web/e2e/imaging.spec.ts` | US2 | 2 (2) | e2e | `openImaging` at `crates/finder/web/e2e/imaging.spec.ts:34-38`; `crates/finder/web/e2e/imaging.spec.ts:51-52` |
| `crates/finder/web/e2e/imaging-preview.spec.ts` | US2 | 2 (2) | e2e | `openImaging` at `crates/finder/web/e2e/imaging-preview.spec.ts:34-38`; `crates/finder/web/e2e/imaging-preview.spec.ts:59-61` and `crates/finder/web/e2e/imaging-preview.spec.ts:131-133` |
| `crates/finder/web/e2e/nudge.spec.ts` | US3 | 1 (1) | e2e | `crates/finder/web/e2e/nudge.spec.ts:168-173` press `More` |
| `crates/finder/web/e2e/stack.spec.ts` | US6 | 1 (1) | e2e | `crates/finder/web/e2e/stack.spec.ts:33` and `crates/finder/web/e2e/stack.spec.ts:43` the figure |
| `crates/finder/web/e2e/stack-count.spec.ts` | US6 | 1 (1) | e2e | `crates/finder/web/e2e/stack-count.spec.ts:42` the figure |

**Counts.** Existing unit cases edited: 20 in 9 files (FocusBlock 2, CentreBlock 1,
CalibrationBlock 2, StackBlock 1, ImagingPage 10, ImagingRunBlock 1, ImagingSolveBlock 1,
NudgeBlock 1, SteeringBlock 1); existing e2e declarations edited: 10 in 7 files
(imaging-focus-star 1, solve-centre 2, imaging 2, imaging-preview 2, nudge 1, stack 1,
stack-count 1); each fails without its edit (its region is closed behind a row or More, or
its picture is in the figure). Removed: 0. New: 26 unit cases in 10 files (ImageRows 3,
ImageCamera 1, ImageMore 2, ImageTarget 3, RunStages 3, StackPicture 3, RunDone 3, StackZoom
3, ImageHere 3, imageWords 2) and 6 e2e declarations in 3 files (image-phone 3, image-wide 2,
image-with-track-here 1). Rust tests: none edited, none new (the 8 new Rust tests in 2 files
that 3619f0df gave US7 and US13 are 072's). US14 edits no existing test and breaks none
(§ Shapes); the 30 edited cases and declarations are the draft's. Where 063 edits a file 070 edits again
(063 US9 and US2 at `crates/finder/web/src/components/ImagingPage.test.tsx:134-166`, which 070 does not touch; 063 US18
at `crates/finder/web/e2e/imaging.spec.ts:37` and `crates/finder/web/e2e/imaging-preview.spec.ts:37`, which 070
rewrites), and 069 (069 US17 at `crates/finder/web/src/components/NudgeBlock.test.tsx:59-121` and
`crates/finder/web/e2e/nudge.spec.ts:72-79`, which 070
does not touch), the "from" is their text.

## User Story notes

- **US1**: the rows after the Stack region; Centre, Focus and Calibration leave their old
  places. The rig and the first views.
- **US2**: the Camera and Settings sections move behind the last row, unchanged inside.
- **US3**: `More` last; Nudge shows in it whether or not the view is ready.
- **US4**: the header on one row; `Target <name>`; `TrackControl` with `readout={false}`.
- **US5**: `ImagingRunBlock` alone, plus the Focus row's pause rule in the page.
- **US6**: `StackPicture`, the run-active rules, the numbers, `StackBlock`'s `picture`.
- **US8**: the done lines and `StackSaves` in the run's block and the Stack block (the FITS
  link to 072's route).
- **US9**: the zoom inside `StackPicture`.
- **US10**, **US11**: browser tests and the wide grid; the config's glob.
- **US14**: `TrackHere` in the Stack block (no target selected), the header while Track holds
  here, `api.ts`'s two additions (072's fields); a unit file and a browser file
  (`image-with-track-here.spec.ts`, under the glob US10 adds, after `image-wide.spec.ts`).
- **US12**: words, last, so they name `Track here`.

## Verification (every story, before proposing)

- **The factory gates** as § Technical Context lists; every story runs both, and the judge
  sees their results. Every page story rebuilds and commits `dist`.
- **CI in the merge queue** runs every required `ci.yml` job.

## Prerequisites before this spec is flipped to `ready`

1. **The earlier specs have landed**: every spec in `depends_on_landed`. 063 is building
   (11 of 26 landed at 65ab1e74); 069 is a reviewed draft, not flipped
   (`specs/069-draft` at 05b172ad), so the validator reports it missing, which is expected;
   072 (this spec's US7 and US13, carved 2026-12-04) lands first, beside 063.
   Once both have landed, re-anchor: read every `path:line` again, re-run the validator and
   the dry preflight, and keep 063's and 069's stories as the last writers of the files they
   share (§ Refinement Record).
2. **Their shapes as landed**: 063's frame (`Pages`, `--frame-top`), `kind-simulate` with its
   wait, `e2e/frame.ts` (`offRed`, `enableNight`), the edits its approvals 1 and 6 make to
   `ImagingPage.test.tsx`, `imaging.spec.ts` and `imaging-preview.spec.ts`; 069's
   `TrackControl` `readout` prop (069 US15), its Playwright glob (069 approval 1) and its
   edits of `NudgeBlock.test.tsx` and `nudge.spec.ts` (069 US17).
3. **The owner decisions are answered** (spec.md § Owner decisions, 1 to 7): met on
   2026-12-04, six as recommended and 3 as (b), folded as US13 (now 072's US2 and US3) and US14.
4. **A cynical review of this trio, then probe builds from this text alone, after 069
   lands** (the owner's rule of 2026-12-01: 22 KB or more unmeasured, or a new or changed
   number or state rule). Probed, each with its trigger:
   - US5: a new state rule, the run's stage from its state, and the Focus row's pause rule.
   - US6: a new state rule, what hides and where the picture stands while a run is active.
   - US9: a new number rule, the zoom's arithmetic.
   - US10 with US11: new number rules, the first screens and the columns, measured.
   (US13's probe, a new Track state rule, is 072's: done, and built as 072's US2 and US3.)
   Read only: US1 (72 %), US2 (75 %, the nearest the line; its 18 edit hunks are an
   estimate, so a probe would settle it if the seat wants), US3, US4, US8, US12 and US14.
   US14's trigger is declined: it adds two page state rules (FR-028, when `Track here`
   shows; FR-029, the header), the kind that sends US5 and US6 to a probe, but it is
   page-only at about 51 % and each rule is proven by its own Vitest cases (US14-S1 to
   US14-S3), so a probe would measure little the gates do not.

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

1. **The size line.** 39,321 B at 1.35 times a story's raw estimate (29,127 B raw is 100 %);
   split over 81 %, aim at 75 % or less. Estimated at 063's measured rates (page code ×1.4,
   fixtures ×2, a new Vitest file 1.1 KB plus 1.45 KB a scenario, a browser file 0.6 KB plus
   1.5 KB a scenario, an edit of an existing test 650 B a hunk, Rust code ×1.68, Rust tests
   ×1.21, README ×3.1, docs ×1.39; `dist` not counted, as 063's probe measured):
   | Story | Parts (KB raw) | Total | % |
   |---|---|---|---|
   | US1 | rows 4.2, page 1.7, rig 2.1, views 2.4, new test 5.45, 8 hunks 5.2 | 21.1 | 72 |
   | US2 | page 7.0 (the sections moved), state 0.6, new test 2.55, 18 hunks 11.7 | 21.8 | 75 |
   | US3 | page 2.1, new test 4.0, 7 hunks 4.55 | 10.7 | 37 |
   | US4 | page 3.1, views 1.2, new test 5.45 | 9.8 | 34 |
   | US5 | run block 4.9, page 0.3, views 3.2, new test 5.45 | 13.9 | 48 |
   | US6 | figure 3.5, page 3.1, run block 1.4, stack 0.4, views 4.0, new test 5.45, 3 hunks 1.95 | 19.8 | 68 |
   | US8 | run block 2.0, saves 1.1, stack 0.4, page 0.1, views 1.0, new test 5.45 | 10.1 | 35 |
   | US9 | zoom 4.5, new test 5.45 | 10.0 | 34 |
   | US10 | helpers 2.1, browser file 8.1, config 0.65 | 10.9 | 37 |
   | US11 | page 1.7, browser file 3.6 | 5.3 | 18 |
   | US12 | DESIGN.md 4.4 (with `Track here`), design.json 3.5, new test 4.05 | 11.95 | 41 |
   | US14 | TrackHere 2.0, stack's `track` 0.3, page 0.6, api.ts 0.55, views 1.2, new test 6.2 (three scenarios, two more renders), browser file 3.9 (one scenario at two sizes and its aiming) | 14.75 | 51 |
   US7 (33 %) and US13 (measured by 072's probe as its US2, 76.4 %, and US3, 60.7 %) are 072's,
   sized there.
2. **Blocks stay whole.** No story edits inside `FocusBlock`, `CentreBlock`,
   `CalibrationBlock`, `SteeringBlock`, `ImagingSolveBlock`, `NudgeBlock`, `PreviewBlock` or
   `TrackControl` (069 writes it); `StackBlock` gains three optional props only (`picture`,
   `saves`, `track`); `ImagingRunBlock` gains lines that hold no status or alert. Check: `git
   diff` of a story names none of the eight files.
3. **Shared fixture modules.** `crates/finder/web/src/test/image.ts`, `crates/finder/web/src/test/imageViews.ts` and
   `crates/finder/web/e2e/image.ts` are not test files: a story adds exports and changes none already there.
   `imageViews.ts` imports no test library (Playwright imports it). Check: a story's diff of
   them holds only added lines.
4. **One open row, page state.** The open row is `ImagingPage`'s state, kept across the
   one-second reads; a row hidden by a run's state (Centre while a run is active, Focus in
   a pause) closes if open. Check: US1-S2; `crates/finder/web/src/components/ImagingPage.test.tsx:527-544` as edited (the row
   stays open after a failed read).
5. **The phone's first screen** (lesson 5). Worked from the classes at 412 by 915 (about 775 px
   between 063's status bar and page bar; 704 at 390 by 844): header on one row about 64,
   `Target` about 90, the ready run card about 376 (ready: about 590 in all); starting about
   360 (about 570); pause about 380 with no stage list and the Focus block after `Stop` (about
   620); done about 280, the figure after the block (about 500); stacking: the figure about
   240 to 253, then the block's heading, message and count line (about 600 at 390), `Stop
   imaging run` about 780 (below the fold at 390, decision 5 (a)). US10 measures each with
   `aboveBar`; if a stage misses, the probe reports the height, not a changed test.
6. **No status in new lines.** `crates/finder/web/src/components/ImagingRunBlock.test.tsx:100` reads the block's one status
   with `getByRole`; the stages, the `Stars` line, the numbers and the done lines are plain
   text, a list and a `dl`. Check: `getAllByRole("status")` in the run's region is one long.
7. **Locators.** Assert inside each block's own region, row item, the region `More` or the
   figure, by exact name (`exact: true` in Playwright); the row's button is named by
   `aria-labelledby` (its name alone) so `getByRole("button", { name: "Focus", exact: true })`
   within the list finds it and the Focus block's own `Focus` stays inside its region.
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
15. **The name `here`.** The place's `id` is `here` (072 FR-004), so TrackControl (069's, untouched) reads
    `Tracking here` and offers no Recenter (the session's target is never `here`), and the
    pointable check's words read `here is below the minimum altitude`. Check: US14-S1.
16. **Lines 063 has moved.** On `main` 65ab1e74, 063 US9 (c8c3f476) added an import and two
    lines in `serveApp` to `crates/finder/web/src/components/ImagingPage.test.tsx`, so this
    plan's cites of that file sit 1 line lower from line 8 on and 3 lines lower from line 93
    on there (owner approval 3's cases of that file, its lines 199-219 to 546-555, all 3
    lower; the READY view at its lines 30-57 and the rig's answers at 68-76, 1 lower); 063 US17,
    US1 and US9 changed `crates/finder/web/src/api.ts` (`postTrack` sits lower);
    `crates/finder/web/e2e/imaging.spec.ts:51-52` is not moved. Find each by its name; the
    re-anchor after 063 lands rewrites the cites. (The `session.rs` cites were US13's; 072
    reads them at 65ab1e74.)
17. **The simulate server's file order** (review round 1, major 2). The `simulate` project
    runs one worker, so its files run one at a time in name order: `goto`, `image-phone`
    (US10), `image-wide` (US11), `image-with-track-here` (US14), `imaging-focus-star`,
    `imaging-preview`, `imaging`, `mcp`, `nudge`, 069's `observe-*`, `planets`, `simulate`,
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
    `mcp`, `nudge`, 069's `observe-*`, `planets`, `simulate`, `solve-centre`, `tools` and
    `tracking` set their own target, Track and frames (`nudge.spec.ts` already turns Track on
    and off, leaving an ended run, before 069's files). Check: US14's file name sorts after
    `image-wide.spec.ts` and before `imaging-focus-star.spec.ts`; US10's and US11's browser
    tests pass unchanged in US14's gate.

## Risks

- **Double tap on a phone** arrives as `dblclick` in Chromium only while the page itself is
  not zoomable; `touch-action: none` on the frame is set for that, and the field night checks
  it (§ Outside the factory).
- **The FITS on a phone** is large (decision 2); the link downloads it whole (072 reads it
  whole on the console; streaming is a later option there).
- **063's and 069's tests at `/imaging`** were read from their scenarios, not their files; one
  that counts statuses or regions on Image with the paired session would see Track's
  `Tracking M42` (US4). The re-anchor reads them.
- **US2's size** rests on 18 edit hunks at 650 B; a probe settles it.
- **The place's `family`** reads `star` (072 FR-004); `TrackControl` reads `messier ?? id`
  only, so the page shows no family for it.
- **The simulate console's night** for US14-S4: Track needs a sync and the Sun down, as
  `crates/finder/web/e2e/tracking.spec.ts` needs them; the test waits for `model.syncs`.

## Refinement Record

Drafted on 2026-12-04 by the plate-solver operator seat's spec agent against `main` at
7ad66b55; nothing built or run (§ What was read). Writes come from the task text. Shared
writes name, for the first 070 story in chain order that writes an existing file, the spec
story that last wrote it on `main` (read at 7ad66b55) and, in further entries beside it,
063's and 069's last writer of that file in their chains (063 is flipped and building, its
trio on `main`; 069 is a reviewed draft at `specs/069-draft` 05b172ad, not on `main`, so the
validator may refuse its entries until it lands; the re-anchor keeps them). Within the
spec, each story's files written by an earlier one are ordered by `depends_on_merged`;
`src/test/image.ts`, `src/test/imageViews.ts` and `e2e/image.ts` are shared fixture
modules (§ Plan traps 3). Every choice the record rests on is an owner decision or approval
in spec.md: decision 1 (a) for US4; 2 (a) for US8; 3 (b) for US6, US8 and US14 (the Stack
block stays and Track holds here); 4 (a) for what is left out; 5 (a) for US10; 6 (a) for
US5; 7 (a) for US9; approvals 1 to 6, given by the flip, for the edits each names. The owner
answered the decisions on 2026-12-04; the fold added US13 and US14, and the carve of the same
day moved US7 and US13 (the console's two server stories, with their Rust writes and tests)
to 072, which lands first, so no story here writes a file under `crates/` outside
`crates/finder/web/`.

```yaml
version: 1
reviewed_revision: 7ad66b556582943abaddec8d3d8b9dfbe879b9d5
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
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "US8-S1 after pressing the row Focus: region Focus inside the row's item after region Imaging frame (was: after Imaging solve); its words, field and one Focus button as they were"
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/src/components/CentreBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "after pressing the row Centre: region Centre inside its row's item holding Centre M42 (was: after Imaging solve)"
        decision: "spec.md:US1-S4"
      - path: crates/finder/web/src/components/CalibrationBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "after pressing the row Calibration: one region Calibration after region Imaging frame and the row button Focus (was: after the region Focus); US9-S6 presses the row first, its reads and drafts as they were"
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
      - "the Camera, Settings, Imaging frame, preview frames, Stack, Nudge, Imaging solve and tracking-from-the-subs blocks stay where they were until US2 and US3"
    checks:
      development:
        - "npm test -- ImageRows FocusBlock CentreBlock CalibrationBlock StackBlock ImagingPage"
        - "npx playwright test --project=simulate e2e/imaging-focus-star.spec.ts e2e/solve-centre.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImageRows.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/test/image.ts
      - crates/finder/web/src/test/imageViews.ts
      - crates/finder/web/src/components/ImageRows.test.tsx
      - crates/finder/web/src/components/FocusBlock.test.tsx
      - crates/finder/web/src/components/CentreBlock.test.tsx
      - crates/finder/web/src/components/CalibrationBlock.test.tsx
      - crates/finder/web/src/components/StackBlock.test.tsx
      - crates/finder/web/e2e/imaging-focus-star.spec.ts
      - crates/finder/web/e2e/solve-centre.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ImagingPage.tsx
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US10
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US10 last changed ImagingPage.tsx (fa3de532)"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US9 last changed FocusBlock.test.tsx (a7256578)"
      - path: crates/finder/web/src/components/CentreBlock.test.tsx
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US6
        disposition: merge_order
        reason: "070 depends_on_landed 057, whose US6 last changed CentreBlock.test.tsx (2ebfdec6)"
      - path: crates/finder/web/src/components/CalibrationBlock.test.tsx
        other_spec: 034-dark-and-flat-frames
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 034, whose US9 last changed CalibrationBlock.test.tsx (7d659fdc)"
      - path: crates/finder/web/src/components/StackBlock.test.tsx
        other_spec: 035-live-stack
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 035, whose US9 last changed StackBlock.test.tsx (6e506ec6)"
      - path: crates/finder/web/e2e/imaging-focus-star.spec.ts
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US9 last changed imaging-focus-star.spec.ts (a7256578)"
      - path: crates/finder/web/e2e/solve-centre.spec.ts
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US6
        disposition: merge_order
        reason: "070 depends_on_landed 057, whose US6 last changed solve-centre.spec.ts (2ebfdec6)"
      - path: crates/finder/web/dist
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US10
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US10 last rebuilt dist (fa3de532); 063's and 069's last writers are the next entries"
      - path: crates/finder/web/dist
        other_spec: 063-console-pages-share-a-frame
        other_story: US24
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US24 rebuilds dist last"
      - path: crates/finder/web/dist
        other_spec: 069-observe-shows-one-target-first
        other_story: US11
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US11 rebuilds dist last (its US12 changes no source)"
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
        assertion: "the camera and settings cases, the reads case and the draft case press Camera & settings after the first read (openCamera); every check as it was, the row open after a failed read"
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "US9-S6: region Imaging run before the list Image tools (was: before region Camera); the run's status and the ended and empty renders as they were"
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/e2e/imaging.spec.ts
        status: existing
        disposition: replace
        assertion: "openImaging waits for the button Camera & settings described simulated imaging camera...; the first test presses it before the exposure; frames, the Image link and night as they were"
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/e2e/imaging-preview.spec.ts
        status: existing
        disposition: replace
        assertion: "openImaging as imaging.spec; both tests press Camera & settings before the region Settings; frames, crops and night as they were"
        decision: "spec.md:US2-S2"
    preserved_behavior:
      - "the Camera and Settings sections' words, fields, key order, seed and alert are today's (ImagingPage.tsx:188-263)"
      - "ImagingPage.test.tsx:134-166 as 063 edits them is not touched"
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
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US10
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US10 last changed ImagingPage.test.tsx (fa3de532); 063's last writer is the next entry"
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US2
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US2 writes ImagingPage.test.tsx last of its US9 and US2"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        other_spec: 042-imaging-run-page-and-mcp
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 042, whose US9 last changed ImagingRunBlock.test.tsx (5d8f5353)"
      - path: crates/finder/web/e2e/imaging.spec.ts
        other_spec: 031-imaging-frames-on-console
        other_story: US7
        disposition: merge_order
        reason: "070 depends_on_landed 031, whose US7 last changed imaging.spec.ts (11e9f60f); 063's last writer is the next entry"
      - path: crates/finder/web/e2e/imaging.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US2
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US2 writes imaging.spec.ts last of its US18 and US2"
      - path: crates/finder/web/e2e/imaging-preview.spec.ts
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US10
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US10 last changed imaging-preview.spec.ts (fa3de532); 063's last writer is the next entry"
      - path: crates/finder/web/e2e/imaging-preview.spec.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US18
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US18 writes imaging-preview.spec.ts, its one writer of it"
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
        assertion: "no Focus region without a focus object, after waiting for region Imaging frame (was: Imaging solve)"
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
      - "NudgeBlock, ImagingSolveBlock and SteeringBlock render as today, with today's props"
    checks:
      development:
        - "npm test -- ImageMore ImagingSolveBlock NudgeBlock SteeringBlock FocusBlock"
        - "npx playwright test --project=simulate e2e/nudge.spec.ts e2e/solve-centre.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/components/ImageMore.test.tsx
      - crates/finder/web/src/components/ImagingSolveBlock.test.tsx
      - crates/finder/web/src/components/NudgeBlock.test.tsx
      - crates/finder/web/src/components/SteeringBlock.test.tsx
      - crates/finder/web/src/components/FocusBlock.test.tsx
      - crates/finder/web/e2e/nudge.spec.ts
      - crates/finder/web/e2e/solve-centre.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ImagingSolveBlock.test.tsx
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US6
        disposition: merge_order
        reason: "070 depends_on_landed 032, whose US6 last changed ImagingSolveBlock.test.tsx (b507edc8)"
      - path: crates/finder/web/src/components/NudgeBlock.test.tsx
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "070 depends_on_landed 055, whose US5 last changed NudgeBlock.test.tsx (936b140d); 069's last writer is the next entry"
      - path: crates/finder/web/src/components/NudgeBlock.test.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US17
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US17 edits NudgeBlock.test.tsx:59-121"
      - path: crates/finder/web/src/components/SteeringBlock.test.tsx
        other_spec: 040-stack-waits-for-steady
        other_story: US8
        disposition: merge_order
        reason: "070 depends_on_landed 040, whose US8 last changed SteeringBlock.test.tsx (112b3069)"
      - path: crates/finder/web/e2e/nudge.spec.ts
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US5
        disposition: merge_order
        reason: "070 depends_on_landed 055, whose US5 last changed nudge.spec.ts (936b140d); 069's last writer is the next entry"
      - path: crates/finder/web/e2e/nudge.spec.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US17
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US17 edits nudge.spec.ts:72-79"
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
      - "the heading Imaging and Back to console as 063's tests read them"
    checks:
      development:
        - "npm test -- ImageTarget ImagingPage TrackControl"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/test/imageViews.ts
      - crates/finder/web/src/components/ImageTarget.test.tsx
      - crates/finder/web/dist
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
        assertion: "passes as US2 leaves it: one status, alerts in order, no Focus block in its pause views"
        decision: "spec.md:US5-S4"
    preserved_behavior:
      - "every line ImagingRunBlock prints today, its buttons and their requests"
    checks:
      development:
        - "npm test -- RunStages ImagingRunBlock ImageRows"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImagingRunBlock.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/test/imageViews.ts
      - crates/finder/web/src/components/RunStages.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/ImagingRunBlock.tsx
        other_spec: 042-imaging-run-page-and-mcp
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 042, whose US9 last changed ImagingRunBlock.tsx (5d8f5353)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/web/src/components/StackPicture.test.tsx
        status: new
        disposition: add
        assertion: "V_STACKING and PAIRED: figure Stack picture before region Imaging run, image Stack of 648 subs (src ?n=648, class photo), caption Stack of 648 subs · 54 min 0 s of exposure; terms Tracking 3.2″, Focus 2.5 px, Sensor -10.0 °C; no Imaging frame, Preview frames or Centre row; region Stack only inside More, with no image"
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
    preserved_behavior:
      - "StackBlock's default picture and hold; useColourHold's 10 s"
    checks:
      development:
        - "npm test -- StackPicture StackBlock StackCount ImagingRunBlock ImageRows ImageMore"
        - "npx playwright test --project=simulate e2e/stack.spec.ts e2e/stack-count.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/StackPicture.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/components/ImagingRunBlock.tsx
      - crates/finder/web/src/components/StackBlock.tsx
      - crates/finder/web/src/test/imageViews.ts
      - crates/finder/web/src/components/StackPicture.test.tsx
      - crates/finder/web/e2e/stack.spec.ts
      - crates/finder/web/e2e/stack-count.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/StackBlock.tsx
        other_spec: 059-stack-stops-at-a-count
        other_story: US3
        disposition: merge_order
        reason: "070 depends_on_landed 059, whose US3 last changed StackBlock.tsx (959c5c86)"
      - path: crates/finder/web/e2e/stack.spec.ts
        other_spec: 035-live-stack
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 035, whose US9 last changed stack.spec.ts (6e506ec6)"
      - path: crates/finder/web/e2e/stack-count.spec.ts
        other_spec: 059-stack-stops-at-a-count
        other_story: US3
        disposition: merge_order
        reason: "070 depends_on_landed 059, whose US3 last changed stack-count.spec.ts (959c5c86)"
    open_questions: []
  US8:
    tests:
      - path: crates/finder/web/src/components/RunDone.test.tsx
        status: new
        disposition: add
        assertion: "V_ENDED and PAIRED: in Imaging run the ended status, 44 dropped: not solved 30, soft 14, Subs were not kept., Save picture (preview.jpg, download <id>.jpg), Save stack (FITS) (stack.fits, download <id>.fits); figure after the region; no Save picture in region Stack"
        decision: "spec.md:US8-S1"
      - path: crates/finder/web/src/components/RunDone.test.tsx
        status: new
        disposition: add
        assertion: "keep_subs true: Every sub is kept in runs/2026-01-16T02-00-00Z-M42/subs.; files without fits: Save picture only; no stack: neither link"
        decision: "spec.md:US8-S2"
      - path: crates/finder/web/src/components/RunDone.test.tsx
        status: new
        disposition: add
        assertion: "V_STACKED: region Stack holds Save picture (2026-01-16T03-00-00Z.jpg) and Save stack (FITS) (2026-01-16T03-00-00Z.fits)"
        decision: "spec.md:US8-S3"
      - path: crates/finder/web/src/components/ImagingRunBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "its ended runs: one status and today's lines; its views carry no stack, so no save shows"
        decision: "spec.md:FR-016"
    preserved_behavior:
      - "today's ended lines and Track note, word for word"
    checks:
      development:
        - "npm test -- RunDone ImagingRunBlock StackBlock StackCount StackPicture"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImagingRunBlock.tsx
      - crates/finder/web/src/components/StackSaves.tsx
      - crates/finder/web/src/components/StackBlock.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/test/imageViews.ts
      - crates/finder/web/src/components/RunDone.test.tsx
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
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
      - crates/finder/web/dist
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
    preserved_behavior:
      - "every other Playwright project and file runs as before"
    checks:
      development:
        - "npx playwright test --project=simulate e2e/image-phone.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/e2e/image.ts
      - crates/finder/web/e2e/image-phone.spec.ts
      - crates/finder/web/playwright.config.ts
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/playwright.config.ts
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US9 last changed playwright.config.ts (a7256578); 063's and 069's last writers are the next entries"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US19
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US19 writes playwright.config.ts last of its US17 and US19"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US11
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US11 writes playwright.config.ts (approval 1)"
    open_questions: []
  US11:
    tests:
      - path: crates/finder/web/e2e/image-wide.spec.ts
        status: new
        disposition: add
        assertion: "set in the browser at 1280x800 and 1440x900: region Imaging frame's left at or right of region Imaging run's right, its top above the viewport's bottom; fits"
        decision: "spec.md:US11-S1"
      - path: crates/finder/web/e2e/image-wide.spec.ts
        status: new
        disposition: add
        assertion: "answered V_STACKING at 1440x900: figure right of Imaging run, its top at or above the region's; fits; red at night"
        decision: "spec.md:US11-S2"
    preserved_behavior:
      - "below 64rem the page is one column in document order, as US10 measures"
    checks:
      development:
        - "npx playwright test --project=simulate e2e/image-wide.spec.ts e2e/image-phone.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/e2e/image.ts
      - crates/finder/web/e2e/image-wide.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes: []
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
    preserved_behavior:
      - "every DESIGN.md sentence and design.json entry 063's frameWords, designPlaces and designFile tests and 069's observeWords test read stays"
    checks:
      development:
        - "npm test -- imageWords nightPicture ImagingRunBlock"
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
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US9 last changed DESIGN.md (a7256578); 063's and 069's last writers are the next entries"
      - path: DESIGN.md
        other_spec: 063-console-pages-share-a-frame
        other_story: US25
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US25 writes DESIGN.md last of its US8 and US25"
      - path: DESIGN.md
        other_spec: 069-observe-shows-one-target-first
        other_story: US12
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US12 writes DESIGN.md"
      - path: .impeccable/design.json
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US9 last changed design.json (a7256578); 063's and 069's last writers are the next entries"
      - path: .impeccable/design.json
        other_spec: 063-console-pages-share-a-frame
        other_story: US15
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US15 writes design.json last of its US8 and US15"
      - path: .impeccable/design.json
        other_spec: 069-observe-shows-one-target-first
        other_story: US12
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US12 writes design.json"
    open_questions: []
  US14:
    tests:
      - path: crates/finder/web/src/components/ImageHere.test.tsx
        status: new
        disposition: add
        assertion: "READY and HERE: region No target with h2 No target · pointing at Orion, region Track with switch checked and status Tracking here, no Track here; HERE_M42: region Target M42 with h2 M42 · Great Orion Nebula, status Tracking here, no Recenter button, no Track here"
        decision: "spec.md:US14-S1"
      - path: crates/finder/web/src/components/ImageHere.test.tsx
        status: new
        disposition: add
        assertion: "READY and UNTARGETED: region Stack holds Track here after the Turn Track on first line and before Start stacking, h2 No target; pressed: one POST /api/track with body on true and here true, onChange once; PAIRED, V_STACKING with More open, and PAIRED with Track off (a target selected): no Track here"
        decision: "spec.md:US14-S2"
      - path: crates/finder/web/src/components/ImageHere.test.tsx
        status: new
        disposition: add
        assertion: "TrackHere alone, fetch 409 the finder camera has no live solve yet: that alert after the button, the button enabled, onChange not called; mount not connected: no button; fetch never settling: after the press the button disabled, no alert, onChange not called"
        decision: "spec.md:US14-S3"
      - path: crates/finder/web/e2e/image-with-track-here.spec.ts
        status: new
        disposition: add
        assertion: "simulate console aimed with no target at 390x844 and 412x915: Track here in view above the page bar, pressed, the session tracking with track.here; region No target h2 No target · pointing at the session's track.here.constellation.name above the page bar; Track status Tracking here; no Track here; fits; at 412x915 red by day and red at night"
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
      - "TrackControl.tsx untouched; Observe unchanged"
      - "with Track on, a target selected, no session, the mount not connected or a run active, Image holds no Track here"
      - "US10's and US11's browser files run before US14's (name order, plan.md § Plan traps 17) and pass unchanged"
    checks:
      development:
        - "npm test -- ImageHere StackBlock TrackPush TrackControl ImageTarget StackPicture"
        - "npx playwright test --project=simulate e2e/image-phone.spec.ts e2e/image-wide.spec.ts e2e/image-with-track-here.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/TrackHere.tsx
      - crates/finder/web/src/components/StackBlock.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/test/imageViews.ts
      - crates/finder/web/src/components/ImageHere.test.tsx
      - crates/finder/web/e2e/image-with-track-here.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US8
        disposition: merge_order
        reason: "070 depends_on_landed 066, whose US8 last changed api.ts (afc2fc1f); 063's and 069's last writers are the next entries"
      - path: crates/finder/web/src/api.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US22
        disposition: merge_order
        reason: "070 depends_on_landed 063, whose US22 writes api.ts last of its US17, US1, US9, US3, US20, US21 and US22"
      - path: crates/finder/web/src/api.ts
        other_spec: 069-observe-shows-one-target-first
        other_story: US10
        disposition: merge_order
        reason: "070 depends_on_landed 069, whose US10 writes api.ts last of its US9 and US10"
    open_questions: []
```
