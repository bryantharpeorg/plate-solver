# Implementation Plan: Small Faults Need No Hand

**Branch**: `076-small-faults-need-no-hand` | **Date**: 2026-12-09 | **Spec**: `spec.md`

## Summary

Five separate fixes from the field night of 2026-12-07, one story each, none using another's
code:

1. **US1** (N4, N7): the scope node reads each finder camera frame's background (the median
   of its 8-bit samples); a frame at 192 or more is washed out, and automatic control halves
   the gain (then the exposure) and keeps that control at or under the halved value for
   600 s. `Controller::next` is untouched; a new `Ceilings` wraps it.
2. **US2** (N12): the ASTAP adapter keeps its program's standard output, error output and
   `.ini` beside the frame as `<id>.solve.log` when a solve does not solve; the solve's view
   and sidecar name it as `log`, and MCP `solve_imaging_frame`'s failure carries it.
3. **US3** (N8): Stop's reply always carries `acknowledged`, true or false; the descriptions
   and the README say what both mean.
4. **US4** (N14): the finder alignment's default exposure is the shorter of 500 ms and the
   trail limit (16 sensor pixels of the sky's drift at the imaging scale, Track off); a
   longer ask starts as asked with `trail_px` and a `warning`.
5. **US5** (R5): motor firmware 2.09 draws a note, journalled `mount info: ...`, instead of
   the 3.39 warning.

## Technical Context

- **Language**: Rust (axum, tonic), `crates/finder` and `crates/scope-node`. No page code.
- **Gates** (`ergane.yaml` at 22ffaf28): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D
  warnings" cargo doc --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D
  warnings" cargo doc -p finder --no-deps`; `test` = the page's `npm ci` and build, `cargo
  nextest run --workspace --all-targets --all-features --locked`, `cargo test --workspace
  --locked --doc`, then the page's typecheck, `format:check`, `npm test` and `CI=1 npm run
  e2e`. nextest runs each test in its own process.
- **Storage**: one new file kind, `<id>.solve.log` beside an imaging frame (US2). Nothing else.
- **Constraints**: no crate added; `Cargo.toml`, `Cargo.lock` and `proto/` unchanged; no MCP
  tool's arguments change; only the `stop` and `stop_all` descriptions change (US3); nothing
  under `crates/finder/web/dist` is committed (#525).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. US1 changes only which exposure and gain the node asks for; the star detector and the finder camera's solver read the frames as before. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. One owner approval edits 15 places in 7 landed tests, each keeping its check (the acknowledged reply is now explicit); no check is dropped. |
| III. Tests first, independent expectations | Oracles: the field night's numbers, the spec's literal values (192, 600 s, 16 px, 15.041″ a second, 50 lines), the stub program's and the test solvers' own replies, arithmetic on the simulator's optics, the emulator's firmware and README text. No expected value is read from the code under test. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, from local sources only: an auto-exposure controller with a saturation guard (`reference-solutions/` holds cedar-detect, cedar-solve and their docs: detection and solving only; `~/.cargo/registry` has no camera-control crate), a median or histogram crate (`Cargo.lock` has none in use; a 256-bin count over 8-bit samples is a dozen lines), and a log-capture crate (`log` 0.4 and `tracing` 0.1 are only other crates' dependencies). ASTAP's own `-log` option was not used: no local copy of ASTAP's documents confirms it, and the adapter already captures every stream. Taken: none. |

## Project Structure

```text
crates/scope-node/src/exposure.rs                 US1  Reading, background, WASHED_OUT, CEILING_S, Ceilings
crates/scope-node/src/service.rs                  US1  the frame loop keeps Ceilings and reads the background
crates/scope-node/README.md                       US1, US5
crates/scope-node/tests/auto_washout.rs           US1  new
crates/finder/src/imaging/astap.rs                US2  the log beside the frame
crates/finder/src/imaging/solving.rs              US2  `log` in the view and the sidecar
crates/finder/src/mcp/tools.rs                    US2 (solve_imaging_frame), US3 (stop, stop_all)
crates/finder/README.md                           US2, US3, US4
crates/finder/tests/console/main.rs               US2, US4  one `mod` line each
crates/finder/tests/console/imaging_solve_log.rs  US2  new
crates/finder/src/api.rs                          US3  the reply and the module paragraph
crates/finder/src/lib.rs                          US3  the module paragraph
crates/finder/tests/motion/stop/reply.rs          US3  new, with `mod reply;` in stop/mod.rs
crates/finder/tests/{motion/stop,mcp,console}/... US3  owner approval 1's 15 places
crates/finder/src/imaging/align.rs                US4  trail_px, trail_limit_ms, the default, the warning
crates/finder/tests/console/imaging_align_trail.rs US4 new
crates/scope-node/src/mount/skywatcher/protocol.rs   US5  notes and journal lines
crates/scope-node/src/mount/skywatcher/mount_link.rs US5  journals BoardReport::journal
crates/scope-node/tests/firmware_note.rs          US5  new
```

## Interfaces

### The washed-out frame (US1)

In `crates/scope-node/src/exposure.rs`, beside `Controller` (whose `new` and `next` stay
exactly as they are, `crates/scope-node/src/exposure.rs:10-43`):

```rust
/// 192 of 255: a frame whose background is this or more is washed out.
pub const WASHED_OUT: u8 = 192;
/// How long a ceiling holds after the washed-out frame, in the node's seconds.
pub const CEILING_S: f64 = 600.0;
/// The median of the samples: the least value at or under which at least half lie.
pub fn background(pixels: &[u8]) -> u8;
/// One frame as automatic control reads it.
pub struct Reading { pub exposure_ms: f64, pub gain: f64, pub stars: usize, pub background: u8, pub at_s: f64 }
/// The most automatic control may raise each control to, and since when.
#[derive(Debug, Default)]
pub struct Ceilings { /* exposure: Option<(f64, f64)>, gain: Option<(f64, f64)> */ }
impl Ceilings {
    pub fn next(&mut self, controller: &Controller, reading: Reading, settings: &Settings) -> (f64, f64);
}
```

`Ceilings::next`: first drop any ceiling set `CEILING_S` or more before `reading.at_s`. If
`reading.background >= WASHED_OUT`: start from the settings' fixed values or the reading's
(as `Controller::next` does at `crates/scope-node/src/exposure.rs:24-25`); when the gain is
automatic and above `gain_min`, halve it (never under `gain_min`) and set the gain ceiling to
the result at `at_s`; otherwise, when the exposure is automatic and above `exposure_min`,
halve it likewise and set the exposure ceiling; answer. Otherwise answer `controller.next(..)`
with each automatic control held to its ceiling (`min`). A fixed control is never moved.
`Ceilings` reads `Controller`'s private limits from inside the module.

In `crates/scope-node/src/service.rs`'s `run` (`crates/scope-node/src/service.rs:282-363`): a
`let mut ceilings = Ceilings::default();` beside `actual`, and `actual =
Some(ceilings.next(&controller, Reading { exposure_ms: frame.exposure_ms, gain: frame.gain,
stars: captured.centroids.len(), background: exposure::background(&frame.pixels), at_s:
frame.end_s }, &settings))` in place of `crates/scope-node/src/service.rs:331-336`. The
background is read before `frame.pixels` moves to `answer_raw`. Nothing else in the loop
changes.

### The solve log (US2)

In `crates/finder/src/imaging/astap.rs`:
- `call` notes whether the child was spawned; `run` (`crates/finder/src/imaging/astap.rs:178-192`)
  reads `stdout.txt`, `stderr.txt` and `frame.ini` from the folder, whatever `call` answered,
  before `remove_dir_all`, and hands them back with the answer.
- `solve` (`impl ImagingSolver for AstapSolver`): when the answer is an error and the child was
  spawned, write the log beside the frame (`frame.path.with_extension("solve.log")`): the lines
  `standard output:`, the text or `(none)`, `error output:`, the text or `(none)`,
  `frame.ini:`, the text or `(none)`, each text ending in a newline; when the answer is a solve,
  remove that file if it exists. A failed write is printed to standard error and changes no
  answer. `measure` keeps no log.

In `crates/finder/src/imaging/solving.rs`:
- `SolveView` gains `log: Option<String>` (skipped when `None`), placed after `file`.
- `solve_frame` (`crates/finder/src/imaging/solving.rs:220-246`): after the solver answers an
  error, if `<frame path without .fits>.solve.log` exists, `log` is its path relative to the
  imaging folder (the sidecar's own name with `.solve.json` replaced, built as `sidecar_name`
  builds it); `sidecar_bytes` adds `"log"` to a failed sidecar when there is one; `Ended`
  carries it and `ended_view` (`crates/finder/src/imaging/solving.rs:854`) copies it.
- Nothing else reads or removes the file.

In `crates/finder/src/mcp/tools.rs`'s `solve_imaging_frame`
(`crates/finder/src/mcp/tools.rs:1216-1245`): a failure with `solve.log` answers the error
words, `\nthe imaging solver's log: <log>\n` and the log's last 50 lines read from the
imaging folder (`imaging.root`); with no `log`, or a log that cannot be read, the error words
alone. The tool's description stays word for word (`crates/finder/tests/mcp/imaging_solve.rs:209`
pins it).

