---
state: draft
depends_on_landed: ["033-focus-reading-and-aid", "034-dark-and-flat-frames", "038-track-follows-a-push", "053-second-sync-fits-base-tilt", "066-one-focus-button-follows-a-star", "069-observe-shows-one-target-first", "071-console-reports-every-component", "073-faults-stop-safely-and-say-so", "075-focus-knows-tonights-optics", "076-small-faults-need-no-hand", "077-imaging-plan-runs-the-night", "079-image-holds-the-imaging-plan", "091-optics-reset-keeps-the-focus-record", "092-imaging-plan-safety-and-endings", "093-reversal-and-doubted-aim"]
---
<!--
Drafted 2026-12-21 against `main` at 76ef5bb9, from the field night of 2026-12-19 and the seat's
measurements of its frames and logs. Every `path:line` here was read at that commit. Nothing was
built or run for this draft; plan.md § What was read says which claims rest on reading alone.
-->
# Feature Specification: A Plan That Can Ride Out a Bump, and Five Night Faults

**Feature Branch**: `096-a-push-and-five-night-faults`

**Created**: 2026-12-21

**Status**: Draft

**Input**: One field night left six things to change. **A bump**: the telescope was bumped during an
imaging run, Track followed the push, and a GoTo a few minutes later worked. Under an unattended
imaging plan the same bump would have ended the night, because 092 ends the plan at any push. The
owner wants a setting, off by default, that lets the plan go on by itself (US1, US2). **Darks**: the
dark test refused capped darks, because it takes the sensor's own noise for light (US3). **Focus**:
three readings are too few for a record that judges the whole night (US4). **Cooler**: the console
showed `Ready` while the sensor read 14 °C from its set point and did not move (US5). **GoTo**: it
gave up 30 s after settling, about 10 s before the frames solved again (US6).

## Clarifications

### Session 2026-12-21 (the owner's calls)

- Q: May a plan go on after a push by hand? → A: Yes, as a setting that is off by default. With it
  off, 092 stands unchanged.
- Q: What must be true before the telescope moves by itself again? → A: 5 minutes with nobody
  touching it: Track holds its place, the finder camera solves, and no new push.
- Q: Which faults? → A: The five of US3 to US6 and the setting (US1, US2). Out of scope, each its own
  work: the bad-pixel map, a shroud, mosaics (drafts 094 and 095), phone alerts, a cooler alert from
  the plan, Keep on Start's focus step, Track left on after a single run, and subs too short to solve.

### Session 2026-12-21 (what the code settles, decided while drafting)

- Q: What is the setting called? → A: `go_back_after_push`. Draft 095 uses `carry_on` for something
  else.
- Q: May an agent set it over MCP? → A: No tool sets `rest_at_end` today: an agent reads it in the
  plan's view, and the observer sets it on the page (`crates/finder/src/mcp/tools.rs:1690-1830`).
  This setting is offered the same way, so the console keeps 54 tools.
