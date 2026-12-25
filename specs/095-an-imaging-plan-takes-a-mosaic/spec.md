---
state: ready
depends_on_landed: ["070-image-holds-the-run-first", "077-imaging-plan-runs-the-night", "079-image-holds-the-imaging-plan", "091-optics-reset-keeps-the-focus-record", "092-imaging-plan-safety-and-endings", "093-reversal-and-doubted-aim", "094-a-sky-position-is-a-target"]
---
<!--
Drafted 2026-12-21 by the plate-solver operator session at the owner's ask ("i want to be able to
register a mosaic run", "yes i intend to have you draft it", then "start drafting the mosaic run
spec too. i want to understand how i start a mosaic run, where do i go to register it, how do i
monitor its progress, etc."). It stands on spec 094, landed 2026-12-22: a panel is a sky
position. Read against `main` at 76ef5bb9 with 094's draft on top; every `path:line` was checked
again at d149fd0c, with 094 landed. Nothing was built or run. Folded the same day
with cynical review round 1 (no blocker, 5 major, 9 minor, all taken). The owner
answered D1 to D7 on 2026-12-22, each as recommended. No story carries a `persona:` line: all five take the default builder, the owner's choice.
-->
# Feature Specification: An Imaging Plan Takes a Mosaic

**Feature Branch**: `095-an-imaging-plan-takes-a-mosaic`

**Created**: 2026-12-21

**Status**: Ready

**Input**: The owner's asks of 2026-12-21, quoted above.

## How it works for the observer

1. **Register it.** On the Image page, open **Imaging plan**, type `M42` in **Target**, press
   **Mosaic** and give the columns and rows, say 3 and 3. A small map of the nine panels appears.
   Tap a panel to give it half the time, tap again to leave it out. Give the minutes for a panel and
   press **Add target**. It can be done by day, once the imaging camera has solved one frame on any
   earlier night, and other targets can share the list.
2. **See the night ahead.** The list shows one row for the mosaic with how much sky it covers, and
   the plan's own night ahead says which panels tonight has time for.
3. **Start it.** At night, set up and focus as for any run and press **Start imaging plan**. The
   plan then points, centres and stacks each panel by itself, and rests the telescope at dawn.
4. **Watch it.** The same block shows the map, with the panel being imaged marked and each panel's
   stacked time, from any phone on the console. MCP's `get_imaging_plan` says the same.
5. **Carry on another night.** When the plan has ended with panels unfinished, **Carry on** starts
   it again where it left off.
6. **Join the panels.** Each panel's stack is saved as any run's is, and `GET /api/imaging/plan` and MCP list
   which runs belong to which panel. Joining them into one picture is done by hand in Siril for now (D7).

## Clarifications

- **A mosaic is a group of imaging plan items.** The imaging plan already starts one run after
  another unattended, waits for a target to rise, survives a restart, pauses when runs fail and
  rests the telescope at dawn. Each panel becomes one of its items: a sky position (094) such as
  `M42 19' W 19' N` with its own share. The rule that chooses the next run does not change, so the
  panels that set first are imaged first.
- **What the plan lacks at d149fd0c.** Each item names one target, a sky position included
  (`crates/finder/src/imaging/plan.rs:98`); nothing makes a grid; the page would show nine separate
  rows; and starting an ended plan begins from zero (`crates/finder/src/imaging/plan.rs:854-871`),
  so a mosaic that needs a second night would image its first panels again.
- **Spacing without a camera angle.** On this kind of mount the frame turns on the sky through the
  night, so panels taken hours apart sit at different angles. A grid spaced for a frame that lies
  square leaves gaps. This spec spaces the panels so that they meet at any angle: every point of the
  field is within half the frame's shorter side of some panel's centre, less the 1.5′ a run may
  centre off by. For a 45.1′ × 30.1′ frame that is 19′ each way.