### Stop's reply (US3)

`crates/finder/src/api.rs:1516-1520`: `json!({"stopped": true, "acknowledged": acknowledged})`.
The module paragraphs (`crates/finder/src/api.rs:35-44`, `crates/finder/src/lib.rs:25-34`), the
two descriptions (`crates/finder/src/mcp/tools.rs:878`, `crates/finder/src/mcp/tools.rs:888`)
and the README row (`crates/finder/README.md:492`) give both replies. The descriptions read:
"... A reply with acknowledged: true means the scope node answered, or that there is no scope
link; acknowledged: false means the scope node did not answer and the mount may still be
moving; call it again."

### The trail limit (US4)

In `crates/finder/src/imaging/align.rs`:

```rust
/// The sky's drift at the celestial equator with Track off, arcseconds a second.
pub const SIDEREAL_ARCSEC_PER_S: f64 = 15.041;
/// The longest trail the alignment's default allows, in sensor pixels.
pub const TRAIL_LIMIT_PX: f64 = 16.0;
pub fn trail_px(exposure_ms: f64, arcsec_per_px: f64, dec_deg: f64) -> f64;
pub fn trail_limit_ms(arcsec_per_px: f64, dec_deg: f64) -> f64;
```

`align_start` (`crates/finder/src/imaging/align.rs:196-281`), under the lock it already holds:
the scale `held.relation.scale_arcsec_per_px()` and the declination of
`held.relation.fixes().last()`'s centre (`fix.frame.center.to_radec()`); the default is
`ALIGN_EXPOSURE_MS.min(trail_limit_ms(..).floor())` when both exist, else
`ALIGN_EXPOSURE_MS`. An asked exposure over the limit fills `AlignView`'s new `trail_px:
Option<u64>` (rounded) and `warning: Option<String>`, both skipped when `None`, set once at
the start and kept for that run's view. The range check (`crates/finder/src/imaging/align.rs:239-250`)
runs before, as today, so its refusal comes first. The trail functions return `f64::INFINITY`
for the limit at a pole (cosine 0).

### The firmware note (US5)

In `crates/scope-node/src/mount/skywatcher/protocol.rs`: `BoardReport` (`crates/scope-node/src/mount/skywatcher/protocol.rs:97-102`)
gains `pub notes: Vec<String>` and `pub fn journal(&self) -> Vec<String>` (`mount warning:
<w>` for each warning, then `mount info: <n>` for each note). At
`crates/scope-node/src/mount/skywatcher/protocol.rs:464-469`: firmware `(2, 9)` pushes the
note `motor firmware 2.09 is the newest for the Skyliner GoTo Dobsonian board: no update is
needed` and no warning; every other firmware below 3.39 pushes the warning as today. In
`crates/scope-node/src/mount/skywatcher/mount_link.rs:224-226`: `for line in report.journal() {
eprintln!("{line}"); }` in place of the warning loop; 073's stop on connect above it
(`crates/scope-node/src/mount/skywatcher/mount_link.rs:208-216`) stays as it is.

## What was read and measured, and what was not run

Read at 22ffaf28: every file cited. Measured: the field night's finder camera previews
(`N7-finder-white-1092.jpg`, every pixel 255; `N7-finder-gain50-1178.jpg`, 10th to 90th
percentile 40 to 42; read with Pillow on the field folder's copies), the trail arithmetic
(50.1 px at 2 s, 12.5 at 500 ms, limit 638.4 ms at 0.5474″ a pixel and 24.195°), the simulator's
scale (206264.806 × 0.01912 / 1800 = 2.19099″, as `crates/finder/tests/console/imaging_focus_check.rs:11` states), and the
serde_json features in `Cargo.lock`. **Not run**: nothing was built or tested (no probe build,
the owner 2026-12-04). Resting on reading only:

1. Every "passes unchanged" in § Shapes, the simulator's automatic-control tests among them
   (arithmetic on the render's background, not a run).
2. That ASTAP prints its star counts and warnings on its standard output (the field night's
   rerun printed them on its console; the log keeps both streams either way).
3. That the stop rig's gate answers by default and `Mode::Pass` keeps it so
   (`crates/finder/tests/support/stop.rs:149-166`).
4. That the journal line US5 adds is printed: no test captures the scope node's stderr on a
   connect with a board (the emulator is not a device the binary can open); the line is the
   one `BoardReport::journal` answers, and `mount_link.rs` prints each.
5. That serde_json writes sorted keys (no `indexmap` under serde_json in `Cargo.lock`, so no
   `preserve_order`), as the unanswered reply's bytes already show.

## Shapes that existing tests pin

- **`Controller::next`** is pinned by its three in-crate tests
  (`crates/scope-node/src/exposure.rs:60-114`); US1 leaves it as it is, so they pass unchanged.
- **Automatic control on dark frames**: `crates/scope-node/tests/indi_finder_node.rs:469-491`
  (S8, gain 1, 4, 16, 64, 100 on `flat(7)`) and :493 on (S9): background 7, never washed out,
  no ceiling, unchanged.
- **The simulator's automatic control** (`crates/simulator/tests/node.rs:267-288`,
  `crates/simulator/tests/node.rs:321-330`): the render's background is 8 × exposure × gain /
  200 levels (`crates/simulator/src/render.rs:90-94`), 192 only at exposure × gain 4800; at
  the 500 ms interval that test uses, gain 9.6. Its field holds 30 catalogue stars at 200 ms
  and gain 16 (exposure × gain 3200, background 128), so the band is reached under the washed
  level; a washed frame before it would cost one frame of the six it allows. Dark-sky tests
  (`crates/simulator/tests/dark_sky_exposure.rs`) clip their background at 0.
- **The ASTAP adapter's tests** (`crates/finder/tests/console/imaging_astap.rs`): every failure
  asserts the work folder empty (`crates/finder/tests/console/imaging_astap.rs:268-271`); the
  log goes beside the frame in the scratch folder, never in `work`, and no test lists the
  scratch folder. The timeout test (:634) now also leaves `frame.solve.log` in its scratch.
- **The solve view's keys** (`crates/finder/tests/console/imaging_solve.rs:342`,
  `crates/finder/tests/console/imaging_solve.rs:377`, `crates/finder/tests/mcp/imaging_solve.rs:278`):
  the simulated solver and the five-errors solver write no log, so `log` never appears and the
  MCP failure stays the error words alone.
- **The alignment's view** (`crates/finder/tests/console/imaging_align.rs:216-220`, an exact
  object): at 1800 mm the limit is 2331 ms or more, so the default stays 500 and no key is
  added. `imaging_align_aim.rs`'s 1000 ms asks are under the limit;
  `crates/finder/tests/console/imaging_align_stop.rs:74-93`'s 60 s ask starts as asked with a warning it does not read.
- **The Stop description test** (`crates/finder/tests/motion/stop/retry.rs:316-323`) reads
  `acknowledged: false` and `may still be moving`, both kept.
- **The page**: `crates/finder/web/src/components/StopButton.tsx:47` reads `reply.acknowledged !== false`, unchanged by an
  explicit `true`.
- **Literal lists**: the layout test pins `tests/support/`'s file list and the binaries'
  `main.rs` shape (`crates/finder/tests/layout/main.rs:102-161`); US2 and US4 add a file to
  `console/` and US3 to `motion/stop/`, none to `support/`. `crates/finder/tests/mcp/setup_tools.rs:131` pins
  `get_overrides`' description, which no story changes.

## Where 076 meets 073, 074 and 075

| File | 076 | 073 (landed) | 074 (building) | 075 (drafted) |
|---|---|---|---|---|
| `crates/finder/README.md` | US2, US3, US4 | US1-US3 | US1-US6 | US1-US5 |
| `crates/finder/src/mcp/tools.rs` | US2, US3 | | US2 | US3, US4 |
| `crates/finder/src/api.rs` | US3 | US1, US5 | US6 | |
| `crates/finder/tests/console/main.rs` | US2, US4 | US5 | | US1-US5 |
| `crates/scope-node/README.md` | US1, US5 | US4 | | |
| `crates/scope-node/src/mount/skywatcher/mount_link.rs` | US5 | US4 | | |

`depends_on_landed` names 074 and 075, so this spec builds on `main` after both; until they
land, `ergane spec validate` reports them as dangling, as expected. The merge-order entries
name each file's last writer at 22ffaf28; when 074 and 075 land the seat re-anchors: re-reads
these six files, moves the cites, and renames the entries to the last 074 or 075 story. The
places differ: 074's tools are the dead zone's (`set_steering`'s neighbours), 075's
`set_setup_step` and `reset_setup`; this spec's are `stop`, `stop_all` and
`solve_imaging_frame`. In `api.rs` 074 US6 adds the readout to `session_response` and the
`track` line of the module paragraph; US3 edits `stop` and the Stop lines above it.

Kept: 073's words and stops (the unanswered reply, the watchdog lines, the stop on every
connect before the warnings); 074's Track (the alignment still runs only with Track off, and
its solves reach the aim point through `note_solve` as today); 075's focus and setup rules
(075's optics reset stops the alignment as a holder and keeps the camera settings; US4 reads
the relation's scale whatever 075 leaves in it); 039's mount replies (US5 touches the connect
report, not the codec); 062's setup checklist (`line_up` still runs the alignment); the
GLOSSARY's terms ("finder camera", "imaging camera", "imaging solver", "scope node").

## Plan traps

1. **Size** (the 64 KiB line, 65,536 B; raw × 1.35, at Rust code edits × 2.2, a new test file
   × 1.05, README × 3.2, an edit of an existing test about 650 B a hunk):

   | Story | Code | README | New test | Test edits | Raw | % of the line |
   |---|---|---|---|---|---|---|
   | US1 | 3.5 KB × 2.2 = 7.7 | 0.7 × 3.2 = 2.2 | 9.0 × 1.05 = 9.5 | 0 | 19.4 KB | 40 % |
   | US2 | 4.8 × 2.2 = 10.6 | 1.0 × 3.2 = 3.2 | 14.3 × 1.05 = 15.0 | 0 | 28.8 KB | 59 % |
   | US3 | 1.6 × 2.2 = 3.5 | 0.6 × 3.2 = 1.9 | 5.0 × 1.05 = 5.3 | 15 × 0.65 = 9.8 | 20.5 KB | 42 % |
   | US4 | 2.6 × 2.2 = 5.7 | 0.8 × 3.2 = 2.6 | 6.0 × 1.05 = 6.3 | 0 | 14.6 KB | 30 % |
   | US5 | 1.3 × 2.2 = 2.9 | 0.5 × 3.2 = 1.6 | 3.0 × 1.05 = 3.2 | 0 | 7.7 KB | 16 % |

2. **Clippy's seven arguments.** `Ceilings::next` takes a `Reading`, not five loose numbers
   (`too_many_arguments` under `-D warnings`).
3. **The frame's pixels move.** `frame.pixels` goes to `answer_raw` at the end of the loop;
   read `background` where the controller is asked, before that.
4. **Sorted keys.** The acknowledged reply's bytes are `{"acknowledged":true,"stopped":true}`;
   tests that compare bytes use that form, tests that compare JSON use any order.
5. **The log before the sidecar.** `solve_frame` names `log` from the file beside the frame,
   so it looks after the solver answers and before it writes the sidecar.
6. **A timed-out call returns early.** `call` returns `TimedOut` before it builds its answer
   (`crates/finder/src/imaging/astap.rs:261-267`); `run` reads the three files itself, so a
   time-out still keeps its log.
7. **One description is pinned.** `solve_imaging_frame`'s description is pinned word for word
   (`crates/finder/tests/mcp/imaging_solve.rs:209`): change its failure text, not its
   description. `stop`'s and `stop_all`'s are read for two phrases only (`crates/finder/tests/motion/stop/retry.rs:321-322`).
8. **README places** (concurrent stories): US2 the MCP bullet (`crates/finder/README.md:142-146`)
   and the ASTAP paragraph after `crates/finder/README.md:1303-1306`; US3 the row at
   `crates/finder/README.md:492`; US4 the MCP paragraph (`crates/finder/README.md:180-184`) and
   § Finder alignment (`crates/finder/README.md:1568-1585`). In the scope node's README, US1
   after `crates/scope-node/README.md:156-163`, US5 at `crates/scope-node/README.md:262`.
   Landed tests find README anchors US4 edits beside: keep the line `The Tools page's finder
   alignment has two tools:`, its two bullets starting `` - `get_finder_alignment` `` and
   `` - `set_finder_alignment` `` (`crates/finder/tests/mcp/imaging_align.rs:194-208`) and the
   heading `## Finder alignment` before `## Focusing the finder camera`
   (`crates/finder/tests/mcp/finder_focus.rs:222-225`).
