# Implementation Plan: Track Turns Where Its Rate Turns, and a Run Waits on a Doubted Aim

**Branch**: `093-reversal-and-doubted-aim` | **Date**: 2026-12-19 | **Spec**: `spec.md`

## Summary

Two separate fixes from a field night, one story each, neither using the other's code, and the
owner's setting for the run's give-up limit, built on the second:

1. **US1** (N14): Track turns an axis's gear round only at a turn whose corrected rate, the
   feed-forward rate plus the tracking offset, has held the other sign at every turn for 45 s (the
   dwell, D3 (a)); `commanded()` judges a rate against the gear by the corrected rate, not the
   feed-forward alone; and the anticipatory take-up, its forecast and its latch go. The control
   law, what the offset learns, where it is zeroed, a start's first turn and the keyhole stay as
   they are. About 70 changed lines of `crates/finder/src/tracking.rs`, one README paragraph and a
   new crossing test on the simulator; no landed test is edited.
2. **US2** (N10): once the relation has set aside one of the run's own aim readings, the run's
   centring makes no step and solves again until the relation replaces the aim point (then the run
   re-points as today) or holds one of the run's readings (then it steps as 057 has it). A
   set-aside reading from before the run does not count. The run's idle limit counts solves that
   gave the relation an aim reading, and four solves in a row that gave none end the centring as
   today (D2). The run's `Centre` gains `reading` (`Held`, `SetAside` or `None`), filled by the
   console's solver part from the imaging view's `relation.last`. Track's control law, 038's push
   rule and the run's words stay as they are.
3. **US3** (D2, D4): the four becomes the session's `centre_idle`, a whole number from 2 to 12, 4
   unless set, run-only like the dead zone. `PUT /api/session`, MCP's `set_session` and a new
   `Centring` section on the Settings page set it; the run reads it after every solve through a
   defaulted `SolveSteps::idle_limit`, so a change reaches a running run at its next solve. About
   60 changed lines of Rust, 40 of page source, three README edits, one sentence or row in each of
   the three documents that spell out the Settings page's order (063 FR-033), a new motion test
   file, a new page test file and owner approval 2's two refusal lines.

## Technical Context

- **Language**: Rust, `crates/finder` only, for US1 and US2; US3 also writes page source under
  `crates/finder/web/src` (TypeScript and React, as the Settings page is written), never `dist`.
