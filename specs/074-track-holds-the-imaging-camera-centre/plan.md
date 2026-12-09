# Implementation Plan: Track Holds the Imaging Camera's Centre

**Branch**: `074-track-holds-the-imaging-camera-centre` | **Spec**: [spec.md](spec.md)

## Summary

Seven stories from the owner's grooming of 2026-12-05 and the field night of 2026-12-07.
US1 makes a measured aim point apply at once, Track on or off, keeps 057's re-take only
for a session with no measured aim point (D1), and caps the finder camera's proportional
correction at 10″ a second on the sky, so an aim point is reached gradually. US2 replaces
015's fixed 10″ dead band with three times the finder camera's own noise, never under two
counts (D3), lets the rate learn from every pointing, and makes the multiple a steering
setting. US3 turns the proportional term into a rate of a tenth of the error a second
(D4). US4 folds 061's push rule: Track's own lag at slow frames is never read as a push.
US5 judges a counted stack's exposure over its own span and keeps `shortened` on its view
(N17, D5). US6 adds distance, scatter, noise, dead zone and tracking offset to Track's
readout (R4). US7 puts distance, scatter and a shortened stack on the page. One chain
(US1 → US2 → US3 → US4), US6 after US2, and US5 and US7 beside them.

## Technical Context

- **Language**: Rust (axum, tonic), `crates/finder`; TypeScript and React in
  `crates/finder/web/src` (US7 only).
- **Gates** (`ergane.yaml` at 17760f7a, unchanged since 360dd512): `lint` = `cargo fmt
  --all --check`, `cargo clippy --workspace --all-targets --all-features --locked -- -D
  warnings` and the two `cargo doc` runs with `-D warnings`; `test` = the page's `npm ci`
  and build, `cargo nextest run --workspace --all-targets --all-features --locked`, `cargo
  test --workspace --locked --doc`, then the page's typecheck, `format:check`, `npm test`
  and `CI=1 npm run e2e`.
- **Storage**: none new; the dead zone's multiple is run-only, as the other steering
  settings are.
- **Constraints**: no crate added; `Cargo.toml`, `Cargo.lock` and `proto/` unchanged; one
  MCP tool's description and arguments change (`set_steering`, approval 8); nothing under
  `crates/finder/web/dist` committed (#525).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. Track's control and the aim point change; the solve of each frame does not. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Nine existing tests are edited by owner approvals 1 to 9, each keeping its check or changing it only as D1, D3 or D4 says; no check is dropped (approval 1 keeps the 5 s safety bound). |
| III. Tests first, independent expectations | Oracles: the simulator's true directions, imaging truth and eyepiece pixel; the catalogue places; the PI rig's own feed-forward and axis error; the readout's arithmetic done in the test; the spec's literal bounds and words. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, from local sources only: a PID or filter crate and a statistics crate in `~/.cargo/registry` (none: no `pid`, `statrs`, `adskalman`), and the loop's practice in `docs/research/2026-10-21-pointing-model-and-tracking.md` § Closed loop (Wallace 2002; PHD2's guide algorithms: "proportional gain 0.5–0.8 with a deadband, plus a slow integral", and "finder-to-tube flexure limits imaging-grade guiding"). `reference-solutions/` holds cedar only. Taken: the practice, not a crate: a dead zone sized from measured noise, as PHD2 sizes its minimum move, a slow integral, and the flexure measured by the relation every sub. Each would be a `Cargo.toml` change for a few lines of arithmetic the tracker already does. |

## Project Structure

```text
crates/finder/src/session.rs                          US1 (aim at once, re-take gate), US2 (dead zone setting), US4 (push rule), US6 (readout)
crates/finder/src/tracking.rs                         US1 (cap), US2 (noise, dead zone, integral), US3 (trim), US4 (travel, untaken play), US5 (limit over a span)
crates/finder/src/centre.rs                           US1 (AGE_S doc)
crates/finder/src/imaging/solving.rs                  US1 (aim_in_force)
crates/finder/src/imaging/relation.rs                 US1 (no `held`)
crates/finder/src/imaging/mod.rs                      US1 (the view's call)
crates/finder/src/imaging/run/console.rs              US1 (aim_moved)
crates/finder/src/imaging/run.rs                      US1 (aim_moved doc)
crates/finder/src/imaging/steering.rs                 US2 (dead_zone setting), US5 (span)
crates/finder/src/imaging/routes.rs                   US2 (SteeringEdit, apply_steering)
crates/finder/src/mcp/tools.rs                        US2 (set_steering)
crates/finder/src/imaging/stack/service.rs            US5 (span, shortened)
crates/finder/src/api.rs                              US6 (module paragraph)
crates/finder/README.md                               US1 to US6
GLOSSARY.md                                           US1 (Centring), US4 (Followed push)
crates/finder/tests/motion/aim_held.rs                US1 new (seven tests); motion/main.rs its mod line
crates/finder/tests/motion/imaging_track.rs           US1 (approval 1)
crates/finder/tests/motion/centre_aim.rs              US1 (approvals 2, 3)
crates/finder/tests/motion/tracking/pi_loop.rs        US2 (five tests; approvals 4, 5), US3 (three tests; approval 6)
crates/finder/tests/motion/steering_claim.rs          US2 (approval 7)
crates/finder/tests/mcp/steering.rs                   US2 (approval 8)
crates/finder/tests/motion/dead_zone.rs               US2 new (three tests); motion/main.rs its mod line
crates/finder/tests/motion/tracking/trim.rs           US3 new (two tests); tracking/mod.rs its mod line
crates/finder/tests/motion/tracking/cadence.rs        US4 new (six tests and the cadence rig); tracking/mod.rs its mod line
crates/finder/tests/motion/steering_stack.rs          US5 (four tests)
crates/finder/tests/motion/steering_cap.rs            US5 (one test)
crates/finder/tests/motion/tracking/routes.rs         US6 (four tests)
crates/finder/web/src/api.ts                          US7 (types)
crates/finder/web/src/components/TrackControl.tsx     US7 (two rows)
crates/finder/web/src/components/StackBlock.tsx       US7 (shortened line)
crates/finder/web/src/components/ImagingSolveBlock.tsx US7 (held line removed)
crates/finder/web/src/components/ImagingSolveBlock.test.tsx US7 (approval 9)
crates/finder/web/src/components/TrackHoldsCentre.test.tsx US7 new (four tests)
```

## Interfaces

### The aim point (US1)

