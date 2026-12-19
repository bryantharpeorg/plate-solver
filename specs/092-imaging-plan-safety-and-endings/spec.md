---
state: ready
depends_on_landed: ["038-track-follows-a-push", "043-imaging-abort-answers-in-time", "062-console-keeps-a-setup-checklist", "073-faults-stop-safely-and-say-so", "074-track-holds-the-imaging-camera-centre", "077-imaging-plan-runs-the-night"]
---
<!--
Drafted 2026-12-19 by a spec session started from the plate-solver operator seat, at the owner's
ask ("Your recs. Proceed", which settled every row of the decisions doc "Your calls after the 077
grading"; this is its row S1 plus C1), from the 2026-12-18 catch-up grading of spec 077: 077's
eleven stories merged with no factory judge, so a fresh grader read each one afterwards and listed
what it found, most serious first. Drafted against `main` at 807a6c19; every `path:line` here was
read there. Nothing was built or run: there is no probe build (the owner, 2026-12-04). The
safety stories come first (G1 to G3), then the owner's calls on how a plan ends (P1 to P3, T1),
then the smaller items, then C1 (the plan module's doc comments) last. Spec 091 (the focus
record) is drafted beside this one and writes no file this spec writes but
`crates/finder/tests/console/main.rs`. Spec 079 (the page) is a draft on `main`; either may land
first. Cynical review round 1 (0 blocker, 4 major, 11 minor) folded the same
day with the seat's decisions: the console's Stop sets a flag that takes no lock before its halt
(D1 rewritten, (c)); the console Stop scenario watches GoTo's Stop count; the mark is written
right after the halt's first poll; the safety page's restart sentence covers an ending under way;
the stack's stop is refused during a plan (D4) and a push read during the end steps cancels the
rest (D3); US2's tests move into the 043 abort tests. Amended the same evening from 079's
narrow review (round 2, findings 1, 3 and 4): D13 (Start drops the alerts of the plan's last
night) and the notes on where this spec meets 079. Flipped to `ready` on 2026-12-19 at the owner's word
(D1 to D4 and D13 as recommended, every approval), on `main` at 807a6c19; the builder is not yet
named and is not a flip gate. Nothing was built or run.
-->
# Feature Specification: The Imaging Plan's Safety Gates and Endings

**Feature Branch**: `092-imaging-plan-safety-and-endings`

**Created**: 2026-12-19

**Status**: Draft

**Input**: Spec 077 gave the console an imaging plan that runs imaging runs through the night and
rests the telescope at dawn. It merged with no factory judge; the catch-up grading read every
story at 7e1013f8 and found three safety gaps (the console's Stop writes a file before it halts
the mount, the camera's Abort can end the plan's sub, and a push by hand ends the plan with a
slew), four owner calls on how a plan ends, smaller gaps in behaviour, tests and docs, and 98
public items in the plan's files with no doc comment. The owner agreed every recommendation on
2026-12-19. This spec closes those gaps, safety first. No plan runs, attended or not, until the
safety stories have landed (G4, plan.md § Outside the factory).

## Clarifications

### Session 2026-12-19 (the owner's calls on the grading, decisions doc "Your calls after the 077 grading")

- Q: G1, the console's Stop and the plan file? → A: Stop marks the plan stopped in memory, halts
  the mount, then saves the plan file. Today `api::stop` calls `Plan::observer_stopped()`
  (`crates/finder/src/api.rs:1558-1563`), which writes the file under the plan's lock
  (`crates/finder/src/imaging/plan.rs:771-778`) with a full temporary write, `sync_all` and a
  rename (`crates/finder/src/imaging/plan/store.rs:352-377`), before `api::halt` runs; on a card
  busy with a stack's writes that delays the halt. The mark itself takes the plan's lock, which every
  save holds across that write and every view across a `statvfs` of the imaging folder
  (`crates/finder/src/imaging/plan.rs:828`, `crates/finder/src/imaging/plan/console.rs:258`), so the
  Stop must not wait on that lock either (D1).
- Q: G2, the imaging camera's Abort during a plan? → A: Refused while a plan runs, with the plan's
  words `an imaging plan is running: stop it first`. `POST /api/imaging/abort`
  (`crates/finder/src/imaging/routes.rs:270-280`) calls `Imaging::abort`
  (`crates/finder/src/imaging/mod.rs:921`) with no check, so a page or client Abort can end the
  plan's sub. The plan's own run still aborts (its parts call `Imaging::abort` directly,
  `crates/finder/src/imaging/run/console.rs:463`). Stop stays the way to end a plan. No MCP tool
  aborts an exposure (the router's 54 tools hold none). The stack's own stop, `DELETE
  /api/imaging/stack` and MCP `set_stacking` off, also aborts the sub in flight
  (`crates/finder/src/imaging/stack/service.rs:650-652`): 077 made it the observer's act, ending
  the plan with the rest; owner decision D4.
- Q: G3, a push by hand? → A: It ends the plan without the rest move: Track off, the cooler off,
  nothing moved, and an alert `The plan ended because the telescope was pushed by hand. It has
  not been rested: cap it before sunrise.` A push means someone is at the telescope, and a slew
  would move it next to them. Today an unasked `pushed_away` ends the plan `observer` and then
  rests it (`crates/finder/src/imaging/plan.rs:487-492`, `crates/finder/src/imaging/plan.rs:1416-1427`).
- Q: G4? → A: A field rule, not code: no plan runs, attended or not, until G1 to G3 have landed
  (plan.md § Outside the factory). The README and the safety page promise nothing else.
- Q: P1, the console's Stop and the plan's own stop together? → A: The plan ends `stopped`, in
  either order. Today `Plan::stop` fixes its ending at once (`crates/finder/src/imaging/plan.rs:754-767`),
  and `begin_ending` keeps the first ending (`crates/finder/src/imaging/plan.rs:439-451`), so a
  Stop in the same poll ends `plan_stopped`.
- Q: P2, Start on last night's ended plan? → A: It turns the rest choice back on, as a list set on
  an ended plan does. Today `Plan::start` copies the ended plan's choice
  (`crates/finder/src/imaging/plan.rs:723`).
- Q: P3, the rest and the cooler both fail? → A: The `rest_failed` alert carries both sentences.
  Today it carries the rest's alone (`crates/finder/src/imaging/plan.rs:1589`).
- Q: T1, a run that has not ended within the 30 s wait? → A: Keep the wait; then raise an alert
  and count the run. Today it is dropped without a word (`crates/finder/src/imaging/plan.rs:1597`).
- Q: The smaller items? → A: Group them into stories after the safety ones; drop any a scenario
  cannot pin (below).
- Q: C1 to C3, doc comments? → A: Document the plan module (`crates/finder/src/imaging/plan.rs`
  and `crates/finder/src/imaging/plan/`) and deny `missing_docs` for that module alone, without
  touching `Cargo.toml` (the owner's file); every new module starts with it on (plan.md § Plan
  traps). This spec's tasks carry no blanket doc-comment rule; the ~1,000 older undocumented
  items stay as they are.

### Session 2026-12-19 (the code, and what the drafting session decided as plain consequences)

- Q: What reason does a push end with? → A: Its own, `pushed_away`, the run's ending's word, so
  that its words can be its own. Under `observer` with the rest decided false, the end steps would
  say the plan was set not to rest the telescope, as a restart resuming the saved ending would too
  (`crates/finder/src/imaging/plan.rs:1474-1479`). `stopped` and `target_changed` still end
  `observer` with the rest.
- Q: What does the 30 s wait's alert say, and what does counting the run mean? → A: A
  `run_not_ended` alert, `The imaging run on <name> had not ended 30 s after it was stopped: the
  plan counted it and went on.`; the run counts as a console restart counts an interrupted run
  (077 FR-035): one run, not failed, its stacking time since `stacking_since` and its stacked subs
  at that moment. The run's later ending is not read again.
- Q: A refused go anyway (grade US4 #4)? → A: An alert with the refusal's words, asked once per
  pause as today. The console refuses go anyway only once the pause is over
  (`Runner::resume`, `crates/finder/src/imaging/run.rs:874-890`: no run, or not paused), so the
  alert records the refusal; nothing is retried.
- Q: A rest's `done` arming Track outside a plan (grade US2 #2)? → A: Only the plan's parts call
  `GoTo::rest` (`crates/finder/src/imaging/plan/console.rs:193-201`), and inside a plan the guard
  refuses Track on but for a run waiting for it. That exception now holds only while the plan
  runs, not while it is ending (FR-015), so no Track on can arm during a rest.
- Q: The guard on the centring (grade US10 #3)? → A: Pinned for every other start; the centring
  (`POST /api/imaging/centre`, MCP `centre`) checks its fresh imaging solve before it reaches the
  guard (`crates/finder/src/centre.rs`), so on a plan with no solved frame it answers its own
  words first. That is 077's order (FR-030 guards `start_motion`), unchanged; a centring that
  passes its checks meets the guard.
- Q: Dropped, because no scenario can pin them? → A: (1) The focus-pause and Track-wait clocks
  "restarting after a console restart" (grade US4 #5): the imaging run keeps no state across a
  restart (`crates/finder/src/imaging/run.rs` has no restore), so the plan restarts with no run
  in progress, and a later pause belongs to a new run: its alert is a new one, not a repeat. (2)
  The narrow GoTo Stop race's words (grade US2 #1): a Stop between `start_request`'s last count
  check and `busy` set is a window of a few lines with no await on another thread; no rig can
  place a Stop inside it, and nothing moves either way.
- Q: When is the console's Stop on disk? → A: Right after the halt's first poll, by which the
  mount's StopAll and Track's stop have been sent (`crates/finder/src/goto.rs:1271`,
  `crates/finder/src/session.rs:1588`), and one yield to the runtime so they go out before the
  write. A console restart in that window carries the plan on (plan.md § Risks).
- Q: Does the end steps' bookkeeping go in the plan file? → A: No: whether the end steps have
  begun is kept in memory, set as they begin and set again for a plan restored while `resting`.
- Q: The plan file's writes and the Stop? → A: Owner decision D1.
- Q: The words of a plan set not to rest whose cooler failed? → A: Owner decision D2.
- Q: A push read during the end steps? → A: Owner decision D3.
- Q: The stack's stop while a plan runs? → A: Owner decision D4.
- Q: Alerts across nights (079's review, round 2)? → A: Owner decision D13, numbered as 079's spec
  numbers it.

## Owner decisions

The owner settled G1 to G4, P1 to P3, T1 and C1 to C3 on 2026-12-19. The code and review round 1
raised four more, and 079's review at its re-anchor a fifth, D13, which lands here; each has a
recommendation, and this spec is written to each recommendation. The owner answered all five on
2026-12-19 ("Yes"), each as recommended.

1. **D1: how does the console's Stop avoid every wait on the plan's lock?** (US1; FR-001.) The
   mark takes the plan's lock (a std mutex, which is not fair). Every save holds it across a
   temporary write, `sync_all` and a rename (`crates/finder/src/imaging/plan/store.rs:352-377`),
   at each change of state and every 60 s while any run is current
   (`crates/finder/src/imaging/plan/store.rs:339`); every view holds it across `disk()`, a
   `statvfs` of the imaging folder (`crates/finder/src/imaging/plan.rs:828`,
   `crates/finder/src/imaging/plan/console.rs:258`), and the page (079) asks for the view every
   second. Neither has a time bound: an fsync behind a stack's dirty data, or a `statvfs` on a
   stalled disk, holds the lock as long as it takes. (a) Leave it, stating that bound: a Stop can
   wait as long as one save or one view takes. (b) Take every write and `disk()` out of the lock:
   copy the record under the lock and write it after, newest last; read `disk()` before the lock;
   a `store.rs` change and a slow-write seam. (c) **A Stop flag in `Plan` that takes no lock (an
   atomic), set before the halt and read beside the mark wherever the plan reads the mark (the
   loop's check, the end steps' check and the ending's commit); the mark under the lock and the
   write come after the halt's first poll.** **Recommendation: (c).** It removes every wait on
   the lock from the Stop's path with no `store.rs` change, and the loop sees the Stop as soon as
   the flag is set. **Owner's answer (2026-12-19): (c).**
2. **D2: the words of a plan set not to rest whose cooler failed.** (US4; FR-011.) 077 FR-023 adds
   `The cooler could not be turned off: <words>.` after `The plan was set not to rest the
   telescope: Track and the cooler are off, and the telescope was not moved. Cap the tube before
   sunrise.`, so one message says the cooler is off and could not be turned off. (a) **With the
   cooler failed, the first sentence says `Track is off; the telescope was not moved.`, the words
   the plan's own stop without the rest already uses (`crates/finder/src/imaging/plan.rs:1657`);
   with it off, the words stay as they are.** (b) Keep 077's words. **Recommendation: (a).** 078
   will send these words to the phone; they should not contradict themselves, and one state
   should have one wording. **Owner's answer (2026-12-19): (a).**
3. **D3: a push read during the end steps.** (US3; FR-005.) The plan sees a push only when the run
   reports it, and a run it has asked to stop can still end `pushed_away` while it saves. (a) **One
   rule by G3's reason: a `pushed_away` run read before the rest step of an ending set to rest,
   asked or not, and with no console Stop, cancels the rest: the ending becomes `pushed_away`,
   with Track off, the cooler off and the same words.** (b) The rest goes on once the end steps
   have begun. **Recommendation: (a).** Someone is at the telescope whenever a push is read.
   **Owner's answer (2026-12-19): (a).**
4. **D4: the stack's stop while a plan runs.** (US2; FR-022.) `DELETE /api/imaging/stack` and MCP
   `set_stacking` off reach `Imaging::abort` (`crates/finder/src/imaging/stack/service.rs:650-652`),
   killing the plan's sub and ending the plan with the rest slew as the observer's act (077
   FR-016, FR-033). (a) **Refuse both while a plan is `waiting`, `running`, `paused` or `resting`,
   with G2's words `an imaging plan is running: stop it first`, by G2's own reason: any abort can
   kill the plan's sub, and the console's Stop and the plan's own stop end a plan.** The page (079)
   already hides its stack during a plan. (b) Keep 077's observer act and say so.
   **Recommendation: (a).** It changes the descriptions of three MCP tools, which named
   `set_stacking` off as a way to end a plan. **Owner's answer (2026-12-19): (a).**
5. **D13: does the page's `Alerts` show earlier nights' alerts?** (US4; FR-023; 079 FR-017.) 077
   keeps a plan's alerts when its list is set again and when it starts, and drops them only when
   the list is emptied (`crates/finder/src/imaging/plan.rs:680-692`,
   `crates/finder/src/imaging/plan.rs:722-725`; 077 FR-018: appended, never removed). The page (079)
   lists every one, newest first, with its time and no date, so from the second night last night's
   `plan_ended` and `rest_failed` sit under tonight's plan. (a) Keep: every kept alert shows; last
   night's rest failure can show under tonight's rested plan; no cost. (b) **Tonight only, at the
   console: Start drops the carried alerts (one line in `Plan::start`, beside P2's re-arm of the
   rest choice), so 077 FR-018's "never removed" becomes "kept until the next start"; 079 changes
   one sentence of its plan. 078, when it is drafted, must then push each alert as it is added.**
   (c) Tonight only, on the page: a `started_at` key in the view and 079 keeping only alerts at or
   after it; a time window on the page alone fails, since an interrupted ending is stamped at the
   restart, at any hour (`crates/finder/src/imaging/plan.rs:585-605`). **Recommendation: (b).**
   **Owner's answer (2026-12-19): (b).**

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following; the owner approved
approvals 1 to 12 on 2026-12-19. Each changes a
test 077 landed, keeping what it checks; line cites are at 807a6c19. No golden, recorded fixture,
`scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or
`Cargo.lock` changes; no proto changes; no MCP tool is added and none changes its arguments. The descriptions of
`get_imaging_plan`, `start_imaging_plan` and `stop_imaging_plan` change by D4 (a): `set_stacking`
off is refused while a plan runs.

1. **A push no longer ends `observer`** (US3, G3): `crates/finder/tests/console/imaging_plan_run.rs:276`
   loops over `stopped` and `target_changed` only; `pushed_away` is US3-S1's, with its new
   ending. The test still checks that an unasked stop or change of target ends the plan
   `observer`, rests it and counts the run.
2. **The README's stop sentence and its heading** (US3): `crates/finder/tests/console/imaging_plan_words.rs:34`
   reads `Only the console's Stop, a push by hand, or the plan's own stop without the rest, ends
   a plan set to rest with nothing moved`; `crates/finder/tests/console/imaging_plan_words.rs:227`
   finds `## An imaging plan` on a line of its own at level 2 (grade US9 S3). The test still
   checks that § An imaging plan is the last section, after the field checklist, with its texts.
3. **The safety page's sentences** (US3): `crates/finder/tests/motion/imaging_plan_kept.rs:177-178`
   pin `the rest at dawn or after any ending but Stop and a push by hand, unless the plan is set
   not to rest` and `A console restarted before sunrise carries the plan on by itself: an ending under
   way goes on at once, its rest included, and a running plan starts its next run about a minute
   later` (grade US11 #1: the bare `the carry-on after a console
   restart` passed whatever sentence held it). The test still checks what a running plan moves.
4. **A restart after sunrise comes up ended** (US4; grade US7 S7): beside the reason checks at
   `crates/finder/tests/console/imaging_plan_restart.rs:288` and
   `crates/finder/tests/console/imaging_plan_restart.rs:476`, the view's `state` is `ended` and
   `plan.active()` is false. Nothing it checked is dropped.
5. **The breaker's last retry** (US5; grade US4 #2): after
   `crates/finder/tests/console/imaging_plan_failing.rs:291-299`, `ended.at` is P + 5,700 within
   2 s and the `track_off` calls fall at P, P + 1,200, P + 2,100, P + 3,000, P + 3,900, P + 4,800
   and P + 5,700, each within 2 s. Nothing it checked is dropped.
6. **A real tracker pause in US8-S4** (US5; grade US8 #1): `crates/finder/tests/console/imaging_plan_stops.rs:312-329`
   scripts the run with `Scripted::TrackerPause` instead of the wrapper's flag, and the flag,
   then unused, leaves the wrapper (`crates/finder/tests/console/imaging_plan_stops.rs:32`,
   `crates/finder/tests/console/imaging_plan_stops.rs:81`,
   `crates/finder/tests/console/imaging_plan_stops.rs:162`). The test still checks that
   `waiting_for_track` holds only for the current run paused by the tracker with Track off.
7. **The rest after a stopped GoTo** (US6; grade US2 S7):
   `crates/finder/tests/motion/goto/rest.rs:200-215` sends Stop 2 s after `POST /api/goto` and
   checks that an axis still moves when the rest is asked. The test still checks that the rest
   waits for still axes and lands at 16°.
8. **The plan sets the session's target** (US6; grade US5 #2): beside
   `crates/finder/tests/motion/imaging_plan.rs:225`, the plan's current target is `M45` and the
   session's target `M45`, not the rig's own `M42`. Nothing it checked is dropped.
9. **Stillness from the Stop** (US6; grade US5 #1): `still_for_minute`
   (`crates/finder/tests/motion/imaging_plan.rs:125-132`) and its callers
   (`crates/finder/tests/motion/imaging_plan.rs:266`, `crates/finder/tests/motion/imaging_plan.rs:522`)
   read the axes once the stop has halted them and hold them within 0.1° on every 0.1 s sample
   until the plan has ended and for 60 s after; the plan's own stop without the rest
   (`crates/finder/tests/motion/imaging_plan.rs:505-525`) first sets an axis moving, as the
   console Stop's test does (`crates/finder/tests/motion/imaging_plan.rs:257`). The tests still
   check that nothing moves.
10. **Track on for a run waiting for it answers 200** (US6; grade US10 #4):
    `crates/finder/tests/motion/imaging_plan_guard.rs:185` accepts 200 only, and the session's
    Track then is not `off`. The test still checks the guard's words are not the answer.
11. **New tests at the end of six landed test files** (US2, US5, US6), no existing check changed:
    `crates/finder/tests/console/imaging_abort_silent.rs`,
    `crates/finder/tests/console/imaging_plan_failing.rs`,
    `crates/finder/tests/console/imaging_plan_stops.rs`, `crates/finder/tests/mcp/imaging_plan.rs`,
    `crates/finder/tests/motion/imaging_plan_guard.rs` and
    `crates/finder/tests/console/imaging_plan_rule.rs`.
12. **Start drops last night's alerts** (US4; D13 (b)): in 077 US3-S10's test,
    `crates/finder/tests/console/imaging_plan_run.rs:365` checks that the view Start answers has no
    alerts, and `crates/finder/tests/console/imaging_plan_run.rs:375` that one alert follows the
    second night's ending, not two. The test still checks that Start resets every count, and that a
    list set again keeps the alerts (`crates/finder/tests/console/imaging_plan_run.rs:387`).

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions, as 077's do.

- **The gate commands.** Every scenario runs in `cargo nextest run`. No scenario needs hardware
  or a network, and no test downloads anything or writes outside its scratch folder.
- **T** is console Unix time 1,768,528,800, the start every finder rig in `crates/finder/tests`
  uses.
- **The plan rig** is `Plan::new(script.steps(), clock)` over
  `finder::imaging::plan::script::Script` in a paused tokio runtime with `clock` a
  `ConsoleClock(VirtualClock::new(T))`, as 077's tests build it: its night ends at T + 30,000 and
  sunrise is at T + 34,000, its lowest altitude is 16° and its rest azimuth 0°, and each target
  named is a time share of 3,600 s that keeps its subs, with the one span (T − 3,600, T + 50,000),
  unless the scenario says otherwise. Given a file, it is `Plan::with_file` on
  `imaging-plan.json` in a scratch folder.
- **The console rig** is `crate::support::goto::Rig::new(T, 40.0, 120.0, true)` after
  `rig.sync()`, given an imaging folder in a scratch folder (`with_imaging`), the run's parts
  from `finder::imaging::run::script::Script` (`with_imaging_run_steps`) and the console's plan
  (`with_imaging_plan`, or `with_imaging_plan_file` on a scratch state folder), with a router built
  on it; MCP calls go through `crate::support::mcp::app(state, "127.0.0.1")`.
- **The abort rig** (US2) is the console of `crates/finder/tests/console/imaging_abort_silent.rs`'s
  tests (a simulated scope node with its imaging camera, the site 40°, −75°), given the run's parts
  from `finder::imaging::run::script::Script` and the console's plan, with an MCP router on it.
- **Oracles.** Literal times, words and shares chosen in each scenario; the plan script's
  recorded calls; the simulator's own mount; the plan file's JSON; README, docs and source text;
  the tools the MCP router lists. No expected value comes from the code under test.

### User Story 1 - The console's Stop halts the mount before it writes the plan file (Priority: P1)

As the observer at the telescope, I want Stop to halt the mount at once, with the plan's file
written after, so that a slow disk never delays the halt.

**Why this priority**: G1, the first safety gate: a Stop pressed with someone at the telescope must
not wait on a disk.

**Independent Test**: `crates/finder/tests/motion/imaging_plan_stop_first.rs`, new, under `cargo
nextest run` (`--test motion imaging_plan_stop_first::`).

**Acceptance Scenarios**:

1. **Given** the plan rig given a file, with `M42` started at T and a scripted run that stacks from
   120 s after its start until stopped, **When** at T + 200 `plan.observer_stop(halt)` is called
   with a `halt` that first reads the file's `stop_marked`, then ends the scripted run
   (`end_run("stopped", true)`) and sleeps 5 s, **Then** the `stop_marked` the halt read first is
   false; once `observer_stop` has answered the file holds `stop_marked` true; and the view's
   `ended.reason` is `stopped`, `ended.rested` false, and the only call after the start is
   `cooler_off`.
2. **Given** the plan rig given a file, with `M42` started at T and a scripted run that stacks
   until stopped, **When** at T + 200 `plan.observer_stop(halt)` is called with a `halt` that
   awaits nothing, and the file is read straight after it answers with no other await, **Then**
   the file holds `stop_marked` true.
3. **Given** the plan rig given a file over parts whose `disk()` blocks until it is released (5 s
   at most on the wall clock) and otherwise answer as the plan script does, with `M42` running and
   `plan.view()` called on a second thread so that it holds the plan's lock inside `disk()`,
   **When** `plan.observer_stop(halt)` is called with a `halt` that records whether `disk()` is
   still blocked and then releases it, **Then** the halt recorded `disk()` still blocked, and once
   `observer_stop` has answered the file holds `stop_marked` true.
4. **Given** the console rig on a scratch state folder (`with_imaging_plan_file`) with a plan of
   `M42` (3,600 s) and `M45` (until set) started and its run stacking, **When** `POST /api/stop`
   is sent from a spawned task, **Then** when GoTo's `stop_count()` is first seen to have risen
   the plan file still holds `stop_marked` false; the request answers 200 with `stopped` true; the
   file holds `stop_marked` true when the answer arrives; and once the run's script reports the run
   ended `stopped`, the plan's `ended.reason` is `stopped` and `ended.rested` false within 2 s.

---

### User Story 2 - No Abort or stack stop can end the plan's sub (Priority: P1)

As the observer, I want the camera's Abort and the stack's stop refused while a plan runs, so that a
press on the page or a client cannot end the plan's run behind its back; Stop ends the plan.

**Why this priority**: G2 and D4: the plan owns the imaging camera (077 FR-039), and the Abort and
the stack's stop were the doors left open.

**Independent Test**: new tests at the end of `crates/finder/tests/console/imaging_abort_silent.rs`,
under `cargo nextest run` (`--test console imaging_abort_silent::`).

**Acceptance Scenarios**:

1. **Given** the abort rig with a plan of `M3` (a time share of 3,600 s; `M3` is under 16° at T)
   started, so the plan's state is `waiting` with no run, **When** `POST /api/imaging/abort` is
   sent with no body, **Then** it answers 409 with the JSON `error` `an imaging plan is running:
   stop it first`, and the plan's state is still `waiting`.
2. **Given** the abort rig with a plan of `M42` (3,600 s) and `M45` (until set) started, its run's
   script stacking, and an imaging frame `exposing` under a lease held for `the imaging run` (the
   holder the plan lets through), **When** `POST /api/imaging/abort` is sent, **Then** it answers
   409 with the JSON `error` `an imaging plan is running: stop it first` and the frame is still
   `exposing`; and the run's own abort, `Imaging::abort()` (as
   `crates/finder/src/imaging/run/console.rs:463` calls it), then ends the frame `aborted` within
   5 s.
3. **Given** the abort rig with the plan of S1 started and then ended by `POST
   /api/imaging/plan/stop` with `{"rest":false}`, **When** `POST /api/imaging/abort` is sent,
   **Then** it answers 200 with the imaging view.
4. **Given** the abort rig with the plan of S2 started and its run's script stacking, **When**
   `DELETE /api/imaging/stack` is sent, **Then** it answers 409 with the JSON `error` `an imaging
   plan is running: stop it first` and the plan's run is still `stacking`; and once the plan has
   ended by `POST /api/imaging/plan/stop` with `{"rest":false}`, `DELETE /api/imaging/stack` no
   longer answers those words.
5. **Given** the abort rig with the plan of S2 started and its run's script stacking, **When** MCP
   `set_stacking` is called with `{"on":false}`, **Then** it answers a tool error `an imaging plan
   is running: stop it first` and the plan's run is still `stacking`; and MCP `tools/list` gives
   `get_imaging_plan`, `start_imaging_plan` and `stop_imaging_plan` descriptions that each hold
   `set_stacking off is refused` and not `as does set_stacking off`.
6. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** the rows
   `| \`POST /api/imaging/abort\` |` and `| \`DELETE /api/imaging/stack\` |` each hold `an imaging
   plan is running: stop it first`; § One holder's paragraph holds `except while an imaging plan
   runs`; the bullets of `get_imaging_plan` and `start_imaging_plan` hold `` `set_stacking` off is
   refused``; the row of `POST /api/imaging/plan/start` holds `its own targets` and not `the
   session's targets`; the row of `POST /api/imaging/plan/stop` holds `null` when no plan is set;
   and no line of the file that begins with `|` holds a `|` inside a code span that is not written
   `\|`.

---

### User Story 3 - A push by hand ends the plan with nothing moved (Priority: P1)

As the observer at the telescope, I want a push by hand to end the plan without the rest move, so
that the telescope never slews next to me.

**Why this priority**: G3: a push means someone is at the telescope.

**Independent Test**: `crates/finder/tests/console/imaging_plan_push.rs`, new, under `cargo nextest
run` (`--test console imaging_plan_push::`).

**Acceptance Scenarios**:

1. **Given** the plan rig with `M42` started at T and a scripted run that stacks from 120 s after
   its start until stopped (one sub per 10 s), **When** at T + 1,000 the run ends `pushed_away`
   (`end_run("pushed_away", true)`) with no call of `plan.observer_stopped()`, **Then** by
   T + 1,002 `ended.reason` is `pushed_away`; the calls after the start are `track_off` and
   `cooler_off` alone, with no `rest`; `ended.rested` is false; `ended.message` is exactly `The
   plan ended because the telescope was pushed by hand. It has not been rested: cap it before
   sunrise.`; the last alert is a `plan_ended` alert with that message; and `M42`'s `stacked_s`
   is 880 within 2 and its `failures` 0, each proven by a committed test.
2. **Given** the plan of S1 with `plan.set_rest_at_end(false)` called before the start and the
   script's cooler set to fail with `no cooler answer`, **When** the run ends `pushed_away` at
   T + 1,000, **Then** the calls after the start are `track_off` and `cooler_off` alone and
   `ended.message` is exactly `The plan ended because the telescope was pushed by hand. It has not
   been rested: cap it before sunrise. The cooler could not be turned off: no cooler answer.`,
   each proven by a committed test.
3. **Given** a file whose plan was `resting` with reason `pushed_away`, its rest decided false as
   its end steps began and `track_off` not yet done, **When** a plan rig is built on it,
   **Then** within 60 s the calls are `track_off` and `cooler_off` alone, `ended.reason` is
   `pushed_away` and `ended.message` is exactly `The plan ended because the telescope was pushed
   by hand. It has not been rested: cap it before sunrise.`, each proven by a committed test.
4. **Given** the plan rig running a scripted run, **When** the run ends `stopped`, and on a second
   rig `target_changed`, each with no call of `plan.observer_stopped()`, **Then** each plan's
   `ended.reason` is `observer` and its calls end `track_off`, `rest 16 0`, `cooler_off`.
5. **Given** `crates/finder/README.md` and `docs/safety-and-security.md`, **When** a committed test
   reads them, **Then** the README holds, after a line that is exactly `## An imaging plan`, the
   texts `the plan ends with reason \`pushed_away\`` and `Only the console's Stop, a push by
   hand, or the plan's own stop without the rest, ends a plan set to rest with nothing moved`;
   and the safety page holds `the rest at dawn or after any ending but Stop and a push by hand,
   unless the plan is set not to rest`, `A console restarted before sunrise carries the plan on by
   itself: an ending under way goes on at once, its rest included, and a running plan starts its
   next run about a minute later` and `A push by hand also ends the plan
   with nothing moved`, no longer holds `(a push by hand included)`, and still holds the six
   sentences `crates/finder/tests/console/pairing_docs.rs:120-128` pins, each proven by a
   committed test.
6. **Given** the plan rig with `M42` an until-set share and a scripted run that stacks from 120 s
   after its start until stopped and ends 20 s after `stop_run` (`set_save_delay(20.0)`), **When**
   the night ends at T + 30,000 and at T + 30,005, while the run saves, the run ends `pushed_away`
   (`end_run("pushed_away", true)`), **Then** by T + 30,008 the calls after the start are
   `stop_run`, `track_off` and `cooler_off`, with no `rest`; `ended.reason` is `pushed_away`; and
   `ended.message` is exactly `The plan ended because the telescope was pushed by hand. It has not
   been rested: cap it before sunrise.`, each proven by a committed test.

---

### User Story 4 - How a plan ends: the two stops, the rest choice, both failures and a slow run (Priority: P2)

As the observer, I want the plan to end the way I chose: my Stop wins over the plan's own stop
when they come together, last night's plan starts resting again, an alert says everything that
failed, and a run that will not end is counted and named.

**Why this priority**: the owner's calls P1, P2, P3 and T1, and the words 078 will send.

**Independent Test**: `crates/finder/tests/console/imaging_plan_endings.rs`, new, under `cargo
nextest run` (`--test console imaging_plan_endings::`).

**Acceptance Scenarios**:

1. **Given** the plan rig with `M45` (a time share of 1,800 s) started at T and a scripted run that
   stacks from 120 s after its start until stopped, **When** at T + 122 `plan.stop(true)` is
   called and then `plan.observer_stopped()` with no await between them, and the script ends the
   run (`end_run("stopped", true)`) at T + 132, **Then** `ended.reason` is `stopped`,
   `ended.message` is exactly `Stop: the imaging plan ended and moved nothing. Cap the tube before
   sunrise.`, `ended.rested` is false, and the only call after the start is `cooler_off`, made at
   T + 132 or later.
2. **Given** the plan of S1, **When** at T + 122 `plan.observer_stopped()` is called and then
   `plan.stop(true)` with no await between them, and the script ends the run at T + 132,
   **Then** `plan.stop(true)` answers a view whose state is `resting`, `ended.reason` is
   `stopped`, `ended.rested` is false, and the only call after the start is `cooler_off`.
3. **Given** the plan rig with `M42` an until-set share, `plan.set_rest_at_end(false)` called, the
   plan started at T with a scripted run that stacks until stopped and ended by `plan.stop(false)`
   at T + 122, **When** with a second such scripted run queued `plan.start` is called again,
   **Then** the view it answers holds `rest_at_end` true; and by T + 30,002 the calls after the
   second start are `stop_run`, `track_off`, `rest 16 0` and `cooler_off`, and `ended.rested` is
   true.
4. **Given** the plan rig whose rest is scripted to fail with `Sun is up` and whose cooler fails
   with `no cooler answer`, and a scripted run that stacks from 120 s for 3,600 s and ends
   `duration_limit` with a saved stack, **When** a plan of `M42` ends `done`, **Then** the
   `rest_failed` alert's message is exactly `The rest move failed: Sun is up. Cap the tube before
   sunrise. The cooler could not be turned off: no cooler answer.`, it follows the `plan_ended`
   alert, and `ended.message` ends with that same text.
5. **Given** the plan rig with `M42` an until-set share and a scripted run that stacks from 120 s
   after its start until stopped and ends 40 s after `stop_run` (`set_save_delay(40.0)`),
   **When** the night ends at T + 30,000, **Then** `stop_run` is called at T + 30,000 within
   2 s; no `track_off` call is made before T + 30,029, one is made at T + 30,030 within 2 s, and
   `rest 16 0` and `cooler_off` follow it; the view's alerts hold, before the `plan_ended` alert, a
   `run_not_ended` alert at T + 30,030 within 2 s whose message is exactly `The imaging run on M42
   had not ended 30 s after it was stopped: the plan counted it and went on.`; `M42`'s `runs` is
   1 and its `stacked_s` 29,910 within 2; and at T + 30,100 its `runs` is still 1 and its
   `stacked_s` still 29,910 within 2.
6. **Given** the plan rig, **When** a plan of `M42` (until set, a scripted run stacking until
   stopped) reaches the night's end with its rest made, **Then** `ended.message` is exactly
   `Astronomical dawn: the imaging plan ended. The telescope rests due north at 16°, with the
   cooler off.`; with its first start refused with `the imaging camera is not ready` it is exactly
   `The next imaging run was refused: the imaging camera is not ready. The imaging plan ended. The
   telescope rests due north at 16°, with the cooler off.`; and with its run ending `stopped` at
   T + 1,000 unasked it is exactly `The imaging run ended stopped, which the imaging plan did not
   ask for: the imaging plan ended. The telescope rests due north at 16°, with the cooler off.`
7. **Given** the plan rig with the script's rest azimuth set to 180° (`set_rest_az(180.0)`) and a
   scripted run that ends `duration_limit` with a saved stack after 3,600 s, **When** a plan of
   `M42` ends `done`, **Then** the calls end `track_off`, `rest 16 180`, `cooler_off` and
   `ended.message` holds `The telescope rests due south at 16°, with the cooler off.`; and with
   the azimuth 0°, `plan.set_rest_at_end(false)` and the cooler failing with `no cooler answer`,
   `ended.message` ends exactly `The plan was set not to rest the telescope: Track is off; the
   telescope was not moved. Cap the tube before sunrise. The cooler could not be turned off: no
   cooler answer.`
8. **Given** a file whose plan was running with a saved sunrise of T + 34,000, **When** a plan rig
   is built on it with its clock at T + 40,000, and another with its clock at T + 34,000, **Then**
   each view's `state` is `ended` with `ended.reason` `interrupted`, and `plan.active()` is false.
9. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** § An imaging
   plan holds `When the console's Stop and the plan's own stop come together, before the end steps
   begin, the plan ends \`stopped\``, `a list set on an ended plan, or a start of an ended plan,
   starts with it true again`, `which also carries \`The cooler could not be turned off: <words>.\`
   when the cooler failed too`, `A run that has not ended 30 s after it was stopped is counted as
   it stands, with a \`run_not_ended\` alert, and the end steps go on` and `A plan whose console
   Stop was saved comes back ending with nothing moved and only the cooler turned off`, and `Starting
   a plan again clears its alerts; setting its list again keeps them`.
10. **Given** the plan rig with `M42` and a scripted run that ends `duration_limit` with a saved
    stack after 3,600 s, its rest scripted to fail with `Sun is up`, so that the plan ends `done`
    with a `plan_ended` and a `rest_failed` alert, **When** `plan.set` is given `M42` again and
    `plan.start` is called with a second scripted run queued, **Then** the view `plan.set` answers
    still holds those two alerts, and the view `plan.start` answers holds no alert.

---

### User Story 5 - Smaller gaps: go anyway refused, Track while ending, the MCP tools, the breaker and the tool count (Priority: P2)

As the observer indoors, I want every refusal the plan meets on its own to leave a record, the
Track exception to end when the plan does, the MCP tools to answer as the routes do, the breaker's
rules pinned, and every page to count the tools right.

**Why this priority**: the grading's items 9 to 11 and its tests to tighten; none moves the
telescope.

**Independent Test**: new tests at the end of `crates/finder/tests/console/imaging_plan_failing.rs`,
`crates/finder/tests/console/imaging_plan_stops.rs` and `crates/finder/tests/mcp/imaging_plan.rs`,
under `cargo nextest run` (`--test console imaging_plan_failing:: imaging_plan_stops::` and `--test
mcp imaging_plan::`).

**Acceptance Scenarios**:

1. **Given** the plan rig with `M42` and a scripted run that enters `focus_pause` 60 s after its
   start, and the script refusing go anyway with `the imaging run is not paused`
   (`refuse_go_anyway`), **When** the plan is started at T, **Then** the view's alerts hold a
   `focus_pause` alert at T + 360 within 2 s whose message is exactly `Going on anyway on M42 was
   refused: the imaging run is not paused.`, and by T + 420 the script's calls hold one
   `go_anyway`.
2. **Given** the plan rig with `M42` and a scripted run that enters `paused_by_tracker` 200 s after
   its start (`Scripted::TrackerPause`), the script's Track turned off at T + 2 and a save delay
   of 20 s, the plan started at T and `plan.waiting_for_track()` true at T + 300, **When** at
   T + 300 `plan.stop(true)` is called, **Then** `plan.waiting_for_track()` is false at once and
   at T + 310, while the run has not yet ended.
3. **Given** the plan rig with `M42` and `M45`, in that order, and three scripted runs: the first
   ending `subs_failing` 300 s after its start with nothing stacked, the second ending `too_low`
   120 s after its start with nothing stacked, the third ending `subs_failing` 300 s after its
   start with nothing stacked, **When** the plan is started at T, **Then** no `track_off` call is
   made before T + 719; a `track_off` call is made at T + 720 within 2 s; and by T + 723 the state
   is `paused` and the view holds a `plan_paused` alert.
4. **Given** the plan rig with `M42` and `M45`, in that order, a first scripted run ending
   `subs_failing` 300 s after its start with nothing stacked and a second that enters
   `paused_by_tracker` 200 s after its start (`Scripted::TrackerPause`), with the script's Track
   turned off at T + 305, **When** the plan is started at T, **Then** a `stop_run` call is made
   at T + 1,100 within 2 s; by T + 1,104 the state is `paused` and the view holds a `plan_paused`
   alert; and `M45`'s `failures` is 1 and its `stacked_subs` more than 0.
5. **Given** the plan rig with `M42` and `M45` and every scripted run ending `subs_failing` with
   nothing stacked 300 s after its start, **When** the plan pauses at P (T + 600) and its sixth
   retry ends, **Then** `ended.reason` is `failing`, `ended.at` is P + 5,700 within 2 s, and the
   `track_off` calls are seven, at P, P + 1,200, P + 2,100, P + 3,000, P + 3,900, P + 4,800 and
   P + 5,700, each within 2 s.
6. **Given** the plan rig with `M45` and a scripted run that enters `paused_by_tracker` 200 s after
   its start (`Scripted::TrackerPause`), **When** `plan.waiting_for_track()` is read at T + 122
   with the script's Track off, at T + 202 with it off, and at T + 202 with it on, **Then** it
   reads false, true and false.
7. **Given** the console rig with a plan of `M42` (3,600 s) and `M45` (until set) set, the session
   kind set to `imaging` with `imaging_focus` not done, and a lease of the imaging camera held for
   `the focus aid`, **When** MCP `start_imaging_plan` is called with `{}`, **Then** it answers a
   tool error `the imaging camera is held by the focus aid` with no `warnings`, and `GET
   /api/imaging/plan` answers `state` `ready`; and once the lease is dropped, the same call
   answers `started` false with a warning whose `step` is `imaging_focus`.
8. **Given** a console rig built with no imaging plan, **When** MCP `set_imaging_plan` is called
   with `{"items":"M42"}`, `start_imaging_plan` with `{"anyway":"yes"}` and `stop_imaging_plan`
   with `{}`, **Then** each answers a tool error `this console runs no imaging plan`; and on the
   console rig, which has a plan, the same three calls answer `items must be a list of at most 20
   targets`, `anyway must be true or false` and `rest must be true or false`.
9. **Given** the console rig, `README.md`, `docs/architecture.md`, `docs/guide/quick-start.md` and
   `docs/guide/console.md`, **When** a committed test reads MCP `tools/list` and the four pages,
   **Then** the list holds 54 tools; every number each page states before `tools` or `MCP tools`
   is 54; and `docs/guide/console.md` names `set_imaging_plan`, `get_imaging_plan`,
   `start_imaging_plan` and `stop_imaging_plan`.

---

### User Story 6 - The tests 077's grading found loose (Priority: P3)

As the owner, I want the landed tests of the rest, the plan's routes and its guard to check what
their scenarios say, so that a later change that breaks them fails a gate.

**Why this priority**: the grading's tests to tighten on the console rig; no behaviour changes.

**Independent Test**: `crates/finder/tests/motion/goto/rest.rs`,
`crates/finder/tests/motion/imaging_plan.rs` and `crates/finder/tests/motion/imaging_plan_guard.rs`
under `cargo nextest run` (`--test motion goto::rest:: imaging_plan:: imaging_plan_guard::`), and
`crates/finder/tests/console/imaging_plan_rule.rs` (`--test console imaging_plan_rule::`).

**Acceptance Scenarios**:

1. **Given** the GoTo rig `Rig::new(T, 40.0, 120.0, true)` after a sync and a second sync,
   **When** `POST /api/goto` is sent, `POST /api/stop` 2 s later, and `GoTo::rest(16.0, 0.0)` at
   once after the Stop answers, **Then** at the moment the rest is asked at least one axis of the
   simulated mount still moves; the rest answers `Ok`; and the simulated telescope's true altitude
   is within 0.5° of 16°.
2. **Given** the console rig with a plan of `M42` (3,600 s) and `M45` (until set) started,
   **When** the plan's first run is in progress, **Then** the view's `current.target` is `M45`
   and `GET /api/session` answers the target `M45`, not the rig's own `M42`.
3. **Given** the console rig with that plan started and its run stacking, **When** `POST
   /api/stop` is sent, and on a second rig, with its azimuth axis first set moving at 1°/s, `POST
   /api/imaging/plan/stop` with `{"rest":false}`, **Then** within 2 s both axes report still, and the axes read then stay within 0.1° on every
   0.1 s sample until the plan's state is `ended` and for 60 s after.
4. **Given** the console rig with that plan started and the run's script holding the run in
   `paused_by_tracker` (its mount part `MountState::Paused`) with the session's Track off,
   **When** `POST /api/track` is sent with `{"on":true}`, **Then** it answers 200 and `GET
   /api/session` then reads a Track whose `state` is not `off`.
5. **Given** the console rig with a plan of `M3` started (waiting, no run), **When** MCP
   `goto_target`, `start_imaging_run`, `move_axis`, `goto_axis_position` and `nudge` are each
   called with arguments they accept, a second apart (the moving tools' rate limit), and `POST
   /api/mount/nudge` is sent with `{"direction":"up","step":"fine","view":"mount"}`, **Then**
   each tool answers a tool error and the route 409, each with the words `an imaging plan is
   running: stop it first`, and both axes stay within 0.1° of where they were.
6. **Given** the plan rig with `M42` and `M45` and two scripted runs ending `subs_failing` 300 s
   after their starts, and on a second rig a run that stacks until stopped and takes 20 s to end
   after `stop_run`, **When** the first plan pauses and the second is stopped by
   `plan.stop(true)`, **Then** `plan.active()` is true while the first is `paused` and while the
   second is `resting`, and false once the second is `ended`.
7. **Given** two items that can run at T, `A` typed first with the span (T − 3,600, T + 40,000) and
   `B` with (T − 3,600, T + 35,000), and a night that ends at T + 30,000, **When** `rule::next` is
   asked at T, **Then** it answers start item 0 (`A`): both sets fall after the night's end, so
   both count as setting at the night's end and the typed order decides.

---

### User Story 7 - The plan module documents itself (Priority: P3)

As a reader of the code, I want every public item of the imaging plan's module to say what it is,
with a lint that keeps it so.

**Why this priority**: C1, the doc-comment ratchet; last, so that it documents the module after the
other stories have changed it.

**Independent Test**: `crates/finder/tests/console/imaging_plan_docs.rs`, new, under `cargo nextest
run` (`--test console imaging_plan_docs::`), with the `lint` gate.

**Acceptance Scenarios**:

1. **Given** `crates/finder/src/imaging/plan.rs`, **When** a committed test reads it, **Then** it
   holds the line `#![deny(missing_docs)]` before its first `pub mod`; and the lint gate's `cargo
   clippy --workspace --all-targets --all-features --locked -- -D warnings` and
   `RUSTDOCFLAGS="-D warnings" cargo doc -p finder --no-deps` pass, so every public item of
   `plan.rs`, `plan/console.rs`, `plan/rule.rs`, `plan/script.rs` and `plan/store.rs` has a doc
   comment.
2. **Given** `crates/finder/src/lib.rs` and `crates/finder/Cargo.toml`, **When** a committed test
   reads them, **Then** neither holds `missing_docs`.

### Edge Cases

- **A push during the end steps** (D3 (a)): a `pushed_away` run read before the rest step of an
  ending set to rest cancels the rest; the ending becomes `pushed_away` with its words. Read after
  the rest step, or in an ending not set to rest, it changes nothing.
- **A push while the plan's own stop is under way**: with `rest` true, as above; with `rest`
  false, the reason `plan_stopped` stays and nothing more is asked.
- **A push on a plan set not to rest**: the push's words, not the set-not-to-rest words.
- **The console's Stop during a push's end steps**: the reason `pushed_away` stays; nothing more is
  asked but the cooler off, and the message ends `Cap the tube before sunrise.`
- **A console restart during a push's end steps**: the saved ending holds `pushed_away` and its rest
  decided false, so the restarted steps make no rest.
- **The console's Stop pressed twice**: the second finds the flag set; nothing is written before
  its halt's first poll.
- **A console restart between the halt's first poll and the mark's write**: the file does not yet
  hold the Stop, and the plan carries on (plan.md § Risks).
- **The stack's stop while a plan is `ready` or `ended`**: open, as before.
- **A Stop and the plan's own stop together on a plan that waits** (no run): the plan ends
  `stopped` and turns the cooler off.
- **A run that ends after its 30 s**: counted once, at the 30 s mark; its later ending is not read.
- **Abort while the plan is `ready` or `ended`**: open, as before.
- **Abort on a console built without a plan**: as before.

## Requirements *(mandatory)*

### Functional Requirements

**The console's Stop halts first (US1)**

- **FR-001**: `Plan::observer_stop(halt)` SHALL set the plan's Stop flag, which takes no lock;
  poll `halt` once; yield once to the runtime, so that the halt's commands go out; then mark the
  console's Stop under the plan's lock (077 FR-020's mark) and write the plan file; then await
  the rest of `halt` and answer what it answers. The Stop's path SHALL take no lock, write
  nothing and await nothing between setting the flag and the halt's first poll. The plan SHALL
  read the flag beside its mark wherever it reads the mark (the loop's check after every await,
  the end steps' check and the ending's commit), and `Plan::start` SHALL clear both.
  `Plan::observer_stopped()` SHALL be the same with nothing to halt: the flag, the mark, then the
  write at once. This changes 077 FR-034, "at once when the console's Stop is marked (FR-020, the
  file's `stop_marked`)", to at once after the halt's first poll (owner G1; D1 (c)).
- **FR-002**: `api::stop` SHALL call `Plan::observer_stop` with `api::halt` when the console has an
  imaging plan, and `api::halt` alone when it has none; its answer stays `api::halt`'s. This
  changes 077 FR-029, "`api::stop` SHALL call `Plan::observer_stopped()` and then `api::halt`".

**No Abort or stack stop can end the plan's sub (US2)**

- **FR-003**: While a plan is `waiting`, `running`, `paused` or `resting`, `POST
  /api/imaging/abort` SHALL be refused with 409 and `an imaging plan is running: stop it first`
  before it aborts anything, by the imaging camera's plan hold asked as for a frame under no lease
  (077 FR-039's one check); `Imaging::abort`, which the run's own parts call, SHALL stay open. A
  plan `ready` or `ended`, or none built, leaves the route as it was, 043's 5 s bound included.
  This extends 077 FR-039, "a frame or preview taken under no lease SHALL be refused" (owner G2).
- **FR-004**: README § API's `POST /api/imaging/abort` row and § One holder SHALL say the abort is
  refused while an imaging plan runs; the row of `POST /api/imaging/plan/start` SHALL say the plan
  starts its own targets; the row of `POST /api/imaging/plan/stop` SHALL say it answers `null`
  when no plan is set; and no README table row SHALL hold an unescaped `|` inside a code span
  (the rows of 077 FR-031 and FR-040).
- **FR-022**: While a plan is `waiting`, `running`, `paused` or `resting`, `DELETE
  /api/imaging/stack` and MCP `set_stacking` with `on` false SHALL be refused with 409 (a tool
  error over MCP) and `an imaging plan is running: stop it first` before they stop anything, by the
  same plan hold as FR-003; the run's own stops of its stack stay open. The descriptions of
  `get_imaging_plan`, `start_imaging_plan` and `stop_imaging_plan`, and README § MCP clients'
  bullets for the first two, SHALL say `set_stacking` off is refused while a plan runs, and README
  § API's `DELETE /api/imaging/stack` row SHALL say it is refused. This changes 077 FR-033, whose
  descriptions say a running plan ends "as does `set_stacking` off", and 077 FR-016's observer act
  for a stack stopped by the page or a client (D4 (a)).

**A push by hand moves nothing (US3)**

- **FR-005**: A run that ends `pushed_away` when the plan did not ask for the ending and there was
  no console Stop SHALL end the plan with reason `pushed_away`; its end steps SHALL turn Track off
  and the cooler off and make no rest move, whatever `rest_at_end` says, and keep that decision
  across a restart; its message SHALL be `The plan ended because the telescope was pushed by hand.
  It has not been rested: cap it before sunrise.`, then `The cooler could not be turned off:
  <words>.` when that failed. The run's stacking counts toward its share and it is not failed.
  `stopped` and `target_changed` SHALL still end the plan `observer` with the rest. A
  `pushed_away` run read before the rest step of an ending set to rest, asked or not, and with no
  console Stop, SHALL cancel the rest in the same way: the ending becomes `pushed_away` with those
  words, Track off and the cooler off (D3 (a)). This changes 077 FR-016, "the endings `stopped`, `target_changed` and `pushed_away` SHALL end the plan with
  reason `observer`", FR-022's end steps and FR-023's words (owner G3).
- **FR-006**: README § An imaging plan SHALL say what a push does and that only the console's Stop,
  a push by hand, or the plan's own stop without the rest, ends a plan set to rest with nothing
  moved; the safety page SHALL say the rest comes after any ending but Stop and a push by hand,
  that a console restarted before sunrise carries the plan on by itself, an ending under way going
  on at once with its rest and a running plan starting its next run about a minute later, and that
  a push ends the plan with nothing moved. This changes 077 FR-037, "the
  rest at dawn or after any ending but Stop (a push by hand included)", and FR-024's README text.

**How a plan ends (US4)**

- **FR-007**: An ending decided while the console's Stop is marked (its flag or its mark, FR-001)
  SHALL be `stopped`, and the console's Stop SHALL turn an ending whose end steps have not begun
  into `stopped`, with 077
  FR-020's words, `rested` false and only the cooler off once the run has ended: so the console's
  Stop and the plan's own stop together end the plan `stopped` in either order. Once the end steps
  have begun the reason already set stays, as 077 FR-020 says. This changes 077 FR-042, which
  ends a `waiting`, `running` or `paused` plan `plan_stopped` whatever was marked (owner P1).
  Whether the end steps have begun SHALL be kept in memory only, set as they begin and for a plan
  restored while `resting`; the plan file gains no key.
- **FR-008**: `Plan::start` on an `ended` plan SHALL start with `rest_at_end` true; on a `ready`
  plan it keeps the choice. This changes 077 FR-038, where only "a list set on an `ended` plan
  SHALL start with it true again" (owner P2).
- **FR-009**: When the rest move and the cooler off both fail, the `rest_failed` alert SHALL be
  `The rest move failed: <words>. Cap the tube before sunrise. The cooler could not be turned off:
  <words>.` This settles 077 FR-023's "a `rest_failed` alert of that sentence (and `The cooler
  could not be turned off: <words>.` when that failed too)" (owner P3).
- **FR-010**: The end steps SHALL wait at most 30 s for a stopped run to end, as 077 FR-022 says;
  a run that has not ended by then SHALL be counted as a restart counts an interrupted run (one
  run, not failed, its stacking since `stacking_since` and its stacked subs at that moment), never
  read again, with a `run_not_ended` alert, `The imaging run on <name> had not ended 30 s after it
  was stopped: the plan counted it and went on.`, before the end steps go on. This adds a kind to
  077 FR-018's alerts (owner T1).
- **FR-011**: A plan set not to rest whose cooler failed SHALL end with `The plan was set not to
  rest the telescope: Track is off; the telescope was not moved. Cap the tube before sunrise. The
  cooler could not be turned off: <words>.`, the plan's own stop's words for the same state; with
  the cooler off the words stay 077 FR-023's (D2 (a)).
- **FR-012**: README § An imaging plan SHALL say FR-007 to FR-010's rules, and its restart
  paragraph SHALL say that a plan whose console Stop was saved comes back ending with nothing moved
  and only the cooler turned off (077 FR-035; grade US11 #2).
- **FR-023**: `Plan::start` SHALL begin the plan with no alerts: the alerts kept from its last
  night are dropped when it starts again, while a list set again keeps them as before. This changes
  077 FR-018's "appended, never removed" to appended and kept until the next start (D13 (b)).
  README § An imaging plan SHALL say so.
- **FR-013**: 077 FR-023's sentences for `night_end`, `refused` and `observer` and the rest due
  south, and 077 FR-035's `interrupted` restart coming up `ended`, SHALL stand as 077 wrote them,
  now pinned. The plan script SHALL take a rest azimuth (`Script::set_rest_az`) for the south.

**Smaller gaps (US5)**

- **FR-014**: A go anyway the parts refuse SHALL add a `focus_pause` alert `Going on anyway on
  <name> was refused: <words>.`; the plan answers a pause once, as before. This adds to 077
  FR-025. The plan script SHALL refuse go anyway on request (`Script::refuse_go_anyway`).
- **FR-015**: `Plan::waiting_for_track()` SHALL be false while the plan is `resting` or `ended`, so
  the guard's Track exception holds only while the plan runs. This changes 077 FR-043, "SHALL say
  whether the run in progress is in `paused_by_tracker` with Track off", and so FR-030's exception.
- **FR-016**: `Plan::start_refusal()` SHALL answer the refusal `Plan::start` would give, in 077
  FR-014's order, changing nothing; `Plan::start` and `start_imaging_plan`'s setup warning SHALL
  both ask it, so warnings come only when no refusal is due (077 FR-033, "after the plan's own
  refusals").
- **FR-017**: On a console built without an imaging plan, `set_imaging_plan`, `start_imaging_plan`
  and `stop_imaging_plan` SHALL answer `this console runs no imaging plan` before they read their
  arguments or take a place in the rate limit, as the routes do. This settles 077 FR-033's "with
  errors as tool errors with the route's words".
- **FR-018**: 077 FR-026 and FR-027 SHALL stand as written, now pinned: a `too_low` run with no
  stack does not break the count of failed runs, a run stopped after 10 minutes waiting for Track
  counts toward the breaker, Track is turned off after each retry that saves no stack, and the
  plan ends `failing` when the run started at P + 5,400 ends.
- **FR-019**: `README.md`, `docs/guide/quick-start.md` and `docs/guide/console.md` SHALL state the
  router's 54 tools, and the guide's table SHALL list the four plan tools as their own group, so
  every page that states a count states the router's (077 FR-037 named only
  `docs/architecture.md`).

**The tests 077's grading found loose (US6)**

- **FR-020**: 077's rules stand; its tests SHALL check what US6's scenarios say: the rest after a
  stopped GoTo (077 FR-011), the plan setting the session's target (077 FR-015, FR-028),
  stillness from the console's Stop and the plan's own stop without the rest (077 FR-020,
  FR-042), Track on for a run waiting for it (077 FR-030), the guard on MCP's GoTo, run, axis and
  nudge starts and the page's nudge and in every active state (077 FR-030), and the night's end clipping a set (077 FR-005).

**The plan module documents itself (US7)**

- **FR-021**: `crates/finder/src/imaging/plan.rs` SHALL deny `missing_docs` for the plan module and
  its submodules, with every public item there documented; no other module, no crate-level lint
  and no `Cargo.toml` changes (owner C1, C2).

### Key Entities

- **Push ending**: the plan's ending `pushed_away`: Track off, the cooler off, no rest, with words
  to cap the tube.
- **End steps begun**: the plan has begun its end steps, kept in memory only; until then the
  console's Stop turns the ending into `stopped`.
- **Stop flag**: the console's Stop as the plan reads it before its lock is free: an atomic set
  before the halt and read beside the mark.
- **Run counted at 30 s**: a stopped run still not ended after the end steps' wait, counted as it
  stands and named in a `run_not_ended` alert.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The console's Stop waits on no lock and writes nothing before its halt's first poll,
  and the plan file holds the mark once the Stop answers (US1-S1 to S4).
- **SC-002**: While a plan is active, no `POST /api/imaging/abort` reaches the camera, and the
  stack's stop from the page or MCP is refused; the run's own abort still ends a frame (US2-S1, S2,
  S4, S5).
- **SC-003**: A push by hand ends the plan with no rest move, also after a restart, when the plan
  is set not to rest, and when it is read during the end steps (US3-S1 to S3, S6).
- **SC-004**: The console's Stop and the plan's own stop together end the plan `stopped` in either
  order (US4-S1, S2); last night's plan starts resting (US4-S3); every failure of the end steps is
  in the alert (US4-S4); a run that will not end is counted once and named (US4-S5); a new start
  begins with no alerts of the last night (US4-S10).
- **SC-005**: Every plan route's refusal reads the same over MCP (US5-S7, S8), and every page
  counts 54 tools (US5-S9).

## Assumptions

- No plan runs, attended or not, until US1 to US3 have landed (G4, plan.md § Outside the factory);
  the field rules 077 set (the N10 and N14 fixes and the bench `kill -9` before a plan runs with
  nobody at the scope) still stand.
- 078 (alerts to the phone) sends the plan's alerts by their message and, since a start drops the
  last night's alerts (D13), pushes each alert as it is added; a new kind (`run_not_ended`)
  and a new ending (`pushed_away`) need no change there beyond what it sends.
- The page (079) re-anchors on this spec's routes and words (plan.md § Where this spec meets 079
  and 091).

## Work Graph

```yaml
US1:
  persona: sonnet-implementer
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002]
  concurrent_with: [US3]
US2:
  persona: sonnet-implementer
  depends_on: []
  consumes: {}
  implements: [FR-003, FR-004, FR-022]
  concurrent_with: [US3, US4]
US3:
  persona: sonnet-implementer
  depends_on: []
  consumes: {}
  implements: [FR-005, FR-006]
  concurrent_with: [US1, US2]
US4:
  persona: sonnet-implementer
  depends_on: []
  depends_on_merged: [US1, US3]
  consumes: {US1: [crates/finder/src/imaging/plan.rs::observer_stop], US3: [crates/finder/src/imaging/plan.rs::EndPlan]}
  implements: [FR-007, FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-023]
  concurrent_with: [US2]
US5:
  persona: sonnet-implementer
  depends_on: []
  depends_on_merged: [US2, US4]
  consumes: {US2: [crates/finder/src/mcp/tools.rs::start_imaging_plan], US4: [crates/finder/src/imaging/plan.rs::Plan, crates/finder/src/imaging/plan/script.rs::Script]}
  implements: [FR-014, FR-015, FR-016, FR-017, FR-018, FR-019]
US6:
  persona: sonnet-implementer
  depends_on: []
  consumes: {}
  implements: [FR-020]
US7:
  persona: sonnet-implementer
  depends_on: []
  depends_on_merged: [US1, US3, US4, US5]
  consumes: {US1: [crates/finder/src/imaging/plan.rs::observer_stop], US3: [crates/finder/src/imaging/plan.rs::EndPlan], US4: [crates/finder/src/imaging/plan.rs::begun], US5: [crates/finder/src/imaging/plan.rs::start_refusal, crates/finder/src/imaging/plan/script.rs::Script]}
  implements: [FR-021]
```

Builder (the owner, 2026-12-19, "sonnet for everything"): every story carries `persona: sonnet-implementer`. This replaces the trio's earlier notes that no story carries a `persona:` line or that one story names Ergo.


Seven stories, width 4 (US1, US2, US3 and US6 at once), longest chain 4 (US1 or US3 → US4 → US5 →
US7). The graph opts in to Ergane 272 (D-086): every edge carries the code it names in `consumes`.

The safety stories come first and build at once. US4 follows US1 and US3: it rewrites the mark US1
makes (`Plan::observer_stop`'s marking) and the end steps' plan US3 extends (`EndPlan`). US5 follows
US4 and US2: its `Plan::start_refusal` is drawn from `Plan::start` as US4 leaves it, it adds to the
plan script US4 extends, and it rewrites the bodies of the plan's MCP tools whose descriptions US2
rewrites (`start_imaging_plan` among them). US7 documents the plan module after every story that writes it. US6
writes only landed tests no other story writes, so it builds at once.

Pairs that build side by side and write one file declare `concurrent_with` both ways; plan.md §
Refinement Record gives the later story's write `disposition: concurrent`:

- **US1 and US3**, `crates/finder/src/imaging/plan.rs`: US1 adds `observer_stop` beside
  `observer_stopped` (`crates/finder/src/imaging/plan.rs:769-778`) and reads its flag in `Plan`,
  `Plan::start`, the task's `stopped` and `finish_requested` and `record_end`'s mark
  (`crates/finder/src/imaging/plan.rs:1007-1030`, `crates/finder/src/imaging/plan.rs:1583-1587`);
  US3 changes the ending rule's branch in the loop, `begin_ending`, the end steps' wait,
  `EndPlan`, `RestOutcome` and the ending's words (`crates/finder/src/imaging/plan.rs:439-451`,
  `crates/finder/src/imaging/plan.rs:1416-1427`, `crates/finder/src/imaging/plan.rs:1474-1504`,
  `crates/finder/src/imaging/plan.rs:1620-1691`): different functions, the nearest about 30 lines
  apart (plan.md § Plan traps 6).
- **US2 with US3 and with US4**, `crates/finder/README.md`: US2 writes § MCP clients' plan bullets
  (`crates/finder/README.md:276-287`), § API's rows (`crates/finder/README.md:492`,
  `crates/finder/README.md:510`, `crates/finder/README.md:519-521`) and § One holder
  (`crates/finder/README.md:1276`); US3 and US4 write § An imaging plan, from
  `crates/finder/README.md:2537` on, over 1,000 lines away.

No other pair shares a file: US1 alone writes `crates/finder/tests/motion/main.rs`; US2 adds its
tests to the 043 abort tests, which no other story writes; US3 writes
`crates/finder/tests/console/main.rs` and US4 and US7 after it; US2 and US5 both write
`crates/finder/src/mcp/tools.rs`, ordered by US5's edge; US5 adds its tests to landed files no
other story writes; US6 writes only `rest.rs`,
`motion/imaging_plan.rs`, `imaging_plan_guard.rs` and `imaging_plan_rule.rs`; US7 writes the plan
module after every other writer of it. No story writes `crates/finder/web` or its `dist`.

Builders: no story carries a `persona:` line; the owner chooses this weekend's builder.
