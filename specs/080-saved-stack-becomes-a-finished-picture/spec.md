---
state: draft
depends_on_landed: ["032-imaging-solve-and-aim-point", "035-live-stack", "037-imaging-run", "047-console-uses-the-database-that-fits", "056-console-opens-to-a-paired-phone", "059-stack-stops-at-a-count", "062-console-keeps-a-setup-checklist", "068-stack-keeps-solved-subs-and-cores", "072-console-tracks-here-and-serves-the-stack", "074-track-holds-the-imaging-camera-centre", "075-focus-knows-tonights-optics"]
---
<!--
Drafted 2026-12-15 by a spec session started from the plate-solver operator seat, at the owner's
ask ("a night's stacks become finished pictures"), from a design that went through two rounds:
a first design with our own finish arithmetic, which the owner turned down on 2026-12-15 ("i dont
want to get into having to maintain all of that extra code if siril can do it as well"), and a
second in which Siril 1.4, a separate program, does every pixel step of a finish behind a picture
engine port. The second design had one review with a fresh context (one blocker, nine majors,
twenty-seven minors), all folded. The owner answered ten decisions on 2026-12-15 (Owner decisions
D1 to D10) and, that evening, the first three of eight more that the second design raised (N1
to N3); the other five (N4 to N8) are put to him here with a recommendation each and are open
until he answers.

Drafted against `main` at 0a57d1cd; every `path:line` here was read there. This drafting built
nothing and ran no test: there is no probe build (the owner, 2026-12-04). Siril was run by other
sessions, never by a gate and never by this drafting: a trial of Siril 1.4.5 on real subs with
its failure cases, a recipe experiment (three recipes on five real stacks, 72 runs, every picture
byte for byte the same on a second run), and one set of runs of the spec's own script before the
flip ("run 2", made on 2026-12-15: plan.md § Prerequisites). This trio pins what run 2 ran, and
says what it did not run.

The spec stands on landed code only. It does not depend on drafts 077 or 079 and changes nothing
in the console: one new crate, `crates/finished-picture`, a glossary addition and four docs
edits. Three files it writes are also written by draft 077 (`GLOSSARY.md`,
`docs/architecture.md`, `docs/safety-and-security.md`): whichever lands second re-anchors.

One cynical review of this trio (three readers: the design and the code, the judge and the
builder, the graph and the sizes) was folded on 2026-12-15. Before any flip: the owner's answers
to N4 to N8 and to owner approval 8's margin; the captures recorded in run 2 (copied into
`fixtures/finished-picture/siril/` on this branch) landed on `main`; the adopt-first note with
its refuter (plan.md § Prerequisites).
-->
# Feature Specification: A Run's Saved Stack Becomes a Finished Picture

**Feature Branch**: `080-saved-stack-becomes-a-finished-picture`

**Created**: 2026-12-15

**Status**: Draft

**Input**: After a night the console holds one stack for each run: a linear picture in camera
counts, and beside it a display picture with one automatic stretch. The owner wants a picture he
can show, made with nobody asked, checked by code, recorded so it can be made again, and open to a
better look when he or an assistant he runs wants to try one. This spec adds the **picture
program**, `finished-picture`: a new crate with one binary that runs on a machine away from the
telescope, over a copy of each run's `stack.fits` and `stack.json`. It touches no pixel of a
stack. It reads the stack's header and the stack record, works out the measured area from where
each sub lay, writes one script from a fixed **recipe** (`r1`), and starts Siril 1.4 as a separate
program behind a **picture engine port** to do the pixel work. It trusts nothing the engine says by
itself: it judges the call, reads the saved JPEGs with its own code, and keeps records. Restacking
every saved sub (081), the page (083) and everything after are later specs.

## Clarifications

### Session 2026-12-15 (the owner's answers on the ten-row decisions page)

- Q: What does 080 hold (D1)? → A: The finish from each run's saved stack, with the verbs to try
  another finish. Restacking every saved sub is spec 081. Agreed.
- Q: Who does the finish arithmetic (D2)? → A: The owner's own answer, against the first design's
  recommendation: "i dont want to get into having to maintain all of that extra code if siril can
  do it as well." So Siril does every pixel step of a finish. Our program writes Siril scripts,
  runs `siril-cli` behind a port, reads what it prints and writes, checks the saved picture and
  keeps records. Our own arithmetic is kept to the least that works (N4, N5).
- Q: Where does the picture program run (D3)? → A: Agreed, with: "The home machine or surface.
  anywhere where there was more power." So: any machine with Siril 1.4 and a copy of the stacks.
  Linux x86-64 is the only place measured; every other place is untried and the docs say so.
- Q: How does a picture reach the phone (D4)? → A: An accepted picture is copied to a delivery
  folder the observer names. Agreed.
- Q: Stacks are copied to another machine and small pictures may be read by a hosted model, while
  the safety page says stacks stay on the console machine (D5)? → A: The safety page gains one
  honest sentence. Agreed.
- Q: The rule's look (D6)? → A: The sky at 12 % of full scale, modest colour, the console's
  orientation. Agreed.
- Q: An object that fills the field (D7)? → A: It is said on the picture's line and in the guide;
  no extra story. Agreed.
- Q: Names (D8)? → A: Crate and binary `finished-picture`; glossary terms finished picture,
  picture program, finish, recipe. Agreed. The second design asks for five more terms (owner
  approval 3).
- Q: Dependency lines (D9)? → A: Approved as listed; every new line is listed in owner approval 5.
- Q: Builders (D10)? → A: Agreed, with: "i want this to run on Sonnet 5.5 as much as possible."
  So every story carries `persona: sonnet-implementer` (plan.md § Builders). The flip and the
  final builder choice stay the owner's.

### Session 2026-12-15 (the code, read at 0a57d1cd)

- Q: What does a run leave that a picture can be made from? → A: `runs/<id>/stack.fits`: three
  planes of 32-bit reals in camera counts, each row by row from the top, with the cards `NSUBS`
  and `ROWORDER` `TOP-DOWN` among others (`crates/finder/src/imaging/stack/service.rs:1084`,
  `crates/finder/src/imaging/stack/service.rs:1091`); and `runs/<id>/stack.json`, format
  `finder-stack/1` (`crates/finder/src/imaging/stack/service.rs:43`), written when the stack
  starts and finished when it ends, with `taken`, `stacked`, `exposure_s`, `reference`
  (`width`, `height`, `exposure_ms`), the dropped counts, and for each stacked sub its `turn_deg`
  and `shift_px`. `stack.fits` exists only once at least one sub was stacked and the stack ended.
- Q: What is a run's id? → A: The UTC start, then `-` and the target's label when there is one;
  the label keeps ASCII letters and digits and makes every other character `-`
  (`crates/finder/src/imaging/stack/service.rs:46-50`). So every run id passes one rule: ASCII
  letters, digits and `-`. A picture's id is its run's id, or a label under the same rule.
- Q: Can a console stack cover little of its field? → A: Yes. The console stacks a sub whose
  centre moved up to half the reference sub's shorter side (`OFF_FIELD_SHARE`,
  `crates/finder/src/imaging/stack.rs:26`), at any rotation. So a long run on an alt-az mount, or
  one with a followed push, has corners few subs reached, and the stack's file does not say
  which. The stack record's rotations and shifts do: the measured area is worked from them (US4).
- Q: Can anything off the console machine fetch an older run's files? → A: No. The console
  serves only the latest stack (`crates/finder/src/imaging/routes.rs`); no route lists runs. A
  copy of the run folders is the only way off. 080 adds no route: the guide gives one copy line.
- Q: How does the repo call a separate program today? → A: The imaging solver's ASTAP adapter
  (`crates/finder/src/imaging/astap.rs`): a work folder, an argument list with no shell, standard
  input closed, output to files, a wait loop with a real-time limit and a kill
  (`crates/finder/src/imaging/astap.rs:305-319`), typed failures, and tests through a stub program
  and saved captures (`crates/finder/tests/console/imaging_astap.rs`). 080 follows it part for
  part, in its own crate.
- Q: Does 080 link the console's code? → A: No. `crates/finder` depends on the web server, the
  MCP server and the simulator; a second crate that depended on it would link all of that. The
  picture program reads two file formats and needs none of the console's code. It reads only the
  stack's header blocks, never a sample.

### Session 2026-12-15 (what the Siril runs showed, by other sessions)

- Q: Does Siril tell success from failure? → A: Not by itself. In the trial ten runs exited 0
  with the success line and a wrong result (a script with no `requires` line does nothing and
  exits 0; stale files in a work folder were swept into a result). So a call succeeded only when
  every one of plan.md § The engine rules holds, and every call gets a new, empty work folder.
- Q: Is Siril's finish as good as our own arithmetic would be? → A: Nearly (decision N1). On
  three of five real stacks it is the same picture; on a shallow stack and on a stack of very
  short subs it shows less faint nebula (0.69 and 0.81 of the first design's). Every hard check
  passes on all five. Asked whether Siril's finish is good enough as it stands, the owner
  answered on 2026-12-15: "Yes, good enough" (N1, agreed).
- Q: What can be read from a saved JPEG, and what cannot? → A: Gross faults can: a black or burnt
  picture, a picture with no tone, a cast, a sky far too bright. A colour at zero cannot: the
  JPEG's colour sampling smears single dark pixels (decision N2), so the engine prints that share
  and our code counts it again on the JPEG as a second, gross reading.
- Q: What does the recipe do on a field with no sky? → A: It fits its fall-off model to the
  object and exits 0 with a pale picture that passes the hard checks. Two warnings on the
  picture's line say so (decisions D7 and N3).
- Q: Which lines of the spec's script had never been run when the design closed? → A: The figures
  `covered` and `clipped`, the label lines, the tail with three pictures, the box cut last,
  fall-off `none`, the three tone picks, bare file names, and a settings file of our own. Run 2
  ran each on Siril 1.4.5 before the flip, on five real stacks and a 384 × 256 piece of one
  (plan.md § Prerequisites, item 2). The rule's script gave the recipe experiment's pictures byte
  for byte on all five stacks, and every pick ran at both ends of its bounds, so none left the
  spec. Three forms left it: a box line counting rows from the bottom (the engine counts from the
  top), a bound that a box be a pixel smaller than the measured area (a box may be as large), and
  reading `covered` from its mean (one uncovered pixel does not move it; the maximum does). Run 2
  also showed that the engine refuses to fit a sky model to a picture whose sky is under zero,
  that it prints numbers under zero, and that it cannot see a work folder outside what the
  sandbox is given.

## Owner decisions

D1 to D10 and N1 to N3 were answered on 2026-12-15 and are recorded as agreed, with the owner's
words where he gave them. N4 to N8 are each **proposed, awaiting the owner**, with the
recommendation this trio is drafted to.

1. **D1: what does 080 hold?** (a) **The finish from each run's saved stack; restacking every
   saved sub is spec 081.** (b) Both in 080. (c) The restack first. **Owner's answer
   (2026-12-15): (a), agreed.**
2. **D2: who does the finish arithmetic?** (a) Our own code. (b) **Siril's commands.** The first
   design recommended (a). **Owner's answer (2026-12-15): (b), in his words: "i dont want to get
   into having to maintain all of that extra code if siril can do it as well."** Adopting Siril
   1.4 as a separate program is owner approval 1.
3. **D3: where does the picture program run?** **Owner's answer (2026-12-15): agreed, with "The
   home machine or surface. anywhere where there was more power."** Any machine with Siril 1.4
   and a copy of the stacks; Linux x86-64 first; the rest untried and said so (US13).
4. **D4: how does a picture reach the phone?** **Owner's answer (2026-12-15): agreed: an accepted
   picture is copied to a delivery folder the observer names** (`--deliver`, US10).
5. **D5: the safety page.** **Owner's answer (2026-12-15): agreed: `docs/safety-and-security.md`
   gains one honest sentence** (US13).
6. **D6: the rule's look.** **Owner's answer (2026-12-15): agreed: the sky at 12 %, modest
   colour, the console's orientation** (recipe `r1`, US6).
7. **D7: an object that fills the field.** **Owner's answer (2026-12-15): agreed: it is said on
   the picture's line and in the guide; no extra story** (US3, US13).
8. **D8: names.** **Owner's answer (2026-12-15): agreed: crate and binary `finished-picture`;
   glossary terms finished picture, picture program, finish, recipe** (US1 names the crate; US13
   adds the terms).
9. **D9: dependency lines.** **Owner's answer (2026-12-15): agreed: approved as listed, every new
   line named in the owner approvals** (owner approval 5).
10. **D10: builders.** **Owner's answer (2026-12-15): agreed, with "i want this to run on Sonnet
    5.5 as much as possible."** `persona: sonnet-implementer` on every story (plan.md §
    Builders).
11. **N1: Siril's rule finish is nearly as good as our own arithmetic, not fully. Is that good
    enough?** (US6.) (a) **Yes: the Siril recipe as it stands.** (b) No: our own arithmetic comes
    back, for the fall-off step alone or for the whole finish. (c) Not yet: one more experiment
    first. **Recommendation: (a).** Three of five stacks give the same picture; the other two
    differ only side by side; no flat has been taken on this telescope, so nobody knows which
    model is nearer the truth; a real flat (084) cures both. Its cost: less faint nebula on
    shallow and very short stacks. **Owner's answer (2026-12-15), asked "Is Siril's finish good
    enough as it stands?": (a), agreed, in his words: "Yes, good enough".**
12. **N2: a colour at zero cannot be read from a JPEG. Who counts it?** (US3, US6.) (a) **The
    engine prints the share; our own count on the JPEG stays as a second, gross reading.** (b) Our
    count on the JPEG only. (c) The engine also saves a lossless copy for us to count.
    **Recommendation: (a).** Its cost: the printed share is the measured area's; for a picked box
    only the gross JPEG count sees the box itself. **Owner's answer (2026-12-15, on the
    decisions page): (a), agreed.**
13. **N3: a field with no sky.** (US3, US6.) (a) **Warn on the picture's line (`little sky`,
    `fall-off deep`); the rule keeps the fall-off step; the guide's playbook compares the step on
    and off.** (b) The rule turns the step off when the fall-off is deep, by one more engine call.
    **Recommendation: (a) for 080.** Its cost: one small sum of ours on four printed numbers.
    Run 2 ran the step off on a measured area that holds only the object's core: both finishes
    passed every hard check and neither was plainly better, so (b) is not earned. On a field with
    sky the step off usually fails a hard check (three of five stacks), so the guide says the
    pick is for a field the object fills. **Owner's answer (2026-12-15, on the decisions page):
    (a), agreed.**
14. **N4: one piece of arithmetic of ours stays: the cover map and the rule's box.** (US4.)
    (a) **Keep it.** (b) Drop it: the box is the whole stack less a fixed margin.
    **Recommendation: (a).** The engine cannot know where the console laid each sub. Its cost:
    one story of geometry on the stack record's rotations and shifts; no pixel is touched.
    **Proposed, awaiting the owner.**
15. **N5: a second piece of our own arithmetic stays: the checks read the saved JPEGs.** (US3.)
    (a) **Keep it.** (b) Drop it and trust the shares the engine prints. **Recommendation: (a).**
    A check by the program that made the picture proves little: a cast or a picture with no tone
    would be seen by nobody. Its cost: one story of counts and medians on decoded JPEGs, and one
    dependency line (owner approval 5). **Proposed, awaiting the owner.**
16. **N6: how far may a picked box reach?** (US4, US12.) (a) **Inside the measured area.** (b)
    Out to the area half the subs cover. **Recommendation: (a).** With (b) the recipe would
    measure on a wider area it has not been run on. **Proposed, awaiting the owner.**
17. **N7: how many stories build side by side?** (plan.md § Builders.) (a) **Two, the standing
    cap: nine waves.** (b) Three: eight waves. **Recommendation: (a)** unless the day is short.
    **Proposed, awaiting the owner.**
18. **N8: a name.** (US12, US13.) The glossary's Flat is an imaging frame of an evenly lit field.
    (a) **The pick is `--fall-off bowl|none`, the warning is `fall-off deep`, and the glossary
    gains Fall-off, with "flat" on its avoid line.** (b) Keep `--flat` and change the landed Flat
    entry. **Recommendation: (a).** This trio is written that way. **Proposed, awaiting the
    owner.**

What the ten-row page did not ask stands as the second design has it: `make --new` takes the
newest night; a rule's finish that fails a check is written, marked and delivered under the
`-not-accepted` name.

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. No existing test,
golden, recorded fixture, `scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml`, `CODEOWNERS` or
root `Cargo.toml` changes; no file under `crates/finder`, `crates/scope-node` or any other landed
crate changes; no proto changes; no MCP tool is added or changed.

1. **Siril 1.4 is adopted as the picture engine** (Principle V; D2): GPL-3.0-or-later, started as a
   separate program (`siril-cli`) behind the picture engine port, never linked, no source copied,
   its network cut by the wrapper the guide gives. 1.4.5 and later 1.4 releases pass the series
   gate, which `check` and `make` run; they refuse any other series until the captures are recorded
   again. `finish` runs no gate (FR-119): it starts the engine that `check` kept and records the
   version the engine printed. The crate's README names Siril and its licence from US2, the story
   whose code first starts it.
2. **Saved captures that are scrubbed, not byte for byte, staged before the flip** (Principle
   III): `fixtures/finished-picture/siril/`, eleven cases with their README and index (34 files,
   about 64 KB). Five were recorded in run 2 from this spec's literal scripts, called as the
   adapter calls the engine; six are the trial's, called the trial's way and not run again. Only
   the engine's `log: ` lines are kept; home paths, thread counts, run times, the engine's Python
   lines and the FITS library's own error lines are removed; the work folder's path is `WORK`
   and any other home path keeps only its last name. A check that none holds a home path, a
   thread count or a run time passed. They are in no story's diff. No picture and no FITS file
   is committed. Three are larger than the 8 KB the ASTAP captures keep under: the `stdout.txt`
   of `finish-ok`, `finish-small-ok` and `finish-small-picked` hold 13,578, 13,034 and 10,750
   bytes, kept whole because US5-S3 and US5-S5 compare every `Running command` line (90, 88 and
   76) with their scripts, and the scrub already keeps only `log: ` lines. The index's keys
   `reading_fits`, `last_line` and `crop_line`, and the six trial cases' `script.ssf` files, are
   read by no test: they are kept as notes of how each case was made.
3. **Five glossary terms beyond D8's four** (US13): **Picture engine**, **Picture engine port**
   (with its adapter in the same entry), **Measured area**, **Stack record**, and **Fall-off**
   if N8 is (a).
4. **One file of the owner's outside the repository and outside the pictures folder**:
   `engine.json` under his config folder, written only by `check --engine` (US15).
5. **Five dependency lines, in a new crate** (Principle IV; D9). US1,
   `crates/finished-picture/Cargo.toml`: `clap = { version = "4.6", default-features = false,
   features = ["std", "help", "usage", "error-context", "derive"] }`, `serde = { version = "1.0",
   features = ["derive"] }`, `serde_json = "1.0"`, and for tests `tempfile = "3.10"`. US3:
   `image = { version = "0.25.1", default-features = false, features = ["jpeg"] }`. `Cargo.lock`
   gains one package block, `finished-picture`, in US1, and one name in its list in US3. All five
   crates are in `Cargo.lock` already (clap 4.6.10, serde 1.0.230, serde_json 1.0.157, tempfile
   3.27.0, image 0.25.10): no version changes and no package is added but the new crate.
6. **`persona: sonnet-implementer` on all fifteen stories**, and no story on the stronger
   builder (D10; plan.md § Builders).
7. **The pre-flip Siril runs ("run 2") as the evidence the recipe's text rests on** (plan.md §
   Prerequisites, item 2): the gates never run Siril, so the script's own lines were run once by
   hand before the flip, on 2026-12-15, and the spec pins what ran. Siril 1.4.5, five real
   stacks and a 384 × 256 piece of one, 47 engine calls, each ending as it was meant to. The
   flip also approves three readings put to the owner here: `neutral` with the fall-off step off
   is held within 12 levels, and read 3.0 to 5.5 on five pictures and exactly 10.0 on the stack
   of 0.5 s subs; the `corners` warning keeps its limit of 26 levels at every sky asked, so it
   warns at a sky of 0.20 on a good stack; and what run 2 did not run (plan.md § Prerequisites,
   item 2) is said as untried in the guide, not run before the flip.
8. **080 at fifteen stories, about 590 KiB of diff in all, and two stories past the design's
   margin** (plan.md § Plan traps 1). Every story is under the 64 KiB line by the house rates.
   The design kept every story clear of the line even a quarter over (an estimate of 51 KiB or
   less); after the review's fold two are not: US1 at 52 KiB (a quarter over is 65, a KiB past the
   line), and US12 at 53 KiB by its writer's sketch, about 61 by the review's count (a quarter over
   is 66 or more). Flipping approves that margin. If the owner wants US12 inside it, `look`
   (US12-S13 to US12-S15, `verbs/look.rs` and the part constants) becomes a story of its own after
   US12, which adds one wave and makes the longest chain eight. **Proposed, awaiting the
   owner.**

## Glossary additions

US13 adds nine entries to `GLOSSARY.md`, directly after **Reference sub** and before **Imaging
solver**, in this order and with these words. Finished picture, Picture program, Finish and
Recipe are agreed (D8). Stack record, Measured area, Fall-off, Picture engine and Picture engine
port are proposed (owner approval 3; Fall-off stands only if N8 is (a)).

```text
**Stack record**:
The `stack.json` the console writes beside a stack: when the stack started and ended, how many subs it took and stacked, and where each stacked sub lay.
_Avoid_: stack metadata, manifest, sidecar (a solve sidecar belongs to one imaging frame)

**Finished picture**:
A stack made ready to show: toned, cut to its box, the right way up, saved as a JPEG with the records that let it be made again. One stack has one finished picture.
_Avoid_: final image, processed image, render, result

**Picture program**:
`finished-picture`, the program that makes finished pictures from saved stacks on a machine away from the telescope. It is not the finder console.
_Avoid_: processor, pipeline, post-processor, the app

**Finish**:
One making of a picture from a stack by a recipe, numbered within its finished picture. Finish 1 is the rule's; a later one differs by its picks.
_Avoid_: render, pass, version, edit, job

**Recipe**:
The fixed steps and constants of a finish, named by an id such as `r1`. A changed constant is a new id.
_Avoid_: preset, profile, workflow, script (a script is a recipe written out for one picture engine)

**Measured area**:
The part of a stack that at least 90 % of its subs cover, less a margin. Every finish measures the sky there, whatever its box.
_Avoid_: crop, region of interest, coverage box

**Fall-off**:
How a picture dims toward its corners. A finish fits a fall-off model to the picture and divides it out.
_Avoid_: flat (a flat is an imaging frame), vignetting correction

**Picture engine**:
The separate program that does a finish's pixel work; today Siril 1.4.
_Avoid_: processor, backend, stacker

**Picture engine port**:
The hardware-neutral way the picture program asks a picture engine for a finish. A **picture engine adapter** speaks one engine's own interface behind it, such as Siril's or the simulated engine's.
_Avoid_: driver, backend, plugin
```

Words this spec uses that are not glossary terms, chosen to stay clear of the glossary's: *box*
(never "crop", which is a preview frame's), *small picture* (never "preview"), *part* (never
"crop"), *the one writer* and the `writing` file (never "lock" or "lease"), a sub's *rotation*
(never "turn", which is the mount's motion in azimuth), *black point* (never "black level"),
*engine call* (never "run", which is an imaging run), *pick*, *printed figure*, *the rule's
finish*. A **Stack** stays one run's picture. The one who asks for another finish is "the
observer, or an assistant the observer runs".

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every scenario's test is in the crate's one test binary,
  `crates/finished-picture/tests/picture/`, and runs in `cargo nextest run`. No scenario needs
  Siril, a network, a model, hardware or a real stack; no test downloads anything, reads a file
  outside the repository or writes outside its scratch folders.
- **T** is Unix time 1,768,528,800 (2026-01-16 02:00:00 UTC), `support::T`.
- **A scratch folder** is `support::scratch()`; every test makes its own.
- **The test stack** is a file `support::write_stack` writes: a FITS header (`BITPIX` −32, three
  planes, `ROWORDER` `TOP-DOWN`, `NSUBS` when given) and zeros, 384 × 256 unless a scenario gives
  another size. No sample of it is ever read.
- **The small run** with n subs is `support::write_run(imaging, &RecordSpec::small(n))`: the folder
  `runs/2026-01-16T02-00-00Z-M42` under a scratch imaging folder, holding the test stack with
  `NSUBS` n and a stack record in the console's format (only the keys the reader needs) with the
  target `M42`, n subs of 5 s each stacked at rotation 0° and shift (0, 0), none dropped, started at
  T and ended at T + 5 n + 60. Every part of its field is covered by every sub, so its measured area
  is the whole stack less 8 px a side: x 8, y 8, 368 wide, 240 high, which is 90 % of the field to
  the whole percent (88,320 of 98,304 pixels).
- **The built program** is `support::run(config, args)`: the built `finished-picture` started
  with `XDG_CONFIG_HOME` set to a scratch config folder and `HOME` removed. A scenario reads its
  exit status and its standard output parsed as one JSON object.
- **The simulated engine** is what `--simulate` selects (US7): it starts no program, paints its
  pictures by a fixed rule and answers fixed measures; `--simulate=LOOK` changes one thing.
- **The stub program** is `engine_call::stub_engine` (US2): a shell script that stands in for the
  engine, records how it was started, prints a canned output, writes canned files and ends with a
  canned status.
- **A capture** is one case under `fixtures/finished-picture/siril/` (owner approval 2): the
  script as run, the engine's `log: ` lines, and its exit status, with the index `captures.json`
  holding numbers copied in by hand.
- **A painted picture** is a JPEG a test paints with `paint::save` (US3): one colour with blocks
  on a 16 px grid, saved at quality 95.
- **Hashes** are `support::hash_tree(dir)`: every file under a folder with its length and a hash
  of its bytes.
- **Oracles.** Literal values chosen in each scenario; arithmetic shown there; the files a test
  wrote; the captures and the numbers in their index; script text written out or held by a
  capture; a few independent lines kept with the spec's working files; README, guide and glossary
  text. No expected value comes from the code under test. JSON is compared as parsed values,
  never as bytes; script text is compared byte for byte.

### User Story 1 - The picture program has its verbs, its plain types and its test helpers (Priority: P1)

As the observer, I want one program, `finished-picture`, with its five verbs, the plain types all
its parts share and the helpers every test uses, so that every later part is built against the
same names and no part has to edit another's files.

**Why this priority**: every other story builds on this one. It creates every source and test file
of the crate, the shared types and the test helpers, and after it nobody edits those files, so the
stories that follow it can be built side by side.

**Independent Test**: `crates/finished-picture/tests/picture/types.rs`, filled by this story,
under `cargo nextest run` (`--test picture types::`).

**Acceptance Scenarios**:

1. **Given** `area = Area { x: 8, y: 8, width: 368, height: 240 }` and the plain types of
   `finished_picture::types`, **When** a committed test turns them into JSON with
   `serde_json::to_value` and reads JSON back with `serde_json::from_value`, **Then**
   `Asked { area, cut: None, fall_off: FallOff::Bowl, tone: TonePicks::default() }` is exactly
   the object with `"area"` `{"x": 8, "y": 8, "width": 368, "height": 240}`, `"cut": null`,
   `"fall_off": "bowl"` and `"tone"` holding `"strength": null`, `"sky_hundredths": null` and
   `"colour_hundredths": null`, compared as parsed values; the object with that `"area"`, `"cut"`
   `{"x": 168, "y": 112, "width": 192, "height": 128}`, `"fall_off": "none"` and `"tone"`
   `{"strength": 400, "sky_hundredths": 10, "colour_hundredths": 25}` reads as the `Asked`
   holding exactly those values; the text `"flat"` read as a `FallOff` is an error; and
   `Kind::Warning` is the JSON text `"warning"`.
2. **Given** the label rule `finished_picture::types::is_label`, **When** a committed test asks
   it of literal texts, **Then** it answers true for `2026-01-16T02-00-00Z-M42`, `M42`, `try-1`
   and `-`, and false for the empty text, `M 42`, `M42/1`, `M42_1`, `M.42`, `é` and `M42`
   followed by a line feed.
3. **Given** `finished_picture::verbs::Outcome`, **When** a committed test calls its three
   makers, **Then** `Outcome::done(json!({"a": 1}))` equals
   `Outcome { json: json!({"a": 1}), exit: 0 }`, `Outcome::failed` of the same object equals the
   same with `exit` 1, and `Outcome::refused("no such picture")` equals
   `Outcome { json: json!({"error": "no such picture"}), exit: 2 }`.
4. **Given** `finished_picture::cli::Cli`, **When** a committed test parses literal argument
   lists, each starting with `finished-picture`, with `Cli::try_parse_from`, **Then** `make`
   with `--imaging-dir I --pictures-dir P --run R --new --all` and
   `--stack S --stack-record J --label L --deliver D --simulate=black` is `Verb::Make` with
   `imaging_dir` `Some("I")`, `pictures_dir` `Some("P")`, `run` `Some("R")`, `stack` `Some("S")`,
   `stack_record` `Some("J")`, `label` `Some("L")`, `deliver` `Some("D")`, `simulate`
   `Some("black")`, and `new` and `all` true; `finish M42` with
   `--pictures-dir P --box -8,8,360,240 --fall-off none --strength -5 --sky 0.10` and
   `--colour 0.25 --note "a b" --from 2 --simulate` is `Verb::Finish` with `id` `Some("M42")`,
   `cut` `Some("-8,8,360,240")`, `strength` `Some("-5")`, `note` `Some("a b")`, `simulate`
   `Some("")` and every other field `Some` of the text given; `look M42 -1` with
   `--pictures-dir P --at 10,20 --at -5,7` is `Verb::Look` with `id` `Some("M42")`, `n`
   `Some("-1")`, `pictures_dir` `Some("P")` and `at` `["10,20", "-5,7"]`;
   `accept M42 3 --pictures-dir P` is `Verb::Accept` with `id` `Some("M42")`, `n` `Some("3")`
   and `pictures_dir` `Some("P")`; `check --pictures-dir P --engine E` is `Verb::Check` with
   those two and `simulate` `None`; and `make` alone is `Verb::Make(MakeArgs::default())`, every
   field `None` or false; each compared exactly.
5. **Given** a scratch config folder, **When** a committed test starts the built program through
   `support::run`, **Then** `--version` exits 0 with standard output exactly
   `finished-picture 0.1.0` and a line feed; `--help` exits 0 and its standard output holds each
   of `check`, `make`, `finish`, `look` and `accept`; and each of these exits 2 with nothing on
   standard output and some text on standard error: `frobnicate` (and its standard error holds
   `frobnicate`), no argument at all, `make --colour 1`, `check --pictures-dir` with no value
   after it, `look M42 1 extra`, and `make --simulate black` (a look given without `=`).
6. **Given** the test helpers `support::card` and `support::stack_bytes`, **When** a committed
   test reads the bytes they answer, **Then** `card("NAXIS1", "384")` is exactly the 80 bytes
   `NAXIS1`, 2 spaces, `=`, 18 spaces, `384` and 50 spaces; `stack_bytes(SMALL, Some(24))` is
   exactly 1,183,680 bytes long (a header of 2,880 bytes, then 410 blocks of 2,880 for the
   1,179,648 bytes of 384 × 256 × 3 samples of 4 bytes), its first eight 80-byte cards are,
   in this order, `card` of `SIMPLE` `T`, `BITPIX` `-32`, `NAXIS` `3`, `NAXIS1` `384`, `NAXIS2`
   `256`, `NAXIS3` `3`, `ROWORDER` `'TOP-DOWN'` and `NSUBS` `24`, bytes 640 to 642 are `END`,
   every byte from 643 to 2,879 is a space and every byte from 2,880 on is 0; and
   `stack_bytes(SMALL, None)` is as long, with `END` at bytes 560 to 562.
7. **Given** the test helpers `support::stack_record_json`, `support::write_run`,
   `support::hash_tree`, `support::capture` and `support::captures`, **When** a committed test
   calls them, **Then** `stack_record_json(&RecordSpec::small(2))` is exactly, as parsed values,
   the object with `"format": "finder-stack/1"`, `"finder": "0.1.0"`,
   `"id": "2026-01-16T02-00-00Z-M42"`, `"started_at": 1768528800.0`, `"target": "M42"`,
   `"ended_at": 1768528870.0`, `"ended_reason": "stopped"`, `"taken": 2`, `"stacked": 2`,
   `"dropped": {}`, `"exposure_s": 10.0`, `"reference"`
   `{"width": 384, "height": 256, "exposure_ms": 5000.0}` and `"subs"` holding
   `{"frame_id": 1, "outcome": "stacked", "turn_deg": 0.0, "shift_px": [0.0, 0.0]}` and the same
   with `"frame_id": 2`; with `ended_at` `None` it is the first five of those keys alone; for
   `RecordSpec::small(1)` with `dropped` `[("not_solved", 2)]` its `taken` is 3, its `stacked` 1,
   its `dropped` `{"not_solved": 2}` and its third sub `{"frame_id": 3, "outcome": "not_solved"}`;
   `write_run(&RecordSpec::small(2))` into a scratch imaging folder answers the folder
   `runs/2026-01-16T02-00-00Z-M42` under it, and `hash_tree` of the imaging folder has exactly
   the two keys `runs/2026-01-16T02-00-00Z-M42/stack.fits`, whose bytes are
   `stack_bytes(SMALL, Some(2))`, and `runs/2026-01-16T02-00-00Z-M42/stack.json`;
   `capture("check-ok", "script.ssf")` is exactly the lines `requires 1.4.0`, `set32bits` and
   `setext fit`, each ending in a line feed; and `captures()` has exactly 11 keys under
   `"cases"`.

---

### User Story 2 - The picture engine port runs one call and tells success from failure (Priority: P1)

As the observer, I want the picture program to start the picture engine once for each ask, in a
new and empty work folder, under a time limit, and to tell a call that really succeeded from every
way it can fail, so a stale file, a hang or a half-done call never passes as a good picture.

**Why this priority**: every check of the engine and every finish goes through this one call. In
the trial ten engine runs ended with status 0 and the success line and a wrong result, and one
swept stale files from a reused folder into its result. It also writes the crate's README, which
names the program it starts and that program's licence (Principle V): this story's code is the
first to start it.

**Independent Test**: `crates/finished-picture/tests/picture/engine_call.rs` and, for the README,
`crates/finished-picture/tests/picture/words.rs`, both filled by this story, under `cargo nextest
run` (`--test picture engine_call::` and `--test picture words::`).

**Acceptance Scenarios**:

1. **Given** the seven values of `finished_picture::engine::ErrorWord`, and a type in the test file
   that implements `PictureEngine` with the name `test`, **When** a committed test reads each
   value's `as_str()` and `sentence()`, makes `EngineError::new` of each, and holds the test type as
   a `Box<dyn PictureEngine>`, **Then** the pairs are exactly `engine_missing`, `the picture engine
   could not be started`; `engine_series`, `the picture engine is not in the series this program was
   made for`; `engine_failed`, `the picture engine stopped with an error`; `engine_ended`, `the
   picture engine was ended from outside`; `engine_wrote_nothing`, `the picture engine said it
   finished but a picture is missing or broken`; `engine_unreadable`, `the picture engine said it
   finished but did not print what was expected`; `timed_out`, `the picture engine was stopped at
   its time limit`; each `EngineError::new(w)` has `step` `None`, an empty `detail` and `message()`
   equal to `w.sentence()`; and the boxed type's `name()` is `test`.
2. **Given** a `FinishAsk` whose `into` is `S/pics/M42/finishes/3`, S being a scratch folder under
   which nothing need exist, **When** a committed test reads its `work_dir()` and `failed_dir()`,
   **Then** they are exactly `S/pics/M42/work-<p>-3` and `S/pics/failed/M42`, p being
   `std::process::id()` as the test reads it in the same process.
3. **Given** a scratch folder S holding a folder `S/b` with a file `keep.txt`, and a regular file
   `S/file`, **When** a committed test calls `Work::new` on `S/a/work`, writes a file into that
   folder and drops the `Work`, then calls `Work::new` on `S/b` and on `S/file/work`, and reads the
   constants of `finished_picture::siril::run`, **Then** the first answers `Ok` with `path()`
   exactly `S/a/work`, a folder that exists and is empty before the write and does not exist after
   the drop; `S/b` and `S/file/work` each answer `engine_missing` with no step and no detail, and
   `S/b/keep.txt` still holds its bytes; and `CHECK_LIMIT` is 120 s, `FINISH_LIMIT` 900 s, `POLL` 20
   ms, `SUCCESS_LINE` exactly `log: Script execution finished successfully.` and `FAILED_LINE`
   exactly `log: Script execution failed.`.
4. **Given** the stub program made by `stub_engine` in `S/engine` to print the capture `check-ok`'s
   `stdout.txt`, write a file `extra.txt` holding `hi` into the work folder and end with status 0, a
   `Work::new` of `S/work`, and a limit of 10 s, **When** a committed test calls that work folder's
   `run` with the stub, the capture `check-ok`'s `script.ssf` as the script and that limit, **Then**
   it answers `Ok` with `output` equal to the capture's `stdout.txt` byte for byte; the stub's
   `args` file holds exactly the six lines `-i`, `S/work/settings.ini`, `-d`, `S/work`, `-s`,
   `S/work/finish.ssf`; its `cwd` file holds `std::fs::canonicalize` of `S/work` and a line feed;
   its `stdin` file holds `closed`; its `env` file holds the lines `LC_ALL=C` and `PIP_NO_INDEX=1`;
   its copy `script.ssf` equals the script byte for byte; its copy `settings.ini` is exactly the
   three lines `[core]`, `check_updates=false`, `swap_dir=S/work`, each ended by a line feed; its
   `found` file is exactly the lines `finish.err`, `finish.out`, `finish.ssf`, `settings.ini`;
   before the drop `S/work` holds `finish.exit` exactly `0` and a line feed and `extra.txt` holding
   `hi`; and after the drop `S/work` does not exist.
5. **Given** stubs that each print one capture's `stdout.txt` and end with status 1, for the
   captures `refused-command`, `input-cut-short` and `needs-newer`, **When** a committed test runs
   each with `Work::run` in its own new `Work::new` folder with the script `requires 1.4.0` and a
   line feed, **Then** they answer `engine_failed` with `step` and `detail` exactly `pm` and [`Error
   in line 12 ('pm'): invalid input image.`]; `load` and [`Error in line 4 ('load'): file not
   found.`]; `requires` and [`Error in line 1 ('requires'): generic error.`]; before each drop the
   work folder holds `finish.exit` exactly `1` and a line feed, and after it the folder does not
   exist.
6. **Given** a stub that ends with status 1 after printing these six lines, as the engine printed
   them when a statistic found no sky pixel: `log: Running command: pm`, `log: Reading FITS: file l,
   1 layer(s), 4560x3024 pixels, 32 bits`, `log: Reading FITS: file zs, 1 layer(s), 4560x3024
   pixels, 32 bits`, `log: Error in pixel math expression 'var_1*0+med(var_2)-5.4856*mad(var_2)' at
   character 11`, `log: Setting CWD (Current Working Directory) to 'WORK'` and `log: Script
   execution failed.`; and stubs that end with status 1 after printing the captures `no-script`,
   `folder-not-seen` and `no-settings-file`, **When** a committed test runs each with `Work::run` in
   its own new `Work::new` folder, **Then** the first answers `engine_failed` with `step` `pm` and
   `detail` exactly [`Reading FITS: file zs, 1 layer(s), 4560x3024 pixels, 32 bits`, `Error in pixel
   math expression 'var_1*0+med(var_2)-5.4856*mad(var_2)' at character 11`, `Setting CWD (Current
   Working Directory) to 'WORK'`]; `no-script` answers `engine_failed`, `step` `None` and `detail`
   [`Color management active.`, `JPEG ICC profiles supported.`, `File [WORK/does-not-exist.ssf] does
   not exist (from CWD, use absolute path?)`]; `folder-not-seen` answers `engine_failed`, `step`
   `None` and `detail` [`Settings could not be loaded from WORK/settings.ini: No such file or
   directory`]; and `no-settings-file` the same with `WORK/siril-config.ini` in that line.
7. **Given** stubs that end with status 0 after printing: the capture `check-ok`'s `stdout.txt` less
   its last line; all of it followed by the line `log: Script execution failed.`; all of it less its
   last line feed, so that its success line is torn; the capture `nothing-run`'s `stdout.txt`; and
   `check-ok`'s text with the lines `g_unlink() failed` and `ERROR: pip install failed` put after
   its first line, **When** a committed test runs each with `Work::run` in its own new `Work::new`
   folder, **Then** the first three answer `engine_unreadable` with no step and no detail;
   `nothing-run` answers `Ok` with `output` equal to its `stdout.txt`, because the lines a finish
   must print are not judged by this call; and the last answers `Ok` with `output` holding the two
   added lines.
8. **Given** stubs that print nothing and end with status 130, 127 and 128, and one that kills
   itself with the signal `KILL`, **When** a committed test runs each with `Work::run` in its own
   new `Work::new` folder, **Then** 130 answers `engine_ended` with `finish.exit` exactly `130` and
   a line feed; 127 answers `engine_failed`; 128 answers `engine_ended`; the stub that kills itself
   answers `engine_ended` with `finish.exit` exactly `signal` and a line feed; and none of the four
   has a step or a detail.
9. **Given** a stub that writes its process id to its `pid` file and then sleeps 200 s, and a limit
   of 2 s, a hundred times shorter, **When** a committed test runs it with `Work::run` in a new
   `Work::new` folder with that limit, **Then** the call answers `timed_out` with no step and no
   detail; no process with the id in the `pid` file is left (`/proc/<id>` does not exist); the work
   folder holds `finish.exit` exactly `timed out` and a line feed; and after the drop it does not
   exist.
10. **Given** a path in a scratch folder where no file is, and a file holding the stub's text with
    the permissions 0o600, so not executable, **When** a committed test runs each as the program
    with `Work::run` in its own new `Work::new` folder with the script `requires 1.4.0` and a line
    feed, **Then** each answers `engine_missing` with no step and no detail, and its work folder
    holds `finish.ssf` equal to the script, an empty `finish.out` and `finish.exit` exactly `not
    started` and a line feed.
11. **Given** a work folder whose `run` of a stub printing the capture `refused-command` with status
    1 answered `engine_failed`, a folder `S/failed/M42` holding `finish.out` with the text `old`,
    and no folder `S/kept/new`, **When** a committed test calls that work folder's `keep` with each
    of the two folders, **Then** each answers a `Transcript` whose `script`, `output` and `exit` are
    that folder's `finish.ssf`, `finish.out` and `finish.exit`; in both folders those three files
    hold exactly the script given, the capture's `stdout.txt` and `1` with a line feed; and
    `S/kept/new` holds no other file.
12. **Given** `crates/finished-picture/README.md`, **When** a committed test reads it with every run
    of white space taken as one space, **Then** it names each of `check`, `make`, `finish`, `look`
    and `accept` in backticks, and holds these three sentences word for word: "The picture engine is
    Siril 1.4 (1.4.5 or a later 1.4 release), a free program under the GNU General Public License,
    version 3 or later (GPL-3.0-or-later), which the observer installs."; "This program starts it as
    a separate program, `siril-cli`, through a wrapper the observer writes once: it is never linked,
    and none of its source is copied here, so its licence stays on its own side."; and "The tests
    never run it: they reach it through a simulated engine, a stub program and saved captures of its
    real output."

---

### User Story 3 - Every saved picture is checked by code (Priority: P1)

As the observer, I want every finish's three saved pictures, and the shares the engine printed,
checked by our own code against fixed limits with fixed words, so a black, burnt, untoned, cast or
wrongly sized picture, or one with a colour lost, can never be accepted, and each warning reaches
the picture's line.

**Why this priority**: the engine's own success line proves nothing (ten trial runs had it and a
wrong result), and the engine's sky is neutral and at the level asked by its own making, so only
a reading of the saved files can see a cast or a picture with no tone (N5). Every later verb
accepts or refuses a finish by these verdicts.

