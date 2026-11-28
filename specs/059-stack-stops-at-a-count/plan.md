# Implementation Plan: The Live Stack Stops at a Count

**Branch**: `059-stack-stops-at-a-count` | **Date**: 2026-11-27 |
**Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/059-stack-stops-at-a-count/spec.md`

## Summary

A start of the live stack may carry **`subs`**, a count of stacked subs: the stack's own
worker, as it counts the n-th stacked sub, marks the stack's ending `count` under the same
lock, aborts the exposure in flight, and the stack is saved as a stop saves it. A running
stack takes a higher count and refuses one at or below what it holds; while an imaging
run is on, a stack takes no count at all (the owner's C13 fix). The count goes
through `POST /api/imaging/stack`, MCP `set_stacking` and the Imaging page's Stack block.
A sub longer than Track's 1 px reading gets no new rule: the README says which limit a
stack keeps to, how it and Track's reading differ, and that neither measures drift during
a sub.

One general rule removes the side effects the owner would otherwise approve one by one:
**a count is a stack's own end** (spec.md § Owner decisions). So the count needs no poll,
no new ending path, no new file and no constant of its own (037's `MAX_SUBS` is reused);
035's ending and pixel pass stay where they are; and 036's cap already holds every stack
to its own limit. Stacking a saved stack again, drafted with it, is deferred by the owner
(owner decision 3).

Three stories: the count in the route and the worker; MCP and the README; the page. Built
from this text alone, with probe round 1's fold and the owner's C13 fix in place, they
measure 21,817 B, 19,338 B and 14,975 B without `dist`: at most 33.3 % of 65,536 B, and at
most 44.9 % at the factory's 1.35 times (§ Plan traps 1).

## Technical Context

**Language/Version**: Rust, MSRV 1.96, stable in CI; TypeScript and React for the page,
as built today.

**Primary Dependencies**: none new. `Cargo.toml`, `Cargo.lock`, `package.json` and
`package-lock.json` do not change.

**Storage**: nothing new. A counted stack writes 035's `stack.fits`, `stack.png` and
`stack.json`, the last with `options.subs`; nothing is kept in `session.json`.

**Testing**:
- `crates/finder/tests/console/stack_count.rs` (new, US1): US1-S1 to US1-S7 on the
  stand-in rig, US1-S7 with an imaging run's scripted parts, under
  `#[tokio::test(start_paused = true)]`.
- `crates/finder/tests/mcp/stack_count.rs` (new, US2): US2-S1 on its own MCP rig under
  `#[tokio::test(start_paused = true)]`, and US2-S2 under `#[test]`;
  `crates/finder/tests/mcp/stack.rs` (existing, two literals replaced, owner approval 1).
- `crates/finder/web/src/components/StackCount.test.tsx` (new, US3): US3-S1 and US3-S2
  under Vitest; `crates/finder/web/e2e/stack-count.spec.ts` (new, US3): US3-S3 under
  Playwright's simulate project.

**Target Platform**: the console beside the scope node, as the field kit is built, and
the page in a phone's browser. The count adds no work per sub beyond one comparison.

**Constraints**:
- 035's stack keeps its behaviour for every stack started without `subs`: its words,
  files, counts and endings (SC-002).
- The calibration library (034), the steering (036), the imaging run (037) and the
  solving (032) are used and not changed.
- `crates/scope-node`, `crates/scope-link`, `proto/` and the simulator are not changed.
- `RUSTFLAGS="-D warnings"`, `--all-features` clippy, and rustdoc with warnings denied.
- No test uses a camera, a mount, ASTAP or the network.

**Scale/Scope**: three stories; one changed Rust source file in the stack
(`crates/finder/src/imaging/stack/service.rs`) and `crates/finder/src/mcp/tools.rs`; two
new Rust test files and one existing test's two literals; one new page test and one
browser test; two changed page files; the README's entry, row, keys and two subsections.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, the plate solver, the imaging solver and the stack's pixel arithmetic are untouched: the count only ends a stack. |
| II. Never weaken a gate | Two literals of one existing test, `crates/finder/tests/mcp/stack.rs:272` and `crates/finder/tests/mcp/stack.rs:280`, are replaced, named for the owner's explicit approval as the oracle rule asks (owner approval 1); the test keeps every other assertion. `playwright.config.ts` gains two list entries, an owner approval as 050's and 051's were. No golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. The only other edits to existing test files are the `mod` lines of `crates/finder/tests/console/main.rs` and `crates/finder/tests/mcp/main.rs`. Every other existing test passed unchanged at each story's tip on the probe (run: § What was run). |
| III. Tests first, independent expectations | The oracles are the requests' own counts, the scripted solver's script (the second solve fails, or every solve takes 1.2 s of paused time), the FITS layout, the scenarios' words, and DESIGN.md's night ink. No test reads `MAX_SUBS` or calls the stack's code for an expected value. Each story's tests fail before it (run, § What was run). Time comes from a paused tokio clock and the simulator's virtual clock. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml` or `Cargo.lock` change, no `unsafe`, nothing under `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `crates/scope-node` or `crates/scope-link`, no `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for in local sources only (no download): the repository's survey of 2026-11-15 (`docs/research/2026-11-15-imaging-camera.md`), ADR 0002, the vendored `reference-solutions/` and the cargo registry's local copies. The survey covers Siril's live stack, a count-weighted mean (`docs/research/2026-11-15-imaging-camera.md:315`), Siril offline (`docs/research/2026-11-15-imaging-camera.md:312`), Siril driven as a program (`docs/research/2026-11-15-imaging-camera.md:418`), SharpCap's sigma-clipped live stack (`docs/research/2026-11-15-imaging-camera.md:316`) and N.I.N.A.'s Live Stack add-on (`docs/research/2026-11-15-imaging-camera.md:295`, `docs/research/2026-11-15-imaging-camera.md:327`); none of them says what any of these tools does for a count of subs, and PixInsight is not in them, so **how other tools count subs cannot be compared locally**, either way, and this trio claims nothing about it. A count has nothing to adopt: it is one comparison in the stack's own worker. The in-repo alternative, 037's run count, polled every 250 ms (`crates/finder/src/imaging/run.rs:1372`), is kept for the run and not reused for the stack, since the stack's worker counts each sub itself; its `MAX_SUBS` is reused. `reference-solutions/` (cedar-detect, cedar-solve) has no stacking. Stacking a saved stack again, where Siril is the owner's own path, is deferred (owner decision 3). Nothing is adopted. |

## Project Structure

```text
crates/finder/
├── README.md                                  # US2: entry, row, keys, two subsections
├── src/
│   ├── imaging/stack/service.rs               # US1: subs, the count's end, the raise
│   └── mcp/tools.rs                           # US2: subs in set_stacking
├── tests/
│   ├── console/stack_count.rs                 # US1, new
│   ├── console/main.rs                        # US1: one mod line
│   ├── mcp/stack_count.rs                     # US2, new
│   ├── mcp/stack.rs                           # US2: two literals replaced (owner approval 1)
│   └── mcp/main.rs                            # US2: one mod line
└── web/
    ├── playwright.config.ts                   # US3: two list entries
    ├── e2e/stack-count.spec.ts                # US3, new
    ├── dist/                                  # US3: rebuilt
    └── src/
        ├── api.ts                             # US3: options.subs, the ending count, subs
        └── components/
            ├── StackBlock.tsx                 # US3: the field and its two lines
            └── StackCount.test.tsx            # US3, new
```

