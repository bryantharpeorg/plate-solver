---
state: ready
depends_on_landed: ["012-targets-and-push-to", "013-live-finder", "014-goto", "015-tracking", "016-mcp", "019-night-legibility", "020-live-chart-calm", "021-chart-orientation", "026-mount-sky", "031-imaging-frames-on-console", "032-imaging-solve-and-aim-point", "042-imaging-run-page-and-mcp", "047-console-uses-the-database-that-fits", "050-tools-page-aligns-finder-camera", "051-tools-page-focuses-either-camera", "055-nudge-arrows-follow-the-frame", "060-goto-and-track-follow-a-planet", "062-console-keeps-a-setup-checklist", "066-one-focus-button-follows-a-star", "068-stack-keeps-solved-subs-and-cores", "071-console-reports-every-component"]
# Drafted 2026-12-01 by the plate-solver operator seat's spec agent at the owner's ask, against
# `main` at 8915fbd1, from the owner's split of 2026-11-30 (063 is the page frame; 069 the
# Observe page, 070 the Image page, 071 the readings, landed; 064 the newcomer pass), the
# owner's UX decisions of that day and their old-to-new map, the canvas boards g-new-night,
# g-first-night, g-start-visual, g-start-imaging, g-failing-step, g-switch-kinds,
# g-lineup-visual, g-tools, g-status, status-options, o-choose and w-observe, the screen
# inventory (G1 to G26) with the owner's answers, and the old A2 page draft (6b2c1dd9), which
# this spec replaces and narrows to the frame. It reads 062's checklist API (flipped `ready`
# at 8915fbd1, building) by its FRs and scenarios, and 071's `GET /api/status` (landed at
# 39ecb772). Every `path:line` here was read at 8915fbd1, and 062's landed shapes at 59f1a82d
# (062 US13, US1 to US3). No story was built: the owner's rule of 2026-12-01 probes only large
# or rule-changing stories, after review (plan.md § Prerequisites names them). 066 has
# landed (fa3de532) and 062 in part (US1 to US6, US13, US14); plan.md § Prerequisites 1
# holds the re-anchor for the rest. The owner answered the six decisions on 2026-12-02; a
# cynical review (round 1: 1 blocker, 6 major, 18 minor findings) was folded that day. The
# owner's D1 (no session kind opens Start; today's console view leaves the workflow), its
# two follow-ups and D9 were folded on 2026-12-03 against `main` at 0cd0f034, with 062's
# later shapes read from its relaunch trio (7ace7c52); the paths by kind, the tests they
# change and four new stories (US9 to US12) come from that fold. A cynical review of that
# fold (round 2: 1 blocker, 1 major, 13 minor findings) was folded the same day, reading
# `main` at 700d443c, whose page files are as at 0cd0f034. The owner answered the seat's
# four readings that day: the bar by kind and "shows up" as the seat read them; later nights
# a new rule (a fresh tab opens Start until the finder camera's first live solve, now US13);
# the site chip kept while no kind is set. Folded against `main` at ed7ebd13 (062 landed but
# its US15 and US16; page files as at 0cd0f034). A cynical review of that fold (round 3: 3
# major, 8 minor findings) and the owner's answers to its two questions ("1b 2a": 062's
# tonight, kept, for the fresh tab's rule; the site chip with no kind as drafted) were folded
# the same day against `main` at 11e7c64f (062 landed but its US16; page files and the root
# documents as at 0cd0f034): 063 gains one server story, US14 (the checklist's
# `solving_at`), and US15 (the design file's five stale entries). The owner's answer 7 (a
# steady run counts 30 s after *Start setup again*, which changes 062's evidence rule, in
# US14) was folded the same day against `main` at 39663cc2 (062 landed in full), and every
# `path:line` here was re-read there. A cynical review of that fold (round 4: 1 major, 9
# minor findings) was folded the same day against 39663cc2: a run counts only while its
# frames still solve, the record at the solve is bounded and written under the guard it
# holds, and US14-S5 and two US13-S6 renders are new. The seat's trial build of US14, US1,
# US9, US2 and US13 (2026-12-03) was folded the same day against 39663cc2: its three blocking
# and eight clarity defects, and a re-cut by its measure into twenty-five stories, each
# estimated at 75 % of the line or less. A cynical review of the re-cut (round 6: 2 major,
# 6 minor findings) was folded the same day: US7 cut in two (US26 the old path), and the
# page rig's kind rule worded as the probe built it and proven where it is built (US17-S3).
# Review round 7 found no blocker or major finding; its minor findings were folded by hand,
# and FR-020's alert for a refused switch or reset, narrowed by the re-cut, was restored.
# The seat flipped it to `ready` on 2026-12-03 under the owner's OK, against `main` at
# 39663cc2.
---

# Feature Specification: The Console's Pages Share a Frame

**Feature Branch**: `063-console-pages-share-a-frame`

**Created**: 2026-12-01

**Status**: Draft

**Input**: The owner, 2026-11-30: the console's pages become Start, Observe and Image, with
Settings and Tools beside them, an equipment status bar on every page and a Status panel
behind it (the UX decisions of that day; the boards g-* and the bars). 063 is the frame those
pages share: the page bar, the Start page over 062's setup checklist, Settings, Tools, and the
status bar and Status panel over 071's status. Observe's and Image's own content moves under
the new bar unchanged and is 069's and 070's; the newcomer words are 064's.

## Clarifications

### Session 2026-12-01 (the draft)

- **What 063 is.** The page bar (Start, Observe, Image) on every page; the Start page: the
  session kind and 062's checklist, each step a card holding today's tools for it, with skip,
  keep, redo, the switch of kind and the resets; Settings, the settings of today's Setup page
  (the old-to-new map); Tools, today's page, reached from Start's foot and from Settings (U8);
  the status bar on every page and the Status panel over 071's `GET /api/status`; wide layouts
  for Start, Settings and Tools. Its one server change is US14's and US16's: the setup
  checklist's view gains `solving_at`, tonight's solving evidence (US14), which the console
  now records as the solves arrive (US16) (FR-043, FR-045, § Session 2026-12-03, review round
  3), so 063 is no longer page-only. It
  adds no route: the console's page fallback already answers every path without a dot with
  the page (`crates/finder/src/api.rs:2054-2065`).
- **What 063 is not.** Observe (today's console view at `/`) and Image (today's Imaging page
  at `/imaging`) are shown under the new bar as they are, once a session kind is set
  (§ Session 2026-12-03); their redesign is 069's and 070's.
  The newcomer words of each card are 064's: this spec's card words are short and plain, and
  064 rewrites them. Focus is 066's: the cards host 066's Focus block as the Imaging page does.
- **Three general rules remove most side effects** (the owner, 2026-11-22: look for the rule
  before listing side effects). Rules 1 and 2 were withdrawn on 2026-12-03 by the owner's D1
  (§ Session 2026-12-03); rule 3 is rewritten for it.
  1. *Withdrawn.* "A path keeps what it opens": `/` stayed the console view and `/imaging`
     the Imaging page at every kind, so no test that opened them changed. Now they open
     Observe and Image only once a kind is set (FR-039).
  2. *Withdrawn.* "No kind, no checklist": while no kind was set, Settings kept Setup's
     evening sections and everything that opened Setup opened Settings. Now Settings never
     holds them (FR-033), `/setup` opens Start (FR-032) and the site chip opens Start until a
     kind is set, then leaves (FR-034).
  3. **A kind, once set, cannot be unset (062 FR-007), so every browser test runs on a console
     whose kind is set once, before its files.** The consoles the `default`, `session` and
     `simulate` projects share get the imaging kind, with `line_up` skipped so 062 FR-031 warns
     no MCP `goto_target` (`crates/finder/web/e2e/mcp.spec.ts:86`; a skipped step is not
     warned), from the Playwright projects `kind-default`, `kind-session` and `kind-simulate`
     (with `FINDER_URL`, `kind-default` alone; owner approval 3, US9), which on a simulated
     console also wait for tonight's solving evidence (`solving_at`, FR-042, FR-043). 063's own browser
     tests, `e2e/frame-*.spec.ts`, drive Start's
     checklist in the project `setup`, on a simulated console of their own whose visual kind
     they set themselves, so no other file's steps change what they read.
- **071's group names do not fit one phone line.** The boards' status bar named the parts
  `Pi`, `Mount`, `ASI120MM`, `ASI071` and `MCP`; 071's decision 10 chose the glossary's names
  (`Scope node`, `Mount`, `Finder camera`, `Imaging camera`, `MCP`, then `Console` for the
  panel). At 13 px those five names with their shapes take about 440 px, more than a 412 px
  phone holds. Decision 3 settles what the status bar shows on a phone.
- **The boards draw a phone.** The owner asked for wide layouts at HD and above (the map's
  answer 3: the Surface and the phone first, a MacBook too). The boards w-observe and
  w-image-* draw Observe and Image wide (069's, 070's); 063 draws the frame wide and gives
  Start, Settings and Tools two columns.
- **What 063 keeps that the map moves**, each because existing tests pin it and its move is
  another spec's: the frame chip (the map's gap 1: development builds only, 069's with the
  upload work; `crates/finder/web/src/components/StopButton.test.tsx:97` and
  `crates/finder/web/src/components/ToolsPage.test.tsx:82` press it); the console's
  `Back to console` links on Settings, Tools and Image (a page keeps its links; the frame only
  adds); and the README's and the tour's page names (`crates/finder/tests/mcp/imaging_preview_frames.rs:216-246`
  pins the README's `Imaging page` and `Tools page`; 064 renames them with the words). The
  site chip stays while no kind is set (the owner, 2026-12-03) and leaves the top bar once
  one is (D9, US11).
- **Departures from the boards**, each named in the decision that makes it: the checklist's
  progress sits on the page bar's Start link, not in a top-bar chip (decision 3: width); the
  page bar moves into the top bar from 80rem, not 40rem (decision 1: the top bar's width at
  64rem); the status bar names only the parts not up on a phone (decision 3); the panel is
  titled `Status`; the boards' `Re-opened` state word is not drawn, since 062 gives a re-opened
  step `not_done` with its reason; the boards' seat-written card words are not used (064's).
- **What the old A2 draft had that 063 drops**: Tools' removal (the owner kept Tools, U8);
  every Observe and Image change (069, 070); every newcomer word (064); the MCP activity banner
  over 062's `GET /api/activity` (decision 6).

### Session 2026-12-02 (the owner's answers)

- **The six owner decisions.** The owner read the decisions page and answered "All your recs
  for 063" (2026-12-02 04:20Z): the boards' page bar, at the bottom below 80rem and in the top
  bar from 80rem, with Settings where Setup is and Tools from Start's foot and Settings (1 a);
  a path keeps what it opens (2 c); problems by name on a phone and every part wide, with the
  checklist's progress on the Start link (3 a); the finder camera's settings stay in Settings,
  with ③'s card listing the overrides and `Use recommended` (4 b); More lists 062's four resets,
  one press each (5 a); the activity banner, the simulator's drawer and the uploads stay out
  of 063 (6 a). Before answering, the owner read on the decisions page that on a phone the
  bar covers the bottom 56 px and that Observe's legend may sit under it until 069.

### Session 2026-12-02 (the review's fold)

- *Withdrawn on 2026-12-03 (D1, D9).* The seat's refinement of decision 2: while no kind was
  set, the site chip, every `Set your site` and `/setup` opened Settings, which kept the site,
  and once a kind was set they opened Start. D1 puts the site on Start's ① alone, after a
  kind is chosen; `/setup` now opens Start at every kind (FR-032) and the site chip opens
  Start while no kind is set and leaves once one is (FR-034).
