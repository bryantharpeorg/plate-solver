---
state: draft
depends_on_landed: ["044-node-stops-mount-before-exit", "045-node-runs-finder-over-indi", "071-console-reports-every-component", "099-dew-heaters", "101-a-mosaic-lines-up-with-the-camera", "103-focusing-follows-the-sky", "108-a-list-loses-less-to-a-failure"]
---
<!--
Drafted 2026-12-30 at the owner's ask. Read against `main` at 388e6534. Nothing was built and no driver was hung on purpose. What is a guess is
marked **Guess**. That the INDI server starts a killed driver again is not tried yet: plan.md § Prerequisites. The owner answered both decisions the same day.
-->
# Feature Specification: The Cameras Come Back by Themselves

**Feature Branch**: `105-the-cameras-come-back-by-themselves`

**Created**: 2026-12-30

**Status**: Draft

**Input**: Numbers 8 and 12 of the owner's bug list of 2026-12-27: "Let's add a bug to have it fixed permanently going forward".

## The rule

> When the cameras' driver hangs, the telescope's computer starts it again, the list goes on, and if that doesn't help the telescope is put away at once.

## Why it fails today

- **Nobody notices a driver that hangs.** Both cameras hang on one driver program, `indi_asi_ccd`, under the INDI server. In that night it stopped answering without ending. The service manager only starts
  a program again that has ended.
- **The scope node only reports it.** Each camera's adapter says "the camera did not answer CCD_CONTROLS within 5 s" (`crates/scope-node/src/imaging/indi/mod.rs:897`) or "no imaging frame arrived within
  60 s of the exposure's end" (`crates/scope-node/src/imaging/indi/mod.rs:1792`) and tries again, for hours.
- **The list waits with the telescope open.** Two failed runs pause it, and it tries for up to 90 minutes (`crates/finder/src/imaging/plan.rs:3039`), though nothing can work.
- **The page doesn't say it.** It went on saying that it takes a first photo.
- **What the way back was:** the server was started again by hand. Both cameras were there within 15 s, with their gain and offset, which the node sends again since 097. The window heater stood at 0.

## Clarifications

- **Hung, not gone.** A camera is *silent* from its first question that got no answer until anything is heard from it again. A server that can't be reached is not a hang; the service manager sees to that.
- **When the driver is taken to hang.** At least one camera on the server has been silent for 120 s, and no other camera of the node on that server was heard in that time. So a camera that somebody
  switches off doesn't cost the other one its driver, as long as that is heard.
- **How it is started again.** The node ends the driver program with a signal that can't be ignored. In that night the hung driver didn't end when asked. The INDI server starts a driver again that has ended; if the server itself ends,
  the service manager starts both. The node runs as the same user as the server (`docs/guide/scope-node.md:222`), so it needs no further rights.
- **Off unless it is set up.** The node must be told the program's name. Without that it does what it does today.
- **The cause of the hang is not known**, and this doesn't look for it. Two drivers, one for each camera, would keep the finder alive; that is a change to how the telescope's computer is set up and stays out.

## Owner decisions

1. **May the telescope's computer end and start the driver by itself?** (a) yes, at most three times, then it gives up until the cameras answer again; (b) no, only an alert. **Recommendation: (a)**: it is what was asked for, and it's what was done by hand. **Answered (a)** by the owner on 2026-12-30.
2. **If the cameras stay away while a list runs**: (a) the list ends at once and the telescope goes where the list's own "At the end" says; (b) it waits on, as today. **Recommendation: (a)**: with "Put it away" it is closed about 7 minutes after
   the hang and not after 90. **Answered (a)** by the owner on 2026-12-30.

## Owner approvals

None. No landed test is meant to change.

## User Scenarios & Testing *(mandatory)*

- **Gate command**: `cargo nextest run --workspace --all-targets --all-features --locked`, and the page's own tests for US2 and US4.
- **Oracles.** Literal times on the test's paused clock, the signals that a stand-in for the operating system was asked for, and literal words.
- **The rigs** are the node's INDI stand-in (`crates/scope-node/tests/support`, `crates/scope-node/tests/finder_script`) with a finder camera and an imaging camera on one address, and for the list the scripted parts of 077.
  *The driver hangs* means that the stand-in keeps its connections and answers nothing. Times may be off by 2 s.

### User Story 1 - The node starts a hung driver again (Priority: P1)

As the observer, I sleep, and the cameras are back a few minutes after their driver hung.

**Independent Test**: `crates/scope-node/tests/driver_watch.rs`, new.

**Acceptance Scenarios**:

1. **Given** `[camera_driver] program = "indi_asi_ccd"` and both cameras in use, **When** the driver hangs, **Then** the program is ended once, 120 s after the first question without an answer, and not before.
2. **Given** S1 and a stand-in that is well after that, **When** it answers, **Then** both cameras give photos again with no other call, and with the gain, offset and set temperature from before.
3. **Given** a stand-in that stays silent, **When** 60 s have passed after the first end, **Then** the program is ended a second time, and 60 s later a third; 60 s after that the node has given up and ends nothing more for an hour.
4. **Given** the node has given up, **When** a camera answers again and answers for 10 minutes, **Then** a new hang gets three tries again.
5. **Given** the imaging camera is silent and the finder camera goes on giving photos, **When** 10 minutes have passed, **Then** nothing was ended.
6. **Given** an exposure of 300 s, **When** it runs its time with the driver well, **Then** nothing is ended.
7. **Given** the server can't be reached, **When** 10 minutes have passed, **Then** nothing was ended.
8. **Given** no `[camera_driver]` table, **When** the driver hangs, **Then** nothing is ended and everything is as today.
9. **Given** a table with an empty name, a name with a `/`, an unknown key, or a camera's INDI address that isn't this computer's own, **When** the node reads its configuration, **Then** it refuses to start and names the key.
10. **Given** three programs of the node's user on Linux, one named `indi_asi_ccd`, one that has that only as its argument, and one of another name, **When** the program is ended, **Then** only the first is gone.
11. **Given** S1 with the node's journal, **When** it has run, **Then** it has one line for the end, `camera driver: no answer for 120 s, ending indi_asi_ccd (1 of 3)`, and one for the way back, `camera driver: answering again`.

### User Story 2 - The page says what is going on (Priority: P1)

As the observer, I see that the cameras stopped and that something is being done.

**Independent Test**: `crates/scope-node/tests/driver_watch_health.rs`, `crates/finder/tests/console/status_driver.rs` and `crates/finder/web/src/test/driver.test.tsx`, new.

**Acceptance Scenarios**:

1. **Given** a node that is starting the driver again for the first time, **When** its health is asked for, **Then** it says `restarting` with 1 try; given up, `gave_up` with 3; well, or without the table, nothing.
2. **Given** `restarting`, **When** the console's status is read, **Then** the row "INDI server" needs a look and reads "The cameras stopped answering · starting them again, try 1 of 3".
3. **Given** `gave_up`, **When** it is read, **Then** the row is down and reads "The cameras stopped answering · 3 tries did not bring them back".
4. **Given** `restarting`, **When** the page shows, **Then** it says "The cameras stopped answering. Starting them again."
5. **Given** `gave_up`, **When** the page shows, **Then** it says "The cameras don't answer" with the help "Switch the telescope's computer off and on again."
6. **Given** a node from before this, or a console from before this with a new node, **When** they talk, **Then** everything reads as today.

### User Story 3 - The window heater comes back too (Priority: P2)

As the observer, I find the camera's window clear after the driver was started again.

**Independent Test**: `crates/scope-node/tests/driver_heater.rs`, new.

**Acceptance Scenarios**:

1. **Given** a camera whose `CCD_CONTROLS.AntiDewHeater` was last heard as 1, **When** the node has ended the driver and the camera is back at 0, **Then** the node sends 1 once, before the camera is ready for a photo.
2. **Given** it was last heard as 0, or the camera has no such control, **When** the camera is back, **Then** nothing is sent for it.
3. **Given** the heater is set in the `neutral` table, **When** the camera is back, **Then** that value counts, as today.
4. **Given** the driver ended by itself and not by the node, **When** the camera is back, **Then** nothing is sent for it, as today.

### User Story 4 - The list waits, goes on, or puts the telescope away (Priority: P1)

As the observer, I lose minutes and not the night, and the telescope doesn't stand open for nothing.

**Independent Test**: `crates/finder/tests/console/imaging_plan_driver.rs`, new.

**Acceptance Scenarios**:

1. **Given** a list photographing M42 and a node that reports `restarting`, **When** M42's run ends `camera_failed` or `subs_failing`, **Then** it doesn't count as a failed run, Track is not turned off, and no run is started while `restarting` lasts.
2. **Given** S1, **When** the report ends, **Then** M42 is started again within 15 s, before any other target, if the rule could start it.
3. **Given** S1, **When** the view is read, **Then** it is `waiting` with the message "Waiting for the cameras: their driver is being started again."
4. **Given** `restarting` during a run that goes on and gets photos again, **When** the report ends, **Then** the run was not touched.
5. **Given** a list with `rest_at_end` true, **When** the node reports `gave_up`, **Then** within 15 s the run is stopped, its stack is saved, and the list ends with the reason `no_cameras`: Track off, the telescope put away, the cooler asked to go off.
6. **Given** the same with `rest_at_end` false, **When** it ends, **Then** Track is off and the telescope isn't moved.
7. **Given** S5, **When** the page shows the end, **Then** it says "The cameras stopped answering" and "They could not be started again, so the list was ended."
8. **Given** a node that reports nothing, **When** two runs fail, **Then** the list pauses, as today.
9. **Given** a paused list, **When** the node reports `gave_up`, **Then** the list ends as in S5.
10. **Given** S3, **When** the page shows, also for a photograph that the page keeps as a list of one, **Then** the title is "Waiting for the cameras" with the line "They stopped answering and are being started again."