**Independent Test**: `crates/finished-picture/tests/picture/checks.rs`, filled by this story,
under `cargo nextest run` (`--test picture checks::`).

**Acceptance Scenarios**:

1. **Given** in a scratch folder `picture.jpg`, `small.jpg` and `area.jpg`, each painted 368 × 240
   at (31, 31, 31) with one block (176, 112, 32, 32) at (85, 85, 85) by `paint::save` (JPEG quality
   95); an `Asked` with `area` (8, 8, 368, 240), no `cut`, `fall_off` `bowl` and no tone pick;
   `Measures` with `covered` true, `clipped` 0, `zero_colour` 0.005, `sky_share` 0.8,
   `fall_off_depth` 0.25, `sky_near_zero` false, `strength` 500, `midtone` 0.5, `black` 100 and
   `sky_height` 131; and `coverage_known` true (together, "the plain input"), **When** a committed
   test calls `finished_picture::checks::check` on them and hashes the scratch folder with
   `support::hash_tree` before and after, **Then** it answers `Ok` with `passed` true and seventeen
   verdicts whose `check` names are, in order, `size`, `covered`, `black`, `toned`, `zero_colour`,
   `zero_colour_jpeg`, `white`, `sky`, `neutral`, `coverage_unknown`, `colour_lost`, `corners`,
   `little_sky`, `fall_off_deep`, `cores_clipped`, `sky_near_zero` and `strength_at_cap`; the first
   nine have `kind` `hard` and the last eight `warning`; every `ok` is true and every `words` is
   empty; `black`, `zero_colour_jpeg` and `white` have `value` 0.0 exactly; `toned` has `value`
   within 1 of 31.0 and `limit` within 0.001 of 22.95; and the two hashes are equal.
2. **Given** the sizes 4,368 × 2,896, 4,832 × 3,200, 2,184 × 1,448, 1,448 × 2,184, 2,000 × 1,500 and
   368 × 240, **When** a committed test calls `finished_picture::checks::small_size` on each and
   `is_small_of` on literal pairs, **Then** `small_size` answers 2,000 × 1,326, 2,000 × 1,325,
   2,000 × 1,326, 1,326 × 2,000, 2,000 × 1,500 and 368 × 240 exactly (3,200 × 2,000 ÷ 4,832 is
   1,324.503, which rounds to 1,325); `is_small_of` with `full` 4,832 × 3,200 is true for `got`
   2,000 × 1,324, 2,000 × 1,325 and 2,000 × 1,326 and false for 2,000 × 1,323, 2,000 × 1,327 and
   1,999 × 1,325; with `full` 368 × 240 it is true for 368 × 239 and 368 × 241 and false for
   368 × 242 and 367 × 240; and `SMALL_LONG_SIDE` is 2,000.
3. **Given** the plain input of US3-S1 four times, changed once each: `picture.jpg` painted
   367 × 240; `small.jpg` painted 368 × 241; `small.jpg` painted 368 × 242; `area.jpg` painted
   368 × 238 (each at (31, 31, 31) with no block), **When** a committed test calls `check` on each,
   **Then** the first, third and fourth answer `passed` false with the verdict `size` at `ok` false
   and `words` `a saved picture is not the size asked`, and every other verdict at `ok` true; and
   the second answers `passed` true with every verdict at `ok` true.
4. **Given** the plain input of US3-S1 with `cut` (168, 112, 192, 128) in the `Asked`, `picture.jpg`
   and `small.jpg` painted 192 × 128 at (31, 31, 31), and `area.jpg` as before; and then the same
   with `picture.jpg` painted 368 × 240, **When** a committed test calls `check` on each, **Then**
   the first answers `passed` true with every verdict at `ok` true, and the second answers `passed`
   false with only the verdict `size` at `ok` false.
5. **Given** a picture painted by `paint::painted` at 368 × 240 with ground (31, 31, 31) and the
   blocks (176, 112, 32, 32) at (85, 85, 85), (0, 0, 64, 48) at (0, 0, 0) and (336, 208, 32, 32) at
   (255, 255, 255), saved by `paint::save`, and a file holding the text `not a picture`, **When** a
   committed test decodes both with `finished_picture::checks::decode` and calls `check` on the
   plain input with that second file as `area.jpg`, **Then** the picture decodes at 368 × 240 with
   264,960 bytes, each within 2 of the painted byte; its share of pixels whose largest byte is at
   most 2 is within 0.002 of 3,072 ÷ 88,320 (0.0348) and its share whose largest byte is at least
   253 within 0.002 of 1,024 ÷ 88,320 (0.0116); `decode` of the text file answers `Err` whose text
   holds that file's path; and `check` answers `Err` whose text holds `area.jpg`.
6. **Given** the plain input of US3-S1 with one more block of colour (0, 0, 0), its top left at
   (0, 0), on `picture.jpg` only: 64 × 32 (2,048 of 88,320 pixels, 0.0232); then 64 × 48
   (3,072, 0.0348); then 32 × 32 (1,024, 0.0116), **When** a committed test calls `check` on each,
   **Then** the first answers `passed` false with `black` at `ok` false, `value` within 0.002 of
   0.0232, `limit` 0.02 and `words` `too much of the picture is black`, and `zero_colour_jpeg` at
   `ok` true; the second answers `passed` false and its verdicts of kind `hard` at `ok` false are
   exactly `black` then `zero_colour_jpeg`, the latter with `value` within 0.002 of 0.0348, `limit`
   0.03 and `words` `too many pixels lost a colour`; and the third answers `passed` true.
7. **Given** the plain input of US3-S1 with one more block of colour (255, 255, 255), its top left
   at (0, 0), on `picture.jpg` only: 32 × 16 (512 of 88,320 pixels, 0.0058); then 16 × 16
   (256, 0.0029), **When** a committed test calls `check` on each, **Then** the first answers
   `passed` false with only `white` failed, at `value` within 0.0005 of 0.0058, `limit` 0.005 and
   `words` `too much of the picture is burnt white`; and the second answers `passed` true.
8. **Given** the plain input of US3-S1 with all three files painted 368 × 240 at (10, 10, 10) with
   no block; then all three at (26, 26, 26); then the plain input with `sky_hundredths` 20 in the
   `Asked`'s tone picks, **When** a committed test calls `check` on each, **Then** the first answers
   `passed` false with only `toned` failed, at `value` within 1 of 10.0, `limit` within 0.001 of
   22.95 and `words` `the picture has no tone`; the second answers `passed` true; and the third
   answers `passed` false with only `toned` failed, at `value` within 1 of 31.0 and `limit` within
   0.001 of 38.25 (0.75 × 255 × 0.20).
9. **Given** the plain input of US3-S1 with `area.jpg` painted 368 × 240 at (40, 40, 40) with no
   block; then at (36, 36, 36), **When** a committed test calls `check` on each, **Then** the first
   answers `passed` false with only `sky` failed, at `value` within 1 of 9.4 (40 less 30.6), `limit`
   8.0 and `words` `the sky is too bright`; and the second answers `passed` true with `sky` at
   `value` within 1 of 5.4.
10. **Given** the plain input of US3-S1 with `area.jpg` painted 368 × 240 at (31, 31, 21) with no
    block, as it is; then with `fall_off` `none` in the `Asked` and `fall_off_depth` none in the
    `Measures`; then with `sky_share` 0.3; and then with `area.jpg` painted at (31, 17, 17),
    `fall_off` `none` and `fall_off_depth` none, **When** a committed test calls `check` on each,
    **Then** the first answers `passed` false with only `neutral` failed, of `kind` `hard`, at
    `value` within 1 of 10.0, `limit` 8.0 and `words` `the sky is not neutral`; the second answers
    `passed` true with `neutral` at `limit` 12.0; the third answers `passed` true with `neutral` of
    `kind` `warning` at `ok` false and `words` `dark parts not neutral`; and the fourth answers
    `passed` false with `neutral` of `kind` `hard` at `ok` false, `value` within 1 of 14.0 and
    `limit` 12.0.
11. **Given** the plain input of US3-S1 with one more block (336, 208, 32, 32) of colour (0, 0, 0)
    on `area.jpg` only (its bottom right corner); then the same block at (10, 10, 10), **When** a
    committed test calls `check` on each, **Then** the first answers `passed` true with only
    `corners` failed, of `kind` `warning`, at `value` within 0.5 of 30.6, `limit` 26.0 and `words`
    `corner 31 under`; and the second answers `passed` true with every verdict at `ok` true and
    `corners` at `value` within 1 of 20.6.
12. **Given** the plain input of US3-S1 with, in the `Measures`, `covered` false; then `zero_colour`
    0.05; then `zero_colour` 0.031; then 0.014; then 0.009, **When** a committed test calls `check`
    on each, **Then** the first answers `passed` false with only `covered` failed and `words`
    `part of the measured area holds no data`; the second answers `passed` false with `zero_colour`
    at `ok` false, `value` 0.05, `limit` 0.03 and `words` `too many pixels lost a colour`,
    `zero_colour_jpeg` at `ok` true, and `colour_lost` at `ok` false with `words`
    `5.0 % of pixels lost a colour`; the third answers `passed` false with `zero_colour` at `ok`
    false; the fourth answers `passed` true with only `colour_lost` failed and `words`
    `1.4 % of pixels lost a colour`; and the fifth answers `passed` true with every verdict at `ok`
    true.
13. **Given** the plain input of US3-S1 with `coverage_known` false and, in the `Measures`,
    `zero_colour` 0.02, `sky_share` 0.3, `fall_off_depth` 0.6, `clipped` 0.0001, `sky_near_zero`
    true and `strength` 3000.0, and no strength pick, **When** a committed test calls `check`,
    **Then** it answers `passed` true; the verdicts at `ok` false are, in order, `coverage_unknown`,
    `colour_lost`, `little_sky`, `fall_off_deep`, `cores_clipped`, `sky_near_zero` and
    `strength_at_cap`, each of `kind` `warning`, with the `words` `coverage unknown`,
    `2.0 % of pixels lost a colour`, `little sky: the object may fill the field`,
    `fall-off deep: the object may fill the field`, `cores clipped`, `sky near zero` and
    `strength at cap`; and `neutral` is of `kind` `warning` at `ok` true.
14. **Given** the plain input of US3-S1 with one change each: `zero_colour` 0.01; `sky_share` 0.5;
    `fall_off_depth` 0.5; `fall_off` `none` with `fall_off_depth` none; `clipped` 0.00005; `clipped`
    0.00004; `strength` 50.5; `strength` 2999.4; `strength` 3000.0 with a strength pick of 3000,
    **When** a committed test calls `check` on each, **Then** `colour_lost` is at `ok` false with
    `words` `1.0 % of pixels lost a colour` for the first; `little_sky` is at `ok` true and
    `neutral` of `kind` `hard` for the second; `fall_off_deep` is at `ok` true for the third, and at
    `ok` true with no `value` for the fourth; `cores_clipped` is at `ok` false with `words`
    `cores clipped` for the fifth and at `ok` true for the sixth; `strength_at_cap` is at `ok` false
    with `words` `strength at cap` for the seventh and at `ok` true for the eighth and the ninth;
    and every one answers `passed` true.
15. **Given** the plain input of US3-S1 with `area.jpg` painted 368 × 240 at (31, 31, 31) with one
    block (0, 0, 368, 112) at (100, 100, 60), so that its top 6 of 12 rows of 20 px tiles (108 of
    216 tiles) hold mostly the block, **When** a committed test calls `check`, **Then** it answers
    `passed` true; `toned` has `value` within 1 of 65.5 (the mean of the 108th and 109th of the 216
    green tile medians, 31 and 100); `sky` has `value` within 1 of 0.4 and `neutral` `value` within
    1 of 0.0, because the darkest 54 tiles all lie below the block.

---

### User Story 4 - The box comes from where each sub lay (Priority: P1)

As the observer, I want the part of each stack a picture keeps to be worked out from where each
stacked sub lay, so that a finished picture shows the field most subs covered and leaves out the
thin edges a few reached, and a box I pick stays inside that part.

**Why this priority**: every finish measures its sky inside this part of the stack, and no picture
engine can know where the console laid each sub: only the stack record says (decision N4). It is
geometry on the stack record's numbers; no pixel is read.

**Independent Test**: `crates/finished-picture/tests/picture/cover.rs`, filled by this story,
under `cargo nextest run` (`--test picture cover::`).

**Acceptance Scenarios**:

1. **Given** no stack record, **When** a committed test calls
   `finished_picture::cover::measured_area(size, None)`, **Then** it answers exactly
   `Ok(Area { x: 8, y: 8, width: 368, height: 240 })` for a stack of 384 × 256 (the whole stack
   less 8 px a side), `Ok(Area { x: 8, y: 8, width: 284, height: 192 })` for 300 × 208, and for
   384 × 207, whose area would be 191 px high, `Err(CoverRefusal::TooLittle)`, whose `words()` is
   exactly `too little of the field is covered`.
2. **Given** 24 subs, each `Placed { rotation_deg: 0.0, shift_px: [0.0, 0.0] }`, **When** a
   committed test calls `measured_area` with them for a stack of 384 × 256 and for one of
   390 × 260, **Then** both answer exactly `Ok(Area { x: 8, y: 8, width: 368, height: 240 })`:
   24 × 16 whole cells of 16 px, every one reached by all 24 subs, less 8 px a side; at 390 × 260
   the 6 px at the right and the 4 px at the bottom lie in no whole cell and are left out, while
   `measured_area` of 390 × 260 with no stack record answers
   `Area { x: 8, y: 8, width: 374, height: 244 }`.
3. **Given** a stack of 384 × 256 and ten subs at rotation 0, **When** a committed test calls
   `measured_area` with nine at shift [0, 0] and one at [64, 0], and again with eight at [0, 0]
   and two at [64, 0], **Then** the first answers exactly
   `Area { x: 8, y: 8, width: 368, height: 240 }`, every 16 px cell being reached by at least 9
   of the 10 subs; and the second answers exactly `Area { x: 72, y: 24, width: 304, height: 192 }`:
   the cells whose centre lies left of x = 64 are reached by 8 of the 10 and are dropped, the
   largest block of the stack's shape in the rest is 20 × 13 cells (13 = 20 × 256 ÷ 384 rounded),
   it fits at four places, two of them (rows 1 and 2, column 4) are equally near the middle, and
   the upper is taken: x = 4 × 16 + 8, y = 1 × 16 + 8, width 20 × 16 − 16, height 13 × 16 − 16.
4. **Given** a stack of 384 × 256 and ten subs at shift [0, 0], all at one rotation about the
   stack's centre, **When** a committed test calls `measured_area` with all ten at
   `rotation_deg` 10.0, and again with all ten at -10.0, **Then** it answers exactly
   `Area { x: 56, y: 24, width: 304, height: 192 }` for 10.0 and
   `Area { x: 24, y: 24, width: 304, height: 192 }` for -10.0: each time a block of 20 × 13 cells
   fits at two places equally near the middle and the one in the upper row is taken, and the two
   answers mirror each other about the stack's middle column (56 + 304 + 24 = 384).
5. **Given** a stack of 384 × 256 and ten subs, all at shift [24, 8], **When** a committed test
   calls `measured_area` with all ten at `rotation_deg` 6.0, and again at -6.0, **Then** it
   answers exactly `Area { x: 40, y: 40, width: 320, height: 208 }` for 6.0 and
   `Area { x: 40, y: 24, width: 320, height: 208 }` for -6.0, each the only place where a block
   of 21 × 14 cells, the largest that fits, lies, by this rule: a sub at rotation θ and shift
   [sx, sy] reaches the cell centred at (X, Y) when `u = cos θ · dx − sin θ · dy + 192` lies from
   0 to 384 and `v = sin θ · dx + cos θ · dy + 128` from 0 to 256, with `dx = X − (192 + sx)` and
   `dy = Y − (128 + sy)`, both ends included.
6. **Given** a stack of 384 × 256, **When** a committed test calls `measured_area` with ten subs
   at rotation 0, six at shift [0, 0], two at [0, 128] and two at [0, -128], and again with an
   empty list of subs, **Then** both answer `Err(CoverRefusal::TooLittle)`, whose `words()` is
   exactly `too little of the field is covered`: in the first no 16 px cell is reached by 9 of
   the 10 subs, since the two shifted down reach only rows below y = 128 and the two shifted up
   only rows above it; in the second no sub reaches any cell.
7. **Given** ten subs at rotation 0, **When** a committed test calls `measured_area` for a stack
   of 384 × 256 with all ten at shift [0, 64], and for a stack of 1536 × 1024 with five at
   [0, 400] and five at [0, -400], **Then** both answer `Err(CoverRefusal::TooLittle)`: the first
   block, `Area { x: 56, y: 72, width: 272, height: 176 }`, is under 192 px on its shorter side;
   the second, 320 × 208 = 66,560 px, is under 1/16 of 1536 × 1024 (98,304 px) while 208 px on
   its shorter side.
8. **Given** a stack of 384 × 256 and the area `Area { x: 8, y: 8, width: 368, height: 240 }`,
   **When** a committed test calls `finished_picture::cover::check_cut(stack, area, cut)`,
   **Then** it answers `Ok(())` for each of these cuts, given as x, y, width, height:
   (8, 8, 360, 240), the stack's own shape as high as the area; (16, 8, 360, 240), whose right
   edge, 376, is the area's; (100, 100, 96, 64), exactly 1/16 of the stack's 98,304 px; and
   (8, 8, 306, 200), exactly 2 % off the stack's shape in whole numbers
   (50 × |306 × 256 − 384 × 200| = 76,800 = 384 × 200).
9. **Given** the same stack and area, **When** a committed test calls `check_cut` with cuts that
   break a bound, **Then** (0, 8, 360, 240) and (16, 16, 360, 240), whose bottom, 256, lies
   below the area's, 248, answer `Err(CoverRefusal::Outside)`, words exactly
   `the box must lie inside the measured area`; (8, 8, 307, 200), where 50 × 1,792 = 89,600 is
   over 76,800, and (8, 8, 368, 240), the area itself, 368 ÷ 240 being 2.2 % off 384 ÷ 256,
   answer `Err(CoverRefusal::Shape)`, words exactly
   `the box must have the stack's shape within 2 %`; (100, 100, 93, 62), 5,766 px, answers
   `Err(CoverRefusal::TooSmall)`, words exactly
   `the box must be at least 1/16 of the stack's area`; and the bounds are tried in that order:
   (0, 0, 10, 10) answers `Outside` and (8, 8, 30, 10) answers `Shape`.

---

### User Story 5 - The engine's printed lines are read (Priority: P1)

As the observer, I want the picture program to read what the engine prints into plain blocks, in
order, from whole lines it knows and nothing else, so a finish is judged on what the engine really
said and never on a debug line, a stray Python line or a line torn in half.

**Why this priority**: the adapter (US8) judges every engine call by these blocks, and in the
trial exit 0 with the success line proved nothing by itself. The engine's output is mostly debug
text, its Python lines arrive anywhere, and a line can be torn.

**Independent Test**: `crates/finished-picture/tests/picture/engine_lines.rs`, filled by this story,
under `cargo nextest run` (`--test picture engine_lines::`).

**Acceptance Scenarios**:

