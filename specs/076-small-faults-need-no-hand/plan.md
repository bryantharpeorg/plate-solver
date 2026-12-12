# Implementation Plan: Small Faults Need No Hand

**Branch**: `076-small-faults-need-no-hand` | **Date**: 2026-12-09 | **Spec**: `spec.md`

## Summary

Five separate fixes from the field night of 2026-12-07, one story each, none using another's
code:

1. **US1** (N4, N7): the scope node reads each finder camera frame's background (the median
   of its 8-bit samples); a frame at 192 or more is washed out, and automatic control halves
   the gain (then the exposure); under 192 it takes today's step but raises nothing from 128
   and at most 1.1 times a frame over 32. It keeps no state. `Controller::next` is untouched;
   a new `Controller::next_guarded` wraps its step, and the node journals each halving.
2. **US2** (N12): each ASTAP solve first removes the frame's `<id>.solve.log`, and writes one
   (its program's standard output, error output and `.ini`) when it fails after the program
   started; the solve's view and sidecar name it as `log`, and MCP `solve_imaging_frame`'s
   failure carries the whole log up to 8 KB.
3. **US3** (N8): Stop's reply always carries `acknowledged`, true or false; the descriptions
   and the README say what both mean.
4. **US4** (N14): an asked alignment exposure longer than the trail limit (8.8″ of the sky's
   drift with Track off, at the finder camera's latest declination) is shortened to it, with
   `asked_ms` and a `warning`; the 500 ms default is under the limit everywhere and stays.
5. **US5** (R5): motor firmware 2.09 draws a note, journalled `mount info: ...`, instead of
   the 3.39 warning; the README and `docs/hardware.md` say so.

## Technical Context

- **Language**: Rust (axum, tonic), `crates/finder` and `crates/scope-node`. No page code.
- **Gates** (`ergane.yaml` at a228e0c1): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D
  warnings" cargo doc --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D
  warnings" cargo doc -p finder --no-deps`; `test` = the page's `npm ci` and build, `cargo
  nextest run --workspace --all-targets --all-features --locked`, `cargo test --workspace
  --locked --doc`, then the page's typecheck, `format:check`, `npm test` and `CI=1 npm run
  e2e`. nextest runs each test in its own process.
- **Storage**: one new file kind, `<id>.solve.log` beside an imaging frame (US2), kept until a
  later solve of that frame or until removed by hand. Nothing else.
- **Constraints**: no crate added; `Cargo.toml`, `Cargo.lock` and `proto/` unchanged; no MCP
  tool's arguments change; only the `stop` and `stop_all` descriptions change (US3); nothing
  under `crates/finder/web/dist` is committed (#525).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. US1 changes only which exposure and gain the node asks for; the star detector and the finder camera's solver read the frames as before. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Three owner approvals edit landed tests, each keeping its check: 15 places in 7 tests (the acknowledged reply is now explicit), one `log: None` in a test helper (compile only), and one healthy setup (the stop test points at the celestial pole); no check is dropped. |
| III. Tests first, independent expectations | Oracles: the field night's numbers, the spec's literal values (192, 128, 32, 1.1, 8.8″, 15.041″ a second, 8192 bytes), the stub program's and the test solvers' own replies, arithmetic on the declination, the emulator's firmware and README and docs text. No expected value is read from the code under test. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, from local sources only: an auto-exposure controller with a saturation guard (`reference-solutions/` holds cedar-detect, cedar-solve and their docs: detection and solving only; `~/.cargo/registry` has no camera-control crate), a median or histogram crate (`Cargo.lock` has none in use; a 256-bin count over 8-bit samples is a dozen lines), and a log-capture crate (`log` 0.4 and `tracing` 0.1 are only other crates' dependencies). ASTAP's own `-log` option was not used: no local copy of ASTAP's documents confirms it, and the adapter already captures every stream (Unsure: `astap_cli -h` on the scope node's computer may show a `-log` option that writes ASTAP's own solver log, worth using in place of the three streams later). Taken: none. |

## Project Structure

```text
crates/scope-node/src/exposure.rs                 US1  WASHED_OUT, BRIGHT, DIM, SLOW_STEP, background, Reading, next_guarded, washed_line
crates/scope-node/src/service.rs                  US1  the frame loop reads the background, asks next_guarded, journals the line
crates/scope-node/README.md                       US1, US5
crates/scope-node/tests/auto_washout.rs           US1  new
crates/finder/src/imaging/astap.rs                US2  the log beside the frame
crates/finder/src/imaging/solving.rs              US2  `log` in the view and the sidecar
crates/finder/src/nudge.rs                        US2  owner approval 2: `log: None` in the test helper `solve`
crates/finder/src/mcp/tools.rs                    US2 (solve_imaging_frame), US3 (stop, stop_all)
crates/finder/README.md                           US2, US3, US4
crates/finder/tests/console/main.rs               US2, US4  one `mod` line each
crates/finder/tests/console/imaging_solve_log.rs  US2  new
crates/finder/src/api.rs                          US3  the reply and the module paragraph
crates/finder/src/lib.rs                          US3  the module paragraph
crates/finder/tests/motion/stop/reply.rs          US3  new, with `mod reply;` in stop/mod.rs
crates/finder/tests/{motion/stop,mcp,console}/... US3  owner approval 1's 15 places
crates/finder/src/imaging/align.rs                US4  trail_arcsec, trail_limit_ms, the shortened ask, asked_ms, the warning
crates/finder/tests/console/imaging_align_trail.rs US4 new
crates/finder/tests/console/imaging_align_stop.rs US4  owner approval 3: the stop test points at the pole
crates/scope-node/src/mount/skywatcher/protocol.rs   US5  notes and journal lines
crates/scope-node/src/mount/skywatcher/mount_link.rs US5  journals BoardReport::journal
crates/scope-node/tests/firmware_note.rs          US5  new
docs/hardware.md                                  US5  the 3.39 line names the 2.09 note
```

## Interfaces

### The washed-out frame (US1)

In `crates/scope-node/src/exposure.rs`, beside `Controller` (whose `new` and `next` stay
exactly as they are, `crates/scope-node/src/exposure.rs:10-43`):

```rust
/// 192 of 255: a frame whose background is this or more is washed out.
pub const WASHED_OUT: u8 = 192;
/// 128 of 255: at this background or more, automatic control raises nothing.
pub const BRIGHT: u8 = 128;
/// 32 of 255: over this background, a raise is at most `SLOW_STEP` a frame.
pub const DIM: u8 = 32;
/// The most one frame may raise a control by while the background is over `DIM`.
pub const SLOW_STEP: f64 = 1.1;
/// The median of the samples: the least value at or under which at least half lie.
pub fn background(pixels: &[u8]) -> u8;
/// One frame as automatic control reads it.
pub struct Reading { pub exposure_ms: f64, pub gain: f64, pub stars: usize, pub background: u8 }
impl Controller {
    /// Today's step, guarded by the frame's background (FR-002 to FR-004).
    pub fn next_guarded(&self, reading: &Reading, settings: &Settings) -> (f64, f64);
}
/// The journal line for a washed-out frame that moved a control (FR-005), else `None`.
pub fn washed_line(reading: &Reading, answer: (f64, f64)) -> Option<String>;
```

`next_guarded`: start from `(e0, g0)`, the settings' fixed values or the reading's (as
`Controller::next` does at `crates/scope-node/src/exposure.rs:24-25`). If `reading.background
>= WASHED_OUT`: when the gain is automatic and `g0` is above `gain_min`, answer `(e0, (g0 /
2).max(gain_min))`; otherwise, when the exposure is automatic and `e0` above `exposure_min`,
answer `((e0 / 2).max(exposure_min), g0)`; otherwise `(e0, g0)`. Else take `(e1, g1) =
self.next(reading.exposure_ms, reading.gain, reading.stars, settings)` and hold each raise:
for each of `(e0, e1)` and `(g0, g1)`, an answer at or under the start is kept; a raise is
kept at the start when the background is `BRIGHT` or more, held to `start × SLOW_STEP` when
it is over `DIM`, and kept as asked at `DIM` or under. A fixed control's answer equals its
start, so it is never moved. Nothing is stored. `washed_line`: when the background is
washed out and the answer's gain is under the reading's, `finder camera washed out: gain
<before> -> <after>`; else when the answer's exposure is under the reading's, `finder camera
washed out: exposure <before> ms -> <after> ms`; else `None`; each value as `(v * 10.0).round()
/ 10.0` printed with `{}` (`100`, `50`, `12.5`).

In `crates/scope-node/src/service.rs`'s `run` (`crates/scope-node/src/service.rs:282-363`), in
place of `crates/scope-node/src/service.rs:331-336`: build `let reading = Reading {
exposure_ms: frame.exposure_ms, gain: frame.gain, stars: captured.centroids.len(),
background: exposure::background(&frame.pixels) };`, set `let answer =
controller.next_guarded(&reading, &settings);`, print `washed_line(&reading, answer)` with
`eprintln!` when it is `Some`, and set `actual = Some(answer)`. The background is read before
`frame.pixels` moves to `answer_raw`. Nothing else in the loop changes.

### The solve log (US2)

In `crates/finder/src/imaging/astap.rs`:
- `call` notes whether the child was spawned; `run` (`crates/finder/src/imaging/astap.rs:178-192`)
  reads `stdout.txt`, `stderr.txt` and `frame.ini` from the folder, whatever `call` answered,
  before `remove_dir_all`, and hands them back with the answer.
- `solve` (`impl ImagingSolver for AstapSolver`): first remove the log beside the frame
  (`frame.path.with_extension("solve.log")`) if it exists, whatever follows; then, when the
  answer is an error and the child was spawned, write the log there: the lines `standard
  output:`, the text or `(none)`, `error output:`, the text or `(none)`, `frame.ini:`, the
  text or `(none)`, each text ending in a newline. A solve that solves, or an error before
  the spawn (the frame unreadable, the work folder unwritable, the program missing), writes
  none. A failed remove or write is printed to standard error and changes no answer.
  `measure` keeps no log.

In `crates/finder/src/imaging/solving.rs`:
- `SolveView` gains `log: Option<String>` (skipped when `None`), placed after `file`. The one
  other struct literal of `SolveView`, `crates/finder/src/nudge.rs:412-431` in nudge.rs's test
  module, gains `log: None,` (owner approval 2); `crates/finder/src/imaging/solving.rs:587`
  and `crates/finder/src/imaging/solving.rs:855` are this file's own.
- `solve_frame` (`crates/finder/src/imaging/solving.rs:220-246`): after the solver answers an
  error, if `<frame path without .fits>.solve.log` exists, `log` is its path relative to the
  imaging folder (the sidecar's own name with `.solve.json` replaced, built as `sidecar_name`
  builds it); `sidecar_bytes` adds `"log"` to a failed sidecar when there is one; `Ended`
  carries it and `ended_view` (`crates/finder/src/imaging/solving.rs:854`) copies it.
- Nothing else reads or removes the file: not the alignment where it removes its earlier
  frames (`crates/finder/src/imaging/align.rs:509`), not the run where it removes a sub
  (`crates/finder/src/imaging/run/console.rs:837`).

In `crates/finder/src/mcp/tools.rs`'s `solve_imaging_frame`
(`crates/finder/src/mcp/tools.rs:1224-1253`): a failure with `solve.log` answers the error
words, `\nthe imaging solver's log: <log>\n` and the log read from the imaging folder
(`imaging.root`): whole when it is 8192 bytes or less, else its first 8192 bytes cut back to
the last `\n` within them, then `the imaging solver's log is cut at 8192 bytes`; with no
`log`, or a log that cannot be read, the error words alone. The tool's description stays word for word (`crates/finder/tests/mcp/imaging_solve.rs:209`
pins it).

### Stop's reply (US3)

`crates/finder/src/api.rs:1521-1525`: `json!({"stopped": true, "acknowledged": acknowledged})`.
The module paragraphs (`crates/finder/src/api.rs:35-44`, `crates/finder/src/lib.rs:25-34`), the
two descriptions (`crates/finder/src/mcp/tools.rs:881`, `crates/finder/src/mcp/tools.rs:891`)
and the README row (`crates/finder/README.md:491`) give both replies. The descriptions read:
"... A reply with acknowledged: true means the scope node answered, or that there is no scope
link; acknowledged: false means the scope node did not answer and the mount may still be
moving; call it again."

### The trail limit (US4)

In `crates/finder/src/imaging/align.rs`:

```rust
/// The sky's drift at the celestial equator with Track off, arcseconds a second.
pub const SIDEREAL_ARCSEC_PER_S: f64 = 15.041;
/// The longest trail an alignment frame may have, in arcseconds of sky: 16 sensor pixels at
/// the 0.547″ a pixel it was measured on.
pub const TRAIL_LIMIT_ARCSEC: f64 = 8.8;
pub fn trail_arcsec(exposure_ms: f64, dec_deg: f64) -> f64;
pub fn trail_limit_ms(dec_deg: f64) -> f64;
```

`trail_limit_ms` is `TRAIL_LIMIT_ARCSEC / (SIDEREAL_ARCSEC_PER_S × cos dec) × 1000`, a very
large number near a pole (at 90° the cosine is about 6e-17, not 0). `align_start`
(`crates/finder/src/imaging/align.rs:196-281`), under the lock it already holds and after the
range check (`crates/finder/src/imaging/align.rs:239-250`), whose refusal comes first as today:
the declination of `held.relation.fixes().last()`'s centre (`fix.frame.center.to_radec()`;
the start is refused without a live solve, `crates/finder/src/imaging/align.rs:221-228`), and
the limit `trail_limit_ms(dec).floor()`. An exposure over the limit is replaced by the limit,
and `AlignView`'s new `asked_ms: Option<f64>` and `warning: Option<String>` (both skipped when
`None`) are set once at the start and kept for that run's view; `exposure_ms` is the exposure
used. The warning's trail is `trail_arcsec(asked, dec)` printed `{:.1}`. The default
(`ALIGN_EXPOSURE_MS`, 500) is under 585 ms, the limit at the equator, so `{}` never changes.
`AlignView`'s one struct literal is this file's (`crates/finder/src/imaging/align.rs:255`). The
MCP `set_finder_alignment` answers `{"align": view.align}`
(`crates/finder/src/mcp/tools.rs:1362`), so the warning reaches an MCP caller with no change
there.

