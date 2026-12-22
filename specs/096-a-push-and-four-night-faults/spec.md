---
state: ready
depends_on_landed: ["033-focus-reading-and-aid", "034-dark-and-flat-frames", "036-tracking-from-subs", "037-imaging-run", "038-track-follows-a-push", "040-stack-waits-for-steady", "041-imaging-run-on-the-rig", "042-imaging-run-page-and-mcp", "053-second-sync-fits-base-tilt", "057-imaging-solve-centres-the-target", "066-one-focus-button-follows-a-star", "069-observe-shows-one-target-first", "070-image-holds-the-run-first", "071-console-reports-every-component", "073-faults-stop-safely-and-say-so", "074-track-holds-the-imaging-camera-centre", "075-focus-knows-tonights-optics", "076-small-faults-need-no-hand", "077-imaging-plan-runs-the-night", "079-image-holds-the-imaging-plan", "091-optics-reset-keeps-the-focus-record", "092-imaging-plan-safety-and-endings", "093-reversal-and-doubted-aim", "094-a-sky-position-is-a-target", "095-an-imaging-plan-takes-a-mosaic", "098-a-mosaic-panel-for-stars-only"]
---
<!--
Drafted 2026-12-21 against `main` at 76ef5bb9, from the field night of 2026-12-19 and the seat's
measurements of its frames and logs. US1 rewritten 2026-12-22 on the owner's simpler rule, against
`main` at a0b30969. The owner approved the test edits and the build the same day. Every `path:line` was
checked again at c8b73d0f, with 095 and 098 landed. Nothing was built or run for this spec; plan.md § What
was read says which claims rest on reading alone. No story carries a `persona:` line: it takes the default
builder.
-->
# Feature Specification: An Imaging Run That Goes Back After a Bump, and Four Night Faults

**Feature Branch**: `096-a-push-and-four-night-faults`

**Created**: 2026-12-21

**Status**: Ready

**Input**: Two field nights left five things to change. **A bump**: the telescope was bumped during an
imaging run, Track followed the push, the run ended, and a GoTo a few minutes later worked. The owner
wants an imaging run to go back to its target by itself (US1), and the page to say so (US6). And **four faults**: the dark test
refused capped darks, because it takes the sensor's own noise for light (US2); three readings are too
few for a focus record that judges the whole night (US3); the console showed `Ready` while the sensor
read 14 °C from its set point and did not move (US4); and a GoTo gave up 30 s after settling, about 10 s
before the frames solved again (US5).

## Clarifications

### Session 2026-12-22 (the owner's rule)

- Q: What happens when the telescope is bumped during an imaging run? → A: "As long as the imaging run is
  still on it should correct itself", with a limit of 10 minutes. It pauses, goes back once the telescope
  has been still for 1 minute, and carries on with the same stack. It is always so: there is no setting.
  This replaces the owner's answer of 2026-12-21, a setting for a plan alone.
- Q: And outside an imaging run? → A: Nothing changes. Track follows a push and goes back only when told
  (038).

### Session 2026-12-22 (settled while rewriting)

- Q: Does it hold for the whole run or only while it stacks? → A: The whole run. A push before the stack
  starts takes the run back to the target and then to its first step again.
- Q: What is a push here? → A: What Track calls one: more than 5′ (038), seen as following, or as moving
  for 10 s, as the run reads it today. Track corrects anything smaller, and the run never notices.
- Q: How does the run know that the telescope is still? → A: Track has held the place it was left at for 60 s
  with no move that Track calls a push, Track is steady, and the finder camera solved within the last 5 s.
- Q: When is it back? → A: When Track is steady on the target after the run's own GoTo. A push that ends near
  the place Track followed is not back, though Track then shows no push. A push undone within Track's 5′,
  before Track followed it, is.
- Q: What if the way back fails? → A: The run asks once for each push. With Track off nobody sees a hand on the
  tube, and a held tube is one thing that makes a GoTo fail. The run then waits for someone to turn Track
  on, and ends at 10 minutes.
- Q: What if something else goes wrong while it is away? → A: The run ends `pushed_away` and keeps what went
  wrong as a warning, so that a plan moves nothing. Only a stop, or a changed target, keeps its own ending.
- Q: What counts toward the 10 minutes? → A: Everything from the push the run saw until Track tracks the
  target steadily again. Each later push has its own 10 minutes; pushes are not counted.
- Q: What does an imaging plan do? → A: Nothing new. Its runs go back by themselves. A run that could not
  ends `pushed_away`, and the plan then ends as 092 has it.
- Q: What if the run itself is stopped before it is back? → A: It ends `pushed_away` too. A plan that stopped it
  for the night's end then reads a push before its rest and moves nothing, as the owner settled in 092 D3.
- Q: What is out of scope? → A: The bad-pixel map, a shroud, mosaics (095), phone alerts, a cooler alert
  from the plan, Keep on Start's focus step, Track left on after a single run, and subs too short to solve.
  Each is its own work.