- **How much light a point gets.** Panels 19′ apart overlap, so most of the field is on several
  panels, but the outer half step is mostly on one. Calculated over the field each layout covers:

  | Layout | Panels on a point, on average | Part of the field on one panel only |
  |---|---|---|
  | 2 × 2 | 2.2 | 22% |
  | 3 × 3 | 2.7 | 12% |
  | 4 × 3 | 2.8 | 10% |
  | 5 × 3 | 2.9 | 8% |

  So choose the minutes for a panel by the depth wanted at the edges, or add a ring of panels and
  crop. A barely overlapping grid needs fewer and longer panels, for about the same hours.
- **The promise of no gaps holds for panels centred within the run's tolerance**, 1.5′ here. A run
  that cannot do better still stacks up to a quarter of the shorter side away, about 7.5′, with a
  warning (`crates/finder/src/imaging/run/console.rs:40`). Panels that far off can leave small gaps.

  | Layout | Covers without gaps | Panels | Night at 20 min a panel, 4 min to set up each |
  |---|---|---|---|
  | 2 × 2 | 38′ × 38′ | 4 | 1.6 h |
  | 3 × 3 | 57′ × 57′ | 9 | 3.6 h |
  | 4 × 3 | 76′ × 57′ | 12 | 4.8 h |
  | 5 × 3 | 95′ × 57′ | 15 | 6 h |

## Owner decisions

Seven, each answered (a) by the owner on 2026-12-22, as recommended. The trio is written for them.

1. **D1: how panels are spaced.** (a) **Meet at any frame angle**, 19′ apart with today's camera
   and telescope: no angle to give, no gaps between well centred panels, can be registered by day,
   and works on any mount. It takes about 2.4 times as many panels as a 20% overlap would, each
   shorter, for about the same hours, and the edges get less light than the middle. (b) Barely overlapping panels, 25′ to 38′ apart at a fixed angle: fewer
   panels, but each night must keep to one window of the sky and a panel taken at another angle
   leaves a gap. **Recommendation: (a).**
2. **D2: where it is registered.** (a) **In the imaging plan's Add form**, beside a single target.
   (b) A page of its own. **Recommendation: (a)**: a mosaic is imaged by the plan and can share the
   night with other targets.
3. **D3: panels with little in them.** (a) **Tap a panel for half the time, or to leave it out.**
   (b) Every panel the same. **Recommendation: (a).** A half panel is up to 1.4 times as grainy,
   less where neighbours overlap it. Leaving out a panel at the edge crops the picture there; one in
   the middle leaves a hole, which the form does not prevent.
4. **D4: more than one night.** (a) **Carry on** starts an ended plan again with what each target
   has already stacked, for every kind of target. (b) A mosaic must fit one night.
   **Recommendation: (a).** Changing the list still starts the count again.
5. **D5: how many panels.** (a) **The plan's limit of 20 items stays**, counting the panels kept, so
   5 × 4 is the largest full grid. (b) Raise it. **Recommendation: (a)** until one mosaic has been made.
6. **D6: the focus check.** (a) **Every panel's run keeps its focus check**, as every run does. It
   costs a minute or so each and catches focus moving through the night. A good check goes straight
   on. A poor one alerts at once (`Focus needs you on <name>: going on anyway in 5 minutes.`), on the
   Image page and in MCP's `get_imaging_plan`, and goes on after 5 minutes if nobody answers, so a
   bad night costs up to 5 minutes a panel. That is how the plan treats every run today (077 FR-025),
   and this spec does not change it. (b) Check only at the first panel. **Recommendation: (a).**
   **Answered (a)**, with the alert sent to a phone through ntfy by spec 078, which covers every
   alert the plan records (077 § Clarifications). 078 is not drafted: it waits for the one-night ntfy
   trial. Until it lands the alert is on the Image page and in MCP only.
7. **D7: joining the panels.** (a) **By hand in Siril now**, and by the console in a later spec
   after 080 has landed. (b) Wait and build both together. **Recommendation: (a)**: whether Siril
   takes the console's stacks as they are is untested, and the first mosaic will show it.

## Owner approvals