1. **Given** the committed captures `check-ok`, `nothing-run`, `no-script`, `folder-not-seen` and
   `no-settings-file` (each case's `stdout.txt` under `fixtures/finished-picture/siril/`), **When**
   a committed test passes each one's text to `finished_picture::siril::read::read`, **Then** the
   answers are exactly: for `check-ok` `[Version("1.4.5"), Running("requires"),
   Running("set32bits"), Running("setext"), Succeeded]`; for `nothing-run` `[Version("1.4.5"),
   Succeeded]`; for `no-script` `[Version("1.4.5")]`; and for `folder-not-seen` and for
   `no-settings-file` an empty list (their one line, `log: Settings could not be loaded from ...`,
   gives no block).
2. **Given** the committed captures `needs-newer`, `refused-command` and `input-cut-short` and the
   captures' index `fixtures/finished-picture/siril/captures.json`, **When** a committed test reads
   each one's `stdout.txt` with `read`, **Then** each answer holds exactly one `ErrorLine`, whose
   text is that case's `error_line` in the index less its first five characters `log: ` (`Error in
   line 1 ('requires'): generic error.`, `Error in line 12 ('pm'): invalid input image.`, `Error in
   line 4 ('load'): file not found.`); its last block is `Failed`; it holds no `Succeeded`; the
   command of its last `Running` block is the index's `last_command` (`requires`, `pm`, `load`); and
   in the answer for `refused-command` the first `Read` block is `Read { file:
   "M42-5s-baseline-linear.fit", layers: 3, size: Size { width: 4944, height: 3284 }, bits: 32 }`
   and the last is `Read { file: "c_g", layers: 1, size: Size { width: 4736, height: 2964 }, bits:
   32 }`.
3. **Given** the committed capture `finish-ok` (the engine's lines for one finish of a stack 4,944 ×
   3,284) and its entry in the captures' index, **When** a committed test reads its `stdout.txt`
   with `read`, **Then** the first block is `Version("1.4.5")`, the index's `engine_version`;
   exactly one block is `Normalised`; of the `Read` blocks exactly one has the file `stack.fits`,
   and it is `Read { file: "stack.fits", layers: 3, size: Size { width: 4944, height: 3284 }, bits:
   32 }`; the `Saved` blocks are exactly three, in this order: `area.jpg`, quality 92, 3 layers,
   2,000 × 1,326; `picture.jpg`, quality 95, 3 layers, 4,368 × 2,896; `small.jpg`, quality 92, 3
   layers, 2,000 × 1,326 (the index's three `saving_jpg` lines); the commands of the `Running`
   blocks, in order, are the first word of each line of the capture's `script.ssf` that does not
   start with `#`, 90 of them from `requires` to `savejpg`; the last block is `Succeeded`; and no
   block is `Failed`, `ErrorLine` or `MissingFigure`.
4. **Given** the committed capture `finish-ok` and the twelve figures its entry in the captures'
   index lists under `expect.figures` (each a name with the mean, median, min, max and mad its line
   printed, copied from the engine's lines when they were recorded), **When** a committed test reads
   its `stdout.txt` with `read` and keeps the `Figure` blocks, **Then** they are twelve, in the
   index's order (`covered`, `clipped`, `fall_off_1`, `fall_off_2`, `sky`, `zero_skip`, `sky_share`,
   `black`, `sky_height`, `strength`, `midtone`, `zero_colour`), each equal to the index's entry in
   every field exactly (`sky` is mean 1716.7, median 1716.9, min 0.0, max 1750.2, mad `Some(10.0)`);
   `mad` is `None` for the other eleven; and no `Figure` has the mean 1707.6, which is the capture's
   `stat main` line with no `log: # FIGURE` line before it.
5. **Given** the committed captures `finish-small-ok` and `finish-small-picked` (two finishes of one
   stack of 384 × 256, the second with a `crop` after the tone, no fall-off step and three tone
   picks) and their entries in the captures' index, **When** a committed test reads each
   `stdout.txt` with `read`, **Then** each answer's `Figure` blocks equal its entry's
   `expect.figures` list exactly and in order (twelve for `finish-small-ok`; ten, with no
   `fall_off_1` or `fall_off_2`, for `finish-small-picked`); each answer has exactly one `Read`
   block with the file `stack.fits`, `Read { file: "stack.fits", layers: 3, size: Size { width: 384,
   height: 256 }, bits: 32 }`; its `Saved` blocks are, in order, `area.jpg`, `picture.jpg` and
   `small.jpg`, each with 3 layers, of the qualities 92, 95 and 92, of 368 × 240 all three for
   `finish-small-ok` and of 368 × 240, 192 × 128 and 192 × 128 for `finish-small-picked`; its
   `Running` commands, in order, are the first words of the lines of that capture's `script.ssf`
   that do not start with `#` (88 and 76 of them); and its last block is `Succeeded`.
6. **Given** this output, written by the test, each line ending in a line feed: `g_unlink() failed`;
   `log: # finished-picture recipe r1`; `log: B&W layer: Mean: 5.0, Median: 5.0, Sigma: 0.0, Min:
   5.0, Max: 5.0, bgnoise: 0.0`; `log: # FIGURE sky`; `log: Running command: stat`; `log: Failed to
   prepare virtual environment: no network`; `Expression0: a debug line`; `log: B&W layer: Mean:
   -15.5, Median: -14.7, Sigma: -nan, Min: -32.7, Max: 2.5, bgnoise: 1.2, avgDev: 6.3, MAD: 5.4,
   sqrt(BWMV): 8.0`; `log: Running command: stat`; `log: B&W layer: Mean: 1707.6, Median: 1708.9,
   Sigma: 14.2, Min: 0.0, Max: 1750.0, bgnoise: 3.7, avgDev: 11.3, MAD: 9.3, sqrt(BWMV): 14.3`;
   `log: # FIGURE black`; `log: B&W layer: Mean: -78.0, Median: nan, Sigma: 0.0, Min: -78.0, Max:
   -nan, bgnoise: 0.0`, **When** a committed test reads it with `read`, **Then** the answer is
   exactly four blocks: `Running("stat")`; a `Figure` named `sky` with mean `-15.5`, median `-14.7`,
   min `-32.7`, max 2.5 and mad `Some(5.4)`; `Running("stat")`; and a `Figure` named `black` with
   mean `-78.0`, min `-78.0`, mad `None`, and a median and a max for which `f64::is_nan` is true.
   The debug lines, the Python line, the comment line and the two `B&W layer:` lines that no open
   `log: # FIGURE` line awaits give no block.
7. **Given** this output, written by the test, each line ending in a line feed (a made-up output:
   lines of the kinds a failed engine call printed on a made-up stack whose sky was under zero, in
   an order of the test's own): `log: # FIGURE zero_skip`; `log:
   Running command: stat`; `log: Statistics computation failed for channel 0 (all nil?).`; `log:
   Running command: pm`; `log: # FIGURE sky_share`; `log: Running command: stat`; `log: B&W layer:
   Mean: 43960.5, Median: 32767.9, Sigma: 15539.7, Min: 32767.5, Max: 65535.0, bgnoise: 23170.1`;
   `log: # FIGURE black`; `log: Running command: stat`; `log: Error in pixel math expression
   'var_1*0+med(var_2)-5.4856*mad(var_2)' at character 11`; `log: Script execution failed.`,
   **When** a committed test reads it with `read`, **Then** the answer is exactly `Running("stat")`,
   `Running("pm")`, `MissingFigure("zero_skip")`, `Running("stat")`, a `Figure` named `sky_share`
   with mean 43960.5, median 32767.9, min 32767.5, max 65535.0 and mad `None`, `Running("stat")`,
   `MissingFigure("black")`, `Failed`, with no `ErrorLine`; and the output of the two lines `log: #
   FIGURE black` and `log: Running command: stat`, each with its line feed, reads as exactly
   `Running("stat")`, `MissingFigure("black")`.
8. **Given** this output, written by the test, each line ending in a line feed: `log: # FIGURE sky`;
   `log: B&W layer: Mean: 17g_unlink() failed` (a line torn by a debug write); `16.7, Median:
   1716.9, Sigma: 13.9, Min: 0.0, Max: 1750.2, MAD: 10.0`; `log: B&W layer: Mean: 1707.6, Median:
   1708.9, Sigma: 14.2, Min: 0.0, Max: 1750.0, MAD: 9.3`; `log: # FIGURE black`; `log: B&W layer:
   Mean: 1657.8, Median: 1657.8, Sigma: -nan, Min: 1657.8, bgnoise: 0.0` (no `Max`); `log: Script
   execution finished successfully.`, **When** a committed test reads it with `read`, **Then** the
   answer is exactly `MissingFigure("sky")`, `MissingFigure("black")`, `Succeeded`: the first `B&W
   layer:` line after `log: # FIGURE sky` is that figure's line although it cannot be read, so the
   whole line after it (mean 1707.6) is taken for no figure.
9. **Given** this output, written by the test, with no line feed after its last line: `log: Saving
   JPG: file /work/area.jpg, quality=92%, 3 layer(s), 368x240 pixels`; `log: Reading FITS: file
   /work/stack.fits, 3 layer(s), 384x256 pixels, 32 bits`; `log: Saving FITS: file c.fit, 3
   layer(s), 368x240 pixels, 32 bits`; `  log: Running command: crop` (two spaces first); `log:
   Running command: crop`; `log: Error in line 9 ('pm'): invalid arguments.`; `log: Script execution
   finished successfully.`, **When** a committed test reads it with `read`, and reads the empty
   text, **Then** the first answer is exactly `Saved { file: "area.jpg", quality: 92, layers: 3,
   size: Size { width: 368, height: 240 } }`, `Read { file: "stack.fits", layers: 3, size: Size {
   width: 384, height: 256 }, bits: 32 }`, `Running("crop")`, `ErrorLine("Error in line 9 ('pm'):
   invalid arguments.")`, with no `Succeeded`, because the success line has no line feed after it;
   and the second answer is an empty list.
10. **Given** the committed folder `fixtures/finished-picture/siril/` and its index `captures.json`,
    **When** a committed test walks the folder, **Then** its sub-folders are exactly the eleven case
    names the index's `cases` holds; each holds a `stdout.txt` and an `exit-code.txt`, and each
    `exit-code.txt` is the index's `status` for that case followed by one line feed; every line of
    every `stdout.txt` starts with `log: `; no line of a `stdout.txt`, put in lower case, holds
    `execution time`, `threads` or `logical processors`; every space-separated word of a
    `stdout.txt` line that holds a `/` starts with `WORK/` once a leading `'`, `"` or `[` is
    dropped; and no file anywhere under the folder holds `/home/` or `/Users/`.

---

### User Story 6 - The finish recipe is written as one engine script (Priority: P1)

As the observer, I want every finish written as one script of the engine's own commands from a fixed
recipe, word for word the text that was run on real stacks, and the figures the engine prints turned
into the few measures the checks read, so a finish can be made again exactly and no text from a
caller ever reaches the engine.

**Why this priority**: the script is the whole of what the program asks the engine, and the gates
never run the engine. So the text is pinned byte for byte to the text that ran, and every pick
changes only its own lines.

**Independent Test**: `crates/finished-picture/tests/picture/recipe.rs`, filled by this story, under
`cargo nextest run` (`--test picture recipe::`).

**Acceptance Scenarios**:

1. **Given** an ask (`finished_picture::types::Asked`) with `area` x 296, y 248, width 4368, height
   2896, `cut` `None`, `fall_off` `FallOff::Bowl` and `tone` `TonePicks::default()` (no pick),
   **When** a committed test calls `finished_picture::siril::recipe::script` with it, **Then** the
   text equals the committed capture `fixtures/finished-picture/siril/finish-ok/script.ssf` byte for
   byte: 103 lines, each ending in a line feed, the first `# finished-picture recipe r1`, the second
   `requires 1.4.0`, the seventh `crop 296 248 4368 2896` and the last `savejpg small 92`.
2. **Given** an ask with `area` x 8, y 8, width 368, height 240, `cut` `None`, `FallOff::Bowl` and
   no tone pick, **When** a committed test calls `script` with it, **Then** the text equals
   `fixtures/finished-picture/siril/finish-small-ok/script.ssf` byte for byte: 101 lines, the
   seventh `crop 8 8 368 240`, and no line `resample -maxdim=2000`.
3. **Given** an ask with `area` x 8, y 8, width 368, height 240, `cut` `Some` x 168, y 112, width
   192, height 128, `fall_off` `FallOff::None`, and `tone` with strength `Some(400)`,
   `sky_hundredths` `Some(10)` and `colour_hundredths` `Some(25)`, **When** a committed test calls
   `script` with it, **Then** the text equals
   `fixtures/finished-picture/siril/finish-small-picked/script.ssf` byte for byte: 87 lines, holding
   `load c`, `pm "$s0$ * 0 + 400"`, `pm "0.90 * $s$ / (0.80 * $s$ + 0.10)"`, `pm "max(1.25 * $v_r$ -
   0.25 * $i$, 0)"` and `crop 160 104 192 128` (168 − 8 and 112 − 8), and no line `# FIGURE
   fall_off_1` or `# FIGURE fall_off_2`.
4. **Given** an ask with `area` x 296, y 248, width 4368, height 2896, `cut` `None`, `fall_off`
   `FallOff::None` and no tone pick, **When** a committed test calls `script` with it, **Then** the
   text equals the capture `finish-ok`'s `script.ssf` with its lines 16 to 37 (from the first `pm
   "$c_g$ + $c_b$"` to the second `pm "$c$ / max($m3$ / max($m3$), 0.5)"`, 22 lines that hold `#
   FIGURE fall_off_1` and `# FIGURE fall_off_2`) replaced by the one line `load c`: 82 lines,
   nothing else changed.
5. **Given** two asks with `area` x 296, y 248, width 4368, height 2896, `FallOff::Bowl` and no tone
   pick, one with `cut` `Some` x 1896, y 1448, width 2184, height 1448 and one with `cut` `Some`
   equal to the `area`, **When** a committed test calls `script` with each, **Then** the first text
   equals the capture `finish-ok`'s `script.ssf` with the line `crop 1600 1200 2184 1448` put after
   its line 100 (the second `load fin`), 104 lines, nothing else differing; and the second, whose
   `cut` equals its `area`, equals the capture byte for byte (103 lines, no `crop` line put
   there).
6. **Given** asks with `area` x 296, y 248, width 4368, height 2896, `cut` `None`, `FallOff::Bowl`
   and only `strength` picked, `Some(50)` or `Some(3000)`, **When** a committed test calls `script`
   with each, **Then** each text equals the capture `finish-ok`'s `script.ssf` with its line 65, `pm
   "min(3000, max(50, 1 / $s0$))"`, replaced by `pm "$s0$ * 0 + 50"` and by `pm "$s0$ * 0 + 3000"`,
   and nothing else changed.
7. **Given** asks with `area` x 296, y 248, width 4368, height 2896, `cut` `None`, `FallOff::Bowl`
   and only `sky_hundredths` picked, `Some(4)`, `Some(8)`, `Some(20)` or `Some(12)`, **When** a
   committed test calls `script` with each, **Then** each text equals the capture `finish-ok`'s
   `script.ssf` with its line 79, `pm "0.88 * $s$ / (0.76 * $s$ + 0.12)"`, replaced by `pm "0.96 *
   $s$ / (0.92 * $s$ + 0.04)"` for 4, `pm "0.92 * $s$ / (0.84 * $s$ + 0.08)"` for 8 and `pm "0.80 *
   $s$ / (0.60 * $s$ + 0.20)"` for 20, nothing else changed; and for 12 it equals the capture byte
   for byte.
8. **Given** asks with `area` x 296, y 248, width 4368, height 2896, `cut` `None`, `FallOff::Bowl`
   and only `colour_hundredths` picked, `Some(80)` or `Some(0)`, **When** a committed test calls
   `script` with each, **Then** for 80 the text equals the capture `finish-ok`'s `script.ssf` with
   six lines put after its line 76 (`save i`): `pm "max(1.80 * $v_r$ - 0.80 * $i$, 0)"`, `save w_r`,
   `pm "max(1.80 * $v_g$ - 0.80 * $i$, 0)"`, `save w_g`, `pm "max(1.80 * $v_b$ - 0.80 * $i$, 0)"`,
   `save w_b`, and its lines 85, 87, 89 and 91 replaced by `pm "$g$ / max(1, $g$ * max($w_r$,
   max($w_g$, $w_b$)))"`, `pm "$w_r$ * $h$"`, `pm "$w_g$ * $h$"` and `pm "$w_b$ * $h$"`, 109 lines;
   and for 0 the same text with `1.00` in place of `1.80` and `0.00` in place of `0.80`, also 109
   lines, so not the capture's text.
9. **Given** asks with `FallOff::Bowl`, no tone pick, and: `area` x 8, y 8, width 2000, height 1326,
   no `cut`; `area` x 8, y 8, width 1326, height 2000, no `cut`; `area` x 8, y 8, width 1326, height
   2001, no `cut`; `area` x 296, y 248, width 4368, height 2896 with `cut` x 1896, y 1448, width
   2000, height 1326; and that `area` with `cut` x 1896, y 1448, width 2001, height 1326, **When** a
   committed test calls `script` with each, **Then**, against the capture `finish-ok`'s
   `script.ssf`, whose lines 98 and 102 are `resample -maxdim=2000`: the first is that text with
   line 7 `crop 8 8 2000 1326` and lines 98 and 102 left out; the second the same with `crop 8 8
   1326 2000`; the third has line 7 `crop 8 8 1326 2001` and nothing else changed; the fourth has
   `crop 1600 1200 2000 1326` put after line 100 and line 102 left out; the fifth has `crop 1600
   1200 2001 1326` put after line 100 and nothing left out.
10. **Given** the module `finished_picture::siril::recipe`, **When** a committed test reads `ID` and
    `FIRST_LINE`, calls `check_script()`, and calls `figure_names` for an ask with `FallOff::Bowl`
    and for one with `FallOff::None`, **Then** `ID` is `r1`; `FIRST_LINE` is `# finished-picture
    recipe r1`; `check_script()` equals `fixtures/finished-picture/siril/check-ok/script.ssf` byte
    for byte, the three lines `requires 1.4.0`, `set32bits`, `setext fit`, each ending in a line
    feed; `figure_names` answers `covered`, `clipped`, `fall_off_1`, `fall_off_2`, `sky`,
    `zero_skip`, `sky_share`, `black`, `sky_height`, `strength`, `midtone`, `zero_colour` for
    `Bowl`, and the same ten without `fall_off_1` and `fall_off_2` for `None`.
11. **Given** the twelve figures the captures' index `fixtures/finished-picture/siril/captures.json`
    holds for `finish-ok` under `expect.figures` (each a name with the mean, median, min, max and
    mad its line printed, copied from the engine's lines when they were recorded) as a `Printed`
    with `engine_version` `1.4.5` and `normalised` true, that entry's `asked` (`area` x 296, y 248,
    width 4368, height 2896, `FallOff::Bowl`, no pick) and its `stack` 4944 × 3284, **When** a
    committed test calls `finished_picture::siril::recipe::measures` with them, **Then** it answers
    `Ok` with `covered` true; `clipped` within 0.000001 of 0.000122; `sky_share` within 0.0001 of
    0.7422; `zero_colour` within 0.00001 of 0.00626; `strength` within 0.01 of 1081.06; `midtone`
    within 0.0001 of 0.4874 (each the value in that entry's `expect.measures`); `black` exactly
    1657.8; `sky_height` exactly 60.6; `sky_near_zero` false; and `fall_off_depth` `Some` within
    0.0001 of 0.2568, worked as: lowest (3248.5 ÷ 3992.6) × (3921.9 ÷ 4018.2) = 0.79413, half² 2472²
    plus 1642² = 8,806,948, far² from the corner (4664, 3144) 2192² plus 1502² = 7,060,868, and (1 −
    0.79413) × 8,806,948 ÷ 7,060,868 = 0.25678.
12. **Given** the twelve figures the captures' index holds for `finish-small-ok` as a `Printed`, an
    ask with `area` x 8, y 8, width 368, height 240, `FallOff::Bowl`, no pick, and a stack of 384 ×
    256, changed one way at a time, **When** a committed test calls `measures` with each, **Then**
    every answer is `Ok`; unchanged, `covered` is true and `fall_off_depth` is within 0.0001 of
    0.0333, worked as (1 − (3820.5 ÷ 3928.4) × (3920.5 ÷ 3931.4)) × 53,248 ÷ 48,256 = 0.03328; with
    `covered`'s max 131070.0 and its mean still 65535.0, `covered` is false; with `sky`'s median
    40.0 and mad 10.0, `sky_near_zero` is true; with median `-14.7` and mad 5.4, true; with median
    44.5 and mad 10.0, false; with `black`'s mean `-78.0`, `black` is `-78.0`; with `fall_off_1`'s
    min `-1.8` and max 67.3, `fall_off_depth` is within 0.0001 of 1.1329. And the ten figures the
    index holds for `finish-small-picked`, with that entry's `asked` (`FallOff::None`, strength
    400), give `Ok` with `fall_off_depth` `None` and `strength` exactly 400.0.
13. **Given** the twelve figures the captures' index holds for `finish-small-ok` as a `Printed`, an
    ask with `area` x 8, y 8, width 368, height 240, `FallOff::Bowl` and no pick, and a stack of 384
    × 256, changed one way at a time, **When** a committed test calls `measures` with each, **Then**
    it answers `Err(Unreadable(words))` with exactly these words: with no `midtone` figure, `the
    figure midtone was not printed`; with no `fall_off_2` figure, `the figure fall_off_2 was not
    printed`, while the same figures with the ask's `fall_off` `FallOff::None` answer `Ok`; with
    `sky`'s `mad` `None`, `the figure sky printed no MAD`; with `zero_skip`'s mean 131069.9, `the
    figure zero_skip did not print a Mean of 131070.0`; with `fall_off_1`'s max 0.0, `the figure
    fall_off_1 printed a Max that is not over 0`; with `strength`'s mean `f64::NAN`, `the figure
    strength printed a number that is not finite`; and with `black`'s median `f64::NAN` (a number
    no measure reads), `the figure black printed a number that is not finite`.
14. **Given** the 216 asks made of: `area` x 296, y 248, width 4368, height 2896 or x 8, y 8, width
    368, height 240; `cut` `None`, or `cut` x 1896, y 1448, width 2000, height 1326 with the first
    area and x 168, y 112, width 192, height 128 with the second; `FallOff::Bowl` or
    `FallOff::None`; strength none, 50 or 3000; sky none, 4 or 20 hundredths; colour none, 0 or 80
    hundredths, **When** a committed test calls `script` with each, **Then** every text starts with
    the lines `# finished-picture recipe r1` and `requires 1.4.0`; ends with a line feed; holds no
    empty line and no character but printable ASCII and the line feed; its lines that start with `#`
    are its first line and one `# FIGURE <name>` line for each name `figure_names` gives for that
    ask, in that order, each followed directly by the line `stat` or `stat main`; no line but a `pm`
    line holds `/` or `"`; and it has 103 lines, less 21 with `FallOff::None`, plus 6 with a colour
    pick, plus 1 with a `cut`, less 1 when the `area`'s longer side is 2,000 or less, and less 1
    when the longer side of the `cut` (of the `area` when there is no `cut`) is 2,000 or less.

---

### User Story 7 - A simulated picture engine finishes with no program (Priority: P1)

As the observer, I want a picture engine that starts no program, paints its three pictures by a
fixed rule and answers fixed measures, with one look for each fault, so every verb, record and
refusal can be tested from end to end on a machine with no Siril.

**Why this priority**: the gates have no Siril. US10, US11, US12 and US15 test every verb
through this engine and rely on its answers exactly as they are fixed here.

**Independent Test**: `crates/finished-picture/tests/picture/simulated.rs`, filled by this
story, under `cargo nextest run` (`--test picture simulated::`).

**Acceptance Scenarios**:

1. **Given** a scratch folder holding only a file `keep.txt` with the text `keep`, **When** a
   committed test calls `finished_picture::simulated::Simulated::new` with `""` and with each name
   in `LOOKS`, then `check` on each engine with the path `work-1-check` under the scratch folder,
   and hashes the scratch folder with `support::hash_tree` before and after, **Then** `LOOKS` is
   exactly `black`, `burnt`, `cast`, `untoned`, `short`, `uncovered`, `zero_colour`, `little_sky`,
   `sky_near_zero`, `not_normalised`, `engine_missing`, `engine_series`, `engine_failed`,
   `engine_ended`, `engine_wrote_nothing`, `engine_unreadable` and `timed_out`, in that order; every
   `new` answers `Ok` and every engine's `name()` is `simulated`; every `check` answers `Ok` with
   the id name `simulated`, version `1` and path `""`; `work-1-check` does not exist; the two hashes
   are equal; and `Simulated::new("sparkle")` answers `Err("no such simulated look")`.
2. **Given** a scratch folder holding only the empty folder `pictures/M42/finishes/1`, and a
   `FinishAsk` with that folder as `into`, a `stack` path that does not exist, `stack_size`
   384 × 256 and an `Asked` with `area` (8, 8, 368, 240), no `cut`, `fall_off` `bowl` and no tone
   pick (together, "the plain ask"), **When** a committed test calls `finish` on
   `Simulated::new("")` and decodes the three pictures with `finished_picture::checks::decode`,
   **Then** it answers `Ok`; `support::hash_tree` of the scratch folder lists exactly `picture.jpg`,
   `small.jpg`, `area.jpg`, `finish.ssf`, `finish.out` and `finish.exit` under
   `pictures/M42/finishes/1`; `finish.ssf` is `# simulated engine` and a line feed, `finish.out` is
   empty and `finish.exit` is `0` and a line feed; each picture is 368 × 240, its pixel (10, 10) is
   (31, 31, 31) and its pixel (184, 120) is (85, 85, 85), each byte within 2; the answer's
   `picture`, `small`, `area_small` and `transcript` paths are those files; its `printed` has
   `engine_version` `1`, `normalised` true and no figure; and its `measures` are `covered` true,
   `clipped` 0, `zero_colour` 0.005, `sky_share` 0.8, `fall_off_depth` 0.25, `sky_near_zero` false,
   `strength` 500, `midtone` 0.5, `black` 100 and `sky_height` 131.
3. **Given** the plain ask of US7-S2; the same with `area` (8, 8, 2,080, 1,040); and the same with
   `area` (8, 8, 2,080, 1,040) and `cut` (528, 268, 1,040, 520), each `into` a new empty folder,
   **When** a committed test calls `finish` on `Simulated::new("")` with each, decodes the pictures,
   and calls `finished_picture::checks::check` on each answer with its `measures` and
   `coverage_known` true, **Then** the second's `picture.jpg` is 2,080 × 1,040 and its `small.jpg`
   and `area.jpg` 2,000 × 1,000; the third's `picture.jpg` and `small.jpg` are 1,040 × 520 and its
   `area.jpg` 2,000 × 1,000; and every `check` answers `passed` true with every verdict at `ok`
   true.
4. **Given** the plain ask of US7-S2 with `cut` (168, 112, 192, 128), `fall_off` `none` and the tone
   picks strength 400, sky 10 and colour 25 (hundredths); and the plain ask with one tone pick each:
   sky 4; sky 20; strength 3,000; strength 50; strength 3,000 with colour 80, **When** a committed
   test calls `finish` on `Simulated::new("")` with each and `check` on each answer with
   `coverage_known` true, **Then** the first's `picture.jpg` and `small.jpg` are 192 × 128 and its
   `area.jpg` 368 × 240, its `picture.jpg` pixel (5, 5) is (26, 26, 26) and pixel (96, 64) is (105,
   80, 80), its `measures` are `covered` true, `clipped` 0, `zero_colour` 0.005, `sky_share` 0.8, no
   `fall_off_depth`, `sky_near_zero` false, `strength` 400, `midtone` 0.5, `black` 100 and
   `sky_height` 131; `picture.jpg`'s pixel (10, 10) is (10, 10, 10) at sky 4 and (51, 51, 51) at sky
   20; its pixel (184, 120) is (200, 200, 200) at strength 3,000, (62, 62, 62) at strength 50 and
   (240, 200, 200) at strength 3,000 with colour 80; each byte within 2; and every `check` answers
   `passed` true with every verdict at `ok` true.
5. **Given** the plain ask of US7-S2, and the same with `fall_off` `none`, **When** a committed test
   calls `finish` on `Simulated::new` with each of `black`, `burnt`, `cast`, `untoned` and `short`,
   and `check` on each answer with `coverage_known` true, **Then** every `check` answers `passed`
   false, and its verdicts of kind `hard` at `ok` false are exactly `black` then `zero_colour_jpeg`
   for `black`, `white` for `burnt`, `neutral` for `cast`, `toned` for `untoned` and `size` for
   `short`, with either fall-off; `picture.jpg`'s pixel (184, 120) is (0, 0, 0) for `black` and
   (255, 255, 255) for `burnt`, and its pixel (10, 10) is (31, 31, 16) for `cast` and (10, 10, 10)
   for `untoned`, each byte within 2; and `picture.jpg` is 367 × 240 for `short`.
6. **Given** the plain ask of US7-S2, **When** a committed test calls `finish` on `Simulated::new`
   with each of `uncovered`, `zero_colour`, `little_sky`, `sky_near_zero` and `not_normalised`, and
   `check` on each answer with `coverage_known` true, **Then** each answers `Ok` with three pictures
   of 368 × 240 and the measures `covered` true, `clipped` 0, `zero_colour` 0.005, `sky_share` 0.8,
   `fall_off_depth` 0.25, `sky_near_zero` false, `strength` 500, `midtone` 0.5, `black` 100 and
   `sky_height` 131 but for one change each, in turn `covered` false, `zero_colour` 0.05,
   `sky_share` 0.3 and `sky_near_zero` true, and for `not_normalised` none, with
   `printed.normalised` false; and `check` answers `passed` false with only `covered` failed
   for the first; `passed` false with only `zero_colour` and `colour_lost` failed, the latter saying
   `5.0 % of pixels lost a colour`, for the second; `passed` true with only `little_sky` failed,
   saying `little sky: the object may fill the field`, for the third; `passed` true with only
   `sky_near_zero` failed for the fourth; and `passed` true with every verdict at `ok` true for the
   fifth.
7. **Given** the plain ask of US7-S2 and the folder `pictures/failed/M42` already holding a
   `finish.out` with the text `old`, **When** a committed test calls `finish` on `Simulated::new`
   with each of `engine_missing`, `engine_series`, `engine_failed`, `engine_ended`,
   `engine_wrote_nothing`, `engine_unreadable` and `timed_out`, **Then** each answers `Err` whose
   `word.as_str()` is that look, with `step` none and `detail` empty; `pictures/M42/finishes/1`
   holds no file; and `pictures/failed/M42` holds `finish.ssf` (`# simulated engine` and a line
   feed), an empty `finish.out` and `finish.exit` (`1` and a line feed), the text `old` gone.
8. **Given** the plain ask of US7-S2 twice, `into` the empty folders `pictures/M42/finishes/1` and
   `pictures/M42/finishes/2`, **When** a committed test calls `finish` on `Simulated::new("")` with
   each, **Then** the two `picture.jpg` files are equal byte for byte, and so are the two
   `small.jpg` files and the two `area.jpg` files.

---

### User Story 8 - The engine adapter finishes a picture (Priority: P1)

As the observer, I want the program to check that the installed engine is Siril 1.4.5 or a later
1.4 release, and to take a finish only when every line, figure and picture it expected is there,
whole and of the size asked, so a call that ends well but did the wrong thing never becomes a
picture.

**Why this priority**: it joins the one call (US2), the reader of printed lines (US5), the recipe
(US6) and the picture decoder (US3) into the port's two calls. Every real check and every real
finish goes through it.

**Independent Test**: `crates/finished-picture/tests/picture/adapter.rs`, filled by this story,
under `cargo nextest run` (`--test picture adapter::`).

**Acceptance Scenarios**:

1. **Given** the version texts `1.4.5`, `1.4.6`, `1.4.12`, `1.4.4`, `1.4.0`, `1.5.0`, `1.3.9`,
   `2.4.5`, `1.4`, `1.4.5.1`, `1.4.x`, `1.4.6-rc1` and the empty text, **When** a committed test
   calls `finished_picture::siril::in_series` on each and reads `SERIES_MIN` and the `name()` of
   a `Siril::new`, **Then** exactly the first three answer true and the other ten false;
   `SERIES_MIN` is `(1, 4, 5)`; and the name is `siril`.
2. **Given** a stub program that prints the capture `check-ok`'s `stdout.txt` and ends with status
   0, and a scratch pictures folder P, **When** a committed test calls `check` of a `Siril::new` of
   the stub with the work folder `P/work-<p>-check`, p being the test's `std::process::id()`,
   **Then** it answers `Ok` with the id exactly name `siril`, version `1.4.5` and path the stub's
   path as text; the stub's copy `script.ssf` equals the capture `check-ok`'s `script.ssf` byte
   for byte; the stub's `args` file holds `P/work-<p>-check` on the line after `-d`; that folder
   does not exist after the call; and `P/failed` does not exist.
3. **Given** stubs that end with status 0 after printing the capture `check-ok`'s `stdout.txt` with
   `1.4.5` in its first line made `1.4.4`; with it made `1.5.0`; and without its first line; and a
   stub that prints the capture `needs-newer`'s `stdout.txt` with status 1, each beside its own
   scratch pictures folder P, **When** a committed test calls `check` with `P/work-<p>-check` on
   each, **Then** the first three answer `engine_series` with no step and the detail exactly
   [`Welcome to siril 1.4.4 for linux (x86_64) - CLI`], [`Welcome to siril 1.5.0 for linux
   (x86_64) - CLI`] and []; the fourth answers `engine_series` with `step` `requires` and the
   detail [`Error in line 1 ('requires'): generic error.`]; after each, `P/failed/check` holds
   exactly `finish.ssf` equal to the capture `check-ok`'s `script.ssf`, `finish.out` equal to what
   that stub printed and `finish.exit` holding `0` (the first three) or `1` (the fourth) and a
   line feed; and `P/work-<p>-check` does not exist.
4. **Given** the test stack written at `S/stack.fits` (384 × 256, `NSUBS` 24); the folder
   `S/pics/M42/finishes/1`, made empty; three 368 × 240 JPEGs made by `checks::encode`; a stub
   that writes them into the work folder as `picture.jpg`, `small.jpg` and `area.jpg`, prints the
   capture `finish-small-ok`'s `stdout.txt` and ends with status 0; and a `FinishAsk` of that
   stack, 384 × 256, that folder and the `asked` the captures' index holds for that case (area x
   8, y 8, 368 × 240, `cut` `None`, fall-off `bowl`, no tone pick), **When** a committed test calls
   `finish` of a `Siril::new` of the stub, **Then** it answers `Ok`; `S/pics/M42/finishes/1` holds
   exactly `picture.jpg`, `small.jpg`, `area.jpg`, `finish.ssf`, `finish.out` and `finish.exit`,
   the pictures with the bytes the stub was given, `finish.ssf` equal to the capture's
   `script.ssf` byte for byte, `finish.out` equal to its `stdout.txt` and `finish.exit` exactly `0`
   and a line feed; the answer's six paths are those files; its `printed` has `engine_version`
   `1.4.5`, `normalised` true and figures equal, name for name and number for number, to the
   twelve the captures' index holds for that case; the stub's `found` file is exactly the lines
   `finish.err`, `finish.out`, `finish.ssf`, `settings.ini`, `stack.fits -> S/stack.fits`; its
   `args` file holds `S/pics/M42/work-<p>-1` on the line after `-d`; that folder and `S/pics/failed`
   do not exist; and the stack file holds the bytes it held before.
5. **Given** the test stack at `S/stack.fits` (384 × 256, `NSUBS` 24); the empty folder
   `S/pics/M42/finishes/1`; a stub that writes three 368 × 240 JPEGs made by `checks::encode` into
   the work folder as `picture.jpg`, `small.jpg` and `area.jpg`, prints the capture
   `finish-small-ok`'s `stdout.txt` and ends with status 0; and a `FinishAsk` of that stack,
   384 × 256, that folder and the ask area x 8, y 8, 368 × 240, no `cut`, fall-off `bowl` and no
   tone pick, **When** a committed test calls `finish`
   and reads the answer's `measures`, **Then** `clipped` is 0.0011551 (65610.7 ÷ 65535 − 1),
   `sky_share` 0.9511315 (2 × 63933.7 ÷ 65535 − 1), `zero_colour` 0.0029328 (65727.2 ÷ 65535 −
   1), `midtone` 0.4632349 (30358.1 ÷ 65535) and `fall_off_depth` 0.0332834 ((1 − (3820.5 ÷
   3928.4) × (3920.5 ÷ 3931.4)) × 53,248 ÷ 48,256, where 53,248 is 192² + 128² and 48,256 is
   184² + 120²), each within 0.000001; `strength` 2159.3699 (141514304.6 ÷ 65535)
   within 0.0001; `black` exactly 1654.9 and `sky_height` exactly 30.3; `covered` true (its
   figure's Max is 65535.0); and `sky_near_zero` false (Median 1684.5 is not under 4.4478 × 4.1).
6. **Given** the capture `finish-ok`'s `stdout.txt` with a `FinishAsk` of the stack size and the
   `asked` the captures' index holds for it (stack 4,944 × 3,284; area x 296, y 248, 4,368 ×
   2,896; `cut` `None`; fall-off `bowl`; no tone pick), and the capture `finish-small-picked`'s
   with its own (stack 384 × 256; area x 8, y 8, 368 × 240; `cut` x 168, y 112, 192 × 128;
   fall-off `none`; strength 400, sky 10 and colour 25 hundredths), any `stack` and `into` in
   both, **When** a committed test calls `finished_picture::siril::read_finish` on each, **Then**
   each answers `Ok` with `engine_version` `1.4.5`, `normalised` true and figures equal, name for
   name and number for number, to the list the captures' index holds for that case (twelve and
   ten); `finish-ok`'s measures have `covered` true, `sky_near_zero` false, and agree with that
   case's `expect.measures` in the index at its rounding: `sky_share` 0.7422 within 0.00005,
   `fall_off_depth` 0.257 within 0.0005, `clipped` 122 parts per million within 0.5, `zero_colour`
   0.00626 within 0.000005, `strength` 1081.06 within 0.005 and `midtone` 0.4874 within 0.00005;
   and `finish-small-picked`'s `fall_off_depth` is `None` and its `strength` exactly 400.
7. **Given** the capture `finish-small-ok`'s `stdout.txt` and the `FinishAsk` of US8-S4, **When** a
   committed test calls `read_finish` on that text as it is and on copies with one change each,
   **Then** the text as it is answers `Ok`, and so do a copy whose `small.jpg` line says `368x239
   pixels` (one pixel short on the short side) and a copy without the line `log: Normalizing input
   data to our float range [0, 1]`, the last with `normalised` false; and each of these copies
   answers `engine_unreadable`: the line `log: Reading FITS: file stack.fits, 3 layer(s), 384x256
   pixels, 32 bits` taken out; that line written twice; that line saying `384x255 pixels`; that line
   saying `1 layer(s)`; that line saying `16 bits`; the line `log: Saving JPG: file small.jpg,
   quality=92%, 3 layer(s), 368x240 pixels` taken out; the `picture.jpg` line saying `368x239
   pixels`; the `picture.jpg` line saying `quality=92%`; the `area.jpg` line saying `368x238
   pixels`; and the line `log: Welcome to siril 1.4.5 for linux (x86_64) - CLI` taken out.
8. **Given** the same text and ask, **When** a committed test calls `read_finish` on copies with
   one change each, **Then** each answers `engine_unreadable`: the `layer:` line after `log: #
   FIGURE sky` taken out; the line `log: # FIGURE black` taken out, its `layer:` line kept; the
   line `log: # FIGURE black` and the `layer:` line after it written a second time after
   themselves; those two lines and the two of `sky_height` swapped; and the `layer:` line after
   `log: # FIGURE zero_skip` saying `Mean: 131069.9` for `Mean: 131070.0`, whose answer has no step
   and a detail of one line that holds `zero_skip`.
9. **Given** the stack, folder and ask of US8-S4 and a stub that prints the capture
   `nothing-run`'s `stdout.txt` (the engine's success line with nothing done) and ends with status
   0, **When** a committed test calls `finish`, **Then** it answers `engine_unreadable`;
   `S/pics/M42/finishes/1` is empty; `S/pics/failed/M42` holds exactly `finish.ssf` equal to the
   capture `finish-small-ok`'s `script.ssf`, `finish.out` equal to `nothing-run`'s `stdout.txt` and
   `finish.exit` exactly `0` and a line feed; and `S/pics/M42/work-<p>-1` does not exist.
10. **Given** a scratch folder set up as in US8-S4 for each case, and stubs that print
    `finish-small-ok`'s `stdout.txt` with status 0 but write the pictures with one fault each,
    **When** a committed test calls `finish` with each, **Then** each of these answers
    `engine_wrote_nothing`, with `S/pics/M42/finishes/1` empty and `S/pics/failed/M42` holding that
    call's `finish.ssf`, `finish.out` and `finish.exit`: no `picture.jpg`; a `picture.jpg` of the
    good bytes less their last 100 (it does not end with `FF D9`); an `area.jpg` of the bytes `FF
    D8`, 100 zero bytes and `FF D9` (it does not decode); a `picture.jpg` of 368 × 239; and a
    `small.jpg` of 368 × 238; while a `small.jpg` of 368 × 239 answers `Ok`.
11. **Given** a scratch folder set up as in US8-S4 for each case, with
    `S/pics/failed/M42/finish.out` holding the text `old`, and three stubs: one as in US8-S4 that
    also writes 10 bytes to `stack.fits` in the work folder, a link to the stack; one that prints
    the capture `refused-command`'s `stdout.txt` with status 1; and one that prints
    `needs-newer`'s with status 1, **When** a committed test calls `finish` with each, and with a
    `FinishAsk` whose `stack` names no file, **Then** the first answers `engine_wrote_nothing` and
    the stack file then holds those 10 bytes; the second answers `engine_failed` with `step` `pm`
    and the detail [`Error in line 12 ('pm'): invalid input image.`], and
    `S/pics/failed/M42/finish.out` holds that capture's text in place of `old`; the third answers
    `engine_series` with `step` `requires`; the missing stack answers `engine_missing` with no
    step and no detail, and `S/pics/failed/M42/finish.out` still holds `old`; and in each case
    `S/pics/M42/finishes/1` is empty.
12. **Given** a stub that writes its process id and then sleeps 200 s; the test stack at
    `S/stack.fits` (384 × 256, `NSUBS` 24), the empty folder `S/pics/M42/finishes/1` and a
    `FinishAsk` of that stack, 384 × 256, that folder and the ask area x 8, y 8, 368 × 240, no
    `cut`, fall-off `bowl` and no tone pick; and a `Siril::new` of the stub `with_limits` of 2 s and
    2 s, a hundred times shorter, **When** a committed test calls its `check` with
    `S/pics/work-<p>-check` and then its `finish`, **Then** both answer `timed_out`;
    `S/pics/failed/check/finish.exit` and `S/pics/failed/M42/finish.exit` each hold exactly `timed
    out` and a line feed; `S/pics/M42/finishes/1` is empty; and neither `S/pics/work-<p>-check` nor
    `S/pics/M42/work-<p>-1` exists.

---

### User Story 9 - A picture has its records and its one line (Priority: P1)

As the observer, I want every picture and every finish to keep plain records, and one line of
text that says what the picture is made of, so I can see later how a picture was made and make
it again; and I want an accepted finish copied beside its records and into the delivery folder I
name, each file under another name first, so a folder that syncs never takes half a picture.

**Why this priority**: every verb writes or reads these records, and the line is what the
observer reads first; US10 writes them and delivers through this story's `accept`, and US11,
US12 and US15 read them through this story's readers.

**Independent Test**: `crates/finished-picture/tests/picture/record.rs` (the records, the line
and the delivery), filled by this story, under `cargo nextest run` (`--test picture record::`).

**Acceptance Scenarios**:

1. **Given** the Unix times 1,768,528,800, 1,768,528,800.9, 0, 951,868,799, 4,107,542,400 and
   1,798,761,599, **When** a committed test calls `record::utc` on each, **Then** it answers
   exactly `2026-01-16T02:00:00Z` for the first two (a part of a second is dropped),
   `1970-01-01T00:00:00Z`, `2000-02-29T23:59:59Z`, `2100-03-01T00:00:00Z` and
   `2026-12-31T23:59:59Z`, each the text Python's `datetime` gives for that whole second in UTC.
2. **Given** a `Saved` written out in the test (file
   `/data/runs/2026-01-16T02-00-00Z-M42/stack.fits`, bytes 1,183,680, size 384 × 256, `nsubs`
   201) whose `StackRecord` has target `M42`, started at T, ended at T + 1,060, taken 206,
   stacked 201, `exposure_s` 1005.0, `sub_exposure_ms` 5000.0, dropped `off_field` 3 and `soft`
   2, and one placed sub, **When** a committed test calls `record::source` with
   `SourceKind::Run` and `Some("2026-01-16T02-00-00Z-M42")`, with `SourceKind::Stack` and `None`,
   and with `SourceKind::File` and `None`, and parses each serialised, **Then** the first equals
   exactly `{"kind": "run", "run": "2026-01-16T02-00-00Z-M42", "file":
   "/data/runs/2026-01-16T02-00-00Z-M42/stack.fits", "bytes": 1183680, "target": "M42", "taken":
   206, "stacked": 201, "exposure_s": 1005.0, "sub_exposure_ms": 5000.0, "dropped":
   {"off_field": 3, "soft": 2}}`; the second equals it with `"kind": "stack"` and `"run":
   null`; the third equals `{"kind": "file", "run": null, "file": (the same text), "bytes":
   1183680, "target": null, "taken": null, "stacked": null, "exposure_s": null,
   "sub_exposure_ms": null, "dropped": {}}`, and so does `SourceKind::File` given the same
   `Saved` with `record` none.
3. **Given** the first source of US9-S2, a `Measured` with area x 296, y 248, 4,368 × 2,896 and
   `area_share` 0.78, and the `EngineId` `{"name": "siril", "version": "1.4.5", "path":
   "/usr/local/bin/siril-wrapper"}`, **When** a committed test calls
   `record::new_picture("2026-01-16T02-00-00Z-M42", T, &engine, "r1", source, measured,
   Some("/data/deliver"))` and parses the record serialised, **Then** it equals exactly the
   object with `format` `finished-picture/1`, `program` the text `finished-picture ` followed by
   `env!("CARGO_PKG_VERSION")` as the test is built (`finished-picture 0.1.0` at 0a57d1cd), `id`
   `2026-01-16T02-00-00Z-M42`, `made_at` 1768528800.0, `made_utc` `2026-01-16T02:00:00Z`,
   `deliver_dir` `/data/deliver`, that `engine`, `recipe` `r1`, that `source`, `measured`
   `{"area": {"x": 296, "y": 248, "width": 4368, "height": 2896}, "area_share": 0.78}`,
   `finishes` `[]`, `failed_calls` 0, `accepted` null, `state` `not_accepted`, `line` the empty
   text, `warnings` `[]` and `calibration` `not recorded`; and `record::PICTURE_FORMAT`,
   `record::RECIPE_FORMAT` and `record::CHECKS_FORMAT` are `finished-picture/1`,
   `finished-picture-recipe/1` and `finished-picture-checks/1`.
4. **Given** a scratch folder PIC and three picture records made as in US9-S3 from US9-S2's
   three sources, with ids `a`, `b` and `c`, each then given one `FinishEntry` (n 1, `made_at` T,
   `made_utc` `2026-01-16T02:00:00Z`, by `Rule`, note empty, `passed` true, `failed` empty,
   warnings `cores clipped`), `accepted` 1, state `Accepted`, warnings `cores clipped` and line
   `x`,
   **When** a committed test writes each with `record::write_picture(&record::picture_dir(PIC,
   id), &r)` and reads it back with `record::read_picture`, then writes over `a` the same record
   with by `Pick`, state `NotAccepted` and `accepted` none and reads it back, **Then**
   `record::picture_dir(PIC, "a")` is `PIC/a` and `record::finish_dir` of `PIC/a` and 3 is
   `PIC/a/finishes/3`; every read answers `Ok(Some(r))` with `r` equal to the record last
   written there; each of `PIC/a`, `PIC/b` and `PIC/c` holds exactly one file, `picture.json`;
   parsed, the three files hold `source.kind` `run`, `stack` and `file`; and `a`'s file at the
   end holds `"by": "pick"` in its one finish, `"state": "not_accepted"` and `"accepted": null`.
5. **Given** a folder P holding a `picture.json` written by `record::write_picture` from US9-S3's
   record, and an empty folder named `picture.json.part` beside it, every file under P hashed
   with `support::hash_tree`, **When** a committed test calls `record::write_picture` on P with
   that record's line changed to `changed`, **Then** it answers an `Err`, and the hashes of every
   file under P are equal before and after, so the `picture.json` already there is unchanged.
6. **Given** a scratch folder with no folder `none` in it, an empty folder `empty`, a folder
   `cut` whose `picture.json` holds the text `{"format": "finished-picture/1"` (cut short), and a
   folder `list` whose `checks.json` holds `[]`, **When** a committed test calls
   `record::read_picture` on `none`, `empty` and `cut`, `record::read_recipe` and
   `record::read_checks` on `empty`, and `record::read_checks` on `list`, **Then** `none` and
   `empty` answer `Ok(None)`, `cut` answers an `Err`, and each of the other three reads answers
   an `Err`.
7. **Given** a `RecipeRecord` R: n 2, `made_at` T + 60, `made_utc` `2026-01-16T02:01:00Z`; asked
   the area (8, 8, 368, 240), `cut` (168, 112, 192, 128), `fall_off` `None`, strength 400, sky
   10 and colour 25 hundredths; printed version `1.4.5`, `normalised` true, two figures (`sky`:
   mean 1716.7, median 1716.9, min 0.0, max 1750.2, MAD 10.0; `covered`: 65535.0 four times, MAD
   none); measures with `fall_off_depth` none; engine `siril` `1.4.5`; recipe `r1`; by `Pick`;
   note `less colour`; and a `Checked` with one verdict, **When** a committed test calls
   `record::write_finish` into a folder that does not exist yet, parses its `recipe.json` and
   calls `record::read_recipe`, **Then** the folder holds exactly `recipe.json` and
   `checks.json`; the parsed file holds `format` `finished-picture-recipe/1`, `n` 2, `by`
   `pick`, `asked` equal to `{"area": {"x": 8, "y": 8, "width": 368, "height": 240}, "cut":
   {"x": 168, "y": 112, "width": 192, "height": 128}, "fall_off": "none", "tone": {"strength":
   400, "sky_hundredths": 10, "colour_hundredths": 25}}`, `null` for the second figure's `mad`
   and `null` for `measures.fall_off_depth`; and `read_recipe` answers R exactly.
8. **Given** the `RecipeRecord` R of US9-S7 and a `Checked` with `passed` false and seven
   verdicts in this order: `covered` hard, ok, value and limit none; `black` hard, failed, 0.031
   against 0.02, words `too much of the picture is black`; `zero_colour` hard, ok, 0.0063
   against 0.03; `zero_colour_jpeg` hard, ok, 0.0 against 0.03; `colour_lost` warning, ok, 0.0063
   against 0.01; `little_sky` warning, failed, 0.3 against 0.5, words `little sky: the object
   may fill the field`; `cores_clipped` warning, failed, 0.000122 against 0.00005, words `cores
   clipped` (the words empty where ok), **When** a committed test calls `record::write_finish`,
   parses `checks.json` and calls `record::read_checks`, **Then** the parsed file equals exactly
   `{"format": "finished-picture-checks/1", "passed": false, "checks": [...]}` with one object
   for each verdict, in that order, each holding `check`, `kind` (`hard` or `warning`), `ok`,
   `value`, `limit` (`null` where none) and `words`, and `"share": "of the measured area"` on
   exactly the objects of `covered`, `zero_colour`, `colour_lost`, `little_sky` and
   `cores_clipped`; and `read_checks` answers that `Checked` exactly.
