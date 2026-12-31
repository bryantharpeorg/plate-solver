# Implementation Plan: Moves Are Not Refused Wrongly

**Branch**: `106-moves-are-not-refused-wrongly` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

The count of turns follows the mount's own positions during every move. A path that only turns back is allowed. A refusal that is about the cable alone gets its own words and a button. The check for a slipping clutch allows for a base that leans.

## Technical Context

- Rust in `crates/finder`; US3 adds a line and a button to the page.
- The saved form of the count, `WindRecord`, stays.

## Constitution Check

| Principle | How this plan keeps it |
|---|---|
| I. Correct as cedar | No solver, golden or tolerance is touched. |
| II. Never weaken a gate | No gate, golden or tolerance changes. Landed tests change only as spec.md § Owner approvals lists. |
| III. Tests first, independent expectations | The expected count comes from the simulated mount's own counts, not from `Wind`. |
| IV. Critical paths are read twice | `safe_samples` keeps the telescope off the Sun. Its Sun and height tests are not edited; the review reads that function line by line, and US2-S3 pins it. |
| V. Proven open source first | Nothing is added: no crate, package or program. |

## Interfaces

### `crates/finder/src/goto.rs` (US1, US2, US3, US4)

- `Wind::observe` stays as it is. US1 calls it with the azimuth that the model gives for the counts, wherever `motion()` has read both axes, after the axes' last read of a move, and in `rest`.
- `Planner::safe_samples` (US2): with `start = self.wind.travel.abs()`, a sample beyond 360 is allowed if its size is no larger than the smallest seen so far on the path. The filter of candidates
  in the target planner keeps its test, since it looks at the end, so a GoTo always ends within one turn. A direct move or a small step has no such filter and may end beyond it when it only turns back.
  A step's own approach (`AxisMove::Through`) turns up to `APPROACH` out again at a positive count: allow a sample that much above the smallest so far, but never above `start`.
- US3: when no path is found, `prepare_with` asks the planner once more with the count at 0. `Planner` itself keeps its words, because Track uses it too. If that finds one, the refusal is "that would turn the telescope more than once round its cable". `GoTo::cable_free()` sets the
  count to 0 under the start gate.
- `unfollowed` (US4): with no known lean the altitude axis is allowed `2 × MOST_BASE_TILT_DEG × 2 sin(turn / 2)`, `turn` being the azimuth's own turn up to 180 degrees, where that is more than today's allowance.

### `crates/finder/src/mcp/guard.rs` (US1)

Direct moves are counted at every tick already, through `recheck_axis_move`. What is missing is the last read: the task that ends one asks the GoTo to count the axes once more when they rest.

### `crates/finder/src/tracking.rs` and `crates/finder/src/session.rs` (US1)

`Tracker::with_wind(Wind)` takes the console's count in place of the syncs' sum. When Track ends, the session gives the tracker's count back to the GoTo. A tracker made without it counts from the syncs, so landed tests stay.

### `crates/finder/src/api.rs` (US3)

`POST /api/goto/cable-free`: 200 with the session, 409 with a JSON `error`. Same-origin writes only, as the other routes that move the mount.

### `crates/finder/web/src` (US3)

`words.ts` gets one line for the new refusal, `look/Frame.tsx` shows the button with that refusal alone, and `actions.ts` sends the route. `eyepiece.ts` lets the new refusal of a small step through as it is.

## What was read and what was run

- Read: `goto.rs` in full, `tracking.rs` around the count, `session.rs` where Track starts, the pins of the refusal's words in the chat's tests and on the page.
- Run on the simulator with a throwaway test at e3e295e7: count at -300, finder silent, a rest at an azimuth 100 degrees lower. The mount turned +259.5 degrees, the count read -400.0, and six moves after it were refused. With the finder solving, the count read -40.0 and all six were accepted.
- Not run: the lean of US4. Its numbers are from the triage of 2026-12-26: at 69 degrees up, a 4.4 degree lean moves the height by up to 2.3, 6.2 and 8.5 degrees for turns of 30, 90 and 150 degrees, where 2.2, 6.1 and 8.3 are allowed.

## Plan traps

1. A solve and a motor read of the same moment differ by the model's error. Counting both adds nothing in the long run, since each step is the difference to the last one, whichever gave it.
2. The model changes at a sync, and the azimuth for the same counts with it. That is a small step the short way, as today.
3. A push by hand moves the tube and not the counts. If the motor reads went on while nothing moves, they would pull the count back. Read them only during moves.
4. `prepare_with` runs under a time limit of 1 s for direct moves. The second plan of US3 has to fit into it.
5. `crates/finder/tests/motion/goto/follow.rs`, `altitude_snag_names_the_altitude_counts_turn`, must still find its snag after US4.

