# A GoTo knows its own approach

Asked for by the owner on 2026-12-31, after a move in the simulator ended with "Didn't reach M42". Written against `main` at 8907e2a.

## The rule

> Every GoTo comes to rest with both gears loaded from below. The console goes by that because it made the move, and not only when a photo happened to see it.

## Why it fails today

- Track notes which way each gear is loaded (`Motion` in `crates/finder/src/model.rs`). On a target that sinks, the altitude gear is loaded from above.
- While a gear is loaded from above, `Motion::correct` refuses every sync if that axis's play isn't measured yet. If it is measured, it adds the play to the sync's counts.
- A GoTo, a second sync and a rest all end 0.5° from below on both axes, which loads both gears from below. The GoTo doesn't tell
  `Motion` so. During a GoTo only `record_frame_sync` in `crates/finder/src/session.rs` notes it, from a solved photo during which an axis went up.
- Between two photos the approach can go unseen. Tried on the simulator, following M31 as it sinks and then going to M42, with no photo taken while the telescope moves:
  - With the play not measured, the GoTo waits 60 s and ends `failed` with `frame 223 solved but was not taken as a sync`, 25′ from M42.
  - With 0.3° of play measured on both axes, each sync is 0.3° wrong and the GoTo ends `failed` with `failed after 5 corrections`, 18′ from M42.
- The check is as old as the measured play (spec 015). It doesn't come from a reconnected mount, nor from spec 106 or 109.

## What changes

- **R1.** When a GoTo, a second sync or a rest has driven its last waypoint and both axes have come to rest, the console notes for both axes that
  the gear is loaded from below, and that no measurement or take-up of play is under way any longer. This happens after every such move, each
  correction of a GoTo included, before the wait for the axes to settle and before the next photo is asked for.
- **R2.** A move that ends before that, by Stop, a fault or a guard, notes nothing. What was noted before stays, as today.
- **R3.** The measured play itself, in the session and in its file, isn't changed by this.
- **R4.** Everything else stays: what a solved photo notes, the 60 s wait and its words for other reasons, the five corrections, and Track.
- **R5.** `crates/finder/README.md` says so, in the paragraph that says that the planner "approaches both axes from below by 0.5°".

It belongs in `GoTo::motion` in `crates/finder/src/goto.rs`, after the loop over `plan.waypoints`. Every plan that runs there comes from
`plan_place_at`, whose paths all end with the point 0.5° below on both axes and then the destination.

## Tests

T1 and T2 go in a new file, `crates/finder/tests/motion/goto/approach.rs`, with its `mod` line in `crates/finder/tests/motion/goto/mod.rs`. They use `Rig` from
`crates/finder/tests/support/goto.rs` under tokio's paused clock, built at `START` with altitude 45 and azimuth 180. The expected values are the simulated
mount's own counts and the simulated telescope's true direction.

Both begin alike: one sync, a GoTo to M31 that ends `done`, Track on for 8 s, `POST /api/stop`, and 3 s at rest. Then a GoTo to M42 during which the node's
frames are stopped while its state is `slewing` and run in every other state.

- **T1.** Given no play measured, when that GoTo ends, then it is `done`, the telescope is less than 60″ from M42, and the newest sync has the mount's own
  counts on both axes, within 1 count.
- **T2.** Given a session file with a play of 0.3° on both axes, when that GoTo ends, then the same holds.
- **T3.** In the unit tests of `crates/finder/src/model.rs`: given both axes with a measurement or take-up under way, once with the gear last driven up and once down, and no
  play measured, a sync is refused. After R1's note the same sync is taken with its counts unchanged.

T1 and T2 fail on today's code, with the two reasons above. T3 covers a take-up that a Stop has cut off, which today can keep a gear closed for
syncs when it was driven up. No existing test changes.

## Not part of this

- **Direct moves and nudges.** A nudge with Track off also ends from below, but only on the axes it moves, and it doesn't wait for a sync. It stays as it is.
- **A photo taken before the approach ended and solved after it.** Its counts are judged by what is noted when it is solved, as today.

## Decisions for the owner

None.
