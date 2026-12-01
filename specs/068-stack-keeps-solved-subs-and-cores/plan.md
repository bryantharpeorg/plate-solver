# Implementation Plan: The Live Stack Keeps the Subs That Solve, and Its Picture Keeps the Cores

**Branch**: `068-stack-keeps-solved-subs-and-cores` | **Date**: 2026-11-30 |
**Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/068-stack-keeps-solved-subs-and-cores/spec.md`

## Summary

The stack's focus gate takes a solved sub's focus reading in the kept focus region when it
lies inside the sub and, now, over the whole sub when it does not or when 033's
`focus::read` answers that the region held too few stars to measure; a sub with too few
stars even over the whole sub has no reading and goes on as it would with the gate off,
instead of being dropped as `too_few_stars`. So `too_few_stars` keeps one meaning, the
imaging solve's, no key, word or page line is added, and a soft sub over a sparse tile is
still caught. The stack's picture, the live JPEG and `stack.png`, keeps 035's bytes for
every pixel whose brightest channel is at most half 035's white; a brighter pixel's
brightest channel rises from there to the top only at the stack's brightest value, slope
matched, and its other channels keep their share, so star cores split and keep their
colour. At night the page's `#red-only` filter, after its luminance-to-red matrix, sets
luminance at or below 0.03 to black and lifts the rest by a square root to the same white.

Three general rules remove the bookkeeping the owner would otherwise approve item by item
(spec.md § Owner decisions): **the focus gate drops only a sub it judged soft**, reading
the whole sub wherever the kept region cannot be measured; **the picture clips nothing the
stack holds and changes nothing below half today's white**; and **at night the sky stays
black and the rest is lifted, in the one filter every photograph already takes**.

Three stories: the gate, with the README's reason lines; the picture, with the README's
display words; the night picture, in the page's filter with `DESIGN.md`'s words. Built
from this text by probe round 1, with its fold, they measure 16,385 B, 21,355 B and
10,235 B, at most 44.0 % of 65,536 B at the factory's 1.35 times (§ Plan traps 1).

## Technical Context

**Language/Version**: Rust, MSRV 1.96, stable in CI (US1, US2); HTML and TypeScript in
`crates/finder/web` (US3).

**Primary Dependencies**: none new. `Cargo.toml`, `Cargo.lock`, `package.json` and
`package-lock.json` do not change.

**Storage**: nothing new. `stack.json` keeps its keys; a sub with no focus reading has no
`focus_arcsec`, as with the gate off. `stack.png` changes its bytes, `stack.fits` none.

**Testing**:
- `crates/finder/tests/console/stack_unmeasured.rs` (new, US1): US1-S1, US1-S2 and US1-S4
  on the stand-in rig under `#[tokio::test(start_paused = true)]`, US1-S3 under `#[test]`;
  `crates/finder/tests/console/stack_gate.rs` (existing, two literals replaced, owner
  approval 1).
- `crates/finder/tests/console/stack_picture.rs` (new, US2): US2-S1 to US2-S3, US2-S5,
  US2-S7 and US2-S8 under `#[test]`, US2-S4 and US2-S6 on the stand-in rig with the scene
  camera under `#[tokio::test(start_paused = true)]`.
- `crates/finder/web/src/nightPicture.test.ts` (new, US3, Vitest): US3-S1 and US3-S2;
  `crates/finder/web/e2e/night-picture.spec.ts` (new, US3, Playwright in the `default`
  project): US3-S3 and US3-S4.

**Target Platform**: the console beside the scope node, as the field kit is built, and the
observer's browser. US1 adds a whole-sub read only to a sub whose kept region holds too few
stars (§ What was run: its cost); US2 adds one pass for the brightest value to each
picture, which the picture's three percentile passes already dwarf; US3 adds no work to the
console.

**Constraints**:
- 035's stack keeps its behaviour everywhere else: its counts, endings, queue, misses,
  hint, placement, rejection, files and words (SC-002).
- 033's focus reading (`focus::read`, `focus::find_region`, `MIN_STARS`) and the focus aid
  are used and not changed; 066 changes them.
- The steering (036, 040), the imaging run (037, 041), the solving (032) and the
  calibration library (034) are not changed. The page changes only in the `#red-only`
  filter of `crates/finder/web/index.html` and its build; no component, stylesheet or
  page test changes.
- `crates/scope-node`, `crates/scope-link`, `proto/` and the simulator are not changed.
- `RUSTFLAGS="-D warnings"`, `--all-features` clippy, and rustdoc with warnings denied;
  Prettier over `crates/finder/web`'s `src`, `e2e` and `index.html`.
- No test uses a camera, a mount, ASTAP, a field frame or the network.

**Scale/Scope**: three stories; two changed Rust source files
(`crates/finder/src/imaging/stack/service.rs`, `crates/finder/src/imaging/stack/display.rs`),
one changed page file and its build (`crates/finder/web/index.html`,
`crates/finder/web/dist/index.html`); four new test files, two literals of one existing
test and two `mod` lines; four README lines and one `DESIGN.md` sentence.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, the plate solver, the imaging solver and the stack's pixel arithmetic are untouched: US1 changes where a solved sub's focus is read and which solved subs are added, US2 only the 8-bit picture made from the stack, US3 only how the page draws a picture at night. Console work cites its sources: the asinh display curve is 035's, from the 2026-11-15 survey's OpenLiveStacker (`docs/research/2026-11-15-imaging-camera.md:329`); the picture's change answers the survey's own finding that the Trapezium's stars "stay separate in the data; it is the display stretch that merges them" (`docs/research/2026-11-15-imaging-camera.md:368`), that "a stack of unclipped subs held in floating point never clips; only its display does" (`docs/research/2026-11-15-imaging-camera.md:375`), and its report of a live stacker whose newer stretch keeps "the trapezium ... resolved" (`docs/research/2026-11-15-imaging-camera.md:373`). The rise above the shoulder is the drafter's own curve, for display only, approved with the flip (owner approval 3); so are the night picture's black point and square root (owner approval 5). The gate's read keeps ASTAP's `-analyse` as its measure. |
| II. Never weaken a gate | Two literals of one existing test are replaced, `crates/finder/tests/console/stack_gate.rs:413` and `crates/finder/tests/console/stack_gate.rs:661`, each `1` to `0`, named for the owner's explicit approval as the oracle rule asks (owner approval 1); each test keeps every other assertion. No golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. The only other edits to existing test files are two `mod` lines of `crates/finder/tests/console/main.rs`. `display::tone` and `display::render` keep their bytes, so 035's tone tests (`crates/finder/tests/console/stack_display.rs:166`, `crates/finder/tests/console/stack_display.rs:250`) pass unchanged; the night filter keeps its matrix first, so the theme test (`crates/finder/web/src/theme.test.ts:73`) and every e2e night check pass unchanged (run). Every other existing test passed unchanged at the probe's tip (run, § What was run). |
| III. Tests first, independent expectations | The oracles are the scripted solver's answers, the worked arithmetic of 035's standing solve (2.0 × 2.16 = 4.32, 2.7 × 2.16 = 5.832), 035's worked 197, the curve's bytes worked by hand from FR-004 (each at least 0.1 from a half), the night bytes worked by hand from FR-007 and SVG's definitions of its primitives, the scenes' own values and the README's and `DESIGN.md`'s words. No test reads `SHOULDER`, `FOCUS_GATE_MIN` or `MIN_STARS` for an expected value. Each story's tests fail before it (run). Time comes from a paused tokio clock. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml` or `Cargo.lock` change, no `unsafe`, nothing under `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `crates/scope-node` or `crates/scope-link`, no `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for in local sources only (no download): the survey of 2026-11-15, the ADRs, the vendored `reference-solutions/` (cedar-detect, cedar-solve: no stacking and no display curve) and the cargo registry's local copies (no crate for an astronomical display stretch or tone curve). For the gate there is nothing to adopt: it is one rule in the stack's own worker, and ASTAP's `-analyse` stays its measure; ASTAP's `-extract2`, which lists every star with its size in one call, costs a solve and an analyse together (the review's run), so it is not cheaper than the whole sub's read. For the picture the survey names SharpCap's automatic black, mid and white points, whose default "gives over-saturated bright cores" and finds M42 "difficult to adjust correctly" (`docs/research/2026-11-15-imaging-camera.md:328`), OpenLiveStacker's asinh, which 035 adopted (`docs/research/2026-11-15-imaging-camera.md:329`), a newer live stretch that keeps the Trapezium resolved (`docs/research/2026-11-15-imaging-camera.md:373`, no curve given), and the offline practice of two stacks joined with a mask (`docs/research/2026-11-15-imaging-camera.md:374`), which needs two sets. Siril's generalised hyperbolic stretch, whose highlight protection does a similar job, is known to the drafter but is not in the local sources, so this trio claims nothing about it. Nothing is adopted: the rise is about 50 lines beside 035's curve. The night picture uses two standard SVG filter primitives, `feComponentTransfer` with `linear` and `gamma`, which every browser the page supports has. |

