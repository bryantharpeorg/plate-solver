# Implementation Plan: An Imaging Plan Runs the Night

**Branch**: `077-imaging-plan-runs-the-night` | **Date**: 2026-12-14 | **Spec**: `spec.md`

## Summary

The console gains an **imaging plan**: a list of imaging targets for one night, each with a
share, that starts one imaging run at a time by one rule and ends the night with the telescope
rested. Eleven stories: the four that were over the size line split at review round 3's seams
(decision 9), each first half keeping its number and the second halves numbered US8 to US11.

1. **US1** (the rule, pure): spans of a target above a level, the night's end (astronomical dawn)
   and sunrise from the ephemeris, which item can run (a 5-minute stretch of stacking after a
   4-minute allowance), sets first with ties to typed order and a failed item held back, the
   expected night and its disk need, the plan's request validated; the glossary term.
2. **US2** (GoTo): `GoTo::rest(alt, az)`, a move to a direction on the sky under every GoTo guard,
   after the axes are still, with no solve and no correction, that moves nothing once a Stop has
   come since it was asked (`stop_count`, `rest_since`); `REACH_MARGIN_DEG`; the cable wind read
   and restored as a record.
3. **US3** (the plan): `Plan` over its parts (`PlanSteps`), as the run is over `Steps`: set (an
   empty list clears), start, the loop that asks the rule, the one rule for a run's ending, the
   night's end and the end steps (stop the run, Track off, the rest, the cooler off), the
   `plan_ended` alert, the view's state, items, `current`, `next` and `night`; the scripted parts
   for tests.
4. **US4** (nobody there): a focus pause answered after 5 minutes, a run waiting for Track stopped
   after 10, the breaker (two failed runs: Track off, retries every 15 minutes for 90) and its
   `failing` ending.
5. **US5** (the console): the parts over the session, the runner, GoTo and the imaging camera;
   the routes; the console's Stop telling the plan and the run's own stops not; free disk space
   (D3); the rest toward the visible pole.