### Session 2026-12-21 (settled while drafting and in review round 1)

- Q: Which reading does Start's focus step wait for? → A: 075's step closes on the aid's verdict,
  which needs a record to judge against. With no record it closes today at the fourth steady reading
  and then at the sixth: five make the record, the next is judged. The page shows the reading from
  the first one and, until there is a record, `No focus record for this camera yet. Run the focus
  aid through focus to make one.` as today.
- Q: Does one rule replace the cooler's full-power rule? → A: Yes. `at full power above its set point` also
  shows during every normal cool-down. `not holding its set point` shows only when the sensor is more than
  3 °C off and has come no nearer for 3 minutes. A cooler stuck 1 to 3 °C above its set point then shows no
  fault.
- Q: Who shares GoTo's wait? → A: The second sync and Track's first move share it, so all three wait
  60 s. A rest returns before it, and an imaging run and a plan put no time limit on a move
  (`crates/finder/src/goto.rs:1413-1416`, `crates/finder/src/goto.rs:1485`,
  `crates/finder/src/imaging/run.rs:1083`). No page counts the 30 s down.

## Owner decisions

None is open. The owner's rule of 2026-12-22 settles US1.

## Owner approvals

All nine were approved by the owner on 2026-12-22 ("Yes, both", of this spec and 097). Landed tests this
spec changes. Each keeps its meaning but approval 1, whose push now pauses the run.

1. **US1**: a push now pauses a run where it ended it.
   - `crates/finder/tests/motion/imaging_run.rs:394`: the run reads `going_back` within 60 s of the push, not
     `ended`; Track still follows. `:411`: under a push that never stops, the run reads `going_back` after 10
     to 15 s, not `ended`; Track still reads `moving`. The file's `Rig` (`:31`), its fields and its methods
     become `pub(super)`, so that the new tests share it.
   - `crates/finder/tests/motion/centre_doubt.rs:225`: a real push while stacking is still read as one: the
     run reads `going_back` within 10 s.
   - `crates/finder/tests/console/imaging_run_words.rs:15` gains the state `going_back`, and `:68` with
     `crates/finder/tests/console/imaging_run_steps.rs:596` the new sentence of `pushed_away`.
2. **US2**: the five `lit_samples` calls in `crates/finder/tests/console/calibration.rs:636-642` pass
   the mosaic's own levels; the expected counts 21, 0, 0, 9 and 0 stay.
3. **US2**: `crates/finder/tests/console/calibration_darks.rs:490` expects the new ending of the
   refusal; its `Script` (`:51`) gains one field, absent for every landed test.
4. **US3**: `crates/finder/tests/console/imaging_focus_aid.rs`: the first view, at three readings, has no
   record (`:422-426`); the second waits for six readings, not five (`:432`), and also expects the
   record's 5.696576″; and there are 9 + 6 solver calls, not 9 + 5 (`:466`). Its script and every other
   value stay.
5. **US3**: `crates/finder/tests/console/imaging_focus_far_out.rs:363`: the view before the stop waits
   for 10 readings, not 8, so the new tile has five.
6. **US3**: `crates/finder/tests/console/imaging_focus_check.rs:595`: 8 frames a step, not 6 (two are
   set aside after each turn).
7. **US3**: `crates/finder/tests/console/focus_tile_once.rs:171` and
   `crates/finder/tests/console/setup_optics.rs:179` wait for tonight's record before they stop the
   aid.
8. **US4**: the table of `crates/finder/tests/console/status_parts.rs:328-401`, whose fourth column, the
   cooler's power, becomes whether the watch says the cooler is not holding (`:278`, `:407`):
   - 18.2 °C with the cooler off (`:329`) and -10.0 °C at 45 % (`:338`): false, still `up`;
   - -8.9 °C at 100 % (`:347`), the full-power row: becomes -24.2 °C, true, `look` with the new words;
   - -9.0 °C at 100 %, -8.9 °C at 99.9 % and at 101 % (`:356`, `:365`, `:374`), the edges of the old rule:
     **dropped**; the new rule's edges are US4-S3 and US4-S5;
   - -8.9 °C with the cooler off (`:383`) and with no set point (`:392`): true, still `up` with their
     words, so neither can ever be flagged.

   `crates/finder/tests/console/status_docs.rs:44` expects the README's new row.
9. **US5**: `crates/finder/tests/motion/goto/field.rs:141` expects 60 to 65 s, not at most 35 s;
   `crates/finder/tests/console/model_docs.rs:27` expects `When 60 s pass`.

## User Scenarios & Testing *(mandatory)*

Tests run under the gates' `cargo nextest run --workspace --all-targets --all-features --locked` and
the page's `npm test`, all in paused time. T is console time 1,768,528,800 (Unix seconds).

