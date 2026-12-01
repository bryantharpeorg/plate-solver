---
state: ready
depends_on_landed: ["030-imaging-camera-link", "033-focus-reading-and-aid", "035-live-stack", "042-imaging-run-page-and-mcp", "059-stack-stops-at-a-count", "060-goto-and-track-follow-a-planet"]
# Drafted 2026-11-30 against `main` at 21d5354a, at the owner's ask of 2026-11-30 ("triage
# all": draft every spec the operator seat's triage of a field night proposed; this is its
# row 5, field finding N12, with row 6, the stack picture), and folded the same day after
# a cynical review (round 1: 0 blockers, 3 majors, 7 minors), which also added the night
# picture the owner was shown on 2026-11-30 as a proposal (US3). From a probe on the
# branch `probe/068` cut from 21d5354a (tip 20b5106a): N12 reproduced on the factory's
# stand-in rig, the gate's five options and the picture's eight rules measured on the
# field night's subs and stacks with the repository's own code and the real imaging
# solver, the night picture measured on 22 real pictures of the three kinds the page
# shows, and the three stories built with every `lint` and `test` gate command passing at
# the tip (plan.md § What was run and what was read). Probe round 1 then built the three
# stories from this trio alone on `probe/068-r1` (from 3a0cf290, tip 36205773): 0 blocking
# and 4 clarity defects, folded the same day (US2-S7's γ, US2-S8, a third pixel in US2-S2
# and US1-S4), each new scenario proven on `probe/068-r1` at 246f928e. Every `path:line`
# here was read at 21d5354a. The owner answered the five decisions with their
# recommendations, which differ from the draft's on decisions 1 and 3, and flipped it to
# `ready` on 2026-11-30 ("All 5 recs, flip"). 030 is named for the stand-in rig's synthetic imaging camera; 033
# for the focus reading the gate takes; 035 for the stack, whose FR-022, FR-029 and
# FR-037 this spec changes; 042, 059 and 060 because each last changed on `main` a file
# this spec writes (plan.md § Refinement Record).
---

# Feature Specification: The Live Stack Keeps the Subs That Solve, and Its Picture Keeps the Cores

**Feature Branch**: `068-stack-keeps-solved-subs-and-cores`

**Created**: 2026-11-30

**Status**: Draft

**Input**: On a field night the owner took a set of 0.5 s subs for the Orion Nebula's core.
Every one of its 23 subs plate-solved, yet the live stack dropped 17 of them as
`too_few_stars` and stacked 6. The drops did not come from registration: the stack's focus
gate, on by default, measured each solved sub in the focus region the console kept, a tile
the focus aid had found on M42 itself three nights before (frame 728, 6 stars, in subs of
3 to 5 s), and dropped the sub when that tile held fewer than 5 stars. At 0.5 s the same
tile held 4; the whole frame held more than 70. The cause is the shorter sub, not a stale
target. One reason word covers "too few stars to solve" and "the focus tile had fewer than
5 stars", so the field read N12 as registration. The same night's 90 × 1 s set, taken for
the core too, stacked a `stack.fits` that splits the Trapezium's four stars cleanly, but
its `stack.png` showed the core as one white blob: the picture's single stretch, made for
faint nebulosity, clips everything above the brightest 0.1 % of the picture. And at night
the page turns every picture red by luminance, and red is about a fifth as bright as white
on a screen, so a picture's faint half drops out (the owner, 2026-11-30). Make a solved
sub stay in the stack when the gate cannot count its stars, say plainly what
`too_few_stars` means, let the stack's picture show what the set was taken for, and let a
picture's faint half show at night.

## Clarifications

### Session 2026-11-30 (the probe on `main` at 21d5354a, and fold round 1)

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
  and 2 stacked; and 72 to 74 stars over the whole sub).
- Q: Does N12 reproduce on the factory's rig? → A: Yes (run). On the stand-in rig, with the
  focus aid's tile (1, 1) kept and later star measures answering too few stars, `main`'s
  stack dropped those solved subs as `too_few_stars` (US1-S1 fails on `main` with
  `dropped.too_few_stars` 6 where it expects 0, and US1-S2 with 5 where it expects 1).
- Q: Is a sub the kept region cannot count a good sub? → A: Not always, and not by chance
  (run). In the night's 1 s set the region held too few stars on 3 of 47 subs, and one of
  them, sub 2681, is the set's softest: 13.6 px over the whole sub, 1.33 times the
  median, and the set's fewest stars over the whole sub, 71 against a median of 87. A
  softer star has a lower peak, so fewer stars pass the measure's threshold; far out of
  focus, ASTAP finds no star at all on a donut (field finding N3). So a gate that gives no
  reading where the region is sparse misses exactly the subs it is for, and the whole
  sub, read where the region fails, catches 2681 as `soft`. Owner decision 1.
- Q: Where should the gate read, and what does each choice cost? → A: Measured on the
  night's subs (run, plan.md § What was run): the whole sub counts 71 to 134 stars on every
  M42 sub but its read takes 0.8 to 1.3 times the sub's own imaging solve, against 0.03 to
  0.12 for the kept tile. Reading the whole sub only where the kept region cannot be
  measured gives the whole sub's outcome on every set at the kept tile's cost wherever
  the tile holds 5 stars; its price falls on short subs over a sparse tile. Owner
  decision 1.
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
- Q: Can one picture show both the faint nebula and the core, with no price on the faint
  parts? → A: Yes, on the night's three stacks (run, plan.md § What was run). Today's curve
  is kept, byte for byte, for every pixel whose brightest channel is at most half today's
  white; a brighter pixel's brightest channel rises from there to the top of the range only
  at the stack's brightest value, and its other two channels keep their share of it, so
  the pixel keeps its colour. In the 1 s and 5 s stacks the Trapezium's four stars stand
  apart, at least 23 and 21 counts above the dimmest point between any two, with the
  nebula round them in its colour; 99.6 % to 99.95 % of every picture's channel values
  below today's white are today's. Its price: the 0.13 % to 0.54 % of pixels brighter than
  half today's white are drawn darker than today, today's white itself at 219 to 224
  instead of 255, and star cores show their own colour where today they are white. The
  draft's alternative, today's curve scaled to 0.8 with the rest rolled into the top fifth,
  splits the stars too but draws every picture with a star a fifth dimmer below today's
  white. Owner decision 3.
