---
description: "Task list for 062-console-keeps-a-setup-checklist: The Console Keeps a Setup Checklist"
---

# Tasks: The Console Keeps a Setup Checklist

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at 39ecb772, where 065, 067,
  068 and 071 have landed and this trio is re-anchored on them;
- 062 and 067 both write `crates/finder/src/session.rs` and `crates/finder/src/api.rs`:
  whichever lands second is re-anchored on the first before its flip: met, 067 first;
- the owner's nine decisions are answered: met (spec.md § Owner decisions, 6 to 9 on
  2026-12-01);
- a probe round from this text, folded: met under the owner's rule of 2026-12-01. Probe
  round 2 built US4, US12 and US13 as then cut (now US4 and US12 to US16) on 071's probe
  code; the rest rest on round 1's measures or on reading (plan.md § Prerequisites);
- no operator-staged file is needed: met.

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`. If an existing test fails, stop and escalate
  with its exact output. A test file an earlier story of this spec created is an existing
  test. The exceptions: each story's `mod` lines in `crates/finder/tests/console/main.rs`,
  `crates/finder/tests/motion/main.rs`, `crates/finder/tests/mcp/main.rs` or
  `crates/finder/tests/cli/main.rs`, each in its alphabetical place, and the edits of spec
  owner approvals 1 (US1, US2), 5 (US12) and 7 (US7), exactly as worded there.
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates.
- Never touch `crates/finder/src/goto.rs`, `model.rs`, `live.rs` or `capture.rs`,
  071's `crates/finder/src/status.rs` (read its rows; judge no part of the rig again),
  `crates/finder/src/imaging/stack/`, `crates/scope-node/`, `crates/scope-link/`,
  `proto/`, the plate solver's crates, the databases or `crates/finder/web/`, and add
  nothing under `crates/finder/tests/support/`.
- Copy the words of spec.md's FRs and of plan.md § Interfaces exactly, the README's
  among them. Say "finder camera", never "finder" alone, in every message and word.
- With no session kind set, every existing route, tool and `session.json` answers and
  reads as at 39ecb772 (FR-024, FR-026).
- No test downloads anything, and no test writes outside `CARGO_TARGET_TMPDIR`. Run no
  tool the gates don't run, and do not set `CARGO_TARGET_DIR`.
- The results said here before each story's implementation are the probe's (plan.md
  § What was run and what was read), where it ran them.

## Phase 1: User Story 1 - The finder camera's focus aid holds the automatic values (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/finder_focus_hold.rs` with the focus
  rig of spec.md § User Scenarios (built as 051's `rig_with_settings(false)` is, with its
  session over a state file in a scratch folder, `with_recordings` of that folder and a
  recording on) as `pub struct Rig` (pub fields `app`, `sim`, `node`), `pub fn rig(folder:
  &Path, mount: bool) -> Rig` and `pub fn restart(sim: &Simulator, node: &Arc<SimNode>,
  folder: &Path) -> Router`, which later stories call; helpers that read the recording's
  `frames.jsonl`, wait for the automatic control to settle (the last three recorded star
  frames at one exposure and gain) and wait within 300 s of paused time; and one test each
  for US1-S1, US1-S2 and US1-S3 under `#[tokio::test(start_paused = true)]`. Add `mod
  finder_focus_hold;` to `crates/finder/tests/console/main.rs` in its alphabetical place.
  Before T003 and T004, each start on automatic settings is refused with 409 "the finder
  camera's exposure or gain is automatic: fix both on Setup".
- [ ] T002 [US1] Make owner approval 1's edits of the aid's start, exactly as worded there:
  `crates/finder/tests/console/finder_focus_aid.rs:254-259` and
  `crates/finder/tests/console/finder_focus_aid.rs:310-314`, and
  `crates/finder/tests/mcp/finder_focus.rs:171-174`, and nothing else in either file.

### Implementation