- **Gates** (`ergane.yaml` at 807a6c19): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings` and the two `cargo doc` runs
  with `-D warnings`; `test` = the page's `npm ci` and build, `cargo nextest run --workspace
  --all-targets --all-features --locked`, `cargo test --workspace --locked --doc`, then the page's
  typecheck, `format:check`, `npm test` and `CI=1 npm run e2e`. nextest runs each test in its own
  process.
- **Storage**: none new. `relation.json` is read through the imaging view only; `centre_idle` is
  run-only and never reaches the session's state file.
- **Constraints**: no crate added; `Cargo.toml`, `Cargo.lock` and `proto/` unchanged; only MCP's
  `set_session` changes its arguments, description and refusal words (US3); no route is added,
  and `PUT /api/session` takes one more field (US3); no npm package is added; nothing under
  `crates/finder/web/dist` is committed (#525). Sky terms only: the reversal rule reads two axis rates and their offsets,
  which any two-axis mount has (`docs/adr/0001-console-owns-pointing-scope-node-drives-axes.md`);
  nothing is tied to one mount's protocol.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. US1 changes when Track turns a gear; US2 changes when a run steps. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Two owner approvals edit landed tests: five `Centre` literals gain one field with today's value and four imports gain its type (compile only, approval 1); two refusal assertions name `centre_idle` (approval 2). 015's night test is not edited or loosened (§ 015's night test). |
| III. Tests first, independent expectations | Oracles: the simulator's true telescope direction and imaging truth, M42's catalogue place, the rates the mount wrapper records, the relation's own counts in the imaging view, the script's call log, 041's words, and for US3 the session's answers, the state file's bytes and the page's own words; the bounds are the diagnoses' measurements with margin. No expected value is read from the code under test. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. Track's reversal is safety-adjacent (it decides which way a motor turns): plan traps 3 to 7 say what to read twice. |
| V. Proven open source first | Looked for, from local sources only: a mount-control or PI-controller crate with a backlash, reversal or hysteresis rule (the local cargo registry holds none: no crate named for PID, control or mounts), and the repository's `reference-solutions/` (cedar-detect, cedar-solve and their docs: detection and solving only). Taken: none; both changes are a few lines inside existing code. |

## Project Structure

```text
crates/finder/src/tracking.rs                          US1  the corrected rate and the dwell decide the gear's turn; commanded(); no anticipatory take-up
crates/finder/README.md                                US1 (a paragraph after the dead zone's); US2 (the run's tries paragraph and not_centred row)
crates/finder/tests/motion/tracking/crossing.rs        US1  new: the crossing rig, US1-S1 to US1-S5
crates/finder/tests/motion/tracking/mod.rs             US1  `mod crossing;` between `backlash` and `faults`
crates/finder/src/imaging/run.rs                       US2  `Reading`, Centre's `reading`; the centring loop's doubt, step gate and counts
crates/finder/src/imaging/run/console.rs               US2  ConsoleSolver::solve fills `reading`
crates/finder/src/imaging/run/script.rs                US2  the default solve answers Reading::Held
crates/finder/tests/motion/centre_doubt.rs             US2  new: the centring rig and the scripted run, US2-S1 to US2-S11
crates/finder/tests/motion/main.rs                     US2  `mod centre_doubt;` between `centre_aim` and `centre_run`
crates/finder/tests/motion/centre_run.rs               US2  owner approval 1 (lines 15 and 148)
crates/finder/tests/motion/imaging_run_centring.rs     US2  owner approval 1 (lines 9 and 145)
crates/finder/tests/console/imaging_run_centring.rs    US2  owner approval 1 (lines 8 and 17)
crates/finder/tests/console/imaging_run_script.rs      US2  owner approval 1 (lines 9, 33 and 184)
crates/finder/src/session.rs                           US3  `centre_idle`: SessionEdit, SessionView, Values, its check and its accessor
crates/finder/src/mcp/tools.rs                         US3  SessionArguments, set_session's description and refusal, set_target's check
crates/finder/src/imaging/run.rs                       US3  SolveSteps::idle_limit; the loop reads it after each solve
crates/finder/src/imaging/run/console.rs               US3  ConsoleSolver::idle_limit reads the session
crates/finder/src/imaging/run/script.rs                US3  Script::set_idle_limit and the script's idle_limit
crates/finder/README.md                                US3  (the PUT /api/session row; a sentence in the run's tries paragraph)
crates/finder/web/src/components/SetupPage.tsx         US3  the `Centring` section after `Chart rotation`
crates/finder/web/src/api.ts                           US3  ObservingSession's `centre_idle`
crates/finder/web/src/useSession.ts                    US3  SessionEdit's `centre_idle`; the read keeps it
crates/finder/tests/motion/centre_idle.rs              US3  new: US3-S1 to US3-S8
crates/finder/tests/motion/main.rs                     US3  `mod centre_idle;` between `centre_doubt` and `centre_run`
crates/finder/web/src/components/SetupCentring.test.tsx  US3  new: US3-S9 to US3-S11
crates/finder/tests/mcp/session_rotation.rs            US3  owner approval 2 (line 34)
crates/finder/tests/mcp/session_tools.rs               US3  owner approval 2 (line 206)
DESIGN.md                                              US3  § Settings page names Centring in its place
.impeccable/design.json                                US3  the Settings Page entry's description
docs/console-tour.md                                   US3  the page list and the Settings table's Centring row
```

## Interfaces

### Where Track turns an axis round (US1): `crates/finder/src/tracking.rs`

- **`commanded(rate, direction, offset, extra)`** (today `commanded(rate, direction, extra)`,
  `crates/finder/src/tracking.rs:2245-2254`): all in degrees a second. `base = rate + offset`;
  answer 0 when `base.signum() != direction` or `(base + extra) * direction < 0.0`, else
  `base + extra`. Today the first test reads `rate.signum()`.
- **`REVERSE_DWELL`**, a new constant of 45 s with a doc comment naming D3: the dwell.
- **The rate loop's turn** (`crates/finder/src/tracking.rs:1941-2002`): read the tracking offset
  once under the control lock for the turn; `next` is the sign of `rates[i] + offset[i] / 3600.0`
  (the gear's way when that is exactly 0). A new per-axis `opposed_since: [Option<f64>; 2]`, in
  console seconds, replaces `forecast` and `prepared`. With the gear's way not yet set
  (`direction[i] == 0.0`), the turn is today's: `initial_opposite` takes up or measures at once
  (`crates/finder/src/tracking.rs:1954`). Otherwise, when `next == direction[i]`, clear
  `opposed_since[i]`; when it differs, start it if empty, and once `now - since >= REVERSE_DWELL`
  take up the measured backlash (`take_up` with `next`) or start the measurement
  (`crates/finder/src/tracking.rs:1976-1996`), set `direction[i] = next` and clear it. Clear both
  after a nudge's or centring's step and after the keyhole pass, where the loop reset its
  forecasts (`crates/finder/src/tracking.rs:1909-1919`, `crates/finder/src/tracking.rs:1927-1935`).
- **Removed**: `Shared::reversal` and its comment (`crates/finder/src/tracking.rs:1159-1183`), the
  `forecast` and `prepared` arrays and every line that sets them, and the `approaching` test.
  `FORECAST_S` and `refresh_at` stay: `keyhole_entry` uses them
  (`crates/finder/src/tracking.rs:1922-1925`). The keyhole's own take-up comment
  (`crates/finder/src/tracking.rs:1348-1349`) drops "just as at a forecast reversal".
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
  `forget`, `end`, `follow` and `take_up`.
- **README** (FR-003), a new paragraph after `crates/finder/README.md:598`, holding the sentence
  US1-S5 reads, then: "It then takes up the measured backlash, or measures the backlash at the
  axis's first reversal; until then it sends no rate against the way the gear is loaded."

### The run's centring with a doubted aim (US2)

- **`Reading`** (new, beside `Centre` in `crates/finder/src/imaging/run.rs`): `pub enum Reading {
  None, Held, SetAside }`, deriving `Debug, Clone, Copy, PartialEq, Eq`, each variant with a doc
  comment ("the relation took no aim reading from this solve's frame"; "it held the reading, or
  replaced what it held with it"; "it set the reading aside").
- **`Centre`** (`crates/finder/src/imaging/run.rs:362-371`) gains, after `aim_moved`, `pub reading:
  Reading` ("what the relation made of this solve's aim reading: only a `SetAside` of the run's
  own makes the run doubt its aim, and only `Held` or `SetAside` counts toward its idle limit").
- **The centring loop** (`crates/finder/src/imaging/run.rs:1259-1343`): beside `idle`, a `blank`
  count and a `doubted` flag, both starting clear. After each solve, `SetAside` sets `doubted`
  and `Held` clears it. The step branch (`crates/finder/src/imaging/run.rs:1307`) reads
  `!centre.aim_moved && !doubted && tries < CENTRE_TRIES`. Where today `idle += 1`
  (`crates/finder/src/imaging/run.rs:1327`): with `Reading::None`, `blank += 1`; otherwise `idle += 1`
  and `blank = 0`. The loop goes on while `idle < CENTRE_IDLE && blank < CENTRE_IDLE`; a try
  (re-point or step) sets both counts to 0. The warning or `not_centred` after it is today's.
  `CENTRE_IDLE`'s doc (`crates/finder/src/imaging/run.rs:1550`) says what it now counts.
- **`ConsoleSolver::solve`** (`crates/finder/src/imaging/run/console.rs:493-562`): after
  `imaging.solved(frame.id)` (`crates/finder/src/imaging/run/console.rs:517`), read
  `imaging.view().relation`; `reading` is `Held` when `relation.last` names `frame.id` with
  outcome `Measured` or `Replaced`, `SetAside` when it names it with `SetAside`, and `None`
  otherwise (another frame, `no_live_pointing`, `moving`, `off_frame`, or no relation).
- **The script's default solve** (`crates/finder/src/imaging/run/script.rs:359-364`): `reading:
  Reading::Held`.
- **README** (FR-007): the tries paragraph (`crates/finder/README.md:2395-2398`) and the warning
  paragraph (`crates/finder/README.md:2412-2416`) say the rule US2-S10 reads; the `not_centred`
  row (`crates/finder/README.md:2378`) says "or four solves in a row gave the relation an aim
  reading and measured no new aim point, or four gave it none".

### The centring idle limit as a setting (US3)

- **The session** (`crates/finder/src/session.rs`), each beside `dead_zone`:
  - `SessionEdit` (`crates/finder/src/session.rs:606-608`) gains `pub centre_idle: Option<f64>`
    with `#[serde(default, deserialize_with = "present_number")]` and the doc comment "Run-only
    centring idle limit, a whole number from 2 to 12; null is invalid."
  - `SessionView` (`crates/finder/src/session.rs:862-864`) gains `pub centre_idle: Option<u32>`,
    `skip_serializing_if = "Option::is_none"`, "Run-only centring idle limit, absent at its
    default of 4."
  - `Values` (`crates/finder/src/session.rs:913-915`) gains `centre_idle: u32`, "Run-only: never
    written to session.json.", defaulting to `crate::imaging::run::CENTRE_IDLE`
    (`crates/finder/src/session.rs:965`); `view` (`crates/finder/src/session.rs:1063`) answers it
    only while it is not `CENTRE_IDLE`.
  - `edited` checks it beside `dead_zone` (`crates/finder/src/session.rs:2652-2657`): a value
    that is not finite and whole, or outside 2 to 12, answers `SessionError::Invalid("centre_idle
    must be a whole number from 2 to 12")` before any field changes; it applies it beside
    `dead_zone` (`crates/finder/src/session.rs:2686-2688`) as `multiple as u32`.
  - The state file's load (`crates/finder/src/session.rs:2863-2867`) passes `centre_idle: None`;
    `write_state` writes no `centre_idle`, as it writes no `dead_zone`.
  - `pub fn centre_idle(&self) -> u32` beside `held_camera`
    (`crates/finder/src/session.rs:2532-2535`), reading `Values` under the lock: "The run's
    centring idle limit (093 FR-008)."
  - `Session::edit` (`crates/finder/src/session.rs:2539-2571`) needs nothing more: nothing is
    pushed to a running tracker or run; the run asks.
- **MCP** (`crates/finder/src/mcp/tools.rs`): `SessionArguments`
  (`crates/finder/src/mcp/tools.rs:214-219`) gains `centre_idle: Option<u32>` after `dead_zone`
  (schema only, so the listing says integer); `set_session`'s description
  (`crates/finder/src/mcp/tools.rs:1020`) becomes "Change only the observing session's site,
  minimum altitude, target, the finder camera's dead zone (dead_zone, 1 to 10 times its noise, 3
  unless set) and how many solves in a row an imaging run's centring waits without getting
  nearer (centre_idle, 2 to 12, 4 unless set). The site cannot change while a mount is
  connected."; its destructure names `centre_idle: _` and its refusal
  (`crates/finder/src/mcp/tools.rs:1046`) reads `set_session changes only site, min_alt_deg,
  dead_zone, centre_idle and target`; `set_target`'s destructure
  (`crates/finder/src/mcp/tools.rs:990-1007`) names `centre_idle` and refuses it with its own
  words.
