---
description: "Tasks for 099: dew heaters"
---
# Tasks: Dew Heaters

**Prerequisites**: spec.md, plan.md (read § The driver, § Interfaces and § Plan traps before the first edit)

**Rules for every story**

- Write the tests first and see them fail for the reason the task gives.
- Edit no landed test but those in spec.md § Owner approvals, and there only what the approval names. If
  another landed test fails, the code is wrong: stop and say so.
- Expected values are the spec's literals or the hand-written scripts, never read from the code under test.
- Waits come from `tokio::time`, so tests run in paused time. US1-S3 and US4-S9 alone run in real time.
- A finder test is a module of `crates/finder/tests/{console,mcp,cli}`: a new file needs its `mod` line in that
  binary's `main.rs`, in order. Add no file to `crates/finder/tests/support`.
- No code names `QUADOUT`, `ADJOUT`, `POWER_ON_BOOT`, `REBOOT` or `LED`.
- Commit nothing under `crates/finder/web/dist`. No committed text names a host, a network, a place, an
  observer or a machine timing.

## Phase 1: User Story 1 - The scope node keeps the mount's serial port to itself (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/scope-node/tests/mount_port.rs` with US1-S1, US1-S2 and US1-S4 on a pseudo-terminal,
  US1-S3 with a `MountLink` over `Port` and the emulator's relay copied from
  `crates/scope-node/tests/exit_stops_the_mount.rs`, and US1-S5 on the README. Before T002 it does not compile:
  `serial::Port` does not exist.

### Implementation

- [ ] T002 [US1] `crates/scope-node/src/mount/skywatcher/serial.rs`: the lock as `Serial::open`'s last step, and
  `Port` (FR-001). Read plan traps 1 to 4 before and after.
- [ ] T003 [US1] `crates/scope-node/src/main.rs`: `serve` gives `MountLink::start` a `Port` (FR-001).
- [ ] T004 [US1] `crates/scope-node/README.md` § The mount link: US1-S5's sentence, `--probe-mount`, and root (FR-002).
- [ ] T005 [US1] Run the commands of plan.md's record for US1, then the gates.

---

## Phase 2: User Story 2 - The scope node has a dew controller port and a simulated controller (Priority: P1)

### Tests first

- [ ] T006 [US2] Create `crates/scope-node/tests/dew_config.rs` with US2-S1 and US2-S2, running the built program as
  `crates/scope-node/tests/imaging_config.rs` does, and US2-S9 on the two documents.
- [ ] T007 [US2] Create `crates/scope-node/tests/dew_service.rs` with US2-S3, US2-S4, US2-S5, US2-S6, US2-S7 and
  US2-S8 over an in-memory link to a `NodeService` with a `SyntheticDew` whose clone the test keeps.

### Implementation

- [ ] T008 [US2] `crates/scope-link/proto/scope_node/v1/scope_node.proto`: `ScopeNodeDew` and its messages, at the end
  of the file (FR-004).
- [ ] T009 [US2] `crates/scope-node/src/dew/mod.rs`: the port, `DewController`;
  `crates/scope-node/src/dew/synthetic.rs`: the simulated controller; `pub mod dew;` in `crates/scope-node/src/lib.rs`
  (FR-003).
- [ ] T010 [US2] `crates/scope-node/src/dew/service.rs`: the two calls, the range check and the error codes;
  `crates/scope-node/src/service.rs`: `with_dew` and the route behind the token (FR-004).
- [ ] T011 [US2] `crates/scope-node/src/config.rs`: `[dew]` with `adapter`, `heater_a` and `heater_b`, its refusals and
  `printed()`; `crates/scope-node/src/main.rs`: `--check-config` prints it after `[imaging]`, and `serve` attaches the
  controller (FR-005). Read plan trap 6.
- [ ] T012 [US2] `crates/scope-node/README.md`: § The dew controller, before § The health service; `GLOSSARY.md`: the
  three terms under `### Equipment` (FR-006).