### Edge Cases

- **The node starts while the driver hangs**: no camera was heard yet, so nothing is ended. The node fails to start as today, over and over, and that is what the page shows.
- **The hang begins while nothing is asked of the cameras**: it is noticed with the next question. The finder camera is asked for a photo all the time, so that is soon.
- **The imaging camera was never switched on**: it was never heard, so it is not counted as silent, and as long as the finder camera is heard nothing is ended.
- **Both cameras lose their USB or their power**: the driver is ended up to three times for nothing, and then the node gives up. The list ends as with a hang, which is right.
- **The list is paused already when the driver is ended**: it stays `paused` in the view. A mark that comes while `restarting` lasts starts nothing and is no try; the run follows once the report ends.
- **The console isn't connected when the node gives up**: the list's link rules hold, as today.
- **A photograph without a list** ends by its own rules, as today.
- **A dark or flat series** ends by its own rules, as today.
- **The cooler can't be reached at the end**: the console tries again every minute, as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The node's configuration SHALL take an optional table `[camera_driver]` with the one key `program`, the driver's program name. It SHALL be refused with an empty name, a `/`, another key, or a camera on an INDI address that isn't a loopback address. `--check-config` SHALL print it.
- **FR-002**: The node SHALL note for each INDI camera when anything was last heard from its device, and when a question first went unanswered since: a setting, a photo, or the making of the connection while the server itself can be reached.
- **FR-003**: When a camera that was heard at least once has been silent for 120 s and no other INDI camera of the node was heard in those 120 s, the node SHALL end the driver program.
- **FR-004**: It SHALL do so by SIGKILL to every process of its own user whose own program name is exactly `program`, and to nothing else. Finding none SHALL count as a try.
- **FR-005**: If no camera was heard 60 s after a try, the next one SHALL follow, three in all. Then the node SHALL give up. The count SHALL begin anew once a camera has been heard for 10 minutes without a new silence.
- **FR-006**: The health answer SHALL carry the state, `restarting` from the first try until a camera is heard or `gave_up` after the third, and the number of tries, in new optional fields.
- **FR-007**: The status row "INDI server" and the page SHALL say both states in the words of US2.
- **FR-008**: After a try of the node's own, a camera's `CCD_CONTROLS.AntiDewHeater` SHALL be set to what was last heard before the silence, if that isn't 0, unless `neutral` names it.
- **FR-009**: While the node reports `restarting`, a list SHALL count no failed run, start none, and keep its place, and then go on with the same target.
- **FR-010**: When the node reports `gave_up`, an active list SHALL stop its run and end with the reason `no_cameras`, by the same end steps and the same rest choice as any other ending of its own.
- **FR-011**: The photo length, gain, offset, region, binning and cooling SHALL come back as 097 has them.
- **FR-012**: Without the table, and with a node that reports nothing, everything SHALL stay as it is.
- **FR-013**: The two READMEs and `docs/guide/scope-node.md` SHALL say how it is set up and what it does.

## Success Criteria *(mandatory)*

- **SC-001**: After a hang like that night's, photos are taken again within 5 minutes with nobody awake.
- **SC-002**: If the cameras stay away, a list with "Put it away" has begun to put the telescope away within 10 minutes of the hang.

## Assumptions

- **Guess**: 120 s, 60 s and three tries. The cameras were back 15 s after the restart by hand.
- The INDI server starts a killed driver again. Its manual describes a number of restarts for each driver. It is tried before this spec is marked ready.
- The mount doesn't need the cameras to be put away. In that night it went to its place without them.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-011, FR-012, FR-013]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: ["crates/scope-node/src/driver_watch.rs::DriverWatch"]}
  implements: [FR-006, FR-007, FR-012, FR-013]
US3:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: ["crates/scope-node/src/driver_watch.rs::DriverWatch"]}
  implements: [FR-008, FR-013]
US4:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: ["crates/finder/src/status.rs::Board"]}
  implements: [FR-009, FR-010, FR-012, FR-013]
```

US3 can be built beside US2 and US4.
