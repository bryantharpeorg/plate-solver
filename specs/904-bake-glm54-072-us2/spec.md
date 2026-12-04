---
state: ready
depends_on_landed: ["015-tracking", "016-mcp", "035-live-stack", "037-imaging-run", "038-track-follows-a-push", "039-mount-replies-in-step", "055-nudge-arrows-follow-the-frame", "057-imaging-solve-centres-the-target", "059-stack-stops-at-a-count", "060-goto-and-track-follow-a-planet", "062-console-keeps-a-setup-checklist", "066-one-focus-button-follows-a-star", "067-goto-lands-where-it-measures"]
---
# Drafted 2026-12-04 by the plate-solver operator seat's spec agent at the owner's ask, carved
# from 070 (the Image page, drafted, reviewed once, not flipped) so that its two server
# stories can be probed and built now, beside 063, while 070 waits for 069: 070's US7 (the
# saved stack's FITS route, the owner's decision 2 (a)) is this spec's US1 and 070's US13
# (Track holds where the finder camera points, the owner's decision 3 (b)) is its US2, with
# their FRs (renumbered), scenarios, owner approvals, Rust tests, README rows, traps and
# Clarifications. It folds 070's cynical review round 1 as the seat decided it (one
# five-second constant; the place Track holds; a here run's re-check; a here during an imaging
# run; the whole place target; the shared README; the FITS read whole). Every `path:line` here
# was read at `main` 65ab1e74 (063 building, 11 of its 26 stories landed; none of its unlanded
# stories writes a file this spec writes). Folded the same day with its probe (probe/072 built
# the here story whole from this text, then probe/072b built it split, both from 65ab1e74): as
# one story it measured 100.5 % of the size line, and 92.5 % with its GoTo case moved out, so
# it is cut in two along the split probe/072b built and measured: US2, Track holds where the
# finder camera points (76.4 %), then US3, the session shows the place Track holds (60.7 %),
# then US1, read only. The probe's defects 072-P-1 to P-9 are folded (plan.md § Prerequisites).
# Then, at the seat's ask, one scenario swapped: a slim GoTo refusal (US2-S4) joins US2 and
# P-4's clause leaves US2-S2 for US3 (US3-S6): about 78 % and 65 %, estimated from the
# measured split. Amended the same day with the owner's answers on 072 (cites unchanged at
# `main` 0499a620, whose 063 US4 wrote only page files): `track.here` carries the solve's
# own text (`ra_text`, `dec_text`, US3), the MCP's `set_tracking` takes `here` (US2, FR-010),
# and stories are sized against the judge's 64 KiB diff.

# Feature Specification: The Console Tracks Here and Serves the Stack

**Feature Branch**: `072-console-tracks-here-and-serves-the-stack`

**Created**: 2026-12-04

**Status**: Draft

**Input**: The owner, 2026-12-04, answering 070's owner decisions: decision 2 (a), saving the
stack to this device through a new `GET /api/imaging/stack/stack.fits`; decision 3 (b),
asked twice with the same answer, Track with no target holding where the finder camera's last
live solve points (`POST /api/track` `{"on":true,"here":true}`, additive: without `here`
nothing changes). 070 lands after 069; these stories write only Rust, the README and Rust
tests, which no unlanded 063 story writes, so they run first and 070's page stories use what
landed.

## Clarifications

### Session 2026-12-04 (the carve from 070)

- **What 072 is.** The console's half of two of 070's answers: US1, `GET
  /api/imaging/stack/stack.fits`, the latest ended stack's saved FITS file (070's US7); US2 and
  US3, 070's US13 in two: US2, `POST /api/track` `{"on":true,"here":true}`, and US3, the
  session's `track.here`. 072 writes no page file. 070's page stories use them by name: its
  `Save stack (FITS)` links to US1's route (070 FR-017) and its `Track here` sends US2's
  request and reads US3's `track.here` (070 FR-028, FR-029).
- **Saving to this device is new** (i-done): no route serves a stack's saved files
  (`crates/finder/src/imaging/routes.rs:29-48`); the stack's picture is served
  (`GET /api/imaging/stack/preview.jpg`, a colour JPEG at most 1920 wide,
  `crates/finder/README.md:478`). The stack's view names its files under the imaging folder
  (`crates/finder/src/imaging/stack/service.rs:739`, `runs/<id>/stack.fits`;
  `crates/finder/src/imaging/mod.rs:531-534`, the folder). Decision 2.
- **i-here and the console today.** Track needs a selected target ("no target is selected",
  `crates/finder/src/session.rs:1059`), so the board's "No target · Track holds this spot"
  needs a server change (decision 3 (b), answered: US2).
- **One general rule for decision 3 (b): a here hold is a Track run whose target is a
  place.** `POST /api/track` `{"on":true,"here":true}` gives Track, as its target, the J2000
  place of the finder camera's latest live solve (FR-003). Everything else Track does already
  works on a target's place, so it is today's with no list of side effects: the tracker holds
  the place, 038's push check follows a push from it, the readout reads it, and Track off,
  Stop, a GoTo with Track on, a run's start and Track's own endings end it, while selecting a
  target leaves it on (FR-005, FR-008). US2 changes only where Track's place comes from
  (FR-003, FR-004); US3 adds `track.here` to the session (FR-007); 070's US14 adds Image's
  `Track here` and its header.
