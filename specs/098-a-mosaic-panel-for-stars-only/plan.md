# Implementation Plan: A Mosaic Panel for Stars Only

**Branch**: `098-a-mosaic-panel-for-stars-only` | **Date**: 2026-12-22 | **Spec**: `spec.md`

## Summary

A third list of panel numbers beside 095's `half` and `leave_out`, whose panels take a quarter of the
share, a time at least 300 seconds. The plan's rule stops calling such a short share done after its first second. The page's
map gains one press.

## Technical Context

- **Language**: Rust in `crates/finder`; TypeScript in `crates/finder/web`.
- **Gates** (`ergane.yaml`): `lint` and `test`, as for 095.
- **Storage**: `imaging-plan.json` keeps the format `imaging-plan/1`. A mosaic is kept there as its
  `request` (`crates/finder/src/imaging/plan/store.rs:226-228`), so the new key needs no code there.
- **Constraints**: no crate, npm package, route or MCP tool added.

## Constitution Check

*GATE: checked at the start of the story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | No golden or gate file is edited. Four landed tests change as the owner approves, each keeping what it checks. |
| III. Tests first, independent expectations | Shares, words and bodies are literals from spec.md. |
| IV. Read the critical paths twice | None is touched. |
| V. Proven open source first | Nothing to adopt: it is one more share in the console's own plan. |

## Project Structure

```text
crates/finder/src/imaging/plan/mosaic.rs            stars_only: read, share, request
crates/finder/src/imaging/plan/rule.rs              done, has_stretch
crates/finder/src/mcp/tools.rs                      the schema's words
crates/finder/web/src/api.ts                        PlanMosaicRequest.stars_only?
crates/finder/web/src/components/PanelMap.tsx       the fourth look and name
crates/finder/web/src/components/ImagingPlanBlock.tsx   the press, the request, the form's words
crates/finder/README.md, docs/console-tour.md, DESIGN.md
crates/finder/tests/console/imaging_plan_stars_only.rs, main.rs     new, and its mod line
crates/finder/tests/mcp/imaging_plan_stars_only.rs, main.rs         new, and its mod line
crates/finder/web/src/components/MosaicStarsOnly.test.tsx   new
```

## Interfaces

### `crates/finder/src/imaging/plan/mosaic.rs`

- `Mosaic` gains `pub stars_only: Vec<u32>`, read by the same `numbers` closure between `half` and
  `leave_out`, which already refuses a number seen before.
- In `panels()` a number in `stars_only` answers `Share::Time((seconds / 4.0).max(rule::STRETCH_S))` or
  `Share::Subs(subs.div_ceil(4))`, beside the halving. A time under 1200 seconds is not refused, unlike
  half's under 600: it is raised to 300.
- `request()` gives `stars_only` when it is not empty, as it does `half`.

### `crates/finder/src/imaging/plan/rule.rs`

- `done`, for `Share::Time(seconds)`: `seconds - stacked_s < STRETCH_S.min(seconds / 2.0)`.
- `has_stretch`: `!done(item)` and the span's or night's end, less the time and `ALLOWANCE_S`, is at
  least `STRETCH_S.min(time_left(item))`. For a share of 600 seconds or more an item not done has at
  least 300 left, so both answer as today.
- `next`, `expected` and every caller of `done` stay as they are: a start is still for `time_left`.

### The page

- `PanelShare` gains `"stars"`, named `stars only`, its cell reading `stars`, filled in its lower
  quarter as half fills its lower half. `NEXT` goes full, half, stars, out.
- `mosaicRequest` writes `half`, `stars_only`, `leave_out` in that order.

## What was read and what was not run

Read at 61c30dee: the mosaic, the rule, the plan's store and task, the run's limits, the page's form
and map, their tests; and 095's US3 and US5, again once landed at d9ae9496. Not run: no build and no test.

## Shapes that existing tests pin

- `crates/finder/tests/console/imaging_plan_rule.rs:169-189`: 540 seconds of room for a fresh share,
  and a share of 3600 done at 3301 and not at 3300. Both hold.
