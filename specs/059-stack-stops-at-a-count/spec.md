---
state: draft
depends_on_landed: ["013-live-finder", "015-tracking", "016-mcp", "030-imaging-camera-link", "032-imaging-solve-and-aim-point", "034-dark-and-flat-frames", "035-live-stack", "036-tracking-from-subs", "040-stack-waits-for-steady", "051-tools-page-focuses-either-camera"]
# Drafted 2026-11-27 against `main` at f6d4f5fd, at the owner's ask of 2026-11-27 (the
# owner picked "Live-stack controls" from the operator seat's options after a field night;
# the label and its description are the seat's words, not the owner's), from a probe of
# that day on the branch `probe/059` cut from f6d4f5fd: a four-story trial build, then a
# re-cut on the same branch into the four stories below, so that each is under 60 % of
# 65,536 B at 1.35 times its probe size (tip dbfd209f; plan.md § What was run and what
# was read). Every `path:line` here was read at f6d4f5fd. None of the five owner
# decisions is answered: each carries its recommendation, and the scenarios and the
# record are written to the recommendations. 013 is named for the simulated console the
# browser test runs on; 015 for Track's longest exposure; 016 for MCP; 030 for the
# synthetic imaging camera of the stand-in rig; 032 for the solve sidecars a stack is
# stacked again from; 034 for the calibration library; 035 for the stack; 036 for the
# longest exposure a stack keeps to; 040 and 051 because each last changed on `main` a
# file this spec writes (plan.md § Refinement Record). 052, 053, 054 and 055 are drafted
# beside this spec and land before it, in that order; it is re-anchored on them before
# any flip.
---

# Feature Specification: The Live Stack Stops at a Count and Stacks a Saved Stack Again

**Feature Branch**: `059-stack-stops-at-a-count-and-stacks-again`

**Created**: 2026-11-27

**Status**: Draft

**Input**: On a field night every stack was 035's plain live stack, started on the
tracking target and stopped by hand. It has no count: the first was stopped on the
owner's "do 20 subs" when it had taken 24. The night ended with master darks of 0.5 s
and 5 s taken after the stacks, and the field driver's note that it was "Not confirmed
whether tonight's saved subs can be re-calibrated by the console; the sub FITS files are
all kept"; the report's left-to-do for the owner reads "calibrate with the darks". The
console kept 5.0 s subs while Track's longest exposure read 5.2 s, then 4.9 s, and
about 3.7 s later on. The seat's description of the owner's pick: "Stop a stack after N
subs ("do 20" took 24), calibrate with darks during the stack and re-calibrate saved
runs, and warn when a sub is longer than Track's longest exposure allows." Give the
live stack a count it stops and saves at, let a saved stack be stacked again with the
masters the calibration library holds now, beside the first, and say which longest
exposure a stack keeps to, on the console, the Imaging page and MCP.

## Clarifications

### Session 2026-11-27 (the probe on `main` at f6d4f5fd)

- Q: What does this trio read besides itself? → A: Nothing about the feature. `spec.md`
  holds every requirement and scenario, and `plan.md` every design decision, the
  interfaces, the shapes that existing tests pin and the alternatives rejected. The
  probe's branch and logs are not in the repository; what they showed is written here.
- Q: What does the live stack do with a count today? → A: Nothing: it takes "subs ...
  until stopped" (`crates/finder/src/imaging/stack/service.rs:2`). `StartRequest` holds
  `reject`, `focus_gate`, `gains` and `stretch` and refuses any other key
  (`crates/finder/src/imaging/stack/service.rs:54`); a stack ends `stopped` on a stop or
  an aborted exposure and `camera` on three failed subs or a refusal (035 FR-018). The
  imaging run (037) has its own `subs`, which it checks against the stack's `stacked`
  each time it polls, every 250 ms (`crates/finder/src/imaging/run.rs:31`,
  `crates/finder/src/imaging/run.rs:1345`); it starts its stack with no count
  (`crates/finder/src/imaging/run/console.rs:631`). Read, not run.
- Q: What does "calibrated" mean in a stack, and what of a master taken after it? → A:
  Each sub is calibrated, as it is stacked, through the calibration library as it is at
  that moment (`crates/finder/src/imaging/stack/service.rs:1301`): the library picks the
  closest master dark whose settings match the sub's (`crates/finder/src/imaging/calibration/library.rs:506`;
  with no set temperature, sensor temperatures within 8 °C,
  `crates/finder/src/imaging/calibration/library.rs:21`), the newest matching flat and
  the dark's bad-pixel map, and names what it lacks in `missing`
  (`crates/finder/src/imaging/calibration/library.rs:540`). A missing master stops
  nothing. A master taken after a stack never reaches it: nothing re-reads a saved sub.
  The library does not read a master's `checked`, so masters taken with `anyway`, as the
  field night's were, are chosen like any other. Read, not run.
- Q: What does a saved stack keep? → A: Its folder `runs/<id>/` holds every sub taken,
  stacked or dropped, as `subs/<frame id, six digits>.fits`, each solved one with its
  imaging solve's sidecar beside it (`.fits` made `.solve.json`,
  `crates/finder/src/imaging/solving.rs:226`, `crates/finder/src/imaging/solving.rs:251`),
  whose `ra_deg`, `dec_deg`, `cd_deg`, `width` and `height` rebuild the solve exactly
  (`ImagingSolve::from_cd`, `crates/finder/src/imaging/solver.rs:150`), and
  `stack.json`, which lists every sub in order with its file and outcome (035 FR-035).
  So a saved stack can be stacked again from its own subs and solves, with no camera and
  no solver (run: the probe's stack stacked again with no new master is the same bytes,
  US2-S1). A sub dropped before its solve, `behind` or `unprocessed`, has no sidecar.
- Q: What did the field night's masters and subs show? → A: The night's 5 s master dark
  (20 frames, gain 150, offset 8, sensor at 4.88 °C) matches the 5 s subs (gain 150,
  offset 8, sensor at 4.9 °C) by the library's rule, and the 0.5 s master, by its
  exposure, gain and offset, the 0.5 s stack's subs (their sensor temperature not read);
  both have no bad-pixel map (`bad_pixels` null in the library's index, taken
  with `anyway`). One 5 s sub less the 5 s master, measured by a script on a copy:
  the median from 1496 to 1408.8 counts, the master's own median 98 and 99.9th
  percentile 180.8; 71 of the master's samples are above 1000. The night's
  `stack.json` copies hold every key that stacking again reads (read with a script).
  Stacking the night's own subs again was not run (plan.md § Outside the factory).
