---
state: ready
depends_on_landed: ["012-targets-and-push-to", "013-live-finder", "014-goto", "015-tracking", "016-mcp", "019-night-legibility", "020-live-chart-calm", "021-chart-orientation", "022-altaz-guidance", "031-imaging-frames-on-console", "032-imaging-solve-and-aim-point", "038-track-follows-a-push", "042-imaging-run-page-and-mcp", "050-tools-page-aligns-finder-camera", "051-tools-page-focuses-either-camera", "053-second-sync-fits-base-tilt", "055-nudge-arrows-follow-the-frame", "060-goto-and-track-follow-a-planet", "062-console-keeps-a-setup-checklist", "063-console-pages-share-a-frame", "066-one-focus-button-follows-a-star", "067-goto-lands-where-it-measures", "068-stack-keeps-solved-subs-and-cores", "071-console-reports-every-component", "072-console-tracks-here-and-serves-the-stack"]
# Drafted 2026-12-02 by the plate-solver operator seat's spec agent at the owner's ask ("Start
# now on 063": draft 069 on top of 063's reviewed draft), against `main` at 92ec58a4, from the
# owner's split of 2026-11-30 (063 the page frame, 069 the Observe page, 070 the Image page,
# 071 the readings, landed, 064 the newcomer pass), the owner's UX decisions of that day, the
# old-to-new map with the owner's four answers, the owner's reactions ("the home page is
# cluttered as hell"), the canvas boards o-choose, o-goto, o-on-target, o-night, o-push,
# w-observe, goto-moving, goto-done, goto-not-moving, goto-with-track, target-search-planet
# and track-steered-readout, and the screen inventory (G19, G20, G23). Folded on 2026-12-03
# against `main` at 4ad34e7c (whose page files are as at fa3de532, where the line cites were
# re-anchored), with the owner's answers of 2026-12-02 (D1: today's console view leaves the
# workflow; D2 steady dots; D3 the survey dropped; D7 (a); D8 (a); D9 (b)) and 063's D1 and
# review-round-2 folds (`specs/063-draft` at 4e964c0e, not landed; cited by FR and scenario).
# 062 and 063 have not landed; 062 is part-landed and building. No story was built: the
# owner's rule of 2026-12-01 probes only large or rule-changing stories, after review
# (plan.md § Prerequisites names them). Folded again on 2026-12-03 with cynical review r1's
# findings (2 blockers, 6 majors, 14 minors) at the seat's direction, against `main` at
# 4ad34e7c (Rust files read at 5ead4087 too): Observe with a target and nothing charted,
# the GoTo card's owner (one server change, US9), upload pointings, the boards' Track-first
# order, moved checks, and every named line of the edited tests. Folded again on 2026-12-03
# with cynical review r2's findings (2 blockers, 4 majors, 6 minors) at the seat's direction,
# against 063 at 6465a5fc (063 US13's fresh-tab rule and 063 US14's `solving_at`) and code read at
# `main` 11e7c64f (line cites stay at 4ad34e7c until the re-anchor). Aligned on 2026-12-03 at
# the seat's direction with 063 as flipped to `ready` (PR #497, `main` ef054e68, over 39663cc2,
# where 062 has landed in full; 063 not built): 26 stories, FR-001 to FR-047, 82 scenarios.
# Every name 069 gives 063 (story, scenario, FR, fixture, file, approval, last writer) is
# 063's as flipped; US3 is cut in two by 063's measured ratios (US13 takes the frame chip);
# `crates/finder/src/api.rs`'s cites are re-anchored to 39663cc2 (the code unchanged).
# Folded on 2026-12-04 at the seat's direction with cynical review r3's findings (1 blocker,
# 6 majors, 10 minors): 063's `frame-pages.spec.ts` 063 US19-S3 joins US3's edits, approval 8
# reads `crates/finder/web/src/components/GuidancePush.test.tsx:105`, and US4, US6, US7, US8 and US9, over the line at 063's
# measured rates, are cut into eleven stories (US14 to US19 new): nineteen in one chain.
# Folded on 2026-12-04 by the seat with cynical reviews r4 and r5 (no blocker; 3 majors, 7
# minors): US6's More hands its chart header `stale` and draws its field list `live`, as App
# does today; approval 4's device-frame edit picks the file in the open dialog.
# Re-anchored on 2026-12-05 by the seat's agent on 063 as landed (all 26 stories), 072 and
# #525 (the page's build out of git), `main` 85ec36a1: every cite read again, 063 US6's phone
# kept (448 by 838, `Layers`), Track's control during a here hold (the owner, 2026-12-04), and
# the nineteen stories merged into twelve that fan out (Ergane 272; the owner, 2026-12-05).
# Folded on 2026-12-05 by the seat with the fan-out's narrow review (2 blockers, 2 majors, 8
# minors; § Clarifications).
---

# Feature Specification: Observe Shows One Target First

**Feature Branch**: `069-observe-shows-one-target-first`

**Created**: 2026-12-02

**Status**: Draft

**Input**: The owner, 2026-11-30: "the home page is cluttered as hell"; the observing session
gets the guided treatment the boards o-* and w-observe draw: one target first, its one status
line, the chart, and what to do next, the rest one row or More away. The owner, 2026-12-02: "I
don't want the current observe page that was around before these ux changes to be part of the
workflow at all in its current state"; "The rings aren't annoying the disappearing star dots
are"; drop the sky survey; "create the code we need then modify test design towards the new
code expectations". 069 is Observe's content under 063's frame, and the new home of the
console's testing tools.

## Clarifications

### Session 2026-12-02 (the draft)

- **What 069 is.** Observe at `/`: with no target the region `Pointing` (where the finder
  camera points, o-choose); with one the region `Target <name>`: what it is and whether it is
  pointable or why not, its one status (the push words, `On target`, the why-not words,
  o-push), GoTo with its live card (o-goto and 067's goto-* boards), Track's line with
  Recenter, Nudge behind a button, `Next target`; the chart, steady (U6); `In the field`; the
  rows of what to look at next, each with GoTo; More (the chart header's numbers, the turn and
  tilt words, Track's readout, the field list, the live photo); the wide layout (w-observe);
  and 063's hand-offs: the MCP activity banner, the uploads and the first-run card.
- **What 069 is not.** The frame (page bar, status bar, Start, Settings, Tools' frame) is
  063's; Image is 070's; the newcomer words are 064's; Focus and its preview frames are 066's
  (More is where a later spec puts 066's preview frames block); the tracking readout while the
  subs steer (track-steered-readout, "not a spec yet") is the tracking brief's. It adds no
  route or tool; its one change to the console's server is US9's (FR-030: a GoTo's progress
  names its target, and a change of target clears a finished GoTo's).
- *Withdrawn on 2026-12-03 (D1).* "No kind, no guide": the draft kept today's console view at
  `/` while no session kind was set, so no existing test changed. 063 now opens Start while no
  kind is set (063 FR-039 to FR-041), so Observe always has a kind and its guided treatment
  always shows (§ Session 2026-12-03).
- *Withdrawn on 2026-12-03 (D1).* "The shared blocks keep their tests": the draft gave each
  reused block an optional prop whose default kept today's DOM, and copied the guidance's
  wording rather than write `GuidanceBlock.tsx`. Today's view now leaves; its blocks become
  Observe's, and their tests follow the new design (owner approvals 3 to 11).
- **The boards draw data the console does not answer** (decision 6): a pointable target's
  altitude, compass point and set time ("38° SE · sets 04:12", o-push, o-on-target) and the
  `Up now` list (o-choose, G20). The guidance answers rise, transit and set only for a target
  that is down (`crates/finder/src/pushto.rs:141-147`), and no route lists the targets that
  are up. 069 shows what the console answers.
- **Departures from the boards**, each because a decision or a landed rule makes it: Track's
  line keeps TrackControl's words (`Tracking M42`,
  `crates/finder/web/src/components/TrackControl.tsx:57-66`), not "Track steady · M42 held in
  the eyepiece", since the console has no steady state for Track (G19's OA7) and 064 owns the
  words; the heading names the first common name only (`M42 · Great Orion Nebula`), so it
  fits a phone's first screen; the rows keep today's `What to look at next` (decision 6); the
  eyepiece question of o-night is not drawn (decision 8); on target after a push by hand
  `GoTo <name>` stays (o-on-target draws no GoTo), so the mount's refusal and a GoTo stay one
  press away, and `GoTo again` reads only once this target's GoTo is done (w-observe); the
  GoTo card keeps the console's
  progress words (`Slewing…`, `Correction 1 · Planning correction… · 250.4″`,
  `crates/finder/web/src/components/GoToControl.tsx:8-20`), which 064 rewrites; w-observe's
  `Chart · Photo` switch is not built: the live photo is under More at every width; the
  boards' top-bar chip `Visual · ready` is 063's decision 3's.

### Session 2026-12-03 (the owner's answers of 2026-12-02, and 063's D1 fold)

- **D1** (the owner): "I don't want the current observe page that was around before these ux
  changes to be part of the workflow at all in its current state. They should see the start
  up page then they should choose a type and setup on that tab then that typed version of the
  observing or imaging page shows up", and "when i said dont avoid test changes i meant dont
  design around reducing test changes. create the code we need then modify test design
  towards the new code expectations". 063 carries the paths (no kind: Start; a kind: Observe
  at `/` and every typed path but `/imaging`, 063 FR-039). **069's rule: Observe replaces
  today's console view; nothing of that view survives as a page or a hidden path.** Each of
  its parts goes one of three ways: into Observe (the guidance becomes the region `Target`;
  the chart header, field list and live photo go under More; the rows gain a button); to
  Tools' `Testing` section (the frame chip's picker, the sample frames, the uploads, the
  first-run card, the error note and the health line; the owner's answer to decision
  10 (a)); or out (the sky survey, D3; the live-against-upload preference, which has no
  page left to share). Every existing test that read today's view gets Observe's or
  Testing's expectation, by healthy setup where its subject is unchanged (a live report where
  it restored a sample; Tools where it opened the frame chip), and by the new design where its
  subject is what D1 changes (owner approvals 3 to 11; plan.md § Test impact). A check whose
  part leaves the page with no new home is removed with it and listed as removed, with why.
- **Observe is kind-neutral.** It is the same page in a visual and an imaging session (063
  lists it in both kinds' page bars, 063 FR-009). So Observe's browser tests run on 063's
  shared `simulate` console (the imaging kind, `line_up` skipped, set once by 063's
  `kind-simulate` project) beside `tracking.spec.ts`, which already aims that console's
  simulated telescope at M42; no test sets or switches a kind, and no fifth console is
  started (owner approval 1). Every Vitest scenario's session carries a kind (K).
- **D2** (the owner, "The rings aren't annoying the disappearing star dots are"): steady dots,
  rings as today. Every catalog star of the charted report gets a dot sized by its brightness,
  drawn every frame, whatever its matched or seen state and whatever the legend chips; the
  Matched and Unseen rings, their calm hold and the legend stay as they are; no switch. It is
  the chart's own behaviour, so Testing's chart has the dots too.
- **D3**: the sky survey is dropped. With today's view gone it leaves the console's pages:
  `SurveyView.tsx` and its test are removed, and the page loads nothing from another host. No
  console route served it (the browser loaded the survey's script from its host,
  `crates/finder/web/src/components/SurveyView.tsx:10`), so nothing server-side changes.
- **D7 (a)**: the banner shows only what an MCP client did while the page is open; the newest
  entry stays until closed or replaced. With "no kind, no guide" withdrawn, the banner reads
  on every page at every kind: 062 records an MCP client's choice of kind too ("made this a
  visual session", 062 FR-033), and with no kind the page is Start.
- **D8 (a)**: the eyepiece question is not in 069 (the line-up step on Start, or 064).
- **D9 (b)**: the site chip leaves the top bar once a kind is set (063 FR-034; with no kind
  it stays and opens Start, the owner's answer of 2026-12-03). 069's
  guidance link reads 063's words (`A site is needed. Set your site on Start.`, `href`
  `/start`). The frame chip leaves the top bar in 069 (US13), with the uploads.
- **Answered 2026-12-03** (the owner took each recommendation: "Testing section on Tools",
  "Push words read 0.0°", "Note replaces chart", "Leave out, own spec later"): the uploads'
  home (decision 10 (a)), D4 (a), D5 (a) and D6 (a).
- **063's readings, answered 2026-12-03**: the bar by kind as 063 drew it; a kind chosen on
  Start leaves Start shown; the site chip stays while no kind is set; and, new, a page load
  (a fresh tab or a reload) opens a typed page only once tonight's solving evidence is in:
  `solving_at` in the checklist's view, the end of the first 30 s of steady live solves
  tonight (063 FR-042, FR-043 and FR-045, 063 US13, 063 US14 and 063 US16); before it the load opens Start, and the
  bar's `Observe` opens Observe. So the Observe rig answers `GET /api/setup` with 063's
  checklist for the session's kind, which holds `solving_at`; Observe's browser tests run on
  the simulate console after 063's `kind-simulate` has waited for that evidence; and the
  browser tests on the `default` and `session` consoles, which never solve live, reach `/`
  by the bar's `Observe` (owner approvals 4 and 5). 063's later answer (a steady run counts
  30 s after *Start setup again*) changes none of 069's reads.
- **What 063's withdrawn rules carried here, and where each now stands.** "A path keeps what
  it opens" (063 rule 1) let the draft change no test that opened `/`: withdrawn; 063 gives
  those tests a kind and 069 gives them Observe's expectation. "No kind, no checklist" (063
  rule 2) was the model for "no kind, no guide": withdrawn with it. "Tests that set a kind run
  on their own console" (063 rule 3, old form) gave the draft a fifth console: withdrawn for
  Observe, whose tests set no kind (above).

### Session 2026-12-03 (cynical review r1, folded at the seat's direction)

- **Observe with a target and nothing charted** shows the waiting line and `Open Start` under
  the target region, with no heading of its own: the page keeps one level-1 heading (FR-007).
  Tests that check they landed on Observe read that line in `main`, which holds with and
  without a target at every story from US3 (owner approval 4).
- **A stopped, failed or done GoTo's card belongs to the target it was for**: a new target
  starts clean, and Start's second sync never shows as Observe's GoTo (FR-020, FR-030). The
  page cannot tell either from what the server sends today: the progress names no target
  (`crates/finder/src/goto.rs:678-709`) and the console keeps it until the next GoTo (the
  struct's own words, `crates/finder/src/goto.rs:678`; its getter,
  `crates/finder/src/goto.rs:817-820`, never clears it); a second sync halted while slewing reads
  `{"state":"halted","correction":0,"error_arcsec":null}` like a GoTo halted there, and
  `motion` names the tool only while the move runs (`crates/finder/src/api.rs:1213`). So US9
  changes the server once, additively: the progress names its target (`target_id`), and a
  change of target through a session edit clears a finished one that names a target, so a
  second sync's stays (FR-030). One Rust test's expectation changes, the README sentence it
  pins (owner approval 11).
- **A frame solved on Tools never stands in for the sky on Observe**: the server records its
  solve as the session's pointing (`crates/finder/src/api.rs:1948`, source `upload`), so
  Observe reads such a pointing as none (FR-033, US16).
- **Track's line comes before Nudge, Next target and GoTo again**, as o-on-target, o-night and
  w-observe draw it and as today's block orders it (FR-017).
- **A check whose subject moved goes with it** (the owner's rule): the live-against-upload
  checks become "a live solve never replaces Testing's chart, and `/` keeps the live chart
  after a Testing upload" (owner approval 4); session.spec's exact ranking moves to US11-S5
  with the browser's clock fixed; the first screen's legend and the no-target first screen
  move to US11-S1 and US11-S6.

### Session 2026-12-03 (cynical review r2, folded at the seat's direction)

- **Every Vitest render at a typed path holds tonight's solving evidence**: the Observe rig
  answers `GET /api/setup` with 063's V (visual) or I (imaging), each holding `solving_at`,
  and N with no kind, and `GET /api/imaging` `{"state":"off"}`, as 063's page rig does, so a
  load at `/` opens Observe (063 FR-042), never Start.
- **063's `FreshTab.test.tsx` reads Observe's own line**: US3 removes the heading `Chart a
  frame` that 063 US13's scenarios read, so it is in US3's writes and owner approval 4.
- **The browser tests on the `default` and `session` consoles** reach `/` by the bar's
  `Observe` (063 US13); those that move to `/tools` load it directly (a path that names its
  own page opens it whatever the evidence, 063 FR-039).
- **The held chart is named by the newest frame** (`Chart of Live frame 43 …` after an
  unsolved frame 43, as `crates/finder/web/src/components/Chart.tsx:302` names it today).
- **`GoTo again` is US18's** (FR-022; US9's until the cut of 2026-12-04): US8 draws `GoTo
  <name>` alone, whatever `goto` holds.
- **A change of target keeps a second sync's finished progress** (it names no target), so
  Start's `The second sync failed: …` is never lost to a target change (FR-030).

### Session 2026-12-03 (aligned with 063 as flipped, at the seat's direction)

063 was flipped to `ready` on 2026-12-03 (PR #497) with 26 stories in one chain (063 US14 → 063 US16 →
063 US17 → 063 US1 → 063 US9 → 063 US18 → 063 US2 → 063 US19 → 063 US13 → 063 US3 → 063 US20 → 063 US4 → 063 US21 →
063 US5 → 063 US22 → 063 US6 → 063 US12 → 063 US10 → 063 US23 → 063 US11 → 063 US7 → 063 US26 → 063 US24 → 063 US8 →
063 US25 → 063 US15), FR-001 to FR-047 and 82
scenarios; it is not built. What moved under 069, and where 069 now names it:

- **063's typed-path scenarios.** Before the first read, a kind chosen on Start and a frame
  picked away from Observe are 063 US18 (FR-040, FR-041, FR-038), in its new
  `PageFirstRead.test.tsx`: 063 US18-S1 and 063 US18-S2 (once 063 US9-S2 and 063 US9-S4) read `Chart a
  frame` at `/`, and 063 US18-S3 (once 063 US9-S5) is FR-038's. `PagePaths.test.tsx` holds 063 US9-S1 and
  063 US9-S2; its 063 US9-S2 (once 063 US9-S3) reads `Chart a frame`. Settings' return is 063 US7-S2
  (once 063 US7-S3); the old path to Setup is 063 US26. Approval 4 edits them by these names.
- **063's `FreshTab.test.tsx` grew**: 063 US13-S4 has a third render (V, then V₀ after the load,
  still Observe) and 063 US13-S6 two more renders at `/` (setup 500 then V; setup 500 throughout),
  which read `Chart a frame` and, before the evidence, its absence. Approval 4 re-points each
  read and each absence, as for 063 US13-S2.
