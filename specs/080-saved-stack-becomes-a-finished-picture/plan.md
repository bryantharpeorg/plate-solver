# Implementation Plan: A Run's Saved Stack Becomes a Finished Picture

**Branch**: `080-saved-stack-becomes-a-finished-picture` | **Date**: 2026-12-15 | **Spec**: `spec.md`

## Summary

A new crate, `crates/finished-picture`, holds the **picture program**: a library and one binary
with five verbs (`check`, `make`, `finish`, `look`, `accept`). It makes a checked, recorded
**finished picture** from a run's saved stack. It touches no pixel of a stack: Siril 1.4, a
separate program behind the **picture engine port**, does the pixel work from one script the
program writes from recipe `r1`. Fifteen stories:

1. **US1** (words, flags and types): the crate and its Cargo lines; `types.rs` exactly as this
   plan writes it out; the five verbs declared with every flag, every value taken as text; every
   source and test module file of 080 with its comment and its `mod` line; the test helpers.
2. **US2** (the port and one call): the trait, the ask, the answer and the seven error words; one
   engine call in a new work folder with a settings file, an argument list, a time limit, a wait
   loop and a kill; the status and end-line rules; a failure's step and reason; the stub program;
   the crate's README with its engine and licence paragraph.
3. **US3** (the checks): the decode and the encode; the size rule; every hard check and every
   warning, read from the saved JPEGs and from the measures; what "passed" means; the test painter.
4. **US4** (the box): the cover map from each stacked sub's rotation and shift; the measured
   area; `too little of the field is covered`; a picked box's bounds.
5. **US5** (the printed lines): whole `log: ` lines read into typed blocks, in order; the test
   that the committed captures are clean.
6. **US6** (the recipe): recipe `r1` as one script for an ask: the rule's finish, fall-off
   `none`, the box cut last, the three tone picks, the left-out lines; the figure names; figures
   into measures.
7. **US7** (the simulated engine): a picture engine that starts no program, paints by a fixed
   rule and answers fixed measures, with one look for each fault.
8. **US8** (the Siril adapter): the port's two calls from US2, US5 and US6: the link, the series
   gate, every expected line and figure, the pictures' markers, sizes and decode, the move.
9. **US9** (the records): `picture.json`, `recipe.json` and `checks.json`, written and read back,
   for every kind of source; the line; the UTC text; written last by a rename; accept and the
   delivery, each file renamed into place.
10. **US10** (`make --run`): the gate, the refusals, one finish by the rule, the failed call's
    files kept, accepted when it passes and `not_accepted` when not, delivered through US9.
11. **US11** (`make --new`): the word list in its order, the newest night, `--all`; `make --stack`
    with `--stack-record` and `--label`.
12. **US12** (`finish`, `look`, `accept`): another finish inside bounds with a note; a replay
    from a recipe record; the caps of eight finishes and eight failed calls; parts cut from a
    finish; a passing finish accepted and delivered.
13. **US13** (the guide and the docs): `docs/guide/finished-picture.md`; the README's last words;
    one row in each of `docs/README.md` and `README.md`; a paragraph in `docs/architecture.md`;
    the sentence in `docs/safety-and-security.md` (D5); the nine glossary entries.
14. **US14** (the reader): a stack's header with its refusals; the stack record.
15. **US15** (`check` and the kept engine): `check`; `engine.json` written and read; which engine
    a verb gets; the one writer; leftovers cleared, `failed/` kept.

## Technical Context

- **Language**: Rust, one new crate, `crates/finished-picture` (library `finished_picture`,
  binary `finished-picture`, one test binary `picture`). The workspace takes `crates/*`
  (`Cargo.toml:2`), so the root manifest is not edited. No page code, no `crates/finder`.
- **Gates** (`ergane.yaml` at 0a57d1cd): `lint` = `cargo fmt --all --check`, `cargo clippy
  --workspace --all-targets --all-features --locked -- -D warnings`, `RUSTDOCFLAGS="-D warnings"
  cargo doc --workspace --no-deps --all-features --locked` and `RUSTDOCFLAGS="-D warnings" cargo
  doc -p finder --no-deps`; `test` = the page's `npm ci` and build, `cargo nextest run --workspace
  --all-targets --all-features --locked`, `cargo test --workspace --locked --doc`, then the
  page's typecheck, `format:check`, `npm test` and `CI=1 npm run e2e`. The nextest line runs the
  new crate's tests with no change to `ergane.yaml`: `--workspace` takes every member,
  `--all-targets` every test target, and cargo finds `tests/picture/main.rs` as the target
  `picture` by itself, as it finds `crates/finder/tests/console/main.rs`.
- **The queue** also runs `ci.yml`'s required jobs, among them `msrv` (1.96), `cargo-deny` and
  `cargo-machete`: every dependency a story adds must be used by code in that story.
- **Storage**: a pictures folder the observer names (§ What is saved), one file under his config
  folder (`engine.json`), and a delivery folder he names. Nothing under the imaging folder is
  written, renamed or removed.
- **The engine**: Siril 1.4 (1.4.5 or later), GPL-3.0-or-later, started as `siril-cli` through a
  wrapper the observer writes once. The gates have no Siril: tests reach the engine through the
  simulated engine, the stub program and the captures.
- **Constraints**: five dependency lines (owner approval 5) and nothing else in any Cargo file;
  no `proto/`; no async runtime, no time crate, no signal handler; no file of another crate.

## Constitution Check

*GATE: checked at the start of every story.*

| Principle | How this plan honours it |
|---|---|
| I. Agreeing with cedar is correctness | Detection and solving are untouched. Console-era work must be grounded in cited sources: every step and constant of recipe `r1` is the text that ran on five real stacks in the recipe experiment (three recipes, 72 runs, each picture byte for byte the same on a second run), and every engine rule is from the trial's failure cases; the adopt-first note cites both. Nothing in the recipe is invented here. |
| II. Never weaken a gate | No existing test, golden, fixture, `scripts/ci/`, `ci.yml`, `deny.toml`, `CODEOWNERS` or `ergane.yaml` is edited. Every story fills its own test module in the new crate's one test binary. |
| III. Tests first, independent expectations | Oracles: literal values; arithmetic shown in the scenario; files the test wrote; saved captures of the engine's real output, scrubbed and staged before the flip, with numbers copied by hand into their index; script text held by a capture or written out; README, guide and glossary text. Time comes in through `Env.now_s`. The gates reach the engine only through the simulated engine and a stub program that replays the captures. |
| IV. Read the critical paths twice | `Cargo.toml` and `Cargo.lock` (US1, US3; owner approval 5): a new crate with `clap`, `serde`, `serde_json`, `tempfile` and `image` (JPEG only), all in `Cargo.lock` already, so no version moves and no package is added but the crate. No `unsafe`, `proto/`, `math-core`, `pattern-database`, `database-generation`, `build.rs` or `.cargo/`. |
| V. Proven open source first | **Taken: Siril 1.4, as a separate program, for the whole finish, at the owner's word (D2, owner approval 1).** The adopt-first survey of finishing tools (`docs/research/2026-12-15-night-to-finished-picture.md` § 3, each survey checked by a refuter, whose scores stand) scored Siril's built-in commands (adopt), Siril's colour calibration from a local catalogue (trial, later) and its Python scripts (trial, not needed), GraXpert (trial, not needed: its track record unknown), the StarNet command line (optional, not in 080: no licence text, x86-64 only), Cosmic Clarity (rejected: the models' licence), and astropy, photutils and scikit-image (glue only). Siril is GPL-3.0-or-later, so it is called across a process boundary behind the picture engine port and never linked; its README credit lands in US2. **Two pieces of our own arithmetic stay, each put to the owner:** the cover map and the rule's box (N4), because no engine can know where the console laid each sub, and only the stack record says; and the checks on the saved JPEGs (N5), because a check by the program that made the picture proves little: the engine's own sky is neutral and at the level asked by its own making, so a cast or an untoned picture would be seen by nobody. Neither touches a pixel of a stack. The one sum of ours on printed numbers is the fall-off depth (N3). Inside the repository: the call follows the ASTAP adapter's pattern (`crates/finder/src/imaging/astap.rs`), with no code shared, because `crates/finder` would link the web server and the simulator into the picture program; the header reader is a few lines and reads no sample, where the console's own reader refuses three planes. |

## Project Structure

US1 creates every source and test file of the crate (US2 writes its README). A stub holds one
`//!` line (a verb's stub also holds its `run`); the story named fills it. Nobody edits a file
marked "US1 only" after US1.

```text
crates/finished-picture/Cargo.toml                       US1; US3 (the image line)
Cargo.lock                                               US1 (the package); US3 (image in its list)
crates/finished-picture/README.md                        US2; US13 (its last words)
crates/finished-picture/src/lib.rs                       US1 only  every `pub mod` line
crates/finished-picture/src/main.rs                      US1 only  parse, build Env, run the verb, print, exit
crates/finished-picture/src/cli.rs                       US1 only  the five verbs, every value as text
crates/finished-picture/src/types.rs                     US1 only  the plain types, as written out below
crates/finished-picture/src/verbs/mod.rs                 US1 only  the verb modules, Env, Outcome
crates/finished-picture/src/verbs/check.rs               US1 stub; US15
crates/finished-picture/src/verbs/make.rs                US1 stub; US10 (make --run, make_one, finish_once); US11 (--new, --all, --stack)
crates/finished-picture/src/verbs/finish.rs              US1 stub; US12
crates/finished-picture/src/verbs/look.rs                US1 stub; US12
crates/finished-picture/src/verbs/accept.rs              US1 stub; US12
crates/finished-picture/src/engine.rs                    US1 stub; US2  the picture engine port
crates/finished-picture/src/siril/mod.rs                 US1 stub (its three `pub mod` lines); US8  the Siril adapter
crates/finished-picture/src/siril/run.rs                 US1 stub; US2  one engine call
crates/finished-picture/src/siril/read.rs                US1 stub; US5  the printed lines
crates/finished-picture/src/siril/recipe.rs              US1 stub; US6  recipe r1
crates/finished-picture/src/simulated.rs                 US1 stub; US7
crates/finished-picture/src/checks.rs                    US1 stub; US3
crates/finished-picture/src/cover.rs                     US1 stub; US4
crates/finished-picture/src/saved.rs                     US1 stub; US14
crates/finished-picture/src/record.rs                    US1 stub; US9
crates/finished-picture/src/kept.rs                      US1 stub; US15
crates/finished-picture/src/hold.rs                      US1 stub; US15
crates/finished-picture/src/deliver.rs                   US1 stub; US9
crates/finished-picture/src/new.rs                       US1 stub; US11
crates/finished-picture/src/choose.rs                    US1 stub; US12
crates/finished-picture/tests/picture/main.rs            US1 only  every `mod` line
crates/finished-picture/tests/picture/support.rs         US1 only  the helpers
crates/finished-picture/tests/picture/types.rs           US1 only
crates/finished-picture/tests/picture/words.rs           US1 stub; US2 (the README); US13
crates/finished-picture/tests/picture/engine_call.rs     US1 stub; US2 (and the stub program)
crates/finished-picture/tests/picture/checks.rs          US1 stub; US3
crates/finished-picture/tests/picture/paint.rs           US1 stub; US3 (the test painter)
crates/finished-picture/tests/picture/cover.rs           US1 stub; US4
crates/finished-picture/tests/picture/engine_lines.rs    US1 stub; US5
crates/finished-picture/tests/picture/recipe.rs          US1 stub; US6
crates/finished-picture/tests/picture/simulated.rs       US1 stub; US7
crates/finished-picture/tests/picture/adapter.rs         US1 stub; US8
crates/finished-picture/tests/picture/record.rs          US1 stub; US9
crates/finished-picture/tests/picture/make.rs            US1 stub; US10
crates/finished-picture/tests/picture/new.rs             US1 stub; US11
crates/finished-picture/tests/picture/choose.rs          US1 stub; US12
crates/finished-picture/tests/picture/saved.rs           US1 stub; US14
crates/finished-picture/tests/picture/check.rs           US1 stub; US15
crates/finished-picture/tests/picture/hold.rs            US1 stub; US15
GLOSSARY.md                                              US13
docs/guide/finished-picture.md                           US13 new
docs/README.md, README.md                                US13 (one row each)
docs/architecture.md, docs/safety-and-security.md        US13
fixtures/finished-picture/siril/                         no story: staged before the flip (owner approval 2)
```

## Interfaces

Rust in the repo's style. Sizes are pixels as `u32`, times are `f64` Unix seconds, shares are
`f64` from 0 to 1 (never a percentage), levels of an 8-bit picture run from 0 to 255, and a
printed figure is in counts of 65,535 as the engine prints it. A signature given in § What
crosses a story boundary is fixed: build it as written, because a story beside yours is built
against it before your code lands. Anything not given there is your story's own; keep it private
unless your own tests need it. If your story needs a public name this plan does not give, or one
from a story yours does not come after (spec.md § Work Graph), stop and escalate: do not add it
to a file US1 filled.

### What crosses a story boundary

#### `src/types.rs` (US1; verbatim; nobody edits it after)

```rust
use std::collections::BTreeMap;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Size { pub width: u32, pub height: u32 }

/// A rectangle in the stack's own pixels, from the top left as the console shows the stack.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Area { pub x: u32, pub y: u32, pub width: u32, pub height: u32 }

/// Where one stacked sub lay on the reference sub's grid (`turn_deg`, `shift_px`).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Placed { pub rotation_deg: f64, pub shift_px: [f64; 2] }

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FallOff { Bowl, None }

/// The three tone picks; `None` is the rule's value. Two-decimal picks are whole hundredths.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub struct TonePicks {
    pub strength: Option<u32>,          // 50 to 3000
    pub sky_hundredths: Option<u8>,     // 4 to 20; the rule's is 12
    pub colour_hundredths: Option<u8>,  // 0 to 80; the rule's is 0
}

/// Everything one finish asks of a recipe. No path and no text.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct Asked { pub area: Area, pub cut: Option<Area>, pub fall_off: FallOff, pub tone: TonePicks }

/// One printed figure: a label and the numbers of the `layer:` line after it, as printed.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Figure { pub name: String, pub mean: f64, pub median: f64, pub min: f64, pub max: f64,
                    pub mad: Option<f64> }

/// What one engine call printed, in order.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Printed { pub engine_version: String, pub normalised: bool, pub figures: Vec<Figure> }

/// What the checks read, worked from the printed figures. Shares are of the measured area.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Measures {
    pub covered: bool, pub clipped: f64, pub zero_colour: f64, pub sky_share: f64,
    pub fall_off_depth: Option<f64>, pub sky_near_zero: bool,
    pub strength: f64, pub midtone: f64, pub black: f64, pub sky_height: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind { Hard, Warning }

/// One check's verdict. `words` is what the line or the refusal says when `ok` is false.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Verdict { pub check: String, pub kind: Kind, pub ok: bool,
                     pub value: Option<f64>, pub limit: Option<f64>, pub words: String }

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Checked { pub passed: bool, pub verdicts: Vec<Verdict> }

/// The engine as a record names it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EngineId { pub name: String, pub version: String, pub path: String }

/// What is known of a stack before a finish. `record` is `None` for a stack with no stack record.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Saved { pub file: String, pub bytes: u64, pub size: Size, pub nsubs: Option<u32>,
                   pub record: Option<StackRecord> }

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct StackRecord {
    pub target: Option<String>, pub started_at: f64, pub ended_at: Option<f64>,
    pub taken: u32, pub stacked: u32, pub exposure_s: f64, pub sub_exposure_ms: f64,
    pub dropped: BTreeMap<String, u32>, pub placed: Vec<Placed>,
}

/// The console's label rule: ASCII letters, digits and `-`, at least one character.
pub fn is_label(text: &str) -> bool { /* US1 */ }
```

What each field means where the comment does not say:

- `Asked.area` is the measured area; `Asked.cut` is the box when it is not the whole measured
  area, in the **stack's** pixels (not the area's).
- `Figure` numbers are as printed, in counts of 65,535. A value the engine printed as `nan` or
  `-nan` is a NaN.
- `Measures`: `clipped`, `zero_colour` and `sky_share` are shares from 0 to 1; `fall_off_depth` is
  a share and is `None` when the fall-off kind is `none`; `strength` and `midtone` are plain numbers
  (the printed Mean ÷ 65,535); `black` and `sky_height` are the printed Mean, in counts of 65,535.
- `Verdict.value` and `.limit` are in the check's own unit (spec.md, US3's requirements); `words` is empty when
  `ok` is true.
- `Saved.file` is the stack's whole path as text; `bytes` its byte count; `nsubs` the header's
  `NSUBS` when it has one.
- `StackRecord`: `target` is the stack record's label or `None`; `exposure_s` is the whole
  exposure; `sub_exposure_ms` is `reference.exposure_ms`; `dropped` maps each reason to its count
  (only the reasons the record lists); `placed` has one entry for each sub whose outcome is
  `stacked`, in the record's order. A stack record with no `ended_at` (a stack that never ended)
  is read with `ended_at: None`, zeros for `taken`, `stacked`, `exposure_s` and `sub_exposure_ms`,
  and empty `dropped` and `placed`.

JSON of these types is compared in tests as parsed values (`serde_json::Value`), never as bytes:
`serde_json` writes a map's keys sorted in this workspace and a struct's fields in their own
order.

#### `src/verbs/mod.rs` (US1; nobody edits it after)

```rust
pub mod accept; pub mod check; pub mod finish; pub mod look; pub mod make;

/// What a verb is given beside its flags.
#[derive(Debug, Clone)]
pub struct Env {
    pub now_s: f64,                        // Unix seconds, read once by `main` from the system clock
    pub xdg_config_home: Option<PathBuf>,  // `$XDG_CONFIG_HOME` when set and not empty
    pub home: Option<PathBuf>,             // `$HOME` when set and not empty
}

/// What a verb answers: the one JSON object it prints, and its exit status.
#[derive(Debug, Clone, PartialEq)]
pub struct Outcome { pub json: serde_json::Value, pub exit: u8 }

impl Outcome {
    pub fn done(json: serde_json::Value) -> Outcome;      // exit 0
    pub fn failed(json: serde_json::Value) -> Outcome;    // exit 1
    pub fn refused(words: &str) -> Outcome;               // exit 2, the object {"error": words}
}
```

Each verb file holds `pub fn run(args: &<Verb>Args, env: &Env) -> Outcome`. `main` prints
`outcome.json` on standard output as one line and exits with `outcome.exit`. The clock reaches a
verb only through `env.now_s`; no verb reads the system clock.

#### `src/cli.rs` (US1; nobody edits it after)

Built with clap's derive. **Every flag and every positional is optional to the parser, and every
value is text.** The parser itself refuses only an unknown flag, a flag given without its value,
and a missing or unknown verb, in clap's own words on standard error, exit 2. Everything else is
refused by the verb's own story with the JSON object and fixed words (spec.md, that story's
requirements).

```rust
pub struct Cli { pub verb: Verb }
pub enum Verb { Check(CheckArgs), Make(MakeArgs), Finish(FinishArgs), Look(LookArgs), Accept(AcceptArgs) }

pub struct CheckArgs  { pub pictures_dir: Option<String>, pub engine: Option<String>,
                        pub simulate: Option<String> }
pub struct MakeArgs   { pub imaging_dir: Option<String>, pub pictures_dir: Option<String>,
                        pub run: Option<String>, pub new: bool, pub all: bool,
                        pub stack: Option<String>, pub stack_record: Option<String>,
                        pub label: Option<String>, pub deliver: Option<String>,
                        pub simulate: Option<String> }
pub struct FinishArgs { pub id: Option<String>, pub pictures_dir: Option<String>,
                        pub cut: Option<String>,          // --box
                        pub fall_off: Option<String>, pub strength: Option<String>,
                        pub sky: Option<String>, pub colour: Option<String>,
                        pub note: Option<String>, pub from: Option<String>,
                        pub simulate: Option<String> }
pub struct LookArgs   { pub id: Option<String>, pub n: Option<String>,
                        pub pictures_dir: Option<String>, pub at: Vec<String> }
pub struct AcceptArgs { pub id: Option<String>, pub n: Option<String>,
                        pub pictures_dir: Option<String> }
```

- Flags are the field names with `-` for `_` (`--pictures-dir`, `--imaging-dir`, `--stack-record`,
  `--fall-off`), except `cut`, whose flag is `--box`. `id` and `n` are positionals, in that order.
  `--at` may be given more than once.
- Derives beside clap's: `Cli` `Debug`; `Verb` `Debug, Clone, PartialEq, Eq`; each argument
  struct `Debug, Clone, PartialEq, Eq, Default`, so a test builds one with `..Default::default()`.
- `--simulate` takes its look only as `--simulate=LOOK`. Plain `--simulate` is `Some("")`.
- A value that begins with `-` (a negative number) reaches the verb as text.
- `--help` and `--version` are clap's own: text on standard output, exit 0.

#### `src/engine.rs` (US2): the picture engine port. Its types name no program.

```rust
pub trait PictureEngine: Send + Sync {
    fn name(&self) -> &'static str;                                     // "siril" or "simulated"
    fn check(&self, work: &Path) -> Result<EngineCheck, EngineError>;   // found, version, in the series
    fn finish(&self, ask: &FinishAsk) -> Result<Finished, EngineError>; // one call a finish
}
pub struct EngineCheck { pub id: EngineId }
pub struct FinishAsk { pub stack: PathBuf, pub stack_size: Size, pub asked: Asked, pub into: PathBuf }
pub struct Finished  { pub picture: PathBuf, pub small: PathBuf, pub area_small: PathBuf,
                       pub printed: Printed, pub measures: Measures, pub transcript: Transcript }
/// The three kept files of a call: the script as run, what the engine printed, its status.
pub struct Transcript { pub script: PathBuf, pub output: PathBuf, pub exit: PathBuf }

impl FinishAsk {
    /// `<picture folder>/work-<process id>-<n>`: the work folder of this finish.
    pub fn work_dir(&self) -> PathBuf;
    /// `<pictures folder>/failed/<picture id>`: where a failed call's files are kept.
    pub fn failed_dir(&self) -> PathBuf;
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ErrorWord { EngineMissing, EngineSeries, EngineFailed, EngineEnded,
                     EngineWroteNothing, EngineUnreadable, TimedOut }
impl ErrorWord {
    pub fn as_str(self) -> &'static str;      // engine_missing, engine_series, engine_failed, ...
    pub fn sentence(self) -> &'static str;    // its fixed sentence (spec.md, US2)
}
#[derive(Debug, Clone, PartialEq)]
pub struct EngineError { pub word: ErrorWord, pub step: Option<String>, pub detail: Vec<String> }
impl EngineError { pub fn new(word: ErrorWord) -> EngineError;   // no step, no detail
                   pub fn message(&self) -> &'static str; }      // word.sentence()
```