- Q: Which longest exposure does a stack keep to? → A: Its own. 036 holds each stack's
  subs to Track's longest exposure for the hour ahead at the steering's corner smear,
  6 px unless set (`crates/finder/src/imaging/steering.rs:341`): a longer exposure is
  halved when the stack starts (`crates/finder/src/imaging/steering.rs:186`), the stack
  pauses while the limit now is under half its exposure
  (`crates/finder/src/imaging/steering.rs:493`), and the view's `over_limit`
  (`crates/finder/src/imaging/steering.rs:743`) puts up the Imaging page's alert
  "Corner stars are trailing: …" (`crates/finder/web/src/components/SteeringBlock.tsx:131`).
  Track's readout is FR-002's limit for 1 px at the sensor's corner (015 FR-016,
  `crates/finder/web/src/components/TrackControl.tsx:80`). At the field night's sensor
  and the rotations behind Track's readings of 5.2, 4.9 and 3.7 s, the stack's own limit
  at 6 px is 31.2, 29.4 and 22.2 s, so its 5 s subs were within it; at a 1 px smear it
  cuts 5 s to 2.5 s once the reading is 4.9 s (run, plan.md § What was run). The night's
  star shapes, a median elongation of 1.17 to 1.25, were the same at the corners as at
  the centre: not field rotation (the field report). So a sub longer than Track's 1 px
  reading needs no new rule; the README says which limit holds (owner decision 2).
- Q: What of the 0.5 s stack's dropped subs? → A: 175 of its 382 were `behind`: the
  solver kept up with about half of them. This spec leaves the cadence as it is
  (out of scope); those subs were saved without a sidecar, so stacking again does not
  take them (owner decision 3 (b)).

### Session 2026-11-27 (the re-cut)

- Q: Why does US1 carry the stack's one ending and one pixel pass? → A: The first cut's
  US2, stacking again with its ending, its pixel pass and its file names, measured
  38,806 B, 79.9 % of 65,536 B at the factory's 1.35 times. Moving the ending (`finish`),
  the pixel pass (`add_pixels`) and the files' name out of 035's code, unchanged in what
  they do, into US1 brings US2 to 29,068 B (59.9 % at 1.35 times) and US1 to 21,803 B
  (44.9 %), every existing stack test passing at US1's tip (run). FR-005 makes that move
  a requirement, so the judge reads it as asked for.

## Owner decisions

None is answered. Each keeps its options, its evidence and a recommendation; the
scenarios and the record are written to the recommendations. One general rule is behind
decisions 1 to 3: **a count is a stack's own end, and a stack stacked again is a stack
whose subs come from a saved stack instead of the camera.** So the count ends a stack
where its subs are counted, in its worker, through the ending a stop uses, and needs no
poll; stacking again uses every stack's one pixel pass and one ending, the same route,
tool and block, and their words and files; "calibrate during the stack" and "calibrate
later" are the same code, each sub calibrated through the library as it is when the sub
is added; and a too-long sub needs no rule, since 036 already holds a stack's subs to
Track's longest exposure ahead at the stack's own smear. Nothing new is remembered,
nothing is put back, and no file saved before changes.

1. **How a count is given and what happens when it is reached** (FR-001 to FR-004).
   Recommended (a): **`subs`, a whole number from 1 to 100000, counted in stacked
   subs**, on `POST /api/imaging/stack` and MCP `set_stacking`, and on a running stack
   above the subs it holds; the stack ends itself the moment its n-th sub is stacked,
   `ended_reason` `count`, aborting the sub being exposed and counting a waiting sub
   `unprocessed`, and is saved as a stop saves it. Evidence: on the stand-in rig
   `{"subs": 3}` ended `count` with `stacked` 3, and a count raised mid-stack to 5 more
   than it held ended at exactly that (run, US1-S1, US1-S3); on the simulator
   `{"subs": 8}` at 2 s subs took 8 and stacked 8 (run). Instead: (b) **a count of subs taken**:
   a stack of 20 then holds fewer whenever subs drop (the field night's second stack
   dropped 4 of its 26 subs `not_solved`); (c) **a total exposure** (`duration_s`), as the
   imaging run has: not asked, and a later key beside `subs` if wanted; (d) **the
   page counts and stops**: it polls, so it stacks more than asked when subs come fast,
   and the count ends with the page; (e) **the imaging run only**: no change here, but
   the run centres and checks focus first, and its count is polled
   (`crates/finder/src/imaging/run.rs:1345`).
2. **What a sub longer than Track's longest exposure does** (FR-013). Recommended (a):
   **nothing new**: the README's `### The longest exposure a stack keeps to` says that a
   stack keeps to Track's longest exposure ahead at its corner smear, that Track's
   `Longest exposure (1 px smear)` is a sixth of it at the default smear, and that
   `smear_px` 1 holds subs to Track's reading. Evidence: § Clarifications (run on the
   steering with the field night's sensor and rotations). Instead: (b) **a warning when
   a sub is longer than Track's 1 px reading**: it would have warned all night over 5 s
   subs whose corners were as round as their centres; (c) **a 1 px default smear**:
   5 s subs cut to 2.5 s from a 4.9 s reading (run), twice the subs to solve, where at
   0.5 s the solver kept up with about half; it changes 036's default (036 FR-018's
   smear, `crates/finder/src/imaging/steering.rs:341`); (d) **refusing a start longer
   than Track's 1 px reading**: refuses the night's usual 5 s stack.
