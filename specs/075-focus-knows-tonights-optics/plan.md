# Implementation Plan: Focus Knows Tonight's Optics

**Branch**: `075-focus-knows-tonights-optics` | **Spec**: [spec.md](spec.md)

## Summary

Six stories from the field night of 2026-12-07 (triage § C), folded with cynical review
round 1. US1 makes a tile asked for a one-off reading that changes nothing kept (D5). US2
takes a focus check at the imaging camera's exposure, held between 1 s and 10 s (D3), and
judges every reading against tonight's part of the focus record whenever tonight has one
(D6). US3 makes Redo on a kept step set aside what it kept (the earlier nights' focus record
and the focus region; the aim point and its readings) until Keep, *Start setup again* or
tonight's result, and refuses it under a running holder unless `stop` (D2). US4 adds *I
changed the optics*, Redo on both steps in one press with tonight's focus part and the
imaging scale forgotten, the kept steps' optics question, and names a focus record of
another scale (D1, D2). US5 keeps the finder camera's scale with the aim point, re-opens
`line_up` while it differs by more than 5%, lets the first aim reading at a new scale
replace the old ones, and refuses Keep while a kept step reads not done for evidence (D1).
US6 gives the focus star a centred close-up at a whole-number zoom and a history line that
shows change, names a one-off tile, drops two lines, and lets Start send the new reset (D4).
Width 3, longest chain 3 (US1/US2 → US3 → US4/US5).

## Technical Context

- **Language**: Rust (axum), `crates/finder`; TypeScript and React in
  `crates/finder/web/src` (US6 only).
