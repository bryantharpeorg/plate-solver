---
state: draft
depends_on_landed: ["030-imaging-camera-link", "033-focus-reading-and-aid", "035-live-stack", "059-stack-stops-at-a-count", "060-goto-and-track-follow-a-planet"]
# Drafted 2026-11-30 against `main` at 21d5354a, at the owner's ask of 2026-11-30 ("triage
# all": draft every spec the operator seat's triage of a field night proposed; this is its
# row 5, field finding N12, with row 6, the stack picture). From a probe of that day on the
# branch `probe/068` cut from 21d5354a (tip 799b7d15): N12 reproduced on the factory's
# stand-in rig, the gate's three options and the picture's candidates measured on the
# field night's subs and stacks with the repository's own code and the real imaging
# solver, and the two stories built with every `lint` command and the `test` gate's cargo
# commands passing at the tip (plan.md § What was run and what was read). Every
# `path:line` here was read at 21d5354a. The owner has not answered the four decisions;
# the scenarios are written to their recommendations, and the picture's look waits on the
# operator seat's mockups for the owner (owner decision 3). 030 is named for the stand-in
# rig's synthetic imaging camera; 033 for the focus reading the gate takes; 035 for the
# stack, whose FR-022, FR-029 and FR-037 this spec changes; 059 and 060 because each last
# changed on `main` a file this spec writes (plan.md § Refinement Record).
---

# Feature Specification: The Live Stack Keeps the Subs That Solve, and Its Picture Keeps the Cores

**Feature Branch**: `068-stack-keeps-solved-subs-and-cores`

**Created**: 2026-11-30

**Status**: Draft

**Input**: On a field night the owner took a set of 0.5 s subs for the Orion Nebula's core.
Every one of its 23 subs plate-solved, yet the live stack dropped 17 of them as
`too_few_stars` and stacked 6. The drops did not come from registration: the stack's focus
gate, on by default, measured each solved sub in the focus region the console kept, a tile
the focus aid had found on another target on an earlier night, and dropped the sub when
that tile held fewer than 5 stars. The dropped subs had 4 stars there and more than 70 in
the whole frame. One reason word covers "too few stars to solve" and "the focus tile had fewer
than 5 stars", so the field read N12 as registration. The same night's 90 × 1 s set, taken
for the core too, stacked a `stack.fits` that splits the Trapezium's four stars cleanly,
but its `stack.png` showed the core as one white blob: the picture's single stretch, made
for faint nebulosity, clips everything above the brightest 0.1 % of the picture. Make a
solved sub stay in the stack when the gate cannot count its stars, say plainly what
`too_few_stars` means, and let the stack's picture show what the set was taken for.

## Clarifications

### Session 2026-11-30 (the probe on `main` at 21d5354a)

- Q: What does this trio read besides itself? → A: Nothing about the feature. `spec.md`
  holds every requirement and scenario, and `plan.md` every design decision, the
  interfaces, the shapes that existing tests pin and the alternatives rejected. The
  probe's branch, logs and pictures are not in the repository; what they showed is
  written here.
- Q: Where does the field's `too_few_stars` come from? → A: From two places in the stack's
  worker. A sub whose imaging solve ends `TooFewStars` is dropped as `too_few_stars`
  (`crates/finder/src/imaging/stack/service.rs:1259`,
  `crates/finder/src/imaging/stack/service.rs:1261`). With the focus gate on
  (`crates/finder/src/imaging/stack/service.rs:480`, true by default), a sub that solved
  is then measured through 033's `focus::read` in the kept focus region when it lies inside
  the sub, else over the whole sub (`crates/finder/src/imaging/stack/service.rs:1267`
  to `crates/finder/src/imaging/stack/service.rs:1292`), and `focus::read` answers too few
  stars below `MIN_STARS`, 5 (`crates/finder/src/imaging/focus.rs:16`,
  `crates/finder/src/imaging/focus.rs:72`); the worker drops that sub as `too_few_stars`
  too (`crates/finder/src/imaging/stack/service.rs:1296`), as 035 FR-022 says. All 23
  subs of the night's 0.5 s set solved (each sub's solve sidecar), so the 17 drops were
  the gate's (run: the probe's harness read the kept tile, col 0 row 1, on the four 0.5 s
  subs kept from that set and found 4, 4, 5 and 5 stars, matching the night's 2 dropped
  and 2 stacked; and 71 to 92 stars over the whole sub).
