# Implementation Plan: An Imaging Plan Takes a Mosaic

**Branch**: `095-an-imaging-plan-takes-a-mosaic` | **Date**: 2026-12-21 | **Spec**: `spec.md`

## Summary

The plan's request check turns one item with `mosaic` into several plan items, each a 094 offset,
and remembers which mosaic each came from. Nothing in the rule, the runs or the task changes. US2
adds a start that keeps an ended plan's progress. US3 says both over MCP and in the documents. US4
and US5 draw the group on the page: a map in the Add form, one row in the list, and a map of progress.

## Technical Context

- **Language**: Rust in `crates/finder` (US1 to US3); TypeScript and CSS in `crates/finder/web`
  (US4, US5).
- **Gates** (`ergane.yaml`): `lint` = `cargo fmt --all --check`, clippy with `-D warnings` and the
  `cargo doc -D warnings` runs; `test` = the page's build, `cargo nextest run --workspace
  --all-targets --all-features --locked`, the doc tests, then the page's typecheck, `format:check`,
  `npm test` and `CI=1 npm run e2e`.
- **Storage**: `imaging-plan.json` keeps the format `imaging-plan/1` and gains optional keys, each
  absent from a file written before.
- **Constraints**: no crate or npm package added; `Cargo.toml`, `Cargo.lock`, `package.json` and
  `proto/` unchanged; no route and no MCP tool added; nothing under `crates/finder/web/dist` is
  written.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | No golden, gate file or landed test is edited. |
| III. Tests first, independent expectations | Panel names, counts, steps and page words are literals from spec.md; the runs asked for are read from the scripted parts. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `unsafe`, `proto/`, `crates/math-core` or database crate. |
| V. Proven open source first | Joining the panels is left to Siril (D7). Mosaic planners in other programs assume a camera at a fixed angle and drive their own mount; the grid here is a few lines over 094's offsets. |

## Project Structure

```text
crates/finder/src/imaging/plan/mosaic.rs                 US1: new: the request, the step rule, the panels
crates/finder/src/imaging/plan.rs                        US1: items and view carry the mosaic; US2: carry on, saved runs
crates/finder/src/imaging/plan/store.rs                  US1: the panel's keys; US2: saved_runs, cut_runs
crates/finder/src/imaging/plan/console.rs, relation.rs, mod.rs   US1: the frame's shorter side, kept or measured
crates/finder/src/imaging/routes.rs                      US1: the plan's own check; US2: carry_on
crates/finder/src/mcp/tools.rs                           US1: the plan's own check; US3: words, schema, carry_on
crates/finder/tests/console/imaging_plan_mosaic.rs       US1: new
crates/finder/tests/console/imaging_plan_carry_on.rs     US2: new
crates/finder/tests/console/main.rs                      US1, US2: one mod line each
crates/finder/tests/mcp/imaging_plan_mosaic.rs, main.rs  US3: new, and its mod line
crates/finder/README.md, GLOSSARY.md, PRODUCT.md, docs/console-tour.md   US3
crates/finder/web/src/api.ts, planWords.tsx              US4: types and words; US5: the start's body and progress words
crates/finder/web/src/components/PanelMap.tsx            US4: new: the map; US5: its progress form
crates/finder/web/src/components/ImagingPlanBlock.tsx    US4: the form and the list
crates/finder/web/src/components/PlanNight.tsx           US4: the list planned again; US5: the night ahead, Carry on
crates/finder/web/src/components/PlanProgress.tsx        US5
crates/finder/web/src/test/mosaicViews.ts                US4: new fixtures; US5 adds to them
crates/finder/web/src/components/MosaicAdd.test.tsx, web/e2e/image-mosaic.spec.ts           US4: new
crates/finder/web/src/components/MosaicProgress.test.tsx, web/e2e/image-mosaic-run.spec.ts  US5: new
DESIGN.md                                                US4, US5: the block's description
```

## Interfaces

### `crates/finder/src/imaging/plan/mosaic.rs`

- `pub struct Mosaic { name, target, columns, rows, step_arcmin, half, leave_out }` and
  `pub struct Panel { of: Arc<Mosaic>, index: usize, number: u32 }`, `index` being the mosaic's
  place among the request's mosaics.
- `pub fn step_arcmin(shorter_arcmin: f64) -> u32`: FR-003's rule, from
  `CENTRE_SHARE` and `CENTRE_FLOOR_ARCSEC` (`crates/finder/src/imaging/run/console.rs:31-34`).
- `Mosaic::panels()` answers each kept number with its target text. Column `c` of `n`, counted from
  0 at the east, lies `(n − 1)/2 − c` steps east of the object; rows the same from the north. Half
  a whole step is a multiple of 0.5′, so every text is already 094's canonical one.

### `crates/finder/src/imaging/plan.rs`

- `PlanItem` gains `panel: Option<mosaic::Panel>`.
- `validate(&Value)` keeps its signature, which ten landed test files call, and refuses a mosaic
  that gives no step with US1-S5's words. The new `Plan::validate(&self, &Value)` passes the step
  worked out from the parts; the route and the MCP tool call it.
- `PlanSteps::frame_shorter_arcmin(&self) -> Option<f64>`, defaulting to `None` as `wind` does, so
  the landed implementations in tests compile. `ConsoleSteps` answers the smaller of the camera's
  `width` and `height` times the relation's kept `scale.arcsec_per_px`, which is per sensor pixel. With
  no camera described it reads `relation.json`, whose `CameraId` has the size
  (`crates/finder/src/imaging/relation.rs:64-110`). Do not use `scale_arcsec_per_px()`, which falls
  back to a typed focal length, nor one solve's scale.
- `ItemView` gains `panel` and (US2) `saved_runs` and `cut_runs`; `PlanView` gains `mosaics`; each is skipped when
  empty.
- US2: `Plan::carry_on(self: &Arc<Self>, by: By)` beside `start`, both over one private function
  that takes the state to begin with. `start` keeps its signature. Carrying on takes the ended
  items and resets `failures`, `last_start`, `failed_at` and `spans`, and the state's fail streak,
  retry, alerts and ending by building a new `State` around them.
- US2: where a run is counted (`crates/finder/src/imaging/plan.rs:614`), a run with `saved_stack`
  adds its id to the item's `saved_runs`. `Record::restore` and `count_unended_run` add the id they
  count to `cut_runs`; the file already holds it as `Current.run`, empty in an older file, and an
  empty id is not added.
- US2: `Plan::carry_on_refusal()` beside `start_refusal()`, which US3's setup warning asks when
  `carry_on` is true (`crates/finder/src/mcp/tools.rs:589`).

### The page

- `PlanView.mosaics?` and `PlanItem.panel?`, and in US5 `PlanItem.cut_runs?`, in `crates/finder/web/src/api.ts`. `planWords.tsx`
  gains `rows(plan)`, which groups items into plain targets and mosaics; the list, the closed row,
  the night ahead and the progress table all draw from it.
- `PanelMap` is a grid with `grid-template-columns` from the columns, and each cell at least 44
  pixels high. In the form its cells are buttons, in progress list items. With more columns than fit
  in 390 pixels at 44 wide (from 8), the map scrolls sideways inside its own box.
- `postImagingPlanStart(carryOn = false)` sends `{}` or `{"carry_on":true}`.

## What was read and what was not run

Read at 76ef5bb9 with 094's draft, and what 094 changed read again at d149fd0c: the plan, its rule, store, script and console parts, the plan's
routes and MCP tools, the page's plan block, night, progress and words with their tests, and the
README, glossary and tour. Not run: no build, no test, and nothing under the sky. The overlap
figures come from a calculation over random frame angles and centring errors.

## Shapes that existing tests pin

- `plan::validate` with one argument, and `Plan::set`, `start` and `view`
  (`crates/finder/tests/console/imaging_plan_rule.rs:289`,
  `crates/finder/tests/motion/imaging_plan_guard.rs:346`): kept.
- Starting an ended plan resets all progress
  (`crates/finder/tests/console/imaging_plan_run.rs:354-378`): kept for a start without `carry_on`.
- `items must be a list of at most 20 targets` is kept for a list that holds no mosaic; US1-S3's
  longer words are for one that does.
- *Plan this list again* and its request body
  (`crates/finder/web/src/components/PlanNight.test.tsx:157-170`): kept. Its fixture has a target
  not done, so *Carry on* also shows there; no landed line forbids it.
- DESIGN.md's plan section must keep the texts that `PlanNight.test.tsx` lists; US4 and US5 only add.

## Test impact

No landed test changes. New: three Rust test modules, two page tests and two browser tests.

## Verification (before proposing)

Run the story's own new tests first, then the record's `development` checks, then both gates. Any
failing landed test is an escalation with its exact output.

## Plan traps

1. **Size.** *Check:* each story's diff stays under 64 KiB. Estimates, not measured: US1 42 KB, US2
   22 KB, US3 18 KB, US4 38 KB, US5 38 KB.
2. **`GET` then `PUT` must be a round trip.** Removing one target sends the others back. A mosaic
   goes back as its `request`, once, never as its panels. *Plan this list again* in
   `PlanNight.tsx` does the same; US4 changes both.
3. **An index that moves.** `panel.mosaic` counts mosaics, and `mosaics[].panels` holds item
   indices. They are made when the view is, never stored.
4. **The plan's file.** The panel's keys are optional on read. Do not raise the format's number: the
   older console would then refuse the file, and landed tests name `imaging-plan/1`.
5. **Carrying on after a restart.** The restored items hold the interrupted run's stacking already
   (`crates/finder/src/imaging/plan/store.rs`, `restore`). Do not add it again.
6. **The task's old stop flag.** `start` clears it before the new state runs; the shared function
   must do the same for both.
7. **The browser tests' project.** `image-*.spec.ts` runs on the simulated console already
   (`crates/finder/web/playwright.config.ts:93`), so the config is not written. Solve a frame in the
   test itself, as `crates/finder/web/e2e/tools.spec.ts` does, and clear the plan at the end.

## Risks

- The imaging plan has not yet run a night under the sky. A mosaic asks more of it: many runs, each
  with a GoTo, a focus check and centring.
- Whether Siril joins the console's stacks well is untested (D7).
- Panels at different frame angles leave a ragged outer edge, cropped off after joining.

## Builders

No story carries a `persona:` line: all five take the default builder, as the owner chose on 2026-12-22.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers D1 to D7: met on 2026-12-22, each as recommended.
2. 094 has landed: met at d149fd0c.
3. Cynical review with no blocker or major finding left: met on 2026-12-21.
4. A check of every `path:line` against `main` at the flip: done at d149fd0c; repeat it if `main` moves.

## Outside the factory

On the next field night, and possible before any of this is built, since 094 has landed: a list of two
targets, `M42 9.5' E` and `M42 9.5' W`, run as an imaging plan, then joined in Siril by hand. It
tests the plan under the sky, the spacing and the joining.

## Refinement Record

Re-anchored on 2026-12-22 at d149fd0c, with 094 landed. Drafted on 2026-12-21 against `main` at 76ef5bb9 with 094's draft on top, and folded the same day
with cynical review round 1; nothing built or run. Each
existing file a story writes names the landed or earlier story that last wrote it. US2 and US4 build
side by side and share no file; so do US3 and US5.

```yaml
version: 1
reviewed_revision: d149fd0c91fca7ef4b49c522ea35d6844d9d6dd7
stories:
  US1:
    tests:
    - path: crates/finder/tests/console/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: a 3 by 3 request at 19 arcminutes answers the nine named items in order, 1200 s each, no kept subs
      decision: spec.md:US1-S1
    - path: crates/finder/tests/console/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: half and left-out panels answer 101 and 51 subs, then seven items with the first at 600 s
      decision: spec.md:US1-S2
    - path: crates/finder/tests/console/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: each wrong request is refused with its literal words
      decision: spec.md:US1-S3
    - path: crates/finder/tests/console/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: shorter sides 30.1, 40.1, 64 and 180 arcminutes answer steps 19, 25, 40 and 60
      decision: spec.md:US1-S4
    - path: crates/finder/tests/console/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: with no scale the route answers 400 with the words and sets no plan; with a 45.1 by 30.1 arcminute frame it answers 200 and step 19; the same after a restart with no camera
      decision: spec.md:US1-S5
    - path: crates/finder/tests/console/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: the view groups items by panel and mosaics, and request makes the same panels; a plan with no mosaic has neither key
      decision: spec.md:US1-S6
    - path: crates/finder/tests/console/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: the scripted parts are asked for the two panels in turn, 600 s each, and the plan ends done and rests
      decision: spec.md:US1-S7
    - path: crates/finder/tests/console/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: a restart in the second panel's run keeps the mosaic and the first panel's done, and starts the second for the time left
      decision: spec.md:US1-S8
    preserved_behavior:
    - 'plan::validate and Plan::set, start and view keep their signatures: every landed imaging_plan test passes unchanged'
    - a plan with no mosaic has the same JSON and the same file as before
    - the rule that chooses the next run is not changed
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
    - crates/finder/src/imaging/plan/mosaic.rs
    - crates/finder/src/imaging/plan.rs
    - crates/finder/src/imaging/plan/store.rs
    - crates/finder/src/imaging/plan/console.rs
    - crates/finder/src/imaging/routes.rs
    - crates/finder/src/mcp/tools.rs
    - crates/finder/tests/console/main.rs
    - crates/finder/tests/console/imaging_plan_mosaic.rs
    - crates/finder/src/imaging/relation.rs
    - crates/finder/src/imaging/mod.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/imaging/plan.rs
      other_spec: 094-a-sky-position-is-a-target
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US2 last changed it (d149fd0c)
    - path: crates/finder/src/imaging/plan/store.rs
      other_spec: 077-imaging-plan-runs-the-night
      other_story: US7
      disposition: merge_order
      reason: 095 depends_on_landed 077, whose US7 last changed it (1aab5c2f)
    - path: crates/finder/src/imaging/plan/console.rs
      other_spec: 094-a-sky-position-is-a-target
      other_story: US1
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US1 last changed it (bb2ac423)
    - path: crates/finder/src/imaging/routes.rs
      other_spec: 092-imaging-plan-safety-and-endings
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 092, whose US2 last changed it (cdefcd12)
    - path: crates/finder/src/mcp/tools.rs
      other_spec: 094-a-sky-position-is-a-target
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US2 last changed it (d149fd0c)
    - path: crates/finder/tests/console/main.rs
      other_spec: 094-a-sky-position-is-a-target
      other_story: US1
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US1 last changed it (bb2ac423)
    - path: crates/finder/src/imaging/relation.rs
      other_spec: 091-optics-reset-keeps-the-focus-record
      other_story: US1
      disposition: merge_order
      reason: 095 depends_on_landed 091, whose US1 last changed it (67924463)
    - path: crates/finder/src/imaging/mod.rs
      other_spec: 092-imaging-plan-safety-and-endings
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 092, whose US2 last changed it (cdefcd12)
    open_questions: []
  US2:
    tests:
    - path: crates/finder/tests/console/imaging_plan_carry_on.rs
      status: new
      disposition: add
      assertion: carried on, the view keeps 3600 and 1200 s, and only M45 is started, for 2400 s
      decision: spec.md:US2-S1
    - path: crates/finder/tests/console/imaging_plan_carry_on.rs
      status: new
      disposition: add
      assertion: started with an empty body, both are at 0 s and M42 is started for 3600 s
      decision: spec.md:US2-S2
    - path: crates/finder/tests/console/imaging_plan_carry_on.rs
      status: new
      disposition: add
      assertion: after a restart, carrying on starts M45 for 2400 s
      decision: spec.md:US2-S3
    - path: crates/finder/tests/console/imaging_plan_carry_on.rs
      status: new
      disposition: add
      assertion: a plan never started, an ended plan all done and a wrong body are refused with their words and nothing moves
      decision: spec.md:US2-S4
    - path: crates/finder/tests/console/imaging_plan_carry_on.rs
      status: new
      disposition: add
      assertion: saved_runs is run-2 and run-3, survives carrying on with failures 0, and is absent for an item with none
      decision: spec.md:US2-S5
    - path: crates/finder/tests/console/imaging_plan_carry_on.rs
      status: new
      disposition: add
      assertion: after an ending of failing, carrying on starts its first run at once
      decision: spec.md:US2-S6
    - path: crates/finder/tests/console/imaging_plan_carry_on.rs
      status: new
      disposition: add
      assertion: a run interrupted by a restart is counted as today and its id is in cut_runs, not saved_runs
      decision: spec.md:US2-S7
    preserved_behavior:
    - 'a start without carry_on begins from zero: imaging_plan_run.rs passes unchanged'
    - a plan file without saved_runs or cut_runs is read as before
    checks:
      development:
      - cargo nextest run -p finder --test console imaging_plan
      - cargo nextest run -p finder --test motion imaging_plan
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/imaging/plan.rs
    - crates/finder/src/imaging/plan/store.rs
    - crates/finder/src/imaging/routes.rs
    - crates/finder/tests/console/main.rs
    - crates/finder/tests/console/imaging_plan_carry_on.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/imaging/plan.rs
      other_spec: 094-a-sky-position-is-a-target
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US2 last changed it (d149fd0c)
    - path: crates/finder/src/imaging/plan/store.rs
      other_spec: 077-imaging-plan-runs-the-night
      other_story: US7
      disposition: merge_order
      reason: 095 depends_on_landed 077, whose US7 last changed it (1aab5c2f)
    - path: crates/finder/src/imaging/routes.rs
      other_spec: 092-imaging-plan-safety-and-endings
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 092, whose US2 last changed it (cdefcd12)
    - path: crates/finder/tests/console/main.rs
      other_spec: 094-a-sky-position-is-a-target
      other_story: US1
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US1 last changed it (bb2ac423)
    open_questions: []
  US3:
    tests:
    - path: crates/finder/tests/mcp/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: set_imaging_plan with a 2 by 1 mosaic answers two named items and one mosaic, and get_imaging_plan the same
      decision: spec.md:US3-S1
    - path: crates/finder/tests/mcp/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: the two descriptions and the schema hold the words
      decision: spec.md:US3-S2
    - path: crates/finder/tests/mcp/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: start_imaging_plan with carry_on and anyway runs and keeps the stacked time; an all-done plan is refused before any setup warning
      decision: spec.md:US3-S3
    - path: crates/finder/tests/mcp/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: the README's imaging plan section holds the seven texts
      decision: spec.md:US3-S4
    - path: crates/finder/tests/mcp/imaging_plan_mosaic.rs
      status: new
      disposition: add
      assertion: the glossary has Mosaic and Panel in place, and the Crop entry says Bayer mosaic
      decision: spec.md:US3-S5
    preserved_behavior:
    - no tool is added or renamed
    - every landed MCP plan test passes unchanged
    checks:
      development:
      - cargo nextest run -p finder --test mcp imaging_plan
      - cargo nextest run -p finder --test mcp
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/mcp/tools.rs
    - crates/finder/README.md
    - GLOSSARY.md
    - PRODUCT.md
    - docs/console-tour.md
    - crates/finder/tests/mcp/main.rs
    - crates/finder/tests/mcp/imaging_plan_mosaic.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/mcp/tools.rs
      other_spec: 094-a-sky-position-is-a-target
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US2 last changed it (d149fd0c)
    - path: crates/finder/README.md
      other_spec: 094-a-sky-position-is-a-target
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US2 last changed it (d149fd0c)
    - path: GLOSSARY.md
      other_spec: 094-a-sky-position-is-a-target
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US2 last changed it (d149fd0c)
    - path: PRODUCT.md
      other_spec: 094-a-sky-position-is-a-target
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US2 last changed it (d149fd0c)
    - path: docs/console-tour.md
      other_spec: 094-a-sky-position-is-a-target
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US2 last changed it (d149fd0c)
    - path: crates/finder/tests/mcp/main.rs
      other_spec: 094-a-sky-position-is-a-target
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US2 last changed it (d149fd0c)
    open_questions: []
  US4:
    tests:
    - path: crates/finder/web/src/components/MosaicAdd.test.tsx
      status: new
      disposition: add
      assertion: the form opens on One frame; Mosaic brings Columns and Rows at 2, four panel buttons and no Until it sets
      decision: spec.md:US4-S1
    - path: crates/finder/web/src/components/MosaicAdd.test.tsx
      status: new
      disposition: add
      assertion: presses take a panel from full to half to left out and round, by its accessible name
      decision: spec.md:US4-S2
    - path: crates/finder/web/src/components/MosaicAdd.test.tsx
      status: new
      disposition: add
      assertion: one request is sent with the literal body
      decision: spec.md:US4-S3
    - path: crates/finder/web/src/components/MosaicAdd.test.tsx
      status: new
      disposition: add
      assertion: the list shows two rows with the mosaic's words, the closed row reads 2 targets, and removing M45 sends the mosaic's own request
      decision: spec.md:US4-S4
    - path: crates/finder/web/src/components/MosaicAdd.test.tsx
      status: new
      disposition: add
      assertion: the console's refusal is shown as the page's words and the form keeps its values
      decision: spec.md:US4-S5
    - path: crates/finder/web/e2e/image-mosaic.spec.ts
      status: new
      disposition: add
      assertion: at 390 pixels the mosaic is added, the console holds two items and the page is no wider
      decision: spec.md:US4-S6
    - path: crates/finder/web/src/components/MosaicAdd.test.tsx
      status: new
      disposition: add
      assertion: Plan this list again sends the mosaic back as one item, its request
      decision: spec.md:US4-S7
    preserved_behavior:
    - 'the Add form with One frame sends what it sent before: ImagingPlanAdd.test.tsx passes unchanged'
    - a plan with no mosaic is drawn as before
    checks:
      development:
      - cd crates/finder/web && npx vitest run src/components/MosaicAdd.test.tsx src/components/ImagingPlanAdd.test.tsx
      - cd crates/finder/web && npm run typecheck
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/web/src/api.ts
    - crates/finder/web/src/planWords.tsx
    - crates/finder/web/src/components/PanelMap.tsx
    - crates/finder/web/src/components/ImagingPlanBlock.tsx
    - crates/finder/web/src/test/mosaicViews.ts
    - DESIGN.md
    - crates/finder/web/src/components/MosaicAdd.test.tsx
    - crates/finder/web/e2e/image-mosaic.spec.ts
    - crates/finder/web/src/components/PlanNight.tsx
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/web/src/api.ts
      other_spec: 094-a-sky-position-is-a-target
      other_story: US3
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US3 last changed it (5535aaaf)
    - path: crates/finder/web/src/planWords.tsx
      other_spec: 079-image-holds-the-imaging-plan
      other_story: US1
      disposition: merge_order
      reason: 095 depends_on_landed 079, whose US1 last changed it (ad37b5f0)
    - path: crates/finder/web/src/components/ImagingPlanBlock.tsx
      other_spec: 094-a-sky-position-is-a-target
      other_story: US3
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US3 last changed it (5535aaaf)
    - path: DESIGN.md
      other_spec: 093-reversal-and-doubted-aim
      other_story: US3
      disposition: merge_order
      reason: 095 depends_on_landed 093, whose US3 last changed it (e10b9738)
    - path: crates/finder/web/src/components/PlanNight.tsx
      other_spec: 079-image-holds-the-imaging-plan
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 079, whose US2 last changed it (29a9d129)
    open_questions: []
  US5:
    tests:
    - path: crates/finder/web/src/components/MosaicProgress.test.tsx
      status: new
      disposition: add
      assertion: the state line, the mosaic's one row and the nine panels read the literal words, the ninth current
      decision: spec.md:US5-S1
    - path: crates/finder/web/src/components/MosaicProgress.test.tsx
      status: new
      disposition: add
      assertion: a panel with a failed run says so
      decision: spec.md:US5-S2
    - path: crates/finder/web/src/components/MosaicProgress.test.tsx
      status: new
      disposition: add
      assertion: the night ahead has one line for the mosaic and one sentence for what is left
      decision: spec.md:US5-S3
    - path: crates/finder/web/src/components/MosaicProgress.test.tsx
      status: new
      disposition: add
      assertion: Carry on is first, with its words, and sends carry_on true once
      decision: spec.md:US5-S4
    - path: crates/finder/web/src/components/MosaicProgress.test.tsx
      status: new
      disposition: add
      assertion: an ended plan all done has no Carry on
      decision: spec.md:US5-S5
    - path: crates/finder/web/src/components/MosaicProgress.test.tsx
      status: new
      disposition: add
      assertion: Carry on asks about setup steps not done, and Start anyway sends carry_on true
      decision: spec.md:US5-S6
    - path: crates/finder/web/e2e/image-mosaic-run.spec.ts
      status: new
      disposition: add
      assertion: at 390 pixels the page is no wider, has over 10,000 pixels off red by day and none at night
      decision: spec.md:US5-S7
    - path: crates/finder/web/src/components/MosaicProgress.test.tsx
      status: new
      disposition: add
      assertion: a panel with a cut run says so, with the sentence about its subs
      decision: spec.md:US5-S8
    preserved_behavior:
    - 'Start imaging plan and Plan this list again send what they sent before: PlanNight.test.tsx and PlanProgress.test.tsx pass unchanged'
    checks:
      development:
      - cd crates/finder/web && npx vitest run src/components/MosaicProgress.test.tsx src/components/PlanNight.test.tsx src/components/PlanProgress.test.tsx
      - cd crates/finder/web && npm run typecheck
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/web/src/api.ts
    - crates/finder/web/src/planWords.tsx
    - crates/finder/web/src/components/PanelMap.tsx
    - crates/finder/web/src/components/PlanProgress.tsx
    - crates/finder/web/src/components/PlanNight.tsx
    - crates/finder/web/src/test/mosaicViews.ts
    - DESIGN.md
    - crates/finder/web/src/components/MosaicProgress.test.tsx
    - crates/finder/web/e2e/image-mosaic-run.spec.ts
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/web/src/api.ts
      other_spec: 094-a-sky-position-is-a-target
      other_story: US3
      disposition: merge_order
      reason: 095 depends_on_landed 094, whose US3 last changed it (5535aaaf)
    - path: crates/finder/web/src/planWords.tsx
      other_spec: 079-image-holds-the-imaging-plan
      other_story: US1
      disposition: merge_order
      reason: 095 depends_on_landed 079, whose US1 last changed it (ad37b5f0)
    - path: crates/finder/web/src/components/PlanProgress.tsx
      other_spec: 079-image-holds-the-imaging-plan
      other_story: US3
      disposition: merge_order
      reason: 095 depends_on_landed 079, whose US3 last changed it (c2280a09)
    - path: crates/finder/web/src/components/PlanNight.tsx
      other_spec: 079-image-holds-the-imaging-plan
      other_story: US2
      disposition: merge_order
      reason: 095 depends_on_landed 079, whose US2 last changed it (29a9d129)
    - path: DESIGN.md
      other_spec: 093-reversal-and-doubted-aim
      other_story: US3
      disposition: merge_order
      reason: 095 depends_on_landed 093, whose US3 last changed it (e10b9738)
    open_questions: []
```