9. **Given** three picture records: B with id `2026-01-16T02-00-00Z-M42`, engine `siril` `1.4.5`,
   source kind `run`, target `M42`, taken 206, stacked 201, `exposure_s` 1005.0, `sub_exposure_ms`
   5000.0, `area_share` 0.78, warnings `cores clipped`, `accepted` 1 and state `Accepted`; the same
   id with the engine `{"name": "simulated", "version": "1", "path": ""}`, taken and stacked 24,
   `exposure_s` 120.0, `area_share` 88,320 ÷ 98,304, no warning, `accepted` 1 and state `Accepted`;
   and id `try-1` with engine `siril` `1.4.5`, source kind `file` (target, counts and times null),
   warnings `coverage unknown`, `accepted` 1 and state `Accepted`, **When** a committed test calls
   `record::line` on each, **Then** it answers exactly `M42 · console stack · 201 of 206 subs of 5 s
   · 16 min 45 s · 78 % of the field · cores clipped · Siril 1.4.5 · finish 1`, then `simulated
   engine · M42 · console stack · 24 of 24 subs of 5 s · 2 min · 90 % of the field · finish 1`, then
   `try-1 · stack file · coverage unknown · Siril 1.4.5 · finish 1`, each piece joined to the next
   by a space, a middle dot (U+00B7) and a space.
10. **Given** the record B of US9-S9, whose line L is `M42 · console stack · 201 of 206 subs of
    5 s · 16 min 45 s · 78 % of the field · cores clipped · Siril 1.4.5 · finish 1`,
    **When** a committed test changes one field of B at a time and calls `record::line`,
    **Then** each answer is exactly L with one piece replaced: `sub_exposure_ms` 500.0, 1250.0
    and 60000.0 give `of 0.5 s`, `of 1.25 s` and `of 60 s` for `of 5 s`; `exposure_s` 3900.0,
    3600.0, 3661.4, 44.6 and 0.0 give `1 h 5 min`, `1 h`, `1 h 1 min 1 s`, `45 s` and `0 s` for
    `16 min 45 s`; `area_share` 0.125 and 0.0625 give `13 % of the field` and `6 % of the field`
    for `78 % of the field`.
11. **Given** the record B and its line L of US9-S10, **When** a committed test changes one field
    of B at a time and calls `record::line`, **Then** it answers exactly: with target null and id
    `2026-01-16T02-00-00Z`, L with `M42` replaced by `2026-01-16T02-00-00Z`; with source kind
    `stack`, L; with warnings `corner 27 under` then `little sky: the object may fill the
    field`, L with `cores clipped` replaced by `corner 27 under · little sky: the object may
    fill the field`; with no warning, L less ` · cores clipped`; with `accepted` 3, L with
    `finish 3` for `finish 1`; with `accepted` none and state `NotAccepted`, L followed by
    ` · not accepted`; with the engine's version `1.4.6`, L with `Siril 1.4.6` for `Siril 1.4.5`.
12. **Given** a scratch pictures folder PIC, a scratch delivery folder D and the picture folder P
    `PIC/2026-01-16T02-00-00Z-M42` holding `finishes/1/small.jpg` with the text `s1`,
    `finishes/2/picture.jpg` with the text `p2` and `finishes/2/small.jpg` with the text `s2`; a
    record R from `record::new_picture` with the id `2026-01-16T02-00-00Z-M42`, `now_s` T, the
    engine `{"name": "simulated", "version": "1", "path": ""}`, recipe `r1`, a source of kind `run`
    with the target `M42`, taken and stacked 24, `exposure_s` 120.0 and `sub_exposure_ms` 5000.0,
    `measured` with the area x 8, y 8, 368 × 240 and `area_share` 88,320 ÷ 98,304, and the delivery
    folder D, with two entries pushed onto its `finishes`: n 1 with `passed` false and `failed`
    `["black"]`, and n 2 with `passed` true and no warning; the file
    `D/2026-01-16T02-00-00Z-M42-not-accepted.jpg` written by
    `finished_picture::deliver::deliver_not_accepted(D, "2026-01-16T02-00-00Z-M42",
    P/finishes/1/small.jpg)`; and an empty folder `D/2026-01-16T02-00-00Z-M42.jpg.part`, **When** a
    committed test calls `finished_picture::deliver::accept(P, &mut R, 2)`, removes that folder and
    calls it again, **Then** `deliver_not_accepted` answered
    `D/2026-01-16T02-00-00Z-M42-not-accepted.jpg`; the first `accept` answers an `Err`, and D then
    holds `2026-01-16T02-00-00Z-M42-not-accepted.jpg` with the text `s1` and no
    `2026-01-16T02-00-00Z-M42.jpg`; the second answers exactly `[D/2026-01-16T02-00-00Z-M42.jpg,
    D/2026-01-16T02-00-00Z-M42-2000.jpg]`, and D then holds exactly those two files, with the texts
    `p2` and `s2`, so no name ending in `.part` is left there; `P/2026-01-16T02-00-00Z-M42.jpg`
    holds the text `p2`; P holds no `picture.json`; and R holds `accepted` 2, state `Accepted`, no
    warning and the line `simulated engine · M42 · console stack · 24 of 24 subs of 5 s · 2 min · 90
    % of the field · finish 2`.

---

### User Story 10 - A run's saved stack becomes a finished picture (Priority: P1)

As the observer, I want one command to make a checked, recorded picture from a run's saved stack
with nobody asked, and to copy it into a folder I name (through US9's `accept`), so I get a
picture I can show after a night.

**Why this priority**: it is the first story that makes a picture; `make --new` (US11) and the
verbs that try another finish (US12) are built on its two functions.

**Independent Test**: `crates/finished-picture/tests/picture/make.rs`, filled by this story,
under `cargo nextest run` (`--test picture make::`).

**Acceptance Scenarios**:

1. **Given** the small run of 24 subs under a scratch imaging folder IMG (every file under IMG
   hashed with `support::hash_tree`), a scratch pictures folder PIC and a delivery folder D that do
   not exist yet, and an empty scratch config folder, **When** a committed test runs the built
   program with `make --run 2026-01-16T02-00-00Z-M42 --imaging-dir IMG --pictures-dir PIC --deliver
   D --simulate`, **Then** it exits 0 and prints exactly `{"pictures": [{"id":
   "2026-01-16T02-00-00Z-M42", "word": "made", "line": "simulated engine · M42 · console stack · 24
   of 24 subs of 5 s · 2 min · 90 % of the field · finish 1", "state": "accepted", "finish": 1,
   "delivered": ["D/2026-01-16T02-00-00Z-M42.jpg", "D/2026-01-16T02-00-00Z-M42-2000.jpg"]}]}` with D
   written out whole; the files under `PIC/2026-01-16T02-00-00Z-M42` are exactly `picture.json`,
   `2026-01-16T02-00-00Z-M42.jpg` and, under `finishes/1/`, `picture.jpg`, `small.jpg`, `area.jpg`,
   `recipe.json`, `checks.json`, `finish.ssf`, `finish.out` and `finish.exit`, the `.jpg` beside
   `picture.json` having the bytes of `finishes/1/picture.jpg`; D holds exactly its two files, so no
   name ending in `.part` is left there, with the bytes of `finishes/1/picture.jpg` and
   `finishes/1/small.jpg`; parsed, `picture.json` holds `format` `finished-picture/1`, `id`
   `2026-01-16T02-00-00Z-M42`, `deliver_dir` D written out whole, `engine` `{"name": "simulated",
   "version": "1", "path": ""}`, `recipe` `r1`, `source` `{"kind": "run", "run":
   "2026-01-16T02-00-00Z-M42", "file": "IMG/runs/2026-01-16T02-00-00Z-M42/stack.fits", "bytes":
   1183680, "target": "M42", "taken": 24, "stacked": 24, "exposure_s": 120.0, "sub_exposure_ms":
   5000.0, "dropped": {}}` (IMG written out whole; 1,183,680 is the length of that file as the test
   reads it), `measured` `{"area": {"x": 8, "y": 8, "width": 368, "height": 240}, "area_share":
   0.8984375}`, one finish with `n` 1, `by` `rule`, `note` `""`, `passed` true, `failed` `[]` and
   `warnings` `[]`, `failed_calls` 0, `accepted` 1, `state` `accepted`, the same `line`, `warnings`
   `[]` and `calibration` `not recorded`; and the hashes of every file under IMG are equal before
   and after.
2. **Given** the small run of 24 subs under IMG, PIC, a delivery folder D and a second scratch
   pictures folder Q, **When** a committed test runs `make --run 2026-01-16T02-00-00Z-M42
   --imaging-dir IMG --pictures-dir PIC --deliver D --simulate=black` (the simulated engine
   painting a black block a tenth of the picture), and then `make --run 2026-01-16T02-00-00Z-M42
   --imaging-dir IMG --pictures-dir Q --simulate=black` with no delivery folder, **Then** the first
   exits 1 and prints exactly `{"pictures": [{"id": "2026-01-16T02-00-00Z-M42", "word": "not
   accepted", "reason": "too much of the picture is black", "line": "simulated engine · M42 ·
   console stack · 24 of 24 subs of 5 s · 2 min · 90 % of the field · finish 1 · not accepted",
   "state": "not_accepted", "finish": 1, "delivered":
   ["D/2026-01-16T02-00-00Z-M42-not-accepted.jpg"]}]}` with D written out whole; D holds exactly
   that one file, with the bytes of `PIC/2026-01-16T02-00-00Z-M42/finishes/1/small.jpg`; no file
   `PIC/2026-01-16T02-00-00Z-M42/2026-01-16T02-00-00Z-M42.jpg` exists; and `picture.json` holds
   `"accepted": null`, `"state": "not_accepted"` and `"passed": false` in its one finish; and the
   second exits 1 and prints exactly `{"pictures": [{"id": "2026-01-16T02-00-00Z-M42", "word": "not
   accepted", "reason": "too much of the picture is black", "line": "simulated engine · M42 ·
   console stack · 24 of 24 subs of 5 s · 2 min · 90 % of the field · finish 1 · not accepted",
   "state": "not_accepted", "finish": 1, "delivered": []}]}`.
3. **Given** the small run of 24 subs under IMG and PIC, **When** a committed test runs `make --run
   2026-01-16T02-00-00Z-M42 --imaging-dir IMG --pictures-dir PIC` with `--simulate=engine_failed`,
   then with `--simulate=not_normalised`, then writes the 3-byte file
   `PIC/2026-01-16T02-00-00Z-M42/finishes/1/picture.jpg` (what a killed verb can leave) and runs it
   with `--simulate`, **Then** the first exits 1 and prints exactly `{"pictures": [{"id":
   "2026-01-16T02-00-00Z-M42", "word": "engine failed", "error": "engine_failed", "message": "the
   picture engine stopped with an error", "failed": "PIC/failed/2026-01-16T02-00-00Z-M42"}]}` with
   PIC written out whole, that folder holds exactly `finish.ssf`, `finish.out` and `finish.exit`,
   the last one's text being `1` less its line feed, and no folder `PIC/2026-01-16T02-00-00Z-M42`
   exists; the second exits 1 with the same object but `"error": "engine_unreadable"` and
   `"message": "the picture engine said it finished but did not print what was expected"`, and the
   failed folder's `finish.exit` now reads `0`; the third exits 0 with the word `made` and
   `"delivered": []`, `PIC/2026-01-16T02-00-00Z-M42/finishes/1/picture.jpg` decodes
   (`finished_picture::checks::decode`) to 368 × 240, `picture.json` beside `finishes` holds
   `"failed_calls": 0`, and the failed folder still holds its three files.
4. **Given** the small run of 24 subs under IMG and a scratch pictures folder PIC that does not
   exist, **When** a committed test runs `make` with `--simulate` and: `--run
   2026-01-16T02-00-00Z-M42 --imaging-dir IMG` and no `--pictures-dir`; `--imaging-dir IMG
   --pictures-dir PIC` and no `--run`, `--new` or `--stack`; `--run 2026-01-16T02-00-00Z-M42 --new
   --imaging-dir IMG --pictures-dir PIC`; `--run 2026-01-16T02-00-00Z-M42 --pictures-dir PIC` and no
   `--imaging-dir`; `--run "M42 tonight"`, then `--run ../M42`, then `--run work-1`, then `--run
   failed`, each with `--imaging-dir IMG --pictures-dir PIC`, **Then** each exits 2 and prints
   exactly `{"error": "--pictures-dir is required"}`, `{"error": "make takes one of --run, --new or
   --stack"}` twice, `{"error": "--imaging-dir is required"}`, `{"error": "a picture id holds ASCII
   letters, digits and - only"}` twice and `{"error": "a picture id may not be failed or writing or
   start with work-"}` twice, in that order; and PIC still does not exist.
5. **Given** a scratch folder S holding the small run of 24 subs under `S/img` (every file under it
   hashed), **When** a committed test runs `make --run 2026-01-16T02-00-00Z-M42 --simulate` with
   `--imaging-dir S/none --pictures-dir S/pics`; with `--imaging-dir S/img` and each of
   `--pictures-dir S/img/pictures`, `--pictures-dir S/img`, `--pictures-dir S/pics/../img/pictures`
   (inside `S/img` once its `..` is taken off), `--pictures-dir S/pics --deliver S/pics/out` and
   `--pictures-dir S/pics --deliver S/img/out`, **Then** the first exits 2 with exactly `{"error":
   "no such imaging folder"}` and each of the other five exits 2 with exactly
   `{"error": "the pictures folder, the imaging folder and the delivery folder must lie apart"}`;
   the hashes of every file under `S/img` are equal before and after; and none of `S/pics`,
   `S/img/pictures`, `S/pics/out` and `S/img/out` exists.
6. **Given** the small run of 24 subs under IMG, PIC, and a scratch config folder holding no
   `finished-picture/engine.json`, **When** a committed test runs `make --run
   2026-01-16T02-00-00Z-M42 --imaging-dir IMG --pictures-dir PIC` with `--simulate=sparkle`; then
   with no `--simulate`; then, after writing into the config folder `finished-picture/engine.json`
   holding `{"format": "finished-picture-engine/1", "path": STUB, "name": "siril", "version":
   "1.4.5", "checked_utc": "2026-01-16T02:00:00Z"}`, where STUB is a stub program
   (`crate::engine_call::stub_engine`) that prints the capture `needs-newer`'s `stdout.txt` and ends
   with status 1, with no `--simulate`, **Then** each exits 2 and prints exactly `{"error": "no such
   simulated look"}`, then `{"error": "this program has no picture engine: run check --engine
   PATH"}`, then `{"error": "engine_series", "message": "the picture engine is not in the series
   this program was made for"}`; and no folder `PIC/2026-01-16T02-00-00Z-M42` exists after any of
   them.
7. **Given** the small run of 24 subs under IMG, a pictures folder PIC in which a first `make --run
   2026-01-16T02-00-00Z-M42 --imaging-dir IMG --pictures-dir PIC --simulate` has exited 0, and a
   second pictures folder Q whose folder `2026-01-16T02-00-00Z-M42` holds only a `picture.json`
   written by `record::write_picture` from a record of `record::new_picture` whose source kind is
   `file`, and a third pictures folder R whose folder `2026-01-16T02-00-00Z-M42` holds only a
   `picture.json` that holds `{`, every file under `PIC/2026-01-16T02-00-00Z-M42`,
   `Q/2026-01-16T02-00-00Z-M42` and `R/2026-01-16T02-00-00Z-M42` hashed, **When** a committed test
   runs `make --imaging-dir IMG --simulate` with `--run 2026-01-16T03-00-00Z-M42 --pictures-dir
   PIC`, with `--run 2026-01-16T02-00-00Z-M42 --pictures-dir PIC`, with `--run
   2026-01-16T02-00-00Z-M42 --pictures-dir Q`, and with `--run 2026-01-16T02-00-00Z-M42
   --pictures-dir R`, **Then** the first exits 2 with exactly `{"error": "no such run"}`; the second
   exits 2 with exactly `{"error": "already made: use finish, or remove its folder"}`; the third and
   the fourth each exit 1 with exactly `{"pictures": [{"id": "2026-01-16T02-00-00Z-M42", "word":
   "refused", "reason": "another picture has this id"}]}`; and the hashes under the three picture
   folders are equal before and after.
8. **Given** a scratch imaging folder IMG (every file under it hashed) holding seven run folders
   under `runs/`, each a small run of 24 subs but for one change: `2026-01-16T03-00-00Z-M42` holds
   only its `stack.json`; `2026-01-16T04-00-00Z-M42` only its `stack.fits`;
   `2026-01-16T05-00-00Z-M42` a stack record with no `ended_at`; `2026-01-16T06-00-00Z-M42` a stack
   and stack record of 300 × 200 pixels; `2026-01-16T07-00-00Z-M42` 12 subs at shift (0, 0) and 12
   at shift (200, 0), all at rotation 0°; `2026-01-16T08-00-00Z-M42` a stack record holding the text
   `not json`; `2026-01-16T09-00-00Z-M42` its stack cut to its first 2,880 bytes, **When** a
   committed test runs `make --run ID --imaging-dir IMG --pictures-dir PIC --simulate` for each,
   **Then** each exits 1 and prints exactly `{"pictures": [{"id": ID, "word": "refused", "reason":
   R}]}` with R, in that order, `no stack`, `no stack record`, `not ended`, `the stack is too small
   to measure` (its shorter side 200 is under 208), `too little of the field is covered` (only 184
   of its 384 columns lie under all 24 subs, and a box of the stack's 3 : 2 shape that narrow is
   under 192 px high), `the stack record cannot be read` and `the stack file is not the size its
   header promises` (2,880 bytes against the 1,183,680 its header promises); no folder `PIC/ID`
   exists for any; and the hashes of every file under IMG are equal before and after.
9. **Given** the small run of 24 subs read by `finished_picture::saved::read_run`, a picture folder
   P that does not exist yet, and `Simulated::new("")`, **When** a committed test calls
   `finished_picture::verbs::make::finish_once` with n 1, asked the area x 8, y 8, 368 × 240 with no
   cut, fall-off `Bowl` and no tone pick, by `Rule`, note `""`, `now_s` T, `coverage_known` true,
   `must_normalise` true and `engine_path` `/opt/engine` (a path the order only records), **Then**
   it answers `Ok` with the entry n 1, `made_at` 1768528800.0, `made_utc` `2026-01-16T02:00:00Z`, by
   `Rule`, note `""`, `passed` true, and `failed` and `warnings` empty; `P/finishes/1` holds exactly
   `picture.jpg`, `small.jpg`, `area.jpg`, `recipe.json`, `checks.json`, `finish.ssf`, `finish.out`
   and `finish.exit`, and P holds no `picture.json`; `record::read_recipe` answers `n` 1, `made_at`
   1768528800.0, the ask as given, printed `{"engine_version": "1", "normalised": true, "figures":
   []}`, measures `covered` true, `clipped` 0.0, `zero_colour` 0.005, `sky_share` 0.8,
   `fall_off_depth` 0.25, `sky_near_zero` false, `strength` 500.0, `midtone` 0.5, `black` 100.0 and
   `sky_height` 131.0, engine `{"name": "simulated", "version": "1", "path": "/opt/engine"}`, recipe
   `r1`, by `Rule`, note `""`; and `record::read_checks` answers `passed` true and seventeen
   verdicts, the first named `size` and the last `strength_at_cap`.
10. **Given** the small run of 24 subs read by `read_run`, a pictures folder PIC and the picture
    folder P `PIC/2026-01-16T02-00-00Z-M42`, **When** a committed test calls `finish_once` on P with
    n 2, asked the area x 8, y 8, 368 × 240 with no cut, fall-off `Bowl` and no tone pick, by
    `Rule`, note `""`, `now_s` T, `coverage_known` true and `engine_path` `/opt/engine`, three
    times: with `Simulated::new("engine_failed")` and `must_normalise` true, with
    `Simulated::new("not_normalised")` and `must_normalise` true, and with
    `Simulated::new("not_normalised")` and `must_normalise` false; and then a fourth time as the
    third, **Then** the first answers an `Err` whose `word` is `ErrorWord::EngineFailed` and the
    second one whose `word` is `ErrorWord::EngineUnreadable`; after each of those two no folder
    `P/finishes/2` exists and `PIC/failed/2026-01-16T02-00-00Z-M42` holds exactly `finish.ssf`,
    `finish.out` and `finish.exit`, the last reading `1` after the first call and `0` after the
    second, and after the second the first line of `finish.ssf` is `# simulated engine`; and the
    third answers `Ok` with n 2 and `passed` true, and `record::read_recipe` of `P/finishes/2` holds
    `normalised` false; and the fourth, with `P/finishes/2` there, answers an `Err` whose `word` is
    `ErrorWord::EngineMissing`, and every file under `P/finishes/2` keeps the bytes it had before.
11. **Given** the small run of 24 subs under IMG and a scratch pictures folder PIC holding
    `work-1-check/finish.out` and a folder `A` with `finishes/1/picture.jpg` and no `picture.json`
    (what a killed verb leaves), while the test holds `finished_picture::hold::take(PIC)`, which
    keeps an exclusive `File::try_lock` on `PIC/writing`, and every file under PIC is hashed,
    **When** a committed test runs `make --run 2026-01-16T02-00-00Z-M42 --imaging-dir IMG
    --pictures-dir PIC --simulate`, **Then** it exits 2 and prints exactly `{"error": "another
    finished-picture is writing in this pictures folder"}`; every file under PIC, `writing`,
    `work-1-check/finish.out` and `A/finishes/1/picture.jpg` among them, has the path, length and
    hash it had before; and neither `PIC/2026-01-16T02-00-00Z-M42` nor `PIC/failed` exists.

---

### User Story 11 - One command makes the newest night's pictures (Priority: P2)

As the observer, I want one command to make a finished picture for every run of last night, and
another to make one from any stack file I name, so that after copying the stacks one line leaves
the night's pictures made, checked and delivered.

**Why this priority**: `make --run` (US10) already makes one run's picture; this one names no
run, knows which runs to leave alone, and takes a stack that the console did not write.

**Independent Test**: `crates/finished-picture/tests/picture/new.rs`, filled by this story, under
`cargo nextest run` (`--test picture new::`).

**Acceptance Scenarios**:

1. **Given** a scratch imaging folder `I` holding the small run with 24 subs (the folder
   `runs/2026-01-16T02-00-00Z-M42`, started at T, ended at T + 180) and a second run folder
   `runs/2026-01-16T03-00-00Z-M45` written the same way but with the target `M45`, 30 subs, started
   at T + 3,600 and ended at T + 3,810, an empty scratch pictures folder `P` and an empty scratch
   delivery folder `D` (both whole paths), **When** a committed test runs the built program with
   `make --imaging-dir I --pictures-dir P --new --deliver D --simulate`, **Then** it exits 0 and
   prints `{"pictures": [...]}` with exactly two entries in this order: the first with `id`
   `2026-01-16T02-00-00Z-M42`, `word` `made`, `state` `accepted`, `finish` 1, `line` `simulated
   engine · M42 · console stack · 24 of 24 subs of 5 s · 2 min · 90 % of the field · finish 1` (one
   line of text) and `delivered` exactly `["<D>/2026-01-16T02-00-00Z-M42.jpg",
   "<D>/2026-01-16T02-00-00Z-M42-2000.jpg"]` with `<D>` the whole path of `D`; the second with `id`
   `2026-01-16T03-00-00Z-M45`, `word` `made` and `line` `simulated engine · M45 · console stack · 30
   of 30 subs of 5 s · 2 min 30 s · 90 % of the field · finish 1`; and each run's
   `P/<id>/picture.json` holds `source.kind` `run` and `source.run` equal to that id.
2. **Given** the folders of US11-S1 after its `make`, **When** a committed test hashes every file
   under `P` and under `D` and runs `make --imaging-dir I --pictures-dir P --new --deliver D
   --simulate` once more, **Then** it exits 0 and prints exactly `{"pictures": [{"id":
   "2026-01-16T02-00-00Z-M42", "word": "already made"}, {"id": "2026-01-16T03-00-00Z-M45", "word":
   "already made"}]}`, and every file under `D`, and every file under `P` but the file `P/writing`,
   has the same length and hash as before.
3. **Given** a scratch imaging folder `I` holding the small run with 24 subs, and a pictures folder
   `P` in which `make --pictures-dir P --stack <I>/runs/2026-01-16T02-00-00Z-M42/stack.fits --label
   2026-01-16T02-00-00Z-M42 --simulate` has made a picture from that stack file with no stack
   record, **When** a committed test hashes every file under `P` and runs `make --imaging-dir I
   --pictures-dir P --new --simulate`, **Then** it exits 1 and prints exactly `{"pictures": [{"id":
   "2026-01-16T02-00-00Z-M42", "word": "refused", "reason": "another picture has this id"}]}`,
   `P/2026-01-16T02-00-00Z-M42/picture.json` still holds `source.kind` `file`, and every file under
   `P` but `P/writing` has the same length and hash as before.
4. **Given** a scratch imaging folder `I` whose `runs` folder holds seven folders:
   `2026-01-16T02-00-00Z-M42` with only a stack record started at T that has no `ended_at` (what a
   power cut leaves: no `stack.fits`); `2026-01-16T02-10-00Z-M42` with only the stack record of a
   run of 24 subs that ended (no `stack.fits`); `2026-01-16T02-20-00Z-M42` with only a test stack
   with `NSUBS` 24 (no `stack.json`); `2026-01-16T02-30-00Z-M42` with a test stack with `NSUBS` 24
   and a `stack.json` holding the text `not json`; `2026-01-16T02-40-00Z-M42` with a test stack with
   `NSUBS` 24 and a stack record of 24 subs with no `ended_at`; and `odd name` (with a space) and
   `work-1`, each with the small run's stack and stack record, **When** a committed test runs `make
   --imaging-dir I --pictures-dir P --new --simulate`, **Then** it exits 1 and prints exactly
   `{"pictures": [{"id": "2026-01-16T02-00-00Z-M42", "word": "no stack"}, {"id":
   "2026-01-16T02-10-00Z-M42", "word": "no stack"}, {"id": "2026-01-16T02-20-00Z-M42", "word":
   "refused", "reason": "no stack record"}, {"id": "2026-01-16T02-30-00Z-M42", "word": "refused",
   "reason": "the stack record cannot be read"}, {"id": "2026-01-16T02-40-00Z-M42", "word": "not
   ended"}, {"id": "odd name", "word": "refused", "reason": "a picture id holds ASCII letters,
   digits and - only"}, {"id": "work-1", "word": "refused", "reason": "a picture id may not be
   failed or writing or start with work-"}]}`, and no folder directly under `P` is named after any
   of the seven.
5. **Given** two scratch imaging folders, each holding three runs written like the small run:
   `2026-01-16T02-00-00Z-M42` (24 subs, started at T, ended at T + 180),
   `2026-01-16T02-10-00Z-Venus` (target `Venus`, 19 subs, started at T + 600, ended at T + 755), and
   a last run with the target `M45` and 24 subs, which in the first folder is
   `2026-01-16T10-12-35Z-M45`, started at T + 29,555 (exactly 28,800 s after T + 755), and in the
   second is `2026-01-16T10-12-34Z-M45`, started at T + 29,554 (28,799 s after T + 755), each folder
   with its own scratch pictures folder, **When** a committed test runs `make --new --simulate` with
   each folder's `--imaging-dir` and `--pictures-dir`, and then `make --new --all --simulate` on the
   first folder, **Then** the first folder's `make --new` exits 0 with the words, in id order,
   `older night`, `older night`, `made`; its `make --new --all` exits 0 with `made`, `too few subs`,
   `already made`; and the second folder's `make --new` exits 0 with `made`, `too few subs`, `made`.
6. **Given** a scratch imaging folder holding the small run with 24 subs (started at T, ended at T +
   180), a folder `runs/2026-01-16T03-00-00Z-M45` holding only a stack record with the target `M45`,
   started at T + 3,600 and with no `ended_at` (no `stack.fits`), and a run
   `2026-01-16T10-46-40Z-M45` written like the small run with the target `M45` and 24 subs, started
   at T + 31,600, **When** a committed test runs `make --imaging-dir I --pictures-dir P --new
   --simulate`, **Then** it exits 0 with the words, in id order, `made`, `no stack`, `made` (the run
   that never ended counts as ended at its start, T + 3,600: 28,000 s before T + 31,600 and 3,420 s
   after T + 180; without it the first run would end 31,420 s, over 28,800 s, before the last one
   starts).
7. **Given** a scratch imaging folder holding five runs written like the small run, each ended at
   its start + 5 s × its subs + 60 s: `2026-01-16T02-00-00Z-M42` with 19 subs started at T;
   `2026-01-16T02-10-00Z-M42` with 20 subs started at T + 600; `2026-01-16T02-20-00Z-Jupiter` with
   the target `Jupiter` and 24 subs started at T + 1,200; `2026-01-16T02-30-00Z-saturn` with the
   target `saturn` and 24 subs started at T + 1,800; and `2026-01-16T02-40-00Z-Mars` with the target
   `Mars` and 19 subs started at T + 2,400, **When** a committed test runs `make --imaging-dir I
   --pictures-dir P --new --simulate`, **Then** it exits 0 with the words, in id order, `too few
   subs`, `made`, `planet`, `planet`, `too few subs`, and the only folder directly under `P` is
   `2026-01-16T02-10-00Z-M42`.
8. **Given** a scratch imaging folder holding the small run with 24 subs and a run
   `2026-01-16T03-00-00Z-M45` written the same way (target `M45`, 24 subs, started at T + 3,600)
   whose `stack.fits` the test then cuts to its first 2,880 bytes, **When** a committed test runs
   `make --imaging-dir I --pictures-dir P --new --simulate`, **Then** it exits 1 with exactly two
   entries: the first with `id` `2026-01-16T02-00-00Z-M42` and `word` `made`, the second exactly
   `{"id": "2026-01-16T03-00-00Z-M45", "word": "refused", "reason": "the stack file is not the size
   its header promises"}`; and `P` holds no folder `2026-01-16T03-00-00Z-M45`.
9. **Given** a scratch imaging folder holding the small run with 24 subs and an empty scratch
   pictures folder `P` (a whole path), **When** a committed test runs `make --imaging-dir I
   --pictures-dir P --new` three times, with `--simulate=engine_failed`, then with
   `--simulate=not_normalised`, then with `--simulate`, **Then** the first exits 1 and prints
   exactly `{"pictures": [{"id": "2026-01-16T02-00-00Z-M42", "word": "engine failed", "error":
   "engine_failed", "message": "the picture engine stopped with an error", "failed":
   "<P>/failed/2026-01-16T02-00-00Z-M42"}]}` with `<P>` the whole path of `P`, leaves no folder
   `P/2026-01-16T02-00-00Z-M42`, and leaves `P/failed/2026-01-16T02-00-00Z-M42/finish.exit` holding
   `1` once a line feed at its end is dropped; the second exits 1 with one entry whose `word` is
   `engine failed`, `error` `engine_unreadable` and `message` `the picture engine said it finished
   but did not print what was expected`; and the third exits 0 with one entry whose `word` is
   `made`.
10. **Given** a scratch imaging folder holding the small run with 24 subs and an empty scratch
    delivery folder `D` (a whole path), **When** a committed test runs `make --imaging-dir I
    --pictures-dir P --new --deliver D --simulate=black`, **Then** it exits 1 and prints exactly
    `{"pictures": [{"id": "2026-01-16T02-00-00Z-M42", "word": "not accepted", "reason": "too much of
    the picture is black", "line": "simulated engine · M42 · console stack · 24 of 24 subs of 5 s ·
    2 min · 90 % of the field · finish 1 · not accepted", "state": "not_accepted", "finish": 1,
    "delivered": ["<D>/2026-01-16T02-00-00Z-M42-not-accepted.jpg"]}]}` with `<D>` the whole path of
    `D`, and `D` holds that one file and nothing else.
11. **Given** a scratch folder `S` (a whole path) holding a test stack `S/stack-a.fits` with `NSUBS`
    24, which is 1,183,680 bytes long (one 2,880-byte header block, then 384 × 256 × 3 × 4 =
    1,179,648 bytes of samples padded to 1,180,800), and `S/stack-a.json`, the small run's stack
    record with 24 subs, and an empty scratch pictures folder `P`, **When** a committed test runs
    `make --pictures-dir P --stack <S>/stack-a.fits --stack-record <S>/stack-a.json --label try-1
    --simulate`, then `make --pictures-dir P --stack <S>/stack-a.fits --label try-2 --simulate`,
    then `make --pictures-dir P --stack <S>/stack-a.fits --label try-3 --simulate=not_normalised`,
    **Then** each exits 0 with one entry whose `word` is `made`; `try-1`'s `line` is `simulated
    engine · M42 · console stack · 24 of 24 subs of 5 s · 2 min · 90 % of the field · finish 1` and
    its `P/try-1/picture.json` `source` is `{"kind": "stack", "run": null, "file":
    "<S>/stack-a.fits", "bytes": 1183680, "target": "M42", "taken": 24, "stacked": 24, "exposure_s":
    120.0, "sub_exposure_ms": 5000.0, "dropped": {}}` (numbers compared as numbers); `try-2`'s
    `line` is `simulated engine · try-2 · stack file · coverage unknown · finish 1`, its `source`
    has `kind` `file`, `bytes` 1183680 and `run`, `target`, `taken`, `stacked`, `exposure_s` and
    `sub_exposure_ms` all null, and its `measured.area` is `{"x": 8, "y": 8, "width": 368, "height":
    240}`; and `P/try-3/finishes/1/recipe.json` holds `printed.normalised` false.
12. **Given** an empty scratch imaging folder `I` with no `runs` folder, a test stack `F` with
    `NSUBS` 24 in another scratch folder, a scratch config folder with no kept engine, and a
    pictures folder path `P` that does not exist yet, **When** a committed test runs `make` with
    each of these arguments in turn, **Then** each exits 2 and prints exactly `{"error": WORDS}`:
    `--pictures-dir P --new` gives `--imaging-dir is required`; `--pictures-dir P --new --stack F
    --label a` gives `make takes one of --run, --new or --stack`; `--pictures-dir P --imaging-dir I
    --run 2026-01-16T02-00-00Z-M42 --all` and `--pictures-dir P --stack F --label a --all` give
    `--all goes with --new`; `--pictures-dir P --imaging-dir I --new --label a` and `--pictures-dir
    P --imaging-dir I --new --stack-record F` give `--stack-record and --label go with --stack`;
    `--pictures-dir P --stack F` gives `--label is required`; `--pictures-dir P --stack F` with
    `--label "my picture"`, with `--label ""` and with `--label ../x` give `a picture id holds ASCII
    letters, digits and - only`; with `--label work-a`, with `--label failed` and with `--label
    writing` give `a picture id may not be failed or writing or start with work-`; `--pictures-dir P
    --imaging-dir <I>/none --new` gives `no such imaging folder`; `--pictures-dir <I>/pictures
    --imaging-dir I --new` gives `the pictures folder, the imaging folder and the delivery folder
    must lie apart`; `--pictures-dir P --imaging-dir I --new --simulate=nope` gives `no such
    simulated look`; and `--pictures-dir P --imaging-dir I --new` gives `this program has no picture
    engine: run check --engine PATH`; after all of them `P` and `<I>/pictures` do not exist; and
    then `--pictures-dir P --imaging-dir I --new --simulate` exits 1 and prints exactly
    `{"pictures": []}`.
13. **Given** the folder `S` and its two files of US11-S11, a stack record `S/thirty.json` of the
    small run with 30 subs (its `stacked` 30 against the stack's `NSUBS` 24), and a pictures folder
    `P` in which `make --pictures-dir P --stack <S>/stack-a.fits --stack-record <S>/stack-a.json
    --label try-1 --simulate` has made the picture `try-1`, **When** a committed test hashes every
    file under `P` and runs `make --pictures-dir P --stack <S>/stack-a.fits --label try-1
    --simulate`, then `make --pictures-dir P --stack <S>/stack-a.fits --stack-record <S>/thirty.json
    --label try-4 --simulate`, then `make --pictures-dir P --stack <S>/missing.fits --label try-5
    --simulate`, **Then** the first exits 2 and prints exactly `{"error": "already made: use finish,
    or remove its folder"}` and leaves every file under `P` but `P/writing` with the same length and
    hash as before; the second exits 1 and prints exactly `{"pictures": [{"id": "try-4", "word":
    "refused", "reason": "the stack record is of another stack"}]}`; the third exits 1 and prints
    exactly `{"pictures": [{"id": "try-5", "word": "refused", "reason": "the stack file cannot be
    read"}]}`; and `P` holds no folder `try-4` or `try-5`.
14. **Given** a scratch imaging folder `I` holding the small run with 24 subs and the folder
    `runs/2026-01-16T03-00-00Z-M45` of US11-S6 (a stack record with no `ended_at` and no
    `stack.fits`), **When** a committed test hashes every file under `I`, then runs `make
    --imaging-dir I --pictures-dir P --new --all --deliver D --simulate`, `make --imaging-dir I
    --pictures-dir P --new --simulate=black` and `make --pictures-dir P --stack
    <I>/runs/2026-01-16T02-00-00Z-M42/stack.fits --stack-record
    <I>/runs/2026-01-16T02-00-00Z-M42/stack.json --label copy-1 --simulate`, with `P` and `D`
    scratch folders outside `I`, and hashes every file under `I` again, **Then** the two hashes are
    equal: the same files, each with the same length and hash.

---

### User Story 12 - Another finish can be tried inside bounds, looked at closely, and one accepted (Priority: P2)

As the observer, or an assistant the observer runs, I want to try another finish of a picture
with a different box, fall-off or tone, cut parts of a finish to look at closely, and accept the
finish I like, so that a dull rule's finish can be bettered without a word of free text reaching
the picture engine.

**Why this priority**: the rule's finish always exists (US10); this is the better look, inside
bounds that code holds whatever the caller asks.

**Independent Test**: `crates/finished-picture/tests/picture/choose.rs`, filled by this story,
under `cargo nextest run` (`--test picture choose::`).

**Acceptance Scenarios**:

1. **Given** a scratch imaging folder `I` holding the small run with 24 subs, a scratch config
   folder with no kept engine, and a scratch pictures folder `P` (a whole path) in which `make
   --run 2026-01-16T02-00-00Z-M42 --imaging-dir I --pictures-dir P --simulate` has made the
   picture `2026-01-16T02-00-00Z-M42` from the 384 × 256 test stack (finish 1, accepted, with
   `measured.area` `{"x": 8, "y": 8, "width": 368, "height": 240}`), **When** a committed test
   reads its `picture.json` and runs `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P --box
   168,112,192,128 --fall-off none --strength 400 --sky 0.10 --colour 0.25 --note "a closer box"`,
   **Then** it exits 0 and prints exactly `{"id": "2026-01-16T02-00-00Z-M42", "finish": 2,
   "passed": true, "failed": [], "warnings": [], "pictures": {"picture": "<F>/picture.jpg",
   "small": "<F>/small.jpg", "area": "<F>/area.jpg"}}` with `<F>` the whole path of
   `P/2026-01-16T02-00-00Z-M42/finishes/2`; `<F>/recipe.json`'s `asked` equals, as parsed JSON,
   the `asked` the captures' index holds for the case `finish-small-picked` (`area` 8, 8, 368 ×
   240; `cut` 168, 112, 192 × 128; `fall_off` `none`; `strength` 400, `sky_hundredths` 10,
   `colour_hundredths` 25), with `by` `pick` and `note` `a closer box`;
   `finished_picture::siril::recipe::script` given that `asked` returns, byte for byte, the
   capture `finish-small-picked`'s `script.ssf`; `<F>/picture.jpg` decodes to 192 × 128 and
   `<F>/area.jpg` to 368 × 240; and `picture.json` lists two finishes, the second with `n` 2,
   `by` `pick` and `passed` true, while its `accepted` (1), `state` and `line` are as before.
2. **Given** the picture of US12-S1 after its finish 2, **When** a committed test runs `finish
   2026-01-16T02-00-00Z-M42 --pictures-dir P --from 2 --note again`, then the same with `--from 1`,
   then sets `engine.version` to `"0"` in finish 2's `recipe.json` and runs the first once more,
   **Then** the first exits 0 with `"finish": 3` and no key `engine_version_differs`, finish 3's
   `recipe.json` `asked` equals finish 2's as parsed JSON with `by` `pick`, and finish 3's
   `picture.jpg` has the same bytes as finish 2's; the second exits 0 with `"finish": 4`, and
   `finished_picture::siril::recipe::script` given finish 4's `asked` returns, byte for byte, the
   capture `finish-small-ok`'s `script.ssf` (the rule's script with `crop 8 8 368 240` and no
   `resample` line); and the third exits 0 with `"finish": 5` and `"engine_version_differs": true`.
3. **Given** a scratch imaging folder `I` holding a run written like the small run with 24 subs
   but with a 1,248 × 832 test stack and stack record (`RecordSpec::small(24)` with that `size`),
   and a scratch pictures folder `P` in which `make --run 2026-01-16T02-00-00Z-M42 --imaging-dir I
   --pictures-dir P --simulate` has made its picture, with `measured.area` `{"x": 8, "y": 8,
   "width": 1232, "height": 816}`,
   **When** a committed test runs `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P --note n` with,
   in turn, `--strength 50 --sky 0.04 --colour 0`; `--strength 3000 --sky 0.2 --colour 0.8`;
   `--box 8,8,1232,816`; `--box 8,8,1224,816`; `--fall-off none`; `--sky 0.1`; `--colour 0.05`
   with the note 200 `é` (400 bytes) in place of `n`; and then `--strength 400`, **Then** the
   first seven print `finish` 2 to 8 in that order, and the `asked` of their `recipe.json`, as
   parsed JSON, hold: `tone` `{"strength": 50, "sky_hundredths": 4, "colour_hundredths": 0}`;
   `tone` `{"strength": 3000, "sky_hundredths": 20, "colour_hundredths": 80}`; `cut` null with
   `fall_off` `bowl` and all three tone values null; `cut` `{"x": 8, "y": 8, "width": 1224,
   "height": 816}`; `fall_off` `none` with `cut` and all three tone values null; `sky_hundredths`
   10 with the other two tone values null; `colour_hundredths` 5 with the other two null and the
   recipe's `note` that 200-character text; each with `area` `{"x": 8, "y": 8, "width": 1232,
   "height": 816}`; and the eighth exits 2 and prints exactly `{"error": "this picture has eight
   finishes"}`, every file under `P` but `P/writing` keeping the length and hash it had before.
4. **Given** the picture of US12-S1's Given with finish 1 only, a folder `P/bad` holding only a
   `picture.json` that holds `{`, and a path `Q` where nothing exists, **When** a committed test
   hashes every file under `P` and runs, in turn: `finish`, `look` and `accept` with no argument;
   the three with `--pictures-dir P` and no id (`finish` also with `--strength 400 --note n`); `look
   2026-01-16T02-00-00Z-M42 --pictures-dir P` and `accept 2026-01-16T02-00-00Z-M42 --pictures-dir
   P`; `finish a/b`, `look ../x 1` and `accept "m 42" 1`; `finish nope`, `look nope 1 --at 1,1`,
   `accept nope 1` and `finish bad`; then `finish 2026-01-16T02-00-00Z-M42` with `--pictures-dir Q`;
   then `look 2026-01-16T02-00-00Z-M42 9 --at 1,1` and `accept 2026-01-16T02-00-00Z-M42 9`; and
   then, while the test holds `finished_picture::hold::take(P)`, `finish 2026-01-16T02-00-00Z-M42`,
   `look 2026-01-16T02-00-00Z-M42 1 --at 1,1` and `accept 2026-01-16T02-00-00Z-M42 1` (every call
   but the first three with `--pictures-dir P` unless `Q` is named, and every `finish` with
   `--strength 400 --note n`), **Then** each exits 2 and prints exactly `{"error": WORDS}`, WORDS
   being in that order: `--pictures-dir is required` three times; `a picture id is required` three
   times; `a finish number is required` twice; `a picture id holds ASCII letters, digits and - only`
   three times; `no such picture` five times, after which `Q` still does not exist; `no such finish`
   twice; and `another finished-picture is writing in this pictures folder` three times; and every
   file under `P` but `P/writing` has the same length and hash as before.
5. **Given** the picture of US12-S1's Given with finish 1 only, **When** a committed test hashes
   every file under `P` and runs `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P` with, in turn:
   `--strength 400` and no note; `--strength 400 --note ""`; `--strength 400` with a note of 201
   `é`; `--note n` alone; `--from 1 --strength 400 --note n`; `--from 9 --note n`; and `--from x
   --note n`, **Then** each exits 2 and prints exactly `{"error": WORDS}`, WORDS being in that
   order: `--note is required` twice; `the note must be at most 200 characters`; `finish needs a
   pick or --from`; `--from takes no pick`; and `no such finish` twice; and every file under `P`
   but `P/writing` has the same length and hash as before.
6. **Given** the picture of US12-S1's Given with finish 1 only, **When** a committed test hashes
   every file under `P` and runs `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P --note n` with,
   in turn: `--box 1,2,3`, `--box 8,8,368,x`, `--box 8.5,8,192,128` and `--box -8,8,192,128`;
   `--fall-off flat`; `--strength 49`, `--strength 3001` and `--strength 400.5`; `--sky 0.03`,
   `--sky 0.21`, `--sky 0.125` and `--sky .1`; `--colour 0.81` and `--colour -0.1`; and
   `--strength 400 --simulate=nope`, **Then** each exits 2 and prints exactly `{"error": WORDS}`,
   WORDS being: `the box must be four whole numbers X,Y,W,H` for the four boxes; `fall-off must
   be bowl or none`; `strength must be a whole number from 50 to 3000` for the three strengths;
   `sky must be from 0.04 to 0.20` for the four skies; `colour must be from 0 to 0.80` for the two
   colours; and `no such simulated look`; and every file under `P` but `P/writing` has the same
   length and hash as before.
7. **Given** the picture of US12-S1's Given with finish 1 only (its stack 384 × 256, its
   `measured.area` x 8, y 8, 368 wide and 240 high, so a box must start at x 8 and y 8 or more
   and end by x 376 and y 248), **When** a committed test hashes every file under `P` and runs
   `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P --note n` with `--box 185,120,192,128` (185 +
   192 = 377), then `--box 7,8,192,128`, then `--box 184,120,192,128` (184 + 192 = 376, 120 + 128
   = 248), **Then** the first two each exit 2 and print exactly `{"error": "the box must lie
   inside the measured area"}`, and leave every file under `P` but `P/writing` with the length
   and hash it had before; and the third prints `"finish": 2`, its `recipe.json` `asked.cut` being
   `{"x": 184, "y": 120, "width": 192, "height": 128}`.
8. **Given** the picture of US12-S1's Given with finish 1 only (its stack 384 × 256, 1.50 times as
   wide as high, and its `measured.area` x 8, y 8, 368 × 240, 1.53 times as wide as high), **When**
   a committed test hashes every file under `P` and runs `finish 2026-01-16T02-00-00Z-M42
   --pictures-dir P --note n` with `--box 8,8,240,240` (1.00 times as wide as high), then with
   `--box 8,8,192,128` (1.50), then with `--box 8,8,368,240` (the measured area itself), **Then**
   the first exits 2 and prints exactly `{"error": "the box must have the stack's shape within 2
   %"}` and leaves every file under `P` but `P/writing` with the length and hash it had before; the
   second prints `"finish": 2`, its `recipe.json` `asked.cut` being `{"x": 8, "y": 8, "width": 192,
   "height": 128}`; and the third prints `"finish": 3`, its `recipe.json` `asked.cut` being null
   (that `--box` equals `measured.area`, so it is asked as no cut and held to no shape bound).
9. **Given** the picture of US12-S1's Given with finish 1 only (its stack 384 × 256 = 98,304
   pixels, of which 1/16 is 6,144), **When** a committed test hashes every file under `P` and runs
   `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P --note n` with `--box 8,8,90,60` (5,400
   pixels), then with `--box 8,8,96,64` (6,144 pixels), **Then** the first exits 2 and prints
   exactly `{"error": "the box must be at least 1/16 of the stack's area"}` and leaves every file
   under `P` but `P/writing` with the length and hash it had before; and the second prints
   `"finish": 2`, its `recipe.json` `asked.cut` being `{"x": 8, "y": 8, "width": 96, "height":
   64}`.
