---
state: draft
depends_on_landed: ["032-imaging-solve-and-aim-point", "033-focus-reading-and-aid", "051-tools-page-focuses-either-camera", "054-focus-pause-gives-camera-back", "062-console-keeps-a-setup-checklist", "063-console-pages-share-a-frame", "066-one-focus-button-follows-a-star", "068-stack-keeps-solved-subs-and-cores", "069-observe-shows-one-target-first", "070-image-holds-the-run-first", "072-console-tracks-here-and-serves-the-stack", "074-track-holds-the-imaging-camera-centre"]
---
# Drafted 2026-12-08 by the plate-solver operator seat's spec agent at the owner's ask, as
# spec C of the seat's triage of the field night of 2026-12-07, which the owner agreed on
# 2026-12-08 (order A, B, C, E, D, then 064), from the field night's report (N2, N3, N11,
# N19 and the owner's repeat wish for a simple focus view). Against `main` at 3e6745bc: every
# `path:line` here was read at 3e6745bc. Nothing was built or run: there is no probe build
# (the owner, 2026-12-04); the field night's logs and the earlier nights' were read and
# measured (Clarifications). 073 (spec A) and 074 (spec B) are drafted and not landed. This
# spec builds on 074's way of applying a measured aim point (US3 writes the same aim paths
# of `session.rs`), so it lists 074 in `depends_on_landed` and re-anchors on it once it
# lands; it builds on nothing of 073, which 074 already waits for. The owner decisions below
# carry the seat's recommendations and are open until the flip ask.

# Feature Specification: Focus Knows Tonight's Optics

**Feature Branch**: `075-focus-knows-tonights-optics`

**Created**: 2026-12-08

**Status**: Draft

**Input**: The field night of 2026-12-07 (report N2, N3, N11, N19 and the Wishes) and the
seat's triage § C, agreed by the owner on 2026-12-08: on a night when the optics changed (a
corrector on or off, a reducer, a refocus, a re-collimation), the console judges focus
against tonight's optics, says when a kept record no longer fits, and gives a focus view the
owner can use. The motor focuser (ADR-0004) and any hardware are out of scope.

## Clarifications

### Session 2026-12-08 (the field night and the code)

- **What happened** (one field night, a corrector and a reducer on the finder scope both new):
  - **N2.** `set_session_kind imaging` read `imaging_focus` done from a focus record of an
    earlier night (4.60″, the bare telescope, no corrector) and `line_up` done from an aim
    point measured with the bare finder camera, whose field the reducer had taken from
    about 1.6° to 2.6°. No warning came before the first run.
  - **N11.** After tonight's record was written with the corrector (6.46″), a focus check
    still judged against the earlier night's 4.60″ (`reference.of` `earlier`) and said
    `clearly_out` (7.99″). The check ran at 1 s whatever the camera was set to (5 s); at 1 s
    and gain 0 it found 4 stars on the whole sensor and said `unmeasurable`.
  - **N19.** A one-off corner reading (`set_focus_aid` with `tile` (2, 2), to compare the
    corners with the centre) became the kept focus region. The run's focus check then read
    that corner (6.35″), judged it `clearly_out` and re-opened `imaging_focus`, so
    `start_imaging_run` answered `started: false`. The corner tile's own `clearly_out` had
    already re-opened the step.
  - **N3 and the owner's repeat wish.** The focus star's view was "hard to use and bad
    quality": the whole 256-pixel window stretched across the column, the star a soft
    smear in one corner of it, and an unlabelled row of near-equal bars above it (seven
    identical blocks at night). The owner asked again for a view like the one used on two
    earlier nights: a live crop of the star, its size, the best so far and its history.
- **The evidence at 3e6745bc** (what decides which record is compared, at what exposure,
  over which region, and when a kept result counts as done):
  - The reference: tonight's part alone after a pass through focus, else the smaller of
    tonight's and the earlier nights' (`crates/finder/src/imaging/focus.rs:689-699`); a
    record made at a measured scale more than 5% from the one in force judges nothing and
    the next note replaces it (`crates/finder/src/imaging/focus.rs:231`,
    `crates/finder/src/imaging/focus.rs:739-744`); the reading's reference is read in
    `note` (`crates/finder/src/imaging/focus/run.rs:1635`). On the field night tonight's part
    was never passed through, so the earlier 4.60″ stayed the reference.
  - The exposure: `FOCUS_EXPOSURE_MS` 1000 (`crates/finder/src/imaging/focus/run.rs:35`)
    whenever the request names none (`crates/finder/src/imaging/focus/run.rs:589`); the
    run's check asks with no exposure (`crates/finder/src/imaging/run/console.rs:556-560`).
  - The region: a tile asked for is kept as `fixed`
    (`crates/finder/src/imaging/focus/run.rs:796-806`, `KeptRegion::fixed` at
    `crates/finder/src/imaging/focus/run.rs:800`), every later start without `find` reads
    the kept region (`crates/finder/src/imaging/focus/run.rs:805`), and the field read
    prefers a `fixed` one (`crates/finder/src/imaging/focus/run.rs:1002`).
  - Setup evidence: any aid's verdict since the kind was set ticks or re-opens
    `imaging_focus` (`crates/finder/src/setup.rs:242-268`); the step is done whenever the
    record has an earlier nights' part (`crates/finder/src/setup.rs:460-466`,
    `crates/finder/src/setup.rs:483-491`); a measured or tapped aim point from before
    tonight is kept and done (`crates/finder/src/setup.rs:531-547`); a kept measured aim
    point re-opens only at an aim reading more than 120″ from it
    (`crates/finder/src/setup.rs:274-300`), its pixels read at the finder camera's scale
    of that reading; a refinement keeps the aim point's first time
    (`crates/finder/src/session.rs:2151-2154`). Nothing compares the finder camera's field
    with the one the aim point was set in; the aim readings carry the finder camera's scale
    and frame size (`crates/finder/src/imaging/relation.rs:262-267`), and only a frame of
    another size drops them (`crates/finder/src/imaging/relation.rs:439-449`).
