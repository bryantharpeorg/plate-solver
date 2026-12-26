# A mosaic lines up with the camera

Plan of 2026-12-26. The owner said yes to it the same night; nothing is built. It replaces decision
D1 (a) of [spec 095](../../specs/095-an-imaging-plan-takes-a-mosaic/spec.md). Code was read at
`e6f49080`; paths are under `crates/finder/`.

## In short

**The fault.** The console lays panels east-west and north-south, 19′ apart, so that they meet however
the camera is turned. The camera sits at another angle, so the joined picture is a staircase and a third
of it is cropped off.

**The fix.** The console works out how the camera's frame will lie on the sky while the panels are
photographed, lays the grid along the frame's sides, and overlaps the panels only as much as the sky's
turning needs.

**What you get.** Two panels of M42 like the first ones give a clean picture of 55′ × 44′ in place of
44′ × 34′: 62 % more from the same photos, with 4 % cropped in place of 32 %. M42 whole takes 6 to 8
panels in place of 9. There is no new question to answer.

**What it can't do.** Near due south M42's frame turns 20° an hour, and no layout undoes that. Two
panels of an hour each, back to back, gain 15 % at best. Shorter panels, or the same hours on two
nights, gain far more.

**After a first review** of the spec, on the same day, the rule keeps more to spare: 3° of turn and the 1.5′ of
centring. The clean picture gets about a tenth smaller for it, and no thin gap is left. "The rule" below is the
stricter one. The comparison, the trials and the minutes were calculated before that, and say so.

**What it costs.** Today much of the picture is in two panels and gets the light of both; with less
overlap, less of it does. And a panel that is left out leaves a real hole.

## The rule

Each panel has a **cell**, its own piece of the grid. Three sentences settle everything:

1. **Laying.** The grid lies as the frame will lie in the middle of the time its panels take in a night,
   and a cell is the largest rectangle that stays inside the frame, with 1.5′ to spare for centring, however the
   frame turns in that time and 3° more either way.
2. **Photographing.** A panel is photographed only while its cell lies inside the frame with that much to spare.
   The time its panels need in those hours is booked first, and the night is planned around it.
3. **Nights.** Every night takes every panel, each for the time it was given. The hours of one night set how
   large the picture gets, and each further night adds light.

For the 45.1′ × 30.0′ frame, by how far it turns either way from the middle:

| Turn either way | 0° | 2° | 5° | 10° | 15° | 20° | 30° | 45° |
|---|---|---|---|---|---|---|---|---|
| Cell, arcminutes | 41 × 25 | 40 × 24 | 39 × 22 | 39 × 19 | 39 × 16 | 34 × 15 | 25 × 16 | 19 × 19 |

The last column is today's layout. So "angle unknown" is no special case, only 45° either way, and
that is all that stays of today's layout. An equatorial mount is the first column.

The 3° are for a forecast that is a little off and a start that is some minutes late. The rule first had none, and
the second sentence used the whole frame without the 1.5′. The review showed that two panels off their places at
the two ends of such a time can leave a gap 3′ wide.

### Compared by calculation

This was calculated with the rule's first form, with nothing to spare. The stricter one gives about 4 to 5 % less clean
picture for short panels and up to 10 % less for long ones, and the order of the four stays.

Clean picture in square arcminutes: what is in every photo of at least one panel. **A** is today. **B**
lies along the camera's sides at the start, with a tenth of overlap. **C** lies along them at the middle
angle, always 38′ × 25′. **D** is the rule. Two panels can lie side by side / end to end. A star marks
gaps in 9 % or more of tries, with panels up to 1.5′ off centre.

