---
description: "Tasks for 099: dew heaters"
---
# Tasks: Dew Heaters

**Prerequisites**: spec.md, plan.md (read § The driver, § Interfaces and § Plan traps before the first edit)

**Rules for every story**

- Write the tests first and see them fail for the reason the task gives.
- Edit no landed test but those in spec.md § Owner approvals, and there only what the approval names. If another
  landed test fails, the code is wrong: stop and say so.
- Expected values are the spec's literals or the hand-written scripts, never read from the code under test.
- Waits come from `tokio::time`, so tests run in paused time. US1-S3, US1-S6, US2-S12, US3-S8, US5-S8, US7-S8 and
  US11-S7 alone run in real time.
- A finder test is a module of `crates/finder/tests/{console,mcp,cli}`: a new file needs its `mod` line in that
  binary's `main.rs`, in order. Add no file to `crates/finder/tests/support`.
- No code names `QUADOUT`, `ADJOUT`, `POWER_ON_BOOT`, `REBOOT` or `LED`.
- The words of the page and of Status are the spec's, letter for letter.
- **Keep the diff under 100,000 bytes.** Above 131,072 bytes, the gates' results included, nobody judges it and the story is lost.
  Once all is committed run `git diff $(git merge-base HEAD origin/main) HEAD | wc -c`. If it is over, shorten your own
  new tests and comments first, and commit again: one rig for each new test file, cases of one kind in a table, no literal
  written twice. Never leave out a scenario, and never reformat or move a line that the story does not need.
- Commit nothing under `crates/finder/web/dist`. No committed text names a host, a network, a place, an observer, a
  real serial number or a machine timing.

## Phase 1: User Story 1 - The scope node keeps the mount's serial port to itself (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/scope-node/tests/mount_port.rs` with US1-S1, US1-S2 and US1-S4 on a pseudo-terminal,
  US1-S3 with a `MountLink` over `Port` and the emulator's relay copied from
  `crates/scope-node/tests/exit_stops_the_mount.rs`, US1-S6 with the built program as that file starts it, and US1-S5
  on the README. Before T002 it does not compile: `serial::Port` does not exist.

### Implementation

- [ ] T002 [US1] `crates/scope-node/src/mount/skywatcher/serial.rs`: the lock as `Serial::open`'s last step, and
  `Port` (FR-001). `crates/scope-node/examples/emulated_mount.rs`: the slave it holds gives a dead node's lock up.
  Read plan traps 1 to 4 before and after.
- [ ] T003 [US1] `crates/scope-node/src/main.rs`: `serve` gives `MountLink::start` a `Port` (FR-001).
- [ ] T004 [US1] `crates/scope-node/README.md` § The mount link: US1-S5's sentence, `--probe-mount`, and root
  (FR-002).
- [ ] T005 [US1] Run the commands of plan.md's record for US1, then the gates. Run `scripts/regression.sh programs`
  once, or say in the pull request that it was not run.

---

## Phase 2: User Story 2 - The scope node lists what is plugged in, and uses it when told (Priority: P1)

### Tests first

- [ ] T006 [US2] Create `crates/scope-node/tests/accessories.rs` with US2-S1, US2-S2, US2-S3, US2-S4, US2-S5, US2-S6,
  US2-S7, US2-S8, US2-S9 and US2-S11 over an in-memory link to a `NodeService` with `Accessories::new` over names and
  a table of the test's own (US2-S1 has the node's own table and a folder of the test's), whose `SyntheticDew` handles
  the test keeps, US2-S12 with the built program, and US2-S10 on the two documents. Before T007 to T010 it does not
  compile: there is no `accessories` module.

### Implementation

- [ ] T007 [US2] `crates/scope-link/proto/scope_node/v1/scope_node.proto`: `ScopeNodeAccessories`, `ScopeNodeDew` and
  their messages, at the end of the file (FR-005).
- [ ] T008 [US2] `crates/scope-node/src/accessories/mod.rs`: `Model`, `Accessory`, `State`, `Accessories` with its
  table and the names under `/dev/serial/by-id`; `crates/scope-node/src/accessories/dew.rs`: `Dew` and its types; `pub
  mod accessories;` in `crates/scope-node/src/lib.rs` (FR-003, FR-004). Read plan traps 16 and 17.