- Q: Why is the faint half lost at night, and where should the cure live? → A: At night
  `[data-theme="night"] .photo` takes the `#red-only` filter
  (`crates/finder/web/src/index.css:118`, `crates/finder/web/index.html:30`), whose matrix
  puts luminance into red with white at 0.875 (`crates/finder/web/index.html:31`), and red
  is about a fifth as bright as white on a screen. On 22 real pictures of the three kinds
  it filters (run, plan.md § What was run: the stack's picture, the imaging frame's preview
  and the finder camera's live photo) every picture's sky, its median luminance, lies at 0
  to 0.028, because each picture's own making already puts the sky near black: the stack's
  and the preview's stretch from their medians (`crates/finder/src/imaging/preview.rs:58`),
  and the finder camera's photo is its 8-bit frame box-averaged, with no stretch
  (`crates/scope-node/src/preview.rs:21`), its sky dark as the camera gives it. So one
  black point at 0.03 of luminance, then a square root to the same white, keeps every sky
  black and shows two and a half to three times as many pixels at a visible red on the
  M42 stacks, 1.6 to 2.6 times on the previews, in the page's own filter with fixed numbers. A black point taken from each picture's own luminance fails
  on the finder's photo, whose non-zero pixels are mostly stars. Owner decision 5.
- Q: Does the picture change touch the page? → A: US2 does not: the console makes the
  live JPEG and `stack.png` itself
  (`crates/finder/src/imaging/stack/service.rs:780`,
  `crates/finder/src/imaging/stack/service.rs:723`), and the page, MCP's `get_stack` and the
  files show what it makes. US3 changes the page's night filter only: two filter primitives
  in `crates/finder/web/index.html` and its build, no component.

### Session 2026-11-30 (the owner's answers and the flip)

- Q: The five decisions, and the flip? → A: The owner: "All 5 recs, flip". Each decision
  takes its recommendation: 1 (e), 2 (a), 3 (h), 4 (a), 5 (a); the spec goes to `ready`
  with every owner approval it lists (1 to 5). The owner saw the recommended pictures on
  the mockup canvas first.

## Owner decisions

The owner answered all five on 2026-11-30 with their recommendations ("All 5 recs,
flip"). Each keeps its options and its evidence; the scenarios and the record are
written to the answers. One general rule is behind decisions 1, 2 and 4: **the
focus gate drops only a sub it judged soft** (or whose measure failed), reading the whole
sub wherever the kept region cannot be measured; a solved sub with too few stars even
there has no focus reading, as with the gate off, so no new reason word, key or page line
is needed and `too_few_stars` keeps one meaning, the imaging solve's. One general rule is
behind decision 3: **the picture clips nothing the stack holds and changes nothing below
half today's white**. One is behind decision 5: **at night the sky stays black and the
rest is lifted, in the one filter every photograph already takes**.

1. **The gate's rule for a solved sub whose kept region it cannot count** (FR-001,
   FR-002). Answered by the owner on 2026-11-30, as recommended: (e): **widen 035 FR-022's own fallback**: the gate reads the kept
   focus region when it lies inside the sub, and the whole sub when it does not or when the
   region holds too few stars to measure; a sub with too few stars even over the whole sub
   has no focus reading and is stacked as with the gate off; a reading from either is
   judged by 035's rule (`soft` far out or above 1.3 times the median of 5 or more), and a
   measure that fails on either read is `solver_failed`. Evidence (run, the probe's
   harness with the real imaging solver on the night's subs, the gate's order applied;
   plan.md § What was run): the 0.5 s subs, 4 kept: today 2 stacked and 2 `too_few_stars`,
   (e) 4 stacked, the whole sub read on 2 of 4 (on 17 of the night's 23); the 1 s set, 47
   subs: today 43 stacked, 3 `too_few_stars`, 1 `soft`, (e) 45 stacked and 2 `soft` (2761
   and 2681), the whole sub read on 3; the first 5 s set, 60 subs, and the Pleiades sub:
   all stacked, no whole-sub read. Its cost per sub, as a share of the sub's own solve
   (mean): 0.69, 0.12, 0.04 and 0.03 on the four sets, against 0.11, 0.06, 0.04 and 0.03
   for today's tile. Its price falls on short subs over a sparse tile: at 1 s it adds about
   0.06 of a solve to the average sub, so `behind`, already 40 of 138 subs that night, would
   take about 2 more (inferred); in a long 0.5 s set it would raise the share lost
   `behind` from about a quarter under (a) to nearly two fifths (inferred from the night's
   1 s worker shares; plan.md § What was run). Instead: (a) **no reading, the sub goes
   on**, today's region rule: 4, 46 (1 `soft`), 60 and 1 stacked, no added cost, but it
   stacks sub 2681, the 1 s set's softest, which (b), (c) and (e) drop, and on the N12 set
   the gate would measure 6 of 23 subs: a gate blind exactly where focus fails; (b) **the
   whole sub always**: (e)'s outcomes, steadier readings on 5 s subs (median absolute
   deviation 2.0 % against 4.2 %), but 1.19, 0.84, 0.81 and 0.19 of a solve on every sub;
   (c) **the best tile of the set's own reference sub**: (e)'s outcomes at 0.67, 0.35,
   0.04 and 0.10 of a solve a sub after a nine-tile search on the reference sub (0.33 to
   1.63 of a solve), and its best tile can hold 5 stars, so (a)'s rule is still needed;
   (d) **today's rule**: N12 stays. No option changes 035's queue rule.
2. **The word** (FR-002). Answered by the owner on 2026-11-30, as recommended: (a): **no new word**: `too_few_stars` is counted only
   for a sub whose imaging solve found too few stars, so the page's `too few stars`
   (`crates/finder/web/src/components/StackBlock.tsx:8`), MCP's `get_stack`, the view and
   `stack.json` mean what the field read them as; a gated sub with no reading is a
   stacked sub with no `focus_arcsec` in `last` and in `stack.json`, which with
   `options.focus_gate` true says it was not measured. With decision 1 (e) such a sub needs
   fewer than 5 stars over the whole sub: none of the 112 sampled subs of the night.
   Evidence: the probe's US1 changes no key and no page file, and the page's tests that pin
   the words `too few stars` (`crates/finder/web/src/components/StackBlock.test.tsx:200`,
   `crates/finder/web/src/components/ImagingRunBlock.test.tsx:159`) pass unchanged.
   Instead: (b) **a count `focus_unmeasured`** beside `dropped` in the view and
   `stack.json`, with a page line `N without a focus reading`: worth its key only under
   decision 1 (a), where 17 of N12's 23 subs would be unmeasured; (c) **a drop reason
   `focus_unmeasured`**: the word is honest, but the good subs are still dropped;
   (d) **the page's words `too few stars to solve`**: clearer, but it replaces literals in
   two existing page tests for a meaning (a) already makes true.
3. **The picture's rule and look** (FR-004, FR-005). Answered by the owner on 2026-11-30, as recommended: (h): **one picture that
   keeps today's bytes below half today's white and each brighter pixel's colour**:
   `SHOULDER` 0.5; a pixel whose brightest channel is above half today's white has that
   channel rise from today's curve there to 255 at the stack's brightest value, with the
   slope matched, and its other two channels keep their share of it under today's curve
   without its clamp; with nothing above today's white, today's picture byte for byte. For
   the live JPEG and `stack.png` alike, with the observer's gains and stretch as today. The
   rule is the drafter's own, display only, and is approved with the flip (owner approval
   3); a live stacker's display keeping the Trapezium resolved is in the survey
   (`docs/research/2026-11-15-imaging-camera.md:373`). Evidence (run, the night's three
   stacks through the repository's own reduce, background and curves; plan.md § What was
   run): the four Trapezium stars stand apart in the 1 s and 5 s stacks, the darkest point
   between any two at least 23 and 21 counts below the dimmer star (today: 0); the nebula
   round them keeps its colour (34 counts between channels against today's 29); 99.59 %,
   99.64 % and 99.95 % of the three pictures' channel values below today's white keep
   today's bytes, and their median ratio to today's is 1.000. **Its price**: the 0.54 %,
   0.51 % and 0.13 % of pixels whose brightest channel passes half today's white are drawn
   darker than today, today's white itself at 219, 224 and 221 instead of 255, and the
   nebula round the Trapezium has less spread in brightness (8.5 to 10.7 counts against 22
   to 23); star
   cores show their own colour, with colour fringes from the camera's mosaic, where today
   they are white. Instead: (a) **today's curve scaled to `KNEE` 0.8 below today's white,
   the clipped values rolled into the top fifth** (the draft's, the mockups' "Proposed"):
   the stars apart (at least 13 and 11 counts) with the nebula's spread kept, but every
   real picture is drawn a fifth dimmer below today's white (median ratio 0.80 on all
   three; up to 51 counts at the white), and only a picture whose brightest values tie at
   its white is today's; at `KNEE` 0.9 a tenth dimmer, the stars less clearly apart (6 and
   5 counts); (g) **the same shoulder on each channel alone**: today's bytes below half the
   white too, the stars apart (13 and 10 counts), but the nebula round the core washes to
   grey (16 to 18 counts between channels); at 0.3 of the white the stars are clearer (22 and 17)
   and the nebula greyer still; (b) **a second picture for the core**, white at the
   brightest value, with a page control: two pictures and a page change; (c) **a stretch
   chosen by the set's exposure**: needs a number of seconds in the stack, which 035 FR-019
   forbids there; (d) **a white control on the page**: a field and a choice at the
   telescope; (e) **a white at the brightest value with the strength fitted**: washed the 1 s
   picture grey at any strength; (f) **today's picture**.
