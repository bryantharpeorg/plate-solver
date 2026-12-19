---
state: draft
depends_on_landed: ["032-imaging-solve-and-aim-point", "033-focus-reading-and-aid", "054-focus-pause-gives-camera-back", "062-console-keeps-a-setup-checklist", "075-focus-knows-tonights-optics", "077-imaging-plan-runs-the-night"]
---
<!--
Drafted 2026-12-19 by a spec session started from the plate-solver operator seat, at the owner's
ask, from the catch-up grading of 2026-12-18: the grade of 075 US4, its findings 1 and 2 and what
it said a follow-up fix would need. The owner settled that grading's calls on 2026-12-19 ("your
recs, proceed"); this spec is the call B1, "one small fix story for both gaps, drafted and built
before the 077 follow-ups", drafted first because the console the field kit runs carries 075's
code. Drafted against `main` at 807a6c19, where 077 has landed; every `path:line` here was read
there. 077 did not touch the files this spec writes but `crates/finder/tests/console/main.rs`.
Nothing was built or run: there is no probe build (the owner, 2026-12-04). One owner decision is
open (D1), with its recommendation. No story carries a `persona:` line: the owner is choosing the
builder, and the seat adds the line after the owner answers.
-->
# Feature Specification: The Optics Reset Keeps the Focus Record

**Feature Branch**: `091-optics-reset-keeps-the-focus-record`

**Created**: 2026-12-19

**Status**: Draft

**Input**: The catch-up grade of 075 US4 (2026-12-18), findings 1 and 2, and the owner's call B1
on 2026-12-19. *I changed the optics* (075 FR-018) destroys a past night's focus record instead
of setting it aside, and with no imaging camera described it forgets the imaging scale and the
aim readings in memory only, so both come back when the camera is described. This spec makes
075's own requirements hold on both paths, inside 075's code, and adds no behaviour of its own.

## Clarifications

### Session 2026-12-19 (the grading and the code)

- **What the grading found** (075 US4's catch-up grade, findings 1 and 2):
  1. **The reset destroys a past night's focus record.** The focus record keeps a night's
     smallest reading in tonight's part until a later settled reading arrives, so on any second
     night the last session's record usually still sits in tonight's part, with its night begun
     more than 12 hours ago. The view already counts such a past night with the earlier nights'
     (`imaging_focus` gives `kept` and `done` from it), but the reset drops tonight's part
     whatever its night, and the file form drops the whole record when the file has no earlier
     part. One press deletes the last session's record: it is not set aside (075 FR-018 through
     FR-012), stops giving `kept`, and *Start setup again* cannot bring it back (075's edge case
     "the set-aside kept results come back").
  2. **With no imaging camera described, the reset forgets the imaging scale and the aim
     readings in memory only.** The relation writes nothing before a camera is described, and
     the camera's first describe reads `imaging/relation.json` again, so the old scale and the
     earlier night's aim readings come back (075 FR-018's "the relation's kept imaging scale",
     FR-013's "its aim readings are forgotten").