- `session.rs`: `Values::held_aim` (`crates/finder/src/session.rs:820-822`), its default
  (`crates/finder/src/session.rs:863`), `Session::held_aim`
  (`crates/finder/src/session.rs:2165-2169`), the held application in
  `record_exposed_pointing` (`crates/finder/src/session.rs:1928-1941`) and every
  `next.held_aim = None` go. `set_measured_aim` (`crates/finder/src/session.rs:2143-2163`)
  loses its `if track_on(&values)` hold (`crates/finder/src/session.rs:2146-2149`) and,
  after `*values = next`, sets the Track run's `check_armed` false as `set_aim` does
  (`crates/finder/src/session.rs:2132-2134`). In `record_exposed_pointing`, the centring
  block (`crates/finder/src/session.rs:1946-1990`) reads `values.aim_measured` before it
  borrows the run: with a measured aim point it clears `run.centred` and sets nothing.
  Doc comments of `centred` (`crates/finder/src/session.rs:1882-1885`),
  `record_exposed_pointing` and `set_measured_aim` say so.
- `imaging/solving.rs`: `aim_in_force(session, now) -> Option<AimView>` is
  `session.snapshot(now).aim` (`crates/finder/src/imaging/solving.rs:349-365`); its two
  callers (`crates/finder/src/imaging/solving.rs:437`, `crates/finder/src/imaging/mod.rs:565-567`)
  follow. `imaging/relation.rs`: `RelationView::held` (`crates/finder/src/imaging/relation.rs:197-199`)
  and `Relation::view`'s `held` argument go. `crates/finder/src/imaging/run/console.rs:529-532`: `aim_moved`
  is the `after`/`before` comparison alone; `crates/finder/src/imaging/run.rs:349-350`'s doc follows.
- `crates/finder/src/centre.rs:20-23`'s doc: "…and, while the relation has measured no aim point, the
  finder camera's first solve within it after a centring takes the aim point from the
  place Track holds."
