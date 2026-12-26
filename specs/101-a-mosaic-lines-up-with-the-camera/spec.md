---
state: draft
depends_on_landed: ["032-imaging-solve-and-aim-point", "037-imaging-run", "053-second-sync-fits-base-tilt", "077-imaging-plan-runs-the-night", "092-imaging-plan-safety-and-endings", "094-a-sky-position-is-a-target", "095-an-imaging-plan-takes-a-mosaic", "096-a-push-and-four-night-faults", "098-a-mosaic-panel-for-stars-only"]
---
<!--
Drafted 2026-12-26 after the owner's "Yes, line them up" and "Write the spec", from the plan
docs/plans/2026-12-26-mosaic-lines-up-with-the-camera.md. Changed the same day, on the owner's word for more overlap and
more data. The code paths named here are as they stand at e6f49080.
The numbers in the scenarios come from a calculation of its own, not from the code. Nothing of this spec is built, and
nobody but its author has reviewed it yet. No story carries a `persona:` line. -->
# Feature Specification: A Mosaic Lines Up With the Camera

**Feature Branch**: `101-a-mosaic-lines-up-with-the-camera`

**Created**: 2026-12-26

**Status**: Draft

**Input**: The owner, on the first mosaic of M42: "it should be lined up. because its not lined up we have to
effectively crop a significant portion out." On the plan that answers it: "Yes, line them up." On how much the panels
overlap: "more overlap, more data, less fov is what i want. less overlap, more data leads gaps. i dont want that".

**The rule**, in two sentences. Each panel has a *cell*, its own piece of the grid.

1. **Laying.** The grid lies as the camera's frame will lie in the middle of the time its panels take in a night, and a
   cell is the largest rectangle that stays inside the frame, with 1.5′ to spare for centring, however the frame turns
   in that time.
2. **Photographing.** A panel is photographed only while its cell lies inside the frame.

What that means for somebody at the telescope:

| What happens | Today | Then |
|---|---|---|
| Two panels of M42, a few minutes each | a staircase: 44′ × 34′ clean, a third cropped off | 55′ × 44′ clean, about 4 % cropped |
| The whole of M42 | 9 panels | 6 panels |
| Two panels of an hour each around due south | 1230 square arcminutes clean | 1408 in one night, 1888 over two nights at the same hours |
| The list starts later than planned | nothing changes | the panels are laid for the later hours, by themselves |
| The camera was turned since the last photo | nothing changes | the first photo shows it, and the panels are laid anew |
| Some panels are left for another night | they go on at any hour | they go on at about the same hours, when the frame lies along them again. Other targets go meanwhile |
| The camera is turned in the middle of a mosaic | the panels no longer meet | the list says so and goes on with its other targets |
| A panel is left out | the others may cover it | it leaves a hole |

## Clarifications

### Session 2026-12-26 (the owner's answers, and what was settled while drafting)

- Q: Should mosaics follow the camera's frame, in place of the any-angle spacing of 095 D1 (a)? → A: "Yes, line them
  up."
- Q: How is the camera's angle known? → A: Every solved imaging photo tells how the camera is turned against the tube.
  That stays the same until somebody turns the camera. The mount's part of the code adds how the tube lies on the sky
  at a place and time. Nothing has to be typed.
- Q: What is "the middle"? → A: Midway between the least and the greatest angle the frame takes in that time. That is
  not always the middle hour, because the frame turns faster near due south.
- Q: And when the angle is not known? → A: The frame may then lie at any angle, 45° either way. The rule then gives
  squares that meet at any angle, which is today's layout. It is no special case.
- Q: And an equatorial mount? → A: Its frame does not turn. The cells are as large as they get and always fit. No
  code for one is written here, and none of the rule changes for it.
- Q: From when does a grid stay where it is? → A: From the first stacked photo of any of its panels. Until then it is
  laid again at each start. A list started from zero is laid anew, unless the list itself says where its grid lies.
- Q: Which panel is number 1? → A: The upper left of the camera's picture. Then along the row, and row by row, as one
  reads. The page and the chat say the same number.
- Q: What becomes of older lists, and of a typed `step_arcmin`? → A: They stay what they were: north up, the typed step
  both ways, panels at any hour.
- Q: Why does the second sentence leave out the 1.5′? → A: The forecast may be some 4° off then, and a panel still
  goes ahead. In the calculation frames 5° off left no gap wider than a few arcseconds.
- Q: Does the overlap go by how long the panels take? → A: Yes. The longer they take, the more the frame turns, the
  smaller the cell and the more the panels overlap. Two panels of M42 side by side overlap by about 4′ when the frame
  turns 2° in all, by 9.5′ for 20°, by 13′ for 33° and by 16′ for 40°.
- Q: Could the panels lie farther apart, for a larger picture? → A: It was calculated and drafted, and the owner does not
  want it: spots between the panels would get fewer photos, or none.
- Q: How many photographs does a target take? → A: As the page counts today, by cells. The outer panels reach past
  their cells, so a rim is covered too.

**What this spec changes, quoted.**

- 095 FR-001: `mosaic` takes "optional `step_arcmin`, a whole number from 1 to 60; and optional `half` and
  `leave_out`". Now also `nights` and `grid`.
- 095 FR-002: "columns run east to west and rows north to south, `step_arcmin` apart, centred on the object". Now along
  the grid's own two sides, with a step for each. For a typed step nothing changes.
- 095 FR-003: "Without `step_arcmin` the step SHALL be the whole number of arcminutes at or below (the imaging frame's
  shorter side less twice the run's centring tolerance) divided by √2 … The step SHALL be at least 1 and at most 60."
  Now the cell of FR-004, two steps to 0.1′, with no upper limit of 60′.
