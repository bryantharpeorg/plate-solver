---
state: draft
depends_on_landed: ["033-focus-reading-and-aid", "062-console-keeps-a-setup-checklist", "066-one-focus-button-follows-a-star", "075-focus-knows-tonights-optics", "096-a-push-and-four-night-faults"]
---
<!--
Drafted 2026-12-26 by the plate-solver operator's side session at the owner's ask ("yes, fix the focus
check before the lake. spin off a new session to plan and fix that", then "use the ergane style with a
spec"). Read against `main` at bfe6bab3, with every spec it changes landed. Nothing was built or run.
No story carries a `persona:` line: it takes the default builder.
-->
# Feature Specification: A Focus Check Takes One Second Photos

**Feature Branch**: `102-a-focus-check-takes-one-second-photos`

**Created**: 2026-12-26

**Status**: Draft

**Input**: The owner's ask of 2026-12-26, quoted above, after a windy night on which ten of eleven
photographs were stopped by a focus check although the telescope was in focus.

## How it works for the observer

Before each photograph the console checks the focus. It now does that with photos of 1 second, the
length the focus itself was set with, whatever length the photograph's own photos have.

| The check looks at | Photos | It can say |
|---|---|---|
| 1. the focus region | 1 s | good, a little soft, or out: *out* stops the photograph |
| 2. the whole sensor, when the region has too few stars | 1 s | the same, allowing for the wider stars there |
| 3. the whole sensor again, when that has too few stars too | the camera's own length, at most 10 s | good or a little soft: it never stops the photograph for wide stars |

## Clarifications

- **What went wrong.** The focus record is made from photos of 1 second. Since 075 the check took the
  camera's own exposure, up to 10 seconds. Wind moves the telescope, so stars in a long photo are
  drawn wide, and every long photo read as a focuser that had slipped.
- **Why not look twice?** On that night 6.9% of the long photos passed the check's limit, and 4.4% of
  the middles of three in a row. Repeating a long check would nearly always have failed again.
- **What does step 3 give away?** A focuser so far out that 1 second shows fewer than five stars on the
  whole sensor, but longer photos show five, now warns and does not stop. So does a real slip in a
  field too faint for 1 second, as with a narrow filter. The warning still shows on the photograph.
- **Why 10% more on the whole sensor?** Stars toward the corners are wider. On the same photos the
  whole sensor read 5 to 11% wider than the region whose record judges it. Without the allowance a
  telescope in focus reads *a little soft*, and one a little soft is stopped.
- **One photo over 20 pixels.** A single 1 second photo whose stars are wider than 20 px still ends the
  check at once as *out*, as today. Steps 1 and 2 keep that rule, because 1 second photos were never near it in
  that wind. In step 3 such a photo only warns.
- **A check that never settles.** A check takes photos until three agree within 15%, and gives up after
  nine with *unmeasurable*, which stops the photograph too. One of that night's stops was this. When
  photos differ by a tenth from one to the next, as in wind, 15% of checks give up, and when they
  differ by 15%, 41% do (calculated with the check's own rule on random sizes). FR-005 judges the
  middle one of the nine sizes instead, which in the same calculation is off by 30% in fewer than 1 of 200 checks.
- **The setup list.** Its focus step is reopened by a check that reads *out*, so a false stop also asked
  for a new focus. Step 3 never reads *out*, and FR-006 keeps a longer reading from closing the step too.

## What this spec changes, quoted

Those specs' files stay as they are. Where they and this one disagree, this one holds.

- 075 FR-008: "A focus check with no `exposure_ms` SHALL take its frames at the imaging camera's
  exposure in force when it starts (the imaging view's `settings.exposure_ms`), held between 1000 ms
  and 10,000 ms". Replaced by FR-001 and FR-003. Its rules for a named `exposure_ms`, for the focus aid and for
  the focus star stay.
- 075 FR-010: the README's words on the check's exposure. Replaced by FR-007.
- 033 FR-026: "or after nine imaging frames with neither, with `unmeasurable`". Replaced by FR-005.
- 066 FR-019: a check "whose whole frame can be read" goes on with whole frames, "judged against the
  record". Kept, with FR-002's allowance and FR-003's third step added.

## Owner decisions

1. **The check's exposure** (075's D3 of 2026-12-10, the camera's own): reversed by the owner on
   2026-12-26, with step 3 as above.
2. **A check that never settles**: (a) judge the middle of the nine sizes; it still stops when that
   reads *out*. (b) Keep `unmeasurable`, which stops the photograph. **Recommendation: (a)**: with
   (b) a windy night still stops photographs that are in focus. Open; it needs owner approval 4.

## Owner approvals

Edits to landed tests. The owner approved 1 to 3 on 2026-12-26. **4 is open.**

1. `crates/finder/tests/console/imaging_focus_tonight.rs:255`,
   `a_check_reads_at_the_camera_s_exposure`: for the camera at 5000, 30,000 and 200 ms the check's
   exposure is 1000 ms each time. The rest stays. It is renamed `a_check_reads_at_one_second`.
2. `crates/finder/tests/console/imaging_focus_tonight.rs:311`,
   `an_imaging_run_checks_at_the_camera_s_exposure`: with the camera at 5000 ms the run's check is at
   1000 ms. The verdict stays `good`. It is renamed `an_imaging_run_checks_at_one_second`.
3. `crates/finder/tests/console/imaging_focus_tonight.rs:397`,
   `the_readme_and_glossary_say_the_checks_exposure_and_tonights_reference`: the first of the README's
   two texts becomes the texts of US1-S10. The rest stays.
4. `crates/finder/tests/console/imaging_focus_check.rs:501-513`, the last part of
   `a_check_ends_at_its_first_unmeasurable_frame`: nine readings of 3.0 and 4.0 px in turn against a
   record of 3.0 px give `good` with a median of nine readings, 3.0 px in arcseconds, not `unmeasurable`
   with no median. That it ends `done` after nine readings stays.

## User Scenarios & Testing *(mandatory)*

- **Gate command**: `cargo nextest run --workspace --all-targets --all-features --locked`.
- **Oracles.** Every size, star count and exposure is a literal the test's scripted imaging solver
  answers or records, except US1-S9's, which are the simulator's focuser. Sizes are in sensor pixels.
- **The scripted solver.** It answers a star size and a star count from the frame's exposure and
  from whether the whole sensor or one tile is measured, and keeps a note of each frame's exposure and region.
  Fewer than five stars are too few. Unless a scenario says otherwise, `focus.json` holds the focus
  region in the middle tile and tonight's record of 3.0 px.

### User Story 1 - Wind no longer stops a photograph that is in focus (Priority: P1)

As the observer, I start a photograph on a windy night, and it is stopped only when the focus is really
out.

**Why this priority**: on a windy night no photograph gets past the check. **Independent Test**:
`crates/finder/tests/console/imaging_focus_one_second.rs`, new, and the edited tests above.

**Acceptance Scenarios**:

1. **Given** a camera set to 5000, 30,000 or 200 ms and a focus region with 12 stars, **When** a check
   with no `exposure_ms` runs, **Then** its `exposure_ms` is 1000 each time and the camera's own
   exposure is in force again after it; and an imaging run with the camera at 5000 ms has a check at
   1000 ms that reads `good`.
2. **Given** a camera at 10,000 ms and a solver that answers 4.2 px of 12 stars for every frame, **When** an
   imaging run starts, **Then** the run is in `focus_pause` with the verdict `clearly_out`, and no
   frame the solver was given is longer than 1000 ms.
3. **Given** a camera at 10,000 ms and a focus region with 3 stars at 1000 ms, **When** the whole sensor
   shows 12 stars at 1000 ms of 3.5, 4.2 or 4.4 px, **Then** the check ends with `whole_sensor` true after 3
   readings with `good`, `slightly_soft` and `clearly_out` in turn, a `reference` value of 3.0 each time,
   and no frame longer than 1000 ms.
4. **Given** a camera at 5000 ms and 3 stars both in the focus region and on the whole sensor at 1000 ms,
   **When** the whole sensor at 5000 ms shows 12 stars of 3.5, 6.0 or 25.0 px, **Then** the check ends
   with `whole_sensor` true, an `exposure_ms` of 5000 and the verdicts `good`, `slightly_soft` and
   `slightly_soft` in turn, after 3, 3 and 1 readings; with the camera at 30,000 ms the longer frames are
   of 10,000 ms; with 3 stars at 5000 ms too it ends `unmeasurable`; with no record and 6.0 px it ends
   `no_record`; and with the camera at 1000 ms and 3 stars in every frame it ends `unmeasurable` with no
   frame longer than 1000 ms.
5. **Given** a camera at 5000 ms, 3 stars in the focus region and on the whole sensor at 1000 ms and 12
   stars of 6.0 px on the whole sensor at 5000 ms, **When** an imaging run starts, **Then** it reaches
   `stacking` with the focus verdict `slightly_soft`, without having been in `focus_pause`.
6. **Given** a `focus.json` with tonight's record and no focus region, a camera at 5000 ms and no tile with five stars
   at 1000 ms, **When** a check's whole frame at 1000 ms has 3 stars and the whole sensor at 5000 ms shows 12 of
   3.5 px, **Then** the check ends `done` with `good` at 5000 ms; and **When** its whole frame at 1000 ms
   has 9 stars of 25.0 px, **Then** it ends `no_region` with no frame longer than 1000 ms.
7. **Given** a camera at 10,000 ms, **When** a check names an `exposure_ms` of 5000, **Then** 12 stars of 4.2 px in
   the focus region give `slightly_soft` with every frame at 5000 ms; and with 3 stars in every frame it
   ends `unmeasurable`, every frame at 5000 ms.
8. **Given** a focus region whose frames at 1000 ms read 3.0 and 4.0 px in turn, 3.0 first, **When** a check runs,
   **Then** it ends `done` after 9 readings with `good` and a `median` of value 3.0 from 9 readings;
   reading 4.5 and 6.0 px in turn it ends with `clearly_out` and a `median` value of 4.5; and with 3 stars in the
   region and on the whole sensor at 1000 ms and the whole sensor at 5000 ms reading 4.5 and 6.0 px in
   turn, it ends with `slightly_soft` after 9 readings.
9. **Given** a console on the simulated telescope whose focus aid read `good` tonight, so that the setup
   step `imaging_focus` is `done`, **When** the focuser is turned to an error of 3 and a check names an
   `exposure_ms` of 2000, **Then** the check reads `slightly_soft`, the step stays `done` and the time
   kept for it in `session.json` does not change; and **When** a check with no `exposure_ms` then reads
   `clearly_out`, **Then** the step is `not_done`, and a second check that names 2000 ms and reads
   `slightly_soft` leaves it `not_done`.
10. **Given** the README and the glossary, **When** they are read with line breaks as spaces, **Then** the
    README's `## Focus` contains
    "A focus check without `exposure_ms` takes its frames at 1 s, as the focus aid does",
    "Only when the whole sensor shows too few stars at 1 s does it take frames at the imaging camera's exposure, at most 10 s",
    "can warn but never reads `clearly_out`" and
    "after nine imaging frames with the verdict of the middle one of their sizes", and no longer contains
    "held between 1 s and 10 s"; and the glossary's **Focus check** contains "1 s each, as the focus aid's are".

### Edge Cases

- **The camera's own exposure is 1 s or less**: there is no longer photo to take, so too few stars end
  the check `unmeasurable`, as today. A capped tube or thick cloud still stops the photograph.
- **Too few stars in one frame of several** moves the check on to the next step, as the region's first
  such frame does today. Each step starts with no readings, so one check takes at most nine counted
  frames in a step.
- **The tracker was not steady during the check**: the run repeats the check once, as today.
- **The page's warning during a photograph**, *The stars have gone soft since it began*, compares the
  photograph's own long photos with the check. In wind it can now show although nothing slipped. It stops
  nothing, and on calm nights it still finds a real slip, so it stays.
- **A record made from longer photos**, as when the observer focused in a faint field with 5 s photos:
  a 1 second check reads at most as wide as that record, so it does not stop falsely.
- **A list of targets** starts imaging runs, so each of its photographs is checked in the same way.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A focus check with no `exposure_ms` SHALL take its frames at 1000 ms, first of its focus
  region and then, as 066 FR-019 says, of the whole sensor. A check that names an `exposure_ms` SHALL
  use only that. **Refs**: replaces part of 075 FR-008.
- **FR-002**: A check's reading of the whole sensor SHALL be judged against 1.10 times the reference.
  The reference the view shows SHALL stay the record's.
- **FR-003**: When a whole-sensor frame of 1000 ms holds too few stars, a check with no `exposure_ms`
  SHALL not count it and SHALL go on with whole-sensor frames at the imaging camera's exposure in force when the
  check started, at most 10,000 ms, when that is longer than 1000 ms. The search's own whole frame, when no tile
  can be measured, SHALL do the same; a far-out one SHALL end the check as today. The view's
  `exposure_ms` SHALL be that of the frames being taken.
- **FR-004**: A check whose frames are longer than 1000 ms SHALL never read `clearly_out`. What would read so
  SHALL read `slightly_soft`, a far-out frame included.
- **FR-005**: A check that has taken nine frames in a step with no settled reading and none
  unmeasurable SHALL end with the verdict on the middle one of the nine sizes, shown as its `median` with 9
  `readings`. **Refs**: replaces part of 033 FR-026.
- **FR-006**: A check whose frames are longer than 1000 ms SHALL change nothing in the setup checklist.
- **FR-007**: The README's `## Focus` and the glossary's **Focus check** SHALL say the same, in the words
  of US1-S10. **Refs**: replaces part of 075 FR-010.
- **FR-008**: Nothing else SHALL change: the focus aid, the focus star, the field read, the record, the focus pause,
  the run's gate, the page and every route's and tool's fields.

## Success Criteria *(mandatory)*

- **SC-001**: A telescope in focus passes the check on a windy night whenever 1 second shows five stars
  and the middle of its sizes is within 30% of the record.
- **SC-002**: A focus more than 30% wider than the record at 1 second still stops the photograph, or more than 43% on the whole
  sensor.

## Assumptions

- 1 second photos in wind read close to the record. While the observer focused on
  the night in question they stayed inside the check's limit. No check at 1 second has run in wind yet, and
  the simulator has no wind.
- The imaging camera takes exposures of 1000 ms, as the focus aid already assumes.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008]
```

One story: each part alone would leave a check that stops a photograph in focus.