10. **Given** the picture of US12-S1's Given, whose `picture.json` the test then rewrites with
    `engine` `{"name": "siril", "version": "1.4.5", "path": "/nonexistent/wrapper"}`, and a
    scratch config folder with no kept engine, **When** a committed test hashes every file under
    `P` and runs `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P --strength 400 --note n
    --simulate`, then the same without `--simulate`, **Then** the first exits 2 and prints exactly
    `{"error": "this picture was made by a real engine"}`, the second exits 2 and prints exactly
    `{"error": "this program has no picture engine: run check --engine PATH"}`, and every file
    under `P` but `P/writing` has the same length and hash as before.
11. **Given** the picture of US12-S1's Given with finish 1 only, **When** a committed test runs
    `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P --strength 400 --note n
    --simulate=engine_failed`, then the same with `--simulate` in place of
    `--simulate=engine_failed`, then the first seven more times, then `finish
    2026-01-16T02-00-00Z-M42 --pictures-dir P --strength 500 --note n`, **Then** the first exits 1
    and prints exactly `{"id": "2026-01-16T02-00-00Z-M42", "error": "engine_failed", "message":
    "the picture engine stopped with an error", "failed": "<P>/failed/2026-01-16T02-00-00Z-M42",
    "failed_calls": 1}` with `<P>` the whole path of `P`, after which
    `<P>/failed/2026-01-16T02-00-00Z-M42/finish.exit` holds `1` once a line feed at its end is
    dropped and the picture's folder holds no `finishes/2`; the second exits 0 with `"finish": 2`;
    the next seven each exit 1 with `failed_calls` 2, 3, 4, 5, 6, 7 and 8 in turn; the last exits
    2 and prints exactly `{"error": "the engine has failed eight times for this picture"}`; and
    `picture.json` then holds `failed_calls` 8 and two finishes.
12. **Given** the picture of US12-S1's Given, made from the stack file
    `I/runs/2026-01-16T02-00-00Z-M42/stack.fits` of 1,183,680 bytes, **When** a committed test
    replaces that file with a 400 × 256 test stack with `NSUBS` 24 (1,232,640 bytes), hashes every
    file under `P`, runs `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P --strength 400 --note
    n`, then deletes that file and runs the same again, **Then** the first exits 2 and prints
    exactly `{"error": "the stack has changed since this picture was made"}`, the second exits 2
    and prints exactly `{"error": "the stack file cannot be read"}`, and every file under `P` but
    `P/writing` has the same length and hash as before.
13. **Given** a scratch imaging folder `I` holding a run written like the small run with 24 subs
    but with a 1,248 × 832 test stack and stack record, and a pictures folder `P` in which `make
    --run 2026-01-16T02-00-00Z-M42 --imaging-dir I --pictures-dir P --simulate` has made its
    picture, whose finish 1 `picture.jpg` the simulated engine painted at 1,232 × 816 with every
    colour at 31 but a square of side 102 (an eighth of 816) at the picture's centre, (616, 408),
    at 85, **When** a committed test reads
    `picture.json` and runs `look 2026-01-16T02-00-00Z-M42 1 --pictures-dir P --at 0,0 --at
    1231,815 --at 616,408`, **Then** it exits 0 and prints exactly `{"id":
    "2026-01-16T02-00-00Z-M42", "finish": 1, "parts": ["<F>/part-1.jpg", "<F>/part-2.jpg",
    "<F>/part-3.jpg"]}` with `<F>` the whole path of `P/2026-01-16T02-00-00Z-M42/finishes/1`; each
    part decodes to 1,000 × 816 (1,000 wide round its point and moved inside the picture, so from
    x 0, 232 and 116; all 816 rows, a side under 1,000 being taken whole); the green of part 1's
    pixel (616, 408), part 2's (384, 408) and part 3's (500, 408) is within 6 of 85, and that of
    part 2's pixel (616, 408) within 6 of 31; and `picture.json` has the same bytes as before.
14. **Given** the picture of US12-S1's Given (its finish 1 `picture.jpg` 368 × 240) and a folder
    `P/work-1-check` holding `finish.out` (what a killed verb leaves), **When** a committed test
    reads `picture.json` and runs `look 2026-01-16T02-00-00Z-M42 1 --pictures-dir P --at 184,120
    --at 0,0`, then the same with `--at 10,10 --at 20,20 --at 30,30 --at 40,40`, then with `--at
    50,50`, **Then** after the first `P/work-1-check` no longer exists; the first exits 0 with
    `parts` the whole paths of `part-1.jpg` and `part-2.jpg` in
    `P/2026-01-16T02-00-00Z-M42/finishes/1`, each decoding to 368 × 240 (both sides under 1,000,
    taken whole); the second exits 0 with `part-3.jpg`, `part-4.jpg`, `part-5.jpg` and `part-6.jpg`
    there, in that order; the third exits 2, prints exactly `{"error": "a finish has at most 6
    parts"}` and makes no `part-7.jpg`; and `picture.json` has the same bytes as before the first.
15. **Given** the picture of US12-S1's Given (its finish 1 `picture.jpg` 368 × 240), **When** a
    committed test hashes every file under `P` and runs `look 2026-01-16T02-00-00Z-M42 1
    --pictures-dir P` with no `--at`; with `--at 1,2,3`, `--at x,1`, `--at -1,5`, `--at 368,0` and
    `--at 0,240`, each alone; and with `--at 1,1` given seven times, then hashes again and runs it
    with `--at 367,239`, **Then** the first exits 2 with exactly `{"error": "--at is required"}`;
    the next five each exit 2 with exactly `{"error": "--at must be two whole numbers X,Y inside
    the picture"}`; the seven-point call exits 2 with exactly `{"error": "a finish has at most 6
    parts"}`; the two hashes are equal for every file under `P` but `P/writing`; and `--at
    367,239` exits 0 with `parts` the whole path of `part-1.jpg` in the finish's folder.
16. **Given** a scratch imaging folder `I` holding the small run with 24 subs, and empty scratch
    folders `P` and `D` (whole paths), **When** a committed test hashes every file under `I`, runs
    `make --run 2026-01-16T02-00-00Z-M42 --imaging-dir I --pictures-dir P --deliver D --simulate`,
    `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P --strength 400 --note n`, `look
    2026-01-16T02-00-00Z-M42 2 --pictures-dir P --at 184,120` and `accept 2026-01-16T02-00-00Z-M42
    2 --pictures-dir P`, and hashes every file under `I` again, **Then** `accept` exits 0 and prints
    exactly `{"id": "2026-01-16T02-00-00Z-M42", "accepted": 2, "line": "simulated engine · M42 ·
    console stack · 24 of 24 subs of 5 s · 2 min · 90 % of the field · finish 2", "delivered":
    ["<D>/2026-01-16T02-00-00Z-M42.jpg", "<D>/2026-01-16T02-00-00Z-M42-2000.jpg"]}` with `<D>` the
    whole path of `D`; `P/2026-01-16T02-00-00Z-M42/2026-01-16T02-00-00Z-M42.jpg` and
    `<D>/2026-01-16T02-00-00Z-M42.jpg` have the bytes of finish 2's `picture.jpg`, and
    `<D>/2026-01-16T02-00-00Z-M42-2000.jpg` those of its `small.jpg`; `D` holds those two files and
    nothing else; `picture.json` holds `accepted` 2, `state` `accepted` and that `line`; and the
    two hashes of `I` are equal.
17. **Given** a scratch imaging folder `I` holding the small run with 24 subs and scratch folders
    `P` and `D`, in which `make --run 2026-01-16T02-00-00Z-M42 --imaging-dir I --pictures-dir P
    --deliver D --simulate=black` has made a picture whose finish 1 failed the check `black`
    (`state` `not_accepted`, and `D` holding only `2026-01-16T02-00-00Z-M42-not-accepted.jpg`),
    **When** a committed test runs `finish
    2026-01-16T02-00-00Z-M42 --pictures-dir P --strength 400 --note n` and then `accept
    2026-01-16T02-00-00Z-M42 2 --pictures-dir P`, **Then** the finish exits 0 with `"finish": 2`
    and `"passed": true`; the accept exits 0 with `delivered` the whole paths of
    `2026-01-16T02-00-00Z-M42.jpg` and `2026-01-16T02-00-00Z-M42-2000.jpg` in `D`; `D` then holds
    exactly those two files; and `picture.json` holds `state` `accepted`, `accepted` 2 and `line`
    `simulated engine · M42 · console stack · 24 of 24 subs of 5 s · 2 min · 90 % of the field ·
    finish 2`.
18. **Given** the picture of US12-S1's Given with finish 1 only, **When** a committed test runs
    `finish 2026-01-16T02-00-00Z-M42 --pictures-dir P --strength 400 --note n --simulate=burnt`,
    then hashes every file under `P` and runs `accept 2026-01-16T02-00-00Z-M42 2 --pictures-dir P`,
    **Then** the finish exits 1 and prints exactly `{"id": "2026-01-16T02-00-00Z-M42", "finish": 2,
    "passed": false, "failed": ["white"], "reason": "too much of the picture is burnt white",
    "warnings": [], "pictures": {...}}` with `pictures` holding the whole paths of `picture.jpg`,
    `small.jpg` and `area.jpg` in `P/2026-01-16T02-00-00Z-M42/finishes/2`; `picture.json` lists
    the second finish with `passed` false and `failed` `["white"]`, its `accepted` still 1; the
    accept exits 2 and prints exactly `{"error": "a finish that failed a check cannot be
    accepted"}`; and every file under `P` but `P/writing` has the same length and hash as before
    the accept.

---

### User Story 13 - The guide says how a night's stacks become finished pictures (Priority: P2)

As the observer, I want one guide that takes me from installing the engine to an accepted picture
on my phone, with every bound, every word and every limit the program holds, so that I, or an
assistant I run, can follow it without reading the code.

**Why this priority**: the program works without it, but the wrapper, the folder rules, the allow
rule's condition and the untried places are things only a page can carry.

**Independent Test**: `crates/finished-picture/tests/picture/words.rs`, added to by this story,
under `cargo nextest run` (`--test picture words::`). Each page is read from the repository with
every run of white space as one space, except where a scenario compares whole lines. A text
pinned below inside double backticks keeps the single backticks it holds, and where it wraps here
its parts are joined by one space.

**Acceptance Scenarios**:

1. **Given** `docs/guide/finished-picture.md`, **When** a committed test reads it, **Then** its
   first line is `# Finished pictures`; its level-2 headings are, in this order and no others:
   `## What the picture program does`, `## Build it`, `## The engine and its wrapper`, `## Check
   the engine`, `## Where the folders may lie`, `## Copy the stacks and make the pictures`, `##
   Each run's word`, `## Another finish, a closer look, and accept`, `## The bounds`, `## The
   checks and the line`, `## Letting an assistant choose`, `## The playbook` and `## Limits, and
   what has not been tried`; no word of it, cut at every character that is not a letter and
   lower-cased, is `agent`, `agents`, `thumbnail`, `thumbnails`, `preview`, `previews` or `crop`;
   and it holds neither `/home/` nor `/Users/`.
2. **Given** `docs/guide/finished-picture.md`, **When** a committed test reads its lines with the
   spaces at each end dropped, **Then** each of these is one of them, whole: `#!/bin/sh`;
   `` exec flatpak run --die-with-parent --unshare=network --env=PIP_NO_INDEX=1 --env=LC_ALL=C
   --command=siril-cli org.siril.Siril "$@" ``; `cargo build --release -p finished-picture`;
   `finished-picture check --pictures-dir PICTURES --engine WRAPPER`; `finished-picture check
   --pictures-dir PICTURES`; `` rsync -am --include='/*/' --include='/*/stack.fits'
   --include='/*/stack.json' --exclude='*' \ ``; `` CONSOLE:IMAGING/runs/ COPY/runs/ \ ``; `&&
   finished-picture make --imaging-dir COPY --pictures-dir PICTURES --new --deliver DELIVER`;
   `finished-picture make --pictures-dir PICTURES --stack FILE --stack-record RECORD --label
   NAME`; `finished-picture finish ID --pictures-dir PICTURES --strength 800 --note "fainter parts
   brighter"`; `finished-picture look ID 2 --pictures-dir PICTURES --at 2400,1600`; and
   `finished-picture accept ID 2 --pictures-dir PICTURES`; and the guide, read with each run of
   white space as one space, holds a list item starting with each of `` - `--die-with-parent` ``,
   `` - `--unshare=network` ``, `` - `--env=PIP_NO_INDEX=1` ``, `` - `--env=LC_ALL=C` ``,
   `` - `--command=siril-cli` `` and `` - `"$@"` ``.
3. **Given** `docs/guide/finished-picture.md` and the constants of `finished_picture::choose` and
   `finished_picture::new`, **When** a committed test builds each expected row from those
   constants and reads the guide with each run of white space as one space, **Then** the guide
   holds the rows `| Finishes of one picture | at most 8 |`, `| Failed engine calls of one picture
   | at most 8 |`, `| Parts of one finish | at most 6 |`, `| A part | 1000 × 1000 px, a side under
   1000 px taken whole |`, `` | `--note` | required, at most 200 characters | ``, `` |
   `--strength` | a whole number from 50 to 3000 | ``, `` | `--sky` | from 0.04 to 0.20, at most
   two decimals | ``, `` | `--colour` | from 0 to 0.80, at most two decimals | `` and `` |
   `--fall-off` | `bowl` or `none` | ``, every number in them formed from `MAX_FINISHES`,
   `MAX_FAILED_CALLS`, `MAX_PARTS`, `PART_PX`, `NOTE_MAX_CHARS`, `STRENGTH_MIN`, `STRENGTH_MAX`,
   `SKY_MIN_HUNDREDTHS`, `SKY_MAX_HUNDREDTHS` and `COLOUR_MAX_HUNDREDTHS` (hundredths written as
   `0.` and two digits); and twelve rows starting, in this order, `` | 1 | `already made` | ``,
   `` | 2 | `refused` | ``, `` | 3 | `no stack` | ``, `` | 4 | `refused` | ``, `` | 5 | `not
   ended` | ``, `` | 6 | `older night` | ``, `` | 7 | `too few subs` | ``, `` | 8 | `planet` | ``,
   `` | 9 | `refused` | ``, `` | 10 | `engine failed` | ``, `` | 11 | `not accepted` | `` and
   `` | 12 | `made` | ``, whose words with the repeats dropped equal `finished_picture::new::WORDS`
   in order.
4. **Given** `docs/guide/finished-picture.md`, **When** a committed test reads it with each run of
   white space as one space, **Then** it holds each of: `` Approve `make` and `check` yourself. ``;
   `` An allow rule may cover `finish`, `look`, `accept` and reading the pictures folder, and
   nothing else. ``; `` The bounds hold only while the session cannot write, without your approval,
   under the pictures folder, to `engine.json` or to the wrapper. ``; `A session that can write
   there by itself can reset the cap of eight finishes, send the delivery elsewhere or run another
   program, whatever the verbs refuse.`; `Start the session in a folder that is not the pictures
   folder, the copy, your config folder or the wrapper's folder, give it reading of the pictures
   folder only, and do not let it accept edits by itself in those places.`; `` Copy last night's
   stacks and make the pictures. Then look for a better finish. Follow
   `docs/guide/finished-picture.md`. ``; `` Read each picture's line, then look at its `small.jpg`.
   ``; `` Ask `look` for the parts worth seeing; a part costs no finish. ``; `` Change one thing at
   a time, and say why in `--note`. ``; `` When the line says `little sky` or `fall-off deep`, make
   one finish with `--fall-off none` and compare; on a field with sky that finish usually fails a
   hard check. ``; `Make at most six tries.`; and `Accept one finish whose hard checks all passed,
   and answer with its line.`
5. **Given** `docs/guide/finished-picture.md`, **When** a committed test reads it with each run of
   white space as one space, **Then** it holds each of: `` On three of five real stacks with sky,
   a finish with `--fall-off none` failed the hard check on pixels that lost a colour, so that
   pick is for a field the object fills. ``; `` `--strength 50` can burn the bright part: on one
   real stack that finish failed the hard check `white`. ``; `` At `--sky 0.04` the check `toned`
   proves little; at `--sky 0.20` a good stack read `corner 37 under`. ``; `A sky near zero was
   tried only on made-up stacks: three gave pictures that failed a hard check and two ended with
   an engine error; none passed.`; `` Keep the pictures folder and the copy off `/tmp`: the
   Flathub build cannot see the machine's `/tmp`, and `check` then answers `the picture engine
   cannot see the pictures folder`. ``; `` With the fall-off step off, the check `neutral` read
   3.0 to 5.5 levels on five pictures and 10.0 on a stack of 0.5 s subs, against its limit of 12.
   ``; `A smooth object that fills the field is taken for fall-off and partly taken out, and no
   check sees it.`; and `` Every constant and limit of recipe `r1` comes from one object, M42, on
   one night under a bright Moon. ``
6. **Given** `docs/guide/finished-picture.md`, **When** a committed test reads it with each run of
   white space as one space, **Then** it holds `Only Siril 1.4.5, the Flathub build, on Linux
   x86-64 has been run.` and then `These have not been tried:`, after which it holds list items
   holding each of: `` `check` with its work folder under `/tmp` ``; `every pick at once on a
   full-size stack`; `` a box or a tone pick together with `--fall-off none` on a full-size stack
   ``; `the tone picks on more than one stack`; `a sky near zero in all three colours at once`; `a
   real stack with a pixel that no sub covered`; `a copy of the stack where a link cannot be
   made`; `Siril 1.4.6 or any later release`; `any other system, a laptop under Windows among
   them`; `a stack stored bottom row first, which is refused`; `a full disk`; and `any object but
   M42`.
7. **Given** `crates/finished-picture/README.md`, `docs/README.md` and `README.md`, **When** a
   committed test reads each with every run of white space as one space and its ends trimmed,
   **Then** the crate's README ends with `How a night's stacks become finished pictures, from
   installing the engine to letting an assistant choose a finish, is in [the
   guide](../../docs/guide/finished-picture.md).`; `docs/README.md` holds the row `| [First night
   at the telescope](guide/first-night.md) | The order of checks for a first real night, and what
   to do when something goes wrong. |` followed, after one space, by `| [Finished
   pictures](guide/finished-picture.md) | Making a finished picture from each run's saved stack on
   another machine with Siril: the wrapper, the copy line, the verbs and their bounds, and the
   playbook for an assistant. |`; and `README.md` holds `| [First night at the
   telescope](docs/guide/first-night.md) | The order of checks, and troubleshooting. |` followed,
   after one space, by `| [Finished pictures](docs/guide/finished-picture.md) | A checked picture
   from each run's saved stack, made with Siril on another machine. |`.
8. **Given** `docs/architecture.md` and `docs/safety-and-security.md`, **When** a committed test
   reads each with every run of white space as one space, **Then** `docs/architecture.md` holds,
   after `### An imaging run` and before `## Safety in the design`, the heading `### A saved stack
   becomes a finished picture` followed by these, in order: `` The picture program,
   `finished-picture`, is a separate binary that runs on any machine with Siril 1.4 and a copy of
   each run's `stack.fits` and `stack.json`. ``; `` It touches no pixel of a stack: it reads the
   stack's header and stack record, works out the measured area from where each sub lay, writes
   one Siril script from recipe `r1`, and starts Siril as a separate program behind the picture
   engine port, never linked. ``; `It checks the saved pictures with its own code, keeps the
   records that let a finish be made again, and copies an accepted picture to a delivery folder
   the observer names.`; and `Nothing on the console's page or API starts it, and it uses none of
   the console's code.`; and `docs/safety-and-security.md` still holds `Imaging frames, stacks and
   session state stay on the console machine.` and, after it and before `## Reporting a problem`,
   `` Stacks you copy to another machine for the picture program, `finished-picture`, leave the
   console machine by your own hand, and if you let a hosted model choose a finish, the small
   pictures and parts it reads go to that model's provider. ``
9. **Given** `GLOSSARY.md`, **When** a committed test reads its lines, **Then** the 36 lines
   directly after the line `_Avoid_: reference frame, key frame, master` and one blank line are nine
   entries of four lines each (a bold term line, a definition line, a line starting `_Avoid_: ` and
   a blank line), whose term lines are exactly, in this order, `**Stack record**:`, `**Finished
   picture**:`, `**Picture program**:`, `**Finish**:`, `**Recipe**:`, `**Measured area**:`,
   `**Fall-off**:`, `**Picture engine**:` and `**Picture engine port**:`; the next line is
   `**Imaging solver**:`; the nine definition lines hold, in the same order, `where each stacked sub
   lay`, `One stack has one finished picture.`, `It is not the finder console.`, `Finish 1 is the
   rule's`, `A changed constant is a new id.`, `at least 90 % of its subs cover, less a margin`,
   `divides it out`, `today Siril 1.4` and `A **picture engine adapter** speaks one engine's own
   interface behind it`; and the nine `_Avoid_:` lines hold, in the same order, `stack metadata`,
   `final image`, `pipeline`, `render`, `preset`, `region of interest`, `flat (a flat is an imaging
   frame)`, `stacker` and `plugin`.

---

### User Story 14 - A saved stack's header and its stack record are read (Priority: P1)

As the observer, I want the picture program to read a saved stack's header and its stack record
and to refuse, in plain words, a file it cannot trust before any picture engine is started, so
that a stack cut short, stored the other way up, too small, or paired with another stack's record
never becomes a picture.

**Why this priority**: `make` and `finish` read every stack through this reader, and the picture
engine's own messages would not name a bad file. It reads the header only, never a sample.

**Independent Test**: `crates/finished-picture/tests/picture/saved.rs`, filled by this story,
under `cargo nextest run` (`--test picture saved::`).

**Acceptance Scenarios**:

1. **Given** `support::write_run(imaging, &RecordSpec::small(24))` in a scratch imaging folder
   (the run folder `runs/2026-01-16T02-00-00Z-M42` holding a 384 × 256 test stack with `NSUBS`
   24 and a stack record of 24 subs of 5,000 ms, each at rotation 0 and shift [0, 0], target
   `M42`, started at 1,768,528,800 and ended 180 s later) and `support::hash_tree(imaging)`,
   **When** a committed test calls `finished_picture::saved::read_run` on the run folder,
   **Then** it answers `Ok(Saved)` with `file` the run folder joined with `stack.fits`, as text;
   `bytes` 1,183,680 (a 2,880-byte header and 410 blocks of 2,880 for 384 × 256 × 3 samples of
   4 bytes); `size` 384 × 256; `nsubs` `Some(24)`; and `record` `Some` of a `StackRecord` with
   `target` `Some("M42")`, `started_at` 1768528800.0, `ended_at` `Some(1768528980.0)`, `taken`
   24, `stacked` 24, `exposure_s` 120.0, `sub_exposure_ms` 5000.0, `dropped` empty and `placed`
   24 entries, each `Placed { rotation_deg: 0.0, shift_px: [0.0, 0.0] }`, each value exactly;
   and `support::hash_tree(imaging)` is the same after the call as before it.
2. **Given** a scratch folder holding `support::write_stack(stack, SMALL, Some(3))` and a stack
   record the test writes as text in the console's own shape: the keys `format`, `finder`, `id`,
   `started_at`, `started_utc`, `target`, `options`, `camera`, `ended_at`, `ended_reason`, `taken`,
   `stacked`, `dropped`, `exposure_s`, `reference` and `subs`, with any value for the keys the
   reader does not need, and `format` `finder-stack/1`, `started_at` 1768528800.0, `target` null,
   `ended_at` 1768530200.0, `taken` 6, `stacked` 3, `dropped` with the console's twelve reasons
   `not_solved` 2, `too_few_stars` 0, `solver_failed` 0, `soft` 0, `off_field` 0, `solve_differs` 0,
   `settings` 0, `frame_failed` 0, `unreadable` 0, `behind` 0, `unprocessed` 1 and `not_steady` 0,
   `exposure_s` 15.0, `reference` with `width` 384, `height` 256 and `exposure_ms` 5000.0 beside
   `frame_id`, `ra_deg`, `dec_deg`, `up_east_of_north_deg`, `arcsec_per_px`, `cd_deg` and `file`,
   and six `subs` in this order: `stacked` at `turn_deg` 0.0 and `shift_px` `[0.0, 0.0]` with
   `rejected_px`; `not_solved`; `stacked` at 0.023 and `[-4.25, -3.125]` with `rejected_px` and
   `focus_arcsec`; `not_solved`; `unprocessed`; `stacked` at -1.5 and `[12.5, 7.25]`, **When** a
   committed test calls `read_stack(stack, Some(record))`, **Then** it answers `Ok(Saved)` with
   `nsubs` `Some(3)` and `record` `Some` of a `StackRecord` with `target` `None`, `started_at`
   1768528800.0, `ended_at` `Some(1768530200.0)`, `taken` 6, `stacked` 3, `exposure_s` 15.0,
   `sub_exposure_ms` 5000.0, `dropped` holding the twelve reasons with those counts, zeros kept, and
   `placed` exactly `(0.0, [0.0, 0.0])`, `(0.023, [-4.25, -3.125])` and `(-1.5, [12.5, 7.25])` as
   `rotation_deg` and `shift_px`, in that order.
3. **Given** the stack record `support::stack_record_json` writes for `RecordSpec::small(24)`
   with `ended_at` `None` (a stack record with only `format`, `finder`, `id`, `started_at` and
   `target`), written to a scratch file, **When** a committed test
   calls `read_record` on it, **Then** it answers exactly `Ok(StackRecord)` with `target`
   `Some("M42")`, `started_at` 1768528800.0, `ended_at` `None`, `taken` 0, `stacked` 0,
   `exposure_s` 0.0, `sub_exposure_ms` 0.0, `dropped` empty and `placed` empty.
4. **Given** a scratch folder, **When** a committed test calls `read_stack(path, None)` on a path
   where no file is; on a folder; on a file of the first 600 bytes of
   `support::stack_bytes(SMALL, Some(24))` (its `END` card lies at bytes 640 to 719); and on a
   file of 2,880 spaces then 1,180,800 zero bytes (a header with no `END` card), **Then** each
   answers `Err(SavedRefusal::Unreadable)`, whose `words()` is exactly
   `the stack file cannot be read`.
5. **Given** the bytes of `support::stack_bytes(SMALL, Some(24))` with one 80-byte card replaced
   (card k lies at bytes 80 k to 80 k + 79: `BITPIX` is card 1, `NAXIS` card 2, `NAXIS1` card 3,
   `NAXIS3` card 5, `ROWORDER` card 6), written to a scratch file, **When** a committed test
   calls `read_stack(file, None)`, **Then** with card 1 `support::card("BITPIX", "-64")`, card 2
   `card("NAXIS", "2")`, card 5 `card("NAXIS3", "1")`, or card 3 made 80 spaces, it answers
   `Err(SavedRefusal::NotAStack)`, whose `words()` is exactly `not a three-plane 32-bit stack`;
   and with card 6 `card("ROWORDER", "'BOTTOM-UP'")`, or card 6 made 80 spaces, it answers
   `Err(SavedRefusal::RowOrder)`, whose `words()` is exactly
   `the stack is not stored top row first`.
6. **Given** test stacks made from `support::stack_bytes` and written to a scratch folder,
   **When** a committed test calls `read_stack(file, None)` on each, **Then** the 384 × 256
   stack with `NSUBS` 24 cut to 1,183,679 bytes, and the same with 2,880 zero bytes added
   (1,186,560 bytes), each answer `Err(SavedRefusal::WrongLength)`, whose `words()` is exactly
   `the stack file is not the size its header promises`; a 384 × 207 stack of the 959,040
   bytes its header promises answers `Err(SavedRefusal::TooSmall)`, whose `words()` is exactly
   `the stack is too small to measure`; that 384 × 207 stack cut to 959,039 bytes answers
   `WrongLength`, the length being tested first; and a 384 × 208 stack written with no `NSUBS`
   answers `Ok(Saved)` with `size` 384 × 208, `bytes` 961,920, `nsubs` `None` and `record`
   `None`.