- **The evidence at 807a6c19** (each path that drops, sets aside, brings back, writes or re-reads
  a kept focus record, imaging scale or aim reading):
  - The record's nights. A settled reading noted more than 12 hours after tonight's part's night
    began joins that past night to the earlier nights' part, which it becomes when there
    is none, when it is the smaller, or when the earlier part is set aside whatever its size,
    clearing the mark, with its altitude (`crates/finder/src/imaging/focus.rs:651-660`). Reads
    count a past night with the earlier nights' and show the smaller of the two, whatever the
    mark (`crates/finder/src/imaging/focus.rs:692-716`, the past branch at
    `crates/finder/src/imaging/focus.rs:703-711`; altitudes at
    `crates/finder/src/imaging/focus.rs:745-767`); a set-aside earlier part gives no reference
    (`crates/finder/src/imaging/focus.rs:723-732`, at
    `crates/finder/src/imaging/focus.rs:727`). The file is read at the camera's describe
    (`crates/finder/src/imaging/focus.rs:525-555`, the mark at
    `crates/finder/src/imaging/focus.rs:549`) and written whole while either part is held
    (`crates/finder/src/imaging/focus.rs:841-854`).
  - Setting aside and bringing back. Redo on `imaging_focus` marks the earlier part set aside and
    leaves a past night in tonight's place (`crates/finder/src/imaging/focus.rs:564-570`, called
    from `crates/finder/src/imaging/focus/run.rs:1733-1737` and
    `crates/finder/src/setup.rs:994`); Keep and *Start setup again* clear the mark and do nothing
    before the camera is described (`crates/finder/src/imaging/focus.rs:574-579`, called from
    `crates/finder/src/imaging/focus/run.rs:1753-1760`, `crates/finder/src/setup.rs:996` and
    `crates/finder/src/setup.rs:1129`). The view's mark is the raw one
    (`crates/finder/src/imaging/focus/run.rs:1913`); `imaging_focus` takes `kept` from the
    view's earlier part (`crates/finder/src/setup.rs:524-529`) and is done while that part is
    not set aside (`crates/finder/src/setup.rs:544-555`); Keep on a step that reads not done
    for a reason other than the observer's own redo answers 409
    (`crates/finder/src/setup.rs:965-972`).
  - The reset. `crates/finder/src/setup.rs:1100-1125`: the aim point set aside, then the
    relation's aim readings forgotten, the focus record's `forget_tonight`, the relation's
    scale forgotten, and the two reasoned redos. `forget_tonight` drops tonight's part whatever
    its night (`crates/finder/src/imaging/focus.rs:788-798`, the drop at
    `crates/finder/src/imaging/focus.rs:794`); its file form keeps a record only when the file
    has an earlier part (`crates/finder/src/imaging/focus.rs:803-835`, at
    `crates/finder/src/imaging/focus.rs:818`). Called from
    `crates/finder/src/imaging/focus/run.rs:1742-1749`.
  - The relation. `Relation::forget_readings` and `Relation::forget_scale` change memory and
    save (`crates/finder/src/imaging/relation.rs:611-621`); its save writes nothing before a
    camera is described (`crates/finder/src/imaging/relation.rs:851-854`); its describe reads
    `relation.json` for the camera (`crates/finder/src/imaging/relation.rs:651-662`, at
    `crates/finder/src/imaging/relation.rs:655`). Callers: Redo on `line_up`
    (`crates/finder/src/setup.rs:1001-1013`), the reset, and *Forget aim point*
    (`crates/finder/src/setup.rs:1137-1146`), through
    `crates/finder/src/imaging/mod.rs:469-475` and `crates/finder/src/imaging/mod.rs:479-485`.
    The camera and `ready` are set under one lock, beside both describes
    (`crates/finder/src/imaging/mod.rs:1231-1238`).
