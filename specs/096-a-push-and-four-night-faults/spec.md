---
state: draft
depends_on_landed: ["033-focus-reading-and-aid", "034-dark-and-flat-frames", "038-track-follows-a-push", "053-second-sync-fits-base-tilt", "066-one-focus-button-follows-a-star", "069-observe-shows-one-target-first", "071-console-reports-every-component", "073-faults-stop-safely-and-say-so", "075-focus-knows-tonights-optics", "076-small-faults-need-no-hand", "077-imaging-plan-runs-the-night", "079-image-holds-the-imaging-plan", "091-optics-reset-keeps-the-focus-record", "092-imaging-plan-safety-and-endings", "093-reversal-and-doubted-aim"]
---
<!--
Drafted 2026-12-21 against `main` at 76ef5bb9, from the field night of 2026-12-19 and the seat's
measurements of its frames and logs; review round 1 folded the same day. Every `path:line` here was
read at that commit. Nothing was built or run for this draft; plan.md § What was read says which claims rest on reading alone.
-->
# Feature Specification: A Plan That Can Ride Out a Bump, and Four Night Faults

**Feature Branch**: `096-a-push-and-four-night-faults`

**Created**: 2026-12-21

**Status**: Draft

**Input**: Two field nights left five things to change. **A bump**: the telescope was bumped during an
imaging run, Track followed the push, and a GoTo a few minutes later worked. Under an unattended
imaging plan the same bump would have ended the night, because 092 ends the plan at any push. The
owner wants a setting, off by default, that lets the plan go on by itself (US1, US2). And **four
faults**: the dark test refused capped darks, because it takes the sensor's own noise for light (US3);
three readings are too few for a focus record that judges the whole night (US4); the console showed
`Ready` while the sensor read 14 °C from its set point and did not move (US5); and a GoTo gave up 30 s
after settling, about 10 s before the frames solved again (US6).

## Clarifications

### Session 2026-12-21 (the owner's call)

- Q: May a plan go on after a bump? → A: Yes, as a setting that is off by default.

### Session 2026-12-21 (settled while drafting and in review round 1)

- Q: What is out of scope? → A: The bad-pixel map, a shroud, mosaics (drafts 094 and 095), phone alerts,
  a cooler alert from the plan, Keep on Start's focus step, Track left on after a single run, and subs
  too short to solve. Each is its own work.
- Q: What is the setting called? → A: `go_back_after_push`. Draft 095 uses `carry_on` for something
  else.
- Q: How long does the plan watch for another push? → A: Until it really moves the telescope. The 5 still
  minutes are checked right before that move, whatever set its time: the push, a target's rise or the
  breaker's next retry. One rule covers all three.
- Q: May a stop with `rest` true move the telescope while the plan waits after a push? → A: No. The
  owner's answer to 092 D3 settles it: a push read before the rest cancels the rest, asked for or not,
  because someone is at the telescope (`specs/092-imaging-plan-safety-and-endings/spec.md:171-178`).
  The plan ends as a push ends it.
- Q: May an agent set it over MCP? → A: No tool sets `rest_at_end` today: an agent reads it in the
  plan's view, and the observer sets it on the page (`crates/finder/src/mcp/tools.rs:1690-1830`).
  This setting is offered the same way, so the console keeps 54 tools.
