---
state: ready
depends_on_landed: ["013-live-finder", "014-goto", "015-tracking", "016-mcp", "028-finder-tests-do-less", "038-track-follows-a-push", "053-second-sync-fits-base-tilt", "057-imaging-solve-centres-the-target", "060-goto-and-track-follow-a-planet", "068-stack-keeps-solved-subs-and-cores"]
# Drafted 2026-11-30 against `main` at 21d5354a, at the owner's ask of that day ("triage
# all", to the operator seat's triage of a field night's findings N9, N10, N7 and N5),
# from a probe of that day on the branch `probe/067` cut from 21d5354a (plan.md § What
# was run and what was read). Folded the same day through a cynical review (round 1:
# one blocker, four majors, twelve minors), each change built and run on the probe.
# Probe-built from this text the same day (round 1, on `probe/067-r1` cut from 95ba491c,
# tip d7cd9386: no blocking defect, eight clarity defects) and those folded here, the
# fold's code on that branch (plan.md § What was run). Every `path:line` here was read at
# 21d5354a and again at cff604b0, where 065 and 068 had landed and none moved (the
# re-anchor of 2026-12-01). The owner answered decision 4 on 2026-11-30 ((b)) and the
# others, with every owner approval, on 2026-12-01, each with its recommendation; the
# scenarios are written to the answers. The GoTo's judging lives here; the held 061
# drops its GoTo half before it is ever unheld, and this spec does not wait on it (plan.md
# § Interplay). The page's GoTo boards go to 069, which reads what US3 and US4 serve. 014 is
# named because this spec changes its GoTo (its FR-016 and FR-019); 016 because the
# page's GoTo with Track on changes (its Q10); 053 because its second sync gains a
# check (its FR-009 and FR-010); 060 because a planet's place is read at the new time
# (its FR-008); 015 and 038 for Track and the push by hand, which stay as they are; 013
# for the live loop and the simulator; 028, 053, 057, 060 and 068 because each last
# changed a file this spec writes (plan.md § Refinement Record).
---

# Feature Specification: A GoTo Lands Where It Measures, and Says When the Telescope Did Not Follow

**Feature Branch**: `067-goto-lands-where-it-measures`

**Created**: 2026-11-30

**Status**: Draft