### The firmware note (US5)

In `crates/scope-node/src/mount/skywatcher/protocol.rs`: `BoardReport` (`crates/scope-node/src/mount/skywatcher/protocol.rs:97-102`)
gains `pub notes: Vec<String>` and `pub fn journal(&self) -> Vec<String>` (`mount warning:
<w>` for each warning, then `mount info: <n>` for each note). At
`crates/scope-node/src/mount/skywatcher/protocol.rs:464-469`: firmware `(2, 9)` pushes the
note `motor firmware 2.09 is the newest firmware Sky-Watcher lists for Skyliner GoTo
Dobsonian boards` and no warning; every other firmware below 3.39 pushes the warning as today. In
`crates/scope-node/src/mount/skywatcher/mount_link.rs:224-226`: `for line in report.journal() {
eprintln!("{line}"); }` in place of the warning loop; 073's stop on connect above it
(`crates/scope-node/src/mount/skywatcher/mount_link.rs:211-217`) stays as it is.
`docs/hardware.md:153`'s line on the 3.39 warning adds that 2.09 draws a note instead, with
the text of US5-S5. `BoardReport`'s one struct literal is this file's
(`crates/scope-node/src/mount/skywatcher/protocol.rs:487`).

## What was read and measured, and what was not run

Read at a228e0c1: every file cited. Measured: the field night's finder camera previews
(`N7-finder-white-1092.jpg`, every pixel 255; `N7-finder-gain50-1178.jpg`, 10th to 90th
percentile 40 to 42; read with Pillow on the field folder's copies) and the star counts it
logged at gain 80, from which spec.md's Clarifications model where D1's rule (a) settles
(a model of the background against gain, not a measurement at each gain); the trail
arithmetic (27.44″, 50.1 px at 2 s and 0.5474″ a pixel; the limit 641.4 ms at 24.195°, 585.1
ms at 0°, 603.6 ms at the alignment rig's 14.25°, 231 s at the rig's pole, 89.855°, from the
simulator's IAU 1976 precession over the rig's 0.2604 centuries); the simulator's catalogue
(tetra3's `default_database.npz` star table: 42,212 stars, the faintest magnitude 8.02, read
with numpy); and the serde_json entry in `Cargo.lock`. **Not run**: nothing was built or
tested (no probe build, the owner 2026-12-04). Resting on reading only:

1. Every "passes unchanged" in § Shapes, the simulator's automatic-control tests among them
   (arithmetic on the render's background and the catalogue's faintest star, not a run).
2. That ASTAP prints its star counts and warnings on its standard output (the field night's
   rerun printed them on its console; the log keeps both streams either way). Unsure:
   `astap_cli -h` on the scope node's computer may show a `-log` option that writes ASTAP's
   own solver log, worth using in place of the three streams later.
3. That the stop rig's gate answers by default and `Mode::Pass` keeps it so
   (`crates/finder/tests/support/stop.rs:149-166`).
4. That the journal lines US1 and US5 add are printed: no test captures the scope node's
   stderr (for US5 the emulator is not a device the binary can open); each line is the one
   `washed_line` or `BoardReport::journal` answers, and the loop or `mount_link.rs` prints it.
5. That serde_json writes sorted keys: `Cargo.lock`'s serde_json depends on no `indexmap`, so
   its `preserve_order` feature is off.
6. That the alignment rig finds a live solve at the celestial pole (owner approval 3, US4-S5):
   a 12° field there holds Polaris and about 30 catalogue stars to magnitude 6.75, as other
   fields do.

## Shapes that existing tests pin

- **`Controller::next`** is pinned by its three in-crate tests
  (`crates/scope-node/src/exposure.rs:60-114`); US1 leaves it as it is, so they pass unchanged.
- **Automatic control on dark frames**: `crates/scope-node/tests/indi_finder_node.rs:469-491`
  (S8, gain 1, 4, 16, 64, 100 on `flat(7)`) and :493 on (S9): background 7, never over 32, so
  `next_guarded` answers today's step and they pass unchanged. The synthetic camera
  (`crates/scope-node/src/synthetic.rs:57`) draws background 8 at every gain, so
  `health.rs`, `raw_frame.rs`, `mount_start.rs` and `imaging_service.rs` pass unchanged too.
- **The simulator's automatic control** (`crates/simulator/tests/node.rs:267-288`,
  `crates/simulator/tests/node.rs:321-340`, at most 6 frames to the 25 to 40 band): the
  render's background is 8 × exposure × gain / 200 levels
  (`crates/simulator/src/render.rs:90-94`) and it draws only stars down to magnitude 6.75 +
  2.5 × log10(exposure × gain / 200) (`crates/simulator/src/render.rs:20-23`,
  `crates/simulator/src/render.rs:34-41`). Every rig's catalogue is tetra3's default database,
  whose faintest star is magnitude 8.02, reached at exposure × gain 644, background 25.8: no
  star is added above that. So a climb finds all its stars by background 32, where
  `next_guarded` answers today's step; a frame over 32 already holds every star, so holding
  or slowing its raise cannot delay the band. A field with 25 to 40 stars settles as today;
  one with more lowers as today (falls are never held). The third test fixes 200 ms and gain
  4 (background 32), never moved. Dark-sky tests (`crates/simulator/tests/dark_sky_exposure.rs`)
  clip their background at 0.
