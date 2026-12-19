# Implementation Plan: The Optics Reset Keeps the Focus Record

**Branch**: `091-optics-reset-keeps-the-focus-record` | **Date**: 2026-12-19 | **Spec**: `spec.md`

## Summary

One fix story for 075's *I changed the optics*, inside 075's code, from the catch-up grade of 075
US4 (findings 1 and 2) and the owner's call B1. A past night's focus record, still in tonight's
place, joins the earlier nights' part before the reset sets that part aside, as the next settled
reading would join it (FR-001), in memory or, with no imaging camera described, in `focus.json`
(FR-002); Keep and *Start setup again* join a past night the same way before they bring a
set-aside part back (FR-003); with no imaging camera described, the relation's two forgets edit
`relation.json` (FR-004); and, with D1 (a), Redo on a kept `imaging_focus` joins a past night
before it sets aside (FR-005). Nine scenarios in one new test file; no existing test, route,
MCP word or doc changes.

## Technical Context

- **Language**: Rust, `crates/finder` only. No page code.
- **Gates** (`ergane.yaml` at 807a6c19): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings` and the two `cargo doc -D
  warnings` runs; `test` = the page's `npm ci` and build, `cargo nextest run --workspace
  --all-targets --all-features --locked`, `cargo test --workspace --locked --doc`, then the
  page's typecheck, `format:check`, `npm test` and `CI=1 npm run e2e`.
- **Storage**: `focus.json` and `relation.json` keep their formats (`imaging-focus/1`,
  `imaging-relation/1`); only which parts they hold after a reset changes.
- **Constraints**: no crate or npm package added; `Cargo.toml`, `Cargo.lock`, `package.json` and
  `proto/` unchanged; no route, MCP tool or description, README or GLOSSARY.md change.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, solving and the focus reading's measure are untouched; only which parts of the focus record and the relation a setup action keeps, and where it writes them, change. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited, and no existing test (§ Shapes that existing tests pin). |
| III. Tests first, independent expectations | Oracles: hand-written `focus.json` and `relation.json` files and times; files and views read before a request; values read back from another read of the same folder; the simulator's PSF constant (spec.md § Oracles); the spec's literal words. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, from local sources only: a JSON patch crate for editing a file without its owner (none in the local cargo registry; `serde_json`, already a dependency, reads and writes both files whole); the repository's `reference-solutions/` (cedar-detect, cedar-solve: detection and solving only). In the repository: `Kept::note_at`'s over-night join (`crates/finder/src/imaging/focus.rs:651-660`), `Kept::describe` and `Kept::save` (`crates/finder/src/imaging/focus.rs:525-555`, `crates/finder/src/imaging/focus.rs:841-854`) and `relation::{load, save}`. Taken: all four, reused; no rule or file writer is written twice. |

## Project Structure

```text
crates/finder/src/imaging/focus.rs                   the join shared by note_at, forget_tonight, restore_earlier (FR-001, FR-003); the file form of both (FR-002, FR-003)
crates/finder/src/imaging/focus/run.rs               set_aside_optics and restore_focus pass the clock's now; set_aside_focus joins first (FR-005, D1)
crates/finder/src/imaging/relation.rs                forget_readings and forget_scale edit the file with no camera described (FR-004)
crates/finder/tests/console/setup_optics_kept.rs     new: the past-night rig and nine tests (US1-S1 to US1-S9)
crates/finder/tests/console/main.rs                  `mod setup_optics_kept;` after `mod setup_optics;`
```

`crates/finder/src/setup.rs` and `crates/finder/src/imaging/mod.rs` are not written: their calls
keep their names and arguments, and the imaging part reads `now` from its own clock, the console's
(`crates/finder/src/api.rs:423`).

## Interfaces

### The focus record: `crates/finder/src/imaging/focus.rs`

- `fn join_past_night(&mut self, now: f64) -> bool` (private: `focus::run` is a child module and
  may call it): while tonight's part began more than `NIGHT_S` before `now`, apply the over-night
  join `note_at` applies (`crates/finder/src/imaging/focus.rs:651-660`): the past night becomes
  the earlier part when there is none, when it is the smaller, or when the earlier part is set
  aside whatever its size, the mark then false and its altitude moved with it; then drop
  tonight's part and its altitude. True when anything changed; it writes nothing. `note_at`'s
  over-night branch may call it, so the rule lives in one place; `note_at`'s behaviour does not
  change (§ Shapes: the carry tests pin it).
- `pub fn forget_tonight(&mut self, now: f64)` (was `forget_tonight(&mut self)`, called only from
  `crates/finder/src/imaging/focus/run.rs:1748`): with no camera described, the file form;
  otherwise `join_past_night(now)`, then the mark as 075 sets it
  (`crates/finder/src/imaging/focus.rs:793`, after the join), tonight's part, its altitude and the
  region dropped, and `save()`. A night begun at most `NIGHT_S` before `now` is tonight's and is
  dropped as today, the same boundary `record` uses (`crates/finder/src/imaging/focus.rs:697`).
- `pub fn restore_earlier(&mut self, now: f64)` (was `restore_earlier(&mut self)`, called only
  from `crates/finder/src/imaging/focus/run.rs:1759`): with no camera described, the file form;
  otherwise, while the mark is set, `join_past_night(now)` (which clears the mark when the past
  night replaces the part), the mark cleared, and `save()`. With no mark it changes and writes
  nothing, as today.
- **The file form** replaces `forget_tonight_in_the_file`
  (`crates/finder/src/imaging/focus.rs:803-835`): read the file as `Stored` (a file that is
  missing, unreadable or not `imaging-focus/1` is left alone), describe a `Kept::new` over the same
  path for the file's own camera, and make the same change on it, which writes the file whole
  through `save`. `self` stays undescribed; the camera's own describe later reads the edited
  file. Its doc comment says so.
- `set_aside_earlier(&mut self)` keeps its signature
  (`crates/finder/tests/console/setup_set_aside.rs:492` calls it with no argument) and its body.

### The imaging part's calls: `crates/finder/src/imaging/focus/run.rs`

- `set_aside_optics` (`crates/finder/src/imaging/focus/run.rs:1742-1749`): `forget_tonight` with
  `self.clock.now()`.
- `restore_focus` (`crates/finder/src/imaging/focus/run.rs:1753-1760`): `restore_earlier` with
  `self.clock.now()`.
- `set_aside_focus` (`crates/finder/src/imaging/focus/run.rs:1733-1737`, FR-005, D1 (a)): the
  region forgotten as today, then `join_past_night(self.clock.now())`, then `set_aside_earlier()`,
  whose save writes both.
- Each reads the clock while it holds the imaging lock, as `note` does
  (`crates/finder/src/imaging/focus/run.rs:1637-1640`).

### The relation: `crates/finder/src/imaging/relation.rs`

- `forget_readings` and `forget_scale` (`crates/finder/src/imaging/relation.rs:611-621`): with a
  camera described, as today (memory, then `save`). With none, read `relation.json` and parse it
  as `Stored` (`crates/finder/src/imaging/relation.rs:103-114`); a file that is missing,
  unreadable or not `imaging-relation/1` is left alone and none is made; otherwise clear
  `readings` and `set_aside`, or set `scale` to `None`, keep `format`, `camera` and the rest, and
  write it with `relation::save` (`crates/finder/src/imaging/relation.rs:126-133`), printing a
  failed write as the method `save` does (`crates/finder/src/imaging/relation.rs:862-864`). The
  doc comments say the forget is made to the file when no camera is described.

### The test file: `crates/finder/tests/console/setup_optics_kept.rs`

- Its own copy of 075 US4's helpers (`console_at`, `ok`, `get`, `step`, `file`, `ready`, `solve`,
  `camera`, `crates/finder/tests/console/setup_optics.rs:34-108`) and the past-night rig
  (`earlier_night` with the record `{"tonight":{"px":2.0,"at":EARLIER,"since":EARLIER}}`, and
  `kept_rig`), plus a helper for the focus aid that makes tonight's part. US1-S6 to US1-S8 are
  `#[test]`s; the rest `#[tokio::test(start_paused = true)]`.