**Input**: On a field night, GoTo's corrections stalled just over the 1′ done line near
the celestial equator: Saturn's ended 78″, 73″ and 81″, then `done` at 51″ on one short
cycle; M77's 69″, 72″, 69″, 63″ and `failed` at 63.7″; M42's 76″, 81″, 83″, then `done`
at 53.5″ (N9). Each correction aims at the target's place when the planner expects the
move to end, but the axes then stand still while the sky moves 15″ a second times cos δ,
and the error is measured on a frame whose mid-exposure falls 4 to 5 s later. After the
telescope was moved to a second spot with a snagged azimuth wheel, two GoTos corrected
five times while the tube did not move, and the second sync then read `taken as a slip:
no base tilt fitted` (N10). With Track on, the page's GoTo answered `the mount is already
moving` (N7). While the mount slewed, nothing in the session said where it was (N5).
Make each GoTo aim at the frame that measures it and judge each move by where it left
the telescope against where it aimed it; make a move the telescope did not follow end
the GoTo, naming the axis; let the page's GoTo with Track on hand Track the target; and
serve where the counts put the mount, where the move is going and how far it has to go.
The page that shows them is 069's (the goto-* boards); this spec changes no page file.

## Clarifications

### Session 2026-11-30 (the probe on `main` at 21d5354a)

- Q: What does this trio read besides itself? → A: Nothing about the feature. `spec.md`
  holds every requirement and scenario, `plan.md` every design decision, the interfaces,
  the shapes existing tests pin and the alternatives rejected. The probe's branch and
  logs are not in the repository; what they showed is written here.
- Q: Where does a GoTo aim, and when is it measured? → A: `Planner::plan_place` evaluates
  the target's place at `self.start + estimate` (`crates/finder/src/goto.rs:431`), the
  estimate being the plan's own trapezoid at 3°/s² and 3.4°/s
  (`crates/finder/src/goto.rs:511`, `crates/finder/src/goto.rs:122`), and a correction's
  path goes 0.5° under the destination first (`crates/finder/src/goto.rs:459`), about
  1.6 s in all. Then the axes stop: 014 says "after a GoTo the axes stop"
  (`specs/014-goto/spec.md:1025`). The loop waits 0.5 s (`crates/finder/src/goto.rs:1055`),
  takes the first frame that starts after that wait (`crates/finder/src/goto.rs:1068`)
  whose solve the model took as a sync (`crates/finder/src/goto.rs:1094`), and measures
  the error against the target's place at that frame's time
  (`crates/finder/src/goto.rs:1101`). With 1 s finder camera exposures every 1.85 s, a
  solve 1 s after the exposure ends and real moves longer than their trapezoid, that
  frame's mid-exposure falls 4 to 5 s after the aim: 60″ to 75″ of sky near the equator,
  just over the 1′ done line (`crates/finder/src/goto.rs:1121`).
- Q: Why did the gates never see it? → A: The GoTo rig exposes 200 ms every 500 ms
  (`crates/finder/tests/support/goto.rs:145`, `crates/finder/tests/support/goto.rs:158`),
  its solver answers at once, and the simulated mount runs the planner's own trapezoid
  (`crates/simulator/src/mount.rs:13`, `crates/simulator/src/mount.rs:14`), so the aim
  lags the measuring frame by about a second.
- Q: Does the probe reproduce N9? → A: Yes (run). **The field-timing rig** (§ User
  Scenarios) adds the three things the field had: 1 s exposures every 1.85 s, a solve
  that answers 1 s after the exposure ends, and a mount that starts each waypoint 0.8 s
  after it is sent. On `main`, a GoTo to M77 (Dec 0°) or M42 (Dec −5.4°) ends `failed
  after 5 corrections` at 62″ to 63″, every correction measured 4.15 s after its aim and
  62″ to 63″ east of the target with under 1″ north, as the field's were. With a
  correction forced at 0.5, 1 and 2 s exposures and six declinations, 6 of 18 failed (2 at
  1 s, 4 at 2 s, up to Dec +24°) and every correction landed 20″ to 75″ off. Without the
  slow mount no case stalled at 1 s, which is why the rig needs all three.
- Q: Which fix? → A: Owner decision 1, whose rule is **a move is judged by where it left
  the telescope against where it aimed it**: a telescope at rest keeps its place on the
  ground, so any later frame says where the move left it at the moment it aimed for, with
  no time in the comparison but the Earth's turn. Judging so ended the stall alone (the
  review's run, decision 1 (e)); aiming at the moment its frame is expected keeps the
  target near the aim point when the GoTo ends. Both together, with no pass-over of an
  early frame (run): 54 of 54 GoTos `done` after one forced correction over three
  exposures, three mount delays and six declinations, and with every third frame not
  solving 18 of 18 at 0.5 to 2 s and 6 of 6 at slow frames (1.5 s every 6 s), every
  error after the correction 0.1″ to 3.2″.
- Q: Does the held 061 change the same code? → A: Yes. 061
  (`specs/061-track-and-goto-hold-at-slow-frames/`, held on `specs/061-draft`) found the
  same stall at slow frames; its FR-004 judges each solve at the moment both axes came to
  rest, by altitude and azimuth, and its FR-005 keeps the plan to the arrival. On the
  field-timing rig its rule ended every GoTo `done` in one correction, but its error
  carries the move's overrun (23″ to 26″ near the equator at 0.8 s a waypoint, 49″ to 50″
  at 1.6 s) and the target lay 27″ to 113″ off when a GoTo ended at 0.5 to 2 s frames, 88″
  to 245″ at slow frames (run). The GoTo's judging lives here; 061 stays held and drops
  its GoTo half before it is ever unheld, and this spec does not wait on it (the owner's
  answer of 2026-12-01; plan.md § Interplay).
- Q: Does the second sync or Track's keyhole change? → A: No. The second sync aims at a
  fixed spot of the mount's sky, which does not move, and judges no error.
  `Planner::plan` keeps its meaning, the place at the start plus the estimate, which
  Track's keyhole relies on (`crates/finder/src/tracking.rs:1086`); the GoTo plans
  through a new `Planner::plan_at`.
- Q: What did N10 look like in the console? → A: Every correction's solve went into the
  model; one more than 2.5° from the prediction with no base tilt fitted
  (`crates/finder/src/model.rs:517`) opened an epoch, and GoTo, which only checks that its
  frame became a sync (`crates/finder/src/goto.rs:1094`), re-zeroed on it and commanded
  again: 7 syncs in 6 epochs. A second GoTo there corrected five times by 6′ to 9′ with no
  epoch opened, its error growing each round. The second sync's counts then turned about
  90° while the sky turned 14°; the tilt that fits was over 6°, so 053's rule took it as
  a slip and the words blamed the base (`crates/finder/src/goto.rs:1119`).
- Q: What may the counts turn without the telescope following? → A: As much as the model
  cannot know of the move. A model with a base tilt maps any move to within its fit, so
  the check reads an axis from twice the done line's 1′. A model with no base tilt yet,
  as on a one-sync night, can be off by the tilt it lacks over the move: the review found
  the draft's check failing a sound mount on a first slew of 70° in azimuth whose
  altitude turned 1.5° to 2° (14 of 32 at a 2° tilt, 6 of 32 at 1°; run), and the field
  night's fitted tilts were 1.95° to 2.67°. The model fits a tilt only up to 6° and reads
  more as a slip (`crates/finder/src/model.rs:19`), so a missing tilt moves a move's turn
  by at most 6° times its chord. With that one rule both sweeps ended 32 of 32 `done`,
  and the field night's snagged GoTos and second sync still end at their first
  unfollowed move (run). The gears' play needs no term: a move from a sync starts and
  ends on the approach's side (014's last approach from below), and after a move down
  the model refuses a sync or stores it shifted by the measured play
  (`crates/finder/src/model.rs:184`), so no unshifted sync starts a move there (run: no
  scenario or existing test needs a play term).
- Q: Why not fail a GoTo whenever an epoch opens during it? → A: A first arrival on a
  one-sync night far from that sync can rightly be a slip, which today's re-zeroing
  heals; and the field's second GoTo opened no epoch, so only the comparison of turns
  ends it (owner decision 3).
- Q: Why does the page's GoTo say "the mount is already moving" with Track on? → A: By
  016's Q10 only MCP's tools refuse with `Track is on`
  (`crates/finder/src/api.rs:840`); "The page's routes keep the answers 015 gives them"
  (`specs/016-mcp/spec.md:156`). The page's GoTo reaches 014's check, and Track's rates
  read as moving (`crates/finder/src/goto.rs:838`); the page shows the same words under
  its disabled GoTo button (`crates/finder/src/api.rs:917`). Track on for a new target
  already stops the tracker, runs a GoTo and arms (`crates/finder/src/session.rs:1011`),
  and was the field night's way round it.
- Q: Where would the mount's place during a slew come from? → A: The console reads both
  axes every 250 ms (`crates/finder/src/live.rs:384`) but keeps only `moving`
  (`crates/finder/src/live.rs:373`); `MountView` holds no position
  (`crates/finder/src/session.rs:627`), and the latest pointing comes only from solves,
  which stop while slewing. The pointing model maps axis positions to the sky
  (`Model::predict`), so the same reading gives a place with no solve, and the plan's
  destination counts give where the move is going.
- Q: What do the page's GoTo boards read? → A: The goto-moving board shows the mount's
  place from its counts (altitude and azimuth, and a chart mark), where the GoTo is going
  and the degrees to go; goto-done the error at arrival and after each correction;
  goto-not-moving the follow check's axis and angles; goto-with-track the GoTo handing
  Track the target. US3 and US4 serve each (plan.md § Interplay, "For 069"); 069 draws them.
- Q: Which requirements of earlier specs change? → A: 014's FR-016, "The console SHALL
  plan each slew to the target's apparent place (refraction added) at the expected
  arrival time, through the pointing model" (`specs/014-goto/spec.md:887`): the time is
  the measuring frame's (FR-001). 060's FR-008, "A GoTo SHALL plan to the target's
  `place` at each estimate of the arrival time, and its correction SHALL measure a solved
  frame's error from the target's `place` at that frame's time"
  (`specs/060-goto-and-track-follow-a-planet/spec.md:930`): the plan's time is the
  measuring frame's, and the error is measured from the place at the moment aimed for
  (FR-001, FR-003). 014's FR-019, "It SHALL then solve at the aim point and correct, at
  most 5 times, until the target is within 1′ of the aim point. Otherwise it SHALL end
  and report that it failed, with the last error" (`specs/014-goto/spec.md:903`): the
  target is judged at the moment aimed for (FR-003), and a move the telescope did not
  follow ends the GoTo at once (FR-005). 053's FR-009, "A second sync whose taken sync
  leaves the model with no base tilt SHALL end `failed` with `taken as a slip: no base
  tilt fitted`" (`specs/053-second-sync-fits-base-tilt/spec.md:622`): FR-005's check
  comes first. 053's FR-010, "Nothing else in GoTo or the second sync SHALL change: the
  settle of 0.5 s, the 30 s wait, five corrections to 1′, the states and the refusals"
  (`specs/053-second-sync-fits-base-tilt/spec.md:625`): those stay, and the follow check
  and the answers with Track on are new. 016's Q10, quoted above: the page's GoTo with
  Track on hands Track the target, and its second sync answers with Track's words
  (FR-009). 053's FR-004, the measuring frame, stays as it is (FR-002). 014's deferral,
  "after a GoTo the axes stop", stays.
- Q: Do the two medium-low leads of the field review belong here? → A: No (plan.md § What
  was run). (a) A slew that starts while the scope node downloads a frame moves the
  frame's end reading of the axes (`crates/scope-node/src/capture.rs:82`), and under
  0.2°/s (`crates/finder/src/model.rs:262`) the frame is still a sync, its mid counts up
  to 342″ off (run, on `mid_exposure`; not on the rig, whose camera has no download
  time). Its fix reads the axes when the exposure ends, in the scope node, which is out
  of scope. (b) Thinning drops every same-epoch sync within 2° and 120 s of a new one
  (`crates/finder/src/model.rs:555`), so a chain of syncs along Track's path keeps only
  its newest: 53 minutes of syncs every 2 s over 13° ended with 1 (run). Keeping that
  trail changes Track's model and its fixed-term fit, the tracking brief queue's ground.

### Session 2026-11-30 (the owner's answer, and the probe from this text)

- Q: How does the page's GoTo answer while Track is on (decision 4)? → A: (b), the
  page's GoTo hands Track the target; answered by the owner on 2026-11-30. Decisions 1
  to 3 and 5 to 7 were then open (answered on 2026-12-01, below).
- Q: Can the four stories be built from this text alone? → A: Yes (run, round 1 on
  `probe/067-r1`): no blocking defect. Its eight clarity defects are folded here:
  US2-S8's result on US1's code and US2-S2's counts (tasks.md T005), FR-006's angles by
  size, the follow check's place and `<n>` and `measuring`'s unsaid choices (plan.md
  § Interfaces) and the field-timing rig's (§ User Scenarios), decision 4's pins,
  US4-S2's read, and US4-S1's altitude within 20″ of the truth, which bites a counted
  altitude with refraction kept (run).

### Session 2026-12-01 (the owner's answers)

- Q: N9's fix (decision 1)? → A: (a), aim at the moment its frame is expected and judge
  at the moment aimed for; answered by the owner on 2026-12-01.
- Q: The done line (decision 2)? → A: (a), keep 1′; answered by the owner on 2026-12-01.
- Q: When the telescope does not follow (decision 3)? → A: (a), every move checked from
  twice what the counts may turn without the telescope; answered by the owner on
  2026-12-01.
- Q: Where the mount is during a slew (decision 5)? → A: (d), the counted pointing, the
  GoTo's destination and the distance to go; answered by the owner on 2026-12-01.
- Q: The page (decision 6)? → A: 069 draws the goto-* boards, and this spec changes no
  page file; answered by the owner on 2026-12-01.
- Q: The error's parts (decision 7)? → A: (a), east and north; answered by the owner on
  2026-12-01.
- Q: The owner approvals? → A: All five granted by the owner on 2026-12-01, approval 3
  as written: 014's
  `repeated_half_degree_slips_fail_after_five_corrections_with_error` changes its
  assertions and name as FR-007 says.
- Q: Does this spec wait on the held 061 dropping its GoTo part? → A: No. The owner's
  answer of 2026-12-01: 061 drops its GoTo half (the part this spec replaces, plan.md
  § Interplay) before 061 is ever unheld; 061 stays held and does not block this spec.
- Q: Is the spec flipped? → A: Yes. The owner flipped it to `ready` on 2026-12-01 ("Yes to 66 and
  67") and had it started beside 071, which was then building; re-read at `main` 0c55f312
  (071's US1 to US3 merged) at the flip, its citations moved by line only.

## Owner decisions

The owner answered decision 4 on 2026-11-30 and the others on 2026-12-01, each with its
recommendation. Each keeps its options and its evidence; the scenarios and the record
are written to the answers. One general rule is
behind decisions 1 and 3: **a GoTo judges each move by where it left the telescope
against where it aimed it, and by how far the counts turned against how far the
telescope went**. A telescope at
rest keeps its place on the ground, so any later frame says where a move left it, and a
move's counts say where it should have gone, to within what the model cannot know. The
rule adds no motion, so Track, the push by hand (038), the second sync's spot (053), a
planet's place (060) and an equatorial mount's future GoTo need nothing of their own; a
mount that tracks after its slew would aim at its arrival and judge at its frame, the
same rule.

1. **N9's fix, with the held 061's** (FR-001 to FR-003). Recommended (a): **aim at the
   moment its frame is expected, and judge at the moment aimed for**: plan each slew to
   the target's place at the expected mid-exposure of the first frame of the finder
   camera's cadence to start after the move, its overrun and the settle, with a
   quarter-second margin; measure on 053's frame, as today; and judge each solve against
   the target's place at the moment aimed for, the solve's right ascension moved by the
   Earth's turn between the two. Evidence (run, field-timing rig, a forced correction):
   54 of 54 `done` after one correction at 0.5, 1 and 2 s exposures, 0, 0.8 and 1.6 s a
   waypoint and Dec −5° to +69°, errors after it 0.2″ to 2.7″; with every third frame not
   solving 18 of 18 at 0.5 to 2 s and 6 of 6 at 1.5 s every 6 s; the target 8″ to 32″
   from the aim point when the GoTo ends at 0.8 s a waypoint (10″ to 52″ with every third
   frame unsolved, 27″ to 119″ at slow frames, a frame's drift when the frame aimed for
   does not solve). With no pass-over, a move that ran short lets the frame before the
   one aimed for measure (the truth there up to 43″ at 0 and 1.6 s a waypoint, judged at
   the aim all the same); the pass-over the draft had changed no state or count (review
   run) and is dropped. Instead: (e) **judge at the aim, with today's aim**: the same rule
   for the judging alone, 18 of 18 `done` after one correction (errors 0.3″ to 5.7″) and
   6 of 6 at slow frames, but the target 28″ to 104″ off as the GoTo ends (88″ to 245″ at
   slow frames), outside the done line; (b) **aim alone**, the error at the frame's own
   time: 54 of 54, but at slow frames with every third not solving 4 of 6 `failed after 5
   corrections` at 66″ to 91″, the stall again; (c) **061's judging at the rest**, aiming
   at the arrival as today: every GoTo `done` in one correction, but its error carries
   the move's overrun (up to 50″ at 1.6 s a waypoint) and the target lies 27″ to 245″ off
   when the GoTo ends; (d) **hold the sky with Track's rates** from arrival through the
   solve, as N.I.N.A., Ekos and SharpCap centre a tracking mount: 18 of 18 `done`, 9.8″
   to 31.3″, which needs Track's machinery after every arrival. (e) costs the observer
   more: its `done` leaves the target up to 1.7 times the done line off when the GoTo
   ends, so Track or a second GoTo must centre what it called done, where (a) costs only
   the console's reading of its cadence. **Answered by the owner on 2026-12-01:
   (a).**
2. **The done line** (FR-004). Recommended (a): **keep 1′** (014's FR-019), saying what
   `done` then means: the target was within 1′ of the aim point at the moment the last
   move aimed for, and the resting telescope drifts from it with the sky until Track or
   the next GoTo holds it (FR-008). With decision 1 (a) the corrections land within 3″ on
   the rig; the field's remainder of about ±15″ fits under the line. Instead: (b) **30″**:
   more corrections on a night of soft stars; (c) **a line that grows with the cadence**:
   a rule for a problem (a) removes. **Answered by the owner on 2026-12-01: (a).**
3. **N10: when the telescope does not follow** (FR-005 to FR-007). Recommended (a):
   **every move is checked, from twice what the counts may turn without the
   telescope**: from the sync where a move started to its measuring sync, an axis whose
   turn on the sky, as the model maps the counts, is more than twice the larger of 1′
   and, while the model holds no base tilt, 6° times the move's chord, while the solved
   telescope moved less than half as far its way, ends the GoTo or second sync `failed`
   at once, with `the azimuth axis turned 3.4° but the telescope moved 0.0′: check the
   mount for a snag or a slipping clutch` (degrees from 1° up in size, else
   arcminutes). The field night's two snagged GoTos end at their first correction and
   its second sync at once, naming 90° and 14°, not the base; a one-sync night on a
   tilted base ends `done` (64 of 64, the review's sweeps; run). It changes 014's test
   `repeated_half_degree_slips_fail_after_five_corrections_with_error`
   (`crates/finder/tests/motion/goto/sim.rs:128`), whose tube slips back 0.5° after every
   arrival: it ends at correction 1 naming the azimuth axis, under a name that says so
   (owner approval 3); a new test keeps 014's five-correction limit with pushes the moves
   do follow. The sync of a move not followed stays in the model: a slipping clutch stays
   slipped once the snag is freed, so its new epoch is true; the goto-not-moving board's
   "Nothing from this GoTo went into the pointing model" is not adopted, and its words
   ("did not follow ... then GoTo again") are the page's, 069's, over these. Instead: (b)
   **only a correction's own solve taken as a slip fails at once**: keeps 014's test, but
   the field's second GoTo (no epoch) runs all five corrections first; (c) **(a) and any
   epoch opened during a GoTo**: ends a first arrival that is rightly a slip on a one-sync
   night; (d) **the draft's lines** (2′ for a correction, 1° for a first move) **with no
   first-slew check before a base tilt** (the review's): the same runs, but a snag on a
   one-sync night's first slew goes on to its first correction, and two lines and an
   exception where (a) has one rule. **Answered by the owner on 2026-12-01: (a).**
4. **N7: the page's GoTo while Track is on** (FR-009). Recommended (b): **the page's GoTo
   hands Track the target**, as Track on for a new target does, the goto-with-track
   board's way and the field night's workaround: a GoTo to the target Track holds changes
   nothing, `goto_refusal` is absent while Track is on, and the page's second sync answers
   409 `Track is on: turn Track off first`; MCP keeps `Track is on`. An imaging run that
   Track holds is never moved without the observer's ask: choosing another target alone
   moves nothing and ends the run first (037's `target_changed`,
   `crates/finder/src/imaging/run/console.rs:186`), a GoTo to the run's own target is
   Track on's no-op (US3-S1 pins both with Track holding a target; 037's
   `target_changed` tests pin the run's end), and MCP's tools refuse (016). Instead: (a)
   **words only**, the page's GoTo answering 409 `Track is on: turn Track off first`; (c)
   **words naming the way on**, `Track is on: turn it off, or turn Track on with M45 to go
   there` (the board's other way): longer under a disabled button. **Answered by the
   owner on 2026-11-30: (b).**
5. **N5: where the mount is during a slew** (FR-011, FR-012, FR-014). Recommended (d):
   **the counted pointing, the GoTo's destination and the distance to go**, what the
   goto-moving board reads: the model's place for the axis positions the console already
   reads every 250 ms, as `mount.counted` with `source` `counts`, true altitude, azimuth,
   J2000 RA and Dec and the reading's time, present once the night has a sync; and the
   `goto` progress's `destination`, the model's place for the move's destination counts
   and its distance on the sky from the counted pointing. Instead: (a) **the counted
   pointing alone**: 069 would need a server change for the board's "Going to ... to
   go"; (b) **only altitude and azimuth**: no chart mark; (c) **the raw axis degrees**,
   not in sky terms. **Answered by the owner on 2026-12-01: (d).**
6. **The page.** Recommended: **069 draws the goto-* boards**, from what US3 and US4 serve;
   this spec changes no page file. Instead: **a page story here, written to the boards**:
   about 13 KB, a `dist` rebuild, and a Vitest and a browser test on today's
   `GoToControl.tsx`, which 063 and 069 replace; it would put the line on the next field
   night's page before 063 and 069 land. **Answered by the owner on 2026-12-01: 069
   draws the goto-* boards.**
7. **The error's parts** (FR-010). Recommended (a): **east and north**,
   `error_east_arcsec` and `error_north_arcsec` beside `error_arcsec` in the `goto`
   progress: N9's mark is east along the sky's turn with no north, so the next night's
   check reads them as they are. Instead: (c) **up and right on the mount's axes**, what
   a driver's nudge and the follow check act on: the check already names the axis, and
   up and right turn with the field across the sky; (b) **none**: the night's script works
   them out from the latest pointing, which the next frame replaces. **Answered by the
   owner on 2026-12-01: (a).**

## Owner approvals

The owner granted every approval below on 2026-12-01, with the answers above ("all
recs"); flipping this spec to `ready` carries them and the answer to every owner decision
above. Each is named in the FR that makes it.

1. **New public API in `crates/finder`'s library** (FR-001, FR-010, FR-011, FR-014):
   `Planner::plan_at`; `Progress::error_east_arcsec`, `Progress::error_north_arcsec` and
   `Progress::destination`, and `Destination`; `MountView::counted` and
   `CountedPointing`. No existing signature changes.
2. **New answers of existing routes** (FR-003, FR-005, FR-009, FR-014): `error_arcsec`
   judged at the moment aimed for; the follow check's `failed` reason; the page's GoTo
   with Track on starting Track for the session's target; 409 `Track is on: turn Track
   off first` from the page's second sync while Track is on, and no `goto_refusal` then;
   `goto.destination`.
3. **One existing test's assertions and name** (FR-007):
   `repeated_half_degree_slips_fail_after_five_corrections_with_error`
   (`crates/finder/tests/motion/goto/sim.rs:128`, 014's) becomes
   `repeated_half_degree_slips_fail_at_the_first_correction_naming_the_axis` and ends
   `failed` at correction 1 with a reason starting `the azimuth axis turned `,
   `error_arcsec` at least 60 and the stops recorded; its injection is unchanged. No other
   existing test, golden, fixture or CI file changes. **Granted by the owner on
   2026-12-01, as written.**
4. **The glossary** (FR-013): **Counted pointing**.
5. **The finder README** (FR-008, FR-013): the GoTo, second-sync, Track and session
   sentences of plan.md § Interfaces; every sentence 053's and 060's tests pin stays word
   for word.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate command.** Every scenario runs in
  `cargo nextest run --workspace --all-targets --all-features --locked`, the `test`
  gate's first command, each test in its own process.
- **The GoTo rig** is `crate::support::goto::Rig::new(START, 50.0, 120.0, true)` as it
  stands, M42 its session's target, and **the level rig** is the same rig built with
  `crates/finder/tests/motion/goto/tilt.rs`'s `rig_with` over a `MountConfig` with no
  base tilt (toward 130°), zero points (120°, 50°) and 0.3° backlash, and
  `crate::support::goto::Stars`, so that a turn of the azimuth axis is the same turn of
  the sky's azimuth. **After the second sync** means after `Rig::second`.
- **The one-sync rig** is `rig_with` over a `MountConfig` with the scenario's base tilt
  and direction, zero points that put the axes' 4,500 counts at altitude 52.5° and
  azimuth 107.2° (a field night's one sync), 0.3° backlash, and `Stars`; the axes are
  moved to 4,500 counts, the night's model is reset and one sync is taken, so the model
  holds one sync and no base tilt. **A place** is a target whose RA and Dec put it at the
  given altitude and azimuth at that moment, started with `GoTo::start_target`.
- **The field-timing rig** is the GoTo rig's parts built in the test file over a
  `SimMount` with a 1° base tilt toward 130°, zero points (120°, 50°) and 0.3° backlash,
  with two test-side wrappers: **Slow**, a `scope_node::mount::Mount` over
  `crate::support::goto::Recorded` that starts each positioning command 0.8 s after it is
  accepted and reads that axis as moving meanwhile (rates and stops at once; a rate or
  stop cancels that axis's waiting command), and **Late**, a `finder::live::Solver` that
  solves as the rig's solver does, 1 s after it is asked, and, when told, solves no star
  for every third frame by id (it solves an empty list of centroids). Both are off for
  `Rig::second`; then the session's `camera_settings` are set to the scenario's exposure
  (1000 ms unless it says otherwise) at gain 1, the node's frame interval to that
  exposure plus 850 ms, both wrappers on, and 6 s pass. **A forced correction** is
  `push_by(0.1, 0.0)` of the tube at the GoTo's first `solving`. **The truth at a frame**
  is the simulator's true eyepiece RA and Dec at the 0.1 s read nearest that frame's
  `frame_time`, within 0.051 s.
- **A snag** is `SimMount::set_slip_per_move(axis, degrees)`: every later positioning
  command on that axis loses that much of the tube's travel, the counts unchanged.
- The Rust tests run under `#[tokio::test(start_paused = true)]`, every GoTo and second
  sync is read with `Rig::finish` or `Rig::finish_with`, which read it every 0.1 s and
  bound it to 5,000 reads, and the tests name no constant of the code.
