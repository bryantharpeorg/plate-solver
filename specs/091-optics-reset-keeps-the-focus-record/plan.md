# Implementation Plan: The Optics Reset Keeps the Focus Record

**Branch**: `091-optics-reset-keeps-the-focus-record` | **Date**: 2026-12-19 | **Spec**: `spec.md`

## Summary

One fix story for 075's *I changed the optics*, inside 075's code, from the catch-up grade of 075
US4 (findings 1 and 2) and the owner's call B1, folded with cynical review round 1. One rule for
a past night, the one `Kept::note_at` already applies: the reads show a past night beside a
set-aside earlier part as the join leaves it (FR-006), and every change that sets the earlier part
aside or brings it back writes that join first: the reset (FR-001, in memory or, with no imaging
camera described, in `focus.json`, FR-002), Keep and *Start setup again* (FR-003) and, with D1
(a), Redo (FR-005), whose `set_aside_earlier` joins itself (owner approval 1). The mark is held
exactly while an earlier part is. With no imaging camera described, the relation's two forgets
edit `relation.json` (FR-004). Ten scenarios in one new test file; one existing test line changes;
no route, MCP word or doc changes.

## Technical Context

- **Language**: Rust, `crates/finder` only. No page code.
- **Gates** (`ergane.yaml` at 807a6c19): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings` and the two `cargo doc -D
  warnings` runs; `test` = the page's `npm ci` and build, `cargo nextest run --workspace
  --all-targets --all-features --locked`, `cargo test --workspace --locked --doc`, then the
  page's typecheck, `format:check`, `npm test` and `CI=1 npm run e2e`.
- **Storage**: `focus.json` and `relation.json` keep their formats (`imaging-focus/1`,
  `imaging-relation/1`); only which parts they hold after a reset or a bring-back changes.
- **Constraints**: no crate or npm package added; `Cargo.toml`, `Cargo.lock`, `package.json` and
  `proto/` unchanged; no route, MCP tool or description, README or GLOSSARY.md change.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection, solving and the focus reading's measure are untouched; only which parts of the focus record and the relation a setup action keeps, how the record reads a past night beside a set-aside part, and where the changes are written, change. |
| II. Never weaken a gate | No golden, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. One existing test line changes by owner approval 1, keeping its check and meaning; no check is dropped. |
| III. Tests first, independent expectations | Oracles: hand-written `focus.json` and `relation.json` files and times; files and views read before a request; values read back from another read of the same folder; the simulator's PSF constant (spec.md § Oracles); the spec's literal words. |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml`, `Cargo.lock`, `unsafe`, `proto/`, `crates/math-core`, `crates/pattern-database`, `crates/database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | Looked for, from local sources only: a JSON patch crate for editing a file without its owner (none in the local cargo registry; `serde_json`, already a dependency, reads and writes both files whole); the repository's `reference-solutions/` (cedar-detect, cedar-solve: detection and solving only). In the repository: `Kept::note_at`'s over-night join (`crates/finder/src/imaging/focus.rs:651-660`), `Kept::describe` and `Kept::save` (`crates/finder/src/imaging/focus.rs:525-555`, `crates/finder/src/imaging/focus.rs:841-854`) and `relation::{load, save}`. Taken: all four, reused; no rule or file writer is written twice. |

## Project Structure

```text
crates/finder/src/imaging/focus.rs                   the join shared by note_at, set_aside_earlier, forget_tonight, restore_earlier (FR-001, FR-003, FR-005); the mark rule; the reads (FR-006); the file form (FR-002, FR-003)
crates/finder/src/imaging/focus/run.rs               set_aside_focus, set_aside_optics and restore_focus pass the clock's now; the view's mark read at now (FR-006)
crates/finder/src/imaging/relation.rs                forget_readings and forget_scale edit the file with no camera described (FR-004)
crates/finder/tests/console/setup_optics_kept.rs     new: the past-night rig and ten tests (US1-S1 to US1-S10)
crates/finder/tests/console/main.rs                  `mod setup_optics_kept;` after `mod setup_optics;`
crates/finder/tests/console/setup_set_aside.rs       owner approval 1 (line 492)
```

`crates/finder/src/setup.rs` and `crates/finder/src/imaging/mod.rs` are not written: their calls
keep their names and arguments, and the imaging part reads `now` from its own clock, the console's
(`crates/finder/src/api.rs:423`).

## Interfaces

### The focus record: `crates/finder/src/imaging/focus.rs`

- `fn join_past_night(&mut self, now: f64) -> bool` (private): while tonight's part began more
  than `NIGHT_S` before `now`, apply the over-night join `note_at` applies
  (`crates/finder/src/imaging/focus.rs:651-660`): the past night becomes the earlier part when
  there is none, when it is strictly the smaller, or when the earlier part is set aside whatever
  its size, the mark then false and its altitude moved with it; then drop tonight's part and its
  altitude. True when anything changed; it writes nothing. `note_at`'s over-night branch calls
  it, so the rule lives in one place; `note_at`'s answers do not change (§ Shapes: the carry
  tests pin them).
- **The mark rule**: wherever the earlier part is set aside, `earlier_set_aside =
  self.earlier.is_some()` after the join, replacing `self.earlier.is_some() ||
  self.tonight.is_some()` at `crates/finder/src/imaging/focus.rs:568` and
  `crates/finder/src/imaging/focus.rs:793`.
- `pub fn set_aside_earlier(&mut self, now: f64)` (was `set_aside_earlier(&mut self)`; owner
  approval 1; FR-005, D1 (a)): with no camera described, nothing, as today; otherwise
  `join_past_night(now)`, the mark by the rule, `save()`.
- `pub fn forget_tonight(&mut self, now: f64)` (was `forget_tonight(&mut self)`, called only from
  `crates/finder/src/imaging/focus/run.rs:1748`): with no camera described, the file form;
  otherwise `join_past_night(now)`, the mark by the rule, tonight's part, its altitude and the
  region dropped, and `save()`. A night begun at most `NIGHT_S` before `now` is tonight's and is
  dropped as today, the same boundary `record` uses (`crates/finder/src/imaging/focus.rs:697`).
- `pub fn restore_earlier(&mut self, now: f64)` (was `restore_earlier(&mut self)`, called only
  from `crates/finder/src/imaging/focus/run.rs:1759`): with no camera described, the file form;
  otherwise, while the mark is set, `join_past_night(now)` (which clears the mark when the past
  night replaces the part), the mark cleared, and `save()`. With no mark it changes and writes
  nothing, as today.
- **The reads (FR-006).** `pub fn earlier_set_aside_at(&self, now: f64) -> bool`: the mark, and
  false while a past night sits in tonight's place. `record` and `altitudes` show a past night
  as the earlier part whenever the earlier part is set aside, whatever its size (the past
  branch's `kept.px <= px` test at `crates/finder/src/imaging/focus.rs:708` and
  `crates/finder/src/imaging/focus.rs:760` also requires the part not set aside); `reference`
  takes the earlier part while `!earlier_set_aside_at(now)`
  (`crates/finder/src/imaging/focus.rs:727`). `earlier_set_aside()` stays the raw mark (075
  US3-S5's test reads it).
- **The file form** replaces `forget_tonight_in_the_file`
  (`crates/finder/src/imaging/focus.rs:803-835`): read the file as `Stored` (a file that is
  missing, unreadable or not `imaging-focus/1` is left alone), describe a `Kept::new` over the same
  path for the file's own camera, and make the same change on it, which writes the file whole
  through `save`. `self` stays undescribed; the camera's own describe later reads the edited
  file. Its doc comment says so.

### The imaging part's calls: `crates/finder/src/imaging/focus/run.rs`

- `set_aside_focus` (`crates/finder/src/imaging/focus/run.rs:1733-1737`): the region forgotten as
  today, then `set_aside_earlier(self.clock.now())`.
- `set_aside_optics` (`crates/finder/src/imaging/focus/run.rs:1742-1749`): `forget_tonight` with
  `self.clock.now()`.
- `restore_focus` (`crates/finder/src/imaging/focus/run.rs:1753-1760`): `restore_earlier` with
  `self.clock.now()`.
- The view's mark (`crates/finder/src/imaging/focus/run.rs:1913`): `earlier_set_aside_at(now)`,
  the view's own `now`.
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
  `kept_rig`), plus helpers for the focus aid that makes tonight's part and for a focus check.
  US1-S6 to US1-S8 and US1-S10 are `#[test]`s; the rest `#[tokio::test(start_paused = true)]`.