- 095 FR-004: each entry of `mosaics` has "`step_arcmin`, `covers_arcmin` (columns and rows times the step)" and
  "`request` (the item that makes the same mosaic, its step included)". Now `grid`, and `step_arcmin` only where it was
  typed; the request carries the grid once that is fixed.
- 095 FR-007: MCP and the documents say what US3 of 095 gives. Now what US4 here gives.
- 095 US4 (the old page's words "57′ × 57′" and its spacing) and 098's note on what a left out panel leaves describe
  the old spacing. The page of 2026-12-24 replaced the first, and US4 and US5 here replace both.
- 077's `until` value `set` in the expected night now means that the target's time is over: it sinks too low, or a
  mosaic's frame has turned out of its grid.

### Out of scope

- Joining the panels. That stays outside the console, for example in Siril.
- Any code for an equatorial mount, or for a camera rotator.
- A mosaic around a sky position, or one that somebody has framed by hand. The console makes neither today.
- Turning the grid by hand. A typed `grid` can say where it lies, but the page has no control for it.
- Three small faults found beside this one, each by itself: a list carried on puts the telescope away though "Leave it"
  was chosen, the page's picture flips during a focus check, and the time left counts up between photos.

## Owner decisions

1. **Panels lie along the camera's frame.** Decided: "Yes, line them up." What spoke against it then still holds: such
   a mosaic wants the same hours each night.
2. **When the frame has turned too far for a panel, the panel waits for the same hours on another night.** This follows
   from the owner's "i'd rather have a narrower total mosaic, with no gaps, than a wider one that has gaps in data": the
   other answer was to go on and accept a gap. The list takes its other targets meanwhile. With nothing else on it the
   list ends and the telescope is put away, as on any other list that is over.
3. **The page goes on sharing out all the time the night has**, and the picture gets smaller for it. Decided, against a
   limit of 20° of turn that was drafted here first: "yes, i know the picture would get smaller because of this, but i'd
   rather that with more data". Two panels of M42 side by side, taken around due south, give at least 39′ × 29′ in 2
   hours. The page shows the size, and shorter panels are a tap away.

## Owner approvals

Existing tests that change. Nothing else that is committed changes its meaning.

1. **US2**, `crates/finder/tests/console/imaging_plan_mosaic.rs:193`: the step from the frame's shorter side alone (19′,
   25′, 40′, 60′, 1′) becomes the table of cells of US2-S1.
2. **US2**, `crates/finder/tests/console/imaging_plan_mosaic.rs:253`: with the frame's size known and its angle not, the
   view says `grid` with 19.1′ both ways (lines 282 and 288) in place of `step_arcmin` 19. What stays: the refusals
   while the size is unknown, and that the size is known without a camera.
3. **US4**, `crates/finder/tests/mcp/imaging_plan_stars_only.rs:66`: the README words "A panel left out can leave a gap
   in the joined picture" become "A panel left out leaves a hole in the joined picture".
4. **US5**, `crates/finder/web/src/mosaic.test.ts:118`, `crates/finder/web/src/mosaic.test.ts:126` and
   `crates/finder/web/src/mosaic.test.ts:140`: the page's own copy of the step goes, and how many panels a target takes
   is counted from the console's cell. For the squares of an unknown angle the counts stay: 3 × 3 for M42 and M1, 2 × 3
   for M33, 2 × 1 for M8.
5. **US5**, the page says a panel's number in the grid, not which one in turn it is. The new numbers:
   `crates/finder/web/src/mosaic.test.ts:248` and lines 249 and 253, "panel 6 of 9"; line 434, "M42, panel 1 of 9";
   `crates/finder/web/src/guide.test.ts:1431` and line 1435, "M42, panel 2 of 3"; line 1448, "M42, panel 1 of 3";
   `crates/finder/web/src/several.test.ts:354`, "IC 1805, panel 2 of 2";
   `crates/finder/web/src/viewfinder.test.ts:408`, "On M42, panel 2 of 2";
   `crates/finder/web/src/test/cleanup.test.tsx:542`, "M42, panel 2 of 3, just finished";
   `crates/finder/web/src/test/photographs.test.tsx:254` and lines 256, 257 and 266, panel 3 of 3; line 304, panel 3
   of 3 and then panel 2 of 3; `crates/finder/web/src/test/mosaic.test.tsx:583`, "panel 4 of 4"; line 687, "panel 8 of
   9"; line 1128, "panel 2 of 9".
6. **US5**, `crates/finder/web/src/test/mosaic.test.tsx`: its pretend console answers the new question of US4 and says
   `grid` in its view, and what opens a mosaic waits for that answer (lines 46 to 147). The captions of lines 155 and
   172 say "at least 57′ × 57′ clean", line 171 says "One left out leaves a hole.", and what the page asks for (line
   291) has no `step_arcmin` any more. In `crates/finder/web/e2e/lists.spec.ts:34` the caption goes on with ", at
   least".

That is 2 tests of the console, 1 of the chat's words and, on the page, 20 tests and one pretend console. The rest of
the mosaic tests type a step of 19′ and stay as they are: they prove that older lists are what they were.

## User Scenarios & Testing *(mandatory)*