- [ ] T003 [US1] In `crates/finder/src/session.rs`, add `Held`, `Values::held`, the
  overlay in `Values::link_config`, and `Session::hold_camera`, `release_camera` and
  `held_camera`; nothing of the hold is written to `session.json` (FR-001, FR-002).
- [ ] T004 [US1] In `crates/finder/src/finder_focus.rs`, take the session in
  `FinderFocus::start`, drop the automatic refusal, hold each automatic value from the
  latest star frame, skip frames only until the first that carries the held values, and
  release the hold once on every end; in `crates/finder/src/mcp/tools.rs`, pass the
  session from `set_finder_focus` (FR-001, FR-002).
- [ ] T005 [US1] Run the `lint` and `test` gates with every existing test unchanged and
  green but owner approval 1's, then commit the green story (FR-001, FR-002; US1-S1,
  US1-S2, US1-S3).

## Phase 2: User Story 2 - The finder camera's settings show their recommended values (Priority: P1)

### Tests first

- [ ] T006 [US2] Create `crates/finder/tests/console/overrides.rs` with one test each for
  US2-S1, US2-S2 and US2-S3 on `crate::finder_focus_hold::rig` and `restart`, and add `mod
  overrides;` to `crates/finder/tests/console/main.rs`; make owner approval 1's edit of the
  README's sentence in `crates/finder/tests/mcp/finder_focus.rs:225-226`, exactly as worded
  there. On US1, `GET /api/overrides` answers 404 `{"error":"no API route
  /api/overrides"}` and the README lacks FR-003's sentence.

### Implementation

- [ ] T007 [US2] In `crates/finder/src/link.rs`, add `AutoNow` and `LinkStatus::auto_now`,
  updated for every star frame in `active()`; in `crates/finder/src/session.rs`, add
  `Session::auto_now` (FR-004).
- [ ] T008 [US2] Create `crates/finder/src/overrides.rs` with `Entry`, `HeldView`,
  `OverridesView`, `view`, `routes` and the `DELETE` route's core `clear` (plan.md § Route
  cores); add `pub mod overrides;` to
  `crates/finder/src/lib.rs` after `pub mod nudge;`; in `crates/finder/src/api.rs`, merge
  `crate::overrides::routes()` after `crate::centre::routes()` (FR-004, FR-005).
- [ ] T009 [US2] In `crates/finder/src/mcp/tools.rs`, reword `set_finder_focus`'s
  description as FR-003 says; in `crates/finder/README.md`, replace the paragraph
  `crates/finder/README.md:1507-1511` with plan.md § Interfaces' words and reword
  `crates/finder/README.md:195-196` as FR-003 says (FR-003).
- [ ] T010 [US2] Run the `lint` and `test` gates with every existing test unchanged and
  green but owner approval 1's, then commit the green story (FR-003 to FR-005; US2-S1,
  US2-S2, US2-S3).

## Phase 3: User Story 3 - The observing session keeps a session kind (Priority: P1)

### Tests first

