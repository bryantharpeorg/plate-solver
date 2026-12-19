---
description: "Task list for 092-imaging-plan-safety-and-endings: The Imaging Plan's Safety Gates and Endings"
---

# Tasks: The Imaging Plan's Safety Gates and Endings

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met at 807a6c19;
- the owner answers decisions D1 to D4 and D13 and approvals 1 to 12 in spec.md: met (2026-12-19,
  each as recommended);
- cynical review round 1, folded: met (2026-12-19);
- no operator-staged file is needed: met (every script, rig and record a test uses is written in
  the test or in the story's own source);
- the builder: not a flip gate; no story carries a `persona:` line until the owner names the
  builder, and the seat adds the lines before dispatch.

**Rules for every story:**
- Edit no existing test but those spec.md § Owner approvals names for your story, each as the
  approval says, keeping every check it names. New tests go in the files your tasks name: new
  files, or added at the end of the landed files approval 11 names. Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any other
  existing test fails, stop and escalate with its exact output.
- Write only the files your story's tasks name; they are its `writes` in plan.md § Refinement
  Record. A story that needs another file escalates. `Cargo.toml`, `Cargo.lock` and `proto/` never
  change. No MCP tool is added, and none changes its arguments; only US2 changes three tools' descriptions,
  as its task says. Nothing under
  `crates/finder/web` is written.
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging plan", "imaging run",
  "imaging camera", "finder camera", "scope node", "Track" and "GoTo"; never "night plan",
  "schedule", "sequence", "job" or "queue" for the plan (plan.md § Plan traps 9).
- Time comes only from the console's `Clock`; waits use `tokio::time`, so tests run in paused
  time.
- No test downloads anything, reads a file outside the repository or writes outside its scratch
  folder. Run no tool the gates don't run. No committed text names a host, network, place,
  observer or machine timing.
- A README text a landed test pins stays on one line (plan.md § Plan traps 7).
- A scenario marked "passes before and after" pins what 077 already does: its test passes on the
  landed code too, and no code changes to make it fail first (plan.md § Plan traps 14).

## Phase 1: User Story 1 - The console's Stop halts the mount before it writes the plan file (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/motion/imaging_plan_stop_first.rs` with one test for
  each of US1-S1, US1-S2, US1-S3 and US1-S4, and add `mod imaging_plan_stop_first;` to
  `crates/finder/tests/motion/main.rs` after `mod imaging_plan_kept;`. US1-S1 to US1-S3 build the
  plan rig on `finder::imaging::plan::script::Script` with `Plan::with_file` in a scratch folder
  and read the file as JSON; US1-S3 wraps the script's parts in this file with a `disk()` that
  blocks on a channel (5 s at most on the wall clock) and calls `plan.view()` from a
  `std::thread`; US1-S4 builds the console rig in this file on a scratch
  state folder with `with_imaging_plan_file`, as 077's US11 test builds it, sends `POST /api/stop` from `tokio::spawn`, yields until `GoTo::stop_count()` has risen, then reads
  the file, and ends the run with the run script's `set_mount(MountState::Ended(Ending::Stopped))`.
  Before T002 they fail:
  `Plan::observer_stop` does not exist.

### Implementation

- [ ] T002 [US1] In `crates/finder/src/imaging/plan.rs`: the Stop flag, an `Arc<AtomicBool>` in
  `Plan` and its task, cleared by `Plan::start`; `Plan::observer_stop(halt)` beside
  `observer_stopped` (`crates/finder/src/imaging/plan.rs:769-778`): set the flag, poll `halt`
  once, `tokio::task::yield_now()`, then the mark under the lock and the save, then the rest of
  `halt`; `observer_stopped` is the flag, the mark and the save. Where the task reads the mark under
  the lock (`stopped`, `finish_requested`, `record_end`), a set flag first becomes the mark
  (FR-001; D1 (c); plan.md § Plan traps 2). Write nowhere else in `plan.rs` (trap 6).
- [ ] T003 [US1] In `crates/finder/src/api.rs`, `api::stop` calls `plan.observer_stop(halt(state))`
  when the console has a plan, and `halt(state)` otherwise (FR-002).

## Phase 2: User Story 2 - No Abort or stack stop can end the plan's sub (Priority: P1)

### Tests first

- [ ] T004 [US2] Add at the end of `crates/finder/tests/console/imaging_abort_silent.rs` (approval
  11) one test for each of US2-S1, US2-S2, US2-S3, US2-S4, US2-S5 and US2-S6, with the abort rig
  built there from this file's own console rig, given `with_imaging_run_steps` and
  `with_imaging_plan` and an MCP router; no `mod` line changes. US2-S6 reads the README from
  `env!("CARGO_MANIFEST_DIR")`. Before T005 and T006 they fail but US2-S3, which passes before and
  after.

### Implementation

- [ ] T005 [US2] In `crates/finder/src/imaging/mod.rs`, `Imaging::abort_unleased` (the plan's hold
  asked as for a frame under no lease, then `abort`) and `Imaging::refuse_for_plan` (the same
  hold, alone) (FR-003, FR-022); in `crates/finder/src/imaging/routes.rs`, `abort_frame` calls
  `abort_unleased` and `stop_stack` asks `refuse_for_plan` first, each answering a refusal as 409
  with its words; in `crates/finder/src/mcp/tools.rs`, `set_stacking` with `on` false asks
  `refuse_for_plan` first and answers a tool error, and the descriptions of `get_imaging_plan`,
  `start_imaging_plan` and `stop_imaging_plan` replace `as does set_stacking off` with
  `set_stacking off is refused` in the sentence plan.md § Interfaces gives. `Imaging::abort`,
  `Stacker::stop` and the run's parts are unchanged.
- [ ] T006 [US2] In `crates/finder/README.md` § API: the `POST /api/imaging/abort` and `DELETE
  /api/imaging/stack` rows add that each answers 409 `an imaging plan is running: stop it first`
  while an imaging plan runs; the start row says the plan starts its own targets, not the
  session's; the stop row writes its body `{"rest":true}` or `{"rest":false}` and adds `null` when
  no plan is set; the rest choice's row writes `{"rest_at_end":true}` or `{"rest_at_end":false}`.
  In § MCP clients, the `get_imaging_plan` and `start_imaging_plan` bullets
  (`crates/finder/README.md:276-287`) say `` `set_stacking` off is refused`` in place of `as does
  `set_stacking` off`. In § One holder (`crates/finder/README.md:1276`), the abort stays open to
  anyone except while an imaging plan runs, when Stop ends the plan and its run (FR-004, FR-022).
  Keep the guard's words and `free space` in the plan's rows.

## Phase 3: User Story 3 - A push by hand ends the plan with nothing moved (Priority: P1)

### Tests first

- [ ] T007 [US3] Create `crates/finder/tests/console/imaging_plan_push.rs` with one test for each
  of US3-S1, US3-S2, US3-S3, US3-S5's new checks and US3-S6, and add `mod imaging_plan_push;` to
  `crates/finder/tests/console/main.rs` in alphabetical place. US3-S3 writes its record as 077's
  US7 test writes a resting one. Before T009
  they fail: a push ends `observer` and rests.
- [ ] T008 [US3] Make owner approvals 1, 2 and 3 exactly as spec.md words them:
  `crates/finder/tests/console/imaging_plan_run.rs:276` (US3-S4),
  `crates/finder/tests/console/imaging_plan_words.rs:34` and
  `crates/finder/tests/console/imaging_plan_words.rs:227`, and
  `crates/finder/tests/motion/imaging_plan_kept.rs:177-178` (US3-S5).

### Implementation

- [ ] T009 [US3] In `crates/finder/src/imaging/plan.rs`: the loop ends an unasked `pushed_away` run
  with reason `pushed_away` and the sentence `The plan ended because the telescope was pushed by
  hand.`; `begin_ending` decides no rest for it; `EndPlan::Pushed` and `RestOutcome::Pushed`, whose
  words add ` It has not been rested: cap it before sunrise.` and the cooler's failure when there
  is one; in `finish`, a run read ended `pushed_away` before the rest step of an ending set to
  rest, with no Stop marked, replaces the ending with the push's, and the end-step plan is read
  again after the wait (FR-005; D3 (a); plan.md § Plan traps 4, 6). `stopped` and
  `target_changed` are unchanged.
- [ ] T010 [US3] In `crates/finder/README.md` § An imaging plan, the observer paragraph
  (`crates/finder/README.md:2534-2538`) gives the push its own sentences, holding `the plan ends
  with reason \`pushed_away\``, and the stops sentence (`crates/finder/README.md:2574`) reads `Only
  the console's Stop, a push by hand, or the plan's own stop without the rest, ends a plan set to
  rest with nothing moved.` on one line. In `docs/safety-and-security.md:57-60`, rewrite the
  paragraph with the three texts of US3-S5 (the restart sentence: `A console restarted before
  sunrise carries the plan on by itself: an ending under way goes on at once, its rest included,
  and a running plan starts its next run about a minute later.`), keeping `A running imaging plan moves the telescope by
  itself`, `a GoTo for each run`, `Stop ends the plan with nothing moved` and every sentence
  `crates/finder/tests/console/pairing_docs.rs:120-128` pins (FR-006).

## Phase 4: User Story 4 - How a plan ends (Priority: P2)

### Tests first

- [ ] T011 [US4] Create `crates/finder/tests/console/imaging_plan_endings.rs` with one test for each
  of US4-S1, US4-S2, US4-S3, US4-S4, US4-S5, US4-S6, US4-S7, US4-S9 and US4-S10, and add `mod imaging_plan_endings;` to
  `crates/finder/tests/console/main.rs` in alphabetical place. Before T013 they fail but US4-S6,
  which passes before and after.
- [ ] T012 [US4] Make owner approval 4: `crates/finder/tests/console/imaging_plan_restart.rs:288`
  and `crates/finder/tests/console/imaging_plan_restart.rs:476` (US4-S8; passes before and after);
  and owner approval 12: `crates/finder/tests/console/imaging_plan_run.rs:365` and
  `crates/finder/tests/console/imaging_plan_run.rs:375` (FR-023).

### Implementation

- [ ] T013 [US4] In `crates/finder/src/imaging/plan.rs`: `State.begun`, in memory only, set by
  `finish` in the lock in which it calls `begin_ending` and by `Plan::build` for a plan restored
  while `resting` (no file key); `begin_ending` decides `stopped` while the Stop is marked; the
  mark replaces an ending not yet begun with `stopped` (FR-007; trap 3); `Plan::start` takes
  `rest_at_end` true from an `ended` plan (FR-008) and no longer carries the alerts over (FR-023,
  D13 (b)); `record_end`'s `rest_failed` alert carries the
  cooler's sentence when both failed (FR-009); after the 30 s wait a run still current is counted
  and named in a `run_not_ended` alert before Track off (FR-010; trap 5); the set-not-to-rest
  words with a failed cooler reuse `Track is off; the telescope was not moved.`
  (`crates/finder/src/imaging/plan.rs:1657`) (FR-011).
- [ ] T014 [US4] In `crates/finder/src/imaging/plan/script.rs`, `Script::set_rest_az(az_deg)`,
  read by `rest_az_deg` (FR-013).
- [ ] T015 [US4] In `crates/finder/README.md` § An imaging plan, the six texts of US4-S9, each on
  one line, in the rest, rest-choice, stops and restart paragraphs
  (`crates/finder/README.md:2559-2561`, `crates/finder/README.md:2564-2566`,
  `crates/finder/README.md:2575-2577`, `crates/finder/README.md:2602-2605`), keeping every text
  US3's and 077's tests pin (FR-012).

## Phase 5: User Story 5 - Smaller gaps (Priority: P2)

### Tests first

- [ ] T016 [US5] Add at the end of `crates/finder/tests/console/imaging_plan_failing.rs` one test for
  each of US5-S1, US5-S3 and US5-S4, at the end of `crates/finder/tests/console/imaging_plan_stops.rs`
  one for US5-S2, and at the end of `crates/finder/tests/mcp/imaging_plan.rs` one for each of
  US5-S7, US5-S8 and US5-S9 (approval 11). US5-S8's bare console is built as
  `crates/finder/tests/mcp/imaging_plan.rs:311-313` builds it. Before T018 to T020 they fail but
  US5-S3, US5-S4 and US5-S7, which pass before and after.
- [ ] T017 [US5] Make owner approvals 5 and 6:
  `crates/finder/tests/console/imaging_plan_failing.rs:291-299` (US5-S5) and
  `crates/finder/tests/console/imaging_plan_stops.rs:312-329` with the flag's lines
  (`crates/finder/tests/console/imaging_plan_stops.rs:32`, `:81`, `:162`) (US5-S6); both pass before
  and after.

### Implementation

- [ ] T018 [US5] In `crates/finder/src/imaging/plan.rs`, a refused go anyway adds its `focus_pause`
  alert (FR-014); `waiting_for_track` answers false unless the state is `waiting`, `running` or
  `paused` (FR-015); `Plan::start_refusal` over the one private check `Plan::start` also asks
  (FR-016). In `crates/finder/src/imaging/plan/script.rs`, `Script::refuse_go_anyway(words)`.
- [ ] T019 [US5] In `crates/finder/src/mcp/tools.rs`, `plan_setup_warning` asks
  `Plan::start_refusal` in place of its copy (FR-016), and `set_imaging_plan`,
  `start_imaging_plan` and `stop_imaging_plan` look the plan up before reading their arguments or
  the rate limit (FR-017). No tool's arguments change, and the descriptions stay as US2 left them.
- [ ] T020 [US5] In `README.md:93`, `docs/guide/quick-start.md:114` and
  `docs/guide/console.md:194`, 54 tools; in the guide's table a row `Imaging plan (4)` with
  `set_imaging_plan`, `get_imaging_plan`, `start_imaging_plan` and `stop_imaging_plan`, and its
  lead sentence `The 54 tools fall into six groups:` (FR-019).

## Phase 6: User Story 6 - The tests 077's grading found loose (Priority: P3)

- [ ] T021 [US6] Make owner approvals 7 to 10 exactly as spec.md words them:
  `crates/finder/tests/motion/goto/rest.rs:200-215` (US6-S1),
  `crates/finder/tests/motion/imaging_plan.rs:225` (US6-S2),
  `crates/finder/tests/motion/imaging_plan.rs:125-132` with its callers at `:266` and `:522`, the
  second setting the azimuth axis moving first (US6-S3), and
  `crates/finder/tests/motion/imaging_plan_guard.rs:185` (US6-S4). Each passes before and after.
- [ ] T022 [US6] Add at the end of `crates/finder/tests/motion/imaging_plan_guard.rs` one test for
  each of US6-S5 and US6-S6, and at the end of `crates/finder/tests/console/imaging_plan_rule.rs`
  one for US6-S7 (approval 11); each passes before and after. No product code changes (FR-020).

## Phase 7: User Story 7 - The plan module documents itself (Priority: P3)

### Tests first

- [ ] T023 [US7] Create `crates/finder/tests/console/imaging_plan_docs.rs` with one test for each
  of US7-S1 and US7-S2, reading the sources from `env!("CARGO_MANIFEST_DIR")`, and add `mod
  imaging_plan_docs;` to `crates/finder/tests/console/main.rs` in alphabetical place. Before T024
  US7-S1 fails: `plan.rs` denies nothing.

### Implementation

- [ ] T024 [US7] In `crates/finder/src/imaging/plan.rs`, `#![deny(missing_docs)]` after the `//!`
  lines and before `pub mod console;`; then a `///` doc comment on every public item the lint
  names in `plan.rs`, `plan/console.rs`, `plan/rule.rs`, `plan/script.rs` and `plan/store.rs`,
  saying what it is in the glossary's words (FR-021). Change no item's code; touch no other
  module, `lib.rs` or `Cargo.toml`.

## Execution Order

US1, US2, US3 and US6 start at once: the safety stories first in that order, US6 beside them.
US4 follows US1 and US3; US5 follows US4 and US2; US7 follows US5 (and so every story that writes
the plan module). Within a story: its tests first, then its implementation, then the README and
docs. Files written by stories building side by side are `crates/finder/src/imaging/plan.rs` (US1
and US3) and `crates/finder/README.md` (US2 with US3 and US4), in the places plan.md § Plan traps 6
and 7 give.
