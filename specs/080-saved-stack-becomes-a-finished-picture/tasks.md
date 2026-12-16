---
description: "Task list for 080-saved-stack-becomes-a-finished-picture: A Run's Saved Stack Becomes a Finished Picture"
---

# Tasks: A Run's Saved Stack Becomes a Finished Picture

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met at 0a57d1cd;
- the owner's answers to N4 to N8 in spec.md (N1 to N3 are answered): not met;
- run 2 (the spec's own script run on Siril 1.4.5 before the flip), and this trio folded to what
  it showed: met on 2026-12-15 (what it did not run: plan.md § Prerequisites, item 2);
- one cynical review of this trio, folded: met on 2026-12-15 (no blocker, 5 majors, 25 minors);
- the owner's answer on owner approval 8's margin (US1 and US12 past the design's): not met;
- the adopt-first note with its refuter: not met;
- **an operator-staged folder is needed**: the captures in `fixtures/finished-picture/siril/`
  (owner approval 2), recorded from run 2, scrubbed, with their README and index: recorded and
  checked, eleven cases, and copied into that folder on this spec's branch. They are on `main`
  before any story is dispatched and are in no story's diff: not met until they land.

**Rules for every story:**
- Edit no existing test. Never edit a golden, a fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml`, `.specify/` or the root manifest. Write nothing under `fixtures/`,
  `crates/finder` or any other landed crate. If any existing test fails, stop and escalate with
  its exact output.
- Write only the files your story's tasks name; they are its `writes` in plan.md § Refinement
  Record. A story that needs another file escalates. After US1 nobody edits a file US1 filled
  (plan.md § Plan traps 2): a type or helper you lack goes in your own file. A Cargo manifest and
  the lock file change only in US1 and US3, by owner approval 5's lines; `proto/` never.
- Fill your stubs; keep every public name plan.md § What crosses a story boundary gives your
  files, with its signature as written there. A story built beside yours is built against it.
- Copy the words of spec.md's scenarios and FRs exactly: every refusal, error word, warning,
  check name and constant. Use the glossary's words and the words of plan.md § Plan traps 17.
- Every new public item has its doc comment (`cargo doc` with warnings denied), but the fields of
  `cli.rs`'s structs, which carry none (clap would print it as help). No comment holds a code
  block that would run as a doc test.
- No test runs Siril or any program but the built picture program and a stub the test wrote. No
  test downloads anything, needs a network, reads a file outside the repository or writes outside
  its scratch folders. A test's time limit is one the test sets, with a stub that sleeps a hundred
  times longer.
- Time reaches a verb only through its `Env`; no code reads the system clock but the binary's
  entry point. No async runtime, no time crate, no signal handler.
- Nothing under an imaging folder is ever written, renamed or removed.
- Run no tool the gates don't run. No committed text names a host, network, place, observer,
  home path, CPU count or machine timing.

## Phase 1: User Story 1 - The picture program has its verbs, its plain types and its test helpers (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finished-picture/tests/picture/main.rs` (FR-002) and
  `crates/finished-picture/tests/picture/support.rs` with the constants and helpers plan.md §
  What crosses a story boundary signs (FR-011, FR-012). Fill
  `crates/finished-picture/tests/picture/types.rs` with one test for each of US1-S1, US1-S2,
  US1-S3, US1-S4, US1-S5, US1-S6 and US1-S7. Keep each test to its scenario: no helper the
  scenarios do not need. Before T003 they fail: the crate does not exist.
- [ ] T002 [US1] Create the test module stubs, each one `//!` line naming the story that fills it:
  `crates/finished-picture/tests/picture/engine_call.rs`,
  `crates/finished-picture/tests/picture/checks.rs`,
  `crates/finished-picture/tests/picture/paint.rs`,
  `crates/finished-picture/tests/picture/cover.rs`,
  `crates/finished-picture/tests/picture/engine_lines.rs`,
  `crates/finished-picture/tests/picture/recipe.rs`,
  `crates/finished-picture/tests/picture/simulated.rs`,
  `crates/finished-picture/tests/picture/adapter.rs`,
  `crates/finished-picture/tests/picture/record.rs`,
  `crates/finished-picture/tests/picture/make.rs`,
  `crates/finished-picture/tests/picture/new.rs`,
  `crates/finished-picture/tests/picture/choose.rs`,
  `crates/finished-picture/tests/picture/saved.rs`,
  `crates/finished-picture/tests/picture/check.rs`,
  `crates/finished-picture/tests/picture/hold.rs` and
  `crates/finished-picture/tests/picture/words.rs` (filled by US2, then US13).

### Implementation

- [ ] T003 [US1] Create `crates/finished-picture/Cargo.toml` (FR-001). Update `Cargo.lock` once
  with `cargo check -p finished-picture --offline`, run without `--locked`; check that its only
  change is the new `finished-picture` package block listing `clap`, `serde`, `serde_json` and
  `tempfile`; from then on run every gate command with `--locked`.
- [ ] T004 [US1] Create `crates/finished-picture/src/types.rs` word for word from plan.md, with
  `Size`, `Area`, `Placed`, `FallOff`, `TonePicks`, `Asked`, `Figure`, `Printed`, `Measures`,
  `Kind`, `Verdict`, `Checked`, `EngineId`, `Saved`, `StackRecord` and `is_label` (FR-003,
  FR-004). Every later story reads these types; none edits this file.
- [ ] T005 [US1] Create `crates/finished-picture/src/cli.rs` (FR-005 to FR-007),
  `crates/finished-picture/src/verbs/mod.rs` (FR-008), `crates/finished-picture/src/main.rs`
  (FR-009) and `crates/finished-picture/src/lib.rs` (FR-002). The fields of `Cli`, `Verb` and
  the argument structs carry no doc comment (clap would show it as help); each struct and each
  verb has one line.
- [ ] T006 [US1] Create the verb stubs, each answering
  `Outcome::refused("this verb is not built yet")` after `let _ = (args, env);` (FR-010):
  `crates/finished-picture/src/verbs/check.rs`, `crates/finished-picture/src/verbs/make.rs`,
  `crates/finished-picture/src/verbs/finish.rs`, `crates/finished-picture/src/verbs/look.rs`
  and `crates/finished-picture/src/verbs/accept.rs`.
- [ ] T007 [US1] Create the module stubs, each one `//!` line naming what it will hold and the
  story that fills it (FR-002): `crates/finished-picture/src/engine.rs`,
  `crates/finished-picture/src/siril/mod.rs` (with its three `pub mod` lines),
  `crates/finished-picture/src/siril/run.rs`, `crates/finished-picture/src/siril/read.rs`,
  `crates/finished-picture/src/siril/recipe.rs`, `crates/finished-picture/src/simulated.rs`,
  `crates/finished-picture/src/checks.rs`, `crates/finished-picture/src/cover.rs`,
  `crates/finished-picture/src/saved.rs`, `crates/finished-picture/src/record.rs`,
  `crates/finished-picture/src/kept.rs`, `crates/finished-picture/src/hold.rs`,
  `crates/finished-picture/src/deliver.rs`, `crates/finished-picture/src/new.rs` and
  `crates/finished-picture/src/choose.rs`.

## Phase 2: User Story 2 - The picture engine port runs one call and tells success from failure (Priority: P1)

### Tests first

- [ ] T010 [US2] Fill `crates/finished-picture/tests/picture/engine_call.rs` with `Stub` and
  `stub_engine` (FR-029, plan.md § One engine call), then one test for each of US2-S1, US2-S2,
  US2-S3, US2-S4, US2-S5, US2-S6, US2-S7, US2-S8, US2-S9, US2-S10 and US2-S11, reading the
  captures through `support::capture`; and fill `crates/finished-picture/tests/picture/words.rs`
  with one test for US2-S12, which reads the README with every run of white space as one
  space. Before T011 and T012 they fail: the port, `Work` and the
  error words do not exist.

### Implementation

- [ ] T011 [US2] In `crates/finished-picture/src/engine.rs`, the picture engine port: the trait
  `PictureEngine`, `EngineCheck`, `FinishAsk` with `work_dir` and `failed_dir`, `Finished`,
  `Transcript`, `ErrorWord` and `EngineError` (FR-016 to FR-018).
- [ ] T012 [US2] In `crates/finished-picture/src/siril/run.rs`, the constants, `Work` with `new`,
  `path`, `run`, `keep` and its drop, and `Ran` (FR-019 to FR-028), by plan.md § The engine
  rules, rules 1 to 9.
- [ ] T013 [US2] Write `crates/finished-picture/README.md` (FR-030): what the picture program is,
  its five verbs with one line each, and the engine and licence paragraph of US2-S12.

## Phase 3: User Story 3 - Every saved picture is checked by code (Priority: P1)

### Tests first

- [ ] T020 [US3] Fill `crates/finished-picture/tests/picture/paint.rs` with the test painter,
  `painted` and `save` (FR-045), and `crates/finished-picture/tests/picture/checks.rs` with one
  test for each of US3-S1, US3-S2, US3-S3, US3-S4, US3-S5, US3-S6, US3-S7, US3-S8, US3-S9,
  US3-S10, US3-S11, US3-S12, US3-S13, US3-S14 and US3-S15. Each paints its pictures with
  `crate::paint::save` in `crate::support::scratch()` and calls
  `finished_picture::checks::check`, `decode`, `encode`, `small_size` or `is_small_of`; each
  expected number is the scenario's literal. Before T022 and T023 they fail: the stub declares
  none of these.

### Implementation

- [ ] T021 [US3] In `crates/finished-picture/Cargo.toml`, add under `[dependencies]`, after
  `clap`, this one line:
  `image = { version = "0.25.1", default-features = false, features = ["jpeg"] }`.
  Update `Cargo.lock` once with `cargo check -p finished-picture --offline` (no `--locked`),
  check that its only change is `"image",` in the `finished-picture` package's list, then run
  the gates with `--locked` (FR-044).
- [ ] T022 [US3] In `crates/finished-picture/src/checks.rs`, write `Rgb`, `decode`, `encode`,
  `small_size`, `is_small_of` and every constant of FR-043, each with its doc comment (FR-031,
  FR-032, FR-043).
- [ ] T023 [US3] In `crates/finished-picture/src/checks.rs`, write `CheckInput` and `check`:
  the decodes, the tiles, the seventeen verdicts in FR-033's order with their kinds, values,
  limits and words, and `passed` (FR-033 to FR-042), as plan.md § The checks describes.

## Phase 4: User Story 4 - The box comes from where each sub lay (Priority: P1)

### Tests first

- [ ] T030 [US4] Fill `crates/finished-picture/tests/picture/cover.rs` with one test for each of
  US4-S1, US4-S2, US4-S3, US4-S4, US4-S5, US4-S6, US4-S7, US4-S8 and US4-S9, calling
  `finished_picture::cover::measured_area` and `finished_picture::cover::check_cut` with
  `finished_picture::types::Size`, `Area` and `Placed` values written in the test, and comparing
  each answer exactly with the scenario's. Before T031 they fail: the module holds only its
  comment.

### Implementation

- [ ] T031 [US4] In `crates/finished-picture/src/cover.rs`, add the constants and `CoverRefusal`
  with its words (FR-046), the cover map and the block search (FR-047 to FR-050), and
  `measured_area` with its refusal (FR-051, FR-052), which `make` calls for every stack.
- [ ] T032 [US4] In `crates/finished-picture/src/cover.rs`, add `check_cut` with its three bounds
  in order (FR-053), which `finish` calls for a picked box; both functions pure (FR-054).

## Phase 5: User Story 5 - The engine's printed lines are read (Priority: P1)

### Tests first

- [ ] T040 [US5] Fill `crates/finished-picture/tests/picture/engine_lines.rs` with one test for
  each of US5-S1, US5-S2, US5-S3, US5-S4, US5-S5, US5-S6, US5-S7, US5-S8, US5-S9 and US5-S10,
  named `s1_short_captures`, `s2_failed_captures`, `s3_finish_lines`, `s4_finish_figures`,
  `s5_small_captures`, `s6_noise_gives_no_block`, `s7_missing_figures`, `s8_torn_layer_line`,
  `s9_whole_lines_only` and `s10_captures_are_clean`. Read each case's printed output with
  `crate::support::capture` and the captures' index with `crate::support::captures`; write the
  outputs of US5-S6 to US5-S9 as string literals exactly as spec.md gives them; for US5-S10 walk
  the committed captures' folder as plan.md § The printed lines says (FR-069). Before T041 they
  fail: `finished_picture::siril::read::read` and `Block` do not exist yet.

### Implementation

- [ ] T041 [US5] In `crates/finished-picture/src/siril/read.rs`, replace the one-line stub with
  `Block` and `pub fn read(output: &str) -> Vec<Block>` as plan.md § What crosses a story boundary
  and § The printed lines give them (FR-061 to FR-068): whole `log: ` lines only, the label rule,
  the two forms read from the right, the two end lines held as private text. Give every public
  item a doc comment. Use nothing from `finished_picture::engine` or `finished_picture::siril::run`.

## Phase 6: User Story 6 - The finish recipe is written as one engine script (Priority: P1)

### Tests first

- [ ] T050 [US6] Fill `crates/finished-picture/tests/picture/recipe.rs` with one test for each of
  US6-S1, US6-S2, US6-S3, US6-S4, US6-S5, US6-S6, US6-S7, US6-S8, US6-S9, US6-S10, US6-S11,
  US6-S12, US6-S13 and US6-S14, named `s1_rule_full_size`, `s2_rule_small`, `s3_every_pick_small`,
  `s4_fall_off_none`, `s5_box`, `s6_strength`, `s7_sky`, `s8_colour`, `s9_resample_lines`,
  `s10_names_and_check_script`, `s11_measures_of_a_real_finish`, `s12_measures_at_the_edges`,
  `s13_unreadable_figures` and `s14_every_combination`. Read the goldens (the scripts of the
  captures `finish-ok`, `finish-small-ok`, `finish-small-picked` and `check-ok`) with
  `crate::support::capture` and the figures with `crate::support::captures`; build every other
  expected text from the capture `finish-ok`'s script with a test helper `edited`, as plan.md §
  Recipe `r1` as text says. Before T051 they fail: `finished_picture::siril::recipe::script`,
  `figure_names`, `check_script` and `measures` do not exist yet.

### Implementation

- [ ] T051 [US6] In `crates/finished-picture/src/siril/recipe.rs`, replace the one-line stub with
  `ID`, `FIRST_LINE`, `script`, `figure_names`, `check_script`, `Unreadable` and `measures` as
  plan.md § What crosses a story boundary and § Recipe `r1` as text give them (FR-076 to FR-088):
  the rule's lines copied from the capture `finish-ok`'s script, a branch for each pick, the
  two-decimal formatter, the measures and the words of `Unreadable`. Give every public item a doc
  comment. Use nothing but `finished_picture::types` and the standard library.

## Phase 7: User Story 7 - A simulated picture engine finishes with no program (Priority: P1)

### Tests first

- [ ] T060 [US7] Fill `crates/finished-picture/tests/picture/simulated.rs` with one test for
  each of US7-S1, US7-S2, US7-S3, US7-S4, US7-S5, US7-S6, US7-S7 and US7-S8. Each builds its
  `finished_picture::engine::FinishAsk` by hand in `crate::support::scratch()`, reads pictures
  with `finished_picture::checks::decode` and judges them with `finished_picture::checks::check`;
  each expected number is the scenario's literal. Before T061 they fail: the stub declares no
  `Simulated`.

### Implementation

- [ ] T061 [US7] In `crates/finished-picture/src/simulated.rs`, write `Simulated`,
  `Simulated::new` and `LOOKS`, and implement `finished_picture::engine::PictureEngine` for
  `Simulated`: `name`, a `check` that touches nothing, and a `finish` with the plain painter,
  the painted looks, the measure looks and the error looks, saving every picture with
  `finished_picture::checks::encode` (FR-091 to FR-099), as plan.md § The simulated engine
  describes.

## Phase 8: User Story 8 - The engine adapter finishes a picture (Priority: P1)

### Tests first

- [ ] T070 [US8] Fill `crates/finished-picture/tests/picture/adapter.rs` with one test for each of
  US8-S1, US8-S2, US8-S3, US8-S4, US8-S5, US8-S6, US8-S7, US8-S8, US8-S9, US8-S10, US8-S11 and
  US8-S12, through `crate::engine_call::stub_engine`, `support::capture` and
  `support::captures`. Before T071 they fail: `Siril`, `in_series` and `read_finish` do not
  exist.

### Implementation

- [ ] T071 [US8] In `crates/finished-picture/src/siril/mod.rs`, keeping its three `pub mod`
  lines: `Siril` with `new`, `with_limits` and its `PictureEngine` calls `check` and `finish`,
  `SERIES_MIN`, `in_series` and `read_finish` (FR-106 to FR-119), built on
  `finished_picture::siril::run::Work`, `finished_picture::siril::read::read`,
  `finished_picture::siril::recipe::script` and `finished_picture::checks::decode`, by plan.md
  § The engine rules, rules 10 to 16.

## Phase 9: User Story 9 - A picture has its records and its one line (Priority: P1)

### Tests first

- [ ] T080 [US9] Fill `crates/finished-picture/tests/picture/record.rs` with one test for each of
  US9-S1, US9-S2, US9-S3, US9-S4, US9-S5, US9-S6, US9-S7, US9-S8, US9-S9, US9-S10, US9-S11 and
  US9-S12, building every `finished_picture::types::Saved`, `EngineId`, `Checked` and `Asked` they
  need as literals, with `support::scratch`, `support::hash_tree` and `support::T`, and comparing
  JSON as parsed values. Before T081 and T084 they fail: the stubs of `finished_picture::record` and
  `finished_picture::deliver` declare nothing.

### Implementation

- [ ] T081 [US9] In `crates/finished-picture/src/record.rs`, add the three format constants,
  `SourceKind`, `By`, `State`, `Source`, `Measured`, `FinishEntry`, `PictureRecord` and
  `RecipeRecord` exactly as plan.md § What crosses a story boundary gives them, `utc` copied from
  the console's routine (plan.md § The records and the line), `source`, `new_picture`,
  `picture_dir` and `finish_dir` (FR-121 to FR-125).
- [ ] T082 [US9] In `crates/finished-picture/src/record.rs`, add `write_picture` (the picture's
  record written under the name with `.part` added, then renamed), `read_picture`,
  `write_finish` (the recipe record and the checks record, `share` on the five named checks),
  `read_recipe` and `read_checks` (FR-126 to FR-129).
- [ ] T083 [US9] In `crates/finished-picture/src/record.rs`, add `line` with its ten pieces and
  their number forms (FR-130 to FR-132). Every public item has a doc comment.
- [ ] T084 [US9] In `crates/finished-picture/src/deliver.rs`, add `accept` and
  `deliver_not_accepted` as plan.md § What crosses a story boundary gives them, on the record and
  `line` of `finished_picture::record`: each file written under its name with `.part` added and
  renamed into place, the delivery folder made when missing, the not-accepted file removed by a
  later accept (FR-133, FR-134).

## Phase 10: User Story 10 - A run's saved stack becomes a finished picture (Priority: P1)

### Tests first

- [ ] T090 [US10] Fill `crates/finished-picture/tests/picture/make.rs` with one test for each of
  US10-S1, US10-S2, US10-S3, US10-S4, US10-S5, US10-S6, US10-S7, US10-S8, US10-S9, US10-S10 and
  US10-S11. US10-S1 to US10-S8 run the built program with `support::run` and `--simulate`, on runs
  written with `support::write_run`, `support::write_stack` and `support::write_stack_record`;
  US10-S4 and US10-S5 may each be a table of (arguments, words). US10-S6 starts its stub program
  with `crate::engine_call::stub_engine` and the capture `needs-newer` read with `support::capture`,
  and writes the kept engine's file itself, as the scenario gives it. US10-S9 and US10-S10 call
  `finished_picture::verbs::make::finish_once` in the test with
  `finished_picture::simulated::Simulated` and `support::T`; US10-S11 holds
  `finished_picture::hold::take` in the test while the built program runs. Before T092 they fail:
  the stub of the `make` verb answers its stand-in.

### Implementation

- [ ] T092 [US10] In `crates/finished-picture/src/verbs/make.rs`, add `FinishOrder` and
  `finish_once` (FR-145 to FR-147) and `MakeOrder` and `make_one` (FR-141 to FR-144), with the
  signatures plan.md § What crosses a story boundary gives, calling
  `finished_picture::checks::check`, `finished_picture::cover::measured_area`, the readers and
  writers of `finished_picture::record`, and `finished_picture::deliver::accept` and
  `deliver_not_accepted` for the delivery (FR-150).
- [ ] T093 [US10] In `crates/finished-picture/src/verbs/make.rs`, fill `run`: the refusals before
  the hold (FR-136, FR-137), `finished_picture::kept::engine_for`, `finished_picture::hold::take`
  and the leftovers, the engine's check once (FR-138), and `--run` (FR-139, FR-140, FR-150) with
  `finished_picture::saved::read_record` and `finished_picture::saved::read_run`; `--new` and
  `--stack` keep the stand-in, the one arm US11 replaces. Every public item has a doc comment.

## Phase 11: User Story 11 - One command makes the newest night's pictures (Priority: P2)

### Tests first

- [ ] T100 [US11] Fill `crates/finished-picture/tests/picture/new.rs` with one test for each of
  US11-S1, US11-S2, US11-S3, US11-S4, US11-S5, US11-S6, US11-S7, US11-S8, US11-S9, US11-S10,
  US11-S11, US11-S12, US11-S13 and US11-S14. Each runs the built program through `support::run`
  on its own scratch folders, with its runs written by `support::write_run`,
  `support::write_stack` and `support::write_stack_record` from `support::RecordSpec`, and its
  hashes taken by `support::hash_tree` (skipping the one-writer file `writing` at the pictures
  folder's top). Before T101 and T102 they fail: `make --new`, `--all` and `make --stack` are not
  built.

### Implementation

- [ ] T101 [US11] Fill `crates/finished-picture/src/new.rs`: the constants `WORDS`, `NIGHT_GAP_S`,
  `MIN_SUBS` and `PLANETS` exactly as plan.md § What crosses a story boundary gives them, and the
  crate-visible `Folder`, `folders`, `newest_night`, `is_planet` and `early` of plan.md §
  `make --new` and `make --stack` (US11): the run folders in name order, the newest night, the
  planet rule and the word list's rows up to `planet` (FR-151 to FR-155, FR-159).
- [ ] T102 [US11] In `crates/finished-picture/src/verbs/make.rs`, add to `run` the refusals of
  FR-157 in their places among US10's, and route `--new` (with `--all`) through
  `finished_picture::new`, `finished_picture::saved::read_run` and `make_one` with the kind `run`,
  and `--stack` (with `--stack-record` and `--label`) through `finished_picture::saved::read_stack`
  and `make_one` with the kind `stack` or `file`. Change no signature or behaviour of
  `finish_once`, `make_one`, `FinishOrder` or `MakeOrder` (FR-156 to FR-158, FR-160).

## Phase 12: User Story 12 - Another finish can be tried inside bounds, looked at closely, and one accepted (Priority: P2)

### Tests first

- [ ] T110 [US12] Fill `crates/finished-picture/tests/picture/choose.rs` with one test for each of
  US12-S1, US12-S2, US12-S3, US12-S4, US12-S5, US12-S6, US12-S7, US12-S8, US12-S9, US12-S10,
  US12-S11, US12-S12, US12-S13, US12-S14, US12-S15, US12-S16, US12-S17 and US12-S18. Each makes its
  picture with the built program's `make --run ... --simulate` through `support::run`, on a run
  written by `support::write_run` (the 1,248 × 832 run of US12-S3 and US12-S13 from
  `support::RecordSpec` with that `size`), then runs `finish`, `look` and `accept` the same way.
  Write US12-S4, US12-S5, US12-S6, US12-S12 and US12-S15 each as one table of (arguments, words) run
  by one loop: US12 is the largest story after US1. US12-S1 and US12-S2 compare
  `finished_picture::siril::recipe::script` with `support::capture` and the captures' index from
  `support::captures`; US12-S13 decodes the parts with `finished_picture::checks::decode`. Before
  T111 to T114 they fail: the three verbs answer their stand-in.

### Implementation

- [ ] T111 [US12] Fill `crates/finished-picture/src/choose.rs`: `MAX_FINISHES`, `MAX_FAILED_CALLS`,
  `MAX_PARTS`, `PART_PX`, `PART_QUALITY`, `NOTE_MAX_CHARS`, `STRENGTH_MIN`, `STRENGTH_MAX`,
  `SKY_MIN_HUNDREDTHS`, `SKY_MAX_HUNDREDTHS` and `COLOUR_MAX_HUNDREDTHS` exactly as plan.md § What
  crosses a story boundary gives them, and the crate-visible `Opened`, `open`, `whole`,
  `hundredths`, `parse_box` and `part` of plan.md § `finish`, `look` and `accept` (US12)
  (FR-166, FR-168, FR-176).
- [ ] T112 [US12] Fill `run` in `crates/finished-picture/src/verbs/finish.rs`: the refusals in
  FR-167's order, the stack's header read once with `finished_picture::saved::read_stack`, the
  box's bounds with `finished_picture::cover::check_cut`, the engine (FR-171), then
  `finished_picture::verbs::make::finish_once` and the picture's record written with
  `finished_picture::record::write_picture` (FR-167 to FR-173, FR-177).
- [ ] T113 [US12] Fill `run` in `crates/finished-picture/src/verbs/look.rs`: its refusals, then
  each part cut from the decoded full-size picture of the finish and saved with
  `finished_picture::checks::encode` at `PART_QUALITY`, numbered on from the parts already there;
  no engine and no record written (FR-174, FR-177).
- [ ] T114 [US12] Fill `run` in `crates/finished-picture/src/verbs/accept.rs`: its refusals, then
  `finished_picture::deliver::accept` and `finished_picture::record::write_picture` (FR-175,
  FR-177).

## Phase 13: User Story 13 - The guide says how a night's stacks become finished pictures (Priority: P2)

### Tests first

- [ ] T120 [US13] Add to `crates/finished-picture/tests/picture/words.rs`, after US2's test and
  keeping it, one test for each of US13-S1, US13-S2, US13-S3, US13-S4, US13-S5, US13-S6, US13-S7,
  US13-S8 and US13-S9 (US13-S9 reads `GLOSSARY.md` line by line), each page read from the repository
  as plan.md § The guide and the docs (US13) says. US13-S3 builds its rows from the constants of
  `finished_picture::choose` (`MAX_FINISHES` and the rest) and from `finished_picture::new::WORDS`.
  Before T121 to T124 they fail: the guide, its rows, the docs' sentences and the glossary's entries
  do not exist.

### Implementation

- [ ] T121 [US13] Write `docs/guide/finished-picture.md`: the title, the thirteen headings, the
  code lines, the two tables and the pinned sentences of US13-S1 to US13-S6, and the rest of each
  section as FR-181 to FR-192 give it.
- [ ] T122 [US13] Append the closing paragraph of US13-S7 to `crates/finished-picture/README.md`,
  after US2's last paragraph; add the row of US13-S7 to `docs/README.md` § Manuals and the row of
  US13-S7 to `README.md` § Documentation, each directly after its row of First night at the
  telescope (FR-193).
- [ ] T123 [US13] Add the section of US13-S8 to `docs/architecture.md` after § An imaging run, and
  the bullet of US13-S8 to `docs/safety-and-security.md` § Data and the internet after the bullet
  of stacks staying on the console machine, changing no other line of either page (FR-194).
- [ ] T124 [US13] Add the nine entries of spec.md § Glossary additions to `GLOSSARY.md` after the
  entry **Reference sub** and before **Imaging solver**, editing no other entry (FR-194).

## Phase 14: User Story 14 - A saved stack's header and its stack record are read (Priority: P1)

### Tests first

- [ ] T130 [US14] Fill `crates/finished-picture/tests/picture/saved.rs` with one test for each of
  US14-S1, US14-S2, US14-S3, US14-S4, US14-S5, US14-S6, US14-S7, US14-S8, US14-S9 and US14-S10,
  calling `finished_picture::saved::read_run`, `read_stack` and `read_record` on files written
  into scratch folders with `support::write_run`, `support::write_stack`, `support::stack_bytes`,
  `support::card`, `support::write_stack_record` and `support::stack_record_json`; the stack
  record in the console's own shape (US14-S2) and the header in the picture engine's form
  (US14-S7) are written out as text in the test. Before T131 they fail: the module holds only its
  comment.

### Implementation

- [ ] T131 [US14] In `crates/finished-picture/src/saved.rs`, add `MIN_STACK_SHORT_SIDE_PX` and
  `SavedRefusal` with its words (FR-196), the header reader and its tests in order (FR-197 to
  FR-199), and `read_stack` (FR-202).
- [ ] T132 [US14] In `crates/finished-picture/src/saved.rs`, add `read_record` (FR-200, FR-201)
  and `read_run` (FR-203), which fill `finished_picture::types::Saved` and
  `finished_picture::types::StackRecord` for `make` and `finish`.

## Phase 15: User Story 15 - The picture engine is checked once and kept (Priority: P1)

### Tests first

- [ ] T140 [US15] Fill `crates/finished-picture/tests/picture/check.rs` with one test for each of
  US15-S1, US15-S2, US15-S3, US15-S4, US15-S5, US15-S6 and US15-S7, and
  `crates/finished-picture/tests/picture/hold.rs` with one test for each of US15-S8, US15-S9 and
  US15-S10, through `crate::engine_call::stub_engine`, `support::run` and `support::hash_tree`.
  Before T141, T142 and T143 they fail: the kept engine, the one writer and the verb do not
  exist.

### Implementation

- [ ] T141 [US15] In `crates/finished-picture/src/kept.rs`: `ENGINE_FORMAT`, `Kept`,
  `engine_file`, `read`, `write` and `engine_for` (FR-211 to FR-214), the kept engine's file
  under the observer's config folder, on `finished_picture::simulated::Simulated` and
  `finished_picture::siril::Siril`.
- [ ] T142 [US15] In `crates/finished-picture/src/hold.rs`: `Hold`, `take` and `clear_leftovers`
  (FR-215 and FR-216), reading the picture's record with `finished_picture::record::read_picture`.
- [ ] T143 [US15] In `crates/finished-picture/src/verbs/check.rs`: the `check` verb's `run`
  (FR-217 to FR-222), with `finished_picture::record::utc` for the kept file's time and
  `finished_picture::siril::read::read` for FR-222's `Version` test.

## Execution Order

US1 starts alone. US2, US3, US4, US5, US6, US9 and US14 follow US1. US7 follows US2 and US3. US8
follows US2, US3, US5 and US6. US15 follows US7, US8 and US9. US10 follows US3, US4, US9, US14 and
US15. US11 follows US10, and US12 follows US9 and US10; the two may build side by side. US13 follows
US11 and US12. Within a story: its tests first, then its implementation, then any README and docs.
No two stories that can build side by side write one file (spec.md § Work Graph). With two stories
side by side, ready stories starting in this file's order, the waves are US1; US2, US3; US4, US5;
US6, US7; US8, US9; US14, US15; US10; US11, US12; US13.
