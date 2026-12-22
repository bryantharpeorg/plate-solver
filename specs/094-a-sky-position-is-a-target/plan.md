# Implementation Plan: A Sky Position Is a Target

**Branch**: `094-a-sky-position-is-a-target` | **Date**: 2026-12-21 | **Spec**: `spec.md`

## Summary

One new lookup, `targets::lookup`, reads target text: a planet or catalog object through today's
`find`, then coordinates, then an offset from a catalog object. It answers an owned `Target` whose
id is the canonical text. Four callers that take text move to it, and the session keeps an owned
target. Everything after that already works on a target's place. US2 says so in MCP and the docs;
US3 gives the page its hint and a plus symbol.

## Technical Context

- **Language**: Rust in `crates/finder` (US1, US2); TypeScript and CSS in `crates/finder/web` (US3).
- **Gates** (`ergane.yaml`): `lint` = `cargo fmt --all --check`, clippy with `-D warnings` and the
  `cargo doc -D warnings` runs; `test` = the page's build, `cargo nextest run --workspace
  --all-targets --all-features --locked`, the doc tests, then the page's typecheck, `format:check`,
  `npm test` and `CI=1 npm run e2e`.
- **Storage**: `session.json` and the plan's file keep their formats. Both already hold a target as
  text; that text can now be a sky position.
- **Constraints**: no crate or npm package added; `Cargo.toml`, `Cargo.lock`, `package.json` and
  `proto/` unchanged; no route and no MCP tool added; nothing under `crates/finder/web/dist` is
  written.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. The tangent-plane step is the standard one (FR-005), checked against vectors worked out separately. |
| II. Never weaken a gate | No golden or gate file is edited. Landed tests in four files change pinned words by owner approvals 1 to 6, each still asserting the whole text. |
| III. Tests first, independent expectations | Oracles are hand-worked places, vectors added in three dimensions outside the code, the simulator's true directions, and the spec's literal words. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `unsafe`, `proto/`, `crates/math-core` or database crate. |
| V. Proven open source first | A coordinate-parsing crate was considered: it would add a dependency for one small grammar, would not read the offset form, and would accept the bare numbers D1 refuses. No search of the registry was made. The page's own printed form is `crates/finder/src/sky.rs:279-307`. |

## Project Structure

```text
crates/finder/src/targets.rs                             US1: lookup, the two readers, canonical ids; SearchResult::at borrows
crates/finder/src/catalog.rs                             US1: Family::Position
crates/finder/src/session.rs                             US1: an owned target; the edit uses lookup
crates/finder/src/api.rs                                 US1: the plan's guard uses lookup; search answers a position first
crates/finder/src/imaging/plan.rs                        US1: items use lookup; US2: the refusal's words and doc lines
crates/finder/src/imaging/plan/console.rs                US1: hours use lookup
crates/finder/tests/console/sky_positions.rs             US1: new
crates/finder/tests/motion/sky_positions.rs              US1: new
crates/finder/tests/console/main.rs, tests/motion/main.rs US1: one mod line each
crates/finder/src/mcp/tools.rs                           US2: descriptions
crates/finder/README.md, GLOSSARY.md, PRODUCT.md, docs/console-tour.md, docs/guide/console.md   US2
crates/finder/tests/mcp/sky_positions.rs, tests/mcp/main.rs                         US2: new, and its mod line
crates/finder/tests/mcp/planets.rs, tests/console/imaging_plan_rule.rs              US2: approvals 1 to 4
crates/finder/web/src/api.ts, index.css                  US3: the family and its colour group
crates/finder/web/src/components/Symbol.tsx              US3: the plus
crates/finder/web/src/components/TargetSheet.tsx, ImagingPlanBlock.tsx              US3: words
crates/finder/web/src/components/SkyPosition.test.tsx, web/e2e/sky-position.spec.ts US3: new
crates/finder/web/playwright.config.ts                   US3: the new browser test in default's testIgnore and simulate's testMatch
crates/finder/web/src/components/PlanetTarget.test.tsx, ImagingPlanAdd.test.tsx     US3: approvals 5 and 6
```

## Interfaces

### `crates/finder/src/targets.rs`

- `pub fn lookup(text: &str) -> Option<Target>`: `find(text).cloned()`, then `position(text)`. Its
  doc comment names the three kinds of target text and says that every reader of target text uses it.
- `pub fn position(text: &str) -> Option<Target>`: coordinates, then an offset; what search uses.
- `find` keeps its signature and meaning: the catalog's or a planet's own entry, and the base of an
  offset. It is not the lookup for typed text any more, and its doc comment says so.
- `SearchResult::at(object: &Target, …)` replaces `&'static Target`
  (`crates/finder/src/targets.rs:31`).