9. **No page.** No story writes page code or `dist`; nothing draws, so no scenario checks night
   mode.
10. **Words.** "finder camera", "imaging camera", "imaging solver", "scope node" in every
    message and README line; never "finder" or "the Pi" alone.
11. **Each `concurrent_with` pair edits places far apart and adds no import the other touches**
    (spec.md § Work Graph). `console/main.rs`: US4's line after `mod imaging_align_stop;`, US2's
    after `mod imaging_solve;`.

## Risks

- **A camera whose gain is steep** (the field night's finder camera went from a median of
  about 41 at gain 50 to every sample 255 at 100) may still show one white frame each time a
  ceiling lifts; that is the price of letting a darker sky earn its gain back (D1).
- **Ergo beside Sol on shared files.** US4 (Ergo) builds beside US2 and US3 (Sol) on the
  finder README, and US5 (Ergo) beside US1 (Sol) on the scope node's README. The places are
  far apart (trap 8); a collision costs a rebuild.
- **074 and 075 land first** and move cites in the shared files; the re-anchor catches that
  before the flip (§ Where 076 meets).

## Builders

Scored on the five factors (the owner, 2026-12-05):

| Story | Size | Track/run state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Tier | Builder |
|---|---|---|---|---|---|---|---|
| US1 | 40 % | the finder camera's control law on the node's frame loop, with state (ceilings) | 0 | scope-node README with US5 | no (`exposure.rs` from 013) | Sol only | Sol |
| US2 | 59 % | the solver adapter's files, the solve view and sidecar, an MCP answer | 0 | tools.rs and README with US3, README and console/main.rs with US4 | no | either | Sol (the Ergo cap) |
| US3 | 42 % | the Stop reply (a safety path, two lines) | 15 places, 7 files | tools.rs and README with US2, README with US4 | no | either | Sol (the Ergo cap) |
| US4 | 30 % | a small formula and two view keys | 0 | README and console/main.rs with US2, README with US3 | no (`align.rs` from 050) | Ergo | Ergo |
| US5 | 16 % | words on a connect | 0 | scope-node README with US1 | `mount_link.rs` (073) | Ergo | Ergo |