3. **Stacking a saved stack again: which subs, which masters, where the result goes,
   the first kept** (FR-006 to FR-011). Recommended (a): **`from`, a saved stack's id**:
   the subs its `stack.json` lists as stacked, in their order, each placed on the first
   one's grid by its own saved imaging solve, calibrated through the library as it is
   now, turned into colour and added with the saved stack's `reject`, through every
   stack's one pixel pass and one ending; saved beside the first as `stack-2.fits`,
   `stack-2.png` and `stack-2.json`, then `stack-3`; nothing saved before changes; no
   camera held, nothing solved. Evidence: with the library as it was, `stack-2.fits`
   held the bytes of `stack.fits` (run, US2-S1); after a master dark of the stand-in's
   own frames every sample was 0 (run, US2-S2); on the simulator with 40 hot pixels and a
   column pattern, a master dark of 8 frames taken after an 8-sub stack took the
   stacked-again background from a median of 197.7 to 202.0 counts to 39.9, its spread
   (median absolute deviation) from 2.2 to 2.3 counts to 1.1 to 1.2, and its bad-pixel
   map held 40 pixels (run, plan.md § What was run). Instead: (b) **every saved sub,
   solving the ones with no sidecar**: would take back the 0.5 s stack's 175 `behind`
   subs, but needs the solver, its time and the focus gate: a later spec's; (c)
   **masters named by id**: the library's own rule already chooses as for a live sub,
   and a choice by id is a second rule; (d) **a new run folder** for the new stack: it
   would copy or move the subs, where (a) leaves them where they are; (e) **overwriting
   `stack.fits`**: loses the night's own stack; (f) **an outside stacker**, such as
   Siril run on the saved subs: possible today on another computer, with its own
   registration and none of the console's dropped-sub reasons (Constitution V, plan.md
   § Constitution Check).
4. **What the Imaging page shows** (FR-015, FR-016). Recommended (a): a
   **`Stop after (subs)`** field beside `Start stacking`, empty for a stack that runs
   until stopped and gone while one runs; `Stops at N stacked subs.` while a counted
   stack runs and `Stopped at the N subs asked for.` when it has; **`Stack again`** under
   an ended stack that saved a `stack.fits`, with a line saying what it does; while a
   saved stack is stacked again,
   `Stacking the saved stack <id> again, with the masters the library holds now.`, and at
   its end the status naming `stack-2.fits` and
   `stack-2.png` and a line naming the masters it lacked. Instead: (b) **a list of saved
   stacks** to stack again: needs a route listing `runs/`; a later spec's, the route and
   MCP taking any id meanwhile; (c) **no page part**: the route and MCP only.
5. **MCP** (FR-012). Recommended (a): **`set_stacking` takes `subs` and `from`**, listed
   in its schema and named in its description; the existing test that pins the tool's
   description and keys gets the new literals (owner approval 1). Instead: (b) **the keys
   passed through unlisted**: no test edited, but a client reads a tool's schema to know
   its keys; (c) **a new tool `stack_again`**: the README's
   `The imaging camera has sixteen tools of its own`, which three tests pin
   (`crates/finder/tests/console/imaging_run_docs.rs:139`,
   `crates/finder/tests/mcp/finder_focus.rs:206`, `crates/finder/tests/mcp/imaging_align.rs:197`),
   would stop being true.

## Owner approvals

Flipping this spec to `ready` approves the answer to every owner decision above, and the
following. Each is named in the FR that makes it.

1. **An existing test's two literals replaced** (FR-012, Principle II):
   `crates/finder/tests/mcp/stack.rs:272`, the description of `set_stacking`, and
   `crates/finder/tests/mcp/stack.rs:280`, its schema's keys, become FR-012's
   description and `["focus_gate", "from", "gains", "on", "reject", "stretch", "subs"]`.
   Nothing else in that test changes; it goes on asserting `get_stack`'s description, the
   schema's `required` `["on"]`, and the rest.
2. **Two list entries in `crates/finder/web/playwright.config.ts`** (FR-017):
   `"**/stack-again.spec.ts"` in the default project's `testIgnore` and in the simulate
   project's `testMatch`, each on a line of its own after `"**/stack.spec.ts"`
   (`crates/finder/web/playwright.config.ts:43`, `crates/finder/web/playwright.config.ts:63`).
3. **New keys and words of the stack's API** (FR-001 to FR-010): the request keys `subs`
   and `from`; the view's and `stack.json`'s `options.subs`; the view's `restack`; the
   endings `count` and `done`; the files `stack-<n>.fits`, `.png` and `.json`; a 404 on
   `POST /api/imaging/stack`; and the refusals' words of FR-001, FR-003, FR-006 and
   FR-007.
4. **New public API in `crates/finder`'s library** (FR-001, FR-006, FR-009): `MAX_SUBS`,
   `StartRequest`'s `subs` and `from`, `OptionsView`'s `subs` and `StackView`'s
   `restack` in `finder::imaging::stack::service`. No existing signature changes.
5. **The glossary** (FR-014): the entry **Stacking again**.
6. **The finder README** (FR-013): the `set_stacking` entry, the
   `POST /api/imaging/stack` row, the view keys' `ended_reason` and `restack`, and three
   subsections at the end of `## Live stack`.
7. **The page** (FR-015, FR-016): the Stack block's count field, its `Stack again`
   button and their lines.

## User Scenarios & Testing *(mandatory)*

Every scenario shares these definitions.

- **The gate commands.** Every Rust scenario runs in
  `cargo nextest run --workspace --all-targets --all-features --locked`, the `test`
  gate's first command, each test in its own process. The page's Vitest scenarios run in
  `npm test`, and the browser scenario in `CI=1 npm run e2e`, later commands of the same
  gate, in `crates/finder/web`.
- **The stand-in rig** is `stand_in_rig(name, ScriptedSolver::new(), None)` of
  `crates/finder/tests/console/stack_loop.rs:268`: the console, served by
  `finder::router`, over a scope node whose imaging camera is the synthetic one, 64 × 48
  RGGB at 16 bits, whose every frame holds the same samples,
  `256 + 16·round(offset) + ((c + 3·r) mod 251)` at column c and row r
  (`crates/scope-node/src/imaging/synthetic.rs:62`), a frame every 500 ms, an imaging
  folder of its own, and a scripted imaging solver answering every sub with one standing
  solve (`crates/finder/tests/console/stack_loop.rs:56`). A request is sent as the
  existing stack tests send one; **waits until** means reading `GET /api/imaging` every
  100 ms (`wait_stack`, `crates/finder/tests/console/stack_loop.rs:302`), under
  `#[tokio::test(start_paused = true)]`, every awaited state coming within 120 s of
  paused time. `<id>` is the stack's `id`, and `runs/<id>/` its folder under the
  rig's imaging folder.
