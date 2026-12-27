---
state: ready
depends_on_landed: ["032-imaging-solve-and-aim-point", "037-imaging-run", "053-second-sync-fits-base-tilt", "074-track-holds-the-imaging-camera-centre", "076-small-faults-need-no-hand", "077-imaging-plan-runs-the-night", "092-imaging-plan-safety-and-endings", "094-a-sky-position-is-a-target", "095-an-imaging-plan-takes-a-mosaic", "096-a-push-and-four-night-faults", "098-a-mosaic-panel-for-stars-only", "102-a-focus-check-takes-one-second-photos"]
---
<!--
Drafted 2026-12-26 after the owner's "Yes, line them up" and "Write the spec", from the plan
docs/plans/2026-12-26-mosaic-lines-up-with-the-camera.md. Changed the same day, on the owner's word for more overlap and
more data, for nights that each take every panel, and for a night that is planned around the mosaic's hours, and after
six reviews by a reader who had no part in it. The owner approved the changes to existing tests the same day. The code
paths named here are as they stand at fce6c0f1. The numbers in the scenarios come from a calculation of its own, not
from the code. Nothing of this spec was built then. No story carries a `persona:` line.
Amended 2026-12-27, when US1 to US6 had landed: the owner decided that a panel that was begun is finished first
("Finish started panel"), in the order of FR-020, and US7-S1 names the alert that every ended plan has. US7 landed
by hand with these words, for a build is judged by the words it was started with. -->
# Feature Specification: A Mosaic Lines Up With the Camera

**Feature Branch**: `101-a-mosaic-lines-up-with-the-camera`

**Created**: 2026-12-26

**Status**: Ready

**Input**: The owner, on the first mosaic of M42: "it should be lined up. because its not lined up we have to
effectively crop a significant portion out." On the plan that answers it: "Yes, line them up." On how much the panels
overlap: "more overlap, more data, less fov is what i want. less overlap, more data leads gaps. i dont want that". On
several nights: "you get more by using multiple days", and "Yes, change it" to every night taking every panel. On the
other targets of a list: "shouldnt a viewing plan, auto populate mosaic time into its schedule for the night so that it
plans around it from the start?"

**The rule**, in three sentences. Each panel has a *cell*, its own piece of the grid.

1. **Laying.** The grid lies as the camera's frame will lie in the middle of the time its panels take in a night, and a
   cell is the largest rectangle that stays inside the frame, with 1.5′ to spare for centring, however the frame turns
   in that time and 3° more either way.
2. **Photographing.** A panel is photographed only while its cell lies inside the frame with that much to spare. The
   time its panels need in those hours is booked first, and the night is planned around it.
3. **Nights.** Every night takes every panel, each for the time it was given. So the hours of one night set how large
   the picture gets, and each further night adds light.

What that means for somebody at the telescope:

| What happens | Today | Then |
|---|---|---|
| Two panels of M42, a few minutes each | a staircase: 44′ × 34′ clean, a third cropped off | about 53′ × 44′ clean, 3 to 5 % cropped |
| The whole of M42 | 9 panels | 6 to 8 panels |
| Two panels of an hour each around due south | about 1250 square arcminutes clean | about 1590 in one night, about 1970 with half an hour each on two nights |
| The list starts later than planned | nothing changes | the panels are laid for the later hours, by themselves |
| The camera was turned since the last photo | nothing changes | the first photo shows it, and the panels are laid anew |
| Some panels are left for another night | they go on at any hour | they go on at about the same hours, when the frame lies along them again. Other targets go meanwhile |
| Another target is up all night | it can keep the telescope until the mosaic's hours are over | the list is planned with it before and after the mosaic |
| Another target sinks before those hours are over | it goes first, and the mosaic gets what is left | it goes first, and ends in time for all panels |
| A second night is planned and never comes | the panels left for it are missing | no panel is missing, the picture has half the light |
| The camera is turned in the middle of a mosaic | the panels no longer meet | the next photo shows it: the panel stops, and the list goes on with its other targets |
| A panel is left out | the others may cover it | it leaves a hole |

The square arcminutes and percentages are calculated for a site at 40° north and an ideal frame.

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
- Q: Why 3° more than the forecast, and why the 1.5′ in the second sentence too? → A: A frame that lies at the edge of
  what was laid, with a panel 1.5′ off its place, would leave a thin gap. With both there is none, and a start may
  still be some 9 minutes late, or the forecast 3° off. The clean picture is about a tenth smaller for it than with
  nothing to spare.
- Q: Does the overlap go by how long the panels take? → A: Yes. The longer they take, the more the frame turns, the
  smaller the cell and the more the panels overlap. Two panels of M42, one above the other, overlap by about 6′ when the
  frame turns 2° in all, by 11′ for 20° and by 15′ for 33°. Beyond that the cells get narrower as well.
- Q: Could the panels lie farther apart, for a larger picture? → A: It was calculated and drafted, and the owner does
  not want it: spots between the panels would get fewer photos, or none.
- Q: What do several nights bring? → A: The same light in a larger picture, or more light in the same one. Two panels of
  M42, one above the other, with 2 hours of light each, taken around due south, give at least 25′ × 32′ in one night and
  39′ × 30′ over two. A third night like those two adds half as much light again and changes nothing else.
- Q: Why does every night take every panel, and not each night some of them? → A: The owner: "Yes, change it". A night
  that never comes then leaves no hole. By calculation the picture is a few per cent smaller for it, because the
  telescope moves between the panels more often.
- Q: When does the next night begin? → A: With the first carrying on after dawn. A list that is stopped and carried on
  before dawn goes on with the night it is in.
- Q: When does the console believe the angle it knows? → A: It lays, forecasts and chooses by the last one it measured,
  and every solved photo of any target measures it anew. Where that leaves nothing to photograph and none has been
  measured since the list was last started or carried on, it takes a look at a panel that is high enough: one solved
  photo, some minutes that would be idle otherwise. Under cloud it tries again every quarter of an hour. That shows a
  camera that was turned, and one that was turned back.
- Q: What goes first, the mosaic or another target? → A: The night is planned around the mosaic from the start. What its
  panels need is kept for it at the end of its hours, so that nothing else can take it. Before that the order is
  today's, the one whose time ends first, and a mosaic's time ends with its hours. When they begin, the list asks that
  again: a target that is up all night then steps aside, and goes on after the mosaic. The expected night shows all of
  that before the start.
- Q: And on the mosaic's first night? → A: The same. Until its first photo fixes the grid, a mosaic can be photographed
  whenever it is high enough. The last part of that time is kept for it, and it is laid for the time at which its turn
  comes.
- Q: From when to when can a mosaic have hours? → A: In the night a list is in, from its start to the night's end, also
  in the evening's last light. On a later night from sunset to dawn. By day there are none.
- Q: What is kept when a list is changed between two nights? → A: A mosaic that is set again with the grid the console
  holds keeps its panels' light. Nobody has to say which panels are finished.
- Q: Whose hours count for the panels? → A: The frame has to lie along all panels that are still to be had, each at its
  own place. How high a panel must be is each panel's own affair, as today.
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
- 095 FR-007: MCP and the documents say what US3 of 095 gives. Now what US8 here gives.
- 095 US4 (the old page's words "57′ × 57′" and its spacing) and 098's note on what a left out panel leaves describe
  the old spacing. The page of 2026-12-24 replaced the first, and US8 and US9 here replace both.
- 077's order, "the one that sets soonest", stays. A panel now sets when its mosaic's hours end, the panels of one
  mosaic count as setting together, and the order is asked again when such hours begin. New is that the time a mosaic's
  panels need is kept free of other targets.
- 077's "A target whose run failed waits until every other target that can run has had a turn": a panel waits for the
  other panels of its mosaic only, until two of the mosaic's runs in a row have failed.
- 077's `until` value `set` in the expected night now means that the target's time is over: it sinks too low, a mosaic's
  frame has turned out of its grid, or a mosaic's hours have begun.
- A list set anew begins every target from zero (077). A mosaic set again on its own grid no longer does.

### Out of scope

- Joining the panels, and a panel's stacks from several nights. That stays outside the console, for example in Siril.
- `nights` for a target that is no mosaic. It can be carried on night after night today, and has no picture to plan.
- Any code for an equatorial mount, or for a camera rotator.
- A mosaic around a sky position, or one that somebody has framed by hand. The console makes neither today.
- Turning the grid by hand. A typed `grid` can say where it lies, but the page has no control for it.
- Remembering a mosaic that is on no list any more. A new list without it forgets its grid and light, as today.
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
   rather that with more data". Two panels of M42, one above the other, taken around due south, give at least 39′ × 30′
   in 2 hours. The page shows the size, and shorter panels are a tap away.
4. **A mosaic over several nights takes every panel on each of them.** Decided: "Yes, change it". What speaks against
   it: each panel then has one stack for each night, to be put together at home, and the picture is a few per cent
   smaller than if each night took other panels.
5. **The time a mosaic needs in its hours is booked first, and the night is planned around it.** Decided: "shouldnt a
   viewing plan, auto populate mosaic time into its schedule for the night so that it plans around it from the start?"
   What it costs: a target that is up before and after the mosaic has two stacks in place of one, and a target that
   sinks early can get less than it was given. The expected night and the page say both before the start.

## Owner approvals

Existing tests that change. The owner approved all six groups on 2026-12-26: "Approve them". Nothing else that is
committed changes its meaning.

1. **US2**, `crates/finder/tests/console/imaging_plan_mosaic.rs:193`: the step from the frame's shorter side alone (19′,
   25′, 40′, 60′, 1′) becomes the table of cells of US2-S1.
