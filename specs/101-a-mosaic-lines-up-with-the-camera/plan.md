# Implementation Plan: A Mosaic Lines Up With the Camera

**Branch**: `101-a-mosaic-lines-up-with-the-camera` | **Date**: 2026-12-26 | **Spec**: `spec.md`

## Summary

Ten stories, one after another. The reasons and the comparison of four layouts by calculation are in
`docs/plans/2026-12-26-mosaic-lines-up-with-the-camera.md`.

1. **US1**: each solved imaging photo also tells how the camera is turned against the tube. That number is kept beside
   the scale. One function in the mount's code says how the tube's up lies on the sky.
2. **US2**: a mosaic's grid becomes an angle and two steps. The console lays it for the hours at which the plan expects
   the panels. Today's grid is the same thing with the angle 0 and equal steps.
3. **US3**: the grid is laid again until its first stacked photo and stays from then on.
4. **US4**: a panel is photographed only while its cell lies inside the frame, which is one more limit on the times the
   plan already keeps for each target.
5. **US5**: the plan's order stays. A mosaic's time ends with its hours, and when they begin the order is asked again.
6. **US6**: the time a mosaic's panels need is kept for them, on its first night too, and the night is planned around
   it.
7. **US7**: every night takes every panel, for as many nights as were asked for, and a mosaic set again on its grid
   keeps what it has.
8. **US8**: a route that says how a mosaic would lie, and the words of the chat and the documents.
9. **US9**: the page draws what the console lays, sends no step of its own and says the grid's numbers.
10. **US10**: the page says the size for every length and the light for every number of nights, and offers two nights
   where they gain a lot.

## Technical Context

- **Language**: Rust in `crates/finder`; TypeScript and React in `crates/finder/web/src`.
- **Gates** (`ergane.yaml` at e6f49080): `lint` and `test`. For a Rust story run `cargo fmt --all --check`, `cargo
  clippy --workspace --all-targets --all-features --locked -- -D warnings` and `cargo nextest run --workspace
  --all-targets --all-features --locked`; for a page story, in `crates/finder/web`, `npm run typecheck`, `npm run
  format:check`, `npm test` and `CI=1 npm run e2e`.
- **Storage**: `relation.json` and `imaging-plan.json` keep their formats and get optional keys. `relation.json`:
  `turn_deg` and `turn_at`. The plan's file: for each mosaic its grid, `fixed` and what its request gave; for each panel
  its nights before this one, its light before this one, the end of the night the rest belongs to, and from when it is
  closed; for each mosaic the time its grid was laid for and how many of its runs in a row have failed; for the list,
  when it was last started or carried on. Older files are read as today. An older console cannot read a plan file with a
  mosaic laid by this spec (spec.md § Edge Cases).
- **Constraints**: no crate and no npm package added; `Cargo.toml`, `Cargo.lock`, `proto/`, `crates/scope-node` and
  `crates/simulator` unchanged; nothing under `crates/finder/web/dist` committed. No MCP tool added, one route added.
- **Mount-neutral**: no file under `crates/finder/src/imaging/` works out the parallactic angle, an hour angle or the
  field's rotation (`docs/plans/2026-11-15-specs-030-037-imaging.md`). The imaging code asks for the frame's up at a
  place and time, and an equatorial mount will one day answer a constant.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. The landed tests that change are spec.md § Owner approvals 1 to 6. |
| III. Tests first, independent expectations | Oracles: literals of the spec, which come from a calculation outside the repository; corners worked out in the test; the simulator's own camera angle; a script's record of calls. |
| IV. Read the critical paths twice | No protected path is touched. US3 to US6 decide when a run is stopped and begun again: read plan traps 5 to 14 and 26 before the first edit and again before the last. |
| V. Proven open source first | The usual planners (KStars, N.I.N.A.) lay a grid at an angle that is typed, with a typed overlap, for a mount whose field does not turn. None that is known to the author works out the overlap a turning field needs. The rest extends the plan's own rule. This was not searched for anew. |

## Project Structure

