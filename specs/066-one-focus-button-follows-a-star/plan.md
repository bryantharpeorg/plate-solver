# Implementation Plan: One Focus Button Follows a Star

**Branch**: `066-one-focus-button-follows-a-star` | **Date**: 2026-11-30 | **Spec**: `spec.md`

## Summary

One Focus button on the Imaging page, two automatic stages. `POST /api/imaging/focus` gains
`star`: 033's aid starts **Rough**, taking binned whole-sensor frames, each picked
(`focus::star::pick`: the brightest compact unsaturated star in the middle, no larger than
the window holds three times over) and, while no star is found, kept with its brightest
spot's close-up for the page; at the first star found it goes **Fine**: a window of 256
sensor pixels round the star, each window frame measured on its own linear samples
(`focus::star::measure_window`, a half-flux diameter), the middle of the last five shown,
and a pass through focus with a rise on both sides (033 FR-018). One rule moves it back to
Rough: three window frames in a row that read no star within the window's limits (no
star, one grown too large, one jumped away). `Pick another star` takes the next. The
observer's stop while Fine reads the field once (a region fixed by hand, else 033's search
and its best tile, read until settled, judged and noted as 033's aid notes; on a sparse
field the whole frame shown and nothing noted), so the focus record stays the imaging
solver's and 062's step and every run's check keep their measure. A check whose region
holds too few stars reads the whole sensor, as 068 reads a sub; the run's focus pause opens
a star run and changes no region. MCP takes `star`; the README, glossary and tour name the
focus star and the field read; the page's Focus block shows Rough and the star; the preview
block shows other pages' preview frames, and the Imaging page says what a Take imaging
frame costs while they run.

## Technical Context

- **Language**: Rust (stable, the factory toolchain), TypeScript (React 19, Vite, Vitest,
  Playwright) for `crates/finder/web`.
- **Crates touched**: `crates/finder` only. No `Cargo.toml` or `Cargo.lock` change, no new
  crate, no `unsafe`.
- **Frames**: the ASI071's are 4944 × 3284, 16-bit, RGGB, BZERO 32768, saturating at 65528,
  at 0.547″ a sensor pixel on the 400P; the simulated imaging camera's are 1236 × 822, RGGB.
  A cell is a 2 × 2 mosaic cell (sum), so the measure needs no debayer.
- **Where it runs**: the console, inside 033's aid task, one `spawn_blocking` decode a frame
  (`star_frame`); the measure is a function of a `Plane`, no clock, no camera.
- **Testing**: `cargo nextest` for the measure on drawn frames and for the run on the
  simulator over an in-memory link; Vitest and Playwright for the page. No fixture file.
- **Constraints**: no host name, network name, place, observer coordinates or machine timing
  in any committed text; field evidence is "a field night".

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and the plate solver are untouched. The focus record, the region search and every judged reading stay the imaging solver's (033's `read` and `find_region`, unchanged); the star's own number is shown and judged against nothing. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. The replaced tests are owner approval 3, each replaced by a scenario that asserts the new behaviour (§ Refinement Record); every other existing test passes unchanged (run at 904c8a22: § What was run). `playwright.config.ts` gains two list entries. |
| III. Tests first, independent expectations | Oracles: a Gaussian's half-flux diameter 2·√(2 ln 2)·σ on drawn stars integrated over each sample; the simulator's star width at the focus error; scripted solvers' stated measures; the scenarios' words. No test reads a constant of `focus::star` for an expected value. An independent working of the measure from FR-001 to FR-003 agrees with the probe's to the sixth decimal (§ What was run). |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no network): the repository's survey, § 6 Focus (`docs/research/2026-11-15-imaging-camera.md:203`), whose half-flux diameter "handles stars so far out that they are rings" (`docs/research/2026-11-15-imaging-camera.md:206`) and whose PHD2 recipe gives the snr's √n (`docs/research/2026-11-15-imaging-camera.md:211`); the imaging solver ASTAP's `-analyse`, already the record's measure, which reads no star above 20 px and no donut (`docs/research/2026-11-15-imaging-camera.md:146`; run: no star on the night's donut frames); `reference-solutions/cedar-detect`, whose `StarDescription` gives a centroid and peak and no size (`reference-solutions/cedar-detect/src/algorithm.rs:503`) and whose detection is tuned to small stars; `reference-solutions/cedar-solve`, a solver; the crate sources in `~/.cargo/registry`, which hold image codecs (`image`) and no star-size measure; and 051's `finder_focus::measure`, a sub-pixel half-flux diameter of 8-bit raw frames at the scope node's centroids in 33-pixel boxes (`crates/finder/src/finder_focus.rs:38`, `crates/finder/src/finder_focus.rs:58`), which cannot hold a donut and needs centroids the imaging camera's frames do not have. PHD2 (C++, BSD), N.I.N.A. (C#), Ekos (C++, GPL) and SharpCap (closed) are applications, not libraries; their methods are taken (a local annulus, the snr), not their code. Taken: none as a dependency. No licence changes. |

## Project Structure

```text
crates/finder/src/imaging/focus.rs           US1: `pub mod star;`
crates/finder/src/imaging/focus/star.rs      US1 new (measure, window); US2 adds (candidates, pick, Running);
                                             US4 adds (pick_other)
crates/finder/src/imaging/focus/run.rs       US3 (star run, view); US11 (Rough's frame and close-up);
                                             US4 (lost, pick route); US5 (field read);
                                             US6 (check's whole sensor, for_run)
crates/finder/src/imaging/routes.rs          US4: POST /api/imaging/focus/pick
crates/finder/src/lib.rs                     US3, US4: the route list
crates/finder/src/imaging/run/console.rs     US6: open_aid opens the star window for the run
crates/finder/src/mcp/tools.rs               US7: `star` in the schema, the description
crates/finder/README.md, GLOSSARY.md, docs/console-tour.md   US7
crates/finder/tests/console/imaging_focus_star.rs       US1 new; US2, US4 add
crates/finder/tests/console/imaging_focus_star_run.rs   US3 new; US11, US4, US5, US6 add
crates/finder/tests/console/main.rs          US1, US3: `mod` lines
crates/finder/tests/mcp/imaging_focus_star.rs  US7 new; tests/mcp/main.rs its `mod` line
crates/finder/tests/mcp/imaging_focus.rs     US7: the listing test replaced
crates/finder/web/src/api.ts, components/FocusBlock.tsx, FocusBlock.test.tsx,
  FocusTool.test.tsx, e2e/tools-focus.spec.ts, dist                    US8
crates/finder/web/e2e/imaging-focus-star.spec.ts, playwright.config.ts,
  DESIGN.md, .impeccable/design.json                                   US9
crates/finder/web/src/components/PreviewBlock.tsx, PreviewBlock.test.tsx,
  ImagingPage.tsx, ImagingPage.test.tsx, e2e/imaging-preview.spec.ts, dist   US10
```

## Interfaces

### `crates/finder/src/imaging/focus/star.rs` (US1 new; US2 and US4 add)