- Q: What state does the plan show while it waits? → A: `waiting`, or `paused` when the breaker had
  paused it. Every rule that reads those two states (the stops, the guards, the camera's hold) then
  holds during the wait with no change; a new key `push_wait` says why it waits.
- Q: Does a second push during the wait count as another bump? → A: No. It starts the 5 minutes
  again; the 30 minutes run on. A bump counted is an imaging run that a push ended.
- Q: What if the setting is turned off during the wait? → A: The plan ends as 092 ends it.
- Q: How long may solves be missing before the 5 minutes start again? → A: 30 s. On another night
  solves were missing for 20 to 30 s and came back with nothing touched (US6's evidence).
- Q: Which reading does Start's focus step wait for? → A: 075's step closes on the aid's verdict,
  which needs a record to judge against. With no record it closes today at the fourth steady reading
  and then at the sixth: five make the record, the next is judged. The page shows the reading from
  the first one and, until there is a record, `No focus record for this camera yet. Run the focus
  aid through focus to make one.` as today.
- Q: Does one rule replace the cooler's full-power rule? → A: Yes (D4).
- Q: Who shares GoTo's wait? → A: The second sync and Track's first move share it, so all three wait
  60 s. A rest returns before it, and an imaging run and a plan put no time limit on a move
  (`crates/finder/src/goto.rs:1413-1416`, `crates/finder/src/goto.rs:1485`,
  `crates/finder/src/imaging/run.rs:1083`). No page counts the 30 s down.

## Owner decisions

1. **D1: the three numbers.** (US1.) The plan goes on after **5 still minutes**; it rides out **3
   pushes a night** and ends at the fourth; it gives up **30 minutes** after a push without 5 still
   minutes. **Recommendation: take all three.** A second bump soon after the first starts the 5
   minutes again; more than three in a night means someone, or something, is at the telescope.
2. **D2: off again by itself.** (US1.) (a) The setting goes back to off with every new list and every
   start of an ended plan, so nobody finds the telescope moving by a choice made on another night.
   (b) It stays until changed. **Recommendation: (a).**
3. **D3: a console restart during the wait.** (US1.) Track is off after a restart, so "Track holds its
   place" cannot come true. (a) The plan then ends as a push does, 30 minutes after the bump, and
   nothing moves. (b) After a restart, judge stillness from the finder camera's solves alone, with a
   second rule for a telescope that stands still while the sky turns. **Recommendation: (a)**: a
   restart within minutes of a bump is rare, and it needs no second rule.
4. **D4: one cooler rule.** (US5.) (a) `not holding its set point`, more than 3 °C off and no nearer
   for 3 minutes, replaces today's `at full power above its set point`, which also shows during every
   normal cool-down. A cooler stuck between 1 and 3 °C from its set point then shows no fault. (b) Keep
   both. **Recommendation: (a).**

## Owner approvals

Landed tests this spec changes. Each keeps its meaning.

1. **US2**: the page's fixtures gain the new key, `go_back_after_push: false`
   (`crates/finder/web/src/test/planViews.ts:42`), and the new route in the list of allowed writes
   (`crates/finder/web/src/test/imagePlan.ts:27-32`).
2. **US3**: the five `lit_samples` calls in `crates/finder/tests/console/calibration.rs:636-642` pass
   the mosaic's own levels; the expected counts 21, 0, 0, 9 and 0 stay.
3. **US3**: `crates/finder/tests/console/calibration_darks.rs:490` expects the new ending of the
   refusal; its `Script` (`:51`) gains one field, absent for every landed test.
4. **US4**: `crates/finder/tests/console/imaging_focus_aid.rs:422-434` and `:466`: no record at three
   readings, the second view at six readings, and 9 + 6 solver calls.
5. **US4**: `crates/finder/tests/console/imaging_focus_far_out.rs:363`: the view before the stop waits
   for 10 readings, not 8, so the new tile has five.
6. **US4**: `crates/finder/tests/console/imaging_focus_check.rs:595`: 8 frames a step, not 6 (two are
   set aside after each turn).
7. **US4**: `crates/finder/tests/console/focus_tile_once.rs:171` and
   `crates/finder/tests/console/setup_optics.rs:179` wait for tonight's record before they stop the
   aid.
8. **US5**: `crates/finder/tests/console/status_parts.rs:278`, `:328-399` and `:407`: the table's
   cooler power becomes whether the cooler is failing to hold; its two full-power rows expect the new
   words. `crates/finder/tests/console/status_docs.rs:44` expects the README's new row.
9. **US6**: `crates/finder/tests/motion/goto/field.rs:141` expects 60 to 65 s, not at most 35 s;
   `crates/finder/tests/console/model_docs.rs:27` expects `When 60 s pass`.

## User Scenarios & Testing *(mandatory)*

Tests run under the gates' `cargo nextest run --workspace --all-targets --all-features --locked` and
the page's `npm test`, all in paused time. T is console time 1,768,528,800 (Unix seconds).

- **The scripted plan**: `Plan` over `imaging::plan::script::Script`, as
  `crates/finder/tests/console/imaging_plan_push.rs` builds it. The plan polls every second, its
  night ends at T + 30,000, and every target is up all night unless a scenario says otherwise. "The
  calls" are the parts' own record of what they were asked. The parts' hold is `Solved` (Track holds
  its place and the finder camera has just solved), `Unsolved` (Track holds, no recent solve) or
  `Lost` (Track off, or a push still moving).
- Expected values come from literals, the scripts' records, the simulator's own mount and the
  committed pages, never from the code under test.

### User Story 1 - An imaging plan can go on by itself after a push by hand (Priority: P1)

As the observer who leaves the telescope to an imaging plan, I want to choose that a bump does not end
the night: the plan waits until nobody has touched the telescope for 5 minutes, then goes on.

**Why this priority**: Under an unattended plan the night's bump would have ended the imaging, though a GoTo
worked again 4 minutes later.

**Independent Test**: `crates/finder/tests/console/imaging_plan_go_back.rs` and
`crates/finder/tests/motion/imaging_plan_hold.rs`, both new.

**Acceptance Scenarios**:

1. **Given** a scripted plan of `M42` for 3600 s with `rest_at_end` true whose `go_back_after_push` was
   never set, started at T, its run stacking from T + 120, **When** the run ends `pushed_away` with its
   stack saved at T + 1000, **Then** by T + 1003 the view reads `go_back_after_push` false, `state`
   `ended`, `ended.reason` `pushed_away`, `ended.rested` false and `ended.message` `The plan ended
   because the telescope was pushed by hand. It has not been rested: cap it before sunrise.`, it has no
   `push_wait`, and the only calls after the start are `track_off` and `cooler_off`, each proven by a
   committed test.
2. **Given** a scripted plan of `M42` for 3600 s set with `go_back_after_push` true and started at T, its
   run stacking from T + 120, whose parts' hold is `Lost` until T + 1010 and `Solved` from then on,
   **When** the run ends `pushed_away` with its stack saved at T + 1000, **Then** at T + 1005 the view's
   `state` is `waiting`, `ended` is null, `items[0].failures` is 0, `items[0].stacked_s` is 880 within
   2, `push_wait.since` is T + 1000 within 2, `push_wait.ends_at` is 1800 s after it and
   `push_wait.goes_on_at` is null, and the newest alert is of kind `pushed` and says `The telescope was
   pushed by hand during the run on M42. Once it has been still for 5 minutes, it moves by itself to
   the plan's next run.`; at T + 1100 `push_wait.goes_on_at` is T + 1310 within 2; the parts are asked
   for nothing until T + 1308; and by T + 1313 their next call begins `start M42`, the view has no
   `push_wait` and its `state` is `running`, and the newest alert is of kind `pushed` and says `The
   telescope has been still for 5 minutes since the push: the imaging plan goes on, and moves it by
   itself.`, each proven by a committed test.
3. **Given** a scripted plan of `M42` with `go_back_after_push` true whose run a push ended at T + 1000, and
   whose parts' hold is `Solved` from T + 1010, `Lost` from T + 1200 to T + 1206 as a new push moves the
   telescope, and `Solved` again after that, **When** the plan waits, **Then** its next `start` comes
   between T + 1504 and T + 1511, and at T + 1400 `push_wait.ends_at` is still T + 2800 within 2.
4. **Given** three scripted plans of `M42` with `go_back_after_push` true, each with a run a push ended at
   T + 1000 and a hold that is `Solved` from T + 1010 except that it is `Unsolved` in the first from
   T + 1200 to T + 1220, in the second from T + 1200 to T + 1240 and in the third from T + 1300 to
   T + 1320, **When** each waits, **Then** the first plan's next `start` comes between T + 1308 and
   T + 1313 (20 s without a solve is forgiven), the second's between T + 1538 and T + 1543 (40 s starts
   the 5 minutes again) and the third's between T + 1318 and T + 1323 (it moves only on a solve).
