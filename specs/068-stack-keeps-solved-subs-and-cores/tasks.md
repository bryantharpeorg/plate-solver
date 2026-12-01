---
description: "Task list for 068-stack-keeps-solved-subs-and-cores: The Live Stack Keeps the Subs That Solve, and Its Picture Keeps the Cores"
---

# Tasks: The Live Stack Keeps the Subs That Solve, and Its Picture Keeps the Cores

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at 21d5354a;
- this spec is re-anchored on whichever of 065, 066, 067 and any later page spec has
  landed: met while `main` is 21d5354a (none has landed); if one lands before the flip,
  waits for that re-anchor;
- the owner decisions in spec.md are answered and the approvals given: met, answered with
  the recommendations and flipped by the owner on 2026-11-30;
- a cynical review of this trio, folded: met, round 1 folded;
- every story has been probe-built from this text: met, probe round 1 on `probe/068-r1`
  (tip 36205773; 0 blocking, 4 clarity), its four defects folded and the new scenarios
  proven at 246f928e;
- the page half has run once: met on `probe/068`'s tip 02e9f8bd, on `probe/068-r1`'s
  36205773 and on its fold's 246f928e (Vitest 634 of 634, `CI=1 npm run e2e` 46 of 46);
- no operator-staged file is needed: met.

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml` or `.specify/`. If an existing test fails, stop and
  escalate with its exact output. A test file an earlier story of this spec created is
  an existing test. The exceptions: each Rust story's `mod` line in
  `crates/finder/tests/console/main.rs`, in its alphabetical place and naming a module of
  lower-case letters and `_` only; and US1's two literals of
  `crates/finder/tests/console/stack_gate.rs` (spec.md owner approval 1).
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates.
- In `crates/finder/src/imaging/`, only `stack/service.rs` and `stack/display.rs` change;
  `focus.rs`, `focus/`, the steering, the imaging run, the solving and the calibration
  library are not edited. `crates/scope-node`, `crates/scope-link`, `proto/`,
  `crates/simulator`, the plate solver's crates and the databases are never touched.
  Nothing is added under `crates/finder/tests/support/`.
- In `crates/finder/web/`, only US3 writes, and only `index.html`, `dist/index.html`,
  `src/nightPicture.test.ts` and `e2e/night-picture.spec.ts`; no component, stylesheet,
  `package.json` or `package-lock.json` changes.
- Copy the words of spec.md's FRs and of plan.md § Interfaces exactly, the README's and
  `DESIGN.md`'s among them.
- No test downloads anything, reads a field frame, or writes outside
  `CARGO_TARGET_TMPDIR` or the e2e servers' own state folders. Run no tool the gates
  don't run, and do not set `CARGO_TARGET_DIR`.
- The results said here before each story's implementation are the probe's (plan.md
  § What was run and what was read), where it ran them.

## Phase 1: User Story 1 - A sub that solves is not dropped for the gate's count (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/finder/tests/console/stack_unmeasured.rs` with US1-S1,
  US1-S2 and US1-S4 under `#[tokio::test(start_paused = true)]` on the stand-in rig of
  spec.md § User Scenarios
  (`crate::stack_loop::{stand_in_rig, wait_stack, Rig, Scripted, ScriptedSolver}`,
  no camera of its own; requests through `crate::support::live::request`), and US1-S3
  under `#[test]`, reading `concat!(env!("CARGO_MANIFEST_DIR"), "/README.md")` with its
  white space joined. Script the star measures through `ScriptedSolver`'s
  `measure_script` and read them back through its `measure_log`; for US1-S1, start the
  focus aid with `POST /api/imaging/focus` `{"tile":{"col":1,"row":1}}`, read
  `GET /api/imaging` every 100 ms until `focus.aid.readings` is at least 1, stop it with
  `DELETE /api/imaging/focus`, check the kept region, then push the answers for the
  measures after the `measure_log`'s length as US1-S1 numbers them, the whole sub's reads
  among them (plan.md § Plan traps 3). For US1-S4, keep the region the same way, push too
  few stars for the first measure after the aid's, set `ScriptedSolver`'s `measure_wait` to
  30 s, post `{}`, read the `measure_log` every 100 ms until it holds two measures after
  the aid's, and send the `DELETE` inside a 1 s `tokio::time::timeout`. Read `stack.json`
  from `runs/<id>/` under the rig's `root`. Add `mod stack_unmeasured;` to
  `crates/finder/tests/console/main.rs` after `mod stack_reject;`. On 21d5354a's source
  all four fail: US1-S1 with `dropped.too_few_stars` 6, US1-S2 with 5, US1-S3 on the
  README's old line, US1-S4 with its second measure in the kept region where it expects
  none; with T002's match but no whole-sub read, US1-S1 fails with `soft` 0; with the
  whole sub's read not under the stop, US1-S4 fails on its 1 s timeout (run).