- [ ] T009 [US2] `crates/scope-node/src/accessories/synthetic.rs`: the simulated box with the spec's literals and
  every handle that plan.md § Accessories on the node names (FR-004).
- [ ] T010 [US2] `crates/scope-node/src/accessories/service.rs`: the four calls, the checks and the error codes;
  `crates/scope-node/src/service.rs`: `with_accessories` and both routes behind the token;
  `crates/scope-node/src/main.rs`: `serve` attaches this computer's (FR-005).
- [ ] T011 [US2] `crates/scope-node/README.md`: § Accessories, before § The health service, with § Adding an
  accessory; `GLOSSARY.md`: **Accessory** and **Dew heaters** under Equipment (FR-006).
- [ ] T012 [US2] Run the commands of plan.md's record for US2, then the gates.

---

## Phase 3: User Story 3 - The scope node reads the Powerbox (Priority: P1)

### Tests first

- [ ] T013 [US3] Create `crates/scope-node/tests/powerbox.rs` with US3-S1, US3-S2, US3-S3, US3-S4, US3-S5, US3-S6 and
  US3-S7 on the scripted driver, over `Powerbox::new` with the connector of `Scripts`. Write each script from plan.md
  § The driver by hand. The connector is wrapped so that a dropped stream is counted. Read plan traps 6 to 9, 12 and
  13.
- [ ] T014 [US3] Create `crates/scope-node/tests/powerbox_program.rs` with US3-S8: a shell script as the stand-in, in
  a folder that alone is the search path (`models(Some(path))`), that writes down `HOME` and its process number and
  plays the driver on its standard streams; and a second one that answers `CONNECT` with `Alert` and prints nothing
  after it.

### Implementation

- [ ] T015 [US3] `crates/scope-node/src/imaging/indi/protocol.rs`: `new_text`;
  `crates/scope-node/src/imaging/indi/mod.rs`: the property store and the fields plan.md names `pub(crate)`, and
  nothing else (FR-008).
- [ ] T016 [US3] `crates/scope-node/src/accessories/program.rs`: the driver as a child over its own streams, its
  `HOME` and its end, and steps 1 to 4 of the safe connection as one function (FR-007, FR-008). Read plan traps 14 and
  15.
- [ ] T017 [US3] `crates/scope-node/src/accessories/powerbox.rs`: from step 5 on, and the readings; its line in the
  table of `crates/scope-node/src/accessories/mod.rs` (FR-008, FR-009, FR-010).
- [ ] T018 [US3] `crates/scope-node/README.md` § Accessories: how the node runs INDI's driver for the box, that its
  user needs the group `dialout` for it, and each problem's words (FR-007).
- [ ] T019 [US3] Run the commands of plan.md's record for US3, then the gates.

---

## Phase 4: User Story 4 - The scope node sets the Powerbox's heat (Priority: P2)

### Tests first

- [ ] T020 [US4] Add US4-S1, US4-S2, US4-S3, US4-S4 and US4-S5 to `crates/scope-node/tests/powerbox.rs`, and US4-S6 on
  the documents it names. Before T021 they fail: a change is refused with `the heat can't be set yet`.

### Implementation

- [ ] T021 [US4] `crates/scope-node/src/accessories/powerbox.rs`: settings as plan.md § The Powerbox says (FR-011).
  Read plan traps 9 to 11.
- [ ] T022 [US4] `docs/adr/0004-accessory-drivers-run-as-the-nodes-children.md`: the decision and what was turned
  down, in the form of `docs/adr/0002-imaging-cameras-through-indi-frames-relayed-console-stacks.md` (FR-012).
- [ ] T023 [US4] `docs/guide/scope-node.md`, `docs/hardware.md`, `docs/parts-list.md`, `docs/safety-and-security.md`,
  `docs/README.md` (the new ADR in its list) and `crates/scope-node/README.md` § Accessories: what US4-S6 names, and
  how a setting is judged (FR-012).
