# Implementation Plan: A Collimation Check Before Focus

**Branch**: `090-collimation-check-before-focus` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

Measure collimation from the defocused stars the imaging camera shows before focus. Each ring's
rim circle is compared with its light centroid: third-order coma puts the rim 3Bh and the light
Bh(1 + ε²) off the chief ray, so the shift is Bh(2 − ε²), about 1.29 px per mm of field height
on this telescope and camera, whatever the defocus and wherever the secondary's shadow sits. A
frame's rings give the shift field S(p) = G·(p − c) + S_c; the axis point is −S_c/G₀ and the
corrected share 1 − G/G₀, so bare and corrected optics need no setting. The verdict compares the
axis point's offset with tonight's seeing (from the rims' edge width) through third-order coma's
growth. The check (one press) ends at its first settled point; the aid loops while the owner
turns knobs, learns each knob's line and plans the turns. A simulated reflector makes it all
testable; three MCP tools and a page block follow; a separable last story watches the axis
point in focus during a live stack.

## Technical Context

**Language/Version**: Rust 1.96 (MSRV), TypeScript (page).
**Primary Dependencies**: none new; the finder's linear cells (`crates/finder/src/imaging/focus/star.rs:36-43`),
the imaging lease (`crates/finder/src/imaging/mod.rs:862`), the simulator crate.
**Storage**: none new: learned knob lines and `changed_at` live in memory for the console run;
the checklist's redo marks persist in `session.json` as 062's do.
**Testing**: cargo nextest (console, mcp, cli binaries; the simulator's own test file), Vitest,
Playwright on a console of its own.
**Target Platform**: the console on the scope node's host and the desk simulator.
**Constraints**: one 2 s whole-sensor frame at binning 2 (8 MB) read in well under its cadence;
no frame kept but the last; the page adds no npm package and commits no `dist` (#525).

## Constitution Check

- **I (cedar parity)**: untouched; no solver, detector, database or numeric contract changes.
- **II (never weaken a gate)**: no existing test changes (spec.md § Owner approvals; § Shapes).
- **III (independent expectations)**: every expected value comes from third-order theory with
  the scenario's numbers (US1, US2, US3-S7/S8), the simulator's truth (the axis point it was set
  to, US3 to US5, US8), or the route's own words (US6). The pupil generator of US2 is written in
  the test, independent of US1's simulator code. Time comes from the rigs' paused clocks.
- **IV (critical paths)**: none touched (no `math-core`, `unsafe`, proto, database, `Cargo.*`,
  `build.rs`).
- **V (proven open source first)**: surveyed from web pages (reading allowed by the brief), scored
  on fit to a headless console beside the scope node, platform, licence and whether it needs a
  motor focuser:

  | Candidate | What it does | Fit | Verdict |
  |---|---|---|---|
  | ASTAP (`astap_cli`, MPL-2.0, already our imaging solver) | `-analyse` prints the median HFD and star count; `-extract` writes every detected star to a CSV (columns not listed on its page); the Inspector and Aberration Inspector (tilt as best-minus-worst corner HFD, a 3 × 3 mosaic) are GUI only; nothing on collimation | partial: no defocused-ring measure on the command line | not adopted for the check; `-extract` noted for US8 but its columns are unverified, and 066's landed `candidates` already measures per-star HFD |
  | KStars/Ekos Aberration Inspector (GPL-2.0, Linux) | tiled autofocus runs over 9 tiles measure backfocus and sensor tilt | needs a motorised focuser and a whole suite; measures tilt, not primary collimation | rejected |
  | N.I.N.A. Hocus Focus aberration inspector (Windows .NET plugin) | tilt and backfocus from autofocus curves | Windows, motor focuser | rejected |
  | CCDInspector (commercial, Windows) | collimation, tilt and focus from in-focus frames | Windows GUI, no API | rejected |
  | MetaGuide (freeware, Windows) | collimation from an in-focus star's diffraction pattern in video | Windows, video camera | rejected |
  | SharpCap (proprietary, Windows) | reticule circles over a defocused star for the eye (beta "multiple reticules") | no measure, Windows | rejected |

  **Build**: no headless library measures a defocused ring's rim against its light; the measure
  is about 300 lines on the finder's existing cells. The simulator's raytrace is ours (the
  simulator crate is ours). Adopting nothing needs no approval.

## Project Structure

```text
crates/simulator/src/reflector.rs              US1 (new)  Reflector, spread, coma_px, turn_knob
crates/simulator/src/{imaging,optics,lib}.rs   US1        the render's branch, the state, the export
crates/finder/src/imaging/collimation.rs       US2 (new)  measure_donut; `pub mod` lines for US3-US5
crates/finder/src/imaging/focus/star.rs        US2        Plane::at, Plane::saturated_at
crates/finder/src/imaging/collimation/reading.rs  US3 (new)  find, read_frame, judge, words
crates/finder/src/imaging/collimation/check.rs    US4 (new)  the procedure, view, routes' handlers
crates/finder/src/imaging/{mod,routes}.rs      US4, US5   Held/view field; the routes
crates/finder/src/api.rs                       US4, US6   with_reflector; /api/sim/collimation
crates/finder/src/setup.rs                     US4, US5   stop_holder; redo marks, optics reset
crates/finder/src/imaging/collimation/aid.rs   US5 (new)  change, trend, learning, plan, words
crates/finder/src/mcp/tools.rs, src/main.rs    US6        three tools; two flags, the simulate wiring
crates/finder/web/src/components/CollimationBlock.tsx  US7 (new), api.ts, StartPage, ImagingPage, ImageRows
crates/finder/web/playwright.config.ts         US7        a `collimation` project and console
crates/finder/src/imaging/stack/coma.rs        US8 (new)  axis_from; stack.rs mod line; service.rs hook
```

## Interfaces

### The simulator's reflector (US1)

```rust
// crates/simulator/src/reflector.rs
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Reflector {
    pub aperture_mm: f64,       // > 0
    pub obstruction: f64,       // 0 ≤ ε < 1, share of the aperture's diameter
    pub axis_mm: [f64; 2],      // the main mirror's axis on the sensor, from its centre; x right, y down
    pub corrected: f64,         // 0 bare … 1 a corrector cancels all coma about the sensor's centre
    pub twelve_deg: f64,        // the axis point's move for a 12 o'clock knob, clockwise from the sensor's up
    pub mm_per_turn: f64,       // > 0
}
pub const PUPIL_GRID: usize = 128;
pub struct Spread { pub half: usize, pub sub: usize, pub values: Vec<f64> } // unit sum, chief ray at the centre
pub fn spread(defocus_px: f64, coma_px: [f64; 2], obstruction: f64, sigma_px: f64) -> Spread;
pub fn coma_px(reflector: &Reflector, optics: &ImagingOptics, chief_mm: [f64; 2]) -> [f64; 2];
impl Simulator { // in optics.rs beside set_imaging_optics, the state in an Arc<Mutex<Option<Reflector>>>
    pub fn reflector(&self) -> Option<Reflector>;
    pub fn set_reflector(&self, reflector: Option<Reflector>); // asserts FR-001's ranges
    pub fn turn_knob(&self, clock: u8, turns: f64) -> Option<[f64; 2]>;
}
```

- **The trace**: pupil point (u, v) on the 128 × 128 grid's cell centres in [−1, 1]², kept when
  u² + v² ≤ 1 and ≥ ε². With e the unit vector of h and e⊥ = (−e_y, e_x): u′ = (u, v)·e⊥,
  v′ = (u, v)·e; the landing point is δ·(u, v) + B|h|·(2u′v′·e⊥ + (u′² + 3v′²)·e). Deposit each
  point's equal share bilinearly on a grid of `sub` = 2 cells a pixel, blur it with the Gaussian
  (separable, 4σ reach), and add it to the frame at the chief ray's place, through the mosaic's
  colour as the Gaussian path does today. h = 0 gives e = (0, 1).
- **coma_px**: F = focal / aperture with focal = width × pixel / (2 tan(fov / 2)) (1805.3 mm
  for the default optics); B|h| px = |h| / (16 F²) / pixel_mm, along h = (1 − corrected)·p −
  axis, p the chief ray in mm from the sensor's centre after FR-003's move of 2 × axis.
- **The render**: the Shot reads the reflector at the exposure's start. With a reflector every
  star takes the trace (focus error 0 included: in-focus coma); without one, today's Gaussian
  path byte for byte (`crates/simulator/src/imaging.rs:448-460`). The scene's sources,
  satellites, flats and dust are unchanged.
- **turn_knob**: angle a = twelve_deg + 30·clock degrees; the axis point moves by turns ×
  mm_per_turn × (sin a, −cos a).

### One ring (US2)

```rust
// crates/finder/src/imaging/collimation.rs
pub mod reading; // US3
pub mod check;   // US4
pub mod aid;     // US5
pub const SECTORS: usize = 24;
pub const MIN_RADIUS_CELLS: f64 = 10.0;
pub const MIN_PLATEAU_SNR: f64 = 5.0;
pub const MIN_SECTORS: usize = 8;
pub struct Donut { pub x: f64, pub y: f64, pub radius_px: f64, pub shadow_px: f64,
                   pub shift_px: [f64; 2], pub edge_sigma_px: f64, pub obstruction: f64, pub flux: f64 }
pub enum Unmeasured { TooSmall, Faint, Saturated, Edge, NoRim, NoShadow }
pub fn measure_donut(plane: &Plane, x: f64, y: f64, radius_px: f64) -> Result<Donut, Unmeasured>;
// star.rs
impl Plane { pub fn at(&self, col: usize, row: usize) -> f64; pub fn saturated_at(&self, col: usize, row: usize) -> bool; }
```

The block shows the end state: US2 writes the file with no `pub mod` line, and US3 (`reading`),
US4 (`check`) and US5 (`aid`) each add their own, one after another, so no line names a file
that does not exist yet.

The steps are FR-006 to FR-008 exactly as the synthetic check ran them (§ What was read and
measured): profile bins of half a cell, 3-bin box smoothing, the plateau's straight line over
0.45-0.85 radii read at the radius, half-level crossings, the harmonic circle fit with 3-MAD
rejection floored at a thirtieth of a cell, two passes; the light centroid within radius + max(4
cells, 1.5 edge widths), never thresholded; the edge sigma corrected by (1 + 1.5²)·cell²/12
for the cell and the smoothing. 066's `level` (upper median, MAD floored at 1) gives background
and noise; make it `pub(crate)`.

### The reading and the verdict (US3)

```rust
// crates/finder/src/imaging/collimation/reading.rs
pub struct Optics { pub focal_length_mm: f64, pub aperture_mm: f64, pub pixel_um: f64, pub width: u32, pub height: u32 }
pub struct Reading { pub rings: u32, pub axis_mm: [f64; 2], pub corrected: f64, pub obstruction: f64,
                     pub seeing_hfd_px: f64, pub radius_px: f64 }
pub enum NoReading { TooFewStars { rings: u32 }, TooSmall, TooLarge }
pub const MIN_RINGS: usize = 3;
pub const MIN_SPREAD_MM: f64 = 2.0;
pub const MAX_RINGS: usize = 20;
pub const COMA_HFR: f64 = 0.67;     // third-order coma's half-flux radius, in B·h, 25% obstruction
pub const GOOD_COST: f64 = 0.05;    // D3
pub const WAY_OFF_COST: f64 = 0.10; // D3
pub enum Verdict { Good, Adjust, WayOff }
pub struct Judged { pub verdict: Verdict, pub offset_mm: f64, pub clock: Option<u8>, pub good_mm: f64,
                    pub way_off_mm: f64, pub corner_pct: f64, pub centre_pct: f64 }
pub fn read_frame(plane: &Plane, optics: &Optics) -> Result<Reading, NoReading>;
pub fn judge(axis_mm: [f64; 2], corrected: f64, seeing_hfd_px: f64, optics: &Optics) -> Judged;
pub fn words(judged: Option<&Judged>, no: Option<&NoReading>) -> String;
```

- **The fit**: unknowns (G, S_cx, S_cy); rows S_x,i = G·(x_i − c_x) + S_cx and S_y,i = G·(y_i −
  c_y) + S_cy with places in mm and shifts in px; ordinary least squares; three rounds dropping
  rows whose residual is over 4 × 1.4826 × the median absolute residual. G₀ = (2 − ε²) / (16
  F²) / (pixel_um / 1000) px per mm.
- **COMA_HFR**: the half-flux radius about the centroid of the in-focus third-order coma
  pattern of a 25% obstructed pupil, in units of B·h, computed by the synthetic check
  (`t4_b.py`: b = 0.195-0.202 px² per mm² at 4.78 µm, √b × 16F² = 0.67). It makes b = (0.67 /
  (16 F²))² mm² per mm² of field height.
- **The cost**: HFR0 = seeing_hfd_px / 2 × pixel mm; c = ½√(width² + height²) × pixel mm; FR-012's
  closed forms. The verdict uses the ring radii (`good_mm` is the worst direction's), so the
  page's ring and the verdict agree.
- **Words**: US3-S9's six forms; millimetres to one decimal, percent rounded to a whole number
  with its sign; the clock as `toward H o'clock` (left out under 0.05 mm).

### The check (US4)

`POST /api/imaging/collimation` body (deny unknown fields): `{"aid": bool?, "exposure_ms": f64?}`.
`DELETE /api/imaging/collimation`: no body. Both same-origin writes, read like the focus routes
(`crates/finder/src/imaging/routes.rs:293-312`, `crates/finder/src/imaging/routes.rs:360-371`).

```text
collimation: {
  aperture_mm, knobs: [h, …], focal_length_mm?, lines: [{knob, x_mm, y_mm}],   // per 1/8 turn in
  changed_at?,                                                                  // US5
  run?: { state: "running"|"ended", aid, since, exposure_ms, binning, frames,
          last?: { frame_id, at, state, rings, axis_mm?: {x, y}, corrected?, obstruction?,
                   seeing_hfd_px?, radius_px? },
          settled?: { axis_mm: {x, y}, offset_mm, clock?, verdict, good_mm, way_off_mm,
                      corner_pct, centre_pct, corrected, seeing_hfd_px, seeing_hfd_arcsec? },
          trend?, learning?: {knob, from_mm: {x, y}}, plan?: [{knob, turns, way}],   // US5
          words, ended_reason?, verdict?, error? } }
```

- **The holder** `HOLDER = "the collimation check"`, purpose `collimation`, `EXPOSURE_MS =
  2000.0`, `CELL_UM_MAX = 20.0`, `CHECK_FRAMES = 9`, `WINDOW = 3`.
- **Run** like the finder alignment (`crates/finder/src/imaging/align.rs:217-325` start,
  `crates/finder/src/imaging/align.rs:370-420` run): refusals under one lock, the lease asked last, remember exposure, binning,
  region and node copy, set the four, take with `lease.take`, decode the saved frame into a
  `Plane` off the executor as 066's `star_frame` does (`crates/finder/src/imaging/focus/run.rs:1223-1256`),
  `read_frame`, note, repeat; put back and drop the lease outside the lock; notify the end.
  `Imaging::collimation_start`, `collimation_stop`, `collimation_running`, `collimation_ended`.
- **Focal length**: the relation's kept scale converted (206.265 × pixel_um / arcsec_per_px),
  else its `--focal-length-mm`; never the rotation of `height_inputs`
  (`crates/finder/src/imaging/relation.rs:680-694`), which cycles sources on misses.
- **Settings to put back**: exposure, binning, region (`None` for the whole sensor) and node
  copy, as the focus aid's `Remembered` does (`crates/finder/src/imaging/focus/run.rs:735-757`).
- **stop_holder**: `"the collimation check"` joins the list and its arm calls
  `collimation_stop` (`crates/finder/src/setup.rs:1223-1229`, `crates/finder/src/setup.rs:1245-1262`).
- **`with_reflector(aperture_mm, knobs)`** on `AppState` (api.rs, beside `with_focal_length_mm`,
  `crates/finder/src/api.rs:522`) stores both in `Imaging`; `abort_task` covers the run's task
  (`crates/finder/src/imaging/mod.rs:457-458`).

### The aid (US5)

```rust
// crates/finder/src/imaging/collimation/aid.rs
pub const CHANGE_MM: f64 = 0.4;
pub const SETTLE_FRAMES: u32 = 2;
pub const TREND_MM: f64 = 0.2;
pub const NO_MOVE_FRAMES: u32 = 8;
pub const MIN_ANGLE_DEG: f64 = 30.0;
pub struct Loop { /* held readings, settled, before-change settled, learning, lines (shared), plan */ }
impl Loop { pub fn note(&mut self, at: f64, reading: Result<&Reading, &NoReading>) -> Step; }
pub fn plan(lines: &[(u8, [f64; 2])], axis_mm: [f64; 2]) -> Result<Vec<Turn>, PlanGap>;
pub fn turns_words(plan: &[Turn]) -> String; // "about 3/16 turn back"
```

`POST /api/imaging/collimation/knob` `{"knob": u8}`: FR-023's refusals; 200 with the imaging
view. Lines are kept in `Imaging` (not the run), cleared by `forget_knob_lines`, which the optics
reset calls beside `set_aside_optics` (`crates/finder/src/setup.rs:1105-1110`). The checklist
reads `collimation.changed_at` beside the focus aid's verdict
(`crates/finder/src/setup.rs:272-299`) and inserts the two redos (FR-027).

### MCP (US6), word for word

- `get_collimation` (read-only): "Read the collimation check: where the main mirror's axis meets
  the imaging camera's sensor, from defocused stars, its verdict (good, adjust or way_off)
  against tonight's seeing, the learned knob lines, and the collimation aid's trend, plan and
  words. null on a console without --aperture-mm and --mirror-knobs, or before the imaging camera
  is ready."
- `set_collimation_check`: "Start or stop the collimation check, as POST and DELETE
  /api/imaging/collimation do: imaging frames of defocused stars under the imaging camera's
  lease. With on true it takes a check and waits until it ends, answering its verdict; with aid
  true it starts the collimation aid, which runs while the observer turns the main mirror's
  knobs: read get_collimation every few seconds. It moves nothing and never asks for the
  secondary mirror."
- `name_collimation_knob`: "Name the main mirror's knob the observer is about to turn about 1/8
  turn in, as POST /api/imaging/collimation/knob does: knob is its clock hour seen from behind
  the mirror, one of the console's --mirror-knobs. Needs the collimation aid running with a
  settled axis point."

`watch` gains `"set_collimation_check" if on => Some(("/imaging", "the collimation check"))`
(`crates/finder/src/mcp/tools.rs:403-414`). Arguments: `CollimationArguments {on, aid?,
exposure_ms?}` and `KnobArguments {knob}`, schemas from `schema_for_input` as 033's.

### Flags and the simulator route (US6)

`--aperture-mm` (`value_parser` like `focal_length`, `crates/finder/src/main.rs:93-102`, words
`must be a number above 0`, `requires = "mirror_knobs"`) and `--mirror-knobs` (comma list; words
`takes 2 to 4 distinct clock hours from 1 to 12, such as 12,4,8`, `requires = "aperture_mm"`).
With `--simulate`, main.rs sets the in-process simulator's reflector (FR-031) before the console
starts. `GET /api/sim/collimation` answers the reflector's JSON (`axis_mm` as `{x, y}`) or 409
`the simulator has no reflector: start it with --aperture-mm`; `POST` takes exactly
`{"axis_mm": {x, y}}` or `{"knob": h, "turns": t}` (else 400 `give axis_mm, or knob and turns`),
registered with the other simulate routes (`crates/finder/src/api.rs:714-728`).

### The page (US7)

`CollimationBlock({view, refresh})` in a `section` labelled `Collimation`: the lead line
"Primary-only touch-up after the laser: defocus until the stars are rings, then Check."; a
frame time select (1, 2, 5 s); buttons `Check`, `Adjust`, `Stop`; `<p role="status">` with
`run.words`; the picture `<img src=/api/imaging/frames/{last.frame_id}/preview.jpg>` under an
`<svg class="photo" viewBox="0 0 W H" aria-label="Axis point on imaging frame N">` with the ring
(`good_mm / pixel_mm`), the axis dot (centre + axis / pixel_mm) and a `line` to the centre; while
the aid runs, a button per knob `H o'clock` and the plan as `H o'clock: X turn W`. Rendered on
StartPage's `imaging_focus` step before `FocusTool` (`crates/finder/web/src/components/StartPage.tsx:211-219`)
and as `ImageRow name="Collimation"` before the Focus row
(`crates/finder/web/src/components/ImagingPage.tsx:274-283`), with `collimationState` in
ImageRows.tsx. Night: `.photo` takes the night filter (`crates/finder/web/src/index.css:137`).

### The monitor (US8)

`imaging::stack::coma::axis_from(stars: &[(f64, f64, f64)]) -> Result<[f64; 2], NoAxis>` (place in
mm from the sensor's centre, half-flux diameter px): least squares of HFR² = a + b(x² + y²) +
c_x x + c_y y over at least 15 stars, b's standard error from the residuals; `NoAxis::Corrected`
when b ≤ 3 standard errors, `NoAxis::TooFew(n)`. The stack service, on each 10th stacked sub,
decodes it into a `Plane` (as at `crates/finder/src/imaging/stack/service.rs:1403`), runs 066's
`candidates` (40 sources, `crates/finder/src/imaging/focus/star.rs:361-488`) off the executor
and notes the point; `axis: {subs, first, latest, moved_mm, words?}` joins `StackView`
(`crates/finder/src/imaging/stack/service.rs:192-229`), absent before the 10th sub.

## What was read and measured, and what was not run

**Read at 0a57d1cd (the evidence):**

1. 066's Rough decodes binned whole-sensor frames into linear 2 × 2 cells
   (`crates/finder/src/imaging/focus/run.rs:1093-1098`, `crates/finder/src/imaging/focus/run.rs:1237`); the cells are private
   (`crates/finder/src/imaging/focus/star.rs:36-43`), so US2 adds two readers.
2. 066's `candidates` keeps only compact sources (`COMPACT_SHARE`,
   `crates/finder/src/imaging/focus/star.rs:26`): rings are refused, so the check needs its own
   finder (FR-010).
3. The finder alignment is the model of a self-contained procedure under the lease
   (`crates/finder/src/imaging/align.rs:23`, `crates/finder/src/imaging/align.rs:217-325`, `crates/finder/src/imaging/align.rs:370-420`); the focus aid's refusals
   order (`crates/finder/src/imaging/focus/run.rs:537-640`).
4. The imaging view is `non_exhaustive` and skips absent parts
   (`crates/finder/src/imaging/mod.rs:60-106`); `nudge.rs`'s test helper builds it from `off()`
   (`crates/finder/src/nudge.rs:436-442`), so a new field breaks no literal.
5. The console knows the focal length only (`crates/finder/src/main.rs:52-54`, `crates/finder/src/main.rs:278-282`;
   `crates/finder/src/imaging/relation.rs:680-694`), not the aperture.
6. The checklist's steps and order (`crates/finder/src/setup.rs:46-54`, `crates/finder/src/setup.rs:408-418`); its redo
   marks from live evidence (`crates/finder/src/setup.rs:283-297`) and their meeting
   (`crates/finder/src/setup.rs:676-684`); the optics reset (`crates/finder/src/setup.rs:1100-1125`);
   the holders it stops (`crates/finder/src/setup.rs:1210-1265`).
7. The relation re-opens line-up on an aim reading over 120″ off and replaces the aim point
   after 3 (`crates/finder/src/imaging/relation.rs:50`, `crates/finder/src/imaging/relation.rs:56`): a primary turn of 0.5 mm moves
   the image about 1 mm (209 px, 114″), near that bound; D7 marks it directly.
8. The simulator draws imaging stars as Gaussians growing with the focus error
   (`crates/simulator/src/imaging.rs:27-35`, `crates/simulator/src/imaging.rs:448-460`); no obstruction, coma or axis point.
9. GLOSSARY uses "collimation" for a pointing model's fixed term (`GLOSSARY.md:79-80`) and tells
   the finder alignment to avoid it (`GLOSSARY.md:346-348`); the Lease lists its holders
   (`GLOSSARY.md:318-320`).
10. The README's Focus section ends with the only mention of collimation
    (`crates/finder/README.md:1615`), before `## Finder alignment` (`crates/finder/README.md:1617`).
11. The 12-15 field night: the owner collimated by laser first; the first imaging look (1 s,
    gain 0) showed "one faint defocused ring, about 400 sensor px"; rough focus by hand went
    through rings 430, 185 and 142 px across, one off-axis ring "had a flat edge and a notch";
    then focus with 066's close-up (field report, read only).

**Measured for this draft** (synthetic, `~/ergane-ops/plate-solver/probes/090/synth/`, outside
the repository; the seat's 12-15 measure is its own folder):

| Question | Result |
|---|---|
| Rim-to-shadow gap per mm of field height | 1.87-2.08 px/mm for rings 250 px across (theory 3Bh(1 − ε²) = 1.871); the brief's 2Bh(1 − ε²) = 1.247 is the zone's light centroid |
| Rim-to-centroid shift per mm, h ≤ 10 mm | 1.25-1.36 px/mm for rings 100-200 px, cells 2 and 4 px, seeing 5-12 px (theory Bh(2 − ε²) = 1.289); 14-17 mm: −2 to −15% |
| An offset secondary (2.5% of the radius) | rim-to-shadow moves 1.3-3.0 px (0.7-1.6 mm of axis); rim-to-centroid 0.06-0.19 px (0.04-0.15 mm) |
| One ring's shift, noise (cells 4 px, sky 50 e-/px) | sd 0.12-0.31 px at 3×10⁵ e-, 0.17-0.6 px at 10⁵ e-, fails below |
| A frame's axis point (fit of G and S_c) | 3 rings: median 0.11-0.16 mm, 90% 0.22-0.32 mm; 15 rings: 0.05-0.06 mm; bare, 75% and fully corrected alike; corrected share read to ±0.02 |
| A corrector setting instead of the fit | 1.0-1.2 mm median at 75% correction; 1.8-2.7 mm sd with the state wrong |
| The simulator's geometry (19.12 µm, 6 rings 80 px) | axis point within 0.27 mm (noise on), corrected share ±0.04 |
| Seeing from the rim's edge | within 7% (2 px cells), 12% (4 px), after taking out the cell and the smoothing |
| Theory's b against the 12-15 fit | 4.5 px² per (1000 px)² against 2.6-3.0 measured (D3 (c)) |

**Not run**: nothing was built; no Rust or page test ran. No defocused frame of the real rig
exists: the 1.29 px/mm, the seeing estimate and the noise floor rest on the synthetic model.
The simulator's raytrace cost per frame and US8's precision on the simulator are estimates.

## Shapes that existing tests pin

Every promise below was read in the test file at 0a57d1cd.

- `crates/finder/web/src/components/ImageRows.test.tsx:16-37` reads the Image tools' first row
  as `Focus` on the fixture `ROWS`, which has no `collimation`: unchanged (FR-033 shows the row
  only with `collimation`).
- `crates/finder/tests/mcp/setup_tools.rs:150-182` checks tool names with `any`, and `crates/finder/tests/mcp/setup_tools.rs:325` pins
  `imaging_focus`'s procedure `set_focus_aid`: the procedure table is unchanged
  (`crates/finder/src/setup.rs:58-70`).
- `crates/finder/tests/layout/main.rs:121-135` pins `tests/support/`'s files: no story adds one
  (the pupil generator lives in US2's own test file).
- `crates/finder/tests/cli/imaging.rs:127` reads `--help` for one flag with `contains`.
- The e2e suite's servers (`crates/finder/web/playwright.config.ts:12-24`, `crates/finder/web/playwright.config.ts:116-121`) start
  without the new flags, so the simulate console keeps its Gaussian stars and its Image tools.
- Every simulator test sets no reflector, so FR-005 keeps their frames byte for byte; the
  imaging-optics literals spread a default (`crates/simulator/tests/imaging.rs:293-296`), and
  `ImagingOptics` gains no field.

## Where 090 meets 077, 079 and 080

None has landed; each is a draft (077, 079 on `main`; 080 PR #606). Shared files, so the later
re-anchors on the earlier:

- **077**: `crates/finder/src/imaging/mod.rs`, `routes.rs`, `src/api.rs`, `src/main.rs`,
  `src/mcp/tools.rs`, `src/imaging/stack/service.rs`, `crates/finder/README.md`,
  `tests/console/main.rs`, `tests/mcp/main.rs` (US2, US4 to US6, US8).
- **079**: `crates/finder/src/imaging/mod.rs`, `routes.rs`, `src/api.rs`, `web/src/api.ts`,
  `StartPage.tsx`, `ImagingPage.tsx`, `ImageRows.tsx`, `playwright.config.ts` (US4, US6, US7).
- **080**: `crates/finder/src/imaging/stack/service.rs`, `tests/console/main.rs` (US2 to US5,
  US8).

## Decided here

- **No new checklist step** (D1 (a)); the step's procedure table is unchanged.
- **The rim against the light centroid**, not the shadow (Clarifications); the shadow must be
  found (it proves a ring) and gives ε.
- **A frame needs 3 rings spread 2 mm**: the fit has 3 unknowns; fewer, or rings clustered,
  leave G free to swing.
- **Binning by the cell's size** (20 µm): binning 2 on the imaging camera, 1 on the simulator.
- **Words never name the secondary** (the second addendum); "Way off" sends the owner to the
  laser.
- **Track is not required**; the README says to track while adjusting.
- **Later options, out of 090**: squaring diffraction spikes to the frame (the vanes' angle);
  learned knob lines across nights (tube coordinates); a clipped-ring warning (D7 (c)).

## Plan traps

1. **Size** (the 64 KiB line, 65,536 B; raw × 1.35, at Rust code edits × 2.2, page code × 1.4, a
   new test file × 1.05, README × 3.2, docs × 1.39):

   | Story | Code | README and docs | New tests | Test edits | Raw | % of the line |
   |---|---|---|---|---|---|---|
   | US1 | 9.8 KB × 2.2 = 21.6 | 0 | 8.0 × 1.05 = 8.4 | 0 | 30.0 KB | 62 % |
   | US2 | 9.0 × 2.2 = 19.7 | 0 | 9.5 × 1.05 = 10.0 | 0 | 29.7 KB | 61 % |
   | US3 | 8.0 × 2.2 = 17.6 | 0 | 9.0 × 1.05 = 9.5 | 0 | 27.1 KB | 56 % |
   | US4 | 12.6 × 2.2 = 27.7 | 1.6 × 3.2 + 0.8 × 1.39 = 6.2 | 10.0 × 1.05 = 10.5 | 0 | 44.4 KB | 91 % |
   | US5 | 12.0 × 2.2 = 26.4 | 1.5 × 3.2 + 0.5 × 1.39 = 5.5 | 10.0 × 1.05 = 10.5 | 0 | 42.4 KB | 87 % |
   | US6 | 8.2 × 2.2 = 18.0 | 1.4 × 3.2 = 4.5 | 8.0 × 1.05 = 8.4 | 0 | 30.9 KB | 64 % |
   | US7 | 12.3 × 1.4 = 17.2 | 0.5 × 3.2 = 1.6 | 13.0 × 1.05 = 13.7 | 0 | 32.5 KB | 67 % |
   | US8 | 5.1 × 2.2 = 11.2 | 0.6 × 3.2 = 1.9 | 6.0 × 1.05 = 6.3 | 0 | 19.4 KB | 40 % |

   US4 and US5 sit near the line: keep their README text to the sentences their scenarios read,
   and no drive-by refactor of `align.rs` or `focus/run.rs` (copy the pattern, do not share it).
2. **The edge's displacement, not the zone's centroid.** The rim circle sits 3Bh off, not 2Bh;
   do not "correct" the shift by 2Bh-based arithmetic. G₀ is Bh(2 − ε²) per mm.
3. **The plateau at the rim.** The coma tilts each ring's brightness; a plateau taken as the
   profile's median biases the rim 5-15% toward the light (the synthetic first pass). Read the
   plateau's line at the radius.
4. **Floor the rejection spread.** A noiseless ring gives residuals near zero and a MAD-based
   rejection drops every sector; floor the spread at a thirtieth of a cell (US2-S2 is noiseless).
5. **The field moves twice the axis.** The six-star field's places are the frames without a
   reflector; with axis (a_x, a_y) mm every star sits 2a/pixel px away, which the scenarios'
   axis points keep inside the frame (US5-S8 moves it out on purpose).
6. **US2's generator is its own.** It must not call `simulator::reflector` (US1 builds beside
   it); it traces 256 × 256 pupil points, finer than the simulator's 128.
7. **README places** (concurrent stories): US4 `## Collimation` after
   `crates/finder/README.md:1615` and before `## Finder alignment`, and its two route rows after
   `crates/finder/README.md:477`; US5 inside `## Collimation` and one row after US4's; US6 a
   paragraph after `crates/finder/README.md:192` (keep `The Tools page's finder alignment has
   two tools:` and its two bullets, pinned at `crates/finder/tests/mcp/imaging_align.rs:194-208`)
   and one simulator row after `crates/finder/README.md:827`; US7 one paragraph at the end of `##
   Collimation`; US8 one bullet after `crates/finder/README.md:2041`.
8. **`mod` lines**: console: US2 `collimation_donut` and US3 `collimation_reading` after
   `calibration_library`, US4 `imaging_collimation` and US5 `imaging_collimation_aid` after
   `imaging_checks`, US8 `stack_coma` after `stack_colour`; mcp: US6 `imaging_collimation` after
   `imaging_align`; cli: US6 `collimation_flags` after `backlash`.
9. **No stand-in a test pins.** `lines` is `[]` from US4 on (US4-S1 reads a fresh console, still
   true after US5); `changed_at`, `trend`, `learning` and `plan` are absent until US5 adds them.
10. **Night mode**: US7's svg uses the `photo` class; no new colour.
11. **Words** ("finder camera", "imaging camera", "scope node", "main mirror", never "finder"
    alone) and no word asking for the secondary.

## Risks

- **The real rings may differ from third order**: spherical aberration, a turned edge or tube
  currents change the ring's light; the median over rings and the fit's rejection absorb some.
  The first field night checks it (§ Outside the factory).
- **Few bright stars on a galaxy field**: 1-6 rings brighter than about magnitude 9.5 at 2 s on
  a 45′ × 30′ field away from the Milky Way; the words say to use a richer field or 5 s.
- **US4 and US5 near the line** (91% and 87%).
- **Ergo beside Sol on shared files**: US8 (Ergo) beside US2-US5 on `tests/console/main.rs` and
  the README, US6 (Ergo) beside US5 on the README, at places far apart (traps 7 and 8); an
  exception to the 12-05 routing rule, for the owner's OK (§ Builders).

## Builders

Scored on the five factors (the owner, 2026-12-05):

| Story | Size | Run/Track state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Tier | Builder |
|---|---|---|---|---|---|---|---|
| US1 | 62 % | a raytrace in the simulator only | 0 | none | no (`imaging.rs` from 054) | Ergo | Ergo |
| US2 | 61 % | the measure's math | 0 | console/main.rs with US8 | two readers on 066's `Plane` | either | Sol (the chain's head) |
| US3 | 56 % | the fit and the verdict | 0 | console/main.rs with US8 | no | Sol only | Sol |
| US4 | 91 % | a lease procedure, routes, the setup holder | 0 | README, console/main.rs with US8 | setup.rs, mod.rs (075) | Sol only | Sol |
| US5 | 87 % | the loop's state, learning, the checklist's redo marks | 0 | README with US6 and US8 | setup.rs (075's redo rules) | Sol only | Sol |
| US6 | 64 % | MCP wrappers, flags, a simulator route | 0 | README with US5 and US8 | tools.rs (076) | Ergo | Ergo |
| US7 | 67 % | the page | 0 | README with US8 | StartPage, api.ts (075), ImagingPage (070) | Ergo | Ergo |
| US8 | 40 % | a fit and a read-only hook in the stack's sub loop | 0 | README, console/main.rs with US2-US7 | stack/service.rs (074) | either | Ergo |

The Sol-only list, for the owner: **US3** (the reading's fit and the verdict every answer rests
on), **US4** (a new holder of the imaging camera's lease and the setup refusals), **US5** (the
loop's state and the checklist's redo marks). US2 is either and builds on Sol as the critical
chain's head. At most two Ergo stories are ready at once: US1 at the start; US8 after US1; US6
after US4 (US8, at 40%, is likely done by then); US7 last.

**An exception for the owner's OK**: US8 (Ergo) may build beside US2 to US5 (Sol) on
`crates/finder/tests/console/main.rs` and the README, and US6 (Ergo) beside US5 on the README,
in places far apart (traps 7 and 8). Without it, US8 waits for US5 and US6 for US5 (edges that
carry nothing).

## Outside the factory

1. **The first field night after 090 lands**, bare 400P, after the laser: defocus the imaging
   camera to rings about 150 px across on a rich field, run the check three times; then focus
   and let a live stack of 20 subs give US8's in-focus point. The two points should agree within
   about 0.5 mm; if not, the 1.29 px/mm model is off and the seat re-derives G₀ from the pair.
2. Measure one knob's 1/8 turn (the plan's step) and the seeing estimate against the focus
   record that night.
3. Keep five defocused frames (the check keeps the last; save more by hand) for the next re-anchor.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers D1 to D8 and the Sol-only list, and the Ergo-beside-Sol exception.
2. Cynical review round 1, folded.
3. If 077, 079 or 080 lands first, the seat re-anchors the shared files (§ Where 090 meets).

## Refinement Record

Drafted on 2026-12-17 by the plate-solver operator seat's spec agent against `main` at
0a57d1cd; nothing built or run (§ What was read and measured). Writes come from the task text.
Each story that first writes an existing file, in this file's story order, names the landed
spec story that last wrote it on `main` (`merge_order`; every such spec is in
`depends_on_landed`). Stories that build side by side and write one file name each earlier one
with `disposition: concurrent`, matching spec.md § Work Graph's `concurrent_with`. Every choice
the record rests on is an owner decision in spec.md, open until the flip.

```yaml
version: 1
reviewed_revision: 0a57d1cd
stories:
  US1:
    tests:
      - path: crates/simulator/tests/reflector.rs
        status: new
        disposition: add
        assertion: "spread(40, (0,0), 0.25, 1.2): centroid within 0.02 px of the chief ray; under 1% of light within 6 px and beyond 44 px"
        decision: "spec.md:US1-S1"
      - path: crates/simulator/tests/reflector.rs
        status: new
        disposition: add
        assertion: "spread(0, (2,0), 0.25, 1.2): centroid 2.125 px right within 0.02, 0 vertical within 0.02"
        decision: "spec.md:US1-S2"
      - path: crates/simulator/tests/reflector.rs
        status: new
        disposition: add
        assertion: "spread(40, (0,3), 0.25, 1.2): centroid 3.1875 px down within 0.03, 0 across within 0.02"
        decision: "spec.md:US1-S3"
      - path: crates/simulator/tests/reflector.rs
        status: new
        disposition: add
        assertion: "coma_px at (8,0) mm bare axis (0,0): (1.3226, 0) within 0.001; corrected 1 axis (-1,0.5): (0.1653,-0.0827) at (8,0) and (-5,3)"
        decision: "spec.md:US1-S4"
      - path: crates/simulator/tests/reflector.rs
        status: new
        disposition: add
        assertion: "a magnitude-8 star at the truth's centre moves (104.78,-52.39) px within 0.1 with axis (1.0,-0.5) mm, bare, focus 0"
        decision: "spec.md:US1-S5"
      - path: crates/simulator/tests/reflector.rs
        status: new
        disposition: add
        assertion: "turn_knob(4,0.125) then (12,-0.125) answer (0.5,0.8660) and (0.0,1.7321) within 1e-9; none with no reflector"
        decision: "spec.md:US1-S6"
      - path: crates/simulator/tests/reflector.rs
        status: new
        disposition: add
        assertion: "a reflector set then cleared gives the same samples as none (noise on); obstruction 1.0 and clock 13 panic"
        decision: "spec.md:US1-S7"
    preserved_behavior:
      - "without a reflector every frame is today's (crates/simulator/src/imaging.rs:448-460): every simulator test and every finder rig on the simulator passes unchanged"
      - "ImagingOptics gains no field; its literals keep spreading a default (crates/simulator/tests/imaging.rs:293-296)"
    checks:
      development:
        - "cargo nextest run -p simulator --test reflector"
        - "cargo nextest run -p simulator"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/simulator/src/reflector.rs
      - crates/simulator/src/imaging.rs
      - crates/simulator/src/optics.rs
      - crates/simulator/src/lib.rs
      - crates/simulator/tests/reflector.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/simulator/src/imaging.rs
        other_spec: 054-focus-pause-gives-camera-back
        other_story: US1
        disposition: merge_order
        reason: "090 depends_on_landed 054, whose US1 last changed simulator/src/imaging.rs (a5fb8b85)"
      - path: crates/simulator/src/optics.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US14
        disposition: merge_order
        reason: "090 depends_on_landed 062, whose US14 last changed simulator/src/optics.rs (d0e0737b)"
      - path: crates/simulator/src/lib.rs
        other_spec: 035-live-stack
        other_story: US1
        disposition: merge_order
        reason: "090 depends_on_landed 035, whose US1 last changed simulator/src/lib.rs (7063003f)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/console/collimation_donut.rs
        status: new
        disposition: add
        assertion: "noiseless ring 150 px, seeing 8 px, 2 px cells, coma (0,2.0): shift 0 across within 0.1 px, 3.875 down within 5%"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/collimation_donut.rs
        status: new
        disposition: add
        assertion: "coma 0: shift within 0.1 px of 0, rim radius 75 within 1 px, obstruction 0.25 within 0.02"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/collimation_donut.rs
        status: new
        disposition: add
        assertion: "edge sigma within 10% of 3.40 px at 2 px cells and 15% at 4 px cells"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/console/collimation_donut.rs
        status: new
        disposition: add
        assertion: "a secondary 2.5% of the radius off changes each shift part by under 0.2 px"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/console/collimation_donut.rs
        status: new
        disposition: add
        assertion: "3e5 e-, sky 50/px, read 2.3, 4 px cells, seeds 1-20: all downward shifts within 1.0 px of 3.875, each part's sd under 0.4 px"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/console/collimation_donut.rs
        status: new
        disposition: add
        assertion: "too small, faint, saturated, at the edge and no shadow, in that order"
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/console/collimation_donut.rs
        status: new
        disposition: add
        assertion: "Plane::at(0,0) of a 4x4 RGGB frame 1..16 is 14; saturated_at false, and true at (1,1) with sample 16 at 65535"
        decision: "spec.md:US2-S7"
    preserved_behavior:
      - "066's measure and pick are unchanged: imaging_focus_star.rs and imaging_focus_star_run.rs pass unchanged (Plane gains two readers only)"
    checks:
      development:
        - "cargo nextest run -p finder --test console collimation_donut:: imaging_focus_star::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/collimation.rs
      - crates/finder/src/imaging/focus/star.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/tests/console/collimation_donut.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/focus/star.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US4
        disposition: merge_order
        reason: "090 depends_on_landed 066, whose US4 last changed focus/star.rs (107b9562)"
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US4
        disposition: merge_order
        reason: "090 depends_on_landed 075, whose US4 last changed imaging/mod.rs (b24b3b50); 090's US4 and US5 write it after US2"
      - path: crates/finder/tests/console/main.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: merge_order
        reason: "090 depends_on_landed 076, whose US2 last changed tests/console/main.rs (b00b88be); each later 090 story adds its own mod line"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/console/collimation_reading.rs
        status: new
        disposition: add
        assertion: "six-star field, bare, axis (-1.5,0.5): 6 rings, axis within 0.3 mm, corrected within 0.1 of 0, obstruction within 0.03 of 0.25, seeing within 15% of 2.83 px"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/console/collimation_reading.rs
        status: new
        disposition: add
        assertion: "corrected share 1, axis (-1.5,0.5): axis within 0.3 mm, corrected within 0.1 of 1"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/console/collimation_reading.rs
        status: new
        disposition: add
        assertion: "corrected share 0.75, axis (1.0,-1.0): axis within 0.3 mm, corrected within 0.1 of 0.75"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/console/collimation_reading.rs
        status: new
        disposition: add
        assertion: "noise on, seed 90, bare, axis (-1.5,0.5): axis within 0.35 mm"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/console/collimation_reading.rs
        status: new
        disposition: add
        assertion: "two stars: too few stars (2 rings); focus error 8: too small; focus error 200: too large"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/console/collimation_reading.rs
        status: new
        disposition: add
        assertion: "a seventh star 50 px right of the first: 5 rings (the touching pair dropped)"
        decision: "spec.md:US3-S6"
      - path: crates/finder/tests/console/collimation_reading.rs
        status: new
        disposition: add
        assertion: "judge at 1800/406/4.78 um/4944x3284, HFD 7.5: good, adjust, way off, good, adjust; good_mm 0.951/2.694, way_off_mm 3.856, corner and centre percents as listed"
        decision: "spec.md:US3-S7"
      - path: crates/finder/tests/console/collimation_reading.rs
        status: new
        disposition: add
        assertion: "clock hours 12, 3, 6, 8 and none for (0,-2), (2,0), (0,2), (-1.5,0.5) and (0.01,0) mm"
        decision: "spec.md:US3-S8"
      - path: crates/finder/tests/console/collimation_reading.rs
        status: new
        disposition: add
        assertion: "words: the six exact forms for good, adjust, way off, too small, too large and too few (2), none holding secondary"
        decision: "spec.md:US3-S9"
    preserved_behavior:
      - "066's candidates and pick are unchanged (the ring finder is the reading's own)"
    checks:
      development:
        - "cargo nextest run -p finder --test console collimation_reading:: collimation_donut::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/collimation/reading.rs
      - crates/finder/src/imaging/collimation.rs
      - crates/finder/tests/console/collimation_reading.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/console/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "collimation is {aperture_mm 406.0, knobs [12,4,8], focal_length_mm 1805.3, lines []} with the reflector, absent without"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "POST {} runs 2000 ms at binning 1 and ends done, verdict adjust, frames 3, settled axis within 0.3 mm of (-1.5,0.5), clock 8, words from reading::words; settings back, no lease"
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/console/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "axis (0.3,0): verdict good, words begin Good: the axis point is"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "focus error 0: done after 9 frames, unmeasurable, last.state too_small, words Defocus further"
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/console/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "the five refusals' statuses and words in order, each leaving settings and collimation.run as before"
        decision: "spec.md:US4-S5"
      - path: crates/finder/tests/console/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "DELETE ends stopped with settings back and no lease; a second DELETE answers 200 unchanged"
        decision: "spec.md:US4-S6"
      - path: crates/finder/tests/console/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "only the last collimation frame's file is left; its preview answers 200"
        decision: "spec.md:US4-S7"
      - path: crates/finder/tests/console/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "optics reset during a check: 409 the collimation check is running: reset with stop true to stop it; with stop true 200 and the check stopped"
        decision: "spec.md:US4-S8"
      - path: crates/finder/tests/console/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "README holds ## Collimation before ## Finder alignment and the five texts; GLOSSARY the two terms and the Lease's new holder"
        decision: "spec.md:US4-S9"
    preserved_behavior:
      - "a console without with_reflector shows no collimation key: every landed imaging view test and page fixture is unchanged"
      - "075's holder refusals keep their words for the four landed holders (crates/finder/src/setup.rs:1210-1265)"
      - "README anchors kept: ## Finder alignment before ## Focusing the finder camera (crates/finder/tests/mcp/finder_focus.rs:222-225)"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_collimation:: setup_optics:: imaging_align::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/collimation/check.rs
      - crates/finder/src/imaging/collimation.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/imaging/routes.rs
      - crates/finder/src/api.rs
      - crates/finder/src/setup.rs
      - crates/finder/README.md
      - GLOSSARY.md
      - crates/finder/tests/console/imaging_collimation.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/routes.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US1
        disposition: merge_order
        reason: "090 depends_on_landed 072, whose US1 last changed imaging/routes.rs (129d24b1)"
      - path: crates/finder/src/api.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US3
        disposition: merge_order
        reason: "090 depends_on_landed 076, whose US3 last changed api.rs (9a2b6850); 090's US6 writes it after US4"
      - path: crates/finder/src/setup.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US5
        disposition: merge_order
        reason: "090 depends_on_landed 075, whose US5 last changed setup.rs (a228e0c1); 090's US5 writes it after US4"
      - path: crates/finder/README.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: merge_order
        reason: "090 depends_on_landed 076, whose US2 last changed README.md (b00b88be); 090's US5 to US8 write it after or beside US4"
      - path: GLOSSARY.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US2
        disposition: merge_order
        reason: "090 depends_on_landed 075, whose US2 last changed GLOSSARY.md (e56cc82d); 090's US5 writes it after US4"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "aid true: running, settled adjust after three frames, still running after a fourth"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "knob 8 named then turned 1/8: learning words, a settling frame, changed_at its middle, settled within 0.3 of (-2.5,0.5), line 8 within 0.3 of (-1,0), trend farther, Farther words"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "turning knob 8 back: trend closer, settled within 0.3 of (-1.5,0.5)"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "lines 8 and 12 learned; axis (-2,0): plan [8, 0.25, back] and its words; axis (-2,0.866): knob 8 back within 1/16 of 0.1875, then knob 12 in within 1/16 of 0.125"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "knob named, eight frames without a change: No movement seen words, learning.knob still 8"
        decision: "spec.md:US5-S5"
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "knob route refusals 409 not running, 400 knob 5, 409 no settled point; learning and lines unchanged"
        decision: "spec.md:US5-S6"
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "axis (0.3,0): ends done good with the tighten-the-locks words; a new aid still holds knob 8's line"
        decision: "spec.md:US5-S7"
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "axis (6,0): last.state too_few_stars and the bring-them-back words"
        decision: "spec.md:US5-S8"
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "imaging focus and line-up done tonight: done after an aid with no change, not_done The collimation changed after an aid's change"
        decision: "spec.md:US5-S9"
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "the optics reset empties collimation.lines"
        decision: "spec.md:US5-S10"
      - path: crates/finder/tests/console/imaging_collimation_aid.rs
        status: new
        disposition: add
        assertion: "README holds the knob route, {\"aid\": true}, about 1/8 turn in, The collimation changed and never asks for the secondary; GLOSSARY Collimation aid and Knob line"
        decision: "spec.md:US5-S11"
    preserved_behavior:
      - "062 and 075 redo marks keep their rules: setup_evidence.rs, setup_optics.rs and setup_kept.rs pass unchanged (no collimation run in their rigs, so changed_at is absent)"
      - "the check of US4 keeps its 9-frame end; imaging_collimation.rs passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_collimation_aid:: imaging_collimation:: setup_evidence:: setup_optics::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/collimation/aid.rs
      - crates/finder/src/imaging/collimation.rs
      - crates/finder/src/imaging/collimation/check.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/imaging/routes.rs
      - crates/finder/src/setup.rs
      - crates/finder/README.md
      - GLOSSARY.md
      - crates/finder/tests/console/imaging_collimation_aid.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US6:
    tests:
      - path: crates/finder/tests/mcp/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "get_collimation (read-only), set_collimation_check and name_collimation_knob listed with plan.md's descriptions word for word"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/mcp/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "get_collimation: null without a reflector; the imaging view's collimation with one"
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/mcp/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "on true answers the ended check; aid answers running at once; on false with aid is the one-argument error; on false stops"
        decision: "spec.md:US6-S3"
      - path: crates/finder/tests/mcp/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "a refusal's tool error equals the route's 409 words; a start records the watch link /imaging the collimation check"
        decision: "spec.md:US6-S4"
      - path: crates/finder/tests/mcp/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "name_collimation_knob 8 equals the route's answer; 5 is the not-a-knob tool error"
        decision: "spec.md:US6-S5"
      - path: crates/finder/tests/mcp/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "/api/sim/collimation: the default JSON, axis set, knob 4 turned to (-1.0,1.366), {} 400, 404 without --simulate"
        decision: "spec.md:US6-S6"
      - path: crates/finder/tests/cli/collimation_flags.rs
        status: new
        disposition: add
        assertion: "--mirror-knobs 13, --aperture-mm 0 and --aperture-mm alone each fail naming the flag"
        decision: "spec.md:US6-S7"
      - path: crates/finder/tests/mcp/imaging_collimation.rs
        status: new
        disposition: add
        assertion: "README holds the three tool names and GET /api/sim/collimation"
        decision: "spec.md:US6-S8"
    preserved_behavior:
      - "every landed MCP tool keeps its arguments and description; setup_tools.rs and watch_links.rs pass unchanged"
      - "--simulate without --aperture-mm keeps the simulator without a reflector (the e2e simulate console unchanged)"
    checks:
      development:
        - "cargo nextest run -p finder --test mcp imaging_collimation:: setup_tools:: watch_links::"
        - "cargo nextest run -p finder --test cli collimation_flags:: flags::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/mcp/tools.rs
      - crates/finder/src/api.rs
      - crates/finder/src/main.rs
      - crates/finder/README.md
      - crates/finder/tests/mcp/imaging_collimation.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/tests/cli/collimation_flags.rs
      - crates/finder/tests/cli/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: merge_order
        reason: "090 depends_on_landed 076, whose US2 last changed mcp/tools.rs (b00b88be)"
      - path: crates/finder/src/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "090 depends_on_landed 062, whose US15 last changed main.rs (11e7c64f)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US2
        disposition: merge_order
        reason: "090 depends_on_landed 072, whose US2 last changed tests/mcp/main.rs (c6e7367c)"
      - path: crates/finder/tests/cli/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "090 depends_on_landed 062, whose US15 last changed tests/cli/main.rs (11e7c64f)"
      - path: crates/finder/README.md
        other_spec: 090-collimation-check-before-focus
        other_story: US5
        disposition: concurrent
        reason: "US5 writes inside ## Collimation and one route row; US6 a paragraph after README:192 and a simulator row after README:827"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/web/src/components/CollimationBlock.test.tsx
        status: new
        disposition: add
        assertion: "Image tools: Collimation then Focus with collimation; Focus first and no Collimation without"
        decision: "spec.md:US7-S1"
      - path: crates/finder/web/src/components/CollimationBlock.test.tsx
        status: new
        disposition: add
        assertion: "Start's imaging focus step shows the region Collimation before the focus tools only with collimation"
        decision: "spec.md:US7-S2"
      - path: crates/finder/web/src/components/CollimationBlock.test.tsx
        status: new
        disposition: add
        assertion: "Check, Adjust and Stop send {exposure_ms 2000}, {aid true, exposure_ms 2000} and DELETE"
        decision: "spec.md:US7-S3"
      - path: crates/finder/web/src/components/CollimationBlock.test.tsx
        status: new
        disposition: add
        assertion: "words; preview 12 under svg Axis point on imaging frame 12, viewBox 0 0 4944 3284, ring r 198.7 at (2472,1642), dot (2158.2,1746.6), line to the centre"
        decision: "spec.md:US7-S4"
      - path: crates/finder/web/src/components/CollimationBlock.test.tsx
        status: new
        disposition: add
        assertion: "8 o'clock posts {knob 8}; the plan line 8 o'clock: 1/8 turn back"
        decision: "spec.md:US7-S5"
      - path: crates/finder/web/src/components/CollimationBlock.test.tsx
        status: new
        disposition: add
        assertion: "the svg has the class photo"
        decision: "spec.md:US7-S6"
      - path: crates/finder/web/e2e/collimation.spec.ts
        status: new
        disposition: add
        assertion: "simulate console with the flags, focus 40, axis (-1.5,0.5): Check gives words beginning Adjust: within 60 s and the svg; Night: no screenshot pixel of the block with green or blue above 0 or red above 226"
        decision: "spec.md:US7-S7"
    preserved_behavior:
      - "ImageRows.test.tsx:16-37 reads Focus first on ROWS, which has no collimation"
      - "the default, session, simulate and setup e2e projects keep their servers and flags"
    checks:
      development:
        - "cd crates/finder/web && npm run typecheck && npm test -- CollimationBlock ImageRows StartPage"
        - "cd crates/finder/web && CI=1 npx playwright test --project collimation"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/CollimationBlock.tsx
      - crates/finder/web/src/components/CollimationBlock.test.tsx
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/components/ImagingPage.tsx
      - crates/finder/web/src/components/ImageRows.tsx
      - crates/finder/web/e2e/collimation.spec.ts
      - crates/finder/web/playwright.config.ts
      - crates/finder/README.md
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 075-focus-knows-tonights-optics
        other_story: US6
        disposition: merge_order
        reason: "090 depends_on_landed 075, whose US6 last changed web/src/api.ts (7338b938)"
      - path: crates/finder/web/src/components/StartPage.tsx
        other_spec: 075-focus-knows-tonights-optics
        other_story: US6
        disposition: merge_order
        reason: "090 depends_on_landed 075, whose US6 last changed StartPage.tsx (7338b938)"
      - path: crates/finder/web/src/components/ImagingPage.tsx
        other_spec: 070-image-holds-the-run-first
        other_story: US14
        disposition: merge_order
        reason: "090 depends_on_landed 070, whose US14 last changed ImagingPage.tsx (efe1f28e)"
      - path: crates/finder/web/src/components/ImageRows.tsx
        other_spec: 070-image-holds-the-run-first
        other_story: US2
        disposition: merge_order
        reason: "090 depends_on_landed 070, whose US2 last changed ImageRows.tsx (f1797e12)"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 070-image-holds-the-run-first
        other_story: US1
        disposition: merge_order
        reason: "090 depends_on_landed 070, whose US1 last changed playwright.config.ts (b7f49444)"
    open_questions: []
  US8:
    tests:
      - path: crates/finder/tests/console/stack_coma.rs
        status: new
        disposition: add
        assertion: "axis_from on 30 stars of HFR^2 = 9 + 0.2|p-(-1.5,0.5)|^2: (-1.5,0.5) within 0.01 mm"
        decision: "spec.md:US8-S1"
      - path: crates/finder/tests/console/stack_coma.rs
        status: new
        disposition: add
        assertion: "flat sizes: none, no coma-free point: the field is corrected; 10 stars: none, too few stars (10)"
        decision: "spec.md:US8-S2"
      - path: crates/finder/tests/console/stack_coma.rs
        status: new
        disposition: add
        assertion: "2000x1400 at 4.78 um, bare reflector axis (-1.5,0.5), focus 0, 20 subs: axis.subs 2, first and latest within 1.0 mm, moved_mm under 1.0"
        decision: "spec.md:US8-S3"
      - path: crates/finder/tests/console/stack_coma.rs
        status: new
        disposition: add
        assertion: "README holds axis, every 10th stacked sub and the corrected words"
        decision: "spec.md:US8-S4"
    preserved_behavior:
      - "the live stack stacks, drops and pauses as today: every stack_* test passes unchanged (axis is absent before the 10th sub and changes nothing)"
    checks:
      development:
        - "cargo nextest run -p finder --test console stack_coma:: stack_loop:: stack_gate::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/stack/coma.rs
      - crates/finder/src/imaging/stack.rs
      - crates/finder/src/imaging/stack/service.rs
      - crates/finder/README.md
      - crates/finder/tests/console/stack_coma.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/stack.rs
        other_spec: 035-live-stack
        other_story: US7
        disposition: merge_order
        reason: "090 depends_on_landed 035, whose US7 last changed imaging/stack.rs (dbe6bbae)"
      - path: crates/finder/src/imaging/stack/service.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US5
        disposition: merge_order
        reason: "090 depends_on_landed 074, whose US5 last changed stack/service.rs (61506e8a)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 090-collimation-check-before-focus
        other_story: US2
        disposition: concurrent
        reason: "US8 adds stack_coma after stack_colour; US2 collimation_donut after calibration_library, 80 lines away"
      - path: crates/finder/tests/console/main.rs
        other_spec: 090-collimation-check-before-focus
        other_story: US3
        disposition: concurrent
        reason: "US8 adds stack_coma after stack_colour; US3 collimation_reading near calibration_library"
      - path: crates/finder/tests/console/main.rs
        other_spec: 090-collimation-check-before-focus
        other_story: US4
        disposition: concurrent
        reason: "US8 adds stack_coma after stack_colour; US4 imaging_collimation after imaging_checks"
      - path: crates/finder/tests/console/main.rs
        other_spec: 090-collimation-check-before-focus
        other_story: US5
        disposition: concurrent
        reason: "US8 adds stack_coma after stack_colour; US5 imaging_collimation_aid after US4's line"
      - path: crates/finder/README.md
        other_spec: 090-collimation-check-before-focus
        other_story: US4
        disposition: concurrent
        reason: "US8 one bullet after README:2041 in the live stack's view; US4 ## Collimation after README:1615 and rows after README:477"
      - path: crates/finder/README.md
        other_spec: 090-collimation-check-before-focus
        other_story: US5
        disposition: concurrent
        reason: "US8 after README:2041; US5 inside ## Collimation"
      - path: crates/finder/README.md
        other_spec: 090-collimation-check-before-focus
        other_story: US6
        disposition: concurrent
        reason: "US8 after README:2041; US6 after README:192 and README:827"
      - path: crates/finder/README.md
        other_spec: 090-collimation-check-before-focus
        other_story: US7
        disposition: concurrent
        reason: "US8 after README:2041; US7 at the end of ## Collimation"
    open_questions: []
```
