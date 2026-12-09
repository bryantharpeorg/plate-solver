---
state: ready
depends_on_landed: ["015-tracking", "017-console-stop-confirm", "024-mount-link-recovery", "028-finder-tests-do-less", "035-live-stack", "036-tracking-from-subs", "037-imaging-run", "038-track-follows-a-push", "039-mount-replies-in-step", "040-stack-waits-for-steady", "041-imaging-run-on-the-rig", "042-imaging-run-page-and-mcp", "043-imaging-abort-answers-in-time", "056-console-opens-to-a-paired-phone", "057-imaging-solve-centres-the-target", "060-goto-and-track-follow-a-planet", "062-console-keeps-a-setup-checklist", "066-one-focus-button-follows-a-star", "068-stack-keeps-solved-subs-and-cores", "069-observe-shows-one-target-first", "070-image-holds-the-run-first", "071-console-reports-every-component", "072-console-tracks-here-and-serves-the-stack"]
---
# Drafted 2026-12-08 by the plate-solver operator seat's spec agent at the owner's ask, from
# the report of the field night of 2026-12-07 and the seat's triage of it (its § A, every
# bullet), which the owner agreed on 2026-12-08 as the first of six (A, B, C, E, D, then 064)
# and as a spec of its own. Against `main` at 360dd512 (070 landed, its US12 last, #566):
# every `path:line` here was read at 360dd512. Nothing was built or run: there is no probe
# build (the owner, 2026-12-04). The owner decisions below carry the seat's recommendations
# and are open until the flip ask. The tracking spec (triage § B) comes next and edits the
# same tracking loop: this spec changes only its fault paths and leaves the loop's shape as
# it is, so that spec re-anchors on this one after it lands.
# Folded on 2026-12-08 by the same agent with the seat's decisions on cynical review round 1
# (1 blocker, 7 major, 15 minor, all taken): D4 and D5 added, D3's recommendation turned to
# (b), US2 and US3 widened, one approval moved and one added; cites still at 360dd512.
# Flipped to `ready` on 2026-12-08 (2026-12-09 UTC) by the plate-solver operator seat at the
# owner's "Yes flip 073" (every decision as recommended), rebased onto `main` at 3e6745bc
# (the lockfile refresh #568 and the page fixes #567, neither in this spec's files).

# Feature Specification: Faults Stop Safely and Say So

**Feature Branch**: `073-faults-stop-safely-and-say-so`

**Created**: 2026-12-08

**Status**: Draft

**Input**: The field night of 2026-12-07 (report N1, N13, N15, N20) and the seat's triage
§ A, agreed by the owner on 2026-12-08: when the mount or its link misbehaves, the console
stops safely, rides out what is harmless, and tells the observer (page, MCP and journal)
what happened and why. A stack or run never carries on untracked and silent.

## Clarifications

### Session 2026-12-08 (the field night and the code)

- **What 073 is.** Six stories. US1: Track rides out a short mount fault and names every
  ending, in the session and in the console's journal. US2: Track restarts by itself when
  the mount or the scope link comes back within 10 s. US3: a stack or an imaging run pauses
  while Track is down and says why. US4: the scope node stops both axes on every connect to
  the mount's board, and journals each watchdog stop. US5: the status shows a missing mount and the
  scope node's rows on its first read, and drops "sync again" once a sync is in. US6: the
  page says all of it.
- **What the field night showed.** (N20) Mid-stack, Track ended by itself with
  `link_lost`; the stack ran on untracked (38 subs, 2 of them stacked) and nothing told the
  observer, and neither service's journal had a line. The console's 1 Hz log shows one
  missing mount reading at the moment Track ended, and one more a little earlier that Track
  rode through. (N13) After all the USB devices dropped while the observer changed a spacer,
  the scope node's stops failed with I/O errors, the node re-initialised the mount, and the
  mount kept driving (`moving` true, Track off) until the observer sent Stop. (N1) With the
  mount off at boot, the status read `8 up · nothing to look at · nothing down` with no row
  for the mount and none of the scope node's own rows. (N15) After a reset and a re-sync, the
  Mount row still asked for a sync.
- **Each place a mount or link fault ends, stops or hides something at 360dd512** (the
  spec's evidence; plan.md § What was read has the reading notes):
  1. Track ends `link_lost` when the scope link reads not connected or its last answered
     heartbeat is 1 s old or more (`crates/finder/src/tracking.rs:872-880`, checked every
     50 ms by `crates/finder/src/tracking.rs:1568-1582`).
  2. Track ends `link_lost` when any of its mount calls fails, whatever the node said:
     the once-a-second read (`crates/finder/src/tracking.rs:1612-1615`) and rate sends
     (`crates/finder/src/tracking.rs:1773-1775`) of Track's turn; a backlash measurement's
     reads (`crates/finder/src/tracking.rs:1721-1724`, `crates/finder/src/tracking.rs:1749-1752`);
     a take-up and an axis stop (`crates/finder/src/tracking.rs:1523-1531`,
     `crates/finder/src/tracking.rs:1554-1557`); a steering pulse of the subs
     (`crates/finder/src/tracking.rs:1318-1321`, `crates/finder/src/tracking.rs:1333-1336`);
     and the reads and stops of Track's own slews, the keyhole pass and a Nudge's or
     Centre's step (`crates/finder/src/tracking.rs:1017-1027`, `crates/finder/src/tracking.rs:1070`,
     `crates/finder/src/tracking.rs:1482`). A Nudge's or Centre's request makes one read of
     its own before it is accepted (`crates/finder/src/tracking.rs:431-436`): a refusal, not
     an ending; it and Track's start are bounded at 1 s (`crates/finder/src/tracking.rs:269-272`).
     None of the rate loop's calls is bounded, so one that never answers holds Track's turn
     (`crates/finder/src/tracking.rs:1612`).
  3. No ending writes a journal line: `Shared::end` only records the reason
     (`crates/finder/src/tracking.rs:798-825`), and the rate loop's end sends the stop
     (`crates/finder/src/tracking.rs:1796-1807`). A lost link never resumes
     (`crates/finder/tests/motion/tracking/tracker.rs:393-423`, 015 US7-S4).
  4. The console drops the scope link after 1 s with no heartbeat answer
     (`crates/finder/src/link.rs:32`, `crates/finder/src/link.rs:665`) and pairs again after
     its back-off (`crates/finder/src/link.rs:614-619`); the mount reading the session shows
     goes empty, `moving` false, whenever a 200 ms read fails
     (`crates/finder/src/live.rs:380-383`, `crates/finder/src/session.rs:1667-1689`).
  5. The scope node answers a heartbeat without waiting on the mount:
     `controls.ready(false)` (`crates/scope-node/src/service.rs:481`) waits only while the
     simulator's `set_unresponsive` is on (`crates/scope-node/src/service.rs:80-86`,
     `crates/simulator/src/controls.rs:117-119`), and the mount's serial line is non-blocking
     (`crates/scope-node/src/mount/skywatcher/serial.rs:14-24`). The triage read
     `crates/scope-node/src/service.rs:481` as a heartbeat waiting on the mount; it is not one.
  6. The scope node's mount port never reports a failed serial exchange to the console: a
     failed rate or GoTo is logged and halts both axes but answers OK
     (`crates/scope-node/src/mount/skywatcher/protocol.rs:532-540`), and a failed read
     answers the last state with `moving` true
     (`crates/scope-node/src/mount/skywatcher/protocol.rs:551-565`). The node refuses a mount
     call only when it has no mount (`mount not connected`, after three failed reads in a row
     or during a re-initialisation, `crates/scope-node/src/service.rs:254-262`,
     `crates/scope-node/src/mount/skywatcher/mount_link.rs:326-333`), when its watchdog has
     fired (`heartbeat required after link loss`, `crates/scope-node/src/service.rs:263-271`),
     or when Stop discarded the move (`crates/scope-node/src/service.rs:520-525`).
  7. The watchdog stops the mount after 1 s with no heartbeat and logs nothing
     (`crates/scope-node/src/mount/watchdog.rs:37-53`).
  8. A reconnect re-initialises the board and offers it to every call with no stop
     (`crates/scope-node/src/mount/skywatcher/mount_link.rs:194-245`,
     `crates/scope-node/src/mount/skywatcher/mount_link.rs:340-353`): a board still driving
     keeps driving (N13).
  9. A stack takes its next sub with no tracker as readily as with one
     (`crates/finder/src/imaging/steering.rs:484-495`, `tracker.is_none_or(Steered::steady)`),
     and keeps a sub whose record holds no tracker (`crates/finder/src/imaging/steering.rs:533-535`);
     the session hands steering no tracker once Track is off
     (`crates/finder/src/session.rs:1085-1089`). So when Track ends, the stack goes on
     untracked (N20).
  10. An imaging run ends on Track's end, `link_lost` or `mount_failed`
      (`crates/finder/src/imaging/run/console.rs:214-227`,
      `crates/finder/src/imaging/run.rs:1353-1355`).
  11. The page's Track block is gone while the mount does not answer
      (`crates/finder/web/src/components/TrackControl.tsx:35`), so the reason Track ended
      is hidden then; its words know `link_lost`, `sun_up`, `too_low` and `stopped` only
      (`crates/finder/web/src/components/TrackControl.tsx:4-9`).
  12. The status asks the scope node for its health only from its first read
      (`crates/finder/src/status.rs:194-218`, `crates/finder/src/status.rs:801-803`), so that
      first read has no node rows (N1: the scope node's row read `Connected`, not `Up …`);
      it has no Mount row until a mount has been described
      (`crates/finder/src/status.rs:892-896`, `crates/finder/src/live.rs:353-358`); and the
      Mount row asks for a sync whenever the reset count is above 0
      (`crates/finder/src/status.rs:519-529`), though the session stops needing one after a
      sync from a later exposure (`crates/finder/src/session.rs:1816-1818`) (N15).
- **Which path ended Track on the field night is not proven.** The journal shows no failed
  read, reset or link line, and no node line at all; either a heartbeat answer late by 1 s
  (item 1) or a refused mount call (item 2) fits the logs. The session's reset count stayed
  2 across the end, so it was not a board reconnect. This spec makes both paths survivable
  and tells them apart (US1, US2).
- **What the faults look like on the real rig** (review round 1, finding 2). The scope node
  answers `mount not connected` only while its board is dropped: after three failed reads in
  a row (`crates/scope-node/src/mount/skywatcher/mount_link.rs:326-333`) or during a
  re-initialisation (`crates/scope-node/src/mount/skywatcher/mount_link.rs:313-325`). Every
  return of the board counts a reset (`crates/scope-node/src/mount/skywatcher/mount_link.rs:219-224`),
  so Track then ends `the mount was power-cycled` (`crates/finder/src/tracking.rs:1628-1630`),
  which needs a sync and never restarts (FR-010, D4). On the rig, a slow or failing serial line
  reaches Track as calls over 1 s: a failing read takes up to five tries of 300 ms
  (`crates/scope-node/src/mount/skywatcher/transport.rs:6`,
  `crates/scope-node/src/mount/skywatcher/transport.rs:66-72`), and a re-initialisation runs
  inside a read (`crates/scope-node/src/mount/skywatcher/mount_link.rs:340-353`). So D1 rides
  out `no answer within 1 s`, and rides out a dropped board only to end `power-cycled` when it
  returns; D2's restart covers `link_lost` (the field night's ending) and `mount_error` with no
  new reset. The simulator's `set_answering` counts no reset when it ends: the scenarios that
  use it prove the ride-out and the restart, not the rig's reset path.