- Private: a scanner over characters (number, unit, sign, separator), `coordinates`, `offset`, and
  `sky_position(id, ra_deg, dec_deg) -> Target`, which fills FR-006's fields, `at` 0.
- Coordinates are held as whole tenths of a second of right ascension and whole arcseconds of
  declination with a separate sign. The id is printed from those integers, and the place is
  computed from them, which is what makes FR-003 exact.
- An offset's distances are held as whole tenths of an arcminute, signed. With `x = tan(east)`,
  `y = tan(north)` and the object at (α, δ): right ascension = α + atan2(x, cos δ − y sin δ),
  declination = asin((sin δ + y cos δ) / √(1 + x² + y²)), right ascension reduced to [0°, 360°).

### `crates/finder/src/catalog.rs`

- `Family::Position`, `similar` answering itself and `plural` answering `sky positions`, as
  `Family::Planet` has (`crates/finder/src/catalog.rs:37-83`). `Family::of` never answers it.

### The callers

- `crates/finder/src/session.rs:924`: `target: Option<Target>`; its readers borrow
  (`crates/finder/src/session.rs:1075`, `crates/finder/src/session.rs:1129`,
  `crates/finder/src/session.rs:2954`); the edit calls `lookup`
  (`crates/finder/src/session.rs:2693`), which also serves the stored target.
- `crates/finder/src/api.rs:1607`: `lookup`, compared by id as today.
- `crates/finder/src/api.rs:2155-2163`: `position(q)` first, then the planets and the catalog.
- `crates/finder/src/imaging/plan.rs:97` and `crates/finder/src/imaging/plan/console.rs:57`:
  `lookup`. The item keeps the text as typed in `target` and the canonical id in `name`, as today.

`crates/finder/src/imaging/run/console.rs:550` is not written: it calls `find` only to move a
planet's place to a frame's time, and uses the run's own place when `find` answers nothing, which is
right for a place that does not move.

### The page

- `Family` in `crates/finder/web/src/api.ts:162-170` gains `"position"`; `FamilyShape` draws one
  path `M${-r} 0H${r}M0 ${-r}V${r}` with the common stroke; `FAMILY_LABEL` says `Position`.
- `.object-position` joins `.object-planet` (`crates/finder/web/src/index.css:410`) and
  `.icon-position` joins `.icon-planet` (`crates/finder/web/src/index.css:527`).

## What was read and what was not run

Read at 76ef5bb9: every file named above, every caller of `find` and `search` in
`crates/finder/src`, the safety check that names a target
(`crates/finder/src/session.rs:1311-1375`), the planet tests, the plan's rule tests, the page's
target sheet, symbol and chart mark. Not run: no build, no test, and nothing under the sky. The
offset places in US1-S4 were computed twice, by the formula and by adding vectors, and agree.

## Shapes that existing tests pin

- `find` answering a `&'static Target` is used across the motion tests and
  `crates/finder/src/pushto.rs`; it is unchanged, so none of them changes.
- Planets' JSON, `Family::Planet` and the catalog's families
  (`crates/finder/tests/console/planet_places.rs:100-133`): unchanged.
- Search order for names and planets (`crates/finder/tests/console/planet_search.rs:46-65`): none
  of its queries is a sky position.
- *Here* keeps its own id `here` and code `Place` (`crates/finder/tests/mcp/track_here.rs:44-45`).
- The README's planet sentences and the glossary's order Target, Planet, Site
  (`crates/finder/tests/mcp/planets.rs:96-161`): kept; only the Target entry's words change.
- The words that change are owner approvals 1 to 6.

## Test impact

Four landed test files change words by owner approvals 1 to 6: `planets.rs`,
`imaging_plan_rule.rs`, `PlanetTarget.test.tsx` and `ImagingPlanAdd.test.tsx`. New: three Rust test modules, one page test and one browser test.

## Verification (before proposing)

Run the story's own new tests first, then the record's `development` checks, then both gates. A
failing landed test that no approval names is an escalation with its exact output.

## Plan traps

1. **Size.** *Check:* each story's diff stays under 64 KiB. Estimates, not measured: US1 35 KB, US2
   15 KB, US3 18 KB.
