# Implementation Plan: The Imaging Plan's Safety Gates and Endings

**Branch**: `092-imaging-plan-safety-and-endings` | **Date**: 2026-12-19 | **Spec**: `spec.md`

## Summary

Spec 077's imaging plan landed with no factory judge; the 2026-12-18 catch-up grading found what
this spec closes, safety first. Seven stories:

1. **US1** (G1): the console's Stop marks the plan in memory, halts the mount, then writes the plan
   file (`Plan::observer_stop`, called by `api::stop`).
2. **US2** (G2): `POST /api/imaging/abort` is refused while a plan is active; the run's own abort
   stays open. Two README rows' broken `|` and the start row's words (grade US6 #1, #4).
3. **US3** (G3): a push by hand ends the plan `pushed_away` with Track off, the cooler off and no
   rest; README § An imaging plan and the safety page say so, and the safety page says plainly
   that a restart's carry-on moves the telescope (grade US11 #1).
4. **US4** (P1, P2, P3, T1): the console's Stop wins over the plan's own stop until the end steps
   begin; Start on an ended plan rests again; the `rest_failed` alert carries the cooler's
   failure; a run not ended after 30 s is counted and named; D2's words; the ending words 078 will
   send, pinned; the README's restart paragraph and Stop (grade US11 #2).
5. **US5** (the smaller items): a refused go anyway leaves an alert; the Track exception ends with
   the plan; one start-refusal check for the route and MCP; the MCP tools answer `this console
   runs no imaging plan` first; the breaker's clauses pinned; three pages count 54 tools.
6. **US6** (tests to tighten on the console rig): the rest after a stopped GoTo, the session's
   target, stillness from the Stop, Track on for a waiting run, the guard on every start but the
   centring's and in every state, the night's end clipping a set.
7. **US7** (C1): the plan module documented, with `#![deny(missing_docs)]` for it alone.

## Technical Context

- **Language**: Rust, `crates/finder` only, and four Markdown pages. No page code, no
  `crates/finder/web`.
- **Gates** (`ergane.yaml` at 807a6c19): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D warnings"
  cargo doc --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D warnings" cargo
  doc -p finder --no-deps`; `test` = the page's build, `cargo nextest run --workspace --all-targets
  --all-features --locked`, `cargo test --workspace --locked --doc`, then the page's checks.
- **Storage**: `imaging-plan.json` gains one key in its ending, `begun` (US4), read with a default
  of false, so a file 077 wrote still loads.
- **Constraints**: no `Cargo.toml`, `Cargo.lock` or `proto/` change; no MCP tool added and none
  changes its arguments or description.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Ten landed tests change by owner approval (spec.md § Owner approvals 1 to 10), each keeping what it checks and most checking more; none is skipped, loosened or deleted. |
| III. Tests first, independent expectations | Oracles: literal times and words, the plan script's recorded calls, the plan file's JSON, the simulator's own mount, the router's tool list, README, docs and source text. Time comes from `ConsoleClock(VirtualClock)` in paused tokio time. |
| IV. Read the critical paths twice | None touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `math-core`, `pattern-database`, `database-generation`, `build.rs` or `.cargo/`. US7's lint is a module attribute, not a crate or workspace lint. |
| V. Proven open source first | Nothing new is designed: each change reorders or extends code 077 landed. For the plan file's write after the halt, the `tempfile` crate in the local registry (`~/.cargo/registry`, 3.27.0) was weighed: its `NamedTempFile::persist` does the temporary write and rename `store.rs` already does; the change here is when the write happens, which no crate decides. Taken: none. |

## Project Structure

```text
crates/finder/src/imaging/plan.rs                      US1 (observer_stop); US3 (the push ending); US4 (the Stop's reason, Start's rest choice, both failures, the 30 s count, D2's words); US5 (go anyway refused, Track while ending, start_refusal); US7 (docs, #![deny(missing_docs)])
crates/finder/src/imaging/plan/store.rs                US4 (Ending.begun); US7 (docs)
crates/finder/src/imaging/plan/script.rs               US4 (set_rest_az); US5 (refuse_go_anyway); US7 (docs)
crates/finder/src/imaging/plan/console.rs              US7 (docs)
crates/finder/src/imaging/plan/rule.rs                 US7 (docs)
crates/finder/src/api.rs                               US1 (stop calls observer_stop with halt)
crates/finder/src/imaging/mod.rs                       US2 (abort_unleased)
crates/finder/src/imaging/routes.rs                    US2 (the abort route asks the hold)
crates/finder/src/mcp/tools.rs                         US5 (no-plan words first; start_refusal)
crates/finder/README.md                                US2 (§ API rows, § One holder); US3 and US4 (§ An imaging plan)
docs/safety-and-security.md                            US3
README.md, docs/guide/quick-start.md, docs/guide/console.md   US5 (54 tools)
crates/finder/tests/motion/main.rs                     US1, US2  one `mod` line each
crates/finder/tests/motion/imaging_plan_stop_first.rs  US1 new
crates/finder/tests/motion/imaging_plan_abort.rs       US2 new
crates/finder/tests/console/main.rs                    US3, US4, US7  one `mod` line each
crates/finder/tests/console/imaging_plan_push.rs       US3 new
crates/finder/tests/console/imaging_plan_endings.rs    US4 new
crates/finder/tests/console/imaging_plan_docs.rs       US7 new
crates/finder/tests/console/imaging_plan_run.rs        US3 (approval 1)
crates/finder/tests/console/imaging_plan_words.rs      US3 (approval 2)
crates/finder/tests/motion/imaging_plan_kept.rs        US3 (approval 3)
crates/finder/tests/console/imaging_plan_restart.rs    US4 (approval 4)
crates/finder/tests/console/imaging_plan_failing.rs    US5 (approval 5; new tests at its end)
crates/finder/tests/console/imaging_plan_stops.rs      US5 (approval 6; new tests at its end)
crates/finder/tests/mcp/imaging_plan.rs                US5 (new tests at its end)
crates/finder/tests/motion/goto/rest.rs                US6 (approval 7)
crates/finder/tests/motion/imaging_plan.rs             US6 (approvals 8, 9)
crates/finder/tests/motion/imaging_plan_guard.rs       US6 (approval 10; new tests at its end)
crates/finder/tests/console/imaging_plan_rule.rs       US6 (a new test at its end)
```

## Interfaces

### The console's Stop (US1): `crates/finder/src/imaging/plan.rs`, `crates/finder/src/api.rs`

```rust
impl Plan {
    /// Mark the console's Stop in memory, await `halt`, then write the plan file.
    pub async fn observer_stop<F: std::future::Future>(&self, halt: F) -> F::Output;
    /// The console's Stop with nothing to halt: mark, then write at once.
    pub fn observer_stopped(&self);
}
// api.rs
pub(crate) async fn stop(state: &AppState) -> serde_json::Value; // observer_stop(halt(state)), or halt alone
```

The mark is a private step that sets `stop_marked` under the plan's lock and writes nothing;
`observer_stop` polls `halt` straight after it, with no await between; the write after `halt` is
the plan's ordinary save of its state. `observer_stopped` is the mark then the save, as
`crates/finder/tests/console/imaging_plan_restart.rs:354-355` reads it.

### The Abort (US2): `crates/finder/src/imaging/mod.rs`, `crates/finder/src/imaging/routes.rs`

```rust
impl Imaging {
    /// A client's abort: the plan's hold first, as for a frame under no lease, then `abort`.
    pub async fn abort_unleased(&self) -> Result<ImagingView, Refusal>;
}
```

`abort_frame` (`crates/finder/src/imaging/routes.rs:270-280`) calls it and answers the refusal as
409 with its words. `Imaging::abort` is unchanged and stays the run's own
(`crates/finder/src/imaging/run/console.rs:463-470`).

### The push (US3): `crates/finder/src/imaging/plan.rs`

The loop's branch for an observer's ending (`crates/finder/src/imaging/plan.rs:1416-1427`) ends a
`pushed_away` run with reason `pushed_away` and the sentence `The plan ended because the telescope
was pushed by hand.`; `begin_ending` decides no rest for it (`crates/finder/src/imaging/plan.rs:443-447`);
`EndPlan` gains `Pushed` and `RestOutcome` `Pushed`, whose words are ` It has not been rested: cap
it before sunrise.` and, when the cooler failed, ` The cooler could not be turned off: <words>.`
The cooler is asked and Track turned off as for every ending but the console's Stop.
`Finished.observer` still holds for the push: the run was not the plan's to end.

### The endings (US4): `crates/finder/src/imaging/plan.rs`, `plan/store.rs`, `plan/script.rs`

- `store::Ending` gains `#[serde(default)] pub begun: bool`. `finish` sets it under the lock in
  which it calls `begin_ending`, before any end step.
- `begin_ending` makes the ending `stopped`, with 077 FR-020's words and no rest, when the Stop is
  marked as it decides; the mark (US1's private step) replaces an ending whose `begun` is false
  with that same `stopped` ending.
- `Plan::start` takes `rest_at_end` true from an `ended` plan (`crates/finder/src/imaging/plan.rs:723`).
- `record_end` appends the cooler's sentence to the `rest_failed` alert when both failed
  (`crates/finder/src/imaging/plan.rs:1589-1594`).
- After the 30 s wait (`crates/finder/src/imaging/plan.rs:1485-1505`), a run still current is
  counted as `store::Record::restore` counts an interrupted run, `current` cleared, and the
  `run_not_ended` alert added, before Track off.
- `ending_message`'s set-not-to-rest words drop `and the cooler` when the cooler failed (D2).
- `Script::set_rest_az(az_deg)`: the scripted rest azimuth, 0 until set.

### The smaller items (US5)

```rust
impl Plan {
    /// The refusal `start` would give now, in its order; changes nothing.
    pub fn start_refusal(&self) -> Option<Refusal>;
}
impl Script {
    /// Answer every later go anyway with `Err(words)` and leave the run paused.
    pub fn refuse_go_anyway(&self, words: &str);
}
```

`Plan::start` and `start_refusal` share one private check over the locked state.
`plan_setup_warning` (`crates/finder/src/mcp/tools.rs:576-601`) asks `start_refusal` in place of
its copy of the plan's checks. `set_imaging_plan`, `start_imaging_plan` and `stop_imaging_plan`
(`crates/finder/src/mcp/tools.rs:1732`, `crates/finder/src/mcp/tools.rs:1754`,
`crates/finder/src/mcp/tools.rs:1790`) look the plan up first. `waiting_for_track`
(`crates/finder/src/imaging/plan.rs:781-792`) answers false unless the plan's state is `waiting`,
`running` or `paused`. A refused `go_anyway` (`crates/finder/src/imaging/plan.rs:1116`) adds its
`focus_pause` alert.

### The doc comments (US7)

`#![deny(missing_docs)]` sits in `crates/finder/src/imaging/plan.rs` after its `//!` lines and
before `pub mod console;`; the lint reaches `console`, `rule`, `script` and `store` as submodules.
`pub(super)` items in `store.rs` are not public and need none.

## What was read and what was not run

Read at 807a6c19: the catch-up grading's `SUMMARY.md` and its eleven grades; 077's trio; 079's
draft; `crates/finder/src/imaging/plan.rs`, `plan/store.rs`, `plan/script.rs`, `plan/console.rs`;
`api.rs` (stop, halt, motion_refusal, edit_session, the plan's builder), `imaging/routes.rs` (the
abort and the plan's routes), `imaging/mod.rs` (the plan's hold, lease, abort), `imaging/run.rs`
(`Runner::resume`), `imaging/run/console.rs` (the run's abort), `mcp/tools.rs` (the plan's tools,
`plan_setup_warning`, `anyway`); every test 077 added; the README's § API, § One holder and § An
imaging plan; `docs/safety-and-security.md`, `README.md`, `docs/guide/quick-start.md`,
`docs/guide/console.md`; the constitution, `GLOSSARY.md` and the ADRs; 091's draft branch for the
files it writes. Nothing was built, run or probed.

## Shapes that existing tests pin

- `crates/finder/tests/console/imaging_plan_restart.rs:354-355` reads the file with no await after
  `plan.observer_stopped()`: `observer_stopped` keeps its write at once (US1).
- `crates/finder/tests/console/imaging_plan_words.rs:28-44` pins § An imaging plan's texts on the
  raw text, each on one line; US3 changes one (approval 2), and US4 keeps all fifteen.
- `crates/finder/tests/motion/imaging_plan_kept.rs:175-189` pins the safety page's sentences and the
  six of `crates/finder/tests/console/pairing_docs.rs:120-128`; US3 changes two (approval 3) and
  keeps the rest, `Stop ends the plan with nothing moved` included.
- `crates/finder/tests/mcp/imaging_plan.rs:416-439` pins the four plan rows, the guard's words and
  `free space` between `GET /api/imaging/plan` and `POST /api/imaging/plan/stop`, and `` `by`
  (`page`, `mcp` or `plan`) `` on one line; US2's row edits keep them.
- `crates/finder/tests/mcp/imaging_plan.rs:308-328` calls the four tools on a console with no plan
  with valid arguments: US5's order answers them as before.
- `crates/finder/tests/console/imaging_plan_stops.rs:450-459` and
  `crates/finder/tests/console/imaging_plan_stops.rs:511-528` meet a run that outlives the 30 s
  wait: they check the calls, the ending and `current` null, and find the last `plan_ended` alert
  by kind, so US4's count and its alert change none of their answers.
- `crates/finder/tests/console/imaging_plan_stops.rs:331-351`, `:462-487` and `:490-508` call the
  console's Stop five seconds or more after `plan.stop(true)`, once `stop_run` has been asked: the
  reason `plan_stopped` stays under US4's rule.
- Every test that takes a lease, a frame or an abort builds no plan
  (`crates/finder/tests/console/imaging_abort_silent.rs`, `imaging_lease.rs` among them): the abort
  answers as before.
- `crates/finder/tests/motion/imaging_plan_kept.rs:153-158` pins `54 tools` in
  `docs/architecture.md`; US5 brings the other three pages to it.
- The `layout` test pins `tests/support/` (`crates/finder/tests/layout/main.rs:121-134`): every new
  test file sits in `console/` or `motion/`, and no story adds a support file.

## Plan traps

1. **Size** (the 64 KiB line, 65,536 B; raw × 1.35; Rust code edits × 2.2, a new test file × 1.05,
   README × 3.2, docs × 1.39, an edit of a landed test × 2.1 its changed text at about 650 B a
   hunk, one `mod` line 0.65 KB):

   | Story | Code | Docs | Tests | Raw | % of the line |
   |---|---|---|---|---|---|
   | US1 | 4.0 | 0.0 | 8.1 | 12.1 KB | 25 % |
   | US2 | 1.5 | 2.2 | 9.1 | 12.8 KB | 26 % |
   | US3 | 4.4 | 3.4 | 13.6 | 21.4 KB | 44 % |
   | US4 | 7.9 | 3.2 | 17.1 | 28.2 KB | 58 % |
   | US5 | 7.2 | 1.1 | 18.1 | 26.4 KB | 54 % |
   | US6 | 0.0 | 0.0 | 15.9 | 15.9 KB | 33 % |
   | US7 | 18.3 | 0.0 | 2.3 | 20.6 KB | 42 % |

   Every story is under 85 % of the line. US7's figure counts about 110 public items (the grade's
   98 and those this spec adds) at about 75 B of doc comment each.
2. **Mark, halt, write** (US1). The mark writes nothing and nothing is awaited between it and
   polling `halt`; the write after the halt is the plan's ordinary save. Do not move the halt
   into the plan or the mark after the halt: the loop must already see the mark while the mount
   halts (US1-S1 ends the run inside the halt and the plan must end `stopped`).
3. **The Stop decides the reason only before the end steps** (US4). `begun` is set in the lock in
   which `finish` calls `begin_ending`, before `stop_run`; after it, 077 FR-020's "the reason
   already set stays" holds and US8-S5's `plan_stopped` stands.
4. **A push is its own reason** (US3). `stopped` and `target_changed` keep `observer` and the rest.
   The push's rest is decided false in `begin_ending`, so the saved ending carries it across a
   restart (US3-S3); do not test the push by reading the plan's rest choice at the rest step.
5. **Count the slow run once** (US4). At the 30 s mark the run is counted with the restart's
   arithmetic and `current` cleared, so its later ending is never read; the alert comes before
   Track off, the `plan_ended` alert after the end steps.
6. **`plan.rs` beside itself** (US1 with US3). US1 writes only beside `observer_stopped`
   (`crates/finder/src/imaging/plan.rs:769-778`); US3 writes the loop's observer branch, the
   constants at the top, `begin_ending`, `EndPlan`, `RestOutcome` and `ending_message`. Neither
   reorders or reformats the other's places.
7. **README places.** US2 writes § API's rows (`crates/finder/README.md:492`,
   `crates/finder/README.md:519-521`) and § One holder (`crates/finder/README.md:1276`). US3
   writes § An imaging plan's observer paragraph (`crates/finder/README.md:2537`) and its stops
   sentence (`crates/finder/README.md:2574`); US4, after US3, its rest, rest-choice, stops and
   restart paragraphs and keeps every text US3's and 077's tests pin, each on one line.
8. **Test module lines.** US1 and US2 add one line each to `crates/finder/tests/motion/main.rs`
   (`imaging_plan_abort` before `imaging_plan`, `imaging_plan_stop_first` after
   `imaging_plan_kept`); US3, US4 and US7 one each to `crates/finder/tests/console/main.rs`, in
   alphabetical place, in that order. US5 and US6 add their tests at the end of landed files and
   add no `mod` line.
9. **Words.** "imaging plan", "imaging run", "imaging camera", "finder camera", "scope node",
   "Track" and "GoTo" as the glossary has them; never "night plan", "schedule", "sequence", "job"
   or "queue" for the plan.
10. **No stand-in is pinned.** US3's tests read only the push's words and the two README texts it
    writes; US4 keeps them. US4's ending words are 077's (FR-023), which no later story changes.
    US5's `waiting_for_track` change reads no state US1 to US4 pin.
11. **The Given must hold** (REFINEMENT-GAPS, 077 US4-S6). Every "no X before" Then was run through
    077 FR-022's end steps: US4-S5's Track off waits for the 30 s mark; US5-S3's second run closes
    `M45`'s only span, so `M42` runs third and nothing ends the plan before the pause; US5-S4's
    second run stacks 80 s before its pause, so it saved a stack and still counts failed.
12. **The tool count** (REFINEMENT-GAPS, 077 FR-037). Every page that states a number of tools is
    in US5's writes: `README.md:93`, `docs/guide/quick-start.md:114`, `docs/guide/console.md:194`,
    and `docs/architecture.md`, which already says 54. US5-S9 reads them all.
13. **Every new module starts with `#![deny(missing_docs)]` on** (owner C1). This spec's tasks carry
    no blanket doc-comment rule (C3); US7 documents the plan module after the others have changed
    it, and the ~1,000 older undocumented items stay as they are (C2).

## Risks

- **A Stop that meets one of the loop's writes** waits for that write (D1 (a)). The loop writes at
  each change and once a minute while a run stacks.
- **A false push** (the open N10: a run's own centring read as a push) now ends the plan with the
  tube where it points and words to cap it, where 077 rested it. The field rule stands until N10's
  fix lands.
- **A run counted at 30 s may still be saving** while the rest moves, as 077 allowed; the alert now
  says so.
- **Cites move** if 091 or another spec lands in `tests/console/main.rs` first: one `mod` line,
  re-anchored at the flip.

## Builders

No story carries a `persona:` line: the owner is choosing this weekend's builder. The five-factor
scores and tiers are in the seat's draft report.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers D1 and D2 and approvals 1 to 11.
2. A cynical review of this draft, folded.
3. 077 has landed: met (807a6c19).

## Outside the factory

- **G4, the field rule** (the owner, 2026-12-19): no imaging plan runs, attended or not, until US1,
  US2 and US3 have landed and the field kit runs a binary built after them. 077's own rules still
  stand: no plan runs while nobody is at the scope until the N10 and N14 fixes have landed and the
  bench `kill -9` has passed. Checked: neither `crates/finder/README.md` (§ An imaging plan's
  "Nobody at the telescope" describes how the plan answers pauses, `crates/finder/README.md:2543`)
  nor `docs/safety-and-security.md` promises a plan may run unattended; US3's rewrite of the safety
  page's paragraph says a restart moves the telescope by itself.

## Where this spec meets 079 and 091

- **079** (the page, a draft on `main`) re-anchors after this spec. It meets: the Abort refused
  while a plan runs (US2: the page's Abort answers 409, so 079 hides it or shows the words); the
  ending `pushed_away` and the alert kind `run_not_ended` (US3, US4), shown by their messages; Start
  on an ended plan answering `rest_at_end` true (US4); the Track exception ending with the plan
  (US5); the README rows US2 fixes.
- **091** (the focus record, draft PR #622) writes focus and relation code and
  `crates/finder/tests/console/main.rs` (one `mod` line, `setup_optics_kept`, far from this spec's
  `imaging_plan_*` lines). Cross-spec order is advisory; whichever lands second re-anchors its line.

## Refinement Record

Drafted on 2026-12-19 against `main` at 807a6c19; nothing built or run (§ What was read). Writes
come from the task text. Each story that first writes an existing file names the landed spec story
that last wrote it on `main` (`merge_order`; every such spec is in `depends_on_landed`). Later
stories of this spec that write a file an earlier one wrote follow it through their
`depends_on_merged` edges. Stories that build side by side and write one file name each other with
`disposition: concurrent`, matching spec.md § Work Graph's `concurrent_with`. Every choice the
record rests on is an owner decision or approval in spec.md, open until the flip.

```yaml
version: 1
reviewed_revision: 807a6c19
stories:
  US1:
    tests:
      - path: crates/finder/tests/motion/imaging_plan_stop_first.rs
        status: new
        disposition: add
        assertion: "the stop_marked the halt read first is false; once observer_stop has answered the file holds stop_marked true; ended.reason is stopped, ended.rested false, and the only call after the start is cooler_off."
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/motion/imaging_plan_stop_first.rs
        status: new
        disposition: add
        assertion: "with a halt that awaits nothing, the file read straight after observer_stop answers, with no other await, holds stop_marked true."
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/motion/imaging_plan_stop_first.rs
        status: new
        disposition: add
        assertion: "POST /api/stop answers 200 with stopped true; the plan file holds stop_marked true when the answer arrives; once the run's script reports the run ended stopped, ended.reason is stopped and ended.rested false within 2 s."
        decision: "spec.md:US1-S3"
    preserved_behavior:
      - "observer_stopped still writes at once: console imaging_plan_restart.rs:354-355 passes unchanged"
      - "with no plan built, api::stop is api::halt: every stop, motion and MCP stop test passes unchanged"
      - "motion imaging_plan:: (the console's Stop with a plan, 077 US5-S5) passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test motion imaging_plan_stop_first:: imaging_plan::"
        - "cargo nextest run -p finder --test console imaging_plan_restart:: imaging_plan_stops::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/api.rs
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/motion/imaging_plan_stop_first.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/plan.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US7
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US7 last changed plan.rs (1aab5c2f)"
      - path: crates/finder/src/api.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US11 last changed api.rs (7e1013f8)"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US11 last changed tests/motion/main.rs (7e1013f8)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/motion/imaging_plan_abort.rs
        status: new
        disposition: add
        assertion: "POST /api/imaging/abort answers 409 with the JSON error an imaging plan is running: stop it first, and the plan's state is still waiting."
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/motion/imaging_plan_abort.rs
        status: new
        disposition: add
        assertion: "with a run stacking, POST /api/imaging/abort answers 409 with the plan's words and the run's state is still stacking; Imaging::abort() on the rig's imaging camera answers the imaging view."
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/motion/imaging_plan_abort.rs
        status: new
        disposition: add
        assertion: "once POST /api/imaging/plan/stop with {'rest':false} has ended the plan, POST /api/imaging/abort answers 200 with the imaging view."
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/motion/imaging_plan_abort.rs
        status: new
        disposition: add
        assertion: "the abort row holds the plan's words; § One holder holds except while an imaging plan runs; the start row holds its own targets and not the session's targets; the stop row holds null when no plan is set; no README line that begins with | holds an unescaped | inside a code span."
        decision: "spec.md:US2-S4"
    preserved_behavior:
      - "with no plan built, or the plan ready or ended, the abort answers as before: imaging_abort_silent.rs, imaging_lease.rs, imaging_control.rs, stack_camera.rs, calibration_darks.rs, imaging_solve.rs, imaging_preview_frames.rs, imaging_focus_aid.rs and mcp imaging.rs pass unchanged"
      - "the four plan rows keep the guard's words, free space and the by line: mcp imaging_plan.rs:416-439 passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test motion imaging_plan_abort:: imaging_plan_guard::"
        - "cargo nextest run -p finder --test mcp imaging_plan::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/imaging/routes.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/motion/imaging_plan_abort.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US10
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US10 last changed imaging/mod.rs (ca39a0ac)"
      - path: crates/finder/src/imaging/routes.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US11 last changed imaging/routes.rs (7e1013f8)"
      - path: crates/finder/README.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US11 last changed the README (7e1013f8)"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US1
        disposition: concurrent
        reason: "one mod line each: imaging_plan_abort before imaging_plan, imaging_plan_stop_first after imaging_plan_kept (trap 8)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/console/imaging_plan_push.rs
        status: new
        disposition: add
        assertion: "by T + 1,002 ended.reason is pushed_away; the calls after the start are track_off and cooler_off alone; ended.rested false; ended.message exactly The plan ended because the telescope was pushed by hand. It has not been rested: cap it before sunrise.; the last alert a plan_ended alert ..."
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/console/imaging_plan_push.rs
        status: new
        disposition: add
        assertion: "set not to rest and the cooler failing: the calls after the start are track_off and cooler_off alone, and ended.message is exactly the push's words then The cooler could not be turned off: no cooler answer."
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/console/imaging_plan_push.rs
        status: new
        disposition: add
        assertion: "a restarted resting plan with reason pushed_away, rest decided false and track_off not done calls track_off and cooler_off alone within 60 s, ends pushed_away, and its message begins with the push's sentence."
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: existing
        disposition: replace
        assertion: ":276 the loop runs stopped and target_changed only, each still ending observer with the calls track_off, rest 16 0, cooler_off and the run counted; pushed_away is US3-S1's (approval 1)"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/console/imaging_plan_words.rs
        status: existing
        disposition: replace
        assertion: ":34 the stop sentence reads Only the console's Stop, a push by hand, or the plan's own stop without the rest, ends a plan set to rest with nothing moved; :227 the heading is found on a line of its own at level 2; every other text kept (approval 2)"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/motion/imaging_plan_kept.rs
        status: existing
        disposition: replace
        assertion: ":177-178 pin the rest at dawn or after any ending but Stop and a push by hand, unless the plan is set not to rest and A console restarted before sunrise carries the plan on by itself and moves the telescope about a minute later; every other sentence kept (approval 3)"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/console/imaging_plan_push.rs
        status: new
        disposition: add
        assertion: "the README holds the plan ends with reason pushed_away after a line that is exactly ## An imaging plan; the safety page holds A push by hand also ends the plan with nothing moved and no longer (a push by hand included), and still holds the six pairing sentences."
        decision: "spec.md:US3-S5"
    preserved_behavior:
      - "an unasked stopped or target_changed still ends observer with the rest: imaging_plan_run.rs:275-290 keeps its checks for both"
      - "the safety page's six sentences of pairing_docs.rs:120-128 stay: console pairing_docs:: passes unchanged"
      - "imaging_plan_stops::, imaging_plan_failing:: and imaging_plan_restart:: pass unchanged: no run ends pushed_away there"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_push:: imaging_plan_run:: imaging_plan_words:: pairing_docs::"
        - "cargo nextest run -p finder --test motion imaging_plan_kept::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/README.md
      - docs/safety-and-security.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_plan_push.rs
      - crates/finder/tests/console/imaging_plan_run.rs
      - crates/finder/tests/console/imaging_plan_words.rs
      - crates/finder/tests/motion/imaging_plan_kept.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/plan.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US7
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US7 last changed plan.rs (1aab5c2f)"
      - path: crates/finder/src/imaging/plan.rs
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US1
        disposition: concurrent
        reason: "US1 writes beside observer_stopped (plan.rs:769-778); US3 the loop's observer branch, begin_ending, EndPlan, RestOutcome and the words (trap 6)"
      - path: crates/finder/README.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US11 last changed the README (7e1013f8)"
      - path: crates/finder/README.md
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US2
        disposition: concurrent
        reason: "US2 writes § API's rows and § One holder; US3 § An imaging plan, over 1,000 lines on (trap 7)"
      - path: docs/safety-and-security.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US11 last changed the safety page (7e1013f8)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US7
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US7 last changed tests/console/main.rs (1aab5c2f)"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US3
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US3 wrote this test (3661db77)"
      - path: crates/finder/tests/console/imaging_plan_words.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US9
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US9 wrote this test (0849f6fe)"
      - path: crates/finder/tests/motion/imaging_plan_kept.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US11 wrote this test (7e1013f8)"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "plan.stop(true) then plan.observer_stopped() with no await between: ended.reason stopped, ended.message exactly Stop: the imaging plan ended and moved nothing. Cap the tube before sunrise., ended.rested false, the only call after the start cooler_off at T + 132 or later."
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "plan.observer_stopped() then plan.stop(true): the stop answers a resting view, ended.reason stopped, ended.rested false, the only call after the start cooler_off."
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "a start of an ended plan set not to rest answers rest_at_end true; by T + 30,002 the calls after the second start are stop_run, track_off, rest 16 0 and cooler_off, and ended.rested is true."
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "the rest_failed alert is exactly The rest move failed: Sun is up. Cap the tube before sunrise. The cooler could not be turned off: no cooler answer., after the plan_ended alert, and ended.message ends with the same text."
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "stop_run at T + 30,000 within 2 s; no track_off before T + 30,029, one at T + 30,030 within 2 s, then rest 16 0 and cooler_off; a run_not_ended alert at T + 30,030 with the exact words before plan_ended; runs 1 and stacked_s 29,910 within 2, unchanged at T + 30,100."
        decision: "spec.md:US4-S5"
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "the exact night_end, refused and observer messages, each ending The telescope rests due north at 16°, with the cooler off."
        decision: "spec.md:US4-S6"
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "with the rest azimuth 180 the calls end track_off, rest 16 180, cooler_off and the message holds due south at 16°; set not to rest with the cooler failing, the message ends exactly with D2's words."
        decision: "spec.md:US4-S7"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: existing
        disposition: replace
        assertion: ":288 and :476 also check the view's state is ended and plan.active() false beside the interrupted reason; nothing else changes (approval 4)"
        decision: "spec.md:US4-S8"
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "§ An imaging plan holds the four rule texts of US4-S9 and A plan whose console Stop was pressed comes back ended, reason stopped, with nothing moved and only the cooler turned off."
        decision: "spec.md:US4-S9"
    preserved_behavior:
      - "once the end steps have begun the reason set stays: imaging_plan_stops.rs:331-351, :462-487 and :490-508 pass unchanged"
      - "a run outliving the 30 s wait: imaging_plan_stops.rs:450-459 and :511-528 pass unchanged (calls, ending and current null; the last plan_ended alert found by kind)"
      - "a ready plan's choice is kept by its start, and the words of 077 US9 with the cooler answering: imaging_plan_words:: passes as US3 left it"
      - "a file 077 wrote, with no begun key, still loads: imaging_plan_restart:: passes with approval 4 alone"
      - "every README text US3's and 077's tests pin stays, each on one line"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_endings:: imaging_plan_stops:: imaging_plan_restart:: imaging_plan_words:: imaging_plan_push::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/store.rs
      - crates/finder/src/imaging/plan/script.rs
      - crates/finder/README.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_plan_endings.rs
      - crates/finder/tests/console/imaging_plan_restart.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/plan/store.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US7
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US7 last changed store.rs (1aab5c2f)"
      - path: crates/finder/src/imaging/plan/script.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US7
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US7 last changed script.rs (1aab5c2f)"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US7
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US7 wrote this test (1aab5c2f)"
      - path: crates/finder/README.md
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US2
        disposition: concurrent
        reason: "US2 writes § API's rows and § One holder; US4 § An imaging plan, after US3 (trap 7)"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: new
        disposition: add
        assertion: "a focus_pause alert at T + 360 within 2 s whose message is exactly Going on anyway on M42 was refused: the imaging run is not paused.; by T + 420 the calls hold one go_anyway."
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        status: new
        disposition: add
        assertion: "waiting_for_track() true at T + 300; after plan.stop(true) at T + 300 it is false at once and at T + 310, while the run has not yet ended."
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: new
        disposition: add
        assertion: "fail, too_low with no stack, fail: no track_off before T + 719, one at T + 720 within 2 s, and by T + 723 the state is paused with a plan_paused alert."
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: new
        disposition: add
        assertion: "a stop_run at T + 1,100 within 2 s; by T + 1,104 the state is paused with a plan_paused alert; M45's failures 1 and stacked_subs more than 0."
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: existing
        disposition: replace
        assertion: "after :291-299, ended.at is P + 5,700 within 2 s and the seven track_off calls fall at P, P + 1,200, P + 2,100, P + 3,000, P + 3,900, P + 4,800 and P + 5,700, each within 2 s; every check kept (approval 5)"
        decision: "spec.md:US5-S5"
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        status: existing
        disposition: replace
        assertion: ":312-329 scripts Scripted::TrackerPause over the script: false at T + 122, true at T + 202 with Track off, false with it on, false once ended; the wrapper's flag (:32, :81, :162) leaves (approval 6)"
        decision: "spec.md:US5-S6"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: new
        disposition: add
        assertion: "with the focus aid's lease held, start_imaging_plan {} answers the tool error the imaging camera is held by the focus aid with no warnings and the plan stays ready; with the lease dropped it answers started false with an imaging_focus warning."
        decision: "spec.md:US5-S7"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: new
        disposition: add
        assertion: "with no plan built, set {'items':'M42'}, start {'anyway':'yes'} and stop {} each answer this console runs no imaging plan; with a plan they answer items must be a list of at most 20 targets, anyway must be true or false and rest must be true or false."
        decision: "spec.md:US5-S8"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        status: new
        disposition: add
        assertion: "tools/list holds 54 tools; every number README.md, docs/architecture.md, docs/guide/quick-start.md and docs/guide/console.md state before tools or MCP tools is 54; console.md names the four plan tools."
        decision: "spec.md:US5-S9"
    preserved_behavior:
      - "the tools on a console with no plan and valid arguments: mcp imaging_plan.rs:308-328 passes unchanged"
      - "the rate limit and log of set and start, and stop never limited: mcp imaging_plan.rs:331 onward passes unchanged"
      - "the guard's Track exception while the plan runs: motion imaging_plan_guard.rs:155-188 passes unchanged"
      - "a focus pause answered with go anyway after 5 minutes: imaging_plan_failing.rs:96-126 passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_failing:: imaging_plan_stops::"
        - "cargo nextest run -p finder --test mcp imaging_plan::"
        - "cargo nextest run -p finder --test motion imaging_plan_guard:: imaging_plan_kept::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/script.rs
      - crates/finder/src/mcp/tools.rs
      - README.md
      - docs/guide/quick-start.md
      - docs/guide/console.md
      - crates/finder/tests/console/imaging_plan_failing.rs
      - crates/finder/tests/console/imaging_plan_stops.rs
      - crates/finder/tests/mcp/imaging_plan.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US6
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US6 last changed mcp/tools.rs (2799a1ca)"
      - path: README.md
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US10
        disposition: merge_order
        reason: "092 depends_on_landed 062, whose US10 last changed the root README (f1f3b216)"
      - path: docs/guide/quick-start.md
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US10
        disposition: merge_order
        reason: "092 depends_on_landed 062, whose US10 is the last spec story to change the page (f1f3b216); #601 was no spec's"
      - path: docs/guide/console.md
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US10
        disposition: merge_order
        reason: "092 depends_on_landed 062, whose US10 is the last spec story to change the page (f1f3b216); #601 was no spec's"
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US4
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US4 wrote this test (85f075fb)"
      - path: crates/finder/tests/console/imaging_plan_stops.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US8
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US8 wrote this test (8ff3dbf3)"
      - path: crates/finder/tests/mcp/imaging_plan.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US6
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US6 wrote this test (2799a1ca)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/tests/motion/goto/rest.rs
        status: existing
        disposition: replace
        assertion: ":200-215 sends Stop 2 s after POST /api/goto and checks an axis still moves when rest is asked; Ok and the 0.5° altitude check kept (approval 7)"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/motion/imaging_plan.rs
        status: existing
        disposition: replace
        assertion: "beside :225, current.target is M45 and the session's target M45, not the rig's M42; every check kept (approval 8)"
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/motion/imaging_plan.rs
        status: existing
        disposition: replace
        assertion: "still_for_minute (:125-132) and its callers (:266, :522) read the axes once the stop has halted them and hold them within 0.1° on every 0.1 s sample until the plan has ended and for 60 s after (approval 9)"
        decision: "spec.md:US6-S3"
      - path: crates/finder/tests/motion/imaging_plan_guard.rs
        status: existing
        disposition: replace
        assertion: ":185 accepts 200 only and GET /api/session then reads a Track not off; the guard's words still not the answer (approval 10)"
        decision: "spec.md:US6-S4"
      - path: crates/finder/tests/motion/imaging_plan_guard.rs
        status: new
        disposition: add
        assertion: "MCP goto_target, start_imaging_run, move_axis, goto_axis_position and nudge, a second apart, each answer a tool error, and POST /api/mount/nudge 409, with an imaging plan is running: stop it first; both axes within 0.1°."
        decision: "spec.md:US6-S5"
      - path: crates/finder/tests/motion/imaging_plan_guard.rs
        status: new
        disposition: add
        assertion: "plan.active() is true while one plan is paused and while another is resting, and false once that one is ended."
        decision: "spec.md:US6-S6"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        status: new
        disposition: add
        assertion: "two runnable items whose sets both fall after the night's end (A at T + 40,000, typed first; B at T + 35,000), night end T + 30,000: rule::next answers start item 0."
        decision: "spec.md:US6-S7"
    preserved_behavior:
      - "no product code changes: every other test passes unchanged"
      - "the rest's other scenarios: motion goto::rest:: passes with approval 7 alone"
    checks:
      development:
        - "cargo nextest run -p finder --test motion goto::rest:: imaging_plan:: imaging_plan_guard::"
        - "cargo nextest run -p finder --test console imaging_plan_rule::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/tests/motion/goto/rest.rs
      - crates/finder/tests/motion/imaging_plan.rs
      - crates/finder/tests/motion/imaging_plan_guard.rs
      - crates/finder/tests/console/imaging_plan_rule.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/tests/motion/goto/rest.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US2
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US2 wrote this test (8a6a4210)"
      - path: crates/finder/tests/motion/imaging_plan.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US5
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US5 wrote this test (30b80f94)"
      - path: crates/finder/tests/motion/imaging_plan_guard.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US10
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US10 wrote this test (ca39a0ac)"
      - path: crates/finder/tests/console/imaging_plan_rule.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US1
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US1 wrote this test (340bf2ed)"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/tests/console/imaging_plan_docs.rs
        status: new
        disposition: add
        assertion: "plan.rs holds the line #![deny(missing_docs)] before its first pub mod; the lint gate's clippy and RUSTDOCFLAGS=-D warnings cargo doc -p finder --no-deps pass with every public item of the plan module documented."
        decision: "spec.md:US7-S1"
      - path: crates/finder/tests/console/imaging_plan_docs.rs
        status: new
        disposition: add
        assertion: "neither crates/finder/src/lib.rs nor crates/finder/Cargo.toml holds missing_docs."
        decision: "spec.md:US7-S2"
    preserved_behavior:
      - "doc comments only: every test passes unchanged, and no item's code changes"
      - "the ~1,000 undocumented items outside the plan module stay as they are (owner C2)"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_docs::"
        - "RUSTDOCFLAGS=\"-D warnings\" cargo doc -p finder --no-deps"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/console.rs
      - crates/finder/src/imaging/plan/rule.rs
      - crates/finder/src/imaging/plan/script.rs
      - crates/finder/src/imaging/plan/store.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_plan_docs.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/plan/console.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US11 last changed plan/console.rs (7e1013f8)"
      - path: crates/finder/src/imaging/plan/rule.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US1
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US1 last changed plan/rule.rs (340bf2ed)"
    open_questions: []
```
