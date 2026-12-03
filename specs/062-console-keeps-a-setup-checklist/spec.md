---
state: ready
depends_on_landed: ["012-targets-and-push-to", "013-live-finder", "014-goto", "015-tracking", "016-mcp", "030-imaging-camera-link", "031-imaging-frames-on-console", "032-imaging-solve-and-aim-point", "033-focus-reading-and-aid", "034-dark-and-flat-frames", "035-live-stack", "036-tracking-from-subs", "037-imaging-run", "038-track-follows-a-push", "041-imaging-run-on-the-rig", "042-imaging-run-page-and-mcp", "047-console-uses-the-database-that-fits", "050-tools-page-aligns-finder-camera", "051-tools-page-focuses-either-camera", "052-node-keeps-saturated-stars", "053-second-sync-fits-base-tilt", "054-focus-pause-gives-camera-back", "055-nudge-arrows-follow-the-frame", "056-console-opens-to-a-paired-phone", "057-imaging-solve-centres-the-target", "058-preview-frames-save-nothing", "059-stack-stops-at-a-count", "060-goto-and-track-follow-a-planet", "067-goto-lands-where-it-measures", "068-stack-keeps-solved-subs-and-cores", "071-console-reports-every-component"]
# Drafted 2026-11-27 by a refinement session, not the operator, as A1 of three drafts (A1
# this, A2 the page, B the newcomer pass), from the owner's grill-with-docs session of
# that day recorded in docs/plans/2026-11-27-guided-session-start.md (the owner's settled
# decisions Q1 to Q30), against `main` at b54fdff5. Numbered 062 and folded on 2026-11-29
# by the plate-solver operator seat from its cross-spec review of the three drafts against
# landed 052 to 059 and in-flight 060 and 061 (19 conflicts; those that touch A1 are named
# in Clarifications, Session 2026-11-29). Stage 2, on 2026-11-30, by the operator seat's
# spec agent at the owner's ask ("yes all recs"): the owner's answers to all five
# decisions folded, plan.md and tasks.md written, every `path:line` re-read at 21d5354a,
# where 060 has landed and joins `depends_on_landed`, and probe round 1 built six of the
# seven stories from this text alone on `probe/062` (Clarifications, Session 2026-11-30). Stage
# 3, the same day, by the seat's spec agent: the re-cut to thirteen stories for the size
# line and probe round 1's last defects folded; the re-cut stories are built by probe
# round 2 before any flip (plan.md § Prerequisites). 061 is held by the owner and is not
# named. 067 (GoTo), drafted beside this spec, also writes `session.rs` and `api.rs`:
# whichever of the two lands second is re-anchored on the first (plan.md § Prerequisites).
# Prerequisite outside it: the page's aim tap, defect D1 (Assumptions). Stage 4, the same
# day, by the seat's spec agent: the nine changes 071's spec asks of this one (its § Interplay
# with 062 and 063) folded: the equipment step reads 071's status rows and judges no part
# again, and 071 joins `depends_on_landed`, landing first; this trio is re-anchored on it
# before the flip. Every story is built by GPT 6.1 Sol (the owner, 2026-11-30). Probe
# round 2, on 2026-12-01, built US4 and the then US12 and US13 on 071's probe code; the seat's
# spec agent folded it: the two at or over the size line are now US12 to US16 (sixteen
# stories), and its nine clarity defects are folded (Clarifications, Session 2026-12-01).
# The same day the owner answered the four questions left ("all recs", decisions 6 to 9),
# and the seat's spec agent folded them and re-anchored this trio on `main` at cff604b0,
# where 065 and 068 have landed: every `path:line` read again there, none moved, and 068
# joins `depends_on_landed` as the last writer of two files this spec writes. The same
# evening, after 067 and 071 landed, the operator seat re-anchored it on `main` at 39ecb772:
# every `path:line` read again there, 067 joins `depends_on_landed`, the shared writes name
# 067's and 071's stories, and the seat flipped it to `ready` under the owner's OK of 2026-12-01.
---

# Feature Specification: The Console Keeps a Setup Checklist

**Feature Branch**: `062-console-keeps-a-setup-checklist`

**Created**: 2026-11-27

**Status**: Draft

**Input**: The owner, 2026-11-27: the console "doesn't flow at all for normal usage". A night
should start by asking whether it is visual or imaging, and walk a short guide (focus, finder
alignment, a first solve) before observing or an imaging run. A live walk of `main` found the aim
tap ignored silently, the finder camera's focus aid blocked by the default automatic exposure, and
no order of steps (the plan, § Evidence gathered). This is the console, MCP and simulator half;
the page is A2's.

## Clarifications

### Session 2026-11-27 (the draft; re-read at 21d5354a, cff604b0 and 39ecb772)

- Q: What does the console know of setup today? → A: Nothing as a whole. The observing session
  (`SessionView`, `crates/finder/src/session.rs:694-743`) has no kind and no checklist; the one
  precondition shown in advance is `goto_refusal` (`crates/finder/src/api.rs:1070`,
  `crates/finder/src/api.rs:1089-1102`). `session.json` (`StoredSession`,
  `crates/finder/src/session.rs:2274-2300`, `deny_unknown_fields`) keeps the site, target, node,
  the finder camera's settings and the aim point (two pixels, `crates/finder/src/session.rs:499-504`),
  with no times. The night's syncs expire at the solar upper transit after the first
  (`crates/finder/src/session.rs:1598-1619`, `crates/finder/src/model.rs:433-439`); the focus
  record's night is 12 h from its first settled reading (`crates/finder/src/imaging/focus.rs:221-223`),
  and its view says whether the aid passed through focus (`crates/finder/src/imaging/focus.rs:303-309`).
  The finder alignment is done after two frames in the middle (`crates/finder/src/imaging/align.rs:36-39`,
  `crates/finder/src/imaging/align.rs:561`) and refuses on its own preconditions
  (`crates/finder/src/imaging/align.rs:199-240`). A master dark matches by camera, geometry, gain,
  offset, exposure and set temperature (`crates/finder/src/imaging/calibration/library.rs:215-234`).
- Q: Why does the finder camera's focus aid refuse automatic settings? → A: 051's owner decision 3
  (`specs/051-tools-page-focuses-either-camera/spec.md:232-253`): it refuses "the finder camera's
  exposure or gain is automatic: fix both on Setup" (`crates/finder/src/finder_focus.rs:395-403`)
  and fails when its frames' exposure or gain changes (`crates/finder/src/finder_focus.rs:682-685`),
  because the scope node's automatic control steps whenever the star count leaves 25 to 40
  (`crates/scope-node/src/exposure.rs:26`), as turning the focuser makes it
  (`crates/finder/README.md:1507-1511`). Each star frame carries the exposure and gain it was made
  with and the settings in force, absent meaning automatic
  (`crates/scope-link/proto/scope_node/v1/scope_node.proto:39-42`,
  `crates/scope-link/proto/scope_node/v1/scope_node.proto:60-63`).
- Q: What does MCP offer? → A: 39 tools at 21d5354a (`crates/finder/src/mcp/tools.rs:386`, the
  draft's 36 and 055's `nudge`, 057's `centre`, 058's `take_preview_frame`; 060 added none), no
  server instructions (`crates/finder/src/mcp/tools.rs:1345-1351`), stateless
  (`crates/finder/src/mcp/mod.rs:106-120`). Only the moving and stopping calls are written to the
  call log (`crates/finder/src/api.rs:513-527`): `goto_target`, `goto_axis_position`,
  `move_axis`, `nudge`, `centre`, `set_tracking`, `start_imaging_run`, `stop` and `stop_all`. The
  page's one MCP note, "Moved by an MCP client · <tool>", lasts while the motion runs
  (`crates/finder/src/api.rs:967-973`, `crates/finder/src/api.rs:1126`). No tool sets the finder
  camera's settings, taps the aim point or starts the second sync.
- Q: What can the simulator's observer do over HTTP? → A: Push the tube, stop star frames, turn
  the imaging focuser (`crates/finder/src/api.rs:666-680`). The finder focuser
  (`crates/simulator/src/optics.rs:323-330`), the eyepiece's pixel in the finder camera's frame
  (`set_optics`, `crates/simulator/src/optics.rs:122-126`), the cover and flat panel
  (`set_light_path`, `crates/simulator/src/optics.rs:284-296`) and a power cycle
  (`crates/simulator/src/mount.rs:334-345`) are Rust only. `set_optics` moves the eyepiece, and
  the imaging camera's centre with it (`crates/simulator/src/optics.rs:348`), not the finder
  camera, until the next mount move re-points the sky by the eyepiece
  (`crates/simulator/src/controls.rs:55-78`). It starts lined up, its eyepiece at (700, 420)
  (`crates/simulator/src/optics.rs:34`) inside align.rs's middle. Its power cycle sets each axis's
  zero to its position, so a mount at rest reads 0 before and after, and reports no reset
  (`crates/scope-node/src/mount/mod.rs:72-74`), where the real mount counts one
  (`crates/scope-node/src/mount/skywatcher/mount_link.rs:261`); its scope node always has an
  imaging camera (`crates/simulator/src/node.rs:34-47`). `--simulate` starts its virtual clock at
  `--sim-start` or now (`crates/finder/src/main.rs:211-216`); the owner's `finder-demo`
  configuration, outside the repository, passes no `--sim-start`.

### Session 2026-11-29 (the seat's fold of the cross-spec review)

- Q: Where does Improve GoTo go? → A: An owner decision (decision 1): Q8 puts line-up, and in
  imaging the imaging focus, between the first sync and the second, against 053's accepted
  risk. The scenarios are written to its recommendation, Improve GoTo right after First solve.
- Q: The plan left eleven questions to the operator; which are the owner's? → A: Opens 3, 6
  and 7 (what re-opens a kept result, the shape of a warning, the night clock) and the watch
  link against 056 are owner decisions 2 to 5. The seat answered the other eight with the
  draft's recommendations, none a design call the plan had not made: (1) "tonight" is since
  the last solar upper transit at the site, where the night's syncs expire
  (`crates/finder/src/session.rs:1598-1619`), 12 h without a site, and the imaging focus step
  keeps the focus record's own night; (2) "no mount is configured" is a kept "Push-to only"
  choice on the equipment step, cleared when a mount answers, since the scope link answers no
  axes alike for no mount and a silent one
  (`crates/scope-link/proto/scope_node/v1/scope_node.proto:128-130`); (4) the switch asks about
  the four lease holders Q14′ names (`crates/finder/src/imaging/run/console.rs:38`,
  `crates/finder/src/imaging/stack/service.rs:36`, `crates/finder/src/imaging/focus/run.rs:33`,
  `crates/finder/src/imaging/align.rs:23`), and the finder camera's focus aid and "a set of darks
  or flats" (`crates/finder/src/imaging/calibration/service.rs:35`) run on; (5) the banner names
  "An MCP client", as today's note; (8) the overrides are the finder camera's exposure, gain and
  σ, the only settings with a console value (`crates/finder/src/session.rs:324-332`), the
  steering's shares (`crates/finder/src/imaging/steering.rs:150-151`) coming with A2's More and
  the imaging camera's once a spec gives them a value (constitution I); (9) `reset_setup` takes
  *Start setup again* and *Forget aim point*, and the two model resets stay page-only; (10)
  before any kind is chosen the checklist has no steps, `next` null and `needs_kind` true; (11)
  the fixed terms are neither shown nor re-opened after a finder alignment.
- Q: Does A1 wait for 061? → A: No. 061 (Track's push check and GoTo at slow finder camera
  frames) is held by the owner, and A1 builds on `main` without it. Were 061 to land first, it
  would change the push check in `crates/finder/src/session.rs` that 038's epochs come from, and
  the frames-under-5 s rules FR-014 and FR-025 read; A1 is then re-anchored on it and its 5 s
  rules re-read, never tightened.
- Q: What do the 5 s rules rest on? → A: `crates/finder/src/pushto.rs:200`'s stale rule (a live
  pointing over 5 s old is stale). 060 caps the finder camera's exposure near a bright planet at
  4 s for the same rule, about 1 s of margin; A1 SHALL NOT tighten either rule.
- Q: The hold of FR-001 is 051 decision 3's rejected option (c); is it the owner's? → A: Yes, Q27
  is the owner's, settled knowing the aid refused automatic settings. 051 rejected (c) partly
  because "a console stopped mid-run leaves it held"; here the hold is never written to
  `session.json`, and a console started again sends the observing session's own settings at its
  first connection (US2-S3). Owner approval 2 names the reversal.