- **Gates** (`ergane.yaml`, unchanged since 360dd512): `lint` = `cargo fmt --all --check`,
  `cargo clippy --workspace --all-targets --all-features --locked -- -D warnings` and the
  two `cargo doc -D warnings` runs; `test` = the page's `npm ci` and build, `cargo nextest
  run --workspace --all-targets --all-features --locked`, `cargo test --workspace --locked
  --doc`, then the page's typecheck, `format:check`, `npm test` and `CI=1 npm run e2e`.
- **Storage**: `focus.json`'s record gains `earlier_set_aside` (US3); `session.json`'s
  `setup` gains `set_aside_aim` (US3) and `aim_finder_arcsec_per_px` (US5); `relation.json`
  keeps its format (US4 empties its scale).
- **Constraints**: no crate or npm package added; `Cargo.toml`, `Cargo.lock`, `package.json`
  and `proto/` unchanged; MCP: `set_setup_step` (US3) and `reset_setup` (US4) gain an
  optional `stop` and new description words, no other tool changes; nothing under
  `crates/finder/web/dist` committed (#525).

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, solving and the focus reading's measure are untouched; only which region, exposure and record a reading uses, and what setup makes of kept results, change. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Seventeen existing tests or helpers are edited by owner approvals 1 to 16, each keeping its check or changing it only as D2, D4, D5 or D6 says; no check is dropped. |
| III. Tests first, independent expectations | Oracles: the scripted solver's answers and the regions it was asked for, the simulator's set focus error, field and eyepiece pixel, the pinhole's own scale, hand-written files, the spec's literal bounds and words, and values read back from another route or file. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, from local sources only: a chart or sparkline component for the history line and an image-crop component for the close-up (the page's `package.json` has none; nothing is installed to reuse), a focus or HFD view in `reference-solutions/` (cedar-detect, cedar-solve and tetra3: detection and solving only), Rough's own `crop.jpg` (058; for a 256-pixel window it is the whole window, so it does not crop the star), and a scale comparison in the solver crates (none needed: 033's `SCALE_TOLERANCE` is reused). Taken: none. The close-up is one `svg` with one `image`, the line one `polyline` a run of frames, which the page already draws by hand for the bars; a chart library would be a `package.json` change for two marks. |

## Project Structure

```text
crates/finder/src/imaging/focus/run.rs              US1 (tile read once, view's tile), US2 (check exposure), US3 (set-aside calls, view mark), US4 (optics call)
crates/finder/src/imaging/focus.rs                  US1 (describe drops a fixed region), US2 (reference), US3 (set-aside part, save fix), US4 (forget tonight, file without a camera, set_aside_scale)
crates/finder/src/setup.rs                          US1 (aid evidence filter), US3 (Redo sets aside, stop, refusal, restore), US4 (optics reset, resets list, check, scale reason), US5 (record field, 120″ skip, line_up rule, keep rule)
crates/finder/src/session.rs                        US3 (set aside and restore the aim point), US5 (the aim point's scale)
crates/finder/src/imaging/mod.rs                    US4 (ChecklistReads.focus_scales)
crates/finder/src/imaging/relation.rs               US4 (forget_scale), US5 (drop and hand over at another finder camera scale)
crates/finder/src/mcp/tools.rs                      US3 (set_setup_step's stop and words), US4 (reset_setup's stop and words)
crates/finder/README.md                             US1, US2 (## Focus), US3, US4 (## Setup checklist, MCP list), US5 (### The measured aim point)
GLOSSARY.md                                         US1 (Focus region, Field read), US2 (Focus record)
crates/finder/tests/console/focus_tile_once.rs      US1 new (six tests and the focus rig); console/main.rs its mod line
crates/finder/tests/console/imaging_focus_aid.rs    US1 (owner approval 1)
crates/finder/tests/console/imaging_focus_star_run.rs US1 (owner approvals 2, 3)
crates/finder/tests/console/stack_unmeasured.rs     US1 (owner approval 4)
crates/finder/tests/console/imaging_focus_check.rs  US1 (owner approvals 5, 8), US2 (owner approval 10)
crates/finder/tests/mcp/imaging_focus.rs            US1 (owner approval 6)
crates/finder/tests/console/stack_gate.rs           US1 (owner approval 7)
crates/finder/tests/console/imaging_focus_tonight.rs US2 new (four tests, the focus rig and the run rig); console/main.rs its mod line
crates/finder/tests/console/imaging_focus_record.rs US2 (owner approval 9)
crates/finder/tests/console/setup_set_aside.rs      US3 new (six tests and the kept rig); console/main.rs its mod line
crates/finder/tests/console/setup_kept.rs           US3 (owner approval 11)
crates/finder/tests/console/setup_optics.rs         US4 new (eight tests and the kept rig); console/main.rs its mod line
crates/finder/tests/console/setup_kind.rs           US4 (owner approval 12)
crates/finder/tests/console/setup_finder_field.rs   US5 new (seven tests and the kept rig); console/main.rs its mod line
crates/finder/web/src/components/FocusBlock.tsx     US6 (close-up, history line, tile line, two lines dropped)
crates/finder/web/src/components/StartPage.tsx      US6 (the optics reset)
crates/finder/web/src/api.ts                        US6 (postSetupReset's type)
crates/finder/web/src/components/FocusCloseUp.test.tsx US6 new (five tests)
crates/finder/web/src/components/FocusBlock.test.tsx US6 (owner approvals 13, 14, 15)
crates/finder/web/e2e/imaging-focus-star.spec.ts    US6 (owner approval 16)
DESIGN.md                                           US6 (Focus block paragraph)
.impeccable/design.json                             US6 (Focus block description)
```

## Interfaces

### A tile read once (US1)

- `focus/run.rs`, `steps` (`crates/finder/src/imaging/focus/run.rs:796-806`): `Some(tile) =>
  (tile, false)`, with no `keep_tile`; at the start of `steps` the run is told the tile it
  was asked for (a `set_tile`-like helper beside `set_provisional`), never in `focus_start`,
  which US2 edits. `note` (`crates/finder/src/imaging/focus/run.rs:1597-1670`) judges a tile
  run's settled reading but skips `note_at` for it, as it does for a check
  (`crates/finder/src/imaging/focus/run.rs:1650-1654`). `AidView` gains `tile:
  Option<TileView>` (`{col, row}`, skipped while `None`). The field read's `fixed` filter
  (`crates/finder/src/imaging/focus/run.rs:1002`) may go.
- `focus.rs`, `Kept::describe` (`crates/finder/src/imaging/focus.rs:521-546`): a stored region
  whose `source` is `Fixed` is taken as none. `Source::Fixed` and `KeptRegion::fixed` stay
  (an older file's word; `crates/finder/tests/console/imaging_focus_region.rs:556-595`
  writes one).
- `setup.rs`, the aid's evidence (`crates/finder/src/setup.rs:242-247`): the filter also
  requires `aid.tile.is_none()`.
- README `## Focus`: the sentence at `crates/finder/README.md:1489-1492` becomes "Without
  `star`, `POST /api/imaging/focus` with `find`, or with no focus region kept, takes one
  whole-sensor imaging frame, measures the nine tiles and keeps the sharpest; `tile`
  (`{col, row}`, each 0 to 2) reads that tile for this run only and changes nothing kept: no
  whole-sensor frame, no region, no record and no setup evidence, its readings judged and
  shown." The field read's "A region fixed by hand is read as it stands, without a search."
  (`crates/finder/README.md:1464-1465`) and "unless the region was fixed by hand"
  (`crates/finder/README.md:1587`) go.
- `GLOSSARY.md`: **Focus region** (`GLOSSARY.md:242`) and **Field read** (`GLOSSARY.md:258`)
  as FR-005 says.

### The check's exposure and reference (US2)

- `focus/run.rs`: `pub const CHECK_EXPOSURE_MIN_MS: f64 = 1000.0;` and `pub const
  CHECK_EXPOSURE_MAX_MS: f64 = 10_000.0;` with doc comments, beside `FOCUS_EXPOSURE_MS`
  (`crates/finder/src/imaging/focus/run.rs:35`). In `focus_start`
  (`crates/finder/src/imaging/focus/run.rs:589`), with `ask.check` and no `ask.exposure_ms`:
  `held.settings`' `exposure_ms` (`FOCUS_EXPOSURE_MS` with no settings), clamped to the two
  bounds and then to the camera's own `exposure_ms` range; every other start as today. The
  run's check (`crates/finder/src/imaging/run/console.rs:571-575`) is unchanged.
- `focus.rs`, `Kept::reference` (`crates/finder/src/imaging/focus.rs:689-699`): tonight's part
  whenever `record` shows one, else the earlier part, else none; `passed` no longer enters
  it. `reference_at` and `altitudes` follow unchanged.
- README `## Focus`: the sentences at `crates/finder/README.md:1505-1509` ("Before a pass
  through focus ... tonight's sky allows.") become "Tonight's part judges every reading
  whenever tonight has one, and the earlier nights' part only before tonight's first
  settled reading: an earlier record may belong to other optics, and tonight's is what
  tonight's sky and optics allow. A pass through focus on the focus aid or the focus star
  marks tonight's part passed, which the setup checklist counts." After "and notes nothing
  in the record." (`crates/finder/README.md:1576`): "A focus check without `exposure_ms`
  takes its frames at the imaging camera's exposure, held between 1 s and 10 s, so it sees
  the stars the subs see; the focus aid and the Focus button keep their own Focus frame
  time."
- `GLOSSARY.md:246` (**Focus record**): "...A reading is judged against tonight's part
  whenever tonight has one, else the earlier nights', carried to the reading's altitude
  when both altitudes are known; never against an absolute number; a pass through focus
  on the focus aid or the focus star marks tonight's part passed."

### Redo sets aside (US3)

- `focus.rs`: `StoredRecord` gains `earlier_set_aside: bool` (skipped while false); `Kept`
  holds it; `Kept::set_aside_earlier(&mut self)` and `Kept::restore_earlier(&mut self)`; a
  set-aside part is no reference (`reference`), shows in `record` with the mark, and is
  replaced (mark cleared) by the next night that joins the earlier part in `note_at`
  (`crates/finder/src/imaging/focus.rs:620-636`), whatever its size. `save`
  (`crates/finder/src/imaging/focus.rs:749-780`) writes the record whenever either part is
  held (FR-015).
- `focus/run.rs`: `SizeAt` (`crates/finder/src/imaging/focus/run.rs:128-136`) gains
  `set_aside: bool` (skipped while false) for the earlier part; `impl Imaging {
  set_aside_focus(&self), restore_focus(&self) }` beside `focus_left`
  (`crates/finder/src/imaging/focus/run.rs:1690-1697`): set aside also forgets the kept
  region.
- `session.rs`: `Session::set_aside_aim(&self, time)`: as `set_aim(None, time)`
  (`crates/finder/src/session.rs:2346-2369`, which on `main` also clears 074's
  `aim_from_relation` and sets `aim_changed_at`) and `forget_centred`, keeping the aim's x,
  y, both measured marks (`aim_measured` and `aim_from_relation`) and `setup.times.aim` in
  `setup.set_aside_aim`; `Session::restore_aim(&self, time)`: the stash back, with its time
  and marks, setting `aim_changed_at` and calling `aim_moved` as every aim change on `main`
  does; any other change of the aim point drops the stash: `set_aim`;
  `Values::with_measured_aim` (`crates/finder/src/session.rs:991-1004`), which
  `set_measured_aim` and the held applications at the first Track-off solve
  (`crates/finder/src/session.rs:2156-2169`) and at a Track on
  (`crates/finder/src/session.rs:1404-1414`) use; and the centred re-take
  (`crates/finder/src/session.rs:2194-2204`).
- `setup.rs`: `Record` (`crates/finder/src/setup.rs:76-95`) gains `set_aside_aim:
  Option<SetAside>`; `StepEdit` (`crates/finder/src/setup.rs:779-782`) gains `stop`; `act`
  (`crates/finder/src/setup.rs:798-874`): `redo` on a kept `imaging_focus` or `line_up` first
  checks the holders as `set_kind` does (`crates/finder/src/setup.rs:957-1000`; 409 with
  "redo with stop true to stop it" and `running`, or stop them with `stop`), then sets
  aside; `keep` that removes a reason-less redo restores; `reset` "setup"
  (`crates/finder/src/setup.rs:897-901`) restores both. `imaging_focus`
  (`crates/finder/src/setup.rs:460-466`): an earlier part with `set_aside` gives `kept` but
  not `done`; `line_up` (`crates/finder/src/setup.rs:524-530`): with no aim point and a
  stash, `kept` from the stash's time.
- `mcp/tools.rs`: `SetupStepArguments` (`crates/finder/src/mcp/tools.rs:326-329`) gains
  `stop: Option<bool>`; the description (`crates/finder/src/mcp/tools.rs:1698`) adds "; redo
  on a kept imaging_focus or line_up sets aside what it kept until keep, Start setup again or
  tonight's result, and answers 409 while an imaging run, the stack, the focus aid or the
  finder alignment runs unless stop true".
- README `## Setup checklist`, after `crates/finder/README.md:775-776`: the sentence of US3-S6
  with "...; it answers 409 while an imaging run, the stack, the focus aid or the finder
  alignment runs unless `stop` is true."

### I changed the optics (US4)

- `setup.rs`: `resets` (`crates/finder/src/setup.rs:402-425`) gains the optics entry third;
  `reset` (`crates/finder/src/setup.rs:893-921`) gains `"optics"`: the holder check, then
  `session.set_aside_aim`, the imaging part's `forget_aim_readings`, `set_aside_focus` with
  tonight's part forgotten, `forget_scale`, and `update_setup` inserting reasoned redos
  ("The optics changed") for both steps; `ResetAsk` gains `stop`. The kept steps' `check`
  (FR-019) is set in `checklist`'s loop over the steps (`crates/finder/src/setup.rs:375-382`),
  not in `line_up`, which US5 edits. `imaging_focus` sets FR-022's state and reason after
  the re-open block (`crates/finder/src/setup.rs:511-514`) and before the put-back's.
- `focus.rs`: `Kept::forget_tonight(&mut self)`; with no camera described, the optics change
  edits the file itself (read `Stored`, mark the earlier part, drop tonight's part and the
  region, write whole); `Kept::set_aside_scale(&self, scale) -> Option<f64>` after `foreign`
  (`crates/finder/src/imaging/focus.rs:739-744`).
- `relation.rs`: `Relation::forget_scale` beside `forget_readings`
  (`crates/finder/src/imaging/relation.rs:591-595`), saving.
- `imaging/mod.rs`: `ChecklistReads` (`crates/finder/src/imaging/mod.rs:416-421`) gains
  `focus_scales: Option<(f64, f64)>`, filled in `checklist_reads`
  (`crates/finder/src/imaging/mod.rs:471-502`).
- `mcp/tools.rs`: `ResetSetupArguments` (`crates/finder/src/mcp/tools.rs:336-338`) gains
  `stop`; the description (`crates/finder/src/mcp/tools.rs:1712`) adds "; what optics, I
  changed the optics, re-opens the focus and line-up steps, sets aside their kept results
  and forgets tonight's focus record and the imaging scale; with an imaging run, the stack,
  the focus aid or the finder alignment running it answers 409 unless stop true".
- README: after `crates/finder/README.md:778-780`, US4-S8's sentence; the MCP list's
  `reset_setup` line (`crates/finder/README.md:249-251`) gains "; `optics` re-opens the focus
  and line-up steps and sets aside their kept results".

### The aim point's scale (US5)

- `setup.rs`: `Record` gains `aim_finder_arcsec_per_px: Option<f64>`; `SetAside` gains the
  same, carried and restored.
- `session.rs`: beside every write of `setup.times.aim` and every aim application (the five
  at 88c61042: a tap or a reset in `set_aim`, `crates/finder/src/session.rs:2346-2369`; a
  measured aim point applied at once in `set_measured_aim`,
  `crates/finder/src/session.rs:2376-2403`, a held one at the first Track-off solve,
  `crates/finder/src/session.rs:2156-2169`, and a held one at a Track on in
  `start_tracking`, `crates/finder/src/session.rs:1404-1414`, these three through 074's
  `Values::with_measured_aim`, `crates/finder/src/session.rs:991-1004`; and the centred
  re-take, `crates/finder/src/session.rs:2194-2204`), set `setup.aim_finder_arcsec_per_px`
  to the live pointing's `frame.arcsec_per_px()` (or the applying frame's), none with no
  aim.
- `relation.rs`: `Window::take` (`crates/finder/src/imaging/relation.rs:436-478`): after the
  frame-size drop (`crates/finder/src/imaging/relation.rs:439-449`), drop the same way when
  the newest held or set-aside reading's `finder_arcsec_per_px` differs from the new one's by
  more than `crate::imaging::focus::SCALE_TOLERANCE`; report it so that `Relation::take`
  (`crates/finder/src/imaging/relation.rs:712-753`) hands the median over without
  `should_apply`. The outcome stays `measured`.
- `setup.rs`, `checklist` (`crates/finder/src/setup.rs:188-425`): the aim point's scale is
  `record.aim_finder_arcsec_per_px`, else the median of `imaging_reads.aim_readings`'
  `finder_arcsec_per_px`; the live scale is `view.pointing`'s frame's. The 120″ loop
  (`crates/finder/src/setup.rs:274-300`) skips a reading whose scale differs from the aim
  point's by more than 5%. `line_up` sets FR-025's state and reason last (after its re-open
  block, `crates/finder/src/setup.rs:559-569`). `act`'s keep
  (`crates/finder/src/setup.rs:805-823`) answers FR-027's 409 when the checklist's step is
  `not_done` with no reason-less redo.
- README `### The measured aim point`: after "since its pixels mean something else."
  (`crates/finder/README.md:1405-1407`), US5-S7's two sentences.

### The focus view (US6)

- `FocusBlock.tsx`, `StarPart` (`crates/finder/web/src/components/FocusBlock.tsx:119-157`): in
  place of the window `img` (`crates/finder/web/src/components/FocusBlock.tsx:148-154`), the
  close-up of FR-030: `cell = view.camera?.bayer ? 2 : 1`; `S = floor(clamp(6 × px, 48,
  min(w, h)) / (2 × cell)) × 2 × cell` (48 with no `px`); `k = max(1, floor(240 / (S / cell)))`;
  an `svg` `role="img"`, `aria-label` "The focus star close up, imaging frame N", `width` and
  `height` `k × S / cell`, `viewBox` `${x − S/2} ${y − S/2} S S`, class `photo block border
  border-ink bg-photo [image-rendering:pixelated]`, one `image` at the window's rectangle.
  Placed after the size line. The status line loses " · window …" and the quiet "Measured
  on the frame's own samples…" line goes. `StarPart` needs the camera: pass `view.camera`.
- `FocusBlock.tsx`: `StarHistory` in place of `<History values={star.history} star />`:
  FR-031's marks with `vector-effect="non-scaling-stroke"`, the same `aria-label` and
  `data-focus-history`, then `<p className="quiet">Smallest S px · largest L px</p>`.
  `History` (the bars) stays for the region aid.
- `FocusBlock.tsx`, the region line (`crates/finder/web/src/components/FocusBlock.tsx:213-221`):
  FR-032's words while `aid.tile` is present and the aid runs.
- `StartPage.tsx`, `reset` (`crates/finder/web/src/components/StartPage.tsx:387-407`): `what ===
  "setup" || what === "aim_point" || what === "optics"` posts it. `api.ts`:
  `postSetupReset(what: "setup" | "aim_point" | "optics")`
  (`crates/finder/web/src/api.ts:125`).
- `DESIGN.md:507`: "...a history of ink bars drawn with currentColor. Its window picture
  belongs to the last measured star frame..." becomes "...a history line from its smallest
  to its largest size, the smallest marked, drawn with currentColor, and a close-up of the
  focus star at a whole-number zoom of the preview's pixels, which belongs to the last
  measured star frame..."; "the star's window" becomes "the close-up".
  `.impeccable/design.json`'s `Focus block` description: "ink history and the last measured
  window picture" becomes "a history line from its smallest to its largest size, and a
  close-up of the last measured star frame centred on the star".

## What was read, and what was not run

Read at 3e6745bc, and re-read at 88c61042 on 2026-12-11 wherever 073 or 074 changed a cited
file (`session.rs`, `mcp/tools.rs`, `run.rs`, `run/console.rs`, `api.ts`, the README and
GLOSSARY.md; every other cited file is byte for byte as at 3e6745bc): every cite in spec.md
§ Clarifications; `focus.rs` whole; `focus/run.rs` (`focus_start`, `steps`, `field_read`,
`note`, `check_ends`, the view); `focus/aid.rs`; `run/console.rs`'s focus adapter;
`run.rs`'s focus check loop; `setup.rs` whole; `session.rs` (the aim writes and
applications, the stored session); `relation.rs` (`Window::take`, `Relation::take`,
`should_apply`, `forget_readings`); `imaging/mod.rs` (`ChecklistReads`); `mcp/tools.rs`
(`set_focus_aid`, `set_setup_step`, `reset_setup`); the README's setup, aim point and focus
sections; GLOSSARY; DESIGN.md and design.json's Focus block; `FocusBlock.tsx`,
`StartPage.tsx`; the tests in § Test impact; 032, 033, 062 and 066's FRs named in spec.md;
073's and 074's trios and landed merges (read only); cynical review round 1. The field
night's report, `C2-tiles.txt`, `state.jsonl`, the N3 screenshot, and the 11-26 and 11-29
nights' solve records.

Not run: nothing was built, and no test was run (no probe build, the owner, 2026-12-04).
These rest on reading alone:
- that the console's imaging exposure in force is 1000 ms until set
  (`crates/finder/src/imaging/mod.rs:47`), so every check test that sets none keeps 1 s;
- that the sim console gives `clearly_out` on tile (1, 1) at a focus error of 3 and `good`
  at 0 (US1-S3, S4), as its checks do in `crates/finder/tests/console/setup_kept.rs:428-452`;
- that the kept rig's tonight console measures a `no_record` check with its region forgotten
  (US3-S1) and holds a stack (US3-S4, US4-S2, S3) as `setup_switch.rs`'s sim console does;
- that a reset posted right after tonight's console is built lands before its imaging camera
  is described (US4-S4);
- that the simulator's finder camera solves at 12.4° and 15° with the test database and that
  `Simulator::set_optics` moves the eyepiece pixel the imaging camera follows
  (`crates/simulator/src/optics.rs:122-126`);
- that `SimulatedSolver::new(sim)` without noise ties every tile (approval 2);
- every "passes unchanged" in § Test impact.

## Shapes that existing tests pin (lesson 1)

- **062's Redo and Keep.** `crates/finder/tests/console/setup_kept.rs:158-227` (redo, keep
  undoes it, *Start setup again* keeps the result, a tap closes it) and
  `crates/finder/tests/console/setup_kept.rs:246-354` (an explicit redo after contrary
  evidence, keep still refused with "only tonight's result closes line_up now") pass
  unchanged: a set-aside result still gives `kept` and comes back on Keep or *Start setup
  again*. `crates/finder/tests/console/setup_kept.rs:397-480` passes but for approval 11.
- **The tile's own frames.** The far-out, put-back and abort tests that start a tile
  (`crates/finder/tests/console/imaging_focus_far_out.rs:508`,
  `crates/finder/tests/console/imaging_run_focus_restore.rs:186`,
  `crates/finder/tests/console/setup_evidence.rs:184`,
  `crates/finder/tests/console/imaging_abort_silent.rs:352`) assert frames, sidecars and
  put-backs, never a kept region or a record.
- **The resets list.** `crates/finder/tests/console/setup_kind.rs:79-86` pins all four
  (approval 12); the page's fixture keeps four (`crates/finder/web/src/test/frame.ts:113`),
  so `crates/finder/web/src/components/StartSwitch.test.tsx:82-115` passes unchanged.
- **The README's reset sentence** is pinned verbatim by
  `crates/finder/tests/console/setup_switch.rs:357`: US4 adds a sentence and keeps it.
- **The glossary's pinned phrase** "a pass through focus on the focus aid or the focus star"
  (`crates/finder/tests/mcp/imaging_focus_star.rs:135-141`) stays in **Focus record**.
- **The aim point's JSON.** Tests compare `aim` as `{"x", "y"}`
  (`crates/finder/tests/console/imaging_relation.rs:896`,
  `crates/finder/tests/console/aim.rs:37`); the new fields are in `setup`, never in `aim`.
- **The check description.** `crates/finder/tests/mcp/imaging_focus.rs:244-246` pins
  `set_focus_aid`'s description; this spec leaves it as it is.
- **The reference elsewhere.** `crates/finder/tests/console/imaging_focus_carry.rs:108-246`
  reads the reference the night after with both parts kept in two tests, where D6 changes
  the answer to tonight's part (corrected at the build: owner approval 17; this line first
  said D6 changed none of its answers); `crates/finder/tests/console/imaging_focus_check.rs:448-459` (tonight's
  part passed) keeps `tonight`.
- **The focus region tests that write `fixed` themselves**
  (`crates/finder/tests/console/imaging_focus_region.rs:556-595`,
  `crates/finder/tests/console/imaging_focus_record.rs:316-324`) write and read the file
  through `keep_region` and never `describe` a fixed one back.

## Rig and fixture facts (lesson 3)

- The focus rig's tiles: 1236 / 3 = 412 and 822 / 3 = 274, both multiples of 2
  (`crates/finder/src/imaging/focus.rs:129-140`), so tile (2, 2) is x 824, y 548; the
  scripted solver ties every tile, so a search keeps the first, (0, 0)
  (`crates/finder/src/imaging/focus.rs:192-195`).
- The pinhole scale over 1456 pixels: 29.78″ at 12°, 30.78″ at 12.4° (3.4% wider), 37.30″ at
  15° (25% wider); the live pointing's `frame.arcsec_per_px()` is the same formula
  (`crates/finder/src/sky.rs:153-156`).
- `stack_loop.rs`'s scripted solver answers 2.0 px unless `measure_script` names the
  1-based call (`crates/finder/tests/console/stack_loop.rs:138-158`), so approvals 4 and 7's
  fifth call at 1.0 px makes tile (1, 1) the best.
- `star()` in `crates/finder/web/src/components/FocusBlock.test.tsx:329-345` puts the star
  at (704, 384) in the window (576, 256, 256 × 256): with `bayer` and 7.91 px, S = 48, S / c =
  24, k = 10, `viewBox` `680 360 48 48`, side 240; at 60 px S = 256, k = 1, `576 256 256 256`,
  side 128; without `bayer` at 20 px S = 120, k = 2, `644 324 120 120`, side 240.
- A history of 8.3, 8.2, null, 8.0, 7.9, null, 8.1: lo 7.9, hi 8.3, span max(0.4, 0.83) =
  0.83; y = 36 − 32 × (v − 7.9) / 0.83 gives 20.6, 24.4, 32.1, 36.0 and 28.3 at x 2, 6, 14,
  18 and 26; the tick at x 18 from 32 to 40. Sixty equal sizes of 8: span 0.8, every y 36.0.

## Test impact (lesson 4)

Sixteen approvals edit seventeen existing tests or helpers in eleven files: eight in US1
(D5), two in US2 (D6), one in US3 (D2), one in US4 (D2), four in US6 (D4, approval 15
covering two tests). New: `focus_tile_once.rs` (6), `imaging_focus_tonight.rs` (4),
`setup_set_aside.rs` (6), `setup_optics.rs` (8), `setup_finder_field.rs` (7),
`FocusCloseUp.test.tsx` (5). Passing unchanged by reading: `imaging_focus_far_out.rs`,
`imaging_focus_region.rs`, `imaging_focus_carry.rs`, `imaging_run_focus*.rs`,
`setup_evidence.rs`, `setup_switch.rs`, `setup_steps.rs`, `imaging_relation.rs`,
`imaging_align*.rs`, `mcp/imaging_focus_star.rs`, `mcp/setup_actions.rs`, 074's
`motion/aim_held.rs` and `motion/centre_aim.rs` (no kind set, one finder camera field),
`StartSwitch.test.tsx`, `ImageFocusRow.test.tsx`, `FocusTool.test.tsx` and
`e2e/tools-focus.spec.ts`; `setup_kept.rs` but for approval 11.

## User Story notes

- **US1** is the largest (about 83%), most of it its eight approvals; its rig is its own.
- **US2** changes the reference and the check's exposure; it builds beside US1 on Ergo, their
  hunks apart (§ Plan traps 8).
- **US3** is the rule the decisions rest on; US4 and US5 both use it.
- **US4** is thin: the choice is US3's set-aside on both steps plus two forgets; the check
  words name it.
- **US5** adds the scale to US3's stash and its keep rule to US3's `act`.
- **US6** touches the star's part and the tile line only; Rough, the region aid's bars, the
  Focus frame time and the Image page's layout stay.

## Verification (every story, before proposing)

Run the story's own new tests first, then the files in its record's `development` checks, then
both gates. Copy every literal word from spec.md. A failing existing test that no approval
names is an escalation with its exact output.

## Prerequisites before this spec is flipped to `ready`

1. Met (2026-12-10): the owner answered D1 to D6, all (a) (spec.md § Owner decisions), the
   Sol-only list, US1, US3 and US5 as drafted (§ Builders), and the sixteen approvals, as
   written.
2. Met (2026-12-11): 073 has landed in full and 074 is attested landed (88c61042, #583);
   the seat re-anchored this trio on it, US5's `session.rs` cites and every shared file's
   `merge_order` included (this revision).
3. Met: cynical review round 1, folded; a narrow review of the fold if the seat asks for
   one.
4. Open: the owner's OK on this re-anchor; the seat then flips the spec.

## Outside the factory

On the next field night with new optics: Redo the kept steps (or press *I changed the
optics*) and confirm both steps open and the first check reads `reference.of` `tonight`;
with the finder scope's reducer on or off, confirm `line_up` names both scales without a
press. Take the corner tiles once (`tile`) and confirm `focus.region`, the record and
`imaging_focus` stay. Run a check pair on one star field, 1 s then 5 s, and log both medians
(D3's unmeasured exposure effect). Have the owner focus with the Focus button's close-up.
The rig's `focus.json` still holds the field night's `fixed` corner region: the first start
after the update searches instead (FR-004).

## Plan traps

1. **The size line.** *Check:* each story's whole diff stays under 64 KiB (65,536 B), so its
   raw estimate stays under about 47 KB (65,536 B / 1.35), and no story's estimate passes
   about 85% of it. Estimated at the measured rates: Rust code edits ×2.2, a new test file
   ×1.05, README ×3.2, page code ×1.4, a new Vitest file 1.1 KB plus 1.45 KB a scenario, an
   edit of an existing test ×2.1 its changed text (about 650 B a hunk), docs ×1.39; as raw
   KB and a share of the line (raw × 1.35 / 65,536 B):
   | Story | Parts (KB raw) | Total | % |
   |---|---|---|---|
   | US1 | focus/run.rs 1.4 → 3.1, focus.rs 0.3 → 0.7, setup.rs 0.1 → 0.2, README 0.9 → 2.9, GLOSSARY 0.5 → 0.7, focus_tile_once.rs (six tests and the rig) 13.1 → 13.8, mod line 0.03, approvals 1 to 8 fourteen hunks 19.1 | 40.5 | 83 |
   | US2 | focus/run.rs 0.5 → 1.1, focus.rs 0.4 → 0.9, README 0.6 → 1.9, GLOSSARY 0.4 → 0.6, imaging_focus_tonight.rs (four tests, two rigs) 11.4 → 12.0, mod line 0.03, approvals 9 and 10 two hunks 2.7 | 19.2 | 40 |
   | US3 | setup.rs 3.0 → 6.6, session.rs 1.3 → 2.9, focus.rs 1.4 → 3.1, focus/run.rs 0.7 → 1.5, mcp/tools.rs 0.4 → 0.9, README 0.7 → 2.2, setup_set_aside.rs (six tests and the kept rig) 12.6 → 13.2, mod line 0.03, approval 11 one hunk 1.4 | 31.8 | 66 |
   | US4 | setup.rs 1.5 → 3.3, focus.rs 0.7 → 1.5, focus/run.rs 0.3 → 0.7, imaging/mod.rs 0.5 → 1.1, relation.rs 0.3 → 0.7, mcp/tools.rs 0.3 → 0.7, README 0.8 → 2.6, setup_optics.rs (eight tests and the kept rig) 15.8 → 16.6, mod line 0.03, approval 12 one hunk 1.4 | 28.6 | 59 |
   | US5 | session.rs 1.2 → 2.6, relation.rs 0.6 → 1.3, setup.rs 1.4 → 3.1, README 0.6 → 1.9, setup_finder_field.rs (seven tests and the kept rig) 14.2 → 14.9, mod line 0.03 | 23.8 | 49 |
   | US6 | FocusBlock.tsx 3.6 → 5.0, StartPage.tsx 0.1 → 0.14, api.ts 0.05 → 0.07, DESIGN.md 0.5 → 0.7, design.json 0.4 → 0.56, FocusCloseUp.test.tsx (five tests) 8.35, approvals 13 to 16 six hunks 8.2 | 23.0 | 47 |
   US1 is the largest, at about 83%; if its diff nears the line, its README text is the first
   to trim, never a scenario or an approval.
2. **No stand-in pinned** (lesson). US1-S4 uses a clearly_out re-open, not a Redo, so US3's
   change to Redo leaves it true. US6's Start scenario renders its own setup view, so it
   passes before US4's route exists. US2's D6 scenario reads `Kept` with no set-aside part,
   so US3 leaves it true.
3. **The judge reads the words alone** (REFINEMENT-GAPS 069 US11, 070 US10). Every Then is
   literal: exact strings, regions, numbers and keys. The night check says "the day
   screenshot has more than 10,000 pixels off night red, and after Night mode is switched on
   the night screenshot has none". No Then says "by hand".
4. **"Changes nothing" with the state set** (072 US2). US1-S1 keeps a region and a record
   before the tile; US1-S3 and S4 set the step done or re-opened before the tile's verdict;
   US3-S4 and US4-S3 hold a stack, a kept region and an aim point before the refusal;
   US4-S2 sets a skip, a site, a target, a kind, an override and imaging settings before
   the reset; US5-S4 a kept aim point inside the tolerance.
5. **A safety refusal lands with what it guards** (072 US2). The Redo refusal and its `stop`
   are US3's, with the set-aside; the choice's are US4's, with the choice.
6. **A reused component asked to behave anew is in the writes** (069 US1). `setup.rs` (US1,
   US3, US4, US5), `Kept` (US1 to US4), `Window::take` (US5), `StartPage.tsx` and
   `FocusBlock.tsx` (US6).
7. **"Passes unchanged" read from the test, not its spec** (069 US12). § Shapes cites each
   test's own lines at 88c61042; approval 11 was found that way.
8. **Concurrent writers stay apart.** US1 and US2 (US2 on Ergo): `focus/run.rs` US1 `steps`
   (796-806), `note` (1650-1654) and the view (1838-1906), US2 the constants (35-47) and
   `focus_start` (589); `focus.rs` US1 `describe` (521-546), US2 `reference` (689-699);
   README US1 1464-1465, 1489-1493 and 1587, US2 1505-1509 and after 1576 (eleven lines
   apart or more); GLOSSARY US1 242 and 258, US2 246 (three unchanged lines between);
   `imaging_focus_check.rs` US1 226 and 554-636, US2 435-446; `console/main.rs`
   `focus_tile_once` after `finder_focus_measure`, `imaging_focus_tonight` after
   `imaging_focus_star_run`. US4 (Ergo) and US5: `setup.rs` US4 375-382, 402-425, 511-514
   and 893-921, US5 76-95, 274-300, 559-569 and 805-823; `relation.rs` US4 591-595, US5
   436-478 and 712-753; README US4 249-251 and after 780, US5 after 1407; `console/main.rs`
   `setup_optics` after `setup_live`, `setup_finder_field` after `setup_evidence`. Add no
   import another story also adds.
9. **Page stories commit nothing in `dist`** (#525). US6 touches only `src`, `e2e` and the
   design files.
10. **No style attribute in the Focus block**
    (`crates/finder/web/src/components/FocusBlock.test.tsx:402-408`): the close-up is placed
    by `viewBox` and `image` attributes, never by `style`.

## Risks

- **D6's cost**: a night soft from its first settled reading passes its own checks (spec.md
  § Owner decisions 6, with what limits it).
- **A Redo cannot be told from a mistake** except by Keep, which restores; the choice's
  reasoned redos refuse Keep, and *Start setup again* brings the kept results back.
- **The first night after the update** keeps the rig's aim point without its own scale; the
  readings' scale stands in (FR-025), and while Track holds a new aim point the fallback
  follows the new readings (spec.md § Edge Cases).
- **The close-up's picture** is the stretched preview JPEG, cropped and drawn at a whole zoom;
  if it still reads poorly at night, the stretch is the next lever.
- **074 landed without its US3 and US4**: Track reaches a new aim point, or after a
  set-aside the finder camera's centre, at 015's proportional pace, capped at 10″/s only
  once it has held its place (074 FR-003); nothing here relied on 074's gentler pace or on
  its slow frames never read as a push.

## Builders

Scored on the five factors (the owner, 2026-12-05):

| Story | Size | Track/run state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Tier | Builder |
|---|---|---|---|---|---|---|---|
| US1 | 83% | the focus aid's region, record and setup filter | 8 | `focus/run.rs`, `focus.rs`, README, GLOSSARY, `imaging_focus_check.rs`, `console/main.rs` with US2 (hunks apart) | `focus/run.rs` (066) | Sol only | Sol |
| US2 | 40% | the check's reference and exposure | 2 | the same with US1 (hunks apart) | `focus.rs` (033, 054) | either | Ergo |
| US3 | 66% | setup state, the aim point out of use, a holder refusal | 1 | none | `setup.rs` (062, 063), `session.rs` (072, 074) | Sol only | Sol |
| US4 | 59% | a reset over kept results; setup rules | 1 | `setup.rs`, `relation.rs`, README, `console/main.rs` with US5 (hunks apart) | `setup.rs` (062) | either | Ergo |
| US5 | 49% | the aim point Track and GoTo use; the relation's window | 0 | the same with US4 (hunks apart) | `session.rs` (072, 074) | Sol only | Sol |
| US6 | 47% | page | 4 | none | `FocusBlock.tsx` (066), `StartPage.tsx` (063) | Ergo | Ergo |

The Sol-only list, answered by the owner on 2026-12-10 as drafted: **US1** (the largest,
eight approvals across the focus aid's region and record; the seat's call after review
finding 6); **US3** (the rule every later story uses: a kept aim point taken out of use and
back, a refusal under a running holder); **US5** (the aim point Track and GoTo bring onto
the target, written where 074's US1 changed it, and the relation's window). Waves: wave 1
readies US1 (Sol, declared first), US2 and US6 (two Ergo); wave 2 US3 (Sol); wave 3 US5
(Sol) and US4 (one Ergo).

## Refinement Record

Drafted on 2026-12-08 by the plate-solver operator seat's spec agent against `main` at
3e6745bc and folded the same day with cynical review round 1; re-anchored on 2026-12-11 on
`main` at 88c61042, where 073 and 074 have landed; nothing built or run (§ What was read).
Writes come from the task text. Shared writes name, for the first 075 story that writes an
existing file, the landed spec story that last wrote it on `main` (`merge_order`; every such
spec is in `depends_on_landed`). Later stories that write a file an earlier one wrote follow
it by `depends_on_merged` and carry no entry (US3 after US1 and US2: `focus.rs`,
`focus/run.rs`, `setup.rs`, README, `console/main.rs`; US4 and US5 after US3: `setup.rs`,
`session.rs`, `focus.rs`, `focus/run.rs`, `mcp/tools.rs`, README, `console/main.rs`). Pairs
that build side by side (US1 and US2, US4 and US5) name each other with
`disposition: concurrent`, and spec.md § Work Graph declares `concurrent_with` both ways. Every choice the
record rests on is an owner decision or approval in spec.md, answered by the owner on
2026-12-10.

```yaml
version: 1
reviewed_revision: 88c6104295d356a929319a73913fc303dbe44867
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "focus rig, found (0,0) kept and focus.json read: a tile (2,2) run's every measure has roi x 824 y 548 412x274 and none the whole sensor; focus.aid.tile {col 2,row 2} while it runs and after the stop; focus.region col 0 row 0 found; focus.json byte for byte as before"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "after that tile run a check's every measure has roi x 0 y 0 412x274; ended_reason done; focus.aid has no tile key"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "setup rig, imaging_focus done from a good find aid: at focus error 3 a tile (1,1) run judged clearly_out leaves imaging_focus done with null reason and no imaging_focus key in setup.redos"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "imaging_focus re-opened by a clearly_out check: at focus error 0 a tile (1,1) run judged good leaves it not_done with Focus judged clearly_out tonight, and focus.record equal to before"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "focus.json by hand with a fixed region (2,2): focus.region absent at ready; a check's first nine measures of one whole-sensor frame (roi 0,0,1236x822); then focus.region col 0 row 0 found"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/console/focus_tile_once.rs
        status: new
        disposition: add
        assertion: "README ## Focus holds the tile sentence and none of fixes one, A region fixed, region was fixed; glossary Focus region is the new text exactly; Field read holds no as it stands"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/console/imaging_focus_aid.rs
        status: existing
        disposition: replace
        assertion: "a_tile_is_read_once_and_find_keeps_the_region: find first keeps (0,0) found after nine whole-sensor measures; the tile (1,1) run reads only tile (1,1) and leaves (0,0) found; a plain start reads (0,0) (was: the tile kept as fixed and read by the plain start)"
        decision: "spec.md:FR-001"
      - path: crates/finder/tests/console/imaging_focus_star_run.rs
        status: existing
        disposition: replace
        assertion: "field_read_searches_keeps_a_found_region_and_judges_against_the_old_record: a find run records H(6) and keeps a found region; the field read shows field true with settings.roi.width 1236; ends done, good, region equal to before with source found, record H(3) within 2% (was: a tile run fixing (1,1))"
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
      - path: crates/finder/tests/console/stack_gate.rs
        status: existing
        disposition: replace
        assertion: "focus_region_is_retained_and_mapped_for_binning_and_roi: a find run with the fifth measure scripted 1.0 px keeps tile (1,1) at x 20 y 16 20x16; the stack's measures counted from the log length after the aid stopped; every assertion kept (was: a tile run)"
        decision: "spec.md:FR-001"
      - path: crates/finder/tests/console/imaging_focus_check.rs
        status: existing
        disposition: replace
        assertion: "the_focuser_turned_through_focus_and_back: focus.json by hand with a found (1,1) region and no record, the aid started with {} reads tile (1,1); every assertion on the median, trend, found, record and passed kept (was: a tile run noting the record)"
        decision: "spec.md:FR-001"
    preserved_behavior:
      - "a tile asked for needs no whole-sensor frame, and its readings are judged and shown"
      - "the far-out tile read for the time being (033 FR-037) is unchanged: imaging_focus_far_out.rs passes unchanged"
      - "a check's ending rules and its whole-sensor fallback (033 FR-026, 066 FR-019) are unchanged"
      - "the focus star's Rough and Fine stages and the field read's judging and noting are unchanged (066)"
      - "the focus pause gives the camera back as before (054): imaging_run_focus_restore.rs passes unchanged"
      - "the stack's focus gate reads the kept region as before (068)"
      - "set_focus_aid's arguments and description are unchanged: mcp/imaging_focus.rs:244-255 passes"
    checks:
      development:
        - "cargo nextest run -p finder --test console focus_tile_once"
        - "cargo nextest run -p finder --test console imaging_focus"
        - "cargo nextest run -p finder --test console stack_unmeasured"
        - "cargo nextest run -p finder --test console stack_gate"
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
      - crates/finder/tests/console/stack_gate.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/focus/run.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US6
        disposition: merge_order
        reason: "075 depends_on_landed 066, whose US6 last changed focus/run.rs (05d395d9); 075's US2 writes it beside US1 (concurrent), US3 and US4 after"
      - path: crates/finder/src/imaging/focus.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US1
        disposition: merge_order
        reason: "075 depends_on_landed 066, whose US1 last changed focus.rs (9eb65503); 075's US2 writes it beside US1 (concurrent), US3 and US4 after"
      - path: crates/finder/src/setup.rs
        other_spec: 063-console-pages-share-a-frame
        other_story: US16
        disposition: merge_order
        reason: "075 depends_on_landed 063, whose US16 last changed setup.rs (9ef08a0e); 075's US3, US4 and US5 write it after US1"
      - path: crates/finder/README.md
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US6
        disposition: merge_order
        reason: "075 depends_on_landed 074, whose US6 last changed README.md (7a4d96cb); 075's US2 writes it beside US1 (concurrent), US3 to US5 after"
      - path: GLOSSARY.md
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US1
        disposition: merge_order
        reason: "075 depends_on_landed 074, whose US1 last changed GLOSSARY.md (1af209c8); 075's US2 writes it beside US1 (concurrent)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 073-faults-stop-safely-and-say-so
        other_story: US5
        disposition: merge_order
        reason: "075 depends_on_landed 073, whose US5 last changed tests/console/main.rs (36677e02); each later 075 story adds its own mod line"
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
        reason: "075 depends_on_landed 033, whose US8 last changed imaging_focus_check.rs (9e670694); 075's US2 edits it beside US1 (concurrent)"
      - path: crates/finder/tests/mcp/imaging_focus.rs
        other_spec: 066-one-focus-button-follows-a-star
        other_story: US7
        disposition: merge_order
        reason: "075 depends_on_landed 066, whose US7 last changed tests/mcp/imaging_focus.rs (f8fdb468)"
      - path: crates/finder/tests/console/stack_gate.rs
        other_spec: 068-stack-keeps-solved-subs-and-cores
        other_story: US1
        disposition: merge_order
        reason: "075 depends_on_landed 068, whose US1 last changed stack_gate.rs (14a7b947)"
    open_questions: []
  US2:
    tests:
      - path: crates/finder/tests/console/imaging_focus_tonight.rs
        status: new
        disposition: add
        assertion: "camera exposure 5000, 30000, 200 ms with a check each, then a check with exposure_ms 2000 and a plain aid at 5000: focus.aid.exposure_ms 5000, 10000, 1000, 2000, 1000; settings.exposure_ms 5000, 30000, 200, 5000, 5000 after each"
        decision: "spec.md:US2-S1"
      - path: crates/finder/tests/console/imaging_focus_tonight.rs
        status: new
        disposition: add
        assertion: "run rig with tonight's record and the camera at 5000 ms: at run.state stacking, focus.aid.check true, focus.aid.exposure_ms 5000, run.focus.verdict good"
        decision: "spec.md:US2-S2"
      - path: crates/finder/tests/console/imaging_focus_tonight.rs
        status: new
        disposition: add
        assertion: "Kept over hand-written files: tonight 3.2 not passed with earlier 2.4 -> (3.2, Tonight); tonight 3.2 passed with earlier 2.4 -> (3.2, Tonight); earlier 2.4 alone -> (2.4, Earlier)"
        decision: "spec.md:US2-S3"
      - path: crates/finder/tests/console/imaging_focus_tonight.rs
        status: new
        disposition: add
        assertion: "README ## Focus holds the check-exposure and tonight's-part sentences; glossary Focus record holds judged against tonight's part whenever tonight has one and a pass through focus on the focus aid or the focus star"
        decision: "spec.md:US2-S4"
      - path: crates/finder/tests/console/imaging_focus_record.rs
        status: existing
        disposition: replace
        assertion: "a new night with tonight's 3.6 not passed and the earlier 3.1: reference (3.6, Tonight), the comment tonight's part judges whenever tonight has one (was: (3.1, Earlier))"
        decision: "spec.md:FR-009"
      - path: crates/finder/tests/console/imaging_focus_check.rs
        status: existing
        disposition: replace
        assertion: "two parts, tonight's not passed: reference.of tonight, 7.011170, verdict good (was: earlier, 5.258377, clearly_out); the passed case kept"
        decision: "spec.md:FR-009"
    preserved_behavior:
      - "a check on a camera left at the console's 1000 ms takes 1000 ms frames as today; the focus aid and the focus star keep 1000 ms unless asked"
      - "the altitude carry (054) and the scale rule (033 FR-013) are unchanged: imaging_focus_carry.rs passes with approval 17's edits only"
      - "a pass through focus still marks tonight's part passed and ticks imaging_focus (062 FR-016)"
    checks:
      development:
        - "cargo nextest run -p finder --test console imaging_focus"
        - "cargo nextest run -p finder --test console setup_"
        - "cargo nextest run -p finder --test mcp imaging_focus"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/src/imaging/focus.rs
      - crates/finder/README.md
      - GLOSSARY.md
      - crates/finder/tests/console/imaging_focus_tonight.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/imaging_focus_record.rs
      - crates/finder/tests/console/imaging_focus_check.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/focus/run.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits steps, note and the view; US2 the constants at the top and focus_start, which US1 leaves alone"
      - path: crates/finder/src/imaging/focus.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits describe (521-546); US2 reference (689-699)"
      - path: crates/finder/README.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits ## Focus at 1464-1465, 1489-1493 and 1587; US2 at 1505-1509 and after 1576"
      - path: GLOSSARY.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits lines 242 and 258; US2 line 246, three unchanged lines from US1's"
      - path: crates/finder/tests/console/main.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "one mod line each in sorted places far apart: focus_tile_once and imaging_focus_tonight"
      - path: crates/finder/tests/console/imaging_focus_check.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US1
        disposition: concurrent
        reason: "US1 edits line 226 and 554-636; US2 lines 435-446"
      - path: crates/finder/tests/console/imaging_focus_record.rs
        other_spec: 033-focus-reading-and-aid
        other_story: US3
        disposition: merge_order
        reason: "075 depends_on_landed 033, whose US3 last changed imaging_focus_record.rs (0f697c31)"
    open_questions: []
  US3:
    tests:
      - path: crates/finder/tests/console/setup_set_aside.rs
        status: new
        disposition: add
        assertion: "kept rig: redo imaging_focus -> not_done with kept focus_record, focus.record.earlier.set_aside true, no region, focus.json earlier_set_aside true, a check no_record; keep -> done, no set_aside, a check of earlier"
        decision: "spec.md:US3-S1"
      - path: crates/finder/tests/console/setup_set_aside.rs
        status: new
        disposition: add
        assertion: "kept rig: redo line_up -> no aim, relation.json no readings, line_up not_done with kept aim_point, setup.set_aside_aim with the aim's x and y; keep and Start setup again each restore the aim, done with kept.from as before, no set_aside_aim"
        decision: "spec.md:US3-S2"
      - path: crates/finder/tests/console/setup_set_aside.rs
        status: new
        disposition: add
        assertion: "after a redo on line_up one imaging solve gives an aim within 1 px of (700,420) measured, no set_aside_aim, no kept, and keep answers 409 nothing is kept for line_up"
        decision: "spec.md:US3-S3"
      - path: crates/finder/tests/console/setup_set_aside.rs
        status: new
        disposition: add
        assertion: "kept rig with a stack held: redo imaging_focus and redo line_up answer 409 the stack is running: redo with stop true to stop it, running [the stack]; session.json and focus.json byte for byte; stack stacking; redo line_up with stop true answers 200, stack ended stopped, no aim"
        decision: "spec.md:US3-S4"
      - path: crates/finder/tests/console/setup_set_aside.rs
        status: new
        disposition: add
        assertion: "Kept with earlier 2.4 and tonight 3.6: set_aside_earlier -> reference (3.6, Tonight), earlier 2.4 marked; a note 13 h into the next night -> earlier 3.6 not set aside, tonight 3.8"
        decision: "spec.md:US3-S5"
      - path: crates/finder/tests/console/setup_set_aside.rs
        status: new
        disposition: add
        assertion: "README ## Setup checklist holds the redo sentence; set_setup_step's description holds redo on a kept imaging_focus or line_up sets aside what it kept and stop true"
        decision: "spec.md:US3-S6"
      - path: crates/finder/tests/console/setup_kept.rs
        status: existing
        disposition: replace
        assertion: "a_kept_focus_record_can_be_redone_and_contrary_focus_requires_a_new_reading: the find aid is stopped before the second redo; every assertion kept (was: the redo sent while the aid ran)"
        decision: "spec.md:FR-016"
    preserved_behavior:
      - "keep undoes a redo and Start setup again clears no result (062 FR-021, FR-023): setup_kept.rs:158-227 and :246-354 pass unchanged"
      - "a redo on the site or a step with nothing kept answers as today"
      - "Forget aim point, a tap and a measured aim point behave as before when nothing is set aside"
    checks:
      development:
        - "cargo nextest run -p finder --test console setup_set_aside"
        - "cargo nextest run -p finder --test console setup_"
        - "cargo nextest run -p finder --test console imaging_focus"
        - "cargo nextest run -p finder --test mcp setup_"
        - "cargo nextest run -p finder --test motion aim_held"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/setup.rs
      - crates/finder/src/session.rs
      - crates/finder/src/imaging/focus.rs
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/console/setup_set_aside.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/setup_kept.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/session.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US6
        disposition: merge_order
        reason: "075 depends_on_landed 074, whose US6 last changed session.rs (7a4d96cb; its US1 wrote the aim paths US3 and US5 edit); 075's US5 writes it after US3"
      - path: crates/finder/src/mcp/tools.rs
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US2
        disposition: merge_order
        reason: "075 depends_on_landed 074, whose US2 last changed mcp/tools.rs (0a622dae); 075's US4 writes it after US3"
      - path: crates/finder/tests/console/setup_kept.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US7
        disposition: merge_order
        reason: "075 depends_on_landed 062, whose US7 last changed setup_kept.rs (4ad34e7c)"
    open_questions: []
  US4:
    tests:
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "kept rig after a find aid: the optics reset answers resets[2].what optics; no aim; relation.json no readings and no scale; no tonight part, earlier set_aside true; no region; line_up and imaging_focus not_done with The optics changed; keep on either 409 only tonight's result closes <id> now"
        decision: "spec.md:US4-S1"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "frames stopped, a skip, an override: model, site, target, session_kind, camera_settings, imaging settings, setup.kind, kind_set_at, skips, times.site, times.solving equal before and after the reset"
        decision: "spec.md:US4-S2"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "a stack held: the reset answers 409 the stack is running: reset with stop true to stop it, running [the stack], both files byte for byte, stack stacking; with stop true 200 and stack ended"
        decision: "spec.md:US4-S3"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "the reset before the imaging camera is ready: then focus.json earlier_set_aside true and no region, focus.record.earlier.set_aside true"
        decision: "spec.md:US4-S4"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "PUT kind imaging: imaging_focus and line_up check Same optics as when this was kept? If not, choose I changed the optics.; PUT kind visual: line_up check Is the star centred in the eyepiece?"
        decision: "spec.md:US4-S5"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "kept-record rig with arcsec_per_px 1.10, imaging_focus kept done; after one imaging solve not_done with The imaging scale changed from 1.10″ to S″ a pixel since the focus record was made (S the relation scale, two decimals); no imaging_focus key in setup.redos"
        decision: "spec.md:US4-S6"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "MCP reset_setup optics: structuredContent.setup imaging_focus not_done with The optics changed; tools/list reset_setup description holds what optics, I changed the optics and stop true"
        decision: "spec.md:US4-S7"
      - path: crates/finder/tests/console/setup_optics.rs
        status: new
        disposition: add
        assertion: "README ## Setup checklist holds the optics sentence and the MCP list's reset_setup line holds optics re-opens the focus and line-up steps"
        decision: "spec.md:US4-S8"
      - path: crates/finder/tests/console/setup_kind.rs
        status: existing
        disposition: replace
        assertion: "resets lists five, optics third with its name and clears words (was: four)"
        decision: "spec.md:FR-018"
    preserved_behavior:
      - "Start setup again and Forget aim point answer as before; the README's existing reset sentence stays verbatim (setup_switch.rs:357)"
      - "a focus record whose scale matches, or that has none, judges as before (033 FR-013)"
    checks:
      development:
        - "cargo nextest run -p finder --test console setup_optics"
        - "cargo nextest run -p finder --test console setup_"
        - "cargo nextest run -p finder --test mcp setup_"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/setup.rs
      - crates/finder/src/imaging/focus.rs
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/src/imaging/mod.rs
      - crates/finder/src/imaging/relation.rs
      - crates/finder/src/mcp/tools.rs
      - crates/finder/README.md
      - crates/finder/tests/console/setup_optics.rs
      - crates/finder/tests/console/main.rs
      - crates/finder/tests/console/setup_kind.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/mod.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US8
        disposition: merge_order
        reason: "075 depends_on_landed 062, whose US8 last changed imaging/mod.rs (5ead4087)"
      - path: crates/finder/src/imaging/relation.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US8
        disposition: merge_order
        reason: "075 depends_on_landed 062, whose US8 last changed relation.rs (5ead4087); 075's US5 writes it beside US4 (concurrent)"
      - path: crates/finder/tests/console/setup_kind.rs
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US4
        disposition: merge_order
        reason: "075 depends_on_landed 062, whose US4 last changed setup_kind.rs (dd429430)"
    open_questions: []
  US5:
    tests:
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "kept rig, tonight 15° and eyepiece (750,420): line_up not_done with The finder camera's scale changed from 29.8″ to 37.3″ a pixel since the aim point was set; aim unchanged; no line_up redo; the same with setup.aim_finder_arcsec_per_px removed (29.8 from the readings)"
        decision: "spec.md:US5-S1"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "one imaging solve with Track off: outcome measured; relation.json one reading with that frame id and no set_aside; aim within 1 px of (750,420); setup.aim_finder_arcsec_per_px equals the reading's; line_up done; no line_up redo; with the eyepiece at (700,420) the same with aim within 1 px of (700,420)"
        decision: "spec.md:US5-S2"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "Track tracking: after a solve relation.held true, aim unchanged, line_up not_done with the scale reason, no line_up redo; after Track off and a newer live pointing, aim within 1 px of (750,420) and line_up done"
        decision: "spec.md:US5-S3"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "tonight's field 12.4°: line_up done with kept.what aim_point and null reason"
        decision: "spec.md:US5-S4"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "visual kind, a tap: aim_finder_arcsec_per_px 29.78; at 15° line_up not_done with the scale reason; a second tap 37.30 and done; after Forget aim point no aim_finder_arcsec_per_px"
        decision: "spec.md:US5-S5"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "at the scale change keep on line_up answers 409 only tonight's result closes line_up now; redo stashes the aim with its scale 29.78; keep restores it and line_up reads not_done with the scale reason again"
        decision: "spec.md:US5-S6"
      - path: crates/finder/tests/console/setup_finder_field.rs
        status: new
        disposition: add
        assertion: "README ### The measured aim point holds the scale drop sentence and the line_up scale sentence"
        decision: "spec.md:US5-S7"
    preserved_behavior:
      - "032's window, outliers and 10″ step are unchanged for readings at one finder camera scale; a frame of another size still drops everything"
      - "062 decision 2's 120″ re-open of a kept measured aim point is unchanged at one scale (setup_kept.rs passes unchanged)"
      - "the aim point's JSON in the session view and session.json stays {x, y}; with no kind set session.json gains nothing"
      - "074's application of a measured aim point (FR-001, FR-002) and the centring are unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console setup_finder_field"
        - "cargo nextest run -p finder --test console setup_"
        - "cargo nextest run -p finder --test console imaging_relation"
        - "cargo nextest run -p finder --test console imaging_align"
        - "cargo nextest run -p finder --test motion centre"
        - "cargo nextest run -p finder --test motion aim_held"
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
      - path: crates/finder/src/imaging/relation.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US4
        disposition: concurrent
        reason: "US4 adds forget_scale beside forget_readings (591-595); US5 edits Window::take (436-478) and Relation::take (712-753)"
      - path: crates/finder/src/setup.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US4
        disposition: concurrent
        reason: "US4 edits 375-382, 402-425, 511-514 and 893-921; US5 76-95, 274-300, 559-569 and 805-823"
      - path: crates/finder/README.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US4
        disposition: concurrent
        reason: "US4 edits ## Setup checklist after 780 and the MCP list at 249-251; US5 ### The measured aim point after 1407"
      - path: crates/finder/tests/console/main.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US4
        disposition: concurrent
        reason: "one mod line each in sorted places: setup_finder_field after setup_evidence, setup_optics after setup_live"
    open_questions: []
  US6:
    tests:
      - path: crates/finder/web/src/components/FocusCloseUp.test.tsx
        status: new
        disposition: add
        assertion: "close-up svg class photo and [image-rendering:pixelated], image href /api/imaging/frames/12/preview.jpg at 576,256 256x256 preserveAspectRatio none; viewBox and side 680 360 48 48 / 240 (bayer, 7.91 px), 576 256 256 256 / 128 (60 px), 644 324 120 120 / 240 (no bayer, 20 px); status The focus star · middle of the last 5 frames; no window img; no Measured on the frame's own samples; no style attribute"
        decision: "spec.md:US6-S1"
      - path: crates/finder/web/src/components/FocusCloseUp.test.tsx
        status: new
        disposition: add
        assertion: "history 8.3, 8.2, null, 8.0, 7.9, null, 8.1: viewBox 0 0 28 40, no rect, polylines 2,20.6 6,24.4 and 14,32.1 18,36.0, a line 25-27 at 28.3, a tick at x 18 from 32 to 40, stroke currentColor; Smallest 7.90 px · largest 8.30 px"
        decision: "spec.md:US6-S2"
      - path: crates/finder/web/src/components/FocusCloseUp.test.tsx
        status: new
        disposition: add
        assertion: "a running aid with tile (2,2) and a kept (0,0) found region: Reading the bottom right tile once; the focus region stays the top left tile. and no kept region line"
        decision: "spec.md:US6-S3"
      - path: crates/finder/web/src/components/FocusCloseUp.test.tsx
        status: new
        disposition: add
        assertion: "Start with an optics reset listed: More then I changed the optics posts /api/setup/reset {what optics} then GET /api/setup; status Done: I changed the optics."
        decision: "spec.md:US6-S4"
      - path: crates/finder/web/e2e/imaging-focus-star.spec.ts
        status: existing
        disposition: replace
        assertion: "the close-up img The focus star close up, imaging frame N visible after waitForResponse on its preview.jpg ok; no horizontal scroll; day screenshot more than 10,000 pixels off night red; night screenshot none (was: the window img and its naturalWidth)"
        decision: "spec.md:US6-S5"
      - path: crates/finder/web/src/components/FocusCloseUp.test.tsx
        status: new
        disposition: add
        assertion: "DESIGN.md's Focus block paragraph holds the close-up and history line words and not ink bars; design.json's Focus block description holds close-up and history line"
        decision: "spec.md:US6-S6"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "US8-S3: status without the window size, no Measured on the frame's own samples line, one polyline of twelve points, stroke currentColor, fill none, Smallest 7.85 px · largest 8.30 px; every other assertion kept (was: twelve rect bars and the two lines)"
        decision: "spec.md:FR-031"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "sixty sizes with a gap: viewBox 0 0 240 40, one polyline of 59 points, its last x 234; the no-style and currentColor loop kept (was: 59 rects, the last at x 232)"
        decision: "spec.md:FR-031"
      - path: crates/finder/web/src/components/FocusBlock.test.tsx
        status: existing
        disposition: replace
        assertion: "US9-S2: status The focus star · middle of the last 3 of 5 frames; the img The focus star close up, imaging frame 12 is an svg of class photo whose image href is /api/imaging/frames/12/preview.jpg; the frame-13 check kept; no img named The focus star close up during the field read (was: the window img)"
        decision: "spec.md:FR-030"
    preserved_behavior:
      - "Rough's whole frame and close-up pictures, the region aid's bars, the Focus frame time, the buttons and the focus star's remaining lines are unchanged"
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
        other_spec: 074-track-holds-the-imaging-camera-centre
        other_story: US7
        disposition: merge_order
        reason: "075 depends_on_landed 074, whose US7 last changed api.ts (22ffaf28)"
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