- **The scripted run**: `Runner` over `imaging::run::script::Script`, as
  `crates/finder/tests/console/imaging_run_steps.rs` builds it. P is the time its mount first answers a
  push. "The calls" are the parts' own record of what they were asked. "Slewing", "steady" and "a push that
  is still" are what the scripted mount answers.
- **The simulated telescope**: the rig of `crates/finder/tests/motion/imaging_run.rs`, whose mount can be pushed;
  US1-S7 the rig of `crates/finder/tests/motion/centre.rs`, which has a real stack.
- Expected values come from literals, the scripts' records, the simulator's own mount and the
  committed pages, never from the code under test.

### User Story 1 - An imaging run goes back to its target after a push by hand (Priority: P1)

As the observer, I want an imaging run to survive a bump: it pauses, goes back to its target by itself
once the telescope is still, and carries on with the same stack.

**Why this priority**: A bump ended a run on the field night of 2026-12-19, though a GoTo worked again 4
minutes later. Under an unattended plan it would have ended the night.

**Independent Test**: `crates/finder/tests/console/imaging_run_go_back.rs` and
`crates/finder/tests/motion/imaging_run_go_back.rs`, both new. US6 holds the page and the safety pages.

**Acceptance Scenarios**:

1. **Given** a scripted run of `M42` stacking with 12 subs stacked, **When** at P its mount answers a
   push that is not still, from P + 65 one that is still, slewing from the go-back's ask until P + 90, and
   steady tracking after that, **Then** by P + 1 the run's `state` is `going_back` and its `message` is
   `The telescope was pushed by hand. It goes back to M42 by itself once it has been still for 1 minute.
   12 stacked so far.`; the mount is asked for nothing until P + 65 and exactly once, for a re-point, by
   P + 66; while it slews the message is `Going back to M42 after a push by hand. 12 stacked so far.`; and
   by P + 91 the state is `stacking`, the calls hold one `stack.start M42`, one `stack.pause` before the
   re-point, one `stack.resume` after it and no `stack.stop`, and `warnings` holds `The telescope was
   pushed by hand, and went back to M42 by itself.` once, each proven by a committed test.
2. **Given** four scripted runs of `M42`, each stacking when a push comes at P, **When** the first is never
   still, the second is still from P + 595 and slews from then on, the third is back at P + 90 and pushed
   again at P + 500, never still, and the fourth's push reads as gone at P + 5 with the mount steady,
   **Then** the first ends between P + 600 and P + 602 with reason `pushed_away`, its stack saved, the
   mount asked for nothing, and the message `Ended: the telescope was pushed away from M42, and the run
   ended before it was back on it. Start a new imaging run to go back to M42.`; the second ends the same
   way in the same 2 s, with one re-point and then one `mount.stop`; the third ends between P + 1100 and
   P + 1102; and the fourth is `stacking` by P + 6 with no re-point and no new warning.
3. **Given** three scripted runs of `M42` that ask for a re-point at P + 65, **When** the first's mount then
   answers that Track ended with the words `Track ended: failed after 5 corrections. Turn Track on to go
   on.` for good, the second's the same until it is steady at P + 200, and the third's re-point is refused
   with `M42 is below the minimum altitude`, **Then** the first asks for no second re-point, keeps those
   words as a warning, says `The telescope was pushed by hand and could not go back to M42 by itself. Turn
   Track on to go back. 0 stacked so far.` and ends `pushed_away` between P + 600 and P + 602; the second
   is `stacking` by P + 201; and the third ends `pushed_away` by P + 67 with the warning `The telescope was
   not sent back to M42: M42 is below the minimum altitude.`, each proven by a committed test.
4. **Given** five scripted runs of `M42` pushed at P before they stack, each while one step is held: the
   first frame, the focus check, the focus pause, a solve and a re-centre's solve, **When** each is still
   from P + 65 and steady again at P + 90, **Then** each reads `going_back` by P + 1, an exposure under way
   is aborted, a focus aid that was open is closed and no `pause_ends_at` is left; after P + 90 each begins
   its steps again with a first frame, checks focus, solves and reaches `stacking` with one `stack.start
   M42`; a sixth, never still, ends `pushed_away` by P + 602 with no stack; and a seventh, whose solve asks
   for a re-centre while its mount tracks but is not steady, and is pushed 5 s later, asks for no re-point
   before that push is still.
5. **Given** scripted runs of `M42` that are `going_back`, **When** a stop of the run comes while it waits,
   **Then** it ends `pushed_away` with no `mount.stop`; when it comes while the mount slews back, it ends
   `pushed_away` after one `mount.stop`; when the mount answers the console's Stop, it ends `stopped`; when
   the mount answers `too_low`, it ends `pushed_away` with the warning `While the telescope was away from
   M42: M42 is below the minimum altitude.`; when the stack ends by itself because the camera failed with
   `the exposure failed twice`, `pushed_away` with `While the telescope was away from M42: the imaging
   camera failed: the exposure failed twice.`; and when the run's duration or its last sub is reached
   during the wait, it goes on waiting and ends `duration_limit` or `count_limit` only once it is back,
   each proven by a committed test.
