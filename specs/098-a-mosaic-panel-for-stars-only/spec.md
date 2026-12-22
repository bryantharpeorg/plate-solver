---
state: ready
depends_on_landed: ["077-imaging-plan-runs-the-night", "094-a-sky-position-is-a-target", "095-an-imaging-plan-takes-a-mosaic"]
---
<!--
Drafted 2026-12-22 by the plate-solver operator session at the owner's ask ("Skipping a panel entirely
seems like it'll look weird in the image. Shouldn't we have some base data for random stars that might
be there in the skipped panels", then "yes, draft the stars only panel spec"). Read against `main` at
61c30dee, with 095's US1, US2 and US4 landed, and against the open pull requests of its US3 and US5.
Nothing was built or run. Folded the same day with review
round 1 (1 blocker, 3 major, 4 minor, all taken). The owner
answered D1 (b) and D2 (a) the same day, folded here, and approved the four
test edits. Every `path:line` was checked again at d9ae9496, with all of 095 landed. No story carries a `persona:` line: it takes the default builder.
-->
# Feature Specification: A Mosaic Panel for Stars Only

**Feature Branch**: `098-a-mosaic-panel-for-stars-only`

**Created**: 2026-12-22

**Status**: Ready

**Input**: The owner's asks of 2026-12-22, quoted above.

## How it works for the observer

In the imaging plan's Add form, a press on a panel of the mosaic's map now goes round four shares:

| Press | Panel | Time, at 20 min a panel | Grain where no other panel overlaps it |
|---|---|---|---|
| none | full | 20 min | the same |
| 1 | half | 10 min | about 1.4 times |
| 2 | **stars only** | 5 min | about 2 times |
| 3 | left out | none | nothing there |

The form says that leaving a panel out can leave a gap, mostly at a corner. Claude sets the same
thing over MCP with `stars_only`, a list of panel numbers.

## Clarifications

- **What does leaving a panel out leave?** Less of a hole than 095's D3 says, since 095's panels
  overlap well past their own places. Calculated for a 3 × 3 at 19′ with a 45.1′ × 30.1′ frame,
  random frame angles and 1′ of centring error, over the left out panel's own 19′ square:

  | Panel left out | Part with nothing on it, on average | In the worst of 400 cases | Panels on a point |
  |---|---|---|---|
  | Middle | under 1% | 10% | 2.8 |
  | Edge | 4% | 32% | 1.9 |
  | Corner | 23% | 55% | 1.2 |

  So it is a corner that shows: about a quarter of its square is blank, with a ragged edge. A wider
  `step_arcmin` leaves more.
- **Why not half?** Half is the least a panel can take today, and half of 20 minutes is still 10
  (`crates/finder/src/imaging/plan/mosaic.rs:178-184`).
- **Why at least 5 minutes?** It is the shortest time the plan gives a target
  (`crates/finder/src/imaging/plan.rs:80`), so a quarter of a share under 20 minutes is raised to it.
  Grain goes as one over the square root of the time, so a quarter is twice as grainy, much less where neighbouring panels overlap it. This is a calculation, not a measurement.
- **What it saves.** The plan allows 4 minutes to set up each run. At 20 minutes a panel a full panel
  takes about 24 minutes of the night, a half one 14 and a stars only one 9; at an hour a panel, 64, 34 and 19.
- **A fault this would meet.** The plan calls a time share done when less than 5 minutes of it is left
  (`crates/finder/src/imaging/plan/rule.rs:181-187`). For a share of 5 minutes, a quarter of 20, that is true after the
  first second of stacking, so a run cut off by a fault or a restart would leave the panel with
  almost nothing and marked done. It is so today for any target of 5 minutes, and for half of a 10 minute
  panel. FR-003 mends it: a share is not done until at least half of its
  time has been spent. A share of 10
  minutes or more is judged as today.

## Owner decisions

Two, answered by the owner on 2026-12-22 with the figures above in hand. The trio is written for them.

1. **D1: how long.** (a) **Always 5 minutes**, whatever the other panels take, also when their share
   is a count of subs. (b) A quarter of the share. **Recommendation: (a)**: the panel is there to fill
   the picture, which needs no more on a night of long panels. **Answered (b)**: a quiet panel then
   keeps the same grain against its neighbours however long they are. A time is at least 5 minutes, the
   plan's own least; a count of subs is a quarter, rounded up.
2. **D2: does *left out* stay?** (a) **Yes, as the last press**, and the form says it can
   leave a gap: it suits a panel in the middle, which its neighbours cover, or a picture to be cropped. (b) Remove it.
   **Recommendation: (a). Answered (a).**