None is needed: no landed test, golden or fixture changes. `mosaics` and `panel` appear in
the plan's answer only with a mosaic; `saved_runs` and `cut_runs` also appear on a plan with none,
once a run has saved a stack or been cut off.

## User Scenarios & Testing *(mandatory)*

Shared by the stories:

- **Gate command**: `cargo nextest run --workspace --all-targets --all-features --locked`.
- **Oracles.** Panel names and counts are written out by hand from the layout; the runs a plan asks
  for are read from the scripted parts' recorded calls (`crates/finder/src/imaging/plan/script.rs`);
  page words, request bodies and views are literals.
- **Panels are numbered** from 1 along each row, the top row first, as the sky is drawn with north
  up and east to the left: panel 1 is the north-east corner.

### User Story 1 - The imaging plan takes a mosaic and images its panels (Priority: P1)

As the observer, I give the imaging plan one item that says M42 as a 3 × 3 mosaic, and it images
nine panels one after another.

**Why this priority**: it is the mosaic run; over the plan's route it is usable by itself.
**Independent Test**: `crates/finder/tests/console/imaging_plan_mosaic.rs`, new.

**Acceptance Scenarios**:

1. **Given** the plan's request check, **When** it reads the item
   `{"target":"M42","mosaic":{"columns":3,"rows":3,"step_arcmin":19},"duration_s":1200,"keep_subs":false}`,
   **Then** it answers nine items, in this order: `M42 19' E 19' N`, `M42 19' N`,
   `M42 19' W 19' N`, `M42 19' E`, `M42`, `M42 19' W`, `M42 19' E 19' S`, `M42 19' S` and
   `M42 19' W 19' S`, each with a share of 1200 seconds and not keeping its subs.
2. **Given** the plan's request check, **When** it reads `NGC 7000` as a mosaic of 2 columns, 1 row
   and a step of 19′ with a share of 101 subs and panel 2 half, and then `M42` as 3 columns, 3 rows and a
   step of 19′ with 1200 seconds, panel 1 half and panels 7 and 9 left out, **Then** the first
   answers `NGC 7000 9.5' E` with 101 subs and `NGC 7000 9.5' W` with 51 subs; and the second
   answers seven items, the first `M42 19' E 19' N` with 600 seconds, the others with 1200, and none
   named `M42 19' E 19' S` or `M42 19' W 19' S`.
3. **Given** the plan's request check, **When** it reads an item whose `mosaic` is wrong, **Then**
   it is refused with the words given: 1 column and 1 row, or 0 columns, or 2.5 rows, with
   `a mosaic takes columns and rows from 1 to 20, and at least 2 panels`; 5 columns and 5 rows with
   `items must be a list of at most 20 targets, a mosaic's panels counted`, while the same grid with five panels left out is taken; `until_set` with
   `a mosaic's panels take duration_s or subs`; `Saturn` or `05h33m -05d` as the target with
   `a mosaic's target must be a catalog object`; a panel number 10 of 9, or one both half and left
   out, with `half and leave_out take panel numbers of the mosaic, each once`; every panel left out
   with `a mosaic must keep at least one panel`; half of 500 seconds with
   `half a panel's duration_s must be at least 300`; a step of 0, 19.5 or 61 with
   `step_arcmin must be a whole number from 1 to 60`; and an unknown key `angle` with `unknown key angle`.
4. **Given** the step rule, **When** it is given a frame whose shorter side is 30.1′, 40.1′, 64′
   or 180′, **Then** it answers 19′, 25′, 40′ and 60′.
5. **Given** a console whose imaging camera has no measured scale yet, **When** a client puts a
   mosaic of M42 with no `step_arcmin` to `/api/imaging/plan`, **Then** the answer is 400 with
   `the imaging frame's size is not known yet: solve one imaging frame, or give step_arcmin`, and no
   plan is set. **Given** a console whose measured scale makes the imaging frame 45.1′ by 30.1′,
   **When** a client puts that same request, **Then** it answers 200 and the view's mosaic has
   `step_arcmin` 19; and it answers the same after that console is started again on the same folder
   with no imaging camera connected.
