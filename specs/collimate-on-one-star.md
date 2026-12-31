# Collimate the main mirror on one star

Asked for by Bryan on 2026-12-31. It replaces the old draft 090 (pull request 607, closed the same day), which read fields of real stars.

## What it is for

A small artificial star about 100 m away stands still, so the telescope can be collimated before dark. The observer sets the secondary with a red dot
laser first, so that the dot falls on the centre mark of the main mirror. Then the camera looks at the artificial star out of focus, as a ring of light, and the
page says how far the main mirror's axis still misses the middle of the picture and whether the last turn of a knob helped. The same check
shows how good the laser's own collimation was.

It is an optional row on Start, for a night with a camera. Nobody has to use it, and nothing waits for it.

## How a ring shows it

The main mirror is a paraboloid with no coma corrector. A star is free of coma only where the mirror's axis meets the sensor. Anywhere else,
coma moves the ring's light against its rim, by an amount and in a direction that give the distance to that place.

- `F` is the focal length over the aperture. Places are in mm on the sensor from its middle, x to the right and y down in the photo.
- `p` is the middle of the circle fitted to the ring's outer rim, and `w` the ring's width. `s` is the middle of the circle fitted to its inner shadow, and `e` is
  the shadow's radius over the rim's. `L` is the middle of the ring's light.
- **The axis as the shadow shows it**: `b = p − (p − s) · 16F² / (3 · (1 − e²))`.
- **The axis as the light shows it**: `a = p − (p − L) · 16F² / (2 − e²)`.

One ring alone is not enough. The secondary's shadow never sits quite in the middle, the telescope's shroud can cut the ring, and one side of it can be brighter. Each of these moves `s` or `L` too. But they
belong to the mirror's opening, so what they add grows with the ring's width and turns round on the other side of focus. Coma does neither. So the star is read once on each side:

- With `b₁`, `w₁` on the first side and `b₂`, `w₂` on the other, **the lean** is `k = (b₁ − b₂) / (w₁ + w₂)`, a vector.
- From then on, on the other side, **the mirror's axis** is `b + k · w`. The light has a lean of its own, from `a₁` and `a₂` in the same way, and serves as a cross-check.
- **How far off** the mirror is: the distance of the axis from the sensor's middle.

Both factors come from third-order coma: light from the point `ρ` (0 to 1) and angle `ψ` of the mirror lands `(h/16F²) · ρ² · (2 + cos 2ψ)` along the line
from the axis to the star and `(h/16F²) · ρ² · sin 2ψ` across it, with `h` the star's distance from the axis. They hold on both sides of focus.

What was computed for the telescope this is for (1800 mm, 406 mm, 4.78 µm pixels), by ray tracing and on drawn rings, and not yet measured on it:

- A centred mirror reads 0 at every distance of the star. One that is off reads about 2% low with the star at 100 m and 6% low at 30 m. So there is no setting for
  the distance.
- On drawn rings with a shifted shadow, light that rises by 14% from the middle to one side and a cut rim, all at once, one side alone is wrong by 1.5 mm (shadow) and 4.5 mm (light). Both sides together are within 0.1 mm and 0.25 mm.
- Thirty photos of 52 Cygni from 2026-12-19, all on one side of focus, show why this matters. Light and shadow disagree by 2 to 3 mm, the ring is brighter at the top right, and its rim has a straight cut
  that 13 of the 72 directions meet. From one photo to the next a reading scatters by about 0.5 mm.
- When the axis moves 1 mm, the star's picture moves about 2 mm the same way.
- The focuser has to go out about 33 mm further than for the sky at 100 m, 67 mm at 50 m and 115 mm at 30 m.

## Rules

1. The check judges the main mirror only. It never asks for a change to the secondary, which the laser has set.
2. It never names a knob or a side of the mirror. It doesn't know where the knobs are.
3. It never moves the telescope and never turns tracking on or off by itself. An artificial star stands below what the motors may be sent to, so the telescope is pushed by hand.

