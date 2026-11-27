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
`hold(ra, dec, t)`, a place to move on from. US2 turns each existing reader of the two
fields into a reader of `place(t)` or `at(t)` at its own moment: the session's and
Track's views, search, push-to's class and rising, GoTo's plan and correction, Track's
rates, wind, axis frame, live pointing error and `Tracker::target`, and `follow` holds
the place pushed to with `hold`. US3 gives MCP's two tools their words, the README a
section, the glossary an entry and the page a planet's symbol. No timer, no rate offset
and no new route or tool. Three stories, the largest about 26,500 B on the probe's code.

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
(the formulae's epoch, 2000 January 0.0 TT, read from console Unix time t as dynamical time). For
each body, each element is its value at the epoch plus its rate times d. The eccentric
anomaly E solves M = E − e sin E (start E = M + e sin M, ten Newton steps); the orbit's
x = a(cos E − e), y = a √(1 − e²) sin E, turned by the argument of perihelion w, the
inclination i and the node N to heliocentric ecliptic coordinates of date. For Jupiter,
Saturn and Uranus, the perturbations below are added to the heliocentric longitude and
latitude at the same radius. The Earth is the negative of the Sun's geocentric position
(the Sun's row). Light time: the planet is computed at d, its distance from the Earth Δ
in AU gives τ = Δ / 173.1446327 days, and the planet is computed again at d − τ (two
passes, the Earth at d). The geocentric vector of date is turned about the ecliptic pole
by −3.82394 × 10⁻⁵° · (d − 1.5) to the J2000 ecliptic (d = 1.5 is J2000.0), then about
the x axis by the J2000 obliquity, 23.43928°, to the J2000 equator; right ascension is
atan2(y, x) in [0°, 360°) and declination atan2(z, √(x² + y²)).

**What the place leaves out**: aberration (up to 20″) and nutation (up to 17″), as every
catalog place in the console does; parallax, under 35″ for any planet (Venus at its
closest, 0.27 AU); ΔT, which moves the fastest planet under 7″. A solved frame is a
J2000 astrometric place too, so a GoTo's correction and Track's corrections compare like
with like.

**Accuracy** (run, § What was run): from 2026 to 2036, every 5 days, against Astronomy
Engine 2.1.19: Mercury 0.81′ at most (mean 0.25′), Venus 1.34′ (0.25′), Mars 2.20′
(0.46′), Jupiter 1.21′ (0.44′), Saturn 1.53′ (0.56′), Uranus 1.45′ (1.17′), Neptune
0.57′ (0.30′). A followed Venus's motion over half an hour matched Astronomy Engine's
within 0.03″.

**The places a reader needs.** GoTo's plan already reads a place at two estimates of
the arrival time (`crates/finder/src/goto.rs:247`), and Track's rate loop already reads
its target's place at the times of its rates and forecasts
(`crates/finder/src/tracking.rs:720`, `crates/finder/src/tracking.rs:733`); each gets the
time it needs, so `place(t)` drops in where the two fields were read.

**Performance**: one place is a few hundred floating-point operations; Track reads a
handful a second.

**Constraints**: no network, no hardware in any test; no `unsafe`; no new support file
under `crates/finder/tests/support/`.

**Scale/Scope**: three stories; about 9,000 B of new module, 12,000 B of reader changes,
the rest tests and words.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and the plate solver are untouched. A planet is one more bright point to the finder camera's solve; the probe measured the solve with one added (spec.md owner decision 4) and changes nothing in it. |
| II. Never weaken a gate | No existing test, golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. `playwright.config.ts` gains two list entries (owner approval 7). The only edits to existing test files are the `mod` lines of `crates/finder/tests/console/main.rs`, `crates/finder/tests/motion/main.rs` and `crates/finder/tests/mcp/main.rs` (SC-002). 049's unit test that pins `targets::search` (`crates/finder/src/targets.rs:602`) is kept whole by adding the planets at the route, not in `search` (run: every test passed on the probe's tip, § What was run). |
| III. Tests first, independent expectations | The oracles are Astronomy Engine's places and motions and Meeus's example 33.a, written as literals; the simulator's geometric eyepiece and horizon transform with Saemundsson's refraction; OpenNGC's ids and names; the IAU constellation of a place; the scenarios' words and bounds. The one test that measures Track against `Target::place` (US2-S5) also checks the eyepiece an hour on against Astronomy Engine's literal. Time comes from a paused tokio clock, the simulator's virtual clock or a `FixedClock`. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml` or `Cargo.lock` change, no `unsafe`, nothing under `proto/`, `crates/math-core`, `crates/pattern-database` or `crates/database-generation`, no `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no download): **a Rust ephemeris crate**: none is cached; neither `~/.cargo/registry/src/` nor the factory's `~/.cache/ergane/rust/cargo/registry/src/` holds any ephemeris, VSOP87, ELP, SOFA or ERFA crate, so none can be tried or adopted without the network, and none is named here as checked. **The repository's `reference-solutions/`**: tetra3, cedar-solve and cedar-detect, a solver and a detector, no ephemeris. **Astronomy Engine 2.1.19** (Don Cross, MIT), a JavaScript copy outside the repository: its planets are truncated VSOP87 series in a 421,280 B source file, mostly coefficients; MIT is compatible with ADR 0003's MIT OR Apache-2.0, but a port is far over one story's budget and needs a series of its own for each planet (spec.md owner decision 2 (c)), so it is the tests' oracle, used only to write their literals, and none of its source is read into `crates/`. **JPL's Keplerian elements** (E. M. Standish, Table 1, 1800 to 2050), public: measured 5.15′ for Saturn and 4.21′ for Jupiter, against 1.53′ and 1.21′ for Schlyter's (decision 2 (b)). **Paul Schlyter's "How to compute planetary positions"**, published elements of date and perturbation terms, written fresh from the published text: adopted. **The console's own ephemeris** (`crates/finder/src/ephemeris.rs:152`): the Sun alone, for the Sun guard, and `Position::Daily` (`crates/finder/src/ephemeris.rs:193`), Meeus's interpolation of a moving body's rising and setting, reused as it is. |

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
GLOSSARY.md                                     # US3: Planet; Target, Followed push
crates/finder/
├── README.md                                   # US3: ## Planets and an MCP paragraph
├── src/
│   ├── planets.rs                              # US1: new
│   ├── lib.rs                                  # US1: pub mod planets
│   ├── catalog.rs                              # US1: Family::Planet
│   ├── targets.rs                              # US1: Target's fields and methods,
│   │                                           #      planets(); US2: find, SearchResult
│   ├── api.rs                                  # US2: search lists the planets first
│   ├── session.rs                              # US2: the views, the readout, the error
│   ├── pushto.rs                               # US2: class, guidance, rising
│   ├── goto.rs                                 # US2: the plan and the correction
│   ├── tracking.rs                             # US2: follow, target, the loop's places
│   └── mcp/tools.rs                            # US3: two descriptions
├── tests/
│   ├── console/main.rs                         # US1, US2: mod lines
│   ├── console/planet_places.rs                # US1: new
│   ├── console/planet_targets.rs               # US2: new
│   ├── motion/main.rs                          # US2: mod line
│   ├── motion/planets.rs                       # US2: new
│   ├── mcp/main.rs                             # US3: mod line
│   └── mcp/planets.rs                          # US3: new
└── web/
    ├── playwright.config.ts                    # US3: two list entries
    ├── e2e/planets.spec.ts                     # US3: new
    ├── src/api.ts                              # US3: Family planet, Target.body
    ├── src/index.css                           # US3: .object-planet, .icon-planet
    ├── src/components/Symbol.tsx               # US3: the planet's symbol and label
    ├── src/components/TargetSheet.tsx          # US3: the hint
    ├── src/components/PlanetTarget.test.tsx    # US3: new
    └── dist/                                   # US3: rebuilt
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