```rust
pub const SATURATED_SHARE: f64 = 0.98;   pub const INNER_SHARE: f64 = 0.75;
pub const FOLLOW_PX: f64 = 96.0;         pub const APERTURE_TIMES: f64 = 3.0;
pub const LOST_SNR: f64 = 5.0;           pub const WINDOW_TIMES: f64 = 3.0;
pub const WINDOW_PX: u32 = 256;          pub const WINDOW_UNIT_PX: u32 = 64;
pub const LARGEST_PX: f64 = WINDOW_PX as f64 / WINDOW_TIMES;   // 85.33
const SUB: usize = 3;  const BINS_PER_CELL: f64 = 20.0;   // FR-002's parts and bins
pub struct Plane { pub width: usize, pub height: usize, pub cell_px: f64, /* cells, flags */ }
impl Plane { pub fn new(samples: &[u8], width: u32, height: u32, bits: u32,
                        bayer: Option<&str>, binning: u32) -> Self; }
pub struct Measure { pub px: f64, pub x: f64, pub y: f64, pub flux: f64, pub snr: f64, pub saturated: bool }
pub enum Star { Measured(Measure), Lost { snr: f64 } }
pub fn measure_window(plane: &Plane, expect: f64) -> Star;
pub fn measure_at(plane: &Plane, x: f64, y: f64, radius: f64) -> Star;
pub fn window(x: f64, y: f64, width: u32, height: u32) -> (u32, u32, u32, u32);
// US2 (uses 033's aid::{BEST_KEPT, NEAR_FRACTION, RISE_FRACTION})
pub const BLOCK_CELLS: usize = 4;  pub const SCALES: [usize; 7] = [1, 2, 4, 8, 16, 32, 64];
pub const MIN_SNR: f64 = 10.0;     pub const SOURCES_MEASURED: usize = 40;
pub const COMPACT_SHARE: f64 = 0.5; pub const MIDDLE_SHARE: f64 = 0.5;
pub const EDGE_PX: f64 = WINDOW_PX as f64 / 2.0 - FOLLOW_PX;   // 32
pub const MEDIAN_FRAMES: usize = 5; pub const HISTORY: usize = 120;
pub struct Candidate { pub x: f64, pub y: f64, pub px: f64, pub flux: f64, pub snr: f64,
                       pub saturated: bool, pub edge: bool, pub middle: bool }
pub fn candidates(plane: &Plane) -> Vec<Candidate>;
pub fn pick(plane: &Plane) -> Option<Candidate>;
pub struct Running { /* last five sizes, the last 600 shown sizes, history, frames */ }
impl Running { pub fn new() -> Self; pub fn push(&mut self, star: &Star) -> Option<f64>;
  pub fn median(&self) -> Option<f64>; pub fn held(&self) -> usize; pub fn best(&self) -> Option<f64>;
  pub fn passed(&self) -> bool; pub fn found(&self) -> bool; pub fn frames(&self) -> u64;
  pub fn history(&self) -> Vec<Option<f64>>; }
// US4
pub fn pick_other(plane: &Plane, before: &[(f64, f64)]) -> Option<Candidate>;
```

A candidate is followable when it is neither saturated, nor at the edge, nor larger than
`LARGEST_PX` (FR-006). `found` is 033's `aid::Aid::found_again` (`crates/finder/src/imaging/focus/aid.rs:332` at
cff604b0) on the shown sizes, with 033's constants; `passed` the latest shown size at least
`RISE_FRACTION` above the best.

### `crates/finder/src/imaging/focus/run.rs` (US3, US11, US4 to US6)

- US3: `FocusAsk` gains `#[serde(default)] pub star: bool`; the refusal of FR-008 comes
  right after `give find or tile, not both` (`crates/finder/src/imaging/focus/run.rs:437`
  at cff604b0). `pub const ROUGH_BINNING: u32 = 2`. `AidView` gains `stage:
  Option<&'static str>` and `star: Option<StarView>`, each left out when `None`;
  `StarView` holds FR-010's fields, `window` a `RoiView`. The run holds `stage`,
  `star: Option<StarRun>` (window, `Running`, place, last size, saturated, lost, picks,
  frame id) and `star_frames: u64`, counting Rough and window frames; `readings` is the
  aid's readings plus `star_frames`. `steps`
  (`crates/finder/src/imaging/focus/run.rs:614` at cff604b0) hands a star run to a
  `star_steps` after remembering the settings, and `with` gives it the remembered settings
  whatever its ending; Rough sets the whole sensor at `ROUGH_BINNING` and takes frames until
  the pick finds a star; `star_frame` decodes a saved frame into a `Plane` in
  `spawn_blocking`; `set_window` sets the window through the lease and, at a pick, a new
  `StarRun` with `picks` one more.
- US11: `AidView` gains `rough_frame: Option<u64>`, left out when `None`, and the run holds
  it, forgotten at Fine; `star_frame` also makes a Rough frame's close-up
  (`preview::crop` and `preview::jpeg`, as 058 makes a preview frame's) in the same
  blocking step, and a Rough frame whose pick finds none keeps it in the imaging state's
  crops (the last `PREVIEWS_KEPT`) and its id as `rough_frame`.
- US4: `pub const LOST_FRAMES: u32 = 3`; `note_star` reads FR-012's limits (`LARGEST_PX`,
  `FOLLOW_PX` from the last place) and counts any other window frame lost, back to Rough at
  `LOST_FRAMES`; `PickAsk {}`, `deny_unknown_fields`. The run holds `repick: bool` and
  `picked: Vec<(f64, f64)>` (where each star picked was last measured);
  `Imaging::focus_pick(PickAsk) -> Result<ImagingView, Refusal>` sets `repick` under the
  lock while Fine, and `star_steps` takes it between frames, back to one Rough frame picked
  with `pick_other`.
- US5: `AidView` gains `field: bool` and `whole: Option<WholeView>`, each left out when
  false or empty; `WholeView { px: f64, stars: u32 }`. A `field_read` clears the stop, sets
  `field`, reads a kept `fixed` region or searches, and reads as a check reads; `search`
  gains a `Found::Whole(FocusReading)` for the whole frame's read when no tile is best or
  far out (`Found::None` at `crates/finder/src/imaging/focus/run.rs:657` is where 033's aid
  ends `no_region`; a run that is not a check keeps doing so for `Found::Whole`). `note`
  keeps one critical section; it notes when the run is not a check or is a field read, its
  `found` the aid's or the star's. The field read begins at a stop while Fine only; a stop
  while Rough ends `stopped`.
- US6: `AidView` gains `whole_sensor: bool`, left out when false; a check marks it and sets
  the whole sensor as its region of interest at its first frame of too few stars, or at
  its start on `Found::Whole`. `FocusAsk` gains `#[serde(skip)] pub for_run: bool`; a star
  run with it ends `stopped` at any stop, with no field read.

### `crates/finder/src/imaging/routes.rs` and `lib.rs` (US3, US4)

`.route("/api/imaging/focus/pick", post(post_focus_pick))` after the focus route
(`crates/finder/src/imaging/routes.rs:35`), under `SessionWrite`, its body
`Result<Json<PickAsk>, JsonRejection>` read as `post_focus` reads its own; the crate doc's
route list (`crates/finder/src/lib.rs:43`) names `star` (US3) and the new route (US4).

### `crates/finder/src/imaging/run/console.rs` (US6)

`open_aid` (`crates/finder/src/imaging/run/console.rs:613`) passes
`FocusAsk { star: true, for_run: true, ..Default::default() }` where it passes
`FocusAsk::default()` (`crates/finder/src/imaging/run/console.rs:618`). `check` and
`close_aid` are unchanged.

### MCP (US7)

`FocusAidArguments` (`crates/finder/src/mcp/tools.rs:236`) gains `star: Option<bool>`;
`set_focus_aid` already parses the rest of its arguments into `FocusAsk`
(`crates/finder/src/mcp/tools.rs:967`), so only the schema and the description change.
The count `sixteen tools of its own` (`crates/finder/README.md:127`) stays true.

### The page (US8 to US10)

- `api.ts`: `FocusStar`, `FocusWhole`, the aid's `stage`, `rough_frame`, `star` (with
  `frame_id`), `field`, `whole` and `whole_sensor`, and `postImagingFocusPick(body)`;
  `postImagingFocus` already takes a body.
- `FocusBlock.tsx` (US8): the select and its `TILES` go; `Focus` sends
  `{"exposure_ms": N, "star": true}`; a `StarPart` renders FR-026's lines from `aid.star`;
  the ending lines of FR-027 sit beside 033's `Focus aid stopped.` and `Focus check done.`
  (`crates/finder/web/src/components/FocusBlock.tsx:191`). US9 adds Rough's part (FR-028),
  read from `aid.stage` and `aid.rough_frame`, the star's state lines and the window
  picture from `star.frame_id`.
