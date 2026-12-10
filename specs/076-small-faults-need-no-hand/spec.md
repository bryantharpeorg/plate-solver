---
state: draft
depends_on_landed: ["013-live-finder", "014-goto", "017-console-stop-confirm", "027-finder-tests-by-system", "028-finder-tests-do-less", "032-imaging-solve-and-aim-point", "039-mount-replies-in-step", "050-tools-page-aligns-finder-camera", "056-console-opens-to-a-paired-phone", "060-goto-and-track-follow-a-planet", "062-console-keeps-a-setup-checklist", "071-console-reports-every-component", "072-console-tracks-here-and-serves-the-stack", "073-faults-stop-safely-and-say-so", "074-track-holds-the-imaging-camera-centre", "075-focus-knows-tonights-optics"]
---
# Drafted 2026-12-09 by the plate-solver operator seat's spec agent at the owner's ask ("E
# now, without the dark check"), as spec E of the seat's triage of the field night of
# 2026-12-07, which the owner agreed on 2026-12-08 (order A, B, C, E, D, then 064), from the
# field night's report (N4, N7, N8, N12, N14) and the tracking research's note on the motor
# firmware (R5). Against `main` at 22ffaf28 (073 landed; 074's US7 landed and its US1 to US6
# building; 075 drafted and answered): every `path:line` here was read at 22ffaf28. Nothing
# was built or run: there is no probe build (the owner, 2026-12-04); the field night's
# previews and numbers were read and measured (Clarifications). 074 and 075 write files this
# spec writes (plan.md § Where 076 meets 073, 074 and 075), so it builds after both land and
# the seat re-anchors on them. Deferred: the dark check (triage § E item 7, the offset-frame
# rule decided on the field night) waits on one offset frame from the imaging camera and
# joins a later spec. The owner decisions below carry the seat's recommendations and are open
# until the flip ask.

# Feature Specification: Small Faults Need No Hand

**Feature Branch**: `076-small-faults-need-no-hand`

**Created**: 2026-12-09

**Status**: Draft

**Input**: The field night of 2026-12-07 (report N4, N7, N8, N12, N14) and the seat's triage
§ E: five small, separate fixes, each making the console say or do the right thing without
the observer's hand. The finder camera's automatic gain backs off a washed-out frame; a
failed imaging solve keeps the imaging solver's own log where it can be read; Stop always
says whether the scope node acknowledged it; the finder alignment's exposure keeps stars
round with Track off, and says so when an asked exposure will trail; and firmware 2.09 no
longer draws a warning that asks for an update that does not exist.

## Clarifications

### Session 2026-12-09 (the field night and the code)

**N4 and N7: automatic gain ran the finder camera white.**

- Q: What happened? → A: On a sparse field the finder camera's stars fell, and once the
  finder camera's focus aid stopped holding its values, automatic control raised the gain to
  the camera's top, 100, at its 1000 ms cap and stayed there. The finder camera's preview
  was white (every pixel 255 of 255), the scope node found no stars and nothing solved until
  the observer fixed gain 50 by hand; at gain 50 and 1000 ms 58 to 69 stars solved at once,
  and the preview's pixels read 40 to 42 between its 10th and 90th percentiles. The
  overrides then stayed set for the rest of the night, since clearing them would bring the
  white frame back. The previews are the node's own, box-averaged and not stretched
  (`crates/scope-node/src/preview.rs:21-22`), so their levels are the frame's.
- Q: Why does today's control do that? → A: `Controller::next`
  (`crates/scope-node/src/exposure.rs:23-42`) reads only the star count: under 25 stars it
  raises the exposure to its cap and then the gain (`crates/scope-node/src/exposure.rs:30-35`),
  and nothing reads how bright the frame is. A white frame has no stars, so the gain goes to
  the top and holds there. The node builds a new controller every frame and keeps only the
  last answer (`crates/scope-node/src/service.rs:327-336`). The frame's samples are 8-bit
  (`crates/scope-node/src/camera.rs:15-25`); an INDI finder camera's 16-bit sample keeps its
  high byte (`crates/scope-node/src/indi_finder.rs:100-107`), so 255 is full.
- Q: Did the stars fall under automatic control? → A: They began to fall while the finder
  camera's focus aid held exposure 1000 ms and gain 80 fixed (its hold is sent to the node as
  fixed values, `crates/finder/src/finder_focus.rs:327-330`); the white frame at gain 100
  came after the aid ended. A held or overridden value stays as it is (D1), so this spec
  fixes the automatic part.
- Q: Does a bright frame happen on the desk? → A: The simulator draws its background at 8
  levels times exposure times gain over 200 ms (`crates/simulator/src/render.rs:90-94`), so
  a sparse simulated field at a frame interval of 300 ms or more can reach a white frame by
  the same climb. Every landed test that runs automatic control settles before that
  (plan.md § Shapes that existing tests pin).

**N14: the finder alignment's frames trailed.**

- Q: What does the finder alignment expose today? → A: 500 ms unless the request names
  `exposure_ms` (`ALIGN_EXPOSURE_MS`, `crates/finder/src/imaging/align.rs:28`;
  `crates/finder/src/imaging/align.rs:198`), checked only against the camera's range
  (`crates/finder/src/imaging/align.rs:239-250`), and always with Track off
  (`crates/finder/src/imaging/align.rs:41`, `crates/finder/src/imaging/align.rs:215`). The
  page asks with `{}` (`crates/finder/web/src/api.ts:551-559`), so it takes 500 ms. On the
  field night the plan asked 2000 ms: at the imaging scale of 0.5474″ a pixel and M45's
  declination the sky drifts about 50 sensor pixels in 2 s, and 12 frames in a row did not
  solve (`the imaging solver found too few stars in the imaging frame`). At 500 ms (about
  12.5 px) the frames solved within seconds and the alignment was done. Nothing told the
  caller that the frames trailed.