- `FinishAsk.into` is the finish folder `PICTURES/<id>/finishes/<n>`. The **caller** makes it,
  empty, before the call. `work_dir` and `failed_dir` are worked from it alone: the picture folder
  is `into`'s grandparent, `<n>` is `into`'s last part, `<picture id>` the picture folder's last
  part, the pictures folder its parent; the process id is `std::process::id()`.
- `check` is given the work folder to use: `PICTURES/work-<process id>-check`. The caller names it
  and does not make it. Its failed folder is `PICTURES/failed/check` (`work`'s parent joined with
  `failed/check`).
- On success the three pictures and the three transcript files lie in `into`, named `picture.jpg`,
  `small.jpg`, `area.jpg`, `finish.ssf`, `finish.out`, `finish.exit`, and nothing else is there.
- On failure nothing is left in `into` (the caller removes the empty folder), and the failed
  folder holds `finish.ssf`, `finish.out` and `finish.exit` of that call, replacing what was there.
  A failure before `Work::run` is called (the work folder, the link, the stack's byte count) has
  no such files and keeps nothing.
- `EngineError.step` is the engine's own command that failed (`pm`, `load`) when it is known;
  `detail` holds the engine's own lines, whole, without the `log: ` start.

#### `src/siril/run.rs` (US2): one engine call

```rust
pub const CHECK_LIMIT: Duration = Duration::from_secs(120);
pub const FINISH_LIMIT: Duration = Duration::from_secs(900);
pub const POLL: Duration = Duration::from_millis(20);
pub const SUCCESS_LINE: &str = "log: Script execution finished successfully.";
pub const FAILED_LINE: &str = "log: Script execution failed.";

/// A new, empty work folder. Removed, with all it holds, when dropped.
pub struct Work { /* private */ }
impl Work {
    /// Makes the folder. `EngineMissing` when it already exists or cannot be made.
    pub fn new(path: &Path) -> Result<Work, EngineError>;
    pub fn path(&self) -> &Path;
    /// Runs the program once in this folder with `script`, at most `limit` long. `Ok` only when it
    /// ended by itself with status 0 and printed the success line and not the failed line.
    pub fn run(&self, program: &Path, script: &str, limit: Duration) -> Result<Ran, EngineError>;
    /// Copies `finish.ssf`, `finish.out` and `finish.exit` into `dir` (made when missing),
    /// replacing what is there.
    pub fn keep(&self, dir: &Path) -> std::io::Result<Transcript>;
}
/// What a call that passed `run`'s tests printed.
pub struct Ran { pub output: String }
```

§ The engine rules has the rules `run` follows. `run` writes `finish.ssf`, `settings.ini`, `finish.out`,
`finish.err` and `finish.exit` in the work folder whatever the ending, so `keep` works after a
failed `run` too. US8 puts the link `stack.fits` into `work.path()` before `run`.

#### `src/siril/read.rs` (US5): the printed lines

```rust
/// One thing the engine printed that the adapter reads. Lines that are none of these are skipped.
#[derive(Debug, Clone, PartialEq)]
pub enum Block {
    Version(String),                                   // "1.4.5"
    Normalised,                                        // the stack was divided by 65,535 on load
    Read  { file: String, layers: u32, size: Size, bits: u32 },     // a `Reading FITS` line
    Saved { file: String, quality: u32, layers: u32, size: Size },  // a `Saving JPG` line
    Running(String),                                   // the command of a `Running command:` line
    Figure(Figure),                                    // a label line and the `layer:` line after it
    MissingFigure(String),                             // a label whose `layer:` line never came
    ErrorLine(String),                                 // an `Error in line` line, whole, without `log: `
    Succeeded,                                         // the text of SUCCESS_LINE
    Failed,                                            // the text of FAILED_LINE
}
/// Reads the engine's whole output into blocks, in order. Never fails.
pub fn read(output: &str) -> Vec<Block>;
```

Only whole lines that start with `log: ` are read. The lines, with what is taken, each worded as
run 2 printed it for a script of bare names (the captures `finish-ok`, `finish-small-ok` and
`finish-small-picked` hold every one):

| Line as printed | Block |
|---|---|
| `log: Welcome to siril 1.4.5 for linux (x86_64) - CLI` | `Version("1.4.5")`: the word after `siril ` |
| `log: Normalizing input data to our float range [0, 1]` | `Normalised` |
| `log: Reading FITS: file stack.fits, 3 layer(s), 384x256 pixels, 32 bits` | `Read { file: "stack.fits", layers: 3, size: 384 × 256, bits: 32 }` |
| `log: Saving JPG: file area.jpg, quality=92%, 3 layer(s), 368x240 pixels` | `Saved { file: "area.jpg", quality: 92, layers: 3, size: 368 × 240 }` |
| `log: Running command: crop` | `Running("crop")` |
| `log: # FIGURE sky` then, before the next label line or end line, `log: B&W layer: Mean: 1716.7, Median: 1716.9, Sigma: 13.9, Min: 0.0, Max: 1750.2, bgnoise: 2.5, avgDev: 11.4, MAD: 10.0, sqrt(BWMV): 14.4` | `Figure { name: "sky", mean: 1716.7, median: 1716.9, min: 0.0, max: 1750.2, mad: Some(10.0) }` |
| the same label with no `layer:` line before the next label line or end line | `MissingFigure("sky")` |
| `log: Error in line 9 ('pm'): invalid arguments.` | `ErrorLine("Error in line 9 ('pm'): invalid arguments.")` |
| the two end lines | `Succeeded`, `Failed` |

A `file` holds the name as printed; when the engine prints a whole path, only its last part is
kept. A `layer:` line with no label before it gives no block. `Sigma`, `bgnoise`, `avgDev` and
`sqrt(BWMV)` are never read. A plain `stat` line has no `MAD`: `mad` is `None`. `read.rs` holds
the two end lines' text as private constants of its own: US5 does not come after US2, whose
`siril/run.rs` holds `SUCCESS_LINE` and `FAILED_LINE`.

What run 2 showed about these lines:

- The engine echoes each label line as `log: # FIGURE <name>`, directly before `log: Running
  command: stat`. It echoes the script's first comment line too (`log: # finished-picture recipe
  r1`); that line is not a label and gives no block.
- **Every number of a `layer:` line may carry a minus sign**, and the reader takes it: on a
  made-up stack with its sky under zero `black` printed `Mean: -78.0` and `sky` printed
  `Mean: -15.5, Median: -14.7, ..., Min: -32.7`. A value printed as `nan` or `-nan` is a NaN.
- A `stat` that fails prints `log: Statistics computation failed for channel 0 (all nil?).` and no
  `layer:` line, and the script goes on: its label gives `MissingFigure`.
- `stat` leaves pixels at exactly 0 out of `Mean` and `Median` but counts them in `Min`. So the
  `Min` of `sky` and `zero_skip`, whose pictures hold zeros, says nothing of the sky: both printed
  `Min: 0.0` on all five real stacks. Recipe `r1` reads `Min` of the fall-off figures only.

#### `src/siril/recipe.rs` (US6): recipe `r1`

```rust
pub const ID: &str = "r1";
/// The whole script of one finish, as § Recipe `r1` pins it. Ends with a newline.
pub fn script(asked: &Asked) -> String;
/// The names of the figures that script prints, in order.
pub fn figure_names(asked: &Asked) -> Vec<&'static str>;
/// The first line of every finish script of this recipe: `# finished-picture recipe r1`.
pub const FIRST_LINE: &str = "# finished-picture recipe r1";
/// The script of a `check` call: three lines and no comment line, `requires 1.4.0`, `set32bits`
/// and `setext fit` (the capture `check-ok`'s script, byte for byte).
pub fn check_script() -> String;
/// Why printed figures could not be made into measures; the sentence names the figure.
#[derive(Debug, Clone, PartialEq)]
pub struct Unreadable(pub String);
/// The measures, from the printed figures of a finish of `asked` on a stack of size `stack`.
pub fn measures(printed: &Printed, asked: &Asked, stack: Size) -> Result<Measures, Unreadable>;
```

`script` trusts its `Asked`: it checks no bound (US12 does) and prints every number itself from
whole numbers. `measures` follows spec.md, US6's requirements.

#### `src/checks.rs` (US3)

```rust
/// A decoded picture: 8-bit red, green, blue for each pixel, row by row from the top.
#[derive(Debug, Clone, PartialEq)]
pub struct Rgb { pub size: Size, pub bytes: Vec<u8> }
/// Decodes a whole JPEG file. `Err` says why it could not be decoded.
pub fn decode(path: &Path) -> Result<Rgb, String>;
/// Saves a picture as a JPEG at a quality from 1 to 100.
pub fn encode(rgb: &Rgb, quality: u8, path: &Path) -> Result<(), String>;

pub const SMALL_LONG_SIDE: u32 = 2000;
/// The size a picture of size `full` has as a small picture: `full` itself when its long side is
/// 2,000 or less; else 2,000 on the long side and `round(short × 2000 ÷ long)` on the short.
pub fn small_size(full: Size) -> Size;
/// Whether `got` is a legal small picture of `full`: the long side as `small_size` gives it, the
/// short side within 1 px of it.
pub fn is_small_of(full: Size, got: Size) -> bool;

/// What the checks are given.
pub struct CheckInput<'a> {
    pub picture: &'a Path, pub small: &'a Path, pub area: &'a Path,   // the three saved pictures
    pub asked: &'a Asked, pub measures: &'a Measures,
    pub coverage_known: bool,                                         // false with no stack record
}
/// Every check, in its fixed order (spec.md, US3's requirements). `Err` when a picture cannot be decoded.
pub fn check(input: &CheckInput<'_>) -> Result<Checked, String>;
```

The box's size is `asked.cut`'s when there is one, else `asked.area`'s. The sky asked is
`asked.tone.sky_hundredths` ÷ 100, or 0.12. The constants are in § Constants.

#### `src/cover.rs` (US4)

```rust
/// Why a stack or a picked box is refused; `words()` gives its fixed words (spec.md).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CoverRefusal { TooLittle, Outside, Shape, TooSmall }
impl CoverRefusal { pub fn words(self) -> &'static str; }
/// The measured area of a stack of size `stack`. `placed` is every stacked sub's rotation and
/// shift, or `None` for a stack with no stack record (then the whole stack less the margin).
pub fn measured_area(stack: Size, placed: Option<&[Placed]>) -> Result<Area, CoverRefusal>;
/// A picked box against its bounds: inside `area`, of the stack's shape, large enough.
pub fn check_cut(stack: Size, area: Area, cut: Area) -> Result<(), CoverRefusal>;
```

#### `src/saved.rs` (US14)

```rust
/// Why a stack is refused; `words()` gives its fixed words (spec.md).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SavedRefusal { Unreadable, NotAStack, RowOrder, WrongLength, TooSmall,
                        NoStackRecord, RecordUnreadable, AnotherStack }
impl SavedRefusal { pub fn words(self) -> &'static str; }
/// A run folder's `stack.fits` and `stack.json`. A missing `stack.json` is `NoStackRecord`.
pub fn read_run(run_dir: &Path) -> Result<Saved, SavedRefusal>;
/// A stack file and, when one is given, a stack record.
pub fn read_stack(file: &Path, record: Option<&Path>) -> Result<Saved, SavedRefusal>;
/// A stack record alone (for the word list and the night rule of `make --new`).
pub fn read_record(path: &Path) -> Result<StackRecord, SavedRefusal>;
```

Only the header blocks of the stack file are read, never a sample. The tests, in this order, each
with its refusal: the file opens and its header ends (`Unreadable`); `BITPIX` −32, `NAXIS` 3,
`NAXIS3` 3 (`NotAStack`); `ROWORDER` is `TOP-DOWN` (`RowOrder`); the file's byte count is what the
header promises: the header's blocks plus `NAXIS1 × NAXIS2 × 3 × 4` bytes rounded up to a whole
2,880 (`WrongLength`); the shorter side is 208 px or more (`TooSmall`); then the stack record
parses and holds what `StackRecord` needs (`RecordUnreadable`); its `stacked` equals `NSUBS` and
its `reference.width` and `reference.height` equal `NAXIS1` and `NAXIS2` (`AnotherStack`). With no
stack record `NSUBS` is read when present and not needed. A stack record path with no file is
`NoStackRecord` (for `read_record` too); a record whose stacked entries are not `stacked` in
number is `RecordUnreadable`; a header with no `NSUBS`, or a record with no `ended_at`, read
together with a stack is `AnotherStack`.

#### `src/record.rs` (US9)

The names other stories call (spec.md, US9's requirements, say what each field holds):

```rust
pub const PICTURE_FORMAT: &str = "finished-picture/1";
pub const RECIPE_FORMAT: &str = "finished-picture-recipe/1";
pub const CHECKS_FORMAT: &str = "finished-picture-checks/1";

pub enum SourceKind { Run, Stack, File }     // serde snake_case: "run", "stack", "file"
pub enum By { Rule, Pick }                   // "rule", "pick"
pub enum State { Accepted, NotAccepted }     // "accepted", "not_accepted"
pub struct Source { pub kind: SourceKind, pub run: Option<String>, pub file: String, pub bytes: u64,
                    pub target: Option<String>, pub taken: Option<u32>, pub stacked: Option<u32>,
                    pub exposure_s: Option<f64>, pub sub_exposure_ms: Option<f64>,
                    pub dropped: BTreeMap<String, u32> }
pub struct Measured { pub area: Area, pub area_share: f64 }
pub struct FinishEntry { pub n: u32, pub made_at: f64, pub made_utc: String, pub by: By,
                         pub note: String, pub passed: bool, pub failed: Vec<String>,
                         pub warnings: Vec<String> }
pub struct PictureRecord { pub format: String, pub program: String, pub id: String,
                           pub made_at: f64, pub made_utc: String, pub deliver_dir: Option<String>,
                           pub engine: EngineId, pub recipe: String, pub source: Source,
                           pub measured: Measured, pub finishes: Vec<FinishEntry>,
                           pub failed_calls: u32, pub accepted: Option<u32>, pub state: State,
                           pub line: String, pub warnings: Vec<String>, pub calibration: String }
pub struct RecipeRecord { pub format: String, pub n: u32, pub made_at: f64, pub made_utc: String,
                          pub asked: Asked, pub printed: Printed, pub measures: Measures,
                          pub engine: EngineId, pub recipe: String, pub by: By, pub note: String }

/// `2026-01-16T02:00:00Z` for 1,768,528,800: UTC to the second, by the crate's own routine.
pub fn utc(seconds: f64) -> String;
/// The source part of a record, from what was read of the stack.
pub fn source(saved: &Saved, kind: SourceKind, run: Option<&str>) -> Source;
/// A new picture's record, with no finish yet: `state` not accepted, `accepted` none, `line` empty.
pub fn new_picture(id: &str, now_s: f64, engine: &EngineId, recipe: &str, source: Source,
                   measured: Measured, deliver_dir: Option<&str>) -> PictureRecord;
/// The picture's one line, from the record alone.
pub fn line(record: &PictureRecord) -> String;
/// `PICTURES/<id>`, and `<picture folder>/finishes/<n>`.
pub fn picture_dir(pictures: &Path, id: &str) -> PathBuf;
pub fn finish_dir(picture_dir: &Path, n: u32) -> PathBuf;
/// Writes `picture.json` into the picture folder: under another name, then renamed into place.
pub fn write_picture(picture_dir: &Path, record: &PictureRecord) -> std::io::Result<()>;
/// Reads it back. `Ok(None)` when the folder holds none; `Err` when it cannot be parsed.
pub fn read_picture(picture_dir: &Path) -> Result<Option<PictureRecord>, String>;
/// Writes `recipe.json` and `checks.json` into a finish folder; reads them back.
pub fn write_finish(finish_dir: &Path, recipe: &RecipeRecord, checked: &Checked) -> std::io::Result<()>;
pub fn read_recipe(finish_dir: &Path) -> Result<RecipeRecord, String>;
pub fn read_checks(finish_dir: &Path) -> Result<Checked, String>;
```

All the structs derive `Debug, Clone, PartialEq, Serialize, Deserialize`. `program` is
`finished-picture ` followed by the crate's version (`env!("CARGO_PKG_VERSION")`). `calibration`
is `not recorded`. US9 does not know the recipe's id: callers pass `finished_picture::siril::recipe::ID`.

#### `src/simulated.rs` (US7)

```rust
pub struct Simulated { /* private */ }
impl Simulated {
    /// The simulated engine with a look; `""` is the plain painter. `Err` holds
    /// `no such simulated look`.
    pub fn new(look: &str) -> Result<Simulated, String>;
}
impl PictureEngine for Simulated { /* name() is "simulated" */ }
/// Every look, in order (spec.md, US7's requirements).
pub const LOOKS: [&str; 17] = [/* ten looks, then the seven error words */];
```

#### `src/siril/mod.rs` (US8)

```rust
pub struct Siril { /* private */ }
impl Siril {
    pub fn new(program: PathBuf) -> Siril;                               // CHECK_LIMIT, FINISH_LIMIT
    pub fn with_limits(self, check: Duration, finish: Duration) -> Siril; // a test shortens them
}
impl PictureEngine for Siril { /* name() is "siril" */ }
/// Whether a version text is in the series: `1.4.Z` with Z 5 or more.
pub fn in_series(version: &str) -> bool;
/// The printed lines of a finish judged by rule 12 and made into measures (US8's own tests).
pub fn read_finish(output: &str, ask: &FinishAsk) -> Result<(Printed, Measures), EngineError>;
```

#### `src/kept.rs` (US15)

```rust
pub const ENGINE_FORMAT: &str = "finished-picture-engine/1";
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Kept { pub format: String, pub path: String, pub name: String, pub version: String,
                  pub checked_utc: String }
/// `$XDG_CONFIG_HOME/finished-picture/engine.json`, else `$HOME/.config/finished-picture/engine.json`;
/// `None` when neither is set.
pub fn engine_file(env: &Env) -> Option<PathBuf>;
pub fn read(env: &Env) -> Result<Option<Kept>, String>;
/// Writes it under another name and renames it into place, making the folder when missing.
pub fn write(env: &Env, kept: &Kept) -> std::io::Result<()>;
/// The engine a verb gets: the simulated one when `simulate` is `Some(look)`, else the kept one.
/// `Err` holds the refusal's words.
pub fn engine_for(env: &Env, simulate: Option<&str>) -> Result<Box<dyn PictureEngine>, String>;
```

#### `src/hold.rs` (US15)

```rust
/// The one writer of a pictures folder. It holds `PICTURES/writing` until it is dropped or the
/// process ends.
pub struct Hold { /* private */ }
/// Takes the hold, making the pictures folder when missing. `Err` holds the refusal's words:
/// `another finished-picture is writing in this pictures folder`, or
/// `the pictures folder cannot be written`.
pub fn take(pictures: &Path) -> Result<Hold, String>;
/// Removes what a killed verb left: every `work-*` folder, every picture folder with no
/// `picture.json`, every finish folder its `picture.json` does not list. `failed/` stays.
pub fn clear_leftovers(pictures: &Path) -> std::io::Result<()>;
```

Every verb takes the hold once its own flag and id rules pass, and clears the leftovers next,
before anything in the pictures folder is read. `writing` is an empty file that stays: the hold
is the operating system's hold on that open file (`File::try_lock`), ended when the `Hold` is
dropped or the process ends.

#### `src/verbs/make.rs` (US10; US11 adds, and changes none of these)

```rust
/// One finish of a picture. `engine_path` is the path the records name the engine by: the kept
/// engine's `path`, or the empty text for the simulated engine. Nothing starts a program from it.
pub struct FinishOrder<'a> {
    pub engine: &'a dyn PictureEngine, pub engine_path: &'a str, pub picture_dir: &'a Path,
    pub n: u32, pub saved: &'a Saved, pub asked: Asked, pub by: By, pub note: &'a str,
    pub now_s: f64, pub coverage_known: bool, pub must_normalise: bool,
}
/// Makes finish `n`: the finish folder, one engine call, the checks, `recipe.json` and
/// `checks.json`. Answers the finish's entry for `picture.json`; writes no `picture.json`.
/// On an engine error the finish folder is gone and the failed folder holds the call's files.
/// `saved` gives the stack's path and size; `coverage_known` is false only for a picture whose
/// source kind is `file`. `must_normalise` is true only for the source kind `run`: a run's own
/// stack is in camera counts, so a call whose `Printed.normalised` is false is then an
/// `engine_unreadable` error like any other failed call (its files go to the failed folder).
pub fn finish_once(order: &FinishOrder<'_>) -> Result<FinishEntry, EngineError>;

/// What `make` is asked for one stack. `engine_path` is the `path` of the id the gate's check
/// answered, as `FinishOrder`'s.
pub struct MakeOrder<'a> {
    pub engine: &'a dyn PictureEngine, pub engine_path: &'a str, pub pictures: &'a Path,
    pub id: &'a str, pub saved: &'a Saved, pub kind: SourceKind, pub run: Option<&'a str>,
    pub deliver: Option<&'a Path>, pub now_s: f64,
}
/// Steps 3 to 7 for one stack whose header and stack record are read: the measured area, finish 1
/// by the rule, the records, accept and deliver. Answers that picture's entry of the `pictures`
/// list: the word `made`, `not accepted`, `engine failed` or `refused`.
pub fn make_one(order: &MakeOrder<'_>) -> serde_json::Value;
```

#### `src/deliver.rs` (US9; US10 and US12 call it)

```rust
/// Makes finish `n` the finished picture: copies its `picture.jpg` to `<id>.jpg` in the picture
/// folder, sets `accepted`, `state`, `warnings` and `line` in `record`, and, when the record names
/// a delivery folder, delivers. Writes no `picture.json`. Answers the delivered files.
pub fn accept(picture_dir: &Path, record: &mut PictureRecord, n: u32) -> std::io::Result<Vec<PathBuf>>;
/// Delivers a rule's finish that failed a check as `<id>-not-accepted.jpg`. Answers that file.
pub fn deliver_not_accepted(deliver: &Path, id: &str, small: &Path) -> std::io::Result<PathBuf>;
```

§ What is saved has the delivery's names; every delivered file is written as `<name>.part`
and renamed.

#### `src/new.rs` (US11)

```rust
/// The words `make --new` gives a run folder, in the order they are tried.
pub const WORDS: [&str; 10] = ["already made", "refused", "no stack", "not ended", "older night",
                               "too few subs", "planet", "engine failed", "not accepted", "made"];
pub const NIGHT_GAP_S: f64 = 28_800.0;
pub const MIN_SUBS: u32 = 20;
pub const PLANETS: [&str; 7] = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
```

#### `src/choose.rs` (US12)

```rust
pub const MAX_FINISHES: u32 = 8;
pub const MAX_FAILED_CALLS: u32 = 8;
pub const MAX_PARTS: u32 = 6;
pub const PART_PX: u32 = 1000;
pub const PART_QUALITY: u8 = 92;
pub const NOTE_MAX_CHARS: usize = 200;
pub const STRENGTH_MIN: u32 = 50;   pub const STRENGTH_MAX: u32 = 3000;
pub const SKY_MIN_HUNDREDTHS: u8 = 4;   pub const SKY_MAX_HUNDREDTHS: u8 = 20;
pub const COLOUR_MAX_HUNDREDTHS: u8 = 80;
```

US13's words test reads these and `new::WORDS` and holds the guide's bounds table to them.

#### `tests/picture/support.rs` (US1; nobody edits it after)

```rust
pub const T: f64 = 1_768_528_800.0;                       // 2026-01-16 02:00:00 UTC
pub const SMALL: Size = Size { width: 384, height: 256 };
pub const SMALL_AREA: Area = Area { x: 8, y: 8, width: 368, height: 240 };
pub const RUN_ID: &str = "2026-01-16T02-00-00Z-M42";

/// A scratch folder, removed when dropped.
pub fn scratch() -> tempfile::TempDir;
/// One 80-byte header card: the keyword padded to 8, `= `, the value right-aligned to 20.
pub fn card(keyword: &str, value: &str) -> Vec<u8>;
/// The bytes of a test stack: a header (SIMPLE, BITPIX -32, NAXIS 3, NAXIS1, NAXIS2, NAXIS3 3,
/// ROWORDER 'TOP-DOWN', NSUBS when given, END) padded to 2,880 bytes, then zeros for
/// width × height × 3 samples of 4 bytes, padded to a whole 2,880.
pub fn stack_bytes(size: Size, nsubs: Option<u32>) -> Vec<u8>;
pub fn write_stack(path: &Path, size: Size, nsubs: Option<u32>);

/// What a test stack record holds.
#[derive(Debug, Clone)]
pub struct RecordSpec {
    pub id: String, pub target: Option<String>, pub started_at: f64, pub ended_at: Option<f64>,
    pub size: Size, pub sub_exposure_ms: f64, pub placed: Vec<Placed>,
    pub dropped: Vec<(String, u32)>,
}
impl RecordSpec {
    /// The small run: id `RUN_ID`, target `M42`, started at `T`, ended at `T + 5 × subs + 60`,
    /// size `SMALL`, subs of 5,000 ms, `subs` subs each at rotation 0 and shift [0, 0], none dropped.
    pub fn small(subs: u32) -> RecordSpec;
}
/// A stack record in the console's format (`finder-stack/1`), with only the keys the reader
/// needs: `taken` is the placed subs plus the dropped ones, `stacked` the placed ones,
/// `exposure_s` their count × the sub's seconds, `reference` with `width`, `height` and
/// `exposure_ms`, one `subs` entry for each placed sub with `outcome` `stacked`, `turn_deg` and
/// `shift_px`, then one for each dropped sub with its
/// reason. With `ended_at` `None` only `format`, `finder`, `id`, `started_at` and `target`.
pub fn stack_record_json(spec: &RecordSpec) -> serde_json::Value;
pub fn write_stack_record(path: &Path, spec: &RecordSpec);
/// Writes `runs/<id>/stack.fits` (with `NSUBS` the placed count) and `runs/<id>/stack.json` under
/// an imaging folder. Answers the run folder.
pub fn write_run(imaging: &Path, spec: &RecordSpec) -> PathBuf;

/// What the built program answered.
#[derive(Debug)]
pub struct Answer { pub status: i32, pub json: serde_json::Value, pub stdout: String, pub stderr: String }
/// Runs the built `finished-picture` with `XDG_CONFIG_HOME` set to `config`, `HOME` removed and
/// the given arguments. `json` is standard output parsed, or `Value::Null` when it is not JSON.
pub fn run(config: &Path, args: &[&str]) -> Answer;
/// Every file under `dir`, by its path from `dir`, with its length and a hash of its bytes.
pub fn hash_tree(dir: &Path) -> BTreeMap<String, (u64, u64)>;
/// A committed capture's file (`script.ssf`, `stdout.txt` or `exit-code.txt`) as text, and the
/// captures' index (`captures.json`) parsed. Read from `fixtures/finished-picture/siril/`.
pub fn capture(case: &str, file: &str) -> String;
pub fn captures() -> serde_json::Value;
```

#### `tests/picture/engine_call.rs` (US2): the stub program, used by US2, US8 and US15

```rust
/// What the stub program does when it is started.
pub struct Stub { pub stdout: String, pub status: i32, pub files: Vec<(String, Vec<u8>)>,
                  pub sleep_s: u32, pub kill_self: bool }
/// Writes the stub program (a shell script) and what it needs into `dir`; answers its path.
pub fn stub_engine(dir: &Path, stub: &Stub) -> PathBuf;
```

Started as the engine is, the stub: first, when `sleep_s` is over 0, writes its process id to
`dir/pid`; writes its arguments one a line to `dir/args`, its environment to `dir/env`, its
working folder to `dir/cwd`, and `closed` or `open` to `dir/stdin` (whether standard input gave
end of file at once); copies the file after `-s` to `dir/script.ssf` and the file after `-i` to
`dir/settings.ini`; lists the work folder (the folder after `-d`) as it found it to `dir/found`,
a link as `<name> -> <its target>`; sleeps `sleep_s` seconds; copies each of `files` into the work
folder under its name, through a link of that name; prints `stdout`; then ends with `status`, or
kills itself with `KILL` when `kill_self` is true. US8 and US15 call it as
`crate::engine_call::stub_engine`.

#### `tests/picture/paint.rs` (US3): the test painter

```rust
/// A picture of one colour, with blocks painted over it; each block is (x, y, width, height, rgb).
pub fn painted(size: Size, ground: [u8; 3], blocks: &[(u32, u32, u32, u32, [u8; 3])]) -> Rgb;
/// Paints and saves it as a JPEG at quality 95.
pub fn save(path: &Path, size: Size, ground: [u8; 3], blocks: &[(u32, u32, u32, u32, [u8; 3])]);
```

Blocks sit on a 16 px grid so the encoder does not smear their edges. `Rgb` is
`finished_picture::checks::Rgb`.

### The crate and its shared files (US1): `crates/finished-picture/src/lib.rs`

- `Cli` takes `#[command(name = "finished-picture", version, about)]`, as
  `crates/database-generation/src/main.rs:23` derives its parser. Every flag that takes a value
  carries `allow_hyphen_values = true`; `id` and `n` carry `allow_negative_numbers = true`;
  `simulate` is `#[arg(long, num_args = 0..=1, require_equals = true, default_missing_value = "")]`.
- `main` matches `cli.verb` and calls `verbs::<verb>::run(args, &env)`; it prints with
  `println!("{}", outcome.json)` and returns `ExitCode::from(outcome.exit)`.
- The label rule is the one `crates/finder/src/imaging/stack/service.rs:46-50` makes run ids by.
- `support::hash_tree` walks folders (a link is not followed into a folder) and hashes each
  file's bytes with `std::hash::DefaultHasher`; its keys use `/`. `support::capture` reads
  `env!("CARGO_MANIFEST_DIR")` joined with `../../fixtures/finished-picture/siril/<case>/<file>`.
  `support::run` closes standard input.
- `Cargo.lock`: run `cargo check -p finished-picture --offline` once, without `--locked`; keep
  only the new package block, then run the gates with `--locked`.
- US1 sits near the size line: clap's help is each verb's one-line `about`, with no help text on
  a flag (so no doc comment on a field of `Cli`, `Verb` or an argument struct), and each
  `support.rs` helper has a one-line doc comment (this plan holds the long form). The crate's
  README is US2's and the glossary's entries US13's.

### One engine call (US2): `crates/finished-picture/src/siril/run.rs`

`Work::new`: `create_dir_all` of the parent, then `create_dir`, which refuses an existing folder
by itself. `Work::run`, in order: write `finish.ssf` and `settings.ini`; `File::create` both
output files; start the program as `crates/finder/src/imaging/astap.rs:295-303` does, adding
`.current_dir`, `.env("LC_ALL", "C")` and `.env("PIP_NO_INDEX", "1")`; a start error writes `not
started` and answers `engine_missing`; then the loop of `crates/finder/src/imaging/astap.rs:305-319`
with `POLL` (an `Err` from `try_wait` is met as the limit is met: kill, wait, `signal`,
`engine_ended`); write `finish.exit`; read `finish.out` as bytes into `String::from_utf8_lossy`
and take whole lines with `split_inclusive('\n')`, keeping only pieces that end in `\n`; then
§ The engine rules, rules 7 to 9.

The stub follows `crates/finder/tests/console/imaging_astap.rs:62-91`. `stub_engine` writes
`reply.out`, `files/<name>` and this program, a `const` text with `@SLEEP@`, `@KILL@` (`yes` or
`no`) and `@STATUS@` put in by `str::replace`. It writes its process id first, so a short limit
always finds it:

```text
#!/bin/sh
dir=${0%/*}
[ @SLEEP@ -gt 0 ] && echo $$ > "$dir/pid"
: > "$dir/args"; s=; i=; d=
for a in "$@"; do printf '%s\n' "$a" >> "$dir/args"; done
while [ $# -gt 0 ]; do case $1 in -s) s=$2;; -i) i=$2;; -d) d=$2;; esac; shift; done
env > "$dir/env"; pwd -P > "$dir/cwd"
if read -r _; then echo open; else echo closed; fi > "$dir/stdin"
[ -n "$s" ] && cp "$s" "$dir/script.ssf"
[ -n "$i" ] && cp "$i" "$dir/settings.ini"
: > "$dir/found"
for f in "$d"/*; do
  [ -e "$f" ] || [ -L "$f" ] || continue
  if [ -L "$f" ]; then printf '%s -> %s\n' "${f##*/}" "$(readlink "$f")"
  else printf '%s\n' "${f##*/}"; fi >> "$dir/found"
done
[ @SLEEP@ -gt 0 ] && sleep @SLEEP@
for f in "$dir"/files/*; do [ -e "$f" ] && cat "$f" > "$d/${f##*/}"; done
cat "$dir/reply.out"
[ @KILL@ = yes ] && kill -KILL $$
exit @STATUS@
```

The time-limit test first asserts that `/proc/self` exists, as
`crates/finder/tests/console/imaging_astap.rs:635-638` does. Each test uses its own scratch
folder for the stub and for the work folder.

The time-limit tests (US2-S9, US8-S12) give a limit of 2 s and a stub that sleeps 200 s: long
enough that the stub has written its process id while many tests run at once, and still a
hundred times shorter than the sleep. The crate's `README.md` (FR-030) is this story's, since its
code first starts the engine; its test in `tests/picture/words.rs` folds every run of white space
into one space, as `crates/finder/tests/console/pairing_docs.rs:8-17` does. US13 appends to both
files later.

### The checks (US3): `crates/finished-picture/src/checks.rs`

- **Decode**: `std::fs::read`, then `image::load_from_memory_with_format(&bytes,
  image::ImageFormat::Jpeg)` and `to_rgb8()`, as `crates/simulator/tests/node.rs:153-154`
  decodes a JPEG. Every error becomes `format!("{}: {e}", path.display())`.
- **Encode**: `JpegEncoder::new_with_quality(writer, quality).write_image(bytes, w, h,
  ExtendedColorType::Rgb8)` with `image::ImageEncoder` in scope, as
  `crates/finder/src/imaging/preview.rs:179-185`, into a `BufWriter` on `File::create(path)`.
  That encoder keeps all three colours at full resolution, so a block of one colour whose edges
  lie on an 8 px grid decodes within a level or two of its paint: the painter's grid is 16 px.
- **`check`, in order**: decode the three pictures (FR-033); work the box's size, the sky asked
  and the level asked (FR-034); `size`; `covered`; one pass over `picture.jpg` counting the
  pixels for `black`, `zero_colour_jpeg` and `white`; the tiles of `area.jpg` once (FR-035):
  each tile's three medians, its brightness, a stable sort of the tile indices by brightness
  (`sort_by` with `total_cmp` keeps ties in row order), the dark and middle levels; the four
  corner boxes; then the verdicts read from the input alone. Push the verdicts in FR-033's
  order; `passed` last.
- **One median helper**: sort a `Vec<f64>`, take the middle value, or the mean of the two
  middle values for an even count. Use it for tile medians, dark and middle levels and corner
  boxes. Round with `f64::round` (a half away from zero) for nx, ny, `small_size` and the
  `corners` words; print `colour_lost`'s share with `format!("{:.1}", value * 100.0)`.
- **Left out on purpose**: no check reads `small.jpg` beyond its size; no check reads a printed
  figure except through `Measures`; no limit moves with the sky asked except `toned`'s (run 2:
  `corners` keeps 26 at every sky); the earlier designs' `not_measured`, a `little_sky` read
  from the JPEG and `uneven_sky` are gone: read on real pictures, they separated nothing.
- **Tests**: every picture is painted with `crate::paint::save` in `crate::support::scratch()`.
  One helper in the test file answers the plain input of US3-S1, so each scenario changes one
  thing. Expected numbers are the scenarios' literals.
- **Cargo**: add the `image` line (FR-044), run `cargo check -p finished-picture --offline`
  once (no `--locked`), check that the lock file's only change is `"image",` in the
  `finished-picture` block, then run the gates with `--locked`.

### The cover map and the box (US4): `crates/finished-picture/src/cover.rs`

```rust
pub const CELL_PX: u32 = 16;
pub const COVER_SHARE: f64 = 0.9;            // applied as 10 × count ≥ 9 × subs (FR-049)
pub const MARGIN_PX: u32 = 8;
pub const MIN_AREA_SHARE: f64 = 0.0625;      // applied as 16 × w × h ≥ W × H (FR-052, FR-053)
pub const MIN_AREA_SHORT_SIDE_PX: u32 = 192;
pub const SHAPE_TOLERANCE: f64 = 0.02;       // applied as 50 × |w × H − W × h| ≤ W × h (FR-053)
```

- The geometry is the console's own. Its placing map takes a reference-grid point p to `m·p + t`
  in the sub (`crates/finder/src/imaging/stack.rs:194`); `turn_deg` is that map's angle
  (`crates/finder/src/imaging/stack.rs:258-263`) and `shift_px` its `centre_shift`
  (`crates/finder/src/imaging/stack.rs:270-283`), recorded at
  `crates/finder/src/imaging/stack/service.rs:1455-1458`. For a rigid map that is FR-048's u and
  v. Subs share the reference sub's size, which is the stack's. The sign was checked on a real
  stack while the design was made: where the map says fewer subs reach, the stack's noise rises
  as 1 ÷ √count (correlation +0.78; −0.03 with the rotation mirrored).
- Steps: count, for every cell, the subs that reach its centre; mark the kept cells (FR-049);
  build a summed-area table of kept cells so that each block test is four lookups; scan bw
  downward and, for each bw, every place, keeping the nearest by `(d², y0, x0)` (FR-050).
- Work every bound in whole numbers, as FR-049, FR-052 and FR-053 write them, never as a ratio
  in floating point: at the edge US4-S8 pins, `(306 ÷ 200) ÷ (384 ÷ 256) − 1` is
  0.020000000000000018 in `f64` and would refuse a box the whole-number test passes.
  `f64::round` rounds a half away from zero; no scenario sits on a half.
- Left out: the map is never saved; a cell is reached or not by its centre alone; a picked box
  never reaches outside the measured area (N6). `make` (US10) calls `measured_area`; `finish`
  (US12) calls `check_cut` after its own checks of the box's text.
- Worked by the spec's second route on the real stack records: 78 % of the field on the 201-sub
  run, `Area { x: 296, y: 248, width: 4368, height: 2896 }` of 4,944 × 3,284 (the area run 2
  ran), 85 % on the run of 0.5 s subs, 95 % and 97 % on the two short runs.

### The printed lines (US5): `crates/finished-picture/src/siril/read.rs`

One pass over `output.split('\n')` with the last piece dropped: it is the text after the last line
feed, empty when the output ends with one, torn when not. Do not use `str::lines()`, which hands
back that last piece too. Keep `label: Option<String>`. For a line that starts with `log: `, try in
this order: a label line; a `log: B&W layer: ` line; an end line; then the one-line forms of FR-063
to FR-065. Close an open label as FR-066 to FR-068 say; push its `MissingFigure` before the
closing line's own block. After the loop, a label still open pushes `MissingFigure`.

- Read the two shapes of FR-064 from the right with `rest.rsplitn(4, ", ")`, so a file name that
  holds `, ` still reads whole. Strip ` layer(s)` and ` pixels`, split the size at `x`, parse
  with `u32::from_str`. Any part that does not fit means no block, never a panic.
- Numbers: `str::parse::<f64>` on the value as printed, no trim. Rust's float grammar takes a sign
  before `nan`, so `-nan` reads as a NaN.
- Private `const SUCCESS: &str = "log: Script execution finished successfully.";` and `FAILED`:
  the same text as US2's `SUCCESS_LINE` and `FAILED_LINE`, which this story must not import.

Tests (`engine_lines.rs`):

- Read captures with `crate::support::capture(case, "stdout.txt")` and the index with
  `crate::support::captures()`. Scenario 10 walks the folder itself from
  `Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/finished-picture/siril")`, as
  `crates/finder/tests/console/imaging_astap.rs:902` finds that crate's captures. `no-script`
  has no `script.ssf`: scenarios 3 and 5 read only their own cases' scripts.
- Compare figures with `==` on `f64`: `serde_json` reads `1716.7` as an exact whole number divided
  by an exact power of ten, and `str::parse` rounds the same text to the same nearest `f64`.
  `Figure` derives `PartialEq`, so a NaN field is checked with `f64::is_nan` field by field.
- Write the outputs of scenarios 6 to 9 as string literals exactly as spec.md gives them, one
  `\n` after each line (none after the last line of scenario 9).

Left out on purpose: judging a call (US2, US8), the series test (US8), what any number means
(US6).

### Recipe `r1` as text (US6): `crates/finished-picture/src/siril/recipe.rs`

Write `script` top to bottom, one `push` a line, in the order of the capture `finish-ok`'s
`script.ssf` (open that file and copy its lines; do not retype them), with a branch at each place
a pick changes, as FR-078 to FR-083 say: the fall-off block or `load c`; the strength line; the
colour lines after `save i` and the `v` or `w` letter of the four lines after it; the sky line;
the first `resample` line; the `crop` line after the second `load fin`; the second `resample`
line. Join with `\n` and end with one. A branch never matches text after the fact, so no edit can
shift another.

- `fn two(hundredths: u32) -> String { format!("{}.{:02}", hundredths / 100, hundredths % 100) }`
  prints every two-decimal number. Area and box numbers print with `{}` from their `u32`.
- `measures` works in `f64`. The centre is `width as f64 / 2.0` (never integer division); the
  corners use x + width and y + height, not one less. Test each figure in `figure_names` order:
  present, then (for `sky`) its mad, then finite, then the rule of `zero_skip` or of a `fall_off`
  figure (FR-087). Compare `covered`'s max and `zero_skip`'s mean with `==` on the printed value.

Tests (`recipe.rs`):

- Goldens: `crate::support::capture(case, "script.ssf")` for `finish-ok`, `finish-small-ok`,
  `finish-small-picked` and `check-ok`, compared with `assert_eq!` on the whole `String`.
- A test helper `edited(base, replace, insert_after, drop)` numbers the capture `finish-ok`'s lines
  from 1, applies the scenario's changes to that text and rejoins it with `\n`; it builds every
  expected text of scenarios 4 to 9. No expected text comes from `script`.
- Scenarios 11 to 13 build `Printed` from the index: `serde_json::from_value::<Vec<Figure>>` of
  a case's `expect.figures` (its keys are `Figure`'s fields; a `null` mad is `None`), and
  `Asked` and `Size` from its `asked` and `stack`. Change one figure by name for each case.
