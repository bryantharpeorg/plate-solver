# Implementation Plan: The Cameras Come Back by Themselves

**Branch**: `105-the-cameras-come-back-by-themselves` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

The scope node watches when each INDI camera was last heard. When none is, it ends the driver program, and the INDI server starts it again. The health answer carries that to the console, whose status, page and list go by it.

## Technical Context

- Rust in `crates/scope-node`, `crates/scope-link` and `crates/finder`, and the page.
- `rustix`, which the node has already, gets its feature `process` for the signal. `Cargo.lock` stays as it is.
- The proto gets new optional fields only, so old and new sides go on talking.

## Constitution Check

| Principle | How this plan keeps it |
|---|---|
| I. Correct as cedar | No solver, golden or tolerance is touched. |
| II. Never weaken a gate | No gate, golden or tolerance changes. Landed tests change only as spec.md § Owner approvals lists. |
| III. Tests first, independent expectations | The watch is a plain state machine that is told the time, so its tests expect literal seconds. US1-S10 ends a real program that the test started itself. |
| IV. Critical paths are read twice | Ending a program is the one dangerous step. It is one function behind a trait, it takes the exact name and the node's own user, and US1-S10 shows what it leaves alone. |
| V. Proven open source first | Nothing is added: no crate, package or program. |

## Interfaces

### `crates/scope-node/src/driver_watch.rs`, new (US1)

- `DriverWatch`: shared by the cameras' adapters. `heard(camera)`, `unanswered(camera)`, and `state() -> Option<Restart>` with `Restart { gave_up: bool, tries: u32 }`. One task looks once a second.
- `trait EndProgram { fn end(&self, name: &str) -> usize; }`, with one implementation for Linux: over `/proc`, the owner of the process is the node's user and the base name of the first word of its `cmdline` is `name`; then SIGKILL.

### `crates/scope-node/src/imaging/indi/mod.rs` (US1, US3)

`IndiCamera::watched(DriverWatch)`. `element()` for the camera's own device calls `heard`. The three places that give up on an answer call `unanswered`: `deadline_fired`, `exposure_tick`, and a connection whose device doesn't show although the server took it.
US3 notes `CCD_CONTROLS.AntiDewHeater` at each report, holds the note from the first unanswered question on, and sends it in the connection's settings step after a try of the node's own.

### `crates/scope-link/proto/scope_node/v1/scope_node.proto` (US2)

`IndiHealth` gets `optional DriverRestart restart = 4;` with `message DriverRestart { bool gave_up = 1; uint32 tries = 2; }`.

### `crates/finder/src/status.rs` (US2) and the page

The row `indi` takes the two texts of the spec before its other cases. `Board` answers the latest `DriverRestart` while the health answer is fresh. `web/src/gear.ts` tells the two texts apart as it does for the mount.

### `crates/finder/src/imaging/plan.rs` and `plan/console.rs` (US4)

`PlanSteps::driver(&self) -> Driver`, one of `Well`, `Restarting` and `GaveUp`, `Well` by default. While `Restarting`, a run that fails is taken like one the plan broke off itself, and nothing is started. `GaveUp` stops the run and calls `finish("no_cameras", …)`.

## What was read and what was run

- Read: the node's INDI adapter, config, health service and `main.rs`, `indi_restart.rs` of 097, the guide's service files, the console's status rows and the list's pause and end.
- Read outside: the INDI server's manual describes `-r`, a number of restarts for each driver. The copies found don't agree on the default.
- Nothing was run. INDI isn't on the machine this was written on.

## Plan traps

1. After a lost connection the adapter dials again, the server answers, and the hung driver's device doesn't show. That reads "has no device" today. It has to count as unanswered, or the watch never sees 120 s.
2. The two adapters each have a connection of their own to one server. What one hears about the other's device must not count as heard.
3. The server passes on what it remembers of a device? If so, that is not the driver's answer. Look at it on the bench.
4. The INDI server's own number of restarts can be used up over a long run. It then goes on without the driver or ends. The third try finds no program, and the node gives up, which is reported.
5. The finder camera's adapter ends the node's start when its camera doesn't answer. After a hang the node keeps running, so that doesn't come up; a node that starts during a hang goes on failing to start, as today.
6. Health is asked for every 10 s and is fresh for 30 s. With no fresh answer `driver()` is `Well`: the link's own rules hold then.

## Risks

