# Implementation Plan: Focusing Follows the Sky

**Branch**: `103-focusing-follows-the-sky` | **Date**: 2026-12-30 | **Spec**: `spec.md`

## Summary

A small task beside each focus star aid asks for Track at the live place once a second until Track is wanted, and ends with the
aid. It goes through the guards Track has today. An observer's Stop silences it. The aid's view says how it stands, and the focus page shows that.

## Technical Context

- **Language**: Rust in `crates/finder` (US1, US2), TypeScript in `crates/finder/web` (US3).
- **Gates** (`ergane.yaml`): `lint` and `test`.
- **Storage**: nothing is kept.
- **Constraints**: no crate, package, route or MCP tool added. One optional field: `focus.aid.follow`.

## Constitution Check

*GATE: checked at the start of each story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | One landed test changes, in US2, approved by the owner (spec.md § Owner approvals). |
| III. Tests first, independent expectations | Places come from the simulator's true direction; states, words and times are literals from spec.md. |
| IV. Read the critical paths twice | None is touched. |
| V. Proven open source first | Nothing to adopt: it joins two of the console's own parts. |

## Interfaces

### `crates/finder/src/focus_follow.rs`, new (US1)

- `pub(crate) fn follow_while_focusing(state: &AppState, since: f64, by: &'static str)` spawns the task for the aid that began at `since`. Both
  starts call it after `focus_start` has answered: `post_focus` with `page` (US1) and `set_focus_aid` with `mcp` (US2), only for an ask with `star` true.
- Each turn, first at once and then every second, it ends if the aid of that `since` no longer runs. Otherwise it reads the session's Track generation **first**
  and the count of observer's Stops **second**, then decides by FR-003 and FR-004 whether to ask.
- It asks with `api::start_motion(state, by, "track", …)` around the here start, with the generation it has read. The tool name `track` makes
  `motion_refusal` refuse while a direct axis move runs.

### `crates/finder/src/session.rs` (US1)

- `start_tracking` (`crates/finder/src/session.rs:1384`) keeps its signature. Its body moves into a function that also takes an expected generation; with one that is no
  longer the session's, checked where the generation is read today, under the track gate, it answers "stopped" (FR-005).
- A reader for the generation, and one for the journal, both `pub(crate)`.

### `crates/finder/src/api.rs` (US1)

- `AppState` gains a count of observer's Stops. `stop` (`crates/finder/src/api.rs:1627`) raises it before it halts anything. `halt` alone, which runs and plans call, doesn't.
- `start_tracking_here` (`crates/finder/src/api.rs:1500`) gets a sibling that hands the expected generation on.

### `crates/finder/src/imaging/focus/run.rs` (US1)

- `AidView` (`crates/finder/src/imaging/focus/run.rs:166`) gains `follow`, left out when there is none. `Run` keeps it. `Imaging` gets a setter that names the aid by its
  `since`, so a late answer never lands on the next aid. The view leaves it out once the aid has ended.

### `crates/finder/web/src` (US3)

- `ImagingFocusAid` (`crates/finder/web/src/api.ts:1016`) gains `follow?: { state: "following" | "waiting" | "off"; reason?: string }`.
- In `turning()` one function gives the line for "not following" and serves both places that say it today (`crates/finder/web/src/guide.ts:1123`
  and `crates/finder/web/src/guide.ts:1129`). The button is `{ deed: "track.here", label: "Follow the sky" }`, last in `more`, only while `follow` is `off` and Track isn't
  holding. The deed is there already.

## What was read and what was run

Read at e64d8f71: the aid's start, stop and view, Track's start, stop and view, `start_motion` and `motion_refusal`, the page's focusing and its guide, and the tests that
start an aid. Run: one throwaway test on the simulator (spec.md § Assumptions). No part of this plan has been built.

## Plan traps

1. **Generation first, Stops second.** `stop` raises the count and then the generation. Read the other way round, a Stop between the two reads would be missed.
2. **`track.wanted` in the view is false once a tracker has ended**, also after a Stop. Tell the two apart by the count of Stops, not by `ended_reason`.
3. **An `armed` Track is wanted.** Don't ask, but don't call it following either.
4. **A run or plan calls `halt`, not `stop`.** Counting inside `halt` would take a run's ending for the observer's Stop.
5. **The aid without `star`** must stay as it is: landed rigs start it with Track off and go on from there.
6. **The page's `hold()` stays.** `crates/finder/web/src/test/around.test.tsx` pins its order before the aid's start.
7. **The journal lines** come once for each reason of one aid, not once a second.

