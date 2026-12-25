---
state: landed
depends_on_landed: ["032-imaging-solve-and-aim-point", "033-focus-reading-and-aid", "051-tools-page-focuses-either-camera", "054-focus-pause-gives-camera-back", "062-console-keeps-a-setup-checklist", "063-console-pages-share-a-frame", "066-one-focus-button-follows-a-star", "068-stack-keeps-solved-subs-and-cores", "069-observe-shows-one-target-first", "070-image-holds-the-run-first", "072-console-tracks-here-and-serves-the-stack", "073-faults-stop-safely-and-say-so", "074-track-holds-the-imaging-camera-centre"]
---
# Landed 2026-12-11/12: US6 #585, US1 #586, US2 #587, US3 #589, US4 #590, US5 #591 (main
# a228e0c1). Owner approval 17 was added at US2's question and FR-023's reading for US5-S2
# was recorded at US5's question (Clarifications, Session 2026-12-11).
# Drafted 2026-12-08 by the plate-solver operator seat's spec agent at the owner's ask, as
# spec C of the seat's triage of the field night of 2026-12-07, which the owner agreed on
# 2026-12-08 (order A, B, C, E, D, then 064), from the field night's report (N2, N3, N11,
# N19 and the owner's repeat wish for a simple focus view). Drafted against `main` at
# 3e6745bc and re-anchored on 2026-12-11 on `main` at 88c61042: every `path:line` here was
# read at 88c61042. Nothing was built or run: there is no probe build (the owner,
# 2026-12-04); the field night's logs and the earlier nights' were read and measured
# (Clarifications). 073 (spec A) has landed in full and 074 (spec B) is attested landed
# without its US3 and US4. This spec builds on 074's way of applying a measured aim point
# (US5 writes the same aim paths of `session.rs`), so it lists 074 in `depends_on_landed`;
# it lists 073, whose US5 last wrote `tests/console/main.rs`, but builds on nothing of it.
# Folded on 2026-12-08 by the same agent with the seat's decisions on cynical review round 1
# (0 blocker, 7 major, 13 minor, 4 C, all taken): Redo on a kept step sets aside what it
# kept and "I changed the optics" is Redo on both steps (D2), a check judges against
# tonight's part (D6), a tile changes nothing kept, the focus view scales its line and zooms
# by whole preview pixels, six stories in a short chain. The owner decisions below carry the
# seat's recommendations.
# Answered by the owner on 2026-12-10; re-anchored on 074's landed code on 2026-12-11.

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
    identical blocks at night, 46 to 61 px drawn from zero). The owner asked again for a view
    like the one used on two earlier nights: a live crop of the star, its size, the best so
    far and its history.
- **The evidence at 88c61042** (what decides which record is compared, at what exposure,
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
    run's check asks with no exposure (`crates/finder/src/imaging/run/console.rs:571-575`).
  - The region: a tile asked for is kept as `fixed`
    (`crates/finder/src/imaging/focus/run.rs:796-806`, `KeptRegion::fixed` at
    `crates/finder/src/imaging/focus/run.rs:800`), every later start without `find` reads
    the kept region (`crates/finder/src/imaging/focus/run.rs:805`), the field read prefers a
    `fixed` one (`crates/finder/src/imaging/focus/run.rs:1002`), and a tile's settled
    readings are noted with `passed` (`crates/finder/src/imaging/focus/run.rs:1650-1654`).
  - Setup evidence: any aid's verdict since the kind was set ticks or re-opens
    `imaging_focus` (`crates/finder/src/setup.rs:242-268`); the step is done whenever the
    record has an earlier nights' part (`crates/finder/src/setup.rs:460-466`,
    `crates/finder/src/setup.rs:483-491`); a measured or tapped aim point from before
    tonight is kept and done (`crates/finder/src/setup.rs:531-547`). Redo only records a
    mark (`crates/finder/src/setup.rs:853-867`): the kept record stays the reference and the
    kept aim point stays in use. A kept measured aim point re-opens only at an aim reading
    more than 120″ from it (`crates/finder/src/setup.rs:274-300`); a refinement keeps the
    aim point's first time (`crates/finder/src/session.rs:994-997`). Nothing compares the
    finder camera's scale with the one the aim point was set at; the aim readings carry it
    and their frame size (`crates/finder/src/imaging/relation.rs:262-267`), and only a frame
    of another size drops them (`crates/finder/src/imaging/relation.rs:439-449`).
  - `focus.json` writes its record only while tonight has a part
    (`crates/finder/src/imaging/focus.rs:765-776`), so a region kept over a file with only an
    earlier part drops that part; and `Kept` does nothing before the camera is described
    (`crates/finder/src/imaging/focus.rs:559-563`).
- **What "the optics changed" means on the data** (measured from the three nights' logs):
  | Night | Optics | Finder camera's solved field | Imaging scale (solves) |
  |---|---|---|---|
  | 2026-11-26 and 2026-11-29 | bare finder scope, bare telescope | 1.613° to 1.619° (188 reads), 4.55″ a pixel | 0.5472 to 0.5478″ a pixel |
  | 2026-12-07 | 0.62× reducer on the finder scope; a 1.0× corrector, then the bare telescope | 2.6003° to 2.6169° (250 one-minute reads, σ 0.0025°), 7.34″ a pixel | 0.54725 to 0.54756″ a pixel (no solve with the corrector) |
  The reducer moved the finder camera's scale by 61%; one night's scatter is at most 0.64%
  (finder camera) and 0.1% (imaging camera, across all three nights). The 5% tolerance
  already used for the focus record's scale (`SCALE_TOLERANCE`) is eight times the largest
  scatter and catches any reducer, Barlow or corrector of 1.05× or more; a 1.0× corrector
  changes neither number, so only the observer can say so (D1, D2).
- **The rules this spec chooses** (D1 to D6):
  - A kept result is judged against the optics it was made with: the focus record against
    the imaging camera's measured scale (033 FR-013's 5%, now named in setup), the aim point
    against the finder camera's scale (new, the same 5%).
  - Redo on a kept step sets aside what it kept (the earlier nights' focus record and the
    focus region; the aim point and its readings) until Keep or *Start setup again* brings
    it back or tonight's result replaces it; "I changed the optics" is one press of Redo on
    both steps, with tonight's focus part and the imaging scale forgotten too.
  - A focus check judges against tonight's part whenever tonight has one.
  - A tile asked for is a one-off reading that changes nothing kept.
  - A focus check is taken at the imaging camera's own exposure, held between 1 s and 10 s.
  - The focus star's view shows the star, scaled and zoomed so a change is visible.