- Imports: `finder::imaging::{focus::{Kept, Of}, relation::{self, AimReading, CameraId,
  Relation, Scale, Stored}, simulated::SimulatedSolver}` as each test needs, and the support
  helpers `crates/finder/tests/console/setup_optics.rs:7-21` imports.

## What was read and what was not run

Read at 807a6c19: the catch-up grade of 075 US4 (2026-12-18) whole; cynical review round 1 and
the seat's decisions on it; 075's trio whole; 077's trio for the form;
`crates/finder/src/imaging/focus.rs` (the record, `Kept`, the file forms);
`crates/finder/src/imaging/focus/run.rs` (`note`, the set-aside calls, the view);
`crates/finder/src/setup.rs` (`checklist`'s evidence, `imaging_focus`, `line_up`, `unmet_redo`,
`act`, `act_step`, `reset`, `stop_holder`); `crates/finder/src/imaging/relation.rs` (`Stored`,
`load`, `save`, `Relation`); `crates/finder/src/imaging/mod.rs` (the forgets, `checklist_reads`,
`attempt`, `follow`); `crates/finder/src/imaging/run.rs`'s focus pause words; `status::read`;
the simulator's focus size (`crates/simulator/src/imaging.rs:33-35`,
`crates/finder/src/imaging/simulated.rs:205-209`); the tests in § Shapes that existing tests pin
and their rigs; 032, 033, 054, 062 and 075's FRs named in spec.md; the constitution, GLOSSARY.md,
`docs/adr/`, `ergane.yaml`.

