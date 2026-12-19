---
state: draft
depends_on_landed: ["015-tracking", "032-imaging-solve-and-aim-point", "036-tracking-from-subs", "037-imaging-run", "038-track-follows-a-push", "041-imaging-run-on-the-rig", "057-imaging-solve-centres-the-target", "073-faults-stop-safely-and-say-so", "074-track-holds-the-imaging-camera-centre", "077-imaging-plan-runs-the-night"]
---
<!--
Drafted 2026-12-19 by a spec session started from the plate-solver operator seat, at the owner's
ask ("Your recs. Proceed", which settled every row of the decisions doc "Your calls after the 077
grading"; this is its rows F1 and F2, each as its own story), from the field night of 2026-12-15
(its N14 and N10) and the seat's two diagnoses of them, each run on the simulator. Drafted against
`main` at 807a6c19, where 077 has landed; every `path:line` here was read there. The diagnoses ran
before 077 landed (at 1ccfea40): their cites were read again at 807a6c19, where `tracking.rs` is
unchanged and 077 added `By::Plan` and `api::halt` to the run's code far from the lines this spec
changes. Nothing was built or run for this draft: there is no probe build (the owner, 2026-12-04).
Every number in a scenario is a diagnosis's simulator measurement, except where plan.md § What was
read says it rests on reading. The owner's field rule keeps unattended imaging plans off until
both stories, 092's safety stories and the crash test have landed on the scope node's kit.
-->
# Feature Specification: Track Turns Where Its Rate Turns, and a Run Waits on a Doubted Aim

**Feature Branch**: `093-reversal-and-doubted-aim`

**Created**: 2026-12-19

**Status**: Draft

**Input**: Two faults from a field night, each diagnosed on the simulator. **N14**: on every target
that crossed due south, Track wandered 30 to 80″ off target starting 6 to 7 minutes after the
crossing. Track turns an axis's gear round where the pointing model's feed-forward rate changes
sign and ignores the rate it has learned on top (the tracking offset), so after due south it
refused every upward correction for minutes while the telescope sank below the target. **N10**:
an imaging run ended `pushed_away` before its first sub with nobody at the telescope. Its first
imaging solve was 614″ off; the relation set that aim reading aside, so the run stepped Track by
the imaging offset while the aim point in force still said the telescope was on target, and the
finder camera then read the telescope more than 5′ from Track's hold, which 038's push check reads
as a hand. This spec fixes each with the diagnosis's option A, as the owner agreed: Track turns
where its corrected rate turns (US1), and a run does not step on an aim the relation doubts (US2).

## Clarifications

### Session 2026-12-19 (the owner's calls)

- Q: Which fixes? → A: F1 (N14) and F2 (N10), each the diagnosis's option A, each its own story
  (the owner, "Your recs. Proceed").
- Q: F1's other half, zeroing the tracking offset at each reversal (the N14 diagnosis's option B)?
  → A: Not in this spec. The owner decides it after a field night on option A.