6. **US6** (MCP and the README's routes): four tools; the four § API rows and `by`.
7. **US7** (restart): the plan file with the parts' cable wind, the run in progress, the rest
   choice and the console's Stop mark, written at least once a minute; after a restart the plan
   carries on by itself (F2), counting the interrupted run's time (F1), or comes up ended when
   Stop had marked it.
8. **US8** (the stops and the night ahead): the console's Stop ending the plan with nothing moved,
   checked after every await (round 2 R1; round 3 T1, T2, T4, T5); the plan's own stop with its
   `rest` (D2, T6); `waiting_for_track`; the view's expected night, disk and live stacking.
9. **US9** (the words and the rest choice): every ending's words and the `rest_failed` alert;
   `rest_at_end` (decision 8); README § An imaging plan.
10. **US10** (the plan owns the mount and the camera): the guard (D1) and the camera's hold
    (decision 8).
11. **US11** (the console keeps its plan): the plan file in the state folder with GoTo's wind; the
    rest choice's route; the README's restart paragraph and the docs pages.

The amendment for the page (spec 079, decision 8) is folded into US1 (an empty list), US3 (the
share keys; an empty list clears), US8 (the expected night and the live stacking), US9 (the rest
choice), US10 (the camera's hold), US6 (words), US7 (the file) and US11 (the route).

## Technical Context

- **Language**: Rust, `crates/finder` only. No page code, no `crates/finder/web`.
- **Gates** (`ergane.yaml` at 64bd141d): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D warnings"
  cargo doc --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D warnings" cargo
  doc -p finder --no-deps`; `test` = the page's `npm ci` and build, `cargo nextest run --workspace
  --all-targets --all-features --locked`, `cargo test --workspace --locked --doc`, then the
  page's typecheck, `format:check`, `npm test` and `CI=1 npm run e2e`.
- **Storage**: one new file, `imaging-plan.json` in the console's state folder (US7), beside
  `session.json` (`crates/finder/src/main.rs:199`). Nothing else.
- **Constraints**: one dependency line (owner approval 1, US5) and nothing else in `Cargo.toml`,
  `Cargo.lock` or `proto/`; no existing MCP tool changes its arguments or description; four
  tools added.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. The plan adds sky arithmetic (spans) over the console's own `sky::alt_az` and the ephemeris's `next_times`; its oracles are independent (spec.md § User Scenarios). |
| II. Never weaken a gate | No existing test, golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Every story adds its own test module. |
| III. Tests first, independent expectations | Oracles: literal times, shares and spans; altitude functions written in the test; dawn and sunrise computed independently for this spec (spec.md § Oracles); `sky::alt_az` and `goto::sun_horizontal` read around a time the code gives; the simulator's own mount; the scripts' recorded calls; README and docs text. Time comes from `ConsoleClock(VirtualClock)` in paused tokio time. |
| IV. Read the critical paths twice | One: `Cargo.toml` and `Cargo.lock` (US5, owner approval 1): `rustix` with `fs` and `std`, the version and feature already linked into `finder` through `simulator` → `scope-node` (`crates/finder/Cargo.toml:14`, `crates/simulator/Cargo.toml:12`, `crates/scope-node/Cargo.toml:20`), so no new code is compiled and no version moves. No `unsafe` (rustix's `statvfs` is safe), `proto/`, `math-core`, `pattern-database`, `database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Two in-repository reuses were weighed and not taken: `ephemeris::next_times` answers one rise and set after a time, while the plan needs every span in a window for fixed targets, planets and the Sun alike, which one sampled `rule::spans` gives in a few lines; and an unfinished run's own `run.json` holds its progress, but the plan file stands alone so a restart needs no other folder. The research note's adopt-first survey (§ 4) scored N.I.N.A., Target Scheduler, Ekos, INDIGO, CCDciel, Polaris, astroplan, RTS2 and others, with a refuter: none drives this console without taking its camera and run; verdict build. Its design rules (a minimum stretch, sets first, a wait when nothing is up, astronomical dawn, a retry window, start stopped after a restart) are borrowed as rules, with no code copied. Inside the repository: the night's edges reuse the ephemeris as `simulate::night_start` does; the rest reuses GoTo's `plan_place`; a frame's size follows `status.rs`. The alert path (ntfy) is adopted in 078, not here. Taken: none new. |

## Project Structure

```text
crates/finder/src/imaging/mod.rs                     US1  `pub mod plan;`; US10 (the plan's hold on the imaging camera, FR-039)
crates/finder/src/imaging/plan.rs                    US1 new (Share, PlanItem, validate, `pub mod rule;`); US3 (Plan, PlanSteps, RunReport, the loop, the end steps, the view, `pub mod script; pub mod console;`); US8 (Stop's mark, the plan's own stop, waiting_for_track, the night ahead); US4 (pauses, breaker); US9 (words, rest choice); US7 (the file, the restart, `pub mod store;`)
crates/finder/src/imaging/plan/rule.rs               US1 new  spans, night, target_spans, next, expected, disk_need, sub_bytes
crates/finder/src/imaging/plan/script.rs             US3 new; US8 (save and start delays); US4 (focus and tracker pauses); US9 (cooler failure); US7 (wind)
crates/finder/src/imaging/plan/console.rs            US3 new (module comment only); US5 (the console's parts); US10 (the camera's hold); US11 (wind)
crates/finder/src/imaging/plan/store.rs              US7 new  the plan file
crates/finder/src/goto.rs                            US2  rest, rest_since, stop_count, REACH_MARGIN_DEG, wind, restore_wind
crates/finder/src/imaging/run.rs                     US5  `By::Plan` ("plan")
crates/finder/src/imaging/run/console.rs             US5  the tool word for `By::Plan`; the run's own stops call `api::halt`
crates/finder/src/api.rs                             US5 (halt, Stop tells the plan, edit_session_unguarded, with_imaging_plan, imaging_plan); US10 (the guard, the camera's hold); US11 (with_imaging_plan_file)
crates/finder/src/imaging/routes.rs                  US5 (four routes); US11 (the rest choice's route, FR-040)
crates/finder/src/mcp/tools.rs                       US6 (four tools)
crates/finder/src/main.rs                            US5 (with_imaging_plan); US11 (the plan file in the state folder)
crates/finder/Cargo.toml, Cargo.lock                 US5  owner approval 1
GLOSSARY.md                                          US1
crates/finder/README.md                              US9 (§ An imaging plan, at the end); US6 (MCP list, § API rows, `by`); US11 (appended)
docs/architecture.md, docs/safety-and-security.md    US11 (the open decision; 54 tools)
crates/finder/tests/console/main.rs                  US1, US3, US8, US4, US9, US7  one `mod` line each
crates/finder/tests/console/imaging_plan_rule.rs     US1 new
crates/finder/tests/console/imaging_plan_run.rs      US3 new
crates/finder/tests/console/imaging_plan_stops.rs    US8 new
crates/finder/tests/console/imaging_plan_failing.rs  US4 new
crates/finder/tests/console/imaging_plan_words.rs    US9 new
crates/finder/tests/console/imaging_plan_restart.rs  US7 new
crates/finder/tests/motion/goto/mod.rs               US2  `mod rest;`
crates/finder/tests/motion/goto/rest.rs              US2 new
crates/finder/tests/motion/main.rs                   US5, US10, US11  one `mod` line each
crates/finder/tests/motion/imaging_plan.rs           US5 new
crates/finder/tests/motion/imaging_plan_guard.rs     US10 new
crates/finder/tests/motion/imaging_plan_kept.rs      US11 new
crates/finder/tests/mcp/main.rs                      US6  `mod imaging_plan;`
crates/finder/tests/mcp/imaging_plan.rs              US6 new
```

## Interfaces

### The rule (US1): `crates/finder/src/imaging/plan/rule.rs`

Pure: no clock, no tokio, no I/O. Times are console Unix seconds.

```rust
pub const STRETCH_S: f64 = 300.0;    // the least stacking a start must allow (B7)
pub const ALLOWANCE_S: f64 = 240.0;  // a start's allowance before stacking (F3)
pub const SAMPLE_S: f64 = 60.0;      // spans sample at most this far apart
pub const LONGEST_S: f64 = 43_200.0; // = run::MAX_DURATION_S

pub fn spans(altitude: impl Fn(f64) -> f64, from: f64, to: f64, level: f64) -> Vec<(f64, f64)>;
pub struct Night { pub end: f64, pub sunrise: f64 }
pub fn night(lat_deg: f64, lon_deg: f64, now: f64) -> Result<Night, String>;
pub fn target_spans(target: &Target, site: Site, level_deg: f64, from: f64, to: f64) -> Vec<(f64, f64)>;

pub enum Share { Time(f64), UntilSet, Subs(u32) }
pub struct Item {
    pub share: Share,
    pub keep_subs: bool,
    pub spans: Vec<(f64, f64)>,
    pub stacked_s: f64,
    pub stacked_subs: u64,
    pub last_start: Option<u64>, // the turn of its last start; turns count from 1
    pub failed_at: Option<u64>,  // the turn of its last start when that run failed
}
pub struct Start { pub item: usize, pub duration_s: f64, pub subs: Option<u32>, pub keep_subs: bool }
pub enum Next { Start(Start), Wait(f64), End }
pub fn done(item: &Item) -> bool;
pub fn next(items: &[Item], now: f64, night_end: f64) -> Next;

pub struct ExpectedRun { pub item: usize, pub start: f64, pub stacking_from: f64, pub end: f64, pub until: &'static str }
pub struct Expected { pub runs: Vec<ExpectedRun>, pub stacked_s: Vec<f64>, pub short: Vec<bool> }
pub fn expected(items: &[Item], now: f64, night_end: f64, exposure_s: f64) -> Expected;
pub fn disk_need(expected: &Expected, items: &[Item], exposure_s: f64, sub_bytes: u64, stack_bytes: u64) -> u64;
pub fn sub_bytes(width: u32, height: u32, binning: u32) -> u64;
```

- `spans`: sample `altitude` at `from`, every `SAMPLE_S` and at `to`; between a sample under
  `level` and one at or over it (or the reverse), bisect to 0.5 s. A span that is up at `from`
  starts at `from`; one up at `to` ends at `to`.
- `night`: the Sun's daily places built as `simulate::night_start` builds them
  (`crates/finder/src/simulate.rs:152-198`), then `ephemeris::next_times(sun, site, -18.0).rise`
  for the end and `(-0.83).rise` for sunrise. Refusals as FR-002, words exactly.
- `target_spans`: `spans(|t| sky::alt_az(target.at(t).ra_deg, target.at(t).dec_deg,
  &Observer { lat, lon, time: t }).0, from, to, level_deg)`, as `pushto` reads a target's
  altitude; a planet's place moves with `Target::at`.
- `next`: FR-004 to FR-006. "Can run at t": not `done`, some span (a, b) with a ≤ t < b, and
  `min(min(b, night_end) − t − ALLOWANCE_S, left) ≥ STRETCH_S`, `left` being the share left in
  seconds for a time share and infinite otherwise. Held: `failed_at == Some(f)` and some other
  item that can run has `last_start` none or at most `f`. Sort key: (held, `min(b, night_end)`,
  index). Wait: the least span rise later than `now` at which the item could run.
- `expected`: a loop over `next` from `now`, copying the items; each start stacks from
  `start + ALLOWANCE_S` to the first of the share spent (a sub-count share's subs × exposure),
  its span's set, or `night_end`, and `until` names which (`share`, then `set`, then `dawn` on a
  tie); then the copy's progress moves on and the loop asks again from the run's end. At most
  1,000 runs.
- `disk_need`: FR-008; `sub_bytes`: `2 × ⌊w/b⌋ × ⌊h/b⌋`, binning 0 counting as 1.

`crates/finder/src/imaging/plan.rs` (US1 part):

```rust
pub mod rule;
pub use rule::Share;
pub struct PlanItem { pub target: String, pub name: String, pub share: Share, pub keep_subs: bool }
pub fn validate(body: &serde_json::Value) -> Result<Vec<PlanItem>, String>; // empty: clear
```

`validate` walks the JSON itself (no serde derive), so each refusal has its own words (US1-S19),
in FR-009's order; `target` keeps the text as typed, and is the key for spans and calls; a
target is found with `targets::find`, as `SessionEdit`'s target is
(`crates/finder/src/session.rs:2669`), and named as the run names it
(`crates/finder/src/imaging/run/console.rs:132`).

### The rest move and the cable wind (US2): `crates/finder/src/goto.rs`

```rust
pub const REACH_MARGIN_DEG: f64 = 2.0 * APPROACH; // 1.0
/// The console's Stop count: `GoTo::stop` advances it.
pub fn stop_count(&self) -> u64;
/// `rest_since(self.stop_count(), ..)`: the count is read when `rest` is called.
pub async fn rest(self: &Arc<Self>, alt_deg: f64, az_deg: f64) -> Result<(), String>;
pub async fn rest_since(self: &Arc<Self>, since: u64, alt_deg: f64, az_deg: f64) -> Result<(), String>;
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct WindRecord { pub travel_deg: f64, pub last_az_deg: Option<f64>, pub night: Option<f64> }
pub fn wind(&self) -> WindRecord;
pub fn restore_wind(&self, record: WindRecord);
```

`stop_count` reads the generation `GoTo::stop` advances before anything else
(`crates/finder/src/goto.rs:1142-1143`). `rest_since` answers `Err("the observer stopped it")` with
nothing moved when the count is no longer `since`, at its call or at any point of its wait (it
watches `cancel` as `guard` does, `crates/finder/src/goto.rs:1160-1166`; review r3 T1). It first
waits, up to 15 s, until both axes report still (it reads the mount as
`prepare_with` does, `crates/finder/src/goto.rs:1013-1021`) and GoTo's own `busy` is false (it
stays set until a stopped GoTo's stop is acknowledged, `crates/finder/src/goto.rs:1201-1204`); then it goes through the same start
gate, busy check, mount, `sync_needed` and one-second `prepare_with` as `start_request`
(`crates/finder/src/goto.rs:870-903`, `crates/finder/src/goto.rs:907-922`), handing `since` to the
start in place of the read at `crates/finder/src/goto.rs:872`, so the check at
`crates/finder/src/goto.rs:875-877` refuses a Stop that came during the wait; planning with
`planner.plan_place(|_| (alt_deg, az_deg))` as the second sync plans a spot
(`crates/finder/src/goto.rs:494-498`), so every guard of `plan_place_at` and `safe_path` applies.
It sets progress `slewing` with no target id, sends the plan's legs as the first slew of a GoTo
is sent, and when both axes have stopped sets `done` and answers `Ok`, with no settle wait, no
frame and no correction. The console's Stop cancels it through the same generation as a GoTo
(`guard`), which sets `halted` or `failed` and answers `Err(reason)`. Build it with a private
`enum Request { Target(Target), SecondSync, Rest(f64, f64) }` in place of `Option<Target>`,
threaded through `start_request` (which takes the Stop count a rest read, and reads its own for
the other two as today), `check_request`, `prepare`, `run` and `motion`, where `motion`
skips the settle, solve and corrections for `Rest`; the other two keep every word and step. `wind` copies `State.wind` (`travel`, `last`) and `State.night`; `restore_wind` sets them
only when `record.night` equals the current model's `expires_at`
(`crates/finder/src/goto.rs:800-805`).

### The plan's parts (US3): `PlanSteps`

```rust
pub trait PlanSteps: Send + Sync {
    fn night(&self, now: f64) -> Result<rule::Night, String>;
    /// A target's spans at the lowest altitude, from `from` to `to`.
    fn spans(&self, target: &str, from: f64, to: f64) -> Vec<(f64, f64)>;
    /// The minimum altitude plus GoTo's reach margin.
    fn lowest_alt_deg(&self) -> f64;
    /// Why a plan cannot start now (a run, GoTo, second sync or direct move in progress).
    fn busy(&self) -> Option<String>;
    /// Make `target` the session's target and start a run; the run's id, or a refusal's words.
    fn start(&self, target: &str, request: RunRequest) -> StepFuture<'_, Result<String, String>>;
    fn run(&self) -> Option<RunReport>;
    /// The run's own stop: saves its stack and leaves Track as it is.
    fn stop_run(&self) -> StepFuture<'_, ()>;
    fn go_anyway(&self) -> Result<(), String>;
    fn track_on(&self) -> bool;
    /// Stop the mount as the console's Stop does, without telling the plan.
    fn track_off(&self) -> StepFuture<'_, ()>;
    /// The console's Stop count, read before the plan checks its Stop mark (US8) and handed to
    /// `rest`.
    fn stop_count(&self) -> u64;
    /// Rest at the direction; `the observer stopped it`, nothing moved, when a Stop has come
    /// since `since` was read.
    fn rest(&self, since: u64, alt_deg: f64, az_deg: f64) -> StepFuture<'_, Result<(), String>>;
    /// The rest's azimuth: toward the visible pole (0 at or north of the equator, else 180).
    fn rest_az_deg(&self) -> f64;
    /// Ok at once when there is no cooler or it is off.
    fn cooler_off(&self) -> StepFuture<'_, Result<(), String>>;
    fn disk(&self) -> Disk;
}
pub struct RunReport { pub id: String, pub state: String, pub stacking_since: Option<f64>, pub stacked: u64, pub pause_ends_at: Option<f64>, pub ended: Option<RunEnd> }
pub struct RunEnd { pub reason: String, pub at: f64, pub saved: bool }
pub struct Disk { pub exposure_s: Option<f64>, pub sub_bytes: Option<u64>, pub stack_bytes: Option<u64>, pub free_bytes: Option<u64> }
```

The trait is complete from US3, as the run's five traits are from 037's US12
(`crates/finder/src/imaging/run.rs:400-403`): US8 and US4 use `stop_run`, `go_anyway` and
`track_on` without adding a method. US7 adds two with defaults (`fn wind(&self) ->
Option<serde_json::Value> { None }` and `fn restore_wind(&self, _wind: serde_json::Value) {}`), so
no part breaks; the plan keeps the wind as opaque JSON, and US11's console parts answer both. `RunReport` is the plan's own copy: `RunView` is `#[non_exhaustive]` with a
private field (`crates/finder/src/imaging/run.rs:586-608`), so a test cannot build one.

### The plan (US3): `Plan`

```rust
pub const POLL: Duration = Duration::from_secs(1);
pub struct Plan { /* steps, clock, state under a Mutex, the loop's JoinHandle */ }
impl Plan {
    pub fn new(steps: Arc<dyn PlanSteps>, clock: Arc<dyn Clock>) -> Arc<Self>;
    /// No items clears the plan and answers `None` (079 D4).
    pub fn set(&self, items: Vec<PlanItem>) -> Result<Option<PlanView>, Refusal>;
    pub async fn start(self: &Arc<Self>, by: By) -> Result<PlanView, Refusal>;
    /// US8 (FR-042): the plan's own stop (D2): sets the state `resting`, asks the loop to end
    /// with reason `plan_stopped`, resting the telescope only when `rest` is true; answers at
    /// once. On a plan that is not active it answers the view and asks nothing.
    pub fn stop(&self, rest: bool) -> Option<PlanView>;
    /// US8 (FR-020): the console's Stop, called by `api::stop` before it halts the mount.
    pub fn observer_stopped(&self);
    /// `waiting`, `running`, `paused` or `resting`.
    pub fn active(&self) -> bool;
    /// US8 (FR-043): the run in progress is in `paused_by_tracker` and the parts say Track is off.
    pub fn waiting_for_track(&self) -> bool;
    pub fn view(&self) -> Option<PlanView>;
    /// US9 (FR-038): the observer's rest choice; `no imaging plan is set` with none, `the imaging
    /// plan is ending or has ended` while `resting` or `ended`.
    pub fn set_rest_at_end(&self, on: bool) -> Result<PlanView, Refusal>;
}
```

`by` records who started the plan (`page` or `mcp`) in its view and file; the runs themselves are
the plan's. The loop ticks every `POLL`, in this order (steps 1 and 2 are US8's):

1. The console's Stop marked → end `stopped`: wait for the run in progress to end (30 s at most:
   the run holds the imaging camera while it saves, and `Imaging::set` refuses then,
   `crates/finder/src/imaging/mod.rs:693-703`; review r3 T4), then only `cooler_off` (D7), `rested`
   false. The mark is checked again after every await of the loop and of the end steps (a run's
   start, the wait for its save, each step): once set, no step that moves the mount is asked. A
   start refused after it ends the plan `stopped` with only `cooler_off`; a start that answers `Ok`
   after it is followed by `stop_run` and `track_off`, the wait for that run to end and `cooler_off`
   (T2: the console's start takes the motion lock and the runner's start lock before its run and
   Track read their Stop generations, and `api::stop` takes neither, so a Stop can slip past
   them). The mark counts from `Plan::start`'s call, which clears an earlier one, until the plan
   has ended (T5); the plan file saves it at once (US7, T3).
2. The plan's own stop marked → end `plan_stopped`: with `rest` false the end steps stop after
   `track_off`. `Plan::stop` on a plan that is not active answers its view and asks nothing (T6).
3. `now ≥ night.end` → end `night_end`.
4. A run in progress: read `run()`; when its `id` is the plan's and it has `ended`, apply the
   ending rule (FR-016: count it; close its span on `too_low`; judge it if the plan did not ask
   for it) and clear it.
5. No run in progress: `rule::next(items, now, night.end)`: start (turn + 1, `last_start`;
   `Err` → end `refused`), wait (state `waiting`, `next`), or end `done`.

Ending (any reason but `stopped`): state `resting`; `stop_run` if a run is in progress and has
not ended, then wait until it has (30 s at most); `track_off`; read `stop_count()`, then (US8)
check the mark, then `rest(count, lowest_alt_deg, rest_az_deg)`, so a Stop that comes after the
check moves nothing (the console's rest answers `the observer stopped it`; review r3 T1) (US9:
only when the rest decided as the end steps began is true: the plan's own stop's `rest`, else
`rest_at_end`; the decision is kept with the ending, so a restart in `resting` makes the same
one); `cooler_off`; then state `ended` with `ended`, the `plan_ended` alert, and the `rest_failed`
alert after it when the rest failed (US9's words). US3's messages are a short sentence naming the
reason; US8 gives a Stop's ending FR-020's words, US4 the `failing` sentence of FR-027, and US9
every other reason its words (FR-023). A Stop while `resting` keeps the reason, skips every step
not yet begun but `cooler_off`, and lets the Stop itself halt a rest under way (FR-020).

The view (`PlanView`, `Serialize`) has FR-017's keys (US3) and FR-041's (US8). An item's share
is serialized under its request key alone (a `Share` of `Time(s)` as `duration_s`, `UntilSet` as
`until_set: true`, `Subs(n)` as `subs`); `night` comes from the parts when the plan is `ready` (a
refusal puts `night: null` and the refusal's words in `message`) and is the started plan's own
once started. US8 adds the rest, computed when the view is read: each item's `expected_s` and
`short` from the same `rule::expected` the view's `expected` comes from (`Expected::stacked_s` and
`Expected::short`, by index; `expected: []` when the night is refused); while a run is in progress,
the item it serves adds `now − stacking_since` to `stacked_s` and the run's stacked subs
(`RunReport::stacked`) to `stacked_subs`, the view only, never the item's own count, which grows
when the run ends (FR-016); spans from the parts when the plan is `ready`, the started plan's own
spans once started (with any span `too_low` closed); `rule::expected` from now with each item's
progress, after projecting a run in progress to its end (FR-041); `disk.need_bytes` from
`rule::disk_need` when the parts know the exposure, sub size and stack size, else null. US9 adds
`rest_at_end` to the plan and its view.

### The plan script (US3, US8, US4, US9, US7): `crates/finder/src/imaging/plan/script.rs`

```rust
pub enum Scripted {
    /// Stacks from `lead_s` after the start, for `stack_s`, then ends with `reason`.
    Ends { lead_s: f64, stack_s: f64, reason: &'static str, subs: u64, saved: bool },
    /// Stacks from `lead_s` after the start until `stop_run` or `end_run`, then ends `stopped`,
    /// saved, with one sub per 10 s stacked.
    Stacks { lead_s: f64 },
    Refused(String),
    /// US4: `focus_pause` from `after_s` (pause_ends_at = start + after_s + 900), stacking
    /// from `go_anyway` until `stop_run`.
    FocusPause { after_s: f64 },
    /// US4: stacking from 120 s, `paused_by_tracker` from `after_s` until `stop_run`.
    TrackerPause { after_s: f64 },
}
impl Script {
    pub fn new(clock: Arc<dyn Clock>, end: f64, sunrise: f64) -> Arc<Self>; // lowest 16°, Track on
    pub fn steps(self: &Arc<Self>) -> Arc<dyn PlanSteps>;
    pub fn refuse_night(&self, words: &str);
    pub fn set_spans(&self, target: &str, spans: &[(f64, f64)]); // unset: (T − 3,600, T + 50,000)
    pub fn set_busy(&self, words: Option<&str>);
    pub fn push(&self, run: Scripted);                // answered in start order
    pub fn end_run(&self, reason: &str, saved: bool); // ends the run in progress now
    pub fn set_track(&self, on: bool);
    pub fn fail_rest(&self, words: &str);
    pub fn set_save_delay(&self, seconds: f64);       // US8: a run ends this long after `stop_run`
    pub fn set_start_delay(&self, seconds: f64);      // US8: the next start answers this long after it is asked
    pub fn fail_cooler(&self, words: &str);           // US9
    pub fn set_wind(&self, wind: serde_json::Value);  // US7
    pub fn calls(&self) -> Vec<String>;
    pub fn timed_calls(&self) -> Vec<(f64, String)>;
}
```

A start with nothing queued is refused with `no scripted run`. A target with no spans set has
the one span (`new`'s clock start − 3,600, + 50,000). Calls are recorded as `start <target>
duration_s=<d>[ subs=<n>] keep_subs=<b>`, `stop_run`, `go_anyway`, `track_off`, `rest <alt>
<az>`, `cooler_off` and (US7) `restore_wind`, numbers as Rust's `{}` prints them. `disk()`
answers an exposure of 10 s, a sub of 32,000,000 bytes, a stack of 260,000,000 bytes and
1,000,000,000,000 free; `rest_az_deg()` answers 0; `stop_count()` answers 0, and `rest` ignores
the count it is handed. `set_start_delay` holds the next start's answer, a run or a refusal, that
long (US8-S8). Runs get ids `run-1`, `run-2`, … in start order.

### The console's parts (US5): `crates/finder/src/imaging/plan/console.rs`

`pub fn steps(state: &AppState) -> Arc<dyn PlanSteps>`, as `run::console` builds the run's parts
(`crates/finder/src/imaging/run/console.rs:57-68`):

- `night`: `rule::night` at the session's site (`a site is needed` without one).
- `lowest_alt_deg`: the session's minimum altitude plus `goto::REACH_MARGIN_DEG`; `spans`:
  `rule::target_spans` at that level with `targets::find` and the session's site.
- `busy`: `an imaging run is running: stop it first` while the runner's run has not ended;
  `the mount is moving: stop it first` while GoTo is busy or a direct axis move runs; `the
  imaging camera is held by <holder>` while `Imaging::holder()` names one
  (`crates/finder/src/imaging/mod.rs:878-885`), so a start with the focus aid, darks or flats,
  a stack or the finder alignment open is refused with nothing moved (FR-014).
- `start`: `api::edit_session_unguarded` with the target (the plan's own change: US5 moves
  `api::edit_session`'s body into it, `edit_session` calling it, and US10 adds the guard to
  `edit_session`), then
  `api::start_motion(state, "plan", "imaging_plan", ...)` around `Runner::start(request,
  By::Plan)`; the run's id from the view it answers.
- `run`: the runner's view as a `RunReport`; `stop_run`: `Runner::stop`; `go_anyway`:
  `Runner::resume(true)`.
- `track_on`: the session's Track state is not `off`; `track_off`: `api::halt`, the body of
  `api::stop` (`crates/finder/src/api.rs:1508-1523`) moved into its own function, which
  `api::stop` calls after `Plan::observer_stopped()`.
- `stop_count`: `GoTo::stop_count()` (0 without GoTo); `rest`: `GoTo::rest_since` with the count
  the plan read; `rest_az_deg`: 0 when the session's site latitude is 0 or more, else 180;
  `cooler_off`: Ok when the camera reports no cooler or `cooler_on` false,
  else `Imaging::set(SettingsEdit { cooler_on: Some(false), .. })`
  (`crates/finder/src/imaging/mod.rs:654`).
- `disk`: the imaging camera's exposure setting, `rule::sub_bytes` of the whole sensor at its
  binning, `run::console::reserve_bytes` of the same, and `rustix::fs::statvfs` of the imaging
  folder (`f_bavail × f_frsize`); each null when unknown.

`By::Plan` (`as_str` `plan`) joins the run's `By` (`crates/finder/src/imaging/run.rs:74-86`) so
that the run's own Track starts (`crates/finder/src/imaging/run/console.rs:308-314`) pass the
guard as the plan's; its tool word there is `imaging_plan`. The run's own stops
(`crates/finder/src/imaging/run/console.rs:318-320`, `crates/finder/src/imaging/run/console.rs:326-330`)
call `api::halt`, so a plan's `stop_run` during a slew is never read as the observer's Stop.

The camera's hold (FR-039, US10): `Imaging` gains `hold_for_plan(refuses: Arc<dyn Fn(Option<&str>) ->
bool + Send + Sync>)`, called with a holder's name, or `None` for a frame under no lease.
`Imaging::lease` (`crates/finder/src/imaging/mod.rs:862-876`) asks it first, before the lease's
own check, and refuses with `Refusal::conflict("an imaging plan is running: stop it first")`
when it answers true; `take_as` (`crates/finder/src/imaging/mod.rs:835-855`) asks it first with
`None` when it has no grant, for frames and previews alike. `Lease::take` and `Lease::set` and
`Imaging::set` are not asked. `AppState::with_imaging_plan` builds the closure in
`plan/console.rs` (`console::camera_hold`) over a `Weak<Plan>` (a strong one would make a cycle
through `AppState`; a failed upgrade answers false) and the runner: true while the plan is
`active()`, unless the holder is `run::console::HOLDER`, or is `focus::run::HOLDER` or
`stack::service::HOLDER` while the runner's run has not ended, as `busy` reads it. Those two are
the run's own hand-offs: a run releases its lease before its focus check and before stacking
(`crates/finder/src/imaging/run.rs:1239-1243`, `crates/finder/src/imaging/run.rs:1344-1346`),
and its focus check and stack take leases under those names (`crates/finder/src/imaging/run/console.rs:568-575`,
`crates/finder/src/imaging/run/console.rs:670-677`). One check, in the two doors every taker
passes: the focus aid, darks and flats, the stack and the finder alignment all take `lease`
(`crates/finder/src/imaging/focus/run.rs:631`, `crates/finder/src/imaging/calibration/service.rs:398`,
`crates/finder/src/imaging/stack/service.rs:466`, `crates/finder/src/imaging/align.rs:298`), and
every client's single frame takes `take_as` with no grant. During a run the names cannot tell
the run's focus aid from a client's: the page hides its tools then, and the gap is a run's own,
as it is today.

The guard (D1, US10): at the top of `api::motion_refusal` (`crates/finder/src/api.rs:1081-1086`):
`by != "plan"`, the plan `active()`, and not (the tool is `track` from the page or `set_tracking`
from MCP and `Plan::waiting_for_track()`) → 409 `an imaging plan is running: stop it first`.
Every motion start goes through `start_motion`, which asks `motion_refusal`
(`crates/finder/src/api.rs:1147`): the page's GoTo, Track, second sync and run, nudges
(`crates/finder/src/nudge.rs:327`), direct axis moves (`crates/finder/src/mcp/guard.rs:37`) and
MCP's starts. `api::edit_session` refuses an edit whose `target` changes the session's target
with the same words while the plan is active; its callers (`put_session`, MCP `set_target` and
`set_session`, `overrides.rs`) all pass through it; `api::edit_session_unguarded` (US5) holds
today's body for the plan's parts.

`AppState::with_imaging_plan(self)` (US5; after `with_imaging_run*`; without a runner it changes
nothing) builds `Plan::new(console::steps, clock)` and keeps it, and US10 gives the imaging camera
its hold there; `AppState::imaging_plan()` answers it. `main.rs` adds `.with_imaging_plan()`
after `.with_imaging_run()` (`crates/finder/src/main.rs:283`).

Routes (US5) in `crates/finder/src/imaging/routes.rs`, beside the run's (`crates/finder/src/imaging/routes.rs:48-49`):
`GET /api/imaging/plan`, `PUT /api/imaging/plan`, `POST /api/imaging/plan/start` and `POST
/api/imaging/plan/stop` (`{"rest": true|false}`, required), writes behind `SessionWrite` as the
run's are, the start's body `{}` refusing any key; a console built without a plan
answers 409 `this console runs no imaging plan` on all four. `PUT` with an empty list answers
`null` (`Plan::set` answers `None`). US11 adds `PUT /api/imaging/plan/rest_at_end` beside them
(FR-040), a write behind `SessionWrite` that `motion_refusal` never sees.

### MCP (US6)

In `crates/finder/src/mcp/tools.rs`, beside the run's tools: `set_imaging_plan` (`items`),
`get_imaging_plan` (read-only), `start_imaging_plan` (`anyway`) and `stop_imaging_plan` (`rest`,
required; its description tells the client to ask the observer whether to rest; logged as a
moving tool is, never rate-limited), each
answering `field_result("plan", <view or null>)` (`crates/finder/src/mcp/tools.rs:368-372`), as
`get_imaging_run` answers `{"run": null}`. `start_imaging_plan` runs its own check, not
`setup_warning`: after the plan's own refusals, when a session kind is set, `crate::setup::checklist`
steps `imaging_focus`, `line_up` and `darks_flats` not done become `{"started":false,
"warnings":[...]}` as `setup_warning` shapes them (`crates/finder/src/mcp/tools.rs:513-529`),
unless `anyway`. `set_imaging_plan` and `start_imaging_plan` take the moving tools' rate limit and
log. `get_imaging_plan`'s and `start_imaging_plan`'s descriptions say that while a plan runs
`stop_imaging_run` ends it and rests the telescope if the plan is set to rest at its end
(`rest_at_end`), as `set_stacking` off does, and `stop` ends it with nothing moved;
`stop_imaging_plan`'s adds that with `rest_at_end` false the observer chose no rest, so the
client sends `rest` false unless the observer asks. `set_imaging_plan` with an empty list
answers `{"plan": null}`. No tool sets the rest choice (decision 8).

### The plan file (US7): `crates/finder/src/imaging/plan/store.rs`

`imaging-plan.json` (`format` `imaging-plan/1`): the items with progress and spans, `state`,
`rest_at_end` (written whenever it changes), `stop_marked` (true once the console's Stop is
marked, written at once: review r3 T3),
`night` (`end` and `sunrise`), `turn`, `alerts`, `ended` (the reason, the rest decided as the end
steps began, for every reason, and the
end steps done, set on entering `resting`), the pause (its time P and the failures in a row), `by`,
`current` (the run in progress: its item, `stacking_since`, stacking so far and stacked
subs), and `wind` (the parts' JSON, or null), written with a temporary file and a rename at every
change FR-034 names, at least once a minute while a run is in progress, and whenever the parts'
wind has moved 45° or more since the last write: compared on `travel_deg` when both have one,
otherwise on any change. `Plan::with_file(steps, clock, path)` reads it at start (FR-035). At or
after the saved sunrise an active plan comes up `ended`, reason `interrupted`, with its alert,
asking nothing. Before it, an active plan keeps the saved night and adds the interrupted run's stacking to its item (one run, not failed), hands the wind
to `restore_wind`, adds the `restarted` alert, waits 60 s and carries on with the rule; for 300 s
after that wait a refused start is tried again a minute later; a saved `paused` keeps P and its
count; a saved `resting` makes only the end steps not yet done, with the saved reason and `rest`.
Before the saved sunrise, a file with `stop_marked` true comes up `ended`, reason `stopped` (or,
while `resting`, its saved reason), asking only `cooler_off`, `rested` false; a file whose `wind` is
null hands nothing (no `restore_wind` call). US11's console parts answer `wind` with
`serde_json::to_value(goto.wind())` and `restore_wind` with `GoTo::restore_wind`.
A plan cleared by an empty list removes its file, so a restart finds none.
`AppState::with_imaging_plan_file(path)` (US11) builds the plan with its file through the same private
builder as `with_imaging_plan()`, the camera's hold included (FR-039); `with_imaging_plan()`
stays as it is. `main.rs` passes `state_dir.join("imaging-plan.json")`. There is no resume route
or tool: the plan never waits for a press (F2).

## What was read and what was not run

Read at 69b55289 and re-anchored at 64bd141d, which adds only the research note: the research note (on `research/imaging-scheduler` at 6433e937) and its
working notes; the owner's decisions doc; `PRODUCT.md`, `GLOSSARY.md`, `docs/architecture.md`,
`docs/safety-and-security.md`, the constitution and the three ADRs; the README's § An imaging run
and § MCP clients; `imaging/run.rs`, `run/console.rs`, `run/script.rs`, `goto.rs` (planner, the
second sync, start and run), `api.rs` (stop, start_motion, motion_refusal, set_track),
`mcp/tools.rs` (setup_warning, set_target, field_result), `ephemeris.rs`, `pushto.rs`,
`simulate.rs` (`night_start`, `ConsoleClock`), `status.rs` (frame size), the simulator's
`VirtualClock`, and the test rigs `support/goto.rs` and `support/mcp.rs`. Dawn and sunrise at the
site were computed for this spec (spec.md § Oracles), and checked again by the review. Review round
3 (2026-12-17) read the trio at 0a57d1cd, whose code is 64bd141d's (`git diff 64bd141d 0a57d1cd --
crates/ docs/ GLOSSARY.md` is empty), with the 2026-12-15 field night's after-action report; its
fold read `crates/finder/src/goto.rs:870-877` and `crates/finder/src/goto.rs:1142-1166` again for
the Stop count. Nothing was built, run or probed.

## Shapes that existing tests pin

- `crates/finder/tests/console/pairing_docs.rs:120-128` pins six sentences of
  `docs/safety-and-security.md`; US11 edits only the paragraph at
  `docs/safety-and-security.md:52-54`, which holds none of them.
- `crates/finder/tests/mcp/imaging_align.rs:194-208` pins `The imaging camera has sixteen tools of
  its own` before `The Tools page's finder alignment has two tools:` and both before `### MCP
  under WSL2`; US6's list goes after the last tool paragraph and before `### MCP under WSL2`,
  so the order holds and the count sentence is untouched.
- `crates/finder/tests/mcp/setup_tools.rs:165-190` and `crates/finder/tests/mcp/advisory.rs:245-275`
  look tools up by name, never count them, so four more tools break nothing.
- `crates/finder/tests/console/imaging_lease.rs` and every test that takes a lease or a frame
  build no plan, so `hold_for_plan` is never called and the lease and frames answer as today
  (FR-039).
- The `layout` test fails on a test file at the top of `crates/finder/tests` and pins the
  `support/` folder's files (`crates/finder/tests/layout/main.rs:121-134`): every new test is
  inside `console/`, `motion/` (`goto/`) or `mcp/`, and no story adds a support file.
- No test reads `docs/architecture.md`. Eleven test files read `GLOSSARY.md` entries US1 does not
  touch (among them `crates/finder/tests/motion/aim_held.rs:305`, `crates/finder/tests/mcp/planets.rs:125`
  and `crates/finder/tests/mcp/nudge.rs:215`).
- With no plan built, `api::stop`, `api::halt`, `motion_refusal` and `edit_session` answer as
  today, and the run's own stops do exactly what `api::stop` did: every stop, motion, session and
  MCP test passes unchanged.

## Plan traps

1. **Size** (the 64 KiB line, 65,536 B; raw × 1.35; a new file × 1.05, new code in a file this
   spec made × 1.2, an edit of code already written, landed or an earlier story's, × 2.2, new
   README paragraphs × 1.4, README edits × 1.6, docs, the glossary included, × 1.39, one `mod`
   line 0.65 KB), each story counted from what its tasks write, with the page's amendment and
   review round 3's fixes in (review r3 T9, T10; content measured against landed analogues):

   | Story | Code | Docs | New test | Raw | % of the line |
   |---|---|---|---|---|---|
   | US1 | 19.1 | 1.1 | 24.3 | 44.5 KB | 92 % |
   | US2 | 18.0 | 0.0 | 15.8 | 33.8 KB | 70 % |
   | US3 | 29.0 | 0.0 | 19.1 | 48.1 KB | 99 % |
   | US8 | 12.1 | 0.0 | 15.4 | 27.4 KB | 56 % |
   | US4 | 9.9 | 0.0 | 14.6 | 24.5 KB | 50 % |
   | US9 | 5.2 | 8.4 | 16.7 | 30.3 KB | 62 % |
   | US5 | 23.3 | 0.0 | 18.6 | 41.9 KB | 86 % |
   | US10 | 7.1 | 0.0 | 12.7 | 19.9 KB | 41 % |
   | US6 | 16.5 | 5.3 | 15.6 | 37.4 KB | 77 % |
   | US7 | 21.7 | 0.0 | 22.0 | 43.7 KB | 90 % |
   | US11 | 5.4 | 3.7 | 11.7 | 20.8 KB | 43 % |

   The four stories over the line after the amendment (US3 126 %, US4 122 %, US5 122 %, US7 115 %
   by the review's count) split at the review's seams (decision 9), and every story is now under
   it. US3 sits at 99 %, the closest: it holds the plan's core (the trait, the loop, the ending
   rule, the end steps, the view's state and items), which no seam splits further without a
   stand-in. Do not grow it: no helper the scenarios do not need. A factory diff a few percent
   over the estimate draws only the judge's warning over 64 KiB, far inside the limits `ergane
   spec validate` reports (128 KiB of judge evidence, refused above 256 KiB).
2. **One rule, no table.** The plan's ending rule is FR-016 alone: no `match` over the 17 run
   endings beyond the three observer endings and `too_low`. A new run ending later needs no plan
   change.
3. **The plan's own stops are not the observer's.** `stop_run` and `track_off` called by the plan
   mark the run's ending as asked; only `observer_stopped()` makes `stopped`. `track_off` in the
   console's parts and the run's own two stops call `api::halt`, never `api::stop`.
4. **The run is identified by id.** `RunReport::id` from the start's answer: an older run's
   `ended` (the runner keeps the last view) must never be read as the new run's.
5. **Wait for the run before the end steps, and for still axes before the rest.** After
   `stop_run`, wait until the report has `ended` (30 s at most) before `track_off`: the run saves
   its stack first (`crates/finder/README.md:2398`). `GoTo::rest_since` itself waits for still axes
   (US2), so the plan asks for it at once after `track_off`, with the Stop count read before its
   mark check (trap 21).
6. **Time.** The plan reads time only from its `Clock`, and sleeps only with `tokio::time`, so the
   paused tests run a night in moments. `POLL` 1 s; tolerances in the scenarios are 2 s.
7. **README places** (US9 builds beside US6). US9 writes `## An imaging plan` at the end of the
   file, after `### Field checklist: the first imaging run`. US6 adds its list before `### MCP
   under WSL2` (`crates/finder/README.md:272`), four rows after the run's three in § API
   (`crates/finder/README.md:490-492`), and changes `` `by` (`page` or `mcp`) `` at
   `crates/finder/README.md:2412-2413` to `` `by` (`page`, `mcp` or `plan`) `` on one line. US5
   writes no README. US11 appends one paragraph after US9's section. No README sentence states how
   many plan tools there are
   (trap 11).
8. **A pre-staged module.** US3 creates `crates/finder/src/imaging/plan/console.rs` holding only
   `//! The console's parts for the imaging plan (US5).` and declares `pub mod console;`, so US5,
   US10 and US11 fill it without writing `plan.rs`, which US4, US9 and US7 write beside them. No
   test pins it.
9. **`by`.** A plan's runs record `by` `plan` in their view and `run.json`; the run's other
   behaviour is unchanged. `By::Plan`'s tool word is `imaging_plan`.
10. **The second sync's watcher.** It reads GoTo's progress only after its own start, until a
    terminal state (`crates/finder/src/api.rs:1441-1460`). A plan cannot start while a second sync
    or GoTo runs (`busy`), and none can start while a plan runs (D1), so a rest's `done` is never
    read as a second sync's.
11. **No stand-ins pinned.** US3's messages are short until US8, US4 and US9 give them words, and
    US3's scenarios pin only a refusal's words in its message (FR-019), which US9's sentence keeps;
    US8's pin only `Cap the tube before sunrise.` (FR-020) and US4's the `failing` sentence
    (FR-027), which US9 keeps; US5 writes no README; US6's test checks that each of its four tools
    has a bullet; `docs/architecture.md` goes from 50 to 54 tools in US11 alone. No story's test
    pins a value a later story changes.
12. **Words.** "imaging plan", "imaging run", "imaging camera", "finder camera", "scope node",
    "Track", "GoTo" as the glossary has them; never "night plan", "schedule", "sequence", "job"
    or "queue" for the plan, nor "the Pi" alone.
13. **The guard's exceptions.** The plan's own starts (`by` `plan`), Stop, the plan's own stop, a
    stop of the current run, and Track on while `waiting_for_track()` are never refused.
    `motion_refusal` and `edit_session` read the plan without holding its lock across an await.
14. **Test module lines.** US1, US3, US8, US4, US9 and US7 each add one `mod` line to
    `crates/finder/tests/console/main.rs`, and US5, US10 and US11 one each to
    `crates/finder/tests/motion/main.rs`, in alphabetical place; each builds after the one before
    it.
15. **The console rig is copied.** The layout test pins `tests/support/`, so US5's, US10's, US6's
    and US11's test files each build the console rig themselves from `crate::support::goto::Rig`; copy
    it, do not escalate for a shared helper.
16. **`waiting_for_track` lives in US8.** US10's guard reads it and US4 adds the alert and the
    10-minute timer that use it, so it must exist before both: US8 defines it from `run()` and
    `track_on()`.
17. **The rest choice is read once** (decision 8). The end steps decide the rest as they begin
    (the plan's own stop's `rest`, else `rest_at_end`) and keep the decision with the ending, so a
    restart in `resting` makes the same one; `set_rest_at_end` is refused while `resting` or
    `ended`. A list set on an `ended` plan starts with the choice true again. `Plan::stop(rest)`
    follows its own `rest`: the page asks it only when `rest_at_end` is true (079), MCP always.
    US3 builds the end steps with the rest always made; US9 adds the field and the one condition,
    and no US3, US8 or US4 scenario reads `rest_at_end`, so nothing they pin changes.
18. **The camera's hold is one check in two doors** (FR-039). `Imaging::lease` and `take_as` with
    no grant ask the plan first, before every other check, so a test sees the plan's words
    whatever state the camera is in. The imaging run's holder always passes, and the run's own
    hand-offs (`the focus aid`, `the stack`) pass while its run has not ended: hold back those
    two and every real run fails its focus check and its stack, which no scripted test would show
    (cynical review of the rest choice, R1). No route, tool or service gets a check of its own.
    The probe is a closure over a `Weak<Plan>`, so `imaging` does not depend on `plan`'s types
    and no cycle forms.
19. **The live stacking is the view's** (US8). The run in progress's stacking is added when the
    view is built and never to the item: the item's own `stacked_s` grows by the run's stacking
    when the run ends (FR-016), so a read after the end counts it once (US8-S7).
20. **An empty list is a clear, not a plan** (US3). `validate` answers an empty list; `Plan::set`
    with none clears the plan (no view, no file once US7 writes one) and is refused while a plan is
    active, as every set is. The page's last Remove sends it (079).
21. **Stop after every await, and before the rest** (review r3 T1, T2, T4; US2, US3, US8). The
    console's Stop marks the plan before it advances GoTo's Stop count (`api::stop` calls
    `observer_stopped()` before `api::halt`), so the end steps read `stop_count()` before they check
    the mark and hand that count to `rest`: a Stop before the check is seen by the check, one after
    it by `rest_since`, and one during the rest's wait by the rest. A start whose run and Track read
    their Stop generations after a Stop answers `Ok`; the plan then stops that run and Track at
    once, never leaving them to run to `too_low` with the plan ended and the guard lifted. After
    the mark the plan waits for the run to end before the cooler off, since `Imaging::set` refuses
    while the run's stack holds the lease. The script's starts answer at once unless
    `set_start_delay` holds them, so US8-S8 is the only scenario that can show T2.
22. **The halves** (decision 9). Each second half adds to its first and replaces nothing it built.
    US3's view has no `expected`, `disk`, `expected_s` or `short` keys until US8 adds them (absent,
    not empty; nothing reads the view until US5), and its items count the runs that have ended
    until US8 adds the run in progress (US3-S10 reads at once after the start, where both agree);
    US3's end steps read the Stop count and US8 adds the mark's check between the read and the
    rest. US4's `failing` sentence is FR-027's own, which US9's FR-023 keeps. US5's
    `api::edit_session_unguarded` holds today's body with `edit_session` calling it, and US10 adds
    the guard to `edit_session`: until then a move that slips through ends the plan `observer`, the
    final rule for anything the guard misses, and no US5 test pins that a move is allowed. US7's
    `PlanSteps::wind` and `restore_wind` defaults stay for parts with no wind, and US11's console
    parts answer them. US7's test sits under `tests/console/`, so it shares no
    `tests/motion/main.rs` with US10, which may build beside it.

## Risks

- **Runs in the field**: one unattended run lasted 2 h 20 min on 2026-12-15 (M42, 1,194 of 1,194
  subs). The plan multiplies whatever a run does, and that night found two faults it would have
  met with nobody there (N10, N14). Their fix specs land after this spec and before any plan runs
  while nobody is at the scope (decision 11, revised; § Outside the factory).
- **The disk estimate is low** near the zenith on an alt-az mount, where the tracker shortens
  subs (Clarifications).
- **A planet's spans** come from 60 s samples of its moving place; a planet moves too slowly for
  that to matter.
- **Two DeepSeek stories on the README at once** (US6 beside US9): the places are far apart (trap
  7); a collision costs a rebuild.
- **Sizes** (trap 1): after the split no story is over the line; US3 at 99 % sits on it. A factory
  diff over 64 KiB draws a warning, not a refusal (trap 1); log it in the refinement-gaps file if
  one fails on size.
- **A plan set not to rest leaves the tube where it pointed** at dawn, Track off. That is the
  owner's choice (decision 8); the ending's words and alert say to cap the tube, and 078 sends
  them.
- **The console's clock after a power cut** (review r3 T8): a console that boots with no network
  and no clock battery starts from its last saved time, so the before-sunrise test of a restart
  and GoTo's Sun guard would both read a time before sunrise. The field kit's check is in §
  Outside the factory.
- **Cites move** if another spec lands in `goto.rs`, `api.rs`, `tools.rs`, `routes.rs`,
  `run/console.rs` or the README first. The N10 and N14 fix specs follow this spec and likely
  write `run/console.rs` and Track's code: they re-anchor on 077's code, not the other way.

## Builders

Scored on the five factors (the owner, 2026-12-05), with the sizes of trap 1:

| Story | Size | Run/Track state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Tier | Builder |
|---|---|---|---|---|---|---|---|
| US1 | 92 % | the rule every decision rests on; sky arithmetic | 0 | none | no | Sol only | Sol |
| US2 | 70 % | a GoTo move under the existing guards and the Stop count; the cable wind record | 0 | none | `goto.rs` (069, 067) | either | DeepSeek |
| US3 | 99 % | the plan's loop and its safe ending | 0 | none | no | Sol only | Sol |
| US8 | 56 % | the console's Stop after every await; the plan's own stop | 0 | none | no | Sol only | Sol |
| US4 | 50 % | timers on run states, the breaker | 0 | none | no | either | DeepSeek |
| US9 | 62 % | the words, the rest choice | 0 | README with US6 | no | either | DeepSeek |
| US5 | 86 % | the console's parts, Stop's call, the run's own stops, the routes | 0 | none | `api.rs` (076, 073), `run.rs` (073), `run/console.rs` (074) | Sol only | Sol |
| US10 | 41 % | the guard and the camera's hold | 0 | none | `api.rs` (076, 073), `imaging/mod.rs` (075) | Sol only | Sol |
| US6 | 77 % | MCP words over the routes; README rows | 0 | README with US9 | `tools.rs` (076) | either | DeepSeek |
| US7 | 90 % | state across a restart, carrying on by itself, Stop's mark kept | 0 | none | no | Sol only | Sol |
| US11 | 43 % | the console's file and wind, the rest choice's route, the docs | 0 | none | `api.rs`, `main.rs` (062) | either | DeepSeek |

The Sol-only list: **US1, US3, US8, US5, US10 and US7** (the owner's D4 and G1, carried through the
split by decision 9: the rule, the core, the Stop, the guard and the restart). DeepSeek V4.1 Flash
1214 (`persona: deepseek-implementer`) builds US2, US4, US9, US6 and US11 (decision 10: the owner
for US4, US9 and US11; the seat applied the same answer to US2 and US6). No wave readies more than
two DeepSeek stories: US2 starts beside US1 (Sol); US4 beside US5 (Sol); US9 and US6 may build at
once (two, the cap) beside US10 (Sol); US11 builds last. Ready stories start in spec.md's order.
The exception the owner allowed (D4) passes to US9 and US6, which build side by side and both
write `crates/finder/README.md`, in places trap 7 keeps apart.

## Prerequisites before this spec is flipped to `ready`

1. The owner's checks (research note § 9, decision 1): one unattended run of 2 h or more on a field
   night: met (2026-12-15, M42, 2 h 20 min, 1,194 of 1,194 subs). The bench `kill -9` of the scope
   node during a slow move no longer gates the flip (the owner, 2026-12-17): it runs first thing at
   the next field session and before any plan runs while nobody is at the scope (§ Outside the
   factory); `StartLimitIntervalSec=0` is already set. The one-night ntfy trial gates 078, not this
   spec. Met.
2. The owner answers D1 to D7 and owner approval 1: met (2026-12-14; D2 the owner's own answer,
   D6 replaced by F2). Decisions 9 to 12: met (2026-12-17).
3. Cynical review round 1, folded: met (2026-12-14, R1 to R34; R8 checked and set aside).
   Round 2 (the owner's E1), folded: met (2026-12-14, R1 to R32; R26 answered as G1).
4. PR #602 (the research note) has merged, so the spec's citations of it resolve on `main`: met
   (64bd141d, re-anchored).
5. A narrow third review at flip time, on the two round-2 blocker fixes and US3's size (the
   owner's G2): met (review r3, 2026-12-17: 1 blocker, 6 major, 8 minor, with the 2026-12-15
   field night; folded the same evening at 0a57d1cd).
6. The page's amendment (decision 8), agreed in 079's doc on 2026-12-14, folded: met. One narrow
   review of the rest choice across this amendment and spec 079, before either merges (the
   owner, 079's doc E3): run and folded (2026-12-14; 2 blockers, 5 major, 12 minor; the
   disposition is in the review folder). The three owner questions it raised (079's doc D10 to
   D12) were agreed as recommended on 2026-12-14: met.
7. Fix specs for N10 (a run's own centring read as a push ends the run `pushed_away`) and N14
   (Track's wobble after due south): no longer a flip gate (the owner revised decision 11 on
   2026-12-17, "Flip 077"). They land after this spec, re-anchored on its code, and before any
   plan runs while nobody is at the scope (§ Outside the factory). Met.

## Outside the factory

- **The bench `kill -9`** (research note § 9, decision 1; the owner, 2026-12-17): kill the scope
  node during a slow move, first thing at the next field session and before any imaging plan
  runs while nobody is at the scope; `StartLimitIntervalSec=0` is already set. A safety check,
  not a flip gate.
- **No unattended plan before the N10 and N14 fixes** (the owner, 2026-12-17, decision 11
  revised): until the fix specs for N10 (a run's own centring read as a push) and N14 (Track's
  wobble after due south) have landed on the Pi and the bench `kill -9` has passed, an imaging
  plan runs only with someone at the scope. N10 would end a plan early and rest the tube; N14
  costs data; neither moves the tube unsafely.
- **The field kit's clock** (review r3 T8): the Pi 5 rig's real-time clock has its battery fitted,
  so a console that boots after a power cut with no network reads the right time. A restart's
  before-sunrise test (FR-035) and GoTo's Sun guard both read that clock; a mount that lost power
  too refuses every GoTo until a new sync (`crates/finder/src/goto.rs:913`). Refusing to resume
  unless the clock is synchronised was not taken (the seat, 2026-12-17).
- **The ntfy trial** gates 078 only; until 078 lands the plan's alerts reach no one, and its view
  is the night's record.

## Refinement Record

Drafted on 2026-12-14 against `main` at 69b55289, cynical review round 1 and the owner's answers
folded the same day, re-anchored at 64bd141d; the page's amendment (decision 8) folded the same
evening at bb1dee2f, which changed no code since 64bd141d; review round 3 and the owner's answers
of 2026-12-17 folded at 0a57d1cd, which changed no code either, splitting US3, US4, US5 and US7
into US3 and US8, US4 and US9, US5 and US10, US7 and US11 (decision 9); nothing built or run (§
What was read). Writes come from the task text. Each story that first
writes an existing file names the landed spec story that last wrote it on `main` (`merge_order`;
every such spec is in `depends_on_landed`). Later stories of this spec that write a file an
earlier one wrote follow it through their `depends_on_merged` edges. Stories that build side by
side and write one file name each other with `disposition: concurrent`, matching spec.md § Work
Graph's `concurrent_with`. Every choice the record rests on is an owner decision or approval in
spec.md, open until the flip.

```yaml
version: 1
reviewed_revision: 0a57d1cd
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers one span whose rise is within 1 s of 5,500 and whose set is within 1 s of 14,500."
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers one span, exactly (8,000, 12,000)."
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers two spans, within 1 s of (4,500, 5,500) and (14,500, 15,500)."
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "its end is within 120 s of 1,768,560,246 and its sunrise within 120 s of 1,768,565,971, and goto::sun_horizontal's altitude is under −18° at the end less 60 s and over −18° at the end plus 60 s."
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it refuses with the words the night is over: astronomical dawn has passed."
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it refuses with the words the Sun does not reach 18° below the horizon in the next 24 hours."
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "every span's set before T + 30,000 is a time where finder::sky::alt_az of M42's place gives 16° or more at the set less 2 s and under 16° at the set plus 2 s, and every rise after T is a time where it gives under 16° at the ..."
        decision: "spec.md:US1-S7"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers start item 1 (B) with duration_s 3,600 and keep_subs true."
        decision: "spec.md:US1-S8"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers start item 0 (A)."
        decision: "spec.md:US1-S9"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers start item 0 (A); and with B's span (T − 3,600, T + 540) instead, it answers start item 1 (B) with duration_s 3,600."
        decision: "spec.md:US1-S10"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers end; and with 3,300 s stacked it answers start item 0 with duration_s 300."
        decision: "spec.md:US1-S11"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers start item 1 (B); and when B's last start was turn 2, it answers start item 0 (A)."
        decision: "spec.md:US1-S12"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers start item 0 (A)."
        decision: "spec.md:US1-S13"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers wait until T + 1,800; and when its only span is (T + 29,600, T + 40,000), it answers end."
        decision: "spec.md:US1-S14"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers start item 0 with duration_s 43,200 and no subs; and given instead one sub-count item of 200 subs with 50 stacked and span (T − 600, T + 6,000), it answers start item 0 with subs 150 and duration_s 43,200."
        decision: "spec.md:US1-S15"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers two runs: item 1 from T, stacking from T + 240, to T + 3,840, until share; then item 0 from T + 3,840, stacking from T + 4,080, to T + 7,200, until set; item 0's expected stacking is 3,120 s and it is short, item ..."
        decision: "spec.md:US1-S16"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers 22,024,000,000; and with neither keeping its subs it answers 12,040,000,000."
        decision: "spec.md:US1-S17"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it answers 32,472,192 and 8,118,048."
        decision: "spec.md:US1-S18"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "{'items':[{'target':'M42','duration_s':3600},{'target':'M45','until_set':true,'keep_subs':false},{'target':'NGC 752','subs':200}]} answers three items whose targets are M42, M45 and NGC 752 as typed and whose names are M42, ..."
        decision: "spec.md:US1-S19"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "it holds the entry **Imaging plan**:, after **Imaging run**:, with the texts a list of imaging targets for one night, starts one imaging run at a time, of the targets up now, the one that sets soonest, and an _Avoid_: line ..."
        decision: "spec.md:US1-S20"
    preserved_behavior:
      - "GLOSSARY.md's other entries unchanged: the eleven test files that read it (aim_held.rs:305, planets.rs:125, nudge.rs:215 among them) pass unchanged"
      - "the imaging run, GoTo, Track and the ephemeris are unchanged: the rule only reads sky::alt_az, ephemeris::next_times and targets::find"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_rule::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/rule.rs
      - GLOSSARY.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_plan_rule.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US4
        disposition: merge_order
        reason: "077 depends_on_landed 075, whose US4 last changed imaging/mod.rs (b24b3b50)"
      - path: GLOSSARY.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US2
        disposition: merge_order
        reason: "077 depends_on_landed 075, whose US2 last changed GLOSSARY.md (e56cc82d)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: merge_order
        reason: "077 depends_on_landed 076, whose US2 last changed tests/console/main.rs (b00b88be)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/motion/goto/rest.rs
        status: new
        disposition: add
        assertion: "it answers Ok, both axes of the simulated mount are still, the simulated telescope's true altitude is within 0.5° of 16° and its true azimuth within 1° of 0° (or 360°), and GoTo's progress reads done with correction 0."
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/motion/goto/rest.rs
        status: new
        disposition: add
        assertion: "it answers Err('Sun is up') and neither axis has moved."
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/motion/goto/rest.rs
        status: new
        disposition: add
        assertion: "it answers Err('the night has no sync yet')."
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/motion/goto/rest.rs
        status: new
        disposition: add
        assertion: "it answers Err('target is below the minimum altitude at arrival') and neither axis has moved."
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/motion/goto/rest.rs
        status: new
        disposition: add
        assertion: "the rest answers an Err whose words are GoTo's progress reason, GoTo's progress reads halted or failed, and both axes are still within 3 s."
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/motion/goto/rest.rs
        status: new
        disposition: add
        assertion: "no finder camera frame is waited for after the move ends: the rest answers within 2 s of both axes stopping."
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/motion/goto/rest.rs
        status: new
        disposition: add
        assertion: "it answers Ok, not the mount is already moving, and the simulated telescope's true altitude is within 0.5° of 16°."
        decision: "spec.md:US2-S7"
      - path: crates/finder/tests/motion/goto/rest.rs
        status: new
        disposition: add
        assertion: "it is 1.0; and after a sync with minimum altitude 15°, a GoTo to M42 placed at 15.3° by rig.site_for_altitude('M42', 15.3) (as crates/finder/tests/motion/goto/refusals.rs:66 places it at 15.2°) is refused with approach would ..."
        decision: "spec.md:US2-S8"
      - path: crates/finder/tests/motion/goto/rest.rs
        status: new
        disposition: add
        assertion: "the second reading's travel_deg is 300 within 0.01; and when instead a copy with travel_deg 300 and its night changed by 86,400 s is given, the second reading's travel is the first reading's."
        decision: "spec.md:US2-S9"
      - path: crates/finder/tests/motion/goto/rest.rs
        status: new
        disposition: add
        assertion: "the rest answers Err('the observer stopped it') and the simulated telescope's true altitude never comes within 5° of 16° in the next 60 s; and once both axes are still, rest_since(n, 16.0, 0.0) with n read from stop_count() ..."
        decision: "spec.md:US2-S10"
    preserved_behavior:
      - "GoTo to a target and the second sync keep every guard and word: tests/motion/goto/* pass unchanged"
      - "Stop cancels a GoTo as before: tests/motion/stop/* pass unchanged"
      - "GoTo's own wind keeping resets each night as today when nothing is restored (goto.rs:800-805)"
    checks:
      development:
        - "cargo nextest run -p finder --test motion goto::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/goto.rs
      - crates/finder/tests/motion/goto/mod.rs
      - crates/finder/tests/motion/goto/rest.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/goto.rs
        other_spec: 069-observe-shows-one-target-first
        other_story: US9
        disposition: merge_order
        reason: "077 depends_on_landed 069, whose US9 last changed goto.rs (a81a7261)"
      - path: crates/finder/tests/motion/goto/mod.rs
        other_spec: 069-observe-shows-one-target-first
        other_story: US9
        disposition: merge_order
        reason: "077 depends_on_landed 069, whose US9 last changed tests/motion/goto/mod.rs (a81a7261)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "the script's calls are, in order, start M45 duration_s=1800 keep_subs=true, start M42 duration_s=3600 keep_subs=true, track_off, rest 16 0 and cooler_off; the view's ended.reason is done, at T + 5,640 within 2 s; and M42's ..."
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "at T + 30,000 within 2 s (the scripted night's end) the calls after the start are stop_run, track_off, rest 16 0 and cooler_off; ended.reason is night_end; and M42's stacked_s is within 2 s of 29,880."
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "at T + 1,000 the view's state is waiting with next.at T + 1,800 and no start call has been made, and at T + 1,802 the calls hold start M42 duration_s=3600 keep_subs=true."
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "no second start is made before T + 24,999, a second start M42 duration_s=43200 keep_subs=true is made at T + 25,000 within 2 s, and after the night's end M42's runs is 2 and failures 0."
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "the first start is M45, the second is M42, and M45's failures is 1."
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "ended.reason is refused, ended.message holds the imaging camera is not ready, and the calls after the start are track_off, rest 16 0 and cooler_off."
        decision: "spec.md:US3-S6"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "ended.reason is observer and the calls end track_off, rest 16 0, cooler_off; and the same holds when the run ends stopped with no call of plan.observer_stopped()."
        decision: "spec.md:US3-S7"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "ended.rested is false and cooler_off is still called after the failed rest; and with the rest made, ended.rested is true."
        decision: "spec.md:US3-S8"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "each is refused with 409 and the words, in order, no imaging plan is set, an imaging plan is running: stop it first, an imaging run is running: stop it first and the night is over: astronomical dawn has passed, and no start ..."
        decision: "spec.md:US3-S9"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "it starts, and M42's stacked_s, runs and failures read 0 at once after the start."
        decision: "spec.md:US3-S10"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "the view's items hold, in order, duration_s 3600 and no key until_set or subs; until_set true and no key duration_s or subs; and subs 200 and no key duration_s or until_set."
        decision: "spec.md:US3-S11"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: new
        disposition: add
        assertion: "it answers no view, plan.view() is none and plan.start is refused with no imaging plan is set; and given no items while a plan runs, it is refused 409 with an imaging plan is running: stop it first and the plan runs on."
        decision: "spec.md:US3-S12"
    preserved_behavior:
      - "imaging_plan_rule:: (US1) passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_run:: imaging_plan_rule::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/script.rs
      - crates/finder/src/imaging/plan/console.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_plan_run.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: new
        disposition: add
        assertion: "a focus_pause alert whose message holds going on anyway in 5 minutes is in the view at T + 60 within 2 s, no go_anyway call is made before T + 359, and a go_anyway call is made at T + 360 within 2 s."
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: new
        disposition: add
        assertion: "the view holds a waiting_for_track alert whose message holds Turn Track on within 10 minutes and whose at is T + 600 within 2 s, the script's timed calls record one stop_run at T + 1,200 within 2 s and none before T + 1,199, ..."
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: new
        disposition: add
        assertion: "no stop_run call is made before T + 1,599, one is made at T + 1,600 within 2 s, and the view holds two waiting_for_track alerts."
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: new
        disposition: add
        assertion: "a track_off call follows at once, the view's state is paused and a plan_paused alert is in it; no start call is made before P + 899; the third start is made at P + 900 within 2 s; and after it saves its stack the state is ..."
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: new
        disposition: add
        assertion: "starts are made at P + 900, P + 1,800, P + 2,700, P + 3,600, P + 4,500 and P + 5,400, each within 2 s, and after the run started at P + 5,400 ends, ended.reason is failing, ended.message holds No run saved a stack for 90 ..."
        decision: "spec.md:US4-S5"
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: new
        disposition: add
        assertion: "no track_off call has been made and the state is not paused."
        decision: "spec.md:US4-S6"
    preserved_behavior:
      - "imaging_plan_run:: and imaging_plan_stops:: pass unchanged: a plan with no pause and fewer than two failures in a row behaves as US3 and US8 built it, and FR-020's words stay"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_failing:: imaging_plan_stops:: imaging_plan_run::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/script.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_plan_failing.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/motion/imaging_plan.rs
        status: new
        disposition: add
        assertion: "it answers 200 with the JSON null."
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/motion/imaging_plan.rs
        status: new
        disposition: add
        assertion: "it answers 200 with a view whose state is ready, whose items are named M42 and M45, whose night.end is within 120 s of 1,768,560,246, whose expected holds at least one run, whose disk.free_bytes is a number over 0 and whose ..."
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/motion/imaging_plan.rs
        status: new
        disposition: add
        assertion: "the view's first expected run starts at a time where finder::sky::alt_az of M3's place at the site gives under 16° at that time less 2 s and 16° or more at that time plus 2 s."
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/motion/imaging_plan.rs
        status: new
        disposition: add
        assertion: "it answers 200 with a state of running or waiting, and within 2 s the session's target (GET /api/session) is the target the plan's current names and the run's script has been asked to point."
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/motion/imaging_plan.rs
        status: new
        disposition: add
        assertion: "the plan's ended.reason is stopped within 2 s, ended.rested is false, and the simulated mount's axes, once still, stay within 0.1° of where they stopped for 60 s."
        decision: "spec.md:US5-S5"
      - path: crates/finder/tests/motion/imaging_plan.rs
        status: new
        disposition: add
        assertion: "within 120 s the plan's ended.reason is done, ended.rested is true, both axes of the simulated mount are still, and the simulated telescope's true altitude is within 0.5° of 16° and its azimuth within 1° of 0° (or 360°)."
        decision: "spec.md:US5-S6"
      - path: crates/finder/tests/motion/imaging_plan.rs
        status: new
        disposition: add
        assertion: "it answers 200, and within 120 s ended.reason is plan_stopped, ended.rested is true and the simulated telescope's true altitude is within 0.5° of 16°; with {'rest':false} instead, ended.rested is false and the simulated ..."
        decision: "spec.md:US5-S7"
      - path: crates/finder/tests/motion/imaging_plan.rs
        status: new
        disposition: add
        assertion: "it answers 409 with the JSON error the imaging camera is held by the focus aid, GET /api/imaging/plan's state is still ready, and the simulated mount's axes stay within 0.1° of where they were for 60 s."
        decision: "spec.md:US5-S8"
    preserved_behavior:
      - "with no plan built, api::stop, api::halt and edit_session answer as before, and the run's own stops do what api::stop did: every motion, stop, session and mcp test passes unchanged"
      - "the run's By::Page and By::Mcp keep their words and tool words"
    checks:
      development:
        - "cargo nextest run -p finder --test motion imaging_plan::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
        - "owner approval 1: Cargo.toml and Cargo.lock (Principle IV)"
    writes:
      - crates/finder/src/imaging/plan/console.rs
      - crates/finder/src/imaging/run.rs
      - crates/finder/src/imaging/run/console.rs
      - crates/finder/src/api.rs
      - crates/finder/src/imaging/routes.rs
      - crates/finder/src/main.rs
      - crates/finder/Cargo.toml
      - Cargo.lock
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/motion/imaging_plan.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/run.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US3
        disposition: merge_order
        reason: "077 depends_on_landed 073, whose US3 last changed imaging/run.rs (d1b2265a)"
      - path: crates/finder/src/imaging/run/console.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US1
        disposition: merge_order
        reason: "077 depends_on_landed 074, whose US1 last changed run/console.rs (1af209c8)"
      - path: crates/finder/src/api.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US3
        disposition: merge_order
        reason: "077 depends_on_landed 076, whose US3 last changed api.rs (9a2b6850)"
      - path: crates/finder/src/imaging/routes.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US1
        disposition: merge_order
        reason: "077 depends_on_landed 072, whose US1 last changed imaging/routes.rs (129d24b1)"
      - path: crates/finder/src/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "077 depends_on_landed 062, whose US15 is the last spec story to change main.rs (11e7c64f); the later #525 was no spec's"
      - path: crates/finder/Cargo.toml
        other_spec: 047-console-uses-the-database-that-fits
        other_story: US1
        disposition: merge_order
        reason: "077 depends_on_landed 047, whose US1 is the last spec story to change finder's Cargo.toml (d3f8bd0f); later changes were no spec's"
      - path: Cargo.lock
        other_spec: 047-console-uses-the-database-that-fits
        other_story: US1
        disposition: merge_order
        reason: "077 depends_on_landed 047, whose US1 is the last spec story to change Cargo.lock (d3f8bd0f); later refreshes were no spec's"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US2
        disposition: merge_order
        reason: "077 depends_on_landed 074, whose US2 last changed tests/motion/main.rs (0a622dae)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: new
        disposition: add
        assertion: "it lists set_imaging_plan, get_imaging_plan, start_imaging_plan and stop_imaging_plan; get_imaging_plan's readOnlyHint is true and the other three's is not; start_imaging_plan's input schema has an optional boolean anyway; and ..."
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: new
        disposition: add
        assertion: "the tool's structured result is {'plan': ...} whose plan equals the route's body in every key but disk.free_bytes; and called with {'items':[]} after that, its structured result is {'plan': null} and GET /api/imaging/plan ..."
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: new
        disposition: add
        assertion: "its structured result is {'plan': null}; and after set_imaging_plan its plan equals the body of GET /api/imaging/plan read at the same instant, but disk.free_bytes."
        decision: "spec.md:US6-S3"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: new
        disposition: add
        assertion: "it answers {'started':false,'warnings':[...]} whose warnings name imaging_focus, and the plan's state stays ready; and called with {'anyway':true} it starts the plan."
        decision: "spec.md:US6-S4"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: new
        disposition: add
        assertion: "its plan's state is resting or ended at once, and within 120 s ended.reason is plan_stopped and ended.rested is true; and called with {} it answers a tool error with the words rest must be true or false."
        decision: "spec.md:US6-S5"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: new
        disposition: add
        assertion: "it holds the line The imaging plan has tools of its own: before ### MCP under WSL2, and a bullet for each of set_imaging_plan, get_imaging_plan, start_imaging_plan and stop_imaging_plan after that line, the one for ..."
        decision: "spec.md:US6-S6"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: new
        disposition: add
        assertion: "it holds the rows | \\GET /api/imaging/plan\\ |, | \\PUT /api/imaging/plan\\ |, | \\POST /api/imaging/plan/start\\ | and | \\POST /api/imaging/plan/stop\\ |, the text an imaging plan is running: stop it first, and by (page, mcp or plan)."
        decision: "spec.md:US6-S7"
    preserved_behavior:
      - "every existing tool keeps its name, arguments and description: mcp tests pass unchanged"
      - "The imaging camera has sixteen tools of its own and the alignment paragraph keep their order (imaging_align.rs:194-208)"
    checks:
      development:
        - "cargo nextest run -p finder --test mcp imaging_plan:: imaging_align::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/mcp/main.rs
      - crates/finder/tests/mcp/imaging_plan.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: merge_order
        reason: "077 depends_on_landed 076, whose US2 last changed mcp/tools.rs (b00b88be)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US2
        disposition: merge_order
        reason: "077 depends_on_landed 072, whose US2 last changed tests/mcp/main.rs (c6e7367c)"
      - path: crates/finder/README.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US9
        disposition: concurrent
        reason: "US6 adds its list before ### MCP under WSL2, four § API rows and the by word; US9 writes the end of the file (trap 7)"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: new
        disposition: add
        assertion: "it is JSON with format imaging-plan/1, state running, the item M42 with its share, rest_at_end true and wind {'travel_deg':120.0}."
        decision: "spec.md:US7-S1"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: new
        disposition: add
        assertion: "within 2 s the file's wind is {'travel_deg':170.0}; and a change to {'travel_deg':180.0} after that is not written (under 45° from the last write)."
        decision: "spec.md:US7-S2"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: new
        disposition: add
        assertion: "its current holds stacking_since T + 120 and a stacked_s within 60 of 180 and of 1,200 respectively."
        decision: "spec.md:US7-S3"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: new
        disposition: add
        assertion: "its alerts end with a restarted alert whose message holds The console restarted while the imaging plan ran; it carries on., the new script's calls hold restore_wind once, M42's stacked_s is 1,200, stacked_subs 120, runs 1 and ..."
        decision: "spec.md:US7-S4"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: new
        disposition: add
        assertion: "starts are tried at the restart plus 60 s, 120 s and 180 s, each within 2 s, and the plan does not end refused; and with every start refused, the plan ends refused at the restart plus 360 s within 2 s, its calls ending ..."
        decision: "spec.md:US7-S5"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: new
        disposition: add
        assertion: "the calls are track_off, rest 16 0 and cooler_off, no start call is made, and ended.reason is plan_stopped."
        decision: "spec.md:US7-S6"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: new
        disposition: add
        assertion: "each comes back in that state with no restarted alert and no call; and given a file whose plan was running with a saved sunrise of T + 34,000, when a plan rig is built on it with its clock at T + 40,000, **Then** its state is ..."
        decision: "spec.md:US7-S7"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: new
        disposition: add
        assertion: "the file holds rest_at_end false and the second plan's view has rest_at_end false; and after plan.set is given no items on the second rig, the file is gone."
        decision: "spec.md:US7-S8"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: new
        disposition: add
        assertion: "the calls are track_off and cooler_off, with no rest, and ended.rested is false."
        decision: "spec.md:US7-S9"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: new
        disposition: add
        assertion: "the only call is cooler_off and ended.rested is false; given a file whose plan was running M42 with the console's Stop marked, the only call is cooler_off, no start call is made in 120 s and ended.reason is stopped; and on a ..."
        decision: "spec.md:US7-S10"
    preserved_behavior:
      - "a plan with no file behaves as US3, US8, US4 and US9 built it: imaging_plan_run::, imaging_plan_stops::, imaging_plan_failing:: and imaging_plan_words:: pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_restart::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/store.rs
      - crates/finder/src/imaging/plan/script.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_plan_restart.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US8:
    tests:
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        status: new
        disposition: add
        assertion: "ended.reason is stopped, the only call that follows the mark is cooler_off, made 10 s or more after the mark (once the run has ended), ended.rested is false, and ended.message holds Cap the tube before sunrise.; and with a ..."
        decision: "spec.md:US8-S1"
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        status: new
        disposition: add
        assertion: "it answers at once with a view whose state is resting, and within 120 s the calls after the start are stop_run, track_off, rest 16 0 and cooler_off, ended.reason is plan_stopped and ended.rested is true; and with ..."
        decision: "spec.md:US8-S2"
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        status: new
        disposition: add
        assertion: "the view's state is ready, its expected holds two runs, the first for M45, and its night.end is T + 30,000 and night.sunrise T + 34,000; and while the first run stacks, its expected starts with that run and holds a run for M42 ..."
        decision: "spec.md:US8-S3"
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        status: new
        disposition: add
        assertion: "it is true; and with the script's Track on it is false."
        decision: "spec.md:US8-S4"
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        status: new
        disposition: add
        assertion: "the calls after the start are stop_run and cooler_off alone, with no track_off and no rest; ended.reason is plan_stopped, ended.rested is false, and ended.message holds Cap the tube before sunrise."
        decision: "spec.md:US8-S5"
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        status: new
        disposition: add
        assertion: "each item of the view holds expected_s, a number, and short, true or false; every run in expected holds the keys item, start, stacking_from, end and until; and its disk holds need_bytes, a number, and free_bytes ..."
        decision: "spec.md:US8-S6"
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        status: new
        disposition: add
        assertion: "M45's stacked_s is within 2 of 880 and its stacked_subs is 88, the run in progress counted; and after end_run('duration_limit', true) at T + 1,000, M45's stacked_s is still within 2 of 880 and its runs is 1."
        decision: "spec.md:US8-S7"
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        status: new
        disposition: add
        assertion: "the calls after the start are stop_run, track_off and cooler_off, with no rest, and ended.reason is stopped; and with that start refused instead (the scope node is not connected), the only call after the start is cooler_off ..."
        decision: "spec.md:US8-S8"
    preserved_behavior:
      - "imaging_plan_run:: (US3) passes unchanged: with no Stop and no plan's own stop the plan behaves as US3 built it, and US3-S10 reads its counts at once after the start"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_stops:: imaging_plan_run::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/script.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_plan_stops.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US9:
    tests:
      - path: crates/finder/tests/console/imaging_plan_words.rs
        status: new
        disposition: add
        assertion: "ended.message holds The rest move failed: Sun is up. Cap the tube before sunrise., and the view's alerts hold, in order, a plan_ended alert and a rest_failed alert, each with at and message."
        decision: "spec.md:US9-S1"
      - path: crates/finder/tests/console/imaging_plan_words.rs
        status: new
        disposition: add
        assertion: "ended.message holds Every target has had its share, or none can run again tonight and The telescope rests due north at 16°, with the cooler off., and alerts holds one plan_ended alert; when the script's cooler is set to fail ..."
        decision: "spec.md:US9-S2"
      - path: crates/finder/tests/console/imaging_plan_words.rs
        status: new
        disposition: add
        assertion: "it holds, after the heading ## An imaging plan (the last section, after ### Field checklist: the first imaging run), the texts starts one imaging run at a time, it starts the one that sets soonest, A target whose run failed ..."
        decision: "spec.md:US9-S3"
      - path: crates/finder/tests/console/imaging_plan_words.rs
        status: new
        disposition: add
        assertion: "the script's calls are, in order, start M42 duration_s=3600 keep_subs=true, track_off and cooler_off; ended.rested is false; ended.message holds The plan was set not to rest the telescope: Track and the cooler are off, and the ..."
        decision: "spec.md:US9-S4"
      - path: crates/finder/tests/console/imaging_plan_words.rs
        status: new
        disposition: add
        assertion: "it is refused 409 with no imaging plan is set; with M42 set, the view's rest_at_end is true, set_rest_at_end(false) answers a view whose rest_at_end is false, and a second plan.set of M42 and M45 keeps it false; and with that ..."
        decision: "spec.md:US9-S5"
      - path: crates/finder/tests/console/imaging_plan_words.rs
        status: new
        disposition: add
        assertion: "the calls after the start are stop_run, track_off, rest 16 0 and cooler_off, and ended.rested is true: the stop's own rest decides."
        decision: "spec.md:US9-S6"
      - path: crates/finder/tests/console/imaging_plan_words.rs
        status: new
        disposition: add
        assertion: "the first is refused 409 with the imaging plan is ending or has ended, and the set answers a view whose state is ready and whose rest_at_end is true: a list set on an ended plan starts resting again."
        decision: "spec.md:US9-S7"
    preserved_behavior:
      - "imaging_plan_run::, imaging_plan_stops:: and imaging_plan_failing:: pass unchanged: a plan with rest_at_end true behaves as US3, US8 and US4 built it, and the words of FR-019, FR-020 and FR-027 stay"
      - "the README's sections before ## An imaging plan unchanged: every test that reads the README passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_words:: imaging_plan_failing:: imaging_plan_stops::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/script.rs
      - crates/finder/README.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_plan_words.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/README.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US2
        disposition: merge_order
        reason: "077 depends_on_landed 076, whose US2 last changed README.md (b00b88be); the later #601 was no spec's"
      - path: crates/finder/README.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US6
        disposition: concurrent
        reason: "US6 adds its list before ### MCP under WSL2 and four § API rows after line 492 and the by word at 2412; US9 writes the end of the file (trap 7)"
    open_questions: []
  US10:
    tests:
      - path: crates/finder/tests/motion/imaging_plan_guard.rs
        status: new
        disposition: add
        assertion: "each answers 409 (a tool error over MCP) with the words an imaging plan is running: stop it first, and the session's target is unchanged."
        decision: "spec.md:US10-S1"
      - path: crates/finder/tests/motion/imaging_plan_guard.rs
        status: new
        disposition: add
        assertion: "it does not answer with the words an imaging plan is running: stop it first."
        decision: "spec.md:US10-S2"
      - path: crates/finder/tests/motion/imaging_plan_guard.rs
        status: new
        disposition: add
        assertion: "each lease is refused with status 409 and the words an imaging plan is running: stop it first, and each route answers 409 with the JSON error an imaging plan is running: stop it first; a lease for the imaging run is granted ..."
        decision: "spec.md:US10-S3"
    preserved_behavior:
      - "with no plan built, motion_refusal, edit_session, Imaging::lease and single frames answer as before: imaging_lease.rs and every motion, session, lease, frame, focus, calibration, stack and alignment test pass unchanged (FR-030, FR-039)"
      - "motion imaging_plan:: (US5) passes unchanged: the plan's own starts and target changes pass the guard"
    checks:
      development:
        - "cargo nextest run -p finder --test motion imaging_plan_guard:: imaging_plan::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/imaging/plan/console.rs
      - crates/finder/src/api.rs
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/motion/imaging_plan_guard.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US11:
    tests:
      - path: crates/finder/tests/motion/imaging_plan_kept.rs
        status: new
        disposition: add
        assertion: "its GoTo's wind travel is 300° within 0.01°; and with the plan file's wind.night changed by 86,400 s before the second rig is built, it is not restored; and while the plan runs on the second rig, POST /api/imaging/frame ..."
        decision: "spec.md:US11-S1"
      - path: crates/finder/tests/motion/imaging_plan_kept.rs
        status: new
        disposition: add
        assertion: "the README holds the text After a console restart the plan carries on by itself and the row | \\PUT /api/imaging/plan/rest_at_end\\ |; docs/architecture.md holds 54 tools and no longer 50 tools; and neither docs page holds still ..."
        decision: "spec.md:US11-S2"
      - path: crates/finder/tests/motion/imaging_plan_kept.rs
        status: new
        disposition: add
        assertion: "it answers 200 with a view whose rest_at_end is false, and GET /api/imaging/plan then answers the same; with the plan started, {'rest_at_end':true} answers 200 with a view whose rest_at_end is true and whose state is running ..."
        decision: "spec.md:US11-S3"
    preserved_behavior:
      - "a console with no plan file behaves as US5, US10 and US6 built it: motion imaging_plan::, imaging_plan_guard:: and mcp imaging_plan:: pass unchanged"
      - "the six safety-page sentences of pairing_docs.rs:120-128 stay"
    checks:
      development:
        - "cargo nextest run -p finder --test motion imaging_plan_kept::"
        - "cargo nextest run -p finder --test console pairing_docs::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan/console.rs
      - crates/finder/src/api.rs
      - crates/finder/src/imaging/routes.rs
      - crates/finder/src/main.rs
      - crates/finder/README.md
      - docs/architecture.md
      - docs/safety-and-security.md
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/motion/imaging_plan_kept.rs
    no_write_reason: ""
    shared_writes:
      - path: docs/architecture.md
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US10
        disposition: merge_order
        reason: "077 depends_on_landed 062, whose US10 last changed docs/architecture.md (f1f3b216)"
      - path: docs/safety-and-security.md
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US4
        disposition: merge_order
        reason: "077 depends_on_landed 056, whose US4 is the last spec story to change the safety page (c9b24804); #441 and #601 were no spec's"
    open_questions: []
```