- **What this spec changes, quoted.**
  - 033 FR-009: "A focus region fixed by hand SHALL be one of the nine tiles, and SHALL be
    kept until the region is found again (owner decision 4)." Replaced by FR-001 and FR-004
    (D5).
  - 033 FR-012: "The reference a reading is judged against SHALL be tonight's record alone,
    while its night began at most 12 hours ago and it is marked as passed; otherwise the
    smaller of tonight's record ... and the earlier nights' record ...; and none when there
    is neither (owner decision 8)." Replaced by FR-009 (D6).
  - 033 FR-021: "...set the camera's smallest binning, the focus exposure (1000 ms unless
    given) and no node copy; and choose the focus region: the tile given, kept as `fixed`;
    else, with `find` or with none kept, the region found (FR-022); else the kept one."
    Changed by FR-001 (the tile given is read, not kept) and FR-008 (a check's exposure).
  - 033 FR-025 (a settled reading noted with the aid's `found`): a tile's is not (FR-001).
  - 066 FR-017: "...with a region fixed by hand kept, that tile; otherwise one whole-sensor
    frame searched..." With FR-004 no region is fixed, so the field read always searches.
  - 062 FR-016: "`imaging_focus` SHALL be done when, tonight, the focus aid ... or the
    imaging run's focus check last judged a settled reading `good` or `slightly_soft` ...;
    and kept from the earlier nights' part of the record..." Narrowed by FR-003 (a tile is
    no evidence), FR-012 (a set-aside part is no kept result) and FR-022 (another scale).
  - 062 FR-017: "`line_up` SHALL be done ... either kept." Narrowed by FR-013 (a set-aside
    aim point) and FR-025 (another scale).
  - 062 FR-021: "The site, the aim point and the focus record SHALL be kept results: done,
    with `kept: {what, from}`, ... until `redo`, after which the step needs tonight's result;
    `keep` undoes a redo." Extended by FR-012 and FR-013 (Redo sets aside; Keep restores);
    FR-027 (Keep refused while the step reads not done for evidence).
  - 062 FR-023 (*Start setup again* clears redos, clearing no result): it also restores
    what a Redo set aside (FR-014). FR-018 adds *I changed the optics* to the named resets.
  - 062 decision 2 (what re-opens a kept aim point) gains FR-026.
  - 032 FR-027: "...dropped when the camera differs, when an aim reading made in a finder
    frame of another size is taken, or when the session's aim point is not the measured
    one." Extended by FR-024 (another scale of the finder camera).
  - 066's Focus block (US9): the star's window picture and its bars become the close-up and
    the history line (FR-030, FR-031).
- **Where this spec meets 073 and 074.** Both have landed: 073 in full, 074 without its US3
  (dropped) and US4 (deferred) (074's Clarifications § Session 2026-12-11). They wrote some
  of the same files in other parts: 073 `crates/finder/src/session.rs` (Track's endings and
  restart), the README, `crates/finder/web/src/api.ts` and
  `crates/finder/tests/console/main.rs`; 074 `session.rs`, `crates/finder/src/mcp/tools.rs`
  (`set_session`), the README, GLOSSARY.md and `api.ts`. Nothing here builds on 073. 074's
  US1 changed how a measured aim point is applied: within 5′ at once, farther held while
  Track is on, and a Track on that starts Track applies a held one (in `start_tracking`)
  (074 FR-001). The three measured applications share `Values::with_measured_aim`
  (`crates/finder/src/session.rs:991-1004`), which also sets the relation's mark (074
  FR-002), and every change of the aim point sets `aim_changed_at`, which a centring reads
  (074 FR-004). US5 keeps the finder camera's scale at exactly those five changes (a tap, a
  measured aim applied at once, a held one applied at the first Track-off solve or at a
  Track on, a centring's re-take), and its rule reads the aim point in force, so a held aim
  point at a new scale keeps `line_up` open until it applies (US5-S3). 074 FR-005 keeps
  032's window; FR-024 extends that window's own drop rule, which 074 does not touch.
  **Track and the set-aside:** Redo on a kept `line_up` and *I changed the optics* are not
  refused while Track is on, as *Forget aim point* is not today: a Track that loses its aim
  point holds the finder camera's centre instead, a step of the aim offset, which Track
  reaches at 015's proportional pace, capped at 10″/s once it has held its place (074
  FR-003), and 073's push hold, if a restart is under way, follows as a push rather than
  pulling back; neither drives the mount anywhere new. Refusing would need 073's
  `restarting`, which this spec does not build on.

### Session 2026-12-11 (the build)

- **US2's carry tests (owner approval 17).** D6 changes two existing tests the plan had read
  as unaffected: `crates/finder/tests/console/imaging_focus_carry.rs` reads the reference the
  night after with both parts kept, where tonight's part now judges. The owner approved the
  edit at US2's question with one addition: at each switched point the earlier part's stored
  value is asserted too, so each test still proves the carry it is named for (§ Owner
  approvals 17).
- **FR-023 and US5-S2.** US5's builder read FR-023's "the latest live solve's scale" as
  conflicting with S2's exact equality with the reading's scale. The seat's reading, which
  changes neither text: on S2's path an imaging solve's own reading sets the aim point, so
  "the applying live solve's own" scale is the finder scale that reading was paired with; it
  is the one stored, carried by `crates/finder/src/imaging/solving.rs`. Every other path
  stores the live pointing's scale, as the plan says.

## Owner decisions

Six decisions, each with the seat's recommendation first. The owner answered all six on
2026-12-10, each (a) as recommended; the options stay as the record, and the trio is
written to the answers.