- Q: N5 (the finder camera's aim point moves with altitude, which sets N10 off), N12 and N13? →
  A: Out of scope; US2 absorbs N5's jump at about two imaging frames each time.
- Q: Builders? → A: No story carries a `persona:` line; the owner is choosing this weekend's
  builder. The five-factor tiers are in the seat's draft report.
- Q: When may an imaging plan run unattended? → A: Not before both stories, 092's safety stories
  and the crash test have landed on the kit the scope node runs (the owner's field rule; plan.md
  § Outside the factory).

### Session 2026-12-19 (the code at 807a6c19, and what the drafting session decided as plain consequences)

- **N14 in code.** The direction an axis's gear is loaded for is the sign of the feed-forward rate
  alone (`crates/finder/src/tracking.rs:1942-1946`); the reversal forecast is that rate's sign
  change (`crates/finder/src/tracking.rs:1162-1183`); and `commanded()` answers 0 whenever the
  feed-forward's sign differs from the gear's or the request opposes it
  (`crates/finder/src/tracking.rs:2245-2254`). The tracking offset enters none of them. After due
  south with +0.5 to +0.75″/s learned, the altitude axis got 0 until the falling feed-forward
  outweighed the offset: 4 to 10 minutes on the field night's three targets.
- **N10 in code.** The relation sets aside an aim reading more than 120″ from the median of three
  or more held (`crates/finder/src/imaging/relation.rs:466-487`, 032 FR-025), so the aim point
  does not move and the solve answers `aim_moved` false
  (`crates/finder/src/imaging/run/console.rs:545-548`). The run then asks its mount part to centre
  (`crates/finder/src/imaging/run.rs:1307-1323`, 057 FR-009), which steps Track by the imaging
  offset (`crates/finder/src/centre.rs:183`). The finder camera, through the old aim point, then
  reads the telescope over 5′ from the hold (`crates/finder/src/session.rs:1736`), 038's check marks
  it `moving` and then `following` (`crates/finder/src/session.rs:1748`,
  `crates/finder/src/session.rs:1778`), and the run ends `pushed_away`
  (`crates/finder/src/imaging/run/console.rs:202-212`).
- **Decided as plain consequences** (no owner call needed):
  - US2 changes only the run's own centring. The observer's Centre (`POST /api/imaging/centre` and
    MCP's `centre`) still steps when asked: a press is the observer's act.
  - The run's words do not change. While the relation doubts the aim, the run's message is
    today's idle one, `Centring <name>: <offset> from the sensor's centre, no new aim point yet.`
    (`crates/finder/src/imaging/run.rs:650`), and the imaging view already shows
    `relation.set_aside`.
  - The run learns what the relation made of a solve from two new fields of the run's `Centre`
    (`crates/finder/src/imaging/run.rs:362-371`), filled by the console's solver part from the
    imaging view's `relation`; a scripted solve answers today's behaviour.
  - The keyhole exit's direction (`crates/finder/src/tracking.rs:1349-1358`) reads the
    feed-forward alone, as today: the tracking offset is zero there (it is zeroed at the keyhole's
    entry, `crates/finder/src/tracking.rs:1290`), so the corrected rate is the feed-forward.

## Owner decisions

The owner settled F1 and F2 (option A each). The code forces two smaller calls. Each carries the
drafting session's recommendation; both are open until the flip ask.

**D1. Where a take-up ahead of a forecast reversal reads the tracking offset** (FR-001, and 015's
night test). Option A forecasts the corrected rate's sign change with the tracking offset read at
the forecast, which the rate loop re-makes once a minute (`crates/finder/src/tracking.rs:1922-1925`).
A take-up made ahead of that forecast then holds the gear turned until the corrected rate really
changes sign (`prepared`, `crates/finder/src/tracking.rs:1955-1972`), sending 0 meanwhile, which is
N14's refusal in small. Of the 189 landed motion tests the diagnosis ran under option A, one
failed: 015's night test (`crates/finder/tests/motion/tracking/night.rs:347`) read 30.009″ against
its 30″ bound, 123 s before its target's transit. Its loop asserts on the first crossing, so the
peak beyond it is not known. By reading, two things can cause it. Within about two minutes of that
target's transit its altitude rate is under 0.3″/s, and the rig's 3″ noise every 2 s swings the
tracking offset by about that much (074 FR-009 learns inside the dead zone), so the corrected
rate's sign change wanders; and a forecast up to 60 s old can take the gear up early and then hold
it turned.
- **(a) Recommended:** re-make an axis's forecast, with the tracking offset as it stands, at the
  turn that would take its gear up ahead of the forecast reversal, and take up only if the fresh
  forecast still puts the change within the take-up's time plus 1 s. This is option A's own rule
  ("where the corrected rate reverses", not where it reversed a minute ago); it costs one
  forecast per reversal. The night test is not edited: if it still misses 30″ under FR-001, the
  story stops and asks the owner with the test's full-span peak.
- **(b)** The diagnosis's patch exactly: the forecast as the once-a-minute refresh made it. The
  night test is handled as in (a).
- **(c)** Pre-approve a setup change for the night test. None was found that keeps its meaning:
  its 3″ noise and 1 % rate error are its oracle's realism (015 FR-008's design case, and the
  field night's typical 3.3″ distance), and a looser bound is refused (the owner's rule).

**D2. What ends a run whose solves give the relation no aim reading** (FR-005). Option A has the
run's idle limit count finder camera readings, not solves, so that a run with slow finder camera
frames gets the three readings the relation needs. A solve gives no reading when no finder camera
solve falls inside its exposure, the telescope moved, or its centre is off the finder camera's
frame. Counting readings alone, a run whose finder camera never solves would take imaging frames
forever.
- **(a) Recommended:** four solves in a row that give the relation no aim reading end the centring
  as the fourth idle solve does today (the same `CENTRE_IDLE`, 4): one rule, today's answer for a
  run whose solves never give readings, and today's answer when every solve gives one.
- **(b)** A separate, larger bound for solves without a reading (for example 12).
- **(c)** No bound (refused: a run that never ends while nobody is at the telescope).

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. Two approvals edit
existing tests, each keeping its check's meaning. Line cites are at 807a6c19. No golden, recorded
fixture, `scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or
`Cargo.lock` changes; no crate is added; no MCP tool changes its arguments or description; no proto
changes.

1. **The run's `Centre` gains two fields** (US2, FR-006): every literal `Centre { … }` in a landed
   test adds `aim_read: true, aim_doubted: false` after `aim_moved`, which is today's behaviour
   (every solve counts toward the idle limit; nothing is doubted). Compile only; every assertion
   stays:
   `crates/finder/tests/motion/centre_run.rs:148`,
   `crates/finder/tests/motion/imaging_run_centring.rs:145`,
   `crates/finder/tests/console/imaging_run_centring.rs:17`,
   `crates/finder/tests/console/imaging_run_script.rs:33` and
   `crates/finder/tests/console/imaging_run_script.rs:184`.
2. **The run that waits at a transit starts just after it** (US1, FR-001):
   `crates/finder/tests/motion/imaging_run.rs:477`, in
   `unsteady_transit_keeps_the_run_waiting_for_the_tracker`, changes
   `Rig::at(support::START + 3242.7 - 15.0, "M42")` to `Rig::at(support::START + 3242.7 + 15.0, "M42")`.
   Started 15 s before M42's transit, the run's Track reverses its altitude gear where FR-001 puts
   the reversal, which the tracking offset learned from the GoTo's landing moves by minutes either
   way; started 15 s after, Track's first turn already finds the altitude rate against the GoTo's
   upward approach and measures the backlash at once (the offset is 0 at a start), today and under
   FR-001 alike. The test still proves its point: a tracker unsteady at a transit keeps the run
   waiting. Both assertions stay as they are.

## Other specs' requirements this spec changes

- **015 FR-009**, which reads in part: "Before each later reversal of either axis, forecast from
  its feed-forward rate changing sign, it SHALL stop that axis and take up the measured
  backlash." With FR-001 the reversal is where the feed-forward rate plus the tracking offset
  changes sign, and the first reversal's measurement starts there too. 015 US5's scenarios stand.
- **036 FR-008 and FR-010**, which read in part: "never commanding a rate against the axis's
  direction" and "or zero where 015 sends zero in place of a rate against the axis's direction".
  Their words stay; the axis's direction is now the corrected rate's sign (FR-002).
- **037 FR-042**, which reads in part: "`finder::imaging::run` SHALL offer, before any `Runner`
  exists and unchanged by every later story: the five parts' traits with every type they
  exchange". `Centre`, which `SolveSteps::solve` answers, gains two fields (FR-006).
- **041 FR-024**, which reads in part: "When the solve moved no aim point it SHALL count no try and
  ask for no re-centre, and take and solve another imaging frame, at most four such solves in a
  row." With FR-005 the four count solves that gave the relation an aim reading, and four in a row
  that gave none also end it (D2).
- **057 FR-009 and its decision 4**, which read in part: "After a solve outside the tolerance that
  moved no aim point, while fewer than three tries are made, the run SHALL ask the mount part to
  centre" and "yes, when a solve measured no new aim point". With FR-004 the run asks only while
  the relation holds no aim reading set aside.

## What stays as it is

- Track's control law: the finder camera's proportional-integral correction, its dead zone and
  074's 10″/s cap; what the tracking offset learns, from the finder camera (074 FR-009) and the
  subs (036 FR-009), its 5 % limit, and where it is zeroed (a start, an ending, the keyhole).
- 038's push rule (FR-001 to FR-003: the 5′ threshold, the 5 s settle, the follow) and its
  `pushed_away` ending of a run; 077 FR-016 (a run's `pushed_away` ends an imaging plan with reason
  `observer`).
- 074 FR-001 and FR-002 (a measured aim point applied or held, and kept through a centring).
- 032 FR-025, the relation's rule: three or more held, a reading over 120″ set aside, the third in
  a row replacing what is held.
- 057's centring: a run whose relation does not doubt the aim steps as 057 FR-009 has it; the
  observer's Centre route and tool are unchanged.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every scenario runs under `cargo nextest run --workspace --all-targets
  --all-features --locked`; none needs hardware or a network.
- **The crossing rig** (US1): a test in the new `crates/finder/tests/motion/tracking/crossing.rs`,
  wired as `crates/finder/tests/support/tracker.rs`'s `Rig::new` wires a tracker: the simulator's
  mount (`SimMount::with_config`) behind `support::tracker::Recorded`, which records every rate
  sent; the scope node's service; the console's link; and a `Tracker`. The session's state file
  holds a backlash of 0.0044° on both axes. The pointing model is loaded with a base tilt of 2.24°
  toward azimuth 210° (`Model::load_known_terms`), and the zero points are set so that model and
  mount agree with both gears loaded on their positive flank, as `Rig::new` loads them. The site
  is the test fixture's, at 40° N. The target's altitude maximum (its due south crossing) is
  `support::tracker::turning_point(target, 1, START - 32.0 * 86_400.0, true)`, a December evening.
  Track starts 25 min before that maximum. Every 1.6 s the tracker is handed the true error plus
  Gaussian noise of 1″ per axis from a fixed seed. Four variants:
  - **the tilt gap**: the simulator's mount has a base tilt of 4.5° toward 210°, the model keeps
    2.24°;
  - **the plain mount**: both have 2.24°;
  - **finder camera only**: nothing else feeds the tracker;
  - **every sub solving**: from 60 s after the start, a loop awaits the tracker's `gap()`, waits
    2.5 s, reads the true error at that time (the sub's middle), waits 4 s more, and 2.5 s later
    hands the tracker that error plus 0.3″ east and −0.3″ north through `Tracker::steer`, with
    the middle's time.

  **The distance** is the angle between the simulator's telescope (`SimMount::true_direction`) and
  the target's apparent place, sampled every 0.5 s.
- **The centring rig** (US2): `crates/finder/tests/motion/centre.rs`'s `Rig::new(17.0)`: the
  console's own mount, imaging camera and solver parts on the simulator, scripted focus and stack,
  finder camera frames every 0.5 s.
- **A doubted aim of D″ at A°** (US2): on the centring rig, a committed test sets the aim point 60″
  from the simulator's eyepiece pixel, turns Track on, waits 30 s, makes three imaging solves 3 s
  apart (`Rig::solve`), so that the relation measures the aim point, and waits 20 s. It then turns
  Track off, waits 2 s, moves the telescope 2° up in altitude (`Simulator::push_by(0.0, 2.0)`),
  moves the simulator's eyepiece pixel D″ along A° in the finder camera's frame
  (`Simulator::set_optics`, D over `FINDER_ARCSEC_PER_PX` pixels), and waits 3 s.
- **The scripted run** (US2): a `Runner` on `Script::new().steps()` with its mount part replaced by
  one that counts its `centre` calls and answers `Ok(true)`, passing every other call to the
  script's mount part (as `crates/finder/tests/motion/centre_run.rs`'s `SteppingMount` does, without
  changing the mount's steadiness); the clock is `FixedClock(1768528800.0)`; the run starts with
  `RunRequest::default()` and `By::Page`; solves are queued with `Script::push_solve`, each with a
  tolerance of 90″ and a near distance of 450″.

### User Story 1 - Track turns an axis round where its corrected rate turns (Priority: P1)

As the observer imaging a target through due south, I want Track to turn each axis's gear round
where the rate it actually needs changes sign, the model's rate plus what it has learned, so that
the telescope stays on the target after the crossing instead of sinking below it for minutes.

**Why this priority**: N14 cost one target most of its second hour, and it happens on every
crossing; an imaging plan cannot run through due south until it is fixed.

**Independent Test**: `crates/finder/tests/motion/tracking/crossing.rs`, new, under `cargo nextest
run` (`--test motion tracking::crossing`); and owner approval 2.

**Acceptance Scenarios**:

1. **Given** the crossing rig with the tilt gap (the simulator's mount tilted 4.5° toward 210°,
   the model 2.24°) and finder camera only (no subs), once with M78 and once with NGC 2359,
   **When** a committed test tracks from 25 min before the target's altitude maximum to 30 min
   after it, **Then** every distance sampled from the altitude maximum to 30 min after it is at
   most 20″, and the tracker's state reads `tracking` at the end.
2. **Given** the crossing rig with the tilt gap (the simulator's mount tilted 4.5° toward 210°,
   the model 2.24°) and every sub solving (each sub's true error steers the tracker), once with
   M78 and once with NGC 2359, **When** a committed test tracks from 25 min before the target's
   altitude maximum to 30 min after it, **Then** every distance sampled from the altitude maximum
   to 30 min after it is at most 20″, and the tracker's state reads `tracking` at the end.
3. **Given** the crossing rig with the tilt gap (the simulator's mount tilted 4.5° toward 210°,
   the model 2.24°) and finder camera only (no subs), once with M78 and once with NGC 2359,
   **When** a committed test tracks from 25 min before the target's altitude maximum to 30 min
   after it, **Then** the first altitude rate of exactly −0.5 (degrees a second, the take-up that
   turns the altitude gear for the descent) that `Recorded` records comes more than 480 s after
   the target's altitude maximum.
4. **Given** the crossing rig with the plain mount (the simulator's mount and the model both
   tilted 2.24° toward 210°), with M78 and with NGC 2359, each once finder camera only and once
   with every sub solving, **When** a committed test tracks from 25 min before the target's
   altitude maximum to 30 min after it, **Then** every distance sampled from the altitude maximum
   to 30 min after it is at most 15″.
5. **Given** `crates/finder/README.md`, **When** a committed test reads it with every run of
   whitespace read as one space, **Then** it holds `Track turns an axis's gear round where the
   pointing model's rate for that axis plus the rate Track adds to it changes sign, not where the
   model's rate alone does`.

---

### User Story 2 - A run does not step on an aim the relation doubts (Priority: P1)

As the observer starting an imaging run and walking away, I want the run to take more imaging
frames, rather than step the telescope, while the relation has set aside an aim reading, so that
the aim point is replaced first and the run centres the usual way without its own move being read
as my hand.

**Why this priority**: N10 ended a run before its first sub with nobody at the telescope, and 077
reads `pushed_away` as the observer's act: the same false push would end a whole imaging plan.

**Independent Test**: `crates/finder/tests/motion/centre_doubt.rs`, new, under `cargo nextest
run` (`--test motion centre_doubt`); and owner approval 1.

**Acceptance Scenarios**:

1. **Given** the centring rig with a doubted aim (the relation measured the aim point, then, with
   Track off, the telescope moved 2° and the eyepiece pixel moved) of 360″ at 30°, of 614″ at 30°
   and of 900″ at 200°, each on its own rig, **When** a committed test posts `POST
   /api/imaging/run` with `{}` and reads `GET /api/session` and `GET /api/imaging` every 0.1 s
   until the run reads `stacking` or `ended`, **Then** the run reads `stacking` within 120 s of
   the post; no session read holds `track.push`; reads of `relation.set_aside` showed 1 and then
   2 before the run read `stacking`; and the session's `model.epoch` at the end is at most 1 more
   than just before the post.
2. **Given** the centring rig with a doubted aim of 614″ at 30°, **When** a committed test starts
   the run as in scenario 1 and waits 60 s after it first reads `stacking`, **Then** the run
   still reads `stacking` and the simulator's imaging camera centre (`Rig::off(m42())`) is within
   20″ of M42.
3. **Given** the centring rig with a doubted aim of 200″ at 30° (under the 5′ push threshold),
   **When** a committed test starts the run as in scenario 1 and waits 60 s after it first reads
   `stacking`, **Then** the run still reads `stacking` and the simulator's imaging camera centre
   is within 20″ of M42.
4. **Given** the centring rig with a doubted aim of 614″ at 30°, with the simulator's finder
   camera frames set to every 2 s (`Simulator::set_frame_interval`) 3 s before the post, **When**
   a committed test starts the run as in scenario 1, **Then** the run reads `stacking` within 180
   s of the post, never reads `ended`, and no session read holds `track.push`.
5. **Given** the centring rig with a doubted aim of 0″ at 30° (the telescope moved 2°, the
   eyepiece pixel not moved) and the run started as in scenario 1 and read `stacking`, **When** a
   committed test waits 15 s and then pushes the telescope 420″ down in altitude
   (`Simulator::push_by(0.0, -420.0 / 3600.0)`), **Then** within 10 s of the push the run reads
   `ended` with `ended.reason` `pushed_away`.
6. **Given** the scripted run with four solves 600″ off, none moving the aim point, each with
   `aim_read` true and `aim_doubted` true, **When** a committed test waits until the run reads
   `ended`, at most 60 s, **Then** the counting mount part's `centre` was called 0 times, the
   script's calls hold exactly four lines that start `solver.solve`, and the run's message is
   `Ended: M42 is 10.0′ from the sensor's centre and no new aim point could be measured.`
7. **Given** the scripted run with eight solves 600″ off, none moving the aim point, each with
   `aim_doubted` true and with `aim_read` false, true, false, true, false, true, false, true in
   that order, **When** a committed test waits until the run reads `ended`, at most 60 s,
   **Then** the counting mount part's `centre` was called 0 times, the script's calls hold
   exactly eight lines that start `solver.solve`, and the run's message is `Ended: M42 is 10.0′
   from the sensor's centre and no new aim point could be measured.`
8. **Given** the scripted run with four solves 600″ off, none moving the aim point, each with
   `aim_read` false and `aim_doubted` true, **When** a committed test waits until the run reads
   `ended`, at most 60 s, **Then** the counting mount part's `centre` was called 0 times, the
   script's calls hold exactly four lines that start `solver.solve`, and the run's message is
   `Ended: M42 is 10.0′ from the sensor's centre and no new aim point could be measured.`
9. **Given** the scripted run with three solves: 300″ off with `aim_doubted` true, then 300″ off
   with `aim_doubted` false, both with `aim_read` true and neither moving the aim point, then one
   0″ off, **When** a committed test waits until the run reads `stacking`, at most 60 s, **Then**
   the counting mount part's `centre` was called exactly once and the run's `centring.tries` is
   1.
10. **Given** `crates/finder/README.md`, **When** a committed test reads it with every run of
    whitespace read as one space, **Then** it holds `While the relation has an aim reading set
    aside, the run makes no step` and `four solves in a row that give the relation an aim reading
    and measure no new aim point, or four in a row that give it none`.

---

### Edge Cases

- **The corrected rate crosses zero more than once.** Near a reversal the feed-forward rate is
  small, and the tracking offset moves with what the finder camera and the subs teach it, so the
  corrected rate may change sign, and back, within a minute. FR-001 turns the gear each time: a
  take-up (about 9 ms for 0.0044° of backlash) and 2 s of settling, which ends a stack's claim
  for that time (036). The diagnosis's runs bounded the distance (US1-S1, S2), not the number of
  take-ups; plan.md § Risks and § Outside the factory say how the field night counts them.
- **Track turned on near a reversal.** A start, a Here and a restart begin with a tracking offset
  of 0, so their first turn is today's. Within the first minute the offset winds up to about the
  first error over 60 (in arcseconds a second), and FR-001 may then turn the gear where today's
  rule would refuse the correction (plan.md § Loop entries).
- **A followed push, a nudge or a centring step near a reversal.** They keep the tracking offset,
  so the next turn compares the feed-forward at the new place plus the kept offset with the gear.
- **The relation keeps a set-aside reading from an earlier run** (`relation.json`). The next run
  does not step until a reading clears or replaces it; a solve whose reading the relation holds
  clears it.
- **A doubt that clears.** A set-aside reading followed by one the relation holds (a bad solve,
  not a moved aim) clears the doubt, and the run steps as 057 has it (US2-S9).
- **A run inside an imaging plan.** The same run code: the plan's run waits as a page run does, and
  a real push still ends it `pushed_away`, which ends the plan (077 FR-016, kept).
- **No relation** (no imaging camera described) **or a frame that is not the whole sensor.** The
  solve gives no reading and nothing is doubted: four such solves end the centring as today.

## Requirements *(mandatory)*

### Functional Requirements

**Where Track turns an axis round** (US1):

- **FR-001**: Track SHALL turn an axis's gear round where that axis's corrected rate, its
  feed-forward rate plus its tracking offset as the offset stands at that turn, changes sign: at
  the once-a-second turn whose corrected rate has the other sign from the way the gear is loaded,
  or ahead of a forecast change of that sign by the take-up's time plus 1 s. The forecast SHALL add
  the axis's tracking offset, as it stands when the forecast is made, to every rate it samples. A
  take-up ahead of a forecast change SHALL be made only when a forecast made again at that turn
  still puts the change within the take-up's time plus 1 s (D1 (a); dropped under (b)). On a
  mount whose backlash on that axis is not measured, the first reversal's measurement SHALL start
  where the corrected rate changes sign. A start, a Here and a restart begin with the gear's way
  from the feed-forward alone, as today, since their tracking offset is 0. **Refs**: changes 015
  FR-009; owner decision F1 (option A); D1.
- **FR-002**: Every rate Track sends an axis, the once-a-second rate with the finder camera's
  proportional term, a sub's pulse and the rate after it, and a held step, SHALL be zero in place
  of a rate whose corrected rate (feed-forward plus tracking offset) has the other sign from the
  way the gear is loaded, or whose total is against that way; otherwise it SHALL be the corrected
  rate plus the correction. **Refs**: 036 FR-008 and FR-010's "the axis's direction"; owner
  decision F1.
- **FR-003**: `crates/finder/README.md`, after the paragraph on the dead zone, SHALL say that Track
  turns an axis's gear round where the pointing model's rate for that axis plus the rate Track
  adds to it changes sign, not where the model's rate alone does; that it takes up a measured
  backlash just before, or measures the backlash at the axis's first reversal; and that until then
  it sends no rate against the way the gear is loaded. **Refs**: US1-S5.

**A run's centring while the relation doubts the aim** (US2):

- **FR-004**: After a solve outside the tolerance that moved no aim point, the run SHALL NOT ask its
  mount part to centre while the relation holds an aim reading it set aside; it SHALL take and
  solve another imaging frame, as after an idle solve, showing today's idle words. The doubt ends
  when the relation's third set-aside reading in a row replaces what it holds (the aim point then
  moves and the run re-centres through its re-point, 041 FR-024) or when a reading it holds clears
  those set aside (the run then centres as 057 FR-009 has it). **Refs**: changes 057 FR-009 and its
  decision 4; owner decision F2 (option A).
- **FR-005**: The run's idle limit SHALL count the solves outside the tolerance that measured no
  new aim point, made no try, and gave the relation an aim reading (held or set aside): the fourth
  in a row ends the centring as 041 FR-024 has it. A solve that gave the relation no aim reading
  SHALL not count toward those four; four such solves in a row SHALL end the centring the same way
  (D2 (a)). A try resets both counts, as it resets today's. **Refs**: changes 041 FR-024; owner
  decision F2; D2.
- **FR-006**: The run's `Centre` SHALL carry `aim_read`, true when the relation took an aim reading
  from this solve's frame, and `aim_doubted`, true when the relation holds an aim reading set
  aside. The console's solver part SHALL fill them from the imaging view's `relation` after the
  solve: `aim_read` when `relation.last` names this frame with outcome `measured`, `replaced` or
  `set_aside`, and `aim_doubted` when `relation.set_aside` is more than 0; with no `relation`, both
  are false. The script's default solve SHALL answer `aim_read` true and `aim_doubted` false.
  **Refs**: changes 037 FR-042; owner approval 1.
- **FR-007**: `crates/finder/README.md`'s imaging run section SHALL say that while the relation
  has an aim reading set aside, the run makes no step and solves again until the relation replaces
  the aim point or clears the doubt, and that the run gives up after four solves in a row that give
  the relation an aim reading and measure no new aim point, or four in a row that give it none,
  in its paragraph on tries and in the `not_centred` row. **Refs**: US2-S10.

### Key Entities

- **Tracking offset**: the rate Track adds to each axis, learned from the finder camera's
  pointings or the subs' tracking errors (`track.readout.tracking_offset`, arcseconds a second).
- **Corrected rate**: an axis's feed-forward rate plus its tracking offset; FR-001 turns the gear
  where it changes sign.
- **A doubted aim**: the relation holds an aim reading it set aside (`relation.set_aside` more than
  0), so the aim point in force may be wrong.
- **An aim reading taken**: a solve whose frame the relation read, held or set aside
  (`relation.last.outcome` `measured`, `replaced` or `set_aside` for that frame).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Through due south with the model's base tilt 2.26° short, Track stays within 20″ of
  M78 and NGC 2359, finder camera only and with every sub solving, where the diagnosis measured 59
  to 79″ before (US1-S1, US1-S2), and turns the altitude gear more than 8 minutes after the
  crossing, not at the model's reversal (US1-S3).
- **SC-002**: On a mount with no tilt gap, Track stays within 15″ through due south (US1-S4).
- **SC-003**: A run whose aim the relation doubts makes no step, reads no push, and stacks within
  2 min (3 min with slow finder camera frames) within 20″ of its target (US2-S1 to US2-S4).
- **SC-004**: A real push while stacking still ends the run `pushed_away` within 10 s (US2-S5).

## Assumptions

- Option A's numbers come from simulator models: the tilt gap stands in for the field night's
  feed-forward error, whose cause is not known. The field night (plan.md § Outside the factory) is
  the evidence for or against.
- The tracking offset's 5 % limit (0.752″/s) bounds where FR-001 can differ from today: only where
  an axis's feed-forward rate is under it in size, near a reversal. Elsewhere the corrected rate
  has the feed-forward's sign and every command is today's.
- A run's solves come with finder camera solves inside their exposure at field cadence (1 s
  finder camera frames, 5 s subs), so FR-005's reading count matters only with slow finder camera
  frames; at field cadence the run waits about two imaging frames for each aim jump.
