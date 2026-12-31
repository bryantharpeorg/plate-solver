---
description: "Task list for 109-the-page-says-it-plainly: The Page Says It Plainly"
---

# Tasks: The Page Says It Plainly

**Prerequisites**: plan.md § Prerequisites before this spec is flipped to `ready`.

**Rules for every story:**
- Change no landed test but those that spec.md § Owner approvals names: the help lines only in US1, and the aim in `focus.test.tsx` only in US3. A `mod` line in a test folder's `main.rs` is the only other change to a landed test file. Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any other landed test fails, the page's end-to-end
  tests included, stop and escalate with its exact output.
- Write only the files the tasks name. No crate or package is added; the specs this one builds on are not edited.
- Copy the words of spec.md's scenarios exactly.
- Every new or changed public item keeps a doc comment that says what it now does (`cargo doc -D warnings`).
- No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - A silent mount: what to check, and no restart (Priority: P1)

- [ ] T001 [US1] Make owner approval 1 and the help lines of approval 2, add US1-S1, US1-S2, US1-S3 and US1-S4 in `crates/finder/web/src/gear.test.ts`, and US1-S5 in `crates/finder/web/src/guide.test.ts`.
- [ ] T002 [US1] Change the help in `crates/finder/web/src/gear.ts`, and the sentence after it in `crates/finder/web/src/guide.ts` (FR-001).

## Phase 2: User Story 2 - I turn a photo round (Priority: P2)

- [ ] T003 [US2] Create `crates/finder/web/src/test/upright.test.tsx` for US2-S1, US2-S3, US2-S4, US2-S5 and US2-S6, and add US2-S2 to `crates/finder/web/src/look/photo.test.ts`.
- [ ] T004 [US2] Turn by 90 or 270 in `crates/finder/web/src/look/Photo.tsx`, `crates/finder/web/src/framing.ts` and `crates/finder/web/src/parts/Closer.tsx`, with the kept choice in `crates/finder/web/src/ui.ts`, and have `crates/finder/web/src/stages/Focus.tsx`, `crates/finder/web/src/stages/Darks.tsx` and `crates/finder/web/src/parts/Chart.tsx` follow it (FR-003).
- [ ] T005 [US2] Offer the button in `crates/finder/web/src/stages/Viewfinder.tsx`, `crates/finder/web/src/stages/Shoot.tsx` and `crates/finder/web/src/parts/Closer.tsx`, with its look in `crates/finder/web/src/look/scope.css` (FR-002).

## Phase 3: User Story 3 - The first photo waits for a steady aim (Priority: P2)

- [ ] T006 [US3] Create `crates/finder/web/src/test/steady.test.tsx` with one test for each of US3-S1, US3-S2, US3-S3 and US3-S4, and steady the aim in `crates/finder/web/src/test/focus.test.tsx` (approval 2).
- [ ] T007 [US3] Wait for the aim in `crates/finder/web/src/aiming.ts` (FR-004).

## Phase 4: User Story 4 - Nothing jumps (Priority: P3)

- [ ] T008 [US4] Add US4-S1, US4-S2 and US4-S5 to `crates/finder/web/src/guide.test.ts`, and US4-S3 and US4-S4 to `crates/finder/web/src/done.test.ts`.
- [ ] T009 [US4] Steady the time left in `crates/finder/web/src/guide.ts` (FR-005).
- [ ] T010 [US4] Keep the finished picture away in `crates/finder/web/src/done.ts`, with what was shown kept in `crates/finder/web/src/console.ts` (FR-006).

## Dependencies

None: US1 and US4 both change `guide.ts` and `guide.test.ts`, in different places. In each story the tests come first.
