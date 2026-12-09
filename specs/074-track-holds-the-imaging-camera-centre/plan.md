# Implementation Plan: Track Holds the Imaging Camera's Centre

**Branch**: `074-track-holds-the-imaging-camera-centre` | **Spec**: [spec.md](spec.md)

## Summary

Seven stories from the owner's grooming of 2026-12-05 and the field night of 2026-12-07,
folded with cynical review round 1. US1 applies a measured aim point within 5′ of the one
in force at once, Track on or off, and holds a farther one as 032 FR-036 does until Track
is off or a Track on starts Track again (D1); no aim change touches a push; 057's re-take
stays until the relation has measured an aim point; a centring refuses after the aim point
moved; and the finder camera's proportional correction is capped at 10″/s on the sky.
US2 replaces 015's fixed 10″ dead band with three times the finder camera's own noise,
from the median distance between successive pointings, never under two counts (D3), lets
the rate learn from every pointing while the subs do not steer, and makes the multiple a
session value. US3 turns the proportional term into a rate of a tenth of the error a
second, held at most 6 s (D4). US4 folds 061's push rule: Track's own lag at slow frames
is never read as a push. US5 judges a counted stack's exposure over its own span and keeps
`shortened` on its view (N17, D5). US6 adds distance, scatter, noise, dead zone and
tracking offset to Track's readout (R4). US7 puts distance, scatter and a shortened stack
on the page. One chain (US1 → US2 → US3 → US4), US6 after US2, and US5 and US7 beside them.

## Technical Context

- **Language**: Rust (axum, tonic), `crates/finder`; TypeScript and React in
  `crates/finder/web/src` (US7 only).
- **Gates** (`ergane.yaml` at d1b2265a, unchanged since 5e2876e9): `lint` = `cargo fmt
  --all --check`, `cargo clippy --workspace --all-targets --all-features --locked -- -D
  warnings` and the two `cargo doc` runs with `-D warnings`; `test` = the page's `npm ci`
  and build, `cargo nextest run --workspace --all-targets --all-features --locked`, `cargo
  test --workspace --locked --doc`, then the page's typecheck, `format:check`, `npm test`
  and `CI=1 npm run e2e`.
- **Storage**: the relation's mark (FR-002) is written to `session.json` only while true,
  as `aim_measured` is (`crates/finder/src/session.rs:2617-2620`); the dead zone's
  multiple is run-only.
- **Constraints**: no crate added; `Cargo.toml`, `Cargo.lock` and `proto/` unchanged; one
  MCP tool's description, arguments and refusal words change (`set_session`, approval 7);
  nothing under `crates/finder/web/dist` committed (#525).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. Track's control and the aim point change; the solve of each frame does not. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Seven existing tests are edited by owner approvals 1 to 7, each keeping its check or changing it only as D1, D3 or D4 says; no check is dropped. 032 US4-S8 (`crates/finder/tests/motion/imaging_track.rs:134-254`) passes unchanged. |
| III. Tests first, independent expectations | Oracles: the simulator's true directions, imaging truth and eyepiece pixel; the catalogue places; the PI rig's own feed-forward, axis error and median; the readout's arithmetic done in the test; the spec's literal bounds and words. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, from local sources only: a PID or filter crate and a statistics crate in `~/.cargo/registry` (none: no `pid`, `statrs`, `adskalman`), and the loop's practice in `docs/research/2026-10-21-pointing-model-and-tracking.md` § Closed loop (Wallace 2002; PHD2's guide algorithms: "proportional gain 0.5–0.8 with a deadband, plus a slow integral", and "finder-to-tube flexure limits imaging-grade guiding"). `reference-solutions/` holds cedar only. Taken: the practice, not a crate: a dead zone sized from measured noise, as PHD2 sizes its minimum move, a slow integral, and the flexure measured by the relation every sub. A median of a few dozen numbers is a sort the tracker can do; no crate removes code. |

## Project Structure

```text
crates/finder/src/session.rs                          US1 (5′ gate, Track-on applies a held aim, relation mark, aim change time), US2 (dead zone value, aim-change report), US4 (push rule), US6 (readout)
crates/finder/src/tracking.rs                         US1 (cap), US2 (median noise, dead zone, integral, floor), US3 (trim, hold), US4 (travel, untaken play), US5 (limit over a span)
crates/finder/src/centre.rs                           US1 (refusal after the aim point moved; AGE_S doc)
crates/finder/src/imaging/run/console.rs              US1 (the repoint's comment)
crates/finder/src/mcp/tools.rs                        US2 (set_session)
crates/finder/src/imaging/steering.rs                 US5 (span)
crates/finder/src/imaging/stack/service.rs            US5 (span, shortened)
crates/finder/src/api.rs                              US6 (module paragraph)
crates/finder/README.md                               US1 to US6
GLOSSARY.md                                           US1 (Centring), US4 (Followed push)
crates/finder/tests/motion/aim_held.rs                US1 new (ten tests); motion/main.rs its mod line
crates/finder/tests/motion/centre_aim.rs              US1 (approvals 1, 2)
crates/finder/tests/motion/tracking/pi_loop.rs        US2 (five tests; approvals 3, 4), US3 (four tests; approval 5)
crates/finder/tests/motion/steering_claim.rs          US2 (approval 6)
crates/finder/tests/mcp/session_rotation.rs           US2 (approval 7)
crates/finder/tests/mcp/session_tools.rs              US2 (approval 7)
crates/finder/tests/motion/dead_zone.rs               US2 new (four tests); motion/main.rs its mod line
crates/finder/tests/motion/tracking/trim.rs           US3 new (two tests); tracking/mod.rs its mod line
crates/finder/tests/motion/tracking/cadence.rs        US4 new (six tests and the cadence rig); tracking/mod.rs its mod line
crates/finder/tests/motion/steering_stack.rs          US5 (four tests)
crates/finder/tests/motion/steering_cap.rs            US5 (one test)
crates/finder/tests/motion/tracking/routes.rs         US6 (four tests)
crates/finder/web/src/api.ts                          US7 (types)
crates/finder/web/src/components/TrackControl.tsx     US7 (two rows)
crates/finder/web/src/components/StackBlock.tsx       US7 (shortened line)
crates/finder/web/src/components/TrackHoldsCentre.test.tsx US7 new (three tests)
```

## Interfaces

### The aim point (US1)

- `session.rs`, `set_measured_aim` (`crates/finder/src/session.rs:2293-2313`): with Track
  off, as today. With Track on (`track_on`), the angle between the new aim pixel and the
  aim point in force, both unprojected through the latest live pointing's frame
  (`values.pointing`'s `frame`, `Frame::unproject`), decides: within `PUSH_THRESHOLD_DEG`
  it applies as with Track off and drops `held_aim`; farther, or with no live pointing,
  it sets `held_aim` as today (`crates/finder/src/session.rs:2296-2299`). It never touches
  `check_armed` or the push. Applying sets `aim_from_relation` true (below) and
  `aim_changed_at` to the console time. `PUSH_THRESHOLD_DEG` is `pub(crate)` since 073
  (`crates/finder/src/session.rs:138`), whose restart reads it too. `track_on`
  (`crates/finder/src/session.rs:383-397`) is true while the tracker reads `restarting`
  (073), so on `main` every measured aim point is held during a restart; what this gate
  does then is § Where B and A touch the same code, place 8 (accepted by the owner on
  2026-12-09; the README sentence below).
- `session.rs`, a held aim point at Track on: `start_tracking` (`crates/finder/src/session.rs:1295`),
  after the no-op return (`crates/finder/src/session.rs:1320-1337`) and before it stops the
  old tracker, applies a `held_aim` as `record_exposed_pointing`'s Track-off branch does
  (`crates/finder/src/session.rs:2078-2091`), so the GoTo or the tracker it starts plans at
  the new aim point. The Track-off application stays as it is.
- `session.rs`, the relation's mark: `Values::aim_from_relation: bool` beside
  `aim_measured` (`crates/finder/src/session.rs:887-889`), stored as `aim_measured` is
  (written only while true, read as true only with an aim point,
  `crates/finder/src/session.rs:2617-2620`, `crates/finder/src/session.rs:2666-2668`).
  `set_measured_aim`'s application and the held one set it; `set_aim` (a tap, a reset,
  Forget aim point) clears it; the centring's re-take leaves it false. In
  `record_exposed_pointing`, the centring block (`crates/finder/src/session.rs:2096-2140`)
  reads `values.aim_from_relation` before it borrows the run: when true it clears
  `run.centred` and sets nothing. `Values::aim_changed_at: Option<f64>` (run-only) is set by
  every change of `aim` (a tap, a reset, a measured aim applied, a re-take), with
  `Session::aim_changed_at()` to read it.
- `centre.rs`: after the steady check (`crates/finder/src/centre.rs:152-157`), `if
  session.aim_changed_at().is_some_and(|at| at > start)` answers 409 with `the aim point
  moved after imaging frame {N}: take another and solve it`. `AGE_S`'s doc
  (`crates/finder/src/centre.rs:20-23`): "…and, while the relation has measured no aim
  point, the finder camera's first solve within it after a centring takes the aim point
  from the place Track holds."
