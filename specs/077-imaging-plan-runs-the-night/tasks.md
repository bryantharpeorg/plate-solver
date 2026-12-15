---
description: "Task list for 077-imaging-plan-runs-the-night: An Imaging Plan Runs the Night"
---

# Tasks: An Imaging Plan Runs the Night

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met at 69b55289;
- the owner's three checks (a 2 h unattended run, the bench `kill -9`, the ntfy trial): not met;
- the owner decisions D1 to D7 and owner approval 1 in spec.md are answered: met (2026-12-14);
- cynical review rounds 1 and 2, folded: met (2026-12-14); a narrow third at flip time (G2): not
  met;
- the research note (PR #602) has merged: met (64bd141d);
- the page's amendment (spec.md § Owner decisions 8, 079's doc), folded: met (2026-12-14); one
  narrow review of the rest choice across it and spec 079, before either merges: met (2026-12-14,
  folded, with D10 to D12 agreed);
- no operator-staged file is needed: met (every script, rig and altitude function a test uses is
  written in the test or in the story's own source).

**Rules for every story:**
- Edit no existing test. Never edit a golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any existing test fails, stop and escalate with
  its exact output.
- Write only the files your story's tasks name; they are its `writes` in plan.md § Refinement
  Record. A story that needs another file escalates. `Cargo.toml` and `Cargo.lock` change only in
  US5, by owner approval 1's one line; `proto/` never. No existing MCP tool changes its arguments
  or description. Nothing under `crates/finder/web` is written (#525).
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging plan", "imaging run",
  "imaging camera", "finder camera", "scope node", "Track" and "GoTo"; never "night plan",
  "schedule", "sequence", "job" or "queue" for the plan, nor "the Pi" alone (plan.md § Plan
  traps 12).
- Every new public item has its doc comment (`cargo doc -D warnings`).
- Time comes only from the console's `Clock`; waits use `tokio::time`, so tests run in paused
  time (plan.md § Plan traps 6).
- No test downloads anything, reads a file outside the repository or writes outside its scratch
  folder. Run no tool the gates don't run. No committed text names a host, network, place,
  observer or machine timing.

## Phase 1: User Story 1 - One rule picks the next target and shows the night ahead (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/imaging_plan_rule.rs` with one test for each
  of US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8, US1-S9, US1-S10, US1-S11,
  US1-S12, US1-S13, US1-S14, US1-S15, US1-S16, US1-S17, US1-S18, US1-S19 and US1-S20, and add
  `mod imaging_plan_rule;` to `crates/finder/tests/console/main.rs` in alphabetical place. The
  scenarios call `finder::imaging::plan::rule::{spans, night, target_spans, next, expected,
  disk_need, sub_bytes}` and `finder::imaging::plan::validate` directly, with the altitude
  functions, spans and shares they give; US1-S4 and US1-S7 read `finder::goto::sun_horizontal`
  and `finder::sky::alt_az` around the times the rule answers; US1-S20 reads `GLOSSARY.md` from
  `env!("CARGO_MANIFEST_DIR")`. Before T002 they fail: the module does not exist.

### Implementation

- [ ] T002 [US1] Create `crates/finder/src/imaging/plan/rule.rs` with the constants and functions
  of plan.md § The rule (FR-001 to FR-008), pure: no clock, no tokio, no I/O; `night` on
  `ephemeris::next_times` with the Sun's daily places built as `simulate::night_start` builds them.
- [ ] T003 [US1] Create `crates/finder/src/imaging/plan.rs` with `pub mod rule;`, `Share`,
  `PlanItem` and `validate` (FR-009: an empty list is answered, as a clear), with US1-S19's
  refusal words in FR-009's order; add `pub
  mod plan;` to `crates/finder/src/imaging/mod.rs`.
- [ ] T004 [US1] In `GLOSSARY.md`, add the **Imaging plan** entry right after **Imaging run**
  (`GLOSSARY.md:127-129`) and the **Rest** entry after it, with US1-S20's texts (FR-010). Edit no
  other entry.

## Phase 2: User Story 2 - GoTo can rest the telescope at a direction on the sky (Priority: P1)

### Tests first

- [ ] T005 [US2] Create `crates/finder/tests/motion/goto/rest.rs` with one test for each of
  US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US2-S6, US2-S7, US2-S8 and US2-S9 on
  `crate::support::goto::Rig`, reading the simulated mount as the GoTo tests read it, and add `mod
  rest;` to `crates/finder/tests/motion/goto/mod.rs`. Before T006 they fail: `GoTo::rest`,
  `REACH_MARGIN_DEG`, `GoTo::wind` and `GoTo::restore_wind` do not exist.

### Implementation

- [ ] T006 [US2] In `crates/finder/src/goto.rs`, add `REACH_MARGIN_DEG` and `GoTo::rest(alt_deg,
  az_deg)` as plan.md § The rest move and the cable wind describes (FR-011, FR-012): wait up to
  15 s for still axes, then the start's checks and `prepare_with` with `plan_place(|_| (alt,
  az))` (the private `Request` enum of plan.md § The rest move), the legs sent as a GoTo's first
  slew, `done` when both axes have stopped, no settle wait,
  no frame and no correction; halted by the console's Stop as a GoTo is. The smallest diff; GoTo
  to a target and the second sync keep every word and behaviour.
- [ ] T007 [US2] In `crates/finder/src/goto.rs`, add `WindRecord`, `GoTo::wind()` and
  `GoTo::restore_wind(record)` (FR-036); GoTo's own wind keeping is otherwise unchanged.

## Phase 3: User Story 3 - The plan runs its targets and ends the night safely (Priority: P1)

### Tests first

- [ ] T008 [US3] Create `crates/finder/tests/console/imaging_plan_run.rs` with one test for each
  of US3-S1, US3-S2, US3-S3, US3-S4, US3-S5, US3-S6, US3-S7, US3-S8, US3-S9, US3-S10, US3-S11,
  US3-S12, US3-S13, US3-S14, US3-S15, US3-S16, US3-S17 and US3-S18 on the plan rig of spec.md §
  User Scenarios (the plan script,
  `Plan::new`, `ConsoleClock(VirtualClock::new(T))`, `#[tokio::test(start_paused = true)]`), and
  add `mod imaging_plan_run;` to `crates/finder/tests/console/main.rs`. Before T009 they fail:
  `Plan` does not exist.

### Implementation

- [ ] T009 [US3] In `crates/finder/src/imaging/plan.rs`, add `PlanSteps`, `RunReport`, `RunEnd`,
  `Disk`, `Plan`, `PlanView` and the loop of plan.md § The plan (FR-013 to FR-022): set, start
  with FR-014's refusals in order, the ending rule (a `too_low` ending closes its span), the
  night's end, the end steps, the console's Stop (the cooler off alone), the plan's own stop with
  its `rest` choice,
  `waiting_for_track`, the `plan_ended` alert, `expected` with a run in progress projected first;
  the view's keys of FR-017 (each share under its request key, `expected_s` and `short` from
  `rule::expected`, the run in progress's stacking added in the view only: plan.md § Plan traps
  19), and `set` with no items clearing the plan and answering `None` (trap 20).
  Declare `pub mod script;` and `pub mod console;`.
- [ ] T010 [US3] Create `crates/finder/src/imaging/plan/script.rs` with `Script` and `Scripted`'s
  `Ends`, `Stacks` and `Refused`, `set_busy`, `set_save_delay`, `end_run`, `set_track` and
  `fail_rest` (plan.md §
  The plan script), and create `crates/finder/src/imaging/plan/console.rs` holding only the module
  comment `//! The console's parts for the imaging plan (US5).` (plan.md § Plan traps 8). Write no
  README text.

## Phase 4: User Story 4 - Nobody at the telescope, and what the plan says (Priority: P2)

### Tests first

- [ ] T011 [US4] Create `crates/finder/tests/console/imaging_plan_failing.rs` with one test for
  each of US4-S1, US4-S2, US4-S3, US4-S4, US4-S5, US4-S6, US4-S7, US4-S8, US4-S9, US4-S10,
  US4-S11, US4-S12 and US4-S13 on the plan
  rig, and add `mod imaging_plan_failing;` to `crates/finder/tests/console/main.rs`. US4-S9 reads
  `crates/finder/README.md`. Before T012 they fail: no focus pause is answered, no pause is made
  and no ending has its words.

### Implementation

- [ ] T012 [US4] In `crates/finder/src/imaging/plan/script.rs`, add `Scripted::FocusPause`,
  `Scripted::TrackerPause` and `fail_cooler` as plan.md § The plan script describes.
- [ ] T013 [US4] In `crates/finder/src/imaging/plan.rs`, add the focus pause's go anyway, the
  wait for Track, the breaker (FR-025 to FR-027), every ending's words and the `rest_failed`
  alert (FR-023, with the words after `Plan::stop(false)`), and the `focus_pause`, `waiting_for_track` and `plan_paused` alerts with their
  words. Add `rest_at_end` (true for a new plan, kept by `set` on a `ready` plan, true again for a
  list set on an `ended` one), `Plan::set_rest_at_end` with its two refusals, and the one
  condition on the rest move in the end steps, decided as they begin and kept with the ending,
  with the words of FR-023 for end steps without the rest and the rest's direction, north or
  south (FR-038; plan.md § Plan traps 17). Change no US3 behaviour for a
  plan with no pause, fewer than two failures in a row and `rest_at_end` true, and keep FR-020's
  words.
- [ ] T014 [US4] At the end of `crates/finder/README.md`, after § Field checklist: the first
  imaging run, add `## An imaging plan`: what a plan is, the rule, how a run's ending moves it on,
  failures and nobody at the telescope, the night's end, the rest, the rest choice and the stops,
  and the disk need, holding US4-S9's texts (FR-024, FR-038). Say nothing of routes, tools or
  restarts.

## Phase 5: User Story 5 - The console runs the plan from its routes, and owns the mount meanwhile (Priority: P1)

### Tests first

- [ ] T015 [US5] Create `crates/finder/tests/motion/imaging_plan.rs` with one test for each of
  US5-S1, US5-S2, US5-S3, US5-S4, US5-S5, US5-S6, US5-S7, US5-S8, US5-S9, US5-S10 and US5-S11 on
  the
  console rig of spec.md § User Scenarios (the GoTo rig's state with `with_imaging` on a scratch
  folder, `with_imaging_run_steps` from a run `Script`, and `with_imaging_plan`, built in this
  file: plan.md § Plan traps 15), and add `mod imaging_plan;` to
  `crates/finder/tests/motion/main.rs`. Before T016 they fail: the routes and `with_imaging_plan`
  do not exist.

### Implementation

- [ ] T016 [US5] Fill `crates/finder/src/imaging/plan/console.rs` with `steps(state)` and the
  parts of plan.md § The console's parts (FR-028), `busy` naming the imaging camera's holder, and
  `camera_hold`, the closure of § The camera's hold.
- [ ] T017 [US5] In `crates/finder/src/imaging/run.rs`, add `By::Plan` (`plan`); in
  `crates/finder/src/imaging/run/console.rs`, its tool word `imaging_plan`, and make the run's own
  two stops (`crates/finder/src/imaging/run/console.rs:318-320`,
  `crates/finder/src/imaging/run/console.rs:326-330`) call `api::halt` (FR-029).
- [ ] T018 [US5] In `crates/finder/src/api.rs`: move `api::stop`'s body into `api::halt`, and
  have `api::stop` call `Plan::observer_stopped()` and then `halt` (FR-029); the guard at the top
  of `motion_refusal` with its Track exception, and in `api::edit_session`, with today's body kept
  as `api::edit_session_unguarded` (FR-030); `AppState::with_imaging_plan` and
  `AppState::imaging_plan`. In `crates/finder/src/main.rs`, add `.with_imaging_plan()` after
  `.with_imaging_run()`.
- [ ] T019 [US5] In `crates/finder/src/imaging/routes.rs`, the four routes of FR-031 beside the
  run's, the stop taking a required `rest`, `PUT` with an empty list answering `null`.
- [ ] T020 [US5] Owner approval 1: in `crates/finder/Cargo.toml`, `rustix = { version = "1.1.6",
  default-features = false, features = ["fs", "std"] }`; update `Cargo.lock` once with `cargo
  update -p finder --offline` (no `--locked`), check that its only change is `"rustix",` in
  `finder`'s dependency list, then run the gates with `--locked`.
- [ ] T021 [US5] In `crates/finder/src/imaging/mod.rs`, `Imaging::hold_for_plan` and its one
  check at the top of `Imaging::lease` and of `take_as` with no grant (FR-039; plan.md § The
  console's parts, the camera's hold; trap 18); in `crates/finder/src/api.rs`,
  `AppState::with_imaging_plan` calls it with `console::camera_hold` over a `Weak<Plan>` when the
  console has an imaging camera. The imaging run's holder always passes, and the focus aid's and
  the stack's while the runner's run has not ended. No route, tool or service changes.
## Phase 6: User Story 6 - MCP clients can set, start, read and stop the plan (Priority: P2)

### Tests first

- [ ] T022 [US6] Create `crates/finder/tests/mcp/imaging_plan.rs` with one test for each of
  US6-S1, US6-S2, US6-S3, US6-S4, US6-S5, US6-S6 and US6-S7 on the console rig built in this
  file, and
  add `mod imaging_plan;` to `crates/finder/tests/mcp/main.rs`. US6-S2 and US6-S3 compare with
  the same rig's route read at the same virtual instant. Before T023 they fail: the tools do not
  exist.

### Implementation

- [ ] T023 [US6] In `crates/finder/src/mcp/tools.rs`, add `set_imaging_plan`, `get_imaging_plan`,
  `start_imaging_plan` and `stop_imaging_plan` (a required boolean `rest`, its description telling
  the client to ask the observer whether to rest the telescope), each answering `{"plan": ...}`
  (`set_imaging_plan` with an empty list `{"plan": null}`), the descriptions of FR-033
  (`set_stacking` off ends a running plan too; `stop_imaging_plan` sends `rest` false when the
  observer chose no rest), with
  `start_imaging_plan`'s own checklist check and the rate limit on the two moving tools (FR-033;
  plan.md § MCP).