- Q: Which earlier specs' decisions does the fold meet, besides 053's and 051's? → A: 054's: a
  focus record read with Track off has no altitude and is judged as it is
  (`specs/054-focus-pause-gives-camera-back/spec.md:779-786`), `slightly_soft` lets the run go on
  (`crates/finder/src/imaging/run.rs:1133-1136`), and a region the aid could not put back refuses
  every run start (`crates/finder/src/imaging/run/console.rs:395-398`), so FR-016 reads the
  verdict, re-opens only on `clearly_out` and names a left region. 055's FR-008
  (`specs/055-nudge-arrows-follow-the-frame/spec.md:616-620`): `start_second_sync` passes through
  `start_motion` as `second_sync` and is refused while a direct axis move runs. 056's pairing:
  "pair" and "token" now name the console token too (056's FR-014), so the equipment step says
  "the scope node's address and token" and a watch link on another device meets the pairing
  prompt (decision 5). 057's centring is a third writer of the aim point
  (`crates/finder/src/session.rs:1815`, its FR-010), so it counts as tonight's measured aim point,
  and *Forget aim point* also drops its pending mark. 058's preview frames and 057's centring
  hold no lease, so a switch neither asks about nor stops them. 059's `set_stacking` `subs` is no
  start of a run and is not warned (FR-031). 060's planets are targets by name, so FR-033's
  words name a planet as `get_session` does.
- Q: What does A2 take from this fold? → A: Named here for A2's own fold: it passes `anyway`
  where it starts a run with a kind set (decision 3); its imaging-focus card carries Track's
  control, since a reading has its altitude only while Track is tracking (FR-016); and when it
  renames the pages, FR-028's and FR-029's paths follow and A2 names its edits to this spec's
  tests.

### Session 2026-11-30 (stage 2: the owner's answers, the re-anchor on 21d5354a, probe round 1)

- Q: Which answers did the owner give? → A: All five decisions (§ Owner decisions):
  1 (a), 2 (a), 3 (a) and 4 (a) as recommended, and 5 with an answer of their own (the
  pairing prompt keeps the requested path and retries once; `Strict` stays). From the
  review's answers too: Q27's reversal of 051's decision 3 with its restart fix (FR-002,
  US2-S3, owner approval 2); the Tools page is kept, and nothing here removes it
  (FR-028's `/tools` links stand); "steady" in this spec is only the tracker's own steady
  state (057's, `Tracker::steady`), with no number of its own; edits to existing tests go
  to the owner as test, from, to and why (§ Owner approvals), with no blanket approval.
- Q: Which story owns the pairing prompt's change? → A: US13, its own story since probe
  round 2, after the watch links it serves (FR-044, US13-S1, owner approval 6). The one
  retry is a meta refresh to the requested path and query with the marker `pair_retry=1`
  added, not a script: it is a
  navigation the prompt page starts to its own URL, as the owner's clarification asks, and
  it keeps 056's FR-010 and decision 9 (no script on the prompt). Only a path on the
  console itself is retried or followed after pairing, by one rule (plan.md § Interfaces,
  `console_path`).
- Q: Does this spec decide anything the page shows? → A: No. It serves the checklist, the
  overrides, the hold, the activity and the simulator's controls as state; A2 draws them
  (its screens are the owner's to review). FR-028's and FR-029's links name today's views.
- Q: What does the setup record write while no kind is set? → A: Nothing: with no kind set
  `session.json` is byte for byte as at 21d5354a (`crates/finder/tests/cli/session.rs:121-130`
  pins its three keys), so a time is recorded only while a kind is set, and a result made
  before has `kept.from` null (Edge Cases). One rule records run-only evidence: what the
  checklist reads from a run-only view (an aid that ended, the finder alignment's `done`,
  a verdict) it records in the setup record, so a restarted console keeps it; evidence
  against a kept result is recorded as a redo of its step with the reason, so "only
  tonight's result closes it" is FR-021's redo (plan.md § Interfaces).
- Q: What moved in the re-anchor on 21d5354a? → A: 060 landed (planets as targets, no new
  tool): the README by 38 lines (`crates/finder/README.md:1507-1511`, `crates/finder/README.md:824-825`,
  `crates/finder/README.md:234`),
  `crates/finder/src/session.rs` by two lines past its view, `crates/finder/src/goto.rs`
  and `crates/finder/src/imaging/steering.rs` by one and five, `crates/finder/src/pushto.rs`
  by sixteen; every `path:line` here was read again at 21d5354a. MCP still has 39 tools,
  and FR-033's `<target>` names a planet by its name, as `get_session` does.
- Q: Where does FR-007 belong? → A: US3, whose one scenario puts the kind; US8 keeps the
  switch's refusal and stop (FR-008) and what re-opens (FR-009). US4 takes FR-013's two
  equipment actions on `POST /api/setup/steps/equipment`; US7 adds the others (FR-020).
- Q: What did probe round 1 find, and what changed? → A: Fresh agents built the first
  cut's stories from this text alone on `probe/062`, its simulator story apart, with every
  gate green and every existing test unchanged but owner approvals 1 and 5's edits; 056's
  pinned pairing tests passed unchanged. Every story built measured over the house's
  size line (1.35 times a probe's diff must stay under 60 % of 65,536 B, so a probe
  story under 29,127 B): 35,312 B to 51,860 B. So the seven became thirteen, each old
  story's FRs, scenarios and tasks divided and none dropped: old US1 is US1 (the hold) and
  US2 (the overrides); old US2 is US3 (the kind) and US4 (the steps); old US3 is US5 (the
  live evidence) and US6 (tonight's evidence); old US4 is US7 (skip, keep, redo) and US8
  (the switch and resets); old US5 is US9 (the read tools) and US10 (the acting tools,
  FR-027's seven now FR-045); old US6 is US11 (watch links, instructions, activity) and
  US12 (warnings and the pairing retry); old US7 is US13 (the simulator); probe round 2
  divided those two again (Session 2026-12-01). Its 68 defects
  are folded (plan.md § What was run and what was read). The re-cut stories have not
  been built as cut; probe round 2 builds them before any flip (plan.md
  § Prerequisites).
- Q: How do the activity's words name the target? → A: As the page and the console's
  refusals name it: its Messier name when it has one, else its `id`, a planet's name
  among them (`crates/finder/web/src/components/GuidanceBlock.tsx:35`,
  `crates/finder/src/session.rs:1053`). The sim console's `M42`, whose `id` is `NGC 1976`,
  reads "M42" (FR-033, US11-S3).
- Q: Can the sim console run an imaging run? → A: Yes: it is built with
  `with_imaging_run()`, as `finder --simulate` builds it
  (`crates/finder/src/main.rs:258-263`); without it `start_imaging_run` answers "this
  console runs no imaging runs". One MCP form of it, US9's in
  `crates/finder/tests/mcp/setup_tools.rs`, serves every later MCP story.

### Session 2026-11-30 (stage 4: 071's § Interplay with 062 and 063)

- Q: Who judges the equipment step's parts? → A: 071, the one judge of every part (071's
  spec, § Interplay with 062 and 063, changes 1 to 5). `equipment` reads
  `finder::status::read(state, Viewer::default())` and `StatusView::row` (071's FR-005) for
  the keys `site`, `scope_node`, `star_database`, `mount` and, imaging only,
  `imaging_camera`, and judges none of the site, the scope node, the field, the mount or the
  imaging camera again: its reads of the session's node, field and mount and of the imaging
  view's state go, and so does its copy of 053's sync line (`0.95 * min..=1.05 * max`), the
  star database's row being that line (071's FR-013). `missing` names 071's keys (`node`
  and `link` become `scope_node`, `field` becomes `star_database`), and `reason` is the
  first one's row's `words`, so this spec's own reasons for those parts go. A row 071
  leaves out has no words: an absent `star_database` row (no star frame yet) reads the
  `finder_camera` row's words, an absent `mount` row (no mount described) "No mount
  answers: 12 V before USB, or choose push-to only", and an absent `imaging_camera` row
  (the imaging view `off`, `no_service` or `no_camera`) "Turn the imaging camera on before
  INDI starts" (FR-013).
- Q: Does a later `No solve for …` look undo `equipment`? → A: Yes, the simpler answer (071
  leaves it to this spec, its change 2). The step is judged from 071's rows at every read
  and records nothing, so while the star database's row reads `look` `No solve for
  <duration> · check that a database fits the field` (30 s or more of rich frames
  unsolved, 071's FR-013), `equipment` is not done with those words as its reason, and is
  done again once a solve brings the row back `up`; a scope node or a mount that stops
  answering re-opens it the same way. Instead: (b) the step stays done for the night once
  done, which needs a time in the setup record and leaves it done while a part is down.
  Answered by the owner on 2026-12-01: (a) (decision 6).
- Q: What else does 071 change here? → A: `push_to_only` is cleared once the mount's row is
  `up`, this spec's "until a mount answers" (change 7). Words name pages as the UX split
  does, Start, Observe, Image, Settings and Tools (change 6): 071's rows name Settings for
  pairing and Start for the site, and no word of this spec names a page "Setup"; FR-028's
  `page` links are today's paths, which A2 moves when it renames the pages (Assumptions).
  FR-025's "while star frames arrive" reads 071's `finder_camera` row not `down` (its
  FR-007), by the same one-judge rule. 071 joins `depends_on_landed` and lands first; this
  trio is re-anchored on it before the flip (change 8; plan.md § Prerequisites). MCP holds
  40 tools at this spec's base, 071 adding `get_status` (its FR-019); US10 makes the public
  docs count ten more than they say at its base, as 071's FR-022 counts its one, and no
  test of either spec pins a count (change 9; US9-S1 lists the 39 names of 21d5354a and
  asserts no total).
- Q: Which builder builds each story? → A: GPT 6.1 Sol, every one (the owner, 2026-11-30);
  no story names a persona.

### Session 2026-12-01 (probe round 2, folded)

- Q: What did probe round 2 build, and what changed? → A: It built US4 and the then US12
  (warnings and the pairing retry) and US13 (the simulator) from this text on 071's probe
  code, every gate green and every existing test unchanged but owner approval 5's edit, each
  story's new tests failing before it as tasks.md says (plan.md § What was run and what was
  read). US4 measured 19,459 B, under the size line; US12 29,109 B, 18 B under it; US13
  46,922 B, 161 % of it. So the warnings stay US12 and the pairing retry is US13 (FR-044),
  and the simulator is three stories: US14 the hands over HTTP (the finder camera's
  focuser, the ring screws, the light path), US15 the power cycle, `--sim-visual` and
  `--sim-night`, and US16 the sim-only tools. FR-035's power-cycle route moves to FR-038,
  and FR-042's README sentence is divided among the three. Each new story's size is round
  2's measure of its own files (Work Graph); the owner's rule of 2026-12-01 counts a part
  split out of a measured story as measured, so none is built again.
- Q: Which rules did no scenario bite? → A: Four, each now bitten by a scenario of its own:
  an absent `imaging_camera` row (US4-S5), a `mount` row reading `look`, which only the
  power cycle makes (US15-S3, which bites that route's 404 without `--simulate` too), a
  skipped step not warned (US12-S3) and a wrong cookie's prompt with no refresh (US13-S2).
- Q: What else did the round find? → A: The power cycle's counts are read back through the
  scope link, as `get_axis_state` does, since the `finder` crate has the scope node only as a
  dev-dependency (plan.md § US15); the sim-only tools' descriptions and arguments are given
  word for word (plan.md § US16); each test binary's sim console is named, the `console`
  binary's US3's and the `motion` binary's US5's (§ User Scenarios); a `cli` test starts
  `finder` from the repository root, where the database is found; US15-S1's GoTo goes to the
  target; US14-S4's flats stop at `needs_darks`, waiting for flat darks under the cover; and
  US16-S2 taps on `get_pointing`'s `frame_id`, as `set_aim_point`'s description now says.

### Session 2026-12-01 (the owner's answers)

- Q: Does a later `No solve for …` look, or a part that stops answering, re-open `equipment`?
  → A: Yes (decision 6): the step is judged from 071's rows at every read and records
  nothing, as FR-013 and the Edge Cases say.
- Q: Does US10 make the public docs count the MCP tools ten more, 40 to 50? → A: Yes, kept
  (decision 7; FR-034, owner approval 4).
- Q: Do US13 and US14 still wait on the story before each? → A: No (decision 8): both
  links are dropped. US13 waits on no story and is declared `concurrent_with` US1 to US8, the
  stories that also write `crates/finder/tests/console/main.rs`, its `mod pairing_retry;`
  lying apart from their `mod` lines. US14 waits on US5, whose motion sim console it calls,
  and is declared `concurrent_with` US8 and US10 to US12: its routes go in `api.rs`'s
  `--simulate` block and its README section at the end of `## Simulated night and live
  stream`, apart from what those stories write there. US15, which writes `api.rs` beside
  US12 and US14 and `setup.rs` beside US5 to US8, waits on US14 and US12. The derived chain
  goes from 16 stories deep and 1 wide to 14 deep and 3 wide (§ Work Graph).
- Q: Where does the simulator's power cycle sit? → A: In US15 with `--sim-visual` and
  `--sim-night` (decision 9), as probe round 2's fold cut it.

### Session 2026-12-01 (the re-anchor on 067 and 071, and the flip)

- Q: What moved when 067 and 071 landed? → A: The operator seat read every `path:line` again
  at 39ecb772: 61 moved with their lines unchanged, and five sat in lines 067 changed and were
  read by hand. GoTo's `Progress` gained `error_east_arcsec` and `error_north_arcsec`
  (`crates/finder/src/goto.rs:680-698`); `goto_refusal` is empty while Track is on, since
  067's GoTo then hands Track the target (`crates/finder/src/api.rs:1089-1102`); and
  `start_motion` refuses a page's second sync while Track is on, "Track is on: turn Track off
  first" (`crates/finder/src/api.rs:1011-1013`), which no MCP call meets. None changes a decision
  here: `goto_refusal` is still the one precondition shown in advance, and FR-032's list is
  `start_motion`'s refusals of an MCP start. MCP holds 40 tools, 071's `get_status` the one
  more. 067 joins `depends_on_landed`; the shared writes name 067's and 071's stories, and the
  as-today baselines move from 21d5354a to 39ecb772 (plan.md § Prerequisites).
- Q: Is it flipped? → A: Yes, to `ready`, by the operator seat on 2026-12-01, under the
  owner's OK given before 071 landed.

### Session 2026-12-02 (the relaunch after US7's kill)

- **Why the delta relaunches.** US7 passed the judge three times but could not land: crates.io
  yanked `pin-project-lite` 0.2.18 and `cargo-deny` failed every PR until #487 moved the lock to
  0.2.19. Its landing escalation offered no retry and expired, so US7 and the seven stories after
  it were killed with US1 to US6, US13 and US14 landed. The roadmap re-dispatches the rest.
- **US7's questions, written here so the rebuilt US7 does not ask them again.** The owner's
  answers (2026-12-02): owner approval 7, the `bogus` row of
  `crates/finder/tests/console/setup_steps.rs:367`; US7 builds `POST /api/setup/reset` for
  `setup` alone, since US7-S1 posts it, US8 adds `aim_point`, and US7's tests say nothing
  about `aim_point`; US10's tests compare an answer's `structuredContent` and first block,
  never the block count, which US11 changes (tasks.md T040). The seat's readings, which change
  no criterion: a checklist read never prunes `skips` or `redos`, so `setup_kind.rs`'s byte
  comparisons hold; US7-S3's three-days-earlier console is US7's own builder; a switch writes
  only `kind`, `kind_set_at` and `switched_from`, and US8-S2 may pass before US8 (plan.md
  § US7 and US8).
- **The re-dispatch's preflight.** US13's `shared_writes` named the landed US1 to US6, which the
  delta drops; those six `concurrent` entries are retired. Cites the landings moved are
  re-anchored on `0cd0f034`, except in landed stories' own scenarios and requirements, whose
  text the delta fingerprints.

## Owner decisions

### Settled by the owner (the plan, Q1 to Q30)

Quoted by number and not reopened.

- **— Claude is optional**: "The console is fully usable without any MCP client… No spec may
  make a step need Claude." (FR-026, FR-027, FR-045)
- **Q2, Q3**: the session kind "is part of the observing session: chosen once for the night, the
  same on every phone, laptop and MCP client, and changeable during the night"; two kinds. (FR-006)
- **Q4, Q9, Q10**: finder alignment in both kinds, "ending in an aim point"; visually, centre a
  bright star in the eyepiece, turn the ring screws until it is near the middle, tap it. (FR-017)
  **Q5**: done "at the night's first sync… Without a mount link, a first live solve is enough
  and the step says push-to only." (FR-015)
- **Q6**: "A setup checklist, not a wizard… any step may be skipped. Steps tick themselves from
  evidence. Observing and imaging are always reachable. A skipped step says what it costs…
  never as an error." (FR-010, FR-020) **Q8**: the two orders (but see decision 1), and "covers
  off, level the base, 12 V before USB, imaging camera on before INDI starts". (FR-011, FR-013)
  **Q13**: the console works out each step's state, reason and the next step; MCP tools follow
  `setup_next_step`; no ADR. (FR-010, FR-028)
- **Q14′**: "Switching clears nothing… If an imaging run, a stack, a focus aid or a finder
  alignment is running, the switch asks first; confirming stops it and saves the stack… Only the
  step the new optics need re-opens", with its two texts; "Resets are separate, named, and say
  what they clear": *Start setup again*, *Forget aim point*, *Reset night's model*, *Reset fixed
  terms*. (FR-007 to FR-009, FR-023)
- **Q15**: the last kind pre-selected; the site, aim point and focus record "Kept from 24 Nov ·
  Keep / Redo"; "The first solve and its sync always need tonight's. A kept result counts as done
  until Redo, or until the console sees evidence against it". (FR-021, FR-022; decision 2)
- **Q16, Q27**: the plan's step table, every row (FR-013 to FR-019); for the finder camera's focus,
  "the console holds the automatic control's current exposure and gain, then returns to
  automatic. No override is made, and the aid never refuses automatic settings." (FR-001, FR-002;
  owner approval 2)
- **Q17, Q26**: recommended values; an override "kept across nights until cleared"; "When a step
  is failing and an override touches it, the checklist says so"; "MCP reads and sets overrides
  the same way." (FR-004, FR-005, FR-025) **Q19**: "Everything the guided flow does is an MCP
  tool"; for the observer's hands the client "points the observer to that step on the page".
  (FR-027, FR-028, FR-045)
- **Q20**: watch links for "an imaging run, a GoTo, Track, a focus aid, finder alignment… built
  from the address the client reached the console on", which the instructions tell it to offer.
  (FR-029, FR-030; decision 5) **Q21**: hard guards "refuse as today"; advisory gaps "come back as
  warnings with their consequences… the shape of the run's existing focus pause". (FR-031,
  FR-032; decision 3) **Q22**: every open page shows a banner when an MCP client starts or
  changes something. (FR-033)
- **Q23**: the observer's hands over HTTP and as "sim-only MCP tools, so an MCP client can play the
  observer and walk the whole guide", "a visual-only rig", "a night clock for `finder-demo`".
  (FR-035 to FR-042; decision 4) **Q24, Q25**: the aim-tap defect is a prerequisite; A1 is built
  first.

### Answered by the owner

All nine were put to the owner with their options and evidence; decisions 1 and 5 were
answered on 2026-11-29, decisions 2 to 4 on 2026-11-30 ("yes all recs") and decisions 6 to
9 on 2026-12-01 ("all recs"). The scenarios are written to these answers.

1. **Where Improve GoTo goes** (FR-011; Q8 and 053's decision 3). Answered (a): **right
   after First solve, in both orders**: visual `equipment`, `finder_focus`, `first_solve`,
   `improve_goto`, `line_up`; imaging `equipment`, `finder_focus`, `first_solve`,
   `improve_goto`, `imaging_focus`, `line_up`, `darks_flats`. 053's decision 3 (iii) and
   the README's "press the second sync at once, with the telescope untouched, before the
   first far GoTo" (`crates/finder/README.md:824-825`, pinned by
   `crates/finder/tests/console/model_docs.rs:42-43`) stand unchanged. Instead: (b) Q8's
   order with 053's rule reversed. Evidence: 053's owner decision 3 accepted a slip taken as
   base tilt only as part (iii) (`specs/053-second-sync-fits-base-tilt/spec.md:290-295`),
   the window being the second sync's own slew; Q8's line-up between the two syncs would
   widen it to the whole line-up, while a fitted base tilt is shared by every epoch and
   kept through a new one (`crates/finder/src/model.rs:593-600`,
   `crates/finder/src/model.rs:674-679`), so pushes after the second sync keep it.
2. **What re-opens a kept aim point or focus record** (FR-022; Q15). Answered (a): **a
   kept measured aim point re-opens at an aim reading tonight more than 120″ from it,
   032's own outlier bound (`crates/finder/src/imaging/relation.rs:50`); a kept tapped aim
   point re-opens only by Redo, and its check asks "Is the star centred in the eyepiece?";
   no slip re-opens either; a kept focus record re-opens at a verdict of `clearly_out`
   tonight; once re-opened, only tonight's result closes the step.** Instead: (b) a slip
   tonight re-opens a kept aim point too; (c) only Redo re-opens anything. Evidence: under
   038 and 053 every push by hand with Track off opens a zero-point epoch
   (`specs/053-second-sync-fits-base-tilt/spec.md:542-546`) while a slip of the axes does
   not move the finder camera on the tube; ADR-0002 holds one aim point for eyepiece and
   sensor to within a few arcminutes; `slightly_soft` lets the run go on (054).
3. **An advisory warning's shape** (FR-031; Q21). Answered (a): **the start answers not
   started, with the warnings, until called again with `anyway: true`, only while a kind
   is set**, so existing MCP tests (none sets one) see today's behaviour; owner approval 5.
   Instead: (b) a read-only pre-flight tool, which a client that skips it never sees; (c)
   start and warn, the run already moving.
4. **The night clock for `finder-demo`** (FR-041; Q23). Answered (a): **`--sim-night`: the
   virtual clock starts at the next end of astronomical twilight (Sun 18° down) at the
   saved site, or now if already that dark**; the owner adds it to their own `finder-demo`
   launch configuration, which is outside the repository. Instead: (b) a fixed
   `--sim-start` there.
5. **A watch link opened on another device** (FR-029, FR-030, FR-044; Q20 against 056's
   decision 4). Answered by the owner, with an answer of their own: **056's decision 4
   stays `SameSite=Strict`; the pairing prompt keeps the requested path and retries once,
   so a watch link opened from another app lands on its own page.** The retry is a
   navigation the prompt page starts to its own URL, at most once, with a marker that
   stops a loop, never a plain reload; after pairing, `POST /pair`'s 303 goes to the
   requested path only when it is a path on the console itself (one leading `/`, no `//`,
   scheme or host), else to `/`, so a crafted link cannot use the pairing as an open
   redirect. It changes 056's landed `POST /pair` answer
   (`specs/056-console-opens-to-a-paired-phone/spec.md:628-636`, FR-008) for a form that
   names a path, so US13 owns it and owner approval 6 names 056's pinned tests. Whether
   every browser sends a `Strict` cookie on a navigation started by a page reached from
   another app is not established; a browser that does not sees the prompt after the one
   retry. Instead (offered before the answer): (a) the cookie `SameSite=Lax`, reversing
   056's decision 4 in part; (b) 056 as landed, the instructions telling the client to
   paste a link into the paired browser; (c) watch links only on the console's own
   machine.
6. **Whether a later `No solve for …` look re-opens `equipment`** (FR-013; 071's change 2).
   **Answered by the owner on 2026-12-01: (a).** (a) The step is judged from 071's rows at
   every read and records nothing: while the `star_database` row reads `look` `No solve for
   <duration> · check that a database fits the field`, or the scope node or the mount stops
   answering, `equipment` is not done with that row's words, and is done again once the row
   is back. Instead: (b) the step stays done for the night once done, which needs a time in
   the setup record and leaves it done while a part is down. Evidence: 071 leaves this to
   062 (its change 2) and is the one judge of every part (plan.md trap 10); its FR-013 reads
   that row `look` after 30 s or more of rich frames unsolved and `up` again at a solve.
7. **Whether US10 updates the public docs' count of MCP tools** (FR-034). **Answered by the
   owner on 2026-12-01: (a).** (a) US10 makes `README.md`, `docs/architecture.md`,
   `docs/guide/quick-start.md` and `docs/guide/console.md` count ten more tools than at its
   base, 40 to 50, the sim-only tools not counted (four more files, about 4 KB of US10's
   25 KB). Instead: (b) leave the counts, so the docs say 40 tools on a 50-tool console.
   Evidence: 071's FR-022 counts its one tool the same way, and no test of either spec pins
   a count (071's change 9).
8. **Whether US13 and US14 wait on the story before each** (§ Work Graph). **Answered by the
   owner on 2026-12-01: (a).** (a) Drop `depends_on_merged` US12 → US13 and US13 → US14,
   declaring `concurrent_with` where the stories share a file but not code: the derived chain
   goes from 16 stories deep to 14. Instead: (b) keep one chain of sixteen. Evidence: probe
   round 2's fold read every link (`infer_contention_edges` run on the derived graph): those
   two alone are order only, US13's `pairing.rs` calling no code of this spec and US14 calling
   only US5's motion sim console, and neither pair shares a file; the shorter chain builds
   sooner only while two builders run at once. Waiving US15 against US6 to US12 too was not
   advised: its `first_solve` reason and reads sit on lines US5 to US8 write.
9. **Where the simulator's power cycle sits** (FR-038). **Answered by the owner on
   2026-12-01: (a).** (a) In US15 with the two starts, as probe round 2's fold cut it (US14
   16.5 KB, US15 about 22.5 KB). Instead: (b) in US14, keeping
   `crates/finder/tests/motion/sim_hands.rs` whole as round 2 built it (US14 about 22.4 KB,
   US15 about 13.3 KB), with no scenario split. Evidence: probe round 2's report proposed
   (a), the power cycle beside `without_imaging` and the two flags; both ways stay under the
   size line.

## Owner approvals

Flipping this spec to `ready` approves the answer to every owner decision above, and the
following, each edit to an existing test given as test, from, to and why. No golden,
fixture, `scripts/ci/`, `.github/` or `CODEOWNERS` file changes.

1. **Edits to existing tests for Q27** (US1, and US2 for the README's sentence), each
   because the finder camera's focus aid no longer refuses automatic settings (FR-001):
   - `crates/finder/tests/console/finder_focus_aid.rs:254-259`, from "the start on the
     automatic rig is refused with `the finder camera's exposure or gain is automatic: fix
     both on Setup`" to "it answers 200 with the aid `running`, and the test stops it";
   - `crates/finder/tests/console/finder_focus_aid.rs:310-314`, the same from and to;
   - `crates/finder/tests/mcp/finder_focus.rs:171-174`, from "`set_finder_focus` `{"on":
     true}` errs with those words" to "it answers the aid `running`, and the test calls it
     with `{"on": false}`";
   - `crates/finder/tests/mcp/finder_focus.rs:225-226`, from "the README's focusing section
     holds `Set a fixed exposure and gain for the finder camera on Setup first.`" to "it
     holds FR-003's sentence, compared with whitespace collapsed", because FR-003 replaces
     the sentence and the README wraps it.

   `crates/finder/web/src/components/FocusTool.test.tsx:183-196` only stubs those words
   and is unchanged.
2. **051's owner decision 3 reversed for Q27** (FR-001, FR-002): its answer (a), "the start
   refuses while the session's finder camera exposure or gain is automatic"
   (`specs/051-tools-page-focuses-either-camera/spec.md:232-235`), gives way to a hold of
   the automatic values, its rejected (c) without the flaw it was rejected for
   (Clarifications); a change of either during the run still ends it with 051's words.
3. **The simulator crate** (FR-037, FR-038, FR-040): `SimNode::without_imaging`,
   `Simulator::turn_ring_screws`, `SimMount::power_cycle_reported`. Existing items are
   unchanged.
4. **New routes, keys, flags, tools and instructions** as their FRs name them, the
   optional `setup` key of `session.json` (FR-024), `set_finder_focus`'s description as
   FR-003 words it, and the public docs' counts of MCP tools, each ten more (FR-034,
   decision 7).
5. **Under decision 3 (a)** (US12): `crates/finder/tests/mcp/imaging_run.rs:131`, from
   "`start_imaging_run`'s keys and description as at 21d5354a" to "its keys with `anyway`
   added and its description with FR-031's sentence added, checked whole at
   `crates/finder/tests/mcp/imaging_run.rs:137`", because FR-031 adds both.
6. **056's `POST /pair` answer and prompt, under decision 5** (US13, FR-044): 056's FR-008
   answers 303 to a form's `next` path on the console itself instead of always `/`, and
   056's FR-007 prompt for a page path gains a hidden `next` field and one meta refresh;
   `GET /pair`'s prompt and 056's FR-010 (no script, picture or font) are unchanged. 056's
   pinned tests pass unchanged, none edited:
   `crates/finder/tests/console/pairing_prompt.rs`'s
   `us2_s1_pages_ask_api_refuses_and_plain_console_has_no_pair_route` (prompt words,
   heading and form at `/`, `/setup` and `/assets/index.js`),
   `us2_s2_decoded_form_sets_compared_cookie_and_opens_every_read` (`Location: /` for a
   form with no `next`), `us2_s3_wrong_cookie_is_cleared_and_forms_share_the_peer_limit`
   and `us2_s4_prompt_uses_only_designs_night_colours_and_controls` (`GET /pair`'s page:
   night colours only, no `<script`).
7. **Under FR-020** (US7; the owner, 2026-12-02, answering US7's question):
   `crates/finder/tests/console/setup_steps.rs:367`, from `("line_up", "skip", "unknown action
   \"skip\" for line_up")` to `("line_up", "bogus", "unknown action \"bogus\" for line_up")`,
   because FR-020 makes `skip` an action of every step; the row still checks that an action a
   step does not know answers 400 with its words. No other row or assertion of the file
   changes.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate command.** `cargo nextest run --workspace --all-targets --all-features --locked`. New
  tests join the binary that fits (`console/`, `mcp/`, `motion/`, `cli/`), one `mod` line each.
- **The sim console**: `AppState::shared(crate::support::live::DB.clone(), Samples::default())`
  `with_session` of `Session::with_state_file` in a scratch folder (its `session.json` first holding
  the site (40°, −75°) and target `M42`), `with_simulation(crate::support::live::START,
  SimulationTransport::Memory)` as `crates/finder/tests/motion/simulate.rs:16-20`, `with_live()`,
  `with_imaging` of the scratch `imaging/` with the simulated imaging solver,
  `with_focal_length_mm(1800.0)` and `with_imaging_run()`, as `finder --simulate` builds it
  (`crates/finder/src/main.rs:258-263`), served by `crate::support::mcp::app(state, "127.0.0.1")` for `/api`
  and `/mcp`, with no console token. Paused time; reads every 100 ms; each awaited state within
  300 s. **Restarted**: a second over the same folder, its virtual clock starting at `START`
  again as `with_simulation` starts it, so a time kept before the restart may lie after the
  new console's now. **A tap**: `POST /api/aim` at the preview
  centroid nearest the simulator's eyepiece pixel. **Tonight's first sync**: `model.syncs` ≥ 1 in
  `GET /api/session`. **Another `Host`**: a request whose one `Host` header is 192.0.2.5:8099,
  in place of the support's own (`crates/finder/tests/support/mcp.rs:37`), since a second `Host`
  is refused (`crates/finder/src/api.rs:606-614`). **Each test binary's sim console** is
  written once, `pub`, and later stories call it and copy none of it: the `console` binary's,
  `sim_console(folder)` in `crates/finder/tests/console/setup_kind.rs` (US3; US4 to US8 call
  it); the `motion` binary's, `sim_console(folder)` in
  `crates/finder/tests/motion/setup_goto.rs` (US5; US14 and US15 call it); and **the MCP sim
  console**, the sim console as US9 writes it in `crates/finder/tests/mcp/setup_tools.rs`
  (plan.md § US9). A `cli` test has none: it starts `finder --simulate` as a process from the
  repository root, as `command()` does (`crates/finder/tests/cli/simulate.rs:13-18`).
- **The focus rig** (US1, US2, US4-S4, US4-S5, US5-S4): a console built as 051's focus rig without camera settings
  (`crates/finder/tests/console/finder_focus_aid.rs:30-72`, `rig_with_settings(false)`):
  its own `SimNode` with a star frame every 500 ms over the memory transport, a simulated
  mount and the site (40°, −75°), but its session `Session::with_state_file` in a scratch
  folder and `with_recordings` of that folder, a recording on (`POST /api/record`
  `{"on":true}`). Each read of `auto_now` and each start of the aid first waits until the
  last three recorded star frames share one exposure and gain (the automatic control
  settled). **Without its simulated mount**: the same with no `connect_mount`.
  **Restarted**, for it: a second console over the same folder and the same `SimNode`, the
  first dropped. US1 writes it in `crates/finder/tests/console/finder_focus_hold.rs` and
  later stories call it from there (plan.md § US1).
- **Oracles.** The simulator's truth; the plan's words as the FRs quote them; 071's rows'
  words as 071's FRs quote them; today's refusals; 034's dark test; star frames' `settings` as a recording writes them
  (`crates/finder/src/recording.rs:183`); a low-precision Sun (Meeus, ch. 25) in the test. No
  expected value is read from the code under test.

### User Story 1 - The finder camera's focus aid holds the automatic values (Priority: P1)

As the observer, I start the finder camera's focus aid on the default automatic exposure and it
runs, holding what the automatic control was using until it ends.

**Why this priority**: the walk's second problem. **Independent Test**:
`console/finder_focus_hold.rs`, new, and owner approval 1's edits of the aid's start.

**Acceptance Scenarios**:

1. **Given** the focus rig, **When** a test starts the
   aid and turns the simulated finder focuser one step every 7.5 s to 4 and back to 0 (1, 2,
   3, 4, 3, 2, 1, 0), **Then** the start answers 200, the aid stays `running` with readings
   growing and no `error`, every star frame received 1 s or more after the start carries in `settings` the exposure and gain the last frame before the
   start was made with (±0), and `GET /api/session` still omits `camera_settings`.
2. **Given** that aid, **When** the test stops it, **Then** within 5 s the star frames' `settings`
   carry no exposure and no gain, and the aid reads `ended` `stopped`.
3. **Given** the focus rig with the exposure fixed at 500 ms and the gain automatic, **When**
   the aid starts and the test then puts a fixed gain other than the held one, **Then** the
   star frames between the start and the put carry the exposure 500 and the held gain (only
   the gain was held), and the aid ends `failed` with "the finder camera's exposure or gain
   changed during the run", as today.

---

### User Story 2 - The finder camera's settings show their recommended values (Priority: P1)

As the observer, I see which of the finder camera's settings are mine and what the console would
choose, return one to the console's choice, and read what the focus aid holds.

**Why this priority**: Q26's overrides, which US5's failing solves name. **Independent Test**:
`console/overrides.rs`, new, and owner approval 1's edit of the README's sentence.

**Acceptance Scenarios**:

1. **Given** the focus rig, **When** a test reads `GET /api/overrides`, **Then** it lists
   `finder_camera.exposure_ms`, `finder_camera.gain` and `finder_camera.sigma`, none an override,
   recommending `auto`, `auto` and 8, `auto_now` the latest star frame's exposure and gain (±0).
2. **Given** the focus rig and `PUT /api/session` with the exposure 1000 and σ 5, **When** the
   test reads the overrides, restarts, reads them, starts the aid, reads them, stops it, reads
   them, then `DELETE /api/overrides/finder_camera.exposure_ms`, **Then** both are overrides
   before and after the restart; while the aid runs `held` is `{"by":"the finder camera's
   focus aid","gain":<the gain the star frames then carry>}`, the exposure being the
   observer's, and after the stop null; after the delete the exposure is `auto` there and in
   `GET /api/session`, σ still 5.
3. **Given** the focus rig and an aid holding its automatic values, **When** the test drops
   that console without stopping the aid and restarts it, **Then** within 5 s of the new console's first connection
   the star frames' `settings` carry no exposure and no gain, `session.json` holds no
   `camera_settings`, and `GET /api/overrides` reads `held` null.

---

### User Story 3 - The observing session keeps a session kind (Priority: P1)

As the observer, I choose visual or imaging once, and every client sees the same kind, kept
across a restart.

**Why this priority**: the heart of the guide (Q13): every later story reads the kind.
**Independent Test**: `console/setup_kind.rs`, new.

**Acceptance Scenarios**:

1. **Given** a fresh sim console, **When** a test reads `GET /api/session` and `GET /api/setup`,
   puts the kind `visual` and restarts, **Then** the first reads are today's session (no
   `session_kind`) and a checklist with `needs_kind` true and no steps; after the restart both say
   `visual`, the checklist's `kind_set_at` the time of the put, and the site and the target's `id`
   equal the first read's; `session.json` holds no `setup` key before the put and `setup.kind`
   `visual` after it.

---

### User Story 4 - The checklist lists the kind's steps (Priority: P1)

As the observer, the console lists my kind's steps in order and ticks the equipment and the
first solve.

**Why this priority**: Q13's list, which US5 to US8 tick and act on. **Independent Test**:
`console/setup_steps.rs`, new.

**Acceptance Scenarios**:

1. **Given** the visual kind and the mount connected, **When** the test reads the checklist before
   and after tonight's first sync, **Then** the steps read `equipment`, `finder_focus`,
   `first_solve`, `improve_goto`, `line_up` in that order (decision 1), `equipment` done once the
   first live solve has measured the field (071's `star_database` row `up`), `first_solve` done
   at the sync and not before, `next` the first step not done at every read, and `counts` `of` 5.
2. **Given** the imaging kind, **When** the test reads the checklist, **Then** the steps read
   `equipment`, `finder_focus`, `first_solve`, `improve_goto`, `imaging_focus`, `line_up`,
   `darks_flats`, the last `optional` true, and `counts` `of` 6.
3. **Given** the imaging kind and the sim console's `session.json` without the site, **When**
   the test reads the checklist after the first live solve with `GET /api/imaging` `ready`,
   puts the site, and reads it again, **Then** `equipment` is first not done with `missing`
   `["site"]` and `reason` "Not set · set it on Start" (071's `site` row), then done; its
   `checks` list Q8's four physical steps for imaging.
4. **Given** the visual kind and the focus rig without its simulated mount, **When** the test
   waits for the first live solve, reads the checklist, posts `{"action":"push_to_only"}` to
   `equipment`, reads it, restarts, and reads it after the new console's first live solve,
   **Then** before the action `equipment` read "No mount answers: 12 V before USB, or choose
   push-to only" (no `mount` row: the scope node describes no mount); after it `equipment` is
   done, `improve_goto` is not listed, and `first_solve`
   is done, noted "Push-to only", before the restart and again after it (the live pointing is
   run-only, so the new console's first live solve does it again).
5. **Given** the imaging kind and the focus rig, which has no imaging camera, **When** the test
   reads the checklist after the first live solve, **Then** `equipment` is not done with
   `missing` `["imaging_camera"]` and `reason` "Turn the imaging camera on before INDI starts"
   (no `imaging_camera` row: the rig has no imaging state).

---

### User Story 5 - The steps tick from the live solves and the second sync (Priority: P1)

As the observer, the finder camera's focus, the first solve and the second sync tick from what
the console sees, and failing solves name my overrides.

**Why this priority**: Q6 and Q16 for the steps both kinds have. **Independent Test**:
`motion/setup_goto.rs` and `console/setup_live.rs`, new.

**Acceptance Scenarios**:

1. **Given** the visual kind and the mount connected, **When** the test waits for tonight's first
   sync, 31 s of live solves (the reports' ages lag the read) and `POST /api/model/second-sync`
   ending `done`, **Then** `equipment`, `finder_focus`, `first_solve` and `improve_goto` are each
   `done` at its evidence and not before, `finder_focus` noted "Good enough · focus anyway?",
   `improve_goto` done once the model holds a base tilt, and at the end `next` is `line_up` and
   `counts` `{"done":4,"of":5}`.
2. **Given** the visual kind, σ 50 and the simulated finder focuser at 100 before the first frame
   (`Simulator::set_finder_focus_error`, `crates/simulator/src/optics.rs:316`), so star frames
   arrive unsolved for 30 s, **When** the test reads the checklist,
   **Then** `first_solve`'s reason reads "Solves failing · σ is your 50, recommended 8".
3. **Given** the visual kind and tonight's first sync, **When** the test starts the second sync and posts
   `POST /api/stop` during its slew, **Then** `improve_goto` is not done with `reason` "The second
   sync was halted: the observer stopped it", until another second sync starts.
4. **Given** the visual kind and the focus rig, **When** the test reads the checklist after the
   first live solve, starts the finder camera's focus aid, waits for its first reading and stops
   it, **Then** `finder_focus` is first not done, then done with no `note`.

---

### User Story 6 - The line-up, the imaging focus and the darks tick from tonight's evidence (Priority: P1)

As the observer, the line-up ticks from my tap or the imaging camera's solves, and, imaging, the
imaging camera's focus and the darks tick from what the console sees.

**Why this priority**: Q6 for the line-up and the imaging kind's own steps. **Independent Test**:
`console/setup_evidence.rs`, new.

**Acceptance Scenarios**:

1. **Given** the imaging kind, no focus record and a sync, **When** the test reads the checklist,
   runs the imaging focus aid (`{"find":true}`) with Track tracking until its verdict reads
   `good`, stops it, then sets the simulated imaging focuser to 3 (`Simulator::set_focus_error`)
   and runs a focus check (`{"check":true}`), **Then** `imaging_focus` is first not
   done with `unavailable` "The imaging run's focus check will pause.", then done, then not done
   with `reason` "Focus judged clearly_out tonight".
2. **Given** 054's put-back rig (`crates/finder/tests/console/imaging_run_focus_restore.rs`, a
   simulated imaging camera refusing settings for a settle after each abort) with a region left in
   force and the imaging kind, **When** the test reads the checklist, **Then** `imaging_focus` is
   not done and its `reason` is the run's refusal, "the focus aid could not put the imaging
   camera's settings back: " and the scope node's words.
3. **Given** the imaging kind, the finder alignment ended `done` tonight and then the aim point
   forgotten (`DELETE /api/aim`: the alignment's own frames take aim readings), **When** an
   imaging solve takes an aim reading, **Then** `line_up` turns done at it; and, in a second
   run, at the aim point a centring (057) takes instead, with Track tracking for 30 s before
   the centring's frame and a centring refused "the telescope moved after imaging frame <n>"
   taken again on the next frame, up to five.
4. **Given** the imaging kind, no master dark and a sync, **When** the test takes darks at the
   settings in force with the simulated cover on, then changes the imaging exposure, **Then**
   `darks_flats` is not done, then done with `flats` missing, then not done again.
5. **Given** the visual kind, **When** the test reads the checklist after the first live solve,
   taps, and reads it again, **Then** `line_up` is first not done with `reason` "Moves bring the
   finder camera's centre, not the eyepiece's or the sensor's, onto the target.", then done.

---

### User Story 7 - Skip, keep or redo a step (Priority: P1)

As the observer, I can skip a step, keep a result from an earlier night or redo it, and evidence
against a kept result re-opens it.

**Why this priority**: Q14′ and Q15 on US4 to US6's steps. **Independent Test**:
`console/setup_kept.rs`, new.

**Acceptance Scenarios**:

1. **Given** the visual kind, **When** the test skips `line_up`, **Then** it reads `skipped` with
   "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.",
   `next` passes it, a GoTo to M42 starts as today (the test stops it and waits for `halted`),
   and after `POST /api/setup/reset` `{"what":"setup"}` it is not done again with the model, the
   site, the target's `id` and the aim point unchanged.
2. **Given** a `session.json` with the site and a tapped aim point set three days before `START`,
   **When** the first live solve arrives, **Then** `equipment` and `line_up` are done with
   `kept.from` that time and `first_solve` has no `kept` (it is never kept); after `{"action":"redo"}` on `line_up` it is not
   done until a tap tonight.
3. **Given** the imaging kind and a sim console over a folder that a sim console with the
   imaging kind started three days before `START` left, whose simulator's eyepiece stood at
   (750, 420) (`Simulator::set_optics`) while three imaging solves measured the aim point
   there, **When** the test reads the checklist, then takes one imaging solve with the
   eyepiece at the simulator's own (700, 420), about 25′ away and inside the solve's hint,
   **Then** `line_up` is first done with `kept.from` within the three solves' span; the aim reading is set aside (032) and the aim point stays; and
   `line_up` is not done with `reason` "The aim reading of imaging frame <id> is <n>″ from
   the kept aim point", n over 120, and `{"action":"keep"}` answers 409 (decision 2).

---

### User Story 8 - Switch kind losing nothing, and reset by name (Priority: P1)

As the observer, I can switch kind during the night with nothing lost and reset by name, and the
README names every route.

**Why this priority**: Q14′ and Q15. **Independent Test**: `console/setup_switch.rs`, new.

**Acceptance Scenarios**:

1. **Given** the imaging kind and a live stack running, **When** the test sends `PUT /api/setup/kind`
   `{"kind":"visual"}`, then with `"stop":true`, **Then** the first answers 409 naming "the stack"
   and changes nothing; the second answers 200 once the stack has ended with its `files`, the kind
   is visual, and the model, site, target and aim point equal the first read's.
2. **Given** the visual kind and a tap tonight, **When** the kind becomes imaging, an imaging solve
   measures the aim point, and the kind becomes visual, **Then** in imaging `line_up` was done noted
   "Kept from the eyepiece; the first imaging solve or centring will refine it" and
   `imaging_focus` counted only verdicts after the switch; in visual `line_up` is done with "Is
   the star centred in the eyepiece?".
3. **Given** the imaging kind, Track tracking and a centring's pending mark (057) before any
   live pointing has taken it, **When** the test posts `POST /api/setup/reset`
   `{"what":"aim_point"}` and waits for the next steady live pointing, **Then** the aim point is
   absent and stays absent, the relation and `imaging/relation.json` hold no aim readings, and
   `line_up` is not done.
4. **Given** the README, **When** a test reads its `## Setup checklist` section, **Then** it names
   `GET /api/setup`, `PUT /api/setup/kind`, `POST /api/setup/steps/{id}`,
   `POST /api/setup/reset`, `GET /api/overrides` and `DELETE /api/overrides/{setting}`, each with
   FR-026's sentence for it.

---

### User Story 9 - An MCP client reads the setup checklist and its next step (Priority: P2)

As an MCP client, I read the checklist, the next step with the tools that start it and the page
that shows it, and the finder camera's overrides, as the page reads them.

**Why this priority**: Q13's and Q19's reads, on US1's to US8's routes. **Independent Test**:
`mcp/setup_tools.rs`, new, which also holds the MCP sim console.

**Acceptance Scenarios**:

1. **Given** the MCP sim console, **When** a test lists the tools, **Then** `setup_status`,
   `setup_next_step` and `get_overrides` are listed, each read-only, and every one of the 39
   names listed at 21d5354a, written out in the test, is still listed, with no total asserted
   (071's `get_status` is listed too).
2. **Given** the MCP sim console in each of these states in turn: no kind; the visual kind
   before tonight's first sync; after it; `line_up` skipped; after *Start setup again*; the
   imaging kind, **When** the test reads `GET /api/setup`, calls `setup_status` and reads the
   route again until the two route reads agree, and likewise `GET /api/overrides` and
   `get_overrides`, **Then** each tool's `structuredContent` equals its route's body.
3. **Given** the visual kind and another `Host`, **When** the test calls `setup_next_step` as
   soon as `GET /api/setup`'s `next` is `finder_focus` (30 s of live solves tick it, FR-014),
   **Then** it answers that step with `do` `["set_finder_focus"]`, `hands` true and `page`
   `http://192.0.2.5:8099/tools`.

---

### User Story 10 - An MCP client walks the setup checklist (Priority: P2)

As an MCP client, I set the kind, act on a step, reset by name, set and clear an override, tap
the aim point and start the second sync, each as its route does, or refused with its words.

**Why this priority**: Q19's "Everything the guided flow does is an MCP tool", on US9.
**Independent Test**: `mcp/setup_actions.rs`, new, on the MCP sim console.

**Acceptance Scenarios**:

1. **Given** the visual kind, **When** the client calls, each between two reads of its route
   with the same input until the two agree, `set_session_kind` `{"kind":"visual"}`,
   `set_setup_step` `{"step":"line_up","action":"skip"}`, `reset_setup` `{"what":"setup"}`,
   `set_override` `{"setting":"finder_camera.sigma","value":5}` and `clear_override`
   `{"setting":"finder_camera.sigma"}`, then each with a refused input (`{"kind":"night"}`;
   `{"step":"line_up","action":"keep"}` and `{"step":"bogus","action":"skip"}`;
   `{"what":"night"}`; `{"setting":"finder_camera.exposure_ms","value":"fast"}`;
   `{"setting":"finder_camera.focus"}`), **Then** each `structuredContent` equals its route's
   body (`PUT /api/setup/kind`, `POST /api/setup/steps/line_up`, `POST /api/setup/reset`,
   `PUT /api/session` `{"camera_settings":{"sigma":5}}`,
   `DELETE /api/overrides/finder_camera.sigma`), each tool's error is its route's refusal word
   for word, and the seven are listed, none read-only.
2. **Given** the visual kind and a preview the console holds, **When** the client calls
   `set_aim_point` with that frame's id and the centroid nearest the simulator's eyepiece
   pixel, between two `POST /api/aim` of the same tap, then with a `frame_id` the console holds
   no preview for, **Then** the first's `structuredContent` equals the route's body and the
   second's error is the route's refusal word for word.
3. **Given** the visual kind and a call log, **When** the client calls `start_second_sync` `{}`
   right after `POST /api/model/second-sync` before tonight's first sync, then after the sync
   while a direct axis move runs (`move_axis` `{"axis":"azimuth","deg_per_s":0.5,
   "duration_s":10}`), then with the mount at rest, **Then** the first's error is the route's
   refusal word for word, the second's "the mount is already moving", the third answers
   `{"started":true}` as the route does, and the call log's `start_second_sync` lines are
   exactly `mcp start_second_sync {} -> error: <the first's words>`,
   `mcp start_second_sync {} -> error: the mount is already moving` and
   `mcp start_second_sync {} -> {"started":true}`, in that order.
4. **Given** the README, **When** the test reads its MCP section, **Then** the paragraph "The
   setup checklist has ten tools:" names each of the ten after the planets' paragraph and
   before "### MCP under WSL2", and `crates/finder/tests/mcp/imaging_align.rs:193-213` passes
   unchanged.

---

### User Story 11 - Watch links, the server's instructions and what the page shows of MCP (Priority: P2)

As an MCP client, I get a link to watch what I start and am told to offer it, and every page can
tell what I did.

**Why this priority**: Q20 and Q22, on US9's and US10's tools. **Independent Test**:
`mcp/watch_links.rs` and `mcp/activity.rs`, new, on the MCP sim console.

**Acceptance Scenarios**:

1. **Given** the MCP sim console with the imaging camera `ready`, tonight's first sync and
   another `Host`, **When** the test calls, in this order and each stopped by the page
   (`POST /api/stop`, the mount at rest, the move limit's second past) before the next,
   `goto_target`, `nudge` (`up`, `fine`, `mount`), `start_second_sync`, `set_tracking` on,
   `centre` (after 30 s of Track and an imaging frame solved through the page, and again on
   the next frame, up to five times, while refused "the telescope moved after imaging frame
   <n>"), `set_focus_aid` on, `set_finder_alignment` on, `set_finder_focus` on then off, and
   `start_imaging_run` `{}`, **Then** `goto_target`'s `structuredContent` is
   `{"started":true}` as today and its second text block exactly
   `Watch: http://192.0.2.5:8099/ · the GoTo on the page`; each other start's second block is
   FR-029's text for it with the first block unchanged (for `start_imaging_run` its `run`
   field alone, as today); and `nudge` and `set_finder_focus` off answer one block.
2. **Given** an `initialize` call, **When** the test reads it, **Then** `instructions` holds
   FR-030's four sentences joined by one space.
3. **Given** the MCP sim console with no target (`PUT /api/session` `{"target":null}`), the
   imaging camera `ready` and tonight's first sync, **When** an MCP client calls `set_target`
   `{"target":"M42"}`, `get_session` and `start_imaging_run` `{}`; the page ends the run
   (`DELETE /api/imaging/run`) and puts Track on if the run left it off; the client calls
   `nudge` (`up`, `fine`, `mount`) and `centre` as in US11-S1; the page posts `POST /api/stop`;
   the client calls `take_preview_frame`; and the page posts `POST /api/goto`, **Then**
   `GET /api/activity` holds exactly four entries, in order: `set_target` "An MCP client set
   the target to M42"; `start_imaging_run` "An MCP client started an imaging run on M42" with
   `watch` `/imaging`; `nudge` "An MCP client nudged the telescope"; and `centre` "An MCP
   client centred M42" with `watch` `/imaging`, M42 named by its Messier name (its `id` is
   `NGC 1976`); `seq` 1 to 4, each `at` between the console's times read just before and
   after its call.

---

### User Story 12 - Warnings before a start (Priority: P2)

As an MCP client, I am warned of advisory gaps before a start and can go on anyway.

**Why this priority**: Q21, on US11's starts. **Independent Test**: `mcp/advisory.rs`, new, and
owner approval 5's edit.

**Acceptance Scenarios**:

1. **Given** the imaging kind, no focus record, no finder alignment and no master dark, **When**
   the test calls `start_imaging_run` `{}`, then `{"anyway":true}`, **Then** the first answers
   `started` false with warnings for `imaging_focus`, `line_up` and `darks_flats`, each with
   its step's `unavailable`, and starts nothing; the second starts the run (`slewing`); with no
   kind set the first call starts it, as today.
2. **Given** no target (`PUT /api/session` `{"target":null}`), **When** the test calls
   `start_imaging_run` `{}` with no kind set, then with the imaging kind set and its steps not
   done `{}` and `{"anyway":true}`, each a second after the one before (the move limit),
   **Then** all three refuse with the first's words (today's), and none answers warnings.
3. **Given** the imaging kind with `darks_flats` skipped (`POST /api/setup/steps/darks_flats`
   `{"action":"skip"}`), no focus record, no finder alignment and no master dark, **When** the
   test calls `start_imaging_run` `{}`, **Then** it answers `started` false with warnings for
   `imaging_focus` and `line_up` only, and starts nothing: a skipped step is not warned.

---

### User Story 13 - The pairing prompt keeps the page (Priority: P2)

As the observer, a watch link opened on a device without the console's cookie lands on its own
page.

**Why this priority**: decision 5, for US11's links. **Independent Test**:
`console/pairing_retry.rs`, new.

**Acceptance Scenarios**:

1. **Given** 056's gated console (`crate::support::pairing`'s `gated`, a phone peer, no
   cookie), **When** the test sends `GET /imaging?view=run`, then
   `GET /imaging?view=run&pair_retry=1`, then `POST /pair` with the right token and `next`
   `/imaging?view=run`, then with `next` `//evil.example/`, `http://evil.example/` and
   `/\evil.example` in turn (each form-encoded), then with a wrong token and `next`
   `/imaging?view=run`, and `GET /pair`, **Then** the first answers 401 with a prompt holding
   `<input type="hidden" name="next" value="/imaging?view=run">` and
   `<meta http-equiv="refresh" content="0;url=/imaging?view=run&amp;pair_retry=1">`; the
   second the same `next` and no `http-equiv`; the right-token posts 303 with `Location`
   `/imaging?view=run`, then `/` three times; the wrong-token post 401 with the same hidden
   `next` and no `http-equiv`; and `GET /pair`'s prompt holds neither `name="next"` nor
   `http-equiv`.
2. **Given** 056's gated console and a phone peer whose cookie is wrong (`console_token=NOPE`),
   **When** the test sends `GET /imaging?view=run`, **Then** it answers 401 with a prompt
   holding `<input type="hidden" name="next" value="/imaging?view=run">` and no `http-equiv`.

---

### User Story 14 - The simulator gives the observer's hands to HTTP (Priority: P2)

As the owner at the desk, I turn the finder camera's focuser and the ring screws, and put
covers on and a flat panel up, over HTTP.

**Why this priority**: Q23; without it the guide cannot be walked indoors. **Independent Test**:
`motion/sim_hands.rs`, new.

**Acceptance Scenarios**:

1. **Given** a console without `--simulate`, **When** a test calls each FR-035 route, **Then**
   each answers 404 as `/api/sim/{*rest}` does today (`crates/finder/src/api.rs:660-661`);
   under the sim console each answers.
2. **Given** the sim console, **When** the test sets the finder focuser to 3, reads it, and sets 101,
   **Then** it reads 3, the simulator's own reads 3, and 101 answers 400.
3. **Given** the sim console with Track off, **When** the test turns the ring screws to (1300, 100),
   runs the finder alignment, then turns them to (700, 420), **Then** at each turn the eyepiece's
   true direction moves under 1″ and both axis counts stay; the alignment's centre lies within
   2 px of each pixel, `middle` false then true, then `done`; after a GoTo the eyepiece points where
   the mount does, within 1′.
4. **Given** the light path `{"cover":true}`, **When** the test takes darks, **Then** they pass
   034's dark test without `anyway`; with `{"cover":false,"flat_panel":{"electrons_per_s":20000,
   "colour":[1,1,1]}}` a flats set takes its flats and stops at `needs_darks`, waiting for
   flat darks under the cover; `GET` reads back what was set.

---

### User Story 15 - A power cycle the console sees, and a simulator with no imaging camera or at night (Priority: P2)

As the owner at the desk, I power-cycle the mount and the console asks for a sync, and I start
a simulator with no imaging camera, or at night.

**Why this priority**: Q23's power cycle, and the two starts the desk needs: a rig with no
imaging camera, and night in daylight. **Independent Test**: `motion/sim_power_cycle.rs` and
`cli/sim_flags.rs`, new.

**Acceptance Scenarios**:

1. **Given** the sim console with the visual kind, tonight's first sync and a GoTo to the
   target since, **When** the test power-cycles the mount, **Then** both counts read 0, the
   tube's true direction is unchanged, `first_solve` is not done with "The mount was
   power-cycled: sync again first", and a GoTo is refused with those words, until the next
   live solve is taken as a sync, when `first_solve` is done again.
2. **Given** `finder --simulate --sim-visual` with the imaging kind, and separately `--simulate
   --sim-night`, **When** the test reads `GET /api/imaging`, `GET /api/setup` and
   `GET /api/session`, **Then** the imaging state is `no_camera` and `equipment`'s `missing`
   holds `imaging_camera` (071's status has no `imaging_camera` row at `no_camera`); and the
   `time` has the Sun at least 18° down at the site (±0.1°), at real rate (2 s).
3. **Given** a console without `--simulate`, and the sim console with the visual kind and
   `equipment` done, **When** the test posts `POST /api/sim/mount/power-cycle` to each,
   **Then** the first answers 404 as `/api/sim/{*rest}` does
   (`crates/finder/src/api.rs:662-663`); on the second 071's `mount` row reads `look` (a
   reset) and `equipment` stays done, that row present and not `down` (FR-013).

---

### User Story 16 - The simulator's hands as MCP tools (Priority: P2)

As an MCP client playing the observer, I push the tube, turn either focuser and the ring
screws, set the light path and power-cycle the mount, and walk the guide alone.

**Why this priority**: SC-003's walk, on US14's and US15's routes. **Independent Test**:
`mcp/sim_tools.rs`, new; scenario 2 also needs US9's and US10's tools.

**Acceptance Scenarios**:

1. **Given** a console without `--simulate`, **When** a test lists the tools and calls
   `sim_get_telescope`, **Then** no `sim_` tool is listed and the call answers a JSON-RPC
   error; under the MCP sim console all seven of FR-039 are listed.
2. **Given** the MCP sim console with the eyepiece turned off the middle, **When** an MCP
   client alone walks the visual checklist with the `sim_` tools, FR-027's and FR-045's
   (centre a star with `sim_push_telescope`, turn the screws, `set_aim_point` with
   `get_pointing`'s `frame_id` after the push, read again until the console holds that
   frame's preview, and `start_second_sync`), **Then** `setup_status` reaches `next` null
   with every step done.

### Edge Cases

- **During the hold** a dropped link fails the aid as today, and a reconnection sends the observing
  session's own settings; the hold never writes `session.json`. `auto_now` is absent before any
  star frame, and after an override is the last value the automatic control used.
- **A kept result from a file written before this spec** is kept with `kept.from` null. **A skipped
  step whose evidence arrives** reads done. **Keep or redo with nothing kept**: 409; an unknown
  step or action: 400.
- **A switch with nothing running, or to the same kind**: 200 at once, the same kind keeping its
  time. With several of the four running, the run stops first, saving its stack; a run stopping in
  a focus pause or a put-back can take about 5 s more (054). 057's centring and 058's preview
  frames hold no lease and run on.
- **No site**: `equipment` names it; "tonight" falls back to 12 h. **Push-to only**:
  `improve_goto` hidden; `first_solve` done at tonight's first live solve, noted "Push-to only".
- **A part 071 reads as not up** re-opens `equipment` while it lasts, a later `No solve for …`
  look among them (decision 6); **a part 071 leaves out** reads the words FR-013 gives an
  absent row.
- **A focus reading with Track off** has no altitude, and the record it makes is judged as it is
  (054): `imaging_focus` is done, noted "Read with Track off: judged without its altitude".
- **A watch link opened on another device** from an MCP app: a paired browser that withholds
  its `Strict` cookie meets 056's pairing prompt, which retries the link's own page once; an
  unpaired browser pairs there and lands on that page (decision 5, FR-044).
- **The narrow finder camera** can have the eyepiece's star off its frame, so the screws come first
  (Q10); FR-037 takes any finite pixel. **`--sim-night` with the Sun above −18° for 24 h** starts at
  the next solar lower transit.

## Requirements *(mandatory)*

### Functional Requirements

**The focus aid's hold and the finder camera's overrides** (US1, US2):

- **FR-001**: While the finder camera's focus aid runs with the exposure or gain automatic, the
  console SHALL send the scope node, as fixed, each automatic one at the value the latest star frame
  was made with before the start, or the first after it
  (`crates/scope-link/proto/scope_node/v1/scope_node.proto:60-62`), through the scope link's
  settings, a reconnection included, and not through the observing session's. It SHALL NOT refuse
  to start for automatic settings (`crates/finder/src/finder_focus.rs:350-355` goes) (Q27, owner
  approval 2).
- **FR-002**: However the aid ends, the console SHALL send the observing session's own settings
  again. The observing session's `camera_settings` SHALL NOT change for the hold, and the hold
  SHALL NOT be written to `session.json`, so a console started again sends the session's own
  settings at its first connection; a change by the observer during the aid, of a held setting
  or another, SHALL end it with today's words (`crates/finder/src/finder_focus.rs:553-556`).
- **FR-003**: `set_finder_focus`'s description (`crates/finder/src/mcp/tools.rs:1085`) SHALL drop
  "The finder camera's exposure and gain must be fixed first, on Setup; a change of either ends the
  run." and say "While it runs, the console holds an automatic exposure or gain at the value it
  was using; a change made by the observer ends the run."; its "It moves nothing and changes no
  setting" and the README's at `crates/finder/README.md:195-196` SHALL say "changes no setting of
  the observing session"; `crates/finder/README.md:1434-1439` SHALL read "The aid holds the finder camera's automatic exposure and gain while it runs, then
  returns them to automatic." (owner approval 1).
- **FR-004**: `GET /api/overrides` SHALL answer `{"overrides":[…],"held":…}`, an entry for each of
  `finder_camera.exposure_ms`, `finder_camera.gain` and `finder_camera.sigma` with `value`,
  `recommended` (`"auto"`, `"auto"`, 8, `crates/finder/src/session.rs:323-331`), `override` (a
  fixed exposure or gain; σ other than 8) and, for exposure and gain, `auto_now`, the value of the
  latest star frame made with it automatic, run-only. `held` SHALL be `{"by":"the finder camera's
  focus aid","exposure_ms"?,"gain"?}` while FR-001 holds, else null.
- **FR-005**: `DELETE /api/overrides/{setting}` SHALL set it to its recommended value as
  `PUT /api/session` would and answer FR-004's view, under the same-origin rule. Overrides SHALL be
  kept across nights where `session.json` keeps them today.

**The session kind and the checklist's steps** (US3, US4):

- **FR-006**: The observing session SHALL hold `session_kind`, `visual` or `imaging`, kept with the
  time it was set, and shown in `GET /api/session` and `get_session` only once set (so
  `crates/finder/tests/console/session/edits.rs:53-63` passes unchanged).
- **FR-007**: `PUT /api/setup/kind` `{"kind", "stop"?}` SHALL set it and answer the checklist,
  clearing nothing: model, syncs, site, target, finder focus and aim point stay.
- **FR-010**: `GET /api/setup` SHALL answer `{"setup":{kind?, kind_set_at?, needs_kind, simulated,
  steps, next, counts:{done, of}, resets}}`; each step `{id, state: done|not_done|skipped, reason,
  unavailable, optional?, note?, check?, kept?:{what, from}, missing?, checks?, flats?}`; `next` the
  first step neither done nor skipped, else null; `of` the steps listed that are not optional,
  `done` those of them done. One computation serves the page and MCP. `simulated` is true under
  `--simulate`.
- **FR-011**: The order SHALL be decision 1's: visual `equipment`, `finder_focus`, `first_solve`,
  `improve_goto`, `line_up`; imaging `equipment`, `finder_focus`, `first_solve`, `improve_goto`,
  `imaging_focus`, `line_up`, `darks_flats`, the last optional. `improve_goto` SHALL be hidden
  with push-to only.
- **FR-012**: "Tonight" SHALL be since the last solar upper transit at the site, the instant the
  night's syncs expire at (`crates/finder/src/session.rs:1563-1584`), or the last 12 h without a
  site; the imaging focus step keeps the focus record's own night. Kept results are those from
  before tonight.
- **FR-013**: `equipment` SHALL read 071's status, `finder::status::read(state,
  Viewer::default())`, and its rows by `StatusView::row` (071's FR-005) for the keys `site`,
  `scope_node`, `star_database`, `mount` and, imaging only, `imaging_camera`, and SHALL NOT
  judge the site, the scope node, the field, the mount or the imaging camera again (071's
  § Interplay with 062 and 063). It SHALL be done when the `site` and `star_database` rows
  are `up`, and the `scope_node` row, the `mount` row (unless push-to only is chosen) and,
  imaging only, the `imaging_camera` row are present and not `down`: an absent `mount` row is
  no mount, an absent `imaging_camera` row not ready. It is judged at every read and records
  nothing (decision 6: a later `No solve for …` look re-opens it). `missing` SHALL list
  the keys not met, in that order, and `reason` (and `unavailable`) SHALL be the first one's
  row's `words`, or, for an absent row, the `finder_camera` row's words for `star_database`,
  "No mount answers: 12 V before USB, or choose push-to only" for `mount` and "Turn the
  imaging camera on before INDI starts" for `imaging_camera`. `checks` SHALL list Q8's
  physical steps for the kind. `POST /api/setup/steps/equipment` SHALL take `push_to_only`,
  kept until the `mount` row is `up`, and `with_mount`, which clears it.
- **FR-015**: `first_solve` SHALL be done at a sync in the night's model; with push-to only, at
  tonight's first live solve, noted "Push-to only". Never kept. Unavailable: "No push-to; no GoTo."
- **FR-024**: The kind, the times of tonight's evidence (the aim point's among them: when it was
  tapped, first measured, or set by a centring; an aim reading that refines a measured aim point
  keeps its time, so a kept one refined tonight stays kept, as decision 2's "no slip re-opens"
  needs), skips, redos (a `keep` takes one away), the last *Start setup
  again* and push-to only
  SHALL be kept in `session.json` under one optional key, `setup`, written only while a kind is
  set: with none set, the file SHALL be as at 39ecb772.

**The steps' evidence** (US5, US6):

- **FR-014**: `finder_focus` SHALL be done when a finder camera's focus aid ended `stopped` tonight
  after a reading, or when every live report over 30 s had a live pointing at most 5 s old
  (`crates/finder/src/pushto.rs:200`'s stale rule), noted "Good enough · focus anyway?"; either is
  recorded and holds for the night. Unavailable: "Solves may fail."
- **FR-016**: `imaging_focus` SHALL be done when, tonight, the focus aid (`AidView`'s `verdict`,
  `crates/finder/src/imaging/focus/run.rs:171-173`) or the imaging run's focus check last judged a
  settled reading `good` or `slightly_soft`, or the aid passed through focus tonight (`passed`,
  `crates/finder/src/imaging/focus.rs:306-308`); and kept from the earlier nights' part of the
  record, `kept.from` that part's time. A verdict of `clearly_out` tonight SHALL make it not done,
  a kept one included, with `reason` "Focus judged clearly_out tonight"; `unmeasurable` changes
  nothing. While tonight's part has no altitude (`crates/finder/src/imaging/focus.rs:441-443`;
  Track not `tracking`, 054's FR-009), `note` SHALL read "Read with Track off: judged without its
  altitude". While a region the aid could not put back is in force (054's FR-003), it SHALL be not
  done with the run's refusal (`crates/finder/src/imaging/run/console.rs:395-398`) as `reason`.
  Unavailable: "The imaging run's focus check will pause."
- **FR-017**: `line_up` SHALL be done, visual, at an aim point tapped tonight; imaging, when the
  finder alignment read `done` tonight and an aim point was measured tonight, by an aim reading
  (032) or by 057's centring (`crates/finder/src/session.rs:1777`); either kept. The switch's note
  is "Kept from the eyepiece; the first imaging solve or centring will refine it" and its check "Is
  the star centred in the eyepiece?". Unavailable: "Moves bring the finder camera's centre, not
  the eyepiece's or the sensor's, onto the target."
- **FR-018**: `improve_goto` SHALL be done when the night's model holds a base tilt. After a second
  sync started on this console ends `failed` or `halted` (`crates/finder/src/goto.rs:680-698`), its
  `reason` SHALL read "The second sync failed: <reason>" or "The second sync was halted: <reason>",
  until a base tilt is fitted or another second sync starts. Unavailable: "GoTos land a few
  degrees off before they correct."
- **FR-019**: `darks_flats` SHALL be done when the calibration library holds a master dark matching
  the imaging settings in force by `crates/finder/src/imaging/calibration/library.rs:215-234`'s
  rule, with `flats` present or missing. Unavailable: "Subs stack uncalibrated."
- **FR-025**: `first_solve`, while star frames arrive (071's `finder_camera` row not `down`, its
  FR-007) and no live report over the last 30 s found a live pointing at most 5 s old (FR-014's
  rule turned round; `field.unsolved_s`, `crates/finder/src/session.rs:556`, counts only frames
  of 10 stars or more),
  SHALL name each of the finder camera's overrides in its reason, joined by " · ": "Solves failing · <exposure|gain|σ> is your <value>,
  recommended <recommended>", the recommended exposure or gain given as `auto_now` when known,
  else "automatic", and the exposure's value and recommendation in ms ("1000 ms"); with no
  override it SHALL read "Solves failing" (Q26).

**Skips, kept results, the switch and the resets** (US7, US8):

- **FR-008**: While any of the four lease holders Q14′ names runs, it SHALL answer 409
  `{"error":…,"running":[holder names]}` and change nothing (one holds the imaging camera's
  lease at a time, `crates/finder/src/imaging/mod.rs:844`, so `running` names one); with `stop` true it SHALL stop each
  through its own stop (the run's saves its stack, `crates/finder/src/mcp/tools.rs:1295`; the
  stack's waits for its files, `crates/finder/src/imaging/routes.rs:409`), then set the kind. The
  finder camera's focus aid, a set of darks or flats, 057's centring and 058's preview frames run
  on.
- **FR-009**: Only the step the new optics need SHALL re-open: into imaging, `imaging_focus` counts
  only verdicts at or after the switch and a tapped aim point tonight leaves `line_up` done with FR-017's
  note; into visual, a measured aim point leaves `line_up` done with FR-017's check.
- **FR-020**: `POST /api/setup/steps/{id}` `{"action"}` SHALL take `skip` and `unskip` (tonight)
  and `keep` and `redo` (FR-021). Observing and imaging SHALL stay reachable whatever is skipped
  or not done.
- **FR-021**: The site, the aim point and the focus record SHALL be kept results: done, with `kept:
  {what, from}`, `from` when it was made, until `redo`, after which the step needs tonight's result;
  `keep` undoes a redo. A redone site is met only once set again tonight; until then
  `equipment`'s `missing` holds `site` with the reason "Set the site again on Start".
- **FR-022**: Evidence against a kept result SHALL re-open it with a reason naming the evidence, as
  decision 2 answers; once re-opened, only tonight's result closes the step.
- **FR-023**: `POST /api/setup/reset` SHALL take `{"what":"setup"}`, *Start setup again*: it clears
  skips and redos and judges every step on evidence after it, clearing no result; and
  `{"what":"aim_point"}`, *Forget aim point*: it clears the aim point, the relation's aim readings
  (`crates/finder/src/imaging/relation.rs:531`) and the running Track's pending centring mark
  (`Session::centred`, `crates/finder/src/session.rs:1761-1765`). `resets` SHALL list all four
  with what each clears; `POST /api/model/reset` (`crates/finder/src/api.rs:14-18`) and
  `DELETE /api/aim` stay as they are.
- **FR-026**: With no kind set, no existing route, tool or page view SHALL answer otherwise than at
  39ecb772; every new action SHALL have an HTTP route the page can call. `crates/finder/README.md`
  SHALL gain a `## Setup checklist` section with one sentence for each route: "`GET /api/setup`
  answers the setup checklist: the session kind, each step done, not done or skipped with its
  reason, the next step, the counts and the resets."; "`PUT /api/setup/kind` sets the session
  kind, `visual` or `imaging`, clearing nothing, and answers 409 while an imaging run, the
  stack, the focus aid or the finder alignment runs unless `stop` is true."; "`POST
  /api/setup/steps/{id}` takes `skip`, `unskip`, `keep` or `redo` for a step, and
  `push_to_only` or `with_mount` for `equipment`."; "`POST /api/setup/reset` takes `setup`
  (*Start setup again*: every step judged again, clearing nothing) or `aim_point` (*Forget aim
  point*: the aim point and its aim readings)."; "`GET /api/overrides` lists the finder
  camera's exposure, gain and σ with their recommended values, which of them are overrides,
  and what the focus aid holds."; "`DELETE /api/overrides/{setting}` returns one setting to its
  recommended value."

**MCP and the pairing prompt** (US9 to US13):

- **FR-027**: The console SHALL add `setup_status`, `setup_next_step` and `get_overrides`,
  read-only, answering `GET /api/setup`'s and `GET /api/overrides`'s bodies as
  `structuredContent` (FR-028 for `setup_next_step`).
- **FR-045**: The console SHALL add `set_session_kind` (`kind`, `stop`), `set_setup_step`
  (`step`, `action`), `reset_setup` (`what`: `setup` or `aim_point`), `set_override`
  (`setting`, `value`: a number or `"auto"`), `clear_override` (`setting`), `set_aim_point`
  (`frame_id`, a star frame whose preview the console still holds, such as
  `get_pointing`'s `frame_id`, and `x`, `y`, a pixel of the finder camera's frame, as its
  description SHALL say, since 057's `centre` takes the same arguments for an imaging frame) and
  `start_second_sync`, each passing through to its route (FR-005 to FR-023,
  `PUT /api/session`, `POST /api/aim`, `POST /api/model/second-sync`), answering its body as
  `structuredContent` (`set_override` the observing session, as `PUT /api/session` answers)
  and refusing with its words as an error. `start_second_sync` SHALL pass through
  `limit_move` and `start_motion` as `second_sync` (`crates/finder/src/api.rs:496`,
  `crates/finder/src/api.rs:989-1044`), so 055's FR-008 refuses it while a direct axis move
  runs, and SHALL be written to the call log as the moving tools are
  (`crates/finder/src/api.rs:513-527`).
- **FR-028**: `setup_next_step` SHALL answer `{"next":null}` or `{"next":{step, do, hands, page}}`:
  `step` as `setup_status` gives it; `do` the tools that start its procedure; `hands` true for
  `equipment`, `finder_focus`, `imaging_focus` and `line_up`; `page` FR-029's link to today's view:
  `/setup` (equipment, visual line-up, improve GoTo), `/tools` (finder focus, imaging line-up), `/`
  (first solve), `/imaging` (imaging focus, darks & flats). These are today's paths, not page
  names: A2 moves them when it names the pages Start, Observe, Image, Settings and Tools.
- **FR-029**: `goto_target`, `set_tracking` on, `set_focus_aid` and `set_finder_focus` starting,
  `set_finder_alignment` starting (starting: called with `on` true, a focus check among them),
  `start_imaging_run`, `start_second_sync` and `centre` SHALL add, after a result that is
  neither an error nor `started` false, a text block `Watch: http://<Host><path> · <hint>`,
  `<Host>` the request's own: `/` "the GoTo on the page", "Track on the page", "the second
  sync"; `/imaging` "the imaging run and its stack", "the focus aid", "the centring on the
  imaging camera"; `/tools` "the finder camera's focus aid", "the finder alignment". `nudge`
  SHALL add none. `structuredContent` SHALL NOT change
  (`crates/finder/tests/mcp/motion.rs:43-50` pins it).
- **FR-030**: The server's `instructions` SHALL say: "Everything here can also be done on the
  console's page; you are optional." "When a result carries a Watch link, offer it to the
  observer." "A Watch link opens on the console's own machine and on any device paired with the
  console; a device that is not paired asks for the console token first, then opens it." "To walk setup, call setup_next_step; when hands
  is true, point the observer to its page link; relay warnings and ask before passing anyway."
- **FR-031**: While a kind is set (decision 3), `start_imaging_run` SHALL answer
  `{"started":false,"warnings":[{step, words, unavailable}]}` and start nothing while
  `imaging_focus`, `line_up` or `darks_flats` is `not_done` (a skipped step is the
  observer's answer and is not warned), and `goto_target` and `set_tracking` on
  likewise for `line_up`; each SHALL take `anyway: true` to go on. `start_imaging_run`'s
  description SHALL gain "With a session kind set and a setup step it needs not done, it first
  answers started false with warnings and starts nothing; call it again with anyway true to go
  on." (owner approval 5). `set_stacking`, 059's `subs` among its arguments, is not warned.
- **FR-032**: Hard guards SHALL refuse as today and, where the console can tell one without
  starting (`goto_refusal`; `start_motion`'s "Track is on", "a direct axis move is running" and
  "the mount is already moving", `crates/finder/src/api.rs:1000-1044`), before any warning: when
  one would refuse, no warning is answered, and the start goes on as today and refuses with its
  own words.
- **FR-033**: `GET /api/activity` SHALL answer the last 8 MCP calls that succeeded and changed
  something, oldest first, each `{seq, tool, words, target?, at, watch?}`, run-only, `seq` from 1;
  `words` "An MCP client" (Clarifications, answer 5) and "started an imaging run on <target>", "started a
  GoTo to <target>", "turned Track on|off", "set the target to <target>", "made this a visual|an
  imaging session", "nudged the telescope", "centred <target>" (with `watch` `/imaging`), else
  "used <tool>" (a stop with `on` false, but Track's, and a `set_target` that clears the
  target among them); `<target>` the target's Messier name when it has one, else its `id`,
  as the page and the console's refusals name it (Clarifications). Reads, refusals, a
  warnings answer (`started` false), page actions and `take_preview_frame` SHALL NOT
  appear.
- **FR-034**: `crates/finder/README.md`'s MCP section SHALL list the ten new tools in one
  paragraph after the planets' paragraph (`crates/finder/README.md:229-232`), the last of
  today's tool paragraphs, and just before "### MCP under WSL2" (`crates/finder/README.md:234`;
  `crates/finder/tests/mcp/imaging_align.rs:193-213` reads that order). The public docs SHALL
  count the MCP tools ten more than they do at US10's base, as 071's FR-022 counts its one:
  `README.md`, `docs/architecture.md` twice, `docs/guide/quick-start.md` (adding `the setup
  checklist` to what the tools are for) and `docs/guide/console.md`, whose groups become five
  with `Setup checklist (10)` and the ten; the sim-only tools (FR-039) are not counted
  (decision 7). No test SHALL pin a count.

- **FR-044**: With a console token (056), every pairing prompt the gate answers for a path
  outside `/api/` (056's FR-007: a page or an asset, 401 or 429) SHALL keep the requested path
  and query, `pair_retry=1` taken out, in a hidden form field `next`; and the 401 for a request
  that presents no token, when they are a path on the console itself (FR-044's rule: one
  leading `/`, the next character neither `/` nor `\`, no `\`, every byte visible ASCII) and
  the query holds no `pair_retry=1`, one `<meta http-equiv="refresh">` to the same path and
  query with `pair_retry=1` added, a navigation the prompt starts to its own URL, at most once
  (decision 5). `POST /pair` with the right token SHALL answer 303 with `Location` its form's
  `next` when that is a path on the console itself, else `/` (no open redirect); its wrong-token
  and limited prompts SHALL keep that `next`, with no refresh. A wrong cookie's 401 and every
  429 carry no refresh. `GET /pair`'s prompt and 056's FR-010 (no script) SHALL be unchanged.

**The simulator** (US14 to US16):

- **FR-035**: Only under `--simulate` (`crates/finder/src/api.rs:664`) SHALL the console add `GET`
  and `POST` `/api/sim/finder-focus`, `/api/sim/ring-screws` and `/api/sim/light-path`
  (`POST /api/sim/mount/power-cycle` is FR-038's), with today's same-origin rule and JSON rejections
  (`crates/finder/src/api.rs:797-808`); `/api/sim/telescope` and `/api/sim/focus` stay as they
  are.
- **FR-036**: `/api/sim/finder-focus` SHALL read and set `{"focus_error"}` from −100 to 100
  (`set_finder_focus_error`); `/api/sim/light-path` `cover` and `flat_panel` (`null` or
  `{electrons_per_s, colour}`), keeping the corner light and dust.
- **FR-037**: `/api/sim/ring-screws` SHALL read and set `{"eyepiece_px":{"x","y"}}`, any finite
  pixel: where the eyepiece, and so the imaging camera's centre, lies in the finder camera's frame.
  It SHALL keep the eyepiece's true direction within 1″ and both axis counts, moving only the
  finder camera's view, through `Simulator::turn_ring_screws`, which restores the eyepiece after
  `set_optics`.
- **FR-038**: Only under `--simulate`, with FR-035's rules, SHALL the console add `POST
  /api/sim/mount/power-cycle`: the power cycle SHALL zero both counts, keep the tube, and
  count a reset in the mount's `resets` as the real mount does, through
  `SimMount::power_cycle_reported`, and answer `{"counts":[az, alt]}`, both counts as the
  scope link reads them after it. The README's `### The observer's hands` SHALL describe it
  and FR-040's and FR-041's flags.
- **FR-039**: Under simulation only, the console SHALL list `sim_get_telescope`,
  `sim_push_telescope`, `sim_set_finder_focus`, `sim_set_imaging_focus`, `sim_turn_ring_screws`,
  `sim_set_light_path` and `sim_power_cycle_mount`, each passing through to its route; otherwise
  none is listed or callable. They move nothing by motor and take no `limit_move`. The README's
  `### The observer's hands` SHALL name them and the routes they pass through.
- **FR-040**: `--sim-visual` (requires `--simulate`) SHALL start the simulated scope node with no
  imaging camera.
- **FR-041**: `--sim-night` (requires `--simulate`, conflicts with `--sim-start`) SHALL start the
  virtual clock as decision 4 (a) says, at the saved site, or (40°, −75°) without one.
- **FR-042**: The simulator crate SHALL add only owner approval 3's three items, and
  `crates/finder/README.md` SHALL describe FR-035 to FR-037 in a new `### The observer's
  hands` at the end of `## Simulated night and live stream`, which FR-038 and FR-039 extend.
- **FR-043**: While the session needs a sync after a mount reset (`Session::sync_needed`,
  `crates/finder/src/session.rs:1519`), `first_solve` SHALL be not done with `reason` "The mount
  was power-cycled: sync again first" (`crates/finder/src/session.rs:690`), the words GoTo and
  Track refuse with.

### Key Entities

- **Session kind**, with when it was set; **setup checklist**, the kind's steps in decision 1's
  order with state, reason, what is unavailable and what is kept, the next step, the counts, the
  resets.
- **Setup record**: what the checklist needs that nothing else keeps (the kind's time, tonight's
  evidence times, skips, redos, the last *Start setup again*, push-to only).
- **Kept result**: the site, aim point or focus record from before tonight, with when it was made.
- **Override and recommended value**, for the finder camera's three settings; the **hold**, the
  focus aid's fixing of automatic values, which is no override.
- **Watch link**, **MCP activity** (worded for the banner) and **the observer's hands** (the
  simulator's runtime controls, over HTTP and as sim-only tools).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario has a committed test asserting it; `lint` and `test` pass;
  no existing test or CI file is edited beyond owner approvals 1, 5 and 7 and the new `mod` lines.
- **SC-002**: The finder camera's focus aid runs through a defocus and back on automatic settings
  and leaves them automatic, a console started again among them (US1-S1, US1-S2, US2-S3).
- **SC-003**: The page and MCP read one checklist (US9-S2), and an MCP client alone walks a visual
  night to its end in the simulator (US16-S2).
- **SC-004**: With no kind set, every existing route and tool answers as at 39ecb772 (FR-026).

## Assumptions

- **Earlier features are in place**: every spec in `depends_on_landed`, 060, 067, 068 and 071
  among them; this trio is read at `main` 39ecb772, where 065, 067, 068 and 071 have landed
  (plan.md § Prerequisites); 066, building beside it, has not (plan.md § Risks).
- **D1 is a prerequisite, not a story**: `crates/finder/web/src/components/AimTap.tsx:17-24` calls
  `setLoaded(null)` on every live report while previews come once in about 20 frames, so `onLoad`
  never fires again and a tap returns at `crates/finder/web/src/components/AimTap.tsx:75`. A1 taps
  through `POST /api/aim` and MCP.
- **A2 owns the page**; when it renames pages, FR-028's and FR-029's paths follow and A2 names
  those test edits. A2's draft names A1's state by meaning; its fold binds it to these keys
  (Clarifications).
- **The watch link is a second text block**, so `structuredContent` and exact-result tests stay.
- **The simulator's cover acts on the imaging camera only**, as `LightPath` does
  (`crates/simulator/src/imaging.rs:107-116`); the finder scope's cap is not simulated.
- **Out of scope**: the page (A2); plain words, "Take me to a bright star" and nudge placement (B,
  055); the scope link's protocol; the steering's shares and the imaging camera's settings
  (Clarifications, answer 8); 061's push check; judging any part of the rig, which 071's
  status does.
- **Doc drift**: the plan's "32 tools" is 39 at 21d5354a and 40 with 071;
  `docs/voice/02-tool-contracts.md:24` has the page evaluate `setup_next_step` (Q13: the
  console), and `docs/voice/04-conversation.md:76` says "on the Wi-Fi" where 071's scope node
  row says "check that scope-node is running"; `docs/guide/console.md:91-92` wants a fixed
  exposure.

## Work Graph

```yaml
US1:
  depends_on: []
  concurrent_with: [US13]
  implements: [FR-001, FR-002]
US2:
  depends_on: []
  depends_on_merged: [US1]
  concurrent_with: [US13]
  implements: [FR-003, FR-004, FR-005]
US3:
  depends_on: []
  depends_on_merged: [US2]
  concurrent_with: [US13]
  implements: [FR-006, FR-007, FR-024]
US4:
  depends_on: []
  depends_on_merged: [US3]
  concurrent_with: [US13]
  implements: [FR-010, FR-011, FR-012, FR-013, FR-015]
US5:
  depends_on: []
  depends_on_merged: [US4]
  concurrent_with: [US13]
  implements: [FR-014, FR-018, FR-025]
US6:
  depends_on: []
  depends_on_merged: [US5]
  concurrent_with: [US13]
  implements: [FR-016, FR-017, FR-019]
US7:
  depends_on: []
  depends_on_merged: [US6]
  concurrent_with: [US13]
  implements: [FR-020, FR-021, FR-022]
US8:
  depends_on: []
  depends_on_merged: [US7]
  concurrent_with: [US13, US14]
  implements: [FR-008, FR-009, FR-023, FR-026]
US9:
  depends_on: []
  depends_on_merged: [US8]
  implements: [FR-027, FR-028]
US10:
  depends_on: []
  depends_on_merged: [US9]
  concurrent_with: [US14]
  implements: [FR-034, FR-045]
US11:
  depends_on: []
  depends_on_merged: [US10]
  concurrent_with: [US14]
  implements: [FR-029, FR-030, FR-033]
US12:
  depends_on: []
  depends_on_merged: [US11]
  concurrent_with: [US14]
  implements: [FR-031, FR-032]
US13:
  depends_on: []
  concurrent_with: [US1, US2, US3, US4, US5, US6, US7, US8]
  implements: [FR-044]
US14:
  depends_on: []
  depends_on_merged: [US5]
  concurrent_with: [US8, US10, US11, US12]
  implements: [FR-035, FR-036, FR-037, FR-042]
US15:
  depends_on: []
  depends_on_merged: [US14, US12]
  implements: [FR-038, FR-040, FR-041, FR-043]
US16:
  depends_on: []
  depends_on_merged: [US15]
  implements: [FR-039]
```

Sixteen stories, 14 deep and 3 wide: each merged on the one before (`depends_on_merged`) but
US13, merged on none, US14, merged on US5, and US15, merged on US14 and US12 (decision 8);
plain `depends_on` would order them without putting the earlier code in the later story's
base. `concurrent_with` names the stories that write a file US13 or US14 writes without
either waiting on the other, the two writing apart in it (plan.md § Refinement Record).
The house's size line: 1.35 times a probe's diff must stay under 60 % of 65,536 B, so a probe
story under 29,127 B. Sizes in probe bytes: US4 and US12 to US16 by probe round 2 on 071's
probe code, each of US12 to US16 the measure of its own files and tests in the round's builds
of the then US12 and US13, a part read where a scenario was added after it; the rest by
probe round 1's per-file measures (US10's docs from 071's probe of the same four files; plan.md
§ Plan traps 2): US1 the hold, about 25.6 KB; US2 the overrides, 19 KB; US3 the kind, 15.5 KB;
US4 the steps, 19.5 KB measured, about 20.5 KB with US4-S5; US5 the live evidence, 24.5 KB;
US6 tonight's evidence, 25.7 KB, the closest to the line; US7 skip, keep and redo, 22 KB; US8
the switch and resets, 21 KB; US9 the read tools, 16.5 KB; US10 the acting tools and the
public docs' counts, 25 KB; US11 links, instructions and activity, 21 KB; US12 the warnings,
18.5 KB measured, about 19 KB with US12-S3; US13 the pairing retry, 10.6 KB, about 11 KB with
US13-S2; US14 the hands over HTTP, 16.5 KB; US15 the power cycle and the two starts, 21.5 KB,
about 22.5 KB with US15-S3; US16 the sim-only tools, 12.5 KB. Why each follows what it does:
US2 reads US1's hold and calls its focus rig; US3 keeps the kind beside US1's hold in
`session.rs` and merges its routes after US2's; US4 lists steps on US3's record; US5 and US6
judge US4's steps; US7 acts on their evidence and kept results; US8 switches and resets what
US7 keeps; US9 reads US8's whole checklist; US10's tools call the route cores US2 to US8
write; US11 links and logs US10's starts with US9's console; US12 warns before US11's starts
and calls its test helpers; US13's prompt serves US11's links but calls no code of this
spec, so it follows none: its `mod` line in `console/main.rs` lies apart from US1's to US8's;
US14 calls US5's motion sim console and follows only US5: its routes sit in `api.rs`'s
`--simulate` block, apart from US10's to US12's lines there, and its README section at the
end of `## Simulated night and live stream`, apart from US8's section and US10's paragraph;
US15 adds its route and its README sentences beside US14's, and its `api.rs` and `setup.rs`
lines beside US12's and US5's to US8's, so it follows both US14 and US12; US16's tools call
US14's and US15's route cores, and its walk US9's and US10's tools. A `main` between US2 and
US3 runs the finder camera's focus aid on automatic settings and lists the overrides, with no
session kind; between US4 and US5 it lists each kind's steps with only `equipment` and
`first_solve` judged; between US8 and US9 the whole checklist works over HTTP, with no MCP
tools; between US10 and US11 an MCP client walks the checklist, with no watch links or
warnings; with US1 to US13 landed and not US14, everything works but the simulator's hands.
US13 changes only the pairing prompt, and US14 only adds routes under `--simulate`, so
whichever `main` either lands on works as above.
