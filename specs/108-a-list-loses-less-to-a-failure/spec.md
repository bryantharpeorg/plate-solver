---
state: deferred
depends_on_landed: ["099-dew-heaters", "101-a-mosaic-lines-up-with-the-camera", "103-focusing-follows-the-sky"]
---
<!--
Drafted 2026-12-30 at the owner's ask. Read against `main` at 388e6534. Nothing was built; the faults are read from the code and from
the night's records. What is a guess is marked **Guess**. The owner answered decision 1 and gave approval 1 the same day, and approval 2 on 2026-12-31.
US1 landed on 2026-12-31 (PR 771); the line numbers and what is said about today were read again after that, at 7fd48d1b.
-->
# Feature Specification: A List Loses Less to a Failure

**Feature Branch**: `108-a-list-loses-less-to-a-failure`

**Created**: 2026-12-30

**Status**: Ready

**Input**: Number 16 of the owner's bug list, from the night of 2026-12-28 to 29, and number 11 of the list of 2026-12-25 (a target is marked done up to five minutes early).

## The rule

> A move that went wrong gets one more try at once, and a list that is photographing says that it is.

## Why it fails today

- **Two failed moves cost a quarter of an hour.** Before US1, every run that ended `mount_failed` counted as a failed run. Two failed runs in a row pause the list for 15 minutes
  (`crates/finder/src/imaging/plan.rs:3117`). In that night two targets failed within 34 seconds, and the same mount moved well at the next try: about 18 minutes were lost.
- **It says "paused" while it photographs.** A retry leaves the state at `paused` (`start_run`, `crates/finder/src/imaging/plan.rs:3251`), and only a saved stack ends that,
  which comes at the run's end. The page read "Nothing saved, twice in a row" for a whole hour of good photos.
- **Done too early.** `done` (`crates/finder/src/imaging/plan/rule.rs:204`) means that less than 5 minutes are left, or less than half of a shorter share. That is right for choosing the next target. The
  view shows the same mark (`crates/finder/src/imaging/plan.rs:2489`) for the target that is still being photographed.

## Clarifications

- **The second try is a whole new run** on the same target. After a move the console takes the place that the finder sees at rest, also where the
  move then counts as failed. So the second try starts from where the telescope really is, and its landing is checked like any other.
- **Which failures.** Only `mount_failed`: the mount moved wrongly or refused. A camera, cloud, focus or a lost link is not helped by moving again.
- **How often.** Once until a run has saved a stack. A mount that is really stuck then costs one more try and pauses the list as today.
- **Not during a pause.** The tries of a paused list keep their marks: one that fails to move is not followed by another at once.
- **When the rule can't start it again**, as when the target has sunk too low, the failure stays uncounted and the try is used up.
- **A list that is started or carried on** by somebody begins with the try unused, as its failures and turns begin anew. A console restart keeps it as it was saved.
- **A panel started only to measure the camera's angle** gets the second try too, as the same kind of start and at once. Before US1 such a run that ended without
  an angle waited a quarter of an hour (`LOOK_AGAIN_S`, `crates/finder/src/imaging/plan.rs:63`); that wait stays for the second one, and for every other ending.
- **The pause itself stays**: its 15-minute marks, its six tries, its end after 90 minutes and its alert.
- **"Leave it" is not here.** The page has remembered that choice for a list that goes on since it was rebuilt (`putAway`, `crates/finder/web/src/actions.ts:1125`), so number 10 of the list of 2026-12-25 needs no work for the page.

## Owner decisions

1. **After a mount fault**: (a) one more try at once on the same target; (b) go to the next target at once and come back to this one later; (c) as today. **Recommendation: (a)**: in that night the mount
   was fine again within a minute, and a wrong first move usually leaves only a wrong idea of where it points, which the finder's look after it has mended. **Answered (a)** by the owner on 2026-12-30.

## Owner approvals

1. `crates/finder/tests/console/imaging_plan_refused.rs`, `a_paused_plan_tries_a_refused_start_again_too`, reads `paused` and the pause's words at 1,240 s, when the retry has stacked photos already. US2 changes
   those two assertions to `running` and the words of FR-005. **Approved** by the owner on 2026-12-30.
2. The same file, `after_a_restart_the_same_rule_holds_whenever_the_first_refusal_comes`, reads the pause's words at 920 s, when the retry has stacked its first photo already. US2 changes that one
   assertion to the words of FR-005. **Approved** by the owner on 2026-12-31. No other landed test is meant to change.

## User Scenarios & Testing *(mandatory)*

- **Gate command**: `cargo nextest run --workspace --all-targets --all-features --locked`.
- **Oracles.** The scripted parts' calls and their console times, as in 077, and literal words. A time may be off by 2 s, the plan's own poll.
- **The rig** is that of `crates/finder/tests/console/imaging_plan_failing.rs`: M42 and M45, an hour each, started at T. *Fails to move* means a run that ends `mount_failed` after 30 s with nothing stacked.

### User Story 1 - A move that went wrong is tried once more (Priority: P1)

As the observer, I lose a minute to a move that went wrong, and not a quarter of an hour.

**Independent Test**: `crates/finder/tests/console/imaging_plan_again.rs`, new.

**Acceptance Scenarios**:

1. **Given** M42's first run fails to move, **When** it has ended, **Then** M42 is started again within 2 s, Track was not turned off in between, and the list is `running`.
2. **Given** S1 and a second run that stacks its hour, **When** it ends, **Then** M42 is done, no `plan_paused` alert exists, and M45 is next.
3. **Given** M42 fails to move twice, **When** the second has ended, **Then** M45 is started, not M42; **When** M45 fails to move too, **Then** it is not tried again at once and the list is `paused` at that moment.
4. **Given** M42 fails to move, then saves a stack, and M45 then fails to move, **When** that has ended, **Then** M45 is started again within 2 s.
5. **Given** a run that ends `camera_failed`, `subs_failing` or `link_lost`, **When** it has ended, **Then** everything goes on as today: two such runs pause the list.
6. **Given** M42 fails to move and has no time left above the lowest height, **When** it has ended, **Then** the rule picks what it would pick today.
7. **Given** M42 fails to move and Stop is pressed within the next second, **When** the list ends, **Then** no further run is started.
8. **Given** the console restarts between the failure and the second try, **When** the list carries on, **Then** M42 gets at most one more such try.
9. **Given** a paused list, **When** its retry fails to move, **Then** the next try comes at the next 15-minute mark, as today.
10. **Given** a list of one mosaic whose hours have passed by the last known angle, and whose first panel is started only to measure the angle and fails to move without one, **When** it has ended, **Then** a panel is started again within 2 s; **When** that fails to move too, **Then** the next start comes 15 minutes after its end, as today.

### User Story 2 - It says so when it photographs again (Priority: P1)

As the observer, I look at the page and see that photos are coming in.

**Independent Test**: `crates/finder/tests/console/imaging_plan_again.rs`.

**Acceptance Scenarios**:

1. **Given** a paused list whose first retry has started and stacked nothing yet, **When** the view is read, **Then** it is `paused` with today's words.
2. **Given** the same, **When** the retry has stacked its first photo, **Then** the view is `running` with the message "Photos are coming in again." and no `next`.
3. **Given** S2, **When** the retry ends without a saved stack, **Then** the view is `paused` again, and the next try comes at the same 15-minute mark as today.
4. **Given** S2, **When** the retry saves its stack, **Then** the pause is over, as today.
5. **Given** S2, **When** `get_imaging_plan` is called from the chat, **Then** it answers the same state and message.

### User Story 3 - Done means that it is over (Priority: P3)

As the observer, I see the tick when the telescope leaves the target.

**Independent Test**: `crates/finder/tests/console/imaging_plan_again.rs`.

**Acceptance Scenarios**:

1. **Given** M42 with 3,600 s, **When** its run has stacked 3,400 s, **Then** its `done` is false; **When** the run has ended after 3,600 s, **Then** it is true.
2. **Given** M42's run ends after 3,400 s because it sinks too low, **When** M45 runs, **Then** M42's `done` is true, as today.
3. **Given** a target asked for by 30 photos, **When** the 30th is stacked and the run has not ended, **Then** its `done` is false.
4. **Given** any list of 077's own scenarios, **When** it runs, **Then** the runs start at the same times and for the same targets as today.
5. **Given** a mosaic whose other panels are all pictured and whose last panel has had its time while its run goes on, **When** the page asks whether to end the night, **Then** it says "The rest of the list won't be photographed", as today; **Given** that panel has not had its time, **Then** it says "The rest of the list waits for another night", as today.

### Edge Cases

- **The second try is refused** because something else moves the mount: it is tried again each minute, as a refused start is today.
- **A mosaic's panel** gets its second try like any target. The first failure doesn't count toward the two that send a mosaic's other targets ahead.
- **A target that is taken over** by one that must begin now: the second try gives way, as any run.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a list that isn't paused has a run that ends `mount_failed` without a saved stack, and no other such try was made since a run last saved one, the list SHALL start the same target again at its next poll, as long as the rule could start it.
- **FR-002**: The first of the two SHALL count neither toward the pause, nor as a failure of its target, nor as its target's turn. The second SHALL count as today.
- **FR-003**: That a try was made SHALL be saved with the list, and a saved list from before SHALL load as if none was made.
- **FR-004**: All other endings, the pause's times, tries, alerts and its end SHALL stay as they are.
- **FR-005**: While a list is paused and its current run has stacked at least one photo, the view SHALL read `running` with "Photos are coming in again.", from every route and tool. The kept state, the counting of tries and the marks SHALL NOT change by that.
- **FR-006**: The view's `done` SHALL be false for the item whose run is under way. The rule's own use of it SHALL stay.
- **FR-007**: The README's § An imaging plan SHALL say all of this.
- **FR-008**: The page's question before a night is ended (`planEnds`, `crates/finder/web/src/actions.ts:1381`) reads `done` of the panel under way. It SHALL read from that panel's own time, photos and nights instead whether it has had its share, so that its words stay as they are today.

## Success Criteria *(mandatory)*

- **SC-001**: One wrong move in a night costs less than two minutes of photographs.
- **SC-002**: Whenever photos are being stacked, no page and no answer says that the list is paused.

## Assumptions

- **Guess**: most such faults are gone at the second try. One night showed it once.
- The page needs no change: it shows a `running` list with its run already. The one exception is FR-008.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-007]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: ["crates/finder/tests/console/imaging_plan_again.rs"]}
  implements: [FR-005, FR-007]
US3:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: ["crates/finder/tests/console/imaging_plan_again.rs"]}
  implements: [FR-006, FR-007, FR-008]
```

US2 and US3 use the rig that US1 makes, and all three change the same view, so they are built one after the other.