6. **Given** a plan of `M45` for 3600 seconds and then `M42` as a mosaic of 3 columns and 1 row, a
   step of 19′, 1200 seconds and panel 1 left out, **When** its view is read, **Then** `items` has
   three items; the second and third have `panel` with `mosaic` 0, `number` 2 and 3; the first has
   no `panel`; and `mosaics` has one entry with `name` `M42`, `columns` 3, `rows` 1, `step_arcmin`
   19, `covers_arcmin` `[57, 19]`, `panels` `[null, 1, 2]`, and a `request` that, put back as an
   item, answers the same two panels. A plan with no mosaic has neither key in its view.
7. **Given** a plan of `M42` as a mosaic of 2 columns and 1 row, a step of 19′ and 600 seconds, on
   scripted parts whose runs each end after their share with a saved stack, **When** it is started
   and left alone, **Then** the parts are asked to start `M42 9.5' E` for 600 seconds, then
   `M42 9.5' W` for 600 seconds, and nothing else; both items are done; and the plan ends `done` and
   rests the telescope.
8. **Given** a plan of `M42` as a mosaic of 2 columns and 1 row, a step of 19′ and
   600 seconds a panel, kept in a file, with the first panel done, **When** the console restarts after
   200 seconds of stacking in the second panel's run, **Then** the restored plan has the same `mosaics`
   entry, the first panel done, and it starts `M42 9.5' W` for 400 to 460 seconds, the file having
   been written at least once a minute.

### User Story 2 - An ended plan carries on another night (Priority: P1)

As the observer whose mosaic needs two nights, I start the plan again and it images only what is
left.

**Why this priority**: without it a mosaic larger than a night is never finished. **Independent
Test**: `crates/finder/tests/console/imaging_plan_carry_on.rs`, new.

**Acceptance Scenarios**:

1. **Given** a plan of two targets of 3600 seconds each, `M42` with 3600 seconds stacked and `M45`
   with 1200, that ended when it was stopped, **When** it is started with `{"carry_on":true}`,
   **Then** the view shows it running with 3600 and 1200 seconds stacked, no ending and no alerts,
   and the parts are asked to start `M45` for 2400 seconds and never `M42`.
2. **Given** an ended plan of two targets of 3600 seconds each, `M42` with 3600 seconds stacked and
   `M45` with 1200, **When** it is started with `{}`, **Then** both targets have 0
   seconds stacked and the parts are asked to start `M42` for 3600 seconds, as today.
3. **Given** an ended plan of two targets of 3600 seconds each, `M42` with 3600 seconds stacked and
   `M45` with 1200, kept in a file, **When** the console restarts and the plan is then
   started with `{"carry_on":true}`, **Then** the parts are asked to start `M45` for 2400 seconds.
4. **Given** a plan that has never been started, and an ended plan whose every target is done,
   **When** each is started with `{"carry_on":true}`, **Then** the first is refused with 409 and
   `there is no ended imaging plan to carry on`, the second with 409 and
   `every target has had its share: plan the list again`, and nothing moves. A body with
   `"carry_on":"yes"` is refused with 400 and `carry_on must be true or false`.
5. **Given** a plan whose first target had a failed run and then two runs that saved a stack, with
   the run ids `run-1`, `run-2` and `run-3`, **When** the plan is ended and its view read, **Then** that
   item has `saved_runs` `["run-2","run-3"]`; after `{"carry_on":true}` it still has them, with `failures` 0; and an
   item with no saved run has no `saved_runs`.
6. **Given** a plan that had two failed runs in a row and ended `failing`, with a target not done,
   **When** it is carried on, **Then** its first new run starts at once, with no pause left over.
7. **Given** a plan of M42 for 1200 seconds whose run `run-1` had stacked 1000 seconds when the
   console was switched off, **When** the console starts again from the plan's file, **Then** the item
   counts the seconds stacked, as today, and has `cut_runs` `["run-1"]` and no `saved_runs`; and an
   item whose runs all ended has no `cut_runs`.

### User Story 3 - MCP and the documents say how to run a mosaic (Priority: P2)

