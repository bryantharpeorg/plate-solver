---
state: draft
depends_on_landed: ["031-imaging-frames-on-console", "032-imaging-solve-and-aim-point", "033-focus-reading-and-aid", "034-dark-and-flat-frames", "035-live-stack", "050-tools-page-aligns-finder-camera", "054-focus-pause-gives-camera-back", "062-console-keeps-a-setup-checklist", "066-one-focus-button-follows-a-star", "070-image-holds-the-run-first", "072-console-tracks-here-and-serves-the-stack", "074-track-holds-the-imaging-camera-centre", "075-focus-knows-tonights-optics", "076-small-faults-need-no-hand"]
---
# Drafted 2026-12-17 by the plate-solver operator seat's spec agent, at the owner's ask ("i just
# want a way to test mirror collimation as part of the 071 focus flow", then "my assumption is
# that we do this before focusing the 071 so that we can start with donuts"), against `main` at
# 0a57d1cd, from the field night of 2026-12-15 (the seat's measure of where the field's coma
# grows from, on 1,397 saved subs) and a synthetic check of the defocused-star measure run for
# this draft (plan.md § What was read and measured). Two seat addenda the same morning: the
# live loop learns which knob does what and plans the turns (US5, US10), and the check is a
# primary-only touch-up after the owner's laser routine, never asking for the secondary. Folded
# the same day through cynical review round 1 with the seat's decisions: each ring is measured
# two ways that fail differently and counts only where they agree, the rigs track, the seeing
# takes out the ring's own diffraction, clipped and crowded rings are refused, the aid's change
# rule follows each reading's standard error, and two stories split off (US9, US10). Every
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
mirror's knobs, and the console learns which knob moves the coma-free point which way and says
how far to turn each. The tolerance follows tonight's seeing, not a fixed number. It is a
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
  grows with distance from the point where the main mirror's axis meets the sensor (the
  coma-free point): on 12-15 the seat fitted HFR² = HFR0² + b·|p − p0|² over every star of each
  sub and found that point 0.9 to 2.7 mm left of the sensor's centre in all five runs, steady
  within a run, moving up to 1.4 mm between runs; one 5 s sub gives it to ±0.4-1.1 mm. Out of
  focus, each defocused star (a ring with the secondary mirror's shadow in it) carries the coma
  of its place, which this spec measures. No defocused frame was kept on 12-15, so the
  defocused measure rests on theory and a synthetic check (below), not on the rig.
- Q: What does a defocused star show of collimation? → A: Third-order coma moves each pupil
  zone's ring along the field height h (the star's place less the coma-free point): the edge's
  radial displacement is 3Bh·ρ²·cos ψ, so the rim circle sits 3Bh off the chief ray, the
  shadow 3Bhε² (ε the obstruction) and the ring's light centroid Bh(1 + ε²), with
  Bh = h / (16 F²) (0.665 px per mm of h on this telescope and camera, F = 1800/406, 4.78 µm).
  Rim against shadow is 3Bh(1 − ε²) ≈ 1.87 px per mm; rim against light centroid Bh(2 − ε²) ≈
  1.29 px per mm. The synthetic raytrace confirms rim-against-centroid within ±5% for rings
  120-200 px across at h up to 14 mm (−8 to −11% for 100 px rings at h ≥ 10 mm and 10 px
  seeing), and rim-against-shadow within +5% at h ≤ 3 mm, +28% at worst by 6 mm.
- Q: Why measure each ring two ways? → A: The two fail differently. The light centroid carries
  every unevenness of the ring's light: a pupil brightening by 2%, 5% or 10% across its radius
  (dew, a cooling mirror) moves rim-against-centroid by 0.3-0.5, 0.7-1.3 and 1.5-2.6 mm of
  coma-free point, and a fainter ring overlapping it (3% or 10% of its light, 0.7 diameters
  away) by 0.3-0.6 and 1.5-1.9 mm, while rim-against-shadow moves under 0.2 mm. The shadow
  carries the secondary's placement: a secondary 2.5% of the pupil's radius off moves
  rim-against-shadow by 0.7-1.6 mm and rim-against-centroid by 0.04-0.15 mm. Each ring is
  therefore measured both ways, the shadow's gap scaled by (2 − ε²)/(3(1 − ε²)) to the
  centroid's; a ring counts where the two agree within the offset secondary's bound, and the
  reading uses rim-against-centroid (D1, FR-011).
- Q: What is the offset secondary's bound? → A: A secondary s of the pupil's radius off moves
  the shadow s·δ (δ the ring's radius) and the light centroid −s·δ·ε²/(1 − ε²), so the two
  scaled measures part by (2/3)·s·δ·(1 + ε²)/(1 − ε²) = 0.76·s·δ at ε = 0.25, which is 0.38·s
  of the ring's diameter: 0.94% for a secondary 2.5% off (5 mm on this mirror; 0.91-0.96% in
  the synthetic check). The bound is 1.3% of the diameter: a secondary up to 3.4% off (7 mm)
  still agrees, with room for the two measures' noise (0.2-0.3% of the diameter on a clean
  ring).
- Q: Where do the two measures stop agreeing on a good ring? → A: Off the sensor's centre the
  secondary's shadow falls off the pupil's centre by the field angle times the distance from
  the secondary to the main mirror (about 0.4% of the radius per mm of field, a 300 mm
  secondary-to-focus distance assumed), and far from the coma-free point the shadow's edge
  bends under strong coma: in the synthetic check rings 12 mm off the centre disagree in 20 of
  20 frames and rim-against-shadow reads 1.5-3 times theory at h ≥ 10 mm (rings ≤ 150 px).
  Agreement is therefore judged on the rings within 6 mm of both the sensor's centre and the
  frame's coma-free point; the others count on rim-against-centroid alone (FR-011, D1).
- Q: What does the agreement catch, and what not? → A: On 20 synthetic frames of 8 rings each:
  a pupil brightening by 10% across its radius ends 7-8 frames as uneven light and reads 1.5 mm
  off in the rest; 2% and 5% pass with 0.3 and 0.7-0.8 mm of error (the agreement's bound,
  set by the secondary, is looser than these); a 10% neighbour is refused 20 of 20, a 3%
  neighbour 0.7 diameters away 13-14 of 20 (the rest 0.3-0.5 mm off); a chord cutting 1.9% of the
  pupil is refused 18-19 of 20 as clipped, 5.2% 20 of 20 as disagreeing. Clean frames read
  within 0.08-0.10 mm (median; 90% ≤ 0.19 mm) and no clean frame reads as uneven.
