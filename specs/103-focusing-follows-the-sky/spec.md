---
state: draft
depends_on_landed: ["038-track-follows-a-push", "066-one-focus-button-follows-a-star", "072-console-tracks-here-and-serves-the-stack", "073-faults-stop-safely-and-say-so", "075-focus-knows-tonights-optics", "094-a-sky-position-is-a-target", "099-dew-heaters", "101-a-mosaic-lines-up-with-the-camera", "102-a-focus-check-takes-one-second-photos"]
---
<!--
Drafted 2026-12-30 at the owner's ask. Read against `main` at e64d8f71. Nothing was built, and the
owner's fault was not reproduced at the telescope. The refusals and times below were tried on the simulator with today's code. What is a guess is marked **Guess**. The owner answered both decisions and gave
approval 1 the same day. It stays a draft until the owner says to build it.
-->
# Feature Specification: Focusing Follows the Sky

**Feature Branch**: `103-focusing-follows-the-sky`

**Created**: 2026-12-30

**Status**: Draft

**Input**: The owner on 2026-12-28, number 14 of that night's bug list: "why cant we enable tracking where ever the
telescope is pointing, assuming the finder can solve there. focusing is much more effective when tracking is enabled"
and "i know it can do it but you have to fast forward to choose an object then go back".

## The rule

> While the observer focuses the imaging camera on a star, the console keeps the telescope following the sky where it points.

| While focusing | What happens |
|---|---|
| Nothing is followed yet | The console asks for following once a second until it begins. Focusing doesn't wait for it. |
| Something is followed already | It stays as it is. |
| The tube is pushed by hand | It is followed from the new place, as today. |
| Stop is pressed | Following stays off until somebody asks for it, or focusing is started again (decision 1). |
| Done | It goes on following, as today. |

## Why it fails today

- **The page asks once and hides a refusal.** "Start focusing" calls `hold()` (`crates/finder/web/src/actions.ts:413`),
  which sends `POST /api/track` with `here` true and drops the error with `.catch(() => {})`. Nothing asks again.
- **The page doesn't ask at all** while the telescope moves or a Stop is unconfirmed: `hold()` returns first.
- **Refusals are easy to meet.** `track_target` (`crates/finder/src/session.rs:1312`) refuses when the finder camera's last
  live solve is more than 5 s old, before the night's first sync, after a power cycle until the next sync, with the Sun up,
  and when it points too low.
- **There is no way out on that page.** It says "The star will drift off: the mount isn't following."
  (`crates/finder/web/src/guide.ts:1123`) and has no button for it. Going to a target starts following, which is why the way round works.
- **The chat never asks.** `set_focus_aid` (`crates/finder/src/mcp/tools.rs:1592`) starts the aid and asks nothing of the mount.
- **Not known**: which refusal the owner met. The console writes no refused Track of the page to its journal.

## Clarifications

- **Why the console and not the page?** The page would have to stay open and awake, and the chat has no page. The console
  sees every start, every Stop and every solve.
- **What counts as focusing.** A focus aid started with `star` true, by the route or by the chat, which is what
  "Start focusing" sends. The aid without `star`, a focus check, an imaging run's own aid and the finder camera's aid
  don't start following. Landed tests start the aid without `star` with Track off: the rigs of
  `crates/finder/tests/motion/track_pause.rs` and `crates/finder/tests/motion/imaging_run_stack.rs`, and
  `crates/finder/tests/motion/imaging_focus_altitude.rs`, which asserts that a record made so has no altitude.
- **No new way to move.** Following starts through `start_tracking_here` (`crates/finder/src/api.rs:1500`), so the Sun guard, the
  minimum altitude, the first sync, a running plan and an imaging run refuse it as they do now. It sends no GoTo.
- **The page's own first ask stays.** `hold()` is sent before focusing starts, so in the usual case the first photo is
  already of a still star. The console takes over where that ask fails.
- **The chat now moves the mount when it starts focusing**, at the sky's rate only. With Track on, the chat's
  `goto_target`, `goto_axis_position` and `move_axis` are refused with "Track is on" (`crates/finder/src/api.rs:1212`), as after any other Track.