**The plan rig** of US2 to US4 is the imaging plan over its scripted parts
(`crates/finder/src/imaging/plan/script.rs`), with a virtual clock at T and the night's end at T + 30,000 s. Its imaging
frame is 45.1′ × 30.0′, the long side across. The frame's up lies 45° + 10° × h east of north, h hours after T, for
every target, and every target is high enough at every time, also after the night's end, unless a scenario says
otherwise. *The M42 pair* is
`{"target":"M42","mosaic":{"columns":2,"rows":1},"duration_s":600}`. Times are met to 3 s, angles to 0.1° and
arcminutes to 0.1′, unless a scenario says otherwise.

### User Story 1 - The console knows how the camera's frame lies (Priority: P1)

After any solved imaging photo the console can say how the camera's frame will lie on the sky, for any place and time.

**Why this priority**: everything else stands on it. It changes nothing by itself.

**Independent Test**: `crates/finder/tests/console/frame_angle.rs` (new) and unit tests beside the new code.

**Acceptance Scenarios**:

1. **Given** a site at 40° north and a mount whose base is level, **When** the console is asked which way the tube's up
   lies on the sky, in degrees east of north, **Then** it answers 0° for a place due south and 45° high, 306.0° for one
   due east and 30° high, and 54.0° for one due west and 30° high, each to 0.3°.
2. **Given** the same site and a pointing model whose fitted base leans 4° toward the east, **When** it is asked for the
   place due south and 45° high, **Then** the answer is 5.65° larger than with a level base, to 0.05°; and with a base
   that leans 4° toward the south it is the same as with a level base, to 0.05°.
3. **Given** a console with a site over the simulator, whose mount's base is level and whose imaging camera is turned
   17° against the tube, **When** a saved frame is solved at the altitude 50° and azimuth 120°, and another at 60° and
   200°, **Then** after each of them `GET /api/imaging` gives `relation.turn_deg` as 17.0 to 0.3°, though the two
   solves' `up_east_of_north_deg` differ by more than 20°.
4. **Given** the console of scenario 3 after its solves, **When** a new console is made on the same folder, **Then** it
   gives the same `relation.turn_deg` before any solve.
5. **Given** a `relation.json` written before this story, with a scale and no turn, **When** a console is made on it,
   **Then** `relation.scale` is as it was and `relation` has no `turn_deg`.
6. **Given** the console of scenario 3 after its solves, **When** its camera is turned to 47° and one more frame is
   solved, **Then** `relation.turn_deg` is 47.0 to 0.3°.
7. **Given** a console with no site over the same simulator, **When** a frame is solved, **Then** `relation.scale` is
   given and `relation` has no `turn_deg`.
8. **Given** the console of scenario 3 after its solves, **When** its imaging scale is forgotten, **Then** the turn is
   forgotten with it: `relation` has neither `scale` nor `turn_deg`, also in a new console on the same folder.

---

### User Story 2 - The grid lies along the frame (Priority: P1)

A mosaic set without a step is laid along the camera's frame, for the hours at which its panels will be photographed.

**Why this priority**: this is the fix. With it alone, the first M42 pair would have been cropped by 4 % and not by 32
%.

**Independent Test**: `crates/finder/tests/console/imaging_plan_grid.rs` (new), beside
`crates/finder/tests/console/imaging_plan_mosaic.rs`.

**Acceptance Scenarios**:

1. **Given** a frame of 45.1′ × 30.0′, **When** its cell is worked out for a turn of 0°, 2°, 5°, 10°, 15°, 20°, 30° and
   45° either way, **Then** the cells are 42.1 × 27.0, 41.2 × 25.5, 40.1 × 23.5, 39.1 × 20.5, 38.8 × 17.5, 39.4 × 14.3,
   27.0 × 15.5 and 19.0 × 19.0 arcminutes; for a turn of 80° the cell is that of 45°; for a frame of 30.0′ × 45.1′, the
   long side down, a turn of 10° gives 20.5 × 39.1; for one of 180′ × 120′ a turn of 0° gives 168.0 × 108.0; and for one
   of 3′ × 2′ a turn of 45° gives 1.0 × 1.0.
2. **Given** frames of 45.1′ × 30.0′, 30.0′ × 45.1′ and 180′ × 120′, **When** the cell for each whole degree from 0° to
   45° is turned in the frame by every whole degree up to that turn, to either side, **Then** all four of its corners
   lie inside the frame with its sides made shorter by twice the centring tolerance, to 0.01′. The corners are worked
   out in the test.
3. **Given** the plan rig, **When** the M42 pair is set at T, **Then** the view's `mosaics[0].grid` is `angle_deg`
   47.3, `step_arcmin` [41.1, 25.3], `fixed` false and `turn_deg` 4.7; `covers_arcmin` is [82.2, 25.3]; there is no
   `step_arcmin` beside them; the two items are `M42 13.9' E 15.1' S`, number 1, and `M42 13.9' W 15.1' N`, number 2;
   and `request` has neither `step_arcmin` nor `grid`.
4. **Given** the plan rig, **When** a mosaic of 2 × 2 is set with `"grid":{"angle_deg":30,"step_arcmin":[40,24]}`,
   **Then** its panels 1 to 4 are `M42 23.3' E 0.4' N`, `M42 11.3' W 20.4' N`, `M42 11.3' E 20.4' S` and
   `M42 23.3' W 0.4' S`, `grid` has `fixed` true and no `turn_deg`, and `request` carries the same `grid`; and of a
   3 × 3 set with the same grid the panel 5 is `M42`.
5. **Given** the plan rig, **When** the M42 pair is set with 3600 s a panel, **Then** its grid has the angle 55.7°, a
   `turn_deg` of 21.3 and the steps [39.0, 20.1]; and **When** the same is set with `nights` 2, **Then** they are 50.3°,
   10.7 and [40.1, 23.3], `request` carries `nights` 2, and the view's `expected` has one run of the mosaic, that of
   panel 1.
