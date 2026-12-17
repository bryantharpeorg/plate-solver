---
state: draft
depends_on_landed: ["031-imaging-frames-on-console", "032-imaging-solve-and-aim-point", "033-focus-reading-and-aid", "035-live-stack", "050-tools-page-aligns-finder-camera", "054-focus-pause-gives-camera-back", "062-console-keeps-a-setup-checklist", "066-one-focus-button-follows-a-star", "070-image-holds-the-run-first", "072-console-tracks-here-and-serves-the-stack", "074-track-holds-the-imaging-camera-centre", "075-focus-knows-tonights-optics", "076-small-faults-need-no-hand"]
---
# Drafted 2026-12-17 by the plate-solver operator seat's spec agent, at the owner's ask ("i just
# want a way to test mirror collimation as part of the 071 focus flow", then "my assumption is
# that we do this before focusing the 071 so that we can start with donuts"), against `main` at
# 0a57d1cd, from the field night of 2026-12-15 (the seat's measure of where the field's coma
# grows from, on 1,397 saved subs) and a synthetic check of the defocused-star measure run for
# this draft (plan.md § What was read and measured). Two seat addenda the same morning: the
# live loop learns which knob does what and plans the turns (US5), and the check is a
# primary-only touch-up after the owner's laser routine, never asking for the secondary. Every
# `path:line` here was read at 0a57d1cd. Nothing was built: there is no probe build (the owner,
# 2026-12-04). Number 090: 078 stays reserved, 080 is draft PR #606 and pencils 081-089. The
# owner decisions below carry the seat's recommendations and are open until the flip ask.

# Feature Specification: A Collimation Check Before Focus

**Feature Branch**: `090-collimation-check-before-focus`

**Created**: 2026-12-17

**Status**: Draft

**Input**: The owner wants to test the main mirror's collimation as part of the imaging
camera's focus flow, before focusing, on the defocused stars the imaging camera shows at that
point. One press gives a plain verdict (good, adjust or way off) and, when off, which way and
roughly how much; adjusting runs a live loop like 066's focus aid while the owner turns the main
mirror's knobs, and the console learns which knob moves the axis point which way and says how
far to turn each. The tolerance follows tonight's seeing, not a fixed number. It is a
primary-only touch-up after the owner's laser routine (secondary, then primary).

## Clarifications

### Session 2026-12-17 (the owner's ask, the 12-15 measure and the synthetic check)

- Q: What does the owner do at the telescope today? → A: They collimate by hand at setup with
  a laser collimator and a Blug, secondary then primary (as on the 12-15 field night, before imaging),
  then rough-focus the imaging camera by eye on defocused stars and fine-focus with 066's Focus
  button. Nothing in the console reads collimation. The Focus section of the finder README
  says only that the API's `find` searches again after a change of telescope or collimation
  (`crates/finder/README.md:1615`).
- Q: Is collimation measurable from imaging frames? → A: Yes, two ways. In focus, star size
  grows with distance from the point where the main mirror's axis meets the sensor (the axis
  point): on 12-15 the seat fitted HFR² = HFR0² + b·|p − p0|² over every star of each sub and
  found that point 0.9 to 2.7 mm left of the sensor's centre in all five runs, steady within a
  run, moving up to 1.4 mm between runs; one 5 s sub gives it to ±0.4-1.1 mm. Out of focus,
  each defocused star (a ring with the secondary mirror's shadow in it) carries the coma of its
  place, which this spec measures. No defocused frame was kept on 12-15, so the defocused
  measure rests on theory and a synthetic check (below), not on the rig.
- Q: What does a defocused star show of collimation? → A: Third-order coma moves each pupil
  zone's ring along the field height h: zone ρ lands on a circle of radius δρ (δ the defocus)
  whose points sit B·h·ρ²·(2 + cos 2φ, sin 2φ) off the chief ray. The seat's brief derived the
  rim's centre at 2Bh and the shadow's at 2Bhε² (ε the obstruction), a gap of 2Bh(1 − ε²),
  about 1.25 px per mm. That is the zone's light centroid, not its edge: the edge's radial
  displacement is 3Bh·ρ²·cos ψ, so the rim circle sits 3Bh off and the shadow 3Bhε², a gap of
  3Bh(1 − ε²) ≈ 1.87 px per mm of field height on this telescope and camera (F = 1800/406,
  4.78 µm). The synthetic raytrace confirms 1.87-2.08 px/mm for donuts 250 px across.
- Q: Why not judge the shadow in the ring, as the eye does? → A: An offset or slightly
  misplaced secondary moves its shadow by the offset's share of the ring: on the synthetic
  donuts a secondary 2.5% of the pupil's radius off moves the rim-to-shadow gap by 1.3-3.0 px,
  which reads as 0.7-1.6 mm of axis error, the size of the tolerance. This spec measures the
  rim's centre against the ring's light centroid instead, Bh(2 − ε²) ≈ 1.29 px per mm: the same
  secondary moves it by 0.04-0.15 mm, the shadow need only be seen (not centred), and ε barely
  matters (2 − ε² is 1.91 to 2.0 for ε up to 0.3).
- Q: Does a coma corrector change the measure? → A: A corrector cancels the field's coma about
  its own axis (the sensor's centre), leaving a coma that is the same everywhere: the shift
  field is S(p) = G·(p − c) + S_c, with G = G₀ bare and 0 fully corrected, and S_c = −G₀·(axis
  point) in both. Fitting G and S_c over at least three rings needs no corrector setting: on 20
  synthetic frames of 3 rings each the axis point came within 0.11-0.16 mm (median) of the
  truth for bare, 75%-corrected and fully corrected optics, and G read the corrected share to
  ±0.02. A corrector setting instead (per-ring formula) was 1.0-1.2 mm off at 75% correction.
  The fitted share also gives the tolerance its shape: bare optics are judged at the worst
  corner, corrected optics everywhere alike.
- Q: How good is the measure? → A: Synthetic (plan.md § What was read and measured): the
  ring's shift matches third order within ±5% for rings 100-200 px across and field heights to
  10 mm (−2 to −15% at 14-17 mm); a ring of 3×10⁵ electrons on 50 e-/px of sky at binning 2
  reads its shift to 0.2-0.3 px (0.15-0.25 mm); a frame's axis point from 3 to 15 rings to
  0.05-0.3 mm. The rim's edge width gives the seeing within 10% at 2 × 2 cells and 12% at
  4 × 4 cells once the cell and the measure's own smoothing are taken out.
- Q: Which way does the image move when the owner turns a knob? → A: A primary tilt that
  moves the axis point by 1 mm on the sensor moves the stars about 2 mm (field shift 2τf
  against τf), so the rings walk across the frame while the owner collimates: every frame is
  measured wherever its rings are, and when too few stay in the frame the console says to
  bring them back.
- Q: The seat's first addendum (the owner asked how several knob turns are guided)? → A: Check
  gives the verdict, the axis point, an arrow from it to the sensor's centre and a good-zone
  ring sized by tonight's seeing. Adjust starts the loop; the console asks the owner to name a
  knob by its clock position (seen from behind the mirror) and turn it about 1/8 turn in, and
  learns from the next frames that knob's line: where the axis point moves per 1/8 turn,
  kept for this console run while the camera is not turned in the focuser. It says Closer or
  Farther, and "turn it back past where it started" when the knob moved the point away. Once
  two knobs are learned it gives a plan in turns, updated every few seconds. Inside the ring:
  "Good. Tighten the locks, then press Check again"; a later check reuses the learned lines.
  After a change the setup checklist marks the line-up to redo; focus (066) is next. No stored
  cross-night calibration (the camera comes off between nights, turning the sensor).
- Q: The seat's second addendum (the owner, the same morning)? → A: The check is a primary-only touch-up
  after the laser routine. It never asks for a secondary adjustment (one star cannot tell a
  secondary tilt from a primary tilt; the laser sets the secondary). The spider vanes' shadows
  (their angle is the camera's turn in the focuser) are out of 090, as later options: squaring
  diffraction spikes to the frame, and letting learned knob lines carry across nights. A ring
  clipped on one side (on 12-15, during rough focus, an off-axis ring showed a flat edge and a notch) is
  at most a warning option, recommended out of 090 (D7).
- Q: Where does it sit in the flow? → A: Before focus, inside the imaging camera's focus step:
  the Start page's focus step and an Image tools row before Focus show it (D1). The landed
  checklist has steps Equipment, finder focus, first solve, improve GoTo, imaging focus,
  line-up, darks and flats (`crates/finder/src/setup.rs:46-54`); this spec adds no step.
- Q: What does it need to know? → A: The focal ratio: the focal length the console already
  has (the kept imaging scale, else `--focal-length-mm`, `crates/finder/src/main.rs:52-54`) and
  a new `--aperture-mm`; and the main mirror's knobs, a new `--mirror-knobs` (clock positions
  seen from behind the mirror). The obstruction and the corrector's effect are read from the
  rings. A console without both flags offers nothing new (a refractor's console never shows
  it), so every landed test and page keeps its shape.

## Owner decisions

Eight decisions, each with the seat's recommendation first. Everything else in this spec is the
seat's reading or a clear case it decided (plan.md § Decided here).

1. **D1: the method and its place** (US2 to US5, US7). (a) **The defocused check (rim centre
   against light centroid) before focus, inside the imaging focus step and as an Image tools row
   before Focus; no new checklist step.** (b) Its own optional checklist step before the
   imaging focus step, offered with the flags (a `StepId` with its own evidence, skip and redo
   rules: more bookkeeping for the same press). (c) The brief's rim-against-shadow measure (the eye's star test), which an offset
   secondary biases by 0.7-1.6 mm. **Recommendation: (a)**: the owner asked for it "as part of
   the 071 focus flow", and the rim-against-centroid measure is immune to the secondary's
   placement.
2. **D2: tonight's seeing before focus** (US3, FR-011). (a) **The rings' own rim edge width
   (median over the frame's rings, as a half-flux diameter of the same Gaussian), shown with
   its source.** (b) The focus record's earlier part (the smallest reading earlier nights gave:
   not tonight's, and stricter). (c) A fixed seeing setting. **Recommendation: (a)**: it is
   tonight's and is measured on the same frames; synthetic within 12%.
3. **D3: the verdict's numbers** (US3, FR-012). Star size HFR² = HFR0² + b·h² with HFR0 half
   the seeing's diameter and b = (0.67/(16F²))² (third-order coma of a 25% obstructed
   paraboloid, plan.md § The verdict). (a) **Good while the axis point's offset costs under +5%
   star size at the worst corner for that offset (bare; everywhere alike when corrected); way off
   past +10% at the sensor's centre; adjust between.** On this telescope at 7.5 px seeing:
   good under 0.95 mm bare (2.69 mm corrected), way off past 3.86 mm. (b) +10% / +20%. (c) b
   from the in-focus fit of a field night instead of theory (12-15 measured b 1.6 times
   smaller, which would loosen good to about 1.1 mm). **Recommendation: (a)** with theory's b:
   optics-driven, no measurement to keep.
4. **D4: the optics facts the console needs** (US4, US6). (a) **Two flags beside
   `--focal-length-mm`: `--aperture-mm` (the clear aperture) and `--mirror-knobs` (2 to 4 clock
   hours seen from behind the mirror, such as `12,4,8`), each requiring the other; obstruction
   and corrector read from the rings.** (b) Settings page fields kept in the console. (c) A
   question at each check (aperture, corrector on or off). **Recommendation: (a)**: set once in
   the field kit's start line, like the focal length; no corrector toggle to get wrong (a wrong
   toggle cost 1-2.7 mm in the synthetic check).