## Owner decisions

1. **After a Stop while focusing**: (a) following stays off until it is asked for, with a "Follow the sky" button on the
   focus page, or until focusing is started again; (b) the console asks again by itself. **Recommendation: (a)**: with (b)
   the telescope could move again a second after somebody stopped it. **Answered (a)** by the owner on 2026-12-30.
2. **A single focus check from the chat**: (a) it asks for following first and waits at most 15 s, then goes ahead either
   way; (b) it starts at once, as today. The draft recommended (a), because stars can trail with Track off.
   **Answered (b)** by the owner on 2026-12-30.

## Owner approvals

1. `crates/finder/tests/mcp/imaging_focus.rs:244-247` pins the whole description of `set_focus_aid`. US2 adds one
   sentence to the end of it, and the test with it. **Approved** by the owner on 2026-12-30. No other landed test is meant to change.

## User Scenarios & Testing *(mandatory)*

- **Gate command**: `cargo nextest run --workspace --all-targets --all-features --locked`, and the page's own tests for US3.
- **Oracles.** The simulator's true direction of the main telescope, which doesn't come from Track, and the literal words
  and times below. Times are console seconds on the test's virtual clock.
- **The rig** is that of `crates/finder/tests/motion/imaging_focus_altitude.rs`: the simulated mount, finder camera and
  imaging camera, ready and synced, at 50° up, with Track off, unless a scenario says otherwise. *Focusing starts* means
  `POST /api/imaging/focus` with `{"star":true}`.

### User Story 1 - The console follows the sky while I focus (Priority: P1)

As the observer, I press Start focusing wherever the telescope points, and the star stays in the picture.

**Independent Test**: `crates/finder/tests/motion/imaging_focus_follow.rs`, new.

**Acceptance Scenarios**:

1. **Given** Track off, **When** focusing starts, **Then** within 5 s `track.state` is `tracking` with the target `id`
   `here` and `focus.aid.follow` is `{"state":"following"}`; and from 30 s after that, for 60 s, the simulator's
   true place stays within 60 arcseconds of `track.target`.
2. **Given** the finder's frames stopped for 6 s, **When** focusing starts, **Then** it answers 200, and `focus.aid.follow` is
   `waiting` with the `reason` "the finder camera's last live solve is more than 5 s old"; and **When** the frames come
   back, **Then** `track.state` is `tracking` within 5 s of the first live solve, with no other request sent.
3. **Given** a console with no sync yet and the finder's frames stopped, **When** focusing starts, **Then** the `reason` is
   "the night has no sync yet"; and once frames come and the first sync is made, it follows with no other request.
4. **Given** Track `tracking` on M42, **When** focusing starts and runs for 30 s, **Then** `track.target` is M42 at every read.
5. **Given** focusing that is followed, **When** `POST /api/stop` is sent, **Then** for 30 s the mount is at rest,
   `track.wanted` is false, `focus.aid.follow` is `{"state":"off"}` and the aid goes on; **When** `POST /api/track` with
   `{"on":true,"here":true}` is sent, **Then** it follows and `follow` is `following`. Track off sent as `{"on":false}` does the same as Stop.
6. **Given** a Stop during focusing, **When** the aid is ended and focusing starts again, **Then** it follows.
7. **Given** a Stop that comes after the console has decided to ask and before Track has started, **When** the ask goes on,
   **Then** it ends with "stopped" and no rate is sent to the mount.
8. **Given** a GoTo under way with Track off, **When** focusing starts, **Then** `follow` is `waiting` with "the mount is already
   moving", the GoTo ends `done`, and following begins within 5 s after that.
9. **Given** Track off, **When** the aid is started with `{}`, or a check with `{"check":true}`, and runs for 15 s, **Then**
   the session has no `track` and the aid has no `follow`.
10. **Given** the finder's frames stopped, **When** focusing starts, is ended with `DELETE /api/imaging/focus`, and the frames
    then come back for 30 s, **Then** the session has no `track`; and focusing that was followed leaves Track on when it ends.
