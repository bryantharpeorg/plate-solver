---
state: draft
depends_on_landed: ["012-targets-and-push-to", "013-live-finder", "014-goto", "015-tracking", "016-mcp", "020-live-chart-calm", "021-chart-orientation", "031-imaging-frames-on-console", "032-imaging-solve-and-aim-point", "038-track-follows-a-push", "042-imaging-run-page-and-mcp", "055-nudge-arrows-follow-the-frame", "060-goto-and-track-follow-a-planet", "062-console-keeps-a-setup-checklist", "063-console-pages-share-a-frame", "066-one-focus-button-follows-a-star", "067-goto-lands-where-it-measures", "068-stack-keeps-solved-subs-and-cores", "071-console-reports-every-component"]
# Drafted 2026-12-02 by the plate-solver operator seat's spec agent at the owner's ask ("Start
# now on 063": draft 069 on top of 063's reviewed draft), against `main` at 92ec58a4, from the
# owner's split of 2026-11-30 (063 the page frame, 069 the Observe page, 070 the Image page,
# 071 the readings, landed, 064 the newcomer pass), the owner's UX decisions of that day
# (open items U6 and U7 are this spec's), the old-to-new map with the owner's four answers,
# the owner's reactions ("the home page is cluttered as hell"), the canvas boards o-choose,
# o-goto, o-on-target, o-night, o-push, w-observe, goto-moving, goto-done, goto-not-moving,
# goto-with-track, target-search-planet and track-steered-readout, the screen inventory
# (G19, G20, G23), and 063's folded draft (`specs/063-draft` at 7cddac8b), whose decision 6
# hands this spec the MCP activity banner, uploads as development-only and the first-run
# card. It reads 062's `session_kind` and `GET /api/activity` by its FRs (062 building), 067's
# `goto.destination` and `mount.counted` (landed), and 066's plan for the files it writes
# (building). Every `path:line` here was read at 92ec58a4. No story was built: the owner's
# rule of 2026-12-01 probes only large or rule-changing stories, after review (plan.md
# § Prerequisites names them). 062, 063 and 066 have not landed; the validator reports 063's
# folder missing until it does, which is expected (plan.md § Prerequisites 1).
---

# Feature Specification: Observe Shows One Target First

**Feature Branch**: `069-observe-shows-one-target-first`

**Created**: 2026-12-02

**Status**: Draft

**Input**: The owner, 2026-11-30: "the home page is cluttered as hell"; the observing session
gets the guided treatment the boards o-* and w-observe draw: one target first, its one status
line, the chart, and what to do next, the rest one row or More away; the per-frame chart rings
are "annoying as hell" (U6); the sky survey kept under More or dropped (U7); uploads for
testing only; wide layouts at HD and above. 069 is Observe's content under 063's frame.

## Clarifications

### Session 2026-12-02 (the draft)

- **What 069 is.** Observe at `/`, once the night has a session kind: with no target the
  region `Pointing` (where the finder camera points, o-choose); with one the region `Target`:
  what it is and whether it is pointable or why not, its one status (the push words, `On
  target`, the why-not words, o-push), GoTo with its live card (o-goto and 067's goto-*
  boards), Track's line with Recenter, Nudge behind a button, `Next target`; the chart, steady
  (U6); `In the field`; the rows of what to look at next, each with GoTo; More (the chart
  header's numbers, the turn and tilt words, Track's readout, the field list, the live photo,
  the sky survey, the switch that brings the solve rings back); the wide layout (w-observe);
  and 063's three hand-offs: the MCP activity banner, uploads as development-only and the
  first-run card. It changes no route, tool or file of the console's server.
- **What 069 is not.** The frame (page bar, status bar, Start, Settings, Tools) is 063's;
  Image is 070's; the newcomer words are 064's; Focus and its preview frames are 066's
  (Observe keeps More as the place a later spec puts 066's preview frames block; 069 builds
  none of it); the tracking readout while the subs steer (track-steered-readout, "not a spec
  yet") is the tracking brief's.
- **One general rule removes the side effects** (the owner, 2026-11-22: look for the rule
  before listing side effects). **No kind, no guide** (decision 1): Observe's guided content
  shows only while the observing session holds a session kind (062 FR-006), read from
  `GET /api/session` as 063 plan trap 9 reads it; with none, `/` is today's console view
  (`crates/finder/web/src/App.tsx:202-308`) under 063's frame, with its frame chip, sample
  frames, chart layers and rings. This is 062 FR-026's own rule ("With no kind set, no
  existing route, tool or page view SHALL answer otherwise") and 063's rule 2 ("No kind, no
  checklist"), carried to Observe. No existing test sets a kind (063 plan trap 2: the
  `session` and `simulate` projects never do; no Vitest stub answers `session_kind`), so
  every one of the about 24 test files that open `/` passes unchanged, and 069's browser
  tests set a kind on a console of their own (owner approval 1), as 063's rule 3 does.
- **The shared blocks keep their tests.** Observe reuses today's blocks: `Chart`,
  `ChartHeader`, `GoToControl`, `TrackControl`, `NudgeBlock`, `NextTargets`, `FieldList`,
  `LivePreview`, `SurveyView` and `TargetSheet`. Where Observe needs a block drawn otherwise,
  the block gains an optional prop whose default draws it as today (063's `FocusTool`
  `camera` is the model), so every test of those blocks passes unchanged.
- **The boards draw data the console does not answer** (decision 6): a pointable target's
  altitude, compass point and set time ("38° SE · sets 04:12", o-push, o-on-target) and the
  `Up now` list (o-choose, G20). The guidance answers rise, transit and set only for a target
  that is down (`crates/finder/src/pushto.rs:138-144`), and no route lists the targets that
  are up. 069 shows what the console answers; the smallest additive routes are in decision 6.
