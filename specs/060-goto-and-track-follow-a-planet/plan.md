# Implementation Plan: GoTo and Track Follow a Planet

**Branch**: `060-goto-and-track-follow-a-planet` | **Date**: 2026-11-27 | **Spec**: [spec.md](spec.md)

**Input**: `specs/060-goto-and-track-follow-a-planet/spec.md`

## Summary

A target today is a catalog object at a fixed J2000 place, and every reader takes its
`ra_deg` and `dec_deg` as they are. This plan adds the seven planets as targets by name,
with one rule: **a target's place is read at the moment it is used**. A new module,
`finder::planets`, works out each planet's geocentric astrometric J2000 place at a
console time from Paul Schlyter's orbital elements of date (US1). `Target` gains the
planet it is and the time its place was read, and three methods: `place(t)`, the place
at t (a catalog object's never moves); `at(t)`, the target as it stands at t; and
`hold(ra, dec, t)`, a place to move on from. US2 turns each reader of the session, push-to,
GoTo and Track into a reader of `place(t)` or `at(t)` at its own moment, and `follow`
holds the place pushed to with `hold`. US3 lists the planets first in search and makes
an imaging run's three readers read at the frame's moment: the centring, the hint's last
solve and 036's steering. US4 gives MCP's two tools their words, the README a section,
the glossary an entry and the page a planet's symbol. US5 makes the places Track is
given hold their moments: 057's centring holds each at its moment, and 055's nudge keeps
`at`. No timer, no rate offset and no new route or tool. Five stories, each built from
this text and measured (§ Plan traps 2).

## Technical Context

**Language/Version**: Rust (the workspace's toolchain, MSRV 1.96), TypeScript and React
for the page, as today.

**Primary Dependencies**: none new. No `Cargo.toml`, `Cargo.lock`, `package.json` or
`package-lock.json` change.

**Storage**: the session's state file keeps a planet's id (`Jupiter`) as it keeps a
catalog id; nothing else is stored.

**Testing**: `cargo nextest` (console, motion and MCP test binaries), Vitest and
Playwright, under the `lint` and `test` gates.

**Target Platform**: the console, as today; the scope node and the simulator are not
changed.

**The arithmetic.** Schlyter's day number is d = t/86,400 + 2,440,587.5 − 2,451,543.5
(the formulae's epoch, 2000 January 0.0 TT, read from console Unix time t as dynamical
time). For each body, each element is its value at the epoch plus its rate times d. The
eccentric anomaly E solves M = E − e sin E (start E = M + e sin M, ten Newton steps); the
orbit's x = a(cos E − e), y = a √(1 − e²) sin E, turned by the argument of perihelion w,
the inclination i and the node N to heliocentric ecliptic coordinates of date. For
Jupiter, Saturn and Uranus, the perturbations below are added to the heliocentric
longitude and latitude at the same radius. The Earth is the negative of the Sun's
geocentric position (the Sun's row). Light time: the planet is computed at d, its
distance from the Earth Δ in AU gives τ = Δ / 173.1446327 days, and the planet is
computed again at d − τ (two passes, the Earth at d). The geocentric vector of date is
turned about the ecliptic pole by −3.82394 × 10⁻⁵° · (d − 1.5) to the J2000 ecliptic
(d = 1.5 is J2000.0), then about the x axis by the J2000 obliquity, 23.43928°, to the
J2000 equator; right ascension is atan2(y, x) in [0°, 360°) and declination
atan2(z, √(x² + y²)).

**What the place leaves out**: aberration (up to 20″) and nutation (up to 17″), as every
catalog place in the console does; parallax, under 35″ for any planet (Venus at its
closest, 0.27 AU); ΔT, which moves the fastest planet under 7″. A solved frame is a
J2000 astrometric place too, so a GoTo's correction and Track's corrections compare like
with like.

**Accuracy** (run, § What was run): from 2026 to 2036, every 5 days, against Astronomy
Engine 2.1.19: Mercury 0.81′ at most (mean 0.25′), Venus 1.34′ (0.25′), Mars 2.20′
(0.46′), Jupiter 1.21′ (0.44′), Saturn 1.53′ (0.56′), Uranus 1.45′ (1.17′), Neptune
0.57′ (0.30′). Each planet's motion over an hour is within 0.25″ of Astronomy Engine's
over the same days.

**The places a reader needs.** GoTo's plan already reads a place at two estimates of
the arrival time (`crates/finder/src/goto.rs:330`), Track's rate loop at the times of
its rates and forecasts (`crates/finder/src/tracking.rs:822`,
`crates/finder/src/tracking.rs:835`), and 036's steering at a sub's mid-exposure
(`crates/finder/src/imaging/steering.rs:545`); each gets the time it needs, so `place(t)`
drops in where the two fields were read. § Readers lists them all.

**Performance**: one place is a few hundred floating-point operations; Track reads a
handful a second.

**Constraints**: no network, no hardware in any test; no `unsafe`; no new support file
under `crates/finder/tests/support/`.

**Scale/Scope**: five stories; about 9,000 B of new module, 14,000 B of reader changes,
the rest tests and words.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and the plate solver are untouched. A planet is one more bright point to the finder camera's solve; the probe measured the solve with one added (spec.md owner decision 4) and changes nothing in it. |
| II. Never weaken a gate | No existing test, golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. `playwright.config.ts` gains two list entries (owner approval 7). The only edits to existing test files are the `mod` lines of `crates/finder/tests/console/main.rs`, `crates/finder/tests/motion/main.rs` and `crates/finder/tests/mcp/main.rs` (SC-002). 049's unit test that pins `targets::search` (`crates/finder/src/targets.rs:602`) is kept whole by adding the planets at the route, not in `search`; the three test trackers that implement `Steered` build unchanged because `target_at` is a provided method (run: every test passed at each story's tip, § What was run). |
| III. Tests first, independent expectations | The oracles are Astronomy Engine's places, motions and altitude searches and Meeus's example 33.a, written as literals; the simulator's geometric eyepiece, horizon transform and imaging solve with Saemundsson's refraction; 036's `tracking_error`; OpenNGC's ids and names; the IAU constellation of a place; the scenarios' words and bounds. The tests that compare a reader with `Target::place` (US2-S3, US3-S2) also check Astronomy Engine's literal or the simulator's own solve. Time comes from a paused tokio clock, the simulator's virtual clock or a `FixedClock`. Each story's new tests failed on the story before it (§ What was run); US5-S3, which guards 055's nudge, fails there only as US5-S1's binary does not build: built alone on US3 it passes, since the nudge already keeps `at`. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml` or `Cargo.lock` change, no `unsafe`, nothing under `proto/`, `crates/math-core`, `crates/pattern-database` or `crates/database-generation`, no `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no download): **a Rust ephemeris crate**: none is cached; neither `~/.cargo/registry/src/` nor the factory's `~/.cache/ergane/rust/cargo/registry/src/` holds any ephemeris, VSOP87, ELP, SOFA or ERFA crate (sources or cached `.crate` files), so none can be tried or adopted without the network, and none is named here as checked. **The repository's `reference-solutions/`**: tetra3, cedar-solve and cedar-detect, a solver and a detector, no ephemeris; `docs/research/` names N.I.N.A. and KStars for centring and stacking, never planets. **Astronomy Engine 2.1.19** (Don Cross, MIT), a JavaScript copy outside the repository: its planets are truncated VSOP87 series whose tables, the Earth's among them, are 32,480 B of its 421,280 B `astronomy.js` (its lines 386 to 1022); MIT is compatible with ADR 0003's MIT OR Apache-2.0, and a port would be about one story, but nothing here needs better than Schlyter's (spec.md owner decision 2 (c)), so it is the tests' oracle, used only to write their literals, and none of its source is read into `crates/`. **JPL's Keplerian elements** (E. M. Standish, Table 1, 1800 to 2050), public: measured 5.15′ for Saturn and 4.21′ for Jupiter, against 1.53′ and 1.21′ for Schlyter's (decision 2 (b)). **Paul Schlyter's "How to compute planetary positions"**, published elements of date and perturbation terms, written fresh from the published text: adopted. **The console's own ephemeris** (`crates/finder/src/ephemeris.rs:152`): the Sun alone, for the Sun guard, and `Position::Daily` (`crates/finder/src/ephemeris.rs:193`), Meeus's interpolation of a moving body's rising and setting, reused as it is. How Stellarium, KStars and Ekos, N.I.N.A., INDI or SynScan place and track a planet cannot be read from local sources. |

## Project Structure

### Documentation (this feature)

```text
specs/060-goto-and-track-follow-a-planet/
├── spec.md
├── plan.md
└── tasks.md
```

### Source Code (repository root)

```text
GLOSSARY.md                                     # US4: Planet; Target, Followed push
crates/finder/
├── README.md                                   # US4: ## Planets and an MCP paragraph
├── src/
│   ├── planets.rs                              # US1: new
│   ├── lib.rs                                  # US1: pub mod planets
│   ├── catalog.rs                              # US1: Family::Planet
│   ├── targets.rs                              # US1: Target's fields and methods,
│   │                                           #      planets(); US2: find; US3: SearchResult
│   ├── session.rs                              # US2: the views, the readout, the error
│   ├── pushto.rs                               # US2: class, guidance, rising
│   ├── goto.rs                                 # US2: the plan and the correction
│   ├── tracking.rs                             # US2: follow, target, the loop's places;
│   │                                           #      US3: target_at
│   │                                           #      US5: centre's two moments
│   ├── centre.rs                               # US5: moments, and its unit test
│   ├── api.rs                                  # US3: search lists the planets first
│   ├── imaging/mod.rs                          # US3: the last solve's key type
│   ├── imaging/solving.rs                      # US3: the hint keys its last solve by id
│   ├── imaging/steering.rs                     # US3: Steered::target_at
│   ├── imaging/run/console.rs                  # US3: the centring at the frame's time
│   └── mcp/tools.rs                            # US4: two descriptions
├── tests/
│   ├── console/main.rs                         # US1, US2, US3: mod lines
│   ├── console/planet_places.rs                # US1: new
│   ├── console/planet_targets.rs               # US2: new
│   ├── console/planet_search.rs                # US3: new
│   ├── motion/main.rs                          # US2, US3, US5: mod lines
│   ├── motion/planets.rs                       # US2: new
│   ├── motion/planet_readers.rs                # US3: new
│   ├── motion/planet_centring.rs               # US5: new
│   ├── mcp/main.rs                             # US4: mod line
│   └── mcp/planets.rs                          # US4: new
└── web/
    ├── playwright.config.ts                    # US4: two list entries
    ├── e2e/planets.spec.ts                     # US4: new
    ├── src/api.ts                              # US4: Family planet, Target.body
    ├── src/index.css                           # US4: .object-planet, .icon-planet
    ├── src/components/Symbol.tsx               # US4: the planet's symbol and label
    ├── src/components/TargetSheet.tsx          # US4: the hint
    ├── src/components/PlanetTarget.test.tsx    # US4: new
    └── dist/                                   # US4: rebuilt
```

## Interfaces

### `crates/finder/src/planets.rs` (US1, new)

```rust
//! The planets' places (060): Paul Schlyter's orbital elements of date, with the
//! perturbations of Jupiter, Saturn and Uranus ("How to compute planetary positions"),
//! one light-time step, and the general precession in longitude taken back to J2000.
//!
//! A place is geocentric and astrometric: J2000 right ascension and declination, as the
//! star catalogs and a solved frame give them, with no aberration or nutation, which the
//! console leaves out of every fixed object's place too. Time is the console's Unix
//! seconds, read as dynamical time: the 69 s between them moves a planet under 7″.

/// Julian date of Schlyter's epoch, 2000 January 0.0.
const EPOCH_JD: f64 = 2_451_543.5;
/// The speed of light in astronomical units a day.
const AU_PER_DAY: f64 = 173.144_632_7;
/// The obliquity of the ecliptic at J2000, in degrees.
const OBLIQUITY_J2000: f64 = 23.439_28;
/// The general precession in longitude, in degrees a day.
const PRECESSION_PER_DAY: f64 = 3.823_94e-5;

/// A planet a target can follow (060).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Body { Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune }

impl Body {
    /// The seven, outward from the Sun.
    pub const ALL: [Body; 7];
    /// Its name, as `"Saturn"`.
    pub fn name(self) -> &'static str;
    /// The planet of this name, whatever its case and surrounding spaces.
    pub fn named(name: &str) -> Option<Body>;
    /// Its geocentric astrometric J2000 right ascension, in `[0, 360)`, and
    /// declination, in degrees, at the console's Unix time `time`.
    pub fn place(self, time: f64) -> (f64, f64);
}
```

Schlyter's elements, one row a body in `Body` order and the Sun's last, each element at
the epoch and then its rate a day: N, N′, i, i′, w, w′ (degrees), a, a′ (AU), e, e′, M,
M′ (degrees). One `#[rustfmt::skip] const ELEMENTS: [[f64; 12]; 8]`, indexed by
`body as usize`, keeps rustfmt from spreading it over a hundred lines.

```text
Mercury  48.3313 3.24587e-5  7.0047  5.00e-8  29.1241  1.01444e-5  0.387098 0.0       0.205635  5.59e-10 168.6562 4.0923344368
Venus    76.6799 2.46590e-5  3.3946  2.75e-8  54.8910  1.38374e-5  0.723330 0.0       0.006773 -1.302e-9  48.0052 1.6021302244
Mars     49.5574 2.11081e-5  1.8497 -1.78e-8 286.5016  2.92961e-5  1.523688 0.0       0.093405  2.516e-9  18.6021 0.5240207766
Jupiter 100.4542 2.76854e-5  1.3030 -1.557e-7 273.8777 1.64505e-5  5.20256  0.0       0.048498  4.469e-9  19.8950 0.0830853001
Saturn  113.6634 2.38980e-5  2.4886 -1.081e-7 339.3939 2.97661e-5  9.55475  0.0       0.055546 -9.499e-9 316.9670 0.0334442282
Uranus   74.0005 1.3978e-5   0.7733  1.9e-8   96.6612  3.0565e-5  19.18171 -1.55e-8  0.047318  7.45e-9  142.5905 0.011725806
Neptune 131.7806 3.0173e-5   1.7700 -2.55e-7 272.8461 -6.027e-6  30.05826  3.313e-8 0.008606  2.15e-9  260.2471 0.005995147
Sun       0.0    0.0         0.0     0.0     282.9404  4.70935e-5  1.0      0.0       0.016709 -1.151e-9  356.0470 0.9856002585
```

The perturbations, in degrees, with Mj, Ms and Mu the mean anomalies of Jupiter, Saturn
and Uranus at d (angles in the brackets in degrees):

- Jupiter's longitude: −0.332 sin(2Mj − 5Ms − 67.6) − 0.056 sin(2Mj − 2Ms + 21) +
  0.042 sin(3Mj − 5Ms + 21) − 0.036 sin(Mj − 2Ms) + 0.022 cos(Mj − Ms) +
  0.023 sin(2Mj − 3Ms + 52) − 0.016 sin(Mj − 5Ms − 69).
- Saturn's longitude: +0.812 sin(2Mj − 5Ms − 67.6) − 0.229 cos(2Mj − 4Ms − 2) +
  0.119 sin(Mj − 2Ms − 3) + 0.046 sin(2Mj − 6Ms − 69) + 0.014 sin(Mj − 3Ms + 32);
  its latitude: −0.020 cos(2Mj − 4Ms − 2) + 0.018 sin(2Mj − 6Ms − 49).
- Uranus's longitude: +0.040 sin(Ms − 2Mu + 6) + 0.035 sin(Ms − 3Mu + 33) −
  0.015 sin(Mj − Mu + 20).

### `crates/finder/src/targets.rs` and `catalog.rs` (US1; US2 and US3 add one piece each)

```rust
pub struct Target {
    // ... every field as today ...
    /// The planet it is, absent for a catalog object (060).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub body: Option<Body>,
    /// For a planet, the console time at which `ra_deg` and `dec_deg` are its place:
    /// a writer of a place holds it with [`Target::hold`]; a writer of an offset to
    /// the place keeps `at`.
    #[serde(skip)]
    pub at: f64,
}

impl Target {
    /// Its J2000 place at console time `time`, in degrees: a catalog object's never
    /// moves; a planet's is `ra_deg` and `dec_deg` moved on as the planet has moved
    /// since `at` (060).
    pub fn place(&self, time: f64) -> (f64, f64);
    /// The target as it stands at console time `time`: for a planet, its place and
    /// constellation then, with `at` set to `time` (060).
    pub fn at(&self, time: f64) -> Target;
    /// Hold this place from console time `time`: a planet moves on from it as the
    /// planet moves (060).
    pub fn hold(&mut self, ra_deg: f64, dec_deg: f64, time: f64);
}

/// The seven planets as targets, outward from the Sun, their places at J2000.0 (060).
pub fn planets() -> &'static [Target];
```

`place`: none → `(ra_deg, dec_deg)`; some body → `(ra0, dec0) = body.place(at)`,
`(ra1, dec1) = body.place(time)`, `turn = (ra1 − ra0 + 180).rem_euclid(360) − 180`,
answer `((ra_deg + turn).rem_euclid(360), dec_deg + dec1 − dec0)`. `at`: a clone; for a
planet `(ra_deg, dec_deg) = place(time)`, `at = time`, `constellation =
constellation::containing(ra_deg, dec_deg).abbr` (`crates/finder/src/constellation.rs:73`).
`planets()`: a `OnceLock<Vec<Target>>` built from `Body::ALL` at 946,728,000 s (J2000.0
in Unix seconds), each `Target { id: name, messier: None, common_names: [], code:
"Planet", kind: "Planet", family: Family::Planet, ra_deg, dec_deg, constellation,
major_arcmin: None, minor_arcmin: None, pa_deg: None, mag: None, body: Some(body), at }`.
The catalog's parser (`crates/finder/src/targets.rs:150`) sets `body: None, at: 0.0`.
`Family` (`crates/finder/src/catalog.rs:22`) gains, after `Star`, `/// The planets (060),
never in the catalogs.` `Planet`; `similar` answers `&[Self::Planet]` and `plural`
`"planets"`. `lib.rs` gains `pub mod planets;` after `pub mod mount_sky;`
(`crates/finder/src/lib.rs:102`).

US2 adds: `find` (`crates/finder/src/targets.rs:236`) begins `if let Some(body) =
Body::named(id) { return planets().iter().find(|p| p.body == Some(body)); }` and its doc
comment reads "Find a planet by its name, or a Messier, NGC, IC or addendum id,
including duplicate aliases."

US3 adds: `SearchResult::object` (`crates/finder/src/targets.rs:19`) becomes `Target`,
documented "The canonical catalog object, a planet where it stands at the read's time
(060).", and `SearchResult::at` sets it to `object.at(time)`.

### `crates/finder/src/session.rs` and `pushto.rs` (US2)

- `SessionView::target` (`crates/finder/src/session.rs:680`) becomes `Option<Target>`,
  documented "The resolved canonical catalog object, if selected; a planet where it
  stands at this read's time (060).", filled with `self.target.map(|target|
  target.at(time))` (`crates/finder/src/session.rs:777`); `Session::track_target`
  passes `&target` to `pushto::class` (`crates/finder/src/session.rs:967`).
- `TrackRun`'s view sets `target: self.target.at(time)`
  (`crates/finder/src/session.rs:254`), and its readout's place when no push is
  followed is `self.target.place(time)` (`crates/finder/src/session.rs:210`).
- `Session::track_live_pointing` (`crates/finder/src/session.rs:1181`) reads
  `let (target_ra, target_dec) = target.place(now);` once, with `now` the pointing's
  time, and uses the two for its error and its separation.
- `pushto::class` and `pushto::guidance` (`crates/finder/src/pushto.rs:30`,
  `crates/finder/src/pushto.rs:115`) begin `let target = &target.at(time);`, and
  guidance's rising (`crates/finder/src/pushto.rs:139`) asks `ephemeris::next_times`
  with a new private `position(target, time) -> Position`: `Position::Fixed` for a
  catalog object; for a planet, `Position::Daily { epoch_jd: sky::julian_date(midnight),
  coordinates, delta_t_seconds: 0.0 }`, where `midnight = time.div_euclid(86_400) ·
  86_400` and `coordinates` are `target.place(at)` precessed with
  `sky::precess_from_j2000(ra, dec, sky::julian_date(at))` at `at` = midnight − 1 day,
  midnight and midnight + 1 day.

### `crates/finder/src/goto.rs` and `tracking.rs` (US2; US3 adds `target_at`)

- `Planner::plan` (`crates/finder/src/goto.rs:330`) reads `let (ra_deg, dec_deg) =
  target.place(time);` inside its `plan_place` closure, where `time` is the arrival
  estimate, and passes the two to `sky::alt_az`.
- `GoTo::target` drops its `.cloned()` (`crates/finder/src/goto.rs:700`), since the
  snapshot's target is owned now.
- The correction (`crates/finder/src/goto.rs:1105`) measures `separation(pointing.ra_deg,
  pointing.dec_deg, ra_deg, dec_deg)` with `(ra_deg, dec_deg) =
  target.place(pointing.time)`.
- `Tracker::follow` (`crates/finder/src/tracking.rs:373`) replaces its two assignments
  with `target.hold(ra_deg, dec_deg, self.shared.clock.now());`.
- `Tracker::target` (`crates/finder/src/tracking.rs:472`) answers
  `t.place(self.shared.clock.now())`. US3 splits it: `target()` answers
  `self.target_at(self.shared.clock.now())`, and the new
  `pub fn target_at(&self, time: f64) -> Option<(f64, f64)>`, documented "The J2000
  place being tracked as it stands at console time `time`, which a planet's moves on
  to (060); `None` when off.", answers `t.place(time)`; `impl Steered for Tracker`
  (`crates/finder/src/tracking.rs:638`) gains `fn target_at(&self, time: f64) ->
  Option<(f64, f64)> { self.target_at(time) }`.
- `Shared::pointing`'s wind (`crates/finder/src/tracking.rs:681`) reads `let (ra_deg,
  dec_deg) = target.place(time);` and adds the pointing's offsets to them.
- `Shared::place` and `Shared::axis_frame` (`crates/finder/src/tracking.rs:822`,
  `crates/finder/src/tracking.rs:835`) read `target.place(time)` for the place and for
  north.

### 057's centring: `Tracker::centre` and `crates/finder/src/centre.rs` (US5)

- `Tracker::centre` (`crates/finder/src/tracking.rs:398`) becomes
  `pub async fn centre(&self, from: (f64, f64, f64), to: (f64, f64, f64), model: Model)
  -> Result<(), String>`, each place `(ra_deg, dec_deg, at)`; its doc gains "Each place
  is held at `at`, the console time it is the place of (060's FR-003)." Its
  `step_between` closure (`crates/finder/src/tracking.rs:404`) builds each from a copy
  of the place held with `Target::hold(ra_deg, dec_deg, at)`, in place of
  `Target { ra_deg, dec_deg, ..held.clone() }`.
- `crates/finder/src/centre.rs` gains, after `centre`, `fn moments(start: f64,
  exposure_ms: f64, now: f64, tapped: bool) -> (f64, f64)`, documented "The console
  times a centring's two places are of (060's FR-003: a writer of a place holds it at
  its moment): the solve's place at the set point is the frame's at its mid-exposure,
  `start` + `exposure_ms` / 2000; the place to centre is a tapped point's at that same
  mid-exposure, and the session's target's at `now`.", answering `(mid, if tapped {
  mid } else { now })`. `centre` calls it once its frame is read, as
  `moments(start, frame.exposure_ms, now, point.is_some())`, gives the tapped point
  (`crates/finder/src/centre.rs:134`) or the session's target
  (`crates/finder/src/centre.rs:140`) the second, and the solve's place
  (`crates/finder/src/centre.rs:169`) the first, in its call to `Tracker::centre`
  (`crates/finder/src/centre.rs:172`). The imaging run's `centre` step reaches it through
  `centre::centre` with no point (`crates/finder/src/imaging/run/console.rs:338`), so the
  run is unchanged.
- 055's `Tracker::nudge` (`crates/finder/src/tracking.rs:386`) is not changed: it stores
  `moved(held, east, north)` (`crates/finder/src/tracking.rs:389`), a writer of an
  offset that keeps `at`, and US5-S3 guards it now that the place held moves.

### `crates/finder/src/api.rs` and the imaging readers (US3)

- `api::search` (`crates/finder/src/api.rs:1683`): `let limit =
  limit.unwrap_or(20).clamp(1, 50); let typed = q.to_lowercase();` then
  `targets::planets().iter().filter(|p| p.id.to_lowercase().starts_with(&typed))
  .chain(targets::search(q, limit)).take(limit)`, each mapped through
  `SearchResult::at` as today.
- The centring (`crates/finder/src/imaging/run/console.rs:477`, its separation at
  `crates/finder/src/imaging/run/console.rs:530`): the frame view it already filters by
  the frame's id is kept as `latest`; `time` is `latest.start + latest.exposure_ms /
  2000`, or the console's time now when `start` is absent; the separation is measured
  from `targets::find(&target.id).map_or((target.ra_deg, target.dec_deg), |found|
  found.place(time))`. `RunTarget` (`crates/finder/src/imaging/run.rs:226`) keeps its
  shape, and `ConsoleMount::target` (`crates/finder/src/imaging/run/console.rs:122`)
  still fills it from the session's view at the run's start.
- The hint (`crates/finder/src/imaging/solving.rs:629`): beside the target's place
  (`crates/finder/src/imaging/solving.rs:649`, unchanged) it reads the target's `id`;
  the last solve counts while its kept id equals it
  (`crates/finder/src/imaging/solving.rs:663`), with the comment "(FR-014): its id,
  since a planet's place moves (060)"; the solve's end keeps `target.id`
  (`crates/finder/src/imaging/solving.rs:808`). `LastSolve`
  (`crates/finder/src/imaging/mod.rs:413`) becomes `((f64, f64), Option<String>)`.
- `Steered` (`crates/finder/src/imaging/steering.rs:83`) gains, after `target`,
  `/// That place at console Unix time `time`, which a planet's moves on to (060).
  /// Unless a tracker says otherwise, `target`'s.` `fn target_at(&self, _time: f64) ->
  Option<(f64, f64)> { self.target() }`; `Steering::accepted`
  (`crates/finder/src/imaging/steering.rs:565`) asks `tracker.target_at(time)`, `time`
  the sub's mid-exposure it already has. No word 036's
  `steering_source_uses_only_mount_neutral_terms` forbids is written there.

### `crates/finder/src/mcp/tools.rs` (US4)

The `#[tool(description = …)]` of `set_target` (`crates/finder/src/mcp/tools.rs:619`)
and of `search_targets` (`crates/finder/src/mcp/tools.rs:703`) take FR-011's words
exactly. No tool's arguments, schema or answer change.

### The README (`crates/finder/README.md`, US4)

Before `### MCP under WSL2: portproxy or mirrored mode` (`crates/finder/README.md:223`),
after the paragraph before it and a blank line, naming tools that exist
(`crates/finder/src/mcp/tools.rs:438`, `crates/finder/src/mcp/tools.rs:563`,
`crates/finder/src/mcp/tools.rs:720`):

```markdown
A planet is a target by its name: `set_target` and `set_session` take `Saturn`
as they take `M42`, `search_targets` lists the planets whose name the query
begins first, and `get_guidance`, `goto_target` and `set_tracking` treat a planet
as any target, at its place at the moment (§ Planets).
```

Before `## Simulated night and live stream` (`crates/finder/README.md:580`):

```markdown
## Planets

The seven planets, Mercury to Neptune, are targets by name, in any case: `PUT
/api/session` with `{"target":"saturn"}` chooses Saturn, and a restart keeps it as
it keeps a catalog id. The Moon, the Sun, Pluto, comets and asteroids are not
targets. `GET /api/targets` lists first the planets whose name the query begins,
outward from the Sun, then the catalog's answer, within the same `limit`.

A planet's place moves against the stars, so the console works it out at each
moment: from Paul Schlyter's orbital elements of date, with the perturbations of
Jupiter, Saturn and Uranus and one light-time step, as a geocentric J2000 place like
the catalog's, with no parallax (under 35″ for any planet). From 2026 to 2036 it is
within 2.5′ of Astronomy Engine's (VSOP87) place, and within 1.6′ for all but Mars.
A planet's target carries `"body"` (as `"saturn"`), `"kind":"Planet"`,
`"family":"planet"` and no magnitude; its `ra_deg`, `dec_deg` and `constellation`
are those at the read's time, in the session, `track` and search results alike.
Its rising, transit and setting come from its places of date on the day before,
the day of and the day after.

A GoTo plans to the place at the expected arrival and corrects to the place when
each frame was taken. Track holds the place as it moves, in its rates, corrections,
reversal forecasts, keyhole plan and endings: Mercury moves up to 5.5′ an hour,
Venus 3.1′, Mars 2.0′, Jupiter 36″, Saturn 20″, Uranus 9″ and Neptune 6″. A push by
hand that Track follows moves on with the planet from the place followed. An
imaging run centres each frame on the place when it was taken. The finder camera
still solves on the stars around the planet, which is one more bright point to the
solve; where a planet's field has too few stars to solve, raise the finder
camera's gain on Setup, then its exposure up to 4 s.

A live stack registers its subs on the stars, so a planet smears across it by its
own motion: at the imaging camera's 0.55″ a pixel, Saturn up to 36 pixels an hour,
Jupiter 66 and Venus 343. Single frames hold it where Track holds it.
```

### The glossary (`GLOSSARY.md`, US4)

**Target** (`GLOSSARY.md:9`) and **Followed push** (`GLOSSARY.md:99`) take FR-013's
words; **Planet** follows **Target**, before **Site**, as FR-013 writes it.

### The page (`crates/finder/web/src/`, US4)

- `api.ts`: `Family` (`crates/finder/web/src/api.ts:4`) adds `"planet"`, one member a
  line as Prettier sets the longer union; `Target` gains `/** The planet a target is
  (060), its place where it stands at the read's time. */ body?: string;`.
- `Symbol.tsx`: the header comment ends "…, rayed circle for a planetary nebula, and a
  disc crossed by a line for a planet."; `FamilyShape`
  (`crates/finder/web/src/components/Symbol.tsx:24`) gains `case "planet":` with
  `<g {...common}><circle r={r * 0.55} /><path d={`M${-r} ${(3 * r) / 10}L${r} ${(-3 * r) / 10}`} /></g>`,
  whose `d` at `FamilyIcon`'s r of 8 (`crates/finder/web/src/components/Symbol.tsx:18`)
  is `M-8 2.4L8 -2.4`, unlike the globular cluster's and the planetary nebula's circle
  and path (`crates/finder/web/src/components/Symbol.tsx:36`,
  `crates/finder/web/src/components/Symbol.tsx:45`); `FAMILY_LABEL`
  (`crates/finder/web/src/components/Symbol.tsx:69`) gains `planet: "Planet"`.
- `index.css`: `.object-planet` joins `.object-star`'s group
  (`crates/finder/web/src/index.css:382`) and `.icon-planet` joins `.icon-star`'s
  (`crates/finder/web/src/index.css:498`).
- `TargetSheet.tsx`: the hint (`crates/finder/web/src/components/TargetSheet.tsx:133`)
  reads `Search by name, NGC, IC or Messier number, or a planet's name.`
- `playwright.config.ts`: owner approval 7's two entries.

## Readers

Every read of a target's place in `crates/finder/src/` at f6d4f5fd, found by searching
the whole crate for `ra_deg`, `dec_deg` and `vector()` on a target and for every holder
of a `Target`, and when each reads once this spec is built; the last two rows, which
054 and 057 added, probe round 2 found at b9a40ac0.

| Reader | At f6d4f5fd | Reads | Story |
|---|---|---|---|
| The session's view | `crates/finder/src/session.rs:777` | `at` of the read's time | US2 |
| Track's view and its readout | `crates/finder/src/session.rs:254`, `crates/finder/src/session.rs:210` | `at` and `place` of the read's time | US2 |
| Track's start: its class and its off-target check | `crates/finder/src/session.rs:967`, `crates/finder/src/session.rs:1044` | the view's `at` copy, made at that moment | US2 |
| The live pointing's error and separation | `crates/finder/src/session.rs:1181` | `place` of the frame's time | US2 |
| Push-to's class, guidance and placement | `crates/finder/src/pushto.rs:30`, `crates/finder/src/pushto.rs:115`, `crates/finder/src/pushto.rs:253` | an `at` copy of the time classed | US2 |
| Push-to's rising, transit and set | `crates/finder/src/pushto.rs:139` | `Position::Daily` of three places of date | US2 |
| GoTo's plan | `crates/finder/src/goto.rs:330` | `place` of each arrival estimate | US2 |
| GoTo's guard class | `crates/finder/src/goto.rs:820` | the class's own `at` copy | US2 |
| GoTo's correction | `crates/finder/src/goto.rs:1105` | `place` of the frame's time | US2 |
| `Tracker::follow` | `crates/finder/src/tracking.rs:373` | a writer: `hold` at now | US2 |
| `Tracker::target` | `crates/finder/src/tracking.rs:472` | `place` of now | US2 |
| Track's cable wind | `crates/finder/src/tracking.rs:681` | `place` of the pointing's time | US2 |
| Track's places: rates, forecasts, keyhole plan, endings | `crates/finder/src/tracking.rs:822` | `place` of each time asked | US2 |
| Track's axis frame: errors, steps, backlash | `crates/finder/src/tracking.rs:835` | `place` of each time asked | US2 |
| Search's results | `crates/finder/src/targets.rs:19` | `at` of the read's time | US3 |
| The imaging run's `RunTarget` | `crates/finder/src/imaging/run/console.rs:122` | the view's `at` copy at the run's start, kept for its view and record | (US2's view) |
| The imaging run's centring | `crates/finder/src/imaging/run/console.rs:530` | `place` of the frame's mid-exposure | US3 |
| The imaging solve's hint place | `crates/finder/src/imaging/solving.rs:649` | the view's `at` copy at the solve's ask | (US2's view) |
| The hint's last-solve key | `crates/finder/src/imaging/solving.rs:663`, `crates/finder/src/imaging/solving.rs:808` | the target's id | US3 |
| 036's steering | `crates/finder/src/imaging/steering.rs:565` | `target_at` of the sub's mid-exposure | US3 |
| The focus run's altitude (054; read at b9a40ac0) | `crates/finder/src/imaging/focus/run.rs:1032` | Track's view's `at` copy at the frame's time | (US2's view) |
| 057's centring's session target (read at b9a40ac0) | `crates/finder/src/centre.rs:140` | the view's `at` copy at now, held at now | US5 |

Not readers of a target: `catalog::similar` and the solve's overlays read the Messier
list's `DeepSkyObject`s (`crates/finder/src/catalog.rs:248`,
`crates/finder/src/solve.rs:590`), and `targets::search` reads catalog objects
(`crates/finder/src/targets.rs:251`); none holds a planet.