## Interfaces

The code as it ran on `probe/059` (tip b1246403), and as a probe round built it from
this text alone on `probe/059-r1` (d5bd8c00 with its fold, 34646b15 with the owner's C13
fix). Bodies not given here are the builder's, to these words and the FRs.

### `crates/finder/src/imaging/stack/service.rs` (US1)

```rust
use crate::imaging::run::MAX_SUBS;   // 037's, 100000; no second constant

pub struct StartRequest {            // remote = "Self", deny_unknown_fields, as today
    // reject, focus_gate, gains, stretch as today, then:
    /// End the stack once this many subs are stacked.
    #[serde(default, deserialize_with = "super::super::present_value")]
    pub subs: Option<u32>,
}

pub struct OptionsView {             // reject, focus_gate, gains, stretch as today, then:
    /// The count it ends at; absent for a stack that runs until stopped.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subs: Option<u32>,
}

/// `end` under a counts lock the caller already holds.
fn mark(run: &mut Run, reason: &'static str, error: Option<String>) -> bool;
```

- `start`: after the `stretch` check,
  `if request.subs.is_some_and(|n| !(1..=MAX_SUBS).contains(&n))` → 400
  `subs must be a whole number from 1 to 100000`, before the running branch, so a running
  stack answers `{"subs": 0}` 400 too. In the running branch, after the
  `reject`/`focus_gate` refusal and before `gains` and `stretch` are set:
  `subs <= run.view.stacked || run.ending.is_some() || run.view.ended_reason.is_some()` →
  409 `the stack already holds {stacked} subs` (the finalizer takes `run.ending` and sets
  `ended_reason` before it saves, `state` still `stacking`); otherwise
  `run.view.options.subs = Some(subs)`. A new stack's options take `request.subs`.
- `start`, right after the `subs` range check and before the counts lock, so before every
  other refusal: `request.subs.is_some()` and an imaging run on → 409
  `an imaging run is running: stop it to change subs`. A run is on when the runner that
  `Imaging` holds (`run`, a `Weak` the stack's module may read,
  `crates/finder/src/imaging/mod.rs:433`) upgrades and its `Runner::view`
  (`crates/finder/src/imaging/run.rs:861`) has a `state`
  (`crates/finder/src/imaging/run.rs:575`) other than `ended`, which the run sets
  (`crates/finder/src/imaging/run.rs:1478`) under the lock of the `finished` mark that its
  own `an imaging run is already running` reads (`crates/finder/src/imaging/run.rs:753`).
  The run is read only when `subs` is given, so the run's own start,
  `StartRequest::default()` (`crates/finder/src/imaging/run/console.rs:653`), never reads
  it; it is read with no await before the counts lock, and a run's stack starts only after
  its slew, first frame, focus check and solve. The guard is in `start`, not in the route
  (`crates/finder/src/imaging/routes.rs`, which 058 writes): MCP `set_stacking` calls
  `Stacker::start` itself (`crates/finder/src/mcp/tools.rs:1152`), so a guard in the route
  would leave the tool taking the count. In `start` both answer FR-003's words (FR-005),
  and US1 writes no further file.
- `end` keeps its words and becomes `mark` on the run it locks; `mark` is today's body of
  `end` (`crates/finder/src/imaging/stack/service.rs:762` to
  `crates/finder/src/imaging/stack/service.rs:771`).
- The worker, where it records a sub's outcome under the counts lock:
  `let counted = result.is_ok() && view.options.subs.is_some_and(|n| view.stacked >= n);`
  the picture is made when `counted` too; the block answers
  `(display, counted && mark(run, "count", None))`, and right after the lock, when that is
  true, `self.stacker.imaging.abort().await`, before the aim point is measured and the
  picture made. An abort after those is acceptable too: the sub in flight is aborted
  either way, and US1-S6 holds for both.
- Nothing else in the file changes: 035's finalizer, pixel pass and file names stay where
  they are.

### `crates/finder/src/mcp/tools.rs` (US2)

`StackingArguments` (`crates/finder/src/mcp/tools.rs:61`) gains `subs: Option<u32>`, after
`stretch`. `set_stacking`'s description (`crates/finder/src/mcp/tools.rs:1124`) becomes
FR-005's. Nothing else changes: the arguments go to `StartRequest` as today.

### The README (`crates/finder/README.md`, US2)

- The `set_stacking` entry (`crates/finder/README.md:161`) becomes:
  ``- `set_stacking` takes `on` to start or stop the live stack as the page does, with `reject`, `focus_gate`, `gains`, `stretch` and `subs` on a start, and `gains`, `stretch` and `subs` on a running stack; it answers the stack's view or the route's refusal as a tool error.``
- The `POST /api/imaging/stack` row (`crates/finder/README.md:369`) becomes:
  ``| `POST /api/imaging/stack` | JSON object, every key optional: `reject`, `focus_gate`, `gains` (three numbers from 0.1 to 10), `stretch` (1 to 1000), `subs` (a whole number from 1 to 100000: end at that many stacked). Start the live stack; on a running stack, change `gains`, `stretch` and `subs`. Answers 200 with the imaging view, 400 or 409 with a JSON `error`. Same-origin writes only. |``
- The view keys (`crates/finder/README.md:1625`):
  ``- `ended_at`, `ended_reason` (`stopped`, `camera` or `count`), `error`, `files` and `save_error`.``
- At the end of `## Live stack`, before `## Tracking steered by the subs`
  (`crates/finder/README.md:1701`):

```markdown
### A count

A start with `subs`, a whole number from 1 to 100000, ends the stack by
itself once that many subs are stacked, with `ended_reason` `count`, and
saves it as a stop does. A dropped sub does not count. The sub being
exposed then is aborted and a sub still waiting is `unprocessed`, so
`taken` can be a few more than `subs`. On a running stack `subs` sets the
count, or changes it; a count at or below the subs already stacked, or
sent once the stack is ending, is refused with
`the stack already holds {n} subs`. The view's and `stack.json`'s
`options` carry `subs` only when a count was given; without one the stack
runs until it is stopped. An imaging run keeps its own `subs`, which it
checks each time it reads the stack.

### The longest exposure a stack keeps to

A stack's subs are held to the longest exposure for the hour ahead at the
steering's corner smear, `smear_px`, 6 px unless set (see Tracking steered
by the subs), measured from the set point to the farthest corner of the
region read out, at its binning. A longer exposure is halved when the
stack starts, the stack waits while the limit now is under half its
exposure, and the Imaging page warns while the limit now is under it.
Track's `Longest exposure (1 px smear)` is the same field rotation for one
pixel at half the sensor's diagonal. For a full frame at binning 1 with
the set point at the centre the two differ only by their smears, a ratio
of 6 at the default; a region, a binning or a set point off the centre
changes that ratio. So a sub longer than Track's reading can still be
within the stack's limit: its corners smear by more than a pixel, and by
less than `smear_px`. On the field kit's imaging camera, at 0.5475″ a
pixel, 6 px is about 3.3″, two thirds of the stars' width on a field
night. To hold subs to Track's reading, set `smear_px` to 1 before
starting.

Both limits are field rotation alone: neither limit measures drift during
a sub, from tracking error or wind. On a field night of 5 s subs, stars
were elongated by 1.17 to 1.25 alike at the centre and the corners, which
field rotation does not do. The focus gate is the one check that drops a
sub for its stars, and it drops only a sub it judges soft.
```