- **The words.** The bar under the top bar is the **status bar** throughout, as the glossary
  (`GLOSSARY.md:359`) and 071's decision 10 name it. ③'s link to Observe reads `Open Observe
  to watch it`, the board g-start-visual's words, so Start's `main` never holds two links
  named `Observe`; Start's foot is a navigation of its own, `Start's foot`; ①'s button to the
  panel is `Open Status`, so no two buttons are named `Status`.
- **The phone's status bar when the problems outgrow it.** Below 80rem, while one or two
  groups are not up each shows its shape and name; while three or more are, each shows its
  shape alone; then the count. The bar never wraps and never scrolls (FR-028, US6-S4).
- **Left to 064.** While solves fail, ③ shows 062's reason (FR-025 names each override in it)
  above its own override lines (FR-023), so an override is stated twice, in two wordings;
  064 settles the words of the two.

### Session 2026-12-03 (the owner's D1 and D9)

- **D1** (the owner, 2026-12-02, asked when Observe shows): "I don't want the current observe
  page that was around before these ux changes to be part of the workflow at all in its
  current state. They should see the start up page then they should choose a type and setup
  on that tab then that typed version of the observing or imaging page shows up". Asked when
  the typed page shows: right away, once a kind is chosen; observing and imaging stay always
  reachable (062 Q6). Asked where today's view goes: "Don't shy away from making changes just
  because you have to change the tests just let me know the impact", then "when i said dont
  avoid test changes i meant dont design around reducing test changes. create the code we
  need then modify test design towards the new code expectations". With the owner's rule of
  2026-12-01: an old test is fixed by healthy setup (give it a kind), never by expecting the
  new value or by dropping its check; where a test's subject is itself what D1 changes (the
  page a path opens, a section's place), its expectation follows the new design. Owner
  approvals 6 to 8 list each change, and plan.md § Test impact counts them.
- **One rule: the typed pages show only once the session says a kind is set** (FR-039). With
  no `session_kind`, `/`, `/imaging` and any other typed path are replaced by `/start`; before
  the session's first read, and while it cannot be read, a typed path shows Start's body and
  keeps its path (FR-040). Once a kind is set, `/` opens Observe (today's console view until
  069 rebuilds it) and `/imaging` Image, in either kind; `/setup` opens Start at every kind
  (FR-032); `/start`, `/settings` and `/tools` open their pages at every kind; a fresh tab
  opens a typed page only once tonight's solving evidence is in (FR-042). The seat read "shows up"
  as: the typed pages join the page bar and their paths open the moment the kind is saved,
  while Start stays the page shown, its checklist open for the setup the owner describes
  (FR-041); nothing moves the observer off Start (the owner confirmed it, below). **Decision
  2 (c) is superseded in part**: a path keeps what it opens only once a kind is set.
- **The owner's answers to the seat's four readings** (2026-12-03, about 14:22Z, in one
  walk-through; each quoted by the choice the owner made):
  1. **The page bar by kind: "seat's table"**, confirmed. No kind, Start alone; visual,
     Start and Observe; imaging, Start, Observe and Image (Image only while a scope node is
     paired, as today's Imaging link). `/imaging` still opens Image in a visual session (062
     Q6; 062 FR-029's `Watch:` links), unlisted. FR-009 holds the table; nothing changes.
  2. **"Shows up": "stay on Start"**, confirmed (FR-041, US18-S2): choosing a kind adds
     Observe (and Image) to the page bar at once; nothing moves the observer off Start.
  3. **Later nights: "Start until first solve"**, a new rule, in the owner's chosen words:
     "Each night, a fresh tab opens Start until the finder's first live solve, then opens the
     typed page. It comes from the console's own state, so every device behaves the same."
     It withdraws the draft's reading that, since 062 keeps the kind (062 FR-024, FR-007), a
     fresh tab opened the typed page at once from a console's second night. FR-042 and US13
     write it; review round 3 showed that "tonight" in this answer cannot be "since the
     console started" (§ Session 2026-12-03, review round 3), and the owner's answer 5 there
     makes it 062's tonight.
  4. **D9 with no kind: the chip kept** until a kind is set, where the seat had read D9 to
     take it away at every kind: while no kind is set the site chip stays in the top bar on
     every page and opens Start, whose kind choice comes first; ① with the site follows the
     kind (the owner's answer 6, below); once a kind is set it leaves (FR-034, US11).
- **Tonight's solving evidence, settled** (FR-042, FR-043; US13, US14; the owner's answer 5
  of review round 3, below, replacing this fold's first reading, `field.fov_deg`, and their
  answer 7, below, for a run already going at tonight's start).
  - *The signal.* "Tonight" is 062's: since the last solar upper transit at the site, or the
    last 12 h without a site (062 FR-012, `tonight`, `crates/finder/src/setup.rs:710-736`), or since
    the last *Start setup again* if that is later (062 FR-023,
    `crates/finder/src/setup.rs:206-207`). 062 keeps tonight's live evidence: a run of live
    reports each with a live pointing at most 5 s old, once it has lasted 30 s, is recorded
    as `times.solving` (062 FR-014, `crates/finder/src/setup.rs:225-229`; from US14 a run
    already going at tonight's start counts 30 s after that start, the owner's answer 7) and kept in
    `session.json` while a kind is set (062 FR-024, `crates/finder/src/setup.rs:295-307`,
    `crates/finder/src/session.rs:2283-2285`). Only the runs themselves are in memory
    (`crates/finder/src/session.rs:1931-1936`). The page reads it as `solving_at` of the
    checklist's view, which US14 adds (FR-043); App already reads that view at load for the
    page bar's Start link (FR-001, FR-010). It is the same on every device, survives a
    console restarted the same night, and is gone at the next solar transit and at *Start
    setup again*. It is not 062's `first_solve`, done at tonight's first sync while a mount
    is connected (`crates/finder/src/setup.rs:320-341`), and not the live field report
    (`field` in `GET /api/session`), which is created at the finder camera's first live star
    frame with `fov_deg` null (`crates/finder/src/session.rs:1912-1924`), is never written
    to `session.json` and so has no night: a console left running past the next solar
    transit kept it, and a console restarted mid-night lost it.
  - *Recorded at the solve.* 062 records `times.solving` only when the checklist is
    computed (`checklist`, `crates/finder/src/setup.rs:186-229`: a `GET /api/setup`, a setup
    write or an MCP setup tool), from a run still going at that read; a run that lasts 30 s
    and ends before any read leaves nothing, though 062 FR-014 says the evidence "is
    recorded and holds for the night". With no tab open and no MCP client, no read comes in
    time. US14 records it when it is due (30 s into the run, or 30 s after tonight's start
    for a run already going then), by the same rule (FR-043). Its record is bounded (review
    round 4): one `session.json` write per run per night and one after each *Start setup
    again*, and without a site one per 12 h while a run lasts; a failed write is tried again
    at most once a minute.
  - *A run whose frames stop.* The run's start is kept until a frame arrives that does not
    solve; when frames stop arriving (the scope node off, the link lost, the finder camera
    unplugged) it stays set (`crates/finder/src/session.rs:1905-1911`). From US14 the console
    also keeps the time of the run's last live frame, and a run counts only while that time
    is at or after its evidence time (FR-043, review round 4), so a run whose frames stopped
    before tonight's start or before *Start setup again* never counts after it (US14-S5).
  - *Scope.* The page chooses once per load, at the checklist's first good answer, at `/`,
    `/imaging` and every other typed path alike; a reload is a load and chooses again. It
    never moves an open tab: once the evidence arrives, Start stays, and the page bar's
    links, Start's foot, `Back to console`, the frame picker's push and `popstate` always
    open their pages (FR-039 alone). Night 1 follows the same rule: with a kind chosen
    tonight, a fresh tab before the evidence opens Start. Nothing is kept in the browser.
  - *A kind written from Start.* The write's checklist records a run already 30 s old
    (`set_kind`, `crates/finder/src/setup.rs:922-984`, answers `checklist`), so a fresh tab
    after it opens the typed page; with no kind nothing is recorded (062 FR-024), so a run
    that ended before the kind was chosen counts for nothing.
  - *No finder camera, no scope node, solves failing.* No run of live solves comes, so a
    fresh tab or a reload at a typed path opens Start every time, Observe and Image one tap
    away, ① naming what is missing and ③ why solves fail. A console left running into the
    next night opens Start again on fresh tabs until that night's evidence.
  - *`Start setup again`* clears nothing but makes tonight start at it, so `solving_at`
    leaves at once and fresh tabs open Start until the evidence returns: 30 s after the
    reset for a run of live solves already going then, 30 s after its own start for a later
    run (the owner's answer 7, below; FR-043). A finder camera that solves without a break
    brings the typed page back on fresh tabs 30 s after the reset; one that does not solve,
    or whose frames stopped before the reset, keeps them on Start (§ Edge Cases).
  - *Browser tests.* The `default` and `session` consoles have no scope node and never solve
    live: their tests that open the console open Observe from the page bar after the load,
    and `crates/finder/web/e2e/live-off.spec.ts`, whose subject is such a console, expects
    Start first (owner approval 6, US13). The simulated consoles solve live from their
    start: the kind setup and `setKind` wait for `solving_at`, about 30 s of steady solves,
    and their files run unedited (owner approval 3).
- **D9** (the owner, 2026-12-02, option (b)): once a kind is set the site chip leaves the top
  bar, as the boards draw, and the site is set on Start's ① (US7's old S4 is rewritten). With
  no kind the owner keeps the chip (2026-12-03): it stays in the top bar on every page and
  opens Start, whose kind choice comes first; ① with the site follows the kind (FR-034). The guidance's and the
  next targets' `Set your site` (on Observe, so only with a kind) open Start. The frame chip
  stays in 063 (069's, with the uploads).
- **Settings never holds the evening sections** (FR-033): the site, the field warning,
  `Mount and pointing model` and `Aim point` live on Start's cards alone. Choosing a kind
  before setting the site, with 062 FR-031's MCP warnings coming on with the kind, is the
  owner's flow. In an imaging session `Line up` holds the finder alignment, which ends in an
  aim point, and no aim tap (FR-025): the aim tap is the eyepiece's.
- **What stays with others.** D2, D3, D7, D8 and the uploads' home are 069's: 063 keeps today's
  console view as Observe's body and keeps the frame chip. 069's "no kind, no guide" rule is
  withdrawn there.

### Session 2026-12-03 (review round 2's fold)

- **062's note to A2 is kept.** 062 names for the page spec that "its imaging-focus card
  carries Track's control, since a reading has its altitude only while Track is tracking
  (FR-016)" (062 § Clarifications): ⑤ `Focus the imaging camera` holds Track's control
  (FR-024, US5-S2).
- **Start's foot follows the bar's rule for Image**: its `Image` shows only while a scope node
  is paired (FR-006), as the page bar's does (FR-009).
- **The browser projects keep running together.** Playwright starts a project only once its
  dependencies have finished, so the projects run in phases; `setup` depends on
  `kind-default` for order alone, so it runs beside `default`, `session` and `simulate`, not
  before them (owner approval 3; plan.md § Risks). With `FINDER_URL` one kind project serves
  the one console.

### Session 2026-12-03 (review round 3 and the owner's answers "1b 2a")

- **Review round 3** read the trio as folded with the owner's answers (3 major, 8 minor
  findings), against `main` at ed7ebd13; the fold reads `main` at 11e7c64f (062 landed but
  its US16).
- **The owner's answer 5, "(b) 062's tonight"** (the review's first major: the draft's
  "tonight is since the console started; 062 never keeps it" was false, since 062 keeps
  tonight's evidence in `session.json` and bounds it by the night), in the owner's chosen
  words: "A small server story exposes tonight's solving evidence (062's kept
  `times.solving`, bounded by the last solar transit, or 12 h without a site, and by `Start
  setup again`) in the checklist's answer; the page opens Start on a fresh tab until it is
  set. 063 is no longer page-only. `Start setup again` brings Start back on fresh tabs."
  US14 (FR-043) adds `solving_at` to the checklist's view and records the evidence at the
  solve; FR-042 and US13 read it (§ Session 2026-12-03, "Tonight's solving evidence,
  settled").
- **The owner's answer 6, "(a) as drafted"** (the review's third major: with no kind Start
  has no card, so the chip could not open "its first card"): "It opens Start, whose kind
  choice comes first; ① with the site follows the kind." FR-034 keeps its behaviour, in
  those words.
- **Frames that arrive unsolved** (the review's second major): `field` appears at the
  finder camera's first live star frame with `fov_deg` null, a number only from the first
  live solve. The page no longer reads `field`; US13-S2 opens Start with such a field and
  with a solved one while the checklist holds no `solving_at`, and US14-S2 holds the
  console's side (no `solving_at` while frames arrive unsolved).
- **The minors.** The live field fixture L is dropped with the signal, and the first-solve
  step's letter in V and I is P, so no letter names two things (S is the status); 062's
  `page` and `Watch:` links and a press that opens a new tab are page loads, so before
  tonight's solving evidence they open Start (FR-039, § Edge Cases); a page opened in the
  tab before the checklist's first good answer opens by FR-039 alone (US13-S6); the design
  file's five entries that still place a part on Setup are fixed by US15 (FR-044), not left;
  the site chip shows only once a good read holds no kind (FR-034, US11-S2); US19-S1 names
  `setKind`'s wait; every wait of up to 60 s runs in a 120 s test; StopButton's count is
  7 (1).

### Session 2026-12-03 (the owner's answer 7)

- **A steady run after *Start setup again*: "(a) it counts 30 s after the reset"** (asked
  after review round 3's fold, which had kept 062's rule and named it as a risk). In the
  owner's chosen words: "The evidence time is the later of the run's start and tonight's
  start (the last solar transit, 12 h back without a site, or the last *Start setup
  again*), plus 30 s. This changes 062's checklist rule too, which also feeds
  `finder_focus`, carried by 063's US14."
- **What changes.** 062's `times.solving` rule (`crates/finder/src/setup.rs:225-229`) takes
  the run's start alone, so a run that began more than 30 s before tonight's start and goes
  on never counted; it now counts 30 s after tonight's start, under the rule's other
  conditions (a kind set, the time not in the future, no evidence of tonight kept). 062's
  step `finder_focus`, done by that evidence when the focus aid has not run tonight
  (`crates/finder/src/setup.rs:310-319`), follows it: 30 s after *Start setup again* on a
  finder camera that solves without a break it is `done` again with the note `Good enough ·
  focus anyway?`. The same holds for a run going on across the solar transit, and without a
  site for a run older than 12 h. US14 carries it in `checklist` and in the record at the
  solve (FR-043, US14-S1); no 062 test changes its expectation (plan.md § Test impact).

### Session 2026-12-03 (review round 4's fold)

- **Review round 4** read the answer-7 fold against `main` at 39663cc2 (1 major, 9 minor
  findings); the fold reads the same commit.
- **A run whose frames stopped** (the major): the run's start stays set while no frame
  arrives, so answer 7's rule as first written counted such a run 30 s after every later
  *Start setup again* and solar transit, and without a site at every read. The console now
  keeps the time of the run's last live frame and counts a run only while that time is at
  or after its evidence time; answer 7 holds unchanged for a run still solving (FR-043,
  US14-S5).
- **The record at the solve** is bounded (one write per run per night, one per *Start setup
  again*, and without a site one per 12 h while a run lasts, its time then the run's latest
  live frame rather than 30 s after the moving start); it is written under the session guard
  `receive_live_frame` already holds, write first, then commit, never through a call that
  locks the session again; a failed write is tried again at most once a minute; and
  `checklist` never writes back an older copy over it. Both callers use one helper (FR-043,
  plan.md § Interfaces).
- **The minors.** US13-S6 gains a checklist that answers late (no typed page before its
  first good answer) and one that never answers well (Start stays, its path kept);
  US14-S1 stops its frames before any solve and bounds `solving_at` by a session read's
  `time`; T001 says US14-S2 passes before the change and guards; US16-S1 cites the healthy
  rig line; fixture I holds ② `done`, as the console answers with `solving_at` (so `2 of 6`),
  and V₀ and I₀ hold ② `not_done`; StopButton's count is 7 (2) and McpNote's 2 (1).

### Session 2026-12-03 (the probe's fold and the re-cut)

The seat's trial build of US14, US1, US9, US2 and US13 from this trio found three blocking
and eight clarity defects and measured the five at 1.31 to 1.49 times their estimates
(81.5 %, 116.8 %, 102.3 %, 99.0 % and 91.0 % of the line at 1.35 times their measure).
Folded, without changing any behaviour the owner chose:

- **The re-cut.** Every probed story over 81 % is cut along the probe's own files into
  stories of 75 % or less: US14 into US14 (the view and the rule) and US16 (the record at the
  solve, FR-045); US1 into US17 (the page rig, the checklist's reader and the shared
  consoles' kind) and US1 (Start); US9 into US9 (the typed paths by kind) and US18 (Start's
  body before the first read, a kind chosen at a typed path, the frame picker); US2 into US2
  (the bar) and US19 (the frame's heights and widths in a browser); US13 keeps its rule and
  hands the five `SESSION` readers' checklist answers to US18. The unprobed stories,
  estimated again at the probe's ratios (plan.md § Plan traps 1), are cut the same way where
  they pass 75 %: US3 and US20 (the switch, the resets, Start in a browser), US4 and US21
  (the first-solve card), US6 and US22 (the status read), US10 and US23 (the model and the
  aim tap, FR-046), US7 and US24 (the wide pages), US8 and US25 (the nine placings, FR-047).
  Twenty-five stories in one chain; no later probe is planned (plan.md § Prerequisites 4).
- **The rig** answers `/api/health` with a catalogue and `/api/similar` with `SIMILAR_M42`,
  and a session answer a scenario names carries the rig's kind (063-P-1, 063-P-9).
- **US19-S3** waits for the session's first read, the sheet's opening animation and the
  night theme (063-P-2); **US18** adds `exact: true` to the two `region "Camera"` locators
  that Start's body at `/imaging` makes ambiguous (063-P-3, approval 6).
- **The Rust helpers**: `then_some` (063-P-4); the checklist's guard against writing back an
  older copy becomes a pure helper with a unit test in US16 (063-P-5).
- **The tests that passed before**: US18-S2 bites on the unpaired session with fake timers,
  and US9-S2 is named a guard (063-P-6); US13-S6 is named among those that fail first
  (063-P-7); US13-S4 checks that no later answer moves the page shown (063-P-8); the top
  bar's banner is the first `banner`, and `*ByRole` takes no `exact` (063-P-10).
- **The README's sentence** says the console keeps `solving_at` for the night, which holds
  from US14 on; that it records it as the solves arrive is US16's FR-045.

### Session 2026-12-03 (review round 6's fold)

Review round 6 of the re-cut found two major and six minor findings. Folded, without
changing any behaviour the owner chose:

- **US7 cut in two.** Owner approval 2's renames, measured on 39663cc2's lines, diff to about
  18 KB, not 13, which took US7 past the line. US7 keeps FR-031 (Settings' name, link and
  heading at `/settings`, `/setup` still serving the page) and the renames those break; US26,
  after it, takes FR-032 (`/setup` replaced by `/start`, the old US7-S2) and the renames of
  the path alone. Twenty-six stories in one chain.
- **The page rig.** Before it has answered a checklist, its session's kind is that of the
  first checklist among the answers it will give to `GET /api/setup`, past errors, junk and
  rejections, as the probe's US13 had to correct it; US17-S3 proves the rig's answers by URL,
  its default answers (063-P-1), that rule and its setup write rule in US17, so no later
  story needs to edit `frame.ts` to correct them.
- **Smaller ones.** US19 may write `PageBar.tsx` for the bar's height (FR-011 is US19's);
  `kind.setup.ts` reads the checklist once more and asserts what US17-S2 says; US19-S2 is
  named a guard; plan.md's Risks say a first-screen failure escalates instead of promising
  probes; US8's, US23's and US25's estimates are restated (none over 75 %); stale story names
  are corrected (US2's title is "One page bar on every page").

### Session 2026-12-03 (the flip)

Review round 7 of the re-cut found no blocker or major finding, and its minor findings were
folded by hand. A last check of the requirements against the text before the re-cut found
FR-020's alert for a refused switch or reset dropped, and it was restored. The owner said
yes to the flip on 2026-12-03, which grants owner approvals 1 to 8 (§ Owner
approvals) and the change to 062's evidence rule (answer 7, US14). Every `path:line` was
read at `main` 39663cc2, which this flip is based on.

### Session 2026-12-04 (US6's escalation; the owner's answers)

US6's first attempt failed two unchanged first-screen tests at 390 by 844
(`crates/finder/web/e2e/console.spec.ts:75`, `crates/finder/web/e2e/session.spec.ts:91`): the
status bar's 2rem left the legend `Show on the chart` 69 % and 71 % in the viewport, as
plan.md § Risks foresaw, and the story escalated. Measured on that build, the legend there
was already 49 of its 82 px under the page bar before the status bar, which
`toBeInViewport` does not see. The owner's phone in Chrome gives the page 448 by 838 CSS px
(screen 448 by 998, device pixel ratio 3), and the finder camera's frames are 4:3, so its
chart there is about 327 px tall, not the square samples' 416. The owner's answers:
(1) the phone's first screen is checked at 448 by 838 with a 4:3 frame, up to the page bar's
top (US6-S5); (2) below 40rem the coordinates card drops its field line and `Solved in`,
keeping `Pointing stale` (FR-048); (3) below 40rem the legend sits behind a `Layers` button
in a corner of the chart, which opens the chips over the chart: the owner rarely changes
them (FR-049, US6-S6). Of two mock-ups of the open panel (a menu under the button framed by
the card's double rule, or a bottom sheet like the frame picker's), the owner chose the menu
(A). From 40rem nothing changes. Measured with (2) on that build at 448 by
838 with a 4:3 frame, the card is 171 px tall and the chart ends 133 px above the page bar.
These answers add owner approval 9 and grow US6; the story restarts with them.

## Owner decisions

Each decision has options, evidence and a recommendation. The owner answered all six on
2026-12-02 (04:20Z): "All your recs for 063", so 1 (a), 2 (c), 3 (a), 4 (b), 5 (a) and 6 (a).
The owner's D1 (2026-12-02) supersedes decision 2 (c) in part (§ Clarifications, Session
2026-12-03).

1. **The page bar, and where Tools and Settings live (U8)** (FR-009, FR-011, FR-013, FR-014,
   FR-031). (a) **The boards' bar**: Start, Observe and Image in a bar fixed to the window's
   bottom below 80rem, in the top bar's row from 80rem; Settings a link in the top bar where
   Setup is today; Tools linked from Start's foot and from Settings (both drawn). (b) The
   page bar as a second row under the top bar at every width: nothing fixed, 3.5rem off the
   top of every first screen. (c) Tools as a fourth item of the page bar: the boards draw
   three. Evidence: U8 is drawn (a). (a)'s fixed bar costs a phone's first screen the same
   3.5rem as (b), at its bottom, and covers the same 3.5rem at every scroll position; every
   page keeps that height clear below its end, but on a phone Observe's legend may sit under
   the bar until 069 fits Observe to the frame (the owner was told so on the decisions page
   before answering). Today's top bar at 64rem would need about 1,185 px with the three page
   links beside its chips (estimated from today's chips, plan.md § Plan traps 3), so the move
   into the top bar waits for 80rem; between 64 and 80rem the console's sticky chart would
   end under a bottom bar unless the chart's height allowance takes the bar off (FR-012 does,
   from 64rem only). **Recommendation: (a).**
2. **The paths (SCREENS G1 Open 1)** (FR-001, FR-032, FR-039). (a) Start at `/`, Observe at
   `/observe`, Image at `/image`, Settings at `/settings`. (b) Observe at `/`, Start at
   `/start`, Image at `/image`. (c) **A path keeps what it opens**: `/` Observe, `/imaging`
   Image and `/tools` Tools as today; `/start` and `/settings` new; `/setup` replaced in
   history by the page that holds its sections; any other path Observe. Evidence: under (a)
   about 24 test files that
   open `/` for the console change, and 062's links point at the wrong page: its `Watch:`
   lines name `/` for the GoTo, Track and the second sync (062 FR-029, US11-S1) and its
   `page` links `/` for the first solve (FR-028), a server change and an edit of 062's
   scenarios; (b) moves `/imaging`, which 7 test files open. (c) changes no test that opens
   `/` or `/imaging` and no route: 062's `/setup` links (equipment, the visual line-up,
   Improve GoTo), shown only while a kind is set, land on Start, which holds those cards. Its
   cost: a fresh tab opens Observe, not Start, where the old-to-new map sends the console's
   home (`OLD-UI-MAP.md`: `Finder (home) -> Bar reticle -> Start`); the reticle and the page
   bar's first link open Start. **Recommendation: (c).** **Superseded in part by D1
   (2026-12-03):** the paths keep what they open only once the session has a kind; with none,
   `/`, `/imaging` and any other typed path open Start (FR-039), so a fresh console opens
   Start; `/setup` opens Start at every kind (FR-032). 062's links still need no server
   change (FR-039), and the tests that opened today's view get a kind (owner approval 6).
   062 keeps the kind across nights; by the owner's answers of 2026-12-03 a fresh tab opens
   Start each night until tonight's solving evidence is in, then the typed page (FR-042), so
   (c)'s cost, a fresh tab opening Observe, comes only once the night's evidence is in.
3. **What the frame shows on a phone and wide** (FR-010, FR-011, FR-028). (a) **Problems by
   name on a phone, every part wide**: the status bar under the top bar on every page; below
   80rem it shows each part not up with its shape and name, then `● <n> up` for the rest, or
   `● All up`; from 80rem every part with its shape and name, and its short word when not up
   (the owner's F with words for problems wide); `Console` only while it is not up. The
   checklist's progress is a badge on the page bar's Start link (`2/5`), not a top-bar chip.
   (b) Every part named on a phone too (F's row 1), in a row that scrolls sideways: 071's
   names need about 440 px. (c) Shapes only on a phone, names in the panel. (d) The boards'
   top-bar chip `Visual · ready` beside the status bar: about 85 px more in a top bar that
   already holds the frame, target, site and Settings chips, Stop and Night. Evidence: the
   status-options board (F chosen, words for problems wide); 071's decision 10 names; the
   boards' row under the top bar (o-choose). The status bar costs 2rem of each first
   screen; FR-012 takes it off the chart's height allowance from 64rem, and on a phone, where
   nothing shrinks for it, the console's first screen (guidance, title, chart, legend) is
   measured by the probes (plan.md § Risks). **Recommendation: (a).**
4. **The finder camera's exposure, gain and detection threshold** (FR-023). (a) The map's
   home: in ③'s card, out of Settings, which splits today's one Scope node and camera form
   (`crates/finder/web/src/components/ScopeNodeSection.tsx`) and moves its three tests'
   steps (`crates/finder/web/src/components/ScopeNodeSection.test.tsx:105-144`,
   `crates/finder/web/src/components/ScopeNodeSection.test.tsx:146-158`,
   `crates/finder/web/src/components/ScopeNodeSection.test.tsx:160-173`).
   (b) **They stay in Settings' Scope node and camera form; ③'s card lists each one the
   observer has set away from its recommended value (062's `GET /api/overrides`) with a
   button that puts it back (`DELETE /api/overrides/{setting}`)**: the map's "with
   recommended values" where solves fail, and no form split. **Recommendation: (b).**
5. **Start's resets** (FR-019). (a) **More, at Start's foot, lists 062's four resets in
   order with what each clears (062's `resets`), one press each, the two model resets
   disabled while the mount may move as today's are; the Mount and pointing model section in
   ④ keeps its own two** (the map: "checklist More resets", G17). (b) More lists only
   `setup` and `aim_point`; the model's two stay in ④ alone. (c) Each reset asks to confirm.
   Evidence: today's two model resets take one press
   (`crates/finder/web/src/components/MountSection.tsx:58-73`), and 062 FR-023 names all four.
   **Recommendation: (a).**
6. **Pieces 063 leaves to others** (Clarifications). (a) **None of them in 063**: the MCP
   activity banner over 062's `GET /api/activity` (062 FR-033; G23) to 069 or its own small
   spec; the simulator's drawer (G27) to 064 or its own spec; uploads as development-only,
   with the console's first-run card `Chart a frame`, to 069; the frame chip stays until
   those land (the site chip leaves once a kind is set, D9, US11). (b) The activity banner
   as a story here (about 12 KB).
   **Recommendation: (a).**

## Owner approvals

Flipping this spec to `ready` approves the answer to every owner decision above, and the
following, each edit to an existing test given as test, from, to and why. No golden, recorded
fixture (`crates/finder/web/src/test/fixtures/`), `scripts/ci/`, `.github/`, `ergane.yaml` or
`CODEOWNERS` file changes; the hand-written fixture module `crates/finder/web/src/test/targets.ts`
gains one field (approval 6). Outside `crates/finder/web/`, only US14 and US16 write under
`crates/`: `crates/finder/src/setup.rs`, `crates/finder/src/session.rs`,
`crates/finder/README.md` (one sentence added, US14), `crates/finder/tests/console/main.rs`
(one `mod` line each) and a new test file each;
no existing Rust test changes (plan.md § Test impact): the owner's answer 7 changes 062's
evidence rule, and so its `finder_focus` step, and review round 4 bounds it by the run's
last live frame, but neither changes a 062 test's expectation, so they add no approval
here. The `test` gate already runs the Rust
tests (`cargo nextest run --workspace --all-targets --all-features --locked`) and `lint` the
Rust lints, so `ergane.yaml` needs no change. plan.md § Test impact counts these edits by
file.

1. **The page bar replaces the Imaging link** (US2, FR-009, FR-013), each because the
   Imaging chip leaves the top bar for the page bar's `Image`:
   - `crates/finder/web/src/components/ImagingPage.test.tsx:134-148`, "opens with the Imaging link current, after Setup, and
     goes back": from the banner's link `Imaging` (current) after `Setup` to the banner's link
     `Image` (current) after `Start`; the heading `Imaging` and `Back to console` as they are
     (its imaging kind is approval 6's).
   - `crates/finder/web/src/components/ImagingPage.test.tsx:150-157`, "shows the Imaging link only while a scope node is
     paired": from the positive control link `Setup` and no link `Imaging` to the positive
     control link `Start` and no link `Image`, and its session gains `"session_kind":"imaging"`,
     so the missing scope node alone keeps `Image` out of the bar (with no kind the bar holds
     Start alone, FR-009).
   - `crates/finder/web/src/components/ImagingPage.test.tsx:159-166`, "links to /imaging when a node is paired": from
     pressing `Imaging` to pressing `Image`.
   - `crates/finder/web/e2e/imaging.spec.ts:54`: from the banner's link `Imaging` to the banner's link `Image`
     (exact); the simulate console's imaging kind (approval 3) lists it.
2. **Setup becomes Settings** (US7, FR-031; US26, FR-032), each because the page is named
   Settings at `/settings`, the top bar's `Setup` link becomes `Settings`, and `/setup` opens
   Start at every kind, so a test of Settings opens `/settings`. **In US7**, the tests that
   read the link or the heading `Setup`, which break once the page is named Settings; each
   opens `/settings`, which serves Settings from US7:
   - `crates/finder/web/src/components/SetupPage.test.tsx:118-163`, "uses pushState to open Setup and return to the chart
     with a shared 30° minimum": the link `Setup` to `Settings`, the path `/setup` to
     `/settings` (after the press and in the `popstate`), the heading `Setup` to `Settings`
     (twice) and the name's `Setup` to `Settings`; every other step and the two pushes as they
     are.
   - `crates/finder/web/src/components/SetupPage.test.tsx:165-184`, "opens /setup directly and fills in the session after
     loading": the path and the name's `/setup` to `/settings` and the heading `Setup` to
     `Settings` (its wait as approval 7 leaves it).
   - `crates/finder/web/src/components/ImagingCameraSection.test.tsx:59` and `crates/finder/web/src/components/McpSection.test.tsx:85`: the link `Setup`
     to `Settings` (McpSection's name: "on entering Settings").
   - `crates/finder/web/src/components/StopButton.test.tsx:54-62`: the path `/setup` to `/settings`, the heading `Setup` to
     `Settings` and the name's `Setup's` to `Settings'`.
   - `crates/finder/web/src/components/StopTrack.test.tsx:41-57`: the path `/setup` to `/settings` in its case list and
     condition, and the heading `Setup` to `Settings`.
   - `crates/finder/web/src/components/ToolsPage.test.tsx:54` and `crates/finder/web/src/components/ToolsPage.test.tsx:57-76`: the helper's path
     `/setup` to `/settings`, US5-S6's heading `Setup` to `Settings`, and the names' `Setup`
     to `Settings`.
   - `crates/finder/web/e2e/session.spec.ts:167-177`: the path and the URL `/setup` to `/settings`, the heading and
     the title's `Setup` to `Settings` (its fields as approval 7 leaves them);
     `crates/finder/web/e2e/session.spec.ts:191-193`: the path, the heading and the title.
   - `crates/finder/web/e2e/goto.spec.ts:254` and `crates/finder/web/e2e/goto.spec.ts:271`: the title's `Setup` and the link `Setup` to
     `Settings`.
   - `crates/finder/web/e2e/mcp.spec.ts:127`: the link `Setup` to `Settings`.

   **In US26**, the tests that open `/setup` and find no `Setup` on the page: they pass at US7,
   where `/setup` still serves Settings, and from US26 would test Start instead:
   - `crates/finder/web/src/components/StopButton.test.tsx:64-68`: the case list's two `/setup` to `/settings`.
   - `crates/finder/web/src/components/StopTrack.test.tsx:59-76`: the path `/setup` to `/settings` in its case list and
     condition (its positive control as approval 7 leaves it).
   - `crates/finder/web/src/components/McpNote.test.tsx:18`: the case list's `/setup` to `/settings`.
   - `crates/finder/web/src/components/MountSkyBanner.test.tsx:57-70`: the path and the name's `/setup` to `/settings`
     ("which has no guidance region" as it is).
   - `crates/finder/web/e2e/simulate.spec.ts:219` and `crates/finder/web/e2e/simulate.spec.ts:227`: the title's `Setup` and the path `/setup`
     to `Settings` and `/settings`.
   - `crates/finder/web/e2e/tools.spec.ts:50`: the path `/setup` to `/settings`.

   With these, no test opens `/setup` to reach Settings: `/setup` is Start's (FR-032), and
   `crates/finder/web/src/components/GuidanceBlock.test.tsx:115`'s `href` is approval 8's.
3. **The Playwright configuration** (US17, US19): (US17) three projects, `kind-default`,
   `kind-session` and `kind-simulate`, each running `**/kind.setup.ts` against the server of
   `default`, `session` or `simulate`, each of those three projects depending on its own;
   with `FINDER_URL`, one project, `kind-default`, against that one console, which `default`
   depends on, `session` and `simulate` following `default` in their chain as today, so no two
   setups write to one console at once; `crates/finder/web/e2e/kind.setup.ts`, new, sets the
   imaging kind while `GET /api/setup` answers `needs_kind` true, then reads the checklist
   again and skips `line_up` only while it is `not_done` (a skipped one is left as it is),
   with a comment saying why (the typed pages show only with a kind, FR-039; 062 FR-031 warns
   no skipped step, so `crates/finder/web/e2e/mcp.spec.ts:86`'s `goto_target` starts as
   today); and, on a simulated console (`GET /api/setup` answering `simulated` true), reads
   `GET /api/setup` until its `solving_at` is a number, within 60 s, in a setup test whose
   timeout it first raises to 120 s (`setup.setTimeout(120_000)`, so a slow first solve
   fails on the poll, not on the configuration's 60 s), saying why (the simulated console
   solves live from its start, about 30 s of steady solves make tonight's solving evidence,
   FR-043, and from US13 a fresh tab opens a typed page only once that evidence is in,
   FR-042, so each file opens the page it opened before). (US19) a project `setup` running `**/frame-*.spec.ts` on a fourth server, the
   release `finder` with `--simulate --sim-start 2026-01-16T02:00:00Z` on port 8100 and its
   own state folder, `workers: 1`, depending on `kind-default` for order alone (it writes
   nothing to that console; the dependency puts `setup` in the phase of `default`, `session`
   and `simulate`, plan.md § Risks); the project and its server left out when `FINDER_URL` is
   set, with a comment saying why (the frame tests set the visual kind and the other projects
   need the imaging kind, and a kind is kept, 062 FR-007 and FR-024, so the two cannot share
   one console); the `default` project ignores the same glob.
4. **The console view's height allowance takes the frame's heights** (US19, FR-012): the
   chart's cap (`crates/finder/web/src/components/Chart.tsx:276`), the page width's cap
   (`crates/finder/web/src/index.css:157`) and the chart column's sticky top
   (`crates/finder/web/src/App.tsx:254`) read the top bar's and the page bar's heights instead
   of the fixed `11rem` and `6rem`, and the two sheets' fixed inset
   (`crates/finder/web/src/components/TargetSheet.tsx:85`,
   `crates/finder/web/src/components/FramePicker.tsx:51`) the same heights. The chart's size
   on a laptop at 80rem and above is unchanged until the status bar arrives, then 2rem
   shorter. Below 64rem nothing changes size.
5. **The words** (US8): `DESIGN.md`'s Layout, Navigation and page sections (with the status
   bar written in as the one control under DESIGN's 44px rule, and the site chip only while
   no session kind is set) (FR-036), (US25) the
   nine sections that place on Setup a part US10, US23 or US11 moves (FR-047),
   `.impeccable/design.json`'s top bar and four page entries, and the glossary's **Chart
   rotation** ("set in Settings"); and (US15) the design file's five entries that still
   place a part on Setup (FR-044).
6. **The typed pages open once a kind is set, in a fresh tab once tonight's solving evidence
   is in** (US9, FR-039; US18, FR-040; US13, FR-042). Each existing test that opens or returns to
   `/` or `/imaging` gets a session kind, the kind its subject belongs to; and each that
   loads at such a path and reads its page there gets a checklist holding tonight's solving
   evidence: its stub answers `GET /api/setup` with V, or I for an imaging subject (§ User
   Scenarios; imported from `crates/finder/web/src/test/frame.ts`, a fixture module), where
   it answers health data today, which FR-002 ignores. So each page it opens is the page it
   opened before; no check changes. Why: with no kind those paths now open Start (D1), and a
   fresh tab opens Start until the checklist says tonight's solving evidence is in (the
   owner, 2026-12-03). A file US9 edits gets both there, so it is edited once (the checklist
   answer waits for US13's rule, FR-042); the five files that read `SESSION` get their kind
   through `targets.ts` in US9 and their checklist answer in US18, before US13's rule needs it
   (in US13 they took it to 91 % of the line, the probe of 2026-12-03).
   - `crates/finder/web/src/test/targets.ts:69-81`, `SESSION` (US9): from no `session_kind`
     to `"session_kind":"visual"`, the console view's session. The tests that render
     `<App />` with it: `crates/finder/web/src/App.calm.test.tsx` (5 cases),
     `crates/finder/web/src/App.live.test.tsx` (7; its two stream cases pass either way),
     `crates/finder/web/src/App.rotation.test.tsx` (1), `crates/finder/web/src/App.target.test.tsx`
     (2) and `crates/finder/web/src/components/MountSkyBanner.test.tsx` (5); its component
     tests ignore the field, and `crates/finder/web/src/useLive.test.ts:140-152` and
     `crates/finder/web/src/useSession.test.ts:92-97` hold since `useSession` passes
     `session_kind` on only when the body holds one (FR-039).
   - The `serve` helpers of those five files (US18): `crates/finder/web/src/App.calm.test.tsx:34-54`,
     `crates/finder/web/src/App.live.test.tsx:45-66`, `crates/finder/web/src/App.rotation.test.tsx:49-70`,
     `crates/finder/web/src/App.target.test.tsx:12-35` and
     `crates/finder/web/src/components/MountSkyBanner.test.tsx:19-32` answer `/api/setup` with
     V. 17 of their 20 cases read Observe at `/` at load and would open Start without it;
     App.live's two stream cases pass either way, and MountSkyBanner's `/setup` case (from
     US26 `/settings`) opens Settings.
   - `crates/finder/web/src/App.test.tsx:9-29` and `crates/finder/web/src/App.test.tsx:35-40`
     (US9): from the health data answering `/api/session` to
     `{"site":null,"target":null,"session_kind":"visual"}`, and `/api/setup` answered with V;
     the first test finds `Chart a frame` with `findByRole`, after the reads, where it read it
     at once (from US18 Start's body shows before them, FR-040). Its three checks as they are.
   - `crates/finder/web/src/components/ImagingCameraSection.test.tsx:42-72` (US9): each
     session answer gains `"session_kind":"imaging"`, and its stub answers `/api/setup` with I
     (it reads the region `Track` on the console view at load).
   - `crates/finder/web/src/components/ImagingPage.test.tsx:79-101` (`serveApp`) for
     `crates/finder/web/src/components/ImagingPage.test.tsx:134-166` (US9): the three
     sessions gain `"session_kind":"imaging"`, and `serveApp` answers `/api/setup` with I
     (`:134-148` opens `/imaging` at load; `:150-157` and `:159-166` would pass on Start's
     body at `/`, whose page bar holds what they read and press).
   - `crates/finder/web/src/components/McpNote.test.tsx:18-75` (US9): the session gains
     `"session_kind":"visual"`, and its stub answers `/api/setup` with V (its `/` case reads
     the guidance after each of its four loads).
   - `crates/finder/web/src/components/SetupPage.test.tsx:118-163` (US9): its `session` gains
     `"session_kind":"visual"` (the file's own `SESSION`, which its other cases hand to
     `<SetupPage>`, as it is), and its stub answers `/api/setup` with V (it reads `Orion` on
     the console view at load).
   - `crates/finder/web/src/components/StopButton.test.tsx:18-43` (`serve`) and
     `crates/finder/web/src/components/StopButton.test.tsx:123-144` (US9): the session
     answers gain `"session_kind":"visual"`, and `serve` answers `/api/setup` with V, which
     the GoTo case's stub falls back to (it presses the guidance's `GoTo` at load; the `/`
     cases find Stop and the target sheet in the top bar and pass on Start).
   - `crates/finder/web/src/components/StopTrack.test.tsx:15-37` (`serve`) (US9):
     `"session_kind":"visual"`, and `serve` answers `/api/setup` with V (the two `/` hide
     cases wait for the guidance's `GoTo`).
   - `crates/finder/web/src/components/ToolsPage.test.tsx:13-55` (`serve`) (US9):
     `"session_kind":"visual"` (US5-S5's and FR-017's returns to `/` are pages opened in the
     tab, FR-042, so no checklist is needed).
   - `crates/finder/web/e2e/imaging.spec.ts:37` and `crates/finder/web/e2e/imaging-preview.spec.ts:37`
     (`openImaging`) (US18): `getByRole("region", { name: "Camera" })` gains `exact: true`.
     From US18 Start's body shows at `/imaging` before the session's first read (FR-040), and
     once `/api/setup` answers its cards `Focus the finder camera` and `Focus the imaging
     camera` match the name `Camera` as a substring, so the locator finds three regions
     whenever the checklist answers first (strict mode; three failures in two of the probe's
     runs). Its check as it is: the region `Camera` holds `simulated imaging camera`.
   - Every browser test of the projects `default`, `session` and `simulate` runs on its
     console's imaging kind (approval 3, from US17), its file unchanged by this approval in US9. The imaging
     kind for all three: Observe is the same page in either kind until 069; the imaging bar
     lists every typed page, so `crates/finder/web/e2e/imaging.spec.ts:54`'s `Image` is there; and one kind keeps a
     `FINDER_URL` run, one server, the same.
   - Unchanged, though they open `/` with no kind: `crates/finder/web/src/components/McpSection.test.tsx:59-94` (it counts
     MCP reads on entering Setup and leaves by `Back to console`, which lands on Start; it
     checks nothing on the console view) and `crates/finder/web/src/useSession.test.ts:125-138` (the session's error alert
     shows on every page).
   - From US13 (FR-042), on the `default` and `session` consoles, which have no scope node
     and so never solve live, a fresh tab at `/` opens Start. The helpers that open the
     console there press, after `page.goto("/")`, the navigation `Pages`' link `Observe`
     (exact) and wait for the path `/`, then run as they are:
     `crates/finder/web/e2e/console.spec.ts:14-26` (`open`; 6 tests, 7 runs with its phone
     pair), `crates/finder/web/e2e/night-legibility.spec.ts:5-14` (`open`; 4) and
     `crates/finder/web/e2e/session.spec.ts:14-22` (`openConsole`; 3 tests, 4 runs: its phone
     pair, the laptop of the site test and orion2 at night). Every check as it is.
   - From US13, `crates/finder/web/e2e/live-off.spec.ts:5-18`, whose subject is a console with
     no scope node, which FR-042 now opens on Start: after `page.goto("/")`, the path `/start`
     and the heading `Start` (level 1); then the press of `Pages`' `Observe`, the path `/`,
     and its checks as they are (`Chart a frame`, no `node`, no request to `/api/live`), with
     no `solving_at` in `GET /api/setup` beside no `node` in `GET /api/session`. Why: its
     subject's page is what FR-042 changes.
   - Unchanged from US13: `crates/finder/web/e2e/night-picture.spec.ts`'s two tests open `/`
     on the `default` console and read only the theme and a row they draw over the page, so
     they pass on Start; the `simulate` project's files, whose console holds tonight's
     solving evidence before they run (approval 3).
7. **Setup's evening sections move to Start alone** (US10, FR-033; US23, FR-046). Each test that drove the
   site, the field warning, `Mount and pointing model` or `Aim point` through Setup drives it
   where it now lives: its own component as host, or Start's card; every check kept. Why:
   Settings never holds them (D1, FR-033, FR-046). Each item names its story: US10 for the
   site and the field warning, US23 for the model and the aim tap.
   - (US10) `crates/finder/web/src/components/FieldWarning.test.tsx:6-14` (`open`) and `crates/finder/web/src/components/FieldWarning.test.tsx:48`: the host `<SetupPage>` to
     `<FieldWarning field={…}>` with the same field (13 cases; the rerender's `{site:null}`
     to no field).
   - (US10) `crates/finder/web/src/components/FieldDatabases.test.tsx:25-27` (`open`): the host to `<FieldWarning field={field}>` (5).
   - (US23) `crates/finder/web/src/components/AimTap.test.tsx:48-49` (`open`) and `crates/finder/web/src/components/AimTap.test.tsx:130`: the host to a test component that
     renders `<AimTap session live>` with `live` from `useLive(session)`, as Setup fed it (6).
   - (US23) `crates/finder/web/src/components/AimSource.test.tsx:76-81`: `Page` renders `<AimTap session={read} live={null}>` where it
     rendered `<SetupPage>` (1).
   - (US23) `crates/finder/web/src/components/MountSection.test.tsx:12-29`: the host to `<MountSection session={captured}>`, as the file's
     next test renders it, and the name's "inside Setup" to "in its section" (1).
   - (US10) `crates/finder/web/src/components/SetupPage.test.tsx:47-106`, the site cases: the host to `<SiteSection session put>`, the
     component US4 moved the form into (7).
   - (US10) `crates/finder/web/src/components/SetupPage.test.tsx:165-184`: the wait for `Latitude` `40` to the wait for `Minimum
     altitude` `30`, which it already checks once. Its check that the site fills in after the
     session loads is dropped, not moved: Settings holds no site, and US4-S1 reads the site on
     Start's ① but does not pin that it fills in after the session's read (1).
   - (US23) `crates/finder/web/src/components/RecordingSection.test.tsx:62-86`: "immediately after Aim point" to "immediately after
     Imaging camera", the region `Imaging camera` and its `nextElementSibling`, since `Aim
     point` leaves the page (the test's subject is the section's place); its other checks as
     they are (1).
   - (US23) `crates/finder/web/src/components/StopTrack.test.tsx:72`: the `/setup` cases' positive control from the address
     text that line matches (`Mount and pointing model`'s line) to the textbox `Scope node
     address` holding that same address, the same session read on a page without the model
     (2).
   - (US10) `crates/finder/web/src/components/ToolsPage.test.tsx:70-76` (US5-S6): the session gains `min_alt_deg` 30 and the
     positive control waits for `Minimum altitude` `30` where it waited for `Latitude` `40` (1).
   - (US10) `crates/finder/web/e2e/session.spec.ts:106-165`, "a site saved on the phone reaches a separate laptop": the phone
     opens `/start` and, in `Equipment & site` (opened where closed: its header's
     `aria-expanded` read first, the header pressed only while it is `false`), fills
     `Latitude` and `Longitude` and presses `Save site`, the status `Site saved.` within that
     region; the laptop's `Setup` link and readback (`crates/finder/web/e2e/session.spec.ts:159-161`) become the page bar's
     `Start`, `Equipment & site` opened where closed (the same words), and `Latitude` `40` and
     `Longitude` `-75` within it.
   - (US10) `crates/finder/web/e2e/session.spec.ts:167-177`: the textboxes `Latitude` and `Longitude` to `Chart rotation` and
     `Scope node address`, the page's own fields once the site is on ①.
   - (US23) `crates/finder/web/e2e/goto.spec.ts:118-160`, "one sync on Setup": the preview read on `/` (Observe's live preview,
     the same `Live preview, frame` image) where it was read on `/setup`; then `/start` with
     `Improve GoTo` opened where closed (its header's `aria-expanded` read first, the header
     pressed only while it is `false`: after the reset to one sync it may be `next` and open),
     the region `Mount and pointing model` found inside the region `Improve GoTo`; the title's
     "on Setup" to "on Start".
   - (US23) `crates/finder/web/e2e/simulate.spec.ts:280-330`, "tapping the eyepiece star on Setup": the visual kind set first
     (`PUT /api/setup/kind` `{"kind":"visual"}`: the eyepiece is a visual session's, and an
     imaging session's `Line up` holds no aim tap, FR-025) and the imaging kind set again
     after it, in a `finally`, with `line_up` skipped again if the switch left it `not_done`
     (plan.md trap 2); `/start` where it opened `/setup`, with `Line up` opened where closed
     (its header's `aria-expanded` read first, the header pressed only while it is `false`);
     the title's "on Setup" to "on Start".
8. **The site chip leaves the top bar once a kind is set** (US11, FR-034, D9; with no kind
   it stays, the owner, 2026-12-03):
   - `crates/finder/web/src/components/GuidanceBlock.test.tsx:103-118`: the link's `href` from `/setup` to `/start`, the page it
     opens (FR-034); the name's "links to Setup" to "links to Start".
   - `crates/finder/web/e2e/session.spec.ts:130`: the laptop's chip check, which read the site in the top bar before the
     ranking, is dropped, not moved: the `session` console holds the imaging kind (approval
     3), so no chip shows, and the laptop reads the site once, in the ① readback
     approval 7 puts at the test's end, after the ranking, since ① is the site's one place on
     the page with a kind.
   - Unchanged, keeping their three chip checks: `crates/finder/web/src/useSession.test.ts:99-114`
     (`Site 40.0° N`, then `Site 51.0° N`) and `crates/finder/web/src/useSession.test.ts:116-123`
     (`Site 51.0° N`) render `<App />` with no kind, where the chip stays (FR-034).
9. **On a phone the card is shorter and the legend opens from `Layers`** (US6, FR-048,
   FR-049; the owner, 2026-12-04):
   - `crates/finder/web/e2e/console.spec.ts:26`: `open` waits for `/stars matched|No match/`
     where it waits for `/Solved in|No match/`, because below 40rem the card no longer shows
     `Solved in` (FR-048); the wait is the same one, for a finished solve, and every check
     after it stays.
   - `crates/finder/web/e2e/console.spec.ts:67-78` (390 by 844 and 412 by 915): the first
     screen's list and order hold the button `Layers` where they hold the group `Show on the
     chart`, which below 40rem stays hidden until `Layers` is pressed (FR-049); the card, the
     roster and the chart keep their checks.
   - `crates/finder/web/e2e/session.spec.ts:80-102` (390 by 844 and 412 by 915): the stacked
     list of guidance, title, chart and legend loses the legend; after it the test asserts
     the button `Layers` fully in the viewport and inside the chart's box within 1 px, then
     the roster below the chart's bottom as before (FR-049). Every other check stays.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The page's Vitest scenarios run in `npm test` and its browser
  scenarios in `CI=1 npm run e2e`, later commands of the `test` gate, in `crates/finder/web`.
  No scenario needs hardware or a network.
- **The page rig** is `<App />` rendered by Testing Library at the path the scenario names,
  set with `window.history.replaceState` before the render, with `EventSource` stubbed as
  `crates/finder/web/src/components/StopTrack.test.tsx:16-23` stubs it, each construction
  kept, and `fetch` stubbed to answer by URL, an answer the scenario names for a URL first,
  and else: `/api/session` the scenario's session, carrying `"session_kind"` as the `kind` of
  the last checklist (V, I or N) the rig answered, to `GET /api/setup` or to a setup write,
  or, before it has answered one, of the first checklist among the answers it will give to
  `GET /api/setup`, past errors, junk and rejections (V `visual`, I `imaging`; with N, or
  with no checklist among them, none), unless the scenario gives the session a kind of its
  own, so the session and the checklist agree, after a kind's write too, and an answer that is no
  checklist (junk, an error, a rejection) leaves the kind as it was; a session answer the
  scenario names carries that kind too, unless it gives a kind of its own;
  `/api/setup` its checklist, and after a setup write (`PUT /api/setup/kind`,
  `POST /api/setup/steps/{id}` or `POST /api/setup/reset`) answers `200`, the checklist that
  write answered; `/api/status` (with any query) its status; `/api/overrides` its overrides;
  `/api/imaging` its imaging view, else `{"state":"off"}` (as
  `crates/finder/web/src/components/ImagingPage.test.tsx:171` serves it);
  `/api/finder-camera/focus` `{"focus":null}` (no run yet, so the finder camera's focus aid
  shows its start button, `crates/finder/web/src/components/FocusTool.tsx:104-111`);
  `/api/samples` `[]`; a setup write `200` with the scenario's checklist unless the scenario
  names another answer (062 answers every setup write with the checklist, `{"setup": view}`,
  as V, I and N are written); `DELETE /api/overrides/{setting}` `200` with its overrides; any
  other write `200` `{}`; `/api/health`
  `{"version":"test","database":{"catalog":"fixture","stars":1}}` (as
  `crates/finder/web/src/components/StopTrack.test.tsx:32` answers it, since the health line
  reads `database.catalog`); `/api/similar` `SIMILAR_M42` of
  `crates/finder/web/src/test/fixtures.ts` (the next targets read `reference.id`); and any
  other URL the scenario gives no answer `{"version":"test"}`.
  Every request is kept. The rig, the sessions and the views defined here live in
  `crates/finder/web/src/test/frame.ts` (US17 writes it; a later story adds the views it
  first needs); its `stub` stubs `fetch` and `EventSource` alone, and `rig` is `stub` with
  the path set and `<App />` rendered; US17-S3 proves its answers, its kind rule and its
  setup write rule where they are built. From US13 the rig's page at a typed path with a kind
  waits for the checklist's first good answer and opens the typed page only if it holds
  `solving_at` (FR-042): V and I hold it, V₀ and I₀ do not. **Sends** means the stub received that method and path with
  `Content-Type: application/json` and exactly that JSON body (a `DELETE` with no body);
  **sends nothing** means no `PUT`, `POST` or `DELETE`. **Reads again** means a
  `GET /api/setup` after the write's answer. **Opens a card** means presses the button named
  by the step's name inside the region of that name.
- **The paired session** is `base` of
  `crates/finder/web/src/test/fixtures/session-track.json` (a connected scope node, a mount,
  the site 40° N 75° W, M42 as the target, no `goto` and no `motion`) with `mount.moving`
  set to false. Its `track` stays `tracking`, so the top bar shows Stop; the rule of
  `crates/finder/web/src/components/MountSection.tsx:10` reads the mount, `goto` and `motion`
  but not `track`, so it finds the mount still and the model resets are enabled at the first
  render. **The unpaired session** is
  `{"site":{"lat_deg":40,"lon_deg":-75},"min_alt_deg":15,"target":null}`. Neither holds
  `session_kind` itself: the rig adds it by its checklist, as above. **The session's first
  read** is the rig's first answer to `GET /api/session`; a scenario at `/` or `/imaging`
  finds its first element after it (FR-040).
- **The resets R** are 062's four, in order: `{"what":"setup","name":"Start setup
  again","clears":"Re-opens every step. Clears nothing."}`,
  `{"what":"aim_point","name":"Forget aim point","clears":"Clears the aim point and its aim
  readings."}`, `{"what":"night","name":"Reset night's model","clears":"Clears tonight's
  syncs, zero points and base tilt."}` and `{"what":"fixed","name":"Reset fixed
  terms","clears":"Clears the mount's fixed terms and backlash."}`.
- **The visual checklist V** is `{"setup":{"kind":"visual","kind_set_at":1768528800,
  "needs_kind":false,"simulated":false,"steps":[E, F, P, G, L],"next":"first_solve",
  "counts":{"done":2,"of":5},"resets":R,"solving_at":1768528830}}` (tonight's solving
  evidence, FR-043, 30 s after the kind was set), its steps: E `{"id":"equipment","state":"done",
  "reason":null,"unavailable":null,"kept":{"what":"site","from":1768305600},"checks":["Covers
  off","Level the base","12 V before USB"]}`; F `{"id":"finder_focus","state":"done",
  "reason":null,"unavailable":"Solves may fail.","note":"Good enough · focus anyway?"}`; P
  `{"id":"first_solve","state":"not_done","reason":"No push-to; no GoTo.","unavailable":"No
  push-to; no GoTo."}`; G `{"id":"improve_goto","state":"not_done","reason":"GoTos land a few
  degrees off before they correct.","unavailable":"GoTos land a few degrees off before they
  correct."}`; L `{"id":"line_up","state":"skipped","reason":"Moves bring the finder camera's
  centre, not the eyepiece's or the sensor's, onto the target.","unavailable":"Moves bring
  the finder camera's centre, not the eyepiece's or the sensor's, onto the target."}`.
  1768305600 is 2026-01-13 12:00 UTC.
- **The imaging checklist I** is `{"setup":{"kind":"imaging","kind_set_at":1768528800,
  "needs_kind":false,"simulated":true,"steps":[E′, F, P, G, M, L′, D],"next":"equipment",
  "counts":{"done":2,"of":6},"resets":R,"solving_at":1768528830}}`: E′ `{"id":"equipment","state":"not_done",
  "reason":"Not paired · pair it in Settings","unavailable":"Not paired · pair it in
  Settings","missing":["scope_node"],"checks":["Covers off","Level the base","12 V before
  USB","Imaging camera on before INDI starts"]}`; F, P and G as in V (② `done` with its
  note, as the console answers while it holds `solving_at`,
  `crates/finder/src/setup.rs:310-319`); M `{"id":"imaging_focus",
  "state":"done","reason":null,"unavailable":"The imaging run's focus check will pause.",
  "kept":{"what":"focus_record","from":1768305600}}`; L′ L with `"state":"not_done"`; D
  `{"id":"darks_flats","state":"not_done","optional":true,"reason":"Subs stack
  uncalibrated.","unavailable":"Subs stack uncalibrated.","flats":"missing"}`.
- **V₀** and **I₀** (`V0` and `I0` in `crates/finder/web/src/test/frame.ts`, from US13) are
  V and I with no `solving_at` and F′ for F, as the console answers before tonight's
  solving evidence and with no focus aid run tonight: F′ is F with `"state":"not_done"`,
  `"reason":"Solves may fail."` and no `note`; V₀'s `next` is `"finder_focus"` and its
  `counts` `{"done":1,"of":5}`, and I₀'s `counts` `{"done":1,"of":6}`.
- **The no-kind checklist N** is `{"setup":{"needs_kind":true,"simulated":false,"steps":[],
  "next":null,"counts":{"done":0,"of":0},"resets":R}}`.
- **The status S** is `{"status":{"state":"down","summary":"6 up · 1 to look at · 1 down",
  "up":6,"look":1,"down":1,"groups":[{"name":"Scope node","state":"up","rows":[{"key":
  "scope_node","name":"Scope node","state":"up","words":"Up 2 h 5 min"}]},{"name":"Mount",
  "state":"up","rows":[{"key":"mount","name":"Mount","state":"up","words":"Connected"}]},
  {"name":"Finder camera","state":"look","short":"setting out of range","rows":[{"key":
  "finder_camera","name":"Finder camera","model":"ZWO ASI120MM Mini","state":"look","words":
  "Live · 31 stars · a setting outside its range, sent as automatic","short":"setting out of
  range"}]},{"name":"Imaging camera","state":"down","short":"not found","rows":[{"key":
  "imaging_camera","name":"Imaging camera","state":"down","words":"Not found","short":"not
  found"}]},{"name":"MCP","state":"up","rows":[{"key":"mcp","name":"MCP","state":"up",
  "words":"On · no call yet"}]},{"name":"Console","state":"up","rows":[{"key":"device",
  "name":"This device","state":"up","words":"38 ms round trip"},{"key":"site","name":"Site",
  "state":"up","words":"Set"},{"key":"console","name":"Console","state":"up","words":"Up 3 h
  10 min · version 0.1.0"}]}]}}`.
- **The routed statuses** (US6-S4, written in `crates/finder/web/e2e/frame.ts`): T3 is
  `{"status":{"state":"down","summary":"2 up · 1 to look at · 2 down","up":2,"look":1,"down":2,
  "groups":[{"name":"Scope node","state":"up","rows":[]},{"name":"Mount","state":"up",
  "rows":[]},{"name":"Finder camera","state":"look","short":"setting out of range","rows":[]},
  {"name":"Imaging camera","state":"down","short":"not found","rows":[]},{"name":"MCP",
  "state":"down","short":"off","rows":[]}]}}`, three groups not up; T2 is T3 with the `MCP`
  group `{"name":"MCP","state":"up","rows":[]}` and the summary `3 up · 1 to look at · 1 down`,
  two not up.
- **The overrides O** are `{"overrides":[{"setting":"finder_camera.exposure_ms","value":1000,
  "recommended":"auto","override":true,"auto_now":400},{"setting":"finder_camera.gain",
  "value":"auto","recommended":"auto","override":false},{"setting":"finder_camera.sigma",
  "value":5,"recommended":8,"override":true}],"held":null}`.
- **The bare imaging view** is `READY` of
  `crates/finder/web/src/components/CalibrationBlock.test.tsx:17-45`, copied into
  `src/test/frame.ts` (a test file is never imported); **the ready imaging view** is it with
  `focus` `{"unit":"arcsec","arcsec_per_px":2.19}` and `calibration` `{"masters":[]}`, as
  `crates/finder/web/src/components/CalibrationBlock.test.tsx:158` serves it.
- **The setup console** is the Playwright project `setup`'s server (owner approval 3), where
  `e2e/frame-*.spec.ts` run one file at a time; a test that needs a kind sets it with
  `PUT /api/setup/kind` itself, through `setKind` of `crates/finder/web/e2e/frame.ts` where it
  then opens a typed page: `setKind` first raises the running test's timeout to 120 s, then
  reads `GET /api/setup` until its `solving_at` is a number, within 60 s (the console is
  simulated and solves live from its start; about 30 s of steady solves make tonight's
  solving evidence, FR-043; FR-042). **The shared
  consoles** are the projects `default`'s, `session`'s and `simulate`'s servers of
  `crates/finder/web/playwright.config.ts`, each given the imaging kind, with `line_up`
  skipped, by `crates/finder/web/e2e/kind.setup.ts` before its files run, the simulated one
  once it holds tonight's solving evidence (owner approval 3); the `default` and `session`
  consoles have no scope node and never solve live.
- **Red by day** and **red at night**: a full-page screenshot's pixels off night red, counted
  as `crates/finder/web/e2e/imaging.spec.ts:7-24` counts them, are more than 10,000 by day and
  none once the switch `Night mode: red and black` is on. **Fits** means
  `document.documentElement.scrollWidth` is at most the viewport's width.
- **Oracles.** 062's FR-010 view and its words, 071's FR-005 and FR-008 view, the fixtures
  above and the words of these scenarios. No expected value comes from page code.

### User Story 1 - Start shows the session kind and the setup checklist (Priority: P1)

As the observer at dusk, I open Start, say what is at the focuser tonight, and see the
night's steps in order, the next one open, each with what it needs.

**Why this priority**: Start is the page the owner asked the night to begin on; every
other story hangs on it.

**Independent Test**: `crates/finder/web/src/components/StartPage.test.tsx`, new, with
US17's shared rig and fixtures `crates/finder/web/src/test/frame.ts`, under `npm test`. Start
in a browser is US20's (US20-S4), with the bar it is reached by. The rig and the checklist's
reader are US17's (cut by the probe's measure of 2026-12-03).