Not run: nothing was built, and no test was run (no probe build, the owner, 2026-12-04). These
rest on reading alone:
- that the past-night rig's tonight console reads `imaging_focus` `done` with `kept` from a
  tonight-only record (`crates/finder/src/imaging/focus.rs:703-711`,
  `crates/finder/src/setup.rs:524-529`, `crates/finder/src/setup.rs:544-555`);
- that a request sent right after tonight's console is built, with nothing awaited between, runs
  its forgets before the camera is described: the imaging camera's task (`follow`,
  `crates/finder/src/imaging/mod.rs:1318-1360`) first runs at an await, `GET /api/imaging`'s
  handler awaits nothing (`crates/finder/src/imaging/routes.rs:130-135`), and `stop_holder`
  awaits only a running holder (`crates/finder/src/setup.rs:1210-1265`);
- that the simulator's stars at focus error 0 measure about 2.83 px, more than 2.0, and that a
  check on the next night's console, synced, reads that size and judges `good` (US1-S5);
- that a console built at T + 86,400 is synced by `ready` and describes its imaging camera as
  one at T does;
- every "passes unchanged" in § Shapes that existing tests pin.

## Shapes that existing tests pin

Read from each test file at 807a6c19; every one passes unchanged but for owner approval 1.

- **075 US4, `crates/finder/tests/console/setup_optics.rs`.** S1
  (`crates/finder/tests/console/setup_optics.rs:174-226`): tonight's part made by the aid that
  night, beside an earlier part: tonight's own part is still forgotten (FR-001) and the earlier
  part set aside (an earlier part is held, so the mark rule keeps the mark). S3
  (`crates/finder/tests/console/setup_optics.rs:281-305`): the refusal comes before any change
  (`stop_holder` first), so both files stay byte for byte. S4
  (`crates/finder/tests/console/setup_optics.rs:310-324`): an earlier-only file with no camera:
  the file form writes `record.earlier_set_aside` true and no `region`, as today. S7
  (`crates/finder/tests/console/setup_optics.rs:398-442`): no focus record at all. S5, S6 and S8
  do not reach the changed code.
- **075 US3, `crates/finder/tests/console/setup_set_aside.rs`.** S1
  (`crates/finder/tests/console/setup_set_aside.rs:168-200`) and S2
  (`crates/finder/tests/console/setup_set_aside.rs:205-304`): Redo, Keep and *Start setup again*
  over an earlier-only record, and a restart at T that reads the set-aside mark: there is no past
  night, so neither the join nor the reads change anything. S5
  (`crates/finder/tests/console/setup_set_aside.rs:485-517`) calls `set_aside_earlier()`: owner
  approval 1 passes `live::START`, where its 3.6 px part is tonight's own, so nothing joins;
  its reads at `live::START` and at the next night's note answer as before.
- **The mark**: every test that reads it holds an earlier part
  (`crates/finder/tests/console/setup_optics.rs:201-205`,
  `crates/finder/tests/console/setup_optics.rs:318-322`,
  `crates/finder/tests/console/setup_set_aside.rs:177-190`,
  `crates/finder/tests/console/setup_set_aside.rs:496-512`), so the mark rule changes none.