- 077 has landed; 092 and 079 are drafts that may land before or after this spec (plan.md § Where
  093 meets 092 and 079).

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003]
  concurrent_with: [US2]
US2:
  depends_on: []
  consumes: {}
  implements: [FR-004, FR-005, FR-006, FR-007]
  concurrent_with: [US1]
```

The graph opts in to Ergane 272 (D-086): both stories declare `consumes`, and neither uses the
other's code, so there is no edge. Two stories, width 2, longest chain 1; both are ready at the
start.

They share one file, `crates/finder/README.md`, in places far apart, and declare `concurrent_with`
both ways; plan.md § Refinement Record gives the later story's write `disposition: concurrent`:
US1 adds a paragraph after the dead zone's (`crates/finder/README.md:591-598`), US2 rewrites two
sentences of the imaging run's tries paragraph and its `not_centred` row
(`crates/finder/README.md:2392-2395`, `crates/finder/README.md:2409-2413`,
`crates/finder/README.md:2375`), about 1,800 lines away. US1 adds its test module to
`crates/finder/tests/motion/tracking/mod.rs` and US2 to `crates/finder/tests/motion/main.rs`; no
other file is shared, and neither adds an import the other touches. No story writes
`crates/finder/web` or its `dist`.

Builders: no story carries a `persona:` line; the owner chooses this weekend's builder.
