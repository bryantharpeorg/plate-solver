# Implementation Plan: A Mosaic Lines Up With the Camera

**Branch**: `101-a-mosaic-lines-up-with-the-camera` | **Date**: 2026-12-26 | **Spec**: `spec.md`

## Summary

Six stories, one after another. The reasons and the comparison of four layouts by calculation are in
`docs/plans/2026-12-26-mosaic-lines-up-with-the-camera.md`.

1. **US1**: each solved imaging photo also tells how the camera is turned against the tube. That number is kept beside
   the scale. One function in the mount's code says how the tube's up lies on the sky.
2. **US2**: a mosaic's grid becomes an angle and two steps. The console lays it for the hours at which the plan expects
   the panels. Today's grid is the same thing with the angle 0 and equal steps.
3. **US3**: the grid is laid again until its first stacked photo and stays from then on. A panel is photographed only
   while its cell lies inside the frame, which is one more limit on the times the plan already keeps for each target.
   Every night takes every panel, for as many nights as were asked for.
4. **US4**: a route that says how a mosaic would lie, and the words of the chat and the documents.
5. **US5**: the page draws what the console lays, sends no step of its own and says the grid's numbers.
6. **US6**: the page says the size for every length and the light for every number of nights, and offers two nights
   where they gain a lot.

## Technical Context

- **Language**: Rust in `crates/finder`; TypeScript and React in `crates/finder/web/src`.
- **Gates** (`ergane.yaml` at e6f49080): `lint` and `test`. For a Rust story run `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings` and `cargo nextest run --workspace --all-targets
  --all-features --locked`; for a page story, in `crates/finder/web`, `npm run typecheck`, `npm run format:check`, `npm
  test` and `CI=1 npm run e2e`.
- **Storage**: `relation.json` and `imaging-plan.json` keep their formats and get one optional key each. Older files are
  read as today. An older console cannot read a plan file with a mosaic laid by this spec (spec.md § Edge Cases).