## The ring's measure

A new pure module, `crates/finder/src/imaging/collimation/ring.rs`. It takes a `Plane` of `crates/finder/src/imaging/focus/star.rs`, which sums each 2 × 2 cell of a
colour sensor, and answers a ring or the reason there is none. It keeps no state and reads no clock.

- **R1. Find it.** The ring is the brightest thing in the photo when the photo is averaged over squares of about the ring's size, tried from 8 to 256 cells wide. It
  counts when it stands at least 20 times above the scatter of the background at that size. Otherwise the answer is `no_star`.
- **R2. The light's middle, `L`.** It is the centroid within 1.3 rim radii, less the background, which is the median between 1.6 and 2.2 rim radii. Middle and radius follow
  each other until they stand still; the radius for this step is 1.4 times the light's root mean square distance from its middle.
- **R3. Rim and shadow.** Along 72 directions from `L`, each averaged over its own 5° wedge, the rim is where the light falls to half of its level in the ring going out, and the shadow is
  where it falls to half going in. A circle is fitted to each by least squares, three times over, each time leaving out the points further off it than three times the usual, so that a straight cut in the rim doesn't pull it. The rim needs 60 of the 72 directions. The shadow needs
  60 too, and a middle darker than half the ring's level.
- **R4. When there is no reading.** `too_small`: the rim's radius is under 12 cells. `too_large`: the ring is over 1.6 mm across. `edge`: the ring's middle lies within
  1.3 rim radii of the photo's edge. `unclear`: too few directions have a rim or a shadow, so it may be no ring at all. `too_bright`: over 2% of the ring's cells are saturated. The order
  is `no_star`, `too_small`, `too_large`, `edge`, `too_bright`, `unclear`.
- **R5. The answer** for a ring: `p`, `w`, `a` and `b` in mm, and the ring's level as a share of full scale.

## The check in the console

- **R6. What it needs.** A new console flag, `--aperture-mm`, beside `--focal-length-mm` in `crates/finder/src/main.rs`, with the same checks of its value. `AppState` takes it as
  `with_aperture_mm`. The check is offered only when both flags were given.
- **R7. Routes.** `POST /api/imaging/collimation` with `{}` starts it, and `DELETE /api/imaging/collimation` stops it and answers once the camera is free and its settings are back. Both answer
  the imaging view, as the focus aid's routes do. A DELETE with nothing running changes nothing. A start is refused in this order: the imaging camera is not `ready`, with the words of the
  focus aid; one of the two flags is missing, 409 `the collimation check needs --aperture-mm and --focal-length-mm`; it is running, 409 `the collimation check is already running`; a photo is in
  progress that no lease guards, 409 `an exposure is in progress`; another holder has the camera or a plan runs, with the words of `Imaging::lease()`. An imaging solver is not needed.
- **R8. The camera.** The check holds the lease as `the collimation check`. It takes whole-sensor photos with the purpose `collimation`, one after another until it is stopped. Binning is 2 when the camera offers
  it and its pixels are under 6 µm, otherwise 1. Gain, offset and cooling stay as they are. Before the first photo it remembers exposure, binning, region and `save_at_node`, and it puts
  them back at the end as the focus aid does, also when it fails. `save_at_node` is off meanwhile. Each photo's file is removed once the next one is saved, as the focus aid does,
  and the last one stays.
- **R9. Exposure.** It starts at 100 ms, held to the camera's range. After each photo: `too_bright`, or a ring above 60% of full scale, halves the next one. `no_star`, or a ring under 25%, doubles it, up to 2000 ms.
  A photo is still read when its exposure is about to change.
- **R10. Settled.** The console keeps the last five rings since the star last moved. They are settled when there are at least three, all their `p` lie within 0.15 mm of the median `p`, and all their `w` within a tenth of the median `w`. The settled `a` is
  the median of their `a`, x and y each by itself, and so are `p`, `b` and `w`. A photo with no reading empties the list. So does a ring over 0.3 mm from the median `p`, or over a tenth from the median `w`, which then becomes the
  first of a new list. The star is `moving` when each of the last six photos had a ring, none settled, and their `p` lie more than 0.3 mm apart. Until then it is `settling`.
- **R11. Both sides.** `side` goes through three values.
  - `first`: nothing is known yet. The latest settled ring is the first side.
  - `other`: a photo was `too_small` after the first side had settled, so the focuser is on its way through focus. When the star settles again, that is the other side: both leans are worked out, and `side` becomes `both`.
  - `both`: every settled reading is corrected by the leans. A `too_small` photo here means that the focuser is going through focus again. The leans, the steps of R12 and everything measured are forgotten, and `side` is `first`.

  The console can't see which way the focuser was turned. Somebody who turns back to the side they came from gets leans of about zero and an axis that is off by what they should have corrected. Light and shadow then mostly disagree, which R13 catches, but not when both are wrong the same way. So the page says plainly which way to go on (R25).
- **R12. Steps.** With `side` at `both`, the console keeps two settled places of the axis, `before` and `now`. The first one fills `now`. While the star stays settled, `now` follows its median. When it settles again after the list was
  emptied, and the new axis lies 0.3 mm or more from `now`, the old `now` becomes `before`. If it lies nearer, `before` stays. So pushing the telescope, which moves the star and not the axis, is no turn of a knob.
- **R13. Good, and what to do.** A reading is `uneven` when the corrected `a` and `b` lie more than 1.0 mm apart. The mirror is good when its axis is at most 1.0 mm off and the reading is not uneven. `advice` is worked out while settled, from `before` and `now` alone. With
  `d = now − before`, `u = d/|d|` and `t = −now · u`, the distance still to go in the direction of the last turn:

  | Case, the first that fits | `advice` |
  |---|---|
  | `side` is `first` | `{"do": "through"}` |
  | `p` is further from the middle than half the sensor's shorter half side | `{"do": "centre"}` |
  | the reading is uneven | `{"do": "uneven"}` |
  | good | `{"do": "lock"}` |
  | there is no `before` | `{"do": "turn"}` |
  | `t` is less than a quarter of the length of `now`, either way | `{"do": "other"}` |
  | `t` is positive | `{"do": "on", "times": …}`, `t` over the length of `d` |
  | `t` is negative | `{"do": "back", "times": …}`, `−t` over the length of `d` |

- **R14. The view.** `ImagingView` gets `collimation`, present only while the camera is `ready` and both flags were given. It is `{"state": "idle"}` until the first start. After that:

  ```json
  {"state": "running", "since": 1798750000.0, "exposure_ms": 100.0, "photos": 7, "frame_id": 41,
   "reading": "settled", "side": "both", "star": {"x_mm": 0.4, "y_mm": -0.2, "across_mm": 0.72},
   "axis": {"x_mm": 1.3, "y_mm": -0.9}, "off_mm": 1.58, "good": false, "good_within_mm": 1.0,
   "advice": {"do": "on", "times": 1.4}}
  ```

  `state` is `running` or `ended`. `reading` is `starting` before the first photo has been read, then `settled`, `settling`, `moving`, or one of R4's reasons, for the photo `frame_id`. `star` is that photo's ring, absent without one.
  `axis`, `off_mm` and `good` are the last settled ones since the start, and are absent until `side` has become `both`, and again when it goes back to `first`. `advice` is there only while `reading` is `settled`. An ended check keeps its last values and adds `ended_reason`, `stopped` or
  `failed`, with `error` for the latter and `restore_error` when the settings could not be put back. A new start clears all of it.
- **R15. How it ends.** By DELETE; by `POST /api/imaging/abort`, as `stopped`; or as `failed` when a photo fails or the camera is no longer `ready`. Switching what is in the focuser, Redo and Reset in
  `crates/finder/src/setup.rs` treat it as they treat the focus aid: refused without `stop`, and with `stop` they end it first.
- **R16. Other places that know the holders.** While the check runs, everything else that wants the camera is refused with the lease's words, as today. An imaging plan doesn't let the check in: `camera_hold` in
  `crates/finder/src/imaging/plan/console.rs` stays as it is.
- **R17. Written down.** The two routes in the list in `crates/finder/src/lib.rs`; a section `Collimation` in `crates/finder/README.md` with the formulas, R4, R10 to R14 and the limits; `--aperture-mm` in the table of flags in
  `docs/guide/console.md` and in its start line for the 16-inch; `GLOSSARY.md` gets **Collimation check**, told apart from the pointing model's collimation term.

## The simulator's ring

- **R18.** Under `--simulate`, the simulated imaging camera can look at an artificial star. `POST /api/sim/collimation` takes `{"on": true, "star_x_mm": 0, "star_y_mm": 0, "axis_x_mm": 1.5, "axis_y_mm": -1.0, "across_mm": 1.2, "shade": 0, "shadow_x": 0}` or
  `{"on": false}`, and `GET` answers what is set, `{"on": false}` at first. Without `--simulate` both answer 404, as every `/api/sim/` route. With `on` true all seven numbers are required and finite: the four places from
  −12 to 12; `across_mm` from −3 to 3, where a negative one is the other side of focus; `shade` from −0.5 to 0.5; and `shadow_x` from −0.1 to 0.1. Anything else is 400.
- **R19.** While it is on, the camera draws that one ring in place of the sky's stars and deep-sky objects, wherever the telescope points. A point of the mirror at `(X, Y)`, with `X² + Y²` at most 1 and further than 0.25 from `(shadow_x, 0)`, brings light in the share `1 + shade · X` and lands on the
  sensor at `star + across/2 · (X, Y)` plus the coma given above, with `h = star − axis` as a vector and `F = 1800/406`. Written out, with `B = 1/(16F²)`, `C = X² − Y²` and `D = 2XY`: `x` gains
  `B · (2(X² + Y²)·hx + C·hx + D·hy)` and `y` gains `B · (2(X² + Y²)·hy + D·hx − C·hy)`. The ring is blurred by a Gaussian of 0.012 mm, brings 30,000,000 electrons a second and is white. Sky glow, noise, saturation, binning, cover and light path
  act on it as on a star. The places count from the middle of the whole sensor.
- **R20.** While it is off, every photo the simulator takes is the same, sample for sample, as today.
- **R21.** The two routes are in the table in `crates/finder/README.md` beside `/api/sim/focus`. There is no chat tool for them.

## The page

- **R22. The row.** On Start, with a camera in the focuser and `collimation` in the imaging view, a row `Collimation` stands below the parts and Place. It says `Optional`, and once tonight's check has ended with an `off_mm`,
  `Good` or `1.6 mm off`, with one decimal. It counts as tonight's for 12 hours after its `since`. A tap opens the check's own screen. The row is never part of what makes the telescope ready.
- **R23. The screen** is a new stage, `collimate`, at `#collimate`, one step in from Start for the back button, with Start lit among the steps. While the check runs, `stageNow` answers `collimate` on every phone, and the check counts
  as something that has the camera in `engaged()`. Without a camera in the focuser, or without `collimation` in the view, `#collimate` shows what the night shows by itself.
- **R24. Before it runs**, the title is `Collimate the main mirror`, and the line is `Set the secondary with the laser first. Then point at the artificial star by hand.` The wide button is `Start checking`. Below stand, as plain lines and not as buttons:
  `Put the star about 100 m away, level with the telescope if you can.` and `Turn the focuser until the star is a wide ring, on either side of sharp. You may need an extension tube.`
- **R25. While it runs**, the picture is the latest photo, whole. On it are a small circle in the middle, of radius `good_within_mm`, and a dot where the axis is, joined to the circle's middle by a line. A dot that would lie outside the photo stands at its edge. The
  wide button is `Done`, which stops the check. The title and line are:

  | `reading`, and `advice` | Title | Line |
  |---|---|---|
  | `starting` | `Looking for the star` | `The first photos are on their way.` |
  | `no_star` | `No star in the picture` | `Point the telescope at it by hand. The finder camera can help.` |
  | `too_small`, `side` at `first` | `Turn the focuser further` | `The star has to be a wide ring, not a point.` |
  | `too_small`, `side` at `other` | `Keep turning the same way` | `Until the star is a wide ring again.` |
  | `too_large` | `Turn the focuser back a little` | `The ring is too wide to read.` |
  | `edge` | `Bring the star to the middle` | `It is at the edge of the picture.` |
  | `too_bright` | `The star is too bright` | `The next photos are shorter.` |
  | `unclear` | `The ring isn't clear` | `Look for dew, or for something in the way.` |
  | `settling` | `Hands off for a moment` | `Waiting for the star to stand still.` |
  | `moving`, tracking on | `The star is moving` | `An artificial star stands still, so turn tracking off.` and a small button `Turn tracking off` |
  | `moving`, tracking off | `The star is moving` | `Wait for the wind to drop. A real star needs tracking.` |
  | `through` | `Now the other side of sharp` | `Turn the focuser slowly through the sharp point, and on the same way until the ring is as wide again. Leave the knobs.` |
  | `centre` | `1.6 mm off` | `Bring the star back to the middle by hand.` |
  | `uneven` | `1.6 mm off, but not sure` | `Turn the focuser through the sharp point once more, and read both sides again.` |
  | `lock` | `Good, 0.6 mm off` | `Tighten the locks and see that it stays good.` |
  | `turn` | `1.6 mm off` | `Turn any one knob of the main mirror a little.` |
  | `other` | `1.6 mm off` | `That knob has done its part. Now turn another one a little.` |
  | `on` | `1.6 mm off` | `That was the right way. Same knob, on by` and the amount |
  | `back` | `1.6 mm off` | `That was too far, or the wrong way. Same knob, back by` and the amount |

  The amount comes from `times`: under 0.35 `a little.`; under 0.75 `half as much.`; under 1.5 `about as much.`; under 2.5 `about twice as much.`; under 3.5 `about three times as much.`; else `a good deal more.` The tone is good for `lock`, plain for the
  other advice and for `starting` and `settling`, and a warning for the rest.
- **R26. After it.** When `off_mm` was reached the title is `Good, 0.6 mm off` or `1.6 mm off`, and the line is `Take the extension tube out if you used one, then focus on the sky.` The wide button is `Go to focus`, and a small one is `Check again`. Without one, the screen
  is R24's. A check that failed says why, in the page's words, with `Start checking`. The result stays for 12 hours after `since`, as in R22.
- **R27. Words elsewhere.** A refusal that names `the collimation check` reads `The collimation check has the camera. End that first.` in `words.ts`. What `guarded()` in `actions.ts` stands before, such as a tap on Eyepiece, asks `Stop the collimation check?` with `Keep going` as the way back, and stops the check first.
  `lastPhoto()` in `guide.ts` leaves out photos taken for the check, as it leaves out darks and flats: they show nothing of the sky. The page asks for the imaging view as often while the check runs as while the camera is focused (`console.ts`).
- **R28.** The page's style holds: one wide button, red light with red only, everything readable at 320 px. `docs/console-tour.md` gets a short section on it under Start, with the two things to do by hand first: the laser, and the star about 100 m away.
  `crates/finder/web/src/README.md` names each new file.

## Tests

Where a test draws a ring, it uses R19's formula, on its own copy of it rather than the simulator's.

- **T1, the measure** (unit tests in `ring.rs`, or a new file under `crates/finder/tests/console/`). With 9.56 µm and with 19.12 µm samples in 2 × 2 cells, even rings 1.2 mm across on both sides of focus, the axis at (0, 0), (1.5, −1.0), (−2, 1.5) and (0.3, 2.4), and the star in the middle and at
  (2, −1): `a` is within 0.4 mm of the axis and `b` within 0.3 mm. A ring with the outer 0.18 of its radius cut off straight on one side: `b` is still within 0.6 mm.
- **T2.** Each reason of R4 comes from one photo made for it, a blank one with noise included. With the shadow shifted by 0.03, light that rises by 14% and the cut of T1, all at once, and rings 0.7 and 1.1 mm across on the two sides, in 9.56 µm samples, the axis worked out from both sides is within 0.3 mm.
- **T3, the simulator.** With the ring on, its light's middle and its width are where the formula puts them. Off, a photo is equal to one from a simulator that never had it on. The refusals of R18, and 404 without `--simulate`.
- **T4, the run**, over the routes under tokio's paused clock with the simulated node, with `shade` −0.1 and `shadow_x` 0.03. With the axis at (1.5, −1.0) the check settles and answers `through` and no `off_mm`. A ring 0.3 mm across makes `side` `other`, and one of −1.2 makes it `both`, with
  `off_mm` within 0.4 of 1.80, `good` false and `turn`. Moving the axis to (0.9, −0.6) and the star by twice that gives `on` with `times` between 1 and 2; moving it past the middle to (−1.2, 0.8) gives `back`; (0.2, 0.1) gives `good` and `lock`. A turn that only leaves the axis off to the side of the
  last direction gives `other`. Moving the star alone changes neither `before` nor `advice`. Going back to the first side through 0.3 mm, in place of on to the other, gives `uneven`. A `too_small` photo at `both` starts over.
- **T5.** Exposure goes down for a star that saturates and up for a faint or missing one, within its limits. Settings are the same after a stop, an abort and a failed photo as before the start, and only the last photo's file is left.
- **T6.** Each refusal of R7, in its order; `collimation` absent without the flag; a frame, a focus aid and a stack are refused while the check runs; the switch to an eyepiece is refused without `stop` and ends the check with it.
- **T7, the page** (`crates/finder/web/src/test/collimate.test.tsx` and `guide.test.ts`). The row, with and without `collimation` in the view; each line of R25's table; the five amounts and `a good deal more.`; start, done, check again; the dot at the edge; the screen on a second phone; the address and the
  back button; the question before Eyepiece; the check's photos are no last photo of the sky.

No existing test changes, except where one lists every stage or every field of the view and has to name the new one.

## Not part of this

- **The secondary.** The laser sets it. This check can't tell a tilted secondary from a main mirror that is off, so the laser comes first.
- **Which knob to turn.** That needs to know how the knobs lie and how far a turn goes. Trying one knob and going by the answer needs neither.
- **The distance of the star**, as said above.
- **Chat tools.** Hands are on the knobs and eyes on the phone. `get_imaging_camera` shows the new field because it is in the view.
- **Reading a whole field of real stars.** One real star high up, with tracking on, works with this check too, and shows whether the mirror has sagged between the horizon and there.
- **Proof on the telescope.** The limits of 1.0 mm, 0.3 mm and 0.15 mm are chosen from what was computed and from the scatter of the thirty photos. They are constants in one place, and the first evening with the artificial star shows whether they suit.

## Decisions for the owner

One was added after the thirty photos were read: the star is read on both sides of focus before a number is shown, so the check begins with one turn of the focuser through the sharp point.

Agreed on 2026-12-31: laser first and then the star for the main mirror, the ASI071 in the focuser, the star about 100 m away, no setting for the distance, an optional row on Start, and this in place of draft 090. For the telescope's own start line, `--aperture-mm 406` has to
be added once by hand. Until then nothing new shows.