- Q: Does a coma corrector change the measure? → A: A corrector cancels the field's coma about
  its own axis (the sensor's centre), leaving a coma that is the same everywhere: the shift
  field is S(p) = G·(p − c) + S_c, with G = G₀ bare and 0 fully corrected, and S_c = −G₀·(the
  coma-free point) in both. Fitting G and S_c over at least three rings needs no corrector
  setting: on 20 synthetic frames of 3 rings each the coma-free point came within 0.11-0.16 mm
  (median) of the truth for bare, 75%-corrected and fully corrected optics, and G read the
  corrected share to ±0.02. A corrector setting instead (per-ring formula) was 1.0-1.2 mm off at
  75% correction. The fitted share also gives the tolerance its shape: bare optics are judged at
  the worst corner, corrected optics everywhere alike.
- Q: How good is the measure? → A: Synthetic (plan.md § What was read and measured): one ring
  of 3×10⁵ electrons on 50 e-/px of sky at binning 2 reads its shift to 0.2-0.3 px (0.15-0.25
  mm); a frame of 8 rings gives the coma-free point to 0.08-0.10 mm (median) with a standard
  error from the fit of about 0.10 mm. The rim's edge width gives the seeing within −4% to +12% once
  the cell, the measure's smoothing and the ring's own Fresnel edge are taken out; without the
  Fresnel edge taken out it reads 3-60% wide (rings 100-200 px, seeing 5-10 px).
- Q: Which way does the image move when the owner turns a knob? → A: A primary tilt that
  moves the coma-free point by 1 mm on the sensor moves the stars about 2 mm (field shift 2τf
  against τf), so the rings walk across the frame while the owner collimates: every frame is
  measured wherever its rings are, and when too few stay in the frame the console says to
  bring them back.
- Q: Must Track be on? → A: Yes. Untracked, the sky drifts about 15″ a second (27 px a second on
  the imaging camera; 12-15's rough focus ran Track off and drifted 27 px a second), which in a
  2 s frame smears each ring's edge by 54 px and its seeing with it. The check and the aid
  refuse with Track off (FR-015) and end if Track goes off; the finder camera is not behind the
  main mirror, so Track does not follow a primary turn.
- Q: The seat's first addendum (the owner asked how several knob turns are guided)? → A: Check
  gives the verdict, the coma-free point, an arrow from it to the sensor's centre and a
  good-zone ring sized by tonight's seeing. Adjust starts the loop; the console asks the owner
  to name a knob by its clock position (seen from behind the mirror) and turn it about 1/8 turn
  in, and learns from the next frames that knob's line: where the coma-free point moves per 1/8
  turn, kept for this console run while the camera is not turned in the focuser. It says Closer
  or Farther and, from one learned line, how far to turn that knob; from two lines it plans
  both, one knob at a time, checking each step against the line it followed. Inside the ring:
  "Good. Tighten the locks, then press Check again"; a later check reuses the learned lines.
  After a change the setup checklist marks the line-up and the imaging focus to redo. No stored
  cross-night calibration (the camera comes off between nights, turning the sensor).
- Q: The seat's second addendum (the owner, the same morning)? → A: The check is a primary-only touch-up
  after the laser routine. It never asks for a secondary adjustment (one star cannot tell a
  secondary tilt from a primary tilt; the laser sets the secondary). The spider vanes' shadows
  (their angle is the camera's turn in the focuser) are out of 090, as later options: squaring
  diffraction spikes to the frame, and letting learned knob lines carry across nights. A ring
  clipped on one side (on 12-15, during rough focus, an off-axis ring showed a flat edge and a
  notch) is refused, not read (FR-008).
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
- Q: Which words? → A: "Collimation" here is always the main mirror's (GLOSSARY gains
  **Collimation**); the pointing model's term becomes "collimation error" in GLOSSARY's Fixed
  terms. The point where the main mirror's axis meets the sensor is the **coma-free point**
  (clear of the aim point). Code identifiers of the pointing model stay as they are.

## Owner decisions

Eight decisions, each with the seat's recommendation first. Everything else in this spec is the
seat's reading or a clear case it decided (plan.md § Decided here). Synthetic numbers are from
`plan.md § What was read and measured`: 8 rings of 150 px a frame at binning 2, 7.5 px seeing,
3×10⁵ electrons a ring, 20 frames or seeds a case, unless named.

**The owner answered on 2026-12-17** (the decisions doc): the recommendation (a) on D1 to D8,
the Sol-only list as listed, and the fold's two calls (the agreement test judged only near the
centre; the end-to-end test asserts the check's words and frame, not a verdict). US1, US6, US7
and US8 build on DeepSeek V4.1 Flash 1214 (`persona: deepseek-implementer`) in place of Ergo,
and may build beside the Sol stories on the shared files (plan.md § Builders). D5's 2 s
frames stand until the donut test before the flip measures 1 s and 0.5 s frames as well; if
1 s reads as well as 2 s, D5 shortens to 1 s before the flip (plan.md § Outside the factory,
item 5). The flip waits for that test.

1. **D1: the method and its place** (US2 to US5, US7). Each: where, how a ring is read, and what
   it costs. (a) **Each ring measured two ways, rim against light centroid and rim against
   shadow (scaled), counting only where they agree within 1.3% of its diameter, judged on the
   rings within 6 mm of the sensor's centre and of the coma-free point; most judged rings
   disagreeing answers "Uneven light in the rings (dew or a cooling mirror): wait, then check
   again" with no verdict; rings with other light within 2.2 radii, a flat run on the rim, or
   outside 12-27 cells' radius are refused; the reading is rim against centroid. Before focus,
   inside the imaging focus step and as an Image tools row before Focus; no new checklist
   step.** Clean frames 0.08-0.10 mm (median), none called uneven; a pupil brightening 2% / 5%
   / 10% across its radius 0.26-0.34 / 0.71-0.76 / 1.49-1.51 mm, the 10% ending 7-8 frames of
   20 as uneven light; a 10% neighbour refused 20 of 20, a 3% neighbour at 0.7 diameters 13-14
   of 20 (0.5 mm off when kept); chords of 1.9% and 5.2% of the pupil refused 18-20 of 20, 0.7%
   kept 14-20 of 20 at 0.15-0.20 mm; an offset secondary 2.5% of the radius kept. Judging every
   ring instead of the central ones calls 1-3 clean frames of 20 uneven (the shadow's parallax
   and bend) and 16-17 of 20 at 10%. (b) Rim against light centroid alone (the draft): clean
   0.08-0.10 mm; 2% / 5% / 10% 0.26-0.34 / 0.72-0.78 / 1.51-1.55 mm, never refused; a 3% / 10%
   neighbour at 0.7 diameters 0.3-0.6 / 1.5-1.9 mm; on the simulator's own seeded field (rings
   1.5 mm across among 320 stars a square degree) 0.06 to 17.8 mm off. (c) Rim against shadow
   alone (the eye's star test): under 0.2 mm for any gradient or neighbour above, but an offset
   secondary 2.5% of the radius costs 0.7-1.6 mm, the shadow's parallax adds about 17% to G
   (harmless while the secondary's line meets the sensor's centre), and it reads 1.5-3 times
   theory on rings 10 mm or more from the coma-free point. **Recommendation: (a)**: the owner
   asked for it "as part of the 071 focus flow"; it refuses what it can tell is wrong, keeps the
   centroid's immunity to the secondary's placement, and says when the light is uneven, at the
   price of passing gentle gradients (under about 10% across the radius) with up to 0.8 mm of
   error. The first field night measures what the real rings show (plan.md § Outside the
   factory).
2. **D2: tonight's seeing before focus** (US3, FR-011). (a) **The rings' own rim edge width
   (median over the frame's rings no larger than its median ring), less the cell, the
   measure's smoothing and the ring's own Fresnel edge (0.25·√(λΔ), λ 0.55 µm, Δ = 2F × the
   ring's radius) in quadrature, as a half-flux diameter of the same Gaussian, shown with its
   source.** Within −4% to +12% on synthetic rings of 100-200 px at 5-7.5 px seeing (the Fresnel
   term's own residual is under 8%; left in, the Fresnel edge reads 3-60% wide). (b) The
   focus record's earlier part (the smallest reading earlier nights gave: not tonight's, and
   stricter). (c) A fixed seeing setting. **Recommendation: (a)**: it is tonight's and is
   measured on the same frames; `good_mm` moves about as the seeing's error does.
3. **D3: the verdict's numbers** (US3, FR-012). Star size HFR² = HFR0² + b·h² with HFR0 half
   the seeing's diameter and b = (0.67/(16F²))² (third-order coma of a 25% obstructed
   paraboloid, plan.md § The verdict). (a) **Good while the coma-free point's offset costs
   under +5% star size at the worst corner for that offset (bare; everywhere alike when
   corrected); way off past +10% at the sensor's centre; adjust between.** On this telescope at
   7.5 px seeing: good under 0.95 mm bare (2.69 mm corrected), way off past 3.86 mm. (b) +10% /
   +20%. (c) b and G₀ from the first field night instead of theory. Theory's b and G₀ share
   one constant, 1/(16F²): the 12-15 in-focus fit found b 1.6 times smaller (2.6-3.0 against
   4.5 px² per (1000 px)², five runs); if the rig's coma is that much weaker, the check reads
   offsets √(2.8/4.5) = 0.79 times short and the stricter b cancels it, so "good" holds in real
   terms. The first field night fits both: G₀ from the check's point against US8's in-focus
   point, b from US8's fit; (c) then becomes the default. On 12-15 the in-focus point moved up
   to 1.4 mm between runs, more than "good". **Recommendation: (a)** with theory's b and G₀
   until that night, then (c).
4. **D4: the optics facts the console needs** (US4, US6). (a) **Two flags beside
   `--focal-length-mm`: `--aperture-mm` (the clear aperture) and `--mirror-knobs` (2 to 4 clock
   hours seen from behind the mirror, such as `12,4,8`), each requiring the other; obstruction
   and corrector read from the rings.** (b) Settings page fields kept in the console. (c) A
   question at each check (aperture, corrector on or off). **Recommendation: (a)**: set once in
   the field kit's start line, like the focal length; no corrector toggle to get wrong (a wrong
   toggle cost 1-2.7 mm in the synthetic check).
5. **D5: the frames** (US4, US5). (a) **With Track on, 2 s frames at the gain in force, whole
   sensor, at the largest binning whose cell is at most 20 µm (binning 2 on the imaging camera);
   rings of 12 to 27 cells' radius (96-216 px across there); a reading needs 3 rings and a
   standard error under a quarter of `good_mm`; a settled point is the median of the last three
   readings; the check ends at its first; the aid sets aside the frame that shows a change and
   the next, and ends by itself once settled good; the last 5 frames with the purpose
   `collimation` stay in the imaging folder.** (b) 5 s frames (fainter rings count, slower loop).
   (c) Binning 1 (finer cells, four times the bytes). **Recommendation: (a)**: on 12-15 the
   owner's 1 s gain 0 preview showed a faint ring; 2 s at the subs' gain 90 gives a
   10th-magnitude ring about 3×10⁵ electrons, the synthetic floor for 0.2-0.3 px.
6. **D6: which knob** (US5, US10). (a) **The seat's flow: name a knob and turn it about 1/8
   turn in; the console learns that knob's line (coma-free point movement per 1/8 turn) from
   the next settled point, says Closer or Farther, and plans the turns one knob at a time in
   sixteenths: along the one line it has, or over the two newest lines at least 30° apart;
   after each followed step it compares the move seen with the move the line predicted and asks
   to name the knob turned when they differ by over 45° or 50%, else updates that line; lines
   are kept for this console run and forgotten by "I changed the optics" or a restart.** (b)
   The arrow and the trend only. (c) A stored calibration in tube coordinates (needs an imaging
   solve's sky angle and the mount's parallactic angle, which rings cannot give): a later
   option. **Recommendation: (a)**: at a reading error of 0.1-0.3 mm a learned 1/8-turn line is
   good to ±5-17° and one planned step from 1.6 mm leaves 0.28-0.51 mm (median).
7. **D7: what a collimation change marks** (US5, US9). (a) **Any settled point, the check's or
   the aid's, that moved from the last one of this console run by the change rule (over 3 times
   their combined standard error) sets `changed_at` and marks the line-up and the imaging focus
   steps to redo ("The collimation changed"), met by newer evidence as 062's and 075's marks
   are, so a change made with the laser or by the locks is marked too.** (b) Mark the line-up
   only (the relation's outlier rule re-opens it on the first imaging solve over 120″ off
   anyway, `crates/finder/src/imaging/relation.rs:50`). (c) Only the aid's changes mark.
   **Recommendation: (a)**: a primary turn moves the image about 2 mm per mm, and pushing a
   knob moves the mirror along its axis, past the 24 µm critical focus zone of f/4.4.
8. **D8: the in-focus monitor during a run** (US8). (a) **In 090 as a separable story: the
   live stack notes the coma-free point every 10th stacked sub from the in-focus size fit (bare
   optics), so a run's view says whether collimation held.** (b) A later spec. (c) Never.
   **Recommendation: (a)**, as the seat asked; it shares nothing with US2-US7 but the README
   and the console test binary, can be dropped at the flip without touching them, and gives
   the first field night its in-focus point (D3).

**The Sol-only list** (plan.md § Builders): US3, US4, US5 and US9 (the owner agreed on
2026-12-17).

## Owner approvals

Flipping this spec to `ready` approves the decisions above. **No existing test changes**: every
landed test, page fixture and e2e run builds a console without `--aperture-mm` and
`--mirror-knobs`, which offers nothing new, and no simulator frame changes without a reflector
(plan.md § Shapes that existing tests pin). GLOSSARY's Fixed terms entry changes its word
"collimation" to "collimation error" and the Purpose label entry gains a sentence after its
pinned list (`crates/finder/tests/mcp/imaging_preview_frames.rs:271` keeps reading it). No
golden, recorded fixture, `scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml`, `CODEOWNERS`,
`Cargo.toml` or `Cargo.lock` changes, no crate is added, no proto changes and no MCP tool's
arguments or description change. Three MCP tools and two flags are added.

## User Scenarios & Testing *(mandatory)*

Rigs named below:

- **The pupil generator** (US2's test file): a defocused star drawn in the test itself by
  third-order defocus and coma (FR-002's formula) over a 256 × 256 pupil grid, the chief ray at
  the frame's centre, deposited on a grid of half sensor pixels, blurred by a Gaussian of the
  given full width at half maximum, summed into mono cells of the given size and scaled to the
  given electrons (3×10⁵ unless named), with sky and read noise drawn from a seeded generator
  when asked; on request the obstruction's disc sits off the pupil's centre, the pupil's light
  brightens linearly across it, a chord cuts the pupil, or a second ring of a share of the
  light is added at an offset. A cell of 2 or 4 px is passed to `Plane::new` as binning 2 or 4
  with no mosaic.
- **The six-star field** (US3 to US5, US9, US10): the simulated imaging camera (1236 × 822
  pixels of 19.12 µm, RGGB) with noise off unless named, and six stars given with `with_stars`
  (magnitude 6.5 in US3's 100 ms frames, 9 in the collimation rig's 2 s frames: about 10⁶
  electrons a ring either way) at sensor pixels (450, 200), (618, 200), (786, 200), (450, 622), (618, 622)
  and (786, 622) of the frame without a reflector (each placed through the frame truth's
  tangent plane, as `crates/finder/tests/console/steering_error.rs:120-135` builds its solve),
  focus error 40, and the simulator's reflector of aperture 406 mm and obstruction 0.25 at the
  scenario's coma-free point. US3 takes 100 ms frames, in which the untracked sky drifts under
  a pixel.
- **The collimation rig** (US4, US5, US9, US10): the console's imaging rig of the finder
  alignment's tests (`crates/finder/tests/console/imaging_align.rs:48`) with `live` on, its
  scope node built with `SimNode::from_cameras` and the six-star field's camera, the camera
  ready, built with `with_reflector(406.0, [12, 4, 8])` and `with_focal_length_mm(1805.3)` (the
  simulator's focal length: its 23.63 mm wide sensor spans 0.75°), the simulator's reflector
  bare with its twelve o'clock at 30° and 8 mm a turn; once the finder camera's first solve has
  synced (`model.syncs` at least 1, as `crates/finder/tests/console/focus_tile_once.rs:236-239`
  waits) the rig posts `POST /api/track` `{"on":true}` and waits for `track.state` `tracking`,
  so the stars hold still in its 2 s frames.

### User Story 1 - The simulator draws a reflector's defocused stars and turns its knobs (Priority: P1)

As the developer, I want the simulated imaging camera to draw a reflector's stars as third-order
optics draw them, defocused rings with coma about a main mirror's coma-free point that its knobs
move, so the console's measure and loop can be tested on the factory's gates.

**Why this priority**: every later story's tests need rings with a known coma-free point.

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
4. **Given** a reflector of aperture 406 mm, coma-free point (0, 0) mm and corrected share 0 on
   the default imaging optics, **When** a committed test calls `simulator::reflector::coma_px`
   for a chief ray 8 mm right of the sensor's centre, **Then** it answers (1.3226, 0.0) px within
   0.001 (8 / (16 F²) / 0.01912 mm with F = 1805.3 / 406), and for a reflector with coma-free
   point (−1.0, 0.5) mm and corrected share 1 it answers (0.1653, −0.0827) px within 0.001 at
   any chief ray, (8, 0) and (−5, 3) mm alike.
5. **Given** two simulated imaging cameras on the same simulator time with noise off and one
   star of magnitude 8 at the frame truth's centre, one frame taken with no reflector and one
   with a reflector at coma-free point (1.0, −0.5) mm, bare, focus error 0, **When** a committed
   test takes the star's light centroid in each, **Then** the second lies (104.78, −52.39) px
   from the first within 0.1 px: twice the coma-free point in pixels, (104.60, −52.30), plus the
   coma centroid of a chief ray 1.0 mm right of and 0.5 mm above the coma-free point, (0.18,
   −0.09).
6. **Given** a reflector with its twelve o'clock at 30° and 8 mm a turn at coma-free point (0,
   0), **When** a committed test calls `turn_knob(4, 0.125)` and then `turn_knob(12, -0.125)`,
   **Then** they answer (0.5, 0.8660) mm and (0.0, 1.7321) mm within 1e-9, and with no reflector
   `turn_knob(4, 0.125)` answers none.
7. **Given** a simulator whose reflector was set and then set to none, and a simulator that
   never had one, on the same seed and time, **When** each takes a 1000 ms frame with noise on,
   **Then** the two frames' samples are equal, and `set_reflector` with obstruction 1.0, and
   `turn_knob` with clock 13, each panic.
8. **Given** the default imaging optics and a reflector of aperture 406 mm, **When** a committed
   test calls `simulator::reflector::fresnel_sigma_px` for defocus 40 px and for defocus 0,
   **Then** they answer 0.800 px within 0.002 (0.25 × √(0.00055 mm × 2F × 40 × 0.01912 mm) /
   0.01912 mm, F = 1805.3 / 406) and 0.0.

---

### User Story 2 - One defocused star measured two ways (Priority: P1)

As the observer, I want each ring the imaging camera shows measured for the coma it carries,
its rim against its light and against its shadow, and refused when it is clipped, crowded or
out of size, so the console can tell where the main mirror's axis meets the sensor and when a
ring cannot say.

**Why this priority**: the measure every reading rests on.

**Independent Test**: `crates/finder/tests/console/collimation_donut.rs`, new, under `cargo
nextest run` (`--test console collimation_donut::`), on the pupil generator.

**Acceptance Scenarios**:

1. **Given** the pupil generator's noiseless ring 100 px across, seeing 8 px full width, 2 px
   cells, obstruction 0.25 and coma (0, 2.0) px, **When** a committed test calls
   `collimation::measure_donut` at its chief ray with radius 50 px, **Then** the shift and the
   shadow shift are each within 0.1 px of 0 across and within 5% of 3.875 px (2.0 × (2 −
   0.25²)) down.
2. **Given** the same ring with coma (0, 0), **When** `measure_donut` measures it, **Then** each
   component of the shift and of the shadow shift is within 0.1 px of 0, the rim radius is
   within 1 px of 50 and the obstruction within 0.02 of 0.25.
3. **Given** the ring of scenario 2, once with 2 px cells and once with 4 px cells, **When**
   `measure_donut` measures each, **Then** the edge sigma is within 10% of 3.40 px with 2 px
   cells and within 15% of it with 4 px cells.
4. **Given** the ring of scenario 2 drawn with the secondary's shadow moved 2.5% of the pupil's
   radius across the ring, **When** `measure_donut` measures it, **Then** each shift component
   differs from scenario 2's by under 0.2 px, and the shift and the shadow shift differ by under
   1.3 px (1.3% of the 100 px diameter).
5. **Given** a ring 150 px across with 4 px cells, coma (0, 2.0) px, 3×10⁵ electrons, 50
   electrons of sky a pixel and read noise 2.3 electrons, drawn 20 times from seeds 1 to 20,
   **When** `measure_donut` measures each, **Then** all 20 answer a shift whose downward part is
   within 1.0 px of 3.875, and each component's standard deviation over the 20 is under 0.4 px.
6. **Given** six pupil-generator frames, a ring 80 px across with 4 px cells (10 cells'
   radius), a ring 250 px across with 4 px cells (31 cells' radius), a ring of 10³ electrons on
   50 electrons of sky a pixel, a ring whose rim samples sit at full scale, a ring of scenario
   2's kind centred 30 px from the frame's left edge, and a filled disc (obstruction 0),
   **When** `measure_donut` measures each at its chief ray and radius, **Then** it answers too
   small, too large, faint, saturated, at the edge and no shadow, in that order.
7. **Given** a 4 × 4 frame of 16-bit samples 1 to 16 in row order with the mosaic RGGB, and the
   same frame with sample 16 at 65,535, **When** a committed test reads `Plane::at(0, 0)`,
   `Plane::saturated_at(0, 0)` and, on the second, `Plane::saturated_at(1, 1)`, **Then** they
   answer 14 (1 + 2 + 5 + 6), false and true.
8. **Given** the ring of scenario 2 with the pupil's light brightening linearly toward the
   right by 2% of its brightness across one radius, and the same ring brightening by 15%,
   **When** `measure_donut` measures each, **Then** the first's shift and shadow shift differ
   by under 1.3 px and the second's by over 1.3 px.
9. **Given** the ring of scenario 2 with a second ring of 3% of its light centred 0.7 diameters
   to its right, the same with the second ring 1.0 diameters to its right, and scenario 5's
   noisy ring with a second ring of 10% of its light 0.7 diameters to its right from seeds 1
   to 20, **When** `measure_donut` measures each at the first ring's chief ray, **Then** every
   one answers near light.
10. **Given** the ring of scenario 2 with the pupil cut on its right by a chord taking 0.7%,
    1.9% and 5.2% of its area (beyond 0.95, 0.90 and 0.80 of its radius), **When**
    `measure_donut` measures each, **Then** the first two answer clipped and the third answers
    a ring whose shift and shadow shift differ by over 1.3 px.

---

### User Story 3 - The coma-free point read from a frame, and its verdict (Priority: P1)

As the observer, I want every frame of rings to say where the main mirror's axis meets the
sensor, in millimetres from its centre, and whether that is good, needs adjusting or is way
off for tonight's seeing, or why the frame cannot say, so one press can answer me.

**Why this priority**: the verdict the check and the loop give.

**Independent Test**: `crates/finder/tests/console/collimation_reading.rs`, new, under `cargo
nextest run` (`--test console collimation_reading::`), on the six-star field.

**Acceptance Scenarios**:

1. **Given** the six-star field, bare, coma-free point (−1.5, 0.5) mm, **When** a committed test
   decodes a 100 ms frame at binning 1 into a `Plane` and calls
   `collimation::reading::read_frame` with the simulator's optics (focal length 1805.3 mm,
   aperture 406 mm, 19.12 µm, 1236 × 822), **Then** it reads 6 rings, a coma-free point within
   0.3 mm of (−1.5, 0.5), a corrected share within 0.1 of 0, an obstruction within 0.03 of 0.25
   and a seeing diameter within 10% of 2.83 px.
2. **Given** the six-star field with the reflector's corrected share 1 at coma-free point
   (−1.5, 0.5) mm, **When** `read_frame` reads a frame as in scenario 1, **Then** the coma-free
   point is within 0.3 mm of (−1.5, 0.5) and the corrected share within 0.1 of 1.
3. **Given** the six-star field with corrected share 0.75 at coma-free point (1.0, −1.0) mm,
   **When** `read_frame` reads a frame, **Then** the coma-free point is within 0.3 mm of (1.0,
   −1.0) and the corrected share within 0.1 of 0.75.
4. **Given** the six-star field, bare, coma-free point (−1.5, 0.5) mm, with the camera's noise
   on and seed 90, **When** `read_frame` reads a frame, **Then** the coma-free point is within
   0.35 mm of (−1.5, 0.5).
5. **Given** three frames, the six-star field with only its first two stars, the six-star field
   at focus error 8, and the six-star field at focus error 200, **When** `read_frame` reads each,
   **Then** it answers too few stars with 2 rings, too small, and too large, in that order.
6. **Given** the six-star field with a seventh star 50 px left of the first, its ring touching
   the first's, **When** `read_frame` reads a frame, **Then** it reads 5 rings (the touching
   pair is one group holding two shadows, and is dropped).
7. **Given** the six-star field with a seventh star 100 px below the first, its ring apart from
   the first's, **When** `read_frame` reads a frame, **Then** it reads 5 rings (the first and the
   seventh each have the other's light within 2.2 radii of their centre, and both are dropped).
8. **Given** the imaging camera's optics (focal length 1800 mm, aperture 406 mm, 4.78 µm, 4944
   × 3284) and a seeing diameter of 7.5 px, **When** a committed test calls
   `collimation::reading::judge` for coma-free points (0.6, 0), (2.0, 0) and (4.5, 0) mm bare,
   and (2.0, 0) and (3.0, 0) mm with corrected share 1, **Then** the verdicts are good, adjust,
   way off, good and adjust; `good_mm` is 0.951, 0.951, 0.951, 2.694 and 2.694 and `way_off_mm`
   3.856 each time, within 0.002; `corner_pct` is 3.15, 10.60, 24.25, 2.79 and 6.17 and
   `centre_pct` 0.25, 2.79, 13.40, 2.79 and 6.17, within 0.01.
9. **Given** `judge` as in scenario 8, **When** it judges coma-free points (0, −2), (2, 0), (0,
   2), (−1.5, 0.5) and (0.01, 0) mm bare, **Then** the clock hours are 12, 3, 6, 8 and none.
10. **Given** `collimation::reading::words`, **When** a committed test asks it for a good point
    0.6 mm toward 3 o'clock costing 3.1% at the corner, an adjust point 1.6 mm toward 8 o'clock
    costing 8.4%, a way-off point 4.5 mm toward 3 o'clock, and frames too small, too large, with
    too few stars (2 rings), with uneven light and with 3 rings too close together, **Then** it
    answers `Good: the coma-free point is 0.6 mm from the centre, toward 3 o'clock; +3% star size
    at the worst corner`, `Adjust: the coma-free point is 1.6 mm from the centre, toward 8
    o'clock; +8% star size at the worst corner. Press Adjust and turn the main mirror's knobs`,
    `Way off: the coma-free point is 4.5 mm from the centre, toward 3 o'clock: collimate with
    the laser, then check again`, `Defocus more: the rings are too small to read`, `Defocus
    less: the rings are too large to read`, `Too few rings (2): point at a richer field or use a
    longer frame time`, `Uneven light in the rings (dew or a cooling mirror): wait, then check
    again` and `The rings are too close together to place the coma-free point (3 rings): point
    at a richer field`, and none of them holds the word `secondary`.
11. **Given** the imaging camera's optics of scenario 8 and six measured rings of radius 75 px
    whose centres sit (600, 0), (−600, 0), (600, 400), (−600, 400), (600, −400) and (−600,
    −400) px from the sensor's centre, each with obstruction 0.25, edge sigma 3.87 px (a 7.5 px
    seeing once the ring's 2.19 px Fresnel term is out) and a shift of 1.289 px per mm of
    its place (a bare frame whose coma-free point is the centre),
    **When** `collimation::reading::read_rings` reads them once with every shadow shift equal to
    its shift, once with the first two rings' shadow shifts 3 px right of their shifts (2% of
    the diameter), and once with the first four rings' so, **Then** the first two answers are
    readings of 6 and 4 rings whose coma-free point is within 0.05 mm of (0, 0), and the third
    answers uneven light.