- **The MCP rig** is a console as the stand-in rig makes it, the scope node's synthetic
  imaging camera at 500 ms, a solver answering every sub one fixed solve and a star
  measure of 50 stars at 2 px, served with `/mcp`, its tools called with `tools/call` as
  `crates/finder/tests/mcp/` calls them, `get_stack` read every 100 ms in paused time.
- **The page rig** is `StackBlock` rendered by Testing Library with a ready imaging view
  and `fetch` stubbed to answer what the test writes, as
  `crates/finder/web/src/components/StackBlock.test.tsx` does. `<id>` is
  `2026-01-16T02-00-05Z-M42`; **the counted view** is a stacking view with
  `options.subs` 20, 12 stacked of 14 taken; **the counted end** is that stack ended
  `count` with 20 stacked of 23 taken, 2 `not_solved` and 1 `unprocessed`, and the files
  `runs/<id>/stack.fits`, `.png` and `.json`; **the end again** is that stack with
  `restack` 2, ended `done`, 20 stacked of 20 taken, none dropped, `missing`
  `["flat", "bad_pixels"]` and the files `runs/<id>/stack-2.fits`, `.png` and `.json`.
- **The simulated console** is the simulate project's server of
  `crates/finder/web/playwright.config.ts`, the release `finder` with `--simulate`,
  whose simulated imaging camera is 1236 × 822 RGGB (`crates/simulator/src/imaging.rs:145`).
- **Oracles.** The request's own count and id; the stand-in camera's rule, by which
  every frame holds the same samples, so that a stack of them stacked again with no new
  master is the same stack, and its own master dark takes every sample to 0; the first
  stack's own bytes and files, read before; the FITS layout (an 80-byte card per line,
  the data from the 2880-byte block after `END`); the words of these scenarios; and
  DESIGN.md's night ink: no pixel off red at night, with more than 100 by day as the
  scanner's control. No expected value comes from the code under test: no test reads
  `MAX_SUBS` or `DISPLAY_EVERY` or calls the stack's code for an expected value.

### User Story 1 - The live stack ends at a count (Priority: P1)

As the owner, at the telescope, I start a stack of 20 and it stops and saves itself at
20 stacked subs, without my watching for it; and I can raise the count while it runs.

**Why this priority**: The field night's stacks were all plain live stacks, stopped by
hand; a count is the smallest control that makes one a planned exposure.

**Independent Test**: `crates/finder/tests/console/stack_count.rs`, new. The `test`
gate's nextest command runs it; during development,
`cargo nextest run -p finder --locked --test console -E 'test(stack_count)'`.

**Acceptance Scenarios**:

1. **Given** the stand-in rig, **When** a committed test posts `{"subs": 3}` to
   `/api/imaging/stack`, waits until `stack.state` is `ended`, and reads the stack's
   folder and `GET /api/imaging`, **Then** it asserts that the post answers 200 with
   `stack.options.subs` 3; that the ended stack has `ended_reason` `count`, `stacked` 3
   and `options.subs` 3; that its `taken` is 3 plus the sum of its twelve `dropped`
   reasons, each of them 0 but `unprocessed`; that `runs/<id>/stack.json` holds
   `ended_reason` `count`, `options.subs` 3, `stacked` 3 and as many `subs` as were
   taken, 3 of them `stacked`; that `stack.fits`'s `NSUBS` card is `3` and `stack.png`
   is a file; and that the imaging view's `state` is `ready` with the stack's `stacked`
   still 3.
2. **Given** the stand-in rig, **When** a committed test posts `{"subs": 0}`,
   `{"subs": 100001}`, `{"subs": 2.5}`, `{"subs": "3"}`, `{"subs": null}` and
   `{"subs": -1}` to `/api/imaging/stack`, reads `GET /api/imaging`, posts `{}` and then
   sends `DELETE /api/imaging/stack`, **Then** it asserts that the first two answer 400
   with exactly `subs must be a whole number from 1 to 100000` and the next four 400
   with an `error` string; that the imaging view then holds no `stack`; that `{}` answers
   200 with `stack.options` exactly
   `{"reject":true,"focus_gate":true,"gains":[1.0,1.0,1.0],"stretch":10.0}`; and that the
   stop answers `stack.ended_reason` `stopped` with no `subs` in `stack.options`.
3. **Given** the stand-in rig and a stack started with `{}`, **When** a committed test
   waits until it has stacked at least 2 subs, posts `{"subs": 1}`, reads its `stacked`
   s, posts `{"subs": s + 5}` and waits until it ends, **Then** it asserts that the first
   post answers 409 with `the stack already holds n subs`, n a whole number of at least
   2; that the second answers 200 with `stack.options.subs` s + 5 and `stack.state`
   `stacking`; and that the stack ends with `ended_reason` `count`, `stacked` s + 5, and
   `stack.json`'s `options.subs` s + 5.

### User Story 2 - A saved stack is stacked again with the masters the library holds now (Priority: P1)

As the owner, after the night's darks, I stack a night's saved stack again so that the
darks calibrate it, and keep the stack I made at the telescope beside the new one.

**Why this priority**: The field night's darks came after its stacks, and nothing in
the console could reach them back.

**Independent Test**: `crates/finder/tests/console/stack_again.rs`, new. The `test`
gate's nextest command runs it; during development,
`cargo nextest run -p finder --locked --test console -E 'test(stack_again)'`.

**Acceptance Scenarios**:

1. **Given** the stand-in rig and a stack started with `{"subs": 4}` that has ended
   `count`, with no master in the calibration library, **When** a committed test reads
   every file under `runs/<id>/` with its bytes, posts `{"from": "<id>"}` to
   `/api/imaging/stack`, waits until the stack ends and reads the folder again, **Then**
   it asserts that the post answers 200 with `stack.state` `stacking` and
   `stack.restack` 2; that the ended stack has `id` `<id>`, `ended_reason` `done`,
   `taken` 4, `stacked` 4, `missing` `["dark", "flat", "bad_pixels"]` and `files`
   exactly
   `{"fits": "runs/<id>/stack-2.fits", "png": "runs/<id>/stack-2.png", "json": "runs/<id>/stack-2.json"}`;
   that every file read before holds the same bytes and the
   only files added are `stack-2.fits`, `stack-2.json` and `stack-2.png`; that
   `stack-2.fits` holds the same bytes as `stack.fits`; and that `stack-2.json` has
   `stack.json`'s `format` and `id`, `ended_reason` `done`, the same `frame_id` and
   `file` for each stacked sub in the same order, and the same `reference.file`.
