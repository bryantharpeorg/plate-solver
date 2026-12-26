# Implementation Plan: A Focus Check Takes One Second Photos

**Branch**: `102-a-focus-check-takes-one-second-photos` | **Date**: 2026-12-26 | **Spec**: `spec.md`

## Summary

A focus check takes its frames at 1000 ms, as the aid that makes the record does. Its whole-sensor
fallback gains a second step at the camera's own exposure, used only when 1000 ms shows too few stars
there, and that step can warn but not stop. Nine frames that never settle are judged by their middle size.

## Technical Context

- **Language**: Rust in `crates/finder`. No page change.
- **Gates** (`ergane.yaml`): `lint` and `test`.
- **Storage**: `focus.json` and `session.json` keep their formats.
- **Constraints**: no crate, route, field or MCP tool added.

## Constitution Check

*GATE: checked at the start of the story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. |
| II. Never weaken a gate | No golden or gate file is edited. Four landed tests change as the owner approves. |
| III. Tests first, independent expectations | Sizes, counts, exposures and verdicts are literals from spec.md. |
| IV. Read the critical paths twice | None is touched. |
| V. Proven open source first | Nothing to adopt: it is the console's own check. |

## Project Structure

```text
crates/finder/src/imaging/focus/run.rs      the exposures, the third step, the verdict's two rules
crates/finder/src/imaging/focus/aid.rs      the middle of the history
crates/finder/src/setup.rs                  a longer check is no evidence
crates/finder/README.md, GLOSSARY.md        the words
crates/finder/tests/console/imaging_focus_one_second.rs, main.rs    new, and its mod line
crates/finder/tests/console/imaging_focus_tonight.rs                owner approvals 1 to 3
crates/finder/tests/console/imaging_focus_check.rs                  owner approval 4
```

## Interfaces

### `crates/finder/src/imaging/focus/run.rs`

- `CHECK_EXPOSURE_MIN_MS` goes. `CHECK_EXPOSURE_MAX_MS` stays, now the most a check's longer frames take. New:
  `WHOLE_SENSOR_WIDER: f64 = 1.10` (FR-002).
- `focus_start` (`crates/finder/src/imaging/focus/run.rs:625-645`): `exposure_ms` is
  `ask.exposure_ms.unwrap_or(FOCUS_EXPOSURE_MS)` for every start. A new `longer_ms: Option<f64>` is, for a check
  with no `ask.exposure_ms`, the settings' exposure in force held to at most `CHECK_EXPOSURE_MAX_MS`, when that is over
  `FOCUS_EXPOSURE_MS`; else `None`. `Config` (`crates/finder/src/imaging/focus/run.rs:742`) carries it.
- `Found` gains `Sparse`: the search's whole frame held too few stars. In `search`
  (`crates/finder/src/imaging/focus/run.rs:1510`) `Ok(Err(Unmeasurable::TooFewStars { .. }))` answers
  `Sparse` and `Ok(Err(Unmeasurable::FarOut { .. }))` answers `None`. In `steps`, `Sparse` with
  `config.longer_ms` of `Some(longer)` goes to `whole_sensor_check` at `longer`; otherwise it ends
  `no_region` as `None` does. The field read treats it as `None`
  (`crates/finder/src/imaging/focus/run.rs:1085`).
- `whole_sensor_check` takes `mut exposure_ms: f64` beside `first`. It is `config.exposure_ms` from both places that
  call it today. Its beginning, the settings and the state's lock, runs again for each exposure, and
  there also sets `run.exposure_ms = exposure_ms` and `run.aid = Aid::new()`, so a step starts with no readings.
  A frame that reads `TooFewStars` while `config.longer_ms` is over `exposure_ms` is not given to `note`: the
  step starts again at `longer_ms`. A stop asked for is looked at before every frame, as today.