- 095's US3 test of carrying on (`crates/finder/tests/mcp/imaging_plan_mosaic.rs`, `scenario_03`) runs a
  share of 330 seconds. Not done at 5 to 30 stacked holds; done after 35 does not, since 295 of 330
  are left: owner approval 4.
- No other landed test found runs a time share under 600 seconds, by a search of `crates/finder/tests`.

## Test impact

Four landed tests change (spec.md § Owner approvals). Nine new tests, in three new files; two `mod` lines.

## Verification (before proposing)

Run the new tests first, then the record's `development` checks, then both gates.

## Plan traps

1. **The README already says a target needs room for 5 minutes** (§ An imaging plan, "The rule"). Left
   as it is, it would contradict FR-003.
2. **Size.** Estimated at 20 KB, not measured, under the judge's 64 KiB.
3. **The rule is for every item**, not only for panels: do not pass the rule a mosaic.
4. **The least of 300 seconds is for a time only.** A count of subs has none, as for half.
5. **`DESIGN.md` and the tour name the presses**: change the words there, do not add a second account.

## Risks

- That a quarter, or 5 minutes, is enough to match a panel to its neighbours when they are joined is not tried yet.
  Siril joins by the panels' solved positions, which its stars give; the first mosaic will show it.

## Prerequisites before this spec is flipped to `ready`

1. 095 has landed, all five stories: met at d9ae9496.
2. The owner answers D1 and D2: met on 2026-12-22, (b) and (a). The owner approves the four test edits:
   met the same day.
3. Every `path:line` is checked again on `main` with 095 landed: done at d9ae9496; repeat it if `main` moves.

## Refinement Record

Drafted on 2026-12-22 against `main` at 61c30dee; review round 1 folded the same day; nothing built or run. One story, so no concurrent
pair. Each existing file it writes names the story that last wrote it, read again at d9ae9496.

