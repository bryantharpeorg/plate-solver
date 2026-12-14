# An imaging plan: several imaging targets, run while the observer is indoors

Research notes gathered on 2026-12-13 for a feature not yet specified. The owner wants to enter several targets, give each one a share of the night, set the telescope up, and let it image all night while they stay indoors, near the telescope but free to walk away. This note gathers facts and options for the specs that follow. The owner answered its decisions on 2026-12-13 (§ 9). External claims cite a numbered source from the list at the end. Repository claims cite a path and line.

**Markers**
- **(inferred)**: a deduction or arithmetic from cited facts. **(est.)**: an estimate from stated assumptions.
- **[search]**: seen only as a search engine's extract. A lead, not a fact.
- **not found**: looked for and not established; collected in § 8.
- Every figure was recomputed for this note. Field figures come from the owner's field logs of 2026-11-26, 2026-11-29 and 2026-12-07, which are kept outside this repository, measured with scripts that are not in it either.

**In short**
- **Build it; nothing proven fits.** N.I.N.A. runs only on Windows. Ekos, INDIGO and CCDciel each drive their own mount and camera, and INDIGO's scheduler is a month old and in no release (§ 4).
- **Most of the parts exist.** A run's own limits, a sub count or a stacking time, can serve as a target's share. The console has the ephemeris for rise, set and twilight, and every step is already an MCP tool (§ 1).
- **What is missing** is an order between runs, a stop at dawn, a safe rest before sunrise, a horizon, and a way to reach the observer indoors (§ 1).
- **How others choose.** Most schedulers start a target only if it can run long enough, wait while nothing is up, end at astronomical dawn, and know the local horizon (§ 5).
- **The ordering rule, measured.** Eight winter targets were run over a December night under four rules (§ 3). Taking the target that sets soonest gave every target its share in every typed order tried. Taking the first target in typed order did so in only 38% to 59% of orders. A fixed timeline left up to 7.1 of 11.2 dark hours idle.
- **Trees.** At the driveway site, trees hide targets well above the minimum altitude, and a plan that knows only altitude will keep sending the telescope into them (§ 2, § 7). The owner left trees out of this round: the plan's first site has none at a height that matters (§ 9).
- **Alerts.** A page served over plain HTTP on the home network cannot alert a phone. A self-hosted ntfy server on the Pi can reach an Android phone with no internet, and is worth a one-night trial (§ 4, § 6).
- **The end of the night is a safety step.** A tube left where it stops can have the Sun cross its line of sight later that day, and after sunrise no move is allowed. So the night must end with a move made before sunrise (§ 7).
- **Prove one long run first.** No run has yet lasted an hour in the field (§ 2). One unattended two-hour run is the cheapest proof the plan needs.

## 1. What the console has today

**One imaging run, one target** (`crates/finder/README.md:2279-2433`)
- A run goes from the session's target to a saved stack: GoTo, Track, a first frame, the focus check, centring by imaging solves, then stacking. It ends at the first of a sub count (`subs`, 1 to 100,000), a stacking time (`duration_s`, 1 to 43,200 s, default 7,200 s), or a fault (`crates/finder/README.md:2356-2361`).
- Stacking time counts from the start of stacking and includes the tracker's pauses (`crates/finder/README.md:2359-2361`). So a time share near the zenith, where Track pauses for the keyhole above 88° (`crates/finder/src/tracking.rs:61`), buys fewer subs than the same time elsewhere; a sub-count share does not (inferred).
- 17 endings, each with a reason word, a message and the mount's state afterwards (`crates/finder/README.md:2328-2349`).
- The focus check goes on by itself when focus is `good`, and with a warning when it is `slightly_soft`, within 30% of the record. Otherwise it pauses for the observer for up to 15 minutes, then ends the run `focus_timeout` (`crates/finder/src/imaging/run.rs:1163-1180`; `crates/finder/README.md:1540-1543`, `:2311-2317`, `:2345`). It pauses on `clearly_out`, but also on `unmeasurable`, a frame that measures nothing, and on `no_record`. So a cloud over a run's first frames becomes a 15-minute focus pause, not a failed sub (inferred).
- A console that exits mid-run leaves the subs and a `run.json` without an ending, and the old run cannot be resumed (`crates/finder/README.md:2427-2433`).
- When the run was specified, "plans of several targets, schedules, and a run that resumes after the console restarts" were out of scope (`specs/037-imaging-run/spec.md:1009-1010`). 037 also looked at Ekos's scheduler and sequencer and turned them down: KStars "would replace the console as the place the run is driven" (`specs/037-imaging-run/plan.md:106`).

**What a plan could reuse (inferred from the code)**
- A run's two limits already express a target's share of the night.
- `ephemeris::next_times` gives the next rise, transit and set of any place at a given altitude, searching today's and tomorrow's UT dates (`crates/finder/src/ephemeris.rs:376-384`). The session's guidance already uses it for the target's times at the minimum altitude (`crates/finder/src/pushto.rs:143`). `ephemeris::on_date` gives one UT date's events (`crates/finder/src/ephemeris.rs:354`). `night_start` finds the end of astronomical twilight for the simulator's clock (`crates/finder/src/simulate.rs:148-151`).
- The Sun (`crates/finder/src/ephemeris.rs:152`, `crates/finder/src/goto.rs:145-153`) and the seven planets (`crates/finder/src/planets.rs:76`) are computed in the console. The Moon is not.
- `longest_exposure` gives the longest sub that field rotation allows at a place and time (`crates/finder/src/ephemeris.rs:105`).
- GoTo keeps the night's cable travel within one turn either way, and takes the long way round when it must (`crates/finder/src/goto.rs:544`, `:664`; test at `:1452`).
- Every step a plan takes is already an MCP tool: `set_target`, `start_imaging_run`, `get_imaging_run`, `stop_imaging_run`, `get_guidance`, `goto_axis_position`, `continue_imaging_run`, `set_tracking`, `stop` and `get_status` (`crates/finder/src/mcp/tools.rs`). So a plan could be driven from outside the console with no change to it (inferred).

**What a night left alone is missing**
- A list of targets, and an order between them.
- A horizon. Pointable means at or above one minimum altitude for the whole sky (`GLOSSARY.md`, Pointable; `crates/finder/src/pushto.rs:48-55`), and a horizon that varies by direction is out (PRODUCT.md § Capabilities). A keep-out arc for GoTo is out of scope too (`specs/076-small-faults-need-no-hand/spec.md:174`).
- An end of night before sunrise. The Sun guard refuses moves, and ends Track, only once the Sun's centre is at −0.83° (`crates/finder/src/goto.rs:510-512`, `:997-999`; `crates/finder/src/tracking.rs:1119-1120`): sunrise as the almanac defines it, 16′ of solar radius plus 34′ of refraction [1]. From astronomical dawn (Sun 18° down [1]) until then, a run keeps stacking a brightening sky (§ 2).
- A safe rest at the end. After a sub count or a time limit the run leaves Track on (`crates/finder/README.md:2333-2334`), and the mount tracks until the Sun guard stops it at sunrise. From then on no move is allowed, so the tube stays wherever it stopped through the day (§ 7).
- A call to the observer. The page and MCP report everything, but only to someone looking.
- An answer to the focus pause when nobody is there.
- An answer to a run that waits for Track. After a fault that outlasts Track's 10 s restart, a stacking run waits in `paused_by_tracker` until someone turns Track on, or until its time limit (§ 7).
- A move to a direction. A direct axis move takes one axis to an axis position (`crates/finder/src/mcp/tools.rs:743-768`); a rest stated as a direction on the sky is new code (§ 7).
- A settled rule for a lost network. On the Pi 5 rig a Wi-Fi drop no longer stops the mount, and how to treat it is "still an open decision" (`docs/architecture.md:268-270`, `docs/safety-and-security.md:52-54`).
- Cover for a scope node that dies. The safety page says a crash, `kill -9` or a power cut ends the node without a stop, so "keep the mount's power switch within reach" (`docs/safety-and-security.md:41-47`). Since then, 073 has made the node stop both axes on every connect to the mount's board (`specs/073-faults-stop-safely-and-say-so/spec.md:570`, landed as #572). The node's documented service also restarts it one second after it exits (`docs/guide/scope-node.md:193-194`). Together these should stop the mount within a few seconds of a node crash (inferred, untested). The guide's unit lacks `StartLimitIntervalSec=0`, which the node's README says is needed because systemd gives up after 5 starts in 10 s (`docs/guide/scope-node.md:182-197`, `crates/scope-node/README.md:436-445`), so the cover holds for one crash, not a crash loop. A Pi that hangs without exiting, or a power cut to the Pi alone, is not covered. How the console itself is restarted on the rig is not in this repository.

