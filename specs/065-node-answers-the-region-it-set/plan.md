# Implementation Plan: The Node Answers the Region It Set

**Branch**: `065-node-answers-the-region-it-set` | **Date**: 2026-11-30 |
**Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/065-node-answers-the-region-it-set/spec.md`

## Summary

The scope node's INDI adapter answers a settings change once the camera has answered
each vector it sent, with the settings the camera then reports (030 FR-024), and it takes
a vector's answer to be the property's next message. The ASI camera's device program
answers a `CCD_BINNING` write with its echo, a `CCD_FRAME` holding the region it had
(applied again at the new binning) and libindi's verdict; the adapter, which sends its
`CCD_FRAME` at the echo, takes that re-sent region as its region's answer. So the focus
check's put-back of the whole sensor was answered with the focus region, the console kept
it and the imaging run refused it.

US1, one general rule, the owner's answer to decision 1: **a vector's answer is the
camera's last word on it, the last message of the awaited property once that property
has been quiet for 500 ms (`ANSWER_QUIET`), within the vector's 5 s; the next vector is
sent only then.** A device program sends a write's messages back to back, echo first and
verdict last, so the rule needs no list of drivers and no count of re-sent messages
(spec.md § Owner decisions, with the seven rules measured). A new node test file plays
the deployed orders, `crates/scope-node/README.md` says how a settings change is
answered, and eight lines of four existing tests move by the quiet.

US2, the owner's ask of the same day: a refusal fails with the camera's own words, read
from the `message` attribute where INDI carries them, not from a `message` element's
text, which is empty. The stories' diffs are about 41.8 % and 6.3 % of 65,536 B on
probe round 1's commits with its fold (§ Plan traps 2).

## Technical Context

**Language/Version**: Rust, MSRV 1.96, stable in CI.

**Primary Dependencies**: none new. `Cargo.toml` and `Cargo.lock` do not change.

**Storage**: none.

**Testing**: `crates/scope-node/tests/indi_region_answer.rs` (new): `mod support;`, the
INDI rig of spec.md § User Scenarios, US1-S1 to US1-S5, US1-S7 to US1-S9 and US2-S1
under `#[tokio::test(start_paused = true)]` and US1-S6 under `#[test]`.

**Target Platform**: the scope node on the rig, a client of `indiserver` and
`indi_asi_ccd` 2.2 on libindi 1.9.9; in the gates, the stand-in server of
`crates/scope-node/tests/support/mod.rs`.

**Constraints**:
- The console (`crates/finder`), the simulator, the proto, the scope link and the
  support module are not touched (FR-002, SC-002).
- `RUSTFLAGS="-D warnings"`, `--all-features` clippy, and rustdoc with warnings denied.
- No test uses a camera, an INDI server, Docker or the network.

**Scale/Scope**: two stories; one changed Rust file
(`crates/scope-node/src/imaging/indi/mod.rs`, about 60 lines for US1 and 15 for US2), one
new test file, one README paragraph, eight lines of four existing test files.

## Constitution Check

