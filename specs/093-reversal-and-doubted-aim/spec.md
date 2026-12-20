---
state: ready
depends_on_landed: ["015-tracking", "032-imaging-solve-and-aim-point", "036-tracking-from-subs", "037-imaging-run", "038-track-follows-a-push", "041-imaging-run-on-the-rig", "057-imaging-solve-centres-the-target", "063-console-pages-share-a-frame", "073-faults-stop-safely-and-say-so", "074-track-holds-the-imaging-camera-centre", "075-focus-knows-tonights-optics", "077-imaging-plan-runs-the-night", "079-image-holds-the-imaging-plan", "092-imaging-plan-safety-and-endings"]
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
Cynical review round 1 (0 blocker, 4 major, 8 minor) folded the same day with the seat's
decisions: the anticipatory take-up and its forecast are gone, and Track turns a gear only once
the corrected rate has held the other sign for a dwell (D3, written to its recommendation, 45 s;
D1 withdrawn); the run doubts its aim only from its own set-aside reading; the crossing rig's
values are written out; owner approval 2 is dropped.
Re-anchored 2026-12-20 at c2280a09, after 091, 092 and 079 landed: the README cites from 2375 on
moved three lines, 092 is in `depends_on_landed` (its US4 and US1 last wrote two files 093
writes), and no other cited file changed where this spec reads it.
The owner's answers folded 2026-12-20 on the same commit: D2 (a) with a setting so the limit can be
loosened in the field ("i dont want to be overlystrict out in the field with no way to loosen it"),
D3 (a), approval 1 yes, and D4 (b), the setting on Settings as well as `PUT /api/session` and MCP's
`set_session`. The setting is US3, after US2; it adds owner approval 2 and decision D4, and 063,
075 and 079 to `depends_on_landed` (the last writers of the page and session files US3 writes). US3
was written after review round 1. Its own review (one reviewer, the owner's ask: 0 blocker, 1 major,
6 minor) folded the same day on the same commit: the three documents that spell out the Settings
page's order join US3 (063 FR-033, FR-013), and six smaller fixes.
Flipped to `ready` 2026-12-20 on the owner's yes, which approves owner approval 2; every story
carries `persona: sonnet-implementer` (the owner's grant for this weekend's builds).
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
where its corrected rate turns (US1), and a run does not step on an aim it doubts (US2). The run's
give-up limit, four solves in a row that bring it no nearer, becomes a setting the observer can
loosen in the field from Settings, the console's API or MCP (US3, the owner's D2 and D4).

## Clarifications

### Session 2026-12-19 (the owner's calls)

- Q: Which fixes? → A: F1 (N14) and F2 (N10), each the diagnosis's option A, each its own story
  (the owner, "Your recs. Proceed").
- Q: F1's other half, zeroing the tracking offset at each reversal (the N14 diagnosis's option B)?
  → A: Not in this spec. The owner decides it after a field night on option A.
- Q: N5 (the finder camera's aim point moves with altitude, which sets N10 off), N12 and N13? →
  A: Out of scope; US2 absorbs N5's jump at about two imaging frames each time.
- Q: Builders? → A: The owner chose Sonnet as this weekend's builder for both stories. No story
  carries a `persona:` line here; the seat adds it at the flip.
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
  - The run's words do not change. While the run doubts its aim, its message is today's idle one,
    `Centring <name>: <offset> from the sensor's centre, no new aim point yet.`
    (`crates/finder/src/imaging/run.rs:650`), and the imaging view already shows
    `relation.set_aside`.
  - The run doubts only from its own solves. Set-aside readings outlive a run in `relation.json`
    and only a held reading or setup's forget clears them, so a doubt read from the relation's
    count would keep a run with no finder camera solves from ever stepping (057's imaging-only
    centring). The run learns what the relation made of each of its solves from one new field of
    its `Centre` (`crates/finder/src/imaging/run.rs:362-371`), filled by the console's solver part
    from the imaging view's `relation.last`; a scripted solve answers today's behaviour.
  - The anticipatory take-up goes. Today Track takes a measured backlash up ahead of a forecast
    sign change (`crates/finder/src/tracking.rs:1951-1973`); under option A that forecast would
    read a tracking offset up to a minute old and could hold the gear turned the wrong way. Track
    now turns a gear at a turn whose corrected rate has held the other sign for the dwell (D3);
    the landed take-up checks test the order of the rates, not their time
    (`crates/finder/tests/support/tracker.rs:285-314`).
  - A turn that begins tracking (a start, a Here, a restart) is unchanged: its tracking offset is
    0 (`crates/finder/src/tracking.rs:381-395`, `crates/finder/src/tracking.rs:990`), and it takes
    the gear's way from the feed-forward at once (`crates/finder/src/tracking.rs:1954`), as today.
  - The keyhole exit's direction (`crates/finder/src/tracking.rs:1349-1358`) reads the
    feed-forward alone, as today: the tracking offset is zero there (it is zeroed at the keyhole's
    entry, `crates/finder/src/tracking.rs:1290`), so the corrected rate is the feed-forward.

### Session 2026-12-19 (cynical review round 1, folded with the seat's decisions)

- Q: How does option A meet the tracking offset's own swing? → A: Inside the dead zone the finder
  camera teaches the offset 0.01 of each error with no proportional term
  (`crates/finder/src/tracking.rs:896-901`), an undamped swing whose period is 2π√(Δt/0.01)
  seconds for pointings every Δt seconds: 63 s at 1 s, 79 s at 1.6 s, 89 s at 2 s. Its offset
  amplitude is about the dead zone times √(0.01/Δt): about 0.24″/s on the crossing rig, about
  0.64″/s on 015's night rig. Near due south an altitude feed-forward changes only 0.06 to 0.14″/s
  a minute, so the corrected rate stays within that swing of zero for minutes and would cross it
  several times. Every crossing would be a take-up and 2 s unsteady. D3 is the owner's call on
  that; the spec is written to its recommendation.
- Q: D1 (a re-made forecast before an anticipatory take-up)? → A: Withdrawn with the anticipatory
  take-up (the seat, on review finding 2).

### Session 2026-12-20 (the owner's answers)

- Q: D2? → A: (a), "but is this configurable? i dont want to be overlystrict out in the field
  with no way to loosen it", then "d2 add a setting": four stays the default, and the observer can
  change it (US3).
- Q: D3? → A: (a), the 45 s dwell.
- Q: Approval 1? → A: Yes.
- Q: D4, where the setting lives? → A: (b), "Setup page too": the Settings page as well as
  `PUT /api/session` and MCP's `set_session`.
- **Decided as plain consequences** (no owner call needed):
  - One setting for both of FR-005's counts, as D2 (a) has one rule: the limit replaces
    `CENTRE_IDLE` wherever FR-005 reads it.
  - It is run-only, as the dead zone is (074 FR-010): it is a field adjustment, a console restart
    restores 4, and it never reaches the state file.
  - The run reads it after every solve, through a defaulted method of its solver part
    (`SolveSteps::idle_limit`), so a change reaches a running run at its next solve and no landed
    test's part or `Centre` literal changes; the method has the precedent of 057's
    `MountSteps::centre`, whose default makes no step
    (`crates/finder/src/imaging/run.rs:402-404`).
  - The field sits in its own Settings section after Chart rotation, not between Minimum altitude
    and Chart rotation: the laptop layout test holds those two side by side in one row
    (`crates/finder/web/e2e/frame-settings.spec.ts:46-49`).
  - An imaging plan does not refuse it: during a plan only a change of target is refused
    (`crates/finder/src/api.rs:1603-1619`).

## Owner decisions

The owner settled F1 and F2 (option A each). The code forced three smaller calls, D2, D3 and then
D4 (D1 was withdrawn in the fold); the owner answered all three on 2026-12-20, and the spec is
written to the answers.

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
- **Answered (a)**, with a setting to loosen it in the field (2026-12-20): four is the default of
  the session's `centre_idle` (D4, US3).

**D3. How long the corrected rate must hold the other sign before Track turns a gear** (FR-001).
- **(a) Recommended: a dwell of 45 s.** Track turns an axis's gear round only at a turn whose
  corrected rate has had the other sign at every turn for the last 45 s. 45 s is longer than half
  the tracking offset's swing at every finder camera cadence up to one pointing each 2 s (31 s at
  1 s, 40 s at 1.6 s, 44 s at 2 s), so one swing alone never turns a gear; a real reversal does,
  once the corrected rate's mean has crossed. The cost: the axis gets 0 for at least 45 s after
  the corrected rate changes sign, as today's rule gives it before a reversal; with the
  feed-forward changing about 0.1″/s a minute, about 1.7″ of lag. Each crossing then costs one
  take-up, not several.