### `crates/finder/src/targets.rs` and `catalog.rs` (US1; US2 adds two pieces)

```rust
pub struct Target {
    // ... every field as today ...
    /// The planet it is, absent for a catalog object (060).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub body: Option<Body>,
    /// For a planet, the console time at which `ra_deg` and `dec_deg` are its place.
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
(`crates/finder/src/lib.rs:95`).

US2 adds: `find` (`crates/finder/src/targets.rs:236`) begins `if let Some(body) =
Body::named(id) { return planets().iter().find(|p| p.body == Some(body)); }` and its doc
comment reads "Find a planet by its name, or a Messier, NGC, IC or addendum id,
including duplicate aliases."; `SearchResult::object` (`crates/finder/src/targets.rs:19`)
becomes `Target`, documented "The canonical catalog object, a planet at the read's
time.", and `SearchResult::at` sets it to `object.at(time)`.

### `crates/finder/src/session.rs`, `api.rs` and `pushto.rs` (US2)

- `SessionView::target` (`crates/finder/src/session.rs:678`) becomes `Option<Target>`,
  documented "The resolved canonical catalog object, if selected; a planet where it
  stands at this read's time (060).", filled with `self.target.map(|target|
  target.at(time))` (`crates/finder/src/session.rs:775`); `Session::track_target`
  passes `&target` to `pushto::class` (`crates/finder/src/session.rs:965`).
- `TrackRun`'s view sets `target: self.target.at(time)`
  (`crates/finder/src/session.rs:252`), and its readout's place when no push is
  followed is `self.target.place(time)` (`crates/finder/src/session.rs:208`).
- `Session::track_live_pointing` (`crates/finder/src/session.rs:1178`) reads
  `let (target_ra, target_dec) = target.place(now);` once, with `now` the pointing's
  time, and uses the two for its error and its separation.
- `api::search` (`crates/finder/src/api.rs:1660`): `let limit =
  limit.unwrap_or(20).clamp(1, 50); let typed = q.to_lowercase();` then
  `targets::planets().iter().filter(|p| p.id.to_lowercase().starts_with(&typed))
  .chain(targets::search(q, limit)).take(limit)`, each mapped through
  `SearchResult::at` as today.
- `pushto::class` and `pushto::guidance` (`crates/finder/src/pushto.rs:30`,
  `crates/finder/src/pushto.rs:115`) begin `let target = &target.at(time);`, and
  guidance's rising (`crates/finder/src/pushto.rs:139`) asks `ephemeris::next_times`
  with a new private `position(target, time) -> Position`: `Position::Fixed` for a
  catalog object; for a planet, `Position::Daily { epoch_jd: sky::julian_date(midnight),
  coordinates, delta_t_seconds: 0.0 }`, where `midnight = time.div_euclid(86_400) ·
  86_400` and `coordinates` are `target.place(at)` precessed with
  `sky::precess_from_j2000(ra, dec, sky::julian_date(at))` at `at` = midnight − 1 day,
  midnight and midnight + 1 day.

### `crates/finder/src/goto.rs` and `tracking.rs` (US2)

- `Planner::plan` (`crates/finder/src/goto.rs:247`) reads `let (ra_deg, dec_deg) =
  target.place(time);` inside its `plan_place` closure, where `time` is the arrival
  estimate, and passes the two to `sky::alt_az`.
- `GoTo::target` drops its `.cloned()` (`crates/finder/src/goto.rs:604`), since the
  snapshot's target is owned now.
- The correction (`crates/finder/src/goto.rs:990`) measures `separation(pointing.ra_deg,
  pointing.dec_deg, ra_deg, dec_deg)` with `(ra_deg, dec_deg) =
  target.place(pointing.time)`.
- `Tracker::follow` (`crates/finder/src/tracking.rs:359`) replaces its two assignments
  with `target.hold(ra_deg, dec_deg, self.shared.clock.now());`.
- `Tracker::target` (`crates/finder/src/tracking.rs:378`) answers
  `t.place(self.shared.clock.now())`.
- `Shared::pointing`'s wind (`crates/finder/src/tracking.rs:585`) reads `let (ra_deg,
  dec_deg) = target.place(time);` and adds the pointing's offsets to them.
- `Shared::place` and `Shared::axis_frame` (`crates/finder/src/tracking.rs:720`,
  `crates/finder/src/tracking.rs:733`) read `target.place(time)` for the place and for
  north.

### `crates/finder/src/mcp/tools.rs` (US3)

The `#[tool(description = …)]` of `set_target` (`crates/finder/src/mcp/tools.rs:545`)
and of `search_targets` (`crates/finder/src/mcp/tools.rs:629`) take FR-011's words
exactly. No tool's arguments, schema or answer change.