6. **Given** the plan rig with M81 for 3000 s first on the list, and M81 up only until T + 4000 s, **When** the M42 pair
   is set after it, **Then** the pair's grid has the angle 56.3°: that of the time from T + 3240 s on, when its panels
   are expected.
7. **Given** the plan rig whose parts know the frame's size and not its angle, **When** the M42 pair is set, **Then**
   the grid has the angle 0°, the steps [19.0, 19.0] and no `turn_deg`, and the items are `M42 9.5' E` and `M42 9.5'
   W`. The same holds with the angle known, for a target that is not high enough at any time before the night's end.
8. **Given** the plan rig, **When** a mosaic has `nights` 0, 1.5 or 21, **Then** it is refused with `nights must be a
   whole number from 1 to 20`; with a `grid` that is no object, lacks a key, has another one, an angle below 0 or of 360
   or more, or steps that are not two numbers from 1 to 600, with `grid takes angle_deg from 0 to below 360, and
   step_arcmin, two numbers from 1 to 600`; with both `grid` and `step_arcmin`, with `give grid or step_arcmin, not
   both`; and one of 20 × 1 panels with the steps [70, 20], or with neither and a frame of 180′ × 120′, with `a mosaic's
   panels must lie within 600′ of its object`. A refused list leaves the plan as it was.
9. **Given** the plan rig, **When** a mosaic of 3 × 1 is set with `step_arcmin` 19, **Then** its view has
   `step_arcmin` 19, `covers_arcmin` [57, 19] and `grid` with the angle 0, the steps [19, 19], `fixed` true and no
   `turn_deg`, its items are `M42 19' E`, `M42` and `M42 19' W`, and `request` carries `step_arcmin` 19 and no `grid`.
10. **Given** a plan file of the plan rig with the M42 pair of scenario 3, **When** a new console reads it an hour
    later, **Then** the view's `mosaics` and the items' targets are the same as before; and **Given** a plan file
    written before this story, with a step of 19′, **Then** it is read with the same items, their stacked time, and
    the view of scenario 9.
11. **Given** a console over the simulator whose `relation.json` has the scale 2.197 on 1236 × 822 pixels and no turn,
    **When** M42 is set as 3 × 3 without a step, **Then** `grid` has the angle 0 and the steps [19.1, 19.1]; and without
    any scale the request is refused with today's words, `the imaging frame's size is not known yet: solve one imaging
    frame, or give step_arcmin`.

---

### User Story 3 - A grid follows the camera, then its panels keep to it (Priority: P1)

A list may start late, the camera may have been turned, a mosaic may take two nights. The panels meet all the same.

**Why this priority**: without it US2 is right only when everything goes as planned.

**Independent Test**: `crates/finder/tests/motion/imaging_plan_grid.rs` (new), on the plan rig.

**Acceptance Scenarios**:

1. **Given** the plan rig with the M42 pair set at T, **When** the plan is started at T + 3600 s, **Then** its first
   run is started on `M42 11.1' E 17.3' S`, and the view's grid has the angle 57.3°. The same holds when the plan was
   started at T, was stopped before anything was stacked, and is carried on at T + 3600 s.
2. **Given** the same pair, started at T, whose first run stacks nothing and ends at T + 600 s, **When** the plan starts
   the next run, **Then** that one is on `M42 13.5' W 15.5' N`, panel 2 of a grid laid anew at the angle 49.0°.
3. **Given** the same pair, started at T with runs that stack from 300 s after their start, **When** the frame's up
   jumps by 30° at T + 60 s and stays so, as after the first solve with a turned camera, **Then** within 3 s the run
   is stopped, and the next one is started on `M42 4.4' E 20.1' S`, panel 1 of a grid at 77.5°; the item has 0
   `failures`, and the plan has no alert.
4. **Given** the plan rig whose parts do not know the angle at T and know it from T + 60 s on, **When** the same pair
   is started at T, **Then** its first run is on `M42 9.5' E`, and within 3 s of T + 60 s it is stopped and followed
   by one on `M42 13.9' E 15.2' S`.
5. **Given** the pair of scenario 3, **When** the frame's up jumps by 30° again 60 s after every start of a run,
   **Then** the first three runs are stopped and the grid is laid anew after each, and the fourth run is not stopped
   before its first stacked photo.
6. **Given** the same pair, started at T, **When** its first run has stacked a photo, **Then** within 3 s `grid.fixed`
   is true and `request` carries `grid`; **When** the plan is stopped, and is carried on at T + 1200 s, **Then** the
   two items' targets and the grid are the same as before.
7. **Given** that ended plan, **When** it is started from zero in place of carried on, **Then** `grid.fixed` is false
   and the grid is laid for the new time; and **Given** a list set with the `request` of scenario 6, **When** it is
   started, **Then** its targets are those of that request.
8. **Given** the plan rig, **When** the M42 pair is set with 3600 s a panel and `nights` 2 and is started at T, with a
   first run that stacks its 3600 s from 120 s after its start and a second that stacks from 120 s on until it is
   stopped, **Then** panel 2 is started when panel 1 has ended, and at T + 5561 s its run is stopped and saved, with
   more than 1600 s and less than 1800 s stacked; the plan then ends `done`, both items have 0 `failures`, and the
   view's `mosaics[0].window` is [T + 63,055, T + 70,361], to 5 s.
9. **Given** scenario 8, **Then** the plan has one alert of the kind `mosaic_waits`, and only one, with the words `The
   sky has turned the camera's frame out of the grid of M42. Carry the list on another night at about the same hours.`
