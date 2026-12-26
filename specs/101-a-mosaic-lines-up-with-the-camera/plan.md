# Implementation Plan: A Mosaic Lines Up With the Camera

**Branch**: `101-a-mosaic-lines-up-with-the-camera` | **Date**: 2026-12-26 | **Spec**: `spec.md`

## Summary

Seven stories. US1 to US6 go one after another; US7 stands by itself and comes before US4. The reasons, the comparison
of four layouts by calculation and two pairs on the telescope are in
`docs/plans/2026-12-26-mosaic-lines-up-with-the-camera.md`.

1. **US1**: each solved imaging photo also tells how the camera is turned against the tube. That number is kept beside
   the scale. One function in the mount's code says how the tube's up lies on the sky.
2. **US2**: a mosaic's grid becomes an angle and two steps. The console lays it for the hours at which the plan expects
   the panels, in the wider way or in full depth. Today's grid is the same thing with the angle 0 and equal steps.
3. **US3**: the grid is laid again until its first stacked photo and stays from then on. A panel is photographed only
   while the frame lies along the grid, which is one more limit on the times the plan already keeps for each target.
4. **US4**: a route that says how a mosaic would lie, and the words of the chat and the documents.
5. **US5**: the page draws what the console lays, sends no step of its own and says the grid's numbers.
6. **US6**: the page shows the wider way and full depth side by side, and two nights where they gain a lot.
7. **US7**: a panel's stack keeps what lies outside its first photo, and says how many photos each spot has.

## Technical Context

- **Language**: Rust in `crates/finder`; TypeScript and React in `crates/finder/web/src`.
- **Gates** (`ergane.yaml` at e6f49080): `lint` and `test`. For a Rust story run `cargo fmt --all --check`, `cargo
  clippy --workspace --all-targets --all-features --locked -- -D warnings` and `cargo nextest run --workspace
  --all-targets --all-features --locked`; for a page story, in `crates/finder/web`, `npm run typecheck`, `npm run
  format:check`, `npm test` and `CI=1 npm run e2e`.
- **Storage**: `relation.json` and `imaging-plan.json` keep their formats and get one optional key each. Older files are
  read as today. An older console cannot read a plan file with a mosaic laid by this spec (spec.md § Edge Cases).
- **Constraints**: no crate and no npm package added; `Cargo.toml`, `Cargo.lock`, `proto/`, `crates/scope-node` and
  `crates/simulator` unchanged; nothing under `crates/finder/web/dist` committed. No MCP tool added, two routes added.
- **Mount-neutral**: no file under `crates/finder/src/imaging/` works out the parallactic angle, an hour angle or the
  field's rotation (`docs/plans/2026-11-15-specs-030-037-imaging.md`). The imaging code asks for the frame's up at a
  time, and an equatorial mount will one day answer a constant.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. The landed tests that change are spec.md § Owner approvals 1 to 6. |
| III. Tests first, independent expectations | Oracles: literals of the spec, which come from a calculation outside the repository; corners worked out in the test; the simulator's own camera angle; a script's record of calls. |
| IV. Read the critical paths twice | No protected path is touched. US3 decides when a panel is stopped and begun again: read plan traps 6 to 12 before the first edit and again before the last. |
| V. Proven open source first | The usual planners (KStars, N.I.N.A.) lay a grid at an angle that is typed, with a typed overlap, for a mount whose field does not turn. None that is known to the author works out the overlap a turning field needs. The rest extends the plan's own rule. This was not searched for anew. |

## Project Structure

