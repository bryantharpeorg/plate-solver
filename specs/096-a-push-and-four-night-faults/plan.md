# Implementation Plan: An Imaging Run That Goes Back After a Bump, and Four Night Faults

**Branch**: `096-a-push-and-four-night-faults` | **Date**: 2026-12-22 | **Spec**: `spec.md`

## Summary

Six stories, five of them independent:

1. **US1**: the run's mount part answers a new state, `Pushed`, from the push until the run's own re-point. One
   small helper turns it into a wait, one re-point through the call the run already uses to centre, and a
   10-minute limit; whatever else ends the run meanwhile ends it `pushed_away`. The stack is told to hold its
   exposures and then goes on. No setting, no route, no change to the plan.
2. **US2**: `lit_samples` takes the noise to count with, each frame about its own median; a set of darks
   passes its offset frame's and refuses on the difference.
3. **US3**: the focus aid keeps five readings beside its three and gives their median as a record reading;
   only the record uses it. A field read may take fifteen frames.
4. **US4**: one small watch over the cooler's readings replaces the full-power rule in Status.
5. **US5**: 30 becomes 60 in one line of `goto.rs`.
6. **US6**: the Image page, the safety and architecture pages and the glossary say what US1 does.

## Technical Context

- **Language**: Rust in `crates/finder`; US6 is TypeScript and React in `crates/finder/web/src`.
- **Gates** (`ergane.yaml` at 76ef5bb9): `lint` = `cargo fmt --all --check`, `cargo clippy --workspace
  --all-targets --all-features --locked -- -D warnings` and two `cargo doc` runs with `-D warnings`;
  `test` = the page's `npm ci` and build, `cargo nextest run --workspace --all-targets --all-features
  --locked`, `cargo test --workspace --locked --doc`, then the page's typecheck, `format:check`, `npm
  test` and `CI=1 npm run e2e`.
- **Storage**: no format changes. A run's record can hold the new state word (US1).
- **Constraints**: no crate or npm package added; `Cargo.toml`, `Cargo.lock` and `proto/` unchanged;
  nothing under `crates/finder/web/dist` committed. No route and no MCP tool added.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. US5 waits longer for the same solve. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. The landed tests changed are spec.md § Owner approvals 1 to 9; each keeps its meaning but approval 1, where the owner changed what a push does to a run. |
| III. Tests first, independent expectations | Oracles: literal readings and mosaics worked by hand, the run script's record of calls, the simulator's own mount, star sizes and pointing, the session's push state, the committed pages. |
| IV. Read the critical paths twice | No protected path is touched. US1 decides when the telescope moves by itself: read plan traps 2 to 7 twice. |
| V. Proven open source first | Looked for, from local sources only (the cargo registry and `reference-solutions/`): nothing there watches a mount, a cooler or a focus record. Each change is a few lines in existing code. |

## Project Structure

```text
crates/finder/src/imaging/run.rs                       US1  `Pushed`, `going_back`, the helper, its two callers, words
crates/finder/src/imaging/run/console.rs               US1  what counts as a push and as still; the stack's hold
crates/finder/src/imaging/run/script.rs                US1  records `stack.pause` and `stack.resume`
crates/finder/src/imaging/steering.rs                  US1  one flag that holds a stack's exposures
crates/finder/tests/console/imaging_run_go_back.rs     US1  new (S1 to S5, S9); mod line in console/main.rs
crates/finder/tests/motion/imaging_run_go_back.rs      US1  new (S6 to S8); mod line in motion/main.rs
crates/finder/tests/console/imaging_run_{words,steps}.rs, crates/finder/tests/motion/{imaging_run,centre_doubt}.rs   US1  approval 1
crates/finder/src/imaging/calibration.rs               US2  lit_samples(&Mosaic, &[Level])
crates/finder/src/imaging/calibration/service.rs       US2  the refusal's count
docs/hardware.md                                       US2
crates/finder/tests/console/calibration.rs             US2  approval 2; S1, S2
crates/finder/tests/console/calibration_darks.rs       US2  approval 3; S3 to S6
crates/finder/src/imaging/focus/aid.rs                 US3  the record reading
crates/finder/src/imaging/focus/run.rs                 US3  note it; the field read's end; a new tile
GLOSSARY.md, docs/console-tour.md                      US3
crates/finder/tests/console/imaging_focus_*.rs, focus_tile_once.rs, setup_optics.rs   US3  approvals 4 to 7; S1 to S9
crates/finder/src/imaging/cooler.rs                    US4  new: the watch
crates/finder/src/imaging/mod.rs, status.rs            US4  feed it; the row
crates/finder/tests/console/status_cooler.rs           US4  new; mod line in console/main.rs
crates/finder/tests/console/status_{parts,docs}.rs     US4  approval 8
crates/finder/src/goto.rs                              US5  30 to 60
crates/finder/tests/motion/goto/wait.rs                US5  new; mod line in goto/mod.rs
crates/finder/tests/motion/goto/field.rs, crates/finder/tests/console/model_docs.rs   US5  approval 9
crates/finder/web/src/api.ts                           US6  the state word
crates/finder/web/src/components/ImagingRunBlock.tsx   US6  the alert, the start form's sentence
crates/finder/web/src/components/ImagingRunGoBack.test.tsx  US6  new (S1)
docs/safety-and-security.md, docs/architecture.md, GLOSSARY.md   US6
crates/finder/tests/console/imaging_run_go_back_docs.rs  US6  new (S2); mod line in console/main.rs
crates/finder/README.md                                US1 to US5, each in its own section
```

## Interfaces

### The run after a push (US1)

- **The mount part's answer.** `MountState` (`crates/finder/src/imaging/run.rs:236`) gains `Pushed { still: bool }`,
  and `MountState::ending` (`crates/finder/src/imaging/run.rs:250`) maps it to `Ending::PushedAway`, so every
  step before the stack still stops on a push as it does today. `Motion`
  (`crates/finder/src/imaging/run/console.rs`) gains `followed: bool` and `held_since: Option<Instant>`. In
  `ConsoleMount::state` (`crates/finder/src/imaging/run/console.rs:177-217`), unless `repointing`:
  1. A push that reads `following` sets `followed`. From then on the telescope is away, whatever the push view
     says next, until `point` or `repoint` starts Track: both clear `followed`, `held_since` and
     `moving_since`.
  2. Away, or `moving` for `PUSH_GRACE`: `held_since` is empty while the push reads `moving` or Track is in any
     state but `tracking`, and otherwise the time of the first poll that found it so. The answer is
     `Pushed { still }`; `still` = `held_since` at least `GO_BACK_STILL` (60 s) ago, the tracker `steady()` now,
     and the session's pointing live and at most `pushto::LIVE_MAX_AGE_S` old.
  3. `moving` for less than the grace stays `Tracking { steady: false }`.
  4. Track `off` keeps today's answers, but `too_low` while away or while `moving_since` is set answers
     `Ended(PushedAway)`. For that, `moving_since` is no longer cleared when Track is off.
- **The helper**, on `RunTask`, for both callers. `GoBack { since: Instant, asked: bool }` is a local of each caller:

  ```rust
  /// One poll of a run that a push took off its target. `Ok(true)`: still going back.
  async fn go_back(&self, back: &mut Option<GoBack>) -> Result<bool, Ending>
  ```

  In this order, on one `mount.state()`:
  1. `Ended(ending)`: without a `back`, that ending. With one, `self.away(ending)`: the ending itself when its
     reason is `stopped` or `target_changed`, else a warning with its words and `Ending::PushedAway` (no
     warning when it is `PushedAway` already).
  2. No `back`: `Pushed` starts one, calls `stack.pause()` when the stack has started, and goes on; anything
     else → `Ok(false)`.
  3. The run's stop, or `since` 600 s or more ago → `mount.stop()` if the state is `Slewing`, then
     `Ending::PushedAway`.
  4. `Tracking { steady: true }` → `stack.resume()`, the warning of US1-S1 if `asked`, `back = None`,
     `Ok(false)`.
  5. `Pushed { still: true }` → `asked = true`, the state and its words, `mount.repoint()`. The mount part forgets
     the push as Track starts, so this can come again only after a new push. `Err(Stopped)` →
     `Ending::Stopped`; another error → its warning and `Ending::PushedAway`.
  6. `Paused { words }` → `words` as a warning, once. No second ask.
  7. Set the state `going_back` with its words (US1-S1's two, or US1-S3's while `Paused`); `Ok(true)`. Each caller
     then sleeps `POLL` and asks again.
- **Before the stack.** `procedure` (`crates/finder/src/imaging/run.rs:1258`) is split at `set_state("stacking")`
  (`crates/finder/src/imaging/run.rs:1385`): what comes before is one function. When it returns
  `Ending::PushedAway`, the caller closes the aid if `abandoned_check` or `focus_paused` is set, clears both and
  `pause_ends_at`, takes the camera's hold again (`camera.hold()`, a no-op when held), polls `go_back` until it
  is false and calls the function again. A mount that is back before the first poll costs a new start of the
  steps and nothing else.
- **Before a move of its own**: `self.steady(None).await?` before `repoint` and before `centre` in the centring loop
  (`crates/finder/src/imaging/run.rs:1332`, `crates/finder/src/imaging/run.rs:1341`).
- **While it stacks.** In the stacking loop (`crates/finder/src/imaging/run.rs:1422-1495`), right after the counts are
  read: poll `go_back`. While it is true, look only at the stack's own end (`failed`, `running`), set
  `previous_poll` to now, then sleep and go round; neither the limits nor the quiet time are counted. An ending
  of the stack goes through `self.away` too. The stop is read inside the helper.
- **The stack's hold.** `StackSteps` gains `fn pause(&self) {}` and `fn resume(&self) {}`, with those empty
  defaults so that a wrapper in a test needs no edit. The console's set one flag on `Steering`,
  `hold_exposures(bool)`; `before_exposure` (`crates/finder/src/imaging/steering.rs:451`) treats it as it treats
  a wait for Track, at both places that ask (`:464`, `:511`): `waiting` true, `pause` `waiting_for_track`.
  `release` clears it, and so does `hold` (`crates/finder/src/imaging/steering.rs:439`): a push in the seconds
  after a stack's last exposure comes after `release`. A flag is needed because Track off by the re-point's own
  stop reads as the observer's off, which lets exposures go (`TrackPause::Released`).
- **The words.** `RunView::state_message` gets the state `going_back`; `STATES` holds it after
  `paused_by_tracker`. `Ending::PushedAway`'s sentence is US1-S2's, true whatever kept the run from coming back.
  `Warning` gains the three of US1-S1, US1-S3 and US1-S5; the last is `While the telescope was away from <name>: `
  and the ending's own sentence without its `Ended: `, first letter lower case unless it is the target's name.

### The page (US6)

- `ImagingRunBlock` shows `going_back` with `role="alert"`; `RUN_STAGE` leaves it out, so no stage list is drawn. The
  start form's new sentence is its own `quiet` paragraph below the start button (§ Shapes).

### The dark test (US2)

- `pub fn lit_samples(mosaic: &Mosaic, noise: &[Level]) -> u64`: its levels are the mosaic's own medians with
  the noises given, for the count and for its hot-pixel test
  (`crates/finder/src/imaging/calibration.rs:313`, `crates/finder/src/imaging/calibration.rs:353`).
- `collect_darks` (`crates/finder/src/imaging/calibration/service.rs:787-880`) counts the offset frame once, then
  each dark, both with `levels(offset)`; `extra = dark.saturating_sub(offset)`; refuses at `extra > 8`
  and `extra > 0.0001 × samples` (`LIT_MIN`, `LIT_SHARE`, `:31-33`). Flat darks share the function.

### The record reading (US3)

- `Step` gains `record: Option<f64>`; `Aid` a second list of the last `RECORD_HELD` 5 readings, whose median is
  the record reading once it is full, filled where the window is
  (`crates/finder/src/imaging/focus/aid.rs:259`) and emptied in `drop_held` and by a new
  `Aid::another_tile()`, which the second search calls when it moves to a new tile
  (`crates/finder/src/imaging/focus/run.rs:918-940`).
- `note()` (`crates/finder/src/imaging/focus/run.rs:1637-1710`) judges as today, then notes `step.record`.
- `field_read` (`crates/finder/src/imaging/focus/run.rs:1033-1088`) ends once a record reading exists, at an
  unmeasurable frame, or at `FIELD_FRAMES` 15. `note()` clears the verdict at a frame that does not settle,
  so the run keeps what its last settled reading showed (median, verdict and reference), and a field read
  that ends at fifteen shows that again. Checks keep `CHECK_FRAMES` 9.

### The cooler watch (US4)

- `imaging/cooler.rs`: `Watch { set, nearest, since, last }`; `note(now, cooler_on, power, temp_c, set_temp_c)`
  and `not_holding(now) -> bool`. Off its set point means more than 3 °C above it, or more than 3 °C below
  it with a power above 0. `note` clears the watch when the reading is not off, and starts it again when
  there was none, the set point changed, the distance is a new smallest one, or the last read is more than
  30 s old.
- `poll_status` notes every read (2 s apart, `crates/finder/src/imaging/mod.rs:43`). `drop_link` and a new
  connection leave the watch alone: a failed read reconnects within about 12 s
  (`crates/finder/src/imaging/mod.rs:46-50`), and the 30 s settle the rest.
- `ImagingFacts.cooler_power` (`crates/finder/src/status.rs:123`) becomes `cooler_not_holding: bool`; the rule at
  `:493-502` reads it, and flags nothing with the cooler off or no set point.

### GoTo (US5)

- `const SOLVE_WAIT: Duration = Duration::from_secs(60)` used at `crates/finder/src/goto.rs:1485`.

## What was read and what was not run

Read at 76ef5bb9, and for US1 at a0b30969: every file under § Project Structure, the tests that use
them, and specs 033, 034, 036 to 038, 040 to 042, 053, 066, 067, 071, 075, 077, 079 and 092 to 095. Nothing
was built or run. The numbers of US2 and US3 were measured on field nights' frames with Python copies of the arithmetic, which gave the
console's own logged counts. These rest on reading alone:

- A stack goes on after Track was turned off and on under it: read in `Steering::wait_for_track` and in the
  test of a Track fault (`crates/finder/tests/motion/track_pause.rs:333-433`), never seen with a re-point (US1-S7).
- In the simulator Track is steady again within 5 minutes of a 2° push (US1-S6, US1-S8).
- The uncovered star field at 200 ms stays refused under US2's rule (US2-S5, a landed test).
- The new counts in approvals 4 to 7.
- `track.state` stays `tracking` while Track follows a push and no solve comes (US1-S6).

## Shapes that existing tests pin

- `crates/finder/tests/console/imaging_plan_push.rs`: every plan ending on a push, scripted at the plan's own parts,
  passes unedited. It also pins `A push by hand also ends the plan with nothing moved` on the safety page and
  two README sentences: keep those words and add beside them that this is a push a run was not back from in
  10 minutes.
- `crates/finder/tests/console/imaging_run_docs.rs` wants a README table row for each state and ending word.
- `crates/finder/tests/motion/imaging_run.rs:499-529`: a push of 6′ taken back within the grace leaves the run
  `stacking` or `paused_by_tracker`. The grace stays.
- `crates/finder/web/src/components/ImagingRunBlock.test.tsx:116` pins the start form's first paragraph, and
  `crates/finder/web/e2e/image-phone.spec.ts:23-36` wants `Start imaging run` above the page bar on two phones: put
  nothing above that button.
- `crates/finder/src/imaging/steering.rs` and the plan are read by `track_pause.rs` and `imaging_plan_*.rs`, which
  pass unedited.
- `crates/finder/tests/layout/main.rs:121-134` pins `tests/support`: no story adds a file there.

## Plan traps

1. **Size** (the 64 KiB line; raw × 1.35):

   | Story | Code | Docs | Tests | Raw | % of the line |
   |---|---|---|---|---|---|
   | US1 | 13 KB | 2 KB | 25 KB | 40 KB | 84 |
   | US2 | 4 KB | 4 KB | 9 KB | 17 KB | 36 |
   | US3 | 7 KB | 7 KB | 15 KB | 29 KB | 61 |
   | US4 | 7 KB | 1 KB | 16 KB | 24 KB | 51 |
   | US5 | 1 KB | 2 KB | 8 KB | 11 KB | 23 |
   | US6 | 1 KB | 3 KB | 5 KB | 9 KB | 19 |

   US1 is the one to watch: use the `Rig` that approval 1 opens, share one helper between the scripted tests, and
   write no test the spec does not name.
2. **US1: Track's push view is not the run's.** After a follow, the place Track holds is the pushed one: a second
   touch that ends within 5′ of it clears the push (`crates/finder/src/session.rs:1748-1755`), and Track then reads
   `tracking` and steady, degrees from the target. Only `followed` tells the run that it is still away (US1-S6).
3. **US1: one ask for each push.** Only `Pushed { still: true }` asks, never time alone and never a Track fault:
   with Track off no push is seen, and a tube held by hand is one thing that makes a GoTo fail.
4. **US1: the 10 minutes start once**, when the run sees the push. A new push during the wait changes `still`, not
   `since`.
5. **US1: pause the stack before the wait, resume it last.** A sub under way when the push comes is dropped as not
   steady, as today. At most one more can start in the quarter second before the run sees `following`; it is
   placed by its own solve or dropped.
6. **US1: an ending while away is a push first.** Left as `too_low` or `camera_failed`, a plan would start its next
   target or rest the telescope seconds after someone touched it (`crates/finder/src/imaging/plan.rs:747-752`).
   Track's own guard judges the place it follows, so a tube tipped below 15° ends Track within 50 ms, before
   the run has read `following`: that is what `moving_since` is kept for.
7. **US1: before the stack, a push still comes back as `Ending::PushedAway`** from `guarded`, `steady` and the focus
   pause. Only the caller of the split function may take that for a push; the helper returns the same ending
   for the end of the run. The helper must return an `Ended` even with no `back`, or the caller goes round for
   ever.
8. **US1: `repoint` can take 7 s.** The console's Stop ends it; the run's own stop is read at the next poll, when the
   mount slews and is stopped. Don't wrap it in `guarded`: a dropped call would leave `repointing` set and hide
   every later push.
9. **US1**: `run.rs` says that no later story adds a method to the five traits but the two it names
   (`crates/finder/src/imaging/run.rs:424-428`): name the new pair there. And the state is `going_back`, not
   `paused_by_tracker`: a plan reads the second with Track off as a Track fault and raises an alert
   (`crates/finder/src/imaging/plan.rs`, `waiting_for_track`).
10. **US2**: the noise comes from the offset frame, the median from the frame itself. With the offset frame's
    median too, a capped dark one 4-count step higher is refused. Don't subtract maps sample by sample.
11. **US3: the change rule keeps its three-reading window.** Only the record reads the longer list. Judging a
    reading comes before noting it, so the fifth reading makes the record and the sixth is judged by it.
12. **US3**: the readings of a tile chosen for the time being must not reach the record of the tile found next
    (US3-S4).
13. **US4**: feed the watch from `poll_status`, not from `GET /api/status`: the page may be closed. `nearest` moves
    only on a smaller distance, so a reading that drifts away or stands still both run the 180 s.
14. **US5**: `crates/finder/tests/motion/goto/field.rs` holds the one landed test that waits the time out.
15. **Page stories commit nothing in `crates/finder/web/dist`.**
16. **README**: five stories write it. Each keeps to its section: § An imaging run and one sentence of § An
    imaging plan (US1), § Status (US4), GoTo (US5), the focus record and field read (US3), calibration (US2).
    Reflow no paragraph you don't change.

## Risks

- **Someone at the telescope sees it move by itself** a minute after the last push. The page and the safety
  page say so, the start form says to stop the run first, and the console's Stop works throughout. The owner
  chose this for every run.
- **A bump that moves the tripod or the base** makes the pointing model wrong while Track holds. The first
  solve after a push opens a new zero point, and the GoTo corrects on solves; the night's own GoTo back
  worked. A GoTo that fails is not asked again: the run waits for someone to turn Track on and ends at 10
  minutes, and a plan with it.
- **Glow in a dark longer than 12.5 s** was not measured and can still be refused; `anyway` is the way on. An
  uncovered frame of 0.5 s through a narrowband filter reads like a capped one and is taken, as today.
- **A focus record comes later**: 63 of 100 thirteen-reading stretches make one, where 91 do today. A field read
  holds five steady readings within fifteen frames in 67 of 100 tries on subs' own star sizes; the others
  show their verdict and note nothing. The aid's own reading does not wait for either.
- **A cooler 1 to 3 °C above its set point at full power** is no longer flagged. A camera that reports no
  cooler power is not judged below its set point.

## Where 096 meets 095 and 098

Both have landed, and what they changed was read at c8b73d0f. A plan still ends on a run that ended
`pushed_away` (`crates/finder/src/imaging/plan.rs:747-752`). A run that goes back by itself keeps its id, so a
mosaic's panel still names one run for it, and a plan that ended on a push can be carried on. They changed
five files that this spec also writes, in other places: `crates/finder/web/src/api.ts`,
`crates/finder/README.md` (§ An imaging plan), `crates/finder/tests/console/main.rs`, `GLOSSARY.md` and
`docs/console-tour.md`.

## Prerequisites before this spec is flipped to `ready`

All met on 2026-12-22:

1. The owner approved the test edits, approvals 1 to 9.
2. 095 and 098 have landed, and § Where 096 meets 095 and 098 was read again.
3. Reviews: round 1 read the first draft and covers US2 to US5; round 2 read the rewritten US1. Both are folded.

## Outside the factory

- US1's first use on the telescope is a trial with someone there: start a run, push the tube a degree or two,
  stand back, and watch it go back after a minute.
- The 12 V loss that froze the cooler's reading is a cable matter; US4 only makes it visible.

## Refinement Record

Drafted on 2026-12-21 against `main` at 76ef5bb9; review round 1 folded the same day; US1 rewritten on
2026-12-22 against a0b30969, reviewed in round 2 and folded; checked again at c8b73d0f; nothing built or run. Each story that first writes an
existing file names the landed story that last wrote it (`merge_order`); two stories of this spec that
write one file side by side name each other (`concurrent`), as spec.md § Work Graph does.

```yaml
version: 1
reviewed_revision: c8b73d0f83c7f2cfc9f70803ef4b3006021f1306
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/imaging_run_go_back.rs
        status: new
        disposition: add
        assertion: "going_back by P+1 with its two messages; one re-point by P+66; stacking by P+91; one stack.start, stack.pause before and stack.resume after the re-point, no stack.stop; one warning"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/imaging_run_go_back.rs
        status: new
        disposition: add
        assertion: "never still: pushed_away P+600..602, saved, mount untouched; slewing at the limit: one mount.stop; a second push has its own 600 s; a push gone in 5 s asks nothing"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/imaging_run_go_back.rs
        status: new
        disposition: add
        assertion: "a way back that fails: no second ask, its words kept, the message that it could not, pushed_away P+600..602; steady at P+200: stacking by P+201; a refused ask: pushed_away by P+67 with its warning"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/imaging_run_go_back.rs
        status: new
        disposition: add
        assertion: "a push in each of five steps before the stack: exposure aborted, aid closed, then a first frame again and one stack.start; never still: pushed_away with no stack; no re-point while Track is not steady"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/console/imaging_run_go_back.rs
        status: new
        disposition: add
        assertion: "stops while waiting and while slewing; Stop stays stopped; too_low and a camera fault end pushed_away with their warnings; duration and count limits wait until it is back"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/motion/imaging_run_go_back.rs
        status: new
        disposition: add
        assertion: "2 degrees down: within 1 arcminute of the pushed place until following + 60 s, then within 2 arcminutes of M42 and stacking within 5 minutes; 2 arcminutes more after 3 s: never stacking before it is back; no frames: no move, pushed_away"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/motion/imaging_run.rs
        status: existing
        disposition: replace
        assertion: "a lasting push: going_back within 60 s while Track follows; a push that never stops: going_back after 10 to 15 s while moving; the Rig is pub(super)"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: existing
        disposition: replace
        assertion: "a real push while stacking reads going_back within 10 s"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/motion/imaging_run_go_back.rs
        status: new
        disposition: add
        assertion: "real stack: at most one exposure from following until stacking, same id, stacked grows; a hand-started stack goes on through the same push; a stack after one left held exposes"
        decision: "spec.md:US1-S7"
      - path: crates/finder/tests/motion/imaging_run_go_back.rs
        status: new
        disposition: add
        assertion: "a plan stays running with the same run and no waiting_for_track alert; pushed below the minimum altitude it ends pushed_away with its sentence and the mount does not turn for 5 minutes"
        decision: "spec.md:US1-S8"
      - path: crates/finder/tests/console/imaging_run_go_back.rs
        status: new
        disposition: add
        assertion: "README: the going_back and pushed_away rows, the rule, and the old sentence gone"
        decision: "spec.md:US1-S9"
      - path: crates/finder/tests/console/imaging_run_words.rs
        status: existing
        disposition: replace
        assertion: "STATES holds going_back after paused_by_tracker; the pushed_away sentence"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/imaging_run_steps.rs
        status: existing
        disposition: replace
        assertion: "the pushed_away sentence; the case stays: a mount that answers that ending ends the run"
        decision: "spec.md:US1-S2"
    preserved_behavior:
      - "with no imaging run Track follows a push and goes back only when told (038), and a stack started by hand goes on"
      - "a push gone within the 10 s grace, and any push of 5 arcminutes or less, change nothing"
      - "every plan test of a push (092) passes unedited: the plan does with a run that ends pushed_away what it did"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_run"
        - "cargo nextest run -p finder --test motion imaging_run centre_doubt steering track_pause"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/run.rs
      - crates/finder/src/imaging/run/console.rs
      - crates/finder/src/imaging/run/script.rs
      - crates/finder/src/imaging/steering.rs
      - crates/finder/README.md
      - crates/finder/tests/console/imaging_run_go_back.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/motion/imaging_run_go_back.rs
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/console/imaging_run_words.rs
      - crates/finder/tests/console/imaging_run_steps.rs
      - crates/finder/tests/motion/imaging_run.rs
      - crates/finder/tests/motion/centre_doubt.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/run.rs
        other_spec: 093-reversal-and-doubted-aim
        other_story: US3
        disposition: merge_order
        reason: "US3 of 093 last changed it (e10b9738)"
      - path: crates/finder/src/imaging/run/console.rs
        other_spec: 093-reversal-and-doubted-aim
        other_story: US3
        disposition: merge_order
        reason: "US3 of 093 last changed it (e10b9738)"
      - path: crates/finder/src/imaging/run/script.rs
        other_spec: 093-reversal-and-doubted-aim
        other_story: US3
        disposition: merge_order
        reason: "US3 of 093 last changed it (e10b9738)"
      - path: crates/finder/src/imaging/steering.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US5
        disposition: merge_order
        reason: "US5 of 074 last changed it (61506e8a)"
      - path: crates/finder/README.md
        other_spec: 098-a-mosaic-panel-for-stars-only
        other_story: US1
        disposition: merge_order
        reason: "US1 of 098 last changed it (c8b73d0f)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US2
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US3
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US4
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US5
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 098-a-mosaic-panel-for-stars-only
        other_story: US1
        disposition: merge_order
        reason: "US1 of 098 last changed it (c8b73d0f)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 096-a-push-and-four-night-faults
        other_story: US4
        disposition: concurrent
        reason: "one mod line each, far apart"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 094-a-sky-position-is-a-target
        other_story: US1
        disposition: merge_order
        reason: "US1 of 094 last changed it (bb2ac423)"
      - path: crates/finder/tests/console/imaging_run_words.rs
        other_spec: 037-imaging-run
        other_story: US12
        disposition: merge_order
        reason: "US12 of 037 last changed it (1ea5eb62)"
      - path: crates/finder/tests/console/imaging_run_steps.rs
        other_spec: 037-imaging-run
        other_story: US2
        disposition: merge_order
        reason: "US2 of 037 last changed it (db7de8bd)"
      - path: crates/finder/tests/motion/imaging_run.rs
        other_spec: 093-reversal-and-doubted-aim
        other_story: US1
        disposition: merge_order
        reason: "US1 of 093 last changed it (86876e24)"
      - path: crates/finder/tests/motion/centre_doubt.rs
        other_spec: 093-reversal-and-doubted-aim
        other_story: US2
        disposition: merge_order
        reason: "US2 of 093 last changed it (617823b8)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 096-a-push-and-four-night-faults
        other_story: US6
        disposition: merge_order
        reason: "US6 depends on US1 and adds its mod line after it"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/console/calibration.rs
        status: existing
        disposition: replace
        assertion: "the five landed counts 21, 0, 0, 9, 0 with each mosaic own levels"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/calibration.rs
        status: new
        disposition: add
        assertion: "40 with the dark own levels, 0 with the offset frame levels"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/calibration.rs
        status: new
        disposition: add
        assertion: "0 with own levels, exactly 40 with the offset frame levels though the dark level is 70 counts higher"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/calibration_darks.rs
        status: new
        disposition: add
        assertion: "offset 20 bright samples, darks 28: done, taken 3, checked true"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/console/calibration_darks.rs
        status: new
        disposition: add
        assertion: "offset 20, darks 29: failed with one holds 9 more bright samples; anyway true: done, checked false"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/console/calibration_darks.rs
        status: existing
        disposition: replace
        assertion: "the uncovered star field stays refused, with the new ending of the words"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/console/calibration_darks.rs
        status: new
        disposition: add
        assertion: "README and hardware page: the rule, 12.5 s, glow, short uncovered exposures"
        decision: "spec.md:US2-S6"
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
        other_spec: 096-a-push-and-four-night-faults
        other_story: US1
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US3
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US4
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US5
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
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
  US3:
    tests:
      - path: crates/finder/tests/console/imaging_focus_arithmetic.rs
        status: new
        disposition: add
        assertion: "three each of 5.0, 4.6, 4.3, 4.1: record absent for four, 5.0 at five, 4.1 at twelve"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/console/imaging_focus_arithmetic.rs
        status: new
        disposition: add
        assertion: "a change drops the readings held: 6.0 at the fifth after it"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/console/imaging_focus_aid.rs
        status: existing
        disposition: replace
        assertion: "no tonight at three readings, 5.696576 arcsec at five with verdict no_record, good at six; 9 + 6 solver calls; the script and other values unchanged"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/console/imaging_focus_far_out.rs
        status: existing
        disposition: replace
        assertion: "no record of the old tile; 11.0 after five readings of the new one"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "a field read takes at least five frames and its record is within 2 percent of the simulator size"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "nothing settles: fifteen frames, unmeasurable, no record"
        decision: "spec.md:US3-S6"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: new
        disposition: add
        assertion: "readings settle but five are never held: fifteen frames, median 3.0, no_record and good, nothing noted"
        decision: "spec.md:US3-S7"
      - path: crates/finder/tests/console/imaging_focus_check.rs
        status: new
        disposition: add
        assertion: "a check ends after 3 readings and notes nothing"
        decision: "spec.md:US3-S8"
      - path: crates/finder/tests/console/imaging_focus_check.rs
        status: existing
        disposition: replace
        assertion: "the turned-focuser test steps 8 frames; its assertions unchanged"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/console/imaging_focus_arithmetic.rs
        status: new
        disposition: add
        assertion: "README and glossary"
        decision: "spec.md:US3-S9"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: existing
        disposition: replace
        assertion: "the aid is stopped once tonight record stands; assertions unchanged"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/console/setup_optics.rs
        status: existing
        disposition: replace
        assertion: "the aid is stopped once tonight record stands; assertions unchanged"
        decision: "spec.md:US3-S3"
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
      - path: docs/console-tour.md
        other_spec: 098-a-mosaic-panel-for-stars-only
        other_story: US1
        disposition: merge_order
        reason: "US1 of 098 last changed it (c8b73d0f)"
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
        other_spec: 096-a-push-and-four-night-faults
        other_story: US1
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US2
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US4
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US5
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: GLOSSARY.md
        other_spec: 095-an-imaging-plan-takes-a-mosaic
        other_story: US3
        disposition: merge_order
        reason: "US3 of 095 last changed it (d9ae9496)"
      - path: GLOSSARY.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US6
        disposition: concurrent
        reason: "Followed push there; Focus record, Field read and Settled reading here"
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
  US4:
    tests:
      - path: crates/finder/tests/console/status_cooler.rs
        status: new
        disposition: add
        assertion: "-24.2 frozen at -10: up at 170 s, look with the words and short word at 190 s"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/status_cooler.rs
        status: new
        disposition: add
        assertion: "18.0 falling 0.6 a minute for 45 min: up at every read"
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/console/status_cooler.rs
        status: new
        disposition: add
        assertion: "-7.0 at full power for 10 min: up"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/status_cooler.rs
        status: new
        disposition: add
        assertion: "back near, cooler off, new set point: each up at once; the third looks again after 190 s"
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/console/status_cooler.rs
        status: new
        disposition: add
        assertion: "below at 0 percent power and below with no power reported: up; above with no power reported: look"
        decision: "spec.md:US4-S5"
      - path: crates/finder/tests/console/status_cooler.rs
        status: new
        disposition: add
        assertion: "one failed status read does not start the 3 minutes again"
        decision: "spec.md:US4-S6"
      - path: crates/finder/tests/console/status_docs.rs
        status: existing
        disposition: replace
        assertion: "the README Status table row"
        decision: "spec.md:US4-S7"
      - path: crates/finder/tests/console/status_parts.rs
        status: existing
        disposition: replace
        assertion: "the row table as spec.md approval 8 names it: one full-power row becomes not holding, three edges of the old rule dropped, four rows keep their words"
        decision: "spec.md:US4-S1"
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
        other_spec: 095-an-imaging-plan-takes-a-mosaic
        other_story: US1
        disposition: merge_order
        reason: "US1 of 095 last changed it (a0b30969)"
      - path: crates/finder/src/status.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US5
        disposition: merge_order
        reason: "US5 of 073 last changed it (36677e02)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US1
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US2
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US3
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US5
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 096-a-push-and-four-night-faults
        other_story: US1
        disposition: concurrent
        reason: "one mod line each, far apart"
      - path: crates/finder/tests/console/main.rs
        other_spec: 096-a-push-and-four-night-faults
        other_story: US6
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
  US5:
    tests:
      - path: crates/finder/tests/motion/goto/wait.rs
        status: new
        disposition: add
        assertion: "no solve for 45 s, then solves: done, error under 60 arcsec"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/motion/goto/wait.rs
        status: new
        disposition: add
        assertion: "no solve at all: failed, no frame solved after settling, 60 to 65 s"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/motion/goto/wait.rs
        status: new
        disposition: add
        assertion: "a second sync waits the same"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/motion/goto/field.rs
        status: existing
        disposition: replace
        assertion: "solved but not taken: failed at 60 to 65 s, naming the last frame"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/console/model_docs.rs
        status: existing
        disposition: replace
        assertion: "README says When 60 s pass after settling"
        decision: "spec.md:US5-S5"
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
        other_spec: 096-a-push-and-four-night-faults
        other_story: US1
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US2
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US3
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
      - path: crates/finder/README.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US4
        disposition: concurrent
        reason: "each in its own section (plan.md trap 16)"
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
  US6:
    tests:
      - path: crates/finder/web/src/components/ImagingRunGoBack.test.tsx
        status: new
        disposition: add
        assertion: "going_back is an alert with Stop imaging run and no stage list; the start form sentence below the start button"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/console/imaging_run_go_back_docs.rs
        status: new
        disposition: add
        assertion: "the safety, architecture and glossary sentences; the pinned plan sentence stays"
        decision: "spec.md:US6-S2"
    preserved_behavior:
      - "every other state of a run is shown as before: ImagingRunBlock.test.tsx and image-phone.spec.ts pass unedited"
    checks:
      development:
        - "npm --prefix crates/finder/web test -- ImagingRun"
        - "cargo nextest run -p finder --test console imaging_run_go_back_docs"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/ImagingRunBlock.tsx
      - crates/finder/web/src/components/ImagingRunGoBack.test.tsx
      - docs/safety-and-security.md
      - docs/architecture.md
      - GLOSSARY.md
      - crates/finder/tests/console/imaging_run_go_back_docs.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 098-a-mosaic-panel-for-stars-only
        other_story: US1
        disposition: merge_order
        reason: "US1 of 098 last changed it (c8b73d0f)"
      - path: crates/finder/web/src/components/ImagingRunBlock.tsx
        other_spec: 079-image-holds-the-imaging-plan
        other_story: US3
        disposition: merge_order
        reason: "US3 of 079 last changed it (c2280a09)"
      - path: docs/safety-and-security.md
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US3
        disposition: merge_order
        reason: "US3 of 092 is the last story that changed it (c269bcf4)"
      - path: docs/architecture.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "US11 of 077 is the last story that changed it (7e1013f8)"
      - path: GLOSSARY.md
        other_spec: 095-an-imaging-plan-takes-a-mosaic
        other_story: US3
        disposition: merge_order
        reason: "US3 of 095 last changed it (d9ae9496)"
      - path: GLOSSARY.md
        other_spec: 096-a-push-and-four-night-faults
        other_story: US3
        disposition: concurrent
        reason: "Followed push here; Focus record, Field read and Settled reading there"
      - path: crates/finder/tests/console/main.rs
        other_spec: 096-a-push-and-four-night-faults
        other_story: US4
        disposition: concurrent
        reason: "one mod line each, far apart"
    open_questions: []
```
