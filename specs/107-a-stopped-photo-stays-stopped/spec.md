---
state: deferred
depends_on_landed: ["058-preview-frames-save-nothing", "099-dew-heaters"]
---
<!--
Drafted 2026-12-30 at the owner's ask. Read against `main` at 388e6534. Nothing was built. The fault was reproduced on the
simulator with today's code. There is nothing for the owner to decide.
-->
# Feature Specification: A Stopped Photo Stays Stopped

**Feature Branch**: `107-a-stopped-photo-stays-stopped`

**Created**: 2026-12-30

**Status**: Ready

**Input**: Number 15 of the owner's bug list of 2026-12-27: stopping the list while a photo was being received left the camera
"busy" for good. The owner on 2026-12-28: "yes, restart it. Note this as a bug".

## The rule

> Once a photo has ended, nothing brings it back, and Abort always frees the camera from a photo that is arriving.

## Why it fails today

- **An ended photo can be overwritten.** `abort()` (`crates/finder/src/imaging/mod.rs:1075`) takes the photo's task, stops it and marks the photo
  `aborted`. Stopping a task doesn't interrupt code that is running at that moment. `publish()`
  (`crates/finder/src/imaging/frames.rs:259`) writes the task's own copy, `receiving`, without looking at what is there.
- **Then nothing can end it.** The 30 s limit for a stalled photo lives in the task that is gone. A second Abort finds no
  task and changes nothing. Every new photo is refused with "an exposure is already in progress".
- **Tried on the simulator:** with the task's write falling after the abort, the photo read `receiving` with 2,031,984 of 2,031,984 bytes, a second
  abort left it so, and the next photo was refused with 409. In the night it stood so for more than 8 minutes, until the console was restarted.

## Clarifications

- **Which photo is meant.** Photos have an id. A task may only write over the photo with its own id, and only while that is
  `exposing` or `receiving`.
- **`exposing` stays as it is.** While a first Abort waits for the camera's computer, a second one answers at once and leaves the photo to the
  first (`crates/finder/tests/console/imaging_abort_silent.rs`, `a_second_abort_answers_while_the_first_waits`). So only a `receiving` photo without
  a task is ended by the second.
- **A pause for the list is not here.** The same bug holds a wish, to pause a list for some minutes. It is a feature of its own.

## Owner decisions

None.

## Owner approvals

None. No landed test is meant to change.

## User Scenarios & Testing *(mandatory)*

- **Gate command**: `cargo nextest run --workspace --all-targets --all-features --locked`.
- **Oracles.** The console's own view over its routes, and the photo's id and state as literal values.
- **The rig** is that of `crates/finder/tests/console/imaging_frames.rs`: a console with the simulated imaging camera.
- **Forcing the order.** The fault needs the task's write to fall after the abort's. The tests write through the same functions
  as the task does, as unit tests beside them, so that they never depend on luck.

### User Story 1 - Stopping while a photo arrives frees the camera (Priority: P1)

As the observer, I stop whatever is running, and the next photo can start.

**Independent Test**: unit tests in `crates/finder/src/imaging/frames.rs` and `crates/finder/tests/console/imaging_abort_receiving.rs`, new.

**Acceptance Scenarios**:

1. **Given** a photo that is `receiving`, **When** it is ended `aborted` and its task then publishes `receiving` once more, **Then** the photo is still `aborted`,
   and the view's change count did not go up for the late write.
2. **Given** the same, **When** the late write is the task's end, `failed` or `saved`, **Then** the photo is still `aborted` and so is the last ended photo.
3. **Given** an aborted photo and a new one that is `exposing`, **When** the old task publishes or ends, **Then** the new photo is unchanged and still has its task.
4. **Given** a photo that is `receiving` with no task, **When** `POST /api/imaging/abort` is sent, **Then** it answers 200 with the photo `aborted`, and the next
   `POST /api/imaging/frame` is accepted.
5. **Given** a photo of the simulated camera that is `receiving`, **When** it is aborted, 20 times over at different moments of the transfer,
   **Then** each time the photo is `aborted` 1 s later and the next one is accepted.
6. **Given** a photo that nobody stops, **When** it has arrived, **Then** it is `saved` with its bytes and file as today.

### Edge Cases

- **The photo is saved in the same moment**: whichever ends it first counts. A photo that is `saved`, or `shown` for a preview, stays so, and Abort answers 200 and changes nothing.
- **A run waits for the photo's end**: it wakes at the abort, as today.
- **A preview photo that is not kept** follows the same rule.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A photo's task SHALL change the console's latest photo only while that has the task's own id and is `exposing` or `receiving`. Otherwise its
  write, its last one included, SHALL change nothing: not the latest photo, not the last ended one, not another photo's task.
- **FR-002**: `POST /api/imaging/abort` SHALL end a `receiving` photo `aborted` whether or not its task is still there.
- **FR-003**: The answers, states, refusals and time limits of the photo routes SHALL stay as they are, and so SHALL Abort during `exposing`.

## Success Criteria *(mandatory)*

- **SC-001**: After any Stop or Abort the camera takes a new photo without a restart of the console.

## Assumptions

- The late write is what happened in that night. It fits the record and it was reproduced, but the night's own order of events was not recorded.
- The file of a photo that was stopped while it was being written is left as today.
- A task that Abort can't reach any more, because the console no longer holds it, may run to its end. It changes nothing that the console shows as the
  latest photo, and if it still writes the photo's file, that file is left.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003]
```
