---
description: "Task list for 065-node-answers-the-region-it-set: The Node Answers the Region It Set"
---

# Tasks: The Node Answers the Region It Set

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at 21d5354a;
- `main` is still as read: met, `main` is 21d5354a at the fold of probe round 1;
- the owner decisions in spec.md are settled: met, the owner answered all three on
  2026-11-30, and the scenarios are written to the answers;
- the stories have been probe-built from this text: met, probe round 1 built both from
  it alone (0 blocking, 6 clarity defects, all folded);
- no operator-staged file is needed: met.

All met; the owner flipped the spec to `ready` on 2026-11-30 ("Flip 065").

**Rules for both stories:**
- Never edit a golden, fixture, `crates/scope-node/tests/support/`, `scripts/ci/`,
  `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. Of the existing
  tests, change only the eight lines plan.md § Interfaces names (spec.md owner approval
  3). If any other existing test fails, stop and escalate with its exact output.
- Write only the files the tasks name; they are each story's `writes` in plan.md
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
  test for each of US1-S1 to US1-S5 and US1-S7 to US1-S9 under
  `#[tokio::test(start_paused = true)]`, each playing its script to its end with
  `Scripts::finish`, and one for US1-S6 under `#[test]`, named as plan.md § Interfaces
  names them, every expected answer and instant written as a literal from the script's
  own messages and the scenarios. Before T002 and T003, all nine fail (run: at
  21d5354a the focus region is answered with the whole sensor, the put-back with the
  tile, a refused region answered, not refused, with the whole sensor the driver
  re-sent, a rounded echo instead of the verdict, US1-S8's tile with the re-sent whole
  sensor, US1-S9's tile at once, not 500 ms after; the README has no such paragraph).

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
  US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8, US1-S9).

## Phase 2: User Story 2 - A refusal fails with the camera's own words (Priority: P2)

### Tests first

- [ ] T006 [US2] In `crates/scope-node/tests/indi_region_answer.rs`, add one test,
  `a_refusal_fails_with_the_camera_s_own_words` under
  `#[tokio::test(start_paused = true)]`, playing US2-S1's script to its end with
  `Scripts::finish` and comparing each change's whole `Result` with `assert_eq!`, its
  `message` elements written whole in the script as plan.md § Interfaces gives them;
  change no other test. Before T007 it fails (run: at US1's tip the first refusal reads
  `the camera refused CCD_FRAME: `).

### Implementation

- [ ] T007 [US2] In `crates/scope-node/src/imaging/indi/mod.rs`, add `words` after
  `parse_number`, read a `message` element's words with it in `Devices::record`, give
  `Device`'s `message` its new doc comment, and start `message_of` from
  `words(element.attr("message"))`, as plan.md § Interfaces (US2) gives them (FR-004).
- [ ] T008 [US2] Run the `lint` and `test` gates with every other test unchanged and
  green, then commit the green story (FR-004; US2-S1).

## Execution Order

```text
US1 -> US2 (depends_on_merged)
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **US2** starts from a `main` that holds US1: it adds a test to US1's new test file,
  changes the adapter US1 changes, and its first refusal is judged by US1's rule.
- **`[P]`** marks nothing here: the implementation follows the tests.