- **Constraints**: no crate and no npm package added; `Cargo.toml`, `Cargo.lock`, `proto/`, `crates/scope-node` and
  `crates/simulator` unchanged; nothing under `crates/finder/web/dist` committed. No MCP tool added, one route added.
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
crates/finder/src/imaging/plan/grid.rs          US2  new: Grid, cell, lay   US3  holds, windows   US4  the 20° time
crates/finder/src/imaging/plan/mosaic.rs        US2  nights, grid, panels along the grid, request
crates/finder/src/imaging/plan.rs               US2  PlanSteps, set, MosaicView   US3  begin, start_run, the tick, alerts
crates/finder/src/imaging/plan/{store,console,script}.rs   US2, US3
crates/finder/src/imaging/routes.rs             US4  GET /api/imaging/plan/mosaic
crates/finder/src/mcp/tools.rs                  US4  words and schema
crates/finder/web/src/laid.ts                   US5  new: what is asked of the route, the size in words   US6
crates/finder/web/src/{mosaic,several,finished,api,console,guide}.ts       US5, US6
crates/finder/web/src/parts/{Panels,Chart}.tsx, crates/finder/web/src/parts/runs.ts, crates/finder/web/src/stages/{Mosaic,Night,Shoot}.tsx   US5, US6
crates/finder/tests/console/frame_angle.rs                  US1  new; mod line in console/main.rs
crates/finder/tests/console/imaging_plan_grid.rs            US2  new; mod line in console/main.rs
crates/finder/tests/motion/imaging_plan_grid.rs             US3  new; mod line in motion/main.rs
crates/finder/tests/console/imaging_plan_mosaic_route.rs    US4  new; mod line in console/main.rs
crates/finder/tests/mcp/imaging_plan_grid_words.rs          US4  new; mod line in mcp/main.rs
crates/finder/web/src/laid.test.ts                          US5  new
crates/finder/README.md  US1, US4      GLOSSARY.md, PRODUCT.md, docs/console-tour.md  US4 (the tour also US5, US6)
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
pub struct Grid { pub angle_deg: f64, pub step_arcmin: [f64; 2], pub turn_deg: Option<f64>, pub fixed: bool }
pub type FrameUp<'a> = Box<dyn Fn(f64) -> f64 + 'a>;           // degrees east of north at a console time
pub fn cell(frame_arcmin: [f64; 2], turn_deg: f64) -> [f64; 2];
pub fn lay(frame_arcmin: [f64; 2], up: Option<&FrameUp>, hours: Option<(f64, f64)>) -> Grid;
// imaging/plan.rs, in place of frame_shorter_arcmin; both have a default of None
trait PlanSteps { fn frame_arcmin(&self) -> Option<[f64; 2]>; fn frame_up(&self, target: &str) -> Option<FrameUp<'_>>; }
// imaging/plan/script.rs
impl Script { pub fn set_frame(&self, arcmin: [f64; 2]); pub fn set_frame_up(&self, up: impl Fn(f64) -> Option<f64> + Send + Sync + 'static); }
```

With L and S the frame's longer and shorter side less twice the tolerance and δ the turn, at most 45°: if
S > L · sin 2δ, the cell is (L cos δ − S sin δ) / cos 2δ by (S cos δ − L sin δ) / cos 2δ, else S / (2 sin δ) by
S / (2 cos δ), the first of the two along the longer side. The tolerance is `CENTRE_SHARE` and `CENTRE_FLOOR_ARCSEC` of
the run, as today (`crates/finder/src/imaging/plan/mosaic.rs:10`).

A panel in column c of `columns` and row r of `rows`, both from 0, with the angle θ: u = ((columns − 1)/2 − c) · across,
v = ((rows − 1)/2 − r) · down, east = u cos θ + v sin θ, north = v cos θ − u sin θ. With θ = 0 that is today's grid.

`Plan::validate` reads a mosaic with neither step nor grid as laid for 45°; `Plan::set` then lays it. The free function
`validate` has no frame and refuses such a mosaic, as today. `nights` and the request's own grid stand in `Mosaic`.

**US3**

```rust
// imaging/plan/grid.rs
pub fn holds(frame_arcmin: [f64; 2], step_arcmin: [f64; 2], turned_deg: f64) -> bool;   // the whole frame, no tolerance
```

A cell p × q turned by φ lies inside a frame W × H when p |cos φ| + q |sin φ| ≤ W and p |sin φ| + q |cos φ| ≤ H.
`rule::spans` (`crates/finder/src/imaging/plan/rule.rs:30`) finds the times: give it 1 where every kept panel is high
enough and the cell fits, else 0, and the level 0.5. The rule itself does not change: `next` and `expected` go by
`spans`, and equal ends go in the order of the items they are given (`crates/finder/src/imaging/plan/rule.rs:230`). Give
them a laid mosaic's panels in the order of FR-013, and take the answer's `item` back to its place in the list.

```rust
// imaging/plan.rs
impl Item { fn tonight(&self) -> rule::Item; }   // the share and the progress of this night alone
// ItemView: pub earlier_s: Option<f64>, pub earlier_subs: Option<u64>; the same two in the plan's file, optional
// imaging/plan/script.rs
impl Script { pub fn set_night(&self, end: f64, sunrise: f64); }   // the night that every later question gets
```

With d for what a panel gets in one night, n nights and e earlier light, `tonight` has the share min(d, n · d − e) and
as stacked what came after e. `next` and `expected` get these, and what `expected` answers gets e added again. With one
night that is today's sum. `carry_on` sets e to all that is stacked when the new night's end is more than 12 hours after
the end of the night the list last ran in, and else leaves it; a start from zero sets it to 0.

**US4**: `GET /api/imaging/plan/mosaic?target=&columns=&rows=&from=&until=`. Answer: `target`, `columns`, `rows`, `from`,
`until`, `grid` as in the view, `covers_arcmin`.

**US5**

```ts
// api.ts: PlanMosaic gets grid: { angle_deg, step_arcmin: [number, number], fixed, turn_deg? }, window?: [number, number],
// and step_arcmin becomes optional; PlanMosaicRequest gets nights? and grid?; PlanItem gets earlier_s? and earlier_subs?.
// mosaic.ts: Grid keeps `step?: number` for a typed one and gets `laid?: { angle, step: [number, number], turn?, fixed, window? }`.
export const cellOf: (grid: Grid) => [across: number, down: number];
// laid.ts
export const question: (grid: Grid, from: number, until?: number) => string;   // the route's path; times to 5 minutes
export const sizeOf: (arcmin: [number, number]) => string;                      // "82′ × 25′", "2.7° × 1.3°"
```

`Night` gets `laid`, the answers by their question. The mosaic's page asks from one small component, as `Telling` tells
the console the list (`crates/finder/web/src/stages/Night.tsx:211`). The page's functions stay pure: they read `Night`.

## What was read, tried and not run

- Read at e6f49080: the plan, its rule, store, scripted and real parts, the mosaic, the relation, the solving task, the
  pointing model, the simulator's sky and camera, the chat's tools, the page's mosaic and list, and every test that
  names a step, a panel's number or a mosaic's size.
- Calculated outside the repository: every number in the scenarios, from the formulas above written anew in another
  language; the cell against brute force at five angles; clean picture, crop and gaps for four layouts.
- Measured on two pairs of M42 of 26 December: the first pair lined up by hand lost 2 % where 4 % was calculated. In the
  long pair, about an hour each and laid 21′ apart by hand, where the rule takes 16.7′, 1540 square arcminutes are in
  every photo by the photos' own solves.
- Calculated and dropped: a wider way, with the frame over a cell for only half of a panel's time. The owner does not
  want spots with fewer photos.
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
- Every night takes every panel. The document first shared the panels out among the nights; two rows of its table still
  show that.
- The owner decided against the document's 20° of turn: the page goes on proposing all the time the night has.

## Shapes that existing tests pin

- `crates/finder/tests/mcp/imaging_plan_mosaic.rs:275` reads seven phrases in the README. All stay true and stay: the
  typed step is "numbered from the north-east corner", and a mosaic laid while the angle is unknown has panels "spaced
  so that they meet whatever angle the frame is at".
- `crates/finder/tests/mcp/imaging_plan_mosaic.rs:159` reads two phrases in the description of `set_imaging_plan`, and
  line 293 the beginnings of the glossary's entries **Mosaic** and **Panel**. They stay.
- `crates/finder/tests/console/imaging_plan_mosaic.rs:341` gives a typed step and reads `step_arcmin` 19 and
  `covers_arcmin` [57, 19] as whole numbers. JSON's 57.0 is not 57: write whole numbers without a decimal part (FR-008).
- `crates/finder/tests/console/imaging_plan_mosaic.rs:189` expects `unknown key angle`. The new key is `grid`.
- `crates/finder/tests/console/imaging_plan_stops.rs` and `crates/finder/tests/motion/imaging_plan_stop_first.rs` have parts
  of their own. The two new functions of `PlanSteps` need a default, or they do not compile.
- `crates/finder/web/src/viewfinder.test.ts:399` gives a mosaic's columns and rows only in its `request`. Count the grid's
  places from there.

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
   stopped for FR-012 has no stack and must not count as failed (`complete_run`, `crates/finder/src/imaging/plan.rs:824`).
8. **`rule::done` and the 540 s.** `next` starts no run with less than 240 s and 300 s before the end of its span. A
   window shorter than that is none, and the alert of FR-015 goes by what `next` would start.
9. **The tick asks once a second.** FR-012 and FR-014 look at one time, now. Only `begin` and the end of a run work out
   windows, for the 24 hours of FR-015.
10. **A window ends the run, not its share.** `next` still asks for all the time that is left, so that a run that starts
    late in a window is stopped by FR-014. `expected` cuts at the span's end by itself.
11. **`grid.fixed` goes by a stacked photo, `report.stacked`**, not by a saved stack and not by `stacking_since`.
12. **An angle has no end at 360.** Unwrap from one minute to the next by the nearer way before taking least and
    greatest. Near overhead the frame can turn by nearly half a turn within a minute.
13. **A pending mosaic in the file.** `restore_mosaic` reads the request with the free `validate`, which refuses one with
    neither step nor grid (`crates/finder/src/imaging/plan/store.rs:332`). Read it with the kept grid.
14. **`drawField`'s `angle` turns the camera's outline, not the stars** (`crates/finder/web/src/sky/fields.ts:84`). Turn the
    canvas in `Field` of `crates/finder/web/src/parts/Chart.tsx`, clockwise by the grid's angle, before the field is
    drawn, and keep the panels upright.
15. **The page has two orders.** Laid panels go by the part of their share they had on earlier nights, then by number. Those with a typed step go west first, as the console takes
    them. `crates/finder/web/src/rule.test.ts` plays both.
16. **`finished.ts` remembers finished panels by the mosaic's step** (`crates/finder/web/src/finished.ts:16`). Give a laid one
    a name of its own from angle and steps, and leave the older name as it is, or phones forget what they know.
17. **Panels a finger finds.** `gridOn` makes a panel at least 56 pixels by its step. With two steps the smaller one
    counts, as far as the window has room.
18. **The script's targets set 50,000 s after T** unless a test gives them spans of its own
    (`crates/finder/src/imaging/plan/script.rs:407`). The next window of US3-S8 lies later than that.
19. **A question for every tap.** Tapping through lengths must not ask the route each time: wait until the taps have
    stopped for a quarter of a second, and show the last answer's size only for the grid it was given for.
20. **`rule::done` is asked two things.** Whether a panel has had its night (`next`, `expected`, the alert) and whether it
    has had its share (`done` in the view, `check_carry_on` in `crates/finder/src/imaging/plan.rs:1122`). Ask it of
    `tonight` for the first and of all nights for the second.
21. **`begin` forgets the night before.** It puts the fresh state in place of the old one
    (`crates/finder/src/imaging/plan.rs:1191`). Compare the two nights' ends in `carry_on`, before that. The end of the
    same night is worked out anew each time and may differ by a second: more than 12 hours later is another night.
22. **The list itself is not sorted.** The page and the plan's file find a panel by its place in it. Only what `next` and
    `expected` are given has the order of FR-013.
23. **A mosaic's row counts finished panels** (`crates/finder/web/src/got.ts:44`). After the first of two nights none is
    finished, and it must not say "0 of 2 panels".

## Risks

- **Few panels over a long night.** The page proposes all the time the night has, by the owner's word. Six panels of M42
  over four hours around due south cover at least 47′ × 49′, less than M42 itself. The size on the page is what tells.
- **Waiting looks like a fault.** On another night a list with only a mosaic on it may wait for hours, or end early. The
  console's message, the alert, `window` and the page's hour are there for that.
- **The first long move of a night.** Before the base's lean is fitted, the forecast can be some degrees off. The first
  solve on the target corrects it before the grid is fixed; at worst a panel is begun twice.
- **A wrong solve** can move the grid or stop a panel. The scale has the same weakness today. The next right solve
  corrects the angle; the times are worked out again after every run.
- **The page's own forecast** follows the console's rule in a second language. US5-S9 guards it.
- **Two other drafts write some of the same files**: 099 (`README.md`, `GLOSSARY.md`, `api.ts`, the test binaries' module
  lists) and 100 (`plan.rs`, `README.md`, `GLOSSARY.md`, `guide.ts`, `got.ts`, `api.ts`).

## Size estimates

Raw bytes of each story's change, against a line of about 47 KB: US1 22 KB, US2 38 KB, US3 42 KB, US4 32 KB, US5 39 KB,
US6 28 KB. If US5 grows past the line, the panel numbers (FR-021 and owner approval 5) go into a story of their own
before it. If US3 does, FR-025 with US3-S16 to US3-S18 becomes one after it.

## Outside the factory

- **Before the kit goes to the telescope**: on the simulated telescope, with its camera turned to 45°, a pair of 10
  minutes each, one begun an hour late, and one over two nights. From the saved stacks' own solves: at most 10 %
  cropped and no gap (SC-001).
- **On the telescope**: the M42 pair again, 6 photos each. Pass: within 2° of the forecast, at most 10 % cropped, no gap
  (SC-002). Then an hour each, then a second night carried on. For long panels take every photo's own solve: a stack does
  not say how many photos reached each spot, and its corners hold only a few.
- **Landed specs whose text changes**: 095 FR-001 to FR-004 and FR-007 describe what this spec replaces. Their text is
  left as it is. It is changed only together with lines that say that their stories are not to be built again.

## Prerequisites before this spec is flipped to ready

1. The four decisions are made. The owner approves the six groups of test changes in spec.md.
2. Somebody other than its author reviews the three files as if they were wrong.
3. `main` is looked at again: the lines cited here are those of e6f49080. If 099 or 100 lands first, their changes to
   the shared files are read before the record is written.

## Refinement Record

Not written yet. It is made with the review, on the commit the stories will start from.