- [ ] T024 [US4] Run the commands of plan.md's record for US4, then the gates.

---

## Phase 5: User Story 5 - The console finds the box and connects it at the right moment (Priority: P1)

### Tests first

- [ ] T025 [US5] Create `crates/finder/tests/console/accessories.rs` with US5-S1, US5-S2, US5-S3, US5-S4, US5-S5,
  US5-S6 and US5-S7 and US5-S9, on a rig like `crates/finder/tests/console/status_parts.rs`'s whose node the test
  keeps, and its `mod` line. For US5-S7's unknown kind the test builds its own `NodeService` with `with_accessories`
  and serves its `routes()`. Read plan traps 18, 19, 22 and 23.
- [ ] T026 [US5] Create `crates/finder/tests/cli/sim_with.rs` with US5-S8, running the built program as
  `crates/finder/tests/cli/simulate.rs` does, and its `mod` line.

### Implementation

- [ ] T027 [US5] `crates/simulator/src/node.rs`: every `SimNode` has a simulated box, unplugged, with `dew_heaters`
  and `with_dew_heaters`, which replaces its boxes (FR-013).
- [ ] T028 [US5] `crates/finder/src/link.rs`: `AccessoriesClient` beside `HealthClient` (FR-013).
- [ ] T029 [US5] `crates/finder/src/accessories/mod.rs`: the poll, at rest, when one is used, and the view
  (`AccessoryView`); `crates/finder/src/accessories/routes.rs`: the GET; `crates/finder/src/api.rs`:
  `with_accessories` and the routes merged; `crates/finder/src/lib.rs`: the module and the route in its list (FR-013,
  FR-014).
- [ ] T030 [US5] `crates/finder/src/simulate.rs` and `crates/finder/src/main.rs`: `--with dew-heaters`, and
  `with_accessories` last (FR-015).
- [ ] T031 [US5] `crates/finder/README.md`: § Accessories between § Status and § Red light, the API row, and `--with`
  in § Simulated night and live stream (FR-024).
- [ ] T032 [US5] Run the commands of plan.md's record for US5, then the gates.

---

## Phase 6: User Story 6 - The console knows what is wrong, and when dew is likely (Priority: P1)

### Tests first

- [ ] T033 [US6] Create `crates/finder/tests/console/accessory_problems.rs` with US6-S1, US6-S2, US6-S3, US6-S4,
  US6-S5, US6-S6, US6-S7 and US6-S8 and `crates/finder/tests/console/status_accessories.rs` with US6-S9, US6-S10 and
  US6-S11, and their `mod` lines. Read plan traps 18 to 21.
- [ ] T034 [US6] `crates/finder/tests/console/status_docs.rs`: 14 becomes 15 (owner approval 1), and nothing else.

### Implementation

- [ ] T035 [US6] `crates/finder/src/accessories/problem.rs`: dew likely, the one problem (`Problem`) in plan.md's
  order, and every word of a row on Status; `crates/finder/src/accessories/mod.rs`: `dew.likely` and `problem` in the
  view (FR-016, FR-017).
- [ ] T036 [US6] `crates/finder/src/status.rs`: the ready-made rows in a group before MCP (FR-018).
- [ ] T037 [US6] `crates/finder/README.md`: the status line, the group in § Status, that an accessory has no row while
  the scope node is not connected and is never `down`, and the problems in § Accessories (FR-024). Read plan trap 25.
- [ ] T038 [US6] Run the commands of plan.md's record for US6, then the gates.

---

## Phase 7: User Story 7 - The console remembers the box, and what each socket warms (Priority: P1)

### Tests first

- [ ] T039 [US7] Create `crates/finder/tests/console/accessory_names.rs` with US7-S1, US7-S2, US7-S3, US7-S4, US7-S5,
  US7-S6, US7-S7, US7-S9, US7-S10 and US7-S11, and its `mod` line. A new start of the console is a new `AppState` on
  the same folder and the same node; in US7-S10 the node is new too, and the box is first plugged in when the console
  has read a list without it. Create `crates/finder/tests/cli/accessory_names.rs` with US7-S8 on the built program,
  and its `mod` line. Read plan traps 18, 30 and 31.

