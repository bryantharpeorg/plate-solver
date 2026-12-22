# Implementation Plan: A Plan That Can Ride Out a Bump, and Five Night Faults

**Branch**: `096-a-push-and-five-night-faults` | **Date**: 2026-12-21 | **Spec**: `spec.md`

## Summary

Six stories, five of them independent:

1. **US1**: the plan gains `go_back_after_push`, off by default, a route to set it, and one new wait in its
   loop. A run a push ended starts the wait instead of ending the plan; nothing starts until the parts
   have reported 5 still minutes; four rules end it as 092 ends a push.
2. **US2**: a checkbox beside the rest choice, the wait's words on the plan's progress, and two MCP tool
   descriptions. No tool is added.
3. **US3**: `lit_samples` takes the levels to count against; a set of darks passes its own offset frame's
   and refuses on the difference.
4. **US4**: the focus aid keeps up to fifteen readings beside its three and gives a record reading from
   five on; only the record uses it.
5. **US5**: one small watch over the cooler's readings replaces the full-power rule in Status.
6. **US6**: 30 becomes 60 in one line of `goto.rs`.

## Technical Context

- **Language**: Rust in `crates/finder`; US2 also TypeScript and React in `crates/finder/web/src`.
- **Gates** (`ergane.yaml` at 76ef5bb9): `lint` = `cargo fmt --all --check`, `cargo clippy --workspace
  --all-targets --all-features --locked -- -D warnings` and two `cargo doc` runs with `-D warnings`;
  `test` = the page's `npm ci` and build, `cargo nextest run --workspace --all-targets --all-features
  --locked`, `cargo test --workspace --locked --doc`, then the page's typecheck, `format:check`, `npm
  test` and `CI=1 npm run e2e`.
- **Storage**: three optional keys in the plan's file (US1). `focus.json` keeps its format.
- **Constraints**: no crate or npm package added; `Cargo.toml`, `Cargo.lock` and `proto/` unchanged;
  nothing under `crates/finder/web/dist` committed. One route added (US1), no MCP tool.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. US6 waits longer for the same solve. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. The landed tests changed are spec.md § Owner approvals 1 to 9, each with its meaning kept. |
| III. Tests first, independent expectations | Oracles: literal readings and mosaics worked by hand, the plan script's record of calls, the simulator's own mount, star sizes and pointing, the session's push state, the committed pages. |
| IV. Read the critical paths twice | No protected path is touched. US1 decides when the telescope moves with nobody at it: read plan traps 2 to 6 twice. |
| V. Proven open source first | Looked for, from local sources only (the cargo registry and `reference-solutions/`): nothing there watches a mount, a cooler or a focus record. Each change is a few lines in existing code. |

## Project Structure

```text
crates/finder/src/imaging/plan.rs                      US1  the setting, the push wait, its ends, view and alerts
crates/finder/src/imaging/plan/console.rs              US1  the console's `hold`
crates/finder/src/imaging/plan/script.rs               US1  `Script::set_hold`
crates/finder/src/imaging/plan/store.rs                US1  three defaulted keys
crates/finder/src/imaging/routes.rs                    US1  PUT /api/imaging/plan/go_back_after_push
docs/safety-and-security.md, docs/architecture.md      US1
crates/finder/tests/console/imaging_plan_go_back.rs    US1  new (S1 to S14, S16); mod line in console/main.rs
crates/finder/tests/motion/imaging_plan_hold.rs        US1  new (S15); mod line in motion/main.rs
crates/finder/web/src/api.ts                           US2  the view's keys, putImagingPlanGoBackAfterPush
crates/finder/web/src/components/GoBackChoice.tsx      US2  new, with GoBackChoice.test.tsx
crates/finder/web/src/components/PlanNight.tsx         US2  shows the choice
crates/finder/web/src/components/PlanProgress.tsx      US2  the wait's words
crates/finder/web/src/test/{planViews,imagePlan}.ts    US2  fixtures (approval 1)
crates/finder/src/mcp/tools.rs, docs/console-tour.md   US2
crates/finder/tests/mcp/imaging_plan_go_back.rs        US2  new; mod line in mcp/main.rs
crates/finder/src/imaging/calibration.rs               US3  lit_samples(&Mosaic, &[Level])
crates/finder/src/imaging/calibration/service.rs       US3  the refusal's count
docs/hardware.md                                       US3
crates/finder/tests/console/calibration.rs             US3  approval 2; S1, S2
crates/finder/tests/console/calibration_darks.rs       US3  approval 3; S3 to S6
crates/finder/src/imaging/focus/aid.rs                 US4  the record reading
crates/finder/src/imaging/focus/run.rs                 US4  note it; the field read's end; a new tile
GLOSSARY.md, docs/console-tour.md                      US4
crates/finder/tests/console/imaging_focus_*.rs, focus_tile_once.rs, setup_optics.rs   US4  approvals 4 to 7; S1 to S8
crates/finder/src/imaging/cooler.rs                    US5  new: the watch
crates/finder/src/imaging/mod.rs, status.rs            US5  feed it; the row
crates/finder/tests/console/status_cooler.rs           US5  new; mod line in console/main.rs
crates/finder/tests/console/status_{parts,docs}.rs     US5  approval 8
crates/finder/src/goto.rs                              US6  30 to 60
crates/finder/tests/motion/goto/wait.rs                US6  new; mod line in goto/mod.rs
crates/finder/tests/motion/goto/field.rs, crates/finder/tests/console/model_docs.rs   US6  approval 9
crates/finder/README.md                                every story, each in its own section
```

## Interfaces

### The plan after a push (US1)

- **The parts** (`trait PlanSteps`, `crates/finder/src/imaging/plan.rs:136-174`): one more method with a safe
  default, so the parts other tests wrap need no edit:

  ```rust
  /// Whether the telescope holds still under Track, for a plan that waits after a push by hand.
  fn hold(&self) -> Hold { Hold::Lost }
  pub enum Hold { Lost, Unsolved, Solved }
  ```

  The console's answer reads one `Session::snapshot(now)`: `Lost` unless `track.state` is `tracking` and
  `track.push` is not `Moving` (following a push counts as holding); else `Solved` when the pointing is
  `Live` and at most `pushto::LIVE_MAX_AGE_S` old, else `Unsolved`. `Script` answers `Lost` until
  `set_hold`.
- **The state** (`crates/finder/src/imaging/plan.rs:460-493`): `go_back_after_push: bool`; `pushes: u32`, those
  ridden out since the start; `push_wait: Option<f64>`, when the wait began; and in memory only the
  stretch: when it began and when the last solve in it was. `Plan::set` makes all of them empty;
  `Plan::start` empties `pushes` and `push_wait`, and `go_back_after_push` too when the plan it starts
  had ended.
- **The loop** (`crates/finder/src/imaging/plan.rs:1575-1671`), three changes:
  1. In the observer branch (`:1621-1636`): reason `pushed_away`, setting on, `pushes < 3` → begin the
     wait (`pushes += 1`, `push_wait = now`, stretch empty, `next` null, the first alert). The state
     becomes `waiting`, or stays `paused` if it was and the run saved no stack; a retry that saved one
     ends the pause exactly as `after_ending` does (`:1402-1411`). Otherwise `finish("pushed_away", …)`
     as today.
  2. Beside the night's end (`:1603-1615`): with `push_wait` set, `now >= night_end`, `now >= push_wait +
     1800` or the setting off → `finish("pushed_away", PUSHED_MESSAGE)`, before the plain `night_end`.
  3. Before anything is started (`:1645`): with `push_wait` set, read `hold()` once. `Lost`, or more than
     30 s since the last solve, empties the stretch; `Solved` begins it or moves its last solve on; the
     wait is over only at a `Solved` read 300 s or more after the stretch began: clear `push_wait`, push
     the second alert, and fall through to the rule or the pause's tick in the same turn. Otherwise
     sleep.
- **The setter**: `Plan::set_go_back_after_push(on)` beside `set_rest_at_end` (`:983-994`), same refusals. The
  route is `put_go_back_after_push` beside `put_rest_at_end` (`crates/finder/src/imaging/routes.rs:559-578`).
- **The view**: `go_back_after_push: bool` and `push_wait: Option<PushWaitView>`, left out when none;
  `PushWaitView { since, ends_at, goes_on_at: Option<f64> }`. While it waits `next` is null and `message` is
  `Waiting after a push by hand.`
- **The file** (`crates/finder/src/imaging/plan/store.rs`): `go_back_after_push`, `pushes`, `push_wait`, each
  `#[serde(default)]`; the format stays `imaging-plan/1`.