6. **Given** the simulated telescope tracking `M42` with an imaging run stacking on it and the finder camera
   solving, **When** the mount is pushed 2° down, **Then** the run reads `going_back` within 15 s, the
   simulator's own direction stays within 1′ of the place it was pushed to until 60 s after the session
   read `following`, and the direction is within 2′ of `M42` and the same run is `stacking` within 5
   minutes of the push; when the mount is pushed 2′ more, 3 s after `following`, the run is `going_back`
   without a break until the direction is within 2′ of `M42`, and no GoTo starts in the 60 s after that
   second push; and with the finder camera's frames stopped once Track follows, the telescope stays at the
   place it was left at and the run ends `pushed_away` 600 to 620 s after the push, each proven by a
   committed test.
7. **Given** the simulated rig with a real stack, **When** a run's telescope is pushed 10′ and Track follows,
   **Then** no more than one exposure starts from then until the run is `stacking` again, the stack's `id`
   is the one it had, and `stacked` then grows; a stack started by hand, with no run, goes on taking
   exposures while Track follows the same push, as today; and a stack started after exposures were left
   held by the one before it takes its first exposure, each proven by a committed test.
8. **Given** an imaging plan of `M42` alone whose run is `stacking` on the simulated telescope, **When** the
   mount is pushed 2° and left, **Then** the plan stays `running` with that run, its item's `failures` is 0,
   it holds no `waiting_for_track` alert, and the run is `stacking` again within 5 minutes, proven by a
   committed test; and **When** instead the mount is pushed down to an altitude of 10°, below the minimum of
   15°, **Then** within 30 s the plan has ended `pushed_away` with `The plan ended because the telescope was
   pushed by hand.`, and the simulator's mount does not turn in the 5 minutes after, proven by a committed
   test.
9. **Given** the committed `crates/finder/README.md`, **Then** § An imaging run has a table row for the state
   `going_back`, its row of `pushed_away` says that the run was not back from a push within 10 minutes or
   ended before it was, and the section says `During an imaging run, after a push by hand the telescope goes
   back to the target by itself once it has been still for 1 minute.` and no longer says `Track follows the
   place left instead and the run ends`.

---

### User Story 2 - The dark test takes its noise from the set's own offset frame (Priority: P2)

As the observer with the telescope capped, I want darks to be taken, so that I don't learn to press
Take them anyway.

**Why this priority**: Read back on the night's frames, the test refuses capped darks and passes two
uncovered ones. The count it makes is mostly the sensor's own noise.

**Independent Test**: new tests at the end of `crates/finder/tests/console/calibration.rs` and
`crates/finder/tests/console/calibration_darks.rs`.

**Acceptance Scenarios**:

1. **Given** two 64 by 64 mosaics whose samples are 100 except that one in four of each colour is lower:
   a dark whose low samples are 96 and which holds ten separate 2 by 2 blocks at 160, and an offset
   frame whose low samples are 88, **Then** `lit_samples` counts 40 of the dark's samples with the
   dark's own levels and 0 with the offset frame's.
2. **Given** a 64 by 64 dark whose samples are 170 except that one in four of each colour is 150 and that
   ten separate 2 by 2 blocks are 270, and an offset frame whose samples are 100 except that one in four
   of each colour is 92, **Then** `lit_samples` counts 0 of the dark's samples with the dark's own levels
   and exactly 40 with the offset frame's: the dark's higher level, 70 counts above the offset frame's,
   is not counted as light.
3. **Given** the scripted 64 by 48 imaging camera, whose offset frame reads 160 with its first 20 samples
   at 400, **When** a set of 3 darks is taken that read 160 with their first 28 samples at 400,
   **Then** the set ends `done` with `taken` 3 and its master's `checked` is true (28 bright samples
   alone would refuse it: 8 more than the offset frame do not).
4. **Given** the scripted 64 by 48 imaging camera, whose offset frame reads 160 with its first 20 samples
   at 400, **When** a set of 3 darks is asked for that read 160 with their first 29 samples at 400,
   **Then** the set ends `failed` with `taken` 0, `not_dark` true, no master and the `error` `the darks
   are not dark: one holds 9 more bright samples than the offset frame; cover the telescope`; and the
   same set asked for with `anyway` true ends `done` with its master's `checked` false.
5. **Given** the simulated imaging camera uncovered under a field of stars at gain 0 and 200 ms, **When** a
   set of 3 darks is asked for, **Then** it ends `failed` with `not_dark` true and an `error` that
   begins `the darks are not dark: one holds ` and ends ` more bright samples than the offset frame;
   cover the telescope`.
