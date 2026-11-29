---
state: ready
depends_on_landed: ["012-targets-and-push-to", "013-live-finder", "014-goto", "015-tracking", "016-mcp", "019-night-legibility", "021-chart-orientation", "022-altaz-guidance", "024-mount-link-recovery", "032-imaging-solve-and-aim-point", "036-tracking-from-subs", "038-track-follows-a-push", "040-stack-waits-for-steady", "041-imaging-run-on-the-rig", "047-console-uses-the-database-that-fits", "049-search-finds-whole-names", "050-tools-page-aligns-finder-camera", "051-tools-page-focuses-either-camera", "055-nudge-arrows-follow-the-frame", "056-console-opens-to-a-paired-phone", "057-imaging-solve-centres-the-target", "058-preview-frames-save-nothing", "059-stack-stops-at-a-count"]
# Drafted 2026-11-27 against `main` at f6d4f5fd, at the owner's ask of 2026-11-27
# ("Planet tracking", their pick from the seat's list after a field night), from a probe
# of that day on the branch `probe/060` cut from f6d4f5fd; cynical review r1 folded the
# same day, its stories built again from this text on `probe/060` (07b2336a sets the
# tree back to f6d4f5fd; tip 0d01ed22; plan.md § What was run and what was read).
# Probe round 1 built the four stories again from this text alone on `probe/060-r1`
# (from 7a563ab0, tip 26c7e0ba: 0 blocking, 12 clarity), folded 2026-11-28 with its
# proofs on the same branch (tip 23ab121a). Every `path:line` here was read at
# f6d4f5fd, and every one into a file changed since re-read at b9a40ac0 and at 959c5c86.
# The owner answered the seven decisions on 2026-11-28 ("Flip 060, all recs"), each
# with its recommendation, which the scenarios were written to.
# 012 is named for the catalog, the session, search and push-to guidance; 013 for the
# simulator and the live loop; 014 for GoTo; 015 and 038 for Track and the followed
# push; 016 for MCP; 019 for the night rule; 032, 036 and 041 for the imaging solve's
# hint, the steering and the imaging run's centring; 049 for search; 021, 022, 024, 040,
# 047, 050 and 051 because each last changed a file this spec writes at the draft, and
# 055, 056, 057 and 058 because each did at the re-anchor, and 059 at the flip (plan.md
# § Refinement Record).
# `main` has moved since f6d4f5fd (052 landed; 053 and 054 are building). 052 to 055
# land before this spec, in that order, and it is re-anchored on their landed `main` at
# its flip (plan.md § Prerequisites).
# Re-anchored on 2026-11-28 on `main` at b9a40ac0, where 052 to 056 and 058 had landed
# and 057 its US1 to US5 (its US6 builds beside this draft): 055 to 058 join
# `depends_on_landed`; the record's last writers name their stories; every `path:line`
# into a changed file moved with its line; the probe's code replayed onto `main`
# (`replay/060-on-e6b92e5d`; list and paragraph conflicts kept both, `dist` rebuilt) and
# passed every gate there with the additions below (nextest 1,660, Vitest 624, `CI=1 npm
# run e2e` 41 of 41). US2 gained US2-S7 (055's nudge keeps `at`), and a fifth story,
# US5, carries FR-003's invariant into 057's centring (FR-017): in US2 the two would
# have put it over the 60 % line.
# Probe round 2 built the five stories again from the re-anchored text alone on
# `probe/060-r2` (from 14edc018, tip 4ad1f3f5: 0 blocking, 11 clarity), folded
# 2026-11-28 with its proofs on the same branch (tip c4af537a): US2-S7 moved to US5 as
# US5-S3 with a stronger check, for size, and every `path:line` added or touched was
# read at b9a40ac0.
# Re-anchored again on 2026-11-29 on `main` at 959c5c86, where 057's US6 and 059 had
# landed: 059 joins `depends_on_landed`; the record's last writers name 057's US6 and
# 059's US1 to US3; every `path:line` into a changed file moved with its line, none
# lost; round 2's code replayed onto 959c5c86 (only `dist` conflicted: `main`'s kept and
# rebuilt) and passed every gate there (nextest 1,671, Vitest 632, `CI=1 npm run e2e`
# 44 of 44). US4 is built by GLM 5.3 (`glm-implementer`), not Haiku, at the owner's word.
# Flipped to `ready` on 2026-11-29 at the owner's ask ("Flip 060, all recs": a yes to
# the seat flipping it itself with its recommended answers once the re-anchor passes),
# with every prerequisite in plan.md met and none waived.
---

# Feature Specification: GoTo and Track Follow a Planet

**Feature Branch**: `060-goto-and-track-follow-a-planet`

**Created**: 2026-11-27

**Status**: Ready

**Input**: On a field night the owner wanted Saturn. Every target today is an OpenNGC
object at a fixed J2000 place (012), `Moon` answers `unknown target`, and Track holds a
fixed place on the sky (015, 038). The field driver worked Saturn's place out from
orbital elements in a script beside the console, sent a GoTo to IC 25, about 1.2° away,
and moved the rest of the way with MCP's `move_axis`. Track was tried and failed for
want of solves: turned on at IC 25, its GoTo back there ended `failed after 5
corrections` (`crates/finder/src/goto.rs:1129`) in a field where the finder camera had 1
to 16 stars at 1.5 s, and the console's pointing went stale when it had 1 star. So
Saturn drifted untracked across the imaging camera at about 27 pixels a second. After
the night the owner picked "Planet tracking" from the seat's list (2026-11-27). Of the
Moon, the owner said on the night, as the field driver logged it: "I don't care about
imaging the moon really. If it's not too much work sure but otherwise don't care." Make
each planet a target by its name, with its place worked out at each moment; GoTo lands
on it, and Track holds it as it moves against the stars.

## Clarifications

### Session 2026-11-27 (the probe on `main` at f6d4f5fd)

- Q: What does this trio read besides itself? → A: Nothing about the feature. `spec.md`
  holds every requirement and scenario, and `plan.md` every design decision, the
  interfaces, the shapes that existing tests pin and the alternatives rejected. The
  probe's branch and logs are not in the repository; what they showed is written here.
- Q: How do targets, GoTo, Track and an imaging run use a place today? → A: A target is
  a `&'static Target` of the compiled catalog with a fixed J2000 `ra_deg` and `dec_deg`
  (`crates/finder/src/targets.rs:39`), found by `targets::find`
  (`crates/finder/src/targets.rs:236`), which the session's edit and its state file
  both call (`crates/finder/src/session.rs:1918`). Each reader takes the two fields
  as they are: the session's view (`crates/finder/src/session.rs:777`), search's
  results (`crates/finder/src/targets.rs:19`), push-to's class and its rising and
  setting from `Position::Fixed` (`crates/finder/src/pushto.rs:30`,
  `crates/finder/src/pushto.rs:139`), GoTo's plan to the apparent place at arrival
  (`crates/finder/src/goto.rs:330`) and its correction (`crates/finder/src/goto.rs:1105`),
  Track's readout (`crates/finder/src/session.rs:210`), its live pointing's error
  (`crates/finder/src/session.rs:1181`), its rate loop's places
  (`crates/finder/src/tracking.rs:822`, `crates/finder/src/tracking.rs:835`), its cable
  wind (`crates/finder/src/tracking.rs:681`) and `Tracker::target`
  (`crates/finder/src/tracking.rs:472`); an imaging run copies the place into its
  `RunTarget` at its start (`crates/finder/src/imaging/run/console.rs:122`,
  `crates/finder/src/imaging/run.rs:757`) and measures each imaging solve from that copy
  (`crates/finder/src/imaging/run/console.rs:530`); the imaging solve's hint keeps its
  last solve while the target's two fields are unchanged
  (`crates/finder/src/imaging/solving.rs:663`); and 036's steering takes the tracker's
  place now for a sub that ended seconds ago (`crates/finder/src/imaging/steering.rs:565`).
  A followed push overwrites the two fields (`crates/finder/src/tracking.rs:373`). The
  only body the console computes is the Sun, for the Sun guard
  (`crates/finder/src/ephemeris.rs:152`). plan.md § Readers lists every reader in
  `crates/finder/src/`.