As someone driving the console through an MCP client, I can set, start, watch and carry on a mosaic
from what the tools and the README say.

**Why this priority**: an agent running the night needs the words. **Independent Test**:
`crates/finder/tests/mcp/imaging_plan_mosaic.rs`, new.

**Acceptance Scenarios**:

1. **Given** a console over MCP, **When** a client calls `set_imaging_plan` with `M42` as a mosaic
   of 2 columns and 1 row, a step of 19′ and 1200 seconds, **Then** the answer's plan has two items
   named `M42 9.5' E` and `M42 9.5' W` and one entry in `mosaics`, and `get_imaging_plan` answers
   the same items and mosaics.
2. **Given** the list of MCP tools, **When** a client reads it, **Then** the description of
   `set_imaging_plan` contains `mosaic makes an item a grid of panels around a catalog object`, its
   schema describes `columns`, `rows`, `step_arcmin`, `half` and `leave_out`, and the description of
   `start_imaging_plan` contains
   `carry_on true starts an ended plan again with what each target has already stacked`.
3. **Given** an ended plan with a target not done, **When** a client calls `start_imaging_plan` with
   `{"carry_on":true,"anyway":true}`, **Then** the plan is running and that target's stacked time is
   what it was. **Given** a session of the kind imaging whose `line_up` step is not done, and an
   ended plan whose every target is done, **When**
   a client calls it with `{"carry_on":true}`, **Then** it is refused with
   `every target has had its share: plan the list again`, not with a setup warning.
4. **Given** the README, **When** it is read, **Then** its section `## An imaging plan` contains
   `A mosaic is one item that becomes a grid of panels`,
   `spaced so that they meet whatever angle the frame is at`, `numbered from the north-east corner`,
   `"carry_on":true`, `Changing the list starts the count again`,
   `A panel that could not be centred can leave a gap` and `The console does not join the panels`.
5. **Given** the glossary, **When** it is read, **Then** it has the entries `**Mosaic**:`, beginning
   `A picture larger than one imaging frame, made of panels.`, and `**Panel**:`, beginning
   `One imaging frame's place in a mosaic`, both after `**Imaging plan**:` and before `**Rest**:`;
   and the Crop entry says `Bayer mosaic` for the sensor's colour pattern.

### User Story 4 - The page registers a mosaic (Priority: P1)

As the observer with a phone, I add a mosaic to the imaging plan and see its shape and how much sky
it covers.

**Why this priority**: it is where the owner registers a mosaic run. **Independent Test**:
`crates/finder/web/src/components/MosaicAdd.test.tsx` and `crates/finder/web/e2e/image-mosaic.spec.ts`,
both new.

**Acceptance Scenarios**:

1. **Given** the imaging plan's Add form, **When** it opens, **Then** it has a group `Frames` with
   the buttons `One frame`, pressed, and `Mosaic`, not pressed, and no columns or rows; and **When**
   `Mosaic` is pressed, **Then** it has the number fields `Columns` and `Rows`, both 2, a group
   `Panels` of four buttons, and no `Until it sets`; and if `Until it sets` was chosen, `Time` is now.
2. **Given** that form with 3 columns and 3 rows, **When** the observer presses the third panel
   button once and the seventh twice, **Then** the third is named `Panel 3: half the share`, the
   seventh `Panel 7: left out`, the others `Panel 1: full share` and so on; and pressing the seventh
   again names it `Panel 7: full share`.
3. **Given** that form with the target `M42`, 3 columns, 3 rows, panel 3 half, panel 7 left out, 20
   minutes and `Keep every sub` cleared, **When** *Add target* is pressed on an empty plan, **Then**
   one request is sent with the body
   `{"items":[{"target":"M42","mosaic":{"columns":3,"rows":3,"half":[3],"leave_out":[7]},"duration_s":1200,"keep_subs":false}]}`.