5. **D5: the frames** (US4, US5). (a) **2 s frames at the gain in force, whole sensor, at the
   largest binning whose cell is at most 20 µm (binning 2 on the imaging camera); a reading
   needs 3 rings; a settled axis point is the median of the last three readings; the check
   ends at its first; the aid sets aside the frame that shows a change and the next, and ends
   by itself once settled good.** (b) 5 s frames (fainter rings count, slower loop). (c) Binning
   1 (finer cells, four times the bytes). **Recommendation: (a)**: on 12-15 the owner's 1 s
   gain 0 preview showed a faint ring; 2 s at the subs' gain 90 gives a 10th-magnitude ring
   about 3×10⁵ electrons, the synthetic floor for 0.2-0.3 px.
6. **D6: which knob** (US5). (a) **The seat's flow: name a knob and turn it about 1/8 turn
   in; the console learns that knob's line (axis-point movement per 1/8 turn) from the next
   settled point, says Closer or Farther, and with two lines at least 30° apart plans the turns
   (rounded to sixteenths); lines are kept for this console run and forgotten by "I changed the
   optics" or a restart.** (b) The arrow and the trend only. (c) A stored calibration in tube
   coordinates (needs an imaging solve's sky angle and the mount's parallactic angle, which
   rings cannot give): a later option. **Recommendation: (a)**.