- Q: What accuracy does each use need? → A: A GoTo corrects onto the computed place, so
  a place's error is where the planet sits in the frame after it: the imaging camera's
  4944 × 3284 frame at about 0.55″ a pixel, as solved on a field night, is about 45′ ×
  30′, its short edge 15′ from the centre, and the finder camera's about 1.72° × 1.29°.
  Track's hold over an imaging run needs the place's motion, not its absolute place,
  to be right: a held Venus moves within 0.03″ of Astronomy Engine's Venus over half an
  hour (US1-S4, run), and each planet's motion over an hour is within 0.25″ of Astronomy
  Engine's, every 5 days from 2026 to 2036 (the review's check, plan.md § What was run).
- Q: How far does each planet move against the stars in an hour? → A: From 2026 to
  2036 at most (Astronomy Engine): Mercury 5.5′, Venus 3.1′, Mars 2.0′, Jupiter 36″,
  Saturn 20″, Uranus 9″, Neptune 6″; the Moon 30′ to 38′ (plan.md § What was run).
- Q: Which reference is trusted locally? → A: Astronomy Engine 2.1.19 (Don Cross, MIT),
  a JavaScript copy outside this repository, used only to write the tests' literal
  places: its `GeoVector(body, date, false)`, geocentric, light time corrected, no
  aberration, as J2000 right ascension and declination. Its planets come from truncated
  VSOP87 series. Its apparent Venus is 2.13″ from Meeus's example 33.a and its Moon
  2.71″ from example 47.a, with ΔT taken as 59 s (the review's run, plan.md § What was
  run).