- Scenario 14 loops over the grid in the test; its line count is the arithmetic of the scenario.

Left out on purpose: the bounds of the picks (US12), the series gate and the expected lines of a
call (US8), and the checks the measures feed (US3).

### The simulated engine (US7): `crates/finished-picture/src/simulated.rs`

- **The look** is a private enum parsed once by `new`: `""` is the plain painter; an error look
  is found by comparing the text with `as_str()` of the seven `ErrorWord` variants, in their
  declared order; any other text is `Err("no such simulated look")` (US10 and US12 show these
  words through their verbs). `LOOKS` lists the seventeen names in FR-091's order.
- **`check`** answers at once and touches nothing. It must not make `work`: US15's
  `check --simulate` keeps nothing, and a `work-*` folder left behind would be swept as a
  leftover.
- **`finish`**, in order: (1) an error look: `create_dir_all(ask.failed_dir())`, write the three
  files there (FR-098), answer `Err(EngineError::new(word))`; (2) any other look: the box is
  `ask.asked.cut.unwrap_or(ask.asked.area)`; paint `picture.jpg` at the box's size (one pixel
  narrower for `short`), `small.jpg` at `small_size(box)` and `area.jpg` at
  `small_size(area)`; save each with `checks::encode` (95, 92, 92); write the transcript; answer
  `Finished` with the measures of FR-095 and FR-097.
