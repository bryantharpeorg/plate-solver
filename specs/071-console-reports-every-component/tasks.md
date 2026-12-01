---
description: "Task list for 071-console-reports-every-component: The Console Reports Every Component"
---

# Tasks: The Console Reports Every Component

**Prerequisites** (plan.md § Prerequisites, each with its evidence there):
- every spec in `depends_on_landed` has landed on `main`: met, at cff604b0;
- `main` is still as read: met, re-anchored on cff604b0 (065 and 068 landed) on 2026-12-01;
- review round 1 folded: met, and the probe from this text built on it;
- a probe from this text folded: met, round 1 (tip a6091f4e) folded, its new cases
  committed on `probe/071-r1` (ccf38042 to c780f619);
- the owner decisions in spec.md are settled: met, every recommendation taken at the
  flip on 2026-11-30;
- the landing order with 062 stage 2 agreed: met (071 first); 065 and 068
  landed and the trio is re-anchored on them; if 067 lands first, it re-anchors again;
- no operator-staged file is needed: met.

**Rules for every story:**
- Never edit an existing test, golden, fixture, `scripts/ci/`, `.github/`, `deny.toml`,
  `CODEOWNERS`, `ergane.yaml`, `Cargo.toml`, `Cargo.lock` or `.specify/`. If an existing
  test fails, stop and escalate with its exact output. A test file an earlier story of
  this spec created is an existing test. The exceptions: each story's `mod` lines in
  `crates/finder/tests/console/main.rs` or `crates/finder/tests/mcp/main.rs`, each in
  its alphabetical place.
- Write only the files your story's tasks name; they are its `writes` in plan.md
  § Refinement Record. A story that needs another file escalates.
- `crates/finder/src/session.rs`, `crates/finder/web/`, `crates/scope-node/src/imaging/`,
  `crates/simulator`, `proto/`, the plate solver's crates and the databases are never
  touched, and nothing is added under `crates/finder/tests/support/`.
- Copy the words of spec.md's FRs and scenarios exactly, and plan.md § Interfaces'
  lines that a test reads. The README sections' other lines may be worded better
  without changing what they say; each program the scope-node README names keeps its
  licence beside it. Say "finder camera", never "finder" alone, and "scope node", never
  "the Pi", in every message, word and doc line.
- No row, word, log line or doc line names a network, an address, a host or a token, and
  no row repeats an error's text (FR-006).
- No test downloads anything, runs a real `vcgencmd`, `timedatectl`, `pinctrl`,
  `i2cget` or INDI server, or writes outside `CARGO_TARGET_TMPDIR`. Run no tool the
  gates don't run, and do not set `CARGO_TARGET_DIR`.
- Add a field or constant only with the row or reading that reads it (plan.md § Plan
  traps 11).
- The results said here before each story's implementation are those of round 1 of the
  probe from this text (plan.md § What was run and what was read), which ran them.

## Phase 1: User Story 1 - The scope node answers its health (Priority: P1)

### Tests first

- [ ] T001 [US1] Create `crates/scope-node/tests/health.rs` with US1-S1 and US1-S2 under
  `#[tokio::test(start_paused = true)]`, as spec.md § User Scenarios defines the node rig
  and the fake host. Before T002 the binary does not build (no `scope_node::health`;
  run in probe round 1).

### Implementation

- [ ] T002 [US1] Append `ScopeNodeHealth`, `HealthRequest`, `HealthReply` and
  `IndiHealth` to `crates/scope-link/proto/scope_node/v1/scope_node.proto` as plan.md
  § Interfaces (FR-001).
- [ ] T003 [US1] Create `crates/scope-node/src/health.rs` with `READ_LIMIT`,
  `BOOT_WINDOW`, `HostReading`, `IndiReading`, `IndiServer`, `HostFuture`, `Host` and
  `HealthService` (FR-002), add `pub mod health;` to `crates/scope-node/src/lib.rs`, and
  keep a `HealthService` in `NodeService`'s runtime with `with_host`, its server added to
  `routes()` after the imaging service behind the token interceptor, in
  `crates/scope-node/src/service.rs`.
- [ ] T004 [US1] Run `cargo nextest run -p scope-node --locked -E 'binary(health)'`
  (passes on the probe), then both gates.

## Phase 2: User Story 2 - The scope node reads its computer on Linux (Priority: P1)

### Tests first

- [ ] T005 [US2] Create `crates/scope-node/tests/health_linux.rs` with US2-S1 and US2-S3
  under `#[test]` and US2-S2 under `#[tokio::test]`, its programs, thermal file and data
  folder in a scratch folder under `CARGO_TARGET_TMPDIR` and its INDI servers in the
  test. Before T006 it does not build (no `LinuxHost` or parsers; run in probe round 1).

### Implementation

- [ ] T006 [US2] Add `LinuxHost` (`new`, `for_config`, its `Host` reading), the five
  parsers and `devices` to `crates/scope-node/src/health.rs` (FR-003, FR-004), and
  attach `LinuxHost::for_config(config)` in `serve` in `crates/scope-node/src/main.rs`.
