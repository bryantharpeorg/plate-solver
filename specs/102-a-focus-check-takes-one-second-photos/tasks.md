---
description: "Task list for 102-a-focus-check-takes-one-second-photos: A Focus Check Takes One Second Photos"
---

# Tasks: A Focus Check Takes One Second Photos

**Prerequisites**: plan.md § Prerequisites before this spec is flipped to `ready`.

**Rules for the story:**
- Change no landed test but the four that spec.md § Owner approvals names, as it says; a `mod` line in
  `crates/finder/tests/console/main.rs` and
  the comments those approvals name are the only other changes to a landed test file. Never edit a
  golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`.
  If any other landed test fails, stop and escalate with its exact output.
- Write only the files the tasks name. No crate is added; `Cargo.toml`, `Cargo.lock` and `proto/` are never
  edited; nothing under `crates/finder/web` changes; the specs this one changes are not edited.
- Copy the words of spec.md's scenarios exactly.
- Every changed public item and constant keeps a doc comment that says what it now does
  (`cargo doc -D warnings`), and so does each changed test.
- No committed text names a host, network, place, observer or machine timing.

## Phase 1: User Story 1 - Wind no longer stops a photograph that is in focus (Priority: P1)

- [ ] T001 [US1] Create `crates/finder/tests/console/imaging_focus_one_second.rs` with one test for each of
  US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8 and US1-S9, and its `mod` line in `crates/finder/tests/console/main.rs`. Take the rigs from
  `crates/finder/tests/console/imaging_focus_star_run.rs` (a check, and a run with scripted motion, solving
  and stacking) without a focal length, so sizes are in pixels, and from
  `crates/finder/tests/console/setup_evidence.rs` for US1-S9. Make owner approvals 1 to 3 in
  `crates/finder/tests/console/imaging_focus_tonight.rs` (US1-S1, US1-S10) and 4 in
  `crates/finder/tests/console/imaging_focus_check.rs`.
- [ ] T002 [US1] Take a check's frames at 1000 ms, add the longer step to the search and to
  `whole_sensor_check`, and start each step with no readings, in
  `crates/finder/src/imaging/focus/run.rs` (FR-001, FR-003), with the comments plan.md § Interfaces lists.
- [ ] T003 [US1] Add `middle` to `crates/finder/src/imaging/focus/aid.rs`, and in
  `crates/finder/src/imaging/focus/run.rs` judge with it, with the whole sensor's allowance and without
  `clearly_out` from longer frames (FR-002, FR-004, FR-005).
- [ ] T004 [US1] Pass over a check with longer frames in `crates/finder/src/setup.rs` (FR-006).
- [ ] T005 [US1] Say it in `crates/finder/README.md` § Focus and in `GLOSSARY.md`'s **Focus check**
  (FR-007).

## Dependencies

One story. T001 first.