1. **D1: what counts as "the optics changed", automatically** (US4, US5; FR-022, FR-025).
   (a) **A measured number more than 5% from the one the kept result was made with: the
   imaging camera's measured scale against the focus record's (033 FR-013's own rule), and
   the finder camera's scale against the aim point's; a 1.0× corrector is said by the
   observer (D2).** (b) A tighter 2%. (c) A looser 10%. **Recommendation: (a).** The
   three nights' scatter is at most 0.64% and the reducer moved the scale 61%
   (Clarifications); one tolerance for both cameras, the one the record already uses.
   **Owner's answer (2026-12-10): (a).**
2. **D2: Redo sets aside, and "I changed the optics"** (US3, US4; FR-012 to FR-021). (a)
   **Redo on a kept step sets aside what it kept: on `imaging_focus` the earlier nights'
   focus record (it judges nothing) and the focus region (forgotten); on `line_up` the aim
   point (out of use) and its readings (forgotten). Keep or *Start setup again* brings a
   set-aside result back; tonight's result replaces it. On top, *I changed the optics*, one
   press (Start's More, MCP `reset_setup` `optics`), is Redo on both steps with the reason
   "The optics changed", whether or not a step is kept, and also forgets tonight's part of
   the focus record and the relation's kept imaging scale.** (b) Redo as in (a), with no
   named choice: the observer presses Redo on each step (and the imaging scale stays). (c)
   The draft's separate reset that forgets everything, with Redo left a mark that changes
   nothing. **Recommendation: (a).** It fixes 12-07 from the step the observer already sees
   (Redo on "Kept from 26 Nov"), keeps 062's "keep undoes a redo", and the choice stays
   one press for a night when everything changed. A kept step in the imaging kind asks
   "Same optics as when this was kept? If not, choose I changed the optics." (FR-019), in
   `set_session_kind`'s, `setup_status`'s and Start's view of the checklist.
   **Owner's answer (2026-12-10): (a).**
3. **D3: the focus check's exposure** (US2; FR-008). (a) **The imaging camera's exposure in
   force when the check starts, held between 1000 ms and 10,000 ms, unless the request
   names one.** (b) The camera's exposure, unbounded. (c) A fixed 5 s. **Recommendation:
   (a)**, a judgment: 1 s at gain 0 found 4 stars on the whole sensor and 5 s found 7 to 9
   in one tile; the 10 s cap keeps a check short and away from the trails seen at 20 s and
   beyond on the field night's ladder, though that ladder's sizes also grew with time (its
   closing 5 s step read 6.0″ to 6.5″ against 4.6″ to 4.9″ at its opening one), so the
   exposure's own effect is not measured. A 1 s and 5 s check pair on the next field night
   measures it (plan.md § Outside the factory). The focus aid and the Focus button keep
   their own Focus frame time.
   **Owner's answer (2026-12-10): (a).**
4. **D4: the focus view** (US6; FR-030 to FR-033). (a) **The focus star's part of the one
   Focus block (Tools, the Image page's Focus row and the run's focus pause all show it):
   a close-up centred on the star, its side six times the star's size held between 48
   sensor pixels and the window, drawn at a whole-number zoom of preview pixels; a history
   line scaled from its smallest to its largest size with a floor span of a tenth of the
   largest, its smallest marked; and the two lines "· window 256 × 256 px" and "Measured on
   the frame's own samples, not the focus record's measure." dropped (owner approvals 13
   and 15 carry those words).** (b) (a) keeping the two lines. (c) (a) plus a full-screen
   view from the Focus row. **Recommendation: (a)**: one component, the Image page's
   layout (070) unchanged.
   **Owner's answer (2026-12-10): (a).**
5. **D5: a tile asked for** (US1; FR-001 to FR-004). (a) **A one-off reading that changes
   nothing kept: not the focus region, not noted in the focus record, not setup evidence;
   a region kept as `fixed` by an earlier console is read as none, so the next start
   searches.** (b) Kept as today, but a focus check always reads a found region, searching
   when the kept one is fixed (every check test that keeps a fixed region by hand would
   then search first). **Recommendation: (a)**: it reverses 033's owner decision 4 for the
   one use the field night shows; test impact in § Owner approvals 1 to 8.
   **Owner's answer (2026-12-10): (a).**
6. **D6: which record a check is judged against** (US2; FR-009). (a) **The newest for these
   optics: tonight's part whenever tonight has one, the earlier nights' part only with
   none.** (b) 033 FR-012 as today: tonight's alone after a pass through focus, else the
   smaller of the two (the sharpest on these optics). **Recommendation: (a)**, the wording
   of the triage the owner agreed; it fixes 12-07's checks with no button (6.46″ then
   5.26″ tonight, not 11-26's 4.60″). Its cost: a night soft from its first settled
   reading passes its own checks. What limits it: tonight's part is the smallest settled
   reading of the focus aid or the Focus button tonight, so focusing lowers it; the page
   and `get_focus_reading` still show the earlier nights' part beside it; the stack's focus
   gate (068) still drops subs soft against the stack's own median; and the altitude carry
   (054) is kept.
   **Owner's answer (2026-12-10): (a).**

The Sol-only list (plan.md § Builders) is the owner's call too.
**Owner's answer (2026-12-10): US1, US3 and US5, as drafted.**

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. **Owner's
answer (2026-12-10): all sixteen approved, as written.** Sixteen approvals edit seventeen
existing tests or test helpers in eleven files, each keeping its check's meaning or
changing it only as a decision says. No golden, recorded fixture,
`scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or
`Cargo.lock` changes, no crate or npm package is added and no proto changes. MCP:
`set_setup_step` and `reset_setup` each gain an optional `stop` and their descriptions
change (FR-016, FR-020); no other tool changes. Line cites are at 88c61042 (no cited test
changed since 3e6745bc).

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
   renamed `field_read_searches_keeps_a_found_region_and_judges_against_the_old_record`; the
   first run is `{"find": true}` (records H(6) and keeps a found region); the field read
   shows a view with `focus.aid.field` true and `settings.roi.width` 1236 (its search
   frame); every later assertion kept (`done`, `field` true, `good`, the region equal to
   before, the record H(3) within 2%) but `source` reads `found`.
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
7. **The stack's gate region comes from a search** (US1, D5): `crates/finder/tests/console/stack_gate.rs:697-777`
   (`focus_region_is_retained_and_mapped_for_binning_and_roi`, 068 US6-S6). From: a tile
   (1, 1) run keeps the region. To: a `{"find": true}` run with the fifth measure scripted
   1.0 px as approval 4, so the search keeps tile (1, 1), x 20, y 16, 20 × 16 as asserted
   today; the stack's measures are counted from the measure log's length when the aid has
   stopped (the search's nine whole-frame measures are the aid's); every assertion kept.
8. **The focuser turned through focus reads the kept region** (US1, D5): `crates/finder/tests/console/imaging_focus_check.rs:554-636`
   (`the_focuser_turned_through_focus_and_back`, 033 US8-S2). From: a tile (1, 1) run noted
   tonight's record and its `passed` mark. To: `focus.json` written by hand before the rig
   with a `found` (1, 1) region and no record (the file's own helper with no record), and
   the aid started with `{}`, so it reads the kept tile (1, 1); every assertion kept. Why: a
   tile asked for now notes nothing (D5); the region aid is what notes, and the test is
   about the aid's arithmetic, not the tile (the owner, 2026-12-02: design for the code).
9. **Tonight's part judges** (US2, D6): `crates/finder/tests/console/imaging_focus_record.rs:200-212`.
   From: tonight's 3.6 (not passed) with the earlier 3.1 judges by the earlier part, `Some((3.1,
   Of::Earlier))`, and its comment. To: `Some((3.6, Of::Tonight))`, the comment "tonight's
   part judges whenever tonight has one"; the record view assertion kept.
10. **A check's two parts** (US2, D6): `crates/finder/tests/console/imaging_focus_check.rs:435-446`.
    From: tonight's 3.2 not passed with the earlier 2.4: `reference.of` `earlier`, 5.258377,
    `clearly_out`. To: `reference.of` `tonight`, 7.011170, `good`; the comment "tonight's
    part judges". The passed case below it is kept as it is.
11. **The aid stops before the second redo** (US3, D2): `crates/finder/tests/console/setup_kept.rs:445-448`.
    From: the second `redo` while the `find` aid still runs, then `DELETE
    /api/imaging/focus`. To: the `DELETE` first, then the `redo`. Why: FR-016 refuses a Redo
    that sets aside while the focus aid holds the camera; the check's meaning ("replaying
    the same successful aid cannot satisfy a later redo") is kept.
12. **The resets name the optics** (US4, D2): `crates/finder/tests/console/setup_kind.rs:79-86`.
    From: four resets. To: five, `{"what": "optics", "name": "I changed the optics",
    "clears": "Re-opens the focus and line-up steps, sets aside their kept results, and
    forgets tonight's focus record and the imaging scale."}` third, after `aim_point`.
13. **The star's history is a line, and two lines go** (US6, D4): `crates/finder/web/src/components/FocusBlock.test.tsx:348-385`
    (`US8-S3`). From: the status "The focus star · middle of the last 5 frames · window 256 ×
    256 px", the line "Measured on the frame's own samples, not the focus record's
    measure.", twelve `rect` bars. To: the status "The focus star · middle of the last 5
    frames", no such line, one `polyline` of twelve points (`stroke` `currentColor`, `fill`
    `none`) and the line `Smallest 7.85 px · largest 8.30 px`; every other assertion kept.
14. **Sixty sizes with a gap** (US6, D4): `crates/finder/web/src/components/FocusBlock.test.tsx:387-410`.
    From: `viewBox` `0 0 240 40`, 59 `rect`s, the last at x 232. To: `viewBox` `0 0 240 40`
    kept, one `polyline` of 59 points whose last point's x is 234; the no-`style` and
    `currentColor` loop kept.
15. **The star's picture is the close-up** (US6, D4): `crates/finder/web/src/components/FocusBlock.test.tsx:453-463`
    and `crates/finder/web/src/components/FocusBlock.test.tsx:476-482`. From: the status
    "The focus star · middle of the last 3 of 5 frames · window 256 × 256 px", the img `The
    focus star's window, imaging frame 12` with `src` `/api/imaging/frames/12/preview.jpg`; no
    img named `/^The focus star's window/` during the field read. To: the status "The focus
    star · middle of the last 3 of 5 frames"; the img `The focus star close up, imaging frame
    12`, an `svg` with class `photo` whose `image` has `href`
    `/api/imaging/frames/12/preview.jpg`; no img named `/^The focus star close up/` during the
    field read; the frame-13 check kept.
16. **The browser waits for the close-up** (US6, D4): `crates/finder/web/e2e/imaging-focus-star.spec.ts:41-49`.
    From: the img `/^The focus star's window, imaging frame \d+$/` and a poll on its
    `naturalWidth`. To: the img `/^The focus star close up, imaging frame \d+$/`, with a
    `page.waitForResponse` for `/api/imaging/frames/\d+/preview.jpg` that is `ok()`,
    registered before Focus is pressed and awaited before the day screenshot; the day and
    night screenshots and their counts kept.
17. **The carry tests read tonight's part** (US2, D6; the owner, 2026-12-11, at US2's
    question): `crates/finder/tests/console/imaging_focus_carry.rs`.
    `the_altitudes_over_a_night_and_the_night_after`: From: the night after,
    `Some((2.9, Of::Earlier, Some(60.0)))`. To: `Some((3.2, Of::Tonight, None))`, plus
    `file["record"]["earlier"]["px"]` equal to 2.9 beside the kept `earlier_alt_deg` 60.0
    check. `a_larger_night_does_not_replace_a_smaller_earlier_record`: From: `Some((2.0,
    Of::Earlier, Some(50.0)))` at night two and night three. To: `Some((3.0, Of::Tonight,
    Some(74.0)))` at night two, followed by the file's `earlier.px` 2.0 and `earlier_alt_deg`
    50.0, and `Some((2.8, Of::Tonight, Some(40.0)))` at night three; the two doc comments say
    tonight's part judges. Every other assertion kept.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The Rust scenarios run in `cargo nextest run`, the page's in its
  Vitest run and `CI=1 npm run e2e`. No scenario needs hardware or a network; the tests
  run in paused time.
- **The focus rig** (US1, US2): built in the test file as `crates/finder/tests/console/imaging_focus_aid.rs:125-216`
  builds it: the simulated imaging camera (1236 × 822, binning 1) over a `SimNode`, a
  console with imaging, `with_focal_length_mm(1800.0)` and a scripted solver whose
  `measure` notes each call's frame region of interest and region and answers 3.0 px over 12
  stars. Tile (c, r) is the rectangle x 412c, y 274r, 412 × 274. Reads are of
  `GET /api/imaging`; starts and stops are `POST` and `DELETE /api/imaging/focus`.
- **The setup rig** (US1, US4): `crate::setup_kind::{seed, sim_console}`
  (`crates/finder/tests/console/setup_kind.rs:16-48`), the imaging kind put with
  `PUT /api/setup/kind`, synced (a `live` pointing and a sync), Track on read until
  `tracking`; the simulator's focus error is set with `POST /api/sim/focus`. It answers MCP.
- **The kept-record rig** (US4-S6): the setup rig over a folder whose `session.json` holds
  the imaging kind set three days before the start and whose `imaging/focus.json` holds the
  earlier record `{"earlier":{"px":3.0,"at":<three days before>}}`, written by hand as
  `crates/finder/tests/console/setup_kept.rs:402-414` writes it.
