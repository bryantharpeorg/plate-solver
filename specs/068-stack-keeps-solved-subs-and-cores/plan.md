# Implementation Plan: The Live Stack Keeps the Subs That Solve, and Its Picture Keeps the Cores

**Branch**: `068-stack-keeps-solved-subs-and-cores` | **Date**: 2026-11-30 |
**Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/068-stack-keeps-solved-subs-and-cores/spec.md`

## Summary

The stack's focus gate takes a solved sub's focus reading as today, in the kept focus
region when it lies inside the sub and over the whole sub otherwise; when 033's
`focus::read` answers that the region held too few stars to count, the sub now has no
reading and goes on as it would with the gate off, instead of being dropped as
`too_few_stars`. So `too_few_stars` keeps one meaning, the imaging solve's, and no key,
word or page line is added. The stack's picture, the live JPEG and `stack.png`, keeps
035's curve up to 035's white, now at 80 % of the range, and rolls the values that curve
clips into the top fifth, up to the stack's brightest value, with the slope matched at the
white; a picture with nothing above the white is today's, byte for byte.

Two general rules remove the bookkeeping the owner would otherwise approve item by item
(spec.md § Owner decisions): **the focus gate drops only a sub it measured**, and **the
picture clips nothing the stack holds**. The first needs no new reason word, view key,
page line, README key or worker time; the second needs no second picture, no page
control, no choice by exposure and no change to `stack.fits`.

Two stories: the gate, with the README's reason lines; the picture, with the README's
display words. On the probe they measure 12,283 B and 16,739 B, at most 25.5 % of 65,536 B
and 34.5 % at the factory's 1.35 times (§ Plan traps 1).

## Technical Context

**Language/Version**: Rust, MSRV 1.96, stable in CI. No page change.

**Primary Dependencies**: none new. `Cargo.toml`, `Cargo.lock`, `package.json` and
`package-lock.json` do not change.

**Storage**: nothing new. `stack.json` keeps its keys; a sub with no focus reading has no
`focus_arcsec`, as with the gate off. `stack.png` changes its bytes, `stack.fits` none.

**Testing**:
- `crates/finder/tests/console/stack_unmeasured.rs` (new, US1): US1-S1 and US1-S2 on the
  stand-in rig under `#[tokio::test(start_paused = true)]`, US1-S3 under `#[test]`;
  `crates/finder/tests/console/stack_gate.rs` (existing, two literals replaced, owner
  approval 1).
- `crates/finder/tests/console/stack_picture.rs` (new, US2): US2-S1 to US2-S3 and US2-S5
  under `#[test]`, US2-S4 on the stand-in rig with a scene camera of its own under
  `#[tokio::test(start_paused = true)]`.

**Target Platform**: the console beside the scope node, as the field kit is built. US1
adds no work to a sub; US2 adds one pass for the brightest value to each picture, which
the picture's three percentile passes already dwarf.

**Constraints**:
- 035's stack keeps its behaviour everywhere else: its counts, endings, queue, misses,
  hint, placement, rejection, files and words (SC-002).
- 033's focus reading (`focus::read`, `focus::find_region`, `MIN_STARS`) and the focus aid
  are used and not changed; 066 changes them.
- The steering (036, 040), the imaging run (037, 041), the solving (032), the calibration
  library (034) and the page are not changed.
- `crates/scope-node`, `crates/scope-link`, `proto/` and the simulator are not changed.
- `RUSTFLAGS="-D warnings"`, `--all-features` clippy, and rustdoc with warnings denied.
- No test uses a camera, a mount, ASTAP, a field frame or the network.