## Project Structure

```text
DESIGN.md                                       # US3: the #red-only sentence
crates/finder/
├── README.md                                  # US1: two reason lines; US2: the display words
├── src/imaging/stack/
│   ├── service.rs                             # US1: the gate's whole-sub read and no reading; US2: two calls
│   └── display.rs                             # US2: tone_rolled, SHOULDER
├── tests/console/
│   ├── main.rs                                # US1, US2: one mod line each
│   ├── stack_gate.rs                          # US1: two literals (owner approval 1)
│   ├── stack_unmeasured.rs                    # US1, new
│   └── stack_picture.rs                       # US2, new
└── web/
    ├── index.html                             # US3: two filter primitives
    ├── dist/index.html                        # US3: the build of index.html
    ├── src/nightPicture.test.ts               # US3, new
    └── e2e/night-picture.spec.ts              # US3, new
```

## Interfaces

The code as it ran on `probe/068` (tip 20b5106a).

### `crates/finder/src/imaging/stack/service.rs` (US1)

In the worker's focus gate, the read (`crates/finder/src/imaging/stack/service.rs:1289`) and
the match on its answer (`crates/finder/src/imaging/stack/service.rs:1294`) and what
follows become:

```rust
let scale = Some(solve.arcsec_per_px / f64::from(binning));
let mut read = tokio::select! {
    biased;
    _ = self.stopping.wait_for(|stopping| *stopping) => return Err("unprocessed"),
    read = focus::read(self.solver.as_ref(), frame.clone(), sub.id, region, scale) => read,
};
// A kept region with too few stars to measure is read again over
// the whole sub, as a region outside the sub is (068).
if region.is_some() && matches!(read, Ok(Err(focus::Unmeasurable::TooFewStars { .. }))) {
    read = tokio::select! {
        biased;
        _ = self.stopping.wait_for(|stopping| *stopping) => return Err("unprocessed"),
        read = focus::read(self.solver.as_ref(), frame.clone(), sub.id, None, scale) => read,
    };
}
let reading = match read {
    Err(_) => return Err("solver_failed"),
    // A sub that solved is never dropped because even the whole
    // sub held too few stars to measure (068): it has no focus
    // reading and goes on as with the gate off.
    Ok(Err(focus::Unmeasurable::TooFewStars { .. })) => None,
    Ok(Err(focus::Unmeasurable::FarOut { .. })) => return Err("soft"),
    Ok(Ok(reading)) => Some(reading.arcsec.expect("the sub's solve supplies a scale")),
};
if let Some(reading) = reading {
    last.as_mut().expect("this sub reached the solve").focus_arcsec = Some(reading);
    if self.focus_readings.len() >= FOCUS_GATE_MIN
        && reading > (1.0 + FOCUS_GATE_EXCESS) * median(&self.focus_readings).expect("five readings")
    {
        return Err("soft");
    }
}
reading
```

The region rule above it (`crates/finder/src/imaging/stack/service.rs:1268` to
`crates/finder/src/imaging/stack/service.rs:1288`) and the push of an accepted sub's
reading (`crates/finder/src/imaging/stack/service.rs:1396`) are unchanged: a `None`
reading is never pushed. `FarOut` is also an `Unmeasurable`
(`crates/finder/src/imaging/focus.rs:45`) and stays `soft`.

### `crates/finder/src/imaging/stack/display.rs` (US2)

```rust
/// The share of `tone`'s white below which `tone_rolled` keeps `tone`'s bytes (068).
pub const SHOULDER: f64 = 0.5;

/// `tone`, with the values it would clip kept (068). With nothing brighter than
/// `tone`'s white, `tone`. Otherwise a pixel whose brightest channel is at most
/// `SHOULDER` of the white keeps `tone`'s bytes; above it, that channel rises from
/// `tone`'s curve there to the top of the range at the picture's brightest value,
/// `T(j) + (1 − T(j))·asinh(γ·u)/asinh(γ)`, γ chosen so that the slope does not change
/// at the shoulder, and the other two channels keep their share of it under `tone`'s
/// curve without its clamp, so the pixel keeps its colour.
pub fn tone_rolled(reduced: &Reduced, planes: &[Plane; 3], gains: [f64; 3], stretch: f64) -> preview::Rgb;
```

`tone`'s per-channel pass becomes a private `levels(reduced, planes, gains)` answering the
three medians, the shared span and the shared `top`, the largest over the channels of the
brightest of the same f32 values whose percentiles give the span, less its median; a
private `value` gives a pixel's channel after its plane and gain, and a private
`paint(reduced, bytes)` writes each covered pixel's three bytes from `bytes(i)` and leaves
the others black; `tone` keeps its arithmetic and its bytes. `tone_rolled` answers `tone`
when `top <= span`; else with T the curve without its clamp and j = `SHOULDER·span`, it
finds γ from the ratio `T′(j)·(top − j)/(1 − T(j))` through a private `strength(ratio)`,
bisection of γ/asinh(γ) on 1e-9 to 1e15, 200 halvings in the logarithm, answering 0, a
straight line, for a ratio of at most 1; a pixel's M is the largest of its three values
less their medians; each byte is `round(255·y)`.

### The stack service's two pictures (US2)

`Stacker::save`'s `stack.png` (`crates/finder/src/imaging/stack/service.rs:723`) and
`Stacker::make_picture`'s kept picture (`crates/finder/src/imaging/stack/service.rs:780`)
call `display::tone_rolled` where they call `display::tone`. `preview_within`
(`crates/finder/src/imaging/stack/service.rs:669`), MCP's `get_stack` and the page show the
kept picture as before.

### The README (`crates/finder/README.md`)

US1, in `## Live stack`'s dropped reasons (`crates/finder/README.md:1661`,
`crates/finder/README.md:1663`):

```text
- `too_few_stars`: the imaging solve found too few stars.
```

and the `soft` line's last sentence becomes:

```text
it is taken in the console's kept focus region when that region lies inside the sub and
holds enough stars to measure, otherwise over the whole sub. A sub with too few stars to
measure even over the whole sub has no focus reading and is stacked as with the gate off;
it is not one of the readings the median counts.
```

US2, in the display paragraph after `curve produce the picture.`
(`crates/finder/README.md:1702`), and at the end of the `stack.png` sentence
(`crates/finder/README.md:1738`):

```text
A pixel whose brightest channel passes half of that span reaches the top of the range
only at the stack's brightest value, keeping its colour, so star cores and a bright
nebula's core are not clipped to white; every other pixel is as the `asinh` curve alone
makes it.
```

```text
picture with the final gains, background removal and stretch, its brightest
values kept as the page's are.
```

### The night filter (US3)

In `crates/finder/web/index.html`, after the matrix (`crates/finder/web/index.html:31`),
inside `<filter id="red-only" color-interpolation-filters="sRGB">`
(`crates/finder/web/index.html:30`); the comment above the `svg` gains a sentence naming
the night picture:

```html
<feComponentTransfer>
  <feFuncR type="linear" slope="1.1782" intercept="-0.0309" />
</feComponentTransfer>
<feComponentTransfer>
  <feFuncR type="gamma" amplitude="0.875" exponent="0.5" offset="0" />
</feComponentTransfer>
```

`npm run build` copies it into `crates/finder/web/dist/index.html`; the bundles' hashes do
not change. In `DESIGN.md:191`, the parenthesis after `take the `#red-only` SVG filter`
becomes FR-008's.

## What was run and what was read

Logs, the harness's source, its readings (`gate/*.jsonl`), the stacks it built, the
measuring scripts (`fold-r1/`) and the pictures are under the operator's probe folder for
068, not in the repository; each test's case and output is in the log named. The field
nights' subs, stacks and pictures were read from the operator's copies; none is in the
repository or in a test.

**The branch.** `probe/068` from 21d5354a. The draft: f34f264a and 64c2cc46 the harness (an
example binary, probe only); ea941818 US1; a2d81989 US2; 799b7d15 removes the harness;
cc373899 folds US1-S2. Fold round 1: 77a1b4d3 a harness for the picture's display values
(probe only); 6615d8b6 US1's whole-sub read; 3cef011e US2's shoulder and US2-S6, US2-S7;
e29e6610 US3; 02e9f8bd removes the harness; 20b5106a names US3's e2e scenarios in its comment. Each story's whole diff, as the factory
builds it: US1 14,528 B (ea941818, cc373899 and 6615d8b6 on 21d5354a), US2 20,379 B
(a2d81989 and 3cef011e on US1), US3 9,309 B (e29e6610 and 20b5106a).

