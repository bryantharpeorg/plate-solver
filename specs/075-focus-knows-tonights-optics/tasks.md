---
description: "Task list for 075-focus-knows-tonights-optics: Focus Knows Tonight's Optics"
---

# Tasks: Focus Knows Tonight's Optics

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: open (074, and 073 before it);
- the owner decisions D1 to D5 in spec.md are answered, and the Sol-only list: open (the flip
  ask);
- cynical review round 1, folded: open;
- no operator-staged file is needed: met (every file, fixture and setting a test uses is
  written in the test).

**Rules for every story:**
- Edit no existing test but the ones owner approvals 1 to 11 name, as each says (from/to
  there). Never edit a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`,
  `ergane.yaml` or `.specify/`. If any other existing test fails, stop and escalate with its
  exact output. Each story's new tests go in a new file of its own.
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. US1, US2 and US3 build side by side: keep to the parts plan.md § Plan
  traps 8 gives each, and add each `mod` line in its sorted place. A story that needs another
  file escalates. No crate or npm package is added; `Cargo.toml`, `Cargo.lock`,
  `package.json` and `proto/` are never edited; nothing under `crates/finder/web/dist` is
  committed (#525).
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging camera" and "finder
  camera", never "finder" alone, in every message and doc line.
- Every new public item has its doc comment (`cargo doc -D warnings`). No `style` attribute
  in the Focus block.
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 1 - A tile is read once, and a check uses the camera's exposure (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/focus_tile_once.rs` with the focus rig of
  spec.md § User Scenarios (built in the file as
  `crates/finder/tests/console/imaging_focus_aid.rs:125-216` builds it) and one test for each
  of US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7 and US1-S8, the setup rigs
  from `crate::setup_kind::{seed, sim_console}` and the run rig built as
  `crates/finder/tests/console/imaging_focus_star_run.rs:113-132` builds it; add
  `mod focus_tile_once;` to `crates/finder/tests/console/main.rs` after
  `finder_focus_measure`. Before T003 they fail: a tile is kept `fixed`, the aid has no
  `tile`, a check runs at 1000 ms.
- [ ] T002 [US1] Make owner approvals 1 to 6 in
  `crates/finder/tests/console/imaging_focus_aid.rs`,
  `crates/finder/tests/console/imaging_focus_star_run.rs`,
  `crates/finder/tests/console/stack_unmeasured.rs`,
  `crates/finder/tests/console/imaging_focus_check.rs` and
  `crates/finder/tests/mcp/imaging_focus.rs`, exactly as spec.md § Owner approvals says.

### Implementation

- [ ] T003 [US1] In `crates/finder/src/imaging/focus/run.rs`: `CHECK_EXPOSURE_MIN_MS`,
  `CHECK_EXPOSURE_MAX_MS` and a check's exposure in `focus_start` (FR-005); `steps` reads a
  tile asked for without keeping it (FR-001); the run keeps the tile it was asked for and
  `AidView` gains `tile` (FR-002) (plan.md § A tile read once). In
  `crates/finder/src/imaging/focus.rs`, `Kept::describe` takes a `fixed` region as none
  (FR-004); `Source::Fixed` and `KeptRegion::fixed` stay.
- [ ] T004 [US1] In `crates/finder/src/setup.rs`, the aid's evidence filter skips an aid run
  with `tile` (FR-003); nothing else in that file.
- [ ] T005 [US1] `crates/finder/README.md` `## Focus` and `GLOSSARY.md` **Focus region** and
  **Field read**, as FR-006 and plan.md say; no other section.

## Phase 2: User Story 2 - "I changed the optics" forgets what no longer fits (Priority: P1)

### Tests first

- [ ] T006 [US2] Create `crates/finder/tests/console/setup_optics.rs` with the kept rig and
  the kept-record rig of spec.md § User Scenarios and one test for each of US2-S1, US2-S2,
  US2-S3, US2-S4, US2-S5 and US2-S6;
  add `mod setup_optics;` to `crates/finder/tests/console/main.rs` after `setup_live`. Make
  owner approval 7 in `crates/finder/tests/console/setup_kind.rs`. Before T007 they fail:
  `optics` is an unknown reset.

### Implementation

- [ ] T007 [US2] In `crates/finder/src/imaging/focus.rs` add `Kept::forget` and
  `Kept::set_aside_scale` after `foreign`; in `crates/finder/src/imaging/focus/run.rs` add
  `Imaging::forget_focus` beside `focus_left`; in `crates/finder/src/imaging/mod.rs`
  `ChecklistReads.focus_scales` (plan.md § I changed the optics).
- [ ] T008 [US2] In `crates/finder/src/setup.rs`: the optics entry in `resets`, `"optics"` in
  `reset` (FR-008), FR-010's rule at the end of `imaging_focus`. In
  `crates/finder/src/mcp/tools.rs`, `reset_setup`'s description (FR-009).
  `crates/finder/README.md`: FR-011's sentence and the MCP list's line, keeping the existing
  reset sentence verbatim.

## Phase 3: User Story 3 - An aim point set in another field of the finder camera re-opens the line-up (Priority: P1)

### Tests first

- [ ] T009 [US3] Create `crates/finder/tests/console/setup_finder_field.rs` with the kept rig
  and one test for each of US3-S1, US3-S2, US3-S3, US3-S4, US3-S5 and US3-S6; add
  `mod setup_finder_field;` to `crates/finder/tests/console/main.rs` after
  `setup_evidence`. Before T010 they fail: `line_up` reads `done` from the kept aim point.

### Implementation

- [ ] T010 [US3] In `crates/finder/src/setup.rs` add `Record::aim_fov_deg`; in
  `crates/finder/src/session.rs` set it at every change of the aim point (FR-013); in
  `crates/finder/src/imaging/relation.rs` add `SCALE_TOLERANCE`, the drop at another finder
  camera scale and the hand-over (FR-014).
- [ ] T011 [US3] In `crates/finder/src/setup.rs`: the aim point's and the live field in
  `checklist`, the 120″ loop's skip (FR-016) and `line_up`'s field rule, judged last
  (FR-015). `crates/finder/README.md`: FR-017's two sentences.

## Phase 4: User Story 4 - A focus view to focus by (Priority: P2)

### Tests first

- [ ] T012 [US4] Create `crates/finder/web/src/components/FocusCloseUp.test.tsx` with one
  test for each of US4-S1, US4-S2, US4-S3 and US4-S5; make owner approvals 8 to 11 in
  `crates/finder/web/src/components/FocusBlock.test.tsx` and
  `crates/finder/web/e2e/imaging-focus-star.spec.ts` (US4-S4).

### Implementation

- [ ] T013 [US4] In `crates/finder/web/src/components/FocusBlock.tsx`, the close-up and the
  star's history line (FR-019, FR-020); `History` stays for the region aid. In
  `crates/finder/web/src/components/StartPage.tsx` and `crates/finder/web/src/api.ts`, the
  optics reset (FR-021).
- [ ] T014 [US4] `DESIGN.md` and `.impeccable/design.json`'s Focus block, as FR-022 says.

## Dependencies

No story waits on another; all four are ready at once (spec.md § Work Graph). Within a story,
tests first, then implementation.