### The README (`crates/finder/README.md`, US3)

Before `### MCP under WSL2: portproxy or mirrored mode` (`crates/finder/README.md:159`),
after the paragraph before it and a blank line:

```markdown
A planet is a target by its name: `set_target` and `set_session` take `Saturn`
as they take `M42`, `search_targets` lists the planets whose name the query
begins first, and `get_guidance`, `goto` and `track` treat a planet as any
target, at its place at the moment (§ Planets).
```

Before `## Simulated night and live stream` (`crates/finder/README.md:512`):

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
hand that Track follows moves on with the planet from the place followed. The
finder camera still solves on the stars around the planet, which is one more bright
point to the solve.
```

### The glossary (`GLOSSARY.md`, US3)

**Target** (`GLOSSARY.md:9`) and **Followed push** (`GLOSSARY.md:99`) take FR-013's
words; **Planet** follows **Target**, before **Site**, as FR-013 writes it.

### The page (`crates/finder/web/src/`, US3)

- `api.ts`: `Family` (`crates/finder/web/src/api.ts:4`) adds `"planet"`, one member a
  line as Prettier sets the longer union; `Target` gains `/** The planet a target is
  (060), its place where it stands at the read's time. */ body?: string;`.
- `Symbol.tsx`: the header comment ends "…, rayed circle for a planetary nebula, and a
  disc crossed by a line for a planet."; `FamilyShape`
  (`crates/finder/web/src/components/Symbol.tsx:24`) gains `case "planet":` with
  `<g {...common}><circle r={r * 0.55} /><path d={`M${-r} ${r * 0.3}L${r} ${-r * 0.3}`} /></g>`;
  `FAMILY_LABEL` (`crates/finder/web/src/components/Symbol.tsx:69`) gains
  `planet: "Planet"`.
- `index.css`: `.object-planet` joins `.object-star`'s group
  (`crates/finder/web/src/index.css:382`) and `.icon-planet` joins `.icon-star`'s
  (`crates/finder/web/src/index.css:498`).
- `TargetSheet.tsx`: the hint (`crates/finder/web/src/components/TargetSheet.tsx:133`)
  reads `Search by name, NGC, IC or Messier number, or a planet's name.`