- `note` (`crates/finder/src/imaging/focus/run.rs:1670`): the size judged is the settled one or, for a
  check with none, a measurable frame and `run.aid.readings() >= CHECK_FRAMES`, that of `run.aid.middle()`, which is also put in
  `run.median` so the view and the run show it. The `Some(m)` arm is then taken for both; `Step` is returned as it was.
  For a check with `run.whole_sensor`, `judge` gets the reference times `WHOLE_SENSOR_WIDER`, while
  `run.reference` stays as it is. In both arms that set a verdict, for a check with
  `run.exposure_ms > FOCUS_EXPOSURE_MS`, `ClearlyOut` becomes `SlightlySoft` with a reference and `NoRecord` without
  one (FR-004): `judge` answers `ClearlyOut` for a far-out frame whatever the record.
- `check_ends` (`crates/finder/src/imaging/focus/run.rs:1759`) still ends at `CHECK_FRAMES` and no
  longer sets a verdict: `note` has.
- Comments that become untrue and change with the code: `crates/finder/src/imaging/focus/run.rs:36-43`,
  `crates/finder/src/imaging/focus/run.rs:189-191`, `crates/finder/src/imaging/focus/run.rs:436-438`,
  `crates/finder/src/imaging/focus/run.rs:622-624`, `crates/finder/src/imaging/focus/run.rs:930-933`,
  `crates/finder/src/imaging/focus/run.rs:967-969` and `crates/finder/src/imaging/focus/run.rs:1754-1758`.

### `crates/finder/src/imaging/focus/aid.rs`

- `pub fn middle(&self) -> Option<Median>`: the median of the sizes in the history, frames with none left
  out, and how many they are. It uses `median_of`.

### `crates/finder/src/setup.rs`

- The filter at `crates/finder/src/setup.rs:275` also passes over an aid with `check` true and
  `exposure_ms` over `FOCUS_EXPOSURE_MS`.

## What was read and what was not run

Read at bfe6bab3: the check, the aid, `judge`, the record's reference and its altitude, the run's gate and its console
part, the setup evidence, the page's use of a check, and every test that runs one. Not run: no build and no test.

## Shapes that existing tests pin

The simulated camera stands at 1000 ms unless a test sets it, so there `longer_ms` is `None` and a check goes as today.

- `crates/finder/tests/console/imaging_focus_check.rs:486-499`: 2 stars everywhere end `unmeasurable`
  after 1 reading, and 25 px ends `clearly_out` after 1. Both hold.
- `crates/finder/tests/console/imaging_focus_check.rs:521`: with far-out tiles a check reads one tile and
  ends `clearly_out`. It holds.
- `crates/finder/tests/console/imaging_focus_star_run.rs:858`: a sparse tile and a readable whole sensor
  end `no_record` after 3 readings with a median of 15.6 px. It holds: the sparse frame was never counted.
- `crates/finder/tests/console/setup_evidence.rs:95-109`: a check at 1000 ms that reads `clearly_out`
  reopens the step. It holds.
- `crates/finder/tests/console/imaging_run_focus.rs` compares the run's focus JSON exactly: `FocusCheck` gets no field.

## Test impact

Four landed tests change (spec.md § Owner approvals; the fourth is open). Eight new tests in one new file; one `mod` line.

## Verification (before proposing)

Run the new tests first, then the record's `development` checks, then both gates.

## Plan traps

1. **`run.whole` is not `run.whole_sensor`.** The first is the field read's view, the second the check's fallback.
2. **A reading is not a frame.** Neither the region's sparse frame nor the whole sensor's sparse one at 1000 ms is
   counted, so S4's readings are 3, 3 and 1.
3. **FR-004 also covers a named `exposure_ms`** over 1000 ms, in the region and on the whole sensor.
4. **A step's readings.** Today the region's readings stay when a check goes on to the whole sensor. They go
   now: sizes of the region and the whole sensor, or of 1 and 5 seconds, are never in one median.
5. **The far-out search.** A whole frame of 1000 ms that is far out must not go on to longer frames: it
   would turn a stop into a warning.