```text
crates/finder/src/tube_up.rs                    US1  new: the tube's up on the sky; `pub mod` line in lib.rs
crates/finder/src/nudge.rs                      US1  its private `parallactic` moves to tube_up.rs
crates/finder/src/imaging/relation.rs           US1  the turn beside the scale: kept, shown, forgotten
crates/finder/src/imaging/solving.rs            US1  the turn of each solve
crates/finder/src/imaging/mod.rs                US2  frame_arcmin in place of frame_shorter_arcmin; the turn read
crates/finder/src/imaging/plan/grid.rs          US2  new: Grid, Depth, cell, lay   US3  holds, windows   US4  the 20° time
crates/finder/src/imaging/plan/mosaic.rs        US2  nights, depth, grid, panels along the grid, request
crates/finder/src/imaging/plan.rs               US2  PlanSteps, set, MosaicView   US3  begin, start_run, the tick, alerts
crates/finder/src/imaging/plan/{store,console,script}.rs   US2, US3
crates/finder/src/imaging/routes.rs             US4  GET /api/imaging/plan/mosaic
crates/finder/src/mcp/tools.rs                  US4  words and schema
crates/finder/src/imaging/stack.rs              US7  a stack with a rim around the first photo
crates/finder/src/imaging/stack/display.rs      US7  the picture of the first photo's outline alone
crates/finder/src/imaging/stack/service.rs      US7  which stacks keep everything, the two files
crates/finder/src/imaging/{run,runs}.rs, crates/finder/src/imaging/run/console.rs   US7  a panel's run says so; the route
crates/finder/web/src/laid.ts                   US5  new: what is asked of the route, the size in words   US6
crates/finder/web/src/{mosaic,several,finished,api,console,guide}.ts       US5, US6
crates/finder/web/src/parts/{Panels,Chart}.tsx, crates/finder/web/src/parts/runs.ts, crates/finder/web/src/stages/{Mosaic,Night,Shoot}.tsx   US5, US6
crates/finder/tests/console/frame_angle.rs                  US1  new; mod line in console/main.rs
crates/finder/tests/console/imaging_plan_grid.rs            US2  new; mod line in console/main.rs
crates/finder/tests/motion/imaging_plan_grid.rs             US3  new; mod line in motion/main.rs
crates/finder/tests/console/imaging_plan_mosaic_route.rs    US4  new; mod line in console/main.rs
crates/finder/tests/mcp/imaging_plan_grid_words.rs          US4  new; mod line in mcp/main.rs
crates/finder/web/src/laid.test.ts                          US5  new
crates/finder/tests/console/stack_whole.rs                  US7  new; mod line in console/main.rs
crates/finder/README.md  US1, US4, US7      GLOSSARY.md, PRODUCT.md, docs/console-tour.md  US4 (the tour also US5, US6)
```

## Interfaces

Names that a later story or a test uses are fixed; the rest is a pattern.

**US1**

```rust
// tube_up.rs
/// Which way the tube's up lies at a J2000 place and a time: degrees east of north, 0 to below 360.
pub fn up_deg(ra_deg: f64, dec_deg: f64, site: Site, model: Option<&Model>, time: f64) -> f64;
pub(crate) fn parallactic(ra_deg: f64, dec_deg: f64, site: Site, time: f64) -> f64;   // as in nudge.rs, for nudge.rs too
// imaging/relation.rs
impl Relation { pub fn store_turn(&mut self, turn_deg: f64); pub fn turn_deg(&self) -> Option<f64>; }
// RelationView: pub turn_deg: Option<f64>, left out when None. Stored: the same key, optional.
```

- `up_deg` is the direction of the vertical at the place, which `parallactic` gives (at a place due east it is 306°, not
  54°), turned by what the fitted base adds. The base's part comes from `Model::inverse` for the place and
  `Model::predict` for the axes it answers, their roll less the finder camera's own (`crates/finder/src/model.rs:381`,
  `crates/finder/src/model.rs:394`); it is 0 where `inverse` answers none.
- `SolveTask::run` stores the turn where it stores the scale (`crates/finder/src/imaging/solving.rs:838`): the solve's
  `up_east_of_north_deg` less `up_deg` at its own `ra_deg` and `dec_deg`, at the frame's start plus half the exposure.

**US2**