- `PreviewBlock.tsx`: `export function PreviewBlock({ view }: { view?: ImagingView })`;
  its existing tests render it without a view and pass unchanged. The cost line sits by
  `Take imaging frame` in `ImagingPage.tsx` (`crates/finder/web/src/components/ImagingPage.tsx:272`).

## What was run and what was read

**The probe** (`probe/066`, cut from 21d5354a, never pushed): 5e959e43 and 67d83d1b (the
measure, the pick, `Running`), 770ff1d3 (a harness for the night's frames, removed again at
cda2402a and kept outside the repository), 61189c48 (the star run, the view, `star` on the
route), 4481bc56, 4ea8a858 and 640ef6ec (the field read, the check's whole sensor, the
focus pause), 15f08375 (tests: the cover); then the fold of the cynical review: 65a77738
(tests first, and the four real cuts and their `.gitattributes` line removed: eight new or
changed tests fail on the code before, one for each rule the fold changes), d4a5a998 (the
rules: a rise on both sides, the field read only at the observer's stop and never over a
fixed region, no field read in a run's pause, a check with no region on the whole sensor,
the pick route, `at`, `pick_other` and `pick_near` (`at` and `pick_near` since dropped with
the pick by hand), `readings` that never go down, `star`
left out once the field read begins, the window to the sensor's far edge and `EDGE_PX`) and
fb96669e (the view's doc). Each fold rule was then mutated once and a scenario failed on
each of the eleven mutations. At fb96669e every Rust command of `lint` and `test` passed
(1,693 tests and the doc tests). The page's commands were not run: no page file was touched.

**Found by the probe and not by the review:** a star within the bottom 54 rows of the
simulated sensor could not be held in its window, since the corner was held to whole 64s
(822 is not a multiple of 64); `Pick another star` followed a neighbour instead. FR-004 now
lets the corner reach the far edge at an even pixel, and FR-006 makes a star within 32 px
of the edge an edge star (US1-S5, US2-S1, mutations 10 and 11).

**An independent working** of the measure in Python, written from FR-001 to FR-003 and the
drawn frame's definition, outside the repository, reads US1-S1's five frames to the sixth
decimal of the probe's `px`, `x`, `y` and `snr` (σ 1.5: 3.998197 px; σ 2.5: 6.096174 px;
σ 8.0: 18.946133 px).

**Run on the night's frames** (the probe's harness, release build, the frames outside the
repository; the imaging solver's figures from the field review's own run of it):

| Frame | The pick | One star, px (whole frame / window) | Imaging solver, whole frame |
|---|---|---|---|
| Pleiades 1 s, gain 0 (`no_region`) | Alcyone, 200 px from the centre | 14.8 / 15.1 | 15.6 px, 11 stars, no tile |
| Pleiades 1 s, the next | Alcyone | 15.4 / 15.7 | 16.6 px |
| Pleiades 4 s (Alcyone saturated) | the next Pleiad | 14.6 / 14.7 | 17.0 px |
| Pleiades 2 s, gain 120 | a Pleiad | 16.4 / 16.5 | 16.2 px |
| Saturn's field, 1 s | a star, not the planet | 15.4 | 16.4 px, 7 stars |
| first measurable far-out frame | a star | 15.0 | 17.0 px, 11 stars |
| M42 1 s sub, sharp / soft | a star | 6.3 / 11.1 | 9.4 / 13.6 px |
| M45 5 s sub | a star | 10.5 | 11.4 px |
| M42 5 s sub | a nebula knot, 31 px, saturated in the window | — | — |

Window readings stayed within 2 % of the whole frame's and moved under 2 % with window
offsets up to 47 px. Every frame's search and measure took a small share of one frame's
exposure (the probe's log; no timing is written here).

**The far-out frames** of the night (six, 1 s at gain 0) held donuts too faint against
the sky for the pick or the measure; the owner's call is that Focus does not measure donuts,
so they are Rough's, judged by eye (spec.md § Clarifications).

**The gap to the imaging solver** (minor 9; ASTAP's `-extract 30` on each frame prepared as
the console prepares it, every star it lists read with `measure_at`):

| Frame | Solver, whole frame | The measure ÷ the solver, same stars | Solver: middle stars / the rest |
|---|---|---|---|
| M42 1 s, sharp | 9.4 px | 0.89 | 8.3 / 9.6 px |
| M42 1 s, soft | 13.6 px | 0.93 | 13.2 / 13.6 px |
| M45 5 s | 11.4 px | 0.90 | 10.4 / 11.5 px |
| Pleiades 1 s | 15.6 px | 1.04 | 14.5 / 15.8 px |
| Pleiades 4 s | 17.0 px | 1.06 | 14.8 / 17.2 px |
| Saturn's field | 16.4 px | 0.98 | 15.9 / 16.6 px |

The measure of the sharp sub's middle stars is 6.6 px: small stars read large on the
solver's half-size copy, and the middle reads under the coma of the rest.

**The probe from this text** (round 1, `probe/066-r1`, base 0deb7b99, ten stories built
from the trio alone, tip cbe52df1): every scenario of US1 to US10 has a test that failed
before its story and passed after, every existing test passed unchanged but owner approval
3's, and every `lint` and `test` command passed at each story's tip, the page's and the
browser run's among them; 24 mutations, all bitten but three (the background over the whole
window, near-equivalent on every drawn frame; a planet picked, bitten once US2-S5 was added;
the window not moved after drift, bitten once US4-S5 was added). It found five blocking and
nine clarity defects, each folded here (§ The fold of the probe).

**The fold of the probe** (its fourteen defects and the owner's calls of 2026-11-30
evening, built on `probe/066-r1` after cbe52df1, each changed rule with a test that failed
before it and a mutation it bites):

| Defect | Fold |
|---|---|
| R1-1 (blocking): a star run had no mark before its first pick | `stage` from the start of a star run (FR-010); the block words a run by it (FR-028, US9-S1) |
| R1-2 (blocking): the tap image's name matched 031's `/^Imaging frame /` | the pick by hand is dropped (the owner's call); no Focus image is named so |
| R1-3 (blocking): the window picture read the view's frame, nearly always exposing | `star.frame_id`, its picture `/api/imaging/frames/N/preview.jpg` (FR-010, FR-028, US9-S2) |
| R1-4 (blocking): one toggle broke 058's `Start preview frames` test | 058's button stays; a second button stops another page's frames (FR-035, US10-S1) |
| R1-5 (blocking): another page's last preview frame showed for ever | shown until its exposure plus 5 s pass with no newer one (FR-033, US10-S5) |
| R1-6: US6-S3's `frame_id` and `at` are focus.json's | US6-S3 reads `focus.json`'s `region` |
| R1-7: US4-S5's place Q | gone with the pick by hand; US4-S5 is the jump |
| R1-8: size keys and `star` unsaid before and after | FR-010: absent until measured; `star` only while Fine |
| R1-9: T010's unobservable 400 | dropped |
| R1-10: no planet or glow scenario | US2-S5, a glow |
| R1-11: a jump inside a run | FR-012's limits: a lost frame, three go back to Rough (US4-S5) |
| R1-12: sizes | re-measured (§ Plan traps 1) |
| R1-13: US7-S2 passes before US7 | T019 says so |
| R1-14: US10's tests fail typecheck first | T028 says so |

**The fold's commits** (seventeen on `probe/066-r1` after cbe52df1, tip 904c8a22, each
story's tests first and failing on the code before): US1 9b4ac5cc, 1b12ba87 (`WINDOW_PX`,
the 256 px window); US2 475e21c6, 239137ff, f71e43fa (`LARGEST_PX` in the pick, the glow);
US3 5c1acc4d, f0c57bdd, d19dbfe9 (Rough then Fine, `stage` and `rough_frame` in place of
the probe-only `star_run`, no `no_star`, `frame_id`); US4 6f5413d3, 8b9cb905 (FR-012's
size and place limits, the pick only while Fine, the field read only from Fine, no `at`,
`PlaceAsk` or `pick_near`); US8 9bde7f1d, 95310c04; US9 243ebb52, 31494fef, 8e8f3b36 (Rough's
view, the state lines, the window picture from `frame_id`, the design words); US7 1157545b
(the words); US10 904c8a22. Measured on the probe: US1-S2 reads −3.07 % of
H(36); US2-S2's σ 28 star −5.62 % of H(28), σ 40's candidate 93.85 px and no pick; US2-S5's
glow is 70.7 px across and brighter than the star, so the compact test, not the size rule,
keeps it out; at focus error 45 the window reads 92.6 to 93.7 px, every frame lost, and the
largest `star.lost` shown is 2 (US4-S4); a push of −0.06° in turn moves the star 74.6 px and
the window follows, and one of −0.22° in tilt moves the field 362.6 px, landing another star
83 px from the window's centre but 106 px from the last place, so three frames are lost and
Focus goes Rough, then Fine with `picks` 2 (US4-S5). **Mutations**, each bitten: the console's
thirteen (a pick of a star over `LARGEST_PX`, US2-S2; the window frame's size check off,
US4-S4; its place check off, US4-S5; the window not moved after a drift, US4-S5; a Rough pick
that finds none ends the run, US3-S3; Rough at the smallest binning, US3-S3; no close-up kept,
US11-S1 (the probe's US3-S3, which held it); a stop in Rough reads the field, US4-S4; Rough
frames not in `readings`, US3-S3; `stage` never `rough`, US3-S3; the compact test off,
US2-S5; the pick route answering in Rough, US4-S4; Rough after one lost frame, US4-S4) and
the page's fourteen (US8-S2 to S4, US9-S1, US9-S2, US10-S1, and the probe's own checks of the
`{}` pick and of `photo`, now in US8-S3, US9-S1 and US9-S2). **Gates** at 904c8a22: `lint`
and `test` pass (nextest 1,699 of 1,699, the doc tests, typecheck, format, Vitest 646 of
646, the build, `dist` clean, Playwright 47 of 47), and cargo-deny and cargo-machete pass;
every existing test passes unchanged but owner approval 3's.

