---
state: ready
depends_on_landed: ["030-imaging-camera-link", "045-node-runs-finder-over-indi", "052-node-keeps-saturated-stars", "054-focus-pause-gives-camera-back"]
# Drafted 2026-11-30 against `main` at 21d5354a, at the owner's ask of 2026-11-30 ("triage
# all", the owner's answer to the operator seat's triage of the field night of 2026-11-29,
# whose row 1 is this defect, N11), from a probe of that day on the branch `probe/065` cut
# from 21d5354a. Round 1 of a cynical review was folded the same day (probe tip 41311ff1:
# the review's cases and the corrected scenarios run on seven candidate rules, the
# recommended one built, six mutations each caught, every Rust gate passing; plan.md
# § What was run and what was read). The owner answered the same day ("065 f fold it
# in"): decision 1 (f), decisions 2 and 3 as recommended, owner approval 3 granted, and
# a refusal's words folded in as US2 (probe tip b436e526). Probe round 1 built both
# stories from this text alone the same day (`probe/065-r1`, tip 7bd47a82): 0 blocking
# and 6 clarity defects, folded then with US1-S8 and US1-S9 (tip 27db281e, every Rust
# gate passing; plan.md § What was run). The owner flipped it to `ready` on 2026-11-30
# ("Flip 065"). Every `path:line` here was read at 21d5354a.
# 030 is
# named because this spec changes its FR-024, the INDI adapter's answer to a settings
# change, and two instants its tests pin; 054 because its put-back is the settings change
# whose answer was stale on the field; 045 because it last changed the adapter and two of
# its test files' instants move; 052 because it last changed the node's README (plan.md
# § Refinement Record). State: draft. The owner decisions are answered and the scenarios
# are written to the answers; the flip is the owner's.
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
INDI adapter take as the camera's answer to each vector of a settings change the
camera's last word on it, the last message of that property once the property has gone
quiet, so that the focus check's put-back is answered with the whole sensor and the run
goes on. And, at the owner's ask of 2026-11-30, make a refusal fail with the camera's
own words, which the adapter drops today.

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
  1.9.9, the rig's packages, answers a `CCD_BINNING` write with `CCD_BINNING` (the
  driver's echo), then `CCD_FRAME` holding the region it had, applied again at the new
  binning, then `CCD_BINNING` again (libindi's verdict): one re-sent region for each
  binning write, even when the binning does not change. The adapter has sent its
  `CCD_FRAME` at the first `CCD_BINNING`, so it takes the re-sent region as that write's
  answer: the focus check's region (binning 1 and the tile) is answered with the whole
  sensor, and its put-back (binning 1 and the whole sensor) with the tile. The console
  stores what the node answers (`crates/finder/src/imaging/mod.rs:734`), and the run's
  next take of the camera refuses the tile
  (`crates/finder/src/imaging/run/console.rs:390-399`). The order is read in the
  deployed packages' binaries, in a local image of the rig's exact Debian versions (an
  x86 build), and agrees with the field review's reading of the sources; no traffic was
  captured on the rig (plan.md § What was run and what was read).
- Q: How does the deployed driver answer a region write? → A: Read in the same
  binaries: the driver's setter sends its echo first, `CCD_FRAME` holding the region as
  the driver applied it (the binned width rounded down to a multiple of 8, the binned
  height to an even number) in the property's state from before the write; libindi's
  handler then sends its verdict, `Ok` holding the region as asked, or, when the driver
  refuses the region, one `Alert` holding the region in force, the reason in a `message`
  element of its own sent before it. Run on INDI's CCD simulator on libindi 1.9.9: after
  a refused region, the next region write's echo is `Alert` and its verdict `Ok`; a
  binning write after a refused binning likewise.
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
  `Busy`, then `CCD_TEMPERATURE` `Busy` holding the current temperature.
- Q: How do other INDI clients take the answer to a write? → A: They do not pair a
  write with an answer. libindi's client library (`libindiclient1` 1.9.9, in the same
  local image) offers fire-and-forget `sendNew…` calls and `watchDevice` and
  `watchProperty` callbacks over a live copy of the properties, and a client uses the
  frame's own size, as 030 FR-003 does. No client's source is on this machine. 030's
  adapter does pair them (FR-024), so it needs a rule for which message is the answer:
  decision 1 measures seven.
