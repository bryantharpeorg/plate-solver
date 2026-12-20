---
description: "Task list for 093-reversal-and-doubted-aim: Track Turns Where Its Rate Turns, and a Run Waits on a Doubted Aim"
---

# Tasks: Track Turns Where Its Rate Turns, and a Run Waits on a Doubted Aim

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met at c2280a09;
- the owner answers D2 and D3 in spec.md, and owner approval 1;
- cynical review round 1, folded: met (2026-12-19);
- 092's stories that write `crates/finder/README.md` and `crates/finder/tests/motion/main.rs` have
  landed, and the seat has re-anchored this trio's README cites and last writers on them: met
  (2026-12-20, at c2280a09);
- no operator-staged file is needed: met (every rig and fixture a test uses is built in the test
  from the repository's own helpers).

**Rules for every story:**
- Edit no existing test but the ones owner approval 1 (US2) names, as it says. Never edit a golden,
  fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If
  any other existing test fails, stop and escalate with its exact output. If
  `tracking::night::an_hour_covers_transit_too_low_and_keyhole` fails, do not edit it: copy its
  first target's loop into an uncommitted local test file that records the largest distance over
  the whole span, its time and the altitude take-up count, run it, delete the copy, and escalate
  with those numbers (plan.md § 015's night test).
- Write only the files your story's tasks name; they are its `writes` in plan.md § Refinement
  Record (the night test's local copy above is never committed). A story that needs another file
  escalates. No crate is added; `Cargo.toml`, `Cargo.lock` and `proto/` are never edited; no route,
  MCP tool argument or MCP tool description changes; nothing under `crates/finder/web` is written.
- Copy the words of spec.md's scenarios and FRs exactly. Say "finder camera", "imaging camera" and
  "scope node", never "finder" or "the Pi" alone, in every message and README line.
- No test downloads anything, reads a file outside the repository or writes outside its scratch
  folder. Run no tool the gates don't run. No committed text names a host, network, place,
  observer or machine timing.

## Phase 1: User Story 1 - Track turns an axis round where its corrected rate turns (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/motion/tracking/crossing.rs` with one test for each
  case of US1-S1, US1-S2, US1-S3 and US1-S4 (each target, and each feed in S4, its own test) and one
  for US1-S5, on the crossing rig exactly as spec.md § User Scenarios defines it: the session's
  0.0044° of backlash, the mount's `backlash_deg` 0.0044 and its tilted zero points `axis[i] - 0.5 +
  0.0044 / 2`, the model's zero points `model_axis[i] - 0.5`, the 0.5°/s load for 1 s, the start
  1,500 s before `support::tracker::turning_point(target, 1, START - 32.0 * 86_400.0, true)`, the
  finder camera feed every 1.6 s with noise from the seeded generator, and, for every sub solving,
  the stack loop whose steer is spawned 2.5 s after the sub (plan.md § Plan traps 15). Keep each
  test's largest distance and its count of altitude ±0.5 rates over the span and assert after the
  span, printing both (plan.md § Plan traps 2). US1-S5 reads the README with `include_str!` and
  collapses whitespace first. Before T003, US1-S1, US1-S2 and US1-S3 fail (the tilt gap's distance
  reaches about 59″ to 79″, and the altitude take-up comes at about 342 s); US1-S4 passes before
  and after (nothing changes where the mount and model agree); US1-S5 fails until T004.
- [ ] T002 [US1] Add `mod crossing;` between `mod backlash;` and `mod faults;` in
  `crates/finder/tests/motion/tracking/mod.rs`.

### Implementation

- [ ] T003 [US1] In `crates/finder/src/tracking.rs` (plan.md § Interfaces, US1; FR-001, FR-002):
  give `commanded` the tracking offset as its own argument and test the corrected rate's sign
  against the gear's way; in the rate loop, read the tracking offset once per turn and take `next`
  from the corrected rate; add `REVERSE_DWELL` (45 s) and the per-axis `opposed_since`, and turn a
  gear (take up or measure) only once the corrected rate has had the other sign at every turn for
  the dwell, starting the count again after a step and the keyhole pass; leave a start's first
  turn (`initial_opposite`) as it is; remove `Shared::reversal`, `forecast`, `prepared` and the
  `approaching` take-up; pass the offset as the base in `serve_gaps`' base, pulsed and after-pulse
  rates and in the once-a-second rate. Leave the keyhole, `keyhole_entry`, the learning,
  `OFFSET_LIMIT`, `forget`, `end`, `follow` and `take_up` as they are (plan.md § Plan traps 3
  to 7).
- [ ] T004 [US1] In `crates/finder/README.md`, after the dead zone's paragraph (which ends at
  `crates/finder/README.md:598`), add a paragraph holding US1-S5's sentence and FR-003's further
  points.
- [ ] T005 [US1] Run `cargo nextest run -p finder --test motion tracking::` and `cargo nextest run
  -p finder --test motion steering aim_held dead_zone nudge_track imaging_track track_pause
  imaging_run`; every test passes, or the story stops as the rules above say.

## Phase 2: User Story 2 - A run does not step on an aim it doubts (Priority: P1)

### Tests first

- [ ] T006 [US2] Create `crates/finder/tests/motion/centre_doubt.rs` with one test for each case of
  US2-S1 (360″ at 30°, 614″ at 30° and 900″ at 200°, each on its own rig) and one for each of
  US2-S2, US2-S3, US2-S4, US2-S5, US2-S6, US2-S7, US2-S8, US2-S9, US2-S10 and US2-S11. The rig
  scenarios use `super::centre::{m42, Rig, FINDER_ARCSEC_PER_PX}` with `Rig::new(17.0)` and set up
  the doubted aim exactly as spec.md § User Scenarios defines it, reading `model.epoch` before
  Track off, with Track off whenever the eyepiece pixel moves (plan.md § Plan traps 15); US2-S11
  sets up its left-over set-aside reading as its Given says, keeping the measured aim point (no
  tap). The scripted scenarios define in this file a mount part that counts its `centre` calls,
  answers `Ok(true)` and passes every other call to the script's mount part, as
  `crates/finder/tests/motion/centre_run.rs`'s `SteppingMount` does but without changing the
  mount's steadiness, and read the script's `calls()`. US2-S10 reads the README with
  `include_str!` and collapses whitespace first. Before T008 to T012, US2-S1, US2-S2, US2-S3,
  US2-S4, US2-S6, US2-S7, US2-S8, US2-S9 and US2-S10 fail (the rig runs end `pushed_away` or stack
  201″ off; the scripted runs do not compile, then step); US2-S5 and US2-S11 pass before and
  after.
- [ ] T007 [US2] Add `mod centre_doubt;` between `mod centre_aim;` and `mod centre_run;` in
  `crates/finder/tests/motion/main.rs`.

### Implementation

- [ ] T008 [US2] In `crates/finder/src/imaging/run.rs` (plan.md § Interfaces, US2; FR-004, FR-005,
  FR-006): add `Reading` and `Centre::reading`, each with the doc comment plan.md gives; in the
  centring loop, keep `doubted` (set by the run's own `SetAside`, cleared by its own `Held`), ask
  the mount part to centre only when the solve moved no aim point and the run does not doubt;
  count `idle` for solves with a reading and `blank` for solves without, end the centring when
  either reaches `CENTRE_IDLE`, and reset both on a try; update `CENTRE_IDLE`'s doc comment to say
  what it counts. The run's words do not change.
- [ ] T009 [US2] In `crates/finder/src/imaging/run/console.rs`, in `ConsoleSolver::solve` only, fill
  `reading` from `imaging.view().relation` read after `imaging.solved(frame.id)` (FR-006;
  plan.md § Plan traps 8 and 9).
- [ ] T010 [US2] In `crates/finder/src/imaging/run/script.rs`, the default solve answers `reading:
  Reading::Held`.
- [ ] T011 [US2] Owner approval 1: add `reading: Reading::Held` after `aim_moved` in the `Centre`
  literals at `crates/finder/tests/motion/centre_run.rs:148`,
  `crates/finder/tests/motion/imaging_run_centring.rs:145`,
  `crates/finder/tests/console/imaging_run_centring.rs:17`,
  `crates/finder/tests/console/imaging_run_script.rs:33` and
  `crates/finder/tests/console/imaging_run_script.rs:184`, and `Reading` to the imports at
  `crates/finder/tests/motion/centre_run.rs:15`,
  `crates/finder/tests/motion/imaging_run_centring.rs:9`,
  `crates/finder/tests/console/imaging_run_centring.rs:8` and
  `crates/finder/tests/console/imaging_run_script.rs:9`; change nothing else.
- [ ] T012 [US2] In `crates/finder/README.md`, rewrite the run's tries paragraph
  (`crates/finder/README.md:2395-2398`), the warning paragraph's opening
  (`crates/finder/README.md:2412-2416`) and the `not_centred` row
  (`crates/finder/README.md:2378`) as FR-007 says, holding US2-S10's two phrases.
- [ ] T013 [US2] Run `cargo nextest run -p finder --test motion centre imaging_run aim_held
  imaging_plan` and `cargo nextest run -p finder --test console imaging_run`; every test passes.