- **One private painter**, `fn paint(size: Size, look, asked: &Asked) -> Rgb`: a `Vec<u8>` of
  w × h × 3 bytes, row by row; the ground; the plain block; then the look. Whole-number
  arithmetic: s = `(255 * hundredths + 50) / 100`; g = `min(200, 60 + strength / 20)`; red
  `min(240, g + colour)`; `untoned` `(2 * v + 3) / 6` (round(v ÷ 3), a half up).
- **Why red stops at 240**: green and blue reach 200 and colour 80, so red could pass 255. A
  block of about 1 % of the picture at 253 or more fails `white` (limit 0.5 %), and the
  encoder's ringing round a block lifts a few pixels by two or three levels. A JPEG round trip
  of the plain painter at strength 3,000 and colour 80 read no pixel at 253 or more with 240, and
  0.11 % with 250.
- **Fixed bytes**: no clock, no randomness, no process id; the ask alone fixes every byte, so a
  replay of a finish gives the same files (US12 relies on it).
- **Tests** build each `FinishAsk` by hand in `crate::support::scratch()`: `into` is
  `pictures/M42/finishes/1`, made empty by the test, so `ask.failed_dir()` is
  `pictures/failed/M42`; the `stack` path need not exist. Pixels are read from
  `checks::decode`'s bytes at `(y × w + x) × 3`.

### The Siril adapter (US8): `crates/finished-picture/src/siril/mod.rs`

`check(work)`: `Work::new(work)`; `run` with `recipe::check_script()` and the check limit; the
first `Version` block of `read::read(&ran.output)`; `in_series`. `finish(ask)`, in this order:
`Work::new(&ask.work_dir())`; `std::os::unix::fs::symlink(&ask.stack, <work>/stack.fits)`, else
`std::fs::copy`; `std::fs::metadata(&ask.stack)?.len()`; `run` with `recipe::script(&ask.asked)`
and the finish limit; `read_finish(&ran.output, ask)`; the three pictures (rule 13); the stack's
length again (rule 14); the move (rule 15). Every `Err` after `run` was called goes through one
helper that calls `work.keep(..)` into the failed folder, ignores an error of `keep` itself, and
answers the error. Before `run` nothing is kept: no transcript exists yet. Both calls map an
`engine_failed` whose `step` is `requires` to `engine_series` (rule 11). A rename into
`ask.into` that fails is `engine_wrote_nothing`, after the files already moved are removed.

`read_finish` takes the box's size from `ask.asked.cut`, else from `ask.asked.area`, and compares
the figure names with `recipe::figure_names` as two lists. A picture is read once as bytes: at
least 4 long, `[0xFF, 0xD8]` first and `[0xFF, 0xD9]` last, then `checks::decode` and the size.

The tests build each `FinishAsk` literally, write the test stack with `support::write_stack`, make
the stub's pictures with `checks::encode` of an `Rgb` of one grey at quality 92, and give the stub
the text of `support::capture`, edited where a scenario says. US8-S6 reads the stack size, the
`asked` and the figures from `support::captures()`: the `asked` object parses as `Asked` with
`serde_json::from_value`. A test that edits a capture's lines splits it at line feeds and joins
it again with a line feed after every line.

### The records, the line and the delivery (US9): `crates/finished-picture/src/record.rs`

US9 builds only on US1's `types.rs`: it reads no stack, starts no engine and runs no check.

- **`utc`** is a copy of the console's own routine, `crates/finder/src/recording.rs:480-501`
  (seconds taken down to a whole second, civil-from-days, `Z` at the end). No time crate.
- **`write_picture`** follows `crates/finder/src/imaging/run/store.rs:62-92`: `create_dir_all`,
  `serde_json::to_vec_pretty` and a line feed into `picture.json.part`, then `fs::rename` to
  `picture.json`. On an error it returns it and removes nothing.
- **`read_picture`**: a missing file (`ErrorKind::NotFound` on open, the folder missing included)
  is `Ok(None)`; any other open or parse error is `Err(error.to_string())`.
- **`checks.json`** is written from a private row struct holding the six fields of `Verdict` and
  `#[serde(skip_serializing_if = "Option::is_none")] share: Option<&'static str>`, set for the
  names in a private `const SHARED: [&str; 5] = ["covered", "zero_colour", "colour_lost",
  "little_sky", "cores_clipped"]`. It is read back through a private struct with `passed` and
  `checks` (serde ignores `format` and `share`) and mapped into `Checked`.
- **`recipe.json`** is the `RecipeRecord` as serde writes it, pretty, with a line feed. Neither
  file is written by a rename: a finish folder exists only once `picture.json` lists it (plan.md §
  Plan traps 15).
- **`line`** builds a `Vec<String>` of pieces and joins it with `" · "`. Its number forms are
  FR-131's. The capital is `name[..1].to_ascii_uppercase() + &name[1..]`.
- Keep every helper private. No reader checks `format`: a later format is a later spec's.

Left out on purpose: the one writer (US15's), a file time, and a figure value that is
not a finite number. `serde_json` writes NaN as `null` and cannot read `null` back into an `f64`;
US6 refuses a finish whose named figures hold any number that is not finite (FR-087), and the
adapter keeps no other figure, so no such value reaches a record.

`crates/finished-picture/src/deliver.rs` copies with `fs::copy` into `<name>.part` (a stale
`.part` file is overwritten; a folder in its way is an error), then `fs::rename`, as the console's
`crates/finder/src/imaging/run/store.rs:62-92` writes `run.json`. `accept` sets the record's
fields before it delivers and writes no `picture.json`: its caller (US10's `make_one`, US12's
`accept` verb) writes it after. US9-S12 sets its picture folder up by hand, with texts for
pictures: `deliver` copies bytes and decodes nothing.

### `make --run` and one finish by the rule (US10): `crates/finished-picture/src/verbs/make.rs`

`run(args, env)` in this order, each step a private function US11 can call or extend:

1. The flag rules of FR-136, then the folders (FR-137: `std::path::absolute`, then a lexical
   pass over `components()` that pops on `..`; "inside" is `Path::starts_with`). No folder is
   made or read before step 3, so a refused call writes nothing.
2. `kept::engine_for(env, args.simulate.as_deref())`; its `Err` text is the refusal's words.
3. `hold::take` (its `Err` text is a refusal, exit 2), `hold::clear_leftovers`, then
   `engine.check(&pictures.join(format!("work-{}-check", std::process::id())))`; an `EngineError`
   is `Outcome { json: {"error", "message"}, exit: 2 }`; the `Ok` id's `path` is `engine_path`.
4. A `match` on the mode. `--run` is US10's; for `--new` and `--stack` US10 answers the stand-in
   `Outcome::refused("this verb is not built yet")`, the one arm US11 replaces.

`--run`'s own steps are FR-139 and FR-140. `make_one` and `finish_once` are FR-141 to FR-147;
`make_one` takes the engine id for `picture.json` from finish 1's recipe record
(`record::read_recipe`), so both records name the engine alike. An I/O error while `make_one`
writes removes the picture folder and answers the word `refused` with the error's text as the
reason (no scenario pins it). The first failed hard check's words come from
`record::read_checks` of finish 1's folder.

`finish_once` makes the finish folder with `create_dir_all` of its parent and `create_dir` of
itself, then builds `FinishAsk { stack: saved.file.into(), stack_size: saved.size, asked, into }`.
On `must_normalise` with `normalised` false, or an `Err` from `checks::check`, it copies the three
transcript files of `Finished.transcript` into `ask.failed_dir()` (removed and made again first)
before removing the finish folder.

The delivery is US9's `deliver::accept` and `deliver::deliver_not_accepted`; `make_one` calls
them and writes `picture.json` after. US10-S11 takes `hold::take` in the test process and keeps
it while the built program runs, so the second writer is another process, as US15-S9's.

Both records name the engine by `engine_path` (FR-138, FR-147); nothing starts a program from
it. JSON is built with `serde_json::json!`; a path in it is `to_string_lossy` of the whole path.

### `make --new` and `make --stack` (US11): `crates/finished-picture/src/new.rs`

`new.rs` holds the constants and four crate-visible helpers; `verbs/make.rs` gains the routes in
`run` and changes nothing else US10 put there. `make --new`, after US10's refusals, the hold and
the gate:

1. `folders`: the directories directly under `<imaging>/runs/`, sorted by name as bytes, each with
   its stack record read by `saved::read_record` when its `stack.json` is there.
2. `newest_night` (FR-153): of the folders whose record read and whose name passes FR-152's first
   rule, sorted by `(started_at, id)`, the last is in; walk back while the run after is in and
   `after.started_at - end < NIGHT_GAP_S`, where `end` is `ended_at.unwrap_or(started_at)`; stop
   at the first that fails. Test values are whole seconds, so `<` is exact.
3. For each folder in name order, `early` answers the first of FR-152's rows up to `planet` that
   fits, or `None`; then `saved::read_run` (its refusal is the entry), then `make::make_one`.
4. Exit 1 when any entry is `refused`, `not accepted` or `engine failed`, or there is none.

```rust
pub(crate) struct Folder { pub id: String, pub dir: PathBuf,
                           pub record: Option<Result<StackRecord, SavedRefusal>> }
pub(crate) fn folders(imaging: &Path) -> Vec<Folder>;             // empty without `runs/`
pub(crate) fn newest_night(folders: &[Folder]) -> BTreeSet<String>;
pub(crate) fn is_planet(target: Option<&str>) -> bool;
pub(crate) fn early(pictures: &Path, folder: &Folder, night: &BTreeSet<String>, all: bool)
    -> Option<serde_json::Value>;
```

`make --stack`: `std::path::absolute` on both paths; `saved::read_stack(file, record)`; a refusal
is the one entry; else `make_one` with `SourceKind::Stack` or `SourceKind::File` and `run: None`.
Its `already made` is asked after `hold::clear_leftovers`, so a picture folder with no
`picture.json` is gone by then. Each `MakeOrder` takes `engine_path` from the gate, as `--run`'s.

The label form is the console's (`crates/finder/src/imaging/stack/service.rs:46-50`) and the
seven planets its own (`crates/finder/src/planets.rs:42-50`), copied: this crate links no `finder`.

Tests write runs with `support::write_run`, `support::write_stack` and
`support::write_stack_record` on `RecordSpec { id, target, started_at, ended_at,
..RecordSpec::small(n) }`. No test here calls `finish`, `look` or `accept`: US12 builds beside
this story. JSON is compared as parsed values, `f64` fields as numbers; hashes skip `P/writing`.

### `finish`, `look` and `accept` (US12): `crates/finished-picture/src/choose.rs`

`choose.rs` holds the constants and what the three verbs share; each verb's `run` lives in its own
file under `src/verbs/`. Crate-visible helpers:

```rust
pub(crate) struct Opened { pub dir: PathBuf, pub record: PictureRecord, pub hold: Hold }
/// FR-166 in order; `n` is `Some(..)` for `look` and `accept`. The folder test comes before
/// `hold::take`, which would make a missing pictures folder; its `Err` words are a refusal.
pub(crate) fn open(pictures: Option<&str>, id: Option<&str>, n: Option<Option<&str>>)
    -> Result<Opened, Outcome>;
pub(crate) fn whole(text: &str) -> Option<u32>;       // ASCII digits only
pub(crate) fn hundredths(text: &str) -> Option<u32>;  // digits, then '.' and 1 or 2 digits or none
pub(crate) fn parse_box(text: &str) -> Option<Area>;  // four `whole`s joined by commas
pub(crate) fn part(at: (u32, u32), picture: Size) -> Area;
```

`finish`, in FR-167's order: `open`; the note; pick or `--from` (then `record::read_recipe` of
`record::finish_dir(dir, N)`); the picks' forms; `saved::read_stack(source.file, None)` once,
its answer kept; a box equal to `measured.area` becomes no cut first, and any other box goes
through `cover::check_cut` only when the stack read; the engine's kind
(FR-171); the two caps; the kept answer of the stack (its refusal, or a byte count other than
`source.bytes`); `kept::engine_for(env, None)` for a picture the simulated engine did not make,
with `kept::read(env)`'s `path` as `engine_path`.
Then `make::finish_once` with n, and on `Ok` push the entry and `record::write_picture`; on
`Err`, `failed_calls + 1`, `record::write_picture`, and `failed` is `<pictures>/failed/<id>` as
text. `engine_version_differs` compares the two recipe records' `engine.version`.

`look`: `checks::decode` finish N's `picture.jpg`; for each point copy the window `part` gives,
row by row, into a new `checks::Rgb`, then `checks::encode(&rgb, PART_QUALITY, path)`; k starts
after the count of `part-*.jpg` files already in the finish folder. `accept`: `deliver::accept`,
then `record::write_picture`.

Tests make every picture with `make --run` (US10) and the simulated engine: US11 builds beside
this story. A real engine's picture is the test's own rewrite of `picture.json`'s `engine`. The
small run's measured area is 2.2 % off the stack's shape (368 ÷ 240 against 1.5), so only the
1,248 × 832 run (US12-S3) asks for its whole area as a box among the shape tests, and US12-S8
asks the small run's whole area to show it is no box. Hashes skip `P/writing`. US12-S4 holds
`hold::take(P)` in the test process while the built program runs, as US15-S9 does.

### The guide and the docs (US13): `docs/guide/finished-picture.md`

The guide is a manual like `docs/guide/console.md`. Its headings, code lines, tables and pinned
sentences are US13-S1 to US13-S8 and FR-181 to FR-194, word for word; the prose round them is the
builder's, from spec.md (the scenarios and requirements of US10 to US12 and US15, the Edge Cases
and the Assumptions) and this plan. About 12 KB, as the other manuals are: one short section a
heading, the two tables, and every code line in a `sh` or `text` block.

Where each other edit goes, each far from the lines draft 077 edits (`docs/architecture.md:81`,
`docs/architecture.md:268-276`, `docs/safety-and-security.md:52-54`):

- the root `README.md` § Documentation: one row after `README.md:220`;
- `docs/README.md` § Manuals: one row after `docs/README.md:23`;
- `docs/architecture.md`: the new `### A saved stack becomes a finished picture` and its one
  paragraph after `docs/architecture.md:182`, before `## Safety in the design`;
- `docs/safety-and-security.md`: one bullet after `docs/safety-and-security.md:108-109`;
- `crates/finished-picture/README.md`: one paragraph after US2's last;
- `GLOSSARY.md`: the nine entries after the entry Reference sub (`GLOSSARY.md:221-223`) and its
  blank line, before Imaging solver, far from the entries draft 077 adds.

Tests in `crates/finished-picture/tests/picture/words.rs`, after US2's, with US2's helper there
when it has one, else a private `page` and `squeeze` as in
`crates/finder/tests/console/pairing_docs.rs:8-17`: a page is `CARGO_MANIFEST_DIR` joined with
`../../` and its repository path. US13-S2 compares `str::lines` of the raw guide, each trimmed.
US13-S1 cuts the guide into words at every character that is not an ASCII letter. US13-S3 builds
each bounds row with `format!` from `finished_picture::choose` (a hundredths value h as
`format!("0.{h:02}")`) and asserts the twelve word rows' words, repeats dropped, equal
`finished_picture::new::WORDS`. US13-S7 and US13-S8 find each text's position and compare them.
No test reads a file outside the repository.

### The saved stack's reader (US14): `crates/finished-picture/src/saved.rs`

- Open the stack file and read it with `read_exact` into one 2,880-byte buffer, block by block,
  until a card whose keyword is `END`; count the blocks. A file that ends first is `Unreadable`.
  Then take `bytes` from the file's metadata. Never read past the header's last block.
- Two card forms meet here. The console writes a number right-aligned to column 30 and a text
  from column 11 with no comment (`crates/finder/src/imaging/fits.rs:159-195`), and its stack
  carries `NSUBS` and `ROWORDER` among its cards
  (`crates/finder/src/imaging/stack/service.rs:1075-1106`). The picture engine writes the same
  columns with ` / comment` after each value, adds `COMMENT` and `HISTORY` cards with no `= `,
  and has no `NSUBS` (it writes `STACKCNT`). The console's own reader takes the trimmed text
  after `= ` (`crates/finder/src/imaging/fits.rs:307-330`) and would fail on a comment: strip
  it as FR-197 says. A whole number is one with no `.`, `E` or `e` that parses as `i64`.
- The stack record is format `finder-stack/1`, written pretty-printed by
  `crates/finder/src/imaging/stack/service.rs:1070-1073` from the structs at
  `crates/finder/src/imaging/stack/service.rs:239-291`, its `dropped` from `Dropped`
  (`crates/finder/src/imaging/stack/service.rs:91-104`, the twelve reasons US14-S2 names) and its
  `reference` from `ReferenceView` (`crates/finder/src/imaging/stack/service.rs:141-150`). Parse it
  into `serde_json::Value` and take each field by hand: a typed struct with `deny_unknown_fields`
  would refuse the keys the console adds over time (`focus_arcsec`, `options.subs`). A whole number
  is `as_u64()` that fits `u32`. Hold `reference.width` and `reference.height` only for the
  `AnotherStack` test: `StackRecord` has no field for them.
- `read_record` answers `NoStackRecord` when `path.exists()` is false. `read_run(dir)` is
  `read_stack(&dir.join("stack.fits"), Some(&dir.join("stack.json")))`, so a run folder whose
  stack file is cut short answers `WrongLength` before its missing record is seen. `make --new`
  reads a run's record alone with `read_record` for its word list and night rule; `make --run`,
  `make --stack` and `finish` read through `read_run` and `read_stack`.
- Left out: no sample, `BZERO`, `BSCALE`, `EXPTIME` or WCS card is read; a stack stored bottom
  row first is refused, not flipped (spec.md § Assumptions).

### The kept engine and the one writer (US15): `crates/finished-picture/src/kept.rs`

`verbs::check::run` (in `crates/finished-picture/src/verbs/check.rs`), in order: the two flag
refusals; `std::path::absolute` of the pictures folder; `hold::take`, kept in a local until `run`
returns; `hold::clear_leftovers`, whose error is ignored, since the next writer tries again; the
engine: with `--engine`, `Siril::new(std::path::absolute(path))`, else
`kept::engine_for(env, args.simulate.as_deref())`; then the engine's `check` of the pictures
folder joined with `work-<process id>-check`. On `Ok`, with `--engine`, `kept::write` comes before
`Outcome::done(json!(..))`. On `Err(e)`, `Outcome::failed` of `e.word.as_str()`, `e.message()`,
`e.detail` and the failed folder, plus `reason` by FR-222, whose `Version` test reads the kept
`failed/check/finish.out` with `finished_picture::siril::read::read`. Build JSON with
`serde_json::json!`.

`hold::take`: `create_dir_all`; `OpenOptions::new().create(true).write(true).truncate(false)` on
`writing` (clippy's `suspicious_open_options` wants `truncate` said); `try_lock()`, matching
`std::fs::TryLockError::WouldBlock`. `Hold` holds the `File`. Nothing ever removes `writing`:
removing it would let a second writer hold a new file while the first still holds the old one.
`clear_leftovers` reads one level of the pictures folder, then each picture folder's own level
and its `finishes`; `record::read_picture` answering `Ok(None)` makes a folder a leftover, `Err`
leaves it whole. `kept::write` writes `engine.json.part` and renames it.

The tests write a picture folder's record with `record::new_picture` (its `Source` from
`record::source` of a literal `Saved`, kind `file`), push one `FinishEntry` with `n` 1, then
`record::write_picture`. US15-S2's second half starts the program with its own
`std::process::Command`, `env!("CARGO_BIN_EXE_finished-picture")`, `.current_dir(S)`,
`.env("XDG_CONFIG_HOME", D)` and `.env_remove("HOME")`. US15-S9 holds `hold::take(P)` while the
built program runs, so the second writer is another process.

## The engine rules

US2 builds rules 1 to 9 into `Work`; US8 builds 10 to 16 into `Siril`. Each is from the trial's
failures report or the recipe experiment (spec.md § Clarifications).

1. **Work folder.** New and empty for every call, made by `Work::new`, which refuses a folder that
   exists. Removed with all it holds when the `Work` is dropped, however the call ended. Never
   reused, never resumed. No file time is compared: that the folder is new is the guard.
2. **Files in it.** `finish.ssf` (the script, written by `run`), `settings.ini`, `finish.out`
   (standard output), `finish.err` (standard error; kept, never read), `finish.exit` (the status as
   a decimal number, or `signal` when it died by one, or `timed out` at the limit, or `not
   started` when the program could not be started; each followed by a line feed).
3. **Settings file.** `settings.ini`, written by `run` for each call: exactly three lines,
   `[core]`, `check_updates=false`, `swap_dir=<the work folder>`. Run 2 (item 7) ran it so: the
   engine rewrote the file in place into its whole default and gave the same JPEG bytes as with
   its whole default file.
4. **The call.** `PROGRAM -i <work>/settings.ini -d <work> -s <work>/finish.ssf`: those six
   arguments, whole paths, no shell. The child's working folder is the work folder. Standard input
   is closed. Output goes to the two files, so no pipe can fill.
5. **Environment.** The parent's, with `LC_ALL=C` and `PIP_NO_INDEX=1` set. Run 2 (item 7):
   `LC_ALL=C` changed no kept line (the same 262 scrubbed lines as without it).
6. **Time limit and kill.** A plain wait loop from the standard library: ask whether the child has
   ended every `POLL`; at the limit kill it, wait for it, answer `timed_out`. No async runtime, no
   thread, no signal handler. It is the loop of `crates/finder/src/imaging/astap.rs` (`try_wait`,
   a 20 ms sleep, `kill`, `wait`). A test shortens the limit and uses a stub that sleeps a hundred
   times longer, so nothing rests on timing.