```text
crates/finder/src/tube_up.rs                    US1  new: the tube's up on the sky; `pub mod` line in lib.rs
crates/finder/src/nudge.rs                      US1  its private `parallactic` moves to tube_up.rs
crates/finder/src/imaging/relation.rs           US1  the turn beside the scale: kept, shown, forgotten
crates/finder/src/imaging/solving.rs            US1  the turn of each solve
crates/finder/src/imaging/stack/service.rs      US1  the turn of each photo a stack solves
crates/finder/src/imaging/mod.rs                US2  frame_arcmin in place of frame_shorter_arcmin; the turn read
crates/finder/src/imaging/plan/grid.rs          US2  new: Grid, cell, lay   US4  holds, the times   US8  the 20° time
crates/finder/src/imaging/plan/mosaic.rs        US2  nights, grid, panels along the grid, request
crates/finder/src/imaging/plan.rs               US2  PlanSteps, set, MosaicView   US3  begin, start_run, the tick   US4  hours, alerts   US5  order   US7  nights
crates/finder/src/imaging/plan/rule.rs          US5  next_among, expected_among; next and expected call them   US6  kept
crates/finder/src/imaging/plan/{store,console,script}.rs   US2 to US7
crates/finder/src/imaging/routes.rs             US8  GET /api/imaging/plan/mosaic
crates/finder/src/mcp/tools.rs                  US8  words and schema
crates/finder/web/src/laid.ts                   US9  new: what is asked of the route, the size in words   US10
crates/finder/web/src/{mosaic,several,finished,api,console,guide}.ts, crates/finder/web/src/sky/tonight.ts       US9, US10
crates/finder/web/src/parts/{Panels,Chart}.tsx, crates/finder/web/src/parts/runs.ts, crates/finder/web/src/stages/{Mosaic,Night,Shoot}.tsx   US9, US10
crates/finder/tests/console/frame_angle.rs                  US1  new; mod line in console/main.rs
crates/finder/tests/console/imaging_plan_grid.rs            US2  new; mod line in console/main.rs
crates/finder/tests/motion/imaging_plan_laid_anew.rs        US3  new; mod line in motion/main.rs
crates/finder/tests/motion/imaging_plan_hours.rs            US4  new; mod line in motion/main.rs
crates/finder/tests/motion/imaging_plan_order.rs            US5  new; mod line in motion/main.rs
crates/finder/tests/motion/imaging_plan_kept.rs             US6  new; mod line in motion/main.rs
crates/finder/tests/motion/imaging_plan_nights.rs           US7  new; mod line in motion/main.rs
crates/finder/tests/console/imaging_plan_mosaic_route.rs    US8  new; mod line in console/main.rs
crates/finder/tests/mcp/imaging_plan_grid_words.rs          US8  new; mod line in mcp/main.rs
crates/finder/web/src/laid.test.ts                          US9  new
crates/finder/README.md  US1, US8      GLOSSARY.md, PRODUCT.md, docs/console-tour.md  US8 (the tour also US9, US10)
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
impl Relation { pub fn store_turn(&mut self, turn_deg: f64, at: f64); pub fn turn(&self) -> Option<(f64, f64)>; }   // degrees, and when measured
// RelationView: pub turn_deg: Option<f64>, left out when None. Stored: turn_deg and turn_at, optional.
```

- `up_deg` is the direction of the vertical at the place, which `parallactic` gives (at a place due east it is 306°, not
  54°), turned by what the fitted base adds. The base's part comes from `Model::inverse` for the place and
  `Model::predict` for the axes it answers, their roll less the finder camera's own (`crates/finder/src/model.rs:381`,
  `crates/finder/src/model.rs:394`); it is 0 where `inverse` answers none.
- `SolveTask::run` stores the turn where it stores the scale (`crates/finder/src/imaging/solving.rs:838`): the solve's
  `up_east_of_north_deg` less `up_deg` at its own `ra_deg` and `dec_deg`, at the frame's start plus half the exposure.
  The runs of an imaging plan centre through it. A stack solves its photos on its own
  (`crates/finder/src/imaging/stack/service.rs:1309`): one function of the imaging part stores the turn for both.

**US2**

```rust
// imaging/plan/grid.rs
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Grid { pub angle_deg: f64, pub step_arcmin: [f64; 2], pub turn_deg: Option<f64>, pub fixed: bool }
pub type FrameUp<'a> = Box<dyn Fn(f64) -> f64 + 'a>;           // degrees east of north at a console time
pub const SPARE_DEG: f64 = 3.0;
pub fn cell(frame_arcmin: [f64; 2], turn_deg: f64) -> [f64; 2];
pub fn lay(frame_arcmin: [f64; 2], up: Option<&FrameUp>, hours: Option<(f64, f64)>) -> Grid;   // the cell for half the turn and SPARE_DEG
// imaging/plan.rs, in place of frame_shorter_arcmin; both have a default of None
trait PlanSteps { fn frame_arcmin(&self) -> Option<[f64; 2]>; fn frame_up(&self, target: &str) -> Option<FrameUp<'_>>; }
// imaging/plan/script.rs
impl Script { pub fn set_frame(&self, arcmin: [f64; 2]); pub fn set_frame_up(&self, up: impl Fn(f64) -> Option<f64> + Send + Sync + 'static); }
```