### Implementation

- [ ] T040 [US7] `crates/finder/src/accessories/kept.rs`: the file (`Kept`); `crates/finder/src/accessories/mod.rs`:
  `seen` and `name` in the view, what is remembered in the list, a start that somebody asked for, `starting`
  before every start, and `left_out` (FR-014, FR-019, FR-020).
- [ ] T041 [US7] `crates/finder/src/accessories/problem.rs`: a heater named `""` has no problem, a named one is said
  by socket and name, `held` after a start that took the computer down, and for one that is left out no problem but
  `vanished`, and without that no row on Status (FR-017, FR-018, FR-020).
- [ ] T042 [US7] `crates/finder/src/accessories/routes.rs`: the three writes and their refusals;
  `crates/finder/src/api.rs`: `with_accessories_file`; `crates/finder/src/lib.rs`: the routes in its list;
  `crates/finder/src/main.rs`: it is called with `accessories.json` (FR-019, FR-020, FR-023).
- [ ] T043 [US7] `crates/finder/README.md` § Accessories: what is kept and where, rule 4 with when a night is over,
  `left_out` in the list of states, and three API rows (FR-024).
- [ ] T044 [US7] Run the commands of plan.md's record for US7, then the gates.

---

## Phase 8: User Story 8 - The heat is set over the API and in the chat (Priority: P2)

### Tests first

- [ ] T045 [US8] Create `crates/finder/tests/console/dew_heat.rs` with US8-S1, US8-S2, US8-S3, US8-S4 and US8-S5 and
  `crates/finder/tests/mcp/accessories.rs` with US8-S6, US8-S7 and US8-S8's row and paragraph, and their `mod` lines.
- [ ] T046 [US8] `crates/finder/tests/mcp/imaging_plan.rs` and `crates/finder/tests/motion/imaging_plan_kept.rs`: the
  counts of owner approvals 2 and 3, and nothing else.

### Implementation

- [ ] T047 [US8] `crates/finder/src/accessories/heat.rs`: the edit (`HeatEdit`), the setting, and the one function for
  its words; `crates/finder/src/accessories/mod.rs` and `crates/finder/src/accessories/routes.rs`: the PUT;
  `crates/finder/src/lib.rs`: it in the list of routes (FR-021, FR-023).
- [ ] T048 [US8] `crates/finder/src/mcp/tools.rs`: the three tools (FR-022).
- [ ] T049 [US8] `README.md`, `docs/architecture.md`, `docs/guide/quick-start.md` and `docs/guide/console.md`: 57
  tools, seven groups, the new row, and in the architecture page US8-S8's sentence on accessories;
  `crates/finder/README.md`: the route and the tools; `PRODUCT.md` § Capabilities and Constraints: a line for the dew
  heaters before the one of the simulated scope node (FR-022, FR-024).
- [ ] T050 [US8] Run the commands of plan.md's record for US8, then the gates.

---

## Phase 9: User Story 9 - The page shows the heaters, and speaks up only when it matters (Priority: P1)

### Tests first

- [ ] T051 [US9] Create `crates/finder/web/src/test/heaters.test.tsx` with US9-S1, US9-S2, US9-S3, US9-S4, US9-S5,
  US9-S6 and US9-S7 and US9-S9, over the page's own test server with `/api/accessories` answered by the test. Read
  plan trap 27.
- [ ] T052 [US9] Create `crates/finder/web/e2e/heaters.spec.ts` with US9-S8, with `misfits` and `offRed` of
  `crates/finder/web/e2e/screen.ts`, and name it in the project `page` of `crates/finder/web/playwright.config.ts`.
  Read plan traps 26, 28 and 29. `crates/finder/web/regression/look.spec.ts`: the one request and the one address of
  owner approval 6, and nothing else.

### Implementation

- [ ] T053 [US9] `crates/finder/web/src/api.ts`, `crates/finder/web/src/console.ts` and
  `crates/finder/web/src/guide.ts`: the list, asked every 5 s, and in `Facts` (FR-025).