7. **Status.** Ended by itself with 0: go on to rule 8. From 1 to 127: `engine_failed`. 128 or
   more, or death by a signal: `engine_ended`. Cannot be started: `engine_missing`.
8. **End lines.** Only whole lines of `finish.out` count. Success needs a line equal to
   `SUCCESS_LINE` and no line equal to `FAILED_LINE`; else `engine_unreadable`.
9. **A failure's step and reason** (status 1 to 127). `step` is the command of the last
   `log: Running command: ` line, or `None`. `detail` is the `log: Error in line` line when there
   is one, else the last three `log: ` lines before `FAILED_LINE` (or the last three of the output
   when that line is absent), each without its `log: ` start.
10. **The link.** `stack.fits` in the work folder is a symbolic link to the saved stack (a copy
    where a link cannot be made; no scenario pins the copy, and the copy is **not run**). The
    engine sees the stack only so. Run 2: `load stack` follows the link by its bare name.
11. **The series gate.** `check` runs the check script and reads the `Version` block: 1.4.Z with Z
    5 or more passes; anything else, or no such block, is `engine_series`. An `engine_failed`
    whose `step` is `requires` is `engine_series` too. `finish` does not run the gate; `make` does,
    once, before any stack is tried.
12. **Expected lines of a finish.** Exactly one `Read` block whose file is `stack.fits`, with 3
    layers, 32 bits and the stack's size (run 2 printed `log: Reading FITS: file stack.fits, 3
    layer(s), 4944x3284 pixels, 32 bits` once a finish); one `Saved` block for each of
    `area.jpg`, `picture.jpg` and `small.jpg`, with 3 layers, the quality the script asked (92, 95
    and 92) and the size asked (the small ones by `checks::is_small_of`); no `MissingFigure`; the
    figures of `recipe::figure_names`, each once,
    in order. Anything else is `engine_unreadable`. The `Normalised` block sets
    `Printed.normalised`.
13. **The pictures.** Each of the three is in the work folder, starts with the bytes `FF D8` and
    ends with `FF D9`, decodes whole (`checks::decode`), and has the size asked. Anything else is
    `engine_wrote_nothing`.
14. **The saved stack is not changed.** Its byte count is read before the call and again after;
    a difference is `engine_wrote_nothing`.
15. **The move.** Only after rules 12 to 14 pass: the three pictures are renamed into `ask.into`
    and `work.keep(&ask.into)` puts the transcript there.
16. **A failed call.** On any error once `Work::run` has been called, `work.keep(&ask.failed_dir())`
    keeps the script, the output and the status, replacing the last failure's; nothing is left in
    `ask.into`. An error before `Work::run` (the work folder, the link, the stack's byte count)
    keeps nothing: no transcript exists yet.

What is never read: standard error; any line that does not start with `log: `; `Sigma`; an
execution time; the `pip` and Python lines (they arrive anywhere, in good runs too). Lines can be
torn: a line counts only when it is whole.

**What the engine does at the edges** (run 2, item 9; this corrects the design's sentence that
`subsky` never refuses). Each ending is `engine_failed` by rules 7 and 9; none needs a rule of
its own.

- `subsky` refuses a picture whose sky is under zero: `log: Failed to generate background samples
  for image: removing the gradient on negative images is not supported`, `log: Error generating
  background samples`, `log: Error in line 38 ('subsky'): generic error.`, exit 1. On a picture
  that is all nebula, and on a picture of 368 × 240, it fits a model and exits 0.
- A `pm` whose statistic meets a picture with no pixel above zero stops the script with `log:
  Error in pixel math expression '...' at character 11` and then `log: Script execution failed.`,
  exit 1, and with **no** `Error in line` line and no `Exiting batch processing.` line. Rule 9
  then gives the step `pm` and the last three `log:` lines before the failed line as the detail.
- A `stat` that fails prints `log: Statistics computation failed for channel 0 (all nil?).` and no
  `layer:` line; the script goes on (the reader gives `MissingFigure`).
- `Error in line N` counts every line of the script, comment and label lines too: line 38 of the
  rule's script is `subsky 1 -samples=20 -tolerance=1.0`.

## Recipe `r1`

The script's text is pinned by three committed captures, not by this plan (owner approval 2):
`finish-ok/script.ssf` (the rule's finish at full size: the measured area x 296, y 248, 4,368 ×
2,896 of a 4,944 × 3,284 stack), `finish-small-ok/script.ssf` (the rule's finish on a 384 × 256
stack, area x 8, y 8, 368 × 240: no `resample` line) and `finish-small-picked/script.ssf` (the
same stack with fall-off `none`, a box and all three tone picks). US6's tests compare
`recipe::script` with each of them byte for byte, so no story's diff carries a script of a
hundred lines; every other form differs from one of the three by the few lines spec.md's US6
requirements write out. Each of the three is the text run 2 ran (§ Prerequisites, item 2): the
first, filled for each of five real stacks, gave the recipe experiment's pictures byte for byte;
the other two ran on the 384 × 256 piece.

What every finish script of `r1` holds: one comment line first, `# finished-picture recipe r1`;
`requires 1.4.0` as its first command; only bare file names (`load stack`, `savejpg area 92`); a
label line `# FIGURE <name>` directly before each `stat` line that is read, and no other comment;
the three `subsky` lines with their options written out (`-samples=20` and the tolerance); the
measured area cut first and the box cut last, after the tone. Run 2 showed that the box's `crop`
counts rows from the top of the picture as the console shows it, that a box may be as wide and
as high as the measured area, and that no box moved a printed figure or `area.jpg`; a box
equal to the measured area writes no `crop` line (it gave the rule's bytes). A
`resample -maxdim=2000` line is left out for a picture whose long side is 2,000 px or less, for
`area.jpg` and `small.jpg` separately. The recipe's own constants live only in the script's text.
A changed constant is a new recipe id. The check script is three lines with no comment line.

## What is saved

```text
CONFIG/finished-picture/engine.json     CONFIG is $XDG_CONFIG_HOME, else $HOME/.config
PICTURES/
  writing                               the one writer's file: empty, kept, held while a verb writes
  work-<process id>-check/              only while an engine is checked (`check`, `make`'s gate)
  failed/check/                         the last failed check call: finish.ssf, finish.out, finish.exit
  failed/<picture id>/                  the last failed finish call of that picture: the same three
  <picture id>/
    picture.json                        written last, by a rename
    <picture id>.jpg                    the accepted finish, full size; absent until one is accepted
    work-<process id>-<n>/              only while a finish call runs
    finishes/<n>/picture.jpg            the box, full size, quality 95
    finishes/<n>/small.jpg              the box as a small picture, quality 92
    finishes/<n>/area.jpg               the measured area as a small picture, quality 92
    finishes/<n>/part-<k>.jpg           parts cut by `look`, k from 1, at most 6
    finishes/<n>/recipe.json, checks.json
    finishes/<n>/finish.ssf, finish.out, finish.exit
DELIVER/<picture id>.jpg, <picture id>-2000.jpg     an accepted finish: its picture.jpg and small.jpg
DELIVER/<picture id>-not-accepted.jpg               a rule's finish that failed a check: its small.jpg
```

A picture id is a run's id or a label; it passes the label rule, and it is not `failed` or
`writing` and does not start with `work-`, the names the program keeps for itself. Nothing under
the imaging folder is ever written, renamed or removed. `picture.json`'s and `recipe.json`'s
`engine` is the engine's name, the version it printed and the kept engine's path (empty for the
simulated engine): for the record only, never read back to start a program.

## Constants

| Symbol | Value | Meaning | In |
|---|---|---|---|
| `CHECK_LIMIT` | 120 s | time limit of a `check` call | `siril/run.rs` (US2) |
| `FINISH_LIMIT` | 900 s | time limit of a finish call | `siril/run.rs` (US2) |
| `POLL` | 20 ms | how often the wait loop asks whether the child has ended | `siril/run.rs` (US2) |
| `SUCCESS_LINE`, `FAILED_LINE` | § Interfaces | the engine's two end lines | `siril/run.rs` (US2) |
| `SMALL_LONG_SIDE` | 2000 px | the long side of `small.jpg` and `area.jpg` | `checks.rs` (US3) |
| `BLACK_LEVEL`, `BLACK_MAX_SHARE` | 2, 0.02 | `black` | `checks.rs` (US3) |
| `TONED_SHARE` | 0.75 | `toned`: of the level asked | `checks.rs` (US3) |
| `ZERO_COLOUR_MAX`, `ZERO_COLOUR_WARN` | 0.03, 0.01 | `zero_colour`, `zero_colour_jpeg`, `colour_lost` | `checks.rs` (US3) |
| `WHITE_LEVEL`, `WHITE_MAX_SHARE` | 253, 0.005 | `white` | `checks.rs` (US3) |
| `SKY_OVER_MAX` | 8.0 | `sky`: levels above the level asked | `checks.rs` (US3) |
| `NEUTRAL_MAX_BOWL`, `NEUTRAL_MAX_NONE` | 8.0, 12.0 | `neutral` | `checks.rs` (US3) |
| `SKY_SHARE_MIN` | 0.5 | `little_sky`; where `neutral` is hard | `checks.rs` (US3) |
| `CORNER_WARN` | 26.0 | `corners` | `checks.rs` (US3) |
| `FALL_OFF_DEEP` | 0.5 | `fall_off_deep` | `checks.rs` (US3) |
| `CLIPPED_WARN` | 0.00005 | `cores_clipped`: 50 parts per million | `checks.rs` (US3) |
| `TILE_MAX_PX`, `TILES_ON_SHORT_SIDE` | 128, 12 | a tile's side is `min(128, floor(shorter side ÷ 12))` | `checks.rs` (US3) |
| `SKY_DEFAULT_HUNDREDTHS` | 12 | the sky asked by the rule (0.12; the level asked is 30.6) | `checks.rs` (US3) |
| `CELL_PX` | 16 px | a cover cell's side | `cover.rs` (US4) |
| `COVER_SHARE` | 0.9 | the share of stacked subs a cell needs | `cover.rs` (US4) |
| `MARGIN_PX` | 8 px | taken off each side of the rule's box | `cover.rs` (US4) |
| `MIN_AREA_SHARE` | 1 ÷ 16 | least measured area, and least box, as a share of the stack's area | `cover.rs` (US4) |
| `MIN_AREA_SHORT_SIDE_PX` | 192 px | least shorter side of the measured area | `cover.rs` (US4) |
| `SHAPE_TOLERANCE` | 0.02 | a box's width ÷ height against the stack's | `cover.rs` (US4) |
| `MIN_STACK_SHORT_SIDE_PX` | 208 px | least shorter side of a stack | `saved.rs` (US14) |
| `ID`, `FIRST_LINE` | `r1`, `# finished-picture recipe r1` | the recipe's id and every finish script's first line | `siril/recipe.rs` (US6) |
| `SKY_NEAR_ZERO_SIGMAS` | 4.4478 | `sky_near_zero`: Median under this × MAD (3 robust sigma) | `siril/recipe.rs` (US6) |
| `COUNTS` | 65535.0 | the scale the engine prints on | `siril/recipe.rs` (US6) |
| `MAXDIM` | 2000 | the `resample -maxdim=` value | `siril/recipe.rs` (US6) |
| `SERIES_MIN` | (1, 4, 5) | the series gate: 1.4.Z with Z 5 or more | `siril/mod.rs` (US8) |
| `ENGINE_FORMAT` | `finished-picture-engine/1` | `engine.json` | `kept.rs` (US15) |
| `PICTURE_FORMAT`, `RECIPE_FORMAT`, `CHECKS_FORMAT` | § Interfaces | the three records | `record.rs` (US9) |
| `NIGHT_GAP_S`, `MIN_SUBS`, `PLANETS`, `WORDS` | § Interfaces | `make --new` | `new.rs` (US11) |
| `MAX_FINISHES`, `MAX_FAILED_CALLS`, `MAX_PARTS`, `PART_PX`, `PART_QUALITY`, `NOTE_MAX_CHARS`, `STRENGTH_MIN`, `STRENGTH_MAX`, `SKY_MIN_HUNDREDTHS`, `SKY_MAX_HUNDREDTHS`, `COLOUR_MAX_HUNDREDTHS` | § Interfaces | the bounds of the picks | `choose.rs` (US12) |

The recipe's own constants (2.9652, 5.4856, 0.5, 50, 3000, 0.88, 0.76, 0.12, 0.98, 0.0019608, 95,
92) live only in the script's text (§ Recipe `r1`). JPEG qualities: `picture.jpg` 95, `small.jpg` and
`area.jpg` 92, a part 92, the test painter 95.

## What was read and what was not run

Read at 0a57d1cd: the second design and its review; the first design's decision table; the
as-built note on the console's stack files; the constitution, `GLOSSARY.md`, `ergane.yaml`, the
root `Cargo.toml`, `deny.toml` and `.config/nextest.toml`; the 077 and 076 trios for the format;
`crates/finder/src/imaging/stack/service.rs` (the stack's files, the label rule),
`crates/finder/src/imaging/stack.rs` (`OFF_FIELD_SHARE`), `crates/finder/src/imaging/astap.rs`
(the wait loop) and `crates/finder/tests/console/imaging_astap.rs` (the stub program);
`crates/finder/tests/console/pairing_docs.rs`; the trial's failures report, the recipe
experiment's reports and its tested template; one labelled capture of a finish on a real stack.
The Work Graph and the ownership of every file were checked by a script, pair by pair. Nothing
was built, no test was run and no Siril was run by this drafting. Run 2 was run by another
session on 2026-12-15, and its results and literal scripts were read and folded into this trio
(§ Prerequisites, item 2, says what it ran and what it did not).

## Shapes that existing tests pin

- `crates/finder/tests/console/pairing_docs.rs:110-128` pins three sentences of the root
  `README.md` and six of `docs/safety-and-security.md`. US13 adds one row to the README's manuals
  table and one sentence to the safety page's § Data and the internet, and keeps every pinned
  sentence. The safety page's own line "Imaging frames, stacks and session state stay on the
  console machine." (`docs/safety-and-security.md:108`) is not one of the six; US13's sentence
  stands beside it and does not contradict it: the console still sends nothing; the observer
  copies.
- Twelve test files read `GLOSSARY.md` entries. US13 adds nine entries between **Reference sub**
  and **Imaging solver** and edits none.
- No test reads `docs/README.md`, `docs/architecture.md` or a file under `docs/guide/` that US13
  writes (`docs/guide/console.md` is read by two tests and is not touched).
- The `layout` test rules `crates/finder/tests` only. The new crate has one test binary and no
  shared `support/` folder.
- Every gate command has `--locked`: a story that adds a Cargo line updates `Cargo.lock` in the
  same change (US1, US3), and no other story may.
- `cargo-deny` checks the graph for three targets; `image` with `jpeg` alone brings in nothing
  that `crates/finder`'s `image` does not already.

## Plan traps

1. **Size** (the 64 KiB line, 65,536 B). Each story's raw KB by kind × its rate, summed, × 1.35,
   plus the diff headers of its new files (98 bytes and three times the path each, worked path by
   path): a new file or a filled stub × 1.05, code added to a file an earlier story of this spec
   filled × 1.2, an edit of `Cargo.lock` × 2.2, new glossary paragraphs × 1.4, README edits × 1.6,
   docs edits × 1.39. Raw sizes are each writer's sketch of its files, moved and added to by the
   review's fold (the working file `oracles/review-fold/sizes.py` lists every item). The design
   sized every story so that none reaches the line even a quarter over, its estimates being good
   to about a quarter either way: an estimate of 51 KiB or less.

   | Story | New and filled files | Added to an earlier 080 file | `Cargo.lock`, glossary, README, docs | Headers, KB | Estimate | % of the line | A quarter over | Budget |
   |---|---|---|---|---|---|---|---|---|
   | US1 | 30.0 × 1.05 = 31.5 | 0 | 0.15 × 2.2 = 0.33 | 10.1 | 52 KiB | 81 % | 65 | 38 |
   | US2 | 32.8 × 1.05 = 34.4 | 0 | 0 | 0.2 | 46 KiB | 71 % | 57 | 46 |
   | US3 | 27.2 × 1.05 = 28.6 | 0.33 × 1.2 = 0.40 | 0.12 × 2.2 = 0.26 | 0.0 | 39 KiB | 60 % | 48 | 35 |
   | US4 | 10.7 × 1.05 = 11.2 | 0 | 0 | 0.0 | 15 KiB | 23 % | 19 | 26 |
   | US5 | 22.2 × 1.05 = 23.3 | 0 | 0 | 0.0 | 31 KiB | 48 % | 38 | 26 |
   | US6 | 29.1 × 1.05 = 30.5 | 0 | 0 | 0.0 | 40 KiB | 63 % | 50 | 36 |
   | US7 | 16.5 × 1.05 = 17.3 | 0 | 0 | 0.0 | 23 KiB | 36 % | 29 | 22 |
   | US8 | 28.9 × 1.05 = 30.3 | 0 | 0 | 0.0 | 40 KiB | 63 % | 50 | 32 |
   | US9 | 36.0 × 1.05 = 37.9 | 0 | 0 | 0.0 | 50 KiB | 78 % | 62 | 36 |
   | US10 | 35.7 × 1.05 = 37.5 | 0 | 0 | 0.0 | 49 KiB | 77 % | 62 | 36 |
   | US11 | 26.4 × 1.05 = 27.7 | 4.6 × 1.2 = 5.5 | 0 | 0.0 | 44 KiB | 69 % | 55 | 38 |
   | US12 | 38.4 × 1.05 = 40.3 | 0 | 0 | 0.0 | 53 KiB | 83 % | 66 | 42 |
   | US13 | 12.0 × 1.05 = 12.6 | 13.6 × 1.2 = 16.4 | 2.2 × 1.4 = 3.1 + 0.40 × 1.6 = 0.64 + 1.1 × 1.39 = 1.6 | 0.2 | 45 KiB | 71 % | 57 | 33 |
   | US14 | 18.6 × 1.05 = 19.5 | 0 | 0 | 0.0 | 26 KiB | 40 % | 32 | 24 |
   | US15 | 25.8 × 1.05 = 27.1 | 0 | 0 | 0.0 | 36 KiB | 56 % | 45 | 28 |

   All, about 588 KiB. Two stories are past the design's margin, and owner approval 8
puts both to the owner: **US1** (52 KiB, a KiB past: its 45 new files are 42 KiB
of diff before their 10.1 KB of headers; the README went to US2 and the glossary to
US13 at the review's fold, and nothing else in it serves a later story alone), and **US12** (53
KiB by its writer's sketch, about 61 by the review's count of its 18 scenarios; the cure, if the
owner wants it, is `look` in a story of its own after US12). US9, which took the delivery from
US10, and US10 sit just inside (50 and 49). US1 must keep its help text, its field comments and
its helpers' doc comments to the plan's (§ The crate and its shared files (US1)); US12 writes
its refusal scenarios as tables (T110). The captures are in no story's diff. Do not grow a
story: no helper its scenarios do not need, no public item this plan does not name.
2. **Nobody edits a file US1 filled** (`types.rs`, `cli.rs`, `lib.rs`, `main.rs`,
   `verbs/mod.rs`, `tests/picture/main.rs`, `support.rs`, `tests/picture/types.rs`). Up to four
   stories build at once and seven come straight after US1: one that added a field, a derive or
   a `mod` line there would meet a neighbour doing the same. A type or helper a story lacks goes
   in that story's own file.
3. **A stub is filled, not reshaped.** Keep each verb's `run(args, env) -> Outcome`, and every
   name § What crosses a story boundary gives your file. US11 only adds to `verbs/make.rs`: US12
   builds beside it and calls `make::finish_once`.
4. **Write only your files.** They are your story's `writes` in § Refinement Record. No story
   writes under `fixtures/`, `crates/finder`, `crates/scope-node`, `scripts/ci/` or `.github/`.
5. **Exit 0 and the success line prove nothing.** In the trial ten runs had both and a wrong
   result. A call succeeded only when every rule of § The engine rules holds. A script with no
   `requires` line does nothing and exits 0: `requires 1.4.0` is always the first command.
6. **A new, empty work folder for every call, removed however it ends.** The engine once swept
   stale files into a result. Never reuse one, never resume in one, compare no file time.
7. **Read only whole lines that start with `log: `.** Lines can be torn; the engine's Python
   lines arrive anywhere, in good runs too. Never read standard error, `Sigma` (it prints `-nan`
   on an even picture), an execution time, or a `layer:` line with no label before it.
8. **Nothing the engine printed goes back into a script, and no text from a caller goes into
   one.** A script holds whole numbers and two-decimal numbers our own formatter printed from
   whole numbers, and one of two fall-off forms. Bounds are checked before `script` is called.
9. **The wait loop is the standard library's**: `try_wait`, a 20 ms sleep, `kill`, `wait`, as
   `crates/finder/src/imaging/astap.rs:305-319`. No async runtime, no thread, no signal handler.
   A timing test shortens the limit (`Siril::with_limits`, or the limit argument of `Work::run`)
   to 2 s and uses a stub that sleeps 200 s, a hundred times longer, which writes its process id
   before anything else: 2 s is long enough for that while many tests run at once, so the test
   cannot pass only most of the time.
10. **No test runs Siril**, needs a network or a model, or reads a real stack. The test stack is
    a header and zeros: no code path may read a sample of it. Golden script text is compared byte
    for byte with a capture; every number a test expects comes from the scenario or the
    captures' index, never from the code under test.
11. **JSON is compared as parsed values, never as bytes.** `serde_json` writes a map's keys
    sorted in this workspace and a struct's fields in their own order.
12. **Every refusal has its scenario in the story that owns it, with fixed words.** Every
    "changes nothing" has a scenario with the state already set: US10, US11 and US12 each hash
    every file under the scratch imaging folder before and after.
13. **No stand-in is pinned.** No scenario pins what a verb not yet built prints, and no story's
    test pins a value a later story changes. The simulated engine's answers are fixed by US7 and
    later stories rely on them as written there.
14. **Time comes in through `Env.now_s`.** No verb reads the system clock; `record::utc` is the
    crate's own routine; no time crate.
15. **One writer.** Every verb takes the hold on `PICTURES/writing` once its own flag and id
    rules pass, and clears the leftovers next, before it reads anything in the pictures folder.
    `picture.json` is written last, by a rename: it is the only proof that anything exists.
    `failed/` is never swept.
16. **No verb but `check` takes a path to a program**, and none reads one from the pictures
    folder. `picture.json`'s `engine.path` is for the record only.
17. **Words.** "finished picture", "picture program", "finish", "recipe", "picture engine",
    "measured area", "stack record", "fall-off" as spec.md § Glossary additions gives them (US13
    adds them to `GLOSSARY.md`). A stack is one run's picture. Say "box" (never crop), "small
    picture" (never preview or thumbnail), "part" (never crop or zoom), "the one writer" (never lock
    or lease), "rotation" of a sub (never turn), "black point" (never black level), "engine call"
    (never run), "the console machine" (never the Pi alone), and "the observer, or an assistant the
    observer runs" (never agent).