**N12 reproduced on the factory's rig** (run, log `fold-r1-10-us1-fails-on-main`). US1's
tests on 21d5354a's source: US1-S1 fails with `dropped.too_few_stars` 6 where it expects 0;
US1-S2 with 5 where it expects 1; US1-S3 on the README's old line. On the draft's US1
(cc373899's service), US1-S1 fails with `soft` 0 where it expects 1 and US1-S3 on the
README (log `fold-r1-09-us1-fails-on-option-a`). With US1, the two existing tests of owner
approval 1 fail on their literal (`left: 0, right: 1`) and no other stack, steering or
imaging-run test does (log `12-us1-existing-before-literals`, the draft's; the fold
changes nothing for a sub with no kept region); with the literals replaced all pass (log
`fold-r1-08-us1-e`).

**The gate's options on the field night's subs** (run, logs `06-gate-options` and
`fold-r1-01-gate-options-e`; the harness ran 033's `focus::read` and `focus::find_region`
with the real imaging solver on each sub, then applied the gate's order to the readings;
its "today" matched the night's outcome for every sub it read whose solve succeeded).

| Subs read | Today | (a) too few is no reading | (b) whole sub | (c) reference's best tile | (e) whole sub where the region fails |
|---|---|---|---|---|---|
| 0.5 s, the 4 kept | 2 stacked, 2 `too_few_stars` | 4 stacked, 2 unmeasured | 4 stacked | 4 stacked | 4 stacked; whole sub read on 2 |
| 1 s, 47 of 138 | 43 stacked, 3 `too_few_stars`, 1 `soft` | 46 stacked (2681, 2755, 2785 unmeasured), 1 `soft` (2761) | 45 stacked, 2 `soft` (2681, 2761) | 45 stacked, 2 `soft` | 45 stacked, 2 `soft` (2681, 2761); whole sub read on 3 |
| 5 s, 60 of 123 | 60 stacked | 60 stacked | 60 stacked | 60 stacked | 60 stacked; none |
| Pleiades 5 s, 1 | 1 stacked | 1 stacked | 1 stacked | 1 stacked | 1 stacked; none |
| Cost a sub, mean share of its solve | 0.11, 0.06, 0.04, 0.03 | as today | 1.19, 0.84, 0.81, 0.19 | 0.67, 0.35, 0.04, 0.10, and a nine-tile search once (1.63, 0.67, 0.59, 0.33) | 0.69, 0.12, 0.04, 0.03 |

Stars counted: the kept tile 4 to 5, 4 to 7, 9 to 13 and 10; the whole sub 72 to 74, 71
to 94, 111 to 134 and 98; the reference's best tile 14 to 18, 14 to 24, 13 to 16 and 14.
Sub 2681 (review log `05`): 4 stars in the kept tile, 13.6 px and 71 stars over the whole
sub (1.33 times the median reading; the set's fewest stars, median 87), 12.8 px in the
reference's best tile. Spread of the readings (median absolute deviation over the
median): 1 s, kept 6.0 %, whole 5.9 %, best 6.4 %; 5 s, kept 4.2 %, whole 2.0 %, best 4.3 %.
**`behind`, inferred, not run:** the tracking review measured the night's 1 s worker at
about 2.5 of a solve a sub against a sub every 1.7 solves, a `behind` share of about
32 %; (e) adds 0.06 of a solve to the average 1 s sub, so about 33.5 %, about 2 more subs
of 138. At 0.5 s (17 of the night's 23 subs read whole, as its 17 drops say, each at about 1.3 of its
own solve for the tile's read and the whole sub's, and the probe's 0.5 s solve 0.38 of its
1 s solve), the same arithmetic puts a long 0.5 s set's
`behind` share near a quarter under (a), which stacks every sub that solves, and near two
fifths under (e); today's 0.5 s set lost none, because its 17 drops skipped the pixel work
and it was 23 subs long.

**The picture's rules on the field night's stacks** (run, logs `fold-r1-03-planes`,
`fold-r1-04-picture-rules`, `fold-r1-05-core-colour`, `fold-r1-06-hue-full` and
`fold-r1-11-console-rule-h-matches`; the harness reduced each stack at full size with
035's `display::reduce` and `display::background` and wrote the values; the measuring
script's `tone` matched the console's byte for byte, and the console's US2 `tone_rolled`
matched rule (h) on 100.0000 % of the values, within 1 count). The stacks: the console's
own `stack.fits` of the 90 × 1 s set; 58 of the first 5 s set's subs stacked by the
draft's harness with 035's `Stack`, without a dark; and the Pleiades set's reference sub
alone. Today's white above the median against the brightest value: 875 against 65,388
counts (1 s), 4,303 against 64,912 (5 s), 2,164 against 65,091 (Pleiades). Dips: for each
pair of the four Trapezium stars, the dimmer star's grey less the darkest grey on the line
between them, the least of the six pairs. Colour: the mean spread between a pixel's
channels within 60 px of the Trapezium, the stars left out.

| Rule | Median after/before, 40–240 | Bytes below today's white kept | Least dip 1 s / 5 s | Core nebula: grey, spread, colour |
|---|---|---|---|---|
| today | 1.000 | 100 % | 0 / 0 | 228, 22.1, 29.1 (11 % white) |
| (a) roll, `KNEE` 0.8 | 0.800 on all three | 55.6–61.1 % | 13.3 / 11.0 | 186, 22.2, 27.6 |
| (a) roll, `KNEE` 0.9 | 0.900 | 61.0–68.9 % | 6.0 / 4.7 | |
| (g) shoulder per channel, 0.5 | 1.000 | 99.8–100 % | 13.0 / 10.0 | 211, 12.1, 15.5 |
| (g) at 0.3 / 0.7 | 1.000 | 99.4–99.9 % / 99.9–100 % | 22.0 / 17.3; 6.3 / 5.3 | 192, 9.3, 11.0 (0.3) |
| **(h) colour-keeping shoulder, 0.5** | 1.000 | 99.59 %, 99.64 %, 99.95 % | **23.0 / 20.7** | 201, 8.5, 34.4 |
| (h) at 0.3 | 1.000 | 99.3 % | 29.3 / 26.0 | 181, 8.8, 31.0 |

Under (h) the pixels whose brightest channel passes half today's white are 0.54 %, 0.51 %
and 0.13 % of the three pictures; today's white is drawn at 219, 224 and 221; γ is 1729,
261 and 600. The draft's renders of white at the brightest value (`t1`, `t3`) lost the
nebula, and those with the strength fitted (`t2`, `t4`, `t5`) washed grey (logs
`09-render`, `10-render-knee`); `KNEE` 0.7 and 0.85 lay either side of 0.8. The pictures,
each at most 1200 px wide, whole (`full`) and round the Trapezium at full scale (`core`),
for `m42-1s`, `m42-5s` and `m45-5s`: `*-fold-today`, `-roll80`, `-roll90`, `-shoulder30`,
`-shoulder50`, `-shoulder70` and `-hue50`, with strips of the cores (`*-core-fold-strip`,
`*-core-fold-strip2`).

**The night picture on real pictures** (run, log `fold-r1-07-night`; luminance as the
matrix takes it, over 0.875). 22 pictures: 8 finder live photos and 7 imaging previews of
the 11-26 night, 4 stack pictures of that night and the three 11-29 stacks under rule (h).
Sky (median luminance): finder photos 0 to 0.004 (98 % to 100 % of their pixels 0),
imaging previews 0.004 to 0.008, stacks 0 to 0.028 (the Pleiades the highest). The 60th
percentile of each picture's non-zero luminance, the 11-30 proposal's black point: 0.004
to 0.729 on the finder's photos, 0.004 to 0.016 on the previews, 0.015 to 0.032 on the
stacks. Share of pixels at 32 of 224 or more at night, today → black 0.03 and square root:
M42 stacks 4.1–4.8 % → 10.2–13.7 %; Pleiades stack 0.5 % → 6.2 % (20.1 % with a black at
0.02, its sky lifted; 2.2 % at 0.04); imaging previews 0.4–4.2 % → 0.7–10.8 %; finder photos
0–0.50 % → 0–0.74 %, and with each picture's own black point one finder photo falls from
0.47 % to 0.33 %. Every sky stays at 0 red with 0.03. The renders: `m42-5s-fold-night-*`,
`imaging-m42-fold-night-*` and `finder-m42-fold-night-*`, each `today`, `fixed` and `own`.

**Each story's tests before it** (run). US1: above. US2 (log `fold-r1-18-us2-fails-before`):
on US1's tip the file does not build (`tone_rolled` is absent); on the draft's roll US2-S1,
S3, S5 and S7 fail (S3's saddles `[204, 204, 204]` where it expects `[222, 222, 222]`,
S7's `(0, 0)` `[157, 157, 204]` where it expects `[175, 175, 227]`) and S2, S4 and S6
pass; with `stack.png` left on `tone` US2-S4 fails with 5 at 255 (log
`fold-r1-14-us2-measures`); with the live picture left on `tone` US2-S6 fails, the star's
block 245.25 against 210.75 (log `fold-r1-17-us2-live-bites`). Measured at the tip:
US2-S4's 255s are 1, 2 and 1; US2-S6's block differs by 4.75, 6.00 and 0.50 counts, and
by 34.50, 15.00 and 33.25 with the live picture on `tone`, where the review's ring round
the star differs by under 1.1 either way, the ring lying below the shoulder (logs
`fold-r1-15-us2-live-block`, `fold-r1-16-us2-live-stats`). US3 (log
`fold-r1-23-us3-fails-before`): on US2's tip both Vitest tests fail (the filter is the
matrix alone; `DESIGN.md` lacks the words) and the night e2e test fails, Chromium drawing
0, 4, 14, 28, 42, 84, 140 and 223; with US3 it draws 0, 0, 39, 69, 89, 133, 175 and 222
(log `fold-r1-22-us3-e2e-measure`).

**One mutation per FR** (run, log `fold-r1-25-mutations`, each on the tip and restored).
FR-001 without the whole-sub read: US1-S1 fails, `soft` 0; FR-001 reading the kept region
again: US1-S1 fails on its 2nd measure's region; FR-002 dropping too few over the whole
sub as `too_few_stars`: US1-S1 (1) and US1-S2 (5) fail; FR-003 with the old reason line:
US1-S3; FR-004 with `SHOULDER` 0.6: US2-S1, US2-S3 and US2-S7 fail (US2-S1's (0, 0) 229);
FR-004 grey above the shoulder: US2-S7, (0, 0) `[227, 227, 227]`; FR-005: US2-S4 and
US2-S6, above; FR-006 with the old `stack.png` sentence: US2-S5; FR-007 with the gamma's
exponent 0.6 (grey 16 gives 29) or no black point (grey 4 gives 26): US3-S1, and US3-S3
on today's filter, above; FR-008 with the old parenthesis: US3-S2.

**The gates at the probe's tip** (log `fold-r1-24-tip-gates` at 02e9f8bd, the harness
gone; 20b5106a after it changes one comment line, Prettier-checked): `cargo fmt --check`, clippy with `-D warnings`, both `cargo doc` runs, nextest of
the whole workspace (1,681 of 1,681) and the doc tests passed; in `crates/finder/web`,
`npm ci --offline`, the typecheck, Prettier, Vitest 634 of 634 in 71 files, the build and
the dist check passed, and `CI=1 npm run e2e`, with the gates' Playwright browser cache,
passed (§ Prerequisites 6).

**Probe round 1, from this trio alone** (run; the operator's `probe-068-r1-logs` and the
round's report). `probe/068-r1` from 3a0cf290 (21d5354a and this trio): 11f17a29 and
27527a7c US1, 8ca2b619 and dac52a14 US2, 79cd8361 and 36205773 US3, built from spec.md,
plan.md and tasks.md alone. 0 blocking and 4 clarity defects; every scenario's bytes
matched an independent working of FR-004 and FR-007, § Interfaces compiled as written,
and each story's tests failed before it as tasks.md says. Each story's whole diff from its
own base: US1 15,099 B, US2 20,612 B, US3 10,235 B. At 36205773 every command
`ergane.yaml` names passed: nextest 1,681 of 1,681, Vitest 634 of 634 in 71 files and
`CI=1 npm run e2e` 46 of 46 among them. Of its mutations 26 bit and four survived: a stop
not abandoning the whole sub's read, `top` taken before the gains, no `tone` for a `top`
at most `span` (in two forms), and γ from 10 halvings.

**The fold of probe round 1** (run, logs `fold-probe-r1-*`). US2-S7's γ in spec.md's
oracles is 92.0, as FR-004 gives it (79.8 would draw `(0, 0)` `[174, 174, 226]`), and
every number here that FR-004 gives from a scene or from a stack's span and top was
checked against a fresh working of it (log `fold-probe-r1-01-oracle`): the scenarios'
bytes and γ, the mutations' bytes, and the night's three stacks' γ (1729, 261, 600) and
today's white (219, 224, 221); the dips and shares measured on the night's pictures were
not run again. US1-S4, US2-S8 and US2-S2's third pixel were committed on `probe/068-r1`,
tests only: be4359ac (US1) and 246f928e (US2). Each passed on the code and failed under
the mutation round 1 found surviving: US1-S4 on its 1 s timeout with the whole sub's read not under the stop (and on
21d5354a's gate, its second measure in the kept region); US2-S8 with `top` taken before
the gains, `(0, 0)` `[178, 178, 231]`; US2-S2 with no `tone` for a `top` at most `span`,
or `top` forced above `span`, (20, 40) `[238, 238, 238]`. Round 1's US1 and US2 mutations,
run again at 246f928e, all bit but γ from 10 halvings (§ Read from the diff); US3's six
stand, its files untouched. Each story's whole diff with the fold, from its own base: US1
16,385 B, US2 21,355 B, US3 10,235 B. At 246f928e each story's focused commands passed
three times, and every gate command passed: fmt, clippy, both `cargo doc` runs, nextest
1,683 of 1,683, the doc tests; `npm ci --offline`, the typecheck, Prettier, Vitest 634 of
634 in 71 files, the build, the dist check and `CI=1 npm run e2e` 46 of 46.

**Read, not run:** that MCP's `get_stack` shows the new picture (it shrinks the kept
picture that US2-S6 decodes, `crates/finder/src/imaging/stack/service.rs:669`); that an
imaging run's stack takes the same gate (it starts the stack with
`StartRequest::default()`, and its tests passed unchanged); the 1 s set's worker figure
from the tracking review, and `behind` under (e); and that the phone's browser draws the
night filter as Chromium does.

## Read from the diff, not from a test

- FR-002's "no new key, reason or word": US1-S2 asserts the counts and US1-S3 the README;
  the absence of a new view key is read in the diff (`Dropped` and `StackView` unchanged).
- FR-004's γ to a relative 1e-6 or better: the scenarios' bytes hold for any γ from 4.1 %
  below to 6.4 % above the slope rule's (US2-S1, the tightest: 804.3 to 892.6 against
  838.7, worked from FR-004), so a coarse γ passes them (probe round 1: γ from 10
  halvings, 1.3 % off on US2-S1, passed every scenario); the bisection's 200 halvings are
  read in the diff. FR-004's `top` from the same f32 values as the percentiles: no integer
  scene can tell f32 from f64, so it is read in the diff (`levels` takes both from one
  list).