- Q: Does N12 reproduce on the factory's rig? → A: Yes (run). On the stand-in rig, with the
  focus aid's tile (1, 1) kept and the next four star measures answering too few stars,
  `main`'s stack dropped those four solved subs as `too_few_stars` (US1-S1 and US1-S2 fail
  on `main` with `dropped.too_few_stars` 4 where they expect 0).
- Q: Where should the gate read, and what does each choice cost? → A: Measured on the
  night's subs (run, plan.md § What was run): the whole-sub read counts 71 to 134 stars on
  every M42 sub and stacks every solved sub, but takes 0.8 to 1.3 times the sub's own
  imaging solve, against 0.04 to 0.12 for the kept tile; the reference sub's best tile
  counts 13 to 24 stars, at 0.04 to 0.70 times the solve and a nine-tile search on the
  reference sub. Today's tile rule with "too few is no reading" changes no cost and stacks
  every solved sub. Owner decision 1.
- Q: Why is the Trapezium white in `stack.png` when `stack.fits` splits it? → A: 035's
  `display::tone` (`crates/finder/src/imaging/stack/display.rs:171`) maps each channel
  from its median to one white, the 99.9th percentile above it
  (`crates/finder/src/imaging/stack/display.rs:12`,
  `crates/finder/src/imaging/stack/display.rs:191`), and clamps every brighter value to
  255 (`crates/finder/src/imaging/stack/display.rs:199`). On the 1 s set that white was
  875 counts above the median while the Trapezium's stars reach 65,388 (run): everything
  above about 1.3 % of the stack's range is white, the stars and the bright nebula between
  them alike. Lowering the asinh strength does not help: the clamp is at the white, not in
  the curve.
- Q: Can one picture show both the faint nebula and the core? → A: Yes, on the night's
  three stacks (run, plan.md § What was run; the pictures are in the operator's probe
  folder). Keeping today's curve up to today's white at 80 % of the range and rolling the
  brighter values into the top 20 %, up to the stack's brightest value, splits the
  Trapezium in the 1 s stack and in a 58-sub 5 s stack, and leaves the Pleiades and the
  nebula's outer wings as they were. A white at the brightest value with one asinh curve
  could not: at any strength it either lost the faint nebula or washed the picture grey.
  Owner decision 3.
- Q: Does the picture change touch the page? → A: No, with owner decision 3's
  recommendation: the console makes the live JPEG and `stack.png` itself
  (`crates/finder/src/imaging/stack/service.rs:780`,
  `crates/finder/src/imaging/stack/service.rs:723`), and the page, MCP's `get_stack` and the
  files show what it makes. Only a second picture (owner decision 3 (b)) would add a page
  control.

## Owner decisions

None is answered. Each keeps its options and its evidence; the scenarios and the record
are written to the recommendations. One general rule is behind decisions 1, 2 and 4: **the
focus gate drops only a sub it measured.** A solved sub whose focus reading finds too few
stars to count has no reading, as with the gate off, so no new reason word, key, page line
or cost is needed, and `too_few_stars` keeps one meaning, the imaging solve's. One general
rule is behind decision 3: **the picture clips nothing the stack holds**: today's curve up
to today's white, the brighter values rolled into the top of the range, so no second
picture, no choice by exposure and no new control.