6. **Given** the committed pages, **Then** the README's dark test says the third refusal counts, in each
   dark, the samples brighter than that dark's own median by more than 8 times the offset frame's noise,
   less those the offset frame holds; holds the words `one holds <n> more bright samples than the offset
   frame`; says this count was measured on capped darks up to 12.5 s, that sensor glow in a longer one
   can still be refused, and that a very short exposure of an uncovered telescope can still pass; and
   `docs/hardware.md` says the same of sensor glow and names `Take them anyway`.

---

### User Story 3 - The focus record needs five steady readings (Priority: P2)

As the observer, I want the focus record set only by a reading worth judging the night against, so that
a lucky three frames do not make every later focus read soft.

**Why this priority**: The night's record was 3.72″ where the median of 13 readings at the same focus was
4.38″, so every later check read soft.

**Independent Test**: new tests in `crates/finder/tests/console/imaging_focus_arithmetic.rs` and
`imaging_focus_star_run.rs`, and the landed one in `imaging_focus_aid.rs`.

**Acceptance Scenarios**:

1. **Given** the focus aid's arithmetic fed, as a focuser is turned slowly, three readings each of 5.0, 4.6,
   4.3 and 4.1, **Then** the settled reading is given from the third reading on, as today; and the
   record's reading is absent after each of the first four, is 5.0 after the fifth and 4.1 after the
   twelfth: the median of the last five, not of all twelve.
2. **Given** the arithmetic holding six readings of 4.0, **When** a reading of 6.0 comes, a change of more
   than 15%, and then readings of 6.0, **Then** the record's reading is absent at the change, at the
   frame set aside after it and at the next four, and is 6.0 at the fifth held after it.
3. **Given** the scripted focus aid with no record, its solver reading 2.60, 2.62, 2.58 and then 2.60 sensor
   pixels, at 2.1909906″ a sensor pixel, **When** the aid is started, **Then** at three readings the view
   has a median of 5.696576″ and the verdict `no_record`, and `focus.record` has no `tonight`; at five
   `tonight` is 5.696576″ and the verdict is still `no_record`; and at six the verdict is `good` against
   tonight's record.
4. **Given** the scripted focus aid reading a far-out tile for the time being, **When** three readings of
   12.0 settle it, the new search finds another tile and five readings of 11.0 follow, **Then**
   `focus.json` holds no `tonight` before the fifth of them and 11.0 after it: no reading of the old
   tile counts.
5. **Given** the simulated camera following a focus star while Fine at a focus error of 6.0, with no
   record, **When** the aid is stopped, **Then** the field read takes at least five frames of its
   focus region, ends `done` with the verdict `no_record`, and leaves tonight's record within 2% of the
   simulator's own size at that error.
6. **Given** the star aid over a scripted solver, stopped into a field read whose focus region reads 3.0 and
   4.0 sensor pixels turn and turn about, so that no reading settles, **When** fifteen frames have been
   read, **Then** the field read ends `done` with the verdict `unmeasurable` and `focus.json` holds no
   record.
7. **Given** two star aids over a scripted solver, each stopped into a field read whose focus region reads
   3.0 sensor pixels four times and 4.0 once, over and over, so that readings settle but five are never
   held, the first with no record and the second with an earlier record of 3.0, **When** fifteen frames
   have been read, the last of them a 4.0, **Then** each field read ends `done` with a median of 3.0
   sensor pixels; the first's verdict is `no_record`, the second's `good`; and `focus.json` holds no
   `tonight` in either.
8. **Given** a found region and no record, **When** a focus check is run with a solver that always reads 3.0
   sensor pixels, **Then** it ends `done` after 3 readings with the verdict `no_record`, and
   `focus.json` holds no record.
9. **Given** the committed pages, **Then** the README's focus record section says the record is noted from
   the median of the last five readings held, once five are held, and that a field read takes at most
   fifteen frames; and the glossary's Focus record, Field read and Settled reading say the same.

---

### User Story 4 - Status says when the cooler is not holding its set point (Priority: P3)

As the observer, I want Status to flag a cooler that has left its set point, so that I don't take an
hour of subs at the wrong temperature.

**Why this priority**: It happened once, and power-cycling the camera cured it.

**Independent Test**: `crates/finder/tests/console/status_cooler.rs`, new.

**Acceptance Scenarios**:

1. **Given** a console whose imaging camera has its cooler on at 100 % power, a set point of -10.0 °C and a
   reading that stays at -24.2 °C from the moment it connects, **Then** 170 s later `GET /api/status` has
   the `imaging_camera` row `up` with the words `Ready · -24.2 °C, cooler on`; and 190 s after it
   connected the row is `look` with the words `Ready · -24.2 °C, cooler on · not holding its set point of
   -10.0 °C` and the short word `cooler not holding`.
2. **Given** a console whose imaging camera's cooler is turned on at 18.0 °C with a set point of -10.0 °C at
   100 % power, and whose reading falls 0.6 °C every 60 s, **Then** the `imaging_camera` row is `up` at
   every read, one each 10 s, for 45 minutes.
