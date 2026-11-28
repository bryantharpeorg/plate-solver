---
state: ready
depends_on_landed: ["013-live-finder", "015-tracking", "016-mcp", "030-imaging-camera-link", "035-live-stack", "036-tracking-from-subs", "037-imaging-run", "040-stack-waits-for-steady", "051-tools-page-focuses-either-camera", "056-console-opens-to-a-paired-phone", "058-preview-frames-save-nothing"]
# Drafted 2026-11-27 against `main` at f6d4f5fd, at the owner's ask of 2026-11-27 (the
# owner picked "Live-stack controls" from the operator seat's options after a field night;
# the label and its description are the seat's words, not the owner's). A first cut also
# stacked a saved stack again; it was probe-built and given a cynical review, and the owner
# then chose "Count now, decide later", so stacking again is deferred and its evidence kept
# in owner decision 3. The three stories below were probe-built on the branch `probe/059`
# from f6d4f5fd's tree (tip b1246403), each under 60 % of 65,536 B at 1.35 times its probe
# size (plan.md § What was run and what was read). A probe round then built them from
# this text alone on `probe/059-r1` from d1bbbb37 (tip eb1670d6): 0 blocking and 11
# clarity defects, among them a raise that a counted stack took while it saved (R1). Its
# fold is proven in new commits on that branch, 6e1d0cbd, 929a2e6b and d5bd8c00, with
# every `lint` and `test` gate command passing at d5bd8c00. The owner's C13 fix of
# 2026-11-28 (a `subs` count refused while an imaging run is on: FR-003, US1-S7) is proven
# in 34646b15 (tip) on the same branch, with the Rust gate commands passing there and no
# page file changed since d5bd8c00; the stories measure US1 21,817 B, US2 19,338 B and US3
# 14,975 B without `dist` (plan.md § What was run). Every `path:line` here was
# read at f6d4f5fd, and every one into a file changed since re-read at e6b92e5d. Decision 3
# is settled by the owner, and the owner answered decisions 1, 2, 4 and 5 on 2026-11-28
# with their recommendations, which the scenarios were written to. 013 is named for
# the simulated console the browser test runs on; 015 for Track's longest exposure; 016
# for MCP; 030 for the synthetic imaging camera of the stand-in rig; 035 for the stack;
# 036 for the longest exposure a stack keeps to; 037 for `MAX_SUBS`, which the count
# reuses; 040, 051, 056 and 058 because each last changed on `main` a file this spec
# writes (plan.md
# § Refinement Record). 052, 053, 054, 055, 056, 057 and 058 are drafted beside this spec
# and write files it writes: 052 and 053 the README and `crates/finder/tests/console/main.rs`;
# 054 those, `api.ts` and `dist`; 055 the README, `crates/finder/src/mcp/tools.rs`,
# `crates/finder/tests/mcp/main.rs`, `playwright.config.ts`, `api.ts` and `dist`; 056 the
# README and both test binaries' `main.rs`; 057 the README, `tools.rs`, the MCP `main.rs`,
# `playwright.config.ts`, `api.ts`, `dist` and `crates/finder/src/imaging/run.rs`, whose
# `MAX_SUBS` US1 reuses; 058 the README, `tools.rs`, both `main.rs`, `playwright.config.ts`,
# `api.ts`, `dist` and `crates/finder/src/imaging/routes.rs`, which holds the stack's
# route; and 055, 056 and 057 write `crates/finder/src/api.rs`, whose `sim_json` makes the
# JSON refusal FR-001 quotes. This spec is re-anchored at its flip on whichever of them has
# landed by then (plan.md § Prerequisites 2).
# Re-anchored on 2026-11-28 on `main` at e6b92e5d, where 052 to 056 and 058 had landed and 057
# had landed its US1 to US4 (its US5 and US6 build beside this spec): 056 and 058 join
# `depends_on_landed`; the record's last writers name 056's US4 and 058's US3 and US4,
# which last changed files this spec writes; every `path:line` into a changed file moved
# with its line; the probe's code replayed onto e6b92e5d (only `dist` conflicted: `main`'s
# kept and rebuilt) and passed every gate there.
# Flipped to `ready` on 2026-11-28 at the owner's ask ("Flip 059, recs + fix": a yes to
# the seat flipping it itself with its recommended answers and the C13 fix once the
# re-anchor passes), with every prerequisite in plan.md met and none waived.
---

# Feature Specification: The Live Stack Stops at a Count

**Feature Branch**: `059-stack-stops-at-a-count`

**Created**: 2026-11-27

**Status**: Ready

**Input**: On a field night every stack was 035's plain live stack, started on the
tracking target and stopped by hand. It has no count: the first was stopped on the
owner's "do 20 subs" when it had taken 24. The console kept 5.0 s subs while Track's
longest exposure read 5.2 s, then 4.9 s, and about 3.7 s later on. The seat's description
of the owner's pick: "Stop a stack after N subs ("do 20" took 24), calibrate with darks
during the stack and re-calibrate saved runs, and warn when a sub is longer than Track's
longest exposure allows." Asked, after a review, whether this spec should also stack a
saved stack again, the owner chose "Count now, decide later". Give the live stack a count
it stops and saves at, on the console, the Imaging page and MCP, and say in the README
which longest exposure a stack keeps to.

## Clarifications

### Session 2026-11-27 (the probe on `main` at f6d4f5fd)

- Q: What does this trio read besides itself? → A: Nothing about the feature. `spec.md`
  holds every requirement and scenario, and `plan.md` every design decision, the
  interfaces, the shapes that existing tests pin and the alternatives rejected. The
  probe's branch and logs are not in the repository; what they showed is written here.
- Q: What does the live stack do with a count today? → A: Nothing: it takes "subs ...
  until stopped" (`crates/finder/src/imaging/stack/service.rs:2`). `StartRequest` holds
  `reject`, `focus_gate`, `gains` and `stretch` and refuses any other key
  (`crates/finder/src/imaging/stack/service.rs:53`); a stack ends `stopped` on a stop or
  an aborted exposure and `camera` on three failed subs or a refusal (035 FR-018). The
  imaging run (037) has its own `subs`, from 1 to its `MAX_SUBS`
  (`crates/finder/src/imaging/run.rs:35`), which it checks against the stack's `stacked`
  each time it polls, every 250 ms (`crates/finder/src/imaging/run.rs:31`,
  `crates/finder/src/imaging/run.rs:1372`); it starts its stack with no count
  (`crates/finder/src/imaging/run/console.rs:653`). Read, not run.
