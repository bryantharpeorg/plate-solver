# plate-solver

[![ci](https://github.com/bryantharpeorg/plate-solver/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/bryantharpeorg/plate-solver/actions/workflows/ci.yml)

A home-built electronic finder, GoTo and imaging controller for an alt-az GoTo telescope, built
around a fast star-field plate solver written in Rust.

A small finder camera rides on the telescope and takes a frame every second or so. Each frame
is plate-solved to where the telescope is really pointing, with no star alignment and no prior
hint, as fast as the frames arrive. Everything else follows from that. The system:

- tells you which way to push the telescope;
- drives the mount to a target and corrects until it is there;
- tracks the target;
- runs an imaging camera at the focuser: focus, darks and flats, a live stack that follows the
  field's rotation, and imaging runs that go from a chosen target to a saved stack by
  themselves.

You use it from a web page on a phone or laptop, or an AI assistant uses it
[over MCP](#use-it-with-an-ai-assistant).

<p align="center">
  <img src="docs/images/m42-2026-12.jpg" alt="The Orion Nebula, M42: pink and grey nebulosity around the Trapezium stars, with dark dust lanes" width="92%">
</p>

*The Orion Nebula from a driveway in town, 15 and 19 December 2026: 1,040 five-second photos
(subs) for colour and 366 of 12.5 s through a narrowband filter, 2 h 43 min in all. The console
took, solved and saved the subs. The picture was finished afterwards in Siril and GraXpert.*

<p align="center">
  <img src="docs/images/page-tonights-list-laptop.png" alt="The page on a laptop in its light colours, with a night planned: M42, the Heart Nebula and M81, each with its hours, beside the star chart of M42 and a graph of how high each stands through the night" width="68%">
  <img src="docs/images/page-photographing-red-phone.png" alt="The page on a phone in red light, photographing M33: the time left, the number of photos and the minutes of light" width="22%">
</p>

*The page on the simulator. Left, a night with three targets, planned on a laptop; right, a
photograph under way, on a phone in red light. [The tour](docs/console-tour.md) has the rest.*

I use it on a 16-inch Dobsonian in a driveway in town, and it has taken that telescope from
"which way do I push?" in November to imaging runs through the night in December
([field notes](#field-notes)). It is one person's rig, not a product, and this page tries to be
plain about what works, what has only run on the simulator, and what went wrong.

Its plate solver re-implements [cedar-detect](https://github.com/smroid/cedar-detect) and
[cedar-solve](https://github.com/smroid/cedar-solve), the star detector and solver behind the
[Cedar](https://github.com/smroid/cedar-server) electronic finder, which build in turn on ESA's
[tetra3](https://github.com/esa/tetra3). Their authors deserve the credit for those algorithms
([prior work](#prior-work)). The rest is this project's own: the scope node, the pointing
model, GoTo and tracking, the imaging side, the page and the MCP server. Since late October
most of the code has been written by AI coding agents, from specifications I review
([how this repository is built](#how-this-repository-is-built)).

## A night with it

1. **Roll the telescope out and switch it on.** There is no star alignment. The first frame the
   finder camera solves is the first sync, and the page says when everything answers.
2. **Focus.** The page follows one star and says which way to turn the focuser, and when it is
   sharp.
3. **Pick a target.** The best one for right now is picked already. The mount slews, the next
   frames are solved, and GoTo corrects until it is within 60″. Then the telescope follows it:
   rates come from the pointing model, and live solves correct them.
4. **Photograph it,** for five minutes, for hours or until it's low. The console checks focus,
   centres the target on the imaging camera's sensor from a plate solve of its own frame, and
   stacks subs. Each sub is solved and derotated, because an alt-az mount turns the field. At
   the end it saves the stack. A list of targets fills a whole night.
5. **Or look through an eyepiece.** The page says what to look for and what else is close by.
   Push the telescope by hand, and it holds where you let go instead of fighting it.
6. **Go indoors.** Watch from the phone, or let an AI assistant mind the night over MCP. One
   Stop ends everything, from any device.

## Where it stands

Working at one telescope, and looking for feedback.

- **Used at the telescope:** live solving, push-to, GoTo, Track, planets by name, the nudge
  arrows, a paired phone, focus for both cameras, centring from an imaging solve, live stacks
  and whole imaging runs, on a Sky-Watcher 400P (16-inch) GoTo Dobsonian. The first nights ran
  a Raspberry Pi 3B+ with an Arducam OV5647 finder camera; since 26 November a Raspberry Pi 5
  on the telescope runs both programs, with a ZWO ASI120MM Mini finder camera behind a 40 mm
  guide scope and a ZWO ASI071MC Pro imaging camera
  ([known-good configurations](docs/hardware.md)).
- **Simulator and CI only, so far:** the web page as it is now, the imaging plan, which works
  through a list of targets in one night, mosaics, and everything else merged since 12 December.
  The telescope's computer took a new build on 20 December, with the imaging plan in it, and
  that build has not had a night under the sky.
- **Designed, not built:** a hands-free [voice mode](docs/voice/README.md).

If you use Cedar, tetra3 or a SynScan mount, I'd especially like to hear how this works on your
hardware ([feedback](#feedback-wanted)).

## Field notes

Every night so far has been on the one telescope, one of them at a dark site and the rest in
town, mostly on a sloping driveway.

| When | What worked | What bit |
|---|---|---|
| 12–14 Nov | First light, in town and then at a dark site. Live solving, push-to by the page's guidance to the Double Cluster, the Pleiades, M42 and NGC 253, and the first powered moves: eight test moves of up to 1°, each stopping within about 17″ of its target. | The finder camera sat about 79° rotated in its holder, so the chart was sideways to the sky. |
| 20 Nov | The first Track: about 13 minutes, the console's own tracking reading between 14″ and 24″. | From the driveway the scope node's computer could not join the house Wi-Fi, so the night ran on a phone hotspot. The memory card had died earlier that day. |
| 26 Nov | A new rig, with both programs on a Raspberry Pi 5 on the telescope. GoTo finished 35″ and 39″ from M45 and M42, and M42 got its first live stacks, the longest 201 of 206 five-second subs. | Both tries at a whole imaging run died at the focus pause. A GoTo after the second sync landed 5° off. |
| 29 Nov | Saturn by name, held for ten minutes. A push by hand followed, not fought. 157 of 157 subs stacked on M42 while the subs steered the tracking. | The imaging run died at its focus check again. GoTo corrections stopped working for a while: a wheel had snagged after the telescope was moved. |
| 7 Dec | The first whole imaging runs: 20 of 20 subs on M77, then 86 on M42 with none dropped. With the finder camera lined up on the imaging camera, four GoTos in a row finished 58″, 39″, 16″ and 11″ out, each after one correction. | A coma corrector at the wrong spacing turned the stars into comets and nothing would plate-solve. With it off, the next frame solved in 281 ms. Later, Track quit in the middle of a stack without a word, and the stack ran on untracked for four minutes. |
| 15 Dec | The two-hour run. M42 for 2 h 20 min on the run's own timer, 1,194 of 1,194 five-second subs stacked (1 h 40 min of light), with no hand at the telescope. Of 24 planned checks, 15 passed, none failed and 7 were not run. | The first start quit before its first sub, saying the telescope had been pushed. Nobody is known to have touched it. Track wobbled 30″ to 80″ off on all three targets that crossed due south. At 3:24 AM a Windows update restarted the laptop minding the night. The telescope's own computer finished the run alone and then, with nobody left to turn Track off, followed the target down to the 15° altitude limit at about 6:14 AM, where the guard stopped it. |
| 19 Dec | A crash test: the scope node was killed four seconds into a move, restarted in 1.1 s, and its watchdog stopped both axes 2.6 s after the kill. Then a cooled, narrowband night on five targets, among them the Pacman nebula (223 of 229 subs stacked) and M42 (412 of 441). | One run ended itself 1.47° off its target, and the cause is not known. One framing of the Soul nebula turned out to hold no nebula. By morning the secondary mirror had dewed over, the power station had switched its 12 V output off, the camera's cooler read −24 °C against a −10 °C set point while the console still called it ready, and the dark check kept refusing a capped camera. That last one is probably this project's bug. |

The nights up to 20 November have full reports: [first light](docs/field/2026-11-13-first-light.md)
and [the first Track](docs/field/2026-11-20-driveway-track.md). The later nights are summarised
here from the night logs, and their reports go into [`docs/field/`](docs/field/) as they are
written up.

### What is still rough

- **One telescope.** Everything above is one 400P. Other Sky-Watcher alt-az GoTo mounts should
  work and are untested. Equatorial mounts are not supported.
- **Track wobbles after a target crosses due south.** Found on 15 December. A fix was merged
  on 20 December. It is on the telescope's computer and has not been tried under the sky.
- **The imaging plan has not run under the sky.** Each run on the nights above was started by
  hand or by an AI assistant, one at a time.
- **Nor has the web page as it is now.** It was built after those nights, on the simulator.
- **Calibration frames are fussy.** The dark check has read amp glow, and a capped camera, as
  light.
- **The frame is small.** About 45′ × 30′ on this telescope, so the big nebulae get their cores
  only. A mosaic can be planned as a grid of panels, so far only on the simulator, and the
  panels are joined elsewhere.
- **Finished pictures are made elsewhere.** The console saves each stack as FITS with a
  quick-look picture. The finished pictures from these nights were processed afterwards in
  Siril and GraXpert.
- **Setting up the telescope's computer is by hand.** There is no install or deploy tooling in
  this repository, and nothing shuts it down cleanly when the power goes.
- **Some of the deeper pages still describe the rig as it was in late November.** They are
  being brought up to date.

## How it fits together

Two programs run at night:

- **`scope-node`** runs on a Raspberry Pi riding on the telescope. It captures finder-camera
  frames and finds their stars, drives the mount's two axes over USB serial, and relays the
  imaging camera's frames through INDI.
- **`finder`** (the console) solves, keeps the pointing model, plans GoTo, runs Track, and
  saves, solves and stacks imaging frames. It serves the page and MCP. It runs on a laptop
  beside the telescope, or on the same Raspberry Pi as the scope node.

```mermaid
flowchart LR
  FC["Finder camera"] --> SN
  IC["Imaging camera (INDI)"] --> SN
  SN["scope-node, on the telescope"] -->|axis moves| MO["Mount motors"]
  SN <-->|"star lists, frames, heartbeats"| C["finder, the console"]
  C -->|"imaging solves"| A["ASTAP"]
  B["Browser: phone or laptop"] --> C
  M["AI assistant over MCP"] --> C
```

On the current rig both programs run on the telescope, and full imaging frames stay there. A
laptop reaches the console over an SSH tunnel, and a paired phone over the network.
[Architecture](docs/architecture.md) has the full diagrams and the data flows.

## Try it without a telescope

You need Rust 1.96 or later, `protoc` (Debian/Ubuntu: `sudo apt install protobuf-compiler`) and
Node, which builds the console's page. CI uses Node 22. Run everything from the repository root.
A shallow clone is enough:

```sh
git clone --depth 1 https://github.com/bryantharpeorg/plate-solver.git
cd plate-solver
```

**Build the page once.** Its build is not committed, and a console built without it serves the
API but no page:

```sh
(cd crates/finder/web && npm ci && npm run build)
```

**Run a whole simulated telescope**, with a finder camera, a mount and an imaging camera, then
open <http://127.0.0.1:8080>:

```sh
cargo run --release -p finder -- --simulate --sim-start 2026-01-16T02:00:00Z
```

The first build takes a while. On the page, tap **A camera** and type the simulator's place,
`40 N` and `75 W`. From there the wide button is what comes next, and the
[quick start](docs/guide/quick-start.md) walks through it: focus, a target, a photograph, and
the eyepiece.

**Solve one image from the command line.** This needs no page:

```sh
cargo run --release -p plate-solver --example solve_image -- \
    --db reference-solutions/cedar-solve/tetra3/data/default_database.npz \
    reference-solutions/cedar-solve/examples/data/medium_fov/orion_belt.jpg
```

A running console solves frames as well, over the API (`POST /api/solve`) and MCP
(`solve_frame`).

### Use it with an AI assistant

The console serves MCP (Streamable HTTP) at `/mcp`, on the page's port. With Claude Code, for
example:

```sh
claude mcp add --transport http finder http://localhost:8080/mcp
```

Every moving tool runs the page's guards, the page says when an MCP client is moving the
telescope, and the page's Stop ends any motion. The console listens on localhost by default,
and MCP calls from its own machine carry no token. With `--listen 0.0.0.0:8080`, every other
device must present the console token, a phone once through the console's prompt and an MCP
client as a bearer token, though any device can still stop the mount. See
[the console manual](docs/guide/console.md) and
[safety and security](docs/safety-and-security.md#network-exposure).

Here is a session with the simulated telescope. The tool calls and replies are real, shortened.

```text
> What's the telescope pointing at right now? Then take me to the Orion Nebula and keep it
  tracked.

● finder - get_pointing (MCP)
  ⎿  {"ra_deg":124.248,"dec_deg":29.685,"alt_deg":45.58,"az_deg":86.27,"source":"live",…}

● It's pointing at RA 8h 17m, Dec +29° 41′, in Cancer, 46° up in the east. The Orion
  Nebula is M42.

● finder - search_targets (MCP)(q: "M42")
  ⎿  [{"id":"NGC 1976","messier":"M42","common_names":["Great Orion Nebula","Orion Nebula"],
      "kind":"Nebula with cluster","mag":4.0,"class":"pointable",…}]

● finder - set_target (MCP)(target: "M42")
  ⎿  {"target":{"id":"NGC 1976",…},…}

● finder - get_guidance (MCP)
  ⎿  {"class":"pointable","separation_deg":52.34,"turn_deg":76.08,"tilt_deg":-2.47,…}

● M42 is up and pointable, 52° away. Starting the GoTo.

● finder - goto_target (MCP)
  ⎿  {"started":true}

● finder - get_session (MCP)
  ⎿  {"goto":{"state":"done","correction":1,"error_arcsec":16.09,…},…}

● finder - set_tracking (MCP)(on: true)
  ⎿  {"track":{"state":"armed","wanted":true,…},…}

● finder - get_session (MCP)
  ⎿  {"track":{"state":"tracking","readout":{"rms_arcsec":8.45,
      "field_rotation_deg_per_min":0.253}},…}

● You're on M42. The GoTo needed one correction and finished 16″ from the target, and
  Track is holding it to about 8″ RMS while the field turns 0.25° a minute. Say "stop",
  or press Stop on the page, to end it.
```

## What it does

- **Plate solving.** It gives cedar's answers on cedar's reference frames, and in the
  repository's own benchmark it takes about half the time on the median frame
  ([the solver](docs/solver.md)). The console can hold several pattern databases and uses the
  one that fits the finder camera's field.
- **A page that leads through the night.** It says in a line what is going on, offers one
  button for what comes next, and shows what the telescope sees: the finder camera's view with
  the names of what is in it, a star chart, or the photograph as it grows. The finder camera can
  be a Raspberry Pi camera module or a mono INDI camera.
- **Push-to.** "29° right, 27° up" to any of 13,000 objects from OpenNGC, or to a planet by
  name, with a sound that beeps faster the nearer you are.
- **GoTo with no alignment.** Every solve taken while the mount is still is a sync, and a
  pointing model is fitted from them. GoTo corrects from fresh solves until it is within 60″.
- **Tracking.** Rates come from the pointing model, and live solves correct them. A push by
  hand is followed, not fought. A planet is followed as it moves against the stars.
- **Nudge arrows.** Fine (30″) or coarse (4′) steps up, down, left or right.
- **Imaging.** Any INDI camera that delivers FITS should work, and one has been tested. Each
  frame is saved as FITS, and ASTAP solves the subs and any frame you ask about. There is:
  - a focus aid for either camera, which goes by the size of the stars;
  - centring from an imaging solve: the target, or wherever you drag the camera's picture;
  - a calibration library of darks and flats;
  - a live stack that is derotated sub by sub;
  - an imaging run, which does the whole sequence for one target, with tracking steered from
    the subs;
  - an imaging plan, which holds a night's targets, mosaics among them, and starts one run at a
    time: of the targets up now, the one that sets soonest.
- **Phones.** With the console on the network, a phone pairs once with the console token, and
  its browser keeps the pairing.
- **Safety built in.** One Stop for everything. A watchdog stops the mount when the console goes
  quiet. Guards cover the Sun, altitude, cable wind and axis range.
  [Safety and security](docs/safety-and-security.md) also lists what isn't covered yet.
- **Red light.** The whole page in dim red on black, photographs included, with no white
  flashes.
- **MCP.** 57 tools let an AI assistant observe and steer through the same guards as the page.

## Build one

[Parts lists](docs/parts-list.md) has what to buy, rough prices, and how the parts go together.

| Build | For | Status | Parts, about |
|---|---|---|---|
| Budget | The live finder, push-to, GoTo and Track, for visual observing: a Raspberry Pi 3B+, a small camera with a 16 mm lens, and a USB cable to the mount | Used at the telescope, except GoTo | $255–320 |
| Imaging | Everything above, plus a cooled imaging camera, live stacks and imaging runs, on a Raspberry Pi 5 with an SSD and a UPS board, and a finder camera behind a guide scope | Used at the telescope since 26 November, with whole imaging runs since 7 December | $1,770–2,060 |

Both builds need a Sky-Watcher alt-az GoTo mount. Equatorial mounts are not supported yet.

## Documentation

| | |
|---|---|
| [Quick start](docs/guide/quick-start.md) | Everything on one computer, no hardware. |
| [Console manual](docs/guide/console.md) | Running the console for a real night: options, pairing, phones, ASTAP, MCP. |
| [Scope node manual](docs/guide/scope-node.md) | Putting the scope node on a Raspberry Pi. |
| [First night at the telescope](docs/guide/first-night.md) | The order of checks, and troubleshooting. |
| [A tour of the page](docs/console-tour.md) | What the web page shows through a night, and what to press. |
| [Architecture](docs/architecture.md) | The pieces, the links and the Raspberry Pi 5 rig. |
| [Parts lists](docs/parts-list.md) | What to buy for a budget build or an imaging build, and how it goes together. |
| [Known-good configurations](docs/hardware.md) | Hardware that has run, its limits, and what else should work. |
| [Safety and security](docs/safety-and-security.md) | What stops the mount, and what is exposed on the network. |
| [The plate solver](docs/solver.md) | The command-line solver, pattern databases, and the comparison with cedar. |
| [Glossary](GLOSSARY.md) | The project's words: sync, aim point, sub, stack, imaging run, imaging plan. |
| [First light](docs/field/2026-11-13-first-light.md) | The field report from 12 to 14 November. |
| [The first Track](docs/field/2026-11-20-driveway-track.md) | The field report from 20 November: Track, the solve rate, and the network and power problems. |

[`docs/README.md`](docs/README.md) indexes everything else: the crate references, decisions,
research and specifications.

## Can I trust it?

Here is what backs it up, and where the gaps are.

**The solver is checked against cedar on every pull request.**

- CI solves cedar's 21 reference images three ways: from star positions, from pixels, and over
  gRPC. It compares every answer with cedar's own: identical star IDs within 5″ from star
  positions, and within 10″ with at least 90% of cedar's stars from pixels and over gRPC.
- A canary job then re-injects past bugs and nudges the goldens, to prove that gate still fails
  when it should. See [how correctness is checked](docs/solver.md#how-correctness-is-checked).

**Every change passes required checks before it merges.** There are 16. These 13 run on every pull request:

- a change-detection job, and a manual brake (the `hold:human` label);
- formatting, Clippy with warnings as errors, and rustdoc;
- the minimum Rust version;
- unused dependencies;
- `cargo-deny` for advisories, licenses, banned crates and sources;
- a software bill of materials for the workspace and the page;
- a secret scan of every committed file;
- the parity gate and its canary;
- the page's checks: types, formatting, unit tests, and browser tests against the release
  binary, including pixel checks that red light is nothing but red.

A change to `specs/` alone skips the checks that build or test the product; the secret scan, the
parity gate and its canary still run.

The merge queue requires two more, lint and the full Rust test suite, which run on the pull
request and again on the queued commit. The last one, the factory gate, asks for a judge's pass
or the maintainer's approval of the exact commit
([how this repository is built](#how-this-repository-is-built)).

**The tests,** counted in the source:

- over 2,000 Rust tests, over 1,500 unit and component tests of the page, and browser tests
  that play the page against the simulator;
- end-to-end tests that drive the console's API against the simulator, through GoTo, tracking,
  Stop, imaging and MCP;
- an emulator for the mount's motor-controller protocol;
- recorded captures: the real finder camera's output, ASTAP's output, and an INDI exchange with
  INDI's camera simulator.

**What is not tested automatically:**

- No real mount or camera runs in CI. Hardware results come from bench and field nights, logged
  in [known-good configurations](docs/hardware.md), the field reports and the
  [field notes](#field-notes) above.
- The node stops the mount when it is stopped or shut down, but a crash or a power cut still
  ends it without a stop ([safety](docs/safety-and-security.md#what-does-not-stop-the-mount-yet)).
  On this rig the service restarts the node, and the restarted node's watchdog stopped the mount
  in the one crash test so far.
- The console asks other devices for a token but speaks plain HTTP, and no test pairs a phone
  over a real Wi-Fi. It listens only on localhost by default.

## How this repository is built

Since late October 2026, most of the code has been written by AI coding agents from
specifications. Since 31 December 2026 they work as a small software factory, which keeps its
state in this repository's pull requests and issues. Its own code is not here, apart from the
checks in [`.github/factory/`](.github/factory/).

1. **Spec.** Each feature starts as a specification in `specs/`, with a graph beside it that
   splits the work into pieces and says which piece waits for which.
2. **Approval.** The maintainer approves the two in a pull request. Merging it starts the build.
3. **Build.** One agent builds each piece, side by side with the others where the graph allows
   it, and opens one pull request titled `[FEATURE/PIECE] title`.
4. **Judgement.** Another agent, which has not seen the builder's account, runs the tests,
   looks for what the change gets wrong, and passes or refuses that exact commit. A piece
   merges only with a pass, through the same required checks and merge queue as everything
   else.
5. **Ownership.** The maintainer approves every pull request that is not a piece, and owns the
   specs, the [rulebook](docs/rulebook.md), the oracle files listed in
   [`.github/CODEOWNERS`](.github/CODEOWNERS), and the gates.

An AI session also watches for pieces that stall.
[`.github/factory/bounds.json`](.github/factory/bounds.json) lists what it may do without
asking, and everything else waits for a yes.

From late October to 30 December 2026, an earlier system called ergane built the specs, one user
story at a time, in pull requests titled `NNN-name/usN`. `ergane.yaml` and `operator/` are its
configuration.

Earlier work, from June to October 2026, used the specifications under `openspec/`, and agents
directed by hand. The original v1 is kept at tag `v1-original`.

## Prior work

The plate solver re-implements published work. Its behaviour was defined by the projects below,
and their authors deserve the credit for the algorithms.

- **[TETRA](https://github.com/brownj4/Tetra)**: J. Brown, K. Stubis and K. Cahoy,
  ["TETRA: Star Identification with Hash Tables"](https://digitalcommons.usu.edu/smallsat/2017/all2017/124/),
  Proceedings of the AIAA/USU Conference on Small Satellites, 2017. The original hash-table
  approach to lost-in-space star identification.
- **[tetra3](https://github.com/esa/tetra3)** (European Space Agency; Gustav Pettersson): the
  lost-in-space solver this lineage is built on. Four-star patterns, edge-ratio hashing, the
  pattern database and its `.npz` format, and match verification. Apache-2.0.
- **[cedar-solve](https://github.com/smroid/cedar-solve)** (Steven Rosenthal): a fork of tetra3
  with lattice-field database generation, breadth-first pattern search, solve timeouts and
  status codes. This project's solver and database generator follow it. Apache-2.0.
- **[cedar-detect](https://github.com/smroid/cedar-detect)** (Steven Rosenthal): fast, robust
  star detection with noise estimation, binning, hot-pixel rejection and sub-pixel centroids.
  This project's `star-detection` crate reproduces its output exactly. FSL-1.1-MIT.
- **[Cedar](https://github.com/smroid/cedar-server)** (Steven Rosenthal): the plate-solving
  electronic finder that brings cedar-detect and cedar-solve together, and the closest existing
  system to what this project is for.

The imaging side relies on two programs it calls rather than links:

- **[INDI](https://indilib.org)**, which drives the imaging camera (LGPL-2.1-or-later).
- **[ASTAP](https://www.hnsky.org/astap.htm)**, which solves imaging frames.

Copies of cedar-solve (which carries its own fork of tetra3) and cedar-detect are kept in
[`reference-solutions/`](reference-solutions/), pinned to upstream commits and under their own
licenses, and CI checks this project's answers against them on every pull request.

This project is not affiliated with or endorsed by ESA or Steven Rosenthal. Cedar and Cedar Solve
are trademarks of Steven Rosenthal, named here only to describe where this work comes from.

## Repository layout

| Path | What it is |
|------|------------|
| `crates/star-detection` | Star detection: noise estimation, binning, sub-pixel centroiding and brightness. |
| `crates/math-core` | Shared numerics: unit vectors, the pinhole camera model, attitude (Wahba/SVD), FOV refinement. |
| `crates/pattern-database` | The pattern database: `.npz` loader, KD-tree and pattern lookup. |
| `crates/database-generation` | Builds pattern databases from star catalogs (Hipparcos, Tycho, BSC5). |
| `crates/plate-solver` | The solver (`solve_from_centroids`, `solve_from_image`) and the `solve_image` example. |
| `crates/grpc-service` | The `PlateSolver` gRPC service, as a library. |
| `crates/scope-link` | The protocol between the console and the scope node, its token check and its clock mapping. |
| `crates/scope-node` | The program on the telescope: finder camera, mount link and watchdog, imaging relay through INDI. |
| `crates/simulator` | The simulated finder camera, mount and imaging camera behind `finder --simulate`. |
| `crates/finder` | The console: web server, API, MCP, pointing model, GoTo, Track and imaging. The React page is in `web/`, with [a README of its own](crates/finder/web/src/README.md). |
| `docs/` | Guides, architecture, decisions (`adr/`), field reports (`field/`), research and design notes. Start at [`docs/README.md`](docs/README.md). |
| `specs/` | One specification per feature from 012 on, the newer ones with the graph of pieces they are built from. |
| `openspec/` | The first-generation specifications, kept as history. `specs/` replaced them. |
| `fixtures/` | Recorded captures from real hardware and programs, used as test oracles. |
| `reference-solutions/` | **The oracle**: vendored cedar-solve (with its fork of tetra3) and cedar-detect, with their sample images and databases. |
| `bench/cedar-compare/` | The benchmark against cedar-detect + cedar-solve. |
| `scripts/`, `.github/workflows/` | CI, coverage and quality scripts. |
| `crates/scope-link/proto/`, `crates/grpc-service/proto/` | The gRPC contracts the build compiles. |
| `GLOSSARY.md`, `PRODUCT.md` | The project's terms, and the product brief. Tests read both, so they stay at the root. |
| `ENVIRONMENT.md` | What CI enforces, and which files define "correct". |
| `.github/factory/` | The factory's merge check, its check for stalled pieces, and the bounds for the AI session that watches the builds. |
| `ergane.yaml`, `operator/`, `.impeccable/` | The configuration of the earlier build system, the bounds for the AI session that minded it, and the design tool's settings. |
| `CLAUDE.md`, `docs/rulebook.md` | What an AI agent reads first: the commands with an index of the documentation, and the rules that hold for every change. |

## Development

You need:

- **Rust 1.96 or later** and **`protoc`**. The console, the scope node and `grpc-service` all
  compile protocol definitions. If `protoc` can't find `google/protobuf/duration.proto`, also
  install `libprotobuf-dev`.
- **Node, to build or change the page.** The page lives in `crates/finder/web`, and
  `npm ci && npm run build` there writes its build, which is not committed. cargo compiles
  without it, so Rust-only work never needs Node, but a console built before the page serves no
  page and says so when it starts.

CI runs, among other checks:

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets --all-features --locked -- -D warnings
cargo nextest run --workspace --all-targets --all-features --locked
cargo test --workspace --locked --doc
```

The tests run under [cargo-nextest](https://nexte.st), which runs them in parallel across
test binaries (`.config/nextest.toml`). `cargo test --workspace --locked` runs the same tests
one binary at a time and needs nothing installed. Test builds are optimized
(`[profile.test]` in the root `Cargo.toml`) because the simulator's frames are slow without it.

There are two reports:

- **Coverage.** `scripts/coverage.sh` writes browsable coverage reports for the workspace and
  the page, with per-crate tables, to `target/coverage/`. [`docs/coverage.md`](docs/coverage.md)
  explains how to run and read them.
- **Code quality.** `scripts/quality.sh` writes a SonarQube-style report to `target/quality/`:
  complexity, duplication, lint findings by rule, panic paths, `unsafe` and advisories, with an
  A–E grade per crate and per file. [`docs/quality.md`](docs/quality.md) explains every figure.

## Feedback wanted

Especially:

- **Finder-camera frames:** raw frames or JPEGs from your finder camera, with the camera, the
  lens or finder scope, and its field of view, whether they solve or not.
- **Comparisons with Cedar or tetra3** on your own hardware, particularly a Raspberry Pi.
- **Other mounts:** whether the scope node's `--probe-mount` reads your Sky-Watcher motor
  board.
- **Failed or wrong solves:** the image and the command you ran.
- **Your rig:** the mount, finder camera and computer you would run it on, and what stops it
  working there.

Please open an issue.

## License

Licensed under either of

- Apache License, Version 2.0 ([`LICENSE-APACHE`](LICENSE-APACHE))
- MIT license ([`LICENSE-MIT`](LICENSE-MIT))

at your option.

The reference implementations vendored in [`reference-solutions/`](reference-solutions/) are not
covered and keep their own licenses: cedar-solve (with its tetra3 fork) is Apache-2.0, and
cedar-detect is FSL-1.1-MIT. They are test oracles only; none of their source is built into
this project's crates. The recorded ASTAP outputs in
[`fixtures/finder/astap/`](fixtures/finder/astap/README.md) describe a Digitized Sky Survey
picture and carry its terms, CC BY-NC-SA 4.0. The finder console's binary embeds third-party
web packages and catalog data, listed in
[`crates/finder/THIRD_PARTY_NOTICES.md`](crates/finder/THIRD_PARTY_NOTICES.md) and printed by
`finder --licenses`.
[ADR-0003](docs/adr/0003-mit-or-apache-license-references-stay-oracles.md) records the decision.

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion
in this project by you, as defined in the Apache-2.0 license, shall be dual licensed as above,
without any additional terms or conditions.
