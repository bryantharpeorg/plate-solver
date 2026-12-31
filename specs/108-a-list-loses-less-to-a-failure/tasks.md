---
description: "Task list for 108-a-list-loses-less-to-a-failure: A List Loses Less to a Failure"
---

# Tasks: A List Loses Less to a Failure

**Prerequisites**: plan.md § Prerequisites before this spec is flipped to `ready`.

**Rules for every story:**
- Change no landed test but the three assertions that spec.md § Owner approvals names, and those only in US2. A `mod` line in a test folder's `main.rs` is the only other change to a landed test file. Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any other landed test fails, the page's end-to-end
  tests included, stop and escalate with its exact output.
- Write only the files the tasks name. No crate or package is added; the specs this one builds on are not edited.
- Copy the words of spec.md's scenarios exactly.
- Every new or changed public item keeps a doc comment that says what it now does (`cargo doc -D warnings`).
- No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - A move that went wrong is tried once more (Priority: P1)

- [ ] T001 [US1] Create `crates/finder/tests/console/imaging_plan_again.rs` with one test for US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8, US1-S9 and US1-S10, and its `mod` line in `crates/finder/tests/console/main.rs`.
- [ ] T002 [US1] Remember the failure and start again in `crates/finder/src/imaging/plan.rs` (FR-001, FR-002, FR-004).
- [ ] T003 [US1] Save it in `crates/finder/src/imaging/plan/store.rs` (FR-003).
- [ ] T004 [US1] Say it in `crates/finder/README.md`, § An imaging plan (FR-007).

## Phase 2: User Story 2 - It says so when it photographs again (Priority: P1)

- [ ] T005 [US2] Add US2-S1, US2-S2, US2-S3, US2-S4 and US2-S5 to `crates/finder/tests/console/imaging_plan_again.rs` and make owner approvals 1 and 2 in `crates/finder/tests/console/imaging_plan_refused.rs`.
- [ ] T006 [US2] Show it in the view in `crates/finder/src/imaging/plan.rs` (FR-005).
- [ ] T007 [US2] Say it in `crates/finder/README.md` (FR-007).

## Phase 3: User Story 3 - Done means that it is over (Priority: P3)

- [ ] T008 [US3] Add US3-S1, US3-S2, US3-S3 and US3-S4 to `crates/finder/tests/console/imaging_plan_again.rs`.
- [ ] T009 [US3] Take the mark off the item under way in the view in `crates/finder/src/imaging/plan.rs` (FR-006).
- [ ] T010 [US3] Say it in `crates/finder/README.md` (FR-007).
- [ ] T011 [US3] Add US3-S5 to `crates/finder/web/src/share.test.ts` and `crates/finder/web/src/test/ending.test.tsx`, both new, then add `hadItsShare` to `crates/finder/web/src/mosaic.ts` and ask it in `planEnds` in `crates/finder/web/src/actions.ts` (FR-008).

## Dependencies

US2 waits for US1 and US3 for US2, because all change `crates/finder/src/imaging/plan.rs`. In each story the tests come first.