- [ ] T011 [US3] Create `crates/finder/tests/console/setup_kind.rs` with the `console`
  binary's sim console of spec.md § User Scenarios, `pub async fn sim_console(folder: &Path)
  -> Router`, and `pub fn seed(folder: &Path, site: bool)`, which writes its `session.json`
  (the target `M42` and, when `site`, the site), both of which US4 to US8 call; and one test
  for US3-S1 under `#[tokio::test(start_paused = true)]`; add `mod setup_kind;` to `crates/finder/tests/console/main.rs`. On US2, `GET
  /api/setup` answers 404 and `PUT /api/setup/kind` 405 with an empty body (only GET falls
  to `/api/{*rest}`).

### Implementation

- [ ] T012 [US3] Create `crates/finder/src/setup.rs` with `Kind`, `StepId`, `Record`,
  `Times`, `Redo`, `Step`, `Kept`, `Counts`, `Reset`, `SetupView`, `checklist` and `routes`
  (`GET /api/setup` and `PUT /api/setup/kind`, over its core `set_kind` and its body
  `KindEdit`, plan.md § Route cores), `steps` empty for either kind; add `pub mod
  setup;` to `crates/finder/src/lib.rs` after `pub mod session;`, and in
  `crates/finder/src/api.rs` merge `crate::setup::routes()` after the overrides' routes
  (FR-006, FR-007).
- [ ] T013 [US3] In `crates/finder/src/session.rs`, add `Values::setup`, `StoredSession`'s
  optional `setup` key written only while a kind is set, `SessionView::session_kind`,
  `Session::setup_record` and `update_setup`, and the site's time in `Session::edit`
  (FR-006, FR-024).
- [ ] T014 [US3] Run the `lint` and `test` gates with every existing test unchanged and
  green, `crates/finder/tests/cli/session.rs` and
  `crates/finder/tests/console/session/edits.rs` among them, then commit the green story
  (FR-006, FR-007, FR-024; US3-S1).

## Phase 4: User Story 4 - The checklist lists the kind's steps (Priority: P1)

### Tests first

- [ ] T015 [US4] Create `crates/finder/tests/console/setup_steps.rs` with one test each for
  US4-S1 to US4-S5 (US4-S1 to US4-S3 on `crate::setup_kind::sim_console`, US4-S4 on
  `crate::finder_focus_hold::rig(folder, false)` and US4-S5 on
  `crate::finder_focus_hold::rig(folder, true)`) under `#[tokio::test(start_paused = true)]`; add `mod setup_steps;` to
  `crates/finder/tests/console/main.rs`. On US3, the checklist lists no steps.

### Implementation

- [ ] T016 [US4] In `crates/finder/src/setup.rs`, list the steps in decision 1's order with
  the words of plan.md § The steps' words and rules: `equipment` read from 071's rows
  (`crate::status::read(state, Viewer::default())`, awaited first, and `StatusView::row`),
  with no copy of 053's field line and no read of the session's node, field or mount or the
  imaging view for it; `first_solve` judged; every other step not done with its
  `unavailable` words as its reason; and add `POST /api/setup/steps/{id}` over its core `act`
  with `equipment`'s two actions, `push_to_only` cleared once the `mount` row is `up`
  (FR-010 to FR-013, FR-015).
- [ ] T017 [US4] Run the `lint` and `test` gates with every existing test unchanged and
  green, `crates/finder/tests/cli/session.rs` among them, then commit the green story
  (FR-010 to FR-013, FR-015; US4-S1, US4-S2, US4-S3, US4-S4, US4-S5).

## Phase 5: User Story 5 - The steps tick from the live solves and the second sync (Priority: P1)

### Tests first

- [ ] T018 [US5] Create `crates/finder/tests/motion/setup_goto.rs` with the `motion` binary's
  sim console of spec.md § User Scenarios, `pub struct Console` (`pub` fields `app` and
  `state`), `pub async fn sim_console(folder: &Path) -> Console` with no kind put, and its
  `pub` methods `ok` (a route's body, asserting 200), `get` and `until` (the route read every
  100 ms until a check holds, within 300 s), which US14 and US15 call; one test each for
  US5-S1 and US5-S3, and `crates/finder/tests/console/setup_live.rs` with one test each for
  US5-S2 and US5-S4 (US5-S4 on `crate::finder_focus_hold::rig(folder, true)`); add `mod
  setup_goto;` to `crates/finder/tests/motion/main.rs` and `mod setup_live;` to
  `crates/finder/tests/console/main.rs`. On US4, `finder_focus` and `improve_goto` stay not
  done, and `first_solve`'s reason is its `unavailable` words.

### Implementation

- [ ] T019 [US5] In `crates/finder/src/session.rs`, keep `solving_since` and
  `failing_since` in `receive_live_frame`, with `Session::live_runs` (FR-014, FR-025).
- [ ] T020 [US5] In `crates/finder/src/api.rs`, make the page's `second_sync` handler call
  the core `start_second_sync(state, by)` (plan.md § Route cores), and add `AppState`'s
  second sync watch, spawned there after the start (FR-018).
