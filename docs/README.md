# Documentation

## Start here

| Page | What it covers |
|---|---|
| [Architecture](architecture.md) | The pieces, where they run, how they talk, what happens on a GoTo or an imaging run, and the Raspberry Pi 5 rig. |
| [Parts lists](parts-list.md) | What to buy for a budget build (GoTo and tracking) or an imaging build, rough prices, and how the parts go together. |
| [Known-good configurations](hardware.md) | The hardware this has run on, what it was shown to do, its limits, and what should work beyond it. |
| [Safety and security](safety-and-security.md) | What stops the mount, what doesn't yet, and what is exposed on the network. |
| [First light](field/2026-11-13-first-light.md) | The field report from the rig's first nights under the sky, 12 to 14 November 2026. |
| [The first Track](field/2026-11-20-driveway-track.md) | The field report from 20 November 2026: Track, the finder's solve rate, and the network and power problems. |
| [The Raspberry Pi 5's first night](field/2026-11-26-raspberry-pi-5-first-night.md) | 26 November 2026: GoTo, Track, the first imaging solve and four live stacks of M42, and an imaging run that never got going. |
| [Planets, pushes and a paired phone](field/2026-11-29-planets-pushes-and-a-paired-phone.md) | 29 November 2026: Saturn by name, a push by hand followed, a paired phone, and the fixes from the 26th re-tested. |
| [The first whole imaging runs](field/2026-12-07-first-whole-imaging-runs.md) | 7 December 2026: two runs from GoTo to a saved stack, a reducer on the finder camera, and a coma corrector that came off again. |
| [The two-hour run](field/2026-12-15-the-two-hour-run.md) | 15 December 2026: M42 for 2 h 20 min on its own clock, four other targets stacked, and Track's wobble after due south. |
| [A crash test and a narrowband night](field/2026-12-19-crash-test-and-a-narrowband-night.md) | 19 December 2026: the scope node killed in the middle of a move, then five targets through a narrowband filter. |
| [A tour of the page](console-tour.md) | The web page, through a night with the camera and a night at the eyepiece: what it shows, what to press, and what it says when something is wrong. |
| [The plate solver](solver.md) | The solver on its own: the command-line example, building pattern databases, and the comparison with cedar. |

## Manuals

| Manual | For |
|---|---|
| [Quick start](guide/quick-start.md) | Running everything on one computer with no hardware: sample frames, then a simulated telescope. |
| [Console manual](guide/console.md) | Running the console for a real night: options, pairing, phones and WSL2, ASTAP for imaging, MCP. |
| [Scope node manual](guide/scope-node.md) | Putting the scope node on a Raspberry Pi: build, config, services, INDI, checks. |
| [First night at the telescope](guide/first-night.md) | The order of checks for a first real night, and what to do when something goes wrong. |

## Reference

These are the detailed references the manuals link into:

- [`crates/finder/README.md`](../crates/finder/README.md): the console. Every API route,
  setting, file format, MCP tool, and imaging behaviour, including the run's states and endings.
- [`crates/scope-node/README.md`](../crates/scope-node/README.md): the scope node. Config,
  the mount link's behaviour and log lines, and the INDI imaging camera.
- [`GLOSSARY.md`](../GLOSSARY.md): the project's terms, such as sync, aim point, sub, stack and
  focus record.
- [`crates/finder/web/src/README.md`](../crates/finder/web/src/README.md): the page. How it is
  put together, its words, and how it should look, by day and in red light.
- [`PRODUCT.md`](../PRODUCT.md): the product brief: who the console is for, what it does and
  what is out of scope.
- [`docs/DESIGN.md`](DESIGN.md): the style for pages made to be read, such as plans, reports
  and explainers: Inter and JetBrains Mono, light only. The design checks use it for anything
  under `docs/`.
- [`docs/adr/`](adr/): decision records. 0001: the console owns pointing and the node drives
  the axes. 0002: imaging cameras through INDI, with frames relayed and stacked on the console.
  0003: the MIT OR Apache-2.0 license, with the vendored references kept as test oracles.
  0004: accessories, such as the dew heaters' box, through INDI's drivers as the scope node's
  own child programs ([the decision](adr/0004-accessory-drivers-run-as-the-nodes-children.md)).
- [`reference-solutions/README.md`](../reference-solutions/README.md): what each vendored
  reference copy is for, and the upstream commit it matches.

## How it is checked

- [`rulebook.md`](rulebook.md): the rules that hold for every change, with the coding
  standards. Every agent that builds or judges a change reads it first.
- [`ENVIRONMENT.md`](../ENVIRONMENT.md): what CI enforces on `main`, and which files define
  "correct".
- [`regression.md`](regression.md): the regression test plan. How to show that the whole system
  works, on the simulated telescope with one command, and on the real one.
- [`coverage.md`](coverage.md): running and reading the coverage reports.
- [`quality.md`](quality.md): the code-quality report and what each figure means.
- [`audit-e2e-parity.md`](audit-e2e-parity.md): the 2026-10-17 audit of the parity gate against
  cedar. It is a historical snapshot.

## Specifications and history

Everything in this section is a record of how the project got here. Where it disagrees with
the pages above, the pages above are current.

- [`specs/`](../specs/): one folder per feature from 012 on. Most hold a spec, a plan and a task
  list, from which the feature was built. Newer specs are a single file with a graph of pieces
  beside it. A spec's `state:` line told the earlier build system whether to build it; it is not
  a record of landing. The commits named after the spec are.
- [`openspec/`](../openspec/): the first-generation specifications. The PRD, the project
  conventions and the capability specs for the solver crates and the first console. Its
  `changes/feat-12` to `feat-16` were converted to `specs/012`–`016` on 2026-10-28.
- [`docs/research/`](research/): research notes behind the designs: mount control, the scope
  node runtime, pointing and tracking, MCP, the imaging camera and the imaging scheduler.
- [`docs/plans/`](plans/): planning notes for groups of specs.
- [`docs/voice/`](voice/): a design for a hands-free voice mode. **Not built.**