- **What "mount trouble" covers (D1).** A mount call of Track's that the scope node refuses,
  or that gets no answer within 1 s, while the scope link answers heartbeats. Heartbeat
  silence of 1 s is link loss: it ends Track at once, as today, and the node's watchdog
  stops the mount by itself at 1 s, as today (the safety net when the console is gone). The
  node's own `heartbeat required after link loss` (its watchdog has fired,
  `crates/scope-node/src/service.rs:263-271`) and `mount command discarded by Stop`
  (`crates/scope-node/src/service.rs:520-525`) are link endings too: they end Track at once as
  `link_lost`, never ridden out, so a rate refused after a watchdog stop cannot drive again
  unseen once a heartbeat clears it (`crates/scope-node/src/mount/watchdog.rs:57-62`). No
  scope-node change is needed for heartbeats: they already do not wait on the mount (item 5).
- **Which calls ride out (D1).** The calls of Track's turn: its once-a-second read, the axes'
  residual reads while a backlash measurement runs (every turn for minutes,
  `crates/finder/src/tracking.rs:1747-1754`), and the rate sends. Every other call (take-up,
  steering pulse, keyhole pass, Nudge or Centre step) ends Track at once, so the slews inside
  Track keep today's immediate stop (the seat's reading of D1's "slews keep the 1 s stop";
  GoTo and the second sync are not Track's and are untouched).
- **What "restart" means (D2).** Track starts again at the place it held when it ended: its
  target, or the place a followed push, a Nudge or a Centre moved it to (072's here place
  included). It waits for a live pointing of the finder camera newer than the end. If that
  pointing is more than the push threshold (5′) from the held place, the telescope was pushed
  while Track was down: Track holds the pointing's place as a followed push (038: Track follows
  every push and never pulls one back) and restarts there. Its rates come from the pointing
  model as at any start, its tracking offset is cleared as at any end, and it settles as at any
  start. A keyhole pass that falls due later runs as any keyhole pass does.