**Scale/Scope**: two stories; two changed source files
(`crates/finder/src/imaging/stack/service.rs`, `crates/finder/src/imaging/stack/display.rs`);
two new test files, two literals of one existing test and two `mod` lines; four README
lines.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, the plate solver, the imaging solver and the stack's pixel arithmetic are untouched: US1 changes which solved subs are added, US2 only the 8-bit picture made from the stack. Console work cites its sources: the asinh display curve is 035's, from the 2026-11-15 survey's OpenLiveStacker (`docs/research/2026-11-15-imaging-camera.md:329`); the roll above it answers the survey's own finding that the Trapezium's stars "stay separate in the data; it is the display stretch that merges them" (`docs/research/2026-11-15-imaging-camera.md:368`) and that "a stack of unclipped subs held in floating point never clips; only its display does" (`docs/research/2026-11-15-imaging-camera.md:375`). |
| II. Never weaken a gate | Two literals of one existing test are replaced, `crates/finder/tests/console/stack_gate.rs:413` and `crates/finder/tests/console/stack_gate.rs:661`, each `1` to `0`, named for the owner's explicit approval as the oracle rule asks (owner approval 1); each test keeps every other assertion. No golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. The only other edits to existing test files are two `mod` lines of `crates/finder/tests/console/main.rs`. `display::tone` and `display::render` keep their bytes, so 035's tone tests (`crates/finder/tests/console/stack_display.rs:166`, `crates/finder/tests/console/stack_display.rs:250`) pass unchanged (run). Every other existing Rust test passed unchanged at the probe's tip (run, § What was run). |
| III. Tests first, independent expectations | The oracles are the scripted solver's answers, the worked arithmetic of 035's standing solve (2.0 × 2.16 = 4.32, 2.7 × 2.16 = 5.832), 035's worked 197, the curve's bytes worked by hand from FR-004 (each away from a half), the scenes' own values and the README's words. No test reads `KNEE`, `FOCUS_GATE_MIN` or `MIN_STARS` for an expected value. Each story's tests fail before it (run). Time comes from a paused tokio clock. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml` or `Cargo.lock` change, no `unsafe`, nothing under `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `crates/scope-node` or `crates/scope-link`, no `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for in local sources only (no download): the survey of 2026-11-15, the ADRs, the vendored `reference-solutions/` (cedar-detect, cedar-solve: no stacking and no display curve) and the cargo registry's local copies (no crate for an astronomical display stretch or tone curve). For the gate there is nothing to adopt: it is one rule in the stack's own worker, and ASTAP's `-analyse` stays its measure. For the picture the survey names SharpCap's automatic black, mid and white points, whose default "gives over-saturated bright cores" and finds M42 "difficult to adjust correctly" (`docs/research/2026-11-15-imaging-camera.md:328`), OpenLiveStacker's asinh, which 035 adopted (`docs/research/2026-11-15-imaging-camera.md:329`), and the offline practice of two stacks joined with a mask (`docs/research/2026-11-15-imaging-camera.md:374`), which needs two sets. Siril's generalised hyperbolic stretch, whose highlight protection does a similar job, is known to the drafter but is not in the local sources, so this trio claims nothing about it. Nothing is adopted: the roll is about 40 lines beside 035's curve. |

## Project Structure

```text
crates/finder/
├── README.md                                  # US1: two reason lines; US2: the display words
├── src/imaging/stack/
│   ├── service.rs                             # US1: the gate's too few; US2: two calls
│   └── display.rs                             # US2: tone_rolled, KNEE
└── tests/console/
    ├── main.rs                                # US1, US2: one mod line each
    ├── stack_gate.rs                          # US1: two literals (owner approval 1)
    ├── stack_unmeasured.rs                    # US1, new
    └── stack_picture.rs                       # US2, new
```

## Interfaces

The code as it ran on `probe/068` (tip cc373899).

### `crates/finder/src/imaging/stack/service.rs` (US1)

In the worker's focus gate (`crates/finder/src/imaging/stack/service.rs:1294`), the match
on `focus::read`'s answer and what follows it become:

```rust
let reading = match read {
    Err(_) => return Err("solver_failed"),
    // A sub that solved is never dropped because its focus region
    // held too few stars to count (068): it has no focus reading
    // and goes on as with the gate off.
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
reading is never pushed.

### `crates/finder/src/imaging/stack/display.rs` (US2)

```rust
/// Where `tone`'s white sits in a picture with brighter values (068).
pub const KNEE: f64 = 0.8;