- Imports: `finder::imaging::{focus::{Kept, Of}, relation::{self, AimReading, CameraId,
  Relation, Scale, Stored}, simulated::SimulatedSolver}` as each test needs, and the support
  helpers `crates/finder/tests/console/setup_optics.rs:7-21` imports.

## What was read and what was not run

Read at 807a6c19: the catch-up grade of 075 US4 (2026-12-18) whole; 075's trio whole; 077's trio
for the form; `crates/finder/src/imaging/focus.rs` (the record, `Kept`, the file forms);
`crates/finder/src/imaging/focus/run.rs` (`note`, the set-aside calls, the view);
`crates/finder/src/setup.rs` (`imaging_focus`, `line_up`, `act`, `act_step`, `reset`,
`stop_holder`); `crates/finder/src/imaging/relation.rs` (`Stored`, `load`, `save`, `Relation`);
`crates/finder/src/imaging/mod.rs` (the forgets, `checklist_reads`, `attempt`); the simulator's
focus size (`crates/simulator/src/imaging.rs:33-35`, `crates/finder/src/imaging/simulated.rs:205-209`);
the tests in § Shapes that existing tests pin and their rigs; 032, 033, 054, 062 and 075's FRs
named in spec.md; the constitution, GLOSSARY.md, `docs/adr/`, `ergane.yaml`.