- **(b)** No dwell: turn at the first turn whose corrected rate has the other sign, accept the
  extra turns near a reversal (a take-up and 2 s unsteady each, which ends a stack's claim and
  drops a sub that spans it), and count them on the field night.
- **Answered (a)** (2026-12-20).

**D4. Where the observer changes the centring idle limit** (FR-008 to FR-012). The setting is the
session's `centre_idle`: a whole number from 2 to 12, 4 unless set, run-only (a restart restores
4), read by a running run at its next solve.
- **(a)** Like the dead zone: `PUT /api/session` and MCP's `set_session` only; no page code.
- **(b)** The same, and a field on the Settings page, so that it can be changed from the phone at
  the telescope (page code and its test).
- **Answered (b)** (2026-12-20, "Setup page too").

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. Two approvals edit
existing tests, keeping every check's meaning. Line cites are at c2280a09. No golden, recorded
fixture, `scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or
`Cargo.lock` changes; no crate is added; MCP's `set_session` alone changes its arguments,
description and refusal words (US3, approval 2), and no other MCP tool's arguments or description
change; no proto changes.

1. **The run's `Centre` gains one field** (US2, FR-006): every literal `Centre { … }` in a landed
   test adds `reading: Reading::Held` after `aim_moved`, which is today's behaviour (every solve
   counts toward the idle limit, and nothing is doubted), and the file's
   `finder::imaging::run::{…}` import gains `Reading`. Compile only; every assertion stays. The
   literals: `crates/finder/tests/motion/centre_run.rs:148`,
   `crates/finder/tests/motion/imaging_run_centring.rs:145`,
   `crates/finder/tests/console/imaging_run_centring.rs:17`,
   `crates/finder/tests/console/imaging_run_script.rs:33` and
   `crates/finder/tests/console/imaging_run_script.rs:184`; the imports:
   `crates/finder/tests/motion/centre_run.rs:15`,
   `crates/finder/tests/motion/imaging_run_centring.rs:9`,
   `crates/finder/tests/console/imaging_run_centring.rs:8` and
   `crates/finder/tests/console/imaging_run_script.rs:9`. Answered yes (2026-12-20).
2. **`set_session` names `centre_idle`** (US3, FR-010): `crates/finder/tests/mcp/session_rotation.rs:34`
   and `crates/finder/tests/mcp/session_tools.rs:206`. From: `set_session changes only site,
   min_alt_deg, dead_zone and target`. To: `set_session changes only site, min_alt_deg, dead_zone,
   centre_idle and target`. Why: the limit is a session value MCP sets, as 074's approval 7 named
   `dead_zone`; each test's refusal and its unchanged session stay. Approved with the flip
   (2026-12-20).

The first draft's approval 2 (the transit run's start) was dropped in the fold of review round 1,
and the number now names US3's approval. That draft approval's rig starts the mount at altitude
50° and azimuth 120° (`crates/finder/tests/motion/imaging_run.rs:52`), and the run's GoTo to
M42 near azimuth 180° takes more than 15 s at the simulator's 3.4°/s
(`crates/simulator/src/mount.rs:14`), so Track starts after transit in the landed test too, and
its first turn measures the backlash at once, today and under FR-001 alike.

## Other specs' requirements this spec changes

- **015 FR-009**, which reads in part: "Before each later reversal of either axis, forecast from
  its feed-forward rate changing sign, it SHALL stop that axis and take up the measured
  backlash." With FR-001 the reversal is where the feed-forward rate plus the tracking offset has
  held the other sign for 45 s, and the take-up and the first reversal's measurement come there,
  not ahead of a forecast. 015 US5's scenarios stand.
- **036 FR-008 and FR-010**, which read in part: "never commanding a rate against the axis's
  direction" and "or zero where 015 sends zero in place of a rate against the axis's direction".
  Their words stay; the axis's direction is now set by FR-001 and judged by FR-002.
- **037 FR-042**, which reads in part: "`finder::imaging::run` SHALL offer, before any `Runner`
  exists and unchanged by every later story: the five parts' traits with every type they
  exchange". `Centre`, which `SolveSteps::solve` answers, gains `reading` and the type `Reading`
  (FR-006); `SolveSteps` gains `idle_limit`, a method with a default, as 057 gave `MountSteps`
  `centre` (FR-009).
- **041 FR-024**, which reads in part: "When the solve moved no aim point it SHALL count no try and
  ask for no re-centre, and take and solve another imaging frame, at most four such solves in a
  row." With FR-005 the four count solves that gave the relation an aim reading, and four in a row
  that gave none also end it (D2); with FR-009 the four is the session's `centre_idle`, 4 unless
  set (D2, D4).
- **063 FR-033**, which reads in part: "Its other sections, in Setup's order (`Minimum altitude`,
  `Chart rotation`, `Scope node and camera`, `Imaging camera`, `Recording`, `MCP`)". With FR-011,
  `Centring` comes after `Chart rotation` and before `Scope node and camera`; FR-013 updates the
  documents that spell the order out.
- **074's approval 7**, whose words `set_session changes only site, min_alt_deg, dead_zone and
  target` two MCP tests hold: `set_session` also takes `centre_idle` (FR-010, approval 2).
- **057 FR-009 and its decision 4**, which read in part: "After a solve outside the tolerance that
  moved no aim point, while fewer than three tries are made, the run SHALL ask the mount part to
  centre" and "yes, when a solve measured no new aim point". With FR-004 the run asks only while
  it does not doubt its aim.

## What stays as it is

- Track's control law: the finder camera's proportional-integral correction, its dead zone and
  074's 10″/s cap; what the tracking offset learns, from the finder camera (074 FR-009) and the
  subs (036 FR-009), its 5 % limit, and where it is zeroed (a start, an ending, the keyhole).
- A start's, a Here's and a restart's first turn, and the keyhole exit (Clarifications).
- 038's push rule (FR-001 to FR-003: the 5′ threshold, the 5 s settle, the follow) and its
  `pushed_away` ending of a run; a run's `pushed_away` still ends an imaging plan (077 FR-016 as
  092 amends it).
- 074 FR-001 and FR-002 (a measured aim point applied or held, and kept through a centring).
- 032 FR-025, the relation's rule: three or more held, a reading over 120″ set aside, the third in
  a row replacing what is held.
- 057's centring: a run that does not doubt its aim steps as 057 FR-009 has it, with or without
  finder camera solves; the observer's Centre route and tool are unchanged.
- Three tries (`CENTRE_TRIES`) and every other run limit; the dead zone and every other session
  value; the session's state file, which never holds `centre_idle`; and an imaging plan's guard,
  which refuses only a change of target.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions; each scenario's Given restates the values its Then
depends on.

- **The gate commands.** Every Rust scenario runs under `cargo nextest run --workspace
  --all-targets --all-features --locked`; US3-S9 to US3-S12 run under the page's `npm --prefix
  crates/finder/web test`; none needs hardware or a network.
- **The crossing rig** (US1): a test in the new `crates/finder/tests/motion/tracking/crossing.rs`,
  wired as the N14 diagnosis wired it:
  - the session's state file is
    `{"site":null,"target":null,"min_alt_deg":15,"backlash":{"az_deg":0.0044,"alt_deg":0.0044}}`;
  - two models from the session at the start: `truth` with the mount's base tilt toward azimuth
    210° and zero points 0, and `model` with 2.24° toward 210° and zero points 0
    (`Model::load_known_terms`); at the target's apparent place (alt, az) at the start, `axis =
    truth.inverse(az, alt, [360; 2])` and `model_axis = model.inverse(az, alt, [360; 2])`;
  - the simulator's mount is `SimMount::with_config` with that base tilt toward 210°, zero points
    `axis[i] - 0.5 + 0.0044 / 2` and `backlash_deg` 0.0044, wrapped in
    `support::tracker::Recorded`, which records every rate sent; both axes are driven at 0.5°/s for
    1 s and stopped, which loads both gears on their positive flank;
  - `model` is then loaded with 2.24° toward 210° and zero points `model_axis[i] - 0.5`, and the
    `Tracker` gets it, with `Site { lat_deg: 40.0, lon_deg: -75.0 }` and a minimum altitude of
    15°, over the scope node's service (`NodeService::with_controls_and_mount`, frames stopped)
    and the console's link, as `crates/finder/tests/support/tracker.rs`'s `Rig::new` wires them;
  - the target's altitude maximum (its due south crossing) is
    `support::tracker::turning_point(target, 1, START - 32.0 * 86_400.0, true)`, a December
    evening; the clock starts 1.5 s before the start, and Track starts 25 min (1,500 s) before the
    maximum;
  - every 1.6 s the tracker is handed the true error (`support::tracker::error` of the
    telescope's and the target's apparent places) plus Gaussian noise of 1″ per axis, drawn by
    Box–Muller's cosine branch from a 64-bit linear congruential generator seeded 7 (each step
    the state times 6364136223846793005 plus 1442695040888963407, wrapping; its top 53 bits as a
    uniform).

  Four variants: **the tilt gap**, the simulator's mount tilted 4.5° toward 210° while the model
  keeps 2.24°; **the plain mount**, both 2.24°; **finder camera only**, nothing else feeds the
  tracker; **every sub solving**, a loop that from 60 s after the start awaits the tracker's
  `gap()`, waits 2.5 s, reads the true error then (the sub's middle), waits 4 s more, spawns a task
  that waits 2.5 s and hands the tracker that error plus 0.3″ east and −0.3″ north through
  `Tracker::steer` with the middle's time, and goes straight back to `gap()`. **The distance** is
  the angle between the simulator's telescope (`SimMount::true_direction`) and the target's
  apparent place, sampled every 0.5 s. **A take-up** is an altitude rate of exactly ±0.5 (degrees
  a second) that `Recorded` records.
- **The centring rig** (US2, US3): `crates/finder/tests/motion/centre.rs`'s `Rig::new(17.0)`: the
  console's own mount, imaging camera and solver parts on the simulator, scripted focus and stack,
  finder camera frames every 0.5 s.
- **A doubted aim of D″ at A°** (US2, US3): on the centring rig, a committed test sets the aim point 60″
  from the simulator's eyepiece pixel, turns Track on, waits 30 s, makes three imaging solves 3 s
  apart (`Rig::solve`), so that the relation measures the aim point, and waits 20 s. It reads the
  session's `model.epoch`, turns Track off, waits 2 s, moves the telescope 2° up in altitude
  (`Simulator::push_by(0.0, 2.0)`), moves the simulator's eyepiece pixel D″ along A° in the finder
  camera's frame (`Simulator::set_optics`, D over `FINDER_ARCSEC_PER_PX` pixels), and waits 3 s.
- **The scripted run** (US2, US3): a `Runner` on `Script::new().steps()` with its mount part replaced by
  one that counts its `centre` calls and answers `Ok(true)`, passing every other call to the
  script's mount part (as `crates/finder/tests/motion/centre_run.rs`'s `SteppingMount` does, without
  changing the mount's steadiness); the clock is `FixedClock(1768528800.0)`; the run starts with
  `RunRequest::default()` and `By::Page`; solves are queued with `Script::push_solve`, each with a
  tolerance of 90″, a near distance of 450″ and `aim_moved` false unless a scenario says
  otherwise.
- **The script's idle limit** (US3): `Script::set_idle_limit(n)`, which the scripted run's solver
  part then answers to `SolveSteps::idle_limit`; 4 until set.
- **The Settings page** (US3): `SetupPage` rendered with a session `{site: {lat_deg: 40, lon_deg:
  -75}, min_alt_deg: 15, target: null}` and a `put` mock that resolves, as
  `crates/finder/web/src/components/SetupRotation.test.tsx` renders it; with `centre_idle: 9`
  added where a scenario says so.

### User Story 1 - Track turns an axis round where its corrected rate turns (Priority: P1)

As the observer imaging a target through due south, I want Track to turn each axis's gear round
where the rate it actually needs changes sign, the model's rate plus what it has learned, so that
the telescope stays on the target after the crossing instead of sinking below it for minutes.

**Why this priority**: N14 cost one target most of its second hour, and it happens on every
crossing; an imaging plan cannot run through due south until it is fixed.

**Independent Test**: `crates/finder/tests/motion/tracking/crossing.rs`, new, under `cargo nextest
run` (`--test motion tracking::crossing`).

**Acceptance Scenarios**:

1. **Given** the crossing rig (0.0044° of play in the simulator's mount and in the session, Track
   started 25 min before the target's altitude maximum, a pointing every 1.6 s of the true error
   plus seeded 1″ Gaussian noise per axis) with the tilt gap (the simulator's mount tilted 4.5°
   toward 210°, the model 2.24°) and finder camera only (no subs), once with M78 and once with
   NGC 2359, **When** a committed test tracks to 30 min after the altitude maximum, **Then** every
   distance sampled every 0.5 s from the altitude maximum to 30 min after it is at most 20″, the
   tracker's state reads `tracking` at the end, and the test prints the number of altitude rates
   of exactly ±0.5 recorded from 10 min before the maximum to 30 min after it, which is at least 1
   and at most 3.
2. **Given** the crossing rig (0.0044° of play in the simulator's mount and in the session, Track
   started 25 min before the target's altitude maximum, a pointing every 1.6 s of the true error
   plus seeded 1″ Gaussian noise per axis) with the tilt gap (the simulator's mount tilted 4.5°
   toward 210°, the model 2.24°) and every sub solving (from 60 s after the start, each sub's true
   error steers the tracker 2.5 s after the sub), once with M78 and once with NGC 2359, **When** a
   committed test tracks to 30 min after the altitude maximum, **Then** every distance sampled
   every 0.5 s from the altitude maximum to 30 min after it is at most 20″, the tracker's state
   reads `tracking` at the end, and the test prints the number of altitude rates of exactly ±0.5
   recorded from 10 min before the maximum to 30 min after it, which is at least 1 and at most 3.
3. **Given** the crossing rig (0.0044° of play in the simulator's mount and in the session, Track
   started 25 min before the target's altitude maximum, a pointing every 1.6 s of the true error
   plus seeded 1″ Gaussian noise per axis) with the tilt gap (the simulator's mount tilted 4.5°
   toward 210°, the model 2.24°) and finder camera only (no subs), once with M78 and once with
   NGC 2359, **When** a committed test tracks to 30 min after the altitude maximum, **Then** the
   first altitude rate of exactly −0.5 (degrees a second, the take-up that turns the altitude gear
   for the descent) that `Recorded` records comes more than 400 s after the target's altitude
   maximum.
4. **Given** the crossing rig (0.0044° of play in the simulator's mount and in the session, Track
   started 25 min before the target's altitude maximum, a pointing every 1.6 s of the true error
   plus seeded 1″ Gaussian noise per axis) with the plain mount (the simulator's mount and the
   model both tilted 2.24° toward 210°), with M78 and with NGC 2359, each once finder camera only
   and once with every sub solving, **When** a committed test tracks to 30 min after the altitude
   maximum, **Then** every distance sampled every 0.5 s from the altitude maximum to 30 min after
   it is at most 15″, and the test prints the number of altitude rates of exactly ±0.5 recorded
   from 10 min before the maximum to 30 min after it, which is at least 1 and at most 3.
5. **Given** `crates/finder/README.md`, **When** a committed test reads it with every run of
   whitespace read as one space, **Then** it holds `Track turns an axis's gear round only once the
   pointing model's rate for that axis plus the rate Track adds to it has had the other sign at
   every turn for 45 s, not where the model's rate alone changes sign`.