**Acceptance Scenarios**:

1. **Given** the page rig at `/start` with the paired session and N, **When** a committed
   test renders it, **Then** it asserts the heading `Start` (level 1); the group `Session
   kind` with the buttons `Visual session` and `Imaging session`, each `aria-pressed` false,
   holding `An eyepiece at the focuser` and `The imaging camera at the focuser`; the text
   `Choose what is at the focuser tonight.`; no region `Setup checklist`; the navigation
   `Start's foot` holding the link `Tools` with `href` `/tools` and no link `Observe` or
   `Image`; and in `main` no element with the role `status` or `alert`.
2. **Given** the page rig at `/start` with the paired session and V, **When** a committed
   test renders it, **Then** it asserts `Visual session` pressed and `Imaging session` not;
   within the region `Setup checklist` the text `2 of 5 done` and the regions `Equipment &
   site`, `Focus the finder camera`, `First solve`, `Improve GoTo` and `Line up` in that
   order, each holding one button of its own name with `aria-expanded`, the five headers'
   texts showing ① to ⑤ and the state words `Done`, `Done`, `Next`, `Not done` and
   `Skipped`; of the five headers only `First solve`'s expanded, its region's text holding
   `No push-to; no GoTo.`; and after the checklist the navigation `Start's foot` holding the
   link `Observe` with `href` `/` and the link `Tools`.