5. **Given** a scripted plan of `M42` for 40,000 s with `go_back_after_push` and `rest_at_end` true, its
   parts' hold always `Solved`, **When** four runs in turn each end `pushed_away` 500 s after their
   start, **Then** after each of the first three the plan waits and the next `start` comes 298 to 305 s
   after the push; and within 3 s of the fourth the plan is `ended` with reason `pushed_away` and
   `rested` false, the calls hold four that begin `start M42`, and the only calls after the fourth of
   them are `track_off` and `cooler_off`.
6. **Given** a scripted plan of `M42` with `go_back_after_push` and `rest_at_end` true, whose parts' hold
   is always `Lost`, **When** a push ends its run at T + 1000, **Then** at T + 2795 its `state` is
   `waiting` and nothing has been called since the start, and by T + 2804 it is `ended` with reason
   `pushed_away`, `rested` false and the message `The plan ended because the telescope was pushed by
   hand. It has not been rested: cap it before sunrise.`, the only calls since the start being
   `track_off` and `cooler_off`, each proven by a committed test.
7. **Given** a scripted plan of `M42` for 40,000 s with `go_back_after_push` and `rest_at_end` true, whose
   night ends at T + 30,000 and whose parts' hold is always `Solved`, **When** a push ends its run at
   T + 29,900, **Then** by T + 30,003 the plan is `ended` with reason `pushed_away` and `rested` false,
   and the only calls after the start are `track_off` and `cooler_off`.
8. **Given** a scripted plan of `M42` for 40,000 s with `go_back_after_push` true, `rest_at_end` true in
   one and false in the other, whose parts' hold is always `Solved` and whose night ends at T + 30,000,
   **When** a push ends the first run at T + 1000 and the plan's second run stacks until the night
   ends, **Then** both plans end with reason `night_end`; the first has a call that begins `rest` and
   `ended.rested` true, the second has no such call.
