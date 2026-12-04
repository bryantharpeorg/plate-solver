---
description: "Task list for 072-console-tracks-here-and-serves-the-stack: The Console Tracks Here and Serves the Stack"
---

# Tasks: The Console Tracks Here and Serves the Stack

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met at 65ab1e74; 063 builds beside
  this spec, and none of its unlanded stories writes a file this spec writes;
- the owner decisions in spec.md are answered: met (the owner, 2026-12-04: 070's decision 2 as
  (a), 3 as (b));
- a cynical review (070's round 1, folded), then a probe build of the here story from this
  text: met (probe/072 measured it whole at 100.5 % of the size line; probe/072b built and
  measured the split this spec has, US2 at 76.4 % and US3 at 60.7 %; plan.md
  § Prerequisites 4), its defects folded;
- no operator-staged file is needed: met (every request and fixture a test reads is written in
  the test).

**Rules for every story:**
- Edit no existing test but the one owner approval 2 names
  (`crates/finder/tests/mcp/push_tool.rs:29-33`, US2, from/to there). Never edit a golden, fixture,
  `scripts/ci/`, `.github/`, `deny.toml`, `CODEOWNERS`, `ergane.yaml` or `.specify/`. If any
  existing test fails, stop and escalate with its exact output. A test file an earlier story
  of this spec created is an existing test: each story's tests go in a new file of its own.
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates. No file under
  `crates/finder/web/` is touched (`dist` stays as it is); no crate is added; `Cargo.toml` and
  `Cargo.lock` are never edited; no MCP tool changes but `set_tracking`'s `here` (US2,
  FR-010).
- Copy the words of spec.md's scenarios and FRs exactly. Say "imaging camera" and "finder
  camera", never "finder" alone, and "scope node", never "the Pi", in every message.
- Every new public item has its doc comment (`cargo doc -D warnings`).
- No test downloads anything, reads a file outside the repository or writes outside its
  scratch folder. Run no tool the gates don't run. No committed text names a host, network,
  place, observer or machine timing.

## Phase 1: User Story 2 - Track holds where the finder camera points (Priority: P2)

### Tests first

