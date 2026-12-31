---
state: ready
depends_on_landed: ["093-reversal-and-doubted-aim", "096-a-push-and-four-night-faults", "099-dew-heaters", "101-a-mosaic-lines-up-with-the-camera", "103-focusing-follows-the-sky"]
---
<!--
Drafted 2026-12-30 at the owner's ask. Read against `main` at 388e6534. Nothing was built. The wrong turn count was reproduced on
the simulator with today's code. The owner answered decision 1 the same day.
-->
# Feature Specification: Moves Are Not Refused Wrongly

**Feature Branch**: `106-moves-are-not-refused-wrongly`

**Created**: 2026-12-30

**Status**: Ready

**Input**: Numbers 1 and 2 of the owner's bug list of 2026-12-27 ("That would twist its cable or pass too near the Sun", then "How to
override"), and number 9 of the list of 2026-12-25, a "slipping clutch" that was none.

## The rule

> The console counts every turn the motors make, always lets the telescope turn back, and lets the observer say that the cables are free.

## Why it fails today

- **Long turns are counted the wrong way.** The count is `Wind` (`crates/finder/src/goto.rs:133`). `observe` adds the short way from the last
  azimuth it saw. During a GoTo it sees only the finder's solves (`crates/finder/src/goto.rs:800`), and the motors' own positions only when a move starts
  (`crates/finder/src/goto.rs:1166`). With no solve on the way, a turn of 260 degrees counts as 100 the other way.
- **Tried on the simulator:** with the count at -300 and the finder silent, a turn of +259.5 degrees left it at -400 where -40 is right. Then moves of
  -20, 20, 60, 120, 180 and 240 degrees were all refused. With the finder solving on the way the count was right.
- **Turning back is refused too.** `safe_samples` (`crates/finder/src/goto.rs:665`) refuses any path with a point beyond 360 degrees, and the first point
  is where the telescope stands. Only a restart of the console cleared it.
- **Track has the same fault.** `Tracker::new` (`crates/finder/src/tracking.rs:280`) counts from the night's syncs alone, by the short way.
- **A leaning base looks like a slipping clutch.** `unfollowed` (`crates/finder/src/goto.rs:68`) allows for a lean that isn't known yet by the distance moved on the
  sky. A lean changes the height with the whole turn in azimuth, which is larger high up.

## Clarifications

- **The motors' positions are the better witness.** `motion()` (`crates/finder/src/goto.rs:1337`) reads both axes at every tick of a move already. The telescope can't turn
  half a revolution between two reads, so the short way between them is the true way. Track does the same in `at_rest` (`crates/finder/src/tracking.rs:1229`).
- **A push by hand** past the clutch isn't seen by the motors. The finder's solves still count it, as today.
- **The limit stays** at one full turn each way from where the night began.

## Owner decisions

1. **A button for "my cables are fine"**: (a) when a move is refused because of the cable alone, the page offers "My cables are free", which counts from
   zero where the telescope stands; (b) no button, only the right count and turning back. **Recommendation: (a)**: the owner has no cable that can twist and asked for a
   way to override. The Sun and the lowest height are never overridden. **Answered (a)** by the owner on 2026-12-30.

## Owner approvals

1. `crates/finder/tests/mcp/axis_moves.rs`, `braking_distance_is_checked_at_the_cable_limit`, stands at 354 degrees and asks for about 7 more. Only the cable refuses that, so US3 changes the words
   it expects to those of FR-006, and nothing else in it. Approving this spec approves that change.

No other landed test is meant to change. In the same file, `cable_wind_refuses_one_point_two_turns_and_accepts_point_eight` asks for 1.2 turns in one move. That is
refused with the count at 0 too, so it keeps today's words.

## User Scenarios & Testing *(mandatory)*

- **Gate command**: `cargo nextest run --workspace --all-targets --all-features --locked`, and the page's own tests for US3.
- **Oracles.** The simulated mount's own counts, turned into degrees by its counts per revolution, and the literal words below.
- **The rig** is `crates/finder/tests/support/goto.rs`, synced twice. *Finder silent* means its frames are stopped with the node's controls.
  *The count* is `wind().travel_deg`. A tolerance of 1 degree covers the approach and the model.