3. **Given** a console whose imaging camera has its cooler on at 100 % power, a set point of -10.0 °C and a
   reading that stays at -7.0 °C, exactly 3 °C away, **Then** after 10 minutes the `imaging_camera` row
   is `up` with the words `Ready · -7.0 °C, cooler on`.
4. **Given** three consoles whose imaging camera's row reads `not holding its set point of -10.0 °C` at
   -24.2 °C and 100 % power, **When** the first's reading comes back to -10.6 °C, the second's cooler is
   turned off and the third's set point is changed to -20.0 °C, **Then** each row is `up` within 5 s; and
   the third reads `look` with `not holding its set point of -20.0 °C` again 190 s later, its reading
   still -24.2 °C.
5. **Given** three consoles whose imaging camera has its cooler on and a set point of -10.0 °C: the first
   reading -17.0 °C at 0 % power, as on a night colder than the set point; the second -17.0 °C with no
   power reported; the third -2.0 °C with no power reported, **When** 10 minutes pass with no reading
   changed, **Then** the first two rows are `up` and the third is `look` with `not holding its set point
   of -10.0 °C`.
6. **Given** a console whose imaging camera has its cooler on at 100 % power, a set point of -10.0 °C and a
   reading that stays at -24.2 °C, **When** one status read fails 100 s after it connected and the next
   ones answer, **Then** 200 s after it connected the row is `look` with `not holding its set point of
   -10.0 °C`: a failed read does not start the 3 minutes again.
7. **Given** the committed `crates/finder/README.md`, **Then** its Status table has the row `| Imaging
   camera | its cooler on, and its reading no nearer for 3 minutes while more than 3 °C above the set
   point, or that far below it with the cooler drawing power | not answering |`.

---

### User Story 5 - A GoTo waits 60 s for its first solve after settling (Priority: P3)

As the observer, I want a GoTo to outlast a short gap in the solves, so that a run does not end over one
that heals itself.

**Why this priority**: Three runs of another night ended `mount_failed` about 10 s before the frames solved
again.

**Independent Test**: `crates/finder/tests/motion/goto/wait.rs`, new.

**Acceptance Scenarios**:

1. **Given** the simulated telescope with its base tilt fitted and `M42` as the target, **When** a GoTo is
   started and no star frame solves for 45 s from the moment its progress first reads `solving`,
   **Then** the GoTo ends `done` with an error under 60″, at least 45 s after that moment.
2. **Given** the simulated telescope with its base tilt fitted and `M42` as the target, **When** a GoTo is
   started and no star frame solves after its progress first reads `solving`, **Then** it ends
   `failed` with the reason `no frame solved after settling`, between 60 and 65 s after that moment.
3. **Given** the simulated telescope with one sync, **When** a second sync is started and no star frame
   solves for 45 s from the moment its progress first reads `solving`, **Then** it ends `done`.
4. **Given** the simulated telescope with `M42` as the target, **When** every star frame after a GoTo's
   progress first reads `solving` solves at 0.7 times its true field of view, so that none is taken as
   a sync, **Then** the GoTo ends `failed` between 60 and 65 s after that moment, with a reason that
   names the last such frame and ends ` solved but was not taken as a sync`.
5. **Given** the committed `crates/finder/README.md`, **Then** it says `When 60 s pass after settling with
   frames solved but none taken as a sync, the GoTo or second sync ends` and nowhere says `When 30 s
   pass after settling`.

---

### User Story 6 - The page and the safety pages say that the telescope goes back by itself (Priority: P1)

As the observer, I want the page to say when the telescope is about to move by itself, so that I stop the
run before I work at it.

**Why this priority**: US1 moves the telescope a minute after someone touched it.

**Independent Test**: `crates/finder/web/src/components/ImagingRunGoBack.test.tsx` and
`crates/finder/tests/console/imaging_run_go_back_docs.rs`, both new.

**Acceptance Scenarios**:

1. **Given** the Image page with a run whose `state` is `going_back`, **Then** the run's message is shown as an
   alert, with no `Run stages` list and with `Stop imaging run`; and **Given** the page with no run, **Then**
   below `Start imaging run` it says `After a push by hand, the run goes back to its target by itself once
   the telescope has been still for 1 minute. Stop the run before you move the telescope.`, each proven by a
   committed test.
2. **Given** the committed pages, **Then** `docs/safety-and-security.md` says `During an imaging run the
   telescope goes back to its target by itself after a push by hand, once it has been still for 1 minute.
   Stop the run before you move it by hand, or work at it.` and still says `A push by hand also ends the
   plan with nothing moved`, now of a push the run is not back from; and `docs/architecture.md` and
   `GLOSSARY.md` say that a followed push ends when an imaging run goes back.

### Edge Cases

