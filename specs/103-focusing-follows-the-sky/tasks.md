---
description: "Task list for 103-focusing-follows-the-sky: Focusing Follows the Sky"
---

# Tasks: Focusing Follows the Sky

**Prerequisites**: plan.md § Prerequisites before this spec is flipped to `ready`.

**Rules for every story:**
- Change no landed test but the one that spec.md § Owner approvals names, and that only in US2; a `mod` line in a test folder's `main.rs` is the only other
  change to a landed test file. Never edit a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any other
  landed test fails, the page's end-to-end tests included, stop and escalate with its exact output.
- Write only the files the tasks name. No crate or package is added; the specs this one builds on are not edited.
- Copy the words of spec.md's scenarios exactly.
- Every new or changed public item keeps a doc comment that says what it now does (`cargo doc -D warnings`).
- No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - The console follows the sky while I focus (Priority: P1)

- [ ] T001 [US1] Create `crates/finder/tests/motion/imaging_focus_follow.rs` with one test for US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8, US1-S9, US1-S10, US1-S11, US1-S12, and its `mod` line in
  `crates/finder/tests/motion/main.rs`. Take the rig from `crates/finder/tests/motion/imaging_focus_altitude.rs`.
- [ ] T002 [US1] Let a Track start carry the generation it was decided with, in `crates/finder/src/session.rs`, and count the observer's Stops in
  `crates/finder/src/api.rs` (FR-004, FR-005).
- [ ] T003 [US1] Add `follow` to the aid's view in `crates/finder/src/imaging/focus/run.rs` (FR-007).
- [ ] T004 [US1] Write the asking, `follow_while_focusing`, in `crates/finder/src/focus_follow.rs` with its `mod` line in `crates/finder/src/lib.rs`, journal lines included, and start it from
  `post_focus` in `crates/finder/src/imaging/routes.rs` (FR-001 for the route, FR-002, FR-003, FR-006, FR-008).
- [ ] T005 [US1] Say it in `crates/finder/README.md`: § Focus and the row of `POST /api/imaging/focus` (FR-009).

## Phase 2: User Story 2 - Focusing from the chat follows too (Priority: P2)

- [ ] T006 [US2] Create `crates/finder/tests/mcp/focus_follow.rs` with one test for each of US2-S1 and US2-S2, and its `mod` line in `crates/finder/tests/mcp/main.rs`. Take the
  mount's rig from `crates/finder/tests/mcp/stack.rs`. Make owner approval 1 in `crates/finder/tests/mcp/imaging_focus.rs` (US2-S3).
- [ ] T007 [US2] Start the asking from `set_focus_aid` for `star` true and add the sentence to its description, in `crates/finder/src/mcp/tools.rs` (FR-001 for the chat).
- [ ] T008 [US2] Say it in what `crates/finder/README.md` says of `set_focus_aid` (FR-009).

## Phase 3: User Story 3 - The focus page says whether it follows (Priority: P2)

- [ ] T009 [US3] Create `crates/finder/web/src/test/focus-follow.test.tsx` with one test for US3-S1, US3-S2, US3-S3, US3-S4, US3-S5.
- [ ] T010 [US3] Add `follow` to `ImagingFocusAid` in `crates/finder/web/src/api.ts`, and the lines and the button in `crates/finder/web/src/guide.ts` (FR-010).

## Dependencies

US2 waits for US1. US3 waits for nothing: FR-007 settles the form of `follow`. In each story the tests come first.