### User Story 1 - Every turn is counted the way it was made (Priority: P1)

As the observer, I go from one side of the sky to the other, and the next target isn't refused.

**Independent Test**: `crates/finder/tests/motion/goto/turns.rs`, new.

**Acceptance Scenarios**:

1. **Given** the count at -300 and the finder silent, **When** the telescope goes to an azimuth 100 degrees lower, which it reaches by turning about 260 degrees up,
   **Then** the count changed by the degrees the mount turned.
2. **Given** S1 has run and frames are back, **When** it is sent 20, -20 and 60 degrees from there, **Then** each move is accepted.
3. **Given** the same move with the finder solving on the way, **When** it ends, **Then** the count is the same as in S1 within 1 degree.
4. **Given** the finder silent, **When** a direct move from the chat turns the azimuth 200 degrees, **Then** the count changed by 200.
5. **Given** a long turn that a Stop ends halfway, **When** the mount is at rest, **Then** the count changed by what it turned.
6. **Given** a count of 200 after such a move, **When** Track begins, **Then** Track starts from 200 and not from the syncs, and what Track turns is in the count when Track has ended.
7. **Given** a telescope that a hand pushes 90 degrees with the motors still, **When** the finder has solved on the way, **Then** the count changed by 90, as today.

### User Story 2 - It may always turn back (Priority: P1)

As the observer, I can send the telescope back the way it came, however far it is round.

**Independent Test**: `crates/finder/tests/motion/goto/turns.rs`.

**Acceptance Scenarios**:

1. **Given** the count at 400, **When** a target is chosen that 100 degrees of turning back reaches, **Then** it goes there that way and the count is 300.
2. **Given** the count at 400, **When** the only ways to a place end beyond 360 or turn further out first, **Then** the move is refused and nothing moves.
3. **Given** the count at 400 and a way back that passes within 15 degrees of the Sun, **When** it is asked for, **Then** it is refused.
4. **Given** the count at 400, **When** the chat asks for a direct move of -30 degrees, **Then** it is accepted, although it ends at 370; and for +30 degrees, refused.
5. **Given** the count at 350, **When** 20 degrees further out are asked for, **Then** it is refused, as today.

### User Story 3 - I can say that the cables are free (Priority: P2)

As the observer, I am told when it is only the cable, and one tap settles it.

**Independent Test**: `crates/finder/tests/motion/goto/turns.rs` and `crates/finder/web/src/test/cable.test.tsx`, new.

**Acceptance Scenarios**:

1. **Given** the count at 350, **When** a move is refused that would be made with the count at 0, **Then** the words are "that would turn the telescope more than once round its cable".
2. **Given** a move that is refused with the count at 0 as well, by the Sun, the lowest height or more than one turn in one move, **When** it is asked for, **Then** the words are
   today's: "no path keeps clear of the Sun guard, minimum altitude and cable wind".
3. **Given** S1, **When** `POST /api/goto/cable-free` is sent, **Then** it answers 200, the count is 0, and the same move is accepted.
4. **Given** a move under way, or no sync yet, **When** `POST /api/goto/cable-free` is sent, **Then** it answers 409 with "the mount is already moving" or "the night has no sync yet" and
   the count is unchanged.
5. **Given** the page and a move refused with S1's words, **When** the refusal shows, **Then** it reads "That would turn it more than once round its cable." with the button
   "My cables are free"; **When** that is pressed, **Then** the route is called once and the move is not sent by itself.
6. **Given** a move refused with S2's words, **When** the refusal shows, **Then** it reads as today and has no such button.
7. **Given** the README, **When** its `## API` is read, **Then** it says that the count follows the motors, that turning back is always allowed, and what `POST /api/goto/cable-free` does.

### User Story 4 - A leaning base is not a slipping clutch (Priority: P2)