**Read** (at 21d5354a): 033's spec and its aid (`crates/finder/src/imaging/focus.rs`,
`crates/finder/src/imaging/focus/aid.rs`, `crates/finder/src/imaging/focus/run.rs`), 054's notes and pause, 041's and 042's run focus part and pause, 051's
Tools block and its tests, 058's preview block, 062's stage 2 draft (read only, its
`imaging_focus` step, FR-016), 068's draft (read only, its decision 1 and FR-001), the
field review of the night's stars and the triage, the mockups and the owner's choice, the
constitution, the glossary, the ADRs and `ergane.yaml`.

**Read again at cff604b0** (065 and 068 landed on 21d5354a): no file this trio cites at a
line changed but the README, whose cited line (`crates/finder/README.md:127`) did not move.
065 touched only `crates/scope-node`. 068's landed gate
(`crates/finder/src/imaging/stack/service.rs`, its US1) reads a sub over the whole sub when
`focus::read` answers that the kept region held too few stars to measure, or when the
region does not lie inside the sub, and gives a sub with too few even there no focus
reading; decision 6's and FR-019's words match it, the check ending `unmeasurable` where
the sub goes on. 068's tests that touch files this trio writes or words it changes
(`crates/finder/tests/console/main.rs`'s two `mod` lines, the README's `## Live stack` lines,
`DESIGN.md`'s night filter sentence) hold against this trio's text, and its focus-aid test
(`stack_unmeasured`) starts a `tile` aid and stops it, which this trio leaves as 033 has it.

## Read from the diff, not from a test

- `star_steps` removes each window frame's file as 033 FR-024 does (it takes frames through
  033's `one_frame`).
- The window is set through the lease, never around it.
- The field read's frames are the purpose `focus`.
- `crates/finder/src/imaging/focus/star.rs` holds no clock, camera, file or `async`.
- `for_run` is never read from a body (`#[serde(skip)]`).
- Rough's close-up is drawn at its own size, one picture pixel to one screen pixel (FR-028):
  no scenario measures the drawn size.

## Shapes that existing tests pin

- `FocusAsk` is `deny_unknown_fields` (`crates/finder/src/imaging/focus/run.rs:47`): `star`
  must be a declared field, so `{"star": true}` before US3 answers 400; `at` is never
  declared, so it answers 400 (FR-014, US4-S2).
- 033's US8-S1 (`a_check_ends_at_its_first_unmeasurable_frame`) asserts `readings` 1 for a
  kept tile with too few stars: FR-019 does not count that frame (run: passes unchanged).
- 054's `going_on_anyway_mid_exposure_at_a_short_settle_gives_the_whole_sensor_back` waits
  for `focus.aid.readings` at least 1 during the pause: a star run counts its frames in
  `readings` (FR-010; run).
- 041's `own_focus_part_passes_pauses_opens_aid_and_checks_after_refocusing` asserts
  `focus.aid.check` false while paused and `good` after the resume: the run's own check
  follows the star window's close (run).
- 033's MCP listing test pins `set_focus_aid`'s keys and description: replaced (US7-S1).
- The README sentence `The imaging camera has sixteen tools of its own` is pinned by four
  tests: no tool is added.
- `PreviewBlock`'s tests render `<PreviewBlock />`: the `view` prop is optional. 058's
  "shows the Preview frames block after Imaging frame on the Imaging page"
  (`crates/finder/web/src/components/PreviewBlock.test.tsx:222`) shows a preview frame the
  block never asked for and asserts `Start preview frames`: that button stays, and
  `Stop preview frames` for another page's frames is a second button (FR-035; probe r1).
- 031's `crates/finder/web/e2e/imaging.spec.ts:42` finds every image named
  `/^Imaging frame /`, strictly: no image of the Focus block is named so (probe r1).
- 033's block test reads a `finding` aid with no star as `Finding the focus region`: the
  block words a star run by its `stage`, never by a missing `star` (FR-028; probe r1).

## User Story 1 - The measure

`star.rs`'s `Plane`, the level, `measure_window`, `measure_at`, the circle iteration,
`window` and `LARGEST_PX`.

## User Story 2 - The pick and the shown size

`candidates`, the edge, the middle and followable, `pick`, `Running` with 033's pass.

## User Story 3 - The run, Rough then Fine

`star` on the route, Rough's frames, `star_steps`, `star_frame`, `set_window`, the view's
`stage` and `star`, `readings`. Rough's `rough_frame` and close-up are US11's: with them US3
measured 30,249 B (103.9 % of the line at × 1.35), without them 27,451 B (94.2 %).

## User Story 4 - Back to Rough, and another star

FR-012's limits and `LOST_FRAMES`, `pick_other`, the pick route, no `at`.

## User Story 5 - The field read

`field_read`, `Found::Whole`, `note`'s field rule, `field`, `whole`, a stop while Fine only.

## User Story 6 - The check and the pause

The check's whole sensor, `whole_sensor`, `for_run`, `open_aid`.

## User Story 7 - MCP and the words

The schema, the description, the README, the glossary, the tour.

## User Story 8 - The Focus block's one button

The one button, the star's size and history, `Pick another star`, the endings, `api.ts`,
`dist`.

## User Story 9 - Rough on the page, the star's states, the browser test and design words

Rough's view, the star's state lines and window picture, `imaging-focus-star.spec.ts`,
`playwright.config.ts`, `DESIGN.md`, `design.json`, `dist`.

## User Story 10 - The preview block

Other pages' preview frames and their second button, the cost line by Take imaging frame,
the stop.

## User Story 11 - Rough's frame for the page

`rough_frame` in the view while Rough, and each such frame's close-up kept among the crops
so `crop.jpg` answers it. It merges after US3 and before US4 (US4-S4 awaits a
`rough_frame`); it is numbered last so that no other story's number changes.

## Verification (every story, before proposing)

- **The factory gates** (`ergane.yaml` at cff604b0, as at 21d5354a):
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

1. **The earlier specs have landed:** every spec in `depends_on_landed`. Met at cff604b0
   (068 among them).
2. **`main` is still as read.** Met: read at cff604b0, after 065 and 068 landed (§ What was run
   and what was read), and again at 0c55f312 at the flip, after 071's US1 to US3 merged
   (one citation into `crates/finder/src/lib.rs` moved down a line; nothing else this spec cites moved). If `main` moves in a file § Project Structure names (062's stage 2
   and 071 are drafted beside it), re-read and re-run the validator.
3. **The owner decisions are settled and the approvals given.** Met: decision 4 is
   answered by the owner's calls of 2026-11-30 evening, and 1, 2, 3, 5 and 6 and every
   approval by the owner on 2026-12-01 ("all recs"), each with its recommendation.
4. **A cynical review and a probe build from this text alone**, each folded. Met: the
   review's round 1 and the probe's round 1 (cbe52df1) are folded, the probe extended with
   each folded rule to 904c8a22 (§ The fold of the probe), and each story measured on it
   (§ Plan traps 1).
5. **068's order at the flip.** Met: 068 landed at cff604b0. It last wrote
   `crates/finder/tests/console/main.rs`, the README, `DESIGN.md` and `dist`, so it is in
   `depends_on_landed` and those files' entries name its stories (§ Refinement Record);
   the two rules still call no code of each other (decision 6).

## Outside the factory

- **A field night** settles what the gates cannot: how far out Rough's binned frames still
  show a ring the observer can shrink, and at what size the pick first finds a star on the
  400P (Fine), so whether the pick's size gaps the owner accepted (§ Risks) are felt; the
  window's cadence on the scope node's link; the
  jitter of the middle of five at the night's seeing; and how far whole-frame readings sit
  from tile readings on the 400P against the record.
- **065 has landed** (at cff604b0), before that field night as needed: every window move
  writes binning and region of interest together, and the end's put-back meets the scope
  node's stale echo of the frame on the rig (065's fix), so without 065 a stop would leave
  the window as the settings and the next run would refuse to hold. The field kit that
  night needs a scope node built from 065 on.
