---
description: "Task list for 060-goto-and-track-follow-a-planet: GoTo and Track Follow a Planet"
---

# Tasks: GoTo and Track Follow a Planet

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at b9a40ac0 but for 057's
  US6; waits for the seat's final re-anchor on the newest `main` at the flip;
- 052 to 055 have landed and the trio is re-anchored on that `main`, with FR-003's
  invariant placed in 055's nudge: met at b9a40ac0, with 057's centring and the nudge's
  test, US5-S3, in US5 (FR-017);
- the owner decisions in spec.md are settled: answered by the owner on 2026-11-28
  ("Flip 060, all recs"); waits for the flip, where the seat writes the answers;
- every story has been probe-built from this text: met for fold r1 on `probe/060`
  (07b2336a to 0d01ed22), for probe round 1 on `probe/060-r1` (7a563ab0 to 26c7e0ba,
  0 blocking, 12 clarity), folded with its proofs to 23ab121a, and for round 2, from
  the re-anchored text, on `probe/060-r2` (14edc018 to 4ad1f3f5, 0 blocking, 11
  clarity), folded with its proofs to c4af537a;
- the page half has run once: met on both earlier probes (`CI=1 npm run e2e` at each
  story's tip and at 23ab121a), 41 of 41 on the replay onto `main` at the re-anchor, at
  round 2's US4 and US5 tips and at c4af537a;
- no operator-staged file is needed: met.

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`. If an existing test fails, stop and
  escalate with its exact output. A test file an earlier story of this spec created is
  an existing test. The exceptions: each story's `mod` lines in
  `crates/finder/tests/console/main.rs`, `crates/finder/tests/motion/main.rs` or
  `crates/finder/tests/mcp/main.rs`, and US4's two list entries in
  `crates/finder/web/playwright.config.ts` (spec owner approval 7).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates.
- `targets::search` (`crates/finder/src/targets.rs:251`) and its unit tests, the
  catalog's data, `crates/finder/src/ephemeris.rs`, the simulator, the scope node, the
  plate solver's crates and the databases are never touched, and nothing is added under
  `crates/finder/tests/support/`.
- Copy the words of spec.md's FRs and of plan.md § Interfaces exactly, the README's and
  the glossary's among them, and Schlyter's table and terms digit for digit. Say "finder
  camera", never "finder" alone, in every message and label.
- No test downloads anything, and no test writes outside `CARGO_TARGET_TMPDIR` or the
  test support's `Scratch`. Run no tool the gates don't run, and do not set
  `CARGO_TARGET_DIR`.
- The results said here before each story's implementation are the probe's
  (plan.md § What was run and what was read), run on the story before it.

## Phase 1: User Story 1 - The console knows where each planet is (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/planet_places.rs` with the
  reference places of spec.md § User Scenarios written as literals (a
  `type Places = [(f64, f64); 7];` keeps clippy's type complexity down), Meeus 33.a, and
  one `#[test]` for each of US1-S1, US1-S2, US1-S3 and US1-S4, reaching each planet
  through `targets::planets()` (US1's `find` knows none), and add `mod planet_places;`
  to `crates/finder/tests/console/main.rs` before `mod pointing;`
  (`crates/finder/tests/console/main.rs:65`). Before T002 and T003 the binary does not
  build (no `finder::planets`, no `targets::planets`, no `Target::place`; run).

### Implementation

- [ ] T002 [US1] Create `crates/finder/src/planets.rs` with its module doc, the four
  constants, `Body`, `Body::ALL`, `name`, `named` and `place`, Schlyter's table as one
  `#[rustfmt::skip]` constant and the perturbations, as plan.md § Interfaces gives them
  (FR-001, FR-002), and add `pub mod planets;` to `crates/finder/src/lib.rs` after
  `pub mod mount_sky;`.
- [ ] T003 [US1] In `crates/finder/src/catalog.rs`, add `Family::Planet` after `Star`,
  with its `similar` and `plural` arms; in `crates/finder/src/targets.rs`, add
  `Target::body` and `Target::at` with FR-003's invariant in the field's doc,
  `body: None, at: 0.0` in the catalog's parser, `Target::place`, `Target::at` and
  `Target::hold`, and `targets::planets()`, each as plan.md § Interfaces gives it; leave
  `find`, `search` and `SearchResult` as they are (FR-003).
- [ ] T004 [US1] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-001 to FR-003; US1-S1, US1-S2, US1-S3, US1-S4).

## Phase 2: User Story 2 - A planet is a target: the session, guidance, GoTo and Track (Priority: P1)

### Tests first

- [ ] T005 [US2] Create `crates/finder/tests/console/planet_targets.rs` with the console
  rig of spec.md § User Scenarios, a helper that sends a `PUT /api/session` and reads
  its JSON, MERCURY_DUSK, and one `#[tokio::test]` for each of US2-S1 and US2-S2, and
  add `mod planet_targets;` to `crates/finder/tests/console/main.rs` after
  `mod planet_places;`. On US1 `find` answers no planet, so both fail on their first
  assertion (404 for `saturn` and for `Saturn`; run).
- [ ] T006 [US2] Create `crates/finder/tests/motion/planets.rs` with the GoTo rig and
  the tracker rig, the eyepiece's error from a place as spec.md defines it, Astronomy
  Engine's Venus at VENUS_HOUR, + 1200 s and + 1800 s, and one
  `#[tokio::test(start_paused = true)]` for each of US2-S3, US2-S4, US2-S5 and US2-S6,
  US2-S5 setting the node's frame interval to 2 s with `rig.controls` once Track is on
  (a quarter of the live solves of the rig's 500 ms), and add `mod planets;` to
  `crates/finder/tests/motion/main.rs` in its alphabetical place. On US1, US2-S3 and
  US2-S5 fail in `find` (`unknown target`); US2-S4 ends 92.5″ from Astronomy Engine's
  Venus 1,800 s on; US2-S6's followed place does not move (run).

### Implementation

- [ ] T007 [US2] In `crates/finder/src/targets.rs`, make `find` answer a planet's entry
  for a name `Body::named` knows, with its new doc comment (FR-004; plan.md
  § Interfaces).
- [ ] T008 [US2] In `crates/finder/src/session.rs`, make `SessionView::target` an
  `Option<Target>` read with `Target::at`, pass `&target` to `pushto::class` in
  `track_target`, set the track view's target with `at(time)` and its readout's place
  with `place(time)`, and read the live pointing's error and separation from
  `target.place(now)`; in `crates/finder/src/pushto.rs`, read `class` and `guidance` at
  `target.at(time)` and add `position` for the rising (FR-005, FR-007, FR-009).
- [ ] T009 [US2] In `crates/finder/src/goto.rs`, read `target.place(time)` in
  `Planner::plan` and `target.place(pointing.time)` in the correction, and drop
  `GoTo::target`'s `.cloned()`; in `crates/finder/src/tracking.rs`, hold the followed
  place with `Target::hold`, answer `Tracker::target` with `place(now)`, and read
  `place(time)` in the wind, `Shared::place` and `Shared::axis_frame` (FR-008 to
  FR-010).
- [ ] T010 [US2] Check the US2 rows of plan.md § Readers against all of
  `crates/finder/src/` (plan.md § Plan traps 8), then run the `lint` and `test` gates
  with every existing test unchanged and green, then commit the green story (FR-004,
  FR-005, FR-007 to FR-010; US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US2-S6).

## Phase 3: User Story 3 - Search lists the planets, and an imaging run reads a planet at its moment (Priority: P2)

### Tests first

- [ ] T011 [US3] Create `crates/finder/tests/console/planet_search.rs` with the console
  rig and one `#[tokio::test]` for US3-S1, and add `mod planet_search;` to
  `crates/finder/tests/console/main.rs` after `mod planet_places;`. On US2 search lists
  no planet, so it fails on `sat` (`["NGC 7009"]`; run).
- [ ] T012 [US3] Create `crates/finder/tests/motion/planet_readers.rs` with the imaging
  rig of spec.md § User Scenarios and its "taken and solved", Astronomy Engine's Venus
  at VENUS_HOUR and + 1800 s, a tracker of the test's own implementing `Steered` with
  `target_at`, and one `#[tokio::test(start_paused = true)]` for each of US3-S2, US3-S3
  and US3-S4, and add `mod planet_readers;` to `crates/finder/tests/motion/main.rs`
  in its alphabetical place. On US2 the binary does not build (`target_at` is no member
  of `Steered`); without US3-S4's test, US3-S2 fails with an offset of 184.3″ and US3-S3
  fails at its second solve, which the `target` hint does not solve (run).

### Implementation

- [ ] T013 [US3] In `crates/finder/src/targets.rs`, make `SearchResult::object` a
  `Target` set to `object.at(time)`; in `crates/finder/src/api.rs`, list the planets
  first in `search` (FR-006; plan.md § Interfaces).
- [ ] T014 [US3] In `crates/finder/src/imaging/run/console.rs`, measure the centring from
  the target found again by the `RunTarget`'s id at the frame's mid-exposure; in
  `crates/finder/src/imaging/solving.rs` and `crates/finder/src/imaging/mod.rs`, key the
  last solve by the target's id; in `crates/finder/src/imaging/steering.rs`, add the
  provided `Steered::target_at` and ask it in `accepted`, writing none of the words
  `steering_source_uses_only_mount_neutral_terms` forbids; in
  `crates/finder/src/tracking.rs`, add `Tracker::target_at`, answer `target` with it,
  and implement `Steered::target_at` for `Tracker` (FR-016; plan.md § Interfaces).
- [ ] T015 [US3] Check every row of plan.md § Readers against all of
  `crates/finder/src/` (plan.md § Plan traps 8), then run the `lint` and `test` gates
  with every existing test unchanged and green, then commit the green story (FR-006,
  FR-016; US3-S1, US3-S2, US3-S3, US3-S4).

## Phase 4: User Story 4 - MCP, the README, the glossary and the page carry the planets (Priority: P2)

### Tests first

- [ ] T016 [US4] Create `crates/finder/tests/mcp/planets.rs` with one `#[tokio::test]`
  for US4-S1 on the MCP rig and one `#[test]` for US4-S2 reading `README.md` from
  `CARGO_MANIFEST_DIR` and `GLOSSARY.md` from two folders above it, and add
  `mod planets;` to `crates/finder/tests/mcp/main.rs` in its alphabetical place. On US3
  the descriptions and words differ, so both fail (run).
- [ ] T017 [US4] Create `crates/finder/web/src/components/PlanetTarget.test.tsx` with
  Jupiter's answer and one test for each of US4-S3, US4-S4 and US4-S5, and
  `crates/finder/web/e2e/planets.spec.ts` with the off-red count of
  `e2e/tools-focus.spec.ts` and one test for US4-S6, its site and target put back in a
  `finally`; add owner approval 7's two entries to
  `crates/finder/web/playwright.config.ts`. On US3 the typecheck fails (`"planet"` is no
  `Family`; run).

### Implementation

- [ ] T018 [US4] In `crates/finder/src/mcp/tools.rs`, give `set_target` and
  `search_targets` FR-011's descriptions; add the README's paragraph and section and the
  glossary's words as plan.md § Interfaces and FR-012 and FR-013 give them.
- [ ] T019 [US4] In `crates/finder/web/src/`, add `"planet"` to `Family` and `body` to
  `Target` in `api.ts`, the planet's case, comment and label in
  `components/Symbol.tsx`, `.object-planet` and `.icon-planet` in `index.css`, and the
  hint in `components/TargetSheet.tsx`, in Prettier's form as `npm run format:check`
  reads it (FR-014). Run `npm run build` and commit `crates/finder/web/dist` (FR-015).
- [ ] T020 [US4] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-011 to FR-015; US4-S1, US4-S2, US4-S3, US4-S4,
  US4-S5, US4-S6).

## Phase 5: User Story 5 - The places Track is given hold their moments (Priority: P2)

### Tests first

- [ ] T021 [US5] Create `crates/finder/tests/motion/planet_centring.rs` with the tracker
  rig, VENUS_HOUR and Astronomy Engine's Venus half-hour motion as US2's file has them,
  its own wait in paused time, 100 ms at a time up to 60 s, until `Tracker::stepping`
  is false, its own arcseconds between two places, and one
  `#[tokio::test(start_paused = true)]` for each of US5-S1 and US5-S3, US5-S1 reading the
  eyepiece's place as `tracker::equatorial` of `rig.mount.true_direction()` at the rig's
  time before the call and once the step is made, and the telescope's move as
  `tracker::error` of the second from the first, against −0.01° × cos δ east (−35.83″);
  add `mod planet_centring;` to `crates/finder/tests/motion/main.rs` before
  `mod planet_readers;`; and in `crates/finder/src/centre.rs`, a `#[cfg(test)] mod
  tests` with one `#[test]` for US5-S2. On US3, US5-S1 does not build
  (`Tracker::centre` takes two-place tuples) and, built against the old body, holds the
  centred place 84.303″ and −32.461″ from the place given (run, on the replay and on
  probe round 2); US5-S2 does not build (`moments` is no function); US5-S3, in
  US5-S1's binary, does not build either, and built alone on US3 it passes, 59.87″:
  055's nudge already keeps `at`, and the test guards it (run).

### Implementation

- [ ] T022 [US5] In `crates/finder/src/tracking.rs`, make `Tracker::centre` take each
  place as `(ra_deg, dec_deg, at)` and hold each with `Target::hold` at its `at` on a
  copy of the place held, in place of `Target { ra_deg, dec_deg, ..held.clone() }`; in
  `crates/finder/src/centre.rs`, add `fn moments(start: f64, exposure_ms: f64, now:
  f64, tapped: bool) -> (f64, f64)` answering the frame's mid-exposure, `start` +
  `exposure_ms` / 2000, for the solve's place, and that mid-exposure for a tapped point
  or `now` for the session's target for the place to centre, and give
  `Tracker::centre` those moments (FR-017; plan.md § Interfaces). Leave 055's
  `Tracker::nudge` as it is: it keeps `at` (US5-S3).
- [ ] T023 [US5] Run the `lint` and `test` gates with every existing test unchanged and
  green, then commit the green story (FR-017; US5-S1, US5-S2, US5-S3).

## Execution Order

```text
US1 -> US2 -> US3 -> US4
                  -> US5
```

- **US1** starts from a `main` that holds every spec of `depends_on_landed`.
- **US2** starts once US1 has merged: it finds US1's entries and reads their `place`,
  `at` and `hold`.
- **US3** starts once US2 has merged: it lists US2's entries in search and reads the
  session's owned target and Track's place.
- **US4** starts once US3 has merged: its tools and words describe US3's routes, and its
  browser test chooses a planet through them.
- **US5** starts once US3 has merged: it reads `Tracker::target_at` and writes
  `tracking.rs` after US3. It writes none of US4's files, so it may run beside US4.
- **`[P]`** marks nothing here: each story's implementation follows its tests.