- **062, `crates/finder/tests/console/setup_kept.rs`.** The focus Redo test
  (`crates/finder/tests/console/setup_kept.rs:396-484`) uses an earlier-only record; the tapped-aim
  test (`crates/finder/tests/console/setup_kept.rs:157-227`) has no `relation.json`, and a Redo on
  `line_up` before its camera is described now reads for the file and, finding none, makes none.
- **Forget aim point with a camera**: `crates/finder/tests/console/setup_switch.rs:299-320`
  forgets after `ready`, through the unchanged memory path.
- **`note_at`'s join**: the carry and record tests (`crates/finder/tests/console/imaging_focus_carry.rs`,
  `crates/finder/tests/console/imaging_focus_record.rs`) pin it with no set-aside part; the reads'
  change applies only beside a set-aside part, and `note_at` calling the shared join answers the
  same.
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
  before any request, as `kept_rig` asserts. On 075's own kept rig (an earlier part) US1-S1,
  US1-S3 and US1-S9 would pass on 807a6c19: each Given names the tonight-only record.
- **The relation after the earlier night**: its three solves leave a `scale` and `readings`
  (075's tests read both: `crates/finder/tests/console/setup_optics.rs:196-198`,
  `crates/finder/tests/console/setup_set_aside.rs:213-216`).