- **The rule this spec chooses**, the general one already in the code (`Kept::note_at`'s join):
  a past night counts with the earlier nights' part, so before anything sets that part aside or
  brings it back, a past night in tonight's place joins it as the next settled reading would.
  The reset then sets aside what the view already showed as kept; a later settled reading
  starts tonight's night without lifting the mark; and Keep or *Start setup again* on a later
  night brings back the newer night, which replaced the set-aside part whatever its size
  (075 FR-014), not an older record of other optics. With no imaging camera described, every
  such change to what is kept for the imaging camera is made to its file on disk
  (`focus.json`, `relation.json`), as 075 already does for the reset's focus change.
- **Why the bring-back is in this spec.** Finding 1's fix keeps the old record, set aside. The
  reads show the smaller of a set-aside part and a past night, so without FR-003 *Start setup
  again* on the night after would clear the mark and bring the old record back ahead of the
  newer night: a record of other optics judging again, which 075 was written to stop. FR-003 is
  the half of finding 1's fix that keeps 075 FR-014 true.
- **What this spec restates or tightens, quoted.**
  - 075 FR-018: "`POST /api/setup/reset` SHALL take `{"what":"optics"}`, *I changed the
    optics*: a redo of `imaging_focus` and `line_up` with the reason "The optics changed",
    whether or not each is kept, setting aside as FR-012 and FR-013 say (an aim point of
    tonight's too), and also forgetting tonight's part of the focus record and the relation's
    kept imaging scale. With no imaging camera described yet it SHALL make the same change to
    `focus.json` on disk." Tightened by FR-001 (tonight's part means a night begun at most 12
    hours before; a past night is set aside), FR-002 (the file form) and FR-004 (the scale and
    the aim readings in `relation.json`).
  - 075 FR-012: "`redo` on a kept `imaging_focus` SHALL set aside the focus record's earlier
    nights' part and forget the focus region: a set-aside part judges nothing (no reference),
    stays in `focus.json` with `record.earlier_set_aside` true, shows in the imaging view's
    `focus.record.earlier` with `set_aside` true, and counts as no kept result for the step's
    `done` while still giving its `kept`." Held by FR-001 for the reset; by FR-005 for Redo
    (D1).
  - 075 FR-013: "`redo` on a kept `line_up` SHALL set aside the aim point: ... its aim readings
    are forgotten, and the step gives its `kept` from them." Tightened by FR-004.
  - 075 FR-014: "`keep` (undoing a redo, 062 FR-021) and *Start setup again* (clearing every
    redo, 062 FR-023) SHALL bring a set-aside result back: the earlier part judges again; ...
    a night that joins the earlier nights' part SHALL replace a set-aside part whatever its
    size, clearing the mark." Tightened by FR-003.
  - 075's edge cases: "***Start setup again* after *I changed the optics***: it clears every
    redo, so the set-aside kept results come back (062 FR-023's "clearing no result"); press
    the choice again if the optics are still new. Tonight's forgotten focus part and imaging
    scale stay forgotten." and "**The choice with no imaging camera described**: `focus.json` is
    edited on disk (FR-018); with no imaging part at all only the aim point is set aside."
    Both held by FR-001 to FR-004; the second gains `relation.json` (FR-004).
  - 062 FR-023: "`{"what":"aim_point"}`, *Forget aim point*: it clears the aim point, the
    relation's aim readings ... and the running Track's pending centring mark". Tightened by
    FR-004 for a console whose imaging camera is not yet described.
  - 033 FR-011: "with no record of tonight, or one whose night began more than 12 hours before
    the reading, it starts a night with that reading, the old night's record joining the earlier
    nights' if it is the smaller"; 054 FR-006: "a night's record that joins the earlier nights'
    brings its altitude with it". The join FR-001 names is this one, with 075 FR-014's
    replacement of a set-aside part.
- **What stays as it is**: 075 FR-019 (the kept steps' optics question), FR-022 (another
  scale's record), FR-027 (Keep refused for evidence), the resets list and its words, the MCP
  tools and their descriptions, the README and GLOSSARY.md; 062's checklist and kept-result
  rules (FR-016, FR-021, FR-023's other resets); 054's altitude carry; 066's field read and
  focus star; 068's stack focus gate; Track while the reset runs (075 Clarifications).
- **Out of scope**: the grade's other points (US4-S7's rig without Track on, the
  `unreachable!` in `reset`, the README's long line, 075's set-aside mark left with no earlier
  part); the reads of a past night beside a set-aside part before anything joins it (Edge
  Cases); every 077 follow-up (a later spec).

## Owner decisions

One decision, with the drafting session's recommendation first. The trio is written to the
recommendation; with (b), FR-005, US1-S9 and their record entry drop out.

1. **D1: does Redo on a kept `imaging_focus` join a past night too?** (FR-005; US1-S9.) The
   grade found the gap on the reset; the same gap sits in Redo (075 FR-012), one step later.
   Redo marks the earlier part set aside and leaves a past night in tonight's place
   (`crates/finder/src/imaging/focus.rs:564-570`); tonight's first settled reading then joins
   that past night to the earlier part and clears the mark
   (`crates/finder/src/imaging/focus.rs:651-660`). The record the observer set aside is back in
   use with no Keep, no *Start setup again* and no result of tonight's replacing it; on the
   night after, if it is smaller than tonight's record, it stays the earlier part and judges
   every check before that night's first settled reading. (a) **Redo joins a past night before
   it sets the earlier part aside, as the reset does (FR-005): one rule for every set-aside.**
   (b) The reset only, as the owner's call B1 names it; Redo keeps the gap. **Recommendation: (a).** It is the
   general rule already in the code, one call in Redo's path and one scenario (about 2 KB of
   the story's diff); (b) leaves an old record of other optics in reach of Redo.

## Owner approvals

None. No existing test, golden, recorded fixture, `scripts/ci/`, `.github/`, `deny.toml`,
`ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or `Cargo.lock` changes; no route, MCP tool, MCP
description, README or GLOSSARY.md word changes. Every landed test passes unchanged (plan.md §
Shapes that existing tests pin, read from the test files at 807a6c19).

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every scenario runs in `cargo nextest run --workspace --all-targets
  --all-features --locked`. No scenario needs hardware or a network; the console scenarios run
  in paused time.
- **T** is console Unix time 1,768,528,800 (`live::START`, the start every rig in `crates/finder/tests` uses);
  **EARLIER** is T − 259,200 = 1,768,269,600, three days before, as the 075 test files define it
  (`crates/finder/tests/console/setup_optics.rs:23`).
- **The past-night rig** is built in the test file as 075 US4's kept rig is built
  (`console_at` at `crates/finder/tests/console/setup_optics.rs:34-51`, `earlier_night` at
  `crates/finder/tests/console/setup_optics.rs:112-139`, `kept_rig` at
  `crates/finder/tests/console/setup_optics.rs:142-152`), with one change: the hand-written
  `imaging/focus.json`'s `record` is `{"tonight":{"px":2.0,"at":EARLIER,"since":EARLIER}}`, the
  earlier night's own part still in tonight's place, in place of an earlier part. So: an
  earlier night's console at EARLIER with the imaging kind, synced, whose three imaging solves
  measure the aim point (so `imaging/relation.json` holds a `scale` and `readings`); then
  `focus.json` written by hand with the simulated imaging camera
  (`crates/finder/tests/console/setup_optics.rs:100-108`), a `found` region (col 1, row 1, x 412,
  y 274, 412 × 274) and that record; then tonight's console at T, synced, its imaging camera
  `ready`, where `line_up` reads `done` with `kept.what` `aim_point` and `imaging_focus` reads
  `done` with `kept` `{"what":"focus_record","from":EARLIER}`. **Its folder** is the folder after
  the earlier night, before tonight's console is built.
- **Before the camera is ready**: tonight's console is built and, with `GET /api/imaging`'s
  `state` read once as not `ready`, the request is sent at once, as
  `crates/finder/tests/console/setup_optics.rs:310-318` does; nothing that sleeps or waits comes
  between.
- **Requests.** The optics reset is `POST /api/setup/reset` `{"what":"optics"}`; *Start setup
  again* is the same route with `{"what":"setup"}` and *Forget aim point* with
  `{"what":"aim_point"}`; Redo and Keep are `POST /api/setup/steps/imaging_focus` with
  `{"action":"redo"}` and `{"action":"keep"}`. A step's `state`, `reason` and `kept` are read
  from `GET /api/setup`; `focus` and `relation` from `GET /api/imaging`.
- **A focus aid makes tonight's part**: `POST /api/imaging/focus` `{"find":true}`, read until
  `focus.record.tonight` is an object, `DELETE /api/imaging/focus`, read until
  `focus.aid.state` is `ended`, as `crates/finder/tests/console/setup_optics.rs:178-181` runs
  one.
- **The unit scenarios** (6 to 8) call `finder::imaging::focus::Kept` and
  `finder::imaging::relation::{Relation, load, save}` directly in a `#[test]` over scratch
  folders, with the simulated imaging camera's `CameraId` as
  `crates/finder/tests/console/setup_optics.rs:100-108` writes it, as
  `crates/finder/tests/console/setup_set_aside.rs:485-517` calls `Kept`.
- **Oracles.** The hand-written files and times; files and views read before a request; values
  read back from another read of the same folder; the simulator's star size at its default
  focus error 0 with no measure noise, 2√(2 ln 2) × 1.2 ≈ 2.83 px
  (`crates/simulator/src/imaging.rs:33-35`, `crates/finder/src/imaging/simulated.rs:205-209`),
  more than the hand-written 2.0 px; and the spec's literal words. No expected value is computed
  by the code under test.

### User Story 1 - The optics reset sets a past night's record aside, and its changes hold with no imaging camera (Priority: P1)

As the observer on a second night, when I say the optics changed, the last session's focus
record is set aside, not lost: it stays shown and kept, judges nothing, and comes back on
*Start setup again*; and whether or not the imaging camera is described yet, the reset's
changes stay made when it is.

**Why this priority**: the gap is in the code the field kit runs, and on any second night one
press loses the last session's focus record. **Independent Test**:
`crates/finder/tests/console/setup_optics_kept.rs`, new, under `cargo nextest run`
(`--test console setup_optics_kept::`).

**Acceptance Scenarios**:

1. **Given** the past-night rig, **When** the test posts the optics reset, then reads
   `imaging/focus.json`, `GET /api/imaging` and `GET /api/setup`, **Then** `focus.json` has no
   `region` and its `record` is exactly `{"earlier":{"px":2.0,"at":EARLIER},"earlier_set_aside":true}`,
   EARLIER being 1,768,269,600; `GET /api/imaging`'s `focus.record` has no `tonight` key and its
   `earlier` has `at` EARLIER and `set_aside` true; and `imaging_focus` reads `not_done` with
   `reason` "The optics changed" and `kept` `{"what":"focus_record","from":EARLIER}`.
2. **Given** the past-night rig after the optics reset, **When** a `{"find":true}` focus aid runs
   until `GET /api/imaging`'s `focus.record.tonight` is an object and is stopped, and the test
   then posts *Start setup again*, **Then** after the aid `focus.record.earlier` has `at` EARLIER
   (1,768,269,600) and `set_aside` true, and `imaging/focus.json`'s `record` has `earlier`
   `{"px":2.0,"at":EARLIER}`, `earlier_set_aside` true and a `tonight` object; and after *Start
   setup again* `imaging_focus` reads `done` with `kept` `{"what":"focus_record","from":EARLIER}`,
   `focus.record.earlier` has no `set_aside` key, and `focus.json`'s `record` has `earlier`
   `{"px":2.0,"at":EARLIER}` and no `earlier_set_aside` key.
3. **Given** the past-night rig's folder, **When** tonight's console is built and, before the
   camera is ready, the test posts the optics reset and reads `imaging/focus.json`, then reads
   `GET /api/imaging` until its `state` is `ready`, reads `GET /api/setup`, and posts *Start setup
   again*, **Then** the `focus.json` read before `ready` has no `region` and its `record` is
   exactly `{"earlier":{"px":2.0,"at":EARLIER},"earlier_set_aside":true}`, EARLIER being
   1,768,269,600; after `ready` `focus.record.earlier` has `at` EARLIER and `set_aside` true and
   `imaging_focus` reads `not_done` with `reason` "The optics changed" and `kept`
   `{"what":"focus_record","from":EARLIER}`; and after *Start setup again* `imaging_focus` reads
   `done` with that same `kept` and `focus.record.earlier` has no `set_aside` key.
4. **Given** the past-night rig's folder with `imaging/relation.json` read (it holds a `scale` and
   `readings`), **When** tonight's console is built and, before the camera is ready, the test
   posts the optics reset, then reads `GET /api/imaging` until its `state` is `ready`, **Then**
   `imaging/relation.json` has no `scale`, `readings` or `set_aside` key and its `format` and
   `camera` equal those read before, and `GET /api/imaging`'s `relation` has no `scale` key; and
   with *Forget aim point* posted in place of the optics reset, `imaging/relation.json` after
   `ready` has no `readings` or `set_aside` key, its `scale` equals the one read before and so
   does `GET /api/imaging`'s `relation.scale`, and `GET /api/session` has no `aim`.
5. **Given** the past-night rig after the optics reset and a `{"find":true}` focus aid that ran
   until `focus.record.tonight` was an object and was stopped, with `imaging/focus.json`'s
   `record.tonight` then read (its `px` more than 2.0), **When** that console is dropped, a
   console over the same folder is built at T + 86,400 (the next night, T being
   1,768,528,800) and read until its imaging camera is `ready`, and the test posts *Start setup
   again*, **Then** `focus.json`'s `record` has an `earlier` part whose `px` and `at` equal the
   read `tonight` part's `px` and `at`, no `tonight` key and no `earlier_set_aside` key; and
   `GET /api/imaging`'s `focus.record.earlier` has `at` equal to that part's `at` and no
   `set_aside` key.
6. **Given** four `focus::Kept` values, each over its own scratch folder and described for the
   simulated imaging camera: A noted 2.4 px at EARLIER and 3.6 px at EARLIER + 86,400; B noted
   3.6 px at EARLIER and 2.4 px at EARLIER + 86,400 with `note_at` at altitude 50°; C noted as
   A, then `set_aside_earlier()` called; D noted 3.0 px at T − 43,200 (EARLIER being
   1,768,269,600 and T 1,768,528,800), **When** the test calls `forget_tonight(T)` on each,
   **Then** `record(T, None)` has no tonight part for any of the four, an earlier part of 2.4 px
   for A, 2.4 px for B and 3.6 px for C, and no earlier part for D; B's `altitudes(T, None)`
   has `earlier` `Some(50.0)`; for A, B and C `earlier_set_aside()` is true and
   `reference(T, None)` is `None`; and a `Kept` described anew over A's, B's and C's folders
   answers the same `record(T, None)` and `earlier_set_aside()` true.
7. **Given** a scratch folder whose `focus.json` is written by hand with the simulated imaging
   camera, a `found` region and the record `{"tonight":{"px":2.0,"at":EARLIER,"since":EARLIER}}`
   (EARLIER being 1,768,269,600), and a `focus::Kept` over it that is never described, **When**
   the test calls `forget_tonight(T)` (T being 1,768,528,800) and reads the file, then calls
   `restore_earlier(T)` and reads the file again, **Then** after the first call the file's
   `format` is `imaging-focus/1`, its `camera` is the one written, it has no `region` and its
   `record` is exactly `{"earlier":{"px":2.0,"at":EARLIER},"earlier_set_aside":true}`; after the
   second its `record` is exactly `{"earlier":{"px":2.0,"at":EARLIER}}`; and a `Kept` then
   described for that camera answers `reference(T, None)` with `Some((2.0, Of::Earlier))`.
8. **Given** a scratch folder whose `relation.json` is written with `relation::save` for the
   simulated imaging camera, the scale `{"arcsec_per_px":1.10,"frame_id":7,"at":EARLIER}`, two
   held aim readings and one set aside, each a literal `AimReading`, and a `relation::Relation`
   over it that is never described, **When** the test calls `forget_readings()` and loads the
   file with `relation::load` for that camera, then calls `forget_scale()` and loads it again,
   and calls `forget_readings()` on a never-described `Relation` over an empty scratch folder,
   **Then** the first load answers no held and no set-aside readings and the scale as written;
   the second answers no scale and no readings; and the empty folder still holds no
   `relation.json`.
9. **Given** the past-night rig, **When** the test posts `{"action":"redo"}` on `imaging_focus`
   and reads `imaging/focus.json`, has a `{"find":true}` focus aid run until
   `focus.record.tonight` is an object and stopped, then posts `{"action":"keep"}` on
   `imaging_focus`, **Then** after the redo `focus.json` has no `region` and its `record` is
   exactly `{"earlier":{"px":2.0,"at":EARLIER},"earlier_set_aside":true}`, EARLIER being
   1,768,269,600; after the aid `focus.record.earlier` has `at` EARLIER and `set_aside` true and
   `focus.json`'s `record.earlier_set_aside` is true; and after the keep `imaging_focus` reads
   `done` with `kept` `{"what":"focus_record","from":EARLIER}` and `focus.record.earlier` has no
   `set_aside` key.

---

### Edge Cases

- **Tonight's own part** (its night begun at most 12 hours before the reset): forgotten, as 075
  FR-018 says; 075 US4-S1 pins it and passes unchanged. The boundary is the reads' own: a night
  begun exactly 12 hours before is tonight's (US1-S6, D).
- **Both parts held**: the past night joins as a settled reading would, the smaller kept
  (US1-S6, A and B).
- **An earlier part already set aside when a past night joins**: the past night replaces it
  whatever its size (075 FR-014), and the reset sets that aside (US1-S6, C).
- **The night after, before anything joins the past night**: the record reads as 075 left it.
  Beside a set-aside part a past night shows the smaller of the two, marked set aside, and
  `imaging_focus` reads not done; *Start setup again* (FR-003) or that night's first settled
  reading joins the past night. This spec does not change that read (plan.md § Risks).
- **Keep on the night after**: refused with `only tonight's result closes imaging_focus now`
  while no redo of the observer's own is open (075 FR-027), as today.
- **No imaging part at all**: only the aim point is set aside, as today.
- **A file that is missing, unreadable or of another format**: left as it is; no file is made.
  A file of another camera is edited as 075's focus file form already edits one; the camera
  later described reads only a file of its own (032 FR-017, 033 FR-008).
- **075's set-aside mark with no earlier part** (a reset that forgets only tonight's own part):
  as 075 left it.