- Q: What does "calibrate with darks during the stack" ask of this spec? → A: Nothing
  new. Each sub is calibrated, as it is stacked, through the calibration library as it is
  at that moment (`crates/finder/src/imaging/stack/service.rs:1301`): the library picks
  the closest master dark whose settings match the sub's
  (`crates/finder/src/imaging/calibration/library.rs:506`), the newest matching flat and
  the dark's bad-pixel map, and names what it lacks in `missing`
  (`crates/finder/src/imaging/calibration/library.rs:540`). So darks taken before a stack
  calibrate it today. Darks taken after a stack reach it only if it is stacked again,
  which the owner deferred (owner decision 3). Read, not run.
- Q: Which longest exposure does a stack keep to? → A: Its own. 036 holds each stack's
  subs to the longest exposure for the hour ahead at the steering's corner smear, 6 px
  unless set (`crates/finder/src/imaging/steering.rs:341`), measured from the set point to
  the farthest corner of the region read out, at its binning
  (`crates/finder/src/imaging/steering.rs:172`): a longer exposure is halved when the
  stack starts (`crates/finder/src/imaging/steering.rs:186`), the stack pauses while the
  limit now is under half its exposure (`crates/finder/src/imaging/steering.rs:493`), and
  the view's `over_limit` (`crates/finder/src/imaging/steering.rs:743`) puts up the
  Imaging page's alert "Corner stars are trailing: …"
  (`crates/finder/web/src/components/SteeringBlock.tsx:131`). Track's readout is the same
  formula, `ephemeris::longest_exposure` (`crates/finder/src/ephemeris.rs:105`), for 1 px
  at half the sensor's diagonal (`crates/finder/src/session.rs:238` to
  `crates/finder/src/session.rs:243`, `crates/finder/web/src/components/TrackControl.tsx:80`).
  So the two differ by the ratio of the smears, 6 at the default, only for a full frame
  at binning 1 with the set point at the centre; a region, a binning or a set point off
  the centre changes the ratio. At the field night's sensor and the rotations behind
  Track's readings of 5.2, 4.9 and 3.7 s, the stack's own limit at 6 px was 31.2, 29.4 and
  22.2 s, so its 5 s subs were kept (run, plan.md § What was run); at 5 s the corner
  smeared about 1.0 to 1.4 px. 6 px at the imaging camera's 0.5475″ per pixel is about
  3.3″, two thirds of the night's star width of about 4.9″ by 6″. The night's star shapes,
  a median elongation of 1.17 to 1.25, were the same at the corners as at the centre (the
  field report): in quadrature an added smear of about 3.5″, about 6 px, along one axis
  within 5 s. That is drift during the sub, from tracking error (Track read 0 to 35″) or
  wind, which neither limit measures, and not field rotation; the focus gate, the one
  check that drops a sub for how its stars look, was off all night. So a sub longer than
  Track's reading needs no new rule here; the README says which limit holds and what
  neither measures (owner decision 2).
- Q: What of the 0.5 s stack's dropped subs? → A: 175 of its 382 were `behind`: the
  solver kept up with about half of them. This spec leaves the cadence as it is (out of
  scope). Their files are saved, with no solve sidecar; the owner's processing plan takes
  them all (owner decision 3).

### Session 2026-11-27 (cynical review r1 and the owner's scope)

- Q: What became of stacking a saved stack again? → A: The first cut of this spec also
  stacked a saved stack's subs again with the masters the library holds now; it was
  probe-built, reviewed, and deferred by the owner ("Count now, decide later"). Its
  options and evidence are kept in owner decision 3, for a later spec. Nothing of it is
  in this spec.
- Q: Does the count still move 035's ending and pixel pass? → A: No. The first cut moved
  them into `finish`, `add_pixels` and a file name so that stacking again could reuse
  them. The count needs neither: it ends a stack through the ending a stop uses, from the
  worker that counts the sub. So 035's code stays where it is, and US1 is smaller for it
  (plan.md § What was run).
- Q: Can a raise race the count? → A: Not any more. The first cut decided the count under
  the counts lock and marked the ending after taking the lock again, so a raise in between
  answered 200 with a count the stack then ended below. Here the worker marks the count's
  ending under the lock that counts the n-th sub, and a raise is refused once an ending is
  marked or its `ended_reason` set (FR-002, FR-003, US1-S5). Read from the diff: only that
  the ending is marked under that lock, since with no await between two lock sections no
  task runs between them on the tests' runtime.

### Session 2026-11-27 (probe round 1, from this text alone)

- Q: When is a stack ending, for a raise? → A: From the moment its ending is marked, by
  its count or a stop, until its `state` is `ended`. The finalizer takes the marked ending
  and sets `ended_reason` (`crates/finder/src/imaging/stack/service.rs:547`,
  `crates/finder/src/imaging/stack/service.rs:549`) before it saves, and sets `state`
  `ended` only after the save (`crates/finder/src/imaging/stack/service.rs:578`). Built
  with the guard on the marked ending alone, a raise of 8 posted in that window answered
  200 and left `options.subs` 8 in the view at `stacked` 3, and 3 in `stack.json` (run).
  So a raise is refused on either (FR-003), and US1-S5 posts one in each window.
- Q: How long are the stand-in rig's subs? → A: 1 s each: the console's exposure is
  1 s until set (`crates/finder/src/imaging/mod.rs:47`); the 500 ms of
  `crates/finder/tests/console/stack_loop.rs:252` is the finder camera's frame interval.
  US1-S6 sets 10 s subs, so the count is reached while a sub is exposing.

### Session 2026-11-28 (the owner's C13 fix)

- Q: What does a `subs` count do on an imaging run's stack? → A: It is refused. A run
  starts its stack with no count (`crates/finder/src/imaging/run/console.rs:653`). FR-003
  alone would let the route and MCP give a count to any running stack, the run's among
  them (`crates/finder/src/imaging/stack/service.rs:371`); the stack would then end by
  itself, which the run reads as `Ended: the stack was stopped.`
  (`crates/finder/src/imaging/run.rs:1369`), and the run would keep subs it was told to
  drop, since it removes them only from a stack ended `stopped`
  (`crates/finder/src/imaging/run/console.rs:769`). The guided-session
  review found it (C13), and the owner picked "Flip 059, recs + fix" on 2026-11-28: while
  a run is on, a request naming `subs` is refused 409
  `an imaging run is running: stop it to change subs`, with or without a stack (FR-003,
  US1-S7).

### Session 2026-11-28 (the flip)