- **Someone is still at the telescope** when it goes back: the page's alert and the start form say that it
  will move, and the console's Stop works throughout. A hand on the focuser, or a push of 5′ or less, is
  not seen and does not start the minute again.
- **The observer goes back first**, with Track on or Recenter: the telescope goes at once, and the run goes on
  after its minute, or ends `stopped` with its stack saved if it reads Track off in between. Under a plan the
  press is refused, as every move is: stop the plan first.
- **Track ends for a fault before the run has asked**: the run does not ask. It waits for Track to be turned
  on, and ends at 10 minutes.
- **A push during the focus pause** closes the aid. Once back, the run checks focus again, and pauses again
  when it is still out.
- **Cloud, or a covered finder camera, after a push**: with no solve the run does not ask, so nothing moves, and
  it ends at 10 minutes.
- **A bump that turned the finder camera on the tube**: Track goes back by the finder camera, so the target
  can be off the sensor's centre. Accepted subs then steer it in, and a sub more than half a frame off is
  dropped, as today.
- **A target that sinks below the minimum altitude during the wait**: Track refuses it and the run ends
  `pushed_away`. A plan then ends too, though it may have had another target.
- **The time away counts** toward the run's `duration_s`, and so toward a plan's share, as a wait for Track does
  today. A short share, such as a mosaic's stars-only panel (098), can be used up by one bump.
- **A console that restarts during the wait** ends the run, and a plan comes back as 077 brings back any
  interrupted run.
- **Below 5 steady readings, the focus aid says nothing new**: the record waits, and `found`, the best and
  the trend read as before.
