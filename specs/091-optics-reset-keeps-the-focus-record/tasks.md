---
description: "Task list for 091-optics-reset-keeps-the-focus-record: The Optics Reset Keeps the Focus Record"
---

# Tasks: The Optics Reset Keeps the Focus Record

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met at 807a6c19;
- the owner confirms D1 (a) and owner approval 1 in spec.md: open (the trio is built for (a);
  spec.md § Owner decisions says why (b) is not safe with FR-003 and FR-006);
- the owner names the builder and the seat sets the story's `persona:` line: open;
- cynical review round 1, folded: met (2026-12-19); a narrow review of the fold, if the seat asks
  for one: open;
- no operator-staged file is needed: met (every file, time and fixture a test uses is written in
  the test).

**Rules for the story:**
- Edit no existing test but the one line owner approval 1 names, as it says (from/to there).
  Never edit a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`,
  `ergane.yaml` or `.specify/`. If any other existing test fails, stop and escalate with its
  exact output.
- Write only the files the tasks name; they are the story's `writes` in plan.md § Refinement
  Record. A story that needs another file escalates. No crate or npm package is added;
  `Cargo.toml`, `Cargo.lock`, `package.json` and `proto/` are never edited; nothing under
  `crates/finder/web` is written (#525). `crates/finder/src/setup.rs` and
  `crates/finder/src/imaging/mod.rs` keep their calls as they are.
- Copy the words and JSON shapes of spec.md's scenarios and FRs exactly. Say "focus record",
  "imaging camera", "kept" and "set aside" as GLOSSARY.md and 075 do, and "finder camera", never
  "finder" alone, in every message and doc line.
- Every changed public item keeps its doc comment, saying what it now does (`cargo doc -D
  warnings`).
- Time comes only from the console's `Clock`; the console tests run in paused time.
- No test downloads anything, reads a file outside the repository or writes outside its scratch
  folder. Run no tool the gates don't run. No committed text names a host, network, place,
  observer or machine timing.

## Phase 1: User Story 1 - The optics reset sets a past night's record aside, and its changes hold with no imaging camera (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/setup_optics_kept.rs` with its own copy of
  the 075 US4 helpers its tests call (`crates/finder/tests/console/setup_optics.rs:34-108`), the
  past-night rig (`earlier_night` writing the record
  `{"tonight":{"px":2.0,"at":EARLIER,"since":EARLIER}}`, and `kept_rig`) and one test for each of
  US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8, US1-S9 and US1-S10; add
  `mod setup_optics_kept;` to `crates/finder/tests/console/main.rs` after `mod setup_optics;`.
  US1-S6 to US1-S8 and US1-S10 are `#[test]`s calling `finder::imaging::focus::Kept` and
  `finder::imaging::relation::{Relation, load, save}` directly; the others are
  `#[tokio::test(start_paused = true)]`. US1-S3 and US1-S4 build tonight's console, read
  `GET /api/imaging` and post with nothing awaited between (plan.md § Plan traps 2). Make owner
  approval 1 in `crates/finder/tests/console/setup_set_aside.rs`. Before T002 the new tests
  fail: the reset drops the past night's record, the forgets with no camera change memory only,
  and the reads keep a past night behind a set-aside part.

### Implementation

- [ ] T002 [US1] In `crates/finder/src/imaging/focus.rs`: the private `join_past_night(now)`
  holding `note_at`'s over-night join, which `note_at` calls; the mark rule (held exactly while
  an earlier part is held) in place of lines 568 and 793; `set_aside_earlier(now)`,
  `forget_tonight(now)` and `restore_earlier(now)` joining first (FR-001, FR-003, FR-005);
  `earlier_set_aside_at(now)` and the reads of `record`, `altitudes` and `reference` beside a
  set-aside part (FR-006); and one file form for a `Kept` with no camera described, replacing
  `forget_tonight_in_the_file` (FR-002, FR-003; plan.md § Interfaces).
- [ ] T003 [US1] In `crates/finder/src/imaging/focus/run.rs`: `set_aside_focus`,
  `set_aside_optics` and `restore_focus` pass `self.clock.now()`, and the view's mark reads
  `earlier_set_aside_at(now)` (FR-006). In `crates/finder/src/imaging/relation.rs`:
  `forget_readings` and `forget_scale` edit `relation.json` on disk when no camera is described,
  leaving a missing, unreadable or other-format file alone and making none (FR-004).

## Dependencies

One story. Within it, T001 first, then T002 and T003.