4. **Whether the gate's default changes for short subs** (FR-001). Answered by the owner on 2026-11-30, as recommended: (a):
   **unchanged, on for every exposure**: with decision 1 (e) the gate no longer drops a
   solved sub for a count. Instead: (b) **off below an exposure**: a number of seconds in
   the stack, which 035 FR-019 forbids there; (c) **off by default**: the field's `soft`
   drops would then need the observer to ask for the gate; (d) **the gate's read skipped
   while another sub waits**: no seconds, and it would remove decision 1 (e)'s price on short
   subs exactly when subs come fast, but it is the `behind` rule's business, which the
   tracking work owns (plan.md § Interplay); this spec names it to them.
5. **The night picture** (FR-007, FR-008). Answered by the owner on 2026-11-30, as recommended: (a): **in the page's `#red-only`
   filter, with fixed numbers**: after today's luminance-to-red matrix, luminance at or
   below 0.03 is black and the rest rises as a square root to today's white, 0.875; night
   only and automatic, for every photograph the filter already takes (the stack's picture,
   the imaging frame's preview, the finder camera's live photo, thumbnails and the survey
   view); Hold to see colour as it is. Evidence (run, 22 real pictures: 8 finder live
   photos, 7 imaging previews and 7 stack pictures; plan.md § What was run): every sky is
   at 0 to 0.028 of luminance, so 0.03 keeps every sky at 0 red, where 0.02 already lifts
   the Pleiades stack's sky; the share of pixels at a visible red, 32 of 224 or more, rises
   from 4.1–4.8 % to 10.2–13.7 % on the M42 stacks (0.5 % to 6.2 % on the Pleiades), from
   0.4–4.2 % to 0.7–10.8 % on the imaging previews, and from 0–0.50 % to 0–0.74 % on the finder's photos; the curve's
   white stays at 0.875, under the night ink. Instead: (b) **a night picture the console
   makes from each picture's own sky level** (the 60th percentile of its non-zero
   luminance, the 11-30 proposal): that level runs from 0.004 to 0.729 and fails on the
   finder's photos, whose non-zero pixels are mostly stars (on one it hides stars: 0.33 %
   visible against today's 0.47 % and the fixed rule's 0.53 %), and it needs three
   producers (the stack's display, the imaging preview and the scope node's live photo,
   which is made on the node) and a page that asks for it; (c) **the page works out each
   picture's sky in a canvas**: page only, but work per picture that no picture measured
   needed; (d) **today's filter**; (e) **a square root with no black point**: it lifts
   the sky and the stack's footprint with the rest. The zoom of the 11-30 proposal is not
   in this spec.

