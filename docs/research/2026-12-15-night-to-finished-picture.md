# A night's stack becomes a finished picture: what to adopt

Research notes gathered on 2026-12-15 for spec 080 (a run's saved stack becomes a finished picture) and the outline of spec 081 (every saved sub is restacked). The owner wants a night's stacks turned into finished pictures with little hand work and as little code of ours to keep as possible. Following constitution § V and the adopt-first procedure, five capabilities were surveyed, each survey was checked by a refuter working from a fresh context, and the leading candidate was then run on this rig's real subs and real stacks. External claims cite a numbered source from the list at the end. Repository claims cite a path.

**Markers**
- **(inferred)**: a deduction or arithmetic from cited facts. **unknown**: looked for and not established; collected in § 9.
- Scores: P pass, F fail, U unknown, ~ partial. Where the survey and its refuter differed, the refuter's score is the one shown.
- The surveys, the refutations, the trial reports and the scripts that made them are kept outside this repository. Trial figures are given as counts, shares and ratios. Every Siril run cited was Siril 1.4.5, the Flathub build, on Linux x86-64, with its network cut, a settings file of its own and a new, empty work folder.
- Every stack tried is of M42, from one moonlit night, taken before the coma corrector was fitted.

**In short**
- **The finish (080): Siril 1.4 through `siril-cli`, a separate program, adopted at the owner's word.** His answer to keeping our own finishing arithmetic: "i dont want to get into having to maintain all of that extra code if siril can do it as well." One fixed script, one engine call a finish, no number worked outside Siril. On five real stacks it made the same picture as our own arithmetic on three, and showed less faint nebula on two (§ 3). Asked whether that is good enough, he answered "Yes, good enough".
- **The restack (081): the same program behind the same port.** One fixed script took 206 real subs to a clean linear stack with no steering, and 38 variants of it settled a rule (§ 2).
- **Two small pieces of our own arithmetic stay**: where each sub lay, which gives the box every finish measures on, and the checks on the saved pictures. Neither touches a pixel of a stack (§ 4).
- **The chooser is the observer, or an assistant the observer runs.** The program offers verbs and holds no model, key or network client. A rule's finish always exists with nobody asked (§§ 5, 6).
- **Planets are a later spec**: every stage of that flow differs from deep sky (§ 7).
- **Exit status 0 is not success.** Ten trial runs exited 0 with Siril's success line and a wrong result. The caller's rules in § 8 come from 74 failure runs.

## 1. The capabilities, and how they were checked

| # | Capability | Constraints |
|---|---|---|
| 1 | Stack engine: a calibrated, registered, outlier-rejected linear 32-bit colour stack from hundreds to thousands of one-shot-colour subs, on a mount whose field rotates, with master darks and no flats | Headless; Linux x86-64 and arm64; driven across a process boundary; the gates pass on a machine without it |
| 2 | Finishing steps: one linear colour stack to a finished picture with no hand editing | The same, offline |
| 3 | Planetary flow: Jupiter, Saturn and Mars on this rig | The same |
| 4 | The loop that chooses a finish | Bounded, recorded, replayable with no model |
| 5 | How an assistant is run | The product holds no credential; the model can be swapped |

Each survey scored every candidate on the adoption scorecard: integration surface, track record, licence, packaging, testable without the real thing, failure handling, exit cost, code that disappears. The rule: adopt when the first two lines pass and no other fails; trial when a later line is unknown; build only when every candidate fails one of the first two, or fails licence with no separate-program route.

The trials that followed:
- **Baseline**: 206 subs of 5 s through one fixed Siril script.
- **Variants**: 38 stacks of the same subs, all measured one way.
- **Failures**: 16 kinds of fault, 74 runs, each on 12 subs or fewer.
- **Finish**: a rule-only finish of the baseline stack, then six rounds of looking.
- **Check**: an independent recomputation of the four above, about forty figures. None was wrong by more than the measure's scatter, bar small corrections.
- **Finish experiment**: three rule-only Siril recipes, each by its own explorer, on five stacks (four the console saved: 24 subs, 21 subs, 201 × 5 s and 202 × 0.5 s; and Siril's restack of 195 subs), judged by a fourth against our own arithmetic's rule finish, called the standard below.
- **Pre-flip runs**: 47 Siril runs of the exact scripts spec 080 pins, and the captures its tests replay.

## 2. The stack engine

| Candidate | Integration surface | Track record | Licence | Packaging, x86-64 / arm64 | Other lines | Verdict |
|---|---|---|---|---|---|---|
| Siril 1.4, `siril-cli` running a generated script [1]–[8] | P: a documented headless program taking a script, standard input or pipes; `requires` guards the series [4][5]. Exit status read from source: a script with no `requires` line runs nothing and exits 0 [6] | P: begun 2006, three maintainers since 2012, 45 contributors; seven releases in 13 months, 1.4.5 on 2026-10-28 [1][2][3]; widely packaged [13] | P as a separate program, GPL-3.0-or-later [3] | P / U: Flathub 1.4.5 for both [10]; Raspberry Pi OS installs 1.2.6, which cannot run a 1.4 script [11]; 1.4.5 for arm64 also in nixpkgs, Debian unstable and the Siril team's PPA [11][12] | Testable P: text and files, captured and replayed. Failure handling U until tried (§ 2.1). Exit cost low. Disappears: star matching, quality measures, normalisation, rejection, resampling | adopt on x86-64 after the trials |
| Siril's Python interface [15] | ~: marked experimental; headless fixes due in 1.4.6 [2] | P | P | needs pip at first start | | reject |
| ASTAP stacking [16] | F: `-stack` opens the live-stack tab of the window program | P | P, MPL-2.0 | P | | reject |
| DeepSkyStacker command line [17] | U: takes a file list saved by its window program | P | P, BSD-3 | P / F | | reject |
| PixInsight [18] | U | P | F: closed, paid | P / F; 32 GiB minimum | | reject |
| Astro Pixel Processor [19] | F: no command line or API, by its developer | P | F | P / F | | reject |
| ccdproc, astroalign, reproject [20]; SExtractor, SCAMP, SWarp, Gnuastro [21] | F for the capability: parts, with no Bayer handling or star-registered stacking as one interface | P as parts | P | P | | reject: a build in Python |
| nightlight, Aquila, OpenSkyStacker, AstraLite [22]; starbash [23] | varies; AstraLite has no headless stacker | F: dormant, one author, or alpha | P | varies | starbash drives Siril by recipe: prior art | reject |
| Extend the console's live stack | P | F: new code; registration only from imaging solves (`crates/finder/src/imaging/stack/service.rs`), no weighting, no rejection over the whole set | P | P | | build not allowed |

**What the refuter changed.** 10 of 12 claims held. Packaging: 1.4.5 reaches arm64 by three more routes than the survey found, none of them apt on Raspberry Pi OS. Integration: `siril-cli` is built from `main-cli.c`, and a script without `requires` exits 0 having run nothing. Failure handling: the one first-hand run then was 280 subs on the Windows build, so "thousands of short subs" was unknown, not a pass. Added: Siril's log lines are translated, so a caller pins the C locale; it rewrites its settings file at every run, so the file must be a throwaway copy; in 1.4 weighting by star size gives the worst sub no weight at all [9]; separate files top out at 10,000 subs [8]; Siril's live-stack commands are a low-disk fallback with no rejection [14].

### 2.1 What the trials showed

- **The baseline.** One fixed script (`link`, `calibrate` with the master dark, `register -2pass`, `seqapplyreg -framing=current`, `stack` with winsorized rejection) turned 206 subs into a linear stack with no steering. 195 were kept; the 11 dropped all had trailed or doubled stars. Two runs from scratch gave the same stack pixel for pixel. Stacking took about 8 % of the time the subs took to capture. Work files peaked at 11.7 times the raw subs, 0.38 GB a sub.
- Siril's registration agreed with the subs' own imaging solves to a scatter of 0.007° in rotation. The checker found 190 of 195 subs within half a pixel. Where Siril and one sub's solve differed by 0.127°, the solve was wrong.
- **Against the console's live stack of the same run:** the console's stars were 8 to 9 % wider (the checker: 7.7 %), and the noise was within 5 % once the weighting below was dropped.
- **Three choices of the baseline were wrong for us, each tested.** `-norm=addscale` lifted the stack 5 to 11 %, differently in each colour, and the lift comes and goes with whether the reference sub is in the set. `-weight=wfwhm` bought 3.5 % narrower stars for 9 % more noise. Siril's JPEG is upside down against the console's picture.
- A second stack of the same registered sequence is not bit-identical (0.002 counts on average): Siril reads back statistics it stored with six digits. A new folder each time is identical.
- **The variants** (38 stacks, 44 runs, all exit 0). Rejection is needed: satellite trails crossed the field on at least six tracks, as bright as the pixel noise. They are geostationary satellites, whose belt crosses M42 from mid-northern sites, so every M42 run will have them. Linear-fit rejection added 12 to 28 % noise. Dropping subs cost exactly the exposure removed. Bayer drizzle at scale 1 gave 59 % more grain and 2 % wider stars.
- **The rule for 081**, chosen with no one looking: winsorized 3 / 3, no weights, every sub that registers, no drizzle. Against the baseline's recipe: 8.4 % less noise, stars 3.7 % wider (the checker: 8.5 %, 3.8 %). The design adds `-norm=add`, which kept camera counts to within 1.3 %.

### 2.2 Verdict for the restack (081)

**Siril 1.4 through `siril-cli`, behind the same picture engine port as the finish, with two more calls (measure and stack).** Integration surface and track record pass; licence passes as a separate program; failure handling is now shown on this rig's 5 s subs on Linux. Left for 081 to settle: the 0.5 s set (382 subs, of which the console stacked 53 %), a run of thousands of subs (0.38 GB of work files a sub, at most 10,000 files), arm64, a cloudy night, and Siril 1.4.6, which its change log dates 2026-12-17 [2].

## 3. The finishing steps

| Candidate | Integration surface | Track record | Licence | Packaging | Other lines | Verdict |
|---|---|---|---|---|---|---|
| Siril 1.4's built-in commands, `siril-cli` [5][25] | P: about 174 scriptable commands: crop, background models, pixel math with statistics, stretches, saturation, every export format | P: 1.4.5 on 2026-10-28; a 2024 paper in JOSS [24] | P as a separate program | P on x86-64; arm64 U, as § 2 | Testable P. Failure handling: first-hand only on the Windows build when surveyed; now on Linux (§ 3.1) | adopt (§ 3.2) |
| Siril's colour calibration, PCC and SPCC from a local catalogue [26] | P | P | P; the SPCC catalogue is CC-BY-4.0 | U: 10.55 GB to fetch; `siril-cli` 1.4.5 never syncs the sensor database, only the window program does [27] | Failure handling U: tried once, it failed on the catalogue download | trial, later |
| Siril's Python scripts, such as AutoGradientRemoval [15][33] | ~: flags exist; the API is marked experimental | P for the repository | P | U: pip at first run | | trial, not needed |
| GraXpert [28] | P: `-cli -cmd background-extraction` | U: last stable release 2024-05-03, main branch still since 2025-01-01 | P as a program; its models CC BY-NC-SA 4.0 | x86-64 P, no arm64 build | | trial, not needed |
| StarNet2 command line [29] | P | P, one author | U: free to use, no licence text | x86-64 only | It paints what lies behind each star | optional, not in 080 |
| Cosmic Clarity, Seti Astro Suite Pro [30] | F for the application | P | F: models licensed only inside its own application | | | reject |
| astropy, photutils, scikit-image [31] | P as parts | P | P | P | A finish built from them is a build | glue only |
| RC-Astro tools [32] | P | P | P as a program | U | Paid: set aside by the owner's choice, not by the scorecard | not taken |
| VeraLux scripts [33] | F: window only | | | | | reject |
| Our own arithmetic (the first design's standard) | P | F: new code, about 120 KiB of numeric code to keep | P | P | It ran well on five stacks by rule | turned down by the owner |

**What the refuter changed.** 8 of 12 claims held. "The only official Linux build is x86-64" was wrong (the Siril team's PPA ships arm64 [12]), so the verdict reads adopt on x86-64, trial on arm64. The survey's reason to doubt colour calibration under `siril-cli` 1.4.5, a fix listed under 1.5.0, was a regression of the development branch; the real gap is that `siril-cli` never fetches the SPCC database [27]. Paid tools were set aside on cost, by choice, not by the rule. Added: Siril's own advice to take a plane out of each sub before stacking, ahead of any second gradient tool [25].

### 3.1 What the trials showed

- **The first rule-only finish was poor.** Siril's plane, neutral sky, asinh and auto-stretch on the baseline stack gave olive edges, red corners and 7.6 % of pixels with a colour at 0. Six rounds of looking made it good. The largest gain was not the stretch but a fall-off model built inside Siril from the green and blue background models and divided into all three colours: with no flats, the moonlit sky was about 14 % dimmer in the corners, equally in every colour. Four of the ten changes needed eyes. Photometric colour calibration accepted the reference sub's own solve, then failed when the catalogue download timed out (exit 1). The rule "the median star is white" turned the nebula blue, since the stars of this field are reddened.
- **Three rule-only recipes, with nobody looking until all were saved.** All three reproduced: the checker ran each again in new folders, 72 runs, all exit 0, and every JPEG was the explorer's byte for byte, twice.
  - **One script**, the winner: one `siril-cli` run, 77 commands, six places filled (the stack, the box's four numbers, the picture's name), no number worked outside Siril. It rests on two behaviours of Siril's pixel math, both tested: its statistics work each colour of a colour picture on its own, and they skip pixels that are exactly 0, which gives masked statistics with no glue. The manual states neither, so every finish prints a self-check.
  - **Safe flat**, second: equal on four stacks and better on the 0.5 s stack, but two to three calls, 13 numbers worked between them and 36 printed lines read by position.
  - **The trial's recipe**, third: a teal corner on all five, blue burnt on up to 0.41 % of the frame, and the burnt-white check failed on a field with no sky.
- **One script against the standard:**

| | 24 subs | 21 subs | 201 × 5 s | 202 × 0.5 s | Restack, 195 |
|---|---|---|---|---|---|
| Side by side | outer nebula a little dimmer | the same picture | the same picture | a lighter top-left corner | the same picture |
| Faint nebula shown (standard 1.00) | 0.69 | 0.90 | 0.96 | 0.81 | 0.91 |
| Sky, R / G / B of 255 (asked 30.6) | 30 / 30 / 30 | 29 / 30 / 31 | 29 / 30 / 30 | 29 / 30 / 30 | 29 / 30 / 30 |
| A colour at 0 (standard 0.54 to 0.60 %) | 0.53 % | 0.58 % | 0.63 % | 0.44 % | 0.60 % |

- Every hard check passed on all five, as the standard's did. Which fall-off model is nearer the truth is not established: no flat has been taken on this rig, and every model fitted from the picture takes some faint nebula.
- **What no recipe does.** On a box of the core alone, with no sky, the winner exits 0 with a fall-off model fitted to the nebula and a pale picture. A model fitted from the picture also mistakes a smooth glow that fills the field for fall-off: on made-up glow, the safe-flat explorer's degree 2 model kept about 40 of every 100 parts. Only a real flat, or a model kept from an emptier field, cures that.
- **The pre-flip runs** (47 runs: 44 exit 0, and three that were meant to fail). Spec 080's final script, with labelled printed figures and three saved pictures, gave the checker's pictures byte for byte on all five stacks. Writing out two `subsky` defaults the recipe had relied on changed no byte. Every bounded pick ran at both ends of its bounds. Two finishes failed a hard check, as they should: strength 50 burnt 1.41 % of pixels, and with the fall-off step off three of five stacks with sky left 3.3 to 4.4 % at a colour of 0. A settings file of three lines and the C locale changed no byte. A work folder the sandbox cannot see fails with status 1, and the Flathub build cannot see the machine's `/tmp`. On made-up stacks with the sky near 0, no picture passed in silence.
- A finish took about a seventh of the time of a stack from subs; the winner about half the trial recipe's.

### 3.2 Verdict for the finish (080)

**Adopt Siril 1.4, through `siril-cli`, as a separate program behind a picture engine port.** Integration surface and track record pass. Licence passes as a separate program, never linked. Packaging passes on Linux x86-64 and is untried elsewhere: the program's `check` verb is the first thing run on a new machine. It is testable through a simulated adapter, a stub program replaying 11 scrubbed captures of about 64 KB, and golden script text. Failure handling is now shown on this rig's stacks. Exit cost is low to medium: the recipe is Siril text, while the port, the checks and the records are not. What disappears: the first design's fall-off model, sky, black point and tone, about 120 KiB of numeric code. The adapter's wait and kill follow the ASTAP adapter's pattern (`crates/finder/src/imaging/astap.rs`).

Adopting it is the owner's approval under constitution § V, recorded in spec 080. Accepted with it: less faint nebula on shallow and very short stacks, the sky one level low, and no guard on a field with no sky beyond two warnings on the picture's line (§ 4).

## 4. What stays ours, and why

The owner asked for the least of our own arithmetic that works. Two pieces stay, each put to him as a decision (N4, N5), proposed and awaiting his answer.

- **Where each sub lay, and the box.** A map of 16 px cells from each stacked sub's rotation and shift in the stack record; the box is the largest box of the stack's shape in which every cell has 90 % of the subs, nearest the centre, less 8 px. Siril cannot know where the console laid each sub; only the stack record says. Siril's own framing works from its own registration only [7]. On real stack records the box is 78 % of the field for the 201-sub run, 85 % for the 0.5 s run and 95 to 97 % for the 24- and 21-sub runs. Geometry only, no pixel read; about 26 KiB of diff, estimated.
- **Checks on the saved pictures.** Our code decodes the JPEGs and counts bytes and tile medians: size, black, toned, white, sky, neutral, corners. A check by the program that made the picture proves little: Siril's own sky pixels are neutral and at the level asked by its own making. Read on the files, an untoned picture of a real stack passed every other hard check; the `toned` check catches it. About 35 KiB, estimated. Two shares a JPEG cannot hold, a colour at 0 and clipped cores, Siril prints, and the program reads them (N2).
- **One sum on printed numbers**: how deep the fall-off goes at the stack's corner, from four figures Siril prints. With the share of sky pixels, it puts "the object may fill the field" on the picture's line (N3). It read 1.10 on the core box against 0.24 to 0.28 on the five stacks.

## 5. The loop that chooses a finish

| Candidate | Integration surface | Track record | Licence | Other lines | Verdict |
|---|---|---|---|---|---|
| Siril headless as measure and recipe engine [5] | P within one series | P | P | Exit cost low for measures, high for the recipe | trial; now the finish |
| Claude Code's `claude -p` as the driver [42] | P | P | P as a separate service | Packaging P, x64 and ARM64 [47]; failure handling U | trial |
| A public PixInsight pipeline steered by a model [34] | P | ~: created 2026-02-08, one main author | P, MIT | Needs PixInsight and paid modules | patterns only |
| Siril MCP servers [36] | P | F: early or stale | P | | reject |
| starbash [23] | P | F: alpha | P, GPL-3.0 | Records its choices in a file the user edits and runs again | pattern only |
| photutils, SEP [41]; ASTAP `-analyse` [16] | P | P | P | Measures for 081 | not needed in 080 |
| A vision model as the only judge [38][39][40] | | | | | reject |

**What the sources show.**
- Every pipeline that needs no human, Siril's shipped scripts, AutoIntegrate and the smart telescopes [37], is a fixed recipe, not a search or a model. None claims its result is the best one.
- The public pipeline in which a model directs the finish keeps a stage with no model, holds its quality limits in code because a model may ignore a prompt, gives the model typed tools only, and keeps its model critic advisory until at least eight of the owner's rated pairs agree [34]. One of its tools silently did nothing, and bad pictures passed until a measure was written for each fault.
- On low-level picture quality one 2023 vision model scored about level with a junior human rater; a later row of the same table reads 0.81 against 0.74 junior and 0.82 senior. Of 24 models, the paper found only that one judging pairs better than single pictures [38]. Model judges disagree with themselves between runs, shown on text [39]. A whole stack reaches the model at about half scale (4,944 × 3,284 becomes 2,361 × 1,568); six tiles show it at full scale [40].
- In an earlier hand session the owner liked the result, but every taste step needed him, and two of his quality doubts came from comparing pictures stretched differently.

**What the refuter changed.** 9 of 12 claims held. The prior art had retired its scripted pipeline for a model-directed finish, and a second project finds a model useful for drafts and for searching settings, not yet for an unattended final [35]. So the assistant's role should not be fixed at inspector only; choosing finish settings inside typed bounds is allowed. "Pairs are judged better" holds for one 2023 model. Libraries and Siril's own stretch must be scored before any measure of our own [41].

**Verdict.** A rule's finish first, always, with no model in it. The observer, or an assistant the observer runs, may then make up to seven more finishes inside fixed bounds (a box inside the measured area, the fall-off step on or off, three tone values), each with a note, and accept one that passes every hard check. Code checks every finish whatever anyone says. There is no free-form command, no override and no flag that raises the cap. A recipe replays with no model.

## 6. How an assistant is run

| Candidate | Integration surface | Track record | Licence or terms | Other lines | Verdict |
|---|---|---|---|---|---|
| A. Claude Code on the owner's subscription [42][43] | P | P | P for one person's own runs; a product may not offer plan sign-in [44] | Unattended, the allow-list alone is not enough (below); bare mode, which ignores the subscription, is to become the `-p` default [42] | trial, by hand first |
| B. Tools only, for any client | P: MCP allows image content [48] | P | P | Failure handling U: how a picture counts toward the 25,000-token tool limit [46] | trial |
| C. A vision model on an API key in another harness [49] | P | P for the harness, U per model | P | Pictures in tool results unknown for each pairing; Claude Code does not support non-Claude models through a gateway [50] | trial, fallback |
| D. A model loop built into our program | n/a | F | P | An HTTPS client, a stored key and each provider's quirks in our code | reject |

**What the refuter changed.** 11 of 12 claims held. `dontAsk` still runs calls that need no approval, so an unattended run also needs `--tools ""`, `--strict-mcp-config` and `--permission-prompts none` [42]. B was scored adopt with an unknown line; by the rule it is a trial. The plan's monthly API credit lists Claude Code as not covered [45]. Missed routes, none taken: a keyed loop on the Messages API, the Agent SDK with a key, Managed Agents, a local vision model, `/goal`, MCP prompts, MCP tasks and channels.

**Verdict, and what changed after the surveys.** The picture program runs on another machine than the console, because no route serves an older run's files, a finish needs about twelve times the stack's size in work files for a moment, and it must not share memory with a live stack. So the tools are not MCP tools on the console but the picture program's own verbs: `check` and `make` for the owner; `finish`, `look` and `accept` for the chooser. Each prints one JSON object and exits 0, 1 or 2, and the chooser's verbs take a picture's id, never a path. The chooser is the observer's own Claude Code session on that machine, reading the JPEGs and running the verbs. The program holds no model, key or network client, and Siril runs with its network cut. Fallbacks: a pay-as-you-go key in the same session; another harness with a vision model; a text-only model can read only the checks; with no model the rule's finish stands. Unattended running and a pictures-only MCP endpoint are later work. No chooser session has been run yet.

## 7. The planetary flow

| Stage | Candidate | Integration surface | Track record | Other lines | Verdict |
|---|---|---|---|---|---|
| Capture | INDI's SER stream recorder [51] | P | P | Failure handling U: frame rate and dropped frames on this camera | trial |
| Capture | FireCapture [54] and others | F | | | reject |
| Stack | Planetary System Stacker, command line [52] | P, but it exits 0 when a job fails | P, weak: one maintainer, no code release since 2023 | Packaged by Debian | trial |
| Stack | AutoStakkert!4 [53] | ~: a command line exists, undocumented | P | Packaging F: Windows only | reject |
| Stack | Siril's planetary registration [7] | F: single point, shift only | P | | reject |
| Sharpen | Siril's wavelets and deconvolution [55] | P | P | The same adapter as 080 | adopt with 080 |
| Derotation | WinJUPOS; Seti Astro Suite Pro [56] | F: by hand, or in a window | | | none scriptable |
| Colours aligned | scikit-image `phase_cross_correlation` [57] | P | P | | trial before any build |

**What the refuter changed.** All twelve claims held on their facts. The survey's one build, aligning red and blue on green, did not follow the rule: an existing library call passes both lines. Seti Astro Suite Pro now derotates in its window, so "none found" became "none scriptable". The Barlow should be offered as 3× to 5×, not 4× or 5× [58].

**Verdict: a later spec.** Every stage differs from deep sky: video bursts of thousands of frames, grading, multi-point alignment, stacking the best tenth, and no stars to register on. The flow needs a Barlow, a video capture at the scope node and a lucky-imaging stacker, none of which exists here. At prime focus Mars is 16 px across (inferred from its 8.9″ and 0.548″ a pixel). Spec 060 already put a planet's stack in "a spec of its own" (`specs/060-goto-and-track-follow-a-planet/spec.md`). The planet spec can share 080's records, verbs and Siril adapter. Until then `make --new` skips a run whose target is a planet.

## 8. What a caller of Siril must do

The adapter's rules, from the failure runs and the pre-flip runs:
- A new, empty work folder for every call, removed however the call ends. Siril builds sequences from whatever files it finds, trusts star lists a kill cut short, and sweeps in stale links: one resume stacked 4 of 12 subs and exited 0.
- Generate the script, never pass one through, and put `requires` first.
- Success is all of: the process ended by itself with status 0; the success line is there and the failed line is not; every expected line and printed figure is there; every output is whole, of the size asked, and decodes.
- Check the inputs ourselves. Siril writes in place under final names, so a killed run leaves a truncated stack with a whole header, and its messages do not name the bad file.
- Under Flatpak, launch with `--die-with-parent`: killing the wrapper alone left Siril running to the end of its script.
- Two failure shapes: a refused command prints `Error in line N`; a command that fails while working prints no such line. Report the last `Running command` line and the last `log:` lines. Read only whole `log:` lines; standard error is noise.
- Run in the C locale, with a settings file of our own written into the work folder.

## 9. Not established

- Siril 1.4 on arm64, on another machine or another release (1.4.6 is due).
- The finish on another object, a dark sky, a field the object fills, or after the coma corrector. Every constant and limit comes from M42 under a bright Moon.
- Which fall-off model is nearer the truth. No flat has been taken on this rig.
- A Siril stack of thousands of subs, of the 0.5 s set, or of a cloudy night.
- What Siril prints on a full disk.
- Colour calibration from a local catalogue under `siril-cli`.
- `check` on a folder under the machine's `/tmp` itself; a stand-in was run.
- How much of a week's plan limit a chooser session takes, and how well any model judges a deep-sky picture.
- Planetary System Stacker headless on arm64; INDI's recorder at a small region on this camera.

## 10. The owner's decisions

Agreed on 2026-12-15:
- The finish is Siril's (D2), in his words above, and its rule finish is good enough as it stands (N1).
- 080 finishes each run's saved stack; restacking every sub is 081 (D1).
- The program runs on any machine with Siril 1.4 and a copy of the stacks: Linux x86-64 first, the rest untried and said so (D3).
- An accepted picture is copied to a delivery folder the observer names (D4).

Proposed, awaiting the owner:
- N2: Siril prints the share of pixels with a colour at 0; our count on the JPEG stays as a second, gross reading.
- N3: a field with no sky is said on the picture's line, and the rule keeps the fall-off step. On the core box the step off was not plainly better.
- N4 and N5: keep the two pieces of § 4.
- N6: a picked box stays inside the measured area.
- N8: the pick is named `--fall-off`, and the glossary gains *fall-off*, since a *flat* is a frame.

## Sources

[1] Siril download — https://siril.org/download/
[2] Siril change logs — https://gitlab.com/free-astro/siril/-/raw/1.4/ChangeLog , https://gitlab.com/free-astro/siril/-/raw/master/ChangeLog
[3] Siril repository, tags, AUTHORS — https://gitlab.com/free-astro/siril , https://gitlab.com/free-astro/siril/-/tags , https://gitlab.com/free-astro/siril/-/blob/1.4.5/AUTHORS
[4] Siril headless use — https://siril.readthedocs.io/en/stable/Headless.html
[5] Siril command reference — https://siril.readthedocs.io/en/stable/Commands.html
[6] `siril-cli` and its script runner, 1.4.5 — https://gitlab.com/free-astro/siril/-/blob/1.4.5/src/main-cli.c , https://gitlab.com/free-astro/siril/-/blob/1.4.5/src/core/command_line_processor.c
[7] Siril stacking and registration — https://siril.readthedocs.io/en/stable/preprocessing/stacking.html , https://siril.readthedocs.io/en/stable/preprocessing/registration.html
[8] Siril's open-file limit, 1.4.5 — https://gitlab.com/free-astro/siril/-/blob/1.4.5/src/core/OS_utils.c
[9] Siril merge request 1108 (weighting in 1.4) — https://gitlab.com/free-astro/siril/-/merge_requests/1108
[10] Flathub, Siril — https://flathub.org/apps/org.siril.Siril , https://flathub.org/api/v2/summary/org.siril.Siril
[11] Debian and Raspberry Pi OS archives — https://packages.debian.org/search?keywords=siril&searchon=names&suite=all&section=all , https://archive.raspberrypi.com/debian/dists/trixie/main/binary-arm64/Packages.gz
[12] Other arm64 builds of 1.4.5 — https://hydra.nixos.org/job/nixpkgs/trunk/siril.aarch64-linux/latest , https://api.launchpad.net/1.0/~lock042/+archive/ubuntu/siril?ws.op=getPublishedBinaries&status=Published&binary_name=siril&exact_match=true
[13] Repology, Siril — https://repology.org/project/siril/versions
[14] Siril live stacking — https://siril.readthedocs.io/en/stable/Livestack.html
[15] Siril Python scripts — https://siril.readthedocs.io/en/stable/scripts/Python-scripts.html , https://gitlab.com/free-astro/siril-scripts
[16] ASTAP — https://www.hnsky.org/astap.htm
[17] DeepSkyStacker — https://github.com/deepskystacker/DSS/releases
[18] PixInsight requirements — https://pixinsight.com/sysreq/
[19] Astro Pixel Processor forum, on automation — https://www.astropixelprocessor.com/community/windows/automating-app-workflow-with-n8n-scripts-seeking-solutions/
[20] ccdproc, astroalign, reproject — https://pypi.org/project/ccdproc/ , https://astroalign.quatrope.org/en/latest/ , https://pypi.org/project/reproject/
[21] AstrOmatic tools; Debian arm64 index (Gnuastro) — https://github.com/astromatic/swarp , https://github.com/astromatic/scamp , https://deb.debian.org/debian/dists/trixie/main/binary-arm64/Packages.xz
[22] Smaller stackers — https://github.com/mlnoga/nightlight , https://github.com/gronki/aquila , https://github.com/BenJuan26/OpenSkyStacker , https://github.com/art-den/astra_lite
[23] starbash — https://github.com/geeksville/starbash , https://pypi.org/pypi/starbash/json
[24] Siril paper, JOSS — https://doi.org/10.21105/joss.07242
[25] Siril pixel math; background extraction — https://siril.readthedocs.io/en/stable/processing/pixelmath.html , https://siril.readthedocs.io/en/stable/processing/background.html
[26] Siril colour calibration and its catalogue — https://siril.readthedocs.io/en/stable/processing/color-calibration/spcc.html , https://siril.readthedocs.io/en/stable/processing/color-calibration/pcc.html , https://zenodo.org/api/records/14738271
[27] Siril 1.4.5's database sync, in its window code — https://gitlab.com/free-astro/siril/-/raw/1.4.5/src/gui/callbacks.c
[28] GraXpert — https://github.com/Steffenhir/GraXpert , https://api.github.com/repos/Steffenhir/GraXpert/releases?per_page=10 , https://raw.githubusercontent.com/Steffenhir/GraXpert/main/licenses/BGE-Model-LICENSE.html
[29] StarNet — https://starnetastro.com/cli-tools/starnet/ , https://starnetastro.com/documentation/starnet/command-line-tool/
[30] Seti Astro Suite Pro — https://raw.githubusercontent.com/setiastro/setiastrosuitepro/main/README.md
[31] astropy, photutils, scikit-image — https://pypi.org/pypi/astropy/8.0.3/json , https://docs.astropy.org/projects/photutils/en/stable/user_guide/background.html , https://scikit-image.org/docs/stable/api/skimage.restoration.html
[32] RC-Astro — https://www.rc-astro.com/software/
[33] Siril scripts: VeraLux, AutoGradientRemoval — https://gitlab.com/free-astro/siril-scripts/-/raw/main/VeraLux/VeraLux_HyperMetric_Stretch.py , https://gitlab.com/free-astro/siril-scripts/-/raw/main/processing/AutoGradientRemoval.py
[34] pixinsight-mcp — https://github.com/aescaffre/pixinsight-mcp
[35] kvsankar/pixinsight — https://github.com/kvsankar/pixinsight
[36] Siril MCP servers — https://github.com/taco-ops/siril-mcp , https://glama.ai/mcp/servers/amwbz0mmbx
[37] Pipelines with no human — https://gitlab.com/free-astro/siril-scripts/-/raw/main/preprocessing/Seestar_Preprocessing.ssf , https://ruuth.xyz/AutoIntegrateInfo.html , https://help.dwarflab.com/docs/Advanced-Operations1?locale=en
[38] Q-Bench — https://github.com/Q-Future/Q-Bench , https://arxiv.org/abs/2402.07116
[39] Rating Roulette — https://arxiv.org/abs/2510.27106
[40] Claude vision — https://platform.claude.com/docs/en/build-with-claude/vision , https://platform.claude.com/docs/en/build-with-claude/vision-coordinates
[41] photutils, SEP — https://pypi.org/pypi/photutils/json , https://pypi.org/pypi/sep/json
[42] Claude Code: headless, permission modes, CLI reference — https://code.claude.com/docs/en/headless , https://code.claude.com/docs/en/permission-modes , https://code.claude.com/docs/en/cli-reference
[43] The Agent SDK and `claude -p` on a Claude plan — https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan
[44] Claude Code legal and compliance — https://code.claude.com/docs/en/legal-and-compliance
[45] API credits for subscribers — https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers
[46] Claude Code and MCP — https://code.claude.com/docs/en/mcp
[47] Claude Code setup — https://code.claude.com/docs/en/setup
[48] MCP specification, tools — https://modelcontextprotocol.io/specification/2025-11-25/server/tools
[49] Other harnesses and vision models — https://github.com/openai/codex/pull/5600 , https://github.com/aaif-goose/goose , https://api-docs.deepseek.com/guides/vision , https://docs.z.ai/guides/llm/glm-5.4
[50] Claude Code LLM gateway — https://code.claude.com/docs/en/llm-gateway
[51] INDI stream recorder — https://github.com/indilib/indi/blob/master/libs/indibase/stream/streammanager.cpp , https://docs.indilib.org/drivers/standard-properties/
[52] Planetary System Stacker — https://github.com/Rolf-Hempel/PlanetarySystemStacker , https://tracker.debian.org/pkg/planetary-system-stacker
[53] AutoStakkert — https://www.autostakkert.com/wp/download/ , https://www.autostakkert.com/wp/?p=548
[54] FireCapture — https://www.firecapture.de/
[55] Siril wavelets and deconvolution — https://siril.readthedocs.io/en/latest/processing/atrouwavelets.html , https://siril.readthedocs.io/en/stable/processing/deconvolution.html
[56] Derotation — https://jupos.org/gh/download.htm , https://github.com/setiastro/setiastrosuitepro/releases/tag/V2.2.1
[57] scikit-image registration — https://scikit-image.org/docs/stable/api/skimage.registration.html
[58] Sampling — https://dehilster.info/astronomy/optimal_focal_ratio_part_2.php , https://www.astropix.com/books/GDPI/CHAPTER1/107.HTM