4. **Given** a ready plan that holds `M45` and an M42 mosaic of 3 columns and 3 rows that covers 57′
   by 57′ with 8 panels of 20 minutes, **When** the page shows it, **Then** the table Targets has two
   rows, the second reading `M42 mosaic, 3 × 3`, `8 panels cover 57′ × 57′` and `20 min a panel`;
   the closed row reads `2 targets · ready`; and removing `M45` sends a list of one item, the
   mosaic's own `request`.
5. **Given** the form filled in for a 2 by 1 mosaic of M42, **When** *Add target* is pressed and the
   console refuses it with 400 and
   `the imaging frame's size is not known yet: solve one imaging frame, or give step_arcmin`,
   **Then** the page shows `Take and solve one imaging frame first: the panels are spaced by its size.`
   and the form keeps what was typed.
6. **Given** the simulated console with an imaging frame solved, no plan and a page of 390 by 844,
   **When** the observer adds M42 as a 2 by 1 mosaic of 20 minutes, **Then** the table Targets shows
   `M42 mosaic, 2 × 1`, `GET /api/imaging/plan` has two items, and the page is no wider than 390
   pixels.
7. **Given** an ended plan that holds an M42 mosaic of 3 columns and 3 rows, **When** *Plan this list
   again* is pressed, **Then** one request is sent whose `items` has one item, the mosaic's own
   `request`, and not nine.

### User Story 5 - The page shows a mosaic's progress and carries it on (Priority: P1)

As the observer indoors with a phone, I see which panel is being imaged, which are done, and how far
the mosaic has got.

**Why this priority**: the owner asks how to monitor it. **Independent Test**:
`crates/finder/web/src/components/MosaicProgress.test.tsx` and
`crates/finder/web/e2e/image-mosaic-run.spec.ts`, both new.

**Acceptance Scenarios**:

1. **Given** a running plan of a 3 by 3 M42 mosaic of 20 minutes a panel, panel 7 left out, panels 3
   and 6 done, and panel 9 being imaged with 12 minutes stacked, **When** the page shows it, **Then**
   its state line begins `Imaging M42, panel 9 of 3 × 3.`; the table Progress has one row for the
   mosaic, reading `M42 mosaic, 3 × 3`, `2 of 8 panels done` and `imaging now`; and under it a list
   `Panels of M42` has nine entries in three rows, the ninth marked as current with
   `9: imaging now, 12 of 20 min`, the third `3: done`, the seventh `7: left out` and the first
   `1: waiting`.
2. **Given** a running plan of a 3 by 3 M42 mosaic whose panel 1 is waiting with one failed run and
   whose panel 2 is waiting with one failed run and two ids in `cut_runs`, **When** the page shows it,
   **Then** the first entry reads `1: waiting, 1 failed run` and the second
   `2: waiting, 1 failed run, 2 runs cut off`.
3. **Given** a ready plan of a 3 by 3 M42 mosaic whose night is expected to finish six panels, cut a
   seventh short at dawn and not reach two, with M45 imaged between the third and the fourth, **When**
   the page shows the night ahead, **Then** M45 has its own line and the runs of the mosaic are one line,
   `M42 mosaic · 6 of 9 panels`, with its first run's start and its last run's end, and one sentence
   `M42 mosaic: 3 panels are left for another night.` stands in place of a line for each panel.
   With one panel left it reads `M42 mosaic: 1 panel is left for another night.`, and with none it is
   absent.
4. **Given** an ended plan with a target not done, **When** the page shows it, **Then** it has the
   buttons `Carry on`, first, and `Plan this list again`, and the words
   `Carry on keeps what is stacked. Planning the list again, or changing it, starts the count again; saved stacks stay.`;
   and pressing `Carry on` sends one `POST /api/imaging/plan/start` with `{"carry_on":true}`.
5. **Given** an ended plan whose every target is done, **When** the page shows it, **Then** it has no
   `Carry on` button.
6. **Given** an ended plan with a target not done and a setup checklist whose `line_up` step is not
   done, **When** `Carry on` is pressed, **Then** nothing is sent and the page asks as it does for
   *Start imaging plan*; and **When** `Start anyway` is pressed, **Then** one request is sent, with
   `{"carry_on":true}`.
