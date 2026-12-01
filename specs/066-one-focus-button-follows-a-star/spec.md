---
state: ready
depends_on_landed: ["013-live-finder", "016-mcp", "031-imaging-frames-on-console", "033-focus-reading-and-aid", "041-imaging-run-on-the-rig", "042-imaging-run-page-and-mcp", "051-tools-page-focuses-either-camera", "054-focus-pause-gives-camera-back", "057-imaging-solve-centres-the-target", "058-preview-frames-save-nothing", "060-goto-and-track-follow-a-planet", "068-stack-keeps-solved-subs-and-cores"]
# Drafted 2026-11-30 against `main` at 21d5354a, at the owner's ask of 2026-11-30 after a
# field night's review ("triage all"), and the owner's choice of that day of one Focus button
# ("agree just a single focus for now. if we run into problems we can modify later. long term
# i plan to add on an EAF."), from a probe of that day on the branch `probe/066` cut from
# 21d5354a, and folded the same day through a cynical review (round 1: two blockers, five
# majors and eleven minors) with the probe extended to fb96669e (plan.md § What was run and
# what was read: the measure, the pick, the star run, the pick by hand and the pick route,
# the field read, the check's whole sensor and the run's pause built, each fold rule proven
# by a test that failed before it and bitten by a mutation, every Rust gate passing at
# fb96669e; the MCP key, the words, the page and the preview not built). Then built from
# this text alone by a probe (round 1, branch `probe/066-r1`, ten stories, five blocking and
# nine clarity defects) and folded with the owner's focus calls of 2026-11-30 evening (no
# donut handling, the pick by hand dropped, one Focus button with two automatic stages,
# Rough then Fine), the probe extended with each folded rule (plan.md § What was run), and
# US3 re-cut by its measured size: Rough's frame for the page is its own story (US11).
# Every `path:line` here was read at 21d5354a and read again at cff604b0, after 065 and 068
# landed (none moved). Owner decision 4 is answered by those calls, and the other five, with
# every owner approval, by the owner on 2026-12-01 ("all recs"), each with its
# recommendation, which the scenarios are written to. 033 is
# named because the Focus run is 033's aid with a new key and its reading, record
# and judging are 033's; 054 because the field read notes as 054's aid notes and the run's
# pause opens the aid; 041 and 042 for the run's focus part and pause; 051 because Tools
# shows this block for the imaging camera; 058 because the preview block shows other pages'
# frames; 031 for imaging frames, their previews and the lease; 013 for the simulator and the
# live loop; 016 for MCP; 057, 060 and 068 because each last changed a file this spec
# writes (plan.md § Refinement Record).
---

# Feature Specification: One Focus Button Follows a Star

**Feature Branch**: `066-one-focus-button-follows-a-star`

**Created**: 2026-11-30

**Status**: Draft

**Input**: On a field night the imaging camera's focus aid (033) could not start on the
Pleiades or on Saturn: its search needs five stars at the imaging solver's threshold in one
ninth of the frame, and those frames held 7 to 17 stars in all and at most 4 in a ninth, so
every start ended `no_region` ("no tile of the imaging frame had five stars to measure").
From far out of focus the imaging solver finds no star at all in a donut, so the aid gave no
number while the observer turned the focuser, and the observer asked for "a fast one-star
view from donuts down" with a number read from the linear frame. Preview frames (058) taken
on one page did show on another page's Imaging frame, but with no crop, no word that another
page was taking them and no word of what a Take imaging frame costs meanwhile, so the phone
took 26 whole imaging frames, 32 MB each, to focus while another page previewed. The owner
saw the mockups, said of the one-star window "looks great", and chose one Focus button
with two automatic stages: **Rough**, a quick binned frame of the whole sensor beside its
brightest spot close up, judged by eye with no number, and **Fine**, one star followed in
a small window of the sensor with its size read on every frame; Focus moves between them by
itself. The multi-star reading stays as what writes the focus record and what an imaging
run's focus check judges. Focus does not measure donuts: "if its that out of focus the
person should have focused it first anyways" (the owner), so Rough is how the observer
brings rings down to stars. Long term the owner plans a motor focuser (an EAF); nothing here
moves a focuser, but the measure is a library function that needs no page.

## Clarifications

### Session 2026-11-30 (the probe on `main` at 21d5354a)

- Q: Does one star, measured in a window on the frame's own samples, give a number where
  the aid gave none? → A: Yes on every frame of the night that held a star in focus or near
  it (run, plan.md § What was run). On the five `no_region` frames (Pleiades at 1 s, 2 s and
  4 s; Saturn's field) the pick took a compact unsaturated star in the middle of the frame
  and read 14.6 to 16.4 px, where the imaging solver read the whole frame 15.6 to 17.0 px; on
  a 4 s Pleiades frame whose brightest star is saturated it took the next Pleiad. In a
  window, the reading is within 2 % of the whole frame's at the same star and moves less
  than 2 % when the window is moved by up to 47 px.
- Q: Is the one-star number the record's number? → A: No (run). It runs 5 % to 33 % under
  the imaging solver's median of many stars on the same frames (14.8 against 15.6 px on the
  Pleiades; 6.3 against 9.4 px on a 1 s sub; 10.5 against 11.4 px on a 5 s sub), so a
  record of one star would judge the run's checks against the wrong measure. The record
  stays the imaging solver's (owner decision 1).
- Q: Does a tile or the whole frame read the same where both can? → A: Near focus, within a
  few percent: on one 1 s sub of the night the whole sub read 13.6 px over 71 stars and the
  reference's best tile 12.8 px (read from 068's probe, not run here). The run's check on a
  sparse field can therefore read the whole sensor (owner decision 6).
- Q: What did the old aid do that one button would lose? → A: Each control has a new home
  (the owner's choice; § The old Focus block's controls).

### Session 2026-11-30 (cynical review, round 1, folded)

- Q: Are the donuts of a field night picked and measured? → A: No (run): the night's
  far-out donuts were too faint against the sky for any pick or measure. Superseded by the
  owner's calls below: Focus does not measure donuts; Rough shows them.