## Owner approvals

The owner approved these edits to four landed tests of 095 on 2026-12-22. Each keeps what it
checks.

1. `crates/finder/tests/console/imaging_plan_mosaic.rs:132`, in
   `scenario_03_a_wrong_mosaic_is_refused_in_words`: the constant `NUMBERS` becomes
   `half, stars_only and leave_out take panel numbers of the mosaic, each once`.
2. `crates/finder/web/src/components/MosaicAdd.test.tsx:74`, `US4-S2`: the seventh panel is pressed
   three times, not twice, before it reads `Panel 7: left out`, and the test's title says
   `from full to half to stars only to left out and round again`.
3. `crates/finder/web/src/components/MosaicAdd.test.tsx:110`, `US4-S3`: the seventh panel is pressed
   three times, not twice. The body it expects does not change.
4. `crates/finder/tests/mcp/imaging_plan_mosaic.rs`,
   `scenario_03_carry_on_keeps_the_stacked_time_and_is_refused_when_all_is_done`: the second stop, of
   a 330 second share, waits for 170 seconds stacked, not 35, and its comment says that less than half
   of the share is left. Every assertion stays.

## User Scenarios & Testing *(mandatory)*

- **Gate command**: `cargo nextest run --workspace --all-targets --all-features --locked`.
- **Oracles.** Panel names, shares, words and request bodies are literals; the runs a plan asks for
  are read from the scripted parts' recorded calls (`crates/finder/src/imaging/plan/script.rs`).

### User Story 1 - A quiet panel gets just its stars (Priority: P1)

As the observer, I give a panel with nothing much in it a quarter of the time, so the picture has no blank there
and the night goes to the panels that matter.

**Why this priority**: it is the whole feature. **Independent Test**:
`crates/finder/tests/console/imaging_plan_stars_only.rs`,
`crates/finder/tests/mcp/imaging_plan_stars_only.rs` and
`crates/finder/web/src/components/MosaicStarsOnly.test.tsx`, all new.

**Acceptance Scenarios**:

1. **Given** the plan's request check, **When** it reads `M42` as a mosaic of 3 columns, 3 rows and a
   step of 19′ with 1200 seconds, panel 3 half, panel 7 stars only and panel 9 left out, **Then** it
   answers eight items: `M42 19' W 19' N` with 600 seconds, `M42 19' E 19' S` with 300 seconds, the
   other six with 1200, and none named `M42 19' W 19' S`; the same request with 3600 seconds answers
   `M42 19' E 19' S` with 900, and with 900 seconds answers it with 300; and **When** it reads `NGC 7000` as 2
   columns and 1 row, a step of 19′, 101 subs and panel 2 stars only, **Then** it answers
   `NGC 7000 9.5' E` with 101 subs and `NGC 7000 9.5' W` with 26 subs.
2. **Given** the plan's request check, **When** it reads a 3 by 3 mosaic with a step of 19′ whose `stars_only` is `[10]`,
   `[2,2]`, `7`, or `[2]` beside a `half` or a `leave_out` of `[2]`, **Then** each is refused with
   `half, stars_only and leave_out take panel numbers of the mosaic, each once`; and one of 300
   seconds a panel with all nine stars only is taken, as nine items of 300 seconds.
3. **Given** a plan of `M42` as a mosaic of 2 columns and 1 row, a step of 19′, 1200 seconds and panel
   2 stars only, kept in a file, **When** its view is read, **Then** the second item has `duration_s`
   300, and the entry in `mosaics` has a `request` whose `mosaic` has `stars_only` `[2]` and whose
   `duration_s` is 1200, and that request, put back as an item, answers the same two panels; and
   **When** the console starts again from the file, **Then** the view has the same `mosaics`. A mosaic
   with no such panel has no `stars_only` in its `request`.
4. **Given** the plan's rule, **When** an item has a share of 300 seconds, **Then** with 0 or 150
   seconds stacked it is not done, and with 151 it is; with a share of 400 it is not done at 200 and
   done at 201; with a share of 600 it is not done at 300 and done at 301; and with a share of 3600 it
   is not done at 3300 and done at 3301, as today.
5. **Given** the plan's rule and an item up now with a share of 300 seconds and 150 stacked, **When**
   it sets in 390 seconds, **Then** the rule starts it for 150 seconds; and **When** it sets in 389,
   **Then** it does not. **Given** the same share with nothing stacked, **Then** it starts when the
   item sets in 540 seconds and not when it sets in 539, as today.
