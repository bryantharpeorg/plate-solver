---
state: ready
depends_on_landed: ["042-imaging-run-page-and-mcp", "062-console-keeps-a-setup-checklist", "063-console-pages-share-a-frame", "069-observe-shows-one-target-first", "070-image-holds-the-run-first", "072-console-tracks-here-and-serves-the-stack", "075-focus-knows-tonights-optics", "077-imaging-plan-runs-the-night"]
---
<!--
Drafted 2026-12-14 by a spec session started from the plate-solver operator seat, at the owner's
ask (decision E3 of the doc "Imaging plan spec 077 decisions": the page spec next, alerts after
the ntfy trial), against `main` at bb1dee2f, where spec 077 merged as a draft (PR #603) and its
routes and view were read from its written contract. Re-anchored on 2026-12-19 on `main` at
807a6c19, where 077 has landed in full with its 079 amendment (#605): every route, view key, word,
alert and fixture this spec takes from 077 was re-read in 077's code and tests, the trio follows the
code where it differs from the contract, and every `path:line` was read at 807a6c19. Nothing was
built or run: there is no probe build (the owner, 2026-12-04). The owner's answers come from the
research note (`docs/research/2026-12-13-imaging-scheduler.md` § 9) and the Claude Docs "Night plan
decisions" and "Imaging plan spec 077 decisions"; the decisions this page raises are in § Owner
decisions (since answered). Cynical review round 1 (Lenses B and C; 2 blockers, 6 major, 27 minor) folded the
same day: two existing tests that list every fetched URL become owner approval 1; the browser
scenario of a failed rest answers an ended run; while a plan is active Image also hides the tools
that take the imaging camera (D7 asks 077 to guard them); D3 asks 077 for each target's live
progress; an ended plan is planned again before it starts; the Alerts list leaves out what the
state line says; each story writes its own fixtures; the page reuses `ImageRow`, `NumberField`,
the shared frame rig and the Step buttons' pattern. The owner answered the decisions doc the same
evening: L3 (tables), D3, D6, D7, D8 and approval 1 as recommended; D4 and D5 by notes of his own
(removing the last target clears the plan; the plan carries a choice to rest the telescope at its
end, and its stop asks whether still to rest only when that choice is on), which add two keys and
a route to D3's 077 amendment; L1 and L2 were drafted to (a) and (c). He agreed all of these, and
the reading of his two notes (doc row D9), later that evening; and a narrow review of the rest
change across this spec and the 077 amendment before either merges (doc row E3). Re-anchored on
077's landed code, with review round 2 folded (US4 split from US1, D13 raised and answered (b)),
and flipped to `ready` on 2026-12-19 at the owner's word, on `main` at 807a6c19.
-->
# Feature Specification: Image Holds the Imaging Plan

**Feature Branch**: `079-image-holds-the-imaging-plan`

**Created**: 2026-12-14

**Status**: Draft

**Input**: The owner wants to type several imaging targets, give each a share of the night, see
the night the console expects before pressing start, start it, and follow it from indoors on his
phone. Spec 077 gives the console an imaging plan with four routes and a view; this spec is the
page's half: on the Image page, the plan's list, the expected night with the disk it needs, the
start with its one setup question, whether to rest the telescope when the plan ends, progress
while it runs, the plan's own stop, and what a console restart left. Alerts to the phone are 078's.

## Clarifications

### Session 2026-12-14 (the owner's answers that bear on the page)

- Q: Where does the plan live? → A: In the console; it carries on with no page open (research
  note § 9, decision 2; 077 Clarifications). The page only reads it and asks for its four
  actions: set, start, stop, read.
- Q: What does the page show before the start? → A: The night's expected timeline, made by the
  console's own rule, with the disk the night needs against the free space, and `keep_subs` per
  target (B5; research note § 7 Disk). The page never runs the rule itself (§ Owner decisions,
  D3). So a plan is always started from `ready`, with its night shown: an ended plan offers `Plan
  this list again`, which sets the same list (`PUT`) and shows its new night, then Start.
- Q: What is a share? → A: A time (the run's stacking time, 5 to 720 minutes), "until it sets",
  or a sub count (B3; 077 FR-009: `duration_s` 300 to 43,200, `until_set` true, `subs` 1 to
  100,000).
- Q: The setup checklist? → A: Accepted once, when the plan starts (C3). 077 leaves the page's
  question to the page (077 Clarifications, "How is the setup checklist met today?"); the page
  asks it with the same three steps 077's MCP start asks for (`imaging_focus`, `line_up` and
  `darks_flats` not done, 077 FR-033), read from `GET /api/setup`
  (`crates/finder/web/src/api.ts:66-77`), and only when a session kind is set.
- Q: The rest, and the plan's own stop? → A: The owner's answer to 077's D2 ("Ask the user if
  they'd like to park the scope when stopping") and to this page's D5: "Too much focus on parking
  the scope. When creating or running an imaging plan it should give you an option to park when
  finished. If you click stop imaging, you should ask if they still want to park the scope." So
  the plan carries a choice, the checkbox `Rest the telescope when the plan ends` (`rest_at_end`,
  checked for a new plan), offered before the start and while the plan runs; with it checked the
  plan's stop asks once whether still to rest, and with it cleared the stop asks nothing and moves
  nothing more (077 FR-031: `{"rest": true|false}`; the choice is D3's amendment, § Owner
  decisions D5). The glossary's word is "rest" (077 FR-010: `_Avoid_: park`).
- Q: Lists or tables? → A: Tables (the owner's L2 note, § Owner decisions L3): before the start,
  `Targets` with Target, Share and Keeps and a Remove on each row; while the plan runs,
  `Progress` with Target (the share under the name), Stacked and Status, the target being imaged
  marked. A picture of each target's stack is a spec of its own after 077 and 079 land (D8): the
  console serves only the latest stack (`crates/finder/src/imaging/routes.rs:45-47`), though each
  run saves its own (`crates/finder/src/imaging/stack/service.rs:760-762`).
- Q: A console restart? → A: The plan carries on by itself, with a `restarted` alert (077 F2,
  FR-035). There is no resume route and so no resume control: the page shows the plan as the
  console answers it, its alerts included, and the run block keeps its pointer to an unfinished
  run's subs (`crates/finder/web/src/components/ImagingRunBlock.tsx:211-213`).
- Q: Which device? → A: The phone first, then the Surface; the Image page decluttered, one target
  or run first and the rest a row or More away (the owner, 2026-11-30, the console UX
  preferences behind 063, 069 and 070). Layout choices that need the owner's eye are § Owner
  decisions L1, L2 and L3.

### Session 2026-12-14 (what 077 and the code settle, as plain consequences)

- Q: What does the page read? → A: `GET /api/imaging/plan` answers the view or `null`, and a
  console built without a plan answers 409 `this console runs no imaging plan` (077 FR-031;
  `crates/finder/src/imaging/routes.rs:51-54`, `crates/finder/src/imaging/routes.rs:483-487`). The
  view holds `state` (`ready`, `waiting`, `running`, `paused`, `resting`, `ended`), `by` (`page`,
  `mcp` or null: who started it, which the page does not read), `items`, `current`, `rest`, `next`,
  `night`, `expected`, `disk`, `alerts`, `message`, `ended` and `rest_at_end`, every key present
  (077 FR-017; `crates/finder/src/imaging/plan.rs:295-309`). Writes answer the view at once (077
  FR-031); the plan's stop answers `null` when no plan is set
  (`crates/finder/src/imaging/plan.rs:754-767`); a refusal is 400 or 409 with the
  JSON `error`, as every console refusal (`crates/finder/web/src/api.ts:1314-1326`). A console
  older than 077 answers the route with the page's `index.html` at 200 (its catch-all for paths
  with no extension, `crates/finder/src/api.rs:2199-2210`), so the page takes only a JSON answer
  as served.
- Q: What does 077 not pin that the page needs? → A: FR-017 names each item's "share" but not
  its keys, names `expected` without its runs' keys, and drops the per-item expected stacking and
  "short" mark that FR-007 computes; and 077 adds a run's stacking to its target only when the run
  ends (077 FR-016), so the target being imaged reads 0 until then, for hours. § Owner decisions
  D3's small amendment to 077 (#605) landed with it, and the page reads it from 077's code
  (`crates/finder/src/imaging/plan.rs:191-208`, `crates/finder/src/imaging/plan.rs:818-915`):
  each item carries its share under the request's own key (`duration_s`, `until_set` or `subs`,
  the other two absent), `expected_s` and `short`, and its `stacked_s` and `stacked_subs` include
  the run in progress; `expected` is a list of runs `{item, start, stacking_from, end, until}`.
  `expected_s` is what the item will have stacked by the night's end, its stacking so far included
  (`crates/finder/src/imaging/plan/rule.rs:340-342`): on a `ready` plan, whose progress is zero,
  that is tonight's expected stacking. An `ended` or `resting` plan's view still projects
  `expected` from its kept night (`crates/finder/src/imaging/plan.rs:820-827`,
  `crates/finder/src/imaging/plan.rs:864-878`), so the page draws the night ahead only while the
  plan is `ready`; and with a refused night, `need_bytes` is `rule::disk_need` over no run, 0 when
  the imaging camera's exposure and frame size are known (`crates/finder/src/imaging/plan.rs:883-889`),
  so the page says the night's disk need only when it is over 0 (FR-012).
  The owner's D4 and D5 answers add to it: a `PUT` of `{"items":[]}` clears a plan that is not
  active and answers `null`; and the view carries
  `rest_at_end` (true for a new plan, kept when the list is set again), set by `PUT
  /api/imaging/plan/rest_at_end` with `{"rest_at_end": true|false}` while a plan is set, active or
  not, the end steps making the rest move only when it is true.
- Q: How does the page edit the list? → A: The console's list is the page's list: each Add or
  Remove sends the whole new list with `PUT /api/imaging/plan` and shows the view it answers, its
  expected night included. The page keeps only the Add form's own fields. Removing the last
  target sends `{"items":[]}`, which clears the plan (§ Owner decisions D4).
- Q: What may the page offer while a plan runs? → A: Only what 077's guard leaves open (077 D1,
  FR-030): the console's Stop, the plan's own stop, Track on while a run waits for it, and the
  focus pause's Check focus again and Go anyway (`POST /api/imaging/run/continue` is no motion
  start, `crates/finder/src/imaging/routes.rs:598-605`), and the rest choice, which moves nothing
  (D3's amendment). A stop of the current run ends the whole plan (077 FR-016), so the page offers
  one stop for imaging while a plan runs, the plan's own Stop imaging plan, and not the run's Stop
  imaging run (§ Owner decisions D5). The page lays itself out as during a run while a plan is
  active, the plan's block right after the stack's picture and before the run's (§ Owner
  decisions L2 (c)), and holds back the run's start, Centre and Nudge, which the console would
  refuse.