## What was run and what was read

The draft's probe, on `probe/060` cut from f6d4f5fd (12e67d7a, 7936ab78, c33b2c26,
36bc8297), built the stories before this text; the review's runs on its tip are folded
in below. The fold's probe, on the same branch, every commit built and tested with the
factory's toolchain, the logs and scratch in the operator's probe folder, outside the
repository:

- **07b2336a** sets the tree back to f6d4f5fd, so each story below is measured from it.
- **fa32cfb9**, US1 from this text: 20,260 B. Its four tests did not build on 07b2336a
  (no `finder::planets`, no `Target::place`); on its tip all four passed.
- **be4ac368**, US2: 23,855 B. On fa32cfb9 its six tests failed (`unknown target`); on
  its tip all six passed, US2-S5 with frames every 2 s, a quarter of the live solves
  of the rig's 500 ms.
- **7aecaf2e**, US3: 23,282 B. On be4ac368 its motion binary did not build (no
  `Steered::target_at`), and without US3-S4's test US3-S1 to US3-S3 failed: `sat` found
  `[NGC 7009]`, the centring's offset was 184.3″, and the second hint's source was
  `target`, which did not solve; on its tip all four passed.
- **28cf3ae3**, US4: 22,476 B, `dist` 1,109 B more. On 7aecaf2e its two MCP tests
  failed, on the tools' descriptions and on the README's missing `## Planets`, its three
  Vitest tests failed, and its browser test failed on the symbol's `path` (a check this
  fold added to US4-S6: without it the test passed, since every family's icon is an
  `svg`); on its tip all passed.