- [ ] T013 [US2] Run the commands of plan.md's record for US2, then the gates.

---

## Phase 3: User Story 3 - The scope node reads the Powerbox through INDI (Priority: P1)

### Tests first

- [ ] T014 [US3] Create `crates/scope-node/tests/indi_dew.rs` with US3-S1, US3-S2, US3-S3, US3-S4, US3-S5, US3-S6 and
  US3-S7 over `Scripts` of `crates/scope-node/tests/support/mod.rs`, each script written from plan.md § The driver.
  One helper gives a fresh driver's definitions, one a good poll, and one a controller that has been read. Before T016
  it does not compile.
- [ ] T015 [US3] Add US3-S8 to `crates/scope-node/tests/dew_config.rs`.

### Implementation

- [ ] T016 [US3] `crates/scope-node/src/imaging/indi/mod.rs`: the property store `pub(crate)`, nothing else;
  `crates/scope-node/src/imaging/indi/protocol.rs`: `new_text`; `crates/scope-node/src/dew/indi.rs`: `IndiDew`, steps
  1 to 5 of plan.md § The INDI adapter (FR-007, FR-009, FR-010); `pub mod indi;` in
  `crates/scope-node/src/dew/mod.rs`. Read plan traps 7 to 9 and 12 before and after.
- [ ] T017 [US3] `crates/scope-node/src/config.rs`: `indi` for `adapter`, and `port`, `address` and `device` with
  their refusals; `crates/scope-node/src/main.rs`: `serve` attaches it; the keys in § The dew controller of
  `crates/scope-node/README.md` (FR-012).
- [ ] T018 [US3] Run the commands of plan.md's record for US3, then the gates.

---

## Phase 4: User Story 4 - The scope node sets the Powerbox through INDI (Priority: P1)

### Tests first

- [ ] T019 [US4] Add US4-S1, US4-S2, US4-S3, US4-S4 and US4-S5 to `crates/scope-node/tests/indi_dew.rs`, with its
  helpers, and US4-S6 on the four documents. US3's tests stay as they are.

### Implementation

- [ ] T020 [US4] `crates/scope-node/src/dew/indi.rs`: `change` for `IndiDew`, with the answers and the return to
  Auto-Dew of plan.md § The INDI adapter, in place of US3's fixed answer (FR-008, FR-011). Read plan traps 10 and 11
  before and after.
- [ ] T021 [US4] `docs/guide/scope-node.md`: the `[dew]` table, the service's `ExecStart` and its `dialout` group, how
  to find the port, and that the heaters carry on as they were when INDI or the node restarts;
  `docs/safety-and-security.md`, `docs/hardware.md`, `docs/parts-list.md` and § The dew controller of
  `crates/scope-node/README.md` (FR-013).
- [ ] T022 [US4] Run the commands of plan.md's record for US4, then the gates.

---

## Phase 5: User Story 5 - Status shows the air, the heaters and what is wrong with them (Priority: P1)

### Tests first

- [ ] T023 [US5] Create `crates/finder/tests/console/dew.rs` with US5-S1, US5-S8 and US5-S10, and
  `crates/finder/tests/console/status_dew.rs` with US5-S2, US5-S3, US5-S4, US5-S5, US5-S6 and US5-S7, on a `SimNode`
  with `attach_dew`; add both `mod` lines. The rig of `crates/finder/tests/console/status_parts.rs` is the model.
- [ ] T024 [US5] Create `crates/finder/tests/cli/sim_dew.rs` with US5-S9, and add its `mod` line.
- [ ] T025 [US5] Make the edit of approval 1 in `crates/finder/tests/console/status_docs.rs`.

### Implementation