- Q: What state does the plan show while it waits? → A: `waiting`, or `paused` when the breaker had
  paused it. Every rule that reads those two states (the stops, the guards, the camera's hold) then
  holds during the wait with no change; a new key `push_wait` says why it waits.
- Q: Does a second push during the wait count as another bump? → A: No. It starts the 5 minutes
  again. A bump counted is an imaging run that a push ended.
- Q: What if the setting is turned off during the wait? → A: The plan ends at once, as 092 ends it, and
  the page says so beside the box.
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

1. **D1: the three numbers.** (US1.) The plan moves the telescope only after **5 still minutes**; it
   rides out **3 pushes a night** and ends at the fourth; it gives up once the telescope has not been
   still for **30 minutes** on end. **Recommendation: take all three.** More than three in a night means
   someone, or something, is at the telescope.
2. **D2: off again by itself.** (US1.) (a) The setting is off for every new list, and off again whenever an
   ended plan is started again. A list that was ticked but not started keeps its tick, even to another
   evening; the box stands right above Start. (b) It stays until changed. **Recommendation: (a).**
3. **D3: when Track is off during the wait.** (US1.) A console restart turns Track off, and Track can end
   itself at its limits while the plan waits hours for a target to rise. "Still" then cannot be told.
   (a) The plan ends as a push does, 30 minutes later, and nothing moves. (b) Judge stillness from the
   finder camera's solves alone, with a second rule for a telescope that stands still while the sky
   turns. **Recommendation: (a)**: both are rare, and it needs no second rule.
4. **D4: one cooler rule.** (US5.) (a) `not holding its set point` replaces today's `at full power above
   its set point`, which also shows during every normal cool-down: more than 3 °C above the set point,
   or more than 3 °C below it while the cooler draws power, and no nearer for 3 minutes. A cooler stuck
   1 to 3 °C above its set point then shows no fault. (b) Keep both. **Recommendation: (a).**

## Owner approvals

Landed tests this spec changes. Each keeps its meaning.

1. **US2**: the page's fixtures gain the new key, `go_back_after_push: false`
   (`crates/finder/web/src/test/planViews.ts:42`), and the new route in the list of allowed writes
   (`crates/finder/web/src/test/imagePlan.ts:27-32`).
2. **US3**: the five `lit_samples` calls in `crates/finder/tests/console/calibration.rs:636-642` pass
   the mosaic's own levels; the expected counts 21, 0, 0, 9 and 0 stay.
3. **US3**: `crates/finder/tests/console/calibration_darks.rs:490` expects the new ending of the
   refusal; its `Script` (`:51`) gains one field, absent for every landed test.
4. **US4**: `crates/finder/tests/console/imaging_focus_aid.rs`: the first view, at three readings, has no
   record (`:422-426`); the second waits for six readings, not five (`:432`), and also expects the
   record's 5.696576″; and there are 9 + 6 solver calls, not 9 + 5 (`:466`). Its script and every other
   value stay.
5. **US4**: `crates/finder/tests/console/imaging_focus_far_out.rs:363`: the view before the stop waits
   for 10 readings, not 8, so the new tile has five.
6. **US4**: `crates/finder/tests/console/imaging_focus_check.rs:595`: 8 frames a step, not 6 (two are
   set aside after each turn).
7. **US4**: `crates/finder/tests/console/focus_tile_once.rs:171` and
   `crates/finder/tests/console/setup_optics.rs:179` wait for tonight's record before they stop the
   aid.
8. **US5**: the table of `crates/finder/tests/console/status_parts.rs:328-401`, whose fourth column, the
   cooler's power, becomes whether the watch says the cooler is not holding (`:278`, `:407`):
   - 18.2 °C with the cooler off (`:329`) and -10.0 °C at 45 % (`:338`): false, still `up`;
   - -8.9 °C at 100 % (`:347`), the full-power row: becomes -24.2 °C, true, `look` with the new words;
   - -9.0 °C at 100 %, -8.9 °C at 99.9 % and at 101 % (`:356`, `:365`, `:374`), the edges of the old rule:
     **dropped**; the new rule's edges are US5-S3 and US5-S5;
   - -8.9 °C with the cooler off (`:383`) and with no set point (`:392`): true, still `up` with their
     words, so neither can ever be flagged.

   `crates/finder/tests/console/status_docs.rs:44` expects the README's new row.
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
the night: the plan waits until the telescope has been still for 5 minutes, then goes on.

**Why this priority**: Under an unattended plan the night's bump would have ended the imaging, though a GoTo
worked again 4 minutes later.

**Independent Test**: `crates/finder/tests/console/imaging_plan_go_back.rs` and
`crates/finder/tests/motion/imaging_plan_hold.rs`, both new.

**Acceptance Scenarios**:

1. **Given** a scripted plan of `M42` for 3600 s set with `go_back_after_push` true and started at T, its
   run stacking from T + 120, whose parts' hold is `Lost` until T + 1010 and `Solved` from then on,
   **When** the run ends `pushed_away` with its stack saved at T + 1000, **Then** at T + 1005 the view's
   `state` is `waiting`, `ended` is null, `items[0].failures` is 0, `items[0].stacked_s` is 880 within
   2, `push_wait.goes_on_at` is null and `push_wait.ends_at` is T + 2800 within 2, and the newest alert
   is of kind `pushed` and says `The telescope was pushed by hand during the run on M42. The imaging
   plan goes on: the telescope moves by itself to its next run, once it has been still for 5
   minutes.`; at T + 1100 `push_wait.goes_on_at` is T + 1310 within 2 and `push_wait.ends_at` is null;
   the parts are asked for nothing until T + 1308; and by T + 1313 their next call begins `start M42`,
   the view has no `push_wait` and its `state` is `running`, and the newest alert is of kind `pushed`
   and says `The telescope has been still for 5 minutes since the push: the imaging plan goes on, and
   moves it by itself.`, each proven by a committed test.
2. **Given** a scripted plan of `M42` with `go_back_after_push` true whose run a push ended at T + 1000, and
   whose parts' hold is `Solved` from T + 1010, `Lost` from T + 1200 to T + 1206 as a new push moves the
   telescope, and `Solved` again after that, **When** the plan waits, **Then** at T + 1203
   `push_wait.goes_on_at` is null and `push_wait.ends_at` is T + 3000 within 3, 30 minutes after the
   telescope was last still; and the next `start` comes between T + 1504 and T + 1511.
3. **Given** three scripted plans of `M42` with `go_back_after_push` true, each with a run a push ended at
   T + 1000 and a hold that is `Solved` from T + 1010 except that it is `Unsolved` in the first from
   T + 1200 to T + 1220, in the second from T + 1200 to T + 1240 and in the third from T + 1300 to
   T + 1320, **When** each waits, **Then** the first plan's next `start` comes between T + 1308 and
   T + 1313 (20 s without a solve is forgiven), the second's between T + 1538 and T + 1543 (40 s starts
   the 5 minutes again) and the third's between T + 1318 and T + 1323 (it moves only on a solve).
4. **Given** two scripted plans with `go_back_after_push` true whose next start has to wait for its time:
   the first `paused` at P after two runs that saved no stack, its first retry, at P + 900, ended by a
   push at P + 1000 with no stack; the second of `M42`, up from T to T + 1200 and again from T + 4000,
   its run ended by a push at T + 1000; each with a hold that is always `Solved` but for the 6 s from
   P + 1790 in the first and from T + 3990 in the second, when a new push moves the telescope,
   **When** each waits, **Then** at P + 1700 the first is `paused` with `push_wait.goes_on_at` at P + 1800
   within 2, and at T + 3900 the second is `waiting` with `push_wait.goes_on_at` at T + 4000 within 2;
   nothing is called at P + 1800 or at T + 4000; the first plan's next `start` comes between P + 2094 and
   P + 2101 and the second's between T + 4294 and T + 4301; and no alert says `The telescope has been
   still for 5 minutes since the push` before that `start`.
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
8. **Given** three scripted plans of `M42` with `go_back_after_push` true, their parts' hold always
   `Solved` and their night ending at T + 30,000: two of 40,000 s, the first with `rest_at_end` true and
   the second with it false, and a third of 3600 s with `rest_at_end` true, **When** a push ends the
   first run of the first two at T + 1000 and their second run stacks until the night ends, and a push
   ends the third's run after 3500 s of stacking, so that nothing is left to image, **Then** the first
   two end with reason `night_end`, the first with a call that begins `rest` and `ended.rested` true, the
   second with no such call; and the third asks for nothing in the 298 s after its push and within 305 s
   of it is `ended` with reason `done` and `rested` true.
9. **Given** three scripted plans of `M42` with `go_back_after_push` and `rest_at_end` true, each waiting
   since a push ended its run at T + 1000, their hold always `Solved`, **When** at T + 1100 the first gets
   the console's Stop, the second the plan's own stop with `rest` true and the third
   `go_back_after_push` false, **Then** by T + 1103 the first is `ended` with reason `stopped` and only
   `cooler_off` called since the start; and the second and the third are each `ended` with reason
   `pushed_away`, `rested` false and the message `The plan ended because the telescope was pushed by
   hand. It has not been rested: cap it before sunrise.`, with only `track_off` and `cooler_off` called
   since the start, each proven by a committed test.
10. **Given** two scripted plans with `go_back_after_push` true and the hold always `Solved`, each `paused`
    at P after two runs that saved no stack, so that a retry starts at P + 900, **When** a push ends
    the first plan's retry at P + 1400 with its stack saved and the second's at P + 1000 with no stack,
    **Then** the first plan is `waiting`, no longer `paused`, and its next `start` comes between
    P + 1698 and P + 1705; the second stays `paused` with a `push_wait`, its next `start` comes
    between P + 1798 and P + 1805, its item's `failures` stays 2, and nothing is called between the
    push and that `start`.
11. **Given** the saved record of a plan of `M42` for 3600 s in format `imaging-plan/1`, `state`
    `waiting`, with `go_back_after_push` true, `pushes` 1 and `push_wait` T + 1000, **When** a console
    loads it at T + 1100, **Then** with its parts' hold always `Solved` no `start` is called before
    T + 1400 and one is by T + 1470; with the hold always `Lost` the plan is `ended` with reason
    `pushed_away` by T + 2804 and only `track_off` and `cooler_off` were called; and the same record
    without those three keys loads, reads `go_back_after_push` false with no `push_wait`, and its next
    `start` is called by T + 1170.
12. **Given** a scripted plan, **Then** `set_go_back_after_push` answers `no imaging plan is set` before a
    list is set and `the imaging plan is ending or has ended` once it has ended; a plan whose setting was
    never set reads `go_back_after_push` false; a value of true set on a `ready` plan still reads true
    after the plan is started, reads false after its list is set again, and reads false after an ended
    plan that had it true is started again.
13. **Given** the simulated console with an imaging plan set and ready, **Then** `PUT
    /api/imaging/plan/go_back_after_push` with `{"go_back_after_push":true}` answers 200 with the plan's
    view reading `go_back_after_push` true; with `{}` and with `{"go_back_after_push":"yes"}` it answers
    400 with `go_back_after_push must be true or false`, and `GET /api/imaging/plan` still reads true;
    and with a foreign `Origin` it answers 403 and changes nothing. With no plan set it answers 409 with
    `no imaging plan is set`.
14. **Given** the simulated telescope with Track settled on `M42` and the finder camera solving, **When**
    the mount is pushed 2° down, **Then** the console's own parts read the hold `Solved` before the
    push, `Lost` while the session's `track.push.state` is `moving`, and `Solved` again within 10 s of
    it reading `following`; `Unsolved` once star frames come 20 s apart and the last solve is more than
    5 s old; and `Lost` after Track is turned off.
15. **Given** the committed pages, **Then** `crates/finder/README.md` has a table row that begins `| `PUT
    /api/imaging/plan/go_back_after_push` |` and, under `## An imaging plan`, says that with
    `go_back_after_push` true the plan moves the telescope by itself once it has been still for 5
    minutes, that it rides out three pushes a night, that it ends once the telescope has not been still
    for 30 minutes, that a stop with `rest` true during the wait moves nothing, and that the setting is
    off for every new list and whenever an ended plan is started again;
    `docs/safety-and-security.md` says `With go_back_after_push set, a push by hand does not end the
    plan: the telescope moves by itself once it has been still for 5 minutes, with nobody at it.` and
    that a push of 5 arcminutes or less, or a hand on the focuser, is not seen; and
    `docs/architecture.md` says a push ends the plan unless it is set to go on.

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
   `go_back_after_push` false, **Then** between the checkbox `Rest the telescope when the plan ends` and
   the button `Start imaging plan` it shows an unticked checkbox named `After a push by hand, go on by
   itself` and the words `The telescope then moves by itself, with nobody at it, once it has been still
   for 5 minutes. It can't feel a hand on the focuser, or a push of 5 arcminutes or less. Off again for
   every new list, and whenever an ended plan is started again.`; **When** the checkbox is pressed,
   **Then** the page sends `PUT /api/imaging/plan/go_back_after_push` with the body
   `{"go_back_after_push":true}` once, the checkbox and `Start imaging plan` are disabled until the
   answer, and the answered view is shown, ticked, each proven by a committed test.
2. **Given** the same block, **When** the console answers that press with 409 and `the imaging plan is
   ending or has ended`, **Then** the page shows those words as an alert and the checkbox stays
   unticked.
3. **Given** plan views whose `state` is `running`, `waiting` and `paused`, **Then** the block shows the
   checkbox `After a push by hand, go on by itself` in each, and while a press of it waits for its
   answer the button `Stop imaging plan` is disabled; with a `push_wait` in the view it also shows
   `Unticking this now ends the imaging plan at once.`, and without one it does not; and with `state`
   `resting` or `ended` it shows no such checkbox, each proven by a committed test.
4. **Given** a plan view whose `state` is `waiting` with a `push_wait` whose `goes_on_at` is null and whose
   `ends_at` is 21:40 on the page's clock, **Then** the block's state line is an alert that reads
   `Waiting after a push by hand: the telescope moves by itself once it has been still for 5 minutes.
   If it is not by 21:40, the imaging plan ends.`; with `goes_on_at` 21:15 and `ends_at` null it reads
   `Waiting after a push by hand: if it stays still, the telescope moves by itself at 21:15.`; and a
   `paused` view with a `push_wait` reads the same words in place of the pause's, each proven by a
   committed test.
5. **Given** a `waiting` plan view with `rest_at_end` true and a `push_wait`, **When** `Stop imaging plan` is
   pressed, **Then** the page does not ask `Still rest the telescope?` and sends `POST
   /api/imaging/plan/stop` with the body `{"rest":true}` once; and the same view without a `push_wait`
   still asks first and sends nothing until the answer.
6. **Given** the tools the MCP door lists, **Then** there are 54, no tool's input schema has a property
   `go_back_after_push`, the descriptions of `get_imaging_plan` and `start_imaging_plan` both say
   `With go_back_after_push true the telescope moves by itself after a push by hand, with nobody at it:
   only the observer sets it, on the page, so ask them first.`, and the description of
   `stop_imaging_plan` says `While the plan waits after a push by hand (push_wait), rest true moves
   nothing.`, each proven by a committed test.
7. **Given** the committed pages, **Then** the README's `get_imaging_plan` bullet names
   `go_back_after_push` and `push_wait` and says only the observer sets it, and `docs/console-tour.md`
   § The imaging plan names the checkbox `After a push by hand, go on by itself` and says it is off for
   every new list and whenever an ended plan is started again.

---

### User Story 3 - The dark test takes its noise from the set's own offset frame (Priority: P2)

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

### User Story 4 - The focus record needs five steady readings (Priority: P2)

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

### User Story 5 - Status says when the cooler is not holding its set point (Priority: P3)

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

- **Track turned off during the wait**, by the observer, by a fault or at its own limit: the hold stays
  `Lost`, so the plan ends as a push 30 minutes later and nothing moves (D3). Turning Track on during the
  wait, Recenter and a change of target are refused, as during any wait of a plan (077 FR-039).
- **A retry mark at which nothing can run** turns Track off, as 077 has it; the line above then holds.
- **Someone moves the telescope during the wait** and leaves it: a push starts the 5 minutes again, and
  the plan then leaves from the new place, as a GoTo from any place does.
- **A push the console never reads**, because it restarts between the push and the run's end (up to 10 s,
  and the save): the plan comes back as 077 brings back any interrupted run.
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
  was started, SHALL NOT end the plan: the plan SHALL start a push wait. The run counts as 092 has it:
  its stacking counts, it is not failed, and a stack it saved clears the breaker's count and ends the
  breaker's pause as any run's does. Track and the cooler are left as they are. This changes 077 FR-016,
  "the endings `stopped`, `target_changed` and `pushed_away` SHALL end the plan with reason `observer`",
  as 092 FR-005 left it (D1).