- Q: Why does one star read under the imaging solver? → A: Two causes, measured (plan.md
  § The gap to the imaging solver). On the same stars the measure reads 0.89 to 0.93 of the
  imaging solver on subs whose stars are 9 to 14 px and 0.98 to 1.06 on frames whose stars
  are 15 to 17 px (the solver reads small stars large on its copy of the frame, each 2 × 2
  cell averaged); and in the solver's own numbers the stars of the middle of the frame read 3
  to 14 % under those of the rest (the 400P's coma). The middle star of the sharp sub reads
  6.6 px against the solver's 9.4 px over the whole sub. The page says the star's size is not
  the record's measure (FR-026).
- Q: When has the focuser passed through focus? → A: As 033 FR-018 says, with a rise on both
  sides: the shown sizes hold, in order, one 20 % or more above the best, a later one within
  10 % of it and a later one 20 % or more above it, and the latest is within 10 % (FR-007).
  A turn from 3 to 6 and back to 3 rises on one side only and marks nothing (run).
- Q: May the focus region change while an imaging run is under way? → A: Never (owner
  decisions 1 and 6): the star window a run's pause opens reads no field when it closes, and
  the run's own check after a resume reads the region kept before (run).

### Session 2026-11-30 evening (the owner's focus calls, and the probe from this text)

- Q: Does Focus handle donuts? → A: No (the owner: "console shouldnt be expected to solve
  with donuts… if its that out of focus the person should have focused it first anyways").
  No pick, measure or scenario is made for a donut; a star larger than the window holds
  three times over is never followed (FR-005, FR-006).
- Q: Does the observer pick the star by hand? → A: Not now: the pick by hand (a tap on a
  whole imaging frame, `at`) is dropped. The owner may bring it back; `Pick another star`
  stays.
- Q: What does Focus show before a star can be measured? → A: One Focus button, two
  automatic stages, and the observer never picks one. **Rough**: binned frames of the whole
  sensor, each beside its brightest spot close up at one picture pixel to one screen pixel,
  judged by eye with no number; the words say to rough-focus on a bright star first and to
  turn the focuser until that spot is as small as the observer can make it. **Fine**: the
  one-star window and its size, as before. One rule moves between them (FR-009).
- Q: What does a star that jumps inside a run do (066-R1-11)? → A: The same rule: a window
  frame whose star lies farther than `FOLLOW_PX` from where it was is a lost frame, and three
  in a row go back to Rough, whose pick takes a star anew (US4-S5, run).

### Session 2026-12-01 (the owner's answers)

The owner answered "all recs" to the seat's messages on decisions 1, 2, 3, 5 and 6 and on
the owner approvals (§ Owner decisions, § Owner approvals).

- Q: Is the spec flipped? → A: Yes. The owner flipped it to `ready` on 2026-12-01 ("Yes to 66 and
  67") and had it started beside 071, which was then building; re-read at `main` 0c55f312
  (071's US1 to US3 merged) at the flip, its citations moved by line only.

- Q: When is the focus record written (decision 1)? → A: (a): the stop's one field read
  writes it, and the field read's reading is `passed` only after a rise on both sides.
- Q: Which star does the pick take (decision 2)? → A: (a): the brightest compact
  unsaturated star in the middle of the frame, then the brightest such star elsewhere.
- Q: Which window and which shown size (decision 3)? → A: (a): one fixed window of 256 px,
  the shown size the middle of the last 5 measured frames.
- Q: Do preview frames on every page belong here (decision 5)? → A: (a): yes, in 066, as
  US10.
- Q: Does the run's check share 068's whole-sub rule (decision 6)? → A: (a): the rule in
  words, not 068's code: a check whose kept region is too sparse reads the whole sensor.
- Q: Are the owner approvals given? → A: Yes, each as § Owner approvals words it.
- Q: Are the pick's size gaps accepted (single drawn stars of flux 4,000,000 at σ 16 and
  σ 30 to 36 are not picked; plan.md § Risks)? → A: Accepted for 066: Rough lasts until
  the star shrinks to a size the pick finds, and a field night checks whether that is felt
  (plan.md § Outside the factory).
- Q: Is US11's number kept, although it builds after US3 and before US4? → A: Accepted:
  US11 keeps its number, so no other story's number changes.

### The old Focus block's controls

| 033's block at 21d5354a | After 066 |
|---|---|
| `Start focus aid` (multi-star, the focus region) | `Focus`: Rough until a star can be measured, then that one star followed (Fine); the multi-star reading runs once at the observer's stop (the field read) and in every check; `POST /api/imaging/focus` `{}`, `find` and `tile` and MCP still start 033's aid |
| `Check focus` | the imaging run's automatic check (041), and MCP's `set_focus_aid` with `check`; the route keeps `check` |
| select `Focus region` (kept, find, nine tiles) | the field read finds the region at the observer's stop unless one is fixed by hand; a tile by hand stays on the route and MCP (`tile`) |
| field `Focus frame time` | kept, beside `Focus` |
| reading, status, best, trend, turning and found lines, history | the focus star's size (px and ″), status, best, pass lines and history; a run started by MCP or the route still shows 033's lines |
| verdict, record and region lines | kept: shown after the field read, as after an aid |
| `Stop focus aid`, `Use the whole sensor`, the status `Focus aid stopped.`, the sparse-field line, alerts | kept |

## Owner decisions

Decision 4 is answered by the owner's calls of 2026-11-30 evening, and the others by the
owner on 2026-12-01 ("all recs"), each with its recommendation (§ Clarifications). Each
keeps its options and its evidence, and the scenarios are written to the answers.
One general rule is behind decisions 1 and 6, decided together: **a focus
reading is the imaging solver's median of five or more stars, read where five stand: the
kept focus region; when none is kept, the best tile a search finds, kept as `found`; when
that region's frame, or every tile, holds too few, the whole sensor, read and judged but
never kept and never noted. The kept region changes only when the observer asks (`find`,
`tile`, or the stop of a Focus run the observer started) or when none is kept; never while an
imaging run is under way; and a stop never searches over a region fixed by hand.** So the
star's own number is shown and judged against nothing, the record and the run's check keep
033's measure, and no rule is added for one star's place, a planet or the coma at the
frame's corners.

1. **When the record is written** (FR-017, FR-018). **Answered by the owner on 2026-12-01:
   (a).** Recommended (a): **at the observer's
   stop, by one field read**: with a region fixed by hand, that tile is read; otherwise one
   whole-sensor frame is searched as 033's aid searches and its best tile kept as `found`;
   the tile is read until its first settled reading (at most nine frames, as a check),
   judged against the record as it stood and noted, `passed` when the star's shown sizes
   passed through focus with a rise on both sides (033 FR-018) or 033's aid reports it; with
   no tile but five stars over the whole frame, that reading is shown (px and stars) and
   nothing is judged, noted or kept; with neither, nothing. A run's pause never reads the
   field (decision 6). 062's `imaging_focus` step then reads the aid's verdict and the
   record's pass as today: done after a field read judged `good` or `slightly_soft` or a
   pass through focus; the first stop on a console with no record is judged `no_record`, so
   the step is done only if the star passed through focus; on a sparse field nothing is
   written and the step stays as the record left it, and a run's check there reads the whole
   sensor and is judged `no_record` until a record exists. Evidence (run): on the simulator
   a stop at focus error 6 keeps the found tile and notes 14.4 px (within 2 % of the truth);
   a turn 6 → 0 → 3 → 0 marks tonight's record passed and 3 → 6 → 3 does not; a sparse field
   shows 15.6 px over 11 stars and writes no `focus.json`; a fixed tile stays fixed.
   Instead: (b) **the whole frame's reading is noted too**: one rule for every read, but
   tile and whole-frame readings would mix in one record and a soft whole frame could start
   a night lenient; (c) **the star's own size is the record**: 0.7 to 1.06 of the imaging
   solver's on the same frames, so every check would judge against the wrong measure;
   (d) **no record from the Focus button**: 062's step and the run's pause would need the
   old aid or MCP to write one; (e) **033's one-sided rule for the star's pass**: a turn
   away and back marks a soft reading passed and hides a sharper one (033 decision 8 chose
   two sides).
2. **The pick rule** (FR-006). **Answered by the owner on 2026-12-01: (a).** Recommended
   (a): **the brightest compact unsaturated star
   in the middle of the frame** (within half of half the shorter side of the centre), then
   the brightest compact unsaturated star elsewhere, then saturated, edge or too-large stars
   last, never followed; a star whose circle crosses the frame or that lies within 32 px of
   its edge is at the edge (nearer, the window cannot hold it within the follow distance),
   and one over `LARGEST_PX` is too large (decision 3).
   Evidence (run): the 400P's coma makes corner stars about twice the on-axis size; on the
   Pleiades frames (a) took Alcyone 200 px from the centre, and the next Pleiad when Alcyone
   saturated; on Saturn's field it took a star, not the planet; on a 5 s M42 sub it took a
   nebula knot, which `Pick another star` leaves. On the simulator a star 21 px from the
   sensor's edge was picked and could not be held in its window until this rule (run).
   Instead: (b) **nearest the centre whatever its brightness**: faint stars with low signal
   near the centre on sparse fields; (c) **the brightest anywhere**: corner stars read twice
   as large.
3. **The window and the median** (FR-004, FR-007). **Answered by the owner on 2026-12-01:
   (a).** Recommended (a): **one square window of
   256 sensor pixels (`WINDOW_PX`), its corner on a whole 64 or at the sensor's far edge, set
   again when the star is more than a quarter side off its centre, so the largest star Fine
   follows is a third of it (`LARGEST_PX`, 85.3 px); the shown size the middle of the last 5
   measured frames.** Evidence (run): the window holds a focused star 30 times over, and a
   drawn star of 84.8 px reads within 3.1 % in it (US1-S2, an independent working); the
   simulated run follows a turn of the focuser within the scenarios' bounds; a middle of 5
   keeps any two frames' jumps out of the shown size, where a middle of 3 lets two such
   frames through, and it lags a turn by two to three frames: a new size shows once three
   of the five hold it (arithmetic; the jitter at a night's seeing is a field night's
   question). Instead: (b) a window three times the shown size, growing to 1024 px: the
   draft's, made for donuts, which Focus no longer measures (decision 4); (c) the median of
   3, as 033's aid: quicker to follow, twice the jitter; (d) one frame, as SharpCap's
   "Average Over ... 1 frame is usually sufficient": no lag, every frame's jump shown.
4. **What a planet, a lost star or a far-out frame does** (FR-006, FR-009, FR-012, FR-013,
   FR-015). **Answered** by the owner's calls of 2026-11-30 evening (§ Clarifications): a
   planet or a glow is never picked (a saturated or extended source is passed over); a
   far-out frame is Rough; a lost star goes back to Rough after three frames, whose pick
   takes a star anew; `Pick another star` picks the next; no pick by hand (the owner may
   bring it back); no `no_star` ending, since Rough waits for a star. Not taken: (b) end at
   the first lost frame; (c) wait for the star without picking again; (e) a ring-shaped or
   local-sky search for donuts.
5. **Preview on every page as its own story** (US10). **Answered by the owner on
   2026-12-01: (a).** Recommended (a): **yes, a page-only
   story after the Focus block's**: the preview block takes the imaging view and shows
   another page's preview frames with their crop and the status that names them, its Stop
   aborts only while the frame in flight is still a preview frame, and the Imaging page says
   beside Take imaging frame what one costs while preview frames run, as the take-frame
   board draws it. Instead: (b) fold it into the Focus block's story (over the size line);
   (c) leave it to the page frame's bar (063); (d) the cost line in the preview block: away
   from the button it warns about.
6. **Whether the run's check shares 068's whole-sub rule** (FR-019, FR-020). **Answered by
   the owner on 2026-12-01: (a).** Recommended (a): **share the rule, not the code: a check
   whose kept region `focus::read` answers held too few stars to measure, or that keeps no
   region and finds no tile of five, reads the whole sensor, as 068's gate reads a sub
   (068 FR-001, landed at cff604b0, specs/068-stack-keeps-solved-subs-and-cores/spec.md),
   judged against the record, its region (if any) kept and nothing noted; no call into
   068's code**, since the two rules live in different files (this one in
   `crates/finder/src/imaging/focus/run.rs`, 068's in
   `crates/finder/src/imaging/stack/service.rs`) and keep in step on their trigger,
   `focus::read`'s too few stars to measure. (Written while 068 was a draft, this option
   also said no `depends_on_landed` 068; 068 has since landed and is there only as the last
   writer of four files this spec writes, plan.md § Refinement Record.) When the whole
   frame too holds too few, the two end as their callers do: the check ends
   `unmeasurable` (033 FR-026; § Edge Cases), where 068's sub has no focus reading and
   stacks as with the gate off. Evidence (run): the probe's check passes every existing
   check and run test unchanged (the tile frame with too few stars is not counted, so 033's
   US8-S1 still reads one reading), and a check with no region on a sparse field reads the
   whole sensor where it ended `no_region`; the near-focus whole-frame and tile readings
   differ by a few percent (read from 068). Instead: (b) **a search first**, keeping a new
   tile mid-run: the stack's gate then reads a region the run chose, which the general rule
   forbids; (c) **today's**: a sparse kept tile, or a sparse field with none, pauses every
   run until the observer goes on anyway.

## Owner approvals

Given by the owner on 2026-12-01 ("all recs"), each as written below. Flipping this spec to
`ready` approves the answer to every owner decision above, and the following, each named in
the FR that makes it.

1. **New public API in `crates/finder`'s library** (FR-001 to FR-015, FR-020): the module
   `finder::imaging::focus::star` with its constants (`WINDOW_PX` and `LARGEST_PX` among
   them), `Plane`, `Candidate`, `Measure`, `Star`, `candidates`, `pick`, `pick_other`,
   `measure_window`, `measure_at`, `window` and `Running`; `FocusAsk::star` and
   `FocusAsk::for_run` (set by the run's focus part only, never by a body); `PickAsk`,
   `ROUGH_BINNING`, `LOST_FRAMES` and `Imaging::focus_pick`; `AidView`'s `stage`,
   `rough_frame`, `star`, `field`, `whole` and `whole_sensor`; `StarView` (its `frame_id`
   among its fields) and `WholeView`. No existing signature changes.
2. **New keys and a route** (FR-008, FR-015, FR-021): `star` on
   `POST /api/imaging/focus`, and `POST /api/imaging/focus/pick`; MCP's `set_focus_aid`
   takes `star`.
3. **Replaced tests** (FR-021, FR-025, FR-027, FR-030): in
   `crates/finder/web/src/components/FocusBlock.test.tsx`, "shows a Focus region after
   Imaging solve, with the standing words, the select, the field and the two buttons",
   "starts the focus aid with the frame time, then refreshes", "starts on %s", "checks focus
   with the frame time and check", "shows a refusal as an alert and calls no refresh" and
   "reads an aid stopped by hand, with the two start buttons" (its `Focus aid stopped.`
   status kept); in `crates/finder/web/src/components/FocusTool.test.tsx`, US4-S4's
   `Start focus aid` (`crates/finder/web/src/components/FocusTool.test.tsx:138`); in
   `crates/finder/web/e2e/tools-focus.spec.ts`, the wait for `Start focus aid`
   (`crates/finder/web/e2e/tools-focus.spec.ts:56`); and in
   `crates/finder/tests/mcp/imaging_focus.rs`, `the_two_focus_tools_are_listed_as_specified`'s
   description and keys. Each replacement is the scenario named in plan.md § Refinement
   Record.
4. **The glossary** (FR-023): **Focus star** and **Field read**; **Focus aid** names the
   focus star; **Focus record**'s pass is a pass through focus on the aid or the focus star.
5. **The README and the console tour** (FR-022, FR-024): `## Focus` and `## Preview frames`
   paragraphs, API rows, and the tour's Focus step.
6. **The page** (FR-025 to FR-036): the Focus block's one button, Rough's view, the star
   view, the preview block's other-page view and its second button, the Imaging page's cost
   line beside Take
   imaging frame and its `<PreviewBlock view={view} />`
   (`crates/finder/web/src/components/ImagingPage.tsx:315`), `DESIGN.md`'s and
   `.impeccable/design.json`'s Focus block, and two list entries in
   `crates/finder/web/playwright.config.ts`.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every Rust scenario runs in
  `cargo nextest run --workspace --all-targets --all-features --locked`, the `test` gate's
  first command. The page's Vitest scenarios run in `npm test`, and the browser scenarios in
  `CI=1 npm run e2e`, later commands of the same gate, in `crates/finder/web`.
- **A drawn frame** is a 16-bit RGGB mosaic of W × H samples of the test's own making, row
  by row: each sample is 400 plus 20.8 times the sum of four draws of a 64-bit linear
  congruential generator, a = 6364136223846793005 and c = 1442695040888963407, its state
  first seed × a + 1 and before each draw state × a + c (both mod 2^64), the draw
  ⌊state / 2^33⌋ / 2^31 − 0.5. A **Gaussian star** of flux F and width σ at (x, y) adds to
  each sample (col, row) within ⌈6σ⌉ + 2 of (⌊x⌋, ⌊y⌋) the mean, over the 5 × 5 points
  (col + (a + 0.5)/5, row + (b + 0.5)/5), of F·exp(−r²/2σ²)/(2πσ²); a **glow** of level L
  and radius r adds L to each sample whose centre (col + 0.5, row + 0.5) lies within r of
  (x, y) (r excluded); samples are rounded and held to 0 to 65528 and written
  little-endian. Its plane is `Plane::new(samples, W, H, 16, Some("RGGB"), 1)`. Sizes and
  places are sensor pixels from the frame's corner.
- **Oracles.** A Gaussian's own half-flux diameter H(σ) = 2·√(2 ln 2)·σ; the largest star
  Fine follows, `LARGEST_PX` = 256/3 = 85.33 px; the simulated imaging
  camera's star at focus error e, H(e) = 2·√(2 ln 2)·√(1.2² + e²): H(0) = 2.826,
  H(1) = 3.678, H(3) = 7.609, H(4) = 9.834, H(6) = 14.409, H(45) = 106.0; the drawn frames' places and
  fluxes; the scripted solvers' stated measures; and the words of these scenarios. No
  expected value comes from the code under test.
- **The star rig** is a simulator on `crate::support::live::DB` with `Site::default()` and
  a `VirtualClock` from `crate::support::live::START`, pushed to altitude 40° and azimuth
  0°, served by a `SimNode` with the token `test-token` and a 500 ms frame interval over an
  in-memory duplex, as `crates/finder/tests/console/imaging_align.rs` reaches its node; a
  `Session` paired with it; and `AppState::shared` with that session, the simulator's
  clock, the link, `with_live()`, `with_imaging(root)` and an imaging solver: the simulated
  solver unless the scenario names **the sparse solver**, whose `measure` answers 3 stars
  of 3.0 px for a region or a frame narrower than 1236 px and 11 stars of 15.6 px
  otherwise. The simulated imaging camera is 1236 × 822, RGGB, binning 1 or 2. Tests run
  under `#[tokio::test(start_paused = true)]`; every state awaited is read every 100 ms and
  comes within 300 s of paused time. **Held 5** means `focus.aid.star.held` reads 5.
- **The run rig** is 041's own-parts rig, as `crates/finder/tests/console/imaging_run_focus.rs`
  builds it: the star rig's simulator at focus error 0 with the site (lat 40°, lon −75°), a
  session with a state file, `with_focal_length_mm(1800.0)`, the simulated solver with 2 %
  measure noise (seed 7), and a script for the run whose camera and focus parts are the
  console's (`console::camera`, `console::focus`).
- **The page rig** is the component rendered by Testing Library with `fetch` stubbed to
  answer the views the test writes; **the simulated console** is the simulate project's
  server of `crates/finder/web/playwright.config.ts`, the release `finder` with
  `--simulate`.

### User Story 1 - The focus star is measured alone in its window (Priority: P1)

As the observer, I need one star's size read from the frame's own linear samples in a small
window of the sensor, from a focused point to the largest star the window holds.

**Why this priority**: Everything else follows this number.

**Independent Test**: `crates/finder/tests/console/imaging_focus_star.rs`, new; during
development `cargo nextest run -p finder --locked --test console -E 'test(imaging_focus_star::)'`.

**Acceptance Scenarios**:

1. **Given** drawn frames of 256 × 256, seed 7, each holding one Gaussian star of flux
   400,000 at σ 1.5 at (128.3, 127.6), σ 2.0 at (126.7, 129.1), σ 2.5 at (131.0, 124.5),
   σ 4.0 at (120.5, 133.2) and σ 8.0 at (128.0, 128.0), **When** a committed test calls
   `measure_window` on each with H(σ) expected, **Then** it asserts that each answers
   `Star::Measured` with `px` within 15 %, 10 %, 6 %, 6 % and 6 % of H(σ), its centre
   (`x`, `y`) within 0.5 px of the star's, and `saturated` false.
2. **Given** a drawn frame of 256 × 256, seed 11, with a Gaussian star of flux 4,000,000
   and σ 36 at (130.5, 125.5), H(36) = 84.77 px, just under `LARGEST_PX`, **When** a
   committed test calls `measure_window` on it expecting H(36), **Then** it asserts that it
   answers `Star::Measured` with `px` within 5 % of H(36).
3. **Given** two drawn frames of 256 × 256, seed 3, one with a Gaussian star of flux
   300,000 and σ 2.5 at (128, 128) and one with it at (188, 83), **When** a committed test
   calls `measure_window` on each expecting H(2.5), **Then** it asserts that the second's
   `px` is within 2 % of the first's and its centre within 0.5 px of (188, 83).
4. **Given** a drawn frame of 256 × 256, seed 5, with a Gaussian star of flux 40,000,000
   and σ 2.0 at (128, 128), and the same frame with no star, **When** a committed test calls
   `measure_window` on each, expecting H(2.0) and 10, **Then** it asserts that the first is
   `Star::Measured` with `saturated` true and the second is `Star::Lost`.
5. **Given** the places (2472.5, 1442.3) and (20, 3280) on a 4944 × 3284 sensor, and
   (500, 300) and (1230, 815) on a 1236 × 822 sensor, **When** a committed test calls
   `window` at each, **Then** it asserts the windows (2368, 1344, 256, 256),
   (0, 3028, 256, 256), (384, 192, 256, 256) and (980, 566, 256, 256).
6. **Given** a drawn frame of 256 × 256, seed 21, with a Gaussian star of flux 600,000 and
   σ 3.0 at (140.2, 118.7), **When** a committed test calls `measure_window` on it expecting
   15, 8 and 30, **Then** it asserts that the reading expecting 15 is within 6 % of H(3.0)
   and that each other reading's `px` is within 2 % of it.

### User Story 2 - The focus star is picked from a whole frame, and its shown size is the middle of five (Priority: P1)

As the observer, I need the console to choose a good star by itself, near the middle of the
frame and never a saturated one or a planet, and to show a size that seeing does not make
jump and that says when I have passed through focus.

**Why this priority**: The run cannot start without a star, and a raw single-frame size
jumps with the seeing.

**Independent Test**: the same file, `crates/finder/tests/console/imaging_focus_star.rs`.

**Acceptance Scenarios**:

1. **Given** a drawn frame of 1200 × 800, seed 9, with Gaussian stars of σ 2.5 and flux
   200,000 at (600, 300), 400,000 at (700, 450), 2,000,000 at (150, 150), 900,000 at
   (4, 600) and 1,500,000 at (1180, 400), and one of σ 2.0 and flux 60,000,000 at (560, 420),
   **When** a committed test calls `candidates` and `pick`, **Then** it asserts that the
   pick lies within 1 px of (700, 450) with `px` within 8 % of H(2.5); that the second
   candidate lies within 1 px of (600, 300) and the third within 1 px of (150, 150); and that
   every later candidate is `saturated` or `edge`.
2. **Given** drawn frames of 1200 × 800, seed 13, each with one Gaussian star of flux
   4,000,000 at (600, 400), of σ 40 (H(40) = 94.19, over `LARGEST_PX`) and of σ 28
   (H(28) = 65.94), and a drawn frame of 800 × 600, seed 17, with nothing on it, **When** a
   committed test calls `candidates` and `pick` on each, **Then** it asserts that the first
   frame's candidates hold a star within 2 px of (600, 400) with `px` above 85.33 and that
   its pick is `None`; that the second's pick lies within 2 px of (600, 400) with `px`
   within 8 % of H(28); and that the third's pick is `None`.
3. **Given** a new `Running`, **When** a committed test pushes measured stars of 20, 18,
   30, 16, 15 and 14 px and then a lost one, **Then** it asserts that the shown sizes after
   the first six are 20, 19, 20, 19, 18 and 16; that after the lost one the shown size is 16,
   the history ends 16 then nothing, and `best`, `held`, `passed` and `frames` read 16, 5,
   false and 7.
4. **Given** a new `Running`, **When** a committed test pushes five measured stars of 16 px,
   a lost one, three of 20, three of 16, three of 20 and three of 16, **Then** it asserts
   that after the first three of 20 the shown size is 20 and `passed` is true; that after the
   next three of 16 the shown size is 16 and `found` is false (a rise on one side only); and
   that after the last six `found` is true, `best` 16 and `frames` 18.
5. **Given** a drawn frame of 1200 × 800, seed 9, with a Gaussian star of σ 2.5 and flux
   400,000 at (600, 580) and a glow of level 80 and radius 50 at (600, 400) (brighter than
   the star, its own half-flux diameter 70.7 px, under `LARGEST_PX`), **When** a committed
   test calls `pick`, **Then** it asserts that the pick lies within 1 px of (600, 580).

### User Story 3 - Focus starts rough and follows one star in a window (Priority: P1)

As the observer, I press Focus: the console takes quick binned frames of the whole sensor
until its pick finds a star it can measure (Rough), then sets a window round that star at
the smallest binning, measures every window frame and shows the size as I turn the
focuser (Fine).

**Why this priority**: This is the owner's one button.

**Independent Test**: `crates/finder/tests/console/imaging_focus_star_run.rs`, new; during
development `cargo nextest run -p finder --locked --test console -E 'test(imaging_focus_star_run)'`.

**Acceptance Scenarios**:

1. **Given** the star rig ready with the focuser at 3, **When** a committed test sends
   `POST /api/imaging/focus` `{"star": true}`, awaits held 5, turns the focuser to 6 and
   awaits a shown size within 8 % of H(6), **Then** it asserts that the start answers 200;
   that at held 5 `focus.aid.stage` is `fine`, `focus.aid.star.px` is within 8 % of H(3),
   its `window.width` 256, its `frame_id` a number, `settings.roi` equal to that window,
   `settings.binning` 1, the view's `frame.purpose` `focus` and `picks` 1; and that after
   the turn `best_px` is below H(4) and `passed` is true.
2. **Given** the star rig ready, **When** a committed test sends `POST /api/imaging/focus`
   `{"star": true, "find": true}` and `{"star": true, "check": true}`, **Then** it asserts
   that each answers 400 with the `error` `give star alone, without find, tile or check`.
3. **Given** the star rig ready with `Simulator::set_light_path`'s `cover` true, **When** a
   committed test sends `POST /api/imaging/focus` `{"star": true}`, awaits `readings` 3,
   then sets `cover` false and awaits held 1, **Then** it asserts that at `readings` 3 the
   aid is not `ended`, its `stage` is `rough` with no `star`, `settings.binning` is 2 and
   `settings.roi.width` 1236; and that at held 1 its `stage` is `fine` and `picks` 1.

### User Story 4 - Back to Rough when the star is lost, and another star when asked (Priority: P1)

As the observer, I want Focus to go back to Rough by itself when its star is lost, grows too
large, or jumps away, and to take another star when this one is poor.

**Why this priority**: No star stays measurable through a whole session (owner decision 4).

**Independent Test**: the two files above.

**Acceptance Scenarios**:

1. **Given** US2-S1's frame, **When** a committed test calls `pick_other` with (700, 450)
   picked before and with (700, 450), (600, 300) and (150, 150) picked before, **Then** it
   asserts the stars within 1 px of (150, 150) and (700, 450).
2. **Given** the star rig ready with no focus run, **When** a committed test sends
   `POST /api/imaging/focus/pick` `{}`, the same with `{"at": {"x": 600, "y": 400}}`, and
   `POST /api/imaging/focus` `{"star": true, "at": {"x": 600, "y": 400}}`, **Then** it
   asserts that the first answers 409 with `no focus star is being followed`, and that the
   other two each answer 400 with an `error` that names the unknown field `at`.
3. **Given** the star rig following a star at held 5 at its place P, **When** a committed
   test sends `POST /api/imaging/focus/pick` `{}` and awaits `picks` 2 with `held` 1,
   **Then** it asserts that the pick answers 200, and that the star at `picks` 2 lies at
   least 256 px from P and `readings` is above what it was at P.
4. **Given** the star rig following a star at held 5 with the focuser at 3, **When** a
   committed test turns the focuser to 45 (H(45) = 106.0, over `LARGEST_PX`), reads
   `star.lost` in every view until `stage` reads `rough` with a `rough_frame`, then sends
   `POST /api/imaging/focus/pick` `{}` and `DELETE /api/imaging/focus`, **Then** it asserts
   that the largest `star.lost` read was 2 (the star is not shown once Rough); that in
   Rough the aid has not ended, `settings.binning` is 2 and `settings.roi.width` 1236; that
   the pick answers 409 with `no focus star is being followed`; and that the stop answers
   200 with `ended_reason` `stopped`, no `field`, `settings.roi.width` 1236 and
   `settings.binning` as it was before the run.
5. **Given** the star rig following a star at held 5 with the focuser at 3, at its place P,
   and a push's shift D, the place on the frame after the push of the sky at the frame's
   centre before it, less that centre, worked from the simulator's own
   `Simulator::imaging_truth` before and after (a gnomonic projection at its
   `up_east_of_north_deg` and `arcsec_per_px`), **When** a committed test calls
   `Simulator::push_by(-0.06, 0)` (D1), awaits the window's move, awaits three more window
   frames by `frame_id`, calls `push_by(0, -0.22)` (D2) and awaits `picks` 2 with `held` 1,
   **Then** it asserts that |D1| lies between 64 and 96 px (a quarter of `WINDOW_PX` and
   `FOLLOW_PX`; 74.6 px) and |D2| is over 256 px (362.6 px); that after the first push
   `picks` is 1, the window has moved and the star lies within 16 px of P + D1; and that
   after the second `stage` read `rough` before `picks` 2, and is `fine` at `picks` 2.

### User Story 5 - A stop reads the field once (Priority: P1)

As the observer, when I stop focusing I want the focus record written the way the run's
check reads it, and a region I fixed by hand kept.

**Why this priority**: Without it the one button would leave 062's step and every run's
check without a record.

**Independent Test**: `crates/finder/tests/console/imaging_focus_star_run.rs`.

**Acceptance Scenarios**:

1. **Given** the star rig following a star at held 5 with the focuser at 6, **When** a
   committed test sends `DELETE /api/imaging/focus`, **Then** it asserts that it answers 200
   with `focus.aid.ended_reason` `done`, `field` true, no `star`, `verdict` `no_record`, the
   region's `source` `found`, tonight's record within 2 % of H(6) and `settings.roi.width`
   1236.
2. **Given** a star rig following a star at held 5 with the focuser at 3, and a second at
   6, **When** a committed test turns the first's focuser to 6 until `star.passed`, back to
   3 until the shown size is within 8 % of H(3), and the second's to 0 until the shown size
   is below H(1), to 3 until `star.passed` and to 0 until `star.found`, and sends
   `DELETE /api/imaging/focus` to each, **Then** it asserts that the first's `star.found`
   was false, its record within 2 % of H(3) and `focus.json`'s `record.tonight.passed` not
   true; and that the second's record is within 2 % of H(0) and `passed` is true.
3. **Given** the star rig with the sparse solver following a star at held 5, **When** a
   committed test sends `DELETE /api/imaging/focus`, **Then** it asserts that the aid ended
   `done` with `whole` `{"px": 15.6, "stars": 11}`, no `verdict`, no `record`, no `region`,
   and no `focus.json` in the imaging folder.
4. **Given** the star rig with the focuser at 6, its focus aid started on `tile`
   `{"col": 1, "row": 1}` until tonight's record exists and then stopped, and the focuser
   turned to 3, **When** a committed test starts a star run, awaits held 5 and sends
   `DELETE /api/imaging/focus`, **Then** it asserts that the aid ended `done` with `field`
   true and `verdict` `good`, the region's `source` still `fixed` at col 1, row 1, and
   tonight's record within 2 % of H(3).

### User Story 6 - A check reads where five stars stand, and a run's pause changes no region (Priority: P1)

As the observer, I want a run on a sparse field not to pause for a region it cannot count,
and a run's focus pause to follow a star without changing the region its stack reads.

**Why this priority**: The night's sparse fields paused every run, and a region chosen
mid-run would change what the stack's gate reads.

**Independent Test**: `crates/finder/tests/console/imaging_focus_star_run.rs`.

**Acceptance Scenarios**:

1. **Given** the star rig with the sparse solver, its focus aid started on `tile`
   `{"col": 1, "row": 1}` until its last frame reads 3 stars and then stopped, **When** a
   committed test sends `POST /api/imaging/focus` `{"check": true}` and awaits its end,
   **Then** it asserts that the check ended `done` with `whole_sensor` true, `readings` 3,
   `median.value` 15.6, `verdict` `no_record`, the region's `source` still `fixed`, no
   `record`, and `settings.roi.width` 1236.
2. **Given** the star rig with the sparse solver and no region kept, **When** a committed
   test sends `POST /api/imaging/focus` `{"check": true}` and awaits its end, **Then** it
   asserts that the check ended `done` with `whole_sensor` true, `readings` 3,
   `median.value` 15.6, `verdict` `no_record`, no `region`, and `settings.roi.width` 1236.
3. **Given** the run rig with a record and a `found` region noted at focus error 0 by
   `POST /api/imaging/focus` `{}`, and the focuser then turned until a check judges
   `clearly_out`, **When** a committed test starts the run, awaits `focus_pause` with held 5,
   turns the focuser to 0 and resumes with `anyway` false, **Then** it asserts that while
   paused `focus.aid.star.picks` is 1 and `settings.roi.width` 256, and that at `stacking`
   `run.focus.verdict` is `good`, the aid's `check` is true with no `field`, and
   `focus.json`'s `region` equals the region before the run, its `frame_id` and `at`
   included.

### User Story 7 - MCP, the README and the tour carry the focus star (Priority: P2)

As an MCP client or a reader of the README or the console tour, I need the focus star's key
and words where the focus aid's are.

**Why this priority**: The routes work without them; they are how an agent and a reader
find the one button's behaviour.

**Independent Test**: `crates/finder/tests/mcp/imaging_focus_star.rs`, new, and the
replaced listing test in `crates/finder/tests/mcp/imaging_focus.rs`.

**Acceptance Scenarios**:

1. **Given** the MCP app over a bare console, **When** a committed test lists the tools,
   **Then** it asserts that `set_focus_aid`'s description is exactly
   `Start or stop the focus aid, as POST and DELETE /api/imaging/focus do. With star true it follows one focus star in a window and reads the field once when stopped. With check true it takes a focus check, waits until it ends and returns its verdict against the focus record.`
   and that its input keys, sorted, are `check`, `exposure_ms`, `find`, `on`, `star` and
   `tile`, with `on` alone required.
2. **Given** the star rig served with `/mcp`, **When** a committed test calls
   `set_focus_aid` with `{"on": true, "star": true}`, awaits held 5 through
   `get_focus_reading`, and calls `set_focus_aid` with `{"on": false}`, **Then** it asserts
   that the first answers the focus view with `aid.state` `starting` and no `aid.star`, the
   reading carries `aid.star.held` 5, and the last answers `aid.ended_reason` `done` with
   `field` true.
3. **Given** the finder README, `GLOSSARY.md` and `docs/console-tour.md`, **When** a
   committed test reads them with their white space joined, **Then** it asserts that the
   README holds `The Focus button follows one focus star`, `POST /api/imaging/focus/pick`,
   `the field read` and `Preview frames taken on one page show on every page`; that the
   glossary holds the headings `**Focus star**:` and `**Field read**:` and the words
   `a pass through focus on the focus aid or the focus star`; and that the tour holds
   `**Focus** follows one star` and neither `**Start focus aid**` nor `**Check focus**`.

### User Story 8 - The Focus block's one button follows the star (Priority: P2)

As the observer at the telescope with a phone, I press Focus, watch the star's size in
pixels and arcseconds, its best and whether I have passed focus, pick another star if this
one is poor, and press Stop to read the field.

**Why this priority**: The routes work without the page; the page is how the owner focuses.

**Independent Test**: `crates/finder/web/src/components/FocusBlock.test.tsx` (its replaced
tests and new ones) under `npm test`.

**Acceptance Scenarios**:

1. **Given** the page rig with `ImagingPage` over a ready view with `focus` and no aid,
   **When** a committed test renders it, **Then** it asserts that the region `Focus` follows
   the region `Imaging solve` and holds 033's standing words, the field `Focus frame time`
   reading `1000` and the button `Focus`, and no select `Focus region`, no button
   `Start focus aid`, `Check focus` or `Stop focus aid`, no status and no alert.
2. **Given** the page rig with `FocusBlock` over that view, `fetch` answering the view and
   then, in a second render, a 409 `{"error": "this console has no imaging solver"}`,
   **When** a committed test presses `Focus`, sets `Focus frame time` to `2000` and presses
   it again, then presses it in the second render, **Then** it asserts the requests
   `POST /api/imaging/focus` with `Content-Type: application/json` and the bodies
   `{"exposure_ms":1000,"star":true}` and `{"exposure_ms":2000,"star":true}`, each followed
   by a refresh, and that the refusal shows as the alert
   `this console has no imaging solver` with no refresh.
3. **Given** the page rig with `FocusBlock` over a running aid with `stage` `fine` whose
   `star` has `window` 256 × 256 at (576, 256), `px` 7.91, `held` 5, `best_px` 7.85,
   `passed` false, `found` false, `saturated` false, `lost` 0, `picks` 1 and a history of 12
   sizes, and the view's `unit` `arcsec` with `arcsec_per_px` 0.55, **When** a committed test
   renders it, **Then** it asserts that the region shows `7.91 px` and `4.35″`, the status
   `The focus star · middle of the last 5 frames · window 256 × 256 px`,
   `Best so far 7.85 px`, the line
   `Measured on the frame's own samples, not the focus record's measure.`, the image
   `Sizes of the focus star over the last 12 frames` with 12 bars, and the buttons
   `Pick another star` and `Stop focus aid`, and no button `Focus`; and that pressing
   `Pick another star` sends `POST /api/imaging/focus/pick` with
   `Content-Type: application/json` and `{}`, followed by a refresh.
4. **Given** the page rig with `FocusBlock` over aids ended `done` with `field` true and a
   `verdict`, ended `done` with `whole` `{"px": 15.6, "stars": 11}`, and ended `stopped`,
   **When** a committed test renders each, **Then** it asserts the status
   `Focusing ended: the field was read once.` with 033's verdict line; the line
   `Whole frame: 15.60 px over 11 stars. No ninth of the frame had five stars, so no focus region or record was kept.`;
   and the status `Focus aid stopped.`; each with the button `Focus`.

### User Story 9 - The Focus block shows Rough and the star's states, in a browser and in the design words (Priority: P2)

As the observer, I want Rough's whole frame and its brightest spot close up while no star can
be measured, the star's window picture and its states while one is followed, proven in a
browser by day and by night, and the design notes to describe the block as it now is.

**Why this priority**: The block's one button works without them; they show the observer
what to do before a star can be measured and keep the block in a phone's width, in night
red, and described.

**Independent Test**: `crates/finder/web/src/components/FocusBlock.test.tsx` (new tests)
under `npm test`, and `crates/finder/web/e2e/imaging-focus-star.spec.ts`, new, under
`CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the page rig with `FocusBlock` over a running aid with `stage` `rough` and
   `rough_frame` 31, and over one with `stage` `rough` and no `rough_frame`, **When** a
   committed test renders each, **Then** it asserts for the first the status
   `Rough focus: no star is small enough to measure yet.` and no other status, the image
   `The whole imaging frame 31, binned` with `src` `/api/imaging/frames/31/preview.jpg`, the
   image `The brightest spot of imaging frame 31, close up` with `src`
   `/api/imaging/frames/31/crop.jpg`, each image drawn as a `photo`, the line
   `Rough-focus on a bright star first: turn the focuser until the brightest spot is as small as you can make it. Focus moves on to the focus star's size by itself.`,
   the button `Stop focus aid`, and no size in px and no button `Pick another star`; and for
   the second the status `Picking the focus star on a whole imaging frame` and no other
   status, and no image of the whole frame.
2. **Given** the page rig with `FocusBlock` over running aids with `stage` `fine` whose
   star has `held` 3; has `passed` true; has `found` true; has `saturated` true; has `lost`
   2; and has `frame_id` 12, the view's own frame being window frame 13 `exposing` with no
   `preview`; and over one whose `field` is true with no star, **When** a committed test
   renders each, **Then** it asserts these texts exactly:
   `The focus star · middle of the last 3 of 5 frames · window 256 × 256 px`,
   `Rising again: you have passed the lowest. Come back to 7.85 px.`,
   `Passed through focus and came back to the best so far.`,
   `The focus star is saturated: lower the gain or the Focus frame time, or pick another star.`,
   `The focus star is lost: 2 frames without it. After 3 Focus goes back to rough focus.`,
   the image `The focus star's window, imaging frame 12` with `src`
   `/api/imaging/frames/12/preview.jpg`, drawn as a `photo`, and
   `Reading the field: the focus region and the focus record`.
3. **Given** the simulated console in a 412 by 915 viewport, day mode, **When** a committed
   Playwright test opens `/imaging`, presses `Focus` in the region `Focus` within 15 s,
   takes a full-page screenshot once the region shows a size in px with two decimals, turns
   night mode on with the switch `Night mode: red and black`, takes another, presses
   `Stop focus aid`, and in its `finally` sends `DELETE /api/imaging/focus`, **Then** it
   asserts that within 30 s of the press the region shows the status beginning
   `The focus star ·` and the image `The focus star's window, imaging frame` followed by a
   number; that the document's `scrollWidth` is at most 412 by day and by night; that the
   day screenshot holds more than 10,000 pixels off night red and the night one none,
   counted as `crates/finder/web/e2e/tools.spec.ts` counts them; and that `Focus` shows in
   the region again within 60 s of the stop.
4. **Given** `DESIGN.md` and `.impeccable/design.json`, **When** a committed test in the
   same file reads them with their white space joined, **Then** it asserts that `DESIGN.md`
   holds `The Focus block has one button, Focus, which follows one focus star` and no
   `Start focus aid`, and that the design file's Focus block entry holds `one button`,
   `Rough` and `the focus star`.

### User Story 10 - Preview frames show on every page, and Take frame says its cost (Priority: P3)

As the observer with two pages open, I see on the phone the preview frames the other page
takes, named as another page's, can stop them from either, and see beside Take imaging frame
what one would cost while they run.

**Why this priority**: The night's 26 whole frames came from not knowing the other page's
previews were running; the console works without it.

**Independent Test**: `crates/finder/web/src/components/PreviewBlock.test.tsx` and
`crates/finder/web/src/components/ImagingPage.test.tsx` (new tests) under `npm test`, and a
new test in `crates/finder/web/e2e/imaging-preview.spec.ts` under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the page rig with `PreviewBlock view={view}` whose `frame` is a `preview`
   frame, id 142, `shown`, with `crop` `/api/imaging/frames/142/crop.jpg`, that the block
   did not ask for, and `fetch` answering `GET /api/imaging` with a view whose frame is a
   `preview` frame id 143 `exposing`, **When** a committed test renders it and presses
   `Stop preview frames`, **Then** it asserts the status
   `Preview frames from another page · frame 142 · not saved`, the image
   `Crop of preview frame 142 around its brightest part` with that `src`, the button
   `Start preview frames` beside `Stop preview frames`, and the requests
   `GET /api/imaging` and then `POST /api/imaging/abort` with no body.
2. **Given** that block and `fetch` answering `GET /api/imaging` with a view whose frame is
   a `focus` frame `exposing`, **When** a committed test presses `Stop preview frames`,
   **Then** it asserts the request `GET /api/imaging`, no `POST /api/imaging/abort`, and the
   line `Those preview frames have ended.`
3. **Given** the page rig with `PreviewBlock view={view}` whose `frame` is an imaging frame
   of purpose `frame`, and then a `preview` frame that the block asked for itself, **When** a
   committed test renders the first and then starts the block's own preview frames over the
   second, **Then** it asserts that the first shows no status and no crop, and that the
   second shows 058's status `Preview frame 142 · not saved` (the frame's own id).
4. **Given** the page rig with `ImagingPage` over views whose `frame` is a `preview` frame
   with `settings.roi` 4944 × 3284 at binning 1, the same at binning 2, and a frame of
   purpose `frame`, **When** a committed test renders each, **Then** it asserts beside the
   button `Take imaging frame` the line
   `Take imaging frame saves the whole frame each time: about 32 MB.`, then
   `Take imaging frame saves the whole frame each time: about 8 MB.`, and then no such line.
5. **Given** the simulated console and two pages of one browser context, the second in a
   412 by 915 viewport, **When** a committed Playwright test presses
   `Start preview frames` on the first page's `/imaging`, opens `/imaging` on the second,
   and then presses `Stop preview frames` on the first, **Then** it asserts that within 15 s
   the second page's region `Preview frames` shows the status beginning
   `Preview frames from another page ·` and the image beginning `Crop of preview frame`,
   that its `scrollWidth` is at most 412, and that within 15 s of the stop the second page
   shows no such status.

### User Story 11 - Rough keeps its last frame and that frame's close-up for the page (Priority: P2)

As the observer while Focus is Rough, I need the console to keep the last whole frame on
which no star could be measured and that frame's brightest spot close up, so the page can
show both while I turn the focuser.

**Why this priority**: Focus runs Rough then Fine without it; it is what the page shows in
Rough (US9-S1). It merges after US3 and before US4 (§ Work Graph), and is numbered last so
that no other story's number changes.

**Independent Test**: `crates/finder/tests/console/imaging_focus_star_run.rs`.

**Acceptance Scenarios**:

1. **Given** the star rig ready with `Simulator::set_light_path`'s `cover` true, **When** a
   committed test sends `POST /api/imaging/focus` `{"star": true}`, awaits `readings` 3,
   then sets `cover` false and awaits held 1, **Then** it asserts that at `readings` 3 the
   aid's `rough_frame` N answers `GET /api/imaging/frames/N/crop.jpg` with 200 and
   `image/jpeg`, and that at held 1 the aid has no `rough_frame`.

### Edge Cases

- **No star can be measured** (the cover on, clouds, a frame too short, rings far out of
  focus): Focus stays Rough, showing each binned whole frame and its brightest spot close up,
  with words that say to rough-focus on a bright star first; it never ends by itself.
- **The star is lost** (a cloud, the telescope moved or pushed, the star turned past
  `LARGEST_PX`): three window frames in a row without it go back to Rough, whose next frame
  picks again.
- **A saturated star** is never picked and, when it saturates in the window as focus
  tightens, is flagged; the page says to lower the gain or the frame time or pick another.
- **A planet** is extended or saturated, so it is passed over; a star of its field is
  followed.
- **A nebula knot** can be picked on a bright nebula (a 5 s M42 sub did); `Pick another
  star` leaves it, and a knot is never the focus region (the record stays
  the imaging solver's median).
- **A star at the edge** (its circle crosses the frame, or it lies within 32 px of it) is
  an edge candidate, never followed.
- **Stop while the window frame is exposing**: the frame is aborted and the field read
  begins; a second stop ends the field read `stopped`. **A stop in Rough** ends the run
  `stopped` with no field read.
- **A stop over a region fixed by hand whose frame holds too few stars**: the field read
  ends at its first unmeasurable frame, as a check does; nothing is noted and the region
  stays fixed.
- **The run's pause** opens the star window; every way out of the pause (a resume either
  way, the run's stop, the mount's ending, the pause's limit) closes it with no field read,
  so the run's stop, the mount's ending and the limit wait for no extra frame; after a
  resume with `anyway` false the run's own check reads the kept region (041 FR-027).
- **`DELETE /api/imaging/focus` and MCP's `on` false** wait for the field read (a search
  frame and at most nine tile frames) before they answer.
- **A field read far out** (only far-out tiles): nothing is shown, judged, noted or kept.
- **A check on a sparse field** with too few stars even over the whole sensor: the check
  ends `unmeasurable` as before.
- **Another page's preview between frames**: `Stop preview frames` there finds no preview
  in flight, aborts nothing and says the frames have ended.

## Requirements *(mandatory)*

### Functional Requirements

This spec changes these requirements; each is quoted in part, and the rest stands:

- 033 FR-018 (`specs/033-focus-reading-and-aid/spec.md:2100`): "`found` SHALL be true when
  the latest settled reading is within 10% of the best and those readings hold, in order,
  one 20% or more above the best, a later one within 10% of it and a later one 20% or more
  above it". FR-007 applies it, unchanged, to the focus star's shown sizes, and FR-018 notes
  a field read's reading `passed` when either says it.
- 033 FR-011 (`specs/033-focus-reading-and-aid/spec.md:2069`) and 054 FR-006: `Kept::note`
  "SHALL take a settled reading and whether the aid reports `found` at it". The field read
  passes the star's `found` too (FR-018).
- 033 FR-020 (`specs/033-focus-reading-and-aid/spec.md:2107`): "`POST /api/imaging/focus`
  SHALL accept a JSON body with any of `find` (true or false), `tile` (`{col, row}`, each 0,
  1 or 2) and `exposure_ms`". FR-008 adds `star` and its refusal right after 033's
  `give find or tile, not both`.
- 033 FR-021 and FR-022 (`specs/033-focus-reading-and-aid/spec.md:2122`, `:2130`): the aid
  "SHALL ... choose the focus region" and "With neither it SHALL end with `no_region`". A
  star run chooses no region until its field read (FR-017), which never ends `no_region`; a
  check that finds no tile of five reads the whole sensor (FR-019).
- 033 FR-025 (`specs/033-focus-reading-and-aid/spec.md:2143`) and 054 FR-010: "Each settled
  reading SHALL then be noted in the focus record (FR-011), with the aid's `found` of that
  moment". A star run's window frames note nothing; its field read notes as FR-017 and
  FR-018 say.
- 033 FR-026 (`specs/033-focus-reading-and-aid/spec.md:2149`): a check SHALL end "at its
  first unmeasurable frame, with that frame's verdict". FR-019 makes a kept region's frame
  with too few stars no reading of the check.
- 033 FR-028 and FR-029: `DELETE /api/imaging/focus` waits "until the aid has ended"; a star
  run the observer started ends after its field read. FR-010 adds to the focus view.
- 033 FR-031, FR-032 and FR-034 (`specs/033-focus-reading-and-aid/spec.md:2191`): "while no
  aid runs, a select `Focus region`, a field `Focus frame time` and the buttons `Start focus
  aid` and `Check focus`". FR-025 replaces the select and the two buttons with `Focus`.
- 033 FR-036 and FR-038: `set_focus_aid` takes "the keys of FR-020 and FR-026" and
  `crates/finder/src/lib.rs` lists the routes. FR-021 adds `star`; FR-011 and FR-016 add
  `star` and the pick route to the list.
- 041 FR-026 and FR-029 (`specs/041-imaging-run-on-the-rig/spec.md:975`, `:1000`): the run
  SHALL "open the focus aid through the focus part" and the focus part "SHALL open and close
  033's focus aid". FR-020 opens a star run, and its closing reads no field.
- 051 FR-015 (`specs/051-tools-page-focuses-either-camera/spec.md:868`): Tools "SHALL render
  033's `FocusBlock` unchanged". It renders this spec's block (FR-030).
- 058 FR-012 and FR-016 (`specs/058-preview-frames-save-nothing/spec.md:901`, `:938`): the
  Imaging page "gains one import and one line". FR-033 gives that line the view, and FR-034
  adds the cost line beside Take imaging frame.

**The measure** (US1):

- **FR-001**: `crates/finder/src/imaging/focus.rs` SHALL declare `pub mod star;`, a module
  of no clock, camera, file or `async`. `Plane::new(samples, width, height, bits, bayer,
  binning)` SHALL read little-endian 16-bit samples (8-bit when `bits` is 8), row by row,
  into cells: a mosaic that `bayer` names (RGGB, BGGR, GRBG or GBRG) in whole 2 × 2 cells
  (⌊width/2⌋ × ⌊height/2⌋), each the sum of its four samples, and a mono frame one sample a
  cell; a cell SHALL be saturated when any of its samples is at or above `SATURATED_SHARE`
  (0.98) of 2^bits − 1; `cell_px` SHALL be the sensor pixels a cell spans (2 or 1, times
  the binning). Cell (i, j) has its centre at (i + 0.5, j + 0.5) cells; a place in sensor
  pixels is a place in cells times `cell_px`. The **level** of some values SHALL be
  (m, s): m the value of rank ⌊n/2⌋ (counted from 0) in ascending order, s the larger of 1
  and 1.4826 times the value of rank ⌊n/2⌋ of their distances from m; (0, 1) for none.
- **FR-002**: `measure_window(plane, expect) -> Star` SHALL measure the star of a window
  frame last seen `expect` sensor pixels across, in cells: the window's centre c0 = (w/2,
  h/2) and its inner radius R = `INNER_SHARE` (0.75) × min(w/2, h/2); the background b and
  the noise σ the level of the cells whose centre lies farther than R from c0; e = expect /
  `cell_px`, the box side k = round(e) held to 1 to min(w, h), the reach = min(max(
  `FOLLOW_PX` (96) / `cell_px`, 1.5·e), R); the start, the centre of the k × k box of cells
  less b with the largest sum among those whose centre lies within the reach of c0 (the
  first in row order of equal sums); and then the **circle iteration** from that start with
  the first circle min(max(`APERTURE_TIMES` (3) × e/2, 4), R) and the limit R.
  `measure_at(plane, x, y, radius)` SHALL do the same at a place of a whole frame, in
  cells c = (x, y)/`cell_px` and r = radius/`cell_px`: b and σ the level of the cells whose
  centre lies farther than r and within 2r of c, the start c, the first circle r and the
  limit r. The **circle iteration**, up to eight times: (1) the centre moves to the mean of
  the centres of the cells within the circle, each weighted by its value less b less σ,
  cells of no positive weight left out, while the weights sum above 0; (2) each cell whose
  centre lies within the circle plus one cell is split into 3 × 3 equal parts, each holding
  a ninth of the cell's value less b, negative parts included, placed at its own centre;
  the parts within the circle are summed into F, into bins of a twentieth of a cell by
  ⌊20·d⌋ of their distance d from the centre (the last bin holding the rest), and n counts
  the cells with a part within it; with F at or below 0 the iteration stops; (3) the
  half-flux radius ρ: walking the bins outward with E the flux of the bins before, at the
  first bin i whose own flux f is above 0 and E + f ≥ F/2, ρ = (i + (F/2 − E)/f)/20 cells,
  or the circle's radius when there is none; the circle's snr is F/(σ·√n) (PHD2's measure,
  `docs/research/2026-11-15-imaging-camera.md:211`) and it is saturated when a cell of n
  is; (4) the next circle is 3ρ held to 4 to max(limit, 4) cells, and the iteration stops
  when it moves less than 1 % of the circle, or it goes on with it.