With L and S the frame's longer and shorter side less twice the tolerance and δ the turn, at most 45°: if S > L · sin
2δ, the cell is (L cos δ − S sin δ) / cos 2δ by (S cos δ − L sin δ) / cos 2δ, else S / (2 sin δ) by S / (2 cos δ), the
first of the two along the longer side. The tolerance is `CENTRE_SHARE` and `CENTRE_FLOOR_ARCSEC` of the run, as today
(`crates/finder/src/imaging/plan/mosaic.rs:10`).

A panel in column c of `columns` and row r of `rows`, both from 0, with the angle θ: u = ((columns − 1)/2 − c) · across,
v = ((rows − 1)/2 − r) · down, east = u cos θ + v sin θ, north = v cos θ − u sin θ. With θ = 0 that is today's grid.

`Plan::validate` reads a mosaic with neither step nor grid as laid for 45°; `Plan::set` then lays it. The free function
`validate` has no frame and refuses such a mosaic, as today. `nights` and what the request gave stand in `Mosaic`.

**US3**: nothing new outside `plan.rs` and `plan/store.rs`. `Mosaic` says whether its request gave a step, a grid or
neither; the file keeps that beside `fixed`, for a fixed grid stands in `request` too.

**US4**

```rust
// imaging/plan/grid.rs
pub fn holds(frame_arcmin: [f64; 2], step_arcmin: [f64; 2], turned_deg: f64) -> bool;   // the frame less twice the tolerance
// imaging/plan.rs, both with a default
trait PlanSteps { fn turn_measured_at(&self) -> Option<f64>; fn nights(&self, from: f64, to: f64) -> Vec<(f64, f64)>; }   // None; one span, all of it
// imaging/plan/script.rs
impl Script { pub fn set_turn_measured(&self, after_start_s: Option<f64>); pub fn set_nights(&self, spans: &[(f64, f64)]); }   // after the start of every run from now on, None: not at all; night() then answers the end of the present or next one
```

The console's `nights` run from sunset, the Sun 0.83° below the horizon, to the night's end of `rule::night`.

A cell p × q turned by φ lies inside a frame W × H, each side less twice the tolerance, when p |cos φ| + q |sin φ| ≤ W
and p |sin φ| + q |cos φ| ≤ H. φ is the frame's up at the panel's place less the direction of the grid's up there. That
direction is the bearing from the panel's place to the place 0.01′ further along the grid's up on the plane of FR-005:
plain geometry of the offsets, and no more than 0.05° from θ for M42, but some degrees for a wide mosaic far north.

`rule::spans` (`crates/finder/src/imaging/plan/rule.rs:30`) finds the times: give it 1 where the panel is high enough
and all cells fit, else 0, and the level 0.5. Up to the end of the night the list is in, nothing else counts; for
`window` the later nights of `nights` count too. The rule does not change here: `next` and `expected` go by `spans`.

The start that only measures is a second question. `next` is asked with the times of the angle last known. Where it does
not answer `Start` and nothing has been measured since the list was started, it is asked again for the panels of fixed
mosaics alone, by their heights. A `Start` of that second answer holds, and the earlier one of two waits. The plan ends
only when both say so.

**US5 and US6**

```rust
// imaging/plan/rule.rs; `next` and `expected` stay as they are for others, and call these with no panels
/// What the rule has to know of an item that is a panel of a mosaic without a typed step.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Panel { pub mosaic: usize, pub hours: bool, pub retries: bool, pub nights: f64 }
// hours: the grid is fixed; retries: fewer than two of its runs in a row failed; nights: those it had before this one, 0 until US7
pub fn next_among(items: &[Item], panels: &[Option<Panel>], now: f64, night_end: f64, exposure_s: f64) -> Next;
pub fn expected_among(items: &[Item], panels: &[Option<Panel>], now: f64, night_end: f64, exposure_s: f64) -> Expected;
/// US6: what is kept for each mosaic that is not done: (mosaic, from, to).
pub fn kept(items: &[Item], panels: &[Option<Panel>], now: f64, night_end: f64, exposure_s: f64) -> Vec<(usize, f64, f64)>;
/// When a run of `item` that stacks from `stacking_from` has to make room, or None. The forecast asks it.
pub fn makes_room(items: &[Item], panels: &[Option<Panel>], item: usize, now: f64, stacking_from: f64, night_end: f64, exposure_s: f64) -> Option<f64>;
```