11. **Given** S2 with a test's journal, **When** it has run, **Then** the journal has exactly one line
    `focus: not following the sky: the finder camera's last live solve is more than 5 s old` and one line `focus: following the sky`.
12. **Given** the README, **When** its `## Focus` is read with line breaks as spaces, **Then** it contains "While it follows a
    focus star, the console keeps the telescope following the sky where it points" and "A Stop while focusing keeps Track off".

### User Story 2 - Focusing from the chat follows too (Priority: P2)

As the observer, I ask Claude to start focusing, and the star stays in the picture as it does from the page.

**Independent Test**: `crates/finder/tests/mcp/focus_follow.rs`, new, on a rig with a simulated mount.

**Acceptance Scenarios**:

1. **Given** Track off, **When** `set_focus_aid` is called with `{"on":true,"star":true}`, **Then** it answers at once, and within
   5 s `track.state` is `tracking` with the target `id` `here`, and the session's `motion.by` is `mcp`.
2. **Given** Track off, **When** it is called with `{"on":true,"check":true}` or with `{"on":true}`, **Then** the session has no `track` for the next 15 s.
3. **Given** the tool list, **Then** the description of `set_focus_aid` is today's with this sentence added at the end:
   "With star true it also moves the mount at the sky's rate, turning Track on where the telescope points unless Track is on already."

### User Story 3 - The focus page says whether it follows (Priority: P2)

As the observer, I see why the star drifts, and can have the telescope follow again after a Stop.

**Independent Test**: `crates/finder/web/src/test/focus-follow.test.tsx`, new, with `focus.aid.follow` as FR-007 gives it.

**Acceptance Scenarios**:

1. **Given** a star picked in the close-up (`stage` `fine`) and `follow` `waiting`, **Then** wherever the page says "The star will drift off: the mount isn't following." today, it says "Not following the sky yet: " and the words of this table:

   | `reason` contains | Words |
   |---|---|
   | `live solve` or `no sync` | the finder can't see the stars. |
   | `already moving` | the mount is still moving. |
   | `below the` | it points too low. |
   | `Sun` | the Sun is up, or too close. |
   | `power-cycled` | the mount lost power and has to find its place. |
   | anything else | the mount isn't ready. |

2. **Given** such a star and `follow` `off`, **Then** that line is "The star will drift off: the telescope was stopped." and, whatever the line, the last button is
   "Follow the sky"; **When** it is pressed, **Then** the page sends `POST /api/track` with `{"on":true,"here":true}`.
3. **Given** Track following, **Then** there is no such line and no such button.
4. **Given** a star lost for more than one photo and `follow` `waiting` or `off`, **Then** the title is "Star lost" and the line is
   that of S1 or S2.
5. **Given** an aid with no `follow`, or a telescope set up as push-to only, **Then** the page says what it says today, with no new button.

### Edge Cases

- **Following ends by itself** (a lost link, a mount fault): 073's restart goes first, and Track stays wanted meanwhile. When
  Track has ended for good, the console asks again, no sooner than 10 s after the end. **Guess**: 10 s, so that a failing
  mount isn't started every second.
- **The telescope sinks below the minimum altitude or the Sun rises**: Track ends as today, and every new ask is refused with that reason.
- **A Stop before focusing** says nothing about this focusing. Starting to focus is a new ask, as on the page today.
- **A Stop the mount didn't confirm**: the console doesn't ask while the mount reports that it is moving.
- **Two phones**: only one aid can run, so one part asks. A second start is refused as today.
- **The console restarts while focusing**: the aid ends with it, and so does the asking.
- **Daytime focusing on something far away**: the Sun is up, so it never follows and says so. Focusing goes on.
- **The finder camera is out of focus or covered**: no live solve, so it waits and says so.
- **The page's end-to-end tests** focus with `star` true and then go on, now with Track on. **Guess**: they still pass, since the page's own button does
  the same today. If one fails, the story stops and asks; no such edit is approved here.
