---
description: "Task list for 067-goto-lands-where-it-measures: A GoTo Lands Where It Measures, and Says When the Telescope Did Not Follow"
---

# Tasks: A GoTo Lands Where It Measures, and Says When the Telescope Did Not Follow

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at cff604b0;
- `main` is still as read: met at cff604b0 (re-anchored on 2026-12-01 from 21d5354a after
  065 and 068 landed), and again at 0c55f312 at the flip (071's US1 to US3 merged; five `api.rs`
  citations moved by seven lines);
- the owner decisions and approvals in spec.md are settled: met (decision 4 answered by
  the owner on 2026-11-30, (b); decisions 1 to 3 and 5 to 7 and every approval on
  2026-12-01, each with its recommendation);
- the held 061: met, nothing here waits on it (the owner's answer of 2026-12-01: 061
  stays held and drops its GoTo half, the part this spec replaces, before it is ever
  unheld; plan.md § Interplay);
- whichever of 062, 068 and 071 lands before this spec is re-anchored on: met, 068 has
  (`main` at cff604b0); 062 and 071 have not, and 071 may build beside this spec
  (plan.md § Risks);
- a cynical review folded: met (round 1); every story probe-built from this text: met
  (round 1 on `probe/067-r1`, tip d7cd9386: no blocking defect, eight clarity defects,
  folded; plan.md § What was run);
- no operator-staged file is needed: met.

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`. If an existing test fails, stop and
  escalate with its exact output. A test file an earlier story of this spec created is
  an existing test. The exceptions: each story's `mod` lines in
  `crates/finder/tests/motion/goto/mod.rs`, in their alphabetical place; and US2's
  change to 014's test `repeated_half_degree_slips_fail_after_five_corrections_with_error`
  in `crates/finder/tests/motion/goto/sim.rs`, its assertions and its name only (spec
  owner approval 3).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates.
- `crates/finder/src/tracking.rs`, `crates/finder/src/model.rs`, `crates/finder/web/`,
  `crates/scope-node`, `crates/scope-link`, `crates/simulator`, `proto/`, the plate
  solver's crates and the databases are never touched, and nothing is added under
  `crates/finder/tests/support/`.
- Copy the words of spec.md's FRs and of plan.md § Interfaces exactly, the README's and
  the glossary's among them. Say "finder camera", never "finder" alone, in every
  message and label.
- No test downloads anything, and no test writes outside `CARGO_TARGET_TMPDIR`. Run no
  tool the gates don't run, and do not set `CARGO_TARGET_DIR`.
- The results said here before each story's implementation are the probe's
  (plan.md § What was run and what was read), run on the base before it.

## Phase 1: User Story 1 - A GoTo aims at the frame that measures it (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/motion/goto/field_timing.rs` with the
  field-timing rig of spec.md § User Scenarios in the file (`Late`, with its count of
  frames that solve no star, `Slow`, a `field_rig(MountConfig)` built as
  `crate::support::goto::Rig::new` builds its rig, over `Recorded` wrapped in `Slow` and
  with `Late` as the live solver, and helpers that set the field's timing after
  `Rig::second` and run a GoTo with a forced correction, answering the progress and the
  truth at each frame named), and one test for each of US1-S1, US1-S2, US1-S3 and US1-S4
  under `#[tokio::test(start_paused = true)]`, and add `mod field_timing;` to
  `crates/finder/tests/motion/goto/mod.rs`. On `main` all four fail: US1-S1 ends
  `failed` at correction 5, US1-S2 ends M81 with the truth over 15″ off, US1-S3 Jupiter
  likewise, and US1-S4 ends M77 `failed` (run).

### Implementation

- [ ] T002 [US1] In `crates/finder/src/goto.rs`, add `SETTLE` and `MARGIN`,
  `Planner::plan_at` and the private `plan_place_at` that `plan_place` now calls, the
  `State` fields `cadence` and `lag_per_leg`, the observer's cadence update before its
  `pointing_seq` filter, `GoTo::measuring`, `prepare`'s plan of a target through
  `plan_at`, and in `motion` the time the waypoints are sent, the overrun a waypoint
  once both axes rest and `sleep(SETTLE)`, the frame test left as it is, each as plan.md
  § Interfaces gives it, with `Plan::arrival`'s new doc line (FR-001, FR-002, FR-004).