2. **US2**, `crates/finder/tests/console/imaging_plan_mosaic.rs:253`: with the frame's size known and its angle not, the
   view says `grid` with 19.1′ both ways (lines 282 and 288) in place of `step_arcmin` 19. What stays: the refusals
   while the size is unknown, and that the size is known without a camera.
3. **US8**, `crates/finder/tests/mcp/imaging_plan_stars_only.rs:66`: the README words "A panel left out can leave a gap
   in the joined picture" become "A panel left out leaves a hole in the joined picture".
4. **US9**, `crates/finder/web/src/mosaic.test.ts:118`, `crates/finder/web/src/mosaic.test.ts:126` and
   `crates/finder/web/src/mosaic.test.ts:140`: the page's own copy of the step goes, and how many panels a target takes
   is counted from the console's cell. For the squares of an unknown angle the counts stay: 3 × 3 for M42 and M1, 2 × 3
   for M33, 2 × 1 for M8.
5. **US9**, the page says a panel's number in the grid, not which one in turn it is. The new numbers:
   `crates/finder/web/src/mosaic.test.ts:248` and lines 249 and 253, "panel 6 of 9"; line 434, "M42, panel 1 of 9";
   `crates/finder/web/src/guide.test.ts:1431` and line 1435, "M42, panel 2 of 3"; line 1448, "M42, panel 1 of 3";
   `crates/finder/web/src/several.test.ts:354`, "IC 1805, panel 2 of 2";
   `crates/finder/web/src/viewfinder.test.ts:408`, "On M42, panel 2 of 2";
   `crates/finder/web/src/test/cleanup.test.tsx:542`, "M42, panel 2 of 3, just finished";
   `crates/finder/web/src/test/photographs.test.tsx:254` and lines 256, 257 and 266, panel 3 of 3; line 304, panel 3
   of 3 and then panel 2 of 3; `crates/finder/web/src/test/mosaic.test.tsx:583`, "panel 4 of 4"; line 687, "panel 8 of
   9"; line 1128, "panel 2 of 9".
6. **US9**, `crates/finder/web/src/test/mosaic.test.tsx`: its pretend console answers the new question of US8 and says
   `grid` in its view, and what opens a mosaic waits for that answer (lines 46 to 147). The captions of lines 155 and
   172 say "at least 57′ × 57′ clean", line 171 says "One left out leaves a hole.", and what the page asks for (line
   291) has no `step_arcmin` any more. In `crates/finder/web/e2e/lists.spec.ts:34` the caption goes on with ", at
   least".

That is 2 tests of the console, 1 of the chat's words and, on the page, 20 tests and one pretend console. The rest of
the mosaic tests type a step of 19′ and stay as they are: they prove that older lists are what they were.

## User Scenarios & Testing *(mandatory)*

**The plan rig** of US2 to US8 is the imaging plan over its scripted parts
(`crates/finder/src/imaging/plan/script.rs`). The first scenario of each story says what it needs of it. Times are
console seconds after a time T. They are met to 3 s, angles to 0.1° and arcminutes to 0.1′, unless a scenario says
otherwise. The offsets of the panels' names in the scenarios follow from grid and object alone.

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
3. **Given** a console with a site over the simulator, whose mount's base is level, whose eyepiece lies in the middle
   column of the finder camera's picture (`eyepiece_px` with x = 728) and whose imaging camera is turned 17° against the
   tube, **When** a saved frame is solved at the altitude 50° and azimuth 120°, and another at 60° and 200°, **Then**
   after each of them `GET /api/imaging` gives `relation.turn_deg` as 17.0 to 0.3°, though the two solves'
   `up_east_of_north_deg` differ by more than 20°.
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
9. **Given** the console of scenario 3 after its solves, with a stack running that has added one photo, **When** its
   camera is turned to 47° and the stack has solved its next photo, **Then** `relation.turn_deg` is 47.0 to 0.3° while
   the stack goes on, and `relation.scale` is as it was.

---

### User Story 2 - The grid lies along the frame (Priority: P1)

A mosaic set without a step is laid along the camera's frame, for the hours at which its panels will be photographed.

**Why this priority**: this is the fix. With it alone, the first M42 pair would have been cropped by some 5 % and not
by 32 %.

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
3. **Given** *the plan rig*: an imaging plan over scripted parts whose clock stands at T, whose night ends at
   T + 30,000 s, whose imaging frame is 45.1′ × 30.0′ with the long side across, and whose frame's up lies
   45° + 10° × h east of north, h hours after T, for every target, each of them high enough at every time, **When** *the
   M42 pair*, `{"target":"M42","mosaic":{"columns":2,"rows":1},"duration_s":600}`, is set at T, **Then** the view's
   `mosaics[0].grid` is `angle_deg` 47.3, `step_arcmin` [40.1, 23.3], `fixed` false and `turn_deg` 4.7, for the 1680 s
   that two panels of 240 s and 600 s take; `covers_arcmin` is [80.2, 23.3]; there is no `step_arcmin` beside them; the
   two items are `M42 13.6' E 14.7' S`, number 1, and `M42 13.6' W 14.7' N`, number 2; and `request` has neither
   `step_arcmin` nor `grid`.
4. **Given** the plan rig, **When** a mosaic of 2 × 2 is set with `"grid":{"angle_deg":30,"step_arcmin":[40,24]}`,
   **Then** its panels 1 to 4 are `M42 23.3' E 0.4' N`, `M42 11.3' W 20.4' N`, `M42 11.3' E 20.4' S` and
   `M42 23.3' W 0.4' S`, `grid` has `fixed` true and no `turn_deg`, and `request` carries the same `grid`; and of a
   3 × 3 set with the same grid the panel 5 is `M42`.
5. **Given** the plan rig, **When** the M42 pair is set with 3600 s a panel, **Then** its grid has the angle 55.7°, a
   `turn_deg` of 21.3 and the steps [38.8, 18.3]; with `nights` 2 beside that the grid is the same, `request` carries
   `nights` 2, and the view's `expected` has one run of each panel, of 3600 s; and **When** it is set with 1800 s a
   panel and `nights` 2, **Then** they are 50.7°, 11.3 and [39.3, 21.3].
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

### User Story 3 - The grid follows the camera until the first photo (Priority: P1)

A list may start late, or somebody may have turned the camera. The panels are then laid anew. With the first stacked
photo the grid stays where it is.

**Why this priority**: without it US2 is right only when everything goes as planned.

**Independent Test**: `crates/finder/tests/motion/imaging_plan_laid_anew.rs` (new).

**Acceptance Scenarios**:

1. **Given** *the plan rig*: an imaging plan over scripted parts whose clock stands at T, whose night ends at
   T + 30,000 s, whose imaging frame is 45.1′ × 30.0′ with the long side across, and whose frame's up lies 45° + 10° × h
   east of north, h hours after T, for every target, each of them high enough at every time; and *the M42 pair*,
   `{"target":"M42","mosaic":{"columns":2,"rows":1},"duration_s":600}`, set at T with a grid at 47.3°, **When** the plan
   is started at T + 3600 s, **Then** its first run is started on `M42 10.8' E 16.9' S`, and the view's grid has the
   angle 57.3°. The same holds when the plan was started at T, was stopped before anything was stacked, and is carried
   on at T + 3600 s.