7. **Given** a page of 390 by 844 shown a running plan of a 3 by 3 M42 mosaic, one panel left out, **When**
   full-page screenshots are taken by day and in night mode, **Then** the page is no wider than 390
   pixels, the day one has more than 10,000 pixels with some green or blue, or red above 226, and the
   night one has none.
8. **Given** an ended plan whose mosaic's panel 2 is done with one id in `cut_runs`, **When** the page
   shows it, **Then** that panel reads `2: done, 1 run cut off`, and one sentence says
   `A run that was cut off keeps its subs but may have no stack: look in its folder, and stack the subs outside the console if there is none.`

### Edge Cases

- **A panel near the end of the night** starts only when it can stack for 5 minutes, as any target.
  A panel cut short by dawn keeps what it stacked and finishes when the plan is carried on; it then
  has two saved stacks, both in the item's `saved_runs`.
- **The console restarts during a panel's run.** Its time counts, as for any target today, because
  its subs are on the disk, but its stack may not have been saved. The plan names such a run in `cut_runs` and the
  page says so, or a panel would read done with a stack missing and nobody told.
- **A panel whose run fails** waits behind the other panels and is tried again. Two failures in a
  row pause the plan as they do today, whichever panels they were.
- **Several nights and other targets.** Put every target of the campaign on one list and carry it
  on. Changing the list starts the count again, though every saved stack stays on disk.
- **Clouds through a panel** use up its time without stacking much when its share is a time, as for
  any target. A share in subs waits for the subs.
- **The camera or telescope changes between nights.** The step is kept with the mosaic, so the grid
  stays where it was.
- **A panel that is the target itself** (the middle of an odd grid) is named by the object alone.
- **A grid near the pole or the zenith** follows 094's offsets, which are true distances. Track's
  own pause near the zenith applies to each panel as to any target.
- **Putting an older console back.** One without 094 keeps the plan's file but knows no panel's
  target. End or clear the plan first.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: An imaging plan item MAY carry `mosaic`: `columns` and `rows`, whole numbers from 1 to
  20 with at least 2 panels between them; optional `step_arcmin`, a whole number from 1 to 60; and optional `half`
  and `leave_out`, lists of panel numbers, each number once across both. Its `target` SHALL be a
  catalog object, and its share `duration_s` or `subs`, for each panel. A wrong one SHALL be refused
  with the words of US1-S3, and the plan's limit of 20 items SHALL count the panels kept (D5).
- **FR-002**: Each panel kept SHALL become one plan item, in number order, whose target is 094's
  offset from the object: columns run east to west and rows north to south, `step_arcmin` apart,
  centred on the object, the middle of an odd grid being the object itself. A half panel's share is
  half the item's, a count of subs rounded up, and half of a time at least 300 seconds. Every other
  rule of the plan SHALL apply to a panel as to any item.
- **FR-003**: Without `step_arcmin` the step SHALL be the whole number of arcminutes at or below
  (the imaging frame's shorter side less twice the run's centring tolerance) divided by √2, where the
  tolerance is 1/20 of that side and at least 90″. The step SHALL be at least 1 and at most 60.
  The frame's size is the sensor's times the measured scale, or, with no camera connected, the sensor
  and scale last kept on disk. When neither is known the request SHALL be refused as US1-S5 says. The step used
  SHALL be kept with the mosaic.
- **FR-004**: The plan's view SHALL give, when it holds a mosaic, `panel` (`mosaic`, the entry's
  index, and `number`) on each of its items, and `mosaics`, an entry for each with `name`,
  `columns`, `rows`, `step_arcmin`, `covers_arcmin` (columns and rows times the step), `panels` (the
  item index of each number in turn, null for one left out) and `request` (the item that makes the
  same mosaic, its step included). The plan's file SHALL keep what these need, and a file without
  them SHALL be read as today.