- **c34631bc** changes two comments' words only: `planets.rs`'s module doc uses no
  pronoun for the formulae's author, and US2-S5's comment gives no machine time.
- **7cdbd591**, measurements only, not a story: the narrow field near a planet (skipped
  unless `NARROW_DB` names the narrow database), Track's cadence (unless
  `PLANET_CADENCE` is set), the ten-year sweep (unless `PLANET_REFERENCE` names the
  reference) and the wide-field glare probe.
- **0d01ed22**, US3-S1's place check: the first answer for `jupiter` within 150″ of
  Astronomy Engine's Jupiter at START (792 B). Without it, search answering the entry's
  J2000.0 place survived every scenario (§ Mutations); with it that mutant fails at
  301,335″.

At each story's tip, at 7cdbd591 and at 0d01ed22 every gate passed: `cargo fmt --all
--check`, clippy with `-D warnings`, both doc builds, nextest (1,529, 1,535, 1,539 and
1,541 tests at US1 to US4, 1,545 after), the doc tests, `npm ci --offline`, the
typecheck, Prettier, Vitest (607 to US3, 610 from US4), the build, an unchanged `dist`
and `CI=1 npm run e2e` (34 to US3, 35 from US4). Each planet test's printed output was
logged with capture off. What they showed:

- **Places** (US1-S1): the 21 places within 2.5″ to 86.2″ of Astronomy Engine's (the
  worst Uranus at VENUS_HOUR); Meeus 33.a within 1.9″. The sweep, each planet at 731
  times from 2026 to 2036, every 5 days: the maxima of § Technical Context; each
  planet's motion over an hour within 0.25″ of Astronomy Engine's (the review's run).
- **Astronomy Engine itself** (the review's run): its apparent Venus 2.13″ from Meeus
  33.a and its Moon 2.71″ from 47.a, with ΔT taken as 59 s.
- **Candidates** (spec.md owner decision 2), in a script on the same days: JPL's
  Keplerian elements at most 0.61′ (Mercury), 0.97′, 2.21′, 4.21′, 5.15′, 1.23′ and
  0.79′ (Neptune); Schlyter's 0.78′, 1.32′, 2.19′, 1.21′, 1.53′, 1.45′ and 0.57′; a
  hybrid of Standish's elements with Schlyter's great-inequality terms was worse (Saturn
  17.74′). The Moon (decision 1): Schlyter's elements alone 138.03′, with the
  perturbations 5.65′ (mean 1.69′), geocentric, in Python only.
- **Motion**: Saturn moved 289.84″ in a day against Astronomy Engine's 290.24″ (US1-S3,
  US2-S1); a held and a followed Venus moved 84.30″ and −32.47″ in half an hour against
  Astronomy Engine's 84.33″ and −32.47″ (US1-S4, US2-S6).
- **Rising** (US2-S2): Saturn's rise to 15° 0.4 s from Astronomy Engine's
  `SearchAltitude`, Mercury's at MERCURY_DUSK 0.1 s; from Mercury's place at the read
  alone (`Position::Fixed`) 299.5 s early (Astronomy Engine's own fixed star at that place:
  about 300 s).
- **GoTo** (US2-S3): `done`, the eyepiece 20.4″ from Jupiter's place and 38.3″ from
  Astronomy Engine's.
- **Track** (US2-S4, US2-S5): with no pointing, 1,800 s on, 2.6″ from Astronomy Engine's
  Venus then and 87.2″ from its place at the start; through the live loop, 1,200 s on,
  11.0″ and 51.5″.
- **The imaging readers** (US3-S2 to US3-S4): the centring's offset 7.5″, the solve's
  separation from Venus at the frame's mid-exposure, against 184.3″ from the
  `RunTarget`'s place; the second solve hinted by `last_solve`; the steering's error
  7.165″ east and −3.600″ north, `tracking_error`'s at the sub's mid-exposure; Track's
  `target_at` 2.6″ from Astronomy Engine's Venus 1,800 s on, while its `target` was
  92.3″ from it.
- **The solve with a planet** (owner decision 4): on the simulator's wide finder camera,
  20 of 20 frames solved; with a point 20 times the brightest star's added at the
  centre, at (+37, −21) px and at (−80, +55) px: 58 the same within 10″, 2 moved 14″ and
  16″, 0 lost. On a narrow field like the rig's
  (`crates/finder/tests/console/planet_narrow_probe.rs`, the narrow Tycho database given
  as `NARROW_DB`): the counts and solves of owner decision 4, the limit set from the
  night's Pleiades and M42.
- **Track's cadence** (owner decision 4,
  `crates/finder/tests/motion/planet_cadence_probe.rs`, run when `PLANET_CADENCE` is
  set): through the live loop for 1,200 s, the worst after the first 120 s from the
  place held: Venus 11.4″ at one frame every 2 s and 525.2″ every 6 s; M66 11.1″, 11.6″
  and 517.2″ every 2, 4 and 6 s. Every 6 s, on both, Track followed a push nobody made,
  38.6 s in.
- **Hourly motion** (spec.md § Clarifications): Astronomy Engine, from 2026 to 2036,
  the most each planet moved in any hour.

**Probe round 1 and its fold** (2026-11-28). A builder built the four stories again from
this text alone, before the fold, on `probe/060-r1` from 7a563ab0 (f6d4f5fd's tree):
9e2440e2 US1, 9da8fd67 US2, 3880431d US3 and 26c7e0ba US4, each after a tests-first
commit that failed as tasks.md says, every gate passing at each tip; 0 blocking and 12
clarity defects, folded here. The fold's tests, on the same branch: e553e0f6 (US1-S1's
Mercury, US1-S2's wrapped entries, US1-S3's 15″), d06c7934 (US2-S3's GoTo on Jupiter's
entry, US2-S5's `track.target`) and 23ab121a (US4-S2's **Target**). At 23ab121a every
gate passed, with `cargo deny --offline check` and `cargo machete`: nextest 1,541
tests, the doc tests, Vitest 610, an unchanged `dist` and `CI=1 npm run e2e` 35. What
they showed:

- **Places**: Mercury at START 10.79″ from Astronomy Engine's (33.4″ with the light-time
  step left out); Saturn at START and a day on 9.33″ and 8.99″ (19.0″ and 19.3″ with its
  0.014 term's sign turned). Uranus's 0.015 term with its sign turned is 7.5″, 21.0″ and
  8.6″ from Astronomy Engine at START, VENUS_HOUR and LATER, against 69.2″, 86.2″ and
  69.3″ as written; from 2026 to 2036, every 5 days, in the draft's script, its worst is
  2.96′ (mean 1.26′) against 1.45′ (1.18′) as written; as written, Mars is the worst
  at 2.19′ (2.20′ in § Technical Context's sweep of the Rust). No local source prints
  Schlyter's terms: Astronomy Engine 2.1.19 cites Schlyter only for Saturn's magnitude.
- **GoTo and Track**: the GoTo on Jupiter's entry, whose fields are its place at
  J2000.0, ended `done` with the eyepiece 30.1″ from Astronomy Engine's Jupiter and the
  guidance's separation 0.0026°; through the live loop, Track's view 2.6″ from
  Astronomy Engine's Venus 1,200 s on, the eyepiece 6.4″ (53.8″ from its Venus at the
  start).
- **The re-anchor** (2026-11-28, `replay/060-on-e6b92e5d`): probe round 1's eleven code
  commits replayed onto `main` at e6b92e5d, six with list or paragraph conflicts kept
  both ways and `dist` rebuilt; every gate passed (nextest 1,657, Vitest 624, e2e 41 of
  41). Then the centring's fix (e19740cd), US2-S7 and the centring's test (6040c3c0) and
  the moments' unit test (22decccc): every gate passed (nextest 1,660, Vitest 624, e2e
  41 of 41); the centring's test then moved to its own file (e2a6e39c), clippy and the
  motion binary's nine planet tests passing. US2-S7 printed 84.30″ and −32.47″ of motion
  against Astronomy Engine's 84.33″ and −32.47″, and passes on 055's nudge as it landed.
  US5-S1 holds the place given within 0.001″ and moves it 84.30″ and −32.47″; with the
  old body, 84.303″ and −32.461″ from the place given, failing. The code's Venus is
  2.63″ from Astronomy Engine's then, so US5-S1 checks the place given and its motion,
  as US2-S6 does, not the absolute place.

**Probe round 2 and its fold** (2026-11-28). A builder built the five stories again from
the re-anchored text alone on `probe/060-r2` from 14edc018 (b9a40ac0 and the trio):
afe4c12f and c20a2770 US1, 02df67c8 to 9d56cc9a US2, 5405abe8 to f9285c73 US3, 1ae0cafe
to 0569bc34 US4, and 74476a62 and 4ad1f3f5 US5, each tests first, every gate passing at
every tip (nextest 1,647 to 1,662, Vitest 621 to 624, `CI=1 npm run e2e` 41 at US4's
and US5's); 0 blocking and 11 clarity defects, folded here. The fold's commits, on the
same branch: 82da5955 takes US2-S7 out of US2's `motion/planets.rs`, 32650bfe puts it
in US5's `planet_centring.rs` as US5-S3 with the stronger check, 74596e83 makes US5-S1
see the solve's place's moment, and c4af537a puts US3-S4's solve 0.002° of right
ascension east. At c4af537a every gate passed, with `cargo deny --offline check` and
`cargo machete`: `cargo fmt --all --check`, clippy with `-D warnings`, both doc builds,
nextest 1,662 tests, the doc tests, `npm ci --offline`, the typecheck, Prettier, Vitest
624, the build, an unchanged `dist` and `CI=1 npm run e2e` 41; each story's focused
command passed there (US2's `planets::` 4, US5's `planet_centring::` 2). What they
showed:

- **US5**: the centred place held 0.000″ from the place given, the telescope moved
  −33.36″ east and 0.06″ north against −0.01° of right ascension's −35.83″, and the
  place moved 84.303″ and −32.467″ in half an hour; a nudge of a place held half an hour
  moved it 59.87″. In round 2's throwaways of the same tests: with `from` keeping the
  held `at` the telescope moved −115.00″ east, with the two `at`s swapped the place was
  held 2.810″ off, and with the nudge holding its moved place at now the step was
  147.96″. Built alone on US3's code (a throwaway, restored), US5-S3 passes at 59.87″:
  055's nudge already keeps `at`.
- **US3**: US3-S4's last error 7.165″ east and −3.600″ north (7.200″ east with 0.002°
  of sky arc); US3-S2's frame, taken at once, 7.46″ from Venus then and 184.3″ from the
  `RunTarget`'s place (after a 5 s wait the untracked mount drifted, and it solved 82″
  from Venus).
- **Readers**: two the draft missed, read at b9a40ac0 (§ Readers' last two rows).

## Mutations

Each new or changed FR's check, mutated once on 7cdbd591 (the six marked † on 0d01ed22,
whose code is the same; five of them rewritten so the crate still builds with `-D
warnings`): the planet tests of the console, motion and MCP binaries for the code, the
MCP test for the words and Vitest's planet tests for the page (logs
`fold-r1-mutant-*.log`). The rows marked ‡ were run on probe round 1's code at 23ab121a
against all sixteen planet tests of the console, motion and MCP binaries (log
`fold-probe-r1-mutations.log`). The rows marked § were run at probe round 2's fold on
c4af537a against every planet test of the console and motion binaries and `centre.rs`'s
unit test, 18 tests (log `fold-probe-r2-mutations.log`). FR-015's two
`playwright.config.ts` entries are read from the diff; the browser run counts 41 tests
with them.

| Mutation | FR | Bitten by |
|---|---|---|
| `Body::named` without its trim | FR-001 | US1-S2 |
| the light-time step left out ‡ | FR-002 | US1-S1, US1-S3 |
| no precession back to J2000 † | FR-002 | US1-S1, US1-S3, US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US3-S1, US3-S4 |
| Saturn's 0.014 term with its sign turned ‡ | FR-002 | US1-S3 |
| Uranus's 0.015 term with its sign turned ‡ § | FR-002 | survives (read from the diff) |
| `Body::place` without its own wrap ‡ | FR-002 | US1-S2 |
| `place` without the wrap into [0°, 360°) | FR-003 | US1-S1 |
| `place` without the nearer-way turn § | FR-003 | survives (equivalent; read from the diff) |
| `at` keeps the old constellation | FR-003 | US1-S3, US2-S1 |
| `hold` leaves `at` † § | FR-003 | US2-S6, US5-S1 |
| `find` without the planets ‡ | FR-004 | US2-S1, US2-S2, US2-S3, US2-S5, US3-S2, US3-S3, US4-S1 |
| the session's view without `at` | FR-005 | US2-S1 |
| Track's view without `at` ‡ | FR-005 | US2-S5 |
| rising and setting from `Position::Fixed` | FR-007 | US2-S2 |
| guidance without its `at` copy ‡ | FR-007 | US2-S3 |
| `class` without its `at` copy ‡ | FR-007 | US3-S1 |
| GoTo's plan on the fields ‡ | FR-008 | US2-S3 |
| GoTo's correction on the fields ‡ | FR-008 | US2-S3 |
| GoTo's plan on the place at the GoTo's start § | FR-008 | survives (read from the diff) |
| Track's rate loop, wind and axis frame on the fields | FR-009 | US2-S4 |
| the live pointing's error on the fields | FR-009 | US2-S5 |
| Track's readout on the fields ‡ § | FR-009 | survives (read from the diff) |
| `Tracker::target` the fields † (§ with `target_at` left on the place) | FR-009 | US2-S6, US3-S4 (§ US2-S6) |
| `follow` writes the fields, no `hold` | FR-010 | US2-S6 |
| search lists the catalog first | FR-006 | US3-S1, US4-S1 |
| search answers without `at` † | FR-006 | US3-S1 |
| the centring on the `RunTarget`'s fields † § | FR-016 | US3-S2 |
| the hint keyed on the target's place | FR-016 | US3-S3 |
| 036 steering from `target()` § | FR-016 | US3-S4 |
| `target_at` at now † § | FR-016 | US3-S4 |
| `set_target`'s old description | FR-011 | US4-S1 |
| the README's smear sentence changed | FR-012 | US4-S2 |
| the glossary entry renamed | FR-013 | US4-S2 |
| **Target**'s words reverted ‡ | FR-013 | US4-S2 |
| **Planet**'s words changed ‡ | FR-013 | US4-S2 |
| the symbol's path at 3 r / 9 | FR-014 | US4-S3, US4-S5 |
| the sheet's hint without `name` | FR-014 | US4-S3 |
| `FAMILY_LABEL`'s `Planet` changed; the two classes unstyled (probe round 1, 26c7e0ba) | FR-014 | survives (read from the diff) |
| `Tracker::centre` keeping the held place's `at` (`..held.clone()`) § | FR-017 | US5-S1 |
| `Tracker::centre`'s `from` alone keeping the held `at` § | FR-017 | US5-S1 |
| `Tracker::centre`'s two `at`s swapped § | FR-017 | US5-S1 |
| `moments`: the target at the mid-exposure; the solve's place at now; `exposure_ms` / 1000 § | FR-017 | US5-S2 |
| `centre`'s call of `moments`: the target at the mid-exposure; the solve's place at now; every point taken for the target § | FR-017 | survives (read from the diff) |
| 055's nudge holding its moved place at now § | FR-017 | US5-S3 |
| 055's nudge moving the place now, keeping `at` § | FR-017 | US5-S3 |

## Read from the diff, not from a test

- The README's paragraphs beyond the six sentences US4-S2 checks, and the module's and
  methods' doc comments.
- That `planets.rs` holds Schlyter's table and terms as § Interfaces writes them. US1-S1
  bites on a wrong rate or a large term (a wrong rate in Saturn's row moves it by
  degrees in ten years; Saturn's 0.812 and its latitude's 0.020, Jupiter's 0.022 with
  the sign turned, and no precession, all fail it), US1-S1 and US1-S3 on the
  light-time step left out, and US1-S3 on Saturn's 0.014 term with its sign turned.
  Uranus's 0.015 term as Schlyter publishes it, though its turned sign is 4 to 10 times
  nearer Astronomy Engine at the scenarios' times; check it against Schlyter's text.
  From 2026 to 2036 the turned sign's worst is 2.96′, against 1.45′ as written (§ What
  was run).
- That a GoTo plans to the place at the arrival rather than at the GoTo's start, and
  corrects to the place at each frame's time rather than at the GoTo's start (FR-008):
  Jupiter moves under 1″ in a GoTo's minutes. Either read on the target's fields, its
  place at `at`, fails US2-S3's GoTo on Jupiter's entry, held at J2000.0.
- Track's readout's place when no push is followed (FR-009,
  `crates/finder/src/session.rs:210`): its field rotation cannot see a place 1′ off.
- The page's label `Planet` and the two classes' colour (FR-014): the page never shows
  `FAMILY_LABEL`'s label, and the day and night pixel counts do not move without the
  classes.
- That `centre` calls `moments(start, frame.exposure_ms, now, point.is_some())` and gives
  its first to the solve's place and its second to the place to centre (FR-017): no
  route-level test centres a planet. US5-S2 pins `moments` itself; the call's target
  held at the mid-exposure, its solve's place held at now, and every point taken for
  the target all pass every scenario (§ Mutations).
- `Target::place`'s nearer-way turn (FR-003): with the sum wrapped into [0°, 360°), a
  turn taken the long way round gives the same place, so no test can tell it.
- That every reader of § Readers reads as that table says once US3 is built, beyond
  the ones the scenarios bite (§ Mutations).

## Shapes that existing tests pin

- `targets::search` and its order: 049's unit test
  `all_source_word_prefixes_preserve_old_matches_with_only_declared_gains`
  (`crates/finder/src/targets.rs:602`) compares its answers with 012's rule over every
  source word; the planets are therefore added in `api::search`, never in
  `targets::search`, and `Saturn Nebula` still finds NGC 7009 alone.
- A catalog object's JSON: the session, search and MCP tests compare whole targets; a
  catalog object's has no `"body"` key and no `"at"` key, so they pass unchanged.
- `pushto.rs`'s own unit tests call `guidance(targets::find(id).unwrap(), …)` and clone
  a found target (`crates/finder/src/pushto.rs:491`); `find` still answers
  `Option<&'static Target>`, and no test builds a `Target` by its fields.