- **063's evidence and rig.** `solving_at` is 063 US14's (FR-043) and is also recorded at the solve
  by 063 US16 (FR-045). The page rig, `stub` and `rig`, its default answers (063-P-1: the health
  catalogue and `SIMILAR_M42`; `{"version":"test"}` for any URL it is not given), its kind by
  the checklist and its setup write rule are 063 US17's, proved by 063 US17-S3; the checklist reader
  `useSetup` and `usePolling` are 063 US17's (FR-002), the status read `useStatus` 063 US22's
  (FR-027, under FR-002's rule). The Observe rig stays 069's own module: it imports V, I and N
  from `src/test/frame.ts` and no 069 story writes that file, so nothing 063 US17's tests prove
  changes. 063's rig answers `GET /api/activity` with `{"version":"test"}`, no list, which
  FR-025 ignores, so 069's banner shows nothing in 063's tests.
- **063's browser rig.** The kind projects and `kind.setup.ts` are 063 US17's (approval 3); the
  project `setup`, `e2e/frame.ts` (`offRed`, `fits`, `enableNight`, `setKind`) and
  `frame-pages.spec.ts` are 063 US19's; `frame-fresh.spec.ts` is 063 US13's; the `default`
  and `session` helpers' press of the bar's `Observe` is 063 approval 6's, from 063 US13; the
  `exact: true` of `openImaging` (`imaging.spec.ts`, `imaging-preview.spec.ts`) is 063 US18's,
  which 069 does not edit.
- **063's words.** `frameWords.test.ts` (063 US8, FR-036) reads the frame's headings and
  phrases and the design file's `Top Bar` description `site chip while no session kind is
  set`; the nine `DESIGN.md` placings and their six old phrases are now 063 US25's
  `designPlaces.test.ts` (FR-047); `designFile.test.ts` is 063 US15's (FR-044). 069's US12 keeps every
  phrase the three read (approval 2).
- **063's last writers** of the files 069 writes are named in plan.md § Refinement Record as
  063 orders them (a file 063 writes in several stories names its last), beside each file's
  last writer on `main`.
- **Sizes.** Re-estimated by 063's measured rates (edits of existing tests 650 B a hunk, about
  2.1 times the old estimate; page code ×1.4; a new Vitest file 1.1 KB plus 1.45 KB a
  scenario), 069's US3, which grew with FreshTab's renders and `PageFirstRead.test.tsx`, came to
  about 29.5 KB, over the line. It is cut in two, with no behaviour changed: **US3** takes the
  first-run card, the health line and the waiting block (FR-007), and **US13**, after it and
  before US4, the frame chip and App's picker (FR-006).

### Session 2026-12-04 (cynical review r3, folded at the seat's direction)

Cynical review r3 (1 blocker, 6 majors, 10 minors) re-estimated every story at 063's measured
rates and found five over the line. Folded at the seat's direction; no behaviour the owner
chose changes:

- **063's `frame-pages.spec.ts` 063 US19-S3 waits for `Pages`' `Observe`** (owner approval 4,
  US3): it waited for the heading `Chart a frame`, which US3 removes; it now waits for the
  link `Observe` with `aria-current` `page`. Nothing else it reads changes in 069.
- **`crates/finder/web/src/components/GuidancePush.test.tsx:105` reads the away-and-age line** (owner approval 8, US16).
- **Five stories cut; thirteen stories become nineteen.** US4 → US4 (Tools brings back the
  last sample, FR-031) and US14 (Observe charts only live, FR-008); US6 → US6 (More's chart
  header, field list and photo, FR-011) and US15 (the turn and tilt and Track's readout,
  FR-032, FR-012); US7 → US7 (the heading and the statuses that are not `pointable`, FR-013,
  FR-014) and US16 (`pointable` and the upload rule, FR-033); US8 → US8 (GoTo by name after
  Track's line, FR-015, FR-017) and US17 (Nudge, `Next target` and the rows, FR-016, FR-018,
  FR-019); US9 → US9 (the console names a GoTo's target, FR-030), US18 (the card and the done
  line, FR-020, FR-022, FR-023) and US19 (Cancel, the corrections and the chart's pause,
  FR-034, FR-021, FR-024). FR-031 to FR-034 hold clauses of FR-008, FR-011, FR-014 and FR-020
  moved whole to their new stories; no clause is dropped. The chain: US1 → US2 → US3 → US13 →
  US4 → US14 → US5 → US6 → US15 → US7 → US16 → US8 → US17 → US9 → US18 → US19 → US10 → US11 →
  US12.
- **Scenarios renamed** (old → new): US4-S2 → US4-S1; US4-S1, US4-S3 → US14-S1, US14-S2;
  US4-S4 → US4-S2 and US14-S3; US6-S1 → US6-S1 (header, list, photo) and US15-S1 (turn,
  readout, stale); US6-S2, US6-S3 kept; US6-S4 → US6-S4 and US15-S2; US7-S3, US7-S4 → US7-S1,
  US7-S2; US7-S5 → US7-S3 (no guidance) and US16-S3 (BARE); US7-S1, US7-S2, US7-S6 → US16-S1,
  US16-S2, US16-S4; US7-S7 → US7-S4 and US16-S5; US8-S1 → US8-S1 (GoTo, the push line,
  Track first) and US17-S1 (Nudge, no `Next target`); US8-S2 kept; US8-S3 to US8-S6 → US17-S2
  to US17-S5; US8-S7 → US8-S3 and US17-S6; US9-S6 → US9-S1; US9-S7 → US9-S2 (approval 11) and
  US18-S5 (approval 10); US9-S1 → US18-S1 (less `Cancel GoTo` and the slewing line); US9-S3 →
  US18-S2 (the card at CORRECT and the done line, from it) and US19-S2 (whole, with the
  list); US9-S4 → US18-S3; US9-S5 → US18-S4 (less the list and the chart) and US19-S3 (the
  slewing line and a second sync's chart, from US9-S1 and US9-S5); US9-S2 → US19-S1.
- **The rest**: FR-001's sample grid and health line draw from a good answer only (063's rule
  for a read that fails or answers junk); FR-009's chart header leaves the top with no
  target; US13-S1 emits live(K) at `/` first, so its negative can fail; approval 11 keeps the
  README's field list and names `target_id` in its own sentence; § Shapes names the target
  line's classes; Testing's place in 063's Tools grid is left to the grid (no plan line);
  every 069 mention of a 063 story or scenario reads `063 USn`; console.spec's phone test
  is retitled for its new subject (approval 5); twelve cites corrected (six drifted, three
  loose, three that said more than their code).

### Session 2026-12-04 (cynical reviews r4 and r5, folded by the seat)

Narrow reviews of the re-cut (r4: 2 majors, 4 minors; r5: 1 major, 3 minors). No behaviour
the owner chose changes:

- **US6's More carries what today's chart header and field list are given** (FR-011): the
  chart header's `stale` (`Pointing stale`, which App.live.test.tsx and simulate.spec.ts read
  in More from US6) and the field list's `live` (its named-stars line, which
  App.calm.test.tsx reads). Neither waits for US15.
- **Approval 4 (US3), `crates/finder/web/e2e/console.spec.ts:141-149`**: the file is chosen in
  the open dialog `Choose a frame`, because App's own closed frame picker holds a second file
  input at `/tools` until US13.
- **The rest**: US14 adds the `unsolved` fixture its US14-S2 emits; the corrections' list is
  kept by the target line, which stays mounted when the card leaves at done; props a later
  story adds (`corrections`, `onTarget`) are optional; US14 is sized at about 75 % and US18 at
  70-75 %, both probed; wording.

### Session 2026-12-05 (re-anchored on 063 as landed, merged and fanned out)

At the seat's direction (its brief of 2026-12-05). Behaviour the owner chose is unchanged but
where an item says so:

- **The base.** `main` 85ec36a1: 063 (26 stories), 072 and #525 have landed. Every `path:line`
  was mapped from 4ad34e7c through `git diff`, and every cite into a file 063 rewrote, every
  approval's "from" and every 063 test 069 edits was read again at the head. Found on the
  way: 063's `PageBar.test.tsx` 063 US2-S3 reads `Chart a frame` at `/` (approval 4 now edits
  it, US3); `e2e/frame-pages.spec.ts` waits for it in a shared `open` helper serving 063
  US19-S1 to S3 (US3 edits the helper's `/` branch); `console.spec.ts`'s `open` waits for
  `stars matched` and its phone test reads `Layers`.
- **063 US6's phone** (#518, #520). Below 40rem the chart header drops its field line and
  `Solved in`, and the legend sits behind `Layers` in the chart (063 FR-048, FR-049); both
  hold wherever 069 draws them (More, Testing). US11-S1 and US11-S6 check Observe's first
  screen as 063 US6-S5 checks the phone, at 448 by 838 with a 4:3 frame up to the page bar,
  reading `Layers` in place of the legend (and, after the narrow review, at 390 by 844 and 412
  by 915 again). 063's `e2e/observe-phone.spec.ts` charted a stored
  sample at `/`, which 069 moves to Testing: approval 5 moves its checks there (US1), and
  approval 1 names `observe-page.spec.ts` exactly so 063's file stays on `default`.
- **Track during a hold** (the owner, 2026-12-04: "show track on observe ... put the general
  coordinates in the sky tracking is pinned to"). With no target and a here hold, the region
  `Pointing` holds Track's control, its status `Tracking <ra_text> <dec_text> · <constellation
  name>` from 072's `track.here` (FR-009, US5-S8); 070's Image reads the same words, since
  TrackControl is shared. 072 joins `depends_on_landed`.
- **No committed page build** (#525). No story writes `crates/finder/web/dist`; the `test`
  gate builds the page first and `npm run e2e` builds it again.
- **Merged at the 64 KiB line and fanned out** (the owner, 2026-12-05; Ergane 272). Stories
  that write one component merge, keeping the lower key: US4 into US1 (its S1, S2 now S5, S6),
  US13 into US3 (S4), US14 into US5 (S5 to S7; US5-S8 is new), US15 into US6 (S5), US16 into
  US7 (S5 to S8), US17 into US8 (S4 to S8) and US19 into US18 (S6 to S8); each old story's
  last scenario that only repeated its new story's "the edited tests pass" is dropped. Every FR
  is kept. The graph names what each edge carries (§ Work Graph): width 5, longest chain 5 (6
  after the narrow review, below).
  To keep the target line's lane off More's, US6 now merges after US7 and US8: the turn and
  tilt line stays in the target line, under the upload rule, until US6 moves it, so US7-S8
  reads the target line for it and US6-S5 reads More for an upload's pointing; approvals 7
  and 8 compose in that order. Each story's fixtures go in a module of its own beside US1's
  rig, and `TurnTilt` in its own module, so stories that build side by side do not append to
  one file.
- **No probe builds** (the owner's rule of 2026-12-04): plan.md § Prerequisites no longer
  lists any.

### Session 2026-12-05 (the fan-out's narrow review, folded at the seat's direction)

The review found 2 blockers, 2 majors and 8 minors; the seat chose each fix:

- **The device-frame test moves to US1** (B1): `crates/finder/web/e2e/console.spec.ts:141-149`
  lands on `/tools` with `open` and picks its file in the open dialog, so App's closed picker never matches;
  approval 4 loses it and approval 5 gains it.
- **The offline test waits for the bar** (B2): at US1 it waits for `Pages`' link `Observe`
  with `aria-current` `page`, not for US3's waiting line. No other story that can land before
  US3 waits on US3's words.
- **US18 waits on US5** (M1) for `FieldLine`, which it hides while the mount slews; US18-S8
  reads no `In the field:`. US3 and US5 no longer build beside US18.
- **The phone sizes stay** (M2): US11-S1 and US11-S6 check the first screen at 448 by 838,
  390 by 844 and 412 by 915, as before this pass (FR-028, SC-002).
- **Smaller fixes.** HERE carries the server's here place as its `target`; Pointing's Track
  shows while Track is on with `here`, and US5-S8 adds an ended run. US8 may set `onTarget` on
  App's `GuidanceBlock`. Pointing's props are named. SC-004 is the 64 KiB line. US12 also
  waits on US11, and US11 on US9 (`edit_session`); the longest chain is 6. US3-S5, US6-S6,
  US7-S9 and US8-S9 repeated US3-S3, US6-S4, US7-S4 and US8-S3 and are dropped: 64
  scenarios.

## Owner decisions

Each decision has options, evidence and a recommendation. Decisions 1, 2, 3, 7, 8 and 9 were
answered on 2026-12-02, and 4, 5, 6 and 10 on 2026-12-03, each as recommended; the
scenarios are written to those answers.

1. **When Observe shows** (FR-007, FR-008). *Answered, D1:* once a kind is set, as 063
   opens it, in place of today's console view, which leaves the workflow with no page or
   hidden path. The draft's (a) "no kind, no guide" is withdrawn.
2. **U6, the chart** (FR-004). *Answered, D2:* steady dots by brightness on every frame,
   rings and legend as today, no switch. The draft's switch `Solve rings` is not built.
3. **U7, the sky survey** (FR-005). *Answered, D3:* dropped from the console's pages.
4. **When the target is on target** (FR-033). (a) **When both axes of the push words round
   to 0.0° (`right 0.0° · up 0.0°`): the status reads `On target · <n>″`, `n` the separation
   in whole arcseconds** (G19: "On target" at 0.0°; no new threshold: it is where today's
   words stop telling the observer to move). (b) The separation under 60″. (c) Only after a
   GoTo is done. Evidence: the push words' rounding
   (`crates/finder/web/src/components/GuidanceBlock.tsx:103-110`); the board's "On target ·
   14″". **Answered 2026-12-03: (a).**
5. **The chart while the mount slews** (FR-024). (a) **o-goto: while Observe's GoTo is
   `slewing`, the chart gives way to `The chart comes back when the mount stops.`; the push
   words come back once the GoTo ends (FR-023).** The board's sentence ("The chart and the push
   words come back at the first solve after the mount stops") is not used: the chart returns
   at `solving`, with the last frame before the slew, and the push words only at the end.
   (b) goto-moving: the last chart stays below the card.
   Evidence: on a field night "Pointing 0 s ago" stayed on the last solve for the whole slew,
   so the observer could not tell which way it went (goto-moving's note); the card now shows
   the counted pointing and what is left to go. **Answered 2026-12-03: (a).**
6. **What the console does not answer** (Clarifications). (a) **Leave both out of 069: the
   target's line reads its kind and class, with rise, transit and set while it is down, as
   today; the rows are today's `What to look at next`.** (b) A server story first: the
   guidance gains the target's `alt_deg` and `az_deg` for every class with a site and `set`
   for a pointable target (`crates/finder/src/pushto.rs:119-168`, additive), and a new route
   lists the Messier objects and planets above the minimum altitude, highest first; about two
   stories more, Rust tests that compare guidance read again. Evidence: G20 draws `Up now` in
   the target sheet too, which is not this spec's. **Answered 2026-12-03: (a), with (b) as its own
   spec beside G20's sheet.**
7. **How long the MCP activity banner lasts** (FR-025, FR-026). *Answered, D7 (a):* only what
   an MCP client did while the page is open; the newest entry until closed or replaced.
8. **The eyepiece question** (o-night, G19). *Answered, D8 (a):* not in 069.
9. **The site chip once a kind is set**. *Answered, D9 (b):* it leaves the top bar once a
   kind is set, by 063 FR-034 (with no kind it stays and opens Start: the owner, 2026-12-03); the site is set on Start's ①. The frame chip leaves with the uploads
   (FR-006).
10. **Where the uploads and the sample frames go** (FR-001 to FR-003, FR-006 to FR-008,
    FR-031). (a)
    **A `Testing` section, last on Tools: a sample frame or a picture of the observer's own is
    solved and drawn there on the same chart Observe uses, with its header, field roster,
    field list, error note and the health line; nothing about testing on Start, Observe or
    Image; the last sample comes back when Tools opens.** (b) The same section, last on
    Settings: FR-001's page becomes Settings, US1's scenarios and the tests approvals 4 and 5
    move to Testing open `/settings`, and Settings' MCP section stops being its last (063
    FR-035 and `crates/finder/web/src/components/McpSection.test.tsx:89` pin it last), so
    Testing goes before it. (c) Drop them: US1 is not built, FramePicker, the sample grid,
    `useSolve` and `healthLine` leave with their tests (FramePicker.test 3 cases,
    healthLine.test 2), and the tests approvals 4 and 5 move to Testing are removed instead
    (unit 7 cases: App.test 2, App.calm 2, App.live 1, StopButton 1, ToolsPage 1; e2e 8
    declarations: console.spec 4 and night-legibility.spec 4), while console.spec's offline
    test stays at `/`; the server's `/api/solve` and `/api/samples` stay for scripts.
    Evidence: the map's answer "development builds only"; Tools is where the console's other
    bench tools live (050, 051). The page is one build for every console (built by the
    `test` gate and by the release, not committed since #525), so no build is a development build: (a) ships Testing in every build, and the
    owner's "development builds only" becomes "only on Tools, under Testing". **Answered
    2026-12-03: (a).**

## Owner approvals

Flipping this spec to `ready` approves the answer to every owner decision above, and the
following, each edit to an existing test given as test, from, to and why. plan.md § Test
impact counts them. No golden, recorded fixture (`crates/finder/web/src/test/fixtures/`),
`scripts/ci/`, `.github/`, `ergane.yaml` or `CODEOWNERS` file changes, and no file under
`crates/` outside `crates/finder/web/` changes but US9's server change (FR-030):
`crates/finder/src/goto.rs`, `crates/finder/src/api.rs`, `crates/finder/README.md`, the Rust
test approval 11 edits and one new Rust test. Line cites are at `main` 85ec36a1, where 063
and 072 have landed: every "from" is the landed test's, 063's tests cited by line beside the
063 scenario they serve. Each edit may also
remove an import or a helper that its own change leaves unused (`noUnusedLocals`, which
`npm run typecheck` holds over `src` and `e2e`), and nothing else.

1. **The Playwright configuration** (US11): the `simulate` project's `testMatch` gains
   `**/observe-page.spec.ts` and the `default` project's `testIgnore` the same name, so
   Observe's browser tests run on the simulate console 063 gives the imaging kind; no project
   or server is added. The name is exact, not a glob: 063's `e2e/observe-phone.spec.ts` would
   match `**/observe-*.spec.ts` and move to `simulate`, and it stays on `default`
   (approval 5).
2. **The words** (US12): `DESIGN.md` gains `### Observe page — built`, `### Testing section —
   built` and `### MCP activity banner — built`; its Layout reading-order sentence, the
   top bar's Navigation sentence (no frame chip), the Chart section (the steady dots), the
   Guidance block section (now the target line on Observe), Live chart and preview (the live
   photo under More; no uploaded chart on Observe), Chart rotation's last sentence (uploads
   and samples are charted on Tools), Typography's chart-title line (no first-run block) and
   the night-edition sentence's list of filtered pictures (no survey view) say where each
   part is now (FR-029); `.impeccable/design.json` gains `Observe Page`, `Testing Section`
   and `MCP Activity Banner`, and its `Top Bar` and `Guidance Block` entries drop the frame
   chip and say the target line; `.impeccable/surfaces/crates-finder-web-src-app-tsx.md`
   drops the survey (its line 25) and, from its phone's first viewport (line 43), the frame
   chip and the site chip (063 FR-034), naming the target line in their place. Every sentence `crates/finder/web/src/nightPicture.test.ts:63-68`,
   `crates/finder/web/src/components/ImagingRunBlock.test.tsx:365-372`, 063's
   `frameWords.test.ts` (063 US8, FR-036) and 063's `designPlaces.test.ts` (063 US25,
   FR-047: the nine placings, the guidance's `` Without a site the block links to `/start`. ``
   among them, and none of its six old phrases) read stays, and so does every design entry
   063's `designFile.test.ts` (063 US15, FR-044) and `frameWords.test.ts` read: US12 edits
   `Top Bar`, keeping its `site chip while no session kind is set`, and `Guidance Block`,
   none of FR-044's five, and adds three components neither names.