- **Oracles.** The simulator's true eyepiece and counts; the catalog's places and
  Astronomy Engine 2.1.19's place of Jupiter that 060's tests hold; the axis positions'
  own degrees (counts × 360 / 1,620,000, or one count a degree in the unit model); the
  words of these scenarios; and 014's, 015's and 016's answers. No expected value comes
  from the code under test.

### User Story 1 - A GoTo aims at the frame that measures it (Priority: P1)

As the owner, I need each GoTo correction to land on the target when its error is
measured, near the celestial equator as anywhere and when frames come slowly or fail to
solve, so that a GoTo ends within its minute in one or two corrections instead of
stalling just over it.

**Why this priority**: It is the field night's stall (N9): M77 failed and every
equatorial GoTo ended 50″ to 65″ off.

**Independent Test**: `crates/finder/tests/motion/goto/field_timing.rs`, new. The `test`
gate's nextest command runs it; during development,
`cargo nextest run -p finder --locked --test motion -E 'test(/goto::field_timing/)'`.

**Acceptance Scenarios**:

1. **Given** the field-timing rig after the second sync with M77 as the target, **When** a
   committed test starts a GoTo with a forced correction and reads it to its end,
   **Then** it asserts `state` `done`, `correction` 1, `error_arcsec` under 15 and the
   truth at the last measuring frame under 15″ from M77's catalog place (`main`: `failed`
   at correction 5 at 62″; run).