- **Departures from the boards**, each because a decision or a landed rule makes it: Track's
  line keeps TrackControl's words (`Tracking M42`, `crates/finder/web/src/components/TrackControl.tsx:57-66`),
  not the board's "Track steady · M42 held in the eyepiece", since the console has no steady
  state for Track (G19's OA7) and 064 owns the words; the heading names the first common name
  only (`M42 · Great Orion Nebula`), so it fits a phone's first screen; the rows keep today's
  `What to look at next` (decision 6); the eyepiece question of o-night is not drawn (decision
  8); goto-not-moving's "Nothing from this GoTo went into the pointing model" is not used,
  because 067 FR-007 keeps the sync; w-observe's `Chart · Photo` switch is not built: the live
  photo is under More at every width, as the old-to-new map sends it; the boards' top-bar chip
  `Visual · ready` is 063's decision 3's; the site chip stays (decision 9).
- **063's hand-offs.** The MCP activity banner (062 FR-033, G23) is FR-019 and FR-020;
  uploads as development-only and the first-run card `Chart a frame` are FR-002, under
  decision 1's rule: the frame chip and the card show only while no kind is set.
- **What 063 must carry for this spec** (plan.md § Prerequisites 2): `session_kind` must
  reach the page's session. `useSession`'s `request` keeps only the fields it names
  (`crates/finder/web/src/useSession.ts:29-53`), and 063's plan names `session_kind` in
  `api.ts` only (063 US7). If 063 lands without passing it through, 063's own US7-S2 fails and
  so would every scenario here; the seat folds the one line into 063 before it is flipped.

## Owner decisions

Each decision has options, evidence and a recommendation. None is answered yet; the
scenarios are written to the recommendations.

1. **No kind, no guide, and uploads with it** (FR-001, FR-002). (a) **Observe's guided
   content once the session holds a session kind; with none, `/` is today's console view,
   with the frame chip, the sample frames, `Chart a frame`, `That frame did not go through.`
   and the health line; once a kind is set, the frame chip leaves the top bar on every page
   and Observe charts only the finder camera's live frames** (the map's "development builds
   only", by 062 FR-026's rule). (b) Observe always: about 24 test files that open `/` change
   (`crates/finder/web/e2e/console.spec.ts`, `session.spec.ts`, `night-legibility.spec.ts`,
   `goto.spec.ts`, `tracking.spec.ts`, `nudge.spec.ts`, `planets.spec.ts`, `mcp.spec.ts` and
   the App-level Vitest files among them), and uploads need another rule. (c) Observe once a
   scope node is paired: the `simulate` project's 13 files change, and the frame chip goes
   from 063's US1-S7, which presses it with a paired session. Evidence: 062 FR-026; 063 rule 2;
   A2's own definition of the development path ("no scope node paired, or `--simulate`",
   6b2c1dd9). Cost of (a): a console with no kind keeps the cluttered view until Start's kind
   is chosen; 063's page bar leads there. **Recommendation: (a).**