*GATE: checked at the start of the story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | No solver, detection or numerics code is touched. The behaviour is grounded in the deployed packages, read in their binaries (`ASIBase::UpdateCCDBin`, `ASIBase::UpdateCCDFrame`, libindi's `CCD::ISNewNumber`), and in INDI's CCD simulator, run here on libindi 1.9.9 (§ What was run and what was read). |
| II. Never weaken a gate | No golden, fixture, `tests/support/` file, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Eight lines of four existing tests move an instant or a pause by the quiet (spec.md owner approval 3); no tolerance is added, no assertion dropped, and every assertion stays an exact equality. |
| III. Tests first, independent expectations | The oracles are the scripts' own messages, the orders read in the deployed binaries and run on the simulator, 030's words for a refusal, the words a script's `message` attribute carries, and the scenarios' words, instants and quiet. No test reads the adapter's private state or calls it for an expected value. Time comes from a paused tokio clock; US1-S4 spreads one write's messages to pin the quiet and the 5 s, US1-S8 to pin the 5 s to each vector's write, US1-S9 another property's to pin the quiet to the awaited one. Each new test fails at 21d5354a, and US2-S1 at US1's tip too (run). |
| IV. Read the critical paths twice | None is touched: no `Cargo.toml` or `Cargo.lock` change, no `unsafe`, nothing under `proto/`, `crates/math-core`, `crates/pattern-database` or `crates/database-generation`, no `build.rs` or `.cargo/`. |
| V. Proven open source first, with honest licensing | Looked for, in local sources only (no download): the repository's survey, § 2 INDI (`docs/research/2026-11-15-imaging-camera.md:53`), which names one client library, the `indi` crate 5.1.1 (MIT OR Apache-2.0, `docs/research/2026-11-15-imaging-camera.md:106`); the local cargo registries (no INDI crate in them); and `reference-solutions/` (cedar-detect and cedar-solve: no INDI). No client's source is on this machine, but `libindiclient1` 1.9.9 is, in the local bench image: its API is fire-and-forget `sendNew…` calls and `watchDevice` and `watchProperty` callbacks over a live copy of the properties, with no pairing of a write to an answer, so no proven component gives the node a write's answer. The adapter's per-vector answer is 030's design (FR-024: our own INDI client behind the camera port, ADR 0002), and the change is a rule of about 60 lines inside it. INDI's server and device programs stay separate programs behind the port, and the README names them and their licence as before. INDI's CCD simulator was run as a separate program, in a local container, only to see its order (§ What was run). |

## Project Structure

```text
crates/scope-node/
├── README.md                                   # US1: one paragraph in ## The imaging camera
├── src/imaging/indi/mod.rs                     # US1: ANSWER_QUIET, ApplyFlight, apply_heard, apply_judge; US2: words, record, message_of
└── tests/
    ├── indi_region_answer.rs                   # US1, new; US2: one test more
    ├── indi_settings.rs                        # US1: one pause (owner approval 3)
    ├── indi_expose.rs                          # US1: one pause (owner approval 3)
    ├── indi_finder.rs                          # US1: two instants (owner approval 3)
    └── indi_finder_node.rs                     # US1: four instants (owner approval 3)
```

## Interfaces

### `crates/scope-node/src/imaging/indi/mod.rs` (US1)

After `ANSWER_WAIT` (`crates/scope-node/src/imaging/indi/mod.rs:43`), one public constant:

```rust
/// How long the property a settings change awaits must stay quiet before
/// its last message is taken as the camera's answer to the vector (spec
/// 065): a device program's echo, a region it re-sends and its verdict come
/// back to back.
pub const ANSWER_QUIET: Duration = Duration::from_millis(500);
```

`ApplyFlight` (`crates/scope-node/src/imaging/indi/mod.rs:431`), private, gains two
fields:

```rust
    /// The end of the awaited vector's `ANSWER_WAIT`, from its write.
    until: Instant,
    /// The awaited property's last message since the write: `Err` with the
    /// camera's words when it was `Alert` (spec 065).
    last: Option<Result<(), String>>,
```

- `apply` (`crates/scope-node/src/imaging/indi/mod.rs:1286`) builds its first flight
  (`crates/scope-node/src/imaging/indi/mod.rs:1414`) with `until` the write's instant
  plus `ANSWER_WAIT` and `last: None`, and sets the loop's deadline to `until`.
- The connected element handler (`crates/scope-node/src/imaging/indi/mod.rs:736-737`)
  calls `apply_heard(&element)` for an awaited answer, in place of `apply_answer`.
- `apply_heard`, new and not `async`: it records the message as the flight's `last`,
  `Err(self.message_of(element))` when its state is `Alert` and `Ok(())` otherwise, and
  sets the deadline to the sooner of now plus `ANSWER_QUIET` and the flight's `until`;
  no other property's message moves it (US1-S9).
  Doc comment: "A message of the property an apply awaits: it is kept as the latest, and
  the vector is judged once the property has been quiet for `ANSWER_QUIET`, or when the
  vector's `ANSWER_WAIT` runs out, whichever comes first (spec 065)."
- `deadline_fired`'s apply branch (`crates/scope-node/src/imaging/indi/mod.rs:867-872`):
  with a `last`, it calls `apply_judge(flight)`; without one, it fails the change with
  `the camera did not answer {wait} within 5 s`, as now.
- `apply_judge(&mut self, mut flight: ApplyFlight)`, replacing `apply_answer`
  (`crates/scope-node/src/imaging/indi/mod.rs:1427`): a `last` of `Err(words)` fails the
  change with `the camera refused {wait}: {words}`; otherwise it writes the next vector
  and builds its flight as `apply` does, `until` from that vector's own write (US1-S8)
  (`crates/scope-node/src/imaging/indi/mod.rs:1449`),
  or answers `in_force()` (`crates/scope-node/src/imaging/indi/mod.rs:1458`). Doc
  comment: "The awaited property has gone quiet, or the vector's `ANSWER_WAIT` has run
  out after it sent something: its last message is the device's answer to the vector. An
  `Alert` fails the apply with the camera's message, any other answer sends the next
  vector or answers the settings in force."

Every message is recorded before it is heard (`crates/scope-node/src/imaging/indi/mod.rs:733`),
so `in_force()` at the judgement holds the camera's last report. `is_answer`, `in_force`,
`message_of`, the neutral controls and their words are as they are (US2 changes
`message_of`'s reading of the words, below).

### The README (`crates/scope-node/README.md`, US1)

After the paragraph that ends "…fails it with its own message; the console shows the
camera's error either way." (`crates/scope-node/README.md:466`), a blank line and then:

```markdown
A settings change sends the vectors for the settings it names (binning, region of
interest, gain and offset, cooler, and, while the cooler is on, set temperature, in that
order), each once the camera has answered the one before, and answers the settings the
camera then reports. The camera's answer to a vector is that property's last message
once it has sent none for 0.5 s, or when 5 s have passed since the vector: a device
program may first echo the vector with the state from before it, or re-send a property
it changed on the way (a ZWO camera re-sends the region of interest when the binning
changes), and it sends its verdict last. A camera that sends none within those 5 s fails
the change with `the camera did not answer <property> within 5 s`, and one whose answer
is `Alert` with `the camera refused <property>: <message>`.
```

### `crates/scope-node/src/imaging/indi/mod.rs` (US2)

After `parse_number` (`crates/scope-node/src/imaging/indi/mod.rs:173`), one private
function:

```rust
/// Words with their ends trimmed, or `None` when there are none: INDI carries
/// a message's words in a `message` attribute, which may be absent or blank
/// (spec 065).
fn words(text: Option<&str>) -> Option<String> {
    text.map(str::trim)
        .filter(|words| !words.is_empty())
        .map(str::to_string)
}
```

- `Devices::record`'s `message` branch (`crates/scope-node/src/imaging/indi/mod.rs:183`)
  sets the device's message to
  `words(element.attr("message")).or_else(|| words(Some(&element.text)))`: an absent or
  blank `message` attribute falls to the element's text (FR-004).
- `Device`'s `message` field (`crates/scope-node/src/imaging/indi/mod.rs:120-121`), doc
  comment: "The device's latest `message` element's words: its `message` attribute, or
  its text when that attribute is absent or blank; `None` when it has neither."
- `message_of` (`crates/scope-node/src/imaging/indi/mod.rs:758`) starts from
  `words(element.attr("message"))`, not the attribute as it is. Doc comment: "An Alert
  answer's message: its own `message` attribute, the words of the device's latest
  `message` element, or `no reason given`; a blank attribute counts as none (spec 065)."

Its callers, US1's `apply_heard` and the neutral controls' refusal
(`crates/scope-node/src/imaging/indi/mod.rs:985`), are as they are. The exposure's
`Alert` reads its own attribute (`crates/scope-node/src/imaging/indi/mod.rs:1489`) and is
not touched.

### The test file (`crates/scope-node/tests/indi_region_answer.rs`, US1 and US2)

`mod support;` and `support::{colour, set_number, Scripts, COLOUR_DEVICE}`; its own
`Clock` (1000.0 plus the paused time elapsed) and `camera(&Scripts) -> IndiCamera`, as
`indi_settings.rs` builds them; the constants `WHOLE`, `TILE`, `TILE_AT_2`, `TILE_AT_3`,
`WHOLE_AT_3`, `TILE_AT_4` and `WHOLE_AT_4`; and the helpers `frame(state, message, roi)`
(`setNumberVector CCD_FRAME`); `binning(b)`; `asi_binning(b, re_sent)` (the ASI order),
`re_sent` a whole `setNumberVector CCD_FRAME` line from `frame(..)`, so a state can be
named; `region(asked, answers)` (the expected write and its answers in one `@ send`);
`reported(gain, b, roi)`; and `edit(binning: Option<u32>, roi)`, `None` for a change of
the region alone. One test a scenario:

| Scenario | Test |
|---|---|
| US1-S1 | `the_focus_region_and_the_put_back_answer_the_regions_asked_for` |
| US1-S2 | `a_change_of_binning_answers_the_region_asked_for` |
| US1-S3 | `a_camera_that_re_sends_no_region_answers_its_last_report` |
| US1-S4 | `an_answer_is_the_last_message_once_quiet_for_500_ms_within_5_s` |
| US1-S5 | `a_refused_region_fails_and_the_next_change_answers_the_tile` |
| US1-S6 | `the_readme_says_how_a_settings_change_is_answered` |
| US1-S7 | `the_put_backs_at_binnings_3_and_4_answer_the_whole_sensor` |
| US1-S8 | `the_5_s_runs_from_each_vector_s_write` |
| US1-S9 | `another_property_does_not_hold_the_quiet` |
| US2-S1 | `a_refusal_fails_with_the_camera_s_own_words` (US2, added to US1's file) |

US1-S4's script sends the tile's verdict with `@ send after 499` and whole's thirteen
messages each `@ send after 400` the one before; US1-S8's the tile's twelve after the
first, and US1-S9's twelve `CCD_TEMPERATURE` messages, each `@ send after 400` the one
before, US1-S9 sleeping 5 s after its answer so the script plays to its end before
`Scripts::finish`; US1-S5's and US2-S1's `message`
elements are written whole in the script, `<message device="ZWO CCD ASI071MC Pro"
timestamp="…" message="[ERROR] Failed to set ROI (ASI_ERROR_INVALID_SIZE)."/>`, and
US2-S1's second with `message=""`. US1-S5 checks the refusal's opening words,
`the camera refused CCD_FRAME:`, which hold before US2 and after it; US2-S1 checks the
whole words.

### The existing tests (owner approval 3, US1)

- `crates/scope-node/tests/indi_settings.rs:415`: `"\n@ close\n"` becomes
  `"\n@ send after 550\n@ close\n"`.
- `crates/scope-node/tests/indi_expose.rs:443`: `Duration::from_secs(1)` becomes
  `Duration::from_millis(500)`.
- `crates/scope-node/tests/indi_finder.rs:68-69`: `reading(400)` becomes `reading(900)`,
  twice.
- `crates/scope-node/tests/indi_finder_node.rs:458`: `reading(400)` becomes
  `reading(900)`; `crates/scope-node/tests/indi_finder_node.rs:462`: `reading(5300)`
  becomes `reading(6300)`; `crates/scope-node/tests/indi_finder_node.rs:571`:
  `reading(400)` becomes `reading(900)`; `crates/scope-node/tests/indi_finder_node.rs:575`:
  `reading(4000)` becomes `reading(5000)`.

## What was run and what was read

Logs are in the operator's probe folder, not in the repository.

**Run, the draft** (2026-11-30), on `probe/065`, cut from 21d5354a, with the factory's
toolchain (rustc 1.100.0) and `--locked`: commits 784e8659 to 17f57ee7 (the stories'
tests, the review's own test, option (b), option (a), the README paragraph); at 21d5354a
the review's test answers the focus region with (0, 0, 4944, 3284) and the put-back with
(0, 1094, 1648, 1094), the field's value; every Rust gate on 17f57ee7 (1,681 of 1,681).
INDI's CCD simulator on libindi 1.9.9, in a local container with no network, driven by a
stdlib-only client that prints every message after each write: a region write answered
`CCD_STREAM_FRAME`, `CCD_FRAME` (`Idle` the first time, `Ok` after), `CCD_FRAME` `Ok`,
both the new region, unrounded; a binning write `CCD_STREAM_FRAME`, `CCD_BINNING`
(`Idle` the first time), `CCD_BINNING` `Ok`, no region; gain, offset, cooler and frame
type one answer each; a set temperature `CCD_COOLER` `Busy`, then `CCD_TEMPERATURE`
`Busy` holding the current temperature.

**Run, the review** (round 1): the same simulator after refusals: a range-refused region
answered `Ok` as asked, then `Alert` with its message, then `Alert`; the next region
write answered `Alert` (its echo), then `Ok`; a binning write after a refused binning
answered `Alert`, then `Ok`.

**Run, the fold of round 1** (2026-11-30), on `probe/065` from 17f57ee7:

- **The commits.** 0e48a0dd (a harness of the review's cases, probe only), c5b5b5a7
  (US1-S3 and US1-S5 play the deployed shapes), a162060f (a harness of barrier scripts
  for option (g), probe only), d0ac70d0 (option (f) replaces option (a)), e2a31a4b
  (US1-S4 pins the quiet and the 5 s, US1-S7, the README paragraph and US1-S6),
  95d10f1b (the eight instants of owner approval 3) and 41311ff1 (the harnesses
  dropped), the tip.
- **The cases.** D1: US1-S5 in the deployed order, no `message` element. D2: a driver
  that re-sends no region, binning and a region it refuses with one `Alert` holding the
  region in force. D3 and D3b: the put-back of whole at binnings 3 and 4 from the tile,
  the re-sent tile, whole's echo as the driver rounds it, then the verdict. D4: a driver
  that rounds and re-sends no region, echo rounded and verdict as asked, with the binning
  and then alone. D5: a change of the region alone after a refused region. D6: a change
  of the binning alone from binning 1 to 2 with (1000, 800, 1640, 1096) set, re-sent as
  (1000, 800, 1632, 1096).
- **The rules compared**, each on the cases, the scenarios as corrected (US1-S4 as first
  drafted) and the node's seven INDI test files: (a) the tip 17f57ee7; (b) 77772e19's
  adapter; (a+) the review's patch on (a); (f) settle, 500 ms; (f') settle with a
  message holding the values asked taken at once; (g) a `getProperties` barrier after
  each vector, on scripts that answer it with the awaited property's re-definition; (h)
  the settings answered as asked. The table is spec.md § Owner decisions.
- **(f) at the tip**: the seven scenarios and D1 to D6 pass; at 21d5354a's adapter and
  README all seven new tests fail. As first written, five existing tests fail on an
  instant or a close the quiet moves; with the eight lines of owner approval 3, all 61
  INDI tests pass.
- **Mutations of (f)**, each caught: no quiet, the first message judged (US1-S4); a
  quiet of 400 ms (US1-S4); the quiet not bounded by the vector's 5 s (US1-S4); an
  `Alert` failing the change when it arrives (US1-S4); the first message kept, not the
  last (US1-S4, US1-S5); the README's "0.5 s" reworded (US1-S6). The stand-in sends a
  `@ send` block in one write and the adapter reads every queued message before its
  timer, so of the new scenarios then (US1-S1 to US1-S7) only US1-S4, which spreads
  messages in time, tells the quiet from none, and it alone pins the barrier (999
  against 1,499 ms); the eight instants of owner approval 3 also pin the quiet's 500 ms
  (no quiet and a 400 ms quiet each fail five existing tests). US1-S8 and US1-S9, added
  by the fold of probe round 1, tell the quiet from none too (below).
- **The gates** on the tip 41311ff1: `cargo fmt --check`, clippy with `-D warnings`,
  both `cargo doc` runs, nextest of the whole workspace (1,682 of 1,682) and the doc
  tests, all passing. The web half (`npm ci` to `CI=1 npm run e2e`) was not run: the
  page is not touched.
- **The barrier on the simulator**: indiserver 1.9.9 queues a client's `getProperties`
  for one device to its driver, and the device's definitions come after every message
  of a write sent just before it; the whole set each time, 86 properties.

**Run, the fold of the owner's answers** (2026-11-30), on `probe/065` from 41311ff1:

- **The commits.** eea20c89 (US1-S5 asserts the refusal's whole words), 2c72134c (the
  words read from the `message` attribute), b436e526 (the words moved to US2: US1-S5
  back to its opening words as at 41311ff1, US2-S1 added), the tip.
- **Red first.** US1-S5 with the whole words fails at 41311ff1 (it reads
  `the camera refused CCD_FRAME: `) and at 21d5354a (the refusal answered as the
  re-sent region); US2-S1 fails at 41311ff1's adapter the same way and at 21d5354a's.
- **The size.** US1 with the words, 21d5354a to 2c72134c: 29,142 B, 39,342 B at 1.35
  times, past the 39,321 B budget; so US2 (§ Plan traps 2). Every INDI test file and the
  adapter's unit tests pass on 2c72134c (127 tests), and every Rust gate (1,682 of
  1,682).
- **Mutations of US2**, each caught by US2-S1: a `message` element read by its text, as
  at 21d5354a (the first refusal reads `the camera refused CCD_FRAME: `); an empty
  attribute kept as words (the second reads `the camera refused CCD_FRAME: `).
- **The gates** on the tip b436e526: `cargo fmt --check`, clippy with `-D warnings`,
  both `cargo doc` runs, nextest of the whole workspace (1,683 of 1,683) and the doc tests,
  all passing; the web half not run, the page untouched.

**Run, probe round 1 from this text alone** (2026-11-30), on `probe/065-r1`, cut from
this trio's commit 53e23512 on 21d5354a, with the factory's toolchain and `--locked`:

- **The commits.** ef7db33f (T001), adc6d0d0 (T002 to T004), b70f9f5c (T006) and
  7bd47a82 (T007). Every interface compiled on the first try; the README paragraph,
  FR-003 and § Interfaces' block agree word for word.
- **Red first.** US1's seven tests fail at 53e23512, as T001 then said; with the adapter
  and the README in, exactly the five existing tests of owner approval 3 fail, and pass
  with its eight lines; US2-S1 fails at US1's tip (`the camera refused CCD_FRAME: `).
- **The gates** at each story's tip, all passing (nextest 1,682 and 1,683 of the
  workspace), and at 7bd47a82 `cargo deny --offline` and `cargo machete`; each story's
  focused commands three times, with no flake.
- **The verdict.** 0 blocking and 6 clarity defects, each folded: 065-R1 tasks.md T001's
  words for a refused region; 065-R2 § Interfaces' helpers; 065-R3 and 065-R4 US1-S8 and
  US1-S9; 065-R5 the mutation bullet above; 065-R6 FR-004, § Interfaces and spec.md's
  Edge Cases on a blank `message` attribute.

**Run, the fold of probe round 1** (2026-11-30), on `probe/065-r1` from 7bd47a82:

- **The commits.** 23809ff5 (US1-S8 and US1-S9, after US1-S7 in US1's part of the test
  file) and 27db281e (`Device`'s `message` doc comment as § Interfaces now words it),
  the tip.
- **Red first.** At 53e23512's adapter US1-S8 answers the whole sensor the driver
  re-sent, at once, and US1-S9 the tile at once, not 500 ms after; both pass on the tip.
- **Mutations**, the round's seventeen, each run on the tip against `--lib` and the
  eight INDI test files (130 tests), each bitten: no quiet, by US1-S4, US1-S8, US1-S9 and
  the five existing tests of owner approval 3; no quiet with the first message judged,
  the same and US1-S5; a quiet of 400 ms, as no quiet; the quiet not bounded by the
  vector's 5 s, US1-S4 and US1-S8; an `Alert` failing the change when it arrives, and
  the first message kept, each US1-S4 and US1-S5; the README's "0.5 s" reworded, US1-S6;
  the barrier left out (the next vector sent at the first `Ok`), US1-S4 and US1-S8; the
  5 s counted from the change, US1-S8 alone; nothing heard in 5 s answering the settings,
  `indi_settings.rs`'s `a_missing_answer_fails_the_apply_exactly_5s_late`; the quiet
  reset by any message of the device, US1-S9 alone; a `message` element read by its
  text, `words` keeping a blank, `message_of` from the raw attribute, `no reason given`
  reworded, and an element with no words keeping the device's older words, each US2-S1.
  The text fallback's removal is bitten only by the adapter's unit test
  `a_blob_vector_keeps_its_state_and_never_its_text`; US2-S1 does not bite it.
- **Focused commands**, each three times on the tip: `indi_region_answer` 14 of 14
  (US1's nine, US2's one, the support module's four), US1's seven INDI files 81 of 81,
  and US2's `--lib` with them 116 of 116.
- **The gates** on the tip: `cargo fmt --check`, clippy with `-D warnings`, both
  `cargo doc` runs, nextest of the whole workspace (1,685 of 1,685) and the doc tests,
  `cargo deny --offline` and `cargo machete`, all passing; the web half not run.
- **The sizes.** US1 from 53e23512 with US1-S8 and US1-S9, 27,376 B; US2 from there to
  the tip, 4,130 B (§ Plan traps 2).

**Read in the deployed packages' binaries, not run** (the review disassembled the local
image's `indi_asi_ccd` 2.2 and libindi 1.9.9, an x86 build of the rig's versions):

- The ASI driver's binning order: its echo, one re-sent region at the new binning, the
  verdict, even when the binning does not change; and its rounding, binned width down to
  a multiple of 8 and binned height to even, which gives the regions at binnings 2, 3
  and 4.
- A region write: the driver's echo, its values rounded and the property's state from
  before the write, then libindi's verdict, `Ok` with the values as asked or, refused,
  one `Alert` with the values in force; the reason in a `message` element of its own.
  This refutes the draft's reading that a refused region's answer holds the region asked
  for, and its double answer holding the rounded region; US1-S3 and US1-S5 are
  corrected to it.
- That the driver calls the camera between its binning echo and the re-sent region, and
  before a region's echo; how long those calls take on the rig is § Outside the factory
  (c).
- That the ASI driver's `ISGetProperties` only calls libindi's (for option (g)).
- That libindi 1.9.9 writes a `message` element with its words in the `message`
  attribute (its strings: `<message`, `message='`), as the simulator's refusals came
  (run, review round 1). The ASI driver's own region checks run before libindi's range
  check, and refuse with a `message` element and one `Alert` (review round 1; US2-S1's
  order).

**Read, not run:**

- The console's path from the node's answer to the stored settings and the run's refusal
  (`crates/finder/src/imaging/mod.rs:734`, `crates/finder/src/imaging/run/console.rs:390-399`),
  and that a preview frame changes no setting (§ Outside the factory (a)).
- That no other caller of `apply` sets the binning: the finder camera over INDI (045)
  sets gain alone (`crates/scope-node/src/indi_finder.rs:139`), and its gain steps now
  take 0.5 s more.
- The draft's options (c), skip a binning write already in force, and (d), the region
  before the binning (§ Decisions).

## Read from the diff, not from a test

- The doc comments of `ANSWER_QUIET`, `ApplyFlight`'s fields, `apply_heard` and
  `apply_judge`.
- That the README paragraph sits after the `neutral` paragraph (US1-S6 reads the section,
  not the place in it).
- That the neutral controls' refusal on connection
  (`crates/scope-node/src/imaging/indi/mod.rs:985`) reads its words through the same
  `message_of`, so US2 gives it the camera's words too; no scenario sets it.
- The doc comments of `words`, `Device`'s `message` and `message_of`.

## Shapes that existing tests pin

- **030's settings tests** (`crates/scope-node/tests/indi_settings.rs`): US5-S1's region
  alone answered once with a rounded width (`crates/scope-node/tests/indi_settings.rs:98`)
  is answered with it, its last message; gain and binning in one change; the `Alert` and
  the missing answer keep their words and 5 s; the neutral controls on each connection,
  whose script now closes 550 ms after the gain's answer (run: its 8 tests pass).
- **030's exposures** (`crates/scope-node/tests/indi_expose.rs`): the region alone at
  `crates/scope-node/tests/indi_expose.rs:402`, now waited out 500 ms before its
  exposure, and the frame's noted region (run: its 14 tests pass).
- **045's finder** (`indi_finder.rs`, `indi_finder_node.rs`): each frame after a gain
  step starts 500 ms later (run: 10 and 9 tests pass).
- **The other INDI files**: `indi.rs`, `imaging_port.rs`, `imaging_service.rs` (run:
  pass, unchanged).
- **The README.** No test reads `## The imaging camera` today; `saturated_readme.rs`
  reads `## Bright stars: saturated stars` only (run: passes).
- **The adapter's unit test** `a_blob_vector_keeps_its_state_and_never_its_text`
  (`crates/scope-node/src/imaging/indi/mod.rs:1926`): its `message` element has a text
  and no `message` attribute, and the device keeps that text, as US2 reads an element
  without the attribute (run: passes, unchanged); it alone bites the text fallback's
  removal (probe round 1).

## Decisions and the alternatives rejected

The three owner decisions are in spec.md § Owner decisions, each with the owner's
answer of 2026-11-30 and the measured rules. Below them:

| Decision | Chosen | Rejected |
|---|---|---|
| Where the rule lives | the adapter's answer to a vector, the one place an answer is taken | the console re-reading the settings before a run (a console change for a node defect; every other reader keeps the stale copy) |
| Which message answers | the last, once the property is quiet ((f), the owner's answer of 2026-11-30) | the first (the field's defect); one passed over by content, (a), (a+) or (b) (a list of driver shapes, and D2 to D6 fail); a barrier, (g) (every existing script, and the whole definition set per vector) |
| The quiet | 500 ms per vector, on the awaited property only (US1-S9), within 5 s of each vector's write (US1-S8) | 030's `SETTLE`, 200 ms (less margin over the driver's calls to the camera); the whole device's messages (a cooling camera never goes quiet) |
| A property that never goes quiet | judged at the vector's 5 s | waited for without end; failed as unanswered |
| The draft's (c) and (d) | not taken | (c) skip a binning already in force (fixes binning 1 only; changes 030 FR-024's one vector a setting); (d) the region before the binning (keeps the rows a coarser binning rounded off; changes 030's order) |
| The tests | a new file of its own with the deployed orders; eight pinned instants moved | lines in `indi_settings.rs` or helpers in `tests/support/mod.rs` (decision 2) |
| A saved capture of the driver | none: the ASI driver needs the camera | a capture of INDI's simulator as a fixture (it re-sends no region; an operator-staged file) |
| A refusal's words (the owner's ask of 2026-11-30) | the `message` attribute, an element's text when that attribute is absent or blank, blank words none | the element's text alone (empty in INDI, the defect); words kept to those since the vector's write (a second rule over 030's; § Risks) |
| Where the words go | US2, after US1 | in US1 (29,142 B, past 60 % at 1.35 times) |

## User Story 1 - The camera's last word on each vector

The adapter's rule, its test file, the README paragraph and the eight instants.

## User Story 2 - A refusal fails with the camera's own words

`words`, `Devices::record`'s `message` branch, `message_of`, and US2-S1 in US1's test
file. It merges after US1.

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

  Each story runs both, and the judge sees their results. The page is not touched, so the
  web half runs as on `main` (not run by the probe).
- **CI in the merge queue** runs every required `ci.yml` job.

## Prerequisites before this spec is flipped to `ready`

1. **The earlier specs have landed:** every spec in `depends_on_landed`. Met: each is on
   `main` at 21d5354a.
2. **`main` is still as read.** Every citation here was read at 21d5354a. Met: `main` is
   21d5354a at the fold of probe round 1. If `main` moves in a file § Project Structure
   names, or in a test § Shapes names, re-read them and re-run the validator.
3. **The owner decisions are settled** (spec.md § Owner decisions). Met: the owner
   answered all three on 2026-11-30.
4. **Probe builds.** A probe round builds the stories from this text alone, and its
   defects are folded. Met: probe round 1 built both stories from it alone (tip
   7bd47a82, 0 blocking, 6 clarity), and the six are folded (tip 27db281e, § What was
   run).
5. **No operator-staged files are needed.** Met.

All five are met; the owner flipped the spec to `ready` on 2026-11-30 ("Flip 065").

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
  check. If the owner images at binning 2, 3 or 4, one run there too. 054's "Go anyway"
  after a pause (a put-back right after an abort) is still untried on the rig. With US2,
  a refused setting's error names the driver's words, not an empty reason.
- **(c) Optional, a bench of the driver's order**: with the console stopped (a second
  client's writes reach the node's copy of the camera but not the console's), the
  probe's client (outside the repository) against the rig's `indiserver` prints every
  message after each write, and whether two messages answering one write come more than
  0.5 s apart. Expected: for a binning write, `CCD_BINNING`, `CCD_FRAME` (the old
  region), `CCD_BINNING`; for a region the driver rounds at binning 2, its echo rounded,
  then its verdict as asked; for a refused region (`WIDTH` beyond the sensor), a
  `message` element, its words in its `message` attribute, and one `Alert` holding the
  region in force; for the region write
  after it, an echo in `Alert`, then `Ok`; for gain, cooler and temperature, what
  decision 3 lists; no two messages of one write 0.5 s apart. Set the camera's settings
  back afterwards, or restart the node.

## Plan traps

They bind both stories.

1. **Gate evidence or nothing.** The judge credits only gate results and the story's
   diff. *Check:* every Then names a committed test the `test` gate runs.
2. **One evidence budget.** *Check:* each story's whole diff stays under 60 % of
   65,536 B (39,321 B), measured with `git diff <base> | wc -c`. US1, probe round 1's
   diff from 53e23512 to its US1 with the fold's US1-S8 and US1-S9: 27,376 B (41.8 %:
   the adapter 5,976 B, the test file 16,851 B, the README 1,529 B, the four existing
   test files 3,020 B). At the 1.35 times a factory build has run over its probe on
   earlier specs, about 36,958 B (56.4 %), under the 60 %. US2, from there to the fold's
   tip: 4,130 B (6.3 %: the adapter 2,247 B, the test file 1,883 B), about 5,576 B
   (8.5 %) at 1.35 times. The words in US1 measured 29,142 B on the first probe, before
   US1-S8 and US1-S9, 39,342 B at 1.35 times, past the 60 %.
3. **A spec fixed mid-epic needs a relaunch.** *Check:* the builder edits nothing under
   `specs/065-node-answers-the-region-it-set/` or `.specify/`.
4. **Only the eight named lines of existing tests change.** *Check:* the diff of
   `indi_settings.rs`, `indi_expose.rs`, `indi_finder.rs` and `indi_finder_node.rs` is
   § Interfaces' eight lines, and `tests/support/mod.rs` is untouched; the new file has
   its own `Clock` and `camera`.
5. **An oracle copied from the code proves nothing.** *Check:* every expected answer is
   the script's own message or 030's words, written as literals, and every instant a
   literal; no test calls the adapter for an expected value.
6. **A negative assertion passes when nothing happens.** *Check:* US1-S5's refusal
   stands beside the second change's answer; US2-S1 compares each change's whole
   `Result` with `assert_eq!`; every test plays its script to its end, so a vector not
   sent fails it.
7. **Paused time makes every message instant.** *Check:* a `@ send` block is one write,
   as a device program's messages are back to back; US1-S4 spreads its messages with
   `@ send after`, so the quiet and the 5 s are pinned to the millisecond.
8. **The quiet is the awaited property's.** *Check:* only `is_answer`'s messages set
   the deadline; the re-sent region, which arrives while the binning is awaited, does
   not, and nor does another property's message (US1-S9); each vector's 5 s run from
   its own write (US1-S8).
9. **The message is recorded before it is heard.** *Check:* `apply_heard` reads the
   `Alert`'s words when the message arrives, after `record`; `in_force()` at the
   judgement is the camera's last report.
10. **An unused item fails clippy.** *Check:* every helper and constant of the new file
    is used; `support`'s items it does not use are as unused in the other INDI binaries
    today.
11. **rustdoc denies warnings.** *Check:* no doc comment holds an angle bracket outside
    backticks.
12. **Each worktree builds on its own.** *Check:* the story sets no `CARGO_TARGET_DIR`.
13. **"Finder" alone is the glossary's _Avoid_ for the camera.** *Check:* the README and
    the comments say "imaging camera" or "camera", never "finder" alone.

## Risks

| Risk | Mitigation |
|---|---|
| The ASI driver's order is read in an x86 build of the rig's packages, not captured on the rig. | The field's exact stale value falls out of it, the review's test reproduces it byte for byte (run), and § Outside the factory (c) prints it on the rig. |
| A device program that pauses longer than 0.5 s between two messages of one write is judged on what came before: a binning on its echo (harmless, it holds the binning asked), a region on the re-sent region only when both the binning's and the region's handler pause that long, which gives the field's stale answer again. | The pauses are the driver's calls to the camera (read); § Outside the factory (c) reads whether any reaches 0.5 s. `ANSWER_QUIET` is one constant. |
| Every vector takes 0.5 s more: the focus check's region and its put-back a second each, the finder camera's gain steps half a second each. | The run's exposures are seconds to minutes; option (f') of decision 1 takes a success at once, at the cost of an exception to the rule. |
| A property that keeps sending more often than every 0.5 s is judged at the vector's 5 s. | 030's bound per vector is the same 5 s. |
| A connection lost within the quiet fails the change with 030's closed words, though the answer had come. | As a connection lost while it waits; the console's change is tried again (054). |
| A refusal with no words of its own reads the device's latest `message` element even when it came before the write (030's design), and libindi's range refusal, `Alert` with its words then `Alert` without (simulator, run in review round 1), is judged on the second by US1's rule and reads the same way: stale words, or `no reason given`. | The ASI driver's own region checks refuse before libindi's range check, with their `message` element just before their one `Alert` (read, review round 1). Words kept to those since the vector's write would be a rule of their own, out of scope (spec.md § Assumptions). |
| A story grows past 60 % in the factory. | Probe round 1 with its fold measures US1 at 41.8 %, about 56.4 % at 1.35 times, and US2 at 6.3 %, about 8.5 %. |