7. **D7: what a collimation change marks, and the clipped-ring warning** (US5). (a) **A change
   the aid sees marks the line-up and the imaging focus steps to redo ("The collimation
   changed"), met by newer evidence as 062's and 075's marks are; no warning for a ring clipped
   on one side.** (b) Mark the line-up only (the relation's outlier rule re-opens it on the
   first imaging solve over 120″ off anyway, `crates/finder/src/imaging/relation.rs:50`). (c)
   Also warn when a ring's rim is clipped on one side (a sign the secondary is off). **
   Recommendation: (a)**: a primary turn moves the image about 2 mm per mm and pushing a knob
   moves the mirror along its axis, past the 24 µm critical focus zone of f/4.4; the warning
   is out of 090 (the laser sets the secondary).
8. **D8: the in-focus monitor during a run** (US8). (a) **In 090 as the last, separable story:
   the live stack notes the axis point every 10th stacked sub from the in-focus size fit (bare
   optics), so a run's view says whether collimation held.** (b) A later spec. (c) Never.
   **Recommendation: (a)**, as the seat asked; it shares nothing with US2-US7 but the README
   and the console test binary, and can be dropped at the flip without touching them.

**The Sol-only list** (plan.md § Builders): US3, US4 and US5.

## Owner approvals

Flipping this spec to `ready` approves the decisions above. **No existing test changes**: every
landed test, page fixture and e2e run builds a console without `--aperture-mm` and
`--mirror-knobs`, which offers nothing new, and no simulator frame changes without a reflector
(plan.md § Shapes that existing tests pin). No golden, recorded fixture, `scripts/ci/`,
`.github/`, `deny.toml`, `ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or `Cargo.lock` changes, no
crate is added, no proto changes and no MCP tool's arguments or description change. Three MCP
tools and two flags are added.

## User Scenarios & Testing *(mandatory)*

Rigs named below:

- **The pupil generator** (US2's test file): a defocused star drawn in the test itself by
  third-order defocus and coma (FR-002's formula) over a 256 × 256 pupil grid, deposited on a
  grid of half sensor pixels, blurred by a Gaussian of the given full width at half maximum,
  summed into mono cells of the given size, scaled to the given electrons, with sky and read
  noise drawn from a seeded generator when asked; a cell of 2 or 4 px is passed to `Plane::new`
  as binning 2 or 4 with no mosaic.
- **The six-star field** (US3 to US5, US7): the simulated imaging camera (1236 × 822 pixels of
  19.12 µm, RGGB) with noise off unless named, and six stars of magnitude 9 given with
  `with_stars` at sensor pixels (450, 200), (618, 200), (786, 200), (450, 622), (618, 622) and
  (786, 622) of the frame without a reflector (each placed through the frame truth's tangent
  plane, as `crates/finder/tests/console/steering_error.rs:120-135` builds its solve), focus
  error 40, and the simulator's reflector of aperture 406 mm and obstruction 0.25 at the
  scenario's axis point.
- **The collimation rig** (US4, US5): the console's imaging rig of the finder alignment's tests
  (`crates/finder/tests/console/imaging_align.rs:48`), the camera ready, built with
  `with_reflector(406.0, [12, 4, 8])` and `with_focal_length_mm(1805.3)` (the simulator's
  focal length: its 23.63 mm wide sensor spans 0.75°), its camera given the six-star field, the
  simulator's reflector bare with its twelve o'clock at 30° and 8 mm a turn.

### User Story 1 - The simulator draws a reflector's defocused stars and turns its knobs (Priority: P1)

As the developer, I want the simulated imaging camera to draw a reflector's stars as third-order
optics draw them, defocused rings with coma about a main mirror's axis point that its knobs
move, so the console's measure and loop can be tested on the factory's gates.

**Why this priority**: every later story's tests need rings with a known axis point.

**Independent Test**: `crates/simulator/tests/reflector.rs`, new, under `cargo nextest run`
(`-p simulator --test reflector`).

**Acceptance Scenarios**:

1. **Given** `simulator::reflector::spread` with defocus 40 px, coma (0, 0), obstruction 0.25
   and sigma 1.2 px, **When** a committed test sums its light, **Then** the light centroid is
   within 0.02 px of the chief ray, the light within 6 px of the chief ray is under 1% of the
   total, and the light more than 44 px from it is under 1% of the total.
2. **Given** `spread` with defocus 0, coma (2.0, 0) px, obstruction 0.25 and sigma 1.2 px,
   **When** a committed test takes its light centroid, **Then** it lies 2.125 px right of the
   chief ray (2.0 × (1 + 0.25²)) within 0.02 px and within 0.02 px of it vertically.
3. **Given** `spread` with defocus 40 px, coma (0, 3.0) px, obstruction 0.25 and sigma 1.2 px,
   **When** a committed test takes its light centroid, **Then** it lies 3.1875 px below the
   chief ray within 0.03 px and within 0.02 px of it horizontally.
4. **Given** a reflector of aperture 406 mm, axis point (0, 0) mm and corrected share 0 on the
   default imaging optics, **When** a committed test calls `simulator::reflector::coma_px` for a
   chief ray 8 mm right of the sensor's centre, **Then** it answers (1.3226, 0.0) px within
   0.001 (8 / (16 F²) / 0.01912 mm with F = 1805.3 / 406), and for a reflector with axis point
   (−1.0, 0.5) mm and corrected share 1 it answers (0.1653, −0.0827) px within 0.001 at any
   chief ray, (8, 0) and (−5, 3) mm alike.
5. **Given** two simulated imaging cameras on the same simulator time with noise off and one
   star of magnitude 8 at the frame truth's centre, one frame taken with no reflector and one
   with a reflector at axis point (1.0, −0.5) mm, bare, focus error 0, **When** a committed test
   takes the star's light centroid in each, **Then** the second lies (104.78, −52.39) px from the
   first within 0.1 px: twice the axis point in pixels, (104.60, −52.30), plus the coma centroid
   of a chief ray 1.0 mm right of and 0.5 mm above the axis point, (0.18, −0.09).
6. **Given** a reflector with its twelve o'clock at 30° and 8 mm a turn at axis point (0, 0),
   **When** a committed test calls `turn_knob(4, 0.125)` and then `turn_knob(12, -0.125)`,
   **Then** they answer (0.5, 0.8660) mm and (0.0, 1.7321) mm within 1e-9, and with no reflector
   `turn_knob(4, 0.125)` answers none.
7. **Given** a simulator whose reflector was set and then set to none, and a simulator that
   never had one, on the same seed and time, **When** each takes a 1000 ms frame with noise on,
   **Then** the two frames' samples are equal, and `set_reflector` with obstruction 1.0, and
   `turn_knob` with clock 13, each panic.

---

### User Story 2 - One defocused star measured (Priority: P1)

As the observer, I want each ring the imaging camera shows measured for the coma it carries,
its rim against its light, so the console can tell where the main mirror's axis meets the
sensor without my eye on the secondary's shadow.

**Why this priority**: the measure every reading rests on.

**Independent Test**: `crates/finder/tests/console/collimation_donut.rs`, new, under `cargo
nextest run` (`--test console collimation_donut::`), on the pupil generator.

**Acceptance Scenarios**:

1. **Given** the pupil generator's noiseless ring 150 px across, seeing 8 px full width, 2 px
   cells, obstruction 0.25 and coma (0, 2.0) px, **When** a committed test calls
   `collimation::measure_donut` at its chief ray with radius 75 px, **Then** the shift is
   within 0.1 px of 0 across and within 5% of 3.875 px (2.0 × (2 − 0.25²)) down.
2. **Given** the same ring with coma (0, 0), **When** `measure_donut` measures it, **Then** each
   shift component is within 0.1 px of 0, the rim radius is within 1 px of 75 and the
   obstruction within 0.02 of 0.25.
3. **Given** the ring of scenario 2 at seeing 8 px full width, once with 2 px cells and once
   with 4 px cells, **When** `measure_donut` measures each, **Then** the edge sigma is within
   10% of 3.40 px with 2 px cells and within 15% of it with 4 px cells.
4. **Given** the ring of scenario 2 drawn with the secondary's shadow moved 2.5% of the pupil's
   radius across the ring, **When** `measure_donut` measures it, **Then** each shift component
   differs from scenario 2's by under 0.2 px.
5. **Given** the ring of scenario 1 with 4 px cells, 3×10⁵ electrons, 50 electrons of sky a
   pixel and read noise 2.3 electrons, drawn 20 times from seeds 1 to 20, **When**
   `measure_donut` measures each, **Then** all 20 answer a shift whose downward part is within
   1.0 px of 3.875, and each component's standard deviation over the 20 is under 0.4 px.
6. **Given** five pupil-generator frames, a ring 16 px across with 1 px cells, a ring of 10³
   electrons on 50 electrons of sky a pixel, a ring whose rim samples sit at full scale, a ring
   of scenario 2's kind centred 30 px from the frame's left edge, and a filled disc (obstruction 0), **When**
   `measure_donut` measures each at its chief ray and radius, **Then** it answers too small,
   faint, saturated, at the edge and no shadow, in that order.
7. **Given** a 4 × 4 frame of 16-bit samples 1 to 16 in row order with the mosaic RGGB, and the
   same frame with sample 16 at 65,535, **When** a committed test reads `Plane::at(0, 0)`,
   `Plane::saturated_at(0, 0)` and, on the second, `Plane::saturated_at(1, 1)`, **Then** they
   answer 14 (1 + 2 + 5 + 6), false and true.

---

### User Story 3 - The axis point read from a frame, and its verdict (Priority: P1)

As the observer, I want every frame of rings to say where the main mirror's axis meets the
sensor, in millimetres from its centre, and whether that is good, needs adjusting or is way
off for tonight's seeing, so one press can answer me.

**Why this priority**: the verdict the check and the loop give.

**Independent Test**: `crates/finder/tests/console/collimation_reading.rs`, new, under `cargo
nextest run` (`--test console collimation_reading::`), on the six-star field.

**Acceptance Scenarios**:

1. **Given** the six-star field, bare, axis point (−1.5, 0.5) mm, **When** a committed test
   decodes a 1000 ms frame at binning 1 into a `Plane` and calls `collimation::reading::read_frame`
   with the simulator's optics (focal length 1805.3 mm, aperture 406 mm, 19.12 µm, 1236 × 822),
   **Then** it reads 6 rings, an axis point within 0.3 mm of (−1.5, 0.5), a corrected share
   within 0.1 of 0, an obstruction within 0.03 of 0.25 and a seeing diameter within 15% of 2.83
   px.
2. **Given** the six-star field with the reflector's corrected share 1 at axis point (−1.5,
   0.5) mm, **When** `read_frame` reads a frame as in scenario 1, **Then** the axis point is
   within 0.3 mm of (−1.5, 0.5) and the corrected share within 0.1 of 1.
3. **Given** the six-star field with corrected share 0.75 at axis point (1.0, −1.0) mm, **When**
   `read_frame` reads a frame, **Then** the axis point is within 0.3 mm of (1.0, −1.0) and the
   corrected share within 0.1 of 0.75.
4. **Given** the six-star field, bare, axis point (−1.5, 0.5) mm, with the camera's noise on
   and seed 90, **When** `read_frame` reads a frame, **Then** the axis point is within 0.35 mm of
   (−1.5, 0.5).
5. **Given** three frames, the six-star field with only its first two stars, the six-star field
   at focus error 8, and the six-star field at focus error 200, **When** `read_frame` reads each,
   **Then** it answers too few stars with 2 rings, too small, and too large, in that order.
6. **Given** the six-star field with a seventh star 50 px right of the first, **When**
   `read_frame` reads a frame, **Then** it reads 5 rings (the touching pair is dropped).
7. **Given** the imaging camera's optics (focal length 1800 mm, aperture 406 mm, 4.78 µm, 4944
   × 3284) and a seeing diameter of 7.5 px, **When** a committed test calls
   `collimation::reading::judge` for axis points (0.6, 0), (2.0, 0) and (4.5, 0) mm bare, and
   (2.0, 0) and (3.0, 0) mm with corrected share 1, **Then** the verdicts are good, adjust,
   way off, good and adjust; `good_mm` is 0.951, 0.951, 0.951, 2.694 and 2.694 and `way_off_mm`
   3.856 each time, within 0.002; `corner_pct` is 3.15, 10.60, 24.25, 2.79 and 6.17 and
   `centre_pct` 0.25, 2.79, 13.40, 2.79 and 6.17, within 0.01.
8. **Given** `judge` as in scenario 7, **When** it judges axis points (0, −2), (2, 0), (0, 2),
   (−1.5, 0.5) and (0.01, 0) mm bare, **Then** the clock hours are 12, 3, 6, 8 and none.
9. **Given** `collimation::reading::words`, **When** a committed test asks it for a good point
   0.6 mm toward 3 o'clock costing 3.1% at the corner, an adjust point 1.6 mm toward 8 o'clock
   costing 8.4%, a way-off point 4.5 mm toward 3 o'clock, and frames too small, too large and
   with too few stars (2 rings), **Then** it answers `Good: the axis point is 0.6 mm from the
   centre, toward 3 o'clock; +3% star size at the worst corner`, `Adjust: the axis point is 1.6
   mm from the centre, toward 8 o'clock; +8% star size at the worst corner. Press Adjust and turn
   the main mirror's knobs`, `Way off: the axis point is 4.5 mm from the centre, toward 3
   o'clock: collimate with the laser, then check again`, `Defocus further: the stars are not
   rings yet`, `Defocus less: the rings are too large` and `Too few rings (2): point at a
   richer field or use a longer frame time`, and none of them holds the word `secondary`.

---

### User Story 4 - One press checks collimation (Priority: P1)

As the observer, before focusing the imaging camera, I want one press to take a few frames of
the defocused stars and tell me good, adjust or way off, where the axis point is and what it
costs, so I know whether to touch the main mirror.

**Why this priority**: the owner's one press.

**Independent Test**: `crates/finder/tests/console/imaging_collimation.rs`, new, under `cargo
nextest run` (`--test console imaging_collimation::`), on the collimation rig.

**Acceptance Scenarios**:

1. **Given** the collimation rig, and the same rig built without `with_reflector`, **When** a
   committed test reads `GET /api/imaging` on each, **Then** the first's `collimation` is
   `{"aperture_mm":406.0,"knobs":[12,4,8],"focal_length_mm":1805.3,"lines":[]}` and the second
   has no `collimation` key.
2. **Given** the collimation rig at axis point (−1.5, 0.5) mm, **When** a committed test posts
   `{}` to `POST /api/imaging/collimation` and then waits until `collimation.run.state` is
   `ended`, **Then** the first answer is 200 with `run.state` `running`, `aid` false,
   `exposure_ms` 2000 and `binning` 1; the ended run has `ended_reason` `done`, `verdict`
   `adjust`, `frames` 3, `settled.axis_mm` within 0.3 mm of (−1.5, 0.5), `settled.clock` 8 and
   `words` equal to `collimation::reading::words` for its settled point; and the imaging settings'
   exposure, binning, region and node copy equal those before the post, with no lease held.
3. **Given** the collimation rig at axis point (0.3, 0) mm, **When** a check runs to its end,
   **Then** its `verdict` is `good` and its `words` begin `Good: the axis point is`.
4. **Given** the collimation rig at focus error 0, **When** a check runs to its end, **Then**
   it ended `done` after 9 frames with `verdict` `unmeasurable`, `last.state` `too_small` and
   `words` `Defocus further: the stars are not rings yet`.
5. **Given** five rigs: the collimation rig without `with_reflector`; the collimation rig
   without a focal length; the collimation rig with a check running; the collimation rig asked
   for `exposure_ms` 0; and the collimation rig with the focus aid running, **When** each posts
   to `POST /api/imaging/collimation`, **Then** they answer 409 `this console has no reflector's
   aperture and knobs: start it with --aperture-mm and --mirror-knobs`, 409 `the imaging
   camera's focal length is unknown: start the console with --focal-length-mm, or solve an
   imaging frame on the Imaging page`, 409 `the collimation check is already running`, 400
   `exposure_ms 0 is outside the camera's range 1–3600000 ms` and 409 naming `the focus aid`,
   and in each the imaging settings and the `collimation.run` (absent, or the running check) are
   as before the post.
6. **Given** a check running on the collimation rig, **When** a committed test sends `DELETE
   /api/imaging/collimation`, and then sends it again, **Then** the first answer has
   `run.ended_reason` `stopped`, the imaging settings as before the check and no lease held, and
   the second answers 200 with the same `collimation`.
7. **Given** a check that ended `done` on the collimation rig, **When** a committed test lists
   the imaging folder, **Then** of the frames with the purpose `collimation` only the last
   one's file is there, and its preview `GET /api/imaging/frames/{last.frame_id}/preview.jpg`
   answers 200.
8. **Given** a check running on the collimation rig, **When** a committed test posts `POST
   /api/setup/reset` with `{"what":"optics"}` and then with `{"what":"optics","stop":true}`,
   **Then** the first answers 409 `the collimation check is running: reset with stop true to stop
   it` with the check still running, and the second answers 200 with the check ended `stopped`.
9. **Given** `crates/finder/README.md` and `GLOSSARY.md`, **When** a committed test reads them,
   **Then** the README holds `## Collimation` before `## Finder alignment` and the texts `POST
   /api/imaging/collimation`, `the collimation check`, `--aperture-mm`, `--mirror-knobs` and `a
   primary-only touch-up after the laser`, and the glossary holds `**Collimation check**`,
   `**Axis point**` and, in its Lease entry, `the collimation check`.

---

### User Story 5 - Adjust: a live loop that learns the knobs (Priority: P1)

As the observer at the back of the mirror, I want the console to follow the axis point every
few seconds while I turn a knob, tell me closer or farther, learn which way each knob moves it
and then tell me how far to turn which knob, so I reach the good zone in a few turns.

**Why this priority**: the owner's live loop.

**Independent Test**: `crates/finder/tests/console/imaging_collimation_aid.rs`, new, under
`cargo nextest run` (`--test console imaging_collimation_aid::`), on the collimation rig at
axis point (−1.5, 0.5) mm, turning the simulator's knobs with `turn_knob`.

**Acceptance Scenarios**:

1. **Given** the collimation rig, **When** a committed test posts `{"aid": true}` and waits for
   three frames, **Then** `run.aid` is true, `run.state` `running`, `settled.verdict` `adjust`,
   and the run is still running after a fourth frame.
2. **Given** a settled aid, **When** the test posts `{"knob": 8}` to `POST
   /api/imaging/collimation/knob`, calls `turn_knob(8, 0.125)` and waits for the next settled
   axis point, **Then** the knob post answered 200 with `learning.knob` 8 and `words` `Turn the 8
   o'clock knob about 1/8 turn in (clockwise, seen from behind the mirror)`; the first frame whose
   reading moved has `last.state` `settling`; `collimation.changed_at` equals that frame's middle; the
   new settled point is within 0.3 mm of (−2.5, 0.5); `collimation.lines` holds knob 8 within 0.3
   mm of (−1.0, 0.0); `trend` is `farther`; `learning` is absent; and `words` is `Farther: turn
   the 8 o'clock knob back past where it started`.
3. **Given** scenario 2's aid, **When** the test calls `turn_knob(8, -0.125)` and waits for the
   next settled point, **Then** `trend` is `closer` and the settled point is within 0.3 mm of
   (−1.5, 0.5).
4. **Given** an aid that has learned knob 8 as in scenario 2 and then knob 12 the same way
   (`turn_knob(12, 0.125)`), **When** the test sets the simulator's axis point to (−2.0, 0.0) mm
   and waits for the next settled point, **Then** `plan` is `[{"knob":8,"turns":0.25,"way":"back"}]`
   and `words` is `Turn the 8 o'clock knob about 1/4 turn back`; and when it then sets the axis
   point to (−2.0, 0.866) mm, `plan` has two entries, knob 8 `back` with `turns` within 1/16 of
   0.1875 and then knob 12 `in` with `turns` within 1/16 of 0.125, and `words` begins `Turn the 8
   o'clock knob about`.
5. **Given** an aid with knob 8 named and no turn made, **When** eight frames pass, **Then**
   `words` is `No movement seen: turn the 8 o'clock knob about 1/8 turn in` and `learning.knob`
   is still 8.
6. **Given** three rigs: the collimation rig with no aid running, an aid running, and an aid
   running before its first settled point, **When** each posts to `POST
   /api/imaging/collimation/knob` `{"knob": 8}`, `{"knob": 5}` and `{"knob": 8}` in that order,
   **Then** they answer 409 `the collimation aid is not running`, 400 `knob 5 is not one of
   this console's knobs: 12, 4, 8` and 409 `wait for a settled axis point before turning a knob`,
   and none changes `learning` or `lines`.
7. **Given** an aid that has learned knob 8, **When** the test sets the axis point to (0.3, 0.0)
   mm and waits, **Then** the run ends `done` with `verdict` `good` and `words` `Good. Tighten the
   locks, then press Check again`, and a new aid's first answer still holds knob 8's line in
   `collimation.lines`.
8. **Given** a settled aid, **When** the test sets the axis point to (6.0, 0.0) mm and waits for
   the next frame, **Then** `last.state` is `too_few_stars` and `words` is `The stars moved off:
   bring them back to the frame`.
9. **Given** the collimation rig whose setup kind is imaging with the imaging focus and
   line-up steps done tonight (their evidence written to `session.json` before the rig starts,
   as `crates/finder/tests/console/setup_evidence.rs` writes it), **When** a first aid runs three
   frames with no change and is stopped, and a second aid then sees a change
   (`turn_knob(8, 0.125)`), and the test reads `GET /api/setup` after each, **Then** after the
   first both steps are `done`, and after the second both are `not_done` with the reason `The
   collimation changed`.
10. **Given** an aid that learned knob 8 and was then stopped, **When** the test posts `POST
    /api/setup/reset` with `{"what":"optics"}`, **Then** `collimation.lines` is empty.
11. **Given** `crates/finder/README.md` and `GLOSSARY.md`, **When** a committed test reads them,
    **Then** the README holds `POST /api/imaging/collimation/knob`, `{"aid": true}`, `about 1/8
    turn in`, `The collimation changed` and `never asks for the secondary`, and the glossary holds
    `**Collimation aid**` and `**Knob line**`.

---

### User Story 6 - MCP tools and the simulator's knobs on the console (Priority: P2)

As an MCP client, I want to read the collimation, run a check or the aid and name a knob as the
page does; as a developer at a desk, I want `finder --simulate` to have a reflector whose axis
point and knobs I can set.

**Why this priority**: the agents drive setup by MCP; the page's end-to-end test needs the
simulator's knobs.

**Independent Test**: `crates/finder/tests/mcp/imaging_collimation.rs` and
`crates/finder/tests/cli/collimation_flags.rs`, new, under `cargo nextest run` (`--test mcp
imaging_collimation::`, `--test cli collimation_flags::`).

**Acceptance Scenarios**:

1. **Given** the MCP endpoint of a console with a reflector, **When** a committed test lists
   its tools, **Then** `get_collimation` (read-only), `set_collimation_check` and
   `name_collimation_knob` are listed with the descriptions plan.md § MCP gives word for word.
2. **Given** a console without a reflector and the collimation rig's console, **When** each
   calls `get_collimation` with no arguments, **Then** the first answers `{"collimation":null}`
   and the second `{"collimation": …}` equal to `GET /api/imaging`'s `collimation`.
3. **Given** the collimation rig's console, **When** a committed test calls
   `set_collimation_check` with `{"on":true}`, then `{"on":true,"aid":true}`, then
   `{"on":false,"aid":true}`, then `{"on":false}`, **Then** the first answers once the check has
   ended, with `run.ended_reason` `done` and its `verdict`; the second at once with `run.state`
   `running`; the third the tool error `set_collimation_check with on false takes no other
   argument`; and the fourth `run.ended_reason` `stopped`.
4. **Given** the collimation rig's console with the focus aid running, **When**
   `set_collimation_check` `{"on":true}` is called, **Then** it answers a tool error whose text
   equals the route's 409 words, and a successful `{"on":true}` call records the watch link
   `/imaging` named `the collimation check`.
5. **Given** an aid running and settled, **When** `name_collimation_knob` is called with
   `{"knob":8}` and with `{"knob":5}`, **Then** the first answers the same `collimation` as `POST
   /api/imaging/collimation/knob` would and the second the tool error `knob 5 is not one of this
   console's knobs: 12, 4, 8`.
6. **Given** a simulate console built as `finder --simulate --aperture-mm 406 --mirror-knobs
   12,4,8` builds it, **When** a committed test reads `GET /api/sim/collimation`, posts
   `{"axis_mm":{"x":-1.5,"y":0.5}}`, posts `{"knob":4,"turns":0.125}`, posts `{}`, and reads it on
   a console without `--simulate`, **Then** the answers are `{"aperture_mm":406.0,"obstruction":0.25,"axis_mm":{"x":0.0,"y":0.0},"corrected":0.0,"twelve_deg":30.0,"mm_per_turn":8.0}`,
   the same with `axis_mm` (−1.5, 0.5), the same with `axis_mm` (−1.0, 1.366) within 0.001,
   400 `give axis_mm, or knob and turns`, and 404.
7. **Given** the built `finder`, **When** a committed test runs it with `--aperture-mm 406
   --mirror-knobs 13`, with `--aperture-mm 0 --mirror-knobs 12,4,8`, and with `--aperture-mm 406`
   alone, **Then** each exits with a failure and its standard error names `--mirror-knobs`,
   `--aperture-mm` and `--mirror-knobs` respectively.
8. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds
   `get_collimation`, `set_collimation_check`, `name_collimation_knob` and `` `GET /api/sim/collimation` ``.

---

### User Story 7 - The page shows the check before Focus (Priority: P1)

As the observer with a phone at the back of the mirror, I want the check and the loop on the
Start page's focus step and in the Image tools before Focus: the verdict, the frame with the
axis point, an arrow to the centre and the good-zone ring, the knob buttons and the turns.

**Why this priority**: the owner uses the page.

**Independent Test**: `crates/finder/web/src/components/CollimationBlock.test.tsx` (Vitest) and
`crates/finder/web/e2e/collimation.spec.ts` (Playwright, its own project and console in
`crates/finder/web/playwright.config.ts`), new, under the `test` gate's `npm test` and `CI=1 npm
run e2e`.

**Acceptance Scenarios**:

1. **Given** the Image page with an imaging view holding `collimation` and one without it,
   **When** a committed test reads the list `Image tools`, **Then** the first's first row is the
   button `Collimation` and its second `Focus`, and the second's first row is `Focus` with no
   `Collimation` row.
2. **Given** the Start page on the imaging focus step with an imaging view holding
   `collimation`, and with one without it, **When** a committed test reads the step, **Then** the
   first shows the region `Collimation` before the focus tools and the second shows no region
   `Collimation`.
3. **Given** the Collimation block with frame time 2 s chosen, **When** a committed test presses
   `Check`, `Adjust` and, while running, `Stop`, **Then** the page sends `POST
   /api/imaging/collimation` with `{"exposure_ms":2000}`, then `{"aid":true,"exposure_ms":2000}`,
   then `DELETE /api/imaging/collimation`.
4. **Given** the block with an ended check (verdict `adjust`, settled axis point (−1.5, 0.5) mm,
   `good_mm` 0.95, `last.frame_id` 12, camera 4944 × 3284 at 4.78 µm), **When** a committed test
   reads it, **Then** it shows the run's `words`, an image `/api/imaging/frames/12/preview.jpg`
   under an svg labelled `Axis point on imaging frame 12` whose viewBox is `0 0 4944 3284` and
   which holds a circle of radius 198.7 (0.95 / 0.00478) about (2472, 1642), a dot at (2158.2,
   1746.6) and a line from the dot to (2472, 1642), all within 0.1.
5. **Given** the block with an aid running, knobs 12, 4 and 8, and a plan of knob 8 by 0.125
   back, **When** a committed test presses `8 o'clock`, **Then** the page sends `POST
   /api/imaging/collimation/knob` with `{"knob":8}`, and the block shows the line `8 o'clock: 1/8
   turn back`.
6. **Given** the block in night mode, **When** a committed test reads the svg, **Then** it has
   the class `photo` (the night filter's target, `crates/finder/web/src/index.css:137`).
7. **Given** `finder --simulate --aperture-mm 406 --mirror-knobs 12,4,8` with the simulator's
   focus error 40 and axis point (−1.5, 0.5) mm set through `/api/sim`, **When** the e2e test
   opens Image, opens `Collimation` and presses `Check`, **Then** within 60 s the block's words
   begin `Adjust:` and the svg `Axis point on imaging frame` shows, and with Night on no
   pixel of a screenshot of the block has green or blue above 0 or red above 226 (the rule of
   `crates/finder/web/e2e/imaging-focus-star.spec.ts:19-21`).

---

### User Story 8 - The live stack watches collimation in focus (Priority: P3)

As the observer indoors during a run, I want the live stack to note where the axis point is
every few subs, from the in-focus stars, so the run's view tells me whether collimation held.

**Why this priority**: separable; useful after 090's check.

**Independent Test**: `crates/finder/tests/console/stack_coma.rs`, new, under `cargo nextest
run` (`--test console stack_coma::`).

**Acceptance Scenarios**:

1. **Given** 30 stars at places spread over a 23.6 × 15.7 mm sensor with half-flux diameters
   from HFR² = 9 + 0.2·|p − (−1.5, 0.5)|² px² (p in mm), **When** a committed test calls
   `imaging::stack::coma::axis_from` with them, **Then** it answers (−1.5, 0.5) mm within 0.01.
2. **Given** 30 stars with every half-flux radius 3 px, and 10 stars from scenario 1's law,
   **When** `axis_from` reads each set, **Then** both answer none, the first with the words `no
   coma-free point: the field is corrected` and the second with `too few stars (10)`.
3. **Given** a simulated imaging camera of 2000 × 1400 pixels of 4.78 µm with a bare reflector
   at axis point (−1.5, 0.5) mm, focus error 0 and noise on, **When** a live stack takes 20
   subs, **Then** its view's `axis.subs` is 2, `axis.first` and `axis.latest` lie within 1.0 mm
   of (−1.5, 0.5) and `axis.moved_mm` is under 1.0.
4. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds
   `axis`, `every 10th stacked sub` and `no coma-free point: the field is corrected`.

---

### Edge Cases

- **Primary only.** No word, page line or tool answer asks for a secondary mirror adjustment;
  the README says the check is a primary-only touch-up after the laser routine.
- **A refractor or a console without the flags**: nothing new shows; the routes answer 409.
- **Rings too small or too large**: the frame's state and words say to defocus further or
  less; the check ends `unmeasurable` after 9 frames without a reading.
- **A sparse field**: fewer than 3 rings is `too_few_stars`; the words suggest a richer field
  or a longer frame time. Rings whose places spread under 2 mm count as too few.
- **Track off**: allowed; the stars drift 15″ a second at the equator, so the README says to
  track while adjusting. The finder camera is not behind the main mirror, so Track does not
  follow a primary turn.
- **A turn larger than 1/8**: the learned line is that much longer; the plan's turns shrink
  in proportion and each settled point re-plans, so it converges.
- **The camera turned in the focuser**: learned lines are wrong; "I changed the optics"
  forgets them.
- **An imaging run, stack, focus aid, alignment or darks**: the lease refuses the check with
  the holder's name; a running check refuses them likewise.
- **Mirror flop or settling after a turn**: the frame that shows a change and the next are
  set aside.
- **A ring clipped on one side, the spider vanes' angle**: not read (D7, later options).

## Requirements *(mandatory)*

### Functional Requirements

**US1, the simulator's reflector:**

- **FR-001**: The simulator SHALL keep an optional reflector: aperture (mm, above 0),
  obstruction (share of the aperture's diameter, 0 to under 1), axis point (mm on the sensor
  from its centre, x right, y down), corrected share (0 to 1), twelve o'clock (degrees clockwise
  from the sensor's up) and travel a turn (mm, above 0); none by default. A value out of range
  SHALL panic, as `set_imaging_optics` asserts (`crates/simulator/src/optics.rs:299-303`).
- **FR-002**: With a reflector, a star's light SHALL land where a 128 × 128 grid of pupil points
  (inside the unit disc, outside the obstruction's) lands under third-order defocus and coma:
  point (u, v) at δ·(u, v) + B|h|·(2u′v′, u′² + 3v′²) from the chief ray, (u′, v′) its parts
  across and along h, δ = |focus error| pixels, B|h| = |h| / (16 F²) / pixel (F the focal length
  the imaging optics' field gives, over the aperture), h = (1 − corrected)·p − axis point (p the
  chief ray's place from the sensor's centre, mm, after FR-003's move); then spread by a Gaussian of `PSF_SIGMA_PX`
  (`crates/simulator/src/imaging.rs:33`). `spread` and `coma_px` SHALL be public.
- **FR-003**: With a reflector every chief ray SHALL sit twice the axis point (in pixels) from
  where it sits without one.
- **FR-004**: `turn_knob(clock, turns)` SHALL move the axis point by turns × the travel along
  the direction clock × 30° plus twelve o'clock, clockwise from the sensor's up, and answer the
  new axis point; with no reflector it SHALL answer none and change nothing; a clock outside 1
  to 12 or a turn that is not finite SHALL panic.
- **FR-005**: Without a reflector, and after one is set to none, frames SHALL be exactly as
  today's (`crates/simulator/src/imaging.rs:448-460`).

**US2, one ring:**

- **FR-006**: `collimation::measure_donut(plane, x, y, radius_px)` SHALL measure a ring on 066's
  linear cells (`crates/finder/src/imaging/focus/star.rs:36-43`): background and noise as the
  upper median and MAD of the cells between 1.4 and 1.7 radii; then twice, about its current
  centre: 24 sectors, each with its mean background-subtracted profile in bins of half a cell
  smoothed over three bins; the plateau the straight line fitted over 0.45 to 0.85 radii, read
  at the radius (kept when over a fifth of that span's median); the rim where the profile last
  falls through half the plateau and the shadow where it first rises through half (when it
  starts under half); each circle the fit of radius + a·cos ψ + b·sin ψ to the sectors'
  crossings, three rounds dropping a sector more than 3 MAD spreads off (a spread never under a
  thirtieth of a cell), from at least 8 sectors; the centre moving to the rim circle's.
- **FR-007**: Its shift SHALL be the rim circle's centre less the light centroid of the
  background-subtracted cells within the rim's radius plus the larger of 4 cells and 1.5 edge
  widths; its edge sigma the median over sectors of the 25%-to-75% width over 1.349, less
  (1 + 1.5²)·cell²/12 in quadrature; its obstruction the shadow's radius over the rim's; all in
  sensor pixels.
- **FR-008**: It SHALL answer too small (radius under 10 cells), faint (plateau under 5 times
  the noise), saturated (a saturated cell within 1.2 radii), at the edge (rim plus 4 cells
  outside the frame), no rim (under 8 sectors) or no shadow, instead of a ring.
- **FR-009**: `Plane` SHALL gain `at(col, row)` and `saturated_at(col, row)`, reading one cell;
  nothing else in 066's measure changes.

**US3, the reading and the verdict:**

- **FR-010**: `reading::read_frame(plane, optics)` SHALL find rings as 4-connected groups of
  cells whose 3 × 3 mean is over the frame's background plus 3 noises (066's level,
  `crates/finder/src/imaging/focus/star.rs:131-143`), each starting at its light centroid with
  the radius of its area's circle; it SHALL measure with FR-006 the 20 brightest groups of 10
  cells' radius or more, dropping every pair whose circles touch.
- **FR-011**: A reading SHALL need 3 measured rings whose places spread at least 2 mm (root
  mean square about their mean); it SHALL fit S(p) = G·(p − c) + S_c over both parts of every
  ring's shift by least squares, three rounds dropping parts more than 4 MAD spreads off; and
  answer the axis point −S_c / G₀ mm, with G₀ = (2 − ε²) / (16 F²) / pixel and ε the median
  obstruction; the corrected share 1 − G/G₀ held to 0 to 1; the seeing as a half-flux diameter
  2.3548 × the median edge sigma; and the median rim radius. Otherwise it SHALL answer too small
  (groups found, none of 10 cells' radius), too large (the median start radius of the groups
  of 10 cells or more over an eighth of the frame's height), or too few stars (with the count
  of measured rings).
- **FR-012**: `reading::judge(axis, corrected, seeing_hfd_px, optics)` SHALL answer, with HFR0 half
  the seeing in mm, b = (0.67 / (16 F²))², q = (1 − corrected)·c and c the sensor's half
  diagonal: `good_mm` = √((1.1025 (HFR0² + b q²) − HFR0²) / b) − q; `way_off_mm` = √(0.21 HFR0² /
  b); the verdict good when the offset r ≤ `good_mm`, way off when r > `way_off_mm`, else
  adjust; `corner_pct` = 100 (√((HFR0² + b (q + r)²) / (HFR0² + b q²)) − 1); `centre_pct` = 100
  (√(1 + b r² / HFR0²) − 1); and the clock hour of the axis point's direction from the centre on
  the frame (12 up, 3 right), none under 0.05 mm.
- **FR-013**: `reading::words` SHALL give the words of US3-S9 for each verdict and frame state,
  one decimal for millimetres and whole percent, and never name the secondary.

**US4, the check:**

- **FR-014**: A console built with an aperture and knobs SHALL show, while its imaging camera
  is ready, `collimation` in the imaging view: `aperture_mm`, `knobs`, `focal_length_mm` (the
  kept imaging scale's, else `--focal-length-mm`'s; absent when neither), `lines` (the learned
  knob lines, empty until US5's aid learns one) and, after the first start, `run`; a console without them SHALL show no `collimation`.
- **FR-015**: `POST /api/imaging/collimation` with `{}`, `{"aid": true}` or either with
  `exposure_ms` SHALL refuse, in order: a camera not ready (031's words), no aperture and knobs
  (409), no focal length (409), a check already running (409), an exposure in progress that no
  lease holds (409), an exposure outside the camera's range (400) and the lease's holder (409),
  each with US4-S5's words; a refused start SHALL change nothing.
- **FR-016**: The check SHALL hold the lease as `the collimation check`, remember the exposure,
  binning, region and node copy, set the exposure (2000 ms when none is asked), the whole
  sensor, no node copy and the largest offered binning whose cell (2 × binning × pixel for a
  mosaic, binning × pixel for mono) is at most 20 µm, else the smallest; take frames with the
  purpose `collimation`; and read each with FR-011 off the async executor.
- **FR-017**: A check SHALL end `done` at its first settled axis point (the median, each part,
  of its last three readings) with that point's verdict, or after 9 frames without one with
  `unmeasurable`; `DELETE /api/imaging/collimation` SHALL stop it (`stopped`) and wait; a failure
  SHALL end it `failed` with its words; every end SHALL put the settings back and free the
  camera; a stop with nothing running SHALL answer the view and change nothing.
- **FR-018**: `collimation.run` SHALL hold `state`, `aid`, `since`, `exposure_ms`, `binning`,
  `frames`, `last` (frame id, middle time, state `reading`, `settling`, `too_few_stars`,
  `too_small` or `too_large`, rings, and the reading's axis point, corrected share, obstruction,
  seeing and radius), `settled` (axis point, `offset_mm`, `clock`, verdict, `good_mm`,
  `way_off_mm`, `corner_pct`, `centre_pct`, corrected share, seeing in pixels and in arcseconds
  when the scale is known), `words`, and once ended `ended_reason`, `verdict` and `error`.
- **FR-019**: Each frame's file SHALL go once the next is saved, but for the last.
- **FR-020**: The setup actions that stop a holder (075's reset, kind switch and redo,
  `crates/finder/src/setup.rs:1210-1265`) SHALL name and stop `the collimation check` as they
  do the four holders today.

**US5, the aid:**

- **FR-021**: `{"aid": true}` SHALL start the collimation aid: the check without its 9-frame
  end; it SHALL end `done` at its first settled point judged good, with the words `Good. Tighten
  the locks, then press Check again`.
- **FR-022**: In the aid a reading more than 0.4 mm from the median of the readings held since
  the last change SHALL be a change: the held readings go, that frame and the next are
  `settling`, and `collimation.changed_at` becomes that frame's middle (kept until the console
  restarts). After a change the next settled point SHALL set `trend`: `closer` or `farther`
  when its distance from the centre is 0.2 mm or more below or above the settled point's before
  the change, else `same`.
- **FR-023**: `POST /api/imaging/collimation/knob` with `{"knob": K}` SHALL start learning K from
  the settled point, with the words of US5-S2; it SHALL refuse with US5-S6's words when no aid
  runs, K is not a console knob, or no settled point exists yet, changing nothing.
- **FR-024**: The first settled point after a change seen after the naming SHALL give K's line
  (that point less the start, per 1/8 turn in), replacing K's earlier line, kept until a restart
  or the optics reset; the words SHALL say `Farther: turn the K o'clock knob back past where it
  started` when it moved away, else `Closer: the K o'clock knob moves the axis point N mm each
  1/8 turn`; after 8 frames with no change, `No movement seen: turn the K o'clock knob about 1/8
  turn in`, learning on. With no naming, learning or plan, the words SHALL be `Name a knob,
  then turn it about 1/8 turn in`.
- **FR-025**: With two learned lines at least 30° apart (the two newest such), each settled
  point SHALL give a plan: −axis = a·L_A + b·L_B, turns a/8 and b/8 rounded to sixteenths, `in`
  when positive and `back` when negative, the larger first, a turn under 1/32 left out; words
  `Turn the A o'clock knob about X turn W, then the B o'clock knob about Y turn W` (one clause
  when one turn is left), fractions in lowest terms. With two lines under 30° apart the words
  SHALL ask to name a third knob.
- **FR-026**: A frame with too few rings after the aid's first reading SHALL have the words `The
  stars moved off: bring them back to the frame`.
- **FR-027**: The checklist SHALL mark the imaging focus and line-up steps to redo at
  `changed_at`, reason `The collimation changed`, when it is at or after tonight's start of
  setup and no redo of that step is at or after it, as 062 and 075 mark redos
  (`crates/finder/src/setup.rs:283-297`, `crates/finder/src/setup.rs:676-684`).
- **FR-028**: The optics reset SHALL forget the learned lines.

**US6, MCP and the simulator on the console:**

- **FR-029**: `get_collimation` (read-only, no arguments) SHALL answer `{"collimation": …}` or
  null; `set_collimation_check` SHALL take `on` and, with `on` true, `aid` and `exposure_ms`,
  start (a check answering once ended; the aid at once) or stop, answering the route's refusals
  as tool errors; `name_collimation_knob` SHALL take `knob` as the route does.
- **FR-030**: A start by `set_collimation_check` SHALL offer the watch link `/imaging` named `the
  collimation check`.
- **FR-031**: `--aperture-mm` (a number above 0) and `--mirror-knobs` (2 to 4 distinct clock
  hours 1 to 12) SHALL each require the other; with `--simulate` they SHALL give the simulator a
  reflector of that aperture, obstruction 0.25, axis point (0, 0), bare, twelve o'clock 30° and
  8 mm a turn.
- **FR-032**: Only with `--simulate`, `GET` and `POST /api/sim/collimation` SHALL read the
  reflector and set its axis point or turn a knob, answering US6-S6's shapes and refusals.

**US7, the page:**

- **FR-033**: The page SHALL show the Collimation block on the Start page's imaging focus step
  before the focus tools and as the Image tools row `Collimation` before `Focus`, only when the
  imaging view holds `collimation`.
- **FR-034**: The block SHALL offer `Check`, `Adjust`, `Stop` and a frame time of 1, 2 or 5 s
  (2 s first), show the run's `words`, and while the aid runs a button for each knob and the
  plan's lines (`K o'clock: X turn W`).
- **FR-035**: The block SHALL draw the last frame's preview under an svg of the sensor's pixels
  with the good-zone ring, the axis point and a line from it to the centre, in the night
  filter's class.

**US8, the monitor:**

- **FR-036**: The live stack SHALL, on every 10th stacked sub, measure up to 40 compact stars
  with 066's `candidates` and fit HFR² = a + b·r² + cx·x + cy·y; with at least 15 stars and b over
  three standard errors, the axis point is −(cx, cy) / (2b) in mm; its view's `axis` SHALL hold
  `subs`, `first`, `latest` (median of the last three), `moved_mm` and, without a point, words.
- **FR-037**: The monitor SHALL change no stacked sub, drop or pause.

### Key Entities

- **Reflector** (simulator): aperture, obstruction, axis point, corrected share, twelve o'clock,
  travel a turn.
- **Donut** (a measured ring): rim centre, radius, shift, edge sigma, obstruction, flux.
- **Reading**: rings, axis point, corrected share, obstruction, seeing, radius.
- **Judged**: verdict, offset, clock, `good_mm`, `way_off_mm`, costs.
- **Collimation run**: the check or the aid, its frames, last reading, settled point, trend,
  learning, plan and words.
- **Knob line**: a knob's clock hour and the axis point's movement per 1/8 turn in.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the six-star field the axis point reads within 0.3 mm of the truth for bare,
  partly and fully corrected optics (US3-S1 to S3).
- **SC-002**: One press ends with a verdict in three frames when rings are measurable (US4-S2).
- **SC-003**: With two knobs learned the plan names the right knobs and directions to within
  1/16 turn (US5-S4).
- **SC-004**: No landed test changes.

## Assumptions

- Third-order coma of a paraboloid describes the telescope's field; spherical aberration,
  astigmatism and zonal errors are ignored. The synthetic check used this model; no defocused
  frame of the real rig exists yet (plan.md § Outside the factory).
- A coma corrector cancels coma about the sensor's centre (the camera centred in the focuser).
- The 1/8-turn knob move is the observer's estimate; the plan re-plans each settled point.
- Seeing is Gaussian for the edge-to-diameter conversion; a real profile with wider wings reads
  a little small.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005]
  persona: ergo-implementer
