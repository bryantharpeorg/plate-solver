# Implementation Plan: The Live Stack Stops at a Count and Stacks a Saved Stack Again

**Branch**: `059-stack-stops-at-a-count-and-stacks-again` | **Date**: 2026-11-27 |
**Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/059-stack-stops-at-a-count-and-stacks-again/spec.md`

## Summary

A start of the live stack may carry **`subs`**, a count of stacked subs: the stack's own
worker, having counted the n-th stacked sub, ends the stack as `count` through the ending
a stop uses, aborting the exposure in flight, and the stack is saved as a stop saves it.
A start may instead carry **`from`**, a saved stack's id: the console stacks that stack's
stacked subs again, in their order, each placed by its own saved imaging solve and
calibrated through the calibration library as it is now, and saves the result beside the
first as `stack-2.fits`, `stack-2.png` and `stack-2.json`, then `stack-3`, changing no
file saved before. Both go through `POST /api/imaging/stack`, MCP `set_stacking` and the
Imaging page's Stack block. A sub longer than Track's 1 px reading gets no new rule: the
README says which limit a stack keeps to.

One general rule removes the side effects the owner would otherwise approve one by one:
**a count is a stack's own end, and a stack stacked again is a stack whose subs come
from a saved stack instead of the camera** (spec.md § Owner decisions). So the count needs
no poll and no new ending path; stacking again needs no new pixel arithmetic, no new file
format, no new route, tool or block, and no camera; "calibrated during the stack" and
"calibrated later" are the same code; and 036's cap already holds every stack to Track's
longest exposure ahead.

Four stories: the count, with the stack's one ending and one pixel pass; stacking again;
MCP, the README and the glossary; the page. On the probe's re-cut with its folds they
measure 21,803 B, 29,068 B, 22,623 B and 17,537 B: at most 44.4 % of 65,536 B, and at
most 59.9 % at the factory's 1.35 times (§ Plan traps 1).

## Technical Context

**Language/Version**: Rust, MSRV 1.96, stable in CI; TypeScript and React for the page,
as built today.

**Primary Dependencies**: none new. `Cargo.toml`, `Cargo.lock`, `package.json` and
`package-lock.json` do not change.

**Storage**: a stack stacked again writes `stack-<n>.fits`, `.png` and `.json` beside
the saved stack's own files, each as large as its first's: on the field night's camera
a `stack.fits` is 194,837,760 B and its `stack.png` 7,727,960 B (the copies). Nothing
else is written; nothing is kept in `session.json`.

**Testing**:
- `crates/finder/tests/console/stack_count.rs` (new, US1): US1-S1 to US1-S3 on the
  stand-in rig, under `#[tokio::test(start_paused = true)]`.
- `crates/finder/tests/console/stack_again.rs` (new, US2): US2-S1 to US2-S3 on the
  stand-in rig, the same way.
- `crates/finder/tests/mcp/stack_again.rs` (new, US3): US3-S1 on its own MCP rig under
  `#[tokio::test(start_paused = true)]`, and US3-S2 under `#[test]`;
  `crates/finder/tests/mcp/stack.rs` (existing, two literals replaced, owner approval 1).
- `crates/finder/web/src/components/StackAgain.test.tsx` (new, US4): US4-S1 to US4-S3
  under Vitest; `crates/finder/web/e2e/stack-again.spec.ts` (new, US4): US4-S4 under
  Playwright's simulate project.