- **The kept rig** (US3, US4, US5): two consoles over one folder, each built as
  `crates/finder/tests/console/setup_kept.rs:119-136` builds one (`console_at`): an earlier
  night's console three days before the start, with the imaging kind, synced, whose three
  imaging solves measure the aim point at the simulator's own eyepiece pixel (700, 420), as
  `crates/finder/tests/console/setup_kept.rs:263-275` does; then `imaging/focus.json`
  written by hand with the simulated imaging camera, a `found` region (col 1, row 1, x 412,
  y 274, 412 × 274) and the earlier record of 3.0 px; then tonight's console at the start,
  synced, its imaging camera `ready`, where `line_up` reads `done` with `kept.what`
  `aim_point` and `imaging_focus` `done` with `kept.what` `focus_record`. The simulator's
  finder camera field is 12° (29.8″ a pixel over 1456 pixels) unless a scenario sets it with
  `Simulator::set_optics`. **An imaging solve** is `POST /api/imaging/frame`, then
  `POST /api/imaging/solve`, read until solved, as
  `crates/finder/tests/console/setup_kept.rs:229-243` does. **A stack held** is one imaging
  solve, `POST /api/imaging/stack` `{"focus_gate":false}` read until `stack.stacked` is at
  least 1, then the frames stopped (`POST /api/sim/frames` `{"running":false}`), as
  `crates/finder/tests/console/setup_switch.rs:129-145` does.
- **The run rig** (US2-S2): `crates/finder/tests/console/imaging_focus_star_run.rs:113-132`
  (041's own-parts run rig) built in the test, tonight's record made by
  `POST /api/imaging/focus {}` as `crates/finder/tests/console/imaging_focus_star_run.rs:806-826`
  makes it.
- **A finder camera's scale at a field** is the pinhole's: atan(2 tan(field / 2) / 1456) in
  arcseconds: 29.78″ at 12°, 30.78″ at 12.4°, 37.30″ at 15°, computed in the test.
- **The page** (US6): `FocusBlock` and `StartPage` rendered with Vitest and Testing Library
  from views written in the test, the focus star as `FocusBlock.test.tsx`'s `star()` makes it
  (window x 576, y 256, 256 × 256; the star at x 704, y 384; frame 12), the Start rig copied
  from `crates/finder/web/src/components/StartSwitch.test.tsx`.
- **Oracles.** The scripted solver's own answers and the regions it was asked for, the
  simulator's set focus error, field and eyepiece pixel, the hand-written files, the spec's
  literal words and bounds (5%, 1000 ms, 10,000 ms, 48 sensor pixels, 240 pixels, a tenth),
  and values read back from another route or file of the same console. No expected value
  is computed by the code under test.

### User Story 1 - A tile is read once and changes nothing kept (Priority: P1)

As the observer, I can read one tile of the sensor for a one-off comparison without it
becoming the focus region, entering the focus record, or ticking or re-opening setup.

**Why this priority**: N19 refused a run on a corner reading. **Independent Test**:
`crates/finder/tests/console/focus_tile_once.rs`, new.

**Acceptance Scenarios**:

1. **Given** the focus rig with a region found by `{"find":true}` (col 0, row 0, `source`
   `found`), that aid stopped and `focus.json` read, **When** the test posts
   `{"tile":{"col":2,"row":2}}`, reads until `focus.aid.readings` is at least 3 and stops it,
   **Then** every `measure` call of that run asked for the region of interest x 824, y 548,
   412 × 274 and none for the whole sensor, `focus.aid.tile` reads `{"col":2,"row":2}` while
   it runs and after the stop, `focus.region` reads col 0, row 0, `source` `found`, and
   `focus.json` is byte for byte as before the tile run.
2. **Given** the focus rig after scenario 1's tile run, **When** the test posts
   `{"check":true}` and reads until `focus.aid.state` is `ended`, **Then** every `measure`
   call of the check asked for the region of interest x 0, y 0, 412 × 274,
   `focus.aid.ended_reason` is `done` and `focus.aid` has no `tile` key.
3. **Given** the setup rig with `imaging_focus` done from a `{"find":true}` aid judged
   `good` and stopped, as `crates/finder/tests/console/setup_evidence.rs:71-90` does,
   **When** the simulator's focus error is set to 3 and `{"tile":{"col":1,"row":1}}` runs
   until `focus.aid.verdict` is `clearly_out` and is stopped, **Then** `GET /api/setup`'s
   `imaging_focus` reads `done` with a null `reason`, and `session.json`'s `setup.redos` has
   no `imaging_focus` key.
4. **Given** the setup rig after scenario 3's flow and a `{"check":true}` at focus error 3,
   where `imaging_focus` reads `not_done` with `reason` "Focus judged clearly_out tonight",
   **When** the focus error is set to 0 and `{"tile":{"col":1,"row":1}}` runs until
   `focus.aid.verdict` is `good` and is stopped, **Then** `imaging_focus` still reads
   `not_done` with that `reason`, and `GET /api/imaging`'s `focus.record` equals its value
   before the tile run.
5. **Given** `imaging/focus.json` written by hand before the focus rig starts, with the
   simulated imaging camera, a region with `source` `fixed` (col 2, row 2, x 824, y 548, 412 ×
   274) and no record, **When** the imaging camera is `ready` and the test posts
   `{"check":true}` and reads until it ends, **Then** `focus.region` was absent at `ready`,
   the check's first nine `measure` calls were of one frame whose region of interest is the
   whole sensor (x 0, y 0, 1236 × 822), and after it `focus.region` reads col 0, row 0,
   `source` `found`.
6. **Given** the repository, **When** a test reads `crates/finder/README.md` and
   `GLOSSARY.md`, **Then** the README's `## Focus` section contains "`tile` (`{col, row}`,
   each 0 to 2) reads that tile for this run only and changes nothing kept" and contains
   none of "fixes one", "A region fixed" and "region was fixed", the glossary's **Focus
   region** entry reads "The part of the imaging camera's frame where focus readings are
   taken: the tile of a full frame with the smallest reading. A tile asked for is read for
   that run only.", and its **Field read** entry does not contain "as it stands".

---

### User Story 2 - A check reads at the camera's exposure and judges against tonight (Priority: P1)

As the observer, a focus check uses the exposure I set the camera to and judges against
tonight's part of the focus record whenever tonight has one.

**Why this priority**: N11: the check found too few stars at 1 s and judged against another
night's optics. **Independent Test**: `crates/finder/tests/console/imaging_focus_tonight.rs`,
new.

**Acceptance Scenarios**:

1. **Given** the focus rig with no region kept, **When** the test sets the imaging camera's
   exposure with `PUT /api/imaging/settings` to 5000, 30000 and 200 ms in turn, running
   `{"check":true}` to its end after each, then at 5000 ms runs `{"check":true,"exposure_ms":2000}`
   to its end and `{}` until one reading and stops it, **Then** `focus.aid.exposure_ms` reads
   5000, 10000, 1000, 2000 and 1000 in that order, and `settings.exposure_ms` reads 5000,
   30000, 200, 5000 and 5000 after each ends.
2. **Given** the run rig with tonight's record and the imaging camera's exposure set to
   5000 ms with `PUT /api/imaging/settings`, **When** the test posts `POST /api/imaging/run`
   `{}` and reads until `run.state` is `stacking`, **Then** `focus.aid.check` is true,
   `focus.aid.exposure_ms` is 5000 and `run.focus.verdict` is `good`.
3. **Given** `focus::Kept` over a `focus.json` written by hand for one camera, **When** the
   test reads `reference(now, None)` for the record tonight 3.2 px (not passed) with the
   earlier 2.4 px, for tonight 3.2 px marked passed with the earlier 2.4 px, and for the
   earlier 2.4 px alone, **Then** the answers are `Some((3.2, Of::Tonight))`,
   `Some((3.2, Of::Tonight))` and `Some((2.4, Of::Earlier))`.
4. **Given** the repository, **When** a test reads `crates/finder/README.md` and
   `GLOSSARY.md`, **Then** the README's `## Focus` section contains "A focus check without
   `exposure_ms` takes its frames at the imaging camera's exposure, held between 1 s and 10
   s" and "Tonight's part judges every reading whenever tonight has one", and the glossary's
   **Focus record** entry contains "judged against tonight's part whenever tonight has one"
   and "a pass through focus on the focus aid or the focus star".

---

### User Story 3 - Redo on a kept step sets aside what it kept (Priority: P1)

As the observer, when I redo a kept focus or line-up step, the console stops using what it
kept until I keep it again or tonight's result replaces it.

**Why this priority**: N2 and N11: Redo on "Kept from 26 Nov" left 11-26's record judging and
the bare finder scope's aim point in use. **Independent Test**:
`crates/finder/tests/console/setup_set_aside.rs`, new.

**Acceptance Scenarios**:

1. **Given** the kept rig, **When** the test posts `{"action":"redo"}` on `imaging_focus`,
   runs `{"check":true}` to its end, then posts `{"action":"keep"}` and runs another
   `{"check":true}` to its end, **Then** after the redo `imaging_focus` reads `not_done` with
   `kept.what` `focus_record`, `focus.record.earlier.set_aside` is true, `focus.region` is
   absent and `focus.json`'s `record.earlier_set_aside` is true; the first check's
   `verdict` is `no_record`; after the keep `imaging_focus` reads `done`,
   `focus.record.earlier` has no `set_aside` key and `focus.json` no `earlier_set_aside`;
   and the second check's `reference.of` is `earlier`.