1. **The gate's rule for a solved sub it cannot count** (FR-001, FR-002). Recommended (a):
   **no reading, the sub goes on**: the gate keeps 035's region rule (the kept focus
   region when it lies inside the sub, else the whole sub), and a sub whose reading finds
   too few stars is stacked as with the gate off, not one of the readings the 30 % test
   counts; `soft` (far out, or more than 1.3 times the median of 5 or more readings) and
   `solver_failed` are unchanged. Evidence (run, the probe's harness with the real imaging
   solver on the night's subs, the gate's rule applied in order): the 0.5 s subs, 4 kept:
   today 2 stacked and 2 `too_few_stars`, (a) 4 stacked, 2 of them unmeasured; the 1 s
   set, 47 subs: today 43 stacked, 3 `too_few_stars`, 1 `soft`, (a) 46 stacked, 3
   unmeasured, 1 `soft`; the first 5 s set, 60 subs: all stacked by every option; and the
   kept tile's read is 0.04 to 0.12 times the sub's own solve on the probe's machine, and
   (a) adds nothing to the worker's time. Instead: (b) **the whole sub always**, with (a)'s rule when even that
   cannot count: every sub measured (71 to 134 stars), 2 `soft` in the 1 s set, readings
   steadier on 5 s subs (median absolute deviation 2.0 % against 4.2 %), but the read
   takes 0.8 to 1.3 times the sub's own solve, so at 1 s subs, where the worker already
   fell behind the camera (40 of 138 subs `behind` that night), more subs would be lost,
   and at 5 s it would bring the worker near the camera's cadence (inferred from the
   night's worker times; § the `behind` note below);
   (c) **the best tile of the set's own reference sub**, with (a)'s rule: every sub
   measured (13 to 24 stars), but a nine-tile search on the reference sub delays the first
   sub, the best tile of a nebula field is its busiest (0.33 to 0.70 times the solve on
   M42), and the best tile by size can be a 5-star tile, so (a)'s rule is still needed;
   (d) **today's rule**: N12 stays. The `behind` note: no option here changes 035's queue
   rule; (a) changes no time, (b) and (c) add time to every sub.
2. **The word** (FR-002). Recommended (a): **no new word**: `too_few_stars` is counted only
   for a sub whose imaging solve found too few stars, so the page's `too few stars`
   (`crates/finder/web/src/components/StackBlock.tsx:8`), MCP's `get_stack`, the view and
   `stack.json` mean what the field read them as; a gated sub with no reading is a
   stacked sub with no `focus_arcsec` in `last` and in `stack.json`, which with
   `options.focus_gate` true says it was not measured. Evidence: the probe's US1 changes no
   key and no page file, and the page's tests that pin the words `too few stars`
   (`crates/finder/web/src/components/StackBlock.test.tsx:200`,
   `crates/finder/web/src/components/ImagingRunBlock.test.tsx:159`) pass unchanged.
   Instead: (b) **a count `focus_unmeasured`** beside `dropped` in the view and
   `stack.json`, with a page line `N without a focus reading`: visible on the night, but a
   new key in the view, `api.ts`, the Stack block, `dist`, the README and a browser test,
   for a figure that is 0 whenever the region holds 5 stars; (c) **a drop reason
   `focus_unmeasured`**: the word is honest, but the 17 good subs are still dropped;
   (d) **the page's words `too few stars to solve`**: clearer, but it replaces literals in
   two existing page tests for a meaning (a) already makes true.
