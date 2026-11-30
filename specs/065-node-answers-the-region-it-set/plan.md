# Implementation Plan: The Node Answers the Region It Set

**Branch**: `065-node-answers-the-region-it-set` | **Date**: 2026-11-30 |
**Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/065-node-answers-the-region-it-set/spec.md`

## Summary

The scope node's INDI adapter answers a settings change once the camera has answered
each vector it sent, with the settings the camera then reports (030 FR-024). The ASI
camera's device program answers a `CCD_BINNING` write with `CCD_BINNING`, a `CCD_FRAME`
holding the region it had (applied again at the new binning) and `CCD_BINNING` again;
the adapter, which sends its `CCD_FRAME` at the first `CCD_BINNING`, takes that re-sent
region as its region's answer. So the focus check's put-back of the whole sensor was
answered with the focus region, the console kept it and the imaging run refused it.

One story: in a change that sets the binning and the region together, the adapter passes
over at most one `CCD_FRAME` that is not the region asked for, whatever its state, and
waits on for the next within the region's own 5 s; nothing else about the answer moves.
A new node test file plays the ASI driver's order (and INDI's CCD simulator's), and
`crates/scope-node/README.md` says what a settings change answers. One general rule
removes the bookkeeping: **the region's answer is the region the camera reports for the
region asked for; at most one re-sent region is passed over** (spec.md § Owner
decisions). The story's diff is about 25.1 % of 65,536 B on the probe's commits
(§ Plan traps 2).

## Technical Context

**Language/Version**: Rust, MSRV 1.96, stable in CI.

**Primary Dependencies**: none new. `Cargo.toml` and `Cargo.lock` do not change.

**Storage**: none.

**Testing**: `crates/scope-node/tests/indi_region_answer.rs` (new): `mod support;`, the
INDI rig of spec.md § User Scenarios, US1-S1 to US1-S5 under
`#[tokio::test(start_paused = true)]` and US1-S6 under `#[test]`.

**Target Platform**: the scope node on the rig, a client of `indiserver` and
`indi_asi_ccd` 2.2 on libindi 1.9.9; in the gates, the stand-in server of
`crates/scope-node/tests/support/mod.rs`.

**Constraints**:
- The console (`crates/finder`), the simulator, the proto, the scope link and the
  support module are not touched (FR-002, SC-002).
- `RUSTFLAGS="-D warnings"`, `--all-features` clippy, and rustdoc with warnings denied.
- No test uses a camera, an INDI server, Docker or the network.

**Scale/Scope**: one story; one changed Rust file (`crates/scope-node/src/imaging/indi/mod.rs`,
about 20 lines), one new test file, one README paragraph.

## Constitution Check

*GATE: checked at the start of the story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | No solver, detection or numerics code is touched. The behaviour is grounded in the cited sources: libindi 1.9.9's and indi-asi 2.2's order of answers, as the field review read it (`CCDChip::setBin` and `setFrame`, the `CCD_BINNING` handler, `ASIBase::UpdateCCDBin`), and INDI's CCD simulator's order, run here on libindi 1.9.9 (§ What was run and what was read). |
| II. Never weaken a gate | No existing test, golden, fixture, `tests/support/` file, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited (SC-002). The single-answer camera of 030's tests stays the guard that a change setting the region alone takes its first answer (§ Shapes that existing tests pin; run: the mutation that passes over a region there fails `indi_settings.rs`). No tolerance exists to broaden: every assertion is an exact equality. |
| III. Tests first, independent expectations | The oracles are the scripts' own messages (the region the camera reports), the driver's order read from its sources and the simulator's run here, 030's words for a refusal and a missing answer, and the scenarios' words. No test reads the adapter's private state or calls it for an expected value. Time comes from a paused tokio clock; US1-S4 pins the deadline with a re-sent region 2 s late. Each test fails at 21d5354a but US1-S3, the guard (run). |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml` or `Cargo.lock` change, no `unsafe`, nothing under `proto/`, `crates/math-core`, `crates/pattern-database` or `crates/database-generation`, no `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no download): the repository's survey, § 2 INDI (`docs/research/2026-11-15-imaging-camera.md:53`), which names one client library, the `indi` crate 5.1.1 (MIT OR Apache-2.0, `docs/research/2026-11-15-imaging-camera.md:106`); the local cargo registries (no INDI crate in them); and `reference-solutions/` (cedar-detect and cedar-solve: no INDI). How other INDI clients (INDI's own C++ client library, Ekos, PHD2, INDIGO's) take the answer to a write is not read here: none of their sources is on this machine. The adapter's per-vector answer is 030's design (FR-024: our own INDI client behind the camera port, ADR 0002), and the change is a rule of about 20 lines inside it. Adopting the `indi` crate would replace 030's adapter, a dependency change under IV, for that rule, and it is not in the local registries to read; so nothing is adopted. INDI's server and device programs stay separate programs behind the port, and the README names them and their licence as before. INDI's CCD simulator was run as a separate program, in a local container, only to see its order (§ What was run). |