- Q: And the imaging camera between runs? → A: A run takes the imaging camera when it starts
  (`crates/finder/src/imaging/run.rs:789`), and any start is refused at once while another taker
  holds it (`crates/finder/src/imaging/mod.rs:888-895`); 077 ends the plan on a refused start,
  with the rest move (077 FR-019). While a plan waits, which can be hours, the Focus aid, darks
  and flats, and a stack would each hold the camera. So while a plan is active Image also hides
  the Focus and Calibration rows and More's Stack: during a plan's run, More's Stack would offer
  `Stop stacking`, which ends the run `stopped` and so the whole plan, as the observer's act
  (`crates/finder/src/imaging/run.rs:98`, 077 FR-016). 077 refuses those takers for every client
  while a plan is active (§ Owner decisions D7, 077 FR-039;
  `crates/finder/src/imaging/plan/console.rs:25-38`), but the run's own focus check and stack.
- Q: Which runs are the plan's? → A: Those whose `by` is `plan` (077 plan.md § Plan traps 9;
  `crates/finder/src/imaging/run.rs:85`), and the plan's motions' `by` is `plan` too
  (`crates/finder/src/imaging/plan/console.rs:131`). The page's types know `page` and `mcp`
  (`crates/finder/web/src/api.ts:579`,
  `crates/finder/web/src/api.ts:1100`); this spec adds `plan`, and the run's block says `Started
  by the imaging plan` as it says `Started by an MCP client`
  (`crates/finder/web/src/components/ImagingRunBlock.tsx:184`). Its ended card leaves out `Track
  is still on: the top bar's Stop stops the mount.` while a plan is active
  (`crates/finder/web/src/components/ImagingRunBlock.tsx:158`): that Stop would end the plan.
- Q: How often does the page read the plan? → A: Every second while a plan is active and every
  5 seconds otherwise, only while the page is visible, with the shared visible-only reader
  (`crates/finder/web/src/usePolling.ts:4-17`), as the checklist's reader uses it
  (`crates/finder/web/src/useSetup.ts:5-13`). 077 computes the expected night at each read, so a
  plan that is only set is read less often. A read that began before the page's last write is
  dropped, so an old list never comes back after an Add, a Remove or a stop.
- Q: Why not a row of Image tools? → A: 070's tests pin Image tools' rows: Focus, Centre and
  Calibration first and Camera & settings last (`crates/finder/web/src/components/ImageRows.test.tsx:22-27`,
  `crates/finder/web/src/components/ImageCamera.test.tsx:20`). That is not the reason for L1's
  recommendation (the place near the run's start is), but a row there would change those three
  tests (§ Owner decisions L1 (b)). The block's closed row is the same `ImageRow`
  (`crates/finder/web/src/components/ImageRows.tsx:11-53`) in a list of its own.
- Q: Which existing tests does the new read touch? → A: The Image rig and the older page tests
  answer every request with their imaging view (`crates/finder/web/src/test/image.ts:18-24`,
  `crates/finder/web/src/components/ImagingRunBlock.test.tsx:76-80`), so the page takes an answer
  for a plan only when it is an object with an `items` list; anything else reads as no plan, and
  those tests see one closed `Imaging plan` row and nothing else new. Two tests list every URL
  the page fetched (`crates/finder/web/src/components/CalibrationBlock.test.tsx:435-444`,
  `crates/finder/web/src/components/StackBlock.test.tsx:410-419`); the new read adds
  `/api/imaging/plan` to both lists. § Owner approvals 1 names their edit, which keeps their
  meaning.
- Q: Night mode? → A: Every block uses the page's existing ink, paper and red-only night tokens,
  as 070's do; each story that draws proves the page red at night in the browser. The share is
  chosen with buttons pressed one at a time, as the Nudge block's Step is
  (`crates/finder/web/src/components/NudgeBlock.tsx:101-112`), not with radio inputs, which the
  page draws nowhere and which Chromium rings in grey at night.

## Owner decisions

L1 to L3 and D3 to D12 were answered on 2026-12-14 in the Claude Doc "Imaging plan page spec 079
decisions", D10 to D12 (raised that evening by the narrow review of the rest choice, the owner's
E3) included. D13, raised on 2026-12-19 by the review at the re-anchor (round 2), was answered the
same day. Each
keeps the recommendation it was asked with, then the answer.