- `playwright.config.ts`: owner approval 7's two entries.

## What was run and what was read

The probe, on `probe/060` cut from f6d4f5fd, every commit built and tested there with
the factory's toolchain, the logs and scratch in the operator's probe folder, outside
the repository:

- **12e67d7a**, the places, the targets, search and guidance: 30,815 B (US1 and US2's
  first half as one commit); its test file's four tests passed.
- **7936ab78**, GoTo and Track: 12,653 B. Its tests' first run, on 12e67d7a's code:
  the GoTo passed (the session's target already stood at the read's time), the followed
  push failed (the place followed did not move), and the hour's hold failed on a fault
  in the test itself (its last check left out refraction), fixed before the change;
  after the change all three passed. That the fixed hour test fails without the change
  is read, not run: Track would hold Venus's place at VENUS_HOUR while the oracle's
  place moves 2.97′.
- **c33b2c26**, measurements only, not a story: the glare probe and the ten-year sweep.
- **36bc8297**, MCP, the README, the glossary and the page: 21,686 B, `dist` 1,109 B
  more; `npm ci --offline`, the typecheck, Prettier, Vitest (610 of 610), the build and
  `CI=1 npm run e2e` (35 of 35) passed.

On the tip, both gates' Rust commands passed (`cargo fmt --all --check`, clippy with
`-D warnings`, both doc builds, 1,536 of 1,536 nextest tests, the doc tests). Each
planet test's printed output was logged with capture off. What they showed:

- **Places** (US1-S1): the 21 places within 2.5″ to 86.2″ of Astronomy Engine's (the
  worst Uranus at VENUS_HOUR); Meeus 33.a within 1.9″. The sweep, each planet at
  731 times from 2026 to 2036, every 5 days: the maxima of § Technical Context.
- **Candidates** (spec.md owner decision 2), in a script on the same days: JPL's
  Keplerian elements at most 0.61′ (Mercury), 0.97′, 2.21′, 4.21′, 5.15′, 1.23′ and
  0.79′ (Neptune); Schlyter's 0.78′, 1.32′, 2.19′, 1.21′, 1.53′, 1.45′ and 0.57′; a
  hybrid of Standish's elements with Schlyter's great-inequality terms was worse (Saturn
  17.74′). The Moon (decision 1): Schlyter's elements alone 138.03′, with the
  perturbations 5.65′ (mean 1.69′), geocentric, in Python only.
- **Motion**: Saturn moved 289.84″ in a day against Astronomy Engine's 290.24″
  (US2-S1); a followed Venus moved 84.30″ and −32.47″ in half an hour against Astronomy
  Engine's 84.33″ and −32.47″ (US2-S6).
- **Rising** (US2-S3): Saturn's rise to 15° 0.4 s from Astronomy Engine's
  `SearchAltitude`.
- **GoTo** (US2-S4): `done`, the eyepiece 20.4″ from Jupiter's place and 38.3″ from
  Astronomy Engine's.
- **Track** (US2-S5): at 1 % rate error, the worst error from 60 s on 10.11″ over the
  hour; an hour on 1.9″ from Astronomy Engine's Venus and 177.9″ from its place at the
  start.
- **The solve with a planet** (owner decision 4): 20 of 20 simulated finder camera
  frames solved; with a point 20 times the brightest star's added at the centre, at
  (+37, −21) px and at (−80, +55) px: 58 the same within 10″, 2 moved 14″ and 16″, 0
  lost.
- **Hourly motion** (spec.md § Clarifications): Astronomy Engine, from 2026 to 2030
  every half hour, the hour with the planet 20° to 80° up and the Sun below −3° at the
  simulator's site where it moved most.