3. **Given** the page rig at `/start` with the paired session and V, **When** a committed
   test opens the card `Equipment & site`, then `Focus the finder camera`, then presses
   `Focus the finder camera`'s button again, **Then** it asserts that after the first press
   `Equipment & site` is the only expanded card and its region's text holds `Kept from 13
   Jan`, and `First solve`'s region's text no longer holds `No push-to; no GoTo.`; after the
   second, `Focus the finder camera` the only one, its text holding `Good enough · focus
   anyway?`; after the third, no card expanded.
4. **Given** the page rig at `/start` with the unpaired session and I, and a second render
   with the paired session and I, **When** a committed test renders each, **Then** it asserts
   in the first `Imaging session` pressed; regions `Equipment & site`,
   `Focus the finder camera`, `First solve`, `Improve GoTo`, `Focus the imaging camera`,
   `Line up` and `Darks & flats` in order, numbered ① to ⑦, the last showing `optional`;
   `Equipment & site` expanded with state word `Next`, its text holding `Not paired · pair it
   in Settings`; `Focus the imaging camera`'s state word `Done`; the text `2 of 6 done`; and
   the navigation `Start's foot` holding no link `Image` and no link `Tools`; and in the
   second, `Start's foot` holding the link `Image` with `href` `/imaging` and the link `Tools`.
5. **Given** the page rig at `/start` with the paired session, N, and the stub answering
   `PUT /api/setup/kind` with V and then with 409 `{"error":"the kind could not be saved"}`,
   **When** a committed test presses `Visual session`, then `Visual session` again, then
   `Imaging session`, **Then** it asserts that the first press sends `PUT /api/setup/kind`
   `{"kind":"visual"}` and reads again, after which `Visual session` is pressed and `First
   solve` expanded; that the second sends nothing; and that the third sends `{"kind":
   "imaging"}` and shows the alert `the kind could not be saved` within the group `Session
   kind`, with no read after it.

### User Story 2 - One page bar on every page (Priority: P1)

As the observer, I move between Start, Observe and Image with one tap from any page, with my
thumb on a phone and in the top bar on a laptop, and see how far the checklist has come.

**Why this priority**: Without the bar Start is a page one types the path of.

**Independent Test**: `crates/finder/web/src/components/PageBar.test.tsx`, new, and the edited
`crates/finder/web/src/components/ImagingPage.test.tsx` cases under `npm test`; the edited
`crates/finder/web/e2e/imaging.spec.ts:54` under `CI=1 npm run e2e`. The bar's placement is
asserted in a browser by US19 (cut by the probe's measure of 2026-12-03).

**Acceptance Scenarios**:

1. **Given** the page rig at `/start` with the paired session and V, and a second render with
   the paired session and I, **When** a committed test renders each and waits for the
   session's first read, **Then** it asserts that the banner holds the navigation `Pages`
   with, for V, the links `Start` (`href` `/start`, `aria-current` `page`) and `Observe`
   (`href` `/`) in that order and no other link, and for I the links `Start`, `Observe` and
   `Image` (`href` `/imaging`) in that order and no other; that `Start` shows `2/5` and is
   described as `Visual session · 2 of 5 done` with V, and shows `2/6` described as `Imaging
   session · 2 of 6 done` with I; that the link `Finder home` has `href` `/start`; and that
   the banner holds no link `Imaging`.
2. **Given** the page rig at `/` with the unpaired session and N, **When** a committed test
   renders it and waits for the session's first read, **Then** it asserts the path `/start`
   and that the navigation `Pages` holds the link `Start` alone, with `aria-current` `page`,
   no description and no badge.
3. **Given** the page rig at `/start` with the paired session and I, **When** a committed
   test presses, within the navigation `Pages`, `Image`, then `Start`, then the banner's
   `Finder home`, then `Pages`' `Observe`, **Then** it asserts
   after each the path `/imaging`, `/start`, `/start` and `/`, each by `history.pushState`;
   the heading `Imaging`, then `Start`, then `Start`; and that on `/imaging` the link `Image`
   alone is current, on `/start` `Start` alone and on `/` `Observe` alone.
4. **Given** the page rig at `/tools` with the paired session and V, and a second render at
   `/imaging` with the paired session and V, **When** a committed test renders each and waits
   for the session's first read, **Then** it asserts the heading `Tools` in the first and
   `Imaging` in the second (Image opens in a visual session, unlisted), and in each that no
   link of the navigation `Pages` has `aria-current`.
5. **Given** `crates/finder/web/src/components/ImagingPage.test.tsx`'s `serveApp` sessions,
   each gaining `"session_kind":"imaging"` (owner approvals 1 and 6): the site and a scope
   node at `/imaging`, the site alone at `/`, and the site and a scope node at `/`,
   **When** the edited tests of
   `crates/finder/web/src/components/ImagingPage.test.tsx:134-166` run, **Then** they assert
   the banner's link `Image` current after `Start`, the heading `Imaging` and `Back to console`
   returning to `/`; the link `Start` and no link `Image` without a scope node; and that
   pressing `Image` opens `/imaging`; and the edited
   `crates/finder/web/e2e/imaging.spec.ts:54` asserts the banner's link `Image` (exact) is
   current after a frame is taken, on the simulate console's imaging kind.

### User Story 3 - Skip, keep and redo from Start (Priority: P1)

As the observer, I skip a step I do not need tonight, and keep or redo a result from an
earlier night.

**Why this priority**: 062 gives these to MCP and the API; without them on the page the
checklist only reads.

**Independent Test**: `crates/finder/web/src/components/StartActions.test.tsx`, new, under
`npm test`. The switch, the resets and Start in a browser are US20's (cut by the re-estimate
of 2026-12-03).

**Acceptance Scenarios**:

1. **Given** the page rig at `/start` with the paired session and V, **When** a committed
   test opens `Improve GoTo` and presses `Skip`, then opens `Line up` and presses `Undo skip`,
   **Then** it asserts that `Skip` is described as `GoTos land a few degrees off before they
   correct.`; that the presses send `POST /api/setup/steps/improve_goto` `{"action":"skip"}`
   and `POST /api/setup/steps/line_up` `{"action":"unskip"}`, each followed by a read again;
   and that `Line up` holds no `Skip` and `Improve GoTo` no `Undo skip`.
2. **Given** the page rig at `/start` with the paired session and V, and a second render with
   V whose `equipment` is `{"id":"equipment","state":"not_done","reason":"Set the site again
   on Start","unavailable":"Set the site again on Start","missing":["site"],"kept":{"what":
   "site","from":1768305600}}` and the stub answering its writes with 409
   `{"error":"only tonight's result closes equipment now"}`, **When** a committed test opens
   `Equipment & site` and presses `Redo` in the first, and `Keep` in the second, **Then** it
   asserts `POST /api/setup/steps/equipment` `{"action":"redo"}` followed by a read again, no
   `Keep` in the first and no `Redo` in the second; then `{"action":"keep"}` and the alert
   `only tonight's result closes equipment now` within the region `Equipment & site`, with no
   read after it.

### User Story 4 - The equipment card holds the site (Priority: P1)

As the observer, I set the site and choose push-to only on the first card.

**Why this priority**: The site is the first thing a night needs.

**Independent Test**: `crates/finder/web/src/components/StartCards.test.tsx`, new, under
`npm test`; `crates/finder/web/src/components/SetupPage.test.tsx`'s site cases, unchanged.
The first-solve card is US21's (cut by the re-estimate of 2026-12-03).

**Acceptance Scenarios**:

1. **Given** the page rig at `/start` with the paired session and I, **When** a committed test
   reads the open card `Equipment & site`, types `41` in `Latitude` and presses `Save site`,
   **Then** it asserts within the region the list `Covers off`, `Level the base`, `12 V before
   USB` and `Imaging camera on before INDI starts` in order; the textboxes `Latitude` `40` and
   `Longitude` `-75`; that the press sends `PUT /api/session` `{"site":{"lat_deg":41,
   "lon_deg":-75}}`; and the status `Site saved.` within the region.
2. **Given** the page rig at `/start` with the paired session and V whose `equipment` is
   `{"id":"equipment","state":"not_done","reason":"No mount answers: 12 V before USB, or
   choose push-to only","unavailable":"No mount answers: 12 V before USB, or choose push-to
   only","missing":["mount"]}` and `next` `equipment`, and a second render with V less its
   `improve_goto` step and `first_solve` with `"note":"Push-to only"`, **When** a committed
   test presses `Push-to only` in the first and `I have a mount` in the second (each in the
   open `Equipment & site`), **Then** it asserts `POST /api/setup/steps/equipment`
   `{"action":"push_to_only"}` and `{"action":"with_mount"}`, each followed by a read again;
   that the second render's checklist numbers `Line up` ④; and that V's own open card holds
   neither button.
3. **Given** `SetupPage` rendered as `crates/finder/web/src/components/SetupPage.test.tsx:10-14`
   renders it, **When** its site cases (`crates/finder/web/src/components/SetupPage.test.tsx:47-106`)
   run unchanged after the site form moves into its own component, **Then** they pass: the
   form keeps its fields, buttons, messages and saves on Setup.

### User Story 5 - The focus, GoTo, line-up and calibration cards hold today's tools (Priority: P2)

As the observer, I focus the finder camera, run the second sync, line up and take darks and
flats from the step's own card, with the same controls as today.

**Why this priority**: Each tool works from Tools, Setup and Image today; the cards gather
them where the checklist asks for them.

**Independent Test**: `crates/finder/web/src/components/StartTools.test.tsx`, new, under
`npm test` (US4's `StartCards.test.tsx` is an earlier story's test file and is not written).

**Acceptance Scenarios**:

1. **Given** the page rig at `/start` with the paired session and V, **When** a committed test
   opens `Focus the finder camera`, then `Improve GoTo`, then `Line up`, **Then** it asserts in
   the first the button `Start the finder camera's focus aid` and no select `Camera` and no
   heading `Focus a camera`; in the second the region `Mount and pointing model` with the
   button `Second sync`; in the third the region `Aim point`; each inside its card's region.
2. **Given** the page rig at `/start` with the paired session, I, and `/api/imaging` the ready
   imaging view, **When** a committed test opens `Focus the imaging camera`, then `Line up`,
   then `Darks & flats`, **Then** it asserts in the first the region `Focus` and the region
   `Track` holding the switch `Track` checked (the paired session tracks); in the second the
   region `Align the finder camera` with the button `Start aligning`; in the third the region
   `Calibration`; and no select `Camera` in the document.
3. **Given** the page rig at `/start` with the paired session, I, and `/api/imaging` the bare
   imaging view, **When** a committed test opens `Focus the imaging camera` and then `Darks &
   flats`, **Then** it asserts `The imaging camera's focus aid shows here once the imaging
   camera is ready.` in the first and `The darks and flats show here once the imaging camera
   is ready.` in the second.