2. **The sign of a declination under one degree.** `-00d30m` is south. Keep the sign apart from the
   degrees; US1-S2 pins it.
3. **Rounding that carries.** 59.96 s of right ascension becomes 60.0 s, then a minute, an hour and
   past 24 h. Round once to integers, then split.
4. **`m`, `s` and `S`.** In coordinates `s` ends seconds; in an offset `S` is south. The two are
   read by separate functions, and coordinates always have a declination, so neither text can be
   the other.
5. **Quotes in the browser test.** The id holds `'`. Match the region by a regular expression, and
   let `URLSearchParams` encode the query as it does now, which also keeps `+`.
6. **A caller left on `find`.** After US1, `grep -rn "targets::find" crates/finder/src` outside
   tests answers only `crates/finder/src/imaging/run/console.rs`.

7. **The browser test's project.** A spec named in neither list runs on the console with no
   simulator and a real clock. Name `sky-position.spec.ts` in both, as `planets.spec.ts` is
   (`crates/finder/web/playwright.config.ts:45-67`).
8. **`goto::Rig::error_arcsec` looks its name up with `find`** and panics on a position. US1-S8
   compares `sim.telescope().eyepiece` with the literal place, at the moment the GoTo ends.
9. **`crates/finder/src/session.rs:612`** says "A catalog id": change that doc line with the edit.

## Risks

- The position's text is longer than a catalog id. US3-S5 checks one page at phone width; other
  headings that show the target's name wrap or cut as long text does today.
- Centring a place with few stars depends on the imaging solver's catalog, as for any target.

## Builders

No story carries a `persona:` line: the default builder builds all three.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers D1 to D5 and owner approvals 1 to 6: met on 2026-12-22, each as recommended.
2. Cynical review with no blocker or major finding left: met on 2026-12-21.
3. Every spec in `depends_on_landed` has landed: met at 76ef5bb9.
4. A check of every `path:line` against `main` at the flip: `main` is still 76ef5bb9, where they were read.

## Outside the factory

On the next field night: go to a bright star by its coordinates and check it is centred, then go to
`M42 34' W 20' N`, take one imaging frame, solve it and compare its centre with 5h 33m 00s,
−5° 03′ 22″.

## Refinement Record

Drafted on 2026-12-21 against `main` at 76ef5bb9 and folded the same day with cynical review
round 1 (1 blocker, 5 major, 9 minor, all taken); nothing built or run. Each existing file a story
writes names the landed story that last wrote it. US2 and US3 wait for US1's merge and share no
file with each other.

