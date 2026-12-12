---
state: landed
depends_on_landed: ["013-live-finder", "014-goto", "017-console-stop-confirm", "027-finder-tests-by-system", "028-finder-tests-do-less", "032-imaging-solve-and-aim-point", "039-mount-replies-in-step", "050-tools-page-aligns-finder-camera", "056-console-opens-to-a-paired-phone", "058-preview-frames-save-nothing", "060-goto-and-track-follow-a-planet", "062-console-keeps-a-setup-checklist", "071-console-reports-every-component", "072-console-tracks-here-and-serves-the-stack", "073-faults-stop-safely-and-say-so", "074-track-holds-the-imaging-camera-centre", "075-focus-knows-tonights-optics"]
---
# Landed 2026-12-12: US4 #595, US3 #596, US1 #597, US5 #598, US2 #599 (main b00b88be), each on
# its first attempt; the first plate-solver epic judged by GLM 5.4.
# Drafted 2026-12-09 by the plate-solver operator seat's spec agent at the owner's ask ("E
# now, without the dark check"), as spec E of the seat's triage of the field night of
# 2026-12-07, which the owner agreed on 2026-12-08 (order A, B, C, E, D, then 064), from the
# field night's report (N4, N7, N8, N12, N14) and the tracking research's note on the motor
# firmware (R5). Drafted against `main` at 22ffaf28 and re-anchored on 2026-12-12 on `main`
# at a228e0c1, where 073, 074 (without its dropped US3 and deferred US4) and 075 have
# landed: every `path:line` here was read at a228e0c1. Nothing was built or run: there is no
# probe build (the owner, 2026-12-04); the field night's previews and numbers were read and
# measured (Clarifications). 074 and 075 wrote files this spec writes (plan.md § Where 076
# meets 073, 074 and 075). Deferred: the dark check (triage § E item 7, the offset-frame
# rule decided on the field night) waits on one offset frame from the imaging camera and
# joins a later spec. The owner decisions below carry the seat's recommendations and are open
# until the flip ask. Cynical review round 1 folded on 2026-12-10, with the seat's decisions:
# D1 is now one rule that keeps no state between frames, measured on the field night's
# numbers; D2 now recommends shortening an ask that would trail, with the limit in
# arcseconds of sky; three owner approvals edit landed tests.
# The owner, 2026-12-11: all five stories stay in, US1 (automatic gain) included.
# The owner, 2026-12-12: D1 (a), D2 (c) with the limit (a'), D3 (a), D4 (a), D5 (a), the
# Sol-only list (US1), the Ergo-beside-Sol exception (plan.md § Builders) and approvals 1 to
# 3, as recommended.

# Feature Specification: Small Faults Need No Hand

**Feature Branch**: `076-small-faults-need-no-hand`

**Created**: 2026-12-09

**Status**: Draft

**Input**: The field night of 2026-12-07 (report N4, N7, N8, N12, N14) and the seat's triage
§ E: five small, separate fixes, each making the console say or do the right thing without
the observer's hand. The finder camera's automatic gain backs off a washed-out frame; a
failed imaging solve keeps the imaging solver's own log where it can be read; Stop always
says whether the scope node acknowledged it; the finder alignment shortens an asked exposure
that would trail its stars with Track off, and says so; and firmware 2.09 no longer draws a
warning that asks for an update that does not exist.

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
- Q: Where would D1's rule (a) have settled on the field night? → A: Measured on the
  night's two previews and the frames it solved, with one model: the background at 1000 ms
  as 41 times e to the power k × (gain − 50). The gain-50 preview fixes 41; the white
  preview (every pixel 255 at gain 100) puts k at 0.0366 or more; the stars the finder camera
  found and solved at gain 80 on Saturn's field put the background there under 192, so k
  under 0.0515 (gain 80 reads 123 to 191). On Saturn's field, where the stars stayed under
  25 at every gain: from the focus aid's 80 the rule holds at 80, or raises once to 88
  (background 164), and stops there; from the white frame at gain 100 it halves to 50 and
  climbs 1.1 times a frame, 55, 60.5, 66.6, 73.2, 80.5, 88.6, to stop between gain 73
  (background 135) and 89 (168) after 4 to 6 raises, around the aid's gain 80, at which the
  finder camera found 7 to 15 stars on that field and solved. No frame in either climb
  reaches 192. On Sadr's field (58 to 69 stars at gain 50, over the band's 40) the rule takes
  no part: today's step lowers the gain, as it would without it, and the rule never holds a
  fall. On this steep camera a frame
  at or under 32 still takes today's step (up to 4 times): from gain 40 (background 25 to
  28) a 5-star field's step of 3.5 reaches 100, one white frame, halved at once to 50, then
  the climb above.
- Q: Does a bright frame happen on the desk? → A: The simulator draws its background at 8
  levels times exposure times gain over 200 ms (`crates/simulator/src/render.rs:90-94`) and
  draws only stars down to the magnitude 6.75 + 2.5 × log10(exposure × gain / 200)
  (`crates/simulator/src/render.rs:20-23`, `crates/simulator/src/render.rs:34-41`). Every test
  rig's catalogue is tetra3's default database, whose star table ends at magnitude 8.02
  (42,212 stars, read from
  `reference-solutions/cedar-solve/tetra3/data/default_database.npz`): a simulated frame
  holds every star it can at exposure × gain 644, background 25.8. So a simulated climb finds
  all its stars under background 32, where D1's rule (a) keeps today's step, and a field with
  fewer than 25 stars holds at background 128 to 141 where today it climbs to the camera's
  top and clips (plan.md § Shapes that existing tests pin).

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
  default's own trail at the celestial equator at 0.5474″ a pixel is 7.5″, 13.7 sensor
  pixels. This spec keeps a limit of 8.8″ of sky (D2): 16 sensor pixels at 0.547″ a pixel, so
  any other imaging train gets the same trail against its stars' width. The limit is 641 ms
  at M45's declination and 585 ms at the celestial equator, longer at every other
  declination, on any train.