---

### User Story 2 - A run does not step on an aim it doubts (Priority: P1)

As the observer starting an imaging run and walking away, I want the run to take more imaging
frames, rather than step the telescope, after the relation has set aside one of the run's own aim
readings, so that the aim point is replaced first and the run centres the usual way without its
own move being read as my hand.

**Why this priority**: N10 ended a run before its first sub with nobody at the telescope, and an
imaging plan reads `pushed_away` as the observer's act: the same false push would end a whole
plan.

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
   than the one read just before Track was turned off.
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
   a committed test starts the run as in scenario 1, **Then** the run reads `stacking` within
   180 s of the post, never reads `ended`, and no session read holds `track.push`.
5. **Given** the centring rig with a doubted aim of 0″ at 30° (the telescope moved 2°, the eyepiece
   pixel not moved) and the run started as in scenario 1 and read `stacking`, **When** a
   committed test waits 15 s and then pushes the telescope 420″ down in altitude
   (`Simulator::push_by(0.0, -420.0 / 3600.0)`), **Then** within 10 s of the push the run reads
   `ended` with `ended.reason` `pushed_away`.
6. **Given** the scripted run with four solves 600″ off, each with `reading` `Reading::SetAside`,
   **When** a committed test waits until the run reads `ended`, at most 60 s, **Then** the
   counting mount part's `centre` was called 0 times, the script's calls hold exactly four lines
   that start `solver.solve`, and the run's message is `Ended: M42 is 10.0′ from the sensor's
   centre and no new aim point could be measured.`
7. **Given** the scripted run with seven solves 600″ off whose `reading` is, in order,
   `Reading::SetAside`, `Reading::None`, `Reading::SetAside`, `Reading::None`, `Reading::SetAside`,
   `Reading::None`, `Reading::SetAside`, **When** a committed test waits until the run reads
   `ended`, at most 60 s, **Then** the counting mount part's `centre` was called 0 times, the
   script's calls hold exactly seven lines that start `solver.solve`, and the run's message is
   `Ended: M42 is 10.0′ from the sensor's centre and no new aim point could be measured.`