7. **Given** a stack header the test writes card by card in the form the picture engine writes a
   stack, each value followed by ` / ` and a comment: `SIMPLE` T, `BITPIX` -32, `NAXIS` 3,
   `NAXIS1` 384, `NAXIS2` 256, `NAXIS3` 3, `EXTEND` T, a `COMMENT` card, `BZERO` 0., `BSCALE`
   1., `ROWORDER= 'TOP-DOWN'` with its text from column 11, `STACKCNT` 195 and a `HISTORY` card,
   then `END`, padded with spaces to 2,880 bytes and followed by 1,180,800 zero bytes, **When** a
   committed test calls `read_stack(file, None)`, **Then** it answers `Ok(Saved)` with `size`
   384 × 256, `bytes` 1,183,680, `nsubs` `None` and `record` `None`; with the card
   `NSUBS   =                   24 / stacked subs` added before `END` it answers `nsubs`
   `Some(24)`; and with 40 more `HISTORY` cards before `END`, so that `END` lies in the second
   2,880-byte block and the file is 5,760 + 1,180,800 bytes, it answers `bytes` 1,186,560 and
   `size` 384 × 256.
8. **Given** a scratch run folder holding `support::write_stack(…/stack.fits, SMALL, Some(24))`
   and no stack record, **When** a committed test calls `read_run` on it, and `read_record` on a
   path where no file is, **Then** both answer `Err(SavedRefusal::NoStackRecord)`, whose
   `words()` is exactly `no stack record`; and a run folder holding that stack cut to 1,183,679
   bytes and no stack record answers `Err(SavedRefusal::WrongLength)`, the stack file being
   tested first.
9. **Given** the stack record of `RecordSpec::small(24)` from `support::stack_record_json`,
   changed one way at a time and written as text beside a 384 × 256 test stack with `NSUBS` 24
   in a scratch run folder, **When** a committed test calls `read_record` on the
   record and `read_run` on the run folder, **Then** both answer
   `Err(SavedRefusal::RecordUnreadable)`, whose `words()` is exactly
   `the stack record cannot be read`, for each of: the text `{` (not JSON); `format` set to
   `finder-stack/2`; `stacked` removed; `turn_deg` removed from the second sub; the second sub's
   `shift_px` set to `[1.0]`; and the first sub's `outcome` set to `not_solved`, which leaves 23
   subs listed as `stacked` against a `stacked` of 24.
10. **Given** `support::write_stack_record(record, &RecordSpec::small(24))` in a scratch folder
    (a record of 24 stacked subs whose reference is 384 × 256), **When** a committed test calls
    `read_stack(stack, Some(record))` with a stack it does not describe, **Then** each answers
    `Err(SavedRefusal::AnotherStack)`, whose `words()` is exactly
    `the stack record is of another stack`: a 384 × 256 test stack with `NSUBS` 23; a 400 × 256
    test stack with `NSUBS` 24; a 384 × 256 test stack with no `NSUBS` card; and, with the
    record written again from `RecordSpec::small(24)` with `ended_at` `None` (a stack that never
    ended), the 384 × 256 test stack with `NSUBS` 24.

---

### User Story 15 - The picture engine is checked once and kept (Priority: P1)

As the observer, I want to name the picture engine once, have the program check it and keep its
path in a file of mine outside the pictures folder, and have only one verb at a time write a
pictures folder, so no later verb can be pointed at another program and a verb killed part-way
leaves nothing half made behind.

**Why this priority**: every verb that makes a picture takes its engine from the kept file and
takes the one writer's hold first; `make` cannot be built without both.

**Independent Test**: `crates/finished-picture/tests/picture/check.rs` and
`crates/finished-picture/tests/picture/hold.rs`, filled by this story, under `cargo nextest run`
(`--test picture check::` and `--test picture hold::`).

**Acceptance Scenarios**:

1. **Given** an `Env` with `xdg_config_home` `S/x` and `home` `S/h`, one with only `home` `S/h`, and
   one with neither, S a scratch folder, and a `Kept` with `format` `finished-picture-engine/1`,
   `path` `/opt/engine`, `name` `siril`, `version` `1.4.5` and `checked_utc` `2026-01-16T02:00:00Z`,
   **When** a committed test calls `kept::engine_file` and `kept::read` with each, then
   `kept::write` of that `Kept` and `kept::read` with the first, and then writes `not json` into
   that file and reads it again, **Then** `engine_file` answers exactly
   `S/x/finished-picture/engine.json`, `S/h/.config/finished-picture/engine.json` and `None`;
   `ENGINE_FORMAT` is `finished-picture-engine/1`; the first reads answer `Ok(None)`; after the
   write `S/x/finished-picture` holds only `engine.json` and `read` answers `Ok` of a `Kept` equal
   to the one written; and the last read answers `Err`.
2. **Given** a stub at `S/bin/stub` that prints the capture `check-ok`'s `stdout.txt` with status 0,
   an empty scratch config folder C, a second empty scratch config folder D and no folder `S/pics`,
   **When** a committed test calls `finished_picture::verbs::check::run` with `--pictures-dir
   S/pics`, `--engine S/bin/stub` and an `Env` of `now_s` T (2026-01-16 02:00:00 UTC) and
   `xdg_config_home` C, and then starts the built program with its current folder S,
   `XDG_CONFIG_HOME` D and the arguments `check --pictures-dir S/pics --engine bin/stub`, **Then**
   the call answers exit 0 and exactly `{"engine": {"name": "siril", "version": "1.4.5", "path":
   "S/bin/stub"}, "kept": true}`; C then holds only `finished-picture/engine.json`, whose JSON is
   exactly `{"format": "finished-picture-engine/1", "path": "S/bin/stub", "name": "siril",
   "version": "1.4.5", "checked_utc": "2026-01-16T02:00:00Z"}`; the stub was given the capture
   `check-ok`'s `script.ssf` byte for byte; `S/pics` holds only `writing`, an empty file; and the
   built program answers exit 0 with the engine's `path` `S/bin/stub`, made whole from the relative
   path given, and D then holds only `finished-picture/engine.json`, whose `path` is `S/bin/stub`.
3. **Given** a scratch config folder C whose kept engine's file, written by `kept::write`, names the
   path `/opt/other`; a stub that prints the capture `needs-newer`'s `stdout.txt` with status 1; and
   a path `S/none` where no file is, **When** a committed test runs the built program with C and
   `check --pictures-dir S/pics --engine` each of the two, **Then** the stub answers exit 1 and
   exactly `{"error": "engine_series", "message": "the picture engine is not in the series this
   program was made for", "detail": ["Error in line 1 ('requires'): generic error."], "failed":
   "S/pics/failed/check"}`, and `S/pics/failed/check` then holds `finish.ssf` equal to the capture
   `check-ok`'s `script.ssf`, `finish.out` equal to `needs-newer`'s `stdout.txt` and `finish.exit`
   `1` and a line feed; `S/none` answers exit 1 and exactly `{"error": "engine_missing", "message":
   "the picture engine could not be started", "detail": [], "failed": "S/pics/failed/check"}`, and
   `S/pics/failed/check/finish.exit` then holds `not started` and a line feed; and after both the
   kept engine's file has the bytes it had before.
4. **Given** a stub that prints the capture `folder-not-seen`'s `stdout.txt` with status 1; a stub
   that prints the line `log: Welcome to siril 1.4.5 for linux (x86_64) - CLI` and then that
   capture's one line, each with its line feed, with status 1; a stub that prints `check-ok`'s with
   status 0; an empty scratch config folder C; and a regular file F, **When** a committed test runs
   the built program with `check --pictures-dir S/pics --engine` the first stub and C, then the same
   with the second stub, then with the third stub and F as `XDG_CONFIG_HOME`, and calls
   `verbs::check::run` with `--pictures-dir S/pics`, `--engine` the third stub and an `Env` with
   neither `xdg_config_home` nor `home`, **Then** the first answers exit 1 and exactly `{"error":
   "engine_failed", "message": "the picture engine stopped with an error", "detail": ["Settings
   could not be loaded from WORK/settings.ini: No such file or directory"], "failed":
   "S/pics/failed/check", "reason": "the picture engine cannot see the pictures folder"}` and C
   holds no file; the second answers exit 1 and exactly `{"error": "engine_failed", "message": "the
   picture engine stopped with an error", "detail": ["Welcome to siril 1.4.5 for linux (x86_64) -
   CLI", "Settings could not be loaded from WORK/settings.ini: No such file or directory"],
   "failed": "S/pics/failed/check"}`, with no `reason`, since the engine printed its version; the
   third and the fourth answer exit 1 and exactly `{"error": "the picture engine passed but could
   not be kept"}`; and F holds the bytes it held before.
5. **Given** a scratch config folder C whose kept engine's file, written by `kept::write`, names a
   stub that prints the capture `check-ok`'s `stdout.txt` with status 0, and an empty scratch config
   folder D, **When** a committed test runs the built program with C and `check --pictures-dir
   S/pics`, and with D and `check --pictures-dir S/pics --simulate`, **Then** the first answers exit
   0 and exactly `{"engine": {"name": "siril", "version": "1.4.5", "path": X}, "kept": false}`, X
   the stub's whole path, and the kept engine's file has the bytes it had before; and the second
   answers exit 0 and exactly `{"engine": {"name": "simulated", "version": "1", "path": ""}, "kept":
   false}`, and D holds no file.
6. **Given** an empty scratch config folder C and a stub that prints the capture `check-ok`'s
   `stdout.txt` with status 0, **When** a committed test runs the built program with C and each of
   `check`; `check --pictures-dir ""`; `check --pictures-dir S/pics --engine <the stub> --simulate`;
   `check --pictures-dir S/pics`; and `check --pictures-dir S/pics --simulate=nope`, **Then** each
   answers exit 2 and exactly one object, in that order `{"error": "--pictures-dir is required"}`
   twice, `{"error": "--simulate cannot be used with --engine"}`, `{"error": "this program has no
   picture engine: run check --engine PATH"}` and `{"error": "no such simulated look"}`; the stub
   was never started, so it wrote no `args` file; and C holds no file.
7. **Given** a scratch config folder C where `kept::write` kept a stub that prints the capture
   `check-ok`'s `stdout.txt` with status 0, an empty one D, one E whose kept engine's file holds
   `not json`, and `Env`s with `xdg_config_home` C, D and E and one with neither it nor `home`,
   **When** a committed test calls `kept::engine_for` with `Some("")`, `Some("black")` and
   `Some("nope")`, and with `None` under each `Env`, **Then** `Some("")` and `Some("black")` answer
   an engine whose `name()` is `simulated`; `Some("nope")` answers `Err("no such simulated look")`;
   `None` under C answers an engine whose `name()` is `siril` and whose `check` in a new work folder
   answers an id whose `path` is the stub's path; and `None` under D, E and the last `Env` each
   answer `Err("this program has no picture engine: run check --engine PATH")`.
8. **Given** a scratch folder S with no `S/new/pics` and a regular file `S/file`, **When** a
   committed test calls `hold::take` on `S/new/pics` and keeps the answer, calls it again, drops the
   first answer, calls it a third time, and calls `hold::take` on `S/file`, **Then** the first and
   the third answer `Ok`; the second answers `Err("another finished-picture is writing in this
   pictures folder")`; the one on `S/file` answers `Err("the pictures folder cannot be written")`;
   and after each call `S/new/pics` holds only `writing`, an empty file.
9. **Given** a scratch pictures folder P holding `work-1-check/finish.out` and a folder `A` with
   `finishes/1/picture.jpg` and no `picture.json`, while the test holds `hold::take(P)`, that is an
   exclusive `File::try_lock` on `P/writing`, **When** a committed test runs the built program with
   `check --pictures-dir P --simulate`, **Then** it answers exit 2 and exactly `{"error": "another
   finished-picture is writing in this pictures folder"}`, and every file under P has the path,
   length and hash it had before (`support::hash_tree`).
10. **Given** a scratch pictures folder P holding `work-77-check/finish.out`,
    `failed/check/finish.out`, `failed/M42/finish.out` and `notes.txt`; a folder `A` with
    `finishes/1/picture.jpg` and no `picture.json`; a folder `B` with a `picture.json` written by
    `record::write_picture` whose `finishes` list holds one entry, `n` 1, and with `B.jpg`,
    `finishes/1/picture.jpg`, `finishes/2/picture.jpg` and `work-5-2/finish.out`; and a folder `C`
    whose `picture.json` holds `{` and that holds `finishes/4/picture.jpg`, **When** a committed
    test runs the built program with `check --pictures-dir P --simulate`, **Then** it answers exit
    0; `P/work-77-check`, `P/A`, `P/B/finishes/2` and `P/B/work-5-2` no longer exist; and every
    other file is still there with the length and hash it had before (`support::hash_tree`), with
    `writing` added.

### Edge Cases

- **A console that lost power mid-stack**: its run folder has a stack record with no `ended_at`
  and no `stack.fits`. `make --new` gives it the word `no stack`, and it still has its place in
  the newest night.
- **A stack with no stack record**: `make --new` gives it `refused`, `no stack record`.
  `make --stack` takes such a file by hand; its picture says `coverage unknown`.
- **A stack with no target** (Track here): its picture is named by its id.
- **A field few subs covered**: when no part of the field has 90 % of the subs, or the part that
  has is under 1/16 of the stack or under 192 px on its shorter side, the stack is refused: `too
  little of the field is covered`.
- **A stack stored bottom row first, or cut short by a kill**: refused before the engine is
  started; the engine's own messages would not name the file.
- **A small stack**: a picture whose long side is 2,000 px or less is never enlarged; the script
  has no `resample` line for it.
- **A field with no sky**: the picture is made, with `little sky: the object may fill the field`
  or `fall-off deep: the object may fill the field` on its line; `neutral` cannot refuse it.
- **A smooth object that fills the field**: no check sees it; the guide says so (D7).
- **A sky at or near zero**: `sky near zero` on the line when the sky's median, over the three
  colours together, is within three robust deviations of zero or under it. On made-up stacks
  whose sky was brought near zero the engine either ended with an error or made a picture with
  too many pixels at zero in a colour, which fails a hard check; none passed. A real stack with
  its sky near zero in all three colours is untried.
- **The rule's finish fails a hard check**: it is still written, the picture's state is
  `not_accepted`, and it is delivered under the `-not-accepted` name. It can never be accepted.
- **The engine updates itself to another series**: `check` and `make` refuse it
  (`engine_series`) until the captures are recorded again; `finish` runs no gate and records the
  version the engine printed.
- **The engine updates itself to a later 1.4 release**: it still passes the gate; a line the
  reader needs that changed ends as `engine_unreadable`, never as a wrong picture. `check` with
  no flag tries the kept engine again.
- **The engine exits 0 with its success line and nothing done**: `engine_unreadable`.
- **The engine hangs**: killed at its limit, `timed_out`; the work folder is removed.
- **A verb killed part-way**: the next verb removes its work folder, a picture folder with no
  `picture.json`, and a finish folder `picture.json` does not list. `failed/` stays.
- **A second verb at the same time**: refused at once, `another finished-picture is writing in
  this pictures folder`.
- **A ninth finish, or a ninth failed engine call**: refused.
- **The saved stack changed after its picture was made**: a later finish is refused.
- **A part asked near an edge, or of a picture under 1,000 px on a side**: moved inside; a short
  side is taken whole.
- **A delivery folder that syncs**: every delivered file is written under another name and
  renamed, so a sync never takes half a file.
- **A planet, an older night, a run of under 20 subs**: skipped by `make --new` with their own
  words; `--run` takes any of them.
- **A picture id the program keeps for itself** (`failed`, `writing`, or one that starts with
  `work-`: the failed calls' folder, the one writer's file and the work folders it sweeps): refused
  for `--run`, for `--label` and for a run folder of `make --new`, `a picture id may not be failed
  or writing or start with work-`. No console run id can be one: each starts with its date.

## Requirements *(mandatory)*

### Functional Requirements

**The crate, its verbs, its plain types and its test helpers (US1)**

- **FR-001**: The crate `crates/finished-picture` SHALL hold the package `finished-picture`, the
  library `finished_picture` (`src/lib.rs`), the binary `finished-picture` (`src/main.rs`) and one
  test binary, `picture` (`tests/picture/main.rs`, with no `[[test]]` table). Its `Cargo.toml`
  SHALL take `version`, `edition`, `rust-version`, `license` and `repository` from the
  workspace, carry the description "Finished picture: makes a checked, recorded picture from a
  run's saved stack, asking a picture engine (a separate program) for the pixel work.", and hold
  exactly owner approval 5's three `[dependencies]` lines (`clap`, `serde`, `serde_json`) and its
  one `[dev-dependencies]` line (`tempfile`). `Cargo.lock` SHALL gain one package block,
  `finished-picture` 0.1.0 with the dependencies `clap`, `serde`, `serde_json` and `tempfile`,
  and change in nothing else. The root `Cargo.toml` SHALL NOT change.
- **FR-002**: This story SHALL create every source and test module file of the crate that plan.md
  § Project Structure lists, and no other. Each stub SHALL hold one `//!` line naming what the
  file will hold and the story that fills it (`//! The picture engine port (US2).`); a verb's stub
  also holds its `run`, and `src/siril/mod.rs` also holds `pub mod read;`, `pub mod recipe;` and
  `pub mod run;`. `src/lib.rs` SHALL hold a `//!` comment and one `pub mod` line for each of
  `checks`, `choose`, `cli`, `cover`, `deliver`, `engine`, `hold`, `kept`, `new`, `record`,
  `saved`, `simulated`, `siril`, `types` and `verbs`, and set no `missing_docs` lint.
  `tests/picture/main.rs` SHALL hold a `//!` comment, then `mod support;` and `mod paint;`, each
  under `#[allow(dead_code, unused_imports)]`, then one `mod` line for each of `adapter`, `check`,
  `checks`, `choose`, `cover`, `engine_call`, `engine_lines`, `hold`, `make`, `new`, `recipe`,
  `record`, `saved`, `simulated`, `types` and `words`.
- **FR-003**: `src/types.rs` SHALL be the text plan.md § What crosses a story boundary gives it,
  word for word in its items, fields, derives and serde names, with a doc comment on every public
  type and function; `FallOff` SHALL be written `bowl` and `none`, `Kind` `hard` and `warning`,
  and every `Option` that is `None` as `null`.
- **FR-004**: `is_label(text)` SHALL answer true exactly when `text` has at least one character
  and every character is an ASCII letter, an ASCII digit or `-`: the rule every run's id passes
  (US1-S2).
- **FR-005**: `src/cli.rs` SHALL declare `Cli`, `Verb` and the five argument structs with clap's
  derive, with the fields plan.md gives them: every flag and positional optional to the parser
  and every value text (`Option<String>`, `--at` a `Vec<String>`, `--new` and `--all` plain
  switches). Each flag is its field's name with `-` for `_`, except `cut`, whose flag is `--box`;
  `id` and `n` are positionals, in that order; `--at` may be given more than once. `Cli` SHALL
  derive `Debug`; `Verb` `Debug`, `Clone`, `PartialEq` and `Eq`; each argument struct `Debug`,
  `Clone`, `PartialEq`, `Eq` and `Default`.
- **FR-006**: A flag's value that begins with `-` SHALL reach the verb as text (`--strength -5`,
  `--box -8,8,360,240`, `--at -5,7`), and a positional SHALL take a negative number as text
  (`look M42 -1`). `--simulate` SHALL take a look only as `--simulate=LOOK`; plain `--simulate`
  SHALL be `Some("")`.
- **FR-007**: The parser SHALL refuse only an unknown or missing verb, a flag the verb does not
  take, a flag given without its value and a positional too many, each in clap's own words on
  standard error with nothing on standard output, exit status 2. `--help` and `--version` SHALL
  print on standard output and exit 0; `--version` prints `finished-picture 0.1.0` and a line
  feed.
- **FR-008**: `src/verbs/mod.rs` SHALL hold `Env` and `Outcome` as plan.md gives them:
  `Outcome::done` answers exit 0, `Outcome::failed` exit 1, and `Outcome::refused(words)` the
  object `{"error": words}` with exit 2.
- **FR-009**: `src/main.rs` SHALL parse `Cli`, build `Env` once (`now_s` from the system clock as
  Unix seconds; `xdg_config_home` and `home` from `$XDG_CONFIG_HOME` and `$HOME` when each is set
  and not empty), call the verb's `run`, print `outcome.json` on standard output as one line
  ending in a line feed, and exit with `outcome.exit`. No other code of the crate SHALL read the
  system clock.
- **FR-010**: Each verb's stub SHALL be `pub fn run(args: &<Verb>Args, env: &Env) -> Outcome`
  answering `Outcome::refused("this verb is not built yet")` and naming both arguments in
  `let _ = (args, env);`. No scenario of any story pins this answer.
- **FR-011**: `tests/picture/support.rs` SHALL hold the constants and helpers plan.md § What
  crosses a story boundary gives it, as signed there and as US1-S6 and US1-S7 pin them; the test
  stack's header SHALL be exactly the cards `SIMPLE` `T`, `BITPIX` `-32`, `NAXIS` `3`, `NAXIS1`,
  `NAXIS2`, `NAXIS3` `3`, `ROWORDER` `'TOP-DOWN'`, `NSUBS` when given, then `END` and 77 spaces,
  padded with spaces to 2,880 bytes, then zero bytes for the samples padded to a whole 2,880.
- **FR-012**: `support::stack_record_json` SHALL write `format` `finder-stack/1`, `finder`
  `0.1.0`, `id`, `started_at` and `target` (null when `None`), and for a spec with `ended_at`
  also `ended_at`, `ended_reason` `stopped`, `taken` (the placed subs and every dropped one),
  `stacked` (the placed subs), `dropped` (each pair of the spec's `dropped` as a key and its
  count, and no other key), `exposure_s` (the placed subs × `sub_exposure_ms` ÷ 1,000),
  `reference` (`width`, `height`, `exposure_ms`) and `subs`: one entry `frame_id`, `outcome`
  `stacked`, `turn_deg`, `shift_px` for each placed sub, then one entry `frame_id`, `outcome`
  (the reason) for each dropped sub, `frame_id` counting from 1 over all of them.

**The picture engine port and one engine call (US2)**

- **FR-016**: `crates/finished-picture/src/engine.rs` SHALL hold the picture engine port as plan.md
  § What crosses a story boundary gives it: the trait `PictureEngine` (`Send + Sync`; `name`,
  `check`, `finish`), `EngineCheck`, `FinishAsk` with `work_dir` and `failed_dir`, `Finished`,
  `Transcript`, `ErrorWord` and `EngineError`, the four structs each with `#[derive(Debug, Clone,
  PartialEq)]`. No type, field or word of it SHALL name a program.
- **FR-017**: `ErrorWord::as_str` and `ErrorWord::sentence` SHALL answer exactly: `engine_missing`,
  `the picture engine could not be started`; `engine_series`, `the picture engine is not in the
  series this program was made for`; `engine_failed`, `the picture engine stopped with an error`;
  `engine_ended`, `the picture engine was ended from outside`; `engine_wrote_nothing`, `the
  picture engine said it finished but a picture is missing or broken`; `engine_unreadable`, `the
  picture engine said it finished but did not print what was expected`; `timed_out`, `the picture
  engine was stopped at its time limit`. `EngineError::new(word)` SHALL have `step` `None` and an
  empty `detail`, and `message()` SHALL be `word.sentence()`.
- **FR-018**: `FinishAsk::work_dir()` SHALL be `<picture folder>/work-<p>-<n>` and `failed_dir()`
  `<pictures folder>/failed/<picture id>`, worked from `into` alone: the picture folder is
  `into`'s grandparent, `<n>` is `into`'s last part, the picture id is the picture folder's last
  part, the pictures folder is its parent, and p is `std::process::id()`.
- **FR-019**: `crates/finished-picture/src/siril/run.rs` SHALL hold `CHECK_LIMIT` (120 s),
  `FINISH_LIMIT` (900 s), `POLL` (20 ms), `SUCCESS_LINE` (`log: Script execution finished
  successfully.`), `FAILED_LINE` (`log: Script execution failed.`), `Work` (`#[derive(Debug)]`)
  and `Ran` (`#[derive(Debug, Clone, PartialEq)]`), with the signatures plan.md gives them.
- **FR-020**: `Work::new(path)` SHALL make the path's missing parent folders and then the folder
  itself with `std::fs::create_dir`, and SHALL answer `engine_missing` with no step and no detail,
  touching nothing that was there, when the folder already exists or either step fails. `path()`
  SHALL answer the path given. Dropping a `Work` SHALL remove its folder with all it holds,
  however the call ended, ignoring an error.
- **FR-021**: `Work::run(program, script, limit)` SHALL first write into the work folder
  `finish.ssf` (the script, byte for byte) and `settings.ini` (exactly the lines `[core]`,
  `check_updates=false` and `swap_dir=<the work folder>`, each ended by a line feed), and make
  the files `finish.out` and `finish.err` there.
- **FR-022**: It SHALL then start `program` once by `std::process::Command`, with no shell and
  exactly the six arguments `-i`, `<work>/settings.ini`, `-d`, `<work>`, `-s`, `<work>/finish.ssf`
  (`<work>` the work folder's path), its working folder the work folder, standard input
  `Stdio::null()`, standard output to `finish.out`, standard error to `finish.err`, and the
  parent's environment with `LC_ALL=C` and `PIP_NO_INDEX=1` set.
- **FR-023**: It SHALL wait by the loop of plan.md § The engine rules, rule 6: `try_wait`, a sleep
  of `POLL`, and at `limit` a `kill` then a `wait`. No async runtime, no thread and no signal
  handler SHALL be used.
- **FR-024**: It SHALL write `finish.exit` in every ending: the status as a decimal number and a
  line feed when the program ended by itself; `signal` and a line feed when a signal ended it;
  `timed out` and a line feed at the limit; `not started` and a line feed when the program could
  not be started.
- **FR-025**: It SHALL answer `engine_missing` when the program cannot be started, `timed_out` at
  the limit, `engine_ended` for a status of 128 or more or an end by a signal, and
  `engine_failed` for a status from 1 to 127. Only `engine_failed` SHALL carry a step or a detail.
- **FR-026**: For `engine_failed`, `step` SHALL be the text after `log: Running command: ` on the
  last such whole line of `finish.out`, or `None`; `detail` SHALL be the last whole line that
  starts `log: Error in line ` when there is one, else the last three whole lines that start
  `log: ` before the last line equal to `FAILED_LINE`, else the last three such lines of the
  output (fewer when there are fewer), each without its first five characters `log: `.
- **FR-027**: For a status of 0, `run` SHALL answer `Ok(Ran { output })`, `output` being the whole
  of `finish.out` as text, only when a whole line equals `SUCCESS_LINE` and no whole line equals
  `FAILED_LINE`; else `engine_unreadable` with no step and no detail. A whole line is one ended by
  a line feed: text after the last line feed SHALL never be read. No other line of the output is
  judged by `run`.
- **FR-028**: `Work::keep(dir)` SHALL make `dir` with its parents when missing, copy the work
  folder's `finish.ssf`, `finish.out` and `finish.exit` into it, replacing files of those names,
  copy nothing else, and answer the `Transcript` of the three copies' paths.
- **FR-029**: `crates/finished-picture/tests/picture/engine_call.rs` SHALL hold `Stub` and
  `stub_engine` as plan.md gives them. `stub_engine(dir, stub)` SHALL make `dir`, write there the
  text to print as `reply.out`, each of `files` as `files/<name>`, and the program `stub`, a
  `#!/bin/sh` script with the permissions 0o700, and answer the program's path. Started as the
  engine is, the program SHALL write into `dir`: `pid` (its process id, first, when `sleep_s` is
  over 0), `args` (its arguments, one a line), `env`, `cwd` (`pwd -P`), `stdin` (`closed` when
  standard input gives end of file at once, else `open`), `script.ssf` and `settings.ini` (copies
  of the files after `-s` and `-i`) and `found` (a line for each name in the folder after `-d`, in
  byte order, a symbolic link as `<name> -> <its target>`); then sleep `sleep_s` seconds; write
  each of `files` into that folder with `cat`, so through a link of that name; print `reply.out`;
  and end with `status`, or kill itself with `KILL` when `kill_self` is true.
- **FR-030**: `crates/finished-picture/README.md` SHALL say what the picture program is (it makes a
  finished picture from an imaging run's saved stack, on a machine away from the telescope, and is
  never run on the console machine while an imaging run is taking subs), name the five verbs with
  one line each, and hold the engine and licence paragraph whose three sentences US2-S12 gives word
  for word.

**The checks on the saved pictures (US3)**

- **FR-031**: `finished_picture::checks::decode(path)` SHALL read the whole file and decode it as
  a JPEG into an `Rgb`: its `size`, and three bytes a pixel (red, green, blue), row by row from
  the top. It SHALL answer `Err` with a text that holds the path when the file cannot be read or
  is not a JPEG it can decode whole. `encode(rgb, quality, path)` SHALL save the picture as a
  JPEG of three colours at that quality (1 to 100) with the `image` crate's encoder, and answer
  `Err` with the reason when it cannot.
- **FR-032**: `SMALL_LONG_SIDE` SHALL be 2000. `small_size(full)` SHALL answer `full` when its
  long side is 2,000 or less; else 2,000 on the long side and the short side × 2,000 ÷ the long
  side, rounded to the nearest whole number (a half away from zero), on the other. The long side
  is the width when the width is at least the height. `is_small_of(full, got)` SHALL be true
  exactly when `got`'s side on the long side's axis equals `small_size(full)`'s and its other
  side is within 1 of `small_size(full)`'s.
- **FR-033**: `check(input)` SHALL first decode `input.picture`, `input.small` and `input.area`
  (`picture.jpg`, `small.jpg` and `area.jpg`), in that order, and answer the first decode's
  `Err` as it is. It SHALL read no other file and write none. Otherwise it SHALL answer a
  `Checked` with exactly seventeen verdicts, in this order: `size`, `covered`, `black`, `toned`,
  `zero_colour`, `zero_colour_jpeg`, `white`, `sky`, `neutral`, `coverage_unknown`,
  `colour_lost`, `corners`, `little_sky`, `fall_off_deep`, `cores_clipped`, `sky_near_zero`,
  `strength_at_cap`. The first eight SHALL be of kind `hard`, `neutral` of the kind FR-040
  gives, the last eight of kind `warning`. `passed` SHALL be true exactly when no verdict of
  kind `hard` has `ok` false. A verdict's `words` SHALL be empty when `ok` is true, and the
  words FR-036 to FR-042 give when it is false.
- **FR-034**: The box's size SHALL be `asked.cut`'s width and height when there is a cut, else
  `asked.area`'s. The sky asked SHALL be `asked.tone.sky_hundredths` ÷ 100, or
  `SKY_DEFAULT_HUNDREDTHS` (12) ÷ 100 when there is no sky pick; the level asked SHALL be
  255 × the sky asked (30.6 at 0.12, 51.0 at 0.20).
- **FR-035**: Tiles SHALL be cut on the decoded `area.jpg`, w wide and h high: side
  T = min(`TILE_MAX_PX` 128, floor(the shorter side ÷ `TILES_ON_SHORT_SIDE` 12)), and at least 1;
  nx = round(w ÷ T) and ny = round(h ÷ T), a half away from zero; tile (i, j), i from 0 and j
  from 0, holds the columns from floor(i × w ÷ nx) up to floor((i + 1) × w ÷ nx), that one left
  out, and the rows from floor(j × h ÷ ny) up to floor((j + 1) × h ÷ ny), likewise. A tile's
  median of a colour is over its pixels; the median of an even count SHALL be the mean of the
  two middle values. A tile's brightness SHALL be the mean of its three colour medians. The dark
  tiles SHALL be the ceil(n ÷ 4) tiles of least brightness, n the number of tiles, a tie going
  to the tile earlier in row order (rows from the top, each row from the left). A colour's dark
  level SHALL be the median of that colour's tile medians over the dark tiles; its middle level
  the same over all tiles. A corner box SHALL be the T × T square at each of `area.jpg`'s four
  corners, read by its three colour medians.
- **FR-036**: `size` SHALL be at `ok` false when `picture.jpg` is not the box's size exactly, or
  `is_small_of(the box's size, small.jpg's size)` is false, or `is_small_of(asked.area's size,
  area.jpg's size)` is false; its `words` SHALL be `a saved picture is not the size asked`; it
  has no `value` and no `limit`.
- **FR-037**: `covered` SHALL be at `ok` false when `measures.covered` is false, with the `words`
  `part of the measured area holds no data` and no `value` or `limit`. `zero_colour` SHALL have
  `value` `measures.zero_colour` and `limit` `ZERO_COLOUR_MAX` (0.03), be at `ok` false when the
  value is over the limit, and say `too many pixels lost a colour`.
- **FR-038**: On the decoded `picture.jpg`, a pixel's brightest colour being the largest of its
  three bytes and a share being a count ÷ the picture's pixels: `black` SHALL have `value` the
  share of pixels whose brightest colour is at most `BLACK_LEVEL` (2) and `limit`
  `BLACK_MAX_SHARE` (0.02), at `ok` false when over (`too much of the picture is black`);
  `zero_colour_jpeg` the share of pixels with at least one colour at 0 and `limit`
  `ZERO_COLOUR_MAX` (0.03), at `ok` false when over (`too many pixels lost a colour`); `white`
  the share whose brightest colour is at least `WHITE_LEVEL` (253) and `limit`
  `WHITE_MAX_SHARE` (0.005), at `ok` false when over (`too much of the picture is burnt white`).
- **FR-039**: `toned` SHALL have `value` the largest of the three middle levels and `limit`
  `TONED_SHARE` (0.75) × the level asked, at `ok` false when the value is under the limit (`the
  picture has no tone`). `sky` SHALL have `value` the largest of the three dark levels less the
  level asked and `limit` `SKY_OVER_MAX` (8.0), at `ok` false when the value is over the limit
  (`the sky is too bright`).
- **FR-040**: `neutral` SHALL have `value` the larger of |red's dark level − green's| and
  |blue's dark level − green's|, `limit` `NEUTRAL_MAX_BOWL` (8.0) when `asked.fall_off` is
  `bowl` and `NEUTRAL_MAX_NONE` (12.0) when it is `none`, and be at `ok` false when the value is
  over the limit. It SHALL be of kind `hard`, saying `the sky is not neutral`, when
  `measures.sky_share` is at least `SKY_SHARE_MIN` (0.5), and of kind `warning`, saying `dark
  parts not neutral`, when it is under.
- **FR-041**: `corners` SHALL have `value` the level asked less the smallest colour median of the
  four corner boxes and `limit` `CORNER_WARN` (26.0), whatever sky is asked, be at `ok` false
  when the value is over the limit, and say `corner <v> under`, v the value rounded to a whole
  number (a half away from zero) with no decimals (`corner 31 under` for 30.6).
- **FR-042**: The other warnings SHALL read the input alone. `coverage_unknown`: at `ok` false
  when `coverage_known` is false (`coverage unknown`), no `value` or `limit`. `colour_lost`:
  `value` `measures.zero_colour`, `limit` `ZERO_COLOUR_WARN` (0.01), at `ok` false when the
  value is at least the limit, saying `<p> % of pixels lost a colour` with p the value × 100
  printed with one decimal (`1.4 % of pixels lost a colour`). `little_sky`: `value`
  `measures.sky_share`, `limit` 0.5, at `ok` false when under (`little sky: the object may fill
  the field`). `fall_off_deep`: `value` `measures.fall_off_depth` (none when it is none),
  `limit` `FALL_OFF_DEEP` (0.5), at `ok` false only when the value is there and over the limit
  (`fall-off deep: the object may fill the field`). `cores_clipped`: `value` `measures.clipped`,
  `limit` `CLIPPED_WARN` (0.00005), at `ok` false when the value is at least the limit (`cores
  clipped`). `sky_near_zero`: at `ok` false when `measures.sky_near_zero` is true (`sky near
  zero`), no `value` or `limit`. `strength_at_cap`: `value` `measures.strength`, no `limit`, at
  `ok` false when `asked.tone.strength` is none and the value is at least 2,999.5 or at most
  50.5 (`strength at cap`).
- **FR-043**: `checks.rs` SHALL make public, with doc comments, these constants and no other
  limit: `SMALL_LONG_SIDE: u32 = 2000`, `BLACK_LEVEL: u8 = 2`, `BLACK_MAX_SHARE: f64 = 0.02`,
  `TONED_SHARE: f64 = 0.75`, `ZERO_COLOUR_MAX: f64 = 0.03`, `ZERO_COLOUR_WARN: f64 = 0.01`,
  `WHITE_LEVEL: u8 = 253`, `WHITE_MAX_SHARE: f64 = 0.005`, `SKY_OVER_MAX: f64 = 8.0`,
  `NEUTRAL_MAX_BOWL: f64 = 8.0`, `NEUTRAL_MAX_NONE: f64 = 12.0`, `SKY_SHARE_MIN: f64 = 0.5`,
  `CORNER_WARN: f64 = 26.0`, `FALL_OFF_DEEP: f64 = 0.5`, `CLIPPED_WARN: f64 = 0.00005`,
  `TILE_MAX_PX: u32 = 128`, `TILES_ON_SHORT_SIDE: u32 = 12`, `SKY_DEFAULT_HUNDREDTHS: u8 = 12`.
- **FR-044**: `crates/finished-picture/Cargo.toml` SHALL gain one line under `[dependencies]`,
  after `clap`:
  `image = { version = "0.25.1", default-features = false, features = ["jpeg"] }`.
  `Cargo.lock` SHALL gain the name `image` in the `finished-picture` package's dependency list
  and change nothing else (image 0.25.10 is locked already). Only `checks.rs` uses `image`.
- **FR-045**: The test painter, `crates/finished-picture/tests/picture/paint.rs`, SHALL hold
  `painted(size, ground, blocks) -> Rgb`, every pixel at `ground` and then each block (x, y,
  width, height, rgb) painted over it in order, cut at the picture's edge; and `save(path, size,
  ground, blocks)`, which saves `painted`'s picture with `checks::encode` at quality 95.

**The measured area and a picked box's bounds (US4)**

- **FR-046**: `finished_picture::cover` SHALL hold `CELL_PX` = 16, `COVER_SHARE` = 0.9,
  `MARGIN_PX` = 8, `MIN_AREA_SHARE` = 0.0625 (1/16), `MIN_AREA_SHORT_SIDE_PX` = 192 and
  `SHAPE_TOLERANCE` = 0.02, and `CoverRefusal`, whose `words()` SHALL answer exactly:
  `TooLittle`, `too little of the field is covered`;
  `Outside`, `the box must lie inside the measured area`;
  `Shape`, `the box must have the stack's shape within 2 %`;
  `TooSmall`, `the box must be at least 1/16 of the stack's area`.