4. **Given** the page rig at `/start` with the paired session and V, and a second render with
   I, **When** a committed test renders the first, opens `Line up` and waits 3 s, and renders
   the second and waits 3 s, **Then** it asserts in the first no request to `/api/imaging`
   and one `EventSource` constructed in all (App's, `/api/live`); and in the second at least
   one request to `/api/imaging` within the 3 s.
5. **Given** `FocusTool` with no `camera`, **When**
   `crates/finder/web/src/components/FocusTool.test.tsx` and
   `crates/finder/web/src/components/FocusToolPage.test.tsx` run unchanged, **Then** they pass:
   the Tools page's block keeps its heading, its select and both cameras.

### User Story 6 - The status bar (Priority: P1)

As the observer, I see on every page whether each part of the rig is up, worth a look or
down, by shape at night.

**Why this priority**: The owner's equipment status bar; 071 built its readings for it. The
Status panel behind it is US12's.

**Independent Test**: `crates/finder/web/src/components/StatusBar.test.tsx`, new, under
`npm test`; `crates/finder/web/e2e/frame-status.spec.ts` and
`crates/finder/web/e2e/observe-phone.spec.ts`, new, under `CI=1 npm run e2e`. The
status read is US22's (cut by the re-estimate of 2026-12-03). The phone's card and
`Layers` (FR-048, FR-049) pay for the status bar's 2rem on the owner's phone (§ Clarifications,
2026-12-04).

**Acceptance Scenarios**:

1. **Given** the page rig at `/` with the paired session, V and the status S, **When** a
   committed test renders it and waits for the first status read, **Then** it asserts the
   banner's button `Status: 6 up · 1 to look at · 1 down`,
   holding in order items whose `data-state` and text are `up` `Scope node`, `up` `Mount`,
   `look` `Finder camera` with `setting out of range`, `down` `Imaging camera` with `not
   found` and `up` `MCP`, then the item `up` `3 up`; and no item `Console`.
2. **Given** the page rig at `/` with the paired session, V and S with every group and row
   `up` and no `short`, and a second render of that status with its `Console` group `look`
   and `short` `site not set`, **When** a committed test renders each, **Then** it asserts in
   the first the items `Scope node`, `Mount`, `Finder camera`, `Imaging camera` and `MCP`,
   then `All up`, and no item ending ` up` but that one; and in the second the five `up`
   items, then the item `look` `Console` with `site not set`, then the item `up` `5 up`.
3. **Given** the setup console with the kind visual, **When** a committed Playwright test opens
   `/` in a 412 by 915 viewport, takes a full-page screenshot, turns night mode on and takes
   another, then opens `/` in a 1440 by 900 viewport, **Then** it asserts at 412 the button
   named by the pattern `^Status: \d+ up · `, inside the banner and below its first 56 px;
   the page fits; red by day and red at night; and at 1440 that the button shows the texts
   `Scope node`, `Mount`, `Finder camera`, `Imaging camera` and `MCP`, and that the page fits.
4. **Given** the setup console with the kind visual in a 390 by 844 viewport, and the test
   routing `GET /api/status` (any query) to T2 and then to T3 with Playwright's `page.route`,
   **When** a committed Playwright test opens `/` with each and waits for the button named
   `Status: 3 up · 1 to look at · 1 down`, then `Status: 2 up · 1 to look at · 2 down`,
   **Then** it asserts with T2 the texts `Finder camera` and `Imaging camera` visible inside
   the button; with T3 three visible items inside it whose `data-state` is `look`, `down` and
   `down`, the texts `Finder camera`, `Imaging camera` and `MCP` hidden and `2 up` visible;
   and with each that the button lies within the viewport's width and is 32 px tall within
   1 px, and that the page fits.
5. **Given** the `default` console with its kind, the site set and the frame
   `jan1_g90_e100ms.jpg` chosen (1280 by 960, the finder camera's 4:3), in a 448 by 838
   viewport (the owner's phone in Chrome), **When** a committed Playwright test opens `/`,
   presses the page bar's `Observe` as `console.spec.ts`'s `open` does, and waits for the text
   `stars matched`, **Then** it asserts, unscrolled: the coordinates card (the region `Taurus`,
   where the frame solves), the image named by the pattern `^Chart of` and the button
   `Layers` fully in the viewport, each
   bottom at or above the top of the navigation `Pages`; `Layers` inside the chart's box
   within 1 px, with `aria-expanded="false"`; no visible text `Field `, `roll ` or `Solved in`
   and the visible texts `stars matched` and `RMS`; the group `Show on the chart` hidden; and
   that the page fits.
6. **Given** the same console, frame and 448 by 838 viewport, **When** the test presses
   `Layers`, then the chip `Centroids`, then presses Escape, then turns night mode on and
   presses `Layers` again, and last opens the same frame at 1440 by 900, **Then** it asserts
   after the first press `aria-expanded="true"`, the group `Show on the chart` visible, inside
   the chart's box within 1 px and above the top of `Pages`, holding the visible heading
   `Show on the chart` and its layers' buttons each at least 44 px tall and as wide as the
   group's widest within 1 px, and the chart's top and bottom unchanged within 1 px; after the
   chip press its `aria-pressed` the opposite of before; after Escape
   the group hidden and `aria-expanded="false"`; at night with the chips open, a screenshot
   with no off-red pixel (`offRed` 0); and at 1440 no button `Layers`, the group visible, and the texts `Field `
   and `Solved in` visible in the card.

### User Story 7 - Settings at `/settings` (Priority: P1)

As the observer, I find the console's settings on Settings, so named in the top bar and on
the page.

**Why this priority**: Setup's name goes; its settings stay one press away. Cut from the old
US7 by review round 6's measure of owner approval 2's renames (2026-12-03): replacing the old
path is US26's, and until it lands `/setup` still serves the same page.

**Independent Test**: `crates/finder/web/src/components/SettingsPage.test.tsx`, new, and the
renamed tests owner approval 2 gives US7, under `npm test`; its renamed browser tests under
`CI=1 npm run e2e`. The wide pages are US24's (cut by the re-estimate of 2026-12-03).

**Acceptance Scenarios**:

1. **Given** the page rig at `/settings` with the paired session, and a second render there
   with the paired session and V, **When** a committed test renders each and waits for the
   session's first read, **Then** it asserts in each the heading `Settings` (level 1); the
   banner's link `Settings` with `href` `/settings` and `aria-current` `page`; no link
   `Setup`; the textboxes `Minimum altitude` and `Chart rotation`; the region `Scope node and
   camera`; the links `Tools` and `Back to console`; and no textbox `Latitude`, no region
   `Mount and pointing model` or `Aim point`, and no text `Database range: 10–30°`.
2. **Given** the page rig at `/` with the paired session and V, **When** a committed test
   waits for the session's first read, presses the banner's `Settings`, then Settings' `Back
   to console`, **Then** it asserts the path `/settings` and the heading `Settings`, then the
   path `/` and the heading `Chart a frame`, each change by `history.pushState`, and the path
   never `/setup`.
3. **Given** the tests owner approval 2 renames in US7, **When** they run with their renames,
   **Then** they pass, and so do the tests it renames in US26, unrenamed, on `/setup`.

### User Story 8 - The design notes and the glossary name the frame (Priority: P3)

As a later contributor, I read in `DESIGN.md` and the design file how the frame is built, and
in the glossary where chart rotation is set.

**Why this priority**: The pages work without the words; the design system must say what was
built. The nine sections that place a moved part are US25's (cut by the re-estimate of
2026-12-03).

**Independent Test**: `crates/finder/web/src/frameWords.test.ts`, new, under `npm test`.

**Acceptance Scenarios**:

1. **Given** `DESIGN.md`, `.impeccable/design.json` and `GLOSSARY.md`, **When** a committed
   test reads them, **Then** it asserts that `DESIGN.md`'s lines hold `### Start page — built`,
   `### Page bar — built`, `### Status bar and panel — built` and `### Settings page — built`
   once each and no `### Setup page — built`; that its text, white space joined, holds
   `Breakpoints in use: 40rem`, `80rem (the page bar moves into the top bar)`, `the
   exception to the 44px rule` and `the site chip while no session kind is set` once and
   `with the site set on Start`, and no `the Setup link` and no `available in Setup`; that the
   design file's components hold `Start Page`, `Page Bar`, `Status Bar` and `Settings Page`
   once each and no `Setup Page`, and its `Top Bar` entry's description `site chip while no
   session kind is set`; and that the glossary's
   **Chart rotation** entry holds `set in Settings` and no `set in Setup`.

### User Story 9 - The typed pages open once a kind is set (Priority: P1)

As the observer, I open the console and see Start until I say what is at the focuser; then
Observe and Image join the page bar and their paths open them where they always did.

**Why this priority**: The owner's D1: today's console view is no part of the night until a
kind is chosen.

**Independent Test**: `crates/finder/web/src/components/PagePaths.test.tsx`, new, and the
edited tests of owner approval 6 from US9, under `npm test`; every browser test on its
console's kind (US17's projects, owner approval 3) under `CI=1 npm run e2e`. Start's body
before the first read, a kind chosen at a typed path and the frame picker are US18's (cut by
the probe's measure of 2026-12-03).

**Acceptance Scenarios**:

1. **Given** the page rig with the unpaired session and N, rendered in turn at `/`, at
   `/imaging?from=old#here`, at `/elsewhere` and at `/tools`, **When** a committed test
   renders each and waits for the session's first read, **Then** it asserts for the first
   three `history.replaceState` called with `/start`, `/start?from=old#here` and `/start`, no
   `pushState`, the path `/start` and the heading `Start` (level 1); and at `/tools` the path
   `/tools` and the heading `Tools` (level 1).
2. **Given** the page rig at `/`, at `/imaging` and at `/elsewhere` with the paired session
   and V, and again with the paired session and I, **When** a committed test renders each and
   waits for the session's first read, **Then** it asserts at `/` the path `/` and the heading
   `Chart a frame`, at `/imaging` the path `/imaging` and the heading `Imaging`, and at
   `/elsewhere` the path `/elsewhere` and the heading `Chart a frame`, in both kinds, with no
   `replaceState`.
3. **Given** the tests named by owner approval 6 from US9 with their edits, and every browser test of
   the projects `default`, `session` and `simulate` on its console's imaging kind, **When**
   `npm test` and `CI=1 npm run e2e` run, **Then** they pass, the files approval 6 leaves
   unchanged among them.

### User Story 10 - Setup's evening sections live on Start alone (Priority: P1)

As the observer, I set the site and read the field warning on the night's step on Start,
and find neither on the settings page (the model and the aim tap leave it in US23).

**Why this priority**: D1: the night is set up on Start; a second copy on the settings page
is the old workflow. US23 moves the model and the aim tap the same way (cut by the
re-estimate of 2026-12-03).

**Independent Test**: `crates/finder/web/src/components/SettingsSections.test.tsx`, new, and the
edited tests of owner approval 7, under `npm test`; the edited browser tests of owner
approval 7 under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** `SetupPage` rendered as `crates/finder/web/src/components/SetupPage.test.tsx:10-14`
   renders it, with `EventSource` stubbed as the page rig stubs it, with the paired session,
   and again with it plus `"session_kind":"visual"`, **When** a committed test renders each,
   **Then** it asserts in each no textbox `Latitude` or `Longitude`, no button `Save site`,
   and no text beginning `Camera field` or `Database range`; and the regions `Minimum
   altitude`, `Chart rotation`, `Scope node and camera`, `Imaging camera` and `Recording` in
   that order by document position.
2. **Given** the Vitest tests of owner approval 7 from US10 with their new hosts and positive
   controls, **When** `npm test` runs them, **Then** they pass with every check they had: the
   site's on `SiteSection`, the field's on `FieldWarning`, and the waits on `Minimum altitude`
   `30` where they waited on `Latitude` `40`.
3. **Given** the browser tests of owner approval 7 from US10
   (`crates/finder/web/e2e/session.spec.ts`'s site test and its fields test), **When**
   `CI=1 npm run e2e` runs them, **Then** they pass: the site saved and read on Start's
   `Equipment & site`, and Settings' own fields read where the site's were.

### User Story 11 - The site chip leaves the top bar once a kind is set (Priority: P2)

As the observer, I find the site chip in the top bar until I say what is at the focuser, and
then the site where I set it, on Start's first card, the top bar keeping to the pages and the
controls.

**Why this priority**: D9, with the owner's answer for no kind (2026-12-03); the top bar
needs its room on a phone (decision 3).

**Independent Test**: `crates/finder/web/src/components/SiteOnStart.test.tsx`, new, and the
edited tests of owner approval 8, under `npm test`; the edited
`crates/finder/web/e2e/session.spec.ts` under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the page rig at `/` with the paired session and V, and at `/start` with the
   paired session and I, **When** a committed test renders each and waits for the session's
   first read, **Then** it asserts in each that the banner holds the buttons `Frames` and
   `Choose target`, no button whose name begins `Site` and no element named `Set your site`.
2. **Given** the page rig with the unpaired session and N, rendered in turn at `/start` and at
   `/tools`, and a third render at `/start` with the unpaired session, its `site` null, and N,
   **When** a committed test renders each, reads the banner at once and again after the
   session's first read, **Then** it asserts at once, in each, no button in the banner whose
   name begins `Site` and none named `Set your site`; and after the read the banner's button
   `Site 40.0° N` in the first two and the banner's button `Set your site` in the third.
3. **Given** the page rig at `/tools` with the unpaired session and N, the stub answering
   `PUT /api/setup/kind` with V, **When** a committed test waits for the session's first
   read, presses the banner's `Site 40.0° N`, then `Visual session`, **Then** it asserts after
   the first press the path `/start` by `history.pushState`, the heading `Start` and the text
   `Choose what is at the focuser tonight.`; and after the second a `GET /api/session` after
   the `PUT`'s answer and no button in the banner whose name begins `Site`.
4. **Given** the page rig at `/` with the paired session, its `site` null and its `guidance`
   `{"class":"no_site"}`, and V, **When** a committed test waits for the session's first read
   and presses the guidance's link `Set your site`, **Then** it asserts the link's `href`
   `/start`, the guidance's text holding `Set your site on Start.`, the path `/start` by
   `history.pushState` and the heading `Start`.
5. **Given** the page rig at `/` with the unpaired session, its `site` null, and V,
   `finder.frame` stored as `"orion2.jpg"`, and the stub answering `/api/solve` with `ORION2`
   and `/api/similar` with `SIMILAR_M42` of `crates/finder/web/src/test/fixtures.ts`, **When**
   a committed test waits for the next targets' button `Set your site` and presses it,
   **Then** it asserts the path `/start` by `history.pushState` and the heading `Start`.
6. **Given** the tests named by owner approval 8 with their edits, and
   `crates/finder/web/src/useSession.test.ts`'s two site cases unedited, **When** they run,
   **Then** they pass, the two site cases reading the chip `Site 40.0° N` and `Site 51.0° N`
   with no kind.

### User Story 12 - The Status panel (Priority: P2)

As the observer, I open the Status panel from the status bar or from the first card and read
every part's reading.

**Why this priority**: The bar says that a part needs a look; the panel says what. Split from
US6 to keep each story under the line.

**Independent Test**: `crates/finder/web/src/components/StatusPanel.test.tsx`, new, under
`npm test`; `crates/finder/web/e2e/frame-panel.spec.ts`, new, under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the page rig at `/start` with the paired session, V and S, with fake timers,
   **When** a committed test presses the status bar's button, advances 3 s, presses the
   dialog's `Close`, then opens `Equipment & site`, presses its `Open Status` and presses
   Escape, **Then** it asserts the button's `aria-haspopup` `dialog`; the dialog `Status`,
   not modal (the top bar's controls stay outside it), holding `6 up · 1 to look at · 1 down ·
   0 s ago` and after 3 s `· 3 s ago`; under its title the headings `Scope node`, `Mount`,
   `Finder camera`, `Imaging camera`, `MCP` and `Console` in that order; under `Finder
   camera` the image `Look at this`, the text `Finder camera · ZWO ASI120MM Mini` and `Live ·
   31 stars · a setting outside its range, sent as automatic`; under `Imaging camera` the
   image `Down` and `Not found`; under `Console` the rows `This device`, `Site` and `Console`
   with the image `Up` each; that `Close` and Escape each close it; and that `Equipment &
   site`'s `Open Status` opens the same dialog.
2. **Given** the setup console with the kind visual, **When** a committed Playwright test opens
   `/` in a 412 by 915 viewport, presses the status bar's button, takes a full-page
   screenshot, turns night mode on and takes another, then presses Escape, **Then** it asserts
   the dialog `Status` with the headings `Scope node`, `Mount`, `Finder camera`, `Imaging
   camera`, `MCP` and `Console` in order, its bottom at or above the navigation `Pages`' top;
   that the page fits; red by day and red at night with the panel open; and no dialog
   `Status` after Escape.

### User Story 13 - A fresh tab opens Start until tonight's solving evidence is in (Priority: P1)

As the observer, each night a fresh tab on any device opens Start until the finder camera
has solved steadily for 30 s tonight, and then opens the page I asked for.

**Why this priority**: The owner's answers of 2026-12-03: every night, not only the first,
begins on Start, and the console's own record of tonight decides, so every device agrees.
Split from US9, which would pass the line with it, and placed after US2, whose page bar the
browser tests on consoles that never solve live use to open Observe; it reads US14's
`solving_at`. The probe of 2026-12-03 measured it at 91 % of the line: the five `SESSION`
readers' checklist answers moved to US18, before the rule needs them.

**Independent Test**: `crates/finder/web/src/components/FreshTab.test.tsx`, new, and the
Vitest edits of owner approval 6 from US13, under `npm test`;
`crates/finder/web/e2e/frame-fresh.spec.ts`, new, and the edited browser tests of owner
approval 6 from US13, under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the page rig with the unpaired session and V₀, rendered in turn at `/`, at
   `/imaging?from=old#here` and at `/elsewhere`, and again with the unpaired session and I₀,
   **When** a committed test renders each and waits for the reads, **Then** it asserts in
   each `history.replaceState` called with `/start`, `/start?from=old#here` and `/start` in
   turn, no `pushState`, the path `/start`, the heading `Start` (level 1) and the navigation
   `Pages` holding the link `Observe`.
2. **Given** the page rig at `/` with the unpaired session plus `field`
   `{"fov_deg":null,"db_min_fov_deg":10,"db_max_fov_deg":30,"unsolved_s":40}` (finder camera
   frames arriving, none solved) and V₀, and a second render at `/` with the paired session
   (its `field.fov_deg` 11.9997) and V₀, **When** a committed test renders each and waits for
   the reads, **Then** it asserts in each `history.replaceState` called with `/start`, the
   path `/start` and the heading `Start` (level 1), and no heading `Chart a frame`.
3. **Given** the page rig at `/` with the unpaired session and fake timers, the stub
   answering the first `GET /api/setup` with V₀ and every later one with V, **When** a
   committed test waits for the first reads, advances 5 s, presses `Pages`' `Observe`, then
   sets the location to `/start` and dispatches `popstate`, then sets it to `/` and dispatches
   `popstate`, **Then** it asserts after the 5 s a second `GET /api/setup` answered and still
   the path `/start` and the heading `Start`; after the press the path `/` by
   `history.pushState` and the heading `Chart a frame`; and after the two `popstate`s the
   heading `Start`, then the heading `Chart a frame`.
4. **Given** the page rig at `/` with the unpaired session and V, and at `/imaging` with the
   unpaired session and I, and a third render at `/` with fake timers, the unpaired session
   and the stub answering the first `GET /api/setup` with V and every later one with V₀
   (tonight's evidence gone after the load's choice), **When** a committed test renders each
   and waits for the reads, and in the third advances 5 s more, **Then** it asserts the path
   `/` and the heading `Chart a frame`, then the path `/imaging` and the heading `Imaging`;
   in the third the path `/` and the heading `Chart a frame` after the 5 s (no later answer
   moves the page shown); and no `replaceState` in any.
5. **Given** the page rig at `/` with the unpaired session and V, the stub answering every
   `GET /api/setup` after the page's first unmount with V₀ (tonight's evidence gone, as after
   *Start setup again*, 062 FR-023), **When** a committed test waits for the reads, presses
   `Pages`' `Observe`, unmounts the page, sets the path to `/` with `history.replaceState`,
   renders `<App />` again (a reload or a fresh tab) and waits for its reads, **Then** it
   asserts after the first reads and after the press the path `/` and the heading `Chart a
   frame`; and after the second render the path `/start` and the heading `Start`,
   `replaceState` called with `/start` once in all.
6. **Given** the page rig with fake timers: at `/tools`, the stub answering the first
   `GET /api/session` and the first `GET /api/setup` each with a `500` `{"error":"down"}` and
   the later ones with the unpaired session and V₀; a second render at `/` with the unpaired
   session given `"session_kind":"visual"`, the first `GET /api/setup` answering a `500`
   `{"error":"down"}` and the later ones V (a late first good answer); and a third at `/`
   with that session and every `GET /api/setup` answering a `500` `{"error":"down"}` (a
   checklist that never answers well), **When** a committed test renders the first, presses
   `Back to console` before any good read and advances 5 s, then renders the second and the
   third, reading each at once, after the session's first read and after advancing 5 s, and
   the third again after 10 s more, **Then** it asserts in the first after the press the
   path `/` by `history.pushState`, and after the 5 s the path `/`, the heading `Chart a
   frame` and no group `Session kind`; in the second at once and after the session's first
   read the path `/`, the heading `Start` and no heading `Chart a frame`, and after the 5 s
   the path `/` and the heading `Chart a frame`; in the third at each read the path `/`, the
   heading `Start` and no heading `Chart a frame`; and no `replaceState` in any render.
7. **Given** the edited `crates/finder/web/e2e/live-off.spec.ts` on the `default` console (the
   imaging kind, no scope node, so no live solve), **When** `CI=1 npm run e2e` runs it,
   **Then** it asserts after `page.goto("/")` the URL's path `/start` and the heading `Start`
   (level 1); after a press of `Pages`' `Observe` (exact) the path `/` and the heading `Chart
   a frame` (exact); `GET /api/session` with no `node` and `GET /api/setup` with no
   `solving_at`; and no request to `/api/live` throughout.
8. **Given** the setup console with the kind visual set by `setKind` (which waits for
   `solving_at`), **When** a committed Playwright test opens `/` and then `/imaging`, each
   in a new page, **Then** it asserts the path `/`, `Pages`' link `Observe` with
   `aria-current` `page` and no heading `Start`; then the path `/imaging`, the heading
   `Imaging` and no heading `Start`.
9. **Given** the browser tests owner approval 6 edits from US13, every browser test of the
   `simulate` project after its kind setup's wait for `solving_at`, and the Vitest tests
   whose stubs approval 6 gives V or I (in US9, and in US18 for the five that read
   `SESSION`), **When** `npm test` and `CI=1 npm run e2e`
   run, **Then** they pass, `crates/finder/web/e2e/night-picture.spec.ts` among them
   unedited.

### User Story 14 - The checklist says when tonight's live solving began to count (Priority: P1)

As the observer, and as the page that decides what a fresh tab opens, I read from the
console when tonight's solving evidence came, kept for the night and the same on every
device, even when nothing was reading the checklist at the time.

**Why this priority**: FR-042 reads it (the owner's answer 5 of 2026-12-03, § Clarifications);
the first of 063's two server stories, first in the chain so that every page story's fixtures
and the browser setups can rely on it. The record at the solve, with no read, is US16's (cut by
the probe's measure of 2026-12-03).

**Independent Test**: `crates/finder/tests/console/setup_solving.rs`, new, under
`cargo nextest run --workspace --all-targets --all-features --locked`.

**Acceptance Scenarios**:

1. **Given** a simulated console (`crates/finder/tests/console/setup_kind.rs:30-48`'s
   `sim_console`, its tokio clock paused) whose frames the test stops as its first request
   (`POST /api/sim/frames` `{"running":false}`, as
   `crates/finder/tests/mcp/setup_tools.rs:220-222` does, so no frame solves before the
   test starts them), then sets the site 40° N 75° W and the visual kind, **When** a
   committed test reads `GET /api/session` and notes its `time`, starts the frames, and then
   reads `GET /api/setup`, then `GET /api/session`, and calls the MCP tool `setup_status`
   once a second until a read holds `solving_at`, within 120 s, and twice more, then, the
   frames still running, sends `POST /api/setup/reset` `{"what":"setup"}` and reads
   `GET /api/setup` once a second until a read holds `solving_at` again, within 120 s,
   **Then** it asserts no `pointing` in the noted session read; no `solving_at` in any
   answer read less than 30 s after the noted `time`; once the route's answer holds it, a
   number at least 30 s after the noted `time` and at most the `time` of the
   `GET /api/session` read right after that answer, `setup_status`'s `structuredContent`
   holding the same, and both unchanged at the later reads; and `session.json`'s
   `setup.times.solving` equal to it; the reset's answer with no
   `solving_at` and the step `finder_focus` `not_done`; and the first later answer that holds
   it with `solving_at` equal to `session.json`'s `setup.again_at` plus 30 (the run that
   began before the reset counts 30 s after it), the step `finder_focus` `done` with the note
   `Good enough · focus anyway?`, and `setup.times.solving` equal to it.
2. **Given** a simulated console with no kind, and a second with the visual kind set whose
   simulator's finder focus error is 100 from the start, **When** a committed test lets the
   first solve live for 40 s and the second take frames for 40 s, then reads
   `GET /api/setup` and `GET /api/session` on each, **Then** it asserts on the first
   `needs_kind` true, no `solving_at` and no `setup` key in `session.json`; and on the second
   no `solving_at` while `GET /api/session` holds `field` with `fov_deg` null.
3. **Given** a console on a fixed clock at `live::START` with the site 40° N 75° W
   (`crates/finder/tests/console/setup_kind.rs:140-147`'s `fixed_console`) and `session.json`
   seeded with the visual kind and `setup.times.solving`, in turn `live::START - 60`,
   `live::START - 86400`, and `live::START - 60` with `again_at` `live::START - 30`, **When**
   a committed test reads `GET /api/setup` on each, and on the first sends
   `POST /api/setup/reset` `{"what":"setup"}`, **Then** it asserts `solving_at`
   `live::START - 60` on the first; none on the second (last night's) and the third (before
   the last *Start setup again*); and none in the reset's answer.
4. **Given** `crates/finder/README.md`, **When** a committed test reads its `## Setup
   checklist` section with its whitespace collapsed, as
   `crates/finder/tests/console/setup_switch.rs:337-363`
   (`readme_names_every_setup_route_with_its_contract`) reads it, **Then** it asserts the
   section holds, after the sentence beginning `` `GET /api/setup` answers the setup
   checklist ``, the sentence `` Its `solving_at` is when tonight's first 30 s of steady live
   solves ended, counted from the run's start or from tonight's start (the last solar
   transit, 12 h back without a site, or the last *Start setup again*), whichever is later,
   and is absent with no kind and until then; the console keeps it for the night. ``; and
   every Rust
   test that compares the setup view whole
   (`crates/finder/tests/console/setup_kind.rs:64-138`,
   `crates/finder/tests/mcp/setup_tools.rs:215-277`'s `status_and_overrides_…`,
   `crates/finder/tests/mcp/setup_actions.rs:58-208`'s `acting_tools_…`) or pins its words
   (`crates/finder/tests/mcp/setup_tools.rs:116-188`'s `read_tools_…`,
   `crates/finder/tests/console/setup_switch.rs:337-363`) passes unchanged.
5. **Given** a simulated console set up as in US14-S1 (its frames stopped as the test's first
   request, then the site 40° N 75° W and the visual kind), **When** a committed test starts
   the frames, reads `GET /api/setup` once a second until it holds `solving_at`, within
   120 s, stops the frames (`POST /api/sim/frames` `{"running":false}`), waits 10 s, sends
   `POST /api/setup/reset` `{"what":"setup"}`, waits 40 s and reads `GET /api/setup` again,
   **Then** it asserts in the reset's answer and in that last read no `solving_at` and the
   step `finder_focus` `not_done`; and `session.json`'s `setup.times.solving` equal to the
   first `solving_at` and before its `setup.again_at` (the run whose frames stopped before
   the reset does not count after it).

### User Story 15 - The design file places every part where it is (Priority: P3)

As the next designer, I read in `.impeccable/design.json` where Stop, the MCP section, the
mount and pointing model, the imaging camera and recording now live.

**Why this priority**: Five entries still place a part on Setup after US10 and US7 moved it
(review round 3); split from US8, which the longest entry would take past the line.

**Independent Test**: `crates/finder/web/src/designFile.test.ts`, new, under `npm test`.

**Acceptance Scenarios**:

1. **Given** `.impeccable/design.json` read as `crates/finder/web/src/test/files.ts`'s
   `readWebFile` reads it, **When** a committed test reads the descriptions of the components
   `Stop`, `Setup MCP Section`, `Mount and Pointing Model`, `Imaging Camera` and `Recording`,
   **Then** it asserts that they hold, in turn, `shared by every page` and `with the site
   set on Start`; `Settings' last section, after Recording`; `` in Start's `Improve GoTo`
   card ``; `on Settings below Scope node and camera`; and `on Settings after Imaging
   camera`; that none of the five holds the word `Setup`, `remains available in Setup`, `after
   Aim point` or `below Mount and pointing model`; and that every other component's
   description is as US8 left it (the components `Start Page`, `Page Bar`, `Status Bar` and
   `Settings Page` once each).

### User Story 16 - The console records tonight's solving evidence as the solves arrive (Priority: P1)

As the observer, I find tonight's solving evidence kept when nothing read the checklist while
the finder camera solved, and never replaced by an older copy.

**Why this priority**: FR-042 reads `solving_at` at a fresh tab's load, and a run that ended
before any read would leave none (FR-045). Cut from US14 by the probe's measure of
2026-12-03 (US14 measured 81.5 % of the line).

**Independent Test**: `crates/finder/tests/console/setup_solving_record.rs`, new, and a
`#[cfg(test)]` test of `keep_solving` in `crates/finder/src/setup.rs`, under
`cargo nextest run --workspace --all-targets --all-features --locked`.

**Acceptance Scenarios**:

1. **Given** a simulated console (`crates/finder/tests/console/finder_focus_hold.rs`'s rig,
   as `crates/finder/tests/console/setup_live.rs:78` builds it) with the visual kind set,
   its frames solving, **When** a committed test reads only `GET /api/session` until its
   `pointing.source` is `live`, waits 40 s more, sets the simulator's finder focus error to
   100 (frames arrive unsolved, so the run of fresh live pointings ends), waits 10 s, reads
   `GET /api/session` and only then `GET /api/setup`, **Then** it asserts the session's
   `pointing.time` at least 5 s before its `time` (no run is going at the read); and in the
   checklist `solving_at` a number, `session.json`'s `setup.times.solving` equal to it, and
   the step `finder_focus` `done` with the note `Good enough · focus anyway?`.

### User Story 17 - The page's test rigs, and the checklist read every 5 s (Priority: P1)

As the next story's builder, I find the page rig with its sessions and checklists, the page's
one reader of the checklist and the shared browser consoles' kind in place, each proven on its
own.

**Why this priority**: Every page story's tests use the rig and the reader, and every browser
test on the shared consoles opens the typed pages on a console that holds a kind (owner
approval 3). Cut from US1 by the probe's measure of 2026-12-03 (US1 measured 116.8 % of the
line), along the probe's own lines: the rig and the shared views first, Start's page second.

**Independent Test**: `crates/finder/web/src/useSetup.test.ts`, new (the reader, US17-S1, and
the rig, US17-S3), with the shared rig and fixtures `crates/finder/web/src/test/frame.ts`, new,
under `npm test`; the setup projects `kind-default`, `kind-session` and `kind-simulate` with
`crates/finder/web/e2e/kind.setup.ts`, new, under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** `useSetup()` rendered by Testing Library's `renderHook` over the page rig's
   stubbed `fetch` and `EventSource` (the rig's `stub`, with no `<App />`), the stub answering
   `/api/setup` first with V, then `{"status":"ok"}`, then a `500` with
   `{"error":"down"}`, then a request that rejects, **When** a committed test renders it with
   fake timers and advances 15 s in 5 s steps while `document.visibilityState` is `visible`,
   then hides the page and advances 10 s more, **Then** it asserts four reads of `/api/setup`
   (at load and at 5, 10 and 15 s) and none while hidden; the hook's checklist as V after
   each; and no uncaught error.
2. **Given** the projects `kind-default`, `kind-session` and `kind-simulate` of
   `crates/finder/web/playwright.config.ts` running `crates/finder/web/e2e/kind.setup.ts`
   (owner approval 3), **When** `CI=1 npm run e2e` runs, **Then** each kind setup's test,
   before any test of the project that depends on it, asserts its console's `GET /api/setup`
   answer with `kind` `imaging` and the step `line_up` not `not_done` (`skipped`, or `done`
   on a console that kept an aim), and, on the `simulate`
   console, `solving_at` a number within 120 s; and every browser test of the projects
   `default`, `session` and `simulate` passes unchanged on its console's imaging kind.
3. **Given** the page rig at `/tools` with the unpaired session and N, the stub answering
   `GET /api/setup` first with a `500` `{"error":"down"}`, then a request that rejects, then
   `{"status":"ok"}`, then V for every later read, `GET /api/session` with the unpaired
   session named as the scenario's own answer (so the rig adds its kind to it), and
   `PUT /api/setup/kind` with I; and a second render at
   `/tools` with the unpaired session and N, the stub answering `PUT /api/setup/kind` with I,
   **When** a committed test waits in each for the heading `Tools` (level 1), then through the
   stubbed `fetch`, in the first, reads `GET /api/session`, `GET /api/health`,
   `GET /api/similar` and `GET /api/elsewhere`, sends `PUT /api/setup/kind`
   `{"kind":"imaging"}` and reads `GET /api/session` again, and in the second reads
   `GET /api/session`, sends the same `PUT` and reads `GET /api/setup` and `GET /api/session`,
   **Then** it asserts in the first the path `/tools`; its first session answer's
   `session_kind` `visual` (V's, the first checklist among the answers to `GET /api/setup`,
   past the error, the rejection and the junk, however many the page has read);
   `/api/health` answering `{"version":"test","database":{"catalog":"fixture","stars":1}}`,
   `/api/similar` `SIMILAR_M42` and `/api/elsewhere` `{"version":"test"}`; the write answered
   `200` with I; and its second session answer's `session_kind` `imaging`; and in the second
   its first session answer with no `session_kind`, the write answered `200` with I, then
   `/api/setup` answering I and the session's `session_kind` `imaging`.

### User Story 18 - A typed path before the first read, a kind chosen there, and a frame picked away from Observe (Priority: P1)

As the observer, I never see today's console view flash before the console says a kind is
set; a kind I choose on Start keeps me on Start; and a frame I pick from another page opens
Observe once a kind is set.

**Why this priority**: The owner's D1 (FR-040, FR-041) and the frame picker's rule (FR-038).
Cut from US9 by the probe's measure of 2026-12-03 (US9 measured 102.3 % of the line).

**Independent Test**: `crates/finder/web/src/components/PageFirstRead.test.tsx`, new, and the
edited tests of owner approval 6 from US18, under `npm test`; the edited
`crates/finder/web/e2e/imaging.spec.ts:37` and `crates/finder/web/e2e/imaging-preview.spec.ts:37`
under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the page rig at `/` with fake timers, the stub answering the first
   `GET /api/session` with a `500` `{"error":"down"}` and the later ones with the unpaired
   session, and the checklist V, **When** a committed test renders it, reads the
   page at once and again once the first read has answered, then advances 5 s, **Then** it
   asserts at once and after the first read the path `/`, the heading `Start` (level 1) and
   the group `Session kind`, after the first read also the alert `down` outside `main`; after
   the 5 s the path `/`, the heading `Chart a frame`, no group `Session kind` and no alert
   `down`; and no `replaceState` throughout.
2. **Given** the page rig at `/start` with fake timers, the unpaired session (no mount, so
   `useSession` reads the session every 5 s, not every 500 ms) and N, the stub answering
   `PUT /api/setup/kind` with V, **When** a committed test waits for the session's first
   read, presses `Visual session`, advances under 5 s until the `PUT` has answered, then sets
   the location to `/` and dispatches `popstate`, **Then** it asserts a `GET /api/session`
   after the `PUT`'s answer and before 5 s have passed since the press; after the press the
   path `/start`, the heading `Start` and `Visual session` pressed; and after the `popstate`
   the path `/` and the heading `Chart a frame`.
3. **Given** the page rig at `/start` with the paired session and V, the stub answering
   `/api/samples` with `[{"name":"orion2.jpg","label":"Orion2"}]` and `/api/solve` with
   `ORION2` of `crates/finder/web/src/test/fixtures.ts`, and a second render with N, **When**
   a committed test presses, in each, the banner's `Frames` and, in the dialog `Choose a
   frame`, `Orion2`, **Then** it asserts in the first the path `/` and the heading `Orion`;
   and in the second the path `/start`, the heading `Start` and no heading `Orion`.
4. **Given** the tests owner approval 6 edits from US18 (the `serve` helpers of
   `crates/finder/web/src/App.calm.test.tsx`, `crates/finder/web/src/App.live.test.tsx`,
   `crates/finder/web/src/App.rotation.test.tsx`, `crates/finder/web/src/App.target.test.tsx`
   and `crates/finder/web/src/components/MountSkyBanner.test.tsx` answering `GET /api/setup`
   with V, and the region `Camera` found with `exact: true` in
   `crates/finder/web/e2e/imaging.spec.ts:37` and `crates/finder/web/e2e/imaging-preview.spec.ts:37`),
   **When** `npm test` and `CI=1 npm run e2e` run, **Then** they pass, the two browser files'
   `openImaging` finding one region `Camera` while Start's body, whose cards `Focus the finder
   camera` and `Focus the imaging camera` hold the word, shows at `/imaging` before the
   session's first read.

### User Story 19 - The frame's heights and widths in a browser (Priority: P1)

As the observer, I find nothing hidden under the page bar on a phone, the bar in the top bar's
row on a laptop, the sheets between the frame's heights, and the frame red at night.

**Why this priority**: The page bar covers a phone's last 3.5rem; without the frame's heights
a sheet or a page's end would hide under it. Cut from US2 by the probe's measure of
2026-12-03 (US2 measured 99.0 % of the line).

**Independent Test**: `crates/finder/web/e2e/frame-pages.spec.ts`, new, on the new Playwright
project `setup` (owner approval 3), under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the setup console with the kind visual set by `setKind`, which waits for
   `GET /api/setup`'s `solving_at` (FR-042, read from US13), **When** a committed Playwright
   test opens `/start` and `/` in a 390 by 844 viewport, and `/start`, `/`, `/imaging` and `/tools`
   in a 412 by 915 one, and on `/start` scrolls to the page's end, **Then** it asserts on each
   page that the navigation `Pages` ends within 1 px of the viewport's bottom and spans its
   width, each of its links at least 44 px tall; the current link `Start` on `/start`,
   `Observe` on `/` and none on `/imaging` and `/tools` (the visual bar lists no `Image`);
   that the page fits; and that the bottom of the link `Tools` in the navigation `Start's
   foot` lies at or above the bar's top.
2. **Given** the setup console with the kind visual, **When** a committed Playwright test
   opens `/start` and `/` in a 1280 by 800 viewport and in a 1440 by 900 one, **Then** it
   asserts that the navigation `Pages` lies inside the banner's first 64 px, left of the
   switch `Night mode: red and black`; and that the page fits.
3. **Given** the setup console with the kind visual in a 412 by 915 viewport, **When** a
   committed Playwright test opens `/`, waits for the session's first read (the heading
   `Chart a frame`), presses `Choose target`, waits for the dialog `Choose a target` and for
   its opening animation to end (each of its `getAnimations()` finished), measures it, then
   closes it, opens `/start`, takes a full-page screenshot, turns night mode on with
   `e2e/frame.ts`'s `enableNight` (as `crates/finder/web/e2e/imaging.spec.ts:26-31` does:
   the switch checked, then `data-theme` `night` on `html`) and takes another, each with
   `animations: "disabled"` (as `crates/finder/web/e2e/imaging.spec.ts:67` takes it), **Then** it
   asserts that the dialog's
   bottom, measured before closing it, lies at or above the navigation `Pages`' top; and that
   `/start` with the bar is red by day and red at night.

### User Story 20 - Switch kind, reset by name, and Start in a browser (Priority: P1)

As the observer, I change what is at the focuser without losing the night, reset by name from
Start's foot, and use Start on a phone by day and at night.

**Why this priority**: 062 gives the switch and the resets to MCP and the API. Cut from US3 by
the re-estimate of 2026-12-03 (US3 would be about 81 % of the line).

**Independent Test**: `crates/finder/web/src/components/StartSwitch.test.tsx`, new, under
`npm test`; `crates/finder/web/e2e/frame-start.spec.ts`, new, on the project `setup`, under
`CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the page rig at `/start` with the paired session and V, the stub answering
   `PUT /api/setup/kind` `{"kind":"imaging"}` with 409 `{"error":"the stack is running: switch
   with stop true to stop it","running":["the stack"]}` and `{"kind":"imaging","stop":true}`
   with I, **When** a committed test presses `Imaging session`, then `Keep visual`, then
   `Imaging session`, then the Escape key, then `Imaging session`, then `Switch to imaging`,
   **Then** it asserts each time the dialog `Switch to an imaging session?`, not modal,
   holding `The stack stops and is saved.` and `Nothing else is cleared: tonight's syncs, the
   target, the focus and the aim point stay.`, with focus on `Keep visual`; that `Keep
   visual` and Escape each close it and send nothing more; and that `Switch to imaging` sends
   `{"kind":"imaging","stop":true}`, closes it and reads again, after which `Imaging session`
   is pressed.
2. **Given** the page rig at `/start` with the paired session and V, and a second render
   with the first session of `crates/finder/web/src/test/fixtures/session-goto-m42.json` (a
   GoTo `slewing`, so the mount may move), **When** a committed test
   presses `More` and then each reset in the first, and `More` in the second, **Then** it
   asserts `More` `aria-expanded` true and, within the navigation `Start's foot`, the buttons
   `Start setup again`, `Forget aim point`, `Reset night's model` and `Reset fixed terms` in
   that order, each described by its
   `clears`; the requests `POST /api/setup/reset` `{"what":"setup"}`, `POST /api/setup/reset`
   `{"what":"aim_point"}`, `POST /api/model/reset` `{"what":"night"}` and
   `POST /api/model/reset` `{"what":"fixed"}`, each followed by a read again and the status
   `Done: <name>.`; and in the second render the last two disabled and the first two not.
3. **Given** the page rig at `/start` with the paired session and V, the stub answering
   `PUT /api/setup/kind` with 409 whose `running` is in turn `["the imaging run"]`, `["the
   focus aid"]`, `["the finder alignment"]` and `["the guider"]`, and a second render with I
   answering `["the stack"]`, **When** a committed test presses the kind not pressed and reads
   the dialog each time, pressing `Keep` between, **Then** it asserts the lines `The imaging
   run stops and its stack is saved.`, `The focus aid stops.`, `The finder alignment stops.`
   and `The guider stops.`, and in the second render the dialog `Switch to a visual session?`
   with `Switch to visual` and `Keep imaging`.
4. **Given** the setup console in a 412 by 915 viewport, day mode, **When** a committed
   Playwright test sends `PUT /api/setup/kind` `{"kind":"visual"}`, opens `/start`, takes a
   full-page screenshot, turns night mode on and takes another, **Then** it asserts the
   heading `Start`; `Visual session` pressed; the regions `Equipment & site`, `Focus the
   finder camera`, `First solve`, `Improve GoTo` and `Line up` in order inside `Setup
   checklist`, each found by its exact name; of their five headers exactly one expanded, the
   one whose state word is `Next`, its step the `next` of `GET /api/setup` read by the test;
   the navigation `Start's foot` holding the links `Observe` and `Tools` (exact names); that
   the page fits by day and by night; and red by day and red at night.

### User Story 21 - The first-solve card holds the finder camera's settings (Priority: P1)

As the observer, on the first solve's card I open Observe to watch it, read the field warning,
see which finder camera settings are mine rather than the recommended ones, and put them back.

**Why this priority**: Settings away from their recommended values are the commonest reason
solves fail (062 FR-025). Cut from US4 by the re-estimate of 2026-12-03 (US4 would be about
86 % of the line).

**Independent Test**: `crates/finder/web/src/components/StartFirstSolve.test.tsx`, new, under
`npm test`.

**Acceptance Scenarios**:

1. **Given** the page rig at `/start` with the paired session and V and the overrides O,
   **When** a committed test reads the open card `First solve` and presses `Use recommended
   exposure`, **Then** it asserts within the region the link `Open Observe to watch it`
   (`href` `/`), the texts `Exposure 1000 ms · yours · recommended 400 ms` and `Detection
   threshold 5 σ · yours · recommended 8 σ`, no text beginning `Gain`, the field warning's
   `Database range: 10–30°`,
   and the buttons `Use recommended exposure` and `Use recommended detection threshold`; that
   the press sends `DELETE /api/overrides/finder_camera.exposure_ms`; and that
   `GET /api/overrides` was read when the card opened and again after the press.
2. **Given** the page rig at `/start` with the paired session, V and overrides whose
   exposure is 1000 with no `auto_now`, the stub answering `/api/overrides` with
   `{"overrides":"none"}` in a second render, **When** a committed test reads the open card
   `First solve` in each, **Then** it asserts `Exposure 1000 ms · yours · recommended
   automatic` in the first, and in the second no text beginning `Exposure` and no uncaught
   error.

### User Story 22 - The status read (Priority: P1)

As the page, I read 071's status every 5 s while visible, with the last round trip and the
device's clock, and keep the last good view.

**Why this priority**: The status bar (US6) and the Status panel (US12) show it. Cut from US6
by the re-estimate of 2026-12-03 (US6 would be about 75 % of the line).

**Independent Test**: `crates/finder/web/src/useStatus.test.ts`, new, under `npm test`.

**Acceptance Scenarios**:

1. **Given** `useStatus()` rendered by `renderHook` with fake timers (`Date` and
   `performance` faked) at 1768530000 s, the stub answering `/api/status` with S after 38 ms
   of fake time, then with `{"status":"ok"}` after 120 ms, then with a `500`, **When** a
   committed test advances fake time 10.2 s and then hides the page for 10 s more, **Then**
   it asserts the requests `/api/status?device_time=1768530000.000`,
   `/api/status?round_trip_ms=38&device_time=1768530005.000` and
   `/api/status?round_trip_ms=38&device_time=1768530010.000` (the second answer is no view,
   so its time is not the round trip), and none while hidden; the view S after each; and no
   uncaught error.

### User Story 23 - The mount and pointing model and the aim tap live on Start alone (Priority: P1)

As the observer, I run the second sync on Start's `Improve GoTo` card and tap the aim point on
its `Line up` card, and find neither on the settings page.

**Why this priority**: D1, as US10. Cut from US10 by the re-estimate of 2026-12-03 (US10 would
be about 88 % of the line), along its sections: the site and the field warning in US10, the
model and the aim tap here.

**Independent Test**: `crates/finder/web/src/components/SettingsModel.test.tsx`, new, and the
edited tests of owner approval 7 from US23, under `npm test`; the edited browser tests of owner
approval 7 from US23 under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** `SetupPage` rendered as `crates/finder/web/src/components/SetupPage.test.tsx:10-14`
   renders it, with `EventSource` stubbed as the page rig stubs it, with the paired session,
   and again with it plus `"session_kind":"visual"`, **When** a committed test renders each,
   **Then** it asserts in each no region `Mount and pointing model` or `Aim point`, and
   `Recording` the next element sibling of the region `Imaging camera`.
2. **Given** the Vitest tests of owner approval 7 from US23 with their new hosts and positive
   controls, **When** `npm test` runs them, **Then** they pass with every check they had: the
   aim tap's on `AimTap` fed by `useLive`, the model's on `MountSection`, `Recording` right
   after `Imaging camera`, and the `/setup` cases' positive control on the textbox `Scope node
   address`.
3. **Given** the browser tests of owner approval 7 from US23
   (`crates/finder/web/e2e/goto.spec.ts`'s one-sync test and
   `crates/finder/web/e2e/simulate.spec.ts`'s aim-tap test), **When** `CI=1 npm run e2e` runs
   them, **Then** they pass: the second sync pressed in `Improve GoTo`, and the aim tap in
   `Line up` of a visual session.

### User Story 24 - Start, Settings and Tools in two columns on a laptop (Priority: P2)

As the observer on a laptop, I see Start, Settings and Tools in two columns, and Settings red
at night.

**Why this priority**: The wide layouts done for real, not a stretched phone page. Cut from US7
by the re-estimate of 2026-12-03 (US7 would be about 92 % of the line).

**Independent Test**: `crates/finder/web/e2e/frame-settings.spec.ts`, new, on the project
`setup`, under `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the setup console with the kind visual, **When** a committed Playwright test opens
   `/settings` in a 412 by 915 viewport by day and by night and in a 1440 by 900 viewport,
   opens `/start` and `/tools` at 1440 by 900, and opens `/setup`, **Then** it asserts on
   Settings the heading `Settings`, no textbox `Latitude` and the region `Scope node and
   camera`; that each page fits; Settings red by day and red at night; at 1440, side by side
   (the second's left edge right of the first's right edge), Settings' regions `Minimum
   altitude` and `Chart rotation`, Start's region `Setup checklist` and link `Tools`, and
   Tools' regions `Align the finder camera` and `Focus a camera`; and that `/setup` ends at
   the URL `/start` with the heading `Start`.

### User Story 25 - The design notes place every moved part where it is (Priority: P3)

As the next designer, I read in `DESIGN.md` where the guidance's site link, the model actions,
the MCP section, the imaging camera, the mount and pointing model, the Settings page, the scope
node, the aim tap and Recording now are.

**Why this priority**: `DESIGN.md` is the design's record. Cut from US8 by the re-estimate of
2026-12-03 (US8 would be about 98 % of the line).

**Independent Test**: `crates/finder/web/src/designPlaces.test.ts`, new, under `npm test`.

**Acceptance Scenarios**:

1. **Given** `DESIGN.md`, **When** a committed test reads it as
   `crates/finder/web/src/test/files.ts`'s `readWebFile` reads it, **Then** it asserts that
   its text, white space joined, holds FR-047's nine placings, `` links to `/start` ``, `the
   model actions on Start`, `last section, after Recording`, `` `ImagingCameraSection`, below
   Scope node and camera ``, `` in Start's `Improve GoTo` card ``, `` on Start's `Equipment &
   site` card ``, `chart rotation on Settings`, `` in Start's `Line up` card `` and `On the
   Settings page, after Imaging camera`, and none of `after Aim point`, `` links to `/setup` ``,
   `` Setup's `MountSection` ``, `site latitude and longitude`, `Setup's Aim point` and `after
   the aim point`.

### User Story 26 - The old path to Setup opens Start (Priority: P1)

As the observer, I reach Start by the old Setup path, at any kind.

**Why this priority**: Start holds what Setup's evening sections did (D1), so the old path
lands there. Cut from US7 by review round 6's measure (2026-12-03): with both, US7 was about
91 % of the line.

**Independent Test**: `crates/finder/web/src/components/OldSetupPath.test.tsx`, new, and the
renamed tests owner approval 2 gives US26, under `npm test`; its renamed browser tests under
`CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the page rig at `/setup?from=old#here` with the paired session, and a second
   render there with the paired session and V, **When** a committed test renders each, reads
   the history at once, waits for the session's first read, then sets the location to
   `/setup` and dispatches `popstate`, **Then** it asserts in each, at once after the render,
   `history.replaceState` called with `/start?from=old#here` and no `pushState`; after the
   read the path `/start` and the heading `Start`; and after the `popstate` the path `/start`
   and the heading `Start`.
2. **Given** the tests owner approval 2 renames in US26, **When** they run with their renames,
   **Then** they pass.

### Edge Cases

- **No kind** (a console whose kind was never set: 062 keeps a kind across nights, FR-024,
  and nothing unsets it, FR-007): Start shows the two kinds and its foot, no checklist and no
  primary page link; the page bar holds `Start` alone, with no badge (FR-009); `/`,
  `/imaging` and any other typed path open Start (FR-039); `/setup` opens Start at every
  kind (FR-032); Settings and Tools open. The site, the field warning, the model and the aim
  tap show nowhere until a kind is chosen (FR-033); once a read has said there is no kind,
  the site chip stays in the top bar on every page and opens Start, whose kind choice comes
  first; ① with the site follows the kind (FR-034).
- **Each night, before tonight's solving evidence** (night 1 and every later night alike:
  062 keeps the kind, FR-024, and starts each night's evidence afresh at the solar transit,
  FR-012): a fresh tab or a reload at `/`, `/imaging` or any other typed path opens Start,
  its path replaced by `/start` (FR-042); the page bar lists Observe (and Image), one tap
  away, tonight's checklist progress on Start's link (FR-009, FR-010).
- **Tonight's solving evidence arrives while Start is open**: Start stays; the next fresh
  tab or reload at a typed path opens the typed page (FR-042).
- **No finder camera, no scope node, or live solves failing** (frames arriving unsolved
  among them, `field.fov_deg` null): no run of live solves comes, so every fresh tab and
  reload at a typed path opens Start, ① naming what is missing and ③ why solves fail;
  Observe and Image open from the page bar (FR-042, FR-043).
- **A console left running into the next night**: tonight starts again at the solar transit
  (or 12 h on without a site), so its fresh tabs open Start until that night's evidence (for
  a run going on across the transit, 30 s after it); a console restarted the same night
  keeps tonight's, from `session.json` (FR-043).
- **Frames that stop arriving** (the scope node off, the link lost, the finder camera
  unplugged, the simulator's frames stopped): the run counts only while its last live frame
  is at or after its evidence time, so a run that stopped before the solar transit or
  *Start setup again* never counts after it, and fresh tabs open Start until a new run's
  evidence (FR-043, US14-S5). Evidence recorded before the frames stopped holds for the
  night.
- **`Start setup again`** (062 FR-023, from More or MCP): `solving_at` leaves the checklist
  at once, so fresh tabs open Start again until the evidence returns: a run of live solves
  already going at the reset counts 30 s after it, a later run 30 s after its own start
  (the owner's answer 7, FR-043, US14-S1), and 062's `finder_focus` follows. On a finder
  camera that solves without a break, fresh tabs open the typed page again 30 s after the
  reset; a run whose frames stopped before the reset does not count (US14-S5). Open tabs
  stay where they are.
- **Solving that ended before anything read the checklist** (no tab open, no MCP client):
  the console recorded it when the run reached 30 s, so the first fresh tab opens the typed
  page (FR-043). Solving before a kind was chosen counts only if its run had not broken
  (its frames may since have stopped) and had 30 s of live solves tonight when the kind is
  written (062 FR-024 keeps nothing with no kind).
- **Before the session's first read, or while it cannot be read** (the console unreachable,
  or answering an error): a typed path keeps its path and shows Start's body under today's
  session error alert, the page bar holding `Start` alone and no site chip; the first good
  read decides (FR-040, FR-034). With a kind, before the checklist's first good answer, a
  typed path also shows Start's body with its path kept; a checklist that never answers
  well leaves Start shown (FR-042, US13-S6). A console that answers but has no scope node opens no live stream on Start or
  Observe, as today (`crates/finder/web/e2e/live-off.spec.ts`).
- **A kind chosen on Start**: Start stays shown with the new checklist; the page bar gains
  Observe (and Image) at once and the typed paths open (FR-041). Chosen on Start's body at a
  typed path (before the first good read), the path becomes `/start` first, so Start stays.
  The kind's write records a run of live solves already 30 s old, so a fresh tab after it
  opens the typed page (FR-043).
- **A frame picked with no kind**: it solves, the push to `/` shows Start's body at once and
  lands on Start (FR-038 to FR-040), and the frame shows on Observe once a kind is set. With
  a kind, before tonight's solving evidence, the push opens Observe: a page opened in the
  tab is never held back (FR-042).
- **062's `page` and `Watch:` links, and presses that open a new tab**: each is a page load.
  With no kind it opens Start; with a kind it opens its page once tonight's solving
  evidence is in, and Start before it (FR-042). So `first_solve`'s `page` link to `/` (062
  FR-028; with push-to only its step is done at tonight's first live solve, before the 30 s
  of evidence), `imaging_focus`'s and `darks_flats`' links to `/imaging`, the `Watch:` links
  of the GoTo, Track and the second sync (062 FR-029), and any page bar or Start's foot link
  pressed with the middle button or with Ctrl open Start on a night with no evidence yet;
  a link pressed plainly in the tab opens its page (FR-039).
- **`/imaging` in a visual session**: Image opens, and no link of the page bar is current
  (FR-009).
- **An imaging session has no aim tap**: `Line up` holds the finder alignment, which ends in
  an aim point (FR-025); `Forget aim point` is in More.
- **No scope node**: no `Image` in the page bar or Start's foot and no `Tools` on Start or
  Settings (031 FR-020's rule for the Imaging link, kept; FR-006, FR-009).
- **`next` null**: no card opens by itself; the count reads `<of> of <of> done` or fewer when
  steps are skipped.
- **Push-to only**: `improve_goto` is absent; the cards number by place.
- **A step the page does not know** (a later 062 step): its card is named by its `id` and
  holds the reason, note and actions only.
- **Solves failing with an override set**: ③ shows 062's reason naming the override above
  its own override line; 064 settles the two wordings (§ Clarifications).
- **A read that fails or answers junk** (`/api/setup`, `/api/status`, `/api/overrides`): the
  last view stays and nothing is thrown, as `useImaging` does
  (`crates/finder/web/src/useImaging.ts:8-13`); before the first good read the checklist's
  region is absent and the status button reads `Status` alone.
- **A 409 for the kind without `running`**: its `error` as the group's alert.
- **A holder the page does not know**: `<Holder> stops.`, its first letter capitalised.
- **`kept.from` null**: `Kept`.
- **A hidden page** reads neither the checklist nor the status until shown again.
- **MCP moves the mount**: the top bar's MCP row wraps as today; the status bar stays under
  it.
- **`/setup` with a query or hash**: both kept on Start, at once, with no wait for the
  session (FR-032).
- **Three or more parts not up on a phone**: shapes only, then the count (FR-028).
- **Two windows**: each reads on its own; a change in one shows in the other within 5 s.
- **A sheet over the page bar**: sheets opened while a mount is connected end above the bar;
  sheets opened modally sit over everything, as today.

## Requirements *(mandatory)*

### Functional Requirements

**Start** (US17, US1):

- **FR-001**: The page SHALL open Start at `/start`: in its `main`, the heading `Start` (level
  1), the group `Session kind`, the region `Setup checklist` while a kind is set, and Start's
  foot. `App` SHALL read the checklist through FR-002's reader, once for every page, and
  read again after each setup write that succeeds; a setup write's `200` answer
  (`{"setup": view}`, 062) SHALL show at once, under FR-002's rule (US1-S1, US1-S5).
- **FR-002**: The page's one reader of the checklist, `useSetup`, SHALL read
  `GET /api/setup` once when mounted and every 5 s while the document is visible; a read
  SHALL change what it gives only when it answers `200` with an object under `setup`; any
  other answer, or a request that fails, SHALL leave the last view and throw nothing
  (US17-S1).
- **FR-003**: The group `Session kind` SHALL hold the buttons `Visual session` (`An eyepiece at
  the focuser`) and `Imaging session` (`The imaging camera at the focuser`), `aria-pressed` by
  `kind`; with `needs_kind` it SHALL add `Choose what is at the focuser tonight.` Pressing a
  kind not pressed SHALL send `PUT /api/setup/kind` `{"kind":…}` and read again; pressing the
  pressed one SHALL send nothing; a refusal SHALL show its `error` as an alert within the
  group and read nothing (US1-S1, US1-S5).
- **FR-004**: The region `Setup checklist` SHALL show `<done> of <of> done` from `counts` and
  one card per step in the view's order, each a region named by its step: `equipment` `Equipment
  & site`, `finder_focus` `Focus the finder camera`, `first_solve` `First solve`,
  `improve_goto` `Improve GoTo`, `imaging_focus` `Focus the imaging camera`, `line_up` `Line
  up`, `darks_flats` `Darks & flats`, any other its `id`. Each card's header SHALL be one
  button of the step's name, at least 44 px tall, with `aria-expanded`, showing the place as
  ① to ⑦, the name, `optional` for an optional step, and the state word `Next` for `next`'s
  step, else `Done`, `Not done` or `Skipped` (US1-S2, US1-S4).
- **FR-005**: An open card SHALL show the step's `reason` while not done or skipped, its
  `note`, `Kept from <day> <month>` from `kept.from` (`13 Jan`; `Kept` when `from` is null) and
  its `check`, then the card's own body (FR-021 to FR-026). One card SHALL be open at a time:
  `next`'s card at the first read with a kind and after each change of kind, none when `next`
  is null; pressing a header SHALL open its card and close the other, and pressing the open
  card's header SHALL close it; a closed card SHALL render its header alone (US1-S2,
  US1-S3).
- **FR-006**: Start's foot SHALL be the navigation `Start's foot`, after the checklist in
  `main`, holding, while a kind is set, the link `Observe` (`/`) for a visual session or,
  while a scope node is paired (031 FR-020's rule for the Imaging link), `Image`
  (`/imaging`) for an imaging one, and the link `Tools` (`/tools`) while a scope node is paired, with or
  without a read (US1-S1, US1-S2, US1-S4).
- **FR-007**: Start's own parts (the kind group, the checklist's count, headers and lines, and
  the foot) SHALL hold no element with the role `status` or `alert` until an action answers;
  the blocks a card hosts keep their own (US1-S1).
- **FR-008**: Start SHALL fit a 412 px phone by day and at night and draw only night tokens at
  night (US20-S4).

**The paths by kind** (US9, US18; D1):

- **FR-039**: The typed pages SHALL show only once the session says a kind is set. The page
  SHALL read the kind from `session_kind` of `GET /api/session` (062 FR-006): `useSession`
  passes it on when the body holds one, as it passes the other optional fields
  (`crates/finder/web/src/useSession.ts:29-53`), and leaves it out otherwise. A typed path is
  `/`, `/imaging` or any path that names no page of its own (`/start`, `/tools`, `/setup`
  and, from US7, `/settings` name theirs). Once the session's first good read holds no
  `session_kind`, a typed path SHALL be replaced in history, with its query and hash, by
  `/start`, whether met at load, on `popstate` or after a push, and Start shown. With
  `session_kind` set, `/` SHALL open Observe (today's console view) and `/imaging` Image, in
  either kind (062 Q6), so 062's `page` and `Watch:` links (062 FR-028, FR-029) need no
  server change; any other typed path SHALL then open Observe, its path kept, as today's page
  opens the console view at any path it does not name. From US13 a page load opens a typed
  page only once tonight's solving evidence is in (FR-042): 062's links and a press that
  opens a new tab are page loads, so before that evidence they open Start (§ Edge Cases)
  (US9-S1, US9-S2).
- **FR-040**: Before the session's first good read, a typed path SHALL keep its path and show
  Start's body (the heading `Start`, the group `Session kind`, the checklist once
  `GET /api/setup` answers one, Start's foot), under today's session error alert while reads
  fail (`crates/finder/web/src/App.tsx:183-187`, outside `main`); the first good read decides
  by FR-039 and, from US13, FR-042, which with a kind also waits for the checklist's first
  good answer. A console whose session cannot be read thus shows Start, its path kept
  (US18-S1).
  Start's body SHALL render whenever a typed path has no `session_kind`, before or after the
  first read: the page chooses it as it renders, so after a push to a typed path with no kind
  (the frame picker, `Back to console`) no other page renders there, even for a moment,
  before FR-039's replace.
- **FR-041**: Once a kind written from Start (FR-003, FR-018) answers `200`, the page SHALL
  read the session again, so the page bar and the typed paths follow at once; Start SHALL
  stay the page shown, with the new kind's checklist and `next`'s card open (D1: the typed
  pages are reachable right away, and nothing moves the observer off Start; the owner's
  "stay on Start", 2026-12-03, § Clarifications) (US18-S2). A kind written from Start's body
  shown at a typed path (FR-040) SHALL first replace that path in history with `/start`, its
  query and hash kept, so Start stays shown once the re-read session holds the kind.
- **FR-038**: A frame picked in the frame picker on any page but Observe SHALL push `/`
  (`path !== "/"`, where `crates/finder/web/src/App.tsx:318` lists `/setup`, `/imaging` and
  `/tools`), so the frame solves where it is seen; with no kind FR-039 then shows Start, and
  the frame shows on Observe once a kind is set (US18-S3).

**A fresh tab each night** (US13; the owner, 2026-12-03):

- **FR-042**: A page load SHALL open a typed page only once tonight's solving evidence is
  in. The page SHALL read it from `solving_at` of the checklist's view (FR-043), the answer
  App already reads at load and every 5 s for the page bar (FR-001, FR-010): `useSetup`'s
  first good answer (FR-002's rule) after the load. A typed path (FR-039) with
  `session_kind` set SHALL show Start's body, chosen in render with its path kept (FR-040),
  until that answer; then the page SHALL choose once: it SHALL open the typed page if that
  answer held `solving_at`, and else replace the path in history by `/start`, its query and
  hash kept, and show Start, as FR-039 does with no kind. No later answer moves the page
  shown (Start stays once the evidence arrives), and every page the observer opens in the
  tab, before or after that choice (the page bar's links, Start's foot, `Back to console`,
  `Set your site`, the frame picker's push, FR-038, and `popstate`), SHALL open by FR-039
  alone. A reload is a load and chooses again; `/imaging` and every other typed path follow
  the rule as `/` does; a checklist that never answers well leaves Start shown, its path
  kept; the page SHALL NOT read the live field report (`field`) for it, and no browser
  storage keeps the choice (US13-S1 to US13-S6).

**Tonight's solving evidence** (US14, US16; the owner, 2026-12-03):

- **FR-043**: The setup checklist's view (`GET /api/setup`, every setup write's answer, and
  the MCP tools `setup_status`, `set_session_kind`, `set_setup_step` and `reset_setup`,
  which answer it) SHALL hold `solving_at` while a kind is set and tonight holds solving
  evidence, and SHALL omit it otherwise, as it omits `kind_set_at`
  (`crates/finder/src/setup.rs:172-183`). Its value SHALL be 062's `times.solving` (062
  FR-014, a run of live reports each with a live pointing at most 5 s old), in console Unix
  seconds, while it is at or after tonight's start: the last solar upper transit at the site
  or 12 h back without one, or the last *Start setup again* if later (062 FR-012, FR-023;
  `crates/finder/src/setup.rs:206-207`). That evidence time SHALL be the later of the run's
  start and tonight's start, plus 30 s (the owner's answer 7), recorded while tonight holds
  none once the run's last live frame (the last frame received with a live pointing at most
  5 s old, which the console SHALL keep in memory beside the run's start) is at or after
  it, so a run that began before *Start setup again* or the solar transit and goes on
  solving counts 30 s after it, and a run whose frames stopped before that time never
  counts; today the rule takes the run's start alone, so it never counts a run going on
  across tonight's start, and it never checks that a run's frames still arrive
  (`crates/finder/src/setup.rs:225-229`). Without a site, where tonight's start moves with
  the clock, a run older than 12 h that holds no evidence in the last 12 h SHALL
  be recorded at its last live frame instead, so the
  record changes at most once per 12 h while the run lasts. 062's step `finder_focus`, done
  by that evidence when the focus aid has not run tonight
  (`crates/finder/src/setup.rs:310-319`), follows the new rule. The checklist SHALL compute
  the evidence with one pure helper, which FR-045's record at the solve SHALL use too, and
  keep it in `session.json` as 062 FR-024 keeps the other evidence times.
  Nothing else in the view, the record or 062's steps SHALL change. The README's `##
  Setup checklist` SHALL add, after its `GET /api/setup` sentence, US14-S4's sentence; the
  MCP tools' descriptions stay, since `setup_status` reads the checklist "as GET /api/setup
  does" (US14-S1 to US14-S5).
- **FR-045**: The console SHALL also record tonight's solving evidence when it is due, at the
  live frame's receipt, while a kind is set, whether or not anything reads the checklist
  then, by FR-043's rule and its one helper, and keep it in `session.json`, retrying a
  failed write at most once a minute; a checklist read SHALL never write back an older copy
  over evidence recorded at the solve, by a second pure helper with its own unit test. Today
  it is recorded only when `checklist` runs (`crates/finder/src/setup.rs:186-229`), so a run
  that ends before any read leaves none (US16-S1).

**The page bar and the wide frame** (US2, US19):

- **FR-009**: The banner SHALL hold, on every page, the navigation `Pages`, its links set by
  the session's kind (FR-039's reading), in this order: with no `session_kind`, `Start`
  (`/start`) alone; visual, `Start` and `Observe` (`/`); imaging, `Start`, `Observe` and,
  while a scope node is paired, `Image` (`/imaging`). This table is the owner's ("seat's
  table", 2026-12-03, § Clarifications); it lives here alone. `/imaging` still opens Image in
  a visual session (FR-039), unlisted. The link of the
  page shown SHALL carry `aria-current="page"`: `Start`'s while Start's body shows at a typed
  path (FR-040), none on Settings or Tools, nor on Image in a visual session. A plain left
  press SHALL navigate with `history.pushState`, as the top bar's links do (US2-S1 to
  US2-S5).
- **FR-010**: While a kind is set, the link `Start` SHALL show `<done>/<of>` and be described
  as `<Visual|Imaging> session · <done> of <of> done`; with none, neither (US2-S1, US2-S2).
- **FR-011**: Below 80rem the navigation `Pages` SHALL be fixed to the window's bottom across
  its width, 3.5rem tall plus the bottom safe-area inset, each link at least 44 px tall, and
  every page SHALL keep that height clear below its end; from 80rem it SHALL sit in the top
  bar's row, before Stop and the Night switch. The top bar's row (and, from US6, the status
  bar) SHALL be as wide as the window up to 90rem whatever the chart's aspect, not capped by
  `.page-width`'s chart-aspect rule (`crates/finder/web/src/index.css:155-158`), so a turned
  or tall frame never squeezes it (US19-S1, US19-S2).
- **FR-012**: The frame's heights SHALL be two custom properties, the banner's height
  (`--frame-top`) and the page bar's (`--page-bar`, 0 from 80rem); the sheets opened while a
  mount is connected SHALL sit between them; the console view's chart cap, page-width cap
  and sticky top SHALL subtract them where they subtract `4rem` of top bar today (owner
  approval 4). Those caps exist only from 64rem
  (`crates/finder/web/src/components/Chart.tsx:276` `lg:`,
  `crates/finder/web/src/index.css:155-158`), so below 64rem FR-012 shrinks nothing: on a
  phone the page bar covers the window's last 3.5rem and the status bar moves every page
  2rem down, with nothing made smaller for them (US19-S2, US19-S3).
- **FR-013**: The top bar SHALL no longer hold the link `Imaging`; the link `Finder home`
  SHALL open Start (US2-S1, US2-S3).
- **FR-014**: From 64rem Start SHALL be two columns, the kind and the checklist left, the foot
  (with More) right; and Tools two columns, the finder alignment left and the focus block
  right; each by grid placement over the same document order (US24-S1).
- **FR-015**: No page SHALL scroll sideways at 390 and 412 px wide or at 1280 and 1440 px
  with the frame, and every part of the frame SHALL take the night tokens (US19-S1 to US19-S3).

**Acting on the checklist** (US3, US20):

- **FR-016**: A card whose step is `not_done` SHALL hold `Skip`, described by the step's
  `unavailable`; a `skipped` one `Undo skip`; each SHALL send `POST /api/setup/steps/{id}`
  `{"action":"skip"}` or `{"action":"unskip"}` and read again (US3-S1).
- **FR-017**: A card whose step carries `kept` SHALL hold `Redo` while done and `Keep` while
  not done, sending `{"action":"redo"}` or `{"action":"keep"}` (062 FR-021) and reading again
  (US3-S2).
- **FR-018**: Pressing the kind not pressed SHALL, on a 409 whose body holds `running`, open
  a dialog that is not modal, titled `Switch to a visual session?` or `Switch to an imaging
  session?`, holding one line per holder (`the imaging run`: `The imaging run stops and its
  stack is saved.`; `the stack`: `The stack stops and is saved.`; `the focus aid`: `The focus
  aid stops.`; `the finder alignment`: `The finder alignment stops.`; any other `<Holder>
  stops.`), then `Nothing else is cleared: tonight's syncs, the target, the focus and the aim
  point stay.`, and the buttons `Switch to <visual|imaging>`, which sends `{"kind":…,
  "stop":true}` and reads again, and `Keep <the kind set>`, focused when it opens, which with
  Escape closes it sending nothing (US20-S1, US20-S3).
- **FR-019**: Start's foot (the navigation `Start's foot`) SHALL hold the button `More`, with
  `aria-expanded`, which shows
  the view's `resets` in order, each a button of its `name`
  described by its `clears`; `setup` and `aim_point` SHALL send `POST /api/setup/reset`
  `{"what":…}`, `night` and `fixed` `POST /api/model/reset` `{"what":…}`, each reading again
  and showing the status `Done: <name>.`; `night` and `fixed` SHALL be disabled while the mount
  may move, by the rule of `crates/finder/web/src/components/MountSection.tsx:10` (US20-S2).
- **FR-020**: A refused `Skip`, `Undo skip`, `Keep` or `Redo` SHALL show its `error` as an
  alert within its card and read nothing (US3-S2); a refused switch or reset SHALL show its
  `error` as an alert within the switch's dialog or More's list and read nothing (US20's
  dialog and More, FR-018, FR-019).

**The cards' bodies** (US4, US21, US5):

- **FR-021**: `Equipment & site` SHALL hold its `checks` as a list in order and today's site
  form, moved into its own component and rendered in Setup where it stands today with the same
  fields, buttons, messages and saves (US4-S1, US4-S3).
- **FR-022**: `Equipment & site` SHALL hold `Push-to only` while its `missing` holds `mount`,
  and `I have a mount` while the steps hold no `improve_goto`, sending
  `POST /api/setup/steps/equipment` `{"action":"push_to_only"}` or `{"action":"with_mount"}`
  and reading again (US4-S2).
- **FR-023**: `First solve` SHALL hold the link `Open Observe to watch it` (`/`, the board
  g-start-visual's words), today's field warning
  (`crates/finder/web/src/components/FieldWarning.tsx:10`), and, read from
  `GET /api/overrides` when the card opens and after each change, a line per entry with
  `override` true: `<Exposure|Gain|Detection threshold> <value> · yours · recommended
  <recommended>`, an exposure in `ms`, a threshold in `σ`, an automatic recommendation given
  as `auto_now` when present, else `automatic`; each with the button `Use recommended
  <exposure|gain|detection threshold>`, which sends `DELETE /api/overrides/{setting}`; a read
  that answers anything but a list under `overrides` shows no line (decision 4) (US21-S1,
  US21-S2).
- **FR-024**: `Focus the finder camera` SHALL hold the finder camera's focus aid and `Focus the
  imaging camera` the imaging camera's, each as the Tools page's `Focus a camera` block shows
  it, without its heading or select (`FocusTool`'s new `camera` prop; with no `camera` the
  block is as today). `Focus the imaging camera` SHALL also hold Track's control
  (`crates/finder/web/src/components/TrackControl.tsx:11`, given App's session and its
  refresh as the guidance gives them, `crates/finder/web/src/components/GuidanceBlock.tsx:96`),
  since a focus reading has its altitude only while Track is tracking (062 FR-016 and its
  note to the page spec) (US5-S1, US5-S2, US5-S3, US5-S5).
- **FR-025**: `Improve GoTo` SHALL hold `Mount and pointing model`
  (`crates/finder/web/src/components/MountSection.tsx:5`); `Line up` the aim tap
  (`crates/finder/web/src/components/AimTap.tsx:6`) in a visual session and the finder
  alignment (`crates/finder/web/src/components/AlignmentBlock.tsx:49`) in an imaging one;
  `Darks & flats` the calibration block while the imaging view holds `calibration`, else `The
  darks and flats show here once the imaging camera is ready.` (US5-S1 to US5-S3).
- **FR-026**: Start SHALL read the imaging view (`useImaging`) only in an imaging session; the
  aim tap SHALL take App's live report (`crates/finder/web/src/App.tsx:36`), so Start opens no
  live stream of its own (US5-S4).

**Status** (US22, US6, US12):

- **FR-027**: The page SHALL read `GET /api/status` once at load and every 5 s while the
  document is visible, every 5 s from load, as `/api/status?round_trip_ms=<n>&device_time=<t>`:
  `<t>` the device's clock in Unix seconds to three decimals; `<n>` the last good read's time
  from request to answer in whole milliseconds, and `round_trip_ms=<n>&` left out before the
  first good read (071 FR-018); FR-002's rule SHALL hold for `status` (US22-S1).
- **FR-028**: The banner SHALL hold, under the top bar's row on every page, the status bar:
  one button, 2rem tall, named `Status: <summary>`, holding an
  item per group of the view except `Console` while it is up, in order, each with its `state`
  as `data-state`, its shape (a filled circle up, a warning triangle to look at, a bold `×` in
  the alert token down), its name, and its `short` when not up; then `<n> up` for the groups
  shown that are up while some are not, or `All up` while none is; before the first good read
  it SHALL be named and read `Status` alone. Below 80rem only the items not up and that count
  SHALL show: each with its shape and name while one or two groups are not up, and with its
  shape alone while three or more are, so the bar never wraps or scrolls at 390 px; from
  80rem every group's item with its name and `short`, and not the count (decision 3). Its
  press SHALL open the Status panel from US12 on (FR-029) and do nothing before; US6's
  scenarios assert nothing of the press (US6-S1, US6-S2, US6-S3, US6-S4).
- **FR-029**: The button SHALL carry `aria-haspopup="dialog"` and open the dialog `Status`,
  not modal, below the banner and above the page bar: `<summary> · <n> s ago`, `n` the whole seconds since the last good read,
  updated every second; every group in order under its name as a heading, each row with its
  shape as an image named `Up`, `Look at this` or `Down`, its name (`<name> · <model>` with a
  model) and its `words`; and `Close`, which with Escape closes it (US12-S1, US12-S2).
- **FR-030**: `Equipment & site` SHALL hold the button `Open Status`, 44 px tall, which opens
  the same dialog (US12-S1).

**Settings, the old path and the evening sections** (US10, US23, US11, US7, US26, US24):

- **FR-031**: The page SHALL open Settings at `/settings`, today's Setup page with the heading
  `Settings`, reading `/api/mcp` there as it reads it on `/setup` today
  (`crates/finder/web/src/App.tsx:62-80`); the top bar's link `Setup` SHALL become `Settings`
  (`/settings`, current on Settings) (US7-S1, US7-S2, US7-S3).
- **FR-032**: Whenever the path becomes `/setup`, at load, on `popstate` or by a link of the
  page's, it SHALL be replaced in history at once, with its query and hash, by `/start`, at
  every kind and before any session read, and Start shown: Start holds what Setup's evening
  sections did (D1; decision 2 superseded in part) (US26-S1; in a browser, US24-S1).
- **FR-033**: Settings (the page at `/setup` until US7 opens it at `/settings`) SHALL hold no
  site form or field warning, at any kind: they are on Start's cards alone (① the site,
  FR-021; ③ the field warning, FR-023), shown once a kind is chosen (D1). Its other
  sections, in Setup's order (`Minimum altitude`, `Chart rotation`, `Scope node and camera`,
  `Imaging camera`, `Recording`, `MCP`), and its `Tools` and `Back to console` links SHALL be
  as Setup's (US10-S1, US10-S2, US10-S3, US7-S1).
- **FR-046**: Settings SHALL hold no `Mount and pointing model` or `Aim point`, at any kind:
  they are on Start's cards alone (④ the model and, in a visual session, ⑤ the aim tap,
  FR-025), shown once a kind is chosen (D1); `Recording` SHALL then follow `Imaging camera`
  directly (US23-S1, US23-S2, US23-S3).
- **FR-034**: Once a good read of the session holds no `session_kind`, and while the
  session read last holds none, the top bar SHALL hold the site chip on every page, as
  today (`Site <lat>` or `Set your site`,
  `crates/finder/web/src/components/TopBar.tsx:104-112`), and pressing it SHALL open Start
  (`/start`) by `history.pushState`, whose kind choice comes first; ① with the site follows
  the kind (FR-021; the owner's answer 6, 2026-12-03). Before the session's first good read,
  so at load and while the console cannot be read, the top bar SHALL hold no site chip; once
  a kind is set it SHALL hold none (D9; the owner's answer for no kind, 2026-12-03). The guidance's `Set your site`
  (`crates/finder/web/src/components/GuidanceBlock.tsx:53-64`, its line reading `A site is
  needed. Set your site on Start.`, `href` `/start`) and the next targets' `Set your site`
  (`crates/finder/web/src/App.tsx:296`) SHALL open Start by `history.pushState` (US11-S1 to
  US11-S6).
- **FR-035**: From 64rem Settings' `main` SHALL be one two-column grid, its header spanning
  both, Setup's sections still sibling elements of one parent in Setup's order, so a section's
  next sibling and the last child are as today (US24-S1).

**The words** (US8, US25):

- **FR-036**: `DESIGN.md` SHALL describe the frame: Layout's breakpoints line SHALL add `80rem
  (the page bar moves into the top bar)`; Navigation names the top bar's items (the Settings link
  where the Setup link was, no Imaging link, `the site chip while no session kind is set`,
  opening Start), the page bar and the status bar, and the phone note on the top bar
  (`DESIGN.md:335`) says `with the site set on Start` where it says `with the site still
  available in Setup`; `### Start page
  — built`, `### Page bar — built` and `### Status bar and panel — built` are added, the last
  saying that the status bar is one 2rem button, the exception to the 44px rule, since it is
  a summary and ①'s `Open Status` is the 44px way in; `### Setup page — built` becomes
  `### Settings page — built`; `.impeccable/design.json` gains `Start Page`, `Page Bar` and
  `Status Bar`, `Setup Page` becomes `Settings Page`, and its top bar entry's description
  (`.impeccable/design.json:574`) says `site chip while no session kind is set` where it says
  `site chip`; its five other entries that place a part on Setup are FR-044's (US15), and the
  nine `DESIGN.md` sections that place on Setup a part US10, US23 or US11 moves are FR-047's
  (US25) (US8-S1).
- **FR-047**: The nine `DESIGN.md` sections that
  place on Setup a part US10, US23 or US11 moves SHALL say where it is now, in these words: the
  guidance (`DESIGN.md:299`) `` Without a site the block links to `/start`. ``; the MCP
  motion note (`:302`) `disables the model actions on Start`; the MCP section (`:305`)
  `` `McpSection` is Settings' last section, after Recording ``; Imaging camera (`:347`)
  `` Settings' `ImagingCameraSection`, below Scope node and camera ``; Mount and pointing
  model (`:350`) `` `MountSection`, in Start's `Improve GoTo` card ``; the Settings page
  (`:356`) `` The `/settings` page edits `` with no site, then `` the site is set on Start's
  `Equipment & site` card ``; Scope node and camera (`:377`) `Below minimum altitude and chart
  rotation on Settings`; the aim-point tap (`:382`) `` The Aim point section, in Start's
  `Line up` card of a visual session, ``; and Recording (`:385`) `On the Settings page,
  after Imaging camera,`. In those nine, Setup named as the page becomes Settings; the
  sections that only name Setup (`:304`, `:329`, `:331`, `:362`) stay as they are (US25-S1).
- **FR-037**: The glossary's **Chart rotation** SHALL say `set in Settings` (US8-S1).
- **FR-044**: `.impeccable/design.json`'s five entries that still place a part on Setup
  SHALL say where it is now, in these words: `Stop` (`.impeccable/design.json:694`) `in the
  sticky TopBar shared by every page` where it says `in the sticky TopBar shared by console
  and Setup`, and `below 380px the site chip yields to Stop, with the site set on Start`
  where it says `below 380px the site chip yields to Stop and remains available in Setup`;
  `Setup MCP Section` (`:614`) `Settings' last section, after Recording` where it says `last
  in Setup after Aim point`; `Mount and Pointing Model` (`:702`) `` in Start's `Improve GoTo`
  card `` where it says `on Setup below Scope node and camera`; `Imaging Camera` (`:718`) `on
  Settings below Scope node and camera` where it says `on Setup below Mount and pointing
  model`; and `Recording` (`:726`) `on Settings after Imaging camera` where it says `on Setup
  after Aim point`. In those five, every other `Setup` naming the page becomes `Settings`
  (`on entering Setup`, `including Setup`), and `between console and Setup` in `Stop`
  becomes `between pages`; the entries' names and every other entry stay as US8 leaves them
  (US15-S1).
- **FR-048**: Below 40rem the coordinates card (`ChartHeader`) SHALL not show its field line
  (`Field`, `roll` and the arcseconds per pixel), nor `Solved in <time>` while the pointing is
  fresh; `Pointing stale` SHALL show as before, and the stars matched and the RMS at every
  width. From 40rem the card SHALL be as today (the owner, 2026-12-04; US6-S5, US6-S6).
- **FR-049**: Below 40rem the chart's legend, the group `Show on the chart`, SHALL be hidden
  until a button `Layers`, in a corner of the chart and inside its box, is pressed. `Layers`
  SHALL carry `aria-expanded` and `aria-controls` naming the group. Its press SHALL show the
  group as a menu under the button, over the chart and inside its box, moving nothing on the
  page (the owner's choice A, 2026-12-04): framed by the coordinates card's double rule
  (`ChartHeader`'s `Frame`: an ink border, 3 px of paper, an ink border) on the paper colour;
  first the heading `Show on the chart` in the card's small-caps label style (that of `RA` and
  `J2000`); then one row per layer, parted by the rule colour, each as wide as the menu and at
  least 44 px tall, holding a check box that shows whether the layer is on, the layer's swatch,
  its name, and its count at the row's right end. The rows SHALL be the chips' own buttons with
  their `aria-pressed`, so they act as before. A second press of `Layers` or Escape SHALL hide
  the menu. From 40rem the group SHALL show as today, as chips under the chart, and `Layers`
  SHALL not (US6-S5, US6-S6).

### Key Entities

- **Page**: Start (`/start`), Observe (`/`), Image (`/imaging`), Settings (`/settings`) and
  Tools (`/tools`). Observe and Image open once the session has a kind, Start before (FR-039),
  and in a fresh tab only once tonight's solving evidence is in (FR-042); `/setup` opens Start
  (FR-032).
- **Tonight's solving evidence**: `solving_at` in the checklist's view (FR-043): 062's
  `times.solving`, the end of tonight's first 30 s of steady live solves (counted from
  tonight's start for a run already going then, and only while the run's frames still
  solve), kept in
  `session.json` while a kind is set, the same on every device, gone at the next solar
  transit and at *Start setup again* (FR-042).
- **Typed path**: `/`, `/imaging`, or any path that names no page of its own (FR-039).
- **Page bar**: the navigation `Pages`, its links by the session's kind (FR-009): Start alone;
  Start and Observe; Start, Observe and Image.
- **Start's foot**: the navigation `Start's foot`: the link to Observe or Image, Tools, More.
- **Session kind**: visual or imaging (062 FR-006), read by the page from `GET /api/session`.
- **Setup checklist view**: 062's `GET /api/setup` answer (062 FR-010).
- **Card**: one step of the checklist on Start, its header and its body.
- **Status view**: 071's `GET /api/status` answer (071 FR-005, FR-008).
- **Status bar** and **Status panel**: the banner's button over the status view (the
  glossary's status bar), and the dialog it opens.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From any page, Start and each page the bar lists are one press away, Settings
  one press and Tools two (US2-S3, US7-S2).
- **SC-002**: Every existing test passes, with the edits of owner approvals 1, 2 and 6 to 8
  only.
- **SC-003**: No page scrolls sideways at 390, 412, 1280 or 1440 px, and every page of the
  frame is red only at night (US19-S1 to US19-S3, US20-S4, US6-S3, US6-S4, US24-S1, US12-S2).
- **SC-004**: Each story's whole diff stays under 60 % of 65,536 B (plan.md § Plan traps 1).
- **SC-005**: With no session kind, no path opens today's console view or Image (US9-S1,
  US18-S1, US18-S3).
- **SC-006**: Before tonight's solving evidence, a fresh tab or a reload at any typed path
  opens Start, and every page bar link still opens its page (US13-S1, US13-S2, US13-S3,
  US13-S5, US13-S7); the evidence holds when nothing read the checklist while it came
  (US16-S1), and a run whose frames stopped before *Start setup again* does not bring it
  back (US14-S5).

## Assumptions

- 062 has landed whole (39663cc2), with its FR-010 view, FR-007 kind, FR-020 to FR-023
  actions, FR-004 and FR-005 overrides and FR-006 `session_kind` as its relaunch trio words
  them; 071 (39ecb772) and 066 (fa3de532) have landed. This trio is re-anchored on that code
  (plan.md § Prerequisites).
- 062 FR-008's 409 body is `{"error":…,"running":[…]}` (`crates/finder/src/setup.rs:913-917`);
  every setup write answers `{"setup": view}` (`write_step`, `write_reset` and `write_kind`,
  `crates/finder/src/setup.rs:756-766`, `crates/finder/src/setup.rs:853-861`,
  `crates/finder/src/setup.rs:902-920`). 062 FR-031 warns MCP's
  `goto_target`, `set_tracking` on and `start_imaging_run` while a kind is set and a step they
  need is `not_done`, and never for a skipped one: the shared consoles' setup relies on it
  (owner approval 3).
- Whether 062's view still carries `kept` after a `redo` is 062's; if it does not, `Keep`
  never shows and the observer undoes a redo through MCP (plan.md § Risks).
- The card words, the step names and the switch's lines are 063's plain words; 064 rewrites
  them for a newcomer.
- The page needs no new npm package (constitution).
- 062's evidence rule for `times.solving` (062 FR-014, FR-012, FR-023;
  `crates/finder/src/setup.rs:205-229`) changes in two ways only: the owner's answer 7 (a
  run already going at tonight's start counts 30 s after it) and review round 4's bound (a
  run counts only while its last live frame is at or after its evidence time, and without a
  site a run older than 12 h is recorded again at its last live frame) (FR-043); US14 shows
  it, and US16 also records it at the solve (FR-045). 062's US16 (the simulator's tools as MCP tools) wrote neither
  `setup.rs` nor `session.rs`.

## Work Graph

```yaml
US14:
  depends_on: []
  implements: [FR-043]
US16:
  depends_on: []
  depends_on_merged: [US14]
  implements: [FR-045]
US17:
  depends_on: []
  depends_on_merged: [US16]
  implements: [FR-002]
US1:
  depends_on: []
  depends_on_merged: [US17]
  implements: [FR-001, FR-003, FR-004, FR-005, FR-006, FR-007]
US9:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-039]
US18:
  depends_on: []
  depends_on_merged: [US9]
  implements: [FR-038, FR-040, FR-041]
