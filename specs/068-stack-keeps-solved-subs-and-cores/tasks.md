---
description: "Task list for 068-stack-keeps-solved-subs-and-cores: The Live Stack Keeps the Subs That Solve, and Its Picture Keeps the Cores"
---

# Tasks: The Live Stack Keeps the Subs That Solve, and Its Picture Keeps the Cores

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at 21d5354a;
- this spec is re-anchored on whichever of 065, 066 and 067 has landed: not met until
  the flip;
- the owner decisions in spec.md are answered and the approvals given: not met (decision
  3 waits on the mockups);
- a cynical review of this trio, folded: not met;
- every story has been probe-built from this text: not met (the stories were built on
  `probe/068` while the text was written);
- the page half has run once: met on `probe/068`'s tip (Vitest 632 of 632, e2e 44 of 44);
- no operator-staged file is needed: met.

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`. If an existing test fails, stop and
  escalate with its exact output. A test file an earlier story of this spec created is
  an existing test. The exceptions: each story's `mod` line in
  `crates/finder/tests/console/main.rs`, in its alphabetical place and naming a module of
  lower-case letters and `_` only; and US1's two literals of
  `crates/finder/tests/console/stack_gate.rs` (spec.md owner approval 1).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates.
- In `crates/finder/src/imaging/`, only `stack/service.rs` and `stack/display.rs` change;
  `focus.rs`, `focus/`, the steering, the imaging run, the solving and the calibration
  library are not edited. `crates/scope-node`, `crates/scope-link`, `proto/`,
  `crates/simulator`, the page (`crates/finder/web/`), the plate solver's crates and the
  databases are never touched. Nothing is added under `crates/finder/tests/support/`.
- Copy the words of spec.md's FRs and of plan.md § Interfaces exactly, the README's among
  them.
- No test downloads anything, reads a field frame, or writes outside
  `CARGO_TARGET_TMPDIR`. Run no tool the gates don't run, and do not set
  `CARGO_TARGET_DIR`.
- The results said here before each story's implementation are the probe's (plan.md
  § What was run and what was read), where it ran them.

## Phase 1: User Story 1 - A sub that solves is not dropped for the gate's count (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/stack_unmeasured.rs` with US1-S1 and
  US1-S2 under `#[tokio::test(start_paused = true)]` on the stand-in rig of spec.md § User
  Scenarios (`crate::stack_loop::{stand_in_rig, wait_stack, Rig, Scripted, ScriptedSolver}`,
  no camera of its own; requests through `crate::support::live::request`), and US1-S3
  under `#[test]`, reading `concat!(env!("CARGO_MANIFEST_DIR"), "/README.md")` with its
  white space joined. Script the star measures through `ScriptedSolver`'s
  `measure_script` and read them back through its `measure_log`; for US1-S1, start the
  focus aid with `POST /api/imaging/focus` `{"tile":{"col":1,"row":1}}`, read
  `GET /api/imaging` every 100 ms until `focus.aid.readings` is at least 1, stop it with
  `DELETE /api/imaging/focus`, check the kept region, then push the too-few answers for
  the next four measures after the `measure_log`'s length (plan.md § Plan traps 3). Read
  `stack.json` from `runs/<id>/` under the rig's `root`. Add `mod stack_unmeasured;` to
  `crates/finder/tests/console/main.rs` after `mod stack_reject;`. On 21d5354a's source
  all three fail: US1-S1 with `dropped.too_few_stars` 4, US1-S2 with 5, US1-S3 on the
  README's old line (run).

### Implementation

- [ ] T002 [US1] In `crates/finder/src/imaging/stack/service.rs`, in the worker's focus
  gate (`crates/finder/src/imaging/stack/service.rs:1294`), answer `None` for
  `focus::Unmeasurable::TooFewStars`, `Some` of the reading's arcseconds for a reading,
  and set `last.focus_arcsec` and apply the 30 % test only for `Some`, as plan.md
  § Interfaces shows; leave the region rule, `FarOut`'s `soft`, a measure error's
  `solver_failed` and the push of an accepted sub's reading as they are (FR-001, FR-002).
- [ ] T003 [US1] In `crates/finder/tests/console/stack_gate.rs`, replace the literal `1`
  with `0` in `assert_eq!(end.dropped.too_few_stars, 1);` at
  `crates/finder/tests/console/stack_gate.rs:413` and
  `crates/finder/tests/console/stack_gate.rs:661`, and change nothing else in the file
  (spec.md owner approval 1). With T002 and before T003 these two tests fail on that line
  and no other existing test does (run).
- [ ] T004 [US1] In `crates/finder/README.md`'s `## Live stack`, make the dropped reason
  `too_few_stars` read FR-003's line and end the `soft` line with FR-003's sentence
  (FR-003, plan.md § Interfaces).

### Checks

- [ ] T005 [US1] Run `cargo nextest run -p finder --locked --test console -E 'test(/^stack_unmeasured::|^stack_gate::/)'`,
  then both gates (plan.md § Verification).

## Phase 2: User Story 2 - The stack's picture keeps the cores (Priority: P2)

### Tests first

- [ ] T006 [US2] Create `crates/finder/tests/console/stack_picture.rs` with US2-S1,
  US2-S2, US2-S3 and US2-S5 under `#[test]` and US2-S4 under `#[tokio::test(start_paused = true)]`.
  For US2-S1, US2-S2 and US2-S3 build each grey picture as a `finder::imaging::stack::display::Reduced`
  over a `finder::imaging::stack::Colour::new(64, 48)`, every pixel covered, and tone it
  with flat `display::Plane`s, gains `[1.0; 3]` and stretch 10. For US2-S4 give
  `crate::stack_loop::stand_in_rig` a camera of the test's own that wraps
  `scope_node::imaging::synthetic::SyntheticImagingCamera` (made with a
  `scope_node::clock::NodeClock` over `simulator::VirtualClock::new(crate::support::live::START)`),
  answers its `describe`, `status`, `apply` and `abort`, and in `expose` rewrites each
  frame's little-endian samples by column and row as the scenario says; decode
  `stack.png` with `image::load_from_memory`. Add `mod stack_picture;` to
  `crates/finder/tests/console/main.rs` after `mod stack_loop;`. On US1's tip the file
  does not build (`tone_rolled` is absent); with the function but the service's calls
  left on `tone`, US2-S4 fails with 5 pixels at 255 (run).

### Implementation

- [ ] T007 [US2] In `crates/finder/src/imaging/stack/display.rs`, add `KNEE` and
  `tone_rolled` with the private `levels`, `value`, `paint` and `strength` of plan.md
  § Interfaces, `tone` answered through `levels`, `value` and `paint` with its arithmetic
  and bytes unchanged (FR-004).
- [ ] T008 [US2] In `crates/finder/src/imaging/stack/service.rs`, call
  `display::tone_rolled` in `Stacker::save` (`crates/finder/src/imaging/stack/service.rs:723`)
  and `Stacker::make_picture` (`crates/finder/src/imaging/stack/service.rs:780`) where
  they call `display::tone`, with the same arguments (FR-005).
- [ ] T009 [US2] In `crates/finder/README.md`'s `## Live stack`, add FR-006's sentence to
  the display paragraph and its ending to the `stack.png` sentence (FR-006, plan.md
  § Interfaces).

### Checks

- [ ] T010 [US2] Run `cargo nextest run -p finder --locked --test console -E 'test(/^stack_picture::|^stack_display::/)'`,
  then both gates (plan.md § Verification).

## Dependencies

- US2 merges after US1 (`depends_on_merged`): both write
  `crates/finder/src/imaging/stack/service.rs`, the README's `## Live stack` and
  `crates/finder/tests/console/main.rs`.
- Within a story, the tests first, then the implementation, then the checks.
