# Quick start: no hardware needed

You can see the whole system working on one computer, with no telescope, camera or Pi.

- **Step 1** solves still frames.
- **Step 2** runs a simulated telescope: a finder camera, a mount and an imaging camera in the
  same process.

## Before you start

You need:

- **Rust 1.96 or later**, from <https://rustup.rs>.
- **`protoc`**, the Protocol Buffers compiler. The console links the scope-link protocol,
  which is generated at build time.
  - Debian or Ubuntu: `sudo apt install protobuf-compiler`. If the build can't find
    `google/protobuf/duration.proto`, also install `libprotobuf-dev`.
  - macOS: `brew install protobuf`.
- **Node**, to build the console's web page once. CI uses Node 22.
- **Git**, to clone the repository.

```sh
git clone --depth 1 https://github.com/bryantharpeorg/plate-solver.git
cd plate-solver
```

`--depth 1` skips the repository's history, which you don't need to try it.

**Build the page first.** The console's web page is built with Node, and its build is not
committed. A release build of the console embeds it, so build the page before the console:

```sh
(cd crates/finder/web && npm ci && npm run build)
```

A console built without the page still runs and serves the API, but it serves no page and says
so when it starts. Build the page and run the console again; cargo rebuilds it with the page
in.

Run every command below from the repository root. The console's default pattern database and
sample frames are found by relative paths, so run it from the root or pass `--db` and
`--samples`.

## 1. Solve still frames

The solver alone finds where a photograph of the sky points. Try it on one of the 21 sample
frames in the repository:

```sh
cargo run --release -p plate-solver --example solve_image -- \
    --db reference-solutions/cedar-solve/tetra3/data/default_database.npz \
    reference-solutions/cedar-solve/examples/data/medium_fov/orion_belt.jpg
```

The first build takes a while. Then it answers with the RA and Dec of the frame's middle, how
wide the frame is, how many stars matched and how well:
`MATCH_FOUND  RA 84.0081  Dec -0.7690  Roll 2.54  FOV 10.15 deg …`.
[The solver](../solver.md#solve-an-image) explains each number.

Give it a frame of your own the same way: JPEG, PNG, BMP or PNM. The default database covers
fields of 10–30°. For a narrower camera, build a database first (see
[the solver](../solver.md#build-a-pattern-database)).

Push-to directions, GoTo and the rest need a live finder camera: the simulator below provides
one.

## 2. The whole system, simulated

```sh
cargo run --release -p finder -- --simulate --sim-start 2026-01-16T02:00:00Z
```

`--simulate` starts a simulated scope node inside the console:

- a finder camera rendered from the star catalog;
- a two-axis mount;
- a colour imaging camera;
- an imaging solver that answers from the simulator's truth.

The simulated telescope uses its own state folder, so it never touches a real night's
session.

**Always give a night-time `--sim-start`.** The default is the current time. If it is daytime at
the simulated site (40° N, 75° W, unless you saved another site), the Sun guard refuses GoTo and
Track.

Open <http://127.0.0.1:8080>, best in a window as narrow as a phone. For a phone itself, add
`--listen 0.0.0.0:8080` to the command: the console then prints the address to open, and the file
with the code that the phone asks for. Then:

1. **Say what is in the focuser, and where you are.** Tap **A camera**, then type `40 N` and
   `75 W`, the simulator's place, and press **Save this place**. Alternatively, type your own
   place and restart the console; the simulator reads the place when it starts. Then
   the telescope's parts are listed, each with a full dot once it answers.
2. **Focus.** Press **Focus the camera**. The simulated camera is in focus already, so press
   **Done** when it asks you to turn the focuser, and then **Sharp enough**. To turn the focuser
   from the desk, use `/api/sim/focus` below.
3. **Choose a target.** M42 is picked already: press **Choose M42**. Tap **Each photo** and make
   each one 5 s long.
4. **Photograph it.** Tap **5 min**, then **Photograph M42**. The telescope goes there, checks
   the focus, centres the nebula and begins, and the photograph grows in the window.
5. **Try Stop.** Choose another target and tap **Go there first**. If the photograph is still on,
   the page asks before it ends it. Press the red **Stop** while the telescope moves. **Carry
   on** and the target's name goes on.
6. **Look behind the dots** at the top right: **Red light**, and each part of the telescope.
   Under **Mount**, **Sharpen GoTo** turns the telescope at least 90° and learns how its base
   leans.
7. **Look through the eyepiece.** On **Start**, tap **Eyepiece**. If it asks for a star in the
   eyepiece, press **Skip**. Then choose a target and press **Go to** and its name.

[The tour of the page](../console-tour.md) goes through all of it, a night with several targets
included.

**Desk-only controls.** A few API routes exist only under `--simulate`. They are your hands at
the simulated telescope:

- `POST /api/sim/telescope` pushes the telescope by hand or puts the eyepiece on a star.
- `/api/sim/focus` turns the imaging camera's focuser, and `/api/sim/finder-focus` the finder
  camera's.
- `/api/sim/ring-screws` turns the finder's screws.
- `/api/sim/light-path` puts the cover on for darks, and a light panel for flats.
- `/api/sim/frames` pauses or resumes the finder camera, like a cloud.
- `/api/sim/mount/power-cycle` cuts the mount's power for a moment.

For example, this puts the camera out of focus:

```sh
curl -X POST http://127.0.0.1:8080/api/sim/focus \
    -H 'Content-Type: application/json' -d '{"focus_error": 4}'
```

[`crates/finder/README.md`](../../crates/finder/README.md#simulated-night-and-live-stream)
documents them.

## 3. Connect an AI assistant (optional)

The console serves MCP at `/mcp` on the same port, with 57 tools for pointing, the mount, the
finder camera, imaging, the dew heaters, the status and the setup checklist. With the console
running, add it to Claude Code:

```sh
claude mcp add --transport http finder http://localhost:8080/mcp
```

Then ask, for example, "what is the telescope pointing at?" or "go to M42 and start tracking".
(M13 is below the horizon at the `--sim-start` above, and the console would refuse it.) The
[README](../../README.md#use-it-with-an-ai-assistant) shows a whole session against the simulator.
Every move goes through the same guards as the page. An assistant on another device reaches the
console only once that [listens on your network](console.md#connect-an-ai-assistant).

## Next steps

- [Console manual](console.md): running the console against a real scope node, imaging
  prerequisites, phones and WSL2.
- [Scope node manual](scope-node.md): putting the scope node on a Raspberry Pi.
- [First night at the telescope](first-night.md): the order of checks for a real night.