9. **Given** three scripted plans of `M42` with `go_back_after_push` and `rest_at_end` true, each waiting
   since a push ended its run at T + 1000 with its hold `Lost`, **When** at T + 1100 the first gets the
   console's Stop, the second the plan's own stop with `rest` true and the third
   `go_back_after_push` false, **Then** by T + 1103 the first is `ended` with reason `stopped` and only
   `cooler_off` called since the start; the second is `ended` with reason `plan_stopped` and
   `rested` true, with a call that begins `rest`; and the third is `ended` with reason `pushed_away`,
   with only `track_off` and `cooler_off` called since the start.
10. **Given** a scripted plan with `go_back_after_push` and `rest_at_end` true whose run is stacking,
    **When** the plan is stopped with `rest` true and, while the run saves, that run ends
    `pushed_away`, **Then** the plan is `ended` with reason `pushed_away` and `rested` false, and no
    call begins `rest`.
11. **Given** two scripted plans with `go_back_after_push` true and the hold always `Solved`, each `paused`
    at P after two runs that saved no stack, so that a retry starts at P + 900, **When** a push ends
    the first plan's retry at P + 1400 with its stack saved and the second's at P + 1000 with no stack,
    **Then** the first plan is `waiting`, no longer `paused`, and its next `start` comes between
    P + 1698 and P + 1705; the second stays `paused` with a `push_wait`, its next `start` comes
    between P + 1798 and P + 1805, its item's `failures` stays 2, and nothing is called between the
    push and that `start`.
12. **Given** the saved record of a plan of `M42` for 3600 s in format `imaging-plan/1`, `state`
    `waiting`, with `go_back_after_push` true, `pushes` 1 and `push_wait` T + 1000, **When** a console
    loads it at T + 1100, **Then** with its parts' hold always `Solved` no `start` is called before
    T + 1400 and one is by T + 1470; with the hold always `Lost` the plan is `ended` with reason
    `pushed_away` by T + 2804 and only `track_off` and `cooler_off` were called; and the same record
    without those three keys loads, reads `go_back_after_push` false with no `push_wait`, and its next
    `start` is called by T + 1170.
13. **Given** a scripted plan, **Then** `set_go_back_after_push` answers `no imaging plan is set` before a
    list is set and `the imaging plan is ending or has ended` once it has ended; a value of true set on
    a `ready` plan still reads true after the plan is started, reads false after its list is set again,
    and reads false after an ended plan that had it true is started again.
14. **Given** the simulated console with an imaging plan set and ready, **Then** `PUT
    /api/imaging/plan/go_back_after_push` with `{"go_back_after_push":true}` answers 200 with the plan's
    view reading `go_back_after_push` true; with `{}` and with `{"go_back_after_push":"yes"}` it answers
    400 with `go_back_after_push must be true or false`, and `GET /api/imaging/plan` still reads true;
    and with a foreign `Origin` it answers 403 and changes nothing. With no plan set it answers 409 with
    `no imaging plan is set`.
15. **Given** the simulated telescope with Track settled on `M42` and the finder camera solving, **When**
    the mount is pushed 2° down, **Then** the console's own parts read the hold `Solved` before the
    push, `Lost` while the session's `track.push.state` is `moving`, and `Solved` again within 10 s of
    it reading `following`; `Unsolved` once star frames come 20 s apart and the last solve is more than
    5 s old; and `Lost` after Track is turned off.
16. **Given** the committed pages, **Then** `crates/finder/README.md` has a table row that begins `| `PUT
    /api/imaging/plan/go_back_after_push` |` and, under `## An imaging plan`, says that with
    `go_back_after_push` true the plan moves the telescope by itself after 5 still minutes, that it
    rides out three pushes a night, that it ends 30 minutes after a push without them, and that the
    setting is off for every new list and every new night; `docs/safety-and-security.md` says `With
    go_back_after_push set, a push by hand does not end the plan: the telescope moves by itself once it
    has been still for 5 minutes, with nobody at it.`; and `docs/architecture.md` says a push ends the
    plan unless it is set to go on.

---

### User Story 2 - The page and MCP show the setting (Priority: P1)

As the observer, I want the choice beside the rest choice, in words that say the telescope will move by
itself, and to see what the plan is waiting for. As an agent, I want to be told that only the observer
sets it.

**Why this priority**: Without the page nobody at the telescope can turn US1 on.

**Independent Test**: `crates/finder/web/src/components/GoBackChoice.test.tsx` and
`crates/finder/tests/mcp/imaging_plan_go_back.rs`, both new.

**Acceptance Scenarios**:

1. **Given** the Image page's imaging plan block with a `ready` plan whose view reads
   `go_back_after_push` false, **Then** after the checkbox `Rest the telescope when the plan ends` it
   shows an unticked checkbox named `After a push by hand, go on by itself` and the words `The telescope
   then moves by itself, with nobody at it, once it has been still for 5 minutes. Off again with every
   new list and every new night.`; **When** the checkbox is pressed, **Then** the page sends `PUT
   /api/imaging/plan/go_back_after_push` with the body `{"go_back_after_push":true}` once, the checkbox
   and `Start imaging plan` are disabled until the answer, and the answered view is shown, ticked, each
   proven by a committed test.
2. **Given** the same block, **When** the console answers that press with 409 and `the imaging plan is
   ending or has ended`, **Then** the page shows those words as an alert and the checkbox stays
   unticked.
3. **Given** plan views whose `state` is `running`, `waiting` and `paused`, **Then** the block shows the
   checkbox `After a push by hand, go on by itself` in each; and with `state` `resting` or `ended` it
   shows none, each proven by a committed test.
4. **Given** a plan view whose `state` is `waiting` with a `push_wait` whose `goes_on_at` is null and whose
   `ends_at` is 21:40 on the page's clock, **Then** the block's state line is an alert that reads
   `Waiting after a push by hand: the telescope moves by itself once it has been still for 5 minutes.
   If it is not by 21:40, the imaging plan ends.`; with `goes_on_at` 21:15 it reads `Waiting after a
   push by hand: if it stays still, the telescope moves by itself at 21:15.`; and a `paused` view with
   a `push_wait` reads the same words in place of the pause's, each proven by a committed test.
5. **Given** the tools the MCP door lists, **Then** there are 54, no tool's input schema has a property
   `go_back_after_push`, and the descriptions of `get_imaging_plan` and `start_imaging_plan` both say
   `With go_back_after_push true the telescope moves by itself after a push by hand, with nobody at it:
   only the observer sets it, on the page, so ask them first.`, each proven by a committed test.
6. **Given** the committed pages, **Then** the README's `get_imaging_plan` bullet names
   `go_back_after_push` and `push_wait` and says only the observer sets it, and `docs/console-tour.md`
   § The imaging plan names the checkbox `After a push by hand, go on by itself` and says it is off for
   every new list and every new night.

---

### User Story 3 - The dark test measures against the set's own offset frame (Priority: P2)

As the observer with the telescope capped, I want darks to be taken, so that I don't learn to press
Take them anyway.

**Why this priority**: Read back on the night's frames, the test refuses capped darks and passes two
uncovered ones.

**Independent Test**: new tests at the end of `crates/finder/tests/console/calibration.rs` and
`crates/finder/tests/console/calibration_darks.rs`.

**Acceptance Scenarios**:

1. **Given** two 64 by 64 mosaics whose samples are 100 except that one in four of each colour is lower:
   a dark whose low samples are 96 and which holds ten separate 2 by 2 blocks at 160, and an offset
   frame whose low samples are 88, **Then** `lit_samples` counts 40 of the dark's samples against the
   dark's own levels and 0 against the offset frame's.
2. **Given** two 64 by 64 mosaics whose samples are 100 except that one in four of each colour is lower:
   a dark whose low samples are 80 and which holds ten separate 2 by 2 blocks at 200, and an offset
   frame whose low samples are 92, **Then** `lit_samples` counts 0 of the dark's samples against the
   dark's own levels and 40 against the offset frame's.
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
6. **Given** the committed pages, **Then** the README's dark test says the third refusal counts bright
   samples in the offset frame and in each dark against the offset frame's own median and noise, and
   holds the words `one holds <n> more bright samples than the offset frame`; and `docs/hardware.md` no
   longer says the dark check reads amp glow as light.

---

### User Story 4 - The focus record needs five steady readings (Priority: P2)

As the observer, I want the focus record set only by a reading worth judging the night against, so that
a lucky three frames do not make every later focus read soft.

**Why this priority**: The night's record was 3.72″ where the median of 13 readings at the same focus was
4.38″, so every later check read soft.

**Independent Test**: new tests in `crates/finder/tests/console/imaging_focus_arithmetic.rs`,
`imaging_focus_aid.rs` and `imaging_focus_star_run.rs`.

**Acceptance Scenarios**:

1. **Given** the focus aid's arithmetic fed the readings 4.0, 4.4, 4.2, 4.6 and 4.4 and then twelve of 4.8,
   **Then** the settled reading is given from the third reading on, as today; the record's reading is
   absent after each of the first four, is 4.4 after the fifth (the median of all five), and after the
   seventeenth is 4.8 (the median of the last fifteen).
2. **Given** the arithmetic holding six readings of 4.0, **When** a reading of 6.0 comes, a change of more
   than 15%, and then readings of 6.0, **Then** the record's reading is absent at the change, at the
   frame set aside after it and at the next four, and is 6.0 at the fifth held after it.
