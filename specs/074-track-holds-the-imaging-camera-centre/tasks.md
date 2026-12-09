---
description: "Task list for 074-track-holds-the-imaging-camera-centre: Track Holds the Imaging Camera's Centre"
---

# Tasks: Track Holds the Imaging Camera's Centre

**Prerequisites** (plan.md § Prerequisites):
- every spec in `depends_on_landed` has landed on `main`: met (073 landed; this trio was
  re-anchored on it at d1b2265a on 2026-12-09, plan.md § Where B and A touch the same
  code);
- the owner decisions D1 to D5 in spec.md are answered, and the Sol-only list: met
  (2026-12-08, spec.md § Clarifications);
- place 8 of plan.md § Where B and A touch the same code: met (2026-12-09, the owner's
  (a): US1's README sentence);
- cynical review round 1, folded: met (this revision);
- no operator-staged file is needed: met (every request, fixture and tracker a test uses
  is written in the test).

**Rules for every story:**
- Edit no existing test but the lines owner approvals 1 to 7 name, as each says (from/to
  there). New tests go where the story's tasks say: a new file, or added after the last
  test of an existing file the tasks name, changing none of its tests. Never edit a golden,
  fixture, `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or
  `.specify/`. If any other existing test fails, stop and escalate with its exact output
  (plan.md § Risks names the ones to watch).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates. No crate is added;
  `Cargo.toml`, `Cargo.lock` and `proto/` are never edited; only `set_session` among MCP
  tools changes (US2); nothing under `crates/finder/web/dist` is committed (#525).
- Copy the words of spec.md's scenarios, FRs and plan.md's README and glossary sentences
  exactly. Say "imaging camera" and "finder camera", never "finder" alone, in every
  message. Every new public item has its doc comment (`cargo doc -D warnings`).
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. No committed text names a host, network, place, observer or machine
  timing.

## Phase 1: User Story 1 - Track holds the imaging camera's measured centre, reached gradually (Priority: P1)

- [ ] T001 [US1] Create `crates/finder/tests/motion/aim_held.rs` with one test for each of
  US1-S1, US1-S2, US1-S3, US1-S4, US1-S5, US1-S6, US1-S7, US1-S8, US1-S9 and US1-S10 on
  `super::centre::Rig` (its aim setter written in the file), and add `mod aim_held;` to
  `crates/finder/tests/motion/main.rs` in its sorted place. Before T002 and T003, US1-S1,
  US1-S3, US1-S6, US1-S9 and US1-S10 fail; US1-S2, US1-S4, US1-S5, US1-S7 and US1-S8 guard
  what must not change.
- [ ] T002 [US1] In `crates/finder/src/session.rs`: the 5′ gate in `set_measured_aim`, a
  held aim point applied by a Track-on request that starts a tracker, the relation's mark
  and its gate on the re-take, and `aim_changed_at` (FR-001, FR-002, plan.md § The aim
  point). In `crates/finder/src/centre.rs`, the refusal after the aim point moved and
  `AGE_S`'s doc (FR-004). In `crates/finder/src/imaging/run/console.rs`, the repoint's
  comment (FR-006).
- [ ] T003 [US1] In `crates/finder/src/tracking.rs`, add `CORRECTION_LIMIT_ARCSEC_PER_S`
  and cap the finder camera's proportional term on the sky (FR-003); nothing else in the
  loop changes.
- [ ] T004 [US1] Edit `crates/finder/tests/motion/centre_aim.rs` (approvals 1 and 2),
  exactly as spec.md says.
- [ ] T005 [US1] Write the README's and the glossary's sentences of plan.md § The aim
  point in `crates/finder/README.md` and `GLOSSARY.md` (FR-006), keeping the words
  `crates/finder/tests/mcp/centre.rs` pins (plan.md § Shapes).

## Phase 2: User Story 2 - The dead zone follows the finder camera's own noise, and the rate learns inside it (Priority: P1)

- [ ] T006 [US2] Add tests for US2-S1, US2-S2, US2-S3, US2-S4 and US2-S5 after the last test
  of `crates/finder/tests/motion/tracking/pi_loop.rs`, on its `Rig`; add US2-S6's unit test
  to `crates/finder/src/tracking.rs`; create `crates/finder/tests/motion/dead_zone.rs` with
  US2-S7, US2-S8, US2-S9 and US2-S10 on `super::centre::Rig` and `crate::support::mcp`, and
  add `mod dead_zone;` to `crates/finder/tests/motion/main.rs`. Before T007 and T008 the
  tests that read `noise_arcsec`, `dead_zone_arcsec`, the floor, the session's `dead_zone` or
  the README fail.
- [ ] T007 [US2] In `crates/finder/src/tracking.rs`, rename the backlash band, add the
  median noise, the dead zone and its floor, `State::noise_arcsec` and `dead_zone_arcsec`,
  `Tracker::set_dead_zone`, `Tracker::aim_moved`, and the integral from every pointing
  while the subs do not steer (FR-007 to FR-009, FR-011, plan.md § The dead zone): the two
  `State` fields with their defaults in `impl Default for State`, which every start and
  073's restart build from, and the loop's changes after 073's `restarting` return.
- [ ] T008 [US2] Add the session's `dead_zone` and the aim-change report:
  `crates/finder/src/session.rs` (`SessionEdit`, `Values`, the edit's hand-over, the call
  in `begin_tracking` after the tracker 073 builds with `with_journal` is put in its `Arc`,
  `aim_moved` at every aim change) and `crates/finder/src/mcp/tools.rs` (`set_session`)
  (FR-010).
- [ ] T009 [US2] Edit `crates/finder/tests/motion/tracking/pi_loop.rs` (approvals 3 and 4),
  `crates/finder/tests/motion/steering_claim.rs` (approval 6),
  `crates/finder/tests/mcp/session_rotation.rs` and
  `crates/finder/tests/mcp/session_tools.rs` (approval 7), exactly as spec.md says.
- [ ] T010 [US2] Write plan.md § The dead zone's README text in `crates/finder/README.md`.

## Phase 3: User Story 3 - Track removes errors as gentle rate changes (Priority: P1)

- [ ] T011 [US3] Add tests for US3-S1, US3-S2, US3-S3, US3-S4 and US3-S5 after the last test
  of `crates/finder/tests/motion/tracking/pi_loop.rs`; create
  `crates/finder/tests/motion/tracking/trim.rs` with US3-S6 and US3-S7 on
  `crate::support::tracker::Rig`, and add `mod trim;` to
  `crates/finder/tests/motion/tracking/mod.rs`. Before T012, US3-S1, US3-S2, US3-S4,
  US3-S6 and US3-S7 fail; US3-S3 and US3-S5 guard what must not change.
- [ ] T012 [US3] In `crates/finder/src/tracking.rs`, add `TRIM_SHARE_PER_S` and
  `TRIM_HOLD_S` and make the proportional term a tenth of the error a second, held at most
  6 s (FR-012, FR-013).
- [ ] T013 [US3] Edit `crates/finder/tests/motion/tracking/pi_loop.rs:518` (approval 5), and
  write plan.md § The trim's README text in `crates/finder/README.md`.

## Phase 4: User Story 4 - Track's own lag at slow frames is never read as a push (Priority: P1)

- [ ] T014 [US4] Create `crates/finder/tests/motion/tracking/cadence.rs` with the cadence
  rig and one test for each of US4-S1, US4-S2, US4-S3, US4-S4, US4-S5 and US4-S6, and add
  `mod cadence;` to `crates/finder/tests/motion/tracking/mod.rs`. Before T015 US4-S1,
  US4-S2 and US4-S6 fail.
- [ ] T015 [US4] In `crates/finder/src/tracking.rs`, add `Travel`, `Control::travel`,
  `Shared::sent` right before every rate send inside 073's bounded `self.call(…)`, and
  `Tracker::untaken_play_deg` (FR-016); in `crates/finder/src/session.rs`,
  `SKY_ARCSEC_PER_S`, `TrackRun::seen` and the growth rule in `track_live_pointing`, after
  073's `restarting` branch and before Step 2 (FR-014, FR-015, FR-017, plan.md § The push
  check and § Where B and A touch the same code, places 3 to 5 and 7).
- [ ] T016 [US4] Write plan.md § The push check's six sentences in `crates/finder/README.md`
  and its glossary sentence in `GLOSSARY.md` (FR-018, FR-019).

## Phase 5: User Story 5 - A stack says when its subs are shortened, and judges the limit over its own span (Priority: P2)

- [ ] T017 [US5] Add US5-S1 after the last test of
  `crates/finder/tests/motion/steering_cap.rs`, and US5-S2, US5-S3, US5-S4 and US5-S5 with
  their tracker after the last test of `crates/finder/tests/motion/steering_stack.rs`.
  Before T018 they fail.
- [ ] T018 [US5] In `crates/finder/src/imaging/steering.rs` add
  `Steered::longest_exposure_over_s` with its default, `Steering::set_span` and the span in
  the first decision; in `crates/finder/src/tracking.rs` the limit over a span; in
  `crates/finder/src/imaging/stack/service.rs` the span, set after `steering.hold()`, and
  `shortened` beside 073's `paused` (FR-020, FR-021, plan.md § Where B and A touch the
  same code, places 10 and 11).
- [ ] T019 [US5] Write plan.md § The stack's span's README text in `crates/finder/README.md`.

## Phase 6: User Story 6 - Track's readout shows distance beside scatter, and its tracking offset (Priority: P2)

- [ ] T020 [US6] Add US6-S1, US6-S2, US6-S3 and US6-S4 after the last test of
  `crates/finder/tests/motion/tracking/routes.rs`, on its rig. Before T021 they fail.
- [ ] T021 [US6] In `crates/finder/src/session.rs`, add the readout's keys (FR-023); in
  `crates/finder/src/api.rs`'s module paragraph and `crates/finder/README.md`, plan.md
  § The readout's words (FR-024), in the readout sentence and not in the `track: {…}`
  line that 073's tests pin.

## Phase 7: User Story 7 - The page shows distance, scatter and a shortened stack (Priority: P3)

- [ ] T022 [US7] Create `crates/finder/web/src/components/TrackHoldsCentre.test.tsx` with
  US7-S1, US7-S2 and US7-S3. Before T023 US7-S1 and US7-S3 fail.
- [ ] T023 [US7] In `crates/finder/web/src/api.ts` and in `TrackControl.tsx` and
  `StackBlock.tsx` (both under `crates/finder/web/src/components/`), plan.md § The page
  (FR-025, FR-026), beside 073's restart, ending and `paused` lines.

## Verification (every story, before proposing)

- `cargo fmt --all --check`, `cargo clippy --workspace --all-targets --all-features
  --locked -- -D warnings`, the story's development checks (plan.md § Refinement Record),
  then the gates.