## Risks

- How often real solves fall behind by 5 s while the camera is being focused is not known. The journal lines will show it.
- 104 changes the same three places for the mask: the aid's view, `turning()` and `ImagingFocusAid`. Whichever lands second is checked again against `main`.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers decisions 1 and 2: met on 2026-12-30, (a) and (b).
2. The owner approves the test edit of approval 1: met on 2026-12-30.
3. Every `path:line` is checked again if `main` has moved from e64d8f71.

## Refinement Record

Drafted on 2026-12-30 against `main` at e64d8f71. US1 and US3 can be built side by side: they share no file. US2 follows US1.

```yaml
version: 1
reviewed_revision: e64d8f715b18f44fa28436aa43f006c45d91bdf4
stories:
  US1:
    tests:
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'Track off: within 5 s tracking on here, follow is following, and the true place stays within 60 arcseconds for 60 s'
      decision: spec.md:US1-S1
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'with old solves the aid starts, follow is waiting with the 5 s words, and it follows by itself once frames are back'
      decision: spec.md:US1-S2
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'with no sync the reason is the night has no sync yet, and it follows after the first sync'
      decision: spec.md:US1-S3
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'a Track on M42 keeps M42 through 30 s of focusing'
      decision: spec.md:US1-S4
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'after a Stop, and after Track off, the mount rests for 30 s with follow off and the aid on, and a here start is following again'
      decision: spec.md:US1-S5
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'a focusing started after a Stop follows'
      decision: spec.md:US1-S6
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'a start with a generation from before a Stop answers stopped and sends no rate'
      decision: spec.md:US1-S7
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'a GoTo under way ends done and is followed within 5 s'
      decision: spec.md:US1-S8
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'an aid without star and a check have no follow and start no Track in 15 s'
      decision: spec.md:US1-S9
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'an aid that has ended asks no more, and leaves a Track on'
      decision: spec.md:US1-S10
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'the journal has each of the two lines exactly once'
      decision: spec.md:US1-S11
    - path: crates/finder/tests/motion/imaging_focus_follow.rs
      status: new
      disposition: add
      assertion: 'the README Focus section holds the two texts'
      decision: spec.md:US1-S12
    preserved_behavior:
    - 'Track, its guards, its refusals and 038 on a push'
    - 'an aid without star, a focus check, a run''s own aid and the finder camera''s aid start no Track'
    - 'the aid starts and is measured whether or not the sky is followed'
    checks:
      development:
      - cargo nextest run -p finder --test motion imaging_focus
      - cargo nextest run -p finder --test motion tracking
      - cargo nextest run -p finder --test motion track_pause
      - cargo nextest run -p finder --test console imaging_focus
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/focus_follow.rs
    - crates/finder/src/lib.rs
    - crates/finder/src/api.rs
    - crates/finder/src/session.rs
    - crates/finder/src/imaging/routes.rs
    - crates/finder/src/imaging/focus/run.rs
    - crates/finder/README.md
    - crates/finder/tests/motion/imaging_focus_follow.rs
    - crates/finder/tests/motion/main.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/lib.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US1
      disposition: merge_order
      reason: 103 depends_on_landed 101, whose US1 changed it
    - path: crates/finder/src/api.rs
      other_spec: 099-dew-heaters
      other_story: US7
      disposition: merge_order
      reason: 103 depends_on_landed 099, whose US7 changed it
    - path: crates/finder/src/session.rs
      other_spec: 094-a-sky-position-is-a-target
      other_story: US1
      disposition: merge_order
      reason: 103 depends_on_landed 094, whose US1 changed it
    - path: crates/finder/src/imaging/routes.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US8
      disposition: merge_order
      reason: 103 depends_on_landed 101, whose US8 changed it
    - path: crates/finder/src/imaging/focus/run.rs
      other_spec: 102-a-focus-check-takes-one-second-photos
      other_story: US1
      disposition: merge_order
      reason: 103 depends_on_landed 102, whose US1 changed it
    - path: crates/finder/README.md
      other_spec: 102-a-focus-check-takes-one-second-photos
      other_story: US1
      disposition: merge_order
      reason: 103 depends_on_landed 102, whose US1 changed it
    - path: crates/finder/tests/motion/main.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US7
      disposition: merge_order
      reason: 103 depends_on_landed 101, whose US7 changed it
    open_questions: []
  US2:
    tests:
    - path: crates/finder/tests/mcp/focus_follow.rs
      status: new
      disposition: add
      assertion: 'star true from the chat answers at once and is tracking on here within 5 s, with motion by mcp'
      decision: spec.md:US2-S1
    - path: crates/finder/tests/mcp/focus_follow.rs
      status: new
      disposition: add
      assertion: 'a check, and an aid without star, start no Track in 15 s'
      decision: spec.md:US2-S2
    - path: crates/finder/tests/mcp/imaging_focus.rs
      status: existing
      disposition: replace
      assertion: 'the description of set_focus_aid is today''s and the one sentence of US2-S3; the rest of the test stays'
      decision: spec.md:US2-S3
    preserved_behavior:
    - 'a check from the chat starts at once'
    - 'the tool''s keys, refusals and answers'
    checks:
      development:
      - cargo nextest run -p finder --test mcp focus
      - cargo nextest run -p finder --test mcp watch_links
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/mcp/tools.rs
    - crates/finder/README.md
    - crates/finder/tests/mcp/focus_follow.rs
    - crates/finder/tests/mcp/main.rs
    - crates/finder/tests/mcp/imaging_focus.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/mcp/tools.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US8
      disposition: merge_order
      reason: 103 depends_on_landed 101, whose US8 changed it
    - path: crates/finder/README.md
      other_spec: 102-a-focus-check-takes-one-second-photos
      other_story: US1
      disposition: merge_order
      reason: 103 depends_on_landed 102, whose US1 changed it
    - path: crates/finder/tests/mcp/main.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US8
      disposition: merge_order
      reason: 103 depends_on_landed 101, whose US8 changed it
    - path: crates/finder/tests/mcp/imaging_focus.rs
      other_spec: 075-focus-knows-tonights-optics
      other_story: US1
      disposition: merge_order
      reason: 103 depends_on_landed 075, whose US1 changed it
    open_questions: []
  US3:
    tests:
    - path: crates/finder/web/src/test/focus-follow.test.tsx
      status: new
      disposition: add
      assertion: 'each reason of the table gives its words where the page says that the star will drift off'
      decision: spec.md:US3-S1
    - path: crates/finder/web/src/test/focus-follow.test.tsx
      status: new
      disposition: add
      assertion: 'after a Stop the line says so, Follow the sky is the last button and sends track with here'
      decision: spec.md:US3-S2
    - path: crates/finder/web/src/test/focus-follow.test.tsx
      status: new
      disposition: add
      assertion: 'while it follows there is no such line and no such button'
      decision: spec.md:US3-S3
    - path: crates/finder/web/src/test/focus-follow.test.tsx
      status: new
      disposition: add
      assertion: 'a lost star keeps its title and gets the line'
      decision: spec.md:US3-S4
    - path: crates/finder/web/src/test/focus-follow.test.tsx
      status: new
      disposition: add
      assertion: 'with no follow, or push-to only, the page is as today'
      decision: spec.md:US3-S5
    preserved_behavior:
    - 'the page asks for Track before it starts the aid'
    - 'the other lines and buttons of the focus page'
    checks:
      development:
      - cd crates/finder/web && npx vitest run src/test/focus-follow.test.tsx src/test/focus.test.tsx src/test/around.test.tsx src/guide.test.ts
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/web/src/api.ts
    - crates/finder/web/src/guide.ts
    - crates/finder/web/src/test/focus-follow.test.tsx
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/web/src/api.ts
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US10
      disposition: merge_order
      reason: 103 depends_on_landed 101, whose US10 changed it
    - path: crates/finder/web/src/guide.ts
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US10
      disposition: merge_order
      reason: 103 depends_on_landed 101, whose US10 changed it
    open_questions: []
```