/// `tone`, with the values it would clip rolled into the top of the range
/// (068): up to `tone`'s white the same curve, scaled to `KNEE`; above it, up
/// to the brightest value, `KNEE + (1 − KNEE)·asinh(γ·u)/asinh(γ)`, u the share
/// of the way from that white to the brightest, γ chosen so that the slope does
/// not change at the white. With nothing brighter than the white, `tone`.
pub fn tone_rolled(reduced: &Reduced, planes: &[Plane; 3], gains: [f64; 3], stretch: f64) -> preview::Rgb;
```

`tone`'s per-channel pass becomes a private `levels(reduced, planes, gains)` answering the
three medians, the shared span and the shared `top` (each channel's largest covered value
less its median, the largest over the channels), with a private `value` for a pixel after
its plane and gain and a private `paint` that writes every covered pixel's three bytes and
leaves the others black; `tone` keeps its arithmetic and its bytes. `tone_rolled` answers
`tone` when `top <= span`; else its slope at the white,
`KNEE·stretch/√(1 + stretch²)/asinh(stretch)/span`, times `(top − span)/(1 − KNEE)` is the
ratio γ/asinh(γ) must meet, and a private `strength(ratio)` finds γ by bisection of
γ/asinh(γ) on 1e-9 to 1e15, 200 halvings in the logarithm, answering 0, a straight line,
for a ratio of at most 1. Each byte is `round(255·y)`.

### The stack service's two pictures (US2)

`Stacker::save`'s `stack.png` (`crates/finder/src/imaging/stack/service.rs:723`) and
`Stacker::make_picture`'s kept picture (`crates/finder/src/imaging/stack/service.rs:780`)
call `display::tone_rolled` where they call `display::tone`. `preview_within`, MCP's
`get_stack` and the page show the kept picture as before.

### The README (`crates/finder/README.md`)

US1, in `## Live stack`'s dropped reasons (`crates/finder/README.md:1661`,
`crates/finder/README.md:1663`):

```text
- `too_few_stars`: the imaging solve found too few stars.
```

and the `soft` line gains at its end:

```text
A sub whose focus reading finds too few stars to count has no reading and is stacked as
with the gate off; it is not one of the readings the median counts.
```

US2, in the display paragraph after `curve produce the picture.`
(`crates/finder/README.md:1702`), and at the end of the `stack.png` sentence
(`crates/finder/README.md:1738`):

```text
Values brighter than that span's white, which a plain stretch would clip, are rolled
into the top fifth of the range up to the stack's brightest value, so star cores and a
bright nebula's core keep their shape.
```

```text
picture with the final gains, background removal and stretch, its brightest
values rolled as the page's are.
```

## What was run and what was read

Logs, the harness's source (`harness/probe068.rs`), its readings (`gate/*.jsonl`), the
stacks it built and the pictures are under the operator's probe folder for 068, not in the
repository; each test's case and output is in the log named. The field night's subs and
stacks were read from the operator's copies; none is in the repository or in a test.

**The branch.** `probe/068` from 21d5354a: f34f264a and 64c2cc46 the harness (an example
binary, probe only); ea941818 US1; a2d81989 US2; 799b7d15 removes the harness so the gates
see the stories alone; cc373899 folds US1-S2's sub whose solve finds too few stars. The
sizes, each story's whole diff: US1 12,283 B (ea941818 with the fold), US2 16,739 B
(a2d81989).

**N12 reproduced on the factory's rig** (run). US1's tests on 21d5354a's source (logs
`11-us1-fails-before`, `20-us1-fails-before-final`): US1-S1 fails with
`dropped.too_few_stars` 4 where it expects 0, the four solved subs whose kept region's
measures answered too few stars; US1-S2 with 5 where it expects 1; US1-S3 on the README's
old line. With US1, the two existing tests of owner approval 1 fail on their literal
(`left: 0, right: 1`) and no other of the 256 stack, steering and imaging-run tests does
(log `12-us1-existing-before-literals`); with the literals replaced all 256 pass (log
`14-us1-stack-tests`).

**The gate's options on the field night's subs** (run, log `06-gate-options`; the
harness ran 033's `focus::read` and `focus::find_region` with the real imaging solver on
each sub, then applied the gate's order to the readings). The harness's "today" matched the
night's outcome for every sub it read whose solve succeeded (4 of 4, 47 of 47, 58 of 60:
the other 2 were `not_solved`, which it does not model).

