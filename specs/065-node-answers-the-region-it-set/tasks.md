---
description: "Task list for 065-node-answers-the-region-it-set: The Node Answers the Region It Set"
---

# Tasks: The Node Answers the Region It Set

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at 21d5354a;
- `main` is still as read: met at 21d5354a when drafted;
- the owner decisions in spec.md are settled: not met, three open, each with its
  recommendation, which the scenarios are written to;
- the story has been probe-built from this text: not met;
- no operator-staged file is needed: met.

**Rules for the story:**
- Never edit a golden, fixture, `crates/scope-node/tests/support/`, `scripts/ci/`,
  `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. Of the existing
  tests, change only the eight lines plan.md § Interfaces names (spec.md owner approval
  3). If any other existing test fails, stop and escalate with its exact output.
- Write only the files the tasks name; they are the story's `writes` in plan.md
  § Refinement Record. A story that needs another file escalates.
- `crates/finder`, `crates/simulator`, `crates/scope-link`, `proto/`, the plate
  solver's crates and the databases are never touched.
- Copy the words of spec.md's FRs and of plan.md § Interfaces exactly, the README's
  paragraph among them. Say "imaging camera" or "camera", never "finder" alone.
- No test downloads anything, opens a socket or starts a program. Run no tool the gates
  don't run, and do not set `CARGO_TARGET_DIR`.
- The results said here before the implementation are the probe's (plan.md § What was
  run and what was read), where it ran them.

## Phase 1: User Story 1 - A settings change answers the camera's last word on each vector (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/scope-node/tests/indi_region_answer.rs` with `mod support;`,
  its own `Clock` and `camera`, the constants `WHOLE`, `TILE`, `TILE_AT_2`, `TILE_AT_3`,
  `WHOLE_AT_3`, `TILE_AT_4` and `WHOLE_AT_4`, the helpers of plan.md § Interfaces, one
  test for each of US1-S1 to US1-S5 and US1-S7 under
  `#[tokio::test(start_paused = true)]`, each playing its script to its end with
  `Scripts::finish`, and one for US1-S6 under `#[test]`, named as plan.md § Interfaces
  names them, every expected answer and instant written as a literal from the script's
  own messages and the scenarios. Before T002 and T003, all seven fail (run: at
  21d5354a the focus region is answered with the whole sensor, the put-back with the
  tile, a refused region's next change with the region re-sent, a rounded echo instead of
  the verdict; the README has no such paragraph).

### Implementation

- [ ] T002 [US1] In `crates/scope-node/src/imaging/indi/mod.rs`, add `ANSWER_QUIET`
  after `ANSWER_WAIT`, give `ApplyFlight` the fields `until` and `last` with their doc
  comments, replace `apply_answer` with `apply_heard` and `apply_judge`, call
  `apply_heard` from the connected element handler, and in `deadline_fired` judge a
  flight that has a `last` and fail one that has none with 030's words, as plan.md
  § Interfaces gives them (FR-001, FR-002).
- [ ] T003 [US1] In `crates/scope-node/README.md`, add plan.md § Interfaces' paragraph
  to `## The imaging camera`, after the paragraph on `neutral` (FR-003).
- [ ] T004 [US1] In `crates/scope-node/tests/indi_settings.rs`,
  `crates/scope-node/tests/indi_expose.rs`, `crates/scope-node/tests/indi_finder.rs` and
  `crates/scope-node/tests/indi_finder_node.rs`, change the eight lines plan.md
  § Interfaces names, and nothing else (FR-001, SC-002; spec.md owner approval 3).
- [ ] T005 [US1] Run the `lint` and `test` gates with every other existing test
  unchanged and green, then commit the green story (FR-001 to FR-003; US1-S1, US1-S2,
  US1-S3, US1-S4, US1-S5, US1-S6, US1-S7).

## Execution Order

```text
US1
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **`[P]`** marks nothing here: the implementation follows the tests.