- [ ] T024 [US6] In `crates/finder/README.md` § MCP clients, before `### MCP under WSL2`, add the
  line `The imaging plan has tools of its own:` and a bullet for each tool, the one for
  `stop_imaging_plan` saying to ask the observer whether to rest the telescope, the last saying
  `stop_imaging_run` ends a running plan, which then rests the telescope if it is set to, while
  `stop` ends it with nothing moved; no count (plan.md § Plan traps 11). Add the four rows after the run's in § API
  (`crates/finder/README.md:490-492`), whose start row holds `an imaging plan is running: stop it
  first` and free space, and `` `by` (`page`, `mcp` or `plan`) `` on one line in place of the text
  at `crates/finder/README.md:2412-2413` (FR-032).

## Phase 7: User Story 7 - A console restart keeps the plan going (Priority: P2)

### Tests first

- [ ] T025 [US7] Create `crates/finder/tests/motion/imaging_plan_restart.rs` with one test for
  each of US7-S1, US7-S2, US7-S3, US7-S4, US7-S5, US7-S6, US7-S7, US7-S8, US7-S9, US7-S10,
  US7-S11 and US7-S12, and add `mod
  imaging_plan_restart;` to `crates/finder/tests/motion/main.rs`. US7-S1 to US7-S7 use the plan
  rig with `Plan::with_file`; US7-S8 builds the console rig in this file, twice on one scratch
  state folder. Before T026 they fail: there is no plan file.