- Q: Does indiserver 1.9.9 forward a client's `getProperties` for one device to the
  driver? → A: Yes, run on the simulator: indiserver queues it to the driver, and the
  device's definitions come after every message of a write sent just before it, the
  whole set each time (decision 1 (g)).
- Q: Does a refusal carry the camera's words? → A: Not today. INDI carries a `message`
  element's words in its `message` attribute: libindi 1.9.9 writes
  `<message … message='…'/>` (read in the deployed packages' binaries), and the
  simulator's refusals came so (run, review round 1). The adapter reads the element's
  text (`crates/scope-node/src/imaging/indi/mod.rs:183`), empty in INDI, and a refusal's
  words fall back to it when the `Alert` has no `message` attribute of its own
  (`crates/scope-node/src/imaging/indi/mod.rs:758`), as the ASI driver's refused region
  has none: it reads `the camera refused CCD_FRAME: ` (run, the fold of round 1). The
  adapter's other `message` reads take a property's own attribute (each `def…` and
  `set…Vector`, and the exposure's `Alert`,
  `crates/scope-node/src/imaging/indi/mod.rs:1489`) and are right.
- Q: Does the console need a change? → A: No. It stores what the node answers
  (`crates/finder/src/imaging/mod.rs:734`); with the node's answer right, the
  put-back's answer is the whole sensor and 041's refusal (owner decision 24) does not
  fire. The console's simulated camera is not INDI and needs nothing.

### Session 2026-11-30 (the owner's answers)

- Q: Which rule, and what else? → A: The owner: "065 f fold it in". Decision 1 is (f),
  the settle rule; decisions 2 and 3 stand as recommended; owner approval 3 is granted
  with decision 1; and a refusal's words, the camera's own, are folded in (US2, FR-004).
  US1 with the words measures 29,142 B, 39,342 B at 1.35 times, past the 39,321 B
  (60 %) of plan.md § Plan traps 2, so they are a story of their own (§ Work Graph).

### Session 2026-11-30 (the flip)

- Q: Flip 065? → A: The owner: "Flip 065". The spec goes to `ready` as written, with every
  owner approval it lists (1 to 4).

## Owner decisions

All three were answered by the owner on 2026-11-30; the scenarios and the record are
written to the answers. The general rule the owner chose for decision 1: **a vector's
answer is the camera's last word on it, the last message of the awaited property once
that property has been quiet for 500 ms, within the vector's 5 s.** A device program
sends a write's messages back to back, its echo first and libindi's verdict last; the
rule needs no list of drivers, no count of re-sent messages and no change to the order
of the vectors, and it also answers decision 3's other out-of-order answers.

**Measured** on the probe (plan.md § What was run): D1 to D6 are the review's cases in
the deployed order, with the put-back at binning 4 and a change of the binning alone; the
scenarios are US1-S1 to US1-S6 as corrected, US1-S4 as first drafted; "existing" counts
the 61 tests of the node's INDI test files as they stand at 21d5354a.

| Rule | D1 after a refusal | D2 refusal, no re-send | D3 put-back at 3 | D3b at 4 | D4 rounding, binning / alone | D5 region alone after a refusal | D6 binning alone | Scenarios | Existing |
|---|---|---|---|---|---|---|---|---|---|
| (a) draft | refused again | 5 s timeout | (0,0,4944,3282) | (0,0,4928,3280) | as asked / rounded | refused again | the region before | 4 of 6 | 61 |
| (b) review's fix | refused again | 5 s timeout | the tile at 3 | the tile at 4 | rounded / rounded | refused again | the region before | 3 of 6 | 61 |
| (a+) | passes | 5 s timeout | (0,0,4944,3282) | (0,0,4928,3280) | as asked / rounded | passes | the region before | 5 of 6 | 61 |
| (f) settle | passes | refused | whole | whole | as asked / as asked | passes | passes | 5 of 6 | 56; 61 with 8 lines |
| (f') | passes | refused | whole | whole | as asked / as asked | passes | the region before | 5 of 6 | 60 |
| (g) barrier | passes | refused | whole | whole | as asked / as asked | passes | passes | 6 of 6, barrier scripts | 49 |
| (h) as asked | refusal answered as set | refused | whole | whole | as asked / as asked | refused again | the region before | 4 of 6 | 59 |

1. **The fix's shape** (FR-001, FR-002). **Answered by the owner on 2026-11-30: (f),
   settle: each vector is judged by the awaited property's last message once that
   property has been quiet for 500 ms, or when the vector's 5 s run out if it keeps
   sending, and the next vector is sent only then.** Evidence (run): every case passes,
   and so do the scenarios but US1-S4 as first drafted, whose re-sent region 2 s late is
   a pause longer than the quiet by construction (rewritten to pin the quiet); with
   eight lines of four existing test files moved by the quiet (owner approval 3), every
   INDI test file and both gates' Rust commands pass. Its cost: 0.5 s more for each
   vector, so one second more for the focus check's region and one for its put-back,
   half a second for each of the finder camera's gain steps (045); and a device program
   that pauses longer than the quiet between two messages of one write is judged on what
   came before the pause. A binning judged on its echo is harmless; the region judged on
   the re-sent region needs both the binning's and the region's handler to pause that
   long, and gives the field's stale answer again (§ Risks; § Outside the factory (c)
   checks the pauses). The other rules, as measured: (a) **the draft's rule** (pass over
   at most one `CCD_FRAME` that is not the region asked for, in a change that sets the
   binning too): clears the field's binnings 1 and 2 and keeps every existing test;
   fails every case. (b) **The review-of-draft fix** (pass over one equal to the region
   before): fails US1-S2 too, the tile re-applied at binning 2. (a+) **(a) and one
   `Alert` echo of the region asked for passed over** (the review's 12 lines): adds D1,
   D5 and US1-S5 and keeps every existing test; still fails D2, D3, D4, D6 and US1-S3:
   the smallest rule that changes no existing test, a list of two special cases. (f')
   **(f), and a message holding the values asked, not `Alert`, taken at once**: no wait
   on a success and one existing instant moved (030's region test); an exception to the
   rule, it fails D6, and an echo holding the values asked would be taken before a
   verdict that refuses them. (g) **Barrier: a `getProperties` for the device after each
   vector, answered from that property's re-definition**: every case passes with no
   timing (run with scripts that answer the barrier; indiserver 1.9.9 forwards it, run);
   but no existing settings script answers a barrier (12 of the 61 fail as written), and
   each vector brings the device's whole definition set back (86 properties on the
   simulator). (h) **Answer the settings as asked** (lens C: no pairing, the frame's own
   size counts): answers a refused region as set (D1), refuses again in D5, fails
   US1-S4, US1-S5 and 030's two single rounded answers.
2. **Whether the node's test stand-in plays the driver's order by default** (FR-001,
   SC-002). **Accepted by the owner on 2026-11-30, as recommended: (a), this spec's new
   test file plays the deployed orders: the ASI driver's binning order, a region write's
   echo and verdict, a refusal's `message` element and one `Alert` holding the region in
   force, and INDI's simulator's binning order in US1-S3;
   `crates/scope-node/tests/support/mod.rs` and every existing script stay as they
   are.** Evidence (run): the stand-in sends each `@ send` block in one write, as a
   device program sends one write's messages back to back, and US1-S4 spreads them in
   time to pin the quiet; the existing scripts' single answers are still answered, their
   last message, and only eight pinned instants move (owner approval 3). The others: (b)
   **make the support module's scripts answer every write in the deployed order**: an
   edit of the stand-in that every INDI test binary shares and of the existing scripts'
   expected answers, which are their oracles (Constitution II; an owner approval). (c)
   **Add the deployed-order helpers to the support module for later specs**: an edit of
   a shared test file for helpers only this spec uses today.
3. **Other properties the driver may answer out of order** (no FR). **Accepted by the owner
   on 2026-11-30, as recommended: (a), none beyond what the rule covers, and no scenario
   for them.** What the probe found (plan.md § What was run and what was read): (i) on
   libindi 1.9.9's CCD simulator (run), a set temperature write re-sends `CCD_COOLER`
   before its own answer; the cooler comes before the temperature in the order, so
   nothing is taken from it, and the temperature's answer is not part of the change's
   answer (`set_temp_c` is the adapter's own, 030 FR-024). (ii) A setter's echo carries
   the property's state from before the write (read in the binaries, run on the
   simulator): after a refused region or binning, the next write's echo reads `Alert`;
   the rule judges the verdict that follows (run: D1, D5, US1-S4, US1-S5 for the region;
   the binning's own on the simulator). (iii) A change of the binning alone with a
   region set: under the rule it answers the region the driver re-sent at the new
   binning (run: D6); it stays out of scope as a requirement. The other: (b) a scenario
   each for the binning's stale echo and for (iii).

## Owner approvals

The owner granted approval 3 with decision 1 on 2026-11-30 and asked for approval 4's
change the same day; flipping this spec to `ready` approves the rest. No golden,
fixture, `tests/support/` file or CI file changes.

1. **A change to the INDI adapter's settings answer** (FR-001, FR-002): the private
   `ApplyFlight` gains the vector's end and its last message, `apply_answer` becomes
   `apply_heard` and `apply_judge`, and one public constant, `ANSWER_QUIET`, is added. No
   public signature changes.
2. **A paragraph in `crates/scope-node/README.md`'s `## The imaging camera`** (FR-003).
3. **Eight lines of four existing tests, each an instant or a pause the quiet moves**
   (FR-001, SC-002), granted by the owner on 2026-11-30:
   `crates/scope-node/tests/indi_settings.rs:415`, whose script closes the connection
   550 ms after the gain's answer, not with it;
   `crates/scope-node/tests/indi_expose.rs:443`, which waits 500 ms, not 1 s, before its
   exposure, whose script expects it 1000 ms after the region's answer;
   `crates/scope-node/tests/indi_finder.rs:68-69`, `reading(400)` to `reading(900)`;
   `crates/scope-node/tests/indi_finder_node.rs:458`, 400 to 900;
   `crates/scope-node/tests/indi_finder_node.rs:462`, 5300 to 6300;
   `crates/scope-node/tests/indi_finder_node.rs:571`, 400 to 900; and
   `crates/scope-node/tests/indi_finder_node.rs:575`, 4000 to 5000. No tolerance is added
   and no assertion dropped.
4. **A change to how the INDI adapter reads a refusal's words** (FR-004, US2), asked for
   by the owner on 2026-11-30: `Devices::record` reads a `message` element's `message`
   attribute, its text when that attribute is absent or blank; `message_of` takes an
   empty attribute as none;
   one private function, `words`, is added. The neutral controls' refusal on connection
   reads its words through the same `message_of`
   (`crates/scope-node/src/imaging/indi/mod.rs:985`) and gains them too. No public
   signature and no existing test changes.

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
  builds it, under `#[tokio::test(start_paused = true)]`, `describe()` called first.
  Each `@ send` block reaches the adapter in one write. **A change** is one `apply` of
  the `ImagingSettings` named, every other field `None`. **The script plays to its end**
  means `Scripts::finish` returns: every `@ expect` met by the vector the adapter sent,
  in order, and nothing sent after the last.
- **The ASI order** for a `CCD_BINNING` write of b re-sending R is: the script expects
  `newNumberVector CCD_BINNING HOR_BIN=b VER_BIN=b`, then sends in one go
  `setNumberVector CCD_BINNING` `Ok` (b, b), `setNumberVector CCD_FRAME` holding R, `Ok`
  unless a state is named, and `setNumberVector CCD_BINNING` `Ok` (b, b). **The region R
  answered twice** is: the script expects `newNumberVector CCD_FRAME` with the region
  asked for, then sends in one go `setNumberVector CCD_FRAME` `Ok` holding R twice, the
  echo and the verdict of a region the driver keeps.
- **The regions.** **Whole** is (0, 0, 4944, 3284); **the tile** (0, 1094, 1648, 1094),
  the field's focus region. As the ASI driver applies them again at binnings 2, 3 and 4
  (binned width down to a multiple of 8, binned height to even): **the tile at binning
  2** (0, 1094, 1648, 1092), **the tile at binning 3** (0, 1092, 1632, 1092), **whole at
  binning 3** (0, 0, 4944, 3282), **the tile at binning 4** (0, 1092, 1632, 1088) and
  **whole at binning 4** (0, 0, 4928, 3280).
- **Reported (g, b, R)** is `ImagingSettings` with gain g, offset 20, binning b, roi R,
  `cooler_on` false and no set temperature.
- **Oracles.** The scripts' own messages, the orders read in the deployed packages'
  binaries and run on libindi 1.9.9's CCD simulator, 030's words for a refusal, and these
  scenarios' words, instants and quiet. No expected value comes from the code under test.

### User Story 1 - A settings change answers the camera's last word on each vector (Priority: P1)

As the owner, I need the scope node to take as the camera's answer to each vector of a
settings change the camera's last word on it, so that the focus check's put-back is
answered with the whole sensor, at any binning, and an imaging run goes on past its focus
check.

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
   CCD simulator answers, then two writes of the region (1000, 800, 1930, 1200), each
   answered in one go `CCD_FRAME` `Ok` holding (1000, 800, 1920, 1200), the echo with the
   width the ASI driver rounds at binning 2, and `CCD_FRAME` `Ok` holding
   (1000, 800, 1930, 1200), libindi's verdict, **When** a committed test makes the change
   binning 2 and (1000, 800, 1930, 1200), then the change of that region alone, and plays
   the script to its end, **Then** it asserts that both answer reported
   (90, 2, (1000, 800, 1930, 1200)).
4. **Given** the INDI rig whose script holds, after `colour()`, synthetic to pin the
   quiet and the 5 s (a device program sends one write's messages back to back), a
   `CCD_BINNING` write of 1 in the ASI order re-sending whole, the tile's write answered
   `CCD_FRAME` `Alert` holding the tile and, 499 ms later, `CCD_FRAME` `Ok` holding the
   tile, then whole's write answered `CCD_FRAME` `Ok` holding whole at once and every
   400 ms after, 12 more times, **When** a committed test makes the change binning 1 and
   the tile, then the change of whole alone, noting the virtual instant before each call,
   and plays the script to its end, **Then** it asserts that the first answers reported
   (90, 1, the tile) exactly 1,499 ms after its call and the second reported (90, 1,
   whole) exactly 5 s after its call.
5. **Given** the INDI rig whose script holds, after `colour()`, in the order the deployed
   packages send: a `CCD_BINNING` write of 1 in the ASI order re-sending whole; the
   tile's write answered with a `message` element of the device whose `message` attribute
   is `[ERROR] Failed to set ROI (ASI_ERROR_INVALID_SIZE).` and then one `CCD_FRAME`
   `Alert` holding whole; a `CCD_BINNING` write of 1 in the ASI order re-sending whole in
   `Alert`; and the tile's write answered `CCD_FRAME` `Alert` holding the tile, then
   `CCD_FRAME` `Ok` holding the tile, **When** a committed test makes the change binning
   1 and the tile twice and plays the script to its end, **Then** it asserts that the
   first fails with `ImagingError::Failed` whose words begin
   `the camera refused CCD_FRAME:` and that the second answers reported (90, 1, the tile).
6. **Given** `crates/scope-node/README.md` read by `include_str!`, **When** a committed
   test takes its section from the line `## The imaging camera` to the next line
   starting `## `, its whitespace runs each made one space, **Then** it asserts that the
   section holds each of the three sentences FR-003 gives, word for word.
7. **Given** the INDI rig whose script holds, after `colour()`, four `CCD_BINNING` writes
   in the ASI order, each followed by a region write: of 1 re-sending whole, then the
   tile answered twice; of 3 re-sending the tile at binning 3, then whole answered
   `CCD_FRAME` `Ok` holding whole at binning 3 and then `Ok` holding whole; of 1
   re-sending whole at binning 3, then the tile answered twice; of 4 re-sending the tile
   at binning 4, then whole answered `Ok` holding whole at binning 4 and then `Ok`
   holding whole, **When** a committed test makes the changes binning 1 and the tile,
   binning 3 and whole, binning 1 and the tile, and binning 4 and whole, and plays the
   script to its end, **Then** it asserts that they answer reported (90, 1, the tile),
   reported (90, 3, whole), reported (90, 1, the tile) and reported (90, 4, whole).
8. **Given** the INDI rig whose script holds, after `colour()`, a `CCD_BINNING` write of
   1 in the ASI order re-sending whole, then the tile's write answered `CCD_FRAME` `Ok`
   holding the tile at once and every 400 ms after, 12 more times, **When** a committed
   test makes the change binning 1 and the tile, noting the virtual instant before the
   call, and plays the script to its end, **Then** it asserts that it answers reported
   (90, 1, the tile) exactly 5,500 ms after its call.
9. **Given** the INDI rig whose script holds, after `colour()`, the tile's write answered
   `CCD_FRAME` `Ok` holding the tile at once, then `setNumberVector CCD_TEMPERATURE` `Ok`
   holding 12.5 every 400 ms, 12 times, **When** a committed test makes the change of the
   tile alone, noting the virtual instant before the call, waits 5 s and plays the script
   to its end, **Then** it asserts that it answers reported (90, 1, the tile) exactly
   500 ms after its call.

### User Story 2 - A refusal fails with the camera's own words (Priority: P2)

As the owner, I need a settings change the camera refuses to fail with the words the
camera gave, so that the console shows why it refused rather than an empty reason.

**Why this priority**: The ASI driver says why it refuses a region, and the node drops
the words today: a refusal on the rig reads `the camera refused CCD_FRAME: `. An imaging
run goes on without them (US1), so they follow it.

**Independent Test**: `crates/scope-node/tests/indi_region_answer.rs`, US1's file, one
test more. The `test` gate's nextest command runs it; during development,
`cargo nextest run -p scope-node --locked --test indi_region_answer`.

**Acceptance Scenarios**:

1. **Given** the INDI rig whose script holds, after `colour()`, a `CCD_BINNING` write of
   1 in the ASI order re-sending whole; the tile's write answered, in the order the
   deployed packages send, with a `message` element of the device whose `message`
   attribute is `[ERROR] Failed to set ROI (ASI_ERROR_INVALID_SIZE).` and then one
   `CCD_FRAME` `Alert` holding whole with no `message` attribute; and, synthetic, the
   tile's write answered with a `message` element whose `message` attribute is empty
   and then one `CCD_FRAME` `Alert` holding whole whose `message` attribute is empty,
   **When** a committed test makes the change binning 1 and the tile, then the change of
   the tile alone, and plays the script to its end, **Then** it asserts that the first
   fails with exactly `ImagingError::Failed` of
   `the camera refused CCD_FRAME: [ERROR] Failed to set ROI (ASI_ERROR_INVALID_SIZE).`
   and the second with exactly `the camera refused CCD_FRAME: no reason given`.

### Edge Cases

- **A region re-sent from a binning change** (the ASI driver): it reaches the adapter
  while the binning's answer settles, before the driver reads the region's write, so it
  is never the region's answer (US1-S1, US1-S2, US1-S7).
- **An echo in the state from before the write**, `Alert` after a refusal: the verdict
  that follows it is the answer (US1-S4, US1-S5).
- **A driver that rounds the region**: its echo holds the rounded region and libindi's
  verdict the region as asked, so the change answers the region as asked, the camera's
  last report; the frames carry the rounding in their own size (030 FR-003) (US1-S3,
  US1-S7).
- **A refusal on a driver that re-sends no region** (INDI's CCD simulator): its one
  `Alert` is judged after the quiet, with 030's refusal words, not a timeout (run: D2).
- **The awaited property keeps sending**: it is judged on its last message when 5 s
  have run from the vector's own write, not from the change's (US1-S4, US1-S8).
- **Another property keeps sending**, as a cooling camera's temperature does: it does
  not hold the quiet, which is the awaited property's alone (US1-S9).
- **No message within 5 s of the vector**: 030's words, exactly 5 s after the write, as
  before (030's `indi_settings.rs` test, unchanged).
- **A device program that pauses longer than 0.5 s inside one write's messages**: the
  vector is judged on what came before the pause (plan.md § Risks).
- **The connection lost while an answer settles**: the change fails with 030's words for
  a closed connection, as one lost while it waits (owner approval 3).
- **A refusal's reason**: the ASI driver gives it in a `message` element, in the
  element's `message` attribute, before its one `Alert`; the refusal reads those words
  (US2-S1). An element whose `message` attribute is absent or holds no words gives its
  text's words, one with neither gives none, and a refusal with none reads
  `no reason given` (US2-S1). Before US2 lands, US1-S5's refusal reads
  `the camera refused CCD_FRAME: `, and US1-S5 checks those opening words only.
- **A refusal with no words of its own and no `message` element since the write** reads
  the device's latest `message` element, which may be older than the write (030's
  design; plan.md § Risks).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: 030 FR-024 (`specs/030-imaging-camera-link/spec.md:1402`) says `apply`
  SHALL "wait up to 5 s for the device's answer to each", and 030's plan defines that
  answer as "the device's next `set…Vector` of that property"
  (`specs/030-imaging-camera-link/plan.md:897-899`). This spec keeps the 5 s and SHALL
  make the answer to each vector of a settings change the last `set…Vector` of the
  chosen device and the awaited property once that property has sent none for 500 ms
  (`ANSWER_QUIET`), or, while it keeps sending, its last one when 5 s have run from the
  vector's write; the next vector SHALL be sent only then; and a vector whose property
  sends nothing within 5 s of its write SHALL fail the change with
  `the camera did not answer <property> within 5 s` (US1-S1, US1-S2, US1-S4, US1-S5,
  US1-S7, US1-S8, US1-S9).
- **FR-002**: Everything else of 030 FR-024 SHALL stand: the vectors and their order,
  binning, the region, gain and offset, the cooler, the set temperature; the change's
  answer SHALL be the settings in force as the device reports them when its last vector
  is judged, the region that of the camera's last report, which libindi 1.9.9 writes as
  asked when the driver rounded it (US1-S3, US1-S7); and an answer in `Alert` SHALL fail
  the change with `the camera refused <property>: <message>` (US1-S5), `<message>` as
  FR-004 gives it.
- **FR-003**: `crates/scope-node/README.md`'s `## The imaging camera` SHALL gain, after
  its paragraph on `neutral`, a paragraph of exactly these three sentences (US1-S6):
  "A settings change sends the vectors for the settings it names (binning, region of
  interest, gain and offset, cooler, and, while the cooler is on, set temperature, in
  that order), each once the camera has answered the one before, and answers the
  settings the camera then reports."
  "The camera's answer to a vector is that property's last message once it has sent
  none for 0.5 s, or when 5 s have passed since the vector: a device program may first
  echo the vector with the state from before it, or re-send a property it changed on the
  way (a ZWO camera re-sends the region of interest when the binning changes), and it
  sends its verdict last."
  "A camera that sends none within those 5 s fails the change with
  `the camera did not answer <property> within 5 s`, and one whose answer is `Alert`
  with `the camera refused <property>: <message>`."
  Nothing else in `crates/scope-node/README.md` SHALL change.
- **FR-004**: 030 makes a refusal's `<message>` "the answer's `message` attribute, or the
  device's latest `message` element, or `no reason given`"
  (`specs/030-imaging-camera-link/plan.md:917-919`), and its adapter reads that element's
  text (`crates/scope-node/src/imaging/indi/mod.rs:183`), where INDI carries none. A
  refusal SHALL fail with the camera's own words: the `Alert` answer's own `message`
  attribute; without one, the `message` attribute of the chosen device's latest
  `message` element, or, for an element whose `message` attribute is absent or holds no
  words, its text, as 030 reads it; and with neither, `no reason given`
  (`crates/scope-node/src/imaging/indi/mod.rs:758`). An attribute or a text that is
  empty or only whitespace SHALL count as none, so a `message` element with no words
  leaves the device none (US2-S1).

### Key Entities

- **A vector's answer**: the last message of the awaited property once that property has
  been quiet for 500 ms, within the vector's 5 s.
- **The echo**: what a device program's setter sends first for a write: the values as
  the driver applied them, in the property's state from before the write.
- **The verdict**: libindi's handler's last message for a write: `Ok` holding the values
  as asked, or `Alert` holding the values in force.
- **The re-sent region**: the `CCD_FRAME` the ASI driver sends while it changes the
  binning, holding the region it had, applied again at the new binning.
- **A refusal's words**: the camera's own, in a `message` attribute: its `Alert`
  answer's, or its latest `message` element's.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario has a committed test that asserts it, and the
  `lint` and `test` gates pass.
- **SC-002**: No golden, fixture, `tests/support/` file, `scripts/ci/` file, `.github/`
  file, `CODEOWNERS` entry or `ergane.yaml` is edited; of the existing tests only the
  eight lines owner approval 3 names change, each an instant or a pause the quiet moves;
  and every existing test passes (plan.md § Shapes that existing tests pin).
- **SC-003**: The field's focus region and put-back answer the regions asked for in the
  deployed order (US1-S1), across changes of binning (US1-S2) and at binnings 3 and 4
  (US1-S7); a refusal still fails with 030's words and the change after it answers the
  region asked for (US1-S5); the quiet and the 5 s are pinned (US1-S4), the 5 s to each
  vector's write (US1-S8) and the quiet to the awaited property (US1-S9); and a driver
  that re-sends nothing is answered with its last report (US1-S3).
- **SC-004**: A region the ASI driver refuses fails with the driver's own words, and a
  refusal with no words with `no reason given`, never an empty reason (US2-S1).

## Assumptions

- **Earlier features are in place.** Every spec in `depends_on_landed` has landed. Every
  citation here was read at 21d5354a.
- **The driver's order** is read in the deployed packages' binaries, an x86 build of the
  rig's Debian versions; the rig's arm64 build of the same versions is taken to behave
  alike (not run). INDI's CCD simulator's order was run here on libindi 1.9.9. The ASI
  driver's order on the rig is § Outside the factory's bench.
- **The quiet.** A device program sends one write's messages back to back but where it
  calls the camera: the ASI driver between its binning echo and the re-sent region, and
  before a region's echo (read). 500 ms is taken to be longer than those calls; the
  bench reads it on the rig (plan.md § Outside the factory (c)).
- **Out of scope:**
  - the console: its focus aid and focus check, 054's put-back and retry, the run and
    041's refusal of a region (owner decision 24), all unchanged;
  - the focus aid's search for a region (a later spec) and the live stack;
  - decision 3 (iii) as a requirement, and the binning's own stale echo as a scenario;
  - a refusal's words kept to those sent since the vector's write, and a scenario for
    the neutral controls' refusal, which reads its words as US2 makes them (plan.md
    § Risks);
  - the simulated imaging camera, which is not INDI.
- **The factory's gates and CI:** the gates are `lint` and `test`, copied in plan.md
  § Verification. CI's other jobs run only in the merge queue, so no scenario's Then
  clause rests on them.

## Work Graph

```yaml
US1:
  depends_on: []
  implements: [FR-001, FR-002, FR-003]
US2:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-004]
```

Two stories, as probe round 1's commits with its fold measure them (plan.md § Plan
traps 2): US1 about 41.8 % of 65,536 B (27,376 B), about 56.4 % at the factory's worst
overrun seen, 1.35 times; US2 about 6.3 % (4,130 B), about 8.5 % at 1.35 times. The
edge is a merge edge: US2 writes US1's new test file and the adapter US1 changes, and
its first change's refusal is judged by US1's rule (at 21d5354a the re-sent region
answers it, run). The words are a story of their own because US1 with them measured
29,142 B on the first probe, 39,342 B at 1.35 times, past the 39,321 B (60 %) budget,
before US1-S8 and US1-S9 were added.