## Owner approvals

Flipping this spec to `ready` approves the answers to owner decisions 1 to 5 and the
following. Each is named in the FR that makes it.

1. **Two literals of an existing test replaced** (FR-001, Principle II): in
   `crates/finder/tests/console/stack_gate.rs`, `focus_measure_failures_far_out_and_disabled_gate`
   (`crates/finder/tests/console/stack_gate.rs:403`) and
   `a_focus_failure_and_other_solver_errors_do_not_add_misses`
   (`crates/finder/tests/console/stack_gate.rs:650`) each assert
   `assert_eq!(end.dropped.too_few_stars, 1);` for a solved sub, with no focus region
   kept, whose third star measure answers too few stars
   (`crates/finder/tests/console/stack_gate.rs:413`,
   `crates/finder/tests/console/stack_gate.rs:661`); each `1` becomes `0`. Nothing else in
   either test changes; they go on asserting the failed measure's `solver_failed`, the
   far-out `soft`, the disabled gate and the misses' hint.
2. **The meaning of `too_few_stars`** (FR-002): in the view, `stack.json`, MCP `get_stack`
   and the page, the imaging solve's alone.
3. **New public API in `crates/finder`'s library, and the picture's rule** (FR-004):
   `finder::imaging::stack::display::tone_rolled` and
   `finder::imaging::stack::display::SHOULDER`, a curve of the drafter's own for display
   only. No existing signature changes; `display::tone` and `display::render` keep their
   bytes.
4. **The finder README** (FR-003, FR-006): the dropped reasons' `too_few_stars` and `soft`
   lines and the display paragraph and `stack.png` sentence of `## Live stack`.
5. **The night edition's photographs** (FR-007, FR-008): every photograph at night takes
   the night picture, and `DESIGN.md`'s sentence on the `#red-only` filter says so.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** US1's and US2's scenarios run in
  `cargo nextest run --workspace --all-targets --all-features --locked`, the `test` gate's
  first command, each test in its own process. US3's run in the `test` gate's page
  commands in `crates/finder/web`: `npm test` (Vitest, under jsdom) and `CI=1 npm run e2e`
  (Playwright in Chromium, against the release console it builds and starts, the page at
  `/` of its first server).
- **The stand-in rig** is `stand_in_rig(name, solver, camera)` of
  `crates/finder/tests/console/stack_loop.rs:268`: the console, served by `finder::router`,
  over a scope node whose imaging camera is the synthetic one, 64 × 48 RGGB at 16 bits
  (`crates/scope-node/src/imaging/synthetic.rs:125`,
  `crates/scope-node/src/imaging/synthetic.rs:126`; its samples' rule at
  `crates/scope-node/src/imaging/synthetic.rs:62`) unless the scenario gives its own
  camera, 1 s subs, an imaging folder of its own, and the scripted imaging solver `solver`,
  `ScriptedSolver::new()` (`crates/finder/tests/console/stack_loop.rs:75`), which answers
  every sub one standing solve at 2.16″ a pixel and every star measure 50 stars at 2.0 px
  unless its `measure_script` (`crates/finder/tests/console/stack_loop.rs:69`) names an
  answer for the n-th measure, counted from 1 over the console's whole life; its
  `measure_log` (`crates/finder/tests/console/stack_loop.rs:70`) records each measure's
  frame width and region as the measure starts, and its `measure_wait`
  (`crates/finder/tests/console/stack_loop.rs:71`), zero unless a test sets it, is how long
  each measure then waits in the rig's time before it answers. **A star measure of too few
  stars** is the answer `Err(SolveError::TooFewStars { detail: Some("4 stars") })`.
  **The kept focus region** is the one 033's focus aid keeps when
  `POST /api/imaging/focus` is sent `{"tile":{"col":1,"row":1}}`, read back once the aid's
  view shows a reading and `DELETE /api/imaging/focus` has stopped it: x 20, y 16, 20 × 16 in sensor pixels, as
  `crates/finder/tests/console/stack_gate.rs:697` finds it. A request is sent as
  `crate::support::live::request` sends one; **waits until** means reading the stack's view
  every 100 ms, as `wait_stack` (`crates/finder/tests/console/stack_loop.rs:302`) does,
  under `#[tokio::test(start_paused = true)]`, within 300 s of paused time. `stack.json`
  is the stack's, in `runs/<id>/` under the rig's imaging folder, `<id>` the stack's
  `id`.
- **The scene camera** wraps the stand-in's synthetic camera and rewrites each sub's
  samples before the console reads them: 40000 at columns 32 and 33 of rows 24 and 25 (the
  star), 3000 over columns 26 to 39 of rows 18 to 31 around them, and 1000 elsewhere.
- **A grey picture** is a 64 × 48 `display::Reduced`, every pixel covered, all three
  channels equal, 0 but where the scenario says, toned with flat planes (a, b and c 0),
  gains `[1.0, 1.0, 1.0]` and stretch 10. In it today's white, the 99.9th percentile by
  034's lower-order statistic (`crates/finder/src/imaging/calibration.rs:162`), is the
  3,068th of the 3,072 values, the fifth from the top.
- **Oracles.** The scripted solver's answers; the worked arithmetic of 035's standing
  solve, 2.0 px × 2.16″ = 4.32″ and 2.7 px × 2.16″ = 5.832″, and 035's worked
  `round(255·asinh(5)/asinh(10))` = 197; the curve's bytes worked by hand from its
  definition in FR-004 (`asinh`, 255 counts, `SHOULDER` 0.5, and γ from the slope rule,
  838.7 for US2-S1, 481.3 for US2-S3 and 92.0 for US2-S7 and US2-S8), each at least 0.1
  from a half;
  the night filter's bytes worked by hand from FR-007 and SVG's definitions of its
  primitives; the scenes' own values; and the README's and `DESIGN.md`'s words. No
  expected value comes from the code under test: no test reads `SHOULDER`,
  `FOCUS_GATE_MIN` or `MIN_STARS` for an expected value, and no page test reads the
  filter's numbers for an expected byte.