- [ ] T021 [US5] In `crates/finder/src/setup.rs`, judge `finder_focus` and `improve_goto`
  and `first_solve`'s failing reason (its guard 071's `finder_camera` row not `down`) as
  plan.md § The steps' words and rules gives them,
  recording what the checklist reads from run-only views (FR-014, FR-018, FR-025).
- [ ] T022 [US5] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-014, FR-018, FR-025; US5-S1, US5-S2, US5-S3,
  US5-S4).

## Phase 6: User Story 6 - The line-up, the imaging focus and the darks tick from tonight's evidence (Priority: P1)

### Tests first

- [ ] T023 [US6] Create `crates/finder/tests/console/setup_evidence.rs` with one test each
  for US6-S1, US6-S2, US6-S3, US6-S4 and US6-S5 (US6-S2 on a rig built as 054's
  `crates/finder/tests/console/imaging_run_focus_restore.rs` builds its own); add `mod
  setup_evidence;` to `crates/finder/tests/console/main.rs`. On US5, `imaging_focus`,
  `line_up` and `darks_flats` stay not done with their `unavailable` words.

### Implementation

- [ ] T024 [US6] In `crates/finder/src/session.rs`, record the aim point's time on a tap,
  a first measured aim point and a centring's aim point, keep it through a refinement, and
  clear it with the aim point (FR-017, FR-024).
- [ ] T025 [US6] In `crates/finder/src/imaging/mod.rs`, add `ChecklistReads` with
  `focus_left` and `focus_passed`, and `Imaging::checklist_reads` (FR-016).
- [ ] T026 [US6] In `crates/finder/src/setup.rs`, judge `imaging_focus`, `line_up` and
  `darks_flats` as plan.md § The steps' words and rules gives them (FR-016, FR-017,
  FR-019).
- [ ] T027 [US6] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-016, FR-017, FR-019; US6-S1, US6-S2, US6-S3,
  US6-S4, US6-S5).

## Phase 7: User Story 7 - Skip, keep or redo a step (Priority: P1)

### Tests first

- [ ] T028 [US7] Create `crates/finder/tests/console/setup_kept.rs` with one test each for
  US7-S1, US7-S2 and US7-S3; add `mod setup_kept;` to `crates/finder/tests/console/main.rs`.
  US7-S3's console starts three days before `live::START` from a builder of `setup_kept.rs`'s
  own (plan.md § US7 and US8). Assert nothing about `POST /api/setup/reset` `{"what":
  "aim_point"}`. Make owner approval 7's edit of `crates/finder/tests/console/setup_steps.rs:367`.
  On US6, `skip` answers 400 `unknown action "skip" for line_up`, `redo` 400 likewise, `POST
  /api/setup/reset` answers 405 with an empty body, and no aim reading re-opens `line_up`.

### Implementation

- [ ] T029 [US7] In `crates/finder/src/imaging/mod.rs`, add `ChecklistReads::aim_readings`
  (FR-022).
- [ ] T030 [US7] In `crates/finder/src/setup.rs`, add `skip`, `unskip`, `keep` and `redo`,
  kept results (a redone site: `missing` `site`, "Set the site again on Start", until set
  tonight), and evidence against them recorded as a redo with its reason (FR-020 to
  FR-022); add `POST /api/setup/reset` to `setup::routes()` over its core `reset` and its body
  `ResetAsk`, with `{"what":"setup"}` alone (FR-023's first half) and every other `what` 400
  `unknown reset "<what>"`. A read never prunes or rewrites `skips` or `redos`.
- [ ] T031 [US7] Run the `lint` and `test` gates with every existing test unchanged but owner
  approval 7's edit and green, then commit the green story (FR-020 to FR-022; US7-S1, US7-S2,
  US7-S3).

## Phase 8: User Story 8 - Switch kind losing nothing, and reset by name (Priority: P1)