- Q: Which of the other drafts' files does this spec write? → A: Of 053's,
  `crates/finder/src/goto.rs` (two reads of the place: the plan and the correction) and
  `crates/finder/src/session.rs` (the view's target, Track's readout and its live
  pointing's error); of 055's, `goto.rs`, `crates/finder/src/tracking.rs` (`follow`,
  `target`, `target_at` and three reads of the place), `crates/finder/src/api.rs`
  (search alone), `crates/finder/src/lib.rs` (one `mod` line),
  `crates/finder/src/mcp/tools.rs` (two descriptions) and
  `crates/finder/web/playwright.config.ts` (two list entries). 052 to 055 all write
  `crates/finder/README.md` and `GLOSSARY.md`, and each a test `main.rs` file this spec
  writes; 054 and 055 also `crates/finder/web/src/api.ts` and `dist` (plan.md
  § Prerequisites).

### Session 2026-11-27 (cynical review r1, folded)

- Q: Does any scenario show that Track follows a planet? → A: The draft's did not: its
  hour fed Track pointings worked out from `Target::place`, so 015's closed loop chased
  the moving place whatever Track read, and two mutants passed (Track's rate loop, wind
  and axis frame on the fixed fields; the live pointing's error on them). US2-S4 runs
  Track with no pointing for 1,800 s and US2-S5 through the live loop with
  `POST /api/track` for 1,200 s; each bites its mutant (run: plan.md § Mutations).
- Q: Which readers outside GoTo, Track and the session read a target's place? → A: The
  imaging run's `RunTarget` and its centring (041's FR-022), the imaging solve's hint's
  last solve (032's FR-014) and 036's steering (036's FR-014), found by searching all of
  `crates/finder/src/`. FR-016 says when each reads, and US3 builds them.
- Q: What does a nudge or a centring of a planet keep? → A: FR-003's invariant: a
  target's `ra_deg` and `dec_deg` are its place at `at`; a writer of a place holds it
  with `hold` at the moment it is the place of; a writer of an offset keeps `at`. 055's
  nudge stores the place moved by a step, an offset, so it keeps `at`; holding it at
  now would drop the motion since `at`, and Venus an hour after Track's start would
  jump back 2.97′. plan.md § Prerequisites gives the scenario the re-anchor adds.
- Q: Does a live stack hold a planet? → A: No: 035 registers each sub by its imaging
  solve (`crates/finder/src/imaging/stack/service.rs:2`), on the stars, while Track and
  036's steering hold the planet at the set point; at 0.55″ a pixel a stack smears by
  the planet's motion, Saturn up to 36 px an hour, Jupiter 66, Venus 343. Owner
  decision 7.
- Q: What did the finder camera see near Saturn on the night? → A: 1 to 16 stars at
  1.5 s; the pointing went stale at 1 star; Track's GoTo ended `failed after 5
  corrections`. Owner decision 4 holds the night and the probe's narrow-field measure.

### Session 2026-11-28 (probe round 1, folded)

- Q: Is the sign of Uranus's 0.015 term right? → A: It stays as plan.md § Interfaces
  writes it. No local source prints Schlyter's terms: Astronomy Engine 2.1.19 cites
  Schlyter only for Saturn's magnitude. At the scenarios' times the turned sign is 4
  to 10 times nearer Astronomy Engine (7.5″, 21.0″ and 8.6″ against 69.2″, 86.2″ and
  69.3″), but from 2026 to 2036, every 5 days, its worst is 2.96′ against 1.45′ as
  written (run, plan.md § What was run). plan.md § Read from the diff names it, and
  owner decision 2's figures stand.

### Session 2026-11-28 (the re-anchor)

- Q: What moved on `main` between the draft and the re-anchor? → A: 052 to 058 landed
  (057 its US1 to US5), at b9a40ac0. Every `path:line` into a file they changed was
  re-read there and moved with its line, none lost. Their stories last changed files
  this spec writes, and the record names them: 055's US1 `goto.rs`; 056's US2
  `lib.rs` and `api.rs` and its US4 the console test binary's `main.rs`; 057's US1
  `tracking.rs`, its US3 `imaging/run/console.rs`, its US4 `session.rs`, `centre.rs`
  and the motion test binary's `main.rs`, and its US5 the README, `GLOSSARY.md`,
  `mcp/tools.rs` and the MCP test binary's `main.rs`; 058's US2 `imaging/mod.rs` and its
  US4 `api.ts`, `playwright.config.ts` and `dist` (057's US6 writes these three again).
  The probe's code replayed onto `main` with list and paragraph conflicts only (the
  test binaries' `mod` lines, `lib.rs`'s, `playwright.config.ts`'s entries, the
  README's tool paragraphs), each kept both ways, and `dist` rebuilt; with this
  section's additions every gate passed (nextest 1,660, Vitest 624, e2e 41 of 41).
- Q: What does a nudge or a centring of a planet keep, now that 055 and 057 have
  landed? → A: FR-003's invariant. 055's nudge stores the place held moved by a step
  (`moved`, `crates/finder/src/tracking.rs:389`), a writer of an offset: it keeps
  `at`, and US5-S3 pins it. 057's centring (`Tracker::centre`,
  `crates/finder/src/tracking.rs:398`) builds both its places from the place held
  (`crates/finder/src/tracking.rs:404`), so both keep the held place's `at`: a planet
  centred half an hour into Track would be held 84.3″ and −32.5″ from the place given
  (run, on the replay). It is a writer of places, so each is held at its moment
  (FR-017, US5).
- Q: Which moment is each of the centring's places of? → A: The solve's place at the
  imaging camera's set point, and a point tapped on the frame, are the frame's: its
  mid-exposure, `start` + `exposure_ms` / 2000, as an imaging run's centring reads a
  planet (FR-016). The session's target, the centring's other place to centre, is read
  at the centring's time now (`crates/finder/src/centre.rs:140`), as the session's view
  reads it (FR-005).
- Q: Why a fifth story? → A: Size. US2 with US2-S7 measures 55.4 % of 65,536 B at
  1.35 times its probe; with the centring as well it would be 66.5 %, over the 60 %
  line, and in US3 62 %. US5 is the centring alone, 16.1 %, after US3, which also
  writes `tracking.rs`; it may run beside US4, which writes none of its files. Probe
  round 2 moved US2-S7 into it as US5-S3 (Session 2026-11-28, probe round 2).
- Q: Is the choice of moments pinned? → A: In part: `centre.rs` names the two moments
  in a small function its unit test checks (US5-S2). No route-level test centres an
  imaging frame of a planet; US5-S1 pins what `Tracker::centre` does with the moments
  it is given, and US5-S2 which moments `moments` gives. That `centre` calls `moments`
  and gives its first to the solve's place and its second to the place to centre is
  read from the diff (plan.md § Read from the diff).

### Session 2026-11-28 (probe round 2, folded)

- Q: Why did US2-S7 move to US5? → A: Size, and one rule. US2 measured 28,920 B in
  probe round 2, 99.3 % of the 60 % line (39,321 B) at 1.35 times, and the round's
  stronger check of the nudge, a place held half an hour whose step is read before and
  after, makes its test larger; without it US2 is 27,914 B. 055's nudge keeping `at`
  and 057's centring holding each place at its moment are FR-003's one rule for the
  places Track is given, so US5 carries both: US5-S3 the nudge, US5-S1 and US5-S2 the
  centring. US5-S3 changes no code: 055's nudge keeps `at` already, and the test
  guards it now that the place held moves.

### Session 2026-11-29 (the flip)

- Q: How were the seven decisions answered? → A: Each with its recommendation, by the
  owner's "Flip 060, all recs" on 2026-11-28.
- Q: What moved on `main` between the re-anchor and the flip? → A: 057's US6 and 059's
  three stories landed, at 959c5c86. Every `path:line` into a file they changed was
  re-read there; eight moved with their lines (five into `mcp/tools.rs`, one into
  `session.rs`, two into `playwright.config.ts`), none lost. 057's US6 last changed
  `session.rs` (its aim fix, `record_exposed_pointing`, which reads no target's place);
  059's US1 the console test binary's `main.rs`, its US2 the README, `mcp/tools.rs` and
  the MCP test binary's `main.rs`, and its US3 `api.ts`, `playwright.config.ts` and
  `dist`; the record names them. Round 2's code replayed onto `main` with only `dist`
  in conflict (`main`'s kept, then rebuilt) and passed every gate there (nextest
  1,671, Vitest 632, `CI=1 npm run e2e` 44 of 44); no scenario, FR or approval changed.
- Q: Who builds US4? → A: GLM 5.3 (`glm-implementer`), not Haiku: the owner on
  2026-11-29, "Stop any further haiku development. Move it to glm 5.3 for any further
  ones to balance sol." US4 and US5 still write no file in common, so they may run
  side by side.

## Owner decisions

The owner answered all seven on 2026-11-28 ("Flip 060, all recs"), each with its
recommendation. Each keeps its options, its evidence and the review's note; the
scenarios and the record were written to the recommendations, so none changed for
them. One general rule is
behind decisions 3 and 5: **a target's place is read at the moment it is used. A
catalog object's never moves; a planet's is worked out for that moment. A place Track is
given to hold moves on with the planet from the moment it is given.** So every reader
that reads a target's place today, the session's and Track's views, search, push-to's
class and its rising and setting, GoTo's plan and correction, Track's rates,
corrections, forecasts, keyhole plan, cable wind and endings, and an imaging run's
centring, hint and steering, needs no rule of its own: no timer refreshes a planet, no
rate is added to Track, and no reader is listed for approval. Its own parts are the
places, the planets as targets and their words.

1. **Which bodies** (FR-001, FR-004). Answered (a): **the seven planets, Mercury to
   Neptune**, by name. (b) The seven and the Moon. (c) The seven and Pluto or bright
   minor planets. Evidence: the owner's words on the night (above) put the Moon last.
   The cheapest Moon is about one story: Schlyter's Moon with its perturbations, within
   5.65′ of Astronomy Engine's geocentric Moon from 2026 to 2036 (138′ without them;
   run in a script, not in Rust), and the parallax of up to about 1° from the session's
   site in its place; every reader that aims already holds the site (`Planner`,
   `Shared`, push-to, the session), so the general rule still holds. Its cost is the
   solve: the Moon's 31′ disc is two fifths of the finder camera's 77′ height and moves
   30′ to 38′ an hour, so near it GoTo's corrections and Track's live loop would have
   few or no stars to solve on, and GoTo and Track would run without solves; 052 keeps
   saturated stars, and how its detection takes a saturated disc a fifth of the frame
   wide is not measured. Pluto is about magnitude 14.5 and minor planets need a catalog
   of elements. Review: follows from the owner's words.
2. **The source of the places and its accuracy** (FR-002). Answered (a): **Paul
   Schlyter's orbital elements of date with the perturbations of Jupiter, Saturn and
   Uranus, one light-time step, written fresh**: from 2026 to 2036, every 5 days, within
   2.20′ of Astronomy Engine for Mars and 1.53′ for the others (run). (b) JPL's
   Keplerian elements for 1800 to 2050 (E. M. Standish, Table 1): 5.15′ for Saturn and
   4.21′ for Jupiter over the same days (run in a script). (c) A port of Astronomy
   Engine's truncated VSOP87 series: under an arcsecond; its planet tables, the Earth's
   among them, are 32,480 B of its 421,280 B `astronomy.js` (its lines 386 to 1022), so
   a port is about one story, but nothing here needs better than (a). (d) A crate: none
   is cached in either cargo registry here, so none can be tried without the network
   (plan.md § Constitution Check). Under (a) a planet lands at most 2.2′ from the
   frame's centre after a GoTo, well inside the imaging camera's 15′ half-height.
   Review: follows; the 2.20′ worst reproduced, and each planet's motion over an hour is
   within 0.25″ of Astronomy Engine's, so Track's hold is the loop's, not the formulae's.
3. **How Track follows a moving place** (FR-003, FR-009, FR-010). Answered (a): **the
   general rule with FR-003's invariant**: Track reads the place at the time of each
   rate, correction, forecast and ending, as it reads a fixed place now; a followed
   push's place moves on with the planet; a writer of a place holds it with `hold`, a
   writer of an offset keeps `at`. (b) Re-aim Track at the planet's place every minute:
   a step of up to 5.5″ a minute for Mercury, and a timer and its state. (c) Add the
   planet's own rate to Track's rates: a term in the rate loop and its forecasts, and
   the corrections would still need the moving place. Evidence (run, US2-S4 and US2-S5):
   with no pointing for 1,800 s, Track ended 2.6″ from Astronomy Engine's Venus then and
   87.2″ from its place at the start; through the live loop for 1,200 s, 11.0″ and
   51.5″; with Track reading the fixed fields, 92.5″ and 2.6″, and with the live
   pointing's error on them, 63.1″ and 5.2″. Review: (a) follows from the design
   and the motion check; the draft's hour was no evidence for it, E1 and E2 are.
4. **A planet's glare and the live solve** (FR-009). Answered (a) with (d) by hand:
   **nothing changes in the solve; near a planet whose field is too sparse to solve, the
   owner raises the finder camera's gain, then its exposure up to 4 s, on Setup's Gain
   and Exposure fields (`crates/finder/web/src/components/ScopeNodeSection.tsx:102`),
   and the field check measures it**. (a) Nothing changes: the finder camera solves on
   the stars around the planet, and the planet is one more bright point. (b) Remove the
   centroids within 10′ of the planet's predicted place before each solve. (c) Refuse
   the live solve near a bright planet. (d) A longer finder camera exposure, or a higher
   gain, near a bright planet. (e) A GoTo that aims at a star-rich field near the planet
   and then moves by the planet's computed offset. Evidence: the night was Track tried
   and failing for want of solves: near Saturn the finder camera had 1 to 16 stars at
   1.5 s, the pointing went stale at 1 star, and Track's GoTo solved after each of its
   five corrections, never within 60″, and ended `failed after 5 corrections`
   (`crates/finder/src/goto.rs:1114` to `1129`); with 052 keeping saturated points,
   Saturn can be one point against one star, and Jupiter's four moons, magnitude 5 to 6
   within about 10′, four more. On the simulator's wide finder camera (12° across, 20
   frames), a point 20 times the brightest star's at three places moved 2 of 60 solves
   by 14″ and 16″ and lost none (run). On a field like the rig's (1280 × 960 px, 1.72°
   by 1.29°, the narrow Tycho database's catalog stars as noise-free centroids, twelve
   pointings within 10′ of each place; run, plan.md § What was run), the night's
   Pleiades (24 to 70 stars at 1.5 s) and M42 (36 to 39 at 1 s) come at a limit near
   magnitude 9.0 (43 to 47 and 30 to 41), and there Saturn's field has 1 or 2 stars and
   Jupiter's 1: no solve, planet or not. The planet's point is not what stops the solve;
   the field's few stars are. Across 240 fields along the ecliptic at three limits, a
   point brighter than every star lost none of 461 solves with 10 stars or more, nor did
   Jupiter and its moons; at 8 or 9 stars one point lost none of 56 and the five points
   21; at 6 or 7 one point lost all 20; cutting the stars within 10′ of the place
   instead lost 3 of the 76. For (d), Saturn's field solves 12 of 12 at four times the
   night's light (8 to 13 stars) and 4 of 12 at about three times, 2 of them lost to the
   point; Jupiter's 12 of 12 at about three times (10 to 14 stars). Today's Track at one
   live frame every 6 s, on M66 as on Venus, followed a push nobody made, 38.6 s in, and
   held a place 517″ away, against 11.6″ at one frame every 4 s (not diagnosed), and the
   live guidance goes stale after 5 s (`crates/finder/src/pushto.rs:184`): so a longer
   exposure stops at about 4 s and the rest is gain. For (e), the richest field within
   2° of each planet solves 11 and 12 of 12 at the night's light, but Track holds the
   planet, whose own field has 1 or 2 stars: it helps a GoTo, not Track. (b) and (c) add
   no stars. Read, not run: a real planet's glare and spikes, a real gain's noise and
   the moons' places. The field check logs stars per solve and solves lost near the
   planet at the night's settings and with the gain raised (plan.md § Outside the
   factory). Review: (a) rested on the simulator alone and the night says otherwise; the
   narrow field says the night lacked stars, which only (d) gives, and (b) is the next
   step if the field check loses solves at 6 to 9 stars.
5. **What is shown** (FR-003, FR-005, FR-006, FR-014). Answered (a): **the name as
   the id (`Saturn`), kind and code `Planet`, family `planet` with a symbol of its own,
   the place and constellation at the read's time, no magnitude and no size; search
   lists first the planets whose name the query begins**. (b) Also a magnitude, a phase
   and a disc size: three more formulae that nothing reads. (c) A list of the seven in
   the target sheet before anything is typed: a new block on the page. Evidence (run):
   the probe's page, by day and by night (red only), at a phone's width. Review:
   follows; `m` now lists Mercury and Mars before every Messier object.
6. **MCP** (FR-011). Answered (a): **no new tool**: `set_target` and `set_session`
   take a planet's name as the routes do, `search_targets` lists planets first, and two
   descriptions say so. (b) A `planets` tool listing the seven with their places and
   classes. (c) No change at all, the descriptions included. Evidence (run): MCP's
   tools pass the routes' answers through unchanged (016), so (a) needs only words.
   Review: follows; US4-S1 bites both of its mutants.
7. **A live stack of a planet** (FR-012). Answered (a): **say so only**: the README
   and the field check say that a live stack registers on the stars, so a planet smears
   across it by its own motion, and single frames hold it. (b) Refuse a live stack, and
   an imaging run's stack, while the target is a planet: one more refusal in 035's and
   037's paths, and it would also refuse a short stack of a slow planet. (c) Register a
   planet's stack on the planet itself: a registration of its own, a spec of its own.
   Evidence (read): at the imaging camera's 0.55″ a pixel, a stack smears by Saturn's
   motion up to 36 px an hour (3 px in five minutes), Jupiter's 66 (5.5), Venus's 343
   (29); Saturn's disc is about 35 px across. Review: nothing said so.

## Owner approvals

Flipping this spec to `ready` approves the answer to every owner decision above, and the
following. Each is named in the FR that makes it. No existing test, golden, fixture or CI
file changes.

1. **New public API in `crates/finder`'s library** (FR-001 to FR-003, FR-016): the
   module `finder::planets` with `Body` (`ALL`, `name`, `named`, `place`);
   `Target::body`, `Target::at` (the field), `Target::place`, `Target::at` (the method)
   and `Target::hold`; `targets::planets`; `Family::Planet`; `Tracker::target_at`; and
   `Steered::target_at`, a provided method that answers `target()`.
2. **Two changed public types and one changed signature** (FR-005, FR-006, FR-017):
   `SessionView::target` becomes `Option<Target>` (from `Option<&'static Target>`) and
   `SearchResult::object` becomes `Target` (from `&'static Target`), each a planet at
   the read's time; `Tracker::centre` takes each of its two places as `(ra_deg,
   dec_deg, at)`, the console time it is the place of (from `(ra_deg, dec_deg)`). Every
   existing test builds unchanged; the one caller that copied the target,
   `GoTo::target`, drops its `.cloned()` (plan.md § Shapes that existing tests pin), and
   `Tracker::centre`'s one caller, `centre::centre`, gives the moments; no existing
   test calls it.
3. **A target's JSON** (FR-003): a planet's carries `"body"`; a catalog object's is
   unchanged, with no `"body"` key.
4. **The glossary** (FR-013): **Planet** is added; **Target** and **Followed push** name
   it.
5. **`crates/finder`'s README: a section and an MCP paragraph** (FR-012).
6. **Two MCP tool descriptions** (FR-011): `set_target`'s and `search_targets`'s.
7. **Two list entries in `crates/finder/web/playwright.config.ts`** (FR-015):
   `"**/planets.spec.ts"` in the default project's `testIgnore` and in the simulate
   project's `testMatch`, each after `"**/tools-focus.spec.ts"`
   (`crates/finder/web/playwright.config.ts:47`,
   `crates/finder/web/playwright.config.ts:71`).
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
- 032's FR-014, which reads in part: "the centre of the last imaging frame solved since
  the console started, while the session's target is what it was when that frame was
  solved (`last_solve`)". The target is the same while its id is; a planet's moving
  place does not change it (FR-016).
- 036's FR-014, which reads in part: "`Steering::accepted` SHALL, for a sub whose
  mid-exposure falls in an exposure it remembers, whose tracker still exists and has a
  target, hand that tracker the tracking error at the sub's mid-exposure from the set
  point". The place the tracker keeps is read at that mid-exposure too (FR-016).
- 041's FR-022, which reads in part: "Solved, it SHALL answer the separation of the
  solve's centre from the target in arcseconds". The target's place is read at the
  imaging frame's mid-exposure (FR-016).
- The glossary's **Target** (`GLOSSARY.md:9`), which reads: "The one object the observer
  has chosen to go to next.", and **Followed push** (`GLOSSARY.md:99`), which reads:
  "after which Track holds the place the telescope was left at". FR-013 gives their new
  words.

No other spec's FR changes. 012's FR-004 (the catalog) stands: a planet is not in it.
The Sun guard and its 15° stand as written; a planet near the Sun is under it as any
target is (US3-S1).

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every Rust scenario runs in
  `cargo nextest run --workspace --all-targets --all-features --locked`, the `test`
  gate's first command, each test in its own process. The page's Vitest scenarios run in
  `npm test`, and the browser scenario in `CI=1 npm run e2e`, later commands of the same
  gate, in `crates/finder/web`.
- **The times.** START is 1,768,528,800 (2026-01-16 02:00 UT, the simulator's and the
  rigs' start); VENUS_HOUR is 1,855,476,000 (2028-10-18 10:00 UT, when Venus climbs
  from 20° to 31° at the simulator's site with the Sun below −3°); MERCURY_DUSK is
  1,790,290,800 (2026-09-24 23:00 UT, when Mercury is 6.1° up at the simulator's site and
  20.4° from the Sun); LATER is 1,900,000,000. Console times are Unix seconds.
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

  And, to more places: Saturn at START + 86,400 s (358.06172, −3.24860), 290.24″ from
  its place at START; Venus at VENUS_HOUR (169.94273, 5.63197), at VENUS_HOUR + 1200 s
  (169.958344, 5.625956) and at VENUS_HOUR + 1800 s (169.966152, 5.622949); Venus's
  motion from VENUS_HOUR to VENUS_HOUR + 1800 s, +0.023424° in right ascension and
  −0.009020° in declination. A few seconds either side of each time change these by
  under 0.3″.
- **Meeus 33.a** is Venus on 1992 December 20 at 0h TD (JD 2448976.5, console time
  (2448976.5 − 2440587.5) × 86,400 s): apparent right ascension 316.172725° and
  declination −18.888011° of date (Meeus, *Astronomical Algorithms*, example 33.a).
- **A planet's entry** is its target in `targets::planets()`.
- **The console rig** is `AppState::shared` over the vendored tetra3 database, loaded as
  `crates/finder/tests/console/pushto.rs:19` loads it, with `Samples::default()` and
  `with_clock` of `FixedClock(START)`, served by `finder::router`; a request's `Host`
  header is localhost.
- **The GoTo rig** is `crate::support::goto::Rig::new(t, alt, az, true)`, the motion
  tests' GoTo rig with its simulator and console from time t, its mount at (alt, az).
  **The tracker rig** is `crate::support::tracker::Rig::new(t, target,
  Session::default())`, Track tracking `target` from time t on the simulated mount.
- **The eyepiece's error from a place** (α, δ) at a moment t is
  `tracker::error(tracker::equatorial(d.alt, d.az, t), tracker::equatorial(h + R, A, t))`,
  where d is `rig.mount.true_direction()`, (h, A) is `simulator::sky::horizontal` of the
  place's unit vector for the simulator's site at t, and R is Saemundsson's refraction,
  1.02/tan(h + 10.3/(h + 5.11)) arcminutes; its size is the hypotenuse of its two parts.
- **The imaging rig** is a simulator at the simulator's site from VENUS_HOUR + 3600 s,
  its mount connected and pushed to 30° up and azimuth 120°, its node's frames every
  500 ms, and `AppState::shared` with a session holding the node, the site and the
  target `Venus`, the simulator's clock, the live solver `crate::support::goto::Stars`,
  imaging under the test's `Scratch` folder and the simulated imaging solver, as
  `crates/finder/tests/motion/imaging_run_centring.rs:36` builds its rig; it is ready
  once the session has a pointing and the imaging part is `ready`. **Taken and solved**
  is one imaging frame through `imaging::run::console::camera`'s `hold` and `take`, then
  `console::solver`'s `solve` with the `RunTarget` the scenario gives, and the camera's
  `release`.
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
- **Oracles.** Astronomy Engine's places, motions and altitude searches and Meeus's
  example, written as literals; the simulator's own geometric eyepiece, horizon
  transform and imaging solve; 036's `tracking_error`; the pinned OpenNGC extract's ids
  and names; the IAU constellation of a place; the words of these scenarios; and the
  bounds they write. No expected place comes from the code under test except where a
  scenario compares a reader with `Target::place`, which US1-S1 holds to the reference.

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
   ascension in [0°, 360°) and is within 150″ of its reference place, that Mercury's
   place at START is within 20″ of Astronomy Engine's, and that Venus's at Meeus
   33.a's time is within 150″ of 316.172725°, −18.888011°.
2. **Given** `targets::planets()` and `Body::named`, **When** a committed test reads the
   seven entries and serializes Saturn's and `targets::find("M42")`'s, and calls
   `Body::named` with `saturn`, ` SATURN `, `Saturn`, `Moon`, `Sun`, `Pluto` and the
   empty string, **Then** it asserts that the ids are Mercury, Venus, Mars, Jupiter,
   Saturn, Uranus and Neptune in that order, each with `body` the planet of `Body::ALL`
   in the same place, `code` and `kind` `Planet`, `family` `Family::Planet`, no common
   name, and `messier`, `mag`, `major_arcmin`, `minor_arcmin` and `pa_deg` none; that
   Saturn's JSON has `"body":"saturn"` and `"family":"planet"` and no `"at"` key, and
   M42's no `"body"` key; that `Body::named` answers Saturn for the first three and
   none for the last four; and that each entry's `ra_deg` is in [0°, 360°).
3. **Given** Saturn's entry and M42, **When** a committed test reads Saturn's `place` at
   START and at START + 86,400 s, `at(START)` of it and that target's `place(START)`,
   and M42's `place` and `at` at START and at START + 86,400 s, **Then** it asserts that
   Saturn's places at START and a day on are each within 15″ of Astronomy Engine's and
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

### User Story 2 - A planet is a target: the session, guidance, GoTo and Track (Priority: P1)

As the owner, I need to choose a planet by its name, see where it is and whether it is
pointable, GoTo it, and have Track hold it as it moves, as I do a catalog object.

**Why this priority**: This is the feature; it needs US1's places.

**Independent Test**: `crates/finder/tests/console/planet_targets.rs` and
`crates/finder/tests/motion/planets.rs`, new. The `test` gate's nextest command runs
them; during development,
`cargo nextest run -p finder --locked --test console -E 'test(planet_targets)'` and
`cargo nextest run -p finder --locked --test motion -E 'test(planets::)'`.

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
2. **Given** the console rig and a `Session::default()`, **When** a committed test sends
   `PUT /api/session` with the site, `min_alt_deg` 15 and the target `Saturn`, and edits
   the session to the site, `min_alt_deg` 15 and the target `Mercury` at MERCURY_DUSK
   and reads its `snapshot(MERCURY_DUSK).guidance`, **Then** it asserts that each
   guidance's `class` is `too_low`, that Saturn's `rise` is within 120 s of
   1,768,581,557.3 and Mercury's within 120 s of 1,790,345,066.7, the times Astronomy
   Engine's `SearchAltitude` gives for each one's next rising to 15° at the site after
   its read, and that each has `rise` < `transit` < `set`.
3. **Given** the GoTo rig at START at 50° up and azimuth 120°, its second sync taken
   (`rig.second()`), **When** a committed test sets the target `Jupiter`, posts
   `/api/goto` and waits for its last progress with a minimum altitude of 15°, then
   starts a GoTo with `GoTo::start_target` on Jupiter's entry from `targets::planets()`
   and waits for its last progress, **Then** it asserts that the first GoTo's last
   progress has `state` `done` and `error_arcsec` under 60, and that the simulator's
   eyepiece (`rig.sim.telescope().eyepiece`) is then within 60″ of Jupiter's entry's
   `place` at the rig's time and within 210″ of Astronomy Engine's Jupiter at START;
   and that the second ends `done` with the eyepiece within 210″ of Astronomy Engine's
   Jupiter at START, and the session's `guidance.separation_deg` is under 0.05°.
4. **Given** the tracker rig at VENUS_HOUR tracking Venus's entry at VENUS_HOUR, the
   simulated mount with no rate error, **When** a committed test lets Track run for
   1,800 s of paused time with no pointing given, **Then** it asserts that Track's state
   is `tracking`, and that the eyepiece's error from Astronomy Engine's Venus at
   VENUS_HOUR + 1800 s is under 30″ and from Astronomy Engine's Venus at VENUS_HOUR over
   60″.
5. **Given** the GoTo rig at VENUS_HOUR at 20.4° up and azimuth 100.3°, the simulator's
   eyepiece put on Venus's entry's place then and the first sync taken (`rig.sync()`),
   **When** a committed test sets the target `Venus`, sends `POST /api/track` with
   `{"on":true}` (Track first runs a GoTo there), sets the node's frame interval to 2 s
   (`rig.controls`) and lets the live loop run until VENUS_HOUR + 1200 s of paused
   time, **Then** it asserts that the answer is 200, that the session's `track.state`
   is then `tracking`, that the eyepiece (`rig.sim.telescope().eyepiece`, as in US2-S3)
   is under 30″ from Astronomy Engine's Venus at VENUS_HOUR + 1200 s and over 30″ from
   Astronomy Engine's Venus at VENUS_HOUR, and that the session's `track.target` is
   within 30″ of Astronomy Engine's Venus at VENUS_HOUR + 1200 s.
6. **Given** the tracker rig at VENUS_HOUR tracking Venus's entry at VENUS_HOUR, 5 s on,
   **When** a committed test calls `Tracker::follow` with that target's `ra_deg` + 0.1°
   and `dec_deg` − 0.05° and reads `Tracker::target` at once and 1800 s of paused time
   later, **Then** it asserts that the first equals the place followed within 10⁻⁹°,
   and that the second is moved from it by Astronomy Engine's Venus motion in that half
   hour, +0.023424° and −0.009020°, each within 1″.

### User Story 3 - Search lists the planets, and an imaging run reads a planet at its moment (Priority: P2)

As the owner, I need search to offer a planet when I type its name, and an imaging run
on a planet to centre, hint and steer from where the planet stood when each frame was
taken.

**Why this priority**: After US2 a planet is chosen by its name and GoTo and Track aim
right; this story adds it to search and keeps an imaging run on it from being off by
the planet's motion since the run began.

**Independent Test**: `crates/finder/tests/console/planet_search.rs` and
`crates/finder/tests/motion/planet_readers.rs`, new. The `test` gate's nextest command
runs them; during development,
`cargo nextest run -p finder --locked --test console -E 'test(planet_search)'` and
`cargo nextest run -p finder --locked --test motion -E 'test(planet_readers)'`.

**Acceptance Scenarios**:

1. **Given** the console rig with the site, **When** a committed test sends `GET
   /api/targets` with `q` `sat`, `SATURN`, `jupiter`, `nep` and `Saturn Nebula`, and
   with `q` `m` and `limit` 2, and reads the first result's `class` and `kind` for
   `jupiter`, `saturn` and `mars` and its `ra_deg` and `dec_deg` for `jupiter`, **Then**
   it asserts that the ids are exactly [Saturn, NGC 7009], [Saturn, NGC 7009], [Jupiter,
   NGC 3242], [Neptune], [NGC 7009] and [Mercury, Mars]; and that the classes are
   `pointable` for Jupiter (51.6° up at START, Astronomy Engine), `too_low` for Saturn
   (11.5° up, under the default minimum altitude of 15°) and `sun_guard` for Mars (about
   2° from the Sun), each of `kind` `Planet`; and that `jupiter`'s first result has
   `ra_deg` and `dec_deg` within 150″ of 110.5762, 22.3651, Astronomy Engine's Jupiter
   at START.
2. **Given** the imaging rig, ready, with the simulator's eyepiece put on Venus's
   entry's place then, **When** a committed test at once takes and solves one frame
   with the `RunTarget` `{id: "Venus", name: "Venus", ra_deg: 169.94273, dec_deg:
   5.63197}`, Venus's place an hour before, and reads the imaging view's frame and
   solve, **Then** it asserts that the answer's `offset_arcsec` is within 1″ of the
   separation of the solve's centre from Venus's entry's `place` at the frame's
   mid-exposure (`start` + `exposure_ms` / 2000), that it is under 60″, and that the
   solve's centre is over 120″ from the `RunTarget`'s place.
3. **Given** the imaging rig, ready, **When** a committed test takes and solves one
   frame with the same `RunTarget`, stops the simulator's frames
   (`rig.sim.stop_frames()`), waits 120 s of paused time and takes and solves another,
   **Then** it asserts that the first solve's hint has the source `pointing`, and that
   the second's has the source `last_solve` and the first solve's centre as its place.
4. **Given** a `Steering::new` over `FixedClock(VENUS_HOUR + 600)` whose source is a
   tracker of the test's own, whose `target` answers Astronomy Engine's Venus at
   VENUS_HOUR and whose `target_at(t)` keeps t and answers that place moved 0.1″ east
   for each second from VENUS_HOUR, and the tracker rig at VENUS_HOUR tracking Venus's
   entry then, **When** a committed test calls `before_exposure` with a 5 s ask on a
   1236 × 822 sensor, then `accepted` with a 5 s frame from VENUS_HOUR + 600 and a solve
   `ImagingSolve::from_cd` 0.002° of right ascension east and 0.001° south of the
   tracker's place at the frame's mid-exposure (scale −1.5 × 10⁻⁴° a pixel on each
   axis), and reads, 5 s after the tracker rig's start, its tracker's
   `Steered::target_at(VENUS_HOUR + 1800)` and `Tracker::target`, **Then** it asserts
   that `target_at` was asked once, at VENUS_HOUR + 602.5; that the steering view's
   last error equals
   `tracking_error(&solve, (618, 411), that place, VENUS_HOUR + 602.5)` within 0.001″
   east and north; and that Track's `target_at` is under 30″ from Astronomy Engine's
   Venus at VENUS_HOUR + 1800 s while its `target` is over 60″ from it.

### User Story 4 - MCP, the README, the glossary and the page carry the planets (Priority: P2)

As the owner, I need an MCP client to choose a planet as the page does, the README and
the glossary to say what a planet target is, and the page to show a planet as a planet,
by day and by night.

**Why this priority**: The console works without it; it makes planets reachable and
plain.

**Independent Test**: `crates/finder/tests/mcp/planets.rs`,
`crates/finder/web/src/components/PlanetTarget.test.tsx` and
`crates/finder/web/e2e/planets.spec.ts`, new. The `test` gate runs them; during
development, `cargo nextest run -p finder --locked --test mcp -E 'test(planets)'`,
`npm test -- PlanetTarget` and the simulate project's browser test of
`e2e/planets.spec.ts` through `npm run e2e -- --project=simulate e2e/planets.spec.ts`
in `crates/finder/web`.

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
   each of FR-012's six sentences quoted there, and that the glossary holds
   `**Planet**:` and on the next line FR-013's words; **Target**'s new words; and
   **Followed push**'s new sentence, as FR-013 writes them.
3. **Given** the page rig with the target sheet open over a session with no target,
   answering `/api/targets?` with Jupiter's answer and the class `pointable`, and the
   session's `PUT` with Jupiter's answer, **When** a committed test reads the sheet's
   hint, types `jup` in the searchbox `Search catalog` and clicks the first button of
   the list `Matching targets`, **Then** it asserts that the hint reads exactly
   `Search by name, NGC, IC or Messier number, or a planet's name.`, that the first
   button's text holds `Jupiter` and `Planet · Pointable` and that it holds an
   `svg.icon-planet` with a `circle` of `r` 4.4 and a `path` whose `d` is exactly
   `M-8 2.4L8 -2.4`, and that the `PUT`'s body is exactly `{"target":"Jupiter"}`.
4. **Given** the page rig with the chart of the page's `ORION2` fixture and a session
   whose target is Jupiter's answer, placed on the frame at M78's mark, **When** a
   committed test renders the chart, **Then** it asserts that the element
   `[data-target="Jupiter"]` has the class `object-planet`, that its `.target-symbol`
   holds a `circle` and a `path`, and that its text holds `Jupiter`.
5. **Given** the page rig, **When** a committed test renders `FamilyIcon` with the
   family `planet`, **Then** it asserts that its shape's `stroke` is `currentColor` and
   its `fill` is `none`, and that its `path`'s `d` is exactly `M-8 2.4L8 -2.4`.
6. **Given** the simulated console at a phone's width (412 × 915, scale 2) with the site
   40° N 75° W sent and night mode off, **When** a committed browser test opens the
   page, chooses `Choose target`, types `jup` in the dialog `Choose a target`'s
   searchbox `Search catalog`, clicks the first button of `Matching targets`, takes a
   full-page screenshot, turns on the switch `Night mode: red and black` and takes
   another, and at the end puts back the site and target it found, **Then** it asserts
   that the first button holds `Jupiter` and `Planet · Pointable` and a visible
   `svg.icon-planet` whose `path`'s `d` is exactly `M-8 2.4L8 -2.4`; that the dialog
   closes and the region named from `Target Jupiter` is visible; that
   `GET /api/session` reads the target `id` `Jupiter` and `body` `jupiter`; that the
   page is at most 412 px wide; that the first screenshot has more than 10,000 off-red
   pixels; that the page's theme is `night`; and that the second has none.

### User Story 5 - The places Track is given hold their moments (Priority: P2)

As the owner, when I nudge Track on a planet with 055's arrows or centre it on the
imaging camera with 057's centring, I need Track to go on holding the planet from where
it stood at the moment of each place: the nudge keeps the moment of the place it moves,
and the centring holds each place at its own moment, not at the moment Track took it.

**Why this priority**: 057's centring sets the place Track holds from both places it is
given, each stamped with the moment Track took the target, so a planet centred half an
hour into Track would be held 84.3″ and −32.5″ from the place given; 055's nudge keeps
`at` today, and a nudge that dropped it would drop the planet's motion since then. It
needs US2's `hold` and Track's moving place, and US3's `Tracker::target_at`.

**Independent Test**: `crates/finder/tests/motion/planet_centring.rs`, new, for the
centring and the nudge (US5-S1, US5-S3), and a unit test in `crates/finder/src/centre.rs`
(US5-S2). The `test` gate's nextest command runs them; during development,
`cargo nextest run -p finder --locked --test motion -E 'test(planet_centring::)'` and
`cargo nextest run -p finder --locked --lib -E 'test(centre::)'`.

**Acceptance Scenarios**:

1. **Given** the tracker rig at VENUS_HOUR tracking Venus's entry as it stood at
   VENUS_HOUR − 1,800 s (its `at` half an hour old, as after half an hour of Track;
   Venus is under the rig's 15° then, so the rig starts at VENUS_HOUR), 5 s on, **When**
   a committed test calls `Tracker::centre` with the rig's model (`rig.model`) from
   Venus's entry's `place` at VENUS_HOUR − 60 s with 0.01° added to its right
   ascension, held at VENUS_HOUR − 60 s, to Venus's entry's `place` at VENUS_HOUR, held
   at VENUS_HOUR, and reads `Tracker::target_at(VENUS_HOUR)` once the step is made
   (`Tracker::stepping` false) and `Tracker::target_at(VENUS_HOUR + 1800)` 1,800 s of
   paused time later, **Then** it asserts that the first is the place given within 1″
   in each coordinate, and that the telescope moved by the place given less the place
   it was given from, −0.01° of right ascension, within 5″ east and north (the
   eyepiece's place, `tracker::equatorial` of `rig.mount.true_direction()`, once the
   step is made, from it before the call, by `tracker::error`), and that the second is
   moved from the first by Astronomy Engine's Venus motion in that half hour,
   +0.023424° and −0.009020°, each within 1″.
2. **Given** an imaging frame that started at console time 1,000 s and exposed
   4,000 ms, centred at 1,030 s, **When** a committed unit test in
   `crates/finder/src/centre.rs` asks its `moments` for a centring of the session's
   target and for a centring of a tapped point, **Then** it asserts (1,002, 1,030) for
   the target and (1,002, 1,002) for the point: the solve's place at the frame's
   mid-exposure, the target at the centring's time, a tapped point at the frame's
   mid-exposure.
3. **Given** the tracker rig at VENUS_HOUR tracking Venus's entry as it stood at
   VENUS_HOUR − 1,800 s, 5 s on, **When** a committed test reads `Tracker::target`,
   nudges Track 60″ up with 055's `Tracker::nudge` and the rig's model (`rig.model`),
   and reads `Tracker::target` once the step is made, **Then** it asserts that the
   second is 60″ from the first within 1″.

### Edge Cases

- **A name that is not a planet's.** `Moon`, `Sun`, `Pluto` and any other name the
  catalog does not hold answer 404 `unknown target "…"` as today (US2-S1); over MCP the
  same words as a tool error (US4-S1). A planet's name is matched whatever its case and
  surrounding spaces (US1-S2, US2-S1).
- **A query that names a planet and catalog objects.** The planets whose name begins
  with the query come first, outward from the Sun, then `targets::search`'s answer, all
  within `limit` (US3-S1). `Saturn Nebula` begins no planet's name and finds NGC 7009
  alone.
- **A planet near the Sun.** It is under the Sun guard as any target is (US3-S1: Mars
  at START), so neither GoTo nor Track starts toward it.
- **A planet across 0h.** Neptune and Saturn sit near 0h in 2026: every place's right
  ascension is wrapped into [0°, 360°) (US1-S1, whose places at START and LATER are
  moved on from the entries' places at J2000.0 across 0h; US1-S2, the entries' own,
  five of which `Body::place` would leave negative unwrapped).
- **A planet that turns back.** At a stationary point a planet's motion reverses; the
  general rule reads the place at each moment, so nothing changes for it.
- **Rising and setting.** A planet's rise, transit and set are worked from its places of
  date at 0h UT on the day before, the day of and the day after the read, through
  `Position::Daily`, as Meeus's chapter 15 interpolates them (US2-S2: Mercury's rise
  read at MERCURY_DUSK would be about 300 s early from its place at the read alone).
- **A followed push on a planet.** The place Track holds is the one followed, moved on
  with the planet from that moment (US2-S6). The session's push view still reports
  the place followed and when, as 038 has it; 038's 10 s check against that place sees
  a planet move under 1″ in 10 s.
- **A restart.** The session's state file keeps a planet's id, `Jupiter`, and finds it
  again by name (US2-S1).
- **The simulator draws no planet.** A planet's GoTo and Track are proven against the
  simulator's geometric eyepiece, which needs no planet in the frame (US2-S3 to US2-S5).
- **A planet in an imaging run.** The run's `RunTarget` keeps the place at the run's
  start, as its view and record show it; its centring measures each solve from the
  planet's place at that frame's mid-exposure (US3-S2), its hint keeps the last solve
  while the target's id is unchanged (US3-S3), and its steering takes the place the
  tracker keeps at each sub's mid-exposure (US3-S4).
- **A live stack of a planet.** It registers on the stars, so the planet smears across
  it by its motion (owner decision 7); single frames hold it.
- **Time.** The console's Unix seconds are read as dynamical time: the 69 s between
  them moves a planet under 7″. A place has no parallax (under 35″ for any planet), no
  aberration and no nutation, as a catalog object's place has none.
- **Specs 053, 055 and 057.** 053's second sync and GoTo frames and 055's nudge with
  Track on land before this spec. Under FR-003's invariant 055's nudge, which stores
  the place held moved by a step, keeps `at`, and 057's centring, which sets the place
  held to the place to centre, holds each of its places with `hold` at the moment that
  place is of. US5 carries both (FR-017): US5-S3 the nudge, US5-S1 and US5-S2 the
  centring, added at the re-anchor, after 055 and 057 had landed (the nudge's test was
  US2-S7 until probe round 2's fold).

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
  elements of date (plan.md § Interfaces gives the table), with the perturbations of
  Jupiter, Saturn and Uranus in heliocentric longitude and latitude, the Earth's
  position as the negative of the Sun's, one light-time step (the planet where it was
  when its light left it, at 173.1446327 AU a day), the general precession in longitude,
  3.82394 × 10⁻⁵° a day, taken back to J2000.0, and the J2000 obliquity, 23.43928°. Each
  place SHALL be within 150″ of Astronomy Engine 2.1.19's at the scenarios' times,
  Mercury's at START within 20″ and Saturn's at START and a day on within 15″, which
  the light-time step and Saturn's terms need (owner decision 2).
- **FR-003**: `targets::Target` SHALL gain `body: Option<Body>`, serialized only when
  some, and `at: f64`, never serialized. The invariant: a target's `ra_deg` and
  `dec_deg` are its place at `at`; a writer of a place holds it with `Target::hold` at
  the moment it is the place of; a writer of an offset to the place keeps `at`.
  `Target::place(&self, time) -> (f64, f64)` SHALL give a catalog object's `ra_deg` and
  `dec_deg` unchanged, and a planet's `ra_deg` and `dec_deg` moved on by the planet's
  motion from `at` to `time`: right ascension by `Body::place`'s difference taken the
  nearer way round, the sum wrapped into [0°, 360°), declination by its difference.
  `Target::at(&self, time) -> Target` SHALL give a copy, for a planet with `ra_deg` and
  `dec_deg` its place at `time`, `at` set to `time` and `constellation` the IAU
  constellation of that place; a catalog object's copy is unchanged.
  `Target::hold(&mut self, ra_deg, dec_deg, time)` SHALL set the two places and `at`.
  `targets::planets() -> &'static [Target]` SHALL hold the seven, outward from the Sun,
  each with `id` and nothing else its name, no Messier number and no common name,
  `code` and `kind` `Planet`, `family` `Family::Planet`, no axes, position angle or
  magnitude, `body` the planet, and `ra_deg`, `dec_deg`, `constellation` and `at` its
  place at J2000.0 (946,728,000 s). `catalog::Family` SHALL gain `Planet`, serialized
  `planet`, similar only to itself, plural `planets`, which no catalog object takes. A
  catalog object's JSON SHALL be unchanged (owner decisions 3 and 5).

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
- **FR-007**: Push-to SHALL class a target, and give its guidance, from `Target::at` of
  the time classed. For a planet below the horizon or too low, its rise, transit and set
  SHALL come from `ephemeris::next_times` with `Position::Daily` of its places at 0h UT
  on the day before, the day of and the day after the read, each precessed to its date
  with `sky::precess_from_j2000`, with ΔT 0 (012's FR-018, FR-019 and FR-023).
- **FR-008**: A GoTo SHALL plan to the target's `place` at each estimate of the arrival
  time, and its correction SHALL measure a solved frame's error from the target's
  `place` at that frame's time (014's FR-016).
- **FR-009**: Track SHALL read its target's `place` at the time of each use: its rates,
  their forecasts and its keyhole plan at the times they are for (`Shared::place`), its
  axis frame at the time of the error or step it turns (`Shared::axis_frame`), its cable
  wind's azimuth at the pointing's console time, its endings at the console's time now,
  the place the session's readout gives when no push is followed at the read's time,
  the live pointing's error and separation at the frame's time, and `Tracker::target`
  at the console's time now (015's FR-006 to FR-008; owner decisions 3 and 4).
- **FR-010**: `Tracker::follow` SHALL hold the place it is given with `Target::hold` at
  the console's time now, so that for a planet the place followed moves on with the
  planet from that moment; for a catalog object it is held fixed as today (038's FR-003
  and FR-004).

**Search and the imaging readers** (US3):

- **FR-006**: `GET /api/targets` SHALL answer first the planets whose name, lowercased,
  begins with the query lowercased, outward from the Sun, then `targets::search`'s
  answer as 049 has it, at most `limit` in all; each result is `Target::at` of the
  read's time with its class then (012's FR-007 and FR-023; owner approval 2).