**Words.** In the glossary an imaging run is the whole procedure for one target. It lists "sequence" and "job" as words to avoid for one (`GLOSSARY.md:127-129`). A list of runs for one night needs a term of its own. "Imaging plan" is free, and the owner chose it (§ 9).

## 2. What the field nights show

**From one target to the next**
- GoTo on 12-07 took 19 to 56 s from the first logged sample, up to 5 s after the press, to `done`, for moves of 14° to 32° (six GoTos, one to five corrections each).
- A run's lead-in, from the press to stacking, took 20 s on M77. Track was already on there, focus was slightly soft, and no centring try was needed. On M42 it took 155 s: focus was clearly out, the observer pressed Go anyway, and one centring try was needed. Two runs on 11-29 ended `camera_failed` before stacking.
- So a change of target costs about one to four minutes when nothing goes wrong (inferred from eight events, too few to design to).

**Trees** (field report of 12-07, N9 and the night's log)
- A GoTo to M45 at about 41° up in the east failed after 57 s, "no frame solved after settling": M45 was behind the trees.
- NGC 752, 67° up, solved and framed, but stood partly behind a tall tree.
- M37 was behind a tree.
- A GoTo of about 88° took the short way through the north and was stopped by hand as it headed into the trees.
- So at this site a target can be hidden well above the minimum altitude. The console cannot tell a tree from a cloud: both read as frames that do not solve (inferred).

**How long anything has run alone**
- The longest stack was 22.8 min: 201 of 206 subs on M42, 11-26. On 12-07, a run stacked for 10.3 min (86 subs), then three stacks followed under one Track: about 2, 20 and 20 min, the last tracked for only 16.
- The longest unbroken Track was about 55 min, on 12-07. It ran from the M42 run's centring, about 2 min after its press, until a mount exchange of about one second ended Track `link_lost`. The stack then ran untracked and silent for about 4 min (field report N20). Track on M42 ran about 53 min on 11-29, ended by the observer. 073 now rides out such a stall and restarts Track within 10 s. No field night has run since 073 landed.
- No run, stack or Track has yet lasted an hour in the field.
- Focus: over the last 33 min of 12-07 (248 subs with a reading, the last 4 min untracked), ten-minute medians stayed between 6.24″ and 6.35″, while single stacked subs read 5.69″ to 7.77″. Earlier that night, at 63° to 69° up, the star size in 5 s subs read 4.9″ and, 27 min later, 6.0″. The 6.0″ stack coincided with a tracking excursion (field report N18), so its stars were trailed. Carried for altitude by the console's own airmass rule (`crates/finder/README.md:1549-1554`), the readings from 9:11 PM to 10:45 PM agree to within 0.3″ (the second reviewer's computation). So the night shows no drift over 94 minutes. Drift over a whole night is still unmeasured.

**How long a night is.** Computed for this note from cos H = (sin h − sin φ sin δ)/(cos φ cos δ), with δ = ±23.44° at the solstices and 0° at the equinox, h = −18° for dark and −0.833° for sunrise [1].

| Latitude | Dark (Sun below −18°): Dec / Mar / Jun | Astronomical dawn to sunrise: Dec / Jun |
|---|---|---|
| 30° N | 10.9 / 9.2 / 6.7 h | 1.43 / 1.61 h |
| 35° N | 11.2 / 9.0 / 5.9 h | 1.51 / 1.79 h |
| 40° N | 11.4 / 8.8 / 4.9 h | 1.63 / 2.06 h |
| 45° N | 11.7 / 8.5 / 3.3 h | 1.78 / 2.56 h |

## 3. Four ordering rules on real targets

The test list is eight targets from the owner's field nights and a typical winter list, in the order an observer might type them: M42, M45, M77, M74, NGC 752, M1, M81, M51. The night is 2026-12-19 at a generic 35° N, 11.2 h of dark. Each change of target costs 3 min (§ 2), time steps by one minute, and every target asks for the same share. The four rules:

- **Timeline**: each target gets its slot in the order typed, whether or not it is up.
- **List order**: take the first target in the list that is pointable now and has some of its share left. Run it until its share is spent or it sinks below the minimum altitude. When none is pointable, wait.
- **Sets first**: as list order, but take the pointable target that sinks below the minimum altitude soonest.
- **Highest**: take the highest target now, and decide again every 30 min.

| Asked | Minimum altitude | Timeline | List order | Sets first | Highest |
|---|---|---|---|---|---|
| 8 × 1 h | 15° | 7.2 h imaged, 7/8 done, 3.6 h idle, mean alt 53° | 8.0 h, 8/8, 2.8 h idle, 49° | 8.0 h, 8/8, 2.8 h, 60° | 7.5 h, 7/8, 3.3 h, 57° |
| 8 × 1 h | 30° | 6.6 h, 6/8, 4.2 h, 56° | 8.0 h, 8/8, 2.8 h, 53° | 8.0 h, 8/8, 2.8 h, 61° | 7.5 h, 7/8, 3.3 h, 59° |
| 8 × 2 h | 15° | 6.7 h, 2/8, 4.2 h, 43° | 10.8 h, 4/8, 0 h, 39° | 10.8 h, 4/8, 0 h, 45° | 10.5 h, 5/8, 0.4 h, 67° |
| 8 × 2 h | 30° | 3.8 h, 1/8, 7.1 h, 59° | 10.8 h, 5/8, 0 h, 53° | 10.8 h, 3/8, 0 h, 51° | 10.5 h, 5/8, 0.4 h, 67° |

Idle is dark time with nothing imaged; changes of target, 0.3 to 0.4 h a night, are in neither figure. Done is a target given its whole share. Every rule changes target six to eight times; a 3 min change is charged only when the target changes.

