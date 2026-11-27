---
state: draft
depends_on_landed: ["012-targets-and-push-to", "013-live-finder", "014-goto", "015-tracking", "016-mcp", "019-night-legibility", "021-chart-orientation", "022-altaz-guidance", "024-mount-link-recovery", "038-track-follows-a-push", "040-stack-waits-for-steady", "047-console-uses-the-database-that-fits", "049-search-finds-whole-names", "050-tools-page-aligns-finder-camera", "051-tools-page-focuses-either-camera"]
# Drafted 2026-11-27 against `main` at f6d4f5fd, at the owner's ask of 2026-11-27
# ("Planet tracking", their pick from the seat's list after a field night), from a probe
# of that day on the branch `probe/060` cut from f6d4f5fd (tip 36bc8297; plan.md § What
# was run and what was read). Every `path:line` here was read at f6d4f5fd. None of the
# six owner decisions is answered yet; the scenarios are written to each recommendation.
# 012 is named for the catalog, the session, search and push-to guidance; 013 for the
# simulator and the live loop; 014 for GoTo; 015 and 038 for Track and the followed push;
# 016 for MCP; 019 for the night rule; 049 for search; 021, 022, 024, 040, 047, 050 and
# 051 because each last changed a file this spec writes (plan.md § Refinement Record).
# `main` has moved since f6d4f5fd (052 landed; 053 and 054 are building). 052 to 055 land
# before this spec, in that order, and it is re-anchored on their landed `main` at its
# flip (plan.md § Prerequisites).
---

# Feature Specification: GoTo and Track Follow a Planet

**Feature Branch**: `060-goto-and-track-follow-a-planet`

**Created**: 2026-11-27

**Status**: Draft

**Input**: On a field night the owner wanted Saturn. Every target today is an OpenNGC
object at a fixed J2000 place (012), `Moon` answers `unknown target`, and Track holds a
fixed place on the sky (015, 038). The field driver worked Saturn's place out from
orbital elements in a script beside the console, sent a GoTo to IC 25, about 1.2° away,
moved the rest of the way with MCP's `move_axis`, and watched Saturn drift untracked
across the imaging camera at about 27 pixels a second. After the night the owner picked
"Planet tracking" from the seat's list (2026-11-27). Of the Moon, the owner said on the
night, as the field driver logged it: "I don't care about imaging the moon really. If
it's not too much work sure but otherwise don't care." Make each planet a target by its
name, with its place worked out at each moment; GoTo lands on it, and Track holds it
as it moves against the stars.

## Clarifications

### Session 2026-11-27 (the probe on `main` at f6d4f5fd)

- Q: What does this trio read besides itself? → A: Nothing about the feature. `spec.md`
  holds every requirement and scenario, and `plan.md` every design decision, the
  interfaces, the shapes that existing tests pin and the alternatives rejected. The
  probe's branch and logs are not in the repository; what they showed is written here.
- Q: How do targets, GoTo and Track use a place today? → A: A target is a
  `&'static Target` of the compiled catalog with a fixed J2000 `ra_deg` and `dec_deg`
  (`crates/finder/src/targets.rs:39`), found by `targets::find`
  (`crates/finder/src/targets.rs:236`), which the session's edit and its state file
  both call (`crates/finder/src/session.rs:1836`). Each reader takes the two fields
  as they are: the session's view (`crates/finder/src/session.rs:775`), search's
  results (`crates/finder/src/targets.rs:19`), push-to's class and its rising and
  setting from `Position::Fixed` (`crates/finder/src/pushto.rs:30`,
  `crates/finder/src/pushto.rs:139`), GoTo's plan to the apparent place at arrival
  (`crates/finder/src/goto.rs:247`) and its correction (`crates/finder/src/goto.rs:990`),
  Track's readout (`crates/finder/src/session.rs:208`), its live pointing's error
  (`crates/finder/src/session.rs:1178`), its rate loop's places
  (`crates/finder/src/tracking.rs:720`, `crates/finder/src/tracking.rs:733`), its cable
  wind (`crates/finder/src/tracking.rs:585`) and `Tracker::target`
  (`crates/finder/src/tracking.rs:378`). A followed push overwrites the two fields
  (`crates/finder/src/tracking.rs:359`). The only body the console computes is the Sun,
  for the Sun guard (`crates/finder/src/ephemeris.rs:152`).
- Q: What accuracy does each use need? → A: A GoTo corrects onto the computed place, so
  a place's error is where the planet sits in the frame after it: the imaging camera's
  4944 × 3284 frame at about 0.55″ a pixel, as solved on a field night, is about 45′ ×
  30′, its short edge 15′ from the centre, and the finder camera's about 1.72° × 1.29°.
  Track's hold over an imaging run needs the place's motion, not its absolute place,
  to be right: in the probe a followed Venus moved within 0.03″ of Astronomy Engine's
  Venus over half an hour (plan.md § What was run).
- Q: How far does each planet move against the stars in an hour? → A: From 2026 to
  2030 at most (Astronomy Engine, every half hour with the planet 20° to 80° up and
  the Sun below −3° at the simulator's site): Mercury 5.5′, Venus 3.1′, Mars 2.0′, Jupiter 36″, Saturn
  20″, Uranus 9″, Neptune 6″; the Moon 30′ to 38′ (plan.md § What was run).
- Q: Which reference is trusted locally? → A: Astronomy Engine 2.1.19 (Don Cross, MIT),
  a JavaScript copy outside this repository, used only to write the tests' literal
  places: its `GeoVector(body, date, false)`, geocentric, light time corrected, no
  aberration, as J2000 right ascension and declination. Its planets come from truncated
  VSOP87 series. It agrees with Meeus's worked examples 33.a (Venus) and 47.a (the
  Moon) within 3″ (plan.md § What was run).