- [ ] T003 [US1] In `crates/finder/src/goto.rs`, add `SIDEREAL_DEG_PER_S` and judge each
  solve at `plan.arrival`, the solve's right ascension moved by the Earth's turn, as
  plan.md § Interfaces gives it (FR-003). Leave the README to US4.
- [ ] T004 [US1] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-001 to FR-004; US1-S1, US1-S2, US1-S3, US1-S4).

## Phase 2: User Story 2 - A GoTo says when the telescope did not follow (Priority: P1)

### Tests first

- [ ] T005 [US2] Create `crates/finder/tests/motion/goto/follow.rs` with the level rig
  (`super::tilt::rig_with` over the `MountConfig` of spec.md § User Scenarios and
  `Stars`), the one-sync rig (its zero points worked out in the file from the tilt and
  its direction, the axes moved to 4,500 counts, the night's model reset, one sync
  taken), a place built from an altitude and azimuth with `simulator::sky`, a parser for
  FR-006's words that answers the axis and the two angles in degrees, the counts' own
  degrees from `Mount::state`, read inside `finish_with`'s closure with
  `futures_util::FutureExt::now_or_never` (the simulated mount answers at once), and one
  test for each of US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US2-S7 and US2-S8 under
  `#[tokio::test(start_paused = true)]`, and add `mod follow;` to
  `crates/finder/tests/motion/goto/mod.rs`. On US1's code US2-S1 to US2-S4 and US2-S8
  fail (the GoTos correct five times, the second sync says `taken as a slip: no base
  tilt fitted`), US2-S7 passes there and fails on the draft's two lines, and US2-S5
  passes, as a guard (run). Once T008 is built, US2-S8 is a guard too: a floor of 10′
  fails it (run).
- [ ] T006 [US2] In `crates/finder/tests/motion/goto/sim.rs`, rename
  `repeated_half_degree_slips_fail_after_five_corrections_with_error` to
  `repeated_half_degree_slips_fail_at_the_first_correction_naming_the_axis` and change
  only its assertions to US2-S6's, with a comment naming 067, owner approval 3 and the
  old name; leave its rig and its push as they are. On US1's code it fails at its
  `correction` assertion (5, not 1; run).
- [ ] T007 [US2] In `crates/finder/src/goto.rs`'s tests module, add the unit test of
  US2-S9 on the module's one-sync `model()`, calling the private `unfollowed` from inside
  the module. It cannot compile before T008; with the azimuth read without the turn's
  side it fails (run).

### Implementation

- [ ] T008 [US2] In `crates/finder/src/goto.rs`, add `FOLLOW_FLOOR_ARCSEC`,
  `MOST_BASE_TILT_DEG`, `angle` and `unfollowed`, and in `motion` the carried sync, the
  `before` sync read at a first move, the `taken` sync kept by the solve, the check
  before the second sync's slip test and its log line, each as plan.md § Interfaces
  gives it (FR-005 to FR-007).
- [ ] T009 [US2] Run the `lint` and `test` gates with every existing test unchanged and
  green but 014's test of T006, US1's test file and
  `nudge::track_on_during_a_press_is_refused_and_track_starts_after_the_moves` among
  them, then commit the green story (FR-005 to FR-007; US2-S1, US2-S2, US2-S3, US2-S4,
  US2-S5, US2-S6, US2-S7, US2-S8, US2-S9).

## Phase 3: User Story 3 - The page's GoTo with Track on hands Track the target, and a GoTo says which way it missed (Priority: P2)

### Tests first

