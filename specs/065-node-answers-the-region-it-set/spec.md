---
state: draft
depends_on_landed: ["030-imaging-camera-link", "045-node-runs-finder-over-indi", "052-node-keeps-saturated-stars", "054-focus-pause-gives-camera-back"]
# Drafted 2026-11-30 against `main` at 21d5354a, at the owner's ask of 2026-11-30 ("triage
# all", the owner's answer to the operator seat's triage of the field night of 2026-11-29,
# whose row 1 is this defect, N11), from a probe of that day on the branch `probe/065` cut
# from 21d5354a (tip 17f57ee7: the review's test and this spec's tests failing at 21d5354a,
# the review's fix and the recommended one built and compared, five mutations each caught,
# every Rust gate passing; plan.md § What was run and what was read). Every `path:line` here
# was read at 21d5354a. 030 is named because this spec changes its FR-024, the INDI
# adapter's answer to a settings change; 054 because its put-back is the settings change
# whose answer was stale on the field; 045 and 052 because each last changed a file this
# spec writes (plan.md § Refinement Record). State: draft. Three owner decisions are open,
# each with its recommendation, which the scenarios are written to; the flip is the
# owner's.
---

# Feature Specification: The Node Answers the Region It Set

**Feature Branch**: `065-node-answers-the-region-it-set`

**Created**: 2026-11-30

**Status**: Draft

**Input**: On the field night of 2026-11-29 both imaging runs the owner started ended at
their own focus check: `camera_failed`, with `the imaging camera has a region of
interest set: clear it before an imaging run`, the imaging settings' `roi` left at the
focus region (x 0, y 1094, 1648 × 1094) and no `restore_error`. It is the same defect
as the 2026-11-26 night's "Go anyway" run, which also ended with the region left set.
The camera itself was very probably given the whole sensor back; the answer the scope
node gave the console for that change named the focus region. Make the scope node's
INDI adapter answer a settings change that sets the binning and the region of interest
together with the region the camera reports for the region asked for, so that the
focus check's put-back is answered with the whole sensor and the run goes on.

## Clarifications

### Session 2026-11-30 (the probe on `main` at 21d5354a)

- Q: What did the field record? → A: Two runs of two, each `slewing`, `first_frame`,
  `focus_check` and `ended`, `camera_failed` with 041's
  words (`crates/finder/src/imaging/run/console.rs:399`); the settings' `roi` the
  focus region after each; the second started after the owner had cleared the region
  (`PUT /api/imaging/settings` with `{"roi":null}`). The console's state, polled through
  the night, shows the focus aid's run `ended`, `check`, `done` and its `restore_error`
  null, which 054 named as what would settle its guessed cause
  (`specs/054-focus-pause-gives-camera-back/spec.md:87-90`): the put-back was not
  refused, it was answered. A refused one keeps the region on the focus state
  (`crates/finder/src/imaging/focus/run.rs:1197`) and the run's words would then be
  `the focus aid could not put the imaging camera's settings back: …`
  (`crates/finder/src/imaging/run/console.rs:395-398`).
- Q: Where does the stale answer come from? → A: The scope node's INDI adapter. Its
  `apply` sends `CCD_BINNING` and then `CCD_FRAME`
  (`crates/scope-node/src/imaging/indi/mod.rs:1325`,
  `crates/scope-node/src/imaging/indi/mod.rs:1335`), each after the answer to the one
  before; an answer is any `set…Vector` of the chosen device with the awaited name
  (`crates/scope-node/src/imaging/indi/mod.rs:747`), recorded first
  (`crates/scope-node/src/imaging/indi/mod.rs:733`); after the last, the adapter
  answers `in_force()` (`crates/scope-node/src/imaging/indi/mod.rs:1458`), which reads
  `CCD_FRAME` as the device last sent it
  (`crates/scope-node/src/imaging/indi/mod.rs:1209`). `indi_asi_ccd` 2.2 on libindi
  1.9.9, the rig's packages, answers a `CCD_BINNING` write with `CCD_BINNING`, then
  `CCD_FRAME` holding the region it had, applied again at the new binning, then
  `CCD_BINNING` again; a `CCD_FRAME` write it answers twice, with the new region. The
  adapter has sent its `CCD_FRAME` at the first `CCD_BINNING`, so it takes the re-sent
  region as that write's answer: the focus check's region (binning 1 and the tile) is
  answered with the whole sensor, and its put-back (binning 1 and the whole sensor) with
  the tile. The console stores what the node answers
  (`crates/finder/src/imaging/mod.rs:734`), and the run's next take of the camera
  refuses the tile (`crates/finder/src/imaging/run/console.rs:390-399`). The driver's
  order is read from the libindi 1.9.9 and indi-asi 2.2 sources by the field review, not
  on this machine; no traffic was captured on the rig (plan.md § What was run and what
  was read).