- **FR-004**: A push wait SHALL last until the plan starts a run or ends. While it lasts the plan SHALL move
  the telescope, to a run or to its rest, only at a solve that comes at least 300 s after the first solve
  of a stretch in which Track held one place, no push was moving, and no two solves were more than 30 s
  apart; anything else ends the stretch. What the plan does then, and when, stays its rule's and its
  breaker's: a start whose time has not come is waited for, and the stretch is watched until it does. The
  stretch is not saved, so a restarted console counts it from nothing (D3).
- **FR-005**: During a push wait the plan SHALL end as 092 FR-005 ends it, with its words, no rest, Track off
  and the cooler off, when 1800 s pass since the telescope was last in a stretch, or since the plan read
  the run's end if it has not been in one; when the plan's own stop asks for a rest; when an ending set
  to rest comes without the 300 s of FR-004; and when `go_back_after_push` is set false. A fourth run
  that ends `pushed_away` SHALL end the plan the same way (D1; 092 D3).
- **FR-006**: The console's Stop, and the plan's own stop without the rest, SHALL end the plan during a push
  wait as during any other wait. A `pushed_away` run read during the end steps SHALL still cancel the
  rest (092 FR-005 and D3), whatever `go_back_after_push` says.
- **FR-007**: The plan's view SHALL hold `go_back_after_push` always and, during a push wait only,
  `push_wait` with `goes_on_at` and `ends_at`, console times of which one is null: in a stretch,
  `goes_on_at`, the later of 300 s into it and the time of the next start; out of one, `ends_at`. An alert
  of kind `pushed` SHALL say when a wait begins, and another, just as the run starts, that the plan goes
  on, in the words of US1-S1.