- **Track on**: the reset, Redo and Keep are allowed as 075 says; nothing here moves the mount.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: *I changed the optics* (075 FR-018) SHALL forget tonight's part of the focus record
  only while its night began at most 12 hours before the reset. A tonight part whose night began
  more than 12 hours before is a past night: it SHALL first join the earlier nights' part as the
  next settled reading would join it (`Kept::note_at`'s rule: it becomes the earlier part when
  there is none, when it is the smaller, or when the earlier part is set aside whatever its size,
  bringing its altitude; 033 FR-011, 054 FR-006, 075 FR-014), and the earlier part SHALL then be
  set aside as 075 FR-012 says: it stays in `focus.json` with `record.earlier_set_aside` true,
  shows in `focus.record.earlier` with `set_aside` true, judges nothing, gives `imaging_focus`
  its `kept`, and stays set aside when tonight's settled readings are noted, until Keep, *Start
  setup again* or a later night that joins it. **Refs**: tightens 075 FR-018 and FR-012.
- **FR-002**: With no imaging camera described, the reset SHALL make FR-001's change to
  `focus.json` on disk, as 075 FR-018 makes its change there: the same join and mark, tonight's
  part of a night begun at most 12 hours before and the focus region dropped, and a record left
  with no part dropped. A file that is missing, unreadable or of another format SHALL be left as
  it is. **Refs**: tightens 075 FR-018 and its edge case on the choice with no imaging camera
  described.