- Q: Was it reproduced? → A: Yes, run on the factory's rig: the scope node's stand-in
  INDI server playing that order, the review's own test and US1-S1 at 21d5354a answer
  the whole sensor for the focus region and the tile for the put-back, the field's
  values; the stand-in's expectations all held, so the node did send the whole sensor's
  `CCD_FRAME`. Only the answer is wrong.
- Q: Why did no test see it? → A: The console's tests run on the simulated imaging
  camera, whose `apply` answers at once with no INDI between
  (`crates/simulator/src/imaging.rs:770-793`). The node's settings tests answer every
  vector with exactly one message of that property, and none sets the binning and a
  region in one change: gain and binning in one, the region alone in the next
  (`crates/scope-node/tests/indi_settings.rs:98`). INDI's own CCD simulator re-sends no
  region on a binning write (run here on libindi 1.9.9: `CCD_STREAM_FRAME`,
  `CCD_BINNING`, `CCD_BINNING`), so a bench against it would not show it either.
- Q: Does the INDI CCD simulator's order hold on libindi 1.9.9? → A: Run here, in a
  container of Debian's libindi 1.9.9 with `indi_simulator_ccd`, by a small client that
  prints every message after each write: a region write is answered `CCD_STREAM_FRAME`,
  `CCD_FRAME` (`Idle` on the first, then `Ok`), `CCD_FRAME` `Ok`, both the new region;
  a binning write `CCD_STREAM_FRAME`, `CCD_BINNING`, `CCD_BINNING`; gain, offset,
  frame type and cooler writes one answer each; a set temperature write `CCD_COOLER`
  `Busy`, then `CCD_TEMPERATURE` `Busy` holding the current temperature. The ASI
  driver's own order needs the camera; it is § Outside the factory's bench.
- Q: Does the console need a change? → A: No. It stores what the node answers
  (`crates/finder/src/imaging/mod.rs:734`); with the node's answer right, the
  put-back's answer is the whole sensor and 041's refusal (owner decision 24) does not
  fire. The console's simulated camera is not INDI and needs nothing.

## Owner decisions

Three are open. The scenarios and the record are written to each recommendation. One
general rule is behind decision 1 and makes the others small: **in a settings change
that sets the binning and the region of interest together, the region's answer is the
region the camera reports for the region asked for; at most one `CCD_FRAME` that is not
the region asked for, the one the device program re-sends from its binning change, is
passed over, and nothing else about the change's answer moves.** It needs no list of
drivers, no timing and no change to the order of the vectors, and it leaves every
change that does not set both exactly as 030 made it.