6. **Given** a plan of `M42` as a mosaic of 2 columns and 1 row, a step of 19′, 600 seconds and panel 2
   stars only, kept in a file, with the first panel done, **When** the console restarts after 100
   seconds of stacking in the second panel's run, **Then** the second item is not done and the plan
   starts `M42 9.5' W` for 200 to 260 seconds, the file having been written at least once a minute.
7. **Given** the Add form with `Mosaic` pressed and 3 columns and 3 rows, **When** the observer presses
   the seventh panel once, twice, three times and four times, **Then** it is named in turn
   `Panel 7: half the share`, `Panel 7: stars only`, `Panel 7: left out` and `Panel 7: full share`;
   and the form reads
   `North is up and east is left. Each panel gets the share below. Press one for half of it, again for a quarter, mainly for its stars, and again to leave it out, which can leave a gap, mostly at a corner.`
8. **Given** that form with the target `M42`, panel 3 half, panel 7 stars only, panel 9 left out, 20
   minutes and `Keep every sub` cleared, **When** *Add target* is pressed on an empty plan, **Then**
   one request is sent with the body
   `{"items":[{"target":"M42","mosaic":{"columns":3,"rows":3,"half":[3],"stars_only":[7],"leave_out":[9]},"duration_s":1200,"keep_subs":false}]}`.
9. **Given** the MCP tools and the README, **When** they are read, **Then** the schema of
   `set_imaging_plan` describes the mosaic's `stars_only`; and the README's section
   `## An imaging plan` contains `stars_only`, `a quarter of the share, at least 5 minutes`,
   `A panel left out can leave a gap in the joined picture`,
   `not done until at least half of its time has been spent` and
   `or all that is left of its time share when that is less`, and no longer says that `leave_out` and
   `half` alone share the numbers; nor does the schema.

### Edge Cases

- **A share under 20 minutes a panel**: stars only is then 5 minutes, more than a quarter. At 10 minutes
  it is the same as half, and at 5 the same as full.
- **A stars only panel cut off past its halfway point** is done, when its share is under 10 minutes; a longer one
  is done with less than 5 minutes left, as today. Its
  stack may have been lost with the run; the plan names the run in `cut_runs`, as 095 has it.
- **Cloud or a pause of the tracker** uses up a panel's time, as it does any time share's: the plan
  counts the time since stacking began, not the subs. Five minutes of cloud leave a stars only panel
  done with no stack. It then reads `1 failed run`. A longer panel is more likely to have time left.
- **Its progress** is shown as any panel's: `7: imaging now, 2 of 5 min`. Once the plan
  counts it done, past half of a 5 minute share, the page drops the count, as it does in a long panel's last 5 minutes.
- **Putting an older console back** with such a plan on disk: it does not know `stars_only` and does
  not read the plan's file. Clear the plan first.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A plan item's `mosaic` MAY carry `stars_only`, a list of panel numbers. A number SHALL
  appear once across `half`, `stars_only` and `leave_out`, and a wrong one SHALL be refused with
  US1-S2's words. It SHALL be in the mosaic's `request` when it is not empty, and so in the plan's
  view and its file.
- **FR-002**: A stars only panel's share SHALL be a quarter of the item's: of a time, at least 300
  seconds; of a count of subs, rounded up. Every other rule of the plan SHALL apply to it as to any item.
- **FR-003**: A time share SHALL be done when what is left of it is less than 300 seconds and less
  than half of it. An item not done SHALL be able to start when its span and the night leave room,
  after the 240 second allowance, for 300 seconds of stacking or for all that is left of its time
  share when that is less. This holds for every item of the plan.
- **FR-004**: The page's map of panels SHALL go from full to half to stars only to left out and round
  again, naming each in words as well as by its look, and SHALL send the numbers as `stars_only`. The
  form SHALL say what each press does, and that a panel left out can leave a gap.
- **FR-005**: MCP's schema for `set_imaging_plan`, the README, the console tour and `DESIGN.md` SHALL
  say the same. The README's
  sentence on when a target can run, and its and the schema's words on `half` and `leave_out` sharing
  no number, SHALL be brought up to date. No tool and no route is added.

## Success Criteria *(mandatory)*

- **SC-001**: A 3 × 3 mosaic with its quiet corners marked stars only leaves no gap in the field the
  page said it covers, when every panel was centred within the run's tolerance.
- **SC-002**: No panel with a time share is reported done before half of that time has been spent.

## Assumptions

- 095 has landed, all five stories (d9ae9496).
- An imaging run takes any length from 1 second (`crates/finder/src/imaging/run.rs:790-795`), so the
  150 to 299 seconds left of a short share are a run it accepts.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005]
```

One story: the console and the page change by a few lines each, and neither is of use alone.
