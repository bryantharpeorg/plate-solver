# Implementation Plan: Faults Stop Safely and Say So

**Branch**: `073-faults-stop-safely-and-say-so` | **Spec**: [spec.md](spec.md)

## Summary

Six stories from the field night of 2026-12-07 (triage § A). US1 bounds each of Track's
mount calls at 1 s, rides out up to 3 s of refused or unanswered calls at Track's turn (D1),
names every ending (`mount_error` with the scope node's words, or `link_lost`), and writes
each to the console's journal through a writer `AppState::with_journal` sets; the simulated
mount gains the two faults every later test uses. US2 makes Track read `restarting` after a
`mount_error` or `link_lost` ending and start again by itself at the place it held when the
mount and the link answer within 10 s (D2). US3 pauses a stack or a stacking run that Track
ends under, with Track's words, until Track tracks again. US4 makes the scope node stop both
axes after a reconnect and journal each watchdog stop. US5 shows a down Mount row when no
mount was ever described, the node's rows on the first status read (D3), and drops "sync
again" once a sync is in. US6 puts the words on the page. One chain (US1 → US2 → US3) and
three stories beside it (US4, US5, US6).

## Technical Context

- **Language**: Rust (axum, tonic), `crates/finder`, `crates/scope-node`, `crates/simulator`;
  TypeScript and React in `crates/finder/web/src` (US6 only).
- **Gates** (`ergane.yaml` at 360dd512): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D
  warnings" cargo doc --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D
  warnings" cargo doc -p finder --no-deps`; `test` = the page's `npm ci` and build, `cargo
  nextest run --workspace --all-targets --all-features --locked`, `cargo test --workspace
  --locked --doc`, then the page's typecheck, `format:check`, `npm test` and `CI=1 npm run
  e2e`. nextest runs each test in its own process.
- **Storage**: none new. The journal is a writer (stderr by default).
- **Constraints**: no crate added; `Cargo.toml`, `Cargo.lock` and `proto/` unchanged; no MCP
  tool's arguments or description changed; nothing under `crates/finder/web/dist` committed
  (#525).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. Track's control (rates, correction, dead band, steering) is untouched; only its fault paths and endings change (US1, US2). |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Four existing tests are edited by owner approvals 1 to 4, each keeping its check or changing it only as D2 or FR-024 says; no check is dropped. |
| III. Tests first, independent expectations | Oracles: the simulator's true direction and M42's catalogue place, the node's own words, the emulator's wire, the scope node's stderr, the spec's literal bounds and words, the stack's and run's own counts. No expected value is read from the code under test. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, from local sources only: a logging crate for the journal lines (`log` 0.4 and `tracing` 0.1 are in `Cargo.lock` as other crates' dependencies, `~/.cargo/registry`), a retry or back-off crate (`tokio-retry`, `backoff`: not in the local registry), and fault handling in `reference-solutions/` (cedar-detect, cedar-solve and their docs: solver only, no mount). Taken: none. Each crate is a `Cargo.toml` change for one line an event, which both services already write with `eprintln!` and the MCP call log already writes through a writer (`crates/finder/src/api.rs:537-557`); tokio's `timeout` and `interval` already bound and pace the calls. |

## Project Structure

```text
crates/finder/src/tracking.rs                        US1 (call bound, ride-out, reasons, journal), US2 (restarting, restart)
crates/finder/src/session.rs                         US1 (Journal, TrackView.ended_detail), US3 (Track's words, the pause read)
crates/finder/src/api.rs                             US1 (AppState::with_journal; the module paragraph's track line)
crates/simulator/src/mount.rs                        US1 (set_answering, stall_for)
crates/finder/README.md                              US1, US2 (track paragraph), US3 (stack paused; run rows)
crates/finder/tests/support/faults.rs                US1 new (the Track rig); support/mod.rs its mod line
crates/finder/tests/motion/tracking/faults.rs        US1 new (seven tests); tracking/mod.rs its mod line
crates/finder/tests/motion/tracking/restart.rs       US2 new (seven tests); tracking/mod.rs its mod line
crates/finder/tests/motion/tracking/tracker.rs       US2 (owner approval 1)
crates/finder/tests/motion/imaging_run.rs            US2 (owner approval 2)
crates/finder/src/imaging/steering.rs                US3 (wait while Track is down under a stack)
crates/finder/src/imaging/stack/service.rs           US3 (StackView.paused)
crates/finder/src/imaging/run/console.rs             US3 (a fault ending maps to MountState::Paused)
crates/finder/src/imaging/run.rs                     US3 (MountState::Paused; the stacking loop pauses)
crates/finder/tests/motion/track_pause.rs            US3 new (six tests); motion/main.rs its mod line
crates/finder/tests/motion/imaging_run_stack.rs      US3 (owner approval 3)
crates/scope-node/src/mount/skywatcher/mount_link.rs US4 (stop after a reconnect)
crates/scope-node/src/mount/watchdog.rs              US4 (the watchdog's line)
crates/scope-node/README.md                          US4 (both lines)
crates/scope-node/tests/mount_faults.rs              US4 new (five tests)
crates/finder/src/status.rs                          US5 (Mount row, first read, sync due)
crates/finder/tests/console/status_faults.rs         US5 new (four tests); console/main.rs its mod line
crates/finder/tests/console/status_parts.rs          US5 (owner approval 4)
crates/finder/web/src/components/TrackControl.tsx    US6 (words, restarting, line without a mount)
crates/finder/web/src/components/StackBlock.tsx      US6 (the paused line)
crates/finder/web/src/api.ts                         US6 (types: ended_detail, paused, restarting)
crates/finder/web/src/components/TrackFaults.test.tsx US6 new (four tests)
```

## Interfaces

### Track's faults and endings (US1)

- `tracking.rs`: `const CALL_LIMIT: Duration = SECOND` and `const RIDE_OUT: Duration =
  3 s`, each with its doc comment. One private helper wraps a mount call in
  `tokio::time::timeout(CALL_LIMIT, …)` and turns its failure into a `Fault { reason, detail }`:
  `link_lost` (no detail) when `self.link.status()` reads not connected or
  `last_heartbeat_at` is `SECOND` old or more at that moment, else `mount_error` with
  `detail` the `tonic::Status`'s `message()` or `no answer within 1 s`. Every
  `map_err(|_| "link_lost")` and `Err(_) => return "link_lost".into()` of the run (the sites
  in spec.md § Clarifications, item 2, except `crates/finder/src/tracking.rs:435`, a request's refusal) uses it.
- The ride-out lives at the turn's read (`crates/finder/src/tracking.rs:1612-1615`) and the rate sends
  (`crates/finder/src/tracking.rs:1773-1775`) only: on a `mount_error` there, the turn records the first
  failure's time in `Control` (`trouble_since: Option<Instant>`), sets a `trouble` flag that
  `mark` reads as not steady (beside `stalled`) and `pause()` reads as `mount_trouble`, and
  `continue`s to the next second; a turn whose calls answer clears both. When `RIDE_OUT`
  has passed since `trouble_since`, the turn returns the fault. Nothing else in the loop moves.
- `State` gains `ended_detail: Option<String>` (doc comment), set by the end with the
  reason, cleared by a start. `Shared::end` takes the detail too; it writes the journal
  line only inside its `state.state != "off"` branch, so the second `end` of `stop_by`
  (`crates/finder/src/tracking.rs:316-324`) and the end of an ended Tracker's `Drop` write none.
- `session.rs`: `pub struct Journal` (`Clone`; an `Arc<Mutex<Box<dyn Write + Send>>>`),
  `Journal::stderr()`, `Journal::to(writer)`, `Default` = stderr, and `line(&self, text)`
  writing `text` plus `\n` and flushing, errors ignored. `Session` holds one
  (`Session::set_journal`), and `begin_tracking` hands it to the Tracker it builds with
  `Tracker::with_journal(self, journal) -> Self` (a builder; `Tracker::new`'s arguments are
  unchanged, so every test that builds a Tracker builds as today and journals to stderr).
  `TrackView` gains `ended_detail` (`skip_serializing_if` none), from the tracker's state.
- `api.rs`: `AppState::with_journal(self, writer) -> Self` calls
  `self.session().set_journal(Journal::to(writer))`; its doc comment says to call it after
  `with_session`. The module paragraph's `track` line (`crates/finder/src/api.rs:46-47`) adds
  `ended_detail?`.
- `crates/simulator/src/mount.rs`: `SimMount::set_answering(&self, on: bool)` and
  `SimMount::stall_for(&self, d: Duration)` (doc comments), kept in the shared inner state so
  clones see them; `impl Mount for SimMount` overrides `connected()` to read the answering
  flag (true by default), and `state`, `goto` and `rate` first sleep until the stall's end on
  tokio's clock (the tests' paused clock). `stop_all` never waits. The mechanics run on
  whatever the flags say: a mount not answering keeps its motion.
- `crates/finder/tests/support/faults.rs` (`#![allow(dead_code)]`, as
  `crates/finder/tests/support/tracker.rs:1` has, since every test binary compiles the
  support module): `Rig { sim, mount, state, app, controls, journal }` built as
  `crates/finder/tests/support/goto.rs:113-184` builds its rig, with the node's mount
  `Arc::new(mount.clone())` (no `Recorded` wrapper) and `.with_journal(journal.clone())`
  after `.with_session(…)`; `Rig::tracking_m42()` (the spec's Track rig);
  `Rig::journal_lines()`; `Rig::true_place()` as `crates/finder/tests/motion/tracking/push.rs:36-41`;
  `Rig::stationary()` as `crates/finder/tests/support/goto.rs:227-230`. The journal sink is
  `crate::support::stop::Log` (`crates/finder/tests/support/stop.rs:195-210`).

### Track restarts (US2)

- `tracking.rs`: `const RESTART_WITHIN: Duration = 10 s`. The rate loop's closing lines
  (`crates/finder/src/tracking.rs:1796-1807`: select, `self.end(reason)`, the stop round) become: end with the
  fault, the stop round, then, for `mount_error` or `link_lost` and while the generation is
  unchanged, a wait of at most `RESTART_WITHIN` that each second checks `ending()` (Sun, too
  low, link) and, when the link is connected with a fresh heartbeat, takes `link.mount()`
  afresh and reads both axes within `CALL_LIMIT`: a new reset count ends Track for good with
  `the mount was power-cycled`; two answers restart the same `run` from a start's `Control`
  (as `start_with_resets` sets it, `crates/finder/src/tracking.rs:287-300`, with the target Track held and its
  `axes`), journal the restart, and go round again. `Shared::end` with a restartable reason
  sets `state` to `restarting` (wanted stays in the session) instead of `off`; Track off,
  Stop and the guard's endings go through `end` as today and land on `off`. `pause()` answers
  `restarting` in that state; `mark` reads it as not steady. The loop's body is not edited.
- No session change: `TrackView.wanted` is already `wanted && state != "off"`
  (`crates/finder/src/session.rs:296-306`), and `Session::steered` already hands steering any
  tracker not `off` (`crates/finder/src/session.rs:1085-1089`), so a restarting Track makes a
  stack wait (036) and a run read `paused_by_tracker` through
  `crates/finder/src/imaging/run/console.rs:229-244` with no edit.

### The pause under a stack or run (US3)

- `session.rs`: `pub fn track_words(reason: &str, detail: Option<&str>) -> String` (FR-014's
  `<why>`) and `pub fn track_fault(&self) -> Option<(String, String, bool)>` (Track's
  `ended_reason`, its words, and whether it is restarting) while Track reads `restarting`, or
  `off` with an `ended_reason` other than `stopped`; `None` otherwise.
- `steering.rs`: `before_exposure` (`crates/finder/src/imaging/steering.rs:372-480`) waits,
  as it waits for steady, while the session's `track_fault()` is some and the last `Taken`
  record held a tracker; `read_steady` keeps answering for a present tracker as today. The
  steering's state keeps the pause's `(reason, words)` while it waits, for the stack's view.
- `stack/service.rs`: `StackView` gains `paused: Option<PausedView>` (`reason`, `words`,
  `skip_serializing_if` none), filled from the steering's pause while the stack waits.
- `run.rs`: `MountState::Paused { reason: String, words: String }` (doc comment). In the
  stacking loop (`crates/finder/src/imaging/run.rs:1353-1355`) a `Paused` sets
  `paused_by_tracker` with FR-016's message and polls on; at every other poll it ends the run
  as today (`link_lost` → `Ending::LinkLost`, otherwise `Ending::MountFailed(reason)`), and
  the exhaustive match at `crates/finder/src/imaging/run.rs:1019-1037` gains that arm.
- `run/console.rs`: an `off` Track whose `ended_reason` is not `stopped`, `sun_up` or
  `too_low` (`crates/finder/src/imaging/run/console.rs:214-227`) answers `Paused` with
  `track_words`' sentence instead of `Ended`.

### The scope node (US4)

- `mount_link.rs`'s `attempt` (`crates/scope-node/src/mount/skywatcher/mount_link.rs:194-245`):
  after `SkyWatcher::connect` and before the board is put in the snapshot, when
  `snapshot.stop_board` is already some (a reset, the branch of
  `crates/scope-node/src/mount/skywatcher/mount_link.rs:221-226`), call
  `board.stop_confirmed()`; on `false` return `Err("the stop was not acknowledged")` (the
  connect loop or the re-initialisation's spawn logs and retries as for any failed attempt,
  and the reset is counted once, by the attempt that succeeds); on `true` log `mount reset
  (<cause>): both axes stopped` after the existing reset line. The `device` lock is already
  held there, so the stop goes to the board itself, not through `MountLink::stop`.
- `watchdog.rs`: in the fire branch (`crates/scope-node/src/mount/watchdog.rs:42-46`),
  `eprintln!("mount watchdog: no heartbeat for 1 s, stopping both axes")` before
  `queue.stop_all()`.

### The status (US5)

- `status.rs`: `MountFacts` gains `sync_needed: bool` (doc comment); `mount_row` adds `:
  sync again` and `look` only with `sync_needed`, else `up` with the reset count's words.
  `read` (`crates/finder/src/status.rs:781-898`) builds the mount facts from
  `session.mount` with `sync_needed: state.session().sync_needed()`, or, with the link
  connected, no `session.mount` and `!state.session().setup_record().push_to_only`, the
  facts that give FR-022's row (a new branch in `mount_row`, keyed on a `described: false`
  field or an enum, the builder's choice). `Board` records whether any health answer has
  come; the first `read` after `start_health` waits on a `Notify` for it, at most 2 s
  (`READ_LIMIT`'s value), before judging.

### The page (US6)

- `api.ts`: the session's `track` type gains `ended_detail?: string` and the state
  `"restarting"`; the stack view's type gains `paused?: { reason: string; words: string }`.
- `TrackControl.tsx`: `END_REASON` gains `mount_error: "the mount stopped answering"`, with
  ` (<ended_detail>)` added when present; the `on` line reads `Track restarting after <why>`
  while `state` is `restarting`; the early return on `!session.mount?.connected`
  (`crates/finder/web/src/components/TrackControl.tsx:35`) moves below the ending's line, so
  the line renders with no switch.
- `StackBlock.tsx`: `<p role="status">{stack.paused.words}</p>` while `paused` is present,
  above its count line.

## What was read, and what was not run

Read at 360dd512: the code of spec.md § Clarifications' evidence list, line by line;
`crates/finder/src/link.rs` (heartbeats, `active`, `stop_until_acknowledged`);
`crates/finder/src/live.rs:331-390` (the mount monitor); `crates/finder/src/session.rs`
(TrackRun, `start_tracking`, `begin_tracking`, `set_mount`, `steered`); the run's
`console.rs` and the stacking loop of `run.rs`; `steering.rs`'s `before_exposure`,
`read_steady` and `check`; the stack's view; the scope node's `service.rs`, `watchdog.rs`,
`queue.rs`, `mount_link.rs`, `protocol.rs`'s `Mount` impl and `halt`, `serial.rs`; the
simulator's `SimNode` and `SimMount`; `status.rs` (`judge`, `mount_row`, `read`,
`start_health`); `crates/finder/src/setup.rs:670-712`; `TrackControl.tsx`; 015, 024, 041 and 071's FRs named in
spec.md; the tests in § Test impact. The field report's N1, N10, N13, N15 and N20 and the
seat's R2 analysis.

Not run: nothing was built, and no test was run (no probe build, the owner, 2026-12-04).
These rest on reading alone:
- that heartbeats never wait on the mount in production (`NodeControls::default()` is never
  made unresponsive outside the simulator: `set_unresponsive` is called only from
  `crates/simulator/src/controls.rs:117-119` and tests);
- that `SimNode` hands the node the `SimMount` itself, so `set_answering` reaches the node's
  `connected_mount` check (`crates/simulator/src/node.rs:75-84`,
  `crates/scope-node/src/service.rs:254-262`);
- every timing bound in the scenarios (3.0-5.0 s, 3.0-7.0 s, 1.5 s, 10 s, 11 s), worked from the
  turn's 1 s period, `CALL_LIMIT`, the link's 0.5 s first back-off and the heartbeat's 250 ms;
- that each test named "passes unchanged" in § Test impact does, under the stories built;
- that a sub exposing when the link goes silent is not failed by the imaging camera within
  1.5 s (approval 2): 041's S5 test reads the imaging camera's failure within 3 s
  (`crates/finder/tests/motion/steering_stack.rs:456-470`).

## Shapes that existing tests pin (lesson 1)

- **Track's reasons.** `link_lost` stays the word for heartbeat silence:
  `crates/finder/tests/motion/tracking/tracker.rs:393-412` (watchdog, silence) still ends
  `link_lost` under US1; `crates/finder/tests/motion/imaging_run.rs:362-368` and
  `crates/finder/tests/motion/imaging_run_stack.rs:265-286` make the node unresponsive, which
  is heartbeat silence, so they read `link_lost` as today under US1.
- **The run's scripted endings.** `crates/finder/tests/console/imaging_run_limits.rs:266`,
  `crates/finder/tests/console/imaging_run_steps.rs:145`, `crates/finder/tests/console/imaging_run_steps.rs:593`, `crates/finder/tests/console/imaging_run_routes.rs:445`,
  `crates/finder/tests/console/imaging_run_script.rs:291` and `crates/finder/tests/console/imaging_run_words.rs:37,65` script
  `MountState::Ended(Ending::LinkLost)` or read the ending list; US3 adds a variant and keeps
  `Ended` handled as today, `ENDINGS` and `STATES` unchanged, so they pass unchanged.
- **The run's words list.** `STATES` (`crates/finder/src/imaging/run.rs:37-48`) is pinned by
  `crates/finder/tests/console/imaging_run_words.rs:15-25` and its README rows by
  `crates/finder/tests/console/imaging_run_docs.rs:44-53`: US3 adds no state (`paused_by_tracker` carries the new
  message).
- **Status rows.** `crates/finder/tests/console/status_parts.rs:476` and
  `crates/finder/tests/console/status_rules.rs:44`, `crates/finder/tests/console/status_counts.rs:191` call `judge` with no mount facts and assert no
  Mount row: `judge` is unchanged for them (FR-022's rule is in `read`). The setup's reason
  for a missing mount (`crates/finder/tests/console/setup_steps.rs:204-207`, and the page's
  `crates/finder/web/src/components/StartCards.test.tsx:64-65`) reads `No mount answers: 12 V
  before USB, or choose push-to only`: FR-022's row has exactly those words, so the setup
  (which takes a present row's words, `crates/finder/src/setup.rs:698-710`) answers the same.
- **Mount row after a power cycle with no new sync**:
  `crates/finder/tests/motion/sim_power_cycle.rs:145-158` stops the frames before cycling, so
  no sync comes and the row stays `look` (FR-024 unchanged for it).
- **Emulator wires.** `crates/scope-node/tests/mount_reset.rs:73-87` asserts no move after a
  power cycle's reconnect (`assert_no_move` ignores `:K` and `:L`) and one each of `:F3`,
  `:W1050000`, `:W2050000`; `crates/scope-node/tests/mount_reset.rs:90-111`, `crates/scope-node/tests/mount_garble.rs:129-141` and
  `crates/scope-node/tests/mount_start.rs:335-365` count resets and health, not stops; `crates/scope-node/tests/mount_link.rs:55-80` is a
  first connect. US4's stop adds `:K1`, `:K2` after a reconnect only.

## Rig and fixture facts (lesson 3)

- The goto rig's `Recorded` mount (`crates/finder/tests/support/goto.rs:64-89`) does not
  forward `connected()`, so US1's Track rig hands the node the `SimMount` itself; the
  bare-node rig (`Rig::new(…, false)`) builds a node with no mount
  (`crates/finder/tests/support/goto.rs:126-142`), so no mount is ever described.
- With the mount not answering, the node's `describe_mount` answers no axes
  (`crates/scope-node/src/service.rs:529-556`), so the session's `mount.connected` reads
  false (`crates/finder/src/live.rs:353-358`, `crates/finder/src/session.rs:1685-1688`): a
  Track-on request then answers `no mount is connected` until the mount answers again
  (`crates/finder/src/session.rs:1099-1101`). US3-S2 and US3-S4 make the mount answer before
  sending Track on.
- The node's `StopAll` does not check `connected()` (`crates/scope-node/src/service.rs:606-624`),
  so a Track that ends while the simulated mount is not answering still stops it: the
  scenarios' "mount stationary" holds in the simulator. On the real board a stop over a dead
  line may fail; US4 stops it on the reconnect.
- `SimMount::power_cycle_reported` (`crates/simulator/src/mount.rs:343-345`) raises the reset
  count the node reports, which the tracker reads (`crates/finder/src/tracking.rs:1629`) and
  the session turns into a sync due (`crates/finder/src/session.rs:1669-1672`).
- The health rig's fake host answers at once, so FR-023's wait ends at the first answer.
- US4's reset comes from a counts jump (`handle.set_position`, as
  `crates/scope-node/tests/mount_reset.rs:102-111` makes one): the board keeps the rate it
  was given, so "axis 1 not moving" is the stop's doing. `power_off` would not do: it clears
  every axis's motion itself (`crates/scope-node/src/mount/skywatcher/emulator.rs:323-331`).
  Dropped `:f1` replies would not either: a read tries again, and a good read of the other
  axis clears the count of failed reads
  (`crates/scope-node/src/mount/skywatcher/mount_link.rs:300-333`).

## Test impact (lesson 4)

Four existing tests change (owner approvals 1 to 4): `crates/finder/tests/motion/tracking/tracker.rs:393-423` (US2),
`crates/finder/tests/motion/imaging_run.rs:362-368` (US2), `crates/finder/tests/motion/imaging_run_stack.rs:265-286` (US3), `crates/finder/tests/console/status_parts.rs:512-517`
(US5). Read and passing unchanged under the stories built: the files of § Shapes above,
`crates/finder/tests/motion/tracking/mount_line.rs` (039's line faults: a late or lost
reply leaves the node's read answering, `moving` true, so Track sees no failed call), and
`crates/finder/tests/motion/stop/watchdog.rs:15-128` (GoTo's watchdog reason, not Track's).
Not read, and the builder's first check: any test that ends Track by a refused mount call and
expects `link_lost` (grep found none beyond the ones above), and any status read on a rig with
a connected node, no mount and a check of the Mount group's absence (grep found none:
`status_viewer.rs`, `mcp/status_tool.rs` and `console/status.rs` have no link). A failure
there is an escalation, not an edit.

## User Story notes

- **US1** is the chain's head and the largest; its rig and the simulated faults serve US2 and
  US3. Between US1 and US2 a `mount_error` or `link_lost` ends Track for good, as `link_lost`
  does today; no test pins that interim (lesson: no stand-in pinned).
- **US2** adds only the restart; the stack's and run's pause during it is today's machinery.
- **US3** adds the pause after Track ended for good, and its words.
- **US4**, **US5**, **US6** stand alone.

## Verification (every story, before proposing)

Run the story's own new tests first, then the files in its record's `development` checks, then
both gates. Copy every literal word from spec.md. A failing existing test that no approval
names is an escalation with its exact output.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers D1, D2 and D3 (spec.md § Owner decisions) and the Sol-only list
   (§ Builders).
2. A cynical review of this trio, folded.
3. The seat re-reads every cite against `main` if anything lands before the flip.

## Outside the factory

On the next field night: unplug the mount's serial cable for about 2 s while tracking (Track
should ride it out or restart, and the journal name it); turn the mount off while Track runs,
wait 20 s, turn it back on (the node's journal: `mount reset (…): both axes stopped`; the
mount at rest); read `get_status` right after a reboot with the mount off.

## Plan traps

1. **The size line.** *Check:* each story's whole diff stays under 64 KiB (65,536 B), so its
   raw estimate stays under about 47 KB (65,536 B / 1.35), measured with `git diff <base> |
   wc -c` (`dist` is not in git, #525). Estimated at the measured rates: Rust code edits ×2.2,
   a new test file ×1.05, README ×3.2, page code ×1.4, a new Vitest file 1.1 KB plus 1.45 KB a
   scenario, an edit of an existing test ×2.1 its changed text (about 650 B a hunk), docs
   ×1.39; as raw KB and a share of the line (raw × 1.35 / 65,536 B):
   | Story | Parts (KB raw) | Total | % |
   |---|---|---|---|
   | US1 | tracking.rs 5.5 → 12.1, session.rs 2.0 → 4.4, api.rs 0.6 → 1.3, simulator mount.rs 1.8 → 4.0, README 0.9 → 2.9, support/faults.rs 3.5 → 3.7, faults.rs (seven tests) 11.2 → 11.8, two mod lines 0.2 | 40.4 | 83 |
   | US2 | tracking.rs 3.5 → 7.7, README 0.6 → 1.9, restart.rs (seven tests) 11.8 → 12.4, mod line 0.1, tracker.rs 2 hunks 2.7, imaging_run.rs 1 hunk 1.9 | 26.7 | 55 |
   | US3 | steering.rs 2.0 → 4.4, stack/service.rs 1.0 → 2.2, run/console.rs 0.6 → 1.3, run.rs 0.8 → 1.8, session.rs 1.0 → 2.2, README 1.3 → 4.2, track_pause.rs (six tests and a rig) 12.6 → 13.2, mod line 0.1, imaging_run_stack.rs 1 hunk 2.5 | 31.9 | 66 |
   | US4 | mount_link.rs 1.0 → 2.2, watchdog.rs 0.3 → 0.7, README 0.5 → 1.6, mount_faults.rs (five tests) 8.9 → 9.3 | 13.8 | 28 |
   | US5 | status.rs 2.4 → 5.3, status_parts.rs 1 hunk 0.7, status_faults.rs (four tests) 8.5 → 8.9, mod line 0.1 | 15.0 | 31 |
   | US6 | TrackControl.tsx 1.4 → 2.0, StackBlock.tsx 0.4 → 0.6, api.ts 0.3 → 0.4, TrackFaults.test.tsx (four tests) 6.9 | 9.9 | 20 |
   US1 is the largest, at about 83 %; if its diff nears the line, the README text is the
   first to trim, never a scenario.
2. **No stand-in pinned** (lesson). US1's scenarios assert the reason, the detail and the
   journal line, never `off` or `wanted` false, so they stay true when US2 turns the end into
   `restarting`. US2's approval 2 is written so that US3 leaves it true.
3. **The loop's shape** (the tracking spec comes next). *Check:* US1's and US2's diffs of
   `tracking.rs` touch the fault sites, the turn's read and rate sends, `end`, `State`, the
   new constants and the run's closing lines; the body that computes rates, forecasts,
   take-ups, keyhole and gaps is unchanged.
4. **The journal is not the MCP call log.** `with_call_log`'s sink is pinned whole by
   `crates/finder/tests/mcp/pairing.rs:144-147` (`mcp stop {} -> {"stopped":true}\n` alone);
   Track's lines go to their own writer, `with_journal`.
5. **A bounded call is a dropped call.** `CALL_LIMIT` drops a tonic call's future; 039 made
   the node's serial line survive a cancelled exchange
   (`crates/finder/tests/motion/tracking/mount_line.rs:296-329`, its S4), so the next reply
   stays in step. Do not add a retry inside the console's call.
6. **Support compiles into every test binary.** `support/faults.rs` carries
   `#![allow(dead_code)]` and imports only what it uses; clippy runs `-D warnings` on all
   targets.
7. **The judge reads the words alone** (REFINEMENT-GAPS 069 US11, 070 US10). Every Then here
   is literal: the exact strings, the exact bounds. No defined term stands in a Then; the
   "Track rig" and "the mount stationary" are rigs and helpers the test names in code.
8. **A safety refusal in the same story as the request it guards.** No new request is
   added; the restart's guards (Sun, too low, reset count, Track off) are in US2 with it.
9. **Page stories commit nothing in `dist`** (#525). US6 touches only `src`.

## Risks

- **The imaging camera during a long link loss.** A link silent for more than about 3 s fails
  the imaging camera's exposure (031's detection), which ends the stack `camera` and the run
  `camera_failed`, whatever Track does. This spec covers Track's side; the camera's own fault
  handling is not changed. Approval 3 accepts either outcome.
- **The restart's timing in a busy test.** The bounds assume the link pairs again within one
  back-off (0.5 s) and Track's next second; the scenarios allow 10 s.
- **The cause on the field night stays unknown.** If it was neither a late heartbeat nor a
  refused call (for instance the console's own runtime stalling), the journal lines of US1
  and US4 are what will show it next time.

## Builders

Scored on the five factors (the owner, 2026-12-05):

| Story | Size | Track/run state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Tier | Builder |
|---|---|---|---|---|---|---|---|
| US1 | 83 % | Track's endings; a safety window | 0 | none | `tracking.rs` (060), `session.rs` (072) | Sol only | Sol |
| US2 | 55 % | Track restarting the mount by itself | 2 | none | US1's | Sol only | Sol |
| US3 | 66 % | run and stack state, steering | 1 | none | `steering.rs` (060), `run/console.rs` (066) | Sol only | Sol |
| US4 | 28 % | the node's stop after a reconnect, small and pinned by the emulator's wire | 0 | none | `mount_link.rs` (039) | either | Ergo |
| US5 | 31 % | status rules | 1 | none | `status.rs` (071) | either | Sol (the Ergo cap) |
| US6 | 20 % | page words | 0 | none | `TrackControl.tsx` (069), `StackBlock.tsx` (070) | Ergo | Ergo |

The Sol-only list, for the owner: **US1** (Track's endings and the D1 window: the mount keeps
moving under a fault, and every later story builds on it); **US2** (Track restarting the
mount by itself, with its guards; edits two landed tests); **US3** (the stack's and the run's
state under Track, through 036/040's steering, edits a landed test). Waves: wave 1 readies
US1, US4, US5 and US6 (two Ergo); wave 2 US2; wave 3 US3. Sol builds US1, then US5 while US1
tests and queues, then US2 and US3.

## Refinement Record

Drafted on 2026-12-08 by the plate-solver operator seat's spec agent against `main` at
360dd512; nothing built or run (§ What was read). Writes come from the task text. Shared
writes name, for the first 073 story in chain order that writes an existing file, the landed
spec story that last wrote it on `main` (`merge_order`; every such spec is in
`depends_on_landed`). Later 073 stories that write a file an earlier one wrote follow it by
`depends_on_merged` and carry no entry (US2 after US1: `tracking.rs`, `README.md`,
`tracking/mod.rs`; US3 after US1 and US2: `session.rs`, `README.md`). Every choice the record
rests on is an owner decision or approval in spec.md, open until the flip.

```yaml
version: 1
reviewed_revision: 360dd512ef9be25a6f9686d2f941f2c311f1d10f
stories:
  US1:
    tests:
      - path: crates/finder/tests/motion/tracking/faults.rs
        status: new
        disposition: add
        assertion: "Track rig: the mount not answering for 2 s then answering; every 100 ms for 60 s, track.state tracking, wanted true, no ended_reason key; no journal line beginning track ended:; the true place within 60 arcsec of M42 at the last read"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/motion/tracking/faults.rs
        status: new
        disposition: add
        assertion: "the mount not answering for good: ended_reason mount_error and ended_detail mount not connected first read 3.0 s to 5.0 s after; state not tracking then; the journal exactly track ended: mount_error: mount not connected; the mount stationary; MCP get_session structured content holds the same ended_reason and ended_detail"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/motion/tracking/faults.rs
        status: new
        disposition: add
        assertion: "every mount exchange waiting 2 s: every 100 ms for 30 s, tracking, no ended_reason key; no journal line beginning track ended:"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/motion/tracking/faults.rs
        status: new
        disposition: add
        assertion: "every mount exchange waiting 10 s: ended_reason mount_error and ended_detail no answer within 1 s, first read 3.0 s to 7.0 s after; the journal exactly track ended: mount_error: no answer within 1 s"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/motion/tracking/faults.rs
        status: new
        disposition: add
        assertion: "heartbeats silent for good: ended_reason link_lost, no ended_detail key, first read at most 1.5 s after; the journal exactly track ended: link_lost"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/motion/tracking/faults.rs
        status: new
        disposition: add
        assertion: "Track off, then on until tracking, then min_alt_deg 80 until too_low: the journal's lines exactly track ended: stopped then track ended: too_low"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/motion/tracking/faults.rs
        status: new
        disposition: add
        assertion: "README: the track line with ended_detail?, the text mount_error and the text track ended: mount_error: <the node's words>"
        decision: "spec.md:US1-S7"
    preserved_behavior:
      - "Track's control is unchanged: rates, forecasts, take-ups, backlash measurement, keyhole, steering gaps, the push check (038) and every existing tracking test pass unchanged (tracking.rs's loop body not edited, plan.md § Plan traps 3)"
      - "heartbeat silence still ends Track link_lost at 1 s and the node's watchdog still stops the mount at 1.0 +/- 0.1 s: tracker.rs:393-412 and imaging_run.rs:362-368 pass unchanged under US1"
      - "Tracker::new's arguments are unchanged; a Tracker built without with_journal writes its lines to stderr"
      - "the MCP call log (with_call_log) holds only MCP lines: mcp/pairing.rs:144-147 passes unchanged"
      - "a Nudge's or Centre's request read (tracking.rs:431-436) answers as today"
      - "039's line faults leave the node's reads answering: tracking/mount_line.rs passes unchanged"
      - "the simulated mount answers and never stalls unless a test sets it: every existing simulator test passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test motion tracking::"
        - "cargo nextest run -p finder --test motion imaging_run"
        - "cargo nextest run -p finder --test mcp pairing"
        - "cargo nextest run -p simulator"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/tracking.rs
      - crates/finder/src/session.rs
      - crates/finder/src/api.rs
      - crates/simulator/src/mount.rs
      - crates/finder/README.md
      - crates/finder/tests/support/faults.rs
      - crates/finder/tests/support/mod.rs
      - crates/finder/tests/motion/tracking/faults.rs
      - crates/finder/tests/motion/tracking/mod.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/tracking.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US5
        disposition: merge_order
        reason: "073 depends_on_landed 060, whose US5 last changed tracking.rs (91fc4281, at 360dd512)"
      - path: crates/finder/src/session.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US3
        disposition: merge_order
        reason: "073 depends_on_landed 072, whose US3 last changed session.rs (99aa8f92); 073's US3 writes it after US1"
      - path: crates/finder/src/api.rs
        other_spec: 069-observe-shows-one-target-first
        other_story: US9
        disposition: merge_order
        reason: "073 depends_on_landed 069, whose US9 last changed api.rs (a81a7261)"
      - path: crates/simulator/src/mount.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "073 depends_on_landed 062, whose US15 last changed simulator/src/mount.rs (11e7c64f)"
      - path: crates/finder/README.md
        other_spec: 069-observe-shows-one-target-first
        other_story: US9
        disposition: merge_order
        reason: "073 depends_on_landed 069, whose US9 last changed README.md (a81a7261); 073's US2 and US3 write it after US1"
      - path: crates/finder/tests/support/mod.rs
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US1
        disposition: merge_order
        reason: "073 depends_on_landed 056, whose US1 last changed tests/support/mod.rs (b060e5e1)"
      - path: crates/finder/tests/motion/tracking/mod.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US3
        disposition: merge_order
        reason: "073 depends_on_landed 072, whose US3 last changed tracking/mod.rs (99aa8f92); 073's US2 writes it after US1"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/motion/tracking/restart.rs
        status: new
        disposition: add
        assertion: "heartbeats silent 2 s then answered: a read between with restarting, wanted true, ended_reason link_lost; tracking again at most 10 s after the silence began, then no ended_reason key; the journal exactly track ended: link_lost then track restarted after link_lost; the true place within 60 arcsec of M42 for 60 s from 30 s after"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/motion/tracking/restart.rs
        status: new
        disposition: add
        assertion: "the mount not answering 6 s then answering: tracking again after restarting at most 15 s after; the journal exactly track ended: mount_error: mount not connected then track restarted after mount_error; target M42; the true place within 60 arcsec of M42 for 60 s from 30 s after"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/motion/tracking/restart.rs
        status: new
        disposition: add
        assertion: "the mount not answering 20 s: restarting from the first mount_error read until at most 11 s after, then off, wanted false, mount_error, ended_detail mount not connected to 15 s after it answers; the journal exactly track ended: mount_error: mount not connected then track not restarted: mount_error lasted 10 s; the mount stationary"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/motion/tracking/restart.rs
        status: new
        disposition: add
        assertion: "a 2 degree push followed, then heartbeats silent 2 s: after the restart push following with the same place; the true place within 60 arcsec of the followed place and over 1.9 degrees from M42 for 60 s from 30 s after"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/motion/tracking/restart.rs
        status: new
        disposition: add
        assertion: "restarting, then Track off, then the mount answering: off, wanted false, stopped at every read for 15 s; the journal's last line track ended: stopped, no line beginning track restarted; the mount stationary"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/motion/tracking/restart.rs
        status: new
        disposition: add
        assertion: "restarting, then a reported power cycle and the mount answering: off with ended_reason containing power-cycled from at most 3 s after to 15 s; a journal line beginning track ended: containing power-cycled, none beginning track restarted; the mount stationary"
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/motion/tracking/restart.rs
        status: new
        disposition: add
        assertion: "README: restarting in the track paragraph, track restarted after <reason> and track not restarted: <reason> lasted 10 s"
        decision: "spec.md:US2-S7"
      - path: crates/finder/tests/motion/tracking/tracker.rs
        status: existing
        disposition: replace
        assertion: "watchdog_stops_after_one_second_of_silence_and_track_restarts_when_the_link_returns: the watchdog's receipt within 0.1 s of 1 s after the last heartbeat and the mount stationary, kept; then restarting with ended_reason link_lost; after the link reconnects, tracking at most 10 s after the silence began and the mount not stationary 3 s later (was: stays_ended link_lost twice)"
        decision: "spec.md:FR-008"
      - path: crates/finder/tests/motion/imaging_run.rs
        status: existing
        disposition: replace
        assertion: "short_link_loss_pauses_the_run_and_track_restarts: the node unresponsive 1.5 s then answering; over 60 s of reads a paused_by_tracker read, stacking at the last, one run id, never ended (was: unresponsive for good, ended link_lost)"
        decision: "spec.md:FR-011"
    preserved_behavior:
      - "the node's watchdog stop at 1.0 +/- 0.1 s after the last heartbeat (015 US7-S4) is asserted as before in tracker.rs"
      - "Stop, Track off, the Sun guard and the minimum altitude end Track for good as today, from tracking or restarting"
      - "a new mount reset count ends Track with the mount was power-cycled and asks for a sync (024 FR-014, FR-015): mount_identity.rs and sim_power_cycle.rs pass unchanged"
      - "a followed push is kept across a restart, never pulled back (038; the owner, 2026-11-16 and 2026-11-28)"
      - "the session, the run's console part and steering are not edited: a restarting Track reads wanted and not steady through today's code"
      - "imaging_run_stack.rs:265-286 passes unchanged under US2 (the run ends camera_failed or link_lost); US3 edits it"
    checks:
      development:
        - "cargo nextest run -p finder --test motion tracking::"
        - "cargo nextest run -p finder --test motion imaging_run"
        - "cargo nextest run -p finder --test motion steering"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/tracking.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/tracking/restart.rs
      - crates/finder/tests/motion/tracking/mod.rs
      - crates/finder/tests/motion/tracking/tracker.rs
      - crates/finder/tests/motion/imaging_run.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/tests/motion/tracking/tracker.rs
        other_spec: 028-finder-tests-do-less
        other_story: US6
        disposition: merge_order
        reason: "073 depends_on_landed 028, whose US6 last changed tracker.rs (dbc2b5bf)"
      - path: crates/finder/tests/motion/imaging_run.rs
        other_spec: 041-imaging-run-on-the-rig
        other_story: US4
        disposition: merge_order
        reason: "073 depends_on_landed 041, whose US4 last changed imaging_run.rs (1eb90f65)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/motion/track_pause.rs
        status: new
        disposition: add
        assertion: "run rig, a stack with Track, the mount not answering 6 s: while restarting stack.paused reason mount_error, words Track is restarting after the mount stopped answering (mount not connected).; taken unchanged from 1 s after the first restarting read to tracking; state stacking; no paused key at the end"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/motion/track_pause.rs
        status: new
        disposition: add
        assertion: "the mount not answering until Track is off: 30 s of stack.paused reason mount_error, words Track ended: the mount stopped answering (mount not connected). Turn Track on to go on.; taken unchanged; stacking; after the mount answers and Track on, stacked rises, no paused key, the same id"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/motion/track_pause.rs
        status: new
        disposition: add
        assertion: "Track off by the observer under a stack: no paused key for 30 s and taken rising"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/motion/track_pause.rs
        status: new
        disposition: add
        assertion: "a run stacking, the mount not answering until Track is off: 30 s of paused_by_tracker with the message Exposures paused: Track ended: the mount stopped answering (mount not connected). Turn Track on to go on. <n> stacked so far.; never ended; after the mount answers and Track on, stacking with the same id"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/motion/track_pause.rs
        status: new
        disposition: add
        assertion: "MCP get_stack while Track is off for mount_error: a success whose structured content's paused is the reason mount_error and the ended words"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/motion/track_pause.rs
        status: new
        disposition: add
        assertion: "README: the stack's paused, Turn Track on to go on., the paused_by_tracker row holding Track ended"
        decision: "spec.md:US3-S6"
      - path: crates/finder/tests/motion/imaging_run_stack.rs
        status: existing
        disposition: replace
        assertion: "lost_scope_link_takes_no_sub_after_it: 30 s after the node goes unresponsive, the run ended camera_failed with the scope node is not connected or paused_by_tracker, and stack.taken at most one more than 1 s after the silence (was: ended link_lost or camera_failed)"
        decision: "spec.md:FR-016"
    preserved_behavior:
      - "Track off by the observer lets a plain stack go on untracked (FR-015)"
      - "a run still ends on stopped, sun_up and too_low; before stacking, any Track ending ends the run as today"
      - "STATES and ENDINGS are unchanged: imaging_run_words.rs and imaging_run_docs.rs pass unchanged"
      - "scripted runs with MountState::Ended(Ending::LinkLost) end link_lost as today: imaging_run_limits.rs, imaging_run_steps.rs, imaging_run_routes.rs and imaging_run_script.rs pass unchanged"
      - "040's not_steady rule and 036's wait for steady are unchanged; steering_stack.rs, steering_steady.rs and steering_unsteady.rs pass unchanged"
      - "a stack with no Track (072's stack anywhere) never pauses"
    checks:
      development:
        - "cargo nextest run -p finder --test motion track_pause imaging_run steering"
        - "cargo nextest run -p finder --test console imaging_run stack"
        - "cargo nextest run -p finder --test mcp stack"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/session.rs
      - crates/finder/src/imaging/steering.rs
      - crates/finder/src/imaging/stack/service.rs
      - crates/finder/src/imaging/run/console.rs
      - crates/finder/src/imaging/run.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/track_pause.rs
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/motion/imaging_run_stack.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/steering.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "073 depends_on_landed 060, whose US3 last changed steering.rs (fc5435f5)"
      - path: crates/finder/src/imaging/stack/service.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "073 depends_on_landed 068, whose US2 last changed stack/service.rs (cff604b0)"
      - path: crates/finder/src/imaging/run/console.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US6
        disposition: merge_order
        reason: "073 depends_on_landed 066, whose US6 last changed run/console.rs (05d395d9)"
      - path: crates/finder/src/imaging/run.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US3
        disposition: merge_order
        reason: "073 depends_on_landed 057, whose US3 last changed run.rs (30f6c00e)"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "073 depends_on_landed 062, whose US15 last changed tests/motion/main.rs (11e7c64f)"
      - path: crates/finder/tests/motion/imaging_run_stack.rs
        other_spec: 041-imaging-run-on-the-rig
        other_story: US8
        disposition: merge_order
        reason: "073 depends_on_landed 041, whose US8 last changed imaging_run_stack.rs (61b54a47)"
    open_questions: []
  US4:
    tests:
      - path: crates/scope-node/tests/mount_faults.rs
        status: new
        disposition: add
        assertion: "emulator, axis 1 at 0.1 deg/s, its counts jumped, 4 s polled: resets 1, connected, one :F3 after the jump and after its :W2050000 :K1 then :K2 before any other command, axis 1 not moving"
        decision: "spec.md:US4-S1"
      - path: crates/scope-node/tests/mount_faults.rs
        status: new
        disposition: add
        assertion: "a fresh link polled once: resets 0 and no :K command on the wire"
        decision: "spec.md:US4-S2"
      - path: crates/scope-node/tests/mount_faults.rs
        status: new
        disposition: add
        assertion: "the next :K1 and :L1 refused once each, axis 1's counts jumped, 5 s polled: two :F3 after the jump, :K1 after the last :W2050000, connected, resets 1, axis 1 not moving"
        decision: "spec.md:US4-S3"
      - path: crates/scope-node/tests/mount_faults.rs
        status: new
        disposition: add
        assertion: "the shipped binary with a missing mount device, 3 s: stderr holds exactly one line mount watchdog: no heartbeat for 1 s, stopping both axes"
        decision: "spec.md:US4-S4"
      - path: crates/scope-node/tests/mount_faults.rs
        status: new
        disposition: add
        assertion: "scope-node README: mount reset (<cause>): both axes stopped and mount watchdog: no heartbeat for 1 s, stopping both axes"
        decision: "spec.md:US4-S5"
    preserved_behavior:
      - "the first connect after start sends no stop: mount_link.rs:55-80 passes unchanged"
      - "a reconnect still initialises and disables the encoders before any move and counts one reset: mount_reset.rs:73-131, mount_garble.rs:128-141 and mount_start.rs:335-365 pass unchanged (the stop is not a move)"
      - "Stop and the watchdog still reach both axes over the last connect's stream (024 FR-018); exit_stops_the_mount.rs, stop_before_exit.rs and skywatcher_stop.rs pass unchanged"
      - "the binary keeps running with a missing mount device: mount_link.rs:159-199 passes unchanged"
    checks:
      development:
        - "cargo nextest run -p scope-node --test mount_faults"
        - "cargo nextest run -p scope-node --test mount_reset --test mount_link --test mount_start --test mount_garble"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/scope-node/src/mount/skywatcher/mount_link.rs
      - crates/scope-node/src/mount/watchdog.rs
      - crates/scope-node/README.md
      - crates/scope-node/tests/mount_faults.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/src/mount/skywatcher/mount_link.rs
        other_spec: 039-mount-replies-in-step
        other_story: US2
        disposition: merge_order
        reason: "073 depends_on_landed 039, whose US2 last changed mount_link.rs (33357d94)"
      - path: crates/scope-node/src/mount/watchdog.rs
        other_spec: 017-console-stop-confirm
        other_story: US4
        disposition: merge_order
        reason: "073 depends_on_landed 017, whose US4 last changed watchdog.rs (c1ed2957)"
      - path: crates/scope-node/README.md
        other_spec: 071-console-reports-every-component
        other_story: US9
        disposition: merge_order
        reason: "073 depends_on_landed 071, whose US9 last changed scope-node/README.md (39ecb772)"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/console/status_faults.rs
        status: new
        disposition: add
        assertion: "bare-node rig: the group Mount with exactly one row mount, down, No mount answers: 12 V before USB, or choose push-to only, short not answering; the summary's down count at least 1"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/console/status_faults.rs
        status: new
        disposition: add
        assertion: "bare-node rig after equipment push_to_only: no group Mount and no row mount"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/console/status_faults.rs
        status: new
        disposition: add
        assertion: "health rig, 2 s with no status read, then the very first status read: a row power and the scope node's words beginning Up"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/status_faults.rs
        status: new
        disposition: add
        assertion: "mount rig, a reported power cycle: Mount look Connected · reset once since the scope node started: sync again; after the session needs no sync, up Connected · reset once since the scope node started with no short"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/console/status_parts.rs
        status: existing
        disposition: replace
        assertion: "us6_s3's MountFacts gains sync_needed: resets > 0; every row of its table keeps its expected state, words and short (was: no sync_needed field)"
        decision: "spec.md:FR-024"
    preserved_behavior:
      - "judge with no mount facts gives no Mount row: status_parts.rs:476, status_rules.rs:44 and status_counts.rs:191 pass unchanged"
      - "the setup's missing-mount reason keeps its words: setup_steps.rs:204-207 passes unchanged"
      - "a power cycle with no later sync keeps the Mount row look: sim_power_cycle.rs:145-158 passes unchanged"
      - "071's ask every 10 s from the first read, a reply standing 30 s, is unchanged after the first read"
      - "a console with no link reads as today: status_viewer.rs, mcp/status_tool.rs and console/status.rs pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console status setup"
        - "cargo nextest run -p finder --test motion sim_power_cycle"
        - "cargo nextest run -p finder --test mcp status"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/status.rs
      - crates/finder/tests/console/status_faults.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/status_parts.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/status.rs
        other_spec: 071-console-reports-every-component
        other_story: US8
        disposition: merge_order
        reason: "073 depends_on_landed 071, whose US8 last changed status.rs (5792ce1a)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US1
        disposition: merge_order
        reason: "073 depends_on_landed 072, whose US1 last changed tests/console/main.rs (129d24b1)"
      - path: crates/finder/tests/console/status_parts.rs
        other_spec: 071-console-reports-every-component
        other_story: US6
        disposition: merge_order
        reason: "073 depends_on_landed 071, whose US6 last changed status_parts.rs (2b56d1a9)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/web/src/components/TrackFaults.test.tsx
        status: new
        disposition: add
        assertion: "TrackControl, mount connected, off with mount_error and mount not connected: a status Tracking ended: the mount stopped answering (mount not connected)."
        decision: "spec.md:US6-S1"
      - path: crates/finder/web/src/components/TrackFaults.test.tsx
        status: new
        disposition: add
        assertion: "the same with the mount not connected: the same status and no switch"
        decision: "spec.md:US6-S2"
      - path: crates/finder/web/src/components/TrackFaults.test.tsx
        status: new
        disposition: add
        assertion: "restarting with link_lost: a status Track restarting after the scope link was lost and the Track switch aria-checked true"
        decision: "spec.md:US6-S3"
      - path: crates/finder/web/src/components/TrackFaults.test.tsx
        status: new
        disposition: add
        assertion: "StackBlock with paused: a status with exactly its words"
        decision: "spec.md:US6-S4"
    preserved_behavior:
      - "Track's switch shows only while the mount answers (015 FR-017); its other lines and Recenter are unchanged: TrackControl.test.tsx, TrackPush.test.tsx, StopTrack.test.tsx and ObserveMoreTrack.test.tsx pass unchanged"
      - "StackBlock's other lines are unchanged: StackBlock.test.tsx and StackCount.test.tsx pass unchanged"
      - "no file under crates/finder/web/dist is committed (#525)"
    checks:
      development:
        - "cd crates/finder/web && npm test -- TrackFaults TrackControl StackBlock"
        - "cd crates/finder/web && npm run typecheck && npm run format:check"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/TrackControl.tsx
      - crates/finder/web/src/components/StackBlock.tsx
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/TrackFaults.test.tsx
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/TrackControl.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US6
        disposition: merge_order
        reason: "073 depends_on_landed 069, whose US6 last changed TrackControl.tsx (9960d420)"
      - path: crates/finder/web/src/components/StackBlock.tsx
        other_spec: 070-image-holds-the-run-first
        other_story: US14
        disposition: merge_order
        reason: "073 depends_on_landed 070, whose US14 last changed StackBlock.tsx (efe1f28e)"
      - path: crates/finder/web/src/api.ts
        other_spec: 070-image-holds-the-run-first
        other_story: US14
        disposition: merge_order
        reason: "073 depends_on_landed 070, whose US14 last changed api.ts (efe1f28e)"
    open_questions: []
```