Read and not run:

- The re-cut of 12e67d7a into US1 and US2: the split of `targets.rs` (US1: the fields,
  the methods, `planets()`; US2: `find` and `SearchResult`) and of the probe's one test
  file into `planet_places.rs` and `planet_targets.rs`; US1-S2's and US1-S3's checks of
  the entries' fields, `Body::named` and M42's place, and US1-S4's `hold`, which the
  probe proved through `Tracker::follow` (US2-S6). The sizes below are estimates from
  the probe's per-file sizes.
- The real finder camera's solve with a bright planet in its 1.72° field, and a planet's
  disc (Jupiter about 47″, about ten of its pixels): the field night's.
- Every `path:line` here, read at f6d4f5fd.

## Read from the diff, not from a test

- The README's paragraphs beyond the five sentences US3-S2 checks, and the module's and
  methods' doc comments.
- That `planets.rs` holds Schlyter's table and terms as § Interfaces writes them; US1-S1
  bites on any wrong one (a wrong rate in Saturn's row moves it by degrees in ten
  years).
- That a GoTo plans to the place at the arrival rather than at its start (FR-008):
  Jupiter moves under 1″ in a GoTo's minutes, so US2-S4 cannot tell the two apart; it
  proves the correction and the landing.
- That nothing reads a target's `ra_deg` and `dec_deg` directly in `goto.rs`,
  `tracking.rs` and `session.rs` once US2 is built; the probe found every reader by
  searching for the two fields.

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
  probe's build found one `.cloned()` to drop (`crates/finder/src/goto.rs:604`).
- The page's existing tests and browser tests: the hint is not pinned by any of them
  (Vitest 610 of 610 and the browser tests 35 of 35 passed with it changed).

## Decisions and the alternatives rejected

| Decision | Chosen | Rejected |
|---|---|---|
| Bodies | the seven planets (owner decision 1 (a)) | the Moon: parallax needs the site in every read, 30′ to 38′ an hour, glare; Pluto and minor planets |
| Places | Schlyter's elements of date, written fresh (decision 2 (a)) | Standish's elements (5.15′ for Saturn); a VSOP87 port (421,280 B source); a crate (none cached) |
| Frame of a place | geocentric astrometric J2000, like the catalog's and a solved frame's | apparent places of date (every reader converts from J2000 today) |
| Track | read the place at each use; `follow` holds with `hold` (decision 3 (a)) | re-aim each minute; a rate offset |
| Where planets join search | `api::search`, before `targets::search`'s answer | inside `targets::search`, which 049's unit test pins |
| A planet's rising | `Position::Daily` from three places of date | `Position::Fixed` at the read's place (Mercury moves up to 2° a day) |
| The story cut | three: the places; every console reader at once; MCP, words and page | four, with GoTo and Track apart: a `main` between them would aim GoTo or Track at a planet's J2000.0 place |

## User Story 1 - The places

`planets.rs`, the `Target` fields and methods, `planets()`, `Family::Planet` and
`pub mod planets`. No reader of a target changes, and `find` does not yet answer a
planet. Tests: `crates/finder/tests/console/planet_places.rs`.

## User Story 2 - A planet as a target

`find`, `SearchResult`, `SessionView`, the track view and readout, the live pointing's
error, search, push-to, GoTo and Track, in one story. Tests:
`crates/finder/tests/console/planet_targets.rs` and `crates/finder/tests/motion/planets.rs`.

## User Story 3 - MCP and the words, and the page

Two tool descriptions, the README, the glossary, the page's family, symbol and hint,
`dist`. Tests: `crates/finder/tests/mcp/planets.rs`,
`crates/finder/web/src/components/PlanetTarget.test.tsx` and
`crates/finder/web/e2e/planets.spec.ts`.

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

- 052 to 055 have landed, in that order, and this trio is re-anchored on that `main`:
  every `path:line` read again; `goto.rs`'s two reads placed against 053's GoTo frames;
  `session.rs`'s view, readout and live pointing error placed against 053's sync
  intake; `tracking.rs`'s `follow` and three reads placed against 055's Track-on step,
  whose moved place becomes one more place Track is given to hold (with `Target::hold`,
  FR-010) so that a nudge moves on with a planet; `api.rs`'s search, `lib.rs`'s `mod`
  line, `mcp/tools.rs`'s descriptions and `playwright.config.ts`'s entries placed
  against 055's; the README, `GLOSSARY.md` and the test `main.rs` additions placed
  after 052's to 055's; `api.ts` and `dist` rebuilt on 054's and 055's; the Refinement
  Record's last writers and `depends_on_landed` read again. Waits for 052 to 055 and the
  seat's re-anchor.