### Tests first

- [ ] T032 [US8] Create `crates/finder/tests/console/setup_switch.rs` with one test each for
  US8-S1, US8-S2, US8-S3 and US8-S4; add `mod setup_switch;` to
  `crates/finder/tests/console/main.rs`. On US7, the switch answers 200 while the stack
  runs, `POST /api/setup/reset` `{"what":"aim_point"}` answers 400 `unknown reset
  "aim_point"`, and the README has no `## Setup checklist`. US8-S2's test may already pass on
  US7: FR-009's notes and checks were built with US6 (plan.md § US7 and US8).

### Implementation

- [ ] T033 [US8] In `crates/finder/src/setup.rs`, add the switch's 409 and `stop` in
  `set_kind`, and `aim_point` to US7's `reset` (FR-008, FR-009, FR-023). A switch writes only
  `kind`, `kind_set_at` and `switched_from`.
- [ ] T034 [US8] In `crates/finder/src/session.rs`, add `Session::forget_centred`; in
  `crates/finder/src/imaging/relation.rs`, add `Relation::forget_readings`; in
  `crates/finder/src/imaging/mod.rs`, add `Imaging::forget_aim_readings`, which calls it
  (FR-023).
- [ ] T035 [US8] In `crates/finder/README.md`, add `## Setup checklist` after `## Planets`
  with FR-026's six sentences (FR-026).
- [ ] T036 [US8] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-008, FR-009, FR-023, FR-026; US8-S1, US8-S2,
  US8-S3, US8-S4).

## Phase 9: User Story 9 - An MCP client reads the setup checklist and its next step (Priority: P2)

### Tests first

- [ ] T037 [US9] Create `crates/finder/tests/mcp/setup_tools.rs` with the MCP sim console of
  plan.md § US9 (`pub struct Console`, `pub async fn console` and its `pub` methods), which
  later stories call, and one test each for US9-S1, US9-S2 and US9-S3 under
  `#[tokio::test(start_paused = true)]`; add `mod setup_tools;` to
  `crates/finder/tests/mcp/main.rs`. On US8, `setup_status` is not listed and each of the
  three tools errs -32602 "tool not found".

### Implementation

- [ ] T038 [US9] In `crates/finder/src/setup.rs`, add `procedure`; in
  `crates/finder/src/mcp/tools.rs`, add `host` and the three read-only tools after
  `get_imaging_run`, with plan.md § US9's descriptions (FR-027, FR-028).
- [ ] T039 [US9] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-027, FR-028; US9-S1, US9-S2, US9-S3).

## Phase 10: User Story 10 - An MCP client walks the setup checklist (Priority: P2)

### Tests first

- [ ] T040 [US10] Create `crates/finder/tests/mcp/setup_actions.rs` with one test each for
  US10-S1, US10-S2, US10-S3 and US10-S4 on `crate::setup_tools::console`; add `mod
  setup_actions;` to `crates/finder/tests/mcp/main.rs`. Compare each tool's answer by its
  `structuredContent` and its first content block, never by the number of content blocks:
  US11 adds a second block to `start_second_sync`'s success (FR-029). On US9, each of the
  seven tools errs -32602 "tool not found", and the README has no "The setup checklist has
  ten tools:".

### Implementation

- [ ] T041 [US10] In `crates/finder/src/api.rs`, make `set_aim`'s core `pub(crate) fn
  aim_tap` and `AimTap` `pub(crate)`; in `crates/finder/src/mcp/tools.rs`, add the seven
  tools after US9's three, each calling its route's core (plan.md § Route cores), with
  plan.md § US10's descriptions (FR-045).
- [ ] T042 [US10] In `crates/finder/README.md`, add the paragraph "The setup checklist has
  ten tools:" after the planets' paragraph and just before `### MCP under WSL2`; in
  `README.md`, `docs/architecture.md`, `docs/guide/quick-start.md` and
  `docs/guide/console.md`, count the MCP tools ten more than each does at your base, with
  the `Setup checklist (10)` group, as plan.md § US10 gives them (FR-034).
