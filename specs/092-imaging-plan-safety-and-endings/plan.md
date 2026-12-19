# Implementation Plan: The Imaging Plan's Safety Gates and Endings

**Branch**: `092-imaging-plan-safety-and-endings` | **Date**: 2026-12-19 | **Spec**: `spec.md`

## Summary

Spec 077's imaging plan landed with no factory judge; the 2026-12-18 catch-up grading found what
this spec closes, safety first. Seven stories:

1. **US1** (G1, D1 (c)): the console's Stop sets a flag that takes no lock, polls the halt, then
   marks the plan under its lock and writes the plan file (`Plan::observer_stop`, called by
   `api::stop`).
2. **US2** (G2, D4 (a)): `POST /api/imaging/abort`, `DELETE /api/imaging/stack` and MCP
   `set_stacking` off are refused while a plan is active; the run's own abort and stack stops stay
   open. Two README rows' broken `|` and the start row's words (grade US6 #1, #4).
3. **US3** (G3, D3 (a)): a push by hand ends the plan `pushed_away` with Track off, the cooler off
   and no rest, also when read during the end steps; README § An imaging plan and the safety page
   say so, and the safety page says plainly what a restart moves and when (grade US11 #1).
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

Review round 1 (0 blocker, 4 major, 11 minor) is folded with the seat's decisions: D1 rewritten
with its real bound and option (c), D3 and D4 added, the console Stop scenario made to fail on
077's order, the Stop written right after the halt's first poll, the safety sentence corrected,
US2's tests moved into the 043 abort tests, and `begun` kept in memory.

## Technical Context

- **Language**: Rust, `crates/finder` only, and four Markdown pages. No page code, no
  `crates/finder/web`.
- **Gates** (`ergane.yaml` at 807a6c19): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D warnings"
  cargo doc --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D warnings" cargo
  doc -p finder --no-deps`; `test` = the page's build, `cargo nextest run --workspace --all-targets
  --all-features --locked`, `cargo test --workspace --locked --doc`, then the page's checks.
- **Storage**: none new. `imaging-plan.json` keeps 077's format; whether the end steps have begun
  is kept in memory (US4).
- **Constraints**: no `Cargo.toml`, `Cargo.lock` or `proto/` change; no MCP tool added and none
  changes its arguments; the descriptions of `get_imaging_plan`, `start_imaging_plan` and
  `stop_imaging_plan` change by D4 (a).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Eleven landed tests change by owner approval (spec.md § Owner approvals 1 to 10 and 12), each keeping what it checks and most checking more; none is skipped, loosened or deleted. The tool-description test (`crates/finder/tests/mcp/imaging_plan.rs:166-185`) passes unchanged: the new descriptions keep every word it reads. |
| III. Tests first, independent expectations | Oracles: literal times and words, the plan script's recorded calls, the plan file's JSON, GoTo's Stop count, the simulator's own mount, the router's tool list, README, docs and source text. Time comes from `ConsoleClock(VirtualClock)` in paused tokio time; US1-S3's blocked `disk()` alone waits on the wall clock, 5 s at most and only when the code is wrong. |
| IV. Read the critical paths twice | None touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `math-core`, `pattern-database`, `database-generation`, `build.rs` or `.cargo/`. US7's lint is a module attribute, not a crate or workspace lint. |
| V. Proven open source first | Nothing new is designed: each change reorders or extends code 077 landed. For the plan file's write after the halt, the `tempfile` crate in the local registry (`~/.cargo/registry`, 3.27.0) was weighed: its `NamedTempFile::persist` does the temporary write and rename `store.rs` already does; the change here is when the write happens, which no crate decides. The Stop flag is `std`'s `AtomicBool`. Taken: none. |

## Project Structure

```text
crates/finder/src/imaging/plan.rs                      US1 (Stop flag, observer_stop); US3 (the push ending, D3); US4 (the Stop's reason, begun, Start's rest choice, both failures, the 30 s count, D2's words); US5 (go anyway refused, Track while ending, start_refusal); US7 (docs, #![deny(missing_docs)])
crates/finder/src/imaging/plan/script.rs               US4 (set_rest_az); US5 (refuse_go_anyway); US7 (docs)
crates/finder/src/imaging/plan/store.rs                US7 (docs)
crates/finder/src/imaging/plan/console.rs              US7 (docs)
crates/finder/src/imaging/plan/rule.rs                 US7 (docs)
crates/finder/src/api.rs                               US1 (stop calls observer_stop with halt)
crates/finder/src/imaging/mod.rs                       US2 (abort_unleased, the plan hold for a client stack stop)
crates/finder/src/imaging/routes.rs                    US2 (the abort route and the stack's stop ask the hold)
crates/finder/src/mcp/tools.rs                         US2 (set_stacking off asks the hold; three descriptions); US5 (no-plan words first; start_refusal)
crates/finder/README.md                                US2 (§ MCP clients' plan bullets, § API rows, § One holder); US3 and US4 (§ An imaging plan)
docs/safety-and-security.md                            US3
README.md, docs/guide/quick-start.md, docs/guide/console.md   US5 (54 tools)
crates/finder/tests/motion/main.rs                     US1  one `mod` line
crates/finder/tests/motion/imaging_plan_stop_first.rs  US1 new
crates/finder/tests/console/imaging_abort_silent.rs    US2 (new tests at its end, approval 11)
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
pub struct Plan { /* ... */ stop_flag: Arc<AtomicBool> } // shared with the plan's task
impl Plan {
    /// Set the Stop flag (no lock), poll `halt` once, yield once, mark under the lock and
    /// write the plan file, then await the rest of `halt` and answer what it answers.
    pub async fn observer_stop<F: std::future::Future>(&self, halt: F) -> F::Output;
    /// The console's Stop with nothing to halt: the flag, the mark, then the write at once.
    pub fn observer_stopped(&self);
}
// api.rs
pub(crate) async fn stop(state: &AppState) -> serde_json::Value; // observer_stop(halt(state)), or halt alone
```

The flag is an `AtomicBool` the plan and its task share. Wherever the plan reads the mark under
its lock (the task's `stopped` and `finish_requested`, `record_end`, and from US4 `begin_ending`
and the end steps' `begun` check), a set flag first becomes the mark, so the loop sees the Stop as
soon as the flag is set. `Plan::start` clears both, as 077 FR-020 clears the mark. The halt is
polled once with `std::future::poll_fn` on the pinned future; the yield (`tokio::task::yield_now`)
lets the runtime send the StopAll and Track's stop that the first poll queued before this task
spends time on the disk; the mark and the write are the plan's ordinary mark and save.
`observer_stopped` keeps its write at once
(`crates/finder/tests/console/imaging_plan_restart.rs:354-355` reads it).

### The Abort and the stack's stop (US2): `imaging/mod.rs`, `imaging/routes.rs`, `mcp/tools.rs`

```rust
impl Imaging {
    /// A client's abort: the plan's hold first, as for a frame under no lease, then `abort`.
    pub async fn abort_unleased(&self) -> Result<ImagingView, Refusal>;
    /// The plan's hold for a client that would stop the stack (and so abort its sub).
    pub fn refuse_for_plan(&self) -> Result<(), Refusal>;
}
```

`abort_frame` (`crates/finder/src/imaging/routes.rs:270-280`) calls `abort_unleased`; `stop_stack`
(`crates/finder/src/imaging/routes.rs:416-427`) and `set_stacking` with `on` false
(`crates/finder/src/mcp/tools.rs:1586`) ask `refuse_for_plan` before anything else. Both ask the one
hold 077 FR-039 installed (`check_plan_hold(None)`, `crates/finder/src/imaging/mod.rs:583`).
`Imaging::abort` and `Stacker::stop` are unchanged and stay the run's own. The descriptions of
`get_imaging_plan`, `start_imaging_plan` and `stop_imaging_plan` end `While a plan runs,
stop_imaging_run ends it and rests the telescope if the plan is set to rest at its end
(rest_at_end), set_stacking off is refused, and stop ends it with nothing moved.`

### The push (US3): `crates/finder/src/imaging/plan.rs`

The loop's branch for an observer's ending (`crates/finder/src/imaging/plan.rs:1416-1427`) ends a
`pushed_away` run with reason `pushed_away` and the sentence `The plan ended because the telescope
was pushed by hand.`; `begin_ending` decides no rest for it (`crates/finder/src/imaging/plan.rs:443-447`);
`EndPlan` gains `Pushed` and `RestOutcome` `Pushed`, whose words are ` It has not been rested: cap
it before sunrise.` and, when the cooler failed, ` The cooler could not be turned off: <words>.`
In `finish`, a read that completes a run ended `pushed_away` before the rest step, while the
ending is set to rest and the Stop is not marked, replaces the ending with that `pushed_away` one
(D3 (a)); the end-step plan is read again from the ending after the wait
(`crates/finder/src/imaging/plan.rs:1474-1504`). `Finished.observer` still holds for an unasked
push.

### The endings (US4): `crates/finder/src/imaging/plan.rs`, `plan/script.rs`

- `State.begun`, in memory only: set in the lock in which `finish` calls `begin_ending`, before any
  end step, and set for a plan `Plan::build` restores while `resting`.
- `begin_ending` makes the ending `stopped`, with 077 FR-020's words and no rest, when the Stop is
  marked as it decides; the mark replaces an ending not yet begun with that same `stopped` ending.
- `Plan::start` takes `rest_at_end` true from an `ended` plan (`crates/finder/src/imaging/plan.rs:723`)
  and no longer carries the alerts over (`crates/finder/src/imaging/plan.rs:722-725`; D13 (b));
  `Plan::set` still keeps them (`crates/finder/src/imaging/plan.rs:680-692`).
- `record_end` appends the cooler's sentence to the `rest_failed` alert when both failed
  (`crates/finder/src/imaging/plan.rs:1589-1594`).
- After the 30 s wait (`crates/finder/src/imaging/plan.rs:1485-1505`), a run still current is
  counted as `store::Record::restore` counts an interrupted run, `current` cleared, and the
  `run_not_ended` alert added, before Track off.
- `ending_message`'s set-not-to-rest words with a failed cooler use `Track is off; the telescope was
  not moved.` (`crates/finder/src/imaging/plan.rs:1657`; D2).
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
`api.rs` (stop, halt, motion_refusal, edit_session, the plan's builder), `goto.rs` (`stop`,
`stop_count`), `imaging/routes.rs` (the abort, the stack's stop and the plan's routes),
`imaging/mod.rs` (the plan's hold, lease, abort), `imaging/stack/service.rs` (`Stacker::stop`),
`imaging/run.rs` (`Runner::resume`), `imaging/run/console.rs` (the run's abort), `mcp/tools.rs` (the
plan's tools, `set_stacking`, `plan_setup_warning`, `anyway`); every test 077 added and the 043
abort tests' rigs; the README's § MCP clients, § API, § One holder and § An imaging plan;
`docs/safety-and-security.md`, `README.md`, `docs/guide/quick-start.md`, `docs/guide/console.md`;
the constitution, `GLOSSARY.md` and the ADRs; 091's draft branch for the files it writes; review
round 1. Nothing was built, run or probed.

## Shapes that existing tests pin

- `crates/finder/tests/console/imaging_plan_restart.rs:354-355` reads the file with no await after
  `plan.observer_stopped()`: `observer_stopped` keeps its write at once (US1).
- `crates/finder/tests/console/imaging_plan_words.rs:28-44` pins § An imaging plan's texts on the
  raw text, each on one line; US3 changes one (approval 2), and US4 keeps all fifteen.
- `crates/finder/tests/motion/imaging_plan_kept.rs:175-189` pins the safety page's sentences and the
  six of `crates/finder/tests/console/pairing_docs.rs:120-128`; US3 changes two (approval 3) and
  keeps the rest, `Stop ends the plan with nothing moved` included.
- `crates/finder/tests/mcp/imaging_plan.rs:166-185` reads `stop_imaging_run`, `rest_at_end`,
  `set_stacking`, `stop ` and `nothing moved` in three tool descriptions; US2's new sentence keeps
  all five.
- `crates/finder/tests/mcp/imaging_plan.rs:381-412` reads the plan tools' bullets and the stop
  bullet's last words; US2 changes the get and start bullets only.
- `crates/finder/tests/mcp/imaging_plan.rs:416-439` pins the four plan rows, the guard's words and
  `free space` between `GET /api/imaging/plan` and `POST /api/imaging/plan/stop`, and `` `by`
  (`page`, `mcp` or `plan`) `` on one line; US2's row edits keep them.
- `crates/finder/tests/mcp/imaging_plan.rs:308-328` calls the four tools on a console with no plan
  with valid arguments: US5's order answers them as before.
- `crates/finder/tests/console/imaging_plan_run.rs:351-391` (077 US3-S10) pins that Start carries
  the alerts over (`:365`, `:375`); US4 changes those two checks by approval 12 (D13) and keeps the
  set's check (`:387`). No other landed test starts a plan twice and reads its alerts.
- `crates/finder/tests/console/imaging_plan_stops.rs:450-459` and
  `crates/finder/tests/console/imaging_plan_stops.rs:511-528` meet a run that outlives the 30 s
  wait: they check the calls, the ending and `current` null, and find the last `plan_ended` alert
  by kind, so US4's count and its alert change none of their answers.
- `crates/finder/tests/console/imaging_plan_stops.rs:331-351`, `:462-487` and `:490-508` call the
  console's Stop five seconds or more after `plan.stop(true)`, once `stop_run` has been asked: the
  reason `plan_stopped` stays under US4's rule.
- Every test that takes a lease, a frame, an abort or a stack stop builds no plan
  (`crates/finder/tests/console/imaging_abort_silent.rs`, `imaging_lease.rs` among them), but
  `crates/finder/tests/mcp/imaging_plan.rs`, which stops no stack: those answer as before.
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
   | US1 | 7.9 | 0.0 | 13.3 | 21.2 KB | 44 % |
   | US2 | 4.2 | 3.8 | 12.6 | 20.6 KB | 42 % |
   | US3 | 6.6 | 3.6 | 15.1 | 25.3 KB | 52 % |
   | US4 | 7.9 | 3.4 | 19.4 | 30.7 KB | 63 % |
   | US5 | 7.2 | 1.1 | 18.1 | 26.4 KB | 54 % |
   | US6 | 0.0 | 0.0 | 16.9 | 16.9 KB | 35 % |
   | US7 | 18.3 | 0.0 | 2.3 | 20.6 KB | 42 % |

   Every story is under 85 % of the line. US7's figure counts about 110 public items (the grade's
   98 and those this spec adds) at about 75 B of doc comment each.
2. **Flag, poll, yield, mark, write** (US1). Setting the flag takes no lock and nothing is awaited
   or written before the halt's first poll; the one yield comes after that poll and before the
   mark's write. Do not take the plan's lock before the first poll: US1-S3 holds that lock inside a
   blocked `disk()` and fails a Stop that waits for it. Do not write before the yield: US1-S4 reads
   the file as soon as GoTo's Stop count rises and fails a write made in the same poll.
3. **The Stop decides the reason only before the end steps** (US4). `begun` lives in `State` and is
   set in the lock in which `finish` calls `begin_ending`, before `stop_run`, and for a plan
   restored while `resting`; after it, 077 FR-020's "the reason already set stays" holds and
   US8-S5's `plan_stopped` stands. The file gains no key.
4. **A push is its own reason** (US3). `stopped` and `target_changed` keep `observer` and the rest.
   The push's rest is decided false in `begin_ending`, so the saved ending carries it across a
   restart (US3-S3), and its words are the push's. A push read in the end steps (D3) replaces the
   ending only before the rest step, only when it is set to rest and only with no Stop marked.
5. **Count the slow run once** (US4). At the 30 s mark the run is counted with the restart's
   arithmetic and `current` cleared, so its later ending is never read; the alert comes before
   Track off, the `plan_ended` alert after the end steps.
6. **`plan.rs` beside itself** (US1 with US3). US1 writes `Plan`'s fields and `Plan::start`'s
   clearing, `observer_stop` beside `observer_stopped`, the task's `stopped` and
   `finish_requested`, and `record_end`'s two reads of the mark
   (`crates/finder/src/imaging/plan.rs:1583-1587`); US3 writes the loop's observer branch, the
   constants at the top, `begin_ending`, the end steps' wait in `finish`, `EndPlan`, `RestOutcome`
   and `ending_message` (from `crates/finder/src/imaging/plan.rs:1620`). Neither reorders or
   reformats the other's places.
7. **README places.** US2 writes § MCP clients' get and start bullets
   (`crates/finder/README.md:276-287`), § API's rows (`crates/finder/README.md:492`,
   `crates/finder/README.md:510`, `crates/finder/README.md:519-521`) and § One holder
   (`crates/finder/README.md:1276`). US3 writes § An imaging plan's observer paragraph
   (`crates/finder/README.md:2537`) and its stops sentence (`crates/finder/README.md:2574`); US4,
   after US3, its rest, rest-choice, stops and restart paragraphs and keeps every text US3's and
   077's tests pin, each on one line.
8. **Test module lines.** US1 adds `mod imaging_plan_stop_first;` to
   `crates/finder/tests/motion/main.rs` after `mod imaging_plan_kept;` (rustfmt sorts the lines);
   US3, US4 and US7 one each to `crates/finder/tests/console/main.rs`, in alphabetical place, in
   that order. US2, US5 and US6 add their tests at the end of landed files and add no `mod` line.
9. **Words.** "imaging plan", "imaging run", "imaging camera", "finder camera", "scope node",
   "Track" and "GoTo" as the glossary has them; never "night plan", "schedule", "sequence", "job"
   or "queue" for the plan.
10. **No stand-in is pinned.** US3's tests read only the push's words and the two README texts it
    writes; US4 keeps them. US4's ending words are 077's (FR-023), which no later story changes.
    US5's `waiting_for_track` change reads no state US1 to US4 pin.
11. **The Given must hold** (REFINEMENT-GAPS, 077 US4-S6). Every "no X before" Then was run through
    077 FR-022's end steps: US4-S5's Track off waits for the 30 s mark; US5-S3's second run closes
    `M45`'s only span, so `M42` runs third and nothing ends the plan before the pause; US5-S4's
    second run stacks 80 s before its pause, so it saved a stack and still counts failed; US3-S6's
    push comes 5 s into a 20 s save, before Track off.
12. **The tool count** (REFINEMENT-GAPS, 077 FR-037). Every page that states a number of tools is
    in US5's writes: `README.md:93`, `docs/guide/quick-start.md:114`, `docs/guide/console.md:194`,
    and `docs/architecture.md`, which already says 54. US5-S9 reads them all.
13. **Every new module starts with `#![deny(missing_docs)]` on** (owner C1). This spec's tasks carry
    no blanket doc-comment rule (C3); US7 documents the plan module after the others have changed
    it, and the ~1,000 older undocumented items stay as they are (C2).
14. **Pins that pass before and after.** Some scenarios pin what 077 already does (tasks.md marks
    each): their tests pass on 077's code and on this spec's, and a builder never changes code to
    make one fail first.

## Risks

- **A restart in the Stop's window.** The console's Stop is on disk once the halt's first poll and
  one yield have passed. A console restart inside that window (a power cycle as Stop is pressed)
  reads the plan unmarked and carries it on: a running plan starts its next run about a minute
  later, an ending under way resumes at once. 077 wrote the mark before the halt; this spec puts
  the halt first, so that no disk ever delays it, and accepts this window.
- **A false push** (the open N10: a run's own centring read as a push) now ends the plan with the
  tube where it points and words to cap it, where 077 rested it. The field rule stands until N10's
  fix lands.
- **A run counted at 30 s may still be saving** while the rest moves, as 077 allowed; the alert now
  says so.
- **MCP clients that ended a plan with `set_stacking` off** now get the plan's words (D4); the
  three plan tools' descriptions say so.
- **Cites move** if 091 or another spec lands in `tests/console/main.rs` first: one `mod` line,
  re-anchored at the flip.

## Builders

No story carries a `persona:` line: the owner has not yet named this weekend's builder, which is
not a flip gate; the seat adds the lines before dispatch. The five-factor scores and tiers are in
the seat's draft and fold reports.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers D1 to D4 and D13, and approvals 1 to 12: met (2026-12-19, "Yes": each
   decision as recommended, every approval).
2. Cynical review round 1, folded: met (2026-12-19); 079's narrow review's D13 and notes, folded:
   met (2026-12-19).
3. 077 has landed: met (807a6c19).
4. The builder is not a flip gate: the owner has not named it yet, no story carries a `persona:`
   line, and the seat adds the lines before dispatch once the owner names it.

## Outside the factory

- **G4, the field rule** (the owner, 2026-12-19): no imaging plan runs, attended or not, until US1,
  US2 and US3 have landed and the field kit runs a binary built after them. 077's own rules still
  stand: no plan runs while nobody is at the scope until the N10 and N14 fixes have landed and the
  bench `kill -9` has passed. Checked: neither `crates/finder/README.md` (§ An imaging plan's
  "Nobody at the telescope" describes how the plan answers pauses, `crates/finder/README.md:2543`)
  nor `docs/safety-and-security.md` promises a plan may run unattended; US3's rewrite of the safety
  page's paragraph says what a restart moves by itself, and when.

## Where this spec meets 079 and 091

- **079** (the page, a draft on `main`, folded on its own branch) and this spec may land in either
  order: they write no file in common and no answer 079 copies changes; only 079's citations of
  console lines drift, and no judge reads them. 079 meets: the Abort refused while a plan runs (US2;
  079 hides the camera's Abort while a plan is active); the stack's stop refused (D4; 079 already
  hides its stack during a plan); the ending `pushed_away` and the alert kind `run_not_ended` (US3,
  US4), shown by their messages; Start on an ended plan answering `rest_at_end` true (US4); Start
  dropping the last night's alerts (D13, which 079's spec raised and this spec carries); the Track
  exception ending with the plan (US5, FR-015): 079 has no Track on offer of its own for a run
  waiting for Track, and while the plan is `resting` the header's Track control answers the 409
  with the plan's words; the README rows US2 fixes.
- **091** (the focus record, draft PR #622) writes focus and relation code and
  `crates/finder/tests/console/main.rs` (one `mod` line, `setup_optics_kept`, far from this spec's
  `imaging_plan_*` lines). Cross-spec order is advisory; whichever lands second re-anchors its line.

## Refinement Record

Drafted on 2026-12-19 against `main` at 807a6c19, review round 1 folded the same day on the same
commit; nothing built or run (§ What was read). Writes
come from the task text. Each story that first writes an existing file names the landed spec story
that last wrote it on `main` (`merge_order`; every such spec is in `depends_on_landed`). Later
stories of this spec that write a file an earlier one wrote follow it through their
`depends_on_merged` edges. Stories that build side by side and write one file name each other with
`disposition: concurrent`, matching spec.md § Work Graph's `concurrent_with`. Every choice the
record rests on is an owner decision or approval in spec.md, answered at the flip (2026-12-19).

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
        assertion: "with plan.view() holding the plan's lock inside a blocked disk() on a second thread, the halt is polled while disk() is still blocked; once observer_stop has answered the file holds stop_marked true."
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/motion/imaging_plan_stop_first.rs
        status: new
        disposition: add
        assertion: "POST /api/stop from a spawned task: when GoTo's stop_count() is first seen risen the file holds stop_marked false; the answer is 200 with stopped true and the file then holds true; the plan ends stopped, rested false, within 2 s of the run's ending."
        decision: "spec.md:US1-S4"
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
      - path: crates/finder/tests/console/imaging_abort_silent.rs
        status: new
        disposition: add
        assertion: "POST /api/imaging/abort answers 409 with the JSON error an imaging plan is running: stop it first, and the plan's state is still waiting."
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/imaging_abort_silent.rs
        status: new
        disposition: add
        assertion: "with a frame exposing under the imaging run's lease, POST /api/imaging/abort answers 409 with the plan's words and the frame is still exposing; Imaging::abort() then ends it aborted within 5 s."
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/imaging_abort_silent.rs
        status: new
        disposition: add
        assertion: "once POST /api/imaging/plan/stop with {'rest':false} has ended the plan, POST /api/imaging/abort answers 200 with the imaging view (passes before and after)."
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/console/imaging_abort_silent.rs
        status: new
        disposition: add
        assertion: "DELETE /api/imaging/stack answers 409 with the plan's words and the run is still stacking; once the plan has ended it no longer answers those words."
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/console/imaging_abort_silent.rs
        status: new
        disposition: add
        assertion: "MCP set_stacking {'on':false} answers a tool error with the plan's words and the run is still stacking; the three plan tools' descriptions hold set_stacking off is refused and not as does set_stacking off."
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/console/imaging_abort_silent.rs
        status: new
        disposition: add
        assertion: "the abort and DELETE /api/imaging/stack rows hold the plan's words; § One holder holds except while an imaging plan runs; the get and start bullets hold set_stacking off is refused; the start row holds its own targets, the stop row null; no table code span holds an unescaped |."
        decision: "spec.md:US2-S6"
    preserved_behavior:
      - "with no plan built, or the plan ready or ended, the abort and the stack's stop answer as before: imaging_abort_silent.rs's landed tests, imaging_lease.rs, imaging_control.rs, stack_camera.rs, calibration_darks.rs, imaging_solve.rs, imaging_preview_frames.rs, imaging_focus_aid.rs and mcp imaging.rs pass unchanged"
      - "the four plan rows keep the guard's words, free space and the by line, and the tool descriptions keep every word mcp imaging_plan.rs:166-185 reads: mcp imaging_plan:: passes unchanged"
      - "the run's own abort and stack stop are unchanged: motion imaging_run_stack:: and console imaging_run:: pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_abort_silent::"
        - "cargo nextest run -p finder --test mcp imaging_plan::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/imaging/routes.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/console/imaging_abort_silent.rs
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
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US6
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US6 last changed mcp/tools.rs (2799a1ca)"
      - path: crates/finder/README.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US11 last changed the README (7e1013f8)"
      - path: crates/finder/tests/console/imaging_abort_silent.rs
        other_spec: 043-imaging-abort-answers-in-time
        other_story: US1
        disposition: merge_order
        reason: "092 depends_on_landed 043, whose US1 wrote this test (2ae73c66)"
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
        assertion: "a restarted resting plan with reason pushed_away, rest decided false and track_off not done calls track_off and cooler_off alone within 60 s, ends pushed_away, and its message is exactly the push's words of US3-S1."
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
        assertion: ":177-178 pin the rest at dawn or after any ending but Stop and a push by hand, unless the plan is set not to rest and A console restarted before sunrise carries the plan on by itself: an ending under way goes on at once, its rest included, and a running plan starts its next run about a minute later; every other sentence kept (approval 3)"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/console/imaging_plan_push.rs
        status: new
        disposition: add
        assertion: "the README holds the plan ends with reason pushed_away after a line that is exactly ## An imaging plan; the safety page holds A push by hand also ends the plan with nothing moved and no longer (a push by hand included), and still holds the six pairing sentences."
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/console/imaging_plan_push.rs
        status: new
        disposition: add
        assertion: "a run ending pushed_away 5 s into its 20 s save at the night's end: by T + 30,008 the calls after the start are stop_run, track_off and cooler_off with no rest, ended.reason pushed_away and the push's exact words."
        decision: "spec.md:US3-S6"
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
        reason: "US1 writes Plan's flag, observer_stop, the task's stopped and finish_requested and record_end's reads; US3 the loop's observer branch, begin_ending, finish's wait, EndPlan, RestOutcome and the words (trap 6)"
      - path: crates/finder/README.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US11 last changed the README (7e1013f8)"
      - path: crates/finder/README.md
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US2
        disposition: concurrent
        reason: "US2 writes § MCP clients' bullets, § API's rows and § One holder; US3 § An imaging plan, over 1,000 lines on (trap 7)"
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
        assertion: "the exact night_end, refused and observer messages, each ending The telescope rests due north at 16°, with the cooler off (passes before and after)."
        decision: "spec.md:US4-S6"
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "with the rest azimuth 180 the calls end track_off, rest 16 180, cooler_off and the message holds due south at 16°; set not to rest with the cooler failing, the message ends exactly The plan was set not to rest the telescope: Track is off; the telescope was not moved. Cap the tube before sunrise. The cooler could not be turned off: no cooler answer."
        decision: "spec.md:US4-S7"
      - path: crates/finder/tests/console/imaging_plan_restart.rs
        status: existing
        disposition: replace
        assertion: ":288 and :476 also check the view's state is ended and plan.active() false beside the interrupted reason; nothing else changes (approval 4; passes before and after)"
        decision: "spec.md:US4-S8"
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "§ An imaging plan holds the four rule texts of US4-S9 and A plan whose console Stop was saved comes back ending with nothing moved and only the cooler turned off."
        decision: "spec.md:US4-S9"
      - path: crates/finder/tests/console/imaging_plan_endings.rs
        status: new
        disposition: add
        assertion: "a plan ended done with plan_ended and rest_failed alerts, set again with M42 and started: the set's view still holds the two alerts and the start's view holds no alert."
        decision: "spec.md:US4-S10"
      - path: crates/finder/tests/console/imaging_plan_run.rs
        status: existing
        disposition: replace
        assertion: ":365 the view Start answers holds no alert; :375 one alert after the second night's ending, not two; every count reset and the set's kept alerts (:387) still checked (approval 12)"
        decision: "spec.md:FR-023"
    preserved_behavior:
      - "once the end steps have begun the reason set stays: imaging_plan_stops.rs:331-351, :462-487 and :490-508 pass unchanged"
      - "a run outliving the 30 s wait: imaging_plan_stops.rs:450-459 and :511-528 pass unchanged (calls, ending and current null; the last plan_ended alert found by kind)"
      - "a ready plan's choice is kept by its start, and the words of 077 US9 with the cooler answering: imaging_plan_words:: passes as US3 left it"
      - "the plan file's format is unchanged (begun lives in memory): imaging_plan_restart:: passes with approval 4 alone"
      - "a list set again keeps the alerts and a restart keeps them: imaging_plan_run.rs:387 and imaging_plan_restart:: keep their checks"
      - "every README text US3's and 077's tests pin stays, each on one line"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan_endings:: imaging_plan_stops:: imaging_plan_restart:: imaging_plan_words:: imaging_plan_push:: imaging_plan_run::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/script.rs
      - crates/finder/README.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_plan_endings.rs
      - crates/finder/tests/console/imaging_plan_restart.rs
      - crates/finder/tests/console/imaging_plan_run.rs
    no_write_reason: ""
    shared_writes:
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
        reason: "US2 writes § MCP clients' bullets, § API's rows and § One holder; US4 § An imaging plan, after US3 (trap 7)"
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
        assertion: "fail, too_low with no stack, fail: no track_off before T + 719, one at T + 720 within 2 s, and by T + 723 the state is paused with a plan_paused alert (passes before and after)."
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/imaging_plan_failing.rs
        status: new
        disposition: add
        assertion: "a stop_run at T + 1,100 within 2 s; by T + 1,104 the state is paused with a plan_paused alert; M45's failures 1 and stacked_subs more than 0 (passes before and after)."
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
        assertion: "with the focus aid's lease held, start_imaging_plan {} answers the tool error the imaging camera is held by the focus aid with no warnings and the plan stays ready; with the lease dropped it answers started false with an imaging_focus warning (passes before and after)."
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
        assertion: "still_for_minute (:125-132) and its callers (:266, :522) read the axes once the stop has halted them and hold them within 0.1° on every 0.1 s sample until the plan has ended and for 60 s after; the plan's own stop without the rest first sets the azimuth axis moving (approval 9)"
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
        assertion: "two runnable items whose sets both fall after the night's end (A at T + 40,000, typed first; B at T + 35,000), night end T + 30,000: rule::next answers start item 0 (passes before and after)."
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
      - path: crates/finder/src/imaging/plan/store.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US7
        disposition: merge_order
        reason: "092 depends_on_landed 077, whose US7 last changed store.rs (1aab5c2f)"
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