6. **In the scripted solver a search asks for tiles of a whole frame**: tell the whole sensor by a whole
   region of interest and no `region`. A kept region's frame has a smaller region of interest and no `region`.
7. **Keep the words that tests pin** in the README's `## Focus` and the glossary's **Focus record**.
   The README says further up that a reading is `good` within 10% and `slightly_soft` within 30%
   (`crates/finder/README.md:1705-1707`): that stays true with US1-S10's words on the whole sensor beside it.
8. **`GLOSSARY.md`'s Focus check** says *Up to nine imaging frames of the focus region*: change it, since a check
   can take more in all and also reads the whole sensor.

## Risks

- How much 1 second sizes vary in wind is not measured. FR-005 is there for that. The first windy night
  will show it; until then the observer can always go on by a tap in the focus pause.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers decision 2 and approves test edit 4.
2. Every `path:line` is checked again if `main` has moved from bfe6bab3.

## Refinement Record

Drafted on 2026-12-26 against `main` at bfe6bab3; review round 1 folded the same day; nothing built or run. One story, so no concurrent pair.
Each existing file it writes names a landed
story that wrote it; hand-made commits on `main` have changed some of them since.

```yaml
version: 1
reviewed_revision: bfe6bab30c577624fc9b442283e83eb5828dc02e
stories:
  US1:
    tests:
    - path: crates/finder/tests/console/imaging_focus_tonight.rs
      status: existing
      disposition: replace
      assertion: 'a check with no exposure_ms is at 1000 ms with the camera at 5000, 30000 and 200 ms, and so is a run''s check at 5000 ms; the camera''s exposure comes back, a named 2000 ms is taken and the verdict stays good'
      decision: spec.md:US1-S1
    - path: crates/finder/tests/console/imaging_focus_one_second.rs
      status: new
      disposition: add
      assertion: 'a run whose frames read 4.2 px against 3.0 is in focus_pause with clearly_out, and no frame is longer than 1000 ms with the camera at 10000'
      decision: spec.md:US1-S2
    - path: crates/finder/tests/console/imaging_focus_one_second.rs
      status: new
      disposition: add
      assertion: 'a sparse region and a whole sensor of 3.5, 4.2 and 4.4 px at 1000 ms end good, slightly_soft and clearly_out after 3 readings with a reference of 3.0, also when the region was read twice first'
      decision: spec.md:US1-S3
    - path: crates/finder/tests/console/imaging_focus_one_second.rs
      status: new
      disposition: add
      assertion: 'only when the whole sensor is sparse at 1000 ms are frames taken at the camera''s exposure, at most 10000 ms; 6.0 and 25.0 px there are slightly_soft with a record and no_record without; too few stars end as before'
      decision: spec.md:US1-S4
    - path: crates/finder/tests/console/imaging_focus_one_second.rs
      status: new
      disposition: add
      assertion: 'a run whose longer frames read 6.0 px against 3.0 reaches stacking with slightly_soft and was never in focus_pause'
      decision: spec.md:US1-S5
    - path: crates/finder/tests/console/imaging_focus_one_second.rs
      status: new
      disposition: add
      assertion: 'with no region kept a sparse whole frame goes on at 5000 ms and ends good; a far-out one ends no_region with nothing longer than 1000 ms'
      decision: spec.md:US1-S6
    - path: crates/finder/tests/console/imaging_focus_one_second.rs
      status: new
      disposition: add
      assertion: 'a check that names 5000 ms reads slightly_soft at 4.2 px, and unmeasurable with 3 stars, every frame at 5000 ms'
      decision: spec.md:US1-S7
    - path: crates/finder/tests/console/imaging_focus_one_second.rs
      status: new
      disposition: add
      assertion: 'nine frames that never settle end with the verdict on their middle size: 3.0 good, 4.5 clearly_out, and slightly_soft at 5000 ms'
      decision: spec.md:US1-S8
    - path: crates/finder/tests/console/imaging_focus_check.rs
      status: existing
      disposition: replace
      assertion: 'nine readings of 3.0 and 4.0 px in turn against 3.0 end done with good and a median of 9 readings; the first two parts stay as they are'
      decision: spec.md:US1-S8
    - path: crates/finder/tests/console/imaging_focus_one_second.rs
      status: new
      disposition: add
      assertion: 'a check at 2000 ms that reads slightly_soft neither closes nor reopens the imaging_focus step, and one at 1000 ms that reads clearly_out reopens it'
      decision: spec.md:US1-S9
    - path: crates/finder/tests/console/imaging_focus_tonight.rs
      status: existing
      disposition: replace
      assertion: 'the README''s Focus section holds the five texts and neither old one, the glossary''s Focus check holds its own; the texts on tonight''s part stay'
      decision: spec.md:US1-S10
    preserved_behavior:
    - 'the focus aid and the focus star keep 1000 ms, and a check that names an exposure_ms takes that'
    - 'a check notes nothing, keeps the region and puts the camera''s settings back'
    - 'one frame at 1000 ms over 20 px, and a settled reading over 1.3 times the record in the region, still end clearly_out'
    - 'too few stars at every exposure a check may take ends unmeasurable, and no record ends no_record: both still pause a run'
    checks:
      development:
      - cargo nextest run -p finder --test console imaging_focus
      - cargo nextest run -p finder --test console imaging_run_focus
      - cargo nextest run -p finder --test console setup
      - cargo nextest run -p finder --test motion imaging_focus
      - cargo nextest run -p finder --test mcp imaging_focus
      - cargo nextest run -p finder --test cli imaging_focus
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/imaging/focus/run.rs
    - crates/finder/src/imaging/focus/aid.rs
    - crates/finder/src/setup.rs
    - crates/finder/README.md
    - GLOSSARY.md
    - crates/finder/tests/console/imaging_focus_one_second.rs
    - crates/finder/tests/console/imaging_focus_tonight.rs
    - crates/finder/tests/console/imaging_focus_check.rs
    - crates/finder/tests/console/main.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/imaging/focus/run.rs
      other_spec: 096-a-push-and-four-night-faults
      other_story: US3
      disposition: merge_order
      reason: 102 depends_on_landed 096, whose US3 changed it
    - path: crates/finder/src/imaging/focus/aid.rs
      other_spec: 096-a-push-and-four-night-faults
      other_story: US3
      disposition: merge_order
      reason: 102 depends_on_landed 096, whose US3 changed it
    - path: crates/finder/src/setup.rs
      other_spec: 075-focus-knows-tonights-optics
      other_story: US5
      disposition: merge_order
      reason: 102 depends_on_landed 075, whose US5 changed it
    - path: crates/finder/README.md
      other_spec: 096-a-push-and-four-night-faults
      other_story: US3
      disposition: merge_order
      reason: 102 depends_on_landed 096, whose US3 changed it
    - path: GLOSSARY.md
      other_spec: 096-a-push-and-four-night-faults
      other_story: US3
      disposition: merge_order
      reason: 102 depends_on_landed 096, whose US3 changed it
    - path: crates/finder/tests/console/imaging_focus_tonight.rs
      other_spec: 075-focus-knows-tonights-optics
      other_story: US2
      disposition: merge_order
      reason: 102 depends_on_landed 075, whose US2 changed it
    - path: crates/finder/tests/console/imaging_focus_check.rs
      other_spec: 096-a-push-and-four-night-faults
      other_story: US3
      disposition: merge_order
      reason: 102 depends_on_landed 096, whose US3 changed it
    - path: crates/finder/tests/console/main.rs
      other_spec: 096-a-push-and-four-night-faults
      other_story: US6
      disposition: merge_order
      reason: 102 depends_on_landed 096, whose US6 changed it
    open_questions:
    - 'Owner decision 2 and owner approval 4: nine frames that never settle are judged by their middle size'
```