2. **Given** the stand-in rig and a stack started with `{"subs": 3}` that has ended
   `count`, with no master in the calibration library, **When** a committed test posts
   `{"count": 3}` to `/api/imaging/calibration/darks`, reads
   `GET /api/imaging/calibration` every 100 ms until it lists one master, posts
   `{"from": "<id>"}` to `/api/imaging/stack` and waits until the stack ends, **Then**
   it asserts that the stack ends `done` with `stacked` 3 and `missing` `["flat"]`; that
   `stack-2.fits` is as long as `stack.fits`; that some 4-byte sample after
   `stack.fits`'s header is not all zero; and that every byte after `stack-2.fits`'s
   header is zero.
3. **Given** the stand-in rig, and in its `runs/` a folder `open` whose `stack.json` the
   test writes as a stack's start (`format` `finder-stack/1`, its `options` and
   `camera`, no `ended_reason`) and a folder `empty` whose `stack.json` is the same with
   `ended_reason` `stopped` and one sub, `not_solved`, **When** a committed test posts to
   `/api/imaging/stack` `{"from": "nope"}`; `{"from": x}` for x each of the empty
   string, `a/b`, `a\b`, `.` and `..`; `{"from": "nope"}` with each of `"reject": true`,
   `"focus_gate": false` and `"subs": 3`; `{"from": 3}`; `{"from": "open"}` and
   `{"from": "empty"}`; then starts a stack with `{}`, waits until it has stacked a sub,
   posts `{"from": "empty"}` and stops it, **Then** it asserts 404 with exactly
   `no saved stack has the id nope`; 400 with exactly
   `from must be the id of a saved stack` for each of the five; 400 with exactly
   `from takes no reject, focus_gate or subs` for each of the three; 400 for
   `{"from": 3}`; 409 with exactly
   `the saved stack open cannot be stacked again: it has not ended`; 409 with exactly
   `the saved stack empty has no stacked sub`; that neither folder then holds a
   `stack-2.json` and the console holds no stack; 409 with exactly
   `the stack is running: stop it to stack a saved stack again` while the stack runs;
   and 200 for the stop.

### User Story 3 - MCP and the README carry the count and stacking again (Priority: P2)

As the owner, an MCP client can start a counted stack and stack a saved one again for
me, and the README and the glossary say how, and which longest exposure a stack keeps
to.

**Why this priority**: The route and the page work without them; they are how an agent
and a reader find the two controls, and the README is where decision 2's answer lives.

**Independent Test**: `crates/finder/tests/mcp/stack_again.rs`, new, and the replaced
literals of `crates/finder/tests/mcp/stack.rs` (owner approval 1). The `test` gate's
nextest command runs them; during development,
`cargo nextest run -p finder --locked --test mcp -E 'test(stack)'`.

**Acceptance Scenarios**:

1. **Given** the MCP rig, **When** a committed test lists the tools and calls
   `set_stacking` with `{"on": true, "subs": 0}`, then `{"on": true, "subs": 2}`, reads
   `get_stack` until its state is `ended`, calls `set_stacking` with
   `{"on": true, "from": "<id>"}`, reads `get_stack` until it is `ended` again, and calls
   `set_stacking` with `{"on": true, "from": "nope"}`, **Then** it asserts that
   `set_stacking`'s input schema lists `subs` and `from` and its description holds
   `subs, the count of stacked subs it ends and saves at` and
   `from, the id of a saved stack to stack again`; that the first call is a tool error
   whose text is exactly `subs must be a whole number from 1 to 100000`; that the second
   answers `options.subs` 2 and its stack ends `count` with `stacked` 2; that the third
   answers `restack` 2 and its stack ends `done` with `stacked` 2 and `id` `<id>`, with
   `runs/<id>/stack-2.fits` a file; and that the last is a tool error whose text is
   exactly `no saved stack has the id nope`.
2. **Given** the finder README and `GLOSSARY.md`, **When** a committed test reads them,
   **Then** it asserts that the README still holds
   `The imaging camera has sixteen tools of its own`; that between `## Live stack` and
   `## Tracking steered by the subs` it holds the headings `### A count`,
   `### Stacking a saved stack again` and `### The longest exposure a stack keeps to`,
   in that order, and, with its white space joined, each of
   `` `ended_reason` (`stopped`, `camera`, `count` or `done`) ``,
   `` `the stack already holds {n} subs` ``,
   `` `from takes no reject, focus_gate or subs` ``,
   `` `from must be the id of a saved stack` ``, `` `no saved stack has the id {id}` ``,
   `` `the saved stack {id} has no stacked sub` ``,
   `` `the stack is running: stop it to stack a saved stack again` ``,
   `` `a saved stack stacked again takes no subs` ``,
   `` `stack-2.fits`, `stack-2.png` and `stack-2.json` `` and
   `` `Longest exposure (1 px smear)` ``; that the line beginning
   ``- `set_stacking` takes`` and the row beginning ``| `POST /api/imaging/stack` |``
   each name `` `subs` `` and `` `from` ``; and that the glossary holds
   `**Stacking again**:` on a line of its own.

### User Story 4 - The Stack block takes a count and stacks a saved stack again (Priority: P2)

As the owner, with a phone at the telescope, I type 20 before starting a stack, see
that it will stop at 20 and that it did, and press one button to stack it again after
the darks.

**Why this priority**: The route and MCP carry both controls; the page is where the
owner uses them at night.

**Independent Test**: `crates/finder/web/src/components/StackAgain.test.tsx` and
`crates/finder/web/e2e/stack-again.spec.ts`, new. The `test` gate runs them in `npm test`
and `CI=1 npm run e2e`; during development, `npx vitest run src/components/StackAgain.test.tsx`
and `npx playwright test e2e/stack-again.spec.ts`.

**Acceptance Scenarios**:

