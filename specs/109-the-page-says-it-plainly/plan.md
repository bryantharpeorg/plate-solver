# Implementation Plan: The Page Says It Plainly

**Branch**: `109-the-page-says-it-plainly` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

Four small changes to the page: the help for a silent mount, a button that turns a photo round, a wait for a steady aim, and two things that jump.

## Technical Context

- TypeScript in `crates/finder/web` only. The console, its routes and its words stay.

## Constitution Check

| Principle | How this plan keeps it |
|---|---|
| I. Correct as cedar | No solver, golden or tolerance is touched. |
| II. Never weaken a gate | No gate, golden or tolerance changes. Landed tests change only as spec.md § Owner approvals lists. |
| III. Tests first, independent expectations | Words are literal; the times and the geometry are worked out by hand in the tests. |
| IV. Critical paths are read twice | US2 changes how a drag is read as a place on the sky, which moves the telescope. Its fourth scenario checks the place that is asked for. |
| V. Proven open source first | Nothing is added: no crate, package or program. |

## Interfaces

### `crates/finder/web/src/gear.ts` (US1)

`HANDS.mount` and `HANDS.newMount` become one text. `halted` in `guide.ts` says after it where to switch the telescope off. The landed test at `crates/finder/web/src/guide.test.ts:550` still fits that sentence.

### `crates/finder/web/src/look/Photo.tsx`, `framing.ts`, `ui.ts` (US2)

`whole` and `cover` turn by 90 or by 270; the corner about which it is turned moves to the opposite one. `Lie` in `framing.ts` says which of the two it is, and `onScreen` and `onPhoto` go by it. Its `turned` stays true or false, since landed tests give it so; which way is a part of its own that may be left out.
The choice is a kept value of `ui.ts`, `finder.upright`. `parts/Closer.tsx` works out its own turn and follows the same choice, and so do the photos of `stages/Focus.tsx`, `stages/Darks.tsx` and `Portrait` in `parts/Chart.tsx`.
The button is a small one: in the row of small buttons up close, and on the picture elsewhere, clear of the caption and the small mosaic. It never takes a drag or a tap that is meant for the picture.

### `crates/finder/web/src/aiming.ts` (US3)

`swing()` waits until 4 s are over and `track.readout.distance_arcsec` is absent or under 10, at most 45 s in all. `due` is said anew once the wait is over.

### `crates/finder/web/src/guide.ts` and `done.ts` (US4)

`progress` takes its pace up to `imaging.frame.requested_at` where that photo is under way and later than `since`, and divides by the stack's `taken`. Without a stack it divides by what is stacked and thrown away, as today. `justFinished` goes by what the page has already shown of the new run, kept beside `whose`.

## What was read and what was run

- Read: `gear.ts`, `look/Photo.tsx`, `framing.ts`, `aiming.ts`, `guide.ts` `progress`, `done.ts` `justFinished`, `bare.ts` `steady`, `parts/Closer.tsx`, and the tests that pin them.
- `crates/finder/web/src/test/closer.test.tsx:499` reads `rotate(90deg)`: the turn stays 90 until somebody presses the button.
- On 2026-12-31, against `main` at 23f9fd78, the page's tests were run with a trial of US1, US3 and US4: seven landed tests failed, and with the changes of spec.md § Owner approvals they passed. The browser tests were not run.

## Plan traps

1. `onScreen` with `turned` stands for a turn to the right. With 270 both signs change; a half-done change moves the telescope the wrong way.
2. The page's tests with a telescope give an aim in some places and none in others. Where a landed test waits longer than before, look at its number before touching anything.
3. A photo has its `start` only once it arrives. While it is exposed there is only `requested_at`, and that is also why the finished picture comes back.
4. The mean aim over a minute can still be high after a long move. That is what the 45 s are for.
5. The camera begins the next photo as soon as it has the last one, and that one is stacked only afterwards (`crates/finder/src/imaging/stack/service.rs:842`). With the stacked photos as the count, the time left would jump up by some minutes at each photo's start.
6. Before the tracker has its first reading the console gives an aim of 0. The 4 s at least are for that too.
7. `crates/finder/web/src/eyepiece.ts:138` has a sentence of its own about the mount. It is not one of the help lines and stays.

## Risks