- Q: Does the default need to change? → A: No. 500 ms is under 585 ms, the limit at the
  celestial equator, so it is under the limit at every declination and on every train; the
  field night's 2 s came from the plan's ask, which D2 (c) would have shortened to 641 ms and
  said so.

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
  solve's error words alone (`crates/finder/src/mcp/tools.rs:1247-1249`), and a client with
  no shell on the scope's computer cannot read the imaging folder.

**N8: Stop's reply and its description.**

- Q: What do they say? → A: The MCP descriptions of `stop` and `stop_all`
  (`crates/finder/src/mcp/tools.rs:881`, `crates/finder/src/mcp/tools.rs:891`) say "A reply
  with acknowledged: false means the scope node did not answer and the mount may still be
  moving; call it again." The reply (`crates/finder/src/api.rs:1521-1525`) is
  `{"stopped":true}` when the scope node answered or there is no scope link, and
  `{"stopped":true,"acknowledged":false}` otherwise: `acknowledged` appears only when false
  (017 decision 1 and FR-004, chosen so five pinned assertions would not change).
- Q: What was the gap on the field night? → A: The field night's plan said "a reply with
  `acknowledged: false` means call it again", which today's reply already serves: an
  unanswered stop says `acknowledged: false`. The gap is that neither description says what
  a reply without the field means, so a caller reading every reply for `acknowledged` found
  none and could not tell an answered stop from a reply it did not understand.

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
Track's faults and restart (073), Track's measured aim point, its dead zone, its readout and
a stack's shortened subs (074; its rate trim was dropped and its rule on slow frames deferred
to a later spec), focus records and the optics reset (075).

## Owner decisions

Five decisions, each with the seat's recommendation first. Everything else above is the
seat's reading or a clear case it decided.

1. **D1: what washed out means, and what automatic control does about it** (US1; FR-001 to
   FR-005). (a) **One rule on each frame's background (the median of its samples), keeping
   nothing between frames: at 192 or more of 255 the frame is washed out and automatic
   control halves the gain (the exposure once the gain is fixed or at its least) whatever the
   star count; under 192 it takes today's step, except that it raises a control only while
   the background is under 128, and by at most 1.1 times a frame once the background is over
   32. No ceiling, no clock, nothing a restart forgets; `Controller::next` is unchanged and
   the rule wraps its step.** (b) Halving with a ceiling at the value that washed out: for 10
   minutes automatic control holds that control under 0.9 of it, and a later washed-out frame
   taken at or under half the ceiling (a passing light) halves to leave the white without
   lowering the ceiling. (c) The draft's rule: halving, the halved value a ceiling for 10
   minutes, and each washed-out frame halving and setting the ceiling again. **Recommendation:
   (a).** It is the simpler rule, and no light can blind the finder camera with it: a lamp,
   headlights or a slew past a lit tree costs a few frames, never minutes. On the field night's
   numbers (Clarifications) it holds Saturn's sparse field at gain 80 to 89, around the focus
   aid's 80 that solved there, where (c) would have held gain 50, and it climbs back from the
   white frame in 4 to 6 frames. Its costs: a climb over background 32 is slower (1.1 times a
   frame), and on a camera whose gain is as steep as the field night's, one white frame can
   follow a frame at or under 32 before the next frame halves it. (b) also cannot blind, but
   keeps a clock and state over time and holds a darkening sky under its ceiling for 10
   minutes. (c) can blind the finder camera for 10 minutes: a light lasting N frames leaves
   the gain at 1/2 to the power N for 10 minutes after the last of them, and one lamp frame on
   Saturn's field at gain 80 would hold it at 40, under the stars that field needs: no finder
   solves, so no GoTo correction, no alignment pairs and no finder input to Track. In every
   option overrides stay as they are: "auto never changes an override" (013 FR-015's second
   sentence, kept).
   **Owner's answer (2026-12-12): (a).**