### User Story 1 - A sub that solves is not dropped for the gate's count (Priority: P1)

As the owner, at the telescope, I take short subs of a bright core and every sub that
plate-solves goes into the stack unless its focus is soft, whatever the focus region the
console kept holds; and when the stack says `too few stars`, it means the sub did not
solve.

**Why this priority**: The field night's core set stacked 6 of 23 good subs; the set it was
for cannot be taken live today.

**Independent Test**: `crates/finder/tests/console/stack_unmeasured.rs`, new. The `test`
gate's nextest command runs it; during development,
`cargo nextest run -p finder --locked --test console -E 'test(/^stack_unmeasured::|^stack_gate::/)'`.

**Acceptance Scenarios**:

1. **Given** the stand-in rig with the kept focus region, and the star measures after the focus aid's, counted from 1, answering too few stars at the 1st, 2nd, 3rd, 5th, 7th and 11th and 2.7 px at the 12th, **When** a committed test posts `{}` to `/api/imaging/stack`, waits until `stacked` is at least 8, sends `DELETE /api/imaging/stack` and reads its answer, `stack.json` and the solver's `measure_log`, **Then** it asserts that the answer's `stack.dropped.too_few_stars` is 0 and `stack.dropped.soft` 1, every other dropped reason but `unprocessed` 0, and `taken` equal to `stacked` plus `soft` plus `unprocessed`; that `stack.focus_median_arcsec` is 4.32 within 1e-9; that `stack.json`'s `reference.frame_id` is its first sub's `frame_id`, and its subs before the first `unprocessed` one, at least 9, are all `stacked` but the 7th, which is `soft`, the 1st with no `focus_arcsec`, the 7th with 5.832 and every other with 4.32, each within 1e-9; and that the star measures after the focus aid's, at least 13, were each of a 64-pixel-wide sub, the 2nd, 4th, 6th, 8th and 12th over the whole sub with no region and every other in the region x 20, y 16, 20 × 16.
2. **Given** the stand-in rig with no focus region kept, its first four star measures answering too few stars, its next seven answering 2.0, 2.0, 2.0, 2.0, 2.7, 2.0 and 2.7 px, and its twelfth solve answering `SolveError::TooFewStars { detail: None }`, **When** a committed test posts `{}` to `/api/imaging/stack`, waits until `last.frame_id` is at least 12, sends `DELETE /api/imaging/stack` and reads its answer, `stack.json` and the `measure_log`, **Then** it asserts that `stack.dropped.too_few_stars` is 1 and `stack.dropped.soft` 1, and `stack.focus_median_arcsec` is 4.32 within 1e-9; that `stack.json`'s first twelve subs are frames 1 to 12 in order, 1 to 10 `stacked`, 11 `soft` and 12 `too_few_stars`; that subs 1 to 4 and 12 have no `focus_arcsec`, subs 9 and 11 have 5.832 and subs 5 to 8 and 10 have 4.32, each within 1e-9; and that the first eleven star measures were of the whole sub, with no region.
3. **Given** the finder README, **When** a committed test reads it and joins its white space, **Then** it asserts that it holds ``- `too_few_stars`: the imaging solve found too few stars.`` and `it is taken in the console's kept focus region when that region lies inside the sub and holds enough stars to measure, otherwise over the whole sub. A sub with too few stars to measure even over the whole sub has no focus reading and is stacked as with the gate off; it is not one of the readings the median counts.`, and no longer holds `the solve or focus reading found too few stars`.
4. **Given** the stand-in rig with the kept focus region, the first star measure after the focus aid's answering too few stars and every star measure after the aid's waiting 30 s (`measure_wait`), **When** a committed test posts `{}` to `/api/imaging/stack`, waits until the `measure_log` holds two measures after the aid's, and sends `DELETE /api/imaging/stack` within a 1 s `tokio::time::timeout`, **Then** it asserts that the second measure after the aid's had no region, that the answer came within 1 s, that `stack.stacked` is 0 and that `stack.dropped.unprocessed` is at least 1.

### User Story 2 - The stack's picture keeps the cores (Priority: P2)

As the owner, I take a set for the Orion Nebula's core and its picture on the page and in
`stack.png` shows the Trapezium's four stars apart in the nebula's colour, while every
part of a picture fainter than half today's white is drawn exactly as today.

**Why this priority**: The set was taken for the core and its data hold it; only the
picture hides it. It changes no data and no count.

**Independent Test**: `crates/finder/tests/console/stack_picture.rs`, new. The `test`
gate's nextest command runs it; during development,
`cargo nextest run -p finder --locked --test console -E 'test(/^stack_picture::|^stack_display::/)'`.

**Acceptance Scenarios**:

1. **Given** a grey picture holding 500 in its first 100 pixels, row by row from the top left, and 250, 1500, 4000, 6000 and 20000 at (10, 40), (20, 40), (30, 40), (40, 40) and (50, 40), **When** a committed test tones it with `display::tone_rolled`, **Then** it asserts that the pixels at (0, 0), (10, 40), (20, 40), (30, 40), (40, 40), (50, 40) and (60, 40) are exactly `[221, 221, 221]`, `[197, 197, 197]`, `[233, 233, 233]`, `[242, 242, 242]`, `[245, 245, 245]`, `[255, 255, 255]` and `[0, 0, 0]`.
2. **Given** a grey picture holding 500 in its first 100 pixels, 250 at (10, 40) and 400 at (20, 40), **When** a committed test tones it with `display::tone_rolled`, **Then** it asserts that the pixels at (0, 0), (10, 40), (20, 40) and (60, 40) are exactly `[255, 255, 255]`, `[197, 197, 197]`, `[236, 236, 236]` and `[0, 0, 0]`.
3. **Given** a grey picture holding 400 over the 20 × 20 square from (22, 12), four stars of 30000 at (30, 20), (33, 20), (30, 23) and (33, 23), and saddles of 1200 at (31, 20), (32, 20), (31, 23), (32, 23), (30, 21), (30, 22), (33, 21) and (33, 22), **When** a committed test tones it with `display::tone_rolled` and with `display::tone`, **Then** it asserts that with `tone_rolled` each star is exactly `[255, 255, 255]`, each saddle `[222, 222, 222]` and (31, 21) `[163, 163, 163]`; and that with `tone` every star and every saddle is `[255, 255, 255]`.
4. **Given** the stand-in rig with the scene camera, **When** a committed test posts `{}` to `/api/imaging/stack`, waits until `stacked` is at least 2, sends `DELETE /api/imaging/stack` and decodes `runs/<id>/stack.png`, **Then** it asserts that in each of its three channels at least 1 and at most 4 pixels are 255.
5. **Given** the finder README, **When** a committed test reads it and joins its white space, **Then** it asserts that it holds `A pixel whose brightest channel passes half of that span reaches the top of the range only at the stack's brightest value, keeping its colour, so star cores and a bright nebula's core are not clipped to white; every other pixel is as the `asinh` curve alone makes it.` and `its brightest values kept as the page's are.`
6. **Given** the stand-in rig with the scene camera, **When** a committed test posts `{}` to `/api/imaging/stack`, waits until `stacked` is at least 2, sends `DELETE /api/imaging/stack`, then `GET /api/imaging/stack/preview.jpg`, and decodes that JPEG and `runs/<id>/stack.png`, **Then** it asserts that the request answers 200, that the two pictures have the same size, and that over the star's 2 × 2 block, columns 32 and 33 of rows 24 and 25, the JPEG's mean in each channel is within 10 of `stack.png`'s.
7. **Given** a 64 × 48 `display::Reduced`, every pixel covered, 600 in all three channels of its first 100 pixels, row by row from the top left, red 8000, green 4000 and blue 2000 at (20, 40), and 0 elsewhere, **When** a committed test tones it with `display::tone_rolled`, flat planes, gains `[1.0, 1.0, 2.0]` and stretch 10, **Then** it asserts that the pixels at (0, 0), (20, 40) and (60, 40) are exactly `[175, 175, 227]`, `[255, 219, 219]` and `[0, 0, 0]`.
8. **Given** a 64 × 48 `display::Reduced`, every pixel covered, 600 in all three channels of its first 100 pixels, row by row from the top left, red 2000, green 4000 and blue 4000 at (20, 40), and 0 elsewhere, **When** a committed test tones it with `display::tone_rolled`, flat planes, gains `[1.0, 1.0, 2.0]` and stretch 10, **Then** it asserts that the pixels at (0, 0), (20, 40) and (60, 40) are exactly `[175, 175, 227]`, `[183, 219, 255]` and `[0, 0, 0]`.

### User Story 3 - A picture's faint half shows at night (Priority: P3)

As the owner, at night, the stack's picture, the imaging frame and the finder camera's
live photo show the nebula's wings and the faint stars in red while the sky stays black,
with nothing to switch, and Hold to see colour still shows the colours.

**Why this priority**: The pictures are readable by day; at night their faint half is lost
on a red screen, and a picture's detail is what the observer checks at the telescope.

**Independent Test**: `crates/finder/web/src/nightPicture.test.ts` and
`crates/finder/web/e2e/night-picture.spec.ts`, new. The `test` gate's `npm test` and
`CI=1 npm run e2e` run them; during development, in `crates/finder/web`,
`npx vitest run src/nightPicture.test.ts src/theme.test.ts` and
`CI=1 npm run e2e -- e2e/night-picture.spec.ts`.

**Acceptance Scenarios**:

1. **Given** `crates/finder/web/index.html`, **When** a committed Vitest test reads its `#red-only` filter and works out its red output primitive by primitive as SVG defines them (the matrix, then `linear` slope·C + intercept, then `gamma` amplitude·C^exponent + offset, each result clamped to [0, 1]) for grey pixels of 0, 4, 16, 32, 48, 96, 160 and 255, **Then** it asserts that the filter's elements are, in order, `feColorMatrix`, `feComponentTransfer`, `feFuncR`, `feComponentTransfer` and `feFuncR`, with no `feFuncG`, `feFuncB` or `feFuncA`, and that the red bytes, `round(255·C)`, are 0, 0, 41, 70, 90, 133, 175 and 223.
2. **Given** `DESIGN.md`, **When** a committed Vitest test reads it and joins its white space, **Then** it asserts that it holds `then luminance at or below 3% is black and the rest rises as a square root to the same white, so a picture's faint half stays visible in red while its sky stays black`.
3. **Given** the console's page at `/` in Chromium at 412 × 915 with `finder.night` stored as `true`, **When** a committed Playwright test adds a row of eight 24-pixel squares of class `photo`, of the greys 0, 4, 16, 32, 48, 96, 160 and 255, screenshots the row and reads each square's middle pixel, **Then** it asserts that the page's `data-theme` is `night` and that each pixel's green and blue are 0 and its red within 3 of 0, 0, 41, 70, 90, 133, 175 and 223.
4. **Given** the console's page at `/` in Chromium at 412 × 915 with `finder.night` stored as `false`, **When** a committed Playwright test adds the same row, screenshots it and reads each square's middle pixel, **Then** it asserts that the page's `data-theme` is `day` and that each pixel's three channels are within 1 of its grey.

### Edge Cases

- **The kept focus region lies outside the sub** (a region of interest that misses it):
  the gate reads the whole sub, as 035 FR-022 says.
- **The kept region holds too few stars to measure**: the gate reads the whole sub; a
  reading there is judged as any reading, so a soft one drops the sub `soft` (US1-S1's 7th
  sub, the night's sub 2681).
- **Too few stars even over the whole sub**: no focus reading; the sub stacks. **Every
  sub of a set so**: every one that solves is stacked; `focus_median_arcsec` stays absent
  and nothing is judged `soft`.
- **The star measure fails** (any solver error but too few stars), on the region's read or
  the whole sub's: `solver_failed`, as today. **Far out** on either read: `soft`, as today,
  however few readings are known.
- **The gate off** (`focus_gate: false`): no measure, as today.
- **A sub that does not solve** for too few stars: `too_few_stars`, a solve miss (035
  FR-025), as today; the only `too_few_stars` left.
- **A stop while the whole sub is read**: `unprocessed`, as a stop during the region's
  read is today (US1-S4).
- **A picture with no value above today's white** (a flat field, or more than 0.1 % of
  the picture at its brightest value): today's picture, byte for byte (US2-S2).