2. **Given** the kept rig, with the aim point read from `GET /api/session`, **When** the test
   posts `{"action":"redo"}` on `line_up`, then `{"action":"keep"}`, then `redo` again and
   `POST /api/setup/reset` `{"what":"setup"}`, **Then** after each redo `GET /api/session`
   has no `aim`, `imaging/relation.json` has no `readings`, `line_up` reads `not_done` with
   `kept.what` `aim_point`, and `session.json`'s `setup.set_aside_aim` holds that aim's x and
   y; after the keep and after *Start setup again* the session's `aim` equals the one read
   first, `line_up` reads `done` with `kept.from` as before, and `setup.set_aside_aim` is
   absent.
3. **Given** the kept rig after a redo on `line_up`, **When** the test takes one imaging
   solve and then posts `{"action":"keep"}` on `line_up`, **Then** the session's `aim` is
   within 1 pixel of (700, 420) with `source` `measured`, `session.json`'s `setup` has no
   `set_aside_aim`, `line_up` has no `kept`, and the keep answers 409 with `nothing is kept
   for line_up`.
4. **Given** the kept rig with a stack held, `session.json` and `focus.json` read, **When**
   the test posts `{"action":"redo"}` on `imaging_focus`, then on `line_up`, then on
   `line_up` with `"stop":true`, **Then** the first two answer 409 with
   `{"error":"the stack is running: redo with stop true to stop it","running":["the stack"]}`,
   after them `session.json` and `focus.json` are byte for byte as read and `stack.state` is
   `stacking`; the third answers 200, `stack.state` is `ended` with `ended_reason`
   `stopped`, and `GET /api/session` has no `aim`.
5. **Given** a `focus::Kept` described for one camera whose notes make an earlier part of
   2.4 px (a first night) and tonight's 3.6 px (a second night), **When** the test sets the
   earlier part aside (`set_aside_earlier`) and notes 3.8 px thirteen hours after the second
   night began, **Then** before that note `reference` answers `Some((3.6, Of::Tonight))` and
   `record`'s earlier part is 2.4 marked set aside; after it the earlier part is 3.6, not
   set aside, and tonight's is 3.8.
6. **Given** the repository, **When** a test reads `crates/finder/README.md` and lists the MCP
   tools, **Then** the README's `## Setup checklist` section contains "`redo` on a kept
   `imaging_focus` or `line_up` sets aside what it kept until `keep`, *Start setup again* or
   tonight's result", and `set_setup_step`'s description contains "redo on a kept
   imaging_focus or line_up sets aside what it kept" and "stop true".

---

### User Story 4 - "I changed the optics" is one press, and another scale's record says so (Priority: P1)

As the observer, one choice tells the console the optics changed: both steps re-open,
their kept results are set aside, tonight's focus record and the imaging scale are
forgotten; and when the imaging camera's measured scale no longer matches the focus record,
setup says so.

**Why this priority**: N2 and N11 on a night when every optic changed. **Independent Test**:
`crates/finder/tests/console/setup_optics.rs`, new.

**Acceptance Scenarios**:

1. **Given** the kept rig after a `{"find":true}` aid made tonight's part of the focus record
   and was stopped, **When** the test posts `POST /api/setup/reset` `{"what":"optics"}` and
   reads until a `live` pointing newer than the reset, **Then** the answer's
   `setup.resets[2].what` is `optics`; `GET /api/session` has no `aim`; `imaging/relation.json`
   has no `readings` and no `scale`; `focus.record` has no `tonight` part and its `earlier`
   part has `set_aside` true; `focus.region` is absent; `line_up` and `imaging_focus` read
   `not_done` with `reason` "The optics changed"; and `{"action":"keep"}` on either answers
   409 with `only tonight's result closes line_up now` or `only tonight's result closes
   imaging_focus now`.
2. **Given** the kept rig with a stack held stopped by `DELETE /api/imaging/stack`,
   `darks_flats` skipped and `PUT /api/session` `{"camera_settings":{"exposure_ms":500}}`,
   **When** the test posts `POST /api/setup/reset` `{"what":"optics"}`, **Then**
   `GET /api/session`'s `model`, `site`, `target`, `session_kind` and `camera_settings`,
   `GET /api/imaging`'s `settings`, and `session.json`'s `setup.kind`, `setup.kind_set_at`,
   `setup.skips`, `setup.times.site` and `setup.times.solving` equal their values read just
   before the reset.
3. **Given** the kept rig with a stack held, `session.json` and `focus.json` read, **When**
   the test posts `POST /api/setup/reset` `{"what":"optics"}`, then the same with
   `"stop":true`, **Then** the first answers 409 with
   `{"error":"the stack is running: reset with stop true to stop it","running":["the stack"]}`,
   after it both files are byte for byte as read and `stack.state` is `stacking`; the second
   answers 200 and `stack.state` is `ended`.
4. **Given** the kept rig's folder after the earlier night, **When** tonight's console is
   built and, before its imaging camera is `ready`, the test posts `POST /api/setup/reset`
   `{"what":"optics"}`, then reads until the camera is `ready`, **Then** `focus.json`'s
   `record.earlier_set_aside` is true and it has no `region`, and `GET /api/imaging`'s
   `focus.record.earlier.set_aside` is true.
5. **Given** the kept rig, **When** the test sends `PUT /api/setup/kind` `{"kind":"imaging"}`,
   then `{"kind":"visual"}`, **Then** in the first answer `imaging_focus` and `line_up` each
   have `check` "Same optics as when this was kept? If not, choose I changed the optics.",
   and in the second `line_up`'s `check` is "Is the star centred in the eyepiece?".
6. **Given** the kept-record rig whose earlier record also carries `"arcsec_per_px":1.10`,
   synced, where `imaging_focus` reads `done` with `kept.what` `focus_record`, **When** the
   test takes one imaging solve and reads `GET /api/setup`, **Then** `imaging_focus` reads
   `not_done` with `reason` "The imaging scale changed from 1.10″ to S″ a pixel since the
   focus record was made", S being `GET /api/imaging`'s `relation.scale.arcsec_per_px` with
   two decimals, and `session.json`'s `setup.redos` has no `imaging_focus` key.
7. **Given** the setup rig, **When** an MCP client calls `reset_setup` `{"what":"optics"}` and
   then `tools/list`, **Then** the call's `structuredContent.setup` holds `imaging_focus`
   `not_done` with `reason` "The optics changed", and `reset_setup`'s description contains
   "what optics, I changed the optics" and "stop true".
8. **Given** the repository, **When** a test reads `crates/finder/README.md`, **Then** its
   `## Setup checklist` section contains "`POST /api/setup/reset` also takes `optics` (*I
   changed the optics*: a redo of the focus and line-up steps that sets aside their kept
   results, and forgets tonight's focus record and the imaging scale)." and its MCP list's
   `reset_setup` line contains "`optics` re-opens the focus and line-up steps".

---

### User Story 5 - An aim point set at another scale of the finder camera re-opens the line-up (Priority: P1)

As the observer, when the finder camera's scale is not the one the aim point was set at,
setup asks me to line up again, and the first aim reading at the new scale replaces the old
ones.

**Why this priority**: N2's kept aim point belonged to the bare finder scope. **Independent
Test**: `crates/finder/tests/console/setup_finder_field.rs`, new.

**Acceptance Scenarios**:

1. **Given** the kept rig whose tonight's simulator's finder camera field is set to 15° and
   its eyepiece pixel to (750, 420) (`Simulator::set_optics`) right after that console is
   built, **When** tonight's console is synced and the test reads `GET /api/setup`, **Then**
   `line_up` reads `not_done` with `reason` "The finder camera's scale changed from 29.8″ to
   37.3″ a pixel since the aim point was set", `GET /api/session`'s `aim` equals the earlier
   console's last read of it, and `session.json`'s `setup.redos` has no `line_up` key; and
   with `setup.aim_finder_arcsec_per_px` removed from `session.json` before tonight's
   console starts, the reason is the same, its 29.8 being the median of
   `imaging/relation.json`'s readings' `finder_arcsec_per_px`, with one decimal.
2. **Given** scenario 1's tonight console with Track off, **When** the test takes one
   imaging solve, **Then** `relation.last.outcome` is `measured`, `imaging/relation.json`
   holds exactly one reading, with that solve's frame id, and no `set_aside` key, the
   session's `aim` is within 1 pixel of (750, 420), `session.json`'s
   `setup.aim_finder_arcsec_per_px` equals that reading's `finder_arcsec_per_px`, `line_up`
   reads `done` with a null `reason`, and `setup.redos` has no `line_up` key; and with
   tonight's eyepiece pixel left at (700, 420) instead, the same holds with the `aim` within
   1 pixel of (700, 420).