10. **Given** the list of scenario 8 with M81 for 3600 s after the pair, **When** panel 2 is stopped, **Then** M81 is
    started next and gets all of its time.
11. **Given** the plan rig and an M42 pair with the `grid` of the angle 75° and the steps [40.1, 23.3], **When** the
    list is started at T, **Then** its state is `waiting`, `next.at` is T + 7147 s, `message` is `Waiting for the
    camera's frame to lie along the panels of M42.`, and the first run is started then, on panel 1. With parts that do
    not know the frame's angle the first run is started at T.
12. **Given** the plan rig whose frame's up stays at 45° all night, **When** M42 is set as 4 × 1 with 1200 s a panel and
    started, **Then** its grid has the angle 45.0°, a `turn_deg` of 0 and the steps [42.1, 27.0], the four panels are
    photographed one after another by number, 1 to 4, and the plan ends `done` with every item done and no
    `mosaic_waits`.
13. **Given** scenario 12, **When** the frame's up jumps by 30° in the middle of the second run and stays so, **Then**
    that run is stopped and saved within 3 s, no other panel is started, the plan has one alert of the kind
    `camera_turned` with the words `The camera has been turned since the panels of M42 were laid, and its frame no
    longer lies along them at any hour. Turn it back, or lay the mosaic anew.`, and the view's mosaic has no `window`.
14. **Given** the plan rig and the pair with `step_arcmin` 19 and 3600 s a panel, **When** the list is started at T,
    **Then** both panels get all of their time, however the frame turns, and the plan has neither of the two alerts.
15. **Given** the plan of scenario 6 with its first photo stacked, **When** the console is started anew in the middle of
    that run, **Then** the grid is still fixed and the panels' targets are the same.

---

### User Story 4 - The console says how a mosaic would lie, in every place where it speaks of one (Priority: P2)

A route answers how a mosaic would lie before anything is set, and the chat, the README and the other documents say what
a mosaic is now.

**Why this priority**: the page needs the route, and the chat plans mosaics by these words.

**Independent Test**: `crates/finder/tests/console/imaging_plan_mosaic_route.rs` and
`crates/finder/tests/mcp/imaging_plan_grid_words.rs` (both new).

**Acceptance Scenarios**:

1. **Given** the plan rig, **When** `GET /api/imaging/plan/mosaic` is asked with `target=M42&columns=2&rows=1`, `from`
   T and `until` T + 1680 s, **Then** it answers 200 with what was asked (`target` M42, `columns` 2, `rows` 1, `from`
   and `until`), `grid` with the angle 47.3, the steps [41.1, 25.3], `fixed` false and `turn_deg` 4.7, and
   `covers_arcmin` [82.2, 25.3].
2. **Given** the same without `until`, **Then** `until` is between T + 7140 s and T + 7200 s, the longest time in
   which the frame turns no more than 20°, and `turn_deg` is between 19.8 and 20.0; and with a frame's up that stays
   at 45°, `until` is the night's end.
3. **Given** M42 up only from T + 1000 s to T + 4600 s, **When** it is asked with `from` T and no `until`, **Then**
   `from` is T + 1000 s and `until` is T + 4600 s; and for a target that is not high enough before the night's end,
   `grid` has the angle 0, no `turn_deg`, and `until` is `from`.
4. **Given** a plan that is set, running or ended, or none, **When** the route is asked, **Then** `GET
   /api/imaging/plan` answers the same before and after, its times apart, and the parts are told nothing.
5. **Given** the plan rig, **When** the route is asked with 1 × 1 panels, a planet, no `from`, or an `until` that is
   not after `from`, **Then** it answers 400 with `a mosaic takes columns and rows from 1 to 20, and at least 2
   panels`, `a mosaic's target must be a catalog object`, and twice `from and until take console Unix seconds, until
   after from`; and while the frame's size is unknown, 400 with today's words for that. A console that runs no imaging
   plan answers 409 with `this console runs no imaging plan`.
