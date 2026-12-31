# An Abort ends only its own photo

Asked for by the owner on 2026-12-31, after the judge of pull request 751 found the fault. Written against `main` at 72b9a3d.

## The rule

> When the console ends a photo for an Abort, it is the photo that was in progress when the Abort was sent, and never a later one.

## Why it fails today

- `Imaging::abort()` in `crates/finder/src/imaging/mod.rs` waits at most `ABORT_WAIT`, 5 s, for the camera's computer to answer. If the call fails
  or takes longer, it calls `end_aborted()`, which marks the latest photo `aborted` if that is `exposing` or `receiving`. It doesn't check which photo that is.
- The photo that the Abort was meant for can end during those 5 s. A new photo can then start, and it is the one that gets marked.
- The new photo's own task runs on, but since spec 107 it can't change a photo that has ended. So the new photo stays `aborted`, although nobody stopped it.
- Tried on the simulator, with a camera that takes 8 s to answer an abort: a 2 s photo, Abort after 1.5 s, the photo is saved, and a 10 s photo is started.
  5 s after the Abort, the 10 s photo reads `aborted`.

## What changes

- **R1.** When an Abort marks a photo `aborted` in the console, it does so only if the latest photo is still the one that was latest when the Abort
  began, by its id, and is still `exposing` or `receiving`. Otherwise it changes nothing: not the latest photo, not the last ended one, not
  another photo's task, and not the view's change count.
- **R2.** The id is read under the same lock, and in the same step, in which `abort()` reads the photo's state and takes its task. This holds for both places
  that call `end_aborted()`: the photo that is arriving, and the call that failed or got no answer in time.
- **R3.** Everything else about Abort stays as it is: the 5 s limit, the routes, the answers and the refusals. An Abort that finds a new photo when it
  gives up still answers 200 with the console's view, which then shows the new photo in progress.
  What `crates/finder/README.md` says of `POST /api/imaging/abort` stays true and needs no change.

Photo ids are the console's own count and never fall while it runs (`take` in `crates/finder/src/imaging/frames.rs`), so an id names one photo.

## Tests

They go in a new file, `crates/finder/tests/console/imaging_abort_later_photo.rs`, with its `mod` line in `crates/finder/tests/console/main.rs`. They go over the
console's routes, under tokio's paused clock, on `stand_in_rig` from `crates/finder/tests/console/stack_loop.rs`. Its camera is a stand-in that
wraps `SyntheticImagingCamera` and takes 8 s to answer an abort, like `SlowAbort` in `crates/finder/tests/console/imaging_abort_silent.rs`.
The synthetic camera's photo is too small to be seen arriving, so for T2 and T3 the stand-in returns a photo of 1024 by 1024 samples of 16 bits,
and `forward_kib_per_s` is 64.

- **T1.** Given a 2 s photo and an Abort sent 1.5 s into it, when the photo is `saved` and a 10 s photo is started before the Abort answers, then the
  Abort answers 5 s after it was sent, the second photo reads `exposing` in that answer, and it ends `saved` with its file on disk.
- **T2.** Given a 2 s photo and an Abort sent 1.5 s into it, when the photo is `receiving` as the Abort gives up, then that photo is `aborted`.
- **T3.** Given a 2 s photo and an Abort sent 1.5 s into it, when a second Abort ends the photo while it is `receiving` and a 10 s photo is started
  before the first Abort answers, then the first Abort answers 5 s after it was sent and the new photo reads `exposing` in that answer.

T1 and T3 fail on today's code. T2 passes today and guards what must stay. No existing test changes.

## Not part of this

- **An abort that reaches the camera late.** The command to the camera's computer names no photo. If that computer acts on it within the 5 s, but only after
  a new photo has started, the camera itself stops the new photo, and the console shows it `aborted`, which is then true. Closing this needs a
  change to the protocol between the console and the camera's computer.
- **Blocking a new photo while an Abort waits.** A new photo may start as soon as the one before it has ended, as today.

## Decisions for the owner

None.