- [ ] T026 [US5] `crates/finder/src/link.rs`: `DewClient` and `LinkManager::dew()`; `crates/finder/src/dew.rs`: the
  poll, the view (`DewView`), the watch and `GET /api/dew`; `crates/finder/src/api.rs`: the shared `Dew`, its start
  beside `start_health`, and the route (FR-014, FR-016). Read plan traps 13 to 16 before and after.
- [ ] T027 [US5] `crates/finder/src/status.rs`: `DewFacts` and the group before MCP (FR-015).
- [ ] T028 [US5] `crates/simulator/src/node.rs`: `attach_dew`; `crates/finder/src/simulate.rs`,
  `crates/finder/src/api.rs` and `crates/finder/src/main.rs`: `with_simulated_dew` and `--sim-dew` (FR-017).
  `Cargo.toml` stays as it is.
- [ ] T029 [US5] `crates/finder/README.md`: the two status lines, the sentence of the group, the API row and the flag;
  `docs/guide/console.md`: the flag; the route in `crates/finder/src/lib.rs`; the new
  group in the lists of `docs/console-tour.md:50-51` and `DESIGN.md:414` (FR-015, FR-018).
- [ ] T030 [US5] Run the commands of plan.md's record for US5, then the gates.

---

## Phase 6: User Story 6 - The heaters are set over the API and MCP (Priority: P2)

### Tests first

- [ ] T031 [US6] Create `crates/finder/tests/console/dew_set.rs` with US6-S1, US6-S2, US6-S3, US6-S4, US6-S5 and
  US6-S6, reading the controller through the test's own clone, and `crates/finder/tests/mcp/dew.rs` with US6-S7 and
  the guide's row of US6-S8; add both `mod` lines.
- [ ] T032 [US6] Make the edits of approvals 2 and 3 in `crates/finder/tests/mcp/imaging_plan.rs` and
  `crates/finder/tests/motion/imaging_plan_kept.rs`.

### Implementation

- [ ] T033 [US6] `crates/finder/src/dew.rs`: `DewEdit`, `set` and `PUT /api/dew` (FR-019).
- [ ] T034 [US6] `crates/finder/src/mcp/tools.rs`: `get_dew_heaters` and `set_dew_heaters` (FR-020).
- [ ] T035 [US6] 56 tools in `README.md`, `docs/architecture.md`, `docs/guide/quick-start.md` and
  `docs/guide/console.md`, with the guide's seventh group; the route and the tools in `crates/finder/README.md` and
  `crates/finder/src/lib.rs` (FR-019, FR-020).
- [ ] T036 [US6] Run the commands of plan.md's record for US6, then the gates.

---

## Phase 7: User Story 7 - The Tools page has the dew heaters (Priority: P3)

### Tests first

- [ ] T037 [US7] Create `crates/finder/web/src/components/DewBlock.test.tsx` with US7-S1, US7-S2, US7-S3, US7-S4,
  US7-S5 and US7-S6 and US7-S8.
- [ ] T038 [US7] Create `crates/finder/web/e2e/tools-dew.spec.ts` with US7-S7, and add `--sim-dew` and the file's name
  to `crates/finder/web/playwright.config.ts` (plan trap 18).

### Implementation

- [ ] T039 [US7] `crates/finder/web/src/api.ts`: the view and the two calls; `crates/finder/web/src/useDew.ts`;
  `crates/finder/web/src/components/DewBlock.tsx`; the block in `crates/finder/web/src/components/ToolsPage.tsx` before
  Testing (FR-021). Read plan traps 17 and 20.
- [ ] T040 [US7] `DESIGN.md`: `### Dew heaters block — built`; `docs/console-tour.md` § Tools: four blocks and the new
  one; `docs/guide/first-night.md`: look at the heaters before the first run and before the flats (FR-021).
- [ ] T041 [US7] Run the commands of plan.md's record for US7, then the gates.

## Dependencies

- US1 and US2 start at once. US3 and US5 follow US2, side by side. US4 follows US3. US6 follows US5. US7 follows US5
  and US6.