- **The run** (`crates/finder/src/imaging/run.rs`): `SolveSteps`
  (`crates/finder/src/imaging/run.rs:373-380`) gains `fn idle_limit(&self) -> u32 { CENTRE_IDLE }`
  with the doc comment "How many solves in a row the centring waits without getting nearer, for
  each of its two counts; asked after every solve, so a change reaches a running run (093
  FR-009)." The `Steps` doc comment (`crates/finder/src/imaging/run.rs:402-404`) names it beside
  `MountSteps::centre`. In the centring loop, after each solve and before US2's two counts are
  compared, `let limit = self.steps.solver.idle_limit();` and the comparison reads `idle < limit
  && blank < limit` in place of `CENTRE_IDLE`. `CENTRE_IDLE`'s doc says it is the default.
- **The console's solver part** (`crates/finder/src/imaging/run/console.rs:474-478`):
  `ConsoleSolver::idle_limit` answers `self.state.session().centre_idle()`.
- **The script** (`crates/finder/src/imaging/run/script.rs`): `Inner`
  (`crates/finder/src/imaging/run/script.rs:39-54`) gains `idle_limit: u32`, `CENTRE_IDLE` in
  `Script::new`; `pub fn set_idle_limit(&self, n: u32)` beside `push_solve`, "The idle limit the
  solver part answers from now on; 4 until set."; `Script`'s `idle_limit` answers it and records
  no call (landed tests compare the whole call list).
- **The page**:
  - `ObservingSession` (`crates/finder/web/src/api.ts:1246`) gains `/** The run's centring idle
    limit, omitted at its default of 4 (093). */ centre_idle?: number;`.
  - `SessionEdit` (`crates/finder/web/src/useSession.ts:6-12`) gains `centre_idle?: number`; the
    read (`crates/finder/web/src/useSession.ts:29-55`) keeps it: `...(body?.centre_idle != null
    && { centre_idle: body.centre_idle })`.
  - `SetupPage` (`crates/finder/web/src/components/SetupPage.tsx`): a `centring` state seeded from
    `session.centre_idle ?? 4` like `minAlt` (`crates/finder/web/src/components/SetupPage.tsx:28`),
    its own message state, and `saveCentring`, which refuses a field that is not a whole number
    from 2 to 12 with US3-S10's words and otherwise calls `save({ centre_idle: value }, "Centring
    limit saved.", …)`. A `<section aria-labelledby="setup-centring-title">` with the heading
    `Centring` goes after the `Chart rotation` section and before `<ScopeNodeSection>`
    (`crates/finder/web/src/components/SetupPage.tsx:129-156`), shaped as that section is: the
    `Field` with label `Centring gives up after`, unit `solves` and placeholder `4`; the quiet text
    US3-S9 reads; the status line; and the button `Save centring limit`.
- **README** (FR-012): the `PUT /api/session` row (`crates/finder/README.md:484`) reads `{site?,
  min_alt_deg?, dead_zone?, centre_idle?, target?}` (`dead_zone`: 1 to 10, run-only;
  `centre_idle`: 2 to 12, run-only); after US2's sentence in the run's tries paragraph
  (`crates/finder/README.md:2395-2398`), "The four is the session's `centre_idle`: set it from 2 to
  12 on Settings, with `PUT /api/session` or with MCP's `set_session`; a running run uses a new
  value from its next solve, and a restart restores 4."; and the `not_centred` row
  (`crates/finder/README.md:2378`) ends its first cell, after US2's words, with "The four is the
  session's `centre_idle`, 4 unless set."
- **The Settings order's documents** (FR-013), each a few words:
  - `DESIGN.md` § Settings page (`DESIGN.md:417`): "The `/settings` page edits the shared observing
    session's minimum altitude from 0° to 80°, chart rotation and the imaging run's centring limit
    from 2 to 12 solves, followed by Scope node and camera, Imaging camera, Recording and MCP." The
    Scope node sentence (`DESIGN.md:438`, "Below minimum altitude and chart rotation on Settings")
    stays as it is: it is still true, and `crates/finder/web/src/designPlaces.test.ts:9-20` reads it.
  - `.impeccable/design.json`'s `Settings Page` description (`.impeccable/design.json:662`):
    "Minimum altitude 0–80°, Chart rotation and Centring (2–12 solves) precede Scope node and
    camera, Imaging camera, Recording and MCP, in that order at every kind." Its `html` and `css`
    samples stay. No description places anything on Setup
    (`crates/finder/web/src/designFile.test.ts:55-60`).
  - `docs/console-tour.md`: the page list (`docs/console-tour.md:13`) reads "minimum altitude,
    chart rotation, the imaging run's centring limit, the scope node, …", and the Settings table
    (`docs/console-tour.md:222-233`) gains, after Chart rotation, "| **Centring** | How many solves
    in a row an imaging run's centring waits without getting nearer before it gives up, 2–12,
    default 4. Raise it when the finder camera is slow; a console restart sets it back to 4. |".

## What was read and measured, and what was not run

Read at 807a6c19, and at c2280a09 every file that changed since (`crates/finder/README.md`,
`crates/finder/tests/motion/main.rs`, `crates/finder/src/imaging/relation.rs`): every file cited, the two diagnoses (the seat's notes, not in this repository)
with their simulator outputs and scratch rigs, and the field night's after-action notes. **What
moved since the diagnoses** (both ran at 1ccfea40): `crates/finder/src/tracking.rs` is
byte-for-byte the same (blob 9438b63c); `crates/finder/src/imaging/run.rs` gained `By::Plan` (two
lines, after line 76) and `crates/finder/src/imaging/run/console.rs` gained `By::Plan`'s tool word
and `api::halt` in `repoint` and `stop` (`crates/finder/src/imaging/run/console.rs:308-330`), far
from what US2 changes; `session.rs`, `relation.rs` and `centre.rs` are unchanged. 077 added the
plan's tests, which the diagnoses could not run.

**The diagnoses' measurements** (simulator; option A there kept the anticipatory take-up and had
no dwell):

| N14, worst distance after due south | today | option A |
|---|---|---|
| M78 / NGC 2359, tilt gap, finder camera only | 77″ / 59″ | 4.9″ / 3.7″ |
| M78 / NGC 2359, tilt gap, every sub solving | 79″ / 59″ | 9.3″ / 7.0″ |
| M78 / NGC 2359, plain mount, both feeds | 7″ or under | 7.4″ or under |
| altitude take-up, tilt gap, finder camera only | +342 s | +10.1 / +9.4 min |

