---
description: "Task list for 075-focus-knows-tonights-optics: Focus Knows Tonight's Optics"
---

# Tasks: Focus Knows Tonight's Optics

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met (073 in full, then 074 attested
  landed at 88c61042, #583; the trio re-anchored on it on 2026-12-11);
- the owner decisions D1 to D6 in spec.md are answered, and the Sol-only list: met (the
  owner, 2026-12-10: D1 to D6 (a); Sol-only US1, US3 and US5; the sixteen approvals as
  written);
- cynical review round 1, folded: met (2026-12-08);
- the owner's OK on the re-anchor of 2026-12-11: open (the seat flips the spec after it);
- no operator-staged file is needed: met (every file, fixture and setting a test uses is
  written in the test).

**Rules for every story:**
- Edit no existing test but the ones owner approvals 1 to 16 name, as each says (from/to
  there). Never edit a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`,
  `ergane.yaml` or `.specify/`. If any other existing test fails, stop and escalate with its
  exact output. Each story's new tests go in a new file of its own.
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. US1 and US2, and US4 and US5, build side by side: keep to the parts
  plan.md § Plan traps 8 gives each, and add each `mod` line in its sorted place. A story
  that needs another file escalates. No crate or npm package is added; `Cargo.toml`,
  `Cargo.lock`, `package.json` and `proto/` are never edited; nothing under
  `crates/finder/web/dist` is committed (#525).
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging camera" and "finder
  camera", never "finder" alone, in every message and doc line.
- Every new public item has its doc comment (`cargo doc -D warnings`). No `style` attribute
  in the Focus block.
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 1 - A tile is read once and changes nothing kept (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/focus_tile_once.rs` with the focus rig of
  spec.md § User Scenarios (built in the file as
  `crates/finder/tests/console/imaging_focus_aid.rs:125-216` builds it), the setup rig from
  `crate::setup_kind::{seed, sim_console}`, and one test for each of US1-S1, US1-S2, US1-S3,
  US1-S4, US1-S5 and US1-S6; add `mod focus_tile_once;` to
  `crates/finder/tests/console/main.rs` after `finder_focus_measure`. Before T003 they fail:
  a tile is kept `fixed` and noted, the aid has no `tile`.
- [ ] T002 [US1] Make owner approvals 1 to 8 in
  `crates/finder/tests/console/imaging_focus_aid.rs`,
  `crates/finder/tests/console/imaging_focus_star_run.rs`,
  `crates/finder/tests/console/stack_unmeasured.rs`,
  `crates/finder/tests/console/imaging_focus_check.rs` (line 226 and the test at 554-636
  only), `crates/finder/tests/mcp/imaging_focus.rs` and
  `crates/finder/tests/console/stack_gate.rs`, exactly as spec.md § Owner approvals says.

### Implementation

- [ ] T003 [US1] In `crates/finder/src/imaging/focus/run.rs`: `steps` reads a tile asked for
  without keeping it and tells the run its tile; `note` notes nothing for a tile run;
  `AidView` gains `tile` (FR-001, FR-002); leave `focus_start` and the constants to US2. In
  `crates/finder/src/imaging/focus.rs`, `Kept::describe` takes a `fixed` region as none
  (FR-004). In `crates/finder/src/setup.rs`, the aid's evidence filter skips a run with
  `tile` (FR-003).
- [ ] T004 [US1] `crates/finder/README.md` `## Focus` and `GLOSSARY.md` **Focus region** and
  **Field read**, as FR-005 and plan.md say; no other section.

## Phase 2: User Story 2 - A check reads at the camera's exposure and judges against tonight (Priority: P1)

### Tests first

- [ ] T005 [US2] Create `crates/finder/tests/console/imaging_focus_tonight.rs` with the focus
  rig and the run rig (built as `crates/finder/tests/console/imaging_focus_star_run.rs:113-132`
  builds it) and one test for each of US2-S1, US2-S2, US2-S3 and US2-S4; add `mod
  imaging_focus_tonight;` to `crates/finder/tests/console/main.rs` after
  `imaging_focus_star_run`. Make owner approvals 9 and 10 in
  `crates/finder/tests/console/imaging_focus_record.rs` and
  `crates/finder/tests/console/imaging_focus_check.rs` (lines 435-446 only).

### Implementation

- [ ] T006 [US2] In `crates/finder/src/imaging/focus/run.rs`, the two constants and a check's
  exposure in `focus_start` (FR-008); in `crates/finder/src/imaging/focus.rs`,
  `Kept::reference` (FR-009). `crates/finder/README.md` and `GLOSSARY.md` **Focus record** as FR-010 says.

## Phase 3: User Story 3 - Redo on a kept step sets aside what it kept (Priority: P1)

### Tests first

- [ ] T007 [US3] Create `crates/finder/tests/console/setup_set_aside.rs` with the kept rig and
  one test for each of US3-S1, US3-S2, US3-S3, US3-S4, US3-S5 and US3-S6; add `mod
  setup_set_aside;` to `crates/finder/tests/console/main.rs` in its sorted place. Make owner
  approval 11 in `crates/finder/tests/console/setup_kept.rs`.

### Implementation

- [ ] T008 [US3] In `crates/finder/src/imaging/focus.rs` the set-aside earlier part
  (`Kept::set_aside_earlier`, `Kept::restore_earlier`) and the `Kept::save` fix (FR-012,
  FR-014, FR-015); in `crates/finder/src/imaging/focus/run.rs`
  `set_aside_focus`, `restore_focus` and the view's mark; in `crates/finder/src/session.rs`
  `set_aside_aim` and `restore_aim` (FR-013, FR-014).
- [ ] T009 [US3] In `crates/finder/src/setup.rs`: `Record::set_aside_aim`, `StepEdit`'s `stop`,
  `act`'s redo with the holder refusal and the set-aside, keep's restore, *Start setup
  again*'s restore, and the two steps' `kept` while set aside (FR-011 to FR-016). In
  `crates/finder/src/mcp/tools.rs`, `set_setup_step`'s `stop` and words.
  `crates/finder/README.md` as FR-017 says.

## Phase 4: User Story 4 - "I changed the optics" is one press, and another scale's record says so (Priority: P1)

### Tests first

- [ ] T010 [US4] Create `crates/finder/tests/console/setup_optics.rs` with the kept rig and the
  kept-record rig and one test for each of US4-S1, US4-S2, US4-S3, US4-S4, US4-S5, US4-S6,
  US4-S7 and US4-S8; add `mod setup_optics;` to `crates/finder/tests/console/main.rs` after
  `setup_live`. Make owner approval 12 in `crates/finder/tests/console/setup_kind.rs`.

### Implementation

- [ ] T011 [US4] In `crates/finder/src/imaging/focus.rs` `forget_tonight`, the file edit with
  no camera and `set_aside_scale`; in `crates/finder/src/imaging/focus/run.rs` the optics
  call; in `crates/finder/src/imaging/relation.rs` `forget_scale`; in
  `crates/finder/src/imaging/mod.rs` `ChecklistReads.focus_scales`.
- [ ] T012 [US4] In `crates/finder/src/setup.rs`: the optics entry in `resets`, `"optics"` in
  `reset` with `stop` (FR-018), the kept steps' check in `checklist`'s step loop (FR-019),
  FR-022's rule at the end of `imaging_focus`. In `crates/finder/src/mcp/tools.rs`,
  `reset_setup`'s `stop` and words (FR-020). `crates/finder/README.md`: FR-021's sentence
  and the MCP list's line, keeping the existing reset sentence verbatim.

## Phase 5: User Story 5 - An aim point set at another scale of the finder camera re-opens the line-up (Priority: P1)

### Tests first

- [ ] T013 [US5] Create `crates/finder/tests/console/setup_finder_field.rs` with the kept rig
  and one test for each of US5-S1, US5-S2, US5-S3, US5-S4, US5-S5, US5-S6 and US5-S7; add
  `mod setup_finder_field;` to `crates/finder/tests/console/main.rs` after
  `setup_evidence`. Before T014 they fail: `line_up` reads `done` from the kept aim point.

### Implementation

- [ ] T014 [US5] In `crates/finder/src/setup.rs` add `Record::aim_finder_arcsec_per_px` and
  carry it in `SetAside`; in `crates/finder/src/session.rs` set it at every change of the
  aim point (FR-023); in `crates/finder/src/imaging/relation.rs` the drop at another finder
  camera scale and the hand-over, with 033's `SCALE_TOLERANCE` (FR-024).
- [ ] T015 [US5] In `crates/finder/src/setup.rs`: the aim point's and the live scale in
  `checklist`, the 120″ loop's skip (FR-026), `line_up`'s scale rule judged last (FR-025)
  and `act`'s keep refusal (FR-027). `crates/finder/README.md`'s `### The measured aim
  point` as FR-028 says.

## Phase 6: User Story 6 - A focus view to focus by (Priority: P2)

### Tests first

- [ ] T016 [US6] Create `crates/finder/web/src/components/FocusCloseUp.test.tsx` with one test
  for each of US6-S1, US6-S2, US6-S3, US6-S4 and US6-S6 (the Start rig copied from
  `crates/finder/web/src/components/StartSwitch.test.tsx`); make owner approvals 13 to 16 in
  `crates/finder/web/src/components/FocusBlock.test.tsx` and
  `crates/finder/web/e2e/imaging-focus-star.spec.ts` (US6-S5).

### Implementation

- [ ] T017 [US6] In `crates/finder/web/src/components/FocusBlock.tsx`: the close-up, the star's
  history line, the tile line and the two lines dropped (FR-030 to FR-032); `History` stays
  for the region aid. In `crates/finder/web/src/components/StartPage.tsx` and
  `crates/finder/web/src/api.ts`, the optics reset (FR-033).
- [ ] T018 [US6] `DESIGN.md` and `.impeccable/design.json`'s Focus block, as FR-033 says.

## Dependencies

US1, US2 and US6 are ready at once; US3 waits for US1 and US2 to merge; US4 and US5 wait for
US3 (spec.md § Work Graph). Within a story, tests first, then implementation.