| Subs read | Today | (a) too few is no reading | (b) whole sub | (c) reference's best tile |
|---|---|---|---|---|
| 0.5 s, the 4 kept | 2 stacked, 2 `too_few_stars` | 4 stacked, 2 unmeasured | 4 stacked | 4 stacked |
| 1 s, 47 of 138 | 43 stacked, 3 `too_few_stars`, 1 `soft` | 46 stacked, 3 unmeasured, 1 `soft` | 45 stacked, 2 `soft` | 45 stacked, 2 `soft` |
| 5 s, 60 of 123 | 60 stacked | 60 stacked | 60 stacked | 60 stacked |
| Pleiades 5 s, 1 | 1 stacked | 1 stacked | 1 stacked | 1 stacked |

Stars counted: the kept tile 4 to 5, 4 to 7, 9 to 13 and 10; the whole sub 72 to 74, 71
to 94, 111 to 134 and 98; the reference's best tile 14 to 18, 14 to 24, 13 to 16 and 14.
Each read's time, median, as a share of the same sub's own imaging solve on the probe's
machine: the kept tile 0.12, 0.06, 0.04, 0.03; the whole sub 1.26, 0.80, 0.81, 0.19; the
best tile 0.70, 0.33, 0.04, 0.10; and the reference's nine-tile search once 1.63, 0.67,
0.59, 0.33. Spread of the readings (median absolute deviation over the median): 1 s,
kept 6.0 %, whole 5.9 %, best 6.4 %; 5 s, kept 4.2 %, whole 2.0 %, best 4.3 %. The
solve's own share of a sub's work on the night is in the tracking review (the worker took
about 2.5 times the solve at 1 s); so (b) would add about a third to each sub's work.

**The picture's candidates on the field night's stacks** (run, logs `09-render` and
`10-render-knee`; the harness reduced each stack at full size with 035's `display::reduce`
and `display::background`, then toned it with 035's `tone` and with each candidate). The
stacks: the console's own `stack.fits` of the 90 × 1 s set; 58 of the first 5 s set's
sampled subs stacked by the harness with 035's `Stack` (background match and rejection)
and the night's solves, without a dark (the night's master dark was not on the probe's
machine); and the Pleiades set's reference sub alone. Today's white above the median
against the brightest value: 875 against 65,388 counts (1 s), 4,303 against 64,912 (5 s),
2,164 against 65,091 (Pleiades). γ at `KNEE` 0.8: 710, 99 and 238.
- Today's curve: the Trapezium one white blob in the 1 s and 5 s pictures.
- White at the brightest, asinh 10 (`t1`) or 3 (`t3`): the four stars apart, the nebula
  gone: owner decision 3 (b)'s second picture.
- White at the brightest with the strength fitted to put today's white at 75 % or 85 %
  (`t2`, `t4`, `t5`): no strength reaches it (the fit ran to its 1e6 bound); the picture
  washed grey and the vignetting showed: owner decision 3 (e).
- The roll at `KNEE` 0.7, 0.8 and 0.85, slope matched (`k5`, `k2`, `k1`), and 0.85 with a
  fixed γ 30 (`k4`): each splits the four stars in the 1 s and 5 s pictures with the
  nebula kept; 0.8 recommended; the fixed γ merges them more.
- The pictures for the mockups, each at most 1200 px wide, before (`before`), with the
  roll at 0.8 (`after`) and as a second picture (`alt-core-picture`), whole (`full`) and
  around the Trapezium at full scale (`core`), for `m42-1s`, `m42-5s` and `m45-5s`, and a
  strip of the knees (`m42-1s-core-choices`, `m42-5s-core-choices`).

**US2's tests** (run, logs `15-us2-first`, `16-us2-wiring-fails-before`): US2-S1 to
US2-S3's bytes, worked by hand beforehand, matched on the first build. With the service's
two calls put back to `tone`, US2-S4 fails (`channel 0: 5 at 255`), the other four pass;
on 21d5354a's source the file does not build (`tone_rolled` is absent).