3. **The survey leaves** (US2, D3):
   - `crates/finder/web/src/components/SurveyView.test.tsx` (3 cases, `crates/finder/web/src/components/SurveyView.test.tsx:9`, `crates/finder/web/src/components/SurveyView.test.tsx:17`, `crates/finder/web/src/components/SurveyView.test.tsx:24`):
     removed with `SurveyView.tsx`. Why: the control is gone (D3).
   - `crates/finder/web/src/offline.test.ts:17-25`: from the one expected external URL (the
     survey's script) to none; its comment names no exception. Why: the page now loads
     nothing from another host, the test's subject.
   - `crates/finder/web/e2e/console.spec.ts:126-139`: its title and its survey half (the
     button `Show the survey image`, `No connection to the survey`, the survey's host) are
     removed; its offline half (every request to the console's own host) stays. Why: D3.
4. **The frame chip, the first-run card and the health line leave Observe** (US3, FR-006,
   FR-007; decision 10). Every item is US3's (the old US3 and US13, merged on 2026-12-05).
   - (US3) `crates/finder/web/src/App.test.tsx:40-46` ("opens on a first-run card that offers a sample or
     your own frame"), as 063's approval 6 (063 US9) leaves it (its `serve`,
     `crates/finder/web/src/App.test.tsx:10-35`, answering `/api/session` with `{"site":null,"target":null,"session_kind":
     "visual"}` and `/api/setup` with V, and the first test finding `Chart a frame` with
     `findByRole` after the reads): from `/` and the first-run card to `/tools` and the region
     `Testing` holding `Chart the Orion sample` and `Open your own frame`, found after the
     reads as 063 finds them; `serve` as 063 leaves it. Why: the testing tools live on Tools.
   - (US3) `crates/finder/web/src/App.calm.test.tsx:137-158` (2 rows, upload and sample),
     with its `serve` as 063's approval 6 (063 US18) leaves it (`/api/setup` answered with V): the three
     live sightings stay at `/`; then the test sets the location to `/tools`, dispatches
     `popstate` and picks the frame in the region `Testing` (its `Open your own frame` with
     the dialog's file input, or the dialog's `Orion` button) where it pressed the frame chip
     `Live frame 44`; the mark and named-stars checks are read in the region `Testing`. Its
     last check (`crates/finder/web/src/App.calm.test.tsx:156-157`, the next live report after
     the pick) moves with its subject: it emits that report at `/tools` and reads that the
     region `Testing` still holds the image `Chart of frame.jpg with the solution drawn on it`
     (upload) or `Chart of orion2.jpg with the solution drawn on it` (sample) with the star
     unseen; then it sets the location to `/`, dispatches `popstate` and reads the image
     `Chart of Live frame 142 with the solution drawn on it` in `main`. Why: the upload is
     drawn on Testing's chart, from its own report; a live solve never replaces it, and
     Observe keeps the live chart.
   - (US3) `crates/finder/web/src/App.live.test.tsx:167-184` ("keeps a newer uploaded chart
     until a newer live solve arrives"), with its `serve` as 063 US18 leaves it: after the first live report at `/`, the test sets the
     location to `/tools`, dispatches `popstate`, presses the region `Testing`'s `Open your own
     frame` and the dialog's `Virgo` where it pressed the frame chip `Live frame 42`; the
     heading `Virgo` (level 3) is read in the region `Testing` after the older live report
     and after the newer one; then it sets the location to `/`, dispatches `popstate` and
     reads the image `Chart of Live frame 43 with the solution drawn on it`, where it read the
     heading `Orion`. Its name becomes "a live solve never replaces Testing's chart, and `/`
     keeps the live chart". Why: Observe charts only live reports and Testing only its own
     frame, so the preference becomes that rule.
   - (US3) `crates/finder/web/src/components/StopButton.test.tsx:95-104`, with its `serve`
     as 063's approval 6 (063 US9) leaves it: from `/` and the frame chip `Frames` to `/tools` and the region `Testing`'s `Open your own frame`; the dialog
     and Stop's checks as they are. Why: the frame sheet opens there.
   - (US3) `crates/finder/web/src/components/ToolsPage.test.tsx:82-91` ("FR-017: picking a
     frame on Tools opens the console"; 063 edits only its `serve`,
     `crates/finder/web/src/components/ToolsPage.test.tsx:13-57`, in 063 US9, 063 US10 and 063 US7, and the
     file's other cases, in 063 US10 and 063 US7): from the frame chip and the path `/` with the heading `Orion`
     to the region `Testing`'s `Open your own frame`, the dialog's `Orion2`, the path `/tools`
     and the heading `Orion` (level 3) in the region `Testing`; the name to "picking a frame
     on Tools charts it there". Why: 063 FR-038 (063 US18) is withdrawn (FR-006).
   - (US3) `crates/finder/web/e2e/console.spec.ts:85-101`: the picker step (the frame chip
     `virgo.jpg`, `crates/finder/web/e2e/console.spec.ts:97-100`) opens `/tools` with
     `page.goto("/tools")` and presses `Open your own frame` in the region `Testing`; the
     night checks as they are (its `open` loads `/tools` from US1, approval 5). Why: as above.
   - (US3) `crates/finder/web/e2e/live-off.spec.ts:5-25`, as 063 US13-S7 leaves it
     (`page.goto("/", { waitUntil: "networkidle" })`, the path `/start` and the heading `Start`
     (level 1), then a press of `Pages`' `Observe` (exact) and the path `/`, `:10-14`): the read
     after that press, the heading `Chart a frame` (exact,
     `crates/finder/web/e2e/live-off.spec.ts:15`), becomes `main`
     holding the text `Waiting for the finder camera's first live solve.` (exact); the path
     checks, the `GET /api/session` and `GET /api/setup` checks and the stream count as they
     are. Why: `/` with no scope node is Observe waiting, with or without a target (FR-007).
   - (US3) 063's `FreshTab.test.tsx` (063 US13,
     `crates/finder/web/src/components/FreshTab.test.tsx:1-211`, 9 declarations, 17 cases): its
     helper `observe()` (`:23-26`: the path `/` and the heading `Chart a frame`, level 1), which
     063 US13-S3 (`:73-98`), the case `FR-042: popstate alone opens a typed page without
     tonight's evidence` (`:100-109`), 063 US13-S4's second test (`:124-141`), 063 US13-S5
     (`:143-164`) and 063 US13-S6's two tests (`:166-186`, and `:188-211` where the checklist
     answers) call, and 063 US13-S4's `/` row (`:112`, read at `:120`; its `/imaging` row as it
     is) read, where they read the heading `Chart a frame`, `main` holding the text `Waiting for the finder camera's first live solve.`
     (their sessions, the unpaired and the paired with no live report, chart nothing, so the
     line shows with and without a target at every story from US3, FR-007); the helper `start()`'s
     negative (`:17-21`: the path, the heading `Start` and no heading `Chart a frame`), which
     063 US13-S1's six renders, 063 US13-S2's two, S3, the FR-042 case, S5 and both cases of
     S6's `:188-211` call, becomes no text `Waiting for the finder
     camera's first live solve.`, which Observe would show and Start never shows, so each
     check still finds Observe's line had the typed page opened. Why: Observe's own line,
     where 063 read the old view's first heading; once US3 removes that heading, the cases
     that call `observe()` and S4's `/` row would fail and `start()`'s negative would pass with
     nothing to find. The two helpers and the row reach 16 of the file's 17 cases (all but
     S4's `/imaging` row).
   - (US3) 063's `PagePaths.test.tsx` (063 US9) 063 US9-S2
     (`crates/finder/web/src/components/PagePaths.test.tsx:34-53`, the paired session: its rows
     `/` and `/elsewhere` under V and under I, four of six, read at `:49`), and 063's
     `PageFirstRead.test.tsx` (063 US18) 063 US18-S1
     (`crates/finder/web/src/components/PageFirstRead.test.tsx:17-47`, at `:43`) and 063 US18-S2
     (`crates/finder/web/src/components/PageFirstRead.test.tsx:49-80`, at `:79`), both the
     unpaired session, read, where they read the heading `Chart a frame`, `main` holding the
     text `Waiting for the finder camera's first live solve.`; 063 US18-S1's own `start`
     (`:26-31`) checks no such text where it checks no heading `Chart a frame` (`:30`), before
     and after the failed first read. 063's `SettingsPage.test.tsx` (063 US7) 063 US7-S2
     (`crates/finder/web/src/components/SettingsPage.test.tsx:44-68`, the paired session) reads
     `main` holding that text where it reads `Chart a frame`, at load (`:48`) and after `Back to
     console` (`:61`). Composed with 063's text: its unpaired session has no
     target and no scope node, and its paired session (session-track.json's `base`) has M42
     and a connected scope node but no live report, so nothing is charted in any of them;
     the line shows with and without a target at every story from US3 (FR-007), and no later
     story of 069 charts anything without a live report or adds a GoTo to these sessions.
     Why: Observe's own line, where 063 read the old view's first heading.
   - (US3) 063's `e2e/frame-pages.spec.ts` (063 US19), on the `setup` console: its shared
     helper `open` (`crates/finder/web/e2e/frame-pages.spec.ts:12-21`) loads the path, waits for
     the level-1 heading its map names (`:14-16`; for `/` the heading `Chart a frame`, 063
     US19-S3's "waits for the session's first read"), then for the navigation `Pages`' link
     `Observe`. Its `/` branch's heading wait becomes a wait for that link `Observe` with
     `aria-current` `page` (063 FR-009, as 063 US13-S8 reads it), which holds once the first
     reads open Observe, charted or not; `/start`, `/imaging` and `/tools` keep their headings,
     and 063 US19-S3's comment (`:83-84`) names the link where it names the heading. The helper
     opens `/` in 063 US19-S1 (`:23-59`, 390 by 844 and 412 by 915), 063 US19-S2 (`:61-79`,
     1280 by 800 and 1440 by 900) and 063 US19-S3 (`:81-104`, 412 by 915), so the one edit
     covers the file's three declarations, five runs. Their other checks, and 063 US19-S3's press
     of `Choose target`,
     the dialog `Choose a target`, its opening animation, its measure against `Pages`, then
     `/start` and its two screenshots are as 063 leaves them: no story of 069 changes the
     banner's `Choose target`, the target sheet, the page bar or Start, and the activity banner
     (US10) shows nothing there without a new MCP entry. Why: US3 removes the heading everywhere
     (FR-007), and the `test` gate runs every
     browser project, `setup` among them.
   - (US3) 063's `PageFirstRead.test.tsx` 063 US18-S3
     (`crates/finder/web/src/components/PageFirstRead.test.tsx:82-110`: a frame picked from the
     chip `Frames` on Start pushes `/`, 063 FR-038, with V and again with N) is removed. Why:
     063 FR-038 is withdrawn, the picker lives on Tools (FR-006).
     063's `SiteOnStart.test.tsx` (063 US11) 063 US11-S1
     (`crates/finder/web/src/components/SiteOnStart.test.tsx:23-33`, its two rows, `/` with V and
     `/start` with I, `Frames` read at `:30`): the banner holds the button `Choose
     target` and no button `Frames` (its positive control `Frames` leaves). Why: the frame
     chip leaves the top bar (FR-006).
   - (US3) 063's `PageBar.test.tsx` (063 US2) 063 US2-S3
     (`crates/finder/web/src/components/PageBar.test.tsx:78-106`, with 063's `paired` session,
     M42 and a connected scope node but no live report): its `Observe` row, which reads the
     level-1 heading `Chart a frame` at `/` (`:88`, read at `:95`), reads `main` holding the text
     `Waiting for the finder camera's first live solve.`; its other rows (`Image`, `Start`,
     `Finder home`), the pushes, the paths and the one marked link as they are. Why: Observe's
     own line, where 063 read the old view's first heading (FR-007); the paired session has a
     target, so from US7 its level-1 heading is the target's, which no row reads.
5. **The last sample comes back on Tools, and Observe charts only live reports** (US1,
   FR-031; US5, FR-008). Each item names its story: US1 for the browser tests whose subject,
   the stored frame, moves with their helpers to Tools' `Testing` (each passes once Testing
   restores the sample, US1, and again once `/` restores nothing, US5), US5 for the tests
   that break when `/` stops restoring it.
   - (US5) `crates/finder/web/src/App.test.tsx:48-65`, with `serve` as 063's approval 6 (063 US9)
     leaves it: from `/` with the sample restored to `/tools` with the sample restored in the
     region `Testing`: the heading `Orion`, the roster, the
     chart, `In the field` and the field list's named stars in that order, inside the region;
     its last check (`crates/finder/web/src/App.test.tsx:64`, `What to look at next` after
     the list) leaves this test: the rows are Observe's, and their place after the field line
     is `crates/finder/web/src/App.target.test.tsx:42-58`'s order (approval 7). Why: the last
     sample comes back on Testing (FR-031) and never at `/` (FR-008).
   - (US5) `crates/finder/web/src/components/SetupPage.test.tsx:126-173` ("uses pushState to open
     Settings and return to the chart with a shared 30° minimum"), as 063's approvals 6
     (063 US9: its `session` of kind visual, `/api/setup` answered with V) and 2 (063 US7: the link,
     the path `/settings`, the heading and the name's `Settings` for `Setup`) leave it: the
     session gains a connected scope node, the test stubs `EventSource` as
     `crates/finder/web/src/App.live.test.tsx:11-21` does and emits ORION2 as a live report
     where it restored `orion2.jpg` (`:150`); every check as it is. Why: healthy setup, `/` charts
     only live.
   - (US5) `crates/finder/web/src/App.target.test.tsx:42-58` and `crates/finder/web/src/App.target.test.tsx:60-80`, with `serve` as 063's
     approval 6 (063 US18) leaves it: as SetupPage's, a live report where the sample was
     restored. Why: as above.
   - (US5) 063's `SiteOnStart.test.tsx` (063 US11) 063 US11-S5
     (`crates/finder/web/src/components/SiteOnStart.test.tsx:88-102`): its unpaired session, `site` null,
     gains K's connected `node`; where it calls `rig` (`:90-94`;
     `crates/finder/web/src/test/frame.ts:313-317`: 063's `stub`, 063 US17, whose `EventSource`
     stub keeps its constructions but cannot emit, then the path and the render), the test calls
     `stub` and sets the path itself and, before it renders `<App />`, stubs `EventSource` as
     `crates/finder/web/src/App.live.test.tsx:11-21` does and emits ORION2 as a live report
     where `finder.frame` was stored (`:89`; `src/test/frame.ts` is not edited); V, the press of the next targets' `Set your site` and
     its checks as they are. Why: healthy setup, `/` charts only live; the Given keeps its
     subject, a kind and tonight's evidence with no site, so `Set your site` still shows.
   - (US1) `crates/finder/web/e2e/console.spec.ts:60-80` (2 runs), `crates/finder/web/e2e/console.spec.ts:85-101`, `crates/finder/web/e2e/console.spec.ts:126-139` and
     `crates/finder/web/e2e/console.spec.ts:151-161`, and `crates/finder/web/e2e/night-legibility.spec.ts:5-16` (the helper of its
     4 tests): from `/` with the frame restored to `/tools` with the frame restored, the
     checks read in the region `Testing` (the phone test, which reads the card (the region `Orion`), the roster, the chart and the
     button `Layers` (063's approval 9, FR-049: below 40rem the legend sits behind it), each
     wholly in view and in that order, first scrolls the region `Orion` to
     the viewport's top with `scrollIntoView()`, and its title, "the first screen shows where it
     points, what is in it, and the whole chart with its legend", becomes "Testing, scrolled
     to, shows what is in the sample and the whole chart with its Layers button": its subject is no
     longer the first screen). Both helpers (`open`,
     `crates/finder/web/e2e/console.spec.ts:14-28` and
     `crates/finder/web/e2e/night-legibility.spec.ts:5-16`) load `page.goto("/tools")` where
     063's helper loads `/` and presses the bar's `Observe` (063 approval 6, 063 US13): that press
     and its wait for the path `/` go, since `/tools` names its own page and opens at load
     whatever tonight's evidence (063 FR-039); `open`'s wait for `stars matched|No match`
     (`crates/finder/web/e2e/console.spec.ts:26`, 063's approval 9) and night-legibility's for
     `Solved in` (`crates/finder/web/e2e/night-legibility.spec.ts:14`) follow as they are. The offline test opens `/` as 063 US13-S7 opens live-off.spec's
     (`page.goto("/")`, then a press of `Pages`' `Observe` (exact) and the path `/`; the
     `default` console never solves live, so the load opens Start), waits for `Pages`' link
     `Observe` with `aria-current` `page` (063 FR-009, as 063 US13-S8 reads it and approval 4
     reads it for frame-pages.spec; there since 063, so the wait holds at US1's tip, before
     US3's waiting line, and after it), then calls `open` (to `/tools`) and
     reads the heading `Orion` in the region `Testing`, so the hosts of both pages are
     counted; it goes with `open`'s move, so the offline check never stops reading `/`. Each
     of these passes at US1's tip, where Testing restores the frame (and App's own restore
     renders nothing on Tools), and at US5's, where `/` restores nothing. Why: the default
     console has no frames; Testing charts the sample.
   - (US1) `crates/finder/web/e2e/console.spec.ts:104-124` (the wide margins): removed with
     `open`'s move (its chart and header are read where `open` lands, which from US1 is
     Testing's one column); its checks
     (the chart right of the facts, 40 px margins, even within 32 px, the chart in view
     before and after a scroll) are US11-S3's. Why: Observe's wide layout needs live frames,
     which the default console does not make.
   - (US1) `crates/finder/web/e2e/console.spec.ts:141-149` (the device frame), which pressed
     the first-run card's `Open your own frame`: its `open(page)`, with no frame, now loads
     `page.goto("/tools")` (above), with no press of the bar's `Observe` and no wait for a
     solve; then `Open your own frame` in the region `Testing`, its file chosen in the open
     dialog (`page.getByRole("dialog", { name: "Choose a frame" }).locator('input[type="file"]')`
     for the page-wide `page.locator('input[type="file"]')` at `:144-146`: until US3, App's own
     closed `FramePicker` (`crates/finder/web/src/App.tsx:370`) holds a second file input at
     `/tools`, which a closed dialog never exposes to the role query, and Playwright's strict
     `setInputFiles` refuses two), and the heading `Taurus` and the mark `[data-object="M45"]`
     in that region. It passes at US1's tip and after US3. Why: `open` moves to Tools (above),
     where the testing tools live.
   - (US1) 063's `e2e/observe-phone.spec.ts` (063 US6, on the `default` console at 448 by 838):
     its `open` (`crates/finder/web/e2e/observe-phone.spec.ts:14-25`) stores `finder.frame`
     (`jan1_g90_e100ms.jpg`, 4:3, Taurus), loads `/`, presses the bar's `Observe` and waits for
     `stars matched`; it loads `/tools` instead, with no press (`/tools` opens at load, 063
     FR-039), and waits for `stars matched` in the region `Testing`. 063 US6-S5 (`:34-53`): the
     test first scrolls the region `Taurus` to the viewport's top with `scrollIntoView()`, and
     its `scrollY` check (`:36`) becomes that region's top at the viewport's top within 1 px;
     the card, the image and `Layers` fully in the viewport above `Pages`, `Layers` inside the
     image with `aria-expanded="false"`, no `Field `, `roll ` or `Solved in` and the visible
     `stars matched` and `RMS`, the group hidden and the page fitting are read as they are, in
     the region `Testing`. Its title, "the shorter card, 4:3 chart and Layers clear Pages on
     the first screen", becomes "on Testing, the shorter card, 4:3 chart and Layers clear
     Pages": its subject is no longer Observe's first screen, which US11-S1 and US11-S6 check
     at the same size. 063 US6-S6 (`:55-105`): the same `open`, the chart and the group read in
     the region `Testing`, and its 1440 by 900 reload (`:96-99`) loads `/tools` and waits for
     `stars matched` there; every check as it is. Each passes at US1's tip and at US5's. Why:
     the stored sample is charted on Testing (FR-031) and never at `/` (FR-008), and from US6
     the coordinates card is in More; the card's trim (063 FR-048) and `Layers` (063 FR-049)
     are the same blocks on Testing.
   - (US5) `crates/finder/web/e2e/session.spec.ts:73-113` (2 runs) and `crates/finder/web/e2e/session.spec.ts:198-205`: removed; their
     subjects (the first screen with a target and its `Layers` button at 412 by 915 and 390 by
     844, 063's approval 9, and night with a target) are
     US11-S1 (at 448 by 838, 390 by 844 and 412 by 915) and US11-S2 on the simulate console.
     (US5) `crates/finder/web/e2e/session.spec.ts:115-181`, as 063's approvals 6 (063 US13:
     `openConsole`'s press), 7 (063 US10: the site on Start's ①) and 8 (063 US11: the laptop's chip
     check dropped) leave it:
     the title loses "and ranks its suggestions"; the phone half stays as 063 edits it; on
     the laptop, the clock line and its comment (`crates/finder/web/e2e/session.spec.ts:135-137`), the wait for `/api/similar`
     (`crates/finder/web/e2e/session.spec.ts:138-141`) and `openConsole(other)` (`crates/finder/web/e2e/session.spec.ts:142`, which 063 makes press the bar's `Observe` after `goto("/")`) become `other.goto("/")`, a press of the navigation `Pages`' link `Observe` (exact) and a wait for the path `/` (the `session` console never solves live, so the load opens Start, 063 FR-042), then a wait for the
     text `Waiting for the finder camera's first live solve.` in `main`; the `finder.site`
     check (`crates/finder/web/e2e/session.spec.ts:143`) stays; the ranking (`crates/finder/web/e2e/session.spec.ts:145-168`) is removed, its checks US11-S5's; 063's
     readback on `Start` (`crates/finder/web/e2e/session.spec.ts:170-177` as 063 edits it) stays. The helpers `openConsole`,
     `chooseM78` and `box` and the imports `Locator`, `SimilarReport` and `similarM42` go with
     them; `offRed`, `enableNight` and `Page` stay for the night test of the other page. Why:
     the session console has no frames, so `/` charts nothing there and asks for no rows.
   - **The fresh-tab press, test by test.** On the `default` and `session` consoles, which
     never solve live, 063's helpers press the bar's `Observe` after `page.goto("/")` (063
     approval 6, from 063 US13). Of the tests 069 edits there: console.spec's first-screen (2 runs), night
     and no-match tests and night-legibility's four load `/tools` through `open` (US1), with no
     press, and read the region `Testing`; console.spec's offline test (US1) presses `Observe`
     after `page.goto("/")`, waits for that link's `aria-current` `page`, then loads `/tools`;
     its device-frame test (US1) loads `/tools` through `open` and picks its file in the open
     dialog; its night test's picker step (US3, approval 4) loads `/tools` itself; its wide test (US1) and
     session.spec's first-screen and night tests (US5) are removed with their presses;
     session.spec's laptop (US5) presses `Observe` after `other.goto("/")` and reads `main`'s
     waiting line; live-off.spec keeps 063's press and reads `main`'s waiting line (approval
     4, US3). Observe's own browser tests run on `simulate` and load `/` directly (US11).
6. **The region Pointing and `In the field`** (US5, FR-009, FR-010):
   `crates/finder/web/src/App.target.test.tsx:42-58` and `crates/finder/web/src/App.target.test.tsx:60-80`: the roster's place (the
   first `Alnilam, Alnitak, Mintaka`) becomes the text `In the field: …` after the chart, and
   the no-target layout's check reads the region `Pointing` before the chart. Why: the line
   replaces the roster.
7. **More** (US6, FR-011, FR-012, FR-032), each because the part is now inside the region
   `More`, opened by its button first. Every item is US6's (the old US6 and US15, merged).
   US6 merges after US5, US7 and US8, so each "from" is the test as they leave it (the target
   line's words and order from approvals 8 and 9).
   (US6) Every read of the turn and tilt words, and every check that they are gone once stale,
   moves to the region `More` (opened first), where they now are; the target region's own
   stale words are read as they are.
   - (US6) `crates/finder/web/src/App.live.test.tsx:110-143` and `crates/finder/web/src/App.live.test.tsx:186-208`: press `More` before
     reading the regions `Orion` and `No match` and the preview. (US6) The last check of the second
     (`crates/finder/web/src/App.live.test.tsx:207`, no turn words once stale) reads the region `More`.
     (US6) `crates/finder/web/src/App.live.test.tsx:145-165`: press `More` after the first report; the region `Orion` (`crates/finder/web/src/App.live.test.tsx:152`) is found
     inside the region `More`. (US6) The turn words (`crates/finder/web/src/App.live.test.tsx:153`, `crates/finder/web/src/App.live.test.tsx:164`) and their absence once stale
     (`crates/finder/web/src/App.live.test.tsx:159`) read the region `More`; the target region's stale checks (`crates/finder/web/src/App.live.test.tsx:155`, `crates/finder/web/src/App.live.test.tsx:157`, `crates/finder/web/src/App.live.test.tsx:162`) as they
     are.
   - (US6) `crates/finder/web/src/App.calm.test.tsx:105-120` and `crates/finder/web/src/App.calm.test.tsx:122-135`: press `More` before the
     named-stars line.
   - (US6) `crates/finder/web/src/App.rotation.test.tsx:92-107`: press `More` before the preview.
   - (US6) `crates/finder/web/src/App.target.test.tsx:42-58`: the order becomes target region,
     chart, legend, `In the field:` line, `What to look at next`, then (More open) the title
     and the field list.
   - (US6) `crates/finder/web/src/components/ImagingCameraSection.test.tsx:43-77`, as 063's
     approvals 6 (063 US9: its sessions of kind imaging, `/api/setup` answered with I) and 2 (063 US7:
     the link `Settings` at `crates/finder/web/src/components/ImagingCameraSection.test.tsx:64`)
     leave it: the check that no camera means no `Longest exposure` (`crates/finder/web/src/components/ImagingCameraSection.test.tsx:63`) presses `More` and reads the region `More`;
     after `Back to console`, `Longest exposure (1 px smear)` and `3.7 s` (`crates/finder/web/src/components/ImagingCameraSection.test.tsx:74-76`) read in
     the region `More` after its press, where they were read in the region `Track`.
   - (US6) `crates/finder/web/src/components/GuidanceBlock.test.tsx:24-35` and `crates/finder/web/src/components/GuidanceBlock.test.tsx:37-42`: the turn
     and tilt words are read from `TurnTilt` rendered with the same session (the block that
     now draws them). The helper `noDirections` (`crates/finder/web/src/components/GuidanceBlock.test.tsx:16`), used at
     `crates/finder/web/src/components/GuidanceBlock.test.tsx:47`, `crates/finder/web/src/components/GuidanceBlock.test.tsx:77`, `crates/finder/web/src/components/GuidanceBlock.test.tsx:89`, `crates/finder/web/src/components/GuidanceBlock.test.tsx:99` and `crates/finder/web/src/components/GuidanceBlock.test.tsx:116` (in the case 063's approval 8, 063 US11, edits to the `href`
     `/start`, its edit kept), asserts that the block holds no `[data-push]` and that
     `TurnTilt` rendered with the same session draws nothing.
   - (US6) `crates/finder/web/src/components/GuidancePush.test.tsx:49-65`: the quiet class of the
     turn line (`crates/finder/web/src/components/GuidancePush.test.tsx:51-52`) is read on `TurnTilt` rendered with `SESSION`; the check that it
     follows the push words (`crates/finder/web/src/components/GuidancePush.test.tsx:53-55`) is removed, why: the turn line left the target line
     for More, whose content US6-S5 reads; the order list (`crates/finder/web/src/components/GuidancePush.test.tsx:57-64`) loses the turn line.
   - (US6) `crates/finder/web/src/components/TrackControl.test.tsx:20-29` and `crates/finder/web/src/components/TrackControl.test.tsx:31-36`: render
     `TrackControl` itself (its readout drawn as today), where they rendered the guidance.
   - (US6) `crates/finder/web/e2e/simulate.spec.ts:128-182` and `crates/finder/web/e2e/simulate.spec.ts:265-282`: press `More` (where
     closed) before the preview. (US6) `crates/finder/web/e2e/tracking.spec.ts:97-119` and
     `crates/finder/web/e2e/tracking.spec.ts:121-137`: press `More` (where closed) before the
     readout; the readout is read in the region `More`. (US6) `crates/finder/web/e2e/simulate.spec.ts:184-218`: press `More` once the page opens; the
     chart header (`crates/finder/web/e2e/simulate.spec.ts:191`) is found inside the region `More`. (US6) Its turn words (`crates/finder/web/e2e/simulate.spec.ts:192`) and their
     absence once stale (`crates/finder/web/e2e/simulate.spec.ts:203`) read the region `More`; the target region's `Pointing stale`
     (`crates/finder/web/e2e/simulate.spec.ts:198`) as it is; 063's edits of the same file
     (`crates/finder/web/e2e/simulate.spec.ts:285-348` with its `setKind` import at `crates/finder/web/e2e/simulate.spec.ts:5`, 063 US23, and `crates/finder/web/e2e/simulate.spec.ts:220` and `crates/finder/web/e2e/simulate.spec.ts:232`, 063 US26) are
     outside these lines and stay. (US6) 063's edit (063 approval 7, 063 US23) of
     `crates/finder/web/e2e/goto.spec.ts:118-173` ("one sync on Start": the preview read on
     `/`) presses `More` before that read (`crates/finder/web/e2e/goto.spec.ts:133-134`; More stays open for its `src` read at `crates/finder/web/e2e/goto.spec.ts:147`, on the same page).
8. **The target line** (US7, FR-013, FR-014, FR-033). Every item is US7's (the old US7 and
   US16, merged). US7 merges before US6, so when it edits these tests the turn and tilt line
   is still the target line's; approval 7's edits (US6) follow from the text US7 leaves. 063's `SiteOnStart.test.tsx` 063 US11-S4 (the
   guidance's `Set your site` and its text at `/`) is not edited: the region `Target M42`
   holds `A site is needed. Set your site on Start.` and the link (plan.md § Shapes).
   - (US7) `crates/finder/web/src/components/GuidanceBlock.test.tsx:24-35`: `Pointing 2 min ago` to
     `pointing 2 min ago`; (US7) `crates/finder/web/src/components/GuidanceBlock.test.tsx:44-48`: `Solve a frame` to `Waiting for a live solve.`; (US7) `crates/finder/web/src/components/GuidanceBlock.test.tsx:80-90`:
     `below the minimum altitude` to `M8 · too low` and `under your 15°`. Why: Observe's status words.
   - (US7) `crates/finder/web/src/components/GuidancePush.test.tsx:30-35`: both axes rounding to
     zero now read `On target` (decision 4); the case keeps the positive words with one axis
     at zero (turn −0.04°, tilt 2.0° reads `right 0.0° · up 2.0°`). `crates/finder/web/src/components/GuidancePush.test.tsx:37-47`: `[data-away]`
     reads `2.8° away · pointing 2 min ago` (and `0.4° away · …`), and without a separation
     the line reads `pointing 2 min ago` with no `[data-away]`. `crates/finder/web/src/components/GuidancePush.test.tsx:49-65`: the order list
     becomes the push words, that line, then the turn and tilt line (the target line's until
     US6, approval 7). `crates/finder/web/src/components/GuidancePush.test.tsx:67-106`:
     its last check (`crates/finder/web/src/components/GuidancePush.test.tsx:105`, `[data-away]`
     after the directions come back, `SESSION` with `separation_deg` 2.83) reads `2.8° away ·
     pointing 2 min ago` (`SESSION`'s pointing is `TIME` − 120,
     `crates/finder/web/src/test/targets.ts:69-82`), as `crates/finder/web/src/components/GuidancePush.test.tsx:41` does; the rest of the case (no
     `[data-push]` and no `[data-away]` for the five sessions without directions and both
     stale forms, and the push words at `crates/finder/web/src/components/GuidancePush.test.tsx:104`) as it is. Why: the away and age words are one line.
9. **What to do next** (US8, FR-015 to FR-019). Every item is US8's (the old US8 and US17,
   merged): the GoTo button's name and `Nudge` behind its button.
   - (US8) `crates/finder/web/src/components/StopButton.test.tsx:126-147` (the GoTo case, as 063's
     approval 6, 063 US9, leaves it: its session of kind visual, `serve`'s V) and
     `crates/finder/web/src/components/StopTrack.test.tsx:62-84` (its 2 `/` rows, whose `GoTo` is read at `crates/finder/web/src/components/StopTrack.test.tsx:81`; 063 edits
     its `serve`, 063 US9, and its `/settings` rows, `/setup` before 063: their positive control, 063 US23, and their path, 063 US26): the button `GoTo` to `GoTo
     M42`.
   - (US8) `crates/finder/web/src/components/GoToControl.test.tsx:18-35` (4 rows): `GoTo` to the
     row's target, `GoTo M8` (session-below-horizon), `GoTo M31` (session-sun-up), `GoTo M42`
     (session-no-sync) and `GoTo M42` (session-low-approach). They hold from US8 on: US8
     draws `GoTo <name>` alone, whatever `goto` holds (FR-015), and from US18 the recorded
     `done` progress that session-below-horizon, session-no-sync and session-low-approach
     carry names no target, so it is not Observe's GoTo (FR-020) and `GoTo again` (FR-022)
     never replaces the name; none needs US18's rule.
     (US8) `crates/finder/web/src/components/GoToControl.test.tsx:37-46`: `GoTo` to `GoTo M42` (session-ready). (US8) `crates/finder/web/src/components/GoToControl.test.tsx:71-75`: the query
     of the exact name `GoTo` to a name matching `/^GoTo /`, so the check still finds a
     button that names its target.
   - (US8) `crates/finder/web/src/components/NudgeBlock.test.tsx:59-84`, `crates/finder/web/src/components/NudgeBlock.test.tsx:86-105` and `crates/finder/web/src/components/NudgeBlock.test.tsx:107-121`:
     press `Nudge` (`aria-expanded` `false` to `true`) before the region `Nudge`; the no-mount
     check as it is. Its order check (`crates/finder/web/src/components/NudgeBlock.test.tsx:115-116`, the region `Nudge` after the
     region `Track`) is kept unchanged: the boards (o-on-target, o-night, w-observe) draw
     Track's line before `Nudge`, `Next target` and `GoTo again`, as today's block orders
     them, so the target line keeps that order (FR-017) and no design change reverses it.
   - (US8) `crates/finder/web/e2e/mcp.spec.ts:80`, `crates/finder/web/e2e/goto.spec.ts:196` and
     `crates/finder/web/e2e/goto.spec.ts:264`: `GoTo` (exact) to `GoTo M42`, `GoTo M42` and `GoTo M31`. (US8) `crates/finder/web/e2e/nudge.spec.ts:72-79`
     (the `beforeEach` of its 4 tests): press `Nudge` in the target region before waiting for
     the region `Nudge`.
   Why for each: the GoTo button names its target and Nudge opens behind a button (o-push).
10. **The GoTo card** (US18, FR-020, FR-022, FR-023; the progress's `target_id` is US9's,
    FR-030). Every item is US18's.
    - (US18) `crates/finder/web/src/components/GoToControl.test.tsx:85-93` (3 rows) and `crates/finder/web/src/components/GoToControl.test.tsx:95-105` (2
      rows): the status is read in `GoToCard` rendered with the same session, where it was
      read in `GoToControl`. Why: the progress line moves into the card.
    - (US18) `crates/finder/web/src/components/GoToControl.test.tsx:48-69` (the recorded M42 slew): each recorded session's `goto`
      gains `"target_id":"NGC 1976"` in the test, as the console sends it from US9 (FR-030); the
      recorded fixture is not edited. Its running reads find the status in the card and its
      `done` read the progress line after the status (FR-022), both US18's. Why: healthy
      setup; a progress that names no target is a second sync's and shows no card.
    - (US18) `crates/finder/web/e2e/goto.spec.ts:261-290` ("Stop from the console and Settings halts the axes and reports the observer", `crates/finder/web/e2e/goto.spec.ts:258`, its link `Settings` at `crates/finder/web/e2e/goto.spec.ts:275`,
      as 063's approval 2, 063 US7, renames its title and link): its second pass
      starts the GoTo with the button `GoTo again` in the region `GoTo`, where it pressed
      `GoTo M31`: the first pass's halted GoTo was for M31, the target it chooses again, so
      its card stands (FR-020); the status reads as they are. Why: a stopped GoTo's card
      belongs to its target until a new GoTo or a new target.
    - (US18) `crates/finder/web/e2e/mcp.spec.ts:80` needs nothing more than approval 9's name: its
      own `PUT /api/session` changes the target from goto.spec's M31, which clears that
      halted progress (FR-030, US9), and a halted GoTo for M31 is not Observe's GoTo under
      M42 in any case (FR-020), so `GoTo M42` shows.
11. **The GoTo's progress names its target** (US9, FR-030):
    `crates/finder/tests/console/model_docs.rs:23-26`: the README sentence it pins, from
    "retaining its result until the next GoTo;" to "retaining its result until the next
    GoTo or a change of target;". The field list the same sentence pins, `goto: {state,
    correction, error_arcsec, reason, frame_id, frame_time}`, does not change: the README
    (`crates/finder/README.md:847-853`) keeps that list and names `target_id` in a sentence of
    its own after the one on `destination` (`crates/finder/README.md:856-860`), as it names
    `destination` and `error_east_arcsec` outside the list: "A GoTo's progress also carries
    `target_id`, the `id` of the target it was started for; a second sync's carries none, and
    a session edit that changes the target's `id` clears a finished progress that has one." Why:
    a change of target clears a finished GoTo. Every
    other Rust test passes unchanged: each reads `goto` while it runs, at its end before any
    change of target, or after a target set straight on the session
    (`crates/finder/tests/support/goto.rs:278-286`), which is no session edit of the page,
    an MCP client or the overrides; `target_id` is one more field, which no test counts.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The page's Vitest scenarios run in `npm test` and its browser
  scenarios in `CI=1 npm run e2e`, later commands of the `test` gate, in `crates/finder/web`.
  No scenario needs hardware or a network.
- **The Observe rig** (`crates/finder/web/src/test/observe.ts`, US1 writes it; later stories
  add exports and change none): `observe(session, answers?, path?)` replaces the location
  with `path` (default `/`); sets fake timers (`vi.useFakeTimers()`) with the system time
  `TIME` × 1000 and mocks `document.visibilityState` as `visible`, as
  `crates/finder/web/src/App.live.test.tsx:73-80` does with a date of its own; stubs `EventSource` with `LiveSource`,
  an `EventTarget` whose constructions are kept and whose `emit(report)` dispatches a `live`
  `MessageEvent` carrying the report's JSON, as `crates/finder/web/src/App.live.test.tsx:11-21`
  does; stubs `fetch` to answer by path (the URL before any `?`), an answer in `answers` for
  that path first (a function of the method and the body, returning the body or a
  `Response`), and else: `GET /api/session` the rig's session (`setSession(next)` replaces it
  for later reads); `PUT /api/session` `200` with the rig's session as it stands (a write
  changes nothing the rig answers); `GET /api/similar` `SIMILAR_M42`
  (`crates/finder/web/src/test/fixtures.ts`); `GET /api/activity` `{"activity":[]}`;
  `GET /api/samples` `[]`; `GET /api/health` `{"status":"ok","version":"test","database":
  {"catalog":"fixture","stars":1,"patterns":1,"min_fov":10,"max_fov":30},"samples":0}`;
  `GET /api/setup` 063's checklist for the session's `session_kind` as it stands: V for
  `visual` and I for `imaging`, each holding `solving_at` (tonight's solving evidence, 063
  FR-043), and N with no kind (`V`, `I` and `N` imported from 063's
  `crates/finder/web/src/test/frame.ts`); `GET /api/imaging` `{"state":"off"}`, as 063's
  page rig serves it; any other `POST` or `DELETE` `200` `{}`; any other `GET`
  `{"version":"test"}` (junk to 063's status read, `useStatus`, which keeps no view of it,
  063 FR-027 under FR-002's rule). Every request is kept as its method, URL and body; then it
  renders `<App />`. The Observe rig is 069's own module beside 063's page rig (`stub` and
  `rig` of `crates/finder/web/src/test/frame.ts`, 063 US17, whose answers, kind rule and
  setup write rule 063 US17-S3 proves): it imports V, I and N from there and no 069 story writes
  that file. Its kind runs the other way (the checklist follows the session's kind; in 063's
  rig the session's kind follows the checklist), so in both the two agree. **Settle** means
  `await act(() => vi.advanceTimersByTimeAsync(0))`, and **after n s** that with n seconds;
  the session's and the checklist's first reads answer at the first settle, so a typed path
  with a kind opens its page after it (063 FR-040, FR-042 and plan trap 16: a load opens a
  typed page only once the checklist's first good answer holds `solving_at`, else Start).
  **Sends** means the stub received that method and URL with exactly that JSON
  body, or no body where none is named. **Emits** means `LiveSource.made[0].emit(report)` and
  then settles.
- **The times.** `TIME` is `Date.parse("2026-01-16T02:00:00Z") / 1000`
  (`crates/finder/web/src/test/targets.ts:67`); `RISE` is `TIME` + 27,000 (09:30 UTC),
  `TRANSIT` `TIME` + 36,000 (12:00 UTC) and `SET` `TIME` + 50,400 (16:00 UTC). Times are
  asserted by their `<time>` element's `dateTime`, which is the same in every time zone.
- **The kind session K** is `{"session_kind":"visual","site":{"lat_deg":40,"lon_deg":-75},
  "min_alt_deg":15,"time":TIME,"target":null,"pointing":null,"node":{"address":"scope:50051",
  "token_set":true,"connected":true,"last_frame_age_s":0,"offset_s":0,"camera":null,
  "stars":30,"out_of_range":[]},"mount":{"connected":true,"board":null,"firmware":null,
  "moving":false}}`: a connected scope node (so the page opens `/api/live`) and a connected,
  still mount; no `guidance`, `goto`, `goto_refusal`, `track`, `motion`, `imaging_camera` or
  `aim`. **K without the kind** is K less `session_kind` (063 opens Start for it). **K
  without a mount** is K less `mount`.
- **The target M42** is `base.target` of `crates/finder/web/src/test/fixtures/session-track.json`:
  `{"id":"NGC 1976","messier":"M42","common_names":["Great Orion Nebula","Orion Nebula"],
  "code":"Cl+N","kind":"Nebula with cluster","family":"nebula","ra_deg":83.81867,
  "dec_deg":-5.38967,"constellation":"Ori","major_arcmin":90,"minor_arcmin":60,"pa_deg":null,
  "mag":4}`.
- **aimed(g)** is K with `target` M42, `guidance` g and `pointing` `{"seq":7,"time":TIME-1,
  "ra_deg":83.82,"dec_deg":-5.39,"alt_deg":43,"az_deg":161.8,"source":"live","frame_id":7}`.
  Its pointing is a live one a second old, so the page's clock runs from `TIME` and its
  pointing turns stale after 4 s more (`crates/finder/web/src/useLive.ts:66`).
- **The guidances.** PUSH `{"class":"pointable","turn_deg":2.71,"tilt_deg":-1.43,
  "separation_deg":5.53}`; ON `{"class":"pointable","turn_deg":0.04,"tilt_deg":-0.03,
  "separation_deg":0.0039}`; BARE `{"class":"pointable"}`; BELOW `{"class":"below_horizon",
  "rise":RISE,"transit":TRANSIT,"set":SET}`; LOW `{"class":"too_low","rise":RISE,
  "transit":TRANSIT,"set":SET}`; NEVER `{"class":"too_low","never":true,"transit":TRANSIT}`;
  SUN `{"class":"sun_guard"}`; NOSITE `{"class":"no_site"}`.
- **live(s)** is the live report `{"frame_id":42,"time":TIME,"pointing_seq":8,
  "preview_seq":42,"stars":67,"report":ORION2 with "name":null and "pointing_seq":8,
  "guidance":s.guidance}` (`guidance` left out when s has none). ORION2
  (`crates/finder/web/src/test/fixtures/orion2.json`) solves in Orion at `05h 40m 46s`,
  `−04° 14′ 46″` with the objects M42, M78 and M43 in that order, the nearby M79 and M50, 55
  catalog stars (30 matched, 25 not; Alnitak, `HIP 26727`, mag 1.74, matched; `HIP 28413`,
  mag 4.53, matched) and 67 detected stars; its pointing's sequence 8 is newer than aimed's 7,
  so the page takes the live report's guidance. **unsolved** is `{"frame_id":43,"time":TIME,
  "pointing_seq":null,"preview_seq":null,"stars":12,"report":ROOF with "name":null}`
  (`crates/finder/web/src/test/fixtures/roof.json`, which does not solve).
- **Track.** HERE is `{"wanted":true,"state":"tracking","target":{"id":"here","messier":null,
  "common_names":[],"code":"Place","kind":"Place","family":"star","ra_deg":84.1,"dec_deg":-3.6,
  "constellation":"Ori","major_arcmin":null,"minor_arcmin":null,"pa_deg":null,"mag":null},
  "here":{"ra_deg":84.1,"dec_deg":-3.6,"ra_text":"05h 36m 24s","dec_text":"−03° 36′ 00″",
  "constellation":{"abbr":"Ori","name":"Orion"}}}` (072 FR-007's fields; the texts are the
  oracle, written as the console writes a solve's place). Its `target` is the here place the
  server always sends for a here run (`TrackView.target` is not optional,
  `crates/finder/src/session.rs:166`; id `here`, kind `Place`, `family` `star` from
  `Family::of("Place")`, no `body`, `crates/finder/src/session.rs:1124-1145`), so a
  TrackControl that named `track.target` before `here` would read `Tracking here`. TRACKING is `{"wanted":true,"state":"tracking","target":M42,"readout":
  {"rms_arcsec":5.08,"field_rotation_deg_per_min":0.2496,"longest_exposure_s":3.67}}`;
  PUSHED is TRACKING with `"push":{"state":"following","ra_deg":83.9,"dec_deg":-5.3,
  "at":TIME-2}`; SATURN is `{"wanted":true,"state":"tracking","target":{"id":"Saturn",
  "messier":null,"common_names":[],"code":"Pl","kind":"Planet","family":"planet",
  "ra_deg":350.1,"dec_deg":-5.2,"constellation":"Aqr","major_arcmin":null,"minor_arcmin":null,
  "pa_deg":null,"mag":1.1,"body":"saturn"}}`. A session with a readout's
  `longest_exposure_s` also carries `"imaging_camera":{"width_mm":23.5,"height_mm":15.6,
  "pitch_um":3.76}`, as TrackControl shows it only then
  (`crates/finder/web/src/components/TrackControl.tsx:19`).
- **The GoTos** (067's fields, `crates/finder/src/goto.rs:680-722`,
  `crates/finder/src/session.rs:686-720`, and FR-030's `target_id`, which every GoTo below
  carries as `"target_id":"NGC 1976"`, M42's `id`). SLEW is aimed(PUSH) with
  `"goto":{"state":"slewing",
  "correction":0,"error_arcsec":null,"reason":null,"destination":{"alt_deg":29.6,
  "az_deg":119.8,"to_go_deg":11.73}}` and `"mount":{"connected":true,"board":null,
  "firmware":null,"moving":true,"counted":{"source":"counts","alt_deg":41.2,"az_deg":121.5,
  "ra_deg":80.1,"dec_deg":2.3,"time":TIME}}`; CORRECT is aimed(PUSH) with `"goto":{"state":
  "correcting","correction":1,"error_arcsec":250.4,"reason":null}` and the still mount; DONE
  is aimed(ON) with `"goto":{"state":"done","correction":1,"error_arcsec":21.3,"reason":null}`
  and the still mount; STOPPED is aimed(PUSH) with `"goto":{"state":"failed","correction":0,
  "error_arcsec":null,"reason":"the azimuth axis turned 2.2° but the telescope moved 0.1′:
  check the mount for a snag or a slipping clutch"}` (067 FR-006's words) and the still mount;
  HALTED is STOPPED with `"state":"halted"` and `"reason":"the observer stopped it"`. **A
  second sync** is SLEW whose `goto` has no `target_id`, with `"motion":{"by":"page",
  "tool":"second_sync","since":TIME}`.
- **The activity entries** (062 FR-033): A1 `{"seq":1,"tool":"set_target","words":"An MCP
  client set the target to M42","target":"M42","at":TIME-60}`; A2 `{"seq":2,"tool":
  "goto_target","words":"An MCP client started a GoTo to M42","target":"M42","at":TIME+3}`;
  A3 `{"seq":3,"tool":"start_imaging_run","words":"An MCP client started an imaging run on
  M42","target":"M42","at":TIME+8,"watch":"/imaging"}`; A4 `{"seq":2,"tool":
  "set_session_kind","words":"An MCP client made this a visual session","at":TIME+3}`.
- **The samples answer** SAMPLES is `[{"name":"orion2.jpg","label":"Orion2"}]`.
- **The simulate console** is the Playwright project `simulate`'s server, which 063's
  `kind-simulate` project gives the imaging kind with `line_up` skipped, and where
  `e2e/observe-page.spec.ts` runs with one worker (owner approval 1). `kind-simulate` also
  waits until `GET /api/setup` holds `solving_at` (063 approval 3), so a `page.goto("/")`
  there opens Observe at load (063 FR-042); the site the helpers below set before each load
  (40° N 75° W) keeps that evidence inside tonight's bound (063 FR-043), whatever site an
  earlier file left. **Aimed in the browser**
  means the test sent `POST /api/track` `{"on":false}`, `PUT /api/session`
  `{"target":null}` (so a GoTo an earlier file left finished starts no card, FR-030),
  `PUT /api/session`
  `{"site":{"lat_deg":40,"lon_deg":-75},"target":"M42","min_alt_deg":15,
  "camera_settings":{"exposure_ms":200,"gain":1}}`, `POST /api/sim/telescope`
  `{"alt_deg":50,"az_deg":120}` and `POST /api/sim/frames` `{"running":true}`, and waited
  until `GET /api/session`'s `pointing.source` is `live`: the steps by which
  `crates/finder/web/e2e/tracking.spec.ts:42-57` sets its night, less its `imaging_camera` and
  its model reset, and with that wait where it waits for `model.syncs` above 0; it sets no
  kind. **Aimed
  with no target** is the same with `"target":null` in the second `PUT`. **Aimed by Track**
  is aimed in the browser, then `POST /api/track` `{"on":true}` and a wait of up to 120 s
  until `track.state` is `tracking`, as `crates/finder/web/e2e/tracking.spec.ts:60-71` does,
  so M42 is centred and is the rows' reference (the first object inside the field,
  `crates/finder/web/src/App.tsx:179-182`); the test turns Track off after it.
- **Not red by day** and **red at night**: a full-page screenshot's pixels off night red, counted
  as `crates/finder/web/e2e/imaging.spec.ts:7-24` counts them, are more than 10,000 by day (the
  day page is not red) and none once the switch `Night mode: red and black` is on. **Fits** means
  `document.documentElement.scrollWidth` is at most the viewport's width.
- **Oracles.** The fixtures above, 062's and 067's field names and words, the console's
  progress words (`crates/finder/web/src/components/GoToControl.tsx:8-20`, landed), and the
  words of these scenarios. No expected value comes from page code.

### User Story 1 - Tools tests the solver on a sample or a picture of your own, and brings back the last sample (Priority: P1)

As the developer or the observer at the bench, I open Tools and chart a sample frame or a
picture of my own, without the telescope and without it touching Observe.

**Why this priority**: The testing tools need their home before they leave Observe (D1;
decision 10).

**Independent Test**: `crates/finder/web/src/components/TestingSection.test.tsx`, new, with
the Observe rig `crates/finder/web/src/test/observe.ts`, new, under `npm test`.

*Merged on 2026-12-05 from the old US4, whose scenarios S1 to S2 are now US1-S5 to US1-S6 (spec.md § Clarifications, Session 2026-12-05):*

As the observer at the bench, I open Tools and find the last sample I charted there solved and
charted again in `Testing`.

**Why this priority**: D1 and decision 10 (a): the last sample comes back with the testing
tools, before `/` stops restoring it (US5).

**Independent Test**: `crates/finder/web/src/components/TestingRestore.test.tsx`, new, and the
edited tests of owner approval 5 from US1, under `npm test` and `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the Observe rig at `/tools` with K and `GET /api/samples` answered SAMPLES,
   **When** a committed test settles, **Then** it asserts the heading level 1 `Tools`; the
   region `Testing` (exact) after the region `Focus a camera` in document order, holding
   the heading level 2 `Testing`, the text `Solve a sample frame or a picture of your own and
   chart it, to test the solver without the telescope.`, the buttons `Chart the Orion sample`
   and `Open your own frame`, the heading level 3 `Sample frames` with the button `Orion2`,
   and the text `Database: fixture, 1 stars, fields 10–30° · finder test` last; and no image
   whose name begins `Chart of`.
2. **Given** the Observe rig at `/tools` with K and `POST /api/solve` answered ORION2,
   **When** a committed test settles, presses `Chart the Orion sample` and settles, **Then**
   it asserts a request `POST /api/solve`; within the region `Testing` the heading level 3
   `Orion`, the image `Chart of orion2.jpg with the solution drawn on it`, the group `Show on
   the chart`, the heading `In the field` and the button `Choose another frame`, the heading
   before the image, the image before `In the field` and `In the field` before the heading
   `Sample frames` in document order; the path `/tools`; and no heading `Orion` outside the
   region.
3. **Given** the Observe rig at `/tools` with K, `POST /api/solve` answered ROOF, then
   ORION2, and `URL.createObjectURL` and `URL.revokeObjectURL` stubbed as
   `crates/finder/web/src/App.calm.test.tsx:139-140` stubs them (jsdom has neither),
   **When** a committed test settles, presses `Open your own frame`, sets the file
   input of the dialog `Choose a frame` to a `frame.jpg` file, settles, then presses `Try
   again at 5σ` and settles, **Then** it asserts the dialog `Choose a frame` open after the
   first press; within the region `Testing` the heading level 3 `No match` and the button
   `Try again at 5σ`; that the second `POST /api/solve`'s form holds `sigma` `5`; and after it
   the heading level 3 `Orion` within the region.
4. **Given** the Observe rig at `/tools` with K and `POST /api/solve` answered `500`
   `{"error":"no stars"}`, **When** a committed test settles, presses `Chart the Orion sample`
   and settles, **Then** it asserts within the region `Testing` an element with the role
   `alert` holding `That frame did not go through.` and `no stars`, and the button `Try
   again`.
5. **Given** the Observe rig at `/tools` with K, `finder.frame` set to `"orion2.jpg"` and
   `POST /api/solve` answered ORION2, **When** a committed test settles, **Then** it asserts a
   request `POST /api/solve` and, within the region `Testing`, the heading level 3 `Orion`.
6. **Given** the tests owner approval 5 edits from US1 with their edits, **When** `CI=1 npm run
   e2e` runs, **Then** they pass.

### User Story 2 - The chart's stars stay put, and the survey leaves (Priority: P1)

As the observer, I see every catalog star of the frame as a steady dot sized by its
brightness, with the solve's rings over them as today, and the page loads nothing from
another host.

**Why this priority**: D2, "the disappearing star dots"; D3.

**Independent Test**: `crates/finder/web/src/components/SteadyChart.test.tsx`, new, under
`npm test`; the edited `crates/finder/web/src/offline.test.ts` and
`crates/finder/web/e2e/console.spec.ts:126-139` (owner approval 3).

**Acceptance Scenarios**:

1. **Given** `Chart` rendered with `live`, `layers` `DEFAULT_LAYERS`, the label `Live frame
   42` and the report ORION2, then rerendered with ORION2 whose every star has `matched` false
   and no `detected`, **When** a committed test reads each render, **Then** it asserts in
   each 55 elements `circle.dot` inside the chart's figure, one per catalog star by its
   `data-dot`; that `HIP 26727`'s dot radius over `HIP 28413`'s equals (3 − 0.3 × 1.74) /
   (3 − 0.3 × 4.53) within 1 %; that each star's dot is the same element with the same radius
   in both renders; and 30 elements `.mark-matched` and 25 `.mark-expected` in the first, 0
   and 55 in the second.
2. **Given** `Chart` rendered with ORION2, not live, its `layers` held in the test's own state
   from `DEFAULT_LAYERS` and its `onLayers` setting them (as
   `crates/finder/web/src/components/ChartSeen.test.tsx:9-12` does), **When** a committed
   test presses the legend's buttons whose names begin `Matched` and `Unseen`, **Then** it
   asserts no element `[data-star]` and 55 elements `circle.dot` in the figure.
3. **Given** the Observe rig with K, **When** a committed test settles and emits live(K),
   **Then** it asserts the image `Chart of Live frame 42 with the solution drawn on it`, no
   button `Show the survey image` and no heading `The same field in a sky survey`.
4. **Given** the edited `crates/finder/web/src/offline.test.ts` and
   `crates/finder/web/e2e/console.spec.ts:126-139` (owner approval 3), **When** `npm test`
   and `CI=1 npm run e2e` run, **Then** they pass: the page's source names no URL of another
   host, and `/` (and, from US1, `/tools` with the sample charted, owner approval 5) loads
   nothing from another host.

### User Story 3 - The first-run card, the health line and the frame chip leave Observe (Priority: P1)

As the observer, I find no first-run card and no health line on Observe; with nothing solved
yet Observe says it is waiting for the finder camera.

**Why this priority**: D1: nothing of today's view stays, and the sample and the uploads have
their home (US1).

**Independent Test**: `crates/finder/web/src/components/ObserveWaiting.test.tsx`, new, and
the edited tests of owner approval 4 from US3, under `npm test` and `CI=1 npm run e2e`.

*Merged on 2026-12-05 from the old US13, whose scenario S1 is now US3-S4; its S2, the same as US3-S3, is dropped (spec.md § Clarifications, Session 2026-12-05):*

As the observer, I find no frame chip in the top bar on any page; a frame is picked only in
Tools' `Testing`.

**Why this priority**: D1 and decision 10 (a): the uploads' picker lives on Tools (US1).

**Independent Test**: `crates/finder/web/src/components/NoFrameChip.test.tsx`, new, and the
edited tests of owner approval 4 from US3, under `npm test` and `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with K, and a second render with K plus `target` M42, **When** a
   committed test settles each, **Then** it asserts in the first, in `main`, the heading level
   1 `Observe`, the text `Waiting for the finder camera's first live solve.` and the link
   `Open Start` with `href` `/start`; no element `footer` in `main`; and in the document no
   heading `Chart a frame` and no button `Chart the Orion sample` or `Open your own frame`;
   and in the second that text and that link after the region whose name begins `Target` in
   document order, and no heading `Observe`.
2. **Given** the Observe rig with K, **When** a committed test settles and presses `Open
   Start`, **Then** it asserts the path `/start` by `history.pushState` and the heading
   `Start` (level 1).
3. **Given** the tests owner approval 4 edits from US3 with their edits, **When** `npm test`
   and `CI=1 npm run e2e` run, **Then** they pass.
4. **Given** the Observe rig with K rendered in turn at `/`, `/start`, `/settings`, `/tools`
   and `/imaging`, **When** a committed test settles each, emitting live(K) in the render at `/`
   before it reads (before US3 the frame chip there then reads `Live frame 42`), **Then** it
   asserts in each that the banner holds the button `Choose target`, no button `Frames` and no
   button whose name begins `Live frame`.

### User Story 5 - Observe charts only what the finder camera sees, and says where it points (Priority: P1)

As the observer with no target, I see where the finder camera points, the chart, and what
is in the field in one line.

**Why this priority**: o-choose: the first thing Observe tells.

**Independent Test**: `crates/finder/web/src/components/ObservePointing.test.tsx`, new, under
`npm test`.

*Merged on 2026-12-05 from the old US14, whose scenarios S1 to S3 are now US5-S5 to US5-S7 (spec.md § Clarifications, Session 2026-12-05):*

As the observer, I see on Observe only the finder camera's live frames; a sample I charted on
Tools comes back on Tools, never on Observe.

**Why this priority**: D1; one chart per page, so a test frame never stands in for the sky.

**Independent Test**: `crates/finder/web/src/components/ObserveLive.test.tsx`, new, and the
edited tests of owner approval 5 from US5, under `npm test` and `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with K, **When** a committed test settles and emits live(K),
   **Then** it asserts the region `Pointing` holding the text `Pointing at`, the heading level
   1 `Orion` and the text `05h 40m 46s · −04° 14′ 46″ · solved 0 s ago`; the image `Chart of
   Live frame 42 with the solution drawn on it`; the text `In the field: M42 · M78 · M43 · 67
   stars`; the region `Pointing` before the image and the image before that text in document
   order; one heading `Orion` in the document; and no text `Waiting for the finder camera's
   first live solve.`
2. **Given** the Observe rig with K, **When** a committed test settles and emits unsolved,
   **Then** it asserts the region `Pointing` holding the heading level 1 `No match` and the
   text `12 stars in the last frame`; the image `Frame Live frame 43`; and no text beginning
   `In the field:`.
3. **Given** the Observe rig with K, and a second render with aimed(PUSH), **When** a
   committed test settles each and emits nothing, **Then** it asserts in the first the
   region `Pointing` holding the heading level 1 `Observe` and the text `Waiting for the
   finder camera's first live solve.`; and in the second no region `Pointing`, no heading
   `Observe`, and that text after the region whose name begins `Target` in document order.
4. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles and emits
   live(aimed(PUSH)), **Then** it asserts no region `Pointing`, the text `In the field: M42 ·
   M78 · M43 · 67 stars` after the image `Chart of Live frame 42 with the solution drawn on
   it` in document order.
5. **Given** the Observe rig with K, `finder.frame` set to `"orion2.jpg"` in `localStorage`
   before the render and `POST /api/solve` answered ORION2, **When** a committed test settles
   and after 1 s, **Then** it asserts no request `POST /api/solve`; in `main` the heading
   level 1 `Observe` and the text `Waiting for the finder camera's first live solve.`; and no
   image whose name begins `Chart of`.
6. **Given** the Observe rig with K, **When** a committed test settles, emits live(K) and then
   unsolved, **Then** it asserts after the first emit
   the image `Chart of Live frame 42 with the solution drawn on it`; after the second the
   image `Chart of Live frame 43 with the solution drawn on it` and no image `Frame Live
   frame 43` (the chart holds the last live solve, as
   `crates/finder/web/src/components/Chart.tsx:56-57` does, named by the newest frame as
   `crates/finder/web/src/components/Chart.tsx:302` names it today); and in the document no
   button whose name begins `Try again` and no text `That frame did not go through.`
7. **Given** the tests owner approval 5 edits from US5 with their edits, **When** `npm test`
   and `CI=1 npm run e2e` run, **Then** they pass.
8. **Given** the Observe rig with K plus `track` HERE, a second render with K, and a third
   with K plus `track` HERE with `"wanted":false,"state":"off"` (a here run that has ended),
   **When** a committed test settles each and emits live(that session), **Then** it asserts in
   the first the region `Pointing` holding the region `Track`, its switch `Track` checked and
   the text `Tracking 05h 36m 24s −03° 36′ 00″ · Orion`, and no region whose name begins
   `Target`; in the second no region `Track`; and in the third no region `Track`.

### User Story 7 - The target line says what the target is, where to push, or why it cannot be pointed at (Priority: P1)

As the observer with a target, I read in one place what it is and, while I cannot point at it,
why not.

**Why this priority**: The target first is the owner's ask; GoTo and the rest hang on it. Cut
from US7 (where to push, or on target) by 063's measured rates (2026-12-04).

**Independent Test**: `crates/finder/web/src/components/ObserveTarget.test.tsx`, new, and the
edited tests of owner approval 8 from US7, under `npm test`.

*Merged on 2026-12-05 from the old US16, whose scenarios S1 to S4 are now US7-S5 to US7-S8; its S5, the same as US7-S4, is dropped (spec.md § Clarifications, Session 2026-12-05):*

As the observer with a target I can point at, I read which way to push or that I am on it, and
a test frame never gives me directions.

**Why this priority**: decision 4 and the push words are what the target line is for.

**Independent Test**: `crates/finder/web/src/components/ObservePush.test.tsx`, new, and the
edited tests of owner approval 8 from US7, under `npm test`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles and then
   after 6 s, **Then** it asserts the region `Target M42`'s text holding `Pointing stale` and
   `no solve for 7 s`, and no element `[data-push]` in it.
2. **Given** the Observe rig with aimed(BELOW), aimed(LOW), aimed(NEVER), aimed(SUN) and
   aimed(NOSITE), one render each, **When** a committed test settles each and, in the last,
   presses the link `Set your site`, **Then** it asserts within the region `Target M42`:
   BELOW the texts `Nebula with cluster · Below the horizon` and `M42 · below the horizon`
   and the `<time>` elements with `dateTime` `2026-01-16T09:30:00.000Z`,
   `2026-01-16T12:00:00.000Z` and `2026-01-16T16:00:00.000Z` after the words `Rises`,
   `Transits` and `Sets`; LOW the texts `M42 · too low` and `under your 15°` and the same
   three times; NEVER `M42 · too low`, `It never reaches 15° at this site.` and one
   `<time>`, after `Transits`; SUN `M42 · inside the Sun guard` and `The console will not
   point within 15° of the Sun.`; NOSITE the text `A site is needed. Set your site on Start.`
   and the link `Set your site` with `href` `/start`, whose press leaves the path `/start` by
   `history.pushState` (063 FR-034).
3. **Given** the Observe rig with K plus `target` M42 and no `guidance`, **When** a committed
   test settles, **Then** it asserts the region `Target M42` holding the heading level 1 `M42 ·
   Great Orion Nebula`, the text `Nebula with cluster` and the text `Loading guidance…`, and no
   text `Pointable now`.
4. **Given** the tests owner approval 8 edits from US7 with their edits, **When** `npm test`
   runs, **Then** they pass.
5. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles, **Then** it
   asserts the region `Target M42` (exact) holding the heading level 1 `M42 · Great Orion
   Nebula`, the text `Nebula with cluster · Pointable now`, the element `[data-push]` with
   the text `right 2.7° · down 1.4°` and the text `5.5° away · pointing 1 s ago`, the heading
   before `[data-push]` in document order; and no region `Pointing`.
6. **Given** the Observe rig with aimed(ON), and a second render with aimed of ON less its
   `separation_deg`, **When** a committed test settles each, **Then** it asserts in the first
   the region `Target M42`'s text holding `On target · 14″` and no element `[data-push]` in
   it; and in the second its text holding `On target` and no text matching `On target ·`.
7. **Given** the Observe rig with aimed(BARE), **When** a committed test settles, **Then** it
   asserts the region `Target M42` holding the text `Waiting for a live solve.` and no element
   `[data-push]` in the region.
8. **Given** the Observe rig with aimed(PUSH) whose `pointing` has `"source":"upload"` (a frame
   solved on Tools), and a second render with aimed(ON) whose `pointing` likewise has
   `"source":"upload"`, **When** a committed test settles each, **Then** it asserts in each,
   in the region `Target M42`, the text `Waiting for a live solve.`, no element `[data-push]`,
   no text beginning `On target` and no text beginning `turn ` (the turn and tilt line is still
   the target line's until US6; More's is US6-S5's).

### User Story 8 - GoTo names its target after Track's line; Nudge, the next target and the rows (Priority: P1)

As the observer, I start a GoTo to my target by its name or push the tube there, with Track's
line first, and I see when Track holds another target.

**Why this priority**: Observe's purpose is moving the telescope to the target.

**Independent Test**: `crates/finder/web/src/components/ObserveActions.test.tsx`, new, and
the edited tests of owner approval 9 from US8, under `npm test` and `CI=1 npm run e2e`.

*Merged on 2026-12-05 from the old US17, whose scenarios S1 to S5 are now US8-S4 to US8-S8; its S6, the same as US8-S3, is dropped (spec.md § Clarifications, Session 2026-12-05):*

As the observer, I nudge or recenter, pick the next target once I am on target, or send the
telescope to a row of what to look at next.

**Why this priority**: What to do once GoTo names its target (US8).

**Independent Test**: `crates/finder/web/src/components/ObserveNext.test.tsx`, new, and the
edited tests of owner approval 9 from US8, under `npm test` and `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles and presses,
   within the region `Target M42`, the button `GoTo M42`, **Then** it asserts within that
   region the enabled button `GoTo M42`, the text `or push the tube there`, and the region
   `Track` holding the switch `Track` not checked, before `GoTo M42` in document order; no
   button `GoTo again` in the region; and that the press sends `POST /api/goto`.
2. **Given** the Observe rig with aimed(PUSH) plus `"goto_refusal":"the night has no sync
   yet"`, and a second render with aimed(PUSH) plus `track` SATURN, **When** a committed test
   settles each, **Then** it asserts in the first the button `GoTo M42` disabled and
   described by `the night has no sync yet`, and no text `or push the tube there`; and in the
   second the button `GoTo M42` enabled and the text `Track is on: GoTo hands Track the new
   target.` within the region `Target M42`.
3. **Given** the tests owner approval 9 edits from US8 with their edits, **When** `npm test` and
   `CI=1 npm run e2e` run, **Then** they pass.
4. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles, **Then** it
   asserts within the region `Target M42` the button `Nudge` with `aria-expanded` `false` and no
   button `Next target`.
5. **Given** the Observe rig with aimed(ON) plus `track` TRACKING and `imaging_camera`,
   **When** a committed test settles, presses `Nudge`, presses `Nudge` again, presses `GoTo
   M42` and then `Next target`, **Then** it asserts within the region `Target M42` the
   buttons `Nudge`, `Next target` and `GoTo M42`, no button `GoTo again`, no text `or push
   the tube there`, and in the region `Track` an element with the role `status` whose text is
   `Tracking M42`, that region before the button `Nudge` in document order; after the first
   press `Nudge` with `aria-expanded` `true` and the region `Nudge` holding the buttons `Nudge
   up`, `Nudge right`, `Nudge down` and `Nudge left`, after the region `Track`; after the
   second no region `Nudge`; that `GoTo M42` sends `POST /api/goto`; and that `Next target`
   opens the dialog `Choose a target`.
6. **Given** the Observe rig with aimed(ON) plus `track` PUSHED, **When** a committed test
   settles, **Then** it asserts within the region `Target M42` the button `Recenter M42`
   inside the region `Track` and no button `Nudge`.
7. **Given** the Observe rig with aimed(ON), and a second render with aimed(ON) less its
   `mount`, **When** a committed test settles, emits live(aimed(ON)), presses the button `GoTo
   M78` in the first and `Choose M78` in the second, **Then** it asserts in the first the
   region labelled by the heading `What to look at next` holding the buttons `GoTo M78`,
   `Choose M8`, `Choose M20`, `Choose M17`, `GoTo M79` and `GoTo M50`, each in the list item
   of its id, and that the press sends `PUT /api/session` `{"target":"M78"}` and, after its
   answer, `POST /api/goto`, in that order; and in the second the buttons `Choose M78` and
   `Choose M79`, no button whose name begins `GoTo`, and that the press sends `PUT
   /api/session` `{"target":"M78"}` and no `POST /api/goto`.
8. **Given** the Observe rig with K, **When** a committed test settles, emits live(K) and
   presses `Search every target`, **Then** it asserts the button `Search every target` in
   `main` after the region labelled by `What to look at next`, and the dialog `Choose a
   target` open after the press.

### User Story 6 - More holds the chart header, the field list, the live photo, the turn and tilt and Track's readout (Priority: P2)

As the observer, I open More for where the frame points in RA and Dec, the field list and the
live photo, and close it again.

**Why this priority**: The map keeps every one of these; More keeps them off the first screen.

**Independent Test**: `crates/finder/web/src/components/ObserveMore.test.tsx`, new, and the
edited tests of owner approval 7 from US6, under `npm test` and `CI=1 npm run e2e`.

*Merged on 2026-12-05 from the old US15, whose scenario S1 is now US6-S5; its S2, the same as US6-S4, is dropped (spec.md § Clarifications, Session 2026-12-05):*

As the observer, I find in More the turn and tilt and Track's tracking error, field rotation
and longest exposure, which leave the target line and Track's line.

**Why this priority**: The map keeps both; More keeps them off the first screen.

**Independent Test**: `crates/finder/web/src/components/ObserveMoreTrack.test.tsx`, new, and
the edited tests of owner approval 7 from US6, under `npm test` and `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles, emits
   live(aimed(PUSH)) and presses the button `More`, **Then** it asserts that before the press
   `More` has `aria-expanded` `false` and there is no region `More`; after it `aria-expanded`
   `true` and the region `More` holding the region labelled by the heading level 2 `Orion` with
   the text `30 of 67 stars matched`, the heading `In the field` and the image `Live preview,
   frame 42`; and in the document one heading `Orion`.
2. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles, emits
   live(aimed(PUSH)) and presses `More` twice, **Then** it asserts no region `More` after the
   second press, `More` with `aria-expanded` `false`, and no image whose name begins `Live
   preview`.
3. **Given** the Observe rig with K, **When** a committed test settles and presses `More`,
   **Then** it asserts the region `More` holding no heading of level 2 and no text beginning
   `turn `.
4. **Given** the tests owner approval 7 edits from US6 with their edits, **When** `npm test` and
   `CI=1 npm run e2e` run, **Then** they pass.
5. **Given** the Observe rig with aimed(PUSH) plus `track` TRACKING and `imaging_camera`,
   **When** a committed test settles, emits live(that session) and presses the button `More`,
   **Then** it asserts the region `More` holding the text `turn clockwise 3° · tilt down 1°`
   and the terms `Tracking error (RMS, last minute)`, `Field rotation` and `Longest exposure
   (1 px smear)` with the values `5″`, `0.25°/min` and `3.7 s`; in the region `Track` no term
   `Tracking error (RMS, last minute)`; and, after 6 s more (the live pointing stale), no text
   beginning `turn ` in the region `More`; and in a second render, the same session whose
   `pointing` has `"source":"upload"`, after the press no text beginning `turn ` in the region
   `More` (FR-033).

### User Story 9 - The console names a GoTo's target (Priority: P1)

As the observer, I find a stopped or finished GoTo kept for the target it was started for: a
new target starts clean, and Start's second sync is never taken for a GoTo.

**Why this priority**: The GoTo card (US18) needs to know which target a GoTo was for,
which the server does not say today (§ Clarifications, review r1). Cut from the card's stories
by 063's measured rates (2026-12-04): the console's one change comes first.

**Independent Test**: `crates/finder/tests/motion/goto/target.rs`, new, and the edited test of
owner approval 11, under `cargo nextest run`.

**Acceptance Scenarios**:

1. **Given** the GoTo test rig of `crates/finder/tests/support/goto.rs` set up as
   `crates/finder/tests/motion/goto/second_sync.rs:29-42` sets it (one sync, M42 the
   target), **When** a committed Rust test in `crates/finder/tests/motion/goto/target.rs` runs
   a second sync to its end by its route and `Rig::finish` as
   `crates/finder/tests/motion/goto/second_sync.rs:43-46` does, sends `PUT /api/session`
   `{"target":"M45"}` and then `{"target":"M42"}`, runs a GoTo to its end the same way, then
   sends `PUT /api/session` `{"target":"M42"}` and then `{"target":"M45"}`, reading `GET
   /api/session` after each `PUT`, **Then** it asserts that no read of the second sync's
   progress holds `target_id`; that its finished progress is still read after each of the
   first two `PUT`s (a change of target keeps it); that every read of the GoTo's holds
   `"target_id":"NGC 1976"`; that its `done` progress is still read after the third `PUT`;
   and that the read after the fourth holds no `goto`.
2. **Given** the test owner approval 11 edits with its edit, **When** `cargo nextest run` runs,
   **Then** it passes.

### User Story 18 - The GoTo card shows the slew, where it landed, Cancel and the corrections (Priority: P1)

As the observer, I watch a GoTo go: the mount's own count of where it is, what is left to go
and plain words when the telescope did not follow; once it is done, where it landed.

**Why this priority**: On a field night a slew read "Slewing" for 35 s with nothing else
(goto-moving), and a slipping clutch went unseen through five corrections (goto-not-moving).

**Independent Test**: `crates/finder/web/src/components/GoToCard.test.tsx`, new, and the edited
tests of owner approval 10, under `npm test` and `CI=1 npm run e2e`.

*Merged on 2026-12-05 from the old US19, whose scenarios S1 to S3 are now US18-S6 to US18-S8 (spec.md § Clarifications, Session 2026-12-05):*

As the observer, I can cancel a running GoTo from its card, I read each correction as it is
made, and the chart steps aside while the mount slews.

**Why this priority**: The slipping clutch's five unseen corrections (goto-not-moving) and
decision 5.

**Independent Test**: `crates/finder/web/src/components/GoToRunning.test.tsx`, new, under
`npm test`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with SLEW, **When** a committed test settles and emits
   live(SLEW), **Then** it asserts within the region `Target M42` the region `GoTo` holding
   an element with the role `status` whose text is `Slewing…`, the text `11.7° to go`, the
   list `GoTo steps` with the items `Slew`, `Solve`, `Correct` and `On target` in order,
   `Slew` alone with `aria-current` `step`, and the texts `Counted pointing: alt 41.2° · az
   121.5°` and `Going to alt 29.6° · az 119.8°`; and within the region `Target M42` no element
   `[data-push]` and no button `GoTo M42` or `GoTo again`.
2. **Given** the Observe rig with SLEW, **When** a committed test settles, emits live(SLEW),
   then sets the session to CORRECT and waits 1 s, then to DONE, emits live(DONE) and waits
   1 s, **Then** it asserts at CORRECT the region `GoTo`'s status `Correction 1 · Planning
   correction… · 250.4″`, `Correct` alone current and no text ending `to go`; and at DONE no
   region `GoTo`, and the region `Target M42` holding the status `Correction 1 · On target ·
   21.3″`, the text `On target · 14″` and the button `GoTo again`, with no button `GoTo M42`.
3. **Given** the Observe rig with STOPPED, and a second render with HALTED, **When** a
   committed test settles each and, in the first, presses `GoTo again`, **Then** it asserts
   in the first within the region `GoTo` the status `GoTo failed · the azimuth axis turned
   2.2° but the telescope moved 0.1′: check the mount for a snag or a slipping clutch` and
   the button `GoTo again`, within the region `Target M42` the element `[data-push]` and no
   button `GoTo M42`, and that the press sends `POST /api/goto`; and in the second within
   the region `GoTo` the status `Halted · the observer stopped it` and the button `GoTo
   again`.
4. **Given** the Observe rig with STOPPED whose `target` is SATURN's target (a finished GoTo
   for another target), and a second render with a second sync, **When** a committed test
   settles each and emits live of that session, **Then** it asserts in the first the region
   `Target Saturn` with no region `GoTo`, no text beginning `GoTo failed` and the enabled
   button `GoTo Saturn`; and in the second no region `GoTo` and the button `GoTo M42` disabled.
5. **Given** the tests owner approval 10 edits with their edits, **When** `npm test` and `CI=1
   npm run e2e` run, **Then** they pass.
6. **Given** the Observe rig with SLEW, **When** a committed test settles and presses the
   button `Cancel GoTo` in the region `GoTo`, **Then** it asserts that the press sends `POST
   /api/stop` with no body and that a `GET /api/session` follows it.
7. **Given** the Observe rig with SLEW, **When** a committed test settles, emits live(SLEW),
   then sets the session to CORRECT and waits 1 s (at least two reads of the same error),
   then to DONE, emits live(DONE) and waits 1 s, then to SLEW and waits 1 s, then to CORRECT
   with `target` SATURN's target and waits 1 s, **Then** it asserts at CORRECT the region
   `GoTo`'s status `Correction 1 · Planning correction… · 250.4″`, `Correct` alone current,
   the list `GoTo corrections` with one item `Arrived 250″ off`, no text ending `to go`, and
   the image `Chart of Live frame 42 with the solution drawn on it` in `main`; at DONE no
   region `GoTo`, and the region `Target M42` holding the status `Correction 1 · On target ·
   21.3″`, the text `On target · 14″`, the list `GoTo corrections` holding `Arrived 250″
   off` and `Correction 1 · 21″ off` in order, and the button `GoTo again` with no button
   `GoTo M42`; at SLEW again the region `GoTo` with no list `GoTo corrections`; and at the
   last, the GoTo still running for M42 after a change of target, the region `Target
   Saturn` holding the region `GoTo` with no list `GoTo corrections`.
8. **Given** the Observe rig with SLEW, and a second render with a second sync, **When** a
   committed test settles each and emits live of that session, **Then** it asserts in the
   first, in `main`, the text `The chart comes back when the mount stops.`, no image whose
   name begins `Chart of` and no text beginning `In the field:`; and in the second no list `GoTo corrections`, no text `The chart
   comes back when the mount stops.`, and the image `Chart of Live frame 42 with the solution
   drawn on it` in `main`.

### User Story 10 - A banner says what an MCP client did (Priority: P2)

As the observer with an MCP client helping, I see on any page, under the top bar, what it just
did, with a link to watch it, and I can close it.

**Why this priority**: 063 decision 6 hands it here; the console works without it.

**Independent Test**: `crates/finder/web/src/components/ActivityBanner.test.tsx`, new, under
`npm test`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with K and `GET /api/activity` answered `{"activity":[A1]}` at its
   first request and `{"activity":[A1,A2]}` after, **When** a committed test settles, then
   after 5 s presses `Close`, then after 5 s more, **Then** it asserts after the first read no
   region `MCP activity`; after 5 s the region `MCP activity` holding the text `An MCP client
   started a GoTo to M42`, the button `Close` and no link `Watch`; and after the press and the
   next read no region `MCP activity`.
2. **Given** the Observe rig with K, `GET /api/activity` answered `{"activity":[A1]}` at its
   first request and `{"activity":[A1,A2,A3]}` after, and `GET /api/imaging` answered
   `{"state":"off"}`, **When** a committed test settles and after 5 s presses the region's
   link `Watch`, **Then** it asserts before the press the region holding `An MCP client
   started an imaging run on M42` and the link `Watch` with `href` `/imaging`; after it the
   path `/imaging` by `history.pushState`, the heading `Imaging`, and the region still
   holding those words with no link `Watch`.
3. **Given** the Observe rig at `/start` with K without the kind and `GET /api/activity`
   answered `{"activity":[A1]}` at its first request and `{"activity":[A1,A4]}` after, **When**
   a committed test settles and after 5 s, **Then** it asserts the heading `Start` (level 1)
   and the region `MCP activity` holding `An MCP client made this a visual session`.
4. **Given** the Observe rig with K and `GET /api/activity` answered `{"status":"ok"}`, then a
   `500` with `{"error":"down"}`, then `{"activity":[A1,A2]}`, then `{"activity":[A1,A2,A3]}`,
   **When** a committed test settles and after 15 s in 5 s steps, **Then** it asserts four
   requests to `/api/activity`, no region `MCP activity` until the fourth answer and after it
   the region holding `An MCP client started an imaging run on M42`, and no uncaught error.

### User Story 11 - Observe fits the phone's first screen, the laptop's two columns and the night (Priority: P2)

As the observer, I see the target, its status and the chart on my phone's first screen, the
chart beside the rest on the Surface or a laptop, and all of it red at night.

**Why this priority**: The phone first, then the Surface (the owner's order); the night.

**Independent Test**: `crates/finder/web/e2e/observe-page.spec.ts`, new, on the `simulate`
project (owner approval 1), under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the simulate console aimed in the browser, **When** a committed Playwright test
   opens `/` in a 448 by 838 viewport (the owner's phone in Chrome, as 063 US6-S5 sizes it; the
   simulate console's frame, 1456 by 1088, is about the finder camera's 4:3), in a 390 by 844
   one and in a 412 by 915 one, day mode, and waits for the
   image whose name begins `Chart of`, **Then** it asserts in each that the region `Target
   M42`'s heading `M42 · Great Orion Nebula`, its region `Track` and the chart's image lie
   wholly in the viewport, each below the one before with no overlap, with the button `Layers`
   wholly inside the image (below 40rem the legend, the group `Show on the chart`, sits behind
   it, 063 FR-049); that the image's bottom lies at or above the top of the navigation
   `Pages`; and that the page fits.
2. **Given** the simulate console aimed in the browser, **When** a committed Playwright test
   opens `/` in a 412 by 915 viewport, waits for the chart, presses `More`, takes a full-page
   screenshot, turns night mode on and takes another, **Then** it asserts the region `More`
   visible, the page fitting by day and by night, the day screenshot not red (more than 10,000
   pixels off night red) and the night screenshot red (no pixel off night red).
3. **Given** the simulate console aimed in the browser, **When** a committed Playwright test
   opens `/` in a 1280 by 800 viewport and in a 1440 by 900 one, waits for the chart, then
   scrolls to the page's end, **Then** it asserts in each that the chart's image's left edge
   lies right of the region `Target M42`'s right edge; both tops within the viewport's first
   300 px before the scroll; the region's left edge and the viewport's right edge less the
   image's right edge each at least 40 px and within 32 px of each other; the image wholly in
   the viewport before and after the scroll; and the page fitting.
4. **Given** the simulate console aimed in the browser and the test routing `GET
   /api/activity` with Playwright's `page.route` to `{"activity":[]}` at its first request and
   to `{"activity":[A2]}` after, **When** a committed Playwright test opens `/` in a 390 by
   844 viewport, waits up to 15 s for the region `MCP activity`, takes a full-page screenshot
   with night mode on, **Then** it asserts the region holding `An MCP client started a GoTo to
   M42` and the button `Close`, the page fitting, and the screenshot red at night.
5. **Given** the simulate console aimed by Track and the browser's clock fixed at
   `similar-m42.json`'s `observer.time` (`page.clock.setFixedTime`, as
   `crates/finder/web/e2e/session.spec.ts:137` fixes it; the request carries the browser's
   time, `crates/finder/web/src/api.ts:1312-1319`), **When** a committed Playwright test
   opens `/` in a 1440 by 900 viewport and waits for the response to `GET /api/similar` whose
   `lat` is `40`, **Then** it asserts the response `200`, its `lon` `-75`, its `observer`
   equal to `crates/finder/web/src/test/fixtures/similar-m42.json`'s, its `reference.id`
   `M42`, its suggestions' ids that file's in order then `M16`, and each saved row's `up` and
   `alt_deg` (within 0.000001°); and, in the region labelled by the heading `What to look at
   next`, under the heading `Like M42: other diffuse nebulae`, one list item per id in that
   order, the first holding `47° up` and the button `GoTo <id>`, each other `below 15°` and
   the button `Choose <id>`, and no button `Set your site` (the checks of
   `crates/finder/web/e2e/session.spec.ts:145-168`, moved).
6. **Given** the simulate console aimed with no target, **When** a committed Playwright test
   opens `/` in a 448 by 838 viewport (the owner's phone in Chrome, as 063 US6-S5 sizes it; the
   simulate console's frame, 1456 by 1088, is about the finder camera's 4:3), in a 390 by 844
   one and in a 412 by 915 one, day mode, and waits for the
   image whose name begins `Chart of`, **Then** it asserts in each that the region
   `Pointing`'s level-1 heading and the chart's image lie wholly in the viewport, each below
   the one before with no overlap, the button `Layers` wholly inside the image (063 FR-049),
   the image's bottom at or above the top of the navigation `Pages`; no region whose name begins `Target`; and that the page fits.

### User Story 12 - The design notes name Observe and Testing (Priority: P3)

As a later spec's author, I read in `DESIGN.md` where each part of the old console view went.

**Why this priority**: The words follow the page; nothing waits on them.

**Independent Test**: `crates/finder/web/src/observeWords.test.ts`, new, under `npm test`.

**Acceptance Scenarios**:

1. **Given** `DESIGN.md` and `.impeccable/design.json`, **When** a committed test reads them as
   `crates/finder/web/src/test/files.ts`'s `readWebFile` reads files, **Then** it asserts that
   `DESIGN.md`'s lines hold `### Observe page — built`, `### Testing section — built` and
   `### MCP activity banner — built` once each; that its text holds `steady dot`, `the target
   line` and `Testing section on Tools` and none of `survey view`, `first-run` and `frame
   chip`; and that the design file's components hold `Observe Page`, `Testing Section` and
   `MCP Activity Banner` once each.

### Edge Cases

- **No kind**: 063 opens Start; Observe never shows (063 FR-039). The banner reads at every
  kind (FR-025).
- **A kind, and no solving evidence yet tonight** (before 30 s of steady live solves, or
  after *Start setup again*): a page load at `/` opens Start (063 FR-042); the bar's
  `Observe` opens Observe, waiting (FR-007) until a live report is charted.
- **A kind and no scope node, or no frame yet**: the waiting line and `Open Start`, under the
  heading `Observe` with no target and under the target region with one (FR-007); a fresh
  tab reaches it by the bar's `Observe`, since such a console never solves live.
- **No mount**: no GoTo, Nudge or Track; the rows' buttons read `Choose` (FR-015 to FR-019).
- **A planet target**: its region is `Target Saturn` and its heading its `id`; the rest as any
  target.
- **A target with no common name**: the heading is its Messier name or `id` alone.
- **Track holding another target**: GoTo hands Track the new target (067 decision 4 (b)); the
  line says so (FR-015).
- **A followed push** (038): Recenter shows in Track's line and Nudge hides until the observer
  recenters (FR-016); Track follows every push, even while no frame solves.
- **A GoTo started by an MCP client**: the card shows it as any GoTo; the banner says who
  started it (FR-020, FR-026).
- **A GoTo already running at load**: the corrections list starts from what the page reads.
- **A GoTo stopped, failed or done, then a new target**: the console clears it (FR-030), so
  the new target starts with `GoTo <name>`; choosing the same target again keeps its card.
  A GoTo still running when the target changes keeps its card until it ends, then shows
  nothing under the new target (FR-020).
- **Start's second sync**: its progress names no target, so Observe shows no card for it;
  while it runs, `GoTo <name>` is disabled as for any running move (FR-020); a change of
  target keeps its finished progress, so Start's message for a failed or halted second sync
  is never lost to a target change (FR-030).
- **A down row** (`up` false): `Choose`, never `GoTo` (FR-018).
- **The live stream stalls**: `Pointing stale` and how long (FR-014); the chart holds the
  last solve for two unsolved frames as today (`crates/finder/web/src/components/Chart.tsx:56-57`).
- **Legend chips off**: the rings leave as today; the dots stay (FR-004).
- **Tools with no scope node**: Testing shows; the links to Tools stay as 063 draws them
  (paired only), and `/tools` opens it by its path (063 FR-039).
- **A sample charted on Tools**: never on Observe, whose chart is the finder camera's alone
  (FR-008); the server records that solve as the session's pointing (`source` `upload`),
  which Observe's target line and More read as none (FR-033), so no push words, `On target`
  or turn and tilt come from a test frame.
- **An activity read that fails or answers junk**: nothing shown, nothing thrown (FR-025).
- **Two windows**: each keeps its own seen and closed entries and its own More.
- **360 px and narrower** are not measured.

## Requirements *(mandatory)*

### Functional Requirements

**Testing on Tools** (US1; decision 10):

- **FR-001**: Tools SHALL end with the region `Testing`, after today's sections, holding the
  heading level 2 `Testing`; `Solve a sample frame or a picture of your own and chart it, to
  test the solver without the telescope.`; the buttons `Chart the Orion sample` (the sample
  `orion2.jpg`) and `Open your own frame`; today's sample grid
  (`crates/finder/web/src/components/FramePicker.tsx:100-151`, its heading at level 3); and,
  last, the health line (`crates/finder/web/src/healthLine.ts:3-11`, from `GET /api/health`).
  The sample grid and the health line SHALL be drawn from a good answer only: a list from `GET
  /api/samples`, and from `GET /api/health` an object holding its `database`; any other answer
  or a failed read SHALL leave them out and throw nothing, as 063 treats a read that fails or
  answers junk (`specs/063-console-pages-share-a-frame/spec.md:2099-2102`). Once a frame is charted, the charted frame (FR-003) and `Choose another frame` follow the
  buttons, and the sample grid and the health line stay after them. The section takes the
  page's session: its frame picker stays non-modal while a mount is described
  (`keepTopBarActive`, as `crates/finder/web/src/App.tsx:372` sets it), and its chart reads
  that session, not live, as the console view charts an upload today (US1-S1, US1-S2).
- **FR-002**: `Open your own frame`, and `Choose another frame` once a frame is charted, SHALL
  open today's frame picker, the dialog `Choose a frame`, unchanged; a sample or file picked
  in the grid or the dialog SHALL be solved by `POST /api/solve` as today
  (`crates/finder/web/src/useSolve.ts:12-37`, with the dialog's solve options) and the path
  SHALL stay `/tools` (US1-S2, US1-S3).
- **FR-003**: The region SHALL show the solved frame as the console view shows an upload
  today: the chart header (`ChartHeader`, at level 3, with `Try again at <n>σ` for a frame
  that does not solve), the field roster, the chart (`Chart`, not live, its legend), then the
  field list; and, for a solve that fails, an element with the role `alert` holding `That
  frame did not go through.`, the message and `Try again` (US1-S2 to US1-S4).

**Steady dots, and the survey leaves** (US2; D2, D3):

- **FR-004**: `Chart` SHALL draw, under the rings, one filled `circle.dot` for each catalog
  star of the shown report, `data-dot` its id, of radius `min(3, max(1, 3 − 0.3 × mag))` CSS
  pixels, in the on-photo ink (`--color-on-photo-2`), whatever the star's `matched`,
  `detected` or held `seen` and whatever the legend chips; on the live chart a star's dot
  SHALL keep its element from frame to frame; the rings, their calm hold, the legend and
  every other mark SHALL be as today (US2-S1, US2-S2).
- **FR-005**: The page SHALL hold no sky survey and load nothing from another host:
  `SurveyView` and its `Survey` icon are removed (US2-S3, US2-S4).

**The testing tools leave Observe** (US3; D1, decision 10):

- **FR-006**: The top bar SHALL hold no frame chip (today's `Frames` or charted frame's
  label, `crates/finder/web/src/components/TopBar.tsx:84-100`) on any page, and the page SHALL
  render the frame picker only within Testing (FR-002); 063 FR-038 (063 US18-S3: a frame
  picked away from Observe pushes `/`) is withdrawn (US3-S4).
- **FR-007**: Observe SHALL hold no first-run card (`crates/finder/web/src/App.tsx:393-417`)
  and no health-line footer (`crates/finder/web/src/App.tsx:361-365`); with nothing charted,
  its `main` SHALL hold `Waiting for the finder camera's first live solve.` and the link
  `Open Start` (`/start`, 063's `PageLink`): with no target after the heading level 1
  `Observe` (inside the region `Pointing` from US5, FR-009); with a target under the target
  region, with no heading of its own, so the page holds one level-1 heading, the target's
  once US7 gives it one (FR-013) (US3-S1, US3-S2, US5-S3).

**Observe charts only live** (US1, US5; D1):

- **FR-008**: Observe SHALL chart only the live report (today's `showLive` report,
  `crates/finder/web/src/App.tsx:165-178`, with its calm hold): no sample or upload, no
  `Try again` at another threshold and no error note, and the page SHALL keep no solve state
  outside Testing; the last sample charted (FR-031) SHALL never come back at `/` (US5-S5,
  US5-S6).
- **FR-031**: The last sample charted (`finder.frame`,
  `crates/finder/web/src/App.tsx:143-147`) SHALL come back in Testing when Tools opens (US1-S5).

**Where the finder camera points** (US5):

- **FR-009**: With no target, Observe's `main` SHALL begin with the region `Pointing`: while
  a solved live report is charted, the text `Pointing at`, the heading level 1 of the
  report's constellation name and `<ra_text> · <dec_text> · solved <age> ago`, `<age>` the
  live pointing's age worded as `crates/finder/web/src/components/GuidanceBlock.tsx:23-31`
  words it; while the charted live report has no pointing, the heading `No match` and
  `<stars> stars in the last frame` from the live report's `stars`; while none has come, the
  heading `Observe` (FR-007). With no target, the chart header leaves the top of the page
  (US5-S1 to US5-S3). While Track is on with `here` and there is no target (on as
  TrackControl reads it, `track.wanted` true and `track.state` not `off`,
  `crates/finder/web/src/components/TrackControl.tsx:17`, with 072 FR-007's `track.here`, a
  hold on the place rather than on a target), the region `Pointing` SHALL also hold Track's
  control (`TrackControl`, the region `Track`), whose status names the place: `Tracking
  <ra_text> <dec_text> · <constellation name>`, from `track.here`'s `ra_text`, `dec_text`
  and `constellation.name`, where it names a target (`track.here` before `track.target`,
  which for a here run is the place `here`); with no target and Track not on with `here`
  (no `here`, or a here run that has ended, whose `here` the console keeps as the place
  pressed, `crates/finder/src/session.rs:176-179`), Observe holds no Track control.
  TrackControl is shared, so Image (070) reads the same words wherever it shows a here hold
  (US5-S8).
- **FR-010**: After the chart, when the report has a pointing, Observe SHALL show `In the
  field: <ids> · <n> stars`, the report's object ids in its order joined by ` · ` and `n` the
  live report's `stars`, or `In the field: <n> stars` with no object, in place of the field
  roster, with or without a target (US5-S1, US5-S2, US5-S4).

**More** (US6):

- **FR-011**: Observe SHALL hold, last in its `main`, the button `More` with
  `aria-expanded`, `false` at load, which shows and hides below it the region `More`,
  holding in this order: the chart header (`ChartHeader`, at level 2, with no `Try again`)
  for the charted live report, its threshold the session's `camera_settings.sigma` (the one
  live frames are solved at), else 8, the console's default; from US6, the turn and tilt and
  Track's readout (FR-032); the field list for a solved
  report; and the live photo while a preview has come (US6-S1 to US6-S3).
- **FR-032**: In the region `More`, after the chart header and before the field list,
  Observe SHALL hold `turn <clockwise|anticlockwise>
  <t>° · tilt <up|down> <u>°` (`TurnTilt`, the words of
  `crates/finder/web/src/components/GuidanceBlock.tsx:86-89`, which leave the target line),
  drawn exactly when the target line draws them as US7 and US8 leave it: a pointable
  guidance with turn and tilt, a pointing that counts (FR-033), and no stale mark
  (`crates/finder/web/src/components/GuidanceBlock.tsx:42-76`);
  then Track's readout (`TrackReadout`, the list of
  `crates/finder/web/src/components/TrackControl.tsx:68-85`) (US6-S5).
- **FR-012**: Observe's Track control SHALL show no readout (`TrackControl`'s `readout`
  prop, default true, as 063's Start card ⑤ `Focus the imaging camera` keeps it, 063 FR-024)
  (US6-S5).

**The target line** (US7):

- **FR-013**: With a target, Observe's `main` SHALL begin with the region `Target <name>`
  (`GuidanceBlock`, rewritten as the target line) in place of `Pointing`, `<name>` the
  target's `messier` or else its `id`, holding the heading level 1 `<name>`, then ` · ` and
  its first common name when it has one; then `<kind>` and, once guidance is read, ` ·
  <class>` in TargetSheet's words (`crates/finder/web/src/components/TargetSheet.tsx:8-14`);
  then its status (FR-014) (US7-S1 to US7-S3).
- **FR-014**: The status SHALL be the first that holds:
  the live pointing stale (useLive's
  `stale` or the guidance's) → `Pointing stale` and `no solve for <age>`; no guidance →
  `Loading guidance…`; `no_site` → `A site is needed. Set your site on Start.`, the link
  `Set your site` (`href` `/start`, 063 FR-034); `sun_guard` → `<name> · inside the Sun
  guard` and `The console will not point within 15° of the Sun.`; `below_horizon` → `<name> ·
  below the horizon`; `too_low` → `<name> · too low` and `under your <min>°`; each of those
  two then `It never reaches <min>° at this site.` when `never`, and the times `Rises`,
  `Transits`, `Sets` that the guidance holds, each a `<time>` as
  `crates/finder/web/src/components/GuidanceBlock.tsx:112-132` draws them; `pointable` → the
  words of FR-033, US7's (US7-S1 to US7-S3).
- **FR-033**: A pointing whose `source` is `upload` (a frame solved on Tools, which the
  server records as the session's pointing, `crates/finder/src/api.rs:1947-1948`) SHALL count
  in the target line, for its turn and tilt line while the line is there and for More's once
  US6 moves it (FR-032), as no pointing, so a test frame gives no push words, `On target` or
  turn and tilt (US7-S8, US6-S5). A `pointable` status (FR-014) SHALL read: with
  `turn_deg` and `tilt_deg`: when both round to 0.0° as the push words round them
  (`crates/finder/web/src/components/GuidanceBlock.tsx:103-110`), `On target · <n>″` with `n`
  the separation in whole arcseconds, or `On target` with no separation (decision 4); else the
  push words `[data-push]` `<right|left> <x>° · <up|down> <y>°` and then the line
  `[data-away]` `<s>° away · pointing <age> ago`, `<s>` the separation to a tenth, or
  `pointing <age> ago` with no `[data-away]` when there is no separation; with
  neither, or with no pointing that counts → `Waiting for a live solve.` (US7-S5 to US7-S8).

**What to do next** (US8):

- **FR-015**: While a mount is connected and no GoTo card shows (FR-020), the region SHALL
  hold `GoTo <name>`, GoToControl's button (a `label`) with its refusal, its description,
  its error and its disabled state while any move runs, on target or not, whatever `goto`
  holds (from US18, FR-022 renames it `GoTo again` once Observe's GoTo is done); while that
  button is enabled and the target is not on
  target, `or push the tube there`; and while Track is on (`track.wanted` and a state other
  than `off`) holding a target other than the session's, `Track is on: GoTo hands Track the
  new target.` (067 decision 4 (b)) (US8-S1, US8-S2).
- **FR-016**: On target, the region SHALL also hold `Next target`, which opens the target
  sheet. On target or not, while a mount is connected and Recenter is not offered (the rule
  of `crates/finder/web/src/components/TrackControl.tsx:35-36`, exported for it), the region
  SHALL hold `Nudge` with `aria-expanded`, which shows today's Nudge block below the actions
  and hides it on a second press (US8-S4 to US8-S6).
- **FR-017**: After the status (and the GoTo card, FR-020), the region SHALL hold, in this
  order, Track's control (the switch, Recenter, its status and its end reason, FR-012); the
  actions (`GoTo <name>`, or `GoTo again` from US18, FR-022; `or push the tube there`, the Track-is-on line,
  and, from US8, `Next target` and `Nudge`, FR-016); the Nudge block (while open, from US8;
  before it, drawn there as today); and, last, today's MCP motion note.
  Track's line before Nudge is the boards' order (o-on-target, o-night, w-observe) and
  today's (US8-S1; US8-S5, US8-S6).
- **FR-018**: Observe SHALL show today's `What to look at next` (NextTargets, with the
  reference object and the live report's nearby) after `In the field`, each row with a
  button: `GoTo <id>` while a mount is connected and the row is not shown as down, which
  sends `PUT /api/session` `{"target":"<id>"}` and, once it answers, `POST /api/goto`; else
  `Choose <id>`, which sends the `PUT` alone; NextTargets takes the row's button as a prop
  and draws none without it (US8-S7).
- **FR-019**: With no target, Observe SHALL hold `Search every target` after `What to look
  at next`, which opens the target sheet (US8-S8).

**The GoTo card** (US9, US18):

- **FR-020**: Observe's GoTo SHALL be the session's `goto` while it names a target
  (`target_id`, FR-030) and either runs (`gotoRunning`,
  `crates/finder/web/src/components/GoToControl.tsx:4-6`) or names the session's target;
  any other `goto` (a second sync's, which names none, or a finished one for another target)
  SHALL show no card, no done line and no corrections, `GoTo <name>` keeping GoToControl's
  disabled state while it runs. While Observe's GoTo runs or has stopped (`failed`,
  `halted`), the region `Target <name>` SHALL hold the region `GoTo`: the progress line
  (`role="status"`, the words of `crates/finder/web/src/components/GoToControl.tsx:8-20`,
  which leaves GoToControl for the card); while it runs, `<d>° to go` from
  `goto.destination.to_go_deg` to a tenth when present, the list `GoTo steps` of `Slew`,
  `Solve`, `Correct` and `On target` with the state's step `aria-current="step"`, `Counted
  pointing: alt <a>° · az <z>°` from `mount.counted` when present (the glossary's term),
  `Going to alt <a>° · az <z>°` from `goto.destination` when present, each to a tenth, and,
  from US18, `Cancel GoTo` (FR-034); once
  stopped, `GoTo again`, GoToControl with that label (its refusal, description, disabled
  state and error as `GoTo <name>`'s) (US18-S1, US18-S3, US18-S4).
- **FR-034**: While Observe's GoTo runs, its card SHALL hold `Cancel GoTo`, which sends `POST
  /api/stop` with no body and reads the session again (US18-S6).
- **FR-021**: The page SHALL keep, from Observe's GoTo's `slewing` with `correction` 0 until
  the next such start, each `goto.error_arcsec` it reads that is not null and differs from
  the one kept before it, in order, so a repeated read adds nothing; a change of the
  session's target SHALL empty the list, which stays empty until the next start. The list
  `GoTo corrections` SHALL show the first as `Arrived <e>″ off` and each later one as
  `Correction <c> · <e>″ off`, `<e>` in whole arcseconds and `<c>` the `correction` read with
  it (067's plan, § Interplay, "For 069"), in the card while it shows and after the status
  once done (US18-S7).
- **FR-022**: While Observe's GoTo is `done`, no region `GoTo`; the region `Target <name>`
  SHALL hold the progress line after its status and, from US18, the list `GoTo corrections`
  (FR-021), and the GoTo button SHALL read `GoTo again` (GoToControl with that label, FR-020)
  (US18-S2).
- **FR-023**: While Observe's GoTo runs, the region SHALL hold no status (FR-014) and no
  `GoTo <name>` or `GoTo again` outside the card (US18-S1).
- **FR-024**: While Observe's GoTo is `slewing`, Observe's chart and `In the field` SHALL
  give way to `The chart comes back when the mount stops.` (decision 5) (US18-S7, US18-S8).
- **FR-030**: The console SHALL name, in a GoTo's progress, the target it was started for
  (`target_id`, that target's `id`; a second sync's progress names none), and SHALL clear a
  finished progress (`done`, `failed`, `halted`) that has a `target_id` when a session edit
  (`api::edit_session`, `crates/finder/src/api.rs:1529-1534`, through which the page's `PUT
  /api/session`, an MCP client and the overrides set the target) changes the target's `id`;
  a running one is kept, and so is a second sync's, whose watcher reads the finished
  progress once a second for Start's message (`crates/finder/src/api.rs:1423-1445`).
  `crates/finder/README.md` says both (owner approval 11) (US9-S1).

**The MCP activity banner** (US10; D7):

- **FR-025**: The page SHALL read `GET /api/activity` (062 FR-033) at load and every 5 s
  while the document is visible (063's `usePolling`), on every page at every kind; a read
  SHALL count only when it answers `200` with a list under `activity`, and any other answer
  or a failed request SHALL change nothing and throw nothing; every entry of the first read
  that counts is seen (US10-S1, US10-S3, US10-S4).
- **FR-026**: On every page, under the top bar, the region `MCP activity` SHALL show the
  newest entry whose `seq` is above every `seq` seen and closed: its `words`; the link
  `Watch` (`href` the entry's `watch`, opening it by `history.pushState`) while it has a
  `watch` other than the page's path; and `Close`, which hides it until a newer entry. The
  page SHALL never change its path by itself (G23) (US10-S1, US10-S2, US10-S4).

**Wide and in a browser** (US11):

- **FR-027**: From 64rem Observe's `main` SHALL be two columns by grid placement over the same
  document order: the chart, or the line that stands for it, right, sticky as today's chart
  column (`crates/finder/web/src/App.tsx:311-313`), and everything else left (w-observe),
  with even margins (US11-S3).
- **FR-028**: Observe SHALL fit 390, 412, 448, 1280 and 1440 px wide by day and at night; at 448
  by 838 (the owner's phone, as 063 US6-S5 checks it), 390 by 844 and 412 by 915 its first
  screen SHALL hold, with a target, the region's heading, its
  Track line and the chart's image with its `Layers` button (the legend behind it, 063
  FR-049), and with none, the region `Pointing`'s heading and the image with `Layers`, the
  image ending at or above the page bar's top (063 FR-011); every part SHALL take the night tokens; and the rows SHALL rank as the console
  ranks them for the site and the browser's time (US11-S1, US11-S2, US11-S4 to US11-S6).

**The words** (US12):

- **FR-029**: `DESIGN.md` SHALL describe Observe (`### Observe page — built`: the regions in
  order, More, the wide columns), Testing (`### Testing section — built`) and the banner
  (`### MCP activity banner — built`); its existing sections that place a part of the old
  console view SHALL say where it is now (owner approval 2), the chart's saying `steady
  dot` and the guidance's `the target line`; `.impeccable/design.json` SHALL gain `Observe
  Page`, `Testing Section` and `MCP Activity Banner` (US12-S1).

### Key Entities

- **Observe**: the page at `/` once the session holds a session kind (063 FR-039); a page
  load opens it only once tonight's solving evidence (`solving_at`) is in, else Start, from
  which the bar's `Observe` opens it (063 FR-042).
- **Region `Pointing`**: where the finder camera points, with no target.
- **Region `Target <name>`**: the target line: the target, its status, what to do next, the
  GoTo card.
- **GoTo card**: the region `GoTo` inside the target line while Observe's GoTo (one that
  names a target, FR-020) runs or has stopped.
- **More**: the button and the region it shows.
- **Testing**: the region last on Tools where a sample or an upload is solved and charted.
- **Steady dot**: a catalog star's dot on the chart, sized by brightness, every frame.
- **MCP activity banner**: the region `MCP activity` over 062's `GET /api/activity`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Nothing of today's console view renders on any page but what FR-001 to FR-003
  move to Testing and FR-011 and FR-032 to More; every existing test passes with the edits approvals 3
  to 11 list, each keeping its check or listed as removed, with why.
- **SC-002**: On the owner's phone, 448 by 838 in Chrome, and at 390 by 844 and 412 by 915, the target's heading, its Track line, the chart and its
  `Layers` button are on the first screen, and with no target the region `Pointing`, the
  chart and its `Layers` button (US11-S1, US11-S6).
- **SC-003**: Observe fits 390, 412, 1280 and 1440 px and is red only at night (US11-S1 to
  US11-S4).
- **SC-004**: Each story's whole diff stays under 65,536 B (plan.md § Plan traps 1).

## Assumptions

- 062 lands before this spec builds (it landed in full at `main` 39663cc2), with
  `session_kind` in `GET /api/session` (FR-006), `PUT /api/setup/kind` (FR-007) and
  `GET /api/activity` (FR-033) as its trio writes them; 063 lands with `PageLink` (063 US1),
  `usePolling` and `useSetup` (063 US17), the page bar `Pages` (063 US2), FR-034's `Set your
  site` rule (063 US11), FR-039's typed paths (063 US9, with `session_kind` passed through
  `useSession`), FR-042's fresh-tab rule (063 US13) over 063 US14's `solving_at` (FR-043) and
  063 US16's record at the solve (FR-045), `src/test/frame.ts`'s V, I and N (063 US17), its
  `kind-*` Playwright projects (063 US17, `kind-simulate` waiting for `solving_at`), the bar's
  `Observe` press in the `default` and `session` helpers (063 US13) and the tests its
  approvals name, as its trio
  flipped to `ready` on 2026-12-03 (PR #497, `main` ef054e68) writes them;
  067's `goto.destination` and `mount.counted` and 071 have landed. This trio is re-anchored
  on them before its flip.
- No route or tool is added; the server changes only as FR-030 says, additively for every
  reader but the README sentence owner approval 11 names.
- The simulated console solves live frames with a site, a target and the telescope placed, as
  `crates/finder/web/e2e/tracking.spec.ts:42-57` finds, at either kind.
- The card's, the status's, Testing's and the banner's words are this spec's plain words; 064
  rewrites them for a newcomer.
- The page needs no new npm package (constitution).

## Work Graph

```yaml
US1:
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-031]
US9:
  depends_on: []
  consumes: {}
  implements: [FR-030]
  concurrent_with: [US5, US10]
  persona: ergo-implementer
US2:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/test/observe.ts::observe]}
  implements: [FR-004, FR-005]
  concurrent_with: [US3, US5, US6, US8, US10, US11, US18]
  persona: ergo-implementer
US3:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/components/TestingSection.tsx::TestingSection]}
  implements: [FR-006, FR-007]
  concurrent_with: [US2, US8, US10]
US7:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/test/observe.ts::aimed]}
  implements: [FR-013, FR-014, FR-033]
  persona: ergo-implementer
US10:
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/test/observe.ts::observe]}
  implements: [FR-025, FR-026]
  concurrent_with: [US2, US3, US5, US6, US8, US9, US18]