- **FR-047**: For a stack of W × H the cover map SHALL be its whole cells of 16 px: W ÷ 16
  columns and H ÷ 16 rows, each rounded down. Cell (i, j) is centred at X = (i + 0.5) × 16,
  Y = (j + 0.5) × 16. A part of the stack in no whole cell lies outside every measured area.
- **FR-048**: A sub placed at rotation θ (`rotation_deg`, degrees) and shift [sx, sy]
  (`shift_px`) SHALL reach a cell when, with dx = X − (W ÷ 2 + sx) and dy = Y − (H ÷ 2 + sy),
  u = cos θ × dx − sin θ × dy + W ÷ 2 lies from 0 to W and v = sin θ × dx + cos θ × dy + H ÷ 2
  lies from 0 to H, both ends included, worked in `f64`. This is where the console put the sub:
  its placing map takes a point p of the reference sub's grid to `m·p + t` in the sub, `turn_deg`
  is that map's rotation and `shift_px` is where the sub's centre falls on the grid less the
  grid's centre.
- **FR-049**: A cell SHALL be kept when 10 × the number of subs that reach it is at least 9 × the
  number of subs placed, in whole numbers (at least 90 % of the stacked subs). With no sub placed
  no cell is kept.
- **FR-050**: The block SHALL be found so: for bw from the number of columns down to 1, bh is
  bw × H ÷ W rounded half away from zero (`f64::round`), skipped when bh is 0 or more than the
  number of rows; the first bw for which some block of bw × bh cells is kept in every cell wins.
  Of the places that block fits, the one whose top-left cell (x0, y0) is nearest the point
  ((columns − bw) ÷ 2, (rows − bh) ÷ 2), by squared distance in cells, is taken; between places
  equally near, the one with the smallest y0, then the smallest x0.
- **FR-051**: `measured_area(stack, Some(placed))` SHALL answer that block less 8 px a side:
  `Area { x: 16 × x0 + 8, y: 16 × y0 + 8, width: 16 × bw − 16, height: 16 × bh − 16 }`.
  `measured_area(stack, None)` SHALL answer the whole stack less 8 px a side:
  `Area { x: 8, y: 8, width: W − 16, height: H − 16 }`.
- **FR-052**: Either way it SHALL answer `Err(CoverRefusal::TooLittle)` when no block is found,
  when the area's shorter side is under 192 px, when 16 × its width × its height is under W × H
  (under 1/16 of the stack), or when the stack is under 16 px on a side.
- **FR-053**: `check_cut(stack, area, cut)` SHALL try three bounds in this order and answer the
  first that fails: `Outside` unless the cut lies inside `area` (`cut.x ≥ area.x`,
  `cut.y ≥ area.y`, `cut.x + cut.width ≤ area.x + area.width` and
  `cut.y + cut.height ≤ area.y + area.height`); `Shape` unless
  50 × |cut.width × H − W × cut.height| ≤ W × cut.height, in whole numbers (its width ÷ height
  within 2 % of W ÷ H); `TooSmall` unless 16 × cut.width × cut.height ≥ W × H. When all three
  hold it SHALL answer `Ok(())`.
- **FR-054**: Both functions SHALL be pure: no file, no clock and no engine; every product and
  sum of FR-049, FR-052 and FR-053 in `u64` or `i64`, so none overflows.

**The engine's printed lines (US5)**

- **FR-061**: `finished_picture::siril::read::read(output: &str) -> Vec<Block>` SHALL read only
  whole lines: the output is split at each line feed, the text after the last line feed (a torn
  line, or the empty text after a final line feed) is never read, and a line is read only when its
  first five characters are `log: `. It SHALL never fail or panic; an empty output SHALL give an
  empty list. Blocks SHALL come in the order of the lines that give them.
- **FR-062**: `Block` SHALL be the enum plan.md § What crosses a story boundary gives (`Version`,
  `Normalised`, `Read`, `Saved`, `Running`, `Figure`, `MissingFigure`, `ErrorLine`, `Succeeded`,
  `Failed`), deriving `Debug, Clone, PartialEq`. `crates/finished-picture/src/siril/read.rs` SHALL
  use only `crate::types::{Figure, Size}` and the standard library: no name from `engine.rs` or
  `siril/run.rs`, because US5 does not come after US2. It SHALL hold the two end lines as its own
  private text.
- **FR-063**: A line that starts with `log: Welcome to siril ` SHALL give `Version` with the text
  after that start up to the next space or the end of the line (`1.4.5` from `log: Welcome to siril
  1.4.5 for linux (x86_64) - CLI`). A line equal to `log: Normalizing input data to our float range
  [0, 1]` SHALL give `Normalised`.
- **FR-064**: A line that starts with `log: Reading FITS: file ` SHALL give `Read` when the rest
  splits, from the right at `, `, into exactly four parts `<file>`, `<n> layer(s)`, `<W>x<H> pixels`
  and `<bits> bits`, with n, W, H and bits whole numbers (`u32`). A line that starts with `log:
  Saving JPG: file ` SHALL give `Saved` when its rest splits so into `<file>`, `quality=<q>%`,
  `<n> layer(s)` and `<W>x<H> pixels`, with q, n, W and H whole numbers. `bits` and `quality`
  SHALL be kept in the block. `file` SHALL be the part of `<file>` after its last `/`, or all of
  it when it has none. A `Reading FITS` or `Saving JPG` line of any other form, and every `Saving
  FITS` line, SHALL give no block.
- **FR-065**: A line that starts with `log: Running command: ` SHALL give `Running` with the rest of
  the line. A line that starts with `log: Error in line ` SHALL give `ErrorLine` with the whole line
  less its first five characters. A line equal to `log: Script execution finished successfully.`
  SHALL give `Succeeded`, and one equal to `log: Script execution failed.` SHALL give `Failed`.
- **FR-066**: A line that starts with `log: # FIGURE ` SHALL open a label named by the rest of the
  line, and give no block itself. An open label SHALL close at the first of: the first later line
  that starts with `log: B&W layer: ` (its layer line), the next label line, an end line of FR-065,
  or the end of the output.
- **FR-067**: A label closed by its layer line SHALL give, at that line, `Figure { name, mean,
  median, min, max, mad }` when the layer line's rest, split at `, ` into `Key: value` parts, holds
  `Mean`, `Median`, `Min` and `Max`, each read by `str::parse::<f64>` as printed (a leading `-` is
  taken; `nan` and `-nan` give a NaN); `mad` SHALL be `Some` of its `MAD` part when the line has one
  and `None` when not. When one of those four is missing, or any of the five is not a number (as in
  a torn line), it SHALL give `MissingFigure(name)` there instead. `Sigma`, `bgnoise`, `avgDev` and
  `sqrt(BWMV)` SHALL never be read.
- **FR-068**: A label closed in any other way SHALL give `MissingFigure(name)`, placed just before
  the block of the line that closed it, or last when the output ended. A `B&W layer:` line with no
  open label SHALL give no block, and so SHALL a comment line that is not a label (`log: #
  finished-picture recipe r1`), a line about the engine's Python module, a `Statistics computation
  failed` line, and every other `log: ` line FR-063 to FR-067 do not name.
- **FR-069**: The committed captures SHALL stay clean, held by a test in
  `crates/finished-picture/tests/picture/engine_lines.rs`: the case folders under
  `fixtures/finished-picture/siril/` are exactly the cases of its `captures.json`, each with a
  `stdout.txt` and an `exit-code.txt` that holds the index's status and a line feed; every
  `stdout.txt` line starts with `log: `, holds neither `execution time`, `threads` nor `logical
  processors` in any case of letters, and holds `/` only in words that start with `WORK/` once a
  leading `'`, `"` or `[` is dropped; and no file in the folder holds `/home/` or `/Users/`.

**Recipe `r1` as one script, and its figures as measures (US6)**

- **FR-076**: `crates/finished-picture/src/siril/recipe.rs` SHALL hold `ID` (`r1`), `FIRST_LINE` (`#
  finished-picture recipe r1`), `script`, `figure_names`, `check_script`, `Unreadable` and
  `measures` with the signatures plan.md § What crosses a story boundary gives, and the private
  constants `COUNTS` (65535.0), `SKY_NEAR_ZERO_SIGMAS` (4.4478) and `MAXDIM` (2000). It SHALL use
  only `crate::types` and the standard library.
- **FR-077**: `script(asked)` with `fall_off` `Bowl`, no `cut` and no tone pick SHALL be the 103
  lines of the rule's finish in plan.md § Recipe `r1`, which is the committed capture `finish-ok`'s
  script with line 7 `crop X Y W H` from `asked.area`, each line ending in a line feed. Every number
  in it SHALL be printed by the program from a whole number. `script` SHALL check no bound (US12
  does), never panic for any `Asked`, and write no path, no quoted file name, no text from a caller
  and no number the engine printed.
- **FR-078**: With `fall_off` `FallOff::None`, `script` SHALL write the one line `load c` in place
  of the 22 lines from the first `pm "$c_g$ + $c_b$"` to the second `pm "$c$ / max($m3$ / max($m3$),
  0.5)"`, the two `fall_off` label lines among them.
- **FR-079**: With `strength` `Some(n)`, `script` SHALL write `pm "$s0$ * 0 + N"`, N the whole
  number n with no decimals, in place of `pm "min(3000, max(50, 1 / $s0$))"`.
- **FR-080**: With `sky_hundredths` `Some(h)`, `script` SHALL write `pm "A * $s$ / (B * $s$ + S)"`
  in place of `pm "0.88 * $s$ / (0.76 * $s$ + 0.12)"`, with S from h, A from 100 − h and B from 100
  − 2 × h hundredths (each worked with `u32::saturating_sub`), every one of them written by the
  two-decimal formatter `{n / 100}.{n % 100:02}` (4 gives `0.04`, 125 gives `1.25`). `Some(12)`
  SHALL give the rule's own line.
- **FR-081**: With `colour_hundredths` `Some(c)`, `script` SHALL write after `save i` the six lines
  `pm "max(D * $v_r$ - C * $i$, 0)"`, `save w_r`, `pm "max(D * $v_g$ - C * $i$, 0)"`, `save w_g`,
  `pm "max(D * $v_b$ - C * $i$, 0)"`, `save w_b`, with D from 100 + c and C from c by the same
  formatter, and SHALL write `$w_r$`, `$w_g$`, `$w_b$` for `$v_r$`, `$v_g$`, `$v_b$` in exactly four
  lines: `pm "$g$ / max(1, $g$ * max($v_r$, max($v_g$, $v_b$)))"`, `pm "$v_r$ * $h$"`, `pm "$v_g$ *
  $h$"` and `pm "$v_b$ * $h$"`. `Some(0)` SHALL write them too, with `1.00` and `0.00`.