3. **Given** the scripted focus aid with no record, its solver reading 2.60, 2.62, 2.58, 2.70 and 2.70
   sensor pixels and then 2.70, at 2.1909906″ a sensor pixel, **When** the aid is started, **Then** at
   three readings the view has a median of 5.696576″ and the verdict `no_record`, and `focus.record`
   has no `tonight`; at five it has `tonight` at 2.62 sensor pixels and the verdict is still
   `no_record`; and at six the verdict is `good` against tonight's record.
4. **Given** the scripted focus aid reading a far-out tile for the time being, **When** three readings of
   12.0 settle it, the new search finds another tile and five readings of 11.0 follow, **Then**
   `focus.json` holds no `tonight` before the fifth of them and 11.0 after it: no reading of the old
   tile counts.
5. **Given** the simulated camera following a focus star while Fine at a focus error of 6.0, with no
   record, **When** the aid is stopped, **Then** the field read takes at least five frames of its
   focus region, ends `done` with the verdict `no_record`, and leaves tonight's record within 2% of the
   simulator's own size at that error.
6. **Given** the scripted focus aid in a field read whose focus region reads 3.0 and 4.0 sensor pixels
   turn and turn about, **When** nine frames have been read, **Then** the field read ends `done` with
   the verdict `unmeasurable` and `focus.json` holds no record.
7. **Given** a found region and no record, **When** a focus check is run with a solver that always reads 3.0
   sensor pixels, **Then** it ends `done` after 3 readings with the verdict `no_record`, and
   `focus.json` holds no record.
8. **Given** the committed pages, **Then** the README's focus record section says the record is noted from
   the median of the last readings held, at most 15, once at least five are held since the focuser last
   turned, and the glossary's Focus record and Settled reading say the same.

---

### User Story 5 - Status says when the cooler is not holding its set point (Priority: P3)

As the observer, I want Status to flag a cooler that has left its set point, so that I don't take an
hour of subs at the wrong temperature.

**Why this priority**: It happened once, and power-cycling the camera cured it.

**Independent Test**: `crates/finder/tests/console/status_cooler.rs`, new.

**Acceptance Scenarios**:

1. **Given** a console whose imaging camera has its cooler on, a set point of -10.0 °C and a reading that
   stays at -24.2 °C from the moment it connects, **Then** 170 s later `GET /api/status` has the
   `imaging_camera` row `up` with the words `Ready · -24.2 °C, cooler on`; and 190 s after it connected
   the row is `look` with the words `Ready · -24.2 °C, cooler on · not holding its set point of -10.0
   °C` and the short word `cooler not holding`.
2. **Given** a console whose imaging camera's cooler is turned on at 18.0 °C with a set point of -10.0 °C at
   100 % power, and whose reading falls 0.6 °C every 60 s, **Then** the `imaging_camera` row is `up` at
   every read, one each 10 s, for 45 minutes.
3. **Given** a console whose imaging camera has its cooler on at 100 % power, a set point of -10.0 °C and a
   reading that stays at -7.0 °C, exactly 3 °C away, **Then** after 10 minutes the `imaging_camera` row
   is `up` with the words `Ready · -7.0 °C, cooler on`.
4. **Given** three consoles whose imaging camera's row reads `not holding its set point of -10.0 °C` at
   -24.2 °C, **When** the first's reading comes back to -10.6 °C, the second's cooler is turned off and
   the third's set point is changed to -20.0 °C, **Then** each row is `up` within 5 s; and the third
   reads `look` with `not holding its set point of -20.0 °C` again 190 s later, its reading still
   -24.2 °C.
5. **Given** the committed `crates/finder/README.md`, **Then** its Status table has the row `| Imaging
   camera | its cooler on and its reading more than 3 °C from the set point, no nearer for 3 minutes |
   not answering |`.

---

### User Story 6 - A GoTo waits 60 s for its first solve after settling (Priority: P3)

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

### Edge Cases

- **Track turned off during the wait**, by the observer or by a fault: the hold stays `Lost`, so the plan
  ends as a push within 30 minutes of the bump and nothing moves. Turning Track on during the wait,
  Recenter and a change of target are refused, as during any wait of a plan (077 FR-039).
- **Someone moves the telescope during the wait** and leaves it: a push starts the 5 minutes again, and
  the plan then leaves from the new place, as a GoTo from any place does.
- **Nothing left to image after the wait**: the plan ends `done` and rests as `rest_at_end` says, after the
  same 5 still minutes.
- **A push the console never sees** (a restart in the second it ends the run): the plan comes back as 077
  brings back any interrupted run.