8. **Given** the scripted run with five solves 600″ off, the first with `reading`
   `Reading::SetAside` and the next four with `Reading::None`, **When** a committed test waits until
   the run reads `ended`, at most 60 s, **Then** the counting mount part's `centre` was called 0
   times, the script's calls hold exactly five lines that start `solver.solve`, and the run's
   message is `Ended: M42 is 10.0′ from the sensor's centre and no new aim point could be
   measured.`
9. **Given** the scripted run with three solves: 300″ off with `reading` `Reading::SetAside`, then
   300″ off with `Reading::Held`, then one 0″ off, **When** a committed test waits until the run
   reads `stacking`, at most 60 s, **Then** the counting mount part's `centre` was called exactly
   once and the run's `centring.tries` is 1.
10. **Given** `crates/finder/README.md`, **When** a committed test reads it with every run of
    whitespace read as one space, **Then** it holds `After the relation sets aside one of the
    run's own aim readings, the run makes no step` and `four solves in a row that give the
    relation an aim reading and measure no new aim point, or four in a row that give it none`.
11. **Given** the centring rig on which a set-aside reading is left over from before the run (the
    relation measured the aim point from three imaging solves with Track on; with Track off the
    eyepiece pixel moved 614″ at 30°; with Track on one more imaging solve, which the relation set
    aside; with Track off the eyepiece pixel moved back; Track on), then 30 s, the finder camera's
    frames stopped (`Simulator::stop_frames`), 2 s, the telescope pushed 240″ along 30° as
    `Rig::displace(Cause::Push, 240.0, 30.0)` pushes it, and 2 s, **When** a committed test reads
    the imaging view, posts `POST /api/imaging/run` with `{}` and waits until the run reads
    `stacking` or `ended`, **Then** the imaging view read before the post holds
    `relation.set_aside` 1, the run reads `stacking` with `centring.tries` 1 and
    `centring.offset_arcsec` at most 25″ and no `warnings`, and the simulator's imaging camera
    centre is within 25″ of M42.