18. **Mount-neutral and private-free.** No constant names a camera, a focal length or a mount:
    every size comes from the stack. No committed text names a host, network, place, observer,
    home path, CPU count or machine timing; a test's own limit in milliseconds is fine.
19. **Doc comments and doc tests.** Every public item has a doc comment (`cargo doc` with
    warnings denied); `lib.rs` sets no `missing_docs` lint, because `types.rs`'s fields carry
    none, and neither do the fields of `cli.rs`'s structs (clap would print a field's doc comment
    as its flag's help). No comment holds a code block that would run as a doc test.
20. **A dependency is used where it is added** (`cargo-machete` in the queue): `clap`, `serde`,
    `serde_json` and `tempfile` by US1's own code, `image` by US3's.
21. **Each test its own scratch folders.** nextest runs every test as its own process, many at
    once: no shared folder, no fixed port, no environment set in the test process (the built
    program is given its environment by `support::run`).
22. **Three files are also written by draft 077**: `GLOSSARY.md`, `docs/architecture.md`,
    `docs/safety-and-security.md`. Whichever of 077 and 080 lands second re-anchors its cites
    and its Refinement Record's `merge_order` entries.
23. **Run 2's pins, as run.** The script's lines that had not been run when the design closed,
    the `neutral` limit with the fall-off step off, the settings file's three lines and the
    captures all come from run 2, and each is pinned as it ran (§ Prerequisites, item 2). No
    pick failed, so none left the spec. Do not bring back the three forms that left it: a box's
    `crop` line counting rows from the bottom (the engine counts from the top), a bound that a
    box be a pixel narrower and shorter than the measured area (a box may be as large), and
    `covered` read from its Mean (read its Max: one uncovered pixel cannot move a Mean printed
    to one decimal). A number in a `layer:` line may be under zero. `Min` is read of the fall-off
    figures only. `subsky` can refuse, and a `pm` can stop the script with no `Error in line`
    line: both end as `engine_failed`.

## Risks

- **Siril's finish is nearly as good, not as good** (N1, which the owner took: "Yes, good
  enough"): less faint nebula on shallow and very short stacks; the sky one level low. A real
  flat (084) is the cure.
- **A field with no sky, or a smooth object that fills it**: the fall-off model is fitted to the
  object. Two warnings and the guide's playbook for the first; no check sees the second (D7).
- **A caller that writes files by itself** can reset the cap, move the delivery or name another
  program, whatever the verbs refuse. The engine's path lies outside the pictures folder and the
  guide gives the allow rule with its condition. Words, not a lock.
- **A tie to Siril's wording.** A patch release may change a `log:` line. The reader then stops
  with `engine_unreadable`; it cannot pass a wrong picture. The captures are recorded again when
  the series moves.
- **Statistics that skip zeros** are not in the engine's manual; the recipe rests on them. The
  `zero_skip` figure proves it on every finish.
- **The gates never run Siril.** A script that is wrong but well-formed could land. The golden
  text is the text that ran; the owner's first real run has checksums to meet.
- **One object, one sky.** Every constant and limit is from M42 under a bright Moon.
- **Stories land with nobody watching, on a cheaper builder.** Small stories, own files, literal
  oracles, a pinned test set-up, types written out, nobody edits US1's files. The ladder gives a
  story two attempts by its own persona, then one by the closer.
