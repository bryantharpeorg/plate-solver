---
state: ready
depends_on_landed: ["015-tracking", "021-chart-orientation", "027-finder-tests-by-system", "028-finder-tests-do-less", "032-imaging-solve-and-aim-point", "035-live-stack", "036-tracking-from-subs", "038-track-follows-a-push", "040-stack-waits-for-steady", "055-nudge-arrows-follow-the-frame", "057-imaging-solve-centres-the-target", "060-goto-and-track-follow-a-planet", "062-console-keeps-a-setup-checklist", "063-console-pages-share-a-frame", "066-one-focus-button-follows-a-star", "067-goto-lands-where-it-measures", "068-stack-keeps-solved-subs-and-cores", "069-observe-shows-one-target-first", "070-image-holds-the-run-first", "072-console-tracks-here-and-serves-the-stack", "073-faults-stop-safely-and-say-so"]
---
# Drafted 2026-12-08 by the plate-solver operator seat's spec agent at the owner's ask, as
# spec B of the seat's triage of the field night of 2026-12-07, which the owner agreed on
# 2026-12-08 (order A, B, C, E, D, then 064), from the owner's grooming of the tracking
# queue on 2026-12-05 (three parts: the aim fix, the dead zone from the finder camera's
# noise, the continuous rate trim), the owner's note on longer subs of 2026-12-08, the
# field night's report (R1, R3, R4, N17, N18) and the parts of the held spec 061 the owner
# asked on 2026-12-06 to fold here ("drop the goto, and fold the tracking parts that make
# sense"). Drafted against `main` at 17760f7a and re-anchored on 2026-12-09 on `main` at
# d1b2265a, where 073 (spec A, faults stop safely) has landed in full: every `path:line`
# here was read at d1b2265a. Nothing was built or run: there is no probe build (the owner,
# 2026-12-04); the field night's logs were read and measured (Clarifications). 073 edited
# the same tracking loop; plan.md § Where B and A touch the same code says what it left on
# `main` and where each story's edits go beside it. The owner answered the decisions below
# on 2026-12-08, and that section's place 8 on 2026-12-09 (accepted, said in US1's README).
# Folded on 2026-12-08 by the same agent with the seat's decisions on cynical review round
# 1 (1 blocker, 6 major, 12 minor, 3 lens C, all taken): a measured aim point more than 5′
# away is held as today, an aim change never touches a push, the noise is a median, the
# proportional term is held at most 6 s, a centring refuses after the aim point moved, the
# re-take reads a mark of its own, and the dead zone's multiple is a session value.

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

### Session 2026-12-08 (the code, re-read at d1b2265a; the field night's logs; the owner's notes)

- **What Track holds today, read at d1b2265a.** The finder camera's live solve is turned
  into a pointing at the session's aim pixel (`crates/finder/src/session.rs:2144-2149`),
  and Track corrects the error between that pointing and the place it holds
  (`crates/finder/src/session.rs:1527`, `crates/finder/src/tracking.rs:729-818`). The aim
  pixel changes in three ways:
  1. A tap or a reset (`Session::set_aim`, `crates/finder/src/session.rs:2266-2286`).
  2. A measured aim point from an imaging solve (`Session::set_measured_aim`,
     `crates/finder/src/session.rs:2293-2313`), which is **held back while Track is on**
     (032 FR-036: `held_aim`, `crates/finder/src/session.rs:2296-2299`), shown as
     `relation.held` (`crates/finder/src/imaging/relation.rs:197-199`), and applied at
     the first live solve with Track off (`crates/finder/src/session.rs:2078-2091`).
  3. **A centring's re-take** (057 FR-010): after Centre, the first steady live pointing
     within `AGE_S` (60 s, `crates/finder/src/centre.rs:20-23`, marked at
     `crates/finder/src/centre.rs:178`) sets the aim pixel to where the place Track holds
     lies in that frame (`crates/finder/src/session.rs:2096-2140`), as if the step had
     landed, whatever aim point was in force.
- **The loop today** (015 FR-008). Below 10″ (`DEADBAND_ARCSEC`,
  `crates/finder/src/tracking.rs:42`, judged at `crates/finder/src/tracking.rs:791`)
  nothing moves: no proportional term and no integral. At or above it, a proportional
  rate of 0.6 of the error spread over one frame interval
  (`crates/finder/src/tracking.rs:798`, held until `proportional_until`,
  `crates/finder/src/tracking.rs:789`) and an integral step of 0.6/60 of the error
  (`crates/finder/src/tracking.rs:799-804`), held to 5 % of the sidereal rate
  (`crates/finder/src/tracking.rs:97`). While a stack's claim has lapsed, the error is a
  step of 0.6 of it made in the next gap instead (`crates/finder/src/tracking.rs:795-796`),
  and no integral moves. While the subs steer, the finder camera corrects nothing
  (`crates/finder/src/tracking.rs:773`); 036 steps half a sub's error in each gap and
  trims the rate by 0.3 of the measured drift, but only when the steps between two subs
  stayed under twice its own dead band (`crates/finder/src/tracking.rs:1369-1370`). The
  backlash measurement reads the same 10″ as its settled band
  (`crates/finder/src/tracking.rs:1272-1273`). Since 073, while Track reads `restarting`
  after a lost link or a mount error, the tracker keeps each pointing as its
  `restart_pointing` and returns before all of this (`crates/finder/src/tracking.rs:749-758`):
  it corrects nothing and adds the pointing to no sample.
