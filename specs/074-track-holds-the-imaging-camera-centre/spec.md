---
state: draft
depends_on_landed: ["015-tracking", "027-finder-tests-by-system", "028-finder-tests-do-less", "032-imaging-solve-and-aim-point", "035-live-stack", "036-tracking-from-subs", "038-track-follows-a-push", "040-stack-waits-for-steady", "055-nudge-arrows-follow-the-frame", "057-imaging-solve-centres-the-target", "060-goto-and-track-follow-a-planet", "062-console-keeps-a-setup-checklist", "063-console-pages-share-a-frame", "066-one-focus-button-follows-a-star", "067-goto-lands-where-it-measures", "068-stack-keeps-solved-subs-and-cores", "069-observe-shows-one-target-first", "070-image-holds-the-run-first", "072-console-tracks-here-and-serves-the-stack", "073-faults-stop-safely-and-say-so"]
---
# Drafted 2026-12-08 by the plate-solver operator seat's spec agent at the owner's ask, as
# spec B of the seat's triage of the field night of 2026-12-07, which the owner agreed on
# 2026-12-08 (order A, B, C, E, D, then 064), from the owner's grooming of the tracking
# queue on 2026-12-05 (three parts: the aim fix, the dead zone from the finder camera's
# noise, the continuous rate trim), the owner's note on longer subs of 2026-12-08, the
# field night's report (R1, R3, R4, N17, N18) and the parts of the held spec 061 the owner
# asked on 2026-12-06 to fold here ("drop the goto, and fold the tracking parts that make
# sense"). Against `main` at 17760f7a: every `path:line` here was read at 17760f7a.
# Nothing was built or run: there is no probe build (the owner, 2026-12-04); the field
# night's logs were read and measured (Clarifications). 073 (spec A, faults stop safely)
# is drafted and not landed; it edits the same tracking loop and builds first, so this spec
# re-anchors on it once it lands (plan.md § Where B and A touch the same code). The owner
# decisions below carry the seat's recommendations and are open until the flip ask.

# Feature Specification: Track Holds the Imaging Camera's Centre

**Feature Branch**: `074-track-holds-the-imaging-camera-centre`

**Created**: 2026-12-08

**Status**: Draft

**Input**: The owner's grooming of 2026-12-05: Track holds the place at the imaging
camera's centre, whoever steers and between stacks too, reached gradually; the finder
camera's dead zone follows its own noise; and the loop learns the drift rate from every
finder camera pointing and corrects with gentle rate changes. Added from the field night
of 2026-12-07: a stack says when steering shortens its subs, and judges the rotation limit
over its own span (N17); Track's readout shows scatter beside distance and its tracking
offset (R4). Folded from 061: Track's own lag at slow frames is never read as a push.

## Clarifications

### Session 2026-12-08 (the code at 17760f7a, the field night's logs, the owner's notes)

- **What Track holds today, read at 17760f7a.** The finder camera's live solve is turned
  into a pointing at the session's aim pixel (`crates/finder/src/session.rs:1994-1999`),
  and Track corrects the error between that pointing and the place it holds
  (`crates/finder/src/session.rs:1393`, `crates/finder/src/tracking.rs:679-758`). The aim
  pixel changes in three ways:
  1. A tap or a reset (`Session::set_aim`, `crates/finder/src/session.rs:2116-2136`).
  2. A measured aim point from an imaging solve (`Session::set_measured_aim`,
     `crates/finder/src/session.rs:2143-2163`), which is **held back while Track is on**
     (032 FR-036: `held_aim`, `crates/finder/src/session.rs:2146-2149`), shown as
     `relation.held` (`crates/finder/src/imaging/relation.rs:197-199`), and applied at
     the first live solve with Track off (`crates/finder/src/session.rs:1928-1941`).
  3. **A centring's re-take** (057 FR-010): after Centre, the first steady live pointing
     within `AGE_S` (60 s, `crates/finder/src/centre.rs:20-23`, marked at
     `crates/finder/src/centre.rs:178`) sets the aim pixel to where the place Track holds
     lies in that frame (`crates/finder/src/session.rs:1946-1990`), as if the step had
     landed, whatever aim point was in force.
- **The loop today** (015 FR-008). Below 10″ (`DEADBAND_ARCSEC`,
  `crates/finder/src/tracking.rs:35`, judged at `crates/finder/src/tracking.rs:731`)
  nothing moves: no proportional term and no integral. At or above it, a proportional
  rate of 0.6 of the error spread over one frame interval
  (`crates/finder/src/tracking.rs:738`, held until `proportional_until`,
  `crates/finder/src/tracking.rs:729`) and an integral step of 0.6/60 of the error
  (`crates/finder/src/tracking.rs:739-744`), held to 5 % of the sidereal rate
  (`crates/finder/src/tracking.rs:68`). While a stack's claim has lapsed, the error is a
  step of 0.6 of it made in the next gap instead (`crates/finder/src/tracking.rs:735-736`),
  and no integral moves. While the subs steer, the finder camera corrects nothing
  (`crates/finder/src/tracking.rs:713`); 036 steps half a sub's error in each gap and
  trims the rate by 0.3 of the measured drift, but only when the steps between two subs
  stayed under twice its own dead band (`crates/finder/src/tracking.rs:1255-1256`). The
  backlash measurement reads the same 10″ as its settled band
  (`crates/finder/src/tracking.rs:1158-1159`).
- **`limited` today** (036 FR-018). A stack's first gap halves the exposure asked until
  it fits the shortest field-rotation limit of the hour ahead
  (`crates/finder/src/imaging/steering.rs:191-200`, `crates/finder/src/tracking.rs:585-620`,
  `LIMIT_AHEAD_S` at `crates/finder/src/tracking.rs:59`), and the steering view's
  `limited` reads true while that stack holds it (`crates/finder/src/imaging/steering.rs:717`).
  `release` clears it when the stack ends (`crates/finder/src/imaging/steering.rs:606-623`).
- **Measured from the field night's logs** (the minute log of the session and the imaging
  view, the 1 Hz Track logs of the steering A/B, the per-step logs of the exposure ladder):
  - **The finder camera's frame-to-frame noise**: 0.53″ to 0.60″ east and 0.57″ to 0.60″
    north (robust and plain, 410 and 574 pairs of successive pointings about 1.7 s apart,
    Track holding) on one target, against 1.13″ and 0.65″ the night's own R3 measured on
    another (0.92″ on each axis together). Three times either is 1.8″ to 2.8″; two counts
    of the mount's axes are 1.3″.
  - **The sawtooth** with steering off: the error ramps 10″ to 15″ over 60 s to 120 s and
    snaps back in under 5 s, as the report reads it: 015's 10″ dead band and its pulse.
  - **The aim the finder camera held was not the imaging camera's centre.** With steering
    on, the subs held the target 2″ to 5″ from the set point (`error_rms_arcsec`) while
    Track's readout read 20″ to 30″: Track's aim pixel, taken by a centring, sat 3.2 px
    (about 24″ at 7.3″ a pixel) from the relation's measured aim, which was held back.
    So R3's "steering holds the stack's first frame" was the finder camera's view of a
    stale aim: 036 steers to the place Track holds (`crates/finder/src/imaging/steering.rs:567-571`).
  - **N18 answered.** Through the exposure ladder the relation's measured aim moved 18.8
    finder pixels (about 138″) as the target climbed, while Track's aim stayed where a
    centring had put it; each step's first sub opened 60″ to 160″ off, the subs steered
    (source `subs`, `holding` true at every minute of the ladder), and in the closing 5 s
    step they pulled the imaging camera about 130″ back toward the target: the 130″ sub
    shift. Track's readout, the finder camera's distance from its stale aim, rose to about
    100″ and fell once the stack ended and the finder camera pulled back. No hand, no mount
    step: the held aim and the re-take.
  - **N17 read again.** During the 15 s step the steering view read `limited` true with
    `exposure_s` 7.5; the ladder's log read it after the stack had ended, when `release`
    had cleared it. The cut itself came from the hour ahead (7.5 s to 15 s) against 63 s now.