- The owner's six decisions are answered. Waits for the flip ask.
- A probe round from this text alone, folded. Not yet run.
- The page half has run once on the re-anchored base (`CI=1 npm run e2e`). Waits for the
  re-anchor; on 36bc8297 it passed 35 of 35.
- No operator-staged file is needed. Met: every story writes only code, tests, docs
  and `dist`.

## Outside the factory

Written here and not run by any gate. **On the next field night**, with the owner at the
telescope and a planet in view above the minimum altitude: choose the planet by name on
the page, check that its class is pointable, GoTo it, and note the GoTo's last error and
whether the planet is in the imaging camera's frame and how far from its centre. Turn
Track on and take an imaging frame every minute for ten minutes, noting for each whether
the planet is still in the frame and about where, and whether Track stayed `tracking`.
If the planet is bright in the finder camera, note whether the live solve kept solving
near it (owner decision 4). The notes go in the night's report; nothing in the
repository waits for them.

## Plan traps

They bind every story.

1. **Gate evidence or nothing.** The judge credits only gate results and the story's
   diff. *Check:* every Then names a committed test the `test` gate runs.
2. **One evidence budget.** *Check:* each story's whole diff stays under 60 % of
   65,536 B (39,321 B), measured with
   `git diff <base> -- . ':(exclude)crates/finder/web/dist' | wc -c` from the previous
   story's tip, on code built from the trio. Estimated from the probe's per-file sizes:
   US1 about 20,200 B (30.8 %): `planets.rs` 8,723, `targets.rs` about 4,300 of 12e67d7a's
   5,375, `catalog.rs` 856, `lib.rs` 313, the test about 5,700 and its `mod` line 336;
   US2 about 26,500 B (40.4 %): the rest of 12e67d7a's code (about 6,800), 7936ab78's
   12,653 and a test file of about 6,700 with its `mod` line; US3 21,686 B (33.1 %),
   36bc8297 as measured, `dist` 1,109 B more. At the 1.35 times a factory build has run
   over its probe on earlier specs: US1 about 27,300 B (41.6 %), US2 about 35,700 B
   (54.5 %), US3 about 29,300 B (44.7 %), each under the 60 % line.
3. **A spec fixed mid-epic needs a relaunch.** *Check:* no builder edits
   `specs/060-goto-and-track-follow-a-planet/` or `.specify/`.
4. **An earlier story's test file is an existing test.** *Check:* US2 writes nothing in
   `planet_places.rs`; US3 nothing in US2's two files.
5. **No new support file.** *Check:* nothing new under `crates/finder/tests/support/`;
   the tests use `crate::support::goto`, `tracker`, `mcp` and `Scratch` as they are.
6. **An oracle copied from the code proves nothing.** *Check:* every place a test
   compares with is Astronomy Engine's or Meeus's literal, or the simulator's own
   eyepiece; only US2-S4 and US2-S5 compare with `Target::place`, and each also checks
   Astronomy Engine's literal.
7. **`targets::search` is pinned.** *Check:* `crates/finder/src/targets.rs`'s `search`
   and its unit tests are not changed; the planets join at `api::search`.
8. **Every reader at its own moment.** *Check:* after US2, `ra_deg` and `dec_deg` of a
   target are read directly only by `Target::place`, `Target::at`, the catalog's parser
   and `planets()`, in `goto.rs`, `tracking.rs`, `session.rs` and `pushto.rs` alike
   (§ Read from the diff).
9. **"finder camera", never "finder" alone.** *Check:* every new message and label.

## Risks

| Risk | Answer |
|---|---|
| Schlyter's elements drift beyond 2036. | The tests' times run to 2030 and the sweep to 2036; the README says "From 2026 to 2036". A later spec can swap `Body::place` alone. |
| A bright planet throws the real finder camera's solve. | Measured on the simulator (decision 4); the field night checks the real optic; masking is decision 4 (b), a follow-up. |
| 053 or 055 rewrites the same lines. | § Prerequisites: re-anchored on their landed `main` before the flip. |
| A planet 2.2′ off-centre in the imaging camera after GoTo. | Inside its 15′ half-height; 055's nudge centres it. |
| Track's hold is measured on the simulator only. | The field night's ten minutes in the imaging camera's frame. |

## Refinement Record

