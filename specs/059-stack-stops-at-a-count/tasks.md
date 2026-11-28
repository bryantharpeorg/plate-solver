---
description: "Task list for 059-stack-stops-at-a-count: The Live Stack Stops at a Count"
---

# Tasks: The Live Stack Stops at a Count

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at e6b92e5d;
- this spec is re-anchored on whichever of 052 to 058 has landed: met at e6b92e5d, where
  052 to 056 and 058 had landed and 057 its US1 to US4;
- the owner decisions in spec.md are answered and the approvals given: met, decision 3
  settled by the owner and decisions 1, 2, 4 and 5 answered with their recommendations
  ("Flip 059, recs + fix", 2026-11-28);
- a cynical review of this trio, folded: met (review r1, with the owner's scope);
- every story has been probe-built from this text: met (round 1 on `probe/059-r1`, tip
  eb1670d6, its defects folded and proven to d5bd8c00, and the owner's C13 fix proven to
  34646b15);
- the page half has run once: met on the probes (`CI=1 npm run e2e` at each story's tip,
  at eb1670d6 and at d5bd8c00), and 41 of 41 on the replay onto e6b92e5d;
- no operator-staged file is needed: met.

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`. If an existing test fails, stop and
  escalate with its exact output. A test file an earlier story of this spec created is
  an existing test. The exceptions: each story's `mod` line in
  `crates/finder/tests/console/main.rs` or `crates/finder/tests/mcp/main.rs`, in its
  alphabetical place and naming a module of lower-case letters and `_` only; US2's two
  literals of `crates/finder/tests/mcp/stack.rs` (spec.md owner approval 1); and US3's
  two list entries in `crates/finder/web/playwright.config.ts` (spec.md owner approval
  2).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates.
- `crates/scope-node`, `crates/scope-link`, `proto/`, `crates/simulator`, the plate
  solver's crates and the databases are never touched; in `crates/finder/src/imaging/`,
  only `stack/service.rs` changes, and the calibration library, the steering, the
  imaging run and the solving are not edited. Nothing is added under
  `crates/finder/tests/support/`.
- Copy the words of spec.md's FRs and of plan.md § Interfaces exactly, the README's
  among them.
- No test downloads anything, and no test writes outside `CARGO_TARGET_TMPDIR`. Run no
  tool the gates don't run, and do not set `CARGO_TARGET_DIR`.
- The results said here before each story's implementation are the probe's
  (plan.md § What was run and what was read), where it ran them.

## Phase 1: User Story 1 - The live stack ends at a count (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/stack_count.rs` with one test for
  each of US1-S1 to US1-S7 under `#[tokio::test(start_paused = true)]` on the stand-in
  rig of spec.md § User Scenarios (`crate::stack_loop::stand_in_rig` with the scenario's
  `ScriptedSolver`, `crate::stack_loop::Scripted` and
  `finder::imaging::solver::SolveError` for US1-S1's script, and no camera of its own;
  for US1-S7, `finder::imaging::run::script::{Script, Step}` and
  `finder::imaging::run::console::stack` given to the rig's `state` through
  `with_imaging_run_steps`, and the rig's `app` a new `finder::router` over it),
  helpers that send a request through `crate::support::live::request`, read
  `GET /api/imaging` every 100 ms until its `stack`, or for US1-S7 its `run`, meets a
  condition (within 120 s of paused time), read it with `tokio::task::yield_now` between
  reads (a 1 ms sleep every 200th) until a window holds (US1-S5), sum the twelve
  `dropped` reasons, read the count out of
  `the stack already holds {n} subs`, and read `stack.json` and `stack.fits`'s cards
  (`crate::stack_loop::cards`), and add `mod stack_count;` to
  `crates/finder/tests/console/main.rs` after `mod stack_console;`. On f6d4f5fd's source
  `subs` is an unknown key, so each `POST` with it answers 400 and all seven fail (run).

### Implementation

- [ ] T002 [US1] In `crates/finder/src/imaging/stack/service.rs`, import 037's
  `MAX_SUBS` (`crate::imaging::run::MAX_SUBS`), and add `StartRequest::subs` and
  `OptionsView::subs` (absent when `None`), the `subs` check in `start` after `stretch`'s,
  then the run's refusal (with `subs` given and an imaging run on, read through the
  runner `Imaging` holds, 409 `an imaging run is running: stop it to change subs`), both
  before the running branch, the running stack's `subs` (refused 409 at or below
  `stacked`, once an ending is marked or once `ended_reason` is set, before `gains` and
  `stretch` are set; else set), and a new stack's `options.subs` (FR-001, FR-003, FR-004;
  plan.md § Interfaces).
- [ ] T003 [US1] In the same file, move `end`'s body into `fn mark(run: &mut Run, …)`,
  which `end` calls under its lock, and make the worker, as it records a stacked sub,
  mark the ending `count` under that same lock once `stacked` reaches `options.subs`,
  make the picture then, and right after the lock call `imaging.abort()` when its mark
  won (FR-002; plan.md § Interfaces). Leave 035's finalizer, pixel pass and file names
  where they are.