- A driver that is well but slow would be ended for nothing. 120 s without a word from any camera is far beyond any answer seen, and photos longer than that count from their own end.
- A stack in progress loses the photos of those minutes. It goes on on the same reference photo.

## Prerequisites before this spec is flipped to `ready`

- On the bench or at the telescope's computer, with the owner's word: end the driver with SIGKILL while both cameras run. Does the server start it again, how often, and are both cameras back? If it doesn't, the service file in the guide gets a restart number, or the node has to be allowed to restart the service, which is another decision.
- On the same occasion: stop the driver with SIGSTOP, which is the nearest thing to that hang, and see which words the node writes.
- The owner marks it ready. Decisions 1 and 2 were answered on 2026-12-30.
- 108 has landed: both change how a list takes a failed run.
- After it is built, the owner's own configuration needs the table `[camera_driver]`. Without it nothing changes.

## Refinement Record

Drafted on 2026-12-30 against `main` at 388e6534. US2 and US3 follow US1, US4 follows US2.

```yaml
version: 1
reviewed_revision: 388e65340f0cddb7fc845768294eab600ec43407
stories:
  US1:
    tests:
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'the program is ended once, 120 s after the first unanswered question'
      decision: spec.md:US1-S1
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'both cameras give photos again with their settings'
      decision: spec.md:US1-S2
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'three tries 60 s apart, then none for an hour'
      decision: spec.md:US1-S3
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'after 10 good minutes a new hang gets three tries'
      decision: spec.md:US1-S4
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'one silent camera beside a good one ends nothing'
      decision: spec.md:US1-S5
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'a photo of 300 s ends nothing'
      decision: spec.md:US1-S6
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'a server that is not there ends nothing'
      decision: spec.md:US1-S7
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'without the table nothing is ended'
      decision: spec.md:US1-S8
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'five bad tables are refused by name'
      decision: spec.md:US1-S9
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'only the program of that very name is gone'
      decision: spec.md:US1-S10
    - path: crates/scope-node/tests/driver_watch.rs
      status: new
      disposition: add
      assertion: 'the journal has the two lines'
      decision: spec.md:US1-S11
    preserved_behavior:
    - 'everything without the table'
    - 'what a camera''s callers are answered, and when'
    - '097 on settings'
    checks:
      development:
      - cargo nextest run -p scope-node
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/scope-node/src/driver_watch.rs
    - crates/scope-node/src/lib.rs
    - crates/scope-node/src/main.rs
    - crates/scope-node/src/config.rs
    - crates/scope-node/src/imaging/indi/mod.rs
    - crates/scope-node/Cargo.toml
    - crates/scope-node/README.md
    - docs/guide/scope-node.md
    - crates/scope-node/tests/driver_watch.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/scope-node/src/lib.rs
      other_spec: 099-dew-heaters
      other_story: US2
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US2 changed it
    - path: crates/scope-node/src/main.rs
      other_spec: 099-dew-heaters
      other_story: US2
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US2 changed it
    - path: crates/scope-node/src/config.rs
      other_spec: 045-node-runs-finder-over-indi
      other_story: US2
      disposition: merge_order
      reason: 105 depends_on_landed 045, whose US2 changed it
    - path: crates/scope-node/src/imaging/indi/mod.rs
      other_spec: 099-dew-heaters
      other_story: US3
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US3 changed it
    - path: crates/scope-node/Cargo.toml
      other_spec: 044-node-stops-mount-before-exit
      other_story: US2
      disposition: merge_order
      reason: 105 depends_on_landed 044, whose US2 changed it
    - path: crates/scope-node/README.md
      other_spec: 099-dew-heaters
      other_story: US4
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US4 changed it
    - path: docs/guide/scope-node.md
      other_spec: 099-dew-heaters
      other_story: US4
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US4 changed it
    open_questions: []
  US2:
    tests:
    - path: crates/scope-node/tests/driver_watch_health.rs
      status: new
      disposition: add
      assertion: 'health carries restarting with 1 and gave up with 3, else nothing'
      decision: spec.md:US2-S1
    - path: crates/finder/tests/console/status_driver.rs
      status: new
      disposition: add
      assertion: 'the row needs a look and has the words with try 1 of 3'
      decision: spec.md:US2-S2
    - path: crates/finder/tests/console/status_driver.rs
      status: new
      disposition: add
      assertion: 'the row is down with the words for three tries'
      decision: spec.md:US2-S3
    - path: crates/finder/web/src/test/driver.test.tsx
      status: new
      disposition: add
      assertion: 'the page says that they are being started again'
      decision: spec.md:US2-S4
    - path: crates/finder/web/src/test/driver.test.tsx
      status: new
      disposition: add
      assertion: 'the page says that they do not answer, and what to do'
      decision: spec.md:US2-S5
    - path: crates/finder/tests/console/status_driver.rs
      status: new
      disposition: add
      assertion: 'an answer without the field reads as today'
      decision: spec.md:US2-S6
    preserved_behavior:
    - 'the row''s other texts'
    - 'an older node or console'
    checks:
      development:
      - cargo nextest run -p scope-node
      - cargo nextest run -p finder --test console status
      - npm --prefix crates/finder/web test
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/scope-link/proto/scope_node/v1/scope_node.proto
    - crates/scope-node/src/health.rs
    - crates/scope-node/src/main.rs
    - crates/finder/src/status.rs
    - crates/finder/web/src/gear.ts
    - crates/finder/README.md
    - crates/scope-node/README.md
    - crates/scope-node/tests/driver_watch_health.rs
    - crates/finder/tests/console/status_driver.rs
    - crates/finder/tests/console/main.rs
    - crates/finder/web/src/test/driver.test.tsx
    no_write_reason: ''
    shared_writes:
    - path: crates/scope-link/proto/scope_node/v1/scope_node.proto
      other_spec: 099-dew-heaters
      other_story: US2
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US2 changed it
    - path: crates/scope-node/src/health.rs
      other_spec: 071-console-reports-every-component
      other_story: US2
      disposition: merge_order
      reason: 105 depends_on_landed 071, whose US2 changed it
    - path: crates/scope-node/src/main.rs
      other_spec: 099-dew-heaters
      other_story: US2
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US2 changed it
    - path: crates/finder/src/status.rs
      other_spec: 099-dew-heaters
      other_story: US6
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US6 changed it
    - path: crates/finder/web/src/gear.ts
      other_spec: 099-dew-heaters
      other_story: US9
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US9 changed it
    - path: crates/finder/README.md
      other_spec: 103-focusing-follows-the-sky
      other_story: US2
      disposition: merge_order
      reason: 105 depends_on_landed 103, whose US2 changed it
    - path: crates/finder/README.md
      other_spec: 108-a-list-loses-less-to-a-failure
      other_story: US3
      disposition: merge_order
      reason: 105 depends_on_landed 108, whose US3 changes it
    - path: crates/scope-node/README.md
      other_spec: 099-dew-heaters
      other_story: US4
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US4 changed it
    - path: crates/finder/tests/console/main.rs
      other_spec: 099-dew-heaters
      other_story: US8
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US8 changed it
    open_questions: []
  US3:
    tests:
    - path: crates/scope-node/tests/driver_heater.rs
      status: new
      disposition: add
      assertion: 'a heater last heard at 1 is sent once before the camera is ready'
      decision: spec.md:US3-S1
    - path: crates/scope-node/tests/driver_heater.rs
      status: new
      disposition: add
      assertion: 'at 0 or without the control nothing is sent'
      decision: spec.md:US3-S2
    - path: crates/scope-node/tests/driver_heater.rs
      status: new
      disposition: add
      assertion: 'neutral counts before it'
      decision: spec.md:US3-S3
    - path: crates/scope-node/tests/driver_heater.rs
      status: new
      disposition: add
      assertion: 'a driver that ended by itself gets nothing'
      decision: spec.md:US3-S4
    preserved_behavior:
    - 'neutral and 097''s settings, and their order'
    checks:
      development:
      - cargo nextest run -p scope-node
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/scope-node/src/imaging/indi/mod.rs
    - crates/scope-node/README.md
    - crates/scope-node/tests/driver_heater.rs
    no_write_reason: ''
    shared_writes:
    - path: crates/scope-node/src/imaging/indi/mod.rs
      other_spec: 099-dew-heaters
      other_story: US3
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US3 changed it
    - path: crates/scope-node/README.md
      other_spec: 099-dew-heaters
      other_story: US4
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US4 changed it
    open_questions: []
  US4:
    tests:
    - path: crates/finder/tests/console/imaging_plan_driver.rs
      status: new
      disposition: add
      assertion: 'a run that fails meanwhile is not counted and nothing starts'
      decision: spec.md:US4-S1
    - path: crates/finder/tests/console/imaging_plan_driver.rs
      status: new
      disposition: add
      assertion: 'M42 goes on within 15 s, before any other'
      decision: spec.md:US4-S2
    - path: crates/finder/tests/console/imaging_plan_driver.rs
      status: new
      disposition: add
      assertion: 'the view waits with the words'
      decision: spec.md:US4-S3
    - path: crates/finder/tests/console/imaging_plan_driver.rs
      status: new
      disposition: add
      assertion: 'a run that goes on is not touched'
      decision: spec.md:US4-S4
    - path: crates/finder/tests/console/imaging_plan_driver.rs
      status: new
      disposition: add
      assertion: 'given up, the list ends with no_cameras and is put away'
      decision: spec.md:US4-S5
    - path: crates/finder/tests/console/imaging_plan_driver.rs
      status: new
      disposition: add
      assertion: 'with Leave it the telescope is not moved'
      decision: spec.md:US4-S6
    - path: crates/finder/web/src/test/driver.test.tsx
      status: new
      disposition: add
      assertion: 'the page says why the night ended'
      decision: spec.md:US4-S7
    - path: crates/finder/web/src/test/driver.test.tsx
      status: new
      disposition: add
      assertion: 'the page says that it waits for the cameras'
      decision: spec.md:US4-S10
    - path: crates/finder/tests/console/imaging_plan_driver.rs
      status: new
      disposition: add
      assertion: 'without a report two failures pause the list'
      decision: spec.md:US4-S8
    - path: crates/finder/tests/console/imaging_plan_driver.rs
      status: new
      disposition: add
      assertion: 'a paused list ends too'
      decision: spec.md:US4-S9
    preserved_behavior:
    - 'the pause when nothing is reported'
    - 'the end steps and the rest choice'
    checks:
      development:
      - cargo nextest run -p finder --test console imaging_plan
      - cargo nextest run -p finder --test motion imaging_plan
      - npm --prefix crates/finder/web test
      handoff: declared_gates
      independent: declared_pipeline
      release:
      - 'release owner: the repository owner, through the merge queue''s ci.yml jobs'
    writes:
    - crates/finder/src/imaging/plan.rs
    - crates/finder/src/imaging/plan/console.rs
    - crates/finder/src/imaging/plan/script.rs
    - crates/finder/web/src/guide.ts
    - crates/finder/web/src/alone.ts
    - crates/finder/README.md
    - crates/finder/tests/console/imaging_plan_driver.rs
    - crates/finder/tests/console/main.rs
    - crates/finder/web/src/test/driver.test.tsx
    no_write_reason: ''
    shared_writes:
    - path: crates/finder/src/imaging/plan.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US8
      disposition: merge_order
      reason: 105 depends_on_landed 101, whose US8 changed it
    - path: crates/finder/src/imaging/plan.rs
      other_spec: 108-a-list-loses-less-to-a-failure
      other_story: US3
      disposition: merge_order
      reason: 105 depends_on_landed 108, whose US3 changes it
    - path: crates/finder/src/imaging/plan/console.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US8
      disposition: merge_order
      reason: 105 depends_on_landed 101, whose US8 changed it
    - path: crates/finder/src/imaging/plan/script.rs
      other_spec: 101-a-mosaic-lines-up-with-the-camera
      other_story: US4
      disposition: merge_order
      reason: 105 depends_on_landed 101, whose US4 changed it
    - path: crates/finder/web/src/guide.ts
      other_spec: 103-focusing-follows-the-sky
      other_story: US3
      disposition: merge_order
      reason: 105 depends_on_landed 103, whose US3 changed it
    - path: crates/finder/README.md
      other_spec: 103-focusing-follows-the-sky
      other_story: US2
      disposition: merge_order
      reason: 105 depends_on_landed 103, whose US2 changed it
    - path: crates/finder/README.md
      other_spec: 108-a-list-loses-less-to-a-failure
      other_story: US3
      disposition: merge_order
      reason: 105 depends_on_landed 108, whose US3 changes it
    - path: crates/finder/tests/console/main.rs
      other_spec: 099-dew-heaters
      other_story: US8
      disposition: merge_order
      reason: 105 depends_on_landed 099, whose US8 changed it
    open_questions: []
```
