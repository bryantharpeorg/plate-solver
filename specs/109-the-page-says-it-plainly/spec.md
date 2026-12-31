---
state: deferred
depends_on_landed: ["099-dew-heaters", "101-a-mosaic-lines-up-with-the-camera", "103-focusing-follows-the-sky"]
---
<!--
Drafted 2026-12-30 at the owner's ask. Read against `main` at 388e6534. Nothing was built; the faults are read from the code. The owner answered decision 1 and gave approval 1 the same day.
-->
# Feature Specification: The Page Says It Plainly

**Feature Branch**: `109-the-page-says-it-plainly`

**Created**: 2026-12-30

**Status**: Ready

**Input**: Numbers 3 and 9 of the owner's bug list of 2026-12-27, and numbers 5 and 12 of the list of 2026-12-25. The owner on the mount: "It can't see the mount. Does that require a restart".

## The rule

> The page says what is going on and what to do about it, and nothing on it jumps about.

## Why it fails today

- **A silent mount.** The help reads "Give it its 12 V first, then plug in the USB cable." or "Check its power and its cable." (`crates/finder/web/src/gear.ts:259`). The telescope's computer
  tries again about every 2 s by itself (`crates/scope-node/src/mount/skywatcher/mount_link.rs:174`), and the page doesn't say so.
- **A photo stands on its head.** A wide photo on an upright phone is always turned a quarter to the right (`crates/finder/web/src/look/Photo.tsx:171` and `crates/finder/web/src/look/Photo.tsx:204`). Half of the time up is then down.
- **The first photo comes too early.** After a move the page waits 4 s (`SWING_S`, `crates/finder/web/src/aiming.ts:138`) and doesn't look at how far off the aim still is, though it has that number. Stars become lines and can't be matched.
- **The time left jumps.** For a photograph set by a number of photos, `progress` (`crates/finder/web/src/guide.ts:1669`) divides the time so far by the photos so far. That grows during each photo and drops at the next.
- **The finished picture flips.** `justFinished` (`crates/finder/web/src/done.ts:298`) lets the old picture go once the new target's photo is there, and shows it again while the next one is exposed.

## Clarifications

- **Why not say which of the two it is**, no cable or no power? The telescope's computer doesn't tell the console, and that would be a change to three programs. The power was the cause each time so far, so it is named first.
- **The turn is a choice, not a rule.** Which way up is right depends on the target, the time and how the camera sits.
- **British spellings** (issue 710) stay out. They touch some 130 places and would hide these changes.

## Owner decisions

1. **A photo that stands on its head**: (a) a button that turns it round, and the phone remembers it; (b) always turn it the other way; (c) work out which way north is and put it up. **Recommendation: (a)**:
   (b) only swaps which half of the photos is wrong, and (c) needs a matched photo and still isn't how everyone knows an object. **Answered (a)** by the owner on 2026-12-30.

## Owner approvals

1. `crates/finder/web/src/gear.test.ts:124`, `crates/finder/web/src/gear.test.ts:127` and `crates/finder/web/src/gear.test.ts:344` pin the two help lines that US1 changes. **Approved** by the owner on 2026-12-30.
2. Four more landed tests pin the old help line, and one has an aim that never settles. **Asked for on 2026-12-31**, with the pull request that adds this spec's graph; it is merged only once the owner approves it:
   - `crates/finder/web/src/guide.test.ts:376`, `crates/finder/web/src/test/heaters.test.tsx:515` (for the mount alone), `crates/finder/web/src/test/parts.test.tsx:360` and `crates/finder/web/src/test/strip.test.tsx:54` get the new help of FR-001.
   - The stand-in telescope of `crates/finder/web/src/test/focus.test.tsx` (its test at line 356) gives an aim under 10 arcseconds once it has arrived. What the test expects stays.

No other landed test is meant to change.

## User Scenarios & Testing *(mandatory)*

- **Gate command**: the page's own tests, `npm test` in `crates/finder/web`, and `cargo nextest run --workspace --all-targets --all-features --locked`.
- **Oracles.** Literal words, and numbers worked out by hand from the times given.
- **The rig** is the page's own test page (`crates/finder/web/src/test/page.tsx`, `crates/finder/web/src/test/telescope.tsx`) and `facts` of its unit tests.

### User Story 1 - A silent mount: what to check, and no restart (Priority: P1)

As the observer, I check the power and wait, and don't restart anything.

**Independent Test**: `crates/finder/web/src/gear.test.ts`.

**Acceptance Scenarios**:

1. **Given** a mount that has not answered since the start, **When** the page says so, **Then** the title is "No mount answers" and the help "Is its 12 V on? Then check the USB cable. It keeps trying by itself."
2. **Given** a mount that answered and went silent, **When** the page says so, **Then** the title is "Mount not answering" and the help is the same.
3. **Given** either, **When** the mount answers, **Then** the lines are gone at the next look, as today.
4. **Given** the cooler's power gone as well, **When** the page says so, **Then** it says that the 12 V may be off, as today.
5. **Given** a mount that went silent after Stop, **When** the page says so, **Then** the help is followed by "If the telescope is still moving, switch it off at the mount."

### User Story 2 - I turn a photo round (Priority: P2)

As the observer, I see the Horsehead with its head up.

**Independent Test**: `crates/finder/web/src/test/upright.test.tsx` and `crates/finder/web/src/look/photo.test.ts`.

**Acceptance Scenarios**:

1. **Given** a wide photo on an upright phone, in the viewfinder, on the page of a running photograph or full-screen, **When** it shows, **Then** there is a button "Turn the picture round".
2. **Given** S1, **When** the button is pressed, **Then** the photo lies a half turn further, fills the same part of the window, and the same point of the sky is in the middle.
3. **Given** S2, **When** another photo or another target comes, or the page is opened again on that phone, **Then** it lies the same way.
4. **Given** S2 in the viewfinder, **When** the photo is dragged to the right by 50 pixels, **Then** it goes with the finger, and "Move it there" asks for the place that is then in the middle.
5. **Given** a photo that isn't turned, on a wide screen, **When** it shows, **Then** there is no such button and it lies as today.
6. **Given** nobody has pressed the button, **When** any photo shows, **Then** it lies as today.

### User Story 3 - The first photo waits for a steady aim (Priority: P2)

As the observer, I get a photo that can be matched after a move.

**Independent Test**: `crates/finder/web/src/test/steady.test.tsx`, new.

**Acceptance Scenarios**:

1. **Given** the telescope has arrived and its aim is 40 arcseconds off, **When** 4 s have passed, **Then** no photo is asked for; **When** the aim is under 10 arcseconds, **Then** the photo is asked for within 2 s.
2. **Given** an aim that stays at 30 arcseconds, **When** 45 s have passed since the arrival, **Then** the photo is asked for.
3. **Given** a console that gives no such number, **When** 4 s have passed, **Then** the photo is asked for, as today.
4. **Given** the wait, **When** somebody presses Stop or begins a photograph, **Then** no photo is asked for, as today.

### User Story 4 - Nothing jumps (Priority: P3)

As the observer, I read how long it still takes and can believe it.

**Independent Test**: `crates/finder/web/src/guide.test.ts` and `crates/finder/web/src/done.test.ts`.

**Acceptance Scenarios**:

1. **Given** 30 photos asked for, 10 in, each taking 63 s from start to start, **When** the time left is read each second during the 11th, **Then** it starts at 21 minutes and falls by one second each second.
2. **Given** S1, **When** a photo takes longer than the ones before, **Then** the time left waits at what the photos after it would take, and doesn't grow.
3. **Given** a list that goes from M42 to M35, **When** M35's first photo has shown once, **Then** M42's finished picture doesn't come back while M35's next photos are taken.
4. **Given** the same before M35's first photo, **When** the page shows, **Then** M42's finished picture is there, as today.
5. **Given** S1, **When** the 12th photo begins and the 11th is not stacked yet, **Then** the time left is 19 min 57 s, and it doesn't jump when the 11th is stacked.

### Edge Cases

- **A dew heater box that vanished** and took the mount with it: the page says to restart the telescope's computer, as today.
- **A square photo** isn't turned and has no button.
- **The finder camera's picture and the sky chart** have an up of their own and are not touched by US2.
- **Photos thrown away** count for the pace, as today. When one is thrown away, one more has to come, and the time left grows by that one.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The help for a mount that doesn't answer SHALL be "Is its 12 V on? Then check the USB cable. It keeps trying by itself.", whether or not it had answered before. The console's own status words SHALL stay.
  After a Stop that the mount didn't confirm (`crates/finder/web/src/guide.ts:1536`), the sentence after it SHALL be "If the telescope is still moving, switch it off at the mount.", since "there" no longer points at the power.
- **FR-002**: Where a photo of the imaging camera is shown turned by a quarter in the viewfinder, on the page of a running photograph or full-screen, the page SHALL offer "Turn the picture round".
- **FR-003**: The choice SHALL be one for all photos, kept on that phone, and off at first. The other pages that show such a photo turned (focusing, darks, and one's own photograph of a target) SHALL follow it, without a button of their own. It SHALL change only which way a turned photo lies: its size, what is in its middle, and what a drag or a tap means on the sky SHALL stay right.
- **FR-004**: After a move that the page ordered, the first photo SHALL wait until the aim is under 10 arcseconds off, at least 4 s and at most 45 s. Without a number for the aim it SHALL wait 4 s.
- **FR-005**: The time left of a photograph set by number SHALL be the photos still to be taken, with the one under way, times the pace, less the time since the one under way began.
  It SHALL NOT be less than what the photos after that one take, and SHALL NOT grow while one photo is taken, but for one that is thrown away meanwhile.
  The pace is the time up to the start of the photo under way, divided by the photos taken before it. A photo counts as taken once the camera has it (`taken` of the stack), although it is stacked only later: the next one begins before that.
  With no photo under way the pace goes up to now, and before the first photo is in it is the exposure, both as today. An earlier end, when the target sinks or the night does, SHALL count as today.
- **FR-006**: Once a photo of the new target has been shown, the picture before it SHALL NOT come back by itself.

## Success Criteria *(mandatory)*

- **SC-001**: Somebody who finds the mount silent reads what to check and that nothing has to be restarted, without opening another page.
- **SC-002**: Any photo can be seen the right way up with one tap.

## Assumptions

- Ten arcseconds is the page's own measure of a steady aim for a photograph (`steady`, `crates/finder/web/src/bare.ts:195`). 45 s comes from one night in which it took about 35 s.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001]
US2:
  depends_on: []
  consumes: {}
  implements: [FR-002, FR-003]
US3:
  depends_on: []
  consumes: {}
  implements: [FR-004]
US4:
  depends_on: []
  consumes: {}
  implements: [FR-005, FR-006]
```

US1 and US4 both change `guide.ts` and `guide.test.ts`, in different places. So all can be built side by side.