- **FR-005**: `POST /api/imaging/plan/start` SHALL take optional `carry_on`. With true it SHALL start
  an ended plan keeping each item's stacked time, stacked subs, run count, saved runs and cut runs, with its
  failures, turns, alerts, pause and spans begun anew and the rest choice as a start of an ended plan
  sets it. It SHALL be refused, changing nothing, in this order: today's words for no plan set, then for a
  plan under way, then US2-S4's for a plan that has not ended and for one all done, then today's
  others. MCP SHALL give these before any setup warning. Without it, or with
  false, the start SHALL be today's. Amended 2026-12-24 (owner): a plan carried on SHALL put back the
  camera settings its file holds (077 FR-034) before its first run, as 077 FR-035 does after a
  restart, but for what was changed through the console since the plan ended.
- **FR-006**: Each item SHALL keep and show `saved_runs`, the ids of its runs that ended with a saved
  stack, in order, and `cut_runs`, the ids of those counted with no ending seen, which are the run a
  restart interrupted and one that never reported its end; each left out while empty and emptied by a
  start from zero.
- **FR-007**: MCP's `set_imaging_plan` SHALL take `mosaic` as the route does and
  `start_imaging_plan` SHALL take `carry_on`; no tool is added. Their descriptions, the README, the
  glossary, `PRODUCT.md` and the console tour SHALL say what US3 gives, and that joining panels is
  done outside the console.
- **FR-008**: The page's Add form SHALL offer `Mosaic` beside `One frame`, with columns, rows and a
  map of panels, a press on which goes from full to half to left out and round again; changing the
  columns or rows SHALL make every panel full. It sends no step, and says US4-S5's words when the
  frame's size is not known. The list SHALL show a mosaic as one target,
  and *Remove* and *Plan this list again* SHALL send it back as its one `request`.
- **FR-009**: The page SHALL show a mosaic in a plan under way or ended as one row and a map of its
  panels, each with its number and state (left out, waiting, imaging now, done) and, for one begun
  and not done, its stacked time or subs, in words as well as by its look, and any run cut off. The night
  ahead SHALL sum a mosaic's runs in one line: the panels expected to finish out of those kept, every
  other one being left for another night.
- **FR-010**: The page SHALL offer `Carry on` on an ended plan with an item not done, asking about
  setup steps as *Start imaging plan* does.

### Key Entities

- **Mosaic**: a picture larger than one imaging frame, made of panels around a catalog object; in
  the plan, one request that becomes a group of items.
- **Panel**: one place of a mosaic, numbered from the north-east corner; a plan item, imaged by its
  own runs, each with its own saved stack.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The observer registers a 3 × 3 mosaic of M42 on a phone in under a minute, starts it
  with one press, and needs no other press until the telescope rests.
- **SC-002**: A mosaic that needs two nights ends with every panel having had its share once.
- **SC-003**: When every panel was centred within the run's tolerance, the panels' saved stacks, placed by their own solved positions, leave no gap in the
  field the page said they cover.

## Assumptions

- 094's offsets stay as landed: canonical text to 0.1′, up to 600′.
- The centring tolerance is the run's own (`crates/finder/src/imaging/run/console.rs:31-34`).
- The depth figures under Clarifications are calculations with random frame angles and 1.5′ of
  centring error each way, not measurements.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/imaging/plan.rs::ItemView, crates/finder/src/imaging/plan/store.rs]}
  implements: [FR-005, FR-006]
US3:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/finder/src/imaging/plan.rs::Plan]}
  implements: [FR-007]
US4:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/imaging/plan.rs::PlanView]}
  implements: [FR-008]
US5:
  depends_on: []
  depends_on_merged: [US2, US4]
  consumes: {US2: [crates/finder/src/imaging/plan.rs::Plan], US4: [crates/finder/web/src/api.ts::PlanView, crates/finder/web/src/planWords.tsx]}
  implements: [FR-009, FR-010]
```

Five stories, width 2, longest chain 3. US2 and US4 build side by side after US1, one in Rust and
one on the page; then US3 and US5. After US1 and US2 a mosaic can be run over MCP. Between US4 and
US5 a running mosaic shows as separate rows, one a panel, which is plain but true.
