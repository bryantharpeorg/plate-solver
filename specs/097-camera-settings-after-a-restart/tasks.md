---
description: "Task list for 097-camera-settings-after-a-restart: The Camera's Settings Come Back After a Restart"
---

# Tasks: The Camera's Settings Come Back After a Restart

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met at c7a85c68;
- the owner answers D1 and approves the four test edits in spec.md § Owner approvals.

**Rules for the story:**
- Edit no existing test but the four the owner approvals name, as they say. Never edit a golden,
  fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If
  any other existing test fails, stop and escalate with its exact output.
- Write only the files the tasks name. A story that needs another file escalates. No crate is
  added; `Cargo.toml`, `Cargo.lock` and `proto/` are never edited.
- Copy the names, values and words of spec.md's scenarios and of plan.md § The README exactly.
- Every changed item keeps its doc comment, saying what it now does (`cargo doc -D warnings`).
- The tests run in paused time over the simulated INDI server. No test needs a camera, a network
  or a file outside the repository. No committed text names a host, network, place or observer.

## Phase 1: User Story 1 - A camera that restarts goes on with the settings it had (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/scope-node/tests/indi_restart.rs` with one test for each of US1-S1,
  US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8, US1-S9 and US1-S10 (plan.md § The test file). US1-S8 is a
  plain `#[test]`; the others are `#[tokio::test(start_paused = true)]`. Each ends with
  `scripts.finish().await`. US1-S1 to US1-S7 and US1-S10 fail before
  T003, and US1-S8 before T004; US1-S9's first camera passes before T003 and must go on passing.
- [ ] T002 [US1] Make owner approval 1 in `crates/scope-node/tests/indi_settings.rs`, owner approval
  2 in `crates/scope-node/tests/indi_finder.rs` and owner approvals 3 and 4 in
  `crates/scope-node/tests/indi_finder_node.rs`, with each test's comments saying what its script
  now does.

### Implementation

- [ ] T003 [US1] In `crates/scope-node/src/imaging/indi/mod.rs`: the kept settings in place of the
  one set temperature, `keep` and `to_send` (FR-001, FR-002); `apply` split at `send_settings`, `settings_done` as the
  one end of a change, `Phase::Settings` and `step_8` (FR-002, FR-003); and the dropped camera at
  the top of `element` (FR-004), as plan.md § Interfaces says.
- [ ] T004 [US1] In `crates/scope-node/README.md`: the two paragraphs of plan.md § The README
  (FR-005).

## Dependencies

One story. T001 and T002 first, then T003 and T004.