- A motor focuser (the owner's EAF) is a later spec; `measure_window` and `Running` are its
  callable measure.
- 070's focus pause board compares the star's size with "Best tonight": tell 070 that the
  star's size is not the record's measure (§ Clarifications).

## Plan traps

They bind every story.

1. **One evidence budget.** *Check:* each story's whole diff stays under 60 % of 65,536 B
   (39,321 B), measured with `git diff <base> -- . ':(exclude)crates/finder/web/dist' | wc -c`
   from the previous story's tip. Measured on the probe at 904c8a22 (whole diffs, `dist`
   left out; × 1.35 for the factory's overrun, as a share of the line): US1 24,176 B
   (83.0 %), US2 18,682 B (64.1 %), US3 27,451 B (94.2 %), US11 9,591 B (32.9 %), US4
   26,739 B (91.8 %), US5 18,755 B (64.4 %), US6 15,373 B (52.8 %), US7 20,710 B (71.1 %),
   US8 27,139 B (93.2 %), US9 21,200 B (72.8 %; 80.0 % with round 1's probe-only window picture
   added whole), US10 14,669 B (50.4 %). The Rust stories
   are each a whole diff between files built for that story's start and end: the probe's
   final code less the later stories' parts, the same for its test files. US7 and US10 write
   files no other story writes, so theirs are the whole diff of those files from 0deb7b99.
   US8 and US9 share the Focus block and its tests: their whole diff together is 47,913 B,
   split by part as the probe's page report split it (round 1's whole diffs plus the fold's
   added and removed line bytes; the window picture and the state lines in US9). US3 with
   Rough's frame for the page measured 30,249 B (103.9 %), so that part is US11; alone it
   costs more than it saved (9,591 B), since every change in it carries its own context.
   US3, US8 and US4 are the tightest.
2. **`deny_unknown_fields`.** *Check:* US3's `FocusAsk` declares `star`; nothing declares
   `at`, which answers 400 (US4-S2).
3. **A star run is not a reading.** Its frames never reach `note`'s record branch; only the
   field read's settled tile reading does. *Check:* US5-S3 writes no `focus.json`.
4. **The view's record shows no `passed`.** It is in `focus.json`'s `record.tonight`, left
   out when false. *Check:* US5-S2 reads the file.
5. **Counting a star's frames in `readings`.** 054's pause test waits on it, and a pick must
   not lower it. *Check:* 054's tests pass unchanged; US4-S3.
6. **A run's pause reads no field.** Every way out of a pause closes the star window, which
   must not search or keep a region. *Check:* US6-S3; 041's and 054's pause tests pass
   unchanged.
7. **The window reaches the sensor's far edge.** 822 and 3284 are not multiples of 64.
   *Check:* US1-S5's (0, 3028, 256, 256) and (980, 566, 256, 256).
8. **Locators in the block's region.** *Check:* every page locator is inside the region
   `Focus` or `Preview frames`, or by the button `Take imaging frame`.
9. **Night mode.** The window picture and Rough's two pictures are photographs. *Check:*
   US9-S3 counts night pixels (Fine); US9-S1 and US9-S2 assert `photo`.
10. **No timing, place or host in committed text.** *Check:* the README's and the tour's
    words name no night, site or machine.

## Risks

- **Rings far out** are never measured: Focus stays Rough and the observer rough-focuses by
  eye on its close-up, with a longer focus exposure or more gain for faint ones.
- **The pick misses some sizes**: an independent working of FR-005 on single drawn stars of
  flux 4,000,000 finds none at σ 16, 30, 32 and 36 (H 37.7, 70.6, 75.4 and 84.8 px), while it finds
  σ 8, 12, 20, 24, 28 and 40: the compact test turns a star away when the box that stands
  out most is smaller than the star. Rough then lasts until the star shrinks to a size the
  pick finds; a field night says whether that is felt. Accepted by the owner on 2026-12-01
  (spec.md § Clarifications).
- **A nebula knot** is a compact source on a bright nebula: `Pick another star`.
- **The whole sensor in a check** reads the coma corners; near focus within a few percent of
  a tile on the night's subs (read from 068), so a check may say `slightly_soft` where a tile
  says `good`: a warning, and the run goes on.
- **A stop waits for the field read** (a search frame and at most nine tile frames).
- **068 and 062** read the record and the region; this spec keeps both rules and changes the
  region only at the observer's word.
- **071 shares six files**: 066 may build beside 071 (in flight, not landed), both append to
  `GLOSSARY.md`, `crates/finder/README.md`, `crates/finder/src/lib.rs`,
  `crates/finder/src/mcp/tools.rs`, `crates/finder/tests/console/main.rs` and
  `crates/finder/tests/mcp/main.rs`, and whichever lands second takes the other's lines.

## Refinement Record

Drafted on 2026-11-30 by a drafting session for the plate-solver operator seat against
`main` at 21d5354a, from a probe of that day on `probe/066`, and folded the same day through
a cynical review's round 1 with the probe extended to fb96669e, and a reading of 033, 041,
042, 051, 054 and 058, 062's and 068's drafts, the field review and the owner's choice. Then
built from the trio alone by the probe's round 1 (`probe/066-r1`, base 0deb7b99, tip
cbe52df1: every story, the page, preview, MCP and words among them) and folded with the
owner's focus calls, each folded rule built on that probe to 904c8a22 with a test that
failed before it and a mutation it bites, every `lint` and `test` command passing there; a
test marked run below ran there. US11 is US3's Rough frame for the page, moved out by US3's
measured size. Writes come from the task text. Re-anchored on 2026-12-01 onto `main` at
cff604b0, after 065 and 068 landed: no citation moved, and the entries for the four files
068 last wrote (`crates/finder/tests/console/main.rs`, the README, `DESIGN.md` and `dist`)
now name 068's stories, 068 added to `depends_on_landed`.
Shared writes name the spec story that last wrote the same file on `main`; within the spec,
each story's files written by an earlier one are ordered by `depends_on_merged`.
`docs/console-tour.md` was last written by a docs change, not a spec's story.
Decision 4 is answered by the owner's calls of 2026-11-30 evening, and decisions 1, 2, 3, 5
and 6 and every owner approval by the owner on 2026-12-01 ("all recs"), each with its
recommendation, which this record is written to. No open question is left in it: each
choice is an owner decision or approval in spec.md, all settled (§ Prerequisites 3):
decisions 2, 3 and 4 for US1 to US4 and US11; 1 for US5; 6 for US6; approval 3 for US7 and
US8; decision 5 for US10.