- `next_among` compares, for a panel, the earliest end of all runnable panels of its mosaic in place of its own. Whether
  there is time to run goes by its own end.
- Equal ends go in the order of the items given (`crates/finder/src/imaging/plan/rule.rs:230`). The plan gives a
  mosaic's panels by number, in the places the mosaic has in the list, and takes the answer's `item` back to its place.
  From US7 on `next_among` puts the panels of a mosaic in the order of FR-020 itself, for in the forecast that order
  changes from run to run.
- While `retries` holds, only panels of the same mosaic hold a failed panel back. Landed tests build `Item` with all its
  fields, so this stands beside `Item` and not in it.
- `makes_room` gives the next begin of an `hours` panel's span at which the order has another item than the one under
  way, with what that one has stacked by then. Only spans of panels of another mosaic count, and an answer that is a
  panel of the run's own mosaic counts as the run itself. The one under way needs no 240 s and 300 s any more to be the
  answer, only to be high enough; and when it is done by then, nobody asks.
- `expected_among` and `Plan::expected` (`crates/finder/src/imaging/plan.rs:1433`, for the run under way) end a run
  there. Such a run has `until` `set`; one that ends before its `stacking_from` adds nothing, not less than nothing, and
  is given all the same. A panel's run in the forecast sets its mosaic's `retries` again.
- The tick does the same with the run under way: a begin of hours is asked about when it comes, once (trap 26).

What US6 adds:

- `kept` takes, of the times in which any panel of a mosaic that is not done can be photographed, the last part, as long
  as 300 s and what is left for each of these panels: the run's own 240 s, and a minute for what a stop and a start
  take. Photos count as seconds, by `exposure_s`. A panel's time that is too short to start it, less than 240 s and
  300 s or what is left of it, does not count. The times may lie apart. The mosaic whose hours end first takes first,
  and what it has taken is no longer there for the next. A mosaic without `retries` has none.
- What is kept holds off items without a `Panel`, never a panel, whichever mosaic it is of: what a mosaic needs shrinks
  while it is photographed, and two mosaics that held each other off would break each other into pieces.
- Of a mosaic without `hours` the plan gives each panel's `Item` only the longest of its spans. Else an object that
  sinks and is up again before dawn would be laid for the evening, and one of its panels would be left for the morning.
- For an item without a `Panel` the next begin of something kept ends the time there is to run, and a wait can end where
  something kept ends. That begin never counts as an end in the order: the target would seem to sink there and be
  started before the mosaic's hours begin.
- `makes_room` gives the next begin of something kept too, for an item without a `Panel`; it ends the run even in its
  last minutes. The tick takes it by the clock, by the times worked out at the run's start and at the first angle
  measured after a start of the list.
- After a run of a mosaic without `hours` that was not broken off its next panel that can be started goes next in the
  forecast, for the first photo will fix the grid for just that. After one that was broken off the order decides, or a
  fixed mosaic would never come between and the grid would be laid for too short a time (US6-S3).

**US7**

```rust
// imaging/plan.rs
impl Item { fn tonight(&self) -> rule::Item; }   // the share and the progress of this night alone
// ItemView: pub nights_had: Option<f64>, pub left_s: Option<f64>, pub left_subs: Option<u64>
```

With d for what a panel gets in one night, n nights and b the nights it had before this one, `tonight` has the share d ·
min(1, n − b) and as stacked what came in this night. `next`, `expected` and the alert get these. When a night begins, b
grows by 1 where the last one is done by `rule::done`, else by the part of d it brought, and never past n. For photos d
is their number, the share is rounded up. An item that is no panel of a mosaic, and one of a mosaic with a typed step
and one night, keeps today's sum.

**US8**: `GET /api/imaging/plan/mosaic?target=&columns=&rows=&from=&until=`. Answer: `target`, `columns`, `rows`,
`from`, `until`, `grid` as in the view, `covers_arcmin`.