---

### User Story 3 - The observer can loosen the run's give-up limit in the field (Priority: P2)

As the observer at the telescope with slow finder camera frames or a jumpy aim point, I want to
raise or lower how many solves in a row a run's centring waits without getting nearer, from the
Settings page on my phone, the console's API or MCP, so that I am never stuck with a limit that is
too strict for the night.

**Why this priority**: the owner asked for it with D2 ("i dont want to be overlystrict out in the
field with no way to loosen it"); US2 works at the default of 4 without it.

**Independent Test**: `crates/finder/tests/motion/centre_idle.rs`, new, under `cargo nextest run`
(`--test motion centre_idle`); `crates/finder/web/src/components/SetupCentring.test.tsx`, new,
under the page's `npm test` (US3-S9 to US3-S12); and owner approval 2.

**Acceptance Scenarios**:

1. **Given** the centring rig, **When** a committed test sends `PUT /api/session` with
   `{"centre_idle": 1, "min_alt_deg": 20}`, then with 13 in place of 1, then with 4.5, **Then**
   each answers 400 with `error` `centre_idle must be a whole number from 2 to 12`, and after each,
   `GET /api/session` holds no `centre_idle` and the `min_alt_deg` it held before the first.
2. **Given** the centring rig, **When** a committed test sends `PUT /api/session` with
   `{"centre_idle": 2}`, then `{"centre_idle": 12}`, then `{"centre_idle": 4}`, **Then** the
   answers hold `centre_idle` 2, then 12, then no `centre_idle`, and `GET /api/session` after the
   last holds no `centre_idle`.
3. **Given** the centring rig, **When** a committed test calls MCP's `set_session` with
   `{"centre_idle": 13}`, then with `{"centre_idle": 6}`, then with `{"centre_idle": 7,
   "chart_rotation_deg": 90}`, and calls `set_target` with `{"target": "M1", "centre_idle": 7}`,
   **Then** the first answers `isError` true with the text `centre_idle must be a whole number from
   2 to 12`; the second answers `structuredContent.centre_idle` 6; the third answers `isError` true
   with the text `set_session changes only site, min_alt_deg, dead_zone, centre_idle and target`;
   the fourth answers `isError` true with the text `set_target changes only target`; `GET
   /api/session` at the end holds `centre_idle` 6 and the target it held before the first call;
   and the MCP tool listing's `set_session` has `centre_idle` among its input schema's properties
   and in its description.
4. **Given** a session with a state file in the test's scratch folder
   (`finder::session::Session::with_state_file`), **When** a committed test edits it with
   `{"centre_idle": 8}`, **Then** the edit answers `centre_idle` 8, the state file holds no
   `centre_idle` key, and a session loaded again from that file reads no `centre_idle`.
5. **Given** the scripted run with the script's idle limit set to 6 and six solves 600″ off, each
   with `reading` `Reading::SetAside`, **When** a committed test waits until the run reads `ended`,
   at most 60 s, **Then** the counting mount part's `centre` was called 0 times, the script's calls
   hold exactly six lines that start `solver.solve` and no line that holds `idle_limit`, and the
   run's message is `Ended: M42 is 10.0′ from the sensor's centre and no new aim point could be
   measured.`
6. **Given** the scripted run with the script's idle limit set to 2 and three solves 600″ off, the
   first with `reading` `Reading::SetAside` and the next two with `Reading::None`, **When** a
   committed test waits until the run reads `ended`, at most 60 s, **Then** the counting mount
   part's `centre` was called 0 times, the script's calls hold exactly three lines that start
   `solver.solve`, and the run's message is `Ended: M42 is 10.0′ from the sensor's centre and no new
   aim point could be measured.`
7. **Given** the centring rig with a doubted aim of 614″ at 30° and then `PUT /api/session` with
   `{"centre_idle": 12}`, **When** a committed test posts `POST /api/imaging/run` with `{}`, reads
   `GET /api/imaging` every 0.1 s, stops the finder camera's frames (`Simulator::stop_frames`) at
   the first read whose `relation.set_aside` is 1, waits until six more imaging solves have solved
   (six new `solve.frame_id` values read with `solve.state` `solved`), and then sends `PUT
   /api/session` with `{"centre_idle": 2}`, **Then** the run read neither `stacking` nor `ended`
   before that put, and within 60 s after it the run reads `ended` with `ended.reason`
   `not_centred` and a message that ends `no new aim point could be measured.`
8. **Given** `crates/finder/README.md`, **When** a committed test reads it with every run of
   whitespace read as one space, **Then** it holds `a running run uses a new value from its next
   solve, and a restart restores 4`, `{site?, min_alt_deg?, dead_zone?, centre_idle?, target?}`,
   `` `centre_idle`: 2 to 12, run-only `` and `` The four is the session's `centre_idle`, 4 unless
   set. ``
9. **Given** the Settings page, **When** a committed test types 7 in the textbox `Centring gives up
   after` and presses `Save centring limit`, **Then** the region `Centring` follows the region
   `Chart rotation` and comes before the region `Scope node and camera`; the textbox read `4`
   before the typing; the region `Centring` shows the unit `solves`; the page shows `An imaging run gives up centring after this many solves in a
   row that bring it no nearer. Raise it if runs give up while the finder camera is slow. Allowed:
   2–12; a console restart sets it back to 4.`; `put` was called once, with `{centre_idle: 7}`; and
   the page shows `Centring limit saved.`
10. **Given** the Settings page, **When** a committed test types each of 1, 13, 4.5, `abc` and an
    empty field in turn into `Centring gives up after` and presses `Save centring limit` after
    each, **Then** after each the page shows `Centring limit must be a whole number from 2 to 12.`
    and `put` was never called; and with a `put` that rejects with an `Error` whose message is
    `centre_idle must be a whole number from 2 to 12`, typing 8 and pressing `Save centring limit`
    shows `centre_idle must be a whole number from 2 to 12` on the page.
11. **Given** the Settings page with `centre_idle: 9` in its session, and a page whose `GET
    /api/session` answers a session holding `centre_idle` 9, **When** a committed test renders the
    page and, separately, reads the session through `useSession`, **Then** the textbox `Centring
    gives up after` reads `9`, and `useSession`'s session holds `centre_idle` 9.
12. **Given** `DESIGN.md`, `.impeccable/design.json` and `docs/console-tour.md`, **When** a
    committed page test reads each from the repository root (`readWebFile("../../../…")`) with
    every run of whitespace read as one space, **Then** `DESIGN.md` holds `chart rotation and the
    imaging run's centring limit from 2 to 12 solves, followed by Scope node and camera` and still
    holds `` The `/settings` page edits `` and `Below minimum altitude and chart rotation on
    Settings`; the description of `.impeccable/design.json`'s `Settings Page` entry holds `Chart
    rotation and Centring (2–12 solves) precede Scope node and camera`; and `docs/console-tour.md`
    holds `| **Centring** | How many solves in a row an imaging run's centring waits without
    getting nearer before it gives up, 2–12, default 4`.

---

### Edge Cases

- **The corrected rate crosses zero more than once near a reversal.** The tracking offset swings
  with what the finder camera teaches it, so the corrected rate may change sign, and back, within
  a minute. With the 45 s dwell (D3), only a sign held at every turn for 45 s turns the gear;
  US1-S1, S2 and S4 count the take-ups through each crossing.
- **Track turned on near a reversal.** A start, a Here and a restart begin with a tracking offset
  of 0, so their first turn is today's. Within the first minute the offset winds up to about the
  first error over 60 (in arcseconds a second), and the corrected rate may then hold the other
  sign for the dwell and turn the gear where today's rule would refuse the correction (plan.md
  § Loop entries).
- **A followed push, a nudge or a centring step, a moved aim point or a small push near a
  reversal.** They keep or wind the tracking offset, so the next turns compare the feed-forward at
  the place held plus that offset with the gear, through the same dwell.
- **A set-aside reading left from an earlier run** (`relation.json`). The run does not doubt its
  aim from it: only its own solves set the doubt, so a run with no finder camera solves steps as
  057 has it (US2-S11).
- **A doubt that clears.** A set-aside reading followed by one of the run's own readings that the
  relation holds (a bad solve, not a moved aim) clears the doubt, and the run steps as 057 has it
  (US2-S9).
- **A run inside an imaging plan.** The same run code: the plan's run waits as a page run does,
  and a real push still ends it `pushed_away`, which ends the plan (077 FR-016 as 092 amends it).
- **No relation** (no imaging camera described) **or a frame that is not the whole sensor.** The
  solve gives no reading (`Reading::None`); four such solves end the centring as today.
- **The limit lowered below a count a run already holds** (US3-S7). The run compares after each
  solve, so a count already at or over the new limit ends the centring at the run's next idle
  solve, as if it had reached it there; a raised limit lets the same run go on.
- **A console restart** restores 4: the limit is run-only, as the dead zone is, and never reaches
  the state file (US3-S4).
- **The limit and the plan.** An imaging plan's runs read the same session value; a change during
  a plan is not refused (only a change of target is) and reaches the plan's running run at its
  next solve.

## Requirements *(mandatory)*

### Functional Requirements

**Where Track turns an axis round** (US1):

- **FR-001**: While tracking, Track SHALL turn an axis's gear round (take up its measured backlash,
  or start the measurement of a backlash not yet measured) only at a once-a-second turn whose
  corrected rate, the axis's feed-forward rate plus its tracking offset as the offset stands at
  that turn, has had the other sign from the way the gear is loaded at every turn for the last
  45 s (D3 (a)); a turn whose corrected rate has the gear's sign starts that count again, and so
  do a nudge's or centring's step and the keyhole pass. Track SHALL make no take-up ahead of a
  forecast sign change. **Refs**: changes 015 FR-009; owner decision F1 (option A); D3.
- **FR-002**: Every rate Track sends an axis, the once-a-second rate with the finder camera's
  proportional term, a sub's pulse and the rate after it, and a held step, SHALL be zero in place
  of a rate whose corrected rate (feed-forward plus tracking offset) has the other sign from the
  way the gear is loaded, or whose total is against that way; otherwise it SHALL be the corrected
  rate plus the correction. **Refs**: 036 FR-008 and FR-010's "the axis's direction"; owner
  decision F1.
- **FR-003**: `crates/finder/README.md`, after the paragraph on the dead zone, SHALL say that Track
  turns an axis's gear round only once the pointing model's rate for that axis plus the rate Track
  adds to it has had the other sign at every turn for 45 s, not where the model's rate alone
  changes sign; that it then takes up the measured backlash, or measures the backlash at the
  axis's first reversal; and that until then it sends no rate against the way the gear is loaded.
  **Refs**: US1-S5.

**A run's centring while it doubts its aim** (US2):

- **FR-004**: The run SHALL doubt its aim from a solve of its own whose aim reading the relation set
  aside, until a solve of its own whose reading the relation held or used to replace what it held.
  While it doubts, after a solve outside the tolerance that moved no aim point, the run SHALL NOT
  ask its mount part to centre; it SHALL take and solve another imaging frame, as after an idle
  solve, showing today's idle words. A replacement moves the aim point, and the run re-centres
  through its re-point (041 FR-024); a held reading clears the doubt, and the run centres as 057
  FR-009 has it. A set-aside reading from before the run SHALL not make it doubt. **Refs**:
  changes 057 FR-009 and its decision 4; owner decision F2 (option A).
- **FR-005**: The run's idle limit SHALL count the solves outside the tolerance that measured no
  new aim point, made no try, and gave the relation an aim reading (held or set aside): the fourth
  in a row ends the centring as 041 FR-024 has it. A solve that gave the relation no aim reading
  SHALL not count toward those four; four such solves in a row SHALL end the centring the same way
  (D2 (a)). A try resets both counts, as it resets today's. **Refs**: changes 041 FR-024; owner
  decision F2; D2.
- **FR-006**: The run's `Centre` SHALL carry `reading`, a `Reading`: `Held` when the relation took
  this solve's frame's aim reading and held it or replaced what it held with it, `SetAside` when
  it set it aside, and `None` otherwise. The console's solver part SHALL fill it from the imaging
  view's `relation.last` read after the solve: `Held` for outcome `measured` or `replaced` and
  `SetAside` for `set_aside`, each only when `last` names this solve's frame. The script's default
  solve SHALL answer `Reading::Held`. **Refs**: changes 037 FR-042; owner approval 1.
- **FR-007**: `crates/finder/README.md`'s imaging run section SHALL say that after the relation sets
  aside one of the run's own aim readings, the run makes no step and solves again until the
  relation replaces the aim point or holds one of its readings, and that the run gives up after
  four solves in a row that give the relation an aim reading and measure no new aim point, or four
  in a row that give it none, in its paragraph on tries and in the `not_centred` row. **Refs**:
  US2-S10.

**The centring idle limit as a setting** (US3):

- **FR-008**: The observing session SHALL hold `centre_idle`, the centring idle limit: a whole
  number from 2 to 12, 4 unless set, run-only (never written to the state file; a console restart
  restores 4), carried in the session view only while it is not 4. `PUT /api/session` and MCP's
  `set_session` SHALL accept it as they accept `dead_zone`, refusing a number out of range or one
  that is not whole with `centre_idle must be a whole number from 2 to 12` and changing nothing
  in that edit; null is refused as a null `dead_zone` is. A running imaging
  plan's guard, which refuses only a change of target, is left as it is. **Refs**: D2; D4 (b);
  074 FR-010's pattern.
- **FR-009**: The run's solver part SHALL answer the idle limit (`SolveSteps::idle_limit`, a
  method whose default answers `CENTRE_IDLE`, 4), and the run SHALL read it after every solve and
  end the centring when either of FR-005's counts reaches it, in place of `CENTRE_IDLE`. The
  console's solver part SHALL answer the session's `centre_idle` as it stands when asked, so that a
  change reaches a running run at its next solve; the script's solver part SHALL answer the limit
  `Script::set_idle_limit` last set, 4 until set, recording no call. **Refs**: changes 037 FR-042
  and 041 FR-024; D2; D4.
- **FR-010**: MCP's `set_session` SHALL list `centre_idle` among its input schema's properties, its
  description SHALL say that it also changes how many solves in a row an imaging run's centring
  waits without getting nearer (`centre_idle`, 2 to 12, 4 unless set), and its refusal of other
  fields SHALL read `set_session changes only site, min_alt_deg, dead_zone, centre_idle and
  target`. `set_target` SHALL refuse `centre_idle` with its own words, `set_target changes only
  target`. **Refs**: owner approval 2.
- **FR-011**: The Settings page SHALL have a section `Centring` after `Chart rotation` and before
  `Scope node and camera`, holding a field `Centring gives up after` (unit `solves`) that shows the
  session's `centre_idle`, 4 when the session carries none; the text US3-S9 reads; and a button
  `Save centring limit` that sends `PUT /api/session` with `{centre_idle: n}` and then shows
  `Centring limit saved.`, or the console's refusal words. A field that is not a whole number from
  2 to 12 SHALL send nothing and show `Centring limit must be a whole number from 2 to 12.` The
  page's read of the session SHALL keep `centre_idle`. **Refs**: D4 (b); changes 063 FR-033.
- **FR-012**: `crates/finder/README.md` SHALL list `centre_idle?` in the `PUT /api/session` row,
  as `{site?, min_alt_deg?, dead_zone?, centre_idle?, target?}` with "`centre_idle`: 2 to 12,
  run-only"; and the imaging run's tries paragraph SHALL say, after US2's sentence, that the four
  is the session's `centre_idle`, set from 2 to 12 on Settings, with `PUT /api/session` or with
  MCP's `set_session`, that a running run uses a new value from its next solve, and that a restart
  restores 4; and the `not_centred` row SHALL end its first cell with `` The four is the session's
  `centre_idle`, 4 unless set. ``, after US2's words. **Refs**: US3-S8.
- **FR-013**: The documents that spell out the Settings page's order SHALL name `Centring` in its
  place, after chart rotation and before Scope node and camera: `DESIGN.md` § Settings page (its
  sentence "The `/settings` page edits …"), the description of `.impeccable/design.json`'s
  `Settings Page` entry, and `docs/console-tour.md` (its page list and its Settings table, with a
  `Centring` row), each with the words US3-S12 reads, keeping every phrase the landed design tests
  read (`crates/finder/web/src/designPlaces.test.ts:9-20`) and placing nothing on Setup in a
  description (`crates/finder/web/src/designFile.test.ts:55-60`). **Refs**: changes 063 FR-033; US3-S12.

### Key Entities

- **Tracking offset**: the rate Track adds to each axis, learned from the finder camera's
  pointings or the subs' tracking errors (`track.readout.tracking_offset`, arcseconds a second).
- **Corrected rate**: an axis's feed-forward rate plus its tracking offset; FR-001 turns the gear
  once it has held the other sign for 45 s.
- **The dwell**: those 45 s (D3).
- **A doubted aim**: the run holds a doubt after one of its own aim readings was set aside, until
  one of its own is held or replaces what is held.
- **Reading**: what the relation made of a run's solve: `Held`, `SetAside` or `None`.
- **The centring idle limit** (`centre_idle`): how many solves in a row a run's centring waits
  without getting nearer before it gives up, for each of FR-005's counts; 2 to 12, 4 unless set,
  run-only.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Through due south with the model's base tilt 2.26° short, Track stays within 20″ of
  M78 and NGC 2359, finder camera only and with every sub solving, where the diagnosis measured 59
  to 79″ before (US1-S1, US1-S2), turns the altitude gear more than 400 s after the crossing, not
  at the model's reversal (US1-S3), and takes the gear up at most three times through the
  crossing (US1-S1, US1-S2).
- **SC-002**: On a mount with no tilt gap, Track stays within 15″ through due south with at most
  three take-ups (US1-S4).
- **SC-003**: A run whose own aim reading the relation set aside makes no step, reads no push, and
  stacks within 2 min (3 min with slow finder camera frames) within 20″ of its target (US2-S1 to
  US2-S4); a set-aside reading from before the run does not stop it stepping (US2-S11).
- **SC-004**: A real push while stacking still ends the run `pushed_away` within 10 s (US2-S5).
- **SC-005**: The observer can set the run's give-up limit from 2 to 12 on the Settings page, with
  `PUT /api/session` or with MCP's `set_session`; a running run uses a new value from its next
  solve, and a console restart restores 4; the design notes and the console tour show the new
  section in its place (US3-S1 to US3-S12).

## Assumptions

- Option A's numbers come from simulator models: the tilt gap stands in for the field night's
  feed-forward error, whose cause is not known. The field night (plan.md § Outside the factory) is
  the evidence for or against.
- The diagnosis measured option A with the anticipatory take-up and no dwell. The distance bounds
  have margin over those measurements; with the dwell they rest on reading (plan.md § What was
  read).
- The tracking offset's 5 % limit (0.752″/s) bounds where FR-001 can differ from today: only where
  an axis's feed-forward rate is under it in size, near a reversal. Elsewhere the corrected rate
  has the feed-forward's sign and every command is today's, apart from the take-up's time at a
  reversal.
- A run's solves come with finder camera solves inside their exposure at field cadence (1 s
  finder camera frames, 5 s subs), so FR-005's reading count matters only with slow finder camera
  frames; at field cadence the run waits about two imaging frames for each aim jump.
- 077, 091, 092 and 079 have landed (`main` at c2280a09; plan.md § Where 093 meets 092 and 079).
- Track and the run go on without finder camera frames for the minute US3-S7 needs: US2-S11 and
  057's imaging-only centring (`crates/finder/tests/motion/centre_run.rs:24-48`) run with them
  stopped. US3-S7 was not run (plan.md § What was read).

## Work Graph

```yaml
US1:
  persona: sonnet-implementer
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003]
  concurrent_with: [US2, US3]
