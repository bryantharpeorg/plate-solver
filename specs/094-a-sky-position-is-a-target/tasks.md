---
description: "Task list for 094-a-sky-position-is-a-target: A Sky Position Is a Target"
---

# Tasks: A Sky Position Is a Target

**Prerequisites**: plan.md § Prerequisites before this spec is flipped to `ready`.

**Rules for every story:**
- Edit no existing test but the lines the owner approvals in spec.md name, as they say. Never edit
  a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or
  `.specify/`. If any other landed test fails, stop and escalate with its exact output.
- Write only the files the tasks name; they are the story's `writes` in plan.md § Refinement
  Record. No crate or npm package is added; `Cargo.toml`, `Cargo.lock`, `package.json` and `proto/`
  are never edited; nothing under `crates/finder/web/dist` is committed.
- Copy the words of spec.md's scenarios and approvals exactly. Say "sky position" as the glossary
  will, never "coordinates target" or "custom target".
- Every new public item has a doc comment (`cargo doc -D warnings`; the plan module denies missing
  docs).
- Time comes from the console's clock; motion tests run in paused time.
- No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - The console takes a sky position wherever it takes a target (Priority: P1)

- [ ] T001 [US1] Create `crates/finder/tests/console/sky_positions.rs` with one test for each of
  US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6 and US1-S7, and add `mod sky_positions;` to `crates/finder/tests/console/main.rs` in
  alphabetical order. Write every expected place as a literal from spec.md, never from the code
  under test. They fail to compile, or fail, before T003.
- [ ] T002 [US1] Create `crates/finder/tests/motion/sky_positions.rs` with one test for each of
  US1-S8, US1-S9, US1-S10 and US1-S11, and add its `mod` line to `crates/finder/tests/motion/main.rs`. S8 and S9 use
  `crate::support::goto::Rig`, S10 `super::centre::Rig`, and S11 the rig of
  `crates/finder/tests/motion/imaging_plan.rs:33-57` copied into the new file.
- [ ] T003 [US1] In `crates/finder/src/catalog.rs` add `Family::Position`; in
  `crates/finder/src/targets.rs` add `lookup`, `position` and their readers (FR-002 to FR-006;
  plan.md § Interfaces), and let `SearchResult::at` borrow its target.
- [ ] T004 [US1] Move the readers of target text to `lookup` (FR-001):
  `crates/finder/src/session.rs` (which then holds an owned target), the plan's guard in
  `crates/finder/src/api.rs`, `crates/finder/src/imaging/plan.rs` and
  `crates/finder/src/imaging/plan/console.rs`; and answer a position first in `search` in
  `crates/finder/src/api.rs` (FR-007). GoTo, Track, runs and the plan then need nothing more
  (FR-008). Check plan.md § Plan traps 6.

## Phase 2: User Story 2 - MCP, the README and the glossary say what a sky position is (Priority: P2)

- [ ] T005 [US2] Create `crates/finder/tests/mcp/sky_positions.rs` with tests for US2-S1, US2-S2,
  US2-S4, US2-S5 and US2-S6, add its `mod` line to `crates/finder/tests/mcp/main.rs`, and make owner
  approvals 1 to 3 in `crates/finder/tests/mcp/planets.rs` and 4 in
  `crates/finder/tests/console/imaging_plan_rule.rs` (US2-S3).
- [ ] T006 [US2] Change the descriptions in `crates/finder/src/mcp/tools.rs` and the refusal and doc
  lines in `crates/finder/src/imaging/plan.rs` (FR-009).
- [ ] T007 [US2] Write `## Sky positions` in `crates/finder/README.md` and name a sky position in its
  API table's plan row and MCP section; add the `GLOSSARY.md` entry and change its Target entry;
  name a sky position in `docs/console-tour.md` and `docs/guide/console.md` where they name a
  planet as a target, and in `PRODUCT.md` (FR-009).

## Phase 3: User Story 3 - The page takes and shows a sky position (Priority: P2)

- [ ] T008 [US3] Create `crates/finder/web/src/components/SkyPosition.test.tsx` for US3-S1, US3-S2, US3-S3
  and `crates/finder/web/e2e/sky-position.spec.ts` for US3-S5 and US3-S6, which puts back the site
  and target it found, and name it in both lists of `crates/finder/web/playwright.config.ts`
  (plan.md § Plan traps 7); make owner approval 5 in
  `crates/finder/web/src/components/PlanetTarget.test.tsx` and 6 in
  `crates/finder/web/src/components/ImagingPlanAdd.test.tsx` (US3-S4).
- [ ] T009 [US3] Add the family `position` to `crates/finder/web/src/api.ts`, its plus and label to
  `crates/finder/web/src/components/Symbol.tsx` and its two classes to
  `crates/finder/web/src/index.css`; change the words in
  `crates/finder/web/src/components/TargetSheet.tsx` and
  `crates/finder/web/src/components/ImagingPlanBlock.tsx` (FR-010).

## Dependencies

US1 first. US2 and US3 start after US1 has merged, side by side. In each story the tests come first.