- **The finder console rigs on the simulated node** (`crates/finder/tests/console/imaging_align.rs:62`,
  `crates/finder/tests/console/imaging_solve.rs:94` and every other `SimNode` rig with
  automatic settings; default 12° optics, a 500 ms frame interval, gain 1 to 16): at 500 ms
  the background is 20 × gain, so 32 at gain 1.6, 128 at 6.4, 192 at 9.6. A 12° field holds
  about 110 catalogue stars on average (42,212 over the sky's 41,253 square degrees, times the
  field's 108), so these rigs reach the band under gain 1.6 and settle as today. A rig whose
  field held fewer than 25 stars would now hold between gain 6.4 and 7.04 (background 128 to
  141) with all its stars, where today it climbs to 16 and the frame clips at 255. The rigs
  read here wait for a live solve (`ready`, bounded at 120 s), and the narrow-field database
  tests fix 200 ms and gain 1 (`crates/finder/tests/console/databases/field.rs:32`), so
  automatic control never runs there.
- **The ASTAP adapter's tests** (`crates/finder/tests/console/imaging_astap.rs`): every failure
  asserts the work folder empty (`crates/finder/tests/console/imaging_astap.rs:268-271`); the
  log goes beside the frame in the scratch folder, never in `work`, and no test lists the
  scratch folder. The timeout test (:634) now also leaves `frame.solve.log` in its scratch.
- **The solve view's keys** (`crates/finder/tests/console/imaging_solve.rs:342`,
  `crates/finder/tests/console/imaging_solve.rs:377`, `crates/finder/tests/mcp/imaging_solve.rs:278`):
  the simulated solver and the five-errors solver write no log, so `log` never appears and the
  MCP failure stays the error words alone. `crates/finder/tests/console/imaging_align_stop.rs:52-57`
  counts exactly 2 files in `frames/` (the last frame and its sidecar): the simulated solver
  writes no log, so it passes unchanged.