- [ ] T010 [US3] Create `crates/finder/tests/motion/goto/answers.rs` with one test for
  each of US3-S1 and US3-S2 under `#[tokio::test(start_paused = true)]` on the GoTo rig,
  posting `/api/track` with the body `{"on": true}` through the router (the GoTo rig's
  `call` sends no body), and add `mod answers;` to
  `crates/finder/tests/motion/goto/mod.rs`. On US2's code US3-S1 gets 409 `the mount is
  already moving` and US3-S2 finds no `error_east_arcsec` (run on `main` and on the
  draft).

### Implementation

- [ ] T011 [US3] In `crates/finder/src/api.rs`, add `TRACK_ON` and `track_on`, the page's
  second-sync check in `start_motion` after MCP's Track check, `start_goto`'s Track
  start while Track is on, and `goto_refusal`'s absence while Track is on (FR-009).
- [ ] T012 [US3] In `crates/finder/src/goto.rs`, add `Progress::error_east_arcsec` and
  `Progress::error_north_arcsec`, `State::parts`, cleared at a GoTo's start and set where
  US1 judges the error, from the same moved place, and `update`'s two fields (FR-010).
- [ ] T013 [US3] Run the `lint` and `test` gates with every existing test unchanged and
  green, the earlier stories' test files, `crates/finder/tests/motion/goto/refusals.rs`
  and MCP's tests among them, then commit the green story (FR-009, FR-010; US3-S1,
  US3-S2).

## Phase 4: User Story 4 - The session says where the counts put the mount and where the move is going, and the README says it all (Priority: P2)

### Tests first

- [ ] T014 [US4] Create `crates/finder/tests/motion/goto/counted.rs` with one test for
  each of US4-S1 and US4-S2 under `#[tokio::test(start_paused = true)]` on the GoTo rig,
  with its own `/api/track` helper as T010's, US4-S2 reading `mount` from
  `Session::snapshot` inside `finish_with`'s closure, and add `mod counted;` to
  `crates/finder/tests/motion/goto/mod.rs`. On US3's code both find no `mount.counted`
  (run on `main`), and US4-S2 no `destination` (run on the draft); US4-S1's 20″
  altitude fails on the counted altitude with refraction kept (run).

### Implementation

- [ ] T015 [US4] In `crates/finder/src/live.rs`, fill `MountReading::positions`; in
  `crates/finder/src/session.rs`, add `MountReading::positions`, `Values::mount_positions`
  and `Values::counted`, `MountView::counted` and `CountedPointing`, set in `set_mount`
  and `view` as plan.md § Interfaces gives them (FR-011, FR-012).
- [ ] T016 [US4] In `crates/finder/src/goto.rs`, add `Destination`,
  `Progress::destination`, `State::destination`, `GoTo::destination`, set at each pass's
  start and cleared at the end and by Stop, and `Progress::error_arcsec`'s new doc line;
  in `crates/finder/src/api.rs`, `session_response`'s `to_go_deg` (FR-008, FR-014).
- [ ] T017 [US4] In `crates/finder/README.md`, write every sentence of plan.md
  § Interfaces' README part, keeping every sentence `model_docs.rs`,
  `crates/finder/tests/mcp/planets.rs` and 068's `stack_picture.rs` and
  `stack_unmeasured.rs` read, and in `GLOSSARY.md` the **Counted
  pointing** entry before **Tracking** (FR-008, FR-013).
- [ ] T018 [US4] Run the `lint` and `test` gates with every existing test unchanged and
  green, the earlier stories' test files and `crates/finder/tests/console/model_docs.rs`
  among them, then commit the green story (FR-008, FR-011 to FR-014; US4-S1, US4-S2).

## Execution Order

```text
US1 -> US2 -> US3 -> US4
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **US2** starts once US1 has merged: its check sits in the motion loop US1 changes.
- **US3** starts once US2 has merged: the parts sit beside US1's judging and US2's taken
  sync.
- **US4** starts once US3 has merged: the destination sits beside all three in
  `goto.rs`, its distance to go in the session read US3 changes, and its README says
  what all four do.
- **`[P]`** marks nothing here: each story's implementation follows its tests.