```yaml
version: 1
reviewed_revision: 76ef5bb981c1bccdfd20b0b5468ed986c876d4c2
stories:
  US1:
    tests:
    - path: crates/finder/tests/console/sky_positions.rs
      status: new
      disposition: add
      assertion: eight spellings answer id 05h33m00.0s -05d03m22s, RA 83.25, Dec -5.056111 within 0.01 arcsec, kind Sky position, code Position, family position, constellation Ori, no messier, names, size, mag or body; the id looked up again answers the same id and place
      decision: spec.md:US1-S1
    - path: crates/finder/tests/console/sky_positions.rs
      status: new
      disposition: add
      assertion: a south declination under one degree, right ascension carrying past 24 h, declination carrying to 46 degrees and the pole answer the four ids and declinations
      decision: spec.md:US1-S2
    - path: crates/finder/tests/console/sky_positions.rs
      status: new
      disposition: add
      assertion: each of the listed texts, bare numbers, out-of-range parts, missing units and offsets from a planet or unknown object included, answers None
      decision: spec.md:US1-S3
    - path: crates/finder/tests/console/sky_positions.rs
      status: new
      disposition: add
      assertion: the six offsets answer their canonical ids and places within 0.2 arcsec, NGC 188 near the pole included
      decision: spec.md:US1-S4
    - path: crates/finder/tests/console/sky_positions.rs
      status: new
      disposition: add
      assertion: PUT /api/session answers 200 with the canonical id, kind and family; a session reopened from the file has the same id, RA and Dec
      decision: spec.md:US1-S5
    - path: crates/finder/tests/console/sky_positions.rs
      status: new
      disposition: add
      assertion: bare numbers answer 404 unknown target with the typed text, and the session keeps NGC 1976
      decision: spec.md:US1-S6
    - path: crates/finder/tests/console/sky_positions.rs
      status: new
      disposition: add
      assertion: four positions each answer one result classed pointable, too_low, below_horizon and sun_guard; the offset answers itself alone; M42 answers NGC 1976 first and no sky position
      decision: spec.md:US1-S7
    - path: crates/finder/tests/motion/sky_positions.rs
      status: new
      disposition: add
      assertion: GoTo to M42 34' W 20' N ends done with that target_id and the true direction within 60 arcsec of the place
      decision: spec.md:US1-S8
    - path: crates/finder/tests/motion/sky_positions.rs
      status: new
      disposition: add
      assertion: Track on 12h -60d is refused with 12h00m00.0s -60d00m00s is below the horizon and the axes read the same
      decision: spec.md:US1-S9
    - path: crates/finder/tests/motion/sky_positions.rs
      status: new
      disposition: add
      assertion: an imaging run reaches stacking with the sensor's true centre within 110 arcsec of the place
      decision: spec.md:US1-S10
    - path: crates/finder/tests/motion/sky_positions.rs
      status: new
      disposition: add
      assertion: the plan item's name is canonical with at least one span, the session's target is it, the same target again answers 200 and another answers 409
      decision: spec.md:US1-S11
    preserved_behavior:
    - 'find answers the catalog''s and planets'' own entries as before: planet_places.rs, planet_search.rs, planet_targets.rs and the motion tests pass unchanged'
    - an unknown target answers 404 or the plan's 400 with the same words
    - 'Track here keeps the id here and code Place: tests/mcp/track_here.rs passes unchanged'
    checks:
      development:
      - cargo nextest run -p finder --test console sky_positions
      - cargo nextest run -p finder --test motion sky_positions
      - cargo nextest run -p finder --test console planet_
      - cargo nextest run -p finder --test console imaging_plan
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/targets.rs
    - crates/finder/src/catalog.rs
    - crates/finder/src/session.rs
    - crates/finder/src/api.rs
    - crates/finder/src/imaging/plan.rs
    - crates/finder/src/imaging/plan/console.rs
    - crates/finder/tests/console/main.rs
    - crates/finder/tests/motion/main.rs
    - crates/finder/tests/console/sky_positions.rs
    - crates/finder/tests/motion/sky_positions.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/targets.rs
      other_spec: 060-goto-and-track-follow-a-planet
      other_story: US3
      disposition: merge_order
      reason: 094 depends_on_landed 060, whose US3 last changed it (fc5435f5)
    - path: crates/finder/src/catalog.rs
      other_spec: 060-goto-and-track-follow-a-planet
      other_story: US1
      disposition: merge_order
      reason: 094 depends_on_landed 060, whose US1 last changed it (6b6aa571)
    - path: crates/finder/src/session.rs
      other_spec: 093-reversal-and-doubted-aim
      other_story: US3
      disposition: merge_order
      reason: 094 depends_on_landed 093, whose US3 last changed it (e10b9738)
    - path: crates/finder/src/api.rs
      other_spec: 092-imaging-plan-safety-and-endings
      other_story: US1
      disposition: merge_order
      reason: 094 depends_on_landed 092, whose US1 last changed it (bc9f7a8b)
    - path: crates/finder/src/imaging/plan.rs
      other_spec: 092-imaging-plan-safety-and-endings
      other_story: US7
      disposition: merge_order
      reason: 094 depends_on_landed 092, whose US7 last changed it (61b7ccea)
    - path: crates/finder/src/imaging/plan/console.rs
      other_spec: 077-imaging-plan-runs-the-night
      other_story: US11
      disposition: merge_order
      reason: 094 depends_on_landed 077, whose US11 last changed it (7e1013f8)
    - path: crates/finder/tests/console/main.rs
      other_spec: 092-imaging-plan-safety-and-endings
      other_story: US7
      disposition: merge_order
      reason: 094 depends_on_landed 092, whose US7 last changed it (61b7ccea)
    - path: crates/finder/tests/motion/main.rs
      other_spec: 093-reversal-and-doubted-aim
      other_story: US3
      disposition: merge_order
      reason: 094 depends_on_landed 093, whose US3 last changed it (e10b9738)
    open_questions: []
  US2:
    tests:
    - path: crates/finder/tests/mcp/sky_positions.rs
      status: new
      disposition: add
      assertion: set_target answers the offset's id; search_targets equals the route's JSON, one target with the canonical id
      decision: spec.md:US2-S1
    - path: crates/finder/tests/mcp/sky_positions.rs
      status: new
      disposition: add
      assertion: set_target and search_targets have the quoted words; set_imaging_plan's description and its item's target schema name a sky position
      decision: spec.md:US2-S2
    - path: crates/finder/tests/console/imaging_plan_rule.rs
      status: existing
      disposition: replace
      assertion: the refusal of a target that is not text reads target must be a catalog id, a planet's name or a sky position, at both places (approval 4)
      decision: spec.md:US2-S3
    - path: crates/finder/tests/mcp/sky_positions.rs
      status: new
      disposition: add
      assertion: 'the README has ## Sky positions between ## Planets and ## Setup checklist, holding the seven texts'
      decision: spec.md:US2-S4
    - path: crates/finder/tests/mcp/sky_positions.rs
      status: new
      disposition: add
      assertion: the glossary's Target entry and the Sky position entry hold the words, in the order Target, Planet, Sky position, Site
      decision: spec.md:US2-S5
    - path: crates/finder/tests/mcp/planets.rs
      status: existing
      disposition: replace
      assertion: the two descriptions and the glossary's Target entry are approvals 1 to 3's new words
      decision: spec.md:US2-S2
    - path: crates/finder/tests/mcp/sky_positions.rs
      status: new
      disposition: add
      assertion: PRODUCT.md, the console tour and the console guide name a sky position, and PRODUCT.md no longer lists typed RA/Dec as out
      decision: spec.md:US2-S6
    preserved_behavior:
    - every other assertion of planets.rs and imaging_plan_rule.rs stays
    - no tool or route is added or renamed
    checks:
      development:
      - cargo nextest run -p finder --test mcp sky_positions
      - cargo nextest run -p finder --test mcp planets
      - cargo nextest run -p finder --test console imaging_plan_rule
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/imaging/plan.rs
    - crates/finder/src/mcp/tools.rs
    - crates/finder/README.md
    - GLOSSARY.md
    - docs/console-tour.md
    - docs/guide/console.md
    - crates/finder/tests/mcp/main.rs
    - crates/finder/tests/mcp/planets.rs
    - crates/finder/tests/console/imaging_plan_rule.rs
    - crates/finder/tests/mcp/sky_positions.rs
    - PRODUCT.md
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/imaging/plan.rs
      other_spec: 092-imaging-plan-safety-and-endings
      other_story: US7
      disposition: merge_order
      reason: 094 depends_on_landed 092, whose US7 last changed it (61b7ccea)
    - path: crates/finder/src/mcp/tools.rs
      other_spec: 093-reversal-and-doubted-aim
      other_story: US3
      disposition: merge_order
      reason: 094 depends_on_landed 093, whose US3 last changed it (e10b9738)
    - path: crates/finder/README.md
      other_spec: 093-reversal-and-doubted-aim
      other_story: US3
      disposition: merge_order
      reason: 094 depends_on_landed 093, whose US3 last changed it (e10b9738)
    - path: GLOSSARY.md
      other_spec: 077-imaging-plan-runs-the-night
      other_story: US1
      disposition: merge_order
      reason: 094 depends_on_landed 077, whose US1 last changed it (340bf2ed)
    - path: docs/console-tour.md
      other_spec: 093-reversal-and-doubted-aim
      other_story: US3
      disposition: merge_order
      reason: 094 depends_on_landed 093, whose US3 last changed it (e10b9738)
    - path: docs/guide/console.md
      other_spec: 092-imaging-plan-safety-and-endings
      other_story: US5
      disposition: merge_order
      reason: 094 depends_on_landed 092, whose US5 last changed it (c4883e9b)
    - path: crates/finder/tests/mcp/main.rs
      other_spec: 077-imaging-plan-runs-the-night
      other_story: US6
      disposition: merge_order
      reason: 094 depends_on_landed 077, whose US6 last changed it (2799a1ca)
    - path: crates/finder/tests/mcp/planets.rs
      other_spec: 060-goto-and-track-follow-a-planet
      other_story: US4
      disposition: merge_order
      reason: 094 depends_on_landed 060, whose US4 last changed it (c46e735d)
    - path: crates/finder/tests/console/imaging_plan_rule.rs
      other_spec: 092-imaging-plan-safety-and-endings
      other_story: US6
      disposition: merge_order
      reason: 094 depends_on_landed 092, whose US6 last changed it (292189b2)
    open_questions: []
  US3:
    tests:
    - path: crates/finder/web/src/components/SkyPosition.test.tsx
      status: new
      disposition: add
      assertion: the sheet's status is approval 5's words
      decision: spec.md:US3-S1
    - path: crates/finder/web/src/components/SkyPosition.test.tsx
      status: new
      disposition: add
      assertion: the result shows the canonical text and Sky position with its class, no mag, one plus path in icon-position; the press puts the canonical id
      decision: spec.md:US3-S2
    - path: crates/finder/web/src/components/SkyPosition.test.tsx
      status: new
      disposition: add
      assertion: the chart's mark has class object-position, one plus path and the id as label
      decision: spec.md:US3-S3
    - path: crates/finder/web/src/components/ImagingPlanAdd.test.tsx
      status: existing
      disposition: replace
      assertion: an empty Target alerts approval 6's words and nothing is sent
      decision: spec.md:US3-S4
    - path: crates/finder/web/src/components/PlanetTarget.test.tsx
      status: existing
      disposition: replace
      assertion: the sheet's hint is approval 5's words
      decision: spec.md:US3-S1
    - path: crates/finder/web/e2e/sky-position.spec.ts
      status: new
      disposition: add
      assertion: at 390 by 844 the offset is searched and chosen, the session and the region name it, and the page is at most 390 px wide
      decision: spec.md:US3-S5
    - path: crates/finder/web/e2e/sky-position.spec.ts
      status: new
      disposition: add
      assertion: the full page has over 10,000 pixels off red by day and none at night
      decision: spec.md:US3-S6
    preserved_behavior:
    - 'a planet''s row, icon and mark are unchanged: PlanetTarget.test.tsx passes but for approval 5''s words'
    - no new control on any page
    checks:
      development:
      - npm test -- SkyPosition PlanetTarget ImagingPlanAdd
      - CI=1 npm run e2e -- sky-position planets image-plan-add
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/web/src/api.ts
    - crates/finder/web/src/index.css
    - crates/finder/web/src/components/Symbol.tsx
    - crates/finder/web/src/components/TargetSheet.tsx
    - crates/finder/web/src/components/ImagingPlanBlock.tsx
    - crates/finder/web/src/components/PlanetTarget.test.tsx
    - crates/finder/web/src/components/ImagingPlanAdd.test.tsx
    - crates/finder/web/src/components/SkyPosition.test.tsx
    - crates/finder/web/e2e/sky-position.spec.ts
    - crates/finder/web/playwright.config.ts
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/web/src/api.ts
      other_spec: 093-reversal-and-doubted-aim
      other_story: US3
      disposition: merge_order
      reason: 094 depends_on_landed 093, whose US3 last changed it (e10b9738)
    - path: crates/finder/web/src/index.css
      other_spec: 069-observe-shows-one-target-first
      other_story: US2
      disposition: merge_order
      reason: 094 depends_on_landed 069, whose US2 last changed it (79b7ed5d)
    - path: crates/finder/web/src/components/Symbol.tsx
      other_spec: 060-goto-and-track-follow-a-planet
      other_story: US4
      disposition: merge_order
      reason: 094 depends_on_landed 060, whose US4 last changed it (c46e735d)
    - path: crates/finder/web/src/components/TargetSheet.tsx
      other_spec: 063-console-pages-share-a-frame
      other_story: US19
      disposition: merge_order
      reason: 094 depends_on_landed 063, whose US19 last changed it (96365542)
    - path: crates/finder/web/src/components/ImagingPlanBlock.tsx
      other_spec: 079-image-holds-the-imaging-plan
      other_story: US4
      disposition: merge_order
      reason: 094 depends_on_landed 079, whose US4 last changed it (63c519ea)
    - path: crates/finder/web/src/components/PlanetTarget.test.tsx
      other_spec: 060-goto-and-track-follow-a-planet
      other_story: US4
      disposition: merge_order
      reason: 094 depends_on_landed 060, whose US4 last changed it (c46e735d)
    - path: crates/finder/web/src/components/ImagingPlanAdd.test.tsx
      other_spec: 079-image-holds-the-imaging-plan
      other_story: US4
      disposition: merge_order
      reason: 094 depends_on_landed 079, whose US4 last changed it (63c519ea)
    - path: crates/finder/web/playwright.config.ts
      other_spec: 070-image-holds-the-run-first
      other_story: US1
      disposition: merge_order
      reason: 094 depends_on_landed 070, whose US1 last changed it (b7f49444)
    open_questions: []
```