2. **Given** the field-timing rig after the second sync, **When** a committed test runs a
   GoTo with a forced correction to M81 at a 500 ms exposure, to M42 at 2000 ms and to
   M45 at 1000 ms in turn, 6 s apart, **Then** it asserts that each ends `done` with
   `correction` at most 2 and the truth at its last measuring frame under 15″ from its
   catalog place (`main`: M81, the first, ends with the truth over 15″ off; run).
3. **Given** the field-timing rig after the second sync with Jupiter as the target,
   **When** a committed test runs a GoTo with a forced correction, **Then** it asserts
   `done` with `correction` at most 2, the truth at the last measuring frame under 15″
   from Jupiter's place at that frame's `frame_time`, and under 210″ from Astronomy
   Engine's place at the rig's start (110.5762°, +22.3651°) (`main`: the truth over 15″
   from Jupiter's place; run).
4. **Given** the field-timing rig after the second sync at a 1500 ms exposure, the frame
   interval then set to 6 s, `Late` told to solve no star for every third frame, and 12 s
   passed, **When** a committed test runs a GoTo with a forced correction to M77 and then
   to M42, **Then** it asserts that each ends `done` with `correction` at most 2 and
   `error_arcsec` under 15, and that the least distance, over the reads from the last
   move's rest to the GoTo's end, between the true eyepiece and the target's catalog
   place is under 15″ (`main`: M77 `failed`; aiming alone: M42 `failed` after 5; run).

### User Story 2 - A GoTo says when the telescope did not follow (Priority: P1)

As the owner, I need a GoTo or a second sync whose move the telescope did not make to end
at once and name the axis, and a sound mount on a one-sync night not to be failed, so
that a snagged wheel or a slipping clutch is named instead of corrected five times or
blamed on the base.

**Why this priority**: The field night's second spot lost two GoTos and a second sync to a
snag the console never named (N10).

**Independent Test**: `crates/finder/tests/motion/goto/follow.rs`, new; a unit test in
`crates/finder/src/goto.rs`'s tests module, new; and 014's test
`crates/finder/tests/motion/goto/sim.rs:128`, its assertions and name replaced (owner
approval 3). During development,
`cargo nextest run -p finder --locked -E 'test(/goto::follow|repeated_half_degree|a_half_turn/)'`.

**Acceptance Scenarios**:

1. **Given** the level rig after the second sync and a snag of 360° on the azimuth axis,
   **When** a committed test starts a GoTo and reads it to its end, **Then** it asserts
   `failed` at `correction` 0 with a reason of the form `the azimuth axis turned <turn>
   but the telescope moved <moved>: check the mount for a snag or a slipping clutch`,
   `<turn>` over 1° and within 0.1° of the azimuth counts' own turn, `<moved>` under
   0.5′, the tube's true azimuth moved under 1′, and a stop recorded (`main`: the GoTo
   corrects five times; run).