Option A in the motion test binary: 188 of 189 passed (`tracking::`, `steering*`, `aim_held`,
`dead_zone`, `nudge_track`, `imaging_track`, `track_pause`); 015's night test read 30.009″ at
123 s before transit (§ 015's night test).

| N10, a relation-measured aim, then the eyepiece moved | today | option A |
|---|---|---|
| 360″, 614″, 900″, 2° slew | `pushed_away` 11 s after the step | stacking at +38.6 to +39.1 s, 1 to 2″ off M42 |
| 200″, 2° slew | stacks 201″ off | stacks 1″ off |
| a real 420″ push while stacking | `pushed_away` 5.5 s later | the same |
| 614″, finder camera frames every 2 s | `pushed_away` | `not_centred` from the 4-solve idle bound (FR-005 is the fix it named) |

Option A in the motion binary (`centre`, `imaging_run`, `aim_held`): 76 of 76 passed.

**Not run**: nothing was built or tested (no probe build, the owner 2026-12-04). Resting on reading
only:

1. US1 with the dwell and without the anticipatory take-up: S1, S2 and S4's distance bounds and the
   take-up counts. By reading, the dwell adds at least 45 s of zero on the axis after the
   corrected rate's sign change (about 1.7″ at 0.1″/s a minute), and near the crossing the error
   that grows while the offset swings back drives the offset to the new sign (0.01 of each error a
   pointing), which ends the wait; the margins (20″ against 4.9 to 9.3″, 15″ against 7.4″) are for
   that. The count bound (1 to 3) assumes the dwell filters every lone swing.
2. US2-S4 (finder camera frames every 2 s): FR-005's reading count was named by the diagnosis, not
   run; that the run then stacks within 180 s rests on the trace of the run that ended
   `not_centred` (readings at alternate solves, three outliers by the fifth).
3. US2's doubt from the run's own set-aside readings: the diagnosis's runs gated on the relation's
   last outcome (`set_aside`) and on its count; in the N10 cases each solve gave a reading, so the
   three agree there. US2-S11 (a stale set-aside reading, finder camera frames stopped) uses
   the bounds of the imaging-only run at `crates/finder/tests/motion/centre_run.rs:24-48` and
   was not run with the stale reading.
4. Every "passes unchanged" in § Shapes beyond the runs above, the 015 take-up tests with the dwell
   among them.
5. 015's night test under FR-001 (§ 015's night test).
6. All of US3, written after review round 1 from reading at c2280a09 and reviewed once on its own
   (0 blocker, 1 major, 6 minor, folded): the session, MCP, run,
   script and page code it changes and the tests that pin them (§ Shapes). US3-S7 rests on reading
   that Track and the run go on for a minute and more with the finder camera's frames stopped
   (US2-S11 and `crates/finder/tests/motion/centre_run.rs:24-48` run with them stopped for less),
   and that a solve with no finder camera frame in its exposure gives no reading.

## Loop entries (US1): the first minute of each

FR-001 and FR-002 differ from today only while an axis's feed-forward rate is smaller in size than
its tracking offset, at most `OFFSET_LIMIT`, 0.752″/s: near that axis's reversal (and there FR-001
also moves the take-up from ahead of the model's reversal to 45 s after the corrected rate's). At
each entry into the rate loop, and at each event that winds the offset:

| Entry | Tracking offset | First turn | First minute |
|---|---|---|---|
| Track on (015), `start_with_resets` rebuilds `Control` (`crates/finder/src/tracking.rs:381-395`) | 0 | today's: `initial_opposite` from the feed-forward at once (`crates/finder/src/tracking.rs:1954`) | the finder camera teaches 0.6/60 of each error while the proportional term removes 0.6 of it, so an entry error of e″ winds the offset to about e/60 ″/s (30″ → 0.5″/s; 45″ or more → the limit). Where the feed-forward is smaller than that, the corrected rate can hold the other sign for the dwell and turn the gear where today `commanded()` answers 0 to the corrections the offset asks for: for an M78-like altitude rate near due south (about 0.1″/s a minute), 0.5″/s moves the turn about 5 min. |
| Here (072), `session.rs` starts a new tracker (`crates/finder/src/session.rs:1569`) | 0 | today's | as Track on |
| A restart (073), `end` zeroes the offset (`crates/finder/src/tracking.rs:990`), the loop starts `direction = [0.0; 2]` (`crates/finder/src/tracking.rs:1849`) | 0 | today's | as Track on, from the restart's own error |
| A followed push (038), `follow` keeps the offset (`crates/finder/src/tracking.rs:459-473`) | kept | the feed-forward at the new place plus the kept offset, against the gear, through the dwell | as before the push; `forget` clears the proportional term and the samples, not the offset. A push over 5′ hands nothing over (`crates/finder/src/session.rs:1747-1758`), so it winds nothing. |
| A push under 5′ (038 FR-001), handed over as an error and corrected (`crates/finder/src/session.rs:1734-1742`) | winds | unchanged | the correction winds the offset by the sum of 0.01 of each error, to the limit for a push of about 45″ or more; near a reversal that moves the corrected rate's sign change by up to about 0.75″/s over the feed-forward's rate of change (some 7 min for an M78-like target), and the dwell then turns the gear there, as option A means it to |
| An aim point moved within 5′ while Track is on (074 FR-001 applies it at once), the error handed over as above | winds | unchanged | as a push under 5′ |
| A nudge's or centring's step (055, 057), `step_between` keeps the offset (`crates/finder/src/tracking.rs:514-554`); the step approaches against `control.direction` (`crates/finder/src/tracking.rs:1685-1740`) | kept | the dwell's count starts again after the step | 1 s plus `SETTLE` quiet, then as before |
| The first reversal's backlash measurement (015 US5), `crates/finder/src/tracking.rs:1976-1996` | any | starts once the corrected rate has held the other sign for the dwell | measured as today by `settle` (`crates/finder/src/tracking.rs:1373-1413`) |
| The keyhole exit (015), `crates/finder/src/tracking.rs:1349-1358` | 0 (zeroed at entry) | today's | today's; the dwell's count starts again |
| A stack's gap (036), `serve_gaps` (`crates/finder/src/tracking.rs:1416-1592`) | kept | FR-002's test for the pulse and the rate after it | a lapsed claim keeps the offset as the subs left it, as today |

## 015's night test

`tracking::night::an_hour_covers_transit_too_low_and_keyhole`
(`crates/finder/tests/motion/tracking/night.rs:324`) is deterministic (paused time, seed 42) and
asserts 30″ inside its loop (`crates/finder/tests/motion/tracking/night.rs:347`). Under the
diagnosis's option A it read 30.009″ at 123 s before transit. What FR-001 does to it, by reading:
its rig's 3″ noise every 2 s swings the tracking offset by about 0.64″/s with a period of about
89 s, so about 44 s of one sign, which the 45 s dwell does not act on alone; the gear turns once
the corrected rate has held its new sign for 45 s, near transit, and until then the altitude axis
gets 0, which is what today's rule gives it whenever the corrected request opposes the gear. The
take-up itself moves from ahead of the model's reversal to at least 45 s after the corrected
rate's, about 2.3″ of lag at this target's altitude rate (about 0.0023″/s each second). So it
should hold 30″, but it was not run and it could still miss. **If it fails**, the builder does not
edit it: they copy its first target's loop into an uncommitted local test file that records the
largest distance over the whole span, its time and the altitude take-up count, run it, delete the
copy, and escalate with those numbers. The seat then asks the owner: a longer dwell (D3), or a
setup change the owner names that keeps the test's meaning; never a looser bound.

## Shapes that existing tests pin

- **US1, run under option A by the diagnosis** (no dwell, with the anticipatory take-up): 188 of
  the motion binary's `tracking::`, `steering*`, `aim_held`, `dead_zone`, `nudge_track`,
  `imaging_track` and `track_pause` tests pass; the night test does not (above).
- **US1, the dwell, by reading**: the landed take-up checks test the order of the rates, not their
  time: a zero, then a take-up of exactly ±0.5 for 0.6 s, then a small rate the other way
  (`crates/finder/tests/support/tracker.rs:285-314`), and one `reversing` window with steady time
  20 s either side inside a span to 120 s after transit
  (`crates/finder/tests/motion/steering_steady.rs:40-100`). With noiseless pointings the offset
  stays near 0, so the take-up comes about 45 s after the model's reversal, inside those spans;
  the 45 s of zero before it lags the target by about 1″ at M42's altitude rate, inside their 30″
  and 60″ bounds. The measurement test (`crates/finder/tests/motion/tracking/push.rs:415-445`) runs
  to 600 s after the turn.