- **FR-008**: The plan's file SHALL keep `go_back_after_push`, the number of pushes ridden out and when the
  telescope was last still in the wait; a file without them SHALL load as false, 0 and no wait.
- **FR-009**: The README, the safety page and the architecture page SHALL say what the setting does
  (US1-S15), and keep the sentences landed tests pin.

**Showing it (US2)**

- **FR-010**: The page SHALL show the setting beside the rest choice, before the start and while the plan
  runs, in the words of US2-S1 and US2-S3; hold Start and Stop while a change of it is out; say what a
  push wait waits for in the words of US2-S4; and not offer a rest during one (US2-S5).
- **FR-011**: MCP SHALL show the setting in the plan's view and say in its descriptions that only the
  observer sets it, and that a stop during a push wait moves nothing; no tool SHALL take it, and the
  number of tools stays 54.
- **FR-012**: The README's MCP bullets and the console tour SHALL name it (US2-S7).

**The dark test (US3)**

- **FR-013**: `lit_samples` SHALL take levels and use their noises, with the mosaic's own medians, both for the
  count and to set hot samples aside. This changes 034 FR-040, "how many samples of a mosaic stand more
  than 8 times their colour's noise above their colour's median".
- **FR-014**: A set of darks SHALL count the bright samples of its offset frame and of each dark with the
  offset frame's levels, and refuse a dark that holds more than 8 and more than one in 10,000 of its
  samples more than the offset frame, with `the darks are not dark: one holds <n> more bright samples
  than the offset frame; cover the telescope`. This changes 034 FR-025's third refusal, "when any dark's
  `lit_samples`, n, is above 8 and above one in 10,000 of its samples". The other two refusals, their
  order and `anyway` stay.
