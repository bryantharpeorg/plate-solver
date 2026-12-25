---
state: ready
depends_on_landed: ["014-goto", "015-tracking", "016-mcp", "027-finder-tests-by-system", "028-finder-tests-do-less", "037-imaging-run", "041-imaging-run-on-the-rig", "042-imaging-run-page-and-mcp", "047-console-uses-the-database-that-fits", "056-console-opens-to-a-paired-phone", "060-goto-and-track-follow-a-planet", "062-console-keeps-a-setup-checklist", "067-goto-lands-where-it-measures", "069-observe-shows-one-target-first", "072-console-tracks-here-and-serves-the-stack", "073-faults-stop-safely-and-say-so", "074-track-holds-the-imaging-camera-centre", "075-focus-knows-tonights-optics", "076-small-faults-need-no-hand"]
---
<!--
Drafted 2026-12-14 by a spec session started from the plate-solver operator seat, at the owner's
ask, from the research note `docs/research/2026-12-13-imaging-scheduler.md` (PR #602, merged as
64bd141d) and the owner's answers in the
Claude Doc "Night plan decisions" (2026-12-13, 26 questions). The owner picked a split into three
specs on 2026-12-14: 077 (this one: the console, its routes and MCP tools), 078 (alerts to the
phone behind an alert port, with ntfy) and 079 (the page). Drafted against `main` at 69b55289;
every `path:line` here was read there. Nothing was built or run: there is no probe build (the
owner, 2026-12-04). Cynical review round 1 (Lenses B and C, 2 blockers, 11 major, 21 minor)
folded on 2026-12-14: spans at the lowest altitude a GoTo reaches, a `too_low` ending closes its
span, the run's own stops no longer read as the observer's Stop, the rest waits for still axes,
the file follows GoTo's cable wind, the guard sits in `api::edit_session` and lets Track back on
for a run that waits for it, US3 smaller (its words and README moved to US4), MCP answers
`{"plan": ...}`; one finding (R8, `rustix` not in the binary) was checked and does not hold. The
owner answered every decision on 2026-12-14 (Owner decisions): the plan's own stop turns Track off
and asks whether to park, and a console restart is recovered without a press, counting the run it
interrupted. Re-anchored on `main` at 64bd141d, where PR #602 merged. Cynical review round 2
(2 blockers, 7 major, 23 minor) folded the same day: the console's Stop wins over a rest not yet
begun, a plan file from an earlier night moves nothing, the rest rests toward the visible pole,
the README rows moved to US6. Three checks come before
any flip, all the owner's hands (research note § 9, decision 1): one
unattended run of 2 h or more on a field night, a bench `kill -9` of the scope node during a slow
move with `StartLimitIntervalSec=0` set, and a one-night ntfy trial (the last gates 078).
Amended the evening of 2026-12-14 for the page, spec 079, with the owner's agreement in the Claude
Doc "Imaging plan page spec 079 decisions" (D3, D4, D7, D9): the view names each share by its
request key and carries each target's expected stacking, its short mark and its stacking with the
run in progress counted; an empty list clears a plan; the plan carries `rest_at_end`, the
observer's choice to rest the telescope at its end, with a route to change it while it runs; and
the plan keeps the imaging camera while it runs. Nothing was built or run.
Review round 3, at flip time (1 blocker, 6 major, 8 minor), and the owner's answers of
2026-12-17 folded the same evening on `main` at 0a57d1cd, which changed no code since 64bd141d:
the rest reads GoTo's Stop count before it waits, a start answered after Stop is stopped, Stop's
mark is saved, the cooler waits for the run's save; the four stories over the size line split at
the review's seams (US3 and US8, US4 and US9, US5 and US10, US7 and US11); the second builder is
DeepSeek V4.1 Flash 1214; the bench `kill -9` no longer gates the flip. The owner first made
the fix specs for the 2026-12-15 field night's N10 and N14 a flip gate, then the same evening
moved them to a field rule (decision 11): 077 flips first, and no plan runs while nobody is at
the scope until both fixes have landed and the `kill -9` has passed. Flipped to `ready` on
2026-12-17 at the owner's word, on `main` at 1ccfea40, which changed no code since 64bd141d.
Nothing was built or run.
-->
# Feature Specification: An Imaging Plan Runs the Night

**Feature Branch**: `077-imaging-plan-runs-the-night`

**Created**: 2026-12-14

**Status**: Draft

**Input**: The owner wants to type several imaging targets, give each a share of the night, set
the telescope up, press start and stay indoors while the console images until dawn and leaves
the telescope safe. The research note (§§ 1-9) surveyed existing schedulers (verdict: build;
nothing proven drives this console), measured four ordering rules on real targets, and put 26
decisions to the owner, who answered them all on 2026-12-13. This spec is the console's half:
an **imaging plan** that starts imaging runs one after another by one rule, shows the night it
expects before the start, deals with failures and with nobody at the telescope, ends the night
with the telescope moved where the Sun cannot reach it, and survives a console restart. Alerts
to the phone (078) and the page (079) follow; this spec leaves each alert as a record in the
plan's view for 078 to send.

## Clarifications

### Session 2026-12-13 (the owner's answers, research note § 9 and the decisions doc)

- Q: Where does the plan run? → A: In the console, as an imaging plan that starts imaging runs.
  It carries on with no page connected, which settles the open decision on a lost network in
  `docs/architecture.md:268-270` and `docs/safety-and-security.md:52-54` (decisions B1, C5).
- Q: What is it called? → A: "Imaging plan" (the owner, B2). The glossary keeps "sequence" and
  "job" out as words for an imaging run (`GLOSSARY.md:127-129`), so the list needs its own term.
- Q: What is a target's share? → A: Time per target, used as the run's stacking time, or "until
  it sets"; a sub count stays possible (B3). The plan passes `duration_s`, at most 43,200 s, with
  every start, since without it a run ends at its 7,200 s default
  (`crates/finder/src/imaging/run.rs:32-34`).
- Q: Which target runs next? → A: Sets first: of the targets up now, start the one that sets
  soonest; ties go to typed order (B4). Measured in the research note § 3: over all 40,320
  typed orders of eight winter targets, sets first gave every target its 1 h share in every
  order; the typed order alone did in 38 % to 59 %.
- Q: How long must a target be able to run? → A: A 5-minute stretch (B7), counted as stacking
  time after a 4-minute allowance for the start (F3). A `too_low` ending never counts as a
  failure (F3).
- Q: Does the page show the night before the start? → A: Yes, the expected timeline with the
  disk need against free space; `keep_subs` per item (B5, research note § 7 Disk). This spec
  computes them; the page that draws them is 079.
- Q: Trees? → A: Out of this round (B6). "Up" means the minimum altitude alone (but see D5).
- Q: A focus pause with nobody there? → A: Alert, wait 5 minutes, then go anyway, keeping the
  warning (C1).
- Q: A target whose run just failed? → A: It waits until every other eligible target has had a
  turn (F2).
- Q: Runs that keep failing? → A: After two runs in a row save no stack: Track off, alert, and
  retry every 15 minutes for up to 90 minutes; if nothing stacks by then, end the night as at
  dawn (C2).
- Q: The setup checklist's notes? → A: Accepted once, when the plan starts (C3).
- Q: A run paused by the tracker with Track off? → A: Alert at once; after 10 minutes still
  paused, stop that run (saving its stack) and count it as failed (F1).
- Q: A console restart? → A: Save the plan's progress and GoTo's cable wind; alert (C4). The
  owner revised the press on 2026-12-14 (F2, below): the plan recovers by itself.
- Q: When does the plan start imaging? → A: When the owner presses start; there is no twilight
  gate (F4, the owner's own answer).
- Q: The night's end? → A: At astronomical dawn, stop the run (saving its stack), turn Track
  off, then before sunrise move due north at the minimum altitude, stop, and turn the cooler
  off; if that move fails, alert the owner to cap the tube (D1-D3, refined after review 2). A
  plan that ends for any reason but the owner's own Stop also does the rest move and alerts;
  after his Stop it moves nothing and reminds him to cap the tube. The plan's own stop is
  lighter (D2, below).
- Q: When does the plan alert? → A: On a plan stop or pause, a focus pause, a run waiting for
  Track, a restart, a failed rest move and the night's end (D4). The alert port and ntfy are
  078's; this spec records each alert in the plan's view.

### Session 2026-12-14 (the code, and what the drafting session decided as plain consequences)

- Q: How does a run start today, and what can the plan reuse? → A: A run goes to the observing
  session's target (`crates/finder/src/imaging/run/console.rs:123-137`) and is started through
  `Runner::start` (`crates/finder/src/imaging/run.rs:757`) inside `api::start_motion`
  (`crates/finder/src/api.rs:1136-1160`), which holds the motion lock and asks
  `api::motion_refusal` (`crates/finder/src/api.rs:1081-1131`) first. So each plan step sets the
  session's target, then starts a run with its own `subs`, `duration_s` and `keep_subs`
  (`crates/finder/src/imaging/run.rs:412-419`). The run reports `stacking_since`, its sub counts
  and its ending's `reason`, `at` and `saved` (`crates/finder/src/imaging/run.rs:519-528`,
  `crates/finder/src/imaging/run.rs:586-620`). A run "saves a stack" when its ending says
  `saved` and at least one sub was stacked, as the page reports it
  (`crates/finder/README.md:2350-2351`).