## Refinement Record

Drafted on 2026-11-30 by the plate-solver operator seat's spec session against `main` at
21d5354a, from a probe of that day on `probe/065` (the stories' tests and the review's
own test failing at 21d5354a, every Rust gate on the tip) and a run of INDI's CCD
simulator on libindi 1.9.9, and a reading of the adapter, its tests and support, the
console's path from the node's answer to the run's refusal, 030's and 054's specs, the
field review, the constitution, the glossary and the ADRs. Round 1 of a cynical review
was folded the same day: the deployed packages read in their binaries, seven rules
measured on the review's cases, the recommended one built at the probe's tip 41311ff1
with six mutations caught and every Rust gate passing, and indiserver's forwarding of a
device's `getProperties` run on the simulator. The owner's answers of the same day were
folded then: decision 1 (f), 2 and 3 as recommended, owner approval 3, and a refusal's
words as US2, built on the probe from 41311ff1 to b436e526 with US2-S1 failing first at
41311ff1 and 21d5354a, two mutations caught and every Rust gate passing. Probe round 1
built both stories from this text alone the same day (`probe/065-r1`, tip 7bd47a82: 0
blocking, 6 clarity defects); its fold added US1-S8 and US1-S9 (tip 27db281e), with the
round's seventeen mutations each bitten and every Rust gate passing. Writes come
from the task text. Shared writes name the spec story that last wrote the same file on
`main`; within the spec, US2's files written by US1 are ordered by `depends_on_merged`.