**The gates at the probe's tip** (logs `17-tip-lint` and `18-tip-test` at 799b7d15,
`21-final-tip-gates` at cc373899): `cargo fmt --check`, clippy with `-D warnings`, both
`cargo doc` runs, nextest of the whole workspace (1,679 of 1,679 at 799b7d15) and the doc
tests passed. At 799b7d15 the harness was gone; with it, clippy refused the harness's own
loop (`needless_range_loop`), which no story carries. **The page half** at cc373899, though
no page file changes (logs `22-final-tip-page`, `23-final-tip-e2e`): `npm ci --offline`,
the typecheck, Prettier, Vitest 632 of 632 in 70 files (the Stack and imaging run blocks'
`too few stars` among them), the build and the dist check passed; `CI=1 npm run e2e`, with
the gates' Playwright browser cache, 44 of 44, `stack.spec.ts`'s night and colour checks
and `stack-count.spec.ts` among them, the release console making the rolled picture. A
first e2e run without that cache found no browser and is not counted.

**Read, not run:** that MCP's `get_stack` and the page show the rolled picture (they
serve the kept picture, `crates/finder/src/imaging/stack/service.rs:669`); that an imaging
run's stack takes the same gate (it starts the stack with `StartRequest::default()`, and
its tests passed unchanged); and the 1 s set's cost figure from the tracking review.

## Read from the diff, not from a test

- FR-002's "no new key, reason or word": US1-S2 asserts the counts and US1-S3 the README;
  the absence of a new view key is read in the diff (`Dropped` and `StackView` unchanged).
- FR-004's γ to a relative 1e-6 or better: US2-S1's bytes hold for any γ within 1e-3 of
  337.2; the bisection's 200 halvings are read in the diff.
- FR-005 for MCP's `get_stack`: it shrinks the kept picture (035 FR-030), which US2
  changes at its making.

## Shapes that existing tests pin

- **035's gate.** `crates/finder/tests/console/stack_gate.rs`:
  `focus_measure_failures_far_out_and_disabled_gate` and
  `a_focus_failure_and_other_solver_errors_do_not_add_misses` assert `too_few_stars` 1 for
  a solved sub whose measure answered too few stars; each literal becomes 0 (owner
  approval 1), and each keeps its `solver_failed`, far-out `soft`, disabled gate and hint
  assertions (run). `focus_region_is_retained_and_mapped_for_binning_and_roi`
  (`crates/finder/tests/console/stack_gate.rs:697`), the two median tests and
  `stopping_abandons_a_measure_in_flight` pass unchanged: the region rule, the 30 % test
  and the stop are unchanged (run).
- **035's solve outcomes.** `crates/finder/tests/console/stack_loop.rs:512`
  (`failed_solves_and_an_antipode_are_dropped`) passes unchanged: a solve's `TooFewStars`
  is still `too_few_stars` (run).
- **035's picture.** `crates/finder/tests/console/stack_display.rs:166` and
  `crates/finder/tests/console/stack_display.rs:250` pin `tone`'s and `render`'s bytes,
  which keep them; the kept picture's refresh and the busy worker's picture tests, and
  `stack_console.rs`'s `stack.png` size and gains tests, pass unchanged (run).
- **The page.** `crates/finder/web/src/components/StackBlock.test.tsx:200` and
  `crates/finder/web/src/components/ImagingRunBlock.test.tsx:159` pin `too few stars`: no
  page file changes. `crates/finder/web/e2e/stack.spec.ts` checks the picture's colours
  by day and its red at night; both passed with the rolled picture (run).
- **037's run and 036's steering.** `crates/finder/tests/console/imaging_run*.rs`,
  `steering_*.rs` and the MCP stack tests pass unchanged (run).
- **The layout test.** `crates/finder/tests/layout/main.rs:154`: a test binary's `main.rs`
  holds only `mod` lines whose names are lower-case letters and `_` (run).

## Decisions and the alternatives rejected

The owner decisions are in spec.md § Owner decisions, all four recommended. Below them:

| Decision | Chosen | Rejected |
|---|---|---|
| Where the unmeasured case is decided | the stack's worker, on `focus::read`'s answer | `focus::read` or `MIN_STARS` (033's rules, which the focus aid uses and 066 changes) |
| What an unmeasured sub records | nothing: no `focus_arcsec`, not pushed to the readings | a `null` reading in `stack.json` (a new shape for one figure) |
| The picture's new curve | a new `tone_rolled` beside `tone`, the service's two calls switched | `tone` changed in place (035's tone tests' worked bytes would need replacing: another owner approval) |
| The roll's top | the largest covered value after planes and gains, shared by the channels as the span is | a high percentile (the 99.99th still clipped the 1 s stack's stars, `t4`); a top per channel (it shifts colour at the cores) |
| The roll's strength | γ with the slope matched at the white, found by bisection | a fixed γ (30 merged the stars more); a closed form (none exists for γ/asinh(γ)) |
| `KNEE` | 0.8 | 0.7 (the nebula a third dimmer for no gain in the core); 0.85 (the stars closer to the nebula round them); 0.75 untried by itself |
| The story cut | two: the gate; the picture | one (the picture's look waits on the owner's mockups and should fold without touching the gate); three with the README apart (each README change is four lines) |