### The page (`crates/finder/web/src/`, US3)

- `api.ts`: `StackView`'s `options` gains `subs?: number`
  (`crates/finder/web/src/api.ts:499`) and its `ended_reason` the value `"count"`
  (`crates/finder/web/src/api.ts:508`); `StackStart` gains `subs?: number`
  (`crates/finder/web/src/api.ts:514`).
- `components/StackBlock.tsx`:
  - state `count`, `""` at first, emptied when a start answers 200; `start` posts
    `{ gains, stretch, ...(count.trim() === "" ? {} : { subs: Number(count) }) }`, and
    `Start stacking` sends `start` (`crates/finder/web/src/components/StackBlock.tsx:122`);
    `Apply colour` sends today's `apply`;
  - while stacking, after the missing masters' line, with `options.subs`,
    `` `Stops at ${subs} stacked subs.` ``, a `p.quiet`;
  - after the ended status (`crates/finder/web/src/components/StackBlock.tsx:87`), when
    `ended_reason` is `count`, `` `Stopped at the ${subs} subs asked for.` ``, a `p.quiet`;
    the status itself is unchanged;
  - while not running, a labelled number field `Stop after (subs)` (`min` 1, `max`
    100000, `step` 1, `inputMode` numeric), styled as the gain fields, before the buttons.
- `e2e/stack-count.spec.ts`: US3-S3, with `stack.spec.ts`'s off-red scanner, at
  412 × 915 and a device scale of 2, `finder.night` false first; its `finally` sends
  `DELETE /api/imaging/stack`.

## What was run and what was read

Logs are under the operator's probe folder, not in the repository; each test's case and
output is in the log named.

**The first cut and its re-cut** (2026-11-27, `probe/059` from f6d4f5fd to dbfd209f)
built four stories with stacking a saved stack again; the owner deferred that part (owner
decision 3), and its numbers are kept there. What carries over: the count on the
simulator, `{"subs": 8, "focus_gate": false}` at 2 s subs, ended `count`, taken 8,
stacked 8 (log `11-recut-measure`); and the steering measured over a tracker whose limit
is the turn over a rotation, with the field night's sensor (4944 × 3284 at 4.78 µm, its
corner 2968 px from the centre) and the rotations giving Track's 1 px readings of 5.2,
4.9 and 3.7 s: at 6 px a stack's limit is 31.2, 29.4 and 22.2 s and 5 s and 0.5 s subs
are taken as asked; at 1 px, 5 s is kept at 5.2 s and halved to 2.5 s at 4.9 and 3.7 s;
`over_limit` false at each start (log `03-measure`).

**Run, fold r1** (2026-11-27), on the same branch, in new commits on dbfd209f:

- **The commits.** 253380e0 (f6d4f5fd's tree again, byte for byte), 427f1565 (US1),
  a868b8d5 (US2), b1246403 (US3).
- **The sizes**, each story's whole diff: US1 15,171 B, US2 18,634 B, US3 14,279 B
  (`dist`'s files as git's binary lines).
- **The gates at each story's tip**, every command of `lint` and `test`:
  `cargo fmt --check`, clippy with `-D warnings`, both `cargo doc` runs, nextest of the
  whole workspace, the doc tests, `npm ci --offline`, the typecheck, Prettier, Vitest,
  the build, the dist check and `CI=1 npm run e2e`. At US1's tip 427f1565 (log
  `fold-r1-03-us1-tip-gates`), every command passed: nextest 1,529 of 1,529 (1,525
  existing and US1's 4), Vitest 607 of 607 in 64 files, e2e 34 of 34. At US2's tip
  a868b8d5 (log `fold-r1-06-us2-tip-gates`), every command passed: nextest 1,531 of
  1,531, Vitest 607 of 607, e2e 34 of 34. At US3's tip b1246403, the final tip (log
  `fold-r1-11-us3-final-tip-gates`), every command passed: nextest 1,531 of 1,531,
  Vitest 611 of 611 in 65 files, and e2e 35 of 35 with `stack-count.spec.ts` and
  `stack.spec.ts` after it.
- **Each story's tests fail before it.** US1's four on f6d4f5fd's source (log
  `fold-r1-01-us1-fails-before`): `subs` is an unknown key, 400. US2's three on US1's
  tip (log `fold-r1-04-us2-fails-before`): the schema lists no `subs`, the README has no
  `### A count`, and the replaced literals differ. US3's Vitest file before the page
  change, US1 and US2 in (log `fold-r1-07-us3-vitest-fails-before`): 3 of its 4 tests
  fail; the fourth asserts that a stack stopped before its count shows neither line. Its
  browser test then (log `fold-r1-08-us3-e2e-fails-before`): fails at the 60 s test
  timeout, its `fill` waiting for the absent field (reported as
  `apiRequestContext.delete: Test timeout of 60000ms exceeded`, from its `finally`).
