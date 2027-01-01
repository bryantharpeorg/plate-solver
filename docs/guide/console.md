# Console manual

The console is the `finder` program. It does the following:

- Serves the web page.
- Solves finder frames and keeps the pointing model.
- Plans GoTo and runs Track.
- Saves, solves, calibrates and stacks imaging frames.
- Serves MCP for an AI assistant.

It runs on a laptop beside the telescope, or on the telescope's Raspberry Pi beside the scope node, as on
the Pi 5 rig (see [architecture](../architecture.md#the-raspberry-pi-5-rig)).

Try it with no hardware first: [quick start](quick-start.md). This manual covers a real night.
[The tour of the page](../console-tour.md) goes through its screens, and
[`crates/finder/README.md`](../../crates/finder/README.md) is the full reference: every API
route, setting, file format and MCP tool.

## Build it

You need Rust 1.96 or later, `protoc` and Node, as in the
[quick start](quick-start.md#before-you-start). Build the page, then the console:

```sh
(cd crates/finder/web && npm ci && npm run build)
cargo build --release -p finder
./target/release/finder --help
```

**The page is embedded, if it was built first.** A release build takes the page's build from
`crates/finder/web/dist`, which is not committed. The binary is then self-contained, apart from
the pattern database, the sample frames and, for imaging, ASTAP. A console built without the
page serves the API and MCP but no page, and says so when it starts.

**Default paths are relative.** `--db` and `--samples` point into `reference-solutions/`, so
either run from the repository root or pass both paths.

**Platforms.** The console is tested on x86-64 Linux in CI, and used on 64-bit ARM Linux under
WSL2 and on a Raspberry Pi 5. It needs nothing Windows-specific.

## Options

| Flag | Default | What it does |
|---|---|---|
| `--listen ADDR` | `127.0.0.1:8080` | Where the page, API and `/mcp` listen. `0.0.0.0:8080` opens them to your network; read [network exposure](../safety-and-security.md#network-exposure) first. |
| `--db PATH` | cedar's 10–30° database in `reference-solutions/` | A pattern database for finder frames. Give it once for each database; the console uses the one that fits the field. One of them must cover your finder camera's field. |
| `--samples DIR` | cedar's sample frames | Still frames for trying the solver over the API: `GET /api/samples` lists them, `POST /api/solve` solves one. |
| `--state DIR` | `$XDG_STATE_HOME/finder` or `~/.local/state/finder` | The session (site, pairing, pointing model, settings) and recordings. |
| `--imaging-dir DIR` | `imaging/` inside the state folder | Imaging frames, runs, stacks and calibration masters. |
| `--astap PROGRAM` | none | ASTAP's command-line program, the imaging solver. Needs `--astap-db-name`. Not with `--simulate`, which brings its own solver. |
| `--astap-db-name NAME` | none | ASTAP's star database, such as `d50`. |
| `--astap-db DIR` | where ASTAP looks | The folder holding that database. |
| `--focal-length-mm MM` | none | Sizes the first imaging solve's field until a scale is measured. Give it when the imaging field is under about 0.3° tall. |
| `--aperture-mm MM` | none | The main mirror's aperture. With `--focal-length-mm` it offers the [collimation check](../../crates/finder/README.md#collimation). |
| `--simulate` | off | Runs a simulated scope node, mount, cameras and imaging solver, with its own state. See the [quick start](quick-start.md#2-the-whole-system-simulated). |
| `--sim-start UTC` | now | The simulated clock's start, for example `2026-01-16T02:00:00Z`. |
| `--mount-sky`, `--tube-alt DEG` | off | Daylight testing on the real mount: stars are drawn from the mount's encoders instead of the camera. |
| `--mount-sky-night UTC`, `--covers-on` | off | With `--mount-sky`, a night clock for daylight GoTo tests. `--covers-on` confirms the mirror cover and finder cap are on. |
| `--no-mcp` | MCP on | Turns the `/mcp` endpoint off. |
| `--allow-host NAME` | none | A DNS name allowed in the `Host` header, besides IP addresses and `localhost`; any other name gets only Stop. Repeatable. |
| `--licenses` | | Prints the third-party notices for the embedded page and data. |

## A pattern database for your finder

The default database covers horizontal fields of 10–30°. The budget rig's 13° finder fits. For
a narrower lens, build one that brackets your field, and pass it with `--db`:

```sh
cargo run --release -p database-generation -- tyc_main.dat tyc_5_15.npz --min-fov 5 --max-fov 15
```

Fields under about 10° need the Tycho catalog, as here. The Pi 5 rig's finder, a camera behind
a guide scope, sees 1.62°, and uses a database built like this:

```sh
cargo run --release -p database-generation -- tyc_main.dat tyc_1p6_1p85.npz \
    --min-fov 1.6 --max-fov 1.85 --epoch-proper-motion 2026.9
```

Give `--db` once for each database, in the order to try them. The console then uses the one
whose range holds the solved field, so one console serves either finder; the crate
reference's [several databases](../../crates/finder/README.md#several-databases) section says
how it chooses. Every database is held in memory.
[The solver](../solver.md#build-a-pattern-database) explains catalogs and options. If none of
them fits the lens, the page says so once a scope node is paired: behind the dots, under
**Finder camera**, "Its list of stars is for another lens, so few of them match." Where none
match at all, it says that the list may be for another lens.

## Pair a scope node

Install the node first: [scope node manual](scope-node.md). Then open the page. The first time,
**Start** asks three things:

1. "What's in the focuser?" Tap **A camera** or **An eyepiece**. You can change it any time.
2. "Where is the telescope's computer?" Type the node's **Address**, such as `192.168.1.20`, and
   its **Code**, which is the `token` in the node's `/etc/scope-node/config.toml`. Press
   **Connect**. A port other than 50051 goes after the address, as in `192.168.1.20:50052`.
3. "Where are you observing from?" Type the latitude and longitude, such as `40 N` and `75 W`,
   and press **Save this place**. A browser shares its location only over HTTPS or localhost, so
   **Use my location** is missing on a phone over plain HTTP.

After that, Start lists the telescope's parts with how each is. A full dot means that a part
answers. [The tour](../console-tour.md#start) goes on from there. What you typed can be changed
behind the dots at the top right:

- **Mount**, **Place**: where you observe from, and **Goes no lower than**. Keep 15° or set your
  own horizon. On a later evening Start has **Place** too, until you save it again.
- **Telescope computer**, **Its address or code has changed**. That is there for as long as the
  node doesn't answer.

**The finder camera's exposure and gain are automatic.** A Raspberry Pi camera stops at 200 ms by
itself, which is too short at night, and an INDI camera at 1 s. To fix them, ask an AI assistant
(`set_override`), or use the API:

```sh
curl -X PUT http://localhost:8080/api/session -H 'Content-Type: application/json' \
    -d '{"camera_settings": {"exposure_ms": 1000, "gain": 16}}'
```

The page then says "Set by hand" under **Finder camera**, and **Automatic** there puts them back.
The detection threshold is set the same way: `"sigma": 6` finds more stars in short exposures.

The link sends a heartbeat every 250 ms. If the console goes quiet for a second, the node stops
the mount. The node's imaging camera uses a second connection to the same node.

## Open it from a phone

```sh
./target/release/finder --listen 0.0.0.0:8080
```

Then open `http://<console-LAN-IP>:8080` on the phone. Every open page shares one session.

**The phone asks for the console token once.** Read it from `console-token` in the console's
state folder over your own ssh, or write your own token there; the crate reference's
[console token](../../crates/finder/README.md#the-console-token) section says how. Pair by the
name you will use at the telescope, since the browser keeps the pairing for that name only.

**Security.** Every other device must present the console token, but the console speaks plain
HTTP and any device can stop the mount. See
[network exposure](../safety-and-security.md#network-exposure).

**Under WSL2's default NAT networking,** the console's address is not the laptop's network
address. Either forward the port from Windows with `netsh interface portproxy` and a firewall
rule, or switch WSL to mirrored networking. The crate reference's section
[MCP under WSL2: portproxy or mirrored mode](../../crates/finder/README.md#mcp-under-wsl2-portproxy-or-mirrored-mode)
gives both recipes.

**If you reach the console by name** (for example a `.local` name), add that name with
`--allow-host`. Otherwise the console answers that name only with Stop.

## Imaging prerequisites

**On the scope node:** an INDI server and the camera's driver, and an `[imaging]` table in the
node's config ([scope node manual](scope-node.md#1-prepare-the-raspberry-pi)).

**On the console machine: ASTAP.** The console calls ASTAP's command-line solver once for each
imaging solve, and up to twice more, with a smaller field height, when the first call finds no
solution. That helps with short exposures of dusty fields, which show few stars.

1. Install `astap_cli` and the D50 star database: Ubuntu's `astap-cli` and `d50` packages, or
   ASTAP's own downloads.
2. The `d50` package installs to `/opt/astap`, while `astap_cli` looks in
   `/usr/share/astap/data/`. Pass the folder explicitly:

   ```sh
   ./target/release/finder --listen 0.0.0.0:8080 \
     --astap astap_cli --astap-db-name d50 --astap-db /opt/astap \
     --focal-length-mm 1800 --aperture-mm 406
   ```

3. Use your telescope's focal length for `--focal-length-mm`. 1800 mm and 406 mm are the 16-inch Dob's focal length and aperture; `--aperture-mm` is only for the collimation check.

Without `--astap`:

- frames can still be taken;
- solving an imaging frame answers "this console has no imaging solver";
- the focus aid, the live stack and imaging runs are unavailable.

**Disk.** A sub is 2 bytes per pixel. A full ASI071MC Pro frame is about 32 MB, and 2 × 2
binning cuts that to a quarter. The page says for how long there is room, behind the dots under
**Telescope computer**, and speaks up by itself when it gets short.

- **During a run:** a reserve file of about 260 MB is held, so the stack can still be saved if
  the disk fills.
- **Calibration:** 20 full-frame darks take about 650 MB, plus about 65 MB for their master.
- **Nothing is deleted automatically**, except that a run with **Keep every photo** set to
  **No**, under **Camera** behind the dots, removes its stacked subs once the stack is saved.

**Memory.** A full-frame ASI071 stack needs roughly 0.7 GB while stacking: about 455 MB for the
stack (with outlier rejection, the default) and about 260 MB for the sub being added. Saving
the stack needs more.

**Where the files go**, under the imaging folder:

| Path | What |
|---|---|
| `frames/<UTC date>/<id>.fits` | Single imaging frames, each with a `.solve.json` once solved |
| `runs/<stack id>/` | One imaging run: `stack.fits`, `stack.png`, `stack.jpg`, `stack.json`, `run.json`, and `subs/` with every kept sub |
| `calibration/` | `index.json`, `darks/` (with bad-pixel maps) and `flats/` |
| `focus.json`, `relation.json` | The focus record, and the measured relation between the finder and imaging cameras |

Finder recordings go to `recordings/<UTC>/` in the state folder. **Record**, under **Finder
camera** behind the dots, starts one.

## Connect an AI assistant

The console serves MCP (Streamable HTTP) at `/mcp` on the same port as the page. It is
stateless, and on the console's own machine it takes no token.

```sh
claude mcp add --transport http finder http://localhost:8080/mcp
```

- **From another device,** use the console's network address. `/mcp` answers only callers on
  the same machine or a private network address, and needs `--listen 0.0.0.0:8080` and the
  console token as `Authorization: Bearer <token>`. Once it listens, the page shows the address
  behind the dots, under **Telescope computer**: **For the chat (MCP)**.
- **Every moving tool passes the page's guards.** Moving tools are limited to two calls a
  second, and each call is logged to standard error as `mcp <tool> <args> -> <result>`.
- **`stop` and `stop_all` are always accepted.**

The 57 tools fall into seven groups:

| Group | Tools |
|---|---|
| Mount (9) | `describe_axes`, `get_axis_state`, `goto_target`, `goto_axis_position`, `move_axis`, `nudge`, `set_tracking`, `stop`, `stop_all` |
| Session, pointing and status (9) | `get_session`, `set_session`, `set_target`, `search_targets`, `get_guidance`, `solve_frame`, `get_pointing`, `get_link`, `get_status` |
| Accessories (3) | `get_accessories`, `set_accessory`, `set_dew_heaters` |
| Finder camera (4) | `get_finder_alignment`, `set_finder_alignment`, `get_finder_focus`, `set_finder_focus` |
| Imaging (18) | `get_imaging_camera`, `set_imaging_camera`, `take_imaging_frame`, `take_preview_frame`, `solve_imaging_frame`, `centre`, `get_focus_reading`, `set_focus_aid`, `list_calibration`, `take_darks`, `take_flats`, `set_stacking`, `get_stack`, `set_steering`, `start_imaging_run`, `stop_imaging_run`, `continue_imaging_run`, `get_imaging_run` |
| Imaging plan (4) | `set_imaging_plan`, `get_imaging_plan`, `start_imaging_plan`, `stop_imaging_plan` |
| Setup checklist (10) | `setup_status`, `setup_next_step`, `get_overrides`, `set_session_kind`, `set_setup_step`, `reset_setup`, `set_override`, `clear_override`, `set_aim_point`, `start_second_sync` |

A planet is a target by its name: `set_target` takes `Saturn` as it takes `M42`.
A sky position is a target too: `set_target` takes `M42 34' W 20' N`.

The crate reference's [MCP clients](../../crates/finder/README.md#mcp-clients) section describes
each tool's arguments and answers.

## Running the console on the Raspberry Pi

The Pi 5 rig runs `finder` on the telescope's Raspberry Pi beside the node.

- **Nothing in the console changes.** `--db` and `--samples` point into a checkout by default,
  so give them explicitly. Set `--state` and `--imaging-dir` only to put the data on the NVMe
  drive.
- **ASTAP runs on the Raspberry Pi too:** Debian's `astap-cli` package with the D50 database, passed as
  in [imaging prerequisites](#imaging-prerequisites).
- **From a laptop, reach it over SSH.** With the console on `127.0.0.1:8080`:

  ```sh
  ssh -N -L 8080:127.0.0.1:8080 <pi>
  ```

  Then open <http://localhost:8080> on the laptop, and point the MCP client at
  `http://localhost:8080/mcp`. Through the tunnel the laptop counts as the console's own
  machine.
- **From a phone, listen on the network** with `--listen 0.0.0.0:8080`, and pair the phone once
  ([open it from a phone](#open-it-from-a-phone)). The SSH tunnel still works beside it.
- **Cross-building the console for 64-bit ARM needs more than the node does:** an aarch64 C
  cross-compiler and musl headers, because one of its dependencies compiles C. The packaged
  build and deploy tooling is not in this repository yet.