- **FR-003**: Keep on `imaging_focus` and *Start setup again* (075 FR-014) SHALL, while the earlier
  part is set aside, first join a past night's tonight part to it as FR-001 says, which replaces
  the set-aside part whatever its size and clears the mark, and then bring the set-aside part
  back. With no imaging camera described, *Start setup again* SHALL make that change to
  `focus.json` on disk, as FR-002 says. **Refs**: tightens 075 FR-014 and its edge case "the
  set-aside kept results come back".
- **FR-004**: With no imaging camera described, forgetting the relation's aim readings (075
  FR-013's Redo on `line_up`, 075 FR-018's reset, 062 FR-023's *Forget aim point*) and its kept
  imaging scale (075 FR-018) SHALL make the same change to `imaging/relation.json` on disk: the
  held and set-aside aim readings, or the scale, dropped, and the file's `format`, `camera` and
  other parts kept. A file that is missing, unreadable or of another format SHALL be left as it
  is, and no file is made. With a camera described, both forgets stay as they are. **Refs**:
  tightens 075 FR-013, FR-018 and 062 FR-023.
- **FR-005**: Redo on a kept `imaging_focus` (075 FR-012) SHALL first join a past night's tonight
  part to the earlier nights' part as FR-001 says, then set the earlier part aside, so that it
  stays set aside when tonight's settled readings are noted. **Refs**: tightens 075 FR-012; D1
  (a).