2. **Given** the level rig after the second sync, **When** a committed test starts a GoTo
   and at its first `solving` pushes the tube 0.1° in azimuth and sets a snag of 360° on
   that axis, **Then** it asserts `failed` at `correction` 1 naming the azimuth axis,
   `<turn>` over 2′ and within 0.2′ of the counts' turn from the arrival's measuring
   sync, and `<moved>` under 0.5′.
3. **Given** the level rig after the second sync and a snag of 360° on the altitude axis,
   **When** a committed test starts a GoTo, **Then** it asserts `failed` at `correction`
   0 naming the altitude axis, `<turn>` within 0.5° of the altitude counts' own turn and
   `<moved>` under 0.5′.
4. **Given** the level rig after its first sync and a snag of 76° on the azimuth axis,
   **When** a committed test starts the second sync, **Then** it asserts `failed` naming
   the azimuth axis, `<turn>` at least 90° and within 1° of the counts' turn, and
   `<moved>` within 0.1° of the tube's true azimuth turn, which is between 5° and 45°
   (`main`: `taken as a slip: no base tilt fitted`; run).
5. **Given** the level rig after the second sync, **When** a committed test starts a GoTo
   and at each `solving` pushes the tube 0.3°, in azimuth after the first slew and each
   even correction and in altitude after each odd one, **Then** it asserts `failed` at
   `correction` 5 with the reason `failed after 5 corrections`, `error_arcsec` at least
   60 and the correcting reads numbered 1 to 5.
