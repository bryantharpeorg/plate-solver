---
description: "Task list for 098-a-mosaic-panel-for-stars-only: A Mosaic Panel for Stars Only"
---

# Tasks: A Mosaic Panel for Stars Only

**Prerequisites**: plan.md § Prerequisites before this spec is flipped to `ready`.

**Rules for the story:**
- Change no landed test but the four that spec.md § Owner approvals names, as it says; a `mod` line in
  a test crate's `main.rs` is the only other change to a landed test file. Never edit a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any other landed test fails, stop and escalate with
  its exact output.
- Write only the files the tasks name. No crate or npm package is added; `Cargo.toml`, `Cargo.lock`,
  `package.json` and `proto/` are never edited; nothing under `crates/finder/web/dist` is committed.
- Copy the words of spec.md's scenarios exactly. On the page and in prose say "stars only"; in JSON
  and Rust `stars_only`.
- Every changed public item keeps a doc comment that says what it now does (`cargo doc -D warnings`).
- No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - A quiet panel gets just its stars (Priority: P1)

- [ ] T001 [US1] Create `crates/finder/tests/console/imaging_plan_stars_only.rs` with one test for each of
  US1-S1, US1-S2, US1-S3, US1-S4, US1-S5 and US1-S6 and its `mod` line in
  `crates/finder/tests/console/main.rs`; `crates/finder/tests/mcp/imaging_plan_stars_only.rs` for US1-S9
  and its `mod` line in `crates/finder/tests/mcp/main.rs`; and
  `crates/finder/web/src/components/MosaicStarsOnly.test.tsx` for US1-S7 and US1-S8. Make owner approval
  1 in `crates/finder/tests/console/imaging_plan_mosaic.rs` 2 and 3 in
  `crates/finder/web/src/components/MosaicAdd.test.tsx`, and 4 in
  `crates/finder/tests/mcp/imaging_plan_mosaic.rs`.
- [ ] T002 [US1] Read, keep, size and give back `stars_only` in
  `crates/finder/src/imaging/plan/mosaic.rs` (FR-001, FR-002).
- [ ] T003 [US1] Change `done` and `has_stretch` in `crates/finder/src/imaging/plan/rule.rs` as plan.md
  § Interfaces gives them (FR-003).
- [ ] T004 [US1] Add `stars_only` to `PlanMosaicRequest` in `crates/finder/web/src/api.ts`, the share
  to `crates/finder/web/src/components/PanelMap.tsx`, and the press, the request and the form's words
  to `crates/finder/web/src/components/ImagingPlanBlock.tsx` (FR-004).
- [ ] T005 [US1] Describe it in `crates/finder/src/mcp/tools.rs`, `crates/finder/README.md`,
  `docs/console-tour.md` and `DESIGN.md`. In the README also change the sentence that a target can run
  only when a start can stack at least 5 minutes, and in the README and the schema the words that
  say `half` and `leave_out` share no number (FR-005).

## Dependencies

One story. T001 first.