The Sol-only list, for the owner: **US1** (the control law that keeps the finder camera
solving at night: a wrong rule blinds the console, and its ceilings are state over time). All
five stories are ready at once, so at most two may be Ergo: US4 and US5, the smallest. US2 and
US3 are either and build on Sol, US2 (the larger) first. Sol builds US1, then US2 while US1
tests and queues, then US3; Ergo builds US4 and US5 at the start.

## Prerequisites before this spec is flipped to `ready`

1. 074 and 075 have landed on `main`, and the seat has re-anchored on them (§ Where 076
   meets).
2. The owner answers D1 to D5 (spec.md § Owner decisions) and the Sol-only list.
3. Cynical review round 1, folded.

## Refinement Record

Drafted on 2026-12-09 by the plate-solver operator seat's spec agent against `main` at
22ffaf28; nothing built or run (§ What was read). Writes come from the task text. Each story
that first writes an existing file, in this file's story order, names the landed spec story
that last wrote it on `main` (`merge_order`; every such spec is in `depends_on_landed`).
Stories that build side by side and write one file name each earlier one with `disposition:
concurrent`, matching spec.md § Work Graph's `concurrent_with`. Every choice the record rests
on is an owner decision or approval in spec.md, open until the flip.

```yaml
version: 1
reviewed_revision: 22ffaf28
stories:
  US1:
    tests:
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "controller automatic at 1000 ms and gain 100, 0 stars, background 255 at 0 s: answers 1000 ms and gain 50"
        decision: "spec.md:US1-S1"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "after S1, 1000 ms gain 50 0 stars background 7 at 1, 300 and 599 s: each 1000 ms gain 50; at 600 s: 1000 ms gain 100"
        decision: "spec.md:US1-S2"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "automatic at 1000 ms gain 25, 0 stars: background 191 answers gain 100; on fresh ceilings background 192 answers gain 12.5"
        decision: "spec.md:US1-S3"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "gain fixed 100, exposure automatic: background 255 at 1000 ms answers 500 ms gain 100; then 500 ms background 7 0 stars at 10 s answers 500 ms gain 100"
        decision: "spec.md:US1-S4"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "exposure fixed 1000 and gain fixed 100, background 255: answers 1000 ms gain 100"
        decision: "spec.md:US1-S5"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "automatic at 1000 ms and gain 1 (the least), background 255: answers 500 ms gain 1"
        decision: "spec.md:US1-S6"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "automatic at 1000 ms gain 50, 60 stars, background 100: 1000 ms and gain within 1e-9 of 50 x 0.5^0.7"
        decision: "spec.md:US1-S7"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "node rig, fake samples 255, 255, then 7: four star frames at 1000/100, 1000/50, 1000/25, 1000/25, none with a centroid"
        decision: "spec.md:US1-S8"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "scope-node README holds A frame whose median sample is 192 or more is washed out and does not raise it above that for 10 minutes"
        decision: "spec.md:US1-S9"
    preserved_behavior:
      - "Controller::new and Controller::next unchanged: the three tests in crates/scope-node/src/exposure.rs:60-114 pass unchanged"
      - "dark frames climb as today: indi_finder_node.rs S8 (1, 4, 16, 64, 100 on flat(7)) and S9 pass unchanged"
      - "a fixed exposure or gain is never moved (013 FR-015): exposure.rs fixed_settings_are_never_moved passes unchanged"
      - "the simulator's automatic control settles under the washed level: simulator tests node.rs and dark_sky_exposure.rs pass unchanged (plan.md § Shapes)"
    checks:
      development:
        - "cargo nextest run -p scope-node --test auto_washout"
        - "cargo nextest run -p scope-node --lib --test indi_finder_node"
        - "cargo nextest run -p simulator --test node --test dark_sky --test dark_sky_exposure"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-node/src/exposure.rs
      - crates/scope-node/src/service.rs
      - crates/scope-node/README.md
      - crates/scope-node/tests/auto_washout.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/src/exposure.rs
        other_spec: 013-live-finder
        other_story: US4
        disposition: merge_order
        reason: "076 depends_on_landed 013, whose US4 last changed exposure.rs (1976dff1)"
      - path: crates/scope-node/src/service.rs
        other_spec: 071-console-reports-every-component
        other_story: US1
        disposition: merge_order
        reason: "076 depends_on_landed 071, whose US1 last changed service.rs (27fba91f)"
      - path: crates/scope-node/README.md
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US4
        disposition: merge_order
        reason: "076 depends_on_landed 073, whose US4 last changed scope-node/README.md (852ca657); 076's US5 writes it beside US1 (concurrent)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "stub adapter, failed reply: NotSolved with No solution found!; frame.solve.log is exactly standard output:, the two stdout lines, error output:, (none), frame.ini:, the two ini lines; work folder empty"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "stub adapter, the sleeper, every limit 500 ms: TimedOut; frame.solve.log is exactly the three headers each followed by (none); work folder empty"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "after S1, the solved reply: the answer is an imaging solve and frame.solve.log no longer exists"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "solve rig, logging solver: failed solve.log frames/2026-01-16/000001.solve.log; that file holds 6 stars, 4 quads selected; the sidecar's log is the same path"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "after S4, a second frame solved: that solve and its sidecar have no log key"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "MCP solve_imaging_frame with the logging solver: isError true; text holds the imaging solver found no solution, the imaging solver's log: frames/2026-01-16/000001.solve.log and 6 stars, 4 quads selected, in that order"
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "silent solver: the route's failed solve has no log key; MCP solve_imaging_frame on a second frame is isError with exactly the imaging solver found no solution"
        decision: "spec.md:US2-S7"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "finder README holds <id>.solve.log, never removes a solve log and the imaging solver's log:"
        decision: "spec.md:US2-S8"
    preserved_behavior:
      - "the work folder is removed after every call (032 decision 18): imaging_astap.rs's failure and timeout tests pass unchanged"
      - "032 FR-011's sidecar keys and FR-012's failure words: imaging_solve.rs (the simulated and five-errors solvers keep no log) passes unchanged"
      - "solve_imaging_frame's description and its failure words without a log: mcp/imaging_solve.rs:209 and :278 pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_solve_log"
        - "cargo nextest run -p finder --test console imaging_astap imaging_solve"
        - "cargo nextest run -p finder --test mcp imaging_solve"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/astap.rs
      - crates/finder/src/imaging/solving.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_solve_log.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/astap.rs
        other_spec: 071-console-reports-every-component
        other_story: US7
        disposition: merge_order
        reason: "076 depends_on_landed 071, whose US7 last changed astap.rs (764d77d2)"
      - path: crates/finder/src/imaging/solving.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "076 depends_on_landed 060, whose US3 last changed solving.rs (fc5435f5)"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US2
        disposition: merge_order
        reason: "076 depends_on_landed 072, whose US2 last changed mcp/tools.rs at 22ffaf28 (c6e7367c); 074 and 075 write it before this spec builds and the seat re-anchors on them; 076's US3 writes it beside US2 (concurrent)"
      - path: crates/finder/README.md
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US3
        disposition: merge_order
        reason: "076 depends_on_landed 073, whose US3 last changed README.md at 22ffaf28 (d1b2265a); 074 and 075 write it before this spec builds; 076's US3 and US4 write it beside US2 (concurrent)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US5
        disposition: merge_order
        reason: "076 depends_on_landed 073, whose US5 last changed tests/console/main.rs at 22ffaf28 (36677e02); 075 writes it before this spec builds; 076's US4 adds its own mod line beside US2 (concurrent)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/motion/stop/reply.rs
        status: new
        disposition: add
        assertion: "stop rig, gate answering: POST /api/stop 200 with a body equal to {stopped: true, acknowledged: true}"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/motion/stop/reply.rs
        status: new
        disposition: add
        assertion: "stop rig, gate answering: MCP stop and stop_all not isError, each structuredContent equal to {stopped: true, acknowledged: true}"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/motion/stop/reply.rs
        status: new
        disposition: add
        assertion: "no scope link: POST /api/stop 200 with {stopped: true, acknowledged: true}"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/motion/stop/reply.rs
        status: new
        disposition: add
        assertion: "stop rig, gate answering none: POST /api/stop 200 with {stopped: true, acknowledged: false}"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/motion/stop/reply.rs
        status: new
        disposition: add
        assertion: "tools/list: stop and stop_all descriptions each hold acknowledged: true, acknowledged: false and may still be moving"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/motion/stop/reply.rs
        status: new
        disposition: add
        assertion: "finder README holds both replies in backticks and not the bare stopped-true reply"
        decision: "spec.md:US3-S6"
      - path: crates/finder/tests/motion/stop/motion_ends.rs
        status: existing
        disposition: replace
        assertion: ":127 release_and_rest expects {stopped: true, acknowledged: true}; :336 the exact bytes {\"acknowledged\":true,\"stopped\":true}; every other check kept (was: {stopped: true})"
        decision: "spec.md:FR-011"
      - path: crates/finder/tests/motion/stop/retry.rs
        status: existing
        disposition: replace
        assertion: ":65 exact_stop and :193 the exact bytes {\"acknowledged\":true,\"stopped\":true}; :379 {stopped: true, acknowledged: true}; every other check kept"
        decision: "spec.md:FR-011"
      - path: crates/finder/tests/mcp/motion.rs
        status: existing
        disposition: replace
        assertion: ":455 and :500 {stopped: true, acknowledged: true}; :504 the call log's stop_all line with {\"acknowledged\":true,\"stopped\":true}; every other check kept"
        decision: "spec.md:FR-011"
      - path: crates/finder/tests/mcp/axis_moves.rs
        status: existing
        disposition: replace
        assertion: ":473 stop's structuredContent {stopped: true, acknowledged: true}; every other check kept"
        decision: "spec.md:FR-011"
      - path: crates/finder/tests/mcp/tracking.rs
        status: existing
        disposition: replace
        assertion: ":308 {stopped: true, acknowledged: true}; every other check kept"
        decision: "spec.md:FR-011"
      - path: crates/finder/tests/console/pairing.rs
        status: existing
        disposition: replace
        assertion: ":51, :230 and :266 {stopped: true, acknowledged: true}; every host and token check kept"
        decision: "spec.md:FR-011"
      - path: crates/finder/tests/mcp/pairing.rs
        status: existing
        disposition: replace
        assertion: ":147 and :181 the call log's line mcp stop {} -> {\"acknowledged\":true,\"stopped\":true}; every refusal and limit check kept"
        decision: "spec.md:FR-011"
    preserved_behavior:
      - "the unanswered reply {stopped: true, acknowledged: false} and the 2 s round (017 FR-004, FR-001): retry.rs's unanswered tests and motion_ends.rs:261 and :359 pass unchanged"
      - "the tools answer the route's JSON, whether the door or the tool stopped (017 FR-005): retry.rs:274-323 passes unchanged, its description phrases kept"
      - "the page treats any reply but acknowledged false as confirmed: StopButton.tsx:47 and StopConfirm.test.tsx unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test motion stop::"
        - "cargo nextest run -p finder --test mcp motion axis_moves tracking pairing"
        - "cargo nextest run -p finder --test console pairing"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/api.rs
      - crates/finder/src/lib.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/stop/mod.rs
      - crates/finder/tests/motion/stop/reply.rs
      - crates/finder/tests/motion/stop/motion_ends.rs
      - crates/finder/tests/motion/stop/retry.rs
      - crates/finder/tests/mcp/motion.rs
      - crates/finder/tests/mcp/axis_moves.rs
      - crates/finder/tests/mcp/tracking.rs
      - crates/finder/tests/console/pairing.rs
      - crates/finder/tests/mcp/pairing.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/api.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US1
        disposition: merge_order
        reason: "076 depends_on_landed 073, whose US1 last changed api.rs at 22ffaf28 (b05f4da2); 074's US6 writes it before this spec builds"
      - path: crates/finder/src/lib.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US11
        disposition: merge_order
        reason: "076 depends_on_landed 062, whose US11 is the last spec story to change lib.rs (35b93de6); the later #525 was no spec's"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: concurrent
        reason: "US2 edits solve_imaging_frame (1216-1245); US3 the stop and stop_all descriptions (878, 888); neither adds an import"
      - path: crates/finder/README.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: concurrent
        reason: "US2 edits the MCP bullet at 142-146 and the ASTAP paragraph after 1306; US3 the POST /api/stop row at 492"
      - path: crates/finder/tests/motion/stop/mod.rs
        other_spec: 027-finder-tests-by-system
        other_story: US2
        disposition: merge_order
        reason: "076 depends_on_landed 027, whose US2 last changed motion/stop/mod.rs (b8dceaa9)"
      - path: crates/finder/tests/motion/stop/motion_ends.rs
        other_spec: 028-finder-tests-do-less
        other_story: US2
        disposition: merge_order
        reason: "076 depends_on_landed 028, whose US2 last changed motion_ends.rs (19287717)"
      - path: crates/finder/tests/motion/stop/retry.rs
        other_spec: 028-finder-tests-do-less
        other_story: US2
        disposition: merge_order
        reason: "076 depends_on_landed 028, whose US2 last changed retry.rs (19287717)"
      - path: crates/finder/tests/mcp/motion.rs
        other_spec: 028-finder-tests-do-less
        other_story: US5
        disposition: merge_order
        reason: "076 depends_on_landed 028, whose US5 last changed mcp/motion.rs (49bb210f)"
      - path: crates/finder/tests/mcp/axis_moves.rs
        other_spec: 028-finder-tests-do-less
        other_story: US5
        disposition: merge_order
        reason: "076 depends_on_landed 028, whose US5 last changed mcp/axis_moves.rs (49bb210f)"
      - path: crates/finder/tests/mcp/tracking.rs
        other_spec: 028-finder-tests-do-less
        other_story: US6
        disposition: merge_order
        reason: "076 depends_on_landed 028, whose US6 last changed mcp/tracking.rs (dbc2b5bf)"
      - path: crates/finder/tests/console/pairing.rs
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US1
        disposition: merge_order
        reason: "076 depends_on_landed 056, whose US1 last changed console/pairing.rs (b060e5e1)"
      - path: crates/finder/tests/mcp/pairing.rs
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US3
        disposition: merge_order
        reason: "076 depends_on_landed 056, whose US3 last changed mcp/pairing.rs (c7c8ebb3)"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "trail_px(2000, 0.5474, 24.195) 50.1 within 0.1; trail_limit_ms(0.5474, 24.195) 638.4 within 0.1; at declination 0, 582.3 within 0.1"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "alignment rig at 1800 mm, start {}: 200, exposure_ms 500, no trail_px and no warning key"
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "alignment rig at 20000 mm, start {}: exposure_ms under 500 and within 1 ms of floor(16 x 0.197189 / (15.041 cos dec) x 1000); no warning key"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "1800 mm, start {exposure_ms: 60000}: 200, running, exposure_ms 60000, trail_px within 1 of 15.041 cos dec x 60 / 2.19099, warning with that trail_px and a limit within 1 of 16 x 2.19099 / (15.041 cos dec) x 1000"
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "1800 mm, start {exposure_ms: 1000}, read until frames 1: neither align has trail_px or warning"
        decision: "spec.md:US4-S5"
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "finder README holds 16 sensor pixels, trail_px and keeps them under 16 px"
        decision: "spec.md:US4-S6"
    preserved_behavior:
      - "050's view at the default: imaging_align.rs:216-220's exact align object passes unchanged (500 ms at 1800 mm)"
      - "050's refusals, lease, settings put back and Track-off rule: imaging_align.rs, imaging_align_aim.rs, imaging_align_centre.rs, imaging_align_stop.rs (its 60 s ask starts as asked), mcp/imaging_align.rs and motion/imaging_align_track.rs pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_align"
        - "cargo nextest run -p finder --test mcp imaging_align"
        - "cargo nextest run -p finder --test motion imaging_align_track"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/align.rs
      - crates/finder/README.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_align_trail.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/align.rs
        other_spec: 050-tools-page-aligns-finder-camera
        other_story: US3
        disposition: merge_order
        reason: "076 depends_on_landed 050, whose US3 last changed align.rs (6b70a4a2)"
      - path: crates/finder/README.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: concurrent
        reason: "US2 edits 142-146 and after 1306; US4 181-185 and 1568-1585"
      - path: crates/finder/README.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US3
        disposition: concurrent
        reason: "US3 edits the row at 492; US4 181-185 and 1568-1585"
      - path: crates/finder/tests/console/main.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: concurrent
        reason: "one mod line each in sorted places far apart: imaging_align_trail after line 27, imaging_solve_log after line 60"
    open_questions: []
  US5:
    tests:
      - path: crates/scope-node/tests/firmware_note.rs
        status: new
        disposition: add
        assertion: "emulator firmware [2, 9, 0x99]: firmware 2.09 (board 0x99), no warning, notes exactly the 2.09 note, journal exactly mount info: and that note"
        decision: "spec.md:US5-S1"
      - path: crates/scope-node/tests/firmware_note.rs
        status: new
        disposition: add
        assertion: "firmware [3, 38, 0x90]: warnings exactly the 3.39 warning, no note, journal exactly mount warning: and that warning"
        decision: "spec.md:US5-S2"
      - path: crates/scope-node/tests/firmware_note.rs
        status: new
        disposition: add
        assertion: "firmware [2, 8, 0x99]: warnings exactly the 3.39 warning, no note"
        decision: "spec.md:US5-S3"
      - path: crates/scope-node/tests/firmware_note.rs
        status: new
        disposition: add
        assertion: "default firmware [3, 40, 0x90]: warnings, notes and journal lines empty"
        decision: "spec.md:US5-S4"
      - path: crates/scope-node/tests/firmware_note.rs
        status: new
        disposition: add
        assertion: "scope-node README holds mount info: <text> and the 2.09 note's journal line"
        decision: "spec.md:US5-S5"
    preserved_behavior:
      - "firmware below 3.39 other than 2.09 still warns (014): skywatcher.rs echo_fragmentation_and_old_firmware (3.38) and the default's empty warnings pass unchanged"
      - "073's stop on every connect before the board is offered: mount_faults.rs and mount_reset.rs pass unchanged"
    checks:
      development:
        - "cargo nextest run -p scope-node --test firmware_note --test skywatcher --test mount_faults --test mount_reset"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-node/src/mount/skywatcher/protocol.rs
      - crates/scope-node/src/mount/skywatcher/mount_link.rs
      - crates/scope-node/README.md
      - crates/scope-node/tests/firmware_note.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/src/mount/skywatcher/protocol.rs
        other_spec: 039-mount-replies-in-step
        other_story: US2
        disposition: merge_order
        reason: "076 depends_on_landed 039, whose US2 last changed protocol.rs (33357d94)"
      - path: crates/scope-node/src/mount/skywatcher/mount_link.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US4
        disposition: merge_order
        reason: "076 depends_on_landed 073, whose US4 last changed mount_link.rs (852ca657)"
      - path: crates/scope-node/README.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US1
        disposition: concurrent
        reason: "US1 adds a paragraph after the exposure cap (156-163); US5 edits the warnings line at 262"
    open_questions: []
```