- `tracking.rs`: `const CORRECTION_LIMIT_ARCSEC_PER_S: f64 = 10.0;` (doc: the fastest the
  finder camera's proportional correction may move the telescope on the sky). In
  `Shared::pointing`'s finder camera's branch (`crates/finder/src/tracking.rs:791-807`),
  once `proportional` is set (not the lapsed step), with `elevation` from
  `self.axis_frame`, the sky vector `[proportional[0] * elevation.cos(), proportional[1]]`,
  when longer than the limit, scales both axes by limit over length.
- `crates/finder/src/imaging/run/console.rs:269-271`'s comment: "A measured aim point
  more than 5′ from the one in force is still held while Track is on: the first live
  pointing with Track off applies it before Track decides whether another GoTo is
  needed."
- README, `### The measured aim point`: the sentence at `crates/finder/README.md:1383-1385`
  becomes: "A measured aim point within 5′ of the one in force is in force from the next
  live solve, Track on or off; with Track on, Track then brings the target to it
  gradually, at no more than 10″/s on the sky, and a push by hand is read as before. One
  farther away waits while Track is on, shown as `relation.held`, until the first live
  solve after Track is off or a Track on that starts Track again, the page's Recenter; a
  restart forgets a held one. If the mount faults while Track is still bringing the target
  to a newly measured aim point, or an aim point is measured while Track restarts, the
  restart can take that move for a push and hold where the telescope points; the page's
  Recenter brings the target back." In `## Centring from an imaging solve`, the sentence at
  `crates/finder/README.md:1044-1046` becomes, keeping the words
  `crates/finder/tests/mcp/centre.rs:380-388` pins (`A centring is never a sync.` before
  it, and its own start): "The finder camera's first solve within a minute after it takes
  the aim point from the place centred while the relation has measured no aim point, so
  Track holds the target where the centring put it, and a later GoTo lands there too;
  once the relation has measured one, the centring leaves it as it is, and Track corrects
  a step that fell short at the measured centre. A centring is refused with `the aim
  point moved after imaging frame N: take another and solve it` when the aim point
  changed after that frame began." The field checklist's
  `crates/finder/README.md:2383-2385`: "…: a newly measured aim point more than 5′ from
  the one in force waits until Track is off."
- `GLOSSARY.md`'s **Centring from an imaging solve** (`GLOSSARY.md:310`) keeps its words,
  which `crates/finder/tests/mcp/centre.rs:399-404` pins from the entry's start, and gains
  after them, on the same line before its `_Avoid_` line: "Once the relation has measured
  the aim point, a centring leaves it as it is."

### The dead zone (US2)

- `tracking.rs`: `DEADBAND_ARCSEC` (`crates/finder/src/tracking.rs:42`) is renamed
  `SETTLE_BAND_ARCSEC` (doc: the backlash measurement's settled band) and used only in
  `settle` (`crates/finder/src/tracking.rs:1272-1273`). New: `pub const DEAD_ZONE: f64 =
  3.0` (the default multiple), `const NOISE_PAIRS: usize = 5`, `const NOISE_GAP_S: f64 =
  10.0`, and `pub(crate) fn dead_zone_floor_arcsec(counts: [u32; 2]) -> f64` (2 ×
  1,296,000 over the smaller of the two), each with its doc comment and the floor with a
  unit test (US2-S6). `Shared` gains `dead_zone: Mutex<f64>` (`DEAD_ZONE` in
  `Tracker::new`); `Tracker::set_dead_zone(&self, multiple)` stores it;
  `Tracker::aim_moved(&self)` clears `state.samples`. `State`
  (`crates/finder/src/tracking.rs:112-130`) gains `noise_arcsec: Option<f64>` and
  `dead_zone_arcsec: f64` (doc comments; `None` and `0.0` by default, so after a start or
  a restart `dead_zone_arcsec` reads 0.0 until the finder camera's first pointing writes
  it, and US6's readout shows it as it is), with their defaults in `impl Default for State`
  (`crates/finder/src/tracking.rs:131-143`, beside 073's `ended_detail: None`): every
  start (`crates/finder/src/tracking.rs:333-347`) and 073's restart
  (`crates/finder/src/tracking.rs:2039-2053`) rebuild `State` from `..State::default()`,
  so both reset at each. `Shared` (`crates/finder/src/tracking.rs:218-229`) keeps
  `dead_zone` through a restart.
- `Shared::pointing`, the finder camera's branch: first the noise, from `state.samples`
  (the last 60 s, already kept, cleared by `forget` and `aim_moved`) and this pointing:
  the distances of successive samples with `0 < dt <= NOISE_GAP_S`, their median divided
  by `2.0 * 2f64.ln().sqrt()` when there are `NOISE_PAIRS` or more, else `None`; the dead
  zone the larger of multiple × noise and `dead_zone_floor_arcsec(control.counts)`; both
  written to `state`. Then `axis_error` for every pointing; the proportional term and the
  lapsed step only when `east.hypot(north) >= dead_zone`; the integral,
  `-PROPORTIONAL_GAIN * axis_error[i] / INTEGRAL_TIME_S` clamped to `OFFSET_LIMIT`, for
  every pointing with `elapsed > 0`, except under `lapsed && steady`. The branch runs only
  while the subs do not steer (`crates/finder/src/tracking.rs:773`), as today, and after
  073's `restarting` return (`crates/finder/src/tracking.rs:749-758`), which keeps a
  restarting pointing out of the loop and out of `state.samples` (pushed at
  `crates/finder/src/tracking.rs:810-815`).
- `session.rs`: `SessionEdit` (`crates/finder/src/session.rs:568-590`) gains `dead_zone:
  Option<f64>` (`present_number`), checked 1 to 10 in `edited`
  (`crates/finder/src/session.rs:2438-2480`) with `dead_zone must be a number from 1 to
  10`; `Values::dead_zone: f64` beside `min_alt_deg` (`crates/finder/src/session.rs:879`),
  `tracking::DEAD_ZONE` by default, never written to `session.json`; the view carries
  `dead_zone` only while it is not 3. `Session::edit` hands a new one to the running
  tracker as it hands `min_alt_deg` (`crates/finder/src/session.rs:2361-2366`);
  `begin_tracking` calls `tracker.set_dead_zone(…)` right after the tracker is built as
  `Arc::new(Tracker::new(…).with_journal(…))` (`crates/finder/src/session.rs:1460-1469`):
  073's `with_journal` takes the tracker by value before the `Arc`
  (`crates/finder/src/tracking.rs:277-282`), and `set_dead_zone` takes `&self` after it. Every change of the aim point in force while
  a tracker runs (`set_aim`, an applied measured aim, a held one applied, a re-take) calls
  `tracker.aim_moved()`.
- `mcp/tools.rs`: `SessionArguments` (`crates/finder/src/mcp/tools.rs:176-179`) gains
  `dead_zone: Option<f64>`; the description: "Change only the observing session's site,
  minimum altitude, target and the finder camera's dead zone (dead_zone, 1 to 10 times its
  noise, 3 unless set). The site cannot change while a mount is connected."; the refusal
  (`crates/finder/src/mcp/tools.rs:967`): `set_session changes only site, min_alt_deg,
  dead_zone and target`.
- README: the `PUT /api/session` row (`crates/finder/README.md:456`) adds `dead_zone?`
  (1 to 10, run-only); the Track section gains after `crates/finder/README.md:549`: "Track
  corrects from the finder camera's live pointings outside a dead zone: three times the
  finder camera's frame-to-frame noise over the last minute, read from the median
  distance between successive pointings, never under two counts of the mount's coarser
  axis. Inside it no correction is made, but the rate Track adds to each axis still
  learns from every pointing while the subs do not steer, 0.6/60 of its error, held to
  5 % of the sidereal rate. The multiple is the session's `dead_zone`, 3 unless set by
  `PUT /api/session` or MCP's `set_session` (1 to 10); a restart restores 3."

### The trim (US3)

- `tracking.rs`: `const TRIM_SHARE_PER_S: f64 = 0.1;` and `const TRIM_HOLD_S: f64 = 6.0;`
  (docs: a tenth of the error a second, held at most 6 s, so a pointing moves the
  telescope by at most 0.6 of its error). Outside the dead zone, `proportional[i] =
  -TRIM_SHARE_PER_S * axis_error[i]`, held to `time + interval.min(TRIM_HOLD_S)`, then US1's
  cap. The lapsed step keeps `-PROPORTIONAL_GAIN * axis_error[i]`. `forget`
  (`crates/finder/src/tracking.rs:2085-2095`) already clears the samples the noise is read
  from; its doc says so.
- README, after US2's paragraph: "Outside the dead zone Track takes the error out as a
  rate, a tenth of the error each second, held until the next pointing and at most 6 s,
  so no pointing moves the telescope by more than 0.6 of its error, at no more than
  10″/s on the sky plus the rate it learned, and never as a pulse; a followed push keeps
  the rate it learned."

### The push check (US4, from 061)

- 061's plan § Interfaces (`session.rs` and `tracking.rs`, branch `specs/061-draft`
  13f1058d), re-read at d1b2265a: `SKY_ARCSEC_PER_S`; `TrackRun::seen`, started `None`
  where the Track run is made and kept only with it; in `track_live_pointing`
  (`crates/finder/src/session.rs:1527-1703`), after Step 1 and 073's `restarting` branch
  (`crates/finder/src/session.rs:1577-1592`, which returns) and before Step 2, `play =
  tracker.untaken_play_deg()`, `lags` from `seen`, and `seen` written only when the
  tracker's `checks_push` is true (`crates/finder/src/tracking.rs:389-393`, never while
  `restarting`); Step 6 gains a first arm, `Push::None | Push::Following { .. } if lags`,
  that hands the error over scaled down to 5′ and does nothing else. `tracking.rs`:
  `Travel { degrees, sign, sent }` with `add` and `send`; `Control::travel: [Travel; 2]`
  (`Control`, `crates/finder/src/tracking.rs:145-194`, whose `Default` every start and
  073's restart build from, so `travel` starts empty at both with no line of its own);
  `Shared::sent(i, rate)` right before every `rate_axis`, each now inside 073's bounded
  `self.call(…)` (the rate loop's, `crates/finder/src/tracking.rs:1920-1928`, and
  `serve_gaps`' pulse and return, `crates/finder/src/tracking.rs:1430-1447`); a send that
  fails and that 073's ride-out passes over (`continue 'turn`, at most 3 s) still counts;
  `0.0` before `take_up`'s and the measurement's `self.stop_axis` (a method since 073,
  `crates/finder/src/tracking.rs:1658`, `crates/finder/src/tracking.rs:1665`,
  `crates/finder/src/tracking.rs:1862`) and before a step's `self.call(client.stop_all())`
  (`crates/finder/src/tracking.rs:1590`); after `take_up`'s pulse, the whole play its way;
  after a step, each axis's two legs; the keyhole resets `travel`;
  `Tracker::untaken_play_deg() -> [Option<f64>; 2]`.
- README, the push paragraph's first sentence (`crates/finder/README.md:542-544`) gives way
  to these sentences, word for word (FR-018):
  1. "While Track is tracking, a live pointing more than 5′ from the place Track holds is
     a push by hand when its distance from that place also grew, since the last live
     pointing the check read, by more than the larger of 15.041″ a second times the time
     between the two, at most 5′, and the play the mount's gears took up between the
     two, plus 1′: it is not corrected, and the pointing model's next sync is marked as a
     slip."
  2. "A telescope that stands still falls behind the sky no faster than that, and a
     take-up of its gears' play moves it by no more than that play, so lesser growth, as
     at Track's start, is Track's own lag: it is corrected, at most 5′ of it at each
     pointing, and no push or slip is read."
  3. "The play taken up is what Track drove each axis one way into its measured backlash
     since Track began or the axis last reversed, and none while either axis's backlash
     is not yet measured."
  4. "A push by hand made while no frame solved is followed from where the telescope is
     when a frame solves again, and Track on again, the page's Recenter, sends the
     telescope back to the target."
  5. "While no frame solves for 20 s or more, a push whose distance grew no more than 6′
     is corrected as Track's own lag, and so, while the gears still take up their play,
     is one no larger than the play they take up meanwhile."
  6. "On the simulator, Track holds with the finder camera's frames solved up to 8 s
     apart."
- `GLOSSARY.md`'s **Followed push** (`GLOSSARY.md:108`), word for word (FR-019): "A push
  by hand of more than the push threshold while Track is on, whose distance from the
  place Track holds grew by more than a telescope standing still falls behind the sky,
  at most 5′, and by more than the play the mount's gears took up meanwhile, after which
  Track holds the place the telescope was left at until the observer turns Track on for
  the target again. For a planet, that place moves on with the planet."

### The stack's span (US5)

- `imaging/steering.rs`: `Steered` gains `fn longest_exposure_over_s(&self, turn_rad:
  f64, span_s: f64) -> Option<f64> { self.longest_exposure_ahead_s(turn_rad) }`, so every
  test's scripted tracker builds as today. `State::span_s: Option<f64>` (beside 073's
  `paused` and `session`, `crates/finder/src/imaging/steering.rs:268-269`);
  `Steering::set_span(&self, span_s: Option<f64>)`; `release`
  (`crates/finder/src/imaging/steering.rs:677-695`) clears it beside 073's
  `state.paused = None`. The first decision
  (`crates/finder/src/imaging/steering.rs:505-513`, after 073's `wait_for_track` at the
  loop's top and after the gap) asks `longest_exposure_over_s(turn, span)` with a span,
  `longest_exposure_ahead_s` without. `would_take_s` keeps the hour ahead.
- `tracking.rs`: `exposure_limit(turn_rad, span_s)` (`crates/finder/src/tracking.rs:640-670`)
  samples now, each whole minute up to `span_s` and `span_s` itself;
  `longest_exposure_s` is `span_s` 0, `longest_exposure_ahead_s` `LIMIT_AHEAD_S`, and the
  `Steered` impl (`crates/finder/src/tracking.rs:689-726`) answers
  `longest_exposure_over_s`.
- `imaging/stack/service.rs`: `take_subs` (`crates/finder/src/imaging/stack/service.rs:815-878`),
  after `steering.hold()` (`crates/finder/src/imaging/stack/service.rs:831`, which 073's
  `steering.set_session(…)` precedes), calls `steering.set_span(subs.map(|n| f64::from(n) *
  wanted_s))`; at the first `go`, when `go.limited`, sets the run's view `shortened`.
  `StackView` gains `shortened: Option<Shortened>` (`asked_s`, `taken_s`,
  `skip_serializing_if` none) beside 073's `paused`
  (`crates/finder/src/imaging/stack/service.rs:184-186`), and the view's constructor
  `shortened: None` beside its `paused: None`
  (`crates/finder/src/imaging/stack/service.rs:477-478`). `Stacker::view` sets `paused`
  only while stacking (`crates/finder/src/imaging/stack/service.rs:644-655`);
  `shortened` lives in the run's stored view, so it stays after the end.
- README, `### The longest exposure a stack keeps to` (`crates/finder/README.md:2084-2086`):
  "A stack's subs are held to the longest exposure over the field rotation of the stack's
  own span, its count of subs times the exposure asked, or of the hour ahead for a stack
  with no count, at the steering's corner smear …"; and after the paragraph: "When the
  steering shortens the subs, the stack's view carries `shortened`,
  `{"asked_s":…,"taken_s":…}`, to the stack's end and after it."

### The readout (US6)

- `session.rs`: `TrackingReadout` (`crates/finder/src/session.rs:128-136`) gains
  `distance_arcsec: f64`, `scatter_arcsec: f64`, `noise_arcsec: Option<f64>`
  (`skip_serializing_if` none), `dead_zone_arcsec: f64` and `tracking_offset: [f64; 2]`,
  each with a doc comment; `TrackRun::view`'s readout block
  (`crates/finder/src/session.rs:305-351`) computes the mean and the RMS about it from the
  same 60 s samples as `rms_arcsec`, and copies the rest from the tracker's state. The
  readout is present whenever the tracker is not `off`, 073's `restarting` included;
  073's `ended_detail` is filled outside that block (`crates/finder/src/session.rs:371`).
- `api.rs`'s module paragraph (`crates/finder/src/api.rs:46-52`, its readout sentence
  at `crates/finder/src/api.rs:49-52`) and the README's Track paragraph's readout sentence
  (`crates/finder/README.md:586-589`, after 073's restart sentences) add, leaving each
  `track: {…}` line as 073 left it (`crates/finder/src/api.rs:46-47`,
  `crates/finder/README.md:565`, which `crates/finder/tests/motion/tracking/here_view.rs:203-205`
  and `crates/finder/tests/motion/tracking/faults.rs:183-188` pin word for word): "`distance_arcsec`, the length of
  their mean, and `scatter_arcsec`, their RMS about it, so a steady offset reads as
  distance and not as scatter; `noise_arcsec`, the finder camera's frame-to-frame noise,
  once measured; `dead_zone_arcsec`; and `tracking_offset`, the rate Track adds to each
  of the mount's two axes, in arcseconds a second".

### The page (US7)

- `api.ts`: `SessionTrack`'s `readout` type (`crates/finder/web/src/api.ts:411-415`,
  below 073's `restarting` state and `ended_detail`) gains optional `distance_arcsec`,
  `scatter_arcsec`, `noise_arcsec`, `dead_zone_arcsec` and `tracking_offset`; `StackView`
  gains optional `shortened: { asked_s: number; taken_s: number }` beside 073's `paused`
  (`crates/finder/web/src/api.ts:712-713`).
- `TrackControl.tsx`'s `TrackReadout` (`crates/finder/web/src/components/TrackControl.tsx:126-150`):
  after the RMS row (`crates/finder/web/src/components/TrackControl.tsx:134-137`),
  `Distance (last minute)` and `Scatter (last minute)` with `toFixed(1)` and `″`, each only
  when its key is present. 073's restart and ending lines are in `TrackControl` itself
  (`crates/finder/web/src/components/TrackControl.tsx:48-60`) and stay as they are.
- `StackBlock.tsx`: `Subs {taken} s, shorter than the {asked} s asked, to keep corner
  stars round` in a quiet paragraph while `shortened` is present (numbers as JavaScript
  prints them), beside 073's `paused` line
  (`crates/finder/web/src/components/StackBlock.tsx:106`).
- The solve block's held line (`crates/finder/web/src/components/ImagingSolveBlock.tsx:65`)
  stays: a measured aim point more than 5′ away is still held.

## What was read and measured, and what was not run

- Read at 17760f7a: every file in § Project Structure, their tests named in § Shapes, the
  specs 015, 032, 036, 038, 057, 061 (branch `specs/061-draft` 13f1058d), 072 and 073's
  draft (branch `specs/073-draft` 4e53828a). Re-read at d1b2265a (2026-12-09), with 073
  landed: every cite here, 073's spec and its six story merges (c2493dba, 852ca657,
  36677e02, b05f4da2, 1ef6741f, d1b2265a), the tests 073 added or edited
  (`crates/finder/tests/motion/tracking/restart.rs`, `crates/finder/tests/motion/tracking/faults.rs`,
  `crates/finder/tests/motion/track_pause.rs`, `crates/finder/tests/motion/tracking/here_view.rs`,
  `crates/finder/tests/motion/tracking/tracker.rs`, `crates/finder/tests/motion/imaging_run.rs`,
  `crates/finder/tests/motion/imaging_run_stack.rs`, `crates/finder/tests/layout/main.rs`),
  and every test that pins a README, glossary or `api.rs` string or a file list against
  the text and files the stories write.
- Measured (the seat's scratch `probes/074/scratch`, outside the repository): the finder
  camera's frame-to-frame noise and the aim offsets from the field night's 1 Hz and minute
  logs; N18 and N17 from the minute log (spec.md § Clarifications).
- Models, not field data (`probes/074/scratch/sim`, `probes/074/fold`, the review's
  `probes/074/review-r1`): a variant of `tools/loopsim.py` for D3 and D4; for finding 7, a
  2-D model of `crates/finder/tests/motion/tracking/night.rs:346-353`'s run (dec 20°
  transiting at 70°, the mount 1 % fast, the altitude play measured and taken up before
  the reversal, σ 3″ every 2 s) and its keyhole exit (the offset reset, a landing error
  E0, recovery to 60″ within 30 s), each for 015, D4 (a) held at most 6 s and D4 (b) held
  at most 3 s. Peaks through the reversal (bound 30″, worst of 8 seeds): 015 9.3″, (a)
  8.6″, (b) 9.6″. Keyhole recovery to 60″: E0 150″ in 9.7 s (a) and 9.1 s (b), E0 300″
  in 23.1 s and 22.5 s (015 3.6 s), the error at 30 s 34.8″ and 35.3″ (bound 60″).
  Solved pointings 30 s apart: 0.80″ (a) and 0.83″ (b) RMS, 60 s 1.15″ and 1.16″ (015
  6.3″, its band). A 240″ aim move with the pairs cleared, at the simulator's 0.2 s frames:
  (a) 2.9″ at 45 s and 1.7″ at 60 s, (b) 0.5″ and 0.3″; at 1.7 s frames (a) 10.2″ at 45 s.
- Not run: no build, no test. Every "passes unchanged" below rests on reading.

## Shapes that existing tests pin

- **015's PI tests** (`crates/finder/tests/motion/tracking/pi_loop.rs`): the dead band
  and the integral in it (approvals 3 and 4), the proportional law (approval 5). Read to
  pass unchanged: `one_percent_fast_mount_drifts_open_loop_and_holds_with_finder_corrections`
  (≤ 20″ RMS; 3″ noise gives a 9″ dead zone, the integral learns the 1 %),
  `rendered_solves_and_noisy_truth_apply_corrections_and_agree_within_five_arcseconds`
  (both feeds under one law; the review's model 2.5″),
  `solves_at_the_five_second_cadence_hold_the_design_rate_error` (a tenth a second over
  5 s moves half an error a pointing), and `pi_rotates_…`'s integral line (20″ at 2 s is
  6″/s under US1's cap, so US1 and US2 leave it as it is).
- **036's lapse tests** (`crates/finder/tests/motion/steering_claim.rs`): the lapsed step
  keeps 0.6 and its own gap pulse; the offset stays as the subs left it (FR-009's
  exception), so `crates/finder/tests/motion/steering_claim.rs:442-448` and
  `crates/finder/tests/motion/steering_claim.rs:712-731` read as today;
  `crates/finder/tests/motion/steering_claim.rs:702` takes approval 6.
- **036's cap and route tests** (`crates/finder/tests/console/steering_cap.rs`,
  `crates/finder/tests/motion/steering_cap.rs`, `crates/finder/tests/mcp/steering.rs`):
  the steering keeps its four settings; scripted trackers keep the default
  `longest_exposure_over_s`; unchanged.
- **032 US4-S8** (`crates/finder/tests/motion/imaging_track.rs:134-254`): its aim moves
  about 3800″, over 5′, so it is held as today and the test, its header
  (`crates/finder/tests/motion/imaging_track.rs:1-6`) and its doc
  (`crates/finder/tests/motion/imaging_track.rs:126-132`) read as today.
- **057** (`crates/finder/tests/motion/centre_aim.rs`): approvals 1 and 2.
  `crates/finder/tests/motion/centre_aim.rs:77-92` (an expired centring) reads the same:
  its second solve, with the frames running, measures the aim point, whose
  `source` is what it asserts, and the centring after it is refused (FR-004) without
  changing that. Every other centring test (`crates/finder/tests/motion/centre.rs`,
  `crates/finder/tests/motion/centre_tap.rs`, `crates/finder/tests/motion/centre_run.rs`,
  `crates/finder/tests/mcp/centre.rs`) stops the frames before its solve, so no reading is
  taken (a reading needs a live solve inside the exposure,
  `crates/finder/src/imaging/relation.rs:296-303`) and no centring is refused.
- **The session tools** (`crates/finder/tests/mcp/session_tools.rs`,
  `crates/finder/tests/mcp/session_rotation.rs`): approval 7; a fresh session's body has
  no `dead_zone` key (3).
- **The backlash measurement** (`crates/finder/tests/motion/tracking/backlash.rs`) keeps
  its 10″ band under its new name; the review's model of its unmeasured reversal gives
  25.3″ against its 60″ bound.
- **The tracking night and keyhole tests** (`crates/finder/tests/motion/tracking/night.rs:346-396`,
  `crates/finder/tests/motion/tracking/keyhole.rs:326-509`): the fold's model above.
- **038's push tests** (`crates/finder/tests/motion/tracking/push.rs`,
  `crates/finder/tests/motion/tracking/push_back.rs`): read by 061 under its rule (28 of
  28 there); their Recenter is a GoTo; no aim change happens in them.
- **The page**: `Tracking error (RMS, last minute)` keeps its row; the recorded fixture
  carries none of the new keys, so `TrackControl.test.tsx`, `ObserveMoreTrack.test.tsx`
  and `e2e/tracking.spec.ts` read as today; `ImagingSolveBlock.test.tsx` is untouched.
  Night mode: the new text uses the readout's and the block's existing classes;
  `e2e/tracking.spec.ts`'s night check covers the region.
- **Words and lists the docs tests pin** (re-read at d1b2265a). `crates/finder/tests/mcp/centre.rs:380-388`
  wants the centring section to hold `A centring is never a sync.` and `The finder
  camera's first solve within a minute after it takes the aim point`, and
  `crates/finder/tests/mcp/centre.rs:399-404` the glossary's **Centring from an imaging
  solve** entry to start with its words today: US1's README and glossary words keep both
  (§ The aim point). `crates/finder/tests/console/imaging_run_docs.rs` wants the field
  checklist's eighteen numbered steps and `corner` in step 8: US1's checklist words keep
  them. `crates/finder/tests/mcp/planets.rs:149-152` wants `For a planet, that place moves
  on with the planet.`: US4's glossary sentence keeps it. The `track: {…}` line
  (`crates/finder/tests/motion/tracking/here_view.rs:203-205`,
  `crates/finder/tests/motion/tracking/faults.rs:183-188`, word for word on one line) is
  changed by no story, and the Track paragraph keeps `restarting` and 073's two journal
  forms (`crates/finder/tests/motion/tracking/restart.rs:319-335`). The support files'
  list (`crates/finder/tests/layout/main.rs:121-137`) gains nothing; each new module is a
  `mod name;` line, as `crates/finder/tests/layout/main.rs:139-158` wants.
- **073's tests** (`crates/finder/tests/motion/tracking/restart.rs`,
  `crates/finder/tests/motion/tracking/faults.rs`, `crates/finder/tests/motion/track_pause.rs`,
  `crates/finder/tests/motion/tracking/tracker.rs`): read to pass unchanged. Their pushes
  are 2°, far past any lag; `crates/finder/tests/motion/track_pause.rs:90-94` sets the aim
  point at the true eyepiece pixel, so no reading there moves it more than 032's 1.5 px;
  the steering's `with_track` keeps every scripted steering source, the span rig's
  included, from waiting on Track. The loop's bounds there are in § Risks.