- **A field test**: at the telescope, at a place with no target chosen, start focusing with the finder covered for 10 s, then
  uncover it. The page should say why it waits, and the star should then stand still. The simulator can't show how fast real solves come back.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a focus aid with `star` true has been started by `POST /api/imaging/focus` or by `set_focus_aid`, the console SHALL
  keep the telescope following the sky until that aid ends. The start SHALL answer without waiting for it. No other aid and no focus check SHALL do this.
- **FR-002**: While that aid runs and Track is not wanted, the console SHALL ask for Track at the place the finder camera's
  latest live solve gives, at once and then once a second, through the same guards and the same motion lock as
  `POST /api/track` with `here` true. The session's `motion` SHALL name who started the aid: `page` or `mcp`. A refusal SHALL not end or delay the aid.
- **FR-003**: It SHALL not ask while Track is wanted, while a GoTo runs, while the mount reports that it is moving, or in the
  first 10 s after a Track that it saw running has ended by itself.
- **FR-004**: After an observer's Stop during the aid, it SHALL not ask again until Track has been wanted once more. An
  observer's Stop is `POST /api/stop`, Track off, or the chat's `stop`, `stop_all` and `set_tracking` with `on` false: whatever goes through
  `stop` (`crates/finder/src/api.rs:1627`). A new focus star aid starts without that mark.
- **FR-005**: A Stop SHALL win over an ask that is under way: an ask decided before a Stop SHALL start nothing after it.
- **FR-006**: When the aid ends, the asking SHALL end, and Track SHALL be left as it is.
- **FR-007**: `focus.aid` SHALL have `follow` while an aid of FR-001 runs, and no `follow` otherwise. It is `{"state":"following"}`
  while Track is wanted and not `armed`; `{"state":"off"}` after a Stop as in FR-004; else `{"state":"waiting","reason":…}` with the words of
  the latest refusal, or "the mount is already moving" while FR-003 keeps it from asking for a move or an `armed` Track, or the words of Track's ending in its first 10 s.
- **FR-008**: The console's journal SHALL have the line `focus: not following the sky: <reason>` once for each different reason of one aid, and
  `focus: following the sky` the first time that aid is followed.
- **FR-009**: The README's `## Focus` SHALL say this in the words of US1-S12, its description of `set_focus_aid` SHALL say that it can turn Track on, and
  the description of `POST /api/imaging/focus` SHALL name `follow`.
- **FR-010**: The focus page SHALL show the lines and the button of US3 while a star is picked; before that its lines stay as they are. The button SHALL send what "Hold this spot" sends.
- **FR-011**: Nothing else SHALL change: Track's guards and refusals, 038's rule for a push, the focus readings, the record, imaging runs and
  plans, the finder camera's aid, and the page's own ask before it starts focusing.

## Success Criteria *(mandatory)*

- **SC-001**: With the finder solving, a first sync made and the telescope high enough, focusing at any place is followed within 5 s, with no target chosen.
- **SC-002**: Wherever the focus page says today that the star will drift off, it says why.
- **SC-003**: After a Stop, nothing in focusing moves the telescope until somebody asks for it.

## Assumptions

- **Tried on the simulator at e64d8f71**, on this spec's rig: with a focus star aid running, `here` starts Track at once and leaves the aid alone; after
  6 s without frames it is refused in the words of US1-S2, and accepted 0.3 s after frames come back; during a GoTo it is refused in the
  words of US1-S8, and accepted as soon as that is `done`; after a Stop the mount is at rest and a new ask is accepted.
- The refusal the owner met is one that passes by itself. **Guess**: an old solve or no first sync; the journal lines of FR-008 will tell next time.
- Focusing with a mask, spec 104 in draft, uses the same aid with `star` true, so FR-001 covers it. Either of the two can land first.
- Spec 100, a draft that isn't on `main`, lets Track wait up to ten minutes after an outage and start again by itself. Whichever of the two lands second
  has to say that the console doesn't ask during that wait.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-011]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: ["crates/finder/src/focus_follow.rs::follow_while_focusing"]}
  implements: [FR-001, FR-009, FR-011]
US3:
  depends_on: []
  consumes: {}
  implements: [FR-010, FR-011]
```

US3 needs only the form of `follow`, which FR-007 settles, so it can be built beside US1.
