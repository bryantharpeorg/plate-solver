# Implementation Plan: A GoTo Lands Where It Measures, and Says When the Telescope Did Not Follow

**Branch**: `067-goto-lands-where-it-measures` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: `specs/067-goto-lands-where-it-measures/spec.md`

## Summary

A GoTo today plans each slew to the target's place when the planner expects the move to
end, stops the axes, and measures the error on the first frame to start 0.5 s after
they stop. With the field night's timing that frame's mid-exposure is 4 to 5 s after the
aim, and near the celestial equator the sky's 60″ to 75″ of motion meanwhile keeps every
correction just over the 1′ done line. This plan holds one rule: **a GoTo judges each
move by where it left the telescope against where it aimed it, and by how far the counts
turned against how far the telescope went**. US1 plans each slew to the target's place
at the expected mid-exposure of its measuring frame, read from the live loop's cadence
and the last move's overrun, and judges each solve at the moment aimed for: a telescope
at rest turns with the Earth, so its place then is the solve's with its right ascension
moved by the sidereal turn between them. US2 compares each move's turn of the axes, as
the pointing model maps the counts, with the solved telescope's move, from twice what
the counts may turn without the telescope, and ends a GoTo or a second sync the
telescope did not follow, naming the axis. US3 lets the page's GoTo with Track on hand
Track the target and splits the error into its east and north parts. US4 serves the
counted pointing and the move's destination and distance to go, and writes the README
and the glossary. No new motion, route, tool or support file, and no page file; four
stories, each built on the probe and measured (§ Plan traps 2).

## Technical Context