- **FR-016**: An imaging run's centring SHALL measure each imaging solve's offset from
  the target's `place` at that imaging frame's mid-exposure, the target found again by
  `targets::find` of the `RunTarget`'s `id`, while `RunTarget`'s `ra_deg` and `dec_deg`
  stay the place at the run's start (041's FR-022); the imaging solve's hint SHALL keep
  its last solve while the session's target has the id it had when that frame was
  solved (032's FR-014); and 036's steering SHALL take the place the tracker keeps at
  each accepted sub's mid-exposure from `Steered::target_at`, a provided method that
  answers `target()`, which `Tracker` answers with `Tracker::target_at`, its target's
  `place` at that time, `None` when off (036's FR-014; owner approval 1).

**MCP and the words** (US4):

- **FR-011**: MCP's tools SHALL take a planet as the routes do, and two descriptions SHALL
  read exactly: `set_target`, `Set or clear only the observing session's target: a
  catalog id, or a planet's name such as Saturn.`; `search_targets`, `Search the target
  catalog by name or catalog id. The planets whose name the query begins come first,
  each at its place now.` No tool is added (owner decision 6).
- **FR-012**: `crates/finder/README.md` SHALL gain a section `## Planets` before
  `## Simulated night and live stream` (`crates/finder/README.md:580`), and a paragraph
  before `### MCP under WSL2: portproxy or mirrored mode`
  (`crates/finder/README.md:223`), with the words plan.md § Interfaces gives, among them
  these six: `The seven planets, Mercury to Neptune, are targets by name, in any case`;
  `The Moon, the Sun, Pluto, comets and asteroids are not` + a line break + `targets.`;
  `from Paul Schlyter's orbital elements of date`; `A push by` + a line break + `hand
  that Track follows moves on with the planet from the place followed.`; `A live stack
  registers its subs on the stars, so a planet smears across it by its` + a line break +
  `own motion`; and `A planet is a target by its name: \`set_target\` and \`set_session\`
  take \`Saturn\`` (owner decision 7).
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
  path whose `d` is `` `M${-r} ${(3 * r) / 10}L${r} ${(-3 * r) / 10}` ``, so
  `M-8 2.4L8 -2.4` at the icon's r of 8, labelled `Planet`, with the classes
  `object-planet` and `icon-planet` styled as the star's; and the target sheet's hint
  SHALL read `Search by name, NGC, IC or Messier number, or a planet's name.` (owner
  decision 5).
- **FR-015**: `crates/finder/web/e2e/planets.spec.ts` SHALL run in the simulate project
  only (owner approval 7), and `crates/finder/web/dist` SHALL be rebuilt.

**The places Track is given: 057's centring and 055's nudge** (US5):

- **FR-017**: 057's centring SHALL hold each of its two places with `Target::hold` at
  the console time it is the place of (FR-003's invariant): `Tracker::centre`
  (`crates/finder/src/tracking.rs:398`) SHALL take each place as `(ra_deg, dec_deg,
  at)` and hold it at `at` in place of the place held's own; `centre::centre`
  (`crates/finder/src/centre.rs:65`) SHALL give the solve's place at the imaging
  camera's set point, and a point tapped on the frame, the frame's mid-exposure,
  `start` + `exposure_ms` / 2000, and the session's target the centring's time now,
  naming the two in one function its unit test checks (owner approval 2). A centred
  catalog object is held as today; a centred planet moves on with the planet from the
  moment of its place. 055's nudge, a writer of an offset, SHALL keep `at`
  (`crates/finder/src/tracking.rs:389`), unchanged (US5-S3).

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
- **SC-003**: Every planet's place is within 150″ of Astronomy Engine's at three times,
  Mercury's at START within 20″, and Venus's within 150″ of Meeus's example (US1-S1),
  Saturn's within 15″ at START and a day on (US1-S3), a held place moves within 1″
  of Astronomy Engine's motion (US1-S4, US2-S6, US5-S1), and a nudge moves a place held
  half an hour by its 60″ alone, within 1″ (US5-S3).
- **SC-004**: A GoTo lands within 60″ of Jupiter's place (US2-S3); Track holds Venus
  within 30″ of Astronomy Engine's moving Venus with no pointing for 1,800 s (US2-S4)
  and through the live loop for 1,200 s (US2-S5); an imaging run's centring, hint and
  steering read a planet at the frame's moment (US3-S2 to US3-S4); the page shows a
  planet by day and by night with no off-red pixel at night (US4-S6).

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
  - setting the finder camera near a planet: a sparse field is met by Setup's gain and
    exposure by hand, and Track's following a push nobody made at one live frame every
    6 s is another spec's (owner decision 4);
  - a planet's magnitude, phase or disc size;
  - stacking a planet: a live stack registers its subs on the stars, so a planet smears
    across it by its own motion (owner decision 7);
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
  implements: [FR-004, FR-005, FR-007, FR-008, FR-009, FR-010]
US3:
  depends_on: []
  depends_on_merged: [US2]
  implements: [FR-006, FR-016]
US4:
  depends_on: []
  depends_on_merged: [US3]
  implements: [FR-011, FR-012, FR-013, FR-014, FR-015]
  persona: glm-implementer
US5:
  depends_on: []
  depends_on_merged: [US3]
  implements: [FR-017]
```

Five stories, each built from the re-anchored text alone on probe round 2 and measured
from the story before it with this fold's changes in place (plan.md § Plan traps 2): US1
the places, 22,711 B (34.7 % of 65,536 B); US2 the session, guidance, GoTo and Track,
27,914 B (42.6 %); US3 search and the imaging readers, 25,414 B (38.8 %); US4 MCP, the
README, the glossary and the page, 23,770 B (36.3 %), `dist` 1,109 B more; US5 the
places Track is given, 8,807 B (13.4 %). At the factory's worst overrun seen, 1.35
times, the largest is US2 at 37,684 B (57.5 %), each under the 60 % line (39,321 B);
with US2-S7 US2 was 39,042 B, so the fold moved it to US5. US1 to US4 merge
after the one before (`depends_on_merged`): US2 finds US1's entries and reads US1's
`place`, `at` and `hold`; US3 lists US2's entries and reads the session's owned target;
US4's tools, words and page read US3's routes, and its browser test needs them.
US5 merges after US3, whose `Tracker::target_at` it reads and whose `tracking.rs` it
writes after; it writes none of US4's files, so the two may run side by side. Plain
`depends_on` would order them without putting the earlier code in the later story's
base. A `main` between US2 and US3 chooses a planet by name and aims GoTo and
Track right; it only lacks planets in search and measures an imaging run's centring
from the place at the run's start.