**US9**

```ts
// api.ts: PlanMosaic gets grid: { angle_deg, step_arcmin: [number, number], fixed, turn_deg? }, window?: [number, number],
// and step_arcmin becomes optional; PlanMosaicRequest gets nights? and grid?; PlanItem gets nights_had?, left_s?, left_subs?.
// mosaic.ts: Grid keeps `step?: number` for a typed one and gets `laid?: { angle, step: [number, number], turn?, fixed, window? }`.
export const cellOf: (grid: Grid) => [across: number, down: number];
// laid.ts
export const question: (grid: Grid, from: number, until?: number) => string;   // the route's path; times to 5 minutes
export const sizeOf: (arcmin: [number, number]) => string;                      // "80′ × 23′", "2.7° × 1.2°"
```

`Night` gets `laid`, the answers by their question. The mosaic's page asks from one small component, as `Telling` tells
the console the list (`crates/finder/web/src/stages/Night.tsx:211`). The page's functions stay pure: they read `Night`.

## What was read, tried and not run

- Read at e6f49080: the plan, its rule, store, scripted and real parts, the mosaic, the relation, the solving task, the
  stack's own solves, the pointing model, the simulator's sky and camera, the chat's tools, the page's mosaic and list,
  and every test that names a step, a panel's number or a mosaic's size.
- Calculated outside the repository: every number in the scenarios, from the formulas above written anew in another
  language; the cell against brute force at five angles; clean picture, crop and gaps for four layouts. The scenarios of
  US4 to US7 were played through with a copy of the plan's rule and of what US4 to US6 add to it. On 450 lists made at
  random, with up to two fixed mosaics and three other targets, the expected night and the played one agreed but for 5:
  there a run of a few minutes came at the end of a mosaic's hours, mostly the start that only measures. On 296 lists
  with one fixed mosaic whose time fits its hours, 23 left it short by the order alone, and none with its time kept. In
  269 of them the other targets lose nothing by that, in the worst one 71 minutes together. Of 260 first nights with
  room for a new pair, 50 left it short by the order alone, 24 of them without a photo, and none with its time kept; the
  other targets lose 11 minutes a night on average.
- Measured on two pairs of M42 of 26 December: the first pair lined up by hand lost 2 % where 4 % was calculated. In the
  long pair, about an hour each and laid 21′ apart by hand, where the rule takes some 15′, 1540 square arcminutes are in
  every photo by the photos' own solves.
- Calculated and dropped: a wider way, with the frame over a cell for only half of a panel's time. The owner does not
  want spots with fewer photos.
- Matched against the first real mosaic: the tube's up and the camera's turn together met the solves of two stacks to
  0.2°.
- Counted: the panels that FR-026 gives for squares of 19′ are those of today's page for all 174 targets it knows.
- A first review read the draft against the code and played its rule. It found that a stale angle ended a mosaic for
  good, that a camera turned before the first photo could go unnoticed, that another target could take the mosaic's
  hours, and that two scenarios could not pass on the simulator. A second review found that a first answer to that, the
  mosaic before all others, let failing panels keep the whole list out, and that a list begun in the evening's last
  light lost its panels. A third review found that a start only to measure could fail its way into a pause under cloud,
  and that a panel could be broken off for its own mosaic. A fourth review found that nothing was kept on a mosaic's
  first night, and that two mosaics could break each other into pieces. US1-S9, US3-S4, US4-S3, US4-S4, US4-S7 to
  US4-S11, US5, US6, US7-S4 to US7-S7 and US7-S9 answer the four. A fifth found nothing that blocks; US6-S3 and US6-S4
  come from it.
- Not run: no part of this was built or tried in the console, and no test of it exists. The clean areas are calculated
  for ideal frames at 40° north, for hours around due south. Another way to count them gave 5 to 10 % more.

## Where the spec differs from the plan document

The plan document came first. Where the two differ, `spec.md` holds:

- A cell is laid for 3° more than the forecast, and has to lie inside the frame with the centring tolerance to spare.
  The document laid for the forecast alone and photographed as long as the whole frame held the cell.
- A list started from zero is laid anew, even when its panels had photos before. The document kept such a grid.
- Before the first stacked photo the grid may be laid anew three times, not once.
- The route takes no `grid`. The page needs only what the console would lay.
- Every night takes every panel. The document first shared the panels out among the nights; two rows of its table still
  show that.