```rust
// imaging/plan/grid.rs
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Grid { pub angle_deg: f64, pub step_arcmin: [f64; 2], pub turn_deg: Option<f64>, pub depth: Option<Depth>, pub fixed: bool }
pub type FrameUp<'a> = Box<dyn Fn(f64) -> f64 + 'a>;           // degrees east of north at a console time
pub fn cell(frame_arcmin: [f64; 2], turn_deg: f64) -> [f64; 2];
pub enum Depth { Half, Full }                                  // `half`, the default, and `full`
pub fn lay(frame_arcmin: [f64; 2], up: Option<&FrameUp>, runs: &[(f64, f64)], depth: Depth) -> Grid;   // runs: one per panel
// imaging/plan.rs, in place of frame_shorter_arcmin; both have a default of None
trait PlanSteps { fn frame_arcmin(&self) -> Option<[f64; 2]>; fn frame_up(&self, target: &str) -> Option<FrameUp<'_>>; }
// imaging/plan/script.rs
impl Script { pub fn set_frame(&self, arcmin: [f64; 2]); pub fn set_frame_up(&self, up: impl Fn(f64) -> Option<f64> + Send + Sync + 'static); }
```

With L and S the frame's longer and shorter side less twice the tolerance and δ the turn, at most 45°: if
S > L · sin 2δ, the cell is (L cos δ − S sin δ) / cos 2δ by (S cos δ − L sin δ) / cos 2δ, else S / (2 sin δ) by
S / (2 cos δ), the first of the two along the longer side. The tolerance is `CENTRE_SHARE` and `CENTRE_FLOOR_ARCSEC` of
the run, as today (`crates/finder/src/imaging/plan/mosaic.rs:10`).

For `Depth::Full` δ is half the grid's `turn_deg`. For `Depth::Half` take each run of the forecast from 240 s after
its start (`ALLOWANCE_S`, `crates/finder/src/imaging/plan/rule.rs:15`) to its end, read the frame's up at least once a
minute, and take the middle value of how far it lies from the grid's angle; δ is the greatest of these over the runs.
Then the frame lies over the whole cell for at least half of every panel's time. The one difference between the two
ways is this number.

A panel in column c of `columns` and row r of `rows`, both from 0, with the angle θ: u = ((columns − 1)/2 − c) · across,
v = ((rows − 1)/2 − r) · down, east = u cos θ + v sin θ, north = v cos θ − u sin θ. With θ = 0 that is today's grid.

`Plan::validate` reads a mosaic with neither step nor grid as laid for 45°; `Plan::set` then lays it. The free function
`validate` has no frame and refuses such a mosaic, as today. `nights` and the request's own grid stand in `Mosaic`.

**US3**

```rust
// imaging/plan/grid.rs
pub fn holds(frame_arcmin: [f64; 2], step_arcmin: [f64; 2], turned_deg: f64) -> bool;   // the whole frame, no tolerance
```

`holds` is asked with the cell of half the grid's `turn_deg`, not with the steps: see plan trap 20.

A cell p × q turned by φ lies inside a frame W × H when p |cos φ| + q |sin φ| ≤ W and p |sin φ| + q |cos φ| ≤ H.
`rule::spans` (`crates/finder/src/imaging/plan/rule.rs:30`) finds the times: give it 1 where every kept panel is high
enough and the cell fits, else 0, and the level 0.5. The rule itself does not change: `next` and `expected` go by
`spans`, and equal ends go in list order (`crates/finder/src/imaging/plan/rule.rs:230`).

**US4**: `GET /api/imaging/plan/mosaic?target=&columns=&rows=&from=&until=&nights=&depth=`. Answer: `target`,
`columns`, `rows`, `from`, `until`, `nights`, `grid` as in the view, `covers_arcmin`. The runs of FR-006 are here
equal parts of the time from `from` to `until`, as many as panels come in one night.

**US5**

```ts
// api.ts: PlanMosaic gets grid: { angle_deg, step_arcmin: [number, number], fixed, turn_deg? }, window?: [number, number],
// and step_arcmin becomes optional; PlanMosaicRequest gets nights?, depth? and grid?.
// mosaic.ts: Grid keeps `step?: number` for a typed one and gets `laid?: { angle, step: [number, number], turn?, fixed, window? }`.
export const cellOf: (grid: Grid) => [across: number, down: number];
// laid.ts
export const question: (grid: Grid, from: number, until?: number, depth?: "full") => string;   // the route's path; times to 5 minutes
export const sizeOf: (arcmin: [number, number]) => string;                      // "82′ × 25′", "2.7° × 1.3°"
```

`Night` gets `laid`, the answers by their question. The mosaic's page asks from one small component, as `Telling` tells
the console the list (`crates/finder/web/src/stages/Night.tsx:211`). The page's functions stay pure: they read `Night`.