- [ ] T043 [US10] Run the `lint` and `test` gates with every existing test unchanged and
  green, `crates/finder/tests/mcp/imaging_align.rs` among them, then commit the green
  story (FR-034, FR-045; US10-S1, US10-S2, US10-S3, US10-S4).

## Phase 11: User Story 11 - Watch links, the server's instructions and what the page shows of MCP (Priority: P2)

### Tests first

- [ ] T044 [US11] Create `crates/finder/tests/mcp/watch_links.rs` (US11-S1, US11-S2, and the
  `pub` helpers of plan.md § US11) and `crates/finder/tests/mcp/activity.rs` (US11-S3), both
  on `crate::setup_tools::console`, adding their `mod` lines to
  `crates/finder/tests/mcp/main.rs`. On US10, no start has a second block, `initialize` has
  no `instructions`, and `GET /api/activity` answers 404.

### Implementation

- [ ] T045 [US11] Create `crates/finder/src/activity.rs` with the log and `GET
  /api/activity`; add `pub mod activity;` to `crates/finder/src/lib.rs` and `AppState`'s
  `activity` with its route in `crates/finder/src/api.rs` (FR-033).
- [ ] T046 [US11] In `crates/finder/src/mcp/tools.rs`, add the `call_tool` hook with the
  watch links and the activity's recording, and the instructions (FR-029, FR-030, FR-033).
- [ ] T047 [US11] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-029, FR-030, FR-033; US11-S1, US11-S2, US11-S3).

## Phase 12: User Story 12 - Warnings before a start (Priority: P2)

### Tests first

- [ ] T048 [US12] Create `crates/finder/tests/mcp/advisory.rs` (US12-S1, US12-S2 and US12-S3,
  on `crate::setup_tools::console` and US11's helpers), adding its `mod` line to
  `crates/finder/tests/mcp/main.rs`; make owner approval 5's edit in
  `crates/finder/tests/mcp/imaging_run.rs`. On US11, `{}` starts the run with no `started`
  false, `{"anyway":true}` errs "unknown field `anyway`, expected one of `subs`,
  `duration_s`, `keep_subs`", and approval 5's edited test fails on the old description.

### Implementation

- [ ] T049 [US12] In `crates/finder/src/api.rs`, split `motion_refusal` out of
  `start_motion`; in `crates/finder/src/mcp/tools.rs`, add `anyway`, `GotoArguments`, the
  warnings after the hard guards and FR-031's sentence in `start_imaging_run`'s description
  (FR-031, FR-032).
- [ ] T050 [US12] Run the `lint` and `test` gates with every existing test unchanged and
  green but owner approval 5's, then commit the green story (FR-031, FR-032; US12-S1,
  US12-S2, US12-S3).

## Phase 13: User Story 13 - The pairing prompt keeps the page (Priority: P2)

### Tests first

- [ ] T051 [US13] Create `crates/finder/tests/console/pairing_retry.rs` (US13-S1 and US13-S2,
  on `crate::support::pairing`), adding `mod pairing_retry;` to
  `crates/finder/tests/console/main.rs`. On its base, which needs no story of this spec
  (decision 8), the prompt for `/imaging?view=run` has no `next` field.

### Implementation

- [ ] T052 [US13] In `crates/finder/src/pairing.rs`, add `console_path`, the prompts' `next`
  field, the one meta refresh for a request with no token, and `POST /pair`'s `Location` and
  re-prompts from `next` (FR-044).
- [ ] T053 [US13] Run the `lint` and `test` gates with every existing test unchanged and
  green, `crates/finder/tests/console/pairing_prompt.rs` among them, then commit the green
  story (FR-044; US13-S1, US13-S2).

## Phase 14: User Story 14 - The simulator gives the observer's hands to HTTP (Priority: P2)

### Tests first