US2:
  depends_on: []
  consumes: {}
  implements: [FR-006, FR-007, FR-008, FR-009]
  concurrent_with: [US8]
US3:
  depends_on: []
  depends_on_merged: [US1, US2]
  consumes: {US1: [crates/simulator/src/reflector.rs::Reflector], US2: [crates/finder/src/imaging/collimation.rs::measure_donut]}
  implements: [FR-010, FR-011, FR-012, FR-013]
  concurrent_with: [US8]
US4:
  depends_on: []
  depends_on_merged: [US3]
  consumes: {US3: [crates/finder/src/imaging/collimation/reading.rs::read_frame]}
  implements: [FR-014, FR-015, FR-016, FR-017, FR-018, FR-019, FR-020]
  concurrent_with: [US8]
US5:
  depends_on: []
  depends_on_merged: [US4]
  consumes: {US4: [crates/finder/src/imaging/collimation/check.rs]}
  implements: [FR-021, FR-022, FR-023, FR-024, FR-025, FR-026, FR-027, FR-028]
  concurrent_with: [US6, US8]
US6:
  depends_on: []
  depends_on_merged: [US4]
  consumes: {US4: [crates/finder/src/imaging/collimation/check.rs]}
  implements: [FR-029, FR-030, FR-031, FR-032]
  concurrent_with: [US5, US8]
  persona: ergo-implementer
