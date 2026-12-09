# Implementation Plan: Focus Knows Tonight's Optics

**Branch**: `075-focus-knows-tonights-optics` | **Spec**: [spec.md](spec.md)

## Summary

Four stories from the field night of 2026-12-07 (triage § C), side by side. US1 makes a tile
asked for a one-off reading (never kept, never setup evidence; an old `fixed` region read as
none) and takes a focus check at the imaging camera's exposure, held between 1 s and 10 s
(D3, D5). US2 adds *I changed the optics*, a named reset that forgets the aim point, its aim
readings, the focus region and the focus record and re-opens `imaging_focus`, and names a
focus record of another scale in `imaging_focus`'s reason (D1, D2). US3 keeps the finder
camera's field with the aim point, re-opens `line_up` while the field differs by more than
5%, and lets the first aim reading in a new field replace the old ones (D1). US4 gives the
focus star a centred, crisp close-up and a labelled history line, and lets Start send the
new reset (D4). No edges: width 4, chain 1.

## Technical Context

- **Language**: Rust (axum), `crates/finder`; TypeScript and React in
  `crates/finder/web/src` (US4 only).
- **Gates** (`ergane.yaml`, unchanged since 360dd512): `lint` = `cargo fmt --all --check`,
  `cargo clippy --workspace --all-targets --all-features --locked -- -D warnings` and the
  two `cargo doc -D warnings` runs; `test` = the page's `npm ci` and build, `cargo nextest
  run --workspace --all-targets --all-features --locked`, `cargo test --workspace --locked
  --doc`, then the page's typecheck, `format:check`, `npm test` and `CI=1 npm run e2e`.
- **Storage**: `session.json`'s `setup` gains `aim_fov_deg` (US3); `focus.json` and
  `relation.json` keep their formats.
- **Constraints**: no crate or npm package added; `Cargo.toml`, `Cargo.lock`, `package.json`
  and `proto/` unchanged; no MCP tool's arguments changed (one description, `reset_setup`);
  nothing under `crates/finder/web/dist` committed (#525).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, solving and the focus reading's measure are untouched; only which region and exposure a reading uses, and what setup makes of kept results, change. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Twelve existing tests or helpers are edited by owner approvals 1 to 11, each keeping its check or changing it only as D2, D4 or D5 says; no check is dropped. |
| III. Tests first, independent expectations | Oracles: the scripted solver's answers and the regions it was asked for, the simulator's set focus error, field and eyepiece pixel, hand-written files, the spec's literal bounds and words, and values read back from another route. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, from local sources only: a chart or sparkline component for the history line and an image-crop component for the close-up (the page's `package.json` has none; `node_modules` is not in the worktree, so nothing is installed to reuse), a focus or HFD tool in `reference-solutions/` (cedar-detect, cedar-solve and tetra3: detection and solving only, no focusing view), and a field or scale comparison in the solver crates (none needed: one ratio). Taken: none. The close-up is one `svg` with one `image`, and the line one `polyline` a run of frames, which the page already draws by hand for the bars; a chart library would be a `package.json` change for two marks. |

## Project Structure

```text
crates/finder/src/imaging/focus/run.rs              US1 (check exposure, tile read once, view's tile), US2 (Imaging::forget_focus)
crates/finder/src/imaging/focus.rs                  US1 (describe drops a fixed region), US2 (Kept::forget, Kept::set_aside_scale)
crates/finder/src/setup.rs                          US1 (aid evidence filter), US2 (optics reset, resets list, scale reason), US3 (Record field, field rule, 120″ skip)
crates/finder/src/imaging/mod.rs                    US2 (ChecklistReads.focus_scales)
crates/finder/src/mcp/tools.rs                      US2 (reset_setup's description)
crates/finder/src/session.rs                        US3 (the aim point's field at every aim change)
crates/finder/src/imaging/relation.rs               US3 (drop and hand over at another finder scale)
crates/finder/README.md                             US1 (## Focus), US2 (## Setup checklist, MCP list), US3 (### The measured aim point, ## Setup checklist)
GLOSSARY.md                                         US1 (Focus region, Field read)
crates/finder/tests/console/focus_tile_once.rs      US1 new (eight tests and the focus rig); console/main.rs its mod line
crates/finder/tests/console/imaging_focus_aid.rs    US1 (owner approval 1)
crates/finder/tests/console/imaging_focus_star_run.rs US1 (owner approvals 2, 3)
crates/finder/tests/console/stack_unmeasured.rs     US1 (owner approval 4)
crates/finder/tests/console/imaging_focus_check.rs  US1 (owner approval 5)
crates/finder/tests/mcp/imaging_focus.rs            US1 (owner approval 6)
crates/finder/tests/console/setup_optics.rs         US2 new (six tests and the kept rig); console/main.rs its mod line
crates/finder/tests/console/setup_kind.rs           US2 (owner approval 7)
crates/finder/tests/console/setup_finder_field.rs   US3 new (six tests and the kept rig); console/main.rs its mod line
crates/finder/web/src/components/FocusBlock.tsx     US4 (close-up, history line)
crates/finder/web/src/components/StartPage.tsx      US4 (the optics reset)
crates/finder/web/src/api.ts                        US4 (postSetupReset's type)
crates/finder/web/src/components/FocusCloseUp.test.tsx US4 new (four tests)
crates/finder/web/src/components/FocusBlock.test.tsx US4 (owner approvals 8, 9, 10)
crates/finder/web/e2e/imaging-focus-star.spec.ts    US4 (owner approval 11)
DESIGN.md                                           US4 (Focus block paragraph)
.impeccable/design.json                             US4 (Focus block description)
```

## Interfaces

### A tile read once; the check's exposure (US1)

- `focus/run.rs`: `pub const CHECK_EXPOSURE_MIN_MS: f64 = 1000.0;` and `pub const
  CHECK_EXPOSURE_MAX_MS: f64 = 10_000.0;` with doc comments (the bounds of a check's own
  exposure, D3). In `focus_start` (`crates/finder/src/imaging/focus/run.rs:589`), with
  `ask.check` and no `ask.exposure_ms`: the exposure is `held.settings`' `exposure_ms`
  (`FOCUS_EXPOSURE_MS` when there are no settings), clamped to the two bounds and then to the
  camera's own `exposure_ms` range; every other start keeps `ask.exposure_ms` or
  `FOCUS_EXPOSURE_MS`. The run's check (`crates/finder/src/imaging/run/console.rs:556-560`)
  is unchanged and gets the rule through `focus_start`.
- `focus/run.rs`, `steps` (`crates/finder/src/imaging/focus/run.rs:796-806`): `Some(tile) =>
  (tile, false)`, with no `keep_tile`. The run carries the tile it was asked for; `AidView`
  gains `tile: Option<TileView>` (`{col, row}`, skipped while `None`), set from it for the
  run's whole life. The field read's `fixed` filter
  (`crates/finder/src/imaging/focus/run.rs:1002`) may go: nothing is ever kept `fixed`.
- `focus.rs`, `Kept::describe` (`crates/finder/src/imaging/focus.rs:521-546`): a stored region
  whose `source` is `Fixed` is taken as none. `Source::Fixed` and `KeptRegion::fixed` stay (an
  older file's word; the library tests at
  `crates/finder/tests/console/imaging_focus_region.rs:556-595` write one).
- `setup.rs`, the aid's evidence (`crates/finder/src/setup.rs:242-247`): the filter also
  requires `aid.tile.is_none()`.
- README `## Focus`: the sentence at `crates/finder/README.md:1445-1448` becomes "Without
  `star`, `POST /api/imaging/focus` with `find`, or with no focus region kept, takes one
  whole-sensor imaging frame, measures the nine tiles and keeps the sharpest; `tile`
  (`{col, row}`, each 0 to 2) reads that tile for this run only and never becomes the focus
  region: it needs no whole-sensor frame, its readings are judged and noted as any, and the
  setup checklist takes no evidence from it." The field read's "A region fixed by hand is
  read as it stands, without a search." (`crates/finder/README.md:1420-1421`) and "unless the
  region was fixed by hand" (`crates/finder/README.md:1543`) go. After "and notes nothing in
  the record." (`crates/finder/README.md:1532`): "A focus check without `exposure_ms` takes
  its frames at the imaging camera's exposure, held between 1 s and 10 s, so it sees the
  stars the subs see; the focus aid and the Focus button keep their own Focus frame time."
- `GLOSSARY.md`: **Focus region** (`GLOSSARY.md:242`) and **Field read** (`GLOSSARY.md:258`)
  as FR-006 says; "a pass through focus on the focus aid or the focus star" in **Focus
  record** stays (`crates/finder/tests/mcp/imaging_focus_star.rs:135-141` reads it).

### I changed the optics; another scale's record (US2)

- `focus.rs`: `Kept::forget(&mut self)`: region, scale, both parts and their altitudes to
  none, then `save` (the file keeps `format` and `camera` only); nothing before the camera is
  described. `Kept::set_aside_scale(&self, scale: Option<f64>) -> Option<f64>`: the record's
  own scale while `foreign(scale)` (`crates/finder/src/imaging/focus.rs:739-744`), else none.
  Both go after `foreign`, so US1's `describe` edit stays apart.
- `focus/run.rs`: `impl Imaging { pub fn forget_focus(&self) }` beside `focus_left`
  (`crates/finder/src/imaging/focus/run.rs:1690-1697`), calling `held.focus.kept.forget()`.
- `imaging/mod.rs`: `ChecklistReads` (`crates/finder/src/imaging/mod.rs:416-421`) gains
  `focus_scales: Option<(f64, f64)>`, the record's scale and the one in force while the
  record is another scale's, filled in `checklist_reads`
  (`crates/finder/src/imaging/mod.rs:471-502`) from the `Kept` it reads.
- `setup.rs`: `resets` (`crates/finder/src/setup.rs:402-425`) gains the optics entry third;
  `reset` (`crates/finder/src/setup.rs:893-921`) gains `"optics"`: `forget_centred`,
  `set_aim(None, now)`, then the imaging part's `forget_aim_readings` and `forget_focus`,
  then `update_setup` inserting the redo `{at: now, reason: "The optics changed"}` for
  `imaging_focus`; `imaging_focus` (`crates/finder/src/setup.rs:449-521`) sets FR-010's
  state and reason after the re-open block (`crates/finder/src/setup.rs:511-514`) and
  before the put-back's.
- `mcp/tools.rs`: `reset_setup`'s description (`crates/finder/src/mcp/tools.rs:1706`) gains
  "; what optics, I changed the optics, clears the aim point, its aim readings, the focus
  region and the focus record, and re-opens the imaging focus step until tonight's result".
- README: after `crates/finder/README.md:745-747`, the sentence of US2-S6; the MCP list's
  `reset_setup` line (`crates/finder/README.md:249-251`) gains "; `optics` forgets the aim
  point, its aim readings, the focus region and the focus record".

### The aim point's field (US3)

- `setup.rs`: `Record` (`crates/finder/src/setup.rs:76-95`) gains `aim_fov_deg:
  Option<f64>` (`serde(default, skip_serializing_if = "Option::is_none")`).
- `session.rs`: at every change of the aim point while a kind is set, beside each write of
  `setup.times.aim`, set `next.setup.aim_fov_deg` to the live field: in `set_aim`
  (`crates/finder/src/session.rs:2116-2141`) `aim.and(values.field's fov_deg)`; in
  `set_measured_aim` (`crates/finder/src/session.rs:2143-2163`) when it applies; at the
  held aim's application and the centring's re-take in `record_exposed_pointing`
  (`crates/finder/src/session.rs:1928-1941`, `crates/finder/src/session.rs:1966-1975`) the
  applying frame's `fov_deg()`. A refinement updates it although it keeps `times.aim`.
  With 074 landed these are the places that set `aim_changed_at` (074 plan § The aim point).
- `relation.rs`: `pub const SCALE_TOLERANCE: f64 = 0.05;` (doc: pixels of a finder camera
  scale this far from the newest reading's mean something else). `Window::take`
  (`crates/finder/src/imaging/relation.rs:436-478`): after the frame-size drop
  (`crates/finder/src/imaging/relation.rs:439-449`), drop the same way when the newest held
  or set-aside reading's `finder_arcsec_per_px` differs from the new one's by more than the
  tolerance; report it so that `Relation::take`
  (`crates/finder/src/imaging/relation.rs:712-753`) hands the median over without
  `should_apply`. The outcome stays `measured`.
- `setup.rs`, `checklist` (`crates/finder/src/setup.rs:188-425`): the aim point's field is
  `record.aim_fov_deg`, else the median of `finder_width × finder_arcsec_per_px / 3600` over
  `imaging_reads.aim_readings`; the live field is `view.field`'s `fov_deg`. The 120″ loop
  (`crates/finder/src/setup.rs:274-300`) skips a reading whose field differs from the aim
  point's by more than 5%. `line_up` takes both fields and, last
  (`crates/finder/src/setup.rs:559-569` is the re-open block before it), sets FR-015's
  state and reason.
- README: in `### The measured aim point`, after "since its pixels mean something else."
  (`crates/finder/README.md:1367-1369`): the sentence of US3-S6 with "...whatever its
  distance from the one in force, since its pixels mean something else too." In `## Setup
  checklist`, the paragraph after the reset sentence: "`line_up` is not done while the
  finder camera's field differs by more than 5% from the field the aim point was set in; the
  first aim reading in the new field replaces the old ones, or tap again."

### The focus view (US4)

- `FocusBlock.tsx`, `StarPart` (`crates/finder/web/src/components/FocusBlock.tsx:119-157`):
  in place of the window `img` (`crates/finder/web/src/components/FocusBlock.tsx:148-154`),
  the close-up of FR-019: `const CLOSE = 96;` sensor pixels, an `svg` `role="img"`,
  `aria-label` "The focus star close up, imaging frame N", `width`/`height` 240,
  `viewBox` `${x − 48} ${y − 48} 96 96` from `star.x`, `star.y`, class `photo block border
  border-ink bg-photo [image-rendering:pixelated]`, one `image` with `href` the frame's
  `preview.jpg`, `x`, `y`, `width`, `height` from `star.window`, `preserveAspectRatio`
  `none`. Placed after the size line, before "Best so far".
- `FocusBlock.tsx`: a `StarHistory` in place of `<History values={star.history} star />`:
  the last 60, the same `aria-label` and `data-focus-history`, `viewBox` `0 0 ${n × 4} 40`,
  one `polyline` a run of numbers (FR-020), then `<p className="quiet">Smallest S px ·
  largest L px</p>`. `History` (the bars) stays for the region aid's reading.
- `StartPage.tsx`, `reset` (`crates/finder/web/src/components/StartPage.tsx:387-407`):
  `what === "setup" || what === "aim_point" || what === "optics"` posts it.
- `api.ts`: `postSetupReset(what: "setup" | "aim_point" | "optics")`
  (`crates/finder/web/src/api.ts:125`).
- `DESIGN.md:507`: "...a history of ink bars drawn with currentColor. Its window picture
  belongs to the last measured star frame..." becomes "...a history line with its smallest
  and largest sizes, drawn with currentColor, and a close-up of the focus star, 96 sensor
  pixels drawn 240 pixels across with crisp pixels, which belongs to the last measured star
  frame..."; "the star's window" becomes "the close-up". `.impeccable/design.json`'s `Focus
  block` description: "ink history and the last measured window picture" becomes "a history
  line with its smallest and largest sizes, and a close-up of the last measured star frame
  centred on the star".

## What was read, and what was not run

Read at 3e6745bc: every cite in spec.md § Clarifications; `focus.rs` whole; `focus/run.rs`
(`focus_start`, `steps`, `field_read`, `note`, `check_ends`, the view); `focus/aid.rs`
(`push`, settling); `run/console.rs`'s focus adapter; `run.rs`'s focus check loop;
`setup.rs` whole; `session.rs` (`Aim`, `AimView`, `FieldView`, the aim writes, the stored
session); `relation.rs` (`Window::take`, `Relation::take`, `should_apply`); `imaging/mod.rs`
(`ChecklistReads`); `mcp/tools.rs` (`set_focus_aid`, `reset_setup`); the README's setup,
aim point and focus sections; GLOSSARY; DESIGN.md and design.json's Focus block;
`FocusBlock.tsx`, `ImageRows.tsx`, `StartPage.tsx`, `FocusTool.tsx`; the tests in § Test
impact; 032, 033, 062 and 066's FRs named in spec.md; 073 and 074's trios (read only). The
field night's report, its `C2-tiles.txt`, `state.jsonl` (finder field and imaging scale per
minute), the N3 screenshot, and the 11-26 and 11-29 nights' solve records.

Not run: nothing was built, and no test was run (no probe build, the owner, 2026-12-04).
These rest on reading alone:
- that the console's imaging exposure in force is 1000 ms until set
  (`crates/finder/src/imaging/mod.rs:47`), so every check test that sets none keeps 1 s;
- that the sim console's solver gives `good` on tile (1, 1) against the 3.0 px earlier record
  (US1-S4) and `clearly_out` on tile (2, 2) at a focus error of 3 (US1-S3), as its `find` and
  check do in `crates/finder/tests/console/setup_kept.rs:428-452`;
- that the simulator's finder camera solves at 12.4° and 15° with the test database
  (10° to 30°) and that `Simulator::set_optics` moves the eyepiece pixel the imaging camera
  follows (`crates/simulator/src/optics.rs:122-126`);
- that `SimulatedSolver::new(sim)` without noise ties every tile, so `find` keeps (0, 0) in
  approval 2's rig as in `crates/finder/tests/console/imaging_focus_aid.rs:743-767`;
- that an SVG `image` load appears in the browser's resource timing (approval 11);
- every "passes unchanged" in § Test impact.

## Shapes that existing tests pin (lesson 1)

- **The tile's own frames.** Every test that starts a tile still reads that tile: the far-out
  tests (`crates/finder/tests/console/imaging_focus_far_out.rs:508`), the put-back tests
  (`crates/finder/tests/console/imaging_run_focus_restore.rs:186`,
  `crates/finder/tests/console/setup_evidence.rs:184`) and the abort test
  (`crates/finder/tests/console/imaging_abort_silent.rs:352`) assert frames, sidecars and
  put-backs, not a kept region.
- **The resets list.** `crates/finder/tests/console/setup_kind.rs:79-86` pins all four
  (approval 7); the page's fixture keeps four
  (`crates/finder/web/src/test/frame.ts:113`), so
  `crates/finder/web/src/components/StartSwitch.test.tsx:82-115` passes unchanged.
- **The README's reset sentence** is pinned verbatim by
  `crates/finder/tests/console/setup_switch.rs:357`: US2 adds a sentence and keeps it.
- **The aim point's JSON.** Tests compare `aim` as `{"x", "y"}`
  (`crates/finder/tests/console/imaging_relation.rs:896`,
  `crates/finder/tests/console/aim.rs:37`); the new field is in `setup`, never in `aim`.
- **The 120″ re-open** (`crates/finder/tests/console/setup_kept.rs:246-354`) keeps one
  finder field on both nights, so FR-014, FR-015 and FR-016 change nothing there.
- **The check description.** `crates/finder/tests/mcp/imaging_focus.rs:244-246` pins
  `set_focus_aid`'s description; this spec leaves it as it is.
- **The focus region tests that write `fixed` themselves**
  (`crates/finder/tests/console/imaging_focus_region.rs:556-595`,
  `crates/finder/tests/console/imaging_focus_record.rs:316-324`) write and read the file
  through `keep_region` and never `describe` a fixed one back.

## Rig and fixture facts (lesson 3)

- The focus rig's tiles: 1236 / 3 = 412 and 822 / 3 = 274, both multiples of 2
  (`crates/finder/src/imaging/focus.rs:129-140`), so tile (2, 2) is x 824, y 548.
- The scripted solver answers every call the same, so a search keeps the first of nine
  tied tiles, (0, 0) (`crates/finder/src/imaging/focus.rs:192-195`, `<` keeps the first).
- The simulator's horizontal field and scale: at 12° a frame pixel is about 29.78″ and
  1456 × 29.78 / 3600 = 12.04°; at 15°, 37.30″ and 15.09°; at 12.4°, 30.78″ and 12.45°. The
  live `field.fov_deg` is the camera's field itself (`crates/finder/src/sky.rs:136-138`): 12.0,
  15.0, 12.4. Both reckonings agree within 0.4%, far inside 5%.
- `stack_loop.rs`'s scripted solver answers 2.0 px unless `measure_script` names the call
  (`crates/finder/tests/console/stack_loop.rs:138-158`), so approval 4's fifth call at 1.0 px
  makes tile (1, 1) the best.
- `star()` in `crates/finder/web/src/components/FocusBlock.test.tsx:329-345` puts the star
  at (704, 384) in the window (576, 256, 256 × 256): the close-up's `viewBox` is
  `656 336 96 96`.
- A history of 8.3, 8.2, null, 8.0, 7.9: largest 8.3, so y = 40 − 36 · v / 8.3 gives 4.0,
  4.4, 5.3 and 5.7 with one decimal, at x 2, 6, 14 and 18.

## Test impact (lesson 4)

Twelve existing tests or helpers in eight files change, by approvals 1 to 11: six approvals
in US1 (D5), one in US2 (D2), four in US4 (D4, approval 10 covering two tests). New: `focus_tile_once.rs` (8), `setup_optics.rs` (6),
`setup_finder_field.rs` (6), `FocusCloseUp.test.tsx` (4). Passing unchanged by reading:
`imaging_focus_far_out.rs`, `imaging_focus_region.rs`, `imaging_focus_record.rs`,
`imaging_focus_carry.rs`, `imaging_run_focus*.rs`, `setup_evidence.rs`, `setup_kept.rs`,
`setup_switch.rs`, `setup_steps.rs`, `imaging_relation.rs`, `imaging_align*.rs`,
`mcp/imaging_focus_star.rs`, `StartSwitch.test.tsx`, `ImageFocusRow.test.tsx`,
`FocusTool.test.tsx` and `e2e/tools-focus.spec.ts` (the finder camera's own bars).

## User Story notes

- **US1** is the largest (about 81%), most of it the six approvals; its rig is its own.
- **US2** forgets through the same calls *Forget aim point* makes, plus the focus record; its
  redo is 062's mechanism, so `keep` and "only tonight's result" behave as for any re-open.
- **US3** adds a field to the setup record, not to `aim`, so no `aim` JSON changes and
  nothing is written with no kind set (062 FR-024).
- **US4** touches the star's part only; Rough, the region aid's bars, the Focus frame time
  and the Image page's layout stay.

## Verification (every story, before proposing)

Run the story's own new tests first, then the files in its record's `development` checks, then
both gates. Copy every literal word from spec.md. A failing existing test that no approval
names is an escalation with its exact output.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers D1 to D5 (spec.md § Owner decisions) and the Sol-only list
   (§ Builders).
2. 074 has landed and the seat has re-anchored US3's `session.rs` cites on it (spec.md
   § Assumptions); 073 has landed before it.
3. Cynical review round 1, folded; a narrow review of the fold if the seat asks for one.

## Outside the factory

On the next field night with new optics: call `reset_setup {"what":"optics"}` (or press *I
changed the optics*) before `set_session_kind`, and confirm `imaging_focus` and `line_up`
open; with the finder scope's reducer on or off, confirm `line_up` names both fields without
the reset. Take the corner tiles once (`tile`) and confirm `focus.region` and
`imaging_focus` stay. Run a check with the camera at 5 s and read `exposure_ms` 5000. Have
the owner focus with the Focus button's close-up and say whether it is usable. The rig's
`focus.json` still holds the field night's `fixed` corner region: the first start after the
update searches instead (FR-004).

## Plan traps

1. **The size line.** *Check:* each story's whole diff stays under 64 KiB (65,536 B), so its
   raw estimate stays under about 47 KB (65,536 B / 1.35), and no story's estimate passes
   about 85% of it. Estimated at the measured rates: Rust code edits ×2.2, a new test file
   ×1.05, README ×3.2, page code ×1.4, a new Vitest file 1.1 KB plus 1.45 KB a scenario, an
   edit of an existing test ×2.1 its changed text (about 650 B a hunk), docs ×1.39; as raw
   KB and a share of the line (raw × 1.35 / 65,536 B):
   | Story | Parts (KB raw) | Total | % |
   |---|---|---|---|
   | US1 | focus/run.rs 1.5 → 3.3, focus.rs 0.3 → 0.7, setup.rs 0.1 → 0.2, README 1.1 → 3.5, GLOSSARY 0.5 → 0.7, focus_tile_once.rs (eight tests and the rig) 16.3 → 17.1, mod line 0.03, approvals 1 to 6 ten hunks 13.7 | 39.2 | 81 |
   | US2 | focus.rs 0.8 → 1.8, focus/run.rs 0.3 → 0.7, imaging/mod.rs 0.5 → 1.1, setup.rs 1.4 → 3.1, mcp/tools.rs 0.3 → 0.7, README 0.7 → 2.2, setup_optics.rs (six tests and the kept rig) 12.5 → 13.1, mod line 0.03, approval 7 one hunk 1.4 | 24.1 | 50 |
   | US3 | session.rs 1.4 → 3.1, relation.rs 0.6 → 1.3, setup.rs 1.2 → 2.6, README 0.6 → 1.9, setup_finder_field.rs (six tests and the kept rig) 13.5 → 14.2, mod line 0.03 | 23.1 | 48 |
   | US4 | FocusBlock.tsx 2.4 → 3.4, StartPage.tsx 0.1 → 0.14, api.ts 0.05 → 0.07, DESIGN.md 0.5 → 0.7, design.json 0.4 → 0.56, FocusCloseUp.test.tsx (four tests) 6.9, approvals 8 to 11 five hunks 6.9 | 18.7 | 39 |
   US1 is the largest, at about 81%; if its diff nears the line, its README text is the first
   to trim, never a scenario or an approval.
2. **No stand-in pinned** (lesson). No story fills another's slot: each story's scenarios
   hold with the other three built or not. US4's Start scenario renders its own setup view, so
   it passes before US2's route exists.
3. **The judge reads the words alone** (REFINEMENT-GAPS 069 US11, 070 US10). Every Then is
   literal: exact strings, regions, numbers and keys. The night check says "the day
   screenshot has more than 10,000 pixels off night red, and after Night mode is switched on
   the night screenshot has none".
4. **"Changes nothing" with the state set** (072 US2). US1-S1 keeps a found region before the
   tile; US1-S3 and S4 set the step done or redone before the tile's verdict; US2-S2 sets a
   skip, a site, a target, a kind and a kept scale before the reset; US3-S4 a kept aim point
   inside the tolerance.
5. **A reused component asked to behave anew is in the writes** (069 US1). `setup.rs` (all
   three server stories), `Kept` (US1, US2), `Window::take` (US3), `StartPage.tsx` (US4).
6. **"Passes unchanged" read from the test, not its spec** (069 US12). § Shapes cites each
   test's own lines at 3e6745bc.
7. **A named fixture must produce the value** (070 US3). § Rig and fixture facts works each
   expected number from the rig's own constants.
8. **Concurrent writers stay apart.** `setup.rs`: US1 lines 242-247, US2 lines 402-425,
   511-514 and 893-921, US3 lines 76-95, 274-300 and 559-569; `focus.rs`: US1 `describe`,
   US2 after `foreign`; `focus/run.rs`: US1 the start, `steps` and the view, US2 beside
   `focus_left`; README: separate sections; `console/main.rs`: `focus_tile_once` after
   `finder_focus_measure`, `setup_finder_field` after `setup_evidence`, `setup_optics` after
   `setup_live`. Add no import another story also adds; each story's imports serve its own
   lines.
9. **Page stories commit nothing in `dist`** (#525). US4 touches only `src`, `e2e` and the
   design files.
10. **No style attribute in the Focus block** (`crates/finder/web/src/components/FocusBlock.test.tsx:402-408`): the close-up is
    positioned by `viewBox` and `image` attributes, never by `style`.

## Risks

- **A one-off tile still notes the record.** A deliberate centre tile can make tonight's
  record, as on the field night; a corner tile rarely does. If the owner wants one-off
  readings never to touch the record, that is a later, smaller change.
- **The first night after the update** keeps the rig's aim point without its own field; the
  readings' field stands in (FR-015), and while Track holds a new aim point the fallback
  follows the new readings (spec.md § Edge Cases).
- **The close-up's picture** is the same stretched preview JPEG the old window used, cropped
  and drawn crisp; if it still reads poorly at night, the stretch is the next lever.
- **074 not landed first**: US3's cites move; the seat re-anchors.

## Builders

Scored on the five factors (the owner, 2026-12-05):

| Story | Size | Track/run state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Tier | Builder |
|---|---|---|---|---|---|---|---|
| US1 | 81% | the focus aid's region and exposure; one setup filter | 6 | `setup.rs`, `focus.rs`, `focus/run.rs`, README, `console/main.rs` | `focus/run.rs` (066) | either | Ergo |
| US2 | 50% | a reset that forgets kept results; setup rules | 1 | the same | `setup.rs` (062, 063) | either | Sol |
| US3 | 48% | the session's aim point beside 074's application; the relation's window | 0 | `setup.rs`, README, `console/main.rs` | `session.rs` (072, 074) | Sol only | Sol |
| US4 | 39% | page | 4 | none | `FocusBlock.tsx` (066), `StartPage.tsx` (063) | Ergo | Ergo |

The Sol-only list, for the owner: **US3** (the aim point Track and GoTo bring onto the target,
written at the places 074 just changed, and the relation's window: a wrong field rule sends
GoTos to a stale aim point or keeps setup open for good). One wave readies all four: US1 and
US4 on Ergo (two), US2 then US3 on Sol.

## Refinement Record

Drafted on 2026-12-08 by the plate-solver operator seat's spec agent against `main` at
3e6745bc; nothing built or run (§ What was read). Writes come from the task text. Shared
writes name, for the first 075 story that writes an existing file, the landed spec story that
last wrote it on `main` (`merge_order`; every such spec is in `depends_on_landed`). US1, US2
and US3 build side by side and share files: each later story's entry names the earlier ones
with `disposition: concurrent`, and spec.md § Work Graph declares `concurrent_with` both ways.
Every choice the record rests on is an owner decision or approval in spec.md, open until the
flip.

```yaml
version: 1
reviewed_revision: 3e6745bc7374d30220924428572afb78561f1e4f
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "focus rig, found (0,0) kept: a tile (2,2) run's every measure call has roi x 824 y 548 412x274 and none the whole sensor; focus.aid.tile {col 2,row 2} while it runs; after the stop focus.region col 0 row 0 found and focus.json region equal to before"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "after that tile run a check's every measure call has roi x 0 y 0 412x274; ended_reason done; focus.aid has no tile key"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "setup rig, imaging_focus done from a good find aid: at focus error 3 a tile (2,2) run judged clearly_out leaves imaging_focus done with null reason and no imaging_focus key in setup.redos"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "kept-record rig, imaging_focus redone: a tile (1,1) run judged good leaves imaging_focus not_done and no imaging_focus key in setup.times"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "focus.json by hand with a fixed region (2,2): focus.region absent at ready; a check's first nine measures of one whole-sensor frame (roi 0,0,1236x822); then focus.region col 0 row 0 found"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "camera exposure 5000, 30000, 200 ms with a check each, then a check with exposure_ms 2000 and a plain aid at 5000: focus.aid.exposure_ms 5000, 10000, 1000, 2000, 1000; settings.exposure_ms 5000, 30000, 200, 5000, 5000 after each"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "run rig with tonight's record and the camera at 5000 ms: at run.state stacking, focus.aid.check true, focus.aid.exposure_ms 5000, run.focus.verdict good"
        decision: "spec.md:US1-S7"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "README ## Focus holds the tile-once and the check-exposure sentences and neither fixes one nor A region fixed; the glossary Focus region entry is exactly the new text; Field read holds no as it stands"
        decision: "spec.md:US1-S8"
      - path: crates/finder/tests/console/imaging_focus_aid.rs
        status: existing
        disposition: replace
        assertion: "a_tile_is_read_once_and_find_keeps_the_region: find first keeps (0,0) found after nine whole-sensor measures; the tile (1,1) run reads only tile (1,1) and leaves (0,0) found; a plain start reads (0,0) (was: the tile kept as fixed and read by the plain start)"
        decision: "spec.md:FR-001"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: existing
        disposition: replace
        assertion: "field_read_keeps_the_found_region_and_judges_against_the_old_record: a find run records H(6) and keeps a found region; the field read ends done, field true, good, region equal to before with source found, record H(3) within 2% (was: a tile run fixing (1,1))"
        decision: "spec.md:FR-004"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: existing
        disposition: replace
        assertion: "sparse_check_reads_the_whole_sensor_and_keeps_the_kept_region: focus.json by hand with a found (1,1) region; the sparse check's whole-sensor assertions kept; region found (1,1) unchanged; focus.json byte for byte (was: a tile run fixing (1,1))"
        decision: "spec.md:FR-001"
      - path: crates/finder/tests/console/stack_unmeasured.rs
        status: existing
        disposition: replace
        assertion: "keep_focus_region: a find run with the fifth measure scripted 1.0 px keeps tile (1,1), the same 20,16,20x16 rectangle, and returns the measure log length (was: a tile run)"
        decision: "spec.md:FR-001"
      - path: crates/finder/tests/console/imaging_focus_check.rs
        status: existing
        disposition: replace
        assertion: "write_focus_file's hand-written region has source found; every check still reads tile (1,1) (was: source fixed)"
        decision: "spec.md:FR-004"
      - path: crates/finder/tests/mcp/imaging_focus.rs
        status: existing
        disposition: replace
        assertion: "the hand-written focus.json region has source found; every MCP check reads it as before (was: source fixed)"
        decision: "spec.md:FR-004"
    preserved_behavior:
      - "a tile asked for needs no whole-sensor frame, and its settled readings are judged and noted as any aid's (033 FR-025)"
      - "the far-out tile read for the time being (033 FR-037) is unchanged: imaging_focus_far_out.rs passes unchanged"
      - "a check's ending rules and its whole-sensor fallback (033 FR-026, 066 FR-019) are unchanged"
      - "a check on a camera left at the console's 1000 ms takes 1000 ms frames as today; the focus aid and the focus star keep 1000 ms unless asked"
      - "the focus star's Rough and Fine stages and the field read's judging and noting are unchanged (066)"
      - "the focus pause gives the camera back as before (054): imaging_run_focus_restore.rs passes unchanged"
      - "the stack's focus gate reads the kept region as before (068)"
      - "set_focus_aid's arguments and description are unchanged: mcp/imaging_focus.rs:244-255 passes"
    checks:
      development:
        - "cargo nextest run -p finder --test console focus_tile_once"
        - "cargo nextest run -p finder --test console imaging_focus"
        - "cargo nextest run -p finder --test console stack_unmeasured"
        - "cargo nextest run -p finder --test console setup_"
        - "cargo nextest run -p finder --test mcp imaging_focus"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/src/imaging/focus.rs
      - crates/finder/src/setup.rs
      - crates/finder/README.md
      - GLOSSARY.md
      - crates/finder/tests/console/focus_tile_once.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_focus_aid.rs
      - crates/finder/tests/console/imaging_focus_star_run.rs
      - crates/finder/tests/console/stack_unmeasured.rs
      - crates/finder/tests/console/imaging_focus_check.rs
      - crates/finder/tests/mcp/imaging_focus.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/focus/run.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US6
        disposition: merge_order
        reason: "075 depends_on_landed 066, whose US6 last changed focus/run.rs (05d395d9); 075's US2 writes it beside US1 (concurrent)"
      - path: crates/finder/src/imaging/focus.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US1
        disposition: merge_order
        reason: "075 depends_on_landed 066, whose US1 last changed focus.rs (9eb65503); 075's US2 writes it beside US1 (concurrent)"
      - path: crates/finder/src/setup.rs
        other_spec: 063-console-pages-share-a-frame
        other_story: US16
        disposition: merge_order
        reason: "075 depends_on_landed 063, whose US16 last changed setup.rs (9ef08a0e); 075's US2 and US3 write it beside US1 (concurrent)"
      - path: crates/finder/README.md
        other_spec: 069-observe-shows-one-target-first
        other_story: US9
        disposition: merge_order
        reason: "075 depends_on_landed 069, whose US9 last changed README.md (a81a7261); 075's US2 and US3 write it beside US1 (concurrent)"
      - path: GLOSSARY.md
        other_spec: 063-console-pages-share-a-frame
        other_story: US8
        disposition: merge_order
        reason: "075 depends_on_landed 063, whose US8 last changed GLOSSARY.md (2566c487)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US1
        disposition: merge_order
        reason: "075 depends_on_landed 072, whose US1 last changed tests/console/main.rs (129d24b1); 075's US2 and US3 add their own mod lines beside US1 (concurrent)"
      - path: crates/finder/tests/console/imaging_focus_aid.rs
        other_spec: 033-focus-reading-and-aid
        other_story: US5
        disposition: merge_order
        reason: "075 depends_on_landed 033, whose US5 last changed imaging_focus_aid.rs (c8d30d26)"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US6
        disposition: merge_order
        reason: "075 depends_on_landed 066, whose US6 last changed imaging_focus_star_run.rs (05d395d9)"
      - path: crates/finder/tests/console/stack_unmeasured.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US1
        disposition: merge_order
        reason: "075 depends_on_landed 068, whose US1 last changed stack_unmeasured.rs (14a7b947)"
      - path: crates/finder/tests/console/imaging_focus_check.rs
        other_spec: 033-focus-reading-and-aid
        other_story: US8
        disposition: merge_order
        reason: "075 depends_on_landed 033, whose US8 last changed imaging_focus_check.rs (9e670694)"
      - path: crates/finder/tests/mcp/imaging_focus.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US7
        disposition: merge_order
        reason: "075 depends_on_landed 066, whose US7 last changed tests/mcp/imaging_focus.rs (f8fdb468)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "kept rig, both steps kept: the optics reset answers resets[2] = optics, I changed the optics, its clears words; no aim; relation.json without readings and set_aside; focus.json keys exactly format and camera; no focus record or region; line_up not_done with the unavailable words and no kept; imaging_focus not_done with reason The optics changed and no kept; setup.redos.imaging_focus reason The optics changed, at between the times read before and after"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "with darks_flats skipped: site, target, session_kind, camera_settings, relation.scale, setup.kind, setup.kind_set_at and setup.skips equal before and after the reset"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "after the reset with Track tracking: keep on imaging_focus answers 409 nothing is kept for imaging_focus; a find aid judged good makes imaging_focus done with null reason; a check ends done, good, reference.of tonight, record with tonight and no earlier"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "MCP reset_setup optics: structuredContent.setup imaging_focus not_done with reason The optics changed; tools/list reset_setup description contains the optics clause"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "kept-record rig with arcsec_per_px 1.10, imaging_focus kept done; after one imaging solve imaging_focus not_done with reason The imaging scale changed from 1.10″ to S″ a pixel since the focus record was made (S the relation scale, two decimals); no imaging_focus key in setup.redos"
        decision: "spec.md:US2-S5"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "README ## Setup checklist holds the optics sentence and the MCP list's reset_setup line holds the optics clause"
        decision: "spec.md:US2-S6"
      - path: crates/finder/tests/console/setup_kind.rs
        status: existing
        disposition: replace
        assertion: "resets lists five, optics third with its name and clears words (was: four)"
        decision: "spec.md:FR-008"
    preserved_behavior:
      - "Start setup again and Forget aim point answer as before; the README's existing reset sentence stays verbatim (setup_switch.rs:357)"
      - "keep and redo on kept results behave as 062 FR-020 to FR-022 say (setup_kept.rs passes unchanged)"
      - "a focus record whose scale matches, or that has none, judges as before (033 FR-013)"
      - "the relation's kept scale is not forgotten by the reset"
    checks:
      development:
        - "cargo nextest run -p finder --test console setup_optics"
        - "cargo nextest run -p finder --test console setup_"
        - "cargo nextest run -p finder --test console imaging_focus"
        - "cargo nextest run -p finder --test mcp setup_"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus.rs
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/setup.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/console/setup_optics.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/setup_kind.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/focus.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits Kept::describe; US2 adds two methods after foreign, two hundred lines below"
      - path: crates/finder/src/imaging/focus/run.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits focus_start, steps and the view; US2 adds one method beside focus_left"
      - path: crates/finder/src/setup.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits the aid filter at lines 242-247; US2 the resets list, imaging_focus's end and reset"
      - path: crates/finder/README.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits ## Focus; US2 ## Setup checklist and the MCP list"
      - path: crates/finder/tests/console/main.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "one mod line each in sorted places: focus_tile_once and setup_optics"
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US8
        disposition: merge_order
        reason: "075 depends_on_landed 062, whose US8 last changed imaging/mod.rs (5ead4087)"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US2
        disposition: merge_order
        reason: "075 depends_on_landed 072, whose US2 last changed mcp/tools.rs (c6e7367c)"
      - path: crates/finder/tests/console/setup_kind.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US4
        disposition: merge_order
        reason: "075 depends_on_landed 062, whose US4 last changed setup_kind.rs (dd429430)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "kept rig, tonight's field 15° and eyepiece (750,420): line_up not_done with reason The finder camera's field changed from 12.0° to 15.0° since the aim point was set; aim unchanged; no line_up redo; the same reason with setup.aim_fov_deg removed (12.0 from the readings)"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "one imaging solve with Track off: outcome measured; relation.json one reading with that frame id and no set_aside; aim within 1 px of (750,420); setup.aim_fov_deg 15.0; line_up done; no line_up redo; with the eyepiece left at (700,420) the same with aim within 1 px of (700,420)"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "Track tracking: after a solve relation.held true, aim unchanged, line_up not_done with the field reason, no line_up redo; after Track off and a newer live pointing, aim within 1 px of (750,420) and line_up done"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "tonight's field 12.4°: line_up done with kept.what aim_point and null reason"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "visual kind, a tap: setup.aim_fov_deg 12.0; at field 15° line_up not_done with the field reason; after a second tap setup.aim_fov_deg 15.0 and line_up done"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "README ### The measured aim point holds the scale drop sentence and ## Setup checklist the line_up field sentence"
        decision: "spec.md:US3-S6"
    preserved_behavior:
      - "032's window, outliers and 10″ step are unchanged for readings at one finder camera scale; a frame of another size still drops everything"
      - "062 decision 2's 120″ re-open of a kept measured aim point is unchanged at one field (setup_kept.rs passes unchanged)"
      - "the aim point's JSON in the session view and session.json stays {x, y}; with no kind set session.json gains nothing"
      - "074's application of a measured aim point (FR-001, FR-002) and the centring are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console setup_finder_field"
        - "cargo nextest run -p finder --test console setup_"
        - "cargo nextest run -p finder --test console imaging_relation"
        - "cargo nextest run -p finder --test console imaging_align"
        - "cargo nextest run -p finder --test motion centre"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/session.rs
      - crates/finder/src/imaging/relation.rs
      - crates/finder/src/setup.rs
      - crates/finder/README.md
      - crates/finder/tests/console/setup_finder_field.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 072-console-tracks-here-and-serves-the-stack
        other_story: US3
        disposition: merge_order
        reason: "075 depends_on_landed 072, whose US3 last changed session.rs at 3e6745bc (99aa8f92); 074 writes it before this spec builds, and the seat re-anchors on it"
      - path: crates/finder/src/imaging/relation.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US8
        disposition: merge_order
        reason: "075 depends_on_landed 062, whose US8 last changed relation.rs (5ead4087)"
      - path: crates/finder/src/setup.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits the aid filter at lines 242-247; US3 the record's field, the 120″ loop and line_up"
      - path: crates/finder/src/setup.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US2
        disposition: concurrent
        reason: "US2 edits the resets list, imaging_focus's end and reset; US3 the record's field, the 120″ loop and line_up"
      - path: crates/finder/README.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits ## Focus; US3 ### The measured aim point and a paragraph of ## Setup checklist"
      - path: crates/finder/README.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US2
        disposition: concurrent
        reason: "US2 adds one sentence after the reset sentence and edits the MCP list; US3 adds the paragraph after US2's sentence's paragraph and edits ### The measured aim point"
      - path: crates/finder/tests/console/main.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "one mod line each in sorted places: focus_tile_once and setup_finder_field"
      - path: crates/finder/tests/console/main.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US2
        disposition: concurrent
        reason: "one mod line each in sorted places, two lines apart: setup_finder_field and setup_optics"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/web/src/components/FocusCloseUp.test.tsx
        status: new
        disposition: add
        assertion: "the close-up img The focus star close up, imaging frame 12 is an svg 240x240, viewBox 656 336 96 96, class photo and [image-rendering:pixelated], one image href /api/imaging/frames/12/preview.jpg at x 576 y 256 256x256 preserveAspectRatio none; no img named The focus star's window, imaging frame 12; no style attribute in the Focus region"
        decision: "spec.md:US4-S1"
      - path: crates/finder/web/src/components/FocusCloseUp.test.tsx
        status: new
        disposition: add
        assertion: "history 8.3, 8.2, null, 8.0, 7.9: the img Sizes of the focus star over the last 5 frames has no rect and two polylines with points 2,4.0 6,4.4 and 14,5.3 18,5.7, stroke currentColor, fill none; text Smallest 7.90 px · largest 8.30 px"
        decision: "spec.md:US4-S2"
      - path: crates/finder/web/src/components/FocusCloseUp.test.tsx
        status: new
        disposition: add
        assertion: "Start with an optics reset listed: More then I changed the optics posts /api/setup/reset {what optics} then GET /api/setup; status Done: I changed the optics."
        decision: "spec.md:US4-S3"
      - path: crates/finder/web/e2e/imaging-focus-star.spec.ts
        status: existing
        disposition: replace
        assertion: "the close-up img The focus star close up, imaging frame N visible after its preview.jpg is in the resource timing; no horizontal scroll; day screenshot more than 10,000 pixels off night red; night screenshot none (was: the window img and its naturalWidth)"
        decision: "spec.md:US4-S4"
      - path: crates/finder/web/src/components/FocusCloseUp.test.tsx
        status: new
        disposition: add
        assertion: "DESIGN.md's Focus block paragraph holds the close-up and history line words and not ink bars; design.json's Focus block description holds close-up and history line"
        decision: "spec.md:US4-S5"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "US8-S3: one polyline of twelve points, stroke currentColor, fill none, and the line Smallest 7.85 px · largest 8.30 px; every other assertion kept (was: twelve rect bars)"
        decision: "spec.md:FR-020"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "sixty sizes with a gap: viewBox 0 0 240 40, one polyline of 59 points, its last x 234; the no-style and currentColor loop kept (was: 59 rects, the last at x 232)"
        decision: "spec.md:FR-020"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "US9-S2: the img The focus star close up, imaging frame 12 is an svg of class photo whose image href is /api/imaging/frames/12/preview.jpg; the frame-13 check kept; no img named The focus star close up during the field read (was: the window img)"
        decision: "spec.md:FR-019"
    preserved_behavior:
      - "Rough's whole frame and close-up pictures, the region aid's bars, the Focus frame time, the buttons and every line of the focus star are unchanged"
      - "the Image page's rows and layout (070) and the finder camera's focus view (FocusTool) are unchanged"
      - "every picture stays .photo and every mark currentColor, so night stays red-only"
      - "StartSwitch.test.tsx's four resets pass unchanged"
    checks:
      development:
        - "npm --prefix crates/finder/web test -- FocusCloseUp FocusBlock StartSwitch ImageFocusRow"
        - "npm --prefix crates/finder/web run typecheck"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/web/src/components/FocusBlock.tsx
      - crates/finder/web/src/components/StartPage.tsx
      - crates/finder/web/src/api.ts
      - crates/finder/web/src/components/FocusCloseUp.test.tsx
      - crates/finder/web/src/components/FocusBlock.test.tsx
      - crates/finder/web/e2e/imaging-focus-star.spec.ts
      - DESIGN.md
      - .impeccable/design.json
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/web/src/components/FocusBlock.tsx
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US9
        disposition: merge_order
        reason: "075 depends_on_landed 066, whose US9 last changed FocusBlock.tsx (a7256578)"
      - path: crates/finder/web/src/components/StartPage.tsx
        other_spec: 063-console-pages-share-a-frame
        other_story: US24
        disposition: merge_order
        reason: "075 depends_on_landed 063, whose US24 last changed StartPage.tsx (16f07368)"
      - path: crates/finder/web/src/api.ts
        other_spec: 070-image-holds-the-run-first
        other_story: US14
        disposition: merge_order
        reason: "075 depends_on_landed 070, whose US14 last changed api.ts (efe1f28e)"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        other_spec: 070-image-holds-the-run-first
        other_story: US3
        disposition: merge_order
        reason: "075 depends_on_landed 070, whose US3 last changed FocusBlock.test.tsx (40a8ad89)"
      - path: crates/finder/web/e2e/imaging-focus-star.spec.ts
        other_spec: 070-image-holds-the-run-first
        other_story: US1
        disposition: merge_order
        reason: "075 depends_on_landed 070, whose US1 last changed imaging-focus-star.spec.ts (b7f49444)"
      - path: DESIGN.md
        other_spec: 070-image-holds-the-run-first
        other_story: US12
        disposition: merge_order
        reason: "075 depends_on_landed 070, whose US12 last changed DESIGN.md (360dd512)"
      - path: .impeccable/design.json
        other_spec: 070-image-holds-the-run-first
        other_story: US12
        disposition: merge_order
        reason: "075 depends_on_landed 070, whose US12 last changed design.json (360dd512)"
    open_questions: []
```
