---
state: ready
depends_on_landed: ["015-tracking", "016-mcp", "019-night-legibility", "031-imaging-frames-on-console", "032-imaging-solve-and-aim-point", "033-focus-reading-and-aid", "034-dark-and-flat-frames", "035-live-stack", "036-tracking-from-subs", "037-imaging-run", "038-track-follows-a-push", "039-mount-replies-in-step", "040-stack-waits-for-steady", "041-imaging-run-on-the-rig", "042-imaging-run-page-and-mcp", "043-imaging-abort-answers-in-time", "047-console-uses-the-database-that-fits", "051-tools-page-focuses-either-camera", "054-focus-pause-gives-camera-back", "055-nudge-arrows-follow-the-frame", "057-imaging-solve-centres-the-target", "058-preview-frames-save-nothing", "059-stack-stops-at-a-count", "062-console-keeps-a-setup-checklist", "063-console-pages-share-a-frame", "066-one-focus-button-follows-a-star", "067-goto-lands-where-it-measures", "068-stack-keeps-solved-subs-and-cores", "069-observe-shows-one-target-first", "071-console-reports-every-component", "072-console-tracks-here-and-serves-the-stack"]
---
# Drafted 2026-12-04 by the plate-solver operator seat's spec agent at the owner's ask (the
# split of 2026-11-30: 063 the page frame, 069 the Observe page, 070 the Image page, 071 the
# readings, landed, 064 the newcomer pass; the queue confirmed 2026-12-03: 063, then 069,
# then 070, drafted while 063 builds, then 064), against `main` at 7ad66b55 (063 flipped
# `ready` and building, its US14 landed), from the owner's UX decisions of 2026-11-30 and
# their old-to-new map with the owner's four answers (gap 2: a stack anywhere "so long as
# tracking is enabled"), the owner's reactions ("imaging ... scattered around"), and the
# canvas boards i-ready, i-starting, i-stacking, i-focus-pause, i-done, i-here, i-night,
# i-night-detail, w-image-ready, w-image-stacking and w-image-night. It reads 063's trio as
# flipped (on `main`) and 069's reviewed draft (`specs/069-draft` at 05b172ad, not flipped)
# by their FRs and scenarios, never by code they have not written. Every `path:line` here
# was read at 7ad66b55. No story was built: the owner's rule of 2026-12-01 probes only large
# or rule-changing stories, after review (plan.md § Prerequisites names them). Folded
# 2026-12-04 by the seat's spec agent with the owner's answers to the seven decisions (six
# as recommended; decision 3 as (b), which adds US13, Track holding where the finder camera
# points, and US14, Image's `Track here`), against the same 7ad66b55. Carved the same day:
# US7 and US13, the console's two server stories, moved to 072
# (`specs/072-console-tracks-here-and-serves-the-stack/`, run beside 063) with their FRs,
# scenarios, approvals and Rust tests; 070 keeps its story numbers (a gap at US7 and US13),
# depends on 072 landed, and folds its cynical review round 1. Re-anchored 2026-12-05 by the
# seat's spec agent on `main` d6215247 (063 and 072 landed, #525 merged, 069 flipped and not
# landed), read against 069 as flipped, and merged and fanned out for Ergane 272 (§ Clarifications,
# Session 2026-12-05). Re-anchored 2026-12-06 by the seat's spec agent on `main` d8784098, where
# 069 has landed (12 stories, #533 to #553), with the owner's two decisions of 2026-12-05 and
# 2026-12-06 (§ Clarifications, Session 2026-12-06); every `path:line` from here on is at
# d8784098 unless it says otherwise.

# Feature Specification: Image Holds the Run First

**Feature Branch**: `070-image-holds-the-run-first`

**Created**: 2026-12-04

**Status**: Draft

**Input**: The owner, 2026-11-30: imaging is "scattered around" (today's page is twelve blocks
down one page); Observe and Image get the guided treatment; a stack anywhere while Track is
on; wide layouts at HD or better, the phone first and the Surface second; the night picture
readable without leaving red. The owner, 2026-12-02: "create the code we need then modify
test design towards the new code expectations". 070 is Image's content under 063's frame.

## Clarifications

### Session 2026-12-04 (the draft)