US2:
  depends_on: []
  depends_on_merged: [US18]
  implements: [FR-009, FR-010, FR-013]
US19:
  depends_on: []
  depends_on_merged: [US2]
  implements: [FR-011, FR-012, FR-015]
US13:
  depends_on: []
  depends_on_merged: [US19]
  implements: [FR-042]
US3:
  depends_on: []
  depends_on_merged: [US13]
  implements: [FR-016, FR-017, FR-020]
US20:
  depends_on: []
  depends_on_merged: [US3]
  implements: [FR-008, FR-018, FR-019]
US4:
  depends_on: []
  depends_on_merged: [US20]
  implements: [FR-021, FR-022]
US21:
  depends_on: []
  depends_on_merged: [US4]
  implements: [FR-023]
US5:
  depends_on: []
  depends_on_merged: [US21]
  implements: [FR-024, FR-025, FR-026]
US22:
  depends_on: []
  depends_on_merged: [US5]
  implements: [FR-027]
US6:
  depends_on: []
  depends_on_merged: [US22]
  implements: [FR-028, FR-048, FR-049]
US12:
  depends_on: []
  depends_on_merged: [US6]
  implements: [FR-029, FR-030]
US10:
  depends_on: []
  depends_on_merged: [US12]
  implements: [FR-033]