- **`SolveView`'s struct literals**: `crates/finder/src/nudge.rs:412-431` (nudge.rs's test
  helper `solve`) names every field, so it gains `log: None` (owner approval 2); the other two
  are in `solving.rs`, US2's own file. `AlignView`
  (`crates/finder/src/imaging/align.rs:255`) and `BoardReport`
  (`crates/scope-node/src/mount/skywatcher/protocol.rs:487`) are built only in their own files,
  and no test builds either.
- **The alignment's view** (`crates/finder/tests/console/imaging_align.rs:216-220`, an exact
  object): `{}` takes 500 ms, under the limit at every declination (585 ms at the equator),
  so no key is added and it passes unchanged.
- **Alignment asks over the limit** (the rig's declination is about 14.25°, its limit 603.6
  ms): `crates/finder/tests/console/imaging_align_aim.rs:25` and :49 ask 1000 ms and now
  expose about 603 ms; `start` (`crates/finder/tests/console/imaging_align.rs:158-163`) checks
  only the 200 and `running`, and neither test reads the exposure, so both pass unchanged.
  `crates/finder/tests/console/setup_switch.rs:189-193` asks 30000 ms and needs only that the
  alignment is running when the kind switches, and 075's
  `crates/finder/tests/console/setup_set_aside.rs:399-404` the same ask, that it holds the
  imaging camera when a redo is asked: it runs until stopped, frame after frame, so both pass
  unchanged.
  `crates/finder/tests/console/imaging_align_stop.rs:74-93` asks 60000 ms to prove Stop aborts
  rather than waits: owner approval 3 points it at the celestial pole, where the limit is
  about 231 s. `crates/finder/tests/console/imaging_align.rs:383`'s 1e9 is refused by the
  range check first, as today, and `crates/finder/tests/mcp/imaging_align.rs:134` is a
  refusal of `on: false` with an exposure, unchanged. Every other start asks `{}`.
- **The Stop description test** (`crates/finder/tests/motion/stop/retry.rs:316-323`) reads
  `acknowledged: false` and `may still be moving`, both kept.
- **The page**: `crates/finder/web/src/components/StopButton.tsx:47` reads `reply.acknowledged !== false`, unchanged by an
  explicit `true`.
- **Literal lists**: the layout test pins `tests/support/`'s file list and the binaries'
  `main.rs` shape (`crates/finder/tests/layout/main.rs:102-161`); US2 and US4 add a file to
  `console/` and US3 to `motion/stop/`, none to `support/`. `crates/finder/tests/mcp/setup_tools.rs:131` pins
  `get_overrides`' description, which no story changes. In the scope node's README, 073's
  `stops both axes on every connect` (`crates/scope-node/tests/mount_faults.rs:192-200`) is two
  lines after US5's line, and § Bright stars' phrases
  (`crates/scope-node/tests/saturated_readme.rs:10-36`) are in the section US1 names without
  editing; both are kept.

## Where 076 meets 073, 074 and 075