US2:
  persona: sonnet-implementer
  depends_on: []
  consumes: {}
  implements: [FR-004, FR-005, FR-006, FR-007]
  concurrent_with: [US1]
US3:
  persona: sonnet-implementer
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/finder/src/imaging/run.rs::Reading]}
  implements: [FR-008, FR-009, FR-010, FR-011, FR-012, FR-013]
  concurrent_with: [US1]
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`. US1 and US2 use none of
each other's code, so there is no edge between them. US3 builds on US2's centring loop, its
`Reading` and its tests' rig, and writes five of US2's files (`crates/finder/src/imaging/run.rs`,
`crates/finder/src/imaging/run/console.rs`, `crates/finder/src/imaging/run/script.rs`,
`crates/finder/README.md`'s tries paragraph and `crates/finder/tests/motion/main.rs`), so it waits
for US2 to merge. Three stories, width 2,
longest chain 2; US1 and US2 are ready at the start.

US1 shares one file with each other story, `crates/finder/README.md`, in places far apart, and
each pair declares `concurrent_with` both ways; plan.md § Refinement Record gives the later
story's write `disposition: concurrent`: US1 adds a paragraph after the dead zone's
(`crates/finder/README.md:591-598`); US2 rewrites two sentences of the imaging run's tries
paragraph and its `not_centred` row (`crates/finder/README.md:2395-2398`,
`crates/finder/README.md:2412-2416`, `crates/finder/README.md:2378`), about 1,800 lines away; US3
adds `centre_idle?` to the `PUT /api/session` row (`crates/finder/README.md:484`), over 100 lines
before US1's paragraph, and a sentence to the tries paragraph after US2's. US1 adds its test module
to `crates/finder/tests/motion/tracking/mod.rs`, and US2 and then US3 theirs to
`crates/finder/tests/motion/main.rs`; no other file is shared with US1, and no story adds an import
another touches. US3 writes page source under `crates/finder/web/src`, never its `dist`, and the
three documents FR-013 names, which no other story of this spec writes.

Builders: the owner chose Sonnet for this spec's stories this weekend; every story carries
`persona: sonnet-implementer`, added at the flip.