12. **Given** the optics of scenario 8 and three measured rings of scenario 11's kind whose
    shifts are 1.289 px per mm of their place plus (0.3, −0.3), (−0.3, 0.3) and (0.3, 0.3) px,
    once at (2300, 0), (2000, 420) and (2000, −420) px from the sensor's centre and once at
    (600, 0), (−600, 400) and (−600, −400) px, **When** `read_rings` reads each set, **Then** the first answers too close together with 3 rings (the coma-free
    point's standard error is about 1.0 mm across, over a quarter of `good_mm` 0.951) and the
    second a reading of 3 rings.

---

### User Story 4 - One press checks collimation (Priority: P1)

As the observer, before focusing the imaging camera, I want one press to take a few frames of
the defocused stars and tell me good, adjust or way off, where the coma-free point is and what
it costs, so I know whether to touch the main mirror.

**Why this priority**: the owner's one press.

**Independent Test**: `crates/finder/tests/console/imaging_collimation.rs`, new, under `cargo
nextest run` (`--test console imaging_collimation::`), on the collimation rig.

**Acceptance Scenarios**:

1. **Given** the collimation rig, and the same rig built without `with_reflector`, **When** a
   committed test reads `GET /api/imaging` on each, **Then** the first's `collimation` is
   `{"aperture_mm":406.0,"knobs":[12,4,8],"focal_length_mm":1805.3,"lines":[]}` and the second
   has no `collimation` key.
2. **Given** the collimation rig at coma-free point (−1.5, 0.5) mm, **When** a committed test
   posts `{}` to `POST /api/imaging/collimation` and then waits until `collimation.run.state` is
   `ended`, **Then** the first answer is 200 with `run.state` `running`, `aid` false,
   `exposure_ms` 2000 and `binning` 1; the ended run has `ended_reason` `done`, `verdict`
   `adjust`, `frames` 3, `settled.axis_mm` within 0.3 mm of (−1.5, 0.5), `settled.clock` 8 and
   `words` equal to `collimation::reading::words` for its settled point; and the imaging
   settings' exposure, binning, region and node copy equal those before the post, with no lease
   held.
3. **Given** the collimation rig at coma-free point (0.3, 0) mm, **When** a check runs to its
   end, **Then** its `verdict` is `good` and its `words` begin `Good: the coma-free point is`.
4. **Given** the collimation rig at focus error 0, **When** a check runs to its end, **Then** it
   ended `done` after 9 frames with `verdict` `unmeasurable`, `last.state` `too_small` and
   `words` `Defocus more: the rings are too small to read`, and of its 9 frames with the purpose
   `collimation` the files of the last 5 are in the imaging folder and those of the first 4 are
   not.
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
6. **Given** four rigs: the collimation rig whose scope node has no imaging camera
   (`SimNode::without_imaging`); the collimation rig taking a single 10 s imaging frame
   (`POST /api/imaging/frame`); the collimation rig before Track is turned on; and the
   collimation rig with an imaging run started (`POST /api/imaging/run` `{}`) and not ended,
   **When** each posts `{}` to `POST /api/imaging/collimation`, **Then** they answer 409 `this
   scope node has no imaging camera`, 409 `an exposure is in progress`, 409 `Turn Track on: the
   stars drift during the frames` and 409 `the imaging run is not ended: stop it before checking
   collimation`, and in each the imaging settings are as before the post and no `collimation.run`
   exists.
7. **Given** a check running on the collimation rig, **When** a committed test sends `DELETE
   /api/imaging/collimation`, and then sends it again, **Then** the first answer has
   `run.ended_reason` `stopped`, the imaging settings as before the check and no lease held, and
   the second answers 200 with the same `collimation`.
8. **Given** a check that ended `done` on the collimation rig after 3 frames, **When** a
   committed test lists the imaging folder, **Then** the files of all 3 frames with the purpose
   `collimation` are there, and the last one's preview `GET
   /api/imaging/frames/{last.frame_id}/preview.jpg` answers 200.
9. **Given** the collimation rig whose simulator's imaging optics are 2000 × 1400 pixels of
   4.78 µm with a field of 0.3043° (a focal length of 1800 mm), **When** a committed test posts
   `{}` to `POST /api/imaging/collimation` and reads the first answer, **Then** `run.binning` is
   2 (a cell of 2 × 2 × 4.78 = 19.12 µm, the largest at most 20 µm), and a `DELETE` then ends
   the check `stopped`.
10. **Given** the collimation rig after one imaging frame saved with the purpose `frame` (`POST
    /api/imaging/frame`) and then a check run to its end, **When** a committed test reads `GET
    /api/imaging`, **Then** `calibration.match.frame` is that first frame's id, not a
    `collimation` frame's.
11. **Given** a check running on the collimation rig, **When** a committed test posts `POST
    /api/track` `{"on":false}` and waits until `collimation.run.state` is `ended`, **Then**
    `ended_reason` is `failed`, `error` is `Turn Track on: the stars drift during the frames`,
    and the imaging settings are as before the check with no lease held.

---

### User Story 5 - Adjust: a live loop that learns the knobs (Priority: P1)

As the observer at the back of the mirror, I want the console to follow the coma-free point
every few seconds while I turn a knob, tell me closer or farther, learn which way each knob
moves it and notice any change of collimation, so I reach the good zone in a few turns.

**Why this priority**: the owner's live loop.

**Independent Test**: `crates/finder/tests/console/imaging_collimation_aid.rs`, new, under
`cargo nextest run` (`--test console imaging_collimation_aid::`), on the collimation rig at
coma-free point (−1.5, 0.5) mm, turning the simulator's knobs with `turn_knob`.

**Acceptance Scenarios**:

1. **Given** the collimation rig, **When** a committed test posts `{"aid": true}` and waits for
   three frames, **Then** `run.aid` is true, `run.state` `running`, `settled.verdict` `adjust`,
   and the run is still running after a fourth frame.
2. **Given** a settled aid, **When** the test posts `{"knob": 8}` to `POST
   /api/imaging/collimation/knob`, calls `turn_knob(8, 0.125)` and waits for the next settled
   coma-free point, **Then** the knob post answered 200 with `learning.knob` 8 and `words` `Turn
   the 8 o'clock knob about 1/8 turn in (clockwise, seen from behind the mirror)`; the first
   frame whose reading moved has `last.state` `settling`; `collimation.changed_at` equals that
   frame's middle; the new settled point is within 0.3 mm of (−2.5, 0.5); `collimation.lines`
   holds knob 8 within 0.3 mm of (−1.0, 0.0); `trend` is `farther`; `learning` is absent; and
   `words` is `Farther: turn the 8 o'clock knob back past where it started`.
3. **Given** scenario 2's aid, **When** the test calls `turn_knob(8, -0.125)` and waits for the
   next settled point, **Then** `trend` is `closer` and the settled point is within 0.3 mm of
   (−1.5, 0.5).
4. **Given** an aid with knob 8 named and no turn made, **When** eight frames pass, **Then**
   `words` is `No movement seen: turn the 8 o'clock knob about 1/8 turn in` and `learning.knob`
   is still 8.
5. **Given** three rigs: the collimation rig with no aid running, an aid running, and an aid
   running before its first settled point, **When** each posts to `POST
   /api/imaging/collimation/knob` `{"knob": 8}`, `{"knob": 5}` and `{"knob": 8}` in that order,
   **Then** they answer 409 `the collimation aid is not running`, 400 `knob 5 is not one of
   this console's knobs: 12, 4, 8` and 409 `wait for a settled coma-free point before turning a
   knob`, and none changes `learning` or `lines`.
6. **Given** an aid that has learned knob 8, **When** the test sets the coma-free point to (0.3,
   0.0) mm and waits, **Then** the run ends `done` with `verdict` `good` and `words` `Good.
   Tighten the locks, then press Check again`, and a new aid's first answer still holds knob 8's
   line in `collimation.lines`.
7. **Given** a settled aid, **When** the test sets the coma-free point to (6.0, 0.0) mm and
   waits for the next frame, **Then** `last.state` is `too_few_stars` and `words` is `The stars
   moved off: bring them back to the frame`.
8. **Given** a settled aid, **When** the test sets the coma-free point to (1.5, 0.5) mm, as far
   from the centre as (−1.5, 0.5), and waits for the next settled point, **Then**
   `collimation.changed_at` is set and `trend` is `same`.
9. **Given** the collimation rig with the camera's noise on and seed 90, **When** an aid runs 12
   frames with no turn, and the test then calls `turn_knob(8, 0.25)` and waits for the next
   settled point, **Then** after the 12 frames `collimation.changed_at` is absent and
   `settled.axis_mm` is within 0.35 mm of (−1.5, 0.5), and after the turn `changed_at` is set
   and `trend` is `farther`.
10. **Given** three checks run to their ends on the collimation rig, the simulator's coma-free
    point moved from (−1.5, 0.5) to (0.0, 0.5) mm between the first and the second (as the
    laser or the locks would) and left there for the third, **When** the test reads
    `collimation.changed_at` after each, **Then** it is absent after the first, equals the
    middle of the second check's last frame after the second, and is unchanged after the third.

---

### User Story 6 - MCP tools and the simulator's knobs on the console (Priority: P2)

As an MCP client, I want to read the collimation, run a check or the aid and name a knob as the
page does; as a developer at a desk, I want `finder --simulate` to have a reflector whose
coma-free point and knobs I can set.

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
coma-free point, an arrow to the centre and the good-zone ring, the knob buttons and the turns.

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
4. **Given** the block with an ended check (verdict `adjust`, settled coma-free point (−1.5,
   0.5) mm, `good_mm` 0.95, `last.frame_id` 12, camera 4944 × 3284 at 4.78 µm), **When** a
   committed test reads it, **Then** it shows the run's `words`, an image
   `/api/imaging/frames/12/preview.jpg` under an svg labelled `Coma-free point on imaging frame
   12` whose viewBox is `0 0 4944 3284` and which holds a circle of radius 198.7 (0.95 / 0.00478)
   about (2472, 1642), a dot at (2158.2, 1746.6) and a line from the dot to (2472, 1642), all
   within 0.1.
5. **Given** the block with an aid running, knobs 12, 4 and 8, and a plan of knob 8 by 0.125
   back, **When** a committed test presses `8 o'clock`, **Then** the page sends `POST
   /api/imaging/collimation/knob` with `{"knob":8}`, and the block shows the line `8 o'clock: 1/8
   turn back`.
6. **Given** the block in night mode, **When** a committed test reads the svg, **Then** it has
   the class `photo` (the night filter's target, `crates/finder/web/src/index.css:137`).
7. **Given** `finder --simulate --aperture-mm 406 --mirror-knobs 12,4,8` aimed with
   `crates/finder/web/e2e/observe.ts`'s `aim`, Track turned on (`POST /api/track`
   `{"on":true}` until `track.state` is `tracking`), and the simulator's focus error 40 and
   coma-free point (−1.5, 0.5) mm set through `/api/sim`, **When** the e2e test opens Image,
   opens `Collimation` and presses `Check`, **Then** within 60 s the block's words begin with one
   of `Good:`, `Adjust:`, `Way off:`, `Too few rings`, `The rings are too close`, `Uneven light`
   and `Defocus`, the svg labelled `Coma-free point on imaging frame` shows, and with Night on
   no pixel of a screenshot of the block has green or blue above 0 or red above 226 (the rule
   of `crates/finder/web/e2e/imaging-focus-star.spec.ts:19-21`).

---

### User Story 8 - The live stack watches collimation in focus (Priority: P3)

As the observer indoors during a run, I want the live stack to note where the coma-free point is
every few subs, from the in-focus stars, so the run's view tells me whether collimation held.

**Why this priority**: separable; useful after 090's check, and the first field night's
in-focus point (D3).

**Independent Test**: `crates/finder/tests/console/stack_coma.rs`, new, under `cargo nextest
run` (`--test console stack_coma::`).

**Acceptance Scenarios**:

1. **Given** 30 stars at places spread over a 23.6 × 15.7 mm sensor with half-flux diameters
   from HFR² = 9 + 0.2·|p − (−1.5, 0.5)|² px² (p in mm), **When** a committed test calls
   `imaging::stack::coma::axis_from` with them, **Then** it answers (−1.5, 0.5) mm within 0.01.
2. **Given** 30 stars with every half-flux radius 3 px, and 10 stars from scenario 1's law,
   **When** `axis_from` reads each set, **Then** both answer none, the first with the words `no
   coma-free point: the field is corrected` and the second with `too few stars (10)`.
3. **Given** a simulated imaging camera of 2000 × 1400 pixels of 4.78 µm given 30 stars of
   magnitude 9 to 11 with `with_stars` spread over its frame, with a bare reflector at
   coma-free point (−1.5, 0.5) mm, focus error 0 and noise on, **When** a live stack takes 20
   subs, **Then** its view's `axis.subs` is 2, `axis.first` and `axis.latest` lie within 1.0 mm
   of (−1.5, 0.5) and `axis.moved_mm` is under 1.0.
4. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds
   `axis`, `every 10th stacked sub` and `no coma-free point: the field is corrected`.

---

### User Story 9 - The setup checklist meets collimation (Priority: P1)

As the observer, I want the setup checklist's reset, kind switch and redo to stop a check like
the other holders, a collimation change to mark the line-up and the imaging focus to redo, and
the README and glossary to say it all, so nothing is left stale after I touch the main mirror.

**Why this priority**: a collimation change moves the image and the focus.

**Independent Test**: `crates/finder/tests/console/collimation_setup.rs`, new, under `cargo
nextest run` (`--test console collimation_setup::`), on the collimation rig.

**Acceptance Scenarios**:

1. **Given** a check running on the collimation rig, **When** a committed test posts `POST
   /api/setup/reset` with `{"what":"optics"}` and then with `{"what":"optics","stop":true}`,
   **Then** the first answers 409 `the collimation check is running: reset with stop true to stop
   it` with the check still running, and the second answers 200 with the check ended `stopped`.
2. **Given** an aid running on the collimation rig whose setup kind is imaging, **When** a
   committed test sends `PUT /api/setup/kind` with `{"kind":"visual"}` and then with
   `{"kind":"visual","stop":true}`, **Then** the first answers 409 `the collimation check is
   running: switch with stop true to stop it` with the aid still running, and the second answers
   200 with the aid ended `stopped`.
3. **Given** a check running on the collimation rig, **When** a committed test posts `POST
   /api/setup/steps/line_up` with `{"action":"redo"}` and then with
   `{"action":"redo","stop":true}`, **Then** the first answers 409 `the collimation check is
   running: redo with stop true to stop it` with the check still running, and the second answers
   200 with the check ended `stopped`.
4. **Given** the collimation rig whose setup kind is imaging with the imaging focus and
   line-up steps done tonight (their evidence written to `session.json` before the rig starts,
   as `crates/finder/tests/console/setup_evidence.rs` writes it), **When** a first aid runs three
   frames with no change and is stopped, and a second aid then sees a change
   (`turn_knob(8, 0.125)`), and the test reads `GET /api/setup` after each, **Then** after the
   first both steps are `done`, and after the second both are `not_done` with the reason `The
   collimation changed`.
5. **Given** scenario 4's rig, **When** two checks run to their ends with the simulator's
   coma-free point moved from (−1.5, 0.5) to (0.0, 0.5) mm between them and the test reads `GET
   /api/setup` after each, **Then** after the first both steps are `done`, and after the second
   both are `not_done` with the reason `The collimation changed`.
6. **Given** an aid that learned knob 8 and was then stopped, **When** the test posts `POST
   /api/setup/reset` with `{"what":"optics"}`, **Then** `collimation.lines` is empty.
7. **Given** `crates/finder/README.md` and `GLOSSARY.md`, **When** a committed test reads them,
   **Then** the README holds `## Collimation` before `## Finder alignment` and the texts `POST
   /api/imaging/collimation`, `POST /api/imaging/collimation/knob`, `{"aid": true}`, `the
   collimation check`, `--aperture-mm`, `--mirror-knobs`, `a primary-only touch-up after the
   laser`, `never asks for the secondary`, `about 1/8 turn in`, `one knob at a time`, `Turn Track
   on` and `The collimation changed`, and the glossary holds `**Collimation**`, `**Collimation
   check**`, `**Coma-free point**`, `**Collimation aid**`, `**Knob line**` and `collimation
   error`, `the collimation check` in its Lease entry and `collimation` in its Purpose label
   entry.

---

### User Story 10 - The aid plans the turns and checks each step (Priority: P2)

As the observer at the back of the mirror, I want the console to say how far to turn which knob
once it knows a knob's line, one knob at a time, and to notice when the move I made does not
follow the line, so a wrong knob or a bad line costs one step, not the night.

**Why this priority**: the owner's "which screw, how much".

**Independent Test**: `crates/finder/tests/console/collimation_plan.rs`, new, under `cargo
nextest run` (`--test console collimation_plan::`), on the collimation rig at coma-free point
(−1.5, 0.5) mm.

**Acceptance Scenarios**:

1. **Given** an aid that has learned only knob 8, as in US5's scenario 2, settled at about
   (−2.5, 0.5) mm, **When** the test waits for the next settled point with no turn, **Then**
   `plan` holds one entry, knob 8 `back` with `turns` within 1/16 of 5/16, and `words` begins
   `Turn the 8 o'clock knob about` and ends `turn back`.
2. **Given** scenario 1's aid, **When** the test calls `turn_knob(8, -t)` with `t` the plan's
   `turns` and waits, **Then** the run ends `done` with `verdict` `good`, and `collimation.lines`
   holds knob 8 within 0.3 mm of (−1.0, 0.0), learned again from that step.
3. **Given** scenario 1's aid, **When** the test calls `turn_knob(4, -0.25)` instead and waits
   for the next settled point, **Then** `words` is `That move did not follow the 8 o'clock
   knob's line: name the knob you turned`, `plan` is absent and knob 8's line is as before.
4. **Given** an aid that has learned knob 8 as in US5's scenario 2 and then knob 12 the same way
   (`turn_knob(12, 0.125)`), **When** the test sets the simulator's coma-free point to (−2.0,
   0.0) mm and waits for the next settled point, **Then** `plan`'s first entry is knob 8 `back`
   with `turns` within 1/16 of 1/4, any knob 12 entry has `turns` under 1/16, and `words` begins
   `Turn the 8 o'clock knob about`; and when it then sets the coma-free point to (−2.0, 0.866)
   mm, `plan` has two entries, knob 8 `back` with `turns` within 1/16 of 0.1875 and then knob 12
   `in` with `turns` within 1/16 of 0.125.