Not run: nothing was built, and no test was run (no probe build, the owner, 2026-12-04). These
rest on reading alone:
- that the past-night rig's tonight console reads `imaging_focus` `done` with `kept` from a
  tonight-only record (`crates/finder/src/imaging/focus.rs:703-711`,
  `crates/finder/src/setup.rs:524-529`, `crates/finder/src/setup.rs:544-555`; the grade read it
  the same way);
- that a request sent right after tonight's console is built lands before its imaging camera is
  described (neither the reset nor *Forget aim point* awaits anything before its forgets:
  `stop_holder` awaits only a running holder, `crates/finder/src/setup.rs:1210-1265`);
- that the simulator's stars at focus error 0 measure about 2.83 px, more than 2.0 (US1-S5);
- that a console built at T + 86,400 describes its imaging camera as one at T does;
- every "passes unchanged" in § Shapes that existing tests pin.

## Shapes that existing tests pin

Read from each test file at 807a6c19; every one passes unchanged.

- **075 US4, `crates/finder/tests/console/setup_optics.rs`.** S1
  (`crates/finder/tests/console/setup_optics.rs:174-226`): tonight's part made by the aid that
  night, beside an earlier part: tonight's own part is still forgotten (FR-001) and the earlier
  part set aside. S3 (`crates/finder/tests/console/setup_optics.rs:281-305`): the refusal comes
  before any change (`stop_holder` first), so both files stay byte for byte. S4
  (`crates/finder/tests/console/setup_optics.rs:310-324`): an earlier-only file with no camera:
  the file form writes `record.earlier_set_aside` true and no `region`, as today. S7
  (`crates/finder/tests/console/setup_optics.rs:398-442`): no focus record at all. S5, S6 and S8
  do not reach the changed code.
- **075 US3, `crates/finder/tests/console/setup_set_aside.rs`.** S1
  (`crates/finder/tests/console/setup_set_aside.rs:168-200`) and S2
  (`crates/finder/tests/console/setup_set_aside.rs:205-304`): Redo, Keep and *Start setup again*
  over an earlier-only record: there is no past night to join, so nothing changes. S5
  (`crates/finder/tests/console/setup_set_aside.rs:485-517`) calls `set_aside_earlier()`, whose
  signature stays.
- **062, `crates/finder/tests/console/setup_kept.rs`.** The focus Redo test
  (`crates/finder/tests/console/setup_kept.rs:396-484`) uses an earlier-only record; the tapped-aim
  test (`crates/finder/tests/console/setup_kept.rs:157-227`) has no `relation.json`, and a Redo on
  `line_up` before its camera is described now reads for the file and, finding none, makes none.
- **Forget aim point with a camera**: `crates/finder/tests/console/setup_switch.rs:299-320`
  forgets after `ready`, through the unchanged memory path.
- **`note_at`'s join**: the carry and record tests (`crates/finder/tests/console/imaging_focus_carry.rs`,
  `crates/finder/tests/console/imaging_focus_record.rs`) pin it; if `note_at` calls the shared
  join, its answers are the same.
- **The relation's describe**: `crates/finder/tests/console/imaging_hints.rs:757` and
  `crates/finder/tests/console/imaging_hints.rs:905` describe a `Relation` before using it;
  `crates/finder/tests/console/imaging_smoothing.rs:703-743` reads another camera's file at
  describe. Neither forgets before a describe.