**US7**

```rust
// imaging/stack.rs
impl Stack {
    pub fn whole(width: u32, height: u32) -> Self;                 // the frame's size; the canvas is wider and higher
    pub fn rim(&self) -> (u32, u32);                               // left and top of the frame on the canvas; (0, 0) from `new`
    pub fn reached(&self) -> Region;                               // the smallest rectangle with a photo in every row and column
}
// imaging/stack/service.rs
pub struct StartRequest { /* … */ #[serde(skip)] pub whole: bool }  // no body may say it
pub struct FilesView { /* … */ pub light: Option<String> }         // left out when None
// imaging/run.rs, as `pause` and `resume` were added: the default calls `start`, so the script stays as it is
trait StackSteps { fn start_panel(&self, target: &RunTarget) -> StepFuture<'_, Result<String, Failure>> { self.start(target) } }
```

- The rim is (diagonal − width) / 2 to each side and (diagonal − height) / 2 above and below, each rounded up. `add`
  maps a canvas pixel less the rim, so that inside the first photo's outline every sum is, bit for bit, what it is
  today.
- The run knows that it is a panel's: `RunRequest::mosaic` is set by the plan alone
  (`crates/finder/src/imaging/run.rs:450`, `crates/finder/src/imaging/plan.rs:1908`).
- `stack-light.fits` goes through `fits::encode`, which writes 16 bits (`crates/finder/src/imaging/fits.rs:201`). Its
  place cards are those of `stack_cards`, with the reference pixel moved by the rim less the corner of `reached`.

## What was read, tried and not run

- Read at e6f49080: the plan, its rule, store, scripted and real parts, the mosaic, the relation, the solving task, the
  pointing model, the simulator's sky and camera, the chat's tools, the page's mosaic and list, and every test that
  names a step, a panel's number or a mosaic's size.
- Calculated outside the repository: every number in the scenarios, from the formulas above written anew in another
  language; the cell against brute force at five angles; clean picture, crop and gaps for four layouts.
- Measured on two pairs of M42 of 26 December: the first pair lined up by hand lost 2 % where 4 % was calculated; the
  long pair, about an hour each, gave 1871 square arcminutes that any photo reached, where 1914 follow from its
  photos' own solves. From the same solves: 1743 where every spot has half of a panel's photos, and 1891 had the
  stacks kept everything.
- Calculated for the wider way: pairs that turn 20°, 33° and 40° in all, 2 × 2, 2 × 3 and 3 × 3 panels, with every
  panel up to 1.5′ off centre. No spot of the grid got less than 77 % of a panel's photos.
- Matched against the first real mosaic: the tube's up and the camera's turn together met the solves of two stacks to
  0.2°.
- Not run: no part of this was built or tried in the console, and no test of it exists. The clean areas are calculated
  for ideal frames and good to about 2 %.

## Where the spec differs from the plan document

The plan document came first. Where the two differ, `spec.md` holds:

- A list started from zero is laid anew, even when its panels had photos before. The document kept such a grid.
- Before the first stacked photo the grid may be laid anew three times, not once.
- The route takes no `grid`. The page needs only what the console would lay.
- M42 whole takes 6 panels by the page's count. The document's table said 6 to 8.
- The owner decided against the document's 20° of turn: the page goes on proposing all the time the night has.
- The document's rule is this spec's full depth. The wider way, and stacks that keep everything, came after it.

## Shapes that existing tests pin

- `crates/finder/tests/mcp/imaging_plan_mosaic.rs:275` reads seven phrases in the README. All stay true and stay: the
  typed step is "numbered from the north-east corner", and a mosaic laid while the angle is unknown has panels "spaced
  so that they meet whatever angle the frame is at".
- `crates/finder/tests/mcp/imaging_plan_mosaic.rs:159` reads two phrases in the description of `set_imaging_plan`, and
  line 293 the beginnings of the glossary's entries **Mosaic** and **Panel**. They stay.
- `crates/finder/tests/console/imaging_plan_mosaic.rs:341` gives a typed step and reads `step_arcmin` 19 and
  `covers_arcmin` [57, 19] as whole numbers. JSON's 57.0 is not 57: write whole numbers without a decimal part (FR-008).