- The owner decided against the document's 20° of turn: the page goes on proposing all the time the night has.
- The night is planned around a mosaic's hours: its time is kept for it, and a target that is up all night comes before
  and after it. The document at first did not speak of it.

## Shapes that existing tests pin

- `crates/finder/tests/mcp/imaging_plan_mosaic.rs:275` reads seven phrases in the README. All stay: the
  typed step is "numbered from the north-east corner", and a mosaic laid while the angle is unknown has panels "spaced
  so that they meet whatever angle the frame is at". "Changing the list starts the count again" is no longer true of a
  mosaic that is set again on its own grid: the README says so in the next sentence.
- `crates/finder/tests/console/imaging_plan_words.rs:30` and `crates/finder/tests/console/imaging_plan_rule.rs:383` read
  "the one that sets soonest" in the README and the glossary, and the README's "A target whose run failed waits until
  every other target that can run has had a turn". They stay, each with a sentence after it on what a mosaic's panel
  does.
- `crates/finder/web/src/several.test.ts:202` reads "Whichever sets first goes first." It stays: a panel sets when its
  hours end.
- The description of `start_imaging_plan` (`crates/finder/src/mcp/tools.rs:1813`) says "A start begins every target from
  zero". No test reads it; it gets the exception of US8-S6.
- `crates/finder/tests/mcp/imaging_plan_mosaic.rs:159` reads two phrases in the description of `set_imaging_plan`, and
  line 293 the beginnings of the glossary's entries **Mosaic** and **Panel**. They stay.
- `crates/finder/tests/console/imaging_plan_mosaic.rs:341` gives a typed step and reads `step_arcmin` 19 and
  `covers_arcmin` [57, 19] as whole numbers. JSON's 57.0 is not 57: write whole numbers without a decimal part (FR-008).
- `crates/finder/tests/console/imaging_plan_mosaic.rs:189` expects `unknown key angle`. The new key is `grid`.
- `crates/finder/tests/console/imaging_plan_stops.rs` and `crates/finder/tests/motion/imaging_plan_stop_first.rs` have
  parts of their own. The new functions of `PlanSteps` need a default, or they do not compile.
- `crates/finder/web/src/viewfinder.test.ts:399` gives a mosaic's columns and rows only in its `request`. Count the
  grid's places from there.

## Plan traps

1. **The vertical is not the parallactic angle's sign you expect.** US1-S1 has a place in the east and one in the west
   for that reason. Take the scenario's numbers, not a formula from memory.
2. **The simulator's base leans by 1° unless told otherwise**, and its picture does not turn with that lean
   (`crates/simulator/src/mount.rs:220`, `crates/simulator/src/sky.rs:109`). US1-S3 needs a level base in the
   simulator's settings. The lean is proven by US1-S2 alone, on directions worked out in the test. The imaging axis lies
   at the eyepiece's pixel, by default 28 pixels beside the middle column (`crates/simulator/src/optics.rs:37`), which
   turns its picture by 0.3° to 0.4°: hence x = 728 in US1-S3.
3. **`angle_deg` in `relation` is another angle**: the imaging camera against the finder camera, known only after aim
   readings. Do not use it and do not change it.
4. **Locks.** `SolveTask::run` and the stack read the session without the imaging state's lock. Work out the tube's up
   before taking it. `frame_up` reads site, model and turn once and answers a function that takes no lock: it is called
   some hundred times for one grid, and some ten thousand times for a day's times.
5. **Laying changes the items' targets.** `target` and `name` of a panel's item follow the grid, in `set`, `begin` and
   `start_run`. The mosaic is shared by its items through an `Arc`: replace it in all of them, never in one.
6. **Forecast by height at the object, not at the panels.** The panels' places depend on the grid that is being laid.
   The other items of the list count by their own times, a fixed mosaic by its hours (US5-S8). Only a fixed mosaic that
   comes between two panels makes the time longer. With any other target counted in, the grid would be laid for that
   target's hours too, and its panels would stay small on every night.
7. **A stop the plan asked for is not the observer's act.** `read_run(true)` is how the plan says that it asked. A run
   stopped for FR-012 has no stack and must not count as failed (`complete_run`,
   `crates/finder/src/imaging/plan.rs:824`), and while the plan is paused it must not wait in `after_ending` for the
   next mark (US3-S10). `complete_run` leaves the count of failures alone at every stop that was asked for: one that
   saved a stack ends it (FR-017).