- **`limited` today** (036 FR-018). A stack's first gap halves the exposure asked until
  it fits the shortest field-rotation limit of the hour ahead
  (`crates/finder/src/imaging/steering.rs:191-200`, `crates/finder/src/tracking.rs:635-670`,
  `LIMIT_AHEAD_S` at `crates/finder/src/tracking.rs:66`), and the steering view's
  `limited` reads true while that stack holds it (`crates/finder/src/imaging/steering.rs:789`).
  `release` clears it when the stack ends (`crates/finder/src/imaging/steering.rs:677-695`).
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
    stale aim: 036 steers to the place Track holds (`crates/finder/src/imaging/steering.rs:638-642`).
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
- **What part 1 replaces** (owner decision 1). 032 FR-036 reads: "While Track is on (the
  session's `track.wanted` is true), `Session::set_measured_aim` SHALL hold the aim point
  back: the session's `aim` and `session.json` SHALL stay as they are,
  `Session::held_aim` SHALL answer it, the imaging view SHALL carry `relation.held` true,
  and aim readings SHALL be smoothed against it as the aim point in force. The first live
  solve the session records with Track off SHALL apply it, before that solve's pointing is
  taken, as FR-022 applies an aim reading. A tap or a reset SHALL drop it, and it SHALL not
  be stored. So the main telescope moves no further in the 5 s after an aim reading taken
  while Track is on than Track alone moves it (US4-S8, owner decision 25). No line of 015's
  tracker or of Track's routes changes." It was made because a measured aim point applied
  at once handed 015's loop its whole step (about 2300″ in half a second on the simulator)
  or, past 5′, read as a push. FR-001 replaces it for a measured aim point within 5′ (the
  push threshold) of the one in force, which applies at once and is reached under FR-003's
  cap, and keeps it for one farther away, which also a Track on that starts Track again
  (the page's Recenter) now applies. 032 US4-S8 (a move of about 3800″) reads as today.
  057 FR-010 (the re-take) is narrowed by FR-002 to a session whose aim point the relation
  has not measured.
- **R3** (a Centre before a stack). Not added: with part 1 the finder camera holds the
  relation's measured centre between stacks, so a stack opens where the subs will steer
  (the logs above). An imaging run still centres as it does today.
- **N18** needs no story: part 1 is its fix.
- **The 061 fold.** US1 (Track's own lag at slow frames is never read as a push) and the
  Track half of US3 (README and glossary) come here as US4, with 061's answered decisions
  1 (a) and 2 (i) (the owner, 2026-11-28 and 2026-12-06: "do as you rec"). Dropped: US2
  (a GoTo judging its landing at rest; 067 changed how a GoTo judges a landing) and the
  GoTo's README sentences. Checked against 062 to 073 at d1b2265a: the push check
  (`crates/finder/src/session.rs:1527-1703`) and the tracker's sends are as 061 read
  them, with 073's `restarting` branch ahead of the check and 073's bounded mount calls
  around the sends (plan.md § Where B and A touch the same code, places 4 and 7); 072's
  `here` runs go through the same check. The finder camera's noise (about 1″) is small
  beside the rule's 1′ margin.
- **Hand pushes stay uncounted** (owner decision 2; the triage's D5): Track follows a push
  by solving (038); encoders stay off (014).
- **Sky terms, mount-neutral.** Every rule here is on the sky or in the mount's own counts
  a revolution; axis rates are turned to the sky as the tracker turns them (`axis_frame`,
  `crates/finder/src/tracking.rs:963-982`), and nothing names an altitude-azimuth mount.

### Session 2026-12-08 (cynical review round 1, folded with the seat's decisions)

- **An aim change never touches a push** (finding 1). The draft disarmed the push check on
  every measured aim point, which ended a moving or followed push and pulled it back
  (`crates/finder/src/session.rs:1596-1616`). Now no aim change disarms it, a measured aim
  point more than 5′ away waits as FR-036 has it, and two scenarios hold a push through
  a reading (US1-S4, US1-S5).
- **The noise is a median** (finding 2): of the distances between successive pointings,
  and the pairs are cleared when the aim point changes, so the capped approach and a jump
  do not inflate the dead zone (US2-S9).
- **The proportional term is held at most 6 s** (finding 3), so no pointing moves the
  telescope by more than 015's 0.6 of its error, at any interval between solved pointings
  (US3-S4, US3-S5).
- **A centring refuses after the aim point moved** (finding 4): its step is the solve's,
  made from where the telescope is now, so an aim point applied after the frame began
  would be corrected twice (US1-S9).
- **The re-take reads a mark of its own** (finding 5): whether the relation measured the
  aim point, not whether any measurement did (US1-S8).
- **The dead zone's multiple is a session value** (lens C 20): one copy, on
  `min_alt_deg`'s path (`PUT /api/session`, MCP `set_session`).
- **Finding 7** was answered by a model (plan.md § What was read): both paces keep
  night.rs's and the keyhole's bounds with wide margin; (a) stays the recommendation.

### Session 2026-12-08 (the owner's answers)

- Q: D1 (the aim point)? → A: (a), a measured aim point within 5′ at once under the cap, a
  farther one held until Track is off or a Track on.
- Q: D3 (the dead zone)? → A: (a), three times the finder camera's live noise.
- Q: D4 (the pace)? → A: (a), a tenth of the error a second, held at most 6 s.
- Q: D5 (the span of a counted stack)? → A: (a), its own span.
- Q: D2, the Sol-only list (US1 to US4) and approvals 1 to 7? → A: "Yes, as recommended". The
  spec flips after 073 lands and this trio is re-anchored on it.

### Session 2026-12-09 (the owner's answer on place 8)

- Q: Place 8 (plan.md § Where B and A touch the same code): a measured aim point applied
  during 073's restart, or one Track is still bringing in at the fault, can carry the
  restart's pointing past 5′, so the restart holds where the telescope was left and an
  imaging run ends `pushed_away`. Accept it and say so in the README, hold aim points while
  Track restarts, or read a restart's pointing by US4's growth rule? → A: (a), accept it
  and say so in the README (US1).

## Owner decisions

Five decisions, each with the seat's recommendation first. The owner answered all five as
recommended on 2026-12-08 (Clarifications), and the trio is written to those answers.

1. **D1: Track's aim point is the imaging camera's centre as last measured, reached
   gradually** (US1; FR-001 to FR-005). (a) **A measured aim point within 5′ (the push
   threshold) of the one in force applies at once, Track on or off, and Track reaches it
   at no more than 10″/s on the sky; one farther away waits while Track is on, as 032
   FR-036 holds it today, until Track is off or a Track on starts Track again (the page's
   Recenter); an aim change never ends a moving or followed push and never disarms the
   push check; 057's re-take stays until the relation has measured an aim point; a
   centring refuses after the aim point moved.** (b) As (a), but a move over 5′ waits
   until Track is off only (FR-036 as it is). (c) Every measured aim point at once with the
   push check disarmed (the first draft): refused by review, since it pulls a push back.
   (d) Keep the hold for every move (today). **Recommendation: (a).** It meets the 11-17
   concern (no step at once, no false push) and the 11-29 one (no shortfall written over a
   measurement); 032 US4-S8 reads as today.
2. **D2: hand pushes stay uncounted** (the triage's D5). **Recommendation: keep.**
   Nothing to build.
3. **D3: the dead zone is three times the finder camera's own noise, measured live** (US2;
   FR-007 to FR-011). (a) **The multiple times the noise of the last minute's pointings,
   from the median distance between successive pointings, never under two counts of the
   mount's coarser axis; the multiple a session value, 3 unless set, from 1 to 10.** (b) A
   fixed 3″, settable. (c) Twice or four times the noise. **Recommendation: (a)**, what the
   owner agreed on 2026-12-05. On the review's model (0.55″ noise, 1.7 s frames) (a) holds
   0.62″ RMS in steady tracking and 7″ at 30 s after a 240″ aim move; (b) 1.41″ and 6.8″.
   On the 11-26 drift model, 2×, 3× and 4× gave 0.6″, 0.9″ and 1.3″ between subs against
   5.1″ for 015's law (model, not field data).
4. **D4: the pace of a correction** (US3; FR-003, FR-012). (a) **Outside the dead zone, a
   rate of a tenth of the error each second, held until the next pointing and at most
   6 s; never more than 10″/s on the sky, plus the rate learned; the rate learned at 015's
   pace (0.6/60 of each error) from every pointing while the subs do not steer.** (b) A
   fifth a second, held at most 3 s. (c) A twentieth a second. **Recommendation: (a).**
   On the fold's model of night.rs's first run (bound 30″) 015, (a) and (b) peak at 9.3″,
   8.6″ and 9.6″; a keyhole exit 150″ off is back within 60″ in 9.7 s (a) and 9.1 s (b),
   one 300″ off in 23.1 s and 22.5 s (bound 30 s); solved pointings 30 s apart hold 0.80″
   and 0.83″ RMS. On the 11-26 drift model at a 5″/s cap: (a) 0.91″ between subs and
   0.77″ of in-sub smear (90th percentile at 25 s), (b) 0.74″ and 0.74″ with two to three
   times the rate changes inside a sub, 015 5.1″ and 1.94″; a 60″ aim move peaks at
   5.8″/s against 23″/s. (b) settles an aim move sooner (0.5″ against 2.9″ at 45 s on the
   simulator's frames); (a) is gentler inside a sub.
5. **D5: the span a stack's exposure is judged over** (US5; FR-020). (a) **A stack with a
   count is judged over its own span, its count times the exposure asked; one without a
   count over the hour ahead, as today.** (b) Always the limit now, leaving the later
   limit to 040's pause. (c) As today. **Recommendation: (a).** The field night's 8 × 15 s
   step would have run at 15 s; a stack left running into the meridian still starts short.

The Sol-only list (plan.md § Builders) is the owner's call too.

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. Seven
existing tests are edited (approvals 1 to 7), each keeping its check's meaning or changing
it only as a decision says. No golden, recorded fixture, `scripts/ci/`, `.github/`,
`deny.toml`, `ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or `Cargo.lock` changes, no crate is
added and no proto changes. MCP's `set_session` takes `dead_zone` (approval 7). Line cites
are at d1b2265a; 073 changed none of the seven tests.

1. **A centring with a measured aim point keeps it** (US1, D1):
   `crates/finder/tests/motion/centre_aim.rs:40-41` and
   `crates/finder/tests/motion/centre_aim.rs:56-60`
   (`finder_return_keeps_the_centring_and_leaves_the_aim_for_track_on`, 057 US4-S1).
   From: one solve then the centring, and the session's aim within 1.0 px of the true
   eyepiece pixel. To: for the half with the frames running, a second solve before the
   centring, and the aim within 1.5 px of the true eyepiece pixel and equal to the imaging
   view's `relation.aim` within 1e-9; the half with the frames stopped as it is (1.0 px).
   Why: with the frames running the first solve measures the aim point, which D1 applies
   at once and which refuses a centring on that frame (FR-004); the aim point is then the
   relation's reading, which 032 holds to 1.5 px
   (`crates/finder/tests/motion/imaging_track.rs:189-198`). The re-take half is unchanged.
2. **No held reading within 5′** (US1, D1): `crates/finder/tests/motion/centre_aim.rs:95-110`
   (`track_off_keeps_the_centred_aim_instead_of_applying_the_held_reading`, 057 US4-S3).
   From: `held_aim()` is some after the solve; Track off leaves the centred aim. To:
   renamed `track_off_keeps_the_measured_aim`; after the solve `held_aim()` is none and the
   session's `aim` has `source` `measured`; a second solve, the centring, 30 s, Track off
   and 2 s, and the session's `aim` equals the one before Track off. Why: a reading 240″
   away applies at once (FR-001); "Track off changes no aim point" stays.
3. **Small errors move no proportional term, and the rate learns from them** (US2, D3):
   `crates/finder/tests/motion/tracking/pi_loop.rs:377-389`
   (`sub_ten_arcsecond_errors_leave_rates_at_feed_forward_and_offset_zero`, 015 US4).
   From: every error under 10″, the offset exactly 0 and every rate the feed-forward. To:
   renamed `errors_inside_the_dead_zone_move_no_proportional_term`; every error under 1.6″
   (two of the simulator's counts, the dead zone's floor); the offset at most 0.05″/s on
   each axis; every rate the feed-forward plus at most 0.05″/s. Why: D3 lets the rate learn
   inside the dead zone (015 FR-008 changed); no proportional term inside it stays.
4. **The held offset applies inside the dead zone** (US2, D3):
   `crates/finder/tests/motion/tracking/pi_loop.rs:425`
   (`held_integral_applies_in_deadband_is_clamped_and_clears_on_stop_and_restart`). From:
   `rig.tracker.pointing(3.0, 4.0)`. To: `rig.tracker.pointing(0.3, 0.4)`. Why: 5″ was
   inside 015's 10″ and is outside a dead zone of two of the simulator's counts (1.6″); a
   0.5″ error is inside every dead zone, so the check (the held offset, and nothing more,
   applies) is unchanged.
5. **The PI step's rotation and interval, at the new pace** (US3, D4):
   `crates/finder/tests/motion/tracking/pi_loop.rs:518`
   (`pi_rotates_equatorial_error_into_axes_and_uses_the_measured_interval`). From:
   `-0.6 * axis_error[i] / 2.0 + offset[i]`. To: `-0.1 * axis_error[i] + offset[i]`. Why:
   D4's proportional rate is a tenth of the error a second, held to the next pointing;
   the rotation, axis order, sign and sec(E) the test pins stay, and the integral line
   (`crates/finder/tests/motion/tracking/pi_loop.rs:506`) is unchanged.
6. **A lapsed claim's small error steps nothing** (US2, D3):
   `crates/finder/tests/motion/steering_claim.rs:702` (036's lapse test). From:
   `rig.tracker.pointing(3.0, 4.0)`. To: `rig.tracker.pointing(0.3, 0.4)`. Why: as
   approval 4; "an error inside the finder camera's dead zone makes no step" stays.
7. **`set_session` names `dead_zone`** (US2, D3): `crates/finder/tests/mcp/session_rotation.rs:34`
   and `crates/finder/tests/mcp/session_tools.rs:206`. From: `set_session changes only
   site, min_alt_deg and target`. To: `set_session changes only site, min_alt_deg,
   dead_zone and target`. Why: D3's multiple is a session value MCP sets; each test's
   refusal and its unchanged session stay.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The Rust scenarios run in `cargo nextest run`, the page's in its
  Vitest run. No scenario needs hardware or a network. Every Rust test runs under
  `#[tokio::test(start_paused = true)]`.
- **The centring rig** (US1, US2): `super::centre::Rig::new(17.0)`
  (`crates/finder/tests/motion/centre.rs:37`): the console and simulated scope node with
  live finder camera solves (frames every 200 ms), the imaging camera and its simulated
  solver, the session's target M42 and one sync. **Track on** is `rig.track_on()`; **a
  solve** is `rig.solve()` (`crates/finder/tests/motion/centre.rs:144`), an imaging frame
  taken and solved; **a centring** is `POST /api/imaging/centre` `{}` and `rig.rests()`;
  **the imaging camera's distance from M42** is `rig.off(m42())`, the simulator's imaging
  truth; **an aim N″ off** is the session's aim point set by `Session::set_aim` N″ from the
  simulator's true eyepiece pixel along 30° and Track on with 30 s of virtual time, the
  frames running, as `crates/finder/tests/motion/centre_aim.rs:11-26` sets it at 240″; **a
  push by hand of N′** is `rig.sim.push_by` of N′ in altitude. MCP tools are called on
  `crate::support::mcp::app(rig.state.clone(), "127.0.0.1")`.
- **The PI rig** (US2, US3): `Rig::new(rate_error)` of
  `crates/finder/tests/motion/tracking/pi_loop.rs:104`: a running Tracker on M42 over a
  simulated mount whose rates are recorded, with the test's own feed-forward
  (`crates/finder/tests/motion/tracking/pi_loop.rs:252-265`). **The correction** of a rate
  is the rate less that feed-forward, in arcseconds a second of axis. **The axis error** of
  an east and north error is the simulator's horizon transform differentiated at M42, as
  `crates/finder/tests/motion/tracking/pi_loop.rs:487-501` computes it. **On the sky**, a
  correction's first-axis part is multiplied by the cosine of M42's apparent altitude
  (`crates/finder/tests/motion/tracking/pi_loop.rs:73`). **The window after a pointing at
  t** is the rates recorded from t + 0.01 s to t + 1.99 s, as
  `crates/finder/tests/motion/tracking/pi_loop.rs:427` and
  `crates/finder/tests/motion/steering_claim.rs:447` read rates. The simulated mount counts
  1,620,000 a revolution on each axis (`crates/simulator/src/mount.rs:13`), so two counts
  are 1.6″. The noise of a run of distances d between successive pointings is the median
  of d divided by 2√(ln 2); for pointings alternating 1″ either side it is 1/√(ln 2),
  1.2011224″.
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
  `crates/finder/tests/motion/steering_stack.rs:43`, its steering's source set, as
  `crates/finder/tests/motion/steering_stack.rs:443-456` sets its own, to a tracker
  written in the test whose `longest_exposure_s` answers 63.0, whose
  `longest_exposure_ahead_s` answers 7.5, whose `longest_exposure_over_s` answers 63.0 for
  spans up to 600 s and 7.5 beyond, whose `gap` answers at once with no step, and whose
  other methods are the trait's defaults; the imaging exposure 15 s
  (`PUT /api/imaging/settings` `{"exposure_ms":15000}`). MCP tools are called on
  `crate::support::mcp::app(rig.state.clone(), "127.0.0.1")`.
- **The readout rig** (US6): the rig of
  `crates/finder/tests/motion/tracking/routes.rs`, tracking, then the node's frames
  stopped for 61 s of virtual time so that no live pointing is left in the last minute,
  its session's tracker fed by the test (`tracker.pointing`), as
  `crates/finder/tests/motion/tracking/routes.rs:331-345` feeds it.
- **The docs rig** (US1 to US6): `crates/finder/README.md`, `GLOSSARY.md` and
  `crates/finder/src/api.rs` read from `env!("CARGO_MANIFEST_DIR")`, each with every run
  of whitespace joined into one space, as `crates/finder/tests/console/model_docs.rs`
  reads them.
- **The page** (US7): components rendered with Vitest and Testing Library from session
  and stack objects written in the test.
- **Oracles.** The simulator's true directions, imaging truth and eyepiece pixel; M42's
  and M66's catalogue places; the test's own feed-forward, axis error and median; the
  spec's literal bounds (1.6″, 10″/s, 6 s, 0.1, 0.6/60) and words. No expected value is
  read from the code under test; US6-S2 checks that two views of the same value agree.

### User Story 1 - Track holds the imaging camera's measured centre, reached gradually (Priority: P1)

As the owner, I need Track to hold the target at the imaging camera's centre as the
console last measured it, whoever steers and between stacks too, and to get there
smoothly, so stacks open centred and a new measurement never jerks the telescope or
undoes a push I made.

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
4. **Given** the centring rig with an aim 600″ off, **When** a test makes a solve, then
   pushes the tube by hand 6′, reads every 100 ms until `track.push.state` is `following`
   and 30 s more, then turns Track off (`POST /api/track` `{"on":false}`) and reads for 5 s,
   **Then** it asserts that within 2 s of the solve the imaging view's `relation.held` is
   true and the session's `aim` equals the one set before it within 1e-9, that the follow
   comes at most 60 s after the push, that the place followed (`track.push`'s `ra_deg` and
   `dec_deg`) is at least 300″ from M42 and the session's `pointing` within 60″ of it 30 s
   after the follow, both by the test's own distance, and that within 5 s of Track off the
   session's `aim` has `source` `measured` and equals `relation.aim` within 1e-9.
5. **Given** the centring rig with an aim 120″ off, **When** a test pushes the tube by hand
   10′, at once makes a solve, and reads every 100 ms for 90 s, **Then** it asserts that a
   read has `track.push.state` `following`, that every read after the first such read has
   it too, and that the session's `pointing` is more than 400″ from M42, by the test's own
   distance, at every read from 30 s after the push.
6. **Given** the centring rig with an aim 240″ off, a solve and 120 s (the aim point now
   measured by the relation), then the finder camera's frames stopped
   (`rig.sim.stop_frames()`) and a push by hand of 2′, **When** a test makes a solve, a
   centring, starts the frames (`rig.sim.start_frames()`) and waits 30 s, **Then** it
   asserts that the session's `aim` equals the one read before the centring within 1e-9
   and that the imaging camera's distance from M42 is at most 25″.
7. **Given** the centring rig with a tapped aim point 390″ off and the frames stopped
   (`rig.displace(Cause::Aim, 390.0, 30.0)`), **When** a test makes a solve, a centring,
   starts the frames and waits 30 s, **Then** it asserts that the session's `aim` has
   `source` `measured` and lies within 1 px of the simulator's true eyepiece pixel, and
   that the imaging camera's distance from M42 is at most 25″.
8. **Given** the centring rig after US1-S7's steps, then the frames stopped and the
   finder camera's ring screws turned so that the true eyepiece pixel moves 120″ along 30°
   (`rig.sim.turn_ring_screws`), **When** a test makes a solve, a centring, starts the
   frames and waits 30 s, **Then** it asserts that the session's `aim` lies within 1 px of
   the simulator's new true eyepiece pixel and that the imaging camera's distance from M42
   is at most 25″.
9. **Given** the centring rig with an aim 240″ off, **When** a test makes a solve, reads
   `GET /api/session` until its `aim` has `source` `measured`, posts a centring `{}`, makes
   a second solve and posts a centring again, **Then** it
   asserts that the first answers 409 with the error `the aim point moved after imaging
   frame N: take another and solve it`, N the first solve's `frame_id`, and that the
   second answers 200.
10. **Given** the docs rig, **When** a test reads the README and the glossary, **Then** it
    asserts that the README holds the text `within 5′ of the one in force is in force from
    the next live solve`, the text `at no more than 10″/s on the sky`, the text `waits
    while Track is on` and the text `the aim point moved after imaging frame`, and no text
    `held back instead of applied`, and that the glossary holds the text `Once the
    relation has measured the aim point, a centring leaves it as it is`.

### User Story 2 - The dead zone follows the finder camera's own noise, and the rate learns inside it (Priority: P1)

As the owner, I need Track to ignore only what the finder camera cannot tell from noise,
and to keep learning the drift rate from every pointing, with the dead zone's multiple a
setting I can change from MCP and the page's routes.

**Why this priority**: 015's 10″ dead band made the field nights' altitude sawtooth.

**Independent Test**: `crates/finder/tests/motion/tracking/pi_loop.rs` (new tests), a unit
test in `crates/finder/src/tracking.rs`, and `crates/finder/tests/motion/dead_zone.rs`,
new. During development, `cargo nextest run -p finder --locked --test motion -E
'test(/^tracking::pi_loop::/) | test(/^dead_zone::/)'` and `cargo nextest run -p finder
--locked --lib tracking`.

**Acceptance Scenarios**:

1. **Given** the PI rig with no rate error, **When** a test hands the tracker 21 pointings
   2 s apart whose east error alternates +1″ and −1″ and whose north error is 0, **Then**
   it asserts that the tracker's `noise_arcsec` is 1.2011224 and its `dead_zone_arcsec`
   3.6033672, each within 1e-6, and that every correction recorded after the first
   pointing is at most 0.05″/s on each axis.
2. **Given** the PI rig with no rate error, **When** a test hands the tracker 21 pointings
   2 s apart whose east error alternates +0.2″ and −0.2″, **Then** it asserts that
   `noise_arcsec` is 0.2402245 within 1e-6 and `dead_zone_arcsec` 1.6 within 1e-9 (two
   counts of 1,620,000 a revolution: 2 × 1,296,000 / 1,620,000).
3. **Given** the PI rig with no rate error, **When** a test hands the tracker ten pointings
   2 s apart each 1.0″ east and 0″ north, **Then** it asserts that the tracking offset on
   each axis is −0.6/60 × 9 times the axis error of (1, 0) within 0.002″/s, and that every
   correction in the window after each pointing from the second is within 0.002″/s of the
   offset read just after that pointing.
4. **Given** the PI rig with no rate error and 21 pointings alternating ±1″ east (a dead
   zone of 3.6″), **When** a test hands the tracker a pointing at (2.5, 0) and 2 s later one
   at (4.0, 0), **Then** it asserts that every azimuth correction in the window after
   (2.5, 0) is within 0.05″/s of the tracking offset, and that one in the window after
   (4.0, 0) differs from it by more than 0.1″/s.
5. **Given** the PI rig with no rate error, **When** a test hands the tracker eight
   pointings 12 s apart alternating ±1″ east, and then 21 pointings 2 s apart alternating
   ±1″ east followed by `rig.tracker.follow` at M42's own place, **Then** it asserts that
   after the eighth and again after the follow `noise_arcsec` is `None` and
   `dead_zone_arcsec` is 1.6 within 1e-9.
6. **Given** the dead zone's floor (`tracking::dead_zone_floor_arcsec`), **When** a unit
   test in `crates/finder/src/tracking.rs` asks it for axes of 1,620,000 and 3,240,000
   counts a revolution, in both orders, **Then** it asserts that both answers are 1.6
   within 1e-12.
7. **Given** the centring rig with Track on, 60 s, the frames stopped and 61 s more,
   **When** a test sends `PUT /api/session` `{"dead_zone":2}`, hands the session's tracker
   21 pointings 2 s apart alternating ±1″ east, turns Track off and on with the frames
   running, stops the frames for 61 s and hands the new tracker the same 21 pointings,
   **Then** it asserts that the answer is 200 with `dead_zone` 2, and that the session's
   tracker reads `dead_zone_arcsec` 2.4022448 within 1e-6 after each run of pointings.
8. **Given** the centring rig, **When** a test calls MCP `set_session` with
   `{"dead_zone":0.5}` and with `{"dead_zone":11}`, sends `PUT /api/session`
   `{"dead_zone":11}`, then calls `set_session` with `{"dead_zone":4}`, **Then** it
   asserts that both calls are errors whose text is `dead_zone must be a number from 1 to
   10`, that the route answers 400 with that error, that `GET /api/session` has no
   `dead_zone` key after each refusal, and that the last call answers the session with
   `dead_zone` 4.
9. **Given** the centring rig with an aim 240″ off, **When** a test makes a solve and reads
   `GET /api/session` 45 s after it, **Then** it asserts that the session's `pointing` lies
   within 5″ of M42's catalogue place, by the test's own great-circle distance, and that
   the imaging camera's distance from M42 is at most 25″.
10. **Given** the docs rig, **When** a test reads the README, **Then** it asserts that it
    holds the text `three times the finder camera's frame-to-frame noise`, the text `never
    under two counts of the mount's coarser axis` and the text `dead_zone`.

### User Story 3 - Track removes errors as gentle rate changes (Priority: P1)

As the owner, I need Track to take an error out as a gentle change of rate, never a
pulse, stable at any gap between solved frames, and never to undo a push I made.

**Why this priority**: A pulse inside a 25 s sub trails its stars.

**Independent Test**: `crates/finder/tests/motion/tracking/pi_loop.rs` (new tests) and
`crates/finder/tests/motion/tracking/trim.rs`, new. During development,
`cargo nextest run -p finder --locked --test motion -E 'test(/^tracking::pi_loop::/) |
test(/^tracking::trim::/)'`.

**Acceptance Scenarios**:

1. **Given** the PI rig with no rate error and one pointing at (0, 0), **When** a test
   hands the tracker a pointing at (12, −16) 2 s later, **Then** it asserts that every
   correction in the window after it is −0.1 times the axis error of (12, −16) plus the
   tracking offset read just after that pointing, within 0.002″/s on each axis.
2. **Given** the PI rig with no rate error and one pointing at (0, 0), **When** a test
   hands the tracker a pointing at (600, 0) 2 s later, **Then** it asserts that every
   correction in the window after it, less the tracking offset, is on the sky 10.0″/s long
   within 0.01″/s and points against the error (its dot product with the axis error of
   (600, 0) on the sky is negative).
3. **Given** the PI rig with the mount 1 % fast, **When** a test hands the tracker the true
   error plus the rig's seeded noise every 2 s for 600 s, **Then** it asserts that the RMS
   of the true error over the last eight minutes is at most 20″ and that no correction
   recorded, on the sky, is longer than 11.1″/s (10″/s and the offset's 5 % limit on both
   axes).
4. **Given** the PI rig with no rate error and one pointing at (0, 0), **When** a test
   hands the tracker a pointing at (12, −16) 8 s later and no other, **Then** it asserts
   that every correction recorded from 6.01 s to 7.99 s after it is the tracking offset
   read just after it, within 0.002″/s on each axis.
5. **Given** the PI rig with the mount 1 % fast, **When** a test hands the tracker the true
   error plus the rig's seeded noise every 30 s for 1200 s, **Then** it asserts that the
   RMS of the true error over the last ten minutes is at most 20″.
6. **Given** the push rig tracking M42 for 60 s with its true error handed over every
   second, **When** a test pushes the simulated mount up by hand 1′ a second for 10 s,
   handing the error from M42 every second while it is under 5′ (as the session hands it),
   follows the true eyepiece's J2000 place 5 s after the push ends (`rig.tracker.follow`)
   and hands the error from that place every second for 120 s, **Then** it asserts that the
   true eyepiece is more than 450″ from M42 at every read after the follow and within 60″
   of the followed place at every read from 30 s after it.
7. **Given** the docs rig, **When** a test reads the README, **Then** it asserts that it
   holds the text `a tenth of the error each second`, the text `at most 6 s` and the text
   `a followed push keeps the rate it learned`.

### User Story 4 - Track's own lag at slow frames is never read as a push (Priority: P1)

As the owner, I need Track turned on at a telescope I centred by hand to keep the target
with the finder camera's frames solved up to 8 s apart, and to follow only a push I made.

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
   asserts that the README holds each of FR-018's sentences word for word and that the
   glossary's **Followed push** entry holds FR-019's sentence word for word.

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
4. **Given** the docs rig, **When** a test reads the README and `crates/finder/src/api.rs`,
   **Then** it asserts that each holds the text `distance_arcsec`, the text
   `scatter_arcsec` and the text `tracking_offset`.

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

### Edge Cases

- **An aim point that moves while the subs steer.** The finder camera corrects nothing
  during a stack (`crates/finder/src/tracking.rs:773`), so a measured aim point applied
  then moves nothing until the stack ends; the subs held the target at the set point, so
  the finder camera then finds it at the new aim point.
- **An aim point that moves while the finder camera steers a stack** (steering off). The
  target moves to the new centre at no more than 10″/s on the sky; the stack registers the
  shift. 032's 10″ step (FR-026) keeps small medians from moving it at all.
- **A measured aim point more than 5′ from the one in force** while Track is on: held,
  shown as `relation.held`, until Track is off or a Track on starts Track again; a newer
  reading within 5′ of the aim point in force applies and drops it. The 5′ is the angle
  between the two aim pixels through the finder camera's latest live frame; with no live
  frame the reading is held.
- **A reading while a push is moving or followed.** The push stays as it is (FR-001): the
  pointing's jump at the new aim point, within 5′, starts a new still stretch or is
  handed over as the place followed's error, never a pull back to the target.
- **A centring after the aim point moved.** Refused until another frame is taken and
  solved (FR-004); the imaging run's centring turns Track off and on when a solve moved
  the aim point, as today, and centres only when it did not.
- **A centring with an aim point the relation measured.** The aim point stays (FR-002); a
  step that fell short is corrected by Track at the measured centre.
- **Forget aim point (062).** It clears the aim point, both marks and the centring mark as
  today; the next centring re-takes it.
- **The first pointings of a Track run.** With fewer than five pairs, the dead zone is two
  counts; a followed push, a nudge's or a centring's step and an aim point change clear
  the pairs it is measured from.
- **A stack's claim that lapses.** The rate stays as the subs left it (036 FR-011): no
  integral moves; the step in the gap uses the dead zone in force.
- **A large error.** Reached at 10″/s; the integral may meanwhile reach its 5 % limit and
  unwinds within about 20 s after (plan.md § Risks).
- **Long gaps between solved pointings.** The proportional term is held at most 6 s, so a
  pointing moves the telescope by at most 0.6 of its error at any gap, as 015's did; when
  pointings stop, only the learned rate stays.
- **A counted stack runs longer than its span.** Gaps, downloads and 040's waits are not
  in count × exposure; 040's pause on the limit now covers the rest, as today.
- **No imaging camera.** The dead zone's multiple is a session value, so it is set the
  same way.
- **073's restart** (spec A). While Track reads `restarting`, the tracker keeps each
  pointing as `restart_pointing` and corrects nothing (`crates/finder/src/tracking.rs:749-758`);
  the restart rebuilds the tracker's state from its defaults
  (`crates/finder/src/tracking.rs:2039-2053`), so the noise's pairs, the samples and the
  tracking offset start again, while the session's `dead_zone` multiple, held in the
  tracker's shared part, stays. A measured aim point that moves the pointing during a
  restart, or one Track is still bringing in at the fault, meets 073's restart rule (a
  pointing more than 5′ from the place held is followed). The owner accepted this on
  2026-12-09 (plan.md § Where B and A touch the same code, place 8): the README says so,
  and the page's Recenter brings the target back.

## Requirements *(mandatory)*

### Functional Requirements

**The aim point** (US1):

- **FR-001**: `Session::set_measured_aim` SHALL apply a measured aim point at once when
  Track is off, and while Track is on when it lies within the push threshold, 5′, of the
  aim point in force (the angle between the two aim pixels through the finder camera's
  latest live frame), dropping a held one; farther, or with no live frame, it SHALL hold
  it back as 032 FR-036 does. A held aim point SHALL be applied by the first live solve
  with Track off, as today, and by a Track-on request that starts a tracker (the page's
  Recenter, Track on for another target), before it plans. No aim change SHALL end a
  moving or followed push or disarm the push check. **Refs**: replaces 032 FR-036 within
  5′; owner decision 1; owner approval 2.
- **FR-002**: The session SHALL keep a mark, persisted while true, that the aim point in
  force was measured by the relation, cleared by a tap, a reset and Forget aim point. A
  centring's mark (057 FR-010) SHALL set the aim point only while that mark is false; with
  it true the first live pointing after the centring SHALL clear the centring's mark and
  change nothing. **Refs**: narrows 057 FR-010 and its decision 3; owner decision 1.
- **FR-003**: Track's proportional correction from the finder camera's pointings SHALL
  never ask for more than 10″/s on the sky: the two axes' correction rates, turned to the
  sky in the tracker's own axis frame (`axis_frame`), form a vector that, when longer,
  SHALL be scaled down to that length. The lapsed step (036) and 036's own gap steps are
  unchanged. **Refs**: changes 015 FR-008; owner decisions 1 and 4.
- **FR-004**: A centring SHALL be refused with 409 and `the aim point moved after imaging
  frame N: take another and solve it` when the aim point in force changed after its
  imaging frame began, checked after 057's own refusals. **Refs**: extends 057 FR-002;
  owner decision 1; owner approvals 1 and 2.
- **FR-005**: Nothing else SHALL change in the aim point: 032's aim readings, window,
  outliers and 10″ step (FR-020 to FR-027), a tap and a reset (FR-022), 057's centring
  step and its other refusals, 062's Forget aim point, and the imaging run's centring step,
  which turns Track off and on when a solve moves the aim point (037).
- **FR-006**: `crates/finder/README.md` (its measured aim point, centring and field
  checklist paragraphs) and the comment of `crates/finder/src/imaging/run/console.rs:269-271`
  SHALL say what FR-001 to FR-004 do, in plan.md § The aim point's words; `GLOSSARY.md`'s
  **Centring from an imaging solve** entry SHALL keep its words and add that a centring
  leaves an aim point the relation measured as it is.

**The dead zone** (US2):

- **FR-007**: The tracker SHALL measure the finder camera's noise from the pointings it
  was handed in the last 60 s: the median of the distances between successive pointings
  at most 10 s apart, over at least five pairs, divided by 2√(ln 2), in arcseconds; with
  fewer pairs, no noise. Pointings the tracker forgets (`forget`) and those before an aim
  point change, which the session reports to the tracker, do not count. Its state SHALL
  carry `noise_arcsec`.
- **FR-008**: The dead zone SHALL be the larger of the multiple times that noise and two
  counts of the axis with the fewer counts a revolution (2 × 1,296,000 over those counts,
  in arcseconds, `tracking::dead_zone_floor_arcsec`); with no noise, those two counts. A
  pointing whose error is shorter than the dead zone SHALL move no proportional term, nor
  make a lapsed step. The tracker's state SHALL carry `dead_zone_arcsec`. **Refs**:
  replaces 015 FR-008's "it SHALL ignore errors under 10″"; owner decision 3.
- **FR-009**: While the subs do not steer and a stack's claim has not lapsed (036 FR-011),
  the tracking offset SHALL take 0.6/60 of the axis error of every pointing handed over
  with a measured interval, inside the dead zone or outside it, held to 5 % of the
  sidereal rate. **Refs**: replaces 015 FR-008's "Inside that deadband, the held integral
  SHALL keep applying but SHALL NOT be updated"; owner decision 3; owner approvals 3 and 4.
- **FR-010**: The multiple SHALL be the session's `dead_zone`, a number from 1 to 10, 3
  unless set, run-only, carried in the session view only while not 3. `PUT /api/session`
  and MCP's `set_session` SHALL accept it as they accept `min_alt_deg`, refusing a number
  out of range with `dead_zone must be a number from 1 to 10` and changing nothing; it
  SHALL reach a running Track at once and every Track started later. **Refs**: owner
  decision 3; owner approval 7.
- **FR-011**: The backlash measurement SHALL keep its settled band of 10″
  (`crates/finder/src/tracking.rs:1272-1273`), under its own name. `crates/finder/README.md`
  SHALL say what FR-007 to FR-010 do, in plan.md § The dead zone's words.

**The trim** (US3):

- **FR-012**: Outside the dead zone, the proportional term SHALL be a rate of a tenth of
  the axis error each second, against it, held until the next pointing and at most 6 s
  (so no pointing moves the telescope by more than 0.6 of its error), in place of 015's
  0.6 of the error over one interval, and capped by FR-003. **Refs**: changes 015 FR-008;
  owner decision 4; owner approval 5.
- **FR-013**: A followed push SHALL keep clearing the proportional term, the previous
  pointing and the pointings the noise is measured from, and keep the tracking offset
  (038 FR-004). `crates/finder/README.md` SHALL say what FR-012 does, in plan.md § The
  trim's words. **Refs**: 038 FR-004; the owner, 2026-11-16 and 2026-11-28.

**The push check at slow frames** (US4, folded from 061):

- **FR-014**: Over the push threshold, a live pointing handed to
  `Session::track_live_pointing` while the check runs SHALL open a push only when its
  distance from the place the tracker holds exceeds the distance of the last live
  pointing seen (FR-015) from that same place by more than the larger of the sidereal
  rate, 15.041″ a second, times the time between the two pointings, at most 5′, and the
  play the gears took up between them (FR-016), plus 1′. Otherwise the session SHALL hand
  the tracker the error scaled down to 5′ when longer, mark no slip and leave the push
  state as it was. With no pointing seen before, it SHALL open the push as today.
  **Refs**: changes 038 FR-001, FR-002 and FR-007; 061 FR-001 and decisions 1 (a) and 2
  (i).
- **FR-015**: The session SHALL keep, in the Track run only, the J2000 place and console
  time of the last live pointing the check read while the tracker's `checks_push` was
  true, and each axis's play still to take up then. The play taken up between two
  pointings SHALL be, for each axis, that at the first less that at the second, at least 0,
  joined on the sky as the sides of a right angle, as the tracker turns its axes to the sky
  at the second pointing, and 0 while either axis's play is not measured at either
  pointing. **Refs**: 061 FR-002.
- **FR-016**: The tracker SHALL answer each axis's play still to take up
  (`Tracker::untaken_play_deg`): the play 015's backlash measurement keeps for it less the
  axis's travel one way since Track began, since it last drove the other way or since a
  keyhole slew, counted from each rate it sends, each take-up (the whole play) and each
  nudge's step, never below 0, and none while its play is not measured. Its rates,
  take-ups, measurements and states SHALL NOT change. **Refs**: 061 FR-009.
- **FR-017**: Nothing else in the push check SHALL change: the 5′ threshold and its
  arming, the still stretch of 1′ held 5 s and the follow, the 10 s after a follow, the
  slip mark of a push that opens, 055's quiet window and refusals, and 072's `here` runs.
  **Refs**: 061 FR-003.
- **FR-018**: `crates/finder/README.md` SHALL hold plan.md § The push check's sentences,
  word for word with their line breaks free. **Refs**: 061 FR-007's Track sentences.
- **FR-019**: `GLOSSARY.md`'s **Followed push** entry SHALL read, word for word with its
  line breaks free, plan.md § The push check's glossary sentence, and keep its `_Avoid_`
  line. **Refs**: 061 FR-008.

**The stack's span** (US5):

- **FR-020**: The exposure a stack holds SHALL be halved until it is no longer than the
  shortest field-rotation limit from now through the stack's span: its count of subs times
  the exposure asked, when it has a count, else the hour ahead. `Steered` SHALL gain
  `longest_exposure_over_s(turn, span_s)`, whose default answers `longest_exposure_ahead_s`;
  the tracker's SHALL answer the shortest of its answers for now, each whole minute of the
  span and the span's end, and `longest_exposure_ahead_s` SHALL be that over 3600 s.
  **Refs**: changes 036 FR-017 and FR-018; owner decision 5.
- **FR-021**: A stack whose exposure the steering shortened SHALL carry, in its view
  (`GET /api/imaging/stack`, the imaging view's `stack`, MCP `get_stack`), `shortened`:
  `{"asked_s":…,"taken_s":…}`, from its first sub to its end and after it; absent
  otherwise. The steering view's `limited` SHALL read as 036 FR-018 has it.
- **FR-022**: `crates/finder/README.md` SHALL say what FR-020 and FR-021 do, in plan.md
  § The stack's span's words.

**The readout** (US6):

- **FR-023**: While tracking, `track.readout` SHALL also carry `distance_arcsec`, the
  length of the mean east and north error of the last 60 s; `scatter_arcsec`, the RMS of
  those errors about that mean; `noise_arcsec` when the tracker has one;
  `dead_zone_arcsec`; and `tracking_offset`, the tracker's extra rate on each of the
  mount's two axes, in the order it describes them, in arcseconds a second. `rms_arcsec`
  SHALL stay as it is. **Refs**: extends 015 FR-016.
- **FR-024**: `crates/finder/README.md`'s Track paragraph and `crates/finder/src/api.rs`'s
  module paragraph SHALL name the new keys, in plan.md § The readout's words.

**The page** (US7):

- **FR-025**: Track's readout SHALL show `Distance (last minute)` and `Scatter (last
  minute)`, each to one decimal with `″`, beside its existing rows, when the readout
  carries those keys, and nothing new otherwise.
- **FR-026**: The stack block SHALL show `Subs {taken} s, shorter than the {asked} s asked,
  to keep corner stars round` while the stack view carries `shortened`. The page's
  red-only night rule is unchanged: the new text uses the blocks' existing classes.

### Key Entities

- **The aim point in force**: the session's `aim`, tapped or measured; a measured one
  within 5′ applies at once, a farther one is held while Track is on.
- **The relation's mark**: whether the relation measured the aim point in force.
- **The dead zone**: the multiple times the finder camera's noise, never under two
  counts; the tracker's `dead_zone_arcsec`.
- **The trim**: the tracking offset learned from every pointing and the proportional rate
  outside the dead zone, held at most 6 s and capped at 10″/s on the sky.
- **The last pointing seen** (US4): a place, a time and each axis's untaken play, in the
  Track run.
- **A stack's span**: its count of subs times the exposure asked.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the centring rig, a measured aim point 240″ off is in force within 2 s of
  its solve, moves the telescope no more than 60″ in 5 s, and brings the imaging camera
  within 25″ of M42 within 120 s, with no push and no slip; one 600″ off waits and a push
  is followed (US1).
- **SC-002**: On the PI rig, a noise of 1.2″ gives a 3.6″ dead zone and a noise of 0.24″
  the two-count floor of 1.6″; errors inside it move no proportional term (US2).
- **SC-003**: No correction is longer than 10″/s on the sky plus the offset's 5 % limit; a
  1 % fast mount is held within 20″ RMS with solved pointings 2 s and 30 s apart (US3).
- **SC-004**: At frames 2 s to 8 s apart, Track holds M66 for 300 s with no push read, and
  a real 6′ push is followed within 5 s to 60 s with one more epoch (US4).
- **SC-005**: A stack of 8 × 15 s whose span's limit is 63 s takes 15 s subs; one shortened
  says so in its view to its end (US5).
- **SC-006**: The readout's distance, scatter and RMS agree with the test's own arithmetic
  to 1e-9 (US6), and the page shows them (US7).

## Assumptions

- The relation's aim readings are as good as 032 holds them (1.5 px on the simulator).
- 073 has landed (`main` d1b2265a); its endings, ride-out, restart and stack pause are
  kept, and this spec's edits to the same functions go beside its code as plan.md § Where
  B and A touch the same code says.
- The page's TrackControl and StackBlock are as 069 and 070 left them, with 073's US6
  restart and ending line and the stack's `paused` line beside them.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006]
  concurrent_with: [US5]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/tracking.rs, crates/finder/src/session.rs]}
  implements: [FR-007, FR-008, FR-009, FR-010, FR-011]
  concurrent_with: [US5]
US3:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/finder/src/tracking.rs, crates/finder/tests/motion/tracking/pi_loop.rs]}
  implements: [FR-012, FR-013]
  concurrent_with: [US5, US6]
US4:
  depends_on: []
  depends_on_merged: [US3]
  consumes: {US3: [crates/finder/src/tracking.rs]}
  implements: [FR-014, FR-015, FR-016, FR-017, FR-018, FR-019]
  concurrent_with: [US5, US6]
US5:
  depends_on: []
  consumes: {}
  implements: [FR-020, FR-021, FR-022]
  concurrent_with: [US1, US2, US3, US4, US6]
US6:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/finder/src/tracking.rs::State]}
  implements: [FR-023, FR-024]
  concurrent_with: [US3, US4, US5]
  persona: ergo-implementer
US7:
  depends_on: []
  consumes: {}
  implements: [FR-025, FR-026]
  persona: ergo-implementer
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`, and each edge is
a merge edge naming what the later story uses. Seven stories, width 4 (US1, US5 and US7 at
the start, US3 beside US6 later), longest chain 4 (US1 → US2 → US3 → US4), fan-out 1.75.
The edges:

- **US2** rewrites the loop's dead-zone test and integral inside US1's capped
  `Shared::pointing`, and stores its setting in the session after US1's `session.rs`.
- **US3** replaces US2's proportional law inside the same function and adds its tests
  to the `pi_loop.rs` US2 extended.
- **US4** adds the play's travel to US3's `tracking.rs`, and its scenarios hold Track
  under US3's law; its `session.rs` follows US1's and US2's through the chain.
- **US6** reads US2's `noise_arcsec` and `dead_zone_arcsec` from the tracker's `State`.
- **US5** (the stack's span) and **US7** (the page) use no code of another story: US7
  reads the readout's and stack's keys as data written in its test.

Pairs that may build side by side and share a file: US5 with US1, US2, US3 or US4 on
`crates/finder/src/tracking.rs` (US5 only the exposure limit, `crates/finder/src/tracking.rs:630-670`
and the `Steered` impl, far from the loop) and on `crates/finder/README.md` (its own
section); US6 with US4 on `crates/finder/src/session.rs` (US6 only the readout,
`crates/finder/src/session.rs:128-136` and `crates/finder/src/session.rs:305-351`) and
with US3, US4 and US5 on the README. They declare `concurrent_with` above, both ways, and
plan.md § Refinement Record gives each later write disposition `concurrent`. US7 writes
only page files; no story writes `crates/finder/web/dist` (#525). Every story is under 85 %
of the 64 KiB line (plan.md § Plan traps 1), the largest US2.

Builders: US6 and US7 carry `persona: ergo-implementer` and build on Ergo; US1 to US5 build
on Sol. The Sol-only list (US1 to US4) is the owner's call (plan.md § Builders); US5 is
either, placed on Sol so that no wave readies more than two Ergo stories. Ready stories
start in this file's order of user stories, so US1, the critical chain's head, takes the
Sol lease first, and US5 builds while US1 tests and queues.