- **US1, elsewhere, by reading**: the rest of the motion binary and the console, mcp and cli
  binaries track M42 at or near `support::START`, about 54 min before its transit, where its
  altitude and azimuth rates are several arcseconds a second (about 3.7″/s in altitude), far
  above 0.752″/s; or planets with no pointings, whose offset stays 0; or scripted trackers. Their
  commands are today's. The transit run (`crates/finder/tests/motion/imaging_run.rs:476`) starts
  Track after transit (spec.md § Owner approvals), so its first turn measures at once, as today.
- **US2, run under option A by the diagnosis**: 76 of 76 motion tests matching `centre`,
  `imaging_run` and `aim_held`. **By reading**: no landed run test sets aside one of its own run's
  readings, so `doubted` never sets and every solve gives a reading or none does, which FR-005
  counts as today; the console tests that set readings aside
  (`crates/finder/tests/console/setup_kept.rs:296`) start no run; the scripted run tests answer
  today's loop with approval 1's `Reading::Held`; 077's plan tests run plans over scripted or
  relation-free runs.
- **Words**: the run's messages and endings are unchanged, so the tests that pin `no new aim point
  yet` and `no new aim point could be measured`
  (`crates/finder/tests/console/imaging_run_centring.rs:111`,
  `crates/finder/tests/console/imaging_run_centring.rs:125`,
  `crates/finder/tests/console/imaging_run_words.rs:75`) pass unchanged. No landed test reads the
  README paragraphs US1 and US2 change.
- **US3, by reading**: `centre_idle` is absent from every session answer at its default, so no
  landed test's session JSON changes; the state file never holds it. `SessionEdit` has one
  literal that names every field, in source (`crates/finder/src/session.rs:2863-2867`), and two
  exhaustive destructures (`crates/finder/src/mcp/tools.rs:990-1007`,
  `crates/finder/src/mcp/tools.rs:1030-1047`); the others use `..Default::default()`. The
  `set_session` refusal words are held by two tests (approval 2); no test holds its description;
  the tool-listing tests read other tools' schemas. `SolveSteps::idle_limit` has a default, so no
  test's solver part changes, and the script records no call for it, so the tests that compare
  the whole call list (`crates/finder/tests/console/imaging_run_script.rs`) pass unchanged. A
  plan's run passes the plan guard with a `centre_idle` edit, as with `dead_zone`
  (`crates/finder/tests/motion/imaging_plan_guard.rs:176`). On the page, the `Centring` section
  between `Chart rotation` and `Scope node and camera` keeps every order the Settings tests hold
  (`crates/finder/web/src/components/SettingsSections.test.tsx:26-31`,
  `crates/finder/web/src/components/SetupRotation.test.tsx:28-33`), and on a laptop `Minimum
  altitude` and `Chart rotation` stay one row
  (`crates/finder/web/e2e/frame-settings.spec.ts:46-49`); the section uses the same classes as
  its neighbours, so the night edition's off-red scan and `fits` hold.

## Where 093 meets 092 and 079

- **092** (the imaging plan's safety gates; landed 2026-12-20, its last story at 61b7ccea): 093
  re-anchored on it at c2280a09. Its US4 last wrote `crates/finder/README.md`, in § MCP clients'
  plan bullets, § API rows, § One holder and § An imaging plan (from `crates/finder/README.md:2516`),
  away from 093's places (after `crates/finder/README.md:598` and
  `crates/finder/README.md:2378-2416`). Its US1 added `mod imaging_plan_stop_first;`
  (`crates/finder/tests/motion/main.rs:20`), nine lines below 093's `centre_doubt` between
  `centre_aim` and `centre_run` (`crates/finder/tests/motion/main.rs:10-11`). 092 wrote no Track
  or run code. 092 makes a push end a plan `pushed_away` with no rest; 093 keeps `pushed_away`
  meaning a real push.
- **079** (the Image page's imaging plan; landed 2026-12-20): page code and `DESIGN.md` only. Its
  US1 last wrote `crates/finder/web/src/api.ts` (ad37b5f0), the plan's types, far from
  `ObservingSession`, where US3 adds one field; its US2 last wrote `DESIGN.md` and
  `.impeccable/design.json` (29a9d129), in the Image page's sections, not § Settings page.
  `docs/console-tour.md` was last written by a docs PR outside the factory (69b55289, #601). It shows the run's
  messages and endings, which 093 does not change.
- **063, 074 and 075** (landed): the last writers of the other files US3 writes:
  `crates/finder/web/src/components/SetupPage.tsx` (063 US24, 16f07368) and
  `crates/finder/web/src/useSession.ts` (063 US9, c8c3f476); the two MCP tests of approval 2 (074
  US2, 0a622dae); `crates/finder/src/session.rs` (075 US5, a228e0c1). `crates/finder/src/mcp/tools.rs`
  was last written by 092 US5 (c4883e9b), in the plan's tools, away from the session tools.
- **091** (the focus record; landed 2026-12-20): it changed `crates/finder/src/imaging/relation.rs`
  from line 608 (forgetting readings with no camera described); 093 reads the relation's view only
  (`crates/finder/src/imaging/relation.rs:466-487`, unchanged) and writes no relation code.

## Plan traps

1. **Size** (the 64 KiB line, 65,536 B; raw × 1.35, at Rust code edits × 2.2, a new test file ×
   1.05, README × 3.2, an edit of an existing test about 650 B a hunk):

   | Story | Code | README | New test | Test edits | Raw | % of the line |
   |---|---|---|---|---|---|---|
   | US1 | 3.6 KB × 2.2 = 7.9 | 0.6 × 3.2 = 1.9 | 15.5 × 1.05 = 16.3 | 0 (+ 1 `mod` line) | 26.2 KB | 54 % |
   | US2 | 3.1 × 2.2 = 6.8 | 0.9 × 3.2 = 2.9 | 19.5 × 1.05 = 20.5 | 9 × 0.65 = 5.9 (+ 1 `mod` line) | 36.2 KB | 75 % |
   | US3 | Rust 4.0 + page 2.3 = 6.3 × 2.2 = 13.9 | README 0.9 + docs 1.2 = 2.1 × 3.2 = 6.7 | 10.0 + 4.0 = 14.0 × 1.05 = 14.7 | 2 × 0.65 = 1.3 (+ 1 `mod` line) | 36.6 KB | 75 % |

2. **The first crossing is not the peak.** An assert inside a sampling loop stops at the first
   sample over its bound. The crossing tests keep the largest distance and the take-up count over
   the whole span and assert after it, printing both.
3. **One offset per turn.** Read `tracking_offset` once under the control lock in each turn and use
   that value for `next`, the dwell's test and every `commanded()` of the turn.
4. **Units.** `tracking_offset` and the proportional term are arcseconds a second; feed-forward
   rates and `commanded()` are degrees a second (÷ 3600); the dwell is console seconds.
5. **The pulse stays the pulse.** Pass the offset as the base and only the pulse as the extra, so
   the displacement a gap records (`pulsed − base` over the pulse's time,
   `crates/finder/src/tracking.rs:1539-1564`) is the pulse's alone.
6. **The dwell counts turns that agree, not time alone.** A single turn whose corrected rate has
   the gear's sign starts the count again; a start's first turn (`direction` 0) is not held by
   the dwell.
7. **The keyhole exit is unchanged**: its offset is 0, so its feed-forward is the corrected rate;
   `keyhole_entry` keeps its forecast.
8. **Read the relation after the solve.** The aim reading is taken in the solve task before the
   solve is published (`crates/finder/src/imaging/solving.rs:429-465`); read `imaging.view()` after
   `imaging.solved(frame.id)` returns, and match `relation.last.frame_id` to the frame.
9. **The doubt is the run's.** `doubted` lives in the run's loop and is set only by its own
   `SetAside`; never read `relation.set_aside` for it (a stale count outlives runs). Both counts
   reset on a try; `blank` also resets on a solve with a reading, and `idle` does not reset on one
   without.
10. **Wrapped README lines.** The phrases US1-S5 and US2-S10 read cross line breaks; the tests
    collapse every run of whitespace to one space first.
11. **Every `Centre` literal** gets `reading`: the five of approval 1 and the two in source
    (`crates/finder/src/imaging/run/console.rs:549`, `crates/finder/src/imaging/run/script.rs:359`);
    `crates/finder/tests/motion/planet_readers.rs:117` only names the type.
12. **Doc comments for what is new**: `Reading`, its variants, `Centre::reading` and
    `REVERSE_DWELL` carry doc comments, as their neighbours do
    (`crates/finder/src/imaging/run.rs:363-370`).
13. **New test modules**: `mod crossing;` between `mod backlash;` and `mod faults;`
    (`crates/finder/tests/motion/tracking/mod.rs:1-2`); `mod centre_doubt;` between `mod
    centre_aim;` and `mod centre_run;` (`crates/finder/tests/motion/main.rs:10-11`).
14. **077's lines in the run's console part** (`repoint` and `stop`,
    `crates/finder/src/imaging/run/console.rs:262-330`) are not US2's: it changes `solve` only.
15. **The rigs give the values the scenarios name.** The crossing rig is spec.md's, value for
    value: `support::tracker::Rig::new`'s own 0.3° of play and untilted zero points would put
    0.3° of real play under a 0.0044° take-up. The centring rig is `Rig::new(17.0)` with `Rig::off`,
    `Rig::solve` and the simulator's `set_frame_interval`, `optics`/`set_optics`, `stop_frames`
    and `push_by`. A doubted aim must be set up with Track off, because a shift of the eyepiece
    pixel while Track is on reads as a push in the simulator itself.
16. **Every place that names all of `SessionEdit`'s fields** gets `centre_idle`: the state file's
    load (`crates/finder/src/session.rs:2863-2867`) and the two exhaustive destructures in
    `crates/finder/src/mcp/tools.rs` (990-1007 and 1030-1047). The compiler finds them.
17. **The script records no call for `idle_limit`.** Landed tests compare the script's whole call
    list; a recorded `solver.idle_limit` line after every solve would break them.
18. **The limit is read after the solve, before the counts are compared**, so that a change made
    while a solve is under way counts at that solve.
19. **A whole number, not a cast.** Check `value.fract() == 0.0` and the range before `as u32`:
    4.5 and 13 are refused with FR-008's words, not truncated or clamped. Null is refused by
    `present_number`, as for `dead_zone`.
20. **The Settings section's place.** After `Chart rotation`, before `<ScopeNodeSection>`, never
    between `Minimum altitude` and `Chart rotation` (the laptop row,
    `crates/finder/web/e2e/frame-settings.spec.ts:46-49`). Reuse `Field` and the neighbours'
    classes; no new style. Render its `role="status"` line only while it has a message, as the
    rotation's is (`crates/finder/web/src/components/SetupPage.tsx:147-151`): a landed test reads
    the page's one status line with a page-wide `getByRole("status")`
    (`crates/finder/web/src/components/SetupPage.test.tsx:46`).
21. **US2's README phrases stay whole.** US3's sentence goes after US2's in the tries paragraph, and
    its row sentence after US2's words in the `not_centred` row; it changes none of US2-S10's words.
22. **The design tests' phrases stay.** `DESIGN.md` keeps "The `/settings` page edits" and "Below
    minimum altitude and chart rotation on Settings" (`crates/finder/web/src/designPlaces.test.ts:9-20`);
    no `.impeccable/design.json` description gains "on Setup", "Setup page" or the like
    (`crates/finder/web/src/designFile.test.ts:55-60`). Edit the JSON as text, keeping it valid
    (the test parses it).

## Risks

1. **The dwell's numbers rest on reading** (§ What was read 1). If a crossing still turns the gear
   more than three times, US1-S1, S2 or S4 fails and the story stops with the printed counts.
2. **015's night test** (§ 015's night test): if it fails, the story stops for the owner; no bound
   is loosened.
3. **A wound offset near a reversal** (§ Loop entries): a start, a small push or a moved aim point
   near a reversal winds the offset for minutes, and the gear turns where the wound offset says
   once the dwell has passed; that is option A's rule, and the field check watches it.
4. **A set-aside reading outlives a run** (`relation.json`): it no longer makes a run doubt, but
   the relation still holds it until a held reading or setup's forget clears it.
5. **US2-S4 and US2-S11 rest on reading** (§ What was read 2 and 3).
6. **US3 rests on reading** (§ What was read 6), with one review of its own; its reviewer walked
   US3-S7 on the rig's code (the give-up offset of about 614″ beyond the 449″ near distance, a
   steady Track with the frames stopped, a frame cycle of 1 to 2 s), but nothing was run.

## Builders

The owner chose Sonnet for this spec's stories this weekend; every story carries `persona:
sonnet-implementer`, added at the flip (2026-12-20). The five-factor scores and tiers are in the seat's draft and
fold reports.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers D2, D3 and D4, and approval 1: met (2026-12-20). Approval 2 is new with US3
   and approved with the flip (2026-12-20).
2. Cynical review round 1, folded: met (2026-12-19).
3. 077 has landed: met (807a6c19).
4. 092's stories that write `crates/finder/README.md` and `crates/finder/tests/motion/main.rs` have
   landed, and the seat has re-anchored this trio on them: met (2026-12-20, at c2280a09:
   `last_writers.py` names 092 US4 and US1, the record says so, and every README cite moved three
   lines from 2375 on; 092 is in `depends_on_landed`).

## Outside the factory

- **The field rule** (the owner): no imaging plan runs while nobody is at the telescope until this
  spec, 092's safety stories and the crash test have landed on the kit the scope node runs.
- **The field check for US1** (from the N14 diagnosis): hold one target through due south with
  Track only, then with a stack, recording once a second from 2 min before to 20 min after the
  altitude rate sent, `tracking_offset`, the distance with its north and east signs, and the
  tracker's pause word (each `reversing` is a take-up). Pass: no distance over 20″ from 5 to 20 min
  after due south on either hold, and at most three take-ups through the crossing. Level the base
  first (the reversal's shift grows with the tilt).
- **The field check for US2** (from the N10 diagnosis): let the relation measure the aim point on a
  target above 65° altitude, then start a run hands-off on one near 30°. Expect `relation.set_aside`
  1, 2, then replaced; Track off and on once; the run stacks; no `pushed_away`; no model epoch beyond
  the GoTo's. Then push the telescope 6′ or more while stacking: `pushed_away` within about 6 s.
- **The owner's later calls**: F1's option B (zero the tracking offset at each reversal), and the
  dwell's value, after the field night on option A.

## Refinement Record

Drafted on 2026-12-19 against `main` at 807a6c19, review round 1 folded the same day on the same
commit, re-anchored on 2026-12-20 at c2280a09 (092, 091 and 079 landed), and US3 added the same day on the
same commit with the owner's answers and folded with its own review; nothing built or run (§ What was read). Writes come from the
task text. Each story that first writes an existing file, in this file's story order, names the
landed spec story that last wrote it on `main` (`merge_order`; every such spec is in
`depends_on_landed`). US1 and US2 build side by side and both write `crates/finder/README.md`;
US2 names US1 with `disposition: concurrent`. US3 waits for US2 to merge, so the files it shares
with US2 need no entry, and it names US1 for the README with `disposition: concurrent`; both match
spec.md § Work Graph's `concurrent_with`. Every choice the record rests on is an owner decision
or approval in spec.md.

```yaml
version: 1
reviewed_revision: c2280a09
stories:
  US1:
    tests:
      - path: crates/finder/tests/motion/tracking/crossing.rs
        status: new
        disposition: add
        assertion: "crossing rig (0.0044 deg play in mount and session, start -25 min, 1 arcsec noise every 1.6 s, seed 7), tilt gap (mount 4.5 deg, model 2.24 deg toward 210), finder camera only, M78 and NGC 2359: every 0.5 s distance from the maximum to +30 min at most 20 arcsec; tracking at the end; altitude +-0.5 rates from -10 to +30 min printed, 1 to 3"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/motion/tracking/crossing.rs
        status: new
        disposition: add
        assertion: "crossing rig, tilt gap, every sub solving (gap, 2.5 s, middle, 4 s, a task steers 2.5 s later with +0.3 E -0.3 N), M78 and NGC 2359: every distance from the maximum to +30 min at most 20 arcsec; tracking at the end; altitude +-0.5 rates from -10 to +30 min printed, 1 to 3"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/motion/tracking/crossing.rs
        status: new
        disposition: add
        assertion: "crossing rig, tilt gap, finder camera only, M78 and NGC 2359: the first altitude rate of exactly -0.5 deg/s that Recorded records comes more than 400 s after the altitude maximum"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/motion/tracking/crossing.rs
        status: new
        disposition: add
        assertion: "crossing rig, plain mount (both 2.24 deg), M78 and NGC 2359, finder camera only and every sub solving: every distance from the maximum to +30 min at most 15 arcsec; altitude +-0.5 rates from -10 to +30 min printed, 1 to 3"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/motion/tracking/crossing.rs
        status: new
        disposition: add
        assertion: "README with whitespace collapsed holds: Track turns an axis's gear round only once the pointing model's rate for that axis plus the rate Track adds to it has had the other sign at every turn for 45 s, not where the model's rate alone changes sign"
        decision: "spec.md:US1-S5"
    preserved_behavior:
      - "015 US5: the backlash tests in crates/finder/tests/motion/tracking/backlash.rs pass unchanged: they test the order of the take-up's rates, not their time (by reading with the dwell)"
      - "015's night test tracking::night::an_hour_covers_transit_too_low_and_keyhole is not edited; if it misses its 30 arcsec bound the story stops with the full-span peak from an uncommitted local copy (plan.md § 015's night test)"
      - "a start's, a Here's and a restart's first turn and the keyhole exit are today's; imaging_run.rs's transit run passes unchanged"
      - "038's push tests, 073's restart and fault tests, 072's Here tests, 036's steering tests and 074's dead zone and aim tests pass unchanged"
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
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/tracking.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US2
        disposition: merge_order
        reason: "093 depends_on_landed 074, whose US2 last changed tracking.rs (0a622dae)"
      - path: crates/finder/README.md
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US4
        disposition: merge_order
        reason: "093 depends_on_landed 092, whose US4 last changed README.md (4153af85), in § An imaging plan, not 093's places; 093's US2 writes it beside US1 (concurrent)"
      - path: crates/finder/tests/motion/tracking/mod.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US2
        disposition: merge_order
        reason: "093 depends_on_landed 073, whose US2 last changed tracking/mod.rs (1ef6741f)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "centring rig at 17 deg, doubted aim of 360 at 30, 614 at 30 and 900 at 200 arcsec: stacking within 120 s of POST /api/imaging/run; no session read holds track.push; relation.set_aside read 1 then 2 before stacking; model.epoch at most 1 more than the one read before Track off"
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
        assertion: "scripted run, four solves 600 off, each Reading::SetAside: centre called 0 times, four solver.solve calls, message Ended: M42 is 10.0' from the sensor's centre and no new aim point could be measured."
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "scripted run, seven solves 600 off alternating SetAside and None, starting and ending with SetAside: centre 0 times, seven solver.solve calls, the same ended message"
        decision: "spec.md:US2-S7"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "scripted run, five solves 600 off, one SetAside then four None: centre 0 times, five solver.solve calls, the same ended message"
        decision: "spec.md:US2-S8"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "scripted run, 300 off SetAside, 300 off Held, then 0 off: stacking with centre called exactly once and centring.tries 1"
        decision: "spec.md:US2-S9"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "README with whitespace collapsed holds: After the relation sets aside one of the run's own aim readings, the run makes no step; and: four solves in a row that give the relation an aim reading and measure no new aim point, or four in a row that give it none"
        decision: "spec.md:US2-S10"
      - path: crates/finder/tests/motion/centre_doubt.rs
        status: new
        disposition: add
        assertion: "centring rig with a set-aside reading left from before the run (eyepiece moved 614 for one set-aside solve, then moved back), finder camera frames stopped, a 240 arcsec push along 30: set_aside 1 before the post; stacking with centring.tries 1, offset at most 25 arcsec, no warnings; Rig::off(m42()) at most 25 arcsec"
        decision: "spec.md:US2-S11"
      - path: crates/finder/tests/motion/centre_run.rs
        status: existing
        disposition: replace
        assertion: ":148 the Centre literal gains reading: Reading::Held and :15's import gains Reading; every assertion kept (three steps counted as measured)"
        decision: "spec.md:FR-006"
      - path: crates/finder/tests/motion/imaging_run_centring.rs
        status: existing
        disposition: replace
        assertion: ":145 the Centre literal gains reading: Reading::Held and :9's import gains Reading; every assertion kept"
        decision: "spec.md:FR-006"
      - path: crates/finder/tests/console/imaging_run_centring.rs
        status: existing
        disposition: replace
        assertion: ":17 the Centre literal in the solves helper gains reading: Reading::Held and :8's import gains Reading; every assertion kept, the idle words at :111 and :125 among them"
        decision: "spec.md:FR-006"
      - path: crates/finder/tests/console/imaging_run_script.rs
        status: existing
        disposition: replace
        assertion: ":33 (centred) and :184 the Centre literals gain reading: Reading::Held and :9's import gains Reading; every assertion kept"
        decision: "spec.md:FR-006"
    preserved_behavior:
      - "038's push rule and a real push ending a run pushed_away: imaging_run.rs's push tests pass unchanged"
      - "057's centring when nothing is doubted: centre_run.rs's tests pass with approval 1's Reading::Held, the imaging-only runs without finder camera solves among them"
      - "074 FR-002: aim_held.rs and centre_aim.rs pass unchanged (run under option A by the diagnosis)"
      - "077 FR-016 as 092 amends it: a run's pushed_away ends the plan; the plan tests pass unchanged"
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
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US1
        disposition: merge_order
        reason: "093 depends_on_landed 092, whose US1 last changed motion/main.rs (bc9f7a8b, its imaging_plan_stop_first mod line)"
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
  US3:
    tests:
      - path: crates/finder/tests/motion/centre_idle.rs
        status: new
        disposition: add
        assertion: "centring rig: PUT /api/session with centre_idle 1, 13 and 4.5 (each with min_alt_deg 20) answers 400 'centre_idle must be a whole number from 2 to 12'; after each the session holds no centre_idle and its earlier min_alt_deg"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/motion/centre_idle.rs
        status: new
        disposition: add
        assertion: "centring rig: PUT centre_idle 2, 12, 4 answer 2, 12, then no key; GET after the last holds no centre_idle"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/motion/centre_idle.rs
        status: new
        disposition: add
        assertion: "MCP set_session centre_idle 13 refused with the range words; 6 accepted; 7 with chart_rotation_deg refused 'set_session changes only site, min_alt_deg, dead_zone, centre_idle and target'; set_target M1 with centre_idle 7 refused 'set_target changes only target'; session ends with centre_idle 6 and the target it held before; the listing's set_session names centre_idle in properties and description"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/motion/centre_idle.rs
        status: new
        disposition: add
        assertion: "a state-file session edited with centre_idle 8 answers 8; the file holds no centre_idle; a session loaded again reads none"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/motion/centre_idle.rs
        status: new
        disposition: add
        assertion: "scripted run, idle limit 6, six solves 600 off each SetAside: centre 0 times, six solver.solve calls, no call naming idle_limit, ended no new aim point could be measured"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/motion/centre_idle.rs
        status: new
        disposition: add
        assertion: "scripted run, idle limit 2, SetAside then two None: centre 0 times, three solver.solve calls, the same ended message"
        decision: "spec.md:US3-S6"
      - path: crates/finder/tests/motion/centre_idle.rs
        status: new
        disposition: add
        assertion: "doubted aim 614 at 30, centre_idle 12, run posted, finder camera frames stopped at set_aside 1, six more solved imaging solves, then centre_idle 2: no stacking or ended before the put; ended not_centred within 60 s after it, message ending no new aim point could be measured."
        decision: "spec.md:US3-S7"
      - path: crates/finder/tests/motion/centre_idle.rs
        status: new
        disposition: add
        assertion: "README with whitespace collapsed holds: a running run uses a new value from its next solve, and a restart restores 4; {site?, min_alt_deg?, dead_zone?, centre_idle?, target?}; `centre_idle`: 2 to 12, run-only; and: The four is the session's `centre_idle`, 4 unless set."
        decision: "spec.md:US3-S8"
      - path: crates/finder/web/src/components/SetupCentring.test.tsx
        status: new
        disposition: add
        assertion: "Settings: region Centring after Chart rotation and before Scope node and camera; textbox Centring gives up after reads 4; unit solves; the section's text; 7 saved with put({centre_idle: 7}) once; Centring limit saved."
        decision: "spec.md:US3-S9"
      - path: crates/finder/web/src/components/SetupCentring.test.tsx
        status: new
        disposition: add
        assertion: "Settings: 1, 13, 4.5, abc and empty each show Centring limit must be a whole number from 2 to 12. and put is never called; a put rejecting with Error('centre_idle must be a whole number from 2 to 12') shows those words after 8 is saved"
        decision: "spec.md:US3-S10"
      - path: crates/finder/web/src/components/SetupCentring.test.tsx
        status: new
        disposition: add
        assertion: "a session with centre_idle 9 shows 9 in the field; useSession keeps centre_idle 9 from GET /api/session"
        decision: "spec.md:US3-S11"
      - path: crates/finder/web/src/components/SetupCentring.test.tsx
        status: new
        disposition: add
        assertion: "DESIGN.md holds the centring limit between chart rotation and Scope node and camera, and keeps The `/settings` page edits and Below minimum altitude and chart rotation on Settings; design.json's Settings Page description holds Chart rotation and Centring (2-12 solves) precede Scope node and camera; console-tour.md holds the Centring table row"
        decision: "spec.md:US3-S12"
      - path: crates/finder/tests/mcp/session_rotation.rs
        status: existing
        disposition: replace
        assertion: ":34 the set_session refusal reads set_session changes only site, min_alt_deg, dead_zone, centre_idle and target; the refusal and the unchanged session are still checked"
        decision: "spec.md:FR-010"
      - path: crates/finder/tests/mcp/session_tools.rs
        status: existing
        disposition: replace
        assertion: ":206 the set_session refusal reads set_session changes only site, min_alt_deg, dead_zone, centre_idle and target for every extra field; the unchanged session is still checked"
        decision: "spec.md:FR-010"
    preserved_behavior:
      - "the dead zone and every other session value: dead_zone.rs and the session tests pass unchanged; centre_idle is absent at 4, so no session answer changes"
      - "US2's run at the default of 4: centre_doubt.rs passes unchanged"
      - "the script's call list: imaging_run_script.rs and every scripted run test pass unchanged (idle_limit records no call)"
      - "an imaging plan's guard refuses only a target change: imaging_plan_guard.rs passes unchanged"
      - "Settings: SettingsSections.test.tsx's order, SetupRotation.test.tsx's place, SetupPage.test.tsx's page-wide status line and frame-settings.spec.ts's laptop row and night scan pass unchanged"
      - "the design notes: designPlaces.test.ts and designFile.test.ts pass unchanged (their phrases kept, nothing placed on Setup)"
    checks:
      development:
        - "cargo nextest run -p finder --test motion centre_idle centre_doubt centre_run imaging_run imaging_plan dead_zone"
        - "cargo nextest run -p finder --test mcp session"
        - "cargo nextest run -p finder --test console imaging_run"
        - "npm --prefix crates/finder/web test"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/session.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/src/imaging/run.rs
      - crates/finder/src/imaging/run/console.rs
      - crates/finder/src/imaging/run/script.rs
      - crates/finder/README.md
      - crates/finder/web/src/components/SetupPage.tsx
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/useSession.ts
      - crates/finder/tests/motion/centre_idle.rs
      - crates/finder/tests/motion/main.rs
      - crates/finder/web/src/components/SetupCentring.test.tsx
      - crates/finder/tests/mcp/session_rotation.rs
      - crates/finder/tests/mcp/session_tools.rs
      - DESIGN.md
      - .impeccable/design.json
      - docs/console-tour.md
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US5
        disposition: merge_order
        reason: "093 depends_on_landed 075, whose US5 last changed session.rs (a228e0c1)"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 092-imaging-plan-safety-and-endings
        other_story: US5
        disposition: merge_order
        reason: "093 depends_on_landed 092, whose US5 last changed tools.rs (c4883e9b), in the plan's tools, not the session tools"
      - path: crates/finder/README.md
        other_spec: 093-reversal-and-doubted-aim
        other_story: US1
        disposition: concurrent
        reason: "US1 adds a paragraph after 598; US3 edits the PUT /api/session row at 484 and the tries paragraph after US2's sentence, about 1,800 lines on"
      - path: crates/finder/web/src/components/SetupPage.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US24
        disposition: merge_order
        reason: "093 depends_on_landed 063, whose US24 last changed SetupPage.tsx (16f07368)"
      - path: crates/finder/web/src/api.ts
        other_spec: 079-image-holds-the-imaging-plan
        other_story: US1
        disposition: merge_order
        reason: "093 depends_on_landed 079, whose US1 last changed api.ts (ad37b5f0), in the plan's types, not ObservingSession"
      - path: crates/finder/web/src/useSession.ts
        other_spec: 063-console-pages-share-a-frame
        other_story: US9
        disposition: merge_order
        reason: "093 depends_on_landed 063, whose US9 last changed useSession.ts (c8c3f476)"
      - path: crates/finder/tests/mcp/session_rotation.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US2
        disposition: merge_order
        reason: "093 depends_on_landed 074, whose US2 last changed session_rotation.rs (0a622dae, its approval 7)"
      - path: crates/finder/tests/mcp/session_tools.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US2
        disposition: merge_order
        reason: "093 depends_on_landed 074, whose US2 last changed session_tools.rs (0a622dae, its approval 7)"
      - path: DESIGN.md
        other_spec: 079-image-holds-the-imaging-plan
        other_story: US2
        disposition: merge_order
        reason: "093 depends_on_landed 079, whose US2 last changed DESIGN.md (29a9d129), in the Image page's sections, not § Settings page"
      - path: .impeccable/design.json
        other_spec: 079-image-holds-the-imaging-plan
        other_story: US2
        disposition: merge_order
        reason: "093 depends_on_landed 079, whose US2 last changed design.json (29a9d129), not the Settings Page entry"
    open_questions: []
```