- **What "the optics changed" means on the data** (measured from the three nights' logs):
  | Night | Optics | Finder camera's solved field | Imaging scale (solves) |
  |---|---|---|---|
  | 2026-11-26 and 2026-11-29 | bare finder scope, bare telescope | 1.613° to 1.619° (188 reads) | 0.5472 to 0.5478″ a pixel |
  | 2026-12-07 | 0.62× reducer on the finder scope; a 1.0× corrector, then the bare telescope | 2.6003° to 2.6169° (250 one-minute reads, σ 0.0025°) | 0.54725 to 0.54756″ a pixel (no solve with the corrector) |
  The reducer moved the field by 61%; one night's scatter is at most 0.6% (finder camera)
  and 0.1% (imaging camera, across all three nights). The 5% tolerance already used for
  the focus record's scale is eight times the largest scatter and catches any reducer,
  Barlow or corrector of 1.05× or more; a 1.0× corrector changes neither number, so only
  the observer's own choice can say so (D1, D2).
- **The rules this spec chooses** (the simplest general ones; D1 to D5):
  - A kept result is judged against the optics it was made with: the focus record against
    the imaging camera's measured scale (033 FR-013's 5%, now named in setup), the aim
    point against the finder camera's field (new, 5%), and both against the observer's
    "I changed the optics", which forgets them.
  - Only the found focus region is kept: a tile asked for is a one-off reading.
  - A focus check is taken at the imaging camera's own exposure, held between 1 s and 10 s.
  - The focus star's view shows the star, not its window.
- **Why the reference rule (033 FR-012) stays.** On the same optics a check is judged
  against the sharpest this camera has been, carried for altitude (054), so a soft night
  is caught. N11's fault was an earlier record from other optics; once the optics change
  is said or measured, the earlier part is gone and tonight's part is the reference (US2-S3).