All three have landed on `main` at a228e0c1: 073 in full; 074 without its US3 (dropped:
Track keeps 015's pace) and its US4 (deferred to a later spec); 075 in full, its
`state: landed` attestation in a seat PR. The files this spec writes that they wrote:

| File | 076 | 073 | 074 | 075 |
|---|---|---|---|---|
| `crates/finder/README.md` | US2, US3, US4 | US1-US3 | US1, US2, US5, US6 | US1-US5 |
| `crates/finder/src/mcp/tools.rs` | US2, US3 | | US2 | US3, US4 |
| `crates/finder/src/api.rs` | US3 | US1, US5 | US6 | |
| `crates/finder/src/imaging/solving.rs` | US2 | | | US5 |
| `crates/finder/tests/console/main.rs` | US2, US4 | US5 | | US1-US5 |
| `crates/scope-node/README.md` | US1, US5 | US4 | | |
| `crates/scope-node/src/mount/skywatcher/mount_link.rs` | US5 | US4 | | |

074's and 075's changes to the files this spec shares are in different functions and
paragraphs from this spec's, and so are 073's but for one block of `mount_link.rs`, as `main`
holds them:

- **`crates/finder/README.md`**: 074 wrote `PUT /api/session`'s row
  (`crates/finder/README.md:455`), the API section's Track paragraphs after the table
  (`crates/finder/README.md:541-565`, `crates/finder/README.md:603-610`), § Centring from an
  imaging solve (`crates/finder/README.md:1070-1079`), § The measured aim point
  (`crates/finder/README.md:1418-1426`), the stack's view lines
  (`crates/finder/README.md:2129-2148`) and a field-test step
  (`crates/finder/README.md:2433-2436`); 075 the setup checklist's two MCP bullets
  (`crates/finder/README.md:249-250`), § Setup checklist (`crates/finder/README.md:775-784`),
  § The measured aim point (`crates/finder/README.md:1413-1416`) and § Focus
  (`crates/finder/README.md:1473-1600`); 073 the Track paragraphs
  (`crates/finder/README.md:581-602`) and lines far below (`crates/finder/README.md:2021-2033`,
  `crates/finder/README.md:2287-2316`). This spec's
  places are the `solve_imaging_frame` bullet (`crates/finder/README.md:142-146`), the
  alignment's MCP paragraph (`crates/finder/README.md:174-184`), the `POST /api/stop` row
  (`crates/finder/README.md:491`, 36 rows below 074's), the ASTAP paragraph's sidecar
  sentence (`crates/finder/README.md:1333-1336`) and § Finder alignment
  (`crates/finder/README.md:1613-1630`, after § Focus ends at 1602).
- **`crates/finder/src/mcp/tools.rs`**: 074 US2 added `dead_zone` to `SessionArguments`,
  `set_target` and `set_session` (`crates/finder/src/mcp/tools.rs:175-180`,
  `crates/finder/src/mcp/tools.rs:911-997`); 075 US3 and US4 added `stop` to
  `SetupStepArguments`, `ResetSetupArguments`, `set_setup_step` and `reset_setup`
  (`crates/finder/src/mcp/tools.rs:326-340`, `crates/finder/src/mcp/tools.rs:1700-1735`).
  This spec's are the `stop` and `stop_all` descriptions (`crates/finder/src/mcp/tools.rs:881`,
  `crates/finder/src/mcp/tools.rs:891`, above `get_session` and `set_target`) and
  `solve_imaging_frame` (`crates/finder/src/mcp/tools.rs:1224-1253`).
- **`crates/finder/src/api.rs`**: 073 US1 and 074 US6 wrote the module's session-reads
  paragraph (`crates/finder/src/api.rs:46-57`), and 073 US1 and US5 `AppState`'s builders;
  US3 edits the Stop sentences of the paragraph above it (`crates/finder/src/api.rs:35-44`)
  and `stop` (`crates/finder/src/api.rs:1507-1526`).
- **`crates/finder/src/imaging/solving.rs`**: 075 US5 changed `take_aim_reading` to hand the
  finder camera's scale on with a measured aim point (`crates/finder/src/imaging/solving.rs:443-444`);
  US2 edits `SolveView`, `solve_frame`, `sidecar_bytes`, `Ended` and `ended_view`.
- **`crates/finder/tests/console/main.rs`**: 075 added five `mod` lines (`focus_tile_once`,
  `imaging_focus_tonight`, `setup_finder_field`, `setup_optics`, `setup_set_aside`); US4's goes
  after `mod imaging_align_stop;` (line 28), US2's after `mod imaging_solve;` (line 62).
- **The scope node's README and `mount_link.rs`** (073 alone): 073 US4's stop on every connect
  is the paragraph after US5's warnings line (`crates/scope-node/README.md:264-268`) and the
  statement above its warning loop, in the same connect block
  (`crates/scope-node/src/mount/skywatcher/mount_link.rs:211-217`); US5 replaces only that
  line and that loop.

The merge-order entries name each file's last writer at a228e0c1 (§ Refinement Record).

Kept: 073's words and stops (the unanswered reply, the watchdog lines, the stop on every
connect before the warnings); 074 as landed (the alignment still runs only with Track off,
its solves reach the measured aim point through `note_solve` as before, and nothing here
reads Track's pace, dead zone or readout); 075's focus and setup rules (*I changed the
optics* and a redo that sets aside answer 409 while the finder alignment holds the imaging
camera unless `stop` is true, and then stop it,
`crates/finder/src/setup.rs:1210-1265`; the optics reset keeps the camera settings and
forgets the relation's imaging scale, after which a start is refused for an unknown field
height as today unless the console has `--focal-length-mm`,
`crates/finder/src/imaging/align.rs:218-220`; US4 reads only the latest live solve's
declination, never the scale); 039's mount replies (US5 touches the connect report, not the
codec); 062's setup checklist (`line_up` still runs the alignment); the GLOSSARY's terms
("finder camera", "imaging camera", "imaging solver", "scope node").

## Plan traps

1. **Size** (the 64 KiB line, 65,536 B; raw × 1.35, at Rust code edits × 2.2, a new test file
   × 1.05, README × 3.2, docs × 1.39, an edit of an existing test about 650 B a hunk):

   | Story | Code | README and docs | New test | Test edits | Raw | % of the line |
   |---|---|---|---|---|---|---|
   | US1 | 3.6 KB × 2.2 = 7.9 | 1.1 × 3.2 = 3.5 | 10.5 × 1.05 = 11.0 | 0 | 22.4 KB | 46 % |
   | US2 | 5.2 × 2.2 = 11.4 | 1.2 × 3.2 = 3.8 | 16.6 × 1.05 = 17.4 | 1 × 0.65 = 0.7 | 33.3 KB | 69 % |
   | US3 | 1.6 × 2.2 = 3.5 | 0.6 × 3.2 = 1.9 | 5.0 × 1.05 = 5.3 | 15 × 0.65 = 9.8 | 20.5 KB | 42 % |
   | US4 | 2.4 × 2.2 = 5.3 | 0.8 × 3.2 = 2.6 | 6.5 × 1.05 = 6.8 | 1 × 0.65 = 0.7 | 15.4 KB | 32 % |
   | US5 | 1.3 × 2.2 = 2.9 | 0.5 × 3.2 + 0.3 × 1.39 = 2.0 | 3.3 × 1.05 = 3.5 | 0 | 8.4 KB | 17 % |