Drafted on 2026-11-27 by the plate-solver operator seat's spec session against `main` at
f6d4f5fd, from a probe of that day on `probe/060` (four commits, every scenario's test
built and passing on its tip with both gates' Rust commands, the page run in a browser
by day and by night) and a reading of the catalog, targets and search, the session,
push-to, GoTo, Track and 038's followed push, MCP's target tools, the page's symbols and
target sheet, the constitution, the glossary and the ADRs. Writes come from the task
text. Shared writes name the spec story that last wrote the same file on `main`; within
the spec, each story's files written by an earlier one are ordered by
`depends_on_merged`. `crates/finder/web/src/components/Symbol.tsx` was last written by
the console's first commit (11989bc6), no spec's story, so it has no shared-write entry.

None of the six owner decisions of spec.md is answered; this record is written to the
recommendations. Its `open_questions` are empty because the validator refuses a record
that holds any; what is open is spec.md's owner decisions 1 to 6 and § Prerequisites
(the re-anchoring after 052 to 055). Nothing in this record is an owner approval: those
are in spec.md, and flipping to `ready` gives them.

```yaml
version: 1
reviewed_revision: f6d4f5fd482ccc9d5b634ef1aa5124c112769583
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/planet_places.rs
        status: new
        disposition: add
        assertion: "each planet entry's place at START, VENUS_HOUR and LATER (21 places) has RA in [0, 360) and is within 150 arcsec of Astronomy Engine 2.1.19's literal; Venus's place at Meeus 33.a's time (JD 2448976.5) precessed to that date is within 150 arcsec of 316.172725, -18.888011"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/planet_places.rs
        status: new
        disposition: add
        assertion: "targets::planets() ids Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune in order, body Body::ALL in order, code and kind Planet, family Planet, no common name, messier, mag, major, minor and pa none; Saturn's JSON has body saturn and family planet and no at key, M42's no body key; Body::named answers Saturn for saturn, ' SATURN ' and Saturn, none for Moon, Sun, Pluto and the empty string"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/planet_places.rs
        status: new
        disposition: add
        assertion: "Saturn's place at START and START + 86400 s each within 150 arcsec of Astronomy Engine's and 290.24 arcsec apart within 5; at(START) has ra and dec equal to place(START) within 1e-9 deg, constellation Psc, and its own place(START) equal within 1e-9; M42's place is its ra and dec exactly at both times and its at() serializes as M42 does"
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
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US1
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US1 last changed lib.rs (4c39350e)"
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
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US2 last changed console/main.rs (f9706cc0)"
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
        assertion: "with the site, GET /api/targets ids: sat [Saturn, NGC 7009], SATURN [Saturn, NGC 7009], jupiter [Jupiter, NGC 3242], nep [Neptune], Saturn Nebula [NGC 7009], m with limit 2 [Mercury, Mars]; first result's class pointable for jupiter, too_low for saturn, sun_guard for mars, each kind Planet"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/planet_targets.rs
        status: new
        disposition: add
        assertion: "PUT site, min_alt_deg 15 and target Saturn: guidance.class too_low, guidance.rise within 120 s of 1768581557.3 (Astronomy Engine's SearchAltitude for Saturn to 15 deg after START), rise < transit < set"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/motion/planets.rs
        status: new
        disposition: add
        assertion: "GoTo rig at START, synced, second sync taken, target Jupiter, POST /api/goto, finish with min alt 15: last progress state done and error_arcsec < 60; the simulator's eyepiece within 60 arcsec of Jupiter's place at the rig's time and within 210 arcsec of Astronomy Engine's Jupiter at START"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/motion/planets.rs
        status: new
        disposition: add
        assertion: "tracker rig at VENUS_HOUR tracking Venus, mount 1 % fast, an hour of paused time with the eyepiece's error from Venus's place as a pointing every 40 steps: every error from 60 s on at most 30 arcsec, state tracking after each pointing; an hour on the eyepiece is under 210 arcsec from Astronomy Engine's Venus at VENUS_HOUR + 3600 s and over 120 arcsec from its Venus at VENUS_HOUR"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/motion/planets.rs
        status: new
        disposition: add
        assertion: "tracker rig at VENUS_HOUR tracking Venus, 5 s on: Tracker::follow at ra + 0.1, dec - 0.05; Tracker::target at once equals the place followed within 1e-9 deg, and 1800 s later has moved +0.023424 deg in RA and -0.009020 deg in Dec within 1 arcsec each"
        decision: "spec.md:US2-S6"
    preserved_behavior:
      - "a catalog target's session, search, guidance, GoTo and Track answers are as at f6d4f5fd; every existing test passes unchanged"
      - "targets::search and its order (049) are unchanged; the planets join at api::search"
      - "038's push detection, its 10 s check and the session's push view are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test console -E 'test(planet_targets)'"
        - "cargo nextest run -p finder --locked --test motion -E 'test(planets)'"
        - "cargo nextest run -p finder --locked"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the night of plan.md § Outside the factory"
    writes:
      - crates/finder/src/targets.rs
      - crates/finder/src/api.rs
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
      - path: crates/finder/src/api.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US2 last changed api.rs (f9706cc0)"
      - path: crates/finder/src/session.rs
        other_spec: 047-console-uses-the-database-that-fits
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 047, whose US2 last changed session.rs (c15937e7)"
      - path: crates/finder/src/pushto.rs
        other_spec: 022-altaz-guidance
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 022, whose US3 last changed pushto.rs (20ce2fe1)"
      - path: crates/finder/src/goto.rs
        other_spec: 024-mount-link-recovery
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 024, whose US3 last changed goto.rs (20839158)"
      - path: crates/finder/src/tracking.rs
        other_spec: 040-stack-waits-for-steady
        other_story: US6
        disposition: merge_order
        reason: "060 depends_on_landed 040, whose US6 last changed tracking.rs (f1847647)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US2
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US2 last changed console/main.rs (f9706cc0)"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 050-tools-page-aligns-finder-camera
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 050, whose US3 last changed motion/main.rs (6b70a4a2)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/mcp/planets.rs
        status: new
        disposition: add
        assertion: "MCP rig: set_target saturn is no error with structuredContent.target id Saturn and body saturn; the session's target id Saturn; GET /api/targets?q=sat ids [Saturn, NGC 7009] and search_targets q sat structuredContent equals {targets: the route's answer}; set_target Moon isError true with text unknown target \"Moon\"; tools/list descriptions of set_target and search_targets exactly FR-011's"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/mcp/planets.rs
        status: new
        disposition: add
        assertion: "README has ## Planets after ## API and before ## Simulated night and live stream and holds FR-012's five sentences; GLOSSARY.md holds the Planet entry's first line and Followed push's sentence For a planet, that place moves on with the planet."
        decision: "spec.md:US3-S2"
      - path: crates/finder/web/src/components/PlanetTarget.test.tsx
        status: new
        disposition: add
        assertion: "target sheet with fetch stubbed: the hint reads Search by name, NGC, IC or Messier number, or a planet's name.; typing jup, the first button of Matching targets holds Jupiter and Planet · Pointable and an svg.icon-planet with a circle and a path; clicking it PUTs exactly {\"target\":\"Jupiter\"}"
        decision: "spec.md:US3-S3"
      - path: crates/finder/web/src/components/PlanetTarget.test.tsx
        status: new
        disposition: add
        assertion: "the chart of ORION2 with Jupiter as the session's target placed at M78's mark: [data-target=Jupiter] has class object-planet, its .target-symbol holds a circle and a path, its text holds Jupiter"
        decision: "spec.md:US3-S4"
      - path: crates/finder/web/src/components/PlanetTarget.test.tsx
        status: new
        disposition: add
        assertion: "FamilyIcon family planet: its shape's stroke is currentColor and fill none"
        decision: "spec.md:US3-S5"
      - path: crates/finder/web/e2e/planets.spec.ts
        status: new
        disposition: add
        assertion: "simulated console at 412 x 915 with the site sent, night off: Choose target, type jup, the first Matching targets button holds Jupiter, Planet · Pointable and a visible svg.icon-planet; after the click the dialog closes and the region Target Jupiter is visible; GET /api/session target id Jupiter, body jupiter; page at most 412 px wide; day screenshot over 10,000 off-red pixels; Night mode switch on, theme night, night screenshot 0 off-red pixels; site and target put back"
        decision: "spec.md:US3-S6"
    preserved_behavior:
      - "MCP's tools, their arguments, schemas and answers are unchanged but for two descriptions"
      - "every other family's symbol, label and colour on the page is unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test mcp -E 'test(planets)'"
        - "npm test -- PlanetTarget"
        - "npx playwright test --project=simulate e2e/planets.spec.ts"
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
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US3 last changed GLOSSARY.md (9424a371)"
      - path: crates/finder/README.md
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US3 last changed the README (9424a371)"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US3 last changed mcp/tools.rs (9424a371)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US3
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US3 last changed mcp/main.rs (9424a371)"
      - path: crates/finder/web/dist
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US4 last rebuilt dist (f6d4f5fd)"
      - path: crates/finder/web/playwright.config.ts
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US4 last changed playwright.config.ts (f6d4f5fd)"
      - path: crates/finder/web/src/api.ts
        other_spec: 051-tools-page-focuses-either-camera
        other_story: US4
        disposition: merge_order
        reason: "060 depends_on_landed 051, whose US4 last changed api.ts (f6d4f5fd)"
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
```