| Case | Panels | Turn | A | B | C | D, the rule | Cropped, A → D |
|---|---|---|---|---|---|---|---|
| The first M42 pair, 6 photos each | 2 | 2° | 1496 | 2446 / 2408 | 2358 / 2307 | **2429 / 2408** | 32 % → 4 / 7 % |
| An hour each, ending 1 h before due south | 2 | 26° | 1663 | 1397* / 1467 | 1567* / 1742 | **1664 / 1760** | 20 % → 19 / 24 % |
| An hour each around due south | 2 | 40° | 1230 | 1169* / 993 | 1267* / 1418 | **1315 / 1415** | 36 % → 27 / 37 % |
| The same, one panel a night, same hour | 2 | 20° | 1191 | 1246* / 1450 | 1600* / 1869 | **1831 / 1888** | 37 % → 11 / 15 % |
| 3 × 3 of 20 min on a large nebula, one night | 9 | 43° | 4760 | 3395* | 5345* | **5694** | 18 % → 19 % |
| The same, three a night at the same hours | 9 | 11° | 5274 | – | – | **8960** | 6 % → 6 % |

D leaves no gap worth the name (at most 0.3 square arcminutes). C does as well for two panels end to
end, but elsewhere its gaps reach 15. Trying every place for two panels found at most 4 % more than D.

### Tried on the telescope

On 26 December M42 was photographed again as a pair, forty minutes after the first one. This time the
panels were two typed sky positions, 25′ apart along the camera's short side, at the angle calculated by
hand for the middle of the pair, with 6 photos on each. Both pairs, measured the same way from the joined
pictures:

| | Clean picture | Square arcminutes | Cropped | Calculated above |
|---|---|---|---|---|
| The console's layout | 44′ × 33′ | 1445 | 35 % | 1496, 32 % |
| Along the camera | 55′ × 45′ | **2428** | 2 % | 2429, 4 % |

That is 68 % more from as many photos, with no gap. Worked out a second way, from the photos' own solves
alone, it is 2413 against 1443. By those solves the second panel lay 25.1′ along the short side from the
first and 0.6′ to the side, and the middle of the pair at 54.0°, 1.7° past the calculated 52.3°.

This proves the layout for short panels. The console's own calculation of the angle is still to be built
and proven.

**Long panels.** The same night M42 was photographed as a pair once more, 48 minutes on the first panel and
an hour on the second, one after the other: 168 of 187 and 202 of 238 photos kept, 77 minutes of light.
The frame turned 16° during the first and 15° during the second, about 32° in all. The panels lay 21′ apart
along the short side. That is not the rule, which takes 16.7′ for so much turn.

The joined picture has a clean rectangle of 42.5′ × 44.1′ = 1871 square arcminutes, 18 % cropped. **That
counts every spot that any photo reached.** A stack keeps the outline of its first photo, and while the
frame turns, fewer and fewer photos reach its corners: one in 15 to 20 there, with 3 to 5 times the noise.
The calculations above count only what is in every photo. For two short panels the two ways agree. For long
ones they do not, so here are both, calculated for these two panels:

| Clean, square arcminutes | In every photo | Reached by any photo |
|---|---|---|
| As photographed, 21′ apart | 1568 | 1908 (measured: 1871) |
| The rule, along the short side, 16.7′ | 1512 | 1746 |
| 25′ apart, as first meant | 1398 | 1929 |
| Today's, north-south, 19′ | 1490 | 1655 |

- **The calculation holds**: 2 % from the measured size, and 17 % cropped against 18 %.
- **With this much turn the rule gains little over today's layout**: 1512 side by side or 1576 end to end,
  against 1490 north-south or 1389 east-west. Two short panels gained 68 %. What helps a long mosaic is less
  turning: shorter panels, or a second night at the same hours. "How long a panel" below says how much.
- 21′ gives 4 % more than the rule's 16.7′, but leaves a gap of up to 5 square arcminutes in 17 % of tries with
  panels up to 1.5′ off centre. The rule leaves none.
- A stack does not save how many photos reached each spot. So a trial with long panels has to calculate it
  from the solves, and not only look for light.

## What happens when

- **How the angle is known.** At each solved photo the console keeps how the camera is turned against
  the tube. That stays the same until someone turns the camera. The mount's part of the code adds how
  the tube lies on the sky at a place and time. On the first mosaic this matched two stacks to 0.2°.
- **The list starts late, or the camera was turned since.** Until a mosaic's first photo is stacked, its
  grid is laid again at each start. If that panel's first solve shows its cell outside the frame, the
  grid is laid anew and the panel begun again. From the first stacked photo on, the grid stays for good.