2. **Compare with the start, not the reading.** `next_guarded` decides "a raise" against the
   settings' fixed value or else the reading's (`(e0, g0)`), never the reading alone: a frame
   taken at gain 50 under a just-set fixed gain 100 must answer 100 (US1-S5).
3. **The frame's pixels move.** `frame.pixels` goes to `answer_raw` at the end of the loop;
   read `background` where the controller is asked, before that.
4. **Sorted keys.** The acknowledged reply's bytes are `{"acknowledged":true,"stopped":true}`;
   tests that compare bytes use that form, tests that compare JSON use any order.
5. **The log before the sidecar.** `solve_frame` names `log` from the file beside the frame,
   so it looks after the solver answers and before it writes the sidecar. The ASTAP adapter
   removes the frame's log before anything else in `solve`, so an early error leaves none
   (US2-S4).
6. **A timed-out call returns early.** `call` returns `TimedOut` before it builds its answer
   (`crates/finder/src/imaging/astap.rs:261-267`); `run` reads the three files itself, so a
   time-out still keeps its log.
7. **One description is pinned.** `solve_imaging_frame`'s description is pinned word for word
   (`crates/finder/tests/mcp/imaging_solve.rs:209`): change its failure text, not its
   description. `stop`'s and `stop_all`'s are read for two phrases only (`crates/finder/tests/motion/stop/retry.rs:321-322`).
8. **README places** (concurrent stories): US2 the MCP bullet (`crates/finder/README.md:142-146`)
   and the ASTAP paragraph after `crates/finder/README.md:1333-1336`; US3 the row at
   `crates/finder/README.md:491`; US4 the MCP paragraph (`crates/finder/README.md:180-184`) and
   § Finder alignment (`crates/finder/README.md:1613-1630`). In the scope node's README, US1
   after `crates/scope-node/README.md:156-163` (its sentence on 052's white frame names
   § Bright stars, `crates/scope-node/README.md:214-215`, without editing it), US5 at
   `crates/scope-node/README.md:262` and `docs/hardware.md:153`.
   Landed tests find README anchors US4 edits beside: keep the line `The Tools page's finder
   alignment has two tools:`, its two bullets starting `` - `get_finder_alignment` `` and
   `` - `set_finder_alignment` `` (`crates/finder/tests/mcp/imaging_align.rs:194-208`) and the
   heading `## Finder alignment` before `## Focusing the finder camera`
   (`crates/finder/tests/mcp/finder_focus.rs:222-225`). US5 keeps the paragraph after its line
   (`The node stops both axes on every connect`, `crates/scope-node/tests/mount_faults.rs:192-200`).
9. **No page.** No story writes page code or `dist`; nothing draws, so no scenario checks night
   mode.
10. **Words.** "finder camera", "imaging camera", "imaging solver", "scope node" in every
    message and README line; never "finder" or "the Pi" alone.
11. **Each `concurrent_with` pair edits places far apart and adds no import the other touches**
    (spec.md § Work Graph). `console/main.rs`: US4's line after `mod imaging_align_stop;`, US2's
    after `mod imaging_solve;`.