### Implementation

- [ ] T026 [US7] Create `crates/finder/src/imaging/plan/store.rs` (the file of plan.md § The plan
  file) and, in `crates/finder/src/imaging/plan.rs`, `pub mod store;`, `Plan::with_file`, the
  writes (with `current` at least once a minute and the 45° wind rule), the restart (the
  interrupted run counted, the `restarted` alert, 60 s, then the rule, with refused starts tried
  again for 300 s; a saved `paused` keeps its pause; at or after the saved sunrise, `ended` with
  reason `interrupted` and nothing asked), the saved `resting` with the rest it decided,
  `rest_at_end` in the file and written when it changes, the file removed when the plan is
  cleared, and `PlanSteps::wind` and `restore_wind` with defaults
  (FR-034, FR-035). In `crates/finder/src/imaging/plan/script.rs`, `set_wind` and the recorded
  `restore_wind` call; in `crates/finder/src/imaging/plan/console.rs`, `wind` and `restore_wind`
  over `GoTo::wind` and `GoTo::restore_wind`.
- [ ] T027 [US7] `AppState::with_imaging_plan_file(path)` in `crates/finder/src/api.rs` beside the
  unchanged `with_imaging_plan()`, both through one private builder that also gives the imaging
  camera its hold (FR-039); `crates/finder/src/main.rs` passes
  `state_dir.join("imaging-plan.json")`.