- **US1's and US12's size** (81 % and 83 % of the line by their estimates, both past the
  design's margin; trap 1, owner approval 8) make them the two most likely to use the ladder; US9
  and US10 (about 78 % each) come next.
- **Cites move** if 077 lands first in the three shared files (trap 22).

## Builders

Scored on the five factors (the owner, 2026-12-05):

| Story | Size | Run/Track state, math, safety or server logic | Existing tests edited | Shared with stories beside it | Reworks a recent spec's code | Builder |
|---|---|---|---|---|---|---|
| US1 | 81 % | none: flags, types and test helpers written out | 0 | none | no | Sonnet |
| US2 | 71 % | a child process, a time limit and a kill | 0 | none | no | Sonnet |
| US3 | 60 % | counts and medians on decoded JPEGs | 0 | none | no | Sonnet |
| US4 | 23 % | plane geometry | 0 | none | no | Sonnet |
| US5 | 48 % | text into blocks | 0 | none | no | Sonnet |
| US6 | 63 % | text out; one sum on four numbers | 0 | none | no | Sonnet |
| US7 | 36 % | a painter | 0 | none | no | Sonnet |
| US8 | 63 % | the success tests of an engine call | 0 | none | no | Sonnet |
| US9 | 78 % | records, one line of text and the delivery | 0 | none | no | Sonnet |
| US10 | 77 % | refusals, one finish | 0 | none | no | Sonnet |
| US11 | 69 % | a word list in a fixed order | 0 | none | no | Sonnet |
| US12 | 83 % | bounds, caps, three verbs | 0 | none | no | Sonnet |
| US13 | 71 % | docs | 0 | none | no | Sonnet |
| US14 | 40 % | a header and a JSON file read | 0 | none | no | Sonnet |
| US15 | 56 % | one file kept, one writer | 0 | none | no | Sonnet |

Every story carries `persona: sonnet-implementer` (D10: "i want this to run on Sonnet 5.5 as
much as possible"; owner approval 6). All can be carried there: each writes only its own files,
edits no landed test, shares no file with a story beside it and holds no mount, Track or safety
logic; each has literal oracles; `types.rs` is given as text. None must stay on the stronger
builder. If the owner wants one there, it is US2: it holds the kill, the time limit and the wait
on a live child process. The cap on stories side by side is N7 (two: nine waves). No story edits
`ergane.yaml`; the ladder there promotes a story after two attempts with nobody asked.

## Prerequisites before this spec is flipped to `ready`

1. The owner answers N4 to N8 (spec.md § Owner decisions; N1 was answered on 2026-12-15: "Yes,
   good enough"; N2 and N3 were agreed on the decisions page the same day, each at (a), the
   recommendation the stories were drafted to) and owner approval 8's margin. Not met. The stories
   are drafted to each recommendation; an answer that departs from one re-drafts the stories it
   names before the flip: N4 US4 and US10; N5 US3, and US7 and US10, which
   call its checks; N6 US4 and US12; N7 no story's text (spec.md § Work Graph and tasks.md §
   Execution Order only); N8 the flag, warning and glossary words in US1, US3, US12 and US13;
   approval 8 US12 (and US13, which comes after it). Until then the spec stays `state: draft`,
   which the factory never dispatches.
2. **Run 2**: the seat ran, on Siril 1.4.5 (the Flathub build, its network cut, called as the
   adapter calls it, once through the guide's wrapper line), each call in a new empty work
   folder, 47 calls in all, 44 ending with status 0 and the three meant to fail with status 1.
   **Met on 2026-12-15.** What each item showed:
   1. the rule's script on the five real stacks: `picture.jpg` and `small.jpg` byte for byte the
      recipe experiment's files on all five, `area.jpg` the bytes of `small.jpg`; the figures
      `covered`, `clipped` and `sky` and the label lines read for the first time; every hard
      check passed on all five. `covered` is read by its maximum, not its mean;
   2. the same with the `subsky` options written out, and then the plane's line written out
      too: the same bytes and the same kept lines on all five, so all three lines are pinned
      written out;
   3. fall-off `none` on the five stacks and on a measured area that holds only the object's
      core: all ran; `neutral` within 10 everywhere (3.0 to 5.5, and 10.0 on the stack of 0.5 s
      subs), so its limit of 12 stands; on three of five stacks with sky the finish failed the
      hard check on pixels with a colour at zero, so the guide says the pick is for a field the
      object fills; on the core it passed and was not plainly better, so N3 stays (a);
   4. four box picks (inside the area; as wide and as high as the area; as wide but shorter; as
      high but narrower): `crop` counts rows from the top, a box may be as large as the area,
      and no box moved a printed figure or `area.jpg`;
   5. each tone pick at both ends of its bounds on the 201-sub stack: all ran, every bound
      stays; strength 50 failed the hard check `white`; `toned` at a sky of 0.04 read 12
      against its limit of 7.65, so it proves little there; `corners` read 37 at a sky of 0.20;
   6. the rule's script, and every pick at once, on a 384 × 256 piece of a stack: both ran, at
      the piece's own size with no `resample` line;
   7. one run with the three-line settings file the adapter writes and `LC_ALL=C`: the same
      JPEG bytes as item 1 and the same 262 kept lines; `Reading FITS` and `Saving JPG` print the
      bare names;
   8. `check` with its work folder hidden from the engine's sandbox: status 1, no `Welcome`
      line, one kept line saying the settings file could not be loaded; `check` gets its own
      words for it;
   9. a made-up stack with its sky near zero, five ways: three pictures that each fail a hard
      check, two engine errors, none passed; `subsky` refuses a sky under zero.
   **Not run**, each said as untried in the guide (owner approval 7): `check` with its work
   folder really under `/tmp` (a hidden folder stood in, and a listing from inside the sandbox
   showed it does not see the machine's `/tmp`); every pick at once on a full-size stack; a box
   or a tone pick together with fall-off `none` at full size; the tone picks on any stack but
   the 201-sub one; a sky near zero in all three colours at once; `covered` on a real stack with
   an uncovered pixel; the copy that stands in where a link cannot be made; the six trial
   captures again the adapter's way; and, from the design's list, Siril 1.4.6, another machine,
   the laptop, a stack stored bottom row first, a full disk, another object.
3. The captures are recorded from those runs, scrubbed and staged in
   `fixtures/finished-picture/siril/` with their README and index (owner approval 2), and a
   check that none holds a home path, a thread count or a run time has passed. Recorded,
   scrubbed and checked (eleven cases, 34 files, 63,997 bytes), and copied byte for byte into
   `fixtures/finished-picture/siril/` on this spec's branch, where the check passed again; not yet
   on `main`. Not met until they land, before any story is dispatched.
4. Every run 2 marker in this trio is replaced by what the runs showed; a pick whose run failed
   has left the spec. Met: no pick failed, and the three forms that left are
   named in Plan traps 23.
5. The adopt-first note, `docs/research/2026-12-15-night-to-finished-picture.md` (written on this
   spec's branch from surveys that were each checked by a refuter with a fresh context), itself
   read by a refuter with a fresh context. Not met.
6. One cynical review of this trio, folded. Met on 2026-12-15: three readers (the design and the
   code; the judge and the builder; the graph, the sizes and what could be adopted) found no
   blocker, 5 majors and 25 minors; every one is fixed or answered in the spec's working notes
   (`review/disposition.md`). The fold moved the crate's README to US2, the glossary to US13 and
   the delivery to US9, and put two stories' size margin to the owner (owner approval 8).
7. The validator and the dry preflight are clean: met after the review's fold on 2026-12-15
   (validator exit 0 with no finding, dry preflight 0 findings). § Refinement Record lists no
   `open_questions`, because the validator refuses a record that lists one and this draft's own
   checks must run while the owner decides; that is not a claim that nothing is open. The open
   decisions are item 1's, each with the stories it touches, and the record's preamble names
   them too. Met for the draft; not a sign that the flip may happen.
8. Every spec in `depends_on_landed` has landed on `main`: met at 0a57d1cd.
9. If 077 has landed first: this trio re-anchored on it (trap 22). Not needed at 0a57d1cd.
10. Not a gate on the build, only on the guide's copy line: `rsync` is on the console machine
    (one `rsync --version` there by the owner, when no run is on). Not met.

## Refinement Record

Drafted on 2026-12-15 against `main` at 0a57d1cd; nothing built or run by the drafting (§ What was
read). Writes come from the task text. Each story that first writes an existing file names the
landed spec story that last wrote it on `main` (`merge_order`; every such spec is in
`depends_on_landed`): `Cargo.lock` in US1; `GLOSSARY.md`, the root `README.md`,
`docs/architecture.md` and `docs/safety-and-security.md` in US13. `docs/README.md` has never been
written by a spec story (its last change is #588), so it has no entry. Every other file is new in
this spec. Later stories of this spec that write a file an earlier one wrote follow it through their
`depends_on_merged` edges (spec.md § Work Graph): no two stories that can build side by side write
one file, so no entry is `concurrent`. Every choice the record rests on is an owner decision or
approval in spec.md, open until the flip. The record carries no `open_questions` (the validator
refuses any, and this draft's checks must run before the owner answers); the open ones, by the
stories drafted to their recommendation, are N4 (US4, US10), N5
(US3, US7, US10), N6 (US4, US12), N8 (US1, US3, US12, US13) and owner approval 8's margin (US12); N7
touches no story's text. § Prerequisites, item 1, holds the flip until each is answered.

```yaml
version: 1
reviewed_revision: 0a57d1cd
stories:
  US1:
    tests:
      - path: crates/finished-picture/tests/picture/types.rs
        status: new
        disposition: add
        assertion: "Asked { area, cut: None, fall_off: FallOff::Bowl, tone: TonePicks::default() } is exactly the object with 'area' {'x': 8, 'y': 8, 'width': 368, 'height': ..."
        decision: "spec.md:US1-S1"
      - path: crates/finished-picture/tests/picture/types.rs
        status: new
        disposition: add
        assertion: "it answers true for 2026-01-16T02-00-00Z-M42, M42, try-1 and -, and false for the empty text, M 42, M42/1, M42_1, M.42, é and M42 followed by a line feed."
        decision: "spec.md:US1-S2"
      - path: crates/finished-picture/tests/picture/types.rs
        status: new
        disposition: add
        assertion: "Outcome::done(json!({'a': 1})) equals Outcome { json: json!({'a': 1}), exit: 0 }, Outcome::failed of the same object equals the same with exit 1, and ..."
        decision: "spec.md:US1-S3"
      - path: crates/finished-picture/tests/picture/types.rs
        status: new
        disposition: add
        assertion: "make with --imaging-dir I --pictures-dir P --run R --new --all and --stack S --stack-record J --label L --deliver D --simulate=black is Verb::Make with ..."
        decision: "spec.md:US1-S4"
      - path: crates/finished-picture/tests/picture/types.rs
        status: new
        disposition: add
        assertion: "--version exits 0 with standard output exactly finished-picture 0.1.0 and a line feed; --help exits 0 and its standard output holds each of check, make, ..."
        decision: "spec.md:US1-S5"
      - path: crates/finished-picture/tests/picture/types.rs
        status: new
        disposition: add
        assertion: "card('NAXIS1', '384') is exactly the 80 bytes NAXIS1, 2 spaces, =, 18 spaces, 384 and 50 spaces; stack_bytes(SMALL, Some(24)) is exactly 1,183,680 bytes ..."
        decision: "spec.md:US1-S6"
      - path: crates/finished-picture/tests/picture/types.rs
        status: new
        disposition: add
        assertion: "stack_record_json(&RecordSpec::small(2)) is exactly, as parsed values, the object with 'format': 'finder-stack/1', 'finder': '0.1.0', 'id': ..."
        decision: "spec.md:US1-S7"
    preserved_behavior:
      - "every landed test passes unchanged: no landed file changes but Cargo.lock, which gains one package block and moves no version"
      - "the root Cargo.toml is not edited: the workspace takes crates/* by itself"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture types::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
        - "owner approval 5: Cargo.toml and Cargo.lock (Principle IV)"
    writes:
      - crates/finished-picture/Cargo.toml
      - Cargo.lock
      - crates/finished-picture/src/lib.rs
      - crates/finished-picture/src/main.rs
      - crates/finished-picture/src/cli.rs
      - crates/finished-picture/src/types.rs
      - crates/finished-picture/src/verbs/mod.rs
      - crates/finished-picture/tests/picture/main.rs
      - crates/finished-picture/tests/picture/support.rs
      - crates/finished-picture/tests/picture/types.rs
      - crates/finished-picture/tests/picture/words.rs
      - crates/finished-picture/src/engine.rs
      - crates/finished-picture/src/siril/run.rs
      - crates/finished-picture/src/checks.rs
      - crates/finished-picture/src/cover.rs
      - crates/finished-picture/src/siril/read.rs
      - crates/finished-picture/src/siril/recipe.rs
      - crates/finished-picture/src/simulated.rs
      - crates/finished-picture/src/siril/mod.rs
      - crates/finished-picture/src/record.rs
      - crates/finished-picture/src/verbs/make.rs
      - crates/finished-picture/src/deliver.rs
      - crates/finished-picture/src/new.rs
      - crates/finished-picture/src/choose.rs
      - crates/finished-picture/src/verbs/finish.rs
      - crates/finished-picture/src/verbs/look.rs
      - crates/finished-picture/src/verbs/accept.rs
      - crates/finished-picture/src/saved.rs
      - crates/finished-picture/src/kept.rs
      - crates/finished-picture/src/hold.rs
      - crates/finished-picture/src/verbs/check.rs
      - crates/finished-picture/tests/picture/engine_call.rs
      - crates/finished-picture/tests/picture/checks.rs
      - crates/finished-picture/tests/picture/paint.rs
      - crates/finished-picture/tests/picture/cover.rs
      - crates/finished-picture/tests/picture/engine_lines.rs
      - crates/finished-picture/tests/picture/recipe.rs
      - crates/finished-picture/tests/picture/simulated.rs
      - crates/finished-picture/tests/picture/adapter.rs
      - crates/finished-picture/tests/picture/record.rs
      - crates/finished-picture/tests/picture/make.rs
      - crates/finished-picture/tests/picture/new.rs
      - crates/finished-picture/tests/picture/choose.rs
      - crates/finished-picture/tests/picture/saved.rs
      - crates/finished-picture/tests/picture/check.rs
      - crates/finished-picture/tests/picture/hold.rs
    no_write_reason: ""
    shared_writes:
      - path: Cargo.lock
        other_spec: 047-console-uses-the-database-that-fits
        other_story: US1
        disposition: merge_order
        reason: "080 depends_on_landed 047, whose US1 is the last spec story to change Cargo.lock (d3f8bd0f); later refreshes were no spec's"
    open_questions: []
  US2:
    tests:
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "the pairs are exactly engine_missing, the picture engine could not be started; engine_series, the picture engine is not in the series this program was made ..."
        decision: "spec.md:US2-S1"
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "they are exactly S/pics/M42/work-<p>-3 and S/pics/failed/M42, p being std::process::id() as the test reads it in the same process."
        decision: "spec.md:US2-S2"
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "the first answers Ok with path() exactly S/a/work, a folder that exists and is empty before the write and does not exist after the drop; S/b and S/file/work ..."
        decision: "spec.md:US2-S3"
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "it answers Ok with output equal to the capture's stdout.txt byte for byte; the stub's args file holds exactly the six lines -i, S/work/settings.ini, -d, ..."
        decision: "spec.md:US2-S4"
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "they answer engine_failed with step and detail exactly pm and [Error in line 12 ('pm'): invalid input image.]; load and [Error in line 4 ('load'): file not ..."
        decision: "spec.md:US2-S5"
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "the first answers engine_failed with step pm and detail exactly [Reading FITS: file zs, 1 layer(s), 4560x3024 pixels, 32 bits, Error in pixel math ..."
        decision: "spec.md:US2-S6"
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "the first three answer engine_unreadable with no step and no detail; nothing-run answers Ok with output equal to its stdout.txt, because the lines a finish ..."
        decision: "spec.md:US2-S7"
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "130 answers engine_ended with finish.exit exactly 130 and a line feed; 127 answers engine_failed; 128 answers engine_ended; the stub that kills itself ..."
        decision: "spec.md:US2-S8"
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "the call answers timed_out with no step and no detail; no process with the id in the pid file is left (/proc/<id> does not exist); the work folder holds ..."
        decision: "spec.md:US2-S9"
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "each answers engine_missing with no step and no detail, and its work folder holds finish.ssf equal to the script, an empty finish.out and finish.exit ..."
        decision: "spec.md:US2-S10"
      - path: crates/finished-picture/tests/picture/engine_call.rs
        status: new
        disposition: add
        assertion: "each answers a Transcript whose script, output and exit are that folder's finish.ssf, finish.out and finish.exit; in both folders those three files hold ..."
        decision: "spec.md:US2-S11"
      - path: crates/finished-picture/tests/picture/words.rs
        status: new
        disposition: add
        assertion: "it names each of check, make, finish, look and accept in backticks, and holds these three sentences word for word: 'The picture engine is Siril 1.4 (1.4.5 ..."
        decision: "spec.md:US2-S12"
    preserved_behavior:
      - "no file outside this story's three stubs, the words test stub and the new crate README changes: every landed test, and every test US1 wrote in the new crate, passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture engine_call::"
        - "cargo nextest run -p finished-picture --test picture words::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/engine.rs
      - crates/finished-picture/src/siril/run.rs
      - crates/finished-picture/tests/picture/engine_call.rs
      - crates/finished-picture/README.md
      - crates/finished-picture/tests/picture/words.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US3:
    tests:
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "it answers Ok with passed true and seventeen verdicts whose check names are, in order, size, covered, black, toned, zero_colour, zero_colour_jpeg, white, ..."
        decision: "spec.md:US3-S1"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "small_size answers 2,000 × 1,326, 2,000 × 1,325, 2,000 × 1,326, 1,326 × 2,000, 2,000 × 1,500 and 368 × 240 exactly (3,200 × 2,000 ÷ 4,832 is 1,324.503, ..."
        decision: "spec.md:US3-S2"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "the first, third and fourth answer passed false with the verdict size at ok false and words a saved picture is not the size asked, and every other verdict ..."
        decision: "spec.md:US3-S3"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "the first answers passed true with every verdict at ok true, and the second answers passed false with only the verdict size at ok false."
        decision: "spec.md:US3-S4"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "the picture decodes at 368 × 240 with 264,960 bytes, each within 2 of the painted byte; its share of pixels whose largest byte is at most 2 is within 0.002 ..."
        decision: "spec.md:US3-S5"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "the first answers passed false with black at ok false, value within 0.002 of 0.0232, limit 0.02 and words too much of the picture is black, and ..."
        decision: "spec.md:US3-S6"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "the first answers passed false with only white failed, at value within 0.0005 of 0.0058, limit 0.005 and words too much of the picture is burnt white; and ..."
        decision: "spec.md:US3-S7"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "the first answers passed false with only toned failed, at value within 1 of 10.0, limit within 0.001 of 22.95 and words the picture has no tone; the second ..."
        decision: "spec.md:US3-S8"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "the first answers passed false with only sky failed, at value within 1 of 9.4 (40 less 30.6), limit 8.0 and words the sky is too bright; and the second ..."
        decision: "spec.md:US3-S9"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "the first answers passed false with only neutral failed, of kind hard, at value within 1 of 10.0, limit 8.0 and words the sky is not neutral; the second ..."
        decision: "spec.md:US3-S10"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "the first answers passed true with only corners failed, of kind warning, at value within 0.5 of 30.6, limit 26.0 and words corner 31 under; and the second ..."
        decision: "spec.md:US3-S11"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "the first answers passed false with only covered failed and words part of the measured area holds no data; the second answers passed false with zero_colour ..."
        decision: "spec.md:US3-S12"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "it answers passed true; the verdicts at ok false are, in order, coverage_unknown, colour_lost, little_sky, fall_off_deep, cores_clipped, sky_near_zero and ..."
        decision: "spec.md:US3-S13"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "colour_lost is at ok false with words 1.0 % of pixels lost a colour for the first; little_sky is at ok true and neutral of kind hard for the second; ..."
        decision: "spec.md:US3-S14"
      - path: crates/finished-picture/tests/picture/checks.rs
        status: new
        disposition: add
        assertion: "it answers passed true; toned has value within 1 of 65.5 (the mean of the 108th and 109th of the 216 green tile medians, 31 and 100); sky has value within 1 ..."
        decision: "spec.md:US3-S15"
    preserved_behavior:
      - "no landed file changes but Cargo.lock, which gains one name in the new crate's own package block and no version: every landed test passes unchanged"
      - "the stub's public names stay: checks.rs keeps the signatures of plan.md § What crosses a story boundary, which US7, US8 and US10 are built against"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture checks::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
        - "owner approval 5: Cargo.toml and Cargo.lock (Principle IV)"
    writes:
      - crates/finished-picture/src/checks.rs
      - crates/finished-picture/tests/picture/checks.rs
      - crates/finished-picture/tests/picture/paint.rs
      - crates/finished-picture/Cargo.toml
      - Cargo.lock
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US4:
    tests:
      - path: crates/finished-picture/tests/picture/cover.rs
        status: new
        disposition: add
        assertion: "it answers exactly Ok(Area { x: 8, y: 8, width: 368, height: 240 }) for a stack of 384 × 256 (the whole stack less 8 px a side), Ok(Area { x: 8, y: 8, ..."
        decision: "spec.md:US4-S1"
      - path: crates/finished-picture/tests/picture/cover.rs
        status: new
        disposition: add
        assertion: "both answer exactly Ok(Area { x: 8, y: 8, width: 368, height: 240 }): 24 × 16 whole cells of 16 px, every one reached by all 24 subs, less 8 px a side; at ..."
        decision: "spec.md:US4-S2"
      - path: crates/finished-picture/tests/picture/cover.rs
        status: new
        disposition: add
        assertion: "the first answers exactly Area { x: 8, y: 8, width: 368, height: 240 }, every 16 px cell being reached by at least 9 of the 10 subs; and the second answers ..."
        decision: "spec.md:US4-S3"
      - path: crates/finished-picture/tests/picture/cover.rs
        status: new
        disposition: add
        assertion: "it answers exactly Area { x: 56, y: 24, width: 304, height: 192 } for 10.0 and Area { x: 24, y: 24, width: 304, height: 192 } for -10.0: each time a block ..."
        decision: "spec.md:US4-S4"
      - path: crates/finished-picture/tests/picture/cover.rs
        status: new
        disposition: add
        assertion: "it answers exactly Area { x: 40, y: 40, width: 320, height: 208 } for 6.0 and Area { x: 40, y: 24, width: 320, height: 208 } for -6.0, each the only place ..."
        decision: "spec.md:US4-S5"
      - path: crates/finished-picture/tests/picture/cover.rs
        status: new
        disposition: add
        assertion: "both answer Err(CoverRefusal::TooLittle), whose words() is exactly too little of the field is covered: in the first no 16 px cell is reached by 9 of the 10 ..."
        decision: "spec.md:US4-S6"
      - path: crates/finished-picture/tests/picture/cover.rs
        status: new
        disposition: add
        assertion: "both answer Err(CoverRefusal::TooLittle): the first block, Area { x: 56, y: 72, width: 272, height: 176 }, is under 192 px on its shorter side; the second, ..."
        decision: "spec.md:US4-S7"
      - path: crates/finished-picture/tests/picture/cover.rs
        status: new
        disposition: add
        assertion: "it answers Ok(()) for each of these cuts, given as x, y, width, height: (8, 8, 360, 240), the stack's own shape as high as the area; (16, 8, 360, 240), ..."
        decision: "spec.md:US4-S8"
      - path: crates/finished-picture/tests/picture/cover.rs
        status: new
        disposition: add
        assertion: "(0, 8, 360, 240) and (16, 16, 360, 240), whose bottom, 256, lies below the area's, 248, answer Err(CoverRefusal::Outside), words exactly the box must lie ..."
        decision: "spec.md:US4-S9"
    preserved_behavior:
      - "no file outside this story's two stubs changes: every landed test and every earlier test of this spec passes unchanged, and both functions are pure"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture cover::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/cover.rs
      - crates/finished-picture/tests/picture/cover.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US5:
    tests:
      - path: crates/finished-picture/tests/picture/engine_lines.rs
        status: new
        disposition: add
        assertion: "the answers are exactly: for check-ok [Version('1.4.5'), Running('requires'), Running('set32bits'), Running('setext'), Succeeded]; for nothing-run ..."
        decision: "spec.md:US5-S1"
      - path: crates/finished-picture/tests/picture/engine_lines.rs
        status: new
        disposition: add
        assertion: "each answer holds exactly one ErrorLine, whose text is that case's error_line in the index less its first five characters log:  (Error in line 1 ..."
        decision: "spec.md:US5-S2"
      - path: crates/finished-picture/tests/picture/engine_lines.rs
        status: new
        disposition: add
        assertion: "the first block is Version('1.4.5'), the index's engine_version; exactly one block is Normalised; of the Read blocks exactly one has the file stack.fits, ..."
        decision: "spec.md:US5-S3"
      - path: crates/finished-picture/tests/picture/engine_lines.rs
        status: new
        disposition: add
        assertion: "they are twelve, in the index's order (covered, clipped, fall_off_1, fall_off_2, sky, zero_skip, sky_share, black, sky_height, strength, midtone, ..."
        decision: "spec.md:US5-S4"
      - path: crates/finished-picture/tests/picture/engine_lines.rs
        status: new
        disposition: add
        assertion: "each answer's Figure blocks equal its entry's expect.figures list exactly and in order (twelve for finish-small-ok; ten, with no fall_off_1 or fall_off_2, ..."
        decision: "spec.md:US5-S5"
      - path: crates/finished-picture/tests/picture/engine_lines.rs
        status: new
        disposition: add
        assertion: "the answer is exactly four blocks: Running('stat'); a Figure named sky with mean -15.5, median -14.7, min -32.7, max 2.5 and mad Some(5.4); Running('stat'); ..."
        decision: "spec.md:US5-S6"
      - path: crates/finished-picture/tests/picture/engine_lines.rs
        status: new
        disposition: add
        assertion: "the answer is exactly Running('stat'), Running('pm'), MissingFigure('zero_skip'), Running('stat'), a Figure named sky_share with mean 43960.5, median ..."
        decision: "spec.md:US5-S7"
      - path: crates/finished-picture/tests/picture/engine_lines.rs
        status: new
        disposition: add
        assertion: "the answer is exactly MissingFigure('sky'), MissingFigure('black'), Succeeded: the first B&W layer: line after log: # FIGURE sky is that figure's line ..."
        decision: "spec.md:US5-S8"
      - path: crates/finished-picture/tests/picture/engine_lines.rs
        status: new
        disposition: add
        assertion: "the first answer is exactly Saved { file: 'area.jpg', quality: 92, layers: 3, size: Size { width: 368, height: 240 } }, Read { file: 'stack.fits', layers: ..."
        decision: "spec.md:US5-S9"
      - path: crates/finished-picture/tests/picture/engine_lines.rs
        status: new
        disposition: add
        assertion: "its sub-folders are exactly the eleven case names the index's cases holds; each holds a stdout.txt and an exit-code.txt, and each exit-code.txt is the ..."
        decision: "spec.md:US5-S10"
    preserved_behavior:
      - "no file outside this story's two stubs changes: every landed test and every test of an earlier story of 080 passes unchanged"
      - "the committed captures under fixtures/finished-picture/siril/ are only read, never written"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture engine_lines::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/siril/read.rs
      - crates/finished-picture/tests/picture/engine_lines.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US6:
    tests:
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "the text equals the committed capture fixtures/finished-picture/siril/finish-ok/script.ssf byte for byte: 103 lines, each ending in a line feed, the first # ..."
        decision: "spec.md:US6-S1"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "the text equals fixtures/finished-picture/siril/finish-small-ok/script.ssf byte for byte: 101 lines, the seventh crop 8 8 368 240, and no line resample ..."
        decision: "spec.md:US6-S2"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "the text equals fixtures/finished-picture/siril/finish-small-picked/script.ssf byte for byte: 87 lines, holding load c, pm '$s0$ * 0 + 400', pm '0.90 * $s$ ..."
        decision: "spec.md:US6-S3"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "the text equals the capture finish-ok's script.ssf with its lines 16 to 37 (from the first pm '$c_g$ + $c_b$' to the second pm '$c$ / max($m3$ / max($m3$), ..."
        decision: "spec.md:US6-S4"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "the first text equals the capture finish-ok's script.ssf with the line crop 1600 1200 2184 1448 put after its line 100 (the second load fin), 104 lines, ..."
        decision: "spec.md:US6-S5"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "each text equals the capture finish-ok's script.ssf with its line 65, pm 'min(3000, max(50, 1 / $s0$))', replaced by pm '$s0$ * 0 + 50' and by pm '$s0$ * 0 ..."
        decision: "spec.md:US6-S6"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "each text equals the capture finish-ok's script.ssf with its line 79, pm '0.88 * $s$ / (0.76 * $s$ + 0.12)', replaced by pm '0.96 * $s$ / (0.92 * $s$ + ..."
        decision: "spec.md:US6-S7"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "for 80 the text equals the capture finish-ok's script.ssf with six lines put after its line 76 (save i): pm 'max(1.80 * $v_r$ - 0.80 * $i$, 0)', save w_r, ..."
        decision: "spec.md:US6-S8"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: ", against the capture finish-ok's script.ssf, whose lines 98 and 102 are resample -maxdim=2000: the first is that text with line 7 crop 8 8 2000 1326 and ..."
        decision: "spec.md:US6-S9"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "ID is r1; FIRST_LINE is # finished-picture recipe r1; check_script() equals fixtures/finished-picture/siril/check-ok/script.ssf byte for byte, the three ..."
        decision: "spec.md:US6-S10"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "it answers Ok with covered true; clipped within 0.000001 of 0.000122; sky_share within 0.0001 of 0.7422; zero_colour within 0.00001 of 0.00626; strength ..."
        decision: "spec.md:US6-S11"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "every answer is Ok; unchanged, covered is true and fall_off_depth is within 0.0001 of 0.0333, worked as (1 − (3820.5 ÷ 3928.4) × (3920.5 ÷ 3931.4)) × 53,248 ..."
        decision: "spec.md:US6-S12"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "it answers Err(Unreadable(words)) with exactly these words: with no midtone figure, the figure midtone was not printed; with no fall_off_2 figure, the ..."
        decision: "spec.md:US6-S13"
      - path: crates/finished-picture/tests/picture/recipe.rs
        status: new
        disposition: add
        assertion: "every text starts with the lines # finished-picture recipe r1 and requires 1.4.0; ends with a line feed; holds no empty line and no character but printable ..."
        decision: "spec.md:US6-S14"
    preserved_behavior:
      - "no file outside this story's two stubs changes: every landed test and every test of an earlier story of 080 passes unchanged"
      - "the committed captures under fixtures/finished-picture/siril/ are only read: their scripts are the golden text, never rewritten to fit the code"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture recipe::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/siril/recipe.rs
      - crates/finished-picture/tests/picture/recipe.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US7:
    tests:
      - path: crates/finished-picture/tests/picture/simulated.rs
        status: new
        disposition: add
        assertion: "LOOKS is exactly black, burnt, cast, untoned, short, uncovered, zero_colour, little_sky, sky_near_zero, not_normalised, engine_missing, engine_series, ..."
        decision: "spec.md:US7-S1"
      - path: crates/finished-picture/tests/picture/simulated.rs
        status: new
        disposition: add
        assertion: "it answers Ok; support::hash_tree of the scratch folder lists exactly picture.jpg, small.jpg, area.jpg, finish.ssf, finish.out and finish.exit under ..."
        decision: "spec.md:US7-S2"
      - path: crates/finished-picture/tests/picture/simulated.rs
        status: new
        disposition: add
        assertion: "the second's picture.jpg is 2,080 × 1,040 and its small.jpg and area.jpg 2,000 × 1,000; the third's picture.jpg and small.jpg are 1,040 × 520 and its ..."
        decision: "spec.md:US7-S3"
      - path: crates/finished-picture/tests/picture/simulated.rs
        status: new
        disposition: add
        assertion: "the first's picture.jpg and small.jpg are 192 × 128 and its area.jpg 368 × 240, its picture.jpg pixel (5, 5) is (26, 26, 26) and pixel (96, 64) is (105, 80, ..."
        decision: "spec.md:US7-S4"
      - path: crates/finished-picture/tests/picture/simulated.rs
        status: new
        disposition: add
        assertion: "every check answers passed false, and its verdicts of kind hard at ok false are exactly black then zero_colour_jpeg for black, white for burnt, neutral for ..."
        decision: "spec.md:US7-S5"
      - path: crates/finished-picture/tests/picture/simulated.rs
        status: new
        disposition: add
        assertion: "each answers Ok with three pictures of 368 × 240 and the measures covered true, clipped 0, zero_colour 0.005, sky_share 0.8, fall_off_depth 0.25, ..."
        decision: "spec.md:US7-S6"
      - path: crates/finished-picture/tests/picture/simulated.rs
        status: new
        disposition: add
        assertion: "each answers Err whose word.as_str() is that look, with step none and detail empty; pictures/M42/finishes/1 holds no file; and pictures/failed/M42 holds ..."
        decision: "spec.md:US7-S7"
      - path: crates/finished-picture/tests/picture/simulated.rs
        status: new
        disposition: add
        assertion: "the two picture.jpg files are equal byte for byte, and so are the two small.jpg files and the two area.jpg files."
        decision: "spec.md:US7-S8"
    preserved_behavior:
      - "no file outside this story's two stubs changes: every landed test, and every test of US1, US2 and US3, passes unchanged"
      - "the simulated engine starts no program and reads no stack, so no gate needs Siril"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture simulated::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/simulated.rs
      - crates/finished-picture/tests/picture/simulated.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US8:
    tests:
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "exactly the first three answer true and the other ten false; SERIES_MIN is (1, 4, 5); and the name is siril."
        decision: "spec.md:US8-S1"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "it answers Ok with the id exactly name siril, version 1.4.5 and path the stub's path as text; the stub's copy script.ssf equals the capture check-ok's ..."
        decision: "spec.md:US8-S2"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "the first three answer engine_series with no step and the detail exactly [Welcome to siril 1.4.4 for linux (x86_64) - CLI], [Welcome to siril 1.5.0 for ..."
        decision: "spec.md:US8-S3"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "it answers Ok; S/pics/M42/finishes/1 holds exactly picture.jpg, small.jpg, area.jpg, finish.ssf, finish.out and finish.exit, the pictures with the bytes the ..."
        decision: "spec.md:US8-S4"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "clipped is 0.0011551 (65610.7 ÷ 65535 − 1), sky_share 0.9511315 (2 × 63933.7 ÷ 65535 − 1), zero_colour 0.0029328 (65727.2 ÷ 65535 − 1), midtone 0.4632349 ..."
        decision: "spec.md:US8-S5"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "each answers Ok with engine_version 1.4.5, normalised true and figures equal, name for name and number for number, to the list the captures' index holds for ..."
        decision: "spec.md:US8-S6"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "the text as it is answers Ok, and so do a copy whose small.jpg line says 368x239 pixels (one pixel short on the short side) and a copy without the line log: ..."
        decision: "spec.md:US8-S7"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "each answers engine_unreadable: the layer: line after log: # FIGURE sky taken out; the line log: # FIGURE black taken out, its layer: line kept; the line ..."
        decision: "spec.md:US8-S8"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "it answers engine_unreadable; S/pics/M42/finishes/1 is empty; S/pics/failed/M42 holds exactly finish.ssf equal to the capture finish-small-ok's script.ssf, ..."
        decision: "spec.md:US8-S9"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "each of these answers engine_wrote_nothing, with S/pics/M42/finishes/1 empty and S/pics/failed/M42 holding that call's finish.ssf, finish.out and ..."
        decision: "spec.md:US8-S10"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "the first answers engine_wrote_nothing and the stack file then holds those 10 bytes; the second answers engine_failed with step pm and the detail [Error in ..."
        decision: "spec.md:US8-S11"
      - path: crates/finished-picture/tests/picture/adapter.rs
        status: new
        disposition: add
        assertion: "both answer timed_out; S/pics/failed/check/finish.exit and S/pics/failed/M42/finish.exit each hold exactly timed out and a line feed; S/pics/M42/finishes/1 ..."
        decision: "spec.md:US8-S12"
    preserved_behavior:
      - "no file outside this story's two stubs changes: every landed test, and every test of US1, US2, US3, US5 and US6 in the new crate, passes unchanged; siril/mod.rs keeps the three pub mod lines US1 wrote"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture adapter::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/siril/mod.rs
      - crates/finished-picture/tests/picture/adapter.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US9:
    tests:
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "it answers exactly 2026-01-16T02:00:00Z for the first two (a part of a second is dropped), 1970-01-01T00:00:00Z, 2000-02-29T23:59:59Z, 2100-03-01T00:00:00Z ..."
        decision: "spec.md:US9-S1"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "the first equals exactly {'kind': 'run', 'run': '2026-01-16T02-00-00Z-M42', 'file': '/data/runs/2026-01-16T02-00-00Z-M42/stack.fits', 'bytes': 1183680, ..."
        decision: "spec.md:US9-S2"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "it equals exactly the object with format finished-picture/1, program the text finished-picture  followed by env!('CARGO_PKG_VERSION') as the test is built ..."
        decision: "spec.md:US9-S3"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "record::picture_dir(PIC, 'a') is PIC/a and record::finish_dir of PIC/a and 3 is PIC/a/finishes/3; every read answers Ok(Some(r)) with r equal to the record ..."
        decision: "spec.md:US9-S4"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "it answers an Err, and the hashes of every file under P are equal before and after, so the picture.json already there is unchanged."
        decision: "spec.md:US9-S5"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "none and empty answer Ok(None), cut answers an Err, and each of the other three reads answers an Err."
        decision: "spec.md:US9-S6"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "the folder holds exactly recipe.json and checks.json; the parsed file holds format finished-picture-recipe/1, n 2, by pick, asked equal to {'area': {'x': 8, ..."
        decision: "spec.md:US9-S7"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "the parsed file equals exactly {'format': 'finished-picture-checks/1', 'passed': false, 'checks': [...]} with one object for each verdict, in that order, ..."
        decision: "spec.md:US9-S8"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "it answers exactly M42 · console stack · 201 of 206 subs of 5 s · 16 min 45 s · 78 % of the field · cores clipped · Siril 1.4.5 · finish 1, then simulated ..."
        decision: "spec.md:US9-S9"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "each answer is exactly L with one piece replaced: sub_exposure_ms 500.0, 1250.0 and 60000.0 give of 0.5 s, of 1.25 s and of 60 s for of 5 s; exposure_s ..."
        decision: "spec.md:US9-S10"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "it answers exactly: with target null and id 2026-01-16T02-00-00Z, L with M42 replaced by 2026-01-16T02-00-00Z; with source kind stack, L; with warnings ..."
        decision: "spec.md:US9-S11"
      - path: crates/finished-picture/tests/picture/record.rs
        status: new
        disposition: add
        assertion: "deliver_not_accepted answered D/2026-01-16T02-00-00Z-M42-not-accepted.jpg; the first accept answers an Err, and D then holds ..."
        decision: "spec.md:US9-S12"
    preserved_behavior:
      - "no file outside this story's three changes: record.rs, deliver.rs and the record test module were US1's stubs, so every landed test and every test of an earlier 080 story passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture record::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/record.rs
      - crates/finished-picture/src/deliver.rs
      - crates/finished-picture/tests/picture/record.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US10:
    tests:
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "it exits 0 and prints exactly {'pictures': [{'id': '2026-01-16T02-00-00Z-M42', 'word': 'made', 'line': 'simulated engine · M42 · console stack · 24 of 24 ..."
        decision: "spec.md:US10-S1"
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "the first exits 1 and prints exactly {'pictures': [{'id': '2026-01-16T02-00-00Z-M42', 'word': 'not accepted', 'reason': 'too much of the picture is black', ..."
        decision: "spec.md:US10-S2"
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "the first exits 1 and prints exactly {'pictures': [{'id': '2026-01-16T02-00-00Z-M42', 'word': 'engine failed', 'error': 'engine_failed', 'message': 'the ..."
        decision: "spec.md:US10-S3"
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "each exits 2 and prints exactly {'error': '--pictures-dir is required'}, {'error': 'make takes one of --run, --new or --stack'} twice, {'error': ..."
        decision: "spec.md:US10-S4"
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "the first exits 2 with exactly {'error': 'no such imaging folder'} and each of the other five exits 2 with exactly {'error': 'the pictures folder, the ..."
        decision: "spec.md:US10-S5"
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "each exits 2 and prints exactly {'error': 'no such simulated look'}, then {'error': 'this program has no picture engine: run check --engine PATH'}, then ..."
        decision: "spec.md:US10-S6"
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "the first exits 2 with exactly {'error': 'no such run'}; the second exits 2 with exactly {'error': 'already made: use finish, or remove its folder'}; the ..."
        decision: "spec.md:US10-S7"
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "each exits 1 and prints exactly {'pictures': [{'id': ID, 'word': 'refused', 'reason': R}]} with R, in that order, no stack, no stack record, not ended, the ..."
        decision: "spec.md:US10-S8"
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "it answers Ok with the entry n 1, made_at 1768528800.0, made_utc 2026-01-16T02:00:00Z, by Rule, note '', passed true, and failed and warnings empty; ..."
        decision: "spec.md:US10-S9"
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "the first answers an Err whose word is ErrorWord::EngineFailed and the second one whose word is ErrorWord::EngineUnreadable; after each of those two no ..."
        decision: "spec.md:US10-S10"
      - path: crates/finished-picture/tests/picture/make.rs
        status: new
        disposition: add
        assertion: "it exits 2 and prints exactly {'error': 'another finished-picture is writing in this pictures folder'}; every file under PIC, writing, ..."
        decision: "spec.md:US10-S11"
    preserved_behavior:
      - "no file outside this story's two changes: make.rs and the make test module were US1's stubs, so every landed test and every test of an earlier 080 story passes unchanged; nothing under a test's imaging folder is written (US10-S1, US10-S5, US10-S8)"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture make::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/verbs/make.rs
      - crates/finished-picture/tests/picture/make.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US11:
    tests:
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "it exits 0 and prints {'pictures': [...]} with exactly two entries in this order: the first with id 2026-01-16T02-00-00Z-M42, word made, state accepted, ..."
        decision: "spec.md:US11-S1"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "it exits 0 and prints exactly {'pictures': [{'id': '2026-01-16T02-00-00Z-M42', 'word': 'already made'}, {'id': '2026-01-16T03-00-00Z-M45', 'word': 'already ..."
        decision: "spec.md:US11-S2"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "it exits 1 and prints exactly {'pictures': [{'id': '2026-01-16T02-00-00Z-M42', 'word': 'refused', 'reason': 'another picture has this id'}]}, ..."
        decision: "spec.md:US11-S3"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "it exits 1 and prints exactly {'pictures': [{'id': '2026-01-16T02-00-00Z-M42', 'word': 'no stack'}, {'id': '2026-01-16T02-10-00Z-M42', 'word': 'no stack'}, ..."
        decision: "spec.md:US11-S4"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "the first folder's make --new exits 0 with the words, in id order, older night, older night, made; its make --new --all exits 0 with made, too few subs, ..."
        decision: "spec.md:US11-S5"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "it exits 0 with the words, in id order, made, no stack, made (the run that never ended counts as ended at its start, T + 3,600: 28,000 s before T + 31,600 ..."
        decision: "spec.md:US11-S6"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "it exits 0 with the words, in id order, too few subs, made, planet, planet, too few subs, and the only folder directly under P is 2026-01-16T02-10-00Z-M42."
        decision: "spec.md:US11-S7"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "it exits 1 with exactly two entries: the first with id 2026-01-16T02-00-00Z-M42 and word made, the second exactly {'id': '2026-01-16T03-00-00Z-M45', 'word': ..."
        decision: "spec.md:US11-S8"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "the first exits 1 and prints exactly {'pictures': [{'id': '2026-01-16T02-00-00Z-M42', 'word': 'engine failed', 'error': 'engine_failed', 'message': 'the ..."
        decision: "spec.md:US11-S9"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "it exits 1 and prints exactly {'pictures': [{'id': '2026-01-16T02-00-00Z-M42', 'word': 'not accepted', 'reason': 'too much of the picture is black', 'line': ..."
        decision: "spec.md:US11-S10"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "each exits 0 with one entry whose word is made; try-1's line is simulated engine · M42 · console stack · 24 of 24 subs of 5 s · 2 min · 90 % of the field · ..."
        decision: "spec.md:US11-S11"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "each exits 2 and prints exactly {'error': WORDS}: --pictures-dir P --new gives --imaging-dir is required; --pictures-dir P --new --stack F --label a gives ..."
        decision: "spec.md:US11-S12"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "the first exits 2 and prints exactly {'error': 'already made: use finish, or remove its folder'} and leaves every file under P but P/writing with the same ..."
        decision: "spec.md:US11-S13"
      - path: crates/finished-picture/tests/picture/new.rs
        status: new
        disposition: add
        assertion: "the two hashes are equal: the same files, each with the same length and hash."
        decision: "spec.md:US11-S14"
    preserved_behavior:
      - "make --run and every scenario of US10 pass unchanged: this story only adds routes and refusals to run in crates/finished-picture/src/verbs/make.rs and keeps finish_once, make_one, FinishJob and MakeJob as US10 left them"
      - "no file outside this story's three changes: every landed test passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture new::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/new.rs
      - crates/finished-picture/tests/picture/new.rs
      - crates/finished-picture/src/verbs/make.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US12:
    tests:
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "it exits 0 and prints exactly {'id': '2026-01-16T02-00-00Z-M42', 'finish': 2, 'passed': true, 'failed': [], 'warnings': [], 'pictures': {'picture': ..."
        decision: "spec.md:US12-S1"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the first exits 0 with 'finish': 3 and no key engine_version_differs, finish 3's recipe.json asked equals finish 2's as parsed JSON with by pick, and finish ..."
        decision: "spec.md:US12-S2"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the first seven print finish 2 to 8 in that order, and the asked of their recipe.json, as parsed JSON, hold: tone {'strength': 50, 'sky_hundredths': 4, ..."
        decision: "spec.md:US12-S3"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "each exits 2 and prints exactly {'error': WORDS}, WORDS being in that order: --pictures-dir is required three times; a picture id is required three times; a ..."
        decision: "spec.md:US12-S4"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "each exits 2 and prints exactly {'error': WORDS}, WORDS being in that order: --note is required twice; the note must be at most 200 characters; finish needs ..."
        decision: "spec.md:US12-S5"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "each exits 2 and prints exactly {'error': WORDS}, WORDS being: the box must be four whole numbers X,Y,W,H for the four boxes; fall-off must be bowl or none; ..."
        decision: "spec.md:US12-S6"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the first two each exit 2 and print exactly {'error': 'the box must lie inside the measured area'}, and leave every file under P but P/writing with the ..."
        decision: "spec.md:US12-S7"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the first exits 2 and prints exactly {'error': 'the box must have the stack's shape within 2 %'} and leaves every file under P but P/writing with the length ..."
        decision: "spec.md:US12-S8"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the first exits 2 and prints exactly {'error': 'the box must be at least 1/16 of the stack's area'} and leaves every file under P but P/writing with the ..."
        decision: "spec.md:US12-S9"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the first exits 2 and prints exactly {'error': 'this picture was made by a real engine'}, the second exits 2 and prints exactly {'error': 'this program has ..."
        decision: "spec.md:US12-S10"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the first exits 1 and prints exactly {'id': '2026-01-16T02-00-00Z-M42', 'error': 'engine_failed', 'message': 'the picture engine stopped with an error', ..."
        decision: "spec.md:US12-S11"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the first exits 2 and prints exactly {'error': 'the stack has changed since this picture was made'}, the second exits 2 and prints exactly {'error': 'the ..."
        decision: "spec.md:US12-S12"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "it exits 0 and prints exactly {'id': '2026-01-16T02-00-00Z-M42', 'finish': 1, 'parts': ['<F>/part-1.jpg', '<F>/part-2.jpg', '<F>/part-3.jpg']} with <F> the ..."
        decision: "spec.md:US12-S13"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "after the first P/work-1-check no longer exists; the first exits 0 with parts the whole paths of part-1.jpg and part-2.jpg in ..."
        decision: "spec.md:US12-S14"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the first exits 2 with exactly {'error': '--at is required'}; the next five each exit 2 with exactly {'error': '--at must be two whole numbers X,Y inside ..."
        decision: "spec.md:US12-S15"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "accept exits 0 and prints exactly {'id': '2026-01-16T02-00-00Z-M42', 'accepted': 2, 'line': 'simulated engine · M42 · console stack · 24 of 24 subs of 5 s · ..."
        decision: "spec.md:US12-S16"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the finish exits 0 with 'finish': 2 and 'passed': true; the accept exits 0 with delivered the whole paths of 2026-01-16T02-00-00Z-M42.jpg and ..."
        decision: "spec.md:US12-S17"
      - path: crates/finished-picture/tests/picture/choose.rs
        status: new
        disposition: add
        assertion: "the finish exits 1 and prints exactly {'id': '2026-01-16T02-00-00Z-M42', 'finish': 2, 'passed': false, 'failed': ['white'], 'reason': 'too much of the ..."
        decision: "spec.md:US12-S18"
    preserved_behavior:
      - "make, check and every scenario of US1 to US10, US14 and US15 pass unchanged: this story fills only its own stubs and calls finish_once, accept, read_stack, check_cut, decode, encode and the record's readers and writers as they stand"
      - "no file outside this story's five changes: every landed test passes unchanged"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture choose::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/choose.rs
      - crates/finished-picture/src/verbs/finish.rs
      - crates/finished-picture/src/verbs/look.rs
      - crates/finished-picture/src/verbs/accept.rs
      - crates/finished-picture/tests/picture/choose.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US13:
    tests:
      - path: crates/finished-picture/tests/picture/words.rs
        status: new
        disposition: add
        assertion: "its first line is # Finished pictures; its level-2 headings are, in this order and no others: ## What the picture program does, ## Build it, ## The engine ..."
        decision: "spec.md:US13-S1"
      - path: crates/finished-picture/tests/picture/words.rs
        status: new
        disposition: add
        assertion: "each of these is one of them, whole: #!/bin/sh;  exec flatpak run --die-with-parent --unshare=network --env=PIP_NO_INDEX=1 --env=LC_ALL=C ..."
        decision: "spec.md:US13-S2"
      - path: crates/finished-picture/tests/picture/words.rs
        status: new
        disposition: add
        assertion: "the guide holds the rows | Finishes of one picture | at most 8 |, | Failed engine calls of one picture | at most 8 |, | Parts of one finish | at most 6 |, | ..."
        decision: "spec.md:US13-S3"
      - path: crates/finished-picture/tests/picture/words.rs
        status: new
        disposition: add
        assertion: "it holds each of:  Approve make and check yourself. ;  An allow rule may cover finish, look, accept and reading the pictures folder, and nothing else. ;  ..."
        decision: "spec.md:US13-S4"
      - path: crates/finished-picture/tests/picture/words.rs
        status: new
        disposition: add
        assertion: "it holds each of:  On three of five real stacks with sky, a finish with --fall-off none failed the hard check on pixels that lost a colour, so that pick is ..."
        decision: "spec.md:US13-S5"
      - path: crates/finished-picture/tests/picture/words.rs
        status: new
        disposition: add
        assertion: "it holds Only Siril 1.4.5, the Flathub build, on Linux x86-64 has been run. and then These have not been tried:, after which it holds list items holding ..."
        decision: "spec.md:US13-S6"
      - path: crates/finished-picture/tests/picture/words.rs
        status: new
        disposition: add
        assertion: "the crate's README ends with How a night's stacks become finished pictures, from installing the engine to letting an assistant choose a finish, is in [the ..."
        decision: "spec.md:US13-S7"
      - path: crates/finished-picture/tests/picture/words.rs
        status: new
        disposition: add
        assertion: "docs/architecture.md holds, after ### An imaging run and before ## Safety in the design, the heading ### A saved stack becomes a finished picture followed ..."
        decision: "spec.md:US13-S8"
      - path: crates/finished-picture/tests/picture/words.rs
        status: new
        disposition: add
        assertion: "the 36 lines directly after the line _Avoid_: reference frame, key frame, master and one blank line are nine entries of four lines each (a bold term line, a ..."
        decision: "spec.md:US13-S9"
    preserved_behavior:
      - "crates/finder/tests/console/pairing_docs.rs passes unchanged: README.md keeps the three sentences it pins and docs/safety-and-security.md the six; US13 adds one row and one bullet and changes no other line of either"
      - "US2's test in crates/finished-picture/tests/picture/words.rs passes unchanged: US13 adds tests after it and appends one paragraph to the crate's README after US2's last"
      - "the twelve landed tests that read GLOSSARY.md entries pass unchanged: it gains nine entries between Reference sub and Imaging solver and loses none"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture words::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - GLOSSARY.md
      - docs/guide/finished-picture.md
      - crates/finished-picture/README.md
      - docs/README.md
      - README.md
      - docs/architecture.md
      - docs/safety-and-security.md
      - crates/finished-picture/tests/picture/words.rs
    no_write_reason: ""
    shared_writes:
      - path: GLOSSARY.md
        other_spec: 075-focus-knows-tonights-optics
        other_story: US2
        disposition: merge_order
        reason: "080 depends_on_landed 075, whose US2 last changed GLOSSARY.md (e56cc82d)"
      - path: README.md
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US10
        disposition: merge_order
        reason: "080 depends_on_landed 062, whose US10 last changed README.md (f1f3b216)"
      - path: docs/architecture.md
        other_spec: 062-console-keeps-a-setup-checklist
        other_story: US10
        disposition: merge_order
        reason: "080 depends_on_landed 062, whose US10 last changed docs/architecture.md (f1f3b216)"
      - path: docs/safety-and-security.md
        other_spec: 056-console-opens-to-a-paired-phone
        other_story: US4
        disposition: merge_order
        reason: "080 depends_on_landed 056, whose US4 is the last spec story to change the safety page (c9b24804); #441 and #601 were no spec's"
    open_questions: []
  US14:
    tests:
      - path: crates/finished-picture/tests/picture/saved.rs
        status: new
        disposition: add
        assertion: "it answers Ok(Saved) with file the run folder joined with stack.fits, as text; bytes 1,183,680 (a 2,880-byte header and 410 blocks of 2,880 for 384 × 256 × ..."
        decision: "spec.md:US14-S1"
      - path: crates/finished-picture/tests/picture/saved.rs
        status: new
        disposition: add
        assertion: "it answers Ok(Saved) with nsubs Some(3) and record Some of a StackRecord with target None, started_at 1768528800.0, ended_at Some(1768530200.0), taken 6, ..."
        decision: "spec.md:US14-S2"
      - path: crates/finished-picture/tests/picture/saved.rs
        status: new
        disposition: add
        assertion: "it answers exactly Ok(StackRecord) with target Some('M42'), started_at 1768528800.0, ended_at None, taken 0, stacked 0, exposure_s 0.0, sub_exposure_ms 0.0, ..."
        decision: "spec.md:US14-S3"
      - path: crates/finished-picture/tests/picture/saved.rs
        status: new
        disposition: add
        assertion: "each answers Err(SavedRefusal::Unreadable), whose words() is exactly the stack file cannot be read."
        decision: "spec.md:US14-S4"
      - path: crates/finished-picture/tests/picture/saved.rs
        status: new
        disposition: add
        assertion: "with card 1 support::card('BITPIX', '-64'), card 2 card('NAXIS', '2'), card 5 card('NAXIS3', '1'), or card 3 made 80 spaces, it answers ..."
        decision: "spec.md:US14-S5"
      - path: crates/finished-picture/tests/picture/saved.rs
        status: new
        disposition: add
        assertion: "the 384 × 256 stack with NSUBS 24 cut to 1,183,679 bytes, and the same with 2,880 zero bytes added (1,186,560 bytes), each answer ..."
        decision: "spec.md:US14-S6"
      - path: crates/finished-picture/tests/picture/saved.rs
        status: new
        disposition: add
        assertion: "it answers Ok(Saved) with size 384 × 256, bytes 1,183,680, nsubs None and record None; with the card NSUBS = 24 / stacked subs added before END it answers ..."
        decision: "spec.md:US14-S7"
      - path: crates/finished-picture/tests/picture/saved.rs
        status: new
        disposition: add
        assertion: "both answer Err(SavedRefusal::NoStackRecord), whose words() is exactly no stack record; and a run folder holding that stack cut to 1,183,679 bytes and no ..."
        decision: "spec.md:US14-S8"
      - path: crates/finished-picture/tests/picture/saved.rs
        status: new
        disposition: add
        assertion: "both answer Err(SavedRefusal::RecordUnreadable), whose words() is exactly the stack record cannot be read, for each of: the text { (not JSON); format set to ..."
        decision: "spec.md:US14-S9"
      - path: crates/finished-picture/tests/picture/saved.rs
        status: new
        disposition: add
        assertion: "each answers Err(SavedRefusal::AnotherStack), whose words() is exactly the stack record is of another stack: a 384 × 256 test stack with NSUBS 23; a 400 × ..."
        decision: "spec.md:US14-S10"
    preserved_behavior:
      - "no file outside this story's two stubs changes: every landed test and every earlier test of this spec passes unchanged, and the reader only reads the files it is given"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture saved::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/saved.rs
      - crates/finished-picture/tests/picture/saved.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
  US15:
    tests:
      - path: crates/finished-picture/tests/picture/check.rs
        status: new
        disposition: add
        assertion: "engine_file answers exactly S/x/finished-picture/engine.json, S/h/.config/finished-picture/engine.json and None; ENGINE_FORMAT is finished-picture-engine/1; ..."
        decision: "spec.md:US15-S1"
      - path: crates/finished-picture/tests/picture/check.rs
        status: new
        disposition: add
        assertion: "the call answers exit 0 and exactly {'engine': {'name': 'siril', 'version': '1.4.5', 'path': 'S/bin/stub'}, 'kept': true}; C then holds only ..."
        decision: "spec.md:US15-S2"
      - path: crates/finished-picture/tests/picture/check.rs
        status: new
        disposition: add
        assertion: "the stub answers exit 1 and exactly {'error': 'engine_series', 'message': 'the picture engine is not in the series this program was made for', 'detail': ..."
        decision: "spec.md:US15-S3"
      - path: crates/finished-picture/tests/picture/check.rs
        status: new
        disposition: add
        assertion: "the first answers exit 1 and exactly {'error': 'engine_failed', 'message': 'the picture engine stopped with an error', 'detail': ['Settings could not be ..."
        decision: "spec.md:US15-S4"
      - path: crates/finished-picture/tests/picture/check.rs
        status: new
        disposition: add
        assertion: "the first answers exit 0 and exactly {'engine': {'name': 'siril', 'version': '1.4.5', 'path': X}, 'kept': false}, X the stub's whole path, and the kept ..."
        decision: "spec.md:US15-S5"
      - path: crates/finished-picture/tests/picture/check.rs
        status: new
        disposition: add
        assertion: "each answers exit 2 and exactly one object, in that order {'error': '--pictures-dir is required'} twice, {'error': '--simulate cannot be used with ..."
        decision: "spec.md:US15-S6"
      - path: crates/finished-picture/tests/picture/check.rs
        status: new
        disposition: add
        assertion: "Some('') and Some('black') answer an engine whose name() is simulated; Some('nope') answers Err('no such simulated look'); None under C answers an engine ..."
        decision: "spec.md:US15-S7"
      - path: crates/finished-picture/tests/picture/hold.rs
        status: new
        disposition: add
        assertion: "the first and the third answer Ok; the second answers Err('another finished-picture is writing in this pictures folder'); the one on S/file answers Err('the ..."
        decision: "spec.md:US15-S8"
      - path: crates/finished-picture/tests/picture/hold.rs
        status: new
        disposition: add
        assertion: "it answers exit 2 and exactly {'error': 'another finished-picture is writing in this pictures folder'}, and every file under P has the path, length and hash ..."
        decision: "spec.md:US15-S9"
      - path: crates/finished-picture/tests/picture/hold.rs
        status: new
        disposition: add
        assertion: "it answers exit 0; P/work-77-check, P/A, P/B/finishes/2 and P/B/work-5-2 no longer exist; and every other file is still there with the length and hash it ..."
        decision: "spec.md:US15-S10"
    preserved_behavior:
      - "no file outside this story's five stubs changes: every landed test, and every test of the stories US15 comes after, passes unchanged; the check verb keeps the run signature US1 gave its stub"
    checks:
      development:
        - "cargo nextest run -p finished-picture --test picture check::"
        - "cargo nextest run -p finished-picture --test picture hold::"
      handoff: declared_gates
      independent: declared_pipeline
      release:
        - "release owner: the repository owner, through the merge queue's ci.yml jobs"
    writes:
      - crates/finished-picture/src/kept.rs
      - crates/finished-picture/src/hold.rs
      - crates/finished-picture/src/verbs/check.rs
      - crates/finished-picture/tests/picture/check.rs
      - crates/finished-picture/tests/picture/hold.rs
    no_write_reason: ""
    shared_writes: []
    open_questions: []
```