### The page and MCP (US2)

- `GoBackChoice` takes the plan's view and the same handlers as `RestChoice`
  (`crates/finder/web/src/components/RestChoice.tsx`), with its own pending state; `PlanNight` shows it after
  the rest choice wherever that shows. `PlanProgress`'s state line looks at `push_wait` first; `role="alert"`.
  Times print as the page's other plan times do.
- `get_imaging_plan` and `start_imaging_plan` (`crates/finder/src/mcp/tools.rs:1690-1830`) each gain the sentence
  of US2-S5.

### The dark test (US3)

- `pub fn lit_samples(mosaic: &Mosaic, levels: &[Level]) -> u64`: the count and its hot-pixel test both use
  the levels given (`crates/finder/src/imaging/calibration.rs:313`,
  `crates/finder/src/imaging/calibration.rs:353`).
- `collect_darks` (`crates/finder/src/imaging/calibration/service.rs:787-880`) counts the offset frame once, then
  each dark, both against `levels(offset)`; `extra = dark.saturating_sub(offset)`; refuses at `extra > 8`
  and `extra > 0.0001 × samples` (`LIT_MIN`, `LIT_SHARE`, `:31-33`). Flat darks share the function.

### The record reading (US4)

- `Step` gains `record: Option<f64>`; `Aid` a second list of readings, at most `RECORD_KEPT` 15, giving a median
  from `RECORD_LEAST` 5 on, filled where the window is (`crates/finder/src/imaging/focus/aid.rs:263`) and
  emptied in `drop_held` and by a new `Aid::another_tile()`, which the second search calls when it moves
  to a new tile (`crates/finder/src/imaging/focus/run.rs:918-940`).