- **FR-082**: With `cut` `Some(b)`, `script` SHALL write `crop BX BY BW BH` directly after the
  second `load fin`, BX being b.x − area.x, BY b.y − area.y (rows counted from the top, as given),
  BW b.width and BH b.height. A `cut` equal to the area, and `cut` `None`, SHALL write no such
  line (run 2: the whole area as a box gave the rule's bytes).
- **FR-083**: `script` SHALL leave out the `resample -maxdim=2000` line before `savejpg area 92`
  when the area's longer side is 2,000 or less, and the one before `savejpg small 92` when the
  longer side of the `cut` (of the area when there is no `cut`) is 2,000 or less. Picks SHALL
  combine, each changing only its own lines.
- **FR-084**: `figure_names(asked)` SHALL answer `covered`, `clipped`, `fall_off_1`, `fall_off_2`,
  `sky`, `zero_skip`, `sky_share`, `black`, `sky_height`, `strength`, `midtone`, `zero_colour` with
  `FallOff::Bowl`, and the same less the two `fall_off` names with `FallOff::None`. They SHALL be
  the names of the script's `# FIGURE <name>` lines, in order, each line directly before its `stat`
  (`stat main` for `sky`); the second `stat main` line of the script SHALL have no label.
  `check_script()` SHALL answer the three lines `requires 1.4.0`, `set32bits` and `setext fit`, each
  with its line feed, and no comment line.
- **FR-085**: `measures(printed, asked, stack)` SHALL take each figure that `figure_names(asked)`
  names from `printed.figures` by its name (the first one of that name) and SHALL answer: `covered`
  true exactly when the `covered` figure's max is 65535.0; `clipped` its mean ÷ 65535 − 1;
  `sky_share` 2 × its mean ÷ 65535 − 1; `zero_colour` its mean ÷ 65535 − 1; `strength` and `midtone`
  their mean ÷ 65535; `black` and `sky_height` their mean as printed; `sky_near_zero` true when
  `sky`'s median is under 4.4478 × its mad.
- **FR-086**: `fall_off_depth` SHALL be `None` with `FallOff::None`, and otherwise `Some((1 −
  lowest) × half² ÷ far²)`, with lowest = (min ÷ max of `fall_off_1`) × (min ÷ max of `fall_off_2`),
  half² = (stack width ÷ 2)² + (stack height ÷ 2)², and far² the largest, over the area's corners
  (x, y), (x + width, y), (x, y + height) and (x + width, y + height), of (corner x − stack width ÷
  2)² + (corner y − stack height ÷ 2)², all in `f64`.
- **FR-087**: `measures` SHALL answer `Err(Unreadable(words))`, taking the figures in the order of
  `figure_names(asked)`, testing each figure in the order below, and answering the first fault it
  finds, with these words, `<name>` being the figure's name: `the figure <name> was not printed`
  when it is not in `printed.figures`; `the figure sky printed no MAD` when `sky`'s mad is `None`;
  `the figure <name> printed a number that is not finite` when its mean, median, min or max, or its
  mad when it has one, is not finite (a figure is kept in `recipe.json`, which cannot hold a NaN);
  `the figure zero_skip did not print a Mean of 131070.0` when its mean is not exactly 131070.0; and
  `the figure <name> printed a Max that is not over 0` for a `fall_off` figure whose max is 0 or
  less.
- **FR-088**: `measures` SHALL take every other number as printed: a number under zero is no fault
  (a `black` mean of `-78.0` is `black` `-78.0`; a `sky` median under zero sets `sky_near_zero`; a
  `fall_off` min under zero gives a depth over 1), and, but for FR-087's test of every number for a
  finite value, it SHALL read no number its rules do not name and no figure `figure_names` does not
  give.

**The simulated picture engine (US7)**

- **FR-091**: `finished_picture::simulated::Simulated::new(look)` SHALL answer the simulated
  engine for `""` (the plain painter) and for each name in `LOOKS`, and
  `Err("no such simulated look")` for any other text. `LOOKS` SHALL be, in this order: `black`,
  `burnt`, `cast`, `untoned`, `short`, `uncovered`, `zero_colour`, `little_sky`,
  `sky_near_zero`, `not_normalised`, `engine_missing`, `engine_series`, `engine_failed`,
  `engine_ended`, `engine_wrote_nothing`, `engine_unreadable`, `timed_out`; the last seven are
  the seven error words as `ErrorWord::as_str` spells them.
- **FR-092**: `Simulated` SHALL implement `finished_picture::engine::PictureEngine`, `name()`
  being `simulated`. Its `check(work)` SHALL answer `Ok` with the id name `simulated`, version
  `1` and path `""` for every look, and SHALL make, read and write nothing, not even the folder
  `work`. No call of it starts a program, opens the stack or reads the clock.
- **FR-093**: Its `finish(ask)`, for every look but the seven error words, SHALL write into
  `ask.into` (which the caller made) exactly six files: `picture.jpg` at the box's size
  (`ask.asked.cut`'s, else `ask.asked.area`'s) saved with `checks::encode` at quality 95;
  `small.jpg` at `checks::small_size` of the box's size and `area.jpg` at `small_size` of
  `ask.asked.area`'s size, each at quality 92; `finish.ssf` holding `# simulated engine` and a
  line feed; an empty `finish.out`; and `finish.exit` holding `0` and a line feed. It SHALL write
  nothing else anywhere, and answer `Finished` with those six paths (`picture`, `small`,
  `area_small`, and the `transcript`'s `script`, `output` and `exit`), its `Printed` and its
  `Measures`.
- **FR-094**: The plain painter SHALL paint each of the three pictures at its own size, w × h:
  every pixel at (s, s, s), s = round(255 × the sky asked), a half away from zero, the sky asked
  being `sky_hundredths` ÷ 100, or 0.12 (s is 31 by the rule, 10 at 4 hundredths, 26 at 10, 51
  at 20); then one square block of side floor(min(w, h) ÷ 8), its top left at
  (floor((w − side) ÷ 2), floor((h − side) ÷ 2)), with green and blue at
  g = min(200, 60 + floor(strength ÷ 20)), strength being the picked one or 500, and red at
  min(240, g + the colour hundredths, 0 when none) (85, 85, 85 by the rule). The same ask SHALL
  give the same bytes every time.
- **FR-095**: Its `Measures` SHALL be `covered` true, `clipped` 0, `zero_colour` 0.005,
  `sky_share` 0.8, `fall_off_depth` 0.25 when `ask.asked.fall_off` is `bowl` and none when it is
  `none`, `sky_near_zero` false, `strength` the picked strength or 500, `midtone` 0.5, `black`
  100 and `sky_height` 131. Its `Printed` SHALL be `engine_version` `1`, `normalised` true and
  no figure.
- **FR-096**: Each painted look SHALL change the plain painter on all three pictures, after the
  plain block, unless said: `black` paints a block floor(w ÷ 2) wide and floor(h ÷ 5) high,
  placed at the centre as the plain block is, at (0, 0, 0), a tenth of the picture; `burnt` one
  floor(w ÷ 2) × floor(h ÷ 10) at (255, 255, 255), a twentieth; `cast` sets every pixel's blue
  to max(0, its green − 15); `untoned` sets every byte to round(its plain value ÷ 3), a half
  away from zero (10 at the rule's sky); `short` paints `picture.jpg` alone one pixel narrower
  than the box and changes nothing else.
- **FR-097**: Each measure look SHALL paint as the plain painter does and change one answer:
  `uncovered` `covered` false; `zero_colour` `zero_colour` 0.05; `little_sky` `sky_share` 0.3;
  `sky_near_zero` `sky_near_zero` true; `not_normalised` `Printed.normalised` false.
- **FR-098**: With one of the seven error words as its look, `finish` SHALL write nothing into
  `ask.into`; SHALL write into `ask.failed_dir()`, made when missing, `finish.ssf` holding
  `# simulated engine` and a line feed, an empty `finish.out` and `finish.exit` holding `1` and a
  line feed, each replacing the file of that name there; and SHALL answer
  `Err(EngineError::new(word))` for that word, with no step and no detail.
- **FR-099**: What later stories rely on SHALL hold: the plain painter's three pictures, with its
  `Measures` and `coverage_known` true, pass `checks::check` with every verdict at `ok` true, at
  the rule and at each end of every pick's bounds (sky 4 and 20, strength 50 and 3,000, colour
  80, a cut, fall-off `none`); `black` fails the hard checks `black` then `zero_colour_jpeg`;
  `burnt` `white`; `cast` `neutral`, with either fall-off; `untoned` `toned`; `short` `size`;
  `uncovered` `covered`; `zero_colour` `zero_colour`, with the warning `5.0 % of pixels lost a
  colour`; `little_sky` only the warning `little sky: the object may fill the field`;
  `sky_near_zero` only the warning `sky near zero`.

**The Siril adapter (US8)**

- **FR-106**: `crates/finished-picture/src/siril/mod.rs` SHALL keep its three `pub mod` lines and
  hold `Siril` (`#[derive(Debug, Clone)]`): `Siril::new(program)` keeps the program's path with the
  limits `CHECK_LIMIT` and `FINISH_LIMIT`, `with_limits(check, finish)` replaces both, and its
  `PictureEngine::name()` is `siril`.
- **FR-107**: `SERIES_MIN` SHALL be `(1, 4, 5)`, a `(u32, u32, u32)`, and `in_series(version)` SHALL
  be true only for a text of exactly three parts joined by `.`, each one or more ASCII digits, the
  first 1, the second 4 and the third 5 or more.
- **FR-108**: `Siril::check(work)` SHALL make `Work::new(work)`, run `recipe::check_script()` in it
  with the check limit, and answer `EngineCheck` with the id name `siril`, the text of the first
  `Version` block that `read::read` finds in the output, and the program's path as text, when that
  version is `in_series`.
- **FR-109**: A check whose output has no `Version` block, or one not `in_series`, SHALL answer
  `engine_series` with no step and, as its detail, the output's last whole line that starts `log:
  Welcome to siril ` without `log: `, or no detail when there is none.
- **FR-110**: In both calls an `engine_failed` whose `step` is `requires` SHALL be answered as
  `engine_series` with the same step and detail; every other error of `Work::run` SHALL pass as it
  is.
- **FR-111**: A check that fails after its work folder was made SHALL keep the call's files with
  `Work::keep` in `failed/check` beside the work folder (the work folder's parent joined with
  `failed/check`); a check that passes SHALL keep nothing.
- **FR-112**: `Siril::finish(ask)` SHALL make `Work::new(ask.work_dir())`, put in it `stack.fits`, a
  symbolic link to `ask.stack` (a copy where a link cannot be made; no scenario pins the copy), read
  the stack's byte count, and run `recipe::script(&ask.asked)` with the finish limit. A failure
  before `Work::run` is called, a stack with no byte count among them, SHALL answer `engine_missing`
  with no step and no detail and keep nothing.
- **FR-113**: The public `read_finish(output, ask) -> Result<(Printed, Measures), EngineError>`
  SHALL answer `engine_unreadable` with no step and no detail unless all of these hold in the blocks
  of `read::read(output)`: a `Version` block, whose text is `engine_version`; exactly one `Read`
  block whose file is `stack.fits`, with 3 layers, 32 bits and the size `ask.stack_size`; for each
  of `area.jpg`, `picture.jpg` and `small.jpg` exactly one `Saved` block, with 3 layers and the
  quality the script asked (92, 95 and 92), the size of `picture.jpg` exactly the box's
  (`ask.asked.cut`'s, else `ask.asked.area`'s), `small.jpg`'s `checks::is_small_of` the box and
  `area.jpg`'s `is_small_of` the area; no `MissingFigure`; and the names of the `Figure` blocks, in
  order, exactly `recipe::figure_names(&ask.asked)`. Other `Read` and `Saved` blocks SHALL NOT be
  looked at. `normalised` SHALL be whether a `Normalised` block came, and `figures` the `Figure`
  blocks in order.
- **FR-114**: `read_finish` SHALL then answer `recipe::measures(&printed, &ask.asked,
  ask.stack_size)`; an `Unreadable(sentence)` SHALL be `engine_unreadable` with no step and the
  detail `[sentence]`.
- **FR-115**: After `read_finish` passes, each of the three pictures SHALL be in the work folder,
  start with the bytes `FF D8`, end with the bytes `FF D9`, decode whole by `checks::decode`, and
  have its size: `picture.jpg` the box's exactly, `small.jpg` and `area.jpg` by `is_small_of` of the
  box and of the area; else the answer SHALL be `engine_wrote_nothing` with no step and no detail.
- **FR-116**: Then the stack's byte count SHALL be read again, and a count that differs, or none,
  SHALL be `engine_wrote_nothing`.
- **FR-117**: Only then SHALL the three pictures be renamed into `ask.into` and
  `work.keep(&ask.into)` called; `finish` SHALL answer `Finished` with `picture`, `small` and
  `area_small` the three paths in `ask.into`, the `printed` and `measures` of `read_finish`, and the
  `transcript` of `keep`.
- **FR-118**: On any error once `Work::run` has been called (a program that cannot be started among
  them), `finish` SHALL keep the call's files with `work.keep(&ask.failed_dir())` and leave
  `ask.into` empty; the work folder SHALL be gone after either call, however it ended.
- **FR-119**: `finish` SHALL NOT run the series gate. Neither call SHALL read standard error, put a
  number read from the output into a script, or take a program's path from anywhere but
  `Siril::new`.

**The records, the line and the delivery (US9)**

- **FR-121**: `crates/finished-picture/src/record.rs` SHALL hold `PICTURE_FORMAT`
  (`finished-picture/1`), `RECIPE_FORMAT` (`finished-picture-recipe/1`), `CHECKS_FORMAT`
  (`finished-picture-checks/1`), and `SourceKind`, `By`, `State`, `Source`, `Measured`,
  `FinishEntry`, `PictureRecord` and `RecipeRecord` with exactly the fields and order of plan.md
  § What crosses a story boundary, each deriving `Debug, Clone, PartialEq, Serialize,
  Deserialize`, the three enums written in JSON as `run`, `stack`, `file`; `rule`, `pick`; and
  `accepted`, `not_accepted`.
- **FR-122**: `record::utc(seconds)` SHALL answer `YYYY-MM-DDTHH:MM:SSZ` in UTC for the whole
  second at or before `seconds`, by the crate's own civil-from-days routine (no time crate), so
  that 1,768,528,800 gives `2026-01-16T02:00:00Z`.
- **FR-123**: `record::source(saved, kind, run)` SHALL take `file` and `bytes` from `saved`, `kind`
  as given and `run` as given; for the kinds `run` and `stack` it SHALL take `target`, `taken`,
  `stacked`, `exposure_s`, `sub_exposure_ms` and `dropped` from `saved.record` when there is one
  (null and empty when there is none); for the kind `file` those six SHALL be null and `dropped`
  empty whatever `saved` holds.
- **FR-124**: `record::new_picture` SHALL answer a record with `format` `PICTURE_FORMAT`,
  `program` `finished-picture ` followed by `env!("CARGO_PKG_VERSION")`, the id, `made_at` the
  given seconds and `made_utc` their `utc`, `deliver_dir`, `engine`, `recipe`, `source` and
  `measured` as given, no finish, `failed_calls` 0, `accepted` none, `state` `NotAccepted`, an
  empty `line`, no warning and `calibration` `not recorded`. It SHALL read no clock.
- **FR-125**: `record::picture_dir(pictures, id)` SHALL be `pictures/<id>` and
  `record::finish_dir(picture_dir, n)` SHALL be `picture_dir/finishes/<n>`.
- **FR-126**: `record::write_picture` SHALL make the picture folder when it is missing, write the
  record as JSON to `picture.json.part` in it, and rename that file to `picture.json`; when the
  write or the rename fails it SHALL answer the error and leave any `picture.json` already there
  as it was.
- **FR-127**: `record::read_picture` SHALL answer `Ok(None)` when the folder holds no
  `picture.json` (the folder missing included), `Ok(Some(record))` when it parses, and an `Err`
  holding the parse error's text otherwise. No reader of this story SHALL check `format`.
- **FR-128**: `record::write_finish` SHALL make the finish folder when it is missing and write in
  it `recipe.json` (the `RecipeRecord` as serde writes it) and `checks.json`: `format`
  `CHECKS_FORMAT`, `passed`, and `checks`, one object for each verdict in order with `check`,
  `kind`, `ok`, `value`, `limit` and `words`, and `share` with the text `of the measured area` on
  the checks `covered`, `zero_colour`, `colour_lost`, `little_sky` and `cores_clipped` only.
- **FR-129**: `record::read_recipe` and `record::read_checks` SHALL read those files back into a
  `RecipeRecord` and a `Checked` equal to what was written (`share` and `format` are not kept),
  and SHALL answer an `Err` when the file is missing or does not parse.
- **FR-130**: `record::line(record)` SHALL be worked from the record alone and SHALL join these
  pieces with ` · ` (a space, U+00B7, a space), in this order, leaving out a piece that does not
  apply: `simulated engine` when `engine.name` is `simulated`; `source.target`, else the id;
  `console stack` for the kinds `run` and `stack`, `stack file` for `file`; for the kinds `run`
  and `stack`, `<stacked> of <taken> subs of <sub>`, the whole exposure and `<p> % of the field`
  (each left out when a value it needs is null); each of `warnings`, in order; the engine's name
  with its first letter made upper case, a space and its version, except for `simulated`;
  `finish <n>` with n `accepted`, or 1 while it is none; and `not accepted` while `state` is
  `NotAccepted`.
- **FR-131**: In the line, `<sub>` SHALL be `sub_exposure_ms` ÷ 1,000 written with three decimals,
  then trailing zeros and a trailing point dropped, and ` s` (`5 s`, `0.5 s`, `1.25 s`, `60 s`);
  the whole exposure SHALL be `exposure_s` rounded to a whole second (halves up) as `<h> h`,
  `<m> min` and `<s> s` with each zero piece left out, and `0 s` when all three are zero; `<p>`
  SHALL be `area_share` × 100 rounded to a whole number, halves up (0.125 gives 13).
- **FR-132**: Nothing in `record.rs` or `deliver.rs` SHALL read the system clock or start a
  program, and nothing in `record.rs` SHALL read a file but the three records; every time it
  writes comes in as an argument.
- **FR-133**: `deliver::accept(picture_dir, record, n)` SHALL copy `finishes/<n>/picture.jpg` to
  `<id>.jpg` in the picture folder, set `accepted` n, state `Accepted`, `warnings` finish n's and
  `line` by `record::line`, then, when `deliver_dir` is set, write `<id>.jpg` (from `picture.jpg`),
  then `<id>-2000.jpg` (from `small.jpg`), then remove `<id>-not-accepted.jpg` when it is there, and
  answer the delivered paths in that order; it SHALL write no `picture.json`.
- **FR-134**: Every file `deliver` writes SHALL be written as its name with `.part` added in the
  folder it goes to and then renamed into place, making the delivery folder when missing; on an
  error it SHALL answer the error and write nothing further. `deliver_not_accepted` SHALL write
  `<id>-not-accepted.jpg` so and answer its path.

**`make --run` and one finish by the rule (US10)**

- **FR-136**: `make` SHALL refuse, exit 2 with `{"error": <words>}` and nothing written, in this
  order before it takes the one writer's hold: `--pictures-dir is required`; `make takes one of
  --run, --new or --stack` (none of the three, or more than one); `--imaging-dir is required`
  (`--run` or `--new` without it); `a picture id holds ASCII letters, digits and - only` (the
  `--run` id fails the label rule of `finished_picture::types::is_label`); `a picture id may not be
  failed or writing or start with work-` (the `--run` id names a folder the program keeps for
  itself: `failed`, `writing`, or a name that starts with `work-`); `no such imaging folder`
  (`--imaging-dir` given and not a folder); `the pictures folder, the imaging folder and the
  delivery folder must lie apart`; then `no such simulated look` and `this program has no picture
  engine: run check --engine PATH`, the words `kept::engine_for` answers. US11 adds its three flag
  rules after `--imaging-dir is required` (its own requirements).
- **FR-137**: Each of `--pictures-dir`, `--imaging-dir` and `--deliver` SHALL be made whole against
  the current folder, `..` parts taken off by the text alone and no link followed; two of them lie
  apart unless they are the same or one's parts start with all the other's.
- **FR-138**: After those refusals `make` SHALL take the hold (`hold::take`, which makes the
  pictures folder) and clear the leftovers (`hold::clear_leftovers`), then run the engine's check
  once in `PICTURES/work-<process id>-check` before any stack is tried; a failed check SHALL be exit
  2 with exactly `{"error": <error word>, "message": <its sentence>}`. The `path` of the id that
  check answers SHALL be every order's `engine_path` (the empty text for the simulated engine), the
  path the records name the engine by.
- **FR-139**: For `--run ID` `make` SHALL then refuse, exit 2: `no such run` when `runs/ID` is not a
  folder under the imaging folder; `already made: use finish, or remove its folder` when
  `PICTURES/ID` holds a `picture.json` whose source kind is `run` and whose `source.run` is ID.
- **FR-140**: For `--run ID` the one entry SHALL be, tried in this order, the word `refused` with
  the reason `another picture has this id` (a `picture.json` of any other source, or one that cannot
  be read), `no stack` (no `stack.fits`), `no stack record` (no `stack.json`), the words of
  `saved::read_record`'s refusal, `not ended` (the record has no `ended_at`, tried before
  `saved::read_run`, which would refuse such a record as another stack's), or the words of
  `saved::read_run`'s refusal; else the entry `make_one` answers with the kind `run` and `run` ID.
  `make` SHALL print `{"pictures": [entry]}` and exit 0 when the word is `made`, else 1.
- **FR-141**: `make::make_one` SHALL work the measured area with `cover::measured_area` (the stack
  record's placed subs, or none for a stack with no record) and answer the word `refused` with the
  refusal's words before anything is written; then make the picture folder and finish 1 with
  `finish_once`: the area asked, no cut, fall-off `Bowl`, no tone pick, by `Rule`, note empty,
  `coverage_known` false only for the kind `file`, `must_normalise` true only for `run`, and the
  `MakeOrder`'s `engine_path`.
- **FR-142**: When finish 1 passed, `make_one` SHALL build the record with `record::new_picture`
  (the recipe `finished_picture::siril::recipe::ID`, the source by `record::source`, `measured` with
  `area_share` the area's pixels ÷ the stack's, the delivery folder as text), push the entry, call
  `deliver::accept` for finish 1, write `picture.json` last, and answer `{"id", "word": "made",
  "line", "state": "accepted", "finish": 1, "delivered": [whole paths]}`.
- **FR-143**: When finish 1 failed a hard check, `make_one` SHALL leave `accepted` none and the
  state `not_accepted`, set the record's `warnings` to that finish's and its `line` by
  `record::line`, deliver `small.jpg` with `deliver::deliver_not_accepted` when a delivery folder is
  named, write `picture.json` last, and answer `{"id", "word": "not accepted", "reason", "line",
  "state": "not_accepted", "finish": 1, "delivered"}`, `delivered` being `[]` when no delivery
  folder is named, with `reason` the words of the first hard
  verdict whose `ok` is false in that finish's checks record.
- **FR-144**: When finish 1's engine call failed, `make_one` SHALL remove the picture folder, write
  no `picture.json`, count no failed call, and answer `{"id", "word": "engine failed", "error":
  <error word>, "message": <its sentence>, "failed": <PICTURES/failed/ID, whole>}`, so the next
  `make` tries the run again.
- **FR-145**: `make::finish_once` SHALL make `finishes/<n>` new (a folder already there, or one that
  cannot be made, is the error `engine_missing` and nothing is written), ask the engine for one
  finish into it, and on an engine error remove that folder and answer the error.
- **FR-146**: When the engine's call succeeded but `must_normalise` is true and `normalised` is
  false, or the checks cannot decode a picture, `finish_once` SHALL make the failed folder
  (`FinishAsk::failed_dir`) anew holding only that call's `finish.ssf`, `finish.out` and
  `finish.exit`, remove the finish folder, and answer `engine_unreadable` or `engine_wrote_nothing`
  respectively. The second is a guard: neither adapter hands over a picture that does not decode
  (US7 paints its pictures, US8's rule 13 decodes them), so no scenario reaches it.
- **FR-147**: Otherwise `finish_once` SHALL run `checks::check` (the three pictures, the ask, the
  measures, `coverage_known`), write `recipe.json` and `checks.json` with `record::write_finish`
  (`made_at` the order's `now_s`, `made_utc` its `record::utc`, the engine id with `name` the
  engine's `name()`, `version` the printed version and `path` the order's `engine_path`, recipe
  `siril::recipe::ID`), write no `picture.json`, and answer the entry: `passed`, `failed` the names
  of the hard verdicts not ok, `warnings` the words of the warning verdicts not ok, each in order.
- **FR-150**: `make` SHALL take `deliver::accept` and `deliver::deliver_not_accepted` (US9) for its
  delivery. No verb of this story SHALL write, rename or remove anything under the imaging folder,
  read the system clock (time is `env.now_s`), or take a path to a program.

**`make --new` and `make --stack` (US11)**

- **FR-151**: `make --new` SHALL give every folder directly under `<imaging folder>/runs/` one entry
  of `{"pictures": [...]}`, in the byte order of the folder names; a folder's name is its id. A file
  there is not a run folder, and a missing `runs` folder holds none. With no run folder at all it
  SHALL print `{"pictures": []}` and exit 1.
- **FR-152**: Each run folder SHALL get the first of these that fits, tried in this order: a name
  that fails the label rule gets `refused` with the reason `a picture id holds ASCII letters, digits
  and - only`, and a name `failed` or `writing`, or one that starts with `work-`, gets `refused`
  with the reason `a picture id may not be failed or writing or start with work-`; (1) `already
  made` when `PICTURES/<id>/picture.json` holds a picture whose `source.kind` is `run` and whose
  `source.run` is the id; (2) `refused`, `another picture has this id`, when it holds any other
  picture, or a `picture.json` that cannot be read; (3) `no stack` when the folder holds no
  `stack.fits`, whatever its stack record says; (4) `refused`, `no stack record`, when it holds no
  `stack.json`, or the words of `saved::read_record`'s refusal (`the stack record cannot be read`);
  (5) `not ended` when the stack record has no `ended_at`; (6) `older night` when the run is not in
  the newest night and `--all` is not given; (7) `too few subs` when the stack record's `stacked` is
  under 20 (`MIN_SUBS`); (8) `planet` when its target is a planet; (9) `refused` with the words of
  the refusal `saved::read_run` gives; and otherwise the entry `make::make_one` answers with the
  kind `run` and `run` the id (`engine failed`, `not accepted`, `made`, or `refused` with a measured
  area's words).
- **FR-153**: The newest night SHALL be worked over every run folder whose stack record reads,
  whatever word it gets; a folder with no stack record, one that cannot be read, or a name refused
  by the first rule of FR-152 takes no part. Sorted by `started_at`, then by id, the last is in the
  newest night; walking back, a run is in while the run just after it is in and started less than
  28,800 s (`NIGHT_GAP_S`) after this run's `ended_at`, or after its `started_at` when it has no
  `ended_at`. The first run that fails this, and every run before it, are older nights.
- **FR-154**: A target SHALL be a planet when its label form (every character that is not an ASCII
  letter or digit made `-`) equals one of `PLANETS` with case not counted: Mercury, Venus, Mars,
  Jupiter, Saturn, Uranus, Neptune. A run with no target is not a planet.
- **FR-155**: An entry SHALL hold `id` and `word`; `refused` adds `reason`; `made`, `not accepted`
  and `engine failed` hold the keys `make_one` gives them; `already made`, `no stack`, `not ended`,
  `older night`, `too few subs` and `planet` hold nothing more. `make --new` SHALL exit 0 when no
  entry's word is `refused`, `not accepted` or `engine failed`, and 1 otherwise.
- **FR-156**: `make --stack FILE [--stack-record FILE] --label NAME` SHALL make both paths whole
  against the current folder, read them with `saved::read_stack`, and answer one entry with `id`
  NAME: `refused` with the refusal's words (exit 1, and no `PICTURES/NAME` folder left), or what
  `make::make_one` answers with the kind `stack` when a stack record is given, `file` when not, and
  `run` none. For these two kinds an engine call that did not divide the stack by 65,535 on load
  still makes a picture, whose recipe record holds `normalised` false.
- **FR-157**: `make` SHALL refuse with exit 2 and `{"error": WORDS}` at these places among US10's
  refusals, each before the hold is taken and with nothing made: after `--imaging-dir is required`,
  `--all goes with --new` (`--all` without `--new`), then `--stack-record and --label go with
  --stack` (either without `--stack`), then `--label is required` (`--stack` without it), then the
  label rule's words `a picture id holds ASCII letters, digits and - only` for `--label` too (an
  empty one included), then `a picture id may not be failed or writing or start with work-` for a
  `--label` that is `failed` or `writing` or starts with `work-`. After the hold, the leftovers and
  the gate it SHALL refuse `already made: use finish, or remove its folder` when `--stack` names a
  label whose folder `PICTURES/NAME` exists. `--new` and `--stack` SHALL meet US10's other refusals
  as `--run` does: `make takes one of --run, --new or --stack`, `--imaging-dir is required` (for
  `--new`), `no such imaging folder`, `the pictures folder, the imaging folder and the delivery
  folder must lie apart`, `no such simulated look`, `this program has no picture engine: run check
  --engine PATH`, and the gate.
- **FR-158**: No `make` SHALL write, rename or remove anything under the imaging folder, nor the
  stack file or stack record `--stack` and `--stack-record` name.
- **FR-159**: `crates/finished-picture/src/new.rs` SHALL hold `WORDS` (`already made`, `refused`,
  `no stack`, `not ended`, `older night`, `too few subs`, `planet`, `engine failed`, `not accepted`,
  `made`, in that order), `NIGHT_GAP_S` (28,800.0), `MIN_SUBS` (20) and `PLANETS`, as plan.md § What
  crosses a story boundary gives them, each with a doc comment.
- **FR-160**: This story SHALL only add to `crates/finished-picture/src/verbs/make.rs`: `run` gains
  the routes and refusals above, and `finish_once`, `make_one`, `FinishOrder` and `MakeOrder` keep
  their signatures and their behaviour.

**Another finish, a closer look, and accept (US12)**

- **FR-166**: `finish`, `look` and `accept` SHALL each begin alike, refusing with exit 2 and
  `{"error": WORDS}`: `--pictures-dir is required`; `a picture id is required`; for `look` and
  `accept` only, `a finish number is required`; `a picture id holds ASCII letters, digits and -
  only` (the label rule); `no such picture` when the pictures folder is not a folder, with nothing
  made. Then each SHALL take the hold (`hold::take`) and clear the leftovers
  (`hold::clear_leftovers`), and refuse `no such picture` when `PICTURES/<id>/picture.json` is
  missing or cannot be read (`record::read_picture`).
- **FR-167**: `finish ID --pictures-dir DIR [--box X,Y,W,H] [--fall-off bowl|none] [--strength N]
  [--sky S] [--colour C] --note TEXT [--from N] [--simulate[=LOOK]]` SHALL then refuse, in this
  order: `--note is required` (missing or empty); `the note must be at most 200 characters` (counted
  in characters, not bytes); `finish needs a pick or --from`; `--from takes no pick`; `no such
  finish` (`--from` that is not the number of a finish `picture.json` lists); `the box must be four
  whole numbers X,Y,W,H`; `fall-off must be bowl or none`; `strength must be a whole number from 50
  to 3000`; `sky must be from 0.04 to 0.20`; `colour must be from 0 to 0.80`; the box's bounds, in
  the words `cover::check_cut` gives (`the box must lie inside the measured area`, `the box must
  have the stack's shape within 2 %`, `the box must be at least 1/16 of the stack's area`); `this
  picture was made by a real engine`; `no such simulated look`; `this picture has eight finishes`;
  `the engine has failed eight times for this picture`; the refusal's words when the stack no longer
  reads, or `the stack has changed since this picture was made`; and `this program has no picture
  engine: run check --engine PATH`. A refused `finish` SHALL write nothing but what clearing the
  leftovers removes.
- **FR-168**: A pick SHALL be read so: `--box` is four whole numbers of ASCII digits joined by
  commas, a box in the stack's own pixels from the top left as the console shows the stack;
  `--fall-off` is `bowl` or `none`; `--strength` is ASCII digits from 50 to 3000; `--sky` and
  `--colour` are one or more digits, then optionally a point and one or two digits, held as whole
  hundredths (`0.1` and `0.10` are 10, `0.2` is 20, `0` is 0), sky from 4 to 20 and colour from 0 to
  80. A pick given is asked whatever its value (`--colour 0` asks colour 0); a tone pick not given
  is the rule's (none), and the fall-off is `bowl` unless picked.
- **FR-169**: A box equal to `measured.area` SHALL be asked as no cut (`cut` null) and SHALL NOT be
  checked; any other box SHALL be the `cut`, checked with `cover::check_cut(stack size,
  measured.area, box)`. The stack's size comes from its header: the verb reads
  `saved::read_stack(source.file, None)` once, before the bounds; it checks the box only when the
  stack read, and answers the stack's refusal, or a byte count other than `source.bytes`, at their
  place in FR-167's order.
- **FR-170**: The `Asked` of a finish with picks SHALL hold `area` equal to `picture.json`'s
  `measured.area`, its `cut`, `fall_off` and tone. With `--from N` it SHALL be finish N's
  `recipe.json` `asked`, unchanged, and the answer of a finish made SHALL add
  `"engine_version_differs": true` exactly when finish N's recipe `engine.version` is not the new
  finish's recipe `engine.version` (the version the engine printed for this call); the key is absent
  otherwise.
- **FR-171**: A picture whose `picture.json` `engine.name` is `simulated` SHALL be finished by the
  simulated engine: `Simulated::new` with the look of `--simulate=LOOK`, or `""` with a plain
  `--simulate` or none. Any other picture SHALL be finished by `kept::engine_for(env, None)`, and
  `--simulate` on it is refused. No verb of this story takes a program's path or reads one from the
  pictures folder.
- **FR-172**: The finish SHALL be numbered one more than the largest finish `picture.json` lists and
  made by `make::finish_once` with `by` `pick`, the note, `env.now_s`, `coverage_known` false only
  for `source.kind` `file`, `must_normalise` true only for `source.kind` `run`, and `engine_path`
  the kept engine's `path` (`kept::read`), or the empty text for a picture the simulated engine
  made: a path the records name and nothing starts. Its entry SHALL be added to `finishes` and
  `picture.json` written by `record::write_picture`; `accepted`, `state`, `line` and `warnings` stay
  as they were.
- **FR-173**: `finish` SHALL print, when made with no hard check failed, exit 0, `{"id": ID,
  "finish": n, "passed": true, "failed": [], "warnings": [...], "pictures": {"picture": ...,
  "small": ..., "area": ...}}` (whole paths in `PICTURES/ID/finishes/n`); when made with one failed,
  exit 1, the same with `"passed": false`, `"failed"` the failed hard checks' names and `"reason"`
  the first one's words (from `record::read_checks`); and when the engine call failed, exit 1,
  `{"id": ID, "error": WORD, "message": SENTENCE, "failed": "PICTURES/failed/ID", "failed_calls":
  k}`, after adding 1 to `failed_calls` and writing `picture.json`. A failed call uses no finish
  number.
- **FR-174**: `look ID N --pictures-dir DIR --at X,Y [--at X,Y]...` SHALL then refuse, in this
  order: `no such finish` (N not the number of a listed finish); `--at is required`; `--at must be
  two whole numbers X,Y inside the picture` (X under the width and Y under the height of finish N's
  `picture.jpg`); `a finish has at most 6 parts` (the parts already there and those asked would pass
  6). Each part SHALL be cut from that picture decoded with `checks::decode`: on a side of 1,000 px
  or more it is 1,000 px long and starts at the point less 500, held between 0 and the side less
  1,000; a side under 1,000 px is taken whole. Parts SHALL be saved with `checks::encode` at quality
  92 as `part-<k>.jpg`, k going on from the parts already there, and printed as `{"id": ID,
  "finish": N, "parts": [whole paths]}`, exit 0. `look` starts no engine and writes no record.
- **FR-175**: `accept ID N --pictures-dir DIR` SHALL then refuse `no such finish`, then `a finish
  that failed a check cannot be accepted` (its entry's `passed` false). Otherwise it SHALL call
  `deliver::accept`, write `picture.json` and print `{"id": ID, "accepted": N, "line": ...,
  "delivered": [whole paths]}`, exit 0.
- **FR-176**: `crates/finished-picture/src/choose.rs` SHALL hold `MAX_FINISHES` (8),
  `MAX_FAILED_CALLS` (8), `MAX_PARTS` (6), `PART_PX` (1000), `PART_QUALITY` (92), `NOTE_MAX_CHARS`
  (200), `STRENGTH_MIN` (50), `STRENGTH_MAX` (3000), `SKY_MIN_HUNDREDTHS` (4), `SKY_MAX_HUNDREDTHS`
  (20) and `COLOUR_MAX_HUNDREDTHS` (80) as plan.md § What crosses a story boundary gives them, each
  with a doc comment, and the verbs SHALL use them, never the numbers.
- **FR-177**: None of the three verbs SHALL write, rename or remove anything under the imaging
  folder, or read more of a stack than its header.

**The guide and the docs (US13)**

- **FR-181**: `docs/guide/finished-picture.md` SHALL be a new manual titled `# Finished pictures`
  with the thirteen level-2 headings of US13-S1, in that order, written in the style of
  `docs/guide/console.md`: sentence case, short sentences, every flag and file name in backticks,
  and the placeholders `PICTURES`, `COPY`, `DELIVER`, `WRAPPER`, `CONSOLE`, `IMAGING`, `ID`,
  `FILE`, `RECORD` and `NAME` in capitals. It SHALL say "the observer, or an assistant the
  observer runs" (or "you, or an assistant you run") and never `agent`, and use box, small picture
  and part for what the program shows and cuts.
- **FR-182**: § What the picture program does SHALL say that `finished-picture` makes a checked,
  recorded finished picture from each run's saved stack on a machine away from the telescope,
  that Siril 1.4 does the pixel work as a separate program while the picture program writes its
  script, checks what it saves and keeps the records, that it has five verbs (`check`, `make`,
  `finish`, `look`, `accept`), each printing one JSON object and exiting 0 (done), 1 (failed or not
  accepted) or 2 (refused), and that it is not run on the console machine while a run is taking
  subs (the guide's word only; nothing enforces it). § Build it SHALL give `cargo build --release
  -p finished-picture` and Rust 1.96 or later.
- **FR-183**: § The engine and its wrapper SHALL say to install Siril 1.4.5 or a later 1.4 release
  from Flathub (`org.siril.Siril`), that `check` refuses any other series, that Siril is
  GPL-3.0-or-later and is started, never linked, and SHALL give the wrapper file of US13-S2 (two
  lines, made executable), then one list item for each of its six parts: `--die-with-parent` (the
  engine stops when the picture program stops a call at its time limit, 15 minutes for a finish
  and 2 for `check`), `--unshare=network` (the engine has no network), `--env=PIP_NO_INDEX=1` (its
  attempt to fetch a Python module fails at once), `--env=LC_ALL=C` (numbers printed with a
  point), `--command=siril-cli` (the program without a window), `"$@"` (the picture program's own
  arguments, passed on).
- **FR-184**: § Check the engine SHALL give the two `check` lines of US13-S2 and say that the
  first keeps the wrapper's path in `engine.json` under the config folder (`$XDG_CONFIG_HOME`, else
  `$HOME/.config`, then `finished-picture/engine.json`), the only place any later verb takes a
  program's path from; that the second tries the kept engine again, to run after Siril updates
  itself; and that `--simulate` tries the program with no engine.
- **FR-185**: § Where the folders may lie SHALL say that the pictures folder must lie outside the
  copy and the delivery folder outside both, or `make` refuses; to keep the pictures folder and
  the copy off `/tmp` and any folder held in memory, with US13-S5's sentence on `/tmp`; that a
  finish writes about thirty work files, about twelve times the stack's size, for a moment under
  the pictures folder; and that a picture's folder holds whole paths, so a picture is made again
  on another machine rather than moved.
- **FR-186**: § Copy the stacks and make the pictures SHALL give the copy line of US13-S2 (three
  lines) and say that it copies only each run's `stack.fits` and `stack.json`, never deletes,
  needs `rsync` on the console machine and a key set up once, and is not run while a run is taking
  subs; and give `make --run ID` and the `make --stack` line of US13-S2 for a stack the console
  did not write (its picture says `coverage unknown` without a stack record).
- **FR-187**: § Each run's word SHALL hold a table with one row for each of the twelve rows of
  FR-152 (number, word, when, what happens), the rows starting as US13-S3 gives them, and say what
  the newest night is (FR-153), that `--all` takes older nights, that `--run` takes a run of few
  subs or a planet, that a run whose engine call failed is tried again by the next `make`, and the
  exit statuses of FR-155.
- **FR-188**: § Another finish, a closer look, and accept SHALL give the `finish`, `look` and
  `accept` lines of US13-S2 and say that `finish` needs a note and a pick or `--from N`, that
  `--from N` makes finish N's ask again and says when the engine's version differs, that every
  finish measures on the same measured area and cuts the box last, that `look` cuts parts of
  1000 × 1000 px and costs no finish, that only a finish whose hard checks all passed can be
  accepted, and that an accepted finish is delivered as `ID.jpg` and `ID-2000.jpg`, a rule's
  finish that failed as `ID-not-accepted.jpg`, each written under another name and renamed.
- **FR-189**: § The bounds SHALL hold the table of US13-S3, with a row for `--box` that says it is
  `X,Y,W,H` in the stack's pixels from the top left, inside the measured area, of the stack's shape
  within 2 % and at least 1/16 of the stack's area.
- **FR-190**: § The checks and the line SHALL list the hard checks by their words and the
  warnings as they appear on a picture's line (spec.md US3), give the line
  `M42 · console stack · 201 of 206 subs of 5 s · 16 min 45 s · 78 % of the field · cores clipped
  · Siril 1.4.5 · finish 1` as an example, and say that the checks find gross faults only: the eye
  decides whether a picture is good.
- **FR-191**: § Letting an assistant choose and § The playbook SHALL hold the sentences of
  US13-S4, and say that the bounds hold against what a session asks through the verbs, not against
  one that writes files by itself, and that unattended running is a later spec.
- **FR-192**: § Limits, and what has not been tried SHALL hold the sentences of US13-S5 and
  US13-S6, and say that recipe `r1` shows less faint nebula than a finish by our own arithmetic
  did on a shallow stack and on a stack of very short subs, that it puts the sky about one level
  of 255 low, and that at full size the JPEG's 8 px blocks can show as a fine grid in smooth bright
  nebula, unseen in the small picture.
- **FR-193**: `crates/finished-picture/README.md` SHALL end with the paragraph of US13-S7, and
  `docs/README.md` § Manuals and the root `README.md` § Documentation SHALL each gain the row of
  US13-S7 directly after their row of First night at the telescope, every other row and sentence
  kept.
- **FR-194**: `GLOSSARY.md` SHALL gain the nine entries of spec.md § Glossary additions, word for
  word and in that order, directly after the entry **Reference sub** and before **Imaging solver**,
  each its three lines and a blank line; no other line of the file changes. `docs/architecture.md`
  SHALL gain the section of US13-S8 after § An imaging run and before § Safety in the design, and
  `docs/safety-and-security.md` § Data and the internet SHALL gain US13-S8's sentence as a bullet
  after the bullet of stacks staying on the console machine, keeping that bullet and the six
  sentences `crates/finder/tests/console/pairing_docs.rs:120-128` pins. Neither page names a host, a
  network, a place, a home folder or a machine's timing.
- **FR-195**: `crates/finished-picture/tests/picture/words.rs` SHALL gain one test for each of
  US13-S1 to US13-S9 after US2's test, keeping it, and SHALL build the rows of US13-S3 from
  `finished_picture::choose`'s constants and `finished_picture::new::WORDS`, so that a changed
  constant fails it until the guide follows.

**Reading a saved stack and its stack record (US14)**

- **FR-196**: `finished_picture::saved` SHALL hold `MIN_STACK_SHORT_SIDE_PX` = 208 and
  `SavedRefusal`, whose `words()` SHALL answer exactly:
  `Unreadable`, `the stack file cannot be read`;
  `NotAStack`, `not a three-plane 32-bit stack`;
  `RowOrder`, `the stack is not stored top row first`;
  `WrongLength`, `the stack file is not the size its header promises`;
  `TooSmall`, `the stack is too small to measure`;
  `NoStackRecord`, `no stack record`;
  `RecordUnreadable`, `the stack record cannot be read`;
  `AnotherStack`, `the stack record is of another stack`.
- **FR-197**: The stack file's header SHALL be read in blocks of 2,880 bytes from the start of the
  file up to and including the block that holds the `END` card, and no further: no sample is
  ever read, and the reader writes, renames and removes nothing. A card is 80 bytes; its keyword
  is bytes 1 to 8 with spaces trimmed. A card with `= ` in bytes 9 and 10 has a value, read from
  byte 11: a text value is what lies between its quotes, `''` read as `'` and trailing spaces
  dropped, wherever the quote starts; any other value is the text before a `/` that starts a
  comment, with spaces trimmed. Cards with no `= ` (`COMMENT`, `HISTORY`, blank cards) and every
  card the reader does not need are skipped.
- **FR-198**: `read_stack` SHALL test the stack file in this order, each test answering its own
  refusal: the file opens and an `END` card is found before the file ends (`Unreadable`);
  `BITPIX` is the whole number -32, `NAXIS` is 3, `NAXIS3` is 3, and `NAXIS1` and `NAXIS2` are
  whole numbers of 1 or more (`NotAStack`); `ROWORDER` holds exactly the text `TOP-DOWN`, a
  missing card failing too (`RowOrder`); the file's byte count equals the header's blocks ×
  2,880 plus `NAXIS1 × NAXIS2 × 3 × 4` rounded up to a whole 2,880 (`WrongLength`); the shorter
  of `NAXIS1` and `NAXIS2` is 208 or more (`TooSmall`).
- **FR-199**: `Saved.file` SHALL be the stack file's path made whole by `std::path::absolute`
  (no link resolved), as text; `bytes` its byte count; `size` `NAXIS1` × `NAXIS2`; and `nsubs`
  the `NSUBS` card's whole number when the header has one, else `None`. With no stack record
  `NSUBS` is not needed.
- **FR-200**: `read_record(path)` SHALL answer `NoStackRecord` when no file is at `path`, and
  `RecordUnreadable` when the file cannot be read or is not one JSON object; when its `format` is
  not `finder-stack/1`; when `started_at` is not a number or `target` is neither text nor null;
  and, for a record that has `ended_at`, when `ended_at` or `exposure_s` is not a number, `taken`
  or `stacked` is not a whole number, `reference` lacks a whole-number `width` or `height` or a
  number `exposure_ms`, `dropped` is not an object of whole numbers, `subs` is not a list, an
  entry whose `outcome` is `stacked` lacks `turn_deg` as a number or `shift_px` as a list of two
  numbers, or the number of entries whose `outcome` is `stacked` differs from `stacked`. Keys it
  does not need SHALL be ignored, whatever they hold.
- **FR-201**: A readable record SHALL be read into `StackRecord`: `target` its text or `None`;
  `started_at`; `ended_at`; `taken`; `stacked`; `exposure_s`; `sub_exposure_ms` from
  `reference.exposure_ms`; `dropped` every key of its `dropped` object with its count, zeros kept;
  and `placed` one `Placed { rotation_deg: turn_deg, shift_px }` for each entry of `subs` whose
  `outcome` is `stacked`, in the record's order. A record with no `ended_at` SHALL be read with
  `ended_at` `None`, `taken`, `stacked`, `exposure_s` and `sub_exposure_ms` 0, and `dropped` and
  `placed` empty, whatever else it holds.
- **FR-202**: `read_stack(file, Some(record))` SHALL, after the stack file's tests, read the
  record with `read_record`, answering its refusals, and then answer `AnotherStack` when the
  header has no `NSUBS`, when `NSUBS` differs from the record's `stacked`, when the record has
  no `ended_at`, or when the record's `reference.width` and `reference.height` differ from
  `NAXIS1` and `NAXIS2`; else it answers `Saved` with `record` `Some` of the record.
  `read_stack(file, None)` SHALL answer `Saved` with `record` `None`.
- **FR-203**: `read_run(run_dir)` SHALL answer `read_stack` of `run_dir/stack.fits` with the
  record `run_dir/stack.json`: the stack file's tests first, then `NoStackRecord` when the run
  folder holds no `stack.json`.

**The kept engine, `check` and the one writer (US15)**

- **FR-211**: `crates/finished-picture/src/kept.rs` SHALL hold `ENGINE_FORMAT`
  (`finished-picture-engine/1`), `Kept` and the four functions as plan.md gives them.
  `engine_file(env)` SHALL be `<xdg_config_home>/finished-picture/engine.json` when
  `env.xdg_config_home` is set, else `<home>/.config/finished-picture/engine.json` when
  `env.home` is set, else `None`.
- **FR-212**: `kept::read(env)` SHALL answer `Ok(None)` when `engine_file` is `None` or no file is
  there, `Ok(Some(kept))` for a file that parses as `Kept` with `format` equal to
  `ENGINE_FORMAT`, and `Err` with words of its own for any other file.
- **FR-213**: `kept::write(env, kept)` SHALL make the file's folder when it is missing, write the
  JSON to `engine.json.part` beside the file and rename that into place, leaving no other file,
  and SHALL answer an `io::Error` when `engine_file` is `None`.
- **FR-214**: `kept::engine_for(env, simulate)` SHALL answer `Simulated::new(look)` for
  `Some(look)`, passing on its `Err` words; for `None`, `Siril::new` of the kept file's `path`;
  and, for `None` with nothing kept or with a file `read` refuses, `Err("this program has no
  picture engine: run check --engine PATH")`. It is the only place a verb other than `check`
  SHALL take a program's path from.
- **FR-215**: `hold::take(pictures)` SHALL make the pictures folder with its parents when missing,
  open `writing` in it (making it when missing, never emptying, writing or removing it) and take
  `std::fs::File::try_lock` on that file; the `Hold` keeps the open file, so the hold ends when
  the `Hold` is dropped or the process ends. A `TryLockError::WouldBlock` SHALL answer
  `Err("another finished-picture is writing in this pictures folder")`, and any other failure
  `Err("the pictures folder cannot be written")`.
- **FR-216**: `hold::clear_leftovers(pictures)` SHALL remove, with all they hold: each folder
  directly in the pictures folder whose name starts with `work-`; each other folder there but
  `failed` that holds no `picture.json`; inside each picture folder, each folder whose name starts
  with `work-`, and each folder in its `finishes` whose name is not the `n` of an entry of
  `finishes` in its `picture.json` as `record::read_picture` reads it. A picture folder whose
  `picture.json` `read_picture` cannot read SHALL be left whole, and `failed` and every file
  directly in the pictures folder SHALL stay.
- **FR-217**: `verbs::check::run` SHALL refuse, in this order: `--pictures-dir is required` when
  `--pictures-dir` is absent or empty; `--simulate cannot be used with --engine` when both are
  given; then, with the pictures folder made whole by `std::path::absolute`, `hold::take`'s
  words; then, after `hold::clear_leftovers`, `engine_for`'s words when there is no `--engine`.
  Every refusal SHALL be exit 2 and the object `{"error": words}` alone.
- **FR-218**: With `--engine PATH` the engine SHALL be `Siril::new` of the path made whole by
  `std::path::absolute` against the current folder; without it, `engine_for(env, simulate)`. Its
  `check` SHALL be given `<pictures folder>/work-<process id>-check`.
- **FR-219**: A check that passes SHALL answer exit 0 and `{"engine": {"name": .., "version": ..,
  "path": ..}, "kept": k}` from the `EngineCheck`'s id, k true only with `--engine`. With
  `--engine` it SHALL first write the kept file: `format` `ENGINE_FORMAT`, the id's `path`,
  `name` and `version`, and `checked_utc` `record::utc(env.now_s)`.
- **FR-220**: When that file cannot be written, for want of a config folder or for any other
  reason, the answer SHALL be exit 1 and `{"error": "the picture engine passed but could not be
  kept"}` alone.
- **FR-221**: A check that fails SHALL answer exit 1 and `{"error": <the error word>, "message":
  <its sentence>, "detail": [..], "failed": "<pictures folder>/failed/check"}`, and SHALL NOT
  write or change the kept file.
- **FR-222**: When that error is `engine_failed` with no step, a detail line that starts `Settings
  could not be loaded from ` and an output with no `Version` block (the call's `finish.out`, kept in
  the failed folder, read with `finished_picture::siril::read::read`), the object SHALL also hold
  `"reason": "the picture engine cannot see the pictures folder"`.

### Key Entities

- **Finished picture**: a stack made ready to show, saved as a JPEG with the records that let it
  be made again; one stack has one.
- **Picture program**: `finished-picture`, the new crate's binary, with five verbs: `check`,
  `make`, `finish`, `look`, `accept`.
- **Finish**: one making of a picture from a stack by the recipe, numbered within its picture;
  finish 1 is the rule's, a later one differs by its picks; at most eight a picture.
- **Recipe**: the fixed steps and constants of a finish, id `r1`; written out as one script.
- **Pick**: what a finish may change: the box, the fall-off kind (`bowl` or `none`) and three
  tone values (strength, sky, colour), each inside fixed bounds.
- **Picture engine**: the separate program that does a finish's pixel work; today Siril 1.4.
- **Picture engine port**: the hardware-neutral ask: check the engine, and one call a finish. A
  picture engine adapter speaks one engine's interface behind it: Siril's, or the simulated one.
- **Stack record**: the `stack.json` beside a stack.
- **Measured area**: the part of a stack at least 90 % of its subs cover, less 8 px a side; every
  finish measures the sky there.
- **Box**: what a finished picture shows; the measured area by the rule, or a picked box inside it.
- **Printed figure**: a label line in the script and the statistics line the engine prints after
  it; twelve a finish, ten with fall-off `none`.
- **Measures**: what the checks read, worked from the printed figures.
- **Check**: hard (a finish that fails one can never be accepted) or a warning (said on the
  picture's line).
- **The records**: `picture.json`, and for each finish `recipe.json` and `checks.json`.
- **The line**: one line of text that says what a picture is made of.
- **The kept engine**: the engine's path in `engine.json`, outside the pictures folder.
- **Work folder**: a new, empty folder for one engine call, removed when the call ends.
- **Part**: a 1,000 × 1,000 px piece of a finish at full scale, cut by `look`.
- **Capture**: the engine's real output for one case, saved and scrubbed, replayed by the tests.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: One command makes a checked, recorded finished picture from a run's saved stack
  with nobody asked, and delivers it (US10's scenarios).
- **SC-002**: A picture that is black, burnt, untoned, cast, missing a colour or of the wrong
  size fails a hard check, is marked not accepted and can never be accepted (US3's, US10's and
  US12's scenarios).
- **SC-003**: An engine call counts as a success only when the engine ended by itself with
  status 0, printed its success line and every line and figure expected, and left three whole
  pictures of the sizes asked; exit 0 with nothing done is an error (US2's and US8's scenarios).
- **SC-004**: For a given ask the program writes exactly the script this spec pins, byte for
  byte, and no text from a caller enters it (US6's scenarios).
- **SC-005**: Nothing under the imaging folder is changed by any verb (the hash scenarios of
  US10, US11 and US12).
- **SC-006**: A finish can be made again from its recipe record with the same script text
  (US12's scenarios).
- **SC-007**: No verb but `check` takes a path to a program, and the kept engine lies outside
  the pictures folder (US15's scenarios).
- **SC-008**: `make --new` gives every run folder one word, in a fixed order, in every state a
  console can leave (US11's scenarios).
- **SC-009**: The gates pass on a machine with no Siril: every test reaches the engine through
  the simulated engine, the stub program and the captures (the shared definitions).

## Assumptions

- **Unproven until the owner's first real run, and said so in the guide**: that the built
  program's script, run by the installed Siril, gives the recipe experiment's pictures; that a
  picture looks good, on M42 or any other object; the same bytes on another machine or another
  Siril release; anything on a laptop or on the console machine. The gates prove the program asks
  the engine the question that was run on five real stacks. They cannot prove its answer.
- Every constant, default and limit of recipe `r1` and of the checks comes from one object (M42)
  on one night under a bright Moon, from stacks older than the coma corrector. They are starting
  points; a changed constant is a new recipe id.
- The checks find gross faults. They cannot tell a good picture from a dull one; the eye decides.
- 080 finishes the console's stack, which is not every sub (201 of 206 on one real run, about
  half on a run of very short subs). The line and the record say how many.
- The picture program is never run on the console machine while a run is taking subs: a finish
  needs about twelve times the stack's size in work files for a moment. That is the guide's
  words only; nothing enforces it.
- The copy from the console machine is by hand (the guide's `rsync` line) and needs `rsync` on
  the console machine.
- A picture's folder holds whole paths, so it does not move between machines: the picture is
  made again there.
- The bounds of the picks hold against what a caller asks through the verbs. They cannot hold
  against a caller that writes files under the pictures folder, to `engine.json` or to the
  wrapper by itself. The guide gives the allow rule with that condition.
- **Out of scope, each a later spec** (numbers are suggestions; 078 stays reserved for alerts):
  **081** a night's saved subs are restacked through the same port; **082** a finish can lift
  the faint parts, then mild noise reduction and sharpening; **083** the console makes and shows
  finished pictures (a row on Image, routes, a pictures-only MCP endpoint, unattended running);
  **084** a picture is even without flats (the engine's per-sub background step, a kept fall-off
  model, real flats, a rule that turns the fall-off step off); **085** sets and nights join;
  **086** the stack is chosen by measured trials; **087** colour from the stars; **088** long
  runs and the console machine (the arm64 trial); **089** a planet becomes a picture.
- Also later, not numbered: a picked box that reaches outside the measured area (N6); a stack
  stored bottom row first; a free-space check before a finish; a picture folder that moves
  between machines; progress, cancel and resume (they arrive with 081's long steps).
- The page, MCP tools and tool counts stay out of 080.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, FR-012]
  persona: sonnet-implementer
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finished-picture/src/types.rs::Asked, crates/finished-picture/src/engine.rs, crates/finished-picture/src/siril/run.rs]}
  implements: [FR-016, FR-017, FR-018, FR-019, FR-020, FR-021, FR-022, FR-023, FR-024, FR-025, FR-026, FR-027, FR-028, FR-029, FR-030]
  persona: sonnet-implementer
US3:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finished-picture/src/types.rs::Checked, crates/finished-picture/src/checks.rs]}
  implements: [FR-031, FR-032, FR-033, FR-034, FR-035, FR-036, FR-037, FR-038, FR-039, FR-040, FR-041, FR-042, FR-043, FR-044, FR-045]
  persona: sonnet-implementer
US4:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finished-picture/src/types.rs::Placed, crates/finished-picture/src/cover.rs]}
  implements: [FR-046, FR-047, FR-048, FR-049, FR-050, FR-051, FR-052, FR-053, FR-054]
  persona: sonnet-implementer
US5:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finished-picture/src/types.rs::Figure, crates/finished-picture/src/siril/read.rs]}
  implements: [FR-061, FR-062, FR-063, FR-064, FR-065, FR-066, FR-067, FR-068, FR-069]
  persona: sonnet-implementer
US6:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finished-picture/src/types.rs::Measures, crates/finished-picture/src/siril/recipe.rs]}
  implements: [FR-076, FR-077, FR-078, FR-079, FR-080, FR-081, FR-082, FR-083, FR-084, FR-085, FR-086, FR-087, FR-088]
  persona: sonnet-implementer
US7:
  depends_on: []
  depends_on_merged: [US2, US3]
  consumes: {US2: [crates/finished-picture/src/engine.rs::PictureEngine], US3: [crates/finished-picture/src/checks.rs::encode]}
  implements: [FR-091, FR-092, FR-093, FR-094, FR-095, FR-096, FR-097, FR-098, FR-099]
  persona: sonnet-implementer
US8:
  depends_on: []
  depends_on_merged: [US2, US3, US5, US6]
  consumes: {US2: [crates/finished-picture/src/engine.rs::PictureEngine, crates/finished-picture/src/siril/run.rs::Work, crates/finished-picture/tests/picture/engine_call.rs::stub_engine], US3: [crates/finished-picture/src/checks.rs::decode], US5: [crates/finished-picture/src/siril/read.rs::read], US6: [crates/finished-picture/src/siril/recipe.rs::script]}
  implements: [FR-106, FR-107, FR-108, FR-109, FR-110, FR-111, FR-112, FR-113, FR-114, FR-115, FR-116, FR-117, FR-118, FR-119]
  persona: sonnet-implementer
US9:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finished-picture/src/types.rs::Saved, crates/finished-picture/src/record.rs]}
  implements: [FR-121, FR-122, FR-123, FR-124, FR-125, FR-126, FR-127, FR-128, FR-129, FR-130, FR-131, FR-132, FR-133, FR-134]
  persona: sonnet-implementer
US10:
  depends_on: []
  depends_on_merged: [US3, US4, US9, US14, US15]
  consumes: {US3: [crates/finished-picture/src/checks.rs::check], US4: [crates/finished-picture/src/cover.rs::measured_area], US9: [crates/finished-picture/src/deliver.rs::accept], US14: [crates/finished-picture/src/saved.rs::read_run], US15: [crates/finished-picture/src/kept.rs::engine_for, crates/finished-picture/src/hold.rs::take]}
  implements: [FR-136, FR-137, FR-138, FR-139, FR-140, FR-141, FR-142, FR-143, FR-144, FR-145, FR-146, FR-147, FR-150]
  persona: sonnet-implementer
US11:
  depends_on: []
  depends_on_merged: [US10]
  consumes: {US10: [crates/finished-picture/src/verbs/make.rs::make_one]}
  implements: [FR-151, FR-152, FR-153, FR-154, FR-155, FR-156, FR-157, FR-158, FR-159, FR-160]
  persona: sonnet-implementer
US12:
  depends_on: []
  depends_on_merged: [US9, US10]
  consumes: {US9: [crates/finished-picture/src/deliver.rs::accept], US10: [crates/finished-picture/src/verbs/make.rs::finish_once]}
  implements: [FR-166, FR-167, FR-168, FR-169, FR-170, FR-171, FR-172, FR-173, FR-174, FR-175, FR-176, FR-177]
  persona: sonnet-implementer
US13:
  depends_on: []
  depends_on_merged: [US11, US12]
  consumes: {US11: [crates/finished-picture/src/new.rs::WORDS], US12: [crates/finished-picture/src/choose.rs::MAX_FINISHES]}
  implements: [FR-181, FR-182, FR-183, FR-184, FR-185, FR-186, FR-187, FR-188, FR-189, FR-190, FR-191, FR-192, FR-193, FR-194, FR-195]
  persona: sonnet-implementer
US14:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finished-picture/src/types.rs::StackRecord, crates/finished-picture/src/saved.rs]}
  implements: [FR-196, FR-197, FR-198, FR-199, FR-200, FR-201, FR-202, FR-203]
  persona: sonnet-implementer
US15:
  depends_on: []
  depends_on_merged: [US7, US8, US9]
  consumes: {US7: [crates/finished-picture/src/simulated.rs::Simulated], US8: [crates/finished-picture/src/siril/mod.rs::Siril], US9: [crates/finished-picture/src/record.rs::read_picture]}
  implements: [FR-211, FR-212, FR-213, FR-214, FR-215, FR-216, FR-217, FR-218, FR-219, FR-220, FR-221, FR-222]
  persona: sonnet-implementer
```

Fifteen stories, width 7, longest chain seven (`ergane spec derive`: US1 → US2 → US7 → US15 →
US10 → US11 → US13; US8 and US12 lie on chains as long). The first finished picture exists after
US10. The graph opts in to Ergane 272 (D-086): every edge carries the code it names in
`consumes`, and each story names in its tasks what later stories take from it.

Who comes after whom: US2, US3, US4, US5, US6, US9 and US14 after US1; US7 after US2 and US3;
US8 after US2, US3, US5 and US6; US15 after US7, US8 and US9; US10 after US3, US4, US9, US14 and
US15; US11 after US10; US12 after US9 and US10 (US9 already before it through US15); US13 after
US11 and US12.

**No two stories that can build side by side write one file.** Of the 105 pairs of stories, 72
are ordered by the edges above. The other 33 can build side by side, and each pair's write lists
(plan.md § Refinement Record) share no file: US2 with US3, US4, US5, US6, US9, US14; US3 with
US4, US5, US6, US9, US14; US4 with US5, US6, US7, US8, US9, US14, US15; US5 with US6, US7, US9,
US14; US6 with US7, US9, US14; US7 with US8, US9, US14; US8 with US9, US14; US9 with US14; US11
with US12; US14 with US15. So no story declares `concurrent_with`.

That holds because US1 creates every source and test module file of the crate with its `mod`
line (plan.md § Project Structure), and after US1 nobody edits a file US1 filled: `types.rs`,
`cli.rs`, `lib.rs`, `main.rs`, `verbs/mod.rs`, `tests/picture/main.rs`, `tests/picture/support.rs`
and `tests/picture/types.rs`. Files with more than one writer, each later writer coming after the
earlier one: every stub (US1, then the story that fills it); the crate's `Cargo.toml` and
`Cargo.lock` (US1, then US3); `src/verbs/make.rs` (US1, US10, then US11, which adds and changes
no public item US10 put there, because US12 builds beside US11 and calls it); `src/deliver.rs`
(US1, then US9); `tests/picture/words.rs` (US1, US2, then US13); the crate's README (US2, then
US13).

Builders: every story carries `persona: sonnet-implementer` (D10, owner approval 6). The derived
graph's levels are US1; then US2, US3, US4, US5, US6, US9 and US14; then US7 and US8; then US15;
then US10; then US11 and US12; then US13. With the standing cap of two side by side (N7), and
ready stories starting in this file's order, the waves are US1; US2, US3; US4, US5; US6, US7;
US8, US9; US14, US15; US10; US11, US12; US13: nine, the fewest the graph allows at that cap
(eight at a cap of three).