- **FR-015**: The README and the hardware page SHALL say so, with what was and was not measured (US3-S6).

**The focus record (US4)**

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
- **FR-019**: The README, the glossary and the console tour SHALL say so (US4-S9).

**Status (US5)**

- **FR-020**: The imaging camera's row SHALL read `look` with `· not holding its set point of <s> °C` and the
  short word `cooler not holding` when the camera is ready, its cooler is on, and for 180 s its reading
  has come no nearer to the set point than it had already been while more than 3 °C above it, or more
  than 3 °C below it with a cooler power above 0 reported. Any read of which that is not true, a change
  of the set point, and 30 s without a read each start the 180 s again; a single failed read does not.
  This replaces 071 FR-014's "`look` with `· at full power above its set point`" (D4).
- **FR-021**: The README's Status table SHALL say so (US5-S7).

**GoTo (US6)**

- **FR-022**: A GoTo and a second sync SHALL wait 60 s, not 30 s, after settling for a solve the model takes
  as a sync. This changes 053 FR-004's "wait on within the same 30 s", FR-006's "When the 30 s pass" and
  FR-010's "the 30 s wait", and 067 FR-004's; the reasons they end with stay.
- **FR-023**: The README SHALL say 60 s (US6-S5).

### Key Entities

- **Push wait**: the time from a push that ended an imaging run until the plan starts its next run or ends:
  when it goes on if the telescope stays still, or when it gives up.