**Target Platform**: the console beside the scope node, as the field kit is built, and
the page in a phone's browser. Stacking again reads each saved sub from the console's
own disk and solves nothing, so it needs no camera, link or solver; it holds the memory a
stack holds (the README's figures, 035).

**Constraints**:
- 035's stack keeps its behaviour for every stack started without `subs` or `from`: its
  words, files, counts and endings (FR-005, SC-002).
- The calibration library (034), the steering (036), the imaging run (037) and the
  solving and its sidecars (032) are used and not changed.
- `crates/scope-node`, `crates/scope-link`, `proto/` and the simulator are not changed.
- `RUSTFLAGS="-D warnings"`, `--all-features` clippy, and rustdoc with warnings denied.
- No test uses a camera, a mount, ASTAP or the network.

**Scale/Scope**: four stories; one changed Rust source file in the stack
(`crates/finder/src/imaging/stack/service.rs`) and `crates/finder/src/mcp/tools.rs`;
three new Rust test files and one existing test's two literals; one new page test and one
browser test; three changed page files; the README's entry, row, keys and three
subsections; one glossary entry.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, the plate solver and the imaging solver are untouched. A stack stacked again places each sub by its own saved imaging solve and adds it through 035's own pixel pass, so its arithmetic is 035's (FR-005, FR-009). |
| II. Never weaken a gate | Two literals of one existing test, `crates/finder/tests/mcp/stack.rs:272` and `crates/finder/tests/mcp/stack.rs:280`, are replaced, named for the owner's explicit approval as the oracle rule asks (owner approval 1); the test keeps every other assertion. `playwright.config.ts` gains two list entries, an owner approval as 050's and 051's were. No golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. The only other edits to existing test files are the `mod` lines of `crates/finder/tests/console/main.rs` and `crates/finder/tests/mcp/main.rs`. Every other existing test passed unchanged on the probe's tip (run: § What was run). |
| III. Tests first, independent expectations | The oracles are the requests' own counts and ids, the stand-in camera's rule (every frame the same samples, `crates/scope-node/src/imaging/synthetic.rs:62`), the first stack's own bytes, read before, the FITS layout, the scenarios' words, and DESIGN.md's night ink. No test reads `MAX_SUBS` or `DISPLAY_EVERY` or calls the stack's code for an expected value. Each story's tests fail before it (run, § What was run). Time comes from a paused tokio clock and the simulator's virtual clock. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml` or `Cargo.lock` change, no `unsafe`, nothing under `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `crates/scope-node` or `crates/scope-link`, no `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no download): the repository's survey of 2026-11-15 (`docs/research/2026-11-15-imaging-camera.md` § 8 and § 9 and its candidates), ADR 0002, the vendored `reference-solutions/` and the crates in the cargo registry's local copies. **Siril** (`docs/research/2026-11-15-imaging-camera.md:418`): GPL-3, a program; it calibrates and stacks saved subs on another computer today, with its own star registration and none of the console's dropped-sub reasons; driven from the console it would round-trip every sub through files, and ADR 0002 already turned down a stacker called as a program. It stays the owner's choice outside the console (owner decision 3 (f)); not adopted. **ASTAP's live stack** (window only, no rejection, `docs/research/2026-11-15-imaging-camera.md:315`) picks a master dark by exposure, gain and temperature (`docs/research/2026-11-15-imaging-camera.md:354`): the library's rule already does that, with offset. **OpenLiveStacker** (GPL-3, an appliance that wants the camera, `docs/research/2026-11-15-imaging-camera.md:419`), **AstraLite** (MIT Rust, vendoring a windowing crate, `docs/research/2026-11-15-imaging-camera.md:421`), **`seiza-stacking`** (a licence `deny.toml` does not allow, `docs/research/2026-11-15-imaging-camera.md:422`) and **DeepSkyStacker** (BSD-3, Qt, `docs/research/2026-11-15-imaging-camera.md:423`): stackers, none of which reads this console's saved solves; 035 already chose its own stacker over them. **The cargo registry's local copies**: no astronomy stacking or FITS crate (searched; `stacker` there is a crate about call-stack growth). **`reference-solutions/`** (cedar-detect, cedar-solve): no stacking. **037's run count** (this project's): a count polled every 250 ms (`crates/finder/src/imaging/run.rs:1345`), kept as it is for the run, and not reused for the stack, since the stack's worker counts each sub itself. Nothing is adopted; the new code is the count's end, `from`'s pass over saved subs, the tool's two keys and the block's field and button. |

## Project Structure

```text
crates/finder/
├── README.md                                  # US3: entry, row, keys, three subsections
├── src/
│   ├── imaging/stack/service.rs               # US1: subs, count end, finish, add_pixels, names; US2: from, stack_again, again
│   └── mcp/tools.rs                           # US3: subs and from in set_stacking
├── tests/
│   ├── console/stack_count.rs                 # US1, new
│   ├── console/stack_again.rs                 # US2, new
│   ├── console/main.rs                        # US1, US2: one mod line each
│   ├── mcp/stack_again.rs                     # US3, new
│   ├── mcp/stack.rs                           # US3: two literals replaced (owner approval 1)
│   └── mcp/main.rs                            # US3: one mod line
└── web/
    ├── playwright.config.ts                   # US4: two list entries
    ├── e2e/stack-again.spec.ts                # US4, new
    ├── dist/                                  # US4: rebuilt
    └── src/
        ├── api.ts                             # US4: restack, options.subs, endings, subs and from
        └── components/
            ├── StackBlock.tsx                 # US4: the field, Stack again, their lines
            └── StackAgain.test.tsx            # US4, new
GLOSSARY.md                                    # US3: Stacking again
```

## Interfaces

The code as it ran on `probe/059`'s re-cut with its folds (tip dbfd209f). Bodies not
given here are the builder's, to these words and the FRs.

### `crates/finder/src/imaging/stack/service.rs` (US1; US2 adds)

US1:

```rust
pub const MAX_SUBS: u32 = 100_000;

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

struct Run { /* as today, then: */ name: String }   // "stack" for a stack from the camera
```

- `start`: after the `stretch` check,
  `if request.subs.is_some_and(|n| !(1..=MAX_SUBS).contains(&n))` → 400
  `subs must be a whole number from 1 to 100000`. In the running branch, after the
  `reject`/`focus_gate` refusal: `subs <= run.view.stacked` → 409
  `the stack already holds {stacked} subs`; otherwise `run.view.options.subs = Some(subs)`.
  A new stack's options take `request.subs`.
- The worker, where it records a sub's outcome under the counts lock:
  `let reached = result.is_ok() && view.options.subs.is_some_and(|n| view.stacked >= n);`
  the picture is made when `reached` too; after the lock,
  `if reached && self.stacker.end("count", None) { self.stacker.imaging.abort().await; }`.
- `fn finish(self: &Arc<Self>, tasks: Vec<tokio::task::JoinHandle<()>>)`: today's
  finalizer (`crates/finder/src/imaging/stack/service.rs:529` to
  `crates/finder/src/imaging/stack/service.rs:580`), moved out of
  `start` unchanged but that it awaits `tasks` in order and saves under `run.name`;
  `start` calls `self.finish(vec![taker, worker])`.
- `fn save(&self, root: &Path, name: &str, manifest: &Manifest)` and
  `fn write_manifest(folder: &Path, name: &str, manifest: &Manifest)`: today's, writing
  `{name}.fits`, `{name}.png` and `{name}.json` and naming them in `files`; `start`'s
  first write passes `"stack"`.
- The pixel pass, today's `spawn_blocking` closure in the worker
  (`crates/finder/src/imaging/stack/service.rs:1283` to
  `crates/finder/src/imaging/stack/service.rs:1318`), moved unchanged into
  `async fn add_pixels(calibration: Arc<Calibration>, pixels: Arc<Mutex<Pixels>>, path: PathBuf, placement: Placement, reject: bool, angle: Option<f64>) -> Result<Pass, &'static str>`,
  `struct Pass { added: Added, missing: Vec<&'static str> }`; the worker calls it.

US2 adds:

```rust
pub struct StartRequest { /* ..., */
    /// Stack a saved stack's subs again, by its id, instead of taking subs.
    #[serde(default, deserialize_with = "super::super::present_value")]
    pub from: Option<String>,
}

pub struct StackView { pub state: &'static str, pub id: String,
    /// For a saved stack stacked again: the n of its `stack-n` files.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub restack: Option<u32>,
    /* the rest as today */ }

// OptionsView and Camera also derive Deserialize; OptionsView's subs gains #[serde(default)].
struct SavedReference { /* view, cd_deg, file as today; */ #[serde(skip)] date: String, /* was start: f64 */ #[serde(skip)] binning: u32 }
struct Pass { added: Added, missing: Vec<&'static str>, key: FrameKey, date: Option<String> }

#[derive(Deserialize)]
struct Saved { format: String, ended_reason: Option<String>, target: Option<String>,
               options: OptionsView, camera: Camera, #[serde(default)] subs: Vec<SavedSub> }
#[derive(Deserialize)]
struct SavedSub { frame_id: u64, file: Option<String>, outcome: String }
// Saved::read(bytes) -> Result<Saved, String>: "its stack.json cannot be read: {e}",
//   "its format is {format}", "it has not ended". Saved::stacked() -> Vec<(u64, String)>.

async fn stack_again(self: &Arc<Self>, from: String, request: StartRequest) -> Result<StackView, Refusal>;
async fn again(self: &Arc<Self>, folder: PathBuf, subs: Vec<(u64, String)>, stopping: watch::Receiver<bool>);
fn cannot(id: &str, why: &str) -> Refusal;     // 409 "the saved stack {id} cannot be stacked again: {why}"
fn reserve(folder: &Path, manifest: &Manifest) -> std::io::Result<u32>;   // create_new stack-n.json, n from 2
fn saved_solve(path: &Path) -> Option<ImagingSolve>;   // solved, ra_deg, dec_deg, cd_deg, width, height → from_cd
```

- `start`: after the `subs` check, with `from`: `reject`, `focus_gate` or `subs` → 400
  `from takes no reject, focus_gate or subs`; empty, holding `/` or `\`, `.` or `..` →
  400 `from must be the id of a saved stack`. In the running branch, first: `from` →
  409 `the stack is running: stop it to stack a saved stack again`; after the
  `reject`/`focus_gate` refusal: `subs` on a run whose `restack` is set → 409
  `a saved stack stacked again takes no subs`. After the running branch, before the
  camera's checks: `if let Some(from) = request.from.clone() { return self.stack_again(from, request).await; }`.
  A stack from the camera has `restack: None`.
- `stack_again`: one `spawn_blocking` reads `runs/<from>/stack.json` (not found → 404
  `no saved stack has the id {from}`; another read error → `cannot(from, error)`),
  `Saved::read` (→ `cannot`), refuses no stacked sub (409
  `the saved stack {from} has no stacked sub`), builds the `Manifest` (FR-008) and
  `reserve`s (→ 500 `cannot write the stack's files: {error}`). Then, under the counts
  lock, a stack running → 409 `the stack is running: stop it to stack a saved stack again`;
  else the pixels reset and the `Run` stored with `name` `stack-{n}`; `again` spawned;
  `self.finish(vec![task])`; the view answered.
- `again`: for each `(frame_id, file)`, until `stopping`: the sidecar
  `folder.join(&file).with_extension("solve.json")` through `saved_solve` (none →
  `unreadable`); placement identity for the first added, else `Placement::between` and
  `super::judge` against it; `add_pixels` with the view's `reject` and the imaging
  relation's angle; then, under the counts lock, a `Sub` record (`stacked` with
  `turn_deg`, `shift_px` and `rejected_px`, or the reason), `taken`, `stacked`,
  `exposure_s` (`pass.key.exposure_ms`), `missing`, and for the first added the view's and
  the saved `reference` (its `date` the sub's `DATE-OBS`, its binning `pass.key.binning`);
  the picture after every `DISPLAY_EVERY` stacked and after the last if stacked. At the
  end `self.end("done", None)`.
- `stop()`: `self.imaging.abort()` only when the run's `restack` is `None`.
- `stack_cards`: `DATE-OBS` is `reference.date`; the worker sets it to
  `fits::utc(accepted.frame.start).1`, today's value.

### `crates/finder/src/mcp/tools.rs` (US3)

`StackingArguments` (`crates/finder/src/mcp/tools.rs:61`) gains `subs: Option<u32>` and
`from: Option<String>`, after `stretch`. `set_stacking`'s description
(`crates/finder/src/mcp/tools.rs:1032`) becomes FR-012's. Nothing else changes: the
arguments go to `StartRequest` as today.

### The README (`crates/finder/README.md`, US3)

- The `set_stacking` entry (`crates/finder/README.md:121`) becomes:
  ``- `set_stacking` takes `on` to start or stop the live stack as the page does, with `reject`, `focus_gate`, `gains`, `stretch` and `subs` on a start, or `from` to stack a saved stack again, and `gains`, `stretch` and `subs` on a running stack; it answers the stack's view or the route's refusal as a tool error.``
- The `POST /api/imaging/stack` row (`crates/finder/README.md:311`) becomes:
  ``| `POST /api/imaging/stack` | JSON object, every key optional: `reject`, `focus_gate`, `gains` (three numbers from 0.1 to 10), `stretch` (1 to 1000), `subs` (a whole number from 1 to 100000: end at that many stacked), or `from` (a saved stack's id, with only `gains` and `stretch`: stack it again). Start the live stack; on a running stack, change `gains`, `stretch` and `subs`. Answers 200 with the imaging view, 400, 404 or 409 with a JSON `error`. Same-origin writes only. |``
- The view keys (`crates/finder/README.md:1434`):
  ``- `ended_at`, `ended_reason` (`stopped`, `camera`, `count` or `done`), `error`, `files` and `save_error`.``
  and after it
  ``- `restack`, for a saved stack stacked again: the n of its `stack-n` files.``
- At the end of `## Live stack`, before `## Tracking steered by the subs`
  (`crates/finder/README.md:1510`):

```markdown
### A count

A start with `subs`, a whole number from 1 to 100000, ends the stack by
itself once that many subs are stacked, with `ended_reason` `count`, and
saves it as a stop does. The sub being exposed then is aborted and a sub
still waiting is `unprocessed`, so `taken` can be a few more than `subs`.
On a running stack `subs` sets the count, or changes it; a count at or
below the subs already stacked is refused with
`the stack already holds {n} subs`. The view's and `stack.json`'s
`options` carry `subs` only when a count was given; without one the stack
runs until it is stopped. An imaging run keeps its own `subs`.

### Stacking a saved stack again

`{"from": "<id>"}` stacks a saved stack's subs again: the subs that
`runs/<id>/stack.json` lists as stacked, in their order, each placed on
the first one's grid by its own saved imaging solve, calibrated through
the calibration library as it is now, turned into colour and added with
the saved stack's `reject`. So masters taken after a stack calibrate it:
take the darks, then stack it again. Nothing is solved again and no
camera is held. The new files go beside the saved ones as
`stack-2.fits`, `stack-2.png` and `stack-2.json`, then `stack-3` and on,
and it ends with `ended_reason` `done`. Nothing saved before changes: no
sub, solve sidecar, `stack.fits`, `stack.png` or `stack.json`. With the
library as it was, `stack-2.fits` holds the same bytes as `stack.fits`.
The view keeps the saved stack's `id` and adds `restack`, the n of its
files; `missing` says which masters the last sub lacked. A sub whose
file or solve sidecar cannot be read is `unreadable`.

`from` takes `gains` and `stretch` and nothing else: with `reject`,
`focus_gate` or `subs` it is refused with
`from takes no reject, focus_gate or subs`, and an id that is not one
folder name with `from must be the id of a saved stack`. A missing
`runs/<id>/stack.json` answers 404 `no saved stack has the id {id}`; one
that cannot be read, or has not ended, 409
`the saved stack {id} cannot be stacked again: {why}`; one with no stacked
sub, 409 `the saved stack {id} has no stacked sub`. While a stack runs,
`from` is refused with
`the stack is running: stop it to stack a saved stack again`, and `subs`
on a stack being stacked again with `a saved stack stacked again takes no subs`.
Stop ends it as it ends a stack, keeping what is stacked, and aborts no
exposure.

### The longest exposure a stack keeps to

A stack's subs are held to Track's longest exposure for the hour ahead at
the steering's corner smear, 6 px unless set (## Tracking steered by the
subs): a longer exposure is halved when the stack starts, the stack waits
while the limit now is under half its exposure, and the Imaging page warns
while the limit now is under it. The guidance block's
`Longest exposure (1 px smear)` is the same field rotation for one pixel
at the sensor's corner, a sixth of the stack's at the default smear: a sub
longer than it is not too long for the stack. To hold subs to it, set the
corner smear to 1 before starting.
```

### The glossary (`GLOSSARY.md`, US3)

After **Reference sub** (`GLOSSARY.md:205`):

```markdown
**Stacking again**:
Making a saved stack anew from its own stacked subs, in their order and on its reference sub's grid by their saved imaging solves, each calibrated through the calibration library as it is then. The new stack is saved beside the first as `stack-2`, then `stack-3`; the first is never changed.
_Avoid_: reprocessing, recalibrating, re-run, restack (in prose; `restack` is the view's key)
```

### The page (`crates/finder/web/src/`, US4)

- `api.ts`: `StackView` gains `restack?: number`, `options.subs?: number` and the endings
  `"count" | "done"` (`crates/finder/web/src/api.ts:506`); `StackStart` gains
  `subs?: number` and `from?: string`.
- `components/StackBlock.tsx`:
  - state `count`, `""` at first; `start` posts
    `{ gains, stretch, ...(count.trim() === "" ? {} : { subs: Number(count) }) }`, and
    `Start stacking` sends `start` (`crates/finder/web/src/components/StackBlock.tsx:122`);
  - while stacking, after the missing masters' line: with `options.subs`,
    `` `Stops at ${subs} stacked subs.` ``; with `restack`,
    `` `Stacking the saved stack ${id} again, with the masters the library holds now.` ``,
    each a `p.quiet`;
  - the ended status (`crates/finder/web/src/components/StackBlock.tsx:87`) names
    `files.png`'s last path part instead of the fixed `stack.png`; after it, when
    `ended_reason` is `count`, `` `Stopped at the ${subs} subs asked for.` ``, and with
    `restack` and missing masters, `` `Stacked again without ${…the block's MISSING words joined by ", "}.` ``;
  - while not running, a labelled number field `Stop after (subs)` (`min` 1, `max`
    100000, `step` 1, `inputMode` numeric), before the buttons;
  - beside `Start stacking`, on an ended stack with `files.fits`, a `button`
    `Stack again` posting `{ from: stack.id }` through the block's `send`, and under the
    buttons the quiet line of FR-016.
- `e2e/stack-again.spec.ts`: US4-S4, with `stack.spec.ts`'s off-red scanner, at
  412 × 915 and a device scale of 2, `finder.night` false first; its `finally` sends
  `DELETE /api/imaging/stack`.

## What was run and what was read

Logs are under the operator's probe folder, not in the repository; each test's case and
output is in the log named, and the rounds are listed in order.

**Run, the first cut** (2026-11-27), on `probe/059`, cut from f6d4f5fd:

- **The commits.** 1e09d905 (US1: the count), dc909814 and 3aef6ff3 (US2: stacking
  again, then one read and reservation and byte-exact oracles), 1a295c27 (the probe's own
  measurements, not a story), 9ad532a3 and 6dd41975 (US3: MCP, the README and the
  glossary, then the MCP scenario made to read the tool listing), af4400ed (US4: the
  page, `dist` rebuilt).
- **The gates** on af4400ed: `lint` passing; nextest 1,534 of 1,535, the one failing the
  layout test over the probe's module name, which held digits (§ Plan traps 2); the doc
  tests; the page half, `CI=1 npm run e2e` 35 of 35 with `stack-again.spec.ts` (log
  `07-us4-e2e`), Vitest 612 of 612 (log `07-us4-npm-test`).
- **The size.** Its US2 measured 38,806 B, 79.9 % at the factory's 1.35 times, over the
  60 % line; so the stack's ending, pixel pass and file names moved into US1.

**Run, the re-cut** (2026-11-27), on the same branch:

- **The commits.** 9c02a286 (the tree back to f6d4f5fd's, byte for byte), 484144c4
  (US1), 7cf1be20 (US2), 71d01897 (US3), dfe7d16c (US4, `dist` rebuilt), 8a395b75 (the
  probe's own measurements under the module `probe_measure`, not a story), and the folds
  5f9b7fba (US2: `subs` refused on a stack being stacked again), fa569e0e (US3: the
  README says so, and its check reads it) and dbfd209f (US2: a shorter doc comment).
- **The sizes**, each story's whole diff with its folds: US1 21,803 B, US2 29,068 B,
  US3 22,623 B, US4 17,537 B (`dist`'s three files as git's binary lines).
- **The gates** on 8a395b75 (log `11-recut-tip-gates`): `cargo fmt --check`, clippy with
  `-D warnings`, both `cargo doc` runs, nextest of the whole workspace 1,535 of 1,535 (the
  1,525 existing, the stories' 8 and the probe's own 2), the doc tests. On dbfd209f (log
  `13-final-tip-gates`), every command of both gates: `lint` passing; nextest 1,535 of
  1,535; the doc tests; `npm ci --offline`, the typecheck, Prettier, Vitest 612 of 612
  in 65 files, the build, the dist check (clean) and `CI=1 npm run e2e` 35 of 35, with
  `stack-again.spec.ts` and `stack.spec.ts` after it.
- **US1's tip** (log `09-recut-us1`): the console's and MCP's 111 stack tests passing,
  035's, 036's and 040's among them, with clippy (log `09-recut-us1-clippy`).
- **Each story's tests fail before it.** US1's three on f6d4f5fd's source (log
  `01-us1-fails-before`): `subs` is an unknown key, 400. US2's three on US1's tip (log
  `09-recut-us1`): `from` is an unknown key, 400. US3's MCP scenario on US2's source (log
  `05-us3-s1-fails-before`): the listing has no `subs`; its README scenario (log
  `05-us3-fails-before`): no `### A count`. US4's Vitest file on US3's source (log
  `07-us4-fails-before`): 4 of its 5 tests fail (no field, no button, no lines); the one
  that passes asserts that `Stack again` is absent. US4's browser test before US4: not
  run.
- **The count on the simulator** (log `11-recut-measure`, the probe's own test):
  `{"subs": 8, "focus_gate": false}` at 2 s subs ended `count`, taken 8, stacked 8,
  nothing dropped.
- **Calibrated later, on the simulator** (the same log): with 40 hot pixels of 3000
  e/s and a column pattern of amplitude 30, the 8-sub stack, then a master dark of 8
  frames with the telescope covered, then that stack stacked again: `missing` from
  `["dark", "flat", "bad_pixels"]` to `["flat"]`; the three planes' median from 197.7,
  199.7 and 202.0 counts to 39.9 each; their median absolute deviation from 2.21, 2.33
  and 2.20 to 1.19, 1.10 and 1.18; the master's bad-pixel map 40 pixels.
- **What a too-long sub does** (log `03-measure`, the probe's own test): the steering
  over a tracker whose limit is the turn over a rotation, with the field night's sensor
  (4944 × 3284 at 4.78 µm, its corner 2968 px from the centre) and the rotations giving
  Track's 1 px readings of 5.2, 4.9 and 3.7 s: at 6 px a stack's limit is 31.2, 29.4 and
  22.2 s and 5 s and 0.5 s subs are taken as asked, 30 s halved to 15 s from the 4.9 s
  rotation; at 1 px, 5 s is kept at 5.2 s and halved to 2.5 s at 4.9 and 3.7 s, 30 s
  halved to 3.75 s and 1.875 s; `over_limit` false at each start.
- **The field night's darks** (log `04-field-dark`, a script on copies): one 5 s sub's
  cards (5.0 s, gain 150, offset 8, 4.9 °C) against the 5 s master's (5.0 s, gain 150,
  offset 8, 4.88 °C, 20 frames); the sub's median 1496.0, less the master 1408.8; the
  master's median 98.0, its 99.9th percentile 180.8, 71 samples above 1000. The masters'
  index: `checked` false and `bad_pixels` null for both. The four M42 copies of
  `stack.json`: `finder-stack/1`, ended, with every key `Saved` reads (a script).

**Read, not run:**

- the imaging run beside a stack stacked again (`crates/finder/src/imaging/run/console.rs:631`,
  `crates/finder/src/imaging/run/console.rs:641`) and a run's stack whose subs were removed
  (`crates/finder/src/imaging/run/console.rs:744`);
- the library's choice of the field night's masters for its subs
  (`crates/finder/src/imaging/calibration/library.rs:506`,
  `crates/finder/src/imaging/calibration/library.rs:21`): no console stacked the
  night's subs again;
- a stop, `gains` or `stretch`, and `subs`, while a saved stack is stacked again (the
  stand-in's re-stacks end within one paused step, so no test catches one running);
- darks taken while a saved stack is stacked again;
- ASTAP's solves through the sidecar: the sidecar holds the solve's own `ra_deg`,
  `dec_deg` and `cd_deg` (`crates/finder/src/imaging/solving.rs:282`), and ASTAP's solve
  is made through `ImagingSolve::from_cd` (`crates/finder/src/imaging/solver.rs:198`), so
  its placement rebuilds as the scripted solver's does (run).

## Read from the diff, not from a test

Each passes every scenario built the other way (the probe); the judge reads it in the
diff.

- FR-002's picture made at the count, and its abort of the exposure in flight beyond
  US1-S1's counts.
- FR-005's one `finish` and one `add_pixels`, beyond the existing tests passing unchanged
  and US2-S1's identical bytes.
- FR-006's `subs` refused on a stack being stacked again, and the `from` checks' order
  beyond US2-S3's.
- FR-007's 409 for a file that cannot be read, for one that does not parse and for
  another format, and its 500.
- FR-008's `stack-<n>.json` keys beyond US2-S1's `format`, `id` and `ended_reason`, n
  above 2, and no lease held.
- FR-009's `unreadable` for a sub whose sidecar is gone, `off_field` and
  `solve_differs` for a stack stacked again, and its picture's cadence.
- FR-010's `stopped` with no abort.
- FR-015's field attributes and FR-016's quiet line, beyond US4's words.
- The README's entry, row and keys beyond US3-S2's phrases, and the glossary entry
  beyond its heading.

## Shapes that existing tests pin

- **035's stack.** `crates/finder/tests/console/stack_console.rs` (start, stop and three
  files, the dropped subs listed, the refusals and the folder failures),
  `stack_loop.rs`, `stack_camera.rs`, `stack_gate.rs` and the other `stack_*.rs` files
  pass unchanged: a stack without `subs` or `from` writes `stack.fits`, `stack.png` and
  `stack.json`, its options keep their four keys, and its endings are `stopped` and
  `camera` (run).
- **036's and 040's steering.** `steering_cap.rs`, `steering_readout.rs`,
  `steering_steady.rs` and the rest pass unchanged: nothing of the steering is edited
  (run).
- **037's run.** `crates/finder/tests/console/imaging_run*.rs` and
  `crates/finder/tests/mcp/imaging_run.rs` pass unchanged: the run starts its stack with
  `StartRequest::default()`, whose `subs` and `from` are `None` (run).
- **034's library.** `crates/finder/tests/console/calibration*.rs` pass unchanged (run).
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
- **The layout test.** `crates/finder/tests/layout/main.rs:154`: a test binary's
  `main.rs` holds only `mod` lines whose names are lower-case letters and `_` (run: it
  refused the first cut's probe module).
- **The Stack block.** `crates/finder/web/src/components/StackBlock.test.tsx` and
  `e2e/stack.spec.ts` pass unchanged: a live stack's status still reads
  `Saved runs/<id>/stack.fits and stack.png.`, and the field shows only while no stack
  runs (run).
- **The simulated console's state.** `stack-again.spec.ts` sorts before `stack.spec.ts`
  in the simulate project (`-` before `.`); it leaves an ended stack, which `stack.spec.ts`
  replaces with its own (run: 35 of 35).
- **`playwright.config.ts`.** The two entries put `stack-again.spec.ts` in the simulate
  project only (run).

## Decisions and the alternatives rejected

The five owner decisions are in spec.md § Owner decisions, none answered. Below them:

| Decision | Chosen | Rejected |
|---|---|---|
| Where the count is checked | the worker, after it counts a stacked sub, under the counts lock | the taker before each exposure (it does not know the outcome of the subs still being solved, so it either stops short or over) |
| The count's ending | the ending a stop uses, reason `count`, the exposure in flight aborted | letting the sub in flight finish and dropping it (one exposure longer, a sub saved for nothing) |
| A stack stacked again: its subs | the saved `stack.json`'s `stacked` subs, by their sidecars | every saved sub re-judged (the focus gate's readings are not saved) |
| Its pixel pass and ending | 035's, moved into `add_pixels` and `finish` | a second copy for saved subs (two passes to keep identical; US2-S1's identical bytes would hold only by care) |
| Its files | `stack-<n>` beside, n from 2, created new | a sub-folder per stack stacked again (a second layout to read); a new run folder (the subs copied or moved) |
| Its view | the saved stack's `id`, with `restack` n | a new id (the page and the files would name two stacks for one folder) |
| Its camera | none held | the lease, as a stack takes it (a set of darks could not run beside it, for no reason) |
| The story cut | four, the ending and pixel pass in US1 (§ Plan traps 1) | four with them in US2 (79.9 % at the overrun); five, with US2's refusals a story (main would carry a `from` without its refusals between stories) |

## Interplay with the specs drafted beside it

- **052** to **055** write none of `crates/finder/src/imaging/stack/service.rs`,
  `StackBlock.tsx` or `crates/finder/tests/mcp/stack.rs` (their records' `writes`). They
  write files this spec also writes: 052 to 055 the README, the glossary and
  `crates/finder/tests/console/main.rs` (052, 053, 054); 054 and 055 `api.ts`; 055
  `crates/finder/src/mcp/tools.rs`, `crates/finder/tests/mcp/main.rs`,
  `playwright.config.ts` and `dist`. Each overlap is a `mod` line, a list entry, a new
  subsection or a field of another type: textual, re-anchored at the flip (§ Prerequisites
  2).
- **054** changes the imaging run's focus pause and keeps the Imaging page's last
  picture; the run's stack is started as today. **057** changes the run's centring; the
  run's count is not touched here.
- **058** (preview frames): a stack's start is refused `an exposure is in progress`
  while a preview frame is in flight, as today; a saved stack stacked again holds no
  camera and is not refused by one.

## User Story 1 - The count

`subs` on the start and on a running stack, the worker's end at the count, `MAX_SUBS`,
the view's and `stack.json`'s `options.subs`, and 035's ending, pixel pass and file names
moved into `finish`, `add_pixels` and `save`'s name, with their test file.

## User Story 2 - Stacking again

`from`, its refusals, `stack_again`, `again`, `Saved`, `reserve`, `saved_solve`, the
view's `restack`, `Pass`'s key and date, the reference's date, and `stop()`'s abort only
for a stack from the camera, with their test file.

## User Story 3 - MCP and the words

The tool's two keys and description, the existing test's two literals, the README's
entry, row, keys and subsections, the glossary entry, and their test file.

## User Story 4 - The page

`api.ts`, the Stack block's field, button and lines, the Vitest file, the browser test,
the two config entries and the rebuilt `dist`.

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
   `main` at f6d4f5fd.
2. **052 to 055 have landed, and this spec is re-anchored on them.** Not met. Re-read
   every file of § Project Structure and every test of § Shapes on their landed `main`,
   move every `path:line`, name their stories in the record's `shared_writes`, add them to
   `depends_on_landed`, and run the validator and preflight again.
3. **The owner decisions are answered and the owner approvals given** (spec.md § Owner
   decisions, § Owner approvals). Not met: none is answered.
4. **A cynical review** of this trio, folded. Not met.
5. **Probe builds.** A probe round builds the stories from this text alone, and its
   defects are folded. Not met: the probe here was built beside the text.
6. **The page half has run once.** Met on the probe: `CI=1 npm run e2e` 35 of 35 on the
   first cut's US4 (log `07-us4-e2e`), and again on the re-cut's tip dbfd209f (log
   `13-final-tip-gates`).
7. **No operator-staged files are needed.** Met: no story reads a file outside the
   repository; the field night's copies were read by the probe alone.

## Outside the factory

Written, not run. Each is the owner's, with the owner's go.

**A. Stacking the field night's M42 stacks again with its darks**, on the field kit's
console, once this spec has landed and its build is on the kit:

1. **Check the masters.** `GET /api/imaging/calibration` (or the Imaging page's
   Calibration block) lists the night's two master darks, 0.5 s and 5 s at gain 150 and
   offset 8. Check that the console has free disk for one more `stack.fits` and
   `stack.png` per stack (about 200 MB each at full size).
2. **One at a time,** for each of the night's four M42 stacks, by its folder's id under
   the imaging folder's `runs/`: `POST /api/imaging/stack` with `{"from": "<id>"}`, or
   MCP `set_stacking` with `{"on": true, "from": "<id>"}`, or the page's `Stack again`
   when that stack is the latest. Wait until `GET /api/imaging`'s `stack.state` is
   `ended`.
3. **Read the result.** `ended_reason` `done`; `stacked` the first stack's (24, 21, 201
   and 202 subs) unless a sub's file is gone; `missing` `["flat", "bad_pixels"]` (the
   night's masters have no bad-pixel map); `files` naming `stack-2.fits`, `stack-2.png`
   and `stack-2.json` beside the first.
4. **Compare** `stack.png` and `stack-2.png` by eye, and copy the `stack-2` files off
   the console. The first stack's files are unchanged; nothing to undo if the darks do
   not help, which the night's own dark check, refused twice and passed with `anyway`,
   leaves open.

**B. A stack of 20 that stops at 20**, on the next field night, Track on a target:

1. On the Imaging page, type `20` in `Stop after (subs)` and press `Start stacking`.
   The block reads `Stops at 20 stacked subs.`
2. Wait. The stack ends by itself: `Stack <id>: 20 subs stacked, N dropped. Saved …`
   and `Stopped at the 20 subs asked for.`; `stack.json`'s `options.subs` 20,
   `ended_reason` `count`, and `stack.fits`'s `NSUBS` 20. Note `taken`.
3. While it runs, read the Steering block's `Longest exposure (6 px corner smear)` beside
   Track's `Longest exposure (1 px smear)`, to see owner decision 2's two limits on the
   sky.

## Plan traps

1. **The story size.** Mechanism: a story's whole diff is judged up to 64 KiB, and the
   factory's builds have run up to 1.35 times a probe's; the line is 60 % of 65,536 B at
   that overrun, 39,321 B, or 29,127 B on the probe. US2 is 29,068 B on the probe, 59.9 %
   at the overrun, with no room for more: its builder writes the code of § Interfaces and
   no more (no new helpers, no extra doc comments, no second test file), and US1 carries
   the ending and pixel pass that US2 calls. Check: the record's `writes`, and the
   story's diff against § What was run's sizes.
2. **The layout test** (`crates/finder/tests/layout/main.rs:154`). Mechanism: a test
   binary's `main.rs` may hold only `mod` lines of lower-case letters and `_`; the first
   cut's probe module held digits and failed it. Check: `mod stack_count;` and
   `mod stack_again;` in the console binary, `mod stack_again;` in the MCP binary, each in
   its alphabetical place.
3. **`StartRequest` refuses unknown keys** (`#[serde(remote = "Self", deny_unknown_fields)]`,
   `crates/finder/src/imaging/stack/service.rs:54`). Mechanism: MCP passes its arguments
   through to `StartRequest`, so `set_stacking` with `subs` works once US1 lands, before
   the tool lists the key; the probe's first MCP scenario passed before US3 for that
   reason (log `05-us3-mcp`). Check: US3-S1 reads the listing first.
4. **`options.subs` must stay absent without a count.** Mechanism: 035's view and
   `stack.json` carry four options, and US1-S2 asserts them exactly; `Saved` must read a
   `stack.json` written before this spec, with no `subs`. Check:
   `skip_serializing_if = "Option::is_none"` in US1, `#[serde(default)]` in US2.
5. **The count is checked where subs are counted.** Mechanism: only the worker knows
   that a sub was stacked; a check in the taker or a poll stacks more or fewer than asked
   (the run's count is polled). Check: US1-S1's and US1-S3's exact `stacked`.
6. **A stack stacked again holds no camera, so its stop aborts none.** Mechanism:
   `stop()` aborts the imaging camera's exposure in flight; during a stack stacked again
   that exposure, if any, is somebody else's (a set of darks). Check: `stop()` reads the
   run's `restack`.
7. **Two `from` at once.** Mechanism: `stack_again` reads and reserves on the blocking
   pool with no lock held, so a second request can start between; it checks "running"
   again under the counts lock before storing its run. Check: § Interfaces.
8. **Identical bytes need one pass.** Mechanism: US2-S1 compares `stack-2.fits` with
   `stack.fits` byte for byte, which holds only when both go through `add_pixels` in the
   same order with the same placements, and `DATE-OBS` comes from the sub's own card,
   which the console wrote as `fits::utc(start)` (run). Check: US2-S1.
9. **The page's empty field.** Mechanism: `Number("")` is 0, which the route refuses;
   the block sends `subs` only when the field holds something. Check: US4-S1's first body.
10. **Night mode.** Mechanism: the block draws the stack's picture, red at night (035
    FR-042); the browser test checks the page by day and at night with `stack.spec.ts`'s
    scanner. Check: US4-S4.
11. **`dist` is committed.** Mechanism: the `test` gate runs `npm run build` and then
    `git status --porcelain -- dist | (! grep .)`, so a page change without its rebuilt
    `dist` fails the gate. Check: US4 commits `crates/finder/web/dist` after
    `npm run build`.
12. **A mid-epic fix to a criterion needs a relaunch.** Mechanism: the judge grades the
    dispatched spec; a scenario changed on `main` mid-epic is not the one it grades, and a
    merged `main` trips the dispatched-spec check. Check: fold every defect before
    dispatch.
13. **The README wraps its lines.** Mechanism: US3-S2 looks for phrases that wrap in the
    README; it joins white space first. Check: US3-S2's test.
14. **Do not set `CARGO_TARGET_DIR`.** The gates build into the worktree's own `target/`
    (`ergane.yaml`); a shared target lets one story's gate run another's binary.

## Risks

- **US2's margin** under the 60 % line is 59 B on the probe (§ Plan traps 1). If a
  builder's US2 grows past it, the fallback is to split its refusals (US2-S3 and FR-006's
  and FR-007's words beyond the safety checks) into a story of their own, the decision
  table's five-story cut.
- **The field night's masters** were taken with `anyway` after the dark check refused
  them twice for bright samples that were not hot pixels; subtracting them may take out
  amp glow that the subs share, or something the subs do not. The first stack stays as
  it was; the owner judges by eye (§ Outside the factory A).
- **052 to 055's README and glossary edits** land first; this spec's subsections go at
  the end of `## Live stack`, which none of them edits (their records), so the re-anchor
  is textual.
- **Memory on the kit**: a stack stacked again of the night's full-size subs holds what
  the stack held at the telescope (the README's figures, 035), while nothing else is
  stacking.

## Refinement Record

Drafted on 2026-11-27 by the plate-solver operator seat's spec session against `main` at
f6d4f5fd, from a probe of that day on `probe/059` (a first cut of four stories, then a
re-cut of four from f6d4f5fd's tree with three folds, with every scenario's test passing
on its tip, each story's tests failing before it, the count and a later calibration
measured on the simulator, the steering measured with the field night's sensor and
rotations, and the field night's subs, masters and manifests read as copies), and a
reading of 035's stack, 034's library, 036's steering, 037's run, 032's sidecars,
MCP's stack tools, the Stack and Steering blocks, 052 to 058's drafts, the constitution,
the glossary, the ADRs and the survey of 2026-11-15. Writes come from the task text.
Shared writes name the spec story that last wrote the same file on `main`; within the
spec, each story's files written by an earlier one are ordered by `depends_on_merged`;
052 to 055 are re-anchored at the flip (§ Prerequisites 2).

None of the five owner decisions of spec.md is answered; this record is written to their
recommendations, and approves nothing. The flip is the owner's. No open question is
left: each choice is an owner decision with a recommendation.

```yaml
version: 1
reviewed_revision: f6d4f5fd482ccc9d5b634ef1aa5124c112769583
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/stack_count.rs
        status: new
        disposition: add
        assertion: "stand-in rig, POST /api/imaging/stack {\"subs\": 3}, wait until stack.state ended: post 200 with stack.options.subs 3; ended_reason count, stacked 3, options.subs 3; taken = 3 + the sum of the twelve dropped reasons, each 0 but unprocessed; runs/<id>/stack.json ended_reason count, options.subs 3, stacked 3, one subs entry per sub taken, 3 stacked; stack.fits NSUBS card 3; stack.png a file; imaging view state ready, stack.stacked still 3"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/stack_count.rs
        status: new
        disposition: add
        assertion: "stand-in rig, POST {\"subs\": 0} and {\"subs\": 100001}: 400 exactly 'subs must be a whole number from 1 to 100000'; {\"subs\": 2.5}, {\"subs\": \"3\"}, {\"subs\": null}, {\"subs\": -1}: 400 with an error string; then no stack in GET /api/imaging; {}: 200 with stack.options exactly {reject true, focus_gate true, gains [1.0,1.0,1.0], stretch 10.0}; DELETE /api/imaging/stack: ended_reason stopped, no subs in options"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/stack_count.rs
        status: new
        disposition: add
        assertion: "stand-in rig, a stack started with {}, once stacked >= 2: POST {\"subs\": 1} 409 'the stack already holds n subs', n parsed and >= 2; stacked s read, POST {\"subs\": s + 5} 200 with options.subs s + 5 and state stacking; it ends ended_reason count, stacked s + 5, stack.json options.subs s + 5"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/stack_console.rs
        status: existing
        disposition: preserve
        assertion: "035's start, stop and three files, every dropped sub listed, the refusals and the folder failures, with stack.fits, stack.png and stack.json as before"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/console/stack_loop.rs
        status: existing
        disposition: preserve
        assertion: "035's loop, counts and endings stopped and camera through the one finish"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/console/stack_accumulate.rs
        status: existing
        disposition: preserve
        assertion: "035's accumulation and background match through the one add_pixels"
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
        - "cargo nextest run -p finder --locked --test console -E 'test(stack_count)'"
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
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US2
        disposition: merge_order
        reason: "059 depends_on_landed 051, whose US2 last changed console/main.rs (f9706cc0)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/console/stack_again.rs
        status: new
        disposition: add
        assertion: "stand-in rig, a stack of {\"subs\": 4} ended count, no master; every file under runs/<id>/ read with its bytes; POST {\"from\": \"<id>\"}: 200, stack.state stacking, stack.restack 2; ended id <id>, ended_reason done, taken 4, stacked 4, missing [dark, flat, bad_pixels], files exactly runs/<id>/stack-2.fits, .png, .json; every file read before the same bytes, only stack-2.fits, stack-2.json and stack-2.png added; stack-2.fits the bytes of stack.fits; stack-2.json with stack.json's format and id, ended_reason done, the same frame_id and file for each stacked sub in order, the same reference.file"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/stack_again.rs
        status: new
        disposition: add
        assertion: "stand-in rig, a stack of {\"subs\": 3} ended count, no master; POST /api/imaging/calibration/darks {\"count\": 3}, GET /api/imaging/calibration every 100 ms until one master; POST {\"from\": \"<id>\"}: ends done, stacked 3, missing [flat]; stack-2.fits as long as stack.fits; some 4-byte sample after stack.fits's header not all zero; every byte after stack-2.fits's header zero"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/stack_again.rs
        status: new
        disposition: add
        assertion: "stand-in rig with runs/open/stack.json a start (finder-stack/1, options, camera, no ended_reason) and runs/empty/stack.json ended stopped with one not_solved sub: from nope 404 'no saved stack has the id nope'; from '', a/b, a\\\\b, ., .. each 400 'from must be the id of a saved stack'; from nope with reject true, focus_gate false, subs 3 each 400 'from takes no reject, focus_gate or subs'; from 3 400; from open 409 'the saved stack open cannot be stacked again: it has not ended'; from empty 409 'the saved stack empty has no stacked sub'; no stack-2.json in either, no stack held; with a stack of {} running and a sub stacked, from empty 409 'the stack is running: stop it to stack a saved stack again'; the stop 200"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/console/stack_console.rs
        status: existing
        disposition: preserve
        assertion: "a stack's own files under runs/<id>/, written by the one finish under the name stack"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/tests/console/calibration_library.rs
        status: existing
        disposition: preserve
        assertion: "034's choice of masters for a sub, which a stack stacked again uses as a live stack does"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "no file saved before in a stack's folder is written, moved or removed (035 FR-038's subs and sidecars among them)"
      - "a stack from the camera holds the lease and its stop aborts its exposure in flight, as before"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(stack_again)'"
        - "cargo nextest run -p finder --locked --test console --test mcp -E 'test(stack)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/stack/service.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/stack_again.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/stack/service.rs
        other_spec: 040-stack-waits-for-steady
        other_story: US7
        disposition: merge_order
        reason: "059 depends_on_landed 040, whose US7 last changed the stack service (dac28058)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US2
        disposition: merge_order
        reason: "059 depends_on_landed 051, whose US2 last changed console/main.rs (f9706cc0)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/mcp/stack_again.rs
        status: new
        disposition: add
        assertion: "MCP rig: tools/list set_stacking inputSchema properties hold subs and from, its description holds 'subs, the count of stacked subs it ends and saves at' and 'from, the id of a saved stack to stack again'; set_stacking {on true, subs 0} tool error text exactly 'subs must be a whole number from 1 to 100000'; {on true, subs 2} options.subs 2, get_stack every 100 ms until ended: ended_reason count, stacked 2; {on true, from <id>} restack 2, ended done, stacked 2, id <id>, runs/<id>/stack-2.fits a file; {on true, from nope} tool error text exactly 'no saved stack has the id nope'"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/mcp/stack_again.rs
        status: new
        disposition: add
        assertion: "crates/finder/README.md still holds 'The imaging camera has sixteen tools of its own'; between '## Live stack' and '## Tracking steered by the subs' the headings '### A count', '### Stacking a saved stack again', '### The longest exposure a stack keeps to' in order, and with white space joined: ended_reason (stopped, camera, count or done); the stack already holds {n} subs; from takes no reject, focus_gate or subs; from must be the id of a saved stack; no saved stack has the id {id}; the saved stack {id} has no stacked sub; the stack is running: stop it to stack a saved stack again; a saved stack stacked again takes no subs; stack-2.fits, stack-2.png and stack-2.json; Longest exposure (1 px smear), each in backticks as written; the '- `set_stacking` takes' line and the '| `POST /api/imaging/stack` |' row each name subs and from; GLOSSARY.md holds '**Stacking again**:' on a line of its own"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/mcp/stack.rs
        status: existing
        disposition: replace
        assertion: "the_two_tools_are_listed_with_their_schemas_and_descriptions asserts set_stacking's description as FR-012 words it and its schema's keys [focus_gate, from, gains, on, reject, stretch, subs]; every other assertion of the file unchanged"
        decision: "spec.md:Owner approvals 1"
      - path: crates/finder/tests/console/imaging_run_docs.rs
        status: existing
        disposition: preserve
        assertion: "the README still says the imaging camera has sixteen tools of its own"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "get_stack, its description and its picture block, and set_stacking's on, reject, focus_gate, gains and stretch, as 035 FR-047 and FR-048 say"
      - "the README's other sections and the glossary's other entries"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test mcp -E 'test(stack)'"
        - "cargo nextest run -p finder --locked --test console -E 'test(imaging_run_docs)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - GLOSSARY.md
      - crates/finder/README.md
      - crates/finder/src/mcp/tools.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/tests/mcp/stack.rs
      - crates/finder/tests/mcp/stack_again.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US3
        disposition: merge_order
        reason: "059 depends_on_landed 051, whose US3 last changed mcp/tools.rs (9424a371)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US3
        disposition: merge_order
        reason: "059 depends_on_landed 051, whose US3 last changed mcp/main.rs (9424a371)"
      - path: crates/finder/README.md
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US3
        disposition: merge_order
        reason: "059 depends_on_landed 051, whose US3 last changed the README (9424a371)"
      - path: GLOSSARY.md
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US3
        disposition: merge_order
        reason: "059 depends_on_landed 051, whose US3 last changed the glossary (9424a371)"
      - path: crates/finder/tests/mcp/stack.rs
        other_spec: 035-live-stack
        other_story: US10
        disposition: merge_order
        reason: "059 depends_on_landed 035, whose US10 made mcp/stack.rs (52785403)"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/web/src/components/StackAgain.test.tsx
        status: new
        disposition: add
        assertion: "page rig, no stack: the Stack region's spinbutton 'Stop after (subs)' empty; Start stacking with it empty, then with 20: POST /api/imaging/stack bodies exactly {\"gains\":[1,1,1],\"stretch\":10} and {\"gains\":[1,1,1],\"stretch\":10,\"subs\":20}, the block's change called twice; the counted view reads 'Stops at 20 stacked subs.' with no field and no Stack again; the counted end's status exactly 'Stack <id>: 20 subs stacked, 3 dropped. Saved runs/<id>/stack.fits and stack.png.' with 'Stopped at the 20 subs asked for.' and no 'Stops at 20 stacked subs.'"
        decision: "spec.md:US4-S1"
      - path: crates/finder/web/src/components/StackAgain.test.tsx
        status: new
        disposition: add
        assertion: "page rig, the counted end: Stack again with fetch 200 sends one POST /api/imaging/stack body exactly {\"from\":\"<id>\"} and calls the change once; with fetch 404 {error: 'no saved stack has the id <id>'} the alert reads exactly that and no change is called; no Stack again with no stack, with the counted view, or with the counted end whose files hold only json"
        decision: "spec.md:US4-S2"
      - path: crates/finder/web/src/components/StackAgain.test.tsx
        status: new
        disposition: add
        assertion: "page rig, the end again as stacking with no ending or files: 'Stacking the saved stack <id> again, with the masters the library holds now.'; the end again: status exactly 'Stack <id>: 20 subs stacked, 0 dropped. Saved runs/<id>/stack-2.fits and stack-2.png.', 'Stacked again without a master flat, a bad-pixel map.', no text beginning 'Stopped at the', Stack again offered"
        decision: "spec.md:US4-S3"
      - path: crates/finder/web/e2e/stack-again.spec.ts
        status: new
        disposition: add
        assertion: "simulated console, /imaging at 412 x 915, device scale 2, by day, locators in the region Stack but the night switch: Stop after (subs) 2, Start stacking; status matches 'Stack <id>: 2 subs stacked, N dropped. Saved runs/<id>/stack.fits and stack.png.' within 45 s with 'Stopped at the 2 subs asked for.'; Stack again; status exactly 'Stack <id>: 2 subs stacked, 0 dropped. Saved runs/<id>/stack-2.fits and stack-2.png.' within 45 s, Stack again offered; full-page screenshot over 100 off-red pixels by day, 0 with night mode on, the picture 'Stack of ...' visible; finally DELETE /api/imaging/stack"
        decision: "spec.md:US4-S4"
      - path: crates/finder/web/src/components/StackBlock.test.tsx
        status: existing
        disposition: preserve
        assertion: "035's Stack block: its words, buttons, counts, dropped reasons and missing masters, a live stack's status naming stack.fits and stack.png"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/finder/web/e2e/stack.spec.ts
        status: existing
        disposition: preserve
        assertion: "the stack's picture alone can show colour at night while its control is held, after stack-again.spec.ts has run"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "the Stack block's gains, stretch, Apply colour, Stop stacking and Hold to see colour as 035 and 040 made them"
      - "the simulate project's other specs, which see the server as before"
    checks:
      development:
        - "npx vitest run src/components/StackAgain.test.tsx src/components/StackBlock.test.tsx"
        - "npx playwright test e2e/stack-again.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/dist
      - crates/finder/web/e2e/stack-again.spec.ts
      - crates/finder/web/playwright.config.ts
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/StackAgain.test.tsx
      - crates/finder/web/src/components/StackBlock.tsx
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/dist
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "059 depends_on_landed 051, whose US4 last rebuilt dist (f6d4f5fd)"
      - path: crates/finder/web/src/api.ts
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "059 depends_on_landed 051, whose US4 last changed api.ts (f6d4f5fd)"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "059 depends_on_landed 051, whose US4 last changed playwright.config.ts (f6d4f5fd)"
      - path: crates/finder/web/src/components/StackBlock.tsx
        other_spec: 040-stack-waits-for-steady
        other_story: US8
        disposition: merge_order
        reason: "059 depends_on_landed 040, whose US8 last changed StackBlock.tsx (112b3069)"
    open_questions: []
```
