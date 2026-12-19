# Implementation Plan: Track Turns Where Its Rate Turns, and a Run Waits on a Doubted Aim

**Branch**: `093-reversal-and-doubted-aim` | **Date**: 2026-12-19 | **Spec**: `spec.md`

## Summary

Two separate fixes from a field night, one story each, neither using the other's code:

1. **US1** (N14): Track turns an axis's gear round where the axis's corrected rate, the
   feed-forward rate plus the tracking offset, changes sign; its forecast of that change adds the
   tracking offset; and `commanded()` judges a rate against the gear by the corrected rate, not
   the feed-forward alone. The control law, what the offset learns, and where it is zeroed stay as
   they are. About 60 lines of `crates/finder/src/tracking.rs`, one README paragraph, a new
   crossing test on the simulator, and one landed test's start time (owner approval 2).
2. **US2** (N10): while the relation holds an aim reading it set aside, the run's centring makes no
   step and solves again until the relation replaces the aim point (then the run re-points as
   today) or clears the doubt (then it steps as 057 has it). The run's idle limit counts solves
   that gave the relation an aim reading, and four solves in a row that gave none end the centring
   as today (D2). The run's `Centre` gains `aim_read` and `aim_doubted`, filled by the console's
   solver part from the imaging view's relation. Track's control law, 038's push rule and the run's
   words stay as they are.

## Technical Context