- `crates/finder/tests/console/imaging_plan_mosaic.rs:189` expects `unknown key angle`. The new key is `grid`.
- `crates/finder/tests/console/imaging_plan_stops.rs` and `crates/finder/tests/motion/imaging_plan_stop_first.rs` have
  parts of their own. The two new functions of `PlanSteps` need a default, or they do not compile.
- `crates/finder/web/src/viewfinder.test.ts:399` gives a mosaic's columns and rows only in its `request`. Count the
  grid's places from there.

## Plan traps

1. **The vertical is not the parallactic angle's sign you expect.** US1-S1 has a place in the east and one in the west
   for that reason. Take the scenario's numbers, not a formula from memory.
2. **The simulator's base leans by 1° unless told otherwise**, and its picture does not turn with that lean
   (`crates/simulator/src/mount.rs:220`, `crates/simulator/src/sky.rs:109`). US1-S3 needs a level base in the
   simulator's settings. The lean is proven by US1-S2 alone, on directions worked out in the test.
3. **`angle_deg` in `relation` is another angle**: the imaging camera against the finder camera, known only after aim
   readings. Do not use it and do not change it.
4. **Locks.** `SolveTask::run` reads the session without the imaging state's lock. Work out the tube's up before taking
   it. `frame_up` reads site, model and turn once and answers a function that takes no lock: it is called some hundred
   times for one grid.
5. **Laying changes the items' targets.** `target` and `name` of a panel's item follow the grid, in `set`, `begin` and
   `start_run`. The mosaic is shared by its items through an `Arc`: replace it in all of them, never in one.
6. **Forecast by height at the object, not at the panels.** The panels' places depend on the grid that is being laid.
7. **A stop the plan asked for is not the observer's act.** `read_run(true)` is how the plan says that it asked. A run
   stopped for FR-012 has no stack and must not count as failed (`complete_run`,
   `crates/finder/src/imaging/plan.rs:824`).
8. **`rule::done` and the 540 s.** `next` starts no run with less than 240 s and 300 s before the end of its span. A
   window shorter than that is none, and the alert of FR-015 goes by what `next` would start.
9. **The tick asks once a second.** FR-012 and FR-014 look at one time, now. Only `begin` and the end of a run work out
   windows, for the 24 hours of FR-015.
10. **A window ends the run, not its share.** `next` still asks for all the time that is left, so that a run that starts
    late in a window is stopped by FR-014. `expected` cuts at the span's end by itself.
11. **`grid.fixed` goes by a stacked photo, `report.stacked`**, not by a saved stack and not by `stacking_since`.
12. **An angle has no end at 360.** Unwrap from one minute to the next by the nearer way before taking least and
    greatest. Near overhead the frame can turn by nearly half a turn within a minute.
13. **A pending mosaic in the file.** `restore_mosaic` reads the request with the free `validate`, which refuses one
    with neither step nor grid (`crates/finder/src/imaging/plan/store.rs:332`). Read it with the kept grid.
14. **`drawField`'s `angle` turns the camera's outline, not the stars** (`crates/finder/web/src/sky/fields.ts:84`).
    Turn the canvas in `Field` of `crates/finder/web/src/parts/Chart.tsx`, clockwise by the grid's angle, before the
    field is drawn, and keep the panels upright.
15. **The page has two orders.** Laid panels go by number. Those with a typed step go west first, as the console takes
    them. `crates/finder/web/src/rule.test.ts` plays both.
16. **`finished.ts` remembers finished panels by the mosaic's step** (`crates/finder/web/src/finished.ts:16`). Give a
    laid one a name of its own from angle and steps, and leave the older name as it is, or phones forget what they
    know.
17. **Panels a finger finds.** `gridOn` makes a panel at least 56 pixels by its step. With two steps the smaller one
    counts, as far as the window has room.
18. **The script's targets set 50,000 s after T** unless a test gives them spans of its own
    (`crates/finder/src/imaging/plan/script.rs:407`). The next window of US3-S8 lies later than that.
19. **A question for every tap.** Tapping through lengths must not ask the route each time: wait until the taps have
    stopped for a quarter of a second, and show the last answer's size only for the grid it was given for.