- **FR-003**: Each SHALL answer `Star::Measured(Measure { px, x, y, flux, snr, saturated })`
  when a circle was read and the largest snr of the circles read is at least `LOST_SNR`
  (5): `px` 2ρ × `cell_px` of the last circle read, (`x`, `y`) its centre × `cell_px`
  (sensor pixels of the frame), `flux` its F, `snr` that largest snr and `saturated` the last
  circle's; or `Star::Lost { snr }` with that largest snr (0 with none).
- **FR-004**: `window(x, y, width, height)` SHALL answer the window (x0, y0, w, h) round
  (x, y) on a sensor of `width` × `height`: w and h `WINDOW_PX` (256) held to the sensor's
  whole `WINDOW_UNIT_PX` (64) each way, and each corner the whole 64 nearest (x − w/2, held
  to 0 or above; halves away from 0), at most the sensor's width less w taken down to an
  even pixel (y0 alike), so the window lies on the sensor and reaches its far edge.
  `LARGEST_PX`, `WINDOW_PX` over `WINDOW_TIMES` (3), 85.33 px, SHALL be the largest star the
  window holds three times over, the largest Fine follows (owner decision 3).

**The pick and the shown size** (US2):

- **FR-005**: `candidates(plane) -> Vec<Candidate>` SHALL find the stars of a whole frame:
  each cell held to the largest of its (up to eight) neighbours (a hot sample stands out no
  more); blocks of `BLOCK_CELLS` (4) × 4 cells, ⌊w/4⌋ × ⌊h/4⌋ of them (no candidate when
  either count is under 2), each the sum of its held cells; at each scale of `SCALES` (1, 2,
  4, 8, 16, 32 and 64 blocks) that fits, the sum S of every square box of that many blocks a
  side, (m, s) the level of every third box sum in row order (the first, the fourth, …), and
  a box's snr (S − m)/s; a peak a box of snr at least `MIN_SNR` (10) with no box of its 3 × 3
  neighbours at its scale of a larger snr and none earlier in row order of an equal one; the
  peaks of every scale, largest snr first, each kept unless its centre lies within the box
  of one kept before or that one's centre within its box; the first `SOURCES_MEASURED` (40)
  kept measured with `measure_at` at the box's centre and a radius of the box's side, at
  least 16 cells; and each kept as a candidate when `Measured`, its `px` at most
  `COMPACT_SHARE` (0.5) of twice that radius (a glow fills its circle), and no candidate
  already kept lies within half the larger of the two sizes of it.