1. **L1: where does the plan live on Image when no plan has started?** (US1; FR-003.) (a) **One
   closed row, `Imaging plan`, right after the Imaging run block (and a retained run's picture),
   before Imaging frame; pressed, it opens the list, the night ahead and Start.** (b) A fifth row
   of Image tools, after Camera & settings (070's three row tests change). (c) A switch at the top
   of the Imaging run block, `One run` or `Imaging plan`, the plan replacing the run's form.
   **Recommendation: (a).** One row, beside the run's own start. "No plan has started" means a
   plan whose list is being set, or is set and waits for `Start imaging plan` (the owner asked).
   **Owner's answer (2026-12-14): (a).**
2. **L2: where is the plan while it runs?** (US3; FR-019.) (a) In the same place: the stack's
   picture and the current run's block come first, the plan's status, targets, alerts and Stop
   imaging plan right after. (b) It leads the page, right after the target, above the picture.
   (c) **The stack's picture, then the plan's block (its state line, the table `Progress` with
   each target's status and the one being imaged marked, its alerts, the rest choice and Stop
   imaging plan), then the run's block.** **Recommendation: (c)**, after the owner's note: "a
   table that lists each item in the imaging run, and then some way to show current status of the
   run, and bonus points for any sort of live stack view". The first screen holds the live stack,
   the table and each status; the run's stages follow one scroll down, and the top bar's Stop is
   always on screen. **Owner's answer (2026-12-14): (c).**
3. **L3: lists or tables?** (US1, US3; FR-004, FR-016.) **Tables: before the start, `Targets`
   with Target, Share and Keeps and a Remove on each row; while the plan runs, `Progress` with
   Target (the share under the name), Stacked and Status, the row of the target being imaged
   marked. The words in the cells stay the console's.** **Owner's answer (2026-12-14): agree.**
4. **D3: does 077 serve the page's JSON?** (All stories.) (a) **A small amendment to 077 before
   either flips: each item in the view carries its share under the request's own key
   (`duration_s`, `until_set` or `subs`, the other two absent), `expected_s` (its expected
   stacking tonight) and `short` (FR-007's mark); its `stacked_s` and `stacked_subs` include the
   run in progress; `expected` is a list of runs `{item, start, stacking_from, end, until}`.**
   (b) No amendment: the page sums each item's expected runs and compares them with its share
   itself (a second copy of 077's "done" rule), and shows the target being imaged without a
   number until its run ends. **Recommendation: (a).** One rule, in the console; the amendment
   adds no behaviour: `rule::expected` already computes both marks per item (077 plan.md § The
   rule), and 077 already keeps the run in progress's stacking at least once a minute for its file
   (077 FR-034). **Owner's answer (2026-12-14): (a).** D4 and D5 below add to it.
5. **D4: can the list be emptied?** (US1; FR-007.) (a) No: Remove is offered while the list holds
   two or more targets; one target is replaced by adding another first. (b) 077 adds `DELETE
   /api/imaging/plan` and the page offers Clear. **Recommendation: (a).** **Owner's answer
   (2026-12-14): neither: "If someone deletes the last item, maybe it just deletes the entire
   imaging run entry?" So Remove is on every target, and removing the last clears the plan. D3's
   amendment makes it a `PUT` of `{"items":[]}`, refused while a plan is active as every set is,
   answering `null`: no new route, and the page's one rule for Remove stays.** The owner agreed
   this reading the same day.
6. **D5: is the run's own Stop imaging run offered while a plan runs?** (US2, US3; FR-014,
   FR-018, FR-019.) (a) No: while a plan is active, Image offers the plan's Stop imaging plan (with
   its rest question) and the top bar's Stop. A stop of the current run alone would end the plan
   and rest the telescope (077 FR-016), and there is no "skip to the next target" in 077. (b) Keep
   it, worded `Stop this run and end the plan`. **Recommendation: (a).** **Owner's answer
   (2026-12-14): disagree: "Too much focus on parking the scope. When creating or running an
   imaging plan it should give you an option to park when finished. If you click stop imaging, you
   should ask if they still want to park the scope." Read as: the plan carries `rest_at_end`,
   the checkbox `Rest the telescope when the plan ends`, checked for a new plan, offered before
   the start and while the plan runs; 077's end steps make the rest move only when it is checked
   (D3's amendment). While a plan runs the page offers one stop for imaging, Stop imaging plan:
   with the box checked it asks `Still rest the telescope?`, and with it cleared it stops at once,
   with `rest` false. The run's own Stop imaging run stays hidden, since under 077 it ends the
   whole plan.** The owner agreed this reading the same day (doc row D9).
7. **D6: which stories build on Sol?** (plan.md § Builders.) **Recommendation: US1 on Sol (the
   types, the reader, the rig and fixtures every later story uses, and the contract the re-anchor
   checks) and US3 on Sol (what Image holds back while a plan runs, its layout, and the stop, in
   070's two densest files); US2 on Ergo, beside US3.** One Sol build at a time: US1, then US3
   beside US2. **Owner's answer (2026-12-14): agree.**
8. **D7: does 077's guard also keep the imaging camera for the plan?** (077; this page hides the
   tools either way, FR-019.) (a) **Yes, a second small amendment to 077: while a plan is active,
   the focus aid, darks and flats, a stack and an imaging frame are refused for every client (page,
   Tools page, MCP) with `an imaging plan is running: stop it first`, as motion is (077 D1). The
   cost: no focus by hand between targets; each run's own focus check stays.** (b) No: only this
   page hides them; an MCP client or the Tools page can still take the camera between runs, and the
   plan's next start is then refused and the night ends with the rest move. **Recommendation:
   (a).** One rule: the plan owns the mount and the imaging camera while it runs. **Owner's
   answer (2026-12-14): (a).**
9. **D8: does the plan's table show a small picture of each target's stack?** (US3.) **Yes, as a
   spec of its own after 077 and 079 land: a finished run's picture needs a new console route and
   a field in the plan's view (the console serves only the latest stack,
   `crates/finder/src/imaging/routes.rs:45-47`). Until then the current target's live stack stays
   the page's big picture, and `Progress` has no picture column.** **Owner's answer
   (2026-12-14): agree.**
10. **D10: does the page warn when the rest is cleared?** (US2, US3; FR-014, FR-018.) (a) **Yes,
    one line under the cleared box, before Start and while the plan runs: `At the plan's end the
    telescope stays where it points, with Track off: cap the tube before sunrise.`** (b) No line;
    the ending's own words say to cap the tube, at the end. **Recommendation: (a).** The tube left
    where it points at dawn is the hazard the rest exists for (077's research note, its one
    blocker); the plan sets the last target late, often in the east, and 078's alert to the phone
    is not built. One quiet line, only while cleared, is the least that says so at the moment of
    choice. **Owner's answer (2026-12-14): (a).**
11. **D11: does each new night start resting?** (077 FR-038; this page shows it.) (a) **Yes: the
    choice is kept while a list is edited before Start, and comes back checked when a list is set
    on an ended plan (`Plan this list again`).** (b) The choice is kept across nights until
    changed. **Recommendation: (a).** A box cleared for one night does not silently carry into the
    next, and an MCP client, which sees no box, starts a plan that rests. **Owner's answer
    (2026-12-14): (a).**
12. **D12: which 077 story builds the rest choice?** (077 plan.md § Builders.) (a) **US4, on Ergo
    as the owner placed it (G1): it owns the ending's words; the choice adds one condition to the
    end steps, pinned by four scenarios. US4 is then 106 % of the size line, US5 107 % and US3
    119 % (a warning over 64 KiB, the refusal at 128 KiB).** (b) Move it to US7 (Sol), which takes
    its route and file: US7 near 112 %, US4 back to 91 %. **Recommendation: (a).** **Owner's
    answer (2026-12-14): (a).**
13. **D13: does `Alerts` show earlier nights' alerts?** (US3; FR-017; 092.) 077 keeps a plan's
    alerts when its list is set again and when it starts, and drops them only when the list is
    emptied (`crates/finder/src/imaging/plan.rs:680-692`, `crates/finder/src/imaging/plan.rs:722-725`;
    077 FR-018: appended, never removed). `Alerts` lists every one, newest first, with its time and
    no date, so from the second night last night's `plan_ended` and `rest_failed` sit under
    tonight's plan, and FR-017 leaves an old alert out only when its words are tonight's state line.
    (a) Keep: every kept alert shows; last night's rest failure can show under tonight's rested
    plan; no cost. (b) **Tonight only, at the console: 092, which already changes `Plan::start` for
    its P2, makes Start drop the carried alerts (one line), so 077 FR-018's "never removed" becomes
    "kept until the next start"; here only plan.md § Plan traps 13's sentence changes. 078, when it
    is drafted, must then push each alert as it is added.** (c) Tonight only, on the page: a
    `started_at` key in the view (092 or a follow-up) and FR-017 keeping only alerts at or after
    it; a time window on the page alone fails, since an interrupted ending is stamped at the
    restart, at any hour (`crates/finder/src/imaging/plan.rs:585-605`). **Recommendation: (b)**; it
    lands in 092, which the seat amends. **Owner's answer (2026-12-19): (b).**

## Owner approvals

Flipping this spec to `ready` approves the decisions above and the following. No golden,
recorded fixture, `scripts/ci/`, `.github/`, `deny.toml`, `ergane.yaml`, `CODEOWNERS`,
`playwright.config.ts`, `package.json` or `package-lock.json` changes; nothing under
`crates/finder/src` (the console) changes; no dependency is added. Existing page files change only
as plan.md § Project Structure lists.

1. **Two existing tests learn to leave the plan's read out of their URL lists** (US1). Each lists
   every URL the page fetched to prove that a write is followed by one imaging read; the plan's
   reader adds `/api/imaging/plan` on mount. In
   `crates/finder/web/src/components/CalibrationBlock.test.tsx:435` and
   `crates/finder/web/src/components/CalibrationBlock.test.tsx:440-444`, and in
   `crates/finder/web/src/components/StackBlock.test.tsx:410` and
   `crates/finder/web/src/components/StackBlock.test.tsx:415-419`, the list is read as
   `fetch.mock.calls.map(([url]) => String(url)).filter((url) => url !== "/api/imaging/plan")`;
   the expected lists are unchanged. Both keep their meaning: the write, then one imaging read, in
   that order. No other existing test changes. **Owner's answer (2026-12-14): agree.**

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The page's Vitest scenarios run in `npm test` and its browser scenarios
  in `CI=1 npm run e2e`, in `crates/finder/web`. No scenario needs hardware or a network, and no
  test downloads anything.
- **The plan rig** (`crates/finder/web/src/test/imagePlan.ts`; US1 writes it and no later story
  does): `imagePlan(plan, options?)`, with `plan` any JSON (`unknown`), calls the shared frame
  rig's `stub()` (`crates/finder/web/src/test/frame.ts:237-310`), which answers `"<method>
  <path>"` keys, a sequence's last answer repeated: `GET /api/imaging/plan` with `plan` at status
  `options.planStatus` (default 200), or the sequence `options.plans`; `GET /api/imaging` with
  `options.view` (default READY); `GET /api/setup` with `{"setup": options.setup}` when given,
  else the frame rig's own setup `N`, which has no kind (`crates/finder/web/src/test/frame.ts:198-200`);
  and every key of `options.answers` (a status and a JSON body) as given, writes by default 200
  with `plan`. `options.held` names one write (`<method> <path>`) whose answer waits until the
  test calls the rig's `release()`. It renders `<ImagingPage night={false} onBack={() => {}}
  session={options.session} />` with real timers and returns the render, `stub()`'s `fetch` (every
  request with its method, URL and body) and `release`. A scenario finds its first element with
  `findBy…` (the first read). **Presses** means `fireEvent.click`; **types** means
  `fireEvent.change`.
- **The fixtures.** `TIME` is `Date.parse("2026-01-16T02:00:00Z") / 1000`
  (`crates/finder/web/src/test/imageViews.ts:14`); `T+n` is `TIME + n`. READY, FOCUSED,
  V_STACKING, STACKING, V_PAUSED and PAIRED are 070's (`crates/finder/web/src/test/imageViews.ts:15-43`,
  `crates/finder/web/src/test/imageViews.ts:44-47`, `crates/finder/web/src/test/imageViews.ts:119-127`,
  `crates/finder/web/src/test/imageViews.ts:211-217`, `crates/finder/web/src/test/imageViews.ts:210`,
  `crates/finder/web/src/test/imageViews.ts:88`). Each story writes the fixtures only it uses, in its own
  file that imports no test library and, at run time, only `crates/finder/web/src/test/imageViews.ts`
  and US1's file, so the browser tests import them too. A fixture built from another keeps its
  `message` unless given: the page reads a plan's `message` only for a refused night (FR-013).
  - **US1's** (`crates/finder/web/src/test/planViews.ts`). **M45**, **M42** and **NGC** are items:
    M45 `{"target":"M45","name":"M45","duration_s":3600,"keep_subs":true,"stacked_s":0,
    "stacked_subs":0,"runs":0,"failures":0,"done":false,"expected_s":3600,"short":false}`; M42
    `{"target":"M42","name":"M42","until_set":true,"keep_subs":false,…,"expected_s":12000,
    "short":false}`; NGC `{"target":"NGC 752","name":"NGC 752","subs":200,"keep_subs":true,…,
    "expected_s":1500,"short":true}` (`…` the same zero progress as M45). **PLAN_READY** is
    `{"state":"ready","by":null,"items":[M45,M42,NGC],"current":null,"rest":{"alt_deg":16,"az_deg":0},
    "rest_at_end":true,"next":null,"night":{"end":T+31446,"sunrise":T+37171},"expected":[{"item":0,"start":T+0,
    "stacking_from":T+240,"end":T+3840,"until":"share"},{"item":1,"start":T+3840,"stacking_from":
    T+4080,"end":T+16080,"until":"set"},{"item":2,"start":T+16080,"stacking_from":T+16320,"end":
    T+17820,"until":"set"}],"disk":{"need_bytes":22024000000,"free_bytes":950300000000},
    "alerts":[],"message":"Imaging plan ready.","ended":null}`. **PLAN_ONE** is PLAN_READY with
    the items `[M45]` and its first expected run alone. **PLAN_RUNNING** is PLAN_READY with
    `"state":"running"`, `"by":"page"`, `"message":"Imaging plan running."`, M45 with `stacked_s`
    3600, `stacked_subs` 360, `runs` 1 and `done` true (its `expected_s` stays 3600, its stacking so
    far); M42 with
    `stacked_s` 1800 and `stacked_subs` 180 (its run in progress); `"current":{"item":1,"target":
    "M42","run":"2026-01-16T03-04-00Z-M42","stacking_since":T+4080}`; `expected` its second and
    third runs; and `"alerts":[{"kind":"focus_pause","at":T+3960,"message":"Focus needs you on
    M42: going on anyway in 5 minutes."}]`. **V_PLAN_STACKING** is V_STACKING with its run's `by`
    `plan`.
  - **US2's** (`crates/finder/web/src/test/planNightViews.ts`). **PLAN_FULL** is PLAN_READY with
    `free_bytes` 12000000000; **PLAN_NO_FREE** with `free_bytes` null; **PLAN_NO_NEED** with
    `need_bytes` null; **PLAN_OVER** with `"night":null,"expected":[]`, each item's `expected_s` 0
    and `short` false, `need_bytes` 0 (077 FR-041 for a refused night: `rule::disk_need` over no
    run, `crates/finder/src/imaging/plan.rs:883-889`) and
    `"message":"the night is over: astronomical dawn has passed"`. **PLAN_ENDED** is PLAN_READY
    with `"state":"ended"`, its `expected` kept (an ended plan's view still projects its night,
    `crates/finder/src/imaging/plan.rs:864-878`), `"ended":{"reason":"plan_stopped","at":T+5000,
    "message":"The imaging plan was stopped. Track is off; the telescope was not moved. Cap the
    tube before sunrise.","rested":false}` and that message as a `plan_ended` alert at T+5000.
    **SETUP_UNSET** is `{"needs_kind":true,"simulated":true,"steps":[],"next":null,"counts":
    {"done":0,"of":0},"resets":[]}`. **SETUP_OPEN** is `{"kind":"imaging","needs_kind":false,
    "simulated":true,"steps":[{"id":"imaging_focus","state":"not_done","reason":null,
    "unavailable":null},{"id":"line_up","state":"done","reason":null,"unavailable":null},{"id":
    "darks_flats","state":"not_done","reason":null,"unavailable":null}],"next":"imaging_focus",
    "counts":{"done":1,"of":3},"resets":[]}`.
  - **US3's** (`crates/finder/web/src/test/planRunViews.ts`). **PLAN_SOUTH** is PLAN_RUNNING with
    `rest.az_deg` 180. **PLAN_RESTARTED** is PLAN_RUNNING with a second alert `{"kind":
    "restarted","at":T+6000,"message":"The console restarted while the imaging plan ran; it
    carries on."}`. **PLAN_WAITING** is PLAN_RUNNING with `"state":"waiting"`, `"current":null`, M42
    with `stacked_s` 12000, `runs` 2 and `failures` 1, `"next":{"at":T+16200}` and `expected`
    `[{"item":2,"start":T+16200,"stacking_from":T+16440,"end":T+17820,"until":"set"}]`.
    **PLAN_NO_CURRENT** is PLAN_RUNNING with `"current":null`. **PLAN_PAUSED** is PLAN_WAITING
    with `"state":"paused"`, `"next":{"at":T+9900}` (the next retry, P + 900 s,
    `crates/finder/src/imaging/plan.rs:1236-1241`) and a second alert `{"kind":"plan_paused",
    "at":T+9000,"message":"Two runs in a row saved no stack: Track is off, and the plan tries again
    every 15 minutes for up to 90 minutes."}`. **PLAN_RESTING** is PLAN_WAITING with
    `"state":"resting"` and `"next":null`. **PLAN_DONE** is PLAN_WAITING with `"state":"ended"`,
    `"next":null`,
    `"expected":[]`, `"ended":{"reason":"night_end","at":T+31446,"message":"Astronomical dawn: the
    imaging plan ended. The telescope rests due north at 16°, with the cooler off.","rested":true}`
    and that message as a second alert, `plan_ended` at T+31446. **PLAN_CAP** is PLAN_DONE with
    `"ended":{"reason":"done","at":T+17900,"message":"Every target has had its share, or none can
    run again tonight: the imaging plan ended. The rest move failed: the night has no sync yet. Cap
    the tube before sunrise.","rested":false}` and the alerts `[focus_pause, {"kind":"plan_ended",
    "at":T+17900,"message":<that ending message>}, {"kind":"rest_failed","at":T+17900,"message":
    "The rest move failed: the night has no sync yet. Cap the tube before sunrise."}]`.
    **PLAN_INTERRUPTED** is PLAN_DONE with `"ended":{"reason":"interrupted","at":T+40000,
    "message":"The console restarted after the imaging plan's night; the plan was not resumed and
    nothing moved. Cap the tube.","rested":false}` (`crates/finder/src/imaging/plan.rs:34`) and the
    alerts `[focus_pause, {"kind":"restarted","at":T+40000,"message":<that ending message>}]`.
    **V_PLAN_ENDED** is READY with the run STACKING
    given `"state":"ended"`, `"by":"plan"`, `"message":"Imaging run ended: M42 is too low."`,
    `"folder":"runs/2026-01-16T03-04-00Z-M42"` and `"ended":{"reason":"too_low","at":T+16080,
    "message":"Imaging run ended: M42 is too low.","saved":true,"track_on":true}`.
    **V_PLAN_PAUSED** is V_PAUSED with its run's `by` `plan`. **V_UNFINISHED** is READY with
    `"unfinished_run":"runs/2026-01-16T03-04-00Z-M42"`.
- **A time element** is asserted by its `dateTime` (an ISO string, so the scenarios hold in any
  time zone); its text is `toLocaleTimeString(undefined, {hour: "2-digit", minute: "2-digit"})`,
  as the Focus row's is (`crates/finder/web/src/components/ImageRows.tsx:57-66`).
- **The simulate console** is the Playwright project `simulate`'s server, which runs every
  `e2e/image-*.spec.ts` one at a time (`crates/finder/web/playwright.config.ts:76-94`). **Set in
  the browser** means 070's `setInBrowser` (`crates/finder/web/e2e/image.ts:10-21`): the session's
  site at latitude 40°, longitude −75°, target `M42`, minimum altitude 15°, then `/imaging`, with
  night off at every load (`crates/finder/web/e2e/image.ts:15`). **Answered P** means the test
  answers `GET /api/imaging/plan` (that path, no query) with P's JSON by `page.route`; **answered
  V** for an imaging view means 070's `answerImaging` (`crates/finder/web/e2e/image.ts:24-40`);
  every other request reaches the console. Browser locators are scoped to the region `Imaging
  plan` or use `exact: true`, as 070's are, since the run block has `Minutes to stack` and `Keep
  every sub` too.
- **The page's fit and its count of pixels off night red** use 063's browser helpers `fits`,
  `offRed` and `enableNight`, which 070 re-exports (`crates/finder/web/e2e/frame.ts:3-37`,
  `crates/finder/web/e2e/image.ts:7`); each scenario that uses them spells out what it counts.
- **Oracles.** The fixtures above, 077's field names and words (each cited, as 077's code serves
  them), today's page words
  (each cited) and the words of these scenarios. No expected value comes from page code.

### User Story 1 - Image holds the imaging plan's list (Priority: P1)

As the owner, I want one row on the Image page that opens my imaging plan's targets as a table,
each with its share and whether it keeps every sub, where I can remove targets and see the
console's refusals in its own words.

**Why this priority**: every later story draws inside this block, reads the plan through its
types and reader, and places its rest choice.

**Independent Test**: `crates/finder/web/src/components/ImagingPlanBlock.test.tsx`,
`crates/finder/web/src/components/RestChoice.test.tsx` and `crates/finder/web/src/planWords.test.ts`,
new, in `npm test`, with the two existing tests of § Owner approvals 1;
`crates/finder/web/e2e/image-plan-list.spec.ts`, new, on the simulate console, in `CI=1 npm run e2e`.

**Acceptance Scenarios**:

1. **Given** the plan rig with the plan `null`, **When** a committed test waits for the button
   `Imaging plan`, **Then** the button has `aria-expanded` false and its description is the text
   `no targets`; it follows the region `Imaging run` and comes before the region `Imaging frame`
   in the document; and no region `Imaging plan` is shown.
2. **Given** the plan rig whose `GET /api/imaging/plan` answers 409 with
   `{"error":"this console runs no imaging plan"}`, **When** a committed test waits for the
   region `Imaging run` and for the rig to have answered one `GET /api/imaging/plan`, **Then** no
   button `Imaging plan` and no region `Imaging plan` are shown.
3. **Given** the plan rig whose `GET /api/imaging/plan` answers READY (an imaging view, which has
   no `items`), **When** a committed test waits for the button `Imaging plan`, **Then** its
   description is the text `no targets`.
4. **Given** the plan rig with PLAN_READY, **When** a committed test presses `Imaging plan`,
   **Then** the button's description before the press is the text `3 targets · ready`; the table
   `Targets` in the region has the column headers `Target`, `Share` and `Keeps` and three rows
   under them, whose first three cells read, in order, `M45`, `1 h` and `every sub`; `M42`, `until
   it sets` and `stack only`; and `NGC 752`, `200 subs` and `every sub`; and the rows hold, in
   order, the buttons `Remove M45`, `Remove M42` and `Remove NGC 752`.
5. **Given** the plan rig with PLAN_READY and the region open, **When** a committed test presses
   `Remove M42`, **Then** exactly one `PUT /api/imaging/plan` is sent, with the body
   `{"items":[{"target":"M45","duration_s":3600,"keep_subs":true},{"target":"NGC 752","subs":200,"keep_subs":true}]}`.
6. **Given** the plan rig with PLAN_ONE whose `PUT /api/imaging/plan` answers 200 with `null`, and
   the region open, **When** a committed test presses `Remove M45`, **Then** exactly one
   `PUT /api/imaging/plan` is sent, with the body `{"items":[]}`; and once it is answered the region
   holds no table `Targets`, and the button `Imaging plan`'s description is the text `no targets`.
7. **Given** the plan rig with PLAN_READY whose `PUT /api/imaging/plan` answer is held
   (`options.held`) until the test releases it, **When** a committed test presses `Remove M45`,
   **Then** while the answer is held the buttons `Remove M42` and `Remove NGC 752` are disabled, and
   after it is released they are enabled; and with PLAN_READY whose `PUT /api/imaging/plan` answers
   409 with `{"error":"an imaging plan is running: stop it first"}`, pressing `Remove M45` shows an
   alert in the region with the text `an imaging plan is running: stop it first`.
8. **Given** the plan rig with PLAN_RUNNING and the view V_PLAN_STACKING, **When** a committed test
   waits for the region `Imaging plan`, **Then** no button `Imaging plan` is shown, the region has a
   level-2 heading `Imaging plan`, and it holds no table `Targets`.
9. **Given** the plan rig with the plan `null` and the view V_STACKING (a run the page started,
   stacking), **When** a committed test waits for the region `Imaging run`, **Then** no button
   `Imaging plan` and no region `Imaging plan` are shown.
10. **Given** `span` of `crates/finder/web/src/planWords.tsx`, **When** a committed test asks it
    for 0, 59, 1800, 3600, 5400 and 43200 seconds, **Then** it answers `0 min`, `0 min`, `30 min`,
    `1 h`, `1 h 30 min` and `12 h`.
11. **Given** the simulate console set in the browser at 412 by 915, answered PLAN_READY, **When**
    a committed test presses `Imaging plan`, screenshots the whole page by day, turns the switch
    `Night mode: red and black` on and screenshots it again, **Then** the day screenshot has more
    than 10,000 pixels off night red (a pixel is off night red when its red is over 226 or its
    green or blue is over 0) and the night screenshot has none.
12. **Given** `RestChoice` of `crates/finder/web/src/components/RestChoice.tsx` rendered alone with
    PLAN_READY, a `show` that records what it is given, and a `fetch` whose answer the test holds
    until it releases it, **When** a committed test presses the checkbox
    `Rest the telescope when the plan ends`, **Then** the checkbox is checked before the press, with
    no text `cap the tube before sunrise`; exactly one `PUT /api/imaging/plan/rest_at_end` is sent,
    with the body `{"rest_at_end":false}`; while its answer is held the checkbox is disabled and
    `onPending` was last given true; once it is released with PLAN_READY whose `rest_at_end` is
    false, `show` is given that view and `onPending` false; rendered with that view, the checkbox is
    not checked and the text
    `At the plan's end the telescope stays where it points, with Track off: cap the tube before sunrise.`
    is shown under it; rendered with `disabled`, the checkbox is disabled; and a 409 answer
    `{"error":"the imaging plan is ending or has ended"}` shows that text as an alert.

---

### User Story 2 - Image shows the night ahead and starts the plan (Priority: P1)

As the owner, before I press start, I want to see when each target will run, which will fall
short, and whether the disk holds the night; choose whether the telescope rests when the plan
ends; then start the plan with one question about the setup steps I have not done.

**Why this priority**: the owner's B5: an over-full or badly ordered list shows itself before the
night is spent. Without the start, nothing runs.

**Independent Test**: `crates/finder/web/src/components/PlanNight.test.tsx`, new, in `npm test`
(US2-S11 reads `DESIGN.md` and `.impeccable/design.json` there);
`crates/finder/web/e2e/image-plan-night.spec.ts`, new, on the simulate console, in `CI=1 npm run
e2e`.

**Acceptance Scenarios**:

1. **Given** the plan rig with PLAN_READY and the region `Imaging plan` open, **When** a
   committed test reads the list `The night ahead`, **Then** it holds three items in order; each
   holds two time elements, whose `dateTime`s are `2026-01-16T02:00:00.000Z` and
   `2026-01-16T03:04:00.000Z`, `2026-01-16T03:04:00.000Z` and `2026-01-16T06:28:00.000Z`, and
   `2026-01-16T06:28:00.000Z` and `2026-01-16T06:57:00.000Z`; and their texts end `M45 · until
   its share is done`, `M42 · until it sets` and `NGC 752 · until it sets`.
2. **Given** the plan rig with PLAN_READY and the region open, **When** a committed test reads the
   region, **Then** it holds a paragraph whose text begins `Astronomical dawn at ` with a time
   element of `dateTime` `2026-01-16T10:44:06.000Z` and then `; sunrise at ` with a time element of
   `dateTime` `2026-01-16T12:19:31.000Z`.
3. **Given** the plan rig with PLAN_READY and the region open, **When** a committed test reads the
   region, **Then** it holds the text `NGC 752 falls short: about 25 min of stacking expected.`
   and no text `Every target gets its share.`; and with PLAN_ONE instead, it holds the text `Every
   target gets its share.`; and with PLAN_READY whose NGC 752 has `expected_s` 0, it holds the
   text `NGC 752 gets no run tonight.`
4. **Given** the plan rig with PLAN_READY and the region open, **When** a committed test reads the
   region, **Then** it holds a status with the text `The night needs about 22.0 GB; 950.3 GB is
   free.`; with PLAN_FULL an alert with the text `The night needs about 22.0 GB, but only 12.0 GB
   is free.`; with PLAN_NO_FREE a status with the text `The night needs about 22.0 GB; free space
   is unknown.`; and with PLAN_NO_NEED no text beginning `The night needs`.
5. **Given** the plan rig with PLAN_OVER and the region open, **When** a committed test reads the
   region, **Then** it shows an alert with the text `the night is over: astronomical dawn has
   passed`, no list `The night ahead` and no text beginning `The night needs`.
6. **Given** the plan rig with PLAN_READY, the setup SETUP_UNSET, and the region open, **When** a
   committed test presses `Start imaging plan`, **Then** exactly one `POST
   /api/imaging/plan/start` is sent, with the body `{}`, after one `GET /api/setup`.
7. **Given** the plan rig with PLAN_READY, the setup SETUP_OPEN, and the region open, **When** a
   committed test presses `Start imaging plan`, **Then** no `POST /api/imaging/plan/start` is
   sent; the region holds a group `Not done on Start` with the text `Not done on Start: Focus the
   imaging camera, Darks & flats. Start the imaging plan anyway? Its runs will not ask again.` and
   buttons `Start anyway` and `Not now`; pressing `Start anyway` sends exactly one `POST
   /api/imaging/plan/start` with the body `{}`; and in a second render, pressing `Not now`
   removes the group and sends no `POST`.
8. **Given** the plan rig with PLAN_READY whose `POST /api/imaging/plan/start` answers 409 with
   `{"error":"an imaging run is running: stop it first"}`, **When** a committed test presses
   `Start imaging plan`, **Then** the region shows an alert with the text `an imaging run is
   running: stop it first`.
9. **Given** the plan rig with PLAN_ENDED, **When** a committed test waits for the region
   `Imaging plan`, **Then** it holds a button `Plan this list again` and no button `Start imaging
   plan` and no list `The night ahead`; pressing `Plan this list again` sends exactly one `PUT
   /api/imaging/plan` with the body
   `{"items":[{"target":"M45","duration_s":3600,"keep_subs":true},{"target":"M42","until_set":true,"keep_subs":false},{"target":"NGC 752","subs":200,"keep_subs":true}]}`;
   and with PLAN_RUNNING the region holds neither button; and with PLAN_ENDED it holds no checkbox
  `Rest the telescope when the plan ends`.
10. **Given** the simulate console set in the browser at 390 by 844 answered PLAN_FULL, **When** a
    committed test presses `Imaging plan`, waits for the list `The night ahead`, screenshots the
    whole page by day, turns the switch `Night mode: red and black` on and screenshots it again,
    **Then** the button `Start imaging plan` is visible, the page's `scrollWidth` is at most the
    viewport's width, the day screenshot has more than 10,000 pixels off night red (a pixel is off
    night red when its red is over 226 or its green or blue is over 0) and the night screenshot
    has none.
11. **Given** `DESIGN.md` and `.impeccable/design.json`, **When** a committed test reads them,
    **Then** `DESIGN.md` holds the line `### Imaging plan — built` once, after the line
    `### Imaging run — built`, and the texts `one closed row after Imaging run`, `the
    table Targets`, `The night ahead`, `Rest the telescope when the plan ends`, `Start imaging
    plan`, `Plan this list again`, `Not done on Start`, `the table Progress`, `Stop imaging plan`,
    `Still rest the telescope?`, `cap the tube before sunrise` and `Started by the imaging plan`;
    its section `### Imaging page —
    built` holds the texts `Imaging run, Imaging plan, Imaging frame` and `before the Imaging run
    block`; and the design file's components hold one entry named `Imaging plan`.
12. **Given** the plan rig with PLAN_READY and the region open, **When** a committed test reads
    the region, **Then** it holds a checkbox `Rest the telescope when the plan ends`, checked,
    before the button `Start imaging plan` in the document; pressing it sends exactly one `PUT
    /api/imaging/plan/rest_at_end` with the body `{"rest_at_end":false}`; the region holds no text
    `cap the tube before sunrise`; and with PLAN_READY whose `rest_at_end` is false, the checkbox
    is not checked, the region holds the text `At the plan's end the telescope stays where it
    points, with Track off: cap the tube before sunrise.`, and pressing it sends the body
    `{"rest_at_end":true}`.

---

### User Story 3 - Image follows the running plan and stops it (Priority: P1)

As the owner indoors, I want the page to show the live stack and then a table of my targets,
how far each has got and which is being imaged, and what the plan has had to tell me; to change
whether the telescope rests when the plan ends; to stop it, asked whether still to rest only
when it would; and to offer nothing that would end the night by mistake while it runs.

**Why this priority**: following the night from indoors is the point of the plan.

**Independent Test**: `crates/finder/web/src/components/PlanProgress.test.tsx`, new, in `npm
test`; `crates/finder/web/e2e/image-plan-run.spec.ts`, new, on the simulate console, in `CI=1 npm
run e2e`.

**Acceptance Scenarios**:

1. **Given** the plan rig with PLAN_RUNNING and the view V_PLAN_STACKING, **When** a committed
   test waits for the region `Imaging plan`, **Then** it holds a status whose text begins
   `Imaging M42, target 2 of 3. Until ` with one time element of `dateTime`
   `2026-01-16T06:28:00.000Z`; the table `Progress` has the column headers `Target`, `Stacked` and
   `Status` and three rows under them: the first's Target cell holds the texts `M45` and `1 h`,
   its Stacked cell reads `1 h of 1 h` and its Status cell `done`; the second's Target cell holds
   `M42` and `until it sets`, its Stacked cell reads `30 min` and its Status cell `imaging now`;
   the third's Target cell holds `NGC 752` and `200 subs`, its Stacked cell reads `0 of 200` and
   its Status cell is empty; the second row alone has `aria-current` `true`; and the region
   `Imaging plan` comes before the region `Imaging run` in the document.
2. **Given** the plan rig with PLAN_WAITING, **When** a committed test waits for the region,
   **Then** it holds a status whose text is `Waiting: NGC 752 can start at ` followed by one time
   element of `dateTime` `2026-01-16T06:30:00.000Z` and a full stop; the table `Progress`'s second
   row's Stacked cell reads `3 h 20 min` and its Status cell `1 failed run`, and no row has
   `aria-current`; and with PLAN_NO_CURRENT instead, the status's text is `Waiting for the next
   target.`
3. **Given** the plan rig with PLAN_PAUSED, **When** a committed test waits for the region,
   **Then** it holds an alert with the text `Two runs in a row saved no stack: Track is off, and
   the plan tries again every 15 minutes for up to 90 minutes.`, and the list `Alerts` holds one
   item, whose text ends `Focus needs you on M42: going on anyway in 5 minutes.`; and with
   PLAN_RESTING it holds a status with the text `The imaging plan is ending.` and no button `Stop
   imaging plan`.
4. **Given** the plan rig with PLAN_DONE, **When** a committed test waits for the region, **Then**
   it holds a status with the text `Astronomical dawn: the imaging plan ended. The telescope rests
   due north at 16°, with the cooler off.`; with PLAN_CAP an alert with the text `Every target has
   had its share, or none can run again tonight: the imaging plan ended. The rest move failed: the
   night has no sync yet. Cap the tube before sunrise.`, and the text `Cap the tube before sunrise.`
   appears in the region once; and with PLAN_INTERRUPTED an alert with the text `The console
   restarted after the imaging plan's night; the plan was not resumed and nothing moved. Cap the
   tube.`, which appears in the region once.
5. **Given** the plan rig with PLAN_RESTARTED and the view V_PLAN_STACKING, **When** a committed
   test waits for the region, **Then** the list `Alerts` holds two items, the first holding a time
   element of `dateTime` `2026-01-16T03:40:00.000Z` and the text `The console restarted while the
   imaging plan ran; it carries on.`, the second a time element of `dateTime`
   `2026-01-16T03:06:00.000Z` and the text `Focus needs you on M42: going on anyway in 5
   minutes.`; its status still begins `Imaging M42, target 2 of 3.`; and the region holds no
   button whose name begins `Resume`.
6. **Given** the plan rig with PLAN_RUNNING (its `rest_at_end` true), **When** a committed test
   presses `Stop imaging plan`, **Then** no `POST` is sent yet; the region holds a group `Stop the
   imaging plan` with the text `Still rest the telescope? It moves due north to 16° and the cooler
   turns off.` and the buttons `Stop and rest the telescope`, `Stop and leave it where it is` and
   `Not now`; pressing `Stop and rest the telescope` sends exactly one `POST
   /api/imaging/plan/stop` with the body `{"rest":true}`; in a second render pressing `Stop and
   leave it where it is` sends one with the body `{"rest":false}`; in a third, pressing `Not now`
   removes the group and sends no `POST`; and with PLAN_RUNNING whose `rest_at_end` is false,
   pressing `Stop imaging plan` sends exactly one `POST /api/imaging/plan/stop` with the body
   `{"rest":false}` and no group `Stop the imaging plan` is shown.
7. **Given** the plan rig with PLAN_SOUTH, **When** a committed test presses `Stop imaging plan`,
   **Then** the group's text begins `Still rest the telescope? It moves due south to 16°`.
8. **Given** the plan rig with PLAN_RUNNING whose `POST /api/imaging/plan/stop` answers 409 with
   `{"error":"this console runs no imaging plan"}`, **When** a committed test presses `Stop
   imaging plan` and then `Stop and rest the telescope`, **Then** the region shows an alert with
   the text `this console runs no imaging plan`.
9. **Given** the plan rig with PLAN_WAITING, the view V_PLAN_ENDED (the plan's last run ended, no
   run in progress) given 070's FOCUSED `focus` and `"calibration":{"masters":[]}`, and the
   session PAIRED, **When** a committed test waits for the region `Imaging plan`, **Then** no
   button `Start imaging run`, no text `Track is still on: the top bar's Stop stops the mount.`, no
   region `Imaging frame`, no region `Preview frames` and no region `Stack` are shown; the list
   `Image tools` holds no button `Focus`, `Centre` or `Calibration`; and after pressing `More`, the
   region `More` holds no region `Nudge`, no region `Stack` and no button `Start stacking`.
10. **Given** the plan rig with PLAN_RUNNING and the view V_PLAN_STACKING, **When** a committed
    test waits for the region `Imaging run`, **Then** it holds the text `Started by the imaging
    plan` and no button `Stop imaging run`; after pressing `More`, the region `More` holds no
    region `Stack` and no button `Stop stacking`; and with V_PLAN_PAUSED as the view, it holds
    the buttons `Check focus again` and `Go anyway` and no button `Stop imaging run`.
11. **Given** the plan rig with PLAN_DONE and the view READY, **When** a committed test waits for
    the region `Imaging plan`, **Then** the button `Start imaging run` and the region `Imaging
    frame` are shown.
12. **Given** the plan rig with PLAN_WAITING and the view READY (no run), **When** a committed test
    waits for the region `Imaging plan`, **Then** no region `Imaging run` is shown; and with
    V_UNFINISHED as the view, the page shows an alert with the text `The last imaging run did not
    finish: the console stopped while it ran. Its subs are in runs/2026-01-16T03-04-00Z-M42/subs.`
    and no button `Start imaging run`.
13. **Given** the simulate console set in the browser at 390 by 844, answered PLAN_RUNNING and
    V_PLAN_STACKING, **When** a committed test waits for the button `Stop imaging plan`,
    screenshots the whole page by day, turns the switch `Night mode: red and black` on and
    screenshots it again, and then answers PLAN_CAP and V_PLAN_ENDED, reloads, waits for the alert
    holding `Cap the tube before sunrise.`, turns the switch on again and screenshots once more,
    **Then** the page's `scrollWidth` is at most the viewport's width in both, the day screenshot
    has more than 10,000 pixels off night red (a pixel is off night red when its red is over 226 or
    its green or blue is over 0), and both night screenshots have none.
14. **Given** the plan rig with PLAN_RUNNING, **When** a committed test waits for the region
    `Imaging plan`, **Then** it holds a checkbox `Rest the telescope when the plan ends`, checked,
    before the button `Stop imaging plan` in the document; pressing it sends exactly one `PUT
    /api/imaging/plan/rest_at_end` with the body `{"rest_at_end":false}`, and while that `PUT`'s
    answer is held (`options.held`) the checkbox and `Stop imaging plan` are disabled; with
    PLAN_RUNNING whose `rest_at_end` is false, the region holds the text `At the plan's end the
    telescope stays where it points, with Track off: cap the tube before sunrise.`; and with
    PLAN_RESTING the region holds no checkbox `Rest the telescope when the plan ends`.

---

### User Story 4 - Image adds targets to the imaging plan (Priority: P1)

As the owner, I want to type a target, give it a share of the night (a time, until it sets, or a
number of subs), choose whether it keeps every sub and add it to my imaging plan's list, with my
mistakes and the console's refusals told in words.

**Why this priority**: without it the page can only remove targets; a list is set over MCP alone.

**Independent Test**: `crates/finder/web/src/components/ImagingPlanAdd.test.tsx`, new, in `npm
test`; `crates/finder/web/e2e/image-plan-add.spec.ts`, new, on the simulate console, in `CI=1 npm
run e2e`.

**Acceptance Scenarios**:

1. **Given** the plan rig with the plan `null`, **When** a committed test presses `Imaging plan`,
   **Then** the button has `aria-expanded` true and the region `Imaging plan` holds a textbox
   `Target`, a group `Share` of three buttons `Time` (`aria-pressed` true), `Until it sets` and
   `Subs` (`aria-pressed` false), an empty number field (role `spinbutton`) `Minutes`, a checkbox
   `Keep every sub` (checked) and a button `Add target`; after pressing `Until it sets` there is
   no field `Minutes` and no field `Subs`, and after pressing `Subs` there is an empty number field
   `Subs` and no field `Minutes`.
2. **Given** the plan rig with PLAN_READY and the region open, **When** a committed test types
   `M33` in `Target`, `90` in `Minutes`, clears `Keep every sub` and presses `Add target`,
   **Then** exactly one `PUT /api/imaging/plan` is sent, with the body
   `{"items":[{"target":"M45","duration_s":3600,"keep_subs":true},{"target":"M42","until_set":true,"keep_subs":false},{"target":"NGC 752","subs":200,"keep_subs":true},{"target":"M33","duration_s":5400,"keep_subs":false}]}`,
   and once it is answered 200 the textbox `Target` is empty.
3. **Given** the plan rig with the plan `null`, whose `PUT /api/imaging/plan` answers 200 with
   PLAN_ONE, and the region open, **When** a committed test types `M81` in `Target`, presses
   `Until it sets` and presses `Add target`, and then types `M82`, presses `Subs`, types `150` in
   `Subs` and presses `Add target` again, **Then** the two bodies sent are, in order,
   `{"items":[{"target":"M81","until_set":true,"keep_subs":true}]}` and
   `{"items":[{"target":"M45","duration_s":3600,"keep_subs":true},{"target":"M82","subs":150,"keep_subs":true}]}`,
   and the region `Imaging plan` stays open between them.
4. **Given** the plan rig with PLAN_READY and the region open, **When** a committed test presses
   `Add target` with `Target` empty; types `M33` and `4` in `Minutes` and presses it; types `721`
   in `Minutes` and presses it; presses `Subs`, types `1.5` in `Subs` and presses it; **Then**
   after each press the region shows one alert, with the text, in turn, `Give a target: a catalog
   id such as M42, or a planet's name.`, `Minutes must be from 5 to 720.`, `Minutes must be from 5
   to 720.` and `Subs must be a whole number from 1 to 100000.`, and no `PUT` is sent.
5. **Given** the plan rig with PLAN_READY whose `PUT /api/imaging/plan` answers 400 with
   `{"error":"unknown target \"M999\""}`, **When** a committed test types `M999` in `Target`,
   `60` in `Minutes` and presses `Add target`, **Then** the region shows an alert with the text
   `unknown target "M999"`, the textbox `Target` still holds `M999`, and the table `Targets`
   still holds three rows under its headers.
6. **Given** the plan rig with PLAN_ONE whose `PUT /api/imaging/plan` answers 200 with `null`, and
   the region open, **When** a committed test presses `Remove M45`, **Then** once it is answered the
   region still holds the textbox `Target` and the button `Add target`.
7. **Given** the plan rig with PLAN_READY whose `PUT /api/imaging/plan` answer is held
   (`options.held`) until the test releases it, and the region open, **When** a committed test
   presses `Remove M45`, **Then** while the answer is held the button `Add target` is disabled, and
   after it is released it is enabled.
8. **Given** the plan rig with PLAN_RUNNING and the view V_PLAN_STACKING, **When** a committed test
   waits for the region `Imaging plan`, **Then** it holds no textbox `Target`, no group `Share` and
   no button `Add target`.
9. **Given** the simulate console set in the browser at 390 by 844, **When** a committed test
   presses `Imaging plan`, types `M42` in the region's `Target` and `60` in its `Minutes` and
   presses `Add target`, and then types `M999` and presses `Add target`, and at last presses
   `Remove M42`, **Then** before the Remove the table `Targets` holds one row whose first three
   cells read `M42`, `1 h` and `every sub`, `GET /api/imaging/plan` read by the test answers a
   view whose first item has `target` `M42` and `duration_s` 3600, the region shows an alert with
   the text `unknown target "M999"`, and the page's `scrollWidth` is at most the viewport's width;
   and after the Remove `GET /api/imaging/plan` read by the test answers `null`.
10. **Given** the simulate console set in the browser at 412 by 915, answered PLAN_READY, **When** a
    committed test presses `Imaging plan`, waits for the region's textbox `Target`, screenshots the
    whole page by day, turns the switch `Night mode: red and black` on and screenshots it again,
    **Then** the region's group `Share` and button `Add target` are visible, the day screenshot has
    more than 10,000 pixels off night red (a pixel is off night red when its red is over 226 or its
    green or blue is over 0) and the night screenshot has none.

### Edge Cases

- **A console built without a plan, or one older than 077**: the plan's route answers 409, or the
  page's `index.html` at 200; neither is a plan, and Image shows no plan at all (US1-S2).
- **A failed read** (no answer, a body that is not JSON, any other status): the page keeps what it
  last showed, as the imaging view's reader does (`crates/finder/web/src/useImaging.ts:10-14`).
- **A plan started over MCP**: the page shows it at its next read, as one it started.
- **Twenty targets**: the console refuses a twenty-first with its words (077 FR-009); the page
  shows them.
- **The same target twice**: two items, each with its own Remove; Remove takes the one pressed
  (by its place in the list).
- **The last target removed**: the list is sent empty and the console clears the plan; the row
  reads `no targets` (D4).
- **The rest choice cleared**: the plan ends with Track off and the telescope where it is, its
  ending's words saying to cap the tube (077 with D3's amendment), and Stop imaging plan asks
  nothing (D5).
- **A plan set and never started**: the closed row says so (`3 targets · ready`); it guards
  nothing (077 FR-030).
- **An ended plan**: its block stays open with the night's result and the list; `Plan this list
  again`, Add or Remove sets the list again, which makes it a ready plan with its night, then
  Start.
- **The night refused** (`night` null): the console's words as an alert, no night list; a press of
  Start gets the same refusal (077 FR-014).
- **The top bar's Stop while a plan runs**: the console ends the plan with nothing moved (077
  FR-020); the page shows the ending at its next read.
- **Track while a plan runs**: Image's Track control is unchanged (070); turning it on is refused
  by the console with its own words except while a running plan's run waits for Track, and turning
  it off is the console's Stop (077 FR-030, FR-020).

## Requirements *(mandatory)*

### Functional Requirements

**The block, the reader, the list and the rest choice (US1)**

- **FR-001**: `getImagingPlan()` SHALL read `GET /api/imaging/plan` and answer `undefined` (not
  served) for 404, 405, or 409 with the error `this console runs no imaging plan`; for a 200 JSON
  answer, the view when it is an object holding an `items` list and `null` otherwise; and throw
  for anything else (a failed fetch, a body that is not JSON, any other status).
  `useImagingPlan()` SHALL read it every second while the plan is `waiting`, `running`, `paused`
  or `resting` and every 5 seconds otherwise, only while the page is visible; keep the last answer
  after a read that throws; drop the answer of a read that began before the last write it was
  shown; and show a write's answer at once. Until its first answer it serves nothing.
- **FR-002**: The page's types SHALL hold 077's view as its code serves it (FR-017 with D3's keys,
  `by` and `rest_at_end` included, a `null` share key read as absent), the request item
  `{target, keep_subs}` with one of `duration_s`, `until_set` or `subs`, and `plan` as a run's and
  a motion's `by`.
  `putImagingPlan(items)`, `putImagingPlanRestAtEnd(restAtEnd)`, `postImagingPlanStart()` and
  `postImagingPlanStop(rest)` SHALL send `PUT /api/imaging/plan` `{"items": [...]}`, `PUT
  /api/imaging/plan/rest_at_end` `{"rest_at_end": <restAtEnd>}`, `POST /api/imaging/plan/start`
  `{}` and `POST /api/imaging/plan/stop` `{"rest": <rest>}`, answer the view (`null` for a list
  set empty, and for a stop with no plan set), and throw the console's `error` words on a refusal,
  or `The console did not answer. Try again.` when no answer comes.
- **FR-003**: Image SHALL hold one block for the plan, right after the Imaging run block and a
  retained run's picture (US3 moves it before the run block while the plan is active, FR-019),
  while the console serves plans, except while a run is active and the
  plan is not active (`waiting`, `running`, `paused` or `resting`). With no plan, or a `ready`
  one, the block is one `ImageRow` `Imaging plan` in a list of its own, closed at first, described
  by `no targets`, `1 target · ready` or `<n> targets · ready`, opening the region `Imaging plan`.
  While a plan is active or `ended`, the region is shown with its level-2 heading `Imaging plan`
  and no row, and it stays open after the list is set again.
- **FR-004**: The region's table `Targets` SHALL show one row per item under the column headers
  `Target`, `Share` and `Keeps`: the item's `name`; the share `<span(duration_s)>`, `until it
  sets` or `<subs> subs`; `every sub` or `stack only`; and its `Remove <name>` (FR-007). `span(s)`
  SHALL answer whole minutes, rounded down, as `<h> h <m> min`, `<h> h` when the minutes are 0,
  or `<m> min` under an hour. The table is shown while the plan is not active and holds an item.
- **FR-007**: Each item SHALL have `Remove <name>` (D4); it sends the list without that item, so
  the last sends `{"items":[]}`, and a `null` answer shows no plan.
- **FR-008**: A refusal of the block's writes SHALL show the console's words as an alert in the
  region. Each part of the block disables its own buttons while its own request is out, and every
  Remove while any write of the block is out.
- **FR-022**: `RestChoice` (`crates/finder/web/src/components/RestChoice.tsx`) SHALL draw the rest
  choice that US2 and US3 place: the checkbox `Rest the telescope when the plan ends`, checked when
  the view's `rest_at_end` is true, whose press sends `putImagingPlanRestAtEnd` with the other
  value and shows its answer (D5), with the line `At the plan's end the telescope stays where it
  points, with Track off: cap the tube before sunrise.` under it while it is cleared (D10). The
  checkbox is disabled while its own request is out or while `disabled` is set; `onPending` is
  given true when its request goes out and false when it ends; a refusal shows the console's words
  as an alert.

**The Add form (US4)**

- **FR-005**: The Add form SHALL be shown in the region while the plan is not active, and hold
  `Target`, the group `Share` (`Time`, `Until it sets`,
  `Subs`, one pressed, `Time` at first), the empty number field `Minutes` or `Subs` for the
  pressed share, and `Keep every sub` (checked at first); its fields are the block's own state.
  Add SHALL send the list as the view holds it, each item rebuilt as the request item in its order,
  with the new item last: `target` as typed (trimmed), `duration_s` = minutes × 60 rounded to a
  whole second, `until_set` true, or `subs`, and `keep_subs` from its checkbox; on a 200 answer it
  shows the view and empties `Target`; a refusal shows the console's words as an alert in the
  region (FR-008) and keeps the form as typed. `Add target` is disabled while any write of the
  block is out.
- **FR-006**: Before sending, Add SHALL refuse an empty `Target` with `Give a target: a catalog
  id such as M42, or a planet's name.`, minutes outside 5 to 720 (or not a number) with `Minutes
  must be from 5 to 720.`, and subs that are not a whole number from 1 to 100,000 with `Subs must
  be a whole number from 1 to 100000.`, as an alert in the region.

**The night ahead, the start and the design notes (US2)**

- **FR-009**: `DESIGN.md` SHALL describe the whole block under `### Imaging plan — built`, after
  `### Imaging run — built`, with US2-S11's texts, and name it in § Imaging page's order and its
  layout while a plan is active, keeping every phrase a test pins there; `.impeccable/design.json`
  SHALL hold one component `Imaging plan`.
- **FR-010**: While the plan is `ready` and its `night` is known, the region SHALL show the list
  `The night ahead`: each expected run as `<start>–<end> <name> · <until>`, the times as time
  elements, `<until>` being `until its share is done`, `until it sets` or `until dawn` for
  `share`, `set` and `dawn`; then `Astronomical dawn at <end>; sunrise at <sunrise>.`
- **FR-011**: While the plan is `ready` and its `night` is known, it SHALL then say, for each item
  marked `short`, `<name> gets no run tonight.` when its `expected_s` is 0 and `<name> falls short:
  about <span(expected_s)> of stacking expected.` otherwise; or `Every target gets its share.` when
  none is.
- **FR-012**: While the plan is `ready`, with `need_bytes` known and over 0, it SHALL
  say `The night needs about <need> GB; <free> GB is free.` as a status, `The night needs about
  <need> GB, but only <free> GB is free.` as an alert when the need is over the free space, or
  `The night needs about <need> GB; free space is unknown.`, gigabytes as bytes ÷ 10⁹ to one decimal.
- **FR-013**: While the plan is `ready` with `night` null, the region SHALL show its `message` as
  an alert and no list `The night ahead`.
- **FR-014**: While the plan is `ready`, the region SHALL offer the rest choice, US1's
  `RestChoice` (FR-022: the checkbox `Rest the telescope when the plan ends`, D5, with its line
  while it is cleared, D10); and after it `Start imaging plan`. Pressed, it
  reads `GET /api/setup`; when the answer has a `kind` and any of the steps `imaging_focus`,
  `line_up` and `darks_flats` is `not_done`, it shows the group `Not done on Start` (`Not done on
  Start: <names>. Start the imaging plan anyway? Its runs will not ask again.`, the names as
  Start's own, `crates/finder/web/src/components/StartPage.tsx:41-49`, in the steps' order) with
  `Start anyway` (sends the start) and `Not now` (closes it); otherwise it sends the start. While
  the plan is `ended`, it SHALL offer `Plan this list again` instead, which sends `PUT
  /api/imaging/plan` with the list as the view holds it. A refusal shows the console's words as an
  alert.

**Following the plan, and its stop (US3)**

- **FR-015**: While the plan is active or `ended`, the region SHALL show its state as one line:
  `running` with a `current` `Imaging <name>, target <i> of <n>.`, with ` Until <end>.` when the
  first expected run is the current item's; `waiting`, or `running` without a `current`, `Waiting:
  <name> can start at <next.at>.` (the first expected run's item) when `next` is known, else
  `Waiting for the next target.`; `paused` the last `plan_paused` alert's message, as an alert;
  `resting` `The imaging plan is ending.`; `ended` the ending's message (`ended.message`, not the
  view's `message`), as an alert when `rested` is false and a status otherwise.
- **FR-016**: It SHALL show the table `Progress`, one row per item under the column headers
  `Target`, `Stacked` and `Status` (L3): the Target cell holds the item's `name` and, under it, its
  share words (FR-004); the Stacked cell `<span(stacked_s)> of <span(duration_s)>`,
  `<span(stacked_s)>` or `<stacked_subs> of <subs>`; the Status cell the words that apply, joined
  by ` · `: `done` when done, `imaging now` for the current item, `1 failed run` or `<n> failed
  runs` when `failures` is over 0, else nothing. The current item's row SHALL have `aria-current`
  `true`. It draws no picture per target (D8).
- **FR-017**: It SHALL show the list `Alerts`, newest first, each as a time element and the
  alert's `message`, leaving out every alert whose message is part of the state line's text; the
  list is absent when it would be empty.
- **FR-018**: While the plan is `waiting`, `running` or `paused`, the region SHALL offer the rest
  choice (`RestChoice`, FR-022) and after it `Stop imaging plan` (D5); the checkbox and the stop are disabled while
  either's request is out, so a stop never reads a choice still being changed. With `rest_at_end`
  true, the stop shows the group `Stop the imaging plan`:
  `Still rest the telescope? It moves due <north|south> to <alt_deg>° and the cooler turns off.`
  (north for `rest.az_deg` 0, south for 180), with `Stop and rest the telescope` (`rest` true),
  `Stop and leave it where it is` (`rest` false) and `Not now`; with it false, the stop sends
  `rest` false at once. A refusal shows the console's words as an alert.
- **FR-019**: While a plan is active, Image SHALL lay itself out as during an active run (070: no
  Imaging frame, Preview frames or Stack, no Centre row), with the plan's block right after the
  stack's picture and before the Imaging run block (L2 (c)); hide the Focus and Calibration rows
  and More's Nudge and Stack (a stack stopped there would end the plan, 077 FR-016); its Imaging
  run block SHALL
  show no start form, no `Stop imaging run` and no `Track is still on` note, keeping the focus
  pause's buttons (D5), and with no run it draws nothing but the alert for an unfinished run.
- **FR-020**: The Imaging run block SHALL say `Started by the imaging plan` for a run whose `by`
  is `plan`, as it says `Started by an MCP client`.
- **FR-021**: The page SHALL offer no resume control: after a console restart it shows the plan as
  the console answers it, the `restarted` alert included (077 F2).

### Key Entities

- **Imaging plan**: 077's; on Image, one block after the Imaging run block, and before it while
  the plan is active.
- **The night ahead**: the console's expected runs for a plan that is set and not started.
- **Progress**: each target's stacking so far, the run in progress included, from the plan's view,
  as a table.
- **The rest choice**: the plan's `rest_at_end`: whether its end steps rest the telescope, and
  whether its stop asks whether still to rest.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A list of three targets is typed, each with its own share and `keep_subs`, and sent
  in the console's own request shape (US4-S2, S3; US1-S5).
- **SC-002**: Before every start the page shows every expected run with its times, each short
  target, and the disk need against free space (US2-S1 to S4, S9).
- **SC-003**: The start asks once about the setup steps not done, and never otherwise (US2-S6,
  S7).
- **SC-004**: The rest choice is offered before the start and while the plan runs; the plan's stop
  asks whether still to rest the telescope when the choice is on, and asks nothing when it is off
  (US1-S12, US2-S12, US3-S6, S14).
- **SC-005**: While a plan runs, Image offers nothing that would end the night by mistake: no run
  start, run stop, Centre, Nudge, Focus aid, darks and flats or stack; Track stays, and the console
  words its refusal (US3-S9, S10, S12).
- **SC-006**: Every block is red at night and fits a phone (US1-S11, US2-S10, US3-S13, US4-S9,
  S10).

## Assumptions

- 077 landed on 2026-12-18 with D3's amendment (its view keys, D4's empty list and D5's
  `rest_at_end` with its route) and D7's, which the owner agreed; this spec is re-anchored on it
  at 807a6c19 and follows its code where it differs from its written contract (plan.md § Plan
  traps 13).
- The imaging run's block, Image tools and More behave as 070 landed them; the page's other
  readers are unchanged.
- Alerts reach the phone through 078; until then the plan's alerts are read on this page or over
  MCP.
- The console's Stop, its Track control and its target sheet are unchanged; the console refuses
  what its guard forbids, with its own words.
- Only Image shows that a plan is running. Observe, Tools and Start show the console's refusal
  words when they try what the plan's guard refuses; a note on every page is later work if wanted.

## Work Graph

```yaml
US1:
  persona: sonnet-implementer
  depends_on: []
  consumes: {}
  implements: [FR-001, FR-002, FR-003, FR-004, FR-007, FR-008, FR-022]
US2:
  persona: sonnet-implementer
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/api.ts::PlanView, crates/finder/web/src/api.ts::postImagingPlanStart, crates/finder/web/src/api.ts::putImagingPlan, crates/finder/web/src/components/RestChoice.tsx::RestChoice, crates/finder/web/src/planWords.tsx::span, crates/finder/web/src/planWords.tsx::At, crates/finder/web/src/planWords.tsx::requestItem, crates/finder/web/src/test/imagePlan.ts::imagePlan, crates/finder/web/src/test/planViews.ts::PLAN_READY, crates/finder/web/e2e/plan.ts::answerPlan, crates/finder/web/src/components/PlanNight.tsx::PlanNight]}
  implements: [FR-009, FR-010, FR-011, FR-012, FR-013, FR-014]