- **Language**: Rust, `crates/finder` only. No page code; nothing under `crates/finder/web`.
- **Gates** (`ergane.yaml` at 807a6c19): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings` and the two `cargo doc` runs
  with `-D warnings`; `test` = the page's `npm ci` and build, `cargo nextest run --workspace
  --all-targets --all-features --locked`, `cargo test --workspace --locked --doc`, then the page's
  typecheck, `format:check`, `npm test` and `CI=1 npm run e2e`. nextest runs each test in its own
  process.
- **Storage**: none new. `relation.json` is read through the imaging view only.
- **Constraints**: no crate added; `Cargo.toml`, `Cargo.lock` and `proto/` unchanged; no MCP tool's
  arguments or description change; no route changes; nothing under `crates/finder/web/dist` is
  committed (#525). Sky terms only: the reversal rule reads two axis rates and their offsets,
  which any two-axis mount has (`docs/adr/0001-console-owns-pointing-scope-node-drives-axes.md`);
  nothing is tied to one mount's protocol.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. US1 changes when Track turns a gear; US2 changes when a run steps. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Two owner approvals edit landed tests, each keeping its check: five `Centre` literals gain two fields with today's values (compile only), and one run test starts 15 s after a transit instead of 15 s before (both its assertions kept). 015's night test is not loosened (D1). |
| III. Tests first, independent expectations | Oracles: the simulator's true telescope direction and imaging truth, M42's catalogue place, the rates the mount wrapper records, the relation's own counts in the imaging view, the script's call log and 041's words; the bounds are the diagnoses' measurements with margin. No expected value is read from the code under test. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. Track's reversal is safety-adjacent (it decides which way a motor turns): plan traps 3 to 7 say what to read twice. |
| V. Proven open source first | Looked for, from local sources only: a mount-control or PI-controller crate with a backlash or reversal rule (the local cargo registry holds none: no crate named for PID, control or mounts), and the repository's `reference-solutions/` (cedar-detect, cedar-solve and their docs: detection and solving only). Taken: none; both changes are a few lines inside existing code. |

## Project Structure

```text
crates/finder/src/tracking.rs                          US1  the corrected rate decides the gear's way, the forecast and commanded()
crates/finder/README.md                                US1 (a paragraph after the dead zone's); US2 (the run's tries paragraph and not_centred row)
crates/finder/tests/motion/tracking/crossing.rs        US1  new: the crossing rig, US1-S1 to US1-S5
crates/finder/tests/motion/tracking/mod.rs             US1  `mod crossing;` between `backlash` and `faults`
crates/finder/tests/motion/imaging_run.rs              US1  owner approval 2 (line 477)
crates/finder/src/imaging/run.rs                       US2  Centre's two fields; the centring loop's step gate and counts
crates/finder/src/imaging/run/console.rs               US2  ConsoleSolver::solve fills aim_read and aim_doubted
crates/finder/src/imaging/run/script.rs                US2  the default solve answers aim_read true, aim_doubted false
crates/finder/tests/motion/centre_doubt.rs             US2  new: the doubted aim on the centring rig, the scripted run, US2-S1 to US2-S10
crates/finder/tests/motion/main.rs                     US2  `mod centre_doubt;` between `centre_aim` and `centre_run`
crates/finder/tests/motion/centre_run.rs               US2  owner approval 1 (line 148)
crates/finder/tests/motion/imaging_run_centring.rs     US2  owner approval 1 (line 145)
crates/finder/tests/console/imaging_run_centring.rs    US2  owner approval 1 (line 17)
crates/finder/tests/console/imaging_run_script.rs      US2  owner approval 1 (lines 33 and 184)
```

## Interfaces

### Where Track turns an axis round (US1): `crates/finder/src/tracking.rs`

- **`commanded(rate, direction, offset, extra)`** (today `commanded(rate, direction, extra)`,
  `crates/finder/src/tracking.rs:2245-2254`): all in degrees a second. `base = rate + offset`;
  answer 0 when `base.signum() != direction` or `(base + extra) * direction < 0.0`, else
  `base + extra`. Today the first test reads `rate.signum()`.
- **The rate loop's direction** (`crates/finder/src/tracking.rs:1941-2002`): read the tracking
  offset once under the control lock for the turn; `next` is the sign of `rates[i] + offset[i] /
  3600.0` (the gear's way when that is exactly 0); `initial_opposite`, the take-up and the
  measurement read that `next`, unchanged otherwise.
- **The forecast** (`Shared::reversal`, `crates/finder/src/tracking.rs:1162-1183`): read the axis's
  tracking offset at the call and add it to every sampled rate. The rate loop still re-makes the
  forecasts once a minute and after a follow, a step or the keyhole
  (`crates/finder/src/tracking.rs:1904-1925`).
- **D1 (a)**: where `approaching` is true from the cached forecast and the axis is not `prepared`
  (`crates/finder/src/tracking.rs:1951-1962`), re-make that axis's forecast first, keep it as the
  cached one, and take up only if it is still approaching.
- **The once-a-second rate** (`crates/finder/src/tracking.rs:2022-2045`): `commanded(rates[i],
  direction[i], offset[i] / 3600.0, p[i] / 3600.0)` with `p` the proportional term while it lasts,
  else 0.
- **A sub's gap** (`serve_gaps`, `crates/finder/src/tracking.rs:1530-1565`): the base rate
  `commanded(rate, direction, offset, 0.0)`, the pulsed one `commanded(rate, direction, offset,
  want / 0.5 s)`, and the rate after the pulse `commanded(rate, direction, offset, 0.0)`; the
  pulse is `pulsed - base`, as today.
- **Unchanged**: the keyhole exit's direction (`crates/finder/src/tracking.rs:1349-1358`; the offset
  is zeroed at the keyhole's entry, `crates/finder/src/tracking.rs:1290`), the finder camera's
  learning (`crates/finder/src/tracking.rs:896-901`), the subs' learning
  (`crates/finder/src/tracking.rs:1484-1492`), `OFFSET_LIMIT` (`crates/finder/src/tracking.rs:113`),
  `forget`, `end` and `follow`.
- **README** (FR-003), a new paragraph after `crates/finder/README.md:598`, holding the sentence
  US1-S5 reads, then: "It takes up a measured backlash just before, or measures the backlash at
  the axis's first reversal, and until then sends no rate against the way the gear is loaded."

### The run's centring with a doubted aim (US2)

- **`Centre`** (`crates/finder/src/imaging/run.rs:362-371`) gains, after `aim_moved`:
  `pub aim_read: bool` ("whether the relation took an aim reading from this solve's frame, held or
  set aside: only such solves count toward the run's idle limit") and `pub aim_doubted: bool`
  ("whether the relation holds an aim reading it set aside: the run makes no step while it does").
- **The centring loop** (`crates/finder/src/imaging/run.rs:1259-1343`): the step branch at
  `crates/finder/src/imaging/run.rs:1307` reads `!centre.aim_moved && !centre.aim_doubted && tries
  < CENTRE_TRIES`. A new counter `blank` sits beside `idle`. Where today `idle += 1`
  (`crates/finder/src/imaging/run.rs:1327`): with `centre.aim_read`, `idle += 1` and `blank = 0`;
  without, `blank += 1`. The loop goes on while `idle < CENTRE_IDLE && blank < CENTRE_IDLE`; a try
  (re-point or step) sets both to 0. The warning or `not_centred` after it is today's.
  `CENTRE_IDLE`'s doc (`crates/finder/src/imaging/run.rs:1550`) says what it now counts.
- **`ConsoleSolver::solve`** (`crates/finder/src/imaging/run/console.rs:493-562`): after
  `imaging.solved(frame.id)` (`crates/finder/src/imaging/run/console.rs:517`), read
  `imaging.view().relation`; `aim_read` = `relation.last` is `Some` with `frame_id == frame.id` and
  outcome `Measured`, `Replaced` or `SetAside`; `aim_doubted` = `relation.set_aside > 0`; both
  false with no relation.
- **The script's default solve** (`crates/finder/src/imaging/run/script.rs:359-364`): `aim_read:
  true, aim_doubted: false`.
- **README** (FR-007): the tries paragraph (`crates/finder/README.md:2392-2395`) and the warning
  paragraph (`crates/finder/README.md:2409-2413`) say the rule US2-S10 reads; the `not_centred`
  row (`crates/finder/README.md:2375`) says "or four solves in a row gave the relation an aim
  reading and measured no new aim point, or four gave it none".

## What was read and measured, and what was not run

Read at 807a6c19: every file cited, the two diagnoses (the seat's notes, not in this repository)
and their simulator outputs, and the field night's after-action notes. **What moved since the
diagnoses** (both ran at 1ccfea40): `crates/finder/src/tracking.rs` is byte-for-byte the same
(blob 9438b63c); `crates/finder/src/imaging/run.rs` gained `By::Plan` (two lines, after line 76) and
`crates/finder/src/imaging/run/console.rs` gained `By::Plan`'s tool word and `api::halt` in
`repoint` and `stop` (`crates/finder/src/imaging/run/console.rs:308-330`), far from what US2 changes;
`session.rs`, `relation.rs` and `centre.rs` are unchanged. 077 added the plan's tests, which the
diagnoses could not run.

**The diagnoses' measurements** (simulator; the rigs are what spec.md § User Scenarios defines):

| N14, worst distance after due south | today | option A |
|---|---|---|
| M78 / NGC 2359, tilt gap, finder camera only | 77″ / 59″ | 4.9″ / 3.7″ |
| M78 / NGC 2359, tilt gap, every sub solving | 79″ / 59″ | 9.3″ / 7.0″ |
| M78 / NGC 2359, plain mount, both feeds | 7″ or under | 7.4″ or under |
| altitude take-up, tilt gap, finder camera only | +5.7 min | +10.1 / +9.4 min |

Option A in the motion test binary: 188 of 189 passed (`tracking::`, `steering*`, `aim_held`,
`dead_zone`, `nudge_track`, `imaging_track`, `track_pause`); 015's night test read 30.009″ at
123 s before transit (D1).

| N10, a relation-measured aim, then the eyepiece moved | today | option A |
|---|---|---|
| 360″, 614″, 900″, 2° slew | `pushed_away` 11 s after the step | stacking at +38.6 to +39.1 s, 1 to 2″ off M42 |
| 200″, 2° slew | stacks 201″ off | stacks 1″ off |
| a real 420″ push while stacking | `pushed_away` 5.5 s later | the same |
| 614″, finder camera frames every 2 s | `pushed_away` | `not_centred` from the 4-solve idle bound (FR-005 is the fix it named) |

Option A in the motion binary (`centre`, `imaging_run`, `aim_held`): 76 of 76 passed.

**Not run**: nothing was built or tested (no probe build, the owner 2026-12-04). Resting on reading
only:

1. D1 (a)'s re-made forecast: the diagnosis measured the once-a-minute forecast; the crossing
   scenarios' bounds have margin for either (the tilt gap's offset sits at its limit, so its
   forecast moves little within a minute).
2. US2-S4 (finder camera frames every 2 s): FR-005's reading count was named by the diagnosis, not
   run; that the run then stacks within 180 s rests on the trace of the run that ended
   `not_centred` (readings at alternate solves, three outliers by the fifth).
3. US2's gate in the `set_aside > 0` form: the diagnosis ran it on the slow-finder case and the 76
   landed tests; the other N10 cases ran in the `last.outcome == set_aside` form, where each solve
   gave a reading, so the two forms agree there.
4. Every "passes unchanged" in § Shapes beyond the runs above.
5. Owner approval 2 (the transit run): that 15 s after transit Track's first turn measures the
   altitude backlash at once (`initial_opposite`, `crates/finder/src/tracking.rs:1954`, with no
   backlash in that rig's session) and stays unsteady past the test's 30 s.
6. The number of take-ups at a crossing under FR-001 (§ Risks 1).

## Loop entries (US1): the first minute of each

FR-001 and FR-002 differ from today only while an axis's feed-forward rate is smaller in size than
its tracking offset, at most `OFFSET_LIMIT`, 0.752″/s: near that axis's reversal. At each entry into
the rate loop:

| Entry | Tracking offset at entry | First turn | First minute |
|---|---|---|---|
| Track on (015), `start_with_resets` rebuilds `Control` (`crates/finder/src/tracking.rs:346-401`) | 0 | today's: `next` from the feed-forward alone, `initial_opposite` as today (`crates/finder/src/tracking.rs:1954`) | the finder camera teaches 0.6/60 of each error while the proportional term removes 0.6 of it, so an entry error of e″ winds the offset to about e/60 ″/s (30″ → 0.5″/s; 45″ or more → the limit). Where the feed-forward is smaller than that, FR-001 turns the gear (one take-up and 2 s settling) where today `commanded()` answers 0 to the corrections the offset asks for. For an M78-like altitude rate near due south (about 0.1″/s a minute), 0.5″/s moves the reversal about 5 min. |
| Here (072), `session.rs` starts a new tracker (`crates/finder/src/session.rs:1569`) | 0 | today's | as Track on |
| A restart (073), `end` zeroes the offset (`crates/finder/src/tracking.rs:990`), the loop starts `direction = [0.0; 2]` (`crates/finder/src/tracking.rs:1849`) | 0 | today's | as Track on, from the restart's own error |
| A followed push (038), `follow` keeps the offset (`crates/finder/src/tracking.rs:459-473`); the next turn re-makes the forecasts (`crates/finder/src/tracking.rs:1904-1906`) | kept | the feed-forward at the new place plus the kept offset, against the gear: a take-up at once if they differ | as before the push; `forget` clears the proportional term and the samples, not the offset |
| A nudge's or centring's step (055, 057), `step_between` keeps the offset (`crates/finder/src/tracking.rs:514-554`); the step approaches against `control.direction` (`crates/finder/src/tracking.rs:1685-1740`); forecasts are re-made after it (`crates/finder/src/tracking.rs:1909-1919`) | kept | the gear's way is the corrected rate's, and the step's approach follows it | 1 s plus `SETTLE` quiet, then as before |
| The first reversal's backlash measurement (015 US5), `crates/finder/src/tracking.rs:1976-1996` | any | starts where the corrected rate changes sign | measured as today by `settle` (`crates/finder/src/tracking.rs:1373-1413`) |
| The keyhole exit (015), `crates/finder/src/tracking.rs:1349-1358` | 0 (zeroed at entry) | today's | today's |
| A stack's gap (036), `serve_gaps` (`crates/finder/src/tracking.rs:1416-1592`) | kept | FR-002's test for the pulse and the rate after it | a lapsed claim keeps the offset as the subs left it, as today |

## Shapes that existing tests pin

- **US1, run under option A by the diagnosis**: 188 of the motion binary's `tracking::`,
  `steering*`, `aim_held`, `dead_zone`, `nudge_track`, `imaging_track` and `track_pause` tests pass;
  `tracking::night::an_hour_covers_transit_too_low_and_keyhole` does not (D1).
- **US1, by reading**: the rest of the motion binary and the console, mcp and cli binaries track
  M42 at or near `support::START`, about 54 min before its transit, where its altitude and azimuth
  rates are several arcseconds a second (about 3.7″/s in altitude), far above 0.752″/s; or planets
  with no pointings, whose offset stays 0; or scripted trackers. Their commands are today's. The one
  exception found is the transit run, `crates/finder/tests/motion/imaging_run.rs:476` (owner
  approval 2). 015's backlash tests (`crates/finder/tests/motion/tracking/backlash.rs`) start on
  target with noiseless pointings, so their offset stays near 0; the diagnosis ran them.
- **US2, run under option A by the diagnosis**: 76 of 76 motion tests matching `centre`,
  `imaging_run` and `aim_held`. **By reading**: their relation holds no set-aside reading while a
  run centres, so `aim_doubted` is false and every solve gives a reading or none does, which FR-005
  counts as today; the console tests that set readings aside
  (`crates/finder/tests/console/setup_kept.rs:296`) start no run while they are set aside; the
  scripted run tests answer today's loop with approval 1's values; 077's plan tests run plans over
  scripted or relation-free runs.
- **Words**: the run's messages and endings are unchanged, so the tests that pin `no new aim point
  yet` and `no new aim point could be measured`
  (`crates/finder/tests/console/imaging_run_centring.rs:111`,
  `crates/finder/tests/console/imaging_run_centring.rs:125`,
  `crates/finder/tests/console/imaging_run_words.rs:75`) pass unchanged. No landed test reads the
  README paragraphs US1 and US2 change.

## Where 093 meets 092 and 079

- **092** (the imaging plan's safety gates, draft PR #623): shares `crates/finder/README.md` only,
  in other sections (092: § MCP clients' plan bullets, § API rows, § One holder and § An imaging
  plan from `crates/finder/README.md:2537`; 093: after `crates/finder/README.md:598` and
  `crates/finder/README.md:2375-2413`, the nearest about 125 lines from 092's), and
  `crates/finder/tests/motion/main.rs`, one `mod` line each (092's `imaging_plan_stop_first` after
  `imaging_plan_kept`, 093's `centre_doubt` after `centre_aim`, nine lines apart). 092 writes no
  Track or run code; 093 writes no plan code. 092 reads a run's `pushed_away` as a push (its D3),
  which 093 keeps meaning a real push. They can build side by side; cross-spec order is advisory,
  and whichever lands second re-anchors its lines.
- **079** (the Image page's imaging plan, PR #624): page code and `DESIGN.md` only; no file in
  common. It shows the run's messages and endings, which 093 does not change. Side by side: yes.
- **091** (the focus record, a draft): it writes relation code; 093 reads the relation's view only
  and writes no relation code.

## Plan traps

1. **Size** (the 64 KiB line, 65,536 B; raw × 1.35, at Rust code edits × 2.2, a new test file ×
   1.05, README × 3.2, an edit of an existing test about 650 B a hunk):

   | Story | Code | README | New test | Test edits | Raw | % of the line |
   |---|---|---|---|---|---|---|
   | US1 | 2.4 KB × 2.2 = 5.3 | 0.5 × 3.2 = 1.6 | 14.0 × 1.05 = 14.7 | 1 × 0.65 = 0.7 (+ 1 `mod` line) | 22.3 KB | 46 % |
   | US2 | 2.5 × 2.2 = 5.5 | 0.9 × 3.2 = 2.9 | 17.0 × 1.05 = 17.9 | 5 × 0.65 = 3.3 (+ 1 `mod` line) | 29.6 KB | 61 % |

2. **The first crossing is not the peak.** An assert inside a sampling loop stops at the first
   sample over its bound. The crossing tests keep the largest distance over the whole span and
   assert after it, printing that peak; if 015's night test fails, report its first target's
   full-span peak, not the first crossing.
3. **One offset per turn.** Read `tracking_offset` once under the control lock in each turn and use
   that value for `next`, the take-up's check and every `commanded()` of the turn; a second read
   could straddle a pointing that changes it.
4. **Units.** `tracking_offset` and the proportional term are arcseconds a second; feed-forward
   rates and `commanded()` are degrees a second (÷ 3600).
5. **The pulse stays the pulse.** Pass the offset as the base and only the pulse as the extra, so
   the displacement a gap records (`pulsed − base` over the pulse's time,
   `crates/finder/src/tracking.rs:1539-1564`) is the pulse's alone.
6. **Forecasts stay cached** (D1 (a)). Only the turn that would take a gear up ahead of a reversal
   re-makes that axis's forecast; every other forecast stays once a minute, which keeps long
   paused-time tests cheap (`crates/finder/src/tracking.rs:1159-1161`).
7. **The keyhole exit is unchanged**: its offset is 0, so its feed-forward is the corrected rate.
8. **Read the relation after the solve.** The aim reading is taken in the solve task before the
   solve is published (`crates/finder/src/imaging/solving.rs:429-465`); read `imaging.view()` after
   `imaging.solved(frame.id)` returns, and match `relation.last.frame_id` to the frame.
9. **Both counts reset on a try**; `blank` also resets on a solve with a reading, and `idle` does
   not reset on one without.
10. **Wrapped README lines.** The phrases US1-S5 and US2-S10 read cross line breaks; the tests
    collapse every run of whitespace to one space first.
11. **Every `Centre` literal** gets both fields: the five of approval 1 and the two in source
    (`crates/finder/src/imaging/run/console.rs:549`, `crates/finder/src/imaging/run/script.rs:359`);
    `crates/finder/tests/motion/planet_readers.rs:117` only names the type.
12. **Doc comments for what is new**: `Centre`'s two new public fields carry doc comments, as
    their neighbours do (`crates/finder/src/imaging/run.rs:363-370`).
13. **New test modules**: `mod crossing;` between `mod backlash;` and `mod faults;`
    (`crates/finder/tests/motion/tracking/mod.rs:1-2`); `mod centre_doubt;` between `mod
    centre_aim;` and `mod centre_run;` (`crates/finder/tests/motion/main.rs:10-11`).
14. **077's lines in the run's console part** (`repoint` and `stop`,
    `crates/finder/src/imaging/run/console.rs:262-330`) are not US2's: it changes `solve` only.
15. **The rigs give the values the scenarios name**: the centring rig is `Rig::new(17.0)` with
    `Rig::off`, `Rig::solve` and the simulator's `set_frame_interval`, `optics`/`set_optics` and
    `push_by`; the crossing rig records rates through `support::tracker::Recorded`. The doubted aim
    must be set up with Track off, because a shift of the eyepiece pixel while Track is on reads as
    a push in the simulator itself (the N10 diagnosis discarded that artefact).

## Risks

1. **More than one take-up at a crossing.** FR-001 follows the corrected rate with no hysteresis.
   Near a reversal the tracking offset moves with what the finder camera teaches (074 FR-009 learns
   inside the dead zone) and the feed-forward is small, so the corrected rate may cross zero more
   than once. Each crossing is a take-up (about 9 ms at the field's 0.0044°, 0.6 s at the
   simulator's default 0.3°) and 2 s of settling, which ends a stack's claim and drops a sub that
   spans it (040). The diagnosis bounded the distance, not the count; the field check counts them.
   If they cost too many subs, a rule that keeps a turned gear for a minute is the owner's later
   call, beside F1's option B.
2. **015's night test** (D1): the one landed test the diagnosis saw fail. If it still fails, the
   story stops for the owner; no bound is loosened.
3. **A start near a reversal** (§ Loop entries): the start's wound-up offset moves where FR-001
   turns the gear by minutes; the transit run's start moves past transit for this reason (approval 2).
4. **The relation's set-aside reading outlives a run** (`relation.json`): the next run waits for a
   reading that clears or replaces it, at most four readings or four solves without one.
5. **US2-S4 rests on reading** (§ What was read 2).

## Builders

No story carries a `persona:` line: the owner is choosing this weekend's builder. The five-factor
scores and tiers are in the seat's draft report.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers D1 and D2, and approvals 1 and 2.
2. Cynical review round 1, folded.
3. 077 has landed: met (807a6c19).

## Outside the factory

- **The field rule** (the owner): no imaging plan runs while nobody is at the telescope until this
  spec, 092's safety stories and the crash test have landed on the kit the scope node runs.
- **The field check for US1** (from the N14 diagnosis): hold one target through due south with
  Track only, then with a stack, recording once a second from 2 min before to 20 min after the
  altitude rate sent, `tracking_offset`, the distance with its north and east signs, and the
  tracker's pause word (each `reversing` is a take-up). Pass: no distance over 20″ from 5 to 20 min
  after due south on either hold. Level the base first (the reversal's shift grows with the tilt).
- **The field check for US2** (from the N10 diagnosis): let the relation measure the aim point on a
  target above 65° altitude, then start a run hands-off on one near 30°. Expect `relation.set_aside`
  1, 2, then replaced; Track off and on once; the run stacks; no `pushed_away`; no model epoch beyond
  the GoTo's. Then push the telescope 6′ or more while stacking: `pushed_away` within about 6 s.
- **The owner's later call**: F1's option B (zero the tracking offset at each reversal), after the
  field night on option A.

## Refinement Record

Drafted on 2026-12-19 against `main` at 807a6c19; nothing built or run (§ What was read). Writes
come from the task text. Each story that first writes an existing file, in this file's story
order, names the landed spec story that last wrote it on `main` (`merge_order`; every such spec is
in `depends_on_landed`). The two stories build side by side and both write
`crates/finder/README.md`; US2 names US1 with `disposition: concurrent`, matching spec.md § Work
Graph's `concurrent_with`. Every choice the record rests on is an owner decision or approval in
spec.md, open until the flip.

```yaml
version: 1
reviewed_revision: 807a6c19
stories:
  US1:
    tests:
      - path: crates/finder/tests/motion/tracking/crossing.rs
        status: new
        disposition: add
        assertion: "tilt gap (mount 4.5 deg, model 2.24 deg toward 210), finder camera only, M78 and NGC 2359, Track from -25 to +30 min about the altitude maximum: every 0.5 s distance from the maximum to +30 min at most 20 arcsec; state tracking at the end"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/motion/tracking/crossing.rs
        status: new
        disposition: add
        assertion: "tilt gap, every sub solving (gap, 2.5 s, middle, 4 s, steer 2.5 s later with +0.3 E -0.3 N), M78 and NGC 2359: every distance from the maximum to +30 min at most 20 arcsec; state tracking at the end"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/motion/tracking/crossing.rs
        status: new
        disposition: add
        assertion: "tilt gap, finder camera only, M78 and NGC 2359: the first altitude rate of exactly -0.5 deg/s that Recorded records comes more than 480 s after the altitude maximum"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/motion/tracking/crossing.rs
        status: new
        disposition: add
        assertion: "plain mount (both 2.24 deg), M78 and NGC 2359, finder camera only and every sub solving: every distance from the maximum to +30 min at most 15 arcsec"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/motion/tracking/crossing.rs
        status: new
        disposition: add
        assertion: "README with whitespace collapsed holds: Track turns an axis's gear round where the pointing model's rate for that axis plus the rate Track adds to it changes sign, not where the model's rate alone does"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/motion/imaging_run.rs
        status: existing
        disposition: replace
        assertion: ":477 unsteady_transit_keeps_the_run_waiting_for_the_tracker starts Rig::at(support::START + 3242.7 + 15.0, M42) (was - 15.0); both assertions kept: state tracking and the waiting message after 30 s"
        decision: "spec.md:FR-001"
    preserved_behavior:
      - "015 US5: the backlash tests in crates/finder/tests/motion/tracking/backlash.rs pass unchanged (run under option A by the diagnosis)"
      - "015's night test tracking::night::an_hour_covers_transit_too_low_and_keyhole is not edited; if it misses its 30 arcsec bound the story stops and reports the full-span peak (D1)"
      - "038's push tests (tracking::push, tracking::push_back), 073's restart and fault tests (tracking::restart, tracking::faults), 072's Here (tracking::here, tracking::here_view), 036's steering tests and 074's dead zone and aim tests pass unchanged (run under option A by the diagnosis)"
      - "what the tracking offset learns and where it is zeroed are unchanged: 074 FR-009, 036 FR-009, end, keyhole and start"
    checks:
      development:
        - "cargo nextest run -p finder --test motion tracking::"
        - "cargo nextest run -p finder --test motion steering aim_held dead_zone nudge_track imaging_track track_pause imaging_run"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/tracking.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/tracking/crossing.rs
      - crates/finder/tests/motion/tracking/mod.rs
      - crates/finder/tests/motion/imaging_run.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/tracking.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US2
        disposition: merge_order
        reason: "093 depends_on_landed 074, whose US2 last changed tracking.rs (0a622dae)"
      - path: crates/finder/README.md
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "093 depends_on_landed 077, whose US11 last changed README.md (7e1013f8), in § An imaging plan, not 093's places; 093's US2 writes it beside US1 (concurrent)"
      - path: crates/finder/tests/motion/tracking/mod.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US2
        disposition: merge_order
        reason: "093 depends_on_landed 073, whose US2 last changed tracking/mod.rs (1ef6741f)"
      - path: crates/finder/tests/motion/imaging_run.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US2
        disposition: merge_order
        reason: "093 depends_on_landed 073, whose US2 last changed imaging_run.rs (1ef6741f)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "centring rig at 17 deg, doubted aim of 360 at 30, 614 at 30 and 900 at 200 arcsec: stacking within 120 s of POST /api/imaging/run; no session read holds track.push; relation.set_aside read 1 then 2 before stacking; model.epoch at most 1 more than before the post"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "doubted aim 614 at 30: 60 s after stacking the run still stacks and Rig::off(m42()) is at most 20 arcsec"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "doubted aim 200 at 30 (under 5 arcmin): 60 s after stacking the run still stacks and Rig::off(m42()) is at most 20 arcsec"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "doubted aim 614 at 30 with finder camera frames every 2 s from 3 s before the post: stacking within 180 s, never ended, no track.push"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "doubted aim 0 at 30, stacking; 15 s later push_by(0.0, -420/3600): ended pushed_away within 10 s of the push"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "scripted run, four solves 600 off, aim_read true, aim_doubted true: centre called 0 times, four solver.solve calls, message Ended: M42 is 10.0' from the sensor's centre and no new aim point could be measured."
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "scripted run, eight solves 600 off, aim_doubted true, aim_read false/true alternating from false: centre 0 times, eight solver.solve calls, the same ended message"
        decision: "spec.md:US2-S7"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "scripted run, four solves 600 off, aim_read false, aim_doubted true: centre 0 times, four solver.solve calls, the same ended message"
        decision: "spec.md:US2-S8"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "scripted run, 300 off doubted, 300 off not doubted (both read, neither moving the aim), then 0 off: stacking with centre called exactly once and centring.tries 1"
        decision: "spec.md:US2-S9"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "README with whitespace collapsed holds: While the relation has an aim reading set aside, the run makes no step; and: four solves in a row that give the relation an aim reading and measure no new aim point, or four in a row that give it none"
        decision: "spec.md:US2-S10"
      - path: crates/finder/tests/motion/centre_run.rs
        status: existing
        disposition: replace
        assertion: ":148 the Centre literal gains aim_read: true, aim_doubted: false; every assertion kept (three steps counted as measured)"
        decision: "spec.md:FR-006"
      - path: crates/finder/tests/motion/imaging_run_centring.rs
        status: existing
        disposition: replace
        assertion: ":145 the Centre literal gains aim_read: true, aim_doubted: false; every assertion kept"
        decision: "spec.md:FR-006"
      - path: crates/finder/tests/console/imaging_run_centring.rs
        status: existing
        disposition: replace
        assertion: ":17 the Centre literal in the solves helper gains aim_read: true, aim_doubted: false; every assertion kept, the idle words at :111 and :125 among them"
        decision: "spec.md:FR-006"
      - path: crates/finder/tests/console/imaging_run_script.rs
        status: existing
        disposition: replace
        assertion: ":33 (centred) and :184 the Centre literals gain aim_read: true, aim_doubted: false; every assertion kept"
        decision: "spec.md:FR-006"
    preserved_behavior:
      - "038's push rule and a real push ending a run pushed_away: imaging_run.rs's push tests pass unchanged"
      - "057's centring when nothing is doubted: centre_run.rs's three-steps test passes with approval 1's values"
      - "074 FR-002: aim_held.rs and centre_aim.rs pass unchanged (run under option A by the diagnosis)"
      - "077 FR-016: a run's pushed_away ends the plan; the plan tests pass unchanged"
      - "the run's words: imaging_run_words.rs and imaging_run_centring.rs's messages are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test motion centre imaging_run aim_held imaging_plan"
        - "cargo nextest run -p finder --test console imaging_run"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/run.rs
      - crates/finder/src/imaging/run/console.rs
      - crates/finder/src/imaging/run/script.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/centre_doubt.rs
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/motion/centre_run.rs
      - crates/finder/tests/motion/imaging_run_centring.rs
      - crates/finder/tests/console/imaging_run_centring.rs
      - crates/finder/tests/console/imaging_run_script.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/run.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US5
        disposition: merge_order
        reason: "093 depends_on_landed 077, whose US5 last changed run.rs (30b80f94): By::Plan, not the centring loop"
      - path: crates/finder/src/imaging/run/console.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US5
        disposition: merge_order
        reason: "093 depends_on_landed 077, whose US5 last changed run/console.rs (30b80f94): repoint and stop, not solve"
      - path: crates/finder/src/imaging/run/script.rs
        other_spec: 037-imaging-run
        other_story: US12
        disposition: merge_order
        reason: "093 depends_on_landed 037, whose US12 last changed run/script.rs (1ea5eb62)"
      - path: crates/finder/README.md
        other_spec: 093-reversal-and-doubted-aim
        other_story: US1
        disposition: concurrent
        reason: "US1 adds a paragraph after 598; US2 edits 2375, 2392-2395 and 2409-2413, about 1,800 lines away"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US11
        disposition: merge_order
        reason: "093 depends_on_landed 077, whose US11 last changed motion/main.rs (7e1013f8)"
      - path: crates/finder/tests/motion/centre_run.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US3
        disposition: merge_order
        reason: "093 depends_on_landed 057, whose US3 last changed centre_run.rs (30f6c00e)"
      - path: crates/finder/tests/motion/imaging_run_centring.rs
        other_spec: 041-imaging-run-on-the-rig
        other_story: US5
        disposition: merge_order
        reason: "093 depends_on_landed 041, whose US5 last changed motion/imaging_run_centring.rs (6f7cdccc)"
      - path: crates/finder/tests/console/imaging_run_centring.rs
        other_spec: 041-imaging-run-on-the-rig
        other_story: US5
        disposition: merge_order
        reason: "093 depends_on_landed 041, whose US5 last changed console/imaging_run_centring.rs (6f7cdccc)"
      - path: crates/finder/tests/console/imaging_run_script.rs
        other_spec: 037-imaging-run
        other_story: US13
        disposition: merge_order
        reason: "093 depends_on_landed 037, whose US13 last changed imaging_run_script.rs (b4d7e2c5)"
    open_questions: []
```