US7:
  depends_on: []
  depends_on_merged: [US5, US6]
  consumes: {US5: [crates/finder/src/imaging/collimation/aid.rs], US6: [crates/finder/src/api.rs]}
  implements: [FR-033, FR-034, FR-035]
  concurrent_with: [US8]
  persona: ergo-implementer
US8:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/simulator/src/reflector.rs::Reflector]}
  implements: [FR-036, FR-037]
  concurrent_with: [US2, US3, US4, US5, US6, US7]
  persona: ergo-implementer
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`, and each edge names
what the later story uses. Eight stories; width 3 (US5, US6 and US8 can build at once; US1
and US2 start together); longest chain 5 (US1 or US2 → US3 → US4 → US5 → US7); `ergane spec
derive` reports a fan-out of 1.6, US4 to US5 and US6 and US1 to US3 and US8. The edges:

- **US3** reads US2's `measure_donut` and tests on US1's simulated reflector.
- **US4** runs US3's `read_frame` and `judge` on its frames.
- **US5** adds the aid to US4's procedure (`check.rs`); **US6** wraps US4's procedure in MCP
  tools and gives the simulate console US1's reflector.
- **US7** draws US5's view and drives US6's simulator route in its end-to-end test.
- **US8** tests on US1's reflector in focus.

Pairs that build side by side and share files, each in its own place (plan.md § Plan traps 7):

- **US5 and US6**, `crates/finder/README.md`: US5 inside `## Collimation` and the route table
  after US4's rows; US6 the MCP paragraph after `crates/finder/README.md:192` and the simulator
  table after `crates/finder/README.md:827`.
- **US8 with US2, US3, US4, US5, US6 and US7**: `crates/finder/tests/console/main.rs` (US8's
  `stack_coma` between `stack_colour` and `stack_console`, far from the `collimation_*` and
  `imaging_collimation*` lines) and `crates/finder/README.md` (US8 after
  `crates/finder/README.md:2041`, in the live stack's view list, far from `## Collimation`).

Builders: US1, US6, US7 and US8 carry `persona: ergo-implementer`; US2 to US5 build on Sol.
The Sol-only list (US3, US4, US5) is the owner's call (plan.md § Builders). No wave readies more
than two Ergo stories: US1 alone at the start, US8 once US1 lands, US6 beside US8 at most, US7
last.
Ready stories start in this file's order; US2 (the chain's head) takes the Sol lease at once.