US5:
  depends_on: []
  depends_on_merged: [US3]
  consumes: {US3: [crates/finder/web/src/App.tsx]}
  implements: [FR-008, FR-009, FR-010]
  concurrent_with: [US2, US8, US9, US10]
US8:
  depends_on: []
  depends_on_merged: [US7]
  consumes: {US7: [crates/finder/web/src/components/GuidanceBlock.tsx]}
  implements: [FR-015, FR-016, FR-017, FR-018, FR-019]
  concurrent_with: [US2, US3, US5, US10]
  persona: ergo-implementer
US6:
  depends_on: []
  depends_on_merged: [US5, US8]
  consumes: {US5: [crates/finder/web/src/components/Pointing.tsx::Pointing], US8: [crates/finder/web/src/components/GuidanceBlock.tsx]}
  implements: [FR-011, FR-012, FR-032]
  concurrent_with: [US2, US10, US18]
US18:
  depends_on: []
  depends_on_merged: [US5, US8, US9]
  consumes: {US5: [crates/finder/web/src/components/Pointing.tsx::FieldLine], US8: [crates/finder/web/src/components/GoToControl.tsx::GoToControl], US9: [crates/finder/web/src/api.ts::GoToDestination]}
  implements: [FR-020, FR-021, FR-022, FR-023, FR-024, FR-034]
  concurrent_with: [US2, US6, US10, US11]
  persona: ergo-implementer