- **Words**: the resets list (`crates/finder/tests/console/setup_kind.rs:79-88`), the README's
  reset sentences (`crates/finder/tests/console/setup_switch.rs:357`,
  `crates/finder/tests/console/setup_optics.rs:446-465`) and `reset_setup`'s description stay.

## Rig and fixture facts

- **The past-night rig's kept step.** `record` shows a past night as the earlier part
  (`crates/finder/src/imaging/focus.rs:703-711`), so the view's `focus.record.earlier` is
  `{at: EARLIER}` and `imaging_focus` reads `done` with `kept` `{"what":"focus_record","from":EARLIER}`
  before any request, as `kept_rig` asserts.
- **The relation after the earlier night**: its three solves leave a `scale` and `readings`
  (075's tests read both: `crates/finder/tests/console/setup_optics.rs:196-198`,
  `crates/finder/tests/console/setup_set_aside.rs:213-216`).
- **After the reset the aid notes with no measured scale** (the relation's scale is forgotten),
  so the record keeps the file's own (none) and 075 FR-022's scale reason never fires here. The
  aid's first settled reading has no reference (the earlier part set aside) and judges
  `no_record`; later ones judge against tonight's part. Scenarios wait on `focus.record.tonight`,
  never on a verdict.
- **Sizes**: at focus error 0 with no measure noise and binning 1 the simulator's star measures
  2√(2 ln 2) × 1.2 ≈ 2.83 px, so tonight's part in US1-S5 is larger than the hand-written 2.0 px
  and only FR-003's "whatever its size" makes it the earlier part.
- **JSON numbers**: compare `{"px":2.0,"at":EARLIER}` built with the `f64` constant `EARLIER`;
  `serde_json` does not count the integer 1768269600 equal to the file's 1768269600.0.
- **The next night's console, before *Start setup again***: its view shows the set-aside 2.0 px
  part (the smaller) beside the past night; US1-S5 asserts nothing there (spec.md § Edge Cases).

## Test impact

No existing test is edited. New: `crates/finder/tests/console/setup_optics_kept.rs` (nine tests)
and its `mod` line.

## Verification (before proposing)

Run the new tests first (`cargo nextest run -p finder --test console setup_optics_kept`), then the
record's `development` checks, then both gates. Copy every literal word and JSON shape from
spec.md. A failing existing test is an escalation with its exact output.

## Plan traps

1. **The size line.** *Check:* the story's whole diff stays under 64 KiB (65,536 B), so its raw
   estimate stays under about 47 KB (65,536 B / 1.35). At the measured rates (Rust code edits
   ×2.2, a new test file ×1.05):
   | Story | Parts (KB raw) | Total | % |
   |---|---|---|---|
   | US1 | focus.rs 3.0 → 6.6, focus/run.rs 0.4 → 0.9, relation.rs 1.1 → 2.4, setup_optics_kept.rs (the rig and nine tests) 22.2 → 23.3, mod line 0.03 | 33.2 | 68 |
   If the diff nears the line, trim the test file's helper copies first, never a scenario.
2. **The no-camera scenarios prove the file path only if nothing yields first** (075 US4-S4's
   rig). US1-S3 and US1-S4 post right after tonight's console is built and one read of
   `GET /api/imaging`, as `crates/finder/tests/console/setup_optics.rs:310-318` does; a sleep or
   an `until` in between lets the camera be described and the memory path run. US1-S7 and
   US1-S8 pin the file forms deterministically, on values never described.
3. **The judge reads the words alone** (REFINEMENT-GAPS 069 US11, 070 US10). Every Then names its
   key, value and JSON shape; EARLIER and T are spelled out in each scenario that uses them.
   There is no page in this spec and no night-mode phrase.
4. **"Changes nothing" with the state set** (072 US2). US1-S2 makes tonight's part after the
   reset and checks the mark stays; US1-S4's *Forget aim point* checks the scale it must not
   drop; US1-S6 D checks tonight's own part is still forgotten.
5. **A named rig must produce the value** (070 US3-S1, 073 US5-S4, 077 US4-S6). The past-night
   rig's kept step, the relation's scale and readings, the aid's tonight part and the 2.83 px
   size are each traced in § Rig and fixture facts.
6. **One rule, one place** (the owner, 11-22: the general rule first). The join is `note_at`'s;
   `forget_tonight`, `restore_earlier` and Redo's path call one helper, and the file form reuses
   `describe` and `save`. Write no second version of either.
7. **"Passes unchanged" read from the tests** (069 US12). § Shapes cites each test's own lines;
   `set_aside_earlier` keeps its signature because a landed test calls it.
8. **Every writer of the files is in the writes** (069 US1). The changed behaviour lives in
   `focus.rs`, `focus/run.rs` and `relation.rs`; `setup.rs` and `imaging/mod.rs` keep their calls.
9. **No count or word elsewhere changes** (077 US11). No route, MCP tool, README, GLOSSARY.md or
   docs page states anything this spec changes; grep found none to update.
10. **The file form writes what `save` writes.** A `focus.json` from before 075 with a `fixed`
    region loses it when the file form writes, since `describe` reads a fixed region as none
    (075 FR-004); this is the region 075 already treats as absent.

## Risks

- **The night after a reset, before anything joins the past night**, the view shows the smaller
  of the set-aside part and that past night, marked set aside, with `imaging_focus` not done and
  a check answering `no_record`, until *Start setup again* or the first settled reading. That is
  075's read, not changed here; no path brings the old record back to judging (FR-003 joins
  first). Making the reads show the join is a possible follow-up.