6. **Given** the GoTo rig after the second sync, **When** 014's committed test, renamed
   `repeated_half_degree_slips_fail_at_the_first_correction_naming_the_axis`, pushes the
   tube 0.5° in azimuth at each `solving`, **Then** it asserts `failed` at `correction`
   1, `error_arcsec` at least 60, a reason starting `the azimuth axis turned `, a stop
   recorded and the correcting reads `[1]` (owner approval 3).
7. **Given** the one-sync rig with a 2° base tilt toward 225°, and another with a 1° base
   tilt toward 270°, **When** a committed test runs a GoTo on a fresh 2° rig to a place
   at altitude 54° and azimuth 180°, on another to altitude 50.5° and azimuth 40°, and on
   the 1° rig to altitude 54° and azimuth 180°, **Then** it asserts each `done` with
   `correction` at most 2 and the model still holding no base tilt (the draft's 1° line:
   the first `failed` at correction 0 naming the altitude axis; run).
8. **Given** the one-sync rig with a 2° base tilt toward 315°, **When** a committed test
   runs a GoTo to a place at altitude 47.1° and azimuth 217.8° that at its first
   `solving` sets a snag of 360° on the azimuth axis, and, on a fresh such rig, a GoTo to
   altitude 52.5° and azimuth 108.5° that at its first `solving` pushes the tube 0.1° in
   azimuth and sets the same snag, **Then** it asserts each `failed` at `correction` 1
   naming the azimuth axis, with `<turn>` over 2′ and `<moved>` under half `<turn>`.
9. **Given** the one-sync model of `crates/finder/src/goto.rs`'s unit tests (one count a
   degree, its sync at azimuth 0° and altitude 45°), **When** a committed unit test
   checks a move whose counts turn the azimuth 179.9° from that sync while its solve
   moved 180.1°, and one whose solve moved 2.0°, **Then** it asserts no words for the
   first and exactly `the azimuth axis turned 179.9° but the telescope moved 2.0°: check
   the mount for a snag or a slipping clutch` for the second.

### User Story 3 - The page's GoTo with Track on hands Track the target, and a GoTo says which way it missed (Priority: P2)

As the owner, I need the page's GoTo with Track on to send Track to the new target
without ever moving an imaging run I did not ask to move, and a GoTo's error to say which
way it missed, so that one press goes on to the next target and the next night's log
shows which way the corrections fall.

**Why this priority**: The page's answer misled the field night's driver (N7), and its
log could not show N9's east and north, with nothing lost in the sky.

**Independent Test**: `crates/finder/tests/motion/goto/answers.rs`, new. During
development, `cargo nextest run -p finder --locked --test motion -E 'test(/goto::answers/)'`.

**Acceptance Scenarios**:

1. **Given** the GoTo rig after the second sync with Track on and `tracking` M42, **When**
   a committed test posts `/api/goto`, then chooses M45, then posts
   `/api/model/second-sync` and `/api/goto`, reading the session every 0.1 s, **Then** it
   asserts the first post 200 and, for 3 s after it and for 3 s after M45 is chosen,
   Track `tracking` `NGC 1976`, no `goto` read `slewing` and the true eyepiece within 2′
   of M42's catalog place; no `goto_refusal`; the second sync 409 with exactly
   `{"error": "Track is on: turn Track off first"}`; and after the last post 200, Track
   `tracking` `Mel 22` with the true eyepiece within 2′ of M45's catalog place for 3 s
   (`main`: 409 `the mount is already moving`; run).
2. **Given** the GoTo rig after the second sync, **When** a committed test starts a GoTo
   to M42 with a forced correction and reads it to its end, **Then** it asserts that every
   progress read with an `error_arcsec` carries `error_east_arcsec` and
   `error_north_arcsec` whose hypotenuse is within 0.5″ of it, each within 10″ of the
   truth's own at that frame (the eyepiece's RA less M42's, wrapped, times the cosine of
   M42's Dec, and its Dec less M42's), that at least two reads do, that a read without
   `error_arcsec` has neither, and that the first read has neither (`main`: no
   `error_east_arcsec`; run).

### User Story 4 - The session says where the counts put the mount and where the move is going, and the README says it all (Priority: P2)

As the owner, I need the session to say where the mount is while it slews, where the
move is going and how far it has to go, and the README and glossary to say what this
spec does, so that a driver can watch a slew head the right way before any frame solves
and the page (069) has what its boards draw.

**Why this priority**: Nothing said where the mount was during the field night's slews
(N5), and the next field night reads the README.

**Independent Test**: `crates/finder/tests/motion/goto/counted.rs`, new. During
development, `cargo nextest run -p finder --locked --test motion -E 'test(/goto::counted/)'`.

**Acceptance Scenarios**:

1. **Given** the GoTo rig, **When** a committed test reads the session every 0.1 s until
   the model appears, then runs the second sync, turns Track on for M42 and reads the
   session 1 s after Track is `tracking`, **Then** it asserts that at least one read with
   the mount connected and no model has no `mount.counted`, and that the last read's
   `mount.counted` has `source` `counts`, an altitude and azimuth within 120″ of the true
   eyepiece's and an altitude within 20″ of the true eyepiece's altitude, an RA and Dec
   within 120″ of M42's catalog place, and a `time` at most 0.5 s before the session's
   (`main`: no `mount.counted`; the altitude with refraction kept: over 20″ off; run).