## Project Structure

```text
crates/scope-node/
├── README.md                                   # US1: one paragraph in ## The imaging camera
├── src/imaging/indi/mod.rs                     # US1: ApplyFlight.asked, apply, apply_answer
└── tests/
    └── indi_region_answer.rs                   # US1, new
```

## Interfaces

### `crates/scope-node/src/imaging/indi/mod.rs` (US1)

`ApplyFlight` (`crates/scope-node/src/imaging/indi/mod.rs:431`), private, gains one
field, carried from the binning's flight to the region's:

```rust
struct ApplyFlight {
    reply: oneshot::Sender<Result<ImagingSettings, ImagingError>>,
    wait: String,
    rest: VecDeque<(String, String)>,
    /// The region asked for when the apply writes the binning too, until the
    /// first `CCD_FRAME` that answers it: a device program may re-send the
    /// region it applied again at the new binning before it reads the new
    /// one (spec 065).
    asked: Option<Roi>,
}
```

- `apply` (`crates/scope-node/src/imaging/indi/mod.rs:1286`) builds its first flight
  (`crates/scope-node/src/imaging/indi/mod.rs:1414`) with
  `asked: edit.binning.and(edit.roi)`: the region only when the binning is set too.
- `apply_answer` (`crates/scope-node/src/imaging/indi/mod.rs:1427`), after it takes the
  flight and reads the property's name and **before** its `Alert` check
  (`crates/scope-node/src/imaging/indi/mod.rs:1432`):

  ```rust
  if property == "CCD_FRAME" {
      if let Some(asked) = flight.asked.take() {
          if self.in_force().roi != Some(asked) {
              self.applying = Some(flight);
              return;
          }
      }
  }
  ```

  The element was recorded before the call (`crates/scope-node/src/imaging/indi/mod.rs:733`),
  so `in_force().roi` is the region this message holds. `take()` makes it at most one;
  `self.deadline` is not touched, so the region's 5 s run from its own write
  (`crates/scope-node/src/imaging/indi/mod.rs:1454`). The next flight
  (`crates/scope-node/src/imaging/indi/mod.rs:1449`) carries `asked: flight.asked`.
- The doc comment of `apply_answer` says the rule: "In an apply that writes the binning
  and the region, the first `CCD_FRAME` that is not the region asked for is passed
  over, whatever its state, and the wait goes on within the same deadline: at most one,
  the region the device program re-sent from its binning change (spec 065)."

Nothing else in the file changes: `is_answer`, `in_force`, `deadline_fired` and their
words are as they are.

### The README (`crates/scope-node/README.md`, US1)

After the paragraph that ends "…fails it with its own message; the console shows the
camera's error either way." in `## The imaging camera`, a blank line and then:

```markdown
A settings change sends one vector for each setting it names (binning, region of
interest, gain and offset, cooler, set temperature, in that order), waits up to 5 s for
the camera's answer to each, and answers the settings the camera then reports. When it
sets the binning and the region of interest together, the first `CCD_FRAME` the camera
sends that is not the region asked for is passed over: a ZWO camera's device program
re-sends the region it had, applied again at the new binning, before it reads the new
one. A camera that reports no other region within those 5 s fails the change with
`the camera did not answer CCD_FRAME within 5 s`.
```