- **The stack and the run during Track's gap (D2).** One rule (review round 1, finding 6): a
  stack whose last sub went with Track takes no sub until Track reads `tracking` and steady
  again, unless the observer turned Track off. That covers the ride-out, the restart, an end
  for good and the GoTo that Track on may start after it; a sub exposed across the fault is
  dropped `not_steady` (040's rule). The stack's view says why while Track restarts or is off;
  a stacking run with the console's own stack reads `paused_by_tracker` meanwhile and, where
  today it would end `link_lost` or `mount_failed`, it pauses instead.
- **How the observer resumes after a pause (seat's call, the simple rule).** Turn Track on,
  from the page's Track switch or the MCP's `set_tracking` (after a power cycle, sync first, as
  today). The stack or run goes on by itself once Track tracks and settles. To give up instead,
  stop the stack or the run; turning Track off (the observer's own end) lets a plain stack go
  on untracked, as today.
- **Which endings pause a stack (seat's call).** Every end of Track under a stack but the
  observer's own (`stopped`). An imaging run still ends where today's mapping gives `Stopped`,
  `SunUp` or `TooLow` (`crates/finder/src/imaging/run/console.rs:220-224`), and pauses where it
  gives `LinkLost` or `MountFailed`.
- **N1 has two causes.** The first status read after the console starts has no node rows
  because the health poll starts at that read (item 12; the field night's first read had none,
  the next one had all of them); and there is no Mount row before a mount is described. US5
  fixes both. A rig whose setup says push-to only keeps no Mount row (071's "absent when the
  rig has no such part").
- **N13 and every connect (D5).** A board can be driving when the node connects to it: after a
  drop (N13), and after the node itself restarts while the mount stays powered (a crash, a
  kill, a service restart: the exit stop runs only on a clean exit, and the watchdog sends no
  stop before a board has ever connected, `crates/scope-node/src/mount/skywatcher/mount_link.rs:131-134`).
  US4 stops both axes on every connect, the first included; `:K` on a resting board does
  nothing.
- **Node-side heartbeat starvation** (finding 22). The scope node finds the finder camera's
  stars synchronously in its capture loop (`crates/scope-node/src/capture.rs:84`) on a runtime
  of two worker threads (`crates/scope-node/src/main.rs:43`), so a late heartbeat answer can be
  the node's own CPU, not the mount. US4's watchdog line is what tells the cases apart on the
  next field night: a watchdog line beside Track's `link_lost` means the node heard no
  heartbeat; Track's `link_lost` alone means the console heard no answer.

### Session 2026-12-08 (the owner's answer)

- Q: The five decisions, the five approvals and the Sol-only list? → A: The owner said "Yes
  flip 073": D1 to D5 as recommended, approvals 1 to 5, and the Sol-only list US1, US2 and US3.

## Owner decisions

Five decisions, each with the seat's recommendation first. The owner answered all five as
recommended on 2026-12-08 (Clarifications), and the trio is written to those answers. Everything else above is the
seat's reading or a clear case it decided.

1. **D1: Track rides out up to 3 s of mount trouble while tracking** (US1; FR-003). (a)
   **Yes: a refused or unanswered (1 s) call of Track's turn, while heartbeats answer, for up
   to 3 s; slews inside Track keep today's immediate stop.** (b) No ride-out: every failed call
   ends Track at once, named (US1) and restarted (US2). (c) A longer ride-out, 5 s.
   **Recommendation: (a).** On the rig it rides out a slow or failing serial line (`no answer
   within 1 s`); a dropped board it rides out only until it returns and Track ends
   `power-cycled` (Clarifications). During the ride-out the mount keeps the tracking rates it
   last accepted, as the board did on its own after the field night's drop; the node's 1 s
   watchdog still stops it whenever heartbeats stop.
2. **D2: after Track ends for a mount or link reason, it restarts by itself if the mount and
   the link answer within 10 s; otherwise the stack or run pauses and says why** (US2, US3;
   FR-008 to FR-011, FR-013 to FR-016). (a) **Yes, restart as defined above, after a live
   pointing newer than the end (a push meanwhile is followed, never pulled back); a stack or run
   that Track ends under pauses until Track tracks again; the observer resumes by turning Track
   on.** (b) No restart: Track ends for good, named; the stack or run pauses until Track is on
   again. (c) One window instead of two: Track reads `restarting` from the first failed call and
   waits up to 10 s, with no silent 3 s. **Recommendation: (a).** On the rig it restarts after
   `link_lost`, the field night's ending, and after `mount_error` with no new reset; never after a
   board's return (a reset, D4). A restart sends tracking rates only; `stopped`, `sun_up`,
   `too_low` and a power cycle never restart.
3. **D3: when the console first asks the scope node for its health** (US5; FR-023). (a) The
   first status read waits for the node's first answer, at most 2 s. (b) **The console asks from
   the link's first connect, at once and every 10 s after, whether or not anyone reads the
   status.** **Recommendation: (b).** It keeps 071's decision 4 (every 10 s, a reply standing
   30 s, the same work on the node per ask) and only moves its start, with no first-read
   bookkeeping; (a)'s 2 s equals the node's own bound on each host read
   (`crates/scope-node/src/health.rs:27`), so a slow host would still miss the first read. The
   cost of (b) is one health ask every 10 s while no page is open.
4. **D4: does a board's return with no power loss still count as a reset?** (024; review
   finding 2.) (a) **Keep counting every return, as today: Track ends `power-cycled` and a sync is
   needed after any drop.** (b) Count only when the board's counts read as a power cycle, so D2
   could restart after a USB drop. **Recommendation: (a) for this spec**: (b) needs a
   mount-neutral way to tell a power cycle from a dropped cable, which the spec does not have; it
   is a later candidate if field nights show board drops often.
5. **D5: the scope node stops both axes on every connect to the board, the first included**
   (US4; FR-018). (a) **Yes: `:K` on a resting board does nothing, and a board found driving
   after the node's own restart or a drop is stopped before anything else.** (b) Only after a
   reconnect that counts a reset (the first draft). **Recommendation: (a).** Test impact: none
   found; every landed test that counts stops starts its count at a mark taken after the first
   connect (plan.md § Shapes).

The Sol-only list (plan.md § Builders) is the owner's call too.

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. Five existing
tests are edited (approvals 1 to 5), each keeping its check's meaning or changing it only as
a decision says. No golden, recorded fixture, `scripts/ci/`, `.github/`, `deny.toml`,
`ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or `Cargo.lock` changes, no crate is added, no
proto changes, and no MCP tool changes its arguments or description: `get_session`,
`get_stack` and `get_imaging_run` carry the new keys and words as the routes do. Line cites
are at 360dd512.

1. **A lost link restarts Track** (US2, D2): `crates/finder/tests/motion/tracking/tracker.rs:393-423`
   (`watchdog_stops_after_one_second_of_silence_and_link_return_never_resumes`, 015 US7-S4).
   From: after the silence, `rig.stays_ended("link_lost")`, and again after the link returns.
   To: renamed `watchdog_stops_after_one_second_of_silence_and_track_restarts_when_the_link_returns`;
   the watchdog's receipt check (`(stop - last - 1.0).abs() <= 0.1`) and `rig.stationary()`
   kept; then `tracker.state()` reads `restarting` with `ended_reason` `link_lost`; after the
   link reconnects, the test hands the tracker its true error as a pointing each second (`let e
   = rig.truth_error(); rig.tracker.pointing(e[0], e[1])`, as `rig.follow` does at
   `crates/finder/tests/support/tracker.rs:269-272`) and reads every tick until the state is
   `tracking`, at most 12 s of virtual time after the silence began, and asserts the mount not
   stationary 3 s later. Why: D2 reverses 015's "does not resume when the link returns" within 10 s; the
   watchdog's 1 s stop, the half that is safety, stays as it is. US2-S9 keeps "never resumes"
   for heartbeats silent longer than 10 s.
2. **A short link loss leaves the run running** (US2, D2): `crates/finder/tests/motion/imaging_run.rs:362-368`
   (`link_loss_ends_the_run`). From: `set_unresponsive(true)` for good, then
   `rig.ended("link_lost")`. To: renamed `short_link_loss_leaves_the_run_running`;
   `set_unresponsive(true)` for 1.5 s of virtual time, then `false`; read `GET /api/imaging`
   every 100 ms for 60 s and assert no read with `run.state` `ended`, the same `run.id`
   throughout and `run.state` `stacking` at the last. Why: with D2, Track restarts after a short
   link loss instead of ending, and the run goes on. This rig's stack and focus steps are
   scripted (`crates/finder/tests/motion/imaging_run.rs:90-98`), so the run's
   `paused_by_tracker` is asserted where the console's own stack runs (US3-S5).
3. **A lost link no longer ends the run with the stack** (US3, D2): `crates/finder/tests/motion/imaging_run_stack.rs:265-286`
   (`lost_scope_link_finishes_the_run_with_the_stack_stopped`, 041 S6). From: wait for
   `run.state` `ended`, then `link_lost`, or `camera_failed` with the words `the scope node is
   not connected`, and `stack.state` `ended`. To: renamed `lost_scope_link_takes_no_sub_after_it`;
   read `GET /api/imaging` every 100 ms for 30 s after `set_unresponsive(true)`: either
   `run.state` `ended` with `camera_failed`, those words and `stack.state` `ended`, or
   `run.state` `paused_by_tracker` with a `stack.paused` key; and `stack.taken` at the last read
   at most one more than at the read 1 s after the silence began (the sub already exposing).
   Why: D2 pauses the run instead of ending it when Track ends `link_lost`; the imaging camera's
   failure may still come first. The check's meaning, "nothing goes on after a lost link",
   stays.
4. **The Mount row knows when a sync is due** (US5, N15): `crates/finder/tests/console/status_parts.rs:512-517`
   (`us6_s3_mount_connection_firmware_and_resets`). From: `MountFacts { connected:
   mount_connected, firmware: firmware.map(str::to_owned), resets }`. To: the same with
   `sync_needed: resets > 0`. Why: `MountFacts` gains `sync_needed` (FR-024); with a sync due
   whenever there is a reset, every row of the table keeps its expected words.
5. **The node-readings rig has a mount** (US5, N1): `crates/finder/tests/console/status_node.rs:67-69`
   and `crates/finder/tests/console/status_node.rs:157-159` (`rig`, `us5_s1_node_readings_reach_the_status_and_change_on_later_polls`).
   From: `live::sim()` with no mount, and an `until` on the power and finder camera rows. To:
   `rig` connects a simulated mount (`sim.connect_mount(SimMount::new(sim.clock().clone()))`)
   before building its node, and the `until` also waits for the row `mount` `up`. Every assertion
   is kept, the status `up` at :175 and `look` at :199 among them. Why: FR-022 makes a node with no
   mount described a down Mount row, which would turn the whole status `down`; a rig with its
   mount answering is the healthy setup in which the node's readings are the only variable.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The Rust scenarios run in `cargo nextest run`, the page's in its
  Vitest run. No scenario needs hardware or a network.
- **The simulated mount's faults** (US1's, FR-006): `SimMount::set_answering(false)` makes
  the simulated mount report itself not connected, so the scope node refuses every read and
  move with its own words `mount not connected`, while the mount keeps the motion it had;
  `set_answering(true)` ends that, and counts no reset. `SimMount::stall_for(d)` makes the
  simulated mount answer nothing until `d` from now: every read and move made meanwhile is
  carried out when that time comes; a stop never waits.
- **The Track rig** (US1, US2): `crate::support::faults::Rig` (US1's): the console and
  simulated scope node of `crates/finder/tests/support/goto.rs:113-184`, with the node's
  mount the `SimMount` itself, so its `set_answering` reaches the node, live pointings from
  the finder camera's frames, and the console's journal written to a test sink
  (`AppState::with_journal`); its eyepiece pointed at M42's catalogue place
  (`rig.sim.point_eyepiece_at`), synced (`rig.sync()`), Track on with `POST /api/track`
  `{"on":true}`, read until `track.state` is `tracking`, then 30 s of virtual time. Requests go
  through `crate::support::live::request`; reads are of `GET /api/session`; MCP tools are
  called on `crate::support::mcp::app(rig.state.clone(), "127.0.0.1")` as
  `crates/finder/tests/mcp/stack_count.rs:135-156` calls them. **The true place** is the
  simulator's eyepiece ray in J2000, read as `crates/finder/tests/motion/tracking/push.rs:36-41`
  reads it. **The journal** is the sink's text, one event a line. **The mount stationary** is
  `rig.stationary()` true. **Heartbeats silent** is `rig.controls.set_unresponsive(true)`
  (heartbeats and frames stop; mount calls still answer). The tests run in paused time.
- **The run rig** (US3): the rig of `crates/finder/tests/motion/imaging_run_stack.rs:24-105`,
  built in the test: the simulator's node with its imaging camera, frames every 500 ms, M42
  selected, a sync, tonight's focus record, and the console's own run parts, its stack and focus
  steps among them (`with_imaging_run()`); `rig.sim.mount().unwrap()` is its `SimMount`. **A
  stack with Track** means Track on (`POST /api/track` `{"on":true}`) read until `track.state`
  is `tracking` and 30 s more, then `POST /api/imaging/stack` `{}` and read until `stack.stacked`
  is at least 1. **A run stacking** means `POST /api/imaging/run` `{}` read until `run.state` is
  `stacking`. Reads are of `GET /api/imaging` and `GET /api/session`; MCP tools are called as
  in the Track rig.
- **The emulator rig** (US4): `MountLink<Emulator>` started as
  `crates/scope-node/tests/mount_reset.rs:30-43` starts it, read with its `poll` and
  `poll_seconds` (`crates/scope-node/tests/mount_reset.rs:45-56`); **the wire** is
  `handle.exchanges()`' commands.
- **The status rigs** (US5): **the bare-node rig** is `crate::support::goto::Rig::new(START,
  50.0, 120.0, false)` (a paired, connected scope node with no mount); **the mount rig** is
  the same with `true`, synced (`rig.sync()`); **the health rig** is a console paired to a
  scope node with a fake host attached, built as `crates/finder/tests/console/status_node.rs:67-113`
  builds it. Reads are of `GET /api/status`.
- **The page** (US6): `TrackControl`, `StackBlock` and `SteeringBlock` rendered with Vitest
  and Testing Library from session, stack and steering objects written in the test.
- **Oracles.** The simulator's true direction and M42's catalogue place; the node's own words
  `mount not connected`; the emulator's wire; the spec's literal words and bounds (1 s, 3 s,
  10 s); the stack's and run's own counts and `id`; the scope node's stderr. No expected
  value comes from the code under test.

### User Story 1 - Track rides out a short mount fault and names every ending (Priority: P1)

As the observer, I want Track to keep going through a mount call that fails or hangs for a
moment, and to say exactly why when it does end, on the page, through the MCP and in the
journal.

**Why this priority**: N20: one slow or failed mount exchange ended Track and nothing said
why; it is the root of every other story here.

**Independent Test**: `crates/finder/tests/motion/tracking/faults.rs`, new, under `cargo
nextest run` (`--test motion tracking::faults::`).

**Acceptance Scenarios**:

1. **Given** the Track rig, **When** a committed test makes the mount stop answering
   (`rig.mount.set_answering(false)`), waits 2 s of virtual time, makes it answer again,
   and reads the session every 100 ms for 60 s, **Then** it asserts at every read
   `track.state` `tracking`, `track.wanted` true and no `track.ended_reason` key, the
   journal with no line beginning `track ended:`, and at the last read the true place within
   60″ of M42's catalogue place.
2. **Given** the Track rig, **When** a committed test makes the mount stop answering and
   leaves it so, reads the session every 100 ms until `track.ended_reason` is present (at most
   10 s of virtual time), waits 2 s more and calls the MCP tool `get_session`, **Then** it
   asserts `track.ended_reason` `mount_error` and `track.ended_detail` `mount not connected`;
   the first read holding them at least 3.0 s and at most 5.5 s after the mount stopped
   answering; `track.state` other than `tracking` at that read; the journal holding exactly
   one line, `track ended: mount_error: mount not connected`; the mount stationary at the
   end; and `get_session`'s structured content holding the same `track.ended_reason` and
   `track.ended_detail`.
3. **Given** the Track rig, **When** a committed test makes the mount answer nothing for the
   next 2 s, every read and move made then carried out when they end
   (`rig.mount.stall_for(Duration::from_secs(2))`), and reads the session every 100 ms for
   30 s, **Then** it asserts at every read `track.state` `tracking` and no
   `track.ended_reason` key, and the journal with no line beginning `track ended:`.
4. **Given** the Track rig, **When** a committed test makes the mount answer nothing for the
   next 10 s (`rig.mount.stall_for(Duration::from_secs(10))`) and reads the session every
   100 ms until `track.ended_reason` is present (at most 15 s of virtual time), **Then** it
   asserts `track.ended_reason` `mount_error` and `track.ended_detail` `no answer within 1 s`;
   the first read holding them at least 3.0 s and at most 7.5 s after the stall began; and the
   journal holding exactly one line, `track ended: mount_error: no answer within 1 s`.
5. **Given** the Track rig, **When** a committed test makes heartbeats silent and leaves them
   so, and reads the session every 100 ms until `track.ended_reason` is present (at most 5 s
   of virtual time), **Then** it asserts `track.ended_reason` `link_lost` and no
   `track.ended_detail` key; the first read holding it at most 1.5 s after the heartbeats
   fell silent; and the journal holding exactly one line, `track ended: link_lost`.
6. **Given** the Track rig, **When** a committed test sends `POST /api/track` `{"on":false}`,
   then `{"on":true}` and reads until `track.state` is `tracking` (at most 300 s of virtual
   time), then sends `PUT /api/session` `{"min_alt_deg":80}` and reads until
   `track.ended_reason` is `too_low` (at most 5 s), **Then** it asserts the journal's lines
   exactly `track ended: stopped` then `track ended: too_low`, in that order.
7. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it
   asserts the text `track: {wanted, state, target, ended_reason?, ended_detail?, readout?, push?, here?}`,
   the text `mount_error` and the text `track ended: mount_error: <the node's words>`.

---

### User Story 2 - Track restarts by itself when the mount or the link comes back (Priority: P1)

As the observer, I want Track to start again by itself, where it was holding or where I
pushed it meanwhile, when the mount or the scope link answers again within 10 s, and to stay
off and say so when it does not.

**Why this priority**: D2; on the field night Track ended `link_lost` and the mount reading
was normal again at the next reading, so this alone would have kept Track on.

**Independent Test**: `crates/finder/tests/motion/tracking/restart.rs`, new, under `cargo
nextest run` (`--test motion tracking::restart::`).

**Acceptance Scenarios**:

1. **Given** the Track rig, **When** a committed test makes heartbeats silent for 2 s of
   virtual time, makes them answer again, reads the session every 100 ms until `track.state`
   is `tracking` again (at most 12 s after the silence began), then reads the true place every
   second for 60 s from 30 s after that, **Then** it asserts that a read between the silence
   and the restart held `track.state` `restarting`, `track.wanted` true and
   `track.ended_reason` `link_lost`; that the restart came at most 12 s after the silence
   began; that the read after it holds no `track.ended_reason` key; the journal's lines
   exactly `track ended: link_lost` then `track restarted after link_lost`; and the true place
   within 60″ of M42's catalogue place at every read of the last 60 s.
2. **Given** the Track rig, **When** a committed test makes the mount stop answering for 6 s
   of virtual time, makes it answer again, and reads the session every 100 ms until
   `track.state` is `tracking` again after a read of `restarting` (at most 15 s after the
   mount stopped answering), then reads the true place every second for 60 s from 30 s after
   that, **Then** it asserts the journal's lines exactly `track ended: mount_error: mount not
   connected` then `track restarted after mount_error`, `track.target.messier` `M42` after
   the restart, and the true place within 60″ of M42's catalogue place at every read of the
   last 60 s.
3. **Given** the Track rig, **When** a committed test makes the mount stop answering for 20 s
   of virtual time, reads the session every 100 ms meanwhile, makes it answer again, and reads
   every second for 15 s more, **Then** it asserts `track.state` `restarting` at every read
   from the first holding `track.ended_reason` `mount_error` until at most 12 s after it, and
   from then to the end `track.state` `off`, `track.wanted` false, `track.ended_reason`
   `mount_error` and `track.ended_detail` `mount not connected`; the journal's lines exactly
   `track ended: mount_error: mount not connected` then `track not restarted: mount_error
   lasted 10 s`; and the mount stationary at the end.
4. **Given** the Track rig, **When** a committed test pushes the mount 2°
   (`rig.mount.push_by(0.0, -2.0)`), reads until `track.push.state` is `following` (at most
   120 s of virtual time), makes heartbeats silent for 2 s, makes them answer again, reads
   until `track.state` is `tracking` again (at most 12 s), and reads the true place every
   second for 60 s from 30 s after that, **Then** it asserts `track.push.state` `following`
   after the restart, with the same `ra_deg` and `dec_deg` as before the silence, and the true
   place within 60″ of that followed place and more than 1.9° from M42's catalogue place at
   every read of the last 60 s.
5. **Given** the Track rig, **When** a committed test makes the mount stop answering, reads
   until `track.state` is `restarting`, calls `rig.mount.power_cycle_reported()`, makes the
   mount answer again, and reads the session every second for 15 s, **Then** it asserts from
   at most 3 s after the mount answers again to the end `track.state` `off` and
   `track.ended_reason` containing `power-cycled`, and the journal with a line beginning
   `track ended: ` and containing `power-cycled` and no line beginning `track restarted`.
6. **Given** the Track rig, **When** a committed test makes the mount stop answering, reads
   until `track.state` is `restarting`, pushes the mount 2° (`rig.mount.push_by(0.0, -2.0)`),
   waits 5 s of virtual time, makes the mount answer again, reads until `track.state` is
   `tracking` (at most 15 s), and reads the session and the true place every second for 60 s
   from 30 s after that, **Then** it asserts at every read `track.push.state` `following` with
   `ra_deg` and `dec_deg` more than 1.9° from M42's catalogue place, the true place within 60″ of
   that place and more than 1.9° from M42's catalogue place, and the journal's last line `track
   restarted after mount_error`.
7. **Given** the Track rig, **When** a committed test makes heartbeats silent for 2 s, reads
   until `track.state` is `restarting`, makes the mount answer nothing for the next 3 s
   (`rig.mount.stall_for(Duration::from_secs(3))`) and the heartbeats answer again, sends `POST
   /api/track` `{"on":false}` 1.5 s later, and reads the session every second for 15 s, **Then**
   it asserts the request answered `200`; at every read after it `track.state` `off`,
   `track.wanted` false and `track.ended_reason` `stopped`; the journal's last line `track
   ended: stopped`, with no line beginning `track restarted`; and the mount stationary at the
   end.
8. **Given** the Track rig, **When** a committed test makes the mount stop answering, reads
   until `track.state` is `restarting`, sends `PUT /api/session` `{"min_alt_deg":80}`, makes the
   mount answer again, and reads the session every second for 15 s, **Then** it asserts from at
   most 2 s after the request to the end `track.state` `off` and `track.ended_reason`
   `too_low`; the journal's last line `track ended: too_low`, with no line beginning `track
   restarted`; and the mount stationary at the end.
9. **Given** the Track rig, **When** a committed test makes heartbeats silent for 12 s of
   virtual time, reading the session every second meanwhile, makes them answer again, and
   reads every second for 15 s more, **Then** it asserts `track.state` `restarting` from the
   first read holding `track.ended_reason` `link_lost` until at most 12 s after it, and from then
   to the end `track.state` `off`, `track.wanted` false and `track.ended_reason` `link_lost`; the
   journal's lines exactly `track ended: link_lost` then `track not restarted: link_lost lasted
   10 s`; and the mount stationary at every read from 2 s after the silence began to the end.
10. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it
    asserts the text `restarting` in the `track` paragraph and the texts `track restarted after
    <reason>` and `track not restarted: <reason> lasted 10 s`.

---

### User Story 3 - A stack or a run pauses while Track is down and says why (Priority: P1)

As the observer, I want a stack or an imaging run to take no sub while Track is down for a
fault, to say why on the page and through the MCP, and to go on by itself once Track tracks
again.

**Why this priority**: N20: the stack ran on untracked and silent.

**Independent Test**: `crates/finder/tests/motion/track_pause.rs`, new, under `cargo
nextest run` (`--test motion track_pause::`).

**Acceptance Scenarios**:

1. **Given** the run rig with a stack with Track, **When** a committed test makes the mount
   stop answering for 6 s of virtual time, then makes it answer again, reading both views
   every 100 ms until `track.state` is `tracking` again after a read of `restarting` (at most
   15 s) and then until `stack.stacked` rises (at most 120 s), **Then** it asserts at a read
   with `track.state` `restarting` `stack.paused` equal to `{"reason":"mount_error","words":"Track is restarting after the mount stopped answering (mount not connected)."}`;
   `stack.taken` unchanged from 1 s after the first read of `restarting` to the first read of
   `tracking` after it; `stack.state` `stacking` at every read; and at the end no
   `stack.paused` key.
2. **Given** the run rig with a stack with Track, **When** a committed test makes the mount
   stop answering, reads until `track.state` is `off` (at most 20 s of virtual time), reads
   every second for 30 s more, then makes the mount answer again, sends `POST /api/track`
   `{"on":true}`, reads both views every 100 ms until `track.state` is `tracking` (at most 300
   s) and then until `stack.stacked` rises (at most 300 s), **Then** it asserts during the 30 s
   `stack.paused` equal to `{"reason":"mount_error","words":"Track ended: the mount stopped answering (mount not connected). Turn Track on to go on."}`,
   `stack.taken` unchanged and `stack.state` `stacking`; `stack.taken` unchanged from the Track
   on request to the first read of `track.state` `tracking`; and at the end no `stack.paused`
   key and the same `stack.id`.
3. **Given** the run rig with a stack with Track, **When** a committed test sends `POST
   /api/track` `{"on":false}` and reads `GET /api/imaging` every second for 30 s, **Then** it
   asserts no `stack.paused` key at any read and `stack.taken` at the last read greater than
   at the first.
4. **Given** the run rig with a run stacking, **When** a committed test makes the mount stop
   answering, reads until `track.state` is `off` (at most 20 s of virtual time), reads every
   second for 30 s more, then makes the mount answer again, sends `POST /api/track`
   `{"on":true}` and reads until `run.state` is `stacking` (at most 300 s), **Then** it
   asserts during the 30 s `run.state` `paused_by_tracker` and `run.message` equal to
   `Exposures paused: Track ended: the mount stopped answering (mount not connected). Turn Track on to go on. <n> stacked so far.`
   with `<n>` that read's `run.subs.stacked`; no read with `run.state` `ended`; and the same
   `run.id` throughout.
5. **Given** the run rig with a run stacking, **When** a committed test makes the mount stop
   answering for 6 s of virtual time, then makes it answer again, and reads both views every
   100 ms until `run.state` is `stacking` after a read of `track.state` `tracking` that follows
   one of `restarting` (at most 120 s), **Then** it asserts a read with `track.state`
   `restarting` whose `run.state` is `paused_by_tracker` and whose `run.message` ends `stacked
   so far. They resume by themselves.`; no read with `run.state` `ended`; and the same `run.id`
   throughout.
6. **Given** the run rig with a stack with Track, **When** a committed test makes the mount
   stop answering, reads until `track.state` is `off` (at most 20 s of virtual time) and calls
   the MCP tool `get_stack`, **Then** it asserts the result a success whose structured
   content's `paused` equals `{"reason":"mount_error","words":"Track ended: the mount stopped answering (mount not connected). Turn Track on to go on."}`.
7. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it
   asserts the stack view's text `paused`, the text `Turn Track on to go on.`, the
   `paused_by_tracker` row of the run's states holding `Track ended`, and the rows `link_lost`
   and `mount_failed` of the run's endings each holding `pauses`.

---

### User Story 4 - The scope node stops a mount on every connect, and journals its watchdog (Priority: P2)

As the observer, I want the scope node to stop both axes whenever it connects to the mount's
board, the first time and after a drop, and to write a journal line each time its watchdog
stops the mount.

**Why this priority**: N13: after the drop the mount kept driving with Track off. N20: the
watchdog's stops left no trace.

**Independent Test**: `crates/scope-node/tests/mount_faults.rs`, new, under `cargo nextest
run` (`--test mount_faults`).

**Acceptance Scenarios**:

1. **Given** the emulator rig with axis 1 moving at 0.1°/s (`link.rate(Axis::Azimuth, 0.1)`),
   **When** a committed test makes axis 1's counts jump (`handle.set_position(1, 500_000)`),
   polls for 1 s of virtual time, then polls for 3 s more and reads axis 1, **Then** it
   asserts `link.resets()` 1, `link.connected()` true, the wire after the jump holding one
   `:F3\r` and, after its `:W2050000\r`, `:K1\r` then `:K2\r` before any other command, and
   axis 1 not moving.
2. **Given** the emulator rig just started, **When** a committed test polls once, **Then** it
   asserts `link.resets()` 0 and, on the wire after the first `:W2050000\r`, `:K1\r` then
   `:K2\r` before any other command.
3. **Given** the emulator rig with axis 1 moving at 0.1°/s, **When** a committed test makes
   the board refuse the next `:K1` and the next `:L1` once each
   (`handle.inject_refusal(b'K', 1, 0, 1)`, `handle.inject_refusal(b'L', 1, 0, 1)`), makes
   axis 1's counts jump (`handle.set_position(1, 500_000)`) and polls for 5 s of virtual
   time, **Then** it asserts the wire after the jump holding two `:F3\r`, `:K1\r` after the
   last `:W2050000\r`, `link.connected()` true, `link.resets()` 1 and axis 1 not moving.
4. **Given** the shipped `scope-node` binary started as
   `crates/scope-node/tests/mount_link.rs:159-199` starts it (a mount device that does not
   exist, so no board ever connects), **When** a committed test reads its stderr until a line
   beginning `mount watchdog:` appears or 10 s pass, then 2 s more, and stops it, **Then** it
   asserts its stderr holding exactly one line beginning `mount watchdog:`, and that line
   `mount watchdog: no heartbeat for 1 s, the stop was not confirmed`.
5. **Given** `crates/scope-node/README.md`, **When** a committed test reads it, **Then** it
   asserts the texts `mount watchdog: no heartbeat for 1 s, both axes stopped`, `mount
   watchdog: no heartbeat for 1 s, the stop was not confirmed` and `stops both axes on every
   connect`.

---

### User Story 5 - The status shows a missing mount and the node's rows at once (Priority: P2)

As the observer, I want the status to show the scope node's rows and a down Mount row from
its first read when the mount does not answer, and to stop asking for a sync once one is in.

**Why this priority**: N1 hid a dead mount; N15 asked for a sync already done.

**Independent Test**: `crates/finder/tests/console/status_faults.rs`, new, under `cargo
nextest run` (`--test console status_faults::`).

**Acceptance Scenarios**:

1. **Given** the bare-node rig, **When** a committed test reads the status, **Then** it
   asserts the group `Mount` holding exactly one row, `{"key":"mount","name":"Mount","state":"down","words":"No mount answers: 12 V before USB, or choose push-to only","short":"not answering"}`,
   and the summary's down count at least 1.
2. **Given** the bare-node rig, **When** a committed test sends `POST
   /api/setup/steps/equipment` `{"action":"push_to_only"}` and reads the status, **Then** it
   asserts no group `Mount` and no row `mount`.
3. **Given** the health rig, **When** a committed test waits 2 s of virtual time with no
   status read and then reads the status once, **Then** it asserts that first read holding a
   row `power` and the scope node's row words beginning `Up `.
4. **Given** the mount rig, **When** a committed test calls `rig.mount.power_cycle_reported()`,
   reads the status every 100 ms until the Mount row is `look` (at most 10 s of virtual
   time), then reads until `rig.state.session().sync_needed()` is false (at most 60 s) and
   reads the status once more, **Then** it asserts the first Mount row `look` `Connected ·
   reset once since the scope node started: sync again` and the last `up` `Connected · reset
   once since the scope node started`, with no `short` key.

---

### User Story 6 - The page says why Track and the stack stopped (Priority: P2)

As the observer at the page, I want Track's block to say why Track ended or is restarting,
even while the mount does not answer, and the Stack and Steering blocks to say why exposures
are paused.

**Why this priority**: N20: nothing on the page told the observer.

**Independent Test**: `crates/finder/web/src/components/TrackFaults.test.tsx`, new, in the
page's Vitest run.

**Acceptance Scenarios**:

1. **Given** a session with the mount connected and `track` `{"wanted":false,"state":"off","ended_reason":"mount_error","ended_detail":"mount not connected"}` (its target M42),
   **When** a committed Vitest test renders `TrackControl`, **Then** it asserts a status
   with the text `Tracking ended: the mount stopped answering (mount not connected).`
2. **Given** sessions with `mount.connected` false: one with US6-S1's `track`, one with `track` `{"wanted":true,"state":"restarting","ended_reason":"mount_error","ended_detail":"mount not connected"}`, and one with `track` `{"wanted":true,"state":"tracking"}` (each target M42),
   **When** a committed Vitest test renders `TrackControl` with each, **Then** it asserts the
   first a status `Tracking ended: the mount stopped answering (mount not connected).`, the
   second a status `Track restarting after the mount stopped answering (mount not connected)`,
   neither an element with role `switch`, and the third no region `Track`.
3. **Given** a session with the mount connected and `track` `{"wanted":true,"state":"restarting","ended_reason":"link_lost"}` (its target M42),
   **When** a committed Vitest test renders `TrackControl`, **Then** it asserts a status
   with the text `Track restarting after the scope link was lost` and the switch `Track`
   with `aria-checked` true.
4. **Given** a stack view stacking with `paused` `{"reason":"mount_error","words":"Track ended: the mount stopped answering (mount not connected). Turn Track on to go on."}`,
   **When** a committed Vitest test renders `StackBlock` with it, **Then** it asserts a
   status with exactly those words.
5. **Given** steering views waiting with `pause` `mount_trouble`, `restarting` and
   `waiting_for_track` in turn, **When** a committed Vitest test renders `SteeringBlock` with
   each, **Then** it asserts the statuses `Exposures paused for a moment: the mount is not
   answering`, `Exposures paused: Track is restarting` and `Exposures paused: waiting for Track
   to track again`, in that order.

---

### Edge Cases

- **A fault during GoTo or the second sync**: not Track's; unchanged (015, 024, 067). An armed
  Track that a GoTo's watchdog halt ends keeps its reason `halted by the scope node's
  watchdog`.
- **A fault during a Nudge's or Centre's step or a keyhole pass**: Track ends at once with
  `mount_error` or `link_lost`, as a slew does (FR-003); it may restart (FR-008) at the place
  it held; the end clears the step, so it is not made again.
- **A Nudge or Centre pressed while the mount does not answer**: refused as today (the
  session reads no mount first); its own read's words are not changed.
- **A dropped board on the rig**: its return counts a reset (D4), so Track ends `the mount was
  power-cycled` for good and asks for a sync (024 FR-014); the node stops both axes on that
  connect (FR-018).
- **A push while Track is down**: followed at the restart, never pulled back (FR-008).
- **The Sun rising or the target sinking while restarting**: Track ends for good, `sun_up` or
  `too_low` (FR-010).
- **Track off by the observer under a stack**: the stack goes on untracked, as today (FR-015).
- **A long link loss under a stack or run**: the imaging camera's own failure may end the stack
  first (031's detection); unchanged by this spec.
- **A setup that says push-to only**: no Mount row, as today (FR-022).

## Requirements *(mandatory)*

### Functional Requirements

**Track rides out a short mount fault and names every ending** (US1; D1):

- **FR-001**: Each mount call Track's run makes SHALL wait at most 1 s for its answer
  (`CALL_LIMIT`); an answer not in by then SHALL count as a failed call whose words are
  `no answer within 1 s` (US1-S3, US1-S4).
- **FR-002**: A failed mount call of Track's SHALL be `link_lost` when, at that moment, the
  scope link reads not connected or its last answered heartbeat is 1 s old or more, or when
  the scope node answers `heartbeat required after link loss` or `mount command discarded by
  Stop`; these end Track at once. Any other failed call SHALL be `mount_error`, with
  `ended_detail` the scope node's own words (the refusal's message) or FR-001's. This replaces
  `link_lost` for every failed call (`crates/finder/src/tracking.rs:435` aside, a request's
  refusal) and adds `mount_error` to 015's ending reasons (015 FR-007, Key Entities "why
  tracking last ended") (US1-S2, US1-S4, US1-S5).
- **FR-003**: *(D1)* While Track is `tracking`, a `mount_error` at a call of its turn (the
  once-a-second read, the axes' residual reads while a backlash measurement runs, and the rate
  sends) SHALL NOT end it for up to 3 s (`RIDE_OUT`) from the first failed call: Track stays
  `tracking` and wanted, sends nothing more that turn and tries again at its next turn; a turn
  whose calls all answer ends the trouble, with no ending and no journal line. At its first
  turn 3 s or more after the first failed call, Track SHALL end `mount_error` with the last
  failure's words. Every other failed call (take-up, steering pulse, keyhole pass, a Nudge's or
  Centre's step) SHALL end Track at once, and heartbeat silence SHALL end it `link_lost` at 1 s
  as today; the scope node's watchdog is unchanged (015 FR-007, 015 US7-S4's 1.0 ± 0.1 s)
  (US1-S1, US1-S2, US1-S3, US1-S4, US1-S5).
- **FR-004**: Every end of Track, from `tracking`, `keyhole_wait` or US2's `restarting`, SHALL
  write one line to the console's journal: `track ended: <reason>`, or for `mount_error`
  `track ended: mount_error: <ended_detail>`; a Track already off writes none.
  `AppState::with_journal` SHALL send the journal to a writer of the caller's (stderr by
  default, the system journal under the service manager) (US1-S2, US1-S4, US1-S5, US1-S6).
- **FR-005**: The session's `track` SHALL carry `ended_detail` while Track's last ending is
  `mount_error` (absent otherwise), in every session read, the route's and the MCP tool
  `get_session`'s (US1-S2).
- **FR-006**: The simulated mount SHALL take two fault settings, off by default:
  `set_answering(false)`, under which it reports itself not connected (so the scope node
  refuses its reads and moves with `mount not connected`) while keeping its motion, counting no
  reset when it ends; and `stall_for(d)`, under which it answers nothing until `d` from the
  call, carrying out each read and move made meanwhile when that time comes (a stop never
  waits). Mount-neutral: they belong to the simulator, as 015 FR-003's rate error does
  (US1-S1, US1-S2, US1-S3, US1-S4).
- **FR-007**: `crates/finder/README.md`'s `track` paragraph SHALL list `ended_detail?`, the
  reason `mount_error` with the node's words, and the journal line's form (US1-S7).

**Track restarts by itself** (US2; D2):

- **FR-008**: *(D2)* When Track ends `mount_error` or `link_lost`, it SHALL read `restarting`
  (wanted, its `ended_reason` and `ended_detail` kept) and try each second, for at most 10 s
  from that moment (`RESTART_WITHIN`), whether the scope link is connected with a heartbeat
  under 1 s old, the finder camera has given a live pointing newer than the end, and a read of
  both axes answers with the reset count Track started with. At the first try that passes, it
  SHALL start again at the place it held when it ended (its target, or the place a followed
  push, a Nudge or a Centre moved it to), except that when the latest such pointing is more than
  the push threshold (5′) from that place, it SHALL hold the pointing's place as a followed push
  (the session's `track.push` `following` there, 038) and start there; with its rates from the
  pointing model as at any start and its tracking offset cleared, settle as at a start, read
  `tracking` with no `ended_reason`, and journal `track restarted after <reason>`. This changes
  015 FR-007 and its Edge "A lost link ends tracking for good" (US2-S1, US2-S2, US2-S4,
  US2-S6).
- **FR-009**: If 10 s pass with no restart, Track SHALL read `off`, not wanted, with the
  ending's `ended_reason` and `ended_detail`, journal `track not restarted: <reason> lasted
  10 s`, and stay off when the mount or link answers later (US2-S3, US2-S9).
- **FR-010**: Track SHALL restart only after `mount_error` or `link_lost` (FR-008). While
  restarting it SHALL end for good: `stopped` on Track off (the route, Stop or the MCP), also
  when that request lands while the restart reads the axes; `the mount was power-cycled` on a
  new reset count (024 FR-015); and `too_low` or `sun_up` as the minimum altitude and the Sun
  guard end tracking (015 FR-007); each journalled by FR-004 (US2-S5, US2-S7, US2-S8).
- **FR-011**: While `restarting`, the session's `track.wanted` SHALL read true and Track SHALL
  read not steady, so a stack takes no sub (036's wait, US3-S1) and a stacking run stays the same
  run and stacks again once Track tracks (US2-S1; owner approval 2's test; US3-S5).
- **FR-012**: `crates/finder/README.md` SHALL describe `restarting` in the `track` paragraph
  and the two journal lines (US2-S10).

**A stack or a run pauses while Track is down** (US3; D2):

- **FR-013**: *(D2)* A stack whose last sub went with Track SHALL take no sub until Track reads
  `tracking` and steady again, unless the observer turned Track off (`stopped`); this holds
  through Track's ride-out, its restart, an end for good and a GoTo that Track on starts
  afterwards. A sub exposed across Track's fault is dropped `not_steady` (040). This changes
  035's stack, which went on untracked (US3-S1, US3-S2).
- **FR-014**: While it so waits and Track reads `restarting` or `off`, the stack's view (`GET
  /api/imaging`'s `stack` and the MCP tool `get_stack`) SHALL hold `paused`:
  `{"reason":<Track's ended_reason>,"words":<words>}`; the key is absent at any other time. The
  words are `Track is restarting after <why>.` while Track restarts, and `Track ended: <why>.`
  followed by a space and `<advice>` when there is one after it ended. `<why>` is `the scope
  link was lost` for `link_lost` and `halted by a lost link`, `the mount stopped answering
  (<ended_detail>)` for `mount_error`, `the Sun is up` for `sun_up` and `halted by the Sun
  guard`, `the target is too low` for `too_low`, and the reason itself otherwise. `<advice>` is
  `Sync again, then turn Track on to go on.` for a reason containing `power-cycled`, none for
  the Sun and the minimum altitude, and `Turn Track on to go on.` otherwise (US3-S1, US3-S2,
  US3-S6).
- **FR-015**: Track turned off by the observer (`stopped`) SHALL change nothing for a stack:
  it goes on untracked with no `paused` key, as today (US3-S3).
- **FR-016**: *(D2)* While an imaging run is stacking, a Track ending that today's mapping
  turns into `LinkLost` or `MountFailed` (`crates/finder/src/imaging/run/console.rs:214-227`)
  SHALL NOT end the run: it SHALL read `paused_by_tracker` with the message `Exposures paused:
  Track ended: <why>. <advice> <n> stacked so far.` (FR-014's `<why>` and `<advice>`, `<n>` its
  stacked count) and go on stacking, the same run, once Track tracks its target again. This
  changes 041 FR-032's "a lost link ... ends the run `link_lost`" (US3-S4, US3-S5).
- **FR-017**: `crates/finder/README.md` SHALL describe the stack's `paused`, the observer's
  way on (`Turn Track on to go on.`), the `paused_by_tracker` row's new message, and, in the
  `link_lost` and `mount_failed` rows of the run's endings, that a stacking run pauses instead
  (US3-S7).

**The scope node stops the mount on every connect** (US4; N13, N20, D5):

- **FR-018**: *(D5)* On every connect to the board, the first after start included, the mount
  link SHALL stop both axes, as `StopAll` does (`:K` on both axes, then `:L` on any that did
  not acknowledge, 024 FR-018's order), before it offers the board to any other call. This
  extends 024 FR-007 (US4-S1, US4-S2).
- **FR-019**: A stop on connect that is not acknowledged SHALL fail that connect, which is
  tried again as any failed connect is; the reset it follows is counted once, by the connect
  that succeeds (US4-S3).
- **FR-020**: Each time the watchdog stops the mount, the scope node SHALL log `mount watchdog:
  no heartbeat for 1 s, both axes stopped` when the stop was confirmed and `mount watchdog: no
  heartbeat for 1 s, the stop was not confirmed` when it was not (no board having connected
  among the causes) (US4-S4).
- **FR-021**: `crates/scope-node/README.md` SHALL name both lines and say that the node stops
  both axes on every connect (US4-S5).

**The status shows a missing mount and the node's rows at once** (US5; N1, N15):

- **FR-022**: While the scope node is connected, no mount has been described since the
  console started, and the setup's equipment is not push-to only, the status SHALL hold the
  Mount row `down`, words `No mount answers: 12 V before USB, or choose push-to only`, short
  `not answering`, alone in the group `Mount`; with push-to only it is absent, as today. This
  changes 071 FR-015's "absent before a mount is described" (US5-S1, US5-S2).
- **FR-023**: *(D3)* The console SHALL ask the scope node for its health from the link's first
  connect, at once and every 10 s after, whether or not the status is read; a reply stands 30
  s, as today. This changes 071 FR-009's start, "from the first read of the status"
  (US5-S3).
- **FR-024**: The Mount row SHALL add `: sync again` and read `look` only while the console
  still needs a sync after a reset (024 FR-014's rule, `Session::sync_needed`); with resets
  and no sync due it SHALL read `up` with `· reset once since the scope node started` or `·
  reset <n> times since the scope node started`. This changes 071 FR-015's words (US5-S4).

**The page says why** (US6):

- **FR-025**: Track's block SHALL read `Tracking ended: <why>.` after an ending (FR-014's
  `<why>`, with today's words for `stopped`) and `Track restarting after <why>` while Track
  restarts, with the switch on (US6-S1, US6-S3).
- **FR-026**: While the mount does not answer, Track's block SHALL show its ended or restarting
  line with no switch (015 FR-017's switch stays hidden then), and nothing at all when it has no
  such line, as today (US6-S2).
- **FR-027**: The Stack block SHALL show the stack's `paused.words` as a status while present
  (US6-S4).
- **FR-028**: The Steering block SHALL give the tracker's new pause words their own lines:
  `mount_trouble` `Exposures paused for a moment: the mount is not answering`, `restarting`
  `Exposures paused: Track is restarting`, and `waiting_for_track` (a stack waiting for Track
  under FR-013 with no tracker to read) `Exposures paused: waiting for Track to track again`
  (US6-S5).

### Key Entities

- **Track's ending**: `ended_reason` (`stopped`, `link_lost`, `mount_error`, `sun_up`,
  `too_low`, `the mount was power-cycled`, a slew's or GoTo's words) and, for `mount_error`,
  `ended_detail`, the scope node's words; one journal line each.
- **Track's restart**: the state `restarting`, at most 10 s after a `link_lost` or
  `mount_error` ending, ending in `tracking` at the place held (or at a push made meanwhile) or
  `off` for good.
- **A stack's pause**: `stack.paused` `{reason, words}` while Track is restarting or off under
  it.
- **The console's journal**: one line an event, on stderr unless a test gives a writer.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A mount that refuses calls for up to 3 s, or answers nothing for 2 s, leaves
  Track tracking and M42 within 60″ (US1-S1, US1-S3).
- **SC-002**: Every end of Track names `mount_error` with the node's words or `link_lost`,
  and writes one journal line (US1).
- **SC-003**: A link or mount back within 10 s restarts Track at the place it held or at a push
  made meanwhile; one gone longer leaves Track off and says so; Track off, a power cycle and the
  minimum altitude end a restart for good (US2).
- **SC-004**: No sub is taken while Track is down under a stack or run, nor during the GoTo that
  turning Track on may start, and the stack's view, the run's message, the MCP and the page say
  why (US3, US6).
- **SC-005**: Every connect to the board stops both axes before anything else; each watchdog
  stop leaves a journal line (US4).
- **SC-006**: The status's first read after the node has answered shows its rows, a mount that
  never answered is a down row, and "sync again" leaves once a sync is in (US5).
- **SC-007**: Each story's whole diff stays under 65,536 B (plan.md § Plan traps 1).

## Assumptions

- The tracking spec (triage § B: aim fix, dead band, rate trim) is drafted after this one and
  re-anchors on it; this spec changes Track's fault paths and endings, not its control.
- The field night's cause stays unproven (Clarifications); the stories make both possible
  paths survivable and distinguishable rather than guessing between them.
- A board's return keeps counting as a reset, as 024 has it (D4).
- No crate is added: the journal is one writer, as the MCP call log is
  (`crates/finder/src/api.rs:537-557`), and tokio's own timers bound the calls.
- No MCP tool changes its arguments or description; the views they return gain keys.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007]
  concurrent_with: [US5]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/tracking.rs, crates/finder/src/session.rs, crates/finder/tests/support/faults.rs::Rig, crates/simulator/src/mount.rs::SimMount]}
  implements: [FR-008, FR-009, FR-010, FR-011, FR-012]
US3:
  depends_on: []
  depends_on_merged: [US1, US2]
  consumes: {US1: [crates/simulator/src/mount.rs::SimMount, crates/finder/src/session.rs::TrackView], US2: [crates/finder/src/tracking.rs, crates/finder/src/session.rs]}
  implements: [FR-013, FR-014, FR-015, FR-016, FR-017]
US4:
  depends_on: []
  consumes: {}
  implements: [FR-018, FR-019, FR-020, FR-021]
  persona: ergo-implementer
US5:
  depends_on: []
  consumes: {}
  implements: [FR-022, FR-023, FR-024]
  concurrent_with: [US1]
US6:
  depends_on: []
  consumes: {}
  implements: [FR-025, FR-026, FR-027, FR-028]
  persona: ergo-implementer
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`, and each edge is a
merge edge naming what the later story uses. Six stories, width 4 (US1, US4, US5 and US6 at
the start), longest chain 3 (US1 → US2 → US3), fan-out 2 at most (US1). The edges:

- **US2** builds its restart into US1's endings in `tracking.rs` and its push hold into the
  session's live intake after US1's `session.rs`, and its tests use US1's Track rig
  (`crates/finder/tests/support/faults.rs`) and the simulated mount's faults.
- **US3** reads US2's `restarting` (FR-011, FR-014's restarting words), US1's
  `track.ended_detail` for its words, writes `session.rs` after both, and uses the simulated
  mount's faults.
- **US4** (the scope node), **US5** (the status) and **US6** (the page) use no code of
  another story: US6 reads the session's, stack's and steering's keys as data, written in its
  test.

One pair that may build side by side writes one file: US1 and US5 both write
`crates/finder/src/api.rs` (US1 `AppState::with_journal` and the module paragraph's `track`
line; US5 the health poll's start in `with_link` and its two siblings), so they declare
`concurrent_with` both ways and plan.md § Refinement Record gives US5's write `disposition:
concurrent`: the hunks are over 200 lines apart and neither adds an import. Every other file
of a story beside another is its own: US1, US2 and US3 share `tracking.rs`, `session.rs`,
`crates/finder/README.md` and `crates/finder/tests/motion/tracking/mod.rs` and follow one
another by their edges; US4 writes only scope-node files, US5 `status.rs`, `api.rs` and
console tests, US6 only page files. No story writes `crates/finder/web/dist` (#525). Every
story is under 85 % of the 64 KiB line (plan.md § Plan traps 1), the largest US1.

Builders: US4 and US6 carry `persona: ergo-implementer` and build on Ergo; US1, US2, US3 and
US5 build on Sol. The Sol-only list (US1, US2, US3) is the owner's call (plan.md § Builders);
US5 is either, placed on Sol so that no wave readies more than two Ergo stories (US4 and US6
at the start). Ready stories start in this file's order of user stories, so US1, the
critical chain's head, takes the Sol lease first and US5 builds after it.