- **Carried on, or another night.** Nothing special: a panel waits until its cell is inside the frame
  again. On an alt-az mount that is at about the same hours, four minutes earlier each night. Other
  targets on the list go meanwhile.
- **The camera is turned in the middle of a mosaic.** Its cells may then never fit. The list says so
  ("The camera has been turned since. Turn it back, or lay the mosaic anew") and goes on to the rest.
- **Nothing solved yet.** With only the angle unknown, the grid begins as today's and is laid again after
  the first solve. With the frame's size unknown, a mosaic is refused, as now.
- **An equatorial mount.** The angle hardly changes, cells are as large as they get, and they always fit.

## How long a panel

Two panels of M42 around due south, one after the other, the better way round, by the rule's first form:

| Minutes each | 10 | 20 | 30 | 45 | 60 | 60, half of it on each of two nights |
|---|---|---|---|---|---|---|
| Today | 1352 | 1331 | 1300 | 1260 | 1230 | 1300 |
| The rule | 2274 | 2056 | 1865 | 1632 | 1408 | 1865 |

Today the page shares out the time the night has (`eachOf`, `web/src/several.ts:86`), which turns the
frame most. **It should propose what keeps the mosaic within 20° of turn**: for this pair about half an
hour each, 43 % more clean picture than today. Longer stays a tap away, and the size of the clean
picture shrinks as you tap. Where it shrinks much, one line offers the other way, for a tap: "The same
light over two nights: 78′ × 20′". Objects that pass near overhead are best taken early: M45's frame
turns 5° an hour or less until two hours before due south, and very fast at its highest.

## On the page, at phone size

- **The grid stays upright and the stars turn behind it**, with a small mark for north. It then looks as
  the camera's own photos do, and the panels stay easy to tap. Cells are 40 : 23, no longer square.
- The caption reads "2 panels, at least 80′ × 23′ clean": panels times cell, which is always there. The
  clean picture itself came out 16 to 24 % larger.
- **How many panels** the whole target takes, counted the page's way, the camera 45° from north:

| | M42 | M31 | M33 | M45 | NGC 7000 |
|---|---|---|---|---|---|
| Today | 9 | 35 | 6 | 25 | 25 |
| Turning 5° / 10° either way, first form | 6 / 8 | 12 / 16 | 4 / 4 | 12 / 15 | 12 / 15 |

  The page proposes at most four a side, so today it cuts the largest three short.
- The page asks the console for the grid and drops its own copy of the rule (`stepOf`,
  `web/src/mosaic.ts:41`).

## Names, chat, API and older lists

- **Names.** People read "M42, panel 1 of 2" everywhere. Panel 1 is the upper left of the camera's
  picture. The telescope is still sent to an offset such as `M42 9.8' E 7.7' S`, which spec 094 already
  takes, to 0.1′.
- **Request**, the same in the API and in MCP's `set_imaging_plan`: `mosaic` keeps its keys and gains
  `nights` (1 if left out), on how many nights each panel gets its time. The view adds `grid`: `angle_deg`, `step_arcmin` for both sides, and whether
  it is fixed. Once it is, the kept `request` carries it, so a list set again gives the same panels.
- **Older lists** each carry a `step_arcmin`, and that is read as what it was: a grid with north up and
  that step both ways. Mosaics already begun keep their places and can be carried on.
- **New route.** `GET /api/imaging/plan/mosaic` (target, columns, rows, from, until) answers the grid,
  the clean size and the turn, and sets nothing. The page draws from it.

## Decisions for you

The owner's answers of 26 December are under each. On the third the owner chose the other way.

1. **Replace the any-angle spacing you chose on 12-22 (D1 (a)) by this rule?** *Yes.* What spoke
   against it then still holds: such a mosaic wants the same hours each night.
2. **When the frame has turned too far for a panel, wait for the same hours, or go on and accept a
   gap?** *Wait.* The list says until when, and takes its other targets meanwhile. The cost: with nothing
   else on the list the telescope stands idle. The owner: no gaps.
3. **Should the page propose shorter panels for a mosaic (20° of turn in all)?** Recommended: yes. The owner:
   *no*. "yes, i know the picture would get smaller because of this, but i'd rather that with more data".
   So the page goes on sharing out all the time the night has, and shows the size.