```yaml
version: 1
reviewed_revision: cff604b050f1b2e6f00cda848601e8f3c9466604
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "drawn 256 x 256 frames, seed 7, one Gaussian star of flux 400000 at sigma 1.5 (128.3, 127.6), 2.0 (126.7, 129.1), 2.5 (131.0, 124.5), 4.0 (120.5, 133.2) and 8.0 (128, 128), measure_window expecting H(sigma): Measured, px within 15, 10, 6, 6 and 6 % of 2 sqrt(2 ln 2) sigma, centre within 0.5 px, saturated false (run)"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "256 x 256, seed 11, a star of flux 4000000 sigma 36 at (130.5, 125.5), H(36) = 84.77 just under LARGEST_PX: measure_window expecting H(36) is Measured within 5 % of it (run; an independent working reads -3.07 %)"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "256 x 256, seed 3, a star of flux 300000 sigma 2.5 at (128, 128) and one at (188, 83): the second's px within 2 % of the first's, its centre within 0.5 px of (188, 83) (run)"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "256 x 256, seed 5, a star of flux 40000000 sigma 2.0 at (128, 128): Measured with saturated true; the same frame with no star expecting 10: Star::Lost (run)"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "window at (2472.5, 1442.3) and (20, 3280) on 4944 x 3284: (2368, 1344, 256, 256), (0, 3028, 256, 256); at (500, 300) and (1230, 815) on 1236 x 822: (384, 192, 256, 256), (980, 566, 256, 256) (run)"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "256 x 256, seed 21, a star of flux 600000 sigma 3.0 at (140.2, 118.7): expecting 15 within 6 % of H(3.0); expecting 8 and 30 within 2 % of that (run)"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/console/imaging_focus_reading.rs
        status: existing
        disposition: preserve
        assertion: "033's focus reading of the simulated solver, as 033 words it: focus::read is unchanged (run)"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "033's read, find_region, judge, Kept and their tests are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(imaging_focus_star::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus.rs
      - crates/finder/src/imaging/focus/star.rs
      - crates/finder/tests/console/imaging_focus_star.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/focus.rs
        other_spec: 054-focus-pause-gives-camera-back
        other_story: US2
        disposition: merge_order
        reason: "066 depends_on_landed 054, whose US2 last changed focus.rs (92e833da)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "066 depends_on_landed 068, whose US2 last changed console/main.rs (cff604b0)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "1200 x 800, seed 9, sigma 2.5 stars of flux 200000 at (600, 300), 400000 at (700, 450), 2000000 at (150, 150), 900000 at (4, 600), 1500000 at (1180, 400), and sigma 2.0 flux 60000000 at (560, 420): the pick within 1 px of (700, 450) with px within 8 % of H(2.5); the second candidate within 1 px of (600, 300), the third of (150, 150); every later one saturated or edge (run)"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "1200 x 800, seed 13, one star of flux 4000000 at (600, 400): sigma 40 (H 94.19), a candidate within 2 px with px above 85.33 (93.85) and pick None; sigma 28, picked within 2 px with px within 8 % of H(28) = 65.94 (-5.62 %); 800 x 600, seed 17, nothing: pick None (run)"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "Running: pushes of 20, 18, 30, 16, 15 and 14 px show 20, 19, 20, 19, 18, 16; a lost frame shows 16, history ends 16 then none; best 16, held 5, passed false, frames 7 (run)"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "Running: five of 16, a lost one, three of 20 (shown 20, passed true), three of 16 (shown 16, found false: one side only), three of 20 and three of 16: found true, best 16, frames 18 (run)"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "1200 x 800, seed 9, a star sigma 2.5 flux 400000 at (600, 580) and a glow of level 80, radius 50 at (600, 400), 70.7 px across and brighter than the star: the pick within 1 px of (600, 580) (run)"
        decision: "spec.md:US2-S5"
    preserved_behavior:
      - "US1's measure and its tests are unchanged"
      - "033's aid and its found are unchanged; Running reads its constants"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(imaging_focus_star::)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus/star.rs
      - crates/finder/tests/console/imaging_focus_star.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "the star rig at focus error 3: POST /api/imaging/focus {star: true} 200; at held 5 stage fine, star.px within 8 % of H(3) = 7.609, frame_id a number, window.width 256, settings.roi equal to the window, binning 1, frame.purpose focus, picks 1; turned to 6 until within 8 % of H(6) = 14.409: best_px below H(4) = 9.834, passed true (run)"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "{star, find} and {star, check}: 400 give star alone, without find, tile or check (run)"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "set_light_path cover true before POST {star: true}, await readings 3: the aid not ended, stage rough, no star, settings.binning 2, settings.roi.width 1236; cover false, await held 1: stage fine, picks 1 (run; on the code before, the run ended at readings 0)"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/console/imaging_focus_aid.rs
        status: existing
        disposition: preserve
        assertion: "033's aid starts, finds, runs, ends and refuses as 033 words it, with find, tile and {} unchanged (run)"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "POST /api/imaging/focus with {}, find, tile, check and exposure_ms behaves as 033 and 054 say"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(imaging_focus_star_run) | test(imaging_focus_aid)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/src/lib.rs
      - crates/finder/tests/console/imaging_focus_star_run.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/focus/run.rs
        other_spec: 054-focus-pause-gives-camera-back
        other_story: US3
        disposition: merge_order
        reason: "066 depends_on_landed 054, whose US3 last changed focus/run.rs (f72b77d2)"
      - path: crates/finder/src/lib.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US1
        disposition: merge_order
        reason: "066 depends_on_landed 060, whose US1 last changed lib.rs (6b6aa571)"
    open_questions: []
  US11:
    tests:
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "set_light_path cover true before POST {star: true}, await readings 3: the aid's rough_frame N answers GET /api/imaging/frames/N/crop.jpg 200 image/jpeg; cover false, await held 1: no rough_frame (run, in the probe's US3-S3 test; no close-up kept fails it)"
        decision: "spec.md:US11-S1"
      - path: crates/finder/tests/console/imaging_preview_crop.rs
        status: existing
        disposition: preserve
        assertion: "058's crop of a shown preview frame and crop.jpg's answers, as 058 words them: the crops kept are shared with Rough's close-ups (run)"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "US3's star run, its stages, view and refusals are unchanged"
      - "058's preview frames keep their crops and crop.jpg answers them as before"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(imaging_focus_star_run) | test(imaging_preview)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/tests/console/imaging_focus_star_run.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/console/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "US2-S1's frame: pick_other with (700, 450) before: (150, 150); with (700, 450), (600, 300), (150, 150) before: (700, 450) (run)"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "no focus run: POST /api/imaging/focus/pick {} 409 no focus star is being followed; pick {at: {x: 600, y: 400}} and POST /api/imaging/focus {star: true, at: ...} each 400, the error naming the unknown field at (run)"
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "following a star at held 5 at P: pick {} 200, picks 2 held 1 at least 256 px from P with readings above P's (run)"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "following a star at held 5 at focus error 3, turned to 45 (H(45) = 106.0 over 85.33; the window reads 92.6 to 93.7 px): the largest star.lost read before stage rough with a rough_frame is 2; in Rough not ended, settings.binning 2, roi.width 1236; pick {} 409 no focus star is being followed; DELETE 200 ended_reason stopped, no field, roi.width 1236, binning as before the run (run; on the code before it followed at 89.0 px, never Rough)"
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "following a star at held 5 at P, focus error 3: push_by(-0.06, 0), D1 from imaging_truth 74.6 px (between 64 and 96): the window moves, picks 1, the star within 16 px of P + D1; three more window frames, push_by(0, -0.22), D2 362.6 px (over 256): stage reads rough before picks 2 held 1, then fine (run; on the code before it followed another star with picks 1, never Rough)"
        decision: "spec.md:US4-S5"
    preserved_behavior:
      - "US3's star run, view and refusals and US11's rough_frame are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(imaging_focus_star)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus/star.rs
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/src/imaging/routes.rs
      - crates/finder/src/lib.rs
      - crates/finder/tests/console/imaging_focus_star.rs
      - crates/finder/tests/console/imaging_focus_star_run.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/routes.rs
        other_spec: 058-preview-frames-save-nothing
        other_story: US2
        disposition: merge_order
        reason: "066 depends_on_landed 058, whose US2 last changed routes.rs (a3759c2b)"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "the star rig at held 5, focus error 6: DELETE /api/imaging/focus 200, aid ended_reason done, field true, no star, verdict no_record, region source found, tonight's record within 2 % of H(6), settings.roi.width 1236 (run)"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "3 to held 5, 6 until passed, 3 until within 8 % of H(3): found false, record within 2 % of H(3), focus.json passed not true; 6 to held 5, 0 below H(1), 3 until passed, 0 until found: record within 2 % of H(0) = 2.826, passed true (run)"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "the sparse solver at held 5: DELETE ends done with whole {px 15.6, stars 11}, no verdict, no record, no region, no focus.json (run)"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "focus error 6, the aid on tile {col 1, row 1} until a record, stopped; error 3, a star run to held 5, DELETE: done, field true, verdict good, region source fixed at col 1 row 1, record within 2 % of H(3) (run)"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/console/imaging_focus_aid.rs
        status: existing
        disposition: preserve
        assertion: "033's aid notes its settled readings and keeps its region as 033 and 054 word it (run)"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "033's aid notes its settled readings as 033 and 054 say; a check notes nothing"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(imaging_focus)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/tests/console/imaging_focus_star_run.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US6:
    tests:
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "the sparse solver, the aid on tile {col 1, row 1} until its last frame reads 3 stars, stopped; POST {check: true}: ended done, whole_sensor true, readings 3, median.value 15.6, verdict no_record, region source fixed, no record, settings.roi.width 1236 (run)"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "the sparse solver, no region kept: POST {check: true}: ended done, whole_sensor true, readings 3, median.value 15.6, verdict no_record, no region, settings.roi.width 1236 (run)"
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "the run rig, a record and found region at focus error 0, then a check clearly_out: the run pauses with focus.aid.star.picks 1 and settings.roi.width 256; focuser to 0, resume anyway false: stacking with run.focus.verdict good, the aid's check true and no field, focus.json's region equal to the region before the run with its frame_id and at (run)"
        decision: "spec.md:US6-S3"
      - path: crates/finder/tests/console/imaging_focus_check.rs
        status: existing
        disposition: preserve
        assertion: "033's US8-S1: a kept tile with too few stars ends the check done, readings 1, unmeasurable, last.state too_few_stars; every other check case as 033 words it (run)"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/console/imaging_run_focus.rs
        status: existing
        disposition: preserve
        assertion: "041's focus part opens and closes the aid at every pause and checks again after refocusing, good at the resume (run)"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/console/imaging_run_focus_restore.rs
        status: existing
        disposition: preserve
        assertion: "054's put-back at a short and a long settle, the region named until the next check (run)"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "041's pause, resume and timeout rules and words are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(imaging_focus) | test(imaging_run)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/src/imaging/run/console.rs
      - crates/finder/tests/console/imaging_focus_star_run.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/run/console.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "066 depends_on_landed 060, whose US3 last changed run/console.rs (fc5435f5)"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/tests/mcp/imaging_focus.rs
        status: existing
        disposition: replace
        assertion: "the_two_focus_tools_are_listed_as_specified: set_focus_aid's description is US7-S1's, naming star, and its sorted keys check, exposure_ms, find, on, star, tile, on alone required; get_focus_reading as before (run)"
        decision: "spec.md:US7-S1"
      - path: crates/finder/tests/mcp/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "the star rig with /mcp: set_focus_aid {on: true, star: true} answers the focus view with aid.state starting and no aid.star; get_focus_reading reaches aid.star.held 5; {on: false} answers aid.ended_reason done, field true (run)"
        decision: "spec.md:US7-S2"
      - path: crates/finder/tests/mcp/imaging_focus_star.rs
        status: new
        disposition: add
        assertion: "the README holds The Focus button follows one focus star, POST /api/imaging/focus/pick, the field read and Preview frames taken on one page show on every page; GLOSSARY.md holds **Focus star**:, **Field read**: and a pass through focus on the focus aid or the focus star; the tour holds **Focus** follows one star and neither **Start focus aid** nor **Check focus** (run)"
        decision: "spec.md:US7-S3"
      - path: crates/finder/tests/mcp/finder_focus.rs
        status: existing
        disposition: preserve
        assertion: "the README still says The imaging camera has sixteen tools of its own (run)"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "get_focus_reading and set_focus_aid's check, find, tile and off behave as 033 says"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test mcp -E 'test(imaging_focus)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/mcp/tools.rs
      - crates/finder/tests/mcp/imaging_focus.rs
      - crates/finder/tests/mcp/imaging_focus_star.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/README.md
      - GLOSSARY.md
      - docs/console-tour.md
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 060, whose US4 last changed tools.rs (c46e735d)"
      - path: crates/finder/tests/mcp/imaging_focus.rs
        other_spec: 033-focus-reading-and-aid
        other_story: US7
        disposition: merge_order
        reason: "066 depends_on_landed 033, whose US7 last changed mcp/imaging_focus.rs (80f414ff)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 060, whose US4 last changed mcp/main.rs (c46e735d)"
      - path: crates/finder/README.md
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "066 depends_on_landed 068, whose US2 last changed the README (cff604b0)"
      - path: GLOSSARY.md
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 060, whose US4 last changed GLOSSARY.md (c46e735d)"
    open_questions: []
  US8:
    tests:
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "shows a Focus region after Imaging solve: the region Focus after Imaging solve, 033's standing words, Focus frame time 1000, the button Focus; no select Focus region, no Start focus aid, Check focus or Stop focus aid, no status, no alert (run)"
        decision: "spec.md:US8-S1"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "the starts, starts on, checks focus and refusal tests: Focus sends POST /api/imaging/focus, Content-Type application/json, {exposure_ms: 1000, star: true} and at 2000 {exposure_ms: 2000, star: true}, each refreshed; a 409 this console has no imaging solver is the alert with no refresh (run)"
        decision: "spec.md:US8-S2"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: new
        disposition: add
        assertion: "stage fine, a star (window 256 x 256 at 576, 256, px 7.91, held 5, best_px 7.85, 12 sizes), unit arcsec at 0.55: 7.91 px and 4.35 arcsec, the status The focus star, middle of the last 5 frames, window 256 x 256 px, Best so far 7.85 px, the samples line not the focus record's measure, 12 history bars, Pick another star and Stop focus aid, no Focus; pressing Pick another star sends POST /api/imaging/focus/pick, Content-Type application/json, {}, then a refresh (run)"
        decision: "spec.md:US8-S3"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "reads an aid stopped by hand, with the two start buttons, becomes: field read done: Focusing ended: the field was read once. with 033's verdict; whole 15.6 px, 11 stars: the whole-frame line; stopped: the status Focus aid stopped.; each with the button Focus (run)"
        decision: "spec.md:US8-S4"
      - path: crates/finder/web/src/components/FocusTool.test.tsx
        status: existing
        disposition: replace
        assertion: "US4-S4: the imaging camera's block shows the heading Focus, the button Focus where it showed Start focus aid, and 033's standing words (run)"
        decision: "spec.md:FR-030"
      - path: crates/finder/web/e2e/tools-focus.spec.ts
        status: existing
        disposition: replace
        assertion: "US4-S6 of 051: the imaging camera's Focus button shows in the region within 15 s where it waited for Start focus aid; every other step as 051 words it (run)"
        decision: "spec.md:FR-030"
    preserved_behavior:
      - "the Focus block's reading, states, endings, put-back alerts, whole-sensor offer and history tests other than the replaced ones pass unchanged"
      - "the Tools page's finder camera focus aid is unchanged"
    checks:
      development:
        - "npm test -- FocusBlock FocusTool"
        - "npx playwright test --project=simulate e2e/tools-focus.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/FocusBlock.tsx
      - crates/finder/web/src/components/FocusBlock.test.tsx
      - crates/finder/web/src/components/FocusTool.test.tsx
      - crates/finder/web/e2e/tools-focus.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 060, whose US4 last changed api.ts (c46e735d)"
      - path: crates/finder/web/src/components/FocusBlock.tsx
        other_spec: 054-focus-pause-gives-camera-back
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 054, whose US4 last changed FocusBlock.tsx (337dd09f)"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        other_spec: 033-focus-reading-and-aid
        other_story: US6
        disposition: merge_order
        reason: "066 depends_on_landed 033, whose US6 last changed FocusBlock.test.tsx (71ee65fb)"
      - path: crates/finder/web/src/components/FocusTool.test.tsx
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 051, whose US4 last changed FocusTool.test.tsx (f6d4f5fd)"
      - path: crates/finder/web/e2e/tools-focus.spec.ts
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 051, whose US4 last changed tools-focus.spec.ts (f6d4f5fd)"
      - path: crates/finder/web/dist
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US3
        disposition: merge_order
        reason: "066 depends_on_landed 068, whose US3 last rebuilt dist (63ca57be)"
    open_questions: []
  US9:
    tests:
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: new
        disposition: add
        assertion: "stage rough with rough_frame 31: the status Rough focus: no star is small enough to measure yet. and no other status, the images The whole imaging frame 31, binned (preview.jpg) and The brightest spot of imaging frame 31, close up (crop.jpg), each a photo, the rough-focus line, Stop focus aid, no px size, no Pick another star; stage rough with no rough_frame: only the status Picking the focus star on a whole imaging frame, no image of the whole frame (run)"
        decision: "spec.md:US9-S1"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: new
        disposition: add
        assertion: "stage fine with held 3, passed, found, saturated, lost 2 and frame_id 12 (the view's own frame window frame 13 exposing, no preview), and field true with no star: the six texts of US9-S2 exactly and the image The focus star's window, imaging frame 12 with src /api/imaging/frames/12/preview.jpg, a photo (run)"
        decision: "spec.md:US9-S2"
      - path: crates/finder/web/e2e/imaging-focus-star.spec.ts
        status: new
        disposition: add
        assertion: "the simulated console, 412 x 915, day: Focus in the region Focus; within 30 s the status The focus star and the image The focus star's window, imaging frame N; scrollWidth at most 412 by day and night; day over 10000 pixels off night red, night none; Focus again within 60 s of Stop focus aid; finally DELETE /api/imaging/focus (run)"
        decision: "spec.md:US9-S3"
      - path: crates/finder/web/e2e/imaging-focus-star.spec.ts
        status: new
        disposition: add
        assertion: "DESIGN.md holds The Focus block has one button, Focus, which follows one focus star and no Start focus aid; design.json's Focus block entry holds one button, Rough and the focus star (run)"
        decision: "spec.md:US9-S4"
    preserved_behavior:
      - "every other browser test of the default and simulate projects runs as before"
      - "US8's block, its one button, star view and endings, and their tests are unchanged"
    checks:
      development:
        - "npm test -- FocusBlock"
        - "npx playwright test --project=simulate e2e/imaging-focus-star.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/FocusBlock.tsx
      - crates/finder/web/src/components/FocusBlock.test.tsx
      - crates/finder/web/e2e/imaging-focus-star.spec.ts
      - crates/finder/web/playwright.config.ts
      - DESIGN.md
      - .impeccable/design.json
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/playwright.config.ts
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 060, whose US4 last changed playwright.config.ts (c46e735d)"
      - path: DESIGN.md
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US3
        disposition: merge_order
        reason: "066 depends_on_landed 068, whose US3 last changed DESIGN.md (63ca57be)"
      - path: .impeccable/design.json
        other_spec: 042-imaging-run-page-and-mcp
        other_story: US9
        disposition: merge_order
        reason: "066 depends_on_landed 042, whose US9 last changed design.json (5d8f5353)"
    open_questions: []
  US10:
    tests:
      - path: crates/finder/web/src/components/PreviewBlock.test.tsx
        status: new
        disposition: add
        assertion: "view.frame a preview frame 142 shown with crop, not the block's own; GET /api/imaging answering a preview frame 143 exposing: the status Preview frames from another page, frame 142, not saved; the crop image with its src; Start preview frames beside Stop preview frames, which sends GET /api/imaging then POST /api/imaging/abort with no body (run)"
        decision: "spec.md:US10-S1"
      - path: crates/finder/web/src/components/PreviewBlock.test.tsx
        status: new
        disposition: add
        assertion: "GET /api/imaging answering a focus frame exposing: Stop preview frames sends no abort and says Those preview frames have ended. (run)"
        decision: "spec.md:US10-S2"
      - path: crates/finder/web/src/components/PreviewBlock.test.tsx
        status: new
        disposition: add
        assertion: "a frame of purpose frame: no status or crop; the block's own preview frame: 058's status Preview frame 142, not saved (run)"
        decision: "spec.md:US10-S3"
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        status: new
        disposition: add
        assertion: "a preview frame, roi 4944 x 3284 at binning 1: beside Take imaging frame about 32 MB; at binning 2: about 8 MB; a frame of purpose frame: no such line (run)"
        decision: "spec.md:US10-S4"
      - path: crates/finder/web/e2e/imaging-preview.spec.ts
        status: existing
        disposition: preserve
        assertion: "058's US4-S6 test unchanged; a new test of its own: page one starts preview frames, page two at 412 x 915 shows Preview frames from another page and a crop within 15 s, scrollWidth at most 412, and no such status within 15 s of page one's stop (run)"
        decision: "spec.md:US10-S5"
      - path: crates/finder/web/src/components/PreviewBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "058's tests render PreviewBlock without a view and pass unchanged (run)"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "058's loop, status, alerts and crop are unchanged for the block's own preview frames"
    checks:
      development:
        - "npm test -- PreviewBlock ImagingPage"
        - "npx playwright test --project=simulate e2e/imaging-preview.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/PreviewBlock.tsx
      - crates/finder/web/src/components/PreviewBlock.test.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/components/ImagingPage.test.tsx
      - crates/finder/web/e2e/imaging-preview.spec.ts
      - crates/finder/web/dist
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/PreviewBlock.tsx
        other_spec: 058-preview-frames-save-nothing
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 058, whose US4 last changed PreviewBlock.tsx (e6b92e5d)"
      - path: crates/finder/web/src/components/PreviewBlock.test.tsx
        other_spec: 058-preview-frames-save-nothing
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 058, whose US4 last changed PreviewBlock.test.tsx (e6b92e5d)"
      - path: crates/finder/web/e2e/imaging-preview.spec.ts
        other_spec: 058-preview-frames-save-nothing
        other_story: US4
        disposition: merge_order
        reason: "066 depends_on_landed 058, whose US4 last changed imaging-preview.spec.ts (e6b92e5d)"
      - path: crates/finder/web/src/components/ImagingPage.tsx
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US6
        disposition: merge_order
        reason: "066 depends_on_landed 057, whose US6 last changed ImagingPage.tsx (2ebfdec6)"
      - path: crates/finder/web/src/components/ImagingPage.test.tsx
        other_spec: 031-imaging-frames-on-console
        other_story: US7
        disposition: merge_order
        reason: "066 depends_on_landed 031, whose US7 last changed ImagingPage.test.tsx (11e9f60f)"
    open_questions: []
```