- [ ] T007 [US2] Run `cargo nextest run -p scope-node --locked -E 'binary(health_linux)'`,
  US1's tests passing unchanged (passes on the probe), then both gates.

## Phase 3: User Story 3 - The status reads the scope node and the finder camera (Priority: P1)

### Tests first

- [ ] T008 [US3] Create `crates/finder/tests/console/status.rs` (US3-S1, US3-S2, under
  `#[tokio::test(start_paused = true)]`) and `crates/finder/tests/console/status_rules.rs`
  (US3-S3 under `#[test]`; every `Facts` built with `..Default::default()`, the node
  helper and the finder camera test with `#[allow(clippy::needless_update)]`, plan.md
  § Plan traps 4), and add
  `mod status;` and `mod status_rules;` to `crates/finder/tests/console/main.rs`. Before
  T009 they do not build (no `finder::status`; run in probe round 1).

### Implementation

- [ ] T009 [US3] Create `crates/finder/src/status.rs` with `State`, `Row`, `Group`,
  `StatusView` (`state`, `groups`, `row`), `NodeFacts` (`paired`, `connected`),
  `FinderFacts`, `Facts`, `judge`, an empty `Board`, `read(state)` and `routes`, and the
  scope node's and finder camera's rows of FR-005 to FR-007; add `pub mod status;` and
  its doc line to `crates/finder/src/lib.rs`; add the `status` field, `status_board` and
  the `routes.merge` line to `crates/finder/src/api.rs`; `read(state)` takes the board
  through `state.status_board()`, which US4 reads for its start (plan.md § Interfaces,
  § Plan traps 11).
- [ ] T010 [US3] Run `cargo nextest run -p finder --locked -E 'test(/status/)'` (passes
  on the probe), then both gates.

## Phase 4: User Story 4 - The site, MCP, the console and the counts (Priority: P1)

### Tests first

- [ ] T011 [US4] Create `crates/finder/tests/console/status_counts.rs` (US4-S1 under
  `#[tokio::test(start_paused = true)]`, US4-S2 under `#[test]`, its node helper with
  `#[allow(clippy::needless_update)]`, plan.md § Plan traps 4) and
  `crates/finder/tests/mcp/status.rs` (US4-S3), and add `mod status_counts;` to
  `crates/finder/tests/console/main.rs` and `mod status;` to
  `crates/finder/tests/mcp/main.rs`. Before T012 they do not build (no `McpFacts`; read,
  not run).

### Implementation