- Q: How were decisions 1, 2, 4 and 5 answered? → A: Each with its recommendation, by the
  owner's "Flip 059, recs + fix" on 2026-11-28, the C13 fix above included.
- Q: What moved on `main` between the draft and the flip? → A: 052 to 056 and 058 landed,
  and 057's US1 to US4, at e6b92e5d. Every `path:line` into a file they changed was re-read
  there and moved with its line. 056's US4 last changed the console test binary's
  `main.rs`; 058's US3 the README, `mcp/tools.rs` and the MCP test binary's `main.rs`;
  058's US4 `api.ts`, `playwright.config.ts` and `dist`; the record names them. The
  probe's code replayed onto e6b92e5d with only `dist` in conflict (`main`'s kept, then
  rebuilt) and passed every gate there (nextest 1,650, Vitest 625, `CI=1 npm run e2e`
  41 of 41); no scenario, FR or approval changed.
- Q: 057's US5 and US6 build beside this spec; are their files read here? → A: No, they
  had not landed at the flip. 057's US5 writes the README, `mcp/tools.rs` and the MCP
  `main.rs`, and its US6 `api.ts`, `playwright.config.ts` and `dist`, as US2 and US3 do;
  this spec is started once 057's US6 is in the merge queue, so US2 and US3 are built on
  057's landed files rather than beside them.

## Owner decisions

Decision 3 is settled by the owner, and decisions 1, 2, 4 and 5 by the owner on
2026-11-28, each with its recommendation. Each keeps its options and its evidence; the
scenarios and the record were written to the recommendations, so no scenario changed
for them. One general rule is behind them: **a count is a stack's own end.** So the
count ends a stack where its subs are counted, in its worker, through the ending a stop
uses, and needs no poll, no new file and no new ending path; and a too-long sub needs no
new rule, since 036 already holds a stack's subs to the stack's own limit. Nothing new is
remembered and no file saved before changes.

1. **How a count is given and what happens when it is reached** (FR-001 to FR-004).
   Answered (a): **`subs`, a whole number from 1 to 100000, counted in stacked subs**,
   on `POST /api/imaging/stack` and MCP `set_stacking`, and on a running stack above the
   subs it holds; the stack ends itself the moment its n-th sub is stacked,
   `ended_reason` `count`, aborting the sub being exposed and counting a waiting sub
   `unprocessed`, and is saved as a stop saves it. Evidence: on the stand-in rig
   `{"subs": 3}` with the second sub not solved ended `count` with `stacked` 3,
   `not_solved` 1 and `taken` 4 or more; with a solver slower than the camera it ended
   with `stacked` 3 and a sub `unprocessed`; a count raised mid-stack to 5 more than it
   held ended at exactly that (run, US1-S1, US1-S2, US1-S4); on the simulator
   `{"subs": 8}` at 2 s subs took 8 and stacked 8 (run, the first cut). On the field night
   the first stack dropped nothing, so (a) and (b) would both have stopped it at 20; and
   its 24 came after the 20-sub imaging run had ended on a region of interest that the
   focus check left set (the field report), which 054 addresses. Instead: (b) **a count
   of subs taken**: a stack of 20 then holds fewer whenever subs drop (the night's second
   stack dropped 4 of its 26 subs `not_solved`); (c) **a total exposure** (`duration_s`),
   as the imaging run has: not asked, and a later key beside `subs` if wanted; (d) **the
   page counts and stops**: it polls, so it stacks more than asked when subs come fast,
   and the count ends with the page; (e) **the imaging run only**: no change here, but the
   run centres and checks focus first, and its count is polled
   (`crates/finder/src/imaging/run.rs:1372`), so a stack can pass it by a poll's subs;
   (f) **the imaging run passes its `subs` to its stack**, which it starts with
   `StartRequest::default()` (`crates/finder/src/imaging/run/console.rs:653`): the run's
   count would be exact at no cost in the stack, but the run's poll reads a stack that
   ended by itself as `Ended: the stack was stopped.`, since it checks `running`
   (`crates/finder/src/imaging/run.rs:1369`) before its count
   (`crates/finder/src/imaging/run.rs:1372`), and its stop removes subs only from a stack
   ended `stopped` (`crates/finder/src/imaging/run/console.rs:769`); so 037's `run.rs` and
   `run/console.rs` would change too, which 054 and 057 also change. Answered (a)
   here, and (f) for a later spec once 054 and 057 have landed; (f) is not built. Until
   then a run's stack takes no `subs` (FR-003, the owner's C13 fix).