- Q: Which of the other drafts' files does this spec write? → A: Of 053's,
  `crates/finder/src/goto.rs` (two reads of the place: the plan and the correction) and
  `crates/finder/src/session.rs` (the view's target, Track's readout and its live
  pointing's error); of 055's, `goto.rs`, `crates/finder/src/tracking.rs` (`follow`,
  `target` and three reads of the place), `crates/finder/src/api.rs` (search alone),
  `crates/finder/src/lib.rs` (one `mod` line), `crates/finder/src/mcp/tools.rs` (two
  descriptions) and `crates/finder/web/playwright.config.ts` (two list entries). 052 to
  055 all write `crates/finder/README.md` and `GLOSSARY.md`, and each a test `main.rs`
  file this spec writes; 054 and 055 also `crates/finder/web/src/api.ts` and `dist`
  (plan.md § Prerequisites).

## Owner decisions

None is answered yet. Each keeps its options and its evidence, and the scenarios and
the record are written to the recommendations. One general rule is behind decisions 3
and 5: **a target's place is read at the moment it is used. A catalog object's never
moves; a planet's is worked out for that moment. A place Track is given to hold moves
on with the planet from the moment it is given.** So every reader that reads a target's
place today, the session's and Track's views, search, push-to's class and its rising and
setting, GoTo's plan and correction, Track's rates, corrections, forecasts, keyhole
plan, cable wind and endings, needs no rule of its own: no timer refreshes a planet, no
rate is added to Track, and no reader is listed for approval. Its own parts are the
places, the planets as targets and their words.

1. **Which bodies** (FR-001, FR-004). Recommended (a): **the seven planets, Mercury to
   Neptune**, by name. (b) The seven and the Moon. (c) The seven and Pluto or bright
   minor planets. Evidence: the owner's words on the night (above) put the Moon last.
   The Moon's place depends on the site, up to about 1° of parallax, so every reader
   would need the site and the general rule would no longer hold; its motion is 30′ to
   38′ an hour; Schlyter's Moon with his perturbations is within 5.65′ of Astronomy
   Engine's geocentric Moon from 2026 to 2036 (run in a script, not in Rust), and with
   them alone 138′; and the live solve in its glare is out of scope. Pluto is about
   magnitude 14.5 and minor planets need a catalog of elements.
2. **The source of the places and its accuracy** (FR-002). Recommended (a): **Paul
   Schlyter's orbital elements of date with his perturbations of Jupiter, Saturn and
   Uranus, one light-time step, written fresh**: from 2026 to 2036, every 5 days, within
   2.20′ of Astronomy Engine for Mars and 1.53′ for the others (run). (b) JPL's
   Keplerian elements for 1800 to 2050 (E. M. Standish, Table 1): 5.15′ for Saturn and
   4.21′ for Jupiter over the same days (run in a script). (c) A port of Astronomy
   Engine's truncated VSOP87 series: under an arcsecond, but its source is 421,280 B of
   JavaScript, most of it coefficients, far over one story. (d) A crate: none is cached
   in either cargo registry here, so none can be tried without the network (plan.md
   § Constitution Check). Under (a) a planet lands at most 2.2′ from the frame's centre
   after a GoTo, well inside the imaging camera's 15′ half-height.
3. **How Track follows a moving place** (FR-008, FR-009). Recommended (a): **the general
   rule**: Track reads the place at the time of each rate, correction, forecast and
   ending, as it reads a fixed place now, and a followed push's place moves on with the
   planet. (b) Re-aim Track at the planet's place every minute: a step of up to 5.5″ a
   minute for Mercury, and a timer and its state. (c) Add the planet's own rate to
   Track's rates: a term in the rate loop and its forecasts, and the corrections would
   still need the moving place. Evidence (run): under (a), with the simulated mount
   1 % fast, Track held Venus within 10.11″ of its place for an hour (bound 30″) while
   it moved 2.97′, and a followed place moved within 0.03″ of Astronomy Engine's Venus
   in half an hour.
4. **A planet's own glare and size and the solve** (FR-009). Recommended (a): **nothing
   changes**: the finder camera solves on the stars around the planet, and the planet
   is one more bright point. (b) Remove the centroids near the planet's predicted place
   before each solve. (c) Refuse the live solve near a bright planet. Evidence (run):
   on 20 of the simulator's finder camera frames, each solved, with a point 20 times the
   brightest star's brightness added at three places near the centre, 58 of 60 solved
   to the same place within 10″, 2 moved 14″ and 16″, and none was lost. Read, not run:
   the simulator's finder camera field is wider than the real one's, so the real
   finder camera has fewer stars to outvote the point; 052 keeps saturated stars. The
   field night checks it (plan.md § Outside the factory).
5. **What is shown** (FR-003, FR-005, FR-006, FR-014). Recommended (a): **the name as
   the id (`Saturn`), kind and code `Planet`, family `planet` with a symbol of its own,
   the place and constellation at the read's time, no magnitude and no size; search
   lists first the planets whose name the query begins**. (b) Also a magnitude, a phase
   and a disc size: three more formulae that nothing reads. (c) A list of the seven in
   the target sheet before anything is typed: a new block on the page. Evidence (run):
   the probe's page, by day and by night (red only), at a phone's width.
6. **MCP** (FR-011). Recommended (a): **no new tool**: `set_target` and `set_session`
   take a planet's name as the routes do, `search_targets` lists planets first, and two
   descriptions say so. (b) A `planets` tool listing the seven with their places and
   classes. (c) No change at all, the descriptions included. Evidence (run): MCP's
   tools pass the routes' answers through unchanged (016), so (a) needs only words.

## Owner approvals

Flipping this spec to `ready` approves the answer to every owner decision above, and the
following. Each is named in the FR that makes it. No existing test, golden, fixture or CI
file changes.

1. **New public API in `crates/finder`'s library** (FR-001 to FR-003): the module
   `finder::planets` with `Body` (`ALL`, `name`, `named`, `place`); `Target::body`,
   `Target::at` (the field), `Target::place`, `Target::at` (the method) and
   `Target::hold`; `targets::planets`; `Family::Planet`.
2. **Two changed public types** (FR-005, FR-006): `SessionView::target` becomes
   `Option<Target>` (from `Option<&'static Target>`) and `SearchResult::object` becomes
   `Target` (from `&'static Target`), each a planet at the read's time. Every existing
   test builds unchanged; the one caller that copied the target, `GoTo::target`, drops
   its `.cloned()` (plan.md § Shapes that existing tests pin).
3. **A target's JSON** (FR-003): a planet's carries `"body"`; a catalog object's is
   unchanged, with no `"body"` key.
4. **The glossary** (FR-013): **Planet** is added; **Target** and **Followed push** name
   it.
5. **`crates/finder`'s README: a section and an MCP paragraph** (FR-012).
6. **Two MCP tool descriptions** (FR-011): `set_target`'s and `search_targets`'s.
7. **Two list entries in `crates/finder/web/playwright.config.ts`** (FR-015):
   `"**/planets.spec.ts"` in the default project's `testIgnore` and in the simulate
   project's `testMatch`, each after `"**/tools-focus.spec.ts"`
   (`crates/finder/web/playwright.config.ts:45`,
   `crates/finder/web/playwright.config.ts:65`).
8. **The page** (FR-014): the family `planet` and its symbol, and the target sheet's
   hint.

### Other specs' requirements this spec changes

- 012's FR-006, which reads: "The system SHALL find an object by an exact id: a Messier
  number or a catalogue designation (NGC, IC or an addendum catalogue)." A planet's name
  finds the planet too, in any case (FR-004).
- 012's FR-007, which reads: "The system SHALL answer `GET /api/targets?q=` with the
  objects the query names: exact ids first; then objects with a common-name word that
  the query begins (any case), brightest first, with objects that have no magnitude
  last." The planets whose name the query begins come before both, within the same
  `limit` (FR-006). 049's FR-001, `targets::search`'s rule, is unchanged.
- 012's FR-010, which reads: "It SHALL refuse a target the catalog does not hold with
  404." It refuses a target that neither the catalog nor the planets hold, with the
  same words (FR-004).
- 012's FR-018, which reads: "The system SHALL class the session's target at the
  console's time", and its FR-023, "Each result of `GET /api/targets` SHALL carry its
  class at the console's time, classed as FR-018 classes the session's target." A
  planet is classed at its place at that time (FR-007).
- 012's FR-019, which reads: "For a target below the horizon or too low, the system
  SHALL give when it next rises to the minimum altitude, when it next transits, and
  when it then sets below the minimum altitude." A planet's come from its places of
  date (FR-007).
- 014's FR-016, which reads: "The console SHALL plan each slew to the target's apparent
  place (refraction added) at the expected arrival time, through the pointing model."
  For a planet that place is the planet's at the arrival (FR-008).
- 015's FR-006, which reads: "While tracking, the console SHALL command each axis at the
  rate that keeps the target's apparent place at the aim point, through the pointing
  model." For a planet the target's place is the planet's at each moment, and so are
  FR-007's target altitude and FR-008's error (FR-009).
- 038's FR-003, which reads: "Track SHALL follow that place until it ends or is turned
  on again for the target", and its FR-004, which reads: "`Tracker::follow` SHALL make
  the place it is given the tracker's target for every later pointing, rate, reversal
  forecast, keyhole plan and guard, from the rate loop's next turn." For a planet the
  place followed moves on with the planet from the moment it is given (FR-010).
- The glossary's **Target** (`GLOSSARY.md:9`), which reads: "The one object the observer
  has chosen to go to next.", and **Followed push** (`GLOSSARY.md:99`), which reads:
  "after which Track holds the place the telescope was left at". FR-013 gives their new
  words.

No other spec's FR changes. 012's FR-004 (the catalog) stands: a planet is not in it.
The Sun guard and its 15° stand as written; a planet near the Sun is under it as any
target is (US2-S2).

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every Rust scenario runs in
  `cargo nextest run --workspace --all-targets --all-features --locked`, the `test`
  gate's first command, each test in its own process. The page's Vitest scenarios run in
  `npm test`, and the browser scenario in `CI=1 npm run e2e`, later commands of the same
  gate, in `crates/finder/web`.
- **The times.** START is 1,768,528,800 (2026-01-16 02:00 UT, the simulator's and the
  rigs' start); VENUS_HOUR is 1,855,476,000 (2028-10-18 10:00 UT, when Venus climbs
  from 20° to 31° at the simulator's site with the Sun below −3°); LATER is
  1,900,000,000. Console times are Unix seconds.
- **The simulator's site** is `simulator::Site::default()`, 40° N, 75° W; **a site**
  sent to the console in a scenario is that one.
- **The reference places** are Astronomy Engine 2.1.19's, written in the tests as
  literals, in degrees, right ascension then declination:

  | Planet | at START | at VENUS_HOUR | at LATER |
  |---|---|---|---|
  | Mercury | 294.1214, −23.4541 | 187.2224, −1.1117 | 4.1942, 1.1347 |
  | Venus | 300.1215, −21.5846 | 169.9427, 5.6320 | 312.0227, −15.5765 |
  | Mars | 296.0269, −22.2733 | 149.0714, 14.0897 | 12.4824, 4.8480 |
  | Jupiter | 110.5762, 22.3651 | 190.8625, −3.4672 | 235.1694, −18.4028 |
  | Saturn | 357.9888, −3.2832 | 36.9055, 11.7423 | 48.6772, 15.9779 |
  | Uranus | 55.0111, 19.3546 | 72.0799, 22.3809 | 73.0181, 22.5678 |
  | Neptune | 359.9709, −1.4523 | 6.6279, 1.2293 | 9.6427, 2.5662 |

  And, to five places: Saturn at START + 86,400 s (358.06172, −3.24860), 290.24″ from
  its place at START; Venus at VENUS_HOUR (169.94273, 5.63197) and at VENUS_HOUR +
  3600 s (169.98958, 5.61393); Venus's motion from VENUS_HOUR to VENUS_HOUR + 1800 s,
  +0.023424° in right ascension and −0.009020° in declination. A few seconds either
  side of each time change these by under 0.3″.
- **Meeus 33.a** is Venus on 1992 December 20 at 0h TD (JD 2448976.5, console time
  (2448976.5 − 2440587.5) × 86,400 s): apparent right ascension 316.172725° and
  declination −18.888011° of date (Meeus, *Astronomical Algorithms*, example 33.a).
- **A planet's entry** is its target in `targets::planets()`.
- **The console rig** is `AppState::shared` over the vendored tetra3 database, loaded as
  `crates/finder/tests/console/pushto.rs:19` loads it, with `Samples::default()` and
  `with_clock` of `FixedClock(START)`, served by `finder::router`; a request's `Host`
  header is localhost.
- **The GoTo rig** is `crate::support::goto::Rig::new(START, 50.0, 120.0, true)`,
  synced, with its second sync taken (`rig.second()`), as the motion tests' GoTo
  scenarios use it. **The tracker rig** is `crate::support::tracker::Rig::new(t, target,
  Session::default())`, Track tracking `target` from time t on the simulated mount.
- **The eyepiece's error from a place** (α, δ) at a moment t is
  `tracker::error(tracker::equatorial(d.alt, d.az, t), tracker::equatorial(h + R, A, t))`,
  where d is `rig.mount.true_direction()`, (h, A) is `simulator::sky::horizontal` of the
  place's unit vector for the simulator's site at t, and R is Saemundsson's refraction,
  1.02/tan(h + 10.3/(h + 5.11)) arcminutes; its size is the hypotenuse of its two parts.
- **The MCP rig** is `crate::support::mcp`'s `app(state(), "127.0.0.1")`, the tools
  called with `tools/call` as `crates/finder/tests/mcp/` calls them.
- **The page rig** is the component rendered by Testing Library with `fetch` stubbed to
  answer what the test writes, as the page's existing tests do. **Jupiter's answer** is
  the target `{"id":"Jupiter","messier":null,"common_names":[],"code":"Planet",
  "kind":"Planet","family":"planet","ra_deg":110.5762,"dec_deg":22.3651,
  "constellation":"Gem","major_arcmin":null,"minor_arcmin":null,"pa_deg":null,
  "mag":null,"body":"jupiter"}`.
- **The simulated console** is the simulate project's server of
  `crates/finder/web/playwright.config.ts`, the release `finder` with `--simulate
  --sim-start 2026-01-16T02:00:00Z`. **Off-red pixels** of a screenshot are those whose
  red is above 226 or whose green or blue is above 0, as
  `crates/finder/web/e2e/tools-focus.spec.ts` counts them.
- **Oracles.** Astronomy Engine's places and motions and Meeus's example, written as
  literals; the simulator's own geometric eyepiece and horizon transform; the pinned
  OpenNGC extract's ids and names; the IAU constellation of a place; the words of these
  scenarios; and the bounds they write. No expected place comes from the code under
  test except where a scenario compares a reader with `Target::place`, which US1-S1
  holds to the reference.

### User Story 1 - The console knows where each planet is (Priority: P1)

As the owner, I need the console to work out where each of the seven planets is at any
moment, as a J2000 place like the catalog's, close enough that a GoTo puts the planet in
the imaging camera's frame.

**Why this priority**: Every later story reads these places.

**Independent Test**: `crates/finder/tests/console/planet_places.rs`, new. The `test`
gate's nextest command runs it; during development,
`cargo nextest run -p finder --locked --test console -E 'test(planet_places)'`.

**Acceptance Scenarios**:

1. **Given** the reference places at START, VENUS_HOUR and LATER and Meeus 33.a,
   **When** a committed test reads each planet's entry's `place` at each of the three
   times, and Venus's at Meeus 33.a's time precessed to that date with
   `sky::precess_from_j2000`, **Then** it asserts that each of the 21 places has a right
   ascension in [0°, 360°) and is within 150″ of its reference place, and that Venus's
   at Meeus 33.a's time is within 150″ of 316.172725°, −18.888011°.
2. **Given** `targets::planets()` and `Body::named`, **When** a committed test reads the
   seven entries and serializes Saturn's and `targets::find("M42")`'s, and calls
   `Body::named` with `saturn`, ` SATURN `, `Saturn`, `Moon`, `Sun`, `Pluto` and the
   empty string, **Then** it asserts that the ids are Mercury, Venus, Mars, Jupiter,
   Saturn, Uranus and Neptune in that order, each with `body` the planet of `Body::ALL`
   in the same place, `code` and `kind` `Planet`, `family` `Family::Planet`, no common
   name, and `messier`, `mag`, `major_arcmin`, `minor_arcmin` and `pa_deg` none; that
   Saturn's JSON has `"body":"saturn"` and `"family":"planet"` and no `"at"` key, and
   M42's no `"body"` key; and that `Body::named` answers Saturn for the first three and
   none for the last four.
3. **Given** Saturn's entry and M42, **When** a committed test reads Saturn's `place` at
   START and at START + 86,400 s, `at(START)` of it and that target's `place(START)`,
   and M42's `place` and `at` at START and at START + 86,400 s, **Then** it asserts that
   Saturn's two places are each within 150″ of Astronomy Engine's at those times and
   290.24″ apart within 5″; that `at(START)` has `ra_deg` and `dec_deg` equal to
   `place(START)` within 10⁻⁹°, `constellation` `Psc`, and a `place(START)` equal to
   them within 10⁻⁹°; and that M42's place is its `ra_deg` and `dec_deg` exactly at
   both times and its `at` at both serializes to the same JSON as M42.
4. **Given** Venus's entry at VENUS_HOUR (`at(VENUS_HOUR)`), **When** a committed test
   calls `hold` on a copy with its `ra_deg` + 0.1°, its `dec_deg` − 0.05° and
   VENUS_HOUR, and reads the copy's `place` at VENUS_HOUR and at VENUS_HOUR + 1800 s,
   **Then** it asserts that the first equals the place held within 10⁻⁹°, and that the
   second is moved from it by Astronomy Engine's Venus motion in that half hour,
   +0.023424° and −0.009020°, each within 1″.

### User Story 2 - A planet is a target: the session, search, guidance, GoTo and Track (Priority: P1)

As the owner, I need to choose a planet by its name, see where it is and whether it is
pointable, GoTo it, and have Track hold it as it moves, as I do a catalog object.

**Why this priority**: This is the feature; it needs US1's places.

**Independent Test**: `crates/finder/tests/console/planet_targets.rs` and
`crates/finder/tests/motion/planets.rs`, new. The `test` gate's nextest command runs
them; during development,
`cargo nextest run -p finder --locked --test console -E 'test(planet_targets)'` and
`cargo nextest run -p finder --locked --test motion -E 'test(planets)'`.

**Acceptance Scenarios**:

1. **Given** the console rig, **When** a committed test sends `PUT /api/session` with
   `{"target":"saturn"}`, edits a `Session::default()` to the target `Saturn` at START
   and reads its `snapshot` at START and at START + 86,400 s, sends `PUT /api/session`
   with each of `Pluto`, `Moon` and `Sun` as the target, and edits a session kept in a
   state file under the test's scratch folder to `jupiter` and opens that file again,
   **Then** it asserts that the first answers 200 with the target's `id` `Saturn`,
   `body` `saturn`, `kind` and `code` `Planet`, `family` `planet`, `messier` null and
   `constellation` `Psc`, at a place within 150″ of Astronomy Engine's at START; that
   the snapshot a day later is within 150″ of Astronomy Engine's place then and moved
   from the first by 290.24″ within 5″; that each of the three answers 404 with the
   `error` `unknown target "Pluto"`, `unknown target "Moon"` and `unknown target "Sun"`;
   and that the reopened session's target has the id `Jupiter`.
2. **Given** the console rig with the site, **When** a committed test sends
   `GET /api/targets` with `q` `sat`, `SATURN`, `jupiter`, `nep` and `Saturn Nebula`,
   and with `q` `m` and `limit` 2, and reads the first result's `class` and `kind` for
   `jupiter`, `saturn` and `mars`, **Then** it asserts that the ids are exactly
   [Saturn, NGC 7009], [Saturn, NGC 7009], [Jupiter, NGC 3242], [Neptune], [NGC 7009]
   and [Mercury, Mars]; and that the classes are `pointable` for Jupiter (51.6° up at
   START, Astronomy Engine), `too_low` for Saturn (11.5° up, under the default minimum
   altitude of 15°) and `sun_guard` for Mars (about 2° from the Sun), each of `kind`
   `Planet`.
3. **Given** the console rig, **When** a committed test sends `PUT /api/session` with
   the site, `min_alt_deg` 15 and the target `Saturn`, **Then** it asserts that the
   answer's `guidance.class` is `too_low`, that its `guidance.rise` is within 120 s of
   1,768,581,557.3, the time Astronomy Engine's `SearchAltitude` gives for Saturn's
   next rising to 15° at the site after START, and that `rise` < `transit` < `set`.
4. **Given** the GoTo rig, **When** a committed test sets the target `Jupiter`, posts
   `/api/goto` and waits for its last progress with a minimum altitude of 15°, **Then**
   it asserts that the last progress has `state` `done` and `error_arcsec` under 60, and
   that the simulator's eyepiece (`rig.sim.telescope().eyepiece`) is within 60″ of
   Jupiter's entry's `place` at the rig's time then and within 210″ of Astronomy
   Engine's Jupiter at START.
5. **Given** the tracker rig at VENUS_HOUR tracking Venus's entry at VENUS_HOUR, with
   the simulated mount 1 % fast (`set_rate_error(0.01)`), **When** a committed test
   gives Track, for an hour of paused time, the eyepiece's error from Venus's entry's
   `place` at each moment as a pointing every 40 steps of `tracker::STEP`, and reads
   that error after each step, **Then** it asserts that from 60 s on every error is at
   most 30″, that Track's state is `tracking` after each pointing, and that an hour on
   the eyepiece's error from Astronomy Engine's Venus at VENUS_HOUR + 3600 s is under
   210″ and from Astronomy Engine's Venus at VENUS_HOUR over 120″.
6. **Given** the tracker rig at VENUS_HOUR tracking Venus's entry at VENUS_HOUR, 5 s on,
   **When** a committed test calls `Tracker::follow` with that target's `ra_deg` + 0.1°
   and `dec_deg` − 0.05° and reads `Tracker::target` at once and 1800 s of paused time
   later, **Then** it asserts that the first equals the place followed within 10⁻⁹°,
   and that the second is moved from it by Astronomy Engine's Venus motion in that half
   hour, +0.023424° and −0.009020°, each within 1″.

### User Story 3 - MCP, the README, the glossary and the page carry the planets (Priority: P2)

As the owner, I need an MCP client to choose a planet as the page does, the README and
the glossary to say what a planet target is, and the page to show a planet as a planet,
by day and by night.

**Why this priority**: The console works without it; it makes planets reachable and
plain.

**Independent Test**: `crates/finder/tests/mcp/planets.rs`,
`crates/finder/web/src/components/PlanetTarget.test.tsx` and
`crates/finder/web/e2e/planets.spec.ts`, new. The `test` gate runs them; during
development, `cargo nextest run -p finder --locked --test mcp -E 'test(planets)'`,
`npm test -- PlanetTarget` and
`npx playwright test --project=simulate e2e/planets.spec.ts` in `crates/finder/web`.

**Acceptance Scenarios**:

1. **Given** the MCP rig, **When** a committed test calls `set_target` with
   `{"target":"saturn"}`, reads the session, calls `search_targets` with `{"q":"sat"}`
   and sends `GET /api/targets?q=sat` to the same app, calls `set_target` with
   `{"target":"Moon"}`, and lists the tools, **Then** it asserts that the first result
   is no error and its `structuredContent.target` has `id` `Saturn` and `body`
   `saturn`; that the session's target `id` is `Saturn`; that the route's ids are
   [Saturn, NGC 7009] and `search_targets`'s `structuredContent` equals
   `{"targets": <the route's answer>}`; that the Moon's result has `isError` true and
   the text `unknown target "Moon"`; and that the descriptions of `set_target` and
   `search_targets` are exactly FR-011's.
2. **Given** the repository's `crates/finder/README.md` and `GLOSSARY.md`, **When** a
   committed test reads them, **Then** it asserts that the README has the heading
   `## Planets` after `## API` and before `## Simulated night and live stream`, holds
   each of FR-012's five sentences quoted there, and that the glossary holds the
   **Planet** entry's first line and the **Followed push** entry's new sentence as
   FR-013 writes them.
3. **Given** the page rig with the target sheet open over a session with no target,
   answering `/api/targets?` with Jupiter's answer and the class `pointable`, and the
   session's `PUT` with Jupiter's answer, **When** a committed test reads the sheet's
   hint, types `jup` in the searchbox `Search catalog` and clicks the first button of
   the list `Matching targets`, **Then** it asserts that the hint reads exactly
   `Search by name, NGC, IC or Messier number, or a planet's name.`, that the first
   button's text holds `Jupiter` and `Planet · Pointable` and that it holds an
   `svg.icon-planet` with a `circle` and a `path`, and that the `PUT`'s body is exactly
   `{"target":"Jupiter"}`.
4. **Given** the page rig with the chart of the page's `ORION2` fixture and a session
   whose target is Jupiter's answer, placed on the frame at M78's mark, **When** a
   committed test renders the chart, **Then** it asserts that the element
   `[data-target="Jupiter"]` has the class `object-planet`, that its `.target-symbol`
   holds a `circle` and a `path`, and that its text holds `Jupiter`.
5. **Given** the page rig, **When** a committed test renders `FamilyIcon` with the
   family `planet`, **Then** it asserts that its shape's `stroke` is `currentColor` and
   its `fill` is `none`.
6. **Given** the simulated console at a phone's width (412 × 915, scale 2) with the site
   sent and night mode off, **When** a committed browser test opens the page, chooses
   `Choose target`, types `jup` in the dialog `Choose a target`'s searchbox `Search
   catalog`, clicks the first button of `Matching targets`, takes a full-page
   screenshot, turns on the switch `Night mode: red and black` and takes another, and
   at the end puts back the site and target it found, **Then** it asserts that the first
   button holds `Jupiter` and `Planet · Pointable` and a visible `svg.icon-planet`; that
   the dialog closes and the region named from `Target Jupiter` is visible; that
   `GET /api/session` reads the target `id` `Jupiter` and `body` `jupiter`; that the
   page is at most 412 px wide; that the first screenshot has more than 10,000 off-red
   pixels; that the page's theme is `night`; and that the second has none.

### Edge Cases

- **A name that is not a planet's.** `Moon`, `Sun`, `Pluto` and any other name the
  catalog does not hold answer 404 `unknown target "…"` as today (US2-S1); over MCP the
  same words as a tool error (US3-S1). A planet's name is matched whatever its case and
  surrounding spaces (US1-S2, US2-S1).
- **A query that names a planet and catalog objects.** The planets whose name begins
  with the query come first, outward from the Sun, then `targets::search`'s answer, all
  within `limit` (US2-S2). `Saturn Nebula` begins no planet's name and finds NGC 7009
  alone.
- **A planet near the Sun.** It is under the Sun guard as any target is (US2-S2: Mars
  at START), so neither GoTo nor Track starts toward it.
- **A planet across 0h.** Neptune and Saturn sit near 0h in 2026; every place's right
  ascension is in [0°, 360°), and a place moved on from a held one is wrapped the
  nearer way round (US1-S1, US1-S4).
- **A planet that turns back.** At a stationary point a planet's motion reverses; the
  general rule reads the place at each moment, so nothing changes for it.
- **Rising and setting.** A planet's rise, transit and set are worked from its places of
  date at 0h UT on the day before, the day of and the day after the read, through
  `Position::Daily`, as Meeus's chapter 15 interpolates them (US2-S3).
- **A followed push on a planet.** The place Track holds is the one followed, moved on
  with the planet from that moment (US2-S6). The session's push view still reports
  the place followed and when, as 038 has it; 038's 10 s check against that place sees
  a planet move under 1″ in 10 s.
- **A restart.** The session's state file keeps a planet's id, `Jupiter`, and finds it
  again by name (US2-S1).
- **The simulator draws no planet.** A planet's GoTo and Track are proven against the
  simulator's geometric eyepiece, which needs no planet in the frame (US2-S4, US2-S5).
- **Time.** The console's Unix seconds are read as dynamical time: the 69 s between
  them moves a planet under 7″. A place has no parallax (under 35″ for any planet), no
  aberration and no nutation, as a catalog object's place has none.
- **Specs 053 and 055.** 053's second sync and GoTo frames and 055's nudge with Track
  on land before this spec; a nudge's moved place is one Track is given to hold, so it
  moves on with a planet as a followed push does, placed at the re-anchor (plan.md
  § Prerequisites).

## Requirements *(mandatory)*

### Functional Requirements

**The places** (US1):

- **FR-001**: `crates/finder` SHALL gain the module `planets` with
  `pub enum Body { Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune }`,
  serialized in snake case; `Body::ALL`, the seven outward from the Sun;
  `Body::name(self) -> &'static str`, its name with a capital (`"Saturn"`); and
  `Body::named(name: &str) -> Option<Body>`, the planet whose name equals `name`
  trimmed, ignoring ASCII case, and none for any other (owner decision 1).
- **FR-002**: `Body::place(self, time: f64) -> (f64, f64)` SHALL give the planet's
  geocentric astrometric J2000 right ascension, in [0°, 360°), and declination, in
  degrees, at console time `time`, read as dynamical time: from Paul Schlyter's orbital
  elements of date (plan.md § Interfaces gives the table), with his perturbations of
  Jupiter, Saturn and Uranus in heliocentric longitude and latitude, the Earth's
  position as the negative of his Sun's, one light-time step (the planet where it was
  when its light left it, at 173.1446327 AU a day), the general precession in longitude,
  3.82394 × 10⁻⁵° a day, taken back to J2000.0, and the J2000 obliquity, 23.43928°. Each
  place SHALL be within 150″ of Astronomy Engine 2.1.19's at the scenarios' times
  (owner decision 2).
- **FR-003**: `targets::Target` SHALL gain `body: Option<Body>`, serialized only when
  some, and `at: f64`, never serialized, the console time at which a planet's `ra_deg`
  and `dec_deg` are its place. `Target::place(&self, time) -> (f64, f64)` SHALL give a
  catalog object's `ra_deg` and `dec_deg` unchanged, and a planet's `ra_deg` and
  `dec_deg` moved on by the planet's motion from `at` to `time`: right ascension by
  `Body::place`'s difference taken the nearer way round and wrapped into [0°, 360°),
  declination by its difference. `Target::at(&self, time) -> Target` SHALL give a copy,
  for a planet with `ra_deg` and `dec_deg` its place at `time`, `at` set to `time` and
  `constellation` the IAU constellation of that place; a catalog object's copy is
  unchanged. `Target::hold(&mut self, ra_deg, dec_deg, time)` SHALL set the two places
  and `at`. `targets::planets() -> &'static [Target]` SHALL hold the seven, outward
  from the Sun, each with `id` and nothing else its name, no Messier number and no
  common name, `code` and `kind` `Planet`, `family` `Family::Planet`, no axes, position
  angle or magnitude, `body` the planet, and `ra_deg`, `dec_deg`, `constellation` and
  `at` its place at J2000.0 (946,728,000 s). `catalog::Family` SHALL gain `Planet`,
  serialized `planet`, similar only to itself, plural `planets`, which no catalog object
  takes. A catalog object's JSON SHALL be unchanged (owner decision 5).

**A planet as a target** (US2):

- **FR-004**: `targets::find` SHALL answer, for a name `Body::named` knows, that planet's
  entry, before any catalog id is looked up; so `PUT /api/session`, the session's state
  file and every caller of `find` take a planet by its name, and a target that neither
  the catalog nor the planets hold is refused with 404 and `unknown target "<id>"` as
  today (012's FR-006 and FR-010).
- **FR-005**: The session's view SHALL carry its target as `Target::at` of the read's
  time, and Track's view its target the same way; so `GET` and `PUT /api/session`,
  `GET /api/track` and every reader of the snapshot see a planet where it stands at that
  read, with its constellation then (owner approval 2).
- **FR-006**: `GET /api/targets` SHALL answer first the planets whose name, lowercased,
  begins with the query lowercased, outward from the Sun, then `targets::search`'s
  answer as 049 has it, at most `limit` in all; each result is `Target::at` of the
  read's time with its class then (012's FR-007 and FR-023; owner approval 2).
- **FR-007**: Push-to SHALL class a target, and give its guidance, from `Target::at` of
  the time classed. For a planet below the horizon or too low, its rise, transit and set
  SHALL come from `ephemeris::next_times` with `Position::Daily` of its places at 0h UT
  on the day before, the day of and the day after the read, each precessed to its date
  with `sky::precess_from_j2000`, with ΔT 0 (012's FR-018, FR-019 and FR-023).
- **FR-008**: A GoTo SHALL plan to the target's `place` at each estimate of the arrival
  time, and its correction SHALL measure a solved frame's error from the target's
  `place` at that frame's time (014's FR-016).
- **FR-009**: Track SHALL read its target's `place` at the time of each use: its rates
  and their forecasts, its cable wind's azimuth, its axis frame and the place the
  session's readout gives when no push is followed, the live pointing's error and
  separation at the frame's time, and `Tracker::target` at the console's time now (015's
  FR-006 to FR-008; owner decisions 3 and 4).
- **FR-010**: `Tracker::follow` SHALL hold the place it is given with `Target::hold` at
  the console's time now, so that for a planet the place followed moves on with the
  planet from that moment; for a catalog object it is held fixed as today (038's FR-003
  and FR-004).

**MCP and the words** (US3):

- **FR-011**: MCP's tools SHALL take a planet as the routes do, and two descriptions SHALL
  read exactly: `set_target`, `Set or clear only the observing session's target: a
  catalog id, or a planet's name such as Saturn.`; `search_targets`, `Search the target
  catalog by name or catalog id. The planets whose name the query begins come first,
  each at its place now.` No tool is added (owner decision 6).
- **FR-012**: `crates/finder/README.md` SHALL gain a section `## Planets` before
  `## Simulated night and live stream` (`crates/finder/README.md:512`), and a paragraph
  before `### MCP under WSL2: portproxy or mirrored mode`
  (`crates/finder/README.md:159`), with the words plan.md § Interfaces gives, among them
  these five: `The seven planets, Mercury to Neptune, are targets by name, in any case`;
  `The Moon, the Sun, Pluto, comets and asteroids are not` + a line break + `targets.`;
  `from Paul Schlyter's orbital elements of date`; `A push by` + a line break + `hand
  that Track follows moves on with the planet from the place followed.`; and `A planet
  is a target by its name: \`set_target\` and \`set_session\` take \`Saturn\``.
- **FR-013**: `GLOSSARY.md` SHALL gain, after **Target**, the entry **Planet**: "One of
  the seven planets, Mercury to Neptune, as a target: chosen by its name, with a place
  the console works out at each moment, since it moves against the stars.", _Avoid_:
  solar-system object, body (except in code), wanderer; **Target** SHALL read "The one
  object the observer has chosen to go to next: a catalog object or a planet. Objects
  the console proposes are suggestions until one is chosen."; and **Followed push**
  SHALL end "For a planet, that place moves on with the planet."
- **FR-014**: The page SHALL take the family `planet` (`Family` in
  `crates/finder/web/src/api.ts`) and a target's optional `body`; draw a planet's symbol
  in `crates/finder/web/src/components/Symbol.tsx` as a circle of radius 0.55 r and a
  line from (−r, 0.3 r) to (r, −0.3 r), labelled `Planet`, with the classes
  `object-planet` and `icon-planet` styled as the star's; and the target sheet's hint
  SHALL read `Search by name, NGC, IC or Messier number, or a planet's name.` (owner
  decision 5).
- **FR-015**: `crates/finder/web/e2e/planets.spec.ts` SHALL run in the simulate project
  only (owner approval 7), and `crates/finder/web/dist` SHALL be rebuilt.

### Key Entities

- **Planet**: one of the seven, Mercury to Neptune, as a target, chosen by its name.
- **A planet's place**: its geocentric astrometric J2000 right ascension and
  declination at a moment, like a catalog object's place, worked out from Schlyter's
  elements of date.
- **The place Track holds**: the target's place at each moment; after a followed push,
  the place followed, moved on with a planet from the moment it was followed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario has a committed test that asserts it, and the
  `lint` and `test` gates pass.
- **SC-002**: No existing test, golden, fixture, `scripts/ci/` file, `.github/` file,
  `CODEOWNERS` entry or `ergane.yaml` is edited, and `playwright.config.ts` gains only
  its two list entries. Every existing test passes unchanged (plan.md § Shapes that
  existing tests pin). The only edits to existing test files are the `mod` lines of
  `crates/finder/tests/console/main.rs`, `crates/finder/tests/motion/main.rs` and
  `crates/finder/tests/mcp/main.rs`.
- **SC-003**: Every planet's place is within 150″ of Astronomy Engine's at three times
  and Venus's within 150″ of Meeus's example (US1-S1), and a held place moves within 1″
  of Astronomy Engine's motion (US1-S4, US2-S6).
- **SC-004**: A GoTo lands within 60″ of Jupiter's place (US2-S4), and Track holds Venus
  within 30″ of its moving place for an hour at a 1 % rate error (US2-S5); the page
  shows a planet by day and by night with no off-red pixel at night (US3-S6).

## Assumptions

- **Earlier features are in place.** Every spec in `depends_on_landed` has landed. Every
  citation here was read at f6d4f5fd.
- **The simulator stands for the mount and cameras** in the gates. It draws no planet:
  a planet's GoTo and Track are proven against its geometric eyepiece, and the live
  solve's tolerance of a planet's point is the probe's measure (owner decision 4) and the
  field night's.
- **A J2000 place is the console's one frame for targets.** A planet's place is
  astrometric, as the catalog's and a solved frame's are; refraction and the model are
  applied downstream as for any target.
- **The mount is alt-az.** Nothing here is equatorial; a planet's place carries over to
  an equatorial mount unchanged.
- **Out of scope:**
  - the Moon, the Sun as a target, Pluto, comets, asteroids and satellites;
  - a fixed alt-az spot as a target;
  - solar observing (the Sun guard stays as it is);
  - the live solve's behaviour in the Moon's glare;
  - a planet's magnitude, phase or disc size;
  - centring a planet on the imaging camera's aim point beyond what GoTo and Track do
    (055's nudge does that);
  - the field night's GoTo and Track by the owner (plan.md § Outside the factory).
- **The factory's gates and CI:** the gates are `lint` and `test`, copied in plan.md
  § Verification. CI's other jobs run only in the merge queue, so no scenario's Then
  clause rests on them.

## Work Graph

```yaml
US1:
  depends_on: []
  implements: [FR-001, FR-002, FR-003]
US2:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010]
US3:
  depends_on: []
  depends_on_merged: [US2]
  implements: [FR-011, FR-012, FR-013, FR-014, FR-015]
```

Three stories, each estimated under 60 % of 65,536 B (39,321 B) from the probe's
commits, the largest US2 at about 26,500 B (40.4 %), about 35,700 B (54.5 %) at the
factory's worst overrun seen, 1.35 times (plan.md § Plan traps 2): the places; a planet
as a target in the session, search, guidance, GoTo and Track; MCP, the README, the
glossary and the page. Each merges after the one before (`depends_on_merged`): US2 finds
US1's entries and reads US1's `place`, `at` and `hold`; US3's tools, words and page read
US2's routes, and its browser test needs them. Plain `depends_on` would order them
without putting the earlier code in the later story's base. US2 keeps the session,
search, guidance, GoTo and Track in one story so that no `main` between stories can
choose a planet that GoTo or Track would aim at its J2000.0 place.