1. **The fix's shape** (FR-001, FR-002). Recommended (a): **pass over at most one
   `CCD_FRAME` that is not the region asked for, whatever its state, while the region's
   answer is awaited in a change that sets the binning too; the wait goes on within the
   region's own 5 s.** Evidence (run, plan.md § What was run): at 21d5354a US1-S1,
   US1-S2, US1-S4, US1-S5 and US1-S6 fail and US1-S3 passes; with (a) all six pass, and
   every node INDI test file and both gates' Rust commands pass. Instead: (b) **the review's fix**: pass
   over at most one `CCD_FRAME` equal to the region in force before the change, when the
   change asks for another region. Run: US1-S1, US1-S3 and US1-S4 pass, and two fail. In
   US1-S2, a put-back to binning 2 from the tile at binning 1 is answered with the tile
   as the driver re-applies it at binning 2 (0, 1094, 1648 × 1092, 547 binned rows
   rounded to an even 546, as the ASI driver rounds a binned height: the indi-asi source
   as remembered, not read here), not the region in force before, so (b) takes it as the answer: the field's failure for an observer who
   images at binning 2. In US1-S5, a region left refused re-sends in `Alert`, and (b),
   whose change asks for the region already in force, fails the next change with
   `the camera refused CCD_FRAME: no reason given`. (c) **Skip a `CCD_BINNING` write
   whose binning is already in force**: clears the field's night, binning 1 throughout,
   but not a focus check started from binning 2 (the aid always takes the smallest
   binning, `crates/finder/src/imaging/focus/run.rs:907-910`), and it changes 030 FR-024's
   "for each setting that is present, one vector" (read, not run). (d) **Send `CCD_FRAME`
   before `CCD_BINNING`**: the driver applies the region at the old binning and then
   again at the new one, so a region asked for at binning 1 from binning 2 keeps the
   rows binning 2 rounded off (1092 instead of 1094), and it changes 030's order of the
   vectors (read, not run). (e) **Answer only after the device has been quiet for a
   while**: covers every order, but adds a wait to every settings change and rests on
   timing the gates cannot pin; the device's temperature and cooler messages keep
   coming while it cools (read, not run).
2. **Whether the node's test stand-in plays the driver's order by default** (FR-001,
   SC-002). Recommended (a): **this spec's new test file plays the ASI driver's order
   for every binning write it scripts, and INDI's CCD simulator's order in US1-S3;
   `crates/scope-node/tests/support/mod.rs` and every existing test stay as they are.**
   Evidence (run): a mutation that passes over a region in a change that sets no binning
   is caught by US1-S3's change of the region alone and by the existing
   `indi_settings.rs::the_applies_send_their_vectors_in_order_and_answer_the_camera`,
   whose one answer to the region alone is the single-answer camera's guard; the new
   file catches the other four mutations. Instead: (b) **make the support module's
   scripts answer every binning write in the ASI order**: an edit of the stand-in that
   every INDI test binary shares and of the existing scripts' expected answers, which
   are their oracles (Constitution II; an owner approval), and it would lose the
   single-answer guard above. (c) **Add the ASI helpers to the support module for later
   specs**: an edit of a shared test file for helpers only this spec uses today.
3. **Other properties the driver may answer out of order** (no FR). Recommended (a):
   **none is changed by 065; § Outside the factory's bench prints them on the rig's
   driver, and a later spec takes any that matters.** What the probe found (plan.md
   § What was run and what was read): (i) on libindi 1.9.9's CCD simulator (run), no
   write in a settings change's order is answered by a later property's message, but a
   set temperature write re-sends `CCD_COOLER` before its own answer; the cooler comes
   before the temperature in the order, so nothing is taken from it, and the
   temperature's answer, which holds the current temperature, is not part of the
   change's answer (`set_temp_c` is the adapter's own, 030 FR-024). (ii) The first
   message after a binning or region write is the driver's setter's echo and carries
   the property's state from before the write (run: `Idle` on the simulator's first
   binning write, `Ok` from the second message). After a refused binning, the next
   binning write's first answer would read `Alert` and fail that change once; 065 passes
   over the re-sent region's `Alert` (US1-S5) but not a binning's own (read, not seen on
   the field). (iii) A change that sets the binning and no region is answered before the
   re-sent region arrives, so its answered region can differ from the camera's by the
   driver's rounding at the new binning; on this rig only with a region set (read).
   Instead: (b) fold (ii) or (iii) into 065 now, on reading alone.

## Owner approvals

Flipping this spec to `ready` approves the answer to every owner decision above, and the
following. No existing test, golden, fixture or CI file changes.

1. **A change to the INDI adapter's settings answer** (FR-001, FR-002): the private
   `ApplyFlight` gains the region asked for, and `apply_answer` passes over at most one
   re-sent region. No public signature changes.