- **What 070 is.** Image at `/imaging` (063 FR-039): the header as today, then the region
  `Target <name>` (what is being imaged, and Track's control as on Observe); the run's block
  as the boards draw it in each stage: ready (its limits, `Keep every sub`, the size estimate,
  the unfinished run's alert and a new line of the settings it will use), starting (a new
  list of the run's stages), focus pause (the Focus block inside the pause), stacking (the
  stack's picture first, then three new numbers: tracking, focus, sensor), done (why subs
  dropped, whether subs were kept, and saving the stack and its picture to this device);
  the imaging frame with `Take imaging frame`, Abort and hold to see colour, and the preview
  frames block, as today; the Stack block, today's stack outside a run, where i-here puts it;
  the rows `Focus`, `Centre`, `Calibration` and `Camera & settings`, each its state on one
  line, opening today's block in place, one at a time; `More` (Nudge, the imaging solve,
  tracking from the subs, and the Stack block's colour while a run stacks); the stack's
  picture zooming by pinch, double tap or wheel; the night picture (068's filter) with hold
  to see colour; and two columns from 64rem (w-image-*).
- **What 070 is not.** The frame (page bar, status bar, Start, Settings, Tools) is 063's;
  Observe is 069's; the newcomer words are 064's; Focus's own tool is 066's (Tools); the five
  tracking specs queued for grooming (deadband from finder noise, rate trim, 036 holds
  framing, correct between exposures, drop stretched subs) are none of 070's: where a board
  shows tracking, 070 shows today's number (`error_rms_arcsec` of tracking from the subs).
- **One general rule: the blocks stay, the page arranges.** Every block today's page shows
  stays one component with its own region, heading, words and unit tests (`ImagingRunBlock`,
  `StackBlock`, `FocusBlock`, `CentreBlock`, `CalibrationBlock`, `ImagingSolveBlock`,
  `SteeringBlock`, `NudgeBlock`, `PreviewBlock`, and the `Camera`, `Settings` and `Imaging
  frame` sections). 070 places them (rows, More, the run's place) and adds only what the
  boards add that today's page lacks. So a block's own tests hold, its controls keep their
  names (064 rewrites the words), and the tests that change are those that find a block on
  the page: they open its row or More first (owner approvals 3 to 5).
- **Departures from the boards**, each because a landed rule or this rule makes it: the header
  keeps the heading `Imaging` and `Back to console` (decision 1; 063 keeps a page's links);
  the controls keep today's names (`Take imaging frame`, not "Take frame"; `Start stacking`,
  not "Start stacking here"; `Check focus again`, decision 6); the run's ready card keeps its
  two limit fields in view (no `Change`; the settings it uses are one row away), and today's
  sentence ("Goes to the target, checks focus, ...") stands for the board's shorter one;
  `Start another run` is today's `Start imaging run`, shown under the done card as today;
  `Next target` is the top bar's Target (069 puts `Next target` on Observe); the preview
  frames block stays open where it is, not behind a `Preview` button, since 066 FR-033 shows
  another page's preview frames in it; the run's lines today's block prints stay (message,
  counts, elapsed, stacking clock) beside the new ones; the rows hold no `Tools while it
  runs` fold (w-image-stacking lists them).
- **The boards draw data the console does not answer** (decision 4): a target's altitude,
  compass point and set time ("38° SE · sets 04:12", i-ready, as 069 decision 6 found); each
  stage's own time ("GoTo on target · 0:42"); a last sub's time ("Last sub 21:58:04"); when
  cloud came ("cloud at 22:10"); a centring's limit ("correction 2 of 3": the run keeps
  `tries`, `offset_arcsec` and `tolerance_arcsec`, `crates/finder/web/src/api.ts:581`); and
  Track "steady" (no such state, 069). 070 shows what the console answers.
- **i-here and the console today.** Track needs a selected target ("no target is selected",
  `crates/finder/src/session.rs:1113`, for a request without `here`), so the board's "No target · Track holds this spot"
  needs a server change (decision 3 (b), answered: 072's US2 and US3). Today's stack outside a run needs no Track
  (`crates/finder/src/imaging/stack/service.rs:355-470` refuses only bad options, a running
  run's count, a camera not ready, no solver and an exposure in progress) and takes subs
  wherever the mount points, Track holding a target or a push it follows (038). 070 places it
  where i-here does, with `Track here` beside its line (US14).
- **Saving to this device is new** (i-done): no route served a stack's saved files at
  7ad66b55 (072 FR-001 adds `GET /api/imaging/stack/stack.fits`, `crates/finder/README.md:484`);
  the stack's picture is served
  (`GET /api/imaging/stack/preview.jpg`, a colour JPEG at most 1920 wide,
  `crates/finder/README.md:483`). Decision 2; 072's US1 serves the FITS.
- **The zoom of i-night-detail** asks the console for a full-resolution crop; no route cuts
  one from a stack (058's crop is a preview frame's brightest part,
  `crates/finder/src/imaging/routes.rs:245-263`). Decision 2's sibling, decision 7.
- **The phone's first screen** (lesson 5, decision 5): 063's top bar and status bar take the
  top and its page bar the window's last 3.5rem (063 FR-011, FR-012). Image's first screen
  holds, at 390 by 844 and 412 by 915: ready, the heading, the target's heading and `Start
  imaging run`; starting, the list `Run stages` and `Stop imaging run`; focus pause, `Check
  focus again` and `Go anyway`; stacking, the stack's picture and the run's count line;
  done, `Save picture`. US10's browser test measures each against the page bar's top.

### Session 2026-12-04 (the owner's answers)

- **The answers.** 1 (a), 2 (a), 4 (a), 5 (a), 6 (a) and 7 (a), as recommended; 3 **(b)**,
  asked twice with the same answer: Track with no target holds where the finder camera's
  last live solve points. Decision 7's full-resolution crop stays a later option.
- **One general rule for decision 3 (b): a here hold is a Track run whose target is a
  place.** `POST /api/track` `{"on":true,"here":true}` gives Track, as its target, the J2000
  place of the finder camera's latest live solve (072 FR-003). Everything else Track does already
  works on a target's place, so it is today's with no list of side effects: the tracker holds
  the place, 038's push check follows a push from it, the readout reads it, and Track off,
  Stop, a GoTo with Track on, a run's start and Track's own endings end it, while selecting a
  target leaves it on (072 FR-005, FR-008). 072's US2 changes only where Track's place comes from and
  its US3 adds `track.here` to the session (072 FR-007); US14 adds Image's `Track here` and its header
  (FR-028, FR-029).
- **The design points**, each the simplest rule the code allows (072 builds points 1 to 6
  and 8, and its Clarifications fold review round 1's changes to them). (1) The place is the
  session's latest pointing while it is a live one at most five console seconds old (the
  guidance's staleness rule, `crates/finder/src/pushto.rs:203`); else a 409 that says which.
  (2) `here` holds where the finder camera points whether or not a target is selected:
  `here` means here; without it the request is today's. (3) A push is followed by 038's
  mechanism unchanged (`crates/finder/src/session.rs:1393-1553` reads the tracker's place,
  whatever it is); 070 adds no push rule, so the owner's rule of 2026-11-28 (every push
  followed, back only when asked) holds for a here hold wherever it holds for a target.
  (4) Track off, Stop, a GoTo with Track on (067 decision 4 (b)), a run's start and Track's
  own endings end it as today; selecting a target leaves it on (038 decision 10); a second
  `here` holds where the finder camera points then (with no push held it changes nothing,
  today's no-op). (5) The session's `track` keeps `target` (the place, `id` `here`) and gains
  `here` with the place held and its constellation, additive: a run asked without `here`
  reads as today, so no fixture or golden changes. (6) The MCP is left alone: the
  constitution and `docs/adr/` hold no page and MCP parity rule (the glossary's MCP client
  "passes the same guards as the page"); MCP session reads carry `track.here` as every read
  does. (7) Image's control is `Track here` in the Stack block, after its line `… Turn Track
  on first.`; Image's header reads `No target · pointing at <constellation>` while Track
  holds here; Observe is 069's (since 2026-12-05, 069 FR-009 and US5-S8: with no target and
  Track on with `here`, its region `Pointing` holds Track's control, and TrackControl, shared,
  reads `Tracking <ra_text> <dec_text> · <constellation name>` from `track.here` on both
  pages, in place of `Tracking here`); i-here's place line (`05h 41m 02s · −02° 10′ · solved
  1 s ago`) and its `Track holds this spot` paragraph are not drawn: Track's line names the
  place, Observe's `Pointing` region gives it too, and 064 owns the words. (8) A hold by J2000 RA and Dec:
  the tracker turns it into axis rates as it turns a target's; no alt-az or equatorial code.
  (9) None of the five tracking briefs comes in.

### Session 2026-12-05 (re-anchored on 063 and 072 as landed, read against 069 as flipped, merged and fanned out)

At the seat's direction (its brief of 2026-12-05; the owner said yes that day to regrouping
070 for side-by-side builds against 069 as flipped). Behaviour the owner chose is unchanged
but where an item says so:

- **The base.** `main` d6215247: 063 (26 stories) and 072 have landed and #525 has taken the
  page's build out of git; 069 is flipped and building, not landed. Every `path:line` was
  mapped from 7ad66b55 through `git diff`, and every cite into a file 063 or 072 rewrote and
  every approval's "from" was read again at the head. 069 is read by its FRs and scenarios
  as flipped, with its new story keys (its § Clarifications, Session 2026-12-05):
  TrackControl's `readout` is 069 US6 (FR-012), its edits of `NudgeBlock.test.tsx` and
  `nudge.spec.ts` are 069 US8, and its Playwright name is `**/observe-page.spec.ts` (069
  US11). Every "from" that rests on 069 is read again once 069 lands.
- **Track during a hold reads 069's words.** 069 FR-009 and US5-S8 give TrackControl, while
  Track is on with `here`, the status `Tracking <ra_text> <dec_text> · <constellation name>`
  from `track.here`, and add `SessionTrackHere` and `SessionTrack.here` to `api.ts`. Image
  shows the same control, so US14-S1 and US14-S4 read those words in place of `Tracking
  here`, HERE carries 072 FR-007's `ra_text` and `dec_text`, FR-029 says so, and US14 adds
  only `postTrack`'s optional `here` to `api.ts`. The words are 069's control's; Image's
  behaviour is otherwise as the owner chose.
- **Fixtures as the console sends them.** UNTARGETED carries no `track`: the session has none
  before the first Track-on (`crates/finder/src/session.rs:742-744`) and never a `track`
  without its `target`. US14-S2's fourth render is PAIRED with no `track`.
- **No committed page build** (#525). No story writes `crates/finder/web/dist`; the `test`
  gate builds the page first and `npm run e2e` builds it again.
- **063's design-file test** (#534). #534 rewrites `designFile.test.ts`: the test now
  checks FR-044's five placements, each frame entry named once, and that no description
  puts a part on Setup. US12 does not edit it: its new and rewritten
  design entries put no part on Setup, so the test passes unchanged (owner approval 2), and
  #534 merges before the flip (plan.md § Prerequisites).
- **Merged at the 64 KiB line and fanned out** (Ergane 272). Stories that would write one
  component side by side merge, keeping the lower key: US8 into US6 (its S1 to S3 are now
  US6-S5 to S7: `StackBlock`'s `saves` beside US6's `picture`, the done card beside the
  figure) and US11 into US10 (its S1 and S2 are now US10-S4 and S5: one browser lane and its
  helpers). Every FR is kept. FR-013, the numbers, moves from US6 to US5, the run block's
  story, as US5-S5; its check leaves US6-S1. US1 builds all of FR-001, the rows a run hides
  included (new US1-S5), so US5 and US6 do not edit the list. US6-S1 also reads the region
  `Target M42` before the figure and `Camera & settings` in the list while a run stacks, so
  US6 builds on US2 and US4. The views and sessions the stories share are in US1's
  `imageViews.ts` and US14's here views in its own `imageHere.ts`; the Playwright name (owner
  approval 1) is US1's, so the two browser lanes need no edge for it. US9, the zoom, stays its
  own story after US6: it writes only `StackPicture.tsx`, which no story beside it writes.
  The graph names what each edge carries (§ Work Graph): ten stories, width 4, longest
  chain 6.
- **The fan-out's narrow review, folded** (the seat's decisions, 2026-12-05). US6 waits on
  US5 (both add an import at the top of `ImagingRunBlock.tsx`) and US14 on US10 (US10 wraps
  the figure that stands beside the no-run Stack block whose line US14 edits): the longest
  chain becomes 6, accepted. US2 and US3 stay side by side, a rerun accepted if their edits
  meet at the list's end. Three checks that the rows would leave empty gain a row check
  (owner approvals 3 and 4); a row's button is taken by its name and `aria-expanded`; HERE
  carries PAIRED's `readout`.
- **No probe builds** (the owner's rule of 2026-12-04): plan.md § Prerequisites no longer
  lists any. A short re-anchor follows 069's landing.

### Session 2026-12-06 (re-anchored on 069 as landed; wave 2 pre-staged; builders)

At the seat's direction (its brief of 2026-12-06), with the owner's two decisions below.
Behaviour the owner chose is unchanged; no scenario, FR or approval changes meaning.

- **The base.** `main` d8784098: 069 has landed (its 12 stories, #533 to #553) and #534 is
  merged. Every `path:line` into a file 069 changed was mapped from d6215247 through `git
  diff` and read again by hand: the run's `centring`
  (`crates/finder/web/src/api.ts:581`), the run (`crates/finder/web/src/api.ts:555-589`),
  `postImagingRunContinue` (`crates/finder/web/src/api.ts:623-629`) and `StackView`
  (`crates/finder/web/src/api.ts:697-714`); the time words
  (`crates/finder/web/src/components/GuidanceBlock.tsx:204-206`); the Image cases of the
  Nudge tests (`crates/finder/web/src/components/NudgeBlock.test.tsx:137-155`,
  `crates/finder/web/e2e/nudge.spec.ts:173-178`), below 069 US8's edits; TrackControl's
  `on` (`crates/finder/web/src/components/TrackControl.tsx:36`); and the JSON import with
  its attribute, which 069 US11 moved to `crates/finder/web/e2e/observe-page.spec.ts:7`. Every
  "from" that rested on 069 holds as landed: TrackControl's `readout` prop and its here
  words (`Tracking <ra_text> <dec_text> · <constellation name>`, which US14-S1 and US14-S4
  read), `SessionTrackHere`, the glob `**/observe-page.spec.ts` beside which approval 1's
  goes, and the Image cases of the two Nudge tests, which 069 left as they were. 069's
  design edits touch none of the sections and entries US12 rewrites, and its
  `observeWords.test.ts` forbids three words in `DESIGN.md` that US12 does not use (owner
  approval 2).
- **Wave 2 shares no `ImagingPage.tsx`** (the owner, 2026-12-05: "yes do that"). On the
  deployed worker a story that a sibling's landing ejects is rebuilt from scratch, and 069
  paid such full rebuilds, mostly over import blocks. US1 now
  adds to `ImagingPage.tsx` two components of its own, each imported and rendered:
  `ImageHeader` (`ImageHeader.tsx`), today's header unchanged, given the view, the session
  and `onChange` that US4 reads; and `ImageMore` (`ImageMore.tsx`), which renders its
  children as they are and holds, last in `main`, today's Nudge, imaging solve and
  tracking-from-the-subs blocks with today's props. US3 then adds the button `More` and its
  region inside `ImageMore.tsx`, and US4 the row and the target inside `ImageHeader.tsx`;
  neither writes `ImagingPage.tsx`, and US2 is its one writer in the wave. Between US1 and
  US3 the three blocks show as today at the page's end: every existing test that reads
  their place still passes there, and the two that ordered Focus and Centre against the
  imaging solve are US1's own edits already (plan.md § Shapes). US1 grows to about 76 % of
  the line.
- **Builders** (the owner, 2026-12-06: "Yes leave it as it is"). US2, US4 and US9 build on
  Ergo (`persona: ergo-implementer`) and the rest on Sol; at most two Ergo stories are ready
  at once; in wave 2, whose longest chain runs through US2 on Ergo, the Sol story US3 stays
  before US5 in this file's order, which is the order ready stories start in (§ Work
  Graph).

## Owner decisions

The owner answered all seven on 2026-12-04; each is marked with the option taken, and the
scenarios follow the answers.

1. **Image's heading** (FR-005). (a) **Keep the header: heading level 1 `Imaging` and
   `Back to console`, on one row; the target is the level-2 heading of the region `Target
   <name>` under it.** Image holds the run, a stack and the camera's tools; its target line
   would read as Observe's (069 FR-013), and with the imaging camera off it has no other
   name. (b) The target as the level-1 heading, as on Observe: the boards' look; 063's
   US2-S3, US2-S5, US9-S2, US13-S4 and 069's US10-S2 find Image by the heading `Imaging` and
   change with it (about seven checks in five files 063 and 069 write). **Recommended: (a).**
   **Answered (owner, 2026-12-04): (a).**
2. **Saving to this device** (FR-016, FR-017, US6, drafted as US8; the route is 072's US1). (a)
   **`Save picture` downloads the stack's picture the console already serves (page only),
   and `Save stack (FITS)` a new route, `GET /api/imaging/stack/stack.fits`: the latest ended
   stack's saved FITS file, `404` while none.** One server story (drafted as US7, now 072's
   US1, about 8 KB: the route, two Rust tests and a README row); the file is a 32-bit float
   colour cube (`crates/finder/src/imaging/fits.rs:53`), about 195 MB for a full-sensor stack
   of the imaging camera (4944 by 3284 by 3 planes by 4 bytes), so the phone's download is
   long and the Surface the likelier place to save it. (b) `Save picture` only; the FITS stays
   on the console and the done card names its folder (today's words). **Recommended: (a).**
   **Answered (owner, 2026-12-04): (a).**
3. **A stack where the mount points** (i-here; FR-012, FR-017). (a) **Today's Stack block is
   the stack here: after the imaging frame while no run is active, `Start stacking` takes
   subs wherever the mount points, its count (059) or a press stops it, and its line says
   to turn Track on first (today's words); with Track holding a target or a push it follows
   (038), that is any place.** Page only. (b) Also a server change: Track with no target
   holds where the finder camera's last live solve points (`POST /api/track`
   `{"on":true,"here":true}`, additive: without `here` nothing changes); about one Rust story
   of 12 KB, a new Track state rule (a probe), and the board's "No target · pointing at
   Orion" header. (c) The board in full: a run here (`POST /api/imaging/run`
   `{"here":true}`: no GoTo, no centring, the focus check first, minutes as a limit): about
   two server stories, the run's states and the MCP tool's arguments with them.
   **Recommended: (a)**, with (b) its own spec beside the tracking briefs if wanted.
   **Answered (owner, 2026-12-04): (b)**, asked twice with the same answer: (a)'s Stack block
   stays and gains `Track here`; the server story, drafted as US13, is 072's US2 and US3
   (probed: about 40 KB as those two stories, the 12 KB above being a raw estimate); US14 the
   page; (c) stays a later option.
4. **What the console does not answer** (Clarifications). (a) **Leave it out: the target's
   line is its name; the stages carry the run's own `focus` and `centring`; the numbers are
   tracking, focus and sensor.** (b) Server additions first (stage times in the run, a last
   sub's time in the stack, a set time for a pointable target): about two stories more,
   Rust tests that compare the run's view. **Recommended: (a).** **Answered (owner,
   2026-12-04): (a).**
5. **The phone's first screen while a run stacks** (FR-019). (a) **The stack's picture first,
   then the run's block: at 390 by 844 the picture and the count line are on the first
   screen and `Stop imaging run` one scroll below** (063's bars take about 120 px a phone).
   (b) `Stop imaging run` above the picture: every control on one screen, the picture
   pushed down. **Recommended: (a)** (i-stacking's order; Stop is rare and asks a second
   tap anyway). **Answered (owner, 2026-12-04): (a).**
6. **The focus pause's buttons** (FR-009). i-focus-pause draws three (`Go on with the run`,
   `Check again`, `Go anyway`); the console has two (`POST /api/imaging/run/continue` with
   `anyway` false or true, `crates/finder/web/src/api.ts:623-629`). (a) **Today's two,
   `Check focus again` and `Go anyway`, with the Focus block in the pause.** (b) The board's
   names for the same two. **Recommended: (a)** (064 owns the words). **Answered (owner,
   2026-12-04): (a).**
7. **The zoom** (FR-018). (a) **Page only: pinch, double tap or the wheel zoom the picture
   the page holds (the stack's picture, at most 1920 wide) up to 4 times, a drag pans.**
   (b) i-night-detail's full-resolution crop: a route that cuts a crop of the stack's sum
   around a point, and a page that asks for it at each zoom: about one Rust story of 15 KB
   and a fetch rule. **Recommended: (a)**; the phone shows about 1050 device pixels across,
   so the 1648-pixel picture of a full-sensor stack already holds more than the screen.
   **Answered (owner, 2026-12-04): (a).** A full-resolution crop route stays a later option,
   additive (a new GET route, and the page fetching a crop past some zoom): 070's page-only
   zoom does not block it, and it goes on the carry-forward list, not in 070.

## Owner approvals

Flipping this spec to `ready` approves the answers to the owner decisions and the following,
each edit to an existing test given as test, from, to and why; plan.md § Test impact counts
them. No golden, recorded fixture (`crates/finder/web/src/test/fixtures/`), `scripts/ci/`,
`.github/`, `ergane.yaml` or `CODEOWNERS` file changes, and no file under `crates/` outside
`crates/finder/web/` changes (the console's FITS route and Track's `here` are 072's, its
approvals 1 and 2, landed before 070). Line cites are at `main` d8784098, where 063, 072 and
069 have landed: every "from" is the landed test's, 069's edits of the same files included.
Each edit may also remove an import or a helper its own change leaves unused
(`noUnusedLocals`), and nothing else.

1. **The Playwright configuration** (US1): the `simulate` project's `testMatch` gains
   `**/image-*.spec.ts` and the `default` project's `testIgnore` the same glob, beside 069's
   `**/observe-page.spec.ts` (069 owner approval 1, US11; landed at
   `crates/finder/web/playwright.config.ts:89` and `crates/finder/web/playwright.config.ts:62`);
   no project or server is added. The
   glob matches no landed file (`imaging-*.spec.ts` is not `image-*`); US1 makes the edit so
   that US10's and US14's browser files both run on `simulate` and neither story edits the
   configuration.
2. **The words** (US12): `DESIGN.md`'s `### Imaging page — built` says the page's order
   (header, target, run, imaging frame, preview frames, Stack, the rows, More), the run's
   stages and numbers, the stack's picture with its zoom and saves, and the two columns from
   64rem; `### Focus block — built`, `### Calibration block — built`, `### Stack block —
   built` and `### Tracking from the subs — built` say where each now sits (a row, More), and
   the Stack block's section names its `Track here` (decision 3 (b));
   `.impeccable/design.json` gains `Image Rows`, `Stack Picture` and `Image More` and its
   `Imaging page`, `Focus block`, `Calibration block`, `Stack block` and `Tracking from the
   subs` descriptions say the new places. Every sentence and entry an existing test reads
   stays, and each of those tests runs unchanged:
   `The Focus block has one button, Focus, which follows one focus star`
   (`crates/finder/web/e2e/imaging-focus-star.spec.ts:72`), the Focus block entry's `one
   button`, `Rough` and `the focus star` (`crates/finder/web/e2e/imaging-focus-star.spec.ts:76-79`), `### Imaging run — built` and one
   `Imaging run` entry (`crates/finder/web/src/components/ImagingRunBlock.test.tsx:364-372`),
   the night picture's sentence (`crates/finder/web/src/nightPicture.test.ts:63-68`), and
   every sentence and entry 063's `frameWords.test.ts`, `designPlaces.test.ts` and
   `designFile.test.ts` (063 US8, US25, US15; `designFile.test.ts` as #534 leaves it) and
   069's `observeWords.test.ts` (069 US12, landed: its three headings and three entries once
   each, and none of `survey view`, `first-run` or `frame chip` anywhere in `DESIGN.md`,
   words US12 does not use) read. 069 US12's own edits of the two files touch none of the
   sections and entries named here. Since #534, `designFile.test.ts` checks, beside 063
   FR-044's five placements and each frame entry named once, that no design description
   puts a part on Setup (no `on`, `in`, `to`, `from`, `under` or `and` before `Setup` but in
   the name `Setup MCP Section`, and no `Setup page`). (US12) The
   descriptions 070 adds (`Image Rows`, `Stack Picture`, `Image More`) and rewrites
   (`Imaging page`, `Focus block`, `Calibration block`, `Stack block`, `Tracking from the
   subs`) put no part on Setup, so that test passes unchanged; US12 edits no existing test.
3. **The rows** (US1, US2). Why for each: the block opens from its row (FR-001); each check
   stays, made after the row's press, and an order check is kept against the parts whose
   place 070 keeps (the region `Imaging frame`, the list `Image tools`).
   - (US1) `crates/finder/web/src/components/FocusBlock.test.tsx:118-138`: its first read
     waits for the region `Imaging frame` (was: `Imaging solve`, which US3 moves into More),
     then it presses the button `Focus` of the list `Image tools`; from the region `Focus`
     after the region `Imaging solve` to the region `Focus` inside the list item of the row
     `Focus`, after the region `Imaging frame`; every check inside the region as it is.
   - (US1) `crates/finder/web/src/components/CentreBlock.test.tsx:163-173`: its first read
     waits for the button `Centre` of the list `Image tools` and presses it (was: the region
     `Centre`); from `Centre` after `Imaging solve` to `Centre` inside its row's item;
     `Centre M42` as it is.
   - (US1) `crates/finder/web/src/components/CalibrationBlock.test.tsx:143-155` (an
     `it.each` of six views, READY the one ready): in its READY row, wait for the list `Image
     tools` and add no button `Calibration` in it (a ready view without `calibration` has no
     Calibration row, FR-001); the other five rows and no region `Calibration` as they are.
     Why: with the block behind its row, no region `Calibration` holds whatever the view
     carries; the row is the check's subject now.
   - (US1) `crates/finder/web/src/components/CalibrationBlock.test.tsx:157-169`: press the
     row `Calibration` first; from after `Imaging frame` and `Focus` to after the region
     `Imaging frame` and the row button `Focus`; one region as it is.
     `crates/finder/web/src/components/CalibrationBlock.test.tsx:401-441` (US9-S6, the render
     at `crates/finder/web/src/components/CalibrationBlock.test.tsx:416`): press the row `Calibration` after the first read; every check as it is.
   - (US1) `crates/finder/web/src/components/StackBlock.test.tsx:368-379`: from the region
     `Stack` after the region `Calibration` to the region `Stack` before the list `Image
     tools` (the row `Calibration` is there); one region as it is.
   - (US1) `crates/finder/web/e2e/imaging-focus-star.spec.ts:33`: press the button `Focus`
     (exact) of the list `Image tools` before taking the region `Focus`.
   - (US1) `crates/finder/web/e2e/solve-centre.spec.ts:151` and
     `crates/finder/web/e2e/solve-centre.spec.ts:190`: press the row
     `Centre` (exact) before taking the region `Centre`.
   - (US2) `crates/finder/web/src/components/ImagingPage.test.tsx:202-222`,
     `crates/finder/web/src/components/ImagingPage.test.tsx:224-250`, `crates/finder/web/src/components/ImagingPage.test.tsx:252-260`,
     `crates/finder/web/src/components/ImagingPage.test.tsx:262-271`, `crates/finder/web/src/components/ImagingPage.test.tsx:273-281`,
     `crates/finder/web/src/components/ImagingPage.test.tsx:283-291`, `crates/finder/web/src/components/ImagingPage.test.tsx:293-304`,
     `crates/finder/web/src/components/ImagingPage.test.tsx:508-528`, `crates/finder/web/src/components/ImagingPage.test.tsx:530-547` and
     `crates/finder/web/src/components/ImagingPage.test.tsx:549-558`: press `Camera & settings` after the first read (a helper `openCamera`), so
     the regions `Camera` and `Settings` and their fields are there; in `crates/finder/web/src/components/ImagingPage.test.tsx:530-547` the region
     `Camera` is found after the press and again after the failed read (the row stays open).
   - (US2) `crates/finder/web/src/components/ImagingPage.test.tsx:173-188` (an `it.each` of
     the four views not ready) and `crates/finder/web/src/components/ImagingPage.test.tsx:190-199`
     (the state error): beside no region `Settings`, add no list `Image tools`; the status or
     alert words and no region `Imaging frame` as they are. Why: with the settings behind
     their row, no region `Settings` holds whatever the view; no list is the check that the
     camera's tools are not offered while it is not ready.
   - (US2) `crates/finder/web/src/components/ImagingRunBlock.test.tsx:342-361`: from the
     region `Imaging run` before the region `Camera` to before the list `Image tools`.
   - (US2) `crates/finder/web/e2e/imaging.spec.ts:34-38` (`openImaging`, with 063 US18's
     `exact: true`), `crates/finder/web/e2e/imaging-preview.spec.ts:34-38` (the same) and
     `crates/finder/web/e2e/solve-centre.spec.ts:59-64`: from waiting for the region
     `Camera` to hold `simulated imaging camera` to waiting for the button `Camera &
     settings` (exact) described by text beginning `simulated imaging camera`;
     `crates/finder/web/e2e/imaging.spec.ts:51-52`, `crates/finder/web/e2e/imaging-preview.spec.ts:59-61`
     and `crates/finder/web/e2e/imaging-preview.spec.ts:131-133`: press `Camera & settings` before the exposure's textbox.
4. **More** (US3). Why: Nudge, the imaging solve and tracking from the subs open under More
   (FR-004).
   - `crates/finder/web/src/components/ImagingSolveBlock.test.tsx:220-259`: press `More`
     first; `Imaging solve` after `Imaging frame` as it is.
   - `crates/finder/web/src/components/NudgeBlock.test.tsx:137-155` (below 069 US8's
     `openNudge` at its lines 28-35 and the three calls in the guidance block's cases, which
     070 leaves alone): press `More` after the first read in each of its two renders; the
     order and `imaging_camera` as they are.
   - `crates/finder/web/src/components/SteeringBlock.test.tsx:252-261`: press `More` first;
     after `Stack` and the two reads as they are (a press reads nothing).
   - `crates/finder/web/src/components/FocusBlock.test.tsx:140-148`: from waiting for the
     region `Imaging solve` to waiting for the region `Imaging frame`; no region `Focus` as
     it is, and no button `Focus` in the list `Image tools` (with the block behind its row,
     no region `Focus` holds whatever the view; the row is the check's subject now).
   - `crates/finder/web/e2e/nudge.spec.ts:173-178` (055 US5-S8; below 069 US8's `beforeEach`,
     which opens Observe's Nudge at its lines 77-81 and which 070 leaves alone): press `More`
     (exact) before the region `Nudge`.
   - `crates/finder/web/e2e/solve-centre.spec.ts:75-104` (`takeAndSolve`): press `More`
     (exact) when its `aria-expanded` is `false`, before the region `Imaging solve`.
5. **The stack's picture** (US6). Why: the stack's picture is the page's one figure `Stack
   picture` (FR-010, FR-011).
   - `crates/finder/web/e2e/stack.spec.ts:33` and `crates/finder/web/e2e/stack.spec.ts:43`: the picture `Stack of …` and `Hold to
     see colour` from the region `Stack` to the figure `Stack picture`; the region's buttons
     and status as they are.
   - `crates/finder/web/e2e/stack-count.spec.ts:42`: the picture from the region `Stack` to
     the figure `Stack picture`.
6. **Track here on Image** (US14, decision 3 (b)): US14 adds `postTrack`'s optional `here`
   (072 FR-003) to `postTrack` (`crates/finder/web/src/api.ts:1227`), where 069 US5 added
   `SessionTrackHere` and `SessionTrack`'s `here` (072 FR-007,
   `crates/finder/web/src/api.ts:395-407`) (`postTrack(on)` sends today's body, which
   `crates/finder/web/src/components/TrackPush.test.tsx:70` and
   `crates/finder/web/src/components/TrackPush.test.tsx:85` read) and `StackBlock`'s optional
   `track`; no existing test edited.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The page's Vitest scenarios run in `npm test` and its browser
  scenarios in `CI=1 npm run e2e`, in `crates/finder/web`. No scenario needs hardware or a
  network.
- **The Image rig** (`crates/finder/web/src/test/image.ts`, US1 writes it and no later story
  does): `image(view, options?)` stubs `fetch` to answer by path (the URL
  before any `?`): `GET /api/imaging` with `view`, or with the next of `options.views` in
  order, the last repeated; any other request `200` with the same view's JSON (as
  `crates/finder/web/src/components/ImagingPage.test.tsx:69-77` answers every route); every
  request is kept as its method, URL and body; then it renders `<ImagingPage
  night={options.night ?? false} onBack={() => {}} session={options.session}
  onChange={options.onChange} />` with real timers. A scenario finds its first element with
  `findBy…` (the first read). **Presses** means `fireEvent.click`. The views and sessions
  below live in `crates/finder/web/src/test/imageViews.ts` (US1 writes every one, since
  several lanes read them, and no later story writes the file), which imports no test
  library and at run time only `session-track.json`, with the JSON attribute, so the browser
  tests import them too (plan.md § Plan traps 3); PLACE, HERE and HERE_M42, which only US14
  reads, live in US14's own `crates/finder/web/src/test/imageHere.ts`.
- **The times.** `TIME` is `Date.parse("2026-01-16T02:00:00Z") / 1000`
  (`crates/finder/web/src/test/targets.ts:67`). Times are asserted by their `<time>`
  element's `dateTime`.
- **The views.** READY is the view of `crates/finder/web/src/components/ImagingPage.test.tsx:31-58`
  (the simulated imaging camera, 1236 × 822 px, RGGB, gain 120, offset 10, binnings 1 and 2,
  a cooler; sensor 20.0 °C, cooler off; exposure 1000 ms), copied. FOCUSED is READY with
  `"focus":{"unit":"px","record":{"tonight":{"value":2.41,"at":TIME-1200}}}`. DARK is
  `{"id":"dark-1","kind":"dark","made_at":TIME-3600,"frames":20,"checked":true,"gain":120,
  "offset":10,"binning":1,"set_temp_c":null,"temp_c":20,"exposure_ms":5000,"bad_pixels":12,
  "label":null,"imaging_angle_deg":null}`. SOLVED is READY with `"frame":{"id":3,"state":
  "saved","purpose":"frame","exposure_ms":2000,"width":1236,"height":822,"preview":
  "/api/imaging/frames/3/preview.jpg"}` and `"solve":{"frame_id":3,"state":"solved",
  "requested_at":TIME,"solver":"astap","hint":{"source":"target","radius_deg":2},
  "ra_deg":83.82,"dec_deg":-5.39}`. ROWS is SOLVED with FOCUSED's `focus` and
  `"calibration":{"masters":[DARK]}`.
- **The sessions.** PAIRED is 063's paired session (`paired`,
  `crates/finder/web/src/test/frame.ts:11`, copied, since that module imports Vitest): `base` of
  `crates/finder/web/src/test/fixtures/session-track.json` (a connected scope node and mount,
  M42 as the target, Track `tracking` M42 with `wanted` true and a readout) with
  `mount.moving` false. UNTARGETED is PAIRED with `"target":null` and no `track`
  (Track never turned on: the session carries no `track` before the first Track-on,
  `crates/finder/src/session.rs:742-744`). PLACE is `{"id":"here","messier":null,"common_names":[],"code":
  "Place","kind":"Place","family":"star","ra_deg":83.82,"dec_deg":-5.39,"constellation":
  "Ori","major_arcmin":null,"minor_arcmin":null,"pa_deg":null,"mag":null}` (072 FR-004's place).
  HERE is UNTARGETED with `"track":{"wanted":true,"state":"tracking","target":PLACE,
  "readout":PAIRED's track.readout,"push":{"state":"following","ra_deg":84.05,
  "dec_deg":-3.6,"at":TIME},"here":{"ra_deg":84.05,"dec_deg":-3.6,"ra_text":"05h 36m 12s",
  "dec_text":"−03° 36′ 00″","constellation":{"abbr":"Ori","name":"Orion"}}}` (072
  FR-007's fields; the texts as the console writes a place, `crates/finder/src/sky.rs:279-303`;
  the `readout` the console sends while the tracker is active,
  `crates/finder/src/session.rs:170-172`); HERE_M42 is HERE with PAIRED's `target` (M42).
- **The runs** (042's shape, `crates/finder/web/src/api.ts:555-589`). RUN is `{"id":
  "2026-01-16T02-00-00Z-M42","by":"page","target":{"id":"NGC 1976","name":"M42",
  "ra_deg":83.82,"dec_deg":-5.39},"started_at":TIME,"elapsed_s":130,"settings":{"subs":null,
  "duration_s":7200,"keep_subs":false},"subs":{"stacked":0,"dropped":{}}}` with:
  SLEWING `"state":"slewing","message":"Going to M42."`; CENTRING `"state":"centring",
  "focus":{"verdict":"good","reading":2.41,"record":2.38,"unit":"px"},"centring":{"tries":2,
  "offset_arcsec":41.3,"tolerance_arcsec":20},"message":"Centring M42: 41.3″ off,
  correction 2."`; PAUSED `"state":"focus_pause","elapsed_s":1560,"subs":{"stacked":312,
  "dropped":{}},"focus":{"verdict":"clearly_out","reading":3.12,"record":2.41,"unit":"px"},
  "pause_ends_at":TIME+1650,"message":"Focus is clearly out: stars are 3.1 px across against
  a record of 2.4 px. Turn the focuser while watching the focus aid below, then check focus
  again or go on anyway."`; STACKING `"state":"stacking","elapsed_s":3360,
  "stacking_since":TIME+120,"subs":{"stacked":648,"dropped":{"not_solved":8,"soft":4}},
  "focus":{"verdict":"good","reading":2.5,"record":2.41,"unit":"px"},"message":"Stacking
  M42: 648 stacked, 12 dropped."`; ENDED `"state":"ended","elapsed_s":7320,"subs":
  {"stacked":1396,"dropped":{"not_solved":30,"soft":14}},"folder":
  "runs/2026-01-16T02-00-00Z-M42","ended":{"reason":"duration_limit","at":TIME+7320,
  "message":"Imaging run done: the two hours are up.","saved":true,"track_on":true},
  "message":"Imaging run done: the two hours are up."`.
- **The stacks** (035's shape, `crates/finder/web/src/api.ts:697-714`). DROPS is every key
  of `StackDropped` at 0. LIVE is `{"state":"stacking","id":"2026-01-16T02-00-00Z-M42",
  "started_at":TIME+120,"options":{"reject":true,"focus_gate":true,"gains":[1,1,1],
  "stretch":10},"taken":660,"stacked":648,"queued":0,"dropped":DROPS with not_solved 8 and
  soft 4,"exposure_s":3240,"preview":"/api/imaging/stack/preview.jpg?n=648"}`. DONE is LIVE
  with `"state":"ended","stacked":1396,"dropped":DROPS with not_solved 30 and soft 14,
  "exposure_s":6980,"preview":
  "/api/imaging/stack/preview.jpg?n=1396","ended_reason":"stopped","files":{"fits":
  "runs/2026-01-16T02-00-00Z-M42/stack.fits","png":"runs/2026-01-16T02-00-00Z-M42/stack.png",
  "json":"runs/2026-01-16T02-00-00Z-M42/stack.json"}`. ALONE is DONE with `"id":
  "2026-01-16T03-00-00Z"` and its three files under `runs/2026-01-16T03-00-00Z/`. STEER is
  `{"smear_px":1,"on":true,"step_share":0.5,"rate_share":0.5,"source":"subs","holding":true,
  "steady":true,"waiting":false,"subs":648,"dropped_not_steady":0,"limited":false,
  "over_limit":false,"error_rms_arcsec":3.24}`.
- **The run views.** V_SLEWING and V_CENTRING are READY with that run; V_PAUSED is FOCUSED with
  PAUSED; V_STACKING is READY with `"status":{"temp_c":-10,"cooler_power":40,"set_temp_c":-10,
  "exposing":true}`, STACKING, `"stack":LIVE` and `"steering":STEER`; V_ENDED is READY with
  ENDED and `"stack":DONE`; V_STACKED is READY with `"stack":ALONE` and no run.
- **The simulate console** is the Playwright project `simulate`'s server, which 063's
  `kind-simulate` gives the imaging kind and waits on until `GET /api/setup` holds
  `solving_at` (063 US17), so `page.goto("/imaging")` opens Image (063 FR-042); the files
  `e2e/image-*.spec.ts` run there one at a time (owner approval 1). **Set in the browser**
  means the test sent `PUT /api/session` `{"site":{"lat_deg":40,"lon_deg":-75},"target":
  "M42","min_alt_deg":15}` and then `page.goto("/imaging")`. **Answered V** means the test
  answers, by `page.route`, `GET /api/imaging` (that path, no query) with V's JSON and `GET
  /api/imaging/stack/preview.jpg` (any query) with an `image/svg+xml` picture 1236 by 822
  of grey `#808080` holding a white disc; every other request reaches the console. **Aimed
  with no target in the browser** means the test sent `POST /api/track` `{"on":false}`, `PUT
  /api/session` `{"site":{"lat_deg":40,"lon_deg":-75},"target":null,"min_alt_deg":15,
  "camera_settings":{"exposure_ms":200,"gain":1}}`, `POST /api/sim/telescope`
  `{"alt_deg":50,"az_deg":120}` and `POST /api/sim/frames` `{"running":true}`, waited until
  `GET /api/session` holds `model.syncs` above 0 and `pointing.source` `live` (the steps of
  `crates/finder/web/e2e/tracking.spec.ts:42-57`, less its imaging camera and its model
  reset, with no target), and then `page.goto("/imaging")`; the test turns Track off after
  it.
- **Above the page bar**: the element's bounding box's bottom is at or above the top of 063's
  navigation `Pages` (063 FR-011). **Fits** means `document.documentElement.scrollWidth` is at
  most the viewport's width. **Not red by day** and **red at night**: a screenshot's pixels off
  night red, counted as `crates/finder/web/e2e/imaging.spec.ts:7-24` counts them, more than
  10,000 by day (the day page is not red) and none once the switch `Night mode: red and black`
  is on.
- **Oracles.** The fixtures above, 042's, 035's and 040's field names, today's block words
  (each cited), and the words of these scenarios. No expected value comes from page code.
  US14's browser test: the session's own `track.here` read.

### User Story 1 - Focus, Centre and Calibration open from rows (Priority: P1)

As the owner at the telescope, I want each of the imaging camera's tools to say its state on
one line and open in place, one at a time, so that the page is not twelve blocks long.

**Why this priority**: The rows are the frame of every later story.

**Independent Test**: `crates/finder/web/src/components/ImageRows.test.tsx`, new, with the Image
rig; the existing tests owner approval 3 gives US1. `npm test`; `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the Image rig with ROWS and PAIRED, **When** a committed test waits for the first
   read, **Then** it asserts the list `Image tools` after the region `Stack`, its first three
   items' buttons, in order, `Focus`, `Centre` and `Calibration`, each with
   `aria-expanded` `false`, described by text beginning `2.4 px · `, `M42 · frame 3 solved`
   and `1 dark · no flats`; the Focus row's `time` element with `dateTime`
   `2026-01-16T01:40:00.000Z`; and no region `Focus`, `Centre` or `Calibration`.
2. **Given** the Image rig with ROWS and PAIRED, **When** a committed test presses `Centre`,
   then `Focus`, then `Focus` again, each the row's button in the list `Image tools` taken by
   its name and its `aria-expanded` (the open Focus row's item also holds the Focus block's
   own `Focus`, which has none), **Then** it asserts after the first press `Centre`'s
   `aria-expanded` `true` and the region `Centre` inside `Centre`'s list item holding the
   button `Centre M42`; after the second `Centre`'s `false`, no region `Centre`, `Focus`'s
   `true` and the region `Focus` inside `Focus`'s item holding the button `Focus`; after the
   third no region `Focus` and all three `false`.
3. **Given** the Image rig with READY and PAIRED, and a second render with READY and no
   session, **When** a committed test waits for each first read, **Then** it asserts in each
   that the list `Image tools`'s first button is `Centre`, described `M42` in the first and
   `no target` in the second, and that the list holds no button `Focus` or `Calibration`.
4. **Given** the tests owner approval 3 gives US1, edited, **When** `npm test` and `CI=1 npm run
   e2e` run, **Then** they pass, each check made after its row's press or on the row itself.
5. **Given** the Image rig with ROWS whose `run` is PAUSED, and a second render with ROWS whose
   `run` is STACKING, **When** a committed test waits for each first read, **Then** it asserts
   in the first the list `Image tools` holding the button `Calibration` and no button `Focus`
   or `Centre`, and in the second its buttons `Focus` then `Calibration` and no button
   `Centre` (a run hides the Centre row, a focus pause the Focus row, FR-001).

---

### User Story 2 - Camera & settings opens from its row (Priority: P1)

As the owner, I want the camera and its settings in one row, so that the run and the picture
lead the page.

**Why this priority**: The settings are the longest part of today's page.

**Independent Test**: `crates/finder/web/src/components/ImageCamera.test.tsx`, new; the tests
owner approval 3 gives US2.

**Acceptance Scenarios**:

1. **Given** the Image rig with FOCUSED, **When** a committed test presses `Camera & settings`,
   then `Focus`, **Then** it asserts before the presses the list `Image tools`'s last button
   `Camera & settings` described `simulated imaging camera · 20.0 °C` and no region `Camera`;
   after the first press its `aria-expanded` `true` and, inside its list item, the region
   `Camera` holding `simulated imaging camera · 1236 × 822 px · 19.12 µm · 16-bit · RGGB` and
   the region `Settings` holding `Save imaging settings`; after the second no region `Camera`
   or `Settings` and the region `Focus`.
2. **Given** the tests owner approval 3 gives US2, edited, **When** `npm test` and `CI=1 npm run
   e2e` run, **Then** they pass: the settings are saved, drafted and read as before, behind
   the row, and no list `Image tools` shows while the view is not ready.

---

### User Story 3 - More holds Nudge, the imaging solve and tracking from the subs (Priority: P2)

As the owner, I want the tools I use rarely behind one `More`, as on Observe.

**Why this priority**: It shortens the page; nothing new is built.

**Independent Test**: `crates/finder/web/src/components/ImageMore.test.tsx`, new; the tests
owner approval 4 lists.

**Acceptance Scenarios**:

1. **Given** the Image rig with READY and PAIRED, **When** a committed test waits for the first
   read, presses `More`, then presses it again, **Then** it asserts before the press the
   button `More` with `aria-expanded` `false` after the list `Image tools` and no region
   `More`, `Nudge`, `Imaging solve` or `Tracking from the subs`; after the first press
   `aria-expanded` `true` and the region `More` holding, in order, the regions `Nudge` (its
   combobox `Arrows follow` at `imaging_camera`), `Imaging solve` and `Tracking from the
   subs`; after the second no region `More`.
2. **Given** the Image rig with `{"state":"off"}` and PAIRED, **When** a committed test waits for
   `The scope node is not connected.` and presses `More`, **Then** it asserts the region
   `More` holding the region `Nudge` and no region `Imaging solve`.
3. **Given** the tests owner approval 4 lists, edited, **When** `npm test` and `CI=1 npm run e2e`
   run, **Then** they pass.

---

### User Story 4 - Image names its target and Track (Priority: P1)

As the owner, I want Image to say what it is imaging and whether Track holds it, with
Track's switch there, so that a stack here is one press from Track.

**Why this priority**: Every board leads with it.

**Independent Test**: `crates/finder/web/src/components/ImageTarget.test.tsx`, new.

**Acceptance Scenarios**:

1. **Given** the Image rig with READY and PAIRED, **When** a committed test waits for the first
   read, **Then** it asserts in `main` the heading level 1 `Imaging` and the link `Back to
   console`, then the region `Target M42` holding the heading level 2 `M42 · Great Orion
   Nebula` and the region `Track` with the switch `Track` checked and the status `Tracking
   M42`, and no term `Tracking error (RMS, last minute)`; the region after the header and
   before the region `Imaging run`.
2. **Given** the Image rig with V_CENTRING and UNTARGETED, **When** a committed test waits for
   the first read, **Then** it asserts the region `Target M42` holding the heading level 2
   `M42 · imaging run`.
3. **Given** the Image rig with READY and UNTARGETED, and a second render with READY and no
   session, **When** a committed test waits for each, **Then** it asserts the region `No
   target` holding the heading level 2 `No target`; in the first the switch `Track`
   unchecked; in the second no switch `Track`.

---

### User Story 5 - The run says the settings it will use, its stages, its focus pause and its numbers (Priority: P1)

As the owner, I want the run to say before it starts what it will take, while it starts
which stage it is in, in a focus pause to put the focusing in front of me, and while it
stacks the three things that spoil a run.

**Why this priority**: i-ready, i-starting, i-focus-pause and i-stacking's numbers; the run's
block (FR-013 joined it from US6 on 2026-12-05).

**Independent Test**: `crates/finder/web/src/components/RunStages.test.tsx`, new.

**Acceptance Scenarios**:

1. **Given** the Image rig with READY, **When** a committed test waits for the first read, then
   unchecks `Keep every sub`, **Then** it asserts in the region `Imaging run`, after `Keep
   every sub`, the text `1 s subs · gain 120 · sensor 20.0 °C · keeps every sub`, and after
   the press `1 s subs · gain 120 · sensor 20.0 °C · keeps the stack, not each sub`.
2. **Given** the Image rig with V_CENTRING, and a second render with V_SLEWING, **When** a
   committed test waits for each, **Then** it asserts in the region `Imaging run` the status
   `Centring M42: 41.3″ off, correction 2.` and the list `Run stages` of five items reading
   `✓ GoTo`, `✓ Track on`, `✓ Focus check · 2.4 px · fine`, `→ Centre M42 · correction 2`
   and `· Stack`, the fourth alone with `aria-current` `step`; in the second the first item
   `→ GoTo` with `aria-current` `step` and the others `· Track on`, `· Focus check`, `·
   Centre M42` and `· Stack`.
3. **Given** the Image rig with V_PAUSED, **When** a committed test waits for the first read,
   **Then** it asserts in the region `Imaging run` no list `Run stages`, the text `Stars 3.1 px
   · best tonight 2.4 px`, the buttons `Check focus again`, `Go anyway` and `Stop imaging run`
   in that order, and the region `Focus` after `Stop imaging run` and inside the region; and
   no button `Focus` in the list `Image tools`.
4. **Given** `crates/finder/web/src/components/ImagingRunBlock.test.tsx`, with or without US2's
   edit of its page case (the two build side by side), **When** `npm test` runs, **Then** it
   passes with no edit from US5 (no new status or alert in the block; its pause views carry no
   `focus`, so no Focus block shows).
5. **Given** the Image rig with V_STACKING and PAIRED, **When** a committed test waits for the
   first read, **Then** it asserts in the region `Imaging run`, after the text `648 stacked ·
   12 dropped (not solved 8, soft 4)`, the terms `Tracking`, `Focus` and `Sensor` with `3.2″`,
   `2.5 px` and `-10.0 °C`, and one status, `Stacking M42: 648 stacked, 12 dropped.`

---

### User Story 6 - While a run stacks the stack's picture leads, and the done card saves it (Priority: P1)

As the owner, I want one screen with the picture and how far the run is, and nothing that the
run's camera cannot do while it runs; and at the end of a run to see what I got, why subs
dropped, and to save the stack and its picture to the device in my hand.

**Why this priority**: i-stacking, the hours of a run, and i-done; saving to the device is new
(`Save stack (FITS)` links to 072's route, its FR-001). Merged 2026-12-05 from US6 and US8,
which write `StackBlock.tsx` (`picture`, `saves`) and the figure's neighbours.

**Independent Test**: `crates/finder/web/src/components/StackPicture.test.tsx` and
`crates/finder/web/src/components/RunDone.test.tsx`, new; the tests owner approval 5 lists.

**Acceptance Scenarios**:

1. **Given** the Image rig with V_STACKING and PAIRED, **When** a committed test waits for the
   first read, then presses `More`, **Then** it asserts the figure `Stack picture` after the
   region `Target M42` and before the region `Imaging run`, holding the image `Stack of 648
   subs` with `src` `/api/imaging/stack/preview.jpg?n=648` and the class `photo`, and the
   caption `Stack of 648 subs · 54 min 0 s of exposure`; no region `Imaging frame` or
   `Preview frames`; the list `Image tools` holding the button `Camera & settings` and no
   button `Centre`; no region `Stack` before the press, and after it the region `Stack`
   inside the region `More`, with no image.
2. **Given** the Image rig with V_STACKING at night and fake timers, **When** a committed test
   presses down on `Hold to see colour` in the figure, then advances 10 s, **Then** it asserts
   before the press the button's `aria-pressed` `false` and the class `photo`; after it
   `true` and no class `photo`; after 10 s the class `photo` again.
3. **Given** the Image rig with V_STACKED, **When** a committed test waits for the first read,
   **Then** it asserts the region `Stack` holding the status beginning `Stack
   2026-01-16T03-00-00Z: 1396 subs stacked` and no image, and the figure `Stack picture`
   after it holding the image `Stack of 1396 subs`.
4. **Given** the tests owner approval 5 lists, edited, **When** `CI=1 npm run e2e` runs,
   **Then** they pass, the picture and its hold found in the figure.
5. **Given** the Image rig with V_ENDED and PAIRED, **When** a committed test waits for the
   first read, **Then** it asserts in the region `Imaging run`, in order, the status
   `Imaging run done: the two hours are up. 1396 subs stacked · saved on the console in
   runs/2026-01-16T02-00-00Z-M42.`, the text `44 dropped: not solved 30, soft 14`, the text
   `Subs were not kept.`, the link `Save picture` (`href` `/api/imaging/stack/preview.jpg`,
   `download` `2026-01-16T02-00-00Z-M42.jpg`) and the link `Save stack (FITS)` (`href`
   `/api/imaging/stack/stack.fits`, `download` `2026-01-16T02-00-00Z-M42.fits`); the figure
   `Stack picture` after the region; and no link `Save picture` in the region `Stack`.
6. **Given** the Image rig with V_ENDED whose run has `keep_subs` `true`, then V_ENDED whose
   stack's `files` hold no `fits`, then V_ENDED with no `stack`, **When** a committed test
   renders each, **Then** it asserts `Every sub is kept in
   runs/2026-01-16T02-00-00Z-M42/subs.` in the first; `Save picture` and no `Save stack
   (FITS)` in the second; neither link in the third.
7. **Given** the Image rig with V_STACKED, **When** a committed test waits for the first read,
   **Then** it asserts in the region `Stack` the links `Save picture` (`download`
   `2026-01-16T03-00-00Z.jpg`) and `Save stack (FITS)` (`download` `2026-01-16T03-00-00Z.fits`).

---

### User Story 9 - The stack's picture zooms (Priority: P2)

As the owner, I want to look closely at the stack at night without buttons.

**Why this priority**: i-night-detail; decision 7 (a).

**Independent Test**: `crates/finder/web/src/components/StackZoom.test.tsx`, new. In every
scenario the figure's picture frame (the element holding the image) answers
`getBoundingClientRect` with left 0, top 0, width 400 and height 266, stubbed; points are
`clientX`, `clientY`.

**Acceptance Scenarios**:

1. **Given** the Image rig with V_STACKING, **When** a committed test double-clicks the image at
   (100, 50), then again, **Then** it asserts after the first the image's `style.transform`
   `translate(-200px, -100px) scale(3)` and after the second an empty `style.transform`.
2. **Given** the same, **When** a committed test sends a wheel with `deltaY` −100 at (0, 0),
   then ten more, then one with `deltaY` 100, **Then** it asserts `translate(0px, 0px)
   scale(1.25)`, then `translate(0px, 0px) scale(4)`, then `translate(0px, 0px) scale(3.2)`.
3. **Given** the same, **When** a committed test presses pointer 1 at (100, 100) and pointer 2 at
   (200, 100), moves pointer 2 to (300, 100), lifts both, then presses pointer 1 at
   (100, 100), moves it to (60, 80) and then to (1000, 1000), **Then** it asserts after the
   first move `translate(-200px, -100px) scale(2)`, after the second `translate(-240px,
   -120px) scale(2)` and after the third `translate(0px, 0px) scale(2)`.

---

### User Story 10 - Image fits the phone in each stage and takes two columns on a laptop, by day and at night (Priority: P2)

As the owner on a phone, I want each stage's first screen to hold what I act on, red only at
night, the stack's picture included; on the Surface or a laptop, the picture beside the run,
as w-image-* draw it.

**Why this priority**: The phone is the first device (lesson 5) and the Surface the second.
Merged 2026-12-05 from US10 and US11, one browser lane with one helper module.

**Independent Test**: `crates/finder/web/e2e/image-phone.spec.ts` and
`crates/finder/web/e2e/image-wide.spec.ts`, new, on the simulate console, with
`crates/finder/web/e2e/image.ts` (their helpers).

**Acceptance Scenarios**:

1. **Given** the simulate console set in the browser at 390 by 844 and at 412 by 915 by day,
   **When** a committed test waits for the button `Camera & settings` described by text
   beginning `simulated imaging camera`, **Then** it asserts the heading `Imaging`, the
   heading level 2 `M42 · Great Orion Nebula` and the button `Start imaging run` above the
   page bar, and that the page fits.
2. **Given** the simulate console set in the browser at 390 by 844 and at 412 by 915, answered
   V_CENTRING, then V_PAUSED, then V_STACKING, then V_ENDED (a reload between), **When** a
   committed test waits for each stage's first element, **Then** it asserts above the page
   bar: the list `Run stages` and `Stop imaging run`; `Check focus again` and `Go anyway`;
   the figure `Stack picture`'s image and the text `648 stacked · 12 dropped (not solved 8,
   soft 4)`; `Save picture`; and that the page fits in each.
3. **Given** the simulate console set in the browser at 412 by 915 answered V_STACKING, **When**
   a committed test screenshots the page by day, turns night on, screenshots it, then holds
   the mouse down on `Hold to see colour` and screenshots the figure, then releases, **Then**
   it asserts the day screenshot not red (more than 10,000 pixels off night red) and the night
   screenshot red (no pixel off night red), the held figure with pixels off night red, and none
   again after the release.
4. **Given** the simulate console set in the browser at 1280 by 800 and at 1440 by 900 by day,
   **When** a committed test waits for `Camera & settings`, **Then** it asserts the region
   `Imaging frame`'s left at or right of the region `Imaging run`'s right, its top above the
   viewport's bottom, and that the page fits.
5. **Given** the simulate console set in the browser at 1440 by 900 answered V_STACKING, **When**
   a committed test waits for the figure, turns night on and screenshots, **Then** it asserts
   the figure's left at or right of the region `Imaging run`'s right, the figure's top at or
   above the region's top, that the page fits, and the screenshot red at night.

---

### User Story 12 - The design notes name Image's parts (Priority: P3)

As a later spec's author, I want `DESIGN.md` and the design file to say where each of
Image's parts now sits.

**Why this priority**: Words only.

**Independent Test**: `crates/finder/web/src/imageWords.test.ts`, new.

**Acceptance Scenarios**:

1. **Given** `DESIGN.md`, **When** a committed test reads it with its whitespace joined, **Then**
   it asserts `### Imaging page — built` and `### Imaging run — built` once each, and the
   phrases `the list Image tools`, `More`, `Run stages`, `Stack picture`, `Save stack (FITS)`,
   `Track here` and `two columns from 64rem`, and still `The Focus block has one button, Focus,
   which follows one focus star`.
2. **Given** `.impeccable/design.json`, **When** a committed test reads it, **Then** it asserts
   one entry each named `Image Rows`, `Stack Picture`, `Image More` and `Imaging run`.

---

### User Story 14 - Image turns Track on where the finder camera points (Priority: P2)

As the owner with no target, I want `Track here` beside the Stack block's line and the header
to say where the telescope points, so that a stack here is two presses (i-here).

**Why this priority**: Decision 3 (b); the page half of 072's US2 and US3 (072 FR-003's `here` and
FR-007's `track.here`).

**Independent Test**: `crates/finder/web/src/components/ImageHere.test.tsx`, new, with the
Image rig; `crates/finder/web/e2e/image-with-track-here.spec.ts`, new, on the simulate console
(its name sorts after `image-wide.spec.ts`: plan.md § Plan traps 17).

**Acceptance Scenarios**:

1. **Given** the Image rig with READY and HERE, and a second render with READY and HERE_M42,
   **When** a committed test waits for each first read, **Then** it asserts in the first the
   region `No target` holding the heading level 2 `No target · pointing at Orion` and the
   region `Track` with the switch `Track` checked and the status `Tracking 05h 36m 12s −03°
   36′ 00″ · Orion` (069 FR-009's words, from HERE's `track.here`), and no button `Track
   here`; in the second the region `Target M42` holding the heading level 2 `M42 · Great Orion
   Nebula`, the same status, no button whose name begins `Recenter` and no button `Track
   here`.
2. **Given** the Image rig with READY and UNTARGETED, a second render with READY and PAIRED, a
   third with V_STACKING and UNTARGETED, and a fourth with READY and PAIRED with no `track` (a
   target selected and Track never on), **When** a committed test waits for each first read,
   presses `Track here` in the first and `More` in the third, **Then** it asserts in the first
   the region `Stack` holding the button `Track here` after the text `Takes subs one after
   another and stacks them into one picture. Turn Track on first.` and before the button
   `Start stacking`, the heading level 2 `No target`, and after the press one kept request
   `POST /api/track` with the body `{"on":true,"here":true}` and the given `onChange` called
   once; in the second, the third and the fourth no button `Track here`.
3. **Given** `TrackHere` rendered alone with UNTARGETED and `fetch` answering `409` with
   `{"error":"the finder camera has no live solve yet"}`, a second render with UNTARGETED
   whose `mount.connected` is false, and a third with UNTARGETED and `fetch` returning a
   promise that never settles, **When** a committed test presses `Track here` in the first
   and in the third, **Then** it asserts in the first the alert `the finder camera has no
   live solve yet` after the button, the button enabled and `onChange` not called; in the
   second no button; and in the third, after the press, the button `Track here` disabled, no
   alert and `onChange` not called.
4. **Given** the simulate console aimed with no target in the browser at 390 by 844 and at 412
   by 915 by day, **When** a committed test, at each size, scrolls the button `Track here` in
   the region `Stack` into view, presses it, waits until `GET /api/session` holds
   `track.state` `tracking` and `track.here` (at most 60 s), scrolls to the page's top, and at
   412 by 915 screenshots the page, turns night on and screenshots it, **Then** it asserts at
   each size before the press `Track here`'s box between the viewport's top and the page
   bar's top; after it the region `No target` holding the heading level 2 `No target ·
   pointing at <name>`, `<name>` that read's `track.here.constellation.name`, the heading
   above the page bar, the region `Track`'s status `Tracking <ra_text> <dec_text> · <name>`
   from that read's `track.here` (069 FR-009's words), no button `Track here`, and that the
   page fits; and at 412 by 915 the day screenshot not red (more than 10,000 pixels off night
   red) and the night screenshot red (no pixel off night red).

---

### Edge Cases

- **The imaging camera not ready** (`off`, `no_link`, `no_service`, `no_camera`, `error`): the
  header, the target region, today's line or alert, a retained run's block, and More with
  Nudge alone (FR-004); no rows, no figure.
- **A run started by an MCP client**: the same page; today's `Started by an MCP client` line
  stays; 069's activity banner says it on every page.
- **A run that ends while a row is open**: the row stays open; the Centre row comes back and
  the Stack block leaves More (FR-012).
- **A run ended and a new stack outside a run**: the Stack block's saves show only once no run
  is retained (FR-017); the figure always shows the latest stack.
- **The settings changed while their row is closed**: the drafts seed from the settings in
  force when the row opens (today's seed rule, `crates/finder/web/src/components/ImagingPage.tsx:93-107`).
- **The zoom while hold to see colour is held**: both apply; a zoom never changes the image's
  class.
- **A visual session at `/imaging`** (063 FR-039): the same page, unlisted in the bar.
- **Track here with a target selected**: Image offers no `Track here` while a target is
  selected (FR-028; the owner's answer, "Track with no target"). The console still takes
  `here` with one (072 FR-003), so a hold asked so by a raw request reads the place,
  `Tracking <ra_text> <dec_text> · <constellation name>` (069 FR-009), in Track's line under
  the target's heading (US14-S1's HERE_M42), and the switch's Track on, a
  GoTo or a run goes to the target, as today (072 FR-005, FR-008).
- **A push while Track holds here**: followed as a target's is (038); the header names the
  constellation of the place followed, and Track's line its place (072 FR-007 and FR-008;
  FR-029; 069 FR-009).
- **Track here with no live solve, an old one, or during a GoTo**: the alert under the button
  gives the console's words (072 FR-003, FR-028); Track stays as it was.
- **Track holds here and the owner opens Observe**: with no target, 069's Observe shows where
  the finder camera points and, in its region `Pointing`, Track's control with the same
  place words (069 FR-009, US5-S8); Track's switch, Image or Stop turns it off.

## Requirements *(mandatory)*

### Functional Requirements

**The rows** (US1, US2):

- **FR-001**: While the imaging view is `ready`, Image SHALL hold the list `Image tools` after
  every card (after the Stack region while no run is active, after the run's region while
  one is), its items in this order: `Focus` (while the view carries `focus` and the run is
  not in `focus_pause`), `Centre` (while no run is active), `Calibration` (while the view
  carries `calibration`) and, from US2, `Camera & settings`. Each item SHALL hold a button
  named by the row's name alone, with `aria-expanded` (`false` at load) and described
  (`aria-describedby`) by its state line, shown beside the name; a press SHALL show the row's
  block in the item below the button and close any other open row, and a second press close
  it (US1-S1 to US1-S3, US1-S5, US2-S1).
- **FR-002**: The state lines SHALL read: `Focus`, tonight's focus record as `<value to one
  decimal> px` (unit `px`) or `<value>″` (unit `arcsec`), ` · ` and its `at` as a `time`
  element (`dateTime` ISO, text the local hour and minute as
  `crates/finder/web/src/components/GuidanceBlock.tsx:204-206` words it), else `no reading
  tonight`; `Centre`, the session target's `messier` or else `id`, and ` · frame <id> solved`
  while the latest frame is saved and solved by the latest solve
  (`crates/finder/web/src/components/CentreBlock.tsx:43-44`), else `no target`;
  `Calibration`, `<n> dark` or `<n> darks` or `no darks`, ` · `, then the same for flats
  (`flat`, `flats`, `no flats`) (US1-S1, US1-S3).
- **FR-003**: Each row's block SHALL be today's, with the props today's page passes:
  `FocusBlock` (`view`, `refresh`); `CentreBlock` (`view`, `session`, and `onChange` that
  calls the page's `onChange` then reads the view); `CalibrationBlock` (the view's
  `calibration`, `onChange` the read) (US1-S2, US1-S4).
- **FR-023**: The list's last row SHALL be `Camera & settings`, its state line the camera's
  `model` and, while the sensor reports one, ` · <temp to one decimal> °C`; its block today's
  `Camera` and `Settings` sections (`crates/finder/web/src/components/ImagingPage.tsx:188-263`)
  with their drafts, seed (`crates/finder/web/src/components/ImagingPage.tsx:68-107`), save, sensor line and alert, as they are (US2-S1,
  US2-S2).

**More** (US3):

- **FR-004**: Image SHALL hold, last in its `main`, the button `More` with `aria-expanded`
  (`false` at load), shown whether or not the view is ready, which shows and hides below it
  the region `More`, holding in order: the Nudge block (with the session, `onChange` and
  `first="imaging_camera"`, as `crates/finder/web/src/components/ImagingPage.tsx:325`
  passes); while the view is ready, the Imaging solve block (`view`, `refresh`), the
  Tracking from the subs block (`view`, `onChange` the read), and, from US6, while a run is
  active, the Stack block (US3-S1, US3-S2, US6-S1).

**The target** (US4):

- **FR-005**: Image's header SHALL keep the heading level 1 `Imaging` and the link `Back to
  console` (decision 1 (a)), on one row (US4-S1).
- **FR-006**: After the header, Image SHALL hold the region `Target <name>` with the heading
  level 2: while the view holds a run, `<run's target name> · imaging run`; else, with a
  session target, `<messier or id>` and ` · <first common name>` when it has one; and with
  neither, the region `No target` with the heading level 2 `No target`. While a session is
  given, the region SHALL then hold Track's control (`TrackControl` with the session,
  `onChange` and 069 FR-012's `readout={false}`, 069 US6) (US4-S1 to US4-S3).

**The run** (US5, US6):

- **FR-007**: While no run is active and the view carries settings, the run's block SHALL hold
  after `Keep every sub` the line `<exposure in seconds> s subs`, then ` · gain <gain>` while
  the settings hold a gain, ` · sensor <temp to one decimal> °C` while the sensor reports
  one, and ` · keeps every sub` or ` · keeps the stack, not each sub` as the checkbox stands
  (US5-S1).
- **FR-008**: While the run's state is `slewing`, `tracking`, `first_frame`, `focus_check`,
  `solving` or `centring`, the run's block SHALL hold the ordered list `Run stages` of five
  items, `GoTo`, `Track on`, `Focus check`, `Centre <run's target name>` and `Stack`; the
  stage now is GoTo for `slewing`, Track for `tracking`, Focus check for `first_frame` and
  `focus_check`, Centre for `solving` and `centring`; each item before it reads `✓ `, the
  stage now `→ ` with `aria-current="step"`, each after it `· `, then its name; a done Focus
  check adds ` · <reading> · <verdict>` while the run's `focus` holds a reading (verdicts:
  `good` fine, `slightly_soft` slightly soft, `clearly_out` clearly out, `unmeasurable` not
  measurable, `no_record` no record yet); the Centre stage now adds ` · correction <tries>`
  while the run holds `centring`. No item has a role of status or alert (US5-S2).
- **FR-009**: While the run is in `focus_pause`, the run's block SHALL hold no list `Run
  stages`; `Stars <reading> · best tonight <record>` while the run's `focus` holds both; today's
  `Check focus again` and `Go anyway` (decision 6 (a)) before `Stop imaging run`; and, last
  in the block, the Focus block (`view`, `refresh`), while the list `Image tools` holds no
  `Focus` (FR-001) (US5-S3, US5-S4).
- **FR-013**: While the run's state is `stacking` or `paused_by_tracker`, the run's block SHALL
  hold, after today's lines, a description list: `Tracking` `<error_rms_arcsec to one
  decimal>″` while tracking from the subs holds one, `Focus` `<the run's focus reading>` while
  it holds one, `Sensor` `<temp to one decimal> °C` while the sensor reports one (US5-S5).
- **FR-016**: While the run has ended, the run's block SHALL hold after today's ended lines
  `<n> dropped: <reasons>` while any sub dropped (`<reasons>` as today's running line words
  them, `crates/finder/web/src/components/ImagingRunBlock.tsx:95-99`), then `Subs were not
  kept.` or, while the run kept them and names its folder, `Every sub is kept in
  <folder>/subs.`, then the stack's saves (FR-017) (US6-S5, US6-S6).

**The stack's picture** (US6, US9):

- **FR-010**: Image SHALL show the stack's picture once, as the figure `Stack picture`, while
  the view carries a stack with a `preview` and is ready or holds a run: the image `Stack of
  <stacked> subs` (`src` the preview, the class `photo` unless held), the caption `Stack of
  <stacked> subs · <exposure> of exposure` (`<exposure>` as
  `crates/finder/web/src/components/StackBlock.tsx:24-27` words it), and at night `Hold to see
  colour` with today's line (`useColourHold`, 10 s). It SHALL stand before the run's region
  while a run is active, after it while the run has ended, and after the Stack region while
  no run is retained (US6-S1 to US6-S3).
- **FR-011**: `StackBlock` SHALL take an optional `picture` (default `true`: today's picture
  and hold) and an optional `saves` (default `false`); Image SHALL pass `picture={false}`
  and, while no run is retained, `saves` (US6-S1, US6-S3, US6-S7).
- **FR-012**: While a run is active, Image SHALL hold no region `Imaging frame` and no region
  `Preview frames`, no `Centre` row (FR-001), and the Stack block inside More (FR-004) and
  not after the preview frames (US6-S1).
- **FR-017**: An ended stack's saves SHALL be the link `Save picture` (`href`
  `/api/imaging/stack/preview.jpg`, `download` `<stack id>.jpg`) while it has a `preview`,
  and the link `Save stack (FITS)` (`href` `/api/imaging/stack/stack.fits`, 072 FR-001's
  route, `download` `<stack id>.fits`) while its `files` name a `fits`; in the run's block
  for a run (FR-016) and in the Stack block (`saves`) for a stack outside a run (US6-S5 to
  US6-S7).
- **FR-018**: The figure's image SHALL zoom inside a frame that clips it (`touch-action:
  none`), as `transform: translate(<x>px, <y>px) scale(<k>)` from the top left, no transform
  at 1: a double click toggles `k` between 1 and 3 about the pointer; a wheel multiplies `k`
  by 1.25 (`deltaY` below 0) or divides it (above 0) about the pointer; two pointers scale
  `k` by the ratio of their distance to its value at their last move, about their midpoint
  now (a point `p` of the frame stays put: `t' = p − (p − t) × k'/k`); one pointer drags
  while `k` is
  above 1 by its movement; `k` stays within 1 and 4, and the translation within
  `[width × (1 − k), 0]` and
  `[height × (1 − k), 0]` of the frame's box (US9-S1 to US9-S3).

**On a phone, wide and at night** (US10):

- **FR-019**: Image SHALL fit 390, 412, 1280 and 1440 px wide; at 390 by 844 and 412 by 915
  its first screen SHALL hold, above the page bar: ready, the heading `Imaging`, the target's
  heading and `Start imaging run`; starting, `Run stages` and `Stop imaging run`; focus pause,
  `Check focus again` and `Go anyway`; stacking, the figure's image and the run's count line;
  done, `Save picture` (decision 5 (a)) (US10-S1, US10-S2).
- **FR-020**: By night every part of Image SHALL take the night tokens and its pictures the
  night filter (068); `Hold to see colour` is the one exception, as today (US10-S3, US10-S5).
- **FR-021**: From 64rem Image's `main` SHALL be two columns by grid placement over the same
  document order: the figure and the region `Imaging frame` right, sticky under the frame's
  top (063 FR-012's `--frame-top`), and everything else left (w-image-ready,
  w-image-stacking) (US10-S4, US10-S5).

**The words** (US12):

- **FR-022**: `DESIGN.md` and `.impeccable/design.json` SHALL say Image's parts and places as
  owner approval 2 lists (US12-S1, US12-S2).

**A stack here** (US14, decision 3 (b)):

- **FR-028**: While no run is active, a session is given, its mount is connected, Track is
  off (TrackControl's rule: not `wanted` with a state other than `off`) and no target is
  selected, Image's Stack block SHALL hold the button `Track here` (`TrackHere`, given to
  `StackBlock` as its optional `track`, default none, drawn after its lines and before its
  fields), which SHALL send `POST /api/track` `{"on":true,"here":true}` (072 FR-003;
  `postTrack(true, true)`; `postTrack(on)` sends today's `{"on":…}`) and then call the page's
  `onChange`; it is disabled while the request is
  pending, and a refusal SHALL show its `error` as an alert after it; otherwise Image SHALL
  hold no `Track here` (US14-S2 to US14-S4).
- **FR-029**: While Track holds here (`track.here` present, 072 FR-007, `wanted` true, a
  state other than `off`) and no target is selected, Image's region `No target` SHALL hold the heading level 2
  `No target · pointing at <track.here.constellation.name>` in place of `No target` (FR-006);
  Track's control reads 069 FR-009's words for the hold, `Tracking <ra_text> <dec_text> ·
  <constellation name>` from `track.here`, and, its target not the session's, offers no
  Recenter (US14-S1, US14-S4).

### Key Entities

- **Image**: the page at `/imaging` (063 FR-039); its header, target, run, imaging frame,
  preview frames, Stack, rows and More.
- **A row**: an item of the list `Image tools`: a button named by the tool, its state line,
  and today's block, opened one at a time.
- **The run's stages**: GoTo, Track on, Focus check, Centre, Stack, read from 042's run state.
- **The stack's picture**: the figure `Stack picture`, the page's one picture of the latest
  stack, with its hold, zoom and saves.
- **A here hold**: a Track run whose target is the place of the finder camera's latest live
  solve at the press (`id` `here`), read in the session's `track.here` (072's US2 and US3; US14).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every control today's Image page holds is on Image, in a row, in More or in the
  run's block (OLD-UI-MAP's "Imaging -> Image" rows; plan.md § Every control kept); every
  existing test passes with the edits owner approvals 3 to 5 list.
- **SC-002**: At 390 by 844 and 412 by 915, each stage's first screen holds what FR-019 lists
  (US10-S1, US10-S2).
- **SC-003**: Image fits 390, 412, 1280 and 1440 px and is red only at night (US10).
- **SC-004**: Each story's whole diff stays under 65,536 B, the judge's preferred diff
  (plan.md § Plan traps 1).
- **SC-005**: With no target, `Track here` holds where the finder camera points and Image
  names the constellation it points at (072's US2 and US3, US14).

## Assumptions

- 063 has landed with its frame (page bar, status bar, `--frame-top`), `kind-simulate`'s
  imaging kind and its wait for `solving_at`, and the edits its approvals made to
  `ImagingPage.test.tsx`, `imaging.spec.ts` and `imaging-preview.spec.ts` (read at d8784098).
  069 has landed with `TrackControl`'s `readout` prop (069 US6, FR-012) and its here hold's
  words (069 US5, FR-009), `SessionTrackHere` in `api.ts` (069 US5), its Playwright name
  (069 US11) and its edits of `NudgeBlock.test.tsx` and `nudge.spec.ts` (069 US8), read at
  d8784098.
- 072 (the console's FITS route and `POST /api/track`'s `here`, carved from this spec's US7
  and US13) has landed. 070 adds no route and changes no file under
  `crates/` outside `crates/finder/web/`; no MCP tool changes here (072's US2 gives MCP
  `set_tracking` its `here`, the owner's answer of 2026-12-04).
- The words are this spec's plain words; 064 rewrites them for a newcomer.
- The page needs no new npm package (constitution).

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003]
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/components/ImageRows.tsx::ImageRow]}
  implements: [FR-023]
  concurrent_with: [US3]
  persona: ergo-implementer
US3:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/components/ImageMore.tsx::ImageMore, crates/finder/web/src/components/ImagingPage.tsx, crates/finder/web/src/components/FocusBlock.test.tsx, crates/finder/web/src/components/CentreBlock.test.tsx]}
  implements: [FR-004]
  concurrent_with: [US2]
US4:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/test/image.ts::image, crates/finder/web/src/components/ImageHeader.tsx::ImageHeader]}
  implements: [FR-005, FR-006]
  persona: ergo-implementer
US5:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/test/imageViews.ts, crates/finder/web/src/components/ImagingPage.tsx]}
  implements: [FR-007, FR-008, FR-009, FR-013]
US6:
  depends_on: []
  depends_on_merged: [US2, US3, US4, US5]
  consumes: {US2: [crates/finder/web/src/components/ImagingPage.tsx], US3: [crates/finder/web/src/components/ImageMore.tsx::ImageMore], US4: [crates/finder/web/src/components/ImageHeader.tsx::ImageHeader], US5: [crates/finder/web/src/components/ImagingRunBlock.tsx]}
  implements: [FR-010, FR-011, FR-012, FR-016, FR-017]
US9:
  depends_on: []
  depends_on_merged: [US6]
  consumes: {US6: [crates/finder/web/src/components/StackPicture.tsx::StackPicture]}
  implements: [FR-018]
  persona: ergo-implementer
US10:
  depends_on: []
  depends_on_merged: [US2, US4, US5, US6]
  consumes: {US2: [crates/finder/web/src/components/ImagingPage.tsx], US4: [crates/finder/web/src/components/ImageHeader.tsx::ImageHeader], US5: [crates/finder/web/src/components/ImagingRunBlock.tsx], US6: [crates/finder/web/src/components/StackPicture.tsx::StackPicture, crates/finder/web/src/components/StackSaves.tsx::StackSaves]}
  implements: [FR-019, FR-020, FR-021]
US14:
  depends_on: []
  depends_on_merged: [US4, US6, US10]
  consumes: {US4: [crates/finder/web/src/components/ImageHeader.tsx::ImageHeader], US6: [crates/finder/web/src/components/StackBlock.tsx::StackBlock], US10: [crates/finder/web/src/components/ImagingPage.tsx]}
  implements: [FR-028, FR-029]
US12:
  depends_on: []
  depends_on_merged: [US5, US6, US9, US10, US14]
  consumes: {US5: [crates/finder/web/src/components/ImagingRunBlock.tsx], US6: [crates/finder/web/src/components/StackSaves.tsx::StackSaves], US9: [crates/finder/web/src/components/StackPicture.tsx::StackPicture], US10: [crates/finder/web/src/components/ImagingPage.tsx], US14: [crates/finder/web/src/components/TrackHere.tsx::TrackHere]}
  implements: [FR-022]
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`, and each edge is a
merge edge naming the file, or the file and symbol, that the later story uses. No edge is
there for caution; an edge is there wherever a story's tests read what another story adds.
Ten stories, width 4, longest chain 6 (US1 → US2 → US6 → US10 → US14 → US12, and the same
length through US3, US4 or US5), no pass edges. The edges and what they carry:

- **US1** (the rows, the Image rig, every shared view and session, the Playwright name, and
  `ImagingPage.tsx` made ready for the stories after it: `ImageHeader` holding today's header
  and `ImageMore` holding Nudge, the imaging solve and tracking from the subs, each imported
  and rendered) is the root.
- **US2** adds the last row with US1's `ImageRow` to US1's list; it is the one story of its
  wave that writes `ImagingPage.tsx`.
- **US3** puts the button `More` and its region in US1's `ImageMore`, which US1 renders
  after the list, and builds on US1's edits of `FocusBlock.test.tsx` and
  `CentreBlock.test.tsx`, which stop waiting for the region `Imaging solve` that US3 puts
  behind More (without them those tests fail at US3's tip).
- **US4** lays US1's `ImageHeader` on one row and adds the target and Track after it, with
  US1's rig and views.
- **US5** uses US1's run views, and US5-S3 reads US1's list (no Focus row in a pause).
- **US6** waits on US2, US3, US4 and US5: US6-S1 reads `Camera & settings` in the list (US2),
  the Stack block in More (US3's `ImageMore`) and the region `Target M42` before the figure
  (US4's `ImageHeader`), and US6 writes `ImagingRunBlock.tsx`'s ended branch after US5 has
  written its other branches (both add an import at the file's top, so they do not build
  side by side).
- **US9** zooms US6's `StackPicture`.
- **US10** waits on US2, US4, US5 and US6: its browser tests wait for `Camera & settings`,
  read the target's heading, `Run stages`, the figure, the count line and `Save picture`.
- **US14** changes US4's heading in `ImageHeader.tsx` while Track holds here and gives US6's
  `StackBlock` (its `picture` and `saves` beside) the `track` it draws, where US6 places the
  block; it waits on US10, whose wrapper of the figure for the right column stands beside
  that no-run `StackBlock` in `ImagingPage.tsx`.
- **US12** waits on US5, US6, US9, US10 and US14 and comes last: its notes name `Run stages`
  (US5), `Save stack (FITS)` (US6), the zoom (US9), the page's order and two columns as US10
  leaves `ImagingPage.tsx` (the rows, More and the target among them), and `Track here`
  (US14), so each edge carries the words its notes use.

Pairs that build side by side and write one file declare `concurrent_with` both ways, and
plan.md § Refinement Record gives each shared write `disposition: concurrent` and its reason:
one file now, `solve-centre.spec.ts` for US2 and US3 (`openImaging` and `takeAndSolve`, ten
unchanged lines apart; each edit presses a control only its own story adds, so neither can
be made in US1). No two stories that build side by side write `ImagingPage.tsx` (the owner,
2026-12-05): US1 adds the imports and the two slot components that US3 and US4 fill, so of
the page's files US3 writes only `ImageMore.tsx` and US4 only `ImageHeader.tsx`, and US2 is
the one writer of `ImagingPage.tsx` in its wave. US9 and US10, side by side after US6, write
no file in common, and US14 follows US10 by its edge. No story writes `App.tsx`. Every
story's raw estimate is under the 64 KiB line's 47 KB (plan.md § Plan traps 1), the largest
US1 at about 76 %. The old keys merged into the lower one on 2026-12-05: US8 into US6 and
US11 into US10 (§ Clarifications, Session 2026-12-05).

Builders (the owner, 2026-12-06): US2, US4 and US9 carry `persona: ergo-implementer` and
build on Ergo; every other story has no `persona:` and builds on Sol. At most two Ergo
stories are ready at once (US2 and US4 after US1; US9 alone after US6). Ready stories start
in the order the deriver emits them, which is this file's order of user stories (US1 to US6,
US9, US10, US12, US14), not this block's. Wave 2 is the one wave with two Sol stories, US3
and US5: the longest chain runs through US2 there (Ergo, started at once), and US3, the
smaller, comes first, so it leaves the one Sol lease and reaches the one-at-a-time gates
sooner (the seat's simulator puts it marginally ahead of US5 first).