- **A field read that settles but never holds five readings** keeps its last settled reading and that
  reading's verdict, and notes nothing. With no record at all the page says `No focus record for this
  camera yet. Run the focus aid through focus to make one.` and Start's focus step stays open.
- **A field read that the observer stops a second time** notes nothing, as before.
- **An offset frame that is itself lit** (a leak bright enough at the shortest exposure): the two tests
  before this one, on the offset level and the median, still stand.
- **A cooler with no temperature or no set point reported**: no fault, as today.

## Requirements *(mandatory)*

### Functional Requirements

**The run after a push (US1)**

- **FR-001**: While an imaging run is on, a push that Track follows, or that has read `moving` for 10 s, SHALL
  put the run in the state `going_back` instead of ending it. This changes 037's ending `pushed_away`, "A
  push by hand settled away from the target or lasted too long", to a push the run is not back from.
- **FR-002**: The run SHALL ask Track for its target once for each push, when Track has held the place it was
  left at for 60 s with no push seen in them, is steady, and the finder camera's last live solve is at most
  5 s old. It SHALL not ask again when that way back fails.
- **FR-003**: `going_back` SHALL end only when Track tracks the target steadily after that ask, or when a push
  ended within 5′ of the target before Track followed it. A stacking run then goes on with the same stack; an
  earlier one begins its steps again with its first frame.
- **FR-004**: A run that is `going_back` SHALL end `pushed_away`, its stack saved, 600 s after it saw the push,
  when it is stopped, when its ask is refused, and when the mount or the stack ends it; all but the first two
  keep the cause as a warning. An ending whose reason is `stopped` or `target_changed`, other than the run's
  own stop, stays as it is. A mount that is slewing back at the 600 s or at the run's stop SHALL be stopped.
  The run's own limits wait until it is back. A push whose place is below the minimum altitude SHALL end the
  run `pushed_away`, not `too_low`.
- **FR-005**: From the push the run saw until it is back, its stack SHALL start no exposure. A stack with no run
  SHALL go on as today, and no stack SHALL inherit the hold of one before it.
- **FR-006**: The run's message SHALL say that the telescope will move by itself and when, then that it is
  going back, or that it could not; a run that went back by itself SHALL keep one warning that says so
  (US1-S1, US1-S3).
- **FR-007**: The Image page SHALL show that message as an alert and say the rule on the start form, below its
  button (US6-S1).
- **FR-008**: The README SHALL say the rule (US1-S9).
- **FR-009**: Before the stack, the run SHALL ask for a re-point or a centring only when Track is steady, so that
  a push in its first 10 s is seen before the telescope moves (US1-S4).
- **FR-010**: The safety page, the architecture page and the glossary SHALL say the rule (US6-S2).

FR-011 and FR-012 are not used.

**The dark test (US2)**

- **FR-013**: `lit_samples` SHALL take levels and use their noises, with the mosaic's own medians, both for the
  count and to set hot samples aside. This changes 034 FR-040, "how many samples of a mosaic stand more
  than 8 times their colour's noise above their colour's median".
- **FR-014**: A set of darks SHALL count the bright samples of its offset frame and of each dark with the
  offset frame's levels, and refuse a dark that holds more than 8 and more than one in 10,000 of its
  samples more than the offset frame, with `the darks are not dark: one holds <n> more bright samples
  than the offset frame; cover the telescope`. This changes 034 FR-025's third refusal, "when any dark's
  `lit_samples`, n, is above 8 and above one in 10,000 of its samples". The other two refusals, their
  order and `anyway` stay.
- **FR-015**: The README and the hardware page SHALL say so, with what was and was not measured (US2-S6).

**The focus record (US3)**

- **FR-016**: The focus aid SHALL give a record reading once at least five readings are held since the last
  change: the median of the last five. What drops the readings held (033 FR-016) drops these too, and so
  does a move to another tile. The settled reading, the trend, the best and `found` stay as 033 FR-015,
  FR-017 and FR-018 have them.
- **FR-017**: The record SHALL be noted from the record reading, not the settled one. This changes 033
  FR-011, "`Kept::note` SHALL take a settled reading", and FR-025, "Each settled reading SHALL then be
  noted in the focus record"; the rest of both stays: each settled reading is judged against the record
  as it stood before, and a focus check notes nothing (033 FR-026).
- **FR-018**: A field read SHALL end at its first record reading, its first frame that cannot be measured or
  fifteen frames. At fifteen it SHALL keep its last settled reading with that reading's verdict and note
  nothing, and read `unmeasurable` only when no reading settled. This changes 066 FR-017, "until its
  first settled reading, first unmeasurable frame or nine frames".
- **FR-019**: The README, the glossary and the console tour SHALL say so (US3-S9).

**Status (US4)**

- **FR-020**: The imaging camera's row SHALL read `look` with `· not holding its set point of <s> °C` and the
  short word `cooler not holding` when the camera is ready, its cooler is on, and for 180 s its reading
  has come no nearer to the set point than it had already been while more than 3 °C above it, or more
  than 3 °C below it with a cooler power above 0 reported. Any read of which that is not true, a change
  of the set point, and 30 s without a read each start the 180 s again; a single failed read does not.
  This replaces 071 FR-014's "`look` with `· at full power above its set point`".
- **FR-021**: The README's Status table SHALL say so (US4-S7).

**GoTo (US5)**

- **FR-022**: A GoTo and a second sync SHALL wait 60 s, not 30 s, after settling for a solve the model takes
  as a sync. This changes 053 FR-004's "wait on within the same 30 s", FR-006's "When the 30 s pass" and
  FR-010's "the 30 s wait", and 067 FR-004's; the reasons they end with stay.
- **FR-023**: The README SHALL say 60 s (US5-S5).

### Key Entities

- **Going back**: a run's state from the push it saw until Track tracks its target steadily again: a wait until
  the telescope is still, then a GoTo. At most 10 minutes.
- **Record reading**: the median the focus record is noted from: the last five steady readings.

## Success Criteria *(mandatory)*

- **SC-001**: One bump during an imaging run costs about 2 minutes, not the run, and under a plan not the
  night.
- **SC-002**: After a push that Track followed during a run, the telescope never moves by itself until Track has
  held one place for 60 s, and never once that run has ended.
- **SC-003**: Of the frames measured, all 20 capped darks and flat darks that pass the level test are taken, up
  to 12.5 s, and the four uncovered ones of 1 s and longer are refused. Two uncovered ones of 0.5 s through a
  narrowband filter still pass, as today.
- **SC-004**: Replaying the readings of six stacks with the focuser untouched, about 23 in 100 later checks
  read soft against a record made from 13 readings, where 32 do today.
- **SC-005**: A cooler frozen more than 3 °C from its set point at full power shows on Status within about 3
  minutes.

## Assumptions

- After a push Track holds the new place, and a GoTo from there works: seen once, on the night.
- One still minute stands in for "nobody is touching it". It is not measured, and the pages say what they
  cannot see.
- The stack takes subs from before and after a push together, because it places each sub by its own solve
  (`crates/finder/src/imaging/stack/service.rs:1380`).

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-008, FR-009]
  concurrent_with: [US2, US3, US4, US5]
US2:
  depends_on: []
  consumes: {}
  implements: [FR-013, FR-014, FR-015]
  concurrent_with: [US1, US3, US4, US5, US6]
US3:
  depends_on: []
  consumes: {}
  implements: [FR-016, FR-017, FR-018, FR-019]
  concurrent_with: [US1, US2, US4, US5, US6]
US4:
  depends_on: []
  consumes: {}
  implements: [FR-020, FR-021]
  concurrent_with: [US1, US2, US3, US5, US6]
US5:
  depends_on: []
  consumes: {}
  implements: [FR-022, FR-023]
  concurrent_with: [US1, US2, US3, US4, US6]
US6:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/imaging/run.rs::STATES]}
  implements: [FR-007, FR-010]
  concurrent_with: [US2, US3, US4, US5]
```

Six stories, five of them roots. US6 follows US1, whose state word its page shows. The roots share only the
README, the glossary and a test binary's module list, each in its own section or line (plan.md § Refinement
Record).