**How much overlap.** The owner: "more overlap, more data, less fov is what i want. less overlap, more data
leads gaps. i dont want that". That is the rule above: the longer the panels take, the more they overlap, and
every spot of the cells is in every photo of its panel. Two panels of M42, one above the other:

| Turn in all | Overlap | Clean for sure |
|---|---|---|
| 2° | 6′ | 40′ × 48′ |
| 20° | 11′ | 39′ × 37′ |
| 33° | 15′ | 39′ × 29′ |
| 40° | 15′ | 34′ × 29′ |

**Several nights.** This plan first gave each night some of the panels. A night that never came would then
have left holes. The owner, asked whether every night should take all of them: "Yes, change it". The picture is a
few per cent smaller for it. Two panels of M42 around due south, one above the other, for a site at 40° north:

| Plan | Light for each panel | Clean for sure |
|---|---|---|
| One night, 2 hours each | 2 h | 25′ × 32′ |
| Two nights, 1 hour each | 2 h | 39′ × 30′ |
| Three nights, 1 hour each | 3 h | 39′ × 30′ |
| Two nights, and the second never comes | 1 h | 39′ × 30′ |

**What goes first.** The review found that another target can hold the telescope until the mosaic's hours are
over, on every night alike. The owner: "shouldnt a viewing plan, auto populate mosaic time into its schedule for
the night so that it plans around it from the start?" So the time the panels need is kept for them at the end of
the mosaic's hours, before anything else is planned. A target that is up all night comes before and after the
mosaic. One that sinks early goes first, and ends in time for all panels. On a mosaic's first night the same
holds: until its first photo it can be taken whenever it is high enough, and the last part of that time is kept
for it.

[Spec 101](../../specs/101-a-mosaic-lines-up-with-the-camera/spec.md) holds where it differs from this plan.

---

# Details for the builder

| Part | Now | Change |
|---|---|---|
| Camera's turn | `relation.json` keeps each solve's scale (`src/imaging/relation.rs:750`, called at `solving.rs:838`). Its `angle_deg` (`relation.rs:375`) is against the *finder camera*, so it won't do | Keep "frame's up less tube's up" beside the scale |
| Tube's up on the sky | `parallactic` is private to `src/nudge.rs:218`. The pointing model knows what a tilted base adds (`src/model.rs:352`, by `inverse` 394 and `predict` 381, less its `camera` term) | One function in the mount's code: tube's up, east of north, for a place and time. A base 4° out of level moves it by several degrees, so the fitted tilt counts. An equatorial mount will answer a constant |
| What the plan may ask | `frame_shorter_arcmin` (`src/imaging/plan.rs:224`, `plan/console.rs:351`) | Both sides, and the frame's angle for a target and time. Nothing under `src/imaging/` works out field rotation, as [the imaging plan](2026-11-15-specs-030-037-imaging.md) asks |
| Grid | `step_arcmin` and `panels` (`src/imaging/plan/mosaic.rs:65`, `163`) | One form: an angle and two steps. Today's is angle 0 with equal steps. The time the panels take comes from the plan's own forecast by altitude, each panel with what it gets in one night |
| Window | `spans` holds when a target is high enough (`plan/rule.rs:100`, filled at `plan.rs:1196` and `1347`) | Also when the cell is inside the frame with the 1.5′ to spare; one window for all of a mosaic's panels that are still to be had. A run must end with its window: today `next` asks for all the time left (`rule.rs:236`) and only altitude cuts it |

With turn δ (at most 45°) and the sides less 3′, L and S: if S > L·sin 2δ, the cell is
(L cos δ − S sin δ)/cos 2δ by (S cos δ − L sin δ)/cos 2δ; else S/(2 sin δ) by S/(2 cos δ). Brute force
found none larger at five angles.

**Stories**, in a new spec under the next free number, in this order, each under the usual size line:

1. The console knows how the frame lies: camera's turn kept, tube's up answered. About 20 KB.
2. The grid lies along the frame: cell, `grid`, `nights`, view, file, older lists. About 35 KB.
3. A grid follows the camera until its first photo, and a panel waits for its window. About 35 KB.
4. The route, MCP's words, README, glossary, `PRODUCT.md`, console tour. About 25 KB.
5. The page. About 45 KB; if it grows, split off the proposed length and the two nights.

**Requirements amended:** 095 FR-001 to FR-004 (story US1) and FR-007 (US3). They are landed, so changing
their text makes the factory build them again unless the squash commit on `main` settles them: its title
settles one story, one `Rescue:` line another. These two fit one pull request. 098 types its step and
stays, but its note on what a left out panel leaves no longer holds, nor does the page's hint on it.

**Tests that change**

- `tests/console/imaging_plan_mosaic.rs`: 04 (steps 19, 25, 40, 60 from the short side) becomes the cell
  table; 05 (no step given) expects the laid grid; 06 (the view) gains `grid`. The rest type 19 and stay.
- `tests/mcp/imaging_plan_mosaic.rs`: 02 (tool words), 04 (README: "whatever angle the frame is at",
  "north-east corner"), 05 (glossary), and the test of `PRODUCT.md` and the tour.
- Page: `mosaic.test.ts` (spacing, panels per target), `rule.test.ts` and `several.test.ts` (windows, and
  page against console on 400 lists), `test/mosaic.test.tsx` (caption, proposed time), `e2e/lists.spec.ts`.
- New: the cell against brute force; every cell inside the frame at both ends of its time; a grid laid
  again before the first photo and never after; a second night that waits; a camera turned midway.

**Proof on the simulator.** Its sky turns, and its imaging camera can be turned (`angle_deg`,
`crates/simulator/src/imaging.rs:137`). Run a pair with the camera at 45°, one begun late, one over two
nights. From the saved stacks' own solves, work out clean picture, crop and gaps, and compare them with
the page's words. A tilted base moves where the simulated tube points but does not turn its picture
(`mount.rs:220`, `sky.rs:109`), so unit tests on vectors prove the tilt.

**Proof on the telescope.** The M42 pair again, 6 photos each. Pass: frames within 2° of the forecast, at
most 10 % cropped, no gap. Then half an hour each, then a second night carried on.

**Risks**

- Waiting looks like a fault. The list must say what it waits for and until when.
- Before the base's tilt is fitted, the forecast can be many degrees off after a long move. The first
  solve on the target puts that right, before the grid is fixed.
- The page works out its own timetable, so it must take the windows from the console. The 400 lists
  guard that.
- The figures are my own calculation with ideal frames. Clean areas are good to about 2 %.

---

# Four small faults, separate from the layout

| Fault | Cause | Smallest right fix | Lands |
|---|---|---|---|
| **F7** A list carried on puts the telescope away though "Leave it" was chosen | `carry_on` (`src/imaging/plan.rs:1164`) starts from a new state, whose `rest_at_end` is true (`696`), and copies items and camera but not the choice | Copy it, beside line 1176. Amends 095 FR-005 (US2, a rescue line), README line 2888 and `tests/console/imaging_plan_carry_on.rs:158`, where true becomes false and the rest after it goes. The page's way round it (`setGoing`, `web/src/actions.ts`) can go | By itself, first |
| **F8** The page numbers panels in the order taken, MCP by their place in the grid | `placeOf` (`web/src/mosaic.ts:265`) counts finished panels; MCP gives `panel.number` | The page says the grid's number. With one window for all panels the console takes them in that order, since equal ends go in list order (`plan/rule.rs:230`) | With the layout |
| **F10** During a focus check the page flips between the finished picture and the new photo | `justFinished` (`web/src/done.ts:306`) drops the old picture only while the current frame has a preview, and it has none while the next is taken | Drop it too once a photo begun after the run started has come in. The page already keeps that photo (`web/src/stages/Shoot.tsx:109`) | By itself |
| **F11** The time left counts up between photos | The pace is time so far over photos so far (`web/src/guide.ts:1645`), so it grows each second until the next photo | Take the pace up to the last photo that came in, and count down from there | By itself, with F10: both need that photo's time |

I found no requirement that F10 or F11 amends. Each needs one new page test: no flip between two photos,
and one second less each second.