The owner answered the three decisions of spec.md on 2026-11-30, and this record is
written to the answers; it approves nothing. The flip is the owner's.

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
        assertion: "the INDI rig; binning 2 answered CCD_BINNING 2 Ok twice and no region; two writes of (1000,800,1930,1200), each answered CCD_FRAME Ok (1000,800,1920,1200) then CCD_FRAME Ok (1000,800,1930,1200); binning 2 + the region, then the region alone; script played to its end: both answer gain 90 offset 20 binning 2 roi (1000,800,1930,1200) cooler_on false no set_temp"
        decision: "spec.md:US1-S3"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig, synthetic; binning 1 + tile: CCD_BINNING 1 in the ASI order re-sending whole, the tile's write answered CCD_FRAME Alert tile then 499 ms later CCD_FRAME Ok tile; then whole alone answered CCD_FRAME Ok whole at once and every 400 ms, 12 more times; script played to its end: the first answers (90, 1, tile) exactly 1,499 ms after its call, the second (90, 1, whole) exactly 5 s after its call"
        decision: "spec.md:US1-S4"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig; binning 1 + tile with the ASI order re-sending whole, the tile's write answered by a message element whose message attribute is '[ERROR] Failed to set ROI (ASI_ERROR_INVALID_SIZE).' and one CCD_FRAME Alert holding whole: ImagingError::Failed whose words begin 'the camera refused CCD_FRAME:'; binning 1 + tile again, the ASI order re-sending whole in Alert, the tile's write answered CCD_FRAME Alert tile then CCD_FRAME Ok tile: answers gain 90 offset 20 binning 1 roi the tile; script played to its end"
        decision: "spec.md:US1-S5"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "crates/scope-node/README.md by include_str!, its section from '## The imaging camera' to the next '## ', whitespace runs made one space: holds the three sentences of FR-003 word for word"
        decision: "spec.md:US1-S6"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig; ASI order: binning 1 + tile re-sending whole, the tile answered twice; binning 3 + whole re-sending the tile at binning 3 (0,1092,1632,1092), whole answered CCD_FRAME Ok (0,0,4944,3282) then Ok whole; binning 1 + tile re-sending (0,0,4944,3282), the tile answered twice; binning 4 + whole re-sending the tile at binning 4 (0,1092,1632,1088), whole answered Ok (0,0,4928,3280) then Ok whole; script played to its end: answers (90, 1, tile), (90, 3, whole), (90, 1, tile), (90, 4, whole), offset 20, cooler_on false, no set_temp"
        decision: "spec.md:US1-S7"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig; binning 1 + tile: CCD_BINNING 1 in the ASI order re-sending whole, then the tile's write answered CCD_FRAME Ok tile at once and every 400 ms after, 12 more times; virtual instant noted before the call; script played to its end: answers (90, 1, tile), offset 20, cooler_on false, no set_temp, exactly 5,500 ms after its call (the 5 s from the region's own write, not the change's)"
        decision: "spec.md:US1-S8"
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig; the tile alone: its write answered CCD_FRAME Ok tile at once, then setNumberVector CCD_TEMPERATURE Ok 12.5 every 400 ms, 12 times; virtual instant noted before the call; the test waits 5 s; script played to its end: answers (90, 1, tile), offset 20, cooler_on false, no set_temp, exactly 500 ms after its call (another property does not hold the quiet)"
        decision: "spec.md:US1-S9"
      - path: crates/scope-node/tests/indi_settings.rs
        status: existing
        disposition: replace
        assertion: "030 US5 unchanged but one line: the neutral controls test's script closes the connection 550 ms after the gain's answer (@ send after 550, then @ close), not with it; every other assertion as it is"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/scope-node/tests/indi_expose.rs
        status: existing
        disposition: replace
        assertion: "030 US6 unchanged but one line: the region test waits 500 ms, not 1 s, after the region's answer before its exposure, whose script expects it 1000 ms after the region's answer; every other assertion as it is"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/scope-node/tests/indi_finder.rs
        status: existing
        disposition: replace
        assertion: "045 US1-S2 unchanged but its frame's start_s and end_s: reading(900) and reading(900) + 1.0, 500 ms after the gain step's answer settles"
        decision: "plan.md:Shapes that existing tests pin"
      - path: crates/scope-node/tests/indi_finder_node.rs
        status: existing
        disposition: replace
        assertion: "045 US2-S7 and US2-S9 unchanged but their frames' start_s: S7 reading(900) and reading(6300), S9 reading(900) and reading(5000)"
        decision: "plan.md:Shapes that existing tests pin"
    preserved_behavior:
      - "030 FR-024's vectors, their order, 5 s per vector, the refusal and missing-answer words, and the answer read from the settings in force"
      - "a single answer to a vector is its answer, after the quiet"
      - "the console, the simulator, the proto and tests/support/mod.rs are unchanged"
    checks:
      development:
        - "cargo nextest run -p scope-node --locked --test indi_region_answer"
        - "cargo nextest run -p scope-node --locked --test indi_settings --test indi_expose --test indi --test indi_finder --test indi_finder_node --test imaging_port --test imaging_service"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the field night of plan.md § Outside the factory"
    writes:
      - crates/scope-node/README.md
      - crates/scope-node/src/imaging/indi/mod.rs
      - crates/scope-node/tests/indi_expose.rs
      - crates/scope-node/tests/indi_finder.rs
      - crates/scope-node/tests/indi_finder_node.rs
      - crates/scope-node/tests/indi_region_answer.rs
      - crates/scope-node/tests/indi_settings.rs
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
      - path: crates/scope-node/tests/indi_settings.rs
        other_spec: 030-imaging-camera-link
        other_story: US5
        disposition: merge_order
        reason: "065 depends_on_landed 030, whose US5 last changed the settings tests (e1cc38e5)"
      - path: crates/scope-node/tests/indi_expose.rs
        other_spec: 030-imaging-camera-link
        other_story: US6
        disposition: merge_order
        reason: "065 depends_on_landed 030, whose US6 last changed the exposure tests (58aff47c)"
      - path: crates/scope-node/tests/indi_finder.rs
        other_spec: 045-node-runs-finder-over-indi
        other_story: US1
        disposition: merge_order
        reason: "065 depends_on_landed 045, whose US1 last changed the finder camera's INDI tests (22d41bf9)"
      - path: crates/scope-node/tests/indi_finder_node.rs
        other_spec: 045-node-runs-finder-over-indi
        other_story: US2
        disposition: merge_order
        reason: "065 depends_on_landed 045, whose US2 last changed the finder service's INDI tests (ea3d6a9b)"
    open_questions: []
  US2:
    tests:
      - path: crates/scope-node/tests/indi_region_answer.rs
        status: new
        disposition: add
        assertion: "the INDI rig; binning 1 + tile with the ASI order re-sending whole, the tile's write answered by a message element whose message attribute is '[ERROR] Failed to set ROI (ASI_ERROR_INVALID_SIZE).' and one CCD_FRAME Alert holding whole with no message attribute; then, synthetic, the tile alone answered by a message element with message='' and one CCD_FRAME Alert holding whole with message=''; script played to its end: the first is exactly Err(ImagingError::Failed('the camera refused CCD_FRAME: [ERROR] Failed to set ROI (ASI_ERROR_INVALID_SIZE).')), the second exactly Err(ImagingError::Failed('the camera refused CCD_FRAME: no reason given'))"
        decision: "spec.md:US2-S1"
    preserved_behavior:
      - "030 FR-024's refusal words, the camera refused <property>: <message>, with <message> the Alert answer's own message attribute first and no reason given last"
      - "a message element whose message attribute is absent or blank still gives its text (the adapter's unit test a_blob_vector_keeps_its_state_and_never_its_text, the only test that bites its removal)"
      - "the exposure's Alert reads its own message attribute alone, as before"
      - "US1's rule, its scenarios and the eight instants, unchanged"
    checks:
      development:
        - "cargo nextest run -p scope-node --locked --test indi_region_answer"
        - "cargo nextest run -p scope-node --locked --lib --test indi_settings --test indi_expose --test indi --test indi_finder --test indi_finder_node --test imaging_port --test imaging_service"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs and the field night of plan.md § Outside the factory"
    writes:
      - crates/scope-node/src/imaging/indi/mod.rs
      - crates/scope-node/tests/indi_region_answer.rs
    no_write_reason: ""
    shared_writes:
      - path: crates/scope-node/src/imaging/indi/mod.rs
        other_spec: 045-node-runs-finder-over-indi
        other_story: US1
        disposition: merge_order
        reason: "065 depends_on_landed 045, whose US1 last changed the INDI adapter (22d41bf9)"
    open_questions: []
```