- Q: How is the setup checklist met today? → A: Only MCP's `start_imaging_run` answers `started
  false` with the checklist's warnings unless `anyway` is passed
  (`crates/finder/src/mcp/tools.rs:501-531`), and it gives up when the session's own target
  cannot be reached; the page's route has no check. The plan's MCP start asks once with its own
  check (US6); the runs it starts go straight to the runner. That is the owner's "accepted once"
  (C3).
- Q: How does "turn Track off" happen today? → A: `POST /api/track` with `on` false is the
  console's Stop (`crates/finder/src/api.rs:1340-1354`), which is `api::stop`
  (`crates/finder/src/api.rs:1508-1523`). The run itself also calls `api::stop` when it is
  stopped while it slews (`crates/finder/src/imaging/run/console.rs:326-330`,
  `crates/finder/src/imaging/run/console.rs:318-320`). The plan must tell its own stops from the
  observer's Stop, so `api::stop`'s body becomes `api::halt`; the observer's routes and tools call
  `api::stop`, which tells the plan first; the run's own stops and the plan's Track off call
  `api::halt` (US5).
- Q: Can GoTo move to a direction on the sky? → A: Its planner already plans a fixed place
  through every guard: the second sync calls `plan_place(|_| spot)` with an altitude and azimuth
  (`crates/finder/src/goto.rs:494-498`), and `plan_place_at`
  (`crates/finder/src/goto.rs:518-611`) refuses a place below the minimum altitude, an approach
  below it, a path into the Sun guard and a cable wind past one turn. The rest move (US2) reuses
  it with no solve and no correction. GoTo's start refuses while an axis still moves
  (`crates/finder/src/goto.rs:1013-1021`), and the console's Stop answers when the scope node
  acknowledges, not when the axes are still, so the rest waits for still axes first.
- Q: How high must a target be for GoTo to reach it? → A: GoTo's approach comes from 0.5° below
  on each axis (`crates/finder/src/goto.rs:23`) and is refused under the minimum altitude
  (`crates/finder/src/goto.rs:555-557`): a target less than about 0.5° above the minimum altitude
  is refused ("approach would go below the minimum altitude",
  `crates/finder/tests/motion/goto/refusals.rs:61-68`). So "up" for the plan, and the rest's
  altitude, are **the lowest altitude a GoTo always reaches: the minimum altitude plus 1°**, a
  margin GoTo owns (US2) and the plan reads from its parts. Due north at 16° by default is a
  declination of 90° − (latitude − 16°), 61° to 76° at 30° to 45° N, at least 37° from the Sun's
  furthest north of +23.44° (research note § 7). D5 asks the owner to confirm this refinement of
  "up".
- Q: What if Track and the plan disagree on when a target sets? → A: Track ends a run `too_low`
  at the minimum altitude; the plan's spans end 1° higher. A run that ends `too_low` closes the
  span it ran in, so the target runs again only from a later rise. One rule, and no restart loop
  when the two disagree.
- Q: Where does the cable wind live? → A: In GoTo's memory only (`crates/finder/src/goto.rs:128-144`),
  rebuilt from the night's first sync after a restart (`crates/finder/src/goto.rs:1024-1030`), so
  whole turns are lost. US7 saves it with the plan, writing whenever it has moved 45° since the
  last write (it wraps at ±180° between readings), and restores it for the same night.
- Q: Free disk space? → A: The console reads none today. `rustix` 1.1.6 with its `fs` feature is
  already linked into the `finder` binary: `finder` depends on `simulator`
  (`crates/finder/Cargo.toml:14`), which depends on `scope-node` (`crates/simulator/Cargo.toml:12`),
  which takes `rustix` with `fs` (`crates/scope-node/Cargo.toml:20`) and reads free space with
  `rustix::fs::statvfs` (`crates/scope-node/src/health.rs:220`). D3 asks how the console should
  read it.
- Q: What happens at the plan's start when the night has no end? → A: The plan's night ends at
  the next astronomical dawn: the first time from now that the Sun rises through 18° below the
  horizon. Sunrise is the first time the Sun rises through −0.83°, the Sun guard's own line
  (`crates/finder/src/goto.rs:509-511`). Both come from the ephemeris as the simulator's night
  start finds the end of twilight (`crates/finder/src/simulate.rs:152-198`). A start is refused
  when sunrise comes before the next dawn (the night is over), or when the Sun does not reach −18°
  within 24 hours (summer at high latitude). A start with the Sun up is refused by the runs' own
  Sun guard. No twilight gate: pressed in evening twilight, the plan starts at once.
- Q: What does a share smaller than the stretch do? → A: The one rule (a target can run only if
  it can stack at least 5 minutes) also covers a time share with less than 5 minutes left: it
  cannot run, so it counts as done. A time share is therefore 300 s to 43,200 s.
- Q: What counts toward a target's share? → A: Every run's stacking time, from its
  `stacking_since` to its ending's `at`, and its stacked subs, whoever stopped it. A run
  interrupted by a console restart counts what the plan file last recorded of it (US7, F1).
- Q: The disk need? → A: An estimate from the expected night: each expected run's subs at the
  imaging camera's exposure setting, each the size of the whole sensor's 16-bit pixels at the
  binning (as the status page counts a frame, `crates/finder/src/status.rs:839-850`; a run takes
  no region of interest), counted for items that keep their subs, plus each run's stacked files
  (the run's reserve, `crates/finder/src/imaging/run/console.rs:50-54`), plus the largest run's
  subs among items that keep none (they need room while they run). A tracker that shortens the
  subs makes more of them, so the estimate is low near the zenith on an alt-az mount.
- Q: How true is the rest? → A: As true as the pointing model: GoTo makes no correction on a
  rest, so with one sync and no base tilt fitted it can land a degree or two from where it aims
  (the test rig's 1° tilt puts it 1.6° off); a second sync fits the tilt. The rest needs no
  second sync, and its clearance from the Sun's path is over 35° either way. The README says so.
- Q: Which way is the rest? → A: Toward the visible pole: due north at a site at or north of the
  equator, due south south of it, at the lowest altitude. Due north from far south of the equator
  would point near the Sun's path (latitude −50°: declination +24°). One rule for any site, and
  the same idea as an equatorial mount's park at the pole. At the owner's sites it is due north.
- Q: What does the plan's stop without the rest leave? → A: Track off and the cooler as it was:
  the owner's "lighter option" may be followed by imaging by hand. Its message still says to cap
  the tube.
- Q: Does waiting turn Track off? → A: No: while the plan waits for the next target, Track stays
  as the last run left it (it follows that target until Track's own minimum altitude ends it).
- Q: What can the observer do while the plan runs? → A: Stop always; the plan's own stop; a stop
  of the current run; and Track on for the plan's own target while its run waits for Track (F1's
  remedy). Every other start and target change is refused (D1). A stop of the current run, a push
  by hand or a target change that slipped through end the plan as acts of the observer, with the
  rest move (unless the plan is set not to rest, decision 8): the console cannot tell a hand from
  wind. MCP's `stop`, `stop_all` and
  `stop_imaging_run` keep their descriptions; the plan's own tools and the README say what each
  does to a plan.

### Session 2026-12-14 (the owner's answers on the decisions doc "Imaging plan spec 077 decisions")

- Q: What does the plan's own stop do (D2)? → A: The owner's own answer: "Don't end the full
  night, just stop tracking, the lighter option. Ask the user if they'd like to park the scope
  when stopping." So the plan's stop saves the run's stack and turns Track off, and takes `rest`
  true or false: true makes the rest move and turns the cooler off; false moves nothing more. The
  page asks (079); MCP's tool requires the answer.
- Q: What happens to the run a console restart interrupts (F1)? → A: Count its stacking time and
  subs toward its target's share, from the plan file's progress, written at least once a minute
  while a run is in progress; its subs stay on disk. Rebuilding that run's stack from its subs is
  later work, if wanted.
- Q: Who resumes after a restart (F2, replacing D6)? → A: "If it can recover on its own from an
  anomaly, it should without needing my press": the plan carries on by itself after a restart,
  with an alert, counting the interrupted run's time (F1). It waits 60 s for the scope link and
  the camera to come back, then asks the rule; a start refused within 5 minutes of the restart is
  tried again each minute before it counts as a refusal. So there is no resume route or tool.
- Q: Is "up" 1° above the minimum altitude (D5, F3)? → A: "This is fine."
- D1, D3, D4 (with the exception), D7, approval 1 and E1 to E3: as recommended.

### Session 2026-12-14 (the amendment spec 079 asked for, agreed by the owner)

- Q: What must the view carry for the page (079 D3)? → A: Each item's share under the key the
  request used (`duration_s`, `until_set` or `subs`, the other two absent), its expected stacking
  tonight (`expected_s`) and its short mark (`short`), both from `rule::expected`, which already
  computes them per item (US1-S16); its `stacked_s` and `stacked_subs` with the run in progress
  counted, from the run's `stacking_since` and stacked subs at the read; and `expected` as runs
  `{item, start, stacking_from, end, until}`. Without them the page would copy the rule, and the
  target being imaged would read 0 until its run ends, for hours (FR-017).
- Q: Can the list be emptied (079 D4)? → A: The owner: "If someone deletes the last item, maybe it
  just deletes the entire imaging run entry?" So `{"items":[]}` clears a plan that is not active:
  `PUT` answers `null`, the view is `null` and the plan file goes (FR-009, FR-014, FR-034). It is
  refused while a plan is active, as every set is. No new route.
- Q: Does the plan always rest the telescope at its end (079 D5 and D9)? → A: The owner: "Too much
  focus on parking the scope. When creating or running an imaging plan it should give you an
  option to park when finished. If you click stop imaging, you should ask if they still want to
  park the scope." So the plan carries `rest_at_end`, true for a new plan and kept when its list
  is set again on a `ready` plan and true again for a list set on an `ended` one (each night
  starts resting), changed by `PUT /api/imaging/plan/rest_at_end` while the plan is `ready`,
  `waiting`, `running` or `paused`: it moves nothing, so the guard leaves it open; once the end
  steps begin they keep the decision they began with. With it false, the end steps of every ending skip the rest
  move: stop the run, Track off and the cooler off (nobody is imaging), `rested` false, and the
  words say to cap the tube. The plan's own stop keeps its `rest` (D2), and the page asks it only
  when `rest_at_end` is true (079). The end steps read the choice when they begin. MCP's tools keep
  their arguments: a plan set over MCP rests at its end unless the choice is cleared on the page,
  and a tool for the choice is later work if wanted (FR-038, FR-040).
- Q: Does the plan keep the imaging camera while it runs (079 D7)? → A: Yes. A run takes the
  imaging camera's lease when it starts, and any start is refused while another taker holds it
  (`crates/finder/src/imaging/mod.rs:862-868`); a refused start ends the plan (FR-019). While a
  plan waits, for hours, the focus aid, darks and flats, a stack, the finder alignment or a single
  frame could each hold or use the camera. So while a plan is `waiting`, `running`, `paused` or
  `resting`, the lease refuses every taker but the imaging run, and a frame taken under no lease is
  refused, for every client, with `an imaging plan is running: stop it first`, before any other
  check. While the plan's run is in progress the run hands the camera to its own focus check and
  focus aid and to its stack, each of which takes its own lease (`the focus aid`,
  `crates/finder/src/imaging/run.rs:1239-1243`; `the stack`, `crates/finder/src/imaging/run.rs:1344-1346`),
  so those two holders pass then. Settings stay open (the plan's own cooler off uses them). The
  cost: no focus by hand between targets; each run's own focus check stays (FR-039). A camera
  already held when Start is pressed refuses the start, with the holder's words and nothing
  moved (FR-014). 078 tells a rested ending from one that left the tube by `ended.rested`, not
  by the alert's kind.
- After round 2 (G1, G2): US5 builds on Sol and US4 on the second builder; a narrow third review
  runs at flip time, on the two blocker fixes and US3's size.

### Session 2026-12-17 (review round 3 at flip time, and the owner's answers)

- Q: Are the stories over the size line split (review r3 T9)? → A: All four, at the review's
  seams (the owner, decision 9). The first halves keep their numbers, so earlier cites of US3,
  US4, US5 and US7 still name the core; the second halves are new numbers: US8 (the console's
  Stop, the plan's own stop and the night ahead), US9 (the words and the rest choice), US10 (the
  plan owns the mount and the imaging camera) and US11 (the console keeps its plan, the rest
  choice's route, the docs). No half holds a stand-in its other half replaces, and the halves of
  a pair build one after the other. Scenarios are numbered afresh within each story.
- Q: Who builds the stories that are not Sol's? → A: DeepSeek V4.1 Flash 1214 (`persona:
  deepseek-implementer`, as spec 090 uses): US4, US9 and US11 (the owner), and US2 and US6 (the
  seat applied the same answer and told the owner). Sol builds US1, US3, US8, US5, US10 and US7.
  At most two DeepSeek stories are ready in one wave (decision 10).
- Q: Do the 2026-12-15 field night's N10 and N14 gate the flip (review r3 T11, T12)? → A: Yes (the
  owner): the fix specs for N10 (a run's own centring read as a push ends the run `pushed_away`)
  and N14 (Track's wobble after due south) land first. 077's rules do not change for them: a run
  that ends `pushed_away` stays the observer's act (FR-016), and the plan reads run endings, not
  tracking error (decision 11).
- Q: (the same evening, revised) Must those fix specs land before the flip? → A: No (the owner,
  "Flip 077"): 077 builds first and the fix specs follow, re-anchored on its code. Until both
  have landed and the bench `kill -9` has passed, no imaging plan runs while nobody is at the
  scope (plan.md § Outside the factory). 077's rules still do not change for them.
- Q: Does the bench `kill -9` still gate the flip? → A: No (the owner, decision 12). The 2-hour
  run is met (2026-12-15: M42, 2 h 20 min, 1,194 of 1,194 subs); the `kill -9` test runs first
  thing at the next field session, before any plan runs while nobody is at the scope, as a safety
  check; `StartLimitIntervalSec=0` is already set; the ntfy trial gates 078 only. The narrow third
  review (G2) ran on 2026-12-17 and is folded here.
- Q: What did round 3 change in the rules (the seat, as plain consequences of round 2's R1 and
  R2)? → A: The rest reads GoTo's Stop count when it is called, before its wait, and the plan reads
  its parts' count before it checks the mark, so a Stop during the rest's wait, or as the rest is
  asked, moves nothing (T1, FR-011, FR-020). A start that answers after the mark is followed by
  the run's stop and Track off, which move nothing, then the cooler off (T2). The mark is written
  to the plan file at once, and a marked file comes up ended (T3). After the mark the plan waits
  for the run to end, 30 s at most, before the cooler off, which the run's hold on the camera
  would refuse (T4). A mark counts from the plan's start until it ends (T5). The plan's own stop
  of a plan that is not active asks nothing (T6). The restart after sunrise says to cap the tube,
  and the restart between dawn and sunrise has its scenario (T7). The console's clock after a
  power cut (T8) is a field-kit check (plan.md § Outside the factory), not a rule: refusing to
  resume unless the clock is synchronised was not taken, since every guard shares that clock.

## Owner decisions

Decisions 1 to 8 were answered on 2026-12-14, 9 to 12 on 2026-12-17. Each keeps the
recommendation it was asked with, then the answer. Decision 8 is the amendment the page asked
for, answered in 079's doc.

1. **D1: does the plan own the mount while it runs?** (US10; FR-030.) (a) **While a plan runs, the
   page and MCP clients cannot start an imaging run, a GoTo, Track, a nudge, a centring, a second
   sync or a direct axis move, and cannot change the session's target: each is refused with `an
   imaging plan is running: stop it first`. Open: Stop, the plan's own stop, a stop of the current
   run, and Track on for the plan's own target while its run waits for Track with Track off (the
   remedy the `waiting_for_track` alert asks for).** (b) Allow them all; any run, move or target
   the plan did not make ends the plan as the observer's act, with the rest move.
   **Recommendation: (a).** One rule, no race between the plan's next start and a press on the
   page. Its cost: no nudge to improve framing mid-plan; stop the plan first.
   **Owner's answer (2026-12-14): (a).**
2. **D2: what does the plan's own stop do?** (US8, US5; FR-042.) (a) **It ends the night now, as
   at dawn: it stops the run (saving its stack), turns Track off, makes the rest move and turns
   the cooler off. Only the console's Stop (the top bar, `POST /api/stop`, MCP `stop` and
   `stop_all`, or Track turned off) ends the plan with nothing moved.** (b) Like the console's
   Stop: it moves nothing and reminds the owner to cap the tube. **Recommendation: (a).** Pressed
   from indoors when cloud comes, the plan's stop leaves the telescope safe without a walk out.
   **Owner's answer (2026-12-14): neither; the plan's stop saves the run's stack and turns Track
   off, and asks whether to park: with `rest` true it also makes the rest move and turns the
   cooler off, with `rest` false nothing more moves.** The console's Stop is unchanged.
3. **D3: how does the console read free disk space?** (US5; FR-028; owner approval 1.) (a) **Add
   `rustix = { version = "1.1.6", default-features = false, features = ["fs", "std"] }` to
   `crates/finder/Cargo.toml` and read `rustix::fs::statvfs` on the imaging folder: the crate,
   version and feature already linked into this binary through `simulator` and `scope-node`
   (Clarifications), so no new code is compiled; `Cargo.lock` gains one line in `finder`'s list.**
   (b) Run `df` as a separate program and read its output (Linux only, a parser to test). (c) The
   scope node's own free space from its health report, as Status's storage row reads it
   (`crates/finder/src/status.rs:598-627`): no dependency, but it measures the node's frame
   folder, which is another disk when the console runs on a laptop. (d) Leave free space out.
   **Recommendation: (a).** Constitution § IV makes it an owner approval.
   **Owner's answer (2026-12-14): (a), with owner approval 1.**
4. **D4: which stories build on Sol only?** (plan.md § Builders.) Recommended: **US1** (the rule
   every decision rests on), **US3** (the plan's loop and its safe ending) and **US7** (state
   across a restart, GoTo's cable wind). US4 is either, placed on Sol; US2, US5 and US6 on the
   second builder. One exception for the owner's OK: US6 builds beside US4 and both write
   `crates/finder/README.md`, in places plan.md § Plan traps 7 keeps apart.
   **Owner's answer (2026-12-14): as recommended, the exception allowed.** After round 2 the owner
   moved US5 to Sol and US4 to the second builder (G1, 2026-12-14): US5 holds the Stop split and
   the guard. After the split (decision 9) the Sol-only list is US1, US3, US8, US5, US10 and US7,
   the second builder is DeepSeek (decision 10), and the README exception passes to US9 beside
   US6.
5. **D5: "up" is 1° above the minimum altitude.** (US1, US2, US5; FR-003, FR-011.) (a) **The plan
   treats a target as up, and rests the telescope, at the minimum altitude plus 1°, the lowest
   altitude every GoTo reaches (Clarifications).** (b) The minimum altitude itself, and GoTo's
   approach margin is changed instead. **Recommendation: (a).** At the minimum altitude itself
   GoTo refuses a rising target, and a refused start ends the night (FR-019). The cost: each
   target's night is a few minutes shorter at each end.
   **Owner's answer (2026-12-14): (a) ("this is fine").**
6. **D6: does an interrupted plan still rest the telescope at dawn?** (US7; FR-035.) (a) **Yes:
   after a console restart the plan starts no run until the owner resumes it, but at dawn (or at
   once, if the restart comes after dawn) it turns Track off, makes the rest move and turns the
   cooler off.** (b) No: nothing moves at all until the owner presses resume. **Recommendation:
   (a).** A restart at 3 AM with the owner asleep would otherwise leave the tube where it stopped
   through sunrise, the hazard the rest exists for. Answer C4 forbids an automatic resume of
   imaging; the rest is not imaging.
   **Owner's answer (2026-12-14): replaced by F2: the plan recovers from a restart by itself,
   with an alert, counting the interrupted run's time; so it is never left waiting for a press.**
7. **D7: does the console's Stop turn the cooler off?** (US8; FR-020.) (a) **Yes: after the
   console's Stop the plan moves nothing, but turns the cooler off (no move; skipped when the
   cooler is off or there is none).** (b) No: after Stop the plan asks nothing at all.
   **Recommendation: (a).** Turning a cooler off moves nothing, and a cooler left on all day wastes
   power on a camera nobody is using.
   **Owner's answer (2026-12-14): (a).**
8. **The page's amendment** (079 decisions D3, D4, D7 and D9; US1, US3 to US11; FR-009, FR-014,
   FR-017, FR-022, FR-038 to FR-042). **(a) The view carries what the page shows (each share by
   its request key, `expected_s`, `short`, the stacking with the run in progress counted); an
   empty list clears the plan; the plan carries `rest_at_end`, the observer's choice to rest the
   telescope at its end, changed by its own route; and while a plan runs the imaging camera is
   the plan's.** **Recommendation: (a).** The page then runs no rule of its own, and nothing holds
   the camera when the next target starts. **Owner's answer (2026-12-14, in 079's doc): (a),
   with D4 and D9 as the owner's own notes read above (Clarifications).** The narrow review of
   the rest choice the owner asked for (079's doc E3) raised three more, which the owner agreed
   as recommended the same evening: a line under the cleared choice on the page (D10, 079 only),
   each new night starting resting (D11, FR-038), and the rest choice staying in US4 on the second
   builder with the sizes of plan.md § Plan traps 1 (D12); after decision 9 it is US9's, on
   DeepSeek.
9. **G3: split the stories over the size line?** (plan.md § Plan traps 1; review r3 T9.) (a) **All
   four (US3, US4, US5 and US7) at the review's seams, each first half keeping its number and the
   second halves numbered US8 to US11.** (b) Only US3 and US7. **Recommendation: (a).** Each seam
   is clean and the 64 KiB line is the standing size rule. **Owner's answer (2026-12-17): (a).**
10. **G4: who builds the stories that are not Sol's?** (plan.md § Builders.) (a) **DeepSeek V4.1
    Flash 1214 (`persona: deepseek-implementer`): US4, US9 and US11, and US2 and US6 likewise.**
    **Owner's answer (2026-12-17): (a) for US4, US9 and US11; the seat applied it to US2 and US6
    and told the owner.** Sol: US1, US3, US8, US5, US10 and US7.
11. **G5: do the field night's N10 and N14 gate the flip?** (Review r3 T11, T12.) (a) **Yes: fix
    specs for both land before 077 flips; 077's rules do not change for them.** (b) No.
    **Recommendation: (a).** **Owner's answer (2026-12-17): (a), revised the same evening to (b)
    with a field rule:** 077 flips first; no plan runs while nobody is at the scope until the
    N10 and N14 fix specs have landed and the bench `kill -9` has passed (plan.md § Outside the
    factory).
12. **G6: does the bench `kill -9` gate the flip?** (Research note § 9, decision 1.) **Owner's
    answer (2026-12-17): no.** It runs first thing at the next field session and before any plan
    runs while nobody is at the scope, a safety check (plan.md § Outside the factory).

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following; the owner approved
approval 1 on 2026-12-14. No existing test,
golden, recorded fixture, `scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml` or `CODEOWNERS`
changes; no proto changes; no existing MCP tool changes its arguments or description. Four MCP
tools are added (US6).

1. **One dependency line** (US5, with D3 (a)): `crates/finder/Cargo.toml` gains
   `rustix = { version = "1.1.6", default-features = false, features = ["fs", "std"] }`, and
   `Cargo.lock`'s `finder` package lists `rustix`. No version in `Cargo.lock` changes and no
   package is added to it. With another answer to D3 this approval falls away.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every scenario runs in `cargo nextest run`. No scenario needs hardware
  or a network, and no test downloads anything or writes outside its scratch folder.
- **T** is console Unix time 1,768,528,800 (2026-01-16 02:00:00 UTC), the start every finder
  rig in `crates/finder/tests` uses (`crates/finder/tests/support/mcp.rs:97`). **The site** is
  latitude 40°, longitude −75°, the rigs' own (`crates/finder/tests/support/goto.rs:158`).
- **The rule** (US1) is `finder::imaging::plan::rule`, pure functions with no clock and no I/O
  (plan.md § The rule). An **item** there is a share and its spans: a time share of N seconds, an
  until-set share, or a sub-count share; a **span** is a pair (rise, set) of console times when
  the item is up.
- **The plan script** (US3, US4, US7 to US9) is `finder::imaging::plan::script::Script`, the plan's
  parts scripted as `finder::imaging::run::script::Script` scripts the run's: it answers the
  night, each target's spans and each start from queues the test fills, and records every call as
  a line of text (plan.md § The plan script). **The plan rig** is `Plan::new(script.steps(),
  clock)` with `clock` an `Arc` of `finder::simulate::ConsoleClock(VirtualClock::new(T))` in a
  paused tokio runtime, so a test sleeps hours of the night in moments. Unless a scenario says
  otherwise: its night ends at T + 30,000 and sunrise is at T + 34,000; the lowest altitude is
  16°; and each target named is a time share of 3,600 s that keeps its subs, with the one span
  (T − 3,600, T + 50,000).
- **The GoTo rig** (US2, US5, US10, US11) is `crate::support::goto::Rig::new(T, alt, az, true)`
  (`crates/finder/tests/support/goto.rs:113-183`): a simulated mount and finder camera on the
  site, in paused time; `rig.sync()` waits for the night's first sync. **The console rig** (US5,
  US6, US10, US11) is the GoTo rig's `AppState` given an imaging folder in a scratch folder
  (`with_imaging`), the run's parts from a `finder::imaging::run::script::Script`
  (`with_imaging_run_steps`) and the console's imaging plan (`with_imaging_plan`, US5), with a
  router built on it; it is written in each test file that uses it.
- **Reads** are `GET /api/imaging/plan`; **MCP calls** go through
  `crate::support::mcp::app(state.clone(), "127.0.0.1")` with the rig's own `AppState`.
- **Oracles.** Literal times and shares chosen in each scenario; arithmetic on them; an
  altitude function written in the test; the Sun's altitude from `goto::sun_horizontal` and a
  target's from `sky::alt_az`, read around a time the code gives (landed, not under test);
  dawn and sunrise at the site computed for this spec with the low-precision solar position of
  the Astronomical Almanac and the IAU 1982 sidereal time, independently of the console (dawn
  1,768,560,246, sunrise 1,768,565,971); the simulator's own mount, as the GoTo tests read it;
  the plan script's recorded calls; README and docs text. No expected value comes from the code
  under test. Nothing in this spec draws on the page, so no scenario needs night mode.

### User Story 1 - One rule picks the next target and shows the night ahead (Priority: P1)

As the observer, I want the console to pick the next target by one rule (of the targets up
now, the one that sets soonest) and to show me the night that rule expects before I press start,
so a badly ordered or over-full list shows itself before the night is spent.

**Why this priority**: every later story asks this rule what to do next. Research note § 3:
sets first gave every target its share in every typed order tried.

**Independent Test**: `crates/finder/tests/console/imaging_plan_rule.rs`, new, under `cargo
nextest run` (`--test console imaging_plan_rule::`).

**Acceptance Scenarios**:

1. **Given** the altitude function 60° − |t − 10,000| / 100 degrees, **When** a committed test
   asks `rule::spans` for the spans at or above 15° from 0 to 20,000, **Then** it answers one
   span whose rise is within 1 s of 5,500 and whose set is within 1 s of 14,500.
2. **Given** the same altitude function, **When** a committed test asks for the spans at or
   above 15° from 8,000 to 12,000, **Then** it answers one span, exactly (8,000, 12,000).
3. **Given** the altitude function 20° − |(t mod 10,000) − 5,000| / 100 degrees, **When** a
   committed test asks for the spans at or above 15° from 0 to 20,000, **Then** it answers two
   spans, within 1 s of (4,500, 5,500) and (14,500, 15,500).
4. **Given** the site and time T, **When** a committed test asks `rule::night` for the night,
   **Then** its end is within 120 s of 1,768,560,246 and its sunrise within 120 s of
   1,768,565,971, and `goto::sun_horizontal`'s altitude is under −18° at the end less 60 s and
   over −18° at the end plus 60 s.
5. **Given** the site and time T + 34,200 (11:30 UTC, after dawn and before sunrise), **When** a
   committed test asks `rule::night`, **Then** it refuses with the words `the night is over:
   astronomical dawn has passed`.
6. **Given** latitude 60°, longitude 10° and time 1,782,000,000 (2026-06-21 00:00 UTC), **When**
   a committed test asks `rule::night`, **Then** it refuses with the words `the Sun does not
   reach 18° below the horizon in the next 24 hours`.
7. **Given** the target `M42` at the site from T to T + 30,000, **When** a committed test asks
   `rule::target_spans` for its spans at or above 16°, **Then** every span's set before
   T + 30,000 is a time where `finder::sky::alt_az` of `M42`'s place gives 16° or more at the set
   less 2 s and under 16° at the set plus 2 s, and every rise after T is a time where it gives
   under 16° at the rise less 2 s and 16° or more at the rise plus 2 s.
8. **Given** three items in typed order, A a time share of 3,600 s with span (T − 3,600,
   T + 7,200), B a time share of 3,600 s with span (T − 3,600, T + 5,400) and C an until-set
   share with span (T, T + 20,000), none started, and the night ending at T + 36,000, **When** a
   committed test asks `rule::next` at T, **Then** it answers start item 1 (B) with
   `duration_s` 3,600 and `keep_subs` true.
9. **Given** items A and B, each a time share of 3,600 s with span (T − 3,600, T + 50,000), and
   the night ending at T + 36,000, **When** a committed test asks `rule::next` at T, **Then** it
   answers start item 0 (A).
10. **Given** the night ending at T + 36,000, item A, a time share of 3,600 s with span
    (T − 3,600, T + 20,000), and item B, a time share of 3,600 s with span (T − 3,600, T + 539),
    **When** a committed test asks `rule::next` at T, **Then** it answers start item 0 (A); and
    with B's span (T − 3,600, T + 540) instead, it answers start item 1 (B) with `duration_s`
    3,600.
11. **Given** the night ending at T + 36,000 and one time-share item of 3,600 s with span
    (T − 3,600, T + 20,000) and 3,301 s stacked, **When** a committed test asks `rule::next` at
    T, **Then** it answers end; and with 3,300 s stacked it answers start item 0 with
    `duration_s` 300.
12. **Given** the night ending at T + 36,000 and items A and B, A's span (T − 3,600, T + 5,000)
    and B's (T − 3,600, T + 9,000), both time shares of 3,600 s, where A's run that started as
    turn 1 failed and B has never started, **When** a committed test asks `rule::next` at T,
    **Then** it answers start item 1 (B); and when B's last start was turn 2, it answers start
    item 0 (A).
13. **Given** the night ending at T + 36,000 and item A alone, with span (T − 3,600, T + 9,000),
    a time share of 3,600 s, whose run that started as turn 1 failed, **When** a committed test
    asks `rule::next` at T, **Then** it answers start item 0 (A).
14. **Given** one time-share item of 3,600 s with span (T + 1,800, T + 9,000) and the night
    ending at T + 30,000, **When** a committed test asks `rule::next` at T, **Then** it answers
    wait until T + 1,800; and when its only span is (T + 29,600, T + 40,000), it answers end.
15. **Given** the night ending at T + 36,000 and one until-set item with span (T − 600,
    T + 5,000), **When** a committed test asks `rule::next` at T, **Then** it answers start item
    0 with `duration_s` 43,200 and no `subs`; and given instead one sub-count item of 200 subs
    with 50 stacked and span (T − 600, T + 6,000), it answers start item 0 with `subs` 150 and
    `duration_s` 43,200.
16. **Given** items A, a time share of 3,600 s with span (T − 3,600, T + 7,200), and B, a time
    share of 3,600 s with span (T − 3,600, T + 5,400), and the night ending at T + 36,000,
    **When** a committed test asks `rule::expected` from T, **Then** it answers two runs: item 1
    from T, stacking from T + 240, to T + 3,840, until `share`; then item 0 from T + 3,840,
    stacking from T + 4,080, to T + 7,200, until `set`; item 0's expected stacking is 3,120 s
    and it is short, item 1's is 3,600 s and it is not short.
17. **Given** that expected night with an exposure of 10 s, a sub size of 32,000,000 bytes and a
    stack size of 260,000,000 bytes, **When** a committed test asks `rule::disk_need` with both
    items keeping their subs, **Then** it answers 22,024,000,000; and with neither keeping its
    subs it answers 12,040,000,000.
18. **Given** a sensor of 4,944 × 3,284 pixels at binning 1 and at binning 2, **When** a
    committed test asks `rule::sub_bytes`, **Then** it answers 32,472,192 and 8,118,048.
19. **Given** plan requests, **When** a committed test calls `plan::validate` on each, **Then**
    `{"items":[{"target":"M42","duration_s":3600},{"target":"M45","until_set":true,"keep_subs":false},{"target":"NGC 752","subs":200}]}`
    answers three items whose targets are `M42`, `M45` and `NGC 752` as typed and whose names are
    `M42`, `M45` and `NGC 752`; `{"items":[]}` answers no items (a list that clears the plan); and
    each of these is refused with the words given: `{}` (`items must be a list of at most 20
    targets`), 21 items (the same), an item that
    is not an object (`each item must be an object`), a `target` that is not a string (`target
    must be a catalog id or a planet's name`), an item with both `duration_s` and `subs` (`each
    item takes one of duration_s, until_set or subs`), an item with none (the same), `duration_s`
    299 and 43,201 (`duration_s must be from 300 to 43200`), `subs` 0 (`subs must be from 1 to
    100000`), `until_set` false (`until_set must be true`), target `M999` (`unknown target
    "M999"`), and a key `exposure_ms` at the top or inside an item (`unknown key exposure_ms`).
20. **Given** `GLOSSARY.md`, **When** a committed test reads it, **Then** it holds the entry
    `**Imaging plan**:`, after `**Imaging run**:`, with the texts `a list of imaging targets for
    one night`, `starts one imaging run at a time`, `of the targets up now, the one that sets
    soonest`, and an `_Avoid_:` line naming `night plan`, `schedule`, `sequence` and `queue`; and
    the entry `**Rest**:` after it, with the texts `where an imaging plan leaves the telescope`,
    `toward the visible pole` and `before sunrise`, and an `_Avoid_:` line naming `park`.

---

### User Story 2 - GoTo can rest the telescope at a direction on the sky (Priority: P1)

As the observer, I want the console to move the telescope to a stated altitude and azimuth and
stop there, under every GoTo guard, so the night can end with the tube where the Sun cannot
reach it.

**Why this priority**: the research note's one blocker (§ 7): a tube left where it stopped can
have the Sun cross it after sunrise, when the Sun guard forbids every move.

**Independent Test**: `crates/finder/tests/motion/goto/rest.rs`, new, under `cargo nextest run`
(`--test motion goto::rest::`).

**Acceptance Scenarios**:

1. **Given** the GoTo rig at altitude 40° and azimuth 120° after `rig.sync()` and `rig.second()`
   (which fits the rig's base tilt, `crates/finder/tests/support/goto.rs:247-261`), **When** a
   committed test awaits `rig.state.goto().unwrap().rest(16.0, 0.0)`, **Then** it answers `Ok`,
   both axes of the simulated mount are still, the simulated telescope's true altitude is within
   0.5° of 16° and its true azimuth within 1° of 0° (or 360°), and GoTo's progress reads
   `done` with `correction` 0.
2. **Given** the GoTo rig after a sync, with the session's site then moved so that the Sun
   stands 5° up, as `crates/finder/tests/motion/goto/refusals.rs:75-90` moves it, **When** a
   committed test awaits `rest(16.0, 0.0)`, **Then** it answers `Err("Sun is up")` and neither
   axis has moved.
3. **Given** the GoTo rig with its frames stopped and its model reset, as
   `crates/finder/tests/motion/goto/refusals.rs:95-101` does, **When** a committed test awaits
   `rest(16.0, 0.0)`, **Then** it answers `Err("the night has no sync yet")`.
4. **Given** the GoTo rig after a sync, minimum altitude 15°, **When** a committed test awaits
   `rest(10.0, 0.0)`, **Then** it answers `Err("target is below the minimum altitude at
   arrival")` and neither axis has moved.
5. **Given** the GoTo rig after a sync with a rest under way to (16°, 0°), **When** `POST
   /api/stop` is sent 2 s after the start, **Then** the rest answers an `Err` whose words are
   GoTo's progress `reason`, GoTo's progress reads `halted` or `failed`, and both axes are still
   within 3 s.
6. **Given** the GoTo rig after a sync, **When** a committed test awaits `rest(16.0, 0.0)`,
   **Then** no finder camera frame is waited for after the move ends: the rest answers within
   2 s of both axes stopping.
7. **Given** the GoTo rig after `rig.sync()` and `rig.second()`, a GoTo to `M42` started with
   `POST /api/goto` and `POST /api/stop` sent 2 s later, **When** a committed test awaits `rest(16.0, 0.0)` at once after the
   stop answers, **Then** it answers `Ok`, not `the mount is already moving`, and the simulated
   telescope's true altitude is within 0.5° of 16°.
8. **Given** the GoTo rig, **When** a committed test reads `finder::goto::REACH_MARGIN_DEG`,
   **Then** it is 1.0; and after a sync with minimum altitude 15°, a GoTo to `M42` placed at 15.3°
   by `rig.site_for_altitude("M42", 15.3)` (as `crates/finder/tests/motion/goto/refusals.rs:66`
   places it at 15.2°) is refused with `approach would go below the minimum altitude`, while
   `rest(16.0, 0.0)` answers `Ok`.
9. **Given** the GoTo rig after a sync, **When** `GoTo::wind()` is read, a copy of that record
   with `travel_deg` 300 is given to `GoTo::restore_wind`, and `GoTo::wind()` is read again,
   **Then** the second reading's `travel_deg` is 300 within 0.01; and when instead a copy with
   `travel_deg` 300 and its `night` changed by 86,400 s is given, the second reading's travel is
   the first reading's.
10. **Given** the GoTo rig after a sync with a GoTo to `M42` under way, **When** a committed test
    calls `rest(16.0, 0.0)` (it waits while GoTo is busy) and sends `POST /api/stop` 1 s later,
    **Then** the rest answers `Err("the observer stopped it")` and the simulated telescope's true
    altitude never comes within 5° of 16° in the next 60 s; and once both axes are still,
    `rest_since(n, 16.0, 0.0)` with `n` read from `stop_count()` before a further `POST /api/stop`
    answers `Err("the observer stopped it")` and neither axis moves in the next 10 s.

---

### User Story 3 - The plan runs its targets and ends the night safely (Priority: P1)

As the observer, I want to press start once and have the console run my targets one after another by
the rule, wait while none is up, and at dawn stop, rest the telescope and turn the cooler off.

**Why this priority**: this is the feature; every other story serves it. The stops and the night
ahead are US8's (decision 9).

**Independent Test**: `crates/finder/tests/console/imaging_plan_run.rs`, new, under `cargo nextest
run` (`--test console imaging_plan_run::`).

**Acceptance Scenarios**:

1. **Given** the plan rig with items `M42` (a time share of 3,600 s, span (T − 3,600, T + 20,000))
   and `M45` (a time share of 1,800 s, span (T − 3,600, T + 6,000)), in that order, and two
   scripted runs, each stacking from 120 s after its start until its `duration_s` and ending
   `duration_limit` with a saved stack, **When** the plan is started at T, **Then** the script's
   calls are, in order, `start M45 duration_s=1800 keep_subs=true`, `start M42 duration_s=3600
   keep_subs=true`, `track_off`, `rest 16 0` and `cooler_off`; the view's `ended.reason` is
   `done`, at T + 5,640 within 2 s; and `M42`'s `stacked_s` is 3,600 and `M45`'s 1,800, each
   within 2 s, both `done` true.
2. **Given** the plan rig with `M42` an until-set share with span (T − 3,600, T + 50,000) and a
   scripted run that stacks from 120 s after its start until stopped, **When** the plan is
   started at T, **Then** at T + 30,000 within 2 s (the scripted night's end) the calls after the
   start are `stop_run`, `track_off`, `rest 16 0` and `cooler_off`; `ended.reason` is
   `night_end`; and `M42`'s `stacked_s` is within 2 s of 29,880.
3. **Given** the plan rig with `M42`, a time share of 3,600 s with span (T + 1,800, T + 9,000),
   **When** the plan is started at T, **Then** at T + 1,000 the view's state is `waiting` with
   `next.at` T + 1,800 and no `start` call has been made, and at T + 1,802 the calls hold
   `start M42 duration_s=3600 keep_subs=true`.
4. **Given** the plan rig with `M42`, an until-set share with spans (T − 600, T + 20,000) and
   (T + 25,000, T + 29,000), a first scripted run ending `too_low` at T + 3,000 with a saved
   stack and a second that stacks until stopped, **When** the plan is started at T, **Then** no
   second `start` is made before T + 24,999, a second `start M42 duration_s=43200
   keep_subs=true` is made at T + 25,000 within 2 s, and after the night's end `M42`'s `runs` is 2
   and `failures` 0.
5. **Given** the plan rig with `M45` (span (T − 3,600, T + 6,000)) and `M42` (span (T − 3,600,
   T + 20,000)), a first scripted run ending `subs_failing` at T + 700 with nothing stacked and
   not saved, and a second ending `duration_limit` with a saved stack, **When** the plan is
   started at T, **Then** the first start is `M45`, the second is `M42`, and `M45`'s `failures`
   is 1.
6. **Given** the plan rig with `M42` and a first scripted start refused with the words `the
   imaging camera is not ready`, **When** the plan is started at T, **Then** `ended.reason` is
   `refused`, `ended.message` holds `the imaging camera is not ready`, and the calls after the
   start are `track_off`, `rest 16 0` and `cooler_off`.
7. **Given** the plan rig running a scripted run, **When** the run ends `pushed_away`, **Then**
   `ended.reason` is `observer` and the calls end `track_off`, `rest 16 0`, `cooler_off`; and
   the same holds when the run ends `stopped` with no call of `plan.observer_stopped()`.
8. **Given** the plan rig whose rest is scripted to fail with the words `Sun is up`, **When** a
   plan of `M42` reaches its end, **Then** `ended.rested` is false and `cooler_off` is still
   called after the failed rest; and with the rest made, `ended.rested` is true.
9. **Given** the plan rig, **When** `plan.start` is called with no items set, while a plan runs,
   while the script answers busy with `an imaging run is running: stop it first`, and with a
   script whose night refuses with `the night is over: astronomical dawn has passed`, **Then**
   each is refused with 409 and the words, in order, `no imaging plan is set`, `an imaging plan
   is running: stop it first`, `an imaging run is running: stop it first` and `the night is
   over: astronomical dawn has passed`, and no `start` call is made; and `plan.set` while a plan
   runs is refused 409 with `an imaging plan is running: stop it first`.
10. **Given** a plan of `M42` that has ended `done`, **When** `plan.start` is called again, **Then**
    it starts, and `M42`'s `stacked_s`, `runs` and `failures` read 0 at once after the start.
11. **Given** the plan rig before a start, **When** `plan.set` is given `M42` a time share of
    3,600 s, `M45` an until-set share and `NGC 752` a sub-count share of 200 subs, **Then** the
    view's items hold, in order, `duration_s` 3600 and no key `until_set` or `subs`; `until_set`
    true and no key `duration_s` or `subs`; and `subs` 200 and no key `duration_s` or `until_set`.
12. **Given** the plan rig with `M42` set and not started, **When** `plan.set` is given no items,
    **Then** it answers no view, `plan.view()` is none and `plan.start` is refused with `no
    imaging plan is set`; and given no items while a plan runs, it is refused 409 with `an imaging
    plan is running: stop it first` and the plan runs on.

---

### User Story 4 - Nobody at the telescope (Priority: P2)

As the observer indoors, I want the plan to answer a focus pause and a run left waiting for Track by
itself, and to stop wasting the night on runs that fail, so the night goes on or ends safely without
me.

**Why this priority**: the owner's answers C1, C2 and F1; without them one cloud or one fault holds
the night for hours with nobody told. The words and the rest choice are US9's (decision 9).

**Independent Test**: `crates/finder/tests/console/imaging_plan_failing.rs`, new, under `cargo
nextest run` (`--test console imaging_plan_failing::`).

**Acceptance Scenarios**:

1. **Given** the plan rig with `M42` and a scripted run that enters `focus_pause` 60 s after its
   start, **When** the plan is started at T, **Then** a `focus_pause` alert whose message holds
   `going on anyway in 5 minutes` is in the view at T + 60 within 2 s, no `go_anyway` call is made
   before T + 359, and a `go_anyway` call is made at T + 360 within 2 s.
2. **Given** the plan rig with `M42` and a scripted run that enters `paused_by_tracker` 600 s
   after its start with the script's Track off, **When** a committed test starts the plan at T,
   **Then** the view holds a `waiting_for_track` alert whose message holds `Turn Track on within
   10 minutes` and whose `at` is T + 600 within 2 s, the script's timed calls record one
   `stop_run` at T + 1,200 within 2 s and none before T + 1,199, and `M42`'s `failures` is 1
   although the run saved a stack.
3. **Given** the same plan, with the script's Track turned on at T + 900 and off again at
   T + 1,000, **When** the plan runs, **Then** no `stop_run` call is made before T + 1,599, one
   is made at T + 1,600 within 2 s, and the view holds two `waiting_for_track` alerts.
4. **Given** the plan rig with `M42` and `M45` and four scripted runs, the first two ending
   `subs_failing` with nothing stacked and not saved, the third ending `duration_limit` with a
   saved stack and the fourth stacking until stopped, **When** the first two end, the second at
   time P, **Then** a `track_off` call follows at once, the view's state is `paused` and a
   `plan_paused` alert is in it; no `start` call is made before P + 899; the third start is made
   at P + 900 within 2 s; and after it saves its stack the state is `running` or `waiting`.
5. **Given** the plan rig with `M42` and `M45` and every scripted run ending `subs_failing` with
   nothing stacked, each 300 s after its start, **When** the plan pauses at P, **Then** starts are made at P + 900,
   P + 1,800, P + 2,700, P + 3,600, P + 4,500 and P + 5,400, each within 2 s, and after the run
   started at P + 5,400 ends, `ended.reason` is `failing`, `ended.message` holds `No run saved a
   stack for 90 minutes`, and the calls end `track_off`, `rest 16 0`, `cooler_off`.
6. **Given** the plan rig with a first scripted run ending `subs_failing` with nothing stacked
   and a second ending `too_low` with nothing stacked, **When** both have ended, **Then** no
   `track_off` call has been made and the state is not `paused`.

---

### User Story 5 - The console runs the plan from its routes (Priority: P1)

As the observer, I want to set, start and stop the plan from the console's API with its runs started
on the real session, with my own Stop always ending it with nothing moved.

**Why this priority**: until the console's parts exist, the plan runs only against a script. The
plan's hold on the mount and the imaging camera is US10's (decision 9).

**Independent Test**: `crates/finder/tests/motion/imaging_plan.rs`, new, under `cargo nextest run`
(`--test motion imaging_plan::`).

**Acceptance Scenarios**:

1. **Given** the console rig after `rig.sync()`, **When** `GET /api/imaging/plan` is sent before
   any plan is set, **Then** it answers 200 with the JSON `null`.
2. **Given** the console rig, **When** `PUT /api/imaging/plan` is sent with
   `{"items":[{"target":"M42","duration_s":3600},{"target":"M45","until_set":true}]}`, **Then**
   it answers 200 with a view whose `state` is `ready`, whose items are named `M42` and `M45`,
   whose `night.end` is within 120 s of 1,768,560,246, whose `expected` holds at least one run,
   whose `disk.free_bytes` is a number over 0 and whose `rest` is `{"alt_deg":16.0,"az_deg":0.0}`;
   with the session's site at latitude −35°, its `rest.az_deg` is 180;
   and `PUT` with `{"items":[]}` then answers 200 with the JSON `null`, after which `GET
   /api/imaging/plan` answers `null`.
3. **Given** the console rig after a sync, **When** `PUT /api/imaging/plan` is sent with
   `{"items":[{"target":"M3","duration_s":3600}]}` (`M3` is under 16° at T and rises before
   dawn), **Then** the view's first expected run starts at a time where `finder::sky::alt_az` of
   `M3`'s place at the site gives under 16° at that time less 2 s and 16° or more at that time
   plus 2 s.
4. **Given** the console rig with the plan of US5-S2 set, **When** `POST /api/imaging/plan/start` is
   sent with `{}`, **Then** it answers 200 with a `state` of `running` or `waiting`, and within 2 s
   the session's target (`GET /api/session`) is the target the plan's `current` names and the run's
   script has been asked to point.
5. **Given** the console rig with the plan started, **When** `POST /api/stop` is sent and the
   run's script then ends the run (its mount part `MountState::Ended(Ending::Stopped)`), **Then**
   the plan's `ended.reason` is `stopped` within 2 s, `ended.rested` is false, and the simulated
   mount's axes, once still, stay within 0.1° of where they stopped for 60 s.
6. **Given** the console rig after `rig.sync()` and `rig.second()` at altitude 40° and azimuth
   120°, with a plan of `M42`
   as an until-set share started, **When** the run's script ends the run `too_low` (its mount
   part set to `MountState::Ended(Ending::TooLow)`), **Then** within 120 s the plan's
   `ended.reason` is `done`, `ended.rested` is true, both axes of the simulated mount are still,
   and the simulated telescope's true altitude is within 0.5° of 16° and its azimuth within 1° of
   0° (or 360°).
7. **Given** the console rig after `rig.sync()` and `rig.second()`, with a plan started, **When**
   `POST /api/imaging/plan/stop` is sent
   with `{"rest":true}`, **Then** it answers 200, and within 120 s `ended.reason` is
   `plan_stopped`, `ended.rested` is true and the simulated telescope's true altitude is within
   0.5° of 16°; with `{"rest":false}` instead, `ended.rested` is false and the simulated mount's
   axes, once still, stay within 0.1° of where they stopped for 60 s; and with `{}` it answers
   400 with the JSON `error` `rest must be true or false`.
8. **Given** the console rig after `rig.sync()` with the plan of US5-S2 set and a lease for `the
   focus aid` held on the rig's imaging camera, **When** `POST /api/imaging/plan/start` is sent
   with `{}`, **Then** it answers 409 with the JSON `error` `the imaging camera is held by the
   focus aid`, `GET /api/imaging/plan`'s `state` is still `ready`, and the simulated mount's axes
   stay within 0.1° of where they were for 60 s.

---

### User Story 6 - MCP clients can set, start, read and stop the plan (Priority: P2)

As the observer with an AI assistant, I want the plan's actions as MCP tools through the same
guards, so the assistant can set up a night and report on it.

**Why this priority**: until the page (079) lands, MCP is the way to use the plan.

**Independent Test**: `crates/finder/tests/mcp/imaging_plan.rs`, new, under `cargo nextest run`
(`--test mcp imaging_plan::`).

**Acceptance Scenarios**:

1. **Given** the console rig, **When** MCP `tools/list` is asked, **Then** it lists
   `set_imaging_plan`, `get_imaging_plan`, `start_imaging_plan` and `stop_imaging_plan`;
   `get_imaging_plan`'s `readOnlyHint` is true and the other three's is not;
   `start_imaging_plan`'s input schema has an optional boolean `anyway`; and
   `stop_imaging_plan`'s has a required boolean `rest`.
2. **Given** the console rig, **When** `set_imaging_plan` is called with the items of US5-S2 and
   `GET /api/imaging/plan` is then read on the same rig at the same virtual instant, **Then** the
   tool's structured result is `{"plan": ...}` whose `plan` equals the route's body in every key
   but `disk.free_bytes`; and called with `{"items":[]}` after that, its structured result is
   `{"plan": null}` and `GET /api/imaging/plan` answers `null`.
3. **Given** the console rig, **When** `get_imaging_plan` is called before any plan, **Then** its
   structured result is `{"plan": null}`; and after `set_imaging_plan` its `plan` equals the body
   of `GET /api/imaging/plan` read at the same instant, but `disk.free_bytes`.
4. **Given** the console rig after `rig.sync()`, with the plan of US5-S2 set, a session kind of
   imaging set and the setup step `imaging_focus` not done, **When** `start_imaging_plan` is called with `{}`, **Then** it
   answers `{"started":false,"warnings":[...]}` whose warnings name `imaging_focus`, and the plan's
   state stays `ready`; and called with `{"anyway":true}` it starts the plan.
5. **Given** the console rig with a plan started, **When** `stop_imaging_plan` is called with
   `{"rest":true}`, **Then** its `plan`'s state is `resting` or `ended` at once, and within 120 s
   `ended.reason` is `plan_stopped` and `ended.rested` is true; and called with `{}` it answers a
   tool error with the words `rest must be true or false`.
6. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds the
   line `The imaging plan has tools of its own:` before `### MCP under WSL2`, and a bullet for each
   of `set_imaging_plan`, `get_imaging_plan`, `start_imaging_plan` and `stop_imaging_plan` after
   that line, the one for `stop_imaging_plan` saying to ask the observer whether to rest the
   telescope, and the last saying `stop_imaging_run` ends a running plan, which then rests the
   telescope if it is set to, while `stop` ends it with nothing moved.
7. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds the
   rows `| \`GET /api/imaging/plan\` |`, `| \`PUT /api/imaging/plan\` |`, `| \`POST
   /api/imaging/plan/start\` |` and `| \`POST /api/imaging/plan/stop\` |`, the text `an imaging
   plan is running: stop it first`, and `by` (`page`, `mcp` or `plan`).

---

### User Story 7 - A console restart keeps the plan going (Priority: P2)

As the observer indoors, I want a console that restarts mid-night to pick the plan up by itself,
with its progress, the time the interrupted run had stacked, and GoTo's cable wind kept, and an
alert telling me it happened.

**Why this priority**: the owner's answers C4, F1 and F2. Today a restart loses everything but the
subs (`crates/finder/README.md:2429-2433`) and every whole turn of cable wind. The console's own
file, the rest choice's route and the docs are US11's (decision 9).

**Independent Test**: `crates/finder/tests/console/imaging_plan_restart.rs`, new, under `cargo
nextest run` (`--test console imaging_plan_restart::`).

**Acceptance Scenarios**:

1. **Given** the plan rig given a file `imaging-plan.json` in a scratch folder
   (`Plan::with_file`), with the script's wind set to `{"travel_deg":120.0}`, and `M42` started
   with a scripted run stacking, **When** a committed test reads the file, **Then** it is JSON with
   `format` `imaging-plan/1`, `state` `running`, the item `M42` with its share, `rest_at_end`
   true and `wind` `{"travel_deg":120.0}`.
2. **Given** that running plan, **When** the script's wind becomes `{"travel_deg":170.0}` and no
   other change is made, **Then** within 2 s the file's `wind` is `{"travel_deg":170.0}`; and a
   change to `{"travel_deg":180.0}` after that is not written (under 45° from the last write).
3. **Given** that running plan, its scripted run stacking from T + 120, **When** a committed test
   reads the file at T + 300 and at T + 1,320, **Then** its `current` holds `stacking_since`
   T + 120 and a `stacked_s` within 60 of 180 and of 1,200 respectively.
4. **Given** a file whose plan was running `M42` with its run stacking since T + 120 and last
   written at T + 1,320 with 120 subs stacked, **When** a second plan rig is built on the same file
   with a new script, **Then** its `alerts` end with a `restarted` alert whose message holds `The
   console restarted while the imaging plan ran; it carries on.`, the new script's calls hold
   `restore_wind` once, `M42`'s `stacked_s` is 1,200, `stacked_subs` 120, `runs` 1 and `failures`
   0, no `start` call is made in the first 59 s, and a `start` call is made within 62 s.
5. **Given** that restart with the new script refusing its first two starts with `the scope node
   is not connected` and then answering a run that stacks, **When** the plan runs, **Then** starts
   are tried at the restart plus 60 s, 120 s and 180 s, each within 2 s, and the plan does not end
   `refused`; and with every start refused, the plan ends `refused` at the restart plus 360 s
   within 2 s, its calls ending `track_off`, `rest 16 0` and `cooler_off`.
6. **Given** a file whose plan was `resting` with reason `plan_stopped` and `rest` true, **When** a
   plan rig is built on it, **Then** the calls are `track_off`, `rest 16 0` and `cooler_off`, no
   `start` call is made, and `ended.reason` is `plan_stopped`.
7. **Given** a file whose plan was `ready`, and one whose plan had ended, **When** a plan rig is
   built on each, **Then** each comes back in that state with no `restarted` alert and no call; and
   given a file whose plan was running with a saved sunrise of T + 34,000, when a plan rig is built
   on it with its clock at T + 40,000, **Then** its state is `ended` with reason `interrupted`, its
   `alerts` end with a `restarted` alert holding `the plan was not resumed and nothing moved. Cap
   the tube.`, and its script records no call for 600 s; and given that file with no `wind`, its
   saved night ending at T + 30,000, built with its clock at T + 31,000 (after dawn, before
   sunrise), **Then** after 60 s its calls are `track_off`, `rest 16 0` and `cooler_off`, and
   `ended.reason` is `night_end`.
8. **Given** the plan rig given a file, with `M42` set and `plan.set_rest_at_end(false)` called,
   **When** a committed test reads the file and builds a second plan rig on it, **Then** the
   file holds `rest_at_end` false and the second plan's view has `rest_at_end` false; and after
   `plan.set` is given no items on the second rig, the file is gone.
9. **Given** a file whose plan was `resting` with reason `night_end`, its rest decided false as
   its end steps began (the plan set not to rest) and `track_off` not yet done, **When** a plan
   rig is built on it, **Then** the calls are `track_off` and `cooler_off`, with no `rest`, and
   `ended.rested` is false.
10. **Given** a file whose plan was `resting` with reason `night_end`, its rest decided true,
    `track_off` done and the console's Stop marked, **When** a plan rig is built on it, **Then** the
    only call is `cooler_off` and `ended.rested` is false; given a file whose plan was running `M42`
    with the console's Stop marked, the only call is `cooler_off`, no `start` call is made in 120 s
    and `ended.reason` is `stopped`; and on a plan rig given a file and running `M42` with a
    scripted run that stacks until stopped, the file holds `stop_marked` true within 2 s of
    `plan.observer_stopped()`.

---

### User Story 8 - The console's Stop, the plan's own stop and the night ahead (Priority: P1)

As the observer, I want my Stop to end the plan with nothing moved whenever I press it, the plan's
own stop to ask whether to rest the telescope, and the plan's view to show the night it expects and
the target being imaged as it stacks.

**Why this priority**: a Stop the plan misses moves the tube with someone at it (round 2 R1, round 3
T1 to T6); and the page (079) reads the expected night and the live stacking from the view. Split
from US3 (decision 9).

**Independent Test**: `crates/finder/tests/console/imaging_plan_stops.rs`, new, under `cargo nextest
run` (`--test console imaging_plan_stops::`).

**Acceptance Scenarios**:

1. **Given** the plan rig running a scripted run that stacks until stopped, **When**
   `plan.observer_stopped()` is called and the script ends the run (`end_run("stopped", true)`) 10 s
   later, **Then** `ended.reason` is `stopped`, the only call that follows the mark is `cooler_off`,
   made 10 s or more after the mark (once the run has ended), `ended.rested` is false, and
   `ended.message` holds `Cap the tube before sunrise.`; and with a second scripted run queued,
   `plan.start` then starts the plan again: its view's state is `running` and a second `start` call
   is made.
2. **Given** the plan rig running a scripted run that stacks until stopped, **When**
   `plan.stop(true)` is called, **Then** it answers at once with a view whose state is `resting`,
   and within 120 s the calls after the start are `stop_run`, `track_off`, `rest 16 0` and
   `cooler_off`, `ended.reason` is `plan_stopped` and `ended.rested` is true; and with
   `plan.stop(false)` instead, the calls after the start are `stop_run` and `track_off` alone and
   `ended.rested` is false; and `plan.stop(true)` called on that plan once it has ended answers its
   view with the same `ended`, and no call follows.
3. **Given** the plan rig before a start, **When** `plan.set` is given `M42` and `M45` with the
   spans of US3-S1, **Then** the view's state is `ready`, its `expected` holds two runs, the first
   for `M45`, and its `night.end` is T + 30,000 and `night.sunrise` T + 34,000; and while the first
   run stacks, its `expected` starts with that run and holds a run for `M42` after it.
4. **Given** the plan rig running a scripted run that has entered `paused_by_tracker` with the
   script's Track off, **When** `plan.waiting_for_track()` is read, **Then** it is true; and with
   the script's Track on it is false.
5. **Given** the plan rig running a scripted run that stacks until stopped and takes 20 s to end
   after `stop_run` (the script's save delay), **When** `plan.stop(true)` is called and
   `plan.observer_stopped()` 5 s later, while the run still saves, **Then** the calls after the
   start are `stop_run` and `cooler_off` alone, with no `track_off` and no `rest`; `ended.reason`
   is `plan_stopped`, `ended.rested` is false, and `ended.message` holds `Cap the tube before
   sunrise.`
6. **Given** the plan rig before a start, **When** `plan.set` is given `M42` a time share of 3,600 s
   and `M45` an until-set share, **Then** each item of the view holds `expected_s`, a number, and
   `short`, true or false; every run in `expected` holds the keys `item`, `start`, `stacking_from`,
   `end` and `until`; and its `disk` holds `need_bytes`, a number, and `free_bytes`
   1,000,000,000,000 (the script's).
7. **Given** the plan rig with `M45`, a time share of 1,800 s, and a scripted run that stacks from
   120 s after its start until stopped (one sub per 10 s), **When** the plan is started at T and
   its view is read at T + 1,000, **Then** `M45`'s `stacked_s` is within 2 of 880 and its
   `stacked_subs` is 88, the run in progress counted; and after `end_run("duration_limit",
   true)` at T + 1,000, `M45`'s `stacked_s` is still within 2 of 880 and its `runs` is 1.
8. **Given** the plan rig whose first start is scripted to answer its run 5 s after it is asked
   (`set_start_delay(5.0)`), **When** the plan is started at T and `plan.observer_stopped()` is
   called at T + 2, **Then** the calls after the start are `stop_run`, `track_off` and `cooler_off`,
   with no `rest`, and `ended.reason` is `stopped`; and with that start refused instead (`the scope
   node is not connected`), the only call after the start is `cooler_off` and `ended.reason` is
   `stopped`.

---

### User Story 9 - What the plan says, and the rest choice (Priority: P2)

As the observer, I want every ending to say in plain words what the plan did and where the telescope
is, and to choose whether the plan rests the telescope at its end.

**Why this priority**: the owner's answer D4 and decision 8: the ending's words are the alert 078
sends. Split from US4 (decision 9).

**Independent Test**: `crates/finder/tests/console/imaging_plan_words.rs`, new, under `cargo nextest
run` (`--test console imaging_plan_words::`).

**Acceptance Scenarios**:

1. **Given** the plan rig whose rest is scripted to fail with the words `Sun is up`, **When** a
   plan of `M42` ends `done`, **Then** `ended.message` holds `The rest move failed: Sun is up.
   Cap the tube before sunrise.`, and the view's `alerts` hold, in order, a `plan_ended` alert
   and a `rest_failed` alert, each with `at` and `message`.
2. **Given** the plan rig, **When** a plan of `M42` ends `done` with its rest made, **Then**
   `ended.message` holds `Every target has had its share, or none can run again tonight` and `The
   telescope rests due north at 16°, with the cooler off.`, and `alerts` holds one `plan_ended`
   alert; when the script's cooler is set to fail with `no cooler answer`, it holds `the cooler
   could not be turned off: no cooler answer`; and a plan stopped with `plan.stop(false)` ends
   with a message holding `The imaging plan was stopped. Track is off; the telescope was not
   moved. Cap the tube before sunrise.`
3. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds,
   after the heading `## An imaging plan` (the last section, after `### Field checklist: the first
   imaging run`), the texts `starts one imaging run at a time`, `it starts the one that sets
   soonest`, `A target whose run failed waits until every other target that can run has had a
   turn`, `At astronomical dawn`, `toward the visible pole, 1° above the minimum altitude`,
   `Only the console's Stop, or the plan's own stop without the rest, ends a plan set to rest with
   nothing moved`, `A second sync makes the rest land where it aims`, `waits 5 minutes, then goes on
   anyway`, `still paused with Track off after 10 minutes`, `two runs in a row`, `every 15 minutes
   for up to 90 minutes`, `A run that ends too low never counts as failed`, `The copy a scope
   node keeps is not counted` and `A plan set not to rest ends its night with Track and the cooler
   off and the telescope where it is`.
4. **Given** the plan rig with `M42` (a time share of 3,600 s, span (T − 3,600, T + 20,000)), a
   scripted run stacking from 120 s after its start for 3,600 s and ending `duration_limit` with
   a saved stack, and `plan.set_rest_at_end(false)` called before the start, **When** the plan
   ends `done`, **Then** the script's calls are, in order, `start M42 duration_s=3600
   keep_subs=true`, `track_off` and `cooler_off`; `ended.rested` is false; `ended.message` holds
   `The plan was set not to rest the telescope: Track and the cooler are off, and the telescope
   was not moved. Cap the tube before sunrise.`; and `alerts` holds one `plan_ended` alert and no
   `rest_failed` alert; and with `M42` an until-set share whose scripted run stacks until
   stopped, the choice off, at T + 30,000 within 2 s (the night's end) the calls after the start
   are `stop_run`, `track_off` and `cooler_off` and `ended.reason` is `night_end`.
5. **Given** the plan rig, **When** `plan.set_rest_at_end(false)` is called before any list is
   set, **Then** it is refused 409 with `no imaging plan is set`; with `M42` set, the view's
   `rest_at_end` is true, `set_rest_at_end(false)` answers a view whose `rest_at_end` is false,
   and a second `plan.set` of `M42` and `M45` keeps it false; and with that plan started, a
   scripted run stacking until stopped, `set_rest_at_end(true)` answers a view whose
   `rest_at_end` is true, and at T + 30,000 within 2 s the calls after the start are `stop_run`,
   `track_off`, `rest 16 0` and `cooler_off`.
6. **Given** the plan rig with `M42` set, `set_rest_at_end(false)` and a scripted run stacking
   until stopped, **When** the plan is started at T and `plan.stop(true)` is called, **Then** the
   calls after the start are `stop_run`, `track_off`, `rest 16 0` and `cooler_off`, and
   `ended.rested` is true: the stop's own `rest` decides.
7. **Given** the plan rig with `M42` set, `plan.set_rest_at_end(false)` called, and the plan
   started at T and ended by `plan.stop(false)`, **When** `plan.set_rest_at_end(true)` is called
   and then `plan.set` is given `M42` again, **Then** the first is refused 409 with `the imaging
   plan is ending or has ended`, and the set answers a view whose `state` is `ready` and whose
   `rest_at_end` is true: a list set on an ended plan starts resting again.

---

### User Story 10 - The plan owns the mount and the imaging camera while it runs (Priority: P1)

As the observer, I want the page and MCP clients kept from moving the telescope or taking the
imaging camera while a plan runs, but for Track when a run waits for it.

**Why this priority**: D1 and decision 8: a press on the page would race the plan's next start, and
a taker holding the camera when the next target starts ends the night. Split from US5 (decision 9).

**Independent Test**: `crates/finder/tests/motion/imaging_plan_guard.rs`, new, under `cargo nextest
run` (`--test motion imaging_plan_guard::`).

**Acceptance Scenarios**:

1. **Given** the console rig with the plan started, **When** `POST /api/goto`, `POST /api/track`
   with `{"on":true}`, `POST /api/imaging/run` with `{}`, `PUT /api/session` with
   `{"target":"M1"}`, and MCP `set_target` and `set_session` with `{"target":"M1"}` are each
   sent, **Then** each answers 409 (a tool error over MCP) with the words `an imaging plan is
   running: stop it first`, and the session's target is unchanged.
2. **Given** the console rig with the plan started and the run's script holding the run in
   `paused_by_tracker` (its mount part `MountState::Paused`) with the session's Track off,
   **When** `POST /api/track` is sent with `{"on":true}`, **Then** it does not answer with the
   words `an imaging plan is running: stop it first`.
3. **Given** the console rig after `rig.sync()` with a plan of `M3` (a time share of 3,600 s; `M3`
   is under 16° at T) started, so the plan is `waiting` with no run, **When** a committed test
   asks the rig's imaging camera (`AppState::imaging`) for a lease for each of `the focus aid`,
   `the stack`, `a set of darks or flats` and `the finder alignment`, and sends `POST
   /api/imaging/frame` and `POST /api/imaging/preview` with no body, **Then** each lease is
   refused with status 409 and the words `an imaging plan is running: stop it first`, and each
   route answers 409 with the JSON `error` `an imaging plan is running: stop it first`; a lease
   for `the imaging run` is granted and dropped; with the plan of US5-S4 started instead and its
   run's script stacking (a run in progress), leases for `the focus aid` and `the stack` are each
   granted and dropped while one for `a set of darks or flats` is refused with those words; and
   once `POST /api/imaging/plan/stop` with `{"rest":false}` has ended the plan, a lease for `the
   stack` is granted.

---

### User Story 11 - The console keeps its plan, the rest choice's route and the docs (Priority: P2)

As the observer, I want the console to keep its plan in its state folder with GoTo's cable wind, to
change the rest choice from its API, and the README and docs to say what a running plan does.

**Why this priority**: without its file a console restart loses the plan (C4); the page (079)
changes the rest choice by its route. Split from US7 (decision 9).

**Independent Test**: `crates/finder/tests/motion/imaging_plan_kept.rs`, new, under `cargo nextest
run` (`--test motion imaging_plan_kept::`).

**Acceptance Scenarios**:

1. **Given** the console rig on a scratch state folder (`Rig::with_session` with
   `Session::with_state_file`) after a sync, with GoTo's wind set through `GoTo::restore_wind` to
   300° of travel for the model's own night and a plan running, **When** a second console rig is
   built on the same state folder, **Then** its GoTo's wind travel is 300° within 0.01°; and with
   the plan file's `wind.night` changed by 86,400 s before the second rig is built, it is not
   restored; and while the plan runs on the second rig, `POST /api/imaging/frame` answers 409
   with the JSON `error` `an imaging plan is running: stop it first`.
2. **Given** `crates/finder/README.md`, `docs/architecture.md` and `docs/safety-and-security.md`,
   **When** a committed test reads them, **Then** the README holds the text `After a console
   restart the plan carries on by itself` and the row `| \`PUT /api/imaging/plan/rest_at_end\` |`;
   `docs/architecture.md` holds `54 tools` and no longer
   `50 tools`; and neither docs page holds `still an open decision` or `still an open design
   decision`, while each holds `An imaging plan carries on with no page connected`; and
   `docs/safety-and-security.md` holds `A running imaging plan moves the telescope by itself`, `A
   plan set not to rest leaves the tube where it points at dawn` and still holds the six sentences
   `crates/finder/tests/console/pairing_docs.rs:120-128` pins.
3. **Given** the console rig after `rig.sync()` with the plan of US5-S2 set, **When** `PUT
   /api/imaging/plan/rest_at_end` is sent with `{"rest_at_end":false}`, **Then** it answers 200
   with a view whose `rest_at_end` is false, and `GET /api/imaging/plan` then answers the same;
   with the plan started, `{"rest_at_end":true}` answers 200 with a view whose `rest_at_end` is
   true and whose `state` is `running` or `waiting`; `{}` and `{"rest_at_end":"no"}` each answer
   400 with the JSON `error` `rest_at_end must be true or false`; and on a console rig with no
   plan set it answers 409 with `no imaging plan is set`.

### Edge Cases

- **A start in evening twilight**: the plan starts at once (F4). With the Sun up, the first run's
  start is refused by the Sun guard and the plan ends `refused`; its rest move is refused too and
  the owner is alerted to cap the tube.
- **A target that never reaches the lowest altitude tonight**: no span; it never runs, and the
  expected night marks it short.
- **A circumpolar target**: one span to the night's end; it sets "at dawn" for the rule, so it
  goes after every target that sets earlier.
- **A planet**: its spans come from its place at each time (`Target::at`), as Track follows it.
- **The same target twice**: two items, each with its own share; the rule treats them apart.
- **A run that stacked, then failed**: it saved a stack, so it is not a failure; its stacking
  time counts toward the share.
- **The 10-minute rule**: the run counts as failed once, and toward the breaker.
- **A failure while paused**: the next retry is the next 15-minute mark from the pause.
- **Dawn during the breaker's pause, a focus pause or a wait for Track**: the night ends at dawn
  as usual, with the rest.
- **A rest move that the cable wind or a guard refuses**: the rest fails; the alert says to cap
  the tube.
- **The console's Stop during the end steps**: it halts a rest under way and skips one not yet
  begun; a rest asked as Stop comes answers `the observer stopped it` with nothing moved; the plan
  ends with its reason, `rested` false and the words to cap the tube.
- **The console's Stop while a start is answering**: a start refused after it ends the plan
  `stopped`; a run that starts anyway is stopped with Track, and the plan ends `stopped`.
- **A restart after the console's Stop, before the plan had ended**: the file holds the mark, so
  the plan comes up ended and asks only the cooler off.
- **The rest at dawn with targets left**: it comes at astronomical dawn, well before sunrise, when
  the observer may be walking out to cover the tube; press Stop before touching it (FR-037).
- **A restart after dawn and before sunrise**: the plan carries on, finds the night over and makes
  the end steps before sunrise.
- **A restart after sunrise, or on a later night**: the plan comes up `ended`, reason
  `interrupted`, with an alert, and moves nothing.
- **A site south of the equator**: the rest is due south.
- **A restart while the scope link is still down**: the plan's first starts are refused and tried
  again each minute for 5 minutes; then the refusal ends the night as any refused start does.
- **A plan whose every share is spent early**: it ends `done` and rests the telescope then.
- **A plan set not to rest**: every ending but the console's Stop and the plan's own stop turns
  Track and the cooler off and moves nothing; its words say to cap the tube. The plan's own stop
  still takes its own `rest`, leaving the cooler on with `rest` false (D2).
- **The rest choice changed while the end steps run**: refused (`the imaging plan is ending or
  has ended`); the end steps keep the decision they began with, across a restart too.
- **The last target removed** (an empty list): the plan is cleared, with its file; refused while
  a plan runs.
- **A plan started again after it ended**: it starts the same list from zero.

## Requirements *(mandatory)*

### Functional Requirements

**The rule (US1)**

- **FR-001**: `rule::spans(altitude, from, to, level)` SHALL answer the spans of console time
  within `[from, to]` when the given altitude function is at or above `level`, in time order,
  each end within 1 s of the crossing, sampling at most every 60 s: a span shorter than 60 s may
  be missed, and a span of 300 s or more never is.
- **FR-002**: `rule::night(lat, lon, now)` SHALL answer the night's end, the next rising of the
  Sun through −18° at or after `now`, and sunrise, the next rising through −0.83°, from
  `ephemeris::next_times` with the Sun's daily places as `simulate::night_start` builds them. It
  SHALL refuse with `the night is over: astronomical dawn has passed` when sunrise comes before
  the end, and with `the Sun does not reach 18° below the horizon in the next 24 hours` when
  there is no end within 24 hours.
- **FR-003**: `rule::target_spans(target, site, level, from, to)` SHALL answer a target's spans
  at or above `level` from its place at each time (`Target::at`) and `sky::alt_az` at the site.
  The plan's level is its parts' lowest altitude: the minimum altitude plus GoTo's reach margin
  (D5).
- **FR-004**: An item SHALL be able to run at time t when it is not done, t lies in one of its
  spans, and the stacking it can do there is at least 300 s: the earlier of the span's set and
  the night's end, less t, less 240 s, and no more than its share left for a time share. A time
  share is done when less than 300 s is left, a sub-count share when no sub is left; an
  until-set share is never done by its share.
- **FR-005**: `rule::next` SHALL answer, of the items that can run now, a start of the one whose
  span sets first (the earlier of the set and the night's end), ties going to the typed order;
  except that an item whose last run failed SHALL be held behind every other item that can run
  now and has not started since that failure. The start SHALL carry `duration_s` = the share
  left for a time share, 43,200 for the others; `subs` = the subs left for a sub-count share;
  and the item's `keep_subs`.
- **FR-006**: When no item can run now, `rule::next` SHALL answer wait until the earliest later
  time at which some item can run (a span's rise), and end when there is none before the night's
  end.
- **FR-007**: `rule::expected(...)` SHALL run the same rule from `now` with each run starting
  240 s before its stacking and stacking until its share is spent (a sub-count share at the
  imaging camera's exposure setting), its span sets, or the night ends, and answer each run's
  item, start, stacking start, end and `until` (`share`, `set` or `dawn`), each item's expected
  stacking, and whether it is short: a time or sub-count share not done, or an until-set share
  that never runs.
- **FR-008**: `rule::disk_need` SHALL answer the sum, over the expected runs, of the stack size
  and, for items that keep their subs, the run's subs times the sub size; plus the largest run's
  subs times the sub size among items that keep none; a run's subs being its stacking seconds
  over the exposure, rounded up. `rule::sub_bytes(width, height, binning)` SHALL answer
  2 × ⌊width / binning⌋ × ⌊height / binning⌋, as `crates/finder/src/status.rs:839-850` counts a
  frame.
- **FR-009**: `plan::validate` SHALL accept `{"items":[...]}` with 0 to 20 items (none: a list
  that clears the plan, 079 D4), each an object
  with `target` (a catalog id or a planet's name, as `set_target` takes it, kept as typed),
  exactly one of `duration_s` (300 to 43,200), `until_set` (true) or `subs` (1 to 100,000), and
  optional `keep_subs` (default true), and refuse anything else with the words of US1-S19,
  checking the body's keys, then each item in order: its keys, its target, then its share. Each
  item is named as the run names its target: its Messier id, else its catalog id.
- **FR-010**: `GLOSSARY.md` SHALL define **Imaging plan** after **Imaging run**, and **Rest** after
  it, with the texts of US1-S20.

**The rest move and the cable wind (US2)**

- **FR-011**: `GoTo::rest(alt_deg, az_deg)` SHALL read GoTo's Stop count when it is called, before
  any wait, then wait up to 15 s for both axes to report still and for GoTo to be idle (no move of
  its own under way), then move the telescope to that altitude and azimuth through the planner GoTo
  uses for a fixed place (every guard of a GoTo: a mount, a site, a sync tonight, the Sun down, the
  minimum altitude at arrival and on the approach, a safe path and the cable wind), wait for no
  frame and make no correction, and answer `Ok` when both axes have stopped at the destination, or
  the refusal's or the failure's words; when a Stop has come since that read (during its wait, or
  before its move starts), it SHALL answer `Err("the observer stopped it")` with nothing moved.
  `GoTo::stop_count()` SHALL answer that count, which the console's Stop advances, and
  `GoTo::rest_since(count, alt_deg, az_deg)` SHALL rest as `rest` does from a count read earlier.
  `goto::REACH_MARGIN_DEG` SHALL be twice GoTo's approach, 1.0°: the height above the minimum
  altitude every GoTo reaches.
- **FR-012**: The rest's progress SHALL use GoTo's own words: `slewing`, then `done`, `failed` or
  `halted`, with `correction` 0 and no target id. The console's Stop SHALL halt a rest as it
  halts a GoTo.
- **FR-036**: `GoTo::wind()` SHALL answer the cable wind as a record (`travel_deg`,
  `last_az_deg`, `night`), and `GoTo::restore_wind(record)` SHALL set it only when the record's
  night is the pointing model's night (`crates/finder/src/goto.rs:800-805`).

**The plan (US3)**

- **FR-013**: The imaging plan SHALL be one per console: set with a validated list (FR-009),
  started, stopped, and read as a view, through parts it is handed (plan.md § The plan's parts),
  as the imaging run is (`crates/finder/src/imaging/run.rs:400-410`).
- **FR-014**: `Plan::set` SHALL be refused while a plan runs, with 409 and `an imaging plan is
  running: stop it first`; it SHALL replace the list and its progress otherwise, keeping
  `rest_at_end` (FR-038), and with no items it SHALL clear the plan and answer no view, so that
  the view is `null` and a start is refused as before a list is set. `Plan::start`
  SHALL be refused with 409, in this order: `no imaging plan is set` before a list is set; `an
  imaging plan is running: stop it first` while one runs; the parts' busy words while a run,
  GoTo, second sync or direct move is in progress, or while another taker holds the imaging
  camera (`the imaging camera is held by <holder>`); the night's own refusal (FR-002). A start
  from `ended`
  SHALL start the same list from zero.
- **FR-015**: A running plan SHALL ask `rule::next` whenever no run is in progress, start the
  item it names by its parts (the item's target made the session's target, then a run with the
  rule's `duration_s`, `subs` and `keep_subs`), wait as it says, and end when it says end.
- **FR-016**: When a run ends, the plan SHALL add its stacking time (`ended.at` less
  `stacking_since`) and stacked subs to its item, whoever stopped it. A run that ends `too_low`
  SHALL close the span it ran in at the ending's time. When the plan did not ask for the ending
  and there was no observer's Stop (FR-020): the endings `stopped`, `target_changed` and
  `pushed_away` SHALL end the plan with reason `observer`; any other ending SHALL count the run
  failed when it saved no stack (not `saved`, or no sub stacked) and its reason is not
  `too_low`. An item's failure mark SHALL clear when its next run does not fail.
- **FR-017**: The plan's view SHALL hold its `state` (`ready`, `waiting`, `running`, `paused`,
  `resting`, `ended`), its items (`target`, `name`, the share under the key the request used,
  `duration_s`, `until_set` or `subs`, the other two absent, `keep_subs`, `stacked_s` and
  `stacked_subs` (what its runs have stacked, FR-016), `runs` (the runs that have ended, one a
  restart interrupted included), `failures` and `done`), `current` while a run is in progress
  (`item`, `target`, `run`, the run's id, and `stacking_since`), `rest` (`alt_deg`, `az_deg`),
  `next` while it waits, `night` (`end`, `sunrise`; null, with the refusal's words in `message`,
  when the night is refused), `alerts`, a `message`, and `ended` once over (`reason`, `at`,
  `message`, `rested`). FR-041 (US8) adds the night ahead and the run in progress's stacking, and
  FR-038 (US9) `rest_at_end`.
- **FR-018**: Each alert SHALL be `{kind, at, message}`, appended, never removed; the kinds are
  `plan_ended` (US3), `focus_pause`, `waiting_for_track`, `plan_paused` (US4), `rest_failed` (US9)
  and `restarted` (US7). Sending them is 078's.
- **FR-019**: A start the parts refuse SHALL end the plan with reason `refused` and the refusal's
  words in its message. Amended 2026-12-24 (owner): only a refusal that lasts SHALL end it; a refused
  start SHALL be tried again every minute until five minutes after the first refusal, in a pause too,
  the message meanwhile saying what was refused and that it is tried again and `next` saying when; a
  run that starts, or a wait for a target to rise, SHALL end the count, and a refused start SHALL be
  no turn of its target's.
- **FR-021**: At the night's end the plan SHALL stop the run in progress (saving its stack) and end
  with reason `night_end`.
- **FR-022**: Every ending SHALL be followed by the end steps, but as FR-020 says for the console's
  Stop and FR-042 for the plan's own stop without the rest, in order: stop the run if one is in
  progress and wait until it has ended (at most 30 s), Track off, the rest move to the parts' rest
  direction (toward the visible pole at the lowest altitude) unless the plan's `rest_at_end` is
  false when the end steps begin (FR-038), and the cooler off; the cooler off SHALL be asked whether
  the rest succeeded or not. `Plan::start`'s view is `running` or `waiting`. Every ending SHALL add
  a `plan_ended` alert.

**The console's Stop, the plan's own stop and the night ahead (US8)**

- **FR-020**: `Plan::observer_stopped()` SHALL mark the console's Stop. A mark SHALL count from
  `Plan::start`'s call until the plan has ended: `Plan::start` SHALL clear an earlier one. The run
  the Stop ends, or the wait or pause it finds, SHALL end the plan with reason `stopped`: nothing
  asked of the mount, the cooler turned off (D7) once the run in progress has ended (the plan waits
  for that, 30 s at most, as the run holds the imaging camera while it saves), `rested` false, and
  the message `Stop: the imaging plan ended and moved nothing. Cap the tube before sunrise.` Once it
  is marked, nothing the plan does afterwards moves the mount, the plan checking the mark after
  every await of its loop and of the end steps: a start refused after the mark ends the plan
  `stopped` with only the cooler off asked; a start that answers `Ok` after the mark SHALL be
  followed by `stop_run` and `track_off` (stops, which move nothing), the wait for that run to end
  and the cooler off, the plan ending `stopped`; during the end steps, the reason already set stays,
  the steps not yet begun but the cooler off are skipped, a rest under way is halted by the Stop
  itself, a rest asked as the Stop comes answers `Err("the observer stopped it")` with nothing moved
  (the plan reads its parts' Stop count before it checks the mark and hands it to the rest, FR-011),
  `rested` is false, and the message ends `Cap the tube before sunrise.`
- **FR-041**: The plan's view SHALL also hold the night ahead, from `rule::expected` run from now:
  `expected` (each run `{item, start, stacking_from, end, until}`, a run in progress projected first
  to its share, its span's set or dawn; empty when the night is refused), each item's `expected_s`
  and `short` (0 and false when the night is refused), and `disk` (`need_bytes` from
  `rule::disk_need`, `free_bytes`, either null when unknown); and each item's `stacked_s` and
  `stacked_subs` SHALL count the run in progress, its stacking since `stacking_since` and its
  stacked subs at the read, in the view only (the item's own count grows when the run ends, FR-016).
- **FR-042**: The plan's own stop, `Plan::stop(rest)`, SHALL end a `waiting`, `running` or `paused`
  plan with reason `plan_stopped`: it stops the run (saving its stack) and turns Track off, and with
  `rest` true makes the rest move and turns the cooler off, with `rest` false nothing more, leaving
  the cooler as it is for imaging by hand (D2). It SHALL set the state `resting` before it answers,
  and the view it answers says so. On a plan that is not `waiting`, `running`, `paused` or
  `resting`, `Plan::stop` SHALL answer the view and ask nothing of the parts.
- **FR-043**: `Plan::waiting_for_track()` SHALL say whether the run in progress is in
  `paused_by_tracker` with Track off.

**Nobody at the telescope (US4)**

- **FR-025**: When the run in progress enters `focus_pause`, the plan SHALL add a `focus_pause`
  alert at once (`Focus needs you on <name>: going on anyway in 5 minutes.`) and answer the pause
  with go anyway 300 s after the pause began.
- **FR-026**: Each time `Plan::waiting_for_track()` becomes true, the plan
  SHALL add a `waiting_for_track` alert (`Track ended on <name>: the run waits for Track. Turn
  Track on within 10 minutes, or the plan moves on.`); when it has been so for 600 s without a
  break, the plan SHALL stop the run (saving its stack) and count it failed whatever it saved,
  toward the breaker too.
- **FR-027**: After two failed runs in a row (a `too_low` ending with no stack neither failing nor
  breaking the count; a run that saves a stack and is not stopped by FR-026 resetting it), the plan
  SHALL turn Track off, enter state `paused` and add a `plan_paused` alert (`Two runs in a row saved
  no stack: Track is off, and the plan tries again every 15 minutes for up to 90 minutes.`). Paused
  at time P, it SHALL start the run the rule picks at P + 900·k for k = 1 to 6, and turn Track off
  again after each retry that saves no stack (a mark at which nothing can run counts as such a
  retry); a run that saves a stack SHALL end the pause; when the retry started at P + 5,400 has
  ended without a stack, or P + 5,400 has passed with no retry able to start, the plan SHALL end
  with reason `failing`, its message beginning `No run saved a stack for 90 minutes: the imaging
  plan ended.`

**What the plan says, and the rest choice (US9)**

- **FR-023**: Each ending's message SHALL begin with its sentence: `night_end` `Astronomical dawn:
  the imaging plan ended.`; `done` `Every target has had its share, or none can run again tonight:
  the imaging plan ended.`; `failing` as FR-027; `refused` `The next imaging run was refused:
  <words>. The imaging plan ended.`; `observer` `The imaging run ended <reason>, which the imaging
  plan did not ask for: the imaging plan ended.`; `plan_stopped` `The imaging plan was stopped.`;
  `stopped` as FR-020; `interrupted` as FR-035. Then, after the end steps: `The telescope rests due
  <north|south> at <altitude>°, with the cooler off.`, or `The telescope rests due <north|south> at
  <altitude>°; the cooler could not be turned off: <words>.` (north for a rest azimuth of 0, south
  for 180), or `The rest move failed: <words>. Cap the tube before sunrise.` with a `rest_failed`
  alert of that sentence (and `The cooler could not be turned off: <words>.` when that failed too);
  after `Plan::stop(false)`, `Track is off; the telescope was not moved. Cap the tube before
  sunrise.`; and after end steps without the rest because `rest_at_end` is false, `The plan was set
  not to rest the telescope: Track and the cooler are off, and the telescope was not moved. Cap the
  tube before sunrise.` (with `The cooler could not be turned off: <words>.` when that failed). When
  the rest fails, the `rest_failed` alert follows the `plan_ended` alert. Amended 2026-12-24 (owner):
  with the camera away, a cooler that was on when the camera was last seen, or else when its settings
  were last kept, SHALL count as one that could not be turned off. A cooler that could not be SHALL be
  asked again every 60 s once the plan is `ended`, after a console restart too, with `cooler_due` true
  in the view's `ended`, until it is off, or until somebody has switched it, something holds the
  camera or a plan is started; once it is off a `cooler_off` alert SHALL say `The cooler is off now.`
  and the ending's message SHALL no longer say that it could not be turned off.
- **FR-024**: README SHALL end with § An imaging plan, saying what US9-S3 holds.
- **FR-038**: The plan SHALL carry `rest_at_end`, true for a new plan and kept by `Plan::set` on
  a `ready` plan; a list set on an `ended` plan SHALL start with it true again, so each night
  starts resting. `Plan::set_rest_at_end(on)` SHALL change it while the plan is `ready`,
  `waiting`, `running` or `paused` and answer the view; it SHALL be refused with 409 and `no
  imaging plan is set` when none is set, and with `the imaging plan is ending or has ended` while
  `resting` or `ended`. The end steps SHALL read it when they begin and keep that decision
  (FR-022); `Plan::stop(rest)` SHALL follow its own `rest` whatever `rest_at_end` says (D2).
  README § An imaging plan SHALL say what a plan set not to rest does.

**The console (US5)**

- **FR-028**: The console's parts SHALL set the session's target with `api::edit_session_unguarded`,
  which holds `api::edit_session`'s body and which `api::edit_session` calls (the guard is
  FR-030's), start the run with `Runner::start(request, By::Plan)` inside `api::start_motion` as the
  plan's own start, stop it with `Runner::stop`, answer a focus pause with `Runner::resume(true)`,
  turn Track off with `api::halt`, answer the Stop count with `GoTo::stop_count` and rest with
  `GoTo::rest_since` from the count the plan read, turn the cooler off with `cooler_on` false (Ok at
  once when the camera has no cooler or it is off), answer busy while a run is not ended, GoTo or a
  direct move is under way, or another taker holds the imaging camera (`Imaging::holder`, `the
  imaging camera is held by <holder>`), compute the night and spans with the rule from the session's
  site and its minimum altitude plus `goto::REACH_MARGIN_DEG`, answer the rest's azimuth as 0° at a
  site at or north of the equator and 180° south of it, and read free space on the imaging folder
  (D3). `with_imaging_plan` without an imaging runner SHALL change nothing, as
  `with_imaging_run_steps` does.
- **FR-029**: `api::stop`'s body SHALL become `api::halt`. `api::stop` SHALL call
  `Plan::observer_stopped()` and then `api::halt`; the observer's routes and tools (`POST
  /api/stop`, `POST /api/track` off, MCP `stop`, `stop_all` and `set_tracking` off) keep calling
  `api::stop`; the run's own stops (`crates/finder/src/imaging/run/console.rs:318-320`,
  `crates/finder/src/imaging/run/console.rs:326-330`) SHALL call `api::halt`.
- **FR-031**: The console SHALL serve `GET /api/imaging/plan` (the view, or `null`), `PUT
  /api/imaging/plan` (FR-009's body; the view, or `null` for an empty list; 400 with the
  validation's words; 409 while one runs), `POST /api/imaging/plan/start` (`{}`; the view at
  once) and `POST
  /api/imaging/plan/stop` (`{"rest": true|false}`, required, else 400 `rest must be true or
  false`; the plan's own stop; the view at once), as same-origin writes; the start's body is `{}`
  and any key is refused with `unknown key <key>`; a console built without a plan
  answers 409 `this console runs no imaging plan` on all four.

**The plan owns the mount and the imaging camera (US10)**

- **FR-030**: While a plan is `waiting`, `running`, `paused` or `resting`, `api::motion_refusal`
  SHALL refuse every start that is not the plan's own with 409 and `an imaging plan is running:
  stop it first`, but a Track on (the page's `track`, or MCP `set_tracking` on) while
  `Plan::waiting_for_track()` is true (Track here is refused during a run by its own check,
  `crates/finder/src/api.rs:1383-1395`); and `api::edit_session` SHALL
  refuse an edit that changes the target with the same words, for every caller but the plan's
  parts (D1).
- **FR-039**: While a plan is `waiting`, `running`, `paused` or `resting`, `Imaging::lease` SHALL
  refuse every holder but the imaging run's (`crates/finder/src/imaging/run/console.rs:39`), and,
  while the plan's own run is in progress, the two holders that run hands the camera to, `the
  focus aid` and `the stack` (`crates/finder/src/imaging/run.rs:1239-1243`,
  `crates/finder/src/imaging/run.rs:1344-1346`); and a frame or preview taken under no lease
  SHALL be refused; each with 409 and `an imaging plan is running: stop it first`, before any
  other check. Frames under a lease and the camera's settings stay open (079 D7). With no plan
  built, both answer as today.

**MCP and the README's routes (US6)**

- **FR-032**: README § API SHALL hold the four routes, the guard's words and free space, and its
  run record's `by` SHALL name `plan` (US6 writes it, after US5's routes).
- **FR-033**: The console SHALL offer `set_imaging_plan`, `get_imaging_plan`, `start_imaging_plan`
  (optional boolean `anyway`) and `stop_imaging_plan` (required boolean `rest`, its description
  telling the client to ask the observer whether to rest the telescope), each answering `{"plan": <its route's
  view, or null>}`, with errors as tool errors with the route's words. `start_imaging_plan` SHALL,
  after the plan's own refusals and when a session kind is set, answer `{"started":false,
  "warnings":[...]}` for the setup steps `imaging_focus`, `line_up` and `darks_flats` not done,
  unless `anyway` is true. `set_imaging_plan` and `start_imaging_plan` are rate-limited and logged
  as `start_imaging_run` is; `stop_imaging_plan` is logged but never rate-limited, as Stop is
  not; `get_imaging_plan` is neither. The descriptions of `get_imaging_plan` and
  `start_imaging_plan` SHALL say that while a plan runs, `stop_imaging_run` ends it and rests the
  telescope if the plan is set to rest at its end (`rest_at_end`), as does `set_stacking` off,
  and `stop` ends it with nothing moved; `stop_imaging_plan`'s SHALL add that when the plan's
  `rest_at_end` is false the observer chose no rest, so the client sends `rest` false unless the
  observer asks for the rest. README SHALL
  list them under `The imaging plan has tools of its own:`.

**The restart (US7)**

- **FR-034**: A plan given a file SHALL write it (`format` `imaging-plan/1`) at every change of its
  state, items, alerts, rest choice or ending, and at once when the console's Stop is marked
  (FR-020, the file's `stop_marked`), the ending holding the rest decided as the end steps began; at
  least once a minute while a run is in progress, with that run's `stacking_since`, stacking so far
  and stacked subs as `current`; and whenever its parts' wind has moved 45° or more since the last
  write (read every poll), keeping the wind as its parts give it. The file SHALL hold `rest_at_end`,
  and a plan cleared by an empty list SHALL remove its file. Amended 2026-12-24 (owner): the file
  SHALL also hold the imaging camera's settings as its parts gave them while no run was current.
- **FR-035**: A plan started with a file whose plan was `waiting`, `running`, `paused` or `resting`,
  while the console's time is before the file's saved sunrise, SHALL keep the file's night (never
  asking `rule::night` again) and add the interrupted run's stacking so far and stacked subs to its
  item (one run, not failed). When the file holds the console's Stop mark, the plan SHALL then come
  up `ended` with reason `stopped` (or, while `resting`, its saved reason), asking only the cooler
  off, with `rested` false. Otherwise it SHALL hand the saved wind, when the file has one, to its
  parts and add a `restarted` alert (`The console restarted while the imaging plan ran; it carries
  on.`); a `resting` plan SHALL then make only the end steps not yet done, with its saved reason and
  the rest decided when they began (for every reason, not only the plan's own stop). Any other SHALL
  wait 60 s and carry on with the rule (F1, F2), a `paused` plan keeping its pause time and its
  failures in a row, so that its next retry falls on the next P + 900·k; a start refused less than
  300 s after that wait SHALL be tried again 60 s later instead of ending the plan, and a refusal
  after that ends it as FR-019 says. At or after the saved sunrise, the plan SHALL come up `ended`
  with reason `interrupted`, ask nothing of its parts, and add a `restarted` alert (`The console
  restarted after the imaging plan's night; the plan was not resumed and nothing moved. Cap the
  tube.`). A file whose plan was `ready` or `ended` SHALL come up as it was. Amended 2026-12-24
  (owner): a plan that carries on with a run to come SHALL put the saved camera settings back as
  soon as the camera takes them, the 60 s included, and only once, but for each setting that was
  changed through the console since the restart; a run due before that SHALL count as a refused
  start, and an ending SHALL put nothing back. Amended 2026-12-24 (owner): FR-019's five minutes from
  the first refusal SHALL hold after a restart as at any other time, and the saved camera settings
  SHALL be put back in the same way after each of the plan's runs, and once the camera was away with no
  run current, but for what was changed through the console since they were kept.

**The console keeps its plan, the rest choice's route and the docs (US11)**

- **FR-044**: The console SHALL keep its imaging plan in `imaging-plan.json` in its state folder
  (`AppState::with_imaging_plan_file`, the imaging camera's hold included, FR-039), its parts
  answering the wind with `GoTo::wind` and restoring it with `GoTo::restore_wind`, so that a console
  started again on the same state folder carries the plan on with GoTo's cable wind (FR-035,
  FR-036).
- **FR-037**: README § An imaging plan SHALL say that after a console restart the plan carries on
  by itself. `docs/architecture.md` SHALL say 54 tools, and it and `docs/safety-and-security.md`
  SHALL settle the open decision with `An imaging plan carries on with no page connected`, and the
  safety page SHALL say `A running imaging plan moves the telescope by itself`: a GoTo for each
  run, the rest at dawn or after any ending but Stop (a push by hand included) unless the plan is
  set not to rest, and the carry-on after a console restart, and that Stop ends the plan with
  nothing moved; and `A plan set not to rest leaves the tube where it points at dawn`, with the
  words to cap it; keeping every sentence `crates/finder/tests/console/pairing_docs.rs:120-128`
  pins.
- **FR-040**: The console SHALL serve `PUT /api/imaging/plan/rest_at_end` (`{"rest_at_end":
  true|false}`, required, else 400 `rest_at_end must be true or false`; `Plan::set_rest_at_end`;
  the view; 409 with its refusal's words, `no imaging plan is set` or `the imaging plan is ending
  or has ended`, and `this console runs no imaging plan` on a console built without one), a
  same-origin write the guard leaves open, as it moves nothing;
  and README § API SHALL hold its row after the plan's other four.

### Key Entities

- **Imaging plan**: a list of imaging targets for one night, each with a share, run one imaging
  run at a time by one rule (FR-005), ending at dawn with the telescope rested unless it is set
  not to rest.
- **Item**: one target in the plan with its share and `keep_subs`.
- **Share**: what an item asks of the night: stacking time (300 to 43,200 s), until it sets, or a
  sub count.
- **Span**: a stretch of the night when an item's target is at or above the lowest altitude.
- **Lowest altitude**: the minimum altitude plus GoTo's reach margin of 1°.
- **Failed run**: a run that saved no stack and did not end `too_low`, or one the plan stopped
  after 10 minutes waiting for Track.
- **End steps**: stop the run, Track off, the rest move (unless the plan is set not to rest), the
  cooler off (FR-022).
- **Rest choice**: the plan's `rest_at_end`, the observer's choice to rest the telescope at the
  plan's end (FR-038).
- **Rest**: toward the visible pole (due north at or north of the equator) at the lowest
  altitude.
- **Alert**: a record of something the owner must hear, for 078 to send.
- **Restart**: the console program stopping and starting again while a plan runs (a crash, the
  service restarted, a reboot); the plan carries on by itself (FR-035).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The rule picks sets first with ties to typed order, holds a failed target behind
  the others, and refuses a start that cannot stack 5 minutes after the 4-minute allowance
  (US1-S8 to US1-S15).
- **SC-002**: Every plan that ends for any reason but the console's Stop and the plan's own stop
  without the rest asks for Track off, the rest move and the cooler off, in that order (US3-S1,
  S2, S6, S7, US8-S2, US4-S5), and without the rest move when it is set not to rest (US9-S4);
  after the console's Stop it asks for the cooler off alone, once the run has ended, or for the
  stops of a run that started as Stop came and then the cooler off, even while the end steps are
  under way (US8-S1, S5, S8, US5-S5); and a Stop during the rest's wait moves nothing (US2-S10).
- **SC-008**: While a plan runs, nothing but its runs takes the imaging camera (US10-S3).
- **SC-003**: With the base tilt fitted, the rest move brings the simulated telescope within 0.5°
  of its altitude and 1° of due north, also straight after a stopped GoTo (US2-S1, US2-S7,
  US5-S6).
- **SC-004**: A focus pause is answered after 5 minutes and a run left waiting for Track is
  stopped after 10, each with an alert (US4-S1 to S3).
- **SC-005**: Two failed runs in a row pause the plan with Track off, retries come every
  15 minutes, and the night ends after 90 minutes without a stack (US4-S4, S5).
- **SC-006**: While a plan runs, nothing but the plan moves the telescope from the page or MCP,
  but Track for a run that waits for it (US10-S1, S2).
- **SC-007**: After a console restart the plan carries on by itself within about a minute, with an
  alert, counting the time the interrupted run had stacked (US7-S4, S5); a plan the console's
  Stop had marked moves nothing after it (US7-S10).

## Assumptions

- Of the research note § 9 decision 1's three checks, the unattended run of 2 h or more is met
  (2026-12-15); the bench `kill -9` runs at the next field session, before any plan runs while
  nobody is at the scope, and no longer gates the flip; the ntfy trial gates 078 only (the owner,
  2026-12-17). The fix specs for the 2026-12-15 field night's N10 and N14 land after this spec
  and before any plan runs while nobody is at the scope (decision 11, revised).
- The console's clock is right after a reboot: the field kit keeps its clock through a power cut
  (plan.md § Outside the factory). Every guard, GoTo's Sun guard among them, shares that clock.
- The imaging run, Track, GoTo and the setup checklist behave as their specs landed them; the
  plan adds to the run only `By::Plan` and the run's own stops calling `api::halt`.
- One console runs one plan. A second console on the same scope node is out of scope, as it is
  for runs.
- The disk need is an estimate at the exposure setting (Clarifications); it does not reserve
  room. A full disk still ends runs `save_failed`, which counts as failed.
- Trees, a horizon by direction, the Moon, weather and a motor focuser are out of scope (B6;
  research note § 8).
- The page's types know `by` only as `page` or `mcp` (`crates/finder/web/src/api.ts:579`); a
  plan's runs say `plan`, which 079 adds.
- Alerts reach no one until 078 lands; until then the plan's view and its `alerts` are read on
  the page or over MCP.

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010]
US2:
  depends_on: []
  consumes: {}
  implements: [FR-011, FR-012, FR-036]
  persona: deepseek-implementer
US3:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/src/imaging/plan/rule.rs::next, crates/finder/src/imaging/plan.rs::PlanItem]}
  implements: [FR-013, FR-014, FR-015, FR-016, FR-017, FR-018, FR-019, FR-021, FR-022]
US4:
  depends_on: []
  depends_on_merged: [US8]
  consumes: {US8: [crates/finder/src/imaging/plan.rs::waiting_for_track]}
  implements: [FR-025, FR-026, FR-027]
  persona: deepseek-implementer
US5:
  depends_on: []
  depends_on_merged: [US2, US8]
  consumes: {US2: [crates/finder/src/goto.rs::GoTo], US8: [crates/finder/src/imaging/plan.rs::Plan]}
  implements: [FR-028, FR-029, FR-031]
US6:
  depends_on: []
  depends_on_merged: [US5]
  consumes: {US5: [crates/finder/src/api.rs::AppState, crates/finder/src/imaging/routes.rs]}
  implements: [FR-032, FR-033]
  concurrent_with: [US9]
  persona: deepseek-implementer
US7:
  depends_on: []
  depends_on_merged: [US9]
  consumes: {US9: [crates/finder/src/imaging/plan.rs::Plan]}
  implements: [FR-034, FR-035]
US8:
  depends_on: []
  depends_on_merged: [US3]
  consumes: {US3: [crates/finder/src/imaging/plan.rs::Plan, crates/finder/src/imaging/plan/script.rs::Script]}
  implements: [FR-020, FR-041, FR-042, FR-043]
US9:
  depends_on: []
  depends_on_merged: [US4]
  consumes: {US4: [crates/finder/src/imaging/plan.rs, crates/finder/src/imaging/plan/script.rs::Scripted]}
  implements: [FR-023, FR-024, FR-038]
  concurrent_with: [US6]
  persona: deepseek-implementer
US10:
  depends_on: []
  depends_on_merged: [US5]
  consumes: {US5: [crates/finder/src/api.rs::AppState, crates/finder/src/imaging/plan/console.rs]}
  implements: [FR-030, FR-039]
US11:
  depends_on: []
  depends_on_merged: [US6, US7, US10]
  consumes: {US6: [crates/finder/src/mcp/tools.rs], US7: [crates/finder/src/imaging/plan.rs::Plan], US10: [crates/finder/src/api.rs::AppState]}
  implements: [FR-037, FR-040, FR-044]
  persona: deepseek-implementer
```

Eleven stories, width 3, longest chain 7 (US1 → US3 → US8 → US4 → US9 → US7 → US11). US2 builds
beside US1, US3 and US8; US5 beside US4; US9, US10 and US6 can build at once, and US7 beside US10
and US6. The graph opts in to Ergane 272 (D-086): every edge carries the code it names in
`consumes`.

The four stories over the size line split at the review's seams (decision 9), each first half
keeping its number: US3 then US8, US4 then US9, US5 then US10, US7 then US11. The halves of a pair
build one after the other (`depends_on_merged`), so a file both write is written in turn, and no
half holds a stand-in its other half replaces (plan.md § Plan traps 22).

Pairs that build side by side and write one file declare `concurrent_with` both ways; plan.md §
Refinement Record gives the later story's write `disposition: concurrent`:

- **US9 and US6**, `crates/finder/README.md`: US9 writes § An imaging plan at the end of the
  file; US6 adds its tool list in § MCP clients before `### MCP under WSL2`
  (`crates/finder/README.md:272`), four rows to § API after `crates/finder/README.md:492` and the
  word `plan` at `crates/finder/README.md:2412`, at least 70 lines from US9's place (plan.md §
  Plan traps 7).

No other pair shares a file: US2 writes only `crates/finder/src/goto.rs` and its own test
(`motion/goto/mod.rs`); US4, US9 and US7 write no file US5 or US10 writes; US6 writes none US10
writes, and none US9 writes but the README. US3 creates `crates/finder/src/imaging/plan/console.rs`
holding only its module comment, so that US5, US10 and US11 fill it without writing `plan.rs`,
which US4, US9 and US7 write beside them (plan.md § Plan traps 8). US7's test sits under
`tests/console/`, so it shares `tests/motion/main.rs` with no story beside it. No story writes
`crates/finder/web` or its `dist` (#525): nothing draws on the page.

Builders: US2, US4, US6, US9 and US11 carry `persona: deepseek-implementer` (DeepSeek V4.1 Flash
1214, decision 10); US1, US3, US8, US5, US10 and US7 build on Sol (the Sol-only list, the owner's
D4, G1 and decision 9; plan.md § Builders). No wave readies more than two DeepSeek stories: US2
starts beside US1 (Sol); US4 beside US5 (Sol); US9 and US6 can build at once (two, the cap) on the
README places trap 7 keeps apart, beside US10 (Sol); US11 builds last.