- `tracking.rs`: `const CORRECTION_LIMIT_ARCSEC_PER_S: f64 = 10.0;` (doc: the fastest the
  finder camera's proportional correction may move the telescope on the sky). In
  `Shared::pointing`'s finder camera's branch (`crates/finder/src/tracking.rs:731-747`), once
  `proportional` is set (not the lapsed step), with `elevation` from `self.axis_frame`,
  the sky vector `[proportional[0] * elevation.cos(), proportional[1]]`, when longer than
  the limit, scales both axes by limit over length. The integral line is unchanged.
- README, `### The measured aim point`: the sentence at `crates/finder/README.md:1371-1373`
  ("While Track is on, a newly measured aim point is held back …") becomes: "A measured
  aim point is in force from the next live solve, Track on or off. With Track on, Track
  then brings the target to it gradually, at no more than 10″/s on the sky, and
  the push check waits for a pointing within 5′ of the place held, as after a tap, so the
  move is never read as a push." In `## Centring from an imaging solve`, the sentence at
  `crates/finder/README.md:1032-1034` becomes: "While the relation has measured no aim
  point, the finder camera's first solve within a minute after it takes the aim point
  from the place centred, so Track holds the target where the centring put it, and a
  later GoTo lands there too; with a measured aim point the centring leaves it as it is,
  and Track corrects a step that fell short at the measured centre."
- `GLOSSARY.md`'s **Centring from an imaging solve** (`GLOSSARY.md:310`), its last clause
  becomes: "…and is never a sync; while the relation has measured no aim point, the
  finder camera's first solve within a minute after it takes the aim point from the place
  Track holds."

### The dead zone (US2)

- `tracking.rs`: `DEADBAND_ARCSEC` (`crates/finder/src/tracking.rs:35`) is renamed
  `SETTLE_BAND_ARCSEC` (doc: the backlash measurement's settled band) and used only in
  `settle` (`crates/finder/src/tracking.rs:1158-1159`). New: `pub const DEAD_ZONE: f64 =
  3.0` (the default multiple), `const DEAD_ZONE_COUNTS: f64 = 2.0`, `const NOISE_PAIRS:
  usize = 5`, `const NOISE_GAP_S: f64 = 10.0`, each with its doc comment. `Shared` gains
  `dead_zone: Mutex<f64>` (the multiple, `DEAD_ZONE` in `Tracker::new`);
  `Tracker::set_dead_zone(&self, multiple: f64)` stores it. `State` gains `noise_arcsec:
  Option<f64>` and `dead_zone_arcsec: f64` (doc comments), both reset by a start.
- `Shared::pointing`, finder camera's branch: first the noise, from `state.samples` (the last 60 s,
  already kept) and this pointing: pairs of successive samples with `0 < dt <= NOISE_GAP_S`,
  `sqrt(Σ(ΔE² + ΔN²) / (4 n))` when `n >= NOISE_PAIRS`, else `None`; the floor
  `DEAD_ZONE_COUNTS * 1_296_000.0 / f64::from(control.counts.into_iter().min())`; the
  dead zone the larger of multiple × noise and the floor; both written to `state`. Then
  `axis_error` for every pointing; the proportional term and the lapsed step only when
  `east.hypot(north) >= dead_zone`; the integral, `-PROPORTIONAL_GAIN * axis_error[i] /
  INTEGRAL_TIME_S` clamped to `OFFSET_LIMIT`, for every pointing with `elapsed > 0`,
  except under `lapsed && steady`.
- `session.rs`: `Values` gains run-only `dead_zone: f64` beside `min_alt_deg`
  (`crates/finder/src/session.rs:809`), `tracking::DEAD_ZONE` by default;
  `Session::set_dead_zone(&self, multiple)` stores it and hands it to a running tracker;
  `begin_tracking` calls `tracker.set_dead_zone(…)` right after `Tracker::new`
  (`crates/finder/src/session.rs:1329-1335`).
- `imaging/steering.rs`: `pub(crate) fn dead_zone_checked(m) -> Result<f64, &'static str>`
  (1 to 10, `the dead zone must be a number from 1 to 10`), `State::dead_zone` (3.0 in
  `Steering::new`), `Steering::set_dead_zone`, `SteeringView::dead_zone` after
  `rate_share`.
- `imaging/routes.rs`: `SteeringEdit` (`crates/finder/src/imaging/routes.rs:54-59`) and
  its `Fields` gain `dead_zone`; `apply_steering(state: &AppState, imaging, edit)`
  (`crates/finder/src/imaging/routes.rs:90-108`) checks all five first, then sets each,
  and for `dead_zone` also `state.session().set_dead_zone(m)`. Its callers,
  `put_steering` and MCP's `set_steering` (`crates/finder/src/mcp/tools.rs:1530-1542`),
  pass their state.
- `mcp/tools.rs`: `SteeringArguments` (`crates/finder/src/mcp/tools.rs:85-98`) gains
  `dead_zone` (a number); the description: "Set what steers the tracker during a live
  stack and the finder camera's dead zone, as PUT /api/imaging/steering does: on,
  smear_px, step_share, rate_share and dead_zone, each optional. Read the result in the
  steering part of get_imaging_camera."
- README: the `PUT /api/imaging/steering` row (`crates/finder/README.md:485`) and the MCP
  bullet (`crates/finder/README.md:163`) add `dead_zone` (1 to 10, 3 at every start). The
  Track section gains after `crates/finder/README.md:549`: "Track corrects from the
  finder camera's live pointings outside a dead zone: three times the finder camera's
  frame-to-frame noise over the last minute, never under two counts of the mount's
  coarser axis. Inside it no correction is made, but the rate Track adds to each axis
  still learns from every pointing, 0.6/60 of its error, held to 5 % of the sidereal
  rate. The multiple is the steering setting `dead_zone`."

### The trim (US3)

- `tracking.rs`: `const TRIM_SHARE_PER_S: f64 = 0.1;` (doc). Outside the dead zone,
  `proportional[i] = -TRIM_SHARE_PER_S * axis_error[i]`, held to `time + interval` as
  today, then US1's cap. The lapsed step keeps `-PROPORTIONAL_GAIN * axis_error[i]`.
  `forget` (`crates/finder/src/tracking.rs:1815-1825`) already clears the samples the
  noise is read from; its doc says so.
- README, after US2's paragraph: "Outside the dead zone Track takes the error out as a
  rate, a tenth of the error each second until the next pointing, at no more than
  10″/s on the sky and never as a pulse; a followed push keeps the rate it learned, and
  nothing pulls the telescope back toward the place left."

### The push check (US4, from 061)

- 061's plan § Interfaces (`session.rs` and `tracking.rs`, branch `specs/061-draft`
  13f1058d), re-read at 17760f7a: `SKY_ARCSEC_PER_S`; `TrackRun::seen`, started `None`
  where the Track run is made and kept only with it; in `track_live_pointing`
  (`crates/finder/src/session.rs:1393-1553`), after Step 1 and before Step 2, `play =
  tracker.untaken_play_deg()`, `lags` from `seen`, and `seen` written only when the
  tracker's `checks_push` is true; Step 6 gains a first arm, `Push::None |
  Push::Following { .. } if lags`, that hands the error over scaled down to 5′ and does
  nothing else. `tracking.rs`: `Travel { degrees, sign, sent }` with `add` and `send`;
  `Control::travel: [Travel; 2]`; `Shared::sent(i, rate)` before every `rate_axis` (the
  rate loop's, `crates/finder/src/tracking.rs:1771-1776`, and `serve_gaps`' pulse and
  return, `crates/finder/src/tracking.rs:1316-1336`), `0.0` before `take_up`'s and the
  measurement's `stop_axis` and before a step's `stop_all`; after `take_up`'s pulse, the
  whole play its way; after a step, each axis's two legs; the keyhole resets `travel`;
  `Tracker::untaken_play_deg() -> [Option<f64>; 2]`.
- README, the push paragraph's first sentence (`crates/finder/README.md:542-544`) gives way
  to these sentences, word for word (FR-017):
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
- `GLOSSARY.md`'s **Followed push** (`GLOSSARY.md:108`), word for word (FR-018): "A push
  by hand of more than the push threshold while Track is on, whose distance from the
  place Track holds grew by more than a telescope standing still falls behind the sky,
  at most 5′, and by more than the play the mount's gears took up meanwhile, after which
  Track holds the place the telescope was left at until the observer turns Track on for
  the target again. For a planet, that place moves on with the planet."

### The stack's span (US5)

- `imaging/steering.rs`: `Steered` gains `fn longest_exposure_over_s(&self, turn_rad:
  f64, span_s: f64) -> Option<f64> { self.longest_exposure_ahead_s(turn_rad) }`, so every
  test's scripted tracker builds as today. `State::span_s: Option<f64>`;
  `Steering::set_span(&self, span_s: Option<f64>)`; `release` clears it. The first
  decision (`crates/finder/src/imaging/steering.rs:437-445`) asks
  `longest_exposure_over_s(turn, span)` with a span, `longest_exposure_ahead_s` without.
  `would_take_s` keeps the hour ahead.
- `tracking.rs`: `exposure_limit(turn_rad, span_s)` (`crates/finder/src/tracking.rs:590-620`)
  samples now, each whole minute up to `span_s` and `span_s` itself;
  `longest_exposure_s` is `span_s` 0, `longest_exposure_ahead_s` `LIMIT_AHEAD_S`, and the
  `Steered` impl (`crates/finder/src/tracking.rs:639-676`) answers
  `longest_exposure_over_s`.
- `imaging/stack/service.rs`: `take_subs` (`crates/finder/src/imaging/stack/service.rs:806-860`),
  after `steering.hold()`, calls `steering.set_span(subs.map(|n| f64::from(n) *
  wanted_s))`; at the first `go`, when `go.limited`, sets the run's view `shortened`.
  `StackView` gains `shortened: Option<Shortened>` (`asked_s`, `taken_s`,
  `skip_serializing_if` none).
- README, `### The longest exposure a stack keeps to` (`crates/finder/README.md:2059-2061`):
  "A stack's subs are held to the longest exposure over the field rotation of the stack's
  own span, its count of subs times the exposure asked, or of the hour ahead for a stack
  with no count, at the steering's corner smear …"; and after the paragraph: "When the
  steering shortens the subs, the stack's view carries `shortened`,
  `{"asked_s":…,"taken_s":…}`, to the stack's end and after it."

### The readout (US6)

- `session.rs`: `TrackingReadout` (`crates/finder/src/session.rs:101-109`) gains
  `distance_arcsec: f64`, `scatter_arcsec: f64`, `noise_arcsec: Option<f64>`
  (`skip_serializing_if` none), `dead_zone_arcsec: f64` and `tracking_offset: [f64; 2]`,
  each with a doc comment; `TrackRun::view` (`crates/finder/src/session.rs:236-282`)
  computes the mean and the RMS about it from the same 60 s samples as `rms_arcsec`, and
  copies the rest from the tracker's state.