- **What this spec changes, quoted.**
  - 033 FR-009: "A focus region fixed by hand SHALL be one of the nine tiles, and SHALL be
    kept until the region is found again (owner decision 4)." Replaced by FR-001 and FR-004
    (D5).
  - 033 FR-021: "...set the camera's smallest binning, the focus exposure (1000 ms unless
    given) and no node copy; and choose the focus region: the tile given, kept as `fixed`;
    else, with `find` or with none kept, the region found (FR-022); else the kept one."
    Changed by FR-001 (the tile given is read, not kept) and FR-005 (a check's exposure).
  - 066 FR-017: "...with a region fixed by hand kept, that tile; otherwise one whole-sensor
    frame searched..." With FR-004 no region is fixed, so the field read always searches.
  - 062 FR-016: "`imaging_focus` SHALL be done when, tonight, the focus aid ... or the
    imaging run's focus check last judged a settled reading `good` or `slightly_soft` ...;
    and kept from the earlier nights' part of the record... A verdict of `clearly_out`
    tonight SHALL make it not done..." Narrowed by FR-003 (a tile asked for is no evidence)
    and FR-010 (another scale's record).
  - 062 FR-017: "`line_up` SHALL be done ... either kept." Narrowed by FR-015 (another
    field's aim point).
  - 062 FR-021 and FR-023 (the kept results and the named resets): extended by FR-008
    (*I changed the optics*). 062 decision 2 (what re-opens a kept aim point) gains FR-016.
  - 032 FR-027: "...dropped when the camera differs, when an aim reading made in a finder
    frame of another size is taken, or when the session's aim point is not the measured
    one." Extended by FR-014 (another scale of the finder camera).
  - 066's Focus block (US9): the star's window picture and its bars become the close-up and
    the history line (FR-019, FR-020).
- **Where this spec meets 073 and 074.** Both write some of the same files in other parts:
  073 `crates/finder/src/session.rs` (Track's endings), the README, `crates/finder/web/src/api.ts`
  and `crates/finder/tests/console/main.rs`; 074 `session.rs`, `crates/finder/src/mcp/tools.rs`
  (`set_session`), the README, GLOSSARY.md and `api.ts`. Nothing here builds on 073. 074's
  US1 changes how a measured aim point is applied: within 5′ at once, farther held while
  Track is on, a Track on that starts Track applies a held one, and every change of the aim
  point sets `aim_changed_at` (074 FR-001, FR-002). US3 keeps the finder camera's field at
  exactly those changes, and its field rule reads the aim point in force, so a held aim
  point at a new field keeps `line_up` open until it applies (US3-S3). 074 FR-005 keeps
  032's window; FR-014 extends that window's own drop rule, which 074 does not touch. Once
  074 lands the seat re-anchors US3's cites (and every shared file's `merge_order`) on it.

## Owner decisions

Five decisions, each with the seat's recommendation first. They are open: the flip ask
confirms them, and the trio is written to the recommendations.

1. **D1: what counts as "the optics changed", automatically** (US2, US3; FR-010, FR-015).
   (a) **A measured number more than 5% from the one the kept result was made with: the
   imaging camera's measured scale against the focus record's (033 FR-013's own rule), and
   the finder camera's solved field against the aim point's; a 1.0× corrector is said by
   the observer (D2).** (b) A tighter 2%. (c) A looser 10%. **Recommendation: (a).** The
   three nights' scatter is at most 0.6% and the reducer moved the field 61%
   (Clarifications); one tolerance for both cameras, the one the record already uses.
2. **D2: the "I changed the optics" choice** (US2; FR-008, FR-009, FR-022). (a) **A named
   reset beside *Forget aim point*, on Start's More list and as MCP `reset_setup`
   `{"what":"optics"}`, named "I changed the optics", with "Clears the aim point, its aim
   readings, the focus region and the focus record.": it forgets those four and re-opens
   `imaging_focus` with the reason "The optics changed" until tonight's result.** (b) As
   (a), but the earlier nights' record is kept on file and only set aside until the optics
   are said to be back (a record for each optical train; more bookkeeping). (c) One choice
   for each camera. **Recommendation: (a).** Both kept results rebuild in one night, and
   the record's 033 rule then judges against tonight's part (US2-S3).
3. **D3: the focus check's exposure** (US1; FR-005). (a) **The imaging camera's exposure in
   force when the check starts, held between 1000 ms and 10,000 ms, unless the request
   names one.** (b) The camera's exposure, unbounded. (c) A fixed 5 s. **Recommendation:
   (a).** On the field night 1 s at gain 0 found 4 stars on the whole sensor and 5 s found 7
   to 9 in one tile; the exposure ladder's per-sub focus readings were 4.6″ to 4.9″ at 5 s to
   10 s early on, then 6.5″ to 9.0″ at 15 s to 30 s with trails seen at 20 s and beyond, and
   6.0″ to 6.5″ at its closing 5 s step: past 10 s tracking, not focus, widens the stars. The focus aid and the Focus
   button keep their own Focus frame time.
4. **D4: the focus view** (US4; FR-019, FR-020). (a) **The focus star's part of the one
   Focus block (Tools, the Image page's Focus row and the run's focus pause all show it): a
   240-pixel square close-up of 96 sensor pixels centred on the star, drawn with crisp
   pixels, in place of the whole window picture; a line of the star's sizes with its
   smallest and largest named, in place of the bars. The size, the best so far and the
   lines stay.** (b) (a), plus a full-screen focus view opened from the Focus row (the
   close-up filling the phone, the size over it). **Recommendation: (a)**: small page work
   in one component, the layout of 070's Image page unchanged; (b) can follow if the
   field shows the need.
5. **D5: a tile asked for** (US1; FR-001 to FR-004). (a) **Read for that run only: never
   kept as the focus region and never setup evidence; its settled readings are still
   judged and noted in the focus record as any aid's; a region kept as `fixed` by an
   earlier console is read as none, so the next start searches.** (b) Kept as today, but a
   focus check always reads a found region, searching when the kept one is fixed (every
   check test that keeps a fixed region by hand would then search first). **Recommendation:
   (a)**: it reverses 033's owner decision 4 for the one use the field night shows, a
   deliberate one-off reading; test impact in § Owner approvals 1 to 6.

The Sol-only list (plan.md § Builders) is the owner's call too.

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. Eleven
approvals edit twelve existing tests or test helpers in eight files, each keeping its
check's meaning or changing it only as a decision says. No golden, recorded fixture, `scripts/ci/`, `.github/`,
`deny.toml`, `ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or `Cargo.lock` changes, no crate or
npm package is added, no proto changes, and no MCP tool changes its arguments; one MCP
description changes (`reset_setup`, FR-009). Line cites are at 3e6745bc.

1. **A tile is read once** (US1, D5): `crates/finder/tests/console/imaging_focus_aid.rs:694-768`
   (`a_tile_fixed_by_hand_and_found_again`). From: a tile (1, 1) run keeps `fixed`, a start
   with nothing reads (1, 1), then `find` keeps (0, 0) `found`. To: renamed
   `a_tile_is_read_once_and_find_keeps_the_region`; `find` first (nine measures of one
   whole-sensor frame, then reads of tile (0, 0), kept `found` (0, 0)); then the tile (1, 1)
   run, every call of it on tile (1, 1)'s rectangle and none of the whole sensor, with
   `focus.region` still (0, 0) `found` after it; then a start with nothing, every call on
   tile (0, 0). Kept: "a tile needs no whole-sensor frame", "a start with nothing reads the
   kept region", "`find` keeps the first of tied tiles".
2. **The field read keeps a found region** (US1, D5): `crates/finder/tests/console/imaging_focus_star_run.rs:675-707`
   (`field_read_keeps_the_hand_fixed_tile_and_judges_against_the_old_record`). From: a tile
   (1, 1) run records H(6) and fixes (1, 1); the field read reads it without a search. To:
   renamed `field_read_keeps_the_found_region_and_judges_against_the_old_record`; the first
   run is `{"find": true}` (records H(6) and keeps a found region); every later assertion
   kept (`done`, `field` true, `good`, the region equal to before, the record H(3) within
   2%) but `source` reads `found`.
3. **A sparse check keeps a kept region** (US1, D5): `crates/finder/tests/console/imaging_focus_star_run.rs:751-780`
   (`sparse_check_reads_the_whole_sensor_and_keeps_the_fixed_region`). From: a tile (1, 1)
   run with the sparse solver fixes (1, 1). To: renamed
   `sparse_check_reads_the_whole_sensor_and_keeps_the_kept_region`; `focus.json` is written
   by hand before the rig starts with a `found` region (col 1, row 1, x 412, y 274, 412 ×
   274, as `crates/finder/tests/console/imaging_focus_check.rs:224-226` writes one) and no
   record, and the tile run is dropped; every assertion on the check kept, the region's
   `source` read as `found`, `focus.json` byte for byte as before the check.
4. **The stack's kept region comes from a search** (US1, D5): `crates/finder/tests/console/stack_unmeasured.rs:30-54`
   (`keep_focus_region`). From: a tile (1, 1) run. To: a `{"find": true}` run whose fifth
   measure (tile (1, 1) in the search's row order) is scripted 1.0 px through the solver's
   `measure_script`, the rest answering 2.0, so the search keeps tile (1, 1): the same
   rectangle (x 20, y 16, 20 × 16) and the same `measure_log` length as the helper's answer.
5. **A check's hand-written region is a found one** (US1, D5): `crates/finder/tests/console/imaging_focus_check.rs:226`.
   From: `"source":"fixed"`. To: `"source":"found"`. Every check reads tile (1, 1) as before.
6. **The MCP rig's hand-written region is a found one** (US1, D5): `crates/finder/tests/mcp/imaging_focus.rs:157`.
   From: `"source":"fixed"`. To: `"source":"found"`.
7. **The resets name the optics** (US2, D2): `crates/finder/tests/console/setup_kind.rs:79-86`.
   From: four resets. To: five, `{"what": "optics", "name": "I changed the optics",
   "clears": "Clears the aim point, its aim readings, the focus region and the focus
   record."}` third, after `aim_point`.
8. **The star's history is a line** (US4, D4): `crates/finder/web/src/components/FocusBlock.test.tsx:348-385`
   (`US8-S3`). From: twelve `rect` bars. To: one `polyline` of twelve points, `stroke`
   `currentColor`, `fill` `none`, and the line `Smallest 7.85 px · largest 8.30 px`; every
   other assertion kept.
9. **Sixty sizes with a gap** (US4, D4): `crates/finder/web/src/components/FocusBlock.test.tsx:387-410`.
   From: `viewBox` `0 0 240 40`, 59 `rect`s, the last at x 232. To: `viewBox` `0 0 240 40`
   kept, one `polyline` of 59 points whose last point's x is 234; the no-`style` and
   `currentColor` loop kept.
10. **The star's picture is the close-up** (US4, D4): `crates/finder/web/src/components/FocusBlock.test.tsx:453-463`
    and `crates/finder/web/src/components/FocusBlock.test.tsx:476-482`. From: the img
    `The focus star's window, imaging frame 12` with `src` `/api/imaging/frames/12/preview.jpg`;
    no img named `/^The focus star's window/` during the field read. To: the img `The focus
    star close up, imaging frame 12`, an `svg` with class `photo` whose `image` has `href`
    `/api/imaging/frames/12/preview.jpg`; no img named `/^The focus star close up/` during
    the field read; the frame-13 check kept.
11. **The browser waits for the close-up** (US4, D4): `crates/finder/web/e2e/imaging-focus-star.spec.ts:41-49`.
    From: the img `/^The focus star's window, imaging frame \d+$/` and a poll on its
    `naturalWidth`. To: the img `/^The focus star close up, imaging frame \d+$/` and a poll,
    at most 15 s, until the page's resource timing lists a loaded
    `/api/imaging/frames/<n>/preview.jpg`; the day and night screenshots and their counts
    kept.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The Rust scenarios run in `cargo nextest run`, the page's in its
  Vitest run and `CI=1 npm run e2e`. No scenario needs hardware or a network; the tests
  run in paused time.
- **The focus rig** (US1): built in the test file as `crates/finder/tests/console/imaging_focus_aid.rs:125-216`
  builds it: the simulated imaging camera (1236 × 822, binning 1) over a `SimNode`, a
  console with imaging, `with_focal_length_mm(1800.0)` and a scripted solver whose
  `measure` notes each call's frame region of interest and region and answers 3.0 px over 12
  stars. Tile (c, r) is the rectangle x 412c, y 274r, 412 × 274. Reads are of
  `GET /api/imaging`; starts and stops are `POST` and `DELETE /api/imaging/focus`.
- **The setup rig** (US1-S3, US2-S4): `crate::setup_kind::{seed, sim_console}`
  (`crates/finder/tests/console/setup_kind.rs:16-48`), the imaging kind put with
  `PUT /api/setup/kind`, synced (a `live` pointing and a sync), Track on read until
  `tracking`; the simulator's focus error is set with `POST /api/sim/focus`.
- **The kept-record rig** (US1-S4, US2-S5): the setup rig over a folder whose `session.json`
  holds the imaging kind set three days before the start and whose `imaging/focus.json`
  holds the earlier record `{"earlier":{"px":3.0,"at":<three days before>}}`, written by hand
  as `crates/finder/tests/console/setup_kept.rs:402-414` writes it.
- **The kept rig** (US2-S1 to S3, US3): two consoles over one folder, each built as
  `crates/finder/tests/console/setup_kept.rs:119-136` builds one (`console_at`): an earlier
  night's console three days before the start, with the imaging kind, synced, whose three
  imaging solves measure the aim point at the simulator's own eyepiece pixel (700, 420), as
  `crates/finder/tests/console/setup_kept.rs:263-275` does; then `imaging/focus.json`
  written by hand with the simulated imaging camera, a `found` region (col 1, row 1, x 412,
  y 274, 412 × 274) and the earlier record of 3.0 px; then tonight's console at the start,
  synced, its imaging camera `ready`. The simulator's finder camera field is 12° unless a
  scenario sets it with `Simulator::set_optics`. **An imaging solve** is
  `POST /api/imaging/frame`, then `POST /api/imaging/solve`, read until solved, as
  `crates/finder/tests/console/setup_kept.rs:229-243` does.
- **The run rig** (US1-S7): `crates/finder/tests/console/imaging_focus_star_run.rs:113-132`
  (041's own-parts run rig) built in the test, tonight's record made by
  `POST /api/imaging/focus {}` as `crates/finder/tests/console/imaging_focus_star_run.rs:806-826`
  makes it.
- **The page** (US4): `FocusBlock` and `StartPage` rendered with Vitest and Testing Library
  from views written in the test, the focus star as `FocusBlock.test.tsx`'s `star()` makes it
  (window x 576, y 256, 256 × 256; the star at x 704, y 384; frame 12).
- **Oracles.** The scripted solver's own answers and the regions it was asked for, the
  simulator's set focus error, field and eyepiece pixel, the hand-written files, the spec's
  literal words and bounds (5%, 1000 ms, 10,000 ms, 96 sensor pixels, 240 pixels), and
  values read back from another route of the same console. No expected value is computed by
  the code under test.

### User Story 1 - A tile is read once, and a check uses the camera's exposure (Priority: P1)

As the observer, I can read one tile of the sensor for a one-off comparison without it
becoming the run's focus region or ticking or re-opening setup, and the focus check reads
at the exposure I set the camera to.

**Why this priority**: N19 refused a run on a corner reading, and N11's check found too few
stars at 1 s. **Independent Test**: `crates/finder/tests/console/focus_tile_once.rs`, new.

**Acceptance Scenarios**:

1. **Given** the focus rig with a region found by `{"find":true}` (col 0, row 0, `source`
   `found`) and that aid stopped, **When** the test posts `{"tile":{"col":2,"row":2}}`,
   reads until `focus.aid.readings` is at least 1 and stops it, **Then** every `measure` call
   of that run asked for the region of interest x 824, y 548, 412 × 274 and none for the
   whole sensor, `focus.aid.tile` read `{"col":2,"row":2}` while it ran, and after the stop
   `focus.region` reads col 0, row 0, `source` `found` and `focus.json`'s `region` equals its
   value before the tile run.
2. **Given** the focus rig after scenario 1's tile run, **When** the test posts
   `{"check":true}` and reads until `focus.aid.state` is `ended`, **Then** every `measure`
   call of the check asked for the region of interest x 0, y 0, 412 × 274,
   `focus.aid.ended_reason` is `done` and `focus.aid` has no `tile` key.
3. **Given** the setup rig with `imaging_focus` done from a `{"find":true}` aid judged
   `good` and stopped, as `crates/finder/tests/console/setup_evidence.rs:71-90` does,
   **When** the simulator's focus error is set to 3 and `{"tile":{"col":2,"row":2}}` runs
   until `focus.aid.verdict` is `clearly_out` and is stopped, **Then** `GET /api/setup`'s
   `imaging_focus` reads `done` with a null `reason`, and `session.json`'s `setup.redos` has
   no `imaging_focus` key.
4. **Given** the kept-record rig, synced, with Track on read until `tracking` and
   `imaging_focus` redone with `POST /api/setup/steps/imaging_focus` `{"action":"redo"}`,
   **When** `{"tile":{"col":1,"row":1}}` runs until `focus.aid.verdict` is `good` and is
   stopped, **Then** `imaging_focus` reads `not_done` and `session.json`'s `setup.times` has
   no `imaging_focus` key.
5. **Given** `imaging/focus.json` written by hand before the focus rig starts, with the
   simulated imaging camera, a region with `source` `fixed` (col 2, row 2, x 824, y 548, 412 ×
   274) and no record, **When** the imaging camera is `ready` and the test posts
   `{"check":true}` and reads until it ends, **Then** `focus.region` was absent at `ready`,
   the check's first nine `measure` calls were of one frame whose region of interest is the
   whole sensor (x 0, y 0, 1236 × 822), and after it `focus.region` reads col 0, row 0,
   `source` `found`.
6. **Given** the focus rig with no region kept, **When** the test sets the imaging camera's
   exposure with `PUT /api/imaging/settings` to 5000, 30000 and 200 ms in turn, running
   `{"check":true}` to its end after each, then at 5000 ms runs `{"check":true,"exposure_ms":2000}`
   to its end and `{}` until one reading and stops it, **Then** `focus.aid.exposure_ms` reads
   5000, 10000, 1000, 2000 and 1000 in that order, and `settings.exposure_ms` reads 5000,
   30000, 200, 5000 and 5000 after each ends.
7. **Given** the run rig with tonight's record and the imaging camera's exposure set to
   5000 ms with `PUT /api/imaging/settings`, **When** the test posts `POST /api/imaging/run`
   `{}` and reads until `run.state` is `stacking`, **Then** `focus.aid.check` is true,
   `focus.aid.exposure_ms` is 5000 and `run.focus.verdict` is `good`.
8. **Given** the repository, **When** a test reads `crates/finder/README.md` and
   `GLOSSARY.md`, **Then** the README's `## Focus` section contains "`tile` (`{col, row}`,
   each 0 to 2) reads that tile for this run only and never becomes the focus region" and "A
   focus check without `exposure_ms` takes its frames at the imaging camera's exposure, held
   between 1 s and 10 s" and contains neither "fixes one" nor "A region fixed", the
   glossary's **Focus region** entry reads "The part of the imaging camera's frame where
   focus readings are taken: the tile of a full frame with the smallest reading. A tile
   asked for is read for that run only.", and its **Field read** entry does not contain "as
   it stands".

---

### User Story 2 - "I changed the optics" forgets what no longer fits, and another scale's record says so (Priority: P1)

As the observer, I can tell the console the optics changed, and it forgets the aim point
and the focus record so that tonight's results rebuild them; when the imaging camera's
measured scale no longer matches the focus record, setup says so.

**Why this priority**: N2 and N11: both kept results read done, and the check judged against
another night's optics. **Independent Test**: `crates/finder/tests/console/setup_optics.rs`,
new.

**Acceptance Scenarios**:

1. **Given** the kept rig, where tonight's `GET /api/setup` reads `line_up` `done` with
   `kept.what` `aim_point` and `imaging_focus` `done` with `kept.what` `focus_record`,
   **When** the test posts `POST /api/setup/reset` `{"what":"optics"}`, **Then** the
   answer's `setup.resets[2]` is `{"what":"optics","name":"I changed the optics","clears":"Clears the aim point, its aim readings, the focus region and the focus record."}`;
   `GET /api/session` has no `aim`; `imaging/relation.json` has no `readings` and no
   `set_aside` key; `imaging/focus.json`'s keys are exactly `format` and `camera`;
   `GET /api/imaging`'s `focus` has no `record` and no `region`; `line_up` reads
   `not_done` with `reason` "Moves bring the finder camera's centre, not the eyepiece's or
   the sensor's, onto the target." and no `kept`; `imaging_focus` reads `not_done` with
   `reason` "The optics changed" and no `kept`; and `session.json`'s
   `setup.redos.imaging_focus.reason` is "The optics changed" with `at` between the session
   times read just before and just after the reset.
2. **Given** the kept rig with `darks_flats` skipped (`{"action":"skip"}`), **When** the
   test posts `POST /api/setup/reset` `{"what":"optics"}`, **Then** `GET /api/session`'s
   `site`, `target`, `session_kind` and `camera_settings`, `GET /api/imaging`'s
   `relation.scale`, and `session.json`'s `setup.kind`, `setup.kind_set_at` and
   `setup.skips` equal their values read just before the reset.
3. **Given** the kept rig after scenario 1's reset with Track on read until `tracking`,
   **When** the test posts `{"action":"keep"}` on `imaging_focus`, then `{"find":true}` read
   until `focus.aid.verdict` is `good` and stopped, then `{"check":true}` read until it
   ends, **Then** the keep answers 409 with `nothing is kept for imaging_focus`,
   `imaging_focus` reads `done` with a null `reason` after the aid, and the check ends `done`
   with `verdict` `good`, `reference.of` `tonight`, and `focus.record` holding a `tonight`
   part and no `earlier` part.
4. **Given** the setup rig, **When** an MCP client calls `reset_setup` `{"what":"optics"}`
   and then `tools/list`, **Then** the call's `structuredContent.setup` holds `imaging_focus`
   `not_done` with `reason` "The optics changed", and `reset_setup`'s description contains
   "what optics, I changed the optics, clears the aim point, its aim readings, the focus
   region and the focus record".
5. **Given** the kept-record rig whose earlier record also carries `"arcsec_per_px":1.10`,
   synced, where `imaging_focus` reads `done` with `kept.what` `focus_record`, **When** the
   test takes one imaging solve and reads `GET /api/setup`, **Then** `imaging_focus` reads
   `not_done` with `reason` "The imaging scale changed from 1.10″ to S″ a pixel since the
   focus record was made", S being `GET /api/imaging`'s `relation.scale.arcsec_per_px` with
   two decimals, and `session.json`'s `setup.redos` has no `imaging_focus` key.
6. **Given** the repository, **When** a test reads `crates/finder/README.md`, **Then** its
   `## Setup checklist` section contains "`POST /api/setup/reset` also takes `optics` (*I
   changed the optics*: the aim point and its aim readings, the focus region and the focus
   record, with the imaging focus step open until tonight's result)." and its MCP list's
   `reset_setup` line contains "`optics` forgets the aim point, its aim readings, the focus
   region and the focus record".

---

### User Story 3 - An aim point set in another field of the finder camera re-opens the line-up (Priority: P1)

As the observer, when the finder camera's field is not the one the aim point was set in,
setup asks me to line up again, and the first aim reading in the new field replaces the old
ones.

**Why this priority**: N2's kept aim point belonged to the bare finder scope. **Independent
Test**: `crates/finder/tests/console/setup_finder_field.rs`, new.

**Acceptance Scenarios**:

1. **Given** the kept rig whose tonight's simulator's finder camera field is set to 15° and
   its eyepiece pixel to (750, 420) (`Simulator::set_optics`) right after that console is
   built, **When** tonight's console is synced and the test reads `GET /api/setup`, **Then**
   `line_up` reads `not_done` with `reason` "The finder camera's field changed from 12.0° to
   15.0° since the aim point was set", `GET /api/session`'s `aim` equals the earlier
   console's last read of it, and `session.json`'s `setup.redos` has no `line_up` key; and
   with `setup.aim_fov_deg` removed from `session.json` before tonight's console starts,
   the reason is the same, its 12.0 being the median over `imaging/relation.json`'s readings of
   `finder_width` times `finder_arcsec_per_px` over 3600, with one decimal.
2. **Given** scenario 1's tonight console with Track off, **When** the test takes one
   imaging solve, **Then** `relation.last.outcome` is `measured`, `imaging/relation.json`
   holds exactly one reading, with that solve's frame id, and no `set_aside` key, the
   session's `aim` is within 1 pixel of (750, 420), `session.json`'s `setup.aim_fov_deg` is
   15.0, `line_up` reads `done` with a null `reason`, and `setup.redos` has no `line_up` key;
   and with tonight's eyepiece pixel left at (700, 420) instead, the same holds with the
   `aim` within 1 pixel of (700, 420).
3. **Given** scenario 1's tonight console with Track on read until `tracking`, **When** the
   test takes one imaging solve, reads `GET /api/setup`, then turns Track off and reads until
   a `live` pointing newer than the solve, **Then** while Track was on `relation.held` was
   true, the session's `aim` was unchanged, `line_up` read `not_done` with the reason "The
   finder camera's field changed from 12.0° to 15.0° since the aim point was set" and
   `setup.redos` had no `line_up` key; after Track is off the session's `aim` is within 1
   pixel of (750, 420) and `line_up` reads `done`.
4. **Given** the kept rig whose tonight's finder camera field is set to 12.4°, **When**
   tonight's console is synced and the test reads `GET /api/setup`, **Then** `line_up` reads
   `done` with `kept.what` `aim_point` and a null `reason`.
5. **Given** one console of the kept rig at the start with the visual kind, synced, and an
   aim point tapped at a detected star (as `crates/finder/tests/console/setup_kept.rs:138-155`'s
   `tap` does), **When** the simulator's finder camera field is set to 15°, the test reads
   until a `live` pointing after that, then taps again, **Then** `session.json`'s
   `setup.aim_fov_deg` read 12.0 after the first tap, `line_up` read `not_done` with the reason
   "The finder camera's field changed from 12.0° to 15.0° since the aim point was set"
   before the second tap, and after it `setup.aim_fov_deg` reads 15.0 and `line_up` reads
   `done`.
6. **Given** the repository, **When** a test reads `crates/finder/README.md`, **Then** its
   `### The measured aim point` section contains "An aim reading made at a finder camera
   scale more than 5% from the newest one held drops everything held and hands its aim
   point to the session whatever its distance" and its `## Setup checklist` section contains "`line_up` is not done
   while the finder camera's field differs by more than 5% from the field the aim point was
   set in".

---

### User Story 4 - A focus view to focus by (Priority: P2)

As the observer at the focuser, I see the focus star itself, centred and crisp, with its
size, its best so far and a labelled history, wherever Focus runs.

**Why this priority**: N3 and the owner's repeat wish. **Independent Test**:
`crates/finder/web/src/components/FocusCloseUp.test.tsx`, new, and
`crates/finder/web/e2e/imaging-focus-star.spec.ts` (owner approval 11).

**Acceptance Scenarios**:

1. **Given** `FocusBlock` with a Fine focus star in window x 576, y 256, 256 × 256, at x 704,
   y 384, frame 12, **When** it renders, **Then** the img named "The focus star close up,
   imaging frame 12" is an `svg` 240 wide and 240 high with `viewBox` `656 336 96 96`, its
   class holds `photo` and `[image-rendering:pixelated]`, its one `image` has `href`
   `/api/imaging/frames/12/preview.jpg`, x 576, y 256, width 256, height 256 and
   `preserveAspectRatio` `none`, no img is named "The focus star's window, imaging frame 12",
   and no element of the Focus region has a `style` attribute.
2. **Given** `FocusBlock` with a Fine focus star whose history is 8.3, 8.2, null, 8.0 and
   7.9, **When** it renders, **Then** the img named "Sizes of the focus star over the last 5
   frames" holds no `rect` and two `polyline`s, with `points` `2,4.0 6,4.4` and `14,5.3 18,5.7`,
   each with `stroke` `currentColor` and `fill` `none`, and the text `Smallest 7.90 px ·
   largest 8.30 px` is shown.
3. **Given** `StartPage` at `/start` with a setup whose `resets` list
   `{"what":"optics","name":"I changed the optics","clears":"Clears the aim point, its aim readings, the focus region and the focus record."}`,
   **When** the test opens More and presses "I changed the optics", **Then** the requests
   are `POST /api/setup/reset` with the body `{"what":"optics"}` and then `GET /api/setup`,
   and the status reads "Done: I changed the optics.".
4. **Given** the simulated console in Playwright at 412 × 915 pixels, **When** the Image
   page's Focus row runs Focus until the focus star's size shows and the close-up's picture
   has loaded, **Then** the img named "The focus star close up, imaging frame N" is visible,
   the page has no horizontal scroll, the day screenshot has more than 10,000 pixels off
   night red, and after Night mode is switched on the night screenshot has none.
5. **Given** the repository, **When** a test reads `DESIGN.md` and
   `.impeccable/design.json`, **Then** the design's Focus block paragraph contains "a
   close-up of the focus star, 96 sensor pixels drawn 240 pixels across with crisp pixels"
   and "a history line with its smallest and largest sizes" and does not contain "ink
   bars", and the design file's `Focus block` description contains "close-up" and "history
   line".

---

### Edge Cases

- **No live pointing yet tonight**: the finder camera's field is unknown, so `line_up` is
  judged as before (FR-015 needs both fields).
- **An aim point with no field of its own** (set before this spec) and no aim readings, such
  as a tapped one: not judged by field; "I changed the optics" covers it.
- **An aim point from before this spec, with Track holding its replacement**: once the
  first reading at the new field drops the old ones, the readings' field is the new one, so
  FR-015 and FR-016 judge the held aim point as if at the new field until Track is off;
  aim points set after this spec carry their own field and are judged exactly.
- **A focus record with no scale** (made before any imaging solve): never another scale's
  (033 FR-013); the choice covers it.
- **A scale change mid-night after tonight's `good` verdict**: `imaging_focus` reads
  not done with FR-010's reason while the record is another scale's; the first note at the
  new scale replaces the record (033 FR-013), and the step is judged again from then.
- **The choice while an aid or a run runs**: allowed, as *Forget aim point* is; a running aid
  starts a new record at its next settled reading.
- **The choice with no imaging camera**: forgets the aim point and its readings; the focus
  parts are absent.
- **A check whose camera range is narrower than 1 s to 10 s**: the exposure is held inside
  the camera's own range too.
- **The close-up while the window moves**: the close-up is centred on the star's measured
  place in the last measured frame; a window that moved since shows one frame off centre.
- **A tile run's record**: its settled readings are noted as any aid's, so a deliberate
  centre tile can still make tonight's record; a corner rarely does, being larger.

## Requirements *(mandatory)*

### Functional Requirements

**A tile is read once; a check uses the camera's exposure** (US1):

- **FR-001**: A focus aid started with `tile` SHALL read that tile for that run only and SHALL
  NOT keep it as the focus region: the region kept before it and `focus.json`'s `region` SHALL
  stay as they were. Its settled readings SHALL be judged and noted in the focus record as
  any aid's. **Refs**: replaces 033 FR-009 and 033 FR-021's "the tile given, kept as
  `fixed`"; D5.
- **FR-002**: The aid's part of the imaging view SHALL carry `tile` (`{col, row}`) for a run
  started with `tile`, while it runs and after it ends, and no `tile` key otherwise.
- **FR-003**: The setup checklist SHALL take no evidence from an aid run that carries `tile`:
  its verdict SHALL neither tick nor re-open `imaging_focus`. **Refs**: narrows 062 FR-016.
- **FR-004**: A region kept as `fixed` in `focus.json` SHALL be read as no region, so the next
  aid, check or field read searches as with none kept (033 FR-022); the field read SHALL
  search whenever it starts. **Refs**: changes 066 FR-017; D5.
- **FR-005**: A focus check with no `exposure_ms` SHALL take its frames at the imaging
  camera's exposure in force when it starts (the imaging view's `settings.exposure_ms`),
  held between 1000 ms and 10,000 ms and inside the camera's own range; with `exposure_ms`
  given, at that. The imaging run's focus check is such a check. A focus aid or a focus
  star without `exposure_ms` SHALL keep 1000 ms. **Refs**: changes 033 FR-021's "the focus
  exposure (1000 ms unless given)" for checks; D3.
- **FR-006**: The README's `## Focus` section SHALL say FR-001 and FR-005 in the words of
  US1-S8 and drop its two sentences on a region fixed by hand; GLOSSARY.md's **Focus region**
  SHALL read "The part of the imaging camera's frame where focus readings are taken: the tile
  of a full frame with the smallest reading. A tile asked for is read for that run only." and
  **Field read** SHALL drop "read a region fixed by hand as it stands, otherwise".
- **FR-007**: Nothing else in the focus aid, the focus star, the field read's judging and
  noting, the check's ending rules (033 FR-026, 066 FR-019), the focus pause (054) or the
  stack's focus gate (068) SHALL change.

**"I changed the optics"; another scale's record** (US2):

- **FR-008**: `POST /api/setup/reset` SHALL take `{"what":"optics"}`, *I changed the optics*:
  it SHALL forget the aim point, its aim readings and Track's pending centring mark as
  *Forget aim point* does (062 FR-023), forget the imaging camera's focus region and focus
  record (both parts, `focus.json` keeping only its `format` and `camera`), and record a
  redo of `imaging_focus` at that time with the reason "The optics changed", which only
  tonight's evidence after it meets (062 FR-021, FR-022). It SHALL change nothing else: the
  site, the target, the kind, the skips, the model, the camera settings and the relation's
  kept scale stay. `resets` SHALL list it third, after `aim_point`, as `{"what":"optics",
  "name":"I changed the optics","clears":"Clears the aim point, its aim readings, the focus
  region and the focus record."}`. **Refs**: extends 062 FR-021, FR-023; D2.
- **FR-009**: MCP `reset_setup` SHALL take `optics` and its description SHALL say so in the
  words of US2-S4; its arguments do not change.
- **FR-010**: While the focus record is another scale's (033 FR-013), `imaging_focus` SHALL be
  not done with the reason "The imaging scale changed from <a>″ to <b>″ a pixel since the
  focus record was made", <a> the record's scale and <b> the one in force, two decimals,
  judged after a re-open's reason and before the put-back's (062 FR-016); it records
  nothing. **Refs**: narrows 062 FR-016; D1.
- **FR-011**: The README SHALL say FR-008 in the words of US2-S6, keeping its existing
  sentence on `POST /api/setup/reset`.
- **FR-012**: After the reset the focus record SHALL follow 033's rules unchanged: tonight's
  first settled reading starts it, and later readings SHALL be judged against tonight's part
  (033 FR-011, FR-012).

**Another field of the finder camera re-opens the line-up** (US3):

- **FR-013**: While a kind is set, the setup record (062 FR-024) SHALL keep the finder
  camera's field the aim point was set in, `aim_fov_deg` in `session.json`'s `setup`: the
  latest live solve's field (`field.fov_deg`, or the applying live solve's own) at every
  change of the aim point (a tap, a measured aim point applied at once or later, a
  centring's re-take, a refinement), and none when the aim point is forgotten. With no kind
  set nothing new is written (062 FR-024). **Refs**: extends 062 FR-024.
- **FR-014**: The relation SHALL drop its held and set-aside aim readings before it takes one
  made at a scale of the finder camera more than 5% from the newest one's, and SHALL hand that reading's
  aim point to the session whatever its distance from the one in force (no 10″ step), for
  the session to apply as any measured aim point (032 FR-036, 074 FR-001). **Refs**: extends
  032 FR-027 and FR-026.
- **FR-015**: `line_up` SHALL be not done, with the reason "The finder camera's field changed
  from <a>° to <b>° since the aim point was set" (one decimal), while the latest live
  solve's field <b> differs by more than 5% from the aim point's field <a>: its
  `setup.aim_fov_deg`, or for an aim point without one the median over the relation's aim
  readings of `finder_width × finder_arcsec_per_px / 3600`; with neither, or with no live
  solve yet, it is not judged by field. This is judged last and records nothing.
  **Refs**: narrows 062 FR-017; D1.
- **FR-016**: 062 decision 2's re-open of a kept measured aim point SHALL skip an aim reading
  whose field (as FR-015 reckons it) differs by more than 5% from the aim point's field.
- **FR-017**: The README SHALL say FR-014 and FR-015 in the words of US3-S6.
- **FR-018**: Nothing else in the aim point SHALL change: 032's window, outliers and 10″
  step, 074's application of a measured aim point (FR-001, FR-002 there), a tap, *Forget aim
  point* and the centring.

**The focus view** (US4):

- **FR-019**: The focus star's part of the Focus block SHALL show, in place of the whole
  window picture, a close-up: an `svg` 240 pixels square named "The focus star close up,
  imaging frame N", class `photo` and crisp pixels (`[image-rendering:pixelated]`), whose
  `viewBox` is the 96-sensor-pixel square centred on the star's measured place and whose one
  `image` is that frame's `preview.jpg` placed at the star window's sensor rectangle with
  `preserveAspectRatio` `none`. It SHALL use no `style` attribute.
- **FR-020**: The focus star's history SHALL be drawn as a line, not bars: in the same 4-unit
  slots and 40-unit height, one `polyline` (`stroke` `currentColor`, `fill` `none`) for each
  run of measured frames, point i at x = 4i + 2 and y = 40 − 36 · size / largest shown (y
  with one decimal, x as a whole number), with the line `Smallest S px · largest L px` (two decimals) below it.
- **FR-021**: Start's More SHALL send a reset whose `what` is `optics` to
  `POST /api/setup/reset`, as it sends `setup` and `aim_point`.
- **FR-022**: DESIGN.md's Focus block paragraph and `.impeccable/design.json`'s `Focus block`
  description SHALL describe the close-up and the history line in the words of US4-S5.
- **FR-023**: Nothing else on the page SHALL change: Rough's two pictures, the region aid's
  bars, the Focus frame time, the buttons, the lines and the Image page's layout (070). Every
  picture stays `.photo` and every mark `currentColor`, so night stays red-only.

### Key Entities

- **Focus region**: only ever found (FR-001, FR-004).
- **A tile asked for**: a one-off reading of one ninth of the sensor, never kept and never
  setup evidence; shown as `focus.aid.tile`.
- **The aim point's field**: `aim_fov_deg` in `session.json`'s `setup`, the finder camera's
  solved field when the aim point last changed.
- ***I changed the optics***: the reset that forgets the kept results that belong to the
  optics.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the next field night with new optics, `set_session_kind imaging` shows
  `line_up` not done with the field reason (a reducer on the finder scope), or both steps not done after
  *I changed the optics*, before any run.
- **SC-002**: A focus check after tonight's record judges against `tonight`, at the
  camera's exposure, and a run starts without the `clearly_out` refusal of N19.
- **SC-003**: A corner tile reading leaves `focus.region` and `imaging_focus` as they were.
- **SC-004**: The owner focuses with the Focus button's close-up and calls it usable.

## Assumptions

- The simulated imaging camera's exposure in force at start is 1000 ms, so the existing
  check tests that never set one run as today (plan.md § What was read).
- The simulator's finder camera solves at 12° to 15° with the test database (10° to 30°).
- 074 lands before this spec builds; if it does not, US3's cites stay true at 3e6745bc and
  only the held aim point's timing (US3-S3) follows 032 FR-036 instead.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007]
  concurrent_with: [US2, US3]
  persona: ergo-implementer
US2:
  depends_on: []
  consumes: {}
  implements: [FR-008, FR-009, FR-010, FR-011, FR-012]
  concurrent_with: [US1, US3]
US3:
  depends_on: []
  consumes: {}
  implements: [FR-013, FR-014, FR-015, FR-016, FR-017, FR-018]
  concurrent_with: [US1, US2]
US4:
  depends_on: []
  consumes: {}
  implements: [FR-019, FR-020, FR-021, FR-022, FR-023]
  persona: ergo-implementer
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`, and no story uses
another's code, so there is no edge. Four stories, width 4, longest chain 1, fan-out 0.
US1, US2 and US3 write some of the same files, each in its own part, and declare
`concurrent_with` both ways; plan.md § Refinement Record gives each later story's write
`disposition: concurrent`:

- `crates/finder/src/setup.rs`: US1 the aid's evidence filter (lines 242-247), US2 the resets
  list, `imaging_focus`'s scale rule and `reset` (lines 402-425, 511-514, 902-911), US3 the
  record's new field (lines 76-95), the 120″ rule's skip (lines 274-300) and `line_up`'s
  field rule (lines 559-569);
- `crates/finder/src/imaging/focus.rs`: US1 `describe` (lines 521-546), US2 two methods after
  `foreign` (line 745);
- `crates/finder/src/imaging/focus/run.rs`: US1 `focus_start`, `steps` and the view, US2 one
  method beside `focus_left` (lines 1690-1697);
- `crates/finder/README.md`: US1 `## Focus`, US2 `## Setup checklist` and the MCP list, US3
  `### The measured aim point` and `## Setup checklist`'s last paragraph;
- `crates/finder/tests/console/main.rs`: one `mod` line each, in their sorted places
  (`focus_tile_once`, `setup_finder_field`, `setup_optics`), at least two lines apart.

US4 writes only page and design files. No story writes `crates/finder/web/dist` (#525).
Every story is under 85% of the 64 KiB line (plan.md § Plan traps 1), the largest US1.

Builders: US1 and US4 carry `persona: ergo-implementer` and build on Ergo; US2 and US3 build
on Sol, US2 first in this file's order. The Sol-only list (US3) is the owner's call (plan.md
§ Builders); US2 is either, placed on Sol so no wave readies more than two Ergo stories.
