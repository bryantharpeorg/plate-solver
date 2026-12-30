---
description: "Task list for 107-a-stopped-photo-stays-stopped: A Stopped Photo Stays Stopped"
---

# Tasks: A Stopped Photo Stays Stopped

**Prerequisites**: plan.md § Prerequisites before this spec is flipped to `ready`.

**Rules for every story:**
- Change no landed test. A `mod` line in a test folder's `main.rs` is the only other change to a landed test file. Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any other landed test fails, the page's end-to-end
  tests included, stop and escalate with its exact output.
- Write only the files the tasks name. No crate or package is added; the specs this one builds on are not edited.
- Copy the words of spec.md's scenarios exactly.
- Every new or changed public item keeps a doc comment that says what it now does (`cargo doc -D warnings`).
- No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - Stopping while a photo arrives frees the camera (Priority: P1)

- [ ] T001 [US1] Write the unit tests for US1-S1, US1-S2, US1-S3 and US1-S4 in `crates/finder/src/imaging/frames.rs`, and create `crates/finder/tests/console/imaging_abort_receiving.rs` for US1-S5 and US1-S6 with its `mod` line in `crates/finder/tests/console/main.rs`.
- [ ] T002 [US1] Guard every write of a photo's task in `crates/finder/src/imaging/frames.rs` (FR-001).
- [ ] T003 [US1] End a `receiving` photo without a task in `abort()` in `crates/finder/src/imaging/mod.rs` (FR-002), and leave `exposing` as it is (FR-003).

## Dependencies

One story. The tests come first.