- **What part 1 replaces** (owner decision 1). 032 FR-036 in full: "While Track is on
  (the session's `track.wanted` is true), `Session::set_measured_aim` SHALL hold the aim
  point back: the session's `aim` and `session.json` SHALL stay as they are,
  `Session::held_aim` SHALL answer it, the imaging view SHALL carry `relation.held` true,
  and aim readings SHALL be smoothed against it as the aim point in force. The first live
  solve the session records with Track off SHALL apply it, before that solve's pointing is
  taken, as FR-022 applies an aim reading. A tap or a reset SHALL drop it, and it SHALL not
  be stored. So the main telescope moves no further in the 5 s after an aim reading taken
  while Track is on than Track alone moves it (US4-S8, owner decision 25). No line of 015's
  tracker or of Track's routes changes." It was made because a measured aim point applied
  at once handed 015's loop its whole step (about 2300″ in half a second on the simulator)
  or, past 5′, read as a push. Replaced by FR-001 (applied at once, the push check disarmed
  as 038 FR-001 disarms it for any new aim point) and FR-003 (no correction faster than
  10″ a second). 032 US4-S8 keeps its 5 s bound and changes its hold (owner approval 1).
  057 FR-010 (the re-take) is narrowed by FR-002 to a session with no measured aim point.
- **R3** (a Centre before a stack). Not added: with part 1 the finder camera holds the
  relation's measured centre between stacks, so a stack opens where the subs will steer
  (the logs above). An imaging run still centres as it does today.
- **N18** needs no story: part 1 is its fix.
- **The 061 fold.** US1 (Track's own lag at slow frames is never read as a push) and the
  Track half of US3 (README and glossary) come here as US4, with 061's answered decisions
  1 (a) and 2 (i) (the owner, 2026-11-28 and 2026-12-06: "do as you rec"). Dropped: US2
  (a GoTo judging its landing at rest; 067 changed how a GoTo judges a landing) and the
  GoTo's README sentences. Checked against 062 to 072 at 17760f7a: the push check
  (`crates/finder/src/session.rs:1393-1553`) and the tracker's sends are as 061 read
  them; 072's `here` runs go through the same check. The finder camera's noise (about 1″)
  is small beside the rule's 1′ margin.
- **Hand pushes stay uncounted** (owner decision 2; the triage's D5): Track follows a push
  by solving (038); encoders stay off (014).
- **Sky terms, mount-neutral.** Every rule here is on the sky or in the mount's own counts
  a revolution; nothing names an altitude-azimuth mount but the two axes the mount
  describes.

## Owner decisions

Five decisions, each with the seat's recommendation first. They are open: the flip ask
confirms them, and the trio is written to the recommendations.

1. **D1: Track's aim point is the imaging camera's centre as last measured, reached
   gradually** (US1; FR-001 to FR-004). (a) Replace 032 FR-036 and 057's re-take
   entirely: a measured aim point applies at once, Track on or off, and a centring never
   takes the aim point. (b) **As (a), but 057's re-take stays for a session with no
   measured aim point** (a tapped one or none), where it is the only measurement there is.
   (c) Keep the hold (today). **Recommendation: (b).** A measured aim point applies at
   once and disarms the push check as a tap does (038 FR-001); Track reaches it at no more
   than 10″ a second on the sky (FR-003), so the 11-17 fear, the whole step at once, cannot
   happen. Under (a), a Centre made while the finder camera solved nothing around the frame
   would leave a tapped aim in force and the finder camera would pull the centring back,
   which 057's re-take was made for (`crates/finder/tests/motion/centre_aim.rs:31-72`).
2. **D2: hand pushes stay uncounted** (the triage's D5). **Recommendation: keep.**
   Nothing to build.
3. **D3: the dead zone is three times the finder camera's own noise, measured live** (US2;
   FR-006 to FR-010). (a) **The multiple times the frame-to-frame noise of the last
   minute's pointings, never under two counts of the mount's coarser axis; the multiple a
   steering setting, 3 at every start, from 1 to 10.** (b) A fixed 3″, settable. (c) Twice
   or four times the noise. **Recommendation: (a).** It is one rule for a bare finder
   camera, a reducer, a night of good or bad seeing; 3× keeps a noise-only pointing out
   99 % of the time. On the 11-26 drift model (`tools/loopsim.py`'s, 25 s subs, 0.8″ noise),
   2×, 3× and 4× gave 0.6″, 0.9″ and 1.3″ between subs against 5.1″ for 015's law (model,
   not field data).
4. **D4: the pace of a correction** (US1, US3; FR-003, FR-012). (a) **Outside the dead
   zone, a rate of a tenth of the error each second; never more than 10″ a second on the
   sky; the rate learned at 015's pace (0.6/60 of each error) from every pointing.**
   (b) A fifth a second. (c) A twentieth a second and at most 5″ a second.
   **Recommendation: (a).** On the same model: (a) 0.9″ between subs and 0.77″ of in-sub
   smear (90th percentile at 25 s); (b) 0.74″ and 0.74″ but two to three times the rate
   changes inside a sub; (c) 1.12″ and 0.93″; 015 today 5.1″ and 1.94″. An aim point that
   moves 60″ is reached at under 6″ a second instead of 23″.
5. **D5: the span a stack's exposure is judged over** (US5; FR-019). (a) **A stack with a
   count is judged over its own span, its count times the exposure asked; one without a
   count over the hour ahead, as today.** (b) Always the limit now, leaving the later
   limit to 040's pause. (c) As today. **Recommendation: (a).** The field night's 8 × 15 s
   step would have run at 15 s; a stack left running into the meridian still starts short.

The Sol-only list (plan.md § Builders) is the owner's call too.

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. Nine
existing tests are edited (approvals 1 to 9), each keeping its check's meaning or changing
it only as a decision says. No golden, recorded fixture, `scripts/ci/`, `.github/`,
`deny.toml`, `ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or `Cargo.lock` changes, no crate is
added and no proto changes. MCP's `set_steering` gains `dead_zone` (approval 8). Line
cites are at 17760f7a.

1. **An aim reading taken while Track is on applies at once** (US1, D1):
   `crates/finder/tests/motion/imaging_track.rs:134-254`
   (`an_aim_reading_taken_while_track_is_on_waits_for_track_off`, 032 US4-S8). From:
   `relation.held` true, the session with no `aim` key, Track off applies the held aim
   within 5 s, then no `held` key. To: renamed
   `an_aim_reading_taken_while_track_is_on_applies_at_once_and_moves_gradually`; after the
   solve the session's `aim` has `source` `measured` and `x` and `y` equal to
   `relation.aim`'s within 1e-9 within 2 s, and `relation` has no `held` key; the 5 s of
   true directions never more than 60″ from the first reading and the slip never marked
   are kept as they are; the Track-off half asserts that Track off changes the session's
   `aim` by nothing. Why: D1 replaces 032 FR-036; the 5 s bound, the half that is safety,
   stays.
2. **A centring with a measured aim point keeps it** (US1, D1):
   `crates/finder/tests/motion/centre_aim.rs:56-60`
   (`finder_return_keeps_the_centring_and_leaves_the_aim_for_track_on`, 057 US4-S1).
   From: the session's aim within 1.0 px of the true eyepiece pixel. To: within 1.5 px of
   it, and, for the half with the frames running, equal to the imaging view's
   `relation.aim` within 1e-9. Why: with the frames running the solve measures the aim
   point and D1 leaves it in force, so it is the relation's reading, which 032 holds to
   1.5 px (`crates/finder/tests/motion/imaging_track.rs:189-198`); the half with the frames
   stopped keeps the re-take.
3. **No held reading** (US1, D1): `crates/finder/tests/motion/centre_aim.rs:95-110`
   (`track_off_keeps_the_centred_aim_instead_of_applying_the_held_reading`, 057 US4-S3).
   From: `held_aim()` is some after the solve; Track off leaves the centred aim. To:
   renamed `track_off_keeps_the_measured_aim`; after the solve the session's `aim` has
   `source` `measured`; after the centring, 30 s, Track off and 2 s, the session's `aim`
   equals the one before Track off. Why: there is no held aim point (FR-001); "Track off
   changes no aim point" stays.
4. **Small errors move no proportional term, and the rate learns from them** (US2, D3):
   `crates/finder/tests/motion/tracking/pi_loop.rs:377-389`
   (`sub_ten_arcsecond_errors_leave_rates_at_feed_forward_and_offset_zero`, 015 US4).
   From: every error under 10″, the offset exactly 0 and every rate the feed-forward. To:
   renamed `errors_inside_the_dead_zone_move_no_proportional_term`; every error under 10″
   is kept; the offset is at most 0.05″/s on each axis; every rate is the feed-forward plus
   at most 0.05″/s. Why: D3 lets the rate learn inside the dead zone (015 FR-008 changed);
   no proportional term inside it stays.
5. **The held offset applies inside the dead zone** (US2, D3):
   `crates/finder/tests/motion/tracking/pi_loop.rs:425`
   (`held_integral_applies_in_deadband_is_clamped_and_clears_on_stop_and_restart`). From:
   `rig.tracker.pointing(3.0, 4.0)`. To: `rig.tracker.pointing(0.3, 0.4)`. Why: 5″ was
   inside 015's 10″ and is outside a dead zone of two of the simulator's counts (1.6″); a
   0.5″ error is inside every dead zone, so the check (the held offset, and nothing more,
   applies) is unchanged.
6. **The PI step's rotation and interval, at the new pace** (US3, D4):
   `crates/finder/tests/motion/tracking/pi_loop.rs:518`
   (`pi_rotates_equatorial_error_into_axes_and_uses_the_measured_interval`). From:
   `-0.6 * axis_error[i] / 2.0 + offset[i]`. To: `-0.1 * axis_error[i] + offset[i]`. Why:
   D4's proportional rate is a tenth of the error a second, held to the next pointing;
   the rotation, axis order, sign and sec(E) the test pins stay, and the integral line
   (`crates/finder/tests/motion/tracking/pi_loop.rs:505`) is unchanged.
7. **A lapsed claim's small error steps nothing** (US2, D3):
   `crates/finder/tests/motion/steering_claim.rs:702` (036's lapse test). From:
   `rig.tracker.pointing(3.0, 4.0)`. To: `rig.tracker.pointing(0.3, 0.4)`. Why: as
   approval 5; "an error inside the finder camera's dead zone makes no step" stays.
8. **`set_steering` lists five settings** (US2, D3):
   `crates/finder/tests/mcp/steering.rs:130` and
   `crates/finder/tests/mcp/steering.rs:141-147`
   (`listing_describes_four_optional_non_nullable_settings`). From: the description
   naming four settings and the keys `on`, `rate_share`, `smear_px`, `step_share`. To:
   renamed `listing_describes_five_optional_non_nullable_settings`; the description of
   plan.md § The dead zone; the keys `dead_zone`, `on`, `rate_share`, `smear_px`,
   `step_share`, with `dead_zone` a `number`. Why: D3's setting; every other check stays.
9. **No held line on the page** (US7, D1):
   `crates/finder/web/src/components/ImagingSolveBlock.test.tsx:206-216`. From: a relation
   with `held` true shows `The measured aim point waits until Track is off.` To: the same
   relation shows no such words. Why: D1 removes the hold, and the page its words.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The Rust scenarios run in `cargo nextest run`, the page's in its
  Vitest run. No scenario needs hardware or a network. Every Rust test runs under
  `#[tokio::test(start_paused = true)]`.
- **The centring rig** (US1, US2): `super::centre::Rig::new(17.0)`
  (`crates/finder/tests/motion/centre.rs:37`): the console and simulated scope node with
  live finder camera solves, the imaging camera and its simulated solver, the session's
  target M42 and one sync. **Track on** is `rig.track_on()`; **a solve** is `rig.solve()`
  (`crates/finder/tests/motion/centre.rs:144`), an imaging frame taken and solved; **a
  centring** is `POST /api/imaging/centre` `{}` and `rig.rests()`; **the imaging camera's
  distance from M42** is `rig.off(m42())`, the simulator's imaging truth;
  **an aim 240″ off** is the session's aim point set by `Session::set_aim` 240″ from the
  simulator's true eyepiece pixel along 30° and Track on with 30 s of virtual time, the
  frames running, as `crates/finder/tests/motion/centre_aim.rs:11-26` sets it. MCP tools
  are called on `crate::support::mcp::app(rig.state.clone(), "127.0.0.1")`.
- **The PI rig** (US2, US3): `Rig::new(rate_error)` of
  `crates/finder/tests/motion/tracking/pi_loop.rs:104`: a running Tracker on M42 over a
  simulated mount whose rates are recorded, with the test's own feed-forward
  (`crates/finder/tests/motion/tracking/pi_loop.rs:252-265`). **The correction** of a rate
  is the rate less that feed-forward, in arcseconds a second of axis. **The axis error** of
  an east and north error is the simulator's horizon transform differentiated at M42, as
  `crates/finder/tests/motion/tracking/pi_loop.rs:487-501` computes it. **On the sky**, a
  correction's azimuth part is multiplied by the cosine of M42's apparent altitude
  (`crates/finder/tests/motion/tracking/pi_loop.rs:73`). The simulated mount counts
  1,620,000 a revolution on each axis, so two counts are 1.6″.
- **The push rig** (US3): `crate::support::tracker::Rig::new` on M42
  (`crates/finder/tests/support/tracker.rs:109`), with its simulated mount's true
  direction and the J2000 helpers `equatorial` and `error`
  (`crates/finder/tests/support/tracker.rs:83-96`).
- **The cadence rig** (US4): `crate::support::goto::Rig::new(1_855_476_000.0, 20.4,
  100.3, true)` (`crates/finder/tests/support/goto.rs:113`): a simulator with a 1° base
  tilt toward 130°, zero points (100.3°, 20.4°) and 0.3° of play, its gears mid-play, the
  aim point (700, 420). At its time M66 is about 25° up and rising. A scenario may first
  drive both axes to −2000 counts (**the far flank**) or +2000 (**the near flank**) with
  `Rig::move_to`; then the eyepiece is put on M66 by hand (`rig.sim.point_eyepiece_at`),
  one sync is awaited (`Rig::sync`), the session's target is set (`Rig::target`), 2 s
  pass, and the node's frame interval is set (`rig.controls.set_frame_interval`). **The
  play-measured rig** is the same over `Rig::with_session`
  (`crates/finder/tests/support/goto.rs:116`) with a session file holding
  `"backlash":{"az_deg":0.3,"alt_deg":0.3}`. **Track on** is `POST /api/track`
  `{"on":true}`. **Reads** are `GET /api/session` every 100 ms of virtual time. **The
  epochs** are the session's `model.epoch`.
- **The span rig** (US5): `Rig::new(true, 0.0, false, false)` of
  `crates/finder/tests/motion/steering_stack.rs:43`, its steering's source set to a
  scripted tracker written in the test whose limit now is 63.0 s and whose limit over a
  span is 63.0 s for spans up to 600 s and 7.5 s beyond, as
  `crates/finder/tests/motion/steering_stack.rs:443-456` sets its own; the imaging
  exposure 15 s (`PUT /api/imaging/settings` `{"exposure_ms":15000}`).
- **The readout rig** (US6): the rig of
  `crates/finder/tests/motion/tracking/routes.rs`, tracking, then the node's frames
  stopped for 61 s of virtual time so that no live pointing is left in the last minute,
  its session's tracker fed by the test (`tracker.pointing`), as
  `crates/finder/tests/motion/tracking/routes.rs:331-345` feeds it.
- **The docs rig** (US1 to US6): `crates/finder/README.md` and `GLOSSARY.md` read from
  `env!("CARGO_MANIFEST_DIR")`, each with every run of whitespace joined into one space,
  as `crates/finder/tests/console/model_docs.rs` reads them.
- **The page** (US7): components rendered with Vitest and Testing Library from session,
  stack and imaging objects written in the test.
- **Oracles.** The simulator's true directions, imaging truth and eyepiece pixel; M42's
  and M66's catalogue places; the test's own feed-forward and axis error; the spec's
  literal bounds (1.6″, 10″/s, 0.1, 0.6/60) and words. No expected value is read from the
  code under test.

### User Story 1 - Track holds the imaging camera's measured centre, reached gradually (Priority: P1)

As the owner, I need Track to hold the target at the imaging camera's centre as the
console last measured it, whoever steers and between stacks too, and to get there
smoothly, so stacks open centred and a new measurement never jerks the telescope.

**Why this priority**: It is the field nights' largest error: stacks opened 30″ to 55″
off, and the ladder drifted 138″ from a stale aim.

**Independent Test**: `crates/finder/tests/motion/aim_held.rs`, new. The `test` gate's
nextest command runs it; during development,
`cargo nextest run -p finder --locked --test motion -E 'test(/^aim_held::/)'`.

**Acceptance Scenarios**:

1. **Given** the centring rig with an aim 240″ off, **When** a test makes a solve, **Then**
   it asserts that within 2 s of virtual time after the solve the session's `aim` has
   `source` `measured` and `x` and `y` equal to the imaging view's `relation.aim` within
   1e-9, and that the imaging view's `relation` has no `held` key.
2. **Given** the centring rig with an aim 240″ off, **When** a test makes a solve and reads
   the simulator's true eyepiece every 100 ms of virtual time for the 5 s after it,
   **Then** it asserts that every reading is within 60″ of the first, that no
   `GET /api/session` read in those 5 s has a `track.push` key, and that
   `rig.state.session().model(t).slip_pending` is never true.
3. **Given** the centring rig with an aim 240″ off, **When** a test makes a solve and waits
   120 s of virtual time, **Then** it asserts that the imaging camera's distance from M42
   is at most 25″ and that the session's `model.syncs` and `model.epoch` equal those read
   before the solve.
4. **Given** the centring rig with the aim point 600″ off (as an aim 240″ off, at 600″),
   **When** a test makes a solve and reads `GET /api/session` every second for 180 s,
   **Then** it asserts that no read has a `track.push` key, that the slip is never marked,
   and that at the last read the imaging camera's distance from M42 is at most 25″.
5. **Given** the centring rig with an aim 240″ off, a solve and 120 s (the aim point now
   measured), then the finder camera's frames stopped (`rig.sim.stop_frames()`) and the
   tube pushed by hand 120″ along 30°, **When** a test makes a solve, a centring, starts
   the frames (`rig.sim.start_frames()`) and waits 30 s, **Then** it asserts that the
   session's `aim` equals the one read before the centring within 1e-9 and that the
   imaging camera's distance from M42 is at most 25″.
6. **Given** the centring rig with a tapped aim point 390″ off and the frames stopped
   (`rig.displace(Cause::Aim, 390.0, 30.0)`), **When** a test makes a solve, a centring,
   starts the frames and waits 30 s, **Then** it asserts that the session's `aim` has
   `source` `measured` and lies within 1.5 px of the simulator's true eyepiece pixel, and
   that the imaging camera's distance from M42 is at most 25″.
7. **Given** the docs rig, **When** a test reads the README and the glossary, **Then** it
   asserts that the README holds the text `measured aim point is in force from the next live solve,
   Track on or off`, the text `at no more than 10″/s on the sky` and no text `held back
   instead of applied`, and that the glossary holds the text `while the relation has
   measured no aim point`.

### User Story 2 - The dead zone follows the finder camera's own noise, and the rate learns inside it (Priority: P1)

As the owner, I need Track to ignore only what the finder camera cannot tell from noise,
and to keep learning the drift rate from every pointing, with the dead zone's multiple a
setting I can change from MCP and the page's routes.

**Why this priority**: 015's 10″ dead band made the field nights' altitude sawtooth.

**Independent Test**: `crates/finder/tests/motion/tracking/pi_loop.rs` (new tests) and
`crates/finder/tests/motion/dead_zone.rs`, new. The `test` gate's nextest command runs
them; during development, `cargo nextest run -p finder --locked --test motion -E
'test(/^tracking::pi_loop::/) | test(/^dead_zone::/)'`.

**Acceptance Scenarios**:

1. **Given** the PI rig with no rate error, **When** a test hands the tracker 21 pointings
   2 s apart whose east error alternates +1″ and −1″ and whose north error is 0, **Then**
   it asserts that the tracker's `noise_arcsec` is 1.0 and its `dead_zone_arcsec` 3.0, each
   within 1e-9, and that every correction recorded after the first pointing is at most
   0.05″/s on each axis.
2. **Given** the PI rig with no rate error, **When** a test hands the tracker 21 pointings
   2 s apart whose east error alternates +0.2″ and −0.2″, **Then** it asserts that
   `noise_arcsec` is 0.2 within 1e-9 and `dead_zone_arcsec` 1.6 within 1e-9 (two counts of
   1,620,000 a revolution: 2 × 1,296,000 / 1,620,000).
3. **Given** the PI rig with no rate error, **When** a test hands the tracker four
   pointings 2 s apart alternating +1″ and −1″ east, **Then** it asserts that
   `noise_arcsec` is `None` and `dead_zone_arcsec` is 1.6 within 1e-9.
4. **Given** the PI rig with no rate error, **When** a test hands the tracker ten pointings
   2 s apart each 1.0″ east and 0″ north, **Then** it asserts that the tracking offset on
   each axis is −0.6/60 × 9 times the axis error of (1, 0) within 0.002″/s, and that every
   correction recorded after the second pointing is within 0.002″/s of the offset as it
   stood after the pointing before it.
5. **Given** the PI rig with no rate error and 21 pointings alternating ±1″ east (a dead
   zone of 3″), **When** a test hands the tracker a pointing at (2.5, 0) and 2 s later one
   at (4.0, 0), **Then** it asserts that every azimuth correction recorded in the 2 s after
   (2.5, 0) is within 0.05″/s of the tracking offset, and that one recorded in the 2 s after
   (4.0, 0) differs from it by more than 0.1″/s.
6. **Given** the centring rig with Track on and 60 s of virtual time, **When** a test sends
   `PUT /api/imaging/steering` `{"dead_zone":2}`, turns Track off and on and waits 60 s,
   **Then** it asserts that the answer is 200 with `steering.dead_zone` 2, that
   `GET /api/session`'s `imaging.steering.dead_zone` is 2, and that the session's tracker
   reads `dead_zone_arcsec` equal to the larger of twice its `noise_arcsec` and 1.6 within
   1e-9 both before and after Track off and on.
7. **Given** the centring rig, **When** a test calls MCP `set_steering` with
   `{"dead_zone":0.5}` and with `{"dead_zone":11}`, sends `PUT /api/imaging/steering`
   `{"dead_zone":11}`, then calls `set_steering` with `{"dead_zone":4}`, **Then** it asserts
   that both calls are errors whose text is `the dead zone must be a number from 1 to 10`,
   that the route answers 400 with that error, that `steering.dead_zone` reads 3 after each
   refusal, and that the last call answers the imaging view with `steering.dead_zone` 4.
8. **Given** the docs rig, **When** a test reads the README, **Then** it asserts that it
   holds the text `three times the finder camera's frame-to-frame noise`, the text `never
   under two counts of the mount's coarser axis` and the row text `dead_zone`.

### User Story 3 - Track removes errors as gentle rate changes (Priority: P1)

As the owner, I need Track to take an error out as a gentle change of rate, never a
pulse, and never to pull a push I made back.

**Why this priority**: A pulse inside a 25 s sub trails its stars.

**Independent Test**: `crates/finder/tests/motion/tracking/pi_loop.rs` (new tests) and
`crates/finder/tests/motion/tracking/trim.rs`, new. During development,
`cargo nextest run -p finder --locked --test motion -E 'test(/^tracking::pi_loop::/) |
test(/^tracking::trim::/)'`.

**Acceptance Scenarios**:

1. **Given** the PI rig with no rate error and one pointing at (0, 0), **When** a test
   hands the tracker a pointing at (12, −16) 2 s later, **Then** it asserts that every
   correction recorded in the next 2 s is −0.1 times the axis error of (12, −16) plus the
   tracking offset read after that pointing, within 0.002″/s on each axis.
2. **Given** the PI rig with no rate error and one pointing at (0, 0), **When** a test
   hands the tracker a pointing at (600, 0) 2 s later, **Then** it asserts that every
   correction recorded in the next 2 s, less the tracking offset, is on the sky 10.0″/s
   long within 0.01″/s and points against the error (its dot product with the axis error
   of (600, 0) on the sky is negative).
3. **Given** the PI rig with the mount 1 % fast, **When** a test hands the tracker the true
   error plus the rig's seeded noise every 2 s for 600 s, **Then** it asserts that the RMS
   of the true error over the last eight minutes is at most 20″ and that no correction
   recorded, on the sky, is longer than 11.1″/s (10″/s and the offset's 5 % limit on both
   axes).
4. **Given** the push rig tracking M42 for 60 s with its true error handed over every
   second, **When** a test pushes the simulated mount 10′ up by hand, follows the true
   eyepiece's J2000 place 5 s later (`rig.tracker.follow`) and hands the tracker the
   error from that place every second for 120 s, **Then** it asserts that the true
   eyepiece is more than 540″ from M42 at every read after the follow and within 60″ of
   the followed place at every read from 30 s after it.
5. **Given** the docs rig, **When** a test reads the README, **Then** it asserts that it
   holds the text `a tenth of the error each second` and the text `a followed push keeps
   the rate it learned`.

### User Story 4 - Track's own lag at slow frames is never read as a push (Priority: P1)

As the owner, I need Track turned on at a telescope I centred by hand to keep the target
at any finder camera frame interval I choose, and to follow only a push I made.

**Why this priority**: A Track that follows a place 505″ from the target, with a slip in
the model, spoils every later sync and GoTo of the night (061).

**Independent Test**: `crates/finder/tests/motion/tracking/cadence.rs`, new. During
development, `cargo nextest run -p finder --locked --test motion -E
'test(/^tracking::cadence::/)'`.

**Acceptance Scenarios**:

1. **Given** the cadence rig on M66 centred by hand with frames every 2, 4, 6 and 8 s, each
   interval on a rig of its own, **When** a test turns Track on and reads for 300 s,
   **Then** it asserts that no read has a `track.push` key, that `track.state` is
   `tracking` at every read, that from 120 s the true eyepiece is within 60″ of M66, and
   that the epochs at the end are those when Track went on.
2. **Given** the cadence rig on the far flank at frames every 2, 6 and 8 s and on the near
   flank at 8 s, each on a rig of its own, centred by hand on M66, **When** a test turns
   Track on and reads for 300 s, **Then** it asserts the same as US4-S1.
3. **Given** the cadence rig on the near flank on M66 centred by hand at frames every 6 s,
   Track holding for 150 s, **When** a test pushes the simulated mount 6′ down by hand
   (`push_by(0.0, -0.1)`) and reads until `track.push.state` is `following`, **Then** it
   asserts that `track.state` is `tracking` at every read, that the follow comes at least
   5 s and at most 60 s after the push, that the place followed is within 60″ of the true
   eyepiece then and at least 300″ from M66, and that 20 s later the epochs are one more
   than before the push.
4. **Given** the play-measured rig on the near flank on M66 centred by hand at frames every
   6 s, Track holding for 150 s, **When** a test stops the node's frames, pushes the mount
   10′ down by hand 1 s later, reads the true eyepiece 0.2 s after the push, starts the
   frames 30 s after they stopped and reads until `track.push.state` is `following`,
   **Then** it asserts that `track.state` is `tracking` at every read, that the follow
   comes at most 30 s after the frames started, that the place followed is within 60″ of
   that eyepiece, and that 20 s later the epochs are one more than before the push.
5. **Given** the play-measured rig on the far flank on M66 centred by hand at frames every
   2 s and every 6 s, each on a rig of its own, **When** a test stops the node's frames 15 s
   after Track on, starts them 120 s after they stopped and reads for 120 s, **Then** it
   asserts that no read has a `track.push` key, that `track.state` is `tracking` at every
   read, that from 60 s after the frames started the true eyepiece is within 60″ of M66,
   and that the epochs at the end are those when Track went on.
6. **Given** the docs rig, **When** a test reads the README and the glossary, **Then** it
   asserts that the README holds each of FR-017's sentences word for word and that the
   glossary's **Followed push** entry holds FR-018's sentence word for word.

### User Story 5 - A stack says when its subs are shortened, and judges the limit over its own span (Priority: P2)

As the owner, I need a stack of a set count to be held only to the field rotation of its
own span, and the page and MCP to say when steering shortened its subs.

**Why this priority**: The field night's ladder ran 7.5 s subs where 15 s to 30 s were
asked, and nothing said so once the stack ended.

**Independent Test**: `crates/finder/tests/motion/steering_stack.rs` and
`crates/finder/tests/motion/steering_cap.rs` (new tests). During development,
`cargo nextest run -p finder --locked --test motion -E 'test(/^steering_stack::/) |
test(/^steering_cap::/)'`.

**Acceptance Scenarios**:

1. **Given** the rig of `crates/finder/tests/motion/steering_cap.rs:335` on M42, **When**
   a test asks the tracker's `longest_exposure_over_s` for the turn of
   `crates/finder/tests/motion/steering_cap.rs:336` over 600 s and over 3600 s, **Then** it
   asserts that the first equals the smallest of the turn over the test's own rotation at
   now, at each whole minute to 10 minutes and at now plus 600 s, within the file's
   relative tolerance, that it is larger than the tracker's `longest_exposure_ahead_s`
   for that turn, and that the second equals `longest_exposure_ahead_s` exactly.
2. **Given** the span rig, **When** a test starts a stack of 8 (`POST /api/imaging/stack`
   `{"subs":8}`) and reads until its first sub is saved, **Then** it asserts that the
   sub's exposure is 15 s, that the stack view has no `shortened` key and that the
   steering view's `limited` is false.
3. **Given** the span rig, **When** a test starts a stack with no count, reads until its
   first sub is saved and then stops it, **Then** it asserts that the sub's exposure is
   7.5 s, that the steering view's `limited` is true while the stack runs, and that the
   stack view's `shortened` is `{"asked_s":15.0,"taken_s":7.5}` at every read from the
   first sub to after the stop, MCP `get_stack`'s structured content included.
4. **Given** the span rig, **When** a test starts a stack of 100 and reads until its first
   sub is saved, **Then** it asserts that the sub's exposure is 7.5 s and the stack view's
   `shortened` is `{"asked_s":15.0,"taken_s":7.5}`.
5. **Given** the docs rig, **When** a test reads the README, **Then** it asserts that it
   holds the text `the field rotation of the stack's own span` and the text `shortened`.

### User Story 6 - Track's readout shows distance beside scatter, and its tracking offset (Priority: P2)

As the owner, I need Track's readout to tell a steady offset from scatter, and to show the
noise, the dead zone and the rate trim it is using.

**Why this priority**: A 21″ "rms" on the field night was a steady offset.

**Independent Test**: `crates/finder/tests/motion/tracking/routes.rs` (new tests). During
development, `cargo nextest run -p finder --locked --test motion -E
'test(/^tracking::routes::/)'`.

**Acceptance Scenarios**:

1. **Given** the readout rig, **When** a test hands the session's tracker pointings at
   (12, −9), (14, −9), (10, −9), (12, −7) and (12, −11), one second apart, **Then** it
   asserts that `GET /api/session`'s `track.readout` reads `distance_arcsec` 15.0,
   `scatter_arcsec` the square root of 3.2 and `rms_arcsec` the square root of 228.2, each
   within 1e-9.
2. **Given** the readout rig after US6-S1's pointings, **When** a test reads
   `GET /api/session` and the session's tracker, **Then** it asserts that
   `track.readout.tracking_offset` is a two-element array equal to the tracker's
   `tracking_offset` within 1e-12, and that `track.readout.dead_zone_arcsec` equals the
   tracker's `dead_zone_arcsec`.
3. **Given** the readout rig with one pointing handed over, **When** a test reads
   `GET /api/session`, **Then** it asserts that `track.readout` has no `noise_arcsec` key
   and that `dead_zone_arcsec` is 1.6 within 1e-9.
4. **Given** the docs rig, **When** a test reads the README, **Then** it asserts that it
   holds the text `distance_arcsec`, the text `scatter_arcsec` and the text
   `tracking_offset`.

### User Story 7 - The page shows distance, scatter and a shortened stack (Priority: P3)

As the owner, I need the page to show Track's distance and scatter beside its RMS, and to
say when a stack's subs were shortened.

**Why this priority**: The words reach the observer; the logic is US5's and US6's.

**Independent Test**: `crates/finder/web/src/components/TrackHoldsCentre.test.tsx`, new.
During development, `npx vitest run src/components/TrackHoldsCentre.test.tsx` in
`crates/finder/web`.

**Acceptance Scenarios**:

1. **Given** `TrackControl` rendered with a tracking session whose `track.readout` has
   `distance_arcsec` 21.34 and `scatter_arcsec` 2.76, **When** a test reads the Track
   region, **Then** it asserts that the term `Distance (last minute)` is followed by
   `21.3″`, the term `Scatter (last minute)` by `2.8″`, and that the term `Tracking error
   (RMS, last minute)` is still shown.
2. **Given** `TrackControl` rendered with the recorded `tracking` session
   (`crates/finder/web/src/test/fixtures/session-track.json`), **When** a test reads the
   Track region, **Then** it asserts that neither `Distance (last minute)` nor `Scatter
   (last minute)` is shown.
3. **Given** `StackBlock` rendered with a stack view whose `shortened` is
   `{"asked_s":15,"taken_s":7.5}`, **When** a test reads the block, **Then** it asserts
   that it shows the text `Subs 7.5 s, shorter than the 15 s asked, to keep corner stars
   round`, and that the same block with no `shortened` key shows no text `shorter than`.
4. **Given** `ImagingSolveBlock` rendered with a relation whose `held` is true, **When** a
   test reads the block, **Then** it asserts that it shows no text `waits until Track is
   off`.

### Edge Cases

- **An aim point that moves while the subs steer.** The finder camera corrects nothing
  during a stack (`crates/finder/src/tracking.rs:713`), so a measured aim point applied
  then moves nothing until the stack ends; the subs held the target at the set point, so
  the finder camera then finds it at the new aim point.
- **An aim point that moves while the finder camera steers a stack** (steering off). The
  target moves to the new centre at no more than 10″ a second (FR-003); the stack
  registers the shift. 032's 10″ step (FR-026) keeps small medians from moving it at all.
- **A measured aim point more than 5′ from the old one.** The push check is disarmed until
  a pointing within 5′ (038 FR-001), so it is corrected, gradually, and never followed.
- **A centring with a measured aim point.** The aim point stays (FR-002); a centring step
  that fell short leaves the target off by the shortfall, which the finder camera then
  corrects at the measured centre, instead of writing it into the aim point.
- **Forget aim point (062).** It clears the aim point and the centring mark as today; the
  next centring re-takes it (no measured aim point).
- **The first pointings of a Track run.** With fewer than five pairs, the dead zone is two
  counts; a followed push, a nudge's or a centring's step clear the pointings it is
  measured from (`forget`, `crates/finder/src/tracking.rs:1815-1825`).
- **A stack's claim that lapses.** The rate stays as the subs left it (036 FR-011): no
  integral moves; the step in the gap uses the dead zone in force.
- **A large error.** Reached at 10″ a second; the integral may meanwhile reach its 5 %
  limit and unwinds within about 20 s after (plan.md § Risks).
- **Slow frames (US4).** The proportional term is held to the next pointing and at most
  one measured interval, so at 8 s frames a tenth a second removes 80 % an interval and
  never overshoots.
- **No imaging camera.** `PUT /api/imaging/steering` refuses as today; Track's dead zone
  multiple stays 3.
- **073's restart** (spec A). While Track reads `restarting`, pointings correct nothing
  (073); after a restart the dead zone's pointings start again.

## Requirements *(mandatory)*

### Functional Requirements

**The aim point** (US1):

- **FR-001**: `Session::set_measured_aim` SHALL apply a measured aim point at once whether
  Track is on or off: persisted, `source` `measured`, in force for the next live pointing.
  While Track is on it SHALL also disarm the push check until a pointing within the
  threshold is handed over again, as `Session::set_aim` does
  (`crates/finder/src/session.rs:2132-2134`, 038 FR-001). There SHALL be no held aim
  point: `Session::held_aim`, the imaging view's `relation.held` and the application at
  the first live solve with Track off are removed, and aim readings are smoothed against
  the session's aim point. **Refs**: replaces 032 FR-036; changes 032 US4-S8; owner
  decision 1; owner approvals 1 and 3.
- **FR-002**: A centring's mark (057 FR-010) SHALL set the aim point only while the aim
  point in force is not a measured one; with a measured aim point the first live pointing
  after the centring SHALL clear the mark and change nothing. **Refs**: narrows 057
  FR-010 and its decision 3; owner decision 1 (b); owner approval 2.
- **FR-003**: Track's proportional correction from the finder camera's pointings SHALL
  never ask for more than 10″ a second on the sky: the two axes' correction rates, the
  azimuth's times the cosine of the target's altitude, form a vector that, when longer,
  SHALL be scaled down to that length. The lapsed step (036) and 036's own gap steps are
  unchanged. **Refs**: changes 015 FR-008; owner decisions 1 and 4.
- **FR-004**: Nothing else SHALL change in the aim point: 032's aim readings, window,
  outliers and 10″ step (FR-020 to FR-027), a tap and a reset (FR-022), 057's centring
  step and its refusals, 062's Forget aim point, and the imaging run's centring step,
  which turns Track off and on when a solve moves the aim point (037).
- **FR-005**: `crates/finder/README.md` SHALL say what FR-001 to FR-003 do, in plan.md
  § The aim point's words, and drop the held aim point's sentence; `GLOSSARY.md`'s
  **Centring from an imaging solve** entry SHALL say the re-take happens only while the
  relation has measured no aim point, in plan.md's words.

**The dead zone** (US2):

- **FR-006**: The tracker SHALL measure the finder camera's noise from the pointings it
  was handed in the last 60 s: for the n pairs of successive pointings at most 10 s apart,
  the square root of the sum of the squared east and north differences over 4n, in
  arcseconds, with at least five pairs; with fewer, no noise. Pointings the tracker
  forgets (`forget`) do not count. Its state SHALL carry `noise_arcsec`.
- **FR-007**: The dead zone SHALL be the larger of the multiple times that noise and two
  counts of the mount's coarser axis (2 × 1,296,000 over the smaller of the two axes'
  counts a revolution, in arcseconds); with no noise, those two counts. A pointing whose
  error is shorter than the dead zone SHALL move no proportional term, nor make a lapsed
  step. The tracker's state SHALL carry `dead_zone_arcsec`. **Refs**: replaces 015
  FR-008's "it SHALL ignore errors under 10″"; owner decision 3.
- **FR-008**: The tracking offset SHALL take 0.6/60 of the axis error of every pointing
  handed over with a measured interval, inside the dead zone or outside it, held to 5 %
  of the sidereal rate, except while a stack's claim has lapsed (036 FR-011). **Refs**:
  replaces 015 FR-008's "Inside that deadband, the held integral SHALL keep applying but
  SHALL NOT be updated"; owner decision 3; owner approvals 4 and 5.
- **FR-009**: The multiple SHALL be a steering setting, `dead_zone`, a number from 1 to
  10, 3 at every start and run-only. `PUT /api/imaging/steering` and MCP's `set_steering`
  SHALL accept it as they accept `smear_px`, refusing a number out of range with `the
  dead zone must be a number from 1 to 10` and changing nothing; the steering view SHALL
  carry it; it SHALL reach a running Track at once and every Track started later.
  **Refs**: changes 036 FR-019 (five settings); owner decision 3; owner approval 8.
- **FR-010**: The backlash measurement SHALL keep its settled band of 10″
  (`crates/finder/src/tracking.rs:1158-1159`), under its own name. `crates/finder/README.md`
  SHALL say what FR-006 to FR-009 do, in plan.md § The dead zone's words.

**The trim** (US3):

- **FR-011**: Outside the dead zone, the proportional term SHALL be a rate of a tenth of
  the axis error each second, against it, held until the next pointing and at most one
  measured interval, in place of 015's 0.6 of the error over one interval, and capped by
  FR-003. **Refs**: changes 015 FR-008; owner decision 4; owner approval 6.
- **FR-012**: A followed push SHALL keep clearing the proportional term, the previous
  pointing and the pointings the noise is measured from, and keep the tracking offset
  (038 FR-004), so no correction pulls toward the place left. `crates/finder/README.md`
  SHALL say what FR-011 does, in plan.md § The trim's words. **Refs**: 038 FR-004; the
  owner, 2026-11-16 and 2026-11-28.

**The push check at slow frames** (US4, folded from 061):

- **FR-013**: Over the push threshold, a live pointing handed to
  `Session::track_live_pointing` while the check runs SHALL open a push only when its
  distance from the place the tracker holds exceeds the distance of the last live
  pointing seen (FR-014) from that same place by more than the larger of the sidereal
  rate, 15.041″ a second, times the time between the two pointings, at most 5′, and the
  play the gears took up between them (FR-015), plus 1′. Otherwise the session SHALL hand
  the tracker the error scaled down to 5′ when longer, mark no slip and leave the push
  state as it was. With no pointing seen before, it SHALL open the push as today.
  **Refs**: changes 038 FR-001, FR-002 and FR-007; 061 FR-001 and decisions 1 (a) and 2
  (i).
- **FR-014**: The session SHALL keep, in the Track run only, the J2000 place and console
  time of the last live pointing the check read while the tracker's `checks_push` was
  true, and each axis's play still to take up then. The play taken up between two
  pointings SHALL be, for each axis, that at the first less that at the second, at least 0,
  joined on the sky as the sides of a right angle (the azimuth's times the cosine of the
  second pointing's altitude), and 0 while either axis's play is not measured at either
  pointing. **Refs**: 061 FR-002.
- **FR-015**: The tracker SHALL answer each axis's play still to take up
  (`Tracker::untaken_play_deg`): the play 015's backlash measurement keeps for it less the
  axis's travel one way since Track began, since it last drove the other way or since a
  keyhole slew, counted from each rate it sends, each take-up (the whole play) and each
  nudge's step, never below 0, and none while its play is not measured. Its rates,
  take-ups, measurements and states SHALL NOT change. **Refs**: 061 FR-009.
- **FR-016**: Nothing else in the push check SHALL change: the 5′ threshold and its
  arming, the still stretch of 1′ held 5 s and the follow, the 10 s after a follow, the
  slip mark of a push that opens, 055's quiet window and refusals, and 072's `here` runs.
  **Refs**: 061 FR-003.
- **FR-017**: `crates/finder/README.md` SHALL hold plan.md § The push check's sentences,
  word for word with their line breaks free. **Refs**: 061 FR-007's Track sentences.
- **FR-018**: `GLOSSARY.md`'s **Followed push** entry SHALL read, word for word with its
  line breaks free, plan.md § The push check's glossary sentence, and keep its `_Avoid_`
  line. **Refs**: 061 FR-008.

**The stack's span** (US5):

- **FR-019**: The exposure a stack holds SHALL be halved until it is no longer than the
  shortest field-rotation limit from now through the stack's span: its count of subs times
  the exposure asked, when it has a count, else the hour ahead. `Steered` SHALL gain
  `longest_exposure_over_s(turn, span_s)`, whose default answers `longest_exposure_ahead_s`;
  the tracker's SHALL answer the shortest of its answers for now, each whole minute of the
  span and the span's end, and `longest_exposure_ahead_s` SHALL be that over 3600 s.
  **Refs**: changes 036 FR-017 and FR-018; owner decision 5.
- **FR-020**: A stack whose exposure the steering shortened SHALL carry, in its view
  (`GET /api/imaging/stack`, the imaging view's `stack`, MCP `get_stack`), `shortened`:
  `{"asked_s":…,"taken_s":…}`, from its first sub to its end and after it; absent
  otherwise. The steering view's `limited` SHALL read as 036 FR-018 has it.
- **FR-021**: `crates/finder/README.md` SHALL say what FR-019 and FR-020 do, in plan.md
  § The stack's span's words.

**The readout** (US6):

- **FR-022**: While tracking, `track.readout` SHALL also carry `distance_arcsec`, the
  length of the mean east and north error of the last 60 s; `scatter_arcsec`, the RMS of
  those errors about that mean; `noise_arcsec` when the tracker has one;
  `dead_zone_arcsec`; and `tracking_offset`, the tracker's extra rate on each of the
  mount's two axes, in the order it describes them, in arcseconds a second. `rms_arcsec`
  SHALL stay as it is. **Refs**: extends 015 FR-016.
- **FR-023**: `crates/finder/README.md`'s Track paragraph and `crates/finder/src/api.rs`'s
  module paragraph SHALL name the new keys, in plan.md § The readout's words.

**The page** (US7):

- **FR-024**: Track's readout SHALL show `Distance (last minute)` and `Scatter (last
  minute)`, each to one decimal with `″`, beside its existing rows, when the readout
  carries those keys, and nothing new otherwise.
- **FR-025**: The stack block SHALL show `Subs {taken} s, shorter than the {asked} s asked,
  to keep corner stars round` while the stack view carries `shortened`.
- **FR-026**: The solve block SHALL no longer show `The measured aim point waits until
  Track is off.` The page's red-only night rule is unchanged: the new text uses the
  block's existing classes.

### Key Entities

- **The aim point in force**: the session's `aim`, tapped or measured; with D1, measured
  readings apply at once.
- **The dead zone**: the multiple times the finder camera's noise, never under two
  counts; the tracker's `dead_zone_arcsec`.
- **The trim**: the tracking offset learned from every pointing and the proportional rate
  outside the dead zone, capped at 10″ a second on the sky.
- **The last pointing seen** (US4): a place, a time and each axis's untaken play, in the
  Track run.
- **A stack's span**: its count of subs times the exposure asked.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the centring rig, a measured aim point 240″ off is in force within 2 s of
  its solve, moves the telescope no more than 60″ in 5 s, and brings the imaging camera
  within 25″ of M42 within 120 s, with no push and no slip (US1).
- **SC-002**: On the PI rig, a noise of 1″ gives a 3″ dead zone and a noise of 0.2″ the
  two-count floor of 1.6″; errors inside it move no proportional term (US2).
- **SC-003**: No correction is longer than 10″ a second on the sky plus the offset's 5 %
  limit; a 1 % fast mount is held within 20″ RMS (US3).
- **SC-004**: At frames 2 s to 8 s apart, Track holds M66 for 300 s with no push read, and
  a real 6′ push is followed within 5 s to 60 s with one more epoch (US4).
- **SC-005**: A stack of 8 × 15 s whose span's limit is 63 s takes 15 s subs; one shortened
  says so in its view to its end (US5).
- **SC-006**: The readout's distance, scatter and RMS agree with the test's own arithmetic
  to 1e-9 (US6), and the page shows them (US7).

## Assumptions

- The relation's aim readings are as good as 032 holds them (1.5 px on the simulator).
- 073 lands first; its endings and restart are kept, and this spec's edits to the same
  functions are re-anchored on its code (plan.md § Where B and A touch the same code).
- The page's TrackControl, StackBlock and ImagingSolveBlock are as 069 and 070 left them;
  073's US6 adds words beside them.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005]
  concurrent_with: [US5]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/tracking.rs, crates/finder/src/session.rs]}
  implements: [FR-006, FR-007, FR-008, FR-009, FR-010]
  concurrent_with: [US5]
US3:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/finder/src/tracking.rs, crates/finder/tests/motion/tracking/pi_loop.rs]}
  implements: [FR-011, FR-012]
  concurrent_with: [US5, US6]
US4:
  depends_on: []
  depends_on_merged: [US3]
  consumes: {US3: [crates/finder/src/tracking.rs]}
  implements: [FR-013, FR-014, FR-015, FR-016, FR-017, FR-018]
  concurrent_with: [US5, US6]
US5:
  depends_on: []
  consumes: {}
  implements: [FR-019, FR-020, FR-021]
  concurrent_with: [US1, US2, US3, US4, US6]
US6:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/finder/src/tracking.rs::State]}
  implements: [FR-022, FR-023]
  concurrent_with: [US3, US4, US5]
  persona: ergo-implementer
US7:
  depends_on: []
  consumes: {}
  implements: [FR-024, FR-025, FR-026]
  persona: ergo-implementer
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`, and each edge is
a merge edge naming what the later story uses. Seven stories, width 3 (US1, US5 and US7 at
the start), longest chain 4 (US1 → US2 → US3 → US4), fan-out 2 at most (US2). The edges:

- **US2** rewrites the loop's dead-zone test and integral inside US1's capped
  `Shared::pointing`, and stores its setting in the session after US1's `session.rs`.
- **US3** replaces US2's proportional law inside the same function and adds its tests
  to the `pi_loop.rs` US2 extended.
- **US4** adds the play's travel to US3's `tracking.rs`, and its scenarios hold Track
  under US3's law; its `session.rs` follows US1's and US2's through the chain.
- **US6** reads US2's `noise_arcsec` and `dead_zone_arcsec` from the tracker's `State`.
- **US5** (the stack's span) and **US7** (the page) use no code of another story: US7
  reads the readout's, stack's and relation's keys as data written in its test.

Pairs that may build side by side and share a file: US5 with US1, US2, US3 or US4 on
`crates/finder/src/tracking.rs` (US5 only the exposure limit, `crates/finder/src/tracking.rs:580-620`
and the `Steered` impl, far from the loop) and on `crates/finder/README.md` (its own
section); US6 with US3 or US4 on `crates/finder/src/session.rs` (US6 only the readout,
`crates/finder/src/session.rs:101-109` and `crates/finder/src/session.rs:236-282`) and the
README's Track paragraph. They declare `concurrent_with` above, both ways, and plan.md
§ Refinement Record gives each later write disposition `concurrent`. US7 writes only page files; no story writes
`crates/finder/web/dist` (#525). Every story is under 85 % of the 64 KiB line (plan.md
§ Plan traps 1), the largest US1.

Builders: US6 and US7 carry `persona: ergo-implementer` and build on Ergo; US1 to US5 build
on Sol. The Sol-only list (US1 to US4) is the owner's call (plan.md § Builders); US5 is
either, placed on Sol so that no wave readies more than two Ergo stories. Ready stories
start in this file's order of user stories, so US1, the critical chain's head, takes the
Sol lease first, and US5 builds while US1 tests and queues.