2. **U6, the steady chart** (FR-017, FR-018). (a) **Observe draws every catalog star of the
   frame as a dot sized by its brightness, the same from frame to frame; a switch `Solve
   rings` under More brings back today's chart, rings and legend chips (Grid, Matched,
   Unseen, Deep sky, Centroids) with it** (the owner's own proposal, "rings behind a
   debugging switch"; the boards draw dots, 0.9 to 2.3 px). (b) Dots and no rings anywhere
   on Observe: the rings stay on the console view with no kind. (c) Today's rings. Evidence:
   the owner, 2026-11-30: the rings are "annoying as hell"; the map keeps the layer chips
   ("layers under More"). **Recommendation: (a).**
3. **U7, the sky survey** (FR-016). (a) **Kept, under More** (nothing loads until it is
   pressed, as today). (b) Dropped from Observe; it stays on the console view with no kind.
   Evidence: the map lists it as "More (drop?)"; it is the console's only online extra
   (`crates/finder/web/src/components/SurveyView.tsx:1-3`), and folded it costs the first
   screen nothing. **Recommendation: (a).**
4. **When the target is on target** (FR-006). (a) **When both axes of the push words round
   to 0.0° (`right 0.0° · up 0.0°`): the status reads `On target · <n>″`, `n` the separation
   in whole arcseconds** (G19: "On target" at 0.0°; no new threshold: it is where today's
   words stop telling the observer to move). (b) The separation under 60″. (c) Only after a
   GoTo is done. Evidence: the push words' rounding
   (`crates/finder/web/src/components/GuidanceBlock.tsx:103-110`); the board's "On target ·
   14″". **Recommendation: (a).**
5. **The chart while the mount slews** (FR-015). (a) **o-goto: while the GoTo's state is
   `slewing`, the chart gives way to `The chart and the push words come back at the first
   solve after the mount stops.`** (b) goto-moving: the last chart stays below the card.
   Evidence: on a field night "Pointing 0 s ago" stayed on the last solve for the whole slew,
   so the observer could not tell which way it went (goto-moving's note); the card now shows
   the counted pointing and what is left to go. **Recommendation: (a).**
6. **What the console does not answer** (Clarifications). (a) **Leave both out of 069: the
   target's line reads its kind and class, with rise, transit and set while it is down, as
   today; the rows are today's `What to look at next`.** (b) A server story first: the
   guidance gains the target's `alt_deg` and `az_deg` for every class with a site and `set`
   for a pointable target (`crates/finder/src/pushto.rs:116-165`, additive), and a new route
   lists the Messier objects and planets above the minimum altitude, highest first, with
   altitude and azimuth; about two stories more, Rust tests that compare guidance read again.
   Evidence: G20 draws `Up now` in the target sheet too, which is not this spec's; 069 stays
   a page spec. **Recommendation: (a), with (b) as its own spec beside G20's sheet.**
7. **How long the MCP activity banner lasts** (FR-019, FR-020; A2 Open 7). (a) **It shows
   only what an MCP client did while the page was open: the entries of the page's first read
   count as seen; the newest later entry shows until closed or replaced.** (b) The newest
   entry, even from before the page opened. (c) A timer. Evidence: G23 "The page never
   navigates by itself"; a watch link opens the page that shows the action, so an entry from
   before it opened tells nothing new. **Recommendation: (a).**
8. **The eyepiece question** (o-night, G19: "Is M42 in the middle of the eyepiece? Yes / Tap
   where it is", asked once after a daylight line-up). (a) **Not in 069: it belongs to the
   line-up, where 063 FR-025 puts the aim tap (⑥), or to 064.** (b) On Observe: it needs a
   rule for "after a daylight line-up" that 062's checklist does not record, and an action
   that closes `line_up` by an answer, which 062 does not offer. **Recommendation: (a).**
9. **The site chip once a kind is set** (Clarifications). (a) **It stays, opening Start as
   063 FR-034 says.** (b) It leaves the top bar with the frame chip, as the boards draw; 063's
   US7-S4 presses it with a kind set and would change. **Recommendation: (a).**

## Owner approvals

Flipping this spec to `ready` approves the answer to every owner decision above, and the
following. No existing test, golden, fixture, `scripts/ci/`, `.github/`, `ergane.yaml` or
`CODEOWNERS` file changes, and no file under `crates/` outside `crates/finder/web/` changes.

1. **The Playwright configuration** (US8): a project `observe` running `**/observe-*.spec.ts`
   on a fifth server, the release `finder` with `--simulate --sim-start 2026-01-16T02:00:00Z`
   on port 8101 and its own state folder, `workers: 1`; the project and its server are left
   out when `FINDER_URL` is set, with a comment saying why (a session kind, once set, cannot
   be unset, 062 FR-007); the `default` project ignores the same glob.
2. **The words** (US8): `DESIGN.md` gains `### Observe page — built`, `### Steady chart —
   built` and `### MCP activity banner — built`, and `.impeccable/design.json` gains `Observe
   Page`, `Steady Chart` and `MCP Activity Banner`; every other section and entry stays.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** The page's Vitest scenarios run in `npm test` and its browser
  scenarios in `CI=1 npm run e2e`, later commands of the `test` gate, in `crates/finder/web`.
  No scenario needs hardware or a network.
- **The Observe rig** (`crates/finder/web/src/test/observe.ts`, US1 writes it; later stories
  add exports and change none): `observe(session, answers?)` replaces the location with `/`;
  sets fake timers (`vi.useFakeTimers()`, the system time `TIME` × 1000) and mocks
  `document.visibilityState` as `visible`, as `crates/finder/web/src/App.live.test.tsx:71-78`
  does; stubs `EventSource` with `LiveSource`, an `EventTarget` whose constructions are kept
  and whose `emit(report)` dispatches a `live` `MessageEvent` carrying the report's JSON, as
  `crates/finder/web/src/App.live.test.tsx:10-20` does; stubs `fetch` to answer by path (the
  URL before any `?`), an answer in `answers` for that path first (a function of the method
  and the body, returning the body or a `Response`), and else: `GET /api/session` the rig's
  session (`setSession(next)` replaces it for later reads); `PUT /api/session` `200` with the
  rig's session as it stands (a write changes nothing the rig answers); `GET /api/similar`
  `SIMILAR_M42` (`crates/finder/web/src/test/fixtures.ts`); `GET /api/activity`
  `{"activity":[]}`; `GET /api/samples` `[]`; `GET /api/health` `{"status":"ok","version":
  "test","database":{"catalog":"fixture","stars":1,"patterns":1,"min_fov":10,"max_fov":30},
  "samples":0}`; any other `POST` or `DELETE` `200` `{}`; any other `GET` `{"version":"test"}`.
  Every request is kept as its method, URL and body; then it renders `<App />`. **Settle**
  means `await act(() => vi.advanceTimersByTimeAsync(0))`, and **after n s** that with n
  seconds. **Sends** means the stub received that method and URL with exactly that JSON body,
  or no body where none is named. **Emits** means `LiveSource.made[0].emit(report)` and then
  settles.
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
  `aim`. **K without the kind** is K less `session_kind`. **K without a mount** is K less
  `mount`.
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
  "separation_deg":0.0039}`; BELOW `{"class":"below_horizon","rise":RISE,"transit":TRANSIT,
  "set":SET}`; LOW `{"class":"too_low","rise":RISE,"transit":TRANSIT,"set":SET}`; NEVER
  `{"class":"too_low","never":true,"transit":TRANSIT}`; SUN `{"class":"sun_guard"}`; NOSITE
  `{"class":"no_site"}`.
- **live(s)** is the live report `{"frame_id":42,"time":TIME,"pointing_seq":8,
  "preview_seq":42,"stars":67,"report":ORION2 with "name":null and "pointing_seq":8,
  "guidance":s.guidance}` (`guidance` left out when s has none). ORION2
  (`crates/finder/web/src/test/fixtures/orion2.json`) solves in Orion at `05h 40m 46s`,
  `−04° 14′ 46″` with the objects M42, M78 and M43 in that order, the nearby M79 and M50, 55
  catalog stars (Alnitak, `HIP 26727`, mag 1.74, matched; `HIP 28413` mag 4.53, matched) and
  67 detected stars; its pointing's sequence 8 is newer than aimed's 7, so the page takes the
  live report's guidance. **unsolved** is `{"frame_id":43,"time":TIME,"pointing_seq":null,
  "preview_seq":null,"stars":12,"report":ROOF with "name":null}`
  (`crates/finder/web/src/test/fixtures/roof.json`, which does not solve).
- **Track.** TRACKING is `{"wanted":true,"state":"tracking","target":M42,"readout":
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
  `crates/finder/src/session.rs:639-673`). SLEW is aimed(PUSH) with `"goto":{"state":"slewing",
  "correction":0,"error_arcsec":null,"reason":null,"destination":{"alt_deg":29.6,
  "az_deg":119.8,"to_go_deg":11.73}}` and `"mount":{"connected":true,"board":null,
  "firmware":null,"moving":true,"counted":{"source":"counts","alt_deg":41.2,"az_deg":121.5,
  "ra_deg":80.1,"dec_deg":2.3,"time":TIME}}`; CORRECT is aimed(PUSH) with `"goto":{"state":
  "correcting","correction":1,"error_arcsec":250.4,"reason":null}` and the still mount; DONE
  is aimed(ON) with `"goto":{"state":"done","correction":1,"error_arcsec":21.3,"reason":null}`
  and the still mount; STOPPED is aimed(PUSH) with `"goto":{"state":"failed","correction":0,
  "error_arcsec":null,"reason":"the azimuth axis turned 2.2° but the telescope moved 0.1′:
  check the mount for a snag or a slipping clutch"}` (067 FR-006's words) and the still mount.
- **The activity entries** (062 FR-033): A1 `{"seq":1,"tool":"set_target","words":"An MCP
  client set the target to M42","target":"M42","at":TIME-60}`; A2 `{"seq":2,"tool":
  "goto_target","words":"An MCP client started a GoTo to M42","target":"M42","at":TIME+3}`;
  A3 `{"seq":3,"tool":"start_imaging_run","words":"An MCP client started an imaging run on
  M42","target":"M42","at":TIME+8,"watch":"/imaging"}`.
- **The observe console** is the Playwright project `observe`'s server (owner approval 1),
  where `e2e/observe-*.spec.ts` run one file at a time. **Aimed in the browser** means the
  test sent `PUT /api/setup/kind` `{"kind":"visual"}`, `POST /api/track` `{"on":false}`,
  `PUT /api/session` `{"site":{"lat_deg":40,"lon_deg":-75},"target":"M42","min_alt_deg":15,
  "camera_settings":{"exposure_ms":200,"gain":1}}`, `POST /api/sim/telescope`
  `{"alt_deg":50,"az_deg":120}` and `POST /api/sim/frames` `{"running":true}`, and waited
  until `GET /api/session`'s `pointing.source` is `live`, as
  `crates/finder/web/e2e/tracking.spec.ts:42-57` sets its night.
- **Red by day** and **red at night**: a full-page screenshot's pixels off night red, counted
  as `crates/finder/web/e2e/imaging.spec.ts:7-24` counts them, are more than 10,000 by day and
  none once the switch `Night mode: red and black` is on. **Fits** means
  `document.documentElement.scrollWidth` is at most the viewport's width.
- **Oracles.** The fixtures above, 062's and 067's field names and words, and the words of
  these scenarios. No expected value comes from page code.

### User Story 1 - Observe shows where the finder camera points, once the night has a kind (Priority: P1)

As the observer after choosing what is at the focuser, I open Observe and see where the
finder camera points and the chart, or that it has not solved yet, without the testing tools.

**Why this priority**: Every other story hangs on Observe's page and its rule.

**Independent Test**: `crates/finder/web/src/components/ObservePage.test.tsx`, new, with the
Observe rig `crates/finder/web/src/test/observe.ts`, new, under `npm test`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with K, **When** a committed test settles, **Then** it asserts in
   `main` the region `Pointing` holding the heading level 1 `Observe`; in `main` the text
   `Waiting for the finder camera's first live solve.` and the link `Open Start` with `href`
   `/start`; no element `footer` in `main`; within the banner no button `Frames`; and in the
   document no heading `Chart a frame` and no button `Chart the Orion sample`.
2. **Given** the Observe rig with K, **When** a committed test settles and emits live(K),
   **Then** it asserts the region `Pointing` holding the text `Pointing at`, the heading level
   1 `Orion` and the text `05h 40m 46s · −04° 14′ 46″ · solved 0 s ago`; the image `Chart of
   Live frame 42 with the solution drawn on it`; the text `In the field: M42 · M78 · M43 · 67
   stars`; the region `Pointing` before the image and the image before that text in document
   order; within the banner no button `Live frame 42` (the frame chip's name once a frame is
   charted); and no text `Waiting for the finder camera's first live solve.`
3. **Given** the Observe rig with K, **When** a committed test settles and emits unsolved,
   **Then** it asserts the region `Pointing` holding the heading level 1 `No match` and the
   text `12 stars in the last frame`; the image `Frame Live frame 43`; and no text beginning
   `In the field:`.
4. **Given** the Observe rig with K without the kind, **When** a committed test settles,
   **Then** it asserts the heading `Chart a frame`, the button `Chart the Orion sample`, the
   banner's button `Frames`, and no region `Pointing`.
5. **Given** the Observe rig with K, `finder.frame` set to `"orion2.jpg"` in `localStorage`
   before the render and `POST /api/solve` answered with ORION2, **When** a committed test
   settles and after 1 s, **Then** it asserts a request `POST /api/solve` was sent (the
   sample's restore runs as today) and that the region `Pointing` still holds the heading
   level 1 `Observe` and `main` the text `Waiting for the finder camera's first live solve.`,
   with no image named beginning `Chart of`.

### User Story 2 - The target line says what the target is and where to push (Priority: P1)

As the observer with a target, I read in one place what it is, whether I can point at it,
and which way to push, or that I am on it, or why not.

**Why this priority**: The target first is the owner's ask; GoTo and the rest hang on it.

**Independent Test**: `crates/finder/web/src/components/ObserveTarget.test.tsx`, new, under
`npm test`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles, **Then** it
   asserts the region `Target` (exact) holding the heading level 1 `M42 · Great Orion
   Nebula`, the text `Nebula with cluster · Pointable now`, the element `[data-push]` with
   the text `right 2.7° · down 1.4°` and the text `5.5° away · pointing 1 s ago`, the heading
   before `[data-push]` in document order; and no region `Pointing`.
2. **Given** the Observe rig with aimed(ON), and a second render with aimed of ON less its
   `separation_deg`, **When** a committed test settles each, **Then** it asserts in the first
   the region `Target`'s text holding `On target · 14″` and no element `[data-push]` in it;
   and in the second its text holding `On target` and no text matching `On target ·`.
3. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles and then
   after 6 s, **Then** it asserts the region `Target`'s text holding `Pointing stale` and
   `no solve for 7 s`, and no element `[data-push]` in it.
4. **Given** the Observe rig with aimed(BELOW), aimed(LOW), aimed(NEVER), aimed(SUN) and
   aimed(NOSITE), one render each, **When** a committed test settles each and, in the last,
   presses the link `Set your site`, **Then** it asserts within the region `Target`: BELOW
   the texts `Nebula with cluster · Below the horizon` and `M42 · below the horizon` and the
   `<time>` elements with `dateTime` `2026-01-16T09:30:00.000Z`, `2026-01-16T12:00:00.000Z`
   and `2026-01-16T16:00:00.000Z` after the words `Rises`, `Transits` and `Sets`; LOW the
   texts `M42 · too low` and `under your 15°` and the same three times; NEVER `M42 · too
   low`, `It never reaches 15° at this site.` and one `<time>`, after `Transits`; SUN `M42 ·
   inside the Sun guard` and `The console will not point within 15° of the Sun.`; NOSITE `A
   site is needed.` and the link `Set your site` with `href` `/setup`, whose press leaves the
   path `/start` by `history.pushState` (063 FR-034's rule with a kind set).
5. **Given** the Observe rig with K plus `target` M42 and no `guidance`, **When** a committed
   test settles, **Then** it asserts the region `Target` holding the heading level 1 `M42 ·
   Great Orion Nebula`, the text `Nebula with cluster` and the text `Loading guidance…`, and
   no text `Pointable now`.

### User Story 3 - What to do next: GoTo, Track, Nudge and the rows (Priority: P1)

As the observer, I start a GoTo or push the tube, turn Track on, nudge or recenter, pick the
next target, or send the telescope to a row of what to look at next.

**Why this priority**: Observe's purpose is moving the telescope to the target.

**Independent Test**: `crates/finder/web/src/components/ObserveActions.test.tsx`, new,
under `npm test`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles and presses,
   within the region `Target`, the button `GoTo M42`, **Then** it asserts within that region
   the enabled button `GoTo M42`, the text `or push the tube there`, the button `Nudge` with
   `aria-expanded` `false`, and the region `Track` holding the switch `Track` not checked and
   no text `Tracking error (RMS, last minute)`; no button `Next target` or `GoTo again` in the
   region; and that the press sends `POST /api/goto`.
2. **Given** the Observe rig with aimed(PUSH) plus `"goto_refusal":"the night has no sync
   yet"`, and a second render with aimed(PUSH) plus `track` SATURN, **When** a committed test
   settles each, **Then** it asserts in the first the button `GoTo M42` disabled and described
   by `the night has no sync yet`, and no text `or push the tube there`; and in the second
   the button `GoTo M42` enabled and the text `Track is on: GoTo hands Track the new target.`
   within the region `Target`.
3. **Given** the Observe rig with aimed(ON) plus `track` TRACKING and `imaging_camera`,
   **When** a committed test settles, presses `Nudge`, presses `Nudge` again, presses `GoTo
   again` and then `Next target`, **Then** it asserts within the region `Target` the buttons
   `Nudge`, `Next target` and `GoTo again`, no button `GoTo M42`, in the region `Track` an element with the role `status` whose
   text is `Tracking M42`, and no text `Tracking error (RMS, last minute)` in the region; after the
   first press `Nudge` `aria-expanded` `true` and the region `Nudge` holding the buttons
   `Nudge up`, `Nudge right`, `Nudge down` and `Nudge left`; after the second no region
   `Nudge`; that `GoTo again` sends `POST /api/goto`; and that `Next target` opens the dialog
   `Choose a target`.
4. **Given** the Observe rig with aimed(ON) plus `track` PUSHED, **When** a committed test
   settles, **Then** it asserts within the region `Target` the button `Recenter M42` inside
   the region `Track` and no button `Nudge`.
5. **Given** the Observe rig with aimed(ON), and a second render with aimed(ON) less its
   `mount`, **When** a committed test settles, emits live(aimed(ON)), presses the button `GoTo
   M78` in the first and `Choose M78` in the second, **Then** it asserts in the first the
   region labelled by the heading `What to look at next` holding the buttons `GoTo M78`,
   `Choose M8`, `Choose M20`, `Choose M17`, `GoTo M79` and `GoTo M50`, each in the list item
   of its id, and that the press sends `PUT /api/session` `{"target":"M78"}` and, after its
   answer, `POST /api/goto`, in that order; and in the second the buttons `Choose M78` and
   `Choose M79`, no button whose name begins `GoTo`, and that the press sends `PUT
   /api/session` `{"target":"M78"}` and no `POST /api/goto`.
6. **Given** the Observe rig with K, **When** a committed test settles, emits live(K) and
   presses `Search every target`, **Then** it asserts the button `Search every target` in
   `main` after the region labelled by `What to look at next`, and the dialog `Choose a
   target` open after the press.

### User Story 4 - The GoTo card shows the slew live and where it landed (Priority: P1)

As the observer, I watch a GoTo go: the mount's own count of where it is, what is left to go,
each correction, and plain words when the telescope did not follow, and I can cancel it.

**Why this priority**: On a field night a slew read "Slewing" for 35 s with nothing else
(goto-moving), and a slipping clutch went unseen through five corrections (goto-not-moving).

**Independent Test**: `crates/finder/web/src/components/GoToCard.test.tsx`, new, under
`npm test`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with SLEW, **When** a committed test settles and emits
   live(SLEW), **Then** it asserts within the region `Target` the region `GoTo` holding the
   text `GoTo · slewing`, the text `11.7° to go`, the list `GoTo steps` with the items `Slew`,
   `Solve`, `Correct` and `On target` in order, `Slew` alone with `aria-current` `step`, the
   texts `Mount now, from its own counts: alt 41.2° · az 121.5°` and `Going to alt 29.6° · az
   119.8°`, and the button `Cancel GoTo`; within the region `Target` no element `[data-push]`
   and no button `GoTo M42` or `GoTo again`; in `main` the text `The chart and the push words
   come back at the first solve after the mount stops.` and no image whose name begins `Chart
   of`.
2. **Given** the Observe rig with SLEW, **When** a committed test settles and presses `Cancel
   GoTo`, **Then** it asserts that the press sends `POST /api/stop` with no body and that a
   `GET /api/session` follows it.
3. **Given** the Observe rig with SLEW, **When** a committed test settles, emits live(SLEW),
   then sets the session to CORRECT and waits 1 s, then to DONE, emits live(DONE) and waits
   1 s, then to SLEW and waits 1 s, **Then** it asserts at CORRECT the region `GoTo` holding `GoTo · planning
   correction`, `Correct` alone current, the list `GoTo corrections` with one item `Arrived
   250″ off`, no text ending `to go`, and the image `Chart of Live frame 42 with the solution
   drawn on it` in `main`; at DONE no region `GoTo`, and the region `Target`'s text holding
   `On target · 14″` and `GoTo done · 21″ from the target` and its list `GoTo corrections`
   holding `Arrived 250″ off` and `Correction 1 · 21″ off` in order; and at SLEW again the
   region `GoTo` with no list `GoTo corrections`.
4. **Given** the Observe rig with STOPPED, **When** a committed test settles and presses `GoTo
   again`, **Then** it asserts within the region `GoTo` an element with the role `alert` whose text is `GoTo
   stopped`, the text
   `the azimuth axis turned 2.2° but the telescope moved 0.1′: check the mount for a snag or
   a slipping clutch` and the button `GoTo again`; within the region `Target` the element
   `[data-push]` and no button `GoTo M42`; and that the press sends `POST /api/goto`.

### User Story 5 - More holds the numbers and the extras (Priority: P2)

As the observer, I open More for where the frame points in RA and Dec, the turn and tilt, the
tracking error, the field list, the live photo and the sky survey, and close it again.

**Why this priority**: The map keeps every one of these; More keeps them off the first screen.

**Independent Test**: `crates/finder/web/src/components/ObserveMore.test.tsx`, new, under
`npm test`.

**Acceptance Scenarios**:

1. **Given** the Observe rig with aimed(PUSH) plus `track` TRACKING and `imaging_camera`,
   **When** a committed test settles, emits live(that session) and presses the button
   `More`, **Then** it asserts that before the press `More` has `aria-expanded` `false` and
   there is no region `More`; after it `aria-expanded` `true` and the region `More` holding
   the region labelled by the heading level 2 `Orion` with the text `30 of 67 stars
   matched`; the text `turn clockwise 3° · tilt down 1°`; the terms `Tracking error
   (RMS, last minute)`, `Field rotation` and `Longest exposure (1 px smear)` with the values
   `5″`, `0.25°/min` and `3.7 s`; the heading `In the field`; the image `Live preview, frame
   42`; and the button `Show the survey image`; and in the document one heading `Orion`.
2. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles, emits
   live(aimed(PUSH)) and presses `More` twice, **Then** it asserts no region `More` after the
   second press, `More` `aria-expanded` `false`, and no image named beginning `Live preview`.
3. **Given** the Observe rig with K, **When** a committed test settles and presses `More`,
   **Then** it asserts the region `More` holding no heading of level 2, no text beginning
   `turn `, and no button `Show the survey image`.

### User Story 6 - The chart stays steady; the rings come back behind a switch (Priority: P2)

As the observer, I see the stars on the chart as steady dots sized by brightness, not rings
that come and go each frame, and I can bring the solve's rings back when I need them.

**Why this priority**: U6: the owner finds the per-frame rings "annoying as hell".

**Independent Test**: `crates/finder/web/src/components/SteadyChart.test.tsx`, new, under
`npm test`.

**Acceptance Scenarios**:

1. **Given** `Chart` rendered with `steady`, `live`, `layers` `DEFAULT_LAYERS`, the label
   `Live frame 42` and the report ORION2, then rerendered with ORION2 whose every star has
   `matched` false and no `detected`, **When** a committed test reads each render, **Then** it
   asserts in both 55 elements `[data-star]`, each holding one `circle.dot` and no
   `circle.ring`; that `HIP 26727`'s dot radius over `HIP 28413`'s equals (3 − 0.3 × 1.74) /
   (3 − 0.3 × 4.53) within 1 %; that each star's dot radius is the same in both renders; and
   that the figure holds no group `Show on the chart`.
2. **Given** the Observe rig with aimed(PUSH), **When** a committed test settles, emits
   live(aimed(PUSH)), reads the chart, then presses `More` and the switch `Solve rings`,
   **Then** it asserts before the switch the chart's figure holding elements `circle.dot` and
   no `circle.ring`, and no group `Show on the chart` in the document; after it the switch
   `Solve rings` checked, the figure holding elements `circle.ring` and no `circle.dot`, and
   the group `Show on the chart` holding buttons whose names begin `Grid`, `Matched` and
   `Deep sky`.

### User Story 7 - A banner says what an MCP client did (Priority: P2)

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
2. **Given** the Observe rig with K and `GET /api/activity` answered `{"activity":[A1]}` at its
   first request and `{"activity":[A1,A2,A3]}` after, and `GET /api/imaging` answered
   `{"state":"off"}`, **When** a committed test settles, after 5 s presses the region's link
   `Watch`, **Then** it asserts before the press the region
   holding `An MCP client started an imaging run on M42` and the link `Watch` with `href`
   `/imaging`; after it the path `/imaging` by `history.pushState`, the heading `Imaging`, and
   the region still holding those words with no link `Watch`.
3. **Given** the Observe rig with K without the kind and `GET /api/activity` answered as in
   scenario 1, **When** a committed test settles and after 10 s, **Then** it asserts no request
   to `/api/activity` and no region `MCP activity`.
4. **Given** the Observe rig with K and `GET /api/activity` answered `{"status":"ok"}`, then a
   `500` with `{"error":"down"}`, then `{"activity":[A1,A2]}`, then `{"activity":[A1,A2,A3]}`,
   **When** a committed test settles and after 15 s in 5 s steps, **Then** it asserts four
   requests to `/api/activity`, no region `MCP activity` until the fourth answer and after it
   the region holding `An MCP client started an imaging run on M42`, and no uncaught error.

### User Story 8 - Observe fits the phone's first screen, the laptop's two columns and the night (Priority: P2)

As the observer, I see the target, its status and the chart on my phone's first screen, the
chart beside the rest on the Surface or a laptop, and all of it red at night.

**Why this priority**: The phone first, then the Surface (the owner's order); the night.

**Independent Test**: `crates/finder/web/e2e/observe-page.spec.ts`, new, on the new
Playwright project `observe` (owner approval 1), under `CI=1 npm run e2e`;
`crates/finder/web/src/observeWords.test.ts`, new, under `npm test`.

**Acceptance Scenarios**:

1. **Given** the observe console aimed in the browser, **When** a committed Playwright test
   opens `/` in a 390 by 844 viewport and in a 412 by 915 one, day mode, and waits for the
   image whose name begins `Chart of`, **Then** it asserts in each that the region `Target`'s
   heading `M42 · Great Orion Nebula`, its region `Track` and the chart's image lie wholly in
   the viewport; that the image's bottom lies at or above the top of the navigation `Pages`;
   that the region `Target` precedes the image vertically; and that the page fits.
2. **Given** the observe console aimed in the browser, **When** a committed Playwright test
   opens `/` in a 412 by 915 viewport, waits for the chart, presses `More`, takes a full-page
   screenshot, turns night mode on and takes another, **Then** it asserts the region `More`
   visible, the page fitting by day and by night, and the page red by day and red at night.
3. **Given** the observe console aimed in the browser, **When** a committed Playwright test
   opens `/` in a 1280 by 800 viewport and in a 1440 by 900 one, waits for the chart, then
   scrolls to the page's end, **Then** it asserts in each that the chart's image's left edge
   lies right of the region `Target`'s right edge, both tops within the viewport's first
   300 px before the scroll, the image wholly in the viewport before and after the scroll,
   and the page fitting.
4. **Given** the observe console aimed in the browser and the test routing `GET
   /api/activity` with Playwright's `page.route` to `{"activity":[]}` at its first request and
   to `{"activity":[A2]}` after, **When** a committed Playwright test opens `/` in a 390 by
   844 viewport, waits up to 15 s for the region `MCP activity`, takes a full-page screenshot
   with night mode on, **Then** it asserts the region holding `An MCP client started a GoTo to
   M42` and the button `Close`, the page fitting, and the screenshot red at night.
5. **Given** `DESIGN.md` and `.impeccable/design.json`, **When** a committed test reads them as
   `crates/finder/web/src/test/files.ts`'s `readWebFile` reads files, **Then** it asserts that
   `DESIGN.md`'s lines hold `### Observe page — built`, `### Steady chart — built` and `### MCP
   activity banner — built` once each, and that the design file's components hold `Observe
   Page`, `Steady Chart` and `MCP Activity Banner` once each.

### Edge Cases

- **No kind**: `/` is today's console view with 063's frame, its frame chip, `Chart a frame`,
  the sample restore, the layers and the rings; no activity is read (FR-001, FR-019).
- **A kind and no scope node, or no frame yet**: the waiting line and `Open Start` (FR-004).
- **No mount**: no GoTo, Nudge or Track; the rows' buttons read `Choose` (FR-007 to FR-010).
- **A planet target**: its heading is its `id` (`Saturn`); the rest as any target.
- **A target with no common name**: the heading is its Messier name or `id` alone.
- **Track holding another target**: GoTo hands Track the new target (067 decision 4 (b)); the
  line says so (FR-007).
- **A followed push** (038): Recenter shows in Track's line and Nudge hides until the observer
  recenters (FR-008); Track follows every push, even while no frame solves.
- **A GoTo started by an MCP client**: the card shows it as any GoTo; the banner says who
  started it (FR-012, FR-020).
- **A GoTo already running at load**: the corrections list starts from what the page reads.
- **A down row** (`up` false): `Choose`, never `GoTo` (FR-010).
- **The live stream stalls**: `Pointing stale` and how long (FR-006); the chart holds the last
  solve for two unsolved frames as today (`crates/finder/web/src/components/Chart.tsx:56`).
- **Solve rings on**: today's chart and its legend chips; the layers chosen there stay when the
  switch goes off (FR-018).
- **The survey offline**: SurveyView's own words, as today.
- **An activity read that fails or answers junk**: nothing shown, nothing thrown (FR-019).
- **Two windows**: each keeps its own seen and closed entries and its own More.
- **360 px and narrower** are not measured.

## Requirements *(mandatory)*

### Functional Requirements

**Observe and its rule** (US1):

- **FR-001**: While the observing session holds `session_kind` (062 FR-006), read from
  `GET /api/session` and never from a checklist read (063 plan trap 9), the page at `/` SHALL
  show Observe, a `main` of its own, in place of today's console view
  (`crates/finder/web/src/App.tsx:202-308`); while the session holds none, `/` SHALL be
  today's console view, unchanged by this spec (decision 1) (US1-S1, US1-S4).
- **FR-002**: While the session holds `session_kind`, the top bar SHALL hold no frame chip
  (named `Frames`, or the frame's label once one is charted,
  `crates/finder/web/src/components/TopBar.tsx:77-93`) on any page, and Observe
  SHALL show no `Chart a frame` card (`crates/finder/web/src/App.tsx:333-357`), no `That frame
  did not go through.` note and no health-line footer
  (`crates/finder/web/src/App.tsx:302-306`); it SHALL chart only the live report the page
  shows today as live (`showLive`, `crates/finder/web/src/App.tsx:123-127`), never an uploaded
  or sample frame, whose restore still runs (decision 1) (US1-S1, US1-S5).
- **FR-003**: With no target, Observe's `main` SHALL begin with the region `Pointing`: while a
  solved live report is charted, the text `Pointing at`, the heading level 1 of the report's
  constellation name and `<ra_text> · <dec_text> · solved <age> ago`, `<age>` the live
  pointing's age worded as `crates/finder/web/src/components/GuidanceBlock.tsx:23-31` words
  it; while the charted live report has no pointing, the heading `No match` and `<stars>
  stars in the last frame` from the live report's `stars`; while no live report has come, the
  heading `Observe` (US1-S1, US1-S2, US1-S3).
- **FR-004**: With a live report, Observe SHALL show today's live chart (`Chart` as
  `crates/finder/web/src/App.tsx:255-264` draws it, live, labelled `Live frame <id>`) and,
  when the report has a pointing, after the chart, `In the field: <ids> · <n> stars`, the
  report's object ids in its order joined by ` · ` and `n` the live report's `stars`, or `In
  the field: <n> stars` with no object; with none, `Waiting for the finder camera's first live
  solve.` and the link `Open Start` (`/start`, 063's `PageLink`) (US1-S1, US1-S2, US1-S3).

**The target line** (US2):

- **FR-005**: With a target, Observe's `main` SHALL begin with the region `Target` in place of
  `Pointing`, holding the heading level 1 `<name>`, `<name>` the target's `messier` or else its
  `id`, then ` · ` and its first common name when it has one; then `<kind>` and, once guidance
  is read, ` · <class>` in TargetSheet's words
  (`crates/finder/web/src/components/TargetSheet.tsx:8-14`); then its status (FR-006)
  (US2-S1, US2-S5).
- **FR-006**: The status SHALL be the first that holds: the live pointing stale (useLive's
  `stale` or the guidance's) → `Pointing stale` and `no solve for <age>`; no guidance →
  `Loading guidance…`; `no_site` → `A site is needed.` and the link `Set your site` (`href`
  `/setup`, opening the page 063 FR-034 opens); `sun_guard` → `<name> · inside the Sun guard`
  and `The console will not point within 15° of the Sun.`; `below_horizon` → `<name> · below
  the horizon`; `too_low` → `<name> · too low` and `under your <min>°`; each of those two then
  `It never reaches <min>° at this site.` when `never`, and the times `Rises`, `Transits`,
  `Sets` that the guidance holds, each a `<time>` as
  `crates/finder/web/src/components/GuidanceBlock.tsx:112-132` draws them; `pointable` with
  `turn_deg` and `tilt_deg`: when both round to 0.0° as the push words round them
  (`crates/finder/web/src/components/GuidanceBlock.tsx:103-110`), `On target · <n>″` with `n`
  the separation in whole arcseconds, or `On target` with no separation (decision 4); else the
  push words `[data-push]` `<right|left> <x>° · <up|down> <y>°` and then `<s>° away · pointing
  <age> ago`, `<s>` the separation to a tenth, or `pointing <age> ago` with no separation;
  `pointable` with neither, nothing. `<name>` here is the `messier` or else the `id` (US2-S1
  to US2-S5).

**What to do next** (US3):

- **FR-007**: While a mount is connected, no GoTo card shows (FR-015) and the target is not on
  target, the region `Target` SHALL hold `GoTo <name>`, GoToControl's button with its refusal,
  its description and its error, without its progress line (a `label` and `progress` prop,
  defaults as today); while that button is enabled, `or push the tube there`; and while Track
  is on (`track.wanted` and a state other than `off`) holding a target other than the
  session's, `Track is on: GoTo hands Track the new target.` (067 decision 4 (b)) (US3-S1,
  US3-S2).
- **FR-008**: On target, the region SHALL hold instead `Next target`, which opens the target
  sheet, and, while a mount is connected and no GoTo card shows, `GoTo again` (GoToControl's
  button). In either case, while a mount is connected and Recenter is not offered (the rule of
  `crates/finder/web/src/components/TrackControl.tsx:35-36`, exported for it), the region
  SHALL hold `Nudge` with `aria-expanded`, which shows today's Nudge block (NudgeBlock) below
  it and hides it on a second press (US3-S1, US3-S3, US3-S4).
- **FR-009**: The region SHALL hold Track's control (TrackControl: the switch, Recenter, its
  status and its end reason) without its readout, which moves under More (FR-016) (a
  `readout` prop, default as today) (US3-S1, US3-S3, US3-S4).
- **FR-010**: Observe SHALL show today's `What to look at next` (NextTargets, with App's
  reference and the live report's nearby) after `In the field`, each row with a button: `GoTo
  <id>` while a mount is connected and the row is not shown as down, which sends `PUT
  /api/session` `{"target":"<id>"}` and, once it answers, `POST /api/goto`; else `Choose <id>`,
  which sends the `PUT` alone; NextTargets takes the row's button as an optional prop and draws
  no button without it (US3-S5).
- **FR-011**: With no target, Observe SHALL hold `Search every target` after `What to look at
  next`, which opens the target sheet (US3-S6).

**The GoTo card** (US4):

- **FR-012**: While a GoTo runs (`gotoRunning`,
  `crates/finder/web/src/components/GoToControl.tsx:4-6`), the region `Target` SHALL hold the
  region `GoTo`: `GoTo · <slewing|solving|planning correction>`; `<d>° to go` from
  `goto.destination.to_go_deg` to a tenth, when present; the list `GoTo steps` of `Slew`,
  `Solve`, `Correct` and `On target`, the state's step with `aria-current="step"`; `Mount now,
  from its own counts: alt <a>° · az <z>°` from `mount.counted`, when present; `Going to alt
  <a>° · az <z>°` from `goto.destination`, when present, each to a tenth; the list `GoTo
  corrections` (FR-013) when it has an item; and `Cancel GoTo`, which sends `POST /api/stop`
  with no body and reads the session again (US4-S1, US4-S2, US4-S3).
- **FR-013**: The page SHALL keep, from a GoTo's `slewing` with `correction` 0 until the next
  such start or a change of target, each `goto.error_arcsec` it reads that is not null and differs from the one kept before it,
  in order;
  the list `GoTo corrections` SHALL show the first as `Arrived <e>″ off` and each later one as
  `Correction <c> · <e>″ off`, `<e>` in whole arcseconds and `<c>` the `correction` read with
  it (067's plan, § Interplay, "For 069") (US4-S3).
- **FR-014**: While the GoTo's state is `failed` or `halted`, the region `GoTo` SHALL hold an
  element with the role `alert` reading `GoTo stopped`, the GoTo's `reason` as the console
  words it (067 FR-006), and `GoTo again` (GoToControl's button); while it is `done`, no
  region `GoTo`, and the region `Target` SHALL add `GoTo done · <e>″ from the target` from
  `error_arcsec` and the list `GoTo corrections` (US4-S3, US4-S4).
- **FR-015**: While a GoTo runs, the region `Target` SHALL hold no status (FR-006) and no
  `GoTo <name>` or `GoTo again` outside the card; while its state is `slewing`, Observe's chart
  and `In the field` SHALL give way to `The chart and the push words come back at the first
  solve after the mount stops.` (decision 5) (US4-S1, US4-S3, US4-S4).

**More** (US5):

- **FR-016**: Observe SHALL hold, last in its `main`, the button `More` with `aria-expanded`,
  `false` at load, which shows and hides below it the region `More`, holding in this order:
  today's chart header (ChartHeader, `crates/finder/web/src/components/ChartHeader.tsx:59-125`)
  for the charted live report, its heading at level 2 (a `level` prop, default 1); with turn
  and tilt, `turn <clockwise|anticlockwise> <t>° · tilt <up|down> <u>°` as
  `crates/finder/web/src/components/GuidanceBlock.tsx:86-89` words it; Track's readout
  (`crates/finder/web/src/components/TrackControl.tsx:68-85`, exported as its own block);
  today's field list (FieldList) for a solved report; the live photo (LivePreview) while a
  preview has come; and the sky survey (SurveyView) for a solved report (decision 3) (US5-S1,
  US5-S2, US5-S3).

**The steady chart** (US6):

- **FR-017**: `Chart` SHALL take `steady`, default false (today's chart). With it, every
  catalog star of the shown report SHALL be drawn, whatever its `matched`, `detected` or held
  `seen`, as one filled `circle.dot` of radius `min(3, max(1, 3 − 0.3 × mag))` CSS pixels in
  the on-photo ink (`--color-on-photo-2`), named as today, with no `circle.ring`; the grid,
  the deep-sky objects, the centroids, the furniture, the aim mark, the up mark, the target
  mark and the imaging field as today; and the figure's caption SHALL hold no legend, only the
  picked mark's line while a mark is picked (US6-S1).
- **FR-018**: More SHALL hold the switch `Solve rings`, off at each load; Observe SHALL draw its
  chart with `steady` while it is off, and as today, rings and legend chips, while it is on;
  the layers chosen with the chips SHALL stay when it goes off (decision 2) (US6-S2).

**The MCP activity banner** (US7):

- **FR-019**: While the session holds `session_kind`, the page SHALL read `GET /api/activity`
  (062 FR-033) at load and every 5 s while the document is visible (063's `usePolling`); a read
  SHALL count only when it answers `200` with a list under `activity`, and any other answer or
  a failed request SHALL change nothing and throw nothing; every entry of the first read that
  counts is seen (decision 7) (US7-S1, US7-S3, US7-S4).
- **FR-020**: On every page, under the top bar, the region `MCP activity` SHALL show the
  newest entry whose `seq` is above every `seq` seen and closed: its `words`; the link `Watch`
  (`href` the entry's `watch`, opening it by `history.pushState`) while it has a `watch` other
  than the page's path; and `Close`, which hides it until a newer entry. The page SHALL never
  change its path by itself (G23) (US7-S1, US7-S2, US7-S4).

**Wide, in a browser, and the words** (US8):

- **FR-021**: From 64rem Observe's `main` SHALL be two columns by grid placement over the same
  document order: the chart, or the line that stands for it, right, sticky as today's chart
  column (`crates/finder/web/src/App.tsx:252-254`), and everything else left (w-observe)
  (US8-S3).
- **FR-022**: Observe SHALL fit 390, 412, 1280 and 1440 px wide by day and at night; at 390 by
  844 and 412 by 915 with a target, its first screen SHALL hold the region `Target`'s heading,
  its Track line and the chart's image, the image ending at or above the page bar's top (063
  FR-011); every part SHALL take the night tokens (US8-S1, US8-S2, US8-S4).
- **FR-023**: `DESIGN.md` SHALL describe Observe (`### Observe page — built`: the rule of
  decision 1, the regions in order, the wide columns), the steady chart (`### Steady chart —
  built`: the dot's radius rule and the switch) and the banner (`### MCP activity banner —
  built`); `.impeccable/design.json` SHALL gain `Observe Page`, `Steady Chart` and `MCP
  Activity Banner` (US8-S5).

### Key Entities

- **Observe**: the page at `/` once the session holds a session kind; today's console view
  without one.
- **Region `Pointing`**: where the finder camera points, with no target.
- **Region `Target`**: the target, its status, what to do next, and the GoTo card.
- **GoTo card**: the region `GoTo` inside `Target` while a GoTo runs or has stopped.
- **More**: the button and the region it shows.
- **Steady chart**: `Chart` with `steady`: catalog stars as dots by brightness.
- **MCP activity banner**: the region `MCP activity` over 062's `GET /api/activity`.
- **Session kind**: 062 FR-006, in `GET /api/session` as `session_kind`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every existing test passes unchanged; the only changes beside new files are
  owner approvals 1 and 2.
- **SC-002**: On a 390 by 844 phone with a target, the target's heading, its Track line and the
  chart are on the first screen (US8-S1).
- **SC-003**: Observe fits 390, 412, 1280 and 1440 px and is red only at night (US8-S1 to
  US8-S4).
- **SC-004**: Each story's whole diff stays under 60 % of 65,536 B (plan.md § Plan traps 1).

## Assumptions

- 062 lands before this spec builds, with `session_kind` in `GET /api/session` (FR-006),
  `PUT /api/setup/kind` (FR-007) and `GET /api/activity` (FR-033) as written at 8915fbd1; 063
  lands with `PageLink`, `usePolling`, the page bar `Pages`, FR-034's `/setup` rule and
  `session_kind` reaching the page's session (plan.md § Prerequisites 2); 066 lands (it writes
  `api.ts`, `playwright.config.ts`, `DESIGN.md`, `.impeccable/design.json` and `dist`); 067's
  `goto.destination` and `mount.counted` and 071 have landed. This trio is re-anchored on them
  before its flip.
- The simulated console solves live frames with a site, a target and the telescope placed, as
  `crates/finder/web/e2e/tracking.spec.ts:42-57` finds.
- The card's, the status's and the banner's words are this spec's plain words; 064 rewrites
  them for a newcomer.
- The page needs no new npm package (constitution).

## Work Graph

```yaml
US1:
  depends_on: []
  implements: [FR-001, FR-002, FR-003, FR-004]
US2:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-005, FR-006]
US3:
  depends_on: []
  depends_on_merged: [US2]
  implements: [FR-007, FR-008, FR-009, FR-010, FR-011]
US4:
  depends_on: []
  depends_on_merged: [US3]
  implements: [FR-012, FR-013, FR-014, FR-015]
US5:
  depends_on: []
  depends_on_merged: [US4]
  implements: [FR-016]
US6:
  depends_on: []
  depends_on_merged: [US5]
  implements: [FR-017, FR-018]
US7:
  depends_on: []
  depends_on_merged: [US6]
  implements: [FR-019, FR-020]
US8:
  depends_on: []
  depends_on_merged: [US7]
  implements: [FR-021, FR-022, FR-023]
```

Eight stories, each estimated under 60 % of 65,536 B (39,321 B) at 1.35 times its estimate
(plan.md § Plan traps 1), merged in this order: Observe and its rule; the target line; what to
do next; the GoTo card; More; the steady chart; the activity banner; wide, the browser and the
words. Each merges after the one before it.