- `note()` (`crates/finder/src/imaging/focus/run.rs:1637-1710`) judges as today, then notes `step.record`.
  `field_read` (`:1033-1088`) ends once a record reading exists.

### The cooler watch (US5)

- `imaging/cooler.rs`: `Watch { set, nearest, since: Instant }` behind an `Option`; `note(now, cooler_on,
  temp_c, set_temp_c)` and `not_holding(now) -> bool`. `poll_status` notes every read (2 s apart,
  `crates/finder/src/imaging/mod.rs:43`); `drop_link` and a new connection clear it.
- `ImagingFacts.cooler_power` (`crates/finder/src/status.rs:123`) becomes `cooler_not_holding: bool`; the rule at
  `:493-502` reads it.

### GoTo (US6)

- `const SOLVE_WAIT: Duration = Duration::from_secs(60)` used at `crates/finder/src/goto.rs:1485`.

## What was read and what was not run

Read at 76ef5bb9: every file under § Project Structure, the tests that use them, specs 033, 034, 038, 053,
066, 067, 071, 075, 077, 079, 092 and 093, and drafts 094 and 095. Nothing was built or run. The numbers of
US3 and US4 were measured on the night's frames with Python copies of the arithmetic, which gave the
console's own logged counts. These rest on reading alone:

- `track.state` stays `tracking` while Track follows a push and while no solve comes (US1-S15).
- The uncovered star field at 200 ms stays refused under US3's rule (US3-S5, a landed test).
- The new counts in approvals 4 to 7.
- A plan's own guards treat `waiting` with `push_wait` as they treat any wait (US1-S9, spec.md § Edge Cases).

## Shapes that existing tests pin

- `crates/finder/tests/console/imaging_plan_push.rs`: a push with the setting off, the restart while `resting`,
  a push during the save, and three README and safety sentences. All pass unedited.
- `crates/finder/tests/console/imaging_plan_words.rs:28-44` and
  `crates/finder/tests/motion/imaging_plan_kept.rs:136-195`: the plan's README and safety sentences, each on one
  line, and `54 tools`. US1 and US2 add sentences beside them and change none.
- `crates/finder/tests/console/imaging_plan_restart.rs:107` and
  `crates/finder/tests/console/imaging_plan_push.rs:158` load literal records
  without the new keys.
- `crates/finder/tests/mcp/imaging_plan.rs:166-200` and
  `crates/finder/tests/mcp/imaging_plan.rs:381-412` pin words in the plan tools' descriptions and
  the README's bullets; US2 only adds.
- `crates/finder/tests/layout/main.rs:121-134` pins `tests/support`: no story adds a file there.

## Plan traps

1. **Size** (the 64 KiB line; raw × 1.35):

   | Story | Code | Docs | Tests | Raw | % of the line |
   |---|---|---|---|---|---|
   | US1 | 15 KB | 6 KB | 19 KB | 40 KB | 84 |
   | US2 | 9 KB | 5 KB | 10 KB | 24 KB | 51 |
   | US3 | 4 KB | 4 KB | 9 KB | 17 KB | 36 |
   | US4 | 6 KB | 7 KB | 14 KB | 27 KB | 57 |
   | US5 | 7 KB | 1 KB | 14 KB | 22 KB | 46 |
   | US6 | 1 KB | 2 KB | 8 KB | 11 KB | 23 |

   US1 is the one to watch: share one rig between its tests, and write no test the spec does not name.
2. **US1: nothing moves early.** The only way out of the wait towards a start is a `Solved` read. Not time
   alone, not the pause's mark, not the rule.
