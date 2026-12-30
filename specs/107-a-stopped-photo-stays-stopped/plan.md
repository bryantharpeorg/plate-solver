# Implementation Plan: A Stopped Photo Stays Stopped

**Branch**: `107-a-stopped-photo-stays-stopped` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

A photo's task writes into the console's state only while the photo there is its own and still under way. Abort ends an arriving photo even when its task is gone.

## Technical Context

- Rust, `crates/finder` only. No route, view field or saved file changes.

## Constitution Check

| Principle | How this plan keeps it |
|---|---|
| I. Correct as cedar | No solver, golden or tolerance is touched. |
| II. Never weaken a gate | No gate, golden or tolerance changes. Landed tests change only as spec.md § Owner approvals lists. |
| III. Tests first, independent expectations | The unit tests force the late write by calling the same functions in the bad order. S5 goes over the real routes. |
| IV. Critical paths are read twice | This is the path every photo takes. The guard is one function that every write goes through. |
| V. Proven open source first | Nothing is added: no crate, package or program. |

## Interfaces

### `crates/finder/src/imaging/frames.rs`

`FrameTask::publish` and `FrameTask::finish` share one check under the lock: the held photo has this task's id and its state is `exposing` or `receiving`.
Where it fails they return without a write and without raising the change count.

### `crates/finder/src/imaging/mod.rs`

`abort()` gets a third case beside `Exposing` and `Receiving`: `receiving` with no task goes straight to `end_aborted()`.

## What was read and what was run

- Read: `frames.rs`, `mod.rs` `abort` and `end_aborted`, `imaging_abort_silent.rs`, `imaging_frames.rs`, and the night's record in the owner's bug list.
- Run on the simulator with a throwaway test at e3e295e7: a write placed after the abort left the photo `receiving` with all of its 2,031,984 bytes; a second abort changed nothing; the next photo answered 409 "an exposure is already in progress".

## Plan traps

1. `finish()` also clears `frame_task`. If the held photo is another one, that would drop the new photo's task: the check comes before all three writes.
2. The first `publish()` of a photo happens when the console already holds it as `exposing`. If a photo is put there by its task itself anywhere, that first write must still pass; look at every caller.
3. Waiters wake by the change count. `end_aborted()` raises it, so a dropped late write need not.
4. A photo's task is put into the console's state just after it was started. In between, the photo can be `receiving` with no task there; an Abort in that moment ends it, and the task's writes after it change nothing.
5. An `exposing` photo with no task means that a first Abort is waiting. Leave it alone.

## Risks

- A write that was wrongly dropped would leave a good photo `receiving`. S6 and every landed frame test cover that.

## Prerequisites before this spec is flipped to `ready`

- The owner marked it ready on 2026-12-30. There is nothing to decide.

## Refinement Record

Drafted on 2026-12-30 against `main` at 388e6534. One story.

```yaml
version: 1
reviewed_revision: 388e65340f0cddb7fc845768294eab600ec43407
stories:
  US1:
    tests:
    - path: crates/finder/src/imaging/frames.rs
      status: new
      disposition: add
      assertion: 'a publish after the abort leaves the photo aborted and the change count as it was'
      decision: spec.md:US1-S1
    - path: crates/finder/src/imaging/frames.rs
      status: new
      disposition: add
      assertion: 'a late failed or saved end leaves the photo and the last ended one aborted'
      decision: spec.md:US1-S2
    - path: crates/finder/src/imaging/frames.rs
      status: new
      disposition: add
      assertion: 'an old task changes neither a new photo nor its task'
      decision: spec.md:US1-S3
    - path: crates/finder/src/imaging/frames.rs
      status: new
      disposition: add
      assertion: 'abort ends a receiving photo without a task, and the next photo is accepted'
      decision: spec.md:US1-S4
    - path: crates/finder/tests/console/imaging_abort_receiving.rs
      status: new
      disposition: add
      assertion: '20 aborts at different moments of the transfer each leave aborted, and the next photo is accepted'
      decision: spec.md:US1-S5
    - path: crates/finder/tests/console/imaging_abort_receiving.rs
      status: new
      disposition: add
      assertion: 'a photo that nobody stops is saved with its bytes'
      decision: spec.md:US1-S6
    preserved_behavior:
    - 'an abort during exposing, and a second one while the first waits'
    - 'states, refusals, answers and time limits of the photo routes'
    checks:
      development:
      - cargo nextest run -p finder --lib imaging
      - cargo nextest run -p finder --test console imaging_abort
      - cargo nextest run -p finder --test console imaging_frames
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/imaging/frames.rs
    - crates/finder/src/imaging/mod.rs
    - crates/finder/tests/console/imaging_abort_receiving.rs
    - crates/finder/tests/console/main.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/imaging/frames.rs
      other_spec: 058-preview-frames-save-nothing
      other_story: US2
      disposition: merge_order
      reason: 107 depends_on_landed 058, whose US2 changed it
    - path: crates/finder/src/imaging/mod.rs
      other_spec: 099-dew-heaters
      other_story: US5
      disposition: merge_order
      reason: 107 depends_on_landed 099, whose US5 changed it
    - path: crates/finder/tests/console/main.rs
      other_spec: 099-dew-heaters
      other_story: US8
      disposition: merge_order
      reason: 107 depends_on_landed 099, whose US8 changed it
    open_questions: []
```