- **The design points**, each the simplest rule the code allows. (1) The place is the
  session's latest pointing while it is a live one at most five console seconds old (the
  guidance's staleness rule, `crates/finder/src/pushto.rs:200`, one constant from US2 on);
  else a 409 that says which. (2) `here` holds where the finder camera points whether or not a
  target is selected: `here` means here; without it the request is today's. (3) A push is
  followed by 038's mechanism unchanged (`crates/finder/src/session.rs:1275-1435` reads the
  tracker's place, whatever it is); 072 adds no push rule, so the owner's rule of 2026-11-28
  (every push followed, back only when asked) holds for a here hold wherever it holds for a
  target. (4) Track off, Stop, a GoTo with Track on (067 decision 4 (b)), a run's start and
  Track's own endings end it as today; selecting a target leaves it on (038 decision 10); a
  second `here` holds where the finder camera points then (with no push held it changes
  nothing, today's no-op). (5) The session's `track` keeps `target` (the place, `id` `here`,
  US2) and gains `here` with the place held and its constellation (US3), additive: a run asked without
  `here` reads as today, so no fixture or golden changes. (6) The MCP's `set_tracking` takes
  `here` too (the owner, 2026-12-04, below): the same function, refusals and words as the
  route, behind the tool's own door checks (FR-010); MCP session reads carry `track.here` as
  every read does. (7) The page's control and header are 070's (its US14). (8) A hold by J2000 RA and
  Dec: the tracker turns it into axis rates as it turns a target's; no alt-az or equatorial
  code. (9) None of the five tracking briefs comes in.

### Session 2026-12-04 (070's cynical review round 1, as the seat decided it)

- **One five-second rule.** The guidance's stale rule (`crates/finder/src/pushto.rs:200`),
  the live frame's freshness (`crates/finder/src/session.rs:1903-1911`, "the same
  five-second age rule as push-to") and `here` read one constant, `LIVE_MAX_AGE_S` in
  `crates/finder/src/pushto.rs`, so US2 writes `pushto.rs` (060 US2 last wrote it). The
  status's `LIVE_FRESH_S` (`crates/finder/src/status.rs:23`) is another rule (the exposure
  plus five seconds) and stays as it is.
- **The place Track holds.** `track.here` is the tracker's own held place while the tracker
  is on (`crates/finder/src/tracking.rs:473-480`), which a followed push, a Nudge (055) and a
  Centre (057) all move, else the place pressed: one rule in place of the push alone.
- **A here run's re-check.** The start's re-check before the tracker begins
  (`begin_tracking`, `crates/finder/src/session.rs:1202-1235`) checks today's guards and the
  pointable check on the run's own place, never the pointing's age, so the wait for the old
  tracker to stop (`crates/finder/src/session.rs:1104-1132`) cannot turn an accepted here into
  a lost hold.