### Implementation

- [ ] T002 [US1] In `crates/finder/src/imaging/stack/service.rs`, in the worker's focus
  gate (`crates/finder/src/imaging/stack/service.rs:1289`), read the sub again over the
  whole sub (region `None`, under the same stop) when the kept region's read answers
  `focus::Unmeasurable::TooFewStars`; then answer `None` for `TooFewStars`, `Some` of the
  reading's arcseconds for a reading, and set `last.focus_arcsec` and apply the 30 % test
  only for `Some`, as plan.md § Interfaces shows; leave the region rule, `FarOut`'s
  `soft`, a measure error's `solver_failed` and the push of an accepted sub's reading as
  they are (FR-001, FR-002).
- [ ] T003 [US1] In `crates/finder/tests/console/stack_gate.rs`, replace the literal `1`
  with `0` in `assert_eq!(end.dropped.too_few_stars, 1);` at
  `crates/finder/tests/console/stack_gate.rs:413` and
  `crates/finder/tests/console/stack_gate.rs:661`, and change nothing else in the file
  (spec.md owner approval 1). With T002 and before T003 these two tests fail on that line
  and no other existing test does (run).
- [ ] T004 [US1] In `crates/finder/README.md`'s `## Live stack`, make the dropped reason
  `too_few_stars` read FR-003's line and end the `soft` line with FR-003's sentence
  (FR-003, plan.md § Interfaces).

### Checks

- [ ] T005 [US1] Run `cargo nextest run -p finder --locked --test console -E 'test(/^stack_unmeasured::|^stack_gate::/)'`,
  then both gates (plan.md § Verification).

## Phase 2: User Story 2 - The stack's picture keeps the cores (Priority: P2)

### Tests first

- [ ] T006 [US2] Create `crates/finder/tests/console/stack_picture.rs` with US2-S1,
  US2-S2, US2-S3, US2-S5, US2-S7 and US2-S8 under `#[test]` and US2-S4 and US2-S6 under
  `#[tokio::test(start_paused = true)]`. For US2-S1, US2-S2, US2-S3, US2-S7 and US2-S8
  build each picture as a `finder::imaging::stack::display::Reduced` over a
  `finder::imaging::stack::Colour::new(64, 48)`, every pixel covered, and tone it with
  flat `display::Plane`s, the scenario's gains and stretch 10. For US2-S4 and US2-S6 give
  `crate::stack_loop::stand_in_rig` a camera of the test's own that wraps
  `scope_node::imaging::synthetic::SyntheticImagingCamera` (made with a
  `scope_node::clock::NodeClock` over `simulator::VirtualClock::new(crate::support::live::START)`),
  answers its `describe`, `status`, `apply` and `abort`, and in `expose` rewrites each
  frame's little-endian samples by column and row as the scene camera says; decode
  `stack.png` and the JPEG with `image::load_from_memory`. For US2-S6 send
  `GET /api/imaging/stack/preview.jpg` to `rig.app` with `tower::ServiceExt::oneshot` and
  read its body with `axum::body::to_bytes`. Add `mod stack_picture;` to
  `crates/finder/tests/console/main.rs` after `mod stack_loop;`. On US1's tip the file
  does not build (`tone_rolled` is absent); with the function but `stack.png` left on
  `tone`, US2-S4 fails with 5 pixels at 255; with the live picture left on `tone`, US2-S6
  fails, the star's block 245.25 against 210.75; with `top` taken before the gains,
  US2-S8 fails, `(0, 0)` `[178, 178, 231]`; with no `tone` for a `top` at most `span`,
  US2-S2 fails, (20, 40) `[238, 238, 238]` (run).