US3:
  persona: sonnet-implementer
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/api.ts::PlanView, crates/finder/web/src/api.ts::planActive, crates/finder/web/src/api.ts::postImagingPlanStop, crates/finder/web/src/components/RestChoice.tsx::RestChoice, crates/finder/web/src/planWords.tsx::shareWords, crates/finder/web/src/components/ImagingPlanBlock.tsx::ImagingPlanBlock, crates/finder/web/src/planWords.tsx::span, crates/finder/web/src/planWords.tsx::At, crates/finder/web/src/test/imagePlan.ts::imagePlan, crates/finder/web/src/test/planViews.ts::PLAN_RUNNING, crates/finder/web/e2e/plan.ts::answerPlan, crates/finder/web/src/components/PlanProgress.tsx::PlanProgress, crates/finder/web/src/components/ImagingPage.tsx]}
  implements: [FR-015, FR-016, FR-017, FR-018, FR-019, FR-020, FR-021]
US4:
  persona: sonnet-implementer
  depends_on: []
  depends_on_merged: [US1]
  consumes: {US1: [crates/finder/web/src/api.ts::PlanView, crates/finder/web/src/api.ts::PlanRequestItem, crates/finder/web/src/api.ts::putImagingPlan, crates/finder/web/src/planWords.tsx::requestItem, crates/finder/web/src/components/ImagingPlanBlock.tsx::ImagingPlanBlock, crates/finder/web/src/components/ImagingRunBlock.tsx::NumberField, crates/finder/web/src/test/imagePlan.ts::imagePlan, crates/finder/web/src/test/planViews.ts::PLAN_READY, crates/finder/web/e2e/plan.ts::answerPlan]}
  implements: [FR-005, FR-006]
```

Builder (the owner, 2026-12-19, "sonnet for everything"): every story carries `persona: sonnet-implementer`. This replaces the trio's earlier notes that no story carries a `persona:` line or that one story names Ergo.


Four stories, width 3, longest chain 2 (US1 → US2, US1 → US3, US1 → US4). The graph opts in to
Ergane 272 (D-086): every edge carries the code it names in `consumes`. US2, US3 and US4 build
side by side and write no file in common: US1 creates `PlanNight.tsx` and `PlanProgress.tsx`, each
a component that draws nothing, already placed in the block, so that US2 fills the first and US3
the second without writing `ImagingPlanBlock.tsx`, which US4 alone writes after US1 (the Add form;
plan.md § Plan traps 3); US1 exports `NumberField` from `ImagingRunBlock.tsx`, which US3 then
writes, and builds `RestChoice`, which US2 and US3 place. US1 writes the rig and its own fixtures;
US2 and US3 each write their own fixture file, and US4 uses US1's. Builders: US1 and US3 on Sol,
US2 on Ergo (D6, plan.md § Builders); US4's builder, like this weekend's for every story, is set
by the seat before dispatch and is not a flip gate.