- [ ] T004 [US1] Run the `lint` and `test` gates with every existing test unchanged and
  green, `stack_console.rs`, `stack_loop.rs`, `stack_camera.rs`, `stack_gate.rs`, the
  `steering_*.rs` files, the `imaging_run*.rs` files and
  `crates/finder/tests/mcp/stack.rs` among them, then commit the green story (FR-001 to
  FR-004; US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7).

## Phase 2: User Story 2 - MCP and the README carry the count (Priority: P2)

### Tests first

- [ ] T005 [US2] Create `crates/finder/tests/mcp/stack_count.rs` with its own MCP rig
  (a console over a scope node with the synthetic imaging camera at 1 s subs and the
  finder camera's frames every 500 ms, an imaging
  solver answering `ImagingSolve::from_cd` at a fixed place and a measure of 50 stars at
  2 px, served through `crate::support::mcp::app` at `127.0.0.1`), one test for US2-S1
  under `#[tokio::test(start_paused = true)]` and one for US2-S2 under `#[test]`, reading
  `crates/finder/README.md` from `env!("CARGO_MANIFEST_DIR")`, the README's section with
  each run of white space as one space, and add `mod stack_count;` to
  `crates/finder/tests/mcp/main.rs` after `mod stack;`. On US1's source the tool's schema
  lists no `subs` and the README has no `### A count`, so both fail (run).
- [ ] T006 [US2] In `crates/finder/tests/mcp/stack.rs`, replace the description literal
  at `crates/finder/tests/mcp/stack.rs:272` with FR-005's and the keys at
  `crates/finder/tests/mcp/stack.rs:280` with
  `["focus_gate", "gains", "on", "reject", "stretch", "subs"]` (rustfmt wraps it over four
  lines), and nothing else (spec.md owner approval 1). On US1's source it fails (run).

### Implementation

- [ ] T007 [US2] In `crates/finder/src/mcp/tools.rs`, give `StackingArguments` `subs`
  after `stretch`, and `set_stacking` FR-005's description (FR-005; plan.md
  § Interfaces).
- [ ] T008 [US2] In `crates/finder/README.md`, change the `set_stacking` entry, the
  `POST /api/imaging/stack` row and the view keys' `ended_reason`, and add `### A count`
  and `### The longest exposure a stack keeps to` at the end of `## Live stack`, each as
  plan.md § Interfaces gives it (FR-006).
- [ ] T009 [US2] Run the `lint` and `test` gates with every existing test unchanged and
  green but the two literals of T006, US1's test file, `imaging_run_docs.rs`,
  `crates/finder/tests/mcp/finder_focus.rs` and `crates/finder/tests/mcp/imaging_align.rs`
  among them, then commit the green story (FR-005, FR-006; US2-S1, US2-S2).

## Phase 3: User Story 3 - The Stack block takes a count (Priority: P2)

### Tests first

- [ ] T010 [US3] Create `crates/finder/web/src/components/StackCount.test.tsx` with the
  page rig's views of spec.md § User Scenarios and tests for US3-S1 and US3-S2, every
  query held to the region `Stack`. On US1's source the field and the lines are absent,
  so 3 of its 4 tests fail (run); the fourth asserts that a stack stopped before its
  count shows neither line.
- [ ] T011 [US3] Create `crates/finder/web/e2e/stack-count.spec.ts` for US3-S3, with
  `stack.spec.ts`'s off-red scanner, its locators held to the region `Stack` but the
  night switch's, and a `finally` that sends `DELETE /api/imaging/stack`; add
  `"**/stack-count.spec.ts"` after `"**/stack.spec.ts"` in the default project's
  `testIgnore` and the simulate project's `testMatch` of
  `crates/finder/web/playwright.config.ts` (spec.md owner approval 2). Before the page's
  change it fails at the 60 s test timeout, its `fill` waiting for the absent field (run).

### Implementation

- [ ] T012 [US3] In `crates/finder/web/src/api.ts`, add `options.subs`, the ending
  `count` and `StackStart`'s `subs`; in `components/StackBlock.tsx`, add the
  `Stop after (subs)` field, emptied when a start answers 200, and its body, and the
  `Stops at` and `Stopped at` lines, as
  FR-007 and plan.md § Interfaces give them. Run `npm run build` and commit
  `crates/finder/web/dist`.
- [ ] T013 [US3] Run the `lint` and `test` gates with every existing test unchanged and
  green, `StackBlock.test.tsx`, `SteeringBlock.test.tsx`, `TrackControl.test.tsx` and
  `e2e/stack.spec.ts` among them, then commit the green story (FR-007, FR-008; US3-S1,
  US3-S2, US3-S3).

## Execution Order

```text
US1 -> US2
   \-> US3
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`, and
  whichever of 052 to 058 has landed at the flip.
- **US2** starts once US1 has merged: its tool's `subs` is the route's.
- **US3** starts once US1 has merged: the page's field and its browser test need US1's
  `subs`. US2 and US3 write no file in common and may run side by side.
- **`[P]`** marks nothing here: each story's implementation follows its tests.