### Implementation

- [ ] T007 [US2] In `crates/finder/src/imaging/stack/display.rs`, add `SHOULDER` and
  `tone_rolled` with the private `levels`, `value`, `paint` and `strength` of plan.md
  § Interfaces, `tone` answered through `levels`, `value` and `paint` with its arithmetic
  and bytes unchanged (FR-004).
- [ ] T008 [US2] In `crates/finder/src/imaging/stack/service.rs`, call
  `display::tone_rolled` in `Stacker::save` (`crates/finder/src/imaging/stack/service.rs:723`)
  and `Stacker::make_picture` (`crates/finder/src/imaging/stack/service.rs:780`) where
  they call `display::tone`, with the same arguments (FR-005).
- [ ] T009 [US2] In `crates/finder/README.md`'s `## Live stack`, add FR-006's sentence to
  the display paragraph and its ending to the `stack.png` sentence (FR-006, plan.md
  § Interfaces).

### Checks

- [ ] T010 [US2] Run `cargo nextest run -p finder --locked --test console -E 'test(/^stack_picture::|^stack_display::/)'`,
  then both gates (plan.md § Verification).

## Phase 3: User Story 3 - A picture's faint half shows at night (Priority: P3)

### Tests first

- [ ] T011 [US3] Create `crates/finder/web/src/nightPicture.test.ts` with US3-S1 and
  US3-S2, reading `index.html` and `../../../DESIGN.md` through `readWebFile` of
  `crates/finder/web/src/test/files.ts`, and working each grey's red primitive by
  primitive from the tags it finds, so the expected bytes are the scenario's and never the
  filter's numbers. Create `crates/finder/web/e2e/night-picture.spec.ts` with US3-S3 and
  US3-S4 at a 412 × 915 viewport, storing `finder.night` with `page.addInitScript` before
  `page.goto("/")`, adding the row to `document.body` at the page's top left above the
  page, screenshotting the row's element and reading each square's middle pixel from the
  PNG through a canvas. On US2's tip both Vitest tests fail and US3-S3 fails, Chromium
  drawing 0, 4, 14, 28, 42, 84, 140 and 223; US3-S4 passes (run).

### Implementation

- [ ] T012 [US3] In `crates/finder/web/index.html`, add FR-007's two
  `feComponentTransfer` elements after the `#red-only` filter's `feColorMatrix`
  (`crates/finder/web/index.html:31`), the matrix unchanged and first, and add to the
  comment above the `svg` a sentence naming the night picture's black point and square
  root (FR-007, plan.md § Interfaces).
- [ ] T013 [US3] In `DESIGN.md:191`, make the `#red-only` filter's parenthesis read
  FR-008's (FR-008).
- [ ] T014 [US3] In `crates/finder/web`, run `npm run build` and commit
  `crates/finder/web/dist/index.html`, the only file of `dist/` it changes; run
  `npm run format:check` (plan.md § Plan traps 10 and 11).

### Checks

- [ ] T015 [US3] In `crates/finder/web`, run `npx vitest run src/nightPicture.test.ts src/theme.test.ts`
  and `CI=1 npm run e2e -- e2e/night-picture.spec.ts e2e/stack.spec.ts e2e/console.spec.ts`,
  then both gates (plan.md § Verification).

## Dependencies

- US2 merges after US1 (`depends_on_merged`): both write
  `crates/finder/src/imaging/stack/service.rs`, the README's `## Live stack` and
  `crates/finder/tests/console/main.rs`.
- US3 shares no file with US1 or US2 and depends on neither; it may merge in any order.
- Within a story, the tests first, then the implementation, then the checks.