8. **`rule::done` and the 540 s.** `next` starts no run with less than 240 s and 300 s before the end of its span. A
   window shorter than that is none, and the alert of FR-018 goes by what `next` would start.
9. **The tick asks once a second.** FR-014 looks at one time, now. FR-012 reads the frame's up for the time the grid was
   laid for, once a minute of it, and compares the middle: some hundred answers of a function that takes no lock. FR-015
   compares with times that are kept. Only the moments of FR-019 work out times, for the 24 hours of `window`.
10. **The edge of a time.** `rule::spans` finds it to half a second. A run started on that very second may see its cell
    outside by a hair: let FR-014 pass 0.01° more than the times do. And times that are worked out anew after a run can
    begin half a second later than before: a target stopped in the very second of the begin would be followed by another
    target. Stop it a second or more after it, and for something kept likewise.
11. **A window ends the run, not its share.** `next` still asks for all the time that is left, so that a run that starts
    late in a window is stopped by FR-014. `expected` cuts at the span's end, which is the end of the hours of all
    panels, and a run may go on for a minute or two after that, until its own cell is out.
12. **`grid.fixed` goes by a stacked photo, `report.stacked`**, not by a saved stack and not by `stacking_since`.
13. **An angle has no end at 360.** Unwrap from one minute to the next by the nearer way before taking least and
    greatest, and compare two grids by the nearer way too. Near overhead the frame can turn by nearly half a turn within
    a minute.
14. **What `too_low` has closed is a span's end** (`crates/finder/src/imaging/plan.rs:833`). Working the times out anew
    would open it again, and such a run counts neither as failed nor toward the pause: the panel would be begun again
    and again. Keep from when it is closed beside the item, until the night is over (US4-S9).
15. **A pending mosaic in the file.** `restore_mosaic` reads the request with the free `validate`, which refuses one
    with neither step nor grid (`crates/finder/src/imaging/plan/store.rs:332`). Read it with the kept grid.
16. **`drawField`'s `angle` turns the camera's outline, not the stars** (`crates/finder/web/src/sky/fields.ts:84`). Turn
    the canvas in `Field` of `crates/finder/web/src/parts/Chart.tsx`, clockwise by the grid's angle, before the field is
    drawn, and keep the panels upright.
17. **The page has three orders for a mosaic's panels.** A fixed one takes them by `nights_had`, what this night brought
    included, then by number. A laid one that is not fixed goes by number. One with a typed step goes west first, as the
    console takes it. `crates/finder/web/src/rule.test.ts` plays all three.
18. **`finished.ts` remembers finished panels by the mosaic's step** (`crates/finder/web/src/finished.ts:16`). That is
    for lists with a typed step alone. For a grid the console keeps count, so the phone remembers nothing.
19. **Panels a finger finds.** `gridOn` makes a panel at least 56 pixels by its step. With two steps the smaller one
    counts, as far as the window has room.
20. **The script's targets set 50,000 s after T** unless a test gives them spans of its own
    (`crates/finder/src/imaging/plan/script.rs:407`). The rig by day and night needs targets that never set, and a night
    for every time it is asked at.
21. **A question for every tap.** Tapping through lengths must not ask the route each time: wait until the taps have
    stopped for a quarter of a second, and show the last answer's size only for the grid it was given for.
22. **`rule::done` is asked two things.** Whether a panel has had its night (`next`, `expected`, the alert) and whether
    it has had all of them (`done` in the view, `check_carry_on` in `crates/finder/src/imaging/plan.rs:1122`). A share
    of nothing is done, though `rule::done` says no to it: 0 is not less than 0. Never give `next` an item without a
    share.
23. **`begin` forgets the night before.** It puts the fresh state in place of the old one
    (`crates/finder/src/imaging/plan.rs:1191`). Count the last night before that. The end of the same night is worked
    out anew each time and may differ by a second: more than 12 hours later is another night.
24. **The list itself is not sorted.** The page and the plan's file find a panel by its place in it. Only what
    `next_among` and `expected_among` are given has the order of FR-015, and the mosaics' own numbers say which of two
    is first on the list.
25. **A mosaic's row counts finished panels** (`crates/finder/web/src/got.ts:44`). After the first of two nights none is
    finished, and it must not say "0 of 2 panels".
26. **The order is asked once when hours begin, not every second.** A target with less than 300 s left is done by the
    rule, and whoever asks again and again breaks it off for its last minutes. So ask whether the run under way is done
    before anything else: it then goes on to its own end. Any other answer than the target under way ends the run,
    whether it is a panel or not (US5-S7).
