# Implementation Plan: A List Loses Less to a Failure

**Branch**: `108-a-list-loses-less-to-a-failure` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

The list remembers that a run failed because of the mount and starts the same target once more at its next poll. The view, and only the view, says `running` when a retry is stacking, and takes the tick off the target under way.

## Technical Context

- Rust, `crates/finder`, and one question of its page in TypeScript.
- One new field in the saved list, absent in older files.

## Constitution Check

| Principle | How this plan keeps it |
|---|---|
| I. Correct as cedar | No solver, golden or tolerance is touched. |
| II. Never weaken a gate | No gate, golden or tolerance changes. Landed tests change only as spec.md § Owner approvals lists. |
| III. Tests first, independent expectations | Every expectation is a call and its time from the scripted parts, or a literal word. |
| IV. Critical paths are read twice | The list moves the telescope with nobody awake. The new try goes through `start_run`, so every guard and every Stop applies to it. |
| V. Proven open source first | Nothing is added: no crate, package or program. |

## Interfaces

### `crates/finder/src/imaging/plan.rs`

- `State.again: Again`, one of `Unused`, `Due(item)` and `Used`, saved with the list and `Unused` when absent. `complete_run` sets `Due` for a `mount_failed` ending without a saved stack when the list isn't paused and it was `Unused`,
  and leaves the streak, `failures` and the turn (`current.before`) as they were. A saved stack sets `Unused`.
- A start that only measures and ends `mount_failed` without an angle sets `Due` too. `measure_after` is then left as it was, so that the second one may begin at once; the second one sets it as today.
- `start` and `carry_on` begin with `Unused`, which `State::new` gives them. A console restart restores what was saved.
- The poll with no run under way looks at `Due` first. It asks the rule for a start of that item alone, by the same test as any start (for one that only measured, by its height, as `State::next` does), and sets `Used` whether or not that finds one.
- The view (US2, US3): `state`, `message` and `next` from the kept state, except when it is `paused` with a current run whose report has at least one stacked photo; `done` false for `current.item`.

### `crates/finder/web/src/mosaic.ts` and `crates/finder/web/src/actions.ts`

- `hadItsShare(plan, item): boolean` in `mosaic.ts`, by the console's own rule: where `nights_had` is there, it has reached the mosaic's nights, also where that is one, and neither `left_s` nor `left_subs` is above 0, as `nights_had` is rounded; a mosaic of more than one night without it has not had its share; else less than 300 s of `duration_s` and less than half of it is left, or `stacked_subs` has reached `subs`.
- `planEnds` in `actions.ts` asks it, in place of `done`, for the panel under way.

## What was read and what was run

- Read: `plan.rs` around the end of a run, the pause, the start and the view; `rule.rs`; all landed tests that read `paused` or `done`.
- Found: `crates/finder/tests/motion/imaging_plan_laid_anew.rs:492` reads `paused` 3 s into a retry that has stacked nothing, which stays right. `imaging_plan_refused.rs` reads it 20 s into one that has stacked two photos: owner approval 1. Its test of a restart reads the pause's words 10 s into one that has stacked a photo: owner approval 2.
- Read again on 2026-12-31 at 23f9fd78: `planEnds` (`crates/finder/web/src/actions.ts:1381`) is the only place in the page that reads `done` of the item under way and would say something else.
- Run on 2026-12-31, for approval 2: the landed tests of the list, with a trial of the view changes of US2 and US3 in place. Only the two approved tests failed, none because of US3; with the three approved assertions changed, all pass.

## Plan traps

1. `after_ending` decides by the kept `paused`. If the kept state became `running`, a retry's end would be taken for a normal run's.
2. The rule's own pass over the items for the rest of the night uses `done` too. Change the view's copy after that pass, not before it.
3. The page keeps lists of one as a photograph (`alone.ts`). It reads the same view, so it follows.

## Risks

- A mount that is stuck gets one more push against what holds it. The run's own checks end that as they end any move.

## Prerequisites before this spec is flipped to `ready`

- The owner marked it ready on 2026-12-30. Decision 1 was answered and approval 1 given on 2026-12-30, approval 2 on 2026-12-31.

## Refinement Record

Drafted on 2026-12-30 against `main` at 388e6534. The stories follow each other. Read again on 2026-12-31 against 23f9fd78, when US1-S10, US3-S5, FR-008 and three clarifications were added.