```yaml
version: 1
reviewed_revision: d9ae9496bba63ba16102dd17cf133af79760583e
stories:
  US1:
    tests:
    - path: crates/finder/tests/console/imaging_plan_stars_only.rs
      status: new
      disposition: add
      assertion: 'eight items with panel 3 at 600 s, panel 7 at 300 s, six at 1200 s and none for panel 9; of 3600 s it is 900 s, of 900 s it is 300 s, of 101 subs 26'
      decision: spec.md:US1-S1
    - path: crates/finder/tests/console/imaging_plan_stars_only.rs
      status: new
      disposition: add
      assertion: 'each wrong stars_only is refused with the literal words; nine stars only panels of a 300 s share are taken'
      decision: spec.md:US1-S2
    - path: crates/finder/tests/console/imaging_plan_stars_only.rs
      status: new
      disposition: add
      assertion: 'the request holds stars_only 2 and 1200 s, makes the same panels, and is the same after a restart; absent when there is none'
      decision: spec.md:US1-S3
    - path: crates/finder/tests/console/imaging_plan_stars_only.rs
      status: new
      disposition: add
      assertion: 'shares of 300, 400, 600 and 3600 s are not done at 150, 200, 300 and 3300 s stacked and done one second later'
      decision: spec.md:US1-S4
    - path: crates/finder/tests/console/imaging_plan_stars_only.rs
      status: new
      disposition: add
      assertion: '150 s left starts for 150 s with 390 s to the set and not with 389; a fresh 300 s share needs 540 and not 539'
      decision: spec.md:US1-S5
    - path: crates/finder/tests/console/imaging_plan_stars_only.rs
      status: new
      disposition: add
      assertion: 'after a restart 100 s into a stars only panel it is not done and is started for 200 to 260 s'
      decision: spec.md:US1-S6
    - path: crates/finder/web/src/components/MosaicStarsOnly.test.tsx
      status: new
      disposition: add
      assertion: 'four presses name the panel half, stars only, left out and full, and the form reads the literal words'
      decision: spec.md:US1-S7
    - path: crates/finder/web/src/components/MosaicStarsOnly.test.tsx
      status: new
      disposition: add
      assertion: 'one request is sent with the literal body, half then stars_only then leave_out'
      decision: spec.md:US1-S8
    - path: crates/finder/tests/mcp/imaging_plan_stars_only.rs
      status: new
      disposition: add
      assertion: 'the schema describes stars_only and the README''s imaging plan section holds the four texts'
      decision: spec.md:US1-S9
    - path: crates/finder/tests/console/imaging_plan_mosaic.rs
      status: existing
      disposition: replace
      assertion: 'scenario_03: the panel numbers'' refusal names stars_only too; every case stays'
      decision: spec.md:US1-S2
    - path: crates/finder/web/src/components/MosaicAdd.test.tsx
      status: existing
      disposition: replace
      assertion: '095 US4-S2 and US4-S3: the seventh panel is pressed three times to leave it out; every expected name and body stays'
      decision: spec.md:US1-S7
    - path: crates/finder/tests/mcp/imaging_plan_mosaic.rs
      status: existing
      disposition: replace
      assertion: 'scenario_03: the second stop waits for 170 s of the 330 s share; every assertion stays'
      decision: spec.md:US1-S4
    preserved_behavior:
    - 'a mosaic with no stars_only has the same items, view and file as before'
    - 'a share of 600 s or more is done, and can start, exactly when it could before: imaging_plan_rule.rs passes with nothing changed in its landed tests'
    - 'no tool and no route is added'
    checks:
      development:
      - cargo nextest run -p finder --test console imaging_plan
      - cargo nextest run -p finder --test motion imaging_plan
      - cargo nextest run -p finder --test mcp imaging_plan
      - cd crates/finder/web && npx vitest run src/components/MosaicStarsOnly.test.tsx src/components/MosaicAdd.test.tsx src/components/MosaicProgress.test.tsx
      - cd crates/finder/web && npm run typecheck
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/imaging/plan/mosaic.rs
    - crates/finder/src/imaging/plan/rule.rs
    - crates/finder/src/mcp/tools.rs
    - crates/finder/README.md
    - docs/console-tour.md
    - DESIGN.md
    - crates/finder/web/src/api.ts
    - crates/finder/web/src/components/PanelMap.tsx
    - crates/finder/web/src/components/ImagingPlanBlock.tsx
    - crates/finder/tests/console/imaging_plan_mosaic.rs
    - crates/finder/web/src/components/MosaicAdd.test.tsx
    - crates/finder/tests/console/main.rs
    - crates/finder/tests/mcp/main.rs
    - crates/finder/tests/console/imaging_plan_stars_only.rs
    - crates/finder/tests/mcp/imaging_plan_stars_only.rs
    - crates/finder/web/src/components/MosaicStarsOnly.test.tsx
    - crates/finder/tests/mcp/imaging_plan_mosaic.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/imaging/plan/mosaic.rs
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US1
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US1 last changed it
    - path: crates/finder/src/imaging/plan/rule.rs
      other_spec: 077-imaging-plan-runs-the-night
      other_story: US1
      disposition: merge_order
      reason: 098 depends_on_landed 077, whose US1 last changed it
    - path: crates/finder/src/mcp/tools.rs
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US3
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US3 last changed it
    - path: crates/finder/README.md
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US3
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US3 last changed it
    - path: docs/console-tour.md
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US3
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US3 last changed it
    - path: DESIGN.md
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US5
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US5 last changed it
    - path: crates/finder/web/src/api.ts
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US5
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US5 last changed it
    - path: crates/finder/web/src/components/PanelMap.tsx
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US5
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US5 last changed it
    - path: crates/finder/web/src/components/ImagingPlanBlock.tsx
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US4
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US4 last changed it
    - path: crates/finder/tests/console/imaging_plan_mosaic.rs
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US1
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US1 last changed it
    - path: crates/finder/tests/mcp/main.rs
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US3
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US3 last changed it
    - path: crates/finder/web/src/components/MosaicAdd.test.tsx
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US4
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US4 last changed it
    - path: crates/finder/tests/console/main.rs
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US2
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US2 last changed it
    - path: crates/finder/tests/mcp/imaging_plan_mosaic.rs
      other_spec: 095-an-imaging-plan-takes-a-mosaic
      other_story: US3
      disposition: merge_order
      reason: 098 depends_on_landed 095, whose US3 creates it
    open_questions: []
```