5. **Given** `collimation::plan::plan`, **When** a committed test asks it for lines 8 → (−1.0,
   0.0) and 4 → (−0.95, −0.31) mm per 1/8 turn (18° apart) at the point (−1.0, 0.5), for lines
   8 → (−1.0, 0.0) and 12 → (0.5, −0.866) at (−2.0, 0.02), and for the same lines at (−1.5,
   −1.732), **Then** the first answers the words `The 8 and 4 o'clock knobs move the coma-free
   point almost the same way: name a third knob`, the second one entry, knob 8 `back` 1/4
   (knob 12's share, under 1/32 turn, left out), and the third two entries in this order, knob 8
   `back` 5/16 and knob 12 `back` 1/4, with the words `Turn the 8 o'clock knob about 5/16 turn
   back`.

---

### Edge Cases

- **Primary only.** No word, page line or tool answer asks for a secondary mirror adjustment;
  the README says the check is a primary-only touch-up after the laser routine.
- **A refractor or a console without the flags**: nothing new shows; the routes answer 409.
- **Rings too small or too large**: the frame's state and words say to defocus more or less;
  the check ends `unmeasurable` after 9 frames without a reading.
- **A sparse or bunched field**: fewer than 3 rings is `too_few_stars`; rings whose fit leaves
  the coma-free point's standard error over a quarter of `good_mm` are `loose`; the words
  suggest a richer field or a longer frame time.
- **A crowded field**: a ring with other light within 2.2 radii is refused; defocusing less
  (smaller rings) leaves more rings apart.
- **Uneven light** (dew, a cooling mirror, a tube current): most judged rings disagreeing gives
  `uneven_light` and no verdict; a gentler unevenness passes with up to about 0.8 mm of error
  (D1).
- **A clipped ring** (the secondary or the focuser's tube vignetting a corner): refused as
  `clipped`, never read.
- **Track off**: the check and the aid refuse to start, and end `failed` if Track goes off.
- **A turn larger than 1/8**: the learned line is that much longer; the plan's turns shrink
  in proportion and each settled point re-plans, so it converges.
- **The wrong knob turned, or a line learned badly**: the step's move does not follow the line
  (over 45° or 50% off) and the words ask to name the knob turned (US10).
- **The camera turned in the focuser**: learned lines are wrong; "I changed the optics"
  forgets them.
- **An imaging run, stack, focus aid, alignment or darks**: the lease refuses the check with
  the holder's name, an imaging run not ended refuses it even in its focus pause, and a running
  check refuses them likewise.
- **Mirror flop or settling after a turn**: the frame that shows a change and the next are
  set aside.
- **A change made outside the aid** (the laser, the locks): the next check's settled point,
  compared with the last, marks it (FR-039).
- **The spider vanes' angle**: not read (later options).

## Requirements *(mandatory)*

### Functional Requirements

**US1, the simulator's reflector:**

- **FR-001**: The simulator SHALL keep an optional reflector: aperture (mm, above 0),
  obstruction (share of the aperture's diameter, 0 to under 1), coma-free point (mm on the
  sensor from its centre, x right, y down), corrected share (0 to 1), twelve o'clock (degrees
  clockwise from the sensor's up) and travel a turn (mm, above 0); none by default. A value out
  of range SHALL panic, as `set_imaging_optics` asserts (`crates/simulator/src/optics.rs:299-303`).
- **FR-002**: With a reflector, a star's light SHALL land where a 128 × 128 grid of pupil points
  (inside the unit disc, outside the obstruction's) lands under third-order defocus and coma:
  point (u, v) at δ·(u, v) + B|h|·(2u′v′, u′² + 3v′²) from the chief ray, (u′, v′) its parts
  across and along h, δ = |focus error| pixels, B|h| = |h| / (16 F²) / pixel (F the focal length
  the imaging optics' field gives, over the aperture), h = (1 − corrected)·p − the coma-free
  point (p the chief ray's place from the sensor's centre, mm, after FR-003's move); then spread
  by a Gaussian of √(`PSF_SIGMA_PX`² + σ_F²) (`crates/simulator/src/imaging.rs:33`), σ_F =
  `fresnel_sigma_px(δ, reflector, optics)` = 0.25 × √(0.00055 mm × 2F × δ × pixel) / pixel, a Gaussian
  term for the defocused edge's Fresnel width (0 in focus). The spread SHALL be traced once
  per star and frame and laid at each smear step's place with that step's share of the light.
  `spread`, `coma_px` and `fresnel_sigma_px` SHALL be public.
- **FR-003**: With a reflector every chief ray SHALL sit twice the coma-free point (in pixels)
  from where it sits without one.
- **FR-004**: `turn_knob(clock, turns)` SHALL move the coma-free point by turns × the travel
  along the direction clock × 30° plus twelve o'clock, clockwise from the sensor's up, and
  answer the new point; with no reflector it SHALL answer none and change nothing; a clock
  outside 1 to 12 or a turn that is not finite SHALL panic.
- **FR-005**: Without a reflector, and after one is set to none, frames SHALL be exactly as
  today's (`crates/simulator/src/imaging.rs:448-460`).

**US2, one ring:**

- **FR-006**: `collimation::measure_donut(plane, x, y, radius_px)` SHALL measure a ring on 066's
  linear cells (`crates/finder/src/imaging/focus/star.rs:36-43`): background and noise as the
  upper median and MAD of the cells between 1.4 and 1.7 radii; then twice, about its current
  centre: 24 sectors, each with its mean background-subtracted profile in bins of half a cell
  smoothed over three bins; the plateau the straight line fitted over 0.45 to 0.85 radii, read
  at the radius for the rim (kept when over a fifth of that span's median) and at the shadow's
  radius for the shadow (0.3 radii on the first pass); the rim where the profile last falls
  through half its plateau and the shadow where it first rises through half its plateau (when
  it starts under half); each circle the fit of radius + a·cos ψ + b·sin ψ to the sectors'
  crossings, three rounds dropping a sector more than 3 MAD spreads off (a spread never under a
  thirtieth of a cell), from at least 8 sectors; the centre moving to the rim circle's.
- **FR-007**: Its shift SHALL be the rim circle's centre less the light centroid of the
  background-subtracted cells within the rim's radius plus the larger of 4 cells and 1.5 edge
  widths; its shadow shift the rim circle's centre less the shadow circle's, times (2 − ε²) /
  (3(1 − ε²)) with ε its obstruction; its edge sigma the median over sectors of the 25%-to-75%
  width over 1.349, less (1 + 1.5²)·cell²/12 in quadrature; its obstruction the shadow's radius
  over the rim's; all in sensor pixels.
- **FR-008**: It SHALL answer, instead of a ring: too small (radius under 12 cells), too large
  (over 27 cells), faint (plateau under 5 times the noise), saturated (a saturated cell within
  1.2 radii), at the edge (rim plus 4 cells outside the frame), no rim (under 8 sectors), no
  shadow, clipped (two or more adjacent sectors whose rim crossing lies inside the fitted circle
  by more than 3 spreads and more than 0.35 of a cell) or near light (of the cells between 1.2
  and 2.2 radii cut into 8 equal angles, one angle's background-subtracted light exceeding the
  angles' median by over 3.5 times the noise times the square root of the mean cells an angle).
- **FR-009**: `Plane` SHALL gain `at(col, row)` and `saturated_at(col, row)`, reading one cell;
  nothing else in 066's measure changes.

**US3, the reading and the verdict:**

- **FR-010**: `reading::read_frame(plane, optics)` SHALL find rings as 4-connected groups of
  cells whose 3 × 3 mean is over the frame's background plus 3 noises (066's level,
  `crates/finder/src/imaging/focus/star.rs:131-143`), each starting at its light centroid with
  the radius of its area's circle; it SHALL measure with FR-006 the 20 brightest groups of 10
  cells' radius or more, dropping a group that encloses two or more regions of at least 4 cells
  under the level (two shadows) or whose area is over 1.3 times the disc of the radius FR-006
  fits it, and a ring with a cell of another group within 2.2 of its radii of its centre; and
  read the rest with FR-011.
- **FR-011**: `reading::read_rings(rings, optics)` SHALL need 3 rings; fit S(p) = G·(p − c) +
  S_c over both parts of every ring's shift by least squares, three rounds dropping parts more
  than 4 MAD spreads off, for a first coma-free point; judge agreement (the shift and the
  shadow shift within 1.3% of the ring's diameter) on the rings within 6 mm of the sensor's
  centre and of that point; answer uneven light when at least 2 rings are judged and more than
  half of them disagree; else drop the judged rings that disagree and fit again over the rest
  for the coma-free point −S_c / G₀ mm, G₀ = (2 − ε²) / (16 F²) / pixel with ε the median
  obstruction, and its standard error per part from the fit's covariance (the residual spread
  floored at 0.1 px); the corrected share 1 − G/G₀ held to 0 to 1; the seeing as a half-flux
  diameter 2.3548 × the median, over the rings no larger than the median ring, of √(edge sigma²
  − σ_F²), σ_F = 0.25 × √(0.00055 mm × 2F × radius × pixel) / pixel; and the median rim radius.
  A reading whose standard error's larger part is over a quarter of `good_mm` (FR-012 at its
  seeing) SHALL answer too close together with the count of rings; with fewer than 3 rings
  `read_frame` SHALL answer too small when the median start radius of its 20 brightest groups is
  under 12 cells, too large when over 27 cells, else too few stars with the count of rings.
- **FR-012**: `reading::judge(axis, corrected, seeing_hfd_px, optics)` SHALL answer, with HFR0 half
  the seeing in mm, b = (0.67 / (16 F²))², q = (1 − corrected)·c and c the sensor's half
  diagonal: `good_mm` = √((1.1025 (HFR0² + b q²) − HFR0²) / b) − q; `way_off_mm` = √(0.21 HFR0² /
  b); the verdict good when the offset r ≤ `good_mm`, way off when r > `way_off_mm`, else
  adjust; `corner_pct` = 100 (√((HFR0² + b (q + r)²) / (HFR0² + b q²)) − 1); `centre_pct` = 100
  (√(1 + b r² / HFR0²) − 1); and the clock hour of the coma-free point's direction from the
  centre on the frame (12 up, 3 right), none under 0.05 mm.
- **FR-013**: `reading::words` SHALL give the words of US3-S10 for each verdict and frame state,
  one decimal for millimetres and whole percent, and never name the secondary.

**US4, the check:**

- **FR-014**: A console built with an aperture and knobs SHALL show, while its imaging camera
  is ready, `collimation` in the imaging view: `aperture_mm`, `knobs`, `focal_length_mm` (the
  kept imaging scale's, else `--focal-length-mm`'s; absent when neither), `lines` (the learned
  knob lines, empty until US5's aid learns one) and, after the first start, `run`; a console
  without them SHALL show no `collimation`.
- **FR-015**: `POST /api/imaging/collimation` with `{}`, `{"aid": true}` or either with
  `exposure_ms` SHALL refuse, in order: a camera not ready (the finder alignment's words), no
  aperture and knobs (409), no focal length (409), Track off (409 `Turn Track on: the stars
  drift during the frames`), an imaging run not ended (409 `the imaging run is not ended: stop
  it before checking collimation`, read as setup's `stop_holder` reads the run,
  `crates/finder/src/setup.rs:1218-1222`), a check already running (409), an exposure in
  progress that no lease holds (409), an exposure outside the camera's range (400) and the
  lease's holder (409), each with US4-S5's and US4-S6's words; a refused start SHALL change
  nothing.
- **FR-016**: The check SHALL hold the lease as `the collimation check`, remember the exposure,
  binning, region and node copy, set the exposure (2000 ms when none is asked), the whole
  sensor, no node copy and the largest offered binning whose cell (2 × binning × pixel for a
  mosaic, binning × pixel for mono) is at most 20 µm, else the smallest; take frames with the
  purpose `collimation`, which the Calibration row's match SHALL leave out as it leaves out
  dark, flat and focus (`crates/finder/src/imaging/calibration/service.rs:199-209`); and read each
  with FR-010 off the async executor.
- **FR-017**: A check SHALL end `done` at its first settled coma-free point (the median, each
  part, of its last three readings) with that point's verdict, or after 9 frames without one
  with `unmeasurable`; `DELETE /api/imaging/collimation` SHALL stop it (`stopped`) and wait;
  Track turned off SHALL end it `failed` with the Track words; any other failure SHALL end it
  `failed` with its words; every end SHALL put the settings back and free the camera; a stop
  with nothing running SHALL answer the view and change nothing.
- **FR-018**: `collimation.run` SHALL hold `state`, `aid`, `since`, `exposure_ms`, `binning`,
  `frames`, `last` (frame id, middle time, state `reading`, `settling`, `too_few_stars`,
  `too_small`, `too_large`, `uneven_light` or `loose`, rings, and the reading's coma-free point
  as `axis_mm`, its standard error `se_mm`, corrected share, obstruction, seeing and radius),
  `settled` (`axis_mm`, `se_mm`, `offset_mm`, `clock`, verdict, `good_mm`, `way_off_mm`,
  `corner_pct`, `centre_pct`, corrected share, seeing in pixels and in arcseconds when the
  scale is known), `words`, and once ended `ended_reason`, `verdict` and `error`.
- **FR-019**: The last 5 frames with the purpose `collimation` SHALL stay in the imaging folder;
  an older one's file SHALL go when a newer one is saved.

**US5, the aid:**

- **FR-021**: `{"aid": true}` SHALL start the collimation aid: the check without its 9-frame
  end; it SHALL end `done` at its first settled point judged good, with the words `Good. Tighten
  the locks, then press Check again`.
- **FR-022**: In the aid, once at least 3 readings are held since the last change, a reading
  whose distance from the held readings' median (each part) exceeds 3 times the length of their
  combined standard error (each part √(its `se_mm`² + (1.2533 × the held readings' median
  `se_mm` / √n)²), n held) SHALL be a change: the held readings go, that frame and the next are
  `settling`, and `collimation.changed_at` becomes that frame's middle (kept until the console
  restarts). After a change the next settled point SHALL set `trend`: `closer` or `farther` when
  its distance from the centre is 0.2 mm or more below or above the settled point's before the
  change, else `same`.
- **FR-023**: `POST /api/imaging/collimation/knob` with `{"knob": K}` SHALL start learning K from
  the settled point, with the words of US5-S2; it SHALL refuse with US5-S5's words when no aid
  runs, K is not a console knob, or no settled point exists yet, changing nothing.
- **FR-024**: The first settled point after a change seen after the naming SHALL give K's line
  (that point less the start, per 1/8 turn in), replacing K's earlier line, kept until a restart
  or the optics reset; the words SHALL say `Farther: turn the K o'clock knob back past where it
  started` when it moved away, else `Closer: the K o'clock knob moves the coma-free point N mm
  each 1/8 turn`; after 8 frames with no change, `No movement seen: turn the K o'clock knob about
  1/8 turn in`, learning on. With no naming, learning or plan, the words SHALL be `Name a knob,
  then turn it about 1/8 turn in`.
- **FR-026**: A frame with too few rings after the aid's first reading SHALL have the words `The
  stars moved off: bring them back to the frame`.
- **FR-039**: Every settled point, the check's or the aid's, SHALL be compared with the last
  settled point of this console run by FR-022's rule (each the median of its three readings);
  a move over it SHALL set `changed_at` to the middle of the frame whose reading settled the
  new point. The last settled point is kept until the console restarts.

**US6, MCP and the simulator on the console:**

- **FR-029**: `get_collimation` (read-only, no arguments) SHALL answer `{"collimation": …}` or
  null; `set_collimation_check` SHALL take `on` and, with `on` true, `aid` and `exposure_ms`,
  start (a check answering once ended; the aid at once) or stop, answering the route's refusals
  as tool errors; `name_collimation_knob` SHALL take `knob` as the route does.
- **FR-030**: A start by `set_collimation_check` SHALL offer the watch link `/imaging` named `the
  collimation check`.
- **FR-031**: `--aperture-mm` (a number above 0) and `--mirror-knobs` (2 to 4 distinct clock
  hours 1 to 12) SHALL each require the other; with `--simulate` they SHALL give the simulator a
  reflector of that aperture, obstruction 0.25, coma-free point (0, 0), bare, twelve o'clock 30°
  and 8 mm a turn.
- **FR-032**: Only with `--simulate`, `GET` and `POST /api/sim/collimation` SHALL read the
  reflector and set its coma-free point or turn a knob, answering US6-S6's shapes and refusals.

**US7, the page:**

- **FR-033**: The page SHALL show the Collimation block on the Start page's imaging focus step
  before the focus tools and as the Image tools row `Collimation` before `Focus`, only when the
  imaging view holds `collimation`.
- **FR-034**: The block SHALL offer `Check`, `Adjust`, `Stop` and a frame time of 1, 2 or 5 s
  (2 s first), show the run's `words`, and while the aid runs a button for each knob and the
  plan's lines (`K o'clock: X turn W`).
- **FR-035**: The block SHALL draw the last frame's preview under an svg of the sensor's pixels,
  labelled `Coma-free point on imaging frame N`, with the good-zone ring, the coma-free point
  and a line from it to the centre once a point has settled, in the night filter's class.

**US8, the monitor:**

- **FR-036**: The live stack SHALL, on every 10th stacked sub, measure up to 40 compact stars
  with 066's `candidates` and fit HFR² = a + b·r² + cx·x + cy·y; with at least 15 stars and b over
  three standard errors, the coma-free point is −(cx, cy) / (2b) in mm; its view's `axis` SHALL
  hold `subs`, `first`, `latest` (median of the last three), `moved_mm` and, without a point,
  words.
- **FR-037**: The monitor SHALL change no stacked sub, drop or pause.

**US9, the setup checklist and the words:**

- **FR-020**: The setup actions that stop a holder (075's reset, kind switch and redo,
  `crates/finder/src/setup.rs:1210-1265`) SHALL name and stop `the collimation check` (the
  check's and the aid's holder) as they do the four holders today, with the words `the
  collimation check is running: {reset, switch or redo} with stop true to stop it`.
- **FR-027**: The checklist SHALL mark the imaging focus and line-up steps to redo at
  `changed_at`, reason `The collimation changed`, when it is at or after tonight's start of
  setup and no redo of that step is at or after it, as 062 and 075 mark redos
  (`crates/finder/src/setup.rs:283-297`, `crates/finder/src/setup.rs:676-684`).
- **FR-028**: The optics reset SHALL forget the learned lines.
- **FR-040**: The README SHALL hold `## Collimation` before `## Finder alignment`, with the
  check's and the knob's routes, the flags, Track, the words and the checklist's marks, and the
  glossary SHALL define **Collimation** (the main mirror's), **Collimation check**, **Coma-free
  point**, **Collimation aid** and **Knob line**, call the pointing model's term `collimation
  error` in Fixed terms, add `the collimation check` to the Lease's holders and `collimation` to
  the Purpose label entry after its present list.

**US10, the plan:**

- **FR-025**: With two learned lines at least 30° apart (the two newest such), each settled
  point SHALL give a plan: −point = a·L_A + b·L_B, turns a/8 and b/8 rounded to sixteenths, `in`
  when positive and `back` when negative, the larger first, a turn under 1/32 left out; the
  words name the first entry only, `Turn the A o'clock knob about X turn W`, fractions in lowest
  terms (one knob at a time). With two lines under 30° apart and no other, the words SHALL be
  `The A and B o'clock knobs move the coma-free point almost the same way: name a third knob`.
- **FR-038**: With one learned line (or none at least 30° apart from it), each settled point
  from the one after its learning SHALL plan along it: a = −(point · L) / |L|², the turn a/8 in
  sixteenths, words as FR-025's. The first change after a plan was shown SHALL be that plan's
  first knob's step: when the move seen (the new settled point less the one before) and the
  move its line predicts (its turns × 8 × L) are over 45° apart or their lengths differ by over
  50%, the words SHALL be `That move did not follow the K o'clock knob's line: name the knob
  you turned`, the plan SHALL clear and the line stay; else that knob's line SHALL become the
  move seen per 1/8 turn in.

### Key Entities

- **Reflector** (simulator): aperture, obstruction, coma-free point, corrected share, twelve
  o'clock, travel a turn.
- **Donut** (a measured ring): rim centre, radius, shift, shadow shift, edge sigma,
  obstruction, flux.
- **Reading**: rings, coma-free point and its standard error, corrected share, obstruction,
  seeing, radius.
- **Judged**: verdict, offset, clock, `good_mm`, `way_off_mm`, costs.
- **Collimation run**: the check or the aid, its frames, last reading, settled point, trend,
  learning, plan and words.
- **Knob line**: a knob's clock hour and the coma-free point's movement per 1/8 turn in.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the six-star field the coma-free point reads within 0.3 mm of the truth for
  bare, partly and fully corrected optics (US3-S1 to S3).
- **SC-002**: One press ends with a verdict in three frames when rings are measurable (US4-S2).
- **SC-003**: With two knobs learned the plan names the right knobs and directions to within
  1/16 turn (US10-S4).
- **SC-004**: A frame whose judged rings mostly disagree gives no verdict (US3-S11), and a
  clipped or crowded ring is never read (US2-S9, US2-S10, US3-S6, US3-S7).
- **SC-005**: No landed test changes.

## Assumptions

- Third-order coma of a paraboloid describes the telescope's field; spherical aberration,
  astigmatism and zonal errors are ignored. The synthetic check used this model; no defocused
  frame of the real rig exists yet (plan.md § Outside the factory).
- A coma corrector cancels coma about the sensor's centre (the camera centred in the focuser).
- The secondary's shadow parallax (0.4% of the ring's radius per mm of field) assumes about
  300 mm from the secondary to focus; the 6 mm judged region holds it under the bound.
- The 1/8-turn knob move is the observer's estimate; the plan re-plans each settled point.
- Seeing is Gaussian for the edge-to-diameter conversion; a real profile with wider wings reads
  a little small. The Fresnel term is a Gaussian fitted to a broadband edge.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005]
  persona: deepseek-implementer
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
  implements: [FR-014, FR-015, FR-016, FR-017, FR-018, FR-019]
  concurrent_with: [US8]
US5:
  depends_on: []
  depends_on_merged: [US4]
  consumes: {US4: [crates/finder/src/imaging/collimation/check.rs]}
  implements: [FR-021, FR-022, FR-023, FR-024, FR-026, FR-039]
  concurrent_with: [US8]
US6:
  depends_on: []
  depends_on_merged: [US4]
  consumes: {US4: [crates/finder/src/imaging/collimation/check.rs]}
  implements: [FR-029, FR-030, FR-031, FR-032]
  concurrent_with: [US8, US9]
  persona: deepseek-implementer
US7:
  depends_on: []
  depends_on_merged: [US5, US6]
  consumes: {US5: [crates/finder/src/imaging/collimation/aid.rs], US6: [crates/finder/src/api.rs]}
  implements: [FR-033, FR-034, FR-035]
  persona: deepseek-implementer
US8:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/simulator/src/reflector.rs::Reflector]}
  implements: [FR-036, FR-037]
  concurrent_with: [US2, US3, US4, US5, US6, US9, US10]
  persona: deepseek-implementer
US9:
  depends_on: []
  depends_on_merged: [US5]
  consumes: {US5: [crates/finder/src/imaging/collimation/aid.rs]}
  implements: [FR-020, FR-027, FR-028, FR-040]
  concurrent_with: [US6, US8, US10]
US10:
  depends_on: []
  depends_on_merged: [US5]
  consumes: {US5: [crates/finder/src/imaging/collimation/aid.rs]}
  implements: [FR-025, FR-038]
  concurrent_with: [US8, US9]
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`, and each edge names
what the later story uses. Ten stories; width 4 (US5, US6 and US8 can build at once, then US7,
US9 and US10); longest chain 5 (US1 or US2 → US3 → US4 → US5 → US7, US9 or US10); `ergane spec
derive` reports a fan-out of 2.0, US4 to US5 and US6, US5 to US7, US9 and US10, and US1 to US3
and US8. The edges:

- **US3** reads US2's `measure_donut` and tests on US1's simulated reflector.
- **US4** runs US3's `read_frame` and `judge` on its frames.
- **US5** adds the aid to US4's procedure (`check.rs`); **US6** wraps US4's procedure in MCP
  tools and gives the simulate console US1's reflector.
- **US7** draws US5's view and drives US6's simulator route in its end-to-end test.
- **US8** tests on US1's reflector in focus.
- **US9** marks the checklist from US5's `changed_at` and forgets US5's lines; **US10** plans
  from US5's lines inside its loop (`aid.rs`).

Pairs that build side by side and share files, each in its own place (plan.md § Plan traps 7
and 8):

- **US8 with US2, US3, US4, US5, US9 and US10**, `crates/finder/tests/console/main.rs`: US8's
  `stack_coma` after `stack_colour`; US2 to US5 near `calibration_library` and `imaging_checks`;
  US9's `collimation_setup` after `setup_optics`; US10's `collimation_plan` after
  `collimation_reading`.
- **US6, US8 and US9**, `crates/finder/README.md`: US6 after `crates/finder/README.md:192` and
  `crates/finder/README.md:827`; US8 after `crates/finder/README.md:2041`; US9 `## Collimation`
  after `crates/finder/README.md:1615` and its route rows after `crates/finder/README.md:477`.

Builders: US1, US6, US7 and US8 carry `persona: deepseek-implementer` (DeepSeek V4.1 Flash
1214, the owner's pick of 2026-12-17 in place of Ergo); US2 to US5, US9 and US10 build on Sol.
The Sol-only list (US3, US4, US5, US9) is the owner's, agreed 2026-12-17 (plan.md § Builders).
No wave readies more than two DeepSeek stories: US1 alone at the start, US8 once US1 lands, US6
beside US8 at most, US7 last.
Ready stories start in this file's order; US2 (the chain's head) takes the Sol lease at once.