- Q: Where does the trail stop solving? → A: The field night: 12.5 sensor pixels solved, 50
  did not. 050's measurement with ASTAP (050 decision 3, in the 2 × 2 copy ASTAP solves): 14
  sensor pixels solved at 0.55 times the on-target time, 30 at 1.54 times, 60 failed. The
  default's own trail at the celestial equator at 0.5474″ a pixel is 13.7 sensor pixels.
  This spec keeps a limit of 16 sensor pixels (D2): 638 ms at M45's declination at that
  scale, 582 ms at the equator.

**N12 follow-on: the imaging solver's log was deleted.**

- Q: Where does ASTAP's output go today? → A: Each call runs ASTAP in a work folder, with its
  standard output and error output written to files there
  (`crates/finder/src/imaging/astap.rs:233-234`); it reads the `.ini` and the standard output
  (`crates/finder/src/imaging/astap.rs:275-276`; the error output is never read) and removes
  the folder whatever happened (`crates/finder/src/imaging/astap.rs:190`, 032 decision 18).
  The solve sidecar keeps the reason, the console's words and the `.ini`'s error detail
  (`crates/finder/src/imaging/solving.rs:303-308`). On the field night it held only `No
  solution found!`; the diagnosis needed ASTAP run again by hand on copies of the frames
  (it found 6 to 37 stars where an earlier night's frame of the same camera gave 147).
- Q: What does the MCP tool say? → A: `solve_imaging_frame` answers a failure with the
  solve's error words alone (`crates/finder/src/mcp/tools.rs:1239-1241`), and a client with
  no shell on the scope's computer cannot read the imaging folder.

**N8: Stop's reply and its description.**

- Q: What do they say? → A: The MCP descriptions of `stop` and `stop_all`
  (`crates/finder/src/mcp/tools.rs:878`, `crates/finder/src/mcp/tools.rs:888`) say "A reply
  with acknowledged: false means the scope node did not answer and the mount may still be
  moving; call it again." The reply (`crates/finder/src/api.rs:1516-1520`) is
  `{"stopped":true}` when the scope node answered or there is no scope link, and
  `{"stopped":true,"acknowledged":false}` otherwise: `acknowledged` appears only when false
  (017 decision 1 and FR-004, chosen so five pinned assertions would not change). On the field
  night a caller whose retry rule read `acknowledged` found no such field in any reply.

**R5: the motor firmware warning.**

- Q: Where is it made and shown? → A: Made at
  `crates/scope-node/src/mount/skywatcher/protocol.rs:464-469` for every firmware below 3.39;
  shown only as the scope node's journal line `mount warning: <text>` at each connect
  (`crates/scope-node/src/mount/skywatcher/mount_link.rs:224-226`,
  `crates/scope-node/README.md:262`). The status's Mount row shows the firmware alone
  (`crates/finder/src/status.rs:537-538`), and so do `get_status`, which reads the same rows,
  and the page's mount section (`crates/finder/web/src/components/MountSection.tsx:35`). On
  the field night it appeared at each of three connects.
- Q: Why is it wrong for 2.09? → A: Firmware 2.09 is the newest Sky-Watcher lists for its
  Skyliner GoTo Dobsonian mounts; every 3.x version is for other boards. The 3.39 figure
  rests on one third-party project's README
  (`docs/research/2026-10-21-synscan-mount-control.md:112`). Rate changes did take effect on
  2.09 on the field nights; whether small continuous ones are smooth is untested. So
  "update" is wrong advice at every connect.

**Out of scope.** The dark check (deferred, see the header). The keep-out arc (triage § D),
the seat's page fixes (§ F), the hardware (§ G) and § H. Everything 073, 074 or 075 covers:
Track's faults and restart (073), Track's aim point, dead zone and trim (074), focus records
and the optics reset (075).

## Owner decisions

Five decisions, each with the seat's recommendation first. Everything else above is the
seat's reading or a clear case it decided.

1. **D1: what washed out means, and what automatic control does about it** (US1; FR-001 to
   FR-004). (a) **A frame whose median sample is 192 or more of 255 is washed out; automatic
   control halves the gain (the exposure once the gain is fixed or at its least) whatever the
   star count, and does not raise that control above the halved value for 10 minutes; a value
   the console fixed, an observer's override or the finder camera's focus aid's hold, is never
   moved.** (b) The same halving with no 10-minute ceiling. (c) A gentler step: the gain
   times 0.8 a frame, with the same ceiling. **Recommendation: (a).** On the field night's
   numbers the halving goes from the white frame at gain 100 to gain 50, the value that solved
   58 to 69 stars, in one frame. Without the ceiling (b), a sparse field where the stars stay
   under 25 at any gain climbs straight back: from gain 50 with 5 stars today's step is (30/5)
   to the power 0.7, 3.5 times, so the gain returns to 100 and the next frame is white again,
   every other frame. (c) takes four frames to get from 100 to 50. The ceiling's 10 minutes
   let a darkening sky earn more gain later at the cost of at most one white frame each time.
   Overrides stay as they are: "auto never changes an override" (013 FR-015's second
   sentence, kept).
2. **D2: how the finder alignment keeps its stars round** (US4; FR-014 to FR-017). (a)
   **Keep 500 ms as the default, shortened to the trail limit when that is shorter: the
   exposure in which the sky moves 16 sensor pixels at the imaging scale and the declination
   of the finder camera's latest live solve, with Track off. An asked exposure longer than
   the limit starts as asked, and `align` carries `trail_px` and a `warning` naming the
   limit.** (b) Refuse an asked exposure over the limit (400, with the limit in the words).
   (c) Take the limit in place of a longer ask, with the same warning. (d) Run the alignment
   with Track holding. **Recommendation: (a).** The default already worked on the field night
   (it is 500 ms since 050; the 2 s came from the plan's ask), so the gap is a long ask taken
   without a word. (b) and (c) refuse or rewrite a request a caller made on purpose, and each
   breaks the meaning of `stop_aborts_a_long_exposure_before_it_finishes`
   (`crates/finder/tests/console/imaging_align_stop.rs:74-93`), whose 60 s exposure is how it
   proves that Stop aborts rather than waits. (d) is unsafe while the observer turns the
   finder camera's ring screws: Track would read the finder camera's moving view as a push and
   follow it (038), which is why 050 refuses Track on, and 074 changes how Track applies a
   measured aim point. The limit's 16 pixels: (a') 16, (b') 30 (050's slowest solve).
   **Recommendation: (a')**, a margin under 050's 30 that still clears the default's own 13.7
   at the equator.
3. **D3: where the imaging solver's log is kept, for how long, and how it is reached** (US2;
   FR-006 to FR-010). (a) **Beside the frame, as `frames/<UTC date>/<id>.solve.log`, for every
   solve that ends without a solve after ASTAP ran: ASTAP's standard output, error output and
   `.ini`. A later solve of that frame that solves removes it; the console never removes one
   otherwise, also not where it removes the frame. The solve's view and sidecar name it as
   `log`; MCP `solve_imaging_frame`'s failure adds its path and its last 50 lines.** (b) As
   (a), plus a route that serves the latest log and a link on the Imaging page (a page story).
   (c) The last 20 logs in a folder of their own. **Recommendation: (a).** It answers the field
   night's need where it arose (an MCP client with no shell), needs no route or page, and the
   logs are a few kilobytes each; the finder alignment, which deletes its earlier frames, keeps
   their logs, which record why its frames did not solve.
4. **D4: Stop's reply always carries `acknowledged`** (US3; FR-011 to FR-013). (a) **Yes:
   `{"stopped":true,"acknowledged":true}` when the scope node answered or there is no scope
   link, `{"stopped":true,"acknowledged":false}` otherwise (unchanged), from `POST /api/stop`,
   MCP `stop` and `stop_all`; the descriptions say what both values mean.** (b) Keep the reply
   and reword the descriptions to say an answered stop has no `acknowledged` key.
   **Recommendation: (a).** A field a caller can read every time is the rule the field night's
   plan needed. Test impact: owner approval 1, 15 places in 7 test files pin today's reply; (b)
   changes none. This reverses 017 decision 1, which was chosen to spare those pins.
5. **D5: the firmware note** (US5; FR-018 to FR-020). (a) **Firmware 2.09 draws no warning
   and one note, journalled as `mount info: motor firmware 2.09 is the newest for the Skyliner
   GoTo Dobsonian board: no update is needed`; every other firmware keeps today's words.** (b)
   Every 2.x firmware draws the note. (c) Drop the 3.39 warning for every firmware.
   **Recommendation: (a).** 2.09 is the one version the research found to be a board's newest;
   other 2.x boards are unknown, and the warning's basis is weak but not disproved for them.

The Sol-only list (plan.md § Builders) is the owner's call too.

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. One approval
edits existing tests, keeping every check's meaning. No golden, recorded fixture,
`scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or
`Cargo.lock` changes, no crate is added and no proto changes. No MCP tool changes its
arguments; the descriptions of `stop` and `stop_all` change (US3). Line cites are at
22ffaf28.

1. **Stop's acknowledged reply says so** (US3, D4): every place a landed test pins the
   acknowledged reply as `{"stopped":true}`, 15 places in 7 files. As JSON, from
   `json!({"stopped":true})` (or `{"stopped": true}`) to
   `json!({"stopped":true,"acknowledged":true})`:
   `crates/finder/tests/motion/stop/motion_ends.rs:127` (`release_and_rest`),
   `crates/finder/tests/motion/stop/retry.rs:379`
   (`stop_answers_while_goto_holds_the_motion_lock_waiting_on_state`),
   `crates/finder/tests/mcp/motion.rs:455` (`stops_are_listed_and_succeed_without_a_mount`),
   `crates/finder/tests/mcp/motion.rs:500`
   (`call_log_has_exactly_two_lines_in_order_and_refusals_have_reasons`),
   `crates/finder/tests/mcp/axis_moves.rs:473`, `crates/finder/tests/mcp/tracking.rs:308`,
   and `crates/finder/tests/console/pairing.rs:51`, `crates/finder/tests/console/pairing.rs:230`
   and `crates/finder/tests/console/pairing.rs:266`. As bytes, from `r#"{"stopped":true}"#` to
   `r#"{"acknowledged":true,"stopped":true}"#`:
   `crates/finder/tests/motion/stop/motion_ends.rs:336`,
   `crates/finder/tests/motion/stop/retry.rs:65` (`exact_stop`) and
   `crates/finder/tests/motion/stop/retry.rs:193`
   (`no_scope_link_keeps_the_exact_reply_without_advancing_time`): serde_json writes an
   object's keys in sorted order in this workspace (`Cargo.lock`'s serde_json has no
   `indexmap`), as the unanswered reply's bytes `{"acknowledged":false,"stopped":true}` show
   today. In the MCP call log's text, from `{\"stopped\":true}` to
   `{\"acknowledged\":true,\"stopped\":true}`: `crates/finder/tests/mcp/motion.rs:504`,
   `crates/finder/tests/mcp/pairing.rs:147` and `crates/finder/tests/mcp/pairing.rs:181`.
   Every other check in those tests is kept, and each test keeps its name: "the exact
   acknowledged body" and "the exact reply" are now the explicit ones. Why: D4.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every scenario runs in `cargo nextest run`. No scenario needs
  hardware or a network.