2. **A paragraph in `crates/scope-node/README.md`'s `## The imaging camera`** (FR-003).

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every scenario runs in
  `cargo nextest run --workspace --all-targets --all-features --locked`, the `test`
  gate's first command, each test in its own process.
- **The INDI rig** is the scope node's stand-in INDI server,
  `crates/scope-node/tests/support/mod.rs`'s `Scripts`, playing one script that starts
  with `support::colour()`, the colour camera `ZWO CCD ASI071MC Pro` (4944 × 3284,
  binnings 1 to 4, gain 90, offset 20, the cooler off, binning 1 and the region
  (0, 0, 4944, 3284) at the start), reached by an `IndiCamera` of that device name
  with no neutral controls, as `crates/scope-node/tests/indi_settings.rs`'s `camera`
  builds it, under `#[tokio::test(start_paused = true)]`, `describe()` called first. **A change** is one
  `apply` of the `ImagingSettings` named, every other field `None`. **The script plays
  to its end** means `Scripts::finish` returns: every `@ expect` met by the vector the
  adapter sent, in order, and nothing sent after the last.
- **The ASI order** for a `CCD_BINNING` write of b re-sending R is: the script expects
  `newNumberVector CCD_BINNING HOR_BIN=b VER_BIN=b`, then sends in one go
  `setNumberVector CCD_BINNING` `Ok` (b, b), `setNumberVector CCD_FRAME` `Ok` holding
  R, and `setNumberVector CCD_BINNING` `Ok` (b, b). **The region R answered twice**
  is: the script expects `newNumberVector CCD_FRAME` with the region asked for, then
  sends `setNumberVector CCD_FRAME` `Ok` holding R twice.
- **The regions.** **Whole** is (0, 0, 4944, 3284); **the tile** (0, 1094, 1648, 1094),
  the field's focus region; **the tile at binning 2** (0, 1094, 1648, 1092), the tile as
  the ASI driver applies it again at binning 2.
- **Reported (g, b, R)** is `ImagingSettings` with gain g, offset 20, binning b, roi R,
  `cooler_on` false and no set temperature.
- **Oracles.** The scripts' own messages (the region the camera reports), the order
  read from libindi 1.9.9 and indi-asi 2.2 and the order run on libindi 1.9.9's CCD
  simulator, 030's words for a refusal and a missing answer, and these scenarios' words.
  No expected value comes from the code under test.

### User Story 1 - A settings change that sets the binning and the region answers the region asked for (Priority: P1)

As the owner, I need the scope node to answer a settings change that sets the binning
and the region of interest together with the region the camera reports for the region
asked for, so that the focus check's put-back is answered with the whole sensor and an
imaging run goes on past its focus check.

**Why this priority**: Without it no imaging run on the real camera gets past its own
focus check: the run, its steering, its centring and a count refused during a run were
all blocked on the field night.

**Independent Test**: `crates/scope-node/tests/indi_region_answer.rs`, new. The `test`
gate's nextest command runs it; during development,
`cargo nextest run -p scope-node --locked --test indi_region_answer`.

**Acceptance Scenarios**:

1. **Given** the INDI rig whose script holds, after `colour()`, a `CCD_BINNING` write of
   1 in the ASI order re-sending whole, the tile answered twice, a `CCD_BINNING` write of
   1 in the ASI order re-sending the tile, and whole answered twice, **When** a committed
   test makes the change binning 1 and the tile, then the change binning 1 and whole
   (the field's focus region and put-back), and plays the script to its end, **Then** it
   asserts that the first answers reported (90, 1, the tile) and the second reported
   (90, 1, whole).
2. **Given** the INDI rig whose script holds, after `colour()`, four `CCD_BINNING`
   writes in the ASI order, each followed by a region answered twice: of 2 re-sending
   whole, then whole; of 1 re-sending whole, then the tile; of 2 re-sending the tile at
   binning 2, then whole; of 1 re-sending whole, then the tile; and last a
   `newNumberVector CCD_CONTROLS` of `Gain` 120, `Offset` 20, `WB_R` 52 and `WB_B` 95
   answered once `Ok` with those values, **When** a committed
   test makes the changes binning 2 and whole; binning 1 and the tile; binning 2 and
   whole; and binning 1, the tile and gain 120, and plays the script to its end,
   **Then** it asserts that they answer reported (90, 2, whole), reported (90, 1, the
   tile), reported (90, 2, whole) and reported (120, 1, the tile).
3. **Given** the INDI rig whose script holds, after `colour()`, a `CCD_BINNING` write of
   2 answered `setNumberVector CCD_BINNING` `Ok` (2, 2) twice and no region, as INDI's
   CCD simulator answers, then the region (1000, 800, 1930, 1200) answered twice with
   (1000, 800, 1928, 1200), then a second `CCD_FRAME` write of (1000, 800, 1930, 1200)
   answered once with (1000, 800, 1928, 1200), **When** a committed test makes the change
   binning 2 and (1000, 800, 1930, 1200), then the change of that region alone, and
   plays the script to its end, **Then** it asserts that both answer reported (90, 2,
   (1000, 800, 1928, 1200)).
4. **Given** the INDI rig whose script holds, after `colour()`, an expected
   `CCD_BINNING` write of 1 answered at once `CCD_BINNING` `Ok` (1, 1), then, 2000 ms
   later, `CCD_FRAME` `Ok` holding whole and `CCD_BINNING` `Ok` (1, 1), then an expected
   `CCD_FRAME` write of the tile and no answer to it, **When** a committed test makes
   the change binning 1 and the tile, notes the virtual instant before the call and
   plays the script to its end, **Then** it asserts that the change fails with
   `ImagingError::Failed` and exactly `the camera did not answer CCD_FRAME within 5 s`,
   exactly 5 s of virtual time after the call.
5. **Given** the INDI rig whose script holds, after `colour()`, a `CCD_BINNING` write of
   1 in the ASI order re-sending whole, the tile answered once `setNumberVector
   CCD_FRAME` `Alert` holding the tile with the message `Invalid frame.`, then a
   `CCD_BINNING` write of 1 answered `CCD_BINNING` `Ok` (1, 1), `CCD_FRAME` `Alert`
   holding whole with no message, and `CCD_BINNING` `Ok` (1, 1), and the tile answered
   twice, **When** a committed test makes the change binning 1 and the tile twice and
   plays the script to its end, **Then** it asserts that the first fails with
   `ImagingError::Failed` and exactly `the camera refused CCD_FRAME: Invalid frame.` and
   that the second answers reported (90, 1, the tile).
6. **Given** `crates/scope-node/README.md` read by `include_str!`, **When** a committed
   test takes its section from the line `## The imaging camera` to the next line
   starting `## `, its whitespace runs each made one space, **Then** it asserts that the
   section holds each of the three sentences FR-003 gives, word for word.

### Edge Cases

- **A driver that re-sends no region** (INDI's CCD simulator, run): the first `CCD_FRAME`
  after the region's write is its answer when it is the region asked for; when the camera
  rounded the region, both of its answers hold the rounded region and the second is
  taken (US1-S3).
- **The re-sent region is the region asked for** (a change that sets a new binning and
  the region already in force): it is taken at once, and it is also what the camera
  ends with (US1-S2's first change).
- **A camera that answers a region write once, with a region it rounded, in a change that
  sets the binning too**: the one answer is passed over and the change fails after 5 s
  with 030's words; no camera on this rig does (plan.md § Risks).
- **The region asked for is refused**: 030's refusal words, as before (US1-S5); a
  re-sent region in `Alert`, left by an earlier refusal, is passed over (US1-S5).
- **The deadline**: the region's 5 s run from its own write; a passed-over message does
  not extend them (US1-S4).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: 030 FR-024 (`specs/030-imaging-camera-link/spec.md:1402`) says `apply`
  SHALL "wait up to 5 s for the device's answer to each, and answer the settings in force
  as the device then reports them." This spec keeps that and SHALL make the region's
  answer so: in a change that sets both the binning and the region of interest, while
  the answer to its `CCD_FRAME` is awaited,
  the first `CCD_FRAME` of the chosen device whose `X`, `Y`, `WIDTH` and `HEIGHT` are not
  the region asked for SHALL be passed over, whatever its state, and the adapter SHALL go
  on waiting for the next; at most one SHALL be passed over in a change, and a
  `CCD_FRAME` that is the region asked for SHALL be the answer at once (US1-S1, US1-S2,
  US1-S5).
- **FR-002**: Everything else of 030 FR-024 SHALL stand: the vectors and their order,
  binning, the region, gain and offset, the cooler, the set temperature; a change that
  sets the region and no binning SHALL take the first `CCD_FRAME` as its answer,
  whatever its values (US1-S3); the answer SHALL be the settings in force as the device
  reports them when the last vector is answered, the region the camera reports, which a
  camera may have rounded (US1-S3); an answer in `Alert` that is not passed over SHALL
  fail the change with `the camera refused CCD_FRAME: <message>` (US1-S5); and no answer
  within 5 s of the `CCD_FRAME` write SHALL fail it with
  `the camera did not answer CCD_FRAME within 5 s`, a passed-over message not extending
  those 5 s (US1-S4).
- **FR-003**: `crates/scope-node/README.md`'s `## The imaging camera` SHALL gain, after
  its paragraph on `neutral`, a paragraph of exactly these three sentences (US1-S6):
  "A settings change sends one vector for each setting it names (binning, region of
  interest, gain and offset, cooler, set temperature, in that order), waits up to 5 s for
  the camera's answer to each, and answers the settings the camera then reports."
  "When it sets the binning and the region of interest together, the first `CCD_FRAME`
  the camera sends that is not the region asked for is passed over: a ZWO camera's
  device program re-sends the region it had, applied again at the new binning, before
  it reads the new one."
  "A camera that reports no other region within those 5 s fails the change with
  `the camera did not answer CCD_FRAME within 5 s`."
  Nothing else in `crates/scope-node/README.md` SHALL change.

### Key Entities

- **A settings change's answer**: the settings the imaging camera reports once it has
  answered each vector the change sent, the region among them the one the camera
  reports for the region asked for.
- **The re-sent region**: the `CCD_FRAME` a device program sends while it changes the
  binning, holding the region it had, applied again at the new binning, before it reads
  the region asked for.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario has a committed test that asserts it, and the
  `lint` and `test` gates pass.
- **SC-002**: No existing test, golden, fixture, `tests/support/` file, `scripts/ci/`
  file, `.github/` file, `CODEOWNERS` entry or `ergane.yaml` is edited, and every
  existing test passes unchanged (plan.md § Shapes that existing tests pin).
- **SC-003**: The field's focus region and put-back answer the regions asked for in the
  driver's order (US1-S1), at binning 1 and across changes of binning (US1-S2), with no
  answer and with a refusal still failing with 030's words in 030's time (US1-S4,
  US1-S5), and a driver that re-sends nothing still answered with the region it reports
  (US1-S3).

## Assumptions

- **Earlier features are in place.** Every spec in `depends_on_landed` has landed. Every
  citation here was read at 21d5354a.
- **The driver's order** is the field review's reading of libindi 1.9.9 and indi-asi 2.2
  (the rig's packages), and the field's exact stale value falls out of it; the
  stand-in plays it. INDI's CCD simulator's order was run here on libindi 1.9.9. The ASI
  driver's order on the rig is § Outside the factory's bench.
- **Out of scope:**
  - the console: its focus aid and focus check, 054's put-back and retry, the run and
    041's refusal of a region (owner decision 24), all unchanged;
  - the focus aid's search for a region (a later spec) and the live stack;
  - the other answers of decision 3 (ii) and (iii);
  - the simulated imaging camera, which is not INDI.
- **The factory's gates and CI:** the gates are `lint` and `test`, copied in plan.md
  § Verification. CI's other jobs run only in the merge queue, so no scenario's Then
  clause rests on them.

## Work Graph

```yaml
US1:
  depends_on: []
  implements: [FR-001, FR-002, FR-003]
```

One story, about 25.1 % of 65,536 B as the probe's commits measure it (16,417 B), about
33.8 % at the factory's worst overrun seen, 1.35 times (plan.md § Plan traps 2).