2. **What a sub longer than Track's longest exposure does** (FR-006). Answered (a):
   **nothing new**: the README's `### The longest exposure a stack keeps to` says which
   limit a stack keeps to and how it is measured, how it and Track's
   `Longest exposure (1 px smear)` differ, what 6 px is in arcseconds on the field
   night's camera, and that neither measures drift during a sub. Evidence:
   § Clarifications (run on the steering with the field night's sensor and rotations; the
   night's star shapes from the field report). Instead: (b) **a warning when a sub is
   longer than Track's 1 px reading**: it would have warned all night over 5 s subs whose
   corners were as round as their centres; (c) **a 1 px default smear**: 5 s subs cut to
   2.5 s from a 4.9 s reading (run), twice the subs to solve, where at 0.5 s the solver
   kept up with about half; it changes 036's default
   (`crates/finder/src/imaging/steering.rs:341`); (d) **refusing a start longer than
   Track's 1 px reading**: refuses the night's usual 5 s stack; (e) **Track's readout
   shows the stack's own limit**, by passing the steering's smear where
   `crates/finder/src/session.rs:243` passes 1, or by showing both: the two readings then
   agree where the owner reads them, but it changes 015's readout, which
   `crates/finder/web/src/components/TrackControl.test.tsx:27`,
   `crates/finder/web/src/components/ImagingCameraSection.test.tsx:70` and
   `crates/finder/web/e2e/tracking.spec.ts:118` pin (each an owner approval, or a second
   line beside it), and it says nothing of drift; (f) **measure each sub's elongation or
   drift, or turn the focus gate on**: the only ways to see the night's smear; a shape
   measure per sub is new work in the imaging solver's measure, a later spec's, and the
   focus gate is the owner's switch at each start today (`focus_gate`, on by default),
   which drops a sub the gate judges soft; (g) **a default smear of 2 to 3 px**, between
   (a) and (c): the limit is in proportion to the smear (`crates/finder/src/ephemeris.rs:105`),
   so the night's limits would have been 15.6, 14.7 and 11.1 s at 3 px and 10.4, 9.8 and
   7.4 s at 2 px, and its 5 s subs kept either way; it changes 036's default and README,
   and measures no drift. Answered (a) for this spec: of (b) to (g) only (c) would have
   changed the night's 5 s subs, and the night's smear came from what no limit measures;
   (f) is the one that would see it, for a later spec.
3. **Stacking a saved stack again** (no FR here). **Settled by the owner on 2026-11-27:
   (g)**, in the owner's words "Count now, decide later". This spec lands the count and
   the README's note on the two limits; whether the console stacks a saved stack again is
   decided after the owner has seen the result of their own processing of the night's
   subs in Siril. The options and the evidence stay here so that a later spec can start
   from them. The options were: (a) **`from`, a saved stack's id**: the subs its
   `stack.json` lists as stacked, in order, each placed by its own saved solve sidecar,
   calibrated through the library as it is now, through every stack's one pixel pass and
   ending, saved beside the first as `stack-2.fits`, `.png` and `.json`, no camera held
   and nothing solved; (b) **every saved sub, solving the ones with no sidecar**, which
   would take back the 0.5 s stack's 175 `behind` subs but needs the solver, its time and
   the focus gate; (c) **masters named by id**; (d) **a new run folder**; (e)
   **overwriting `stack.fits`**; (f) **an outside stacker on the saved subs, such as
   Siril**; (g) **land the count now and decide stacking again after the Siril result**.
   Evidence, for the later spec:
   - **The first cut's probe** (a, on `probe/059` before this fold): with the library
     unchanged, `stack-2.fits` held the bytes of `stack.fits`; after a master dark of the
     stand-in camera's own frames every sample was 0; on the simulator with 40 hot pixels
     and a column pattern, a master dark taken after an 8-sub stack took the stack's
     background from a median of 197.7 to 202.0 counts to 39.9 and its spread (median
     absolute deviation) from 2.2 to 2.3 to 1.1 to 1.2, its bad-pixel map 40 pixels. The
     story to do it measured 29,068 B, 59.9 % of 65,536 B at 1.35 times, and it moved
     035's ending and pixel pass into `finish` and `add_pixels` to fit.
   - **The review of it** (cynical review r1): no scenario checked how the subs were
     placed or which sub's file was read, so two mutations passed them all, and a scripted
     solve that differs from sub to sub catches both; its story had 59 B of room left;
     the byte promise holds only on the console that made the stack (below); one refusal
     wrote a `stack-n.json`; a run's stack stacked again could be taken by 037's run for
     its own; and the page's `Stack again` reached only the latest stack of a console's
     session.
   - **The night's own subs stacked again** (the review, on copies, on another
     architecture than the field kit's): the 201 subs of 5 s with no master stacked 201 of
     201 with the night's reference and each sub's turn and shift to 1e-12, so the
     sidecars rebuild ASTAP's solves; its data matched the night's `stack.fits` within
     0.00049 counts (4 float32 units in the last place), not byte for byte. With the
     night's masters, `missing` was `["flat", "bad_pixels"]` and the 5 s master was
     chosen; the three planes' level dropped by 104, 88 and 127 counts and their median
     absolute deviation went from 47.2, 46.7 and 77.1 to 45.4, 45.5 and 74.5, 3 to 4 %
     less; the left-to-right gradient stayed; with no bad-pixel map, hot pixels were
     subtracted, not repaired (in each plane 82 to 246 pixels dropped more than 50
     counts beyond the level's drop, and 4 to 14 more than 300). Ten subs of 0.5 s took
     the 0.5 s master (the subs at 4.9 to 6.0 °C, the master at 4.96 °C). The night's
     darks were taken with `anyway` after the dark check refused them twice, so whether
     they help is open.
   - **The owner's processing plan in Siril**, written before the pick: calibrate each
     set with its own master dark (no flats or bias frames; the dark includes the bias),
     debayer as RGGB, register by global star alignment with rotation, for the alt-az
     field rotation, stack by average with winsorized sigma rejection and additive
     normalisation with scaling, at 32 bits; take all 382 subs of 0.5 s, the 175 `behind`
     among them; and blend the 0.5 s stack into the 5 s stack's saturated core (HDR). The
     18 GB of raw subs are already copied off the field kit.
   - **What a console re-stack would add and lack.** It would add no copy off the kit,
     the phone and MCP, and the live stack's own pass, its dropped-sub reasons and
     placements by its own solves. It would lack the 175 `behind` subs, which have no
     sidecar; a second registration, since it reuses the saved solves; and any blend of
     two stacks.
4. **What the Imaging page shows** (FR-007). Answered (a): a **`Stop after (subs)`**
   field beside `Start stacking`, empty for a stack that runs until stopped and gone while
   one runs; `Stops at N stacked subs.` while a counted stack runs; and
   `Stopped at the N subs asked for.` when it has ended at its count. Evidence: the probe's
   Vitest and browser tests (run, US3-S1 to US3-S3). The page does not raise a running
   stack's count; the route and MCP do (FR-003). Instead: (b) **a count field on a running
   stack too**, sent as `Apply colour` sends the gains: the route already takes it, and
   the page gains a second field and its words; a later spec's if wanted; (c) **no page
   part**: the route and MCP only, while the owner at the telescope uses the page.
5. **MCP** (FR-005). Answered (a): **`set_stacking` takes `subs`**, listed in its
   schema and named in its description; the existing test that pins the tool's
   description and keys gets the new literals (owner approval 1). Instead: (b) **`subs`
   passed through unlisted**: no test edited, and it already works once US1 lands, since
   the tool hands its arguments to `StartRequest` (plan.md § Plan traps 3), but a client
   reads a tool's schema to know its keys; (c) **a new tool**: the README's
   `The imaging camera has sixteen tools of its own`, which three tests pin
   (`crates/finder/tests/console/imaging_run_docs.rs:139`,
   `crates/finder/tests/mcp/finder_focus.rs:206`, `crates/finder/tests/mcp/imaging_align.rs:197`),
   would stop being true. Answered (a).

## Owner approvals

Flipping this spec to `ready` approves the answers to owner decisions 1, 2, 4 and 5 above
(decision 3 is the owner's own), and the following. Each is named in the FR that makes it.

1. **An existing test's two literals replaced** (FR-005, Principle II):
   `crates/finder/tests/mcp/stack.rs:272`, the description of `set_stacking`, and
   `crates/finder/tests/mcp/stack.rs:280`, its schema's keys, become FR-005's
   description and `["focus_gate", "gains", "on", "reject", "stretch", "subs"]` (rustfmt
   wraps it over four lines). Nothing
   else in that test changes; it goes on asserting `get_stack`'s description, the
   schema's `required` `["on"]`, and the rest.
2. **Two list entries in `crates/finder/web/playwright.config.ts`** (FR-008):
   `"**/stack-count.spec.ts"` in the default project's `testIgnore` and in the simulate
   project's `testMatch`, each on a line of its own after `"**/stack.spec.ts"`
   (`crates/finder/web/playwright.config.ts:44`, `crates/finder/web/playwright.config.ts:66`).
3. **New keys and words of the stack's API** (FR-001 to FR-004): the request key `subs`;
   the view's and `stack.json`'s `options.subs`; the ending `count`; and the refusals'
   words of FR-001 and FR-003.
4. **New public API in `crates/finder`'s library** (FR-001, FR-004): `StartRequest`'s
   `subs` and `OptionsView`'s `subs` in `finder::imaging::stack::service`. No existing
   signature changes, and no constant is added: 037's `MAX_SUBS` is reused.
5. **The finder README** (FR-006): the `set_stacking` entry, the
   `POST /api/imaging/stack` row, the view keys' `ended_reason`, and two subsections at
   the end of `## Live stack`.
6. **The page** (FR-007): the Stack block's count field and its two lines.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every Rust scenario runs in
  `cargo nextest run --workspace --all-targets --all-features --locked`, the `test`
  gate's first command, each test in its own process. The page's Vitest scenarios run in
  `npm test`, and the browser scenario in `CI=1 npm run e2e`, later commands of the same
  gate, in `crates/finder/web`.
- **The stand-in rig** is `stand_in_rig(name, solver, None)` of
  `crates/finder/tests/console/stack_loop.rs:268`: the console, served by
  `finder::router`, over a scope node whose imaging camera is the synthetic one, 64 × 48
  RGGB at 16 bits, whose every frame holds the same samples
  (`crates/scope-node/src/imaging/synthetic.rs:62`), 1 s subs, the finder camera's frames
  every 500 ms, an imaging folder of its own, and the scripted imaging solver `solver`,
  which answers every sub
  with one standing solve (`crates/finder/tests/console/stack_loop.rs:56`):
  `ScriptedSolver::new()`, unless the scenario names a script. **Its second sub not
  solved** is `ScriptedSolver::new().solve_at(2, Scripted::Fail(SolveError::NotSolved { detail: None }))`;
  **a solver slower than the camera** is `ScriptedSolver::new().delay(Duration::from_millis(1200))`.
  A request is sent as the existing stack tests send one; **waits until** means reading
  `GET /api/imaging` every 100 ms, as `wait_stack`
  (`crates/finder/tests/console/stack_loop.rs:302`) reads the stack's view, under
  `#[tokio::test(start_paused = true)]`, every awaited state coming within 120 s of
  paused time. `<id>` is the stack's `id`, and `runs/<id>/` its folder under the rig's
  imaging folder. **The twelve dropped reasons** are the keys of the view's `dropped`.
- **An imaging run on the stand-in rig** is that rig's console given 037's scripted run
  parts (`Script::steps`, `crates/finder/src/imaging/run/script.rs:86`), which point, take
  a first frame, check focus and solve at once, with the console's own stack part in
  their stack's place (`finder::imaging::run::console::stack`,
  `crates/finder/src/imaging/run/console.rs:92`), through `with_imaging_run_steps`
  (`crates/finder/src/api.rs:387`), and served by a new `finder::router` over it. **Its
  focus check held** is `Script::hold(Step::Check)`
  (`crates/finder/src/imaging/run/script.rs:171`) until `Script::release`. The run is
  `GET /api/imaging`'s `run`.
- **The MCP rig** is a console as the stand-in rig makes it, the scope node's synthetic
  imaging camera at 1 s subs, the finder camera's frames every 500 ms, a solver answering
  every sub one fixed solve and a star
  measure of 50 stars at 2 px, served with `/mcp`, its tools called with `tools/call` as
  `crates/finder/tests/mcp/` calls them, `get_stack` read every 100 ms in paused time.
- **The page rig** is `StackBlock` rendered by Testing Library with a ready imaging view
  and `fetch` stubbed to answer what the test writes, as
  `crates/finder/web/src/components/StackBlock.test.tsx` does. `<id>` is
  `2026-01-16T02-00-05Z-M42`; **the counted view** is a stacking view with
  `options.subs` 20, 12 stacked of 14 taken, 2 `not_solved`; **the counted end** is that
  stack ended `count` with 20 stacked of 23 taken, 2 `not_solved` and 1 `unprocessed`;
  **the stopped end** is the counted view ended `stopped`, 12 stacked of 14 taken; each
  end with the files `runs/<id>/stack.fits`, `.png` and `.json`.
- **The simulated console** is the simulate project's server of
  `crates/finder/web/playwright.config.ts`, the release `finder` with `--simulate`,
  whose simulated imaging camera is 1236 × 822 RGGB (`crates/simulator/src/imaging.rs:145`).
- **Oracles.** The request's own count; the scripted solver's script, by which the n-th
  solve fails or every solve takes 1.2 s of paused time; the FITS layout (an 80-byte card
  per line); the words of these scenarios; and DESIGN.md's night ink: no pixel off red at
  night, with more than 100 by day as the scanner's control. No expected value comes from
  the code under test: no test reads `MAX_SUBS` or calls the stack's code for an expected
  value.

### User Story 1 - The live stack ends at a count (Priority: P1)

As the owner, at the telescope, I start a stack of 20 and it stops and saves itself at
20 stacked subs, without my watching for it; and I can raise the count while it runs.
An imaging run's stack keeps the run's own count.

**Why this priority**: The field night's stacks were all plain live stacks, stopped by
hand; a count is the smallest control that makes one a planned exposure.

**Independent Test**: `crates/finder/tests/console/stack_count.rs`, new. The `test`
gate's nextest command runs it; during development,
`cargo nextest run -p finder --locked --test console -E 'test(/^stack_count::/)'`.

**Acceptance Scenarios**:

1. **Given** the stand-in rig with its second sub not solved, **When** a committed test posts `{"subs": 3}` to `/api/imaging/stack`, waits until `stack.state` is `ended`, and reads the stack's folder and `GET /api/imaging`, **Then** it asserts that the post answers 200 with `stack.options.subs` 3; that the ended stack has `ended_reason` `count`, `stacked` 3, `options.subs` 3 and `dropped.not_solved` 1; that its `taken` is at least 4 and is 3 plus the sum of the twelve dropped reasons, each of them 0 but `not_solved` and `unprocessed`; that `runs/<id>/stack.json` holds `ended_reason` `count`, `options.subs` 3, `stacked` 3 and as many `subs` as were taken, 3 of them `stacked` and 1 `not_solved`; that `stack.fits`'s `NSUBS` card is `3` and `stack.png` is a file; and, 5 s of paused time later, that the imaging view's `state` is `ready` with the stack's `stacked` still 3.
2. **Given** the stand-in rig with a solver slower than the camera, **When** a committed test posts `{"subs": 3, "focus_gate": false}` to `/api/imaging/stack` and waits until `stack.state` is `ended`, **Then** it asserts that the post answers 200; that the ended stack has `ended_reason` `count`, `stacked` exactly 3 and `dropped.unprocessed` at least 1, and a `taken` of 3 plus the sum of the twelve dropped reasons; that `runs/<id>/stack.json` holds `stacked` 3 and `options.subs` 3; and that the ended stack has a `preview`.
3. **Given** the stand-in rig, **When** a committed test posts `{"subs": 0}`, `{"subs": 100001}`, `{"subs": 4294967296}`, `{"subs": 2.5}`, `{"subs": "3"}`, `{"subs": null}` and `{"subs": -1}` to `/api/imaging/stack`, reads `GET /api/imaging`, posts `{}` and then sends `DELETE /api/imaging/stack`, **Then** it asserts that the first two answer 400 with exactly `subs must be a whole number from 1 to 100000`; that the third answers 400 with exactly ``Failed to deserialize the JSON body into the target type: invalid value: integer `4294967296`, expected u32``; that the next four answer 400 with an `error` string; that the imaging view then holds no `stack`; that `{}` answers 200 with `stack.options` exactly `{"reject":true,"focus_gate":true,"gains":[1.0,1.0,1.0],"stretch":10.0}`; and that the stop answers `stack.ended_reason` `stopped` with no `subs` in `stack.options`.
4. **Given** the stand-in rig and a stack started with `{}`, **When** a committed test waits until it has stacked at least 2 subs, posts `{"subs": 0}`, then `{"subs": 1, "stretch": 20}`, then `{"subs": n}` with n the count that refusal named, reads its `stacked` s, posts `{"subs": s + 5}` and waits until it ends, **Then** it asserts that `{"subs": 0}` answers 400 with exactly `subs must be a whole number from 1 to 100000`; that the next two posts answer 409 with `the stack already holds m subs`, m a whole number, at least 2 for the first and at least n for the second; that `{"subs": s + 5}` answers 200 with `stack.options.subs` s + 5, `stack.options.stretch` still 10 and `stack.state` `stacking`; and that the stack ends with `ended_reason` `count`, `stacked` s + 5, and `stack.json`'s `options.subs` s + 5.
5. **Given** the stand-in rig, **When** a committed test posts `{"subs": 3}`, waits until `stacked` is 2, then reads `GET /api/imaging` with `tokio::task::yield_now` between reads (a 1 ms sleep every 200th) until the stack is `stacking` with `stacked` 3 and no `ended_reason`, and posts `{"subs": 8}`; and on a new rig does the same until the stack is `stacking` with `ended_reason` `count`, **Then** it asserts that each post answers 409 with exactly `the stack already holds 3 subs` and that each stack ends with `options.subs` 3 in its view and in `stack.json`.
6. **Given** the stand-in rig with `PUT /api/imaging/settings` `{"exposure_ms": 10000}`, **When** a committed test posts `{"subs": 1}` and waits until `stack.state` is `ended`, **Then** it asserts `ended_reason` `count`, `stacked` 1, `taken` 1 and `dropped.unprocessed` 0.
7. **Given** an imaging run on the stand-in rig, its focus check held, **When** a committed test posts `{}` to `/api/imaging/run`, waits until the run's `state` is `focus_check`, posts `{"subs": 3}` to `/api/imaging/stack` and reads `GET /api/imaging`, releases the check, waits until the stack has stacked at least 1 sub, reads its `stacked` s, posts `{"subs": s + 2}` and then `{"subs": 0}`, and waits until the stack has stacked more than s + 2, **Then** it asserts that the run's post answers 200; that `{"subs": 3}` and `{"subs": s + 2}` each answer 409 with exactly `an imaging run is running: stop it to change subs`, the imaging view after the first holding no `stack`; that `{"subs": 0}` answers 400 with exactly `subs must be a whole number from 1 to 100000`; and that the run's `state` is then still `stacking`, with no `ended`, and its stack `stacking` with no `subs` in its `options`.

### User Story 2 - MCP and the README carry the count (Priority: P2)

As the owner, an MCP client can start a counted stack for me, and the README says how a
count ends a stack and which longest exposure a stack keeps to.

**Why this priority**: The route and the page work without them; they are how an agent
and a reader find the count, and the README is where decision 2's answer lives.

**Independent Test**: `crates/finder/tests/mcp/stack_count.rs`, new, and the replaced
literals of `crates/finder/tests/mcp/stack.rs` (owner approval 1). The `test` gate's
nextest command runs them; during development,
`cargo nextest run -p finder --locked --test mcp -E 'test(stack)'`.

**Acceptance Scenarios**:

1. **Given** the MCP rig, **When** a committed test lists the tools, calls `set_stacking` with `{"on": true, "subs": 0}` and then `{"on": true, "subs": 2}`, and reads `get_stack` until its state is `ended`, **Then** it asserts that `set_stacking`'s input schema lists `subs` and its description holds `subs, the count of stacked subs it ends and saves at`; that the first call is a tool error whose text is exactly `subs must be a whole number from 1 to 100000`; and that the second answers `options.subs` 2 and its stack ends `count` with `stacked` 2.
2. **Given** the finder README, **When** a committed test reads it, **Then** it asserts that the README still holds `The imaging camera has sixteen tools of its own`; that between `## Live stack` and `## Tracking steered by the subs` it holds the headings `### A count` and `### The longest exposure a stack keeps to`, in that order, and, with its white space joined, each of `` `ended_reason` (`stopped`, `camera` or `count`) ``, `` `the stack already holds {n} subs` ``, `` `Longest exposure (1 px smear)` ``, `` `smear_px` ``, `` at 0.5475″ a pixel, 6 px is about 3.3″ `` and `neither limit measures drift during a sub`; and that the line beginning ``- `set_stacking` takes`` and the row beginning ``| `POST /api/imaging/stack` |`` each name `` `subs` ``.

### User Story 3 - The Stack block takes a count (Priority: P2)

As the owner, with a phone at the telescope, I type 20 before starting a stack, and see
that it will stop at 20 and that it did.

**Why this priority**: The route and MCP carry the count; the page is where the owner
uses it at night.

**Independent Test**: `crates/finder/web/src/components/StackCount.test.tsx` and
`crates/finder/web/e2e/stack-count.spec.ts`, new. The `test` gate runs them in `npm test`
and `CI=1 npm run e2e`; during development, `npx vitest run src/components/StackCount.test.tsx`
and `npx playwright test e2e/stack-count.spec.ts`.

**Acceptance Scenarios**:

1. **Given** the page rig with no stack, then the counted view, then the counted end, **When** a committed test reads the Stack region's `Stop after (subs)` field, presses `Start stacking` with it empty, sets it to `20` and presses `Start stacking` again, then re-renders the same block with the counted view and then the counted end, **Then** it asserts that the field starts empty; that the two requests are `POST /api/imaging/stack` with bodies exactly `{"gains":[1,1,1],"stretch":10}` and `{"gains":[1,1,1],"stretch":10,"subs":20}`, each followed by one call of the block's change; that the counted view reads `Stops at 20 stacked subs.` and offers no field; and that the counted end's status reads exactly `Stack <id>: 20 subs stacked, 3 dropped. Saved runs/<id>/stack.fits and stack.png.`, with `Stopped at the 20 subs asked for.`, no `Stops at 20 stacked subs.` and the field offered empty.
2. **Given** the page rig with no stack, then the stopped end, **When** a committed test sets `Stop after (subs)` to `0` and presses `Start stacking` with `fetch` answering 400 `{"error": "subs must be a whole number from 1 to 100000"}`, then renders the stopped end, **Then** it asserts that the press sends one `POST /api/imaging/stack` with body exactly `{"gains":[1,1,1],"stretch":10,"subs":0}`, shows an alert reading exactly `subs must be a whole number from 1 to 100000` and calls no change; and that the stopped end's status reads exactly `Stack <id>: 12 subs stacked, 2 dropped. Saved runs/<id>/stack.fits and stack.png.`, with no text beginning `Stopped at the` and no text beginning `Stops at`.
3. **Given** the simulated console, the Imaging page at 412 × 915 by day, **When** a committed browser test, its locators held to the region `Stack` but the night switch's, sets `Stop after (subs)` to `2`, presses `Start stacking`, waits for the status, screenshots the whole page by day, turns night mode on and screenshots it again, **Then** it asserts that the status reads `Stack <id>: 2 subs stacked, N dropped. Saved runs/<id>/stack.fits and stack.png.` within 45 s, N a whole number, with `Stopped at the 2 subs asked for.` and the field offered; that the day screenshot holds more than 100 pixels off red and the night one none, the stack's picture shown; and that its `finally` stops any stack.

### Edge Cases

- **The count reached while a sub is exposing, or with subs waiting**: the exposure is
  aborted and not counted, and the waiting subs are `unprocessed`, so `taken` can be a
  few more than the count (US1-S1, US1-S2, run). A 10 s sub in flight at a count of 1 is
  aborted: `taken` 1 (US1-S6, run).
- **A count at or below the subs a running stack holds**: refused, the stack runs on,
  its colour unchanged (US1-S4, run). **A raise once the stack is ending**, its ending
  marked by its count or a stop, or its `ended_reason` set while it saves: refused with
  the same words (US1-S5, run).
- **A stack stopped before its count**: `stopped`, saved as today, its `options.subs`
  still the count asked for (run: the existing stop tests pass unchanged).
- **Three failed subs before the count**: `camera`, as today (035 FR-018). Read, not run.
- **The imaging run**: unchanged. It starts its stack with no count and ends it at its
  own `subs` (`crates/finder/src/imaging/run/console.rs:653`), polled (owner decision 1
  (f)). While it is on, whatever its state, a request naming `subs` is refused, with or
  without a stack, and its stack runs on (US1-S7, run).
- **A sub longer than Track's 1 px reading**: kept, within the stack's own limit; the
  README says why (owner decision 2).
- **The 0.5 s stack's `behind` subs**: out of scope (§ Clarifications).

## Requirements *(mandatory)*

### Functional Requirements

**The count** (US1):

- **FR-001**: `POST /api/imaging/stack` and `Stacker::start` SHALL take the optional key
  `subs`, a u32 from 1 to 037's `MAX_SUBS`, 100000 (`crates/finder/src/imaging/run.rs:35`,
  reused, not copied). A u32 outside that range SHALL be refused, 400
  `subs must be a whole number from 1 to 100000`, as 037 words it
  (`crates/finder/src/imaging/run.rs:734`), after `gains` and `stretch` are judged and
  before anything else; a whole number past the u32 range SHALL be refused 400 with the
  parser's words, for 4294967296 exactly
  ``Failed to deserialize the JSON body into the target type: invalid value: integer `4294967296`, expected u32``;
  and a value that is not a whole number from 0 up (`2.5`, `"3"`, `null`, `-1`) SHALL be
  refused 400 with the parser's words, as any other body is. This changes 035 FR-031,
  whose first sentence reads "`POST /api/imaging/stack` SHALL take a JSON object with only the optional keys `reject` and
  `focus_gate` (each true or false), `gains` (three numbers) and `stretch` (a number),
  under the same-origin rule, and answer 200 with the imaging view": the keys gain `subs`.
  (Owner approvals 3, 4.)
- **FR-002**: A stack started with `subs` n SHALL end itself as soon as its n-th sub is
  stacked: its worker SHALL mark the ending `count` under the same lock under which it
  counts that sub, abort the exposure in flight as `stop()` does once that lock is
  released, and make its picture;
  the subs then waiting SHALL be `unprocessed`, and it SHALL be saved as a stop saves it
  (035 FR-035 to FR-038), with `stacked` n. This changes 035 FR-018, which reads "A stack
  SHALL end as `stopped` on `Stacker::stop()` and when an exposure ends aborted, and as
  `camera`, with the words as `error`, when three subs in a row fail or an exposure is
  refused. `stop()` SHALL abort the exposure in flight, abandon a solve or a measure in
  flight, and answer once the stack has ended; nothing SHALL change in an ended stack's
  counts.": a stack also ends as `count`, and the first ending marked is its reason.
- **FR-003**: While an imaging run is on, from its start until its `state` is `ended`,
  whatever state it is in (`crates/finder/src/imaging/run.rs:38`), a request naming `subs`
  SHALL be refused, 409 `an imaging run is running: stop it to change subs`, changing
  nothing, whether a stack is running (the run's own or another) or none is: the run keeps
  its own count. A request naming only `gains` and `stretch` on the run's stack is
  unchanged. Otherwise, on a running stack, `subs` above the subs it has stacked SHALL set
  or change its count; `subs` at or below them, or sent once the stack is ending (its
  ending marked, by its count or a stop, or its `ended_reason` set while it saves, its
  `state` still `stacking`), SHALL be refused, 409 `the stack already holds {stacked} subs`,
  before its `gains` and `stretch` are set, changing nothing. One order holds everywhere:
  FR-001's range checks come first, so a running stack and a run each answer
  `{"subs": 0}` 400 with FR-001's words; then the run's refusal, before any other refusal
  of the stack; then a running stack's, 035's for `reject` and `focus_gate` and then the
  count's. This changes 035 FR-013's "with a stack running, a request naming `reject` or
  `focus_gate`, 409 `the stack is running: stop it to change reject or focus_gate`, and
  any other request SHALL set the `gains` and `stretch` it names on that stack and answer
  its view": it also sets the `subs` it names, but not while an imaging run is on.
- **FR-004**: The view's and `stack.json`'s `options` SHALL hold `subs` when a count was
  given, and no `subs` otherwise, so a stack with none holds 035's four options and runs
  until stopped. This extends 035 FR-035's `options`.

**MCP and the words** (US2):

- **FR-005**: MCP `set_stacking` SHALL take, with `on` true, `subs` as FR-001 does, list it
  in its input schema, and carry the description
  `Start or stop the live stack of subs, as POST and DELETE /api/imaging/stack do. With on true it also takes reject, focus_gate, gains, stretch and subs, the count of stacked subs it ends and saves at; on a running stack it changes gains, stretch and subs.`
  Its refusals SHALL be the route's words. This changes 035 FR-047, which reads "The MCP
  tool `set_stacking` SHALL take `on` and, with `on` true, the keys of FR-031": the keys
  of FR-031 now include `subs`. The literals of `crates/finder/tests/mcp/stack.rs:272` and
  `crates/finder/tests/mcp/stack.rs:280` SHALL be replaced by these (owner approval 1).
- **FR-006**: `crates/finder/README.md` SHALL carry plan.md § Interfaces' words: the
  `set_stacking` entry, the `POST /api/imaging/stack` row, the view keys' `ended_reason`
  (`stopped`, `camera` or `count`), and, at the end of `## Live stack`, before
  `## Tracking steered by the subs`, the subsections `### A count` and
  `### The longest exposure a stack keeps to`;
  `The imaging camera has sixteen tools of its own` SHALL stay. This extends 035 FR-039
  (owner approval 5, owner decision 2).

**The page** (US3):

- **FR-007**: The Stack block SHALL hold, while no stack runs, a number field
  `Stop after (subs)`, empty at first and emptied when a start answers 200, whose value,
  when not empty, `Start stacking` SHALL
  send as `subs` after `gains` and `stretch`; while a stack with a count runs it SHALL read
  `Stops at {subs} stacked subs.`, and when one has ended `count`,
  `Stopped at the {subs} subs asked for.` A refusal's words SHALL show in the block's
  alert, as today. This changes 035 FR-041 and FR-043, which read "The Imaging page SHALL
  show a region named Stack with, by the stack's state, the words, buttons, counts,
  dropped reasons and missing masters of plan.md § The page, and a refused request's words
  in an alert" and "The region SHALL hold fields for the three gains and the stretch, sent
  with `Start stacking` and, on a running stack, by `Apply colour`": the region gains the
  field and the words of plan.md § Interfaces (owner approval 6).
- **FR-008**: `crates/finder/web/e2e/stack-count.spec.ts` SHALL run in the simulate
  project only, through owner approval 2's two entries, and `dist` SHALL be rebuilt.

### Key Entities

- **Count** (`subs`): the stacked subs a stack ends and saves at; in the request, the
  view's and `stack.json`'s `options`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Every acceptance scenario has a committed test that asserts it, and the
  `lint` and `test` gates pass.
- **SC-002**: No existing test, golden, fixture, `scripts/ci/` file, `.github/` file,
  `CODEOWNERS` entry or `ergane.yaml` is edited, but for owner approval 1's two literals
  and owner approval 2's two list entries; the only other edits to existing test files
  are the `mod` lines of `crates/finder/tests/console/main.rs` and
  `crates/finder/tests/mcp/main.rs`. Every other existing test passes unchanged (plan.md
  § Shapes that existing tests pin).
- **SC-003**: A counted stack holds exactly its count, whether subs drop or wait, or a
  raise comes once it is ending (US1-S1, US1-S2, US1-S4, US1-S5, US2-S1), and an imaging
  run's stack takes no count while the run is on (US1-S7).
- **SC-004**: On the simulated console the page stops a stack at its count and draws
  nothing off red at night (US3-S3).

## Assumptions

- **Earlier features are in place.** Every spec in `depends_on_landed` has landed. Every
  citation here was read at f6d4f5fd. This spec is re-anchored at its flip on whichever of
  052 to 058 has landed (plan.md § Prerequisites).
- **The stand-in camera and the simulator stand for the real camera** in the gates.
- **Out of scope:**
  - stacking a saved stack again (owner decision 3, settled by the owner: later);
  - flats beyond what 034 has, and HDR blending of the 5 s and 0.5 s stacks;
  - the `behind` cadence of short subs (§ Clarifications);
  - the imaging run's own steps and count (owner decision 1 (f); 054 and 057 change the
    run);
  - a count field on a running stack's page (owner decision 4 (b)) and a total exposure
    (owner decision 1 (c));
  - a new rule for a sub longer than Track's 1 px reading, and a measure of drift during
    a sub (owner decision 2).
- **The factory's gates and CI:** the gates are `lint` and `test`, copied in plan.md
  § Verification. CI's jobs run on each pull request and in the merge queue, but they are
  not gates the judge sees, so no scenario's Then clause rests on them.

## Work Graph

```yaml
US1:
  depends_on: []
  implements: [FR-001, FR-002, FR-003, FR-004]
US2:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-005, FR-006]
  persona: haiku-implementer
US3:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-007, FR-008]
  persona: haiku-implementer
```

Three stories, each under 60 % of 65,536 B (39,321 B) at 1.35 times its probe size, as
the probe measures them (plan.md § Plan traps 1): the count in the route and the worker;
MCP and the README; the page. US2 and US3 each merge after US1, since the tool's and the
page's counts are the route's `subs`. US2 and US3 write no file in common, so they may run
side by side. Plain `depends_on` would order them without putting the earlier code in the
later story's base.