## Interplay with the specs drafted beside it

- **065** (the scope node's INDI settings) writes under `crates/scope-node/`: no file in
  common, though it may add a README line and a `mod` line, which are textual.
- **066** (the imaging focus aid reads a sparse field) changes `focus::find_region` and
  `focus::read` and `focus/run.rs`. This spec changes none of them; the gate's decision
  stays in the stack service. If 066 changes what `read` answers for a sparse region (a
  whole-frame fallback inside `read`, say), the gate inherits it: a reading where today
  there is none, judged by the same 30 % rule. Its record names this spec if it writes the
  README's `## Live stack` or `crates/finder/tests/console/main.rs`.
- **067** (GoTo) writes `crates/finder/src/{goto,model,live,session,capture}.rs`, the GoTo
  and Track parts of `api.rs` and the page's GoTo and mount views: no file in common but,
  likely, the README and `crates/finder/tests/console/main.rs`.
- **The tracking brief's queue** owns steering latency and the `behind` rule (035 FR-024);
  owner decision 4 (d) is theirs if wanted. This spec adds no time to a sub (US1) and
  none to the worker's sub path (US2 changes only the picture made between subs).

## User Story 1 - The gate

The worker's match on `focus::read`'s answer, the two literals of `stack_gate.rs`, the
README's two reason lines, `stack_unmeasured.rs` and its `mod` line.

## User Story 2 - The picture

`display::tone_rolled`, `display::KNEE` and their private helpers, the service's two
calls, the README's display words, `stack_picture.rs` and its `mod` line.

## Verification (every story, before proposing)

- **The factory gates** (`ergane.yaml` at 21d5354a):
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

1. **The earlier specs have landed:** every spec in `depends_on_landed`. Met: each is on
   `main` at 21d5354a.
2. **This spec is re-anchored on whichever of 065, 066 and 067 has landed.** Not met
   until the flip: re-read every file of § Project Structure and every test of § Shapes on
   the landed `main`, move every `path:line`, name the landed stories in the record's
   `shared_writes`, add their specs to `depends_on_landed`, and run the validator and
   preflight again.
3. **The owner decisions are answered and the owner approvals given** (spec.md § Owner
   decisions, § Owner approvals). Not met: decision 3 waits on the mockups.
4. **A cynical review** of this trio, folded. Not met.
5. **Probe builds.** A probe round builds the stories from this text alone, and its
   defects are folded. Not met: the stories were built on `probe/068` while the text was
   written.
6. **The page half has run once.** Met on the probe's tip, cc373899: Vitest 632 of 632 and
   `CI=1 npm run e2e` 44 of 44 (§ What was run); a probe round runs it again on its own
   tip.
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
   drops: of the subs that solve, every one stacked but those dropped `soft`, `behind`
   (as before at short subs) or `off_field`. Note `taken`, `stacked`, each reason and
   `last.took_ms`.
3. Expect the picture, on the page and in `stack.png`, to split the Trapezium's four
   stars with the nebula round them, as the 1 s set's does in the probe's pictures.

**B. A 5 s set of a faint field** (the Pleiades or the nebula's wings): its picture
should look as the night's did, the faint parts at most a fifth dimmer.

## Plan traps

1. **The story size.** Mechanism: a story's whole diff is judged up to 64 KiB, and the
   factory's builds have run up to 1.35 times a probe's; the line is 60 % of 65,536 B at
   that overrun, 39,321 B, or 29,127 B on the probe. US2 is the larger, 16,739 B on the
   probe, 34.5 % at the overrun (16,723 B under the line); US1 12,283 B, 25.3 %. Check: the
   record's `writes`, and the story's diff against § What was run's sizes.
2. **The layout test** (`crates/finder/tests/layout/main.rs:154`). Mechanism: a test
   binary's `main.rs` may hold only `mod` lines of lower-case letters and `_`. Check:
   `mod stack_unmeasured;` after `mod stack_reject;` (US1) and `mod stack_picture;` after
   `mod stack_loop;` (US2), in `crates/finder/tests/console/main.rs`.
3. **The scripted solver counts measures over the console's life.** Mechanism:
   `ScriptedSolver`'s `measure_script` names the n-th measure from the console's start, and
   the focus aid's frames are measured too, so US1-S1 cannot name its four too-few answers
   before the aid has run. Check: US1-S1 reads the `measure_log`'s length once the aid has
   stopped and pushes the answers for the next four measures into `measure_script` then.
4. **The two literals and nothing else.** Mechanism: the oracle rule forbids editing an
   existing test beyond what the spec names. Check: the diff of `stack_gate.rs` is the two
   lines, `1` to `0`.
5. **`tone`'s bytes.** Mechanism: 035's tone tests pin `tone`'s and `render`'s worked
   bytes, and the service no longer calls `tone`. Check: `levels`, `value` and `paint` keep
   `tone`'s arithmetic, f32 percentiles of the same values, and its tests pass unchanged.
6. **The slope match divides by `1 − KNEE` and by `span`.** Mechanism: `span` is at
   least 1.0 (035 FR-028) and `KNEE` is a constant below 1, so neither is zero; a `top`
   no larger than `span` takes `tone` before either matters. Check: US2-S2.
7. **A half in a worked byte.** Mechanism: `round` of a value near .5 can fall either way
   with a γ a hair different. Check: US2-S1's bytes are 157.34, 204.00, 231.75, 238.92,
   245.09 and 255 before rounding, US2-S3's 255, 204 and 130.56.
8. **The scene camera's frame.** Mechanism: the stand-in's synthetic frames are a ramp, so
   no value stands above the white; US2-S4 rewrites each sub's samples by column and row
   before the console reads them, keeping the frame's size, Bayer pattern, timing and
   abort. Check: the camera answers the synthetic camera's `describe`, `status`, `apply`
   and `abort`.
9. **A mid-epic fix to a criterion needs a relaunch.** Mechanism: the judge grades the
   dispatched spec. Check: fold every defect before dispatch.
10. **Do not set `CARGO_TARGET_DIR`.** The gates build into the worktree's own `target/`
    (`ergane.yaml`).

## Risks

- **US1-S1's wait for the focus aid's reading** relies on the aid's first frame being
  measured within 300 s of paused time on the stand-in rig, as
  `crates/finder/tests/console/stack_gate.rs:697` does; a slower aid fails the wait, it
  does not pass the test.
- **A sub's focus reading could be soft and yet too sparse to count**: such a sub is now
  stacked where today it was dropped (as `too_few_stars`, by accident of the count).
  Rejection and the median of the stacked subs absorb one; a run of them shows as a stack
  with few `focus_arcsec` values.
- **The roll's top is one value.** A single bright outlier that survives calibration and
  rejection compresses the roll; nothing is clipped, and below today's white the picture
  is unchanged.
- **The look is the owner's** (owner decision 3): a different `KNEE`, or option (b),
  re-cuts US2 only.

## Refinement Record

Drafted on 2026-11-30 by a spec session for the plate-solver operator seat against `main`
at 21d5354a, at the owner's "triage all" of that day, from a probe of that day on
`probe/068` (N12 reproduced on the stand-in rig; the gate's options and the picture's
candidates measured on the field night's subs and stacks; two stories built, each story's
tests failing before it and every `lint` command and the `test` gate's cargo commands
passing at the tip), and a reading of 033's focus reading, 035's stack and display, 059's
count, the Stack block, the constitution, the glossary, the ADRs and the survey of
2026-11-15. Writes come from the task text. Shared writes name the spec story that last
wrote the same file on `main`; within the spec, US2's files written by US1 are ordered by
`depends_on_merged`; 065, 066 and 067 are re-anchored at the flip (§ Prerequisites 2).

No owner decision is answered, and this record is written to their recommendations and
approves nothing. The flip is the owner's. No open question is left: each choice is an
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
        assertion: "stand-in rig, focus aid run on tile (1, 1) and stopped (kept region x 20, y 16, 20 x 16), the next four star measures after the aid's answering SolveError::TooFewStars {detail: Some(\"4 stars\")}; POST /api/imaging/stack {}, wait until stacked >= 7, DELETE: answer's stack.dropped.too_few_stars 0 and every reason but unprocessed 0, taken = stacked + unprocessed; focus_median_arcsec 4.32 within 1e-9; stack.json reference.frame_id = its first sub's frame_id, its stacked subs (>= 7) its first subs in order, the first four with no focus_arcsec, every later one 4.32 within 1e-9; every star measure after the aid's (>= 7) of a 64-wide sub in region x 20, y 16, 20 x 16"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/stack_unmeasured.rs
        status: new
        disposition: add
        assertion: "stand-in rig, no focus region kept, star measures 1-4 too few stars, 5-11 2.0, 2.0, 2.0, 2.0, 2.7, 2.0, 2.7 px, solve 12 SolveError::TooFewStars {detail: None}; POST {}, wait until last.frame_id >= 12, DELETE: too_few_stars 1, soft 1, focus_median_arcsec 4.32 within 1e-9; stack.json first twelve subs frames 1-12 in order, 1-10 stacked, 11 soft, 12 too_few_stars; subs 1-4 and 12 no focus_arcsec, 9 and 11 5.832, 5-8 and 10 4.32, each within 1e-9; the first eleven measures of the whole sub (region None)"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/stack_unmeasured.rs
        status: new
        disposition: add
        assertion: "README white space joined holds '- `too_few_stars`: the imaging solve found too few stars.' and 'A sub whose focus reading finds too few stars to count has no reading and is stacked as with the gate off; it is not one of the readings the median counts.', and not 'the solve or focus reading found too few stars'"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/stack_gate.rs
        status: existing
        disposition: replace
        assertion: "focus_measure_failures_far_out_and_disabled_gate and a_focus_failure_and_other_solver_errors_do_not_add_misses: a solved sub whose third star measure answers too few stars gives dropped.too_few_stars 0 (the literal 1 at lines 413 and 661 becomes 0); solver_failed 1, the far-out soft, the disabled gate and the misses' hint asserted as before"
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
      - "035 FR-022's region rule, soft for far out or above 1.3 times the median of five or more readings, and solver_failed for a failed measure"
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
        assertion: "grey 64 x 48 picture, 500 in its first 100 pixels row by row, 250, 1500, 3000, 6000, 20000 at (10,40), (20,40), (30,40), (40,40), (50,40); display::tone_rolled with flat planes, gains 1, stretch 10: (0,0) [204;3], (10,40) [157;3], (20,40) [232;3], (30,40) [239;3], (40,40) [245;3], (50,40) [255;3], (60,40) [0;3]"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "grey picture, 500 in its first 100 pixels and 250 at (10,40); tone_rolled: (0,0) [255;3], (10,40) [197;3], (60,40) [0;3]"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "grey picture, 400 over the 20 x 20 square from (22,12), stars 30000 at (30,20), (33,20), (30,23), (33,23), saddles 1200 at (31,20), (32,20), (31,23), (32,23), (30,21), (30,22), (33,21), (33,22); tone_rolled: each star [255;3], each saddle [204;3], (31,21) [131;3]; tone: every star and saddle [255;3]"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "stand-in rig whose synthetic imaging camera's subs are rewritten as 40000 at columns 32-33 of rows 24-25, 3000 over columns 26-39 of rows 18-31, 1000 elsewhere; POST /api/imaging/stack {}, wait until stacked >= 2, DELETE, decode runs/<id>/stack.png: in each of its three channels at least 1 and at most 4 pixels are 255"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/console/stack_picture.rs
        status: new
        disposition: add
        assertion: "README white space joined holds 'Values brighter than that span's white, which a plain stretch would clip, are rolled into the top fifth of the range up to the stack's brightest value, so star cores and a bright nebula's core keep their shape.' and 'its brightest values rolled as the page's are.'"
        decision: "spec.md:US2-S5"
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
      - "a picture with nothing brighter than today's white is today's, byte for byte"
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
```