- **FR-006**: A candidate SHALL be at the edge when it lies within max(1.5 `px`,
  `EDGE_PX` (32, half of `WINDOW_PX` less `FOLLOW_PX`)) of the frame's edge, in the middle
  when it lies within `MIDDLE_SHARE` (0.5) of half the frame's shorter side of its centre,
  and followable when it is neither saturated, nor at the edge, nor larger than
  `LARGEST_PX`. The candidates SHALL be ordered: first the followable ones in the middle,
  then the other followable ones, then the rest, each group by flux, largest first.
  `pick(plane)` SHALL answer the first followable one, or `None` (owner decisions 2 and 4).
- **FR-007**: `Running::push(&Star)` SHALL keep the last `MEDIAN_FRAMES` (5) measured sizes
  and answer the shown size, their middle (the mean of the two middle ones of an even
  count); a lost frame SHALL add no size and leave the shown size as it stood. The shown
  size after each measured frame SHALL be kept, the last 600 (033's `BEST_KEPT`); `best`
  SHALL be the smallest of them; `passed` SHALL be true while the latest is
  `RISE_FRACTION` (0.20) or more above the best; `found` SHALL be 033 FR-018 on them: the
  latest within `NEAR_FRACTION` (0.10) of the best, and the shown sizes holding, in order,
  one 20 % or more above the best, a later one within 10 % of it and a later one 20 % or
  more above it; `history` SHALL keep the shown size after each of the last `HISTORY` (120)
  frames, nothing for a lost one; `frames` SHALL count every push.

**The Focus run: Rough, then Fine** (US3):

- **FR-008**: `FocusAsk` SHALL gain `star` (true or false), and
  `POST /api/imaging/focus` SHALL answer 400
  `give star alone, without find, tile or check` for `star` with `find`, `tile` or
  `check`, right after 033's `give find or tile, not both`; `exposure_ms` goes with `star`
  (owner approval 2).
- **FR-009**: A star run SHALL hold the lease, remember and put back the settings and remove
  its files as 033 FR-021, FR-024 and FR-027 say, and SHALL move between two stages by one
  rule, from the measure's own limits (owner decision 4): it is **Fine** while it follows a
  star the measure reads at no more than `LARGEST_PX` within `FOLLOW_PX` of where that star
  was last read, and **Rough** otherwise. Rough takes whole-sensor imaging frames, binned by
  `ROUGH_BINNING` (2) when the camera offers it (else its smallest binning), at the focus
  exposure with the purpose `focus`, each decoded from its saved file into a `Plane` and
  picked with `pick` (with `pick_other` after FR-015's ask); the first whose pick finds a
  star sets the region of interest to `window(x, y, ...)` round it at the smallest binning,
  starts a new `Running`, and the run is Fine. Fine takes window frames with the purpose
  `focus` one after another, each decoded into a `Plane` and measured with `measure_window`
  expecting the last shown size (the pick's size at first), and sets the window again when
  the star's centre is more than a quarter of `WINDOW_PX` from the window's centre; FR-012
  says when Fine goes back to Rough. A star run SHALL never end by itself: Rough waits for
  a star.
- **FR-010**: The focus view's `aid` SHALL gain `stage`, `rough` or `fine`, from the start of a
  star run until it ends or begins its field read, and absent otherwise (FR-037 adds Rough's
  `rough_frame`); and `star` while Fine: `window` (the region of interest), `x`, `y`,
  `last_px`, `px` (the shown size), `held`, `best_px`, `passed`, `found`, `saturated`, `lost`
  (frames in a row), `picks`, `history` and `frame_id` (the last window frame read, its
  picture `/api/imaging/frames/N/preview.jpg`), each size and place in sensor pixels whatever
  the view's `unit`; `last_px`, `px` and `best_px` absent until a window frame measures the
  star. Each pick SHALL start a new `Running` (its sizes, best, pass and history start again)
  and add one to `picks`; `readings` SHALL count every frame of the run, Rough or window, so
  it never goes down. A star run SHALL give no `verdict`, `reference` or `median` of 033's,
  and 033's `found` false, until its field read. The view's doc SHALL say that `star` and
  `whole` are in sensor pixels.
- **FR-011**: `crates/finder/src/lib.rs` SHALL name `star` with `exposure_ms` on the
  focus route's line.

**Back to Rough, and another star** (US4):

- **FR-012**: A window frame SHALL read the star when `measure_window` answers `Measured`
  at no more than `LARGEST_PX` and within `FOLLOW_PX` of where the star was last measured (the
  pick's place at first); any other window frame (no star, a star grown too large, or one
  farther: a push, a bump, another star) SHALL count as lost, add a lost frame to `Running`
  and leave the window as it is; `LOST_FRAMES` (3) lost in a row SHALL put the run back to
  Rough, whose next frame picks with `pick` (FR-009, owner decision 4).
- **FR-013**: `pick_other(plane, before)` SHALL answer the first followable candidate that lies
  farther than `WINDOW_PX` from every place of `before`, or the first followable one when
  every one is that near; places are sensor pixels of the frame (owner decision 4).
- **FR-014**: No star is picked by hand: `POST /api/imaging/focus` with `at` SHALL answer 400
  as for any other unknown key (the owner may bring the pick by hand back).
- **FR-015**: `POST /api/imaging/focus/pick`, under the same-origin rule, with the body `{}`
  (any key 400, a request not `application/json` 415, as 033's route), SHALL answer 409
  `no focus star is being followed` unless a star run is Fine and has not begun its field
  read; otherwise it SHALL answer 200 with the imaging view, and the run SHALL take a Rough
  frame and pick on it with `pick_other`, `before` being where each star the run picked was
  last measured.
- **FR-016**: `crates/finder/src/lib.rs` SHALL list `POST /api/imaging/focus/pick` with its
  body `{}`.

**The field read, the check and the pause** (US5, US6):

- **FR-017**: A stop of a star run the observer started (`DELETE /api/imaging/focus` or
  MCP's `on` false) while it is Fine SHALL begin its field read, marked `field` true
  (owner decision 1): with a region fixed by hand kept, that tile; otherwise one
  whole-sensor frame searched with 033's `find_region`, its best tile kept as `found`; the
  tile read as a check reads, until its first settled reading, first unmeasurable frame or
  nine frames, the settled reading judged against the reference as it stood and noted with
  `note_at` (054 FR-006, FR-010); with no best tile and no far-out tile, the whole frame read
  with 033's `read`, shown as `whole` (`px`, `stars`) when it can be measured, nothing
  judged, noted or kept; with only far-out tiles, nothing. The run SHALL then end `done` and
  put the settings back; a stop during the field read SHALL end it `stopped`; a stop while
  Rough SHALL end the run `stopped`, with no field read.
- **FR-018**: The field read's settled reading SHALL be noted `passed` when 033's aid
  reports `found` or the star's `Running` does (FR-007) at that moment.
- **FR-019**: A check (033 FR-026) whose kept region's frame `focus::read` answers held too
  few stars to measure SHALL not count that frame, SHALL set the whole sensor as its region
  of interest and read whole frames from then on, marked `whole_sensor` true; a check with
  no region kept whose search finds no best tile and no far-out tile but whose whole frame
  can be read SHALL do the same from its first frame; each ends as 033 FR-026 says, judged
  against the record, its region (if any) kept and nothing noted (owner decision 6; the
  rule of 068 FR-001, landed, for a sub).
- **FR-020**: The console's focus part (`crates/finder/src/imaging/run/console.rs:613`)
  SHALL open the star window, `FocusAsk` with `star` and `for_run` true, where it opened
  033's aid (`crates/finder/src/imaging/run/console.rs:618`); `for_run` SHALL be read from
  no body. A star run with `for_run` SHALL read no field at any stop: its closing,
  unchanged (`crates/finder/src/imaging/run.rs:1196` and
  `crates/finder/src/imaging/run.rs:1434`), ends it `stopped`, so no region is searched or
  kept while a run is under way (owner decisions 1 and 6).

**MCP and the words** (US7):

- **FR-021**: `set_focus_aid`'s input schema SHALL gain `star` and its description SHALL be
  US7-S1's (owner approval 3).
- **FR-022**: `crates/finder/README.md` SHALL say, in `## Focus`, that the Focus button
  follows one focus star (Rough and Fine, the pick, the window, the shown size,
  `Pick another star`), that its number is never judged and never the record and runs under the
  imaging solver's for small stars and off the middle, what the field read does at a stop,
  over a region fixed by hand and on a sparse field, that a run's pause reads no field, and
  that a check reads the whole sensor when its region holds too few stars; in
  `## Preview frames`, that preview frames taken on one page show on every page; and in the
  API table, `star`, `POST /api/imaging/focus/pick`, and that `crop.jpg` answers a Rough
  frame's close-up.
- **FR-023**: `GLOSSARY.md` SHALL gain **Focus star** (the one star the Focus button
  follows, its size the middle of the last five window frames, never a focus reading) and
  **Field read** (the one search and read of the focus region that ends a focus star's
  run the observer stops), after **Focus aid**, whose text SHALL name the focus star; and
  **Focus record**'s words on the pass SHALL say `a pass through focus on the focus aid or
  the focus star` (owner approval 4).
- **FR-024**: `docs/console-tour.md`'s Focus step (`docs/console-tour.md:175`) SHALL say
  `**Focus** follows one star` and what the stop and `Pick another star` do, in place of
  `**Start focus aid**` and `**Check focus**`.

**The Focus block** (US8, US9):

- **FR-025**: The Focus block SHALL offer, while no aid runs, the field `Focus frame time`
  and the button `Focus`, which sends `POST /api/imaging/focus` with `exposure_ms` and
  `star` true, and SHALL offer no select `Focus region` and no button `Start focus aid` or
  `Check focus`; `Stop focus aid`, `Use the whole sensor`, 033's standing words, alerts, the
  status `Focus aid stopped.` and the sparse-field line after `no_region` stay.
- **FR-026**: While a run's `stage` is `fine` the block SHALL show the shown size in the
  Display size as `N.NN px`, beside it the size in ″ when the view has `arcsec_per_px`, the
  status and best lines of US8-S3, the line
  `Measured on the frame's own samples, not the focus record's measure.`, and the history
  as 033's bars; `Pick another star` SHALL send `POST /api/imaging/focus/pick` with `{}`.
- **FR-027**: After a field read the block SHALL show 033's verdict, record and region lines
  under `Focusing ended: the field was read once.`, and the `whole` line of US8-S4 when
  `whole` is present; any other ending as 033 shows it.
- **FR-028**: The block SHALL read the aid's `stage`, never the presence of `star`, to word a
  star run. While `stage` is `rough` with no `rough_frame` it SHALL show the status
  `Picking the focus star on a whole imaging frame`; while it is `rough` with `rough_frame`
  N, Rough's view of US9-S1: the status, the whole frame as the image
  `The whole imaging frame N, binned`, its brightest spot as the image
  `The brightest spot of imaging frame N, close up` at one picture pixel to one screen pixel,
  each drawn as the frame's own picture is (`photo`, so night mode reddens it), the line
  that says to rough-focus on a bright star first, `Stop focus aid`, and no size. While it
  is `fine`, the held, pass, found, saturated and lost lines of US9-S2, and the window
  frame's picture as the image `The focus star's window, imaging frame N` (N the star's
  `frame_id`, `src` `/api/imaging/frames/N/preview.jpg`), drawn as a `photo`; while `field`
  is true, the line `Reading the field: the focus region and the focus record`.
- **FR-029**: The block SHALL carry no colour of its own (033 FR-034), and
  `crates/finder/web/dist` SHALL be the build of its source.
- **FR-030**: `crates/finder/web/src/api.ts` SHALL gain the view's `stage`, `rough_frame`,
  `star` (with its `frame_id`), `field`, `whole` and `whole_sensor`, and
  `postImagingFocusPick`; Tools SHALL show this block for the imaging camera, and its tests
  SHALL wait for `Focus` where they waited for `Start focus aid` (owner approval 3).
- **FR-031**: `crates/finder/web/e2e/imaging-focus-star.spec.ts` SHALL hold US9-S3 and
  US9-S4, with `"**/imaging-focus-star.spec.ts"` in the default project's `testIgnore` and
  the simulate project's `testMatch`, and `crates/finder/web/dist` SHALL be the build of its
  source.
- **FR-032**: `DESIGN.md`'s Focus block and `.impeccable/design.json`'s SHALL describe the
  one button, Rough and the star view, as US9-S4 reads them.

**Preview frames on every page** (US10):

- **FR-033**: `PreviewBlock` SHALL take an optional `view`, and the Imaging page SHALL pass
  its own; while the block's own loop is off and the view's frame is a `preview` frame it
  did not ask for, it SHALL show that frame's crop as 058 FR-015 draws it and the status
  `Preview frames from another page · frame N · not saved`, and SHALL stop showing it once
  no newer preview frame has come for that frame's exposure plus 5 s.
- **FR-034**: While the view's frame is a `preview` frame, the Imaging page SHALL say beside
  the button `Take imaging frame`
  `Take imaging frame saves the whole frame each time: about N MB.`, N the region of
  interest's width times height times 2 bytes over the binning squared, in millions, to the
  nearest whole.
- **FR-035**: `Start preview frames` SHALL stay as 058 draws it. While another page's preview
  frames show, a second button `Stop preview frames` beside it SHALL read the imaging view
  and send `POST /api/imaging/abort` only while its frame is a `preview` frame `exposing` or
  `receiving`, which ends that page's loop as 058 FR-014 says; otherwise it SHALL send
  nothing and say `Those preview frames have ended.`
- **FR-036**: `crates/finder/web/e2e/imaging-preview.spec.ts` SHALL gain US10-S5 as a test of
  its own; nothing else of 058's block changes.

**Rough's frame for the page** (US11):

- **FR-037**: While a star run is Rough, the focus view's `aid` SHALL gain `rough_frame`, the
  id of the last Rough frame whose pick found no star, absent in Fine; and the run SHALL
  keep that frame's close-up, 058 FR-006's crop of it (one picture pixel a cell round its
  brightest box), as 058 FR-007 keeps a shown preview frame's, among the last eight crops,
  so `GET /api/imaging/frames/N/crop.jpg` answers it (058 FR-008); its whole picture is its
  own `preview.jpg`.

### Key Entities

- **Rough and Fine**: the two stages of one Focus run. Rough: binned whole-sensor frames,
  each with its brightest spot close up, judged by eye. Fine: the focus star followed in its
  window, with its size.
- **The focus star**: the one star a Focus run follows while Fine, its size the middle of
  the last five window frames, in sensor pixels; shown, never judged, never noted.
- **The window**: the square region of interest round the focus star, 256 px, three times
  the largest star Fine follows.
- **The field read**: the one read of the focus region that ends a focus star's run the
  observer stops, searching first unless a region is fixed by hand, and noting the record as
  033's aid notes it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario has a committed test that asserts it, and the `lint`
  and `test` gates pass.
- **SC-002**: Every existing test passes unchanged but the replaced ones of owner approval
  3; no golden, `scripts/ci/` file, `.github/` file or `ergane.yaml` is edited; the only
  other edits to existing test files are `mod` lines and new tests: US8's and US9's in
  `FocusBlock.test.tsx`, US10's in `PreviewBlock.test.tsx`, `ImagingPage.test.tsx` and
  `crates/finder/web/e2e/imaging-preview.spec.ts`.
- **SC-003**: The star's size follows a drawn star within 6 % from σ 2.5 and within 5 % at
  the largest Fine follows (US1), the simulator's star within 8 % as the focuser turns
  (US3-S1), and a pass through focus needs a rise on both sides (US2-S4, US5-S2).
- **SC-004**: A stop writes the record the run's check reads (US5-S1, US5-S2), keeps a
  region fixed by hand (US5-S4), a sparse field writes none (US5-S3), a sparse field no
  longer makes a check unmeasurable where the whole sensor holds five stars (US6-S1,
  US6-S2), and a run's pause changes no region (US6-S3).
- **SC-005**: Focus is Rough until a star can be measured and Fine once one can, by itself
  both ways: from the start (US3-S3), when the star grows too large (US4-S4) and when it
  jumps away (US4-S5); Rough keeps its last frame's close-up for the page (US11-S1); a
  stop in Rough reads no field (US4-S4).

## Assumptions

- **Earlier features are in place.** Every spec in `depends_on_landed` has landed. Every
  citation here was read at 21d5354a and again at cff604b0, after 065 and 068 landed: none
  moved.
- **The simulated imaging camera stands for the ASI071** in the gates: Gaussian stars whose
  width grows with the focus error. No donut is drawn or simulated, and no frame of a
  field night is a fixture: the night's frames are the probe's evidence only.
- **Out of scope:** a motor focuser (the owner's EAF, later); the page frame and its bar
  (063); the Image page's layout (070); the stack's focus gate (068); 033's `read`,
  `find_region`, `judge`, record rules and thresholds; the finder camera's focus aid (051).
- **The factory's gates and CI:** the gates are `lint` and `test`, copied in plan.md §
  Verification. No scenario's Then clause rests on CI's other jobs.

## Work Graph

```yaml
US1:
  depends_on: []
  implements: [FR-001, FR-002, FR-003, FR-004]
US2:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-005, FR-006, FR-007]
US3:
  depends_on: []
  depends_on_merged: [US2]
  implements: [FR-008, FR-009, FR-010, FR-011]
US11:
  depends_on: []
  depends_on_merged: [US3]
  implements: [FR-037]
US4:
  depends_on: []
  depends_on_merged: [US11]
  implements: [FR-012, FR-013, FR-014, FR-015, FR-016]
US5:
  depends_on: []
  depends_on_merged: [US4]
  implements: [FR-017, FR-018]
US6:
  depends_on: []
  depends_on_merged: [US5]
  implements: [FR-019, FR-020]
US7:
  depends_on: []
  depends_on_merged: [US6]
  implements: [FR-021, FR-022, FR-023, FR-024]
US8:
  depends_on: []
  depends_on_merged: [US7]
  implements: [FR-025, FR-026, FR-027, FR-029, FR-030]
US9:
  depends_on: []
  depends_on_merged: [US8]
  implements: [FR-028, FR-031, FR-032]
US10:
  depends_on: []
  depends_on_merged: [US9]
  implements: [FR-033, FR-034, FR-035, FR-036]
```

Eleven stories, each measured at no more than 95 % of 60 % of 65,536 B (39,321 B) at 1.35
times its probe size (plan.md § Plan traps 1), merged in this order: the measure; the pick
and the shown size; the run, Rough then Fine; Rough's frame for the page (US11, numbered
last so that no other story's number changes); back to Rough and another star; the field
read; the check and the pause; MCP and the words; the Focus block's one button; its Rough
view, states, browser test and design words; the preview block. Each merges after the one
before it in that order.