3. **Given** scenario 1's tonight console with Track on read until `tracking`, **When** the
   test takes one imaging solve, reads `GET /api/setup`, then turns Track off and reads until
   a `live` pointing newer than the solve, **Then** while Track was on `relation.held` was
   true, the session's `aim` was unchanged, `line_up` read `not_done` with the reason "The
   finder camera's scale changed from 29.8″ to 37.3″ a pixel since the aim point was set"
   and `setup.redos` had no `line_up` key; after Track is off the session's `aim` is within
   1 pixel of (750, 420) and `line_up` reads `done`.
4. **Given** the kept rig whose tonight's finder camera field is set to 12.4°, **When**
   tonight's console is synced and the test reads `GET /api/setup`, **Then** `line_up` reads
   `done` with `kept.what` `aim_point` and a null `reason`.
5. **Given** one console of the kept rig at the start with the visual kind, synced, and an
   aim point tapped at a detected star (as `crates/finder/tests/console/setup_kept.rs:138-155`'s
   `tap` does), **When** the simulator's finder camera field is set to 15°, the test reads
   until a `live` pointing after that, taps again, then posts `POST /api/setup/reset`
   `{"what":"aim_point"}`, **Then** `session.json`'s `setup.aim_finder_arcsec_per_px` read
   29.78 within 0.01 after the first tap, `line_up` read `not_done` with the reason "The
   finder camera's scale changed from 29.8″ to 37.3″ a pixel since the aim point was set"
   before the second tap, after it the scale reads 37.30 within 0.01 and `line_up` reads
   `done`, and after *Forget aim point* `session.json`'s `setup` has no
   `aim_finder_arcsec_per_px` key.
6. **Given** scenario 1's tonight console, **When** the test posts `{"action":"keep"}` on
   `line_up`, then `{"action":"redo"}`, then `{"action":"keep"}` again, **Then** the first
   keep answers 409 with `only tonight's result closes line_up now`; after the redo
   `session.json`'s `setup.set_aside_aim` holds the aim's `aim_finder_arcsec_per_px` 29.78
   within 0.01; and after the second keep `line_up` reads `not_done` with the scale reason
   again.
7. **Given** the repository, **When** a test reads `crates/finder/README.md`, **Then** its
   `### The measured aim point` section contains "An aim reading made at a finder camera
   scale more than 5% from the newest one held drops everything held and hands its aim
   point to the session whatever its distance" and "`line_up` is not done while the finder
   camera's scale differs by more than 5% from the scale the aim point was set at".

---

### User Story 6 - A focus view to focus by (Priority: P2)

As the observer at the focuser, I see the focus star itself, centred and crisp, with its
size, its best so far and a history whose changes show, wherever Focus runs.

**Why this priority**: N3 and the owner's repeat wish. **Independent Test**:
`crates/finder/web/src/components/FocusCloseUp.test.tsx`, new, and
`crates/finder/web/e2e/imaging-focus-star.spec.ts` (owner approval 16).

**Acceptance Scenarios**:

1. **Given** `FocusBlock` with a Fine focus star in window x 576, y 256, 256 × 256, at x 704,
   y 384, frame 12, and the camera's `bayer` `RGGB`, **When** it renders with the star's
   size 7.91 px, then 60 px, and with `bayer` null and 20 px, **Then** the img named "The
   focus star close up, imaging frame 12" is an `svg` whose class holds `photo` and
   `[image-rendering:pixelated]` and whose one `image` has `href`
   `/api/imaging/frames/12/preview.jpg`, x 576, y 256, width 256, height 256 and
   `preserveAspectRatio` `none`; its `viewBox` and side read `680 360 48 48` and 240, then
   `576 256 256 256` and 128, then `644 324 120 120` and 240; the status reads "The focus
   star · middle of the last 5 frames"; no img is named "The focus star's window, imaging
   frame 12"; the text "Measured on the frame's own samples" is absent; and no element of
   the Focus region has a `style` attribute.
2. **Given** `FocusBlock` with a Fine focus star whose history is 8.3, 8.2, null, 8.0, 7.9,
   null and 8.1, **When** it renders, **Then** the img named "Sizes of the focus star over
   the last 7 frames" has `viewBox` `0 0 28 40`, holds no `rect`, two `polyline`s with
   `points` `2,20.6 6,24.4` and `14,32.1 18,36.0`, a `line` from (25, 28.3) to (27, 28.3)
   and a `line` from (18, 32) to (18, 40), every mark with `stroke` `currentColor`, and the
   text `Smallest 7.90 px · largest 8.30 px` is shown.
3. **Given** `FocusBlock` with a running aid whose `tile` is `{"col":2,"row":2}` and a kept
   region col 0, row 0, `found`, **When** it renders, **Then** it shows "Reading the bottom
   right tile once; the focus region stays the top left tile." and no "Focus region: the
   top left tile, found from an imaging frame.".
4. **Given** `StartPage` at `/start` with a setup whose `resets` list
   `{"what":"optics","name":"I changed the optics","clears":"Re-opens the focus and line-up steps, sets aside their kept results, and forgets tonight's focus record and the imaging scale."}`,
   **When** the test opens More and presses "I changed the optics", **Then** the requests
   are `POST /api/setup/reset` with the body `{"what":"optics"}` and then `GET /api/setup`,
   and the status reads "Done: I changed the optics.".
5. **Given** the simulated console in Playwright at 412 × 915 pixels, **When** the Image
   page's Focus row runs Focus until the focus star's size shows and the close-up's
   `preview.jpg` has been answered `ok`, **Then** the img named "The focus star close up,
   imaging frame N" is visible, the page has no horizontal scroll, the day screenshot has
   more than 10,000 pixels off night red, and after Night mode is switched on the night
   screenshot has none.
6. **Given** the repository, **When** a test reads `DESIGN.md` and
   `.impeccable/design.json`, **Then** the design's Focus block paragraph contains "a
   close-up of the focus star at a whole-number zoom" and "a history line from its
   smallest to its largest size" and does not contain "ink bars", and the design file's
   `Focus block` description contains "close-up" and "history line".

---

### Edge Cases

- **No live pointing yet tonight**: the finder camera's scale is unknown, so `line_up` is
  judged as before (FR-025 needs both scales).
- **An aim point with no scale of its own** (set before this spec) and no aim readings, such
  as a tapped one: not judged by scale; Redo or *I changed the optics* covers it.
- **An aim point from before this spec, while Track holds its replacement**: once the first
  reading at the new scale drops the old ones, the readings' scale is the new one, so
  FR-025 and FR-026 judge the held aim point as if at the new scale until Track is off; aim
  points set after this spec carry their own scale and are judged exactly.
- **A focus record with no scale** (made before any imaging solve): never another scale's
  (033 FR-013); Redo or the choice covers it.
- **A scale change mid-night after tonight's `good` verdict**: `imaging_focus` reads not done
  with FR-022's reason while the record is another scale's; the first note at the new scale
  replaces the record (033 FR-013), and the step is judged again from then.