- The first photo after a move comes up to 41 s later than today. The browser test `crates/finder/web/e2e/camera.spec.ts:147` gives it 60 s, the move included; GitHub's `finder-page` check will show whether that is enough.

## Prerequisites before this spec is flipped to `ready`

- The owner marked it ready on 2026-12-30. Decision 1 was answered and approval 1 given on 2026-12-30.

## Refinement Record

Drafted on 2026-12-30 against `main` at 388e6534. US1 and US4 share `guide.ts` and `guide.test.ts`, in different places.

```yaml
version: 1
reviewed_revision: 388e65340f0cddb7fc845768294eab600ec43407
stories:
  US1:
    tests:
    - path: crates/finder/web/src/gear.test.ts
      status: existing
      disposition: replace
      assertion: 'a mount never heard has the title No mount answers and the help of FR-001'
      decision: spec.md:US1-S1
    - path: crates/finder/web/src/gear.test.ts
      status: existing
      disposition: replace
      assertion: 'a mount that went silent has the title Mount not answering and the same help'
      decision: spec.md:US1-S2
    - path: crates/finder/web/src/gear.test.ts
      status: new
      disposition: add
      assertion: 'the lines are gone once it answers'
      decision: spec.md:US1-S3
    - path: crates/finder/web/src/gear.test.ts
      status: new
      disposition: add
      assertion: 'with the cooler warm too it says that the 12 V may be off'
      decision: spec.md:US1-S4
    - path: crates/finder/web/src/guide.test.ts
      status: existing
      disposition: replace
      assertion: 'a move that came out beside says the new help, and a Stop that is not confirmed says to switch it off at the mount'
      decision: spec.md:US1-S5
    - path: crates/finder/web/src/test/heaters.test.tsx
      status: existing
      disposition: replace
      assertion: 'without a vanished box a silent mount has the new help'
      decision: spec.md:US1-S2
    - path: crates/finder/web/src/test/parts.test.tsx
      status: existing
      disposition: replace
      assertion: 'the page of a silent mount has the new help'
      decision: spec.md:US1-S2
    - path: crates/finder/web/src/test/strip.test.tsx
      status: existing
      disposition: replace
      assertion: 'the line about a silent mount leads to a page with the new help'
      decision: spec.md:US1-S2
    preserved_behavior:
    - 'the titles and the console''s own words'
    checks:
      development:
      - npm --prefix crates/finder/web test
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/web/src/gear.ts
    - crates/finder/web/src/gear.test.ts
    - crates/finder/web/src/guide.ts
    - crates/finder/web/src/guide.test.ts
    - crates/finder/web/src/test/heaters.test.tsx
    - crates/finder/web/src/test/parts.test.tsx
    - crates/finder/web/src/test/strip.test.tsx
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/web/src/gear.ts
      other_spec: 099-dew-heaters
      other_story: US9
      disposition: merge_order
      reason: 109 depends_on_landed 099, whose US9 changed it
    open_questions: []
  US2:
    tests:
    - path: crates/finder/web/src/test/upright.test.tsx
      status: new
      disposition: add
      assertion: 'a turned photo has the button in all three places'
      decision: spec.md:US2-S1
    - path: crates/finder/web/src/look/photo.test.ts
      status: new
      disposition: add
      assertion: 'turned round it fills the same window with the same point in the middle'
      decision: spec.md:US2-S2
    - path: crates/finder/web/src/test/upright.test.tsx
      status: new
      disposition: add
      assertion: 'the next photo and a page opened again lie the same way'
      decision: spec.md:US2-S3
    - path: crates/finder/web/src/test/upright.test.tsx
      status: new
      disposition: add
      assertion: 'a drag goes with the finger and asks for the place then in the middle'
      decision: spec.md:US2-S4
    - path: crates/finder/web/src/test/upright.test.tsx
      status: new
      disposition: add
      assertion: 'a photo that is not turned has no button'
      decision: spec.md:US2-S5
    - path: crates/finder/web/src/test/upright.test.tsx
      status: new
      disposition: add
      assertion: 'without a press every photo lies as today'
      decision: spec.md:US2-S6
    preserved_behavior:
    - 'the finder camera''s picture and the chart'
    checks:
      development:
      - npm --prefix crates/finder/web test
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/web/src/look/Photo.tsx
    - crates/finder/web/src/look/photo.test.ts
    - crates/finder/web/src/framing.ts
    - crates/finder/web/src/ui.ts
    - crates/finder/web/src/parts/Closer.tsx
    - crates/finder/web/src/stages/Viewfinder.tsx
    - crates/finder/web/src/stages/Shoot.tsx
    - crates/finder/web/src/stages/Focus.tsx
    - crates/finder/web/src/stages/Darks.tsx
    - crates/finder/web/src/parts/Chart.tsx
    - crates/finder/web/src/look/scope.css
    - crates/finder/web/src/test/upright.test.tsx
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/web/src/ui.ts
      other_spec: 099-dew-heaters
      other_story: US9
      disposition: merge_order
      reason: 109 depends_on_landed 099, whose US9 changed it
    - path: crates/finder/web/src/stages/Shoot.tsx
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US10
      disposition: merge_order
      reason: 109 depends_on_landed 101, whose US10 changed it
    open_questions: []
  US3:
    tests:
    - path: crates/finder/web/src/test/steady.test.tsx
      status: new
      disposition: add
      assertion: 'no photo at 40 arcseconds, and one within 2 s once under 10'
      decision: spec.md:US3-S1
    - path: crates/finder/web/src/test/steady.test.tsx
      status: new
      disposition: add
      assertion: 'a photo after 45 s in any case'
      decision: spec.md:US3-S2
    - path: crates/finder/web/src/test/steady.test.tsx
      status: new
      disposition: add
      assertion: 'a photo after 4 s without a number'
      decision: spec.md:US3-S3
    - path: crates/finder/web/src/test/steady.test.tsx
      status: new
      disposition: add
      assertion: 'none after a Stop or with a photograph begun'
      decision: spec.md:US3-S4
    - path: crates/finder/web/src/test/focus.test.tsx
      status: existing
      disposition: replace
      assertion: 'its telescope has a steady aim once it has arrived, and the same orders are given'
      decision: spec.md:US3-S1
    preserved_behavior:
    - 'the order of photos, letting go and following'
    checks:
      development:
      - npm --prefix crates/finder/web test
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/web/src/aiming.ts
    - crates/finder/web/src/test/steady.test.tsx
    - crates/finder/web/src/test/focus.test.tsx
    no_write_reason: ''
    shared_writes: []
    open_questions: []
  US4:
    tests:
    - path: crates/finder/web/src/guide.test.ts
      status: new
      disposition: add
      assertion: 'from 21 minutes it falls by a second each second'
      decision: spec.md:US4-S1
    - path: crates/finder/web/src/guide.test.ts
      status: new
      disposition: add
      assertion: 'a photo that takes longer does not raise it'
      decision: spec.md:US4-S2
    - path: crates/finder/web/src/done.test.ts
      status: new
      disposition: add
      assertion: 'the finished picture does not come back after the first new photo'
      decision: spec.md:US4-S3
    - path: crates/finder/web/src/done.test.ts
      status: new
      disposition: add
      assertion: 'before that photo it is there'
      decision: spec.md:US4-S4
    - path: crates/finder/web/src/guide.test.ts
      status: new
      disposition: add
      assertion: 'the next photo begins before the last is stacked, and nothing jumps'
      decision: spec.md:US4-S5
    preserved_behavior:
    - 'photographs set by time'
    - 'the share that is done'
    checks:
      development:
      - npm --prefix crates/finder/web test
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/web/src/guide.ts
    - crates/finder/web/src/guide.test.ts
    - crates/finder/web/src/done.ts
    - crates/finder/web/src/done.test.ts
    - crates/finder/web/src/console.ts
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/web/src/guide.ts
      other_spec: 103-focusing-follows-the-sky
      other_story: US3
      disposition: merge_order
      reason: 109 depends_on_landed 103, whose US3 changed it
    - path: crates/finder/web/src/guide.test.ts
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US9
      disposition: merge_order
      reason: 109 depends_on_landed 101, whose US9 changed it
    - path: crates/finder/web/src/console.ts
      other_spec: 099-dew-heaters
      other_story: US9
      disposition: merge_order
      reason: 109 depends_on_landed 099, whose US9 changed it
    open_questions: []
```