As the observer, I am sent to look at the clutch only when something slips.

**Independent Test**: `crates/finder/tests/motion/goto/lean.rs`, new.

**Acceptance Scenarios**:

1. **Given** a base that leans 4.4 degrees, one sync, and a mount that follows, **When** it turns 30, 90 and 150 degrees at 69 degrees up, each from a fresh start, **Then** no move ends with
   "check the mount for a snag or a slipping clutch".
2. **Given** a level base, one sync, and an altitude axis that turns 40 degrees while the tube stays, **When** the move ends, **Then** it fails with "the altitude axis turned" and the clutch words, as today.
3. **Given** a night whose model knows the lean, **When** the altitude axis turns 4 arcminutes and the tube doesn't follow, **Then** it fails with the clutch words, as today.

### Edge Cases

- **The mount loses its power in the middle**: its counts begin anew. The move ends as today. Positions that the mount gives after it lost its power are not counted before the next sync, and the first one after that is taken by the short way.
- **The console restarts**: the count kept with a running list is given back, as today. Without a list it starts from the next sync, as today.
- **A count that is wrong already when this is installed** goes with the restart.
- **"My cables are free" during a running list**: it is allowed whenever nothing moves. The list keeps the new count for a restart.
- **US4 and a real slip**: with one sync, a slip of the altitude axis inside the wider allowance is not named until the lean is known.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The count SHALL be kept from the mount's own positions at every read during a GoTo, a second sync, a rest and a direct move, and once more when they end for any reason.
- **FR-002**: The finder's solves SHALL go on being counted when the motors are still.
- **FR-003**: Track SHALL begin with the console's count and hand its own back when it ends, for whatever reason and at that moment, not at the next start.
- **FR-004**: While the count is beyond one turn, a path SHALL be allowed if the count's size never grows on it and it ends within one turn. A direct move or a small step that only turns back SHALL be allowed wherever it ends;
  the half degree by which a step approaches its end from below may turn out again, but never beyond where the step began. Within one turn the limit SHALL stay as it is.
- **FR-005**: The Sun guard and the lowest height SHALL refuse every path that they refuse today.
- **FR-006**: A move that is refused and would be made with the count at 0 SHALL be refused with "that would turn the telescope more than once round its cable".
  This is for GoTo, the second sync, a rest and direct moves. What Track itself moves SHALL keep today's words, since the count can't be set to 0 while Track is on.
- **FR-007**: `POST /api/goto/cable-free` SHALL set the count to 0 where the telescope stands, and SHALL be refused while anything moves the mount or before the first sync. Track that is on or about to begin SHALL count as moving it.
- **FR-008**: The page SHALL offer "My cables are free" with a refusal of FR-006 and with no other, where the main screen shows it, and SHALL NOT repeat the move by itself. A small step at the eyepiece that is refused so SHALL show the same line and button.
- **FR-009**: While the lean isn't known, the check whether the altitude axis was followed SHALL allow for a lean of up to 6 degrees acting with the whole turn in azimuth. The
  allowance for the azimuth axis and every allowance with a known lean SHALL stay as they are.
- **FR-010**: The README SHALL say all of this.

## Success Criteria *(mandatory)*

- **SC-001**: In a night of moves with the finder silent on the way, no move is refused that the mount's own counts would allow.
- **SC-002**: The console never has to be restarted to get a refused move going again.

## Assumptions

- The finder was silent during that night's long turn. The night's syncs say so; it was not recorded directly.
- The chat gets no tool for "My cables are free": someone has to look at the cables.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-010]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: ["crates/finder/src/goto.rs::Wind"]}
  implements: [FR-004, FR-005, FR-010]
US3:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: ["crates/finder/src/goto.rs::safe_samples"]}
  implements: [FR-005, FR-006, FR-007, FR-008, FR-010]
US4:
  depends_on: []
  consumes: {}
  implements: [FR-009]
```

US4 changes one function of `crates/finder/src/goto.rs` that the others don't touch, `unfollowed`, so it can be built beside them.