### The test file (`crates/scope-node/tests/indi_region_answer.rs`, US1)

`mod support;` and `support::{colour, set_number, Scripts, COLOUR_DEVICE}`; its own
`Clock` (1000.0 plus the paused time elapsed) and `camera(&Scripts) -> IndiCamera`, as
`indi_settings.rs` builds them; the constants `WHOLE`, `TILE` and `TILE_AT_2`; and the
helpers `frame(state, message, roi)` (`setNumberVector CCD_FRAME`), `binning(b)`,
`asi_binning(b, re_sent)` (the ASI order), `region(asked, answers)` (the expected write
and its answers), `reported(gain, b, roi)` and `edit(b, roi)`. One test a scenario:

| Scenario | Test |
|---|---|
| US1-S1 | `the_focus_region_and_the_put_back_answer_the_regions_asked_for` |
| US1-S2 | `a_change_of_binning_answers_the_region_asked_for` |
| US1-S3 | `a_camera_that_re_sends_no_region_answers_the_region_it_reports` |
| US1-S4 | `a_region_never_answered_fails_5s_after_the_call` |
| US1-S5 | `a_refused_region_fails_and_the_next_passes_over_the_alert_re_sent` |
| US1-S6 | `the_readme_says_the_re_sent_region_is_passed_over` |

US1-S4's script sends `@ send after 2000` for the re-sent region and the second
`CCD_BINNING`, so a deadline restarted at the passed-over message would fail at 7 s.

## What was run and what was read

Logs are in the operator's probe folder, not in the repository.

**Run** (2026-11-30), on `probe/065`, cut from 21d5354a, with the factory's toolchain
(rustc 1.100.0) and `--locked`:

- **The commits.** 784e8659 (the stories' tests, red), 4dfc3076 (the review's own test,
  verbatim; probe only), 77772e19 (option (b), the review's fix, verbatim), d0222027
  (US1-S2 puts back binning 2 with no vector after the region), 7b7e814d (reverts
  (b)), 41259683 (option (a), the recommended fix), f88e1d77 (US1-S4's late re-send,
  US1-S5's re-sent `Alert`), 5cb973af (the README paragraph and US1-S6; drops the
  review's test) and 17f57ee7 (US1-S3's change of the region alone), the tip.
- **Reproduced.** At 21d5354a the review's test prints the focus region's answer as
  (0, 0, 4944, 3284) and the put-back's as (0, 1094, 1648, 1094), the field's value, and
  fails; US1-S1, US1-S2, US1-S4 and US1-S5 fail, US1-S3 passes (the guard).
- **The fixes compared**, on the tip's six tests with `indi_settings.rs`: 21d5354a's
  adapter and README: US1-S1, US1-S2, US1-S4, US1-S5 and US1-S6 fail; option (b): US1-S2
  (answers the tile at binning 2) and US1-S5 (`the camera refused CCD_FRAME: no reason
  given`) fail; option (a): all pass, and `indi_settings.rs`'s 8 tests with them.
- **Mutations of (a)**, each caught: passing over every region that is not the one
  asked for (US1-S3 fails: both rounded answers passed over, the change times out);
  passing over without a binning (US1-S3's region alone and the existing
  `indi_settings.rs::the_applies_send_their_vectors_in_order_and_answer_the_camera`
  fail); restarting the deadline at the passed-over message (US1-S4 fails at 7 s); the
  `Alert` check before the pass-over (US1-S5 fails); the region asked for not carried to
  the region's flight (US1-S1, US1-S2, US1-S4 and US1-S5 fail).
- **The gates**, their Rust commands, on 5cb973af and on the tip 17f57ee7: `cargo fmt
  --check`, clippy with `-D warnings`, both `cargo doc` runs, nextest of the whole
  workspace (1,681 of 1,681 on each) and the doc tests, all passing. The web half
  (`npm ci` to `CI=1 npm run e2e`) was not run: the page is not touched.
- **INDI's CCD simulator on libindi 1.9.9**, in a local container of Debian's
  `indi-bin` 1.9.9 with `indiserver` and `indi_simulator_ccd`, no network, driven by a
  stdlib-only client that prints every message after each write (outside the
  repository): a region write answered `CCD_STREAM_FRAME`, `CCD_FRAME` (`Idle` the first
  time, `Ok` after), `CCD_FRAME` `Ok`, both the new region, unrounded for an odd width
  and height; a binning write `CCD_STREAM_FRAME`, `CCD_BINNING` (`Idle` the first time),
  `CCD_BINNING` `Ok`, no region; the adapter's order (`CCD_FRAME` sent at the first
  `CCD_BINNING`) answered `CCD_BINNING`, `CCD_STREAM_FRAME`, the new region twice; gain,
  offset, cooler and frame type one answer each; a set temperature of −10 answered
  `CCD_COOLER` `Busy`, then `CCD_TEMPERATURE` `Busy` holding the current temperature.

