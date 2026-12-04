# Implementation Plan: The Console Tracks Here and Serves the Stack

**Branch**: `072-console-tracks-here-and-serves-the-stack` | **Spec**: [spec.md](spec.md)

## Summary

Three server stories carved from 070's US7 and US13 (the Image page) so that they run beside
063 instead of after 069, all from the owner's answers of 2026-12-04. US2 (first): `POST
/api/track` gains `here`, so Track with no target holds where the finder camera's latest live
solve points (the place becomes Track's target; everything else Track does is today's), and
the MCP's `set_tracking` takes `here` too (the owner's answer of 2026-12-04). US3
(second): the session's `track` gains `here`, the place held and its constellation (decision
3 (b); 070's US13 was one story until its probe measured it at 100.5 % of the size line, and
this is the split the probe built and measured, with one scenario swapped). US1 (last): `GET
/api/imaging/stack/stack.fits` serves the latest ended stack's saved FITS file (decision 2
(a)). One five-second constant in `pushto.rs` serves the guidance's stale rule, the live
frame's freshness and `here`. A chain of three: all three write the README's `## API`
section, and US3 writes only files US2 writes, beside its own test file. US3's `track.here`
carries the solve's own text, `ra_text` and `dec_text` (the owner's answer).

## Technical Context

- **Language**: Rust (axum), `crates/finder`; no page file.
- **Gates** (`ergane.yaml` at 65ab1e74): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D
  warnings" cargo doc --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D
  warnings" cargo doc -p finder --no-deps`; `test` = `cargo nextest run --workspace
  --all-targets --all-features --locked`, `cargo test --workspace --locked --doc`, then the
  page's commands in `crates/finder/web` (072 changes no file there, so `dist` stays as it is).
- **Storage**: none new; the FITS is read from the stack's own saved folder.
- **Constraints**: no crate added; `Cargo.toml` and `Cargo.lock` unchanged; nothing under
  `crates/finder/web/` changes; no MCP tool changes but `set_tracking`'s `here` (US2).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, solving, the run and the stack are untouched. US1 adds a read of a file the stack already saved; nothing it answers is computed. US2 changes only where Track's place comes from (the latest live solve's J2000 place, as solved); the tracker, its push check and its endings are untouched. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited; no existing test changes. |
| III. Tests first, independent expectations | Oracles: the stack's FITS bytes read from disk and its `id`; the simulator's true direction, M42's catalogue place, Orion, and `finder::constellation::containing` for a place followed. No test reads a value from the code under test. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, for the FITS download: tower-http's `ServeFile` and tokio-util's `ReaderStream` (§ The console's saved stack). Taken: none; each is a `Cargo.toml` change, and the file is read whole. Track's place needs no library: it is today's tracker on a new target. |

## Project Structure

```text
crates/finder/src/pushto.rs                       US2 (LIVE_MAX_AGE_S; its stale rule reads it)
crates/finder/src/session.rs                      US2 (Track's here; the live frame's freshness reads the constant), US3 (HereView)
crates/finder/src/api.rs                          US2 (TrackEdit's here, start_tracking_here, track), US3 (the track line)
crates/finder/README.md                           US2 (POST /api/track row), US3 (track paragraph), US1 (the route's row)
crates/finder/tests/motion/tracking/here.rs       US2 new (four tests); mod.rs its mod line
crates/finder/src/mcp/tools.rs                    US2 (set_tracking's here, its description)
crates/finder/tests/mcp/track_here.rs             US2 new (one test); main.rs its mod line
crates/finder/tests/mcp/push_tool.rs              US2 (one edited assertion, owner approval 2)
crates/finder/tests/motion/tracking/here_view.rs  US3 new (six tests); mod.rs its mod line
crates/finder/src/imaging/routes.rs               US1 (GET /api/imaging/stack/stack.fits)
crates/finder/tests/console/stack_save.rs         US1 new (three tests); main.rs its mod line
```

## Interfaces

### Track holds here (US2)

One general rule: a here hold is a Track run whose target is a place, so only where Track's
target comes from changes; the tracker, 038's push check (`track_live_pointing`,
`crates/finder/src/session.rs:1275-1435`, which reads the tracker's own place), the readout,
Stop and every reader of `track.target` (`crates/finder/src/imaging/run/console.rs:179-187`,
`crates/finder/src/imaging/focus/run.rs:1587`) work on it unchanged.

- `crates/finder/src/pushto.rs`: `pub const LIVE_MAX_AGE_S: f64 = 5.0`, with its doc comment
  (a live pointing more than this many console seconds old is stale); `guidance_with_source`
  reads it in place of its `5.0` (`crates/finder/src/pushto.rs:200`), the same rule.
- `crates/finder/src/api.rs`: `TrackEdit` gains `#[serde(default)] here: bool`
  (`deny_unknown_fields` stays); `set_track` calls `start_motion(&state, "page", "track", ||
  start_tracking_here(&state))` when `on` and `here`, else today's code;
  `start_tracking_here` first answers `409` `an imaging run is already running` while
  `state.imaging_runner()`'s `view()` holds a state other than `ended` (the stack's rule,
  `crates/finder/src/imaging/stack/service.rs:384-388`; the words of
  `crates/finder/src/imaging/run.rs:753`), then calls a private `track(state, here)` with
  `here` true. `start_tracking` (`crates/finder/src/api.rs:1349-1363`) becomes `track(state,
  false)`, so its three other callers, the GoTo route, the run and the MCP tool, keep today's
  path; `track` holds today's body of `start_tracking` and passes `here` on to
  `Session::start_tracking`. Both calls go through `track`: there is one Track entry point.
  The module paragraph on `POST /api/track` (`crates/finder/src/api.rs:20-29`) names `here`
  and its refusals.
- `crates/finder/src/session.rs`: `Session::start_tracking(clock, link, goto, here)`; with
  `here`, a GoTo whose progress is `slewing`, `solving` or `correcting` answers `the mount is
  already moving` first, and no GoTo is started or waited for (`off_target` false, `armed`
  false). A private `enum Source { Selected, Here, Place(Box<Target>) }` says where Track's
  place comes from (the `Target` is boxed: unboxed, the variant trips clippy's
  `large_enum_variant` under `-D warnings`). `track_target(time, link, source)` keeps
  today's guards in order, then takes its place from `source`: `Selected`, the selected
  target (today's, `no target is selected`); `Here`, the latest pointing, in one check
  `values.pointing` while `values.source` is `Live` (else `the finder camera has no live solve
  yet`, for none and an upload alike), then `time - pointing.time <=
  pushto::LIVE_MAX_AGE_S` (else the age refusal), built as `Target { id: "here", messier:
  None, common_names: vec![], code: "Place", kind: "Place", family: Family::of("Place"),
  ra_deg, dec_deg, constellation: constellation::containing(ra_deg, dec_deg).abbr,
  major_arcmin, minor_arcmin, pa_deg, mag and body: None, at: pointing.time }`; or `Place`,
  a here run's own place; then today's pointable check. `begin_tracking`
  (`crates/finder/src/session.rs:1202-1235`) re-checks with `Source::Place` of the run's own
  target when the run is a here run, so after `start_tracking`'s wait for the old tracker
  (`crates/finder/src/session.rs:1104-1132`) it reads today's guards and the pointable check,
  never the pointing's age. `TrackRun` gains `here: bool`; the no-op of
  `crates/finder/src/session.rs:1086-1103` compares ids as today, so a second here with no
  push held changes nothing. Each new item with its doc comment (`cargo doc -D warnings`).
  `receive_live_frame`'s `<= 5.0` (`crates/finder/src/session.rs:1907-1911`) reads
  `pushto::LIVE_MAX_AGE_S`. US2 adds no `track.here` (US3's).
- `crates/finder/README.md`: the `POST /api/track` row (`crates/finder/README.md:452`) names
  `{"on":true,"here":true}`, what it holds, its refusals and the place `target`'s
  `"family":"star"`.
- `crates/finder/src/mcp/tools.rs` (the owner's answer on 072): `TrackingArguments`
  (`crates/finder/src/mcp/tools.rs:233-239`) gains `#[serde(default, skip_serializing_if =
  "std::ops::Not::not")] here: bool` with its doc comment (`deny_unknown_fields` stays;
  serialized only when true, so the call log's `{"on":true}` and `{"on":false}` lines, which
  `crates/finder/tests/mcp/tracking.rs:238` and `crates/finder/tests/mcp/tracking.rs:279-286`
  pin, read as today). `set_tracking` (`crates/finder/src/mcp/tools.rs:841-869`) keeps its
  order, `limit_move`, then `setup_warning` with `anyway`, then `start_motion(&self.state,
  "mcp", "set_tracking", …)`, and inside it calls `api::start_tracking_here` when `here`,
  else `api::start_tracking`; with `on` false it stops as today. `start_tracking_here`
  becomes `pub(crate)`. The description gains FR-010's sentence after its text. The Watch
  link, the activity line ("turned Track on") and `start_motion`'s refusal of `set_tracking`
  during a direct move (`crates/finder/src/api.rs:1083`) are today's.
- Not changed: `tracking.rs`, `targets.rs`, `catalog.rs`, `constellation.rs`, `status.rs`
  (its `LIVE_FRESH_S` is another rule), `nudge.rs`, `centre.rs`, every MCP tool but
  `set_tracking`, `imaging/`; the README's `track` paragraph and `api.rs`'s `track` line
  (US3's). No README row lists `set_tracking`'s arguments, so the README's MCP text is
  unchanged.

### The place Track holds (US3)

US3 adds only the session's view of the hold US2 makes; it changes no answer US2 gives.

- `crates/finder/src/session.rs`: `TrackView` gains `#[serde(skip_serializing_if =
  "Option::is_none")] here: Option<HereView>`, `HereView { ra_deg, dec_deg, ra_text,
  dec_text, constellation: Constellation }`, public, each with its doc comment: for a run
  asked with `here`, the tracker's own held place while it is on (`tracker.target_at(time)`,
  `crates/finder/src/tracking.rs:473-480`, which a followed push, a Nudge and a Centre move),
  else the run's target's place; `ra_text` and `dec_text` from `sky::format_ra` and
  `sky::format_dec` (`crates/finder/src/sky.rs:279`, `crates/finder/src/sky.rs:290`), as a
  solve's pointing writes them (`crates/finder/src/solve.rs:492-493`); and
  `constellation::containing` of it; `None` for any other run.
- `crates/finder/README.md`: the `track` paragraph (`crates/finder/README.md:558-571`) lists
  `here?`, says that `target` is the place pressed (`id` `here`) for a run asked with `here`,
  and what `track.here` holds, its object written out with `ra_text` and `dec_text`.
- `crates/finder/src/api.rs`: the module paragraph's `track` line
  (`crates/finder/src/api.rs:40-41`) lists `push?` and `here?` and says what `here` is.
- Not changed: `pushto.rs`; US2's request, refusals and place.

### The console's saved stack (US1)

`GET /api/imaging/stack/stack.fits` in `crates/finder/src/imaging/routes.rs`, beside
`stack_preview` (`crates/finder/src/imaging/routes.rs:424-432`): the stacker's view
(`state.stack()` and its `view()`, `crates/finder/src/imaging/stack/service.rs:640`), only
`state == "ended"` with `files.fits` (`crates/finder/src/imaging/stack/service.rs:739`); the
path joined to the imaging folder (`state.imaging()`'s `root()`,
`crates/finder/src/imaging/mod.rs:531-534`); read with `tokio::fs::read`; a read error
answers `404` with the same words.

**Candidates turned down** (070's review, round 1): tower-http's `ServeFile` (tokio-rs, MIT)
streams the file and answers `Range`, so a dropped phone download could resume; it is not in
`Cargo.lock`, so it is a new dependency. tokio-util's `ReaderStream` with axum's
`Body::from_stream` streams with no new crate in the lock (tokio-util is locked only as a
transitive dependency), but `crates/finder/Cargo.toml` would then name it. Each is a
`Cargo.toml` change, which is code-owned and an owner approval; the read it saves is one file
of about 195 MB for a rare download, which the console's memory holds. The route keeps
`tokio::fs::read`; streaming stays a later option (§ Risks).

## What was read, and what was not run

Read at `main` 65ab1e74: `crates/finder/src/api.rs:18-32`, `crates/finder/src/api.rs:414-470`,
`crates/finder/src/api.rs:1040-1140`, `crates/finder/src/api.rs:1305-1365`,
`crates/finder/src/session.rs:96-270`, `crates/finder/src/session.rs:1044-1275`,
`crates/finder/src/session.rs:1895-1925`, `crates/finder/src/pushto.rs:185-210`,
`crates/finder/src/tracking.rs:355-480`, `crates/finder/src/targets.rs:39-110`,
`crates/finder/src/catalog.rs:12-60`, `crates/finder/src/constellation.rs:60-81`,
`crates/finder/src/imaging/run.rs:735-760`, `crates/finder/src/imaging/run/console.rs:170-195`,
`crates/finder/src/imaging/stack/service.rs:380-395`, `crates/finder/src/imaging/routes.rs`,
`crates/finder/src/imaging/mod.rs:531-534`, `crates/finder/README.md:441-480`,
`crates/finder/README.md:540-571`, `crates/finder/tests/support/goto.rs:104-226`,
`crates/simulator/src/mount.rs:14`, `crates/finder/src/sky.rs:278-300`,
`crates/finder/src/solve.rs:488-495`, `crates/finder/src/mcp/tools.rs:233-239`,
`crates/finder/src/mcp/tools.rs:390-446`, `crates/finder/src/mcp/tools.rs:841-869`,
`crates/finder/src/api.rs:1083`, `crates/finder/tests/mcp/tracking.rs`,
`crates/finder/tests/mcp/push_tool.rs`, `crates/finder/tests/mcp/advisory.rs:150-283`,
`crates/finder/tests/support/mcp.rs:75-292`,
`crates/finder/tests/motion/tracking/push.rs`, `crates/finder/tests/motion/tracking/routes.rs:372-386`,
`crates/finder/tests/motion/imaging_run.rs:21-110`, `crates/finder/tests/console/imaging_run_routes.rs:1-95`,
`crates/finder/tests/console/stack_loop.rs`, `crates/finder/tests/console/stack_console.rs:186-240`,
`crates/finder/tests/console/stack_console.rs:605-639`, the README readers
(`crates/finder/tests/console/imaging_run_docs.rs:124-145`,
`crates/finder/tests/console/stack_picture.rs:144-153`), `Cargo.lock` and
`crates/finder/Cargo.toml`, and 063's plan § Project Structure; and the probe's two builds
(probe/072 at e57ae71b, the whole story; probe/072b, 77bc9fd2 to 8d1b214b, the split; both
from 65ab1e74) with its report. Not run by this fold: no build, no test; every measured
number here is the probe's.

## Shapes that existing tests pin (lesson 1)

- **US2 against every Track test**: a request without `here` takes today's path line for
  line (`here` false), so `tests/motion/tracking/*.rs`, `tests/motion/goto/*.rs`,
  `tests/mcp/tracking.rs`, `tests/cli/track.rs` and the steering and run tests pass
  unchanged; `crates/finder/tests/motion/tracking/routes.rs:374-385`'s `no target` refusal is
  today's (no `here`); a run asked without `here` serializes no `here` key, so every Rust test
  and recorded fixture reading `track` reads what it read.
- **The MCP tool** (US2): `crates/finder/tests/mcp/tracking.rs:351-379` reads
  `set_tracking`'s listing (the description contains "real telescope", `on` a boolean,
  `required` `["on"]`, the output schema an object): `here`, with a serde default, is not
  required, so it passes unchanged. `crates/finder/tests/mcp/advisory.rs:244-283` reads
  `anyway`'s schema and `on`'s type error, unchanged. The call-log lines of
  `crates/finder/tests/mcp/tracking.rs:238` and `crates/finder/tests/mcp/tracking.rs:279-286`
  read `{"on":true}` and `{"on":false}`, unchanged since `here` serializes only when true.
  `tests/mcp/watch_links.rs`, `advisory.rs`, `nudge.rs`, `setup_tools.rs`, `motion.rs` and
  `activity.rs` send no `here`. **One test pins the whole description**:
  `crates/finder/tests/mcp/push_tool.rs:29-33` (`assert_eq!` of it), so it is edited (owner
  approval 2), the one existing test 072 edits. No other test reads the description's text
  (`crates/finder/web/src/components/McpNote.test.tsx` names the tool only).
- **The one constant** keeps 5 s: `pushto.rs`'s own unit tests, `tests/console/freshness.rs`,
  `tests/console/pushto.rs`, `tests/console/pushto_separation.rs` and 063 US16's
  `tests/console/setup_solving_record.rs` read what they read. Only the guidance's stale rule
  is pinned by a test (`tests/console/freshness.rs` and `tests/console/pushto_separation.rs`
  fail with the constant at 30 s); the live frame's freshness reading it is pinned by none
  (the probe set that read alone to 30 s and every console test passed), so that read is a
  code-read check (§ Risks).
- **The imaging run's refusal** meets only a here request; the run's tests
  (`tests/console/imaging_run_routes.rs`, `tests/motion/imaging_run*.rs`) send no `here`.
- **US3 against US2's tests**: `here.rs` reads no `track.here`, and US3 changes no answer, so
  its four tests pass unchanged after US3 (the probe's three: 3 of 3 at both tips); the `here` key
  appears only on a run asked with `here`.
- **The README**: `crates/finder/tests/console/imaging_run_docs.rs:124-145` finds the run's API
  rows by their prefix, `tests/mcp/stack_count.rs` and `tests/mcp/nudge.rs` read their own
  rows, and `crates/finder/tests/console/stack_picture.rs:144-153` reads two sentences: a new
  row and the edited `POST /api/track` row and `track` paragraph change none of them, and no
  existing test reads the `POST /api/track` row or the `track:` line (US2-S3 and US3-S4 are new).
- **US1 against the stack tests**: a new route; `GET /api/imaging/stack/preview.jpg` and every
  `tests/console/stack_*.rs` test answer as before.
- **The page's tests** (063's, 069's, 070's): 072 changes no page file; the session's JSON
  gains `track.here` (US3) only on a here run, which no page fixture holds.

## Rig and fixture facts (lesson 3)

- The stand-in rig (US1) is `crates/finder/tests/console/stack_loop.rs:268`'s, with
  `ScriptedSolver::new()`: a stack's subs answer from scripted solves, its folder is under the
  rig's `root`, and a stop writes `stack.fits` once a sub was stacked
  (`crates/finder/tests/console/stack_console.rs:186-240`).
- The Track rig (US2, US3-S1 to US3-S3, US3-S6) is `crates/finder/tests/support/goto.rs:113`'s rig: a connected
  simulated mount, the live solver `Stars`, frames every 500 ms, M42 set and the aim point at
  (700, 420); US2 and US3 clear the target, point the eyepiece and wait for a live pointing
  as `push.rs` does. The pointing is never cleared, so US2-S2's age refusal comes before its
  upload refusal. US3-S6 holds here before it stops the frames, so it needs no restart (the
  probe built that clause in US2-S2 after a restart, and its wait for the place alone first
  returned on the uploaded pointing, which lies at M42's place too). US2-S4 and US3-S3 send
  `POST /api/goto` to M78 with Track on, so Track is handed M78 and armed behind the GoTo (067
  decision 4 (b)); the GoTo refusal reads `goto.state` in `slewing`, `solving` or
  `correcting`, the set US2-S4 asserts before and after its here.
- The Track rig has no imaging folder or run parts (`with_imaging` and
  `with_imaging_run_steps`, `crates/finder/src/api.rs:416-429`), so FR-003's imaging-run
  refusal has its scenario on the run rig (US3-S5, 072-P-5), built in `here_view.rs` as
  `crates/finder/tests/motion/imaging_run.rs:29-110` builds its rig (about 4.8 KB with its
  imports): the run holds Track on its target, so `track.state` reads `tracking` while the
  run stacks. US3-S5 reads no `track.here`, so it passes from US2's code. A here before any
  pointing at all is not reachable past today's guards on this rig (its sync comes from a
  live solve, which also sets the pointing), so it has no scenario; it shares one check and
  its words with US2-S2's upload case.

## Test impact (lesson 4)

| File | Story | Edited (breaks without) | Kind | Edit |
|---|---|---|---|---|
| `crates/finder/tests/motion/tracking/here.rs` | US2 | new, 4 tests | Rust | none existing |
| `crates/finder/tests/mcp/track_here.rs` | US2 | new, 1 test | Rust | none existing |
| `crates/finder/tests/mcp/main.rs` | US2 | one `mod` line | Rust | none existing |
| `crates/finder/tests/mcp/push_tool.rs` | US2 | 1 edited (breaks without: yes) | Rust | `set_tracking_description_gains_the_push_sentence`, from/to as spec.md's approval 2 |
| `crates/finder/tests/motion/tracking/here_view.rs` | US3 | new, 6 tests | Rust | none existing |
| `crates/finder/tests/motion/tracking/mod.rs` | US2, US3 | one `mod` line each | Rust | none existing |
| `crates/finder/tests/console/stack_save.rs` | US1 | new, 3 tests | Rust | none existing |
| `crates/finder/tests/console/main.rs` | US1 | one `mod` line | Rust | none existing |

**Counts.** Existing tests edited: 1 (unit 0, e2e 0, Rust 1: `tests/mcp/push_tool.rs`'s one
test, US2); removed: 0; broken without an edit: 1 (that one). New: 14 Rust tests in 4 files
(4 in `tests/motion/tracking/here.rs`, 1 in `tests/mcp/track_here.rs`, 6 in
`tests/motion/tracking/here_view.rs`, 3 in `tests/console/stack_save.rs`); no unit case, no
e2e declaration. Against 070 at 3619f0df these are its 8 Rust tests in 2 files, moved, and
now 13 in 3: the five here tests became ten (US2-S1 and the README test each split between
US2 and US3, US3-S5 added, and P-4's clause and a slim GoTo test each their own). The
probe's `cargo nextest run` totals, for the split as it built it (3 and 5 here tests): 1871
of 1871 passed at the US2 tip (9343c566) and 1876 of 1876 at the US3 tip (8d1b214b), no
existing test edited. The swap (US2-S4 added, P-4's clause moved to US3-S6), the owner's
amendment (US2-S5 and the push_tool.rs edit, US3's text keys) and US1 were not built.

## User Story notes

- **US2**: `here` on `POST /api/track`, the place target, the four refusals, the shared
  constant and the re-check; four Rust tests in `tests/motion/tracking/here.rs`, the GoTo
  refusal's among them (US2-S4); the README row and `api.rs`'s `POST /api/track` paragraph.
- **US3**: `track.here` in the session; six Rust tests in
  `tests/motion/tracking/here_view.rs`, two of them (US3-S5, US3-S6) tests of US2's code; the
  README's `track` paragraph and `api.rs`'s `track` line.
- **US1**: the route, its README row and three tests; no page change.

## Verification (every story, before proposing)

- **The factory gates** as § Technical Context lists; every story runs both, and the judge
  sees their results.
- **CI in the merge queue** runs every required `ci.yml` job.

## Prerequisites before this spec is flipped to `ready`

1. **The earlier specs have landed**: every spec in `depends_on_landed` is on `main` at
   65ab1e74. 063, 069 and 070 are not dependencies (§ Plan traps 8).
2. **063 builds beside it**: 063's stories that write 072's files (US14, US16) have landed;
   its unlanded stories write only `crates/finder/web/`, `DESIGN.md`, `GLOSSARY.md` and the
   design file (063 plan.md § Project Structure). If a 063 change touches a 072 file before
   072's flip, re-read the cites.
3. **The owner decisions are answered**: met (070's decisions 2 and 3, 2026-12-04).
4. **A cynical review, then a probe build of the here story from this text** (the owner's
   rule of 2026-12-01: 22 KB or more unmeasured, or a new or changed number or state rule):
   met. 070's round 1 reviewed this text as 070's US7 and US13 (0 blocker, 2 major, 12
   minor), folded here. The probe built the here story (070's US13, a new Track state rule:
   Track holding a place with no target) from 65ab1e74 twice:
   - **Whole** (probe/072): 29,267 B, 100.5 % of the line. The move-out this section then
     planned (its GoTo case to a later story with its own test file) measured 92.5 %, and
     between the two merges a here during a GoTo answered `200` (072-P-1, P-2). Not used.
   - **Split, as built** (probe/072b, the gates passing at each tip): US2, 22,245 B,
     76.4 % (under 81 %, 1.4 points over the 75 % aim; P-4's clause is about 1.1 KB of it);
     US3, 17,672 B, 60.7 % (P-5's test is about 4.8 KB of it). The split costs about 10.7 KB
     over the whole story: the helpers each test file repeats (about 3.3 KB), P-4's clause,
     P-5's run rig and diff context.
   - **One scenario swapped after the build** (the seat, 2026-12-04): US2 must prove its GoTo
     refusal to its own judge, so a slim GoTo test (US2-S4: the probe's GoTo test, 1,852 B of
     `here_view.rs`, without its `track.here` reads, its target and its GoTo's end, about
     1.4 KB) joins US2, and P-4's clause (932 B measured in `here.rs`) leaves US2-S2 for US3
     as its own test (US3-S6, about 1.2 KB with its own rig line and upload closure).
     Estimates derived from the measured split: US2 about 22.7 KB, 78 %; US3 about 18.9 KB,
     65 %.
   - **The probe's rates**, for any re-estimate: Rust code edits ×2.2 (not ×1.68), a new Rust
     test file ×1.05 (not ×1.21), README ×3.2 counting its long row's context. The owner was
     told "about one Rust story of 12 KB raw" (spec.md § Owner decisions 2): it measured about
     29 KB as one story and about 40 KB as the two it is built as.
   - **The owner's amendment (2026-12-04)**: US3's `track.here` gains `ra_text` and
     `dec_text` (about 1.3 KB: session.rs about 0.6 at ×2.2, README about 0.3, tests about
     0.4 at ×1.05); US2 gains the MCP's `here` (about 6.8 KB: mcp/tools.rs about 1.5 at
     ×2.2, a new MCP test file about 4.2 at ×1.05, its `mod` line 0.33, push_tool.rs's one
     edited hunk about 0.65, `start_tracking_here` made `pub(crate)` about 0.1). Against the
     owner's new line (64 KiB at ×1.35, 48,545 B raw): US2 about 29.5 KB (61 %), US3 about
     20.2 KB (42 %), US1 9.7 KB (20 %).
   Both here stories are probed (measured); the swap and the amendment add slim tests and
   small edits on code the probe built and passed (the MCP tool reuses its function), so
   they need no other probe. Read only: US1, a new
   read-only route at 33 %.
5. **No operator-staged file is needed**: every request and fixture a test reads is written in
   the test.

## Outside the factory

- **A field night** on the owner's phone and the Surface, written here and not run: the done
  card's `Save stack (FITS)` (070) to the Surface, and how long it takes on the phone's link;
  with no target, `Track here` (070) on the real mount, a stack there, a push of about 2°
  followed with `track.here` and its constellation following it, a Nudge moving it, and Track
  off.
- **Later specs**: streaming the FITS (§ Risks); decision 3 (c) (a run here).

## Plan traps

1. **The size line.** Since 2026-12-04 the owner's line is the judge's preferred diff,
   64 KiB: about 47 KB (48,545 B) raw at ×1.35 a story, split only above it. (The probe
   measured against the old line, 29,127 B raw = 100 %: US2 76.4 %, US3 60.7 %.) US2 and US3
   are estimated from the probe's measured split (§ Prerequisites 4: bytes of `git diff`,
   then one scenario swapped and the owner's amendment added, at the probe's rates: Rust code
   edits ×2.2, an edited test about 650 B a hunk, a new test file ×1.05, README ×3.2); US1 is
   estimated at 063's measured rates (Rust code ×1.68, Rust tests ×1.21, README ×3.1, a
   `mod` line 650 B):
   | Story | Parts (KB raw) | Total | % of 48,545 B |
   |---|---|---|---|
   | US2 | measured 22.2 (session.rs 7.7, new here.rs 7.45, api.rs 3.35, README 2.4, pushto.rs 1.05, `mod` line 0.3), less P-4's clause 0.93, plus US2-S4 about 1.4, plus the MCP's `here` about 6.8 | about 29.5 | about 61 |
   | US3 | measured 17.7 (new here_view.rs 12.95, session.rs 1.9, README 1.75, api.rs 0.8, `mod` line 0.35), plus US3-S6 about 1.2, plus the text keys about 1.3 | about 20.2 | about 42 |
   | US1 | estimated: route 2.7, new test file 5.4, README 0.9, `mod` line 0.65 | 9.7 | 20 |
   At the probe's rates (Rust code edits ×2.2, a new test file ×1.05, README ×3.2, a `mod`
   line about 0.33 KB) US1 reads about 9.5 KB, still about 20 %. The draft estimated the here story
   whole at 24.05 KB (83 %): 4.9 KB of code raw, 10.65 KB of tests raw and 0.75 KB of README
   raw; the probe measured 29,267 B (100.5 %), code +73 %, tests -16 %, README +73 %.
2. **The route's state.** US1 answers only an ended stack's `files.fits`; a stack whose save
   failed has no `fits` (`crates/finder/tests/console/stack_console.rs:607-639`), so it
   answers `404`.
3. **A here hold never starts a GoTo.** `goto.start()` goes to the session's target, not to
   Track's, so the `here` path must never call it: `off_target` and `armed` are false for it,
   and a running GoTo refuses it first (FR-003). `begin_tracking` re-checks a here run with
   its own place, never the selected target (it would ask for one) and never the pointing's
   age (the wait for the old tracker, up to 2 s, could make a 3-4 s old solve stale and end
   the hold with the staleness words). No scenario bites that re-check: the simulated mount
   brakes from tracking rates within about a millisecond (`crates/simulator/src/mount.rs:14`,
   acceleration 3), so the wait is one 50 ms poll of virtual time and never ages a solve; it
   is a code-read check (§ Risks, 072-P-6). Check: US2-S1's and US3-S3's first answers hold
   no `goto` key; US2-S4's here and US3-S3's second here answer `409`.
4. **The session view stays additive.** `here` is the only new key and only on a run asked
   with `here`; `target` keeps its type, so `crates/finder/src/imaging/run/console.rs:179-187`
   and `crates/finder/src/imaging/focus/run.rs:1587` read the place unchanged. No recorded
   fixture (`crates/finder/web/src/test/fixtures/`), golden or existing Rust test changes.
   Check: US2's and US3's diffs name no fixture or existing test; the Track tests pass
   unchanged.
5. **One mechanism for a push, one place held.** US2 adds no push code:
   `track_live_pointing` already reads the tracker's place, so a here hold's push is 038's;
   US3's `track.here` reads the tracker's held place (`tracker.target_at`), which 038's
   follow, 055's Nudge and 057's Centre all move, so no event is special-cased. Check: US2's
   and US3's diffs of `session.rs` leave `track_live_pointing` and `edit_push` as they are;
   US3-S2.
6. **The name `here`.** The place's `id` is `here`, so the page's Track line (069's
   `TrackControl`) reads `Tracking here` and offers no Recenter (the session's target is never
   `here`), the pointable check's words read `here is below the minimum altitude`, and `PUT
   /api/session` `{"target":"here"}` stays an unknown target.
7. **One five-second rule.** The guidance's stale rule (`crates/finder/src/pushto.rs:200`),
   the live frame's freshness (`crates/finder/src/session.rs:1903-1911`) and `here` read
   `pushto::LIVE_MAX_AGE_S`; none keeps a literal `5.0` for this rule. `status.rs`'s
   `LIVE_FRESH_S` (the exposure plus five seconds) is another rule and stays. Only the
   guidance's read is pinned by a test (§ Shapes, 072-P-7). Check: US2's diff of `pushto.rs`
   changes no comparison, only its number's name.
8. **Shared files and their writers** (at 65ab1e74): `pushto.rs` 060 US2, `api.rs` 062 US16,
   `tracking/mod.rs` 039 US3, `imaging/routes.rs` 066 US4 (each a `merge_order` entry, its
   spec in `depends_on_landed`); `session.rs` and `tests/console/main.rs` 063 US16 and
   `README.md` 063 US14 (`concurrent` entries: 063 builds beside 072 and is not a
   dependency; none of its unlanded stories writes them). 069, not on `main`, writes `api.rs`
   and `README.md` in its US9: 072 lands first and the seat re-anchors 069's "from". 070 at
   3619f0df wrote these files in its US7 and US13; after the carve it writes none. US3
   writes `session.rs`, `api.rs`, `README.md` and `tracking/mod.rs` after US2
   (`depends_on_merged`), so it has no shared-write entry of its own; US1 writes `README.md`
   after US3.
9. **Cites at 65ab1e74.** 063 US16 (9ef08a0e) added lines to `session.rs` after its line 783
   and after 1910, so 070's `session.rs` cites (read at 7ad66b55) sit 3 lines lower here;
   every cite in this trio is 65ab1e74's. 070's cite of the imaging folder,
   `crates/finder/src/imaging/stack/service.rs:441`, was not `root()`; it is
   `crates/finder/src/imaging/mod.rs:531-534`.
10. **No refusal changes state.** Every refusal of FR-003 returns before `values.track` is
    written and before any tracker stops. Check: US2-S2's "no `track` key" after each;
    US2-S4's refusal during a GoTo leaving `track` as it was and the GoTo running; US3-S6's
    two refusals while Track holds here leaving `track` as it was, the mount still moving
    (072-P-4); US3-S5's refusal during a run, the same.
11. **No infrastructure in committed text.** No host, network, place, site, observer
    coordinates (the test fixtures keep their own site), CPU count or machine timing.
12. **US3's tests pin US2's code.** US3-S5's imaging-run refusal and US3-S6's refusals while
    Track holds here test code that US2 writes; in US2's own diff they are code reads for its
    judge, as FR-003 says. Both pass before US3's code (tasks.md T004), and US3 changes
    neither. The GoTo refusal is US2's own scenario (US2-S4); US3-S3 tests it again.
    Check: US3's diff of `api.rs` is its module paragraph alone.

## Risks

- **US2's size** is estimated at about 29.5 KB raw, 61 % of the owner's 64 KiB line, from
  its measured 22.2 KB, and US3's at about 20.2 KB, 42 %, from its measured 17.7 KB
  (§ Prerequisites 4); US2's factory diff, about 40 KB at ×1.35, is under 64 KiB; US3-S3's GoTo to M78 is the slowest test (up to 500 s of
  virtual time).
- **The FITS on a phone** is large (about 195 MB): the route reads it whole into the console's
  memory for each download, and with no `Range` a dropped download starts again. Streaming
  (`ServeFile`, or `ReaderStream` named in `Cargo.toml`) stays a later option, an owner call.
- **The place's `family`** reads `star`, the catalogue's fallback for a code it does not
  know; nothing on the page or in the MCP reads a Track target's family today. A `place`
  family would add a variant to `Family`, its `plural`, the page's `Family` type and
  `FAMILY_LABEL`.
- **Code-read checks for the judge** (the judge sees only scenarios and the diff): FR-003's
  "none" pointing case (§ Rig and fixture facts); the re-check of a here run's own place in
  `begin_tracking` (072-P-6: the simulated mount stops too fast for any scenario to bite it,
  § Plan traps 3, and the probe's mutation of it survived every test); and the live frame's
  freshness reading `LIVE_MAX_AGE_S` (072-P-7: only the guidance's stale rule is pinned by a
  test). Each is read in the diff.
- **US2's imaging-run refusal and its refusals while Track holds here have no scenario in
  US2**: US3-S5 and US3-S6 test them one story later (§ Plan traps 12); in US2's diff they are
  code reads, and FR-003 says so.

## Refinement Record

Drafted on 2026-12-04 by the plate-solver operator seat's spec agent against `main` at
65ab1e74, carved from 070's US7 and US13 (070 at 3619f0df); nothing built or run (§ What was
read), and folded the same day with the probe's built split (probe/072b, 77bc9fd2 to
8d1b214b): US2's and US3's writes and tests are the ones it built. Writes come from the task
text. Shared writes name, for the first 072 story in chain
order that writes an existing file, the spec story that last wrote it on `main`: as
`merge_order` where that spec is in `depends_on_landed`, and as `concurrent` for 063, which
builds beside 072 and is not a dependency (its US14 and US16 have landed, and none of its
unlanded stories writes these files). 069 (a reviewed draft at `specs/069-draft`, not on
`main`) writes `api.rs` and `README.md` in its US9; it has no entry: 072 lands first and the
seat re-anchors 069's "from". US3 writes only files US2 writes first, beside its new test
file, so it has no shared-write entry: it follows US2 by `depends_on_merged`, as US1's
`README.md` write follows US3's.
Every choice the record rests on is an owner decision or approval in spec.md: 070's decision
3 (b) for US2 and US3 and 2 (a) for US1; approvals 1 to 3, given by the flip.

```yaml
version: 1
reviewed_revision: 0499a6204e3984cfd71c0b3290231151709505df
stories:
  US2:
    tests:
      - path: crates/finder/tests/motion/tracking/here.rs
        status: new
        disposition: add
        assertion: "Track rig, no target: here answers 200 with target null, no goto, track tracking and wanted, track.target the whole place object (id here, messier null, common_names [], code and kind Place, family star, ra and dec its own, constellation Ori, sizes, angle and mag null), the place within 60″ of M42; a second here the same track.target; after 30 s, the true place within 60″ of the place for 60 s; Track off: wanted false, ended_reason stopped"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/motion/tracking/here.rs
        status: new
        disposition: add
        assertion: "frames stopped 6 s: here 409 the finder camera's last live solve is more than 5 s old; after an uploaded pointing: 409 the finder camera has no live solve yet; on true without here: 409 no target is selected; no track key after each"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/motion/tracking/here.rs
        status: new
        disposition: add
        assertion: "README: the POST /api/track row holds on true with here true and \"family\":\"star\""
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/motion/tracking/here.rs
        status: new
        disposition: add
        assertion: "holding here, M78 selected, GoTo started (wanted, target M78, goto slewing, solving or correcting): here 409 the mount is already moving; track's state, wanted, target and ended_reason unchanged; goto still slewing, solving or correcting"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/mcp/track_here.rs
        status: new
        disposition: add
        assertion: "MCP rig: set_tracking on and here answers a success with track tracking, wanted, target id here, code Place, its place within 60″ of the pointing read before; frames stopped 6 s: the same call is an error result with the text the finder camera's last live solve is more than 5 s old, and track's state, wanted, target and ended_reason unchanged"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/mcp/push_tool.rs
        status: existing
        disposition: replace
        assertion: "set_tracking's description equals the description before 038, a space, 038's push sentence, a space and FR-010's here sentence (was: without FR-010's sentence)"
        decision: "spec.md:FR-010"
    preserved_behavior:
      - "POST /api/track without here, or with on false, answers as today: every existing Track, GoTo, run, steering, CLI and MCP test passes unchanged"
      - "a Track run asked without here holds every key as today; target keeps its type and readers; US2 adds no track.here"
      - "a here refused during a GoTo leaves Track and the GoTo as they were (the first probe's here during a GoTo started the tracker under the slew)"
      - "038's push check (track_live_pointing, edit_push) and tracking.rs are not edited"
      - "set_tracking without here, or with on false, answers as today: its schema (on required, anyway optional), its call-log lines, Watch link, activity line and setup warning, and every existing MCP test but push_tool.rs pass unchanged; push_tool.rs keeps its check with FR-010's sentence appended (owner approval 2); no other MCP tool changes"
      - "the guidance's stale rule (pushto.rs:200) and the live frame's freshness (session.rs:1903-1911) keep 5 s through LIVE_MAX_AGE_S: pushto's unit tests, freshness.rs, pushto.rs, pushto_separation.rs and setup_solving_record.rs pass unchanged (only the guidance's rule is pinned by a test, freshness.rs and pushto_separation.rs); status.rs's LIVE_FRESH_S is not edited"
    checks:
      development:
        - "cargo nextest run -p finder --test motion tracking::"
        - "cargo nextest run -p finder --test mcp tracking"
        - "cargo nextest run -p finder --test mcp track_here push_tool advisory watch_links activity"
        - "cargo nextest run -p finder --test console freshness pushto setup_solving_record"
        - "cargo nextest run -p finder --lib pushto"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/pushto.rs
      - crates/finder/src/session.rs
      - crates/finder/src/api.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/tracking/mod.rs
      - crates/finder/tests/motion/tracking/here.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/tests/mcp/main.rs
      - crates/finder/tests/mcp/track_here.rs
      - crates/finder/tests/mcp/push_tool.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US16
        disposition: merge_order
        reason: "072 depends_on_landed 062, whose US16 last changed mcp/tools.rs (39663cc2, at 0499a620)"
      - path: crates/finder/tests/mcp/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US16
        disposition: merge_order
        reason: "072 depends_on_landed 062, whose US16 last changed tests/mcp/main.rs (39663cc2, at 0499a620)"
      - path: crates/finder/tests/mcp/push_tool.rs
        other_spec: 038-track-follows-a-push
        other_story: US2
        disposition: merge_order
        reason: "072 depends_on_landed 038, whose US2 last changed push_tool.rs (5b9f8b57, at 0499a620)"
      - path: crates/finder/src/pushto.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US2
        disposition: merge_order
        reason: "072 depends_on_landed 060, whose US2 last changed pushto.rs (996ec6a0)"
      - path: crates/finder/src/session.rs
        other_spec: 063-console-pages-share-a-frame
        other_story: US16
        disposition: concurrent
        reason: "063 builds beside 072 and is not a dependency; its US16 (9ef08a0e, landed) last changed session.rs, and none of its unlanded stories writes it (063 plan.md § Project Structure); 072's US3 writes it after US2"
      - path: crates/finder/src/api.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US16
        disposition: merge_order
        reason: "072 depends_on_landed 062, whose US16 last changed api.rs (39663cc2); 069 (not on main) writes it in its US9 after 072 lands, re-anchored by the seat; 072's US3 writes it after US2"
      - path: crates/finder/README.md
        other_spec: 063-console-pages-share-a-frame
        other_story: US14
        disposition: concurrent
        reason: "063 builds beside 072 and is not a dependency; its US14 (7ad66b55, landed) last changed README.md, and none of its unlanded stories writes it; 069 (not on main) writes it in its US9 after 072 lands, re-anchored by the seat; 072's US3, then US1, write it after US2"
      - path: crates/finder/tests/motion/tracking/mod.rs
        other_spec: 039-mount-replies-in-step
        other_story: US3
        disposition: merge_order
        reason: "072 depends_on_landed 039, whose US3 last changed tracking/mod.rs (8495f0d0); 072's US3 writes it after US2"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/motion/tracking/here_view.rs
        status: new
        disposition: add
        assertion: "Track rig, no target: here answers 200 with track.here's ra and dec equal to track.target's, ra_text and dec_text equal to sky::format_ra and format_dec of them, and track.here.constellation Ori and Orion; a second here the same track.here"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/motion/tracking/here_view.rs
        status: new
        disposition: add
        assertion: "holding here 30 s, a 2 degree push: following, tracking, target id here, track.here equal to the push's place, its constellation as constellation::containing gives; the true place within 60″ of the place followed and over 1.9 degrees from the place first held for 60 s; here again: no push, target id here, track.here within 60″ of the place followed"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/motion/tracking/here_view.rs
        status: new
        disposition: add
        assertion: "M42 selected, eyepiece 3 degrees north: here holds that place (no goto, target id here, track.here over 2.9 degrees from M42); M78 selected: still here and wanted; GoTo started; here during the GoTo 409 the mount is already moving with track target M78; at the end tracking M78 with no here key"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/motion/tracking/here_view.rs
        status: new
        disposition: add
        assertion: "README: the track paragraph lists here? and writes track.here's object with ra_text and dec_text"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/motion/tracking/here_view.rs
        status: new
        disposition: add
        assertion: "run rig, a run stacking and Track tracking: here 409 an imaging run is already running; track's state, wanted, target and ended_reason unchanged; the run keeps its id and stays stacking (US2's code: passes before US3's)"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/motion/tracking/here_view.rs
        status: new
        disposition: add
        assertion: "holding here, frames stopped 6 s: track tracking; the age 409 and the upload 409 each leave track's state, wanted, target and ended_reason unchanged; 1 s later the mount not stationary (US2's code: passes before US3's)"
        decision: "spec.md:US3-S6"
    preserved_behavior:
      - "a Track run asked without here serializes no here key; target keeps its type and readers"
      - "US2's answers are unchanged: here.rs's four tests pass unchanged; pushto.rs is not edited"
      - "038's push check (track_live_pointing, edit_push) and tracking.rs are not edited; no MCP tool changes"
    checks:
      development:
        - "cargo nextest run -p finder --test motion tracking::"
        - "cargo nextest run -p finder --test mcp tracking"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/session.rs
      - crates/finder/src/api.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/tracking/mod.rs
      - crates/finder/tests/motion/tracking/here_view.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US1:
    tests:
      - path: crates/finder/tests/console/stack_save.rs
        status: new
        disposition: add
        assertion: "GET /api/imaging/stack/stack.fits with no stack and while stacking answers 404 the console holds no saved stack"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/stack_save.rs
        status: new
        disposition: add
        assertion: "after DELETE: 200, application/fits, attachment filename <id>.fits, body equal to the folder's stack.fits"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/stack_save.rs
        status: new
        disposition: add
        assertion: "README.md holds the stack.fits row after the preview.jpg row"
        decision: "spec.md:US1-S3"
    preserved_behavior:
      - "every existing test in stack_console.rs and the README sentences tests read"
      - "GET /api/imaging/stack/preview.jpg answers as before"
      - "no crate added: Cargo.toml and Cargo.lock unchanged; the file is read with tokio::fs::read"
    checks:
      development:
        - "cargo nextest run -p finder --test console stack_save stack_console"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/routes.rs
      - crates/finder/README.md
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/stack_save.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/routes.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US4
        disposition: merge_order
        reason: "072 depends_on_landed 066, whose US4 last changed routes.rs (107b9562)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 063-console-pages-share-a-frame
        other_story: US16
        disposition: concurrent
        reason: "063 builds beside 072 and is not a dependency; its US16 (9ef08a0e, landed) last changed tests/console/main.rs, and none of its unlanded stories writes it"
    open_questions: []
```