2. **Given** the same pair, started at T, whose first run stacks nothing and ends at T + 600 s, **When** the plan starts
   the next run, **Then** that one is on `M42 13.2' W 15.1' N`, panel 2 of a grid laid anew at the angle 49.0°.
3. **Given** the same pair, started at T with runs that stack from 240 s after their start, **When** the frame's up
   jumps by 30° at T + 60 s and stays so, as after the first solve with a turned camera, **Then** within 3 s the run
   is stopped, and the next one is started on `M42 4.3' E 19.6' S`, panel 1 of a grid at 77.5°; the item has 0
   `failures` and 0 `runs`, and the plan has no alert.
4. **Given** the same pair with 3600 s a panel, whose grid lies at 55.7°, started at T, **When** the frame's up jumps by
   20° at T + 60 s, **Then** the run is stopped, and the next one is on `M42 4.8' E 18.8' S`, panel 1 of a grid at
   75.8° with the steps [38.8, 18.3]; and **When** it jumps by 1.5° in place of 20°, **Then** the run goes on and the
   grid stays.
5. **Given** the plan rig whose parts do not know the angle at T and know it from T + 60 s on, **When** the M42 pair is
   started at T, **Then** its first run is on `M42 9.5' E`, and within 3 s of T + 60 s it is stopped and followed by one
   on `M42 13.5' E 14.8' S`.
6. **Given** the M42 pair, started at T, **When** the frame's up jumps by 30° again 60 s after every start of a run,
   **Then** the first three runs are stopped and the grid is laid anew after each, and the fourth run is not stopped
   before its first stacked photo.
7. **Given** the M42 pair, started at T, **When** its first run has stacked a photo, **Then** within 3 s `grid.fixed` is
   true and `request` carries `grid`; **When** the plan is stopped, and is carried on at T + 1200 s, **Then** the two
   items' targets and the grid are the same as before.
8. **Given** that ended plan, **When** a new console has read its file and it is started from zero in place of carried
   on, **Then** `grid.fixed` is false and the grid is laid for the new time; and **Given** a list set with the `request`
   of scenario 7, **When** it is started, **Then** its targets are those of that request.
9. **Given** the plan of scenario 7 with its first photo stacked, **When** the console is started anew in the middle of
   that run, **Then** the grid is still fixed and the panels' targets are the same.
10. **Given** the M42 pair in a plan that is paused after two runs without a stack, **When** the frame's up jumps by 30°
    60 s after the start of its next try, **Then** that run is stopped, and the next one is started within 3 s on a grid
    laid anew, not at the pause's next quarter of an hour, and the pause has not used up another try.

---

### User Story 4 - A panel is photographed only while the frame lies along it (Priority: P1)

Once a grid is fixed, its panels are photographed in the hours in which the camera's frame lies along them. Outside
them the list goes on with its other targets.

**Why this priority**: this is what keeps the picture free of gaps when a night goes other than planned, and on every
later night.

**Independent Test**: `crates/finder/tests/motion/imaging_plan_hours.rs` (new).

**Acceptance Scenarios**:

1. **Given** *the plan rig by day and night*: an imaging plan over scripted parts whose clock stands at T; whose imaging
   frame is 45.1′ × 30.0′ with the long side across; whose frame's up lies 45° + 10° × h east of north for every target,
   h hours after T and every day the same again, h counting from −8 to 16; whose nights last from h = −8 to
   T + 30,000 s, the night's end, and at the same hours of every day; whose targets are high enough at every time; whose
   runs stack from 240 s after their start; and whose camera's angle is measured 60 s after the start of every run; and
   *the M42 pair on its grid*,
   `{"target":"M42","mosaic":{"columns":2,"rows":1,"grid":{"angle_deg":50.7,"step_arcmin":[39.3,
   21.3]}},"duration_s":3600}`, **When** it is started at T, with runs that stack from 120 s after their start in this
   scenario, **Then** panel 1 gets its 3600 s, panel 2 is started at T + 3720 s, and at T + 5192 s, to 15 s, its run is
   stopped and saved, with more than 1300 s and less than 1400 s stacked; the plan then ends `done`, both items have 0
   `failures`, and the view's `mosaics[0].window` is [T + 85,326, T + 91,591], to 15 s, which is the next night.
2. **Given** scenario 1, **Then** the plan has one alert of the kind `mosaic_waits`, and only one, with the words `The
   sky has turned the camera's frame out of the grid of M42. Carry the list on another night at about the same hours.`
3. **Given** the list of scenario 1 with the pair's grid at 75° and 1800 s a panel, **When** it is started at T,
   **Then** its first run is started at T on `M42 5.1' E 19' S`, for nothing else can be started and the angle has not
   been measured since the start; within 3 s of T + 60 s that run is stopped; the plan's state is `waiting`, `next.at`
   is T + 7671 s, to 15 s, and `message` is `Waiting for the camera's frame to lie along the panels of M42.`; the item
   has 0 `failures`, 0 `runs` and no `saved_runs`; the view's `expected` has both panels one after another from then on;
   and at that time panel 1 is started again, and both panels get their 1800 s without an alert. With parts that never
   know the angle both panels get their time from T on.
4. **Given** the list of scenario 3 whose runs, as under cloud, stack nothing, measure no angle and end after 600 s if
   they begin before T + 1500 s, **When** it is started at T, **Then** the second run is started at T + 1500 s and is
   stopped within 3 s of T + 1560 s; panel 1 is started again at T + 7671 s, to 15 s, and both panels get their 1800 s;
   the plan is never `paused`, and both items have 0 `failures`.
5. **Given** the plan rig of scenario 1 whose frame's up stays at 45° at all times, **When** M42 is set as 4 × 1 with
   1200 s a panel and neither step nor grid, and is started, **Then** its grid has the angle 45.0°, a `turn_deg` of 0
   and the steps [40.8, 24.8], the four panels are photographed one after another by number, 1 to 4, and the plan ends
   `done` with every item done and no alert.
6. **Given** scenario 5, **When** the frame's up jumps by 30° at T + 2000 s, in the middle of the second run, and stays
   so, **Then** that run is stopped and saved within 3 s, no other panel is started, the plan has one alert of the kind
   `camera_turned` with the words `The camera's frame lies along the panels of M42 at no hour of the next night: the
   camera has been turned since they were laid, or their season is over. Turn it back, or lay the mosaic anew.`, and the
   view's mosaic has no `window`.
7. **Given** the ended plan of scenario 6, **When** it is carried on at T + 2100 s with the frame's up as it is then,
   **Then** one panel is started once and stopped within 3 s of its 60th second, and the alert comes again; and **When**
   it is carried on at T + 2400 s and the jump is taken back within 60 s of that start, as by the first solve with a
   camera that was turned back, **Then** a panel is started at once, and the panels 2, 3 and 4 get all of their time.
8. **Given** the pair of scenario 1 with 1800 s a panel and its grid at 155°, along which the frame lies once by day and
   once in the next night, **When** it is started at T + 24,000 s, **Then** after the first run has been stopped the
   plan ends `done` with the alert `mosaic_waits`, and `window` is [T + 58,078, T + 64,323], to 15 s, not the time by
   day.
9. **Given** the pair of scenario 1 with 1800 s a panel whose panel 1 is high enough only until T + 1000 s, **When** its
    run ends `too_low` then, **Then** panel 1 is not started again that night, panel 2 gets its 1800 s, and there is no
    alert; and the same holds where panel 1 is high enough at no time.
10. **Given** the plan rig of scenario 1 and an M42 pair with `step_arcmin` 19 in place of the grid, 3600 s a panel, and
    M81 for 600 s before it, **When** the list is started at T, **Then** M81 goes first, then both panels get all of
    their time, however the frame turns, and the plan has no alert.
11. **Given** the plan rig of scenario 1 whose night begins only at T + 2400 s, and the M42 pair with neither step nor
    grid and 600 s a panel, **When** it is started at T, before the night of that rig, as in the evening's last light,
    **Then** panel 2 is started when panel 1 has had its 600 s, both get all of their time, and the plan has no alert.

---

### User Story 5 - A mosaic gets its hours beside other targets (Priority: P1)

The list keeps its order: the target whose time ends first goes first, and a panel's time ends with the mosaic's hours.
When those hours begin, the list asks that again. A target that is up all night then steps aside, and goes on after the
mosaic.

**Why this priority**: a mosaic has two or three hours a night. A target that was begun before them would otherwise keep
the telescope until they are over, on every night alike.

**Independent Test**: `crates/finder/tests/motion/imaging_plan_order.rs` (new).

**Acceptance Scenarios**:

1. **Given** *the plan rig by day and night*: an imaging plan over scripted parts whose clock stands at T; whose imaging
   frame is 45.1′ × 30.0′ with the long side across; whose frame's up lies 45° + 10° × h east of north for every target,
   h hours after T and every day the same again, h counting from −8 to 16; whose nights last from h = −8 to
   T + 30,000 s, the night's end, and at the same hours of every day; whose targets are high enough at every time; whose
   runs stack from 240 s after their start; and whose camera's angle is measured 60 s after the start of every run; and
   *the late pair*, `{"target":"M42","mosaic":{"columns":2,"rows":1,"grid":{"angle_deg":75,"step_arcmin":[39.3,
   21.3]}},"duration_s":1800}`, whose hours begin at T + 7671 s, **When** a list of M81 for 14,400 s and then the late
   pair is started at T, **Then** M81 is started at T; at T + 7671 s, to 15 s, M81's run is stopped and saved, with 0
   `failures`; panel 1 and panel 2 get their 1800 s; then M81 is started again for what is left of its 14,400 s and gets
   it; and the view's `expected`, asked at T + 120 s, has these four runs in this order.
2. **Given** the late pair with its grid at 50.7° and 1200 s a panel, and M81 for 7200 s after it, **When** its first
   run stacks nothing and ends after 600 s, **Then** panel 2 is started next, then panel 1 again, and M81 only when both
   have had their time.
3. **Given** the list of scenario 2 whose runs on M42 all stack nothing and end after 600 s, **When** it is started at
   T, **Then** the plan is paused at T + 1200 s; its first try, at T + 2100 s, is M81, not a panel; and M81 gets its
   7200 s in one run.
4. **Given** the plan rig of scenario 1 whose frame's up stays at 45° at all times, so that the hours last all night,
   **When** a list of M42 as 4 × 1 with a grid at 45°, the steps [40.8, 24.8] and 1200 s a panel, and then M31 for
   3600 s, high enough only until T + 5000 s, is started at T, **Then** M31 goes first and gets its 3600 s in one run,
   the panels 1 to 4 get theirs after it, and the view's `expected`, asked at T + 120 s, says the same.
5. **Given** the list of scenario 1, **When** the frame's up jumps by 25° at T + 60 s and stays so, as when M81's first
   solve shows that the camera has been turned and the mosaic's hours have begun already, **Then** M81's run is stopped
   within 3 s, with 0 `failures` and 0 `runs`; panel 1 and panel 2 get their 1800 s; then M81 gets its 14,400 s.
6. **Given** the pair of scenario 2 alone on the list, panel 1 high enough until T + 4000 s and panel 2 until
   T + 3800 s, **When** it is started at T, **Then** panel 1 goes first, though panel 2 sinks first, and both get their
   1200 s in one run each; and the same holds where panel 2 is high enough only from T + 200 s on.
7. **Given** a list of M81 for 14,400 s, M33 for 1800 s, high enough from T + 3000 s until T + 12,000 s, and then the
   late pair, **When** it is started at T, **Then** M81's run is stopped at T + 7671 s, to 15 s; M33, panel 1 and panel
   2 get their 1800 s in this order; and M81 gets the rest of its time after them.
8. **Given** the late pair first on a list, **When** an M31 pair of 2 × 1 panels with 1800 s a panel and neither step
   nor grid is set after it at T, **Then** that pair's grid has the angle 50.7°: that of the time from T on, for the M42
   pair will only come later.
9. **Given** a list of M31 for 10,800 s, high enough only until T + 8200 s, and then the late pair, **When** it is
   started at T, **Then** M31's run goes on past T + 7671 s until it ends `too_low`, and panel 1 and panel 2 get their
   1800 s after it.

---

### User Story 6 - The mosaic's time is booked first (Priority: P1)

What a mosaic's panels need of its hours is kept for them before anything else, on its first night too, and the other
targets are planned around it. One that sinks early goes first, and ends in time for all panels.

**Why this priority**: the owner wants the night planned around the mosaic from the start. By the order alone, a target
that sinks early or is wanted all night can still leave it without its time.

**Independent Test**: `crates/finder/tests/motion/imaging_plan_booked.rs` (new).

**Acceptance Scenarios**:

1. **Given** *the plan rig by day and night*: an imaging plan over scripted parts whose clock stands at T; whose imaging
   frame is 45.1′ × 30.0′ with the long side across; whose frame's up lies 45° + 10° × h east of north for every target,
   h hours after T and every day the same again, h counting from −8 to 16; whose nights last from h = −8 to
   T + 30,000 s, the night's end, and at the same hours of every day; whose targets are high enough at every time; whose
   runs stack from 240 s after their start; and whose camera's angle is measured 60 s after the start of every run; and
   *the late pair*, `{"target":"M42","mosaic":{"columns":2,"rows":1,"grid":{"angle_deg":75,"step_arcmin":[39.3,
   21.3]}},"duration_s":1800}`, whose hours end at T + 13,929 s, **When** a list of M31 for 10,800 s, high enough only
   until T + 13,000 s, and then the late pair is started at T, **Then** M31 goes first; at T + 9729 s, to 15 s, its run
   is stopped and saved, with 0 `failures`; panel 1 and panel 2 get their 1800 s after it; the view's `expected`, asked
   at T + 120 s, has these three runs with these ends; and the same holds for M31 with `until_set` in place of its time,
   and for the late pair with as many photos as come to 1800 s in place of its time.
2. **Given** a list of M81 with `until_set` and then an M42 pair of 2 × 1 panels with 1200 s a panel and neither step
   nor grid, **When** it is started at T, the mosaic's first night, **Then** M81's run is stopped and saved at
   T + 27,000 s, to 15 s; the pair's grid then has the angle 124.0°, to 0.2°, and the steps [39.6, 22.3]; both panels
   get their 1200 s; and the view's `expected`, asked at T + 120 s, has these three runs.
3. **Given** a list of an M42 pair of 2 × 1 panels with 3600 s a panel and neither step nor grid, and an M31 pair of 2 ×
   1 panels with 900 s a panel on a grid at 55.6° with the steps [39.3, 21.3], whose hours begin at T + 742 s, **When**
   the list is started at T, **Then** the M42 pair is laid for the time until T + 10,200 s, at 59.2°, to 0.2°, and with
   the steps [39.0, 16.1], to 0.1′; its first run is stopped at T + 742 s, to 15 s; both panels of M31 get their 900 s
   next; and both panels of M42 get their 3600 s after them.
4. **Given** the M42 pair of scenario 2 alone on the list, high enough until T + 2400 s and again from T + 20,000 s on,
   **When** it is started at T, **Then** its first run is started at T + 20,000 s, to 15 s, and both panels get their
   1200 s one after another.

---

### User Story 7 - Every night takes every panel (Priority: P1)

A mosaic may be asked for over several nights. Each night then takes every panel for its time, and what a panel has is
kept, also when the list is changed in between.

**Why this priority**: it is how the owner wants to collect more light, and it leaves no hole when a night is missing.

**Independent Test**: `crates/finder/tests/motion/imaging_plan_nights.rs` (new).

**Acceptance Scenarios**:

1. **Given** *the plan rig by day and night*: an imaging plan over scripted parts whose clock stands at T; whose imaging
   frame is 45.1′ × 30.0′ with the long side across; whose frame's up lies 45° + 10° × h east of north for every target,
   h hours after T and every day the same again, h counting from −8 to 16; whose nights last from h = −8 to
   T + 30,000 s, the night's end, and at the same hours of every day; whose targets are high enough at every time; whose
   runs stack from 240 s after their start; and whose camera's angle is measured 60 s after the start of every run; and
   *the pair for two nights*, `{"target":"M42","mosaic":{"columns":2,"rows":1,"nights":2},"duration_s":1800}`, neither
   of its items `short`, **When** it is started at T, **Then** both panels get 1800 s, and the plan ends `done` at
   T + 4080 s with no alert but `plan_ended`, which every ended plan has; both items have `stacked_s` 1800,
   `nights_had` 1, `left_s` 0 and `done` false; and `window` is [T + 85,326, T + 91,577], to 15 s.
2. **Given** the ended plan of scenario 1, **When** it is carried on at T + 5000 s, **Then** it is refused with `every
   target has had its time for this night: carry the list on another night`; at T + 40,000 s both items' `left_s` is
   1800; and **When** it is carried on at T + 86,400 s, **Then** both panels get 1800 s again, by number and on the same
   targets, afterwards both have `stacked_s` 3600, `nights_had` 2 and `done` true, and carrying on once more is refused
   with today's words, `every target has had its share: plan the list again`.