- [ ] T012 [US4] Add to `crates/finder/src/status.rs` the view's `summary` and counts,
  `McpFacts`, `Facts::site`, `mcp`, `console_uptime_s` and `build`, `build()`, the
  board's start and MCP's last call and refusal with `note_mcp_call` and
  `note_mcp_refusal`, and the site's, MCP's and console's rows (FR-008); in
  `crates/finder/src/mcp/door.rs`, note a refusal before each of the door's three
  refusals (its two 403s and `admits_mcp`'s; not the 413) and a tool call after
  `admits_mcp`, changing no answer (plan.md § MCP's door and tool).
- [ ] T013 [US4] Run `cargo nextest run -p finder --locked -E 'test(/status/)'`, US3's
  tests passing unchanged (passes on the probe), then both gates.

## Phase 5: User Story 5 - The scope node's own readings reach the status (Priority: P1)

### Tests first

- [ ] T014 [US5] Create `crates/finder/tests/console/status_node.rs` with US5-S1 and
  US5-S2 under `#[tokio::test(start_paused = true)]` and US5-S3, US5-S4 and US5-S5 under
  `#[test]`, the fake host attached to the simulated node's service with `with_host`;
  add `mod status_node;` to `crates/finder/tests/console/main.rs`. Before T015 it does
  not build (no `NodeFacts::health`; run in probe round 1).

### Implementation

- [ ] T015 [US5] Add `HealthClient` and `LinkManager::health` to
  `crates/finder/src/link.rs` (plan.md § Interfaces), and to
  `crates/finder/src/status.rs` `HEALTH_EVERY`, `HEALTH_FRESH`, `NodeFacts::health`, the
  board's reply and poll, and the uptime, power, power source, temperature, clock and
  INDI server rows of FR-009 to FR-012.
- [ ] T016 [US5] Run `cargo nextest run -p finder --locked -E 'test(status_node)'`, US3's
  and US4's tests passing unchanged (passes on the probe), then both gates.

## Phase 6: User Story 6 - The star database, the imaging camera and the mount (Priority: P2)

### Tests first

- [ ] T017 [US6] Create `crates/finder/tests/console/status_parts.rs` with US6-S1 under
  `#[tokio::test(start_paused = true)]` (its rig, `row` and `until` `pub(crate)`, the rig
  answering `(Rig, Arc<SimNode>)`, its node beside it, plan.md § Plan traps 12) and
  US6-S2 and US6-S3 under `#[test]`
  (the imaging camera's test with `#[allow(clippy::needless_update)]`); add
  `mod status_parts;` to `crates/finder/tests/console/main.rs`. Before T018 it does not
  build (no `ImagingFacts` or `MountFacts`; run in probe round 1).

### Implementation

- [ ] T018 [US6] Add to `crates/finder/src/status.rs` `ImagingFacts` (its state, model,
  temperature and cooler), `MountFacts`, `Facts::field`, `imaging` and `mount`, and the
  star database, imaging camera and mount rows of FR-013 to FR-015.
- [ ] T019 [US6] Run `cargo nextest run -p finder --locked -E 'test(status_parts)'`, every
  earlier story's tests passing unchanged (passes on the probe), then both gates.

## Phase 7: User Story 7 - The imaging solver and the storage (Priority: P2)

### Tests first

- [ ] T020 [US7] Create `crates/finder/tests/console/status_imaging.rs` with US7-S1 and
  US7-S2 under `#[tokio::test(start_paused = true)]` (ASTAP's files in a
  `crate::support::Scratch` folder, US6's rig through `crate::status_parts`) and US7-S3
  under `#[test]`; add `mod status_imaging;` to `crates/finder/tests/console/main.rs`.
  Before T021 it does not build (no `ImagingFacts::frame_bytes` or `exposure_s`; the
  test calls no `check`; run in probe round 1).

### Implementation

- [ ] T021 [US7] Add `ImagingSolver::check` and `SolverCheck` to
  `crates/finder/src/imaging/solver.rs`, ASTAP's `check` to
  `crates/finder/src/imaging/astap.rs`, and to `crates/finder/src/status.rs`
  `ImagingFacts::frame_bytes` and `exposure_s`, `SolverFacts`, `Facts::solver`, the
  check run in `spawn_blocking` and awaited first in `read`, before the session's
  snapshot (plan.md § Interfaces), and the imaging solver and storage rows of FR-016
  and FR-017.
- [ ] T022 [US7] Run `cargo nextest run -p finder --locked -E 'test(status_imaging)'`,
  every earlier story's tests passing unchanged (passes on the probe), then both gates.

## Phase 8: User Story 8 - The viewer's own measures and the MCP tool (Priority: P2)

### Tests first

- [ ] T023 [US8] Create `crates/finder/tests/console/status_viewer.rs` (US8-S1 under
  `#[tokio::test(start_paused = true)]`, reading the simulator's clock for each
  request; US8-S2 under `#[test]`) and `crates/finder/tests/mcp/status_tool.rs`
  (US8-S3); add `mod status_viewer;` to `crates/finder/tests/console/main.rs` and
  `mod status_tool;` to `crates/finder/tests/mcp/main.rs`. Before T024 the console's
  `status_viewer.rs` does not build (no `Viewer`), and `status_tool.rs`, which names
  nothing new, builds and fails: `get_status` is no tool yet, so its call answers no
  `structuredContent` and the comparison with the route fails (run in probe round 1's
  fold).

### Implementation

- [ ] T024 [US8] Add to `crates/finder/src/status.rs` `Viewer`, `Facts::viewer` and
  `console_time`, the device's row, the clock row's device words, `read(state, viewer)`
  and the query of FR-018; add `get_status` to `crates/finder/src/mcp/tools.rs` between
  `get_link` and `get_imaging_camera` (FR-019).
- [ ] T025 [US8] Run `cargo nextest run -p finder --locked -E 'test(status_viewer) |
  test(status_tool)'`, every earlier story's tests passing unchanged (passes on the
  probe), then both gates.

## Phase 9: User Story 9 - The READMEs, the glossary and the public docs say what the status reads (Priority: P3)

### Tests first

- [ ] T026 [US9] Create `crates/finder/tests/console/status_docs.rs` with US9-S1 and
  US9-S2 under `#[test]`, reading the files from `CARGO_MANIFEST_DIR`; add
  `mod status_docs;` to `crates/finder/tests/console/main.rs`. Before T027 both tests
  build and fail (no `## Status`; no `get_status` row in `docs/guide/console.md`; run
  in probe round 1).

### Implementation

- [ ] T027 [US9] Insert plan.md § Interfaces' section, row and paragraph into
  `crates/finder/README.md`, its section at the end of `crates/scope-node/README.md`,
  its entries into `GLOSSARY.md`, and its edits to `README.md`, `docs/architecture.md`,
  `docs/guide/quick-start.md` and `docs/guide/console.md` (FR-020 to FR-022), each count
  one more than the story's base says.
- [ ] T028 [US9] Run `cargo nextest run -p finder --locked -E 'test(status_docs)'` and
  the README tests of plan.md § Shapes that existing tests pin (passes on the probe),
  then both gates.

## Dependencies

US1 and US3 write separate crates and run side by side. US2 merges after US1
(`depends_on_merged`); US4 after US3; US5 after US1 and US4; US6 after US5; US7 after
US6; US8 after US7; and US9 after US2 and US8.