- **The controller** (US1): `scope_node::exposure::Controller::new(&info, 1000.0)` where
  `info` is the camera description with exposure 1 to 1000 ms and gain 1 to 100
  (`CameraInfo { exposure_min_ms: 1.0, exposure_max_ms: 1000.0, gain_min: 1.0, gain_max:
  100.0, ..CameraInfo::default() }`), beside fresh ceilings `scope_node::exposure::Ceilings::default()`
  (US1's), asked as `ceilings.next(&controller, reading, &settings)` with a `Reading` of the
  frame's exposure in ms, its gain, its star count, its background (0 to 255) and its end in
  seconds on the node's clock (`at_s`), which answers the next frame's exposure and gain.
  **Automatic** is `Settings::default()`; **a fixed gain G** is `Settings { gain: Some(G),
  ..Settings::default() }`, and a fixed exposure likewise. A later call in a scenario uses the
  same ceilings as the earlier ones.
- **The node rig** (US1): `NodeService::with_controls` with a frame interval of 1 s
  (`NodeControls::set_frame_interval`) over **the fake finder camera**, written in the test:
  it implements `scope_node::Camera` with the controller's `info`, keeps the exposure and gain
  of the last settings applied (1000 ms for an exposure and 100 for a gain that the settings
  leave automatic, `None`), and answers
  each frame 64 × 48 with every sample equal to the next value of a list it is given (the
  last repeating), taken at those exposure and gain, its `end_s` 1 s after the frame before on
  the node's clock. The node's settings are automatic. Star frames are read from `frames` over
  the in-memory transport as `crates/scope-node/tests/indi_finder_node.rs:373-408` reads them,
  in paused time.
- **The stub adapter** (US2): the stub program of
  `crates/finder/tests/console/imaging_astap.rs:62-80`, copied into the test, with the files
  `code`, `reply.ini` and `reply.stdout` beside it in a scratch folder, and
  `AstapSolver::new(AstapConfig { program, database_name: "d50", database_dir: None,
  work_dir: <scratch>/work })`; the frame `frame.fits` (64 × 48) written in the scratch folder
  as `crates/finder/tests/console/imaging_astap.rs:178-221` writes its test frame, and solved
  with `SolveHint::whole_sky()`. **The failed reply**: `code` 1, `reply.ini` the lines
  `PLTSOLVD=F` and `CMDLINE=astap_cli -f frame.fits`, and `reply.stdout` the lines `6 stars,
  4 quads selected` and `No solution found!`. **The solved reply**: `code` 0 and worked
  answer B (`crates/finder/tests/console/imaging_astap.rs:44-59`) as `reply.ini`. The adapter
  runs in real time, as `imaging_astap.rs` runs it.
- **The solve rig** (US2): the console of `crates/finder/tests/console/imaging_solve.rs:51-128`,
  built in the test with an imaging folder in a scratch folder and **the logging solver**,
  written in the test: its first solve writes the text `6 stars, 4 quads selected` beside the
  frame, at the frame's path with `.fits` replaced by `.solve.log`, and answers
  `SolveError::NotSolved` with the detail `No solution found!`; every later solve answers
  worked answer B (`crates/finder/tests/console/imaging_solve.rs:597-610`). **The silent
  solver** answers `SolveError::NotSolved` with that detail and writes nothing. **A saved
  frame** is `POST /api/imaging/frame` read until `frame.state` is `saved`; its first one is
  `frames/2026-01-16/000001.fits`, as in that rig. Reads are of `GET /api/imaging`; MCP tools
  are called on `crate::support::mcp::app(state.clone(), "127.0.0.1")` with the rig's own
  `AppState`.
- **The stop rig** (US3): `crate::support::stop::Rig::new()`
  (`crates/finder/tests/support/stop.rs:258-390`), its gate answering every stop
  (`rig.gate.set(Mode::Pass)`) or none (`Mode::HoldAll`); **a console with no scope link** is
  `crate::support::stop::app(crate::support::stop::state())`. Stop is `POST /api/stop` with no
  body; MCP calls go through `crate::support::stop::rpc` to the same app.
- **The alignment rig** (US4): `super::imaging_align::rig((700.0, 420.0), Setup { focal_mm:
  Some(F), ..Setup::default() })` and `super::imaging_align::ready`
  (`crates/finder/tests/console/imaging_align.rs:48-110`,
  `crates/finder/tests/console/imaging_align.rs:132-144`): the simulator's imaging camera with
  19.12 µm pixels, so **the scale** at a focal length F mm is 206264.806 × 0.01912 / F
  arcseconds a sensor pixel (2.19099 at 1800, 0.197189 at 20000). **The declination** is the
  session's `pointing.dec_deg` read from `GET /api/session` just before the start. Starts are
  `POST /api/imaging/align`.
- **The emulator** (US5): `SkyWatcher::connect` over the Sky-Watcher emulator with
  `EmulatorConfig { firmware: [major, minor, board], ..Default::default() }`, as
  `crates/scope-node/tests/skywatcher.rs:27-34` connects it, in paused time.
- **Oracles.** The field night's numbers and the spec's literal values (192, 600 s, 16 px,
  15.041″ a second, 50 lines); the stub's own replies and the logging solver's own text;
  arithmetic on the rig's optics; the emulator's firmware; README text. No expected value
  comes from the code under test. Nothing in this spec draws on the page, so no scenario
  needs night mode.

### User Story 1 - The finder camera's automatic gain backs off a washed-out frame (Priority: P1)

As the observer, I want automatic control to turn the finder camera's gain down when the
frame goes white, and not to drive it straight back up, so the console keeps solving without
my overrides.

**Why this priority**: N4 and N7: a white finder camera frame stopped every solve until the
observer fixed the gain by hand, and the overrides then stayed set all night.

**Independent Test**: `crates/scope-node/tests/auto_washout.rs`, new, under `cargo nextest
run` (`--test auto_washout`).

**Acceptance Scenarios**:

1. **Given** the controller, automatic, at 1000 ms and gain 100, **When** `next` reads 0
   stars and background 255 at 0 s, **Then** it answers 1000 ms and gain 50.
2. **Given** the controller after US1-S1's call, **When** `next` reads 1000 ms, gain 50, 0
   stars and background 7 at 1 s, at 300 s and at 599 s, then the same at 600 s, **Then** the
   first three answers are each 1000 ms and gain 50, and the answer at 600 s is 1000 ms and
   gain 100.
3. **Given** the controller, automatic, at 1000 ms and gain 25, **When** `next` reads 0 stars
   at 0 s with background 191, and on fresh ceilings the same with background 192, **Then** the
   first answer is 1000 ms and gain 100 and the second 1000 ms and gain 12.5.
4. **Given** the controller with a fixed gain 100 and the exposure automatic, **When** `next`
   reads 1000 ms, 0 stars and background 255 at 0 s, then 500 ms, 0 stars and background 7
   at 10 s, **Then** the first answer is 500 ms and gain 100 and the second 500 ms and gain
   100.
5. **Given** the controller with a fixed exposure 1000 ms and a fixed gain 100, **When**
   `next` reads 1000 ms, gain 100, 0 stars and background 255 at 0 s, **Then** it answers
   1000 ms and gain 100.
6. **Given** the controller, automatic, at 1000 ms and gain 1 (the camera's least), **When**
   `next` reads 0 stars and background 255 at 0 s, **Then** it answers 500 ms and gain 1.
7. **Given** the controller, automatic, at 1000 ms and gain 50, **When** `next` reads 60
   stars and background 100 at 0 s, **Then** it answers 1000 ms and a gain within 1e-9 of 50
   × 0.5 to the power 0.7 (today's step for 60 stars).
8. **Given** the node rig with the fake finder camera's samples 255, 255 and then 7, **When**
   a committed test reads four star frames, **Then** their exposures and gains are 1000 ms
   and 100, 1000 ms and 50, 1000 ms and 25, and 1000 ms and 25, and none has a centroid.
9. **Given** `crates/scope-node/README.md`, **When** a committed test reads it, **Then** it
   holds the texts `A frame whose median sample is 192 or more is washed out` and `does not
   raise it above that for 10 minutes`.

---

### User Story 2 - A failed imaging solve keeps the imaging solver's log (Priority: P2)

As the observer, I want the imaging solver's own words kept when an imaging solve fails, and
handed to me through the MCP, so I can see why without running it again by hand.

**Why this priority**: N12: the console deleted ASTAP's output, and the diagnosis needed a
second run by hand on copies of the frames.

**Independent Test**: `crates/finder/tests/console/imaging_solve_log.rs`, new, under `cargo
nextest run` (`--test console imaging_solve_log`).

**Acceptance Scenarios**:

1. **Given** the stub adapter with the failed reply, **When** a committed test solves
   `frame.fits`, **Then** the answer is `SolveError::NotSolved` with the detail `No solution
   found!`, the file `frame.solve.log` beside the frame reads exactly `standard output:`, `6
   stars, 4 quads selected`, `No solution found!`, `error output:`, `(none)`, `frame.ini:`,
   `PLTSOLVD=F`, `CMDLINE=astap_cli -f frame.fits`, one line each in that order, and the work
   folder holds no entry.
2. **Given** the stub adapter whose program is the sleeper of
   `crates/finder/tests/console/imaging_astap.rs:83`, with every limit 500 ms
   (`AstapSolver::with_limits`), **When** a committed test solves `frame.fits`, **Then** the
   answer is `SolveError::TimedOut`, the file `frame.solve.log` beside the frame reads exactly
   `standard output:`, `(none)`, `error output:`, `(none)`, `frame.ini:`, `(none)`, one line
   each, and the work folder holds no entry.
3. **Given** the stub adapter after US2-S1's solve, with the solved reply in place of the
   failed one, **When** a committed test solves `frame.fits` again, **Then** the answer is an
   imaging solve and `frame.solve.log` no longer exists.
4. **Given** the solve rig with the logging solver and a saved frame, **When** a committed
   test posts `POST /api/imaging/solve` and reads until `solve.state` is `failed`, **Then**
   `solve.log` is `frames/2026-01-16/000001.solve.log`, the file at that path under the
   imaging folder holds `6 stars, 4 quads selected`, and the sidecar
   `frames/2026-01-16/000001.solve.json` holds the key `log` with that same path.
5. **Given** the solve rig after US2-S4, **When** a committed test takes a second saved
   frame and solves it, reading until `solve.state` is `solved`, **Then** that `solve` has no
   key `log` and its sidecar has no key `log`.
6. **Given** the solve rig with the logging solver and a saved frame, **When** a committed
   test calls the MCP tool `solve_imaging_frame` with no arguments, **Then** the result has
   `isError` true and its text holds, in this order, `the imaging solver found no solution`,
   `the imaging solver's log: frames/2026-01-16/000001.solve.log` and `6 stars, 4 quads
   selected`.
7. **Given** the solve rig with the silent solver and a saved frame, **When** a committed test
   solves it by the route, then calls `solve_imaging_frame` on a second saved frame, **Then**
   the route's failed `solve` has no key `log`, and the MCP result has `isError` true with the
   text exactly `the imaging solver found no solution`.
8. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds
   the texts `<id>.solve.log`, `never removes a solve log` and `the imaging solver's log:`.

---

### User Story 3 - Stop always says whether the scope node acknowledged it (Priority: P2)

As an MCP client or the page, I want every Stop reply to say `acknowledged` true or false, so
my rule "call it again until acknowledged" can be applied to every reply.

**Why this priority**: N8: the field night's retry rule found no `acknowledged` field in any
reply, because the field appears only when false.

**Independent Test**: `crates/finder/tests/motion/stop/reply.rs`, new, under `cargo nextest
run` (`--test motion stop::reply`); and the edits of owner approval 1.

**Acceptance Scenarios**:

1. **Given** the stop rig with the gate answering every stop, **When** a committed test sends
   Stop, **Then** the answer is 200 with a body equal to the JSON
   `{"stopped":true,"acknowledged":true}`.
2. **Given** the stop rig with the gate answering every stop, **When** a committed test calls
   the MCP tools `stop` and then `stop_all` with no arguments, **Then** neither result has
   `isError` true, and each `structuredContent` equals `{"stopped":true,"acknowledged":true}`.
3. **Given** a console with no scope link, **When** a committed test sends Stop, **Then** the
   answer is 200 with a body equal to `{"stopped":true,"acknowledged":true}`.
4. **Given** the stop rig with the gate answering no stop, **When** a committed test sends
   Stop, **Then** the answer is 200 with a body equal to
   `{"stopped":true,"acknowledged":false}`.
5. **Given** a console with no scope link, **When** a committed test lists the MCP tools,
   **Then** the descriptions of `stop` and `stop_all` each hold `acknowledged: true`,
   `acknowledged: false` and `may still be moving`.
6. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds
   `` `{"stopped":true,"acknowledged":true}` `` and `` `{"stopped":true,"acknowledged":false}` ``
   and does not hold `` `{"stopped":true}` ``.

---

### User Story 4 - The finder alignment keeps stars round, and says when an ask will trail (Priority: P2)

As the observer, I want the finder alignment to expose short enough for round stars at my
imaging scale with Track off, and to tell me when an exposure I ask for will trail them, so
its frames solve.

**Why this priority**: N14: 2 s frames trailed about 50 px and 12 in a row did not solve,
with nothing saying why.

**Independent Test**: `crates/finder/tests/console/imaging_align_trail.rs`, new, under `cargo
nextest run` (`--test console imaging_align_trail`).

**Acceptance Scenarios**:

1. **Given** the field night's imaging scale, 0.5474″ a sensor pixel, and M45's declination
   24.195°, **When** a committed test calls `finder::imaging::align::trail_px(2000.0, 0.5474,
   24.195)` and `finder::imaging::align::trail_limit_ms(0.5474, 24.195)`, and the limit at
   declination 0, **Then** they answer 50.1 within 0.1 px, 638.4 within 0.1 ms and 582.3
   within 0.1 ms.
2. **Given** the alignment rig at 1800 mm, **When** a committed test starts the alignment
   with `{}`, **Then** the answer is 200, `align.exposure_ms` is 500 and `align` has neither
   the key `trail_px` nor the key `warning`.
3. **Given** the alignment rig at 20000 mm, **When** a committed test starts the alignment
   with `{}`, **Then** `align.exposure_ms` is a number under 500 that differs by at most 1
   from the whole part of 16 × 0.197189 / (15.041 × cos(declination)) × 1000, and
   `align` has no key `warning`.
4. **Given** the alignment rig at 1800 mm, **When** a committed test starts the alignment
   with `{"exposure_ms": 60000}`, **Then** the answer is 200, `align.state` is `running`,
   `align.exposure_ms` is 60000, `align.trail_px` is within 1 of 15.041 × cos(declination) ×
   60 / 2.19099, and `align.warning` is `exposure_ms 60000 trails the stars about <trail_px>
   px with Track off: <N> ms or less keeps them under 16 px`, with `<trail_px>` that same
   value and `<N>` within 1 of 16 × 2.19099 / (15.041 × cos(declination)) × 1000.
5. **Given** the alignment rig at 1800 mm, **When** a committed test starts the alignment
   with `{"exposure_ms": 1000}` and reads `GET /api/imaging` until `align.frames` is at least
   1, **Then** neither the start's `align` nor the read's has the key `trail_px` or the key
   `warning`.
6. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds
   the texts `16 sensor pixels`, `trail_px` and `keeps them under 16 px`.

---

### User Story 5 - Firmware 2.09 gets a note, not a warning (Priority: P3)

As the observer, I want the scope node to stop telling me at every connect to update motor
firmware that has no newer version for my mount.

**Why this priority**: R5: wrong advice at every connect; it hides warnings that matter.

**Independent Test**: `crates/scope-node/tests/firmware_note.rs`, new, under `cargo nextest
run` (`--test firmware_note`).

**Acceptance Scenarios**:

1. **Given** the emulator with firmware `[2, 9, 0x99]`, **When** a committed test connects,
   **Then** the report's firmware reads `2.09 (board 0x99)`, its warnings are empty, its notes
   are exactly `motor firmware 2.09 is the newest for the Skyliner GoTo Dobsonian board: no
   update is needed`, and its journal lines are exactly `mount info: motor firmware 2.09 is the
   newest for the Skyliner GoTo Dobsonian board: no update is needed`.
2. **Given** the emulator with firmware `[3, 38, 0x90]`, **When** a committed test connects,
   **Then** the warnings are exactly `motor firmware below 3.39: smooth variable-rate tracking
   may not work`, the notes are empty, and the journal lines are exactly `mount warning: motor
   firmware below 3.39: smooth variable-rate tracking may not work`.
3. **Given** the emulator with firmware `[2, 8, 0x99]`, **When** a committed test connects,
   **Then** the warnings are exactly the 3.39 warning of US5-S2 and the notes are empty.
4. **Given** the emulator with its default firmware `[3, 40, 0x90]`, **When** a committed test
   connects, **Then** the warnings, the notes and the journal lines are all empty.
5. **Given** `crates/scope-node/README.md`, **When** a committed test reads it, **Then** it
   holds the texts `mount info: <text>` and `mount info: motor firmware 2.09 is the newest for
   the Skyliner GoTo Dobsonian board: no update is needed`.

---

### Edge Cases

- **A frame both white and starry.** The washed-out rule reads the median, not the stars: a
  frame whose median sample is 192 or more halves the gain even with 30 stars in it.
- **A brief bright frame** (a passing light, a lamp) halves the gain once and holds the
  ceiling for 10 minutes; at gain 50 the field night's sky still solved 58 to 69 stars.
- **The observer clears an override while a ceiling holds.** The ceiling stays until its 10
  minutes end; automatic control starts from the value the node last used, held under
  the ceiling.
- **A node restart** forgets every ceiling (they live with the frame loop).
- **The finder camera's focus aid** holds its values fixed, so a white frame during the aid
  changes nothing until the aid ends (D1).
- **The finder alignment without an imaging scale or a live solve.** It is refused as today
  (no field height; no live solve for 30 s); with a scale and a live solve the limit is always
  known.
- **A declination near a pole.** The drift falls with the cosine, so the limit grows past
  500 ms and the default stays 500 ms.
- **A solve that fails before ASTAP starts** (the frame unreadable, the work folder
  unwritable) keeps no log: there is no output.
- **A solver that keeps no log** (the simulated solver, a test's solver) leaves `log` out, and
  the MCP failure is the error words alone, as today.
- **A failed solve of a frame that already has a log** writes the new log over it.
- **Stop with the scope node answering late.** Unchanged: `acknowledged` false after the 2 s
  round (017).
- **Firmware 2.09 on a board that is not a Skyliner GoTo Dobsonian.** It gets the note too:
  the note names the board 2.09 is the newest for; it makes no claim about this board.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The scope node SHALL read each finder camera frame's background as the median of
  its 8-bit samples: the least value at or under which at least half of the samples lie
  (`scope_node::exposure::background`), before the frame's pixels go to anyone else.
- **FR-002**: A frame whose background is 192 or more is washed out. After a washed-out frame,
  automatic control SHALL halve the gain when the gain is automatic and above the camera's
  least, and otherwise halve the exposure when the exposure is automatic and above the
  camera's least, never below the least, whatever the star count. This changes 013 FR-015,
  where gain and exposure follow the star count alone.
- **FR-003**: The value a control was halved to SHALL be its ceiling: for 600 s of the node's
  clock after the washed-out frame's end (`end_s`), automatic control SHALL NOT raise that
  control above it. A later washed-out frame sets the ceiling again and starts its 600 s
  again; after 600 s the ceiling lifts. Ceilings live as long as the node's frame loop.
- **FR-004**: A frame that is not washed out SHALL be controlled as 013 FR-015 controls it
  today (the 25 to 40 band, exposure before gain, the step (30/n) to the power 0.7 held to a
  quarter to four times; `Controller::next` unchanged), held under any ceiling in force. An
  exposure or gain the console has fixed, an observer's override or the finder camera's focus
  aid's hold, SHALL never be moved, washed out or not (013 FR-015, kept).
- **FR-005**: The scope node's README SHALL say so in its auto-exposure section, with the
  texts of US1-S9.
- **FR-006**: When an imaging solve by the ASTAP adapter ends without a solve after the program
  was started (not solved, too few stars, no database, timed out, or failed with an exit code
  or an unreadable answer), the adapter SHALL keep the program's standard output, its error
  output and its `.ini`, in that order, each under its own line `standard output:`, `error
  output:` and `frame.ini:`, written as `(none)` when the file is missing or empty, as one text
  file beside the frame: the frame's path with `.fits` replaced by `.solve.log`. A later
  failure of that frame writes over it. The work folder is still removed (032 decision 18).
- **FR-007**: A solve of that frame that solves SHALL remove a `.solve.log` beside it.
- **FR-008**: A failed solve's view (`solve` in the imaging view) and its solve sidecar SHALL
  carry `log`, the log's path relative to the imaging folder, when a log lies beside the frame
  once the solve has ended; a solved solve, or a failed one with no log beside its frame,
  SHALL carry no `log`. This adds a key to 032 FR-011's sidecar.
- **FR-009**: MCP `solve_imaging_frame`'s failure SHALL answer the solve's error words, then,
  when the solve carries `log`, a line `the imaging solver's log: <log>` and the log's last 50
  lines; without `log` it answers the error words alone, as today.
- **FR-010**: The console SHALL never remove a solve log but as FR-007 says, also not where it
  removes the frame (the finder alignment's earlier frames, an imaging run's subs). The
  README SHALL say where the log is kept, for how long and how it is reached, with the texts
  of US2-S8.
- **FR-011**: `POST /api/stop` and the MCP tools `stop` and `stop_all` SHALL always answer
  `acknowledged`: `{"stopped":true,"acknowledged":true}` when an attempt was answered OK or
  the console has no scope link, and `{"stopped":true,"acknowledged":false}` otherwise, as
  today. This changes 017 FR-004 and decision 1; 017 FR-005 (the tools answer the route's JSON)
  is kept.
- **FR-012**: The descriptions of `stop` and `stop_all` SHALL say what both values mean:
  `acknowledged: true` that the scope node answered, or that there is no scope link;
  `acknowledged: false` that it did not answer and the mount may still be moving, so call it
  again.
- **FR-013**: The README's `POST /api/stop` row SHALL give both replies, with the texts of
  US3-S6.
- **FR-014**: `finder::imaging::align` SHALL give `trail_px(exposure_ms, arcsec_per_px,
  dec_deg)`, 15.041″ a second times the cosine of the declination times the exposure in
  seconds, over the scale; and `trail_limit_ms(arcsec_per_px, dec_deg)`, the exposure in ms at
  which that trail is 16 sensor pixels.
- **FR-015**: The finder alignment's exposure when the request names none SHALL be 500 ms, or
  the trail limit in whole milliseconds rounded down when that is shorter, at the imaging
  scale (`Relation::scale_arcsec_per_px`) and the declination of the finder camera's latest
  live solve; without a scale it stays 500 ms. This changes 050 FR-005's `ALIGN_EXPOSURE_MS`.
- **FR-016**: An asked `exposure_ms` longer than the trail limit SHALL start as asked, and the
  run's `align` SHALL carry `trail_px`, the trail at the asked exposure rounded to a whole
  pixel, and `warning`, `exposure_ms <asked> trails the stars about <trail_px> px with Track
  off: <limit> ms or less keeps them under 16 px`, for as long as that run's view stands. An
  exposure within the limit SHALL carry neither key. Every refusal, the lease, the settings put
  back and the Track-off rule of 050 stay as they are.
- **FR-017**: The README's finder alignment section SHALL say so, with the texts of US4-S6.
- **FR-018**: For motor firmware 2.09 the board report SHALL carry no warning and the one note
  `motor firmware 2.09 is the newest for the Skyliner GoTo Dobsonian board: no update is
  needed`; every other firmware SHALL keep today's warnings (below 3.39 the 3.39 warning) and
  carry no note. This narrows 014's "accept motor firmware below 3.39, with a warning".
- **FR-019**: The board report SHALL give its journal lines, `mount warning: <text>` for each
  warning and then `mount info: <text>` for each note, and the scope node SHALL journal
  exactly those lines at each connect, where it journals the warnings today.
- **FR-020**: The scope node's README SHALL name the note's line, with the texts of US5-S5.

### Key Entities

- **Background**: the median of a finder camera frame's 8-bit samples (FR-001).
- **Ceiling**: the most automatic control may raise one control to, for 600 s after a
  washed-out frame (FR-003).
- **Solve log**: `<id>.solve.log` beside an imaging frame, the imaging solver's own output for
  a solve that did not solve (FR-006).
- **Trail limit**: the finder alignment's longest exposure that keeps the sky's drift with
  Track off under 16 sensor pixels (FR-014).
- **Note**: a board report's line of information, journalled as `mount info:` (FR-018).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A white finder camera frame under automatic control is followed by a frame at
  half the gain, and the gain does not climb back above it for 10 minutes (US1-S1, US1-S2,
  US1-S8).
- **SC-002**: Every failed ASTAP solve leaves its log beside the frame, named in the view, the
  sidecar and the MCP failure (US2-S1, US2-S4, US2-S6).
- **SC-003**: Every Stop reply carries `acknowledged` (US3-S1 to US3-S4).
- **SC-004**: The finder alignment's default never trails more than 16 sensor pixels, and a
  longer ask is named with its trail and the limit (US4-S2 to US4-S4).
- **SC-005**: A 2.09 board's connect journals no warning (US5-S1).

## Assumptions

- The finder camera's samples are 8-bit as the node reads them (`crates/scope-node/src/camera.rs:15-25`);
  a camera whose sky sits near full at its least gain and exposure stays white, which the
  rule cannot help.
- ASTAP writes its words to its standard output (the field night's rerun printed `6 stars, 4
  quads selected` and `Warning, increase downsampling!!` on its console); whichever stream it
  uses, the log keeps both and the `.ini`.
- The sidereal drift of 15.041″ a second times the cosine of the declination holds for any
  mount with Track off, altazimuth or equatorial: the rule is in sky terms.
- 074 and 075 land before this spec builds; their changes to the files it shares are in
  different functions and paragraphs (plan.md § Where 076 meets 073, 074 and 075).

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005]
  concurrent_with: [US5]
US2:
  depends_on: []
  consumes: {}
  implements: [FR-006, FR-007, FR-008, FR-009, FR-010]
  concurrent_with: [US3, US4]
US3:
  depends_on: []
  consumes: {}
  implements: [FR-011, FR-012, FR-013]
  concurrent_with: [US2, US4]
US4:
  depends_on: []
  consumes: {}
  implements: [FR-014, FR-015, FR-016, FR-017]
  concurrent_with: [US2, US3]
  persona: ergo-implementer
US5:
  depends_on: []
  consumes: {}
  implements: [FR-018, FR-019, FR-020]
  concurrent_with: [US1]
  persona: ergo-implementer
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`, and none uses
another's code, so there is no edge. Five stories, width 5 (all at the start), longest chain
1; `ergane spec derive` reports a fan-out of 5.0, every story leaving the start, and no story
waits on another.

Four pairs that build side by side write one file each, in places far apart, and declare
`concurrent_with` both ways; plan.md § Refinement Record gives the later story's write
`disposition: concurrent`:

- **US1 and US5**, `crates/scope-node/README.md`: US1 a paragraph after the exposure cap
  (`crates/scope-node/README.md:156-163`), US5 the line about warnings
  (`crates/scope-node/README.md:262`), about 100 lines apart.
- **US2 and US3**, `crates/finder/src/mcp/tools.rs` and `crates/finder/README.md`: US2
  `solve_imaging_frame` (`crates/finder/src/mcp/tools.rs:1216-1245`) and the README's solve
  paragraph and MCP bullet; US3 the two Stop descriptions (`crates/finder/src/mcp/tools.rs:878`,
  `crates/finder/src/mcp/tools.rs:888`) and the `POST /api/stop` row
  (`crates/finder/README.md:492`).
- **US2 and US4**, `crates/finder/README.md` and `crates/finder/tests/console/main.rs`: US2's
  README places above, US4's the alignment's MCP paragraph and its own section
  (`crates/finder/README.md:174-184`, `crates/finder/README.md:1568-1585`); one `mod` line each,
  US4 after `imaging_align_stop` (line 27), US2 after `imaging_solve` (line 60).
- **US3 and US4**, `crates/finder/README.md`, in the places named above.

No story adds an import another touches, and none writes `crates/finder/web/dist` (#525):
no story draws on the page. Every story is under 70 % of the 64 KiB line (plan.md § Plan
traps 1).

Builders: US4 and US5 carry `persona: ergo-implementer` and build on Ergo; US1, US2 and US3
build on Sol. The Sol-only list (US1) is the owner's call (plan.md § Builders); US2 and US3
are either, placed on Sol so that no wave readies more than two Ergo stories, since all five
are ready at the start. Ready stories start in this file's order, so US1 takes the Sol lease
first, then US2, then US3.