1. **Given** the page rig with no stack, then the counted view, then the counted end,
   **When** a committed test reads the Stack region's `Stop after (subs)` field, presses
   `Start stacking` with it empty, sets it to `20` and presses `Start stacking` again,
   then renders the counted view and the counted end, **Then** it asserts that the field
   starts empty; that the two requests are `POST /api/imaging/stack` with bodies exactly
   `{"gains":[1,1,1],"stretch":10}` and `{"gains":[1,1,1],"stretch":10,"subs":20}`, each
   followed by one call of the block's change; that the counted view reads
   `Stops at 20 stacked subs.` and offers neither the field nor `Stack again`; and that
   the counted end's status reads exactly
   `Stack <id>: 20 subs stacked, 3 dropped. Saved runs/<id>/stack.fits and stack.png.`,
   with `Stopped at the 20 subs asked for.` and no `Stops at 20 stacked subs.`
2. **Given** the page rig with the counted end, **When** a committed test presses
   `Stack again` with `fetch` answering 200, presses it again on a fresh render with
   `fetch` answering 404 `{"error": "no saved stack has the id <id>"}`, and renders the
   block with no stack, with the counted view and with the counted end whose `files`
   hold only `json`, **Then** it asserts that the first press sends one
   `POST /api/imaging/stack` with body exactly `{"from":"<id>"}` and calls the block's
   change once; that the second shows an alert reading exactly
   `no saved stack has the id <id>` and calls no change; and that none of the three
   renders offers `Stack again`.
3. **Given** the page rig, **When** a committed test renders the end again with `state`
   `stacking` and no ending or files, and then the end again, **Then** it asserts that
   the first reads
   `Stacking the saved stack <id> again, with the masters the library holds now.`; and
   that the second's status reads exactly
   `Stack <id>: 20 subs stacked, 0 dropped. Saved runs/<id>/stack-2.fits and stack-2.png.`,
   with `Stacked again without a master flat, a bad-pixel map.`, no text beginning
   `Stopped at the`, and `Stack again` offered.
4. **Given** the simulated console, the Imaging page at 412 × 915 by day, **When** a
   committed browser test, its locators held to the region `Stack` but the night
   switch's, sets `Stop after (subs)` to `2`, presses `Start stacking`, waits for the
   status, presses `Stack again`, waits for the status again, screenshots the whole page
   by day, turns night mode on and screenshots it again, **Then** it asserts that the status reads
   `Stack <id>: 2 subs stacked, N dropped. Saved runs/<id>/stack.fits and stack.png.`
   within 45 s, N a whole number, with `Stopped at the 2 subs asked for.`; that after
   the press it reads exactly
   `Stack <id>: 2 subs stacked, 0 dropped. Saved runs/<id>/stack-2.fits and stack-2.png.`
   within 45 s, with `Stack again` offered; that the day screenshot holds more than 100
   pixels off red and the night one none, the stack's picture shown; and that its
   `finally` stops any stack.

### Edge Cases

- **The count reached while a sub is exposing, or with subs waiting**: the exposure is
  aborted and not counted, and the waiting subs are `unprocessed`, so `taken` can be a
  few more than the count (US1-S1, run).
- **A count at or below the subs a running stack holds**: refused, the stack runs on
  (US1-S3, run). **A stack stopped before its count**: `stopped`, saved as today (run:
  the existing stop tests pass unchanged).
- **Three failed subs before the count**: `camera`, as today (035 FR-018). Read, not run.
- **The imaging run**: unchanged. It starts its stack with no count and ends it at its
  own `subs` (`crates/finder/src/imaging/run/console.rs:631`). An imaging run that reaches
  its stack while a saved stack is being stacked again ends with
  `another stack is already running`, as it does beside any stack
  (`crates/finder/src/imaging/run/console.rs:641`). Read, not run.
- **A saved stack whose subs were removed**, a run's with `keep_subs` false
  (`crates/finder/src/imaging/run/console.rs:744`): every sub is `unreadable`, nothing is
  stacked, and only `stack-n.json` is written. Read, not run.
- **A sub whose sidecar is gone or says `solved` false**: `unreadable`, and the stack
  goes on. Read, not run: a stacked sub always had a solved sidecar.
- **A stack saved before this spec**: the same `finder-stack/1`; the field night's copies
  hold every key stacking again reads (read with a script). **A stack being stacked
  again that the console is stopped in**: its `stack-n.json` holds only its start; the
  next one takes the next n. Read, not run.
- **Darks while a saved stack is stacked again**: it holds no camera, so a set of darks
  may run beside it; the subs added after the new master is made take it, as a live
  stack's do, and `missing` is the last sub's. Read, not run.
- **Stop while a saved stack is stacked again**: it ends `stopped` and saves what it
  stacked as `stack-n`; no exposure is aborted, since it took none. Read, not run.
- **`gains` or `stretch` while a saved stack is stacked again**: they change its picture
  as on any stack; **`subs`** is refused with
  `a saved stack stacked again takes no subs` (FR-006). Read from the diff, not run.
- **The 0.5 s stack's `behind` subs**: saved with no sidecar, so not stacked again
  (owner decision 3 (b)).
- **Memory**: a stack stacked again holds what a stack holds (the README's figures,
  035). Read, not run.

## Requirements *(mandatory)*

### Functional Requirements

**The count** (US1):

- **FR-001**: `POST /api/imaging/stack` and `Stacker::start` SHALL take the optional key
  `subs`, a whole number from 1 to `MAX_SUBS`, 100000. A number outside it SHALL be
  refused, 400 `subs must be a whole number from 1 to 100000`, after `gains` and
  `stretch` are judged and before anything else; a value that is not a whole number
  from 0 up (`2.5`, `"3"`, `null`, `-1`) SHALL be refused 400 with the parser's words,
  as any other body is. This changes 035 FR-031, whose first sentence reads
  "`POST /api/imaging/stack` SHALL take a JSON object with only the optional keys `reject` and
  `focus_gate` (each true or false), `gains` (three numbers) and `stretch` (a number),
  under the same-origin rule, and answer 200 with the imaging view": the keys gain
  `subs` and `from` (FR-006). (Owner approvals 3, 4.)