27. **A start only to measure is no try.** It counts neither as failed nor for the pause, and while the plan is paused
    it is not begun: `paused_tick` (`crates/finder/src/imaging/plan.rs:1837`) counts every mark at which nothing could
    be stacked as one try less. After one that ended without an angle the list waits a quarter of an hour, or until the
    hours by the angle last known, whichever comes first (US4-S4).
28. **A target in parts is one target on the page.** `spanOf` and `expected` (`crates/finder/web/src/several.ts:385`)
    take all of an item's coming runs as one, from the first to the last. M81 before and after M42 would be drawn over
    it. `Turn` gets its parts, two or more, and whoever sums time sums the parts (US10-S9).

## Risks

- **Few panels over a long night.** The page proposes all the time the night has, by the owner's word. Six panels of
  M42, half an hour each around due south, cover at least 57′ × 46′, less than M42 itself; with an hour each 40′ × 55′.
  The size on the page is what tells.
- **Waiting looks like a fault.** On another night a list with only a mosaic on it may wait for hours, or end early. The
  console's message, the alert, `window` and the page's hour are there for that.
- **A target that sinks early can get less than it was given**, for the mosaic's time comes first. The expected night
  and the page say so before the start (FR-021's `short`).
- **On a mosaic's first night another target can come between two panels**, when it rises in the middle and sinks first.
  The grid's hours have 3° either way to spare, and in 260 such nights every panel still got its time. The expected
  night shows it only after the first photo.
- **A mosaic after a target that is wanted all night** is photographed in the last part of its time, and may stand low
  then. The expected night says when.
- **The first long move of a night.** Before the base's lean is fitted, the forecast can be some degrees off. The first
  solve on the target corrects it before the grid is fixed; at worst a panel is begun twice.
- **A wrong solve** can move the grid or stop a panel. The scale has the same weakness today. The next right solve
  corrects the angle; with only the mosaic on the list, that takes another carrying on.
- **The page's own forecast** follows the console's rule in a second language. US9-S9 and US10-S5 guard it.
- **Three other specs write some of the same files**: 099 (`README.md`, `GLOSSARY.md`, `api.ts`, the test binaries'
  module lists), 100 (`plan.rs`, `README.md`, `GLOSSARY.md`, `guide.ts`, `got.ts`, `api.ts`) and 102 (`README.md`,
  `GLOSSARY.md`, a module list).

## Size estimates

Raw bytes of each story's change, against a line of about 47 KB: US1 25 KB, US2 38 KB, US3 27 KB, US4 39 KB, US5 33 KB,
US6 22 KB, US7 38 KB, US8 33 KB, US9 40 KB, US10 34 KB. If US9 grows past the line, the panel numbers (FR-028 and owner
approval 5) go into a story of their own before it. US4 is the other one near it: landed stories of 8 to 12 such
scenarios came to 47 to 49 KB. Keep the rig in one function of the test file. The start that only measures (US4-S3,
US4-S4, US4-S7, trap 27 and the last sentences of FR-013) can be cut off as a story of its own when the record is
written.

## Outside the factory

- **Before the kit goes to the telescope**: on the simulated telescope, with its camera turned to 45°, a pair of 10
  minutes each, one begun an hour late, one beside another target, and one over two nights. From the saved stacks' own
  solves: at most 10 % cropped and no gap (SC-001).
- **On the telescope**: the M42 pair again, 6 photos each. Pass: within 2° of the forecast, at most 10 % cropped, no gap
  (SC-002). Then an hour each, then a second night carried on. For long panels take every photo's own solve: a stack
  does not say how many photos reached each spot, and its corners hold only a few.
- **Landed specs whose text changes**: 095 FR-001 to FR-004 and FR-007 and 077's order describe what this spec changes.
  Their text is left as it is. It is changed only together with lines that say that their stories are not to be built
  again.

## Prerequisites before this spec is flipped to ready

1. All five decisions are made. The owner approves the six groups of test changes in spec.md.
2. A review that finds nothing that blocks, by somebody other than its author.
3. `main` is looked at again: the lines cited here are those of e6f49080. If 099, 100 or 102 lands first, their changes
   to the shared files are read before the record is written.

## Refinement Record

Not written yet. It is made with the last review, on the commit the stories will start from.