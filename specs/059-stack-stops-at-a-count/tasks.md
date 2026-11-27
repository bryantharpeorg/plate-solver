---
description: "Task list for 059-stack-stops-at-a-count-and-stacks-again: The Live Stack Stops at a Count and Stacks a Saved Stack Again"
---

# Tasks: The Live Stack Stops at a Count and Stacks a Saved Stack Again

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at f6d4f5fd;
- 052 to 055 have landed and this spec is re-anchored on them: not met;
- the owner decisions in spec.md are answered and the approvals given: not met, none
  is answered;
- a cynical review of this trio, folded: not met;
- every story has been probe-built from this text: not met;
- the page half has run once: met on the probe (`CI=1 npm run e2e`, 35 of 35);
- no operator-staged file is needed: met.

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`. If an existing test fails, stop and
  escalate with its exact output. A test file an earlier story of this spec created is
  an existing test. The exceptions: each story's `mod` lines in
  `crates/finder/tests/console/main.rs` or `crates/finder/tests/mcp/main.rs`, each in
  its alphabetical place and naming a module of lower-case letters and `_` only; US3's
  two literals of `crates/finder/tests/mcp/stack.rs` (spec.md owner approval 1); and
  US4's two list entries in `crates/finder/web/playwright.config.ts` (spec.md owner
  approval 2).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates.
- `crates/scope-node`, `crates/scope-link`, `proto/`, `crates/simulator`, the plate
  solver's crates and the databases are never touched; in `crates/finder/src/imaging/`,
  only `stack/service.rs` changes, and the calibration library, the steering, the
  imaging run and the solving are not edited. Nothing is added under
  `crates/finder/tests/support/`.
- Copy the words of spec.md's FRs and of plan.md § Interfaces exactly, the README's and
  the glossary's among them. Write the code of plan.md § Interfaces and no more: US2 has
  no room for extra helpers or doc comments (plan.md § Plan traps 1).
- No test downloads anything, and no test writes outside `CARGO_TARGET_TMPDIR`. Run no
  tool the gates don't run, and do not set `CARGO_TARGET_DIR`.
- The results said here before each story's implementation are the probe's
  (plan.md § What was run and what was read), where it ran them.

## Phase 1: User Story 1 - The live stack ends at a count (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/stack_count.rs` with one test for
  each of US1-S1, US1-S2 and US1-S3 under `#[tokio::test(start_paused = true)]` on the
  stand-in rig of spec.md § User Scenarios (`crate::stack_loop::stand_in_rig` with
  `ScriptedSolver::new()` and no camera of its own), helpers that send a request through
  `crate::support::live::request`, read `GET /api/imaging`'s `stack` every 100 ms until
  a condition holds (within 120 s of paused time), sum the twelve `dropped` reasons, and
  read `stack.json` and `stack.fits`'s cards (`crate::stack_loop::cards`), and add
  `mod stack_count;` to `crates/finder/tests/console/main.rs` after `mod stack_console;`.
  On f6d4f5fd's source `subs` is an unknown key, so each `POST` with it answers 400 and
  all three fail (run).

### Implementation

- [ ] T002 [US1] In `crates/finder/src/imaging/stack/service.rs`, add `MAX_SUBS`,
  `StartRequest::subs` and `OptionsView::subs` (absent when `None`), the `subs` check in
  `start` after `stretch`'s, the running stack's `subs` (refused at or below `stacked`,
  else set), a new stack's `options.subs`, and the worker's end at the count after it
  records a stacked sub, with the picture made and `imaging.abort()` when its `end`
  wins (FR-001 to FR-004; plan.md § Interfaces).
- [ ] T003 [US1] In the same file, move the finalizer out of `start` into
  `fn finish(self: &Arc<Self>, tasks: Vec<JoinHandle<()>>)`, which awaits the tasks in
  order; give `Run` its `name` (`"stack"` for a stack from the camera) and `save` and
  `write_manifest` the argument `name`, writing `{name}.fits`, `{name}.png` and
  `{name}.json`; and move the worker's pixel pass into
  `async fn add_pixels(...) -> Result<Pass, &'static str>` with
  `struct Pass { added, missing }`, which the worker calls; nothing they do changes
  (FR-005; plan.md § Interfaces).
- [ ] T004 [US1] Run the `lint` and `test` gates with every existing test unchanged and
  green, `stack_console.rs`, `stack_loop.rs`, `stack_camera.rs`, `stack_accumulate.rs`,
  the `steering_*.rs` files, the `imaging_run*.rs` files and
  `crates/finder/tests/mcp/stack.rs` among them, then commit the green story (FR-001 to
  FR-005; US1-S1, US1-S2, US1-S3).

## Phase 2: User Story 2 - A saved stack is stacked again with the masters the library holds now (Priority: P1)

### Tests first

- [ ] T005 [US2] Create `crates/finder/tests/console/stack_again.rs` with one test for
  each of US2-S1, US2-S2 and US2-S3 under `#[tokio::test(start_paused = true)]` on the
  stand-in rig, using `crate::stack_loop::wait_stack` and
  `crate::calibration_console::wait_until`, helpers that read every file under a folder
  with its bytes, the bytes after a FITS header, and a JSON file, and the hand-written
  `stack.json` files of US2-S3, and add `mod stack_again;` to
  `crates/finder/tests/console/main.rs` after `mod stack_accumulate;`. On US1's source
  `from` is an unknown key, so each `POST` with it answers 400 and all three fail (run).

### Implementation

- [ ] T006 [US2] In `crates/finder/src/imaging/stack/service.rs`, add
  `StartRequest::from`, `StackView::restack` (absent when `None`, `None` for a stack from
  the camera), `Deserialize` on `OptionsView` and `Camera` with `#[serde(default)]` on
  `OptionsView::subs`, and `start`'s `from` checks: before the running branch, the 400s;
  in it, first the 409 for `from`, and after `reject`'s and `focus_gate`'s, the 409 for
  `subs` on a stack being stacked again; after it, the hand-over to `stack_again`
  (FR-006; plan.md § Interfaces).
- [ ] T007 [US2] In the same file, add `Saved`, `SavedSub`, `Saved::read`,
  `Saved::stacked`, `cannot`, `reserve` and `saved_solve`, and `stack_again`, which reads
  and reserves in one blocking step, checks for a running stack again under the counts
  lock, stores its run named `stack-{n}`, spawns `again` and hands it to `finish`
  (FR-007, FR-008; plan.md § Interfaces).
- [ ] T008 [US2] In the same file, add `again`, which walks the saved stack's stacked
  subs in order through their sidecars, the placement and judge, and `add_pixels`,
  records each as a stack does, makes the picture every `DISPLAY_EVERY` and at the last,
  and ends `done`; give `Pass` the sub's `key` and `DATE-OBS`, and `SavedReference` a
  `date` in place of `start`, which `stack_cards` writes as `DATE-OBS` and the worker
  sets to `fits::utc(accepted.frame.start).1`; and make `stop()` abort the camera only
  for a stack whose `restack` is `None` (FR-009 to FR-011; plan.md § Interfaces).
- [ ] T009 [US2] Run the `lint` and `test` gates with every existing test unchanged and
  green, US1's test file, `stack_console.rs` and the `calibration*.rs` files among them,
  then commit the green story (FR-006 to FR-011; US2-S1, US2-S2, US2-S3).

## Phase 3: User Story 3 - MCP and the README carry the count and stacking again (Priority: P2)

### Tests first

- [ ] T010 [US3] Create `crates/finder/tests/mcp/stack_again.rs` with its own MCP rig
  (a console over a scope node with the synthetic imaging camera at 500 ms, an imaging
  solver answering `ImagingSolve::from_cd` at a fixed place and a measure of 50 stars at
  2 px, served through `crate::support::mcp::app` at `127.0.0.1`), one test for US3-S1
  under `#[tokio::test(start_paused = true)]` and one for US3-S2 under `#[test]`, reading
  `crates/finder/README.md` from `env!("CARGO_MANIFEST_DIR")` and `GLOSSARY.md` from
  `../../` beside it, the README's section with each run of white space as one space,
  and add `mod stack_again;` to `crates/finder/tests/mcp/main.rs` after `mod stack;`. On
  US2's source the tool's schema lists no `subs` and the README has no `### A count`, so
  both fail (run).
- [ ] T011 [US3] In `crates/finder/tests/mcp/stack.rs`, replace the description literal
  at `crates/finder/tests/mcp/stack.rs:272` with FR-012's and the keys at
  `crates/finder/tests/mcp/stack.rs:280` with
  `["focus_gate", "from", "gains", "on", "reject", "stretch", "subs"]`, and nothing else
  (spec.md owner approval 1). On US2's source both fail.

### Implementation

- [ ] T012 [US3] In `crates/finder/src/mcp/tools.rs`, give `StackingArguments` `subs`
  and `from` after `stretch`, and `set_stacking` FR-012's description (FR-012; plan.md
  § Interfaces).
- [ ] T013 [US3] In `crates/finder/README.md`, change the `set_stacking` entry, the
  `POST /api/imaging/stack` row and the view keys' `ended_reason`, add the `restack`
  key, and add `### A count`, `### Stacking a saved stack again` and
  `### The longest exposure a stack keeps to` at the end of `## Live stack`; in
  `GLOSSARY.md`, add **Stacking again** after **Reference sub**; each as plan.md
  § Interfaces gives it (FR-013, FR-014).
- [ ] T014 [US3] Run the `lint` and `test` gates with every existing test unchanged and
  green but the two literals of T011, the earlier stories' test files,
  `imaging_run_docs.rs`, `crates/finder/tests/mcp/finder_focus.rs` and
  `crates/finder/tests/mcp/imaging_align.rs` among them, then commit the green story
  (FR-012 to FR-014; US3-S1, US3-S2).

## Phase 4: User Story 4 - The Stack block takes a count and stacks a saved stack again (Priority: P2)

### Tests first

- [ ] T015 [US4] Create `crates/finder/web/src/components/StackAgain.test.tsx` with the
  page rig's views of spec.md § User Scenarios and tests for US4-S1, US4-S2 and US4-S3,
  every query held to the region `Stack`. On US3's source the field, the button and the
  lines are absent, so every test that looks for one fails (run: 4 of 5; the fifth
  asserts that `Stack again` is absent).
- [ ] T016 [US4] Create `crates/finder/web/e2e/stack-again.spec.ts` for US4-S4, with
  `stack.spec.ts`'s off-red scanner, its locators held to the region `Stack` but the
  night switch's, and a `finally` that sends `DELETE /api/imaging/stack`; add
  `"**/stack-again.spec.ts"` after `"**/stack.spec.ts"` in the default project's
  `testIgnore` and the simulate project's `testMatch` of
  `crates/finder/web/playwright.config.ts` (spec.md owner approval 2). Before US4 it
  fails at the missing field (not run).

### Implementation

- [ ] T017 [US4] In `crates/finder/web/src/api.ts`, add `restack`, `options.subs`, the
  endings `count` and `done`, and `StackStart`'s `subs` and `from`; in
  `components/StackBlock.tsx`, add the `Stop after (subs)` field and its body, the
  `Stops at`, `Stopped at`, `Stacking the saved stack` and `Stacked again without` lines,
  the status's picture name, and `Stack again` with its line, as FR-015, FR-016 and
  plan.md § Interfaces give them. Run `npm run build` and commit
  `crates/finder/web/dist`.
- [ ] T018 [US4] Run the `lint` and `test` gates with every existing test unchanged and
  green, `StackBlock.test.tsx`, `SteeringBlock.test.tsx` and `e2e/stack.spec.ts` among
  them, then commit the green story (FR-015 to FR-017; US4-S1, US4-S2, US4-S3, US4-S4).

## Execution Order

```text
US1 -> US2 -> US3
          \-> US4
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`, and 052 to
  055.
- **US2** starts once US1 has merged: it calls US1's `finish` and `add_pixels`, and its
  first stacks end at US1's count.
- **US3** starts once US2 has merged: its tool starts a stack stacked again, and its
  README describes it.
- **US4** starts once US2 has merged: the page's `Stack again` and its browser test need
  US2's `from`. US3 and US4 write no file in common and may run side by side.
- **`[P]`** marks nothing here: each story's implementation follows its tests.