- **A here during an imaging run** is refused with the run's own words, `an imaging run is
  already running` (`crates/finder/src/imaging/run.rs:753`), while the run is active (the
  stack's rule, `crates/finder/src/imaging/stack/service.rs:384-388`); it would otherwise end
  the run as its target changed (`crates/finder/src/imaging/run/console.rs:179-187`).
- **The place's `family` stays `star`.** `Family` has no generic variant
  (`crates/finder/src/catalog.rs:22-39`) and a new one would reach the page's types for no
  reader; the README row says so, and US2-S1 asserts the whole place.
- **The FITS is read whole** (`tokio::fs::read`): streaming candidates were turned down
  (plan.md § The console's saved stack).

### Session 2026-12-04 (the probe's measured split)

- **Two stories, as built.** The probe built the here story whole from this text: 29,267 B,
  100.5 % of the size line (plan.md § Plan traps 1). The move-out drafted for that case (its
  GoTo case to a later story) measured 92.5 %, still over 81 %, and between the two merges a
  here during a GoTo answered `200` and started Track under the slew (072-P-1, P-2). The split
  the probe then built and measured (probe/072b) is this spec's: US2 holds the place (the
  request, the place target, all four refusals, the shared constant and the re-check; 22,245 B,
  76.4 %), and US3 shows it (`track.here` and the README's `track` paragraph; 17,672 B,
  60.7 %). US3's code is the whole story's, moved: no behaviour changes. With the swap below,
  about 78 % and 65 %, estimates from those measured bytes (plan.md § Plan traps 1).
- **The GoTo refusal is proven in US2 itself.** It exists because, in the first probe, a here
  during a GoTo started the tracker under the slew, so the story that adds `here` proves it
  to its own judge: US2-S4, the probe's GoTo test without its `track.here` reads. US3-S3
  keeps the whole GoTo case (a target selected, the hold, the GoTo's end).
- **US3's tests pin two other parts of US2's code.** US3-S5 (a here during an imaging run,
  072-P-5) and US3-S6 (a refusal while Track holds here, 072-P-4's clause, moved out of US2-S2
  to make room for US2-S4) test code that US2 writes. Neither reads `track.here`, so both
  pass before US3's code (tasks.md T004).
- **A refusal leaves a running Track as it was** (072-P-4): US3-S6 is refused twice while
  Track holds here, and `track`'s state, wish, target and ending stay as they were, the mount
  still moving; US2-S4 is refused once while Track is armed behind a GoTo, with the same
  check.
- **What the owner was told.** "About one Rust story of 12 KB raw" (decision 3 (b)) measured
  about 29 KB as one story and about 40 KB as two (39,917 B: the helpers each test file
  repeats, P-4's clause and P-5's run rig).

### Session 2026-12-04 (the owner's answers on 072)

- **`track.here` names the place as a solve does.** The owner: "the platesolver previously
  tagged whatever coordinates it solved with ... it showed the coords and the name of the
  closest constellation. that seems adequate." So `track.here` carries `ra_text` and
  `dec_text`, written by the formatters a solve's pointing uses
  (`crates/finder/src/sky.rs:279` `format_ra`, `crates/finder/src/sky.rs:290` `format_dec`,
  as `crates/finder/src/solve.rs:492-493` writes them), beside its constellation (FR-007).
  The pages (069 and 070, later) show "Tracking <ra_text> <dec_text> · <constellation
  name>" from them.
- **The MCP takes `here`.** The owner: "i like the mcp change". `set_tracking` gains an
  optional `here` and, with `on` true, does what `POST /api/track` `{"on":true,"here":true}`
  does (FR-010), in US2, the story that adds the request.
- **The size line.** The owner's line is now the judge's preferred diff, 64 KiB: about 47 KB
  (48,545 B) raw at ×1.35, a split only above it. US2 with the MCP half is about 29.5 KB raw
  (61 %), US3 with the text about 20.2 KB (42 %), estimates from the measured split (plan.md
  § Plan traps 1).

## Owner decisions

The owner answered 070's seven decisions on 2026-12-04. Two are this spec's, cited by their
070 numbers; decisions 1 and 4 to 7 are 070's page decisions. The owner answered two more on
072 itself the same day (3 and 4 below). Nothing here is open.

1. **070 decision 2, saving to this device** (US1; FR-001, FR-002). **Answered (owner,
   2026-12-04): (a)**, as recommended: `Save picture` (page only, 070) and `Save stack (FITS)`
   through the new `GET /api/imaging/stack/stack.fits` (070's US7, now US1). The file is a
   32-bit float colour cube (`crates/finder/src/imaging/fits.rs:53`), about 195 MB for a
   full-sensor stack of the imaging camera (4944 by 3284 by 3 planes by 4 bytes).
2. **070 decision 3, a stack where the mount points** (US2, US3; FR-003 to FR-009). **Answered
   (owner, 2026-12-04): (b)**, asked twice with the same answer: today's Stack block and a
   server change, Track with no target holding where the finder camera's last live solve
   points (`POST /api/track` `{"on":true,"here":true}`, additive: without `here` nothing
   changes); about one Rust story of 12 KB raw, a new Track state rule (so it is probed), and
   the board's "No target · pointing at <constellation>" header (070's US14). Measured by its
   probe (plan.md § Prerequisites 4): about 29 KB as one story, over the size line, so it is
   built as two stories, US2 and US3, about 40 KB in all.
3. **What `track.here` names** (US3; FR-007, FR-009). **Answered (owner, 2026-12-04)**: "the
   platesolver previously tagged whatever coordinates it solved with ... it showed the coords
   and the name of the closest constellation. that seems adequate." `track.here` carries
   `ra_text` and `dec_text` as a solve's pointing does, beside the constellation.
4. **The MCP's `set_tracking` and `here`** (US2; FR-010). **Answered (owner, 2026-12-04)**:
   "i like the mcp change". The tool takes `here` and does what the route does.

## Owner approvals

Flipping this spec to `ready` approves the answers above and the following. One existing
test is edited (approval 2). No golden, recorded fixture, `scripts/ci/`, `.github/`, `ergane.yaml`,
`CODEOWNERS`, `Cargo.toml` or `Cargo.lock` changes, no file under `crates/finder/web/`
changes, and no other file changes but US1's (`crates/finder/src/imaging/routes.rs`,
`crates/finder/README.md`, one `mod` line in `crates/finder/tests/console/main.rs` and the new
`crates/finder/tests/console/stack_save.rs`), US2's (`crates/finder/src/api.rs`,
`crates/finder/src/session.rs`, `crates/finder/src/pushto.rs`, `crates/finder/README.md`, one
`mod` line in `crates/finder/tests/motion/tracking/mod.rs`, the new
`crates/finder/tests/motion/tracking/here.rs`, `crates/finder/src/mcp/tools.rs`, one `mod`
line in `crates/finder/tests/mcp/main.rs`, the new `crates/finder/tests/mcp/track_here.rs`
and the edit of `crates/finder/tests/mcp/push_tool.rs`) and US3's (`crates/finder/src/session.rs`,
`crates/finder/src/api.rs`, `crates/finder/README.md`, one `mod` line in
`crates/finder/tests/motion/tracking/mod.rs` and the new
`crates/finder/tests/motion/tracking/here_view.rs`). Line cites are at `main` 65ab1e74.

1. **The console serves the saved stack** (US1, decision 2 (a)): `crates/finder/src/imaging/routes.rs`
   gains the route; `crates/finder/README.md`'s route table gains its row after
   `GET /api/imaging/stack/preview.jpg` (`crates/finder/README.md:478`); three tests in the
   new `crates/finder/tests/console/stack_save.rs` (its `mod` line in
   `crates/finder/tests/console/main.rs`), started as `stand_in_rig` and `ScriptedSolver` of
   `crates/finder/tests/console/stack_loop.rs:64-268` start a stack; no existing test edited.
2. **Track holds here** (US2, decision 3 (b)): `crates/finder/src/api.rs` (`TrackEdit`'s
   optional `here`, `set_track`, `start_tracking_here` with the imaging run's refusal, the
   private `track(state, here)` that it and `start_tracking` both call, and its module
   paragraph on `POST /api/track`, `crates/finder/src/api.rs:20-29`),
   `crates/finder/src/session.rs` (where Track's place comes from, its `Source`, the GoTo's
   refusal, `TrackRun`'s `here`, the re-check on a here run's own place, and the live frame's
   freshness reading the shared constant), `crates/finder/src/pushto.rs` (the constant
   `LIVE_MAX_AGE_S`, which its stale rule reads; the rule unchanged),
   `crates/finder/README.md` (the `POST /api/track` row, `crates/finder/README.md:452`), one
   `mod` line in `crates/finder/tests/motion/tracking/mod.rs` and four tests in the new
   `crates/finder/tests/motion/tracking/here.rs`; `crates/finder/src/mcp/tools.rs`
   (`TrackingArguments`' optional `here`, `crates/finder/src/mcp/tools.rs:233-239`, and
   `set_tracking` calling `start_tracking_here` with it and appending FR-010's sentence to
   its description, `crates/finder/src/mcp/tools.rs:841-869`), one `mod` line in
   `crates/finder/tests/mcp/main.rs` and one test in the new
   `crates/finder/tests/mcp/track_here.rs`; and one existing test edited,
   `crates/finder/tests/mcp/push_tool.rs:29-33` (`set_tracking_description_gains_the_push_sentence`):
   from `assert_eq!(description, format!("{before} {sentence}"));` to a `here` binding that
   quotes FR-010's sentence and `assert_eq!(description, format!("{before} {sentence}
   {here}"));`. Why: it pins the whole description and FR-010 appends one sentence; its check
   (038's sentence appended, the rest as before) keeps its meaning. It breaks without the
   edit.
3. **The session shows the place Track holds** (US3, decision 3 (b)):
   `crates/finder/src/session.rs` (`HereView` and `TrackView`'s `here`),
   `crates/finder/src/api.rs` (its module paragraph's `track` line,
   `crates/finder/src/api.rs:40-41`, lists `push?` and `here?`), `crates/finder/README.md`
   (the `track` paragraph, `crates/finder/README.md:558-571`), one `mod` line in
   `crates/finder/tests/motion/tracking/mod.rs` and six tests in the new
   `crates/finder/tests/motion/tracking/here_view.rs`; no existing test edited, no MCP tool
   changed.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The Rust scenarios run in `cargo nextest run`. No scenario needs
  hardware or a network.
- **The stand-in rig** (US1): `stand_in_rig` with `ScriptedSolver::new()`
  (`crates/finder/tests/console/stack_loop.rs:268`), as
  `crates/finder/tests/console/stack_console.rs:189-190` starts it.
- **The Track rig** (US2, US3-S1 to US3-S3, US3-S6): `Rig::new(START, 50.0, 120.0, true)` of
  `crates/finder/tests/support/goto.rs:113` (START `1_768_528_800.0`, as
  `crates/finder/tests/motion/tracking/push.rs:13`), its eyepiece pointed at M42's catalogue
  place (`rig.sim.point_eyepiece_at`), synced (`rig.sync()`), its target cleared by `PUT
  /api/session` `{"target":null}`, and read every 100 ms of virtual time until the session's
  pointing is within 1′ of M42's place, as `crates/finder/tests/motion/tracking/push.rs:66-87`
  waits. Requests go through `crate::support::live::request`. **Here** means `POST
  /api/track` `{"on":true,"here":true}`; a **place** is `track.target`'s `ra_deg` and
  `dec_deg` in US2's scenarios and `track.here`'s in US3's; **the true place** is the
  simulator's eyepiece ray in J2000, read as `crates/finder/tests/motion/tracking/push.rs:36-41`
  reads it. The tests run in paused time.
- **The MCP rig** (US2-S5): the rig of `crates/finder/tests/mcp/tracking.rs:72-82`
  (`support::mcp::sim::Rig::new(START, 50.0, 120.0, true)`, its app the MCP door at
  `127.0.0.1`, synced, with its site and M42 selected), read every 100 ms of virtual time
  until the session's `pointing.source` is `live`; tools are called as
  `crates/finder/tests/mcp/tracking.rs:40-61` calls them, a refusal being an error result
  whose content is the words alone.
- **The run rig** (US3-S5): the rig of `crates/finder/tests/motion/imaging_run.rs:29-110`,
  built in the test: the simulator's mount connected, frames every 500 ms, a session with a
  site and M42 selected, the live solver `Stars`, an imaging folder in the test's scratch
  folder and the simulated imaging solver, and the run's mount, imaging camera and solver
  parts the console's own (`console::mount`, `console::camera`, `console::solver`) with
  scripted focus and stack (`Script::new().steps()`); it waits for `GET /api/imaging`'s
  `state` `ready` and a sync, and sets the aim point at the simulator's eyepiece pixel.
- **Oracles.** US1's: the bytes of the stack folder's `stack.fits` read from disk and the
  stack's own `id`. US2's and US3's: the simulator's true direction, M42's catalogue place
  (`finder::targets::find`), Orion as the constellation holding M42, the landed
  `finder::constellation::containing` for a place followed, the landed `finder::sky::format_ra`
  and `finder::sky::format_dec`, the session's pointing read before an MCP call, and the
  imaging run's own words and `id`. No expected value comes from the code under test.

### User Story 1 - The console serves the last saved stack (Priority: P2)

As the owner, I want the stack's FITS file from the console on the device I hold.

**Why this priority**: Decision 2 (a); 070's done card (its US8) links to it.

**Independent Test**: `crates/finder/tests/console/stack_save.rs`, new, under `cargo nextest
run`.

**Acceptance Scenarios**:

1. **Given** the stand-in rig with no stack, **When** a committed test sends `GET
   /api/imaging/stack/stack.fits`, then starts a stack with `POST /api/imaging/stack` `{}` and
   sends it again while it stacks, **Then** it asserts `404` with `{"error":"the console holds
   no saved stack"}` both times.
2. **Given** the same rig, **When** a committed test starts a stack, waits for 3 stacked subs,
   stops it with `DELETE /api/imaging/stack` and sends `GET /api/imaging/stack/stack.fits`,
   **Then** it asserts `200`, `Content-Type` `application/fits`, `Content-Disposition`
   `attachment; filename="<id>.fits"` with the stack's `id`, and a body equal to the bytes of
   the stack folder's `stack.fits` read from disk.
3. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds the
   route table row beginning ``| `GET /api/imaging/stack/stack.fits` |``, after the row of
   `GET /api/imaging/stack/preview.jpg`.

---

### User Story 2 - Track holds where the finder camera points (Priority: P2)

As the owner with no target, I want Track to hold where the telescope points now, so that a
stack here has Track under it (i-here).

**Why this priority**: Decision 3 (b); 070's `Track here` (its US14) sends it.

**Independent Test**: `crates/finder/tests/motion/tracking/here.rs`, new, under `cargo
nextest run` (`--test motion tracking::here::`).

**Acceptance Scenarios**:

1. **Given** the Track rig, **When** a committed test sends here, then here again, waits 30 s
   of virtual time (the mount's play taken up, as `push.rs`'s rig waits), reads the true place
   every second for 60 s, then sends `{"on":false}`, **Then** it asserts the first answer
   `200` with `target` null, no `goto` key, `track.state` `tracking`, `track.wanted` true,
   `track.target` equal to `{"id":"here","messier":null,"common_names":[],"code":"Place",
   "kind":"Place","family":"star","ra_deg":R,"dec_deg":D,"constellation":"Ori",
   "major_arcmin":null,"minor_arcmin":null,"pa_deg":null,"mag":null}` with R and D
   `track.target`'s own `ra_deg` and `dec_deg`, and the place within 60″ of M42's catalogue
   place; the second answer `200` with the same `track.target`; the true place within 60″ of
   the place at every read; and the last answer `200` with `track.wanted` false and
   `track.ended_reason` `stopped`.
2. **Given** the Track rig with its frames stopped (`rig.controls.stop_frames()`), **When** a
   committed test waits 6 s of virtual time and sends here, then records an uploaded pointing
   at the latest pointing's place and frame with `Session::record_pointing` at the console's
   time and sends here again, then sends `{"on":true}`, **Then** it asserts `409` with
   `{"error":"the finder camera's last live solve is more than 5 s old"}`, then `409` with
   `{"error":"the finder camera has no live solve yet"}`, then `409` with `{"error":"no
   target is selected"}`, and after each no `track` key in the session.
3. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it asserts
   the row beginning ``| `POST /api/track` |`` holding `{"on":true,"here":true}` and
   `"family":"star"`.
4. **Given** the Track rig holding here (here answered `200`), then `PUT /api/session`
   `{"target":"M78"}` and `POST /api/goto` answered `{"started":true}`, the session then
   holding `track.wanted` true, `track.target.messier` `M78` and `goto.state` `slewing`,
   `solving` or `correcting`, **When** a committed test sends here, **Then** it asserts `409`
   with `{"error":"the mount is already moving"}` (the words the probe's GoTo refusal in
   `Session::start_tracking` answers, probe/072b 9343c566; today's
   `crates/finder/src/goto.rs:1000` answers them when a GoTo meets a moving mount), the
   session's `track` `state`, `wanted`, `target` and `ended_reason` as they were before it,
   and `goto.state` still `slewing`, `solving` or `correcting`.
5. **Given** the MCP rig, **When** a committed test reads the session's `pointing`, calls
   the tool `set_tracking` with `{"on":true,"here":true}`, then stops the frames
   (`rig.controls.stop_frames()`), waits 6 s of virtual time and calls it again with the same
   arguments, **Then** it asserts the first result a success whose structured content holds
   `track.state` `tracking`, `track.wanted` true, `track.target.id` `here`,
   `track.target.code` `Place` and `track.target`'s `ra_deg` and `dec_deg` within 60″ of
   that pointing's; and the second an error result whose content is
   `[{"type":"text","text":"the finder camera's last live solve is more than 5 s old"}]`, the
   session's `track` `state`, `wanted`, `target` and `ended_reason` as they were before it.

---

### User Story 3 - The session shows the place Track holds (Priority: P2)

As the owner holding here, I want the session to say where Track holds and in which
constellation, so that Image can name where the telescope points.

**Why this priority**: Decision 3 (b); 070's header `No target · pointing at <constellation>`
(its US14, FR-029) reads it.

**Independent Test**: `crates/finder/tests/motion/tracking/here_view.rs`, new, under `cargo
nextest run` (`--test motion tracking::here_view::`).

**Acceptance Scenarios**:

1. **Given** the Track rig, **When** a committed test sends here, then here again, **Then** it
   asserts the first answer `200` with `track.here`'s `ra_deg` and `dec_deg` equal to
   `track.target`'s, `track.here.ra_text` equal to `finder::sky::format_ra` of that `ra_deg`
   and `track.here.dec_text` to `finder::sky::format_dec` of that `dec_deg`, and
   `track.here.constellation` `{"abbr":"Ori","name":"Orion"}`, and the second answer `200`
   with the same `track.here`.
2. **Given** the Track rig, **When** a committed test sends here, waits 30 s of virtual time,
   pushes the mount 2° (`rig.mount.push_by(0.0, -2.0)`), reads until `track.push.state` is
   `following` (at most 120 s of virtual time), reads the true place every second for 60 s,
   then sends here again, **Then** it asserts while following `track.state` `tracking`,
   `track.target.id` `here`, the place equal to `track.push`'s `ra_deg` and `dec_deg` and
   `track.here.constellation` the `{"abbr":…,"name":…}` that
   `finder::constellation::containing` gives for them; the true place within 60″ of the place
   followed and more than 1.9° from the place first held at every read; and the last answer
   `200` with no `track.push`, `track.target.id` `here` and the place within 60″ of the place
   followed.
3. **Given** the Track rig with `PUT /api/session` `{"target":"M42"}` and its eyepiece pointed
   3° north of M42's place, read until the pointing is within 1′ of it, **When** a committed
   test sends here, then `PUT /api/session` `{"target":"M78"}`, then `POST /api/goto`, then
   here again while the GoTo slews, then reads until `track.state` is `tracking` (at most
   500 s of virtual time), **Then** it asserts the first answer `200` with no `goto` key,
   `track.target.id` `here` and the place within 60″ of the place 3° north of M42 and more
   than 2.9° from M42; the second `PUT`'s answer with `track.target.id` `here` and
   `track.wanted` true; the GoTo's answer `{"started":true}`; the second here `409` with
   `{"error":"the mount is already moving"}` and then the session's `track.target.messier`
   `M78`; and at the end `track.target.messier` `M78` and no `track.here` key.
4. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it asserts
   the text `track: {wanted, state, target, ended_reason?, readout?, push?, here?}` and the
   text `{"ra_deg":…,"dec_deg":…,"ra_text":…,"dec_text":…,"constellation":{"abbr":…,"name":…}}`.
5. **Given** the run rig with a run started by `POST /api/imaging/run` `{}` and read until
   `GET /api/imaging`'s `run.state` is `stacking`, the session's `track.state` then
   `tracking`, **When** a committed test sends here, **Then** it asserts `409` with
   `{"error":"an imaging run is already running"}`, the session's `track` `state`, `wanted`,
   `target` and `ended_reason` as they were before it, and `GET /api/imaging`'s `run` with
   the same `id` and `state` `stacking`.
6. **Given** the Track rig holding here (here answered `200`), **When** a committed test stops
   the frames (`rig.controls.stop_frames()`), waits 6 s of virtual time, sends here, records
   an uploaded pointing at the latest pointing's place and frame with
   `Session::record_pointing` at the console's time and sends here again, then waits 1 s,
   **Then** it asserts `track.state` `tracking` before the first of them, then `409` with
   `{"error":"the finder camera's last live solve is more than 5 s old"}` and `409` with
   `{"error":"the finder camera has no live solve yet"}`, each leaving `track`'s `state`,
   `wanted`, `target` and `ended_reason` as they were before it, and at the end the mount not
   stationary (`rig.stationary()` false).

---

### Edge Cases

- **Here with a target selected**: Track holds where the finder camera points, not the
  target (`here` means here); Track's line reads `Tracking here`; the switch's Track on, a
  GoTo or a run goes to the target, as today (FR-003, FR-005, FR-008). 070's page offers `Track here`
  only with no target selected (070 FR-028); the request stays general.
- **A push while Track holds here**: followed as a target's is (038); `track.here` and its
  constellation are the place followed (FR-007, FR-008).
- **A Nudge or a Centre while Track holds here**: the tracker's held place moves (055, 057)
  and `track.here` reads it; `track.target` stays the place pressed (FR-004, FR-007).
- **Here with no live solve, an old one, during a GoTo or during an imaging run**: `409` with
  the console's words; Track stays as it was (FR-003).
- **A stack still stacking, or one whose save failed**: `GET /api/imaging/stack/stack.fits`
  answers `404` (FR-001; plan.md § Plan traps 2).
- **An MCP client**: session reads carry `track.here` as every read does; `set_tracking`
  takes `here` as the route does, behind the tool's own door checks (FR-010).

## Requirements *(mandatory)*

### Functional Requirements

**The saved stack** (US1, decision 2 (a)):

- **FR-001**: `GET /api/imaging/stack/stack.fits` SHALL answer `200` with the bytes of the
  latest stack's saved `stack.fits` (the path its view's `files.fits` names, under the
  console's imaging folder), `Content-Type: application/fits` and `Content-Disposition:
  attachment; filename="<id>.fits"`, while that stack has ended with a FITS file; else `404`
  with `{"error":"the console holds no saved stack"}`; open to every reader as
  `GET /api/imaging/stack/preview.jpg` is (US1-S1, US1-S2).
- **FR-002**: `crates/finder/README.md`'s route table SHALL hold the route's row after
  `GET /api/imaging/stack/preview.jpg`'s (US1-S3).

**Track holds here** (US2, decision 3 (b)):

- **FR-003**: `POST /api/track` SHALL take an optional `here` (`true` or `false`, default
  `false`; any other field refused as today). With `on` false, or without `here` true, every
  answer SHALL be today's. With `on` and `here` true, whether or not a target is selected:
  while an imaging run is active (its view's state other than `ended`, the rule of
  `crates/finder/src/imaging/stack/service.rs:384-388`) it SHALL answer `409` `{"error":"an
  imaging run is already running"}` (the run's own words,
  `crates/finder/src/imaging/run.rs:753`), and while a GoTo runs (`slewing`, `solving` or
  `correcting`) `409` `{"error":"the mount is already moving"}`, both before Track's other
  checks; else, after today's guards (a mount, a nightly sync, no power cycle unsynced, a
  site, the Sun down, in today's words), Track's target SHALL be the J2000 place of the
  session's latest pointing: `409` `{"error":"the finder camera has no live solve yet"}` while
  that pointing is not a live one (none, or an uploaded frame's: one check), `409`
  `{"error":"the finder camera's last live solve is more than 5 s old"}` while it is more than
  five console seconds old (the guidance's rule, `crates/finder/src/pushto.rs:200`, whose 5 s
  becomes the constant `LIVE_MAX_AGE_S` in `crates/finder/src/pushto.rs`, read by that rule,
  by the live frame's freshness, `crates/finder/src/session.rs:1903-1911`, and by `here`);
  then today's pointable check on the place, named `here` in its words (unchanged code). It
  SHALL start no GoTo and arm behind none: Track begins at once and the answer is the session
  with Track on. A refusal SHALL change nothing, a Track run already holding here included
  (US2-S1, US2-S2, US2-S4; with a target selected US3-S3, the imaging run's refusal US3-S5
  and a refusal while Track holds here US3-S6: US3's tests of this code).
- **FR-004**: While Track's run was asked with `here`, the session's `track` SHALL hold as
  `target` the place: `id` `here`, `messier` null, no `common_names`, `code` and `kind`
  `Place`, `family` `star` (the catalogue's family for a code it does not know,
  `crates/finder/src/catalog.rs:43-53`; `Family` has no generic variant), `ra_deg` and
  `dec_deg` the place pressed, `constellation` its IAU abbreviation, `major_arcmin`,
  `minor_arcmin`, `pa_deg` and `mag` null. A run asked without `here` SHALL hold every key as
  today (US2-S1; US3-S2 and US3-S3 read its `id` too).
- **FR-005**: A here hold SHALL be a Track run like a target's: Track off (Stop's same stop)
  SHALL end it as it ends a target's (US2-S1), and a second request with `here` with no
  push held SHALL change nothing (today's no-op, US2-S1). A run's start and Track's own
  endings (Sun up, too low, link lost) end it through the same code as a target's, unchanged
  (unchanged code). FR-008 holds the rest of this rule.
- **FR-006**: `crates/finder/README.md` SHALL say `here`: the `POST /api/track` row SHALL name
  `{"on":true,"here":true}` and what it holds, with the place `target`'s `"family":"star"`
  (US2-S3). FR-009 holds the `track` paragraph.

**The session shows the place Track holds** (US3, decision 3 (b)):

- **FR-007**: While Track's run was asked with `here`, the session's `track` SHALL hold
  `here`: `{"ra_deg":…,"dec_deg":…,"ra_text":…,"dec_text":…,"constellation":{"abbr":…,"name":…}}`,
  the place Track holds at the read (the tracker's own held place while the tracker is on,
  `crates/finder/src/tracking.rs:473-480`, which a followed push, a Nudge and a Centre all
  move, `crates/finder/src/tracking.rs:365-414`; else the place pressed), its right ascension
  and declination as text by the formatters a solve's pointing uses
  (`crates/finder/src/sky.rs:279` `format_ra`, `crates/finder/src/sky.rs:290` `format_dec`,
  as `crates/finder/src/solve.rs:492-493` writes them), and the IAU constellation that
  contains it (`crates/finder/src/constellation.rs:73-81`). A run asked
  without `here` SHALL hold no `here` key (US3-S1, US3-S2, US3-S3).
- **FR-008**: A here hold SHALL be a Track run like a target's under a push and a GoTo: a
  push by hand followed by 038's check and the tracker's follow, with no second mechanism,
  and a second request with `here` SHALL hold where the finder camera points then while a
  push is held (US3-S2); a GoTo with Track on (which hands Track the session's target, 067
  decision 4 (b)) SHALL end it as it ends a target's, and selecting a target SHALL leave it
  on (038 decision 10, US3-S3). US2's hold and today's code give these; US3's tests prove
  them through `track.here`.
- **FR-009**: `crates/finder/README.md`'s `track` paragraph SHALL list `here?` and the place
  `target`, and name `track.here`'s keys, `ra_text` and `dec_text` among them (US3-S4).

**The MCP takes `here`** (US2, the owner's answer on 072):

- **FR-010**: The MCP tool `set_tracking` SHALL take an optional `here` (`true` or `false`,
  default `false`, serialized in its call log only when true). With `on` and `here` true it
  SHALL do what `POST /api/track` `{"on":true,"here":true}` does, through the same function,
  after the tool's own checks as today (the move limit, a running direct move, and its
  `setup_warning` with `anyway`), with FR-003's refusals in FR-003's words as an error result;
  with `on` false it SHALL turn Track off as today, whatever `here`; without `here` true every
  result SHALL be today's. Its description SHALL be today's followed by one space and the
  sentence `With here true, Track holds where the finder camera points (the J2000 place of its latest live solve) at once, with no GoTo, whatever the target, and is refused during an imaging run or a GoTo, with no live solve, or with one more than 5 s old; with on false, here changes nothing.` (US2-S5; the description in
  `crates/finder/tests/mcp/push_tool.rs` as owner approval 2 edits it).

### Key Entities

- **The saved stack's FITS**: the latest ended stack's `stack.fits`, named in its view's
  `files.fits`, served whole by `GET /api/imaging/stack/stack.fits` (US1).
- **A here hold**: a Track run whose target is the place of the finder camera's latest live
  solve at the press (`id` `here`, US2), read in the session's `track.here` (US3).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The latest ended stack's FITS file comes from the console byte for byte
  (US1-S2).
- **SC-002**: With no target, `here` holds where the finder camera points, from the page or
  the MCP, and the session names the place as a solve does and the constellation it points
  at (US2, US3).
- **SC-003**: Every existing Rust test passes unchanged, and no recorded fixture or golden
  changes (plan.md § Test impact).
- **SC-004**: Each story's whole diff stays under 65,536 B, the judge's preferred size (the
  owner's line since 2026-12-04; plan.md § Plan traps 1).

## Assumptions

- 063 builds beside 072: its landed US14 and US16 last wrote `crates/finder/README.md`,
  `crates/finder/src/session.rs` and `crates/finder/tests/console/main.rs`, and none of its
  unlanded stories writes a file 072 writes (063 plan.md § Project Structure). 069, a reviewed
  draft not yet flipped, writes `crates/finder/src/api.rs` and `crates/finder/README.md` in its
  US9: 072 lands first, and the seat re-anchors 069's "from" for both. 070 lands after 069 and
  uses 072's route and `track.here` by name.
- No route is added but US1's, and `POST /api/track` gains only `here` (US2); the MCP tool
  `set_tracking` gains only `here` (US2, the owner's answer of 2026-12-04: "i like the mcp
  change"); no other MCP tool changes.
- No crate is added: the FITS is read whole (plan.md § The console's saved stack).

## Work Graph

```yaml
US1:
  depends_on: []
  depends_on_merged: [US3]
  implements: [FR-001, FR-002]
US2:
  depends_on: []
  implements: [FR-003, FR-004, FR-005, FR-006, FR-010]
  persona: glm54-implementer
US3:
  depends_on: []
  depends_on_merged: [US2]
  implements: [FR-007, FR-008, FR-009]
```

Three stories in one chain, US2, then US3, then US1. US3 writes only files US2 writes
(`crates/finder/src/session.rs`, `crates/finder/src/api.rs`, `crates/finder/README.md` and
`crates/finder/tests/motion/tracking/mod.rs`) and its own new test file, and all three write
`crates/finder/README.md`'s `## API` section (US2's `POST /api/track` row, US3's `track`
paragraph after the table, US1's row after `GET /api/imaging/stack/preview.jpg`), so none of
them is in a different section. The probed stories go first and the read-only route (US1)
last. US2 and US3 are estimated from the probe's measured split, with one scenario swapped;
US1 is an estimate (plan.md § Plan traps 1).