- **FR-002**: A stack started with `subs` n SHALL end itself as soon as its n-th sub is
  stacked: its worker, having counted that sub, SHALL end it as `count`, make its
  picture, and abort the exposure in flight as `stop()` does; the subs then waiting
  SHALL be `unprocessed`, and it SHALL be saved as a stop saves it (035 FR-035 to
  FR-038), with `stacked` n. This changes 035 FR-018, which reads "A stack SHALL end as
  `stopped` on `Stacker::stop()` and when an exposure ends aborted, and as `camera`,
  with the words as `error`, when three subs in a row fail or an exposure is refused.
  `stop()` SHALL abort the exposure in flight, abandon a solve or a measure in flight,
  and answer once the stack has ended; nothing SHALL change in an ended stack's counts.":
  a stack also ends as `count` (here) and as `done` (FR-010), and the first ending asked
  for is its reason.
- **FR-003**: On a running stack started from the camera, `subs` above the subs it has
  stacked SHALL set or change its count, and `subs` at or below them SHALL be refused,
  409 `the stack already holds {stacked} subs`, changing nothing. This changes 035
  FR-013's "with a stack running, a request naming `reject` or `focus_gate`, 409
  `the stack is running: stop it to change reject or focus_gate`, and any other request SHALL
  set the `gains` and `stretch` it names on that stack and answer its view": it also sets
  the `subs` it names.
- **FR-004**: The view's and `stack.json`'s `options` SHALL hold `subs` when a count was
  given, and no `subs` otherwise, so a stack with none holds 035's four options and runs
  until stopped. This extends 035 FR-035's `options`.
- **FR-005**: Every stack SHALL be ended by one task, `finish`, which awaits the stack's
  tasks in order, counts what still waits, writes the stack's files under the stack's
  name (`stack` for a stack taken from the camera) and marks it ended; and every sub SHALL
  pass through one function, `add_pixels`, which reads its file, calibrates its mosaic
  through the calibration library, turns it into colour and adds it. 035's words, files
  and counts SHALL not change (SC-002).

**Stacking again** (US2):

- **FR-006**: `POST /api/imaging/stack` and `Stacker::start` SHALL take the optional key
  `from`, a string, the id of a saved stack. After `gains`, `stretch` and `subs` are
  judged, a request with `from` SHALL be refused, the first that applies: with `reject`,
  `focus_gate` or `subs`, 400 `from takes no reject, focus_gate or subs`; an empty id, or
  one holding `/` or `\`, or `.` or `..`, 400 `from must be the id of a saved stack`; with
  a stack running, 409 `the stack is running: stop it to stack a saved stack again`. A
  `from` that is not a string SHALL be refused 400 with the parser's words. On a running
  stack that is a saved stack being stacked again, `subs` SHALL be refused, 409
  `a saved stack stacked again takes no subs`. This changes 035 FR-013's order of
  refusals: `from`'s come before the camera's. (Owner approval 3.)
- **FR-007**: It SHALL then read `runs/<from>/stack.json` under the imaging folder and
  refuse, the first that applies: no such file, 404 `no saved stack has the id {from}`;
  a file that cannot be read, 409 `the saved stack {from} cannot be stacked again: {error}`,
  and one that does not parse,
  `the saved stack {from} cannot be stacked again: its stack.json cannot be read: {error}`;
  another `format` than `finder-stack/1`, 409
  `the saved stack {from} cannot be stacked again: its format is {format}`; no
  `ended_reason`, 409 `the saved stack {from} cannot be stacked again: it has not ended`;
  no sub whose `outcome` is `stacked` and whose `file` is not null, 409
  `the saved stack {from} has no stacked sub`; and `stack-<n>.json` not to be made, 500
  `cannot write the stack's files: {error}`. A refused request SHALL write nothing.
  This changes 035 FR-031's answers: the route also answers 404.
- **FR-008**: Otherwise it SHALL create, new, `runs/<from>/stack-<n>.json`, n the first
  whole number from 2 whose file does not exist, holding `format`, the console's
  version, `id` `<from>`, the start's `started_at` and `started_utc`, the saved
  `target` and `camera`, and the saved `options` with the request's `gains` and
  `stretch` where given and no `subs`; and start a stack whose view has `state`
  `stacking`, `id` `<from>`, `restack` n and those options, and answer it. It SHALL hold
  no lease of the imaging camera, ask for no exposure and solve nothing.
- **FR-009**: It SHALL take the saved stack's subs whose `outcome` is `stacked`, in their
  order. For each, until it is stopped: the sidecar beside its file (the file's `.fits`
  made `.solve.json`) with `solved` true SHALL give its solve by
  `ImagingSolve::from_cd(ra_deg, dec_deg, cd_deg, width, height)`; the first sub added SHALL
  be the reference sub, placed by `Placement::identity()`, and each later one placed by
  `Placement::between` and judged by `stack::judge` against it, as 035 FR-005 and
  FR-023 do, dropped `off_field` or `solve_differs` when they refuse; it SHALL then pass
  through `add_pixels` (FR-005) with the saved `reject`, calibrated through the library
  as it is when that sub is added. A sub whose file or sidecar cannot be read, or whose
  sidecar says `solved` false, SHALL be `unreadable`. `taken`, `stacked`, `dropped`,
  `exposure_s`, `missing`, `reference` and each sub's record SHALL be kept as a stack's
  are (035 FR-017, FR-035), and its picture made after every 8th stacked sub and after
  the last sub when it is stacked.
- **FR-010**: It SHALL end as `done` after its last sub, or `stopped` on a stop, which
  SHALL abort no exposure; and be saved by `finish` (FR-005) under the name
  `stack-<n>`: `stack-<n>.fits` and `stack-<n>.png` by 035 FR-036 and FR-037, with
  `DATE-OBS` the reference sub's own `DATE-OBS` card, and `stack-<n>.json` finished, each
  through `.part` as 035 FR-038 says, the view's `files` naming them. No other file in
  `runs/<from>/` SHALL be written, moved or removed. This changes 035 FR-018 (the
  endings, FR-002 above), FR-035 (a stack's folder holds one `stack.json` and now also
  each `stack-<n>.json`), FR-036 and FR-037 (the same files under the name `stack-<n>`).
- **FR-011**: With no master added to or removed from the library since a stack was
  saved, stacking it again SHALL write a `stack-<n>.fits` with the same bytes as its
  `stack.fits`.

**MCP and the words** (US3):