- FR-005 for MCP's `get_stack`: it shrinks the kept picture (035 FR-030), which US2-S6
  checks at its making.
- FR-007's comment sentence in `index.html` and that no other page file changes: read in
  the diff.

## Shapes that existing tests pin

- **035's gate.** `crates/finder/tests/console/stack_gate.rs`:
  `focus_measure_failures_far_out_and_disabled_gate` and
  `a_focus_failure_and_other_solver_errors_do_not_add_misses` assert `too_few_stars` 1 for
  a solved sub, with no region kept, whose measure answered too few stars; each literal
  becomes 0 (owner approval 1), and each keeps its `solver_failed`, far-out `soft`,
  disabled gate and hint assertions (run). With no region kept the read is already the
  whole sub's, so the fold's second read never runs there.
  `focus_region_is_retained_and_mapped_for_binning_and_roi`
  (`crates/finder/tests/console/stack_gate.rs:697`), the two median tests and
  `stopping_abandons_a_measure_in_flight` pass unchanged: their regions hold the scripted
  50 stars, and the 30 % test and the stop are unchanged (run).
- **035's solve outcomes.** `crates/finder/tests/console/stack_loop.rs:512`
  (`failed_solves_and_an_antipode_are_dropped`) passes unchanged: a solve's `TooFewStars`
  is still `too_few_stars` (run).
- **035's picture.** `crates/finder/tests/console/stack_display.rs:166` and
  `crates/finder/tests/console/stack_display.rs:250` pin `tone`'s and `render`'s bytes,
  which keep them; the kept picture's refresh and the busy worker's picture tests, and
  `stack_console.rs`'s `stack.png` size and gains tests, pass unchanged (run).
- **The page.** `crates/finder/web/src/components/StackBlock.test.tsx:200` and
  `crates/finder/web/src/components/ImagingRunBlock.test.tsx:159` pin `too few stars`: no
  component changes. `crates/finder/web/src/theme.test.ts:73` reads the first `values=` in
  `#red-only` as the matrix and its white under the ink: the matrix stays first and
  unchanged. Every e2e night check counts pixels redder than the ink or with green or blue
  (`crates/finder/web/e2e/console.spec.ts:39`, `crates/finder/web/e2e/stack.spec.ts:27`):
  the night picture's white stays 0.875 and its green and blue 0. All passed (run).
- **037's run and 036's steering.** `crates/finder/tests/console/imaging_run*.rs`,
  `steering_*.rs` and the MCP stack tests pass unchanged (run).
- **The layout test.** `crates/finder/tests/layout/main.rs:154`: a test binary's `main.rs`
  holds only `mod` lines whose names are lower-case letters and `_` (run).

## Decisions and the alternatives rejected

The owner decisions are in spec.md § Owner decisions, all five recommended. Below them:

| Decision | Chosen | Rejected |
|---|---|---|
| Where the whole-sub read is decided | the stack's worker, on `focus::read`'s answer for the kept region | `focus::read` or `MIN_STARS` (033's rules, which the focus aid uses and 066 changes) |
| What an unmeasured sub records | nothing: no `focus_arcsec`, not pushed to the readings | a `null` reading in `stack.json` (a new shape for one figure) |
| The picture's new curve | a new `tone_rolled` beside `tone`, the service's two calls switched | `tone` changed in place (035's tone tests' worked bytes would need replacing: another owner approval) |
| The top of the rise | the largest covered value after planes and gains, shared by the channels as the span is, from the same f32 values | a high percentile (the 99.99th still clipped the 1 s stack's stars, `t4`); a top per channel (US2-S7's blue would reach 255) |
| The colour above the shoulder | each pixel's brightest channel sets the rise; the others keep their share under today's curve without its clamp | each channel by itself (rule (g): the core's nebula washes grey) |
| The rise's strength | γ with the slope matched at the shoulder, found by bisection | a fixed γ (the draft's fixed 30 merged the stars more); a closed form (none exists for γ/asinh(γ)) |
| `SHOULDER` | 0.5 | 0.3 (the stars clearer, the core's nebula darker and flatter, more of the picture changed); 0.7 (the stars as close as `KNEE` 0.9's) |
| The night picture's home | the page's `#red-only` filter, two primitives after the matrix | a table of values (more numbers for one curve); the matrix's own offset (the theme test reads the matrix) |
| The night picture's black point | 0.03 of luminance, fixed | 0.02 (lifts the Pleiades stack's sky); 0.04 (fewer faint pixels); each picture's own (fails on the finder's photos) |
| The story cut | three: the gate; the picture; the night picture | two (the night picture is page only and its decision is the owner's apart); four with the READMEs apart (each README change is four lines) |

## Interplay with the specs drafted beside it

- **065** (the scope node's INDI settings) writes only `crates/scope-node/**`: no file in
  common.
- **066** (the imaging focus aid reads a sparse field) changes `focus::find_region`,
  `focus::read` and `focus/run.rs`, and owns an imaging run's own focus check. This spec
  changes none of them; the gate's decision stays in the stack service. **For 066's
  drafter:** the gate reads the kept region, so 066 changes where the gate reads, not only
  what `read` answers. A whole-frame fallback that keeps the whole sensor as the focus
  region makes the gate read the whole sub on every sub, (b)'s 0.8 to 1.3 of a solve a sub;
  a one-star box holds fewer than 5 stars, so with this spec every sub falls back to a
  whole-sub read (and under decision 1 (a), the gate would be silently off). 066's record
  names this spec if it writes the README's `## Live stack` or
  `crates/finder/tests/console/main.rs`.
- **067** (GoTo) writes `crates/finder/src/{goto,model,live,session,capture}.rs`, the GoTo
  and Track parts of `api.rs`, the page's GoTo and mount views and `tests/motion/goto/`, and
  shares `crates/finder/README.md` (its GoTo sections), not `## Live stack`.
- **The Image page (070) and the page frame (063)**, proposed on 2026-11-30, own the night
  picture's zoom and the Image page's layout; if either lands first and writes
  `crates/finder/web/index.html` or `DESIGN.md`, US3 is re-anchored on it.
- **The tracking brief's queue** owns steering latency and the `behind` rule (035 FR-024);
  owner decision 4 (d), skipping the gate's read while another sub waits, is named to it:
  it would remove decision 1 (e)'s price on short subs. US2 and US3 add nothing to the
  worker's sub path.

## User Story 1 - The gate

The worker's second read and its match on `focus::read`'s answer, the two literals of
`stack_gate.rs`, the README's two reason lines, `stack_unmeasured.rs` and its `mod` line.

## User Story 2 - The picture

`display::tone_rolled`, `display::SHOULDER` and their private helpers, the service's two
calls, the README's display words, `stack_picture.rs` and its `mod` line.

## User Story 3 - The night picture

The two filter primitives in `crates/finder/web/index.html` and the build in
`crates/finder/web/dist/index.html`, `DESIGN.md`'s sentence, `nightPicture.test.ts` and
`night-picture.spec.ts`.

## Verification (every story, before proposing)

- **The factory gates** (`ergane.yaml` at 21d5354a), both run by every story, the judge
  seeing their results:
  - `lint` = `cargo fmt --all --check`,
    `cargo clippy --workspace --all-targets --all-features --locked -- -D warnings`,
    `RUSTDOCFLAGS="-D warnings" cargo doc --workspace --no-deps --all-features --locked`
    and `RUSTDOCFLAGS="-D warnings" cargo doc -p finder --no-deps`;
  - `test` = `cargo nextest run --workspace --all-targets --all-features --locked`,
    `cargo test --workspace --locked --doc`, and then, in `crates/finder/web`,
    `npm ci --no-audit --no-fund`, `npm run typecheck`, `npm run format:check`,
    `npm test`, `npm run build`, `git status --porcelain -- dist | (! grep .)` and
    `CI=1 npm run e2e`.
- **CI in the merge queue** runs every required `ci.yml` job.

## Prerequisites before this spec is flipped to `ready`

1. **The earlier specs have landed:** every spec in `depends_on_landed`. Met: each is on
   `main` at 21d5354a.
2. **This spec is re-anchored on whichever of 065, 066, 067 and any later page spec has
   landed.** Met while `main` is 21d5354a, as it was at probe round 1's fold: none of them
   has landed. If one lands before the flip, this waits for that re-anchor: re-read every
   file of § Project Structure and every test of § Shapes on the landed `main`, move every
   `path:line`, name the landed stories in the record's `shared_writes`, add their specs to
   `depends_on_landed`, and run the validator and preflight again.
3. **The owner decisions are answered and the owner approvals given** (spec.md § Owner
   decisions, § Owner approvals). Met: the owner answered all five with their
   recommendations and flipped the spec on 2026-11-30 ("All 5 recs, flip"), after the
   mockups of 11-30 were updated to the recommended pictures.
4. **A cynical review** of this trio, folded. Met: round 1 (0 blockers, 3 majors, 7
   minors) is folded here (§ Refinement Record); a second round would be the operator
   seat's call.
5. **Probe builds.** A probe round builds the stories from this text alone, and its
   defects are folded. Met: round 1 built all three on `probe/068-r1` from 3a0cf290 (tip
   36205773; 0 blocking, 4 clarity), and its four defects are folded here, the new
   scenarios proven on `probe/068-r1` at 246f928e (§ What was run).
6. **The page half has run once.** Met on the probe's tip, 02e9f8bd, on probe round 1's
   tip, 36205773, and on its fold's, 246f928e: Vitest 634 of 634 and `CI=1 npm run e2e` 46
   of 46 each time (§ What was run).
7. **No operator-staged files are needed.** Met: no story reads a file outside the
   repository.

## Outside the factory

Written, not run. Each is the owner's, with the owner's go, on the next field night once
this spec has landed and its build is on the kit.

**A. A 0.5 s set on M42's core.**
1. With Track on M42 and the focus region the console keeps (any, from any night), set the
   imaging camera to 0.5 s at the night's gain and start a counted stack of 120 from the
   Stack block, the focus gate on (the default).
2. Expect `dropped.too_few_stars` only for subs that did not solve, and none of N12's
   drops: of the subs that solve, every one stacked but those dropped `soft`, `behind` or
   `off_field`. Expect more `behind` than a 1 s set loses: many 0.5 s subs are read over the
   whole sub (decision 1's price). Note `taken`, `stacked`, each reason and
   `last.took_ms`.
3. Expect the picture, on the page and in `stack.png`, to split the Trapezium's four
   stars in the nebula's colour, as the 1 s set's does in the probe's `hue50` pictures.

**B. A 5 s set of a faint field** (the Pleiades or the nebula's wings): its picture
should be the night's as it was, byte for byte wherever a pixel is fainter than half the
stretch's white; only the brightest stars, about a tenth of a percent of the picture,
change, drawn darker than today's white and in their own colour.

**C. Night mode at the telescope.** With night mode on, the stack's picture, an imaging
frame and the finder camera's live photo should show the nebula's wings and faint stars
in red while the sky stays black; Hold to see colour shows the colours as before.

## Plan traps

1. **The story size.** Mechanism: a story's whole diff is judged up to 64 KiB, and the
   factory's builds have run up to 1.35 times a probe's; the line is 60 % of 65,536 B at
   that overrun, 39,321 B, or 29,127 B on the probe. US2 is the largest, 21,355 B on probe
   round 1 with its fold, 44.0 % at the overrun (7,772 B under the line); US1 16,385 B,
   33.8 %; US3 10,235 B, 21.1 %. Check: the record's `writes`, and the story's diff against
   § What was run's sizes.
2. **The layout test** (`crates/finder/tests/layout/main.rs:154`). Mechanism: a test
   binary's `main.rs` may hold only `mod` lines of lower-case letters and `_`. Check:
   `mod stack_unmeasured;` after `mod stack_reject;` (US1) and `mod stack_picture;` after
   `mod stack_loop;` (US2), in `crates/finder/tests/console/main.rs`.
3. **The scripted solver counts measures over the console's life, and a sparse region
   takes two.** Mechanism: `ScriptedSolver`'s `measure_script` names the n-th measure from
   the console's start; the focus aid's frames are measured too, and a sub whose kept
   region answers too few stars is measured again over the whole sub. Check: US1-S1 reads
   the `measure_log`'s length once the aid has stopped and scripts the measures after it,
   the whole sub's reads included, as US1-S1 numbers them; US1-S4 counts from the same
   length.
4. **The two literals and nothing else.** Mechanism: the oracle rule forbids editing an
   existing test beyond what the spec names. Check: the diff of `stack_gate.rs` is the two
   lines, `1` to `0`.
5. **`tone`'s bytes.** Mechanism: 035's tone tests pin `tone`'s and `render`'s worked
   bytes, and the service no longer calls `tone`. Check: `levels`, `value` and `paint` keep
   `tone`'s arithmetic, f32 percentiles of the same values, and its tests pass unchanged.
6. **The rise divides by `1 − T(j)`, `top − j`, `span` and T(M).** Mechanism: `span` is at
   least 1.0 (035 FR-028), T(j) is below 1 for `SHOULDER` below 1, `top` above `span`
   exceeds j, and M above j makes T(M) positive; a `top` no larger than `span` takes `tone`
   before any matters. Check: US2-S2, whose 400 at (20, 40) lies between the shoulder and
   the white: `tone`'s 236 where the rise would draw 238.
7. **A half in a worked byte.** Mechanism: `round` of a value near .5 can fall either way
   with a γ a hair different. Check: US2-S1's bytes are 220.69, 196.67, 233.32, 241.95,
   245.31 and 255 before rounding, US2-S2's 236.14, US2-S3's 255, 221.98 and 163.20,
   US2-S7's 175.04, 226.95 and 218.89, and US2-S8's 175.04, 226.95, 182.80, 218.89 and 255.
8. **The scene camera's frame.** Mechanism: the stand-in's synthetic frames are a ramp, so
   no value stands above the white; US2-S4 and US2-S6 rewrite each sub's samples by column
   and row before the console reads them, keeping the frame's size, Bayer pattern, timing
   and abort. Check: the camera answers the synthetic camera's `describe`, `status`,
   `apply` and `abort`.
9. **The live picture is a JPEG.** Mechanism: JPEG moves a sharp star's pixels by a few
   counts, and in the scene only the star's own pixels lie above the shoulder, so a ring
   round the star cannot tell the curves apart. Check: US2-S6 compares the star's 2 × 2
   block's mean, within 10.
10. **The theme test reads the filter's first `values`.** Mechanism:
    `crates/finder/web/src/theme.test.ts:73` takes the first `values="` after
    `<filter id="red-only"` as the matrix, and `tableValues` would match too. Check: the
    matrix stays the filter's first element; US3 adds no `tableValues`.
11. **The page's build is committed.** Mechanism: the `test` gate's dist check fails when
    `crates/finder/web/dist/` is not the build of the page beside it; `dist/` is marked
    `-diff`, so its change shows as one line. Check: `npm run build` after the change and
    commit `dist/index.html`; Prettier formats `index.html`.
12. **A mid-epic fix to a criterion needs a relaunch.** Mechanism: the judge grades the
    dispatched spec. Check: fold every defect before dispatch.
13. **Do not set `CARGO_TARGET_DIR`.** The gates build into the worktree's own `target/`
    (`ergane.yaml`).

## Risks

- **US1-S1's wait for the focus aid's reading** relies on the aid's first frame being
  measured within 300 s of paused time on the stand-in rig, as
  `crates/finder/tests/console/stack_gate.rs:697` does; a slower aid fails the wait, it
  does not pass the test.
- **A soft sub's region is sparse more often than a sharp one's**, not by chance: a softer
  star's peak is lower, so fewer stars pass the measure's threshold (sub 2681, 4 stars in
  the kept tile, 1.33 times the median over the whole sub). Decision 1 (e) reads such a sub
  over the whole sub and drops it `soft`; under decision 1 (a) it would be stacked
  unmeasured, and a run of them would leave the gate blind as focus drifts.
- **(e)'s whole-sub read lands on short subs over a sparse tile**, where the worker is
  already behind: at 0.5 s, more subs `behind` (inferred, decision 1); decision 4 (d) is
  the tracking work's lever.
- **The rise's top is one value.** A single bright outlier that survives calibration and
  rejection draws the band above half the white darker; nothing is clipped, and below half
  the white the picture is today's.
- **Colour in star cores** shows the mosaic's colour fringes that today's white hides.
- **The night picture's numbers are fixed.** A sky brighter than 0.03 of luminance
  (twilight, the Moon) is lifted with the rest; on the 22 pictures measured none was.
- **The look is the owner's** (owner decisions 3 and 5): a different rule or shoulder
  re-cuts US2 only, a different black point or curve US3 only.

## Refinement Record

Drafted on 2026-11-30 by a spec session for the plate-solver operator seat against `main`
at 21d5354a, at the owner's "triage all" of that day, from a probe of that day on
`probe/068` (N12 reproduced on the stand-in rig; the gate's options and the picture's
candidates measured on the field night's subs and stacks; two stories built, each story's
tests failing before it and every `lint` command and the `test` gate's cargo commands
passing at the tip), and a reading of 033's focus reading, 035's stack and display, 059's
count, the Stack block, the constitution, the glossary, the ADRs and the survey of
2026-11-15. Folded the same day by a fold session after cynical review round 1 (0
blockers, 3 majors, 7 minors): decision 1 re-measured with option (e), now recommended and
built; decision 3 re-measured with knee 0.9, two shoulders and a colour-keeping shoulder,
now recommended and built; US2-S6 proves the live picture and US2-S7 a coloured pixel; the
night picture of the owner's 11-30 proposal measured on 22 real pictures and built as US3;
the probe's tip, 02e9f8bd, passed every `lint` and `test` gate command, each story's tests
failing before it and one mutation per FR bitten. Probe round 1 then built the three
stories from this text alone on `probe/068-r1` (from 3a0cf290, tip 36205773; 0 blocking,
4 clarity), and a fold session folded its four defects the same day: US2-S7's γ in
spec.md's oracles, US2-S8 (the top after the gains), a third pixel in US2-S2 (the
fallback at `top` at most `span`) and US1-S4 (a stop during the whole sub's read), each
committed on `probe/068-r1` (246f928e), passing on the code and failing under the
mutation round 1 found surviving. Writes come from the task text. Shared
writes name the spec story that last wrote the same file on `main`; within the spec, US2's
files written by US1 are ordered by `depends_on_merged`; 065, 066, 067 and later page specs
are re-anchored at the flip (§ Prerequisites 2). `crates/finder/web/index.html` was last
written before the factory's specs (11989bc6), so no story is named for it.

The owner answered every decision with its recommendation and flipped the spec on
2026-11-30 ("All 5 recs, flip"); this record is written to those answers. No open question is left: each choice is an
owner decision with a recommendation.

```yaml
version: 1
reviewed_revision: 21d5354a5940f739f9848ba3711ddede08707c04
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/stack_unmeasured.rs
        status: new
        disposition: add
        assertion: "stand-in rig, focus aid run on tile (1, 1) and stopped (kept region x 20, y 16, 20 x 16); the star measures after the aid's, counted from 1, answer SolveError::TooFewStars {detail: Some(\"4 stars\")} at the 1st, 2nd, 3rd, 5th, 7th and 11th and 2.7 px at the 12th; POST /api/imaging/stack {}, wait until stacked >= 8, DELETE: answer's stack.dropped.too_few_stars 0, soft 1, every other reason but unprocessed 0, taken = stacked + soft + unprocessed; focus_median_arcsec 4.32 within 1e-9; stack.json reference.frame_id = its first sub's frame_id, its subs before the first unprocessed one (>= 9) all stacked but the 7th soft, the 1st with no focus_arcsec, the 7th 5.832 and every other 4.32 within 1e-9; the star measures after the aid's (>= 13) each of a 64-wide sub, the 2nd, 4th, 6th, 8th and 12th with no region and every other in region x 20, y 16, 20 x 16"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/stack_unmeasured.rs
        status: new
        disposition: add
        assertion: "stand-in rig, no focus region kept, star measures 1-4 too few stars, 5-11 2.0, 2.0, 2.0, 2.0, 2.7, 2.0, 2.7 px, solve 12 SolveError::TooFewStars {detail: None}; POST {}, wait until last.frame_id >= 12, DELETE: too_few_stars 1, soft 1, focus_median_arcsec 4.32 within 1e-9; stack.json first twelve subs frames 1-12 in order, 1-10 stacked, 11 soft, 12 too_few_stars; subs 1-4 and 12 no focus_arcsec, 9 and 11 5.832, 5-8 and 10 4.32, each within 1e-9; the first eleven measures of the whole sub (region None)"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/stack_unmeasured.rs
        status: new
        disposition: add
        assertion: "README white space joined holds '- `too_few_stars`: the imaging solve found too few stars.' and 'it is taken in the console's kept focus region when that region lies inside the sub and holds enough stars to measure, otherwise over the whole sub. A sub with too few stars to measure even over the whole sub has no focus reading and is stacked as with the gate off; it is not one of the readings the median counts.', and not 'the solve or focus reading found too few stars'"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/stack_unmeasured.rs
        status: new
        disposition: add
        assertion: "stand-in rig with the kept focus region; the first star measure after the aid's answers too few stars, every measure after the aid's waits 30 s (measure_wait); POST /api/imaging/stack {}, wait until the measure_log holds two measures after the aid's, DELETE /api/imaging/stack within a 1 s tokio::time::timeout: the second measure after the aid's had no region, the answer came within 1 s, stack.stacked 0, stack.dropped.unprocessed >= 1"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/console/stack_gate.rs
        status: existing
        disposition: replace
        assertion: "focus_measure_failures_far_out_and_disabled_gate and a_focus_failure_and_other_solver_errors_do_not_add_misses: a solved sub, no region kept, whose third star measure answers too few stars gives dropped.too_few_stars 0 (the literal 1 at lines 413 and 661 becomes 0); solver_failed 1, the far-out soft, the disabled gate and the misses' hint asserted as before"
        decision: "spec.md:Owner approvals 1"
      - path: crates/finder/tests/console/stack_loop.rs
        status: existing
        disposition: preserve
        assertion: "a sub whose imaging solve answers TooFewStars is dropped too_few_stars and counts a miss (failed_solves_and_an_antipode_are_dropped)"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/console/stack_gate.rs
        status: existing
        disposition: preserve
        assertion: "the kept focus region is mapped for binning and region of interest and read in each sub, the whole sub otherwise; the 30 % test after five readings; a stop abandons a measure in flight"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "035 FR-022's region rule for a region outside the sub, soft for far out or above 1.3 times the median of five or more readings, and solver_failed for a failed measure"
      - "035 FR-017's twelve reasons, with too_few_stars for a solve that found too few stars"
      - "the view's and stack.json's keys, and the page's words"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(/^stack_unmeasured::|^stack_gate::/)'"
        - "cargo nextest run -p finder --locked --test console --test mcp -E 'test(/stack|imaging_run|steering/)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/stack/service.rs
      - crates/finder/README.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/stack_gate.rs
      - crates/finder/tests/console/stack_unmeasured.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/stack/service.rs
        other_spec: 059-stack-stops-at-a-count
        other_story: US1
        disposition: merge_order
        reason: "068 depends_on_landed 059, whose US1 last changed the stack service (cfdff2bc)"
      - path: crates/finder/README.md
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "068 depends_on_landed 060, whose US4 last changed the finder README (c46e735d)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "068 depends_on_landed 060, whose US3 last changed console/main.rs (fc5435f5)"
      - path: crates/finder/tests/console/stack_gate.rs
        other_spec: 035-live-stack
        other_story: US6
        disposition: merge_order
        reason: "068 depends_on_landed 035, whose US6 last changed stack_gate.rs (89b4be1d)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "grey 64 x 48 picture, 500 in its first 100 pixels row by row, 250, 1500, 4000, 6000, 20000 at (10,40), (20,40), (30,40), (40,40), (50,40); display::tone_rolled with flat planes, gains 1, stretch 10: (0,0) [221;3], (10,40) [197;3], (20,40) [233;3], (30,40) [242;3], (40,40) [245;3], (50,40) [255;3], (60,40) [0;3]"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "grey picture, 500 in its first 100 pixels, 250 at (10,40) and 400 at (20,40); tone_rolled: (0,0) [255;3], (10,40) [197;3], (20,40) [236;3], (60,40) [0;3]"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "grey picture, 400 over the 20 x 20 square from (22,12), stars 30000 at (30,20), (33,20), (30,23), (33,23), saddles 1200 at (31,20), (32,20), (31,23), (32,23), (30,21), (30,22), (33,21), (33,22); tone_rolled: each star [255;3], each saddle [222;3], (31,21) [163;3]; tone: every star and saddle [255;3]"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "stand-in rig with the scene camera (40000 at columns 32-33 of rows 24-25, 3000 over columns 26-39 of rows 18-31, 1000 elsewhere); POST /api/imaging/stack {}, wait until stacked >= 2, DELETE, decode runs/<id>/stack.png: in each of its three channels at least 1 and at most 4 pixels are 255"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "README white space joined holds 'A pixel whose brightest channel passes half of that span reaches the top of the range only at the stack's brightest value, keeping its colour, so star cores and a bright nebula's core are not clipped to white; every other pixel is as the `asinh` curve alone makes it.' and 'its brightest values kept as the page's are.'"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "stand-in rig with the scene camera; POST /api/imaging/stack {}, wait until stacked >= 2, DELETE, GET /api/imaging/stack/preview.jpg answers 200; the decoded JPEG and runs/<id>/stack.png have the same size, and over the star's 2 x 2 block (columns 32-33 of rows 24-25) the JPEG's mean in each channel is within 10 of stack.png's"
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "64 x 48 Reduced, all covered, 600 in all three channels of its first 100 pixels, red 8000, green 4000, blue 2000 at (20,40), 0 elsewhere; tone_rolled with flat planes, gains [1, 1, 2], stretch 10: (0,0) [175, 175, 227], (20,40) [255, 219, 219], (60,40) [0, 0, 0]"
        decision: "spec.md:US2-S7"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "64 x 48 Reduced, all covered, 600 in all three channels of its first 100 pixels, red 2000, green 4000, blue 4000 at (20,40), 0 elsewhere; tone_rolled with flat planes, gains [1, 1, 2], stretch 10: (0,0) [175, 175, 227], (20,40) [183, 219, 255], (60,40) [0, 0, 0]"
        decision: "spec.md:US2-S8"
      - path: crates/finder/tests/console/stack_display.rs
        status: existing
        disposition: preserve
        assertion: "display::tone's worked bytes (197 at half the span, gains, shared span, noise, planes, uncovered black) and display::render's band and shrink are unchanged"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/console/stack_console.rs
        status: existing
        disposition: preserve
        assertion: "stack.png is a full-size RGB8 picture, and changed gains or stretch change it"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "035 FR-028's tone and FR-026's reduce, FR-027's background, FR-030's shrink unchanged"
      - "stack.fits's samples and cards unchanged"
      - "a picture with nothing brighter than today's white is today's, byte for byte, and every pixel whose brightest channel is at most half today's white keeps today's bytes"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(/^stack_picture::|^stack_display::/)'"
        - "cargo nextest run -p finder --locked --test console --test mcp -E 'test(stack)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/stack/display.rs
      - crates/finder/src/imaging/stack/service.rs
      - crates/finder/README.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/stack_picture.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/stack/display.rs
        other_spec: 035-live-stack
        other_story: US7
        disposition: merge_order
        reason: "068 depends_on_landed 035, whose US7 last changed display.rs (dbe6bbae)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/web/src/nightPicture.test.ts
        status: new
        disposition: add
        assertion: "index.html's #red-only filter: elements in order feColorMatrix, feComponentTransfer, feFuncR, feComponentTransfer, feFuncR, no feFuncG, feFuncB or feFuncA; red worked primitive by primitive as SVG defines them (matrix, linear slope*C + intercept, gamma amplitude*C^exponent + offset, each clamped to [0, 1]) for greys 0, 4, 16, 32, 48, 96, 160, 255: round(255*C) = 0, 0, 41, 70, 90, 133, 175, 223"
        decision: "spec.md:US3-S1"
      - path: crates/finder/web/src/nightPicture.test.ts
        status: new
        disposition: add
        assertion: "DESIGN.md white space joined holds 'then luminance at or below 3% is black and the rest rises as a square root to the same white, so a picture's faint half stays visible in red while its sky stays black'"
        decision: "spec.md:US3-S2"
      - path: crates/finder/web/e2e/night-picture.spec.ts
        status: new
        disposition: add
        assertion: "Chromium at 412 x 915, the console's page at / with finder.night stored true: data-theme night; a row of eight 24 px squares of class photo, greys 0, 4, 16, 32, 48, 96, 160, 255, screenshotted: each middle pixel green and blue 0, red within 3 of 0, 0, 41, 70, 90, 133, 175, 223"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/e2e/night-picture.spec.ts
        status: new
        disposition: add
        assertion: "Chromium at 412 x 915, the console's page at / with finder.night stored false: data-theme day; the same row screenshotted: each middle pixel's three channels within 1 of its grey"
        decision: "spec.md:US3-S4"
      - path: crates/finder/web/src/theme.test.ts
        status: existing
        disposition: preserve
        assertion: "the #red-only filter's first values are the luminance matrix, green and blue rows zero, white under the night ink; [data-theme=\"night\"] .photo takes url(#red-only)"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/web/e2e/stack.spec.ts
        status: existing
        disposition: preserve
        assertion: "at night no pixel is redder than the ink or has green or blue, but the held picture, which shows colour while Hold to see colour is held"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "the night edition's matrix and its one .photo rule; the day edition's photographs"
      - "Hold to see colour: the held picture leaves .photo, at most 10 seconds a hold"
      - "the page's bundles: only dist/index.html changes"
    checks:
      development:
        - "npx vitest run src/nightPicture.test.ts src/theme.test.ts (in crates/finder/web)"
        - "CI=1 npm run e2e -- e2e/night-picture.spec.ts e2e/stack.spec.ts e2e/console.spec.ts (in crates/finder/web)"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - DESIGN.md
      - crates/finder/web/index.html
      - crates/finder/web/dist/index.html
      - crates/finder/web/src/nightPicture.test.ts
      - crates/finder/web/e2e/night-picture.spec.ts
    no_write_reason: ""
    shared_writes:
      - path: DESIGN.md
        other_spec: 042-imaging-run-page-and-mcp
        other_story: US9
        disposition: merge_order
        reason: "068 depends_on_landed 042, whose US9 last changed DESIGN.md (5d8f5353)"
      - path: crates/finder/web/dist/index.html
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "068 depends_on_landed 060, whose US4 last changed the page's build (c46e735d)"
    open_questions: []
```