US23:
  depends_on: []
  depends_on_merged: [US10]
  implements: [FR-046]
US11:
  depends_on: []
  depends_on_merged: [US23]
  implements: [FR-034]
US7:
  depends_on: []
  depends_on_merged: [US11]
  implements: [FR-031]
US26:
  depends_on: []
  depends_on_merged: [US7]
  implements: [FR-032]
US24:
  depends_on: []
  depends_on_merged: [US26]
  implements: [FR-014, FR-035]
US8:
  depends_on: []
  depends_on_merged: [US24]
  implements: [FR-036, FR-037]
US25:
  depends_on: []
  depends_on_merged: [US8]
  implements: [FR-047]
US15:
  depends_on: []
  depends_on_merged: [US25]
  implements: [FR-044]
```

Twenty-six stories, numbered in the order they were written and merged in this chain, each
after the one before it: US14 the checklist's `solving_at`, first so that every page story's
fixtures and browser setups can rely on it; US16 its record at the solve; US17 the page rig,
the checklist's reader and the shared consoles' kind; US1 Start; US9 the typed pages by kind
and the tests they change; US18 a typed path before the first read, a kind chosen there and
the frame picker; US2 the page bar; US19 the frame's heights and widths in a browser; US13 a
fresh tab's Start until tonight's solving evidence; US3 skip, keep and redo; US20 the switch,
the resets and Start in a browser; US4 the equipment card; US21 the first-solve card; US5 the
other cards; US22 the status read; US6 the status bar; US12 the Status panel; US10 the site
and the field warning on Start alone; US23 the model and the aim tap on Start alone; US11 the
site chip's leaving once a kind is set; US7 Settings at `/settings`; US26 the old path to
Start; US24 the wide pages; US8 the words; US25 the design notes' nine placings; US15 the design file's five stale
entries. The probe of 2026-12-03 measured US14, US1, US9, US2 and US13 at 1.31 to 1.49 times
their estimates; each was cut along the probe's own files (US13 lightened) to 75 % of the line or less at 1.35
times its measure, and every unprobed story was estimated again at the probe's ratios and cut
the same way where it passed 75 % (plan.md § Plan traps 1). Review round 6 measured US7's
renames on their lines and cut it once more, into US7 and US26.