3. **The picture's rule and look** (FR-004, FR-005). Mockups pending: the operator seat is
   making low-fidelity mockups for the owner from the probe's pictures, and the owner's
   reaction folds in here. Recommended (a): **one picture that rolls the clipped values
   into its top**: today's curve, unchanged up to today's white, scaled to `KNEE` 0.8 of
   the range; above it, up to the stack's brightest value, `KNEE + (1 − KNEE)·asinh(γu)/asinh(γ)`,
   u the share of the way from that white to the brightest and γ chosen so the curve's
   slope does not jump at the white; with nothing brighter than the white, today's picture
   byte for byte. For the live JPEG and `stack.png` alike, with the observer's gains and
   stretch as today. Evidence (run, the night's stacks through the repository's own
   reduce and background and the probe's curve): on the 1 s stack the four Trapezium
   stars are separate and the nebula around them keeps its shape; on a 58-sub 5 s stack,
   whose subs clip the stars at the sensor's top, the four clipped discs are separate too;
   the Pleiades sub and both stacks' full pictures look as today's, the faint wings a
   fifth dimmer at most. Knees of 0.7 and 0.85 were tried: 0.7 dims the nebula more for no
   gain in the core; 0.85 leaves the stars closer to the nebula around them. Instead:
   (b) **a second picture for the core**, white at the brightest value with today's
   strength, beside today's (`stack-core.png` and a page control to switch): the core
   alone, the nebula gone (the probe's `alt-core-picture` files), two pictures to keep and
   a page change; (c) **a stretch chosen by the set's exposure**: needs a number of seconds
   in the stack, which 035 FR-019 forbids there, and a 5 s set of the core would still be
   white; (d) **a white control on the page** beside Stretch: the observer can fix one
   picture, at the price of a field and a choice at the telescope; (e) **a white at the
   brightest value and the asinh strength chosen from the data** (the probe's `t2`): even
   at the largest strength it washed the 1 s picture grey; (f) **today's picture**.
4. **Whether the gate's default changes for short subs** (FR-001). Recommended (a):
   **unchanged, on for every exposure**: with decision 1 (a) the gate no longer drops a
   solved sub for a count, and its read of a sparse kept tile costs 0.04 to 0.12 times a
   solve. Instead: (b) **off below an exposure**: a number of seconds in the stack, which
   035 FR-019 forbids there; (c) **off by default**: the field's `soft` drops (1 in the
   first 5 s set) would then need the observer to ask for the gate; (d) **the gate's read
   skipped while another sub waits**: no seconds, and it would spare the worker exactly
   when subs come fast, but it is the `behind` rule's business, which the tracking work
   owns (plan.md § Interplay).

## Owner approvals

Flipping this spec to `ready` approves the answers to owner decisions 1 to 4 and the
following. Each is named in the FR that makes it.

1. **Two literals of an existing test replaced** (FR-001, Principle II): in
   `crates/finder/tests/console/stack_gate.rs`, `focus_measure_failures_far_out_and_disabled_gate`
   (`crates/finder/tests/console/stack_gate.rs:403`) and
   `a_focus_failure_and_other_solver_errors_do_not_add_misses`
   (`crates/finder/tests/console/stack_gate.rs:650`) each assert
   `assert_eq!(end.dropped.too_few_stars, 1);` for a solved sub whose third star measure
   answers too few stars (`crates/finder/tests/console/stack_gate.rs:413`,
   `crates/finder/tests/console/stack_gate.rs:661`); each `1` becomes `0`. Nothing else in
   either test changes; they go on asserting the failed measure's `solver_failed`, the
   far-out `soft`, the disabled gate and the misses' hint.
2. **The meaning of `too_few_stars`** (FR-002): in the view, `stack.json`, MCP `get_stack`
   and the page, the imaging solve's alone.
3. **New public API in `crates/finder`'s library** (FR-004):
   `finder::imaging::stack::display::tone_rolled` and `finder::imaging::stack::display::KNEE`.
   No existing signature changes; `display::tone` and `display::render` keep their bytes.
4. **The finder README** (FR-003, FR-006): the dropped reasons' `too_few_stars` and `soft`
   lines and the display paragraph and `stack.png` sentence of `## Live stack`.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every scenario runs in
  `cargo nextest run --workspace --all-targets --all-features --locked`, the `test` gate's
  first command, each test in its own process.
- **The stand-in rig** is `stand_in_rig(name, solver, camera)` of
  `crates/finder/tests/console/stack_loop.rs:268`: the console, served by `finder::router`,
  over a scope node whose imaging camera is the synthetic one, 64 × 48 RGGB at 16 bits
  (`crates/scope-node/src/imaging/synthetic.rs:62`) unless the scenario gives its own
  camera, 1 s subs, an imaging folder of its own, and the scripted imaging solver `solver`,
  `ScriptedSolver::new()` (`crates/finder/tests/console/stack_loop.rs:75`), which answers
  every sub one standing solve at 2.16″ a pixel and every star measure 50 stars at 2.0 px
  unless its `measure_script` (`crates/finder/tests/console/stack_loop.rs:69`) names an
  answer for the n-th measure, counted from 1 over the console's whole life; its
  `measure_log` (`crates/finder/tests/console/stack_loop.rs:70`) records each measure's
  frame width and region. **A star measure of too few stars** is the answer
  `Err(SolveError::TooFewStars { detail: Some("4 stars") })`. **The kept focus region**
  is the one 033's focus aid keeps when `POST /api/imaging/focus` is sent
  `{"tile":{"col":1,"row":1}}`, read back once the aid's view shows a reading and
  `DELETE /api/imaging/focus` has stopped it: x 20, y 16, 20 × 16 in sensor pixels, as
  `crates/finder/tests/console/stack_gate.rs:697` finds it. A request is sent as
  `crate::support::live::request` sends one; **waits until** means reading the stack's view
  every 100 ms, as `wait_stack` (`crates/finder/tests/console/stack_loop.rs:302`) does,
  under `#[tokio::test(start_paused = true)]`, within 300 s of paused time. `stack.json`
  is the stack's, in `runs/<id>/` under the rig's imaging folder, `<id>` the stack's
  `id`.
- **A grey picture** is a 64 × 48 `display::Reduced`, every pixel covered, all three
  channels equal, 0 but where the scenario says, toned with flat planes (a, b and c 0),
  gains `[1.0, 1.0, 1.0]` and stretch 10. In it today's white, the 99.9th percentile by
  034's lower-order statistic, is the 3,068th of the 3,072 values, the fifth from the top.
- **Oracles.** The scripted solver's answers; the worked arithmetic of 035's standing
  solve, 2.0 px × 2.16″ = 4.32″ and 2.7 px × 2.16″ = 5.832″, and 035's worked
  `round(255·asinh(5)/asinh(10))` = 197; the curve's bytes worked by hand from its
  definition in FR-004 (`asinh`, 255 counts, `KNEE` 0.8, and γ from the slope rule, 337.2
  for US2-S1), each away from a half; the scenes' own values; and the README's words.
  No expected value comes from the code under test: no test reads `KNEE`,
  `FOCUS_GATE_MIN` or `MIN_STARS` for an expected value.

### User Story 1 - A sub that solves is not dropped for the gate's count (Priority: P1)

As the owner, at the telescope, I take short subs of a bright core and every sub that
plate-solves goes into the stack, whatever the focus region the console kept from another
night holds; and when the stack says `too few stars`, it means the sub did not solve.

**Why this priority**: The field night's core set stacked 6 of 23 good subs; the set it was
for cannot be taken live today.

**Independent Test**: `crates/finder/tests/console/stack_unmeasured.rs`, new. The `test`
gate's nextest command runs it; during development,
`cargo nextest run -p finder --locked --test console -E 'test(/^stack_unmeasured::|^stack_gate::/)'`.

**Acceptance Scenarios**:

1. **Given** the stand-in rig with the kept focus region and the next four star measures after the focus aid's answering too few stars, **When** a committed test posts `{}` to `/api/imaging/stack`, waits until `stacked` is at least 7, sends `DELETE /api/imaging/stack` and reads its answer, `stack.json` and the solver's `measure_log`, **Then** it asserts that the answer's `stack.dropped.too_few_stars` is 0 and every other dropped reason but `unprocessed` is 0, with `taken` equal to `stacked` plus `unprocessed`; that `stack.focus_median_arcsec` is 4.32 within 1e-9; that `stack.json`'s `reference.frame_id` is its first sub's `frame_id`, and its `stacked` subs, at least 7, are its first subs in order, the first four with no `focus_arcsec` and every later one with `focus_arcsec` 4.32 within 1e-9; and that every star measure after the focus aid's, at least 7, was of a 64-pixel-wide sub in the region x 20, y 16, 20 × 16.
2. **Given** the stand-in rig with no focus region kept, its first four star measures answering too few stars, its next seven answering 2.0, 2.0, 2.0, 2.0, 2.7, 2.0 and 2.7 px, and its twelfth solve answering `SolveError::TooFewStars { detail: None }`, **When** a committed test posts `{}` to `/api/imaging/stack`, waits until `last.frame_id` is at least 12, sends `DELETE /api/imaging/stack` and reads its answer, `stack.json` and the `measure_log`, **Then** it asserts that `stack.dropped.too_few_stars` is 1 and `stack.dropped.soft` 1, and `stack.focus_median_arcsec` is 4.32 within 1e-9; that `stack.json`'s first twelve subs are frames 1 to 12 in order, 1 to 10 `stacked`, 11 `soft` and 12 `too_few_stars`; that subs 1 to 4 and 12 have no `focus_arcsec`, subs 9 and 11 have 5.832 and subs 5 to 8 and 10 have 4.32, each within 1e-9; and that the first eleven star measures were of the whole sub, with no region.
3. **Given** the finder README, **When** a committed test reads it and joins its white space, **Then** it asserts that it holds ``- `too_few_stars`: the imaging solve found too few stars.`` and `A sub whose focus reading finds too few stars to count has no reading and is stacked as with the gate off; it is not one of the readings the median counts.`, and no longer holds `the solve or focus reading found too few stars`.

### User Story 2 - The stack's picture keeps the cores (Priority: P2)

As the owner, I take a set for the Orion Nebula's core and its picture on the page and in
`stack.png` shows the Trapezium's four stars apart, while a set taken for the faint
nebula looks as it does today.

**Why this priority**: The set was taken for the core and its data hold it; only the
picture hides it. It changes no data and no count.

**Independent Test**: `crates/finder/tests/console/stack_picture.rs`, new. The `test`
gate's nextest command runs it; during development,
`cargo nextest run -p finder --locked --test console -E 'test(/^stack_picture::|^stack_display::/)'`.

**Acceptance Scenarios**:

1. **Given** a grey picture holding 500 in its first 100 pixels, row by row from the top left, and 250, 1500, 3000, 6000 and 20000 at (10, 40), (20, 40), (30, 40), (40, 40) and (50, 40), **When** a committed test tones it with `display::tone_rolled`, **Then** it asserts that the pixels at (0, 0), (10, 40), (20, 40), (30, 40), (40, 40), (50, 40) and (60, 40) are exactly `[204, 204, 204]`, `[157, 157, 157]`, `[232, 232, 232]`, `[239, 239, 239]`, `[245, 245, 245]`, `[255, 255, 255]` and `[0, 0, 0]`.
2. **Given** a grey picture holding 500 in its first 100 pixels and 250 at (10, 40), **When** a committed test tones it with `display::tone_rolled`, **Then** it asserts that the pixels at (0, 0), (10, 40) and (60, 40) are exactly `[255, 255, 255]`, `[197, 197, 197]` and `[0, 0, 0]`.
3. **Given** a grey picture holding 400 over the 20 × 20 square from (22, 12), four stars of 30000 at (30, 20), (33, 20), (30, 23) and (33, 23), and saddles of 1200 at (31, 20), (32, 20), (31, 23), (32, 23), (30, 21), (30, 22), (33, 21) and (33, 22), **When** a committed test tones it with `display::tone_rolled` and with `display::tone`, **Then** it asserts that with `tone_rolled` each star is exactly `[255, 255, 255]`, each saddle `[204, 204, 204]` and (31, 21) `[131, 131, 131]`; and that with `tone` every star and every saddle is `[255, 255, 255]`.
4. **Given** the stand-in rig whose imaging camera is the synthetic one with each sub's samples rewritten as a scene, 40000 at columns 32 and 33 of rows 24 and 25, 3000 over columns 26 to 39 of rows 18 to 31 around them, and 1000 elsewhere, **When** a committed test posts `{}` to `/api/imaging/stack`, waits until `stacked` is at least 2, sends `DELETE /api/imaging/stack` and decodes `runs/<id>/stack.png`, **Then** it asserts that in each of its three channels at least 1 and at most 4 pixels are 255.
5. **Given** the finder README, **When** a committed test reads it and joins its white space, **Then** it asserts that it holds `Values brighter than that span's white, which a plain stretch would clip, are rolled into the top fifth of the range up to the stack's brightest value, so star cores and a bright nebula's core keep their shape.` and `its brightest values rolled as the page's are.`

### Edge Cases

- **The kept focus region lies outside the sub** (a region of interest that misses it):
  the gate reads the whole sub, as 035 FR-022 says; too few stars there is no reading
  too.
- **Every sub of a set has too few stars to count**: every one that solves is stacked;
  `focus_median_arcsec` stays absent and nothing is judged `soft`.
- **The star measure fails** (any solver error but too few stars): `solver_failed`, as
  today. **Far out**: `soft`, as today, however few readings are known.
- **The gate off** (`focus_gate: false`): no measure, as today.
- **A sub that does not solve** for too few stars: `too_few_stars`, a solve miss (035
  FR-025), as today; the only `too_few_stars` left.
- **A picture with no value above today's white** (a flat field, or more than 0.1 % of
  the picture at its brightest value): today's picture, byte for byte (US2-S2).
- **A picture with no covered pixel**: black, as today.
- **A single hot pixel as the brightest value**: it sets the top of the roll, so the
  brighter values between the white and it are compressed further; nothing is clipped,
  and the picture below today's white is as it is today. Calibration's bad-pixel map,
  rejection and the live picture's block reduction make one rare.
- **Stars clipped at the sensor's top in every sub** (the 5 s set): their stacked value is
  the stack's brightest; they show white, each its own disc, with the nebula between
  them below white.
- **Gains**: the top of the roll is taken after the gains, so a raised channel rolls
  with the others.

## Requirements *(mandatory)*

### Functional Requirements

This spec changes these requirements of 035 (`specs/035-live-stack/spec.md`):

- 035 FR-022 (`specs/035-live-stack/spec.md:2231`) says, in part: "A sub with too few
  stars to measure SHALL be dropped as `too_few_stars`, and one whose measure fails as
  `solver_failed`." FR-001 replaces the first half; the second stands.
- 035 FR-029 (`specs/035-live-stack/spec.md:2272`) says the picture is made by "`reduce`
  of its sums and weights to at most 1920 wide, then `background`, `tone` and a JPEG
  through 031's `preview::jpeg`". FR-005 puts `tone_rolled` in `tone`'s place.
- 035 FR-037 (`specs/035-live-stack/spec.md:2327`) says "`stack.png` SHALL be written:
  `display::render` of the stack, the picture of FR-026 to FR-028, at the stack's full
  size, with the stack's gains and stretch, 8 bits a channel." FR-005 makes it the
  picture of FR-026, FR-027 and FR-004 of this spec.
- 035's owner decision 8 (`specs/035-live-stack/spec.md:620`), the focus gate, is
  amended by owner decision 1 for a reading with too few stars.

035 FR-017's twelve reasons, FR-019, FR-024's queue, FR-025's misses and FR-028's `tone`
stand unchanged.

- **FR-001**: Unless `focus_gate` is false, a sub that solved and whose focus reading 033's
  `focus::read` answers unmeasurable for too few stars, whatever their count, SHALL have no
  focus reading and SHALL go on as a sub does with the gate off: it SHALL NOT be dropped
  for it, SHALL have no `focus_arcsec` in `last` or in `stack.json`, and SHALL NOT be one
  of the readings whose median the 30 % test and `focus_median_arcsec` use. Where the
  reading is taken (the kept focus region when it lies inside the sub, else the whole
  sub), `soft` for a reading far out or more than 1.3 times the median of 5 or more
  readings, and `solver_failed` for a measure that fails, SHALL stay as 035 FR-022 has
  them (owner decisions 1 and 4, owner approval 1).
- **FR-002**: `too_few_stars` SHALL be counted only for a sub whose imaging solve ended
  `TooFewStars`; the view, `stack.json`, MCP `get_stack` and the page SHALL carry no new
  key, reason or word for a sub with no focus reading (owner decision 2, owner approval
  2).
- **FR-003**: In `crates/finder/README.md`'s `## Live stack`, the dropped reason
  `too_few_stars` SHALL read ``- `too_few_stars`: the imaging solve found too few stars.``,
  and the `soft` line SHALL end, after its sentence on where the reading is taken,
  `A sub whose focus reading finds too few stars to count has no reading and is stacked as with the gate off; it is not one of the readings the median counts.`
  (owner approval 4).
- **FR-004**: `display::tone_rolled(reduced, planes, gains, stretch)` and `display::KNEE`,
  0.8, SHALL be added. With m each channel's median and `span` today's span, both as 035
  FR-028 takes them, and `top` the largest covered value less its channel's median over
  the three channels, all after the planes and gains: when `top` is at most `span`,
  `tone_rolled` SHALL answer exactly what `tone` answers; otherwise each covered value v,
  less its channel's m, SHALL be written as `round(255·y)` with
  y = `KNEE·asinh(stretch·max(v/span, 0))/asinh(stretch)` up to `span`, and above it
  y = `KNEE + (1 − KNEE)·asinh(γ·u)/asinh(γ)` with u = min((v − span)/(top − span), 1),
  where γ is the one with γ/asinh(γ) = `KNEE·stretch/(√(1 + stretch²)·asinh(stretch))·(top − span)/((1 − KNEE)·span)`,
  found to a relative 1e-6 or better, and the straight line y = `KNEE + (1 − KNEE)·u`
  when that ratio is at most 1. A pixel not covered SHALL be black. `display::tone` and
  `display::render` SHALL keep their bytes (owner decision 3, owner approval 3).
- **FR-005**: The stack's picture of 035 FR-029, kept and served as the live JPEG and
  shrunk for MCP's `get_stack`, and `stack.png` of 035 FR-037 SHALL be made with
  `tone_rolled` in `tone`'s place, with the stack's gains and stretch; nothing saved in
  `stack.fits` changes (owner decision 3).
- **FR-006**: In `## Live stack`, the display paragraph SHALL add, after its sentence on
  the span and the `asinh` curve, `Values brighter than that span's white, which a plain stretch would clip, are rolled into the top fifth of the range up to the stack's brightest value, so star cores and a bright nebula's core keep their shape.`,
  and the `stack.png` sentence SHALL end `with the final gains, background removal and stretch, its brightest values rolled as the page's are.`
  (owner approval 4).

### Key Entities

- **Focus reading** (`GLOSSARY.md`): a gated sub has one or none; none is not a drop.
- **Rolled picture**: the stack's picture with today's curve up to today's white at
  `KNEE` of the range and the brighter values rolled into the rest.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario has a committed test that asserts it, and the
  `lint` and `test` gates pass.
- **SC-002**: No existing test, golden, fixture, `scripts/ci/` file, `.github/` file,
  `CODEOWNERS` entry or `ergane.yaml` is edited, but for owner approval 1's two literals;
  the only other edits to existing test files are the two `mod` lines of
  `crates/finder/tests/console/main.rs`. Every other existing test passes unchanged
  (plan.md § Shapes that existing tests pin).
- **SC-003**: A set whose kept focus region holds too few stars to count stacks every sub
  that solves (US1-S1), and `too_few_stars` counts only subs that did not solve (US1-S2).
- **SC-004**: Four stars on brighter saddles stay apart in the picture, where today's
  stretch makes them one white blob (US2-S3), and a picture with nothing above today's
  white is today's (US2-S2).

## Assumptions

- **Earlier features are in place.** Every spec in `depends_on_landed` has landed. Every
  citation here was read at 21d5354a. This spec is re-anchored at its flip on whichever of
  065, 066 and 067, drafted beside it, has landed by then (plan.md § Prerequisites).
- **The stand-in rig and the scripted solver stand for the camera and ASTAP** in the
  gates; the probe's harness ran the real imaging solver on the field night's subs, which
  are never committed.
- **Out of scope:**
  - registration: the night's 0.5 s subs all solved with the stack's last-solve hint;
  - the imaging focus aid's search and measure (`focus::find_region`, `focus::read`),
    which 066 changes; this spec changes no rule of 033's;
  - the steering, its latency and the `behind` queue rule (035 FR-024), which the tracking
    work owns; this spec adds no time to a sub;
  - a second picture, a page control for the picture, and a stretch by exposure (owner
    decision 3's other options);
  - HDR blending of two sets, and any change to `stack.fits`.
- **The factory's gates and CI:** the gates are `lint` and `test`, copied in plan.md
  § Verification. CI's jobs run on each pull request and in the merge queue, but they are
  not gates the judge sees, so no scenario's Then clause rests on them.

## Work Graph

```yaml
US1:
  depends_on: []
  implements: [FR-001, FR-002, FR-003]
US2:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-004, FR-005, FR-006]
```

Two stories, each under 60 % of 65,536 B (39,321 B) at 1.35 times its probe size (plan.md
§ Plan traps 1): US1 the gate, 12,283 B on the probe; US2 the picture, 16,739 B. US2 merges
after US1: both write `crates/finder/src/imaging/stack/service.rs`, the README's
`## Live stack` and `crates/finder/tests/console/main.rs`. Plain `depends_on` would order
them without putting US1's code in US2's base. The picture's story stands alone so that
the owner's reaction to the mockups (owner decision 3) folds into it without touching
US1.