- `api.rs`'s module paragraph (`crates/finder/src/api.rs:44-50`) and the README's Track
  paragraph (`crates/finder/README.md:575-577`) add: "`distance_arcsec`, the length of
  their mean, and `scatter_arcsec`, their RMS about it, so a steady offset reads as
  distance and not as scatter; `noise_arcsec`, the finder camera's frame-to-frame noise,
  once measured; `dead_zone_arcsec`; and `tracking_offset`, the rate Track adds to each
  of the mount's two axes, in arcseconds a second".

### The page (US7)

- `api.ts`: the readout type gains optional `distance_arcsec`, `scatter_arcsec`,
  `noise_arcsec`, `dead_zone_arcsec` and `tracking_offset`; the stack view gains optional
  `shortened: { asked_s: number; taken_s: number }`. `held?` on the relation stays as a
  type (approval 9 renders it).
- `TrackControl.tsx`'s `TrackReadout`: after the RMS row, `Distance (last minute)` and
  `Scatter (last minute)` with `toFixed(1)` and `″`, each only when its key is present.
- `StackBlock.tsx`: `Subs {taken} s, shorter than the {asked} s asked, to keep corner
  stars round` in a quiet paragraph while `shortened` is present (numbers as JavaScript
  prints them).
- `crates/finder/web/src/components/ImagingSolveBlock.tsx:65`: the held paragraph goes.

## What was read and measured, and what was not run

- Read at 17760f7a: every file in § Project Structure, their tests named in § Shapes, the
  specs 015, 032, 036, 038, 057, 061 (branch `specs/061-draft` 13f1058d), 072 and 073's
  draft (branch `specs/073-draft` 4e53828a).
- Measured (the seat's scratch `probes/074/scratch`, outside the repository): the finder
  camera's frame-to-frame noise and the aim offsets from the field night's 1 Hz and minute
  logs; N18 and N17 from the minute log (spec.md § Clarifications). A model run, a
  variant of `tools/loopsim.py` (11-26's drift, 0.8″ noise, 1.7 s frames, 25 s subs, six
  seeds), for D3 and D4: model, not field data.
- Not run: no build, no test. Every "passes unchanged" below rests on reading.

## Shapes that existing tests pin

- **015's PI tests** (`crates/finder/tests/motion/tracking/pi_loop.rs`): the dead band
  and the integral in it (approvals 4 and 5), the proportional law (approval 6). Read to
  pass unchanged: `one_percent_fast_mount_drifts_open_loop_and_holds_with_finder_corrections`
  (≤ 20″ RMS; 3″ noise gives a 9″ dead zone, the integral learns the 1 %),
  `rendered_solves_and_noisy_truth_apply_corrections_and_agree_within_five_arcseconds`
  (both feeds under one law), `solves_at_the_five_second_cadence_hold_the_design_rate_error`
  (a tenth a second over 5 s removes half an error an interval), and
  `pi_rotates_…`'s integral line (20″ at 2 s is 6″/s under US1's cap, so US1 and US2 leave
  it as it is).
- **036's lapse tests** (`crates/finder/tests/motion/steering_claim.rs`): the lapsed step
  keeps 0.6 and its own gap pulse; the offset stays as the subs left it (FR-008's
  exception), so `crates/finder/tests/motion/steering_claim.rs:442-448` and
  `crates/finder/tests/motion/steering_claim.rs:712-731` read as today;
  `crates/finder/tests/motion/steering_claim.rs:702` takes approval 7.
- **036's cap tests** (`crates/finder/tests/console/steering_cap.rs`,
  `crates/finder/tests/motion/steering_cap.rs`): scripted trackers keep the default
  `longest_exposure_over_s`; no test starts a counted stack on them; unchanged.
- **036's route and MCP tests**: `crates/finder/tests/console/steering_cap.rs:577` compares
  the whole steering view before and after each refusal, which now carries `dead_zone`
  on both sides; `crates/finder/tests/mcp/steering.rs:122` takes approval 8.
- **032 and 057** (`crates/finder/tests/motion/imaging_track.rs`,
  `crates/finder/tests/motion/centre_aim.rs`): approvals 1 to 3. `crates/finder/tests/motion/centre_aim.rs:77-92`
  (an expired centring) reads the same under D1 (b): its second solve, with the frames
  running, measures the aim point before the centring. The imaging run's centring
  (`crates/finder/tests/motion/imaging_run_centring.rs`) reads `aim_moved` from a moved
  aim point, as before.
- **The backlash measurement** (`crates/finder/tests/motion/tracking/backlash.rs`) keeps
  its 10″ band under its new name.
- **The tracking night and keyhole tests** (`crates/finder/tests/motion/tracking/night.rs:348-396`,
  `crates/finder/tests/motion/tracking/keyhole.rs:326-509`): errors under 60″ at most,
  reached under the cap within their 30 s.
- **038's push tests** (`crates/finder/tests/motion/tracking/push.rs`,
  `crates/finder/tests/motion/tracking/push_back.rs`): read by 061 under its rule (28 of
  28 there); their Recenter is a GoTo.
- **The page**: `Tracking error (RMS, last minute)` keeps its row; the recorded fixture
  carries none of the new keys, so `TrackControl.test.tsx`, `ObserveMoreTrack.test.tsx`
  and `e2e/tracking.spec.ts` read as today. Night mode: the new text uses the readout's
  and the block's existing classes; `e2e/tracking.spec.ts`'s night check covers the region.

## Where B and A touch the same code

073 (A) lands first; this spec re-anchors on it. Each place, with what to keep:

1. `tracking.rs` `Shared::pointing`: A returns early while `restarting`. B's changes (US1
   cap, US2 noise and dead zone, US3 trim) go after that return, in the finder camera's branch.
2. `tracking.rs` `State`: A adds `ended_detail`; US2 adds `noise_arcsec` and
   `dead_zone_arcsec` after it.
3. `tracking.rs` `Control`: A adds `trouble_since` and `trouble`; US4 adds `travel` after
   them.