- [ ] T054 [US14] Create `crates/finder/tests/motion/sim_hands.rs` (US14-S1 to US14-S4, on
  `crate::setup_goto::sim_console`), adding `mod sim_hands;` to
  `crates/finder/tests/motion/main.rs`. On its base, US5 or later (decision 8), the routes
  answer 404.

### Implementation

- [ ] T055 [US14] In `crates/simulator/src/optics.rs`, add `Simulator::turn_ring_screws`; in
  `crates/finder/src/api.rs`, add FR-035's routes under `--simulate`, each `POST` over its
  core `set_finder_focus`, `turn_screws` or `set_light` (plan.md § US14) (FR-035 to FR-037,
  FR-042).
- [ ] T056 [US14] In `crates/finder/README.md`, add `### The observer's hands` at the end of
  `## Simulated night and live stream`, describing FR-035 to FR-037 (FR-042).
- [ ] T057 [US14] Run the `lint` and `test` gates with every existing test unchanged and
  green, `crates/finder/tests/motion/simulate.rs` among them, then commit the green story
  (FR-035, FR-036, FR-037, FR-042; US14-S1, US14-S2, US14-S3, US14-S4).

## Phase 15: User Story 15 - A power cycle the console sees, and a simulator with no imaging camera or at night (Priority: P2)

### Tests first

- [ ] T058 [US15] Create `crates/finder/tests/motion/sim_power_cycle.rs` (US15-S1 and
  US15-S3, on `crate::setup_goto::sim_console`) and `crates/finder/tests/cli/sim_flags.rs`
  (US15-S2, starting `finder` as a process from the repository root as plan.md § US15 says),
  adding `mod sim_power_cycle;` to `crates/finder/tests/motion/main.rs` and `mod sim_flags;`
  to `crates/finder/tests/cli/main.rs`. On US14, `POST /api/sim/mount/power-cycle` answers
  404 under the sim console and the flags are refused.

### Implementation

- [ ] T059 [US15] In `crates/simulator/src/mount.rs`, add `SimMount::power_cycle_reported`
  and its reset count; in `crates/simulator/src/node.rs`, `SimNode::without_imaging`
  (FR-038, FR-040).
- [ ] T060 [US15] In `crates/finder/src/api.rs`, add `POST /api/sim/mount/power-cycle` over
  its core `power_cycle`, the counts read back through the scope link, and
  `AppState::with_visual_simulation`; in `crates/finder/src/simulate.rs`, start the node
  without an imaging camera and add `night_start`; in `crates/finder/src/main.rs`, add
  `--sim-visual` and `--sim-night`; in `crates/finder/src/setup.rs`, FR-043's reason; in
  `crates/finder/README.md`, the power cycle and the two flags in `### The observer's
  hands` (FR-038, FR-040, FR-041, FR-043).
- [ ] T061 [US15] Run the `lint` and `test` gates with every existing test unchanged and
  green, `crates/finder/tests/cli/simulate.rs` among them, then commit the green story
  (FR-038, FR-040, FR-041, FR-043; US15-S1, US15-S2, US15-S3).

## Phase 16: User Story 16 - The simulator's hands as MCP tools (Priority: P2)

### Tests first

- [ ] T062 [US16] Create `crates/finder/tests/mcp/sim_tools.rs` (US16-S1 and US16-S2, on
  `crate::setup_tools::console`), adding `mod sim_tools;` to `crates/finder/tests/mcp/main.rs`.
  On US15, no `sim_` tool is listed.

### Implementation

- [ ] T063 [US16] In `crates/finder/src/api.rs`, add the cores `push_telescope` and
  `set_imaging_focus` of today's two sim routes; in `crates/finder/src/mcp/tools.rs`, add the
  sim-only tools in their own router, listed only under `--simulate`, with plan.md § US16's
  descriptions; in `crates/finder/README.md`, name them in `### The observer's hands`
  (FR-039).
- [ ] T064 [US16] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-039; US16-S1, US16-S2).