3. **Given** the list of scenario 1, stopped at T + 3000 s, **When** it is carried on at T + 3120 s, **Then** one more
   run is started in that night, on panel 2, for the 1080 s that are left of its 1800; and the same holds when a new
   console has read the plan's file in between.
4. **Given** the list of scenario 1, stopped when panel 1 has ended, **When** it is carried on at T + 86,400 s, **Then**
   panel 2 is started first and panel 1 after it, though on that night panel 1 sinks at T + 91,000 s and panel 2 at
   T + 91,200 s, to be high again on the next; both get 1800 s, and afterwards panel 1 is `done` and panel 2, with
   `nights_had` 1, is not; and **When** it is carried on at T + 172,800 s, **Then** only panel 2 is started, for 1800 s.
5. **Given** the list of scenario 1, stopped when panel 2 has 1600 of its 1800 s, which is a night that counts, **When**
   it is carried on at T + 86,400 s and stopped at the same place, **Then** panel 2 got a run of 1800 s and not of 2000,
   has `stacked_s` 3200 and `nights_had` 2, both are `done`, and carrying on is refused.
6. **Given** the ended plan of scenario 1, **When** a list is set with M81 for 3600 s and then the `request` of the
   pair, **Then** both panels still have `stacked_s` 1800, `nights_had` 1 and their `saved_runs`, and M81 has nothing;
   and **When** that list is started at T + 86,400 s, **Then** panel 1, panel 2 and M81 are photographed in this order,
   and both panels are `done`.
7. **Given** the plan of scenario 2 with both nights had, **When** the pair's `request` is set again with `nights` 3,
   **Then** both panels have `stacked_s` 3600, `left_s` 1800 and `done` false; with `nights` 2 the start is refused with
   `every target has had its share: plan the list again`; with `nights` 3 and 3600 s in place of 1800, `left_s` is 3600,
   for a night had stays a night; and with another angle, step, number of columns or target, or after a start of the
   ended list from zero, they begin with nothing.
8. **Given** the pair for two nights with `subs` 10 in place of `duration_s`, **When** it has had its first night,
   **Then** both items have 10 `stacked_subs` and `left_subs` 0, and 10 again after dawn; and **Given** one with 600 s,
   panel 2 on `half` and one night, **Then** panel 2 gets 300 s, as today, and neither item has `left_s` or `nights_had`
   before its first photo.
9. **Given** the plan rig of scenario 1 and two pairs of 2 × 1 panels with 900 s a panel, M42 on a grid at 50.7° and M31
   on one at 55.6°, both with the steps [39.3, 21.3], so that M31's hours begin at T + 742 s, in the middle of the first
   run, **When** the list is started at T, **Then** panel 1 of M42 gets its 900 s in that one run, and after it panel 2
   of M42 and both panels of M31 get theirs.

---

### User Story 8 - The console says how a mosaic would lie, in every place where it speaks of one (Priority: P2)

A route answers how a mosaic would lie before anything is set, and the chat, the README and the other documents say what
a mosaic is now.

**Why this priority**: the page needs the route, and the chat plans mosaics by these words.

**Independent Test**: `crates/finder/tests/console/imaging_plan_mosaic_route.rs` and
`crates/finder/tests/mcp/imaging_plan_grid_words.rs` (both new).

**Acceptance Scenarios**:

1. **Given** *the plan rig*: an imaging plan over scripted parts whose clock stands at T, whose night ends at
   T + 30,000 s, whose imaging frame is 45.1′ × 30.0′ with the long side across, and whose frame's up lies 45° + 10° × h
   east of north, h hours after T, for every target, each of them high enough at every time, **When** `GET
   /api/imaging/plan/mosaic` is asked with `target=M42&columns=2&rows=1`, `from` T and `until` T + 1680 s, **Then** it
   answers 200 with what was asked (`target` M42, `columns` 2, `rows` 1, `from` and `until`), `grid` with the angle
   47.3, the steps [40.1, 23.3], `fixed` false and `turn_deg` 4.7, and `covers_arcmin` [80.2, 23.3].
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
   after from`; and while the frame's size is unknown, 400 with `the imaging frame's size is not known yet: solve one
   imaging frame, or give step_arcmin`. A console that runs no imaging plan answers 409 with `this console runs no
   imaging plan`.
6. **Given** the chat's tool list, **When** `set_imaging_plan` is read, **Then** its description contains `laid along
   the camera's frame as it will lie while the panels are photographed`, `a panel is photographed only while its cell
   lies inside the frame` and `the night is planned around its hours`, and no longer `spaced to meet at any
   frame angle`; its schema describes `nights`, with the words `every night takes every panel`, and `grid`, and says of
   `leave_out` that it `leaves a hole in the joined picture`; and `columns` and `rows` are still the only required keys.
   The description of `start_imaging_plan` says of a mosaic that is set again on its own grid that it `keeps what it
   has`.
7. **Given** README § An imaging plan, its line breaks apart, **Then** it contains `The panels lie along the camera's
   frame as it will lie while they are photographed`, `numbered along each row from the upper left of the camera's
   picture`, `A panel left out leaves a hole in the joined picture`, `every night takes every panel`, `at about the same
   hours`, `the night is planned around its hours`, `A mosaic that is set again on its own grid keeps what it
   has`, `mosaic_waits` and `camera_turned`; and the README has a row for `GET /api/imaging/plan/mosaic`.
8. **Given** the glossary, `PRODUCT.md` and the console tour, **Then** the entry **Panel** contains `numbered from the
   upper left of the camera's picture`, the glossary has an entry **Cell** that begins `A panel's own piece of the
   mosaic's grid`, `PRODUCT.md` and the tour contain `along the camera's frame`, and none of these three contains
   `whatever angle the frame is at`, which the README says once, of a mosaic laid while the angle is unknown.

---

### User Story 9 - The page draws the mosaic as the camera will see it (Priority: P2)

On the phone the panels stand upright and the stars lie turned behind them, as in the camera's own photos. The page says
how large the clean picture is and calls every panel by its number in the grid.

**Why this priority**: until this story the page still sends its own step of 19′, so mosaics made on it are not lined
up.

**Independent Test**: `crates/finder/web/src/laid.test.ts` (new), `crates/finder/web/src/test/mosaic.test.tsx`,
`crates/finder/web/src/rule.test.ts`.

**Acceptance Scenarios**:

1. **Given** the page of M42's mosaic and a console that answers a grid with the angle 47.3, the steps [40.1, 23.3]
   and `turn_deg` 4.7 for 2 × 1 panels, **Then** the caption reads "Mosaic of 2 panels, at least 80′ × 23′ clean",
   each panel is drawn 40.1 : 23.3 wide to high, to 2 %, the stars are drawn turned by the angle, and a mark with the
   name "North" points 47.3° clockwise from up.
2. **Given** a mosaic whose clean picture is 2° or longer, **Then** both of its sides are said in degrees: 160.4′ ×
   69.9′ is "2.7° × 1.2°".
3. **Given** a console that does not know the angle and answers the squares of 19′ at the angle 0, **Then** M42, M1, M33
   and M8 get 3 × 3, 3 × 3, 2 × 3 and 2 × 1 panels, across and down, as before this story, the caption of M42 reads
   "Mosaic of 9 panels, at least 57′ × 57′ clean", and there is no mark for north; **Given** one that answers [38.8,
   18.7] at 45°, **Then** M42 gets 2 × 3 panels, 2 across and 3 down, and M1, which fits one frame, gets 3 × 3.
4. **Given** the page before the console's first answer for this mosaic, **Then** it shows the star chart with no
   panel and no size, and its main button is off; and **When** the answer comes, **Then** the panels are there without
   a press.
5. **Given** a new mosaic, **When** it is planned for tonight, **Then** the request's `mosaic` has `columns`, `rows` and
   the lists of panels, and neither `step_arcmin` nor `grid`.
6. **Given** a list from another night whose mosaic's `request` has a `grid`, one of its panels finished, **When**
   another target is added to it on the page, **Then** the new request carries the same `grid` and leaves no panel out;
   **Given** an older list with a step of 19′, **Then** the request carries `step_arcmin` 19 and leaves out what is
   finished, as before this story; **When** the columns of a mosaic that has nothing yet are changed, **Then** the
   request carries neither; and **When** the page's offer of another night's list is taken whose mosaic, with a `grid`
   and `nights` 1, is finished, **Then** the request carries that `grid` and `nights` 2.
7. **Given** a mosaic of 3 × 3 with panel 1 left out, **When** the panel with the number 6 is photographed, **Then**
   the page calls it "M42, panel 6 of 9" while it is on, in the list and on its saved picture, whatever is finished
   before it.
8. **Given** a mosaic with panel 1 left out, **Then** the line on its page begins "One left out leaves a hole.", and
   with two left out "2 left out leave holes."
9. **Given** 400 lists made at random, now also with mosaics that are not fixed and fixed ones with a `window` that
   opens before or after the start, beside other targets, **When** the page works out the night and the console's rule
   plays it, by the order of FR-015 and with the time that FR-016 keeps for a mosaic, also for a new one whose object
   is up twice in the night, **Then** they agree to the minute on when each target begins and ends, on which one is broken off, and
   on how many panels get their time.
10. **Given** the phone of the end-to-end tests, 390 × 844 pixels, **When** their run of a list with a mosaic of two
    panels goes through, **Then** the page shows panel 1 of 2, then panel 2 of 2, and "The night is done", and the
    caption before the start contains "Mosaic of 2 panels, at least".

---

### User Story 10 - The page shows what time and nights do to the picture (Priority: P3)

The page shows how large the picture gets for the time each panel gets in a night, and how much light the nights give in
all. It offers two nights where the same light then makes a much larger picture, and says when a mosaic can go on.

**Why this priority**: the picture is right without it. With it one sees what more data costs, and what another night
brings.

**Independent Test**: `crates/finder/web/src/laid.test.ts`, `crates/finder/web/src/rule.test.ts` and
`crates/finder/web/src/test/mosaic.test.tsx`.

**Acceptance Scenarios**:

1. **Given** a night on which the frame turns by 40° while M42 is up, **When** a mosaic of two panels is opened for it,
   **Then** the page proposes the same time for each panel as for the same list with a typed step of 19′, and the
   mosaic's caption says the console's size for that time.
2. **Given** a night with room for an hour for each of the two panels of M42, **When** "Less time for each" is tapped,
   **Then** the page asks the console again, and the caption says the new size; the same goes for "More time for each".
3. **Given** scenario 2 and a console that answers a clean picture of 78.8′ × 14.9′ for 1 hour each and of 78.0′ ×
   19.6′ for half an hour each, **Then** the page offers "The same light over two nights: 78′ × 20′", for that is at
   least a quarter larger; and **When** that is tapped, **Then** the request carries `nights` 2, `duration_s` 1800 and
   both panels, the caption says the larger size, the line says "30 min a night for each panel, 1 h in 2 nights. Every
   night at about the same hours.", and "All in one night" takes it back. With 78.0′ × 17.0′ for 1 hour each it is not
   offered.
4. **Given** the two nights of scenario 3, **When** "One more night" is tapped, **Then** the request carries `nights` 3
   and still `duration_s` 1800, the size stays, the console is not asked again, and the line says "30 min a night for
   each panel, 1 h 30 min in 3 nights. Every night at about the same hours."; "One night less" goes back by one night at
   a time; a mosaic of one night has "One more night" too, without the line and without "One night less"; and one that
   has had its one night sends its `grid` with `nights` 2.
5. **Given** 400 lists made at random with mosaics over one to three nights, some of them begun on an earlier night,
   **When** the page works out the night from what the console gives as `left_s` and the console's rule plays it,
   **Then** they agree to the minute on when each target begins and ends, on which one is broken off, and on how many
   panels get their time.
6. **Given** a list that has ended after the first of a mosaic's two nights, both panels with their hour, **Then** its
   row says "1 of 2 nights", no panel is called missing, each panel's own line says "1 h of 2 h", and before dawn the
   page offers no carrying on, for `left_s` is 0; **Given** one that was stopped after panel 1 of the first night,
   **Then** the row says "Night 1, 1 of 2 panels"; and **When** another target is added to the first of them, **Then**
   the new request carries the same `grid`, `nights` 2 and both panels.
7. **Given** a list that waits for a mosaic's hours, **Then** the page says "It starts at 9:10 PM, once the camera's
   frame lies along its panels.", with the hour from `next`.
8. **Given** a list that has ended with a fixed mosaic not done, whose `window` begins at 9:10 PM tomorrow, **Then** the
   page says "M42 can go on from about 9:10 PM.", whether panels or a whole night are left; and with the alert
   `camera_turned` it says "The camera's frame lies along the panels of M42 at no hour of the next night. Turn the
   camera back, or lay the mosaic anew." in its place.
9. **Given** a list on which M81 goes from 8:00 to 9:40 PM and, after the two panels of M42, from 11:05 PM to 1:05 AM,
   **Then** M81's row of the night begins "8:00 to 9:40 PM, then 11:05 PM to 1:05 AM", and the chart has two pieces for
   it with M42's between them, both proven by a committed test; and **When** the list runs, **Then** M81's row says
   "Until 9:40 PM, then from 11:05 PM" while it is on the first time, and "11:05 PM to 1:05 AM" while M42 is on.

### Edge Cases

- **The camera is turned while nothing is photographed.** Nobody can know. The next solve shows it: before the first
  stacked photo the grid is laid anew (US3-S3), after it the panel is stopped (US4-S6). A list that is carried on takes
  a look before it ends or waits for a mosaic (US4-S7).
- **The camera is turned by a little.** The window moves by some minutes, and no word is said. Only a frame that lies
  along the panels at no hour of the next night brings the alert `camera_turned`.
- **The camera is turned by half a turn.** The frame is the same rectangle, and everything fits. Before the first photo
  the grid is laid anew, so that number 1 is the upper left again.
- **A camera whose picture is mirrored.** The numbers go by the sky, not by the mirrored picture. Everything else is the
  same.
- **A sensor taller than wide.** Across and down change places, nothing else (US2-S1).
- **A target that passes near overhead.** Its frame turns by up to half a turn in a few minutes. The cell is then that
  of 45°, and always fits.
- **A panel that the run cannot centre.** Today a run that gets no closer still stacks a target within a quarter of the
  frame's shorter side, and says so. Such a panel can leave a gap at its edge, as the README says today.
- **A long night on few panels.** The frame may turn by 70° and more. The cells get small, the page says how small, and
  the panels may no longer cover the target. There is still no gap between them.
- **More panels than a night has room for.** The time they take ends with the night, and the grid is laid for that time.
  The panels that got none go first on the next night.
- **The second of two nights never comes.** Every panel has its stack of the first night, and nothing is missing.
- **A night is cut short.** The next one takes every panel again, first those that have had the fewest nights, so that
  no panel stays empty. What is still missing after the last night can be had on one more (US7-S4).
- **A frame that hardly turns.** The window is open all night, and a panel still gets its time once a night.
- **Two fixed mosaics on one list.** The same order holds for them: the one goes first whose hours end first, and it can
  break the other one off when its hours begin. Where their hours have no room for both, the other one gets what is
  left. What is kept for the two holds off the list's other targets only.
- **A mosaic that needs more time than its hours have.** All of its hours are kept for it, on every night until it is
  done.
- **A mosaic whose panels fail.** After two failed runs in a row nothing is kept for it and the other targets go, until
  one of its runs does not fail.
- **A mosaic with hours twice in one night**, as some targets have that pass near overhead. Once the grid is fixed the
  console uses both. `window` gives one at a time, so the page's own forecast leaves the second one out until the first
  is over.
- **A list that is set by day.** The plan's forecast counts from that minute, as today, and so does the grid in the
  view. The page asks for the time from sunset, and the start lays the grid anew.
- **A mosaic of a target that one panel covers.** The page proposes 3 × 3, as today, which now covers some 116′ × 56′. A
  target just at that size, such as M8, gets 2 panels at one angle and 9 at another.
- **A half panel, or one for stars.** It counts with the time it takes.
- **The base's lean is not fitted yet.** The forecast can be some degrees off after a long move. The first solve on the
  target puts that right before the grid is fixed.
- **A wrong solve.** It can move the grid before the first photo, at most three times without a photo, or stop a panel
  after it. The next right solve puts the angle right, and the panel can go on. With nothing else on the list the list
  ends for that night. Carrying it on measures anew.
- **A new list without the mosaic.** The console forgets its grid and its light, as it forgets any list. The saved
  stacks stay.
- **A console of before this spec reads a newer plan file.** It cannot read a mosaic without a step, and comes up
  without the list. The photographs stay. This matters only when a console is put back to an older version.
- **An angle that is known only since the list was set.** It is used at the start, when the grid is laid again.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The mount's part of the console SHALL answer, for a place on the sky and a time, which way the tube's up
  lies, in degrees east of north: the way the middle of the picture moves when the tube is tilted up on its mount. The
  lean of the base that the pointing model has fitted SHALL count, and a base with none fitted SHALL count as level.
  Without a site there SHALL be no answer.
- **FR-002**: Each solved imaging frame that stores the scale, and each photo that a stack has solved, whether it is
  then stacked or not, SHALL store, when a site is known, the camera's turn: the frame's up less the tube's up at the
  solved place and the middle of the exposure, from 0° to below 360°, and that time as the time it was measured. Without
  a site the turn stored before SHALL stay. A stack's photo SHALL not change the scale. The file SHALL be written only
  when the turn differs by 0.1° or more from the one it holds.
- **FR-003**: The turn and its time SHALL be kept in `relation.json` with the scale. The turn SHALL be shown as
  `relation.turn_deg` in the imaging view, and both SHALL be forgotten whenever the scale is. A file without them SHALL
  be read as today.
- **FR-004**: The cell of a frame for a turn δ either way, at most 45°, SHALL be the largest rectangle that stays inside
  the frame turned by any angle up to δ to either side, the frame's sides each less twice the run's centring tolerance
  (1/20 of the shorter side, at least 90″). Its sides SHALL be rounded down to 0.1′ and be at least 1′.
- **FR-005**: A grid SHALL be an angle, 0° to below 360° to 0.1°, and two steps, across and down. The panels' centres
  SHALL be those steps apart along the grid's sides, on the plane that touches the sky at the object, centred on the
  object. The upper row is the one that lies farthest toward the angle, and a row begins at its end toward the angle
  plus 90°, which is the left of a picture with that angle up and east left of north. The numbers SHALL count along
  each row from there, the upper row first. An angle that rounds to 360° SHALL be 0°. Each panel's target SHALL be
  094's offset to 0.1′, the middle of an odd grid being the object itself.
- **FR-006**: A mosaic with neither `step_arcmin` nor `grid` SHALL be laid when it is set, for the time its panels take.
  That time SHALL begin with the first start that the plan's own forecast has for its kept panels that are not done, by
  the object's height alone, and last as long as these need one after another, each 240 s and what it still gets in one
  night. Where the forecast has panels of a mosaic with a fixed grid between them, it SHALL last until the last end that
  it has for them. It SHALL not go past the night's end or the time at which the object sinks too low. `nights` changes
  nothing in that. The angle SHALL be midway between the least and the greatest that the frame's up has in that time,
  read at least once a minute at the object, and the steps the cell for half their difference and 3° more. When the
  angle is unknown, or no panel is expected before the night's end, the angle SHALL be 0 and the steps the cell for 45°.
  The time a grid was laid for SHALL be kept with it until it is fixed.
- **FR-007**: `mosaic` SHALL also take `nights`, a whole number from 1 to 20 and 1 when left out: on how many nights
  each panel gets its `duration_s` or its `subs`; and `grid`, with `angle_deg` and `step_arcmin`, two numbers.
  `step_arcmin` as a whole number SHALL stay what it is in 095: a grid at the angle 0 with that step both ways. Wrong
  ones SHALL be refused with the words of US2-S8, changing nothing, and a mosaic whose kept panels could lie more than
  600′ from the object with the frame's cell for 3° SHALL be refused.
- **FR-008**: Each entry of the view's `mosaics` SHALL give `grid`: `angle_deg`, `step_arcmin`, `fixed`, and
  `turn_deg`, the difference of FR-006 without the 3°, where it is known. `step_arcmin` beside it SHALL be given only
  where it was typed. `covers_arcmin` SHALL be columns and rows times the steps. `request` SHALL be what makes the same
  mosaic: the typed step, or the grid once it is fixed, or neither. A whole number of arcminutes SHALL be written
  without a decimal part.
- **FR-009**: The plan's file SHALL keep each mosaic's grid, whether it is fixed, and whether its request gave a step, a
  grid or neither. A file without them SHALL be read as what it says: a step both ways, north up, fixed.
- **FR-010**: While nothing of a mosaic is stacked and its request gave no grid and no step, the plan SHALL lay it again
  at every start and carrying on, and whenever it is about to start one of its panels, from that time on.
- **FR-011**: A grid SHALL be fixed from the first stacked photo of any of its panels. A plan carried on, or gone on
  with after a restart, SHALL keep it. A start from zero SHALL lay it anew, unless the request gave a grid or a step.
- **FR-012**: While a run of a mosaic that is not fixed has stacked nothing, the plan SHALL compare its grid's angle
  with the one that comes out for the very time it was laid for by what is known now. Where the two lie more than 2°
  apart, or the angle was unknown when it was laid and is known now, the plan SHALL stop the run, lay the grid again and
  start the next panel at once, also while it is paused, at most three times without a stacked photo.
- **FR-013**: A panel of a grid that is fixed and was not typed as a step SHALL be started only at times at which it is
  high enough itself and the cells of all the mosaic's kept panels that are not done lie inside the frame, by the angle
  last known. In the night the list is in, all of the time until its end SHALL count; of a later night the time from
  sunset on. A cell lies inside when the frame, each side less twice the centring tolerance, holds it; the frame's up
  SHALL be read at the panel's own place, against the direction of the grid's lines there. While no angle is known,
  height alone SHALL count. Where nothing on the list can be started by all of this, and the angle has not been measured
  since the list was last started or carried on, a panel that is high enough SHALL be started all the same, by the order
  among the panels alone, so that its first solve measures it. Such a run that ends without an angle SHALL count neither
  in `runs` nor as failed nor toward a pause, and the next one SHALL begin a quarter of an hour after its end at the
  earliest; until then the list SHALL wait. What a run that ended `too_low` has closed SHALL stay closed for that night.
- **FR-014**: When, in a run of such a panel, its own cell no longer lies inside the frame, by an angle measured since
  the list was last started or carried on, the plan SHALL stop the run, save its stack and count what it stacked.
- **FR-015**: The order of the list SHALL stay 077's, among mosaics too: the target whose time ends first goes first,
  and the time of a panel that FR-013 holds for ends with its mosaic's hours. The panels of one mosaic without a typed
  step SHALL count as ending together, when the first of those that can be started ends, and SHALL go by number. When
  the hours of a mosaic with a fixed grid begin while a target that is no panel of it is being photographed, or the
  first angle measured after a start shows then that they have begun, the plan SHALL ask once which target this order
  would start now, and the one under way SHALL take part in that as long as it is high enough, however little of its
  time is left. If that is another one, and no panel of the same mosaic as the one under way, and the one under way has
  not had its share by the plan's rule, the run SHALL be stopped and saved, and its target SHALL go on later by the same
  order. A panel whose run failed SHALL wait for the other panels of its mosaic only; once two of the mosaic's runs in a
  row have failed, also for the list's other targets, as 077 says. The view's expected night SHALL follow all of this,
  without the start that only measures.
- **FR-016**: The night SHALL be planned around its mosaics, all but those with a typed step. The hours of such a mosaic
  are the times until the night's end at which one of its panels that have not had their time for the night can be
  started or photographed: by FR-013 when its grid is fixed; before that by height alone, and of that the longest
  unbroken time only. The last part of these hours that the panels still need SHALL be kept for the mosaic, for each
  panel 300 s and what it still gets in that night. Time in which none of them could be started any more SHALL not be
  kept. A target that is no panel of such a mosaic SHALL neither be started in what is kept nor go on into it, whatever
  is left of its share. What is kept for several mosaics SHALL lie side by side, and the one whose hours end first takes
  its part first. While the last two runs of a mosaic have failed, nothing SHALL be kept for it. What is kept SHALL not
  count as the end of another target's time in the order. The expected night SHALL follow this too. In it, after a run
  of a mosaic whose grid is not fixed yet and that was not broken off, the next one of its panels SHALL go next.
- **FR-017**: A run that the plan stops for FR-012, FR-014, FR-015 or FR-016 SHALL not count as failed, nor toward the
  pause after two runs without a stack, and is not the observer's act. Where it stacked nothing, it SHALL not count in
  the item's `runs` either; where it saved a stack, it SHALL end a row of failures, as any run does that saves one.
- **FR-018**: While the next start waits for FR-013 and not for a target to rise, the plan's `message` SHALL say
  US4-S3's words. When, by an angle measured since the list was last started or carried on, a panel that has not had its
  time for the night could still be started before the night's end by its height alone, and cannot by FR-013, the plan
  SHALL add one alert for its mosaic in that start: `mosaic_waits` when the mosaic has a `window`, else `camera_turned`,
  with the words of US4-S2 and US4-S6. The view SHALL give `window` for a mosaic that FR-013 holds for and that is not
  done: the present or the next time, begun within 24 hours, at which one of its panels that are not done could be
  photographed, by the angle last known, and the one of the next night once all of them have had their time for this
  one; it is left out when there is none.
- **FR-019**: The times of FR-013 and the `window` SHALL be worked out when a list is set, at every start and carrying
  on, when a grid is fixed, after every run, when the angle is first measured after a start, and when the last end of
  what was worked out has passed.
- **FR-020**: A panel's light SHALL be counted in nights. In one night a panel SHALL get its time or its number of
  photos, after any halving or quartering, or, where less than one night is left of its `nights`, that part of it. A
  night in which that is done by the plan's rule (077: less than 300 s of a time, or half of it, is missing) SHALL count
  in full, another with the part it brought. A start, or a carrying on, whose night ends no more than 12 hours after the
  night of the one before SHALL go on with that night, any other SHALL begin the next. Of a laid mosaic's panels those
  that had the fewest nights before this one SHALL go first, equal ones by number. What this night brought SHALL not
  count in that order, so that a panel that was begun is finished first when the list goes on in the same night. The
  next start, the expected night and `short` SHALL go by the night, `done` by all `nights`. Every item that is no panel
  of a mosaic, and one of a mosaic with a typed step and one night, SHALL be counted as today.
- **FR-021**: An item of a mosaic with more than one night, or with a grid that FR-013 holds for, SHALL show
  `nights_had`, to 0.01, and `left_s` or `left_subs`, what it still gets in this night or, once that is over, in the
  next, each from its first stacked photo on. The plan's file SHALL keep what they need. Carrying on, and starting a
  list that was set again by FR-022, SHALL be refused, after all other reasons that are about the list, with US7-S2's
  words when every item has had its time for the night, and with today's when every item is done.
- **FR-022**: When a list is set, a mosaic of it with the target, columns, rows and grid of a fixed one that the console
  holds SHALL keep, panel by panel, what was stacked, its nights and its runs, and a start of that list SHALL go on from
  there. With another `duration_s` or `subs` a night had SHALL stay a night. A start from zero of a list that has ended
  SHALL drop them. A list with a typed step SHALL begin with nothing, as today.
- **FR-023**: `GET /api/imaging/plan/mosaic` SHALL answer what US8-S1 to US8-S3 say for `target`, `columns`, `rows`,
  `from` and optional `until`, by the same rule as FR-006 with the time given, repeating what was asked, and SHALL
  change nothing. Without `until` it SHALL take the longest whole number of minutes in which the frame turns no more
  than 20° and the object stays high enough, up to the night's end and at most 12 hours. It SHALL refuse with US8-S5's
  words, and answer 409 with `this console runs no imaging plan` when there is none.
- **FR-024**: MCP's `set_imaging_plan` SHALL take `nights` and `grid` as the route does; no tool is added. Its
  description and schema, the README, the glossary, `PRODUCT.md` and the console tour SHALL say what US8-S6 to US8-S8
  give.
- **FR-025**: The page SHALL draw a mosaic's panels upright, in the shape of the cell, over stars turned by the grid's
  angle, with a mark for north where the angle is not 0. It SHALL take grid and size from the console, keep no rule of
  its own for them, and say the size as US9-S1 and US9-S2 do.
- **FR-026**: The page SHALL propose as many panels across and down as cover seven eighths of the target along the
  frame's own sides, with the console's cell for up to 20° of turn: n panels cover n steps and, beyond the outer cells,
  the frame's shorter side less twice the centring tolerance less the step, at least twice the tolerance. That leaves
  the counts of today's squares what they are. It SHALL propose at most four each way, and for a target that one panel
  covers 3 × 3, as today.
- **FR-027**: For a mosaic that the console has, the page SHALL send back the step or the grid that its `request` has,
  and its `nights`. With a grid it SHALL leave no panel out for being finished, for the console keeps count; with a step
  it SHALL do as today. For a new mosaic, and one whose columns or rows were changed, it SHALL send neither. Where it
  offers the list of another night to be done again, it SHALL ask one night more for a mosaic on its grid that is
  finished.
- **FR-028**: The page SHALL call a panel by its number in the grid and the number of the grid's places, wherever it
  names one.
- **FR-029**: The page's own forecast SHALL follow FR-013, FR-015 and FR-016 with the `window` that the view gives, and
  today's order for all else; the panels of a laid mosaic that is not fixed go by number. A mosaic with a typed step
  SHALL be taken west first, as today.
- **FR-030**: How long the page proposes for each panel SHALL stay as it is today. Whenever that length, the columns or
  the rows change, the page SHALL ask the console for the time the panels then take, and SHALL say the size for it.
- **FR-031**: The page SHALL let the number of a mosaic's nights be chosen, from 1 to 20. That SHALL change neither
  the time a panel gets in a night nor the picture's size. For one night it SHALL offer two with half the time on
  each, where that is at least 10 minutes for each panel and the console's clean picture for it is at least a quarter
  larger in area, and SHALL take that back with one press. It SHALL say what US10-S3, US10-S4, US10-S7 and US10-S8 give.
- **FR-032**: The page's own forecast SHALL give each panel what its `left_s` or `left_subs` says, and offer carrying on
  only while an item of the list has something left for the night or the next one has begun. What the page says of a
  panel's time SHALL count all nights, and a mosaic's row SHALL say what US10-S6 gives. A target that is photographed
  before and after a mosaic SHALL be shown with all of its times, as US10-S9 says.

### Key Entities

- **Camera's turn**: how the imaging camera's up lies against the tube's up, in degrees, and when that was measured.
  Kept with the imaging scale.
- **Grid**: an angle on the sky and two steps, on which a mosaic's panels lie. Laid by the console, fixed by the first
  stacked photo.
- **Cell**: a panel's own piece of the grid, as wide and high as the two steps.
- **Nights**: on how many nights every panel of a mosaic gets its time. They set its light, not its size.
- **Window**: the mosaic's hours, in which its cells lie inside the frame, by night, and a panel is high enough.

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
- The imaging camera looks where the tube looks. One that looks x beside it, along the horizon, changes the angle by x
  times the tangent of the altitude from one place to another: by a degree at most for half a degree and 60° high. That
  is within the 3°.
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
  implements: [FR-010, FR-011, FR-012, FR-017]
  concurrent_with: []
US4:
  depends_on: []
  depends_on_merged: [US2, US3]
  consumes: {US2: [crates/finder/src/imaging/plan/grid.rs::Grid], US3: [crates/finder/src/imaging/plan.rs::Plan]}
  implements: [FR-013, FR-014, FR-018, FR-019]
  concurrent_with: []
US5:
  depends_on: []
  depends_on_merged: [US4]
  consumes: {US4: [crates/finder/src/imaging/plan.rs::MosaicView]}
  implements: [FR-015]
  concurrent_with: []
US6:
  depends_on: []
  depends_on_merged: [US5]
  consumes: {US5: [crates/finder/src/imaging/plan/rule.rs::next_among]}
  implements: [FR-016]
  concurrent_with: []
US7:
  depends_on: []
  depends_on_merged: [US6]
  consumes: {US6: [crates/finder/src/imaging/plan/rule.rs::kept]}
  implements: [FR-020, FR-021, FR-022]
  concurrent_with: []
US8:
  depends_on: []
  depends_on_merged: [US2, US7]
  consumes: {US2: [crates/finder/src/imaging/plan/grid.rs::lay], US7: [crates/finder/src/imaging/plan.rs::ItemView]}
  implements: [FR-023, FR-024]
  concurrent_with: []
US9:
  depends_on: []
  depends_on_merged: [US8]
  consumes: {US8: [crates/finder/src/imaging/routes.rs]}
  implements: [FR-025, FR-026, FR-027, FR-028, FR-029]
  concurrent_with: []
US10:
  depends_on: []
  depends_on_merged: [US9]
  consumes: {US9: [crates/finder/web/src/laid.ts, crates/finder/web/src/mosaic.ts]}
  implements: [FR-030, FR-031, FR-032]
  concurrent_with: []
```

Ten stories, one after another. US2 to US8 write `plan.rs` or the README after the one before, US9 shows what US8
answers, and US10 changes the files of US9.