- **Below 5 steady readings, the focus aid says nothing new**: the record waits, and `found`, the best and
  the trend read as before.
- **A field read that the observer stops a second time** notes nothing, as before.
- **An offset frame that is itself lit** (a leak bright enough at the shortest exposure): the two tests
  before this one, on the offset level and the median, still stand. A faint, small leak (20 to 40
  counts over a 60 to 200 px spot) passed before this spec and still does.
- **A cooler with no temperature or no set point reported**: no fault, as today.

## Requirements *(mandatory)*

### Functional Requirements

**The plan after a push (US1)**

- **FR-001**: The plan SHALL carry `go_back_after_push`, false for every new list and at every start of an
  ended plan, kept when a ready plan is started and across a console restart. While it is false, 092
  FR-005 ("A run that ends `pushed_away` when the plan did not ask for the ending and there was no
  console Stop SHALL end the plan with reason `pushed_away`") stands unchanged (D2).
- **FR-002**: `PUT /api/imaging/plan/go_back_after_push` SHALL take
  `{"go_back_after_push":true|false}` under the guards of `PUT /api/imaging/plan/rest_at_end`, answer
  the plan's view, refuse anything else with 400 `go_back_after_push must be true or false`, and
  otherwise refuse as `rest_at_end` does (077 FR-038).
- **FR-003**: With `go_back_after_push` true, a run that ends `pushed_away` when the plan did not ask for the
  ending, there was no console Stop and fewer than three such runs have been ridden out since the plan
  was started, SHALL NOT end the plan: the plan SHALL start a push wait. The run counts as FR-005 of 092
  says: its stacking counts, and it is not failed and does not move the breaker, except that a retry
  that saved a stack ends the pause as today. Track and the cooler are left as they are. This changes
  077 FR-016, "the endings `stopped`, `target_changed` and `pushed_away` SHALL end the plan with reason
  `observer`", as 092 FR-005 left it (D1).
- **FR-004**: During a push wait the plan SHALL ask its parts to start, rest or stop nothing. The wait SHALL
  end, and the plan go on by its rule, at a solve that comes at least 300 s after the first solve of a
  stretch in which Track held one place, no push was moving, and no two solves were more than 30 s
  apart; anything else starts a new stretch. The stretch is not saved, so a restarted console counts it
  from nothing (D3).
- **FR-005**: The plan SHALL end as 092 FR-005 ends it, with its words, no rest, Track off and the cooler
  off, when: a fourth run ends `pushed_away`; 1800 s pass from the push without the wait ending; the
  night ends during the wait; or `go_back_after_push` is set false during it (D1).
- **FR-006**: The console's Stop and the plan's own stop SHALL end the plan during a push wait as during any
  other wait. A `pushed_away` run read during the end steps SHALL still cancel the rest (092 FR-005 and
  D3), whatever `go_back_after_push` says.
- **FR-007**: The plan's view SHALL hold `go_back_after_push` always and, during a push wait only,
  `push_wait` with `since`, `ends_at` and `goes_on_at` (console time; null before a stretch has begun).
  An alert of kind `pushed` SHALL say when a wait begins and when the plan goes on, in the words of
  US1-S2.
- **FR-008**: The plan's file SHALL keep `go_back_after_push`, the number of pushes ridden out and the time
  the wait began; a file without them SHALL load as false, 0 and no wait.
- **FR-009**: The README, the safety page and the architecture page SHALL say what the setting does
  (US1-S16), and keep the sentences landed tests pin.

**Showing it (US2)**

- **FR-010**: The page SHALL show the setting beside the rest choice, before the start and while the plan
  runs, in the words of US2-S1, and SHALL say what a push wait waits for in the words of US2-S4.
- **FR-011**: MCP SHALL show the setting in the plan's view and say in its descriptions that only the
  observer sets it; no tool SHALL take it, and the number of tools stays 54.
- **FR-012**: The README's MCP bullets and the console tour SHALL name it (US2-S6).

**The dark test (US3)**

- **FR-013**: `lit_samples` SHALL take the levels to count against. This changes 034 FR-040, "how many
  samples of a mosaic stand more than 8 times their colour's noise above their colour's median".
- **FR-014**: A set of darks SHALL count the bright samples of its offset frame and of each dark against the
  offset frame's own levels, and refuse a dark that holds more than 8 and more than one in 10,000 of its
  samples more than the offset frame, with `the darks are not dark: one holds <n> more bright samples
  than the offset frame; cover the telescope`. This changes 034 FR-025's third refusal, "when any dark's
  `lit_samples`, n, is above 8 and above one in 10,000 of its samples". The other two refusals, their
  order and `anyway` stay.
- **FR-015**: The README and the hardware page SHALL say so (US3-S6).

**The focus record (US4)**

- **FR-016**: The focus aid SHALL give a record reading once at least five readings are held since the last
  change: the median of the last fifteen of them, or of all if fewer. What drops the readings held (033
  FR-016) drops these too, and so does a move to another tile. The settled reading, the trend, the best
  and `found` stay as 033 FR-015, FR-017 and FR-018 have them.
- **FR-017**: The record SHALL be noted from the record reading, not the settled one. This changes 033
  FR-011, "`Kept::note` SHALL take a settled reading", and FR-025, "Each settled reading SHALL then be
  noted in the focus record"; the rest of both stays: each settled reading is judged against the record
  as it stood before, and a focus check notes nothing (033 FR-026).
- **FR-018**: A field read SHALL end at its first record reading, its first frame that cannot be measured or
  nine frames. This changes 066 FR-017, "until its first settled reading, first unmeasurable frame or
  nine frames".
- **FR-019**: The README, the glossary and the console tour SHALL say so (US4-S8).

**Status (US5)**

- **FR-020**: The imaging camera's row SHALL read `look` with `· not holding its set point of <s> °C` and the
  short word `cooler not holding` when the camera is ready, its cooler is on, and for 180 s its reading
  has been more than 3 °C from the set point and has come no nearer to it than it had already been. A
  new connection, a change of the set point, the cooler off, and a reading within 3 °C each start the
  180 s again. This replaces 071 FR-014's "`look` with `· at full power above its set point`" (D4).
- **FR-021**: The README's Status table SHALL say so (US5-S5).

**GoTo (US6)**

- **FR-022**: A GoTo and a second sync SHALL wait 60 s, not 30 s, after settling for a solve the model takes
  as a sync. This changes 053 FR-004's "wait on within the same 30 s", FR-006's "When the 30 s pass" and
  FR-010's "the 30 s wait", and 067 FR-004's; the reasons they end with stay.
- **FR-023**: The README SHALL say 60 s (US6-S5).

### Key Entities

- **Push wait**: the time from a push that ended an imaging run until the plan goes on or ends: when it
  began, when it gives up, and when it goes on if the telescope stays still.
- **Hold**: what the plan's parts say of the telescope at one moment: Track holds a place and the finder
  camera has just solved, Track holds with no recent solve, or it does not hold.
- **Record reading**: the median the focus record is noted from: five to fifteen steady readings.

## Success Criteria *(mandatory)*

- **SC-001**: With the setting on, one bump costs an unattended plan about 5 minutes and the move back, not
  the night; with it off, nothing about a push changes.
- **SC-002**: With the setting on, the console never moves the telescope sooner than 5 minutes after it was
  last touched.
- **SC-003**: The night's 15 capped darks and flat darks would be taken and its five uncovered frames
  refused (measured on the frames themselves).
- **SC-004**: Replaying the readings of six stacks with the focuser untouched, about 19 in 100 later checks
  read soft against a record made from 13 readings, where 32 do today.
- **SC-005**: A cooler frozen away from its set point shows on Status within about 3 minutes, and a normal
  cool-down never does.

## Assumptions

- A push means more than 5′ (038). A smaller bump is corrected by Track and ends no run.
- After a push Track holds the new place, and a GoTo from there works: seen once, on the night.
- The owner's rule stands that a push is not pulled back unless the owner told the console to; turning the
  setting on is that telling, for one night.
- Whether anyone stands at the telescope is not measured: 5 still minutes stand in for it, and the page's
  words say so.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009]
  concurrent_with: [US3, US4, US5, US6]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/imaging/plan.rs::PushWaitView, crates/finder/src/imaging/routes.rs::put_go_back_after_push]}
  implements: [FR-010, FR-011, FR-012]
  concurrent_with: [US3, US4, US5, US6]
US3:
  depends_on: []
  consumes: {}
  implements: [FR-013, FR-014, FR-015]
  concurrent_with: [US1, US2, US4, US5, US6]
US4:
  depends_on: []
  consumes: {}
  implements: [FR-016, FR-017, FR-018, FR-019]
  concurrent_with: [US1, US2, US3, US5, US6]
US5:
  depends_on: []
  consumes: {}
  implements: [FR-020, FR-021]
  concurrent_with: [US1, US2, US3, US4, US6]
US6:
  depends_on: []
  consumes: {}
  implements: [FR-022, FR-023]
  concurrent_with: [US1, US2, US3, US4, US5]
```

Six stories, five roots, longest chain 2 (US1 → US2). US2 needs the route and the view US1 makes. The
others share only the README, two pages of docs and a test binary's module list, each in its own
section or line (plan.md § Refinement Record).