**Read, not run:**

- The ASI driver's order (`CCD_BINNING`, the re-sent region, `CCD_BINNING`) and its
  double answer to a region write: the field review's reading of libindi 1.9.9
  (`indiccdchip.cpp`, `indiccd.cpp`) and indi-asi 2.2 (`asi_base.cpp`); no INDI source
  is on this machine and no traffic was captured on the rig.
- That the ASI driver rounds a binned height to an even number of rows, which gives
  US1-S2's tile at binning 2: from the indi-asi source as remembered, not read here. The
  recommended rule does not rest on it: it passes over a re-sent region whatever it holds
  (US1-S2 and US1-S1 both pass), while option (b) passes over only one equal to the
  region before.
- That a refused region write's answer holds the region asked for, and that the setter's
  echo carries the state from before a write (decision 3 (ii)): libindi's order as read;
  the first binning's `Idle` was run on the simulator.
- The console's path from the node's answer to the stored settings and the run's refusal
  (`crates/finder/src/imaging/mod.rs:734`, `crates/finder/src/imaging/run/console.rs:390-399`),
  and that a preview frame changes no setting (§ Outside the factory (a)).
- That no other caller of `apply` sets the binning: the finder camera over INDI (045)
  sets gain alone (`crates/scope-node/src/indi_finder.rs:139`).

## Read from the diff, not from a test

- The doc comments of `ApplyFlight.asked` and `apply_answer`.
- That the README paragraph sits after the `neutral` paragraph (US1-S6 reads the section,
  not the place in it).

## Shapes that existing tests pin

- **030's settings tests** (`crates/scope-node/tests/indi_settings.rs`): US5-S1's region
  alone answered once with a rounded width (`crates/scope-node/tests/indi_settings.rs:98`)
  is taken at once, since the change sets no binning; gain and binning in one change
  take the binning's first answer; the `Alert` and the missing answer keep their words
  and 5 s; the neutral controls are untouched (run: its 8 tests pass with (a)).
- **030's exposures** (`crates/scope-node/tests/indi_expose.rs`): the region alone at
  `crates/scope-node/tests/indi_expose.rs:402` and the frame's noted region (run: the
  file passes).
- **The other INDI files**: `indi.rs`, `indi_finder.rs`, `indi_finder_node.rs`,
  `imaging_port.rs`, `imaging_service.rs` (run: pass).
- **The README.** No test reads `## The imaging camera` today; `saturated_readme.rs`
  reads `## Bright stars: saturated stars` only (run: passes).

## Decisions and the alternatives rejected

The three owner decisions are in spec.md § Owner decisions, each with its
recommendation. Below them:

| Decision | Chosen | Rejected |
|---|---|---|
| Where the rule lives | the adapter's `apply_answer`, at the one place an answer is taken | the console re-reading the settings before a run (a console change for a node defect; every other reader keeps the stale copy) |
| What is passed over | a `CCD_FRAME` that is not the region asked for | one equal to the region before (option (b): misses the region re-applied at a new binning); every `CCD_FRAME` until the one asked for (a camera's rounded answer never comes: US1-S3) |
| Its state | whatever its state, checked before `Alert` | `Alert` first (a re-sent region left in `Alert` by an earlier refusal fails the next change: US1-S5) |
| The deadline | the region's own 5 s, unchanged | restarted at the passed-over message (a driver that keeps re-sending would hold the change open) |
| The tests | a new file of its own with the driver's order | lines in `indi_settings.rs` or helpers in `tests/support/mod.rs` (edits of existing tests; decision 2) |
| A saved capture of the driver | none: the ASI driver needs the camera | a capture of INDI's simulator as a fixture (it re-sends no region, so it proves nothing about this defect; an operator-staged file) |

## User Story 1 - The region's answer

The adapter's rule, its test file and the README paragraph.

## Verification (before proposing)

- **The factory gates** (`ergane.yaml` at 21d5354a):
  - `lint` = `cargo fmt --all --check`,
    `cargo clippy --workspace --all-targets --all-features --locked -- -D warnings`,
    `RUSTDOCFLAGS="-D warnings" cargo doc --workspace --no-deps --all-features --locked`
    and `RUSTDOCFLAGS="-D warnings" cargo doc -p finder --no-deps`;
  - `test` = `cargo nextest run --workspace --all-targets --all-features --locked`,
    `cargo test --workspace --locked --doc`, and then, in `crates/finder/web`,
    `npm ci --no-audit --no-fund`, `npm run typecheck`, `npm run format:check`,
    `npm test`, `npm run build`, `git status --porcelain -- dist | (! grep .)` and
    `CI=1 npm run e2e`.

  The story runs both, and the judge sees their results. The page is not touched, so the
  web half runs as on `main` (not run by the probe).
- **CI in the merge queue** runs every required `ci.yml` job.

## Prerequisites before this spec is flipped to `ready`

1. **The earlier specs have landed:** every spec in `depends_on_landed`. Met: each is on
   `main` at 21d5354a.
2. **`main` is still as read.** Every citation here was read at 21d5354a. If `main` moves
   in a file § Project Structure names, or in a test § Shapes names, re-read them and
   re-run the validator.
3. **The owner decisions are settled** (spec.md § Owner decisions). Not met: three are
   open, each with its recommendation.
4. **Probe builds.** A probe round builds the story from this text alone, and its
   defects are folded. Not met: the seat's to run or waive.
5. **No operator-staged files are needed.** Met.

## Outside the factory

Written, not run. The owner's, on the next field night, with the ASI071 on the rig.

- **(a) Before the fix** (with the kit of 21d5354a or earlier), once a focus check has
  left the focus region in the settings: take one preview frame
  (`POST /api/imaging/preview`), with no settings change before it, and read
  `GET /api/imaging`'s `frame`. A `width` of 4944, a `height` of 3284 and a `roi` of the
  whole sensor, while `settings.roi` still reads the focus region, say the camera was
  given the whole sensor back and only the console's copy was stale. Then clear the
  region (`PUT /api/imaging/settings` with `{"roi":null}`).
- **(b) With the fix**: start a plain imaging run with its focus check; its state goes
  from `focus_check` to `solving`, and `settings.roi` reads the whole sensor after the
  check. If the owner images at binning 2, one run at binning 2 too. 054's "Go anyway"
  after a pause (a put-back right after an abort) is still untried on the rig.
- **(c) Optional, a bench of the driver's order**: with the console stopped (a second
  client's writes reach the node's copy of the camera but not the console's), the
  probe's client (outside the repository) against the rig's `indiserver` prints every
  message after a `CCD_BINNING` write and after the other writes of a settings change.
  Expected for the binning: `CCD_BINNING`, `CCD_FRAME` (the old region), `CCD_BINNING`;
  for gain, cooler and temperature, what decision 3 lists. Set the camera's settings
  back afterwards, or restart the node.

## Plan traps

They bind the story.

1. **Gate evidence or nothing.** The judge credits only gate results and the story's
   diff. *Check:* every Then names a committed test the `test` gate runs.
2. **One evidence budget.** *Check:* the story's whole diff stays under 60 % of 65,536 B
   (39,321 B), measured with `git diff <base> | wc -c`. The probe's diff from 21d5354a
   to its tip 17f57ee7, without the review's own test: 16,417 B (25.1 %: the adapter
   2,652 B, the test file 12,428 B, the README 1,337 B). At the 1.35 times a factory
   build has run over its probe on earlier specs, about 22,200 B (33.8 %), far under
   64 KiB.