- **After the reset the aid notes with no measured scale** (the relation's scale is forgotten),
  so the record keeps the file's own (none) and 075 FR-022's scale reason never fires here. The
  aid's first settled reading has no reference (the earlier part set aside) and judges
  `no_record`; later ones judge against tonight's part. Scenarios wait on `focus.record.tonight`,
  never on an aid's verdict.
- **Sizes**: at focus error 0 with no measure noise and binning 1 the simulator's star measures
  2√(2 ln 2) × 1.2 ≈ 2.83 px, so tonight's part in US1-S5 is larger than the hand-written 2.0 px
  and only the join's "whatever its size" makes it the earlier part.
- **US1-S5's night after.** The console at T + 86,400 holds the 2.0 px part set aside and the
  2.83 px part in tonight's place, its night begun a day before. FR-006 reads the 2.83 px part as
  the earlier part; the check (no `exposure_ms`, the kept region the aid found) reads 2.83 px
  again, Track off so no altitude carry, and judges `good` against it. The reset's reasoned redo
  is still open that night (`crates/finder/src/setup.rs:676-684`: only that night's evidence
  meets it), so `imaging_focus` reads `not_done` before the check and `done` only once the
  checklist records the check's `good` (`crates/finder/src/setup.rs:270-299`); the scenario reads
  `GET /api/setup` after the check.
- **JSON numbers**: compare `{"px":2.0,"at":EARLIER}` built with the `f64` constant `EARLIER`;
  `serde_json` does not count the integer 1768269600 equal to the file's 1768269600.0.

## Test impact

One existing test line changes (owner approval 1, `crates/finder/tests/console/setup_set_aside.rs:492`).
New: `crates/finder/tests/console/setup_optics_kept.rs` (ten tests) and its `mod` line.

## Verification (before proposing)

Run the new tests first (`cargo nextest run -p finder --test console setup_optics_kept`), then the
record's `development` checks, then both gates. Copy every literal word and JSON shape from
spec.md. A failing existing test that no approval names is an escalation with its exact output.

## Plan traps

1. **The size line.** *Check:* the story's whole diff stays under 64 KiB (65,536 B), so its raw
   estimate stays under about 47 KB (65,536 B / 1.35). At the measured rates (Rust code edits
   ×2.2, a new test file ×1.05, an edit of an existing test about 650 B a hunk), with the test
   file measured against `crates/finder/tests/console/setup_optics.rs` (17.0 KB: 4.8 KB of
   helpers, 0.8 to 2.5 KB a test):
   | Story | Parts (KB raw) | Total | % |
   |---|---|---|---|
   | US1 | focus.rs 4.0 → 8.8, focus/run.rs 0.5 → 1.1, relation.rs 1.1 → 2.4, setup_optics_kept.rs (5.8 of helpers, ten tests 23.3) 29.1 → 30.6, approval 1 one hunk 0.65, mod line 0.03 | 43.6 | 90 |
   Under the seat's 92% stop, with little room: if the diff nears the line, trim the test file's
   helper copies first (only what the ten tests call), never a scenario.
2. **The no-camera scenarios prove the file path only if nothing awaits first** (075 US4-S4's
   rig; review r1, 7). US1-S3 and US1-S4 build tonight's console, read `GET /api/imaging` and
   post, with nothing awaited between, as `crates/finder/tests/console/setup_optics.rs:310-318`
   does; their Thens read that `state` as not `ready`. A sleep or an `until` before the post lets
   the camera be described and the memory path run. A `state` read after the reset's answer is
   not asserted: the reset's answer awaits `checklist`, whose `status::read` awaits
   `spawn_blocking` (`crates/finder/src/status.rs:803-830`), and the camera's task may describe it
   then. US1-S7 and US1-S8 pin the file forms deterministically, on values never described.
3. **The judge reads the words alone** (REFINEMENT-GAPS 069 US11, 070 US10). Every Then names its
   key, value and JSON shape; EARLIER and T are spelled out in each scenario that uses them, and
   each Given that uses the past-night rig names its tonight-only record. There is no page in
   this spec and no night-mode phrase.
4. **"Changes nothing" with the state set** (072 US2). US1-S2 makes tonight's part after the
   reset and checks the mark stays; US1-S4's *Forget aim point* checks the scale it must not
   drop; US1-S6 D checks tonight's own part is still forgotten and leaves no mark; US1-S7 checks
   an other-format file stays byte for byte.
5. **A named rig must produce the value** (070 US3-S1, 073 US5-S4, 077 US4-S6). The past-night
   rig's kept step, the relation's scale and readings, the aid's tonight part, the 2.83 px size,
   and US1-S5's check and step state on the night after are each traced in § Rig and fixture
   facts.
6. **One rule, one place** (the owner, 11-22: the general rule first; 12-02: design for the code).
   The join is `note_at`'s; `set_aside_earlier`, `forget_tonight` and `restore_earlier` call one
   helper, the reads apply the same rule, and the file form reuses `describe` and `save`. Write no
   second version of either.
7. **"Passes unchanged" read from the tests** (069 US12). § Shapes cites each test's own lines;
   the one line that changes is owner approval 1.
8. **Every writer of the files is in the writes** (069 US1). The changed behaviour lives in
   `focus.rs`, `focus/run.rs` and `relation.rs`; `setup.rs` and `imaging/mod.rs` keep their calls.
9. **No count or word elsewhere changes** (077 US11). No route, MCP tool, README, GLOSSARY.md or
   docs page states anything this spec changes; grep found none to update.
10. **The file form writes what `save` writes.** A `focus.json` from before 075 with a `fixed`
    region loses it when the file form writes, since `describe` reads a fixed region as none
    (075 FR-004); this is the region 075 already treats as absent.
11. **Shared files with other drafts.** 090 (draft PR #607) also writes
    `crates/finder/tests/console/main.rs` and cites `crates/finder/src/imaging/relation.rs`
    lines FR-004 moves; 090 re-anchors after 091 lands. The 077 follow-ups re-anchor on 091's
    code too.

## Risks

- **The reset's reasoned redo stays open on a later night** until that night's own focus evidence
  or *Start setup again* (062 and 075 as landed, `crates/finder/src/setup.rs:676-684`): on the
  night after, `imaging_focus` reads "The optics changed" until a check or the aid judges `good`,
  though the newer record judges (FR-006). Outside this spec; a possible follow-up.
- **A file of another camera** is edited by the file forms, as 075's focus file form already
  edits one; the camera later described reads only its own.

## Builders

One story; the five factors are scored in the drafting report. The owner is choosing this
weekend's builder; the seat adds the story's `persona:` line after the owner answers (no line
means the default implementer).

## Prerequisites before this spec is flipped to `ready`

1. Every spec in `depends_on_landed` has landed on `main`: met at 807a6c19 (075 in full; 077's
   eleven stories, #610 to #620).
2. The owner confirms D1 (a) and owner approval 1 (spec.md § Owner decisions, § Owner approvals):
   met (2026-12-19, "Yes": D1 (a), approval 1 and the flip).
3. The builder: not a flip gate. The owner names it and the seat adds the `persona:` line before
   the story is dispatched; with no line the default implementer builds it.
4. Cynical review round 1, folded: met (2026-12-19). The owner flipped the fold as it stands: met.

## Outside the factory

On the next field night that follows a night with a focus record: before focusing, check that
`imaging_focus` reads kept from the last session; press *I changed the optics* only if the optics
changed, and confirm the record stays shown and set aside; press *Start setup again* and confirm
it comes back. On the night after a reset, confirm the first focus check judges against the record
made with the new optics.

## Refinement Record

Drafted on 2026-12-19 against `main` at 807a6c19 and folded the same day with cynical review
round 1; nothing built or run (§ What was read). Writes come from the task text. Each existing
file the story writes names the landed spec story that last wrote it on `main` (`merge_order`;
every such spec is in `depends_on_landed`). One story, so no intra-spec edge or concurrent pair.
The choices the record rests on that are not 075's or 062's landed text are D1 (a) and owner
approval 1, both answered by the owner on 2026-12-19.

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
        assertion: "GET /api/imaging read before the reset not ready; focus.json before ready no region, record exactly {earlier {2.0, EARLIER}, earlier_set_aside true}; after ready earlier set_aside true at EARLIER, imaging_focus not_done The optics changed kept {focus_record, EARLIER}; after Start setup again done with that kept, no set_aside key"
        decision: "spec.md:US1-S3"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "state read before the reset not ready; relation.json after ready has no scale, readings or set_aside, format and camera as read before, the view's relation no scale; Forget aim point instead: no readings or set_aside, scale and the view's relation.scale as read before, no session aim"
        decision: "spec.md:US1-S4"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "reset, a find aid's tonight part (px above 2.0) read, console dropped, a synced console at T + 86,400: before a check earlier at that part's at, no set_aside; the check good with reference.of earlier; imaging_focus then done kept.from that at; after Start setup again file earlier px and at equal that part's, no tonight, no earlier_set_aside"
        decision: "spec.md:US1-S5"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "Kept A 2.4 then 3.6, B 3.6 (no alt) then 2.4 (note_at 50 deg), C as A then set_aside_earlier(N2), D 3.0 at T - 43,200, E 2.4 then 2.4 (50 deg); forget_tonight(T): no tonight part; earlier 2.4@EARLIER, 2.4@N2, 3.6@N2, none, 2.4@EARLIER; altitudes earlier B Some(50.0), E None; mark true for A B C E, false for D; reference None for A B C E; reloaded the same"
        decision: "spec.md:US1-S6"
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "never-described Kepts: tonight-only past file -> format imaging-focus/1, camera, no region, record exactly {earlier {2.0, EARLIER}, earlier_set_aside true}; since T - 43,200 -> format and camera, no region, no record; imaging-focus/0 file byte for byte; restore_earlier(T) on the first -> record exactly {earlier {2.0, EARLIER}}; described Kept answers reference Some((2.0, Of::Earlier))"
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
      - path: crates/finder/tests/console/setup_optics_kept.rs
        status: new
        disposition: add
        assertion: "Kept noted 3.0 at EARLIER, set_aside_earlier(N2), noted 4.0 at N2; at N3 record earlier 4.0 at N2 and no tonight, earlier_set_aside_at(N3) false, earlier_set_aside() true, reference Some((4.0, Of::Earlier)); after restore_earlier(N3) the same record, earlier_set_aside() false; reloaded earlier 4.0 at N2"
        decision: "spec.md:US1-S10"
      - path: crates/finder/tests/console/setup_set_aside.rs
        status: existing
        disposition: replace
        assertion: "the_next_night_replaces_a_set_aside_earlier_part_whatever_its_size calls set_aside_earlier(live::START) (was: no argument); its 3.6 px part is tonight's own at live::START, so nothing joins and every assertion stays"
        decision: "spec.md:FR-005"
    preserved_behavior:
      - "tonight's own part (a night begun at most 12 hours before) is forgotten by the reset as 075 FR-018 says: crates/finder/tests/console/setup_optics.rs:174-226 passes unchanged"
      - "a refused reset or Redo changes neither file: crates/finder/tests/console/setup_optics.rs:281-305 and the set-aside refusal tests pass unchanged"
      - "the reset with no camera over an earlier-only file writes the mark and drops the region as before: crates/finder/tests/console/setup_optics.rs:310-324 passes unchanged"
      - "Redo, Keep, Start setup again and a restart over an earlier-only record behave as 075 US3 says: setup_set_aside.rs passes unchanged but for approval 1's argument"
      - "note_at's join and the reads (record, reference, altitudes) with no set-aside part answer as before: imaging_focus_carry.rs and imaging_focus_record.rs pass unchanged"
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
      - crates/finder/tests/console/setup_set_aside.rs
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
      - path: crates/finder/tests/console/setup_set_aside.rs
        other_spec: 075-focus-knows-tonights-optics
        other_story: US3
        disposition: merge_order
        reason: "091 depends_on_landed 075, whose US3 last changed setup_set_aside.rs (f954de68)"
    open_questions: []
```