## Where B and A touch the same code

073 (A) landed in full at d1b2265a (its story merges c2493dba, 852ca657, 36677e02,
b05f4da2, 1ef6741f and d1b2265a). What `main` holds at each place, and where this spec's
edits go:

1. `tracking.rs` `Shared::pointing` (`crates/finder/src/tracking.rs:729-818`): A's
   `restarting` branch (`crates/finder/src/tracking.rs:749-758`) keeps the pointing as
   `Control::restart_pointing` and returns before the nudge's quiet window, the keyhole and
   the finder camera's branch, so a restarting tracker corrects nothing and records no
   sample. US1's cap, US2's noise, dead zone and integral and US3's trim go in the finder
   camera's branch (`if control.subs.is_none()`, `crates/finder/src/tracking.rs:773-808`),
   after that return.
2. `tracking.rs` `State` (`crates/finder/src/tracking.rs:112-130`) and `impl Default for
   State` (`crates/finder/src/tracking.rs:131-143`): A added `ended_detail`
   (`crates/finder/src/tracking.rs:118-119`, its default at
   `crates/finder/src/tracking.rs:136`). US2's `noise_arcsec` and `dead_zone_arcsec` go in
   the struct and in `Default`: every start (`crates/finder/src/tracking.rs:333-347`) and
   A's restart (`crates/finder/src/tracking.rs:2039-2053`) build `State` from
   `..State::default()`.