- `SessionView::target` owned: its callers read `.as_ref()`, `.map` or the fields; the
  probe's build found one `.cloned()` to drop (`crates/finder/src/goto.rs:700`).
- `Steered`: three test trackers implement it (`crates/finder/tests/console/steering_error.rs:247`,
  `crates/finder/tests/console/steering_gap.rs:120`,
  `crates/finder/tests/motion/steering_stack.rs:417`), so `target_at` is a provided
  method and `target` keeps its signature; 036's `steering_source_uses_only_mount_neutral_terms`
  (`crates/finder/tests/console/steering_error.rs:216`) reads `steering.rs` for words
  such as `azimuth`, which the change does not write.
- `RunTarget`: two test files build it by its four fields
  (`crates/finder/tests/console/imaging_run_script.rs:14`,
  `crates/finder/tests/console/imaging_run_words.rs:184`), so it keeps them; the
  centring finds the target again by its id instead.
- The page's existing tests and browser tests: the hint is not pinned by any of them
  (Vitest and the browser tests passed with it changed at US4's tip).

## Decisions and the alternatives rejected

| Decision | Chosen | Rejected |
|---|---|---|
| Bodies | the seven planets (owner decision 1 (a)) | the Moon: about one story more, and GoTo and Track near it without solves; Pluto and minor planets |
| Places | Schlyter's elements of date, written fresh (decision 2 (a)) | Standish's elements (5.15′ for Saturn); a VSOP87 port (32,480 B of tables, about one story, not needed); a crate (none cached) |
| Frame of a place | geocentric astrometric J2000, like the catalog's and a solved frame's | apparent places of date (every reader converts from J2000 today) |
| Track | read the place at each use; `follow` holds with `hold`; FR-003's invariant for later writers (decision 3 (a)) | re-aim each minute; a rate offset |
| Where planets join search | `api::search`, before `targets::search`'s answer | inside `targets::search`, which 049's unit test pins |
| A planet's rising | `Position::Daily` from three places of date | `Position::Fixed` at the read's place (Mercury's rise about 300 s off at MERCURY_DUSK) |
| The imaging run's target | `RunTarget` unchanged; the centring finds the target by its id | a `Target` inside `RunTarget` (two existing tests build it by its fields) |
| The steering's place | a provided `Steered::target_at` | a time argument to `Steered::target` (three existing test trackers implement it) |
| A planet's live stack | say so (decision 7 (a)) | refuse it; register on the planet |
| The story cut | five: the places; the session, guidance, GoTo and Track; search and the imaging readers; MCP, words and page; the places Track is given (US5, cut at the re-anchor for size) | three, with search and the imaging readers inside US2: no room for E1, E2 and the nudge at the re-anchor (the review's re-cut, 60.5 % and more at 1.35 times) |

## User Story 1 - The places

`planets.rs`, the `Target` fields and methods, `planets()`, `Family::Planet` and
`pub mod planets`. No reader of a target changes, and `find` does not yet answer a
planet. Tests: `crates/finder/tests/console/planet_places.rs`.

## User Story 2 - A planet as a target

`find`, `SessionView`, the track view and readout, the live pointing's error, push-to,
GoTo and Track, in one story, so that no `main` can choose a planet that GoTo or Track
would aim at its J2000.0 place. Tests: `crates/finder/tests/console/planet_targets.rs`
and `crates/finder/tests/motion/planets.rs`.

## User Story 3 - Search and the imaging readers

`SearchResult`, `api::search`, the imaging run's centring, the hint's last-solve key,
`Steered::target_at` and `Tracker::target_at`. Tests:
`crates/finder/tests/console/planet_search.rs` and
`crates/finder/tests/motion/planet_readers.rs`.

## User Story 4 - MCP and the words, and the page

Two tool descriptions, the README, the glossary, the page's family, symbol and hint,
`dist`. Tests: `crates/finder/tests/mcp/planets.rs`,
`crates/finder/web/src/components/PlanetTarget.test.tsx` and
`crates/finder/web/e2e/planets.spec.ts`.

## User Story 5 - The places Track is given

`Tracker::centre` takes each place with its moment and holds it there; `centre.rs`
names the moments; 055's nudge is not changed, and US5-S3 guards its keeping `at`.
Tests: `crates/finder/tests/motion/planet_centring.rs` (US5-S1, US5-S3) and a unit test
in `crates/finder/src/centre.rs` (US5-S2). Proven on `replay/060-on-e6b92e5d`
(e19740cd, 6040c3c0, 22decccc and e2a6e39c) and on `probe/060-r2` (74476a62 and
4ad1f3f5, then the fold's 32650bfe and 74596e83): built against the old body, US5-S1's
centred place is 84.303″ and −32.461″ from the place given.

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

- 052 to 055 have landed, in that order, and this trio is re-anchored on that `main`.
  Met at b9a40ac0, where 052 to 056 and 058 had landed and 057 its US1 to US5 (its US6
  builds beside this draft) (spec.md Clarifications, Session 2026-11-28, the re-anchor):
  every `path:line` read again and moved with its line, none lost; the Refinement
  Record's last writers and `depends_on_landed` read again; the probe's code replayed
  onto `main` on `replay/060-on-e6b92e5d` with list and paragraph conflicts only, each
  kept both ways, `api.ts` and `dist` rebuilt there. Met again at the flip on
  959c5c86, where 057's US6 and 059 had landed (spec.md Clarifications, Session
  2026-11-29, the flip): round 2's code replayed with only `dist` in conflict and
  passed every gate (nextest 1,671, Vitest 632, `CI=1 npm run e2e` 44 of 44).
- **FR-003's invariant, at the re-anchor, for 055's nudge and 057's centring.** Met.
  055's `Tracker::nudge` stores `moved(held, east, north)`
  (`crates/finder/src/tracking.rs:389`), the place held plus a step: a writer of an
  offset, so it keeps `at`; US5-S3 guards it (US2-S7 at the re-anchor, moved by probe
  round 2's fold). 057's centring is a writer of places; it built both from the place
  held and kept its `at`, so US5 holds each at its moment (FR-017, US5-S1, US5-S2).
  Proven on the replay and on `probe/060-r2` to c4af537a; sizes in § Plan traps 2.
- The owner's seven decisions are answered: "Flip 060, all recs" (2026-11-28). Met:
  spec.md § Owner decisions carries the answers, each the recommendation.
- A probe round from this text alone, folded. Met for round 1 on `probe/060-r1`
  (7a563ab0 to 26c7e0ba, 0 blocking, 12 clarity), folded with its proofs to 23ab121a;
  and for round 2, from this re-anchored text, on `probe/060-r2` (14edc018 to
  4ad1f3f5, 0 blocking, 11 clarity), folded with its proofs to c4af537a (§ What was
  run).
- The page half has run once on the re-anchored base (`CI=1 npm run e2e`). Met: 41 of 41
  on the replay onto `main`, at round 2's US4 and US5 tips and at c4af537a, and 44 of 44
  on the replay onto 959c5c86.
- No operator-staged file is needed. Met: every story writes only code, tests, docs
  and `dist`.

## Outside the factory

Written here and not run by any gate. **On the next field night**, with the owner at the
telescope and a planet in view above the minimum altitude: choose the planet by name on
the page, check that its class is pointable, GoTo it, and note the GoTo's last error and
whether the planet is in the imaging camera's frame and how far from its centre. Turn
Track on and take an imaging frame every minute for ten minutes, noting for each whether
the planet is still in the frame and about where, and whether Track stayed `tracking`.
Through all of it log, from `GET /api/session`, the finder camera's stars for each live
solve and each frame that did not solve while the planet was near the aim point (owner
decision 4) at each setting: first the night's 1.5 s, then the gain raised on Setup
until a solve has 10 stars or more, then the exposure at 3 s and 4 s, never longer
(decision 4's cadence). Then take a five-minute live stack of the planet and note how
far it smeared (owner decision 7). The notes go in the night's report; nothing in the
repository waits for them.

## Plan traps

They bind every story.

1. **Gate evidence or nothing.** The judge credits only gate results and the story's
   diff. *Check:* every Then names a committed test the `test` gate runs.
2. **One evidence budget.** *Check:* each story's whole diff stays under 60 % of
   65,536 B (39,321 B), measured with
   `git diff <base> -- . ':(exclude)crates/finder/web/dist' | wc -c` from the previous
   story's tip (US5 from US3's). Measured on probe round 2, built from the re-anchored
   text alone, with this fold's changes in place at each story's tip (§ What was run):
   US1 22,711 B (34.7 %), US2 27,914 B (42.6 %), US3 25,414 B (38.8 %), US4 23,770 B
   (36.3 %), `dist` 1,109 B more, and US5 8,807 B (13.4 %), its own commits (round 2
   before the fold: 22,711, 28,920, 25,443, 23,770 and 6,854 B; probe round 1, four
   stories: 22,356, 25,245, 24,691 and 23,689 B). At the 1.35 times a factory build has
   run over its probe on earlier specs: US1 30,660 B (46.8 %), US2 37,684 B (57.5 %),
   US3 34,309 B (52.4 %), US4 32,090 B (49.0 %) and US5 11,889 B (18.1 %), each under
   the 60 % line. US2 with US2-S7 was 39,042 B at 1.35 times, 99.3 % of the line, and
   the round's stronger nudge test would make it larger, so the fold moved it to US5
   as US5-S3 (spec.md Clarifications, Session 2026-11-28, probe round 2).
3. **A spec fixed mid-epic needs a relaunch.** *Check:* no builder edits
   `specs/060-goto-and-track-follow-a-planet/` or `.specify/`.
4. **An earlier story's test file is an existing test.** *Check:* US2 writes nothing in
   `planet_places.rs`; US3 nothing in US1's or US2's; US4 nothing in US1's to US3's;
   US5 nothing in US1's to US3's: its tests, the nudge's US5-S3 among them, are in its
   own `planet_centring.rs`, none in US2's `motion/planets.rs`.
5. **No new support file.** *Check:* nothing new under `crates/finder/tests/support/`;
   the tests use `crate::support::goto`, `tracker`, `live`, `mcp` and `Scratch` as they
   are.
6. **An oracle copied from the code proves nothing.** *Check:* every place a test
   compares with is Astronomy Engine's or Meeus's literal, the simulator's own eyepiece
   or imaging solve, or 036's `tracking_error`; only US2-S3 and US3-S2 compare with
   `Target::place`, and each also checks Astronomy Engine's literal or the solve.
7. **`targets::search` is pinned.** *Check:* `crates/finder/src/targets.rs`'s `search`
   and its unit tests are not changed; the planets join at `api::search`.
8. **Every reader at its own moment.** *Check:* after US3, every reader of § Readers
   calls `place(t)` at its own moment or reads an `at(t)` copy made at its own moment;
   a target's `ra_deg` and `dec_deg` are read directly only by `Target::place`,
   `Target::at`, `Target::vector`, and push-to's placement, the focus run's altitude and
   the centring's session target on such a copy, the catalog's parser, `planets()` and
   a writer of an offset that keeps `at` (055's `moved`);
   search all of `crates/finder/src/`, not four files.
9. **"finder camera", never "finder" alone.** *Check:* every new message and label.

## Risks

| Risk | Answer |
|---|---|
| Schlyter's elements drift beyond 2036. | The tests' times run to 2030 and the sweep to 2036; the README says "From 2026 to 2036". A later spec can swap `Body::place` alone. |
| A bright planet in a sparse field leaves the real finder camera without solves, as on the night. | Measured on the simulator with the rig's narrow field: the field's few stars stop the solve, not the planet (decision 4); the owner raises the gain on Setup, and the field night logs stars per solve and solves lost near the planet. |
| 053 or 055 rewrites the same lines, or 055's nudge is held at now. | § Prerequisites: re-anchored on their landed `main` before the flip, with FR-003's invariant and US5-S3. |
| A planet 2.2′ off-centre in the imaging camera after GoTo. | Inside its 15′ half-height; 055's nudge and an imaging run's centring centre it. |
| A live stack of a planet smears. | Said in the README and the field check (decision 7). |
| Track's hold is measured on the simulator only. | The field night's ten minutes in the imaging camera's frame. |

## Refinement Record

Drafted on 2026-11-27 by the plate-solver operator seat's spec session against `main` at
f6d4f5fd, from a probe of that day on `probe/060`, and folded the same day after cynical
review r1 (1 blocker, 5 majors, 10 minors), its four stories built again from this text
on `probe/060` from 07b2336a (f6d4f5fd's tree) to 0d01ed22, every scenario's test failing
on the story before it and passing on its tip with every gate, and a reading of the
catalog, targets and search, the session, push-to, GoTo, Track and 038's followed push,
the imaging run, the imaging solve's hint and 036's steering, MCP's target tools, the
page's symbols and target sheet, the constitution, the glossary and the ADRs. Probe
round 1 built the four stories again from this text alone on `probe/060-r1` (7a563ab0
to 26c7e0ba: 0 blocking, 12 clarity), and its fold of 2026-11-28 proved each new
clause there (e553e0f6, d06c7934 and 23ab121a), each mutant § Mutations marks ‡
run on 23ab121a. Writes
come from the task text. Shared writes name the spec story that last wrote the same file
on `main`; within the spec, each story's files written by an earlier one are ordered by
`depends_on_merged`. `crates/finder/web/src/components/Symbol.tsx` was last written by
the console's first commit (11989bc6), no spec's story, so it has no shared-write entry.

Re-anchored on 2026-11-28 on `main` at b9a40ac0: the shared writes name the stories of 055
to 058 that last changed a file since f6d4f5fd; US2 gained US2-S7, and US5, 057's
centring, was added then and proven on `replay/060-on-e6b92e5d` (spec.md
Clarifications, Session 2026-11-28, the re-anchor). Probe round 2 built the five stories
again from the re-anchored text alone on `probe/060-r2` (14edc018 to 4ad1f3f5: 0
blocking, 11 clarity); its fold of 2026-11-28 moved US2-S7 to US5 as US5-S3, for size,
and proved each new clause there (82da5955, 32650bfe, 74596e83 and c4af537a), each
mutant § Mutations marks § run on c4af537a. The owner answered the seven decisions on
2026-11-28 ("Flip 060, all recs"), each with its recommendation, to which this record
is written. Re-anchored again at the flip on 2026-11-29 on `main` at 959c5c86: the
shared writes name 057's US6 and 059's US1 to US3 where they last changed a file
since b9a40ac0. Its `open_questions` are empty, and nothing is open. Nothing in this
record is an owner approval: those are in spec.md, and flipping to `ready` gives them.

```yaml
version: 1
reviewed_revision: 959c5c86b47f8df425828aa7e2c7f887668cebd6
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/planet_places.rs
        status: new
        disposition: add
        assertion: "each planet entry's place at START, VENUS_HOUR and LATER (21 places) has RA in [0, 360) and is within 150 arcsec of Astronomy Engine 2.1.19's literal; Mercury's at START within 20 arcsec of it; Venus's place at Meeus 33.a's time (JD 2448976.5) precessed to that date is within 150 arcsec of 316.172725, -18.888011"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/planet_places.rs
        status: new
        disposition: add
        assertion: "targets::planets() ids Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune in order, body Body::ALL in order, code and kind Planet, family Planet, no common name, messier, mag, major, minor and pa none; Saturn's JSON has body saturn and family planet and no at key, M42's no body key; Body::named answers Saturn for saturn, ' SATURN ' and Saturn, none for Moon, Sun, Pluto and the empty string; each entry's ra_deg in [0, 360)"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/planet_places.rs
        status: new
        disposition: add
        assertion: "Saturn's place at START and START + 86400 s each within 15 arcsec of Astronomy Engine's and 290.24 arcsec apart within 5; at(START) has ra and dec equal to place(START) within 1e-9 deg, constellation Psc, and its own place(START) equal within 1e-9; M42's place is its ra and dec exactly at both times and its at() serializes as M42 does"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/planet_places.rs
        status: new
        disposition: add
        assertion: "Venus at(VENUS_HOUR) held at ra + 0.1, dec - 0.05 and VENUS_HOUR: place at VENUS_HOUR is the place held within 1e-9 deg; at VENUS_HOUR + 1800 s it has moved +0.023424 deg in RA and -0.009020 deg in Dec (Astronomy Engine's Venus) within 1 arcsec each"
        decision: "spec.md:US1-S4"
    preserved_behavior:
      - "targets::find, targets::search and targets::all answer exactly as at f6d4f5fd; 049's unit tests of search are unchanged"
      - "a catalog object's JSON is unchanged, with no body or at key"
      - "no reader of a target's place changes in US1"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(planet_places)'"
        - "cargo nextest run -p finder --locked --lib"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/planets.rs
      - crates/finder/src/lib.rs
      - crates/finder/src/catalog.rs
      - crates/finder/src/targets.rs
      - crates/finder/tests/console/planet_places.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/lib.rs
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 056, whose US2 last changed lib.rs (355bf40b)"
      - path: crates/finder/src/catalog.rs
        other_spec: 012-targets-and-push-to
        other_story: US5
        disposition: merge_order
        reason: "060 depends_on_landed 012, whose US5 last changed catalog.rs (918b3d48)"
      - path: crates/finder/src/targets.rs
        other_spec: 049-search-finds-whole-names
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 049, whose US1 last changed targets.rs (ed652f26)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 059-stack-stops-at-a-count
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 059, whose US1 last changed console/main.rs (cfdff2bc)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/console/planet_targets.rs
        status: new
        disposition: add
        assertion: "console rig: PUT target saturn answers 200 with id Saturn, body saturn, kind and code Planet, family planet, messier null, constellation Psc, within 150 arcsec of Astronomy Engine at START; a Session::default() edited to Saturn read a day later is within 150 arcsec of Astronomy Engine then and 290.24 arcsec from the first within 5; Pluto, Moon and Sun answer 404 unknown target \"Pluto\", \"Moon\", \"Sun\"; a state-file session edited to jupiter and reopened has the target Jupiter"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/planet_targets.rs
        status: new
        disposition: add
        assertion: "PUT site, min_alt_deg 15 and target Saturn, and a Session::default() edited to the site, 15 and Mercury at MERCURY_DUSK: each guidance class too_low; Saturn's rise within 120 s of 1768581557.3 and Mercury's within 120 s of 1790345066.7 (Astronomy Engine's SearchAltitude to 15 deg after each read); rise < transit < set for each"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/motion/planets.rs
        status: new
        disposition: add
        assertion: "GoTo rig at START at 50 up and 120 az, second sync taken, target Jupiter, POST /api/goto, finish with min alt 15: last progress state done and error_arcsec < 60; the simulator's eyepiece within 60 arcsec of Jupiter's place at the rig's time and within 210 arcsec of Astronomy Engine's Jupiter at START; then GoTo::start_target on Jupiter's entry from targets::planets() (its fields its place at J2000.0) ends done with the eyepiece within 210 arcsec of Astronomy Engine's Jupiter at START and the session's guidance.separation_deg under 0.05"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/motion/planets.rs
        status: new
        disposition: add
        assertion: "tracker rig at VENUS_HOUR tracking Venus, no rate error, no pointing for 1800 s of paused time: state tracking; the eyepiece's error from Astronomy Engine's Venus at VENUS_HOUR + 1800 s under 30 arcsec and from its Venus at VENUS_HOUR over 60 arcsec"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/motion/planets.rs
        status: new
        disposition: add
        assertion: "GoTo rig at VENUS_HOUR at 20.4 up and 100.3 az, eyepiece put on Venus's place, first sync taken, target Venus, POST /api/track on answers 200 (Track first runs a GoTo there), frames every 2 s, live loop to VENUS_HOUR + 1200 s: track.state tracking; the eyepiece (rig.sim.telescope().eyepiece) under 30 arcsec from Astronomy Engine's Venus at VENUS_HOUR + 1200 s and over 30 arcsec from its Venus at VENUS_HOUR; the session's track.target within 30 arcsec of Astronomy Engine's Venus at VENUS_HOUR + 1200 s"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/motion/planets.rs
        status: new
        disposition: add
        assertion: "tracker rig at VENUS_HOUR tracking Venus, 5 s on: Tracker::follow at ra + 0.1, dec - 0.05; Tracker::target at once equals the place followed within 1e-9 deg, and 1800 s later has moved +0.023424 deg in RA and -0.009020 deg in Dec within 1 arcsec each"
        decision: "spec.md:US2-S6"
    preserved_behavior:
      - "a catalog target's session, guidance, GoTo and Track answers are as at f6d4f5fd; every existing test passes unchanged"
      - "targets::search and its order (049) are unchanged, and search lists no planet in US2"
      - "038's push detection, its 10 s check and the session's push view are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(planet_targets)'"
        - "cargo nextest run -p finder --locked --test motion -E 'test(planets::)'"
        - "cargo nextest run -p finder --locked"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the night of plan.md § Outside the factory"
    writes:
      - crates/finder/src/targets.rs
      - crates/finder/src/session.rs
      - crates/finder/src/pushto.rs
      - crates/finder/src/goto.rs
      - crates/finder/src/tracking.rs
      - crates/finder/tests/console/planet_targets.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/motion/planets.rs
      - crates/finder/tests/motion/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/targets.rs
        other_spec: 049-search-finds-whole-names
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 049, whose US1 last changed targets.rs (ed652f26)"
      - path: crates/finder/src/session.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US6
        disposition: merge_order
        reason: "060 depends_on_landed 057, whose US6 last changed session.rs (2ebfdec6)"
      - path: crates/finder/src/pushto.rs
        other_spec: 022-altaz-guidance
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 022, whose US3 last changed pushto.rs (20ce2fe1)"
      - path: crates/finder/src/goto.rs
        other_spec: 055-nudge-arrows-follow-the-frame
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 055, whose US1 last changed goto.rs (0baeb8ad)"
      - path: crates/finder/src/tracking.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 057, whose US1 last changed tracking.rs (92eaec7e)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 059-stack-stops-at-a-count
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 059, whose US1 last changed console/main.rs (cfdff2bc)"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US4
        disposition: merge_order
        reason: "060 depends_on_landed 057, whose US4 last changed motion/main.rs (2d153682)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/console/planet_search.rs
        status: new
        disposition: add
        assertion: "with the site, GET /api/targets ids: sat [Saturn, NGC 7009], SATURN [Saturn, NGC 7009], jupiter [Jupiter, NGC 3242], nep [Neptune], Saturn Nebula [NGC 7009], m with limit 2 [Mercury, Mars]; first result's class pointable for jupiter, too_low for saturn, sun_guard for mars, each kind Planet; jupiter's first result's ra_deg and dec_deg within 150 arcsec of 110.5762, 22.3651, AE's Jupiter at START"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/motion/planet_readers.rs
        status: new
        disposition: add
        assertion: "imaging rig at VENUS_HOUR + 3600 s, eyepiece on Venus's place, one frame taken at once and solved with RunTarget Venus at 169.94273, 5.63197: offset_arcsec within 1 arcsec of the solve centre's separation from Venus's place at the frame's mid-exposure, under 60 arcsec; the solve centre over 120 arcsec from the RunTarget's place"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/motion/planet_readers.rs
        status: new
        disposition: add
        assertion: "imaging rig, target Venus: one frame taken and solved has hint source pointing; frames stopped, 120 s later another has hint source last_solve at the first solve's centre"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/motion/planet_readers.rs
        status: new
        disposition: add
        assertion: "Steering over FixedClock(VENUS_HOUR + 600) with a test tracker whose target is AE's Venus at VENUS_HOUR and whose target_at(t) moves it 0.1 arcsec east a second: before_exposure 5 s, accepted 5 s frame from VENUS_HOUR + 600 with a solve 0.002 deg of right ascension east and 0.001 deg south of the tracker's place at the frame's mid-exposure; target_at asked once at VENUS_HOUR + 602.5 and the view's last error equals tracking_error(solve, (618, 411), that place, VENUS_HOUR + 602.5) within 0.001 arcsec; tracker rig on Venus, 5 s in: Steered::target_at(VENUS_HOUR + 1800) under 30 arcsec from AE's Venus then, Tracker::target over 60"
        decision: "spec.md:US3-S4"
    preserved_behavior:
      - "a catalog object's search answers, imaging run centring, imaging solve hints and steering are as at f6d4f5fd; every existing test passes unchanged"
      - "RunTarget keeps its four fields and the run's view and record show the place at the run's start"
      - "Steered keeps its five required methods; target_at is provided"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(planet_search)'"
        - "cargo nextest run -p finder --locked --test motion -E 'test(planet_readers)'"
        - "cargo nextest run -p finder --locked"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the night of plan.md § Outside the factory"
    writes:
      - crates/finder/src/targets.rs
      - crates/finder/src/api.rs
      - crates/finder/src/tracking.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/imaging/solving.rs
      - crates/finder/src/imaging/steering.rs
      - crates/finder/src/imaging/run/console.rs
      - crates/finder/tests/console/planet_search.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/motion/planet_readers.rs
      - crates/finder/tests/motion/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/targets.rs
        other_spec: 049-search-finds-whole-names
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 049, whose US1 last changed targets.rs (ed652f26)"
      - path: crates/finder/src/api.rs
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 056, whose US2 last changed api.rs (355bf40b)"
      - path: crates/finder/src/tracking.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 057, whose US1 last changed tracking.rs (92eaec7e)"
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 058-preview-frames-save-nothing
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 058, whose US2 last changed imaging/mod.rs (a3759c2b)"
      - path: crates/finder/src/imaging/solving.rs
        other_spec: 040-stack-waits-for-steady
        other_story: US7
        disposition: merge_order
        reason: "060 depends_on_landed 040, whose US7 last changed imaging/solving.rs (dac28058)"
      - path: crates/finder/src/imaging/steering.rs
        other_spec: 040-stack-waits-for-steady
        other_story: US8
        disposition: merge_order
        reason: "060 depends_on_landed 040, whose US8 last changed imaging/steering.rs (112b3069)"
      - path: crates/finder/src/imaging/run/console.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 057, whose US3 last changed run/console.rs (30f6c00e)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 059-stack-stops-at-a-count
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 059, whose US1 last changed console/main.rs (cfdff2bc)"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US4
        disposition: merge_order
        reason: "060 depends_on_landed 057, whose US4 last changed motion/main.rs (2d153682)"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/mcp/planets.rs
        status: new
        disposition: add
        assertion: "MCP rig: set_target saturn is no error with structuredContent.target id Saturn and body saturn; the session's target id Saturn; GET /api/targets?q=sat ids [Saturn, NGC 7009] and search_targets q sat structuredContent equals {targets: the route's answer}; set_target Moon isError true with text unknown target \"Moon\"; tools/list descriptions of set_target and search_targets exactly FR-011's"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/mcp/planets.rs
        status: new
        disposition: add
        assertion: "README has ## Planets after ## API and before ## Simulated night and live stream and holds FR-012's six sentences; GLOSSARY.md holds **Planet**: and on the next line FR-013's words, Target's new words, and Followed push's sentence For a planet, that place moves on with the planet."
        decision: "spec.md:US4-S2"
      - path: crates/finder/web/src/components/PlanetTarget.test.tsx
        status: new
        disposition: add
        assertion: "target sheet with fetch stubbed: the hint reads Search by name, NGC, IC or Messier number, or a planet's name.; typing jup, the first button of Matching targets holds Jupiter and Planet · Pointable and an svg.icon-planet with a circle of r 4.4 and a path of d M-8 2.4L8 -2.4; clicking it PUTs exactly {\"target\":\"Jupiter\"}"
        decision: "spec.md:US4-S3"
      - path: crates/finder/web/src/components/PlanetTarget.test.tsx
        status: new
        disposition: add
        assertion: "the chart of ORION2 with Jupiter as the session's target placed at M78's mark: [data-target=Jupiter] has class object-planet, its .target-symbol holds a circle and a path, its text holds Jupiter"
        decision: "spec.md:US4-S4"
      - path: crates/finder/web/src/components/PlanetTarget.test.tsx
        status: new
        disposition: add
        assertion: "FamilyIcon family planet: its shape's stroke is currentColor and fill none, its path's d exactly M-8 2.4L8 -2.4"
        decision: "spec.md:US4-S5"
      - path: crates/finder/web/e2e/planets.spec.ts
        status: new
        disposition: add
        assertion: "simulated console at 412 x 915 with the site 40 N 75 W sent, night off: Choose target, type jup, the first Matching targets button holds Jupiter, Planet · Pointable and a visible svg.icon-planet whose path d is exactly M-8 2.4L8 -2.4; after the click the dialog closes and the region Target Jupiter is visible; GET /api/session target id Jupiter, body jupiter; page at most 412 px wide; day screenshot over 10,000 off-red pixels; Night mode switch on, theme night, night screenshot 0 off-red pixels; site and target put back"
        decision: "spec.md:US4-S6"
    preserved_behavior:
      - "MCP's tools, their arguments, schemas and answers are unchanged but for two descriptions"
      - "every other family's symbol, label and colour on the page is unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test mcp -E 'test(planets)'"
        - "npm test -- PlanetTarget"
        - "npm run e2e -- --project=simulate e2e/planets.spec.ts"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml finder-page job and the night of plan.md § Outside the factory"
    writes:
      - GLOSSARY.md
      - crates/finder/README.md
      - crates/finder/src/mcp/tools.rs
      - crates/finder/tests/mcp/planets.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/web/dist
      - crates/finder/web/e2e/planets.spec.ts
      - crates/finder/web/playwright.config.ts
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/index.css
      - crates/finder/web/src/components/PlanetTarget.test.tsx
      - crates/finder/web/src/components/Symbol.tsx
      - crates/finder/web/src/components/TargetSheet.tsx
    no_write_reason: ""
    shared_writes:
      - path: GLOSSARY.md
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US5
        disposition: merge_order
        reason: "060 depends_on_landed 057, whose US5 last changed GLOSSARY.md (23c1e4d6)"
      - path: crates/finder/README.md
        other_spec: 059-stack-stops-at-a-count
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 059, whose US2 last changed the README (6c674be7)"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 059-stack-stops-at-a-count
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 059, whose US2 last changed mcp/tools.rs (6c674be7)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 059-stack-stops-at-a-count
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 059, whose US2 last changed mcp/main.rs (6c674be7)"
      - path: crates/finder/web/dist
        other_spec: 059-stack-stops-at-a-count
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 059, whose US3 last rebuilt dist (959c5c86)"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 059-stack-stops-at-a-count
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 059, whose US3 last changed playwright.config.ts (959c5c86)"
      - path: crates/finder/web/src/api.ts
        other_spec: 059-stack-stops-at-a-count
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 059, whose US3 last changed api.ts (959c5c86)"
      - path: crates/finder/web/src/index.css
        other_spec: 021-chart-orientation
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 021, whose US2 last changed index.css (2f6a7775)"
      - path: crates/finder/web/src/components/TargetSheet.tsx
        other_spec: 014-goto
        other_story: US8
        disposition: merge_order
        reason: "060 depends_on_landed 014, whose US8 last changed TargetSheet.tsx (1c928e3e)"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/motion/planet_centring.rs
        status: new
        disposition: add
        assertion: "tracker rig at VENUS_HOUR tracking Venus's entry as at VENUS_HOUR - 1800 s, 5 s on: Tracker::centre with the rig's model (rig.model) from Venus's place at VENUS_HOUR - 60 s plus 0.01 deg RA held at VENUS_HOUR - 60 s to Venus's place at VENUS_HOUR held at VENUS_HOUR; once the step is made Tracker::target_at(VENUS_HOUR) is the place given within 1 arcsec each, and the telescope moved by the place given less the place it was given from, -0.01 deg of right ascension, within 5 arcsec east and north (tracker::error of the eyepiece's place after the step from before the call); 1800 s later Tracker::target_at(VENUS_HOUR + 1800) moved +0.023424 deg in RA and -0.009020 deg in Dec within 1 arcsec each"
        decision: "spec.md:US5-S1"
      - path: crates/finder/src/centre.rs
        status: new
        disposition: add
        assertion: "unit test: moments(1000, 4000 ms, now 1030) is (1002, 1030) for the session's target and (1002, 1002) for a tapped point; that centre calls moments(start, frame.exposure_ms, now, point.is_some()) and gives its first to the solve's place and its second to the place to centre is read from the diff (plan.md section Read from the diff)"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/motion/planet_centring.rs
        status: new
        disposition: add
        assertion: "tracker rig at VENUS_HOUR tracking Venus's entry as at VENUS_HOUR - 1800 s, 5 s on: Tracker::target read, Tracker::nudge 60 arcsec up with the rig's model (rig.model), Tracker::target read once the step is made; the second is 60 arcsec from the first within 1 arcsec"
        decision: "spec.md:US5-S3"
    preserved_behavior:
      - "a catalog target's centring (057) answers and moves as before; every existing test passes unchanged"
      - "055's nudge keeps the place held's at (US5-S3) and is not changed"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(planet_centring::)'"
        - "cargo nextest run -p finder --locked --lib -E 'test(centre::)'"
        - "cargo nextest run -p finder --locked"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the night of plan.md § Outside the factory"
    writes:
      - crates/finder/src/tracking.rs
      - crates/finder/src/centre.rs
      - crates/finder/tests/motion/planet_centring.rs
      - crates/finder/tests/motion/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/tracking.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 057, whose US1 last changed tracking.rs (92eaec7e)"
      - path: crates/finder/src/centre.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US4
        disposition: merge_order
        reason: "060 depends_on_landed 057, whose US4 last changed centre.rs (2d153682)"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US4
        disposition: merge_order
        reason: "060 depends_on_landed 057, whose US4 last changed motion/main.rs (2d153682)"
    open_questions: []
```