```yaml
version: 1
reviewed_revision: 23f9fd782b613a35025a9bf568a90597a2ce41fd
stories:
  US1:
    tests:
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'M42 is started again within 2 s with Track left on'
      decision: spec.md:US1-S1
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'the second try stacks its hour and no pause comes'
      decision: spec.md:US1-S2
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'after two such failures M45 is next, and its failure pauses the list'
      decision: spec.md:US1-S3
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'a saved stack allows another such try'
      decision: spec.md:US1-S4
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'other endings pause the list as today'
      decision: spec.md:US1-S5
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'with no time left the rule picks as today'
      decision: spec.md:US1-S6
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'a Stop in between starts nothing'
      decision: spec.md:US1-S7
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'a restart in between allows at most one more try'
      decision: spec.md:US1-S8
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'a retry of a pause that fails to move waits for the next mark'
      decision: spec.md:US1-S9
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'a panel that only measures is started again at once, and after that waits as today'
      decision: spec.md:US1-S10
    preserved_behavior:
    - 'the pause, its marks, its six tries, its alert and its end'
    - 'every ending but mount_failed'
    checks:
      development:
      - cargo nextest run -p finder --test console imaging_plan
      - cargo nextest run -p finder --test motion imaging_plan
      - cargo nextest run -p finder --test mcp imaging_plan
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/imaging/plan.rs
    - crates/finder/src/imaging/plan/store.rs
    - crates/finder/README.md
    - crates/finder/tests/console/imaging_plan_again.rs
    - crates/finder/tests/console/main.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/imaging/plan.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US8
      disposition: merge_order
      reason: 108 depends_on_landed 101, whose US8 changed it
    - path: crates/finder/src/imaging/plan/store.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US7
      disposition: merge_order
      reason: 108 depends_on_landed 101, whose US7 changed it
    - path: crates/finder/README.md
      other_spec: 103-focusing-follows-the-sky
      other_story: US2
      disposition: merge_order
      reason: 108 depends_on_landed 103, whose US2 changed it
    - path: crates/finder/tests/console/main.rs
      other_spec: 099-dew-heaters
      other_story: US8
      disposition: merge_order
      reason: 108 depends_on_landed 099, whose US8 changed it
    open_questions: []
  US2:
    tests:
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'a retry with nothing stacked reads paused'
      decision: spec.md:US2-S1
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'with its first photo it reads running with the words of FR-005'
      decision: spec.md:US2-S2
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'a retry that saves nothing reads paused again and the marks stay'
      decision: spec.md:US2-S3
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'a saved stack ends the pause'
      decision: spec.md:US2-S4
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'the chat answers the same'
      decision: spec.md:US2-S5
    - path: crates/finder/tests/console/imaging_plan_refused.rs
      status: existing
      disposition: replace
      assertion: 'the retry with two photos reads running with the words of FR-005, and so does the message of the one after a restart; the rest stays'
      decision: spec.md:US2-S2
    preserved_behavior:
    - 'the kept state, the tries and their times'
    checks:
      development:
      - cargo nextest run -p finder --test console imaging_plan
      - cargo nextest run -p finder --test motion imaging_plan
      - cargo nextest run -p finder --test mcp imaging_plan
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/imaging/plan.rs
    - crates/finder/README.md
    - crates/finder/tests/console/imaging_plan_again.rs
    - crates/finder/tests/console/imaging_plan_refused.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/imaging/plan.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US8
      disposition: merge_order
      reason: 108 depends_on_landed 101, whose US8 changed it
    - path: crates/finder/README.md
      other_spec: 103-focusing-follows-the-sky
      other_story: US2
      disposition: merge_order
      reason: 108 depends_on_landed 103, whose US2 changed it
    open_questions: []
  US3:
    tests:
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'done is false at 3,400 of 3,600 s and true after the end'
      decision: spec.md:US3-S1
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'done is true for a target that ended with little left'
      decision: spec.md:US3-S2
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'done is false while the run of the 30th photo goes on'
      decision: spec.md:US3-S3
    - path: crates/finder/tests/console/imaging_plan_again.rs
      status: new
      disposition: add
      assertion: 'the runs of a 077 list start as they did'
      decision: spec.md:US3-S4
    - path: crates/finder/web/src/share.test.ts
      status: new
      disposition: add
      assertion: 'a panel has had its share by its time, photos and nights, whatever done says'
      decision: spec.md:US3-S5
    - path: crates/finder/web/src/test/ending.test.tsx
      status: new
      disposition: add
      assertion: 'the question before the night is ended keeps its words while done is false'
      decision: spec.md:US3-S5
    preserved_behavior:
    - 'the rule''s own use of done'
    checks:
      development:
      - cargo nextest run -p finder --test console imaging_plan
      - cargo nextest run -p finder --test motion imaging_plan
      - cargo nextest run -p finder --test mcp imaging_plan
      - (cd crates/finder/web && npm run typecheck && npm test)
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/imaging/plan.rs
    - crates/finder/README.md
    - crates/finder/tests/console/imaging_plan_again.rs
    - crates/finder/web/src/actions.ts
    - crates/finder/web/src/mosaic.ts
    - crates/finder/web/src/share.test.ts
    - crates/finder/web/src/test/ending.test.tsx
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/imaging/plan.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US8
      disposition: merge_order
      reason: 108 depends_on_landed 101, whose US8 changed it
    - path: crates/finder/README.md
      other_spec: 103-focusing-follows-the-sky
      other_story: US2
      disposition: merge_order
      reason: 108 depends_on_landed 103, whose US2 changed it
    - path: crates/finder/web/src/actions.ts
      other_spec: 099-dew-heaters
      other_story: US11
      disposition: merge_order
      reason: 108 depends_on_landed 099, whose US11 changed it
    - path: crates/finder/web/src/mosaic.ts
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US10
      disposition: merge_order
      reason: 108 depends_on_landed 101, whose US10 changed it
    open_questions: []
```