### Key Entities

- **A past night**: tonight's part of the focus record whose night began more than 12 hours ago.
  It counts with the earlier nights' part, and joins it as the next settled reading would join
  it (FR-001).
- **A set-aside earlier part** (075): kept in `focus.json` with `earlier_set_aside`, shown and
  giving `kept`, judging nothing, until Keep, *Start setup again* or a later night replaces it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the next field night after one with a focus record, *I changed the optics* leaves
  that record shown as kept and set aside, a focus check reads `no_record` until tonight's
  record exists, and *Start setup again* brings the record back.
- **SC-002**: A reset or *Forget aim point* pressed before the imaging camera is described stays
  made after it is: no old imaging scale and no old aim readings in the imaging view.

## Assumptions

- The simulator's imaging stars at focus error 0, read by `SimulatedSolver::new` with no measure
  noise, measure 2√(2 ln 2) × 1.2 ≈ 2.83 px, more than the hand-written 2.0 px (US1-S5).
- A request sent right after tonight's console is built, with its imaging view read once as not
  `ready`, reaches the reset's and *Forget aim point*'s file changes before the camera is
  described: neither route awaits anything before them, and the camera and `ready` are set
  under one lock (`crates/finder/src/imaging/mod.rs:1231-1238`); 075 US4-S4's test relies on
  the same.
- A console built at T + 86,400 describes its imaging camera as one built at T does; the
  simulated imaging camera needs no sky.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005]
```

One story: width 1, longest chain 1, fan-out 0. The graph opts in to Ergane 272 (D-086): the
story declares `consumes`, and it has no edge to carry anything. It writes
`crates/finder/src/imaging/focus.rs`, `crates/finder/src/imaging/focus/run.rs`,
`crates/finder/src/imaging/relation.rs`, its new test file and one line of
`crates/finder/tests/console/main.rs`; no page file and nothing under `crates/finder/web/dist`
(#525). It is under the 64 KiB line (plan.md § Plan traps 1). No `persona:` line: the owner is
choosing the builder, and the seat adds the line after the owner answers (plan.md § Builders).