3. `tracking.rs` `Control` (`crates/finder/src/tracking.rs:145-194`): A added
   `restart_pointing` (`crates/finder/src/tracking.rs:155-156`), `trouble` and
   `trouble_since` (`crates/finder/src/tracking.rs:170-171`), which `end`
   (`crates/finder/src/tracking.rs:859-899`) clears. US4 adds `travel: [Travel; 2]`; `end`
   need not clear it, since a start and A's restart rebuild `Control` from
   `..Control::default()`.
4. `tracking.rs` mount calls: A bounds each in `Shared::call`
   (`crates/finder/src/tracking.rs:901-929`: 1 s, then `link_lost`, or `mount_error` with the
   node's words) and lets the once-a-second turn ride out up to 3 s of failed calls
   (`Shared::ride_out`, `crates/finder/src/tracking.rs:931-948`; `continue 'turn` at
   `crates/finder/src/tracking.rs:1757`, `crates/finder/src/tracking.rs:1899` and
   `crates/finder/src/tracking.rs:1927`). US4's `self.sent(i, rate)` goes right before each
   `self.call(…rate_axis…)` it counts (`crates/finder/src/tracking.rs:1923`,
   `crates/finder/src/tracking.rs:1432`, `crates/finder/src/tracking.rs:1444`), and
   `self.sent(i, 0.0)` before `self.stop_axis` (a method since A,
   `crates/finder/src/tracking.rs:1628-1637`, called at `crates/finder/src/tracking.rs:1658`,
   `crates/finder/src/tracking.rs:1665` and `crates/finder/src/tracking.rs:1862`) and before
   `step`'s `self.call(client.stop_all())` (`crates/finder/src/tracking.rs:1590`).
5. `tracking.rs` the start's `Control` (`crates/finder/src/tracking.rs:333-347`) and A's
   restart (`Shared::restart`, `crates/finder/src/tracking.rs:1959-2074`): US4's `travel`
   starts at its default in both, with no line in either; US2's multiple lives in `Shared`
   (`crates/finder/src/tracking.rs:218-229`, beside A's `journal`), which a restart keeps.
6. `session.rs` `begin_tracking` (`crates/finder/src/session.rs:1439`): A builds
   `Arc::new(Tracker::new(…).with_journal(…))` (`crates/finder/src/session.rs:1460-1469`).
   US2's `tracker.set_dead_zone(…)` follows the `Arc`.
7. `session.rs` `track_live_pointing` (`crates/finder/src/session.rs:1527-1703`): A's
   `restarting` branch (`crates/finder/src/session.rs:1577-1592`) hands every pointing over,
   marks one more than 5′ from the place held `Following`, with no slip, and returns; the
   run's `check_armed` is cleared whenever the tracker is not tracking
   (`crates/finder/src/session.rs:1551-1553`). US4's `play`, `lags` and `seen` go after A's
   branch and before Step 2; `seen` is written only while `checks_push` is true
   (`crates/finder/src/tracking.rs:389-393`), which `restarting` never is, so after a
   restart `seen` is the last pointing before the fault.
8. **A's restart and an aim move within 5′ (accepted: the owner, 2026-12-09).** On
   `main`, `set_measured_aim` holds every measured aim point while Track is on, `restarting`
   included (`track_on`, `crates/finder/src/session.rs:383-397`), so no aim change happens
   during a restart; the restart follows its latest pointing when that lies more than 5′
   from the place held (`crates/finder/src/tracking.rs:2028-2037`). While it restarts the
   mount is stopped, so the pointing falls behind by up to the sidereal rate for up to
   10 s. Under US1 a measured aim point within 5′ applies while Track is on, `restarting`
   included, and Track brings the target to it at 10″/s: a move made during a restart, or
   one still being reached at the fault, adds to that lag and can carry the restart's
   pointing past 5′, and the restart then holds where the telescope was left, not the
   target. The owner accepted it on 2026-12-09: US1's README sentence in `### The measured
   aim point` says so and that the page's Recenter brings the target back (§ The aim point
   (US1)); no code changes for it. Not taken: holding a measured aim point while the
   tracker reads `restarting` (covers a move during a restart only) and reading a
   restart's pointing by US4's growth rule (covers one still being reached only, and
   changes 073's landed restart rule). Waiting for a pointing after the latest
   `aim_changed_at` does not help: such a pointing carries the move.
9. `session.rs` `TrackView` (`crates/finder/src/session.rs:187-210`) and `TrackingReadout`
   (`crates/finder/src/session.rs:128-136`): A added `TrackView::ended_detail`
   (`crates/finder/src/session.rs:197-199`), filled at `crates/finder/src/session.rs:371`,
   outside the readout block. US6's keys go in `TrackingReadout` and the readout block
   (`crates/finder/src/session.rs:305-351`), present while the tracker is not `off`,
   `restarting` included.
10. `imaging/steering.rs` `before_exposure` (`crates/finder/src/imaging/steering.rs:440-552`):
    A added `set_session` (`crates/finder/src/imaging/steering.rs:363-365`), the `paused`
    words (`crates/finder/src/imaging/steering.rs:368-382`), `wait_for_track`
    (`crates/finder/src/imaging/steering.rs:384-408`, called at the loop's top and after the
    gap) and `with_track` (`crates/finder/src/imaging/steering.rs:411-425`), which keeps a
    scripted steering source from waiting on Track. US5's span goes in the first decision
    only (`crates/finder/src/imaging/steering.rs:505-513`); `State::span_s` beside A's
    `paused` and `session` (`crates/finder/src/imaging/steering.rs:268-269`); `release`
    (`crates/finder/src/imaging/steering.rs:677-695`) clears it.
11. `imaging/stack/service.rs`: A added `StackView::paused`
    (`crates/finder/src/imaging/stack/service.rs:184-186`), filled by `Stacker::view` while
    stacking (`crates/finder/src/imaging/stack/service.rs:644-655`), and
    `steering.set_session(…)` in `take_subs` before `steering.hold()`
    (`crates/finder/src/imaging/stack/service.rs:822-831`). US5 adds `shortened` beside
    `paused`, kept in the stored view, and `steering.set_span(…)` after `hold()`.
12. `imaging/run/console.rs`: A turns a Track ending by a lost link or a mount failure
    while stacking into `MountState::Paused` with `track_words`
    (`crates/finder/src/imaging/run/console.rs:228-242`). US1 changes only the repoint's
    comment (`crates/finder/src/imaging/run/console.rs:269-271`).
13. `api.rs` module paragraph (`crates/finder/src/api.rs:46-52`): A added `ended_detail?` to
    the `track: {…}` line (`crates/finder/src/api.rs:46-47`). US6 adds the readout's keys
    to the readout sentence (`crates/finder/src/api.rs:49-52`), not to that line.
14. The mod lines: `crates/finder/tests/motion/main.rs` holds A's `mod track_pause;`
    (`crates/finder/tests/motion/main.rs:44`); US1's `mod aim_held;` goes before `mod
    centre;` (`crates/finder/tests/motion/main.rs:8`), US2's `mod dead_zone;` after `mod
    centre_tap;` (`crates/finder/tests/motion/main.rs:11`).
    `crates/finder/tests/motion/tracking/mod.rs` holds A's `mod faults;` and `mod restart;`
    (`crates/finder/tests/motion/tracking/mod.rs:2`, `crates/finder/tests/motion/tracking/mod.rs:12`);
    US4's `mod cadence;` goes after `mod backlash;`, US3's `mod trim;` after `mod tracker;`.
    No story adds a file under `crates/finder/tests/support/`, whose list A extended with
    `faults.rs` (`crates/finder/tests/layout/main.rs:121-137`).
15. README and the page: A's restart sentences sit in the Track paragraph between
    `ended_reason` and the readout sentence (`crates/finder/README.md:574-586`); US6's words
    go into the readout sentence (`crates/finder/README.md:586-589`); US2's and US3's
    paragraphs go after the push paragraph (`crates/finder/README.md:542-549`), whose first
    sentence US4 replaces; A's stack `paused` key and paragraph
    (`crates/finder/README.md:1976-1988`) lie outside US5's section
    (`crates/finder/README.md:2082-2093`). On the page, A's restart and ending lines are in
    `TrackControl` (`crates/finder/web/src/components/TrackControl.tsx:48-60`,
    `crates/finder/web/src/components/TrackControl.tsx:96-120`) and US7's rows in
    `TrackReadout` (`crates/finder/web/src/components/TrackControl.tsx:126-150`); A's
    `paused` line is in `StackBlock.tsx` (`crates/finder/web/src/components/StackBlock.tsx:106`),
    US7's shortened line beside the block's quiet lines; `api.ts`'s `SessionTrack`
    (`crates/finder/web/src/api.ts:403-418`) and `StackView`
    (`crates/finder/web/src/api.ts:699-718`) carry A's keys, US7's go beside them.

## Plan traps

1. **The size line.** *Check:* each story's whole diff under 64 KiB, so its raw estimate
   under about 47 KB, and none past about 85 % (raw × 1.35 / 65,536 B). Rates: Rust code
   edits ×2.2, a new test file ×1.05, README ×3.2, page code ×1.4, a new Vitest file 1.1 KB
   plus 1.45 KB a scenario, an existing test's changed text ×2.1 (about 650 B a hunk),
   docs ×1.39. New tests added to an existing test file count as a new test file.
   | Story | Parts (KB raw) | Total | % |
   |---|---|---|---|
   | US1 | session.rs 3.2 → 7.0, tracking.rs 0.6 → 1.3, centre.rs 0.7 → 1.5, run/console.rs 0.2 → 0.4, README 1.55 → 5.0, GLOSSARY 0.4 → 0.6, aim_held.rs (ten tests) 17.5 → 18.4, mod line 0.1, centre_aim.rs 3 hunks 5.0 | 39.3 | 81 |
   | US2 | tracking.rs 4.4 → 9.7 (its unit test included), session.rs 1.6 → 3.5, tools.rs 0.6 → 1.3, README 1.0 → 3.2, pi_loop.rs five tests 7.5 → 7.9, dead_zone.rs (four tests) 8.3 → 8.7, mod line 0.1, pi_loop.rs 2 hunks 2.7, steering_claim.rs 1 hunk 0.7, session tools 2 hunks 1.4 | 39.2 | 81 |
   | US3 | tracking.rs 0.9 → 2.0, README 0.5 → 1.6, pi_loop.rs four tests 6.5 → 6.8, trim.rs (two tests) 5.5 → 5.8, mod line 0.1, pi_loop.rs 1 hunk 0.7 | 17.0 | 35 |
   | US4 | session.rs 2.2 → 4.8, tracking.rs 2.6 → 5.7, README 1.6 → 5.1, GLOSSARY 0.5 → 0.7, cadence.rs (rig and six tests) 15.0 → 15.8, mod line 0.1 | 32.2 | 66 |
   | US5 | steering.rs 1.2 → 2.6, tracking.rs 0.6 → 1.3, stack/service.rs 1.2 → 2.6, README 0.6 → 1.9, steering_stack.rs four tests and a tracker 9.0 → 9.5, steering_cap.rs one test 1.6 → 1.7 | 19.6 | 40 |
   | US6 | session.rs 1.3 → 2.9, api.rs 0.3 → 0.7, README 0.4 → 1.3, routes.rs four tests 6.3 → 6.6 | 11.5 | 24 |
   | US7 | TrackControl.tsx 0.6 → 0.8, StackBlock.tsx 0.4 → 0.6, api.ts 0.4 → 0.6, TrackHoldsCentre.test.tsx (three tests) 5.5 | 7.5 | 15 |
   US2 is the largest, at about 81 %; if its diff nears the line, its README text trims
   first, never a scenario. Re-checked at d1b2265a: a story's diff holds its own edits and
   their few lines of context, so 073's growth of `tracking.rs`, `session.rs`,
   `imaging/steering.rs`, `imaging/stack/service.rs`, the README and the tests changes no
   part above; each edit that now sits beside A's code (§ Where B and A touch) is the same
   edit at the same number of places. US1's README and glossary words, reworded to keep
   `crates/finder/tests/mcp/centre.rs`'s pins, are the same length within 0.1 KB. Place
   8's README sentence adds about 0.8 KB to US1 (about 81 %).
2. **No stand-in pinned.** US1's scenarios pin the cap (10″/s), not 015's 0.6; US2's
   pin "more than 0.1″/s" outside the dead zone, not the law US3 replaces. Approval 5 is
   US3's only edit of an earlier law.
3. **The judge reads the words alone** (REFINEMENT-GAPS 069 US11, 070 US10). Every Then
   is literal: numbers, keys, words. No defined term stands in a Then; "the correction",
   "on the sky", "the window" and "the axis error" are the test's own helpers, defined in
   the file and named in each test's comment.
4. **A safety guard in the same story as what it guards.** The aim point applied at once
   (US1) lands with its 5′ gate, its cap, the push left alone and the centring's refusal
   (US1-S2, US1-S4, US1-S5, US1-S9).
5. **Every "changes nothing" with its state set.** FR-002's "a centring with a
   relation-measured aim point sets nothing" is US1-S6, with that aim point in force
   before the centring; FR-001's "never ends a push" is US1-S5, with a push moving.
6. **An FR on a reused component puts its file in the writes.** `set_session` (FR-010)
   writes `mcp/tools.rs`; the centring's refusal (FR-004) writes `centre.rs`; the
   repoint's comment (FR-006) writes `imaging/run/console.rs`.
7. **Landed tests read from the files at d1b2265a**, not their specs (§ Shapes).
8. **Approvals name this spec's own new files too.** US3 adds to `pi_loop.rs` beside
   US2's new tests and changes none of them; approval 5 is a landed line.
9. **A named fixture must give the expected value.** US7-S2's recorded `tracking` session
   has no `distance_arcsec` (`crates/finder/web/src/test/fixtures/session-track.json`);
   the dead zone's 1.6″ is the simulated mount's 1,620,000 counts a revolution
   (`crates/simulator/src/mount.rs:13`); US2-S1's 3.6033672″ is three times 2 over
   2√(ln 2).
10. **Page stories commit nothing in `dist`** (#525). US7 touches only `src`.
11. **Re-anchor on 073** (§ Where B and A touch): done at d1b2265a on 2026-12-09, each
    place rebuilt from 073's landed code and carried into its story's interfaces and
    tasks; place 8 accepted by the owner on 2026-12-09 (US1's README sentence).
12. **The 1 Hz rate loop's ticks.** Every window after a pointing is from t + 0.01 s to
    t + 1.99 s (or 6.01 s to 7.99 s), never ending on the tick at which the next pointing
    lands in paused time.

## Risks

- **Tests to watch (finding 7).** Watch `crates/finder/tests/motion/tracking/night.rs:346-353`
  (30″ through the reversal; model 8.6″ under (a)), `crates/finder/tests/motion/tracking/night.rs:384-396`
  (60″ within 30 s of the keyhole exit; model 23 s from a 300″ landing),
  `crates/finder/tests/motion/tracking/backlash.rs` (60″ while following; review model
  25.3″), the 25″ bounds of `crates/finder/tests/motion/centre_aim.rs` and US1, US2-S9's
  5″ at 45 s (model 2.9″ at 0.2 s frames) and 061's holds in US4 (the review's model 11″
  to 22″ against 60″), and 073's: `crates/finder/tests/motion/tracking/restart.rs:42-62`
  (within 60″ of the place held from 30 s after a restart, the mount stopped up to 10 s
  before it: at most 150″, which the fold's keyhole model brings within 60″ in under
  10 s) and `crates/finder/tests/motion/tracking/faults.rs:41-61` (within 60″ of M42 60 s
  after a 2 s ride-out). They rest on a gentler law than 015's; a failure there mid-epic
  is an escalation with the test's output, not a test edit.
- **The relation's reading quality.** Track now follows every measured aim point within
  5′. A bad reading moves the telescope; 032's outlier window (120″, three in a row) and
  10″ step bound it, and the cap makes the move slow enough to see.
- **Integral wind-up after a large error.** Reaching a large error at 10″/s, the integral
  may reach its 5 % limit; at a tenth a second it settles within about 20 s of arriving
  (7.5″ at most). Not removed: the same as 015 today above its band.
- **A push made during a large error.** Pointings within 5′ handed over during a push add
  to the learned rate, and a followed push keeps it (FR-013), so Track drifts back about
  10″ until it unwinds; US3-S6 bounds it at 60″.
- **The trails at 25 s to 30 s.** The field night's ladder ran under 036 with errors of
  60″ to 160″ (the stale aim), so 036's rate trim was frozen by its large steps
  (`crates/finder/src/tracking.rs:1369-1370`) and the finder camera corrected nothing:
  part of those trails may be that, not only the sawtooth. Part 1 removes the large
  errors; the next field night's ladder (the owner's step 5) tells.
- **Model numbers.** D3 and D4 rest on models fitted to one night; the next night's
  ladder and sub shifts (`tools/sub_shifts.py`) are the check.
- **Later (lens C 22).** The imaging run's repoint (Track off and on, a GoTo, when a solve
  moved the aim point, `crates/finder/src/imaging/run.rs:1291-1302`) is redundant with
  Track's own capped move for an aim point within 5′ and still needed for a farther one;
  left as is.

## Builders

Scored on the five factors (the owner, 2026-12-05):

| Story | Size | Track/run state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Tier | Builder |
|---|---|---|---|---|---|---|---|
| US1 | 81 % | the aim point under Track, the push left alone, the cap, a refusal | 2 | `tracking.rs`, README with US5 | `session.rs` (073), 057's re-take | Sol only | Sol |
| US2 | 81 % | Track's loop law, the noise, a session value reaching the tracker | 5 | `tracking.rs`, README with US5 | `tracking.rs` (073), `mcp/tools.rs` (072) | Sol only | Sol |
| US3 | 35 % | Track's loop law, its stability | 1 | `tracking.rs`, README with US5 and US6 | US2's | Sol only | Sol |
| US4 | 66 % | the push check, the gears' play | 0 | `session.rs` with US6, `tracking.rs` with US5 | `session.rs` and `tracking.rs` (073) | Sol only | Sol |
| US5 | 40 % | steering math, stack state | 0 | `tracking.rs`, README with US1 to US4 and US6 | `steering.rs` and `stack/service.rs` (073) | either | Sol (the Ergo cap) |
| US6 | 24 % | readout arithmetic | 0 | `session.rs` with US4, README with US3 to US5 | `session.rs` and `api.rs` (073) | Ergo | Ergo |
| US7 | 15 % | page words | 0 | none | `TrackControl.tsx` and `StackBlock.tsx` (073) | Ergo | Ergo |

The Sol-only list, for the owner: **US1** (the aim point Track holds, its 5′ gate and cap,
the push left alone and the centring's refusal; edits two landed tests); **US2** (the
loop's dead zone and integral, and a session value that reaches a running tracker; edits
five landed tests); **US3** (the loop's proportional law and its stability at long gaps;
edits a landed test); **US4** (the push check and the gears' play, 061's measured rule).
Waves: wave 1 readies US1, US5 and US7 (one Ergo); wave 2 US2; wave 3 US3 and US6 (one
Ergo); wave 4 US4. Sol builds US1, then US5 while US1 tests and queues, then US2, US3,
US4. US7 stays in wave 1 (review finding 19): it no longer touches the held line, which
stays, so it needs nothing of US1.

## Prerequisites before this spec is flipped to `ready`

1. 073 landed, and this trio re-anchored on it (§ Where B and A touch the same code): met
   on 2026-12-09 at d1b2265a, the cites re-read and the `depends_on_landed` entry for 073
   valid.
2. The owner's answers to D1 to D5, the Sol-only list and approvals 1 to 7: met on
   2026-12-08 (spec.md § Clarifications).
3. 061 closed in the seat's notes once this spec carries its parts.
4. Place 8 (§ Where B and A touch the same code): met on 2026-12-09, the owner's (a),
   written into US1's README sentence.

## Refinement Record

Drafted on 2026-12-08 by the plate-solver operator seat's spec agent against `main` at
17760f7a, folded the same day with cynical review round 1, and re-anchored on 2026-12-09
on `main` at d1b2265a, where 073 landed; nothing built or run (§ What was read). Writes come from the task text. Shared writes name, for the first 074 story in
chain order that writes an existing file, the landed spec story that last wrote it on
`main` (`merge_order`; every such spec is in `depends_on_landed`). Later 074 stories that
write a file an earlier one wrote follow it by `depends_on_merged` and carry no entry.
Stories that may build side by side and write one file name each other with `disposition:
concurrent`, matching spec.md § Work Graph's `concurrent_with`. New tests added to an
existing test file are recorded as that file, `existing` and `preserve`, the assertion
saying what is added. Every choice the record rests on is an owner decision or approval in
spec.md, open until the flip.

```yaml
version: 1
reviewed_revision: d1b2265a
stories:
  US1:
    tests:
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "centring rig, aim 240 arcsec off, a solve: within 2 s the session aim source measured and x, y equal relation.aim within 1e-9; relation has no held key"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "aim 240 arcsec off, a solve: every true eyepiece reading for 5 s within 60 arcsec of the first; no track.push key; slip_pending never true"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "aim 240 arcsec off, a solve, 120 s: imaging camera within 25 arcsec of M42; model.syncs and model.epoch unchanged"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "aim 600 arcsec off, a solve: relation.held true and the aim unchanged within 2 s; a 6 arcmin push followed within 60 s, the place followed 300 arcsec or more from M42 and the session pointing within 60 arcsec of it 30 s after; Track off: aim measured equal to relation.aim within 5 s"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "aim 120 arcsec off, a 10 arcmin push, a solve at once, reads for 90 s: track.push.state following and following at every read after; the session pointing over 400 arcsec from M42 from 30 s after the push"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "relation-measured aim in force, frames stopped, a 2 arcmin push, a solve, a centring, frames on, 30 s: session aim equals the one before the centring within 1e-9; imaging camera within 25 arcsec of M42"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "tapped aim 390 arcsec off, frames stopped, a solve, a centring, frames on, 30 s: aim source measured within 1 px of the true eyepiece pixel; imaging camera within 25 arcsec of M42"
        decision: "spec.md:US1-S7"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "after US1-S7, frames stopped, ring screws turned 120 arcsec, a solve, a centring, frames on, 30 s: aim within 1 px of the new true eyepiece pixel; imaging camera within 25 arcsec of M42"
        decision: "spec.md:US1-S8"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "aim 240 arcsec off, a solve, the aim measured, a centring: 409 'the aim point moved after imaging frame N: take another and solve it'; a second solve and a centring: 200"
        decision: "spec.md:US1-S9"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "README holds 'within 5′ of the one in force is in force from the next live solve', 'at no more than 10″/s on the sky', 'waits while Track is on' and 'the aim point moved after imaging frame', not 'held back instead of applied'; GLOSSARY holds 'Once the relation has measured the aim point, a centring leaves it as it is'"
        decision: "spec.md:US1-S10"
      - path: crates/finder/tests/motion/centre_aim.rs
        status: existing
        disposition: replace
        assertion: "S1: with the frames running a second solve before the centring, the aim within 1.5 px of the true eyepiece pixel and equal to relation.aim within 1e-9; with the frames stopped 1.0 px as today; every other check kept"
        decision: "spec.md:FR-004"
      - path: crates/finder/tests/motion/centre_aim.rs
        status: existing
        disposition: replace
        assertion: "renamed track_off_keeps_the_measured_aim: held_aim none and aim source measured after the solve; a second solve, the centring, Track off: the aim as it was"
        decision: "spec.md:FR-001"
    preserved_behavior:
      - "032 US4-S8, an aim move over 5′ held until Track off: motion/imaging_track.rs passes unchanged"
      - "032's aim readings, window, outliers and 10 arcsec step (FR-020 to FR-027): console/imaging_relation.rs and console/imaging_smoothing.rs pass unchanged"
      - "a tap and a reset (032 FR-022) and 062's Forget aim point: console/setup_switch.rs passes unchanged"
      - "057's centring step and refusals with the frames stopped: motion/centre.rs, centre_tap.rs, centre_run.rs and mcp/centre.rs pass unchanged; centre_aim.rs S2 reads as today"
      - "the imaging run's centring turns Track off and on when a solve moves the aim point: motion/imaging_run_centring.rs passes unchanged"
      - "015's integral, 036's lapsed step and gap pulses are unchanged by the cap"
      - "the centring section's and glossary entry's pinned words: mcp/centre.rs and console/imaging_run_docs.rs pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(/^aim_held::/) | test(/^centre/) | test(/^imaging_track::/)'"
        - "cargo nextest run -p finder --locked --test console imaging_relation"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/session.rs
      - crates/finder/src/tracking.rs
      - crates/finder/src/centre.rs
      - crates/finder/src/imaging/run/console.rs
      - crates/finder/README.md
      - GLOSSARY.md
      - crates/finder/tests/motion/aim_held.rs
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/motion/centre_aim.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US3 last changed session.rs (d1b2265a); 074's US2 and US4 write it after US1"
      - path: crates/finder/src/tracking.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US2
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US2 last changed tracking.rs (1ef6741f); 074's US2 to US4 write it after US1"
      - path: crates/finder/src/centre.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US5
        disposition: merge_order
        reason: "074 depends_on_landed 060, whose US5 last changed centre.rs (91fc4281)"
      - path: crates/finder/src/imaging/run/console.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US3 last changed run/console.rs (d1b2265a)"
      - path: crates/finder/README.md
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US3 last changed README.md (d1b2265a); US2 to US4 follow US1, US5 and US6 build beside (concurrent)"
      - path: GLOSSARY.md
        other_spec: 063-console-pages-share-a-frame
        other_story: US8
        disposition: merge_order
        reason: "074 depends_on_landed 063, whose US8 last changed GLOSSARY.md (2566c487); 074's US4 writes it after US1"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US3 last changed motion/main.rs (d1b2265a); 074's US2 writes it after US1"
      - path: crates/finder/tests/motion/centre_aim.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US4
        disposition: merge_order
        reason: "074 depends_on_landed 057, whose US4 last changed centre_aim.rs (2d153682)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "adds a test, the file's landed tests otherwise as approvals 3 and 4 say: 21 pointings 2 s apart alternating +1 and -1 arcsec east: noise_arcsec 1.2011224 and dead_zone_arcsec 3.6033672 within 1e-6; every correction after the first pointing at most 0.05 arcsec/s"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "adds a test: 21 pointings alternating +0.2 and -0.2 arcsec east: noise_arcsec 0.2402245 within 1e-6, dead_zone_arcsec 1.6 within 1e-9"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "adds a test: ten pointings at (1, 0) 2 s apart: offset -0.6/60 x 9 x axis error of (1, 0) within 0.002 arcsec/s; corrections in each window from the second within 0.002 of the offset after that pointing"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "adds a test: a 3.6 arcsec dead zone: azimuth corrections in the window after (2.5, 0) within 0.05 of the offset; one after (4, 0) more than 0.1 from it"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "adds a test: eight pointings 12 s apart, then 21 pointings 2 s apart and a follow at M42: noise_arcsec None and dead_zone_arcsec 1.6 after each"
        decision: "spec.md:US2-S5"
      - path: crates/finder/src/tracking.rs
        status: existing
        disposition: preserve
        assertion: "adds a unit test in tracking.rs: dead_zone_floor_arcsec of 1,620,000 and 3,240,000 counts in both orders is 1.6 within 1e-12"
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/motion/dead_zone.rs
        status: new
        disposition: add
        assertion: "centring rig, frames stopped, PUT /api/session dead_zone 2: 200 with dead_zone 2; 21 pointings alternating 1 arcsec: dead_zone_arcsec 2.4022448 within 1e-6, again after Track off and on"
        decision: "spec.md:US2-S7"
      - path: crates/finder/tests/motion/dead_zone.rs
        status: new
        disposition: add
        assertion: "MCP set_session dead_zone 0.5 and 11: errors 'dead_zone must be a number from 1 to 10'; PUT dead_zone 11 answers 400 with it; no dead_zone key after each; set_session dead_zone 4 answers dead_zone 4"
        decision: "spec.md:US2-S8"
      - path: crates/finder/tests/motion/dead_zone.rs
        status: new
        disposition: add
        assertion: "aim 240 arcsec off, a solve, 45 s: the session pointing within 5 arcsec of M42 by the test's own distance; imaging camera within 25 arcsec of M42"
        decision: "spec.md:US2-S9"
      - path: crates/finder/tests/motion/dead_zone.rs
        status: new
        disposition: add
        assertion: "README holds 'three times the finder camera's frame-to-frame noise', 'never under two counts of the mount's coarser axis' and 'dead_zone'"
        decision: "spec.md:US2-S10"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: replace
        assertion: "renamed errors_inside_the_dead_zone_move_no_proportional_term: every truth error under 1.6 arcsec; offset at most 0.05 arcsec/s; every rate the feed-forward plus at most 0.05"
        decision: "spec.md:FR-009"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: replace
        assertion: "held_integral: pointing(0.3, 0.4) in place of (3.0, 4.0); the held offset alone applies; clamp, stop and restart checks kept"
        decision: "spec.md:FR-008"
      - path: crates/finder/tests/motion/steering_claim.rs
        status: existing
        disposition: replace
        assertion: "lapse test: pointing(0.3, 0.4) in place of (3.0, 4.0); the gap steps nothing"
        decision: "spec.md:FR-008"
      - path: crates/finder/tests/mcp/session_rotation.rs
        status: existing
        disposition: replace
        assertion: "the refusal reads 'set_session changes only site, min_alt_deg, dead_zone and target'; the session unchanged"
        decision: "spec.md:FR-010"
      - path: crates/finder/tests/mcp/session_tools.rs
        status: existing
        disposition: replace
        assertion: "the refusal reads 'set_session changes only site, min_alt_deg, dead_zone and target'; the session unchanged after each"
        decision: "spec.md:FR-010"
    preserved_behavior:
      - "the backlash measurement's 10 arcsec settled band: tracking/backlash.rs passes unchanged"
      - "036's lapse keeps the offset as the subs left it: steering_claim.rs:442-448 and :712-731 pass unchanged"
      - "the steering's four settings, words and defaults: console/steering_cap.rs and mcp/steering.rs pass unchanged"
      - "a fresh session's body carries no dead_zone key; min_alt_deg's edit and hand-over unchanged"
      - "015's PI tests one_percent_fast, rendered_solves, five_second_cadence and pi_rotates pass unchanged under US2"
      - "073's restart starts the noise pairs afresh and keeps the multiple; it holds within 60 arcsec: tracking/restart.rs and tracking/faults.rs pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(/^tracking::/) | test(/^dead_zone::/) | test(/^steering/)'"
        - "cargo nextest run -p finder --locked --lib tracking"
        - "cargo nextest run -p finder --locked --test mcp session"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/tracking.rs
      - crates/finder/src/session.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/tracking/pi_loop.rs
      - crates/finder/tests/motion/steering_claim.rs
      - crates/finder/tests/mcp/session_rotation.rs
      - crates/finder/tests/mcp/session_tools.rs
      - crates/finder/tests/motion/dead_zone.rs
      - crates/finder/tests/motion/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US2
        disposition: merge_order
        reason: "074 depends_on_landed 072, whose US2 last changed mcp/tools.rs (c6e7367c)"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        other_spec: 027-finder-tests-by-system
        other_story: US2
        disposition: merge_order
        reason: "074 depends_on_landed 027, whose US2 last changed pi_loop.rs (b8dceaa9); 074's US3 writes it after US2"
      - path: crates/finder/tests/motion/steering_claim.rs
        other_spec: 036-tracking-from-subs
        other_story: US9
        disposition: merge_order
        reason: "074 depends_on_landed 036, whose US9 last changed steering_claim.rs (950355a0)"
      - path: crates/finder/tests/mcp/session_rotation.rs
        other_spec: 021-chart-orientation
        other_story: US1
        disposition: merge_order
        reason: "074 depends_on_landed 021, whose US1 last changed session_rotation.rs (158fb41e)"
      - path: crates/finder/tests/mcp/session_tools.rs
        other_spec: 027-finder-tests-by-system
        other_story: US2
        disposition: merge_order
        reason: "074 depends_on_landed 027, whose US2 last changed session_tools.rs (b8dceaa9)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "adds a test, the file's landed tests otherwise as approval 5 says: (0, 0) then (12, -16) 2 s later: every correction in the window is -0.1 x axis error of (12, -16) plus the offset after it, within 0.002 arcsec/s"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "adds a test: (0, 0) then (600, 0): every correction in the window less the offset 10.0 arcsec/s long on the sky within 0.01 and against the error"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "adds a test: 1 % fast mount, noisy truth every 2 s for 600 s: last eight minutes RMS at most 20 arcsec; no correction on the sky longer than 11.1 arcsec/s"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "adds a test: (0, 0) then (12, -16) 8 s later and no other: corrections from 6.01 s to 7.99 s after it equal the offset within 0.002 arcsec/s"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "adds a test: 1 % fast mount, noisy truth every 30 s for 1200 s: last ten minutes RMS at most 20 arcsec"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/motion/tracking/trim.rs
        status: new
        disposition: add
        assertion: "push rig, a push up 1 arcmin a second for 10 s with errors under 5 arcmin handed over, a follow 5 s after, errors from the followed place for 120 s: eyepiece over 450 arcsec from M42 after the follow; within 60 arcsec of the followed place from 30 s"
        decision: "spec.md:US3-S6"
      - path: crates/finder/tests/motion/tracking/trim.rs
        status: new
        disposition: add
        assertion: "README holds 'a tenth of the error each second', 'at most 6 s' and 'a followed push keeps the rate it learned'"
        decision: "spec.md:US3-S7"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: replace
        assertion: "pi_rotates: correction -0.1 x axis_error + offset in place of -0.6 x axis_error / 2 + offset; rotation, sign, sec(E) and the integral line kept"
        decision: "spec.md:FR-012"
    preserved_behavior:
      - "the lapsed step keeps 0.6 of the error in a gap (036): steering_claim.rs passes unchanged"
      - "038's push tests: tracking/push.rs and push_back.rs pass unchanged"
      - "US2's new pi_loop.rs tests pass unchanged (they pin the dead zone, not the law)"
      - "073's restart and ride-out hold within 60 arcsec: tracking/restart.rs and tracking/faults.rs pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(/^tracking::/) | test(/^steering/)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/tracking.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/tracking/pi_loop.rs
      - crates/finder/tests/motion/tracking/trim.rs
      - crates/finder/tests/motion/tracking/mod.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/tests/motion/tracking/mod.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US2
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US2 last changed tracking/mod.rs (1ef6741f); 074's US4 writes it after US3"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/motion/tracking/cadence.rs
        status: new
        disposition: add
        assertion: "cadence rig, M66 by hand, frames 2, 4, 6, 8 s a rig each, 300 s: no track.push key, tracking at every read, from 120 s within 60 arcsec of M66, epochs unchanged"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/motion/tracking/cadence.rs
        status: new
        disposition: add
        assertion: "far flank at 2, 6, 8 s and near flank at 8 s, 300 s: as US4-S1"
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/motion/tracking/cadence.rs
        status: new
        disposition: add
        assertion: "near flank, 6 s, Track 150 s, push_by(0, -0.1): tracking at every read; follow 5 s to 60 s after; place within 60 arcsec of the true eyepiece and 300 arcsec from M66; 20 s later epochs one more"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/motion/tracking/cadence.rs
        status: new
        disposition: add
        assertion: "play-measured, near flank, 6 s: frames stopped, 10 arcmin push 1 s later, frames back 30 s after: follow within 30 s of frames, within 60 arcsec of the eyepiece read 0.2 s after the push, epochs one more 20 s later"
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/motion/tracking/cadence.rs
        status: new
        disposition: add
        assertion: "play-measured, far flank, 2 s and 6 s: frames stopped 15 s after Track on for 120 s: no push key, tracking, from 60 s after frames within 60 arcsec of M66, epochs unchanged"
        decision: "spec.md:US4-S5"
      - path: crates/finder/tests/motion/tracking/cadence.rs
        status: new
        disposition: add
        assertion: "README holds plan.md's six push sentences word for word; GLOSSARY's Followed push holds plan.md's sentence word for word"
        decision: "spec.md:US4-S6"
    preserved_behavior:
      - "038's threshold, arming, still stretch, follow, 10 s window and slip mark: tracking/push.rs and push_back.rs pass unchanged"
      - "055's quiet window and refusals: motion/nudge_track.rs passes unchanged"
      - "072's here runs: tracking/here.rs and here_view.rs pass unchanged"
      - "the tracker's rates, take-ups, measurements and states: tracking/tracker.rs and backlash.rs pass unchanged"
      - "073's restart, its push hold, ride-out and stack pause: tracking/restart.rs, tracking/faults.rs and motion/track_pause.rs pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(/^tracking::/) | test(/^nudge/)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/session.rs
      - crates/finder/src/tracking.rs
      - crates/finder/README.md
      - GLOSSARY.md
      - crates/finder/tests/motion/tracking/cadence.rs
      - crates/finder/tests/motion/tracking/mod.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/motion/steering_cap.rs
        status: existing
        disposition: preserve
        assertion: "the file's landed tests pass unchanged; adds a test: M42 rig: longest_exposure_over_s over 600 s equals the smallest of turn over the test's rotation at now, each whole minute to 10 and now + 600 s; larger than longest_exposure_ahead_s; over 3600 s equals longest_exposure_ahead_s exactly"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/motion/steering_stack.rs
        status: existing
        disposition: preserve
        assertion: "the file's landed tests pass unchanged; adds a test: span rig, a stack of 8 at 15 s: first sub 15 s, no shortened key, steering limited false"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/motion/steering_stack.rs
        status: existing
        disposition: preserve
        assertion: "the file's landed tests pass unchanged; adds a test: span rig, a stack with no count at 15 s: first sub 7.5 s, limited true while it runs, shortened {asked_s 15, taken_s 7.5} from the first sub to after the stop, MCP get_stack too"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/motion/steering_stack.rs
        status: existing
        disposition: preserve
        assertion: "the file's landed tests pass unchanged; adds a test: span rig, a stack of 100: first sub 7.5 s and shortened {asked_s 15, taken_s 7.5}"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/motion/steering_stack.rs
        status: existing
        disposition: preserve
        assertion: "the file's landed tests pass unchanged; adds a test: README holds 'the field rotation of the stack's own span' and 'shortened'"
        decision: "spec.md:US5-S5"
    preserved_behavior:
      - "036's cap and pause for a stack with no count, over the hour ahead: console/steering_cap.rs and motion/steering_cap.rs pass unchanged"
      - "would_take_s keeps the hour ahead: console/steering_cap.rs:334 passes unchanged"
      - "every scripted Steered builds with the default longest_exposure_over_s"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(/^steering/)'"
        - "cargo nextest run -p finder --locked --test console steering"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/steering.rs
      - crates/finder/src/tracking.rs
      - crates/finder/src/imaging/stack/service.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/steering_stack.rs
      - crates/finder/tests/motion/steering_cap.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/steering.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US3 last changed steering.rs (d1b2265a)"
      - path: crates/finder/src/tracking.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US1
        disposition: concurrent
        reason: "US5 writes exposure_limit and the Steered impl, far from US1 to US4's loop"
      - path: crates/finder/src/tracking.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US2
        disposition: concurrent
        reason: "as with US1"
      - path: crates/finder/src/tracking.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US3
        disposition: concurrent
        reason: "as with US1"
      - path: crates/finder/src/tracking.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US4
        disposition: concurrent
        reason: "as with US1"
      - path: crates/finder/README.md
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US1
        disposition: concurrent
        reason: "US5 writes only The longest exposure a stack keeps to"
      - path: crates/finder/README.md
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US2
        disposition: concurrent
        reason: "as with US1"
      - path: crates/finder/README.md
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US3
        disposition: concurrent
        reason: "as with US1"
      - path: crates/finder/README.md
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US4
        disposition: concurrent
        reason: "as with US1"
      - path: crates/finder/src/imaging/stack/service.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US3 last changed stack/service.rs (d1b2265a)"
      - path: crates/finder/tests/motion/steering_stack.rs
        other_spec: 040-stack-waits-for-steady
        other_story: US7
        disposition: merge_order
        reason: "074 depends_on_landed 040, whose US7 last changed steering_stack.rs (dac28058)"
      - path: crates/finder/tests/motion/steering_cap.rs
        other_spec: 036-tracking-from-subs
        other_story: US12
        disposition: merge_order
        reason: "074 depends_on_landed 036, whose US12 last changed steering_cap.rs (fc161a54)"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/tests/motion/tracking/routes.rs
        status: existing
        disposition: preserve
        assertion: "the file's landed tests pass unchanged; adds a test: readout rig, pointings (12,-9), (14,-9), (10,-9), (12,-7), (12,-11): distance_arcsec 15.0, scatter_arcsec sqrt 3.2, rms_arcsec sqrt 228.2, each within 1e-9"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/motion/tracking/routes.rs
        status: existing
        disposition: preserve
        assertion: "the file's landed tests pass unchanged; adds a test: tracking_offset a two-element array equal to the tracker's within 1e-12; dead_zone_arcsec equal to the tracker's"
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/motion/tracking/routes.rs
        status: existing
        disposition: preserve
        assertion: "the file's landed tests pass unchanged; adds a test: one pointing: no noise_arcsec key; dead_zone_arcsec 1.6 within 1e-9"
        decision: "spec.md:US6-S3"
      - path: crates/finder/tests/motion/tracking/routes.rs
        status: existing
        disposition: preserve
        assertion: "the file's landed tests pass unchanged; adds a test: README holds 'distance_arcsec', 'scatter_arcsec' and 'tracking_offset'"
        decision: "spec.md:US6-S4"
    preserved_behavior:
      - "rms_arcsec, field rotation and longest exposure as 015 FR-016 has them: tracking/routes.rs:337-345 passes unchanged"
      - "the track: {…} line and 073's restart words: tracking/here_view.rs, tracking/faults.rs and tracking/restart.rs pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(/^tracking::routes::/)'"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/session.rs
      - crates/finder/src/api.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/tracking/routes.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US4
        disposition: concurrent
        reason: "US6 writes only TrackingReadout and the readout block; US4 the push check"
      - path: crates/finder/README.md
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US3
        disposition: concurrent
        reason: "US6 writes only the readout sentence of the Track paragraph"
      - path: crates/finder/README.md
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US4
        disposition: concurrent
        reason: "as with US3"
      - path: crates/finder/README.md
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US5
        disposition: concurrent
        reason: "as with US3"
      - path: crates/finder/src/api.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US1
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US1 last changed api.rs (b05f4da2)"
      - path: crates/finder/tests/motion/tracking/routes.rs
        other_spec: 028-finder-tests-do-less
        other_story: US6
        disposition: merge_order
        reason: "074 depends_on_landed 028, whose US6 last changed routes.rs (dbc2b5bf)"
    open_questions: []
  US7:
    tests:
      - path: crates/finder/web/src/components/TrackHoldsCentre.test.tsx
        status: new
        disposition: add
        assertion: "TrackControl with distance_arcsec 21.34 and scatter_arcsec 2.76: Distance (last minute) then 21.3″, Scatter (last minute) then 2.8″, the RMS term still shown"
        decision: "spec.md:US7-S1"
      - path: crates/finder/web/src/components/TrackHoldsCentre.test.tsx
        status: new
        disposition: add
        assertion: "the recorded tracking session: neither Distance nor Scatter shown"
        decision: "spec.md:US7-S2"
      - path: crates/finder/web/src/components/TrackHoldsCentre.test.tsx
        status: new
        disposition: add
        assertion: "StackBlock with shortened {asked_s 15, taken_s 7.5}: 'Subs 7.5 s, shorter than the 15 s asked, to keep corner stars round'; none without it"
        decision: "spec.md:US7-S3"
    preserved_behavior:
      - "Tracking error (RMS, last minute), Field rotation and Longest exposure rows: TrackControl.test.tsx, ObserveMoreTrack.test.tsx and e2e/tracking.spec.ts pass unchanged"
      - "the page's night rule: e2e/tracking.spec.ts's night check passes unchanged"
    checks:
      development:
        - "npx vitest run src/components/TrackHoldsCentre.test.tsx src/components/TrackControl.test.tsx"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/TrackControl.tsx
      - crates/finder/web/src/components/StackBlock.tsx
      - crates/finder/web/src/components/TrackHoldsCentre.test.tsx
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US6
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US6 last changed api.ts (c2493dba)"
      - path: crates/finder/web/src/components/TrackControl.tsx
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US6
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US6 last changed TrackControl.tsx (c2493dba)"
      - path: crates/finder/web/src/components/StackBlock.tsx
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US6
        disposition: merge_order
        reason: "074 depends_on_landed 073, whose US6 last changed StackBlock.tsx (c2493dba)"
    open_questions: []
```