US11:
  depends_on: []
  depends_on_merged: [US6, US9, US10]
  consumes: {US6: [crates/finder/web/src/components/ObserveMore.tsx::ObserveMore], US9: [crates/finder/src/api.rs::edit_session], US10: [crates/finder/web/src/components/ActivityBanner.tsx::ActivityBanner]}
  implements: [FR-027, FR-028]
  concurrent_with: [US2, US18]
  persona: ergo-implementer
US12:
  depends_on: []
  depends_on_merged: [US2, US6, US7, US10, US11]
  consumes: {US2: [crates/finder/web/src/components/Chart.tsx], US6: [crates/finder/web/src/components/ObserveMore.tsx::ObserveMore], US7: [crates/finder/web/src/components/GuidanceBlock.tsx], US10: [crates/finder/web/src/components/ActivityBanner.tsx::ActivityBanner], US11: [crates/finder/web/src/App.tsx::App]}
  implements: [FR-029]
  persona: ergo-implementer
```

The graph opts in to Ergane 272 (D-086): every story declares `consumes`, and each edge is a
merge edge naming the file, or the file and symbol, that the later story uses. No edge is
there for caution. Twelve stories, width 5, longest chain 6 (US1 → US3 → US5 → US6 → US11 →
US12), fan-out 2.0. The edges and what they carry:

- **US1** (Tools) and **US9** (the console) are roots. US9 is Rust and `api.ts` types only,
  with no edge in, so it builds beside the whole page.
- **US2, US7, US10** use US1's rig (`src/test/observe.ts`: `observe`, and `aimed` for the
  target line); **US3** reads US1's region `Testing` in every test it moves there.
- **US5** waits on US3: it removes the solve state the first-run card and App's picker
  called, and `Pointing` holds US3's waiting block (`App.tsx` as US3 leaves it).
- **US8** waits on US7: the actions follow US7's rewritten target line.
- **US6** waits on US5 and US8: More takes the chart header from where US5's `Pointing`
  left it, and the turn and tilt line and Track's readout leave the block US8 reordered.
- **US18** waits on US5, US8 and US9: while the mount slews it hides US5's `FieldLine` with
  the chart (FR-024), the card moves US8's `GoToControl` lines, and it shows only Observe's
  GoTo, which needs US9's `target_id` types.
- **US11** waits on US6, US9 and US10 (and so on US5 and US8): its browser tests measure the
  finished page, More and the banner among it, on a console aimed by `PUT /api/session`,
  which forgets a GoTo an earlier file finished only from US9 (`edit_session`, FR-030).
- **US12** waits on US2, US6, US7, US10 and US11, and comes last: its docs describe built
  code (FR-029: the dots, More, the target line, the banner and the wide columns), so each
  edge carries the code its words name.

Pairs that build side by side and write one file declare `concurrent_with` both ways, and
plan.md § Refinement Record gives each shared write `disposition: concurrent` and its reason:
App.tsx (each story's edit local to its own block), `api.ts` (US5, US9, US10: each adds types
beside the one it extends), `console.spec.ts` (US2, US3: different tests),
`StopButton.test.tsx` (US3, US8: different cases), `TrackControl.tsx` (US5, US8: the status's
name, an export), and `GuidanceBlock.tsx` and `goto.spec.ts` (US6, US18: different lines and
tests). Every story's raw estimate is under the 64 KiB line's 47 KB (plan.md § Plan traps 1),
the largest US5 at 80-86 %. The old keys merged into the lower one on 2026-12-05: US4 into
US1, US13 into US3, US14 into US5, US15 into US6, US16 into US7, US17 into US8 and US19 into
US18 (§ Clarifications, Session 2026-12-05).
