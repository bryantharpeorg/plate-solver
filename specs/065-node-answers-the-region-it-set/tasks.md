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
- Never edit an existing test, golden, fixture, `crates/scope-node/tests/support/`,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If
  an existing test fails, stop and escalate with its exact output.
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

## Phase 1: User Story 1 - A settings change that sets the binning and the region answers the region asked for (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/scope-node/tests/indi_region_answer.rs` with `mod support;`,
  its own `Clock` and `camera`, the constants `WHOLE`, `TILE` and `TILE_AT_2`, the
  helpers of plan.md § Interfaces, one test for each of US1-S1 to US1-S5 under
  `#[tokio::test(start_paused = true)]`, each playing its script to its end with
  `Scripts::finish`, and one for US1-S6 under `#[test]`, named as plan.md § Interfaces
  names them, every expected answer written as a literal from the script's own
  messages. Before T002 and T003, US1-S1, US1-S2, US1-S4, US1-S5 and US1-S6 fail and
  US1-S3 passes (run: at 21d5354a the focus region is answered with the whole sensor,
  the put-back with the tile; the README has no such paragraph).

### Implementation

- [ ] T002 [US1] In `crates/scope-node/src/imaging/indi/mod.rs`, give `ApplyFlight` the
  field `asked: Option<Roi>` with its doc comment, set it to
  `edit.binning.and(edit.roi)` in `apply`'s first flight, carry it to the next flight in
  `apply_answer`, and in `apply_answer`, before the `Alert` check, pass over a
  `CCD_FRAME` while `flight.asked.take()` is a region that `in_force().roi` is not,
  leaving `self.deadline` as it is; update `apply_answer`'s doc comment (FR-001,
  FR-002; plan.md § Interfaces).
- [ ] T003 [US1] In `crates/scope-node/README.md`, add plan.md § Interfaces' paragraph
  to `## The imaging camera`, after the paragraph on `neutral` (FR-003).
- [ ] T004 [US1] Run the `lint` and `test` gates with every existing test unchanged and
  green, `crates/scope-node/tests/indi_settings.rs` and `indi_expose.rs` among them,
  then commit the green story (FR-001 to FR-003; US1-S1, US1-S2, US1-S3, US1-S4,
  US1-S5, US1-S6).

## Execution Order

```text
US1
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **`[P]`** marks nothing here: the implementation follows the tests.