- **Mutations** (log folder `fold-r1-mut`; M01 to M06 are the cynical review's), each
  once, against the story's scenarios. US1: M01 the count off by one bites US1-S1, US1-S2
  and US1-S4; M02 a count of taken subs bites US1-S1 and US1-S2; M04 the end held until
  nothing waits bites US1-S2; M05 a raise equal to `stacked` accepted bites US1-S4; M06
  `subs` written as null bites US1-S3; M23 a raise not applied bites US1-S4; M24 an upper
  bound of 200000 bites US1-S3; M03 (no abort at the count), M25 (a raise accepted once an
  ending is marked) and M26 (the count's ending marked after the lock is taken again)
  survive (M03 and M25 bite US1-S6 and US1-S5 since probe round 1's fold, below; M26 is
  read from the diff). US2: M27 the schema without `subs` and M28 the old
  description bite US2-S1 and the replaced literals; M29 the heading `### A count` renamed
  and M30 the old endings in the view keys bite US2-S2. US3: M31 `subs` sent with the
  field empty, M32 no `Stopped at` line, M34 no `Stops at` line and M35 the field shown
  while stacking bite US3-S1; M33 the `Stopped at` line on any ended stack with a count
  bites US3-S2.
- **The past-u32 refusal** (US1-S3): `{"subs": 4294967296}` answered 400
  ``Failed to deserialize the JSON body into the target type: invalid value: integer `4294967296`, expected u32``,
  the words of `sim_json` (`crates/finder/src/api.rs:790`) over serde's.

**Probe round 1, from this text alone** (2026-11-27, `probe/059-r1` from d1bbbb37, this
trio on f6d4f5fd's tree; a builder that read nothing else): ac9c4bc6 and 2750bc3d (US1),
949cbdeb, 7f68eb7f and 161acc0d (US2; the last a clippy fix in its own test), 0f08ee56
and eb1670d6 (US3). 0 blocking and 11 clarity defects, no stale anchor; each story's
tests failed before it as T001, T005, T006, T010 and T011 say, and every `lint` and
`test` command passed at each story's tip: at eb1670d6 nextest 1,531 of 1,531, Vitest
611 of 611 in 65 files, e2e 35 of 35. Without `dist` it measured US1 15,532 B, US2
19,282 B and US3 14,975 B (15,672 B with `dist`'s binary lines). Its throwaway tests
caught what this section's mutations had left to the diff: the sub in flight not aborted
(A), a raise once the ending is marked (B), no picture at the count (D), and the finalizer's
window (C): with the raise refused on `run.ending` alone, as this plan then said, a raise
of 8 while a counted stack saved answered 200 and left `options.subs` 8 in the view at
`stacked` 3 and 3 in `stack.json` (defect R1). The round's own code refused it on
`ended_reason` too, as § Interfaces now says.

**Its fold** (2026-11-27, new commits on eb1670d6, history kept): 6e1d0cbd (US1: US1-S5
from B and C, US1-S6 from A, US1-S2's `preview` from D, US1-S4's `{"subs": 0}` 400 and
its kept `stretch`), 929a2e6b (US2: US2-S2's 6 px in arcseconds, and the README's
"see Tracking steered by the subs") and d5bd8c00 (US1: US1-S5's window type named, for
clippy). No source line changed, since R1's guard was already the round's own; US3's
code is unchanged, since its test already re-renders the same block. On f6d4f5fd's
source all six US1 tests fail (log `fold-probe-r1-03-us1-fails-before`).
At the tip d5bd8c00, every `lint` and `test` command passed (log
`fold-probe-r1-05-tip-gates`): fmt, clippy, both `cargo doc` runs, nextest 1,533 of 1,533
(1,525 existing, US1's 6 and US2's 2), the doc tests, `npm ci --offline`, the typecheck,
Prettier, Vitest 611 of 611 in 65 files, the build, the dist check and `CI=1 npm run e2e`
35 of 35; `cargo deny --offline` and machete clean; and each story's focused commands:
US1's second (116 tests), US2's two (8 and 3 tests), US3's Vitest (38 tests) and its
browser test alone (1 of 1). US1's focused command passed 10 runs of 10,
6 tests a run (log `fold-probe-r1-02-us1-ten`). Mutations, each once, the Rust ones at
929a2e6b, whose tests differ from the tip's only by that type's name (log
`fold-probe-r1-04-mutations`): no abort of the sub in flight bites US1-S6; a raise
accepted while the stack is ending, and the guard on `run.ending` alone, each bite
US1-S5, the second at its saving window (200 for 409); no picture at the count bites
US1-S2; the range check after the running branch, and the 409 after `stretch` is set,
each bite US1-S4; the README's 6 px in arcseconds removed bites US2-S2; the field kept
after a start bites US3-S1; the ending marked after taking the lock again survives
(§ Read from the diff). Sizes with the fold in place at each story's tip, without
`dist`: US1 18,960 B, US2 19,338 B, US3 14,975 B (15,672 B with `dist`'s binary lines),
39.1 %, 39.8 % and 30.8 % of 65,536 B at 1.35 times.

**The owner's C13 fix** (2026-11-28, a new commit on d5bd8c00, history kept): 34646b15
(US1: the run's refusal in `Stacker::start`, and US1-S7 with a wait on the whole imaging
view). On f6d4f5fd's source all seven US1 tests fail (log `fold-c13-05-us1-fails-before`).
With the guard dropped, d5bd8c00's `service.rs` in place, US1-S7 alone fails, at its
first post, 200 for 409 (log `fold-c13-04-mutation-no-guard`). US1's focused command
passed 10 runs of 10, 7 tests a run (log `fold-c13-06-us1-ten`). At the tip 34646b15 the
Rust commands of `lint` and `test` passed (log `fold-c13-07-tip-gates`): fmt, clippy,
both `cargo doc` runs, nextest 1,534 of 1,534 (1,525 existing, US1's 7 and US2's 2) and
the doc tests. The page's commands were not run again: no page file changed after
d5bd8c00, where they passed. US1 then measures 21,817 B without `dist`, 44.9 % of
65,536 B at 1.35 times (9,869 B under the line); US2 and US3 are unchanged.

**Read, not run:**

- the imaging run's count and its stack (`crates/finder/src/imaging/run.rs:1369`,
  `crates/finder/src/imaging/run.rs:1372`, `crates/finder/src/imaging/run/console.rs:653`,
  `crates/finder/src/imaging/run/console.rs:769`), for owner decision 1 (f);
- Track's readout and the steering's limit (`crates/finder/src/session.rs:238` to
  `crates/finder/src/session.rs:243`, `crates/finder/src/ephemeris.rs:105`,
  `crates/finder/src/imaging/steering.rs:172`), measured in the first cut (log
  `03-measure`);
- the night's star shapes, from the field report.

## Read from the diff, not from a test

Each passes every scenario built the other way (the probe's mutations); the judge reads it
in the diff.

- FR-002's count ending marked under the lock that counts the sub, not after taking the
  lock again (M26): with no await between the two lock sections, no task runs between
  them on the tests' current-thread runtime, so no test sees a stack there. The abort and
  the picture at the count (US1-S6, US1-S2) and a raise once the stack is ending (US1-S5)
  are tested since probe round 1's fold.
- FR-003's run refusal reaching MCP `set_stacking`: the refusal is in `Stacker::start`,
  which the tool calls (`crates/finder/src/mcp/tools.rs:1152`); US1-S7 posts through the
  route only.
- FR-007's field attributes (`min`, `max`, `step`, `inputMode`).
- The README's entry, row and keys beyond US2-S2's phrases.

## Shapes that existing tests pin

- **035's stack.** `crates/finder/tests/console/stack_console.rs` (start, stop and three
  files, the dropped subs listed, the refusals and the folder failures),
  `stack_loop.rs`, `stack_camera.rs`, `stack_gate.rs` and the other `stack_*.rs` files
  pass unchanged: a stack without `subs` writes `stack.fits`, `stack.png` and
  `stack.json`, its options keep their four keys, and its endings are `stopped` and
  `camera` (run).
- **036's and 040's steering.** `steering_cap.rs`, `steering_readout.rs`,
  `steering_steady.rs` and the rest pass unchanged: nothing of the steering is edited
  (run).
- **037's run.** `crates/finder/tests/console/imaging_run*.rs` and
  `crates/finder/tests/mcp/imaging_run.rs` pass unchanged: the run starts its stack with
  `StartRequest::default()`, whose `subs` is `None`, so the run's refusal never meets it
  (run).
- **MCP's stack tools.** `crates/finder/tests/mcp/stack.rs`'s
  `the_two_tools_are_listed_with_their_schemas_and_descriptions`
  (`crates/finder/tests/mcp/stack.rs:254`) pins `set_stacking`'s description
  (`crates/finder/tests/mcp/stack.rs:272`) and keys (`crates/finder/tests/mcp/stack.rs:280`):
  its two literals are replaced (owner approval 1); every other test in it passes
  unchanged (run).
- **The README's MCP count.** `crates/finder/tests/console/imaging_run_docs.rs:139`,
  `crates/finder/tests/mcp/finder_focus.rs:206` and `crates/finder/tests/mcp/imaging_align.rs:197`
  find `The imaging camera has sixteen tools of its own`: no tool is added, and the
  sentence stays (run).
- **Track's readout.** `crates/finder/web/src/components/TrackControl.test.tsx:27`,
  `crates/finder/web/src/components/ImagingCameraSection.test.tsx:70` and
  `crates/finder/web/e2e/tracking.spec.ts:118` read `Longest exposure (1 px smear)`:
  nothing of it changes (owner decision 2 (a); run).
- **The layout test.** `crates/finder/tests/layout/main.rs:154`: a test binary's
  `main.rs` holds only `mod` lines whose names are lower-case letters and `_` (run).
- **The Stack block.** `crates/finder/web/src/components/StackBlock.test.tsx` and
  `e2e/stack.spec.ts` pass unchanged: an ended stack's status still reads
  `Saved runs/<id>/stack.fits and stack.png.`, and the field shows only while no stack
  runs (run).
- **The simulated console's state.** `stack-count.spec.ts` sorts before `stack.spec.ts`
  in the simulate project (`-` before `.`); it leaves an ended stack, which
  `stack.spec.ts` replaces with its own (run).
- **`playwright.config.ts`.** The two entries put `stack-count.spec.ts` in the simulate
  project only (run).

## Decisions and the alternatives rejected

The owner decisions are in spec.md § Owner decisions: 3 settled by the owner, 1, 2, 4
and 5 recommended. Below them:

| Decision | Chosen | Rejected |
|---|---|---|
| Where the count is checked | the worker, as it counts a stacked sub, under the counts lock | the taker before each exposure (it does not know the outcome of the subs still being solved, so it either stops short or over); a poll, as the run's (it stacks past the count) |
| The count's ending | marked under the lock that counted the sub, reason `count`, the exposure in flight aborted after the lock | marked after taking the lock again (a raise in between answers 200 and the stack ends below it, cynical review r1); letting the sub in flight finish and dropping it (one exposure longer, a sub saved for nothing) |
| A raise once the stack is ending | refused with the count's words, on a marked ending or a set `ended_reason` (US1-S5) | accepted (`options.subs` saved above `stacked`); refused on the marked ending alone (probe round 1: a raise while the finalizer saves answered 200, `options.subs` 8 in the view at `stacked` 3) |
| A count out of range on a running stack | 400 with FR-001's words, checked before the running branch (US1-S4) | 409 from the running branch (the words would name the subs held, not the range) |
| A refused raise and the colour in the same request | the 409 before `gains` and `stretch` are set, changing nothing (US1-S4) | setting them first (a refused request would change the stack) |
| A count while an imaging run is on | refused 409 `an imaging run is running: stop it to change subs`, with or without a stack, after the range checks (the owner's C13 fix, US1-S7) | accepted (the run's stack ends by itself, the run reads `Ended: the stack was stopped.` and keeps subs it was told to drop: review C13); the run's count passed to its stack (owner decision 1 (f), a later spec's) |
| Where that refusal sits | `Stacker::start`, after the range checks and before the counts lock | the route, `routes.rs` (MCP's `set_stacking` calls `Stacker::start` itself and would take the count; 058 writes `routes.rs`) |
| When the count's abort is sent | right after the counting lock, before the aim point and the picture | after them: acceptable too, the sub in flight is aborted either way (US1-S6) |
| The page's field after a start | emptied when a start answers 200 (US3-S1), kept on a refusal | kept (the field would offer the last count again once the stack ends) |
| The upper bound | 037's `MAX_SUBS`, reused | a second constant of the same value (two to keep equal) |
| 035's ending and pixel pass | left where they are | moved into `finish` and `add_pixels` (the first cut, for stacking again, now deferred) |
| The story cut | three: the count; MCP and the README; the page | two, the count with MCP and the README (the count's story then also edits an existing test's literals, and the page waits on the words) |

## Interplay with the specs drafted beside it

- **052** to **058** write none of `crates/finder/src/imaging/stack/service.rs`,
  `StackBlock.tsx` or `crates/finder/tests/mcp/stack.rs` (their records' `writes`). They
  write files this spec also writes: the README (all seven);
  `crates/finder/tests/console/main.rs` (052, 053, 054, 056, 058);
  `crates/finder/src/mcp/tools.rs` (055, 057, 058); `crates/finder/tests/mcp/main.rs`
  (055, 056, 057, 058); `playwright.config.ts` (055, 057, 058); `api.ts` and `dist` (054,
  055, 057, 058). Each overlap is a `mod` line, a list entry, a new subsection or a field
  of another type: textual, re-anchored at the flip (§ Prerequisites 2).
- **057** also writes `crates/finder/src/imaging/run.rs`, whose `MAX_SUBS` US1 reuses, and
  `crates/finder/src/imaging/run/console.rs`, where owner decision 1 (f) would pass the
  run's count. **054** also writes `run/console.rs`, for its focus pause. The run's count is
  not touched here.
- **055**, **056** and **057** write `crates/finder/src/api.rs`, whose `sim_json`
  (`crates/finder/src/api.rs:790`) makes the past-u32 refusal US1-S3 quotes; **058**
  writes `crates/finder/src/imaging/routes.rs`, which holds the stack's route. Check both
  at the re-anchor.
- **058** (preview frames): a stack's start is refused `an exposure is in progress` while a
  preview frame is in flight, as today.
- **The run's refusal** (FR-003) reads 037's `Runner::view` and its `state` in
  `crates/finder/src/imaging/run.rs`, which 057 writes, and `Imaging`'s `run` in
  `crates/finder/src/imaging/mod.rs`, which 054 also changes; US1-S7's rig uses
  `crates/finder/src/imaging/run/script.rs` and `console::stack` in `run/console.rs`, which
  054 and 057 write. This spec writes none of them: re-read them at the re-anchor. The
  stack's route in `routes.rs` (058) is not written either, since the refusal is in
  `Stacker::start`.

## User Story 1 - The count

`subs` on the start and on a running stack, the worker's end at the count marked under the
counting lock, the raise refused once an ending is marked, any `subs` refused while an
imaging run is on, 037's `MAX_SUBS` reused, the view's and `stack.json`'s `options.subs`,
with their test file.

## User Story 2 - MCP and the words

The tool's key and description, the existing test's two literals, the README's entry,
row, keys and two subsections, and their test file.

## User Story 3 - The page

`api.ts`, the Stack block's field and lines, the Vitest file, the browser test, the two
config entries and the rebuilt `dist`.

## Verification (every story, before proposing)

- **The factory gates** (`ergane.yaml` at f6d4f5fd):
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
   `main` at e6b92e5d.
2. **This spec is re-anchored on whichever of 052 to 058 has landed.** Met at e6b92e5d,
   where 052 to 056 and 058 had landed and 057 its US1 to US4 (spec.md § Clarifications,
   Session 2026-11-28, the flip). 052, 053,
   054, 055, 056, 057 and 058 each write files this spec writes (§ Interplay). At the
   flip, re-read every file of § Project Structure and every test of § Shapes on the
   landed `main`, move every `path:line`, name the landed stories in the record's
   `shared_writes`, add their specs to `depends_on_landed`, and run the validator and
   preflight again.
3. **The owner decisions are answered and the owner approvals given** (spec.md § Owner
   decisions, § Owner approvals). Met: decision 3 is settled by the owner; decisions 1,
   2, 4 and 5 are answered with their recommendations ("Flip 059, recs + fix",
   2026-11-28), and with them the approvals.
4. **A cynical review** of this trio, folded. Met for the first cut: review r1, folded
   here, with the owner's scope.
5. **Probe builds.** A probe round builds the stories from this text alone, and its
   defects are folded. Met: round 1 on `probe/059-r1` (tip eb1670d6), 0 blocking and 11
   clarity defects, each folded here, the fold proven to d5bd8c00 with every gate command
   passing; the owner's C13 fix proven to 34646b15, the Rust gate commands passing there
   (§ What was run).
6. **The page half has run once.** Met: `CI=1 npm run e2e` at each story's tip on
   `probe/059`, at eb1670d6 and at d5bd8c00, with `stack-count.spec.ts` (§ What was run).
   It ran again on the re-anchored base: 41 of 41 on the replay onto e6b92e5d.
7. **No operator-staged files are needed.** Met: no story reads a file outside the
   repository.

## Outside the factory

Written, not run. Each is the owner's, with the owner's go.

**A. A stack of 20 that stops at 20**, on the next field night, Track on a target, once
this spec has landed and its build is on the kit:

1. On the Imaging page, type `20` in `Stop after (subs)` and press `Start stacking`.
   The block reads `Stops at 20 stacked subs.`
2. Wait. The stack ends by itself: `Stack <id>: 20 subs stacked, N dropped. Saved …`
   and `Stopped at the 20 subs asked for.`; `stack.json`'s `options.subs` 20,
   `ended_reason` `count`, and `stack.fits`'s `NSUBS` 20. Note `taken`.
3. While it runs, read the Steering block's `Longest exposure (6 px corner smear)` beside
   Track's `Longest exposure (1 px smear)`, to see owner decision 2's two limits on the
   sky, and note the subs' star shapes at the centre and the corners.

**B. The owner's Siril processing of the field night's subs** (owner decision 3): its
result decides whether a later spec stacks a saved stack again in the console.

## Plan traps

1. **The story size.** Mechanism: a story's whole diff is judged up to 64 KiB, and the
   factory's builds have run up to 1.35 times a probe's; the line is 60 % of 65,536 B at
   that overrun, 39,321 B, or 29,127 B on the probe. The largest story is US1, 21,817 B
   without `dist` with probe round 1's fold and the owner's C13 fix in place, 44.9 % of
   65,536 B at the overrun (9,869 B under the line); US2 is 19,338 B, 39.8 % (13,215 B
   under). Check: the record's `writes`, and the story's diff against § What was run's
   sizes.
2. **The layout test** (`crates/finder/tests/layout/main.rs:154`). Mechanism: a test
   binary's `main.rs` may hold only `mod` lines of lower-case letters and `_`. Check:
   `mod stack_count;` in the console binary after `mod stack_console;`, and in the MCP
   binary after `mod stack;`.
3. **`StartRequest` refuses unknown keys** (`#[serde(remote = "Self", deny_unknown_fields)]`,
   `crates/finder/src/imaging/stack/service.rs:53`). Mechanism: MCP passes its arguments
   through to `StartRequest`, so `set_stacking` with `subs` works once US1 lands, before
   the tool lists the key. Check: US2-S1 reads the listing first.
4. **`options.subs` must stay absent without a count.** Mechanism: 035's view and
   `stack.json` carry four options, and US1-S3 asserts them exactly. Check:
   `skip_serializing_if = "Option::is_none"` (M06 bites US1-S3).
5. **The count is checked where subs are counted.** Mechanism: only the worker knows that
   a sub was stacked; a check in the taker, on taken subs, or once nothing waits, stacks
   more or fewer than asked. Check: US1-S1's and US1-S2's exact `stacked` (M02 and M04
   bite them).
6. **The count's ending and a raise share one lock, and the stack is ending until it has
   ended.** Mechanism: a raise between the worker's count and its ending answers 200, and
   the stack then ends below the raised count with it in `stack.json`; and the finalizer
   takes `run.ending` and sets `ended_reason` before it saves, with `state` still
   `stacking`, so a guard on `run.ending` alone takes a raise while the stack saves.
   Check: § Interfaces' `mark` under the lock (read from the diff), and
   `run.ending.is_some() || run.view.ended_reason.is_some()` in the raise (US1-S5 posts
   one in each window).
7. **The past-u32 words are the route's JSON refusal.** Mechanism: `subs` is an
   `Option<u32>` parsed with the other keys, so 4294967296 fails in the parser, and
   `sim_json` (`crates/finder/src/api.rs:790`) gives serde's words with axum's prefix.
   Parsing it as a wider number first would give FR-001's range words instead and fail
   US1-S3. Check: US1-S3's third post.
8. **The page's empty field.** Mechanism: `Number("")` is 0, which the route refuses; the
   block sends `subs` only when the field holds something, and sends `0` when it holds
   `0`, for the route to refuse. Check: US3-S1's first body and US3-S2's body.
9. **Night mode.** Mechanism: the block draws the stack's picture, red at night (035
   FR-042); the browser test checks the page by day and at night with `stack.spec.ts`'s
   scanner. Check: US3-S3.
10. **`dist` is committed.** Mechanism: the `test` gate runs `npm run build` and then
    `git status --porcelain -- dist | (! grep .)`, so a page change without its rebuilt
    `dist` fails the gate. Check: US3 commits `crates/finder/web/dist` after
    `npm run build`.
11. **A mid-epic fix to a criterion needs a relaunch.** Mechanism: the judge grades the
    dispatched spec; a scenario changed on `main` mid-epic is not the one it grades, and a
    merged `main` trips the dispatched-spec check. Check: fold every defect before
    dispatch.
12. **The README wraps its lines.** Mechanism: US2-S2 looks for phrases that wrap in the
    README; it joins white space first. Check: US2-S2's test.
13. **Do not set `CARGO_TARGET_DIR`.** The gates build into the worktree's own `target/`
    (`ergane.yaml`); a shared target lets one story's gate run another's binary.
14. **An imaging run's stack is the console's one stack.** Mechanism: a run starts the
    stack with no count and reads it every 250 ms; a count given to it ends it by itself,
    which the run takes for a stop; and the route and MCP both reach it through
    `Stacker::start`. Check: the run's refusal in `start`, after the range checks and
    before every other refusal (US1-S7).

## Risks

- **US1-S4's second refusal** (`{"subs": n}`, n the count the first refusal named) holds
  for the right code whatever the timing, since `stacked` only grows; it bites a raise
  accepted at `stacked` (M05) only when no sub is stacked between the two posts, as on the
  probe.
- **US1-S5's two windows** are caught by reading the view with a yield between reads, in
  paused time: the marked ending lasts until the finalizer runs, and the save until its
  blocking write returns, each across many yields on the tests' current-thread runtime
  (10 runs of 10 at the fold's tip). A change that took an await out of either window
  would fail US1-S5 with `the window was not seen`, not pass it. Its reads make it the
  slowest US1 test, at about 3 % of nextest's per-test limit.
- **US1-S7's rig** builds a run from 037's public `Script`, `console::stack` and
  `with_imaging_run_steps`; 054 and 057 change the run's files, so the re-anchor re-reads
  them. A change to the run's states before `stacking` shows as a wait that fails, not a
  pass.
- **The parser's words in US1-S3** come from axum and serde_json as `Cargo.lock` pins
  them; a lockfile refresh that changes them fails US1-S3 and is read at the re-anchor.
- **052 to 058's README edits** land first; this spec's subsections go at the end of
  `## Live stack`, which none of them edits (their records), so the re-anchor is textual.

## Refinement Record

Drafted on 2026-11-27 by the plate-solver operator seat's spec session against `main` at
f6d4f5fd, folded the same day with cynical review r1 and the owner's scope ("Count now,
decide later"), from a probe of that day on `probe/059` (a first cut and a re-cut with
stacking again, then three count-only stories from f6d4f5fd's tree, with every scenario's
test passing at each story's tip, each story's tests failing before it, and each FR's
check mutated once), and a reading of 035's stack, 036's steering, 037's run, MCP's stack
tools, the Stack, Steering and Track blocks, 052 to 058's drafts, the constitution, the
glossary, the ADRs and the survey of 2026-11-15. It was folded again the same day with a
probe round built from this text alone (`probe/059-r1` from d1bbbb37, tip eb1670d6: 0
blocking and 11 clarity defects), the fold proven in new commits on that branch to
d5bd8c00 (§ What was run). On 2026-11-28 it took the owner's C13 fix (a `subs` count
refused while an imaging run is on: FR-003, US1-S7), proven on the same branch in
34646b15. Writes come from the task text. Shared
writes name the spec story that last wrote the same file on `main`; within the spec,
each story's files written by an earlier one are ordered by `depends_on_merged`; 052 to
058 are re-anchored at the flip (§ Prerequisites 2).

Owner decision 3 is settled by the owner; decisions 1, 2, 4 and 5 are not answered, and
this record is written to their recommendations and approves nothing. The flip is the
owner's. No open question is left: each choice is an owner decision with a
recommendation.

```yaml
version: 1
reviewed_revision: e6b92e5d174b05f93568494ae549d374c072785b
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/stack_count.rs
        status: new
        disposition: add
        assertion: "stand-in rig, its second sub not solved (solve_at 2 NotSolved), POST /api/imaging/stack {\"subs\": 3}, wait until stack.state ended: post 200 with stack.options.subs 3; ended_reason count, stacked 3, options.subs 3, dropped.not_solved 1; taken >= 4 and = 3 + the sum of the twelve dropped reasons, each 0 but not_solved and unprocessed; runs/<id>/stack.json ended_reason count, options.subs 3, stacked 3, one subs entry per sub taken, 3 stacked and 1 not_solved; stack.fits NSUBS card 3; stack.png a file; 5 s of paused time later, imaging view state ready, stack.stacked still 3"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/stack_count.rs
        status: new
        disposition: add
        assertion: "stand-in rig, a solver slower than the camera (delay 1200 ms against 1 s subs), POST {\"subs\": 3, \"focus_gate\": false}, wait until ended: post 200; ended_reason count, stacked exactly 3, dropped.unprocessed >= 1, taken = 3 + the sum of the twelve dropped reasons; runs/<id>/stack.json stacked 3 and options.subs 3; the ended stack has a preview"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/stack_count.rs
        status: new
        disposition: add
        assertion: "stand-in rig, POST {\"subs\": 0} and {\"subs\": 100001}: 400 exactly 'subs must be a whole number from 1 to 100000'; {\"subs\": 4294967296}: 400 exactly 'Failed to deserialize the JSON body into the target type: invalid value: integer `4294967296`, expected u32'; {\"subs\": 2.5}, {\"subs\": \"3\"}, {\"subs\": null}, {\"subs\": -1}: 400 with an error string; then no stack in GET /api/imaging; {}: 200 with stack.options exactly {reject true, focus_gate true, gains [1.0,1.0,1.0], stretch 10.0}; DELETE /api/imaging/stack: ended_reason stopped, no subs in options"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/stack_count.rs
        status: new
        disposition: add
        assertion: "stand-in rig, a stack started with {}, once stacked >= 2: POST {\"subs\": 0} 400 exactly 'subs must be a whole number from 1 to 100000'; POST {\"subs\": 1, \"stretch\": 20} 409 'the stack already holds m subs', m parsed and >= 2; POST {\"subs\": n}, n that refusal's count, 409 'the stack already holds m subs', m >= n; stacked s read, POST {\"subs\": s + 5} 200 with options.subs s + 5, options.stretch still 10 and state stacking; it ends ended_reason count, stacked s + 5, stack.json options.subs s + 5"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/console/stack_count.rs
        status: new
        disposition: add
        assertion: "stand-in rig, POST {\"subs\": 3}, wait until stacked is 2, then read GET /api/imaging with tokio::task::yield_now between reads (a 1 ms sleep every 200th) until the stack is stacking with stacked 3 and no ended_reason, POST {\"subs\": 8}; on a new rig the same until the stack is stacking with ended_reason count: each post 409 exactly 'the stack already holds 3 subs'; each stack ends with options.subs 3 in its view and in stack.json"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/console/stack_count.rs
        status: new
        disposition: add
        assertion: "stand-in rig, PUT /api/imaging/settings {\"exposure_ms\": 10000}, POST {\"subs\": 1}, wait until stack.state ended: ended_reason count, stacked 1, taken 1, dropped.unprocessed 0"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/console/stack_count.rs
        status: new
        disposition: add
        assertion: "stand-in rig given 037's Script run parts with the console's own stack part (with_imaging_run_steps), its focus check held: POST /api/imaging/run {} 200; once run.state is focus_check, POST /api/imaging/stack {\"subs\": 3} 409 exactly 'an imaging run is running: stop it to change subs', then no stack in GET /api/imaging; check released, once the stack has stacked >= 1, s its stacked: POST {\"subs\": s + 2} 409 the same words; POST {\"subs\": 0} 400 exactly 'subs must be a whole number from 1 to 100000'; once stacked > s + 2: run.state stacking with no ended, stack.state stacking with no subs in options"
        decision: "spec.md:US1-S7"
      - path: crates/finder/tests/console/stack_console.rs
        status: existing
        disposition: preserve
        assertion: "035's start, stop and three files, every dropped sub listed, the refusals and the folder failures, with stack.fits, stack.png and stack.json as before"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/console/stack_loop.rs
        status: existing
        disposition: preserve
        assertion: "035's loop, counts and endings stopped and camera, the first ending asked for its reason"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/console/imaging_run.rs
        status: existing
        disposition: preserve
        assertion: "037's run starts its stack with StartRequest::default() and ends it at its own subs"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "a stack started without subs runs until stopped and ends stopped or camera, as 035 FR-018 says"
      - "a stack's files are stack.fits, stack.png and stack.json, and its options keep 035's four keys without a count"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(/^stack_count::/)'"
        - "cargo nextest run -p finder --locked --test console --test mcp -E 'test(stack)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/stack/service.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/stack_count.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/stack/service.rs
        other_spec: 040-stack-waits-for-steady
        other_story: US7
        disposition: merge_order
        reason: "059 depends_on_landed 040, whose US7 last changed the stack service (dac28058)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US4
        disposition: merge_order
        reason: "059 depends_on_landed 056, whose US4 last changed console/main.rs (c9b24804)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/mcp/stack_count.rs
        status: new
        disposition: add
        assertion: "MCP rig: tools/list set_stacking inputSchema properties hold subs, its description holds 'subs, the count of stacked subs it ends and saves at'; set_stacking {on true, subs 0} tool error text exactly 'subs must be a whole number from 1 to 100000'; {on true, subs 2} options.subs 2, get_stack every 100 ms until ended: ended_reason count, stacked 2"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/mcp/stack_count.rs
        status: new
        disposition: add
        assertion: "crates/finder/README.md still holds 'The imaging camera has sixteen tools of its own'; between '## Live stack' and '## Tracking steered by the subs' the headings '### A count' and '### The longest exposure a stack keeps to' in order, and with white space joined: `ended_reason` (`stopped`, `camera` or `count`); `the stack already holds {n} subs`; `Longest exposure (1 px smear)`; `smear_px`; at 0.5475″ a pixel, 6 px is about 3.3″; neither limit measures drift during a sub; the '- `set_stacking` takes' line and the '| `POST /api/imaging/stack` |' row each name `subs`"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/mcp/stack.rs
        status: existing
        disposition: replace
        assertion: "the_two_tools_are_listed_with_their_schemas_and_descriptions asserts set_stacking's description as FR-005 words it and its schema's keys [focus_gate, gains, on, reject, stretch, subs]; every other assertion of the file unchanged"
        decision: "spec.md:Owner approvals 1"
      - path: crates/finder/tests/console/imaging_run_docs.rs
        status: existing
        disposition: preserve
        assertion: "the README still says the imaging camera has sixteen tools of its own"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "get_stack, its description and its picture block, and set_stacking's on, reject, focus_gate, gains and stretch, as 035 FR-047 and FR-048 say"
      - "the README's other sections"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test mcp -E 'test(stack)'"
        - "cargo nextest run -p finder --locked --test console -E 'test(imaging_run_docs)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/README.md
      - crates/finder/src/mcp/tools.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/tests/mcp/stack.rs
      - crates/finder/tests/mcp/stack_count.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 058-preview-frames-save-nothing
        other_story: US3
        disposition: merge_order
        reason: "059 depends_on_landed 058, whose US3 last changed mcp/tools.rs (5eb6f1d2)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 058-preview-frames-save-nothing
        other_story: US3
        disposition: merge_order
        reason: "059 depends_on_landed 058, whose US3 last changed mcp/main.rs (5eb6f1d2)"
      - path: crates/finder/README.md
        other_spec: 058-preview-frames-save-nothing
        other_story: US3
        disposition: merge_order
        reason: "059 depends_on_landed 058, whose US3 last changed the README (5eb6f1d2)"
      - path: crates/finder/tests/mcp/stack.rs
        other_spec: 035-live-stack
        other_story: US10
        disposition: merge_order
        reason: "059 depends_on_landed 035, whose US10 made mcp/stack.rs (52785403)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/web/src/components/StackCount.test.tsx
        status: new
        disposition: add
        assertion: "page rig, no stack: the Stack region's spinbutton 'Stop after (subs)' empty; Start stacking with it empty, then with 20: POST /api/imaging/stack bodies exactly {\"gains\":[1,1,1],\"stretch\":10} and {\"gains\":[1,1,1],\"stretch\":10,\"subs\":20}, the block's change called twice; the same block re-rendered with the counted view reads 'Stops at 20 stacked subs.' with no field; then re-rendered with the counted end, its status exactly 'Stack <id>: 20 subs stacked, 3 dropped. Saved runs/<id>/stack.fits and stack.png.' with 'Stopped at the 20 subs asked for.', no 'Stops at 20 stacked subs.' and the field offered empty"
        decision: "spec.md:US3-S1"
      - path: crates/finder/web/src/components/StackCount.test.tsx
        status: new
        disposition: add
        assertion: "page rig, no stack: Stop after (subs) 0, Start stacking with fetch 400 {error: 'subs must be a whole number from 1 to 100000'}: one POST /api/imaging/stack body exactly {\"gains\":[1,1,1],\"stretch\":10,\"subs\":0}, the alert reads exactly that error, no change called; the stopped end (options.subs 20, ended stopped, 12 stacked of 14 taken): status exactly 'Stack <id>: 12 subs stacked, 2 dropped. Saved runs/<id>/stack.fits and stack.png.', no text beginning 'Stopped at the' or 'Stops at'"
        decision: "spec.md:US3-S2"
      - path: crates/finder/web/e2e/stack-count.spec.ts
        status: new
        disposition: add
        assertion: "simulated console, /imaging at 412 x 915, device scale 2, by day, locators in the region Stack but the night switch: Stop after (subs) 2, Start stacking; status matches 'Stack <id>: 2 subs stacked, N dropped. Saved runs/<id>/stack.fits and stack.png.' within 45 s with 'Stopped at the 2 subs asked for.' and the field offered; full-page screenshot over 100 off-red pixels by day, 0 with night mode on, the picture 'Stack of ...' visible; finally DELETE /api/imaging/stack"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/StackBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "035's Stack block: its words, buttons, counts, dropped reasons and missing masters, an ended stack's status naming stack.fits and stack.png"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/web/e2e/stack.spec.ts
        status: existing
        disposition: preserve
        assertion: "the stack's picture alone can show colour at night while its control is held, after stack-count.spec.ts has run"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "the Stack block's gains, stretch, Apply colour, Stop stacking and Hold to see colour as 035 and 040 made them"
      - "the simulate project's other specs, which see the server as before"
    checks:
      development:
        - "npx vitest run src/components/StackCount.test.tsx src/components/StackBlock.test.tsx"
        - "npx playwright test e2e/stack-count.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/dist
      - crates/finder/web/e2e/stack-count.spec.ts
      - crates/finder/web/playwright.config.ts
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/StackBlock.tsx
      - crates/finder/web/src/components/StackCount.test.tsx
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/dist
        other_spec: 058-preview-frames-save-nothing
        other_story: US4
        disposition: merge_order
        reason: "059 depends_on_landed 058, whose US4 last rebuilt dist (e6b92e5d)"
      - path: crates/finder/web/src/api.ts
        other_spec: 058-preview-frames-save-nothing
        other_story: US4
        disposition: merge_order
        reason: "059 depends_on_landed 058, whose US4 last changed api.ts (e6b92e5d)"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 058-preview-frames-save-nothing
        other_story: US4
        disposition: merge_order
        reason: "059 depends_on_landed 058, whose US4 last changed playwright.config.ts (e6b92e5d)"
      - path: crates/finder/web/src/components/StackBlock.tsx
        other_spec: 040-stack-waits-for-steady
        other_story: US8
        disposition: merge_order
        reason: "059 depends_on_landed 040, whose US8 last changed StackBlock.tsx (112b3069)"
    open_questions: []
```