- [ ] T001 [US2] Create `crates/finder/tests/motion/tracking/here.rs` with one test for each
  of US2-S1, US2-S2, US2-S3 and US2-S4, using `crate::support::goto::Rig`,
  `crate::support::live::request` and the true place as
  `crates/finder/tests/motion/tracking/push.rs:36-41` reads it, and add `mod here;` to
  `crates/finder/tests/motion/tracking/mod.rs` in its sorted place. Create
  `crates/finder/tests/mcp/track_here.rs` with one test for US2-S5, in the style of
  `crates/finder/tests/mcp/tracking.rs:40-82`, and add `mod track_here;` to
  `crates/finder/tests/mcp/main.rs` in its sorted place. Edit
  `crates/finder/tests/mcp/push_tool.rs:29-33` as owner approval 2 says (from/to there).
  Before T002 they fail: US2-S1, US2-S2 and US2-S4 get `400` (`here` is an unknown field),
  the README's `POST /api/track` row names no `here`, US2-S5's tool refuses `here` as an
  unknown field, and push_tool.rs's description lacks FR-010's sentence. US2-S4 reads no
  `track.here` (US3's).

### Implementation

- [ ] T002 [US2] In `crates/finder/src/pushto.rs` add `LIVE_MAX_AGE_S` (5.0) with its doc
  comment and read it in `guidance_with_source`'s stale rule
  (`crates/finder/src/pushto.rs:200`), the same comparison. In `crates/finder/src/session.rs`
  give `Session::start_tracking` its `here` (FR-003: a running GoTo refuses it first; no GoTo
  started or waited for), add the private `enum Source { Selected, Here, Place(Box<Target>) }`
  and give `track_target` its source (today's guards, then the selected target, the place of
  the latest live pointing at most `LIVE_MAX_AGE_S` console seconds old with FR-003's two
  refusals, or a here run's own place; then today's pointable check), `TrackRun` its `here`
  and `begin_tracking` the run's own place for a here run, as plan.md § Track holds here
  sketches; make `receive_live_frame`'s five-second check read `LIVE_MAX_AGE_S`; leave
  `track_live_pointing`, `edit_push` and `tracking.rs` as they are (FR-005, plan.md § Plan
  traps 5). In `crates/finder/src/api.rs` add `TrackEdit`'s `here`, `start_tracking_here`
  (the imaging run's refusal first, FR-003) and its use in `set_track`, with
  `start_tracking_here` and `start_tracking` both calling a private `track(state, here)`, and
  say `here` in the module paragraph on `POST /api/track`; make `start_tracking_here`
  `pub(crate)`. In `crates/finder/src/mcp/tools.rs` give `TrackingArguments` its optional
  `here` (serialized only when true), call `api::start_tracking_here` from `set_tracking`
  when `on` and `here` behind the tool's checks as they are, and append FR-010's sentence to
  its description (FR-010, plan.md § Track holds here). In `crates/finder/README.md` say
  `here` in the `POST /api/track` row, with the place `target`'s `"family":"star"` (FR-006).
  Add no `track.here`: the session's view of the place, the `track` paragraph and `api.rs`'s
  `track` line are US3's.
- [ ] T003 [US2] Run the `lint` and `test` gates with every existing test unchanged and
  green but `push_tool.rs` as edited, then commit the green story (FR-003 to FR-006, FR-010;
  US2-S1 to US2-S5).

## Phase 2: User Story 3 - The session shows the place Track holds (Priority: P2)

### Tests first

- [ ] T004 [US3] Create `crates/finder/tests/motion/tracking/here_view.rs` with one test for
  each of US3-S1, US3-S2, US3-S3, US3-S4, US3-S5 and US3-S6, using `crate::support::goto::Rig`,
  `crate::support::live::request` and the true place as
  `crates/finder/tests/motion/tracking/push.rs:36-41` reads it, and for US3-S5 the run rig
  built in the test as `crates/finder/tests/motion/imaging_run.rs:29-110` builds its rig; add
  `mod here_view;` to `crates/finder/tests/motion/tracking/mod.rs` in its sorted place.
  Before T005, US3-S1, US3-S2 and US3-S3 fail reading `track.here` and US3-S4 finds no
  `here?` in the README. US3-S1 also asserts `ra_text` and `dec_text` against
  `finder::sky::format_ra` and `format_dec`. US3-S5 and US3-S6 pass already: they test US2's imaging-run refusal
  and its refusals while Track holds here (FR-003), which US3 does not change; that is
  expected and no reason to stop.

### Implementation

- [ ] T005 [US3] In `crates/finder/src/session.rs` add `HereView` and `TrackView`'s `here`
  (FR-007: the tracker's held place while it is on, else the place pressed, its `ra_text`
  and `dec_text` by `sky::format_ra` and `sky::format_dec`, and its constellation; no key
  for any other run), as plan.md § The place Track holds sketches. In
  `crates/finder/src/api.rs` list `push?` and `here?` in the module paragraph's `track` line
  (`crates/finder/src/api.rs:40-41`). In `crates/finder/README.md` list `here?` and the place
  `target` in the `track` paragraph and write out what `track.here` holds, `ra_text` and
  `dec_text` among its keys (FR-009). Change none of
  US2's answers: `pushto.rs`, the request and its refusals stay as US2 left them (FR-008 is
  US2's hold and today's code, proven by these tests).
- [ ] T006 [US3] Run the `lint` and `test` gates with every existing test unchanged and
  green, `here.rs` included, then commit the green story (FR-007 to FR-009; US3-S1 to
  US3-S6).

## Phase 3: User Story 1 - The console serves the last saved stack (Priority: P2)

### Tests first

- [ ] T007 [US1] Create `crates/finder/tests/console/stack_save.rs` with one test for each of
  US1-S1, US1-S2 and US1-S3, using `stand_in_rig` and `ScriptedSolver` of
  `crates/finder/tests/console/stack_loop.rs`, and add `mod stack_save;` to
  `crates/finder/tests/console/main.rs` in its sorted place. Before T008 they fail: the route
  answers 404 `no such route` and the README has no row.

### Implementation

- [ ] T008 [US1] In `crates/finder/src/imaging/routes.rs` add `GET /api/imaging/stack/stack.fits`
  beside `stack_preview` (FR-001, plan.md § The console's saved stack), with its doc comment,
  reading the file with `tokio::fs::read`; in `crates/finder/README.md` add its row after
  `GET /api/imaging/stack/preview.jpg`'s (FR-002).
- [ ] T009 [US1] Run the gates, then commit the green story (FR-001, FR-002; US1-S1 to US1-S3).

## Execution Order

```text
US2 -> US3 -> US1
```

- **US2** starts from a `main` that holds every spec of `depends_on_landed` (65ab1e74 does);
  063 may still be building.
- **US3** starts once US2 has merged: it writes `crates/finder/src/session.rs`,
  `crates/finder/src/api.rs`, `crates/finder/README.md` and
  `crates/finder/tests/motion/tracking/mod.rs` after US2, and its tests send US2's `here`.
- **US1** starts once US3 has merged: all three write `crates/finder/README.md`'s `## API`
  section.
- **`[P]`** marks nothing here: the three stories share the README.