- **075's mark with no earlier part** (a reset that forgets only tonight's own part) is left as
  075 wrote it; the grade called it harmless, and it is outside this spec.
- **A file of another camera** is edited by the file forms, as 075's focus file form already
  edits one; the camera later described reads only its own.

## Builders

One story; the five factors are scored in the drafting report. The owner is choosing this
weekend's builder; the seat adds the story's `persona:` line after the owner answers (no line
means the default implementer).

## Prerequisites before this spec is flipped to `ready`

1. Every spec in `depends_on_landed` has landed on `main`: met at 807a6c19 (075 in full; 077's
   eleven stories, #610 to #620).
2. The owner answers D1 (spec.md § Owner decisions): open.
3. The owner names the builder and the seat sets the `persona:` line: open.
4. A cynical review round, if the seat asks for one, folded: open.

## Outside the factory

On the next field night that follows a night with a focus record: before focusing, check that
`imaging_focus` reads kept from the last session; press *I changed the optics* only if the optics
changed, and confirm the record stays shown and set aside; press *Start setup again* and confirm
it comes back.

## Refinement Record

Drafted on 2026-12-19 against `main` at 807a6c19; nothing built or run (§ What was read). Writes
come from the task text. Each existing file the story writes names the landed spec story that last
wrote it on `main` (`merge_order`; every such spec is in `depends_on_landed`). One story, so no
intra-spec edge or concurrent pair. The one choice the record rests on that is not 075's or 062's
landed text is D1, open until the flip; with (b), US1-S9's entry drops.

```yaml
version: 1
reviewed_revision: 807a6c19aacd524388b0ca7db154ea0aeca967f9
stories:
  US1:
    tests:
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "past-night rig (tonight-only record 2.0 px at EARLIER), optics reset: focus.json no region and record exactly {earlier {px 2.0, at EARLIER}, earlier_set_aside true}; focus.record no tonight, earlier at EARLIER set_aside true; imaging_focus not_done, reason The optics changed, kept {focus_record, EARLIER}"
        decision: "spec.md:US1-S1"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "after the reset a find aid makes tonight's part: earlier still at EARLIER set_aside true, file earlier {2.0, EARLIER} with earlier_set_aside true and a tonight object; after Start setup again imaging_focus done kept {focus_record, EARLIER}, no set_aside key, file earlier {2.0, EARLIER} with no earlier_set_aside"
        decision: "spec.md:US1-S2"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "reset before the camera is ready: focus.json before ready no region, record exactly {earlier {2.0, EARLIER}, earlier_set_aside true}; after ready earlier set_aside true at EARLIER, imaging_focus not_done The optics changed kept {focus_record, EARLIER}; after Start setup again done with that kept, no set_aside key"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "reset before ready: relation.json after ready has no scale, readings or set_aside, format and camera as read before, the view's relation no scale; Forget aim point before ready instead: no readings or set_aside, scale and the view's relation.scale as read before, no session aim"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "reset, a find aid's tonight part (px above 2.0) read, console dropped, a console at T + 86,400 ready, Start setup again: file record earlier px and at equal the read tonight part's, no tonight, no earlier_set_aside; focus.record.earlier at equal to it, no set_aside key"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "Kept A 2.4 then 3.6, B 3.6 then 2.4 (note_at at 50 deg), C as A then set_aside_earlier, D 3.0 at T - 43,200; forget_tonight(T): no tonight part; earlier 2.4, 2.4, 3.6, none; B altitudes earlier Some(50.0); A-C earlier_set_aside true and reference None; reloaded A-C read the same"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "never-described Kept over a tonight-only focus.json: forget_tonight(T) writes format imaging-focus/1, the camera, no region, record exactly {earlier {2.0, EARLIER}, earlier_set_aside true}; restore_earlier(T) writes record exactly {earlier {2.0, EARLIER}}; a described Kept answers reference Some((2.0, Of::Earlier))"
        decision: "spec.md:US1-S7"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "never-described Relation over a saved relation.json (scale 1.10, two held readings, one set aside): forget_readings then load: no readings, no set-aside, scale as written; forget_scale then load: no scale, no readings; forget_readings over an empty folder makes no relation.json"
        decision: "spec.md:US1-S8"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "past-night rig, Redo on imaging_focus: focus.json no region, record exactly {earlier {2.0, EARLIER}, earlier_set_aside true}; after a find aid earlier set_aside true at EARLIER and file earlier_set_aside true; after Keep imaging_focus done kept {focus_record, EARLIER}, no set_aside key"
        decision: "spec.md:US1-S9"
    preserved_behavior:
      - "tonight's own part (a night begun at most 12 hours before) is forgotten by the reset as 075 FR-018 says: crates/finder/tests/console/setup_optics.rs:174-226 passes unchanged"
      - "a refused reset or Redo changes neither file: crates/finder/tests/console/setup_optics.rs:281-305 and the set-aside refusal tests pass unchanged"
      - "the reset with no camera over an earlier-only file writes the mark and drops the region as before: crates/finder/tests/console/setup_optics.rs:310-324 passes unchanged"
      - "Redo, Keep and Start setup again over an earlier-only record behave as 075 US3 says: setup_set_aside.rs passes unchanged"
      - "note_at's join and the reads (record, reference, altitudes) answer as before: imaging_focus_carry.rs and imaging_focus_record.rs pass unchanged"
      - "with a camera described both relation forgets change memory and the file as before: crates/finder/tests/console/setup_switch.rs:299-320 passes unchanged"
      - "no route, MCP tool, description, resets entry, README or GLOSSARY.md word changes: crates/finder/tests/console/setup_kind.rs:79-88 and crates/finder/tests/console/setup_optics.rs:446-465 pass unchanged"
    checks:
      development:
        - "cargo nextest run -p finder --test console setup_optics_kept"
        - "cargo nextest run -p finder --test console setup_"
        - "cargo nextest run -p finder --test console imaging_focus"
        - "cargo nextest run -p finder --test console imaging_smoothing"
        - "cargo nextest run -p finder --test mcp setup_"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finder/src/imaging/focus.rs
      - crates/finder/src/imaging/focus/run.rs
      - crates/finder/src/imaging/relation.rs
      - crates/finder/tests/console/setup_optics_kept.rs
      - crates/finder/tests/console/main.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/finder/src/imaging/focus.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US4
        disposition: merge_order
        reason: "091 depends_on_landed 075, whose US4 last changed focus.rs (b24b3b50)"
      - path: crates/finder/src/imaging/focus/run.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US4
        disposition: merge_order
        reason: "091 depends_on_landed 075, whose US4 last changed focus/run.rs (b24b3b50)"
      - path: crates/finder/src/imaging/relation.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US5
        disposition: merge_order
        reason: "091 depends_on_landed 075, whose US5 last changed relation.rs (a228e0c1)"
      - path: crates/finder/tests/console/main.rs
        other_spec: 077-imaging-plan-runs-the-night
        other_story: US7
        disposition: merge_order
        reason: "091 depends_on_landed 077, whose US7 last changed tests/console/main.rs (1aab5c2f)"
    open_questions: []
```