**Language/Version**: Rust (the workspace's toolchain, MSRV 1.96), as today.

**Primary Dependencies**: none new. No `Cargo.toml`, `Cargo.lock`, `package.json` or
`package-lock.json` change.

**Storage**: none. Nothing new is kept in the session's state file.

**Testing**: `cargo nextest` (the motion test binary and `goto.rs`'s unit tests), under
the `lint` and `test` gates. No page file changes, so the page's commands run on
`main`'s page.

**Target Platform**: the console, as today; the scope node, the simulator and the
pointing model are not changed.

**The measuring time** (US1). The live loop's reports give each frame's id and
mid-exposure on the console's clock; the GoTo's observer, which already reads every
report (`crates/finder/src/goto.rs:646`), keeps the newest one's id and time and the
seconds a frame between it and the one before (`every`). A plan's move ends, by the
planner's estimate, at `end = start + estimate`. The measuring time is then: `settled =
end + lag_per_leg × legs + 0.5 s + 0.25 s`, where `legs` is the plan's waypoints (two for
a correction, its approach and destination) and `lag_per_leg` the last move's run beyond
its estimate a waypoint, not below 0; the first frame of the cadence to start at or after
`settled` starts at `s = (mid − exposure/2) + max(1, ⌈(settled − (mid − exposure/2)) /
every⌉) × every`, and the measuring time is `s + exposure/2`. With no cadence yet it is
`settled + exposure/2`. The planner's estimates of the move
(`crates/finder/src/goto.rs:427` to `crates/finder/src/goto.rs:513`) each read the place
at that time for their own estimate and waypoints, as they read the place at `start +
estimate` today.

**The judging** (US1). A move is judged by where it left the telescope against where it
aimed it. A telescope at rest keeps its place on the ground, so its right ascension
grows by the Earth's turn against the stars, 360.985647° a day, and its declination
stays. The solve of whatever frame measures a move, at its own time `t`, therefore gives
the telescope's place at the moment the plan aimed for, `a`: right ascension `ra + (a −
t) × 360.985647 / 86,400`, declination `dec`. The error is that place's distance from
`target.place(a)`. Over a few seconds the turn about the pole of date and about J2000's
differ by under 1″. The held 061 judges at the moment both axes came to rest, by
altitude and azimuth at the site (its FR-004); this judges at the moment aimed for, and
needs no site.

**What the measuring frame is** (US1). As today (053): the first frame to start after
the settle whose solve the model took. The draft passed over a frame more than half a
frame before the aim; under the judging that changed no state or count (the review's
run, and § What was run), so it is not built. A move that ran short is measured by the
frame before the one aimed for, judged at the aim all the same.

**The follow check** (US2). For a correction, the move starts at the last move's
measuring sync, which the loop carries; for a first move, the GoTo reads both axes'
positions and takes the newest sync of the session's model within one count of them on
each axis, if any. After the move's measuring sync is taken and its error judged (the
`solving` update), before the base-tilt test of 053 and before the done line is read,
it maps both syncs' counts through the model (`Model::predict`) and compares, axis by
axis, azimuth first, the model's turn with the two syncs' solved altitude and azimuth;
on a resting alt-az mount a solved altitude and azimuth need no time correction, and a
sync's own `alt_deg` and `az_deg` are its solve's (`crates/finder/src/model.rs:501`). An
axis is read where its turn on the sky is more than twice what the counts may turn
without the telescope: the done line's 1′ at least, and, while the model holds no base
tilt, the most tilt it fits (6°, `crates/finder/src/model.rs:19`) times the chord of the
move, the most a missing tilt (a rotation of the sky) can move one end of a move
against the other. The gears' play needs no term: a move from a sync starts and ends on
the approach's side, and after a move down the model refuses a sync or stores it shifted
by the measured play (`crates/finder/src/model.rs:184`). The telescope's azimuth move is
read on the turn's side of the half turn. Each move's check, or its want of a starting
sync, is one line on the console's standard error, as `crates/finder/src/live.rs:276`
writes its own.

**The page's GoTo with Track on** (US3). Track on for a new target stops the tracker,
waits for the axes to rest, runs a GoTo and arms (`crates/finder/src/session.rs:1011`),
and Track on for the target Track holds is a no-op with no push by hand held
(`crates/finder/src/session.rs:993`). With Track on, the page's `POST /api/goto` makes
that start for the session's target, through `start_motion` as the page's
`POST /api/track` does (`crates/finder/src/api.rs:1041`).

**The counted pointing and the destination** (US4). The mount monitor already reads both
axes every 250 ms (`crates/finder/src/live.rs:384`); its reading gains the two
positions, the session keeps them with the reading's time, and the session view maps
them through the model, with refraction removed for the altitude and the J2000 place
from the simulator crate's `simulator::sky::horizontal_to_date` and `to_j2000` (the
console already depends on that crate, `crates/finder/src/mount_sky.rs:160`). A move's
destination is the same model's place for the plan's destination counts, so the
distance to go is between two places of one model.

**Performance**: one more lock and a few floating-point operations per live report; two
model predictions per session read.

**Constraints**: no network, no hardware in any test; no `unsafe`; no new support file
under `crates/finder/tests/support/`; `crates/finder/src/tracking.rs` and
`crates/finder/src/model.rs` are not written; no page file is written.

**Scale/Scope**: four stories; about 6,000 B of `goto.rs` for the aim and the judging,
3,500 B for the check, 2,000 B for the parts and 1,500 B for the destination, about
4,000 B of routes and session, the rest tests and words.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and the plate solver are untouched; the GoTo reads the solves as today. |
| II. Never weaken a gate | No golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. One existing test changes: 014's `repeated_half_degree_slips_fail_after_five_corrections_with_error` (`crates/finder/tests/motion/goto/sim.rs:128`) pushes the tube back 0.5° after every arrival, a mount that does not hold what its counts did, which FR-005 ends at the first correction; its injection stays, its end becomes `failed` at correction 1 naming the azimuth axis, and its name says so (owner approval 3); the five-correction limit it guarded is kept by a new test whose every move is followed (US2-S5). The other edits to existing files are the `mod` lines of `crates/finder/tests/motion/goto/mod.rs`. Every other existing test passed unchanged at the probe's tip (run, § What was run). |
| III. Tests first, independent expectations | The oracles are the simulator's true eyepiece and counts, the catalog's places, Astronomy Engine's place of Jupiter that 060's tests hold, the counts' own degrees, and the scenarios' words; no expected value is computed by the code under test, and the counted pointing's RA and Dec are checked against a catalog place, not the simulator's own conversion. Time comes from a paused tokio clock and the simulator's virtual clock. Each story's new tests failed on the base before it (run): US1-S1 to US1-S3 on `main`, US1-S4 on `main` and on the aim alone; US2-S1 to US2-S4, US2-S8 and the changed 014 test on US1's code (US2-S8's first GoTo `failed after 5 corrections`, round 1 from this text), US2-S7 on the draft's check (`failed` at correction 0), US2-S9 on the check without the turn's side, US2-S5 passing on US1's code as a guard, and US2-S8 a guard once the check is built (a floor of 10′ fails it); US3-S1 on the draft (409) and on `main`, US3-S2 on US2's code and on `main` (the field absent); US4-S1 and US4-S2 on `main` (no `counted`), US4-S2 on the draft (no `destination`), and US4-S1's 20″ altitude on the counted altitude with refraction kept (the fold of round 1). |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml` or `Cargo.lock` change, no `unsafe`, nothing under `proto/`, `crates/math-core`, `crates/pattern-database` or `crates/database-generation`, no `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no download): **a Rust crate for telescope control or a centring loop**: none is cached; neither `~/.cargo/registry/src/` nor the factory's `~/.cache/ergane/rust/cargo/registry/src/` holds an INDI, ASCOM, Alpaca, LX200, SynScan or ephemeris crate. **The repository's `reference-solutions/`**: tetra3, cedar-solve and cedar-detect, a solver and a detector, no mount control. **`docs/research/2026-10-21-pointing-model-and-tracking.md`**, read for how others centre after a GoTo: N.I.N.A.'s CenteringSolver loops solve, sync or offset and re-slew until within 1.0′ with at most 10 slews; KStars/Ekos captures, solves and syncs until within 30″ with up to 10 iterations; SharpCap makes one pass. Each drives a mount that tracks after its slew, so the sky stands still for its solve: decision 1 (d) is their way, and this console's GoTo, whose axes stop (014), cannot borrow it without Track's machinery. None of the three, as the note records them, compares a move's commanded turn with the solved move, so the follow check (US2) is written fresh. Their source cannot be read from local sources; nothing is adopted. |

## Project Structure

### Documentation (this feature)

```text
specs/067-goto-lands-where-it-measures/
├── spec.md
├── plan.md
└── tasks.md
```

### Source Code (repository root)

```text
GLOSSARY.md                                     # US4: Counted pointing
crates/finder/
├── README.md                                   # US4: the aim, the judging, done,
│                                               #      060's sentence, the check,
│                                               #      the second sync, Track on,
│                                               #      the parts, destination, mount
├── src/
│   ├── goto.rs                                 # US1: plan_at, measuring, cadence,
│   │                                           #      overrun, the judging at the aim
│   │                                           # US2: the follow check, its words,
│   │                                           #      its unit test
│   │                                           # US3: the error's parts
│   │                                           # US4: Destination, error_arcsec's doc
│   ├── api.rs                                  # US3: the page's GoTo with Track on
│   │                                           # US4: the distance to go
│   ├── live.rs                                 # US4: the reading's positions
│   └── session.rs                              # US4: MountView::counted
└── tests/motion/goto/
    ├── mod.rs                                  # US1 to US4: mod lines
    ├── field_timing.rs                         # US1: new
    ├── follow.rs                               # US2: new
    ├── sim.rs                                  # US2: 014's test, assertions, name
    ├── answers.rs                              # US3: new
    └── counted.rs                              # US4: new
```

## Interfaces

### `crates/finder/src/goto.rs` (US1)

Constants beside `TICK`:

```rust
/// The wait after both axes stop before a measuring frame may start.
const SETTLE: Duration = Duration::from_millis(500);
/// How much later than the estimate a move may end and still be measured by
/// the frame it aimed at (067).
const MARGIN: Duration = Duration::from_millis(250);
```

`Plan::arrival`'s doc line: "Console time at which the target's apparent place was
evaluated: for a GoTo, the expected mid-exposure of the frame that will measure it
(067)." `Planner` gains one public method, and `plan_place` delegates to a private
`plan_place_at` whose loop reads `when(estimate, legs)` where it read `self.start +
estimate`, `legs` starting at 2 and set to `plan.waypoints.len()` with each estimate:

```rust
/// Plan to the target's place at the time `when` gives for a move of the
/// estimated seconds through the given number of waypoints (067).
pub fn plan_at(&self, target: &Target, when: impl Fn(f64, usize) -> f64)
    -> Result<Plan, String>
```

Its place is `target.place(time)` through `sky::alt_az` at the planner's site, as
`plan`'s is. `plan` and `second_sync` keep their bodies and meaning.

`State` gains `cadence: Option<(u64, f64, f64)>` (the newest report's frame id, its
mid-exposure and the seconds a frame) and `lag_per_leg: f64`. The observer updates
`cadence` from every report, before its `pointing_seq` filter: `every` is `(time −
last time) / (id − last id)` when the id grew, else the last `every`, else 0; a
cadence whose `every` is 0 is none. `lag_per_leg` is not reset when a GoTo starts.
`GoTo` gains a private `measuring(&self, end: f64, legs: usize) -> f64` with the
arithmetic of § Technical Context, the exposure read as the latest star frame's `end_s −
start_s`. `prepare` plans a target with `planner.plan_at(target, |estimate, legs|
self.measuring(planner.start + estimate, legs))`, and the second sync as today.

In `motion`, `sent`, the time the waypoints are sent, is read before the first
waypoint's command; once both axes read at rest, `lag_per_leg = max(0, (now − sent −
plan.duration) / max(1, waypoints))`; the settle is `sleep(SETTLE)`; the frame test is
today's.

The judging, beside `wrap`:

```rust
/// The Earth's turn against the stars, degrees a second: a telescope at rest
/// keeps its place on the ground, so its right ascension grows by this (067).
const SIDEREAL_DEG_PER_S: f64 = 360.985_647_366_29 / 86_400.0;
```

and where the solve's error is measured, with `aim = plan.arrival`:

```rust
// The telescope rests from the move's end to the frame, so its place at the
// moment the move aimed for is the solve's with the Earth's turn between them (067).
let ra = pointing.ra_deg + (aim - pointing.time) * SIDEREAL_DEG_PER_S;
let (ra_deg, dec_deg) = target.place(aim);
return Ok(Some(separation(ra, pointing.dec_deg, ra_deg, dec_deg) * 3600.0));
```

### `crates/finder/src/goto.rs` (US2)

```rust
/// The done line, on the sky: the least the follow check allows the counts to
/// turn an axis without the telescope (067).
const FOLLOW_FLOOR_ARCSEC: f64 = 60.0;
/// The largest base tilt the pointing model fits, degrees (053's limit): until
/// the night's model holds one, its map of a move may differ from the sky's by
/// up to this tilt times the move's chord (067).
const MOST_BASE_TILT_DEG: f64 = 6.0;
/// An angle on the sky in degrees from 1° up in size, or else in arcminutes,
/// under 0.05′ in size as `0.0′` (067).
fn angle(arcsec: f64) -> String
/// Whether the telescope followed a move between two syncs at rest (067).
fn unfollowed(model: &Model, before: &model::Sync, after: &model::Sync)
    -> Option<String>
```

`angle` formats `{:.1}°` of `arcsec / 3600` when `|arcsec|` is at least 3600 and
`{:.1}′` of `arcsec / 60` otherwise, a value under 0.05′ in size as `0.0′`.
`unfollowed` predicts both syncs' `axis` with `after.counts_per_revolution` as `from`
and `to`; `chord = 2 sin(separation(from, to).to_radians() / 2)`; `least = 2 ×
max(FOLLOW_FLOOR_ARCSEC, MOST_BASE_TILT_DEG × 3600 × chord)` while `model.base_tilt` is
`None`, else `2 × FOLLOW_FLOOR_ARCSEC`; `turned` and `moved` in degrees, `turned =
[wrap(to.az − from.az), to.alt − from.alt]` and `moved = [turned[az] + wrap(after.az_deg
− before.az_deg − turned[az]), after.alt_deg − before.alt_deg]`, compared in
arcseconds; azimuth's turn on the sky is scaled by `cos(after.alt_deg)`; an axis fails
when `|turned| × scale > least` and `moved ×
signum(turned) < |turned| / 2`, and the words are FR-006's with `angle(|turned|)` and
`angle(moved × signum(turned))`. In `motion`, a `carried` sync starts empty; each pass's
`before` is the carried sync, or, when there is none, both axes read (`"mount did not
answer"` on failure, as the loop's other reads) and the newest model sync within one
count of them on each axis cloned; the solve keeps the sync it found as `taken`; after
the solve's `solving` update, so a `failed` progress carries the unfollowed move's
error, with both present, the check runs with the model read then and its words are the
failure, before the second sync's slip test; `eprintln!` writes `GoTo move <n>: checked
against the telescope` or `GoTo move <n>: not checked, no sync where it started`, `<n>`
the pass's correction number, 0 for the first slew; and `taken` is carried to the next
pass. A unit test beside the module's
others checks the half turn (US2-S9).

### `crates/finder/src/api.rs` and `crates/finder/src/goto.rs` (US3)

```rust
/// The page's answer to a second sync while Track is on (067).
pub(crate) const TRACK_ON: &str = "Track is on: turn Track off first";
fn track_on(state: &AppState) -> bool  // the session's track state is not "off"
```

`start_motion` (`crates/finder/src/api.rs:820`), after MCP's Track check
(`crates/finder/src/api.rs:831` to `crates/finder/src/api.rs:841`): `if by == "page" &&
tool == "second_sync" && track_on(state)` answer 409 `TRACK_ON`. `start_goto`
(`crates/finder/src/api.rs:1055`): when `track_on`, `start_motion(&state, "page",
"track", || start_tracking(&state))`, else as today; both answer `{"started": true}`.
`session_response`'s `goto_refusal` (`crates/finder/src/api.rs:917`) is `None` while
the session's track state is not `off`, before `goto.refusal()`; while Track's own GoTo
runs (`armed`) it is `None` too, as `refusal()` answers none during a GoTo today.

`Progress` gains, after `error_arcsec`:

```rust
/// That error's part along increasing right ascension, in arcseconds on the
/// sky: the aim point's less the target's (067).
#[serde(skip_serializing_if = "Option::is_none")]
pub error_east_arcsec: Option<f64>,
/// That error's part toward the north celestial pole, in arcseconds (067).
#[serde(skip_serializing_if = "Option::is_none")]
pub error_north_arcsec: Option<f64>,
```

`State` gains `parts: Option<(f64, f64)>`, cleared when a GoTo starts and set where US1
judges the error, from the same moved place: `(wrap(ra − ra_deg) × cos(dec_deg) × 3600,
(pointing.dec − dec_deg) × 3600)`, `ra` the solve's right ascension moved to the moment
aimed for and `(ra_deg, dec_deg) = target.place(aim)`. `update` fills both fields from
`parts` only when its `error` is present.

### `crates/finder/src/live.rs`, `session.rs`, `goto.rs` and `api.rs` (US4)

`MountReading` gains `pub(crate) positions: Option<[i32; 2]>`, which the monitor fills
with `[az.position, alt.position]` (`crates/finder/src/live.rs:376`). `Values` gains
`mount_positions: Option<([i32; 2], f64)>`, set in `set_mount`
(`crates/finder/src/session.rs:1447`) from a connected reading with the reading's time.
`MountView` gains, last:

```rust
/// Where the pointing model puts the telescope from the axis positions last
/// read, with no solve: present once the night has a sync (067).
#[serde(skip_serializing_if = "Option::is_none")]
pub counted: Option<CountedPointing>,

/// The counted pointing: the pointing model's direction for the axis
/// positions read at `time`, marked as from the counts (067).
#[derive(Debug, Clone, Serialize)]
pub struct CountedPointing {
    pub source: &'static str, // always "counts"
    pub alt_deg: f64,         // refraction removed
    pub az_deg: f64,
    pub ra_deg: f64,          // J2000
    pub dec_deg: f64,         // J2000
    pub time: f64,            // console time of the axis reading
}
```

`Values::counted()` answers `None` without positions, a site, the counts per revolution
or a model prediction; otherwise it predicts, takes `ephemeris::true_from_apparent` of
the altitude, and converts with `simulator::sky::horizontal_to_date` and `to_j2000` at
the reading's time, RA wrapped to [0, 360). `view` sets `mount.counted` on its clone;
`set_mount` builds `MountView` with `counted: None`.

`Progress` gains, last, and `goto.rs` the struct:

```rust
/// Where the move under way is going, while the GoTo or second sync runs (067).
#[serde(skip_serializing_if = "Option::is_none")]
pub destination: Option<Destination>,

/// Where a move of a GoTo or second sync is going: the pointing model's place
/// for its destination's counts, in the counted pointing's terms (067).
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Destination {
    pub alt_deg: f64,               // refraction removed
    pub az_deg: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub to_go_deg: Option<f64>,     // from the session's counted pointing
}
```

`State` gains `destination: Option<Destination>`, cleared when a GoTo starts and set at
each pass's start, before `slewing`, by a private `destination(&self, plan: &Plan)`: the
session's model now, its newest sync's counts per revolution, `predict` of
`plan.destination`, `ephemeris::true_from_apparent` of the altitude. `update` copies it
for every state but `done`, `failed` and `halted`, and `stop` clears it with `halted`.
`session_response` (`crates/finder/src/api.rs:914`) sets `to_go_deg` on its progress
copy to `separation(counted.az_deg, counted.alt_deg, destination.az_deg,
destination.alt_deg)` while `mount.counted` is present. `Progress::error_arcsec`'s doc
line: "The last move's error: the target's distance from the aim point's place at the
moment the move aimed for, in arcseconds; the resting telescope then drifts from it
with the sky (067)."

### The README (`crates/finder/README.md`, US4)

US4 writes every sentence below (FR-008, FR-013). In Track's paragraph, after "the
request starts a GoTo to the new target." (`crates/finder/README.md:456`): "While Track
is on, the page's GoTo hands Track the session's target as Track on does,
`goto_refusal` is absent, and Track's own refusal answers the press; the page's second
sync answers 409 `Track is on: turn Track off first`, and MCP's `goto_target` keeps its
`Track is on`." The sentence at `crates/finder/README.md:604` becomes "A GoTo plans to
the place when its measuring frame is expected and judges each frame against the place
at that moment." The sentence at `crates/finder/README.md:678` becomes:

> The planner uses the pointing model and the target's apparent place when the frame
> that will measure the move is expected: the first frame of the finder camera's
> cadence to start after the move's estimate, as long again as the last move ran over
> its estimate a waypoint, and the 0.5 s wait, at half its exposure. A telescope at
> rest does not follow the sky, so the target comes to the aim point as that frame is
> taken. The planner keeps cable wind within one revolution across zero-point epochs,
> and approaches both axes from below by 0.5°.

After "and measures the error from that sync." (`crates/finder/README.md:685`, a sentence
053's docs test pins, kept whole): "The error is judged at the moment the move aimed
for: the telescope rests from the move's end to the frame and turns with the Earth, so
its place then is the solve's with its right ascension grown by the sidereal turn
between them, 360.9856° a day, and a frame that does not solve leaves the next to
measure the same move."

After "to bring the target within 1′ of the calibrated aim point."
(`crates/finder/README.md:686`):

> `done` means the target was within 1′ of the aim point at the moment the last move
> aimed for; the resting telescope then drifts with the sky, so the target can lie a
> frame's drift further off when the GoTo ends, until Track or the next GoTo holds it.
> Each move is checked against the telescope, from the sync where it started (for a
> correction, the last move's measuring sync) to its own: an axis is read where its
> turn on the sky, as the pointing model maps the counts, is more than twice what the
> counts may turn without the telescope (1′ at least, and, while the night's model holds
> no base tilt, 6° of tilt over the move's chord), and one that carried the telescope
> less than half its turn its way ends the GoTo `failed` with `the <axis> axis turned
> <turn> but the telescope moved <moved>: check the mount for a snag or a slipping
> clutch`, angles in degrees from 1° up and in arcminutes below.

After "`failed`, and `halted`." (`crates/finder/README.md:693`):

> With `error_arcsec` come `error_east_arcsec` and `error_north_arcsec`, its parts along
> increasing right ascension and toward the north celestial pole: the aim point's place
> less the target's, both at the moment the move aimed for. While a GoTo or second
> sync runs, `destination` is where the move under way is going, `{alt_deg, az_deg,
> to_go_deg?}`: the pointing model's place for its destination counts, refraction
> removed, and, with the counted pointing, the distance on the sky still to go, in
> degrees.
> Session reads carry `mount` once a scope node describes two axes:
> `{connected, board, firmware, moving, resets?, counted?}`, `resets` omitted at 0.
> Once the night has a sync, `counted` is `{source, alt_deg, az_deg, ra_deg, dec_deg,
> time}` with `source` `counts`: the counted pointing, where the pointing model puts the
> telescope from the axis positions read about every 250 ms. It needs no solve, so it
> follows a slew while no frame solves, and it is only as good as the model.

And in the second sync's paragraph, after "with no correction slews."
(`crates/finder/README.md:709`): "It first checks its move against the telescope as a
GoTo checks its first slew."

Every sentence `crates/finder/tests/console/model_docs.rs` and
`crates/finder/tests/mcp/planets.rs` pin stays word for word, and so do the stack
paragraphs' sentences that 068's `crates/finder/tests/console/stack_picture.rs` and
`stack_unmeasured.rs` pin (no US4 sentence is near them).

### The glossary (`GLOSSARY.md`, US4)

Before **Tracking**:

```text
**Counted pointing**:
Where the pointing model puts the telescope from the axis positions alone, read about four times a second: it follows a slew while no frame solves, and it is only as good as the model.
_Avoid_: live position, mount position
```

## Interplay

- **The held 061.** The GoTo's judging lives here (decision 1). The owner answered on
  2026-12-01: 061 stays held, and drops its GoTo half before it is ever unheld; this
  spec does not wait on it. That half, the part this spec replaces, is its
  FR-004 and FR-005 (the judging at the rest and the plan to the arrival), its decision
  3, its owner approval 2, its Key Entity "The rest", its US2-S1 to US2-S3, the FR-004
  half of its FR-006, and its FR-007 sentences 6 and 7 (README words that would collide
  with FR-008's: `done` "when both axes stopped"); it keeps US1, FR-001 to FR-003,
  FR-008, FR-009, the FR-001 half of FR-006 and FR-007 sentences 1 to 5. Its US2-S4
  (Track from a GoTo at 6 and 8 s frames) and the GoTo half of its FR-007 sentence 8
  then need 067 landed (`depends_on_landed`) and a run at 8 s frames, which this probe
  did not make (6 s). Not done here: 061 is the owner's to edit, and it must drop its
  GoTo half before anyone unholds it.
- **062** (stage 2 and 3) writes `crates/finder/src/session.rs`,
  `crates/finder/src/api.rs` and `crates/finder/README.md`, and starts MCP's second sync
  through `start_motion(state, "mcp", "second_sync", ..)`. If 062 lands first, the
  re-anchor of this spec adds that call to FR-009's Track check with MCP's words
  (`Track is on`, as `goto_target`'s), or it would answer `the mount is already moving`
  with Track on; if this spec lands first, 062's re-anchor reads FR-009.
- **068** landed (cff604b0): it wrote the finder README's stack paragraphs, which this
  spec does not touch, and this spec is re-anchored on it. **071** (not landed) writes
  `crates/finder/src/api.rs`, `crates/finder/README.md` and `GLOSSARY.md` and reads
  `MountView`, which US4 extends; it may build beside this spec, and whichever lands
  second takes the other's lines (§ Risks). 062 names 067. **Whichever lands second
  re-anchors on the first.**
- **For 069** (the goto-* boards; this spec changes no page file). US3 and US4 serve:
  goto-moving's "Mount now, from its own counts, alt 41.2° · az 121.5°" from
  `mount.counted.alt_deg` and `az_deg` (and its chart mark from `ra_deg` and `dec_deg`),
  "Going to alt 29.6° · az 119.8°" from `goto.destination.alt_deg` and `az_deg`, and
  "11.7° to go" from `goto.destination.to_go_deg`; goto-done's "Arrived 250″ off",
  "Correction 1" and "21″ off · done" from `goto.error_arcsec`, `correction` and `state`
  read at each change, with east and north in `error_east_arcsec` and
  `error_north_arcsec`; goto-not-moving's axis and angles inside `goto.reason` (FR-006's
  words; the board's "Nothing from this GoTo went into the pointing model" is not true,
  FR-007 keeps the sync); goto-with-track from the page's GoTo enabled while Track is on
  (`goto_refusal` absent) and `track.target` after the press. Page facts 069 builds on:
  `GoToControl.tsx` prints a failed GoTo as `GoTo failed · <error>″ · <reason>`; the
  Target block's region is named `Target <name>` (`crates/finder/web/e2e/goto.spec.ts:68`,
  match `/^Target/`); `POST /api/track` takes `{"on": bool}`.

## What was run and what was read

The probe ran on `probe/067`, cut from `main` at 21d5354a, in its own worktree with the
factory's toolchain; logs are outside the repository. Commits of the draft:

- 468c9e85: the field-timing rig (`Slow`, `Late`), reproducing N9, and trial switches for
  the aim and for holding the sky with Track's rates (`PROBE_N9_FIX`, probe only).
- e7f2192d, 79573603, 1cc79892: US1's aim, then its judging at the moment aimed for,
  US1-S4 and the README's words; `field_timing_sweep.rs` is probe only.
- 58ab1721, b5ab0fe6, e33e5fc4: US2 and its tests, 014's test changed; `probe_leads.rs`
  is probe only.
- 0fa5dcec, 8790900d: US3's first form (Track's words, the counted pointing, the parts).
- e6b55297: a page story, since reverted (b6409e1a). 66092e08: probe-only trials of
  061's judging at the rest and of judging at the aim.

Commits of the fold of the review (round 1):

- 79dd4d42: US1 without the pass-over of an early frame.
- 4a8bf1f1: US2's check from twice what the counts may turn without the telescope, the
  azimuth read on the turn's side, a correction checked from the last measuring sync,
  each move logged, US2-S7 to US2-S9, 014's test renamed; the page's GoTo with Track on
  handing Track the target; the destination and distance to go; the README; the
  review's sweep kept as `review_sweep.rs` (probe only).
- b6409e1a: the page story reverted. 12a77dda: the check's play term dropped (below).
- 73f24ad3: US3's and US4's tests in their own files, as this cut has them.

What each run showed:

- **N9 reproduced** (draft): on `main` with the field-timing rig, M77 and M42 at 1 s
  `failed after 5 corrections` at 62″ to 63″, each measuring frame 4.15 s after its aim
  and 62″ to 63″ east, under 1″ north. Without the slow mount no case failed. With a
  forced correction at 0.5, 1 and 2 s and six declinations (Dec −5.4° to +69.1°), 6 of 18
  failed, corrections landing 20″ to 75″ off.
- **The judging** (every case with a forced correction). The aim and the judging, no
  pass-over (79dd4d42): 54 of 54 `done` after one correction (0, 0.8 and 1.6 s a
  waypoint; 0.5, 1 and 2 s), errors after it 0.2″ to 2.7″; the truth at the measuring
  frame 0.2″ to 3.0″ at 0.8 s a waypoint and up to 40″ and 43″ at 0 and 1.6 s, where a
  move that ran short let the frame before measure; the target at the GoTo's end 0.6″ to
  32″. With every third frame failing, 18 of 18 at 0.8 s a waypoint (end 10″ to 52″) and
  6 of 6 at 1.5 s every 6 s (end 27″ to 119″), errors 0.1″ to 3.2″. The draft's
  pass-over changed none of these but which frame measured (2 of 36, the review). Judging
  at the aim with today's aim (the review): 18 of 18 and 6 of 6 `done` after one
  correction, errors 0.3″ to 5.7″, the end 28″ to 104″ and 88″ to 245″. 061's judging at
  the rest: 36 of 36 `done`, errors 8.7″ to 27.0″ at 0.8 s a waypoint and 19.4″ to 49.8″
  at 1.6 s, the end 27″ to 113″, 88″ to 245″ at slow frames. The aim alone at slow
  frames with every third failing: 4 of 6 `failed after 5 corrections` at 66″ to 91″.
  Holding with Track's rates: 18 of 18 `done`, 9.8″ to 31.3″.
- **US1's tests** pass at every fold commit; on `main` all four fail, US1-S4 also on the
  aim alone.
- **The follow check.** The review's one-sync sweep (a 1° or 2° tilt in 8 directions, 4
  targets 70° to 75° away in azimuth and 1.5° to 2° in altitude): the draft's 1° line
  failed 6 of 32 and 14 of 32 at correction 0; this rule ends 32 of 32 and 32 of 32
  `done` after one or two corrections, before and after the play term went. US2-S7
  fails on the draft (`the altitude axis turned 1.6° but the telescope moved −42.8′`).
  US2-S1 to US2-S6, US2-S8, 053's (`tilt::`, `second_sync::`) and 014's tests, and
  `nudge::`, pass. Mutations, each on the final tip: no tilt term fails US2-S7; the
  azimuth read without the turn's side fails US2-S9; a floor of 10′ fails US2-S2 and
  US2-S8; no carried sync fails nothing (count jitter is not modelled, § Read from the
  diff); no play term on a first move failed nothing, so the term was dropped.
- **US3 and US4's tests.** On the draft, US3-S1 answers 409 and US4-S2 has no
  `destination`; on `main` neither `counted` nor the parts exist. Mutations: the page's
  GoTo refusing with Track on fails US3-S1; the destination mapped from the first
  waypoint fails US4-S2; the counted RA and Dec left in the place of date fail US4-S1;
  the judging without the Earth's turn fails US1-S4.
- **The leads** (draft): (a) at `mid_exposure`, an end reading moved 0.19° over a 1 s
  frame is accepted and its mid counts are 342″ off, 0.21° is refused; (b) 53 minutes of
  syncs every 2 s along 13.25° of azimuth keep 1 sync.
- **Gates** at the final tip (73f24ad3), each as `ergane.yaml` runs it: `cargo fmt --all
  --check`, clippy with `-D warnings`, both `cargo doc` runs, nextest (1,687 of 1,687
  passed, 4 skipped) and the doctests, every one exit 0. No story touches the page, so
  the web gates were not run.

Probe round 1 from this text, on `probe/067-r1` cut from 95ba491c, each story's tests
committed before its code and only its `writes` written: US1 e3276258, f36e4584,
fb863a76, 2d1b6cad; US2 bbbad2a8, d26a2a26; US3 84d4c269, c9b77743; US4 fcfd908a,
d7cd9386. No blocking defect and eight clarity defects, each folded here.

- **Before and after.** Every new test failed on the base before it as tasks.md said,
  but US2-S8, which it had passing on US1's code: its first GoTo ends `failed after 5
  corrections` there (T005 now says so). After each story its tests pass: US1 4 of 4,
  US2 9 of 9, US3 2 of 2, US4 2 of 2; each story's focused commands three times, no
  flake.
- **The field-timing rig against this text's numbers**, inside every range written
  here: on `main` M77 `failed after 5 corrections` at 62″; after US1 the errors after
  the correction 0.4″ to 2.3″, the truth at the measuring frame 0.2″ to 1.1″, the target
  at the GoTo's end 6.7″ to 31.6″ (27.4″ and 118.6″ at slow frames). US2-S9's words and
  US2-S7's and US2-S8's lines come out of § Interfaces' formulae worked apart from the
  code.
- **Mutations**: each bitten by its scenario, as § Constitution Check says, but three:
  the done line at 2′ (014's test alone bites it), the carried `taken` sync (none) and
  the counted altitude with refraction kept (none; the fold's US4-S1 clause bites it).
- **Gates at every story's tip**: `cargo fmt --all --check`, clippy with `-D warnings`,
  both `cargo doc` runs, nextest (1,675, 1,683, 1,685 and 1,687 passed, none skipped)
  and the doctests, every one exit 0; no web gate (no story writes the page).

Commits of the fold of probe round 1, on d7cd9386:

- 0b580bd7 (US2's code): FR-006's angles by size, a value under 0.05′ as `0.0′`.
- 2430cf2e (US4's test): US4-S1's counted altitude within 20″ of the true eyepiece's;
  it passes on the code and fails with the counted altitude's refraction kept (51.8″
  off; run).
- At 2430cf2e: each story's two focused commands (§ Refinement Record) three times, no
  flake (US1 4 and 45 tests, US2 9 and 425, US3 2 and 425, US4 2 and 1,177); fmt,
  clippy with `-D warnings`, both `cargo doc` runs, nextest (1,687 of 1,687 passed, none
  skipped), the doctests (2 passed), `cargo deny --offline` and `cargo machete`, every
  one exit 0. Clippy with `-D warnings` at US2's and US3's own tips with 0b580bd7's change
  in place: exit 0. The sizes with the fold in place: § Plan traps 2.

Read at 21d5354a: GoTo's planner, motion loop, settle, measuring frame and refusals
(`crates/finder/src/goto.rs`); the model's syncs, slip, epochs, thinning, backlash shift
and `mid_exposure` (`crates/finder/src/model.rs`); the mount monitor (`live.rs`); the
session's mount view and Track's start (`session.rs`); the routes' Track and GoTo checks
and `goto_refusal` (`api.rs`); the imaging run's target check
(`crates/finder/src/imaging/run/console.rs:186`); the scope node's capture
(`crates/scope-node/src/capture.rs:80` to `crates/scope-node/src/capture.rs:82`); the
GoTo rig (`crates/finder/tests/support/goto.rs`) and the simulated mount and camera;
014, 016, 053, 060 and the held 061's GoTo requirements; the drafts of 062, 068 and 071;
the README's Track, GoTo, planets and second-sync paragraphs; the page's GoTo control and
browser test; the goto-* boards; the constitution, the glossary and
`docs/research/2026-10-21-pointing-model-and-tracking.md`.

Read again at cff604b0 on 2026-12-01 (the re-anchor: 065 and 068 landed): of the files
this spec writes, only `crates/finder/README.md` changed (068's stack paragraphs, past
every line cited here); no cited `path:line` moved or changed. 065's and 068's new and
changed tests (`crates/finder/tests/console/stack_*.rs`, the page's night-picture tests
and the scope node's `indi_*` tests) touch no other file of this spec and no string,
field or route it changes; 068's two README tests pin stack sentences US4 leaves alone.

Not run: a second probe round from this text; an overrun that grows with distance; Dec
above 70°; 6 s frames beyond US1-S4's; count jitter of a real mount at rest; the web
gates (no story writes the page); the real mount.

## Read from the diff, not from a test

- The README's and glossary's words, and `error_arcsec`'s doc line (no test reads the new
  sentences); every pinned sentence of 053 and 060 is read by its own tests.
- `Planner::plan`'s body unchanged: Track's keyhole (`crates/finder/src/tracking.rs:1086`)
  reads it, and Track's tests pass either way at these scales.
- That the judging moves the right ascension by the Earth's turn and not the
  declination (US1-S4 bites on a missing turn, run; a turn about J2000's pole rather
  than the pole of date is under 1″ and not seen).
- That `measuring` reads the latest frame's exposure and the cadence as § Technical
  Context says; US1's scenarios bite on a wrong half-exposure, a missing overrun or a
  missing settle only through the error at the frame. That `sent` is read before the
  first waypoint's command, that a cadence whose `every` is 0 is none and that
  `lag_per_leg` carries from one GoTo to the next: no scenario tells them apart
  (round 1).
- That the done line stays 1′ (FR-004): every error in 067's scenarios is well over 2′
  or within a few arcseconds, so none bites a line of 2′; 014's
  `five_catalog_targets_converge_after_two_syncs_and_report_progress`
  (`crates/finder/tests/motion/goto/sim.rs:10`) does (run, round 1).
- That a correction starts from the carried sync rather than a fresh lookup: the
  simulated mount reads exact counts at rest, so both find the same sync; the carry
  matters on a mount whose counts hunt (its mutation survived again in round 1).
- That `angle` prints by size, a value under 0.05′ as `0.0′`: no scenario's telescope
  moved a degree or more against its turn, and the words' parser reads `-0.0′` and
  `0.0′` alike.
- The log line of each move's check, its `<n>`, and the check's place after the
  `solving` update (014's renamed test reads `error_arcsec` at least 60 either way).
- That the second sync's frame test is as today.
- That `error_east_arcsec`, `error_north_arcsec` and `destination` are absent, not null,
  when not carried (the scenarios read `is_null` or `get`, which both satisfy).

## Shapes that existing tests pin

- The GoTo's progress JSON: tests compare fields, not whole objects; the new fields are
  skipped when absent, so a progress without an error or a destination serializes as
  today.
- `MountView` and the session's `mount`: no test compares the whole `mount` object;
  `counted` is skipped when absent, and the page's fixtures carry none.
- 053's measuring frame and second sync: `second_sync_says_when_taken_as_a_slip`
  (`crates/finder/tests/motion/goto/tilt.rs:288`) and its siblings run the second sync,
  whose frame test and slip words are unchanged; its moves are followed, so the check
  passes them.
- Track's GoTo and the nudge: a GoTo after nudges down starts with no sync where it
  started (the model refuses one there without measured play), so it is not checked;
  every Track, nudge and push test passed at the tip.
- 014's GoTo tests: the planner's estimate and waypoints are unchanged, and the GoTo rig's
  timing (200 ms every 500 ms, an instant solve) keeps every existing GoTo test's
  correction count.
- The routes: `crates/finder/tests/motion/goto/refusals.rs` and `routes.rs` and MCP's
  tests run with Track off or through MCP, whose answers are unchanged.

## Decisions and the alternatives rejected

| Decision | Chosen | Rejected |
|---|---|---|
| N9 | aim at the moment its frame is expected and judge at the moment aimed for (decision 1 (a)) | judge only (e: the target 28″ to 104″ off at the end); aim alone (b: stalls); 061's judging at the rest (c); hold with Track's rates (d) |
| How to judge at the moment aimed for | move the solve's right ascension by the Earth's turn | the solve's altitude and azimuth against the target's at that moment (the same angle within 1″, but it needs the site and refraction kept apart) |
| Where the measuring time comes from | the live loop's cadence and the last move's overrun | the planner's trapezoid alone (the field's moves ran 2 to 3 times it); a fixed lag (wrong at another exposure) |
| An early frame | measure on 053's frame, judged at the aim | pass it over (the draft: changed no state or count, a term the owner need not carry) |
| N10 | compare the model's turn with the solved move from twice what the counts may turn without the telescope (decision 3 (a)) | fail on any epoch opened (c); only a correction's own slip (b); the draft's two lines with a one-sync exception (d) |
| The check's line | the done line's 1′, or a missing base tilt over the move's chord | a first-move play term (no case needs it: m7); one fixed line (fails a one-sync night, the review's sweep) |
| N7 | the page's GoTo hands Track the target (decision 4 (b)) | words only (a); longer words (c) |
| N5 | the counted pointing, the destination and the distance to go (decision 5 (d)) | the counted pointing alone (a); alt/az only (b); raw axis degrees (c) |
| The page | 069 | a page story here (decision 6) |
| The story cut | four: the aim and the judging; the check; Track's hand-off and the parts; the counted pointing, the destination and every README and glossary word | three, with the README in US2 and the counted pointing with Track's hand-off (US2 at 58 % and US3 at 59 % of 65,536 B at 1.35 times) |

## User Story 1 - The aim and the judging

`plan_at`, `measuring`, the cadence and overrun, the settle constant and
`SIDEREAL_DEG_PER_S` with the judging, in `goto.rs`. Tests:
`crates/finder/tests/motion/goto/field_timing.rs`, whose rig wrappers live in the file.

## User Story 2 - The follow check

`FOLLOW_FLOOR_ARCSEC`, `MOST_BASE_TILT_DEG`, `angle`, `unfollowed` and its unit test,
the carried and looked-up `before`, `taken` and the log line in `motion`; 014's test's
assertions and name. Tests: `crates/finder/tests/motion/goto/follow.rs` on the level and
one-sync rigs, `crates/finder/src/goto.rs`'s tests module, and
`crates/finder/tests/motion/goto/sim.rs`.

## User Story 3 - Track's hand-off and the error's parts

`TRACK_ON`, `track_on`, the second sync's refusal, `start_goto`'s Track start and
`goto_refusal`'s absence with Track on; the error's parts. Tests:
`crates/finder/tests/motion/goto/answers.rs`.

## User Story 4 - The counted pointing, the destination and the words

`MountReading::positions`, `MountView::counted`, `CountedPointing` and
`Values::counted`; `Destination`, `Progress::destination`, `GoTo::destination` and the
distance to go; `error_arcsec`'s doc line; the README and the glossary. Tests:
`crates/finder/tests/motion/goto/counted.rs`.

## Verification (every story, before proposing)

The gates, copied from `ergane.yaml`:

- `lint`: `cargo fmt --all --check`, `cargo clippy --workspace --all-targets
  --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D warnings" cargo doc
  --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D warnings" cargo
  doc -p finder --no-deps`.
- `test`: `cargo nextest run --workspace --all-targets --all-features --locked`,
  `cargo test --workspace --locked --doc`, then in `crates/finder/web`: `npm ci
  --no-audit --no-fund`, `npm run typecheck`, `npm run format:check`, `npm test`, `npm
  run build`, `git status --porcelain -- dist` empty, and `CI=1 npm run e2e`.

## Prerequisites before this spec is flipped to `ready`

- The owner's seven decisions are answered, and the owner approvals given. Met: decision
  4 answered by the owner on 2026-11-30 ((b)); decisions 1 to 3 and 5 to 7 and all five
  approvals on 2026-12-01 ("all recs"), each with its recommendation.
- **The held 061.** Met: the owner answered on 2026-12-01 that 061 stays held and drops
  its GoTo half (the part this spec replaces, § Interplay) before it is ever unheld; this
  spec's flip does not wait on 061. 061 must drop that half before anyone unholds it.
- **062, 068 and 071**: whichever lands second re-anchors on the first (§ Interplay);
  with 062 first, FR-009 gains MCP's second sync. Met: 068 landed (cff604b0) and this
  spec is re-anchored on it; 062 and 071 have not landed. If either lands before the
  flip, this waits for the re-anchor on it; 071 may instead build beside this spec
  (§ Risks).
- A cynical review and a probe round from this text alone, folded. Met: the review's
  round 1 and the probe's round 1 (`probe/067-r1`, tip d7cd9386: no blocking defect,
  eight clarity defects), both folded here (§ What was run).
- Re-anchored on `main` if it moved: every `path:line` read again, the record's last
  writers and `depends_on_landed` read again. Met on 2026-12-01 at cff604b0 (065 and 068
  landed on 21d5354a): no `path:line` moved, the finder README's last writer is now 068's
  US2 (its record entry and `depends_on_landed` changed); `main` is still as read: met, read
  again at 0c55f312 at the flip (071's US1 to US3 merged; five `api.rs` citations moved by
  seven lines).
- No operator-staged file is needed. Met.

## Outside the factory

Written here and not run by any gate. **On the next field night**, with the owner at the
telescope and the finder camera at the night's exposure: GoTo a target within 10° of the
celestial equator (M77, M42 or a planet there) with Track off, and check that it ends
`done` within 1′ after one or two corrections; log, from `GET /api/session` every 0.5 s,
each correction's `error_arcsec`, `error_east_arcsec`, `error_north_arcsec`,
`frame_id`, `frame_time` and `destination`, and `mount.counted` during each slew; and
from the console's log, whether each move was checked. Note each move's overrun against
its estimate and its distance, to see whether real overruns grow with distance (the rig
models a fixed start delay). Then, with Track off and the mount freed of any snag, press
the Nudge block's right arrow once (fine, the mount's view) and check that the counted
pointing's azimuth and the next solve's both grow. Note whether any GoTo or second sync
ended with the follow check's words, and if so, look at the wheel or clutch it names.
The notes go in the night's report; nothing in the repository waits for them.

## Plan traps

They bind every story.

1. **Gate evidence or nothing.** The judge credits only gate results and the story's
   diff. *Check:* every Then names a committed test the `test` gate runs.
2. **One evidence budget.** *Check:* each story's whole diff stays under 60 % of
   65,536 B (39,321 B), measured with `git diff <base> -- . | wc -c` from the previous
   story's tip. Measured so on round 1's build from this text, story by story, with the
   fold of round 1 in place (its hunks counted in their story): US1 23,188 B (`goto.rs`
   8,787 B, `field_timing.rs` 14,093 B, `mod.rs` 308 B); US2 22,382 B (`goto.rs` with
   the unit test 8,049 B, `follow.rs` 12,206 B, `sim.rs` 1,806 B, `mod.rs` 321 B); US3
   11,380 B (`api.rs` 2,484 B, `goto.rs` 2,927 B, `answers.rs` 5,680 B, `mod.rs` 289 B);
   US4 25,231 B (`live.rs` 640 B, `session.rs` 4,637 B, `goto.rs` 4,475 B, `api.rs`
   1,053 B, `counted.rs` 6,101 B, the README 7,231 B, the glossary 791 B, `mod.rs`
   303 B): 59.0 %, 56.9 %, 28.9 % and 64.2 % of the line, 0.96 to 1.04 times the earlier
   estimate by hunk (23,990 B, 23,220 B, 11,460 B and 24,280 B). At the 1.35 times a
   factory build has run over its probe on earlier specs: 31,304 B (79.6 %), 30,216 B
   (76.8 %), 15,363 B (39.1 %) and 34,062 B (86.6 %) of 39,321 B, each under the line,
   US4 the nearest. Cut in three, US2 with the README measured 58 % and US3 with the
   counted pointing 59 % of 65,536 B at 1.35 times, so the README and the counted
   pointing moved to US4.
3. **A spec fixed mid-epic needs a relaunch.** *Check:* no builder edits
   `specs/067-goto-lands-where-it-measures/` or `.specify/`.
4. **An earlier story's test file is an existing test.** *Check:* US2 writes nothing in
   `field_timing.rs`; US3 nothing in `field_timing.rs` or `follow.rs`; US4 nothing in
   them or `answers.rs`; only US2 adds to `goto.rs`'s tests module.
5. **No new support file.** *Check:* nothing new under `crates/finder/tests/support/`;
   the field-timing rig's `Slow` and `Late` live in `field_timing.rs`, the level and
   one-sync rigs are `tilt.rs`'s `rig_with` with their builders in `follow.rs`.
6. **An oracle copied from the code proves nothing.** *Check:* every expected place is
   the simulator's truth, the catalog's or Astronomy Engine's literal; every expected
   turn is the counts' own degrees or the simulator's true direction; the counted
   pointing's RA and Dec are checked against a catalog place.
7. **Track and the model are not written.** *Check:* `crates/finder/src/tracking.rs` and
   `crates/finder/src/model.rs` are unchanged (061 and the tracking brief queue).
8. **"finder camera", never "finder" alone.** *Check:* every new message and label.
9. **No page file.** *Check:* nothing under `crates/finder/web/` changes (069's).

## Risks

| Risk | Answer |
|---|---|
| A real night's cadence wanders (frames that do not solve, a slow download). | The next frame measures the same move, judged at the moment aimed for (US1-S4); the target then lies a frame's drift from the aim point as the GoTo ends, until Track or the next GoTo. |
| The overrun of one move does not predict the next. | It is measured afresh at every move; the margin covers 0.25 s more; a stalled move's overrun is carried to the next move once, which may aim it a few frames late, judged at the aim all the same; the field check logs overruns. |
| The follow check fires on a sound mount. | Its line is the done line or the model's largest unfitted tilt over the move; on the field night the measured altitude play was 16″ and no azimuth play, and a move from a sync starts and ends on the approach's side. |
| The follow check misses a slip of under half a move, or a mount whose counts hunt at rest leaves a first move unchecked. | The five corrections still bound the GoTo, as today; corrections start from the carried sync; the log says which moves were checked. |
| 061 and this spec both change the GoTo's judging. | § Interplay: 061 stays held and drops its GoTo half before it is ever unheld (the owner's answer of 2026-12-01); this spec does not wait on it. |
| 071 (not landed) also writes `GLOSSARY.md`, `crates/finder/README.md` and `crates/finder/src/api.rs`. | 067 may build beside 071, and whichever lands second takes the other's lines. |
| A sibling draft lands first. | § Interplay: the second to land re-anchors on the first. |
| The counted pointing or the destination is wrong when the model is. | It says so: `source` `counts`, the glossary's words, and the README's "only as good as the model". |

## Refinement Record

Drafted on 2026-11-30 by the plate-solver operator seat's spec-draft session against
`main` at 21d5354a, from a probe of that day on `probe/067` (468c9e85 to 1cc79892), and
folded the same day through a cynical review (round 1), each change built on the probe
(79dd4d42 to 73f24ad3) with every new scenario's test failing on the base before it as
§ Constitution Check says, and a reading of § What was run and what was read.
Probe-built from this text the same day (round 1, `probe/067-r1`, e3276258 to d7cd9386:
no blocking defect, eight clarity defects) and those folded here, the fold's code and
test on that branch (0b580bd7, 2430cf2e). The owner answered decision 4 ((b)) on
2026-11-30 and the others, with every owner approval, on 2026-12-01, each with its
recommendation; the record is written to the answers. Re-anchored on 2026-12-01 onto
`main` at cff604b0 (065 and 068 landed): every `path:line` read again (none moved), the
last writers read again (068's US2 for the finder README). Writes come from the
task text. Shared writes name the spec story
that last wrote the same file on `main`; within the spec, each story's files written by
an earlier one are ordered by `depends_on_merged`. Nothing in this record is an owner
approval: those are in spec.md, granted by the owner on 2026-12-01.

```yaml
version: 1
reviewed_revision: cff604b050f1b2e6f00cda848601e8f3c9466604
stories:
  US1:
    tests:
      - path: crates/finder/tests/motion/goto/field_timing.rs
        status: new
        disposition: add
        assertion: "field-timing rig (1 deg base tilt toward 130, 0.3 deg backlash; Slow 0.8 s a positioning command, Late 1 s, frames exposure plus 850 ms, 1000 ms exposure) after Rig::second, target M77, GoTo with push_by(0.1, 0.0) at the first solving: last state done, correction 1, error_arcsec under 15, and the simulator's true eyepiece at the 0.1 s read nearest the last frame_time under 15 arcsec from M77's catalog place"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/motion/goto/field_timing.rs
        status: new
        disposition: add
        assertion: "field-timing rig after Rig::second: M81 at 500 ms, M42 at 2000 ms and M45 at 1000 ms in turn, each after 6 s at its timing, each GoTo with push_by(0.1, 0.0) at the first solving: each last state done with correction at most 2, and the true eyepiece at its last frame_time under 15 arcsec from its catalog place"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/motion/goto/field_timing.rs
        status: new
        disposition: add
        assertion: "field-timing rig after Rig::second, target Jupiter, GoTo with push_by(0.1, 0.0) at the first solving: done with correction at most 2; the true eyepiece at the last frame_time under 15 arcsec from Jupiter's place at that frame_time and under 210 arcsec from Astronomy Engine's 110.5762, 22.3651"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/motion/goto/field_timing.rs
        status: new
        disposition: add
        assertion: "field-timing rig after Rig::second at 1500 ms, frame interval then 6000 ms, Late solving no star on every frame id divisible by 3, 12 s on: GoTo to M77 then to M42, each with push_by(0.1, 0.0) at the first solving: each done with correction at most 2 and error_arcsec under 15; over the reads from the last move to solving until the end, the least distance between the true eyepiece and the catalog place under 15 arcsec"
        decision: "spec.md:US1-S4"
    preserved_behavior:
      - "Planner::plan and the second sync's plan are as at 21d5354a; Track's keyhole reads Planner::plan"
      - "the measuring frame (053's), the settle of 0.5 s, the 30 s wait, five corrections, the 1 arcmin done line, the states and the refusals are unchanged"
      - "every existing GoTo, model and Track test passes unchanged on the GoTo rig's timing"
      - "error_arcsec keeps its name, type and serialization; the README is not written in US1"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(/goto::field_timing/)'"
        - "cargo nextest run -p finder --locked --test motion -E 'test(/goto::/)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the night of plan.md § Outside the factory"
    writes:
      - crates/finder/src/goto.rs
      - crates/finder/tests/motion/goto/field_timing.rs
      - crates/finder/tests/motion/goto/mod.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/goto.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US2
        disposition: merge_order
        reason: "067 depends_on_landed 060, whose US2 last changed goto.rs (996ec6a0)"
      - path: crates/finder/tests/motion/goto/mod.rs
        other_spec: 053-second-sync-fits-base-tilt
        other_story: US2
        disposition: merge_order
        reason: "067 depends_on_landed 053, whose US2 last changed goto/mod.rs (9e344373)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/motion/goto/follow.rs
        status: new
        disposition: add
        assertion: "level rig (no base tilt, 0.3 deg backlash, Stars) after Rig::second, set_slip_per_move(Azimuth, 360), GoTo to M42 read to its end: failed at correction 0, the reason parsed as the azimuth axis turned <turn> but the telescope moved <moved>: check the mount for a snag or a slipping clutch, turn over 1 deg and within 0.1 deg of the azimuth counts' turn, moved under 0.5 arcmin, the true azimuth moved under 1 arcmin, a stop recorded"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/motion/goto/follow.rs
        status: new
        disposition: add
        assertion: "level rig after Rig::second, GoTo to M42; at the first solving push_by(0.1, 0.0) and set_slip_per_move(Azimuth, 360): failed at correction 1 naming the azimuth axis, turn over 2 arcmin and within 0.2 arcmin of the counts' turn from the azimuth counts read at the first correcting read (Mount::state inside finish_with's closure with now_or_never), moved under 0.5 arcmin"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/motion/goto/follow.rs
        status: new
        disposition: add
        assertion: "level rig after Rig::second, set_slip_per_move(Altitude, 360), GoTo to M42: failed at correction 0 naming the altitude axis, turn within 0.5 deg of the altitude counts' turn, moved under 0.5 arcmin"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/motion/goto/follow.rs
        status: new
        disposition: add
        assertion: "level rig after Rig::sync, set_slip_per_move(Azimuth, 76), POST /api/model/second-sync 200, read to its end: failed naming the azimuth axis, turn at least 90 deg and within 1 deg of the counts' turn, moved within 0.1 deg of the true azimuth turn, which is between 5 and 45 deg"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/motion/goto/follow.rs
        status: new
        disposition: add
        assertion: "level rig after Rig::second, GoTo to M42, at each new solving push_by(0.3, 0.0) when its correction is even and push_by(0.0, 0.3) when odd: failed at correction 5, reason exactly failed after 5 corrections, error_arcsec at least 60, correcting reads numbered [1, 2, 3, 4, 5]"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/motion/goto/sim.rs
        status: existing
        disposition: replace
        assertion: "014's test renamed repeated_half_degree_slips_fail_at_the_first_correction_naming_the_axis, its 0.5 deg azimuth push at each solving unchanged: failed at correction 1, error_arcsec at least 60, reason starting the azimuth axis turned, a stop recorded, correcting reads [1]"
        decision: "spec.md:US2-S6; owner approval 3"
      - path: crates/finder/tests/motion/goto/follow.rs
        status: new
        disposition: add
        assertion: "one-sync rig (rig_with, zero points putting 4500 counts at alt 52.5 az 107.2, 0.3 deg backlash, Stars; moved to [4500, 4500], night reset, one sync, no base tilt): with 2 deg toward 225 a GoTo to the place at alt 54 az 180, on a fresh such rig to alt 50.5 az 40, and with 1 deg toward 270 to alt 54 az 180, each through GoTo::start_target: each done with correction at most 2 and the model's base_tilt None"
        decision: "spec.md:US2-S7"
      - path: crates/finder/tests/motion/goto/follow.rs
        status: new
        disposition: add
        assertion: "one-sync rig with 2 deg toward 315: a GoTo to the place at alt 47.1 az 217.8 that at the first solving sets set_slip_per_move(Azimuth, 360), and on a fresh such rig a GoTo to alt 52.5 az 108.5 that at the first solving does push_by(0.1, 0.0) and the same snag: each failed at correction 1 naming the azimuth axis, turn over 2 arcmin, moved under half the turn"
        decision: "spec.md:US2-S8"
      - path: crates/finder/src/goto.rs
        status: new
        disposition: add
        assertion: "goto.rs tests module, new unit test: the one-sync model (counts 360 a revolution, sync at axis [0, 45], az 0, alt 45); unfollowed from that sync to a sync at axis [179.9, 45] solved at az 180.1 answers None, and to one solved at az 2.0 answers exactly the azimuth axis turned 179.9° but the telescope moved 2.0°: check the mount for a snag or a slipping clutch"
        decision: "spec.md:US2-S9"
    preserved_behavior:
      - "five corrections bound a GoTo whose every move is followed"
      - "053's taken as a slip: no base tilt fitted when the second sync's move was followed"
      - "the model takes its syncs, slips and epochs as at 21d5354a; no epoch opened during a GoTo ends it"
      - "Track's GoTo after a nudge, and every push, nudge and Track test, pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked -E 'test(/goto::follow|repeated_half_degree|a_half_turn/)'"
        - "cargo nextest run -p finder --locked --test motion --test mcp"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the night of plan.md § Outside the factory"
    writes:
      - crates/finder/src/goto.rs
      - crates/finder/tests/motion/goto/follow.rs
      - crates/finder/tests/motion/goto/sim.rs
      - crates/finder/tests/motion/goto/mod.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/goto.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US2
        disposition: merge_order
        reason: "067 depends_on_landed 060, whose US2 last changed goto.rs (996ec6a0)"
      - path: crates/finder/tests/motion/goto/sim.rs
        other_spec: 028-finder-tests-do-less
        other_story: US5
        disposition: merge_order
        reason: "067 depends_on_landed 028, whose US5 last changed goto/sim.rs (49bb210f)"
      - path: crates/finder/tests/motion/goto/mod.rs
        other_spec: 053-second-sync-fits-base-tilt
        other_story: US2
        disposition: merge_order
        reason: "067 depends_on_landed 053, whose US2 last changed goto/mod.rs (9e344373)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/motion/goto/answers.rs
        status: new
        disposition: add
        assertion: "GoTo rig after Rig::second, POST /api/track on, read until track.state tracking: POST /api/goto 200; for 3 s track tracking NGC 1976, goto.state never slewing, true eyepiece within 120 arcsec of M42's catalog place; target M45 chosen, the same for 3 s; no goto_refusal; POST /api/model/second-sync 409 with body exactly error Track is on: turn Track off first; POST /api/goto 200; read until track tracking Mel 22; then for 3 s tracking Mel 22 with the true eyepiece within 120 arcsec of M45's catalog place; on main 409 the mount is already moving"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/motion/goto/answers.rs
        status: new
        disposition: add
        assertion: "GoTo rig after Rig::second, GoTo to M42 with push_by(0.1, 0.0) at the first solving, read to its end: every read with error_arcsec has error_east_arcsec and error_north_arcsec whose hypot is within 0.5 arcsec of it, each within 10 arcsec of the true eyepiece's own at the read nearest its frame_time (RA less M42's wrapped times cos of M42's Dec, Dec less M42's); reads without error_arcsec have neither; at least 2 such reads; the first read has neither; on main no error_east_arcsec"
        decision: "spec.md:US3-S2"
    preserved_behavior:
      - "MCP's goto_target and direct moves answer Track is on and set_tracking answers as 016 gives them"
      - "the page's GoTo with Track off and every route answer with Track off are as at 21d5354a"
      - "the goto progress without an error serializes as at 21d5354a"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(/goto::answers/)'"
        - "cargo nextest run -p finder --locked --test motion --test mcp"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the night of plan.md § Outside the factory"
    writes:
      - crates/finder/src/api.rs
      - crates/finder/src/goto.rs
      - crates/finder/tests/motion/goto/answers.rs
      - crates/finder/tests/motion/goto/mod.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/api.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "067 depends_on_landed 060, whose US3 last changed api.rs (fc5435f5)"
      - path: crates/finder/src/goto.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US2
        disposition: merge_order
        reason: "067 depends_on_landed 060, whose US2 last changed goto.rs (996ec6a0)"
      - path: crates/finder/tests/motion/goto/mod.rs
        other_spec: 053-second-sync-fits-base-tilt
        other_story: US2
        disposition: merge_order
        reason: "067 depends_on_landed 053, whose US2 last changed goto/mod.rs (9e344373)"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/motion/goto/counted.rs
        status: new
        disposition: add
        assertion: "GoTo rig read every 0.1 s until model appears: at least one read with mount.connected true and model null has no mount.counted; after Rig::second, POST /api/track on, read until tracking, 1 s on: mount.counted.source counts, alt_deg and az_deg within 120 arcsec of the true eyepiece's, alt_deg within 20 arcsec of the true eyepiece's altitude (refraction removed), ra_deg and dec_deg within 120 arcsec of M42's catalog place, session time less counted.time in 0 to 0.5 s"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/motion/goto/counted.rs
        status: new
        disposition: add
        assertion: "GoTo rig after Rig::second, target M81, POST /api/goto, read every 0.1 s until solving, mount read from Session::snapshot inside finish_with's closure at the same moment as the goto read: at least 5 distinct mount.counted.time while goto.state slewing and mount.moving true, first and last more than 5 deg apart, each within 0.5 deg of the true eyepiece's alt and az at the read nearest its time (within 0.051 s); each such read's goto.destination within 0.1 deg of the true eyepiece at the first solving read, its to_go_deg within 0.5 deg of the true eyepiece's distance from there at the read nearest the counted time, the first over 5 deg; read to the end: the last progress has no destination"
        decision: "spec.md:US4-S2"
    preserved_behavior:
      - "mount's connected, board, firmware, moving and resets omitted at 0 are unchanged"
      - "the goto progress without a destination serializes as at 21d5354a"
      - "053's, 060's and 068's pinned README sentences are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(/goto::counted/)'"
        - "cargo nextest run -p finder --locked"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the night of plan.md § Outside the factory"
    writes:
      - crates/finder/src/goto.rs
      - crates/finder/src/api.rs
      - crates/finder/src/live.rs
      - crates/finder/src/session.rs
      - crates/finder/README.md
      - GLOSSARY.md
      - crates/finder/tests/motion/goto/counted.rs
      - crates/finder/tests/motion/goto/mod.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/goto.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US2
        disposition: merge_order
        reason: "067 depends_on_landed 060, whose US2 last changed goto.rs (996ec6a0)"
      - path: crates/finder/src/api.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "067 depends_on_landed 060, whose US3 last changed api.rs (fc5435f5)"
      - path: crates/finder/src/live.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US6
        disposition: merge_order
        reason: "067 depends_on_landed 057, whose US6 last changed live.rs (2ebfdec6)"
      - path: crates/finder/src/session.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US2
        disposition: merge_order
        reason: "067 depends_on_landed 060, whose US2 last changed session.rs (996ec6a0)"
      - path: crates/finder/README.md
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "067 depends_on_landed 068, whose US2 last changed the finder README (cff604b0)"
      - path: GLOSSARY.md
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US4
        disposition: merge_order
        reason: "067 depends_on_landed 060, whose US4 last changed GLOSSARY.md (c46e735d)"
      - path: crates/finder/tests/motion/goto/mod.rs
        other_spec: 053-second-sync-fits-base-tilt
        other_story: US2
        disposition: merge_order
        reason: "067 depends_on_landed 053, whose US2 last changed goto/mod.rs (9e344373)"
    open_questions: []
```