2. **Given** the GoTo rig after the second sync with M81 as the target, **When** a
   committed test starts a GoTo and reads the session every 0.1 s until `solving` and
   then to its end, reading `mount` from `Session::snapshot` in `finish_with`'s closure,
   at the same moment as the `goto` read, **Then** it asserts at least 5 distinct
   `mount.counted` readings while `slewing` with `mount.moving` true, the first and last
   more than 5° apart, each within 0.5° of the true eyepiece's altitude and azimuth at
   the read nearest its `time`; at
   each such read a `goto.destination` within 0.1° of the true eyepiece at the first
   `solving` read and a `to_go_deg` within 0.5° of the true eyepiece's distance from
   there at the read nearest the counted `time`, the first over 5°; and no `destination`
   once the GoTo ends (the draft: no `destination`; run).

### Edge Cases

- **No cadence yet** (fewer than two live reports since the console started): the
  measuring time is the settled time plus half the exposure (FR-001).
- **A move that ends earlier or later than its estimate by more than the margin, or a
  measuring frame that does not solve**: the frame that measures it is 053's, and the
  error is still the move's, judged at the moment aimed for (FR-002, FR-003); the next
  move's estimate takes the overrun (FR-001).
- **The cadence changes** (exposure changed mid-GoTo): the next report's spacing is the
  new cadence (FR-001).
- **A second sync**: its spot does not move and it judges no error; its plan and its
  measuring frame are as today (FR-001, FR-002).
- **A planet**: its place at the measuring time, from 060's `Target::place` (FR-001,
  FR-003).
- **A push by hand during a GoTo** that undoes a correction: the check ends the GoTo
  naming the axis (FR-005), as 014's renamed test asserts.
- **A first move from counts with no sync** (a power cycle, a direct move or a move down
  with no sync since): not checked, and logged so (FR-005).
- **A one-sync night**: a move's axis turn within the tilt the model may lack is not read
  (FR-005).
- **A slew of about half a turn in azimuth**: the telescope's move is read on the turn's
  side (FR-005).
- **Track on and the page's GoTo**: Track takes the session's target; a GoTo to the
  target Track holds, Track's own GoTo running included, changes nothing (FR-009).
- **No sync tonight, or the mount silent**: no `mount.counted`, and no `to_go_deg`
  (FR-011, FR-014).

## Requirements *(mandatory)*

### Functional Requirements

**Where a GoTo aims, and how it judges** (US1):

- **FR-001**: A GoTo SHALL plan its first slew and each correction to the target's
  apparent place at the expected mid-exposure of its measuring frame: the first frame of
  the finder camera's cadence to start at or after the move's end by the planner's
  estimate, plus the last move's overrun of its estimate per waypoint (not below 0) times
  this plan's waypoints, plus the 0.5 s settle and a 0.25 s margin, plus half the latest
  frame's exposure. The cadence is the spacing of the last two live reports'
  mid-exposures over their frame ids; with none, the measuring time is that settled time
  plus half the exposure. A planet's place is taken at that time. The second sync and
  `Planner::plan` plan as today. Changes 014's FR-016 and 060's FR-008. **Refs**: owner
  decision 1.
- **FR-002**: A GoTo's measuring frame SHALL stay 053's: the first frame to start after
  the settle whose solve the model took; when a frame does not solve, the next measures
  the same move, judged as FR-003 says. **Refs**: owner decision 1 (no pass-over).
- **FR-003**: A GoTo SHALL judge each move by where it left the telescope against where
  it aimed it: the error SHALL be the distance between the target's place at the moment
  the move's plan aimed for and the solve's place moved to that moment, its right
  ascension by the Earth's turn from the solve's time (360.985647° a day) and its
  declination as solved, in arcseconds. Changes 014's FR-019 and 060's FR-008. **Refs**:
  owner decision 1; the held 061's FR-004.
- **FR-004**: Nothing else in the GoTo SHALL change: the settle of 0.5 s, the 30 s wait,
  five corrections, the 1′ done line, the states, the refusals, the second sync's spot,
  and `Planner::plan`'s place at its start plus the estimate. **Refs**: owner decision 2.

**When the telescope does not follow** (US2):

- **FR-005**: After each move of a GoTo or a second sync, the move SHALL be checked
  against the telescope before anything else is decided, from the sync where it started
  (for a correction, the last move's measuring sync; for a first move, the newest sync
  of the model within one count of the counts on each axis, if there is one) to its
  measuring sync: for each axis, azimuth first, whose turn as the model maps the two
  syncs' counts is, on the sky (the azimuth turn times the cosine of the altitude), more
  than twice the larger of 1′ and, while the model holds no base tilt, 6° times the
  chord of the move as the model maps it, the solved telescope SHALL have moved at least
  half that turn its way, its azimuth move read on the turn's side of the half turn;
  otherwise the GoTo or second sync SHALL end `failed`, stopping both axes, with
  FR-006's words. The console SHALL log each move as checked or not. Changes 014's
  FR-019 and 053's FR-009. **Refs**: owner decision 3.
- **FR-006**: The words SHALL be `the <axis> axis turned <turn> but the telescope moved
  <moved>: check the mount for a snag or a slipping clutch`: `<axis>` `azimuth` or
  `altitude`; `<turn>` the turn of that coordinate as the model maps the counts, and
  `<moved>` the solved telescope's change of it, signed so that the turn's way is
  positive; each in degrees of that coordinate, unscaled, with one decimal, as `°` from
  1° up in size and otherwise as arcminutes, `′`, a value under 0.05′ in size as `0.0′`.
- **FR-007**: Nothing else SHALL change: five corrections bound a GoTo whose every move is
  followed, 053's `taken as a slip: no base tilt fitted` when the second sync's move was
  followed, no epoch opened during a GoTo ends it, and the model takes its syncs as
  today. 014's test `repeated_half_degree_slips_fail_after_five_corrections_with_error`
  SHALL assert its new end under the name
  `repeated_half_degree_slips_fail_at_the_first_correction_naming_the_axis` (owner
  approval 3).

**The page's GoTo with Track on, and the error's parts** (US3):

- **FR-009**: While Track's state is not `off`, the page's `POST /api/goto` SHALL start
  Track for the session's target as `POST /api/track` with `{"on": true}` does (for the
  target Track holds, its no-op) and answer as that start does; the page's
  `POST /api/model/second-sync` SHALL answer 409 `{"error": "Track is on: turn Track off
  first"}` before any other check of the motion; the session's `goto_refusal` SHALL be
  absent; MCP's tools SHALL answer as 016 gives them; and a target chosen alone SHALL
  move nothing. Changes 016's Q10. **Refs**: owner decision 4; plan.md § Interplay for
  062's MCP second sync.