- A timeline in typed order left 0.8 to 1.4 h more idle than list order and sets first on the 1 h nights (8 h asked of 11.2 h), and 4.2 to 7.1 h on the 2 h nights. M42 is typed first and climbs past 30° only 2.2 h after dark. A timeline works only when the observer orders and times the list well.
- In this typed order, list order and sets first imaged the same hours. With time to spare, sets first kept targets higher: a mean of 60° against 49° to 53°.
- **The typed order matters to list order even with time to spare.** Over every one of the 40,320 orders of these eight targets (computed by both of this note's reviewers: 23,760 and 15,360 of 40,320), list order gave all eight their 1 h share in 59% of orders at 15° and 38% at 30°. The others finished 6 or 7. A target typed late that sets early, such as M74 or M77, was starved. Sets first gave all eight their share in every order, at a mean of 59° to 61°. It uses the typed order only to break ties, so this is nearly one schedule, not 40,320 trials.
- **Sets first held up elsewhere** (the second reviewer's runs): at 30° and 40° N, on two other dates, and on 3,400 random lists of other targets with equal shares, it never failed where some typed order under list order succeeded. With unequal shares it starved a short-window target on 2 of 1,600 lists, because a run in progress is not interrupted.
- When more was asked than the night held, list order finished the targets typed first, so the order was the priority. Sets first finished whatever set early: 3 or 4 of 8, against 4 or 5.
- Highest-first imaged 0.3 to 0.5 h less. It left an early-setting target (M77) unfinished, but kept targets 14° to 28° higher on the over-full nights and finished 5 of 8 there.
- A page can show the expected night before the start by running the chosen rule over the ephemeris, as these tables were made. An over-full or badly ordered list then shows which targets will not get their share.
- Limits: one night, one latitude, equal shares, no clouds, no failures, no horizon, a fixed 3 min per change, and the Moon ignored. With an illustrative block of trees (azimuth 20° to 100° below 70°, not the real horizon), even a rule that knew the horizon gave only 7 of 8 their share on the 1 h nights. An altitude-only rule would try M81 and M51 for 4 to 5 h while they stood behind it (the reviewer's run).

## 4. Existing software (adopt-first survey)

**Capability.** Plan a night of several imaging targets, each with a share (a time, a sub count or a time window), and run them in turn unattended: wait for a target that is not up yet, move on when one finishes, sets or fails, stop at dawn, end the night safely, and tell the observer indoors when they are needed. The host is this project's Rust console on a Raspberry Pi 5 or Linux x86-64. The console already does GoTo, Track, plate solving, the focus check and live stacking, and its mount is not on INDI, ASCOM or INDIGO. A whole-system candidate is useful only if it can call this console per target instead of its own mount and camera modules.

Scored on the adoption scorecard. Each score was then checked by a second reader, working from a fresh context, who tried to prove it wrong; the corrections are folded in and listed below the table. P is pass, F fail, U unknown, ~ partial.

| Candidate | Integration surface, for this capability | Track record | Licence | Packaging (arm64 and x86-64 Linux) | Other lines | Why not adopted |
|---|---|---|---|---|---|---|
| N.I.N.A. Advanced Sequencer | ~ A desktop program with no command line. A third-party plugin offers an HTTP API to load, start and stop a sequence, and its README says breaking changes "often occur" in minor versions [2][3]. An External Script step runs any program per target, and a non-zero exit fails the step [4] | P: 75 contributors, release 3.2 published 2025-11-27, pushed 2026-12-13 [5][6] | P as a separate program (MPL-2.0) [6] | **F**: "Windows 10 (64 bit) or later" [7] | Simulator P [8]; failure handling P: Attempts and On-error per step [9] | Cannot run on the Pi or a Linux console |
| Target Scheduler (N.I.N.A. plugin) | ~ A read-only API, "preliminary" and "not protected in any way" [10]; a write API is only a proposal [11]. It slews and centres with N.I.N.A.'s mount before its per-target containers run, and it takes the subs itself [12] | ~ Since 2023; 2 contributors; 5.11.0.0 on 2026-11-05 [13][14] | P (MPL-2.0) [14] | **F** (needs N.I.N.A.) [7] | Progress kept in a database [15] | Windows only; takes the camera |
| KStars Ekos Scheduler | **F** for this capability. D-Bus methods load, start and stop the scheduler [16], but every job ends in Ekos's own Capture module, which drives the INDI camera [17]. The capture scripts' exit codes are only logged, so a script cannot skip or fail a job, whatever the manual says [18][19]. D-Bus needs a running KStars window: it has no headless mode [20] | P: 302 contributors, 3.8.6 on 2026-12-01 [21]; Flathub builds for aarch64 [22] | P as a separate program (GPL-2.0-or-later) [23] | P (Debian and Raspbian carry 3.6.2) [24] | Testable P: tests drive the scheduler against mock modules over D-Bus [25]; failure handling P/~ [26][27] | Would take over the camera and the imaging run (as 037 found) |
| INDIGO Scheduler agent | **F**: tasks run INDIGO's own mount and imager agents, and its scripting engine has no way to call a program or an HTTP endpoint [28][29] | **F**: first commit 2026-11-12; 148 commits, 91% by one author; "Status: Under development"; in no release [30][31] | P (BSD-style; reads as BSD-2-Clause) [32] | **F**: the arm64 package has no scheduler agent [33] | Simulator P [31]; failure handling designed, not yet field-tested [28] | Unreleased, and drives its own devices |
| CCDciel | P: JSON-RPC 2.0 on a socket or HTTP POST, with `Sequence_start` and `Sequence_stop`, since 2021 [34]. A per-target Python script gets the target's name and place, and exit code 2 skips the target [35] | ~ 10 contributors, but 99.4% of 4,610 commits by one author; README still "beta"; 0.9.97 on 2026-07-15 [36][37] | P as a separate program (GPL-3.0-or-later; its README says GPLv2) [36] | P (arm64 in its unstable apt channel) [38] | Failure handling ~ ("Do not start if it cannot be done completely") [35] | One author; would take the camera; would duplicate the run |
| Polaris (a headless rewrite of N.I.N.A.) | ~ A documented REST API, and per-step HTTP and script calls [39] | **F**: created 2026-05-20; 99% of 3,458 commits by one author [39] | P as a separate program (AGPL-3.0) [39] | P (arm64 .deb; tested on a Pi 5, by its README) [39] | Simulator P [39] | Seven months old, one author |
| astroplan (Python) | ~ A planning library only; it runs nothing [40][41] | P: 56 contributors, 47,210 downloads last month, a refereed paper; last release 0.10.1 on 2024-08-13 [42][43] | P (BSD-3-Clause) [44] | P (in Debian trixie) [45] | Failure handling F: it only plans | The console already has the ephemeris a plan needs |
| RTS2, chimera, LCO adaptive scheduler, pyobs, PANOPTES POCS, Astra | Each drives its own device stack; none calls an outside program per target [46][47][48][49][50][51] | Varies | GPL or MIT | RTS2 F (packages for Ubuntu 18.04 and older) [52]; chimera source only | — | Observatory systems that would replace the console |
| Rust crates | None schedules observations; `skymath` and `solar-ephemeris` are ephemeris blocks [53] | — | — | — | — | Nothing to adopt |

**What the refuter changed**
- INDIGO's scheduler moved from pass to fail on integration surface, track record and packaging. It is a month old and in no release [30][33].
- CCDciel moved from unknown to pass on integration surface: it has a JSON-RPC interface [34]. Its track record stays partial.
- Ekos's per-target scripts are weaker than its manual says: their exit codes are ignored [18]. Its testability moved to pass [25].
- Smaller corrections: Target Scheduler has seven event containers, not five, and its issue #19 was closed and was not its fault. RTS2's packages stop at Ubuntu 18.04. Python 3.12 is required only by astroplan's unreleased branch.
- Missed candidates scored: Polaris, Astra, seestar_alp, Skotiq, Galileo, PI.N.S. and pyscope. None passes both integration surface and track record.
- One route the table does not score: if the console served an ASCOM Alpaca telescope device [54], N.I.N.A., CCDciel or Polaris could slew through it over HTTP. Each would still own the camera and the imaging run, which ADR-0002 keeps in the console (inferred).

**Verdict: build.** No candidate passes both of the first two lines with no other line failing:
- N.I.N.A. and Target Scheduler fail packaging.
- Ekos and INDIGO fail integration surface for this capability, and INDIGO fails track record too.
- Polaris fails track record.
- CCDciel's track record is one author's.
- astroplan only plans.

Every whole-system candidate would also take the camera and the run from the console, which is 037's reason for building the run (`specs/037-imaging-run/plan.md:106`). What can be adopted is the alert path (§ 6). The design ideas in § 5 can be borrowed as rules; no code needs copying.

**The alert path, scored on the same lines**
- ntfy: integration P (HTTP publish) [55]. Track record P: created 2021-10-23, about 36,000 stars, release v2.38.4 on 2026-12-08 [56][57], with 2,240 of the commits by its maintainer [56]. Licence P, and a separate program anyway [58]. Packaging P [59]. Testable P: a stand-in server records the requests (inferred). Failure handling U: how the Android app recovers after the network drops at night was not read.
- Gotify: integration P [60]. Track record P: created 2018-01-15, release v3.2.0 on 2026-12-04, one main author [56][61]. Licence P (MIT) [61]. Packaging P [62]. Testable P (inferred). Failure handling U; and battery optimisation kills its Android app [63].
- So both are **trial**. The cheapest experiment that settles the unknown line: leave the phone indoors overnight, subscribed to a server on the Pi, while a timer publishes every 15 minutes, and count what arrives.

## 5. How established schedulers behave

**Picking what runs next**
- N.I.N.A.'s Target Scheduler plans "the 'next' step only", and its container "runs a loop to call the planner to get the next plan" [64]. It filters candidates by visibility over the project's minimum time, then by meridian window, maximum altitude, the Moon and twilight, and scores what is left. The default weights include Setting Soonest 50 and Target Switch Penalty 67 [64]. "If no targets can be imaged now but at least one could be imaged later, then a Wait plan is returned"; when nothing is left, "an empty plan is returned" and the night is done [64].
- Ekos takes priority from the table's row order. Its greedy mode "tries to run lower priority jobs when no higher priority job can run" [65][26], replans every second, and can pre-empt a running job [65].
- INDIGO's scheduler, in its design of 2026-12-05, decides only between tasks. A task is eligible only if all its constraints hold "over the whole interval from now to now + @duration", sampled every 5 min, and "Tasks are not preemptible, except by urgent tasks and their own sky conditions" [28]. Its design surveys Ekos, SGP, Target Scheduler, Voyager and ACP, and it "deliberately leaves out continuous greedy preemption, anti-thrashing settings and frame-level resume" [28]. It also notes that its score "has no aging term", so "a task that loses at every start gets no runs at all" [28].
- CCDciel "support[s] only sequential processing of the targets" [35]. Each target has a begin and an end (a time, its rise or set, or the meridian) and a repeat count; "Do not start if it cannot be done completely" is an option [35].
- SGP runs targets in list order, each with an optional start and end at a time or an altitude [66]. Seestar lays per-target durations on a timeline whose "time windows cannot overlap" [67]. ASIAIR images the plan's objects "sequentially" [68]. Per-target start times there are a repeated forum request [69][search].
- So the common rule: start a target only if it can run long enough, wait when nothing can run, and end when nothing is left. INDIGO, CCDciel, SGP and the vendor apps decide only between runs; Ekos and Target Scheduler can switch mid-target (inferred from the above). Of the rules in § 3, list order and sets first are this rule. A timeline is Seestar's design. Highest-first is closest to Ekos's replanning.
- **The horizon.** Target Scheduler judges visibility against a custom horizon plus an offset, or the project's minimum altitude, whichever is higher [64][70]. Ekos has an artificial horizon among a job's constraints [65]. N.I.N.A.'s sequencer loops while a target is above a custom horizon [71].

**Shares of the night.** Target Scheduler uses desired counts per exposure plan, plus a project minimum time [70][15]. N.I.N.A.'s own sequencer loops for a time span, until a time, until the target sets below an altitude, or for a count [71]. Ekos runs the sequence once, repeats it N times, loops, or runs until a time [65]. INDIGO has `@duration`, `@repeat` and `@window` [28]. CCDciel has begin, end and repeat [35]. Seestar has a duration per target [67].

**Failures**
- SGP's recovery after a passing cloud or lost guide star tries "by default every 10 minutes for 90 minutes". By default, a failure ends the sequence and runs the end-of-sequence options (park, warm the camera); a "Target Recovery" setting instead moves on to the next target [66].
- Ekos marks a transitory issue `SCHEDJOB_ABORTED`, rescheduled, and a fatal one `SCHEDJOB_ERROR`, which "must be reset manually". By default it restarts a job after termination, with no delay [26][23]. Three open bugs bear on the night's edges: a job near dawn "is always rescheduled, preventing observatory shutdown"; it "starts observations when weather is unsafe"; and after an interrupted and resumed job it "aborts remaining jobs and skips pre-shutdown queue" [27].
- INDIGO has `@retry N after M`. Pre-emption and unsafe aborts consume no retry. After a restart, a task that was running comes back as RETRY, and the scheduler starts stopped [28].
- N.I.N.A. sets Attempts per instruction and an On-error choice: Continue, Skip set, Abort, or Skip to end [9]. An open issue says an unhandled dialog "silently stalls a running sequence" [72].
- Progress across restarts: Target Scheduler keeps its counts in a database [15]. Ekos's "Remember job progress", on by default, counts the images on disk [26].

**End of night**
- Default stops: Target Scheduler, astronomical (Sun below −18°) per exposure template [73][74]. Ekos, astronomical dawn, and it schedules no job within 30 min of dawn (`PreDawnTime`) [26][17]. INDIGO's targets default to astronomical; its night hooks default to nautical [28]. CCDciel, astronomical [35]. ACP, Sun −12° (secondary) [28]. N.I.N.A.'s sequencer has no default and offers sunrise, nautical dawn or astronomical dawn, each with an offset [71].
- Shutdown steps offered: park the mount, warm the camera, close a cover (N.I.N.A. [9]; Ekos [65]; INDIGO's `NIGHT_END` hook [28]; SGP [66]). CCDciel warns that its "Do nothing" ending "let[s] the mount tracking after the sequence is terminated" [35], which is today's run's ending here (§ 1).
- Camera warm-up: Ekos's warm-up is off by default, with a ramp of 5 °C a minute when on [26]. INDI's base camera class has a ramp, `CCD_TEMP_RAMP`, default 0, "disabled" [75]. Why a ramp matters, from ZWO: not found.
- What a Dobsonian's tube should do at the end of a night: not found in Sky-Watcher's 8- to 16-inch SynScan Dobsonian manual. Its Park Scope keeps a hand controller's alignment across a power cycle [76], which this console does not use. Celestron's general advice is to bring a telescope inside, point it downward while it acclimatises, then cap it, out of direct sunlight [77].

**What none of them does**
- None models field rotation or azimuth cable wrap. The zenith is handled only by a maximum-altitude ceiling: Target Scheduler [70], INDIGO [28], and the Sky-Watcher hand controller's slew limits [76].
- None pauses for a human to refocus. N.I.N.A.'s focus triggers each "require at least a focuser to be connected" [78]. A trigger that fails is logged and the sequence carries on (inferred from [79]). Ekos aborts the job if its autofocus fails [19]. N.I.N.A.'s Message Box "pauses the sequence until the user action to confirm the box is taken" [9]: a wait for a person, with no time limit.
- Their meridian-flip logic is equatorial only [78][64].

## 6. Reaching the observer indoors

**Not from the page.**
- The Push API and service workers are `[SecureContext]` [80][81]. MDN says "Only secure contexts are allowed to register service workers" [82]. A page at `http://localhost` is a secure context, but one at a LAN address over plain HTTP is not [82]. So the console's page on a phone gets neither (inferred).
- Chrome and Firefox refuse notification permission outside a secure context [83].
- Web Push also goes through the browser's own push service [84][85]. Chrome's is Firebase Cloud Messaging [86], so it needs the internet (inferred).
- Even an open page on a phone is unreliable. Chrome checks a hidden tab's timers "once per minute" after five minutes hidden [87], and browsers "occasionally freeze and discard hidden tabs" [88].

**ntfy, self-hosted on the Pi** (a candidate to trial, then adopt behind an alert port)
- Apache-2.0 and GPLv2 [58][57]. Binaries for arm64 and x86-64 [59]; release v2.38.4 on 2026-12-08 [57].
- A program publishes with one HTTP POST or PUT, such as `curl -d "message" <server>/<topic>` [55]. It would run as a separate program, called across HTTP, so its licence stays on its side (constitution § V).
- The Android app "won't use Firebase for any self-hosted servers". Instant delivery keeps one connection open through a foreground service, and works "even when your phone is in doze mode" [89]. Its docs put the cost at "about 0-1% of battery in 17h of use (on my phone)" [58]. So the phone indoors needs only the home network, not the internet (inferred).
- iOS needs an upstream relay such as ntfy.sh, which needs the internet; without one, "delivery can take hours" [90]. The owner uses an Android phone (PRODUCT.md § Users).
- Testable without the rig: publishing is one HTTP request, so a stand-in server can record what would have been sent (inferred).

**Gotify** is the same shape: an MIT server for arm64 and x86-64 [61][62], publishing by one HTTP POST with an app token [60]. Its Android app holds a WebSocket open, and "With enabled battery optimization, Gotify will be killed" [63]. No iOS app or battery figure was found.

**How the others do it.** N.I.N.A.'s Ground Station plugin sends to Pushover, Telegram, email, HTTP GET and POST, IFTTT and MQTT, and has modules for ntfy, Discord, Slack, speech and sound. "Most services require an Internet connection" [91]. SGP sends email, SMS, or its "Good Night System" [66]. KStars raises desktop notifications on the machine it runs on, such as `SchedulerAborted` and `MountParkingFailed` [92].

**What the path needs.** The phone, indoors, has to reach the server on the Pi over the home network all night. Whether it can from where the telescope stands is not established here; it is a field check (§ 8).

**Where it fails silent.** The alert server runs on the Pi. A Pi that hangs or loses power sends nothing, and those are the cases § 1 calls uncovered. Covering them needs a heartbeat whose absence the phone notices, or an accepted gap. Whether the ntfy app can alarm on a missed heartbeat was not read.

## 7. Options for the design

These options are for the owner to choose among (§ 9). None is drafted.

**Where the plan runs**
- **(a) In the console, as an imaging plan that starts imaging runs.** It runs whether or not any page is open, can save its progress, can call the alert port, and is tested like the rest of the console, in paused time against the simulator. It reaches the mount only through runs, Track and Stop, so it stays mount-neutral (ADR-0002's rule for the imaging path).
- **(b) A script on the Pi, driving today's MCP tools.** No console change for the runs, so it would make a cheap first-night trial; the rest move at the end would still be new code. But it is another process to keep alive, it shows nothing on the page, and its failure handling would be untested code.
- **(c) An AI assistant as the MCP client, running the night.** It would put a language model in every decision for hours, and a session that ends ends the night. Not recommended (inferred).

**What a share is.** The owner's words were "time per item". A run already takes a stacking time or a sub count (§ 1). On top of either, an item could run "until it sets". The plan passes `duration_s` with every start, at most 12 h; without it a run ends at the 2 h default (`crates/finder/README.md:2357-2359`). A target that sets and rises again before the end gets a second run, and so a second stack: a run always starts from the beginning (`crates/finder/README.md:2310`).

**Disk.** `keep_subs` defaults to true, and a full-frame sub is about 31 MiB (`docs/architecture.md:266-267`). At the 12-07 rate of 171 subs in 19.9 min, a plan writes about 16 GiB an hour: 125 to 170 GiB for 8 to 10.8 imaged hours (inferred). A full disk ends runs `save_failed`. The expected-night preview can show the night's disk need against the free space, and each item can set `keep_subs`.

**Trees.** Today the plan's only idea of "up" would be one minimum altitude (§ 1), and § 2 shows one target hidden at 41° and another partly hidden at 67°. A run on a hidden target fails as a cloud would, after a GoTo that does not solve or after 10 minutes of failed subs, and that failure counts toward the breaker below. Three ways to give the plan the trees, none of them a guard on moves:
- a horizon typed once, as the lowest clear altitude for each band of azimuth, used only to decide when a target can run. Target Scheduler, Ekos and N.I.N.A. all keep one (§ 5);
- a not-before and a not-after clock time per target. These need retyping as the season turns: a star's times come about 3.9 min earlier each night, since a sidereal day is 23 h 56 min 4 s (inferred);
- nothing: accept the failed runs, and do not count a run that never solved toward the breaker.

**Which item runs next: one rule.** Of the items that are up now (above the minimum altitude, and above the horizon if there is one), have share left, and can run at least a minimum stretch (5 min, the owner's choice in § 9) before they set and before the plan's end, start the one that sets soonest; when none can, wait. This is § 3's sets first plus the minimum-time check that Target Scheduler, INDIGO and CCDciel all make (§ 5). It gave every target its share in every typed order (§ 3). Ties go to the typed order. Before the start, the page shows the night's expected timeline, made by running the same rule over the ephemeris, so an over-full list shows which targets will fall short. List order, where the typed order is the priority, is the alternative.

Two gaps in that rule, found by the second review; the owner agreed both fixes (§ 9):
- **A failed item comes straight back.** A target whose run failed is still up, still has its share and still sets soonest, so the rule picks it again at once. Two tries of one bad target would trip the breaker below alone, while every other target waits. The fix: an item whose run saved no stack is held back until every other eligible item has had a turn. SGP and INDIGO both separate a failed target from the next pick [66][28].
- **Five minutes is no longer than a start.** A run's lead-in took 20 to 155 s (§ 2), and a focus pause adds a 5-minute wait. A target started with 5 minutes left stacks for about 3 minutes at best, and for nothing if its focus check pauses. That run ends `too_low` with no stack, and counts toward the breaker. The fixes: count the stretch as stacking time, after an allowance for the lead-in; and never count a `too_low` ending as a failure.

**What a run's ending does to the plan: one rule instead of a table of 17.**
- The plan goes on to the next item after any ending the observer did not cause.
- It stops, rests the mount and calls the observer when the next run's start is refused, or when two runs in a row save no stack.
- A start held back only by the setup checklist's notes (focus, line-up, darks and flats) is not a refusal. Over MCP such a start answers `started: false` with the notes unless `anyway` is passed (`crates/finder/src/mcp/tools.rs:505-531`), as happened before the M42 run on 12-07. The observer accepts the notes once, when the plan starts (inferred).
- The observer's own acts stop the plan: Stop, a stop of the run, a new target, a push by hand (`stopped`, `target_changed`, `pushed_away`). The console cannot tell a hand from wind or a snagged cable, and after `pushed_away` Track follows where the telescope is left (`crates/finder/README.md:2340`). So a plan that stops for anything but the observer's Stop still ends with the rest move and a call. After a Stop it moves nothing, and reminds the observer to cap the tube.
- **A run that waits for Track is not an ending.** When a run has been paused with Track off for a set time, the plan stops that run (saving its stack), counts it as failed and calls the observer (see below).

Checked against the endings (`crates/finder/README.md:2328-2349`), inferred:
- `count_limit` and `duration_limit` finish an item.
- `too_low` leaves the rest of its share; the item comes back only if it rises again before the end.
- `not_centred`, `solver_failing`, `subs_failing`, `focus_timeout` and `stack_failed` are a target's or the sky's trouble (cloud, dew, a tree, focus). So is `mount_failed` before stacking: it is how a GoTo that cannot solve ends a run (`crates/finder/src/imaging/run/console.rs:226`), and so the likeliest ending under real cloud. `camera_failed` belongs here too: both such runs on 11-29 were starts the console accepted. The plan goes on, and the breaker catches a run of them.
- `solver_unavailable`, or a link or mount fault that is still there, leaves the rig unable to start the next run. The start's own guards then refuse it, and the plan stops.
- **While stacking, a link or mount fault does not end the run.** Track tries to restart for 10 s. If that fails, Track stays off and the run waits in `paused_by_tracker` for someone to turn Track on (`crates/finder/README.md:598-605`, `:2309`). The pause does not count toward the 10-minute failure rule, so the only exit left is the run's time limit (`crates/finder/src/imaging/run.rs:1384-1424`). The run then ends `duration_limit` with the few subs it had, which reads as a finished item. A plan that acted only on endings would sit idle for hours, the mount at rest, with no call. Hence the rule above for a run that waits for Track.
- `save_failed` saves no stack, so two in a row stop the plan.
- `sun_up` cannot happen inside a plan that ends at astronomical dawn.

The rule needs no list of which ending means what. Its one choice is what the breaker does next. SGP retries every 10 minutes for 90 minutes, then ends the night with its end-of-sequence steps; Ekos restarts an aborted job at once (§ 5). Both are cloud answers, and a tree-hidden target looks the same (§ 2).

**The focus pause, with nobody there.** Today the run waits up to 15 minutes, then ends `focus_timeout` (§ 1). The same pause catches a cloud over the run's first frames (`unmeasurable`). After Go anyway the run solves imaging frames to centre the target, and three failed solves in a row end it `solver_failing` (`crates/finder/README.md:2343`, `:2364`). So under cloud, going anyway ends the run in about a minute (est.), and at most about six: each of the three solves can run to the solver's 120 s limit (`crates/finder/src/imaging/astap.rs:23`). Once stacking, a sub whose stars measure "far out", over 20 frame pixels, is dropped as soft whatever the run's median (`crates/finder/README.md:2014`, `:1500-1502`). So focus that is badly out ends the run through the 10-minute failure rule, and focus that is only somewhat out gives a softer stack with the warning. In a plan, the choices are:
- call the observer and wait out the pause, then move on (loses up to 15 min per soft target);
- call and go anyway after a shorter wait, keeping the warning, as a press of Go anyway does today;
- check focus only at the plan's first target.

A motor focuser (designed, not built) would remove the pause later through the same focus check.

**The end of the night.**
- At the plan's end, astronomical dawn by default as in most schedulers (§ 5), stop the current run, which saves its stack. Then turn Track off.
- **The start of the night** is the observer's press of start (the owner's answer, § 9). The plan adds no twilight wait at the start; the Sun guard still refuses moves until sunset. § 3 assumed a start at the end of astronomical twilight.
- **Then move the tube, before sunrise, to where the Sun cannot be that day, and stop.** A tube left in place points at a fixed declination: sin δ = sin φ sin h + cos φ cos h cos A, for latitude φ, altitude h and azimuth A from north (inferred). If that declination lies within a few degrees of the Sun's, the Sun crosses the open tube's line of sight during the day. A reflector focuses it inside the tube, onto the secondary, the camera or the shroud. From sunrise on the Sun guard refuses every move (§ 1), so the console could do nothing about it. This is not hypothetical: a June plan that ends on M27, at +22.7°, against a Sun at +23.4°; or a July plan that ends on M45. Today's run has the same hazard, since it leaves Track on until sunrise (§ 1).
- Due north at the minimum altitude is clear at every latitude here: pointing due north at altitude h gives δ = 90° − (φ − h), which at 30° to 45° N and the default 15° is 60° to 75°, at least 36° from the Sun's furthest north of +23.44° (inferred). A move below the minimum altitude would be refused (`crates/finder/src/goto.rs:238-243`). The zenith, δ = φ, is only 6.6° clear at 30° N in June. How much clearance an open truss tube needs is not established (§ 8).
- A rest stated as a direction on the sky, such as "due north at the minimum altitude", stays mount-neutral; an equatorial mount's usual park at the pole is the same idea. The move needs a sync and passes GoTo's guards like any other.
- If the move fails, call the observer to cap the tube before sunrise.
- Turn the cooler off. Ekos and INDI offer a warm-up ramp, off by default (§ 5); a reason for one from ZWO was not found.

**Progress across a restart.** Save the plan and each item's progress. After a console restart, show the plan as interrupted and call the observer; resume only on a press. INDIGO does the same: its scheduler starts stopped after a restart [28]. The alternative is to resume by itself, as Ekos's remembered progress allows [26]. One more thing is lost in a restart: GoTo's cable wind lives only in memory, rebuilt from the first sync after a restart (`crates/finder/src/goto.rs:128-131`, `:1026-1029`). So a resumed plan could wind up to one more turn of cable unless the wind is saved with the plan or the observer checks the cables first (inferred).

**Before the first night left alone** (inferred from § 1 and § 2)
- One run of two hours or more, watched from indoors on the page, on the next field night. It needs no code, and it shows whether the run survives an hour under 073's fixes, and whether dew reaches the finder's objective. Dew there would stop the finder's solves, and with them Track's corrections and every GoTo.
- A deliberate `kill -9` of the scope node during a slow axis move, on the bench, timing how long the mount takes to stop. That tests the restart and stop-on-connect path, which the safety page still calls a gap. The unit needs `StartLimitIntervalSec=0` first (§ 1).
- A watchdog that reboots a Pi that hangs, and the power-loss service the architecture page lists as not built (`docs/architecture.md`, § The Raspberry Pi 5 rig).
- A check that the indoor phone reaches the Pi all night.

## 8. Not established

- How far focus drifts over a whole night on this telescope. The longest record, 94 minutes on 12-07, shows none (§ 2).
- The real horizon at the owner's site, and how much of a night's list it hides.
- How far from the Sun's path an open truss tube must rest to be safe through a day.
- Dew over a whole night: on the finder's objective, the corrector and the mirror.
- Whether a run, Track or a stack lasts an hour or more in the field under 073's fixes.
- How long the mount takes to stop after the scope node is killed, under the documented restart and 073's stop on connect.
- How the console is restarted on the rig; its service is not in this repository.
- Whether the indoor phone reaches the Pi through the night.
- Why a cooled camera's warm-up should be ramped, from ZWO; INDI's ramp is off by default [75].
- A maker's advice on a Dobsonian tube's position at the end of a night, or on rain on an open reflector.
- How ASIAIR, Seestar and DWARF behave at dawn, at a cloud and at a failed target; vendor documents read say nothing.
- The cost of a change of target, beyond eight events.
- Gotify's battery cost; ntfy's battery figure is one phone's.
- A Rust crate for observation scheduling: none found (survey searches in the owner's working notes).

## 9. Decisions for the owner

Each decision comes with a recommendation, inferred from §§ 1 to 7.

**The owner's answers, 2026-12-13.** They were given in a review of 22 questions that split the eleven below. Every recommendation was agreed except three:
- **The term is "imaging plan"**, not "night plan".
- **Trees are left out of this round** (decision 5). The plan's first site has no trees at a height that matters, and a horizon is later work. Until then, the plan judges "up" by the minimum altitude alone.
- **The minimum stretch is 5 minutes** (decision 4): the plan starts a target only if it can run at least 5 minutes before it sets or the night ends.

Also agreed:
- the long run, the bench test and the ntfy trial come first (decisions 1 and 9);
- a start held back only by the setup checklist's notes is accepted once, when the plan starts (decision 7);
- a second cynical review pass of this note runs before a spec is drafted;
- this note is committed.

**Second review, 2026-12-13.** It found no blocker, 3 major and 17 minor points, all folded into this note. Two refine agreed answers without changing them: the rest position is due north at the minimum altitude, since a move below it would be refused; and a plan passes a time limit with every start. Four points were new questions, and the owner answered them the same day (§ 7):
- **A run that waits for Track** (agreed): call the observer at once; after 10 minutes still paused with Track off, stop the run, saving its stack, and count it as failed.
- **A failed target** (agreed): hold it back until every other eligible target has had a turn.
- **The 5-minute stretch** (agreed): count it as stacking time after a 4-minute allowance for the start, and never count a `too_low` ending as a failure.
- **The start of the night** (the owner's own answer, not the recommendation): the plan starts imaging when the observer presses start. It needs a rule for when to stop and rest the telescope, and none for when to begin.

1. **Prove a long run first.** On the next field night, run one target for two hours or more and watch it from indoors on the page. Time a deliberate `kill -9` of the scope node during a slow move on the bench, with `StartLimitIntervalSec=0` set. *Recommended: yes, both, before a plan spec is flipped.* A plan multiplies whatever one run does over an hour, and no run has lasted an hour yet. Watch for dew on the finder on the long run.
2. **Where the plan runs.** *Recommended: in the console (§ 7 (a)).* A script over MCP is the cheaper first step if a trial night is wanted before a spec.
3. **What a share is.** *Recommended: time per target, the owner's own words, as the run's stacking time,* with "until it sets" as a choice. A sub count stays possible, since the run already takes one. A target that sets and rises again gets a second stack.
4. **Which target runs next.** *Recommended: sets first.* Of the targets up now that can run at least 15 minutes before they set or the night ends, start the one that sets soonest, and show the night's expected timeline before the start. It gave every target its share in every typed order tried; list order did so in 38% to 59% of them (§ 3). List order, the typed order as the priority, is the alternative. *(Answered: sets first, with a minimum stretch of 5 minutes, not 15.)*
5. **Trees.** A keep-out arc for GoTo is out of scope (`specs/076-small-faults-need-no-hand/spec.md:174`). A plan meets the same trees another way: it will start runs on targets hidden behind them, as on 12-07 at 41° up, and each such run counts toward decision 7's breaker. *Recommended: a horizon typed once, the lowest clear altitude per band of azimuth, used only to choose when a target runs, never to refuse a move* (§ 7). Per-target clock times are the alternative, retyped as the season turns. Doing nothing costs failed runs and a breaker that trips on trees. *(Answered: left out of this round.)*
6. **A focus pause with nobody there.** *Recommended: call the observer, wait 5 minutes, then go anyway with the warning kept.* Under cloud, the run then ends `solver_failing` within about one to six minutes (est.) and the plan moves on. With focus badly out, soft drops end it through the 10-minute failure rule. With focus somewhat out, the result is a softer stack carrying the warning, not a lost target (§ 7). The alternatives are waiting the full 15 minutes and moving on, or checking focus only at the first target.
7. **When runs keep failing.** *Recommended: after two runs in a row save no stack, stop Track, call the observer, and try the list again every 15 minutes for up to 90 minutes. If nothing stacks by then, end the night as at dawn.* This copies SGP's proven recovery window (§ 5); the 15-minute step is this note's choice. A start held back only by the setup checklist's notes is not a failure: the observer accepts those once, when the plan starts. Stopping for the night at once, or retrying until dawn, are the alternatives.
8. **The end of the night.** *Recommended:* at astronomical dawn, stop the run (saving its stack) and turn Track off. Then, before sunrise, move the tube due north at the minimum altitude, where the Sun never is, and stop. Turn the cooler off. If that move fails, call the observer to cap the tube. Leaving the tube where it stops can put the Sun across an open tube later that day, and the Sun guard then forbids any move (§ 7).
9. **Reaching the observer.** *Recommended: trial ntfy, self-hosted on the Pi, with the Android app, then adopt it behind an alert port (§ 4, § 6).* The trial is one night of timed test messages to the phone indoors, sent at the urgent priority with the app's Do Not Disturb override on, since a sleeping owner's phone may be silenced [89]. Adopting it is an owner approval, and a download the owner installs. Call when the plan stops, at a focus pause, after a restart, and when the night ends. Gotify is the alternative. Public ntfy.sh needs the internet.
10. **A restart mid-night.** *Recommended: save the plan's progress and GoTo's cable wind; after a console restart, call the observer and resume only on a press.*
11. **The open decision on a lost network.** *Recommended: a plan carries on when no page is connected,* under the console's own guards. That is the point of walking away.

## Sources

[1] USNO, Rise, Set, and Twilight Definitions — https://aa.usno.navy.mil/faq/RST_defs
[2] ninaAPI plugin — https://github.com/christian-photo/ninaAPI
[3] ninaAPI plugin, README and releases — https://github.com/christian-photo/ninaAPI , https://api.github.com/repos/christian-photo/ninaAPI/releases
[4] N.I.N.A. `ExternalScript.cs` — https://github.com/isbeorn/nina/blob/develop/NINA.Sequencer/SequenceItem/Utility/ExternalScript.cs (template JSON: https://github.com/isbeorn/nina/tree/develop/NINA/Sequencer/Examples)
[5] N.I.N.A. download — https://nighttime-imaging.eu/download/
[6] N.I.N.A. repository — https://github.com/isbeorn/nina (releases: https://github.com/isbeorn/nina/releases)
[7] N.I.N.A. requirements — https://nighttime-imaging.eu/docs/master/site/requirements/
[8] N.I.N.A. camera simulator — https://nighttime-imaging.eu/docs/master/site/advanced/camerasimulator/
[9] N.I.N.A. instructions — https://nighttime-imaging.eu/docs/master/site/sequencer/advanced/instructions/
[10] Target Scheduler API — https://tcpalmer.github.io/nina-scheduler/adv-topics/api.html
[11] Target Scheduler issue #17, "Proposal: Write API" — https://github.com/tcpalmer/nina.plugin.targetscheduler/issues/17
[12] Target Scheduler container — https://tcpalmer.github.io/nina-scheduler/sequencer/container.html
[13] Target Scheduler release notes — https://tcpalmer.github.io/nina-scheduler/release.html
[14] Target Scheduler repository — https://github.com/tcpalmer/nina.plugin.targetscheduler
[15] Target Scheduler exposure plans — https://tcpalmer.github.io/nina-scheduler/target-management/exposure-plans.html
[16] Ekos Scheduler D-Bus interface — https://github.com/KDE/kstars/blob/master/kstars/org.kde.kstars.Ekos.Scheduler.xml
[17] Ekos `schedulermodulestate.cpp` (dawn/dusk) and `schedulerprocess.cpp` (Track step and slew) — https://github.com/KDE/kstars/blob/master/kstars/ekos/scheduler/schedulermodulestate.cpp , https://github.com/KDE/kstars/blob/master/kstars/ekos/scheduler/schedulerprocess.cpp
[18] Ekos `cameraprocess.cpp` (capture scripts) — https://github.com/KDE/kstars/blob/master/kstars/ekos/capture/cameraprocess.cpp
[19] Ekos Capture manual — https://kstars-docs.kde.org/en/user_manual/ekos-capture.html
[20] KStars `main.cpp` (command-line options) — https://github.com/KDE/kstars/blob/master/kstars/main.cpp
[21] KStars download — https://kstars.kde.org/download/
[22] Flathub, KStars — https://flathub.org/api/v2/summary/org.kde.kstars
[23] Ekos `schedulertypes.h` — https://github.com/KDE/kstars/blob/master/kstars/ekos/scheduler/schedulertypes.h
[24] Repology — https://repology.org/api/v1/project/kstars , https://repology.org/api/v1/project/ccdciel , https://repology.org/api/v1/project/python:astroplan
[25] Ekos `kstars.kcfg` and scheduler tests — https://github.com/KDE/kstars/tree/master/Tests/kstars_ui , https://github.com/KDE/kstars/tree/master/Tests/ekos/scheduler
[26] KStars configuration schema `kstars.kcfg` — https://github.com/KDE/kstars/blob/master/kstars/kstars.kcfg
[27] KDE Bugzilla — https://bugs.kde.org/show_bug.cgi?id=398437 , https://bugs.kde.org/show_bug.cgi?id=497864 , https://bugs.kde.org/show_bug.cgi?id=518015 (query: https://bugs.kde.org/rest/bug?product=kstars&quicksearch=scheduler)
[28] INDIGO Scheduler design (SCHEDULER.md, rev. 05.12.2026) — https://github.com/indigo-astronomy/indigo/blob/master/indigo_drivers/agent_scheduler/doc/SCHEDULER.md
[29] INDIGO Scripting agent README — https://github.com/indigo-astronomy/indigo/blob/master/indigo_drivers/agent_scripting/README.md
[30] INDIGO scheduler agent's commit history — https://api.github.com/repos/indigo-astronomy/indigo/commits?path=indigo_drivers/agent_scheduler
[31] INDIGO Scheduler agent README — https://github.com/indigo-astronomy/indigo/blob/master/indigo_drivers/agent_scheduler/README.md
[32] INDIGO licence and repository — https://github.com/indigo-astronomy/indigo/blob/master/LICENSE.md , https://github.com/indigo-astronomy/indigo
[33] INDIGO apt repository, `Contents-arm64` — https://indigo-astronomy.github.io/indigo_ppa/ppa/dists/indigo/main/Contents-arm64.gz
[34] CCDciel JSON-RPC reference — https://www.ap-i.net/ccdciel/en/documentation/jsonrpc_reference , client https://github.com/pchev/ccdciel/blob/master/scripts/ccdciel.py
[35] CCDciel sequence documentation — https://www.ap-i.net/ccdciel/en/documentation/sequence
[36] CCDciel repository, README, LICENSE — https://github.com/pchev/ccdciel
[37] CCDciel files — https://sourceforge.net/projects/ccdciel/files/
[38] ap-i.net apt repository — https://www.ap-i.net/apt/dists/stable/Release , https://www.ap-i.net/apt/dists/unstable/main/binary-arm64/Packages
[39] Polaris Astro Controller — https://github.com/DanWBR/NINA.Polaris
[40] astroplan scheduling tutorial — https://astroplan.readthedocs.io/en/latest/tutorials/scheduling.html
[41] astroplan `scheduling.py`, `pyproject.toml` — https://github.com/astropy/astroplan/blob/main/astroplan/scheduling.py , https://github.com/astropy/astroplan/blob/main/pyproject.toml
[42] Morris et al. 2018, astroplan paper — https://ar5iv.labs.arxiv.org/html/1712.09631
[43] PyPI and pypistats for astroplan — https://pypi.org/pypi/astroplan/json , https://pypistats.org/api/packages/astroplan/recent
[44] astroplan docs index — https://github.com/astropy/astroplan/blob/main/docs/index.rst
[45] Debian sources, astroplan — https://sources.debian.org/api/src/astroplan/
[46] RTS2 — https://github.com/RTS2/rts2
[47] chimera — https://github.com/astroufsc/chimera
[48] LCO adaptive scheduler — https://github.com/observatorycontrolsystem/adaptive_scheduler
[49] pyobs-core — https://github.com/pyobs/pyobs-core
[50] PANOPTES POCS — https://github.com/panoptes/POCS
[51] Astra — https://github.com/ppp-one/astra , https://docs.withastra.io/user_guide/scheduling
[52] RTS2 daily packages on Launchpad — https://api.launchpad.net/1.0/~rts2/+archive/ubuntu/daily?ws.op=getPublishedSources&source_name=rts2
[53] crates.io — https://crates.io/api/v1/crates?q=telescope%20scheduler , https://crates.io/crates/skymath , https://crates.io/crates/solar-ephemeris , https://crates.io/crates/pracstro , https://crates.io/crates/asteroid-tui
[54] ASCOM Alpaca Device API v1 — https://ascom-standards.org/api/AlpacaDeviceAPI_v1.yaml ; the `ascom-alpaca` crate — https://crates.io/crates/ascom-alpaca
[55] ntfy publishing — https://docs.ntfy.sh/publish/
[56] GitHub repository records for ntfy and Gotify, read 2026-12-13 — https://api.github.com/repos/binwiederhier/ntfy , https://api.github.com/repos/gotify/server , https://api.github.com/repos/binwiederhier/ntfy/contributors , https://api.github.com/repos/gotify/server/contributors
[57] ntfy repository — https://github.com/binwiederhier/ntfy
[58] ntfy FAQ — https://docs.ntfy.sh/faq/
[59] ntfy install — https://docs.ntfy.sh/install/
[60] Gotify push messages — https://gotify.net/docs/pushmsg
[61] Gotify server — https://github.com/gotify/server
[62] Gotify install — https://gotify.net/docs/install
[63] Gotify Android — https://github.com/gotify/android (WebSocketService: https://github.com/gotify/android/blob/master/app/src/main/kotlin/com/github/gotify/service/WebSocketService.kt)
[64] Target Scheduler planning engine — https://tcpalmer.github.io/nina-scheduler/concepts/planning-engine.html
[65] Ekos Scheduler manual — https://kstars-docs.kde.org/en/user_manual/ekos-scheduler.html
[66] SGP help (Recovery, Target start/end, Safety Monitor, Notifications) — https://help.sequencegeneratorpro.com/Sequencing/Recovery.html , https://help.sequencegeneratorpro.com/Equipment%20Control%20Panel/Recovery.html , https://help.sequencegeneratorpro.com/Equipment%20Control%20Panel/NewTargets.html , https://help.sequencegeneratorpro.com/Sequence%20Notifications/NotificationSystemEndpoints.html
[67] Seestar Auto Plan guide — https://www.seestar.com/blogs/seestar-guide/seestar-auto-plan
[68] ASIAIR Plus User Manual V1.3 — https://i.zwoastro.com/wp-content/uploads/2026/03/65dcf5cda6be810ffda56fcaed20a573.pdf
[69] ZWO forum ([search]) — https://bbs.zwoastro.com/d/14400-allow-startend-times-for-each-target-in-a-plan , https://bbs.zwoastro.com/d/18675-add-multiple-start-times-to-plan-mode , https://bbs.zwoastro.com/d/14883-asiair-v20-public-beta-released?page=6
[70] Target Scheduler projects — https://tcpalmer.github.io/nina-scheduler/target-management/projects.html
[71] N.I.N.A. loop conditions — https://nighttime-imaging.eu/docs/master/site/sequencer/advanced/conditions/
[72] N.I.N.A. issues #144 and #469 — https://github.com/isbeorn/nina/issues/144 , https://github.com/isbeorn/nina/issues/469
[73] Target Scheduler `ExposureTemplate.cs` — https://github.com/tcpalmer/nina.plugin.targetscheduler/blob/main/NINA.Plugin.TargetScheduler/Database/Schema/ExposureTemplate.cs
[74] Target Scheduler `TwilightCircumstances.cs` — https://github.com/tcpalmer/nina.plugin.targetscheduler/blob/main/NINA.Plugin.TargetScheduler/Astrometry/TwilightCircumstances.cs
[75] INDI `indiccd.cpp` (CCD_TEMP_RAMP) — https://github.com/indilib/indi/blob/master/libs/indibase/indiccd.cpp
[76] Sky-Watcher Dobsonian SynScan 8"–16" instruction manual — https://www.adorama.com/col/productManuals/SKWS11800N.pdf
[77] Celestron, caring for your telescope — https://www.celestron.com/blogs/knowledgebase/how-do-i-clean-my-telescope-optics-primary-mirrors-lenses-eyepieces-corrector-plates
[78] N.I.N.A. triggers — https://nighttime-imaging.eu/docs/master/site/sequencer/advanced/triggers/
[79] N.I.N.A. `SequenceContainer.cs` (RunTriggers) — https://github.com/isbeorn/nina/blob/develop/NINA.Sequencer/Container/SequenceContainer.cs
[80] W3C Push API (Working Draft 21 November 2026) — https://www.w3.org/TR/push-api/
[81] W3C Service Workers — https://w3c.github.io/ServiceWorker/
[82] MDN Secure contexts — https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts
[83] MDN Notifications API and Using it — https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API , https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API/Using_the_Notifications_API
[84] RFC 8030 — https://www.rfc-editor.org/rfc/rfc8030
[85] web.dev, How push works — https://web.dev/articles/push-notifications-how-push-works
[86] Chrome, Web Push Interoperability Wins — https://developer.chrome.com/blog/web-push-interop-wins
[87] Chrome, Timer throttling in Chrome 88 — https://developer.chrome.com/blog/timer-throttling-in-chrome-88
[88] Chrome, Page Lifecycle API — https://developer.chrome.com/docs/web-platform/page-lifecycle-api
[89] ntfy phone app — https://docs.ntfy.sh/subscribe/phone/
[90] ntfy configuration (iOS, upstream-base-url) — https://docs.ntfy.sh/config/
[91] Ground Station plugin — https://github.com/daleghent/nina-ground-station
[92] KStars notification events — https://github.com/KDE/kstars/blob/master/kstars/kstars.notifyrc