2. **D2: how the finder alignment keeps its stars round** (US4; FR-014 to FR-017). The
   trail limit is the exposure in which the sky drifts the limit's arcseconds with Track off
   at the declination of the finder camera's latest live solve; the default stays 500 ms,
   under the limit at every declination (Clarifications). (a) Warn only: an asked exposure
   longer than the limit starts as asked, and `align` carries the trail and a `warning`. (b)
   Refuse an asked exposure over the limit (400, with the limit in the words). (c) **Shorten
   an asked exposure over the limit to the limit and say so: `align` carries `asked_ms` and a
   `warning` such as `asked 2000 ms, used 641 ms: in 2000 ms the stars trail about 27.4″ with
   Track off, over the 8.8″ an alignment frame may trail`.** (d) Run the alignment with Track
   holding. **Recommendation: (c).** A frame trailed as far as the field night's 2 s frames
   (50 sensor pixels) does not solve, so taking such an ask as asked has no use: on the field
   night it gave 12 trailed frames in a row, which (c) would have prevented and (a) would only
   have named to a caller who read the reply. (c)
   keeps the meaning of `stop_aborts_a_long_exposure_before_it_finishes`
   (`crates/finder/tests/console/imaging_align_stop.rs:74-93`), whose 60 s exposure is how it
   proves that Stop aborts rather than waits, with owner approval 3's healthy setup (the
   simulator pointed at the celestial pole, where a 60 s frame trails about 2.3″). (a) is the
   alternative: no test edit, but the frames still trail. (b) refuses a request where (c)
   serves it. (d) is unsafe while the observer turns the finder camera's ring screws: Track
   would read the finder camera's moving view as a push and follow it (038), which is why 050
   refuses Track on, and 074 US1 changed how Track applies a measured aim point. The limit: (a')
   8.8″ of sky, 16 sensor pixels at 0.547″ a pixel; (b') 16.4″, 30 sensor pixels there (050's
   slowest solve). **Recommendation: (a')**, a margin under 050's 30 pixels that still clears
   the default's own 7.5″ at the equator.
   **Owner's answer (2026-12-12): (c), with the limit (a').**
3. **D3: where the imaging solver's log is kept, for how long, and how it is reached** (US2;
   FR-006 to FR-010). (a) **Beside the frame, as `frames/<UTC date>/<id>.solve.log`: each
   ASTAP solve of a frame first removes that frame's log, and writes one only when it ends
   without a solve after ASTAP started: ASTAP's standard output, error output and `.ini`. The
   console removes a log nowhere else, also not where it removes the frame, so logs stay
   until a later solve of that frame or until removed by hand; each is a few kilobytes (a
   142-sub stack that all failed would leave under 1 MB). The solve's view and sidecar name it
   as `log`; MCP `solve_imaging_frame`'s failure adds its path and the whole log up to 8 KB
   (its head when longer, saying it was cut).** (b) As (a), plus a route that serves the
   latest log and a link on the Imaging page (a page story). (c) The last 20 logs in a folder
   of their own. **Recommendation: (a).** It answers the field night's need where it arose (an
   MCP client with no shell), needs no route or page, and the logs are small; the finder
   alignment, which deletes its earlier frames, keeps their logs, which record why its frames
   did not solve. Removing the log first means a solve that fails before ASTAP starts (the
   frame unreadable, the work folder unwritable) never reports an earlier run's log as its
   own.
   **Owner's answer (2026-12-12): (a).**
4. **D4: Stop's reply always carries `acknowledged`** (US3; FR-011 to FR-013). (a) **Yes:
   `{"stopped":true,"acknowledged":true}` when the scope node answered or there is no scope
   link, `{"stopped":true,"acknowledged":false}` otherwise (unchanged), from `POST /api/stop`,
   MCP `stop` and `stop_all`; the descriptions say what both values mean.** (b) Keep the reply
   and say in the descriptions and the docs that a reply without `acknowledged` means the
   scope node answered, or that there is no scope link. **Recommendation: (a).** Both close
   the field night's gap, which was the descriptions' silence on an absent field
   (Clarifications), not the reply. (a) gives a field an agent can read on every reply, the
   same way every time, with no rule about a missing key; it costs owner approval 1 (15
   mechanical places in 7 test files) and reverses 017 decision 1, which was chosen to spare
   those pins. (b) costs nothing: no test edit, 017's decision kept, and every caller that
   reads the descriptions is served; it asks each client to read an absent key as true.
   **Owner's answer (2026-12-12): (a).**
5. **D5: the firmware note** (US5; FR-018 to FR-020). (a) **Firmware 2.09 draws no warning
   and one note, journalled as `mount info: motor firmware 2.09 is the newest firmware
   Sky-Watcher lists for Skyliner GoTo Dobsonian boards`; every other firmware keeps today's
   words.** (b) Every 2.x firmware draws the note. (c) Drop the 3.39 warning for every
   firmware. **Recommendation: (a).** 2.09 is the one version the research found to be the
   newest Sky-Watcher lists for a board; other 2.x boards are unknown, and the warning's basis
   is weak but not disproved for them. The note states a fact about Sky-Watcher's list, not a
   claim about the board that reports 2.09.
   **Owner's answer (2026-12-12): (a).**

The Sol-only list (plan.md § Builders) is the owner's call too, and so is the one exception
plan.md § Builders names to the rule that an Ergo story does not build beside one that writes
the same files. **Owner's answer (2026-12-12): the Sol-only list is US1, as drafted, and the
exception is allowed.**

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. Three approvals
edit existing tests, keeping every check's meaning. The owner approved 1 to 3 as written on
2026-12-12. No golden, recorded fixture,
`scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml`, `CODEOWNERS`, `Cargo.toml` or
`Cargo.lock` changes, no crate is added and no proto changes. No MCP tool changes its
arguments; the descriptions of `stop` and `stop_all` change (US3). Line cites are at
a228e0c1.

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
   object's keys in sorted order in this workspace, since `Cargo.lock`'s serde_json depends
   on no `indexmap` (its `preserve_order` feature is off). In the MCP call log's text, from
   `{\"stopped\":true}` to `{\"acknowledged\":true,\"stopped\":true}`:
   `crates/finder/tests/mcp/motion.rs:504`, `crates/finder/tests/mcp/pairing.rs:147` and
   `crates/finder/tests/mcp/pairing.rs:181`. Every other check in those tests is kept, and
   each test keeps its name: "the exact acknowledged body" and "the exact reply" are now the
   explicit ones. Why: D4 (a); with D4 (b) this approval falls away.