- ***Start setup again* after *I changed the optics***: it clears every redo, so the
  set-aside kept results come back (062 FR-023's "clearing no result"); press the choice
  again if the optics are still new. Tonight's forgotten focus part and imaging scale stay
  forgotten.
- **Redo or the choice while Track is on**: allowed (Clarifications, § Where this spec meets
  073 and 074).
- **The choice with no imaging camera described**: `focus.json` is edited on disk (FR-018);
  with no imaging part at all only the aim point is set aside.
- **A check whose camera range is narrower than 1 s to 10 s**: the exposure is also held
  inside the camera's own range (plan.md § Interfaces), so the start's range refusal never
  fires for a check that names none.
- **The close-up while the window moves**: centred on the star's measured place in the last
  measured frame; a window that moved since shows one frame off centre.
- **The page during a one-off tile run** names the tile it reads (FR-032); "set by hand" for a
  `fixed` region stays in the page's words for an older view and is never served.

## Requirements *(mandatory)*

### Functional Requirements

**A tile is read once** (US1):

- **FR-001**: A focus aid started with `tile` SHALL read that tile for that run only and SHALL
  change nothing kept: it SHALL NOT keep the tile as the focus region, SHALL NOT note its
  readings in the focus record (neither a size nor `passed`), and `focus.json` SHALL stay
  byte for byte as it was. Its readings SHALL still be judged and shown. **Refs**: replaces
  033 FR-009 and 033 FR-021's "the tile given, kept as `fixed`"; narrows 033 FR-025; D5.
- **FR-002**: The aid's part of the imaging view SHALL carry `tile` (`{col, row}`) for a run
  started with `tile`, while it runs and after it ends, and no `tile` key otherwise.
- **FR-003**: The setup checklist SHALL take no evidence from an aid run that carries `tile`:
  its verdict SHALL neither tick nor re-open `imaging_focus`. **Refs**: narrows 062 FR-016.
- **FR-004**: A region kept as `fixed` in `focus.json` SHALL be read as no region, so the next
  aid, check or field read searches as with none kept (033 FR-022); the field read SHALL
  search whenever it starts. **Refs**: changes 066 FR-017; D5.
- **FR-005**: The README's `## Focus` section SHALL say FR-001 in the words of US1-S6 and drop
  its two sentences on a region fixed by hand; GLOSSARY.md's **Focus region** SHALL read
  "The part of the imaging camera's frame where focus readings are taken: the tile of a full
  frame with the smallest reading. A tile asked for is read for that run only." and **Field
  read** SHALL drop "read a region fixed by hand as it stands, otherwise".
- **FR-006**: Nothing else in the focus aid, the focus star, the field read's judging and
  noting, the check's ending rules (033 FR-026, 066 FR-019), the focus pause (054) or the
  stack's focus gate (068) SHALL change.

**The check's exposure and reference** (US2):

- **FR-007**: The imaging run's focus check SHALL be a check with no `exposure_ms`, as today.
- **FR-008**: A focus check with no `exposure_ms` SHALL take its frames at the imaging
  camera's exposure in force when it starts (the imaging view's `settings.exposure_ms`),
  held between 1000 ms and 10,000 ms; with `exposure_ms` given, at that. A focus aid or a
  focus star without `exposure_ms` SHALL keep 1000 ms. **Refs**: changes 033 FR-021's "the
  focus exposure (1000 ms unless given)" for checks; D3.
- **FR-009**: The reference a reading is judged against SHALL be tonight's part of the focus
  record whenever tonight has one (its night began at most 12 hours ago), the earlier
  nights' part only with none, and none with neither; carried to the reading's altitude as
  054 says. A pass through focus SHALL still mark tonight's part `passed` (setup evidence,
  062 FR-016) and SHALL no longer change the reference. **Refs**: replaces 033 FR-012; D6.
- **FR-010**: The README's `## Focus` section and GLOSSARY.md's **Focus record** SHALL say
  FR-008 and FR-009 in the words of US2-S4, the glossary keeping "a pass through focus on
  the focus aid or the focus star".

**Redo sets aside** (US3):

- **FR-011**: `POST /api/setup/steps/{id}` and MCP `set_setup_step` SHALL take an optional
  `stop` (true or false) beside `action`.
- **FR-012**: `redo` on a kept `imaging_focus` SHALL set aside the focus record's earlier
  nights' part and forget the focus region: a set-aside part judges nothing (no reference),
  stays in `focus.json` with `record.earlier_set_aside` true, shows in the imaging view's
  `focus.record.earlier` with `set_aside` true, and counts as no kept result for the step's
  `done` while still giving its `kept`. **Refs**: extends 062 FR-021; D2.
- **FR-013**: `redo` on a kept `line_up` SHALL set aside the aim point: the session's aim
  point is out of use (absent from the session, its pending centring mark dropped, as
  *Forget aim point* does), its x, y, measured marks (032's and 074 FR-002's) and time are
  kept in `session.json`'s `setup.set_aside_aim`, its aim readings are forgotten, and the
  step gives its `kept` from them. **Refs**: extends 062 FR-021; D2.
- **FR-014**: `keep` (undoing a redo, 062 FR-021) and *Start setup again* (clearing every
  redo, 062 FR-023) SHALL bring a set-aside result back: the earlier part judges again; the
  aim point is in use again with its own time and measured marks. A new aim point (a tap, a
  measured or centred one) or *Forget aim point* SHALL discard `setup.set_aside_aim`, and a
  night that joins the earlier nights' part SHALL replace a set-aside part whatever its
  size, clearing the mark.
- **FR-015**: `focus.json` SHALL keep the record's earlier part whenever it holds one, with or
  without tonight's part.
- **FR-016**: A redo that sets aside SHALL answer 409 with `{"error":"<holder> is running:
  redo with stop true to stop it","running":["<holder>"]}` while the imaging run (a focus
  pause included), the stack, the focus aid or the finder alignment holds the imaging
  camera, changing nothing, unless `stop` is true, when it SHALL stop the holder first as
  `PUT /api/setup/kind` does. **Refs**: as 062 FR-026's switch; review finding 3.
- **FR-017**: The README's `## Setup checklist` section and `set_setup_step`'s description
  SHALL say FR-011 to FR-016 in the words of US3-S6.

**"I changed the optics"; another scale's record** (US4):

- **FR-018**: `POST /api/setup/reset` SHALL take `{"what":"optics"}`, *I changed the optics*:
  a redo of `imaging_focus` and `line_up` with the reason "The optics changed", whether or
  not each is kept, setting aside as FR-012 and FR-013 say (an aim point of tonight's too),
  and also forgetting tonight's part of the focus record and the relation's kept imaging
  scale. With no imaging camera described yet it SHALL make the same change to `focus.json`
  on disk. It SHALL answer FR-016's 409 with "reset with stop true to stop it" and take
  `stop`. It SHALL change nothing else: the site, the target, the kind, the skips, the
  model, the camera settings and the imaging settings stay. `resets` SHALL list it third,
  after `aim_point`, as `{"what":"optics","name":"I changed the optics","clears":"Re-opens
  the focus and line-up steps, sets aside their kept results, and forgets tonight's focus
  record and the imaging scale."}`. **Refs**: extends 062 FR-021, FR-023; D2.
  Amended 2026-12-24 (owner): it SHALL also set aside every master flat made until then (034
  FR-015) and end flats not yet finished, and its `clears` says "sets aside their kept results
  and the flats taken until now".
- **FR-019**: In the imaging kind, a done `imaging_focus` or `line_up` that has `kept` SHALL
  carry the `check` "Same optics as when this was kept? If not, choose I changed the
  optics."; the visual kind's `line_up` check stays.
- **FR-020**: MCP `reset_setup` SHALL take `optics` and `stop`, and its description SHALL say so
  in the words of US4-S7.
- **FR-021**: The README SHALL say FR-018 in the words of US4-S8, keeping its existing
  sentence on `POST /api/setup/reset`.
- **FR-022**: While the focus record is another scale's (033 FR-013), `imaging_focus` SHALL be
  not done with the reason "The imaging scale changed from <a>″ to <b>″ a pixel since the
  focus record was made", <a> the record's scale and <b> the one in force, two decimals,
  judged after a re-open's reason and before the put-back's (062 FR-016); it records
  nothing. **Refs**: narrows 062 FR-016; D1.

**Another scale of the finder camera re-opens the line-up** (US5):

- **FR-023**: While a kind is set, the setup record SHALL keep the finder camera's scale the
  aim point was set at, `aim_finder_arcsec_per_px` in `session.json`'s `setup`: the latest
  live solve's scale (or the applying live solve's own) at every change of the aim point (a
  tap, a measured aim point applied at once or later, a held one applied at a Track on, a
  centring's re-take, a refinement); it SHALL travel with a set-aside aim point and come
  back with it, and be dropped when the aim point is forgotten; nothing is written for it
  while no kind is set (062 FR-024). It is compared with 033's `SCALE_TOLERANCE` (5%).
  **Refs**: extends 062 FR-024.
- **FR-024**: The relation SHALL drop its held and set-aside aim readings before it takes one
  made at a finder camera scale more than 5% from the newest one's, and SHALL hand that
  reading's aim point to the session whatever its distance from the one in force (no 10″
  step), for the session to apply as any measured aim point (032 FR-036, 074 FR-001).
  **Refs**: extends 032 FR-026 and FR-027.
- **FR-025**: `line_up` SHALL be not done, with the reason "The finder camera's scale changed
  from <a>″ to <b>″ a pixel since the aim point was set" (one decimal), while the latest live
  solve's scale <b> differs by more than 5% from the aim point's scale <a>: its
  `setup.aim_finder_arcsec_per_px`, or for an aim point without one the median of the
  relation's aim readings' `finder_arcsec_per_px`; with neither, or with no live solve yet,
  it is not judged by scale. This is judged last and records nothing. **Refs**: narrows 062
  FR-017; D1.
- **FR-026**: 062 decision 2's re-open of a kept measured aim point SHALL skip an aim reading
  whose finder camera scale differs by more than 5% from the aim point's.
- **FR-027**: `keep` SHALL answer 409 with `only tonight's result closes <id> now` whenever the
  kept step reads not done for a reason other than a redo of the observer's own (FR-025,
  FR-022); a keep that undoes the observer's own redo is as 062 FR-021 says. **Refs**:
  narrows 062 FR-021; review finding 9.