- [ ] T054 [US9] `crates/finder/web/src/dew.ts`: every word of US9 (`dewBox`, `dewDoor`, `dewAtStart`, `dewLine`,
  `dewTroubles`); `crates/finder/web/src/gear.ts`, `crates/finder/web/src/trouble.ts`,
  `crates/finder/web/src/stages/Start.tsx`: the row, the lines and Start, and the help of the other parts while the
  box is `vanished` (FR-025, FR-026).
- [ ] T055 [US9] `crates/finder/web/src/sheets/Dew.tsx`, `crates/finder/web/src/sheets/Part.tsx`,
  `crates/finder/web/src/parts/Over.tsx`, `crates/finder/web/src/ui.ts`, `crates/finder/web/src/actions.ts`: the
  panel, its line in `GONE`, and that somebody has seen it (FR-025, FR-026).
- [ ] T056 [US9] `crates/finder/web/src/look/scope.css`: every rule plan.md § The page names: the menu with five parts
  in two columns on a phone held sideways, the pickers where the sheet is narrow, a heater's long name, two rows of
  the panel beside each other, for which `Row` gains `beside`, and Start with seven rows (FR-030).
- [ ] T057 [US9] `docs/console-tour.md` and `crates/finder/web/src/README.md`: what US9-S9 names (FR-031).
- [ ] T058 [US9] Run the commands of plan.md's record for US9, then the gates.

---

## Phase 10: User Story 10 - The page asks what each socket warms, and helps when the box is silent (Priority: P1)

### Tests first

- [ ] T059 [US10] Create `crates/finder/web/src/test/sockets.test.tsx` with US10-S1, US10-S2, US10-S3, US10-S4,
  US10-S5, US10-S6, US10-S7 and US10-S9 and US10-S8's sentence of the tour; add US10-S8's screens to
  `crates/finder/web/e2e/heaters.spec.ts`. Read plan trap 27.

### Implementation

- [ ] T060 [US10] `crates/finder/web/src/dew.ts` and `crates/finder/web/src/sheets/Dew.tsx`: the question, the row
  `What they warm`, `Try again`, `Forget it`, `Not tonight` and `Use them tonight`, with `unnamed` for the sockets
  still to ask about, each socket's row with the class `warms`, for which US9 made the rule;
  `crates/finder/web/src/api.ts` and `crates/finder/web/src/actions.ts`: their writes (FR-027, FR-028).
- [ ] T061 [US10] `docs/console-tour.md` § Behind the dots (FR-031).
- [ ] T062 [US10] Run the commands of plan.md's record for US10, then the gates.

---

## Phase 11: User Story 11 - The heat is set by hand on the page (Priority: P2)

### Tests first

- [ ] T063 [US11] Create `crates/finder/web/src/test/heat.test.tsx` with US11-S1, US11-S2, US11-S3, US11-S4, US11-S5
  and US11-S6 and US11-S8's sentence of the tour; add US11-S8's screens to `crates/finder/web/e2e/heaters.spec.ts`.
- [ ] T064 [US11] Create `crates/finder/web/e2e/heat.spec.ts` with US11-S7, and in
  `crates/finder/web/playwright.config.ts` its project with a console of its own. Read plan trap 26.

### Implementation

- [ ] T065 [US11] `crates/finder/web/src/dew.ts` and `crates/finder/web/src/sheets/Dew.tsx`: the choice, the levels
  (`levels`) and what was pressed; `crates/finder/web/src/api.ts` and `crates/finder/web/src/actions.ts`: the write
  (FR-029).
- [ ] T066 [US11] `docs/console-tour.md` § Behind the dots: what `By hand` does (FR-031).
- [ ] T067 [US11] Run the commands of plan.md's record for US11, then the gates.

## Dependencies

- US1 and US2 depend on nothing of this spec.
- US3 follows US2, and US4 follows US3.
- US5 follows US2, US6 follows US5, US7 follows US6.
- US8 and US9 follow US7, US10 follows US9, and US11 follows US8 and US10.