20. **In the wider way the cell sticks out of the frame at both ends of the time, and that is meant.** Whoever asks
    `holds` with the steps stops the first panel at its start. Ask with the cell of half the grid's `turn_deg`
    (FR-013). US3-S16 is there for that.
21. **The 240 s before a run's first photo are not photographed.** With them in the count, the last panel's half falls
    short of half its photos.
22. **The picture and the saved file differ in size now.** `reduce` gets the sums of the first photo's outline alone,
    with the canvas's row length; its public form stays as it is, because
    `crates/finder/tests/console/stack_display.rs` calls it.
23. **`levels` compares whole photos**, not what lies on the canvas. Leave it so, or the match of the backgrounds
    shifts.
24. **Room on the disk.** `reserve_bytes` (`crates/finder/src/imaging/run/console.rs:58`) goes by the camera's size. A
    panel's run needs about 2.3 times that: the canvas has up to 2.2 times the pixels, and the light is one more plane
    of 16 bits.

## Risks

- **Memory.** A panel's stack holds about 2.2 times what one holds today, and as much again for a moment while it is
  saved. Look at it on the telescope's computer with a panel's whole run before the kit stays there.
- **Few panels over a long night.** The page proposes all the time the night has, by the owner's word. Six panels of
  M42 over four hours cover at least 53′ × 47′, less than M42 itself. The size on the page is what tells.
- **Waiting looks like a fault.** On another night a list with only a mosaic on it may wait for hours, or end early. The
  console's message, the alert, `window` and the page's hour are there for that.
- **The first long move of a night.** Before the base's lean is fitted, the forecast can be some degrees off. The first
  solve on the target corrects it before the grid is fixed; at worst a panel is begun twice.
- **A wrong solve** can move the grid or stop a panel. The scale has the same weakness today. The next right solve
  corrects the angle; the times are worked out again after every run.
- **The page's own forecast** follows the console's rule in a second language. US5-S9 guards it.
- **Two other drafts write some of the same files**: 099 (`README.md`, `GLOSSARY.md`, `api.ts`, the test binaries'
  module lists) and 100 (`plan.rs`, `README.md`, `GLOSSARY.md`, `guide.ts`, `got.ts`, `api.ts`).

## Size estimates

Raw bytes of each story's change, against a line of about 47 KB: US1 22 KB, US2 41 KB, US3 38 KB, US4 34 KB, US5 40
KB, US6 20 KB, US7 28 KB. US2 and US4 grew by the wider way; US2 is then the nearest to the line with US5. If US5
grows past the line, the panel numbers (FR-021 and owner approval 5) go into a story of their own before it.

US7 runs beside US1 to US3. They share the list of test modules in `crates/finder/tests/console/main.rs` and, with
US1, the README, each in another place. If two of them collide, the second is rebased.

## Outside the factory

- **Before the kit goes to the telescope**: on the simulated telescope, with its camera turned to 45°, a pair of 10
  minutes each, one begun an hour late, and one over two nights. By the saved `stack-light.fits`: at most 10 %
  cropped, and no spot with less than half of a panel's photos (SC-001).
- **On the telescope**: the M42 pair again, 6 photos each. Pass: within 2° of the forecast, at most 10 % cropped, no gap
  (SC-002). Then an hour each (SC-005), then a second night carried on.
- **The tool that joins the panels at home** takes the plain mean of two stacks. It has to weigh each spot by
  `stack-light.fits`, or a rim of few photos spoils the seam.
- **Landed specs whose text changes**: 095 FR-001 to FR-004 and FR-007 describe what this spec replaces. Their text is
  left as it is. It is changed only together with lines that say that their stories are not to be built again.

## Prerequisites before this spec is flipped to ready

1. The owner answers decision 2, which is the only one still open, and approves the six groups of test changes in
   spec.md.
2. Somebody other than its author reviews the three files as if they were wrong.
3. `main` is looked at again: the lines cited here are those of e6f49080. If 099 or 100 lands first, their changes to
   the shared files are read before the record is written.

## Refinement Record

Not written yet. It is made with the review, on the commit the stories will start from.