- **A picture with no covered pixel**: black, as today.
- **A single hot pixel as the brightest value**: it sets the top of the rise, so the
  values between half today's white and it are drawn darker; nothing is clipped, and
  every pixel below half today's white is as it is today. Calibration's bad-pixel map,
  rejection and the live picture's block reduction make one rare.
- **Stars clipped at the sensor's top in every sub** (the 5 s set): their stacked value is
  the stack's brightest; they show at the top, each its own disc, with the nebula between
  them below it.
- **Gains**: the top is taken after the gains, one for the three channels, so a raised
  channel rises with the others and a pixel keeps the colour its gains give it (US2-S8).
- **A sky brighter than 0.03 of luminance at night** (twilight, the Moon, a picture left
  unstretched): it is lifted to red as the rest is; today's filter shows it too, dimmer.
- **Hold to see colour at night**: the held picture leaves `.photo` and shows its colours
  as today; the night picture comes back with the filter when the control is let go.

## Requirements *(mandatory)*

### Functional Requirements

This spec changes these requirements of 035 (`specs/035-live-stack/spec.md`):

- 035 FR-022 (`specs/035-live-stack/spec.md:2231`) says, in part, that the reading is taken
  in the kept focus region when it lies inside the sub, otherwise over the whole sub, and
  that "A sub with too few stars to measure SHALL be dropped as `too_few_stars`, and one
  whose measure fails as `solver_failed`." FR-001 adds the whole sub's read for a kept
  region with too few stars and replaces the first half of the quoted sentence; the second
  stands.
- 035 FR-029 (`specs/035-live-stack/spec.md:2272`) says the picture is made by "`reduce`
  of its sums and weights to at most 1920 wide, then `background`, `tone` and a JPEG
  through 031's `preview::jpeg`". FR-005 puts `tone_rolled` in `tone`'s place.
- 035 FR-037 (`specs/035-live-stack/spec.md:2327`) says "`stack.png` SHALL be written:
  `display::render` of the stack, the picture of FR-026 to FR-028, at the stack's full
  size, with the stack's gains and stretch, 8 bits a channel." FR-005 makes it the
  picture of FR-026, FR-027 and FR-004 of this spec.
- 035's owner decision 8 (`specs/035-live-stack/spec.md:620`), the focus gate, is
  amended by owner decision 1 for a kept region with too few stars.

035 FR-017's twelve reasons, FR-019, FR-024's queue, FR-025's misses and FR-028's `tone`
stand unchanged. The night edition's `#red-only` filter, which 019 left as it was
(`specs/019-night-legibility/spec.md:189`), gains the night picture of FR-007.

- **FR-001**: Unless `focus_gate` is false, a sub that solved SHALL be measured with 033's
  `focus::read` in the kept focus region when that region lies inside the sub, and over the
  whole sub when it does not or when `focus::read` answers that the kept region held too
  few stars to measure. When the whole sub's read also answers too few stars, whatever
  their count, the sub SHALL have no focus reading and SHALL go on as a sub does with the
  gate off: it SHALL NOT be dropped for it, SHALL have no `focus_arcsec` in `last` or in
  `stack.json`, and SHALL NOT be one of the readings whose median the 30 % test and
  `focus_median_arcsec` use. A reading from either read SHALL be judged as 035 FR-022 has
  it, `soft` for a reading far out or more than 1.3 times the median of 5 or more readings,
  and a measure that fails on either read SHALL be `solver_failed` (owner decisions 1 and
  4, owner approval 1).
- **FR-002**: `too_few_stars` SHALL be counted only for a sub whose imaging solve ended
  `TooFewStars`; the view, `stack.json`, MCP `get_stack` and the page SHALL carry no new
  key, reason or word for a sub with no focus reading (owner decision 2, owner approval
  2).
- **FR-003**: In `crates/finder/README.md`'s `## Live stack`, the dropped reason
  `too_few_stars` SHALL read ``- `too_few_stars`: the imaging solve found too few stars.``,
  and the `soft` line's sentence on where the reading is taken SHALL read, from its
  `it is taken` to the line's end,
  `it is taken in the console's kept focus region when that region lies inside the sub and holds enough stars to measure, otherwise over the whole sub. A sub with too few stars to measure even over the whole sub has no focus reading and is stacked as with the gate off; it is not one of the readings the median counts.`
  (owner approval 4).
- **FR-004**: `display::tone_rolled(reduced, planes, gains, stretch)` and
  `display::SHOULDER`, 0.5, SHALL be added. Take, all after the planes and gains: for each
  covered value, its value less its channel's median, x; `span`, today's span, as 035
  FR-028 takes it; `top`, the largest of the same f32 values whose percentiles give the
  span, less its channel's median, the largest over the three channels;
  T(x) = `asinh(stretch·max(x, 0)/span)/asinh(stretch)`, today's curve without its clamp;
  j = `SHOULDER·span`; and, for each covered pixel, M, the largest of its three x. When
  `top` is at most `span`, `tone_rolled` SHALL answer exactly what `tone` answers.
  Otherwise a pixel with M at most j SHALL be written as `round(255·T(x))` in each
  channel, `tone`'s bytes; and a pixel with M above j as `round(255·Y·T(x)/T(M))` in each
  channel, with Y = `T(j) + (1 − T(j))·asinh(γ·u)/asinh(γ)` and u = min((M − j)/(top − j), 1),
  where γ is the one with γ/asinh(γ) = `T′(j)·(top − j)/(1 − T(j))`,
  T′(j) = `stretch/(span·asinh(stretch)·√(1 + (stretch·SHOULDER)²))`, found to a relative
  1e-6 or better, and Y = `T(j) + (1 − T(j))·u` when that ratio is at most 1. A pixel not
  covered SHALL be black. `display::tone` and `display::render` SHALL keep their bytes
  (owner decision 3, owner approval 3).