- **FR-010**: The `goto` progress SHALL carry `error_east_arcsec` and
  `error_north_arcsec` whenever it carries `error_arcsec`, and neither otherwise: the
  parts of FR-003's error, the moved right ascension less the target's, wrapped, times
  the cosine of the target's declination, and the declination less the target's, in
  arcseconds. **Refs**: owner decision 7.

**Where the mount is and where it is going, and the words** (US4):

- **FR-008**: `crates/finder/README.md`'s GoTo and second-sync paragraphs and its
  sentence on a planet's GoTo SHALL say what FR-001, FR-003, FR-005 and FR-006 do and
  what `done` means, and `Progress::error_arcsec`'s doc line what it measures, in the
  words of plan.md § Interfaces, every sentence 053's and 060's docs tests pin kept.
- **FR-011**: While the mount answers and the night has a sync, the session's `mount`
  SHALL carry `counted`: `source` `counts`, `alt_deg` (the model's apparent altitude with
  refraction removed), `az_deg`, `ra_deg` and `dec_deg` (J2000), and `time`, the console
  time of the axis reading, from the axis positions the console reads every 250 ms;
  otherwise no `counted`. **Refs**: owner decision 5.
- **FR-012**: Nothing else in `mount` SHALL change: `connected`, `board`, `firmware`,
  `moving`, and `resets` omitted at 0; MCP's session read carries `counted` and
  `destination` as the page's does.
- **FR-013**: The README SHALL say what FR-009, FR-010, FR-011 and FR-014 do in the
  words of plan.md § Interfaces, and `GLOSSARY.md` SHALL hold **Counted pointing**
  (owner approval 4).
- **FR-014**: While a GoTo or second sync runs, its `goto` progress SHALL carry
  `destination`: `alt_deg` (refraction removed) and `az_deg`, the model's place for the
  destination counts of the move under way, and `to_go_deg`, its distance on the sky
  from the session's counted pointing, in degrees, while there is one; once it ends,
  no `destination`. **Refs**: owner decision 5.

### Key Entities

- **The moment aimed for**: the time a move's plan read the target's place, the expected
  mid-exposure of the frame that will measure it; each solve after the move is judged at
  it.
- **The follow check**: a move's turn of each axis, as the model maps the counts, against
  the solved telescope's move between the sync where it started and its measuring sync,
  read from twice what the counts may turn without the telescope.
- **The counted pointing**: the model's place for the axis positions read about four times
  a second, with no solve.
- **The destination**: the model's place for the counts the move under way is going to.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario has a committed test that asserts it, and the
  `lint` and `test` gates pass.
- **SC-002**: No existing test, golden, fixture, `scripts/ci/` file, `.github/` file,
  `CODEOWNERS` entry or `ergane.yaml` is edited but 014's test of owner approval 3 and the
  `mod` lines of `crates/finder/tests/motion/goto/mod.rs`; no page file changes. Every
  other existing test passes unchanged (plan.md § Shapes that existing tests pin).
- **SC-003**: On the field-timing rig a GoTo near the celestial equator ends `done` after
  at most two corrections with the truth at its last measuring frame within 15″ of the
  target, at 0.5 to 2 s exposures, a planet too (US1-S1 to US1-S3); at slow frames that do
  not all solve it ends `done` with the true eyepiece within 15″ of the target at some
  read after the last move's rest (US1-S4).
- **SC-004**: A move the telescope did not follow ends the GoTo or second sync at that
  move, naming the axis and both angles, on a fitted model and on a one-sync night
  (US2-S1 to US2-S4, US2-S6, US2-S8); five corrections still bound a followed GoTo
  (US2-S5); a sound mount on a one-sync tilted base ends `done` (US2-S7); a half turn is
  read on the turn's side (US2-S9).
- **SC-005**: The page's GoTo with Track on hands Track the target and never moves a held
  target unasked (US3-S1), and the error's parts agree with the truth within 10″
  (US3-S2).
- **SC-006**: The counted pointing follows a slew within 0.5°, agrees with a pointed
  target's catalog place within 2′ and with the true altitude within 20″, and the
  destination and distance to go agree with the truth (US4-S1, US4-S2).

## Assumptions

- **Earlier features are in place.** Every spec in `depends_on_landed` has landed. Every
  citation here was read at 21d5354a and again at cff604b0 (065 and 068 landed; none
  moved).
- **The field-timing rig stands for the field's timing**: its 0.8 s a waypoint stands for
  real moves that ran over their 1.6 s estimate; the judging at the moment aimed for does
  not depend on it (run at 0, 0.8 and 1.6 s a waypoint). Its overrun is a fixed start
  delay a waypoint, the shape the overrun estimate models, so the truth at the measuring
  frame within 3″ at 0.8 s partly tests the estimate against its own shape; an overrun
  that grows with distance was not run, bears only on centring, and the next field night
  logs it (plan.md § Outside the factory).
- **The thresholds' evidence**: the follow check's line is the done line's 1′ and the
  model's own largest tilt (6°, 053's), not a fit to one night; on the field night the
  measured altitude play was 16″ and no azimuth play, and each snagged move there would
  end at its first unfollowed move (US2-S4, US2-S8).
- **The mount neutrality holds**: the aim and the judging are times, the Earth's turn
  moves a resting telescope's place whatever its mount, and the check compares the
  model's turn with the solved move in the model's own sky terms; no equatorial code.
- **Out of scope:**
  - Track's steady tracking and steering, and anything 061 (held on `specs/061-draft`)
    keeps: `crates/finder/src/tracking.rs` and `crates/finder/src/model.rs` are not
    written;
  - the page: 069 draws the goto-* boards from what US3 and US4 serve;
  - the scope node (lead (a)), the stack, and thinning (lead (b));
  - a push by hand: 038's following, always, even while no frame solves, is unchanged;
  - the mount's own goto speed: the planner's trapezoid stays as it is.
- **The factory's gates and CI:** the gates are `lint` and `test`, copied in plan.md
  § Verification. CI's other jobs run only in the merge queue, so no scenario's Then
  clause rests on them.

## Work Graph

```yaml
US1:
  depends_on: []
  implements: [FR-001, FR-002, FR-003, FR-004]
US2:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-005, FR-006, FR-007]
US3:
  depends_on: []
  depends_on_merged: [US2]
  implements: [FR-009, FR-010]
US4:
  depends_on: []
  depends_on_merged: [US3]
  implements: [FR-008, FR-011, FR-012, FR-013, FR-014]
```

Four stories, each under 60 % of 65,536 B (39,321 B) at 1.35 times the probe's diff
(plan.md § Plan traps 2): the aim and the judging; the follow check; Track's hand-off
and the error's parts; the counted pointing, the destination and every README and
glossary word. Each merges after the one before (`depends_on_merged`): US2's check sits
in the motion loop US1 changes, US3's parts beside US1's judging and US2's taken sync,
and US4's destination and words beside all three, its distance to go in the session
read US3 changes. Plain `depends_on` would order them without putting the earlier code
in the later story's base.