3. **US1: the stretch begins at a solve read during the wait**, never at the push or at a time in the file.
4. **US1: `finish_requested` is read before the wait's rules**, as it is before every other step of the loop, so a
   Stop pressed during the wait is a Stop.
5. **US1: a mark of the pause that passes during the wait** is not a retry. The gate stands before
   `paused_tick`, which then finds the mark passed and starts.
6. **US1: `push_cancels_rest` does not read the setting.** A push during the end steps means the plan was
   ending anyway.
7. **US1**: `plan.rs` has `#![deny(missing_docs)]`: every new public name needs a doc comment.
8. **US2**: `GoBackChoice` says what the telescope will do before the box is ticked. Don't hide the words behind
   it. The words are the owner's safety rule on the page.
9. **US3**: the offset frame's own bright samples are the yardstick. Don't subtract maps sample by sample; the
   counts are enough and were what was measured.
10. **US4: the change rule keeps its three-reading window.** Only the record reads the longer list. Judging a
    reading comes before noting it, so the fifth reading makes the record and the sixth is judged by it.
11. **US4**: the readings of a tile chosen for the time being must not reach the record of the tile found next
    (US4-S4).
12. **US5**: feed the watch from `poll_status`, not from `GET /api/status`: the page may be closed. `nearest` moves
    only on a smaller distance, so a reading that drifts away or stands still both run the 180 s.
13. **US6**: `crates/finder/tests/motion/goto/field.rs` holds the one landed test that waits the time out.
14. **Page stories commit nothing in `crates/finder/web/dist`.**
15. **README**: six stories write it. Each keeps to its section: § MCP clients (US2), § Status (US5), the API
    table's plan row and § An imaging plan (US1), GoTo (US6), the focus record and field read (US4),
    calibration (US3). Reflow no paragraph you don't change.

## Risks

- **Someone at the telescope who stands still for 5 minutes** sees it move by itself. That is what the setting
  says; the page and the safety page say it too, Stop works throughout, and it is off again the next night.
- **A bump that moves the tripod or the base** makes the pointing model wrong while Track holds. The first
  solve after a push opens a new zero point, and the GoTo corrects on solves; the night's own GoTo back
  worked. A GoTo that fails ends that run `mount_failed`, and the breaker counts it.
- **A focus record comes later**: 63 of 100 thirteen-reading stretches make one, where 91 do today. The aid's own
  reading does not wait for it.
- **A cooler 1 to 3 °C off at full power** is no longer flagged (D4).

## Where 096 meets drafts 094 and 095

Neither is landed or flipped, and 096 depends on neither. Whichever lands second re-anchors these:

- `crates/finder/src/imaging/plan.rs` (094, 095): `State`, `Plan::set`, `Plan::start`, the loop and the view.
  095's `carry_on` is about a mosaic's panels and is a different key.
- `crates/finder/src/imaging/plan/store.rs` and `crates/finder/src/imaging/routes.rs` (095): new keys and a new
  route beside US1's.
- `crates/finder/src/mcp/tools.rs` (094, 095): the plan tools' descriptions; the count of 54 if 095 changes it.
- `crates/finder/web/src/api.ts`, `PlanNight.tsx`, `PlanProgress.tsx` (095; 094 `api.ts`).
- `crates/finder/README.md` § An imaging plan and § MCP clients.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers D1 to D4 and approvals 1 to 9.
2. A review round, folded.

## Outside the factory

- US1's first use on the telescope is a trial with someone there: tick the box, push the tube during a run, stand
  back, and watch it go back after 5 minutes.
- The 12 V loss that froze the cooler's reading is a cable matter; US5 only makes it visible.

## Refinement Record

Drafted on 2026-12-21 against `main` at 76ef5bb9; nothing built or run. Each story that first writes an
existing file names the landed story that last wrote it (`merge_order`); two stories of this spec that
write one file side by side name each other (`concurrent`), as spec.md § Work Graph does.