- **Hold**: what the plan's parts say of the telescope at one moment: Track holds a place and the finder
  camera has just solved, Track holds with no recent solve, or it does not hold.
- **Record reading**: the median the focus record is noted from: the last five steady readings.

## Success Criteria *(mandatory)*

- **SC-001**: With the setting on, one bump costs an unattended plan about 5 minutes and the move back, not
  the night; with it off, nothing about a push changes.
- **SC-002**: With the setting on, the plan never moves the telescope sooner than 5 minutes after Track last
  reported a push (more than 5′, 038), but for the console restart § Edge Cases names.
- **SC-003**: Of the frames measured, all 20 capped darks and flat darks that pass the level test are taken, up
  to 12.5 s, and the four uncovered ones of 1 s and longer are refused. Two uncovered ones of 0.5 s through a
  narrowband filter still pass, as today.
- **SC-004**: Replaying the readings of six stacks with the focuser untouched, about 23 in 100 later checks
  read soft against a record made from 13 readings, where 32 do today.
- **SC-005**: A cooler frozen more than 3 °C from its set point at full power shows on Status within about 3
  minutes.

## Assumptions

- A push means more than 5′ (038). A smaller bump is corrected by Track and ends no run.
- After a push Track holds the new place, and a GoTo from there works: seen once, on the night.
- A push is not pulled back unless the observer tells the console to (038); turning the setting on is that
  telling, for one plan.
- Whether anyone stands at the telescope is not measured: 5 still minutes stand in for it, and the page's
  words say what they cannot see.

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