- **FR-012**: MCP `set_stacking` SHALL take, with `on` true, `subs` and `from` as FR-001
  and FR-006 do, list both in its input schema, and carry the description
  `Start or stop the live stack of subs, as POST and DELETE /api/imaging/stack do. With on true it also takes reject, focus_gate, gains, stretch and subs, the count of stacked subs it ends and saves at, or from, the id of a saved stack to stack again with the calibration library as it is now; on a running stack it changes gains, stretch and subs.`
  Its refusals SHALL be the route's words. This changes 035 FR-047, which reads "The
  MCP tool `set_stacking` SHALL take `on` and, with `on` true, the keys of FR-031": the
  keys of FR-031 now include `subs` and `from`. The literals of
  `crates/finder/tests/mcp/stack.rs:272` and `crates/finder/tests/mcp/stack.rs:280` SHALL
  be replaced by these (owner approval 1).
- **FR-013**: `crates/finder/README.md` SHALL carry plan.md § Interfaces' words: the
  `set_stacking` entry, the `POST /api/imaging/stack` row, the view keys' `ended_reason`
  (`stopped`, `camera`, `count` or `done`) and `restack`, and, at the end of
  `## Live stack`, before `## Tracking steered by the subs`, the subsections
  `### A count`, `### Stacking a saved stack again` and
  `### The longest exposure a stack keeps to`;
  `The imaging camera has sixteen tools of its own` SHALL stay. This extends 035 FR-039 (owner approval 6, owner decision 2).
- **FR-014**: `GLOSSARY.md` SHALL gain **Stacking again**, after **Reference sub**, as
  plan.md § Interfaces words it (owner approval 5).

**The page** (US4):

- **FR-015**: The Stack block SHALL hold, while no stack runs, a number field
  `Stop after (subs)`, empty at first, whose value, when not empty, `Start stacking`
  SHALL send as `subs` after `gains` and `stretch`; while a stack with a count runs it
  SHALL read `Stops at {subs} stacked subs.`, and when one has ended `count`,
  `Stopped at the {subs} subs asked for.`; and an ended stack's status SHALL name its
  saved FITS file's path and its picture's file name. This changes 035 FR-041 and
  FR-043, which read "The Imaging page SHALL show a region named Stack with, by the
  stack's state, the words, buttons, counts, dropped reasons and missing masters of
  plan.md § The page, and a refused request's words in an alert" and "The region SHALL
  hold fields for the three gains and the stretch, sent with `Start stacking` and, on a
  running stack, by `Apply colour`": the region gains the field and the words of
  plan.md § Interfaces (owner approval 7).
- **FR-016**: Under an ended stack that saved a FITS file the block SHALL offer
  `Stack again`, which SHALL send `{"from": "<id>"}` and show a refusal's words in its
  alert, with the line
  `Stack again makes a new stack from this stack's saved subs, calibrated with the masters the library holds now, and saves it beside this one.`;
  while a saved stack is stacked again it SHALL read
  `Stacking the saved stack {id} again, with the masters the library holds now.`, and
  when such a stack has ended lacking masters,
  `Stacked again without {the missing masters}.`, in the block's words for them.
- **FR-017**: `crates/finder/web/e2e/stack-again.spec.ts` SHALL run in the simulate
  project only, through owner approval 2's two entries, and `dist` SHALL be rebuilt.

### Key Entities

- **Count** (`subs`): the stacked subs a stack ends and saves at; in the request, the
  view's and `stack.json`'s `options`.
- **Saved stack**: a folder `runs/<id>/` whose `stack.json` has ended, with its subs and
  their sidecars.
- **Stack stacked again**: a stack of a saved stack's stacked subs, `restack` n in its
  view, its id the saved stack's, its files `stack-<n>.fits`, `.png` and `.json`.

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
- **SC-003**: A counted stack holds exactly its count (US1-S1, US1-S3, US3-S1).
- **SC-004**: Stacking a saved stack again changes no file saved before, reproduces
  its `stack.fits` byte for byte when the library has not changed, and takes the masters
  made since (US2-S1, US2-S2).
- **SC-005**: On the simulated console the page stops a stack at its count, stacks it
  again beside itself, and draws nothing off red at night (US4-S4).

## Assumptions

- **Earlier features are in place.** Every spec in `depends_on_landed` has landed. Every
  citation here was read at f6d4f5fd. 052 to 055 land before this spec; it is
  re-anchored on their landed `main` before any flip (plan.md § Prerequisites).
- **The stand-in camera and the simulator stand for the real camera** in the gates. The
  field night's subs and masters were read and measured as copies; stacking them again
  is the owner's, outside the factory (plan.md § Outside the factory).
- **Out of scope:**
  - flats beyond what 034 has, and HDR blending of the 5 s and 0.5 s stacks;
  - the `behind` cadence of short subs (§ Clarifications), and re-solving subs dropped
    before their solve (owner decision 3 (b));
  - the imaging run's own steps and count (054 and 057 change them);
  - a list of saved stacks on the page (owner decision 4 (b)) and a total exposure
    (owner decision 1 (c));
  - a new rule for a sub longer than Track's 1 px reading (owner decision 2).
- **The factory's gates and CI:** the gates are `lint` and `test`, copied in plan.md
  § Verification. CI's jobs run on each pull request and in the merge queue, but they are
  not gates the judge sees, so no scenario's Then clause rests on them.

## Work Graph

```yaml
US1:
  depends_on: []
  implements: [FR-001, FR-002, FR-003, FR-004, FR-005]
US2:
  depends_on: []
  depends_on_merged: [US1]
  implements: [FR-006, FR-007, FR-008, FR-009, FR-010, FR-011]
US3:
  depends_on: []
  depends_on_merged: [US2]
  implements: [FR-012, FR-013, FR-014]
US4:
  depends_on: []
  depends_on_merged: [US2]
  implements: [FR-015, FR-016, FR-017]
```

Four stories, each under 60 % of 65,536 B (39,321 B) at 1.35 times its probe size, as
the probe's re-cut measures them (plan.md § Plan traps 1): the count, with the stack's
one ending and one pixel pass; stacking again; MCP, the README and the glossary; the
page. US2 merges after US1, whose `finish` and `add_pixels` it calls; US3 and US4 each
merge after US2, since the tool and the page start a stack stacked again. US3 and US4
write no file in common, so they may run side by side. Plain `depends_on` would order
them without putting the earlier code in the later story's base.