6. GoTo holds the session, and the session the tracker. A tracker that holds the GoTo would keep all three alive, so it gets a weak reference or a closure over one.
7. Track's count handed back late, at the next start, would undo a "My cables are free" pressed in between.

## Risks

- A count that is too free could wind a real cable. The limit of one turn stays, and turning further out is never allowed.
- US4 names a real slip of the altitude axis later than today while the lean isn't known.

## Prerequisites before this spec is flipped to `ready`

- The owner marked it ready on 2026-12-30. Decision 1 was answered on 2026-12-30.

## Refinement Record

Drafted on 2026-12-30 against `main` at 388e6534. US1, US2 and US3 follow each other. US4 changes only `unfollowed` in `goto.rs` and can be built beside them.

```yaml
version: 1
reviewed_revision: 388e65340f0cddb7fc845768294eab600ec43407
stories:
  US1:
    tests:
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'with the finder silent a turn of 260 degrees changes the count by what the mount turned'
      decision: spec.md:US1-S1
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'the next moves are accepted'
      decision: spec.md:US1-S2
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'with solves on the way the count is the same'
      decision: spec.md:US1-S3
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'a direct move of 200 degrees counts 200'
      decision: spec.md:US1-S4
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'a move ended by Stop counts what it turned'
      decision: spec.md:US1-S5
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'Track starts from the count and hands its own back'
      decision: spec.md:US1-S6
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'a push by hand is counted by the solves'
      decision: spec.md:US1-S7
    preserved_behavior:
    - 'the limit of one turn, the Sun guard and the lowest height'
    - 'the count that a list keeps for a restart'
    checks:
      development:
      - cargo nextest run -p finder --test motion goto
      - cargo nextest run -p finder --lib goto
      - cargo nextest run -p finder --test motion tracking
      - cargo nextest run -p finder --test console imaging_plan
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/goto.rs
    - crates/finder/src/tracking.rs
    - crates/finder/src/session.rs
    - crates/finder/src/mcp/guard.rs
    - crates/finder/README.md
    - crates/finder/tests/motion/goto/turns.rs
    - crates/finder/tests/motion/goto/mod.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/goto.rs
      other_spec: 096-a-push-and-four-night-faults
      other_story: US5
      disposition: merge_order
      reason: 106 depends_on_landed 096, whose US5 changed it
    - path: crates/finder/src/tracking.rs
      other_spec: 093-reversal-and-doubted-aim
      other_story: US1
      disposition: merge_order
      reason: 106 depends_on_landed 093, whose US1 changed it
    - path: crates/finder/src/session.rs
      other_spec: 103-focusing-follows-the-sky
      other_story: US1
      disposition: merge_order
      reason: 106 depends_on_landed 103, whose US1 changed it
    - path: crates/finder/README.md
      other_spec: 103-focusing-follows-the-sky
      other_story: US2
      disposition: merge_order
      reason: 106 depends_on_landed 103, whose US2 changed it
    - path: crates/finder/tests/motion/goto/mod.rs
      other_spec: 096-a-push-and-four-night-faults
      other_story: US5
      disposition: merge_order
      reason: 106 depends_on_landed 096, whose US5 changed it
    open_questions: []
  US2:
    tests:
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'at 400 a target 100 degrees back is reached that way and the count is 300'
      decision: spec.md:US2-S1
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'a way that ends beyond one turn or goes further out is refused'
      decision: spec.md:US2-S2
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'a way back past the Sun is refused'
      decision: spec.md:US2-S3
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'a direct move of -30 is accepted and +30 refused'
      decision: spec.md:US2-S4
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'at 350 a move of 20 further out is refused'
      decision: spec.md:US2-S5
    preserved_behavior:
    - 'every path that the Sun guard or the lowest height refuses'
    checks:
      development:
      - cargo nextest run -p finder --test motion goto
      - cargo nextest run -p finder --lib goto
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/goto.rs
    - crates/finder/README.md
    - crates/finder/tests/motion/goto/turns.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/goto.rs
      other_spec: 096-a-push-and-four-night-faults
      other_story: US5
      disposition: merge_order
      reason: 106 depends_on_landed 096, whose US5 changed it
    - path: crates/finder/README.md
      other_spec: 103-focusing-follows-the-sky
      other_story: US2
      disposition: merge_order
      reason: 106 depends_on_landed 103, whose US2 changed it
    open_questions: []
  US3:
    tests:
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'a move that only the count refuses has the words of FR-006'
      decision: spec.md:US3-S1
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'a move that the Sun refuses has today''s words'
      decision: spec.md:US3-S2
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'cable-free sets the count to 0 and the move is accepted'
      decision: spec.md:US3-S3
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'cable-free is refused while the mount moves and before the first sync'
      decision: spec.md:US3-S4
    - path: crates/finder/web/src/test/cable.test.tsx
      status: new
      disposition: add
      assertion: 'the page says it and its button sends the route once and no move'
      decision: spec.md:US3-S5
    - path: crates/finder/web/src/test/cable.test.tsx
      status: new
      disposition: add
      assertion: 'another refusal has no button'
      decision: spec.md:US3-S6
    - path: crates/finder/tests/motion/goto/turns.rs
      status: new
      disposition: add
      assertion: 'the README says all three'
      decision: spec.md:US3-S7
    - path: crates/finder/tests/mcp/axis_moves.rs
      status: existing
      disposition: replace
      assertion: 'braking past one turn is refused with the words of FR-006'
      decision: spec.md:US3-S1
    preserved_behavior:
    - 'the words of every other refusal, on the page and in the chat'
    checks:
      development:
      - cargo nextest run -p finder --test motion goto
      - cargo nextest run -p finder --lib goto
      - cargo nextest run -p finder --test mcp axis_moves
      - npm --prefix crates/finder/web test
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/goto.rs
    - crates/finder/src/api.rs
    - crates/finder/README.md
    - crates/finder/tests/motion/goto/turns.rs
    - crates/finder/web/src/words.ts
    - crates/finder/web/src/actions.ts
    - crates/finder/web/src/api.ts
    - crates/finder/web/src/look/Frame.tsx
    - crates/finder/web/src/eyepiece.ts
    - crates/finder/web/src/test/cable.test.tsx
    - crates/finder/tests/mcp/axis_moves.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/goto.rs
      other_spec: 096-a-push-and-four-night-faults
      other_story: US5
      disposition: merge_order
      reason: 106 depends_on_landed 096, whose US5 changed it
    - path: crates/finder/src/api.rs
      other_spec: 103-focusing-follows-the-sky
      other_story: US1
      disposition: merge_order
      reason: 106 depends_on_landed 103, whose US1 changed it
    - path: crates/finder/README.md
      other_spec: 103-focusing-follows-the-sky
      other_story: US2
      disposition: merge_order
      reason: 106 depends_on_landed 103, whose US2 changed it
    - path: crates/finder/web/src/actions.ts
      other_spec: 099-dew-heaters
      other_story: US11
      disposition: merge_order
      reason: 106 depends_on_landed 099, whose US11 changed it
    - path: crates/finder/web/src/api.ts
      other_spec: 103-focusing-follows-the-sky
      other_story: US3
      disposition: merge_order
      reason: 106 depends_on_landed 103, whose US3 changed it
    - path: crates/finder/web/src/look/Frame.tsx
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US9
      disposition: merge_order
      reason: 106 depends_on_landed 101, whose US9 changed it
    open_questions: []
  US4:
    tests:
    - path: crates/finder/tests/motion/goto/lean.rs
      status: new
      disposition: add
      assertion: 'a 4.4 degree lean ends no move with the clutch words'
      decision: spec.md:US4-S1
    - path: crates/finder/tests/motion/goto/lean.rs
      status: new
      disposition: add
      assertion: 'an altitude axis that turns 40 degrees alone fails with them'
      decision: spec.md:US4-S2
    - path: crates/finder/tests/motion/goto/lean.rs
      status: new
      disposition: add
      assertion: 'with a known lean 4 arcminutes are enough to fail'
      decision: spec.md:US4-S3
    preserved_behavior:
    - 'the check of the azimuth axis'
    - 'every allowance once the lean is known'
    checks:
      development:
      - cargo nextest run -p finder --test motion goto
      - cargo nextest run -p finder --lib goto
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/goto.rs
    - crates/finder/README.md
    - crates/finder/tests/motion/goto/lean.rs
    - crates/finder/tests/motion/goto/mod.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/goto.rs
      other_spec: 096-a-push-and-four-night-faults
      other_story: US5
      disposition: merge_order
      reason: 106 depends_on_landed 096, whose US5 changed it
    - path: crates/finder/README.md
      other_spec: 103-focusing-follows-the-sky
      other_story: US2
      disposition: merge_order
      reason: 106 depends_on_landed 103, whose US2 changed it
    - path: crates/finder/tests/motion/goto/mod.rs
      other_spec: 096-a-push-and-four-night-faults
      other_story: US5
      disposition: merge_order
      reason: 106 depends_on_landed 096, whose US5 changed it
    open_questions: []
```