3. **A spec fixed mid-epic needs a relaunch.** *Check:* the builder edits nothing under
   `specs/065-node-answers-the-region-it-set/` or `.specify/`.
4. **No existing test is edited.** *Check:* `indi_settings.rs`, `indi_expose.rs` and
   `tests/support/mod.rs` are untouched; the new file has its own `Clock` and `camera`.
5. **An oracle copied from the code proves nothing.** *Check:* every expected answer is
   the script's own message (the region the camera reports) or 030's words, written as
   literals; no test calls the adapter for an expected value.
6. **A negative assertion passes when nothing happens.** *Check:* US1-S4's failure
   stands beside its exact words and exactly 5 s; US1-S5's refusal beside its message,
   then the second change's answer; every test plays its script to its end, so a vector
   not sent fails it.
7. **Paused time makes every message instant.** *Check:* US1-S4 sends the re-sent region
   2 s late, so the deadline is pinned to the region's write.
8. **The pass-over needs the binning.** *Check:* `asked` is `edit.binning.and(edit.roi)`;
   the existing single-answer test of the region alone stays green.
9. **The message is recorded before it is judged.** *Check:* the pass-over reads
   `in_force().roi` inside `apply_answer`, which `element` calls after `record`.
10. **An unused item fails clippy.** *Check:* every helper of the new file is used;
    `support`'s items it does not use are as unused in the other INDI binaries today.
11. **rustdoc denies warnings.** *Check:* no doc comment holds an angle bracket outside
    backticks.
12. **Each worktree builds on its own.** *Check:* the story sets no `CARGO_TARGET_DIR`.
13. **"Finder" alone is the glossary's _Avoid_ for the camera.** *Check:* the README and
    the comments say "imaging camera" or "camera", never "finder" alone.

## Risks

| Risk | Mitigation |
|---|---|
| The ASI driver's order is read from its source, not captured on the rig. | The field's exact stale value falls out of it, and the review's test reproduces it byte for byte (run); § Outside the factory (c) prints it on the rig. |
| A camera that answers a region write only once, with a region it rounded, in a change that sets the binning too: the one answer is passed over and the change fails after 5 s with 030's words. | No libindi driver does: libindi's region handler answers after the driver's own setter, so a region write is answered twice (run on the simulator). The failure names `CCD_FRAME` and comes in 5 s, not a silent stale region. |
| The first answer to a binning write after a refused binning carries `Alert` (decision 3 (ii)). | Not seen on the field; 054's retry of the put-back tries again a second later; a later spec if the bench shows it. |
| A change of binning alone is answered with the region before the driver re-applies it (decision 3 (iii)). | The difference is the driver's rounding of a set region; the frame's own size counts everywhere (030 FR-003). |
| The story grows past 60 % in the factory. | The probe measures 25.1 %; at 1.35 times, about 33.8 %. |

## Refinement Record

Drafted on 2026-11-30 by the plate-solver operator seat's spec session against `main` at
21d5354a, from a probe of that day on `probe/065` (the stories' tests and the review's
own test failing at 21d5354a, the review's fix and the recommended one built on the same
tests, five mutations of the recommended one, every Rust gate on the tip) and a run of
INDI's CCD simulator on libindi 1.9.9, and a reading of the adapter, its tests and
support, the console's path from the node's answer to the run's refusal, 030's and 054's
specs, the field review, the constitution, the glossary and the ADRs. Writes come from
the task text. Shared writes name the spec story that last wrote the same file on
`main`.

None of the three owner decisions of spec.md is answered; this record is written to
their recommendations, and approves nothing. The flip is the owner's.