```yaml
version: 1
reviewed_revision: 76ef5bb9
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "setting never set: a push at T+1000 ends the plan pushed_away, rested false, 092 words, only track_off and cooler_off called"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "setting on: waiting at T+1005 with push_wait, both alerts word for word, nothing called until T+1308, start M42 by T+1313"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "a new push from T+1200 to T+1206 moves the next start to T+1504..1511; ends_at stays T+2800"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "20 s without a solve forgiven (T+1308..1313), 40 s starts again (T+1538..1543), a gap at the end waits for a solve (T+1318..1323)"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "three pushes ridden out, each start 298..305 s after its push; the fourth ends the plan pushed_away with no rest"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "hold always Lost: waiting at T+2795, ended pushed_away by T+2804, only track_off and cooler_off called"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "the night ends during the wait: pushed_away, rested false"
        decision: "spec.md:US1-S7"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "after a ridden-out push the night_end rest follows rest_at_end, true and false"
        decision: "spec.md:US1-S8"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "during the wait: console Stop ends stopped, plan stop with rest rests, setting off ends pushed_away"
        decision: "spec.md:US1-S9"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "a push read while an asked ending saves still cancels the rest with the setting on"
        decision: "spec.md:US1-S10"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "in the breaker pause: a saved stack ends the pause and starts 300 s on; no stack stays paused until the next mark, failures 2"
        decision: "spec.md:US1-S11"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "a record loaded at T+1100 with push_wait T+1000 starts between T+1400 and T+1470 when Solved, ends pushed_away by T+2804 when Lost; without the keys the setting reads false"
        decision: "spec.md:US1-S12"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "both refusals; kept from ready to started; false after a set list and after an ended plan is started"
        decision: "spec.md:US1-S13"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "the route: 200 true, 400 for {} and a string, 403 foreign origin, 409 with no plan"
        decision: "spec.md:US1-S14"
      - path: crates/finder/tests/motion/imaging_plan_hold.rs
        status: new
        disposition: add
        assertion: "the console parts read Solved, Lost while the push moves, Solved while following, Unsolved at 20 s frames, Lost with Track off"
        decision: "spec.md:US1-S15"
      - path: crates/finder/tests/console/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "README row and section, safety and architecture pages say what the setting does"
        decision: "spec.md:US1-S16"
    preserved_behavior:
      - "with go_back_after_push false every landed plan test passes unedited: 077, 079 and 092 endings, stops, restart and words"
      - "038 and the imaging run own ending on a push are unchanged; only what the plan does with it changes"
      - "an ending under way when the push comes ends as 092 has it"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_plan"
        - "cargo nextest run -p finder --test motion imaging_plan"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/plan.rs
      - crates/finder/src/imaging/plan/console.rs
      - crates/finder/src/imaging/plan/script.rs
      - crates/finder/src/imaging/plan/store.rs
      - crates/finder/src/imaging/routes.rs
      - crates/finder/README.md
      - docs/safety-and-security.md
      - docs/architecture.md
      - crates/finder/tests/console/imaging_plan_go_back.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/motion/imaging_plan_hold.rs
      - crates/finder/tests/motion/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/plan.rs
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US7
        disposition: merge_order
        reason: "US7 of 092 last changed it (61b7ccea)"
      - path: crates/finder/src/imaging/plan/console.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "US11 of 077 last changed it (7e1013f8)"
      - path: crates/finder/src/imaging/plan/script.rs
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US7
        disposition: merge_order
        reason: "US7 of 092 last changed it (61b7ccea)"
      - path: crates/finder/src/imaging/plan/store.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US7
        disposition: merge_order
        reason: "US7 of 077 last changed it (1aab5c2f)"
      - path: crates/finder/src/imaging/routes.rs
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US2
        disposition: merge_order
        reason: "US2 of 092 last changed it (cdefcd12)"
      - path: crates/finder/README.md
        other_spec: 093-reversal-and-doubted-aim
        other_story: US3
        disposition: merge_order
        reason: "US3 of 093 last changed it (e10b9738)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US3
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US4
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US5
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US6
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: docs/safety-and-security.md
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US3
        disposition: merge_order
        reason: "US3 of 092 last changed it (c269bcf4)"
      - path: docs/architecture.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "US11 of 077 last changed it (7e1013f8)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US7
        disposition: merge_order
        reason: "US7 of 092 last changed it (61b7ccea)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 096-a-push-and-five-night-faults
        other_story: US5
        disposition: concurrent
        reason: "one mod line each, far apart"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 093-reversal-and-doubted-aim
        other_story: US3
        disposition: merge_order
        reason: "US3 of 093 last changed it (e10b9738)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/web/src/components/GoBackChoice.test.tsx
        status: new
        disposition: add
        assertion: "the checkbox after the rest choice with its words; one PUT with true; disabled while pending; ticked from the answer"
        decision: "spec.md:US2-S1"
      - path: crates/finder/web/src/components/GoBackChoice.test.tsx
        status: new
        disposition: add
        assertion: "a 409 shows its words as an alert and the box stays unticked"
        decision: "spec.md:US2-S2"
      - path: crates/finder/web/src/components/GoBackChoice.test.tsx
        status: new
        disposition: add
        assertion: "shown while running, waiting and paused; not while resting or ended"
        decision: "spec.md:US2-S3"
      - path: crates/finder/web/src/components/GoBackChoice.test.tsx
        status: new
        disposition: add
        assertion: "the state line for push_wait with goes_on_at null and 21:15, waiting and paused"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/mcp/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "54 tools, none takes go_back_after_push, two descriptions hold the ask-first sentence"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/mcp/imaging_plan_go_back.rs
        status: new
        disposition: add
        assertion: "README bullet and console tour name the setting"
        decision: "spec.md:US2-S6"
    preserved_behavior:
      - "the rest choice, its words and its tests are unchanged"
      - "no MCP tool is added or takes a new argument"
    checks:
      development:
        - "npm --prefix crates/finder/web test -- GoBackChoice PlanNight PlanProgress"
        - "cargo nextest run -p finder --test mcp imaging_plan"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/GoBackChoice.tsx
      - crates/finder/web/src/components/GoBackChoice.test.tsx
      - crates/finder/web/src/components/PlanNight.tsx
      - crates/finder/web/src/components/PlanProgress.tsx
      - crates/finder/web/src/test/planViews.ts
      - crates/finder/web/src/test/imagePlan.ts
      - crates/finder/src/mcp/tools.rs
      - crates/finder/tests/mcp/imaging_plan_go_back.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/README.md
      - docs/console-tour.md
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 093-reversal-and-doubted-aim
        other_story: US3
        disposition: merge_order
        reason: "US3 of 093 last changed it (e10b9738)"
      - path: crates/finder/web/src/components/PlanNight.tsx
        other_spec: 079-image-holds-the-imaging-plan
        other_story: US2
        disposition: merge_order
        reason: "US2 of 079 last changed it (29a9d129)"
      - path: crates/finder/web/src/components/PlanProgress.tsx
        other_spec: 079-image-holds-the-imaging-plan
        other_story: US3
        disposition: merge_order
        reason: "US3 of 079 last changed it (c2280a09)"
      - path: crates/finder/web/src/test/planViews.ts
        other_spec: 079-image-holds-the-imaging-plan
        other_story: US1
        disposition: merge_order
        reason: "US1 of 079 last changed it (ad37b5f0)"
      - path: crates/finder/web/src/test/imagePlan.ts
        other_spec: 079-image-holds-the-imaging-plan
        other_story: US1
        disposition: merge_order
        reason: "US1 of 079 last changed it (ad37b5f0)"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 093-reversal-and-doubted-aim
        other_story: US3
        disposition: merge_order
        reason: "US3 of 093 last changed it (e10b9738)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US6
        disposition: merge_order
        reason: "US6 of 077 last changed it (2799a1ca)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US3
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US4
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US5
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US6
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: docs/console-tour.md
        other_spec: 093-reversal-and-doubted-aim
        other_story: US3
        disposition: merge_order
        reason: "US3 of 093 last changed it (e10b9738)"
      - path: docs/console-tour.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US4
        disposition: concurrent
        reason: "the imaging plan section and the focus section"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/console/calibration.rs
        status: existing
        disposition: replace
        assertion: "the five landed counts 21, 0, 0, 9, 0 against the mosaic own levels; new: 40 against own and 0 against the offset frame levels"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/console/calibration.rs
        status: new
        disposition: add
        assertion: "0 against own levels, 40 against the offset frame levels"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/console/calibration_darks.rs
        status: new
        disposition: add
        assertion: "offset 20 bright samples, darks 28: done, taken 3, checked true"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/console/calibration_darks.rs
        status: new
        disposition: add
        assertion: "offset 20, darks 29: failed with one holds 9 more bright samples; anyway true: done, checked false"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/console/calibration_darks.rs
        status: existing
        disposition: replace
        assertion: "the uncovered star field stays refused, with the new ending of the words"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/console/calibration_darks.rs
        status: new
        disposition: add
        assertion: "README and hardware page"
        decision: "spec.md:US3-S6"
    preserved_behavior:
      - "the uncovered-camera and median refusals, their order, anyway, and the bad-pixel map (find_hot_pixels, repair) are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console calibration"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/calibration.rs
      - crates/finder/src/imaging/calibration/service.rs
      - crates/finder/README.md
      - docs/hardware.md
      - crates/finder/tests/console/calibration.rs
      - crates/finder/tests/console/calibration_darks.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/calibration.rs
        other_spec: 034-dark-and-flat-frames
        other_story: US5
        disposition: merge_order
        reason: "US5 of 034 last changed it (9dbaaa1a)"
      - path: crates/finder/src/imaging/calibration/service.rs
        other_spec: 034-dark-and-flat-frames
        other_story: US10
        disposition: merge_order
        reason: "US10 of 034 last changed it (5b358092)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US1
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US2
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US4
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US5
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US6
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: docs/hardware.md
        other_spec: 076-small-faults-need-no-hand
        other_story: US5
        disposition: merge_order
        reason: "US5 of 076 last changed it (e33f1f2b)"
      - path: crates/finder/tests/console/calibration.rs
        other_spec: 034-dark-and-flat-frames
        other_story: US2
        disposition: merge_order
        reason: "US2 of 034 last changed it (7c3de4ff)"
      - path: crates/finder/tests/console/calibration_darks.rs
        other_spec: 034-dark-and-flat-frames
        other_story: US6
        disposition: merge_order
        reason: "US6 of 034 last changed it (e6a07fc3)"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/console/imaging_focus_arithmetic.rs
        status: new
        disposition: add
        assertion: "record reading absent for four, 4.4 at five, 4.8 at seventeen"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/imaging_focus_arithmetic.rs
        status: new
        disposition: add
        assertion: "a change drops the readings held: 6.0 at the fifth after it"
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/console/imaging_focus_aid.rs
        status: existing
        disposition: replace
        assertion: "no tonight at three readings, 2.62 px at five with verdict no_record, good at six; 9 + 6 solver calls"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/imaging_focus_far_out.rs
        status: existing
        disposition: replace
        assertion: "no record of the old tile; 11.0 after five readings of the new one"
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "a field read takes at least five frames and its record is within 2 percent of the simulator size"
        decision: "spec.md:US4-S5"
      - path: crates/finder/tests/console/imaging_focus_aid.rs
        status: new
        disposition: add
        assertion: "readings turn and turn about: nine frames, unmeasurable, no record"
        decision: "spec.md:US4-S6"
      - path: crates/finder/tests/console/imaging_focus_check.rs
        status: existing
        disposition: replace
        assertion: "a check ends after 3 readings and notes nothing; the turned-focuser test steps 8 frames"
        decision: "spec.md:US4-S7"
      - path: crates/finder/tests/console/imaging_focus_arithmetic.rs
        status: new
        disposition: add
        assertion: "README and glossary"
        decision: "spec.md:US4-S8"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: existing
        disposition: replace
        assertion: "the aid is stopped once tonight record stands; assertions unchanged"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/setup_optics.rs
        status: existing
        disposition: replace
        assertion: "the aid is stopped once tonight record stands; assertions unchanged"
        decision: "spec.md:US4-S3"
    preserved_behavior:
      - "the settled reading, trend, best, found, verdict and history are medians of three as before"
      - "a focus check and an imaging run focus check note nothing and take as many frames as before"
      - "the stack soft gate does not read the record"
    checks:
      development:
        - "cargo nextest run -p finder --test console focus setup_"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus/aid.rs
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/README.md
      - GLOSSARY.md
      - docs/console-tour.md
      - crates/finder/tests/console/imaging_focus_arithmetic.rs
      - crates/finder/tests/console/imaging_focus_aid.rs
      - crates/finder/tests/console/imaging_focus_far_out.rs
      - crates/finder/tests/console/imaging_focus_check.rs
      - crates/finder/tests/console/imaging_focus_star_run.rs
      - crates/finder/tests/console/focus_tile_once.rs
      - crates/finder/tests/console/setup_optics.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/focus/aid.rs
        other_spec: 033-focus-reading-and-aid
        other_story: US4
        disposition: merge_order
        reason: "US4 of 033 last changed it (8b91dcd0)"
      - path: crates/finder/src/imaging/focus/run.rs
        other_spec: 091-optics-reset-keeps-the-focus-record
        other_story: US1
        disposition: merge_order
        reason: "US1 of 091 last changed it (67924463)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US1
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US2
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US3
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US5
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US6
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: GLOSSARY.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US1
        disposition: merge_order
        reason: "US1 of 077 last changed it (340bf2ed)"
      - path: docs/console-tour.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US2
        disposition: concurrent
        reason: "the imaging plan section and the focus section"
      - path: crates/finder/tests/console/imaging_focus_arithmetic.rs
        other_spec: 033-focus-reading-and-aid
        other_story: US4
        disposition: merge_order
        reason: "US4 of 033 last changed it (8b91dcd0)"
      - path: crates/finder/tests/console/imaging_focus_aid.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: merge_order
        reason: "US1 of 075 last changed it (91dc0f31)"
      - path: crates/finder/tests/console/imaging_focus_far_out.rs
        other_spec: 033-focus-reading-and-aid
        other_story: US9
        disposition: merge_order
        reason: "US9 of 033 last changed it (818326c9)"
      - path: crates/finder/tests/console/imaging_focus_check.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US2
        disposition: merge_order
        reason: "US2 of 075 last changed it (e56cc82d)"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: merge_order
        reason: "US1 of 075 last changed it (91dc0f31)"
      - path: crates/finder/tests/console/focus_tile_once.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: merge_order
        reason: "US1 of 075 last changed it (91dc0f31)"
      - path: crates/finder/tests/console/setup_optics.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US4
        disposition: merge_order
        reason: "US4 of 075 last changed it (b24b3b50)"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/console/status_cooler.rs
        status: new
        disposition: add
        assertion: "-24.2 frozen at -10: up at 170 s, look with the words and short word at 190 s"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/console/status_cooler.rs
        status: new
        disposition: add
        assertion: "18.0 falling 0.6 a minute for 45 min: up at every read"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/console/status_cooler.rs
        status: new
        disposition: add
        assertion: "-7.0 at full power for 10 min: up"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/status_cooler.rs
        status: new
        disposition: add
        assertion: "back near, cooler off, new set point: each up at once; the third looks again after 190 s"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/console/status_docs.rs
        status: existing
        disposition: replace
        assertion: "the README Status table row"
        decision: "spec.md:US5-S5"
      - path: crates/finder/tests/console/status_parts.rs
        status: existing
        disposition: replace
        assertion: "the row table: the two full-power rows become not holding, the rest unchanged"
        decision: "spec.md:US5-S1"
    preserved_behavior:
      - "every other row and word of Status is unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console status"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/cooler.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/status.rs
      - crates/finder/README.md
      - crates/finder/tests/console/status_cooler.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status_parts.rs
      - crates/finder/tests/console/status_docs.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US2
        disposition: merge_order
        reason: "US2 of 092 last changed it (cdefcd12)"
      - path: crates/finder/src/status.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US5
        disposition: merge_order
        reason: "US5 of 073 last changed it (36677e02)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US1
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US2
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US3
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US4
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US6
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 096-a-push-and-five-night-faults
        other_story: US1
        disposition: concurrent
        reason: "one mod line each, far apart"
      - path: crates/finder/tests/console/status_parts.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US5
        disposition: merge_order
        reason: "US5 of 073 last changed it (36677e02)"
      - path: crates/finder/tests/console/status_docs.rs
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "US9 of 071 last changed it (39ecb772)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/tests/motion/goto/wait.rs
        status: new
        disposition: add
        assertion: "no solve for 45 s, then solves: done, error under 60 arcsec"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/motion/goto/wait.rs
        status: new
        disposition: add
        assertion: "no solve at all: failed, no frame solved after settling, 60 to 65 s"
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/motion/goto/wait.rs
        status: new
        disposition: add
        assertion: "a second sync waits the same"
        decision: "spec.md:US6-S3"
      - path: crates/finder/tests/motion/goto/field.rs
        status: existing
        disposition: replace
        assertion: "solved but not taken: failed at 60 to 65 s, naming the last frame"
        decision: "spec.md:US6-S4"
      - path: crates/finder/tests/console/model_docs.rs
        status: existing
        disposition: replace
        assertion: "README says When 60 s pass after settling"
        decision: "spec.md:US6-S5"
    preserved_behavior:
      - "settling, corrections, tilt fit, refusals and both failure reasons are unchanged; a rest never reaches the wait"
    checks:
      development:
        - "cargo nextest run -p finder --test motion goto"
        - "cargo nextest run -p finder --test console model_docs"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/goto.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/goto/wait.rs
      - crates/finder/tests/motion/goto/mod.rs
      - crates/finder/tests/motion/goto/field.rs
      - crates/finder/tests/console/model_docs.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/goto.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US2
        disposition: merge_order
        reason: "US2 of 077 last changed it (8a6a4210)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US1
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US2
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US3
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US4
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-five-night-faults
        other_story: US5
        disposition: concurrent
        reason: "each in its own section (plan.md trap 15)"
      - path: crates/finder/tests/motion/goto/mod.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US2
        disposition: merge_order
        reason: "US2 of 077 last changed it (8a6a4210)"
      - path: crates/finder/tests/motion/goto/field.rs
        other_spec: 053-second-sync-fits-base-tilt
        other_story: US2
        disposition: merge_order
        reason: "US2 of 053 last changed it (9e344373)"
      - path: crates/finder/tests/console/model_docs.rs
        other_spec: 069-observe-shows-one-target-first
        other_story: US9
        disposition: merge_order
        reason: "US9 of 069 last changed it (a81a7261)"
    open_questions: []
```