12. **The pole is the healthy setup.** Owner approval 3 and US4-S5 push the alignment rig to
    altitude 40°, azimuth 0° (its site's latitude) before `ready`; the simulator precesses, so
    the finder camera's solve there reads about 89.855° and the limit about 231 s. Do not move
    the shared `rig`'s own pointing (`crates/finder/tests/console/imaging_align.rs:56`): every
    other alignment test keeps it.
13. **Approval 2 is compile-only.** `log: None,` after `file: None,` in nudge.rs's test helper,
    and nothing else in nudge.rs.

## Risks

- **A camera whose gain is steep** (the field night's finder camera went from a median of
  about 41 at gain 50 to every sample 255 at 100) can show one white frame when a climb starts
  at background 32 or under, since today's step (up to 4 times) applies there; the next frame
  halves it (D1, spec.md Clarifications).
- **A slower climb over background 32** (1.1 times a frame) on a real sky: 4 to 6 frames from
  gain 50 to the hold on the field night's camera. On the desk nothing changes: the
  simulator's catalogue is complete by background 25.8 (§ Shapes).
- **Ergo beside Sol on shared files.** US4 (Ergo) builds beside US2 and US3 (Sol) on the
  finder README and beside US2 on `console/main.rs`, and US5 (Ergo) beside US1 (Sol) on the
  scope node's README. The places are far apart (trap 8); a collision costs a rebuild
  (§ Builders names the exception).
- **Cites move again** if another spec lands in the shared files before this one builds; the
  seat re-reads them at the flip (§ Where 076 meets).

## Builders

Scored on the five factors (the owner, 2026-12-05):

| Story | Size | Track/run state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Tier | Builder |
|---|---|---|---|---|---|---|---|
| US1 | 46 % | the finder camera's control law on the node's frame loop (no state, but every frame passes through it) | 0 | scope-node README with US5 | no (`exposure.rs` from 013) | Sol only | Sol |
| US2 | 69 % | the solver adapter's files, the solve view and sidecar, an MCP answer | 1 place (approval 2, compile only) | tools.rs and README with US3, README and console/main.rs with US4 | no | either | Sol (the Ergo cap) |
| US3 | 42 % | the Stop reply (a safety path, two lines) | 15 places, 7 files | tools.rs and README with US2, README with US4 | no | either | Sol (the Ergo cap) |
| US4 | 32 % | a small formula, an ask shortened to it, two view keys | 1 place (approval 3, one line) | README and console/main.rs with US2, README with US3 | no (`align.rs` from 050) | Ergo | Ergo |
| US5 | 17 % | words on a connect | 0 | scope-node README with US1 | `mount_link.rs` (073) | Ergo | Ergo |

The Sol-only list, for the owner: **US1** (the control law that keeps the finder camera
solving at night: a wrong rule blinds the console). All five stories are ready at once, so at
most two may be Ergo: US4 and US5, the smallest. US2 and US3 are either and build on Sol, US2
(the larger) first. Sol builds US1, then US2 while US1 tests and queues, then US3; Ergo builds
US4 and US5 at the start.

**An exception for the owner's OK.** The 12-05 routing rule keeps an Ergo story from building
beside one that writes the same files. Here US4 (Ergo) builds beside US2 and US3 (Sol) on
`crates/finder/README.md` and beside US2 on `crates/finder/tests/console/main.rs`, and US5
(Ergo) beside US1 (Sol) on `crates/scope-node/README.md`. The hunks are 30 to 1,000 lines
apart and add no import (traps 8 and 11), so a git conflict is unlikely, and an edge to keep
them apart would serialise five independent fixes for less than it saves. The flip ask carries
this exception; without it, US4 waits for US2 and US3 and US5 for US1 (edges with nothing
carried). **Owner's answer (2026-12-12): allowed.**

## Prerequisites before this spec is flipped to `ready`

1. 074 and 075 have landed on `main`, and the seat has re-anchored on them (§ Where 076
   meets): met on 2026-12-12 at a228e0c1; 075's `state: landed` attestation is seat PR #592.
2. The owner answers D1 to D5 (spec.md § Owner decisions) and the Sol-only list: met
   (2026-12-12, as recommended; the Sol-only list is US1).
3. Cynical review round 1, folded: met (2026-12-10, the seat's decisions on its 13 findings
   and 3 lens-C notes).

## Refinement Record

Drafted on 2026-12-09 by the plate-solver operator seat's spec agent, cynical review round 1
folded on 2026-12-10, and re-anchored on 2026-12-12 against `main` at a228e0c1, where 074 and
075 have landed; nothing built or run (§ What was read). Writes come from the task text. Each story
that first writes an existing file, in this file's story order, names the landed spec story
that last wrote it on `main` (`merge_order`; every such spec is in `depends_on_landed`).
Stories that build side by side and write one file name each earlier one with `disposition:
concurrent`, matching spec.md § Work Graph's `concurrent_with`. `docs/hardware.md` (US5) has
no spec writer on `main` (only the docs PRs #360, #371 and #441), so it has no entry. Every
choice the record rests on is an owner decision or approval in spec.md, open until the flip.

```yaml
version: 1
reviewed_revision: a228e0c1
stories:
  US1:
    tests:
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "automatic, frame at 1000 ms gain 100, 0 stars, background 255: answers 1000 ms and gain 50"
        decision: "spec.md:US1-S1"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "automatic, frame at 1000 ms gain 50, 0 stars, background 41: answers 1000 ms and gain 55 within 1e-9 (today's step answers 100)"
        decision: "spec.md:US1-S2"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "automatic, frames at 1000 ms gain 25, 0 stars, backgrounds 32, 33, 127, 128, 191, 192: gains 100, 27.5, 27.5, 25, 25, 12.5 at 1000 ms"
        decision: "spec.md:US1-S3"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "gain fixed 100, exposure automatic, frame at 1000 ms gain 100, background 255: answers 500 ms gain 100"
        decision: "spec.md:US1-S4"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "exposure fixed 1000 and gain fixed 100, frames taken at 1000 ms gain 50, backgrounds 41, 150 and 255: each answers 1000 ms gain 100"
        decision: "spec.md:US1-S5"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "automatic, frame at 1000 ms and gain 1 (the least), background 255: answers 500 ms gain 1"
        decision: "spec.md:US1-S6"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "automatic, frame at 1000 ms gain 40 with 30 stars and background 200: answers 1000 ms gain 20"
        decision: "spec.md:US1-S7"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "automatic, frames at 1000 ms gain 50 with 60 stars, backgrounds 100 and 150: each 1000 ms and gain within 1e-9 of 50 x 0.5^0.7"
        decision: "spec.md:US1-S8"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "background of 64 x 48 frames with 1844, 1536 and 1535 samples 10 and the rest 255: 10, 10 and 255"
        decision: "spec.md:US1-S9"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "node rig, fake samples 255, 255, then 41: four star frames at 1000/100, 1000/50, 1000/25, 1000/27.5, none with a centroid"
        decision: "spec.md:US1-S10"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "washed_line: gain 100 -> 50 line; none when nothing moved; exposure 1000 ms -> 500 ms line; none at background 191"
        decision: "spec.md:US1-S11"
      - path: crates/scope-node/tests/auto_washout.rs
        status: new
        disposition: add
        assertion: "scope-node README holds the five texts of US1-S12 (192 washed out, 128, 1.1 over 32, the journal line, which counts saturated pixels)"
        decision: "spec.md:US1-S12"
    preserved_behavior:
      - "Controller::new and Controller::next unchanged: the three tests in crates/scope-node/src/exposure.rs:60-114 pass unchanged"
      - "dark frames climb as today: indi_finder_node.rs S8 (1, 4, 16, 64, 100 on flat(7)) and S9 pass unchanged; the synthetic camera's background 8 keeps health, raw_frame, mount_start and imaging_service unchanged"
      - "a fixed exposure or gain is never moved (013 FR-015): exposure.rs fixed_settings_are_never_moved passes unchanged"
      - "the simulator finds every catalogue star by background 25.8 (magnitude 8.02), under 32: simulator tests node.rs and dark_sky_exposure.rs and the finder rigs on SimNode pass unchanged (plan.md § Shapes)"
    checks:
      development:
        - "cargo nextest run -p scope-node --test auto_washout"
        - "cargo nextest run -p scope-node --lib --test indi_finder_node --test health --test raw_frame"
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
        assertion: "after S1, the missing program: Failed with words starting the imaging solver could not be started, and frame.solve.log no longer exists"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "solve rig, logging solver: failed solve.log frames/2026-01-16/000001.solve.log; that file holds 6 stars, 4 quads selected; the sidecar's log is the same path"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "after S5, a second frame solved: that solve and its sidecar have no log key"
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "MCP solve_imaging_frame with the logging solver: isError true; text holds the error words, the imaging solver's log: frames/2026-01-16/000001.solve.log and 6 stars, 4 quads selected in that order, and not cut at"
        decision: "spec.md:US2-S7"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "MCP solve_imaging_frame with the long logging solver (13,226 bytes): isError true; text holds the log line, 6 stars, 4 quads selected and the imaging solver's log is cut at 8192 bytes in that order; at most 8,600 bytes"
        decision: "spec.md:US2-S8"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "silent solver: the route's failed solve has no log key; MCP solve_imaging_frame on a second frame is isError with exactly the imaging solver found no solution"
        decision: "spec.md:US2-S9"
      - path: crates/finder/tests/console/imaging_solve_log.rs
        status: new
        disposition: add
        assertion: "finder README holds <id>.solve.log, until a later solve of that frame or until removed by hand, the imaging solver's log: and cut at 8192 bytes"
        decision: "spec.md:US2-S10"
      - path: crates/finder/src/nudge.rs
        status: existing
        disposition: replace
        assertion: "the test module's helper solve (405-432) gains log: None after file: None; every nudge test's solve and assertion unchanged (compile only)"
        decision: "spec.md:FR-008"
    preserved_behavior:
      - "the work folder is removed after every call (032 decision 18): imaging_astap.rs's failure and timeout tests pass unchanged"
      - "032 FR-011's sidecar keys and FR-012's failure words: imaging_solve.rs (the simulated and five-errors solvers keep no log) passes unchanged"
      - "solve_imaging_frame's description and its failure words without a log: mcp/imaging_solve.rs:209 and :278 pass unchanged"
      - "the alignment's stop test counts 2 files in frames/: imaging_align_stop.rs:52-57 passes unchanged (the simulated solver keeps no log)"
      - "nudge.rs's tests keep every assertion (owner approval 2 adds one field to a literal)"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_solve_log"
        - "cargo nextest run -p finder --test console imaging_astap imaging_solve imaging_align_stop"
        - "cargo nextest run -p finder --test mcp imaging_solve"
        - "cargo nextest run -p finder --lib nudge"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/astap.rs
      - crates/finder/src/imaging/solving.rs
      - crates/finder/src/nudge.rs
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
        other_spec: 075-focus-knows-tonights-optics
        other_story: US5
        disposition: merge_order
        reason: "076 depends_on_landed 075, whose US5 last changed solving.rs (a228e0c1): take_aim_reading, not the solve view"
      - path: crates/finder/src/nudge.rs
        other_spec: 058-preview-frames-save-nothing
        other_story: US2
        disposition: merge_order
        reason: "076 depends_on_landed 058, whose US2 last changed nudge.rs (a3759c2b); owner approval 2's one line in its test module"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US4
        disposition: merge_order
        reason: "076 depends_on_landed 075, whose US4 last changed mcp/tools.rs (b24b3b50): reset_setup, not 076's tools; 076's US3 writes it beside US2 (concurrent)"
      - path: crates/finder/README.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US5
        disposition: merge_order
        reason: "076 depends_on_landed 075, whose US5 last changed README.md (a228e0c1): § The measured aim point, not 076's places; 076's US3 and US4 write it beside US2 (concurrent)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US5
        disposition: merge_order
        reason: "076 depends_on_landed 075, whose US5 last changed tests/console/main.rs (a228e0c1); 076's US4 adds its own mod line beside US2 (concurrent)"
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
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US6
        disposition: merge_order
        reason: "076 depends_on_landed 074, whose US6 last changed api.rs (7a4d96cb): the session-reads paragraph, not the Stop lines or stop"
      - path: crates/finder/src/lib.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US11
        disposition: merge_order
        reason: "076 depends_on_landed 062, whose US11 is the last spec story to change lib.rs (35b93de6); the later #525 was no spec's"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: concurrent
        reason: "US2 edits solve_imaging_frame (1224-1253); US3 the stop and stop_all descriptions (881, 891); neither adds an import"
      - path: crates/finder/README.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: concurrent
        reason: "US2 edits the MCP bullet at 142-146 and the ASTAP paragraph after 1336; US3 the POST /api/stop row at 491"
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
        assertion: "trail_arcsec(2000, 24.195) 27.44 within 0.01; trail_limit_ms(24.195) 641.4 within 0.1; trail_limit_ms(0) 585.1 within 0.1; trail_limit_ms(90) over 1e9"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "alignment rig, start {}: 200, exposure_ms 500, no asked_ms and no warning key"
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "start {exposure_ms: 2000}: 200, running, exposure_ms a whole number within 1 of 8.8 / (15.041 cos dec) x 1000, asked_ms 2000, warning exactly asked 2000 ms, used <M> ms: in 2000 ms the stars trail about <T>″ with Track off, over the 8.8″ an alignment frame may trail"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "start {exposure_ms: 550}, read until frames 1: exposure_ms 550; neither align has asked_ms or warning"
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "rig pushed to the celestial pole (40, 0) before ready, start {exposure_ms: 60000}: 200, running, exposure_ms 60000, no asked_ms and no warning"
        decision: "spec.md:US4-S5"
      - path: crates/finder/tests/console/imaging_align_trail.rs
        status: new
        disposition: add
        assertion: "finder README holds 8.8″ of sky, asked_ms and shortens a longer ask to the limit"
        decision: "spec.md:US4-S6"
      - path: crates/finder/tests/console/imaging_align_stop.rs
        status: existing
        disposition: replace
        assertion: "stop_aborts_a_long_exposure_before_it_finishes gains rig.sim.push_to(40.0, 0.0) before ready (the celestial pole, limit about 231 s); its 60 s ask, 5 s bound and every check kept"
        decision: "spec.md:FR-016"
    preserved_behavior:
      - "050's view at the default: imaging_align.rs:216-220's exact align object passes unchanged (500 ms, under the limit everywhere)"
      - "050's refusals, lease, settings put back and Track-off rule: imaging_align.rs, imaging_align_centre.rs, mcp/imaging_align.rs and motion/imaging_align_track.rs pass unchanged"
      - "asks over the limit whose meaning does not need the exposure: imaging_align_aim.rs (1000 ms, now about 603 ms), setup_switch.rs and setup_set_aside.rs (30000 ms, running until stopped) pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_align setup_switch setup_set_aside"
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
      - crates/finder/tests/console/imaging_align_stop.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/align.rs
        other_spec: 050-tools-page-aligns-finder-camera
        other_story: US3
        disposition: merge_order
        reason: "076 depends_on_landed 050, whose US3 last changed align.rs (6b70a4a2)"
      - path: crates/finder/tests/console/imaging_align_stop.rs
        other_spec: 050-tools-page-aligns-finder-camera
        other_story: US3
        disposition: merge_order
        reason: "076 depends_on_landed 050, whose US3 last changed imaging_align_stop.rs (6b70a4a2); owner approval 3's one line"
      - path: crates/finder/README.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: concurrent
        reason: "US2 edits 142-146 and after 1336; US4 180-184 and 1613-1630"
      - path: crates/finder/README.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US3
        disposition: concurrent
        reason: "US3 edits the row at 491; US4 180-184 and 1613-1630"
      - path: crates/finder/tests/console/main.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: concurrent
        reason: "one mod line each in sorted places far apart: imaging_align_trail after line 28, imaging_solve_log after line 62"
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
        assertion: "scope-node README holds mount info: <text> and the 2.09 note's journal line; docs/hardware.md holds 2.09 is the newest firmware Sky-Watcher lists for Skyliner GoTo Dobsonian boards"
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
      - docs/hardware.md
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