```yaml
version: 1
reviewed_revision: 21d5354a5940f739f9848ba3711ddede08707c04
stories:
  US1:
    tests:
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig (colour script, ZWO CCD ASI071MC Pro, binning 1, region (0,0,4944,3284)); binning 1 + tile (0,1094,1648,1094) with the ASI order (CCD_BINNING 1 Ok, CCD_FRAME Ok whole, CCD_BINNING 1 Ok) and the tile answered twice, then binning 1 + whole with the ASI order re-sending the tile and whole answered twice; script played to its end: answers gain 90 offset 20 binning 1 roi the tile cooler_on false no set_temp, then the same with roi whole"
        decision: "spec.md:US1-S1"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig; ASI order: binning 2 + whole re-sending whole; binning 1 + tile re-sending whole; binning 2 + whole re-sending the tile at binning 2 (0,1094,1648,1092); binning 1 + tile + gain 120 re-sending whole then CCD_CONTROLS Gain=120 Offset=20 WB_R=52 WB_B=95 answered Ok; each region answered twice; script played to its end: answers (gain 90, binning 2, whole), (90, 1, tile), (90, 2, whole), (120, 1, tile), offset 20, cooler_on false, no set_temp"
        decision: "spec.md:US1-S2"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig; binning 2 + (1000,800,1930,1200): CCD_BINNING 2 answered Ok twice and no region, the region answered twice with (1000,800,1928,1200); then the region (1000,800,1930,1200) alone answered once with (1000,800,1928,1200); script played to its end: both answer gain 90 offset 20 binning 2 roi (1000,800,1928,1200) cooler_on false no set_temp"
        decision: "spec.md:US1-S3"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig; binning 1 + tile: CCD_BINNING 1 Ok at once, 2000 ms later CCD_FRAME Ok whole and CCD_BINNING 1 Ok, the tile's CCD_FRAME write expected and never answered: ImagingError::Failed exactly 'the camera did not answer CCD_FRAME within 5 s', exactly 5 s of virtual time after the call; script played to its end"
        decision: "spec.md:US1-S4"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig; binning 1 + tile with the ASI order re-sending whole and the tile answered once CCD_FRAME Alert holding the tile, message 'Invalid frame.': ImagingError::Failed exactly 'the camera refused CCD_FRAME: Invalid frame.'; binning 1 + tile again answered CCD_BINNING 1 Ok, CCD_FRAME Alert whole with no message, CCD_BINNING 1 Ok, then the tile answered twice Ok: answers gain 90 offset 20 binning 1 roi the tile; script played to its end"
        decision: "spec.md:US1-S5"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "crates/scope-node/README.md by include_str!, its section from '## The imaging camera' to the next '## ', whitespace runs made one space: holds the three sentences of FR-003 word for word"
        decision: "spec.md:US1-S6"
      - path: crates/scope-node/tests/indi_settings.rs
        status: existing
        disposition: preserve
        assertion: "030 US5: the applies send binning, gain and offset, region, cooler and set temperature in order; a region alone answered once with a rounded width is answered at once; Alert and a missing answer fail with 030's words in 5 s; the neutral controls on each connection"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/scope-node/tests/indi_expose.rs
        status: existing
        disposition: preserve
        assertion: "030 US6: exposures, their retries and the frame's region noted from CCD_FRAME, a region alone set before one"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "030 FR-024's vectors, their order, 5 s per answer, the refusal and missing-answer words, and the answer read from the settings in force"
      - "a change that sets no binning takes the first CCD_FRAME as its region's answer, whatever its values"
      - "the console, the simulator, the proto and tests/support/mod.rs are unchanged"
    checks:
      development:
        - "cargo nextest run -p scope-node --locked --test indi_region_answer"
        - "cargo nextest run -p scope-node --locked --test indi_settings --test indi_expose --test indi --test indi_finder --test indi_finder_node --test imaging_port"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the field night of plan.md § Outside the factory"
    writes:
      - crates/scope-node/README.md
      - crates/scope-node/src/imaging/indi/mod.rs
      - crates/scope-node/tests/indi_region_answer.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/src/imaging/indi/mod.rs
        other_spec: 045-node-runs-finder-over-indi
        other_story: US1
        disposition: merge_order
        reason: "065 depends_on_landed 045, whose US1 last changed the INDI adapter (22d41bf9)"
      - path: crates/scope-node/README.md
        other_spec: 052-node-keeps-saturated-stars
        other_story: US3
        disposition: merge_order
        reason: "065 depends_on_landed 052, whose US3 last changed the node's README (01b2d0f5)"
    open_questions: []
```