6. **Given** the chat's tool list, **When** `set_imaging_plan` is read, **Then** its description contains `laid along
   the camera's frame as it will lie while the panels are photographed` and `a panel is photographed only while its
   cell lies inside the frame`, and no longer `spaced to meet at any frame angle`; its schema describes `nights` and
   `grid`; and `columns` and `rows` are still the only required keys.
7. **Given** README § An imaging plan, its line breaks apart, **Then** it contains `The panels lie along the camera's
   frame as it will lie while they are photographed`, `numbered along each row from the upper left of the camera's
   picture`, `A panel left out leaves a hole in the joined picture`, `at about the same hours`, `mosaic_waits` and
   `camera_turned`; and the README has a row for `GET /api/imaging/plan/mosaic`.
8. **Given** the glossary, `PRODUCT.md` and the console tour, **Then** the entry **Panel** contains `numbered from the
   upper left of the camera's picture`, the glossary has an entry **Cell** that begins `A panel's own piece of the
   mosaic's grid`, `PRODUCT.md` and the tour contain `along the camera's frame`, and none of these three contains
   `whatever angle the frame is at`, which the README says once, of a mosaic laid while the angle is unknown.

---

### User Story 5 - The page draws the mosaic as the camera will see it (Priority: P2)

On the phone the panels stand upright and the stars lie turned behind them, as in the camera's own photos. The page says
how large the clean picture is and calls every panel by its number in the grid.

**Why this priority**: until this story the page still sends its own step of 19′, so mosaics made on it are not lined
up.

**Independent Test**: `crates/finder/web/src/laid.test.ts` (new), `crates/finder/web/src/test/mosaic.test.tsx`,
`crates/finder/web/src/rule.test.ts`.

**Acceptance Scenarios**:

1. **Given** the page of M42's mosaic and a console that answers a grid with the angle 47.3, the steps [41.1, 25.3]
   and `turn_deg` 4.7 for 2 × 1 panels, **Then** the caption reads "Mosaic of 2 panels, at least 82′ × 25′ clean",
   each panel is drawn 41.1 : 25.3 wide to high, to 2 %, the stars are drawn turned by the angle, and a mark with the
   name "North" points 47.3° clockwise from up.
2. **Given** a mosaic whose clean picture is 2° or longer, **Then** both of its sides are said in degrees: 164.4′ ×
   75.9′ is "2.7° × 1.3°".
3. **Given** a console that does not know the angle and answers the squares of 19′ at the angle 0, **Then** M42 gets
   3 × 3 panels, the caption reads "Mosaic of 9 panels, at least 57′ × 57′ clean", and there is no mark for north;
   **Given** one that answers [39.1, 20.5] at 45°, **Then** M42 gets 2 × 3 panels, 2 across and 3 down.
4. **Given** the page before the console's first answer for this mosaic, **Then** it shows the star chart with no
   panel and no size, and its main button is off; and **When** the answer comes, **Then** the panels are there without
   a press.
5. **Given** a new mosaic, **When** it is planned for tonight, **Then** the request's `mosaic` has `columns`, `rows` and
   the lists of panels, and neither `step_arcmin` nor `grid`.
6. **Given** a list from another night whose mosaic's `request` has a `grid`, **When** another target is added to it on
   the page, **Then** the new request carries the same `grid`; **Given** an older list with a step of 19′, **Then** the
   request carries `step_arcmin` 19; and **When** the columns of a mosaic that has nothing yet are changed, **Then** the
   request carries neither.
7. **Given** a mosaic of 3 × 3 with panel 1 left out, **When** the panel with the number 6 is photographed, **Then**
   the page calls it "M42, panel 6 of 9" while it is on, in the list and on its saved picture, whatever is finished
   before it.
8. **Given** a mosaic with panel 1 left out, **Then** the line on its page begins "One left out leaves a hole.", and
   with two left out "2 left out leave holes."
9. **Given** 400 lists made at random, now also with mosaics that are not fixed, some of them over two nights, and
   fixed ones with a window of their own, **When** the page works out the night and the console's rule plays it,
   **Then** they agree to the minute on when each target begins and ends, and on how many panels get their time, as
   they do today.
10. **Given** the phone of the end-to-end tests, 390 × 844 pixels, **When** their run of a list with a mosaic of two
    panels goes through, **Then** the page shows panel 1 of 2, then panel 2 of 2, and "The night is done", and the
    caption before the start contains "Mosaic of 2 panels, at least".

---

### User Story 6 - The page shows what the time does to the picture (Priority: P3)

The page shows how large the picture gets for the time each panel is given, and offers two nights where they gain a lot.
It says when the rest can go on.

**Why this priority**: the picture is right without it. With it one sees what more data costs, and what another night
brings.

**Independent Test**: `crates/finder/web/src/laid.test.ts` and `crates/finder/web/src/test/mosaic.test.tsx`.

**Acceptance Scenarios**:

1. **Given** a night with room for 2 hours for each of the two panels of M42, **When** the mosaic is opened, **Then** the
   page proposes for each what it proposes today, whatever the frame turns in that time, and the caption says the size
   for that time.
2. **Given** scenario 1, **When** "Less time for each" is tapped, **Then** the page asks the console again, and the
   caption says the new size; the same goes for "More time for each".
3. **Given** a console that answers a clean picture of 78.8′ × 14.3′ for the two panels in one night, and of 78.2′ ×
   20.5′ for the time of the first of them alone, **Then** the page offers "Over two nights, at the same hours: 78′ ×
   21′", for that is at least a quarter larger; and **When** that is tapped, **Then** the request carries `nights` 2,
   the line says "1 of the 2 fits tonight. The rest goes on at the same hours of another night.", and "All in one
   night" takes it back. With 78.0′ × 20.1′ in one night it is not offered.
4. **Given** a list that waits for a mosaic's window, **Then** the page says "It starts at 9:10 PM, once the camera's
   frame lies along its panels.", with the hour from `next`.
5. **Given** a list that has ended with a fixed mosaic not done, whose `window` begins at 9:10 PM tomorrow, **Then** the
   page says "The other panels of M42 can go on from about 9:10 PM."; and with the alert `camera_turned` it says "The
   camera has been turned since the panels of M42 were laid. Turn it back, or lay the mosaic anew." in its place.

### Edge Cases

- **The camera is turned while nothing is photographed.** Nobody can know. The next solve shows it: before the first
  stacked photo the grid is laid anew (US3-S3), after it the panel waits or is stopped (US3-S13).
- **The camera is turned by a little.** The window moves by some minutes, and no word is said. Only a frame that fits at
  no hour of the next day counts as turned.
- **The camera is turned by half a turn.** The frame is the same rectangle, and everything fits.
- **A camera whose picture is mirrored.** The numbers go by the sky, not by the mirrored picture. Everything else is the
  same.
- **A sensor taller than wide.** Across and down change places, nothing else (US2-S1).
- **A target that passes near overhead.** Its frame turns by up to half a turn in a few minutes. The cell is then that
  of 45°, and always fits.
- **A long night on few panels.** The frame may turn by 70° and more. The cells get small, the page says how small, and
  the panels may no longer cover the target. There is still no gap between them.
- **More panels than a night has room for.** The time they take ends with the night, and the grid is laid for that time.
- **A half panel, or one for stars.** It counts with the time it takes.
- **The base's lean is not fitted yet.** The forecast can be some degrees off after a long move. The first solve on the
  target puts that right before the grid is fixed.
- **A wrong solve.** It can move the grid before the first photo, at most three times without a photo, or stop a panel
  after it. The next right solve puts the angle right, and the panel can go on.
- **A console of before this spec reads a newer plan file.** It cannot read a mosaic without a step, and comes up
  without the list. The photographs stay. This matters only when a console is put back to an older version.
- **An angle that is known only since the list was set.** It is used at the start, when the grid is laid again.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The mount's part of the console SHALL answer, for a place on the sky and a time, which way the tube's up
  lies, in degrees east of north: the way the middle of the picture moves when the tube is tilted up on its mount. The
  lean of the base that the pointing model has fitted SHALL count, and a base with none fitted SHALL count as level.
  Without a site there SHALL be no answer.
- **FR-002**: Each solved imaging frame that stores the scale SHALL store, when a site is known, the camera's turn:
  the frame's up less the tube's up at the solved place and the middle of the exposure, from 0° to below 360°. Without
  a site the turn stored before SHALL stay.
- **FR-003**: The turn SHALL be kept in `relation.json` with the scale, SHALL be shown as `relation.turn_deg` in the
  imaging view, and SHALL be forgotten whenever the scale is. A file without it SHALL be read as today.
- **FR-004**: The cell of a frame for a turn δ either way, at most 45°, SHALL be the largest rectangle that stays inside
  the frame turned by any angle up to δ to either side, the frame's sides each less twice the run's centring tolerance
  (1/20 of the shorter side, at least 90″). Its sides SHALL be rounded down to 0.1′ and be at least 1′.
- **FR-005**: A grid SHALL be an angle, 0° to below 360° to 0.1°, and two steps, across and down. The panels' centres
  SHALL be those steps apart along the grid's sides, on the plane that touches the sky at the object, centred on the
  object. The upper row is the one that lies farthest toward the angle, and a row begins at its end toward the angle
  plus 90°, which is the left of a picture with that angle up and east left of north. The numbers SHALL count along
  each row from there, the upper row first. An angle that rounds to 360° SHALL be 0°. Each panel's target SHALL be
  094's offset to 0.1′, the middle of an odd grid being the object itself.
- **FR-006**: A mosaic with neither `step_arcmin` nor `grid` SHALL be laid when it is set. The time its panels take is
  that from the first start to the last end, in the plan's own forecast by height alone, of the first of its kept panels
  not done: their number divided by `nights`, rounded up. The angle SHALL be midway between the least and the greatest
  that the frame's up has in that time, read at least once a minute at the object, and the steps the cell for half
  their difference. When the angle is unknown, or no panel is expected before the night's end, the angle SHALL be 0 and
  the steps the cell for 45°.
- **FR-007**: `mosaic` SHALL also take `nights`, a whole number from 1 to 20 and 1 when left out, and `grid`, with
  `angle_deg` and `step_arcmin`, two numbers. `step_arcmin` as a whole number SHALL stay what it is in 095: a grid at
  the angle 0 with that step both ways. Wrong ones SHALL be refused with the words of US2-S8, changing nothing, and a
  mosaic whose kept panels could lie more than 600′ from the object with the frame's largest cell SHALL be refused.
- **FR-008**: Each entry of the view's `mosaics` SHALL give `grid`: `angle_deg`, `step_arcmin`, `fixed`, and
  `turn_deg`, the difference of FR-006, where it is known. `step_arcmin` beside it SHALL be given only where it was
  typed. `covers_arcmin` SHALL be columns and rows times the steps. `request` SHALL be what makes the same mosaic: the
  typed step, or the grid once it is fixed, or neither. A whole number of arcminutes SHALL be written without a
  decimal part.
- **FR-009**: The plan's file SHALL keep each mosaic's grid and whether it is fixed. A file without them SHALL be read
  as what it says: a step both ways, north up, fixed.
- **FR-010**: While nothing of a mosaic is stacked and its request says no grid and no step, the plan SHALL lay it again
  at every start and carrying on, and whenever it is about to start one of its panels, from that time on.
- **FR-011**: A grid SHALL be fixed from the first stacked photo of any of its panels. A plan carried on, or gone on
  with after a restart, SHALL keep it. A start from zero SHALL lay it anew, unless the request says a grid or a step.
- **FR-012**: While a run of a mosaic that is not fixed has stacked nothing, and the angle was unknown when the grid was
  laid and is known now, or the panel's cell does not lie inside the whole frame now, the plan SHALL stop the run, lay
  the grid again and start the panel again, at most three times without a stacked photo. Such a run SHALL count neither
  as failed nor toward the pause after two runs without a stack, and is not the observer's act.
- **FR-013**: A panel of a grid that is fixed and was not typed as a step SHALL be started only while its cell lies
  inside the whole frame, the angle read at the object, and all of the mosaic's kept panels are high enough. All of
  them SHALL have the same such times, so that they are taken by number. The times SHALL be worked out at every start
  and after every run. While the angle is unknown a panel SHALL be held back by its height alone.
- **FR-014**: When, in a run of such a panel, its cell no longer lies inside the whole frame, the plan SHALL stop the
  run, save its stack and count what it stacked. Such a run SHALL not count as failed, whatever it stacked.
- **FR-015**: While the next start is held back by FR-013 and not by height, the plan's `message` SHALL say US3-S11's
  words. When a panel that is not done has no such time before the night's end in which a run can start, the plan
  SHALL add one alert for its mosaic in that start: `mosaic_waits` when there is one in the next 24 hours, else
  `camera_turned`, with the words of US3-S9 and US3-S13. The view SHALL give `window`, the present or next such time
  within 24 hours, for a mosaic that FR-013 holds for and that is not done; it is left out when there is none.
- **FR-016**: `GET /api/imaging/plan/mosaic` SHALL answer what US4-S1 to US4-S3 say for `target`, `columns`, `rows`,
  `from` and optional `until`, by the same rule as FR-006 with the time given, repeating what was asked, and SHALL
  change nothing. Without `until` it SHALL take the longest whole number of minutes in which the frame turns no more
  than 20° and the object stays high enough, up to the night's end and at most 12 hours. It SHALL refuse with US4-S5's
  words, and answer 409 with `this console runs no imaging plan` when there is none.
- **FR-017**: MCP's `set_imaging_plan` SHALL take `nights` and `grid` as the route does; no tool is added. Its
  description, the README, the glossary, `PRODUCT.md` and the console tour SHALL say what US4-S6 to US4-S8 give.
- **FR-018**: The page SHALL draw a mosaic's panels upright, in the shape of the cell, over stars turned by the grid's
  angle, with a mark for north where the angle is not 0. It SHALL take grid and size from the console, keep no rule of
  its own for them, and say the size as US5-S1 and US5-S2 do.
- **FR-019**: The page SHALL propose as many panels across and down as cover the target by 095's measure (88 % of its
  size) with the console's cell for up to 20° of turn, along the frame's own sides. The outer frames reach past their
  cells, by twice the centring tolerance or, where that is more, by the frame's shorter side less that less the step.
  It SHALL propose at most four each way, as today.
- **FR-020**: For a mosaic that the console has, the page SHALL send back the step or the grid that its `request` has.
  For a new one, and one whose columns or rows were changed, it SHALL send neither.
- **FR-021**: The page SHALL call a panel by its number in the grid and the number of the grid's places, wherever it
  names one.
- **FR-022**: The page's own forecast SHALL take a mosaic's panels by number, a mosaic with a typed step west first as
  today, only within the mosaic's `window` where the view gives one, and of one over several nights only tonight's part.
- **FR-023**: How long the page proposes for each panel SHALL stay as it is today. Whenever that length, the columns or
  the rows change, the page SHALL ask the console for the time the panels then take, and SHALL say the size for it.
- **FR-024**: The page SHALL offer two nights when the console's clean picture for half of the panels' time is at
  least a quarter larger in area, SHALL take it back with one press, and SHALL say what US6-S4 and US6-S5 give.

### Key Entities

- **Camera's turn**: how the imaging camera's up lies against the tube's up, in degrees. Kept with the imaging scale.
- **Grid**: an angle on the sky and two steps, on which a mosaic's panels lie. Laid by the console, fixed by the first
  stacked photo.
- **Cell**: a panel's own piece of the grid, as wide and high as the two steps.
- **Window**: the time in which a fixed mosaic's cells lie inside the frame and its panels are high enough.

## Success Criteria *(mandatory)*

- **SC-001**: On the simulator, with the camera turned 45° against north, two panels of 10 minutes leave at most 10 % to
  crop and no gap, by the saved stacks' own solves. (Checked by hand before the kit goes to the telescope; no story
  waits for it.)
- **SC-002**: On the telescope, the M42 pair of 6 photos each lies within 2° of the forecast, with at most 10 % to
  crop and no gap. (Checked on the first clear night after it.)
- **SC-003**: Every list and every plan file of before this spec gives the panels it gave.
- **SC-004**: Nobody has to type an angle, a step or a turn for any of it.

## Assumptions

- The imaging camera is fixed to the tube. A field derotator is not known to the console.
- The angle of a saved photo is that of its solve. On the first mosaic, tube's up and turn together met two stacks' own
  angles to 0.2°.
- A frame's distortion across the 45′ is far below the 1.5′ kept for centring.
- The stories are cut at the usual size line; plan.md gives the estimates.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003]
  concurrent_with: []
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/tube_up.rs, crates/finder/src/imaging/relation.rs::Relation]}
  implements: [FR-004, FR-005, FR-006, FR-007, FR-008, FR-009]
  concurrent_with: []
US3:
  depends_on: []
  depends_on_merged: [US2]
  consumes: {US2: [crates/finder/src/imaging/plan/grid.rs::Grid, crates/finder/src/imaging/plan.rs::PlanSteps]}
  implements: [FR-010, FR-011, FR-012, FR-013, FR-014, FR-015]
  concurrent_with: []
US4:
  depends_on: []
  depends_on_merged: [US2, US3]
  consumes: {US3: [crates/finder/src/imaging/plan.rs::MosaicView], US2: [crates/finder/src/imaging/plan/grid.rs::lay]}
  implements: [FR-016, FR-017]
  concurrent_with: []
US5:
  depends_on: []
  depends_on_merged: [US4]
  consumes: {US4: [crates/finder/src/imaging/routes.rs]}
  implements: [FR-018, FR-019, FR-020, FR-021, FR-022]
  concurrent_with: []
US6:
  depends_on: []
  depends_on_merged: [US5]
  consumes: {US5: [crates/finder/web/src/laid.ts, crates/finder/web/src/mosaic.ts]}
  implements: [FR-023, FR-024]
  concurrent_with: []
```

Six stories, one after another. US2 to US4 write `plan.rs` or the README after the one before, US5 shows what US4
answers, and US6 changes the files of US5.