- **FR-028**: The README's `### The measured aim point` SHALL say FR-024 and FR-025 in the
  words of US5-S7.
- **FR-029**: Nothing else in the aim point SHALL change: 032's window, outliers and 10″
  step at one scale, 074's application of a measured aim point (FR-001, FR-002 there), a
  tap, *Forget aim point* and the centring.

**The focus view** (US6):

- **FR-030**: The focus star's part of the Focus block SHALL show, in place of the whole
  window picture, a close-up: an `svg` named "The focus star close up, imaging frame N", class
  `photo` and crisp pixels (`[image-rendering:pixelated]`), whose one `image` is that frame's
  `preview.jpg` placed at the star window's sensor rectangle with `preserveAspectRatio`
  `none`, and whose `viewBox` is the square of side S sensor pixels centred on the star's
  measured place: S is six times the star's size, held between 48 and the window's shorter
  side, rounded down to a multiple of 2c, c being 2 for a camera with a `bayer` pattern and 1
  without; the `svg`'s side is k × S / c pixels, k = max(1, floor(240 / (S / c))). With no
  size yet S is 48. It SHALL use no `style` attribute. The status line SHALL drop " · window
  W × H px" and the line "Measured on the frame's own samples, not the focus record's
  measure." SHALL go (D4).
- **FR-031**: The focus star's history SHALL be a line, not bars: in 4-unit slots and a
  40-unit height, with lo the smallest and hi the largest size shown and the span the larger
  of hi − lo and hi / 10, point i at x = 4i + 2 (a whole number) and y = 36 − 32 × (size −
  lo) / span (one decimal); one `polyline` (`stroke` `currentColor`, `fill` `none`) for each
  run of two or more measured frames, a `line` from x − 1 to x + 1 for a run of one, and a
  `line` from y − 4 to y + 4 at the first smallest size; then the line `Smallest S px ·
  largest L px` (two decimals).
- **FR-032**: While the aid's `tile` is present, the Focus block's region line SHALL read
  "Reading the <tile> tile once; the focus region stays the <kept> tile." (or "Reading the
  <tile> tile once." with no region kept), in place of the kept region's line.
- **FR-033**: Start's More SHALL send a reset whose `what` is `optics` to
  `POST /api/setup/reset`, as it sends `setup` and `aim_point`; DESIGN.md's Focus block
  paragraph and `.impeccable/design.json`'s `Focus block` description SHALL describe the
  close-up and the history line in the words of US6-S6.
- **FR-034**: Nothing else on the page SHALL change: Rough's two pictures, the region aid's
  bars, the Focus frame time, the buttons, the remaining lines and the Image page's layout
  (070). Every picture stays `.photo` and every mark `currentColor`, so night stays red-only.

### Key Entities

- **Focus region**: only ever found (FR-001, FR-004).
- **A tile asked for**: a one-off reading of one ninth of the sensor that changes nothing
  kept; shown as `focus.aid.tile`.
- **A set-aside result**: a kept focus record's earlier part (`earlier_set_aside`) or a kept
  aim point (`setup.set_aside_aim`), out of use until Keep, *Start setup again* or tonight's
  result.
- **The aim point's scale**: `aim_finder_arcsec_per_px` in `session.json`'s `setup`.
- ***I changed the optics***: Redo on both steps, plus tonight's focus part and the imaging
  scale forgotten.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the next field night with new optics, Redo on the kept steps (or *I changed
  the optics*) leaves no earlier night's record judging and no earlier aim point in use, and
  a reducer on the finder scope re-opens `line_up` by itself.
- **SC-002**: A focus check after tonight's record judges against `tonight`, at the camera's
  exposure, and a run starts without the `clearly_out` refusal of N19.
- **SC-003**: A corner tile reading leaves `focus.region`, the focus record and
  `imaging_focus` as they were.
- **SC-004**: The owner focuses with the Focus button's close-up and calls it usable.

## Assumptions

- The console's imaging exposure in force at start is 1000 ms
  (`crates/finder/src/imaging/mod.rs:47`), so the existing check tests that never set one
  run as today (plan.md § What was read).
- The simulator's finder camera solves at 12° to 15° with the test database (10° to 30°).
- 074 has landed without its US3 and US4 (its Clarifications § Session 2026-12-11): a
  measured aim point is applied as 074 FR-001 says, and Track keeps 015's proportional
  pace, capped at 10″/s once it has held its place (074 FR-003). Nothing here relies on
  074's US3 or US4.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006]
  concurrent_with: [US2]
US2:
  depends_on: []
  consumes: {}
  implements: [FR-007, FR-008, FR-009, FR-010]
  concurrent_with: [US1]
  persona: ergo-implementer
US3:
  depends_on: []
  depends_on_merged: [US1, US2]
  consumes: {US1: [crates/finder/src/imaging/focus.rs::Kept], US2: [crates/finder/src/imaging/focus.rs::Kept]}
  implements: [FR-011, FR-012, FR-013, FR-014, FR-015, FR-016, FR-017]
US4:
  depends_on: []
  depends_on_merged: [US3]
  consumes: {US3: [crates/finder/src/setup.rs, crates/finder/src/session.rs, crates/finder/src/imaging/focus.rs::Kept]}
  implements: [FR-018, FR-019, FR-020, FR-021, FR-022]
  concurrent_with: [US5]
  persona: ergo-implementer
US5:
  depends_on: []
  depends_on_merged: [US3]
  consumes: {US3: [crates/finder/src/setup.rs, crates/finder/src/session.rs]}
  implements: [FR-023, FR-024, FR-025, FR-026, FR-027, FR-028, FR-029]
  concurrent_with: [US4]
US6:
  depends_on: []
  consumes: {}
  implements: [FR-030, FR-031, FR-032, FR-033, FR-034]
  persona: ergo-implementer
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`, and each edge
names what the later story uses. Six stories, width 3 (US1, US2 and US6 at the start),
longest chain 3 (US1 or US2 → US3 → US4 or US5), fan-out 2 at most (US3). The edges:

- **US3** sets aside the earlier part inside the `Kept` that US1 (`describe`) and US2
  (`reference`) changed, in the same functions.
- **US4** is Redo on both steps through US3's set-aside (`setup.rs`'s act, `session.rs`'s
  set-aside aim point, `Kept`'s set-aside part).
- **US5** carries the aim point's scale in US3's `setup.set_aside_aim` and adds its keep rule
  to US3's act (`setup.rs`), beside US3's aim paths in `session.rs`.

Pairs that build side by side and share files, each in its own part (plan.md § Plan traps
8):

- **US1 and US2**: `crates/finder/src/imaging/focus/run.rs` (US1 `steps`, `note` and the
  view; US2 the constants and `focus_start`), `crates/finder/src/imaging/focus.rs` (US1
  `describe`; US2 `reference`), `crates/finder/README.md` (US1 lines 1464-1465, 1489-1493
  and 1587; US2 lines 1505-1509 and after 1576), `GLOSSARY.md` (US1 lines 242 and 258; US2
  line 246), `crates/finder/tests/console/imaging_focus_check.rs` (US1 lines 226 and
  554-636; US2 lines 435-446) and `crates/finder/tests/console/main.rs` (`focus_tile_once`
  after `finder_focus_measure`; `imaging_focus_tonight` after `imaging_focus_star_run`).
- **US4 and US5**: `crates/finder/src/setup.rs` (US4 the resets list, `reset`,
  `imaging_focus`'s scale rule and the kept steps' check; US5 the record's field, the 120″
  loop, `line_up`'s rule and `act`'s keep), `crates/finder/src/imaging/relation.rs` (US4
  `forget_scale` beside `forget_readings`; US5 `Window::take` and `Relation::take`),
  `crates/finder/README.md` (US4 `## Setup checklist` and the MCP list; US5 `### The
  measured aim point`) and `crates/finder/tests/console/main.rs` (`setup_optics` after
  `setup_live`; `setup_finder_field` after `setup_evidence`).

US6 writes only page and design files. No story writes `crates/finder/web/dist` (#525).
Every story is under 85% of the 64 KiB line (plan.md § Plan traps 1), the largest US1.

Builders: US2, US4 and US6 carry `persona: ergo-implementer` and build on Ergo; US1, US3
and US5 on Sol. The Sol-only list (US1, US3, US5) is the owner's, answered on 2026-12-10
(plan.md § Builders).
Wave 1 readies US1 (Sol, declared first), US2 and US6 (two Ergo); wave 2 US3; wave 3 US5
(Sol) and US4 (one Ergo). An Ergo story builds beside a Sol story sharing files only where
plan.md § Plan traps 8 shows their hunks never meet.
