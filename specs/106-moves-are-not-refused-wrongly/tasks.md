---
description: "Task list for 106-moves-are-not-refused-wrongly: Moves Are Not Refused Wrongly"
---

# Tasks: Moves Are Not Refused Wrongly

**Prerequisites**: plan.md § Prerequisites before this spec is flipped to `ready`.

**Rules for every story:**
- Change no landed test but the one in spec.md § Owner approvals, in T009. A `mod` line in a test folder's `main.rs` is the only other change to a landed test file. Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any other landed test fails, the page's end-to-end
  tests included, stop and escalate with its exact output.
- Write only the files the tasks name. No crate or package is added; the specs this one builds on are not edited.
- Copy the words of spec.md's scenarios exactly.
- Every new or changed public item keeps a doc comment that says what it now does (`cargo doc -D warnings`).
- No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - Every turn is counted the way it was made (Priority: P1)

- [ ] T001 [US1] Create `crates/finder/tests/motion/goto/turns.rs` with one test for US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6 and US1-S7, and its `mod` line in `crates/finder/tests/motion/goto/mod.rs`.
- [ ] T002 [US1] Count from the mount's positions with `Wind` in `crates/finder/src/goto.rs`, and once more at the end of a direct move from `crates/finder/src/mcp/guard.rs` (FR-001, FR-002).
- [ ] T003 [US1] Start Track with the count and take it back, in `crates/finder/src/tracking.rs` and `crates/finder/src/session.rs` (FR-003).
- [ ] T004 [US1] Say it in `crates/finder/README.md`, § API, where the cable is spoken of (FR-010).

## Phase 2: User Story 2 - It may always turn back (Priority: P1)

- [ ] T005 [US2] Add US2-S1, US2-S2, US2-S3, US2-S4 and US2-S5 to `crates/finder/tests/motion/goto/turns.rs`.
- [ ] T006 [US2] Let a path unwind in `safe_samples` in `crates/finder/src/goto.rs` (FR-004, FR-005).
- [ ] T007 [US2] Say it in `crates/finder/README.md` (FR-010).

## Phase 3: User Story 3 - I can say that the cables are free (Priority: P2)

- [ ] T008 [US3] Add US3-S1, US3-S2, US3-S3, US3-S4 and US3-S7 to `crates/finder/tests/motion/goto/turns.rs`, and create `crates/finder/web/src/test/cable.test.tsx` for US3-S5 and US3-S6.
- [ ] T009 [US3] Tell a refusal of the cable alone from the others in `crates/finder/src/goto.rs` (FR-006), and change the words that `braking_distance_is_checked_at_the_cable_limit` expects in `crates/finder/tests/mcp/axis_moves.rs`.
- [ ] T010 [US3] Add `cable_free` in `crates/finder/src/goto.rs` and its route in `crates/finder/src/api.rs` (FR-007).
- [ ] T011 [US3] Say it and offer the button in `crates/finder/web/src/words.ts`, `crates/finder/web/src/look/Frame.tsx`, `crates/finder/web/src/actions.ts`, `crates/finder/web/src/api.ts` and, for a small step, `crates/finder/web/src/eyepiece.ts` (FR-008).
- [ ] T012 [US3] Say it in `crates/finder/README.md` with a row for the route (FR-010).

## Phase 4: User Story 4 - A leaning base is not a slipping clutch (Priority: P2)

- [ ] T013 [US4] Create `crates/finder/tests/motion/goto/lean.rs` with one test for each of US4-S1, US4-S2 and US4-S3, and its `mod` line in `crates/finder/tests/motion/goto/mod.rs`.
- [ ] T014 [US4] Allow for the lean by the azimuth's turn in `unfollowed` in `crates/finder/src/goto.rs`, and say so in `crates/finder/README.md`, § API, where each move is checked against the telescope (FR-009).

## Dependencies

US2 waits for US1 and US3 for US2. US4 waits for nothing. In each story the tests come first.
