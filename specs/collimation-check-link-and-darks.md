# A link finds the collimation check, and its photos ask for no darks

Two small gaps left by the collimation check (`specs/collimate-on-one-star.md`). Bryan agreed on 2027-01-01 to have them specified. Written against `main` at f2c79b6.

They have nothing to do with each other and can be built side by side.

## 1. A link to the camera opens the check while it runs

The chat hands out links to `/imaging`. `ABOUT.imaging` in `crates/finder/web/src/address.ts` decides what such a link opens. It first looks for whatever has the camera: the finder
alignment, a photograph, a list of them, the camera's focusing, darks, or a move. The collimation check isn't among them. Tried on the page while the check runs: the link opens `Focus the camera` when the camera isn't focused yet tonight, and the
viewfinder with `The camera is busy` when it is.

- **R1.** While the collimation check runs, a link to `/imaging` opens the check's own screen, whether or not the camera is focused. It gets there by following the night (`visit(null)`), as it does for darks, so that the page
  goes on by itself when the check ends.
- **R2.** A check that has ended, or was never started, changes nothing: the link opens what it opens today. So do the links to `/start`, `/settings`, `/setup` and `/tools`, also while the check runs.

## 2. Short helper photos ask for no darks

The console keeps the last ordinary photo and says which darks and flats suit it: `match`, in `GET /api/imaging/calibration` and as `calibration` in the imaging view. `Calibration::view` in
`crates/finder/src/imaging/calibration/service.rs` leaves out photos with the purposes `dark`, `flat` and `focus`. It doesn't leave out `collimation`, nor `align`, which the finder alignment uses. So after a
collimation check or a finder alignment, `match` describes one of their short photos, usually of a second or less. When there are no darks of that length, `match` lists `dark` as missing. The page's end screens then offer
`Take darks` (`lacking` in `crates/finder/web/src/guide.ts`), even when the photographs had their darks. It lasts until the next ordinary photo.

- **R3.** `match` leaves out photos of the collimation check and of the finder alignment, as it leaves out darks, flats and focus photos. It goes on describing the last ordinary photo, and stays absent when there was none.
- **R4.** Every other purpose counts as today.
- **R5.** `crates/finder/README.md` says so where it describes `match`, and so does the comment on `Calibration::view`.

The purposes have names already: `PURPOSE` in `crates/finder/src/imaging/collimation/run.rs`, `crates/finder/src/imaging/align.rs` and `crates/finder/src/imaging/focus/run.rs`.

## Tests

- **T1**, in `crates/finder/web/src/test/address.test.tsx`. Given a running check that is `starting`, when somebody opens a link to `/imaging`, then the headline is `Looking for the star`. Once on the night `found` with the
  focus aid taken out of its answer, where the camera isn't focused, and once on the night `focused`. Both fail on today's code.
- **T2**, in the same file. Given a check that has ended without an `off_mm`, on the night `focused`, the link opens the step `Shoot`, as today.
- **T3**, in `crates/finder/tests/console/calibration_console.rs`, in `saved_frame_key_and_match_survive_other_purposes_and_exposure`. After the ordinary photo 3, a saved photo with the purpose `align` and one with the purpose
  `collimation` leave `match.frame` at 3, beside `focus` and `flat`, which are there already. In the second half of that test, where no ordinary photo was taken, `match` stays absent after each of the two. This fails on today's code.

No existing expectation changes.

## Not part of this

- **The links the chat hands out.** It offers none for the collimation check, and has no tool for it. A link to `/imaging` from earlier in the evening is what leads here.
- **The viewfinder's own words** when somebody goes there by hand during the check. They stay.

## Decisions for the owner

One, already written into R3: the finder alignment's photos are left out as well. They have the same fault, and the same line of code mends both.