- [ ] T028 [US7] Append to `crates/finder/README.md`, after § An imaging plan's last paragraph, a
  paragraph holding `After a console restart the plan carries on by itself` (FR-037). In
  `docs/architecture.md:268-270` and `docs/safety-and-security.md:52-54`, replace the open
  decision with `An imaging plan carries on with no page connected` and its consequence; in the
  safety page also add `A running imaging plan moves the telescope by itself` with what moves
  (the rest unless the plan is set not to rest) and that Stop ends the plan with nothing moved,
  and `A plan set not to rest leaves the tube where it points at dawn` with the words to cap it,
  keeping every sentence
  `crates/finder/tests/console/pairing_docs.rs:120-128` pins; change `50 tools`
  and `50 MCP tools` to `54 tools` and `54 MCP tools` (`docs/architecture.md:81`,
  `docs/architecture.md:276`).
- [ ] T029 [US7] In `crates/finder/src/imaging/routes.rs`, `PUT /api/imaging/plan/rest_at_end`
  beside the plan's routes (FR-040: a required boolean, `Plan::set_rest_at_end`, the view;
  `no imaging plan is set` with none; `this console runs no imaging plan` without a plan), and its
  row in `crates/finder/README.md` § API after the plan's four.

## Execution Order

US1 (Sol) and US2 (Ergo) start at once. US3 (Sol) follows US1. US5 (Sol) follows US2 and US3;
US4 (Ergo) follows US3 and builds beside US5 and US6. US6 (Ergo) follows US5. US7 (Sol) follows
US4 and US6. Within a story: its tests first, then its implementation, then the README and docs.
The only file stories building side by side share is `crates/finder/README.md` (US4 and US6), in
the places plan.md § Plan traps 7 gives.