4. `tracking.rs` rate sends (the turn's, `serve_gaps`', `take_up`'s, `stop_axis`, `step`'s
   `stop_all`, the keyhole's): A bounds each call and rides out its failure; US4's
   `sent(i, rate)` goes before A's bounded call, its `0.0` before A's stop.
5. `tracking.rs` the start's `Control` and A's restart: US4's `travel` starts at default in
   both.
6. `session.rs` `begin_tracking`: A adds `with_journal`; US2's `set_dead_zone` follows it.
7. `session.rs` `track_live_pointing`: A sets the push to `Following` while `restarting`;
   US4's `seen` is written only while `checks_push` is true, which `restarting` is not.
8. `session.rs` `TrackView`/`TrackingReadout`: A adds `ended_detail` to `TrackView`; US6
   adds the readout's keys.
9. `imaging/steering.rs` `before_exposure`: A's one rule and pause words; US5's span in
   the first decision only.
10. `api.rs` module paragraph's `track` line: A adds `ended_detail?`; US6 the readout's
    keys.
11. README's Track paragraphs and `TrackControl.tsx`, `StackBlock.tsx`, `api.ts`: A's
    words and US7's rows sit side by side.

## Plan traps

1. **The size line.** *Check:* each story's whole diff under 64 KiB, so its raw estimate
   under about 47 KB, and none past about 85 % (raw × 1.35 / 65,536 B). Rates: Rust code
   edits ×2.2, a new test file ×1.05, README ×3.2, page code ×1.4, a new Vitest file 1.1 KB
   plus 1.45 KB a scenario, an existing test's changed text ×2.1 (about 650 B a hunk),
   docs ×1.39. New tests added to an existing test file count as a new test file.
   | Story | Parts (KB raw) | Total | % |
   |---|---|---|---|
   | US1 | session.rs 2.6 → 5.7, tracking.rs 0.6 → 1.3, solving.rs, relation.rs, mod.rs, run/console.rs, run.rs, centre.rs 2.2 → 4.8, README 0.9 → 2.9, GLOSSARY 0.4 → 0.6, aim_held.rs (seven tests) 11.5 → 12.1, mod line 0.1, imaging_track.rs 2 hunks 4.2, centre_aim.rs 2 hunks 3.8 | 35.5 | 73 |
   | US2 | tracking.rs 3.4 → 7.5, session.rs 0.8 → 1.8, steering.rs 0.9 → 2.0, routes.rs 0.5 → 1.1, tools.rs 0.6 → 1.3, README 0.8 → 2.6, pi_loop.rs five tests 8.0 → 8.4, dead_zone.rs (three tests) 5.5 → 5.8, mod line 0.1, pi_loop.rs 2 hunks 2.0, steering_claim.rs 1 hunk 0.7, mcp/steering.rs 2 hunks 1.6 | 35.0 | 72 |
   | US3 | tracking.rs 0.8 → 1.8, README 0.4 → 1.3, pi_loop.rs three tests 5.5 → 5.8, trim.rs (two tests) 4.5 → 4.7, mod line 0.1, pi_loop.rs 1 hunk 0.7 | 14.4 | 30 |
   | US4 | session.rs 2.2 → 4.8, tracking.rs 2.6 → 5.7, README 1.6 → 5.1, GLOSSARY 0.5 → 0.7, cadence.rs (rig and six tests) 15.0 → 15.8, mod line 0.1 | 32.2 | 66 |
   | US5 | steering.rs 1.2 → 2.6, tracking.rs 0.6 → 1.3, stack/service.rs 1.2 → 2.6, README 0.6 → 1.9, steering_stack.rs four tests and a tracker 8.0 → 8.4, steering_cap.rs one test 1.6 → 1.7 | 18.5 | 38 |
   | US6 | session.rs 1.3 → 2.9, api.rs 0.3 → 0.7, README 0.4 → 1.3, routes.rs four tests 6.0 → 6.3 | 11.2 | 23 |
   | US7 | TrackControl.tsx 0.6 → 0.8, StackBlock.tsx 0.4 → 0.6, ImagingSolveBlock.tsx 0.1, api.ts 0.4 → 0.6, TrackHoldsCentre.test.tsx (four tests) 6.9, ImagingSolveBlock.test.tsx 1 hunk 1.4 | 10.4 | 21 |
   US1 is the largest, at about 73 %; if its diff nears the line, its README text trims
   first, never a scenario.
2. **No stand-in pinned.** US1's scenarios pin the cap (10″/s), not 015's 0.6; US2's
   pin "more than 0.1″/s" outside the dead zone, not the law US3 replaces. Approval 6 is
   US3's only edit of an earlier story's law.
3. **The judge reads the words alone** (REFINEMENT-GAPS 069 US11, 070 US10). Every Then
   is literal: numbers, keys, words. No defined term stands in a Then; "the correction",
   "on the sky" and "the axis error" are the test's own helpers, defined in the file and
   named in each test's comment.
4. **A safety guard in the same story as what it guards.** The aim point at once (US1)
   lands with its cap and its push-check disarm (US1-S2, US1-S4).
5. **Every "changes nothing" with its state set.** FR-002's "a centring with a measured
   aim point sets nothing" is US1-S5, with the measured aim point in force before the
   centring.
6. **An FR on a reused component puts its file in the writes.** `set_steering` (FR-009)
   writes `mcp/tools.rs`; the run's `aim_moved` (FR-001) writes `imaging/run/console.rs`.
7. **Landed tests read from the files at 17760f7a**, not their specs (§ Shapes).
8. **Approvals name this spec's own new files too.** US3 adds to `pi_loop.rs` beside
   US2's new tests and changes none of them; approval 6 is a landed line.
9. **A named fixture must give the expected value.** US7-S2's recorded `tracking` session
   has no `distance_arcsec` (`crates/finder/web/src/test/fixtures/session-track.json`);
   US6-S3's dead zone of 1.6″ is the simulated mount's 1,620,000 counts a revolution
   (`crates/simulator/src/mount.rs:12`).
10. **Page stories commit nothing in `dist`** (#525). US7 touches only `src`.
11. **Re-anchor on 073** (§ Where B and A touch): rebuild this list against 073's landed
    code before the flip.

## Risks

- **The relation's reading quality.** Track now follows every measured aim point. A bad
  reading moves the telescope; 032's outlier window (120″, three in a row) and 10″ step
  bound it, and the cap makes the move slow enough to see.
- **Integral wind-up after a large error.** Reaching a 600″ aim point at 10″ a second, the
  integral may reach its 5 % limit; at a tenth a second it settles within about 20 s of
  arriving (7.5″ at most). Not removed: the same as 015 today above its band.
- **The trails at 25 s to 30 s.** The field night's ladder ran under 036 with errors of
  60″ to 160″ (the stale aim), so 036's rate trim was frozen by its large steps
  (`crates/finder/src/tracking.rs:1255-1256`) and the finder camera corrected nothing:
  part of those trails may be that, not only the sawtooth. Part 1 removes the large
  errors; the next field night's ladder (the owner's step 5) tells.
- **Model numbers.** D3 and D4 rest on a model fitted to one night; the next night's
  ladder and sub shifts (`tools/sub_shifts.py`) are the check.

## Builders

Scored on the five factors (the owner, 2026-12-05):

| Story | Size | Track/run state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Tier | Builder |
|---|---|---|---|---|---|---|---|
| US1 | 73 % | the aim point under Track, the push check's disarm, the cap | 3 | `tracking.rs`, README with US5 | `session.rs` (072), 057's re-take | Sol only | Sol |
| US2 | 72 % | Track's loop law, the noise, a setting reaching the tracker | 4 | `tracking.rs`, `steering.rs`, README with US5 | `tracking.rs` (060), `routes.rs` (072) | Sol only | Sol |
| US3 | 30 % | Track's loop law | 1 | `tracking.rs`, README with US5 and US6 | US2's | Sol only | Sol |
| US4 | 66 % | the push check, the gears' play | 0 | `session.rs` with US6, `tracking.rs` with US5 | `session.rs` (072) | Sol only | Sol |
| US5 | 38 % | steering math, stack state | 0 | `tracking.rs`, README with US1 to US4 and US6 | `steering.rs` (060), `stack/service.rs` (068) | either | Sol (the Ergo cap) |
| US6 | 23 % | readout arithmetic | 0 | `session.rs` with US4, README with US3 to US5 | `session.rs` (072) | Ergo | Ergo |
| US7 | 21 % | page words | 1 | none | `TrackControl.tsx` (069), `StackBlock.tsx` (070) | Ergo | Ergo |

The Sol-only list, for the owner: **US1** (the aim point Track holds, its safety cap and
the push check's disarm; edits three landed tests); **US2** (the loop's dead zone and
integral, and a setting that reaches a running tracker; edits four landed tests); **US3**
(the loop's proportional law; edits a landed test); **US4** (the push check and the gears'
play, 061's measured rule). Waves: wave 1 readies US1, US5 and US7 (one Ergo); wave 2 US2;
wave 3 US3 and US6 (one Ergo); wave 4 US4. Sol builds US1, then US5 while US1 tests and
queues, then US2, US3, US4.

## Prerequisites before this spec is flipped to `ready`

1. 073 landed, and this trio re-anchored on it (§ Where B and A touch the same code): the
   cites re-read, the `depends_on_landed` entry for 073 then valid.
2. The owner's answers to D1 to D5 and the Sol-only list.
3. 061 closed in the seat's notes once this spec carries its parts.

## Refinement Record

Drafted on 2026-12-08 by the plate-solver operator seat's spec agent against `main` at
17760f7a; nothing built or run (§ What was read). Writes come from the task text. Shared
writes name, for the first 074 story in chain order that writes an existing file, the
landed spec story that last wrote it on `main` (`merge_order`; every such spec is in
`depends_on_landed`). Later 074 stories that write a file an earlier one wrote follow it
by `depends_on_merged` and carry no entry. Stories that may build side by side and write
one file name each other with `disposition: concurrent`, matching spec.md § Work Graph's
`concurrent_with`. Every choice the record rests on is an owner decision or approval in
spec.md, open until the flip.

```yaml
version: 1
reviewed_revision: 17760f7a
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
        assertion: "aim 600 arcsec off, a solve, reads each second for 180 s: no track.push key, slip never marked, at the last read imaging camera within 25 arcsec of M42"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "measured aim in force, frames stopped, 120 arcsec push, a solve, a centring, frames on, 30 s: session aim equals the one before the centring within 1e-9; imaging camera within 25 arcsec of M42"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "tapped aim 390 arcsec off, frames stopped, a solve, a centring, frames on, 30 s: aim source measured within 1.5 px of the true eyepiece pixel; imaging camera within 25 arcsec of M42"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/motion/aim_held.rs
        status: new
        disposition: add
        assertion: "README holds 'measured aim point is in force from the next live solve, Track on or off' and 'at no more than 10″/s on the sky' and not 'held back instead of applied'; GLOSSARY holds 'while the relation has measured no aim point'"
        decision: "spec.md:US1-S7"
      - path: crates/finder/tests/motion/imaging_track.rs
        status: existing
        disposition: replace
        assertion: "renamed an_aim_reading_taken_while_track_is_on_applies_at_once_and_moves_gradually: aim source measured equal to relation.aim within 2 s, no held key; the 5 s within 60 arcsec and no slip kept; Track off changes the aim by nothing"
        decision: "spec.md:FR-001"
      - path: crates/finder/tests/motion/centre_aim.rs
        status: existing
        disposition: replace
        assertion: "S1: aim within 1.5 px of the true eyepiece pixel, and with frames running equal to relation.aim within 1e-9; every other check kept"
        decision: "spec.md:FR-002"
      - path: crates/finder/tests/motion/centre_aim.rs
        status: existing
        disposition: replace
        assertion: "renamed track_off_keeps_the_measured_aim: aim source measured after the solve; Track off after the centring leaves the aim as it was"
        decision: "spec.md:FR-001"
    preserved_behavior:
      - "032's aim readings, window, outliers and 10 arcsec step (FR-020 to FR-027): console/imaging_relation.rs and console/imaging_smoothing.rs pass unchanged"
      - "a tap and a reset (032 FR-022) and 062's Forget aim point clear the aim point and the centring mark: console/setup_switch.rs passes unchanged"
      - "057's centring step and refusals; its re-take with no measured aim point: centre_aim.rs S1 frames-stopped half and S2 read as today"
      - "the imaging run's centring turns Track off and on when a solve moves the aim point: motion/imaging_run_centring.rs passes unchanged"
      - "015's integral, 036's lapsed step and gap pulses are unchanged by the cap"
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
      - crates/finder/src/imaging/solving.rs
      - crates/finder/src/imaging/relation.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/imaging/run/console.rs
      - crates/finder/src/imaging/run.rs
      - crates/finder/README.md
      - GLOSSARY.md
      - crates/finder/tests/motion/aim_held.rs
      - crates/finder/tests/motion/main.rs
      - crates/finder/tests/motion/imaging_track.rs
      - crates/finder/tests/motion/centre_aim.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 072, whose US3 last changed session.rs (99aa8f92); 074's US2 and US4 write it after US1"
      - path: crates/finder/src/tracking.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US5
        disposition: merge_order
        reason: "074 depends_on_landed 060, whose US5 last changed tracking.rs (91fc4281); 074's US2 to US4 write it after US1"
      - path: crates/finder/src/centre.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US5
        disposition: merge_order
        reason: "074 depends_on_landed 060, whose US5 last changed centre.rs (91fc4281)"
      - path: crates/finder/src/imaging/solving.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 060, whose US3 last changed solving.rs (fc5435f5)"
      - path: crates/finder/src/imaging/relation.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US8
        disposition: merge_order
        reason: "074 depends_on_landed 062, whose US8 last changed relation.rs (5ead4087)"
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US8
        disposition: merge_order
        reason: "074 depends_on_landed 062, whose US8 last changed imaging/mod.rs (5ead4087)"
      - path: crates/finder/src/imaging/run/console.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US6
        disposition: merge_order
        reason: "074 depends_on_landed 066, whose US6 last changed run/console.rs (05d395d9)"
      - path: crates/finder/src/imaging/run.rs
        other_spec: 057-imaging-solve-centres-the-target
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 057, whose US3 last changed run.rs (30f6c00e)"
      - path: crates/finder/README.md
        other_spec: 069-observe-shows-one-target-first
        other_story: US9
        disposition: merge_order
        reason: "074 depends_on_landed 069, whose US9 last changed README.md (a81a7261); US2 to US4 follow US1, US5 and US6 build beside (concurrent)"
      - path: GLOSSARY.md
        other_spec: 063-console-pages-share-a-frame
        other_story: US8
        disposition: merge_order
        reason: "074 depends_on_landed 063, whose US8 last changed GLOSSARY.md (2566c487); 074's US4 writes it after US1"
      - path: crates/finder/tests/motion/main.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US15
        disposition: merge_order
        reason: "074 depends_on_landed 062, whose US15 last changed motion/main.rs (11e7c64f); 074's US2 writes it after US1"
      - path: crates/finder/tests/motion/imaging_track.rs
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US4
        disposition: merge_order
        reason: "074 depends_on_landed 032, whose US4 last changed imaging_track.rs (ee3d9c43)"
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
        assertion: "every landed test in the file passes unchanged; adds a test: PI rig, 21 pointings 2 s apart alternating +1 and -1 arcsec east: noise_arcsec 1.0 and dead_zone_arcsec 3.0 within 1e-9; every correction after the first pointing at most 0.05 arcsec/s"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: 21 pointings alternating +0.2 and -0.2 arcsec east: noise_arcsec 0.2 and dead_zone_arcsec 1.6 within 1e-9"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: four pointings alternating 1 arcsec: noise_arcsec None, dead_zone_arcsec 1.6 within 1e-9"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: ten pointings at (1, 0) 2 s apart: offset -0.6/60 x 9 x axis error of (1, 0) within 0.002 arcsec/s; every correction after the second pointing within 0.002 of the offset after the one before"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: a 3 arcsec dead zone: azimuth corrections for 2 s after (2.5, 0) within 0.05 of the offset; one after (4, 0) more than 0.1 from it"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/motion/dead_zone.rs
        status: new
        disposition: add
        assertion: "centring rig, PUT steering dead_zone 2: 200 with steering.dead_zone 2, session imaging.steering.dead_zone 2, the tracker's dead_zone_arcsec the larger of 2 x noise_arcsec and 1.6 before and after Track off and on"
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/motion/dead_zone.rs
        status: new
        disposition: add
        assertion: "MCP set_steering dead_zone 0.5 and 11: errors 'the dead zone must be a number from 1 to 10'; PUT dead_zone 11 answers 400 with it; dead_zone stays 3; set_steering dead_zone 4 answers steering.dead_zone 4"
        decision: "spec.md:US2-S7"
      - path: crates/finder/tests/motion/dead_zone.rs
        status: new
        disposition: add
        assertion: "README holds 'three times the finder camera's frame-to-frame noise', 'never under two counts of the mount's coarser axis' and 'dead_zone'"
        decision: "spec.md:US2-S8"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: replace
        assertion: "renamed errors_inside_the_dead_zone_move_no_proportional_term: errors under 10 arcsec kept; offset at most 0.05 arcsec/s; every rate the feed-forward plus at most 0.05"
        decision: "spec.md:FR-008"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: replace
        assertion: "held_integral: pointing(0.3, 0.4) in place of (3.0, 4.0); the held offset alone applies; clamp, stop and restart checks kept"
        decision: "spec.md:FR-007"
      - path: crates/finder/tests/motion/steering_claim.rs
        status: existing
        disposition: replace
        assertion: "lapse test: pointing(0.3, 0.4) in place of (3.0, 4.0); the gap steps nothing"
        decision: "spec.md:FR-007"
      - path: crates/finder/tests/mcp/steering.rs
        status: existing
        disposition: replace
        assertion: "renamed listing_describes_five_optional_non_nullable_settings: plan.md's description; keys dead_zone, on, rate_share, smear_px, step_share; dead_zone a number"
        decision: "spec.md:FR-009"
    preserved_behavior:
      - "the backlash measurement's 10 arcsec settled band: tracking/backlash.rs passes unchanged"
      - "036's lapse keeps the offset as the subs left it: steering_claim.rs:442-448 and :712-731 pass unchanged"
      - "the four other steering settings, their words and run-only defaults: console/steering_cap.rs:577 passes unchanged"
      - "015's PI tests one_percent_fast, rendered_solves, five_second_cadence and pi_rotates pass unchanged under US2"
    checks:
      development:
        - "cargo nextest run -p finder --locked --test motion -E 'test(/^tracking::/) | test(/^dead_zone::/) | test(/^steering/)'"
        - "cargo nextest run -p finder --locked --test mcp steering"
        - "cargo nextest run -p finder --locked --test console steering"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/tracking.rs
      - crates/finder/src/session.rs
      - crates/finder/src/imaging/steering.rs
      - crates/finder/src/imaging/routes.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/motion/tracking/pi_loop.rs
      - crates/finder/tests/motion/steering_claim.rs
      - crates/finder/tests/mcp/steering.rs
      - crates/finder/tests/motion/dead_zone.rs
      - crates/finder/tests/motion/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/steering.rs
        other_spec: 060-goto-and-track-follow-a-planet
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 060, whose US3 last changed steering.rs (fc5435f5); 074's US5 writes it beside (concurrent)"
      - path: crates/finder/src/imaging/routes.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US1
        disposition: merge_order
        reason: "074 depends_on_landed 072, whose US1 last changed routes.rs (129d24b1)"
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
      - path: crates/finder/tests/mcp/steering.rs
        other_spec: 040-stack-waits-for-steady
        other_story: US11
        disposition: merge_order
        reason: "074 depends_on_landed 040, whose US11 last changed mcp/steering.rs (6d79292b)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: (0, 0) then (12, -16) 2 s later: every correction for 2 s is -0.1 x axis error of (12, -16) plus the offset after it, within 0.002 arcsec/s"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: (0, 0) then (600, 0): every correction for 2 s less the offset 10.0 arcsec/s long on the sky within 0.01 and against the error"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: 1 % fast mount, noisy truth every 2 s for 600 s: last eight minutes RMS at most 20 arcsec; no correction on the sky longer than 11.1 arcsec/s"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/motion/tracking/trim.rs
        status: new
        disposition: add
        assertion: "push rig, 10 arcmin push up, follow 5 s later, errors from the followed place each second for 120 s: true eyepiece over 540 arcsec from M42 at every read; within 60 arcsec of the followed place from 30 s"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/motion/tracking/trim.rs
        status: new
        disposition: add
        assertion: "README holds 'a tenth of the error each second' and 'a followed push keeps the rate it learned'"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/motion/tracking/pi_loop.rs
        status: existing
        disposition: replace
        assertion: "pi_rotates: correction -0.1 x axis_error + offset in place of -0.6 x axis_error / 2 + offset; rotation, sign, sec(E) and the integral line kept"
        decision: "spec.md:FR-011"
    preserved_behavior:
      - "the lapsed step keeps 0.6 of the error in a gap (036): steering_claim.rs passes unchanged"
      - "038's push tests: tracking/push.rs and push_back.rs pass unchanged"
      - "US2's new pi_loop.rs tests pass unchanged (they pin the dead zone, not the law)"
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
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 072, whose US3 last changed tracking/mod.rs (99aa8f92); 074's US4 writes it after US3"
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
        assertion: "every landed test in the file passes unchanged; adds a test: M42 rig: longest_exposure_over_s over 600 s equals the smallest of turn over the test's rotation at now, each whole minute to 10 and now + 600 s; larger than longest_exposure_ahead_s; over 3600 s equals longest_exposure_ahead_s exactly"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/motion/steering_stack.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: span rig, a stack of 8 at 15 s: first sub 15 s, no shortened key, steering limited false"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/motion/steering_stack.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: span rig, a stack with no count at 15 s: first sub 7.5 s, limited true while it runs, shortened {asked_s 15, taken_s 7.5} from the first sub to after the stop, MCP get_stack too"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/motion/steering_stack.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: span rig, a stack of 100: first sub 7.5 s and shortened {asked_s 15, taken_s 7.5}"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/motion/steering_stack.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: README holds 'the field rotation of the stack's own span' and 'shortened'"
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
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US2
        disposition: concurrent
        reason: "US5 builds beside US2; US5 writes the span and the first decision, US2 the dead_zone setting and view field"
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
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US2
        disposition: merge_order
        reason: "074 depends_on_landed 068, whose US2 last changed stack/service.rs (cff604b0)"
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
        assertion: "every landed test in the file passes unchanged; adds a test: readout rig, pointings (12,-9), (14,-9), (10,-9), (12,-7), (12,-11): distance_arcsec 15.0, scatter_arcsec sqrt 3.2, rms_arcsec sqrt 228.2, each within 1e-9"
        decision: "spec.md:US6-S1"
      - path: crates/finder/tests/motion/tracking/routes.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: tracking_offset a two-element array equal to the tracker's within 1e-12; dead_zone_arcsec equal to the tracker's"
        decision: "spec.md:US6-S2"
      - path: crates/finder/tests/motion/tracking/routes.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: one pointing: no noise_arcsec key; dead_zone_arcsec 1.6 within 1e-9"
        decision: "spec.md:US6-S3"
      - path: crates/finder/tests/motion/tracking/routes.rs
        status: existing
        disposition: preserve
        assertion: "every landed test in the file passes unchanged; adds a test: README holds 'distance_arcsec', 'scatter_arcsec' and 'tracking_offset'"
        decision: "spec.md:US6-S4"
    preserved_behavior:
      - "rms_arcsec, field rotation and longest exposure as 015 FR-016 has them: tracking/routes.rs:337-345 passes unchanged"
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
        other_spec: 069-observe-shows-one-target-first
        other_story: US9
        disposition: merge_order
        reason: "074 depends_on_landed 069, whose US9 last changed api.rs (a81a7261)"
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
      - path: crates/finder/web/src/components/TrackHoldsCentre.test.tsx
        status: new
        disposition: add
        assertion: "ImagingSolveBlock with relation held true: no 'waits until Track is off'"
        decision: "spec.md:US7-S4"
      - path: crates/finder/web/src/components/ImagingSolveBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "a relation with held true shows no 'The measured aim point waits until Track is off.'; the case without held kept"
        decision: "spec.md:FR-026"
    preserved_behavior:
      - "Tracking error (RMS, last minute), Field rotation and Longest exposure rows: TrackControl.test.tsx, ObserveMoreTrack.test.tsx and e2e/tracking.spec.ts pass unchanged"
      - "the page's night rule: e2e/tracking.spec.ts's night check passes unchanged"
    checks:
      development:
        - "npx vitest run src/components/TrackHoldsCentre.test.tsx src/components/ImagingSolveBlock.test.tsx src/components/TrackControl.test.tsx"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/TrackControl.tsx
      - crates/finder/web/src/components/StackBlock.tsx
      - crates/finder/web/src/components/ImagingSolveBlock.tsx
      - crates/finder/web/src/components/ImagingSolveBlock.test.tsx
      - crates/finder/web/src/components/TrackHoldsCentre.test.tsx
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/api.ts
        other_spec: 070-image-holds-the-run-first
        other_story: US14
        disposition: merge_order
        reason: "074 depends_on_landed 070, whose US14 last changed api.ts (efe1f28e)"
      - path: crates/finder/web/src/components/TrackControl.tsx
        other_spec: 069-observe-shows-one-target-first
        other_story: US6
        disposition: merge_order
        reason: "074 depends_on_landed 069, whose US6 last changed TrackControl.tsx (9960d420)"
      - path: crates/finder/web/src/components/StackBlock.tsx
        other_spec: 070-image-holds-the-run-first
        other_story: US14
        disposition: merge_order
        reason: "074 depends_on_landed 070, whose US14 last changed StackBlock.tsx (efe1f28e)"
      - path: crates/finder/web/src/components/ImagingSolveBlock.tsx
        other_spec: 032-imaging-solve-and-aim-point
        other_story: US6
        disposition: merge_order
        reason: "074 depends_on_landed 032, whose US6 last changed ImagingSolveBlock.tsx (b507edc8)"
      - path: crates/finder/web/src/components/ImagingSolveBlock.test.tsx
        other_spec: 070-image-holds-the-run-first
        other_story: US3
        disposition: merge_order
        reason: "074 depends_on_landed 070, whose US3 last changed ImagingSolveBlock.test.tsx (40a8ad89)"
    open_questions: []
```