2. **The nudge tests' solve gets the log key** (US2, D3): `crates/finder/src/nudge.rs:405-432`,
   the test module's helper `solve`, builds `SolveView` as a struct literal, which must name
   every field inside its own crate (`#[non_exhaustive]` does not help there), so it gains
   the one line `log: None,` after `file: None,`. It only compiles again: every solve it
   builds is as before, and no assertion changes. Why: US2 adds `SolveView::log` (FR-008).
3. **The alignment's stop test points at the celestial pole** (US4, D2 (c)):
   `crates/finder/tests/console/imaging_align_stop.rs:74-93`
   (`stop_aborts_a_long_exposure_before_it_finishes`) gains one line before `ready`,
   `rig.sim.push_to(40.0, 0.0);`: the rig's site is at latitude 40° (`Site::default()`), so
   altitude 40° at azimuth 0° is the celestial pole of the rig's date, declination 89.855° in
   the catalogue's frame (the simulator precesses, `crates/simulator/src/sky.rs:52-89`), where
   the trail limit is 8.8 / (15.041 × cos 89.855°) s, about 231 s, over the test's 60 s ask.
   A 60 s exposure there trails under 8.8″, so it is a healthy setup: the test keeps its 60 s
   exposure, its 5 s bound and every check, and still proves that Stop aborts a long exposure
   rather than waits. Without the line, D2 (c) would shorten the ask to 603 ms (the
   rig's declination is about 14.25°) and the 5 s bound could no longer tell an abort from a
   wait. Why: D2 (c); with D2 (a) this approval falls away.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every scenario runs in `cargo nextest run`. No scenario needs
  hardware or a network.
- **The controller** (US1): `scope_node::exposure::Controller::new(&info, 1000.0)` where
  `info` is the camera description with exposure 1 to 1000 ms and gain 1 to 100
  (`CameraInfo { exposure_min_ms: 1.0, exposure_max_ms: 1000.0, gain_min: 1.0, gain_max:
  100.0, ..CameraInfo::default() }`), asked as `controller.next_guarded(&reading, &settings)`
  (US1's) with a `Reading` of the frame's exposure in ms, its gain, its star count and its
  background (0 to 255), which answers the next frame's exposure and gain. A frame "taken at"
  an exposure and gain is a `Reading` of them. **Automatic** is `Settings::default()`; **a
  fixed gain G** is `Settings { gain: Some(G), ..Settings::default() }`, and a fixed exposure
  likewise. **Today's step** is the answer of `Controller::next`, which is unchanged.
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
  answer B (`crates/finder/tests/console/imaging_astap.rs:44-59`) as `reply.ini`. **The
  missing program** is an adapter built the same way with `program` set to
  `<scratch>/no-such-program`, a path where no file is. The adapter runs in real time, as
  `imaging_astap.rs` runs it.
- **The solve rig** (US2): the console of `crates/finder/tests/console/imaging_solve.rs:51-128`,
  built in the test with an imaging folder in a scratch folder and **the logging solver**,
  written in the test: its first solve writes the text `6 stars, 4 quads selected` beside the
  frame, at the frame's path with `.fits` replaced by `.solve.log`, and answers
  `SolveError::NotSolved` with the detail `No solution found!`; every later solve answers
  worked answer B (`crates/finder/tests/console/imaging_solve.rs:597-610`). **The long
  logging solver** does the same but writes the line `6 stars, 4 quads selected` and then
  the line `0123456789abcdef0123456789abcdef` 400 times (13,226 bytes in all). **The silent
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
- **The alignment rig** (US4): `super::imaging_align::rig((700.0, 420.0), Setup::default())`
  (focal length 1800 mm) and `super::imaging_align::ready`
  (`crates/finder/tests/console/imaging_align.rs:48-111`,
  `crates/finder/tests/console/imaging_align.rs:132-144`); **at the pole** it is the same
  rig with `rig.sim.push_to(40.0, 0.0)` before `ready` (the rig's site is at latitude 40°).
  **The declination** is the session's `pointing.dec_deg` read from `GET /api/session` just
  before the start, and **the limit** at a declination δ is 8.8 / (15.041 × cos δ) × 1000 ms.
  Starts are `POST /api/imaging/align`.
- **The emulator** (US5): `SkyWatcher::connect` over the Sky-Watcher emulator with
  `EmulatorConfig { firmware: [major, minor, board], ..Default::default() }`, as
  `crates/scope-node/tests/skywatcher.rs:27-34` connects it, in paused time.
- **Oracles.** The field night's numbers and the spec's literal values (192, 128, 32, 1.1,
  8.8″, 15.041″ a second, 8192 bytes); the stub's own replies and the logging solvers' own
  text; arithmetic on the declination; the emulator's firmware; README and docs text. No
  expected value comes from the code under test. Nothing in this spec draws on the page, so
  no scenario needs night mode.

### User Story 1 - The finder camera's automatic gain backs off a washed-out frame (Priority: P1)

As the observer, I want automatic control to turn the finder camera's gain down when the
frame goes white, and to climb back slowly on a bright sky, so the console keeps solving
without my overrides.

**Why this priority**: N4 and N7: a white finder camera frame stopped every solve until the
observer fixed the gain by hand, and the overrides then stayed set all night.

**Independent Test**: `crates/scope-node/tests/auto_washout.rs`, new, under `cargo nextest
run` (`--test auto_washout`).

**Acceptance Scenarios**:

1. **Given** the controller, automatic, **When** `next_guarded` reads a frame taken at 1000
   ms and gain 100 with 0 stars and background 255, **Then** it answers 1000 ms and gain 50.
2. **Given** the controller, automatic, **When** `next_guarded` reads a frame taken at 1000
   ms and gain 50 with 0 stars and background 41 (the field night's median at gain 50),
   **Then** it answers 1000 ms and a gain within 1e-9 of 55, while `Controller::next` for
   that frame answers gain 100.
3. **Given** the controller, automatic, **When** `next_guarded` reads frames taken at 1000 ms
   and gain 25 with 0 stars and backgrounds 32, 33, 127, 128, 191 and 192, **Then** every
   answer's exposure is 1000 ms and their gains are 100, within 1e-9 of 27.5, within 1e-9 of
   27.5, 25, 25 and 12.5, in that order.
4. **Given** the controller with a fixed gain 100 and the exposure automatic, **When**
   `next_guarded` reads a frame taken at 1000 ms and gain 100 with 0 stars and background
   255, **Then** it answers 500 ms and gain 100.
5. **Given** the controller with a fixed exposure 1000 ms and a fixed gain 100, **When**
   `next_guarded` reads frames taken at 1000 ms and gain 50 with 0 stars and backgrounds 41,
   150 and 255, **Then** each answer is 1000 ms and gain 100.
6. **Given** the controller, automatic, **When** `next_guarded` reads a frame taken at 1000
   ms and gain 1 (the camera's least) with 0 stars and background 255, **Then** it answers
   500 ms and gain 1.
7. **Given** the controller, automatic, **When** `next_guarded` reads a frame taken at 1000
   ms and gain 40 with 30 stars and background 200, **Then** it answers 1000 ms and gain 20.
8. **Given** the controller, automatic, **When** `next_guarded` reads frames taken at 1000 ms
   and gain 50 with 60 stars and backgrounds 100 and 150, **Then** each answer is 1000 ms and
   a gain within 1e-9 of 50 × 0.5 to the power 0.7.
9. **Given** three 64 × 48 frames of 3072 samples, **When** a committed test calls
   `scope_node::exposure::background` on the one whose first 1844 samples are 10 and the rest
   255, the one whose first 1536 are 10 and the rest 255, and the one whose first 1535 are 10
   and the rest 255, **Then** the answers are 10, 10 and 255.
10. **Given** the node rig with the fake finder camera's samples 255, 255 and then 41,
    **When** a committed test reads four star frames, **Then** their exposures and gains are
    1000 ms and 100, 1000 ms and 50, 1000 ms and 25, and 1000 ms and a gain within 1e-9 of
    27.5, and none has a centroid.
11. **Given** a frame taken at 1000 ms and gain 100 with 0 stars and background 255, **When** a
    committed test calls `scope_node::exposure::washed_line` with it and the answers (1000,
    50) and (1000, 100), and with a frame taken at 1000 ms and gain 1 with background 255 and
    the answer (500, 1), and with a frame taken at 1000 ms and gain 100 with background 191
    and the answer (1000, 100), **Then** the lines are `finder camera washed out: gain 100 ->
    50`, none, `finder camera washed out: exposure 1000 ms -> 500 ms` and none, in that order.
12. **Given** `crates/scope-node/README.md`, **When** a committed test reads it, **Then** it
    holds the texts `A frame whose median sample is 192 or more is washed out`, `raises
    neither control while the median is 128 or more`, `by at most 1.1 times a frame while the
    median is over 32`, `finder camera washed out: gain 100 -> 50` and `which counts saturated
    pixels`.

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
4. **Given** the stub adapter after US2-S1's solve, and the missing program, **When** a
   committed test solves `frame.fits` with the missing program, **Then** the answer is
   `SolveError::Failed` with words starting `the imaging solver could not be started`, and
   `frame.solve.log` no longer exists.
5. **Given** the solve rig with the logging solver and a saved frame, **When** a committed
   test posts `POST /api/imaging/solve` and reads until `solve.state` is `failed`, **Then**
   `solve.log` is `frames/2026-01-16/000001.solve.log`, the file at that path under the
   imaging folder holds `6 stars, 4 quads selected`, and the sidecar
   `frames/2026-01-16/000001.solve.json` holds the key `log` with that same path.
6. **Given** the solve rig after US2-S5, **When** a committed test takes a second saved
   frame and solves it, reading until `solve.state` is `solved`, **Then** that `solve` has no
   key `log` and its sidecar has no key `log`.
7. **Given** the solve rig with the logging solver and a saved frame, **When** a committed
   test calls the MCP tool `solve_imaging_frame` with no arguments, **Then** the result has
   `isError` true and its text holds, in this order, `the imaging solver found no solution`,
   `the imaging solver's log: frames/2026-01-16/000001.solve.log` and `6 stars, 4 quads
   selected`, and does not hold `cut at`.
8. **Given** the solve rig with the long logging solver and a saved frame, **When** a
   committed test calls `solve_imaging_frame` with no arguments, **Then** the result has
   `isError` true, its text holds, in this order, `the imaging solver's log:
   frames/2026-01-16/000001.solve.log`, `6 stars, 4 quads selected` and `the imaging solver's
   log is cut at 8192 bytes`, and the text is at most 8,600 bytes long.
9. **Given** the solve rig with the silent solver and a saved frame, **When** a committed test
   solves it by the route, then calls `solve_imaging_frame` on a second saved frame, **Then**
   the route's failed `solve` has no key `log`, and the MCP result has `isError` true with the
   text exactly `the imaging solver found no solution`.
10. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds
    the texts `<id>.solve.log`, `until a later solve of that frame or until removed by hand`,
    `the imaging solver's log:` and `cut at 8192 bytes`.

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

### User Story 4 - The finder alignment shortens an ask that would trail, and says so (Priority: P2)

As the observer, I want the finder alignment never to expose longer than keeps its stars
round with Track off, and to tell me when it shortened the exposure I asked for, so its
frames solve.

**Why this priority**: N14: 2 s frames trailed about 50 px and 12 in a row did not solve,
with nothing saying why.

**Independent Test**: `crates/finder/tests/console/imaging_align_trail.rs`, new, under `cargo
nextest run` (`--test console imaging_align_trail`); and the edit of owner approval 3.

**Acceptance Scenarios**:

1. **Given** the field night's M45 declination, 24.195°, **When** a committed test calls
   `finder::imaging::align::trail_arcsec(2000.0, 24.195)`,
   `finder::imaging::align::trail_limit_ms(24.195)`, `trail_limit_ms(0.0)` and
   `trail_limit_ms(90.0)`, **Then** they answer 27.44 within 0.01, 641.4 within 0.1, 585.1
   within 0.1, and a number over 1e9.
2. **Given** the alignment rig, **When** a committed test starts the alignment with `{}`,
   **Then** the answer is 200, `align.exposure_ms` is 500 and `align` has neither the key
   `asked_ms` nor the key `warning`.
3. **Given** the alignment rig, **When** a committed test starts the alignment with
   `{"exposure_ms": 2000}`, **Then** the answer is 200, `align.state` is `running`,
   `align.exposure_ms` is a whole number within 1 of 8.8 / (15.041 × cos δ) × 1000, where δ is
   the session's `pointing.dec_deg` read just before the start, `align.asked_ms` is 2000, and
   `align.warning` is exactly `asked 2000 ms, used <M> ms: in 2000 ms the stars trail about
   <T>″ with Track off, over the 8.8″ an alignment frame may trail`, with `<M>` that same
   `align.exposure_ms` and `<T>` a number with one decimal within 0.1 of 15.041 × cos δ × 2.
4. **Given** the alignment rig, **When** a committed test starts the alignment with
   `{"exposure_ms": 550}` and reads `GET /api/imaging` until `align.frames` is at least 1,
   **Then** the start's `align.exposure_ms` is 550, and neither the start's `align` nor the
   read's has the key `asked_ms` or the key `warning`.
5. **Given** the alignment rig at the pole, **When** a committed test starts the alignment
   with `{"exposure_ms": 60000}`, **Then** the answer is 200, `align.state` is `running`,
   `align.exposure_ms` is 60000, and `align` has neither the key `asked_ms` nor the key
   `warning`.
6. **Given** `crates/finder/README.md`, **When** a committed test reads it, **Then** it holds
   the texts `8.8″ of sky`, `asked_ms` and `shortens a longer ask to the limit`.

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
   are exactly `motor firmware 2.09 is the newest firmware Sky-Watcher lists for Skyliner GoTo
   Dobsonian boards`, and its journal lines are exactly `mount info: motor firmware 2.09 is
   the newest firmware Sky-Watcher lists for Skyliner GoTo Dobsonian boards`.
2. **Given** the emulator with firmware `[3, 38, 0x90]`, **When** a committed test connects,
   **Then** the warnings are exactly `motor firmware below 3.39: smooth variable-rate tracking
   may not work`, the notes are empty, and the journal lines are exactly `mount warning: motor
   firmware below 3.39: smooth variable-rate tracking may not work`.
3. **Given** the emulator with firmware `[2, 8, 0x99]`, **When** a committed test connects,
   **Then** the warnings are exactly the 3.39 warning of US5-S2 and the notes are empty.
4. **Given** the emulator with its default firmware `[3, 40, 0x90]`, **When** a committed test
   connects, **Then** the warnings, the notes and the journal lines are all empty.
5. **Given** `crates/scope-node/README.md` and `docs/hardware.md`, **When** a committed test
   reads them, **Then** the README holds the texts `mount info: <text>` and `mount info: motor
   firmware 2.09 is the newest firmware Sky-Watcher lists for Skyliner GoTo Dobsonian boards`,
   and `docs/hardware.md` holds `2.09 is the newest firmware Sky-Watcher lists for Skyliner
   GoTo Dobsonian boards`.

---

### Edge Cases

- **A frame both white and starry.** The washed-out rule reads the median, not the stars: a
  frame whose median sample is 192 or more halves the gain even with 30 stars in it.
- **A brief bright frame** (a lamp while the observer turns the finder camera's ring screws,
  headlights, a slew past a lit tree) halves the gain once. The next dark frame climbs back:
  at today's step while its background is 32 or less, at most 1.1 times a frame above that,
  and not at all from 128. On the field night's camera a lamp frame at gain 80 halves to 40,
  whose dark frame takes today's step to 100, one white frame, halved to 50, then 4 to 6
  frames back to 73 to 89 (Clarifications). Nothing is held afterwards.
- **The observer clears an override.** Automatic control starts from the value the node last
  used, as today, and that frame's background decides the next step.
- **The rule keeps no state.** Each answer depends on that frame alone, so a node restart
  changes nothing.
- **A sky at 128 or more with few stars.** Automatic control raises nothing and holds there,
  where today it climbs to the camera's top; a sky at 192 or more at the camera's least gain
  and exposure stays white, which no rule can help.
- **The finder camera's focus aid** holds its values fixed, so a white frame during the aid
  changes nothing until the aid ends (D1).
- **The white frame of 052.** A frame with more than 24576 saturated pixels (the Moon in the
  field) has its saturated stars set aside whole (`crates/scope-node/README.md:214-215`);
  that rule counts saturated pixels and can leave the median dark, so it is not washed out.
- **The finder alignment without an imaging scale or a live solve.** It is refused as today
  (no field height; no live solve for 30 s); with a live solve the declination, and so the
  limit, is always known.
- **A declination near a pole.** The drift falls with the cosine, so the limit grows and a
  long ask runs as asked; at the pole of the rig's date (declination 89.855°) the limit is
  about 231 s.
- **An ask outside the camera's range** is refused as today, before the limit is applied.
- **A solve that fails before ASTAP starts** (the frame unreadable, the work folder
  unwritable, the program missing) removes the frame's earlier log and keeps none: there is
  no output.
- **A solver that keeps no log** (the simulated solver, a test's solver) leaves `log` out, and
  the MCP failure is the error words alone, as today.
- **A failed solve of a frame that already has a log** removes it first and writes its own.
- **Stop with the scope node answering late.** Unchanged: `acknowledged` false after the 2 s
  round (017).
- **Firmware 2.09 on a board that is not a Skyliner GoTo Dobsonian.** It gets the note too:
  the note states what Sky-Watcher lists, not that this board needs no update.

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
- **FR-003**: After a frame that is not washed out, automatic control SHALL answer today's
  step (013 FR-015: the 25 to 40 band, exposure before gain, the step (30/n) to the power 0.7
  held to a quarter to four times; `Controller::next` unchanged), except that a control the
  step would raise SHALL stay where it is while the background is 128 or more, and SHALL rise
  by at most 1.1 times while the background is over 32 and under 128. A control the step
  lowers SHALL be lowered as the step says, whatever the background. The rule SHALL keep
  nothing between frames: each answer depends on that frame's reading and the settings alone.
- **FR-004**: An exposure or gain the console has fixed, an observer's override or the finder
  camera's focus aid's hold, SHALL never be moved, washed out or not, whatever exposure and
  gain the frame was taken at (013 FR-015, kept).
- **FR-005**: When a washed-out frame moves a control, the scope node SHALL journal the line
  `scope_node::exposure::washed_line` gives: `finder camera washed out: gain <before> ->
  <after>`, or `finder camera washed out: exposure <before> ms -> <after> ms` when the
  exposure moved, each value rounded to a tenth; a frame that moves nothing journals nothing.
  The scope node's README SHALL say all of US1 in its auto-exposure section, name how washed
  out differs from 052's white frame, and hold the texts of US1-S12.
- **FR-006**: Each solve of a frame by the ASTAP adapter SHALL first remove the `.solve.log`
  beside the frame (the frame's path with `.fits` replaced by `.solve.log`). When the solve
  ends without a solve after the program was started (not solved, too few stars, no database,
  timed out, or failed with an exit code or an unreadable answer), the adapter SHALL write
  there the program's standard output, its error output and its `.ini`, in that order, each
  under its own line `standard output:`, `error output:` and `frame.ini:`, written as
  `(none)` when the file is missing or empty. A solve that solves, or fails before the program
  started, writes none. The work folder is still removed (032 decision 18).
- **FR-007**: The console SHALL remove a solve log nowhere but as FR-006 says, also not where
  it removes the frame (the finder alignment's earlier frames, an imaging run's subs): a log
  stays until a later solve of that frame or until removed by hand.
- **FR-008**: A failed solve's view (`solve` in the imaging view) and its solve sidecar SHALL
  carry `log`, the log's path relative to the imaging folder, when a log lies beside the frame
  once the solve has ended; a solved solve, or a failed one with no log beside its frame,
  SHALL carry no `log`. This adds a key to 032 FR-011's sidecar.
- **FR-009**: MCP `solve_imaging_frame`'s failure SHALL answer the solve's error words, then,
  when the solve carries `log`, a line `the imaging solver's log: <log>` and the log's text:
  the whole log when it is 8192 bytes or less, else its first 8192 bytes cut back to the last
  line end within them, then the line `the imaging solver's log is cut at 8192 bytes`.
  Without `log`, or with a log that cannot be read, it answers the error words alone, as
  today.
- **FR-010**: The README SHALL say where the log is kept, for how long (until a later solve of
  that frame or until removed by hand, a few kilobytes each) and how it is reached, with the
  texts of US2-S10.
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
- **FR-014**: `finder::imaging::align` SHALL give `trail_arcsec(exposure_ms, dec_deg)`, 15.041″
  a second times the cosine of the declination times the exposure in seconds, and
  `trail_limit_ms(dec_deg)`, the exposure in ms at which that trail is 8.8″ of sky (16 sensor
  pixels at 0.547″ a pixel, where it was measured), the same on every imaging train.
- **FR-015**: The finder alignment's exposure when the request names none SHALL stay 500 ms
  (050 FR-005's `ALIGN_EXPOSURE_MS`), with neither `asked_ms` nor `warning`: it is under the
  limit at every declination, 585 ms at the celestial equator.
- **FR-016**: An asked `exposure_ms` longer than the trail limit at the declination of the
  finder camera's latest live solve SHALL be shortened to the limit in whole milliseconds
  rounded down, and the run's `align` SHALL carry `exposure_ms` the exposure used, `asked_ms`
  the one asked, and `warning`, `asked <asked> ms, used <used> ms: in <asked> ms the stars
  trail about <trail>″ with Track off, over the 8.8″ an alignment frame may trail`, the trail
  to one decimal, for as long as that run's view stands. An ask within the limit SHALL run as
  asked with neither key. The camera's range is checked first, as today, and every refusal,
  the lease, the settings put back and the Track-off rule of 050 stay as they are. This
  changes 050's "an asked exposure runs as asked".
- **FR-017**: The README's finder alignment section SHALL say so, with the texts of US4-S6.
- **FR-018**: For motor firmware 2.09 the board report SHALL carry no warning and the one note
  `motor firmware 2.09 is the newest firmware Sky-Watcher lists for Skyliner GoTo Dobsonian
  boards`; every other firmware SHALL keep today's warnings (below 3.39 the 3.39 warning) and
  carry no note. This narrows 014's "accept motor firmware below 3.39, with a warning".
- **FR-019**: The board report SHALL give its journal lines, `mount warning: <text>` for each
  warning and then `mount info: <text>` for each note, and the scope node SHALL journal
  exactly those lines at each connect, where it journals the warnings today.
- **FR-020**: The scope node's README and `docs/hardware.md` SHALL name the note, with the
  texts of US5-S5.

### Key Entities

- **Background**: the median of a finder camera frame's 8-bit samples (FR-001).
- **Washed out**: a frame whose background is 192 or more (FR-002); not 052's white frame,
  which counts saturated pixels.
- **Solve log**: `<id>.solve.log` beside an imaging frame, the imaging solver's own output for
  a solve that did not solve (FR-006).
- **Trail limit**: the finder alignment's longest exposure that keeps the sky's drift with
  Track off under 8.8″ (FR-014).
- **Note**: a board report's line of information, journalled as `mount info:` (FR-018).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A white finder camera frame under automatic control is followed by a frame at
  half the gain, and the gain climbs back at most 1.1 times a frame over background 32 and
  not at all from 128, with no state kept between frames (US1-S1 to US1-S3, US1-S10).
- **SC-002**: Every failed ASTAP solve after the program started leaves its own log beside the
  frame, named in the view, the sidecar and the MCP failure, and no solve reports an earlier
  run's log (US2-S1, US2-S4, US2-S5, US2-S7).
- **SC-003**: Every Stop reply carries `acknowledged` (US3-S1 to US3-S4).
- **SC-004**: No finder alignment frame trails more than 8.8″ with Track off, and a shortened
  ask is named with what was asked, what was used and why (US4-S2 to US4-S5).
- **SC-005**: A 2.09 board's connect journals no warning (US5-S1).

## Assumptions

- The finder camera's samples are 8-bit as the node reads them (`crates/scope-node/src/camera.rs:15-25`);
  a camera whose sky sits near full at its least gain and exposure stays white, which the
  rule cannot help.
- The rule's levels (192, 128, 32) and step (1.1) were checked against one finder camera's
  numbers on one night (Clarifications). On a camera with a gentler gain a 1.1 step brightens
  the frame less, so a climb over 32 takes more frames, and today's step from 32 or under is
  less likely to reach a white frame.
- ASTAP writes its words to its standard output (the field night's rerun printed `6 stars, 4
  quads selected` and `Warning, increase downsampling!!` on its console); whichever stream it
  uses, the log keeps both and the `.ini`.
- The sidereal drift of 15.041″ a second times the cosine of the declination holds for any
  mount with Track off, altazimuth or equatorial: the rule is in sky terms.
- 074 (without its dropped US3 and deferred US4) and 075 have landed; their changes to the
  files this spec shares are in different functions and paragraphs (plan.md § Where 076
  meets 073, 074 and 075).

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
  `solve_imaging_frame` (`crates/finder/src/mcp/tools.rs:1224-1253`) and the README's solve
  paragraph and MCP bullet; US3 the two Stop descriptions (`crates/finder/src/mcp/tools.rs:881`,
  `crates/finder/src/mcp/tools.rs:891`) and the `POST /api/stop` row
  (`crates/finder/README.md:491`).
- **US2 and US4**, `crates/finder/README.md` and `crates/finder/tests/console/main.rs`: US2's
  README places above, US4's the alignment's MCP paragraph and its own section
  (`crates/finder/README.md:174-184`, `crates/finder/README.md:1613-1630`); one `mod` line each,
  US4 after `imaging_align_stop` (line 28), US2 after `imaging_solve` (line 62).
- **US3 and US4**, `crates/finder/README.md`, in the places named above.

No story adds an import another touches, and none writes `crates/finder/web/dist` (#525):
no story draws on the page. Every story is under 70 % of the 64 KiB line (plan.md § Plan
traps 1).

Builders: US4 and US5 carry `persona: ergo-implementer` and build on Ergo; US1, US2 and US3
build on Sol. The Sol-only list (US1) is the owner's call (plan.md § Builders); US2 and US3
are either, placed on Sol so that no wave readies more than two Ergo stories, since all five
are ready at the start. Ready stories start in this file's order, so US1 takes the Sol lease
first, then US2, then US3. US4 and US5 on Ergo build beside Sol stories on shared files (the
README pairs above and `crates/finder/tests/console/main.rs`), an exception to the rule that
an Ergo story does not build beside one that writes the same files; plan.md § Builders names
it for the owner's OK.
