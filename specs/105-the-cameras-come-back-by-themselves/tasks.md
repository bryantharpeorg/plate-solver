---
description: "Task list for 105-the-cameras-come-back-by-themselves: The Cameras Come Back by Themselves"
---

# Tasks: The Cameras Come Back by Themselves

**Prerequisites**: plan.md § Prerequisites before this spec is flipped to `ready`.

**Rules for every story:**
- Change no landed test. A `mod` line in a test folder's `main.rs` is the only other change to a landed test file. Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any other landed test fails, the page's end-to-end
  tests included, stop and escalate with its exact output.
- Write only the files the tasks name. No crate or package is added; the specs this one builds on are not edited.
- Copy the words of spec.md's scenarios exactly.
- Every new or changed public item keeps a doc comment that says what it now does (`cargo doc -D warnings`).
- No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - The node starts a hung driver again (Priority: P1)

- [ ] T001 [US1] Create `crates/scope-node/tests/driver_watch.rs` with one test for US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8, US1-S9, US1-S10 and US1-S11.
- [ ] T002 [US1] Read the table in `crates/scope-node/src/config.rs` and print it (FR-001).
- [ ] T003 [US1] Write the watch, `DriverWatch`, and the ending of the program in `crates/scope-node/src/driver_watch.rs`, with its `mod` line in `crates/scope-node/src/lib.rs` and `rustix`'s feature `process` in `crates/scope-node/Cargo.toml` (FR-003, FR-004, FR-005).
- [ ] T004 [US1] Tell the watch what is heard and what isn't in `crates/scope-node/src/imaging/indi/mod.rs`, and start it in `crates/scope-node/src/main.rs` (FR-002, FR-011, FR-012).
- [ ] T005 [US1] Say it in `crates/scope-node/README.md` and `docs/guide/scope-node.md` (FR-013).

## Phase 2: User Story 2 - The page says what is going on (Priority: P1)

- [ ] T006 [US2] Create `crates/scope-node/tests/driver_watch_health.rs` for US2-S1, `crates/finder/tests/console/status_driver.rs` for US2-S2, US2-S3 and US2-S6 with its `mod` line in `crates/finder/tests/console/main.rs`, and `crates/finder/web/src/test/driver.test.tsx` for US2-S4 and US2-S5.
- [ ] T007 [US2] Add the field to `crates/scope-link/proto/scope_node/v1/scope_node.proto` and fill it in `crates/scope-node/src/health.rs`, joined in `crates/scope-node/src/main.rs` (FR-006, FR-012).
- [ ] T008 [US2] Say it in the row and answer it from `Board`, in `crates/finder/src/status.rs`, and on the page in `crates/finder/web/src/gear.ts` (FR-007).
- [ ] T009 [US2] Say it in `crates/finder/README.md` and `crates/scope-node/README.md` (FR-013).

## Phase 3: User Story 3 - The window heater comes back too (Priority: P2)

- [ ] T010 [US3] Create `crates/scope-node/tests/driver_heater.rs` with one test for each of US3-S1, US3-S2, US3-S3 and US3-S4.
- [ ] T011 [US3] Keep and send the heater in `crates/scope-node/src/imaging/indi/mod.rs` (FR-008).
- [ ] T012 [US3] Say it in `crates/scope-node/README.md` (FR-013).

## Phase 4: User Story 4 - The list waits, goes on, or puts the telescope away (Priority: P1)

- [ ] T013 [US4] Create `crates/finder/tests/console/imaging_plan_driver.rs` with one test for US4-S1, US4-S2, US4-S3, US4-S4, US4-S5, US4-S6, US4-S8 and US4-S9, and its `mod` line in `crates/finder/tests/console/main.rs`. Add US4-S7 and US4-S10 to `crates/finder/web/src/test/driver.test.tsx`.
- [ ] T014 [US4] Give the scripted parts and the real ones the driver's state in `crates/finder/src/imaging/plan/script.rs` and `crates/finder/src/imaging/plan/console.rs` (FR-009, FR-012).
- [ ] T015 [US4] Wait, go on and end by it in `crates/finder/src/imaging/plan.rs` (FR-009, FR-010).
- [ ] T016 [US4] Say the wait and the end on the page in `crates/finder/web/src/guide.ts` and `crates/finder/web/src/alone.ts`, and all of it in `crates/finder/README.md` (FR-010, FR-013).

## Dependencies

US2 and US3 wait for US1, and US4 waits for US2. In each story the tests come first.