- **FR-005**: The stack's picture of 035 FR-029, kept and served as the live JPEG and
  shrunk for MCP's `get_stack`, and `stack.png` of 035 FR-037 SHALL be made with
  `tone_rolled` in `tone`'s place, with the stack's gains and stretch; nothing saved in
  `stack.fits` changes (owner decision 3).
- **FR-006**: In `## Live stack`, the display paragraph SHALL add, after its sentence on
  the span and the `asinh` curve, `A pixel whose brightest channel passes half of that span reaches the top of the range only at the stack's brightest value, keeping its colour, so star cores and a bright nebula's core are not clipped to white; every other pixel is as the `asinh` curve alone makes it.`,
  and the `stack.png` sentence SHALL end `with the final gains, background removal and stretch, its brightest values kept as the page's are.`
  (owner approval 4).
- **FR-007**: The `#red-only` filter of `crates/finder/web/index.html` SHALL keep its
  `feColorMatrix` (`crates/finder/web/index.html:31`) unchanged as its first element and
  SHALL follow it with
  `<feComponentTransfer><feFuncR type="linear" slope="1.1782" intercept="-0.0309" /></feComponentTransfer>`
  and
  `<feComponentTransfer><feFuncR type="gamma" amplitude="0.875" exponent="0.5" offset="0" /></feComponentTransfer>`,
  and nothing else, so that at night a photograph's pixel of luminance L is drawn with
  red 0.875·√(clamp((L − 0.03)/0.97, 0, 1)) to the numbers' four places, green and blue 0:
  black at or below 0.03, white at 0.875 as today. `[data-theme="night"] .photo` keeps its
  one rule (`crates/finder/web/src/index.css:118`); by day, and on a picture whose Hold to
  see colour is held, nothing changes; `crates/finder/web/dist/` SHALL be the build of the
  changed page (owner decision 5, owner approval 5).
- **FR-008**: In `DESIGN.md`'s night edition paragraph (`DESIGN.md:191`), the `#red-only`
  filter's parenthesis SHALL read
  `(luminance into the red channel, scaled so white lands just under Night Ink; then luminance at or below 3% is black and the rest rises as a square root to the same white, so a picture's faint half stays visible in red while its sky stays black)`
  (owner approval 5).

### Key Entities

- **Focus reading** (`GLOSSARY.md:233`): a size; a gated sub has one or none, taken in the
  kept focus region or over the whole sub; none is not a drop.
- **The stack's picture**: today's curve for every pixel whose brightest channel is at
  most half today's white, and above it a rise to the top at the stack's brightest value
  that keeps the pixel's colour.
- **The night picture**: a photograph at night through `#red-only`: luminance into red,
  black at or below 0.03, a square root to 0.875.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario has a committed test that asserts it, and the
  `lint` and `test` gates pass.
- **SC-002**: No existing test, golden, fixture, `scripts/ci/` file, `.github/` file,
  `CODEOWNERS` entry or `ergane.yaml` is edited, but for owner approval 1's two literals;
  the only other edits to existing test files are the two `mod` lines of
  `crates/finder/tests/console/main.rs`. Every other existing test passes unchanged
  (plan.md § Shapes that existing tests pin).
- **SC-003**: A set whose kept focus region holds too few stars stacks every sub that
  solves but a soft one, measured over the whole sub (US1-S1), and `too_few_stars` counts
  only subs that did not solve (US1-S2).
- **SC-004**: Four stars on brighter saddles stay apart in the picture, where today's
  stretch makes them one white blob (US2-S3); a picture with nothing above today's white
  is today's (US2-S2); and the live picture is made as `stack.png` is (US2-S6).
- **SC-005**: At night a photograph's grey 4 is black and its grey 32 is drawn at 70
  where today it is 28, under the night ink (US3-S1, US3-S3).

## Assumptions

- **Earlier features are in place.** Every spec in `depends_on_landed` has landed. Every
  citation here was read at 21d5354a. This spec is re-anchored at its flip on whichever of
  065, 066 and 067, drafted beside it, and of any later page spec has landed by then
  (plan.md § Prerequisites).
- **The stand-in rig and the scripted solver stand for the camera and ASTAP** in the
  gates; the probe's harness ran the real imaging solver on the field night's subs, which
  are never committed. Chromium in the gates' Playwright stands for the phone's browser.
- **Out of scope:**
  - registration: the night's 0.5 s subs all solved with the stack's last-solve hint;
  - the imaging focus aid's search and measure (`focus::find_region`, `focus::read`),
    which 066 changes; this spec changes no rule of 033's;
  - an imaging run's own focus check (041, `crates/finder/src/imaging/run/console.rs:553`),
    which reads the same kept tile and pauses with "Focus could not be measured: too few
    stars" when it is sparse; it is left as it is, for 066;
  - the steering, its latency and the `behind` queue rule (035 FR-024), which the tracking
    work owns, and owner decision 4 (d);
  - a second picture, a page control for the picture, and a stretch by exposure (owner
    decision 3's other options); HDR blending of two sets, and any change to `stack.fits`;
  - the night picture's zoom of the 11-30 proposal, the Image page's (070), and a night
    picture made per picture by the console (owner decision 5's other options).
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
US3:
  depends_on: []
  implements: [FR-007, FR-008]
  persona: glm-implementer
```

Three stories, each under 60 % of 65,536 B (39,321 B) at 1.35 times its probe size (plan.md
§ Plan traps 1): US1 the gate, 16,385 B on probe round 1 with its fold; US2 the picture,
21,355 B; US3 the night picture, 10,235 B. US2 merges after US1: both write
`crates/finder/src/imaging/stack/service.rs`, the README's `## Live stack` and
`crates/finder/tests/console/main.rs`. Plain `depends_on` would order them without putting
US1's code in US2's base. US3 shares no file with either and stands alone, built by GLM 5.3 (`glm-implementer`) beside
US1 so it does not wait for the one Sol builder. The picture's
and the night picture's stories stand apart so that the owner's answers to decisions 3 and
5 fold into each without touching US1.
