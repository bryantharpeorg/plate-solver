# finder: the finder console

The telescope's console: one program, on the telescope's computer or on a laptop beside it,
that serves a web page for a phone, a JSON API and an MCP server. Paired with a scope node, it
solves the finder camera's live stream, guides a push to a target, drives the mount for GoTo and
tracking, runs the imaging camera from focus to a stacked image, and offers the same actions to
MCP clients. A SkySafari link is not built yet. The [main README](../../README.md#where-it-stands)
says what has been proven at the telescope.

It also solves a single frame of your own, given to `POST /api/solve` or to MCP's `solve_frame`.
The answer says where the frame points (RA/Dec, the constellation, the field of view), which
catalog stars it matched, and which Messier objects lie in and near the field; `GET /api/similar`
lists objects like one of them that are up now.

## Run it

From the repository root, with the page built first. The
[quick start](../../docs/guide/quick-start.md#before-you-start) lists what both builds need:

```sh
(cd crates/finder/web && npm ci && npm run build)
cargo run --release -p finder
```

Then open <http://127.0.0.1:8080>. The defaults are cedar's 10–30° database and its 21
sample frames; for your own camera, pass a database built for its field of view
([how to build one](../../docs/solver.md#build-a-pattern-database)):

```sh
cargo run --release -p finder -- --db my_camera.npz --samples ~/frames
```

| Flag | Default | Meaning |
|------|---------|---------|
| `--db PATH` | cedar's `default_database.npz` | Pattern database covering your camera's field of view. Repeat it to hold several (§ Several databases). |
| `--samples DIR` | cedar's `medium_fov` samples | Folder of sample frames, for `GET /api/samples` to list and `POST /api/solve` to take by name. |
| `--listen ADDR` | `127.0.0.1:8080` | Address to serve on. `0.0.0.0:8080` lets other devices connect; they must present the console token (§ The console token). |
| `--state DIR` | `$XDG_STATE_HOME/finder`, otherwise `~/.local/state/finder` | Folder holding the observing session in `session.json`. |
| `--imaging-dir DIR` | `imaging/` in the state folder | Folder for imaging frames. |
| `--simulate` | off | In-process simulator on a virtual clock, with an isolated session and pairing. |
| `--sim-start UTC` | now | Start the simulated night at `YYYY-MM-DDTHH:MM:SSZ`, optionally with fractional seconds. Requires `--simulate`. |
| `--mount-sky` | off | Draw each frame's stars from the real mount's encoders instead of the camera, for testing GoTo without a sky. Needs `--tube-alt`; not with `--simulate`. Do not push the tube by hand in this mode. |
| `--tube-alt DEG` | | The tube's altitude when the console starts, from a level, 0 to 90. Requires `--mount-sky`. |
| `--mount-sky-night UTC` | | Run the console on a night clock from `YYYY-MM-DDTHH:MM:SSZ`, so a daylight test can move the mount. The Sun guard then checks that clock's Sun. Requires `--mount-sky` and `--covers-on`. |
| `--covers-on` | off | Confirm that the mirror's cover and the finder's cap are on. Requires `--mount-sky-night`. |
| `--allow-host NAME` | none | DNS name the console answers, in addition to IP literals and `localhost`; any other name gets only `POST /api/stop`. Repeat for multiple names. |
| `--licenses` | | Print the third-party notices for the embedded page and data, and exit. |

### From a phone

The page is built for a phone at the telescope. Two ways to use one:

- **The laptop serves, the phone browses.** Run with `--listen 0.0.0.0:8080` and open
  `http://<the laptop's address>:8080` on the phone, on the same Wi-Fi. Under WSL2 the
  server is only reachable from Windows itself until WSL uses mirrored networking: add
  `networkingMode=mirrored` under `[wsl2]` in `%UserProfile%\.wslconfig`, then run
  `wsl --shutdown` and start it again. Windows may ask to allow the port through its
  firewall.
- **The phone does everything (Android).** In [Termux](https://termux.dev), install Rust
  and git (`pkg install rust git`), Node and `protoc`, clone the repository, and run the same
  two commands; the first build takes a while on a phone. Then open
  <http://127.0.0.1:8080> in the phone's browser. The server needs about 160 MB of memory.

The page asks once where you observe from, on Start: type the latitude and longitude and tap
**Save this place**, or tap **Use my location**. Browsers only share a location with pages
served over HTTPS or from the same device, so **Use my location** is there when the phone runs
the server itself.

### The console token

Every device other than the console's own machine must present the console token
before the console answers it. At its first start the console writes a new token,
twelve letters and digits in three groups such as `ABCD-EFGH-JKMN`, to `console-token`
in its state folder, readable by its owner only; it never prints the token. Read it
over your own ssh, for example with `cat ~/.local/state/finder/console-token`, or in
the folder the console's `--state` names. Or write your own token there, 8 to 64
letters and digits you can type from memory at the eyepiece, and start the console
again.

Pair the phone once, at home: start the console with `--listen 0.0.0.0:8080` and
`--allow-host` with its computer's `.local` name, open that name on the phone, such as
`http://<the computer's name>.local:8080`, and type the token into the prompt. Case,
dashes and spaces do not matter, and O reads as 0, I and L as 1. The browser keeps it
in a cookie for 400 days, for that name only, so a new address or name asks again. If
the phone cannot find the name, open the address the console's start line prints
instead. Then turn Red light on once; the page keeps it for the same name. Every page,
live stream and picture then works as it does on the console's own machine. Another
device's MCP client, or curl, sends the token as `Authorization: Bearer <token>`.

- Clients on the console's own machine are never asked for the token, an ssh tunnel to
  127.0.0.1:8080 among them.
- Every request but `POST /api/stop` must open the console at an IP address,
  `localhost` or a name given with `--allow-host`, from the console's own machine too.
- `POST /api/stop` and MCP's `stop` and `stop_all` stop the mount from any device and
  any web page, paired or not.
- A device that sends 10 wrong tokens within 60 s is answered 429 until the oldest of
  them is a minute old.
- To change the token, stop the console, delete `console-token` or write your own in
  its place, and start the console again; every paired browser then asks again.
- A browser sends the cookie to every service at the console's address, whatever its
  port, so run one console per address.
- The console listens on every network its computer joins, and it speaks plain HTTP,
  so the token crosses the air unencrypted on every request. Use it on a private
  network you trust, such as a phone's own hotspot, never on a public one.

## The page

The page at `/` leads through a night: **Start**, **Focus**, **Choose** and **Shoot** with a
camera in the focuser, **Start**, **Align**, **Choose** and **Look** with an eyepiece. It
follows the night by itself, says in one line what is going on, and offers one wide button for
what comes next. Red light, the telescope's parts and **Stop the telescope** are behind the
dots at its top right. [The tour](../../docs/console-tour.md) shows its screens, and
[`web/src/README.md`](web/src/README.md) says how it is put together and how it should look.

The page has that one address. The links that MCP's tools hand out open it at what they are
about: `/setup` at **Start**, or at **Align** when the eyepiece has to be lined up, `/imaging`
at the camera, `/tools` at the finder camera.

The console serves the newest 200 finished pictures on its disk; older ones stay there, in their
folders. The page keeps copies in the phone's own storage for when the telescope's computer is off:
of each target the photograph with the most light, and all of the last day. Of those the phone did
not see come, it fetches the best of the thirty latest targets. **Photographs**, under **Telescope
computer** behind the dots, lists what the console serves by night.
**Clean up** takes the glow out of one and sets how bright it is, on the phone alone: the stack's
own stretch and colour stay as they are.

Everything the page does goes through the [API](#api) below, and every phone and MCP client
sees the same night. Some of the API the page leaves to other clients: solving a frame of your
own, preview frames, centring from an imaging solve, the numbers that steer Track during a
stack, and setting by hand the finder camera's exposure, gain and threshold or the imaging
camera's binning and region. The page says when a camera was set by hand, and offers to put it
back.

## MCP clients

The console serves Streamable HTTP MCP at `/mcp` on the same port as the page.
On the laptop, clients in WSL and Windows can use `http://localhost:8080/mcp`.
The default `--listen 127.0.0.1:8080` is reachable only from this machine. MCP
reaches the LAN only with `--listen 0.0.0.0:8080`; a phone then uses
`http://<laptop-LAN-IP>:8080/mcp`. The page gives that address at the foot of
**Telescope computer**, behind the dots at its top right, or says there that MCP
answers only the computer itself. `GET /api/mcp` lists the URLs the console
serves, its allowed host names, and whether MCP is off or local only.

`--no-mcp` turns the endpoint off. `/mcp` accepts IP literals, `localhost`, and
the names given with `--allow-host`, just as the page's writes do. For example,
`--listen 0.0.0.0:8080 --allow-host laptop.local` accepts
`http://laptop.local:8080/mcp`. Names have no scheme or port, match exactly
ignoring ASCII case, and the flag may be repeated.

An MCP client on the console's own machine needs no token; another device's client
sends the console token as `Authorization: Bearer <token>` (§ The console token).
There is no console confirmation for MCP calls. Every moving tool runs
the page's guards: Sun guard, minimum altitude, cable wind and mount range checks,
plus the scope link's watchdog and tracking's safe endings. Direct axis moves
need a sync so the console can check their path on the sky. While something that an
MCP client began goes on, the page says “Asked for in the chat.” Its wide button is
**Stop** for as long as the telescope moves, and **Stop the telescope** is always
behind the dots; both end GoTo, direct axis moves and tracking.

The imaging camera has sixteen tools of its own, which do what its routes under
`/api/imaging` do (a seventeenth, for preview frames, follows the finder camera's
tools below):

- `get_imaging_camera` reads the imaging view: the state, the camera's
  description, its status, the settings in force and the latest imaging frame;
  with a stack the view carries its `stack` and `steering` parts.
- `set_imaging_camera` takes the same body as `PUT /api/imaging/settings` and
  answers the view, or the route's refusal as a tool error.
- `take_imaging_frame` takes no arguments, does what
  `POST /api/imaging/frame` does, waits until the frame is saved and answers the
  view with the frame's colour JPEG preview as an image block; an aborted or
  failed frame answers a tool error with its words. On a console that takes no
  imaging frames, `set_imaging_camera` and `take_imaging_frame` answer
  `this console takes no imaging frames` at once.
- `solve_imaging_frame` takes no arguments, does what
  `POST /api/imaging/solve` does, waits until the solve ends and answers the
  imaging view with the solve; a refusal or a failed solve answers a tool error
  with the route's or the solve's own words. When a failed solve has a readable
  log, it adds `the imaging solver's log: <log>` and the log's text, up to 8192
  bytes, cut at a line end and marked `the imaging solver's log is cut at 8192 bytes`
  when longer. On a console that takes no imaging frames it answers
  `this console takes no imaging frames` at once.
- `get_focus_reading` takes no arguments and reads the focus reading: the
  focus region, the focus record, and the reading, best, trend and verdict of
  the focus aid or the last focus check. Without imaging, while the camera is
  not ready or without a solver it answers the error a start would be refused
  with.
- `set_focus_aid` takes `on`, and with `on` true the same keys as
  `POST /api/imaging/focus`; it starts the aid as the route does and answers
  the focus view at once, or, with `check` true, waits until the check has
  ended and answers its verdict. With `star` true it also moves the mount at the
  sky's rate, and it can turn Track on: the console keeps the telescope
  following the sky where it points, as after the route (§ Focus), and leaves a
  Track that is on already as it is. A check, and the aid without `star`, turn no
  Track on. With `on` false it stops the aid as `DELETE /api/imaging/focus`
  does, and Track stays as it is. A refusal answers a tool error with the
  route's words.
- `list_calibration` reads the calibration library's master darks and master flats, the set being taken and what matches the latest imaging frame, as `GET /api/imaging/calibration` does.
- `take_darks` takes the body of `POST /api/imaging/calibration/darks`, including `anyway`, and answers once the set has started; read its progress with `list_calibration`.
- `take_flats` takes the body of `POST /api/imaging/calibration/flats`, including `darks` and `anyway`, and answers once the step has started; read its progress with `list_calibration`.
- `set_stacking` takes `on` to start or stop the live stack as the page does, with `reject`, `focus_gate`, `gains`, `stretch` and `subs` on a start, and `gains`, `stretch` and `subs` on a running stack; it answers the stack's view or the route's refusal as a tool error.
- `get_stack` reads the stack's state, counts and dropped subs by reason, with its picture as a colour JPEG at most 1024 wide when it has one, or `{"state":"none"}` before any stack.
- `set_steering` takes any of `on`, `smear_px`, `step_share` and `rate_share`, as `PUT /api/imaging/steering` does, and answers the imaging view or the route's refusal as a tool error.
- `start_imaging_run` moves the telescope to the session's target and starts an imaging run as `POST /api/imaging/run` does, with optional `subs`, `duration_s` and `keep_subs`; it is rate-limited and logged, and answers at once in `slewing`.
- `stop_imaging_run` ends the run and saves its stack as `DELETE /api/imaging/run` does; it answers once the run has ended, and stops the mount only while the run still slews. Use `stop` to stop the mount at any time.
- `continue_imaging_run` takes `anyway`: false checks focus again from `focus_pause`, true goes on unchecked, as `POST /api/imaging/run/continue` does. An MCP client with nobody at the focuser should ask the observer or pass true.
- `get_imaging_run` reads the run's view, including its state, message, warnings, focus verdict, centring offset, sub counts and ending; it answers null before the first run. Read it every few seconds until `ended`; a `focus_pause` needs `continue_imaging_run` within 15 minutes.

Both taking tools answer a refusal as a tool error with the route's words. On a
console that takes no imaging frames they answer `this console takes no imaging
frames` at once, before reading their arguments; `list_calibration` answers
`{"masters":[]}` there.

The finder alignment has two tools:

- `get_finder_alignment` takes no arguments and reads `{"align": ...}`: the
  finder alignment's state and its last imaging frame, with where the imaging
  camera's centre lies from the finder camera's centre, whether it is done and
  the aim point's word for that frame; `align` is null before the first start.
- `set_finder_alignment` takes `on`, and with `on` true optionally `exposure_ms`;
  it starts or stops the finder alignment as `POST` and `DELETE /api/imaging/align`
  do and answers `{"align": ...}`, or the route's refusal as a tool error. It moves
  nothing: the observer turns the ring screws, with Track off, and an MCP client
  says which way. With Track off a long ask trails the stars, so it shortens a
  longer ask to the limit of 8.8″ of sky, and `asked_ms` and `warning` say what was
  asked and what is used.

On a console that takes no imaging frames both answer `this console takes no
imaging frames` at once, before reading their arguments.

The finder camera's focus aid has two tools:

- `get_finder_focus` takes no arguments and reads `{"focus": ...}`: the finder
  camera's focus aid, its readings in the finder camera's pixels, the best so
  far, the trend and `found`; `focus` is null before the first start.
- `set_finder_focus` takes `on` and nothing else; it starts or stops the aid as
  `POST` and `DELETE /api/finder-camera/focus` do and answers `{"focus": ...}`,
  or the route's refusal as a tool error. It moves nothing and changes no
  setting of the observing session: the observer turns the focuser.

The page's nudge arrows have one tool:

- `nudge` takes `direction` (`up`, `right`, `down` or `left`), `step` (`fine` or
  `coarse`) and `view` (`mount`, `finder_camera` or `imaging_camera`) and nothing
  else, as `POST /api/mount/nudge` does. It moves a real telescope one step, is
  rate-limited and logged, and answers `up_arcsec`, `right_arcsec` and `moved`
  (`axes` or `track`), or the route's refusal as a tool error.

Preview frames have one tool:

- `take_preview_frame` takes no arguments, does what `POST /api/imaging/preview`
  does, waits until the frame is shown and answers the imaging view with the
  frame's colour JPEG preview and its crop as two image blocks. Nothing of it
  is saved. It is refused as `take_imaging_frame` is, with the same words, and
  an aborted or failed frame answers a tool error with its words.

Centring from an imaging solve has one tool:

- `centre` takes nothing, to centre the session's target, or `frame_id`, `x`
  and `y` together, to centre that pixel of that imaging frame, as
  `POST /api/imaging/centre` does. It moves a real telescope with Track on, is
  rate-limited and logged, and answers `frame_id`, `offset_arcsec` and `moved`
  (`track`), or the route's refusal as a tool error.

The status has one tool:

- `get_status` takes no arguments and reads `{"status": ...}`, as
  `GET /api/status` does without a query: every part of the rig, each row's
  state and words (§ Status).

The accessories have three tools (§ Accessories). Each answers the list as
`GET /api/accessories` does, or the route's refusal as a tool error. The two that write
take an `id`, which may be left out while there is only one that they can be about:

- `get_accessories` takes no arguments and reads the list. The box runs the heaters by
  itself, also while its `state` is `waiting`, and `get_status` has the words for each
  `problem`.
- `set_dew_heaters` takes `auto` true, or `percent` with whole numbers from 0 to 100 by
  socket, as `PUT /api/accessories/{id}/dew` does. It is for when the observer asks: a
  level set by hand stays until `auto` is set again. It is not rate-limited, for it moves
  nothing.
- `set_accessory` takes exactly one of `names`, `use` true, `forget` true and `tonight`:
  what each socket warms, another try, forgetting one that is not plugged in, and leaving
  one out for the night, as the routes under `/api/accessories/{id}` do.

A planet is a target by its name: `set_target` and `set_session` take `Saturn`
as they take `M42`, `search_targets` lists the planets whose name the query
begins first, and `get_guidance`, `goto_target` and `set_tracking` treat a planet
as any target, at its place at the moment (§ Planets).

A sky position is a target too: `set_target` and `set_session` take
`05h33m -05d03m` or `M42 34' W 20' N`, as does a `set_imaging_plan` item's
`target`, and `search_targets` answers such a query with that position first
(§ Sky positions).

The setup checklist has ten tools:

- `setup_status` reads the kind, steps, next step, counts and named resets,
  as `GET /api/setup` does.
- `setup_next_step` reads the next step, its procedure's tools, whether the
  observer's hands are needed and a link that opens the page there.
- `get_overrides` reads the finder camera's settings, recommended values,
  overrides, latest automatic values and the focus aid's hold, as
  `GET /api/overrides` does.
- `set_session_kind` takes `kind` (`visual` or `imaging`) and optional `stop`,
  as `PUT /api/setup/kind` does, and answers the checklist. A switch with
  `stop: true` stops the imaging lease's holder first, the run saving its stack.
- `set_setup_step` takes `step` and `action` (`skip`, `unskip`, `keep`, `redo`,
  or on `equipment`, `push_to_only` and `with_mount`), as
  `POST /api/setup/steps/{id}` does, and answers the checklist.
- `reset_setup` takes `what`: `setup` re-opens the steps and clears nothing; `aim_point` forgets the aim point and its aim readings; `optics` re-opens the focus and line-up steps and sets aside their kept results and the master flats made until then.
  It answers the checklist, as `POST /api/setup/reset` does.
- `set_override` takes `setting` (`finder_camera.exposure_ms`,
  `finder_camera.gain` or `finder_camera.sigma`) and `value` (a number, or
  `"auto"` for exposure or gain), and answers the observing session, as
  `PUT /api/session` with `camera_settings` does.
- `clear_override` takes `setting` and returns it to its recommended value,
  answering the overrides as `DELETE /api/overrides/{setting}` does.
- `set_aim_point` takes `frame_id` of a star frame whose preview the console
  still holds, such as `get_pointing`'s, and `x`, `y`, a pixel of the finder
  camera's frame. Centre a bright star in the eyepiece first; it chooses the
  nearest star within 10 pixels and answers the observing session, as
  `POST /api/aim` does. Read `get_pointing` again if the preview is no longer held.
- `start_second_sync` takes no arguments and needs tonight's first sync. It
  starts the guarded GoTo a quarter turn or more round in azimuth to fit the
  base tilt, as `POST /api/model/second-sync` does, answering `{"started":true}`.
  It is rate-limited and logged. Each acting tool refuses with its route's words.

The imaging plan has tools of its own:

- `set_imaging_plan` takes `items`, as `PUT /api/imaging/plan` does, a `mosaic`
  included (§ A mosaic), and answers `{"plan": ...}`; an empty list clears the plan
  and answers `{"plan": null}`. It is rate-limited and logged.
- `get_imaging_plan` takes no arguments and reads `{"plan": ...}`, or null before
  any plan, as `GET /api/imaging/plan` does. While a plan runs, `stop_imaging_run`
  ends it and rests the telescope if the plan is set to rest at its end
  (`rest_at_end`), `set_stacking` off is refused, and `stop` ends it with nothing
  moved.
- `start_imaging_plan` starts the plan as `POST /api/imaging/plan/start` does,
  with an optional `anyway` and an optional `carry_on`, which starts an ended plan
  again with what is stacked (§ Carrying on); with a session kind set and a setup
  step it needs not done, it first answers `started` false with warnings and starts
  nothing, and call it again with `anyway` true to go on, `carry_on` as before.
  What refuses the start comes before any warning. It is rate-limited and logged.
  While a plan runs, `stop_imaging_run` ends it and rests the telescope if the
  plan is set to rest at its end (`rest_at_end`), `set_stacking` off is refused,
  and `stop` ends it with nothing moved.
- `stop_imaging_plan` takes `rest` and stops the plan as
  `POST /api/imaging/plan/stop` does: ask the observer whether to rest the telescope
  before calling, and when the plan's `rest_at_end` is false the observer chose
  no rest, so send `rest` false unless the observer asks for the rest. It is
  logged and never rate-limited. While a plan runs,
  `stop_imaging_run` ends a running plan, which then rests the telescope if it is set to, while `stop` ends it with nothing moved.

### MCP under WSL2: portproxy or mirrored mode

Under WSL2's default NAT networking, the address the console gives for `/mcp` is WSL's
own, not the laptop's LAN address, and the phone cannot reach it directly. Run the console
with `--listen 0.0.0.0:8080`, then choose either Windows portproxy or WSL mirrored
networking. Both carry the page and `/mcp` on the same port and preserve `Host`.

For NAT, find WSL's IPv4 address with `hostname -I` in WSL, then run in an
administrator PowerShell, replacing the two example addresses with WSL's current
IPv4 address and the laptop's LAN IPv4 address:

```powershell
netsh interface portproxy add v4tov4 listenaddress=192.168.1.20 listenport=8080 connectaddress=172.24.1.2 connectport=8080
New-NetFirewallRule -DisplayName "Finder console MCP" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8080 -Profile Private -RemoteAddress LocalSubnet
```

Scope the Windows firewall rule to the local subnet (`LocalSubnet`): portproxy
hides the peer address, so the console sees the proxy rather than the phone and
cannot enforce the original peer's LAN membership. Update portproxy if WSL's
address changes. On the phone, paste `http://192.168.1.20:8080/mcp` (using the
laptop's LAN address), or the allowed `laptop.local` URL.

Alternatively, on Windows 11 22H2 or later, put this in Windows'
`%UserProfile%\.wslconfig`, then run `wsl --shutdown` and restart WSL:

```ini
[wsl2]
networkingMode=mirrored
```

Allow TCP 8080 through the Hyper-V firewall in administrator PowerShell, replacing
`192.168.1.0/24` with your LAN subnet:

```powershell
New-NetFirewallHyperVRule -Name "FinderConsoleMcp" -DisplayName "Finder console MCP" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 8080 -RemoteAddresses 192.168.1.0/24
```

Use the laptop's LAN address in the phone's `/mcp` URL. Windows localhost still
works for clients on the laptop. Microsoft's [WSL networking guide](https://learn.microsoft.com/en-us/windows/wsl/networking)
describes NAT forwarding and mirrored networking; its [Hyper-V firewall guide](https://learn.microsoft.com/en-us/powershell/module/netsecurity/new-netfirewallhypervrule)
describes the firewall rules.

## Status

`GET /api/status`, and the MCP tool `get_status`, read every part of the rig at
once, in groups: the scope node, the mount, the finder camera, the imaging
camera, the accessories, MCP, and the console. Each row has a `state`, `up` (working), `look`
(working, but worth a look) or `down` (not working), `words`: what it is doing,
or what to try, and, when it is not up, a `short` word for where there is little
room. A camera's row also has its `model`, as the camera describes itself. Each
group has its worst row's `state` and `short` word. The status's own `state` is
the worst row's, and `summary` counts the rows, such as `14 up · 1 to look at ·
nothing down`. A row is absent when the rig has no such part, and a part reached
through a scope node that is not connected is down with the words `No scope node`.

One rule decides every row: a part is down when it cannot do its next job by its
own measure, a look when it reports trouble itself or will reach its own limit
within the hour, and up otherwise. Numbers are shown, not judged: the temperature
is the firmware's to judge, through its throttled bits on the power row.

Each reading is taken beside what it reads. The scope node reads the computer it
runs on through the scope link's health service, and the console asks for that
every 10 s (crates/scope-node/README.md § The health service): the firmware's
throttled bits, the temperature, the free space of the node's data folder,
whether its clock is synchronised, the INDI servers its config names, and the UPS
board's power source and charge. The console reads its own parts. What only the
viewer can measure, it hands in with its read:
`round_trip_ms`, the round trip of its previous read, and `device_time`, its own
clock in Unix seconds. `get_status` has neither, so it has no row for the device
and compares the clock with nothing.

| Row | Look | Down |
|-----|------|------|
| Power | a low voltage, a capped speed, throttling or the soft temperature limit now, or since the computer started unless seen at boot | never |
| Power source | on battery | never |
| Storage | under an hour of the imaging camera's frames at the exposure in force | no room for one frame |
| Clock | the scope node's clock not synchronised | never |
| INDI server | a named device not answering | the server not answering |
| Mount | reset since the scope node started | not answering |
| Finder camera | a setting outside its range | no star frame for its exposure and 5 s |
| Star database | no solve for 30 s, or a field outside 5 % of the database in use's range | never |
| Imaging camera | its cooler on, and its reading no nearer for 3 minutes while more than 3 °C above the set point, or that far below it with the cooler drawing power | not answering |
| Imaging solver | none set up | its program or its database not found |
| Accessory | not answering, without its driver or its air sensor, a dew heater without current, or one that is off when dew is likely | never |
| MCP | its latest request refused | never |
| This device | a round trip of 500 ms or more | never |
| Site | not set | never |

The scope node is down while it is not connected. An accessory has no row while the
scope node is not connected, and is never `down`. It has none either while it is not
plugged in, unless it has a problem (§ Accessories). The temperature and the console
are up whenever they are read; MCP turned off with `--no-mcp` reads `Off`.
Throttled bits already set when the node first read them within a minute of the
computer's boot are said and leave the power row up.
No row names a network, an address or a
host, and a camera's error text is never repeated.

## Accessories

An accessory is what is plugged into the scope node's computer besides its cameras and
the mount. The dew heaters are the first kind: a Pegasus Pocket Powerbox Micro, with an
air sensor and two heaters that it runs by itself
([scope node README](../scope-node/README.md), Accessories). Four rules hold for them
and for every later kind:

1. **Plug it in, and that is all.** The node knows a device by its USB name. Nobody types
   a port, a driver, an address or a line of a settings file.
2. **Ask once, and only what nobody can know but the owner.** Everything works before it
   is answered.
3. **An accessory that is missing or silent never holds up a night.** It is no part of the
   equipment step, on Status it is at worst a `look`, and nothing waits for it to come
   back.
4. **One press leaves it out for the night.** The console then neither connects it nor
   speaks of it until the next day. What the thing does by itself goes on. The night is
   over at the first solar noon that comes six hours or more after that was said, so that
   said in the morning it holds for the coming night, or after eighteen hours without a
   site.

The console asks the node for its list every 5 s, and each accessory that is ready for its
readings. `GET /api/accessories` lists every one of a kind the console knows that it has
ever seen, until somebody has it forgotten, in the order in which it first saw them. One
of another kind is not listed and never connected. Each has a `state`:

| State | When |
|-------|------|
| `left_out` | somebody does not want it tonight (rule 4), whatever else holds |
| `no_link` | the scope node is not connected, or has not answered for 15 s |
| `not_plugged_in` | the node does not list it |
| `waiting` | it is plugged in and not in use yet, or somebody had it tried again: the console connects it once the telescope rests |
| `starting` | it is being connected, or has not been read yet |
| `ready` | it is read; the only state with readings, never older than 15 s |
| `not_answering` | it does not answer, its driver is not on the node's computer, or the console does not connect it by itself any more |

**When the console connects one.** By itself, once each time it is plugged in, and only
once the telescope has rested for 10 s, because connecting a box can cost the node's
computer its USB, and a photograph with it. At rest means: no GoTo, no Track, no move or
nudge, no second sync, no imaging run, and an imaging camera that nobody holds and that
takes no frame. A night's list, the imaging plan, counts as work from its start to its
end, also while it waits for its hour or is paused. Until then the box warms just the
same.

**How often.** The console starts one accessory at most three times in any six hours, and
counts from the moment it asks the node, whatever comes of it. The count begins anew with
the console. One that falls silent is not started again: it is read again as soon as it
answers. One whose start was under way when the computer or the link went down is not
started by itself again until it has been unplugged and plugged in once more, because that
start may be what took the computer down.

**Try it again.** `POST /api/accessories/{id}/use` has it started once more, however often
that was. It too waits until the telescope has rested for 10 s.

**What is kept.** The console keeps each accessory in `accessories.json` in the state folder,
beside `session.json` and never in it: its kind and model, its names, whether somebody has
seen it, when it was left out, and whether a start is under way. That last one is written
before each start, and without it no start is sent. A file that cannot be read stops
nothing: the console says so on stderr, puts it aside as `accessories.json.bad` and
remembers nothing.

**What each socket warms.** Somebody says it once, with `names` by socket: up to 24 letters,
or an empty name for a socket on which nothing hangs. Status then says `Heater A (Secondary
mirror)`, and a heater with an empty name never has a problem.

**Setting the heat.** `PUT /api/accessories/{id}/dew` sets a level for one heater or for
both, or has the box run them by itself again, whatever the telescope is at. A level set by
hand stays until somebody sets the heat to automatic. The console sets one accessory once
at a time, gives the node 35 s for it, and answers once the box itself shows what was asked.
When the node says that the box did not take it, or does not answer in time, the console
reads the box once more: what was asked may stand after all, and otherwise the answer says
what stands instead.

**What is wrong.** The console judges that once, for the page, Status and the chat. An
accessory has at most one `problem`, the first of these that holds, and none while it is
`waiting` or `starting` or the scope node is not connected. One that is left out has none
but `vanished`, which is about the computer it was plugged into:

| Problem | When |
|---------|------|
| `vanished` | it went away within 30 s of a start and before it was ready; until it is plugged in again, or for 8 hours after that start |
| `no_driver` | its driver is not on the node's computer |
| `held` | it is plugged in, and the console does not connect it by itself any more: it has had its three starts, or its last one may have taken the computer down |
| `gone` | it is not plugged in or does not answer, and was read less than 8 hours ago |
| `no_answer` | it is plugged in and does not answer |
| `no_air` | dew heaters: every reading of the last minute was without the air sensor |
| `no_current` | a heater at 45 % or more had no current for a minute, by the level as the box reports it, not rounded |
| `off` | a heater is at 0 % by hand, and dew is likely |

The last two name the heaters in `sockets`. Under 45 % the box may read no current from a
heater that warms, so one that was found without current stays `no_current` until it draws
some, until it has been under 45 % for ten minutes, or until the box is not `ready` any
more. More than 30 s between two readings start the minute again.

**When dew is likely.** From the first reading with the air 5 °C or less above the dew point
until one with it more than 6 °C above it: `likely` in `dew`. Without a reading of the air
nobody can tell, and it is false. After more than 30 s without one it starts anew.

## Red light

**Red light**, behind the dots at the page's top right, turns the whole page, pictures
included, into dim red, to keep your eyes dark-adapted: nothing on it is brighter than
`#e00000`. Each phone remembers it for itself. A photograph up close is the one exception:
turn **Color** on there and it shows its own colors until you turn that off or close it.

## How it works

- `src/solve.rs` runs one frame as cedar does: color turned to gray with PIL's weights, stars
  detected with cedar-detect's settings (rows levelled, hot pixels rejected), a solve from the
  brightest 30. The conversion and the settings come from the library
  (`star_detection::gray`, `plate_solver::DetectParams::cedar()`), which `solve_image` uses
  too, so both give the same answer. A test checks every sample frame against cedar's own answers: 19 of the 20
  that solve land within 0.3″ of cedar, and the last within 4.2″. It then places the matched
  stars, the brightest unmatched catalog stars and the Messier objects on the frame, using the
  solver's own attitude and lens model; another test checks that every matched star's catalog
  position lands back on the star it was matched to.
- `src/constellation.rs` finds the constellation from the IAU boundaries, after precessing
  to their B1875 equinox. `src/catalog.rs` holds the Messier list and ranks "something like
  this" by kind, then by whether it is up for your site, then by how far you would slew.
- `src/api.rs` serves the JSON API and the page. One solve runs at a time, and a request
  waits for its turn before its upload is read, so queued uploads don't pile up in memory.
  Uploads are capped at 32 MB, must arrive within 30 seconds, and are decoded with size
  limits.
- The page is a React + TypeScript + Vite app in `web/`. Its production build,
  `web/dist/`, comes from `npm run build` and is not committed. A release binary embeds it
  at compile time, so build the page first; a debug binary reads it from disk. `cargo`
  compiles the crate without it, so Rust-only work never needs Node, but such a binary
  serves no page and says so when it starts.

The page and data compiled into the binary include third-party works (React, the Archivo
font, the Messier list from OpenNGC, the constellation boundaries from Astropy), each under
its own license: see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md), which
`finder --licenses` also prints, and [`data/README.md`](data/README.md) for how the data was
extracted.

## Change the page

```sh
cd crates/finder/web
npm install
npm run dev     # http://localhost:5173, hot reload; run `cargo run -p finder` alongside it
npm test        # the unit tests
npm run build   # writes web/dist (not committed); a release build of finder embeds it
npm run e2e     # the browser tests, on the release binary and its simulated telescope
```

Build the page before `cargo build --release -p finder`, or the binary serves no page.
`npm run e2e` builds it itself.

[`web/src/README.md`](web/src/README.md) says how the page is put together, how it should look
and how it speaks. The API's types are in `web/src/api.ts`, which mirrors the Rust structs
behind the routes in `src/api.rs`. Change both together.

## Several databases

A pattern database covers one range of fields: cedar's covers 10–30°, and a camera behind
a guide scope sees about 2°, which needs a database built for it from a deeper catalog.
Give `--db` once for each database the console should hold, in the order it should try
them:

    finder --db narrow_2deg.npz --db default_database.npz

Every database is loaded when the console starts, and each is named by its file name
without `.npz`; two with the same name are refused. While a frame has no field estimate,
on the first frame and after three failed solves in a row, the console tries the
database in use and then each of the others in the order given, until one solves. It
then uses the database whose range holds the solved field: the one that solved if it
does, otherwise the first given that does, otherwise the one that solved. With an estimate it
solves only with the database in use. So when the lens changes, the next three frames
fail against the old field, the fourth solves without an estimate, and from the fifth the
console uses the database that fits the new field. An uploaded frame is tried the same
way and does not change the database in use.

`GET /api/session`'s `field` names the database in use, its range and why in `database`
(`only`; `first`, before anything has solved; `field`, the solved field lies in its
range; or `solved`, it solved a field that lies in no database's range), and lists every
database in `databases`; `db_min_fov_deg` and `db_max_fov_deg` are the range of the one
in use. A solve report names in `database` the database that solved the frame, or the
last one tried. MCP's `get_session` and `solve_frame` answer the same. With one `--db` the
console works as before.

The simulator of `--simulate` and the drawn sky of `--mount-sky` take their stars from the
first database given. Every database is held in memory: about 115 MB for cedar's, and
about 1.7 GB for a 2° database built from Tycho (an estimate).

## API

| Route | Answer |
|-------|--------|
| `GET /api/health` | The first database's properties, every database's name and properties in `databases`, and how many samples there are. |
| `GET /api/samples` | The sample frames: `[{name, label}]`. |
| `GET /api/samples/{name}` | A sample frame's file. `…/thumb` is a 320-pixel JPEG preview. |
| `POST /api/solve` | Multipart: an `image` file or a `sample` name, and optionally `fov`, `fov_max_error`, `distortion`, `bin`, `sigma`, `stars`, `timeout_ms` (the `solve_image` flags). Answers a `SolveReport`. |
| `GET /api/similar?id=M42&lat=&lon=&time=` | Objects like `id`, best first. With `lat`/`lon` (degrees, east positive) and optional Unix `time`, each has its altitude and whether it is up. |
| `GET /api/session` | One shared observing session: `{site, min_alt_deg, target, pointing, time}`. |
| `PUT /api/session` | JSON partial edit: `{site?, min_alt_deg?, dead_zone?, centre_idle?, target?}` (`dead_zone`: 1 to 10, run-only; `centre_idle`: 2 to 12, run-only). Answers the updated observing session. |
| `POST /api/track` | JSON `{"on":true}` or `{"on":false}`, with optional boolean `here` (default false); other fields are refused. `{"on":true,"here":true}` holds the J2000 place of the finder camera's latest live solve at once, whatever the selected target, with no GoTo; its Track `target` is a place (`id` `here`, `code` and `kind` `Place`, `"family":"star"`). It first refuses an active imaging run or a running GoTo, then applies the same mount, sync, site, Sun and pointability guards and refuses no live solve (including an uploaded frame) or one more than 5 console seconds old. A refusal changes nothing. With `on` false, `here` changes nothing. Answers 200 with the session; on refusal, 409 with a JSON `error`. Track on without `here` true while it follows a push by hand sends the telescope back to the target. Same-origin writes only. |
| `POST /api/record` | JSON `{"on":true}` or `{"on":false}`. Start or stop a recording; answers 200 with the session, 409 or 500 with a JSON `error`. Same-origin writes only. |
| `POST /api/record/raw` | JSON `{"frames":N}`, N from 1 to 10. While recording, save the next N star frames' 8-bit pixels as `raw-<id>.png`; progress is `recording.raw` in the session. Needs a scope node built with 025. Refused while the mount moves. Same-origin writes only. |
| `GET /api/status` | `{"status": ...}`: every part of the rig at once, each row's `state` (`up`, `look` or `down`) and `words`, in groups, with the counts (§ Status). The query may hold `round_trip_ms`, a whole number of milliseconds, and `device_time`, Unix seconds, and nothing else; else 400 with a JSON `error`. |
| `GET /api/accessories` | `{"accessories": [...]}`: what is plugged into the scope node's computer besides its cameras and the mount (§ Accessories). Each has its `id`, `kind` (`dew_heaters`), `model`, `state`, `seen`, whether somebody has looked at it, and, once it was read, `read_at`, the console's time of the last good reading in Unix seconds, and `problem`, absent when all is well: its `kind` and, for `no_current` and `off`, the `sockets` it is about. One that is `ready` has its readings, for dew heaters `dew`: `auto`, whether the box runs them by itself; `air_c`, `humidity` (percent) and `dew_point_c`, absent without an air sensor; `likely`, whether dew is likely; and `heaters`, each with its `socket`, `percent`, `amps` and, once it was given one, `name`. Empty without an accessory, without a scope node and with one built before 099. |
| `PUT /api/accessories/{id}` | JSON with `names`, `seen` or `tonight`, or several of these; other fields are refused. `{"names":{"A":"Secondary mirror"}}` says what a socket warms, in up to 24 letters, and an empty name that nothing hangs there; a socket left out keeps its name. `{"seen":true}` says that somebody has looked at it. `{"tonight":false}` leaves it out for the night, and `{"tonight":true}` takes that back. Answers 200 with the list, 400 with a JSON `error` and nothing changed, 404 for an unknown id, 409 `it has not been read yet` for `names` before its first reading since the console started, or 500 when it could not be written down. Same-origin writes only. |
| `POST /api/accessories/{id}/use` | JSON `{}` or no body. Have it started once more, once the telescope has rested for 10 s; one that is ready or starting is left as it is. Answers 200 with the list, 404 for an unknown id, or 409 with `it is not plugged in`, `it is left out for tonight` or `the scope node is not connected`. Same-origin writes only. |
| `PUT /api/accessories/{id}/dew` | JSON `{"auto":true}`, or `{"percent":{"A":50}}` with whole numbers from 0 to 100 by socket; other fields are refused. Set the dew heaters to automatic, or by hand; a socket left out keeps the level it has, also when it was automatic until then. Answers 200 with the list once the box shows it, which may take half a minute; 400 with a JSON `error`; 404 for an unknown id; 409 with `the dew heaters are read once the telescope rests`, `the dew heaters are just starting, try again in half a minute`, `the dew heaters don't answer`, `the dew heaters are not plugged in`, `the dew heaters are left out for tonight` or `the scope node is not connected`; or 502 with what stands instead, such as `It didn't take that. It is still at 60% and 100%`. Same-origin writes only. |
| `DELETE /api/accessories/{id}` | No body. Forget one that is not plugged in, with its names; plugged in again, it is new. Answers 200 with the list, 404 for an unknown id, 409 with `unplug it first` or `the scope node is not connected`, or 500 when it could not be written down. Same-origin writes only. |
| `GET /api/imaging` | The imaging camera the paired scope node relays: `state`, one of `off` (this console takes no imaging frames), `no_link`, `no_service` (the node was built before 030), `no_camera`, `error` and `ready`; with `error`, the node's words as `error`; with `ready`, the camera's `camera` description, its `status`, and the `settings` in force. |
| `PUT /api/imaging/settings` | JSON partial edit of `exposure_ms`, `gain`, `offset`, `binning`, `roi` (a region or null for the whole sensor), `cooler_on`, `set_temp_c`, `forward_kib_per_s` (a whole number from 64 to 1048576 KiB/s, or null for no limit) and `save_at_node`. Answers 200 with the imaging view; 400 with a JSON `error` for a value the console or the camera refuses, 403 for a foreign origin, 415 for another content type, 409 while the state is not `ready` or an exposure is in progress, and 502 with `the scope node did not apply the settings: <message>` when the node's call fails otherwise. Same-origin writes only. |
| `POST /api/imaging/frame` | No body. Take one imaging frame with the settings' `exposure_ms` and the purpose `frame`, receiving the samples on the imaging connection while the mount keeps tracking, and save them untouched as a FITS file. Answers 200 at once with the imaging view, whose `frame` is the exposure just asked for, `exposing`; the frame moves on through `receiving` to `saved`, `failed` or `aborted`, each state read from `GET /api/imaging`. 409 with the state's words while the state is not `ready`, and 409 `an exposure is already in progress` while a frame is `exposing` or `receiving`. Same-origin writes only. |
| `POST /api/imaging/abort` | No body. Abort the exposure in progress through the node's `AbortExposure`, or stop a frame still being received, ending it `aborted`; answers 200 with the imaging view, and with nothing in progress answers 200 and changes nothing. A node that does not answer the abort within 5 s is given up on: the frame ends `aborted` and the call answers then. While an imaging plan runs it answers 409 `an imaging plan is running: stop it first` and aborts nothing: Stop ends the plan. Same-origin writes only. |
| `POST /api/imaging/preview` | No body. Take one preview frame, as `POST /api/imaging/frame` takes one and with its refusals and words, but save nothing of it, at the console or at the node: its `frame` has the purpose `preview` and ends `shown`, with its `preview` and `crop`. Same-origin writes only. |
| `GET /api/imaging/frames/{id}/crop.jpg` | The crop of the preview frame with this id, or a Rough focus frame's close-up, 200 × 200 cells around its brightest part, one pixel a cell, `image/jpeg`, while it is among the last eight crops; 404 with `the console no longer holds that crop` otherwise, and 400 for an id that is not a number. |
| `GET /api/imaging/frames/{id}/preview.jpg` | The colour JPEG preview of the saved or shown imaging frame with this id, `image/jpeg`, while it is among the last eight given one; 404 with `the console no longer holds that preview` otherwise, and 400 for an id that is not a number. A saved frame's view carries the route as `preview`; a frame whose preview cannot be made, such as a mosaic with no whole 2 × 2 cell, is saved with no `preview`. |
| `POST /api/imaging/solve` | No body. Solve the latest saved imaging frame with the imaging solver; answers 200 with the imaging view, whose `solve` goes from `solving` to `solved` or `failed`, or 409 with a JSON `error`. Same-origin writes only. |
| `POST /api/imaging/focus` | JSON `{}` or any of `star`, `check`, `find`, `tile` (`{col, row}`, each 0 to 2) and `exposure_ms`. With `star: true`, follow one focus star in a window, and keep the telescope following the sky where it points until the aid ends (§ Focus), which `focus.aid.follow` reports and the answer does not wait for; `star` cannot go with `check`, `find` or `tile`. Otherwise start the focus aid on the focus region, or with `check` a focus check that stops by itself with a verdict; answers 200 with the imaging view, whose `focus.aid` reports it, or 400 or 409 with a JSON `error`. Same-origin writes only. |
| `POST /api/imaging/focus/pick` | JSON `{}`. Pick another star while Fine; answers 200 with the imaging view, or 409 `no focus star is being followed`. Unknown keys answer 400. Same-origin writes only. |
| `POST /api/imaging/collimation` | JSON `{}`. Start the collimation check (§ Collimation); answers 200 with the imaging view, whose `collimation` reports it, or 409 with a JSON `error`. Same-origin writes only. |
| `DELETE /api/imaging/collimation` | No body. Stop the check, wait until the imaging camera is free and its settings are back, and answer 200 with the imaging view. With nothing running it changes nothing. Same-origin writes only. |
| `DELETE /api/imaging/focus` | No body. Stop the focus aid; an observer's stop while Fine waits for the field read. Put the imaging settings back and answer 200 with the imaging view. Same-origin writes only. |
| `POST /api/imaging/align` | JSON `{}` or `{"exposure_ms": N}`. Start the finder alignment; answers 200 with the imaging view, whose `align` reports it, or 400, 409 or 415 with a JSON `error`. Same-origin writes only. |
| `DELETE /api/imaging/align` | No body. Stop the finder alignment, put the imaging settings back and answer 200 with the imaging view. Same-origin writes only. |
| `GET /api/finder-camera/focus` | `{"focus": ...}`: the finder camera's focus aid, null before the first start. |
| `POST /api/finder-camera/focus` | JSON `{}`. Start the finder camera's focus aid; answers 200 with `{"focus": ...}`, or 400, 409 or 415 with a JSON `error`. Same-origin writes only. |
| `DELETE /api/finder-camera/focus` | No body. Stop it and answer 200 with `{"focus": ...}`. Same-origin writes only. |
| `GET /api/imaging/calibration` | The calibration library: `masters`, the `set` being taken, what would `match` the latest imaging frame, and `error` when the library's index is unreadable. |
| `DELETE /api/imaging/calibration/{id}` | Remove a master dark or master flat and its files, or stop or drop the set with that id. Answers 200 with the calibration object, 404 for an unknown id. Same-origin writes only. |
| `POST /api/imaging/calibration/darks` | JSON `{"count":N}`, N from 3 to 64. Cover the telescope first. Takes one offset frame and N darks at the settings in force, checks that they are dark, and adds their master dark and its bad-pixel map; progress is `set`. `"anyway":true` takes them whatever the check says. Same-origin writes only. |
| `POST /api/imaging/calibration/flats` | JSON `{"count":N,"label":"..."}` with a flat panel lit: finds the exposure and takes N flats. Then, with the telescope covered, `{"darks":true}`, with `"anyway":true` to pass the dark test: takes their darks and adds the master flat. Same-origin writes only. |
| `POST /api/imaging/stack` | JSON object, every key optional: `reject`, `focus_gate`, `gains` (three numbers from 0.1 to 10), `stretch` (1 to 1000), `subs` (a whole number from 1 to 100000: end at that many stacked). Start the live stack; on a running stack, change `gains`, `stretch` and `subs`. Answers 200 with the imaging view, 400 or 409 with a JSON `error`. Same-origin writes only. |
| `DELETE /api/imaging/stack` | No body. Stop the live stack and save it; answers 200 with the imaging view once its files are written: `stack.json`, and with a sub stacked `stack.fits`, `stack.png` and `stack.jpg`; `stack.save_error` when they could not be. On a node that has stopped answering, the abort of the sub in flight is given up after 5 s and the stop answers then. While an imaging plan runs it answers 409 `an imaging plan is running: stop it first` and stops nothing: Stop ends the plan. Same-origin writes only. |
| `GET /api/imaging/stack/preview.jpg` | The stack's latest picture, a colour JPEG at most 1920 wide; 404 before there is one. |
| `GET /api/imaging/stack/stack.fits` | The latest ended stack's saved `stack.fits`, `application/fits`, as an attachment named `<id>.fits` for the stack's `id`. Open to every reader; 404 with `{"error":"the console holds no saved stack"}` unless that stack has ended with a FITS file that can be read. |
| `GET /api/imaging/runs` | `{"runs":[...]}`: the finished pictures on disk, newest first, at most the newest 200. Each has its `folder` under `runs/`, `started_at`, `ended_at`, `reason`, `stacked`, `exposure_s` (seconds of light), `keep_subs`, and the address of its `picture` and, while the file is there, its `fits`; for an imaging run also its id as `run`, `target` (the name) and `target_id`, and `mosaic` (what the mosaic is of) when it is one of a mosaic's panels; for a stack without a run the label in its record as `target`, if it has one; `stretch` when it is not the usual 10. A folder that is unfinished, unreadable or has no picture is left out. Open to every reader. |
| `GET /api/imaging/runs/{folder}/picture.jpg` | A listed folder's picture, a colour JPEG at most 1920 wide, as the live stack's last one: `stack.jpg`, or made from `stack.png` where an older console wrote only that. `?width=N`, a whole number from 64 to 1920, answers it at most that wide; anything else answers 400 with a JSON `error`. It never changes, so it may be cached for good. 404 with `{"error":"the console holds no such picture"}` for any other folder. |
| `GET /api/imaging/runs/{folder}/stack.fits` | A listed folder's saved `stack.fits`, as `GET /api/imaging/stack/stack.fits` answers the latest one's; 404 with the same `error` as its picture when there is none. |
| `PUT /api/imaging/steering` | JSON with any of `on` (true or false), `smear_px` (0.1 to 20), `step_share` and `rate_share` (each 0 to 1). Whether the subs steer the tracker during a stack, how many pixels the field may turn at the corner of a sub in one exposure, and the shares of a tracking error and of a drift that one gap takes out. Answers 200 with the imaging view. Run-only: on, 6 px, 0.5 and 0.3 at every start. Same-origin writes only. |
| `POST /api/imaging/run` | JSON with optional `subs` (1 to 100000), `duration_s` (1 to 43200, default 7200) and `keep_subs` (default true). Start an imaging run on the session's target: GoTo, tracking, a first imaging frame, a focus check, centring on the imaging camera's sensor and stacking. Answers 200 with the imaging view, whose `run` says where it has got to; 400 or 409 with a JSON `error`. Same-origin writes only. |
| `DELETE /api/imaging/run` | No body. End the imaging run as `stopped` and save its stack; answers 200 with the imaging view once it has ended. It stops the mount only while the run still slews: `POST /api/stop` stops it at any time, and ends the run too. Same-origin writes only. |
| `POST /api/imaging/run/continue` | JSON `{"anyway":false}` or `{"anyway":true}`. From a focus pause, check focus again, or go on unchecked; 409 with a JSON `error` when no run is paused. Same-origin writes only. |
| `GET /api/imaging/plan` | The imaging plan's view, or `null` before any plan: its state, `by`, items with their progress, `mosaics` when it holds one (§ A mosaic), the current run, the rest, the next run, the night, the expected runs, `disk` with `need_bytes` and `free_bytes` (free space on the imaging folder) and the alerts; 409 with `this console runs no imaging plan` when the console has no plan. |
| `PUT /api/imaging/plan` | JSON `{"items":[...]}`: the plan's targets, each a catalog id, a planet's name or a sky position with one of `duration_s`, `until_set` or `subs` and optional `keep_subs` and `mosaic` (§ A mosaic); an empty list clears the plan. Answers 200 with the view, or `null` for an empty list; 400 with the JSON `error` naming the bad field; 409 `an imaging plan is running: stop it first` while a plan runs. Same-origin writes only. |
| `GET /api/imaging/plan/mosaic?target=&columns=&rows=&from=&until=` | How a mosaic would lie before it is set (§ A mosaic): `target`, `columns`, `rows`, `from`, `until`, `grid` as in the plan's view and `covers_arcmin`; `from` and `until` are console Unix seconds, and `until` is optional. It changes nothing. 400 with a JSON `error` for a wrong question, and 409 with `this console runs no imaging plan` when the console has no plan. |
| `POST /api/imaging/plan/start` | JSON `{}`, or `{"carry_on":true}` to start an ended plan again with what is stacked (§ Carrying on); any other key answers 400 with `unknown key <key>`. Start the plan on its own targets, not the session's; answers 200 with the view at once, whose `disk` holds the need and free space, or 409 with a JSON `error` naming the refusal, including `an imaging plan is running: stop it first` while a plan runs, `an imaging run is running: stop it first` while an imaging run is in progress, `the mount is moving: stop it first` while the mount moves, or `the imaging camera is held by <holder>` while another taker holds the imaging camera. Same-origin writes only. |
| `POST /api/imaging/plan/stop` | JSON `{"rest":true}` or `{"rest":false}`, required, else 400 `rest must be true or false`. Stop the plan; with `rest` true it also rests the telescope, and with `rest` false nothing more moves. Answers 200 with the view at once, or `null` when no plan is set. Same-origin writes only. |
| `PUT /api/imaging/plan/rest_at_end` | JSON `{"rest_at_end":true}` or `{"rest_at_end":false}`, required, else 400 `rest_at_end must be true or false`. Set whether the plan rests the telescope at its end; answers 200 with the view, 409 `no imaging plan is set` with no plan or `the imaging plan is ending or has ended` while the plan ends, and 409 `this console runs no imaging plan` on a console built without a plan. Same-origin writes only. |
| `POST /api/imaging/centre` | JSON `{}`, or `{"frame_id":N,"x":X,"y":Y}` with X and Y a pixel of imaging frame N. Bring the session's target, or that pixel's place, to the sensor's centre from the latest imaging solve, with Track on; answers 200 with `frame_id`, `offset_arcsec` (how far that place was from the sky at the sensor's centre) and `moved` (`track`), or 400, 409 or 415 with a JSON `error`. Same-origin writes only. |
| `POST /api/goto` | No body. Start a GoTo to the session's target; 200 when started, 409 with a JSON `error` naming a refused move. Same-origin writes only. |
| `POST /api/goto/cable-free` | No body. Somebody has looked and the cables are free: sets the count of turns to 0 where the telescope stands, and moves nothing. Answers 200 with the session; 409 with a JSON `error` while anything moves the mount (`the mount is already moving`: a GoTo, a direct move, or Track that is on or about to begin) and before the night's first sync (`the night has no sync yet`). Same-origin writes only. |
| `POST /api/mount/nudge` | JSON `{"direction":D,"step":S,"view":V}`: D is `up`, `right`, `down` or `left`, S `fine` (30″) or `coarse` (4′), V `mount`, `finder_camera` or `imaging_camera`. Move the telescope one step on the sky that way in that view; answers 200 with `up_arcsec` and `right_arcsec` (the step in the mount's view) and `moved` (`axes`, or `track` while Track is on), or 400, 409 or 415 with a JSON `error`. Same-origin writes only. |
| `POST /api/stop` | No body. Always 200, ending tracking, clearing arming and commanding both axes to stop, from any origin, without taking the motion lock. Sends `StopAll` immediately, retrying in its own task with 200 ms per attempt and 50 ms between attempts for a bounded 2 s window, even if the request goes away. Waits for the round and answers `{"stopped":true,"acknowledged":true}` when the scope node answers OK or there is no scope link; otherwise answers `{"stopped":true,"acknowledged":false}`. This means the scope node did not answer and the mount may still be moving; press Stop again. The MCP tools `stop` and `stop_all` return the same reply. |
| `POST /api/model/second-sync` | No body. Start the second sync; 200 with `{"started":true}`, or 409 with a JSON `error` naming the refusal. Same-origin writes only. |
| `POST /api/model/reset` | JSON `{"what":"night"}` or `{"what":"fixed"}`. Reset that part of the pointing model and return the session. Same-origin writes only. |

The console counts the turns of the telescope round its cable, at most one each way.
The count of turns follows the motors, and the finder's solves add a push by hand.
Turning back is always allowed, however far round the telescope is. A GoTo, a second
sync, a rest or a direct move that is refused, and would be made with the count at 0,
is refused with `that would turn the telescope more than once round its cable`. Check
the cables; if they are free, `POST /api/goto/cable-free` (the page's "My cables are
free") sets the count to 0. There is no MCP tool for it.

All phones and laptops connected to the console read and edit the same observing session.
A fresh session has no site, target or latest pointing, and a minimum altitude of 15°.
`time` is the console's clock in Unix seconds. The binary uses the system clock except
under `--simulate`, whose virtual clock runs at the real rate.

Session edits, solves, GoTo, Track and model writes follow the same-origin rule. When
a request carries an `Origin`, its scheme, host and port must match the request's own
origin. Its `Host` must also be an IP literal, `localhost`, or an explicitly allowed DNS
name. A different origin or an unlisted DNS name answers 403 with a JSON `error` and
leaves the observing session unchanged. Requests without `Origin`, such as curl and Rust
clients, are allowed. `PUT /api/session` requires a JSON content type; `text/plain` and
other media types answer 415 with a JSON `error`.

Phones opening the console by LAN IP work without extra flags. To open it by a local DNS
name, run, for example:

```sh
cargo run --release -p finder --locked -- --listen 0.0.0.0:8097 --allow-host laptop.local
```

Then open `http://laptop.local:8097`. Pass names without a scheme or port; matching is
case insensitive and exact. Repeat `--allow-host` for each name you use.

For example, set the site and choose Orion's nebula:

```sh
curl -X PUT http://127.0.0.1:8080/api/session \
  -H 'Content-Type: application/json' \
  -d '{"site":{"lat_deg":40,"lon_deg":-75},"target":"M42"}'
```

The returned target is the full canonical catalog object (`NGC 1976`, Messier `M42`).
Latitude accepts ±90°, longitude ±180° (east positive), and `min_alt_deg` accepts 0–80°.
Omitted fields remain unchanged; `{"target":null}` clears the target and `{"site":null}`
clears the site. A malformed edit, an unknown field (including `sun_guard`) or an invalid
range answers 400 with `{"error":"..."}`. An unknown target id answers 404 with the same
error shape. Each rejected edit leaves the entire observing session unchanged.

Track on requires a connected mount, a sync tonight, a set site, the Sun down and
a pointable target; a 409 names the missing condition. While a GoTo is running,
Track is armed and starts tracking when it completes. Otherwise, a target more
than 1′ from the aim point starts a GoTo first. A failed or halted GoTo ends the
armed request and retains its reason. Track off stops tracking and both axes,
leaving the telescope where it is. `POST /api/stop` also ends tracking as `stopped`
and clears arming, so the next rate update cannot restart the axes.

Track's finder camera corrections keep their ordinary gain until, after Track
starts, restarts, or follows a new place after a push, a pointing within the
dead zone is taken while Track is steady enough for an exposure, tracking
with no backlash measurement or step in progress and the quiet period over.
From that first held pointing, the proportional correction is capped at 10″/s
on the sky, including after a measured aim point changes.

While Track is tracking, a live pointing more than 5′ from the place Track holds is
a push by hand: it is not corrected, and the pointing model's next sync is marked
as a slip. Once the pointings have stayed within 1′ of one another for 5 s, Track
follows the place the telescope was left at and holds it in place of the target.
A pointing put back within 5′ ends the moving state and is corrected as before.
The check is armed only by a pointing within 5′ of the target, so a keyhole exit
or a moved aim point is not read as a push, and it does not run while a backlash
is being measured.

Track corrects from the finder camera's live pointings outside a dead zone: three times
the finder camera's frame-to-frame noise over the last minute, read from the median
distance between successive pointings, never under two counts of the mount's coarser
axis. Inside it no correction is made, but the rate Track adds to each axis still
learns from every pointing while the subs do not steer, 0.6/60 of its error, held to
5 % of the sidereal rate. The multiple is the session's `dead_zone`, 3 unless set by
`PUT /api/session` or MCP's `set_session` (1 to 10); a restart restores 3.
While a backlash measurement runs, Track uses the measurement's own 10″ settled band
as its dead zone.

Track turns an axis's gear round only once the pointing model's rate for that axis plus
the rate Track adds to it has had the other sign at every turn for 45 s, not where the
model's rate alone changes sign. It then takes up the measured backlash, or measures the
backlash at the axis's first reversal; until then it sends no rate against the way the gear
is loaded.

Track on while Track follows a push by hand or the telescope is still moving by
hand sends the telescope back: the tracker ends, the push clears, both axes are
waited to rest, and the request starts a GoTo to the target and tracks it. With
no push, Track on for the target already being tracked stays the no-op it always
was. Track on for another target while Track is on goes the same way: the old
tracker ends and the request starts a GoTo to the new target. While Track
is on, `POST /api/goto` hands Track the session's target as Track on does,
`goto_refusal` is absent, and Track's own refusal answers the request;
`POST /api/model/second-sync` answers 409 `Track is on: turn Track off first`, and MCP's
`goto_target` keeps its `Track is on`. After a push off a target the page offers to go
back to it, with **Back to** and the target's name.

After the first accepted Track-on request, session reads include
`track: {wanted, state, target, ended_reason?, ended_detail?, readout?, push?, here?}`. `state` is `armed`,
`tracking`, `restarting`, `keyhole_wait` or `off`; `target` is the canonical object being tracked,
or the place pressed (`id` `here`) for a run asked with `here`. Such a run also
holds `track.here`:
`{"ra_deg":…,"dec_deg":…,"ra_text":…,"dec_text":…,"constellation":{"abbr":…,"name":…}}`.
It is the tracker's own held place while on, including a followed push, a Nudge
or a Centre, else the place pressed. The text uses the same right ascension and
declination formatters as a solve's pointing, and the constellation is the IAU
constellation containing that place. Other runs omit `track.here`.
`ended_reason` holds the last tracker or GoTo ending reason. A `mount_error`
keeps the node's words (or `no answer within 1 s`) in `ended_detail`, absent for
other reasons. Each Track ending journals `track ended: <reason>`, or
`track ended: mount_error: <the node's words>`. After `mount_error` or `link_lost`,
Track reads `restarting`, still wanted but not steady, keeping the reason and
detail. For up to 10 s it tries each second for a connected link with a heartbeat
under 1 s old, a live pointing newer than the ending, and both axes answering
with the original reset count. It restarts at the place held, or follows the
latest pointing if it is more than 5′ away, clearing the tracking offset and
settling as at a start. It journals `track restarted after <reason>` on recovery,
or `track not restarted: <reason> lasted 10 s` and stays off after the window.
Track off, Stop, a power cycle, the Sun guard or the minimum altitude ends the
restart for good. While tracking, the
readout reports `rms_arcsec` over the last 60 s of live pointing errors,
`distance_arcsec`, the length of their mean, and `scatter_arcsec`, their RMS about
it, so a steady offset reads as distance and not as scatter; `noise_arcsec`, the
finder camera's frame-to-frame noise, once measured; `dead_zone_arcsec`; and
`tracking_offset`, the rate Track adds to each of the mount's two axes, in
arcseconds a second, and `field_rotation_deg_per_min` at the target; while Track
follows a push by hand, the readout's field rotation and longest exposure are
computed at the place followed. While the telescope is pushed by hand, session reads carry `track.push`:
`{"state":"moving"}` while it moves, or
`{"state":"following","ra_deg":…,"dec_deg":…,"at":…}` once Track holds the place
followed; the key is omitted once the push ends with Track. Uploaded frames never
drive tracking.
Track state is never persisted: every binary start has tracking off and omits
`track` until Track is turned on again.

Set the imaging camera through a checked session edit:

```json
{"imaging_camera":{"width_mm":23.5,"height_mm":15.6,"pitch_um":3.76}}
```

Sensor width and height must each be more than 0 and at most 100 mm; pixel pitch
must be more than 0 and at most 50 µm. Out-of-range or malformed edits answer 400
with a JSON `error` and change nothing. The camera is retained exactly across
restarts. `{"imaging_camera":null}` clears it; session bodies omit the field
until set and after clearing. With a camera set, the tracking readout adds
`longest_exposure_s`: seconds for 1 px of field-rotation smear at the sensor's
corner, or `"no limit"` when the rotation is below 1e-9 rad/s in magnitude.

Every frame that solves becomes the latest pointing. `pointing` holds its `seq`, solved
`frame`, J2000 `ra_deg` and `dec_deg`, and `time` in Unix seconds from the console's clock
when the uploaded or sample frame was solved. With a site set, it also holds `alt_deg` and
`az_deg` at that frame time. Without a site, those two fields are absent. Setting or
changing the site recomputes them at the original frame time; clearing the site removes
them and keeps the RA, Dec, time, frame and sequence. A frame that does not solve leaves
the entire latest pointing unchanged. Successful API solve reports carry an optional
`pointing_seq` equal to the session pointing's `seq`.

The binary loads and saves the site, minimum altitude and canonical target id across
restarts. `--state DIR` overrides the default folder. Empty or unset `XDG_STATE_HOME`
falls back to `~/.local/state/finder`. Each write syncs `session.json.tmp` before renaming
it to `session.json`. An unreadable or invalid state file is reported on stderr and kept
as `session.json.bad` beside a fresh file. Time and latest pointing are not persisted.

Library callers get an in-memory session by default, without reading or writing a state
folder. To persist explicitly, pass `Session::with_state_file(path)` to
`AppState::with_session`. Tests and simulations can pass an `Arc<dyn Clock>` to
`AppState::with_clock`; `FixedClock` provides repeatable Unix seconds, and all
time-dependent API defaults use that clock.
Use `AppState::with_allowed_hosts` to configure DNS names for a library server's writes.

The scope link pairs the console with one scope node. Set its host and port and its
write-only bearer token through the same session edit:

```sh
curl -X PUT http://127.0.0.1:8080/api/session \
  -H 'Content-Type: application/json' \
  -d '{"node":{"address":"192.168.1.40:50051","token":"test-token"},"camera_settings":{"exposure_ms":200,"gain":4,"sigma":5}}'
```

`node` accepts partial `address` and `token` edits; `"node":null` clears both. Addresses
are IP literals (IPv6 in brackets) or DNS names with a port from 1 to 65535. Tokens must
be non-empty bearer tokens. Every Describe, Configure, Frames and Heartbeat call uses
`authorization: Bearer`. Reads and edit answers return only `token_set`, never the token.
The state file keeps the address, token and camera settings across restarts; each new
temporary file is created mode 0600 and atomically renamed over the old state file.

`camera_settings` accepts partial `exposure_ms`, `gain` and `sigma` edits. Exposure and
gain are `"auto"` or positive numbers; sigma is 1–50. Before any setting is supplied,
exposure and gain are automatic and detection uses cedar's 8σ threshold. A connected
camera refuses numeric values outside its reported ranges with 400 and a JSON `error`.
Settings are sent on each connection and whenever they change. If a new camera cannot
accept a stored value, that control runs automatically while its stored value is kept.

Once pairing is set, `GET /api/session` includes `node` with `address`, `token_set`,
`connected`, `last_frame_age_s`, `offset_s`, `camera`, `stars` and `out_of_range`.
`camera` reports `model`, `width`, `height`, and inclusive `{min,max}` ranges for
`exposure_ms` and `gain`. Unknown telemetry is null. Each `out_of_range` item names
`setting`, `stored`, `min` and `max`. `camera_settings` is omitted until a control is set,
and `node` is omitted while there are no pairing credentials and no connection.

A heartbeat runs every 250 ms. The link disconnects after one second without an answer,
or when its frame stream ends, and retries after 0.5, 1, 2, 4 and then 5 seconds. The
clock offset is node time less console time, from the least-delay heartbeat exchange in
the last eight seconds. The newest star frame is retained without a queue.

Library servers opt into the link with `AppState::with_link(Transport::Tcp)` after
setting their session and clock. `Transport::connector` injects a reusable stream
connector for in-memory tests through the same client. `AppState::link` exposes health
and newest-frame subscriptions. Without the builder, a configured node reads disconnected.

The binary solves the newest star frame whenever free, dropping intervening frames.
The last solved field estimates the next (5% allowance); three consecutive failures
clear the estimate. `pointing.source` is `"live"` or `"upload"`; live pointings add
`frame_id`. Live times are mid-exposure mapped through the link offset, including for
altitude and azimuth. After five seconds, `guidance.stale: true` replaces turn and tilt,
connected or disconnected. Uploaded pointings never expire.

Calibrate by tapping a star centred in the eyepiece:

```sh
curl -X POST http://127.0.0.1:8080/api/aim \
  -H 'Content-Type: application/json' \
  -d '{"frame_id":42,"x":706,"y":420}'
curl -X DELETE http://127.0.0.1:8080/api/aim
```

Both routes enforce the same-origin check and return the session. A tap snaps to the
nearest centroid within 10 px of its preview frame. A miss answers 422 with
`{"error":"no star is close enough to the tap"}`; an expired frame answers 409 with
an `error`. The last eight preview frames are held. The snapped `aim: {x,y}` survives
restarts until reset. Without an aim, reads omit it and pointings use the frame centre.
Unprojection includes the solved camera, distortion and attitude.

`PUT /api/session` also takes `chart_rotation_deg`, in degrees counter-clockwise,
stored within [0, 360); `null` clears it. Reads omit it until set. It turns the
`finder_camera` view of a nudge (§ Nudging the telescope). Neither the page nor the MCP
tools change it.

After the first star frame, reads include `field`: `fov_deg` (null until solved),
`db_min_fov_deg`, `db_max_fov_deg`, and `unsolved_s`, the console seconds of frames
holding at least ten stars without a solve. Any live solve resets that interval.
Library servers call `with_live()` after `with_link`; `with_live_solver` injects a
`live::Solver`. `AppState::live()` exposes reports and previews. Uploads and live
solves share one gate.

## Planets

The seven planets, Mercury to Neptune, are targets by name, in any case: `PUT
/api/session` with `{"target":"saturn"}` chooses Saturn, and a restart keeps it as
it keeps a catalog id. The Moon, the Sun, Pluto, comets and asteroids are not
targets. `GET /api/targets` lists first the planets whose name the query begins,
outward from the Sun, then the catalog's answer, within the same `limit`.

A planet's place moves against the stars, so the console works it out at each
moment: from Paul Schlyter's orbital elements of date, with the perturbations of
Jupiter, Saturn and Uranus and one light-time step, as a geocentric J2000 place like
the catalog's, with no parallax (under 35″ for any planet). From 2026 to 2036 it is
within 2.5′ of Astronomy Engine's (VSOP87) place, and within 1.6′ for all but Mars.
A planet's target carries `"body"` (as `"saturn"`), `"kind":"Planet"`,
`"family":"planet"` and no magnitude; its `ra_deg`, `dec_deg` and `constellation`
are those at the read's time, in the session, `track` and search results alike.
Its rising, transit and setting come from its places of date on the day before,
the day of and the day after.

A GoTo plans to the place when its measuring frame is expected and judges each frame
against the place at that moment. Track holds the place as it moves, in its rates, corrections,
reversal forecasts, keyhole plan and endings: Mercury moves up to 5.5′ an hour,
Venus 3.1′, Mars 2.0′, Jupiter 36″, Saturn 20″, Uranus 9″ and Neptune 6″. A push by
hand that Track follows moves on with the planet from the place followed. An
imaging run centres each frame on the place when it was taken. The finder camera
still solves on the stars around the planet, which is one more bright point to the
solve; where a planet's field has too few stars to solve, raise the finder
camera's gain, with MCP's `set_override` or `PUT /api/session`, then its exposure
up to 4 s.

A live stack registers its subs on the stars, so a planet smears across it by its
own motion: at the imaging camera's 0.55″ a pixel, Saturn up to 36 pixels an hour,
Jupiter 66 and Venus 343. Single frames hold it where Track holds it.

## Sky positions

A sky position is a target too: a place with no catalog entry, such as a comet's place
tonight or one panel of a mosaic. Type it where you would type `M42`: in the page's target
search, or as the target in `PUT /api/session`, in `PUT /api/imaging/plan` and in MCP's
tools.

Coordinates are a right ascension and then a declination, J2000, separated by spaces, a
comma, or nothing where a unit ends the first. These all say the target
`05h33m00.0s -05d03m22s`:

- `5h33m -5d3m22s`, or `05h 33m 00s −05° 03′ 22″` as the console prints it;
- `05:33:00 -05:03:22.0`;
- `83.25d -5.0561d`, degrees marked as degrees.

Right ascension is hours with optional minutes and seconds (`h`, `m`, `s`), two or three
numbers joined by colons, or degrees with `d` or `°`; it takes no sign and is from 0 to
under 24 h (360°). Declination is an optional sign (`+`, `-` or `−`), then degrees with
optional minutes and seconds (`d` or `°`; `m`, `'`, `’` or `′`; `s`, `"`, `”` or `″`), or two
or three numbers joined by colons; it is from −90° to +90°, and no sign means north. Case
does not matter, minutes and seconds are under 60, seconds need minutes, and only the last
part of each may have a decimal fraction. Bare numbers are refused, because they could be
hours or degrees: `83.25 -5.0561` is an unknown target.

An offset is a catalog object's id, a space or comma, then one or two distances:
`M42 34' W 20' N` is 34′ west and 20′ north of M42. Each distance is a number with a unit
(`'`, `’`, `′` or `m` for arcminutes, `d` or `°` for degrees) and a direction `N`, `S`, `E`
or `W`, at most one east or west and one north or south, in either order. They are true
distances on the sky, on the plane that touches it at the object, so they hold near a pole.
They go at most 600′ each way, and one at least is not zero. An offset from a planet is
refused, since the planet moves.

The target's id is the canonical text, and its place is the one that text says, so every
spelling of the same coordinates, or of the same offset, is the same target, and a restart
finds it again. Coordinates become `HHhMMmSS.Ss ±DDdMMmSSs`, rounded to 0.1 s and 1″. An
offset keeps the object's Messier number, or its id without one, then the east or west
distance and the north or south one in arcminutes, rounded to 0.1′:
`ngc1976 20’ n, 34m w` becomes `M42 34' W 20' N`.

A sky position does not move: a comet's place typed tonight serves only while the comet
stays in the frame. Its target carries `"kind":"Sky position"`, `"code":"Position"`,
`"family":"position"` and the constellation that holds it, and no magnitude or size.
`GET /api/targets` answers a query that is a sky position with that position first, with
its class now, then what it answers otherwise, within the same `limit`. GoTo, Track,
centring, imaging runs and the imaging plan take it as they take a catalog object, with the
same checks and refusals, which name it by its text.

An older console does not know a stored sky position, and sets the whole session file
aside as `.bad`, losing the site and the pointing model with it: choose a catalog object
before putting an older console back.

## Setup checklist

`GET /api/setup` answers the setup checklist: the session kind, each step done,
not done or skipped with its reason, the next step, the counts and the resets.
Its `solving_at` is when tonight's first 30 s of steady live solves ended,
counted from the run's start or from tonight's start (the last solar transit,
12 h back without a site, or the last *Start setup again*), whichever is later,
and is absent with no kind and until then; the console keeps it for the night.

`PUT /api/setup/kind` sets the session kind, `visual` or `imaging`, clearing
nothing, and answers 409 while an imaging run, the stack, the focus aid or the
finder alignment runs unless `stop` is true.

`POST /api/setup/steps/{id}` takes `skip`, `unskip`, `keep` or `redo` for a step,
and `push_to_only` or `with_mount` for `equipment`. It also takes an optional
`stop` boolean beside `action`.
`redo` on a kept `imaging_focus` or `line_up` sets aside what it kept until
`keep`, *Start setup again* or tonight's result; it answers 409 while an imaging
run, the stack, the focus aid or the finder alignment runs unless `stop` is true.

`POST /api/setup/reset` takes `setup` (*Start setup again*: every step judged
again, clearing nothing) or `aim_point` (*Forget aim point*: the aim point and
its aim readings).
`POST /api/setup/reset` also takes `optics` (*I changed the optics*: a redo of the focus and line-up steps that sets aside their kept results, and forgets tonight's focus record and the imaging scale).
It also sets aside every master flat made until then: no imaging frame gets one
of those any more, *Start setup again* and `keep` do not bring them back, and
flats taken since count at once. Flats that are being taken or wait for their
darks are ended. Darks are unaffected.

`GET /api/overrides` lists the finder camera's exposure, gain and σ with their
recommended values, which of them are overrides, and what the focus aid holds.

`DELETE /api/overrides/{setting}` returns one setting to its recommended value.

The setup record is saved in `session.json`; upgrade consoles rather than opening
that file with a console from before the setup checklist.

## Simulated night and live stream

Run a desk console without a telescope:

```sh
cargo run --release -p finder --locked -- --simulate --sim-start 2026-01-16T02:00:00Z
```

The simulator draws catalog stars through the real camera, detection, scope link and
console solver. It starts at altitude 45°, azimuth 180°, using the saved session's site
or 40° N, 75° W. Its optics are 1456 × 1088 pixels, a 12° horizontal field, and an
eyepiece centred on pixel (700, 420). The virtual clock advances at the real rate from
`--sim-start` (default now). Invalid dates and `--sim-start` without `--simulate` are
refused before any server binds.

Without `--state`, the simulated session is `simulate/session.json` under the default
state folder. The night's default `session.json` is never read or written. `--state DIR`
still uses exactly `DIR/session.json`. A private in-memory pairing connects only to the
in-process node on `127.0.0.1` at a random port with a random token; saved or edited node
addresses and tokens cannot divert it. Camera settings still reach the simulator.

Only simulate mode registers these controls, all behind the console's same-origin check:

| Route | Request / answer |
|-------|------------------|
| `GET /api/sim/telescope` | `{camera: {alt, az, ra, dec}, eyepiece: {alt, az, ra, dec}}`, true directions in degrees, RA/Dec in J2000. |
| `POST /api/sim/telescope` | Exactly one of `{alt_deg, az_deg}`, `{turn_deg, tilt_deg}`, or `{eyepiece_on_star: true}`; answers the true directions. |
| `POST /api/sim/frames` | `{running: false}` stops exposures; `{running: true}` resumes them. Answers `{running}`. |
| `GET /api/sim/answers`, `POST /api/sim/answers` | `{link, mount, camera}`, all three required: whether the link to the scope node, the mount and the imaging camera answer. Answers the same. |
| `GET /api/sim/focus`, `POST /api/sim/focus` | `{focus_error}`, from -100 to 100: the simulated focuser. 0 is best focus; the simulated imaging camera's stars grow with its size either way. Answers `{focus_error}`. |
| `GET /api/sim/collimation`, `POST /api/sim/collimation` | `{on: true, star_x_mm, star_y_mm, axis_x_mm, axis_y_mm, across_mm, shade, shadow_x}`, all required, or `{on: false}`: an artificial star out of focus, which the simulated imaging camera draws in place of the sky's stars and deep-sky objects. The places are mm on the sensor from its middle, -12 to 12; `across_mm` is -3 to 3, a negative one the other side of focus; `shade` is -0.5 to 0.5; `shadow_x` is -0.1 to 0.1. Answers what is set, `{on: false}` at first. |

Turn is clockwise positive; tilt is up positive. `eyepiece_on_star` centres the brightest
database star in the field at the current time. Stars continue to drift with the sky.
An exposure already in progress finishes before a push or stop takes effect. Outside
simulate mode every `/api/sim/*` path answers 404. Unknown request fields are refused.

The live solve takes the scope node's centroids as they come, with the saturated stars
cedar-detect sets aside among them ([scope node README](../scope-node/README.md), Bright
stars: saturated stars); a frame uploaded through `POST /api/solve` or MCP is detected the
same way.

`GET /api/live` is `text/event-stream`. Each `live` event carries
`{frame_id, time, pointing_seq, preview_seq, stars, report, guidance?, up_deg?}`. Time is the
mid-exposure instant mapped to the console clock; `report` is the same `SolveReport`
as an upload, with `name: null`. Guidance is evaluated at that solve. On solved events,
`up_deg` is present when the session has a site: the zenith's bearing in the frame at the
pointing, clockwise from the frame's up, in degrees in [0, 360). Keep-alive comments
arrive every 15 seconds; subscribers lagging beyond 16 reports skip missed events.

`GET /api/live/preview.jpg?seq=N` serves the JPEG carried by exposure N, while it remains
in the last eight preview frames; an absent or expired preview answers 404. A console
without a live loop answers 404 for both live routes. Library servers opt into simulation
with `with_simulation(start_unix_s, SimulationTransport::Loopback).await?`, then
`with_live()`. Paused-time tests use `SimulationTransport::Memory` over duplex IO in
one runtime.

A GoTo requires a connected mount, a sync that night, a site and a pointable target.
It refuses a target below the horizon or minimum altitude, an approach that would
go below that minimum, the Sun up (centre at or above −0.83°), and any path that
cannot stay 15° clear of the Sun. The Sun guard is always on.

The planner uses the pointing model and the target's apparent place when the frame
that will measure the move is expected: the first frame of the finder camera's
cadence to start after the move's estimate, as long again as the last move ran over
its estimate a waypoint, and the 0.5 s wait, at half its exposure. A telescope at
rest does not follow the sky, so the target comes to the aim point as that frame is
taken. The planner keeps cable wind within one revolution across zero-point epochs,
and approaches both axes from below by 0.5°. The console goes by that approach
whether or not a photo saw it: when a GoTo, a second sync or a rest has driven its
last waypoint and both axes are at rest, both gears count as loaded from below.
Turning back is always allowed, however far round the telescope is: beyond one
revolution, a move may turn only toward zero, except that a small step's approach may
turn out again by its 0.5°, never past where the step began.
The count of that wind follows the motors: the mount's own positions at every read
while a GoTo, a second sync, a rest or a direct move turns it, and until both axes
are at rest after any of them ends. A finder solve adds what the motors don't see,
such as a push by hand. Track starts from that count and gives its own back when it
ends, for whatever reason.
It tries alternate axis orders and a higher path for Sun clearance.
A telescope below the minimum must first lift without turning in azimuth.

After slewing at the mount's top speed, it waits for both axes to stop plus 0.5 s,
then for a solved exposure starting after that wait that the pointing model takes
as a sync, and measures the error from that sync. The error is judged at the moment
the move aimed for: the telescope rests from the move's end to the frame and turns
with the Earth, so its place then is the solve's with its right ascension grown by
the sidereal turn between them, 360.9856° a day, and a frame that does not solve
leaves the next to measure the same move. It corrects at most five times
to bring the target within 1′ of the calibrated aim point.
`done` means the target was within 1′ of the aim point at the moment the last move
aimed for; the resting telescope then drifts with the sky, so the target can lie a
frame's drift further off when the GoTo ends, until Track or the next GoTo holds it.
Each move is checked against the telescope, from the sync where it started (for a
correction, the last move's measuring sync) to its own: an axis is read where its
turn on the sky, as the pointing model maps the counts, is more than twice what the
counts may turn without the telescope (1′ at least, and, while the night's model holds
no base tilt, 6° of tilt over the move's chord; for the altitude axis also, while there
is none, 6° of tilt acting with the whole turn in azimuth, up to half a turn, where that
is more), and one that carried the telescope
less than half its turn its way ends the GoTo `failed` with `the <axis> axis turned
<turn> but the telescope moved <moved>: check the mount for a snag or a slipping
clutch`, angles in degrees from 1° up and in arcminutes below.

`GET /api/session` adds
`goto: {state, correction, error_arcsec, reason, frame_id, frame_time}` only after
one starts, retaining its result until the next GoTo or a change of target; `frame_id` is the star frame
whose sync gave `error_arcsec` or ended the second sync, and `frame_time` its
mid-exposure, so its age is the session's `time` less `frame_time`. States are `slewing`,
`solving` (including the settle wait), `correcting` (numbered 1–5), `done`,
`failed`, and `halted`.
A GoTo's progress names the target it was started for as `target_id`, that target's
`id`; a second sync's names none. A session edit that changes the target's `id`
forgets a finished GoTo's progress (`done`, `failed`, `halted`), while a running one
is kept, and a second sync's is kept, so that the page can say how it ended.
With `error_arcsec` come `error_east_arcsec` and `error_north_arcsec`, its parts along
increasing right ascension and toward the north celestial pole: the aim point's place
less the target's, both at the moment the move aimed for. While a GoTo or second
sync runs, `destination` is where the move under way is going, `{alt_deg, az_deg,
to_go_deg?}`: the pointing model's place for its destination counts, refraction
removed, and, with the counted pointing, the distance on the sky still to go, in
degrees.
Session reads carry `mount` once a scope node describes two axes:
`{connected, board, firmware, moving, resets?, counted?}`, `resets` omitted at 0.
Once the night has a sync, `counted` is `{source, alt_deg, az_deg, ra_deg, dec_deg,
time}` with `source` `counts`: the counted pointing, where the pointing model puts the
telescope from the axis positions read about every 250 ms. It needs no solve, so it
follows a slew while no frame solves, and it is only as good as the model.

The final error is in arcseconds. Stop reports the observer; heartbeat silence of
one second reports a lost link; sunrise reports the Sun guard. A change in the
scope node's watchdog stop count during a GoTo reports
`halted by the scope node's watchdog`. Every halt stops both axes and cancels
further motion. Stop remains available while planning, solving or another request
is pending. When 60 s pass after settling with frames solved but none taken as a sync,
the GoTo or second sync ends `failed` with `frame <id> solved but was not taken as a sync`,
naming the last; with no frame solved, `no frame solved after settling`.

After the first sync, the second-sync route (**Sharpen GoTo** on the page)
chooses the nearest pointable spot in turn and tilt at least 90° in azimuth from
every sync of the night, allowing for the initial model's uncertainty before the
base tilt is fitted. It looks first between 30° and 60° up, as the model
predicts the altitude, and only when no spot there has a safe path does it take
the nearest outside it. It uses the same Sun guard, cable-wind and approach
checks as GoTo, waits for a settled solve and takes the sync, with no correction
slews. It first checks its move against the telescope as a GoTo checks its first
slew. When that sync is taken as a slip and no base tilt is fitted, it ends
`failed` with `taken as a slip: no base tilt fitted`. It leaves the selected
target unchanged and reports progress through the same `goto` session field.
Stop also halts a second sync. No suitable spot, missing sync, site or mount, a
moving mount, or an operation already running answers 409 with a JSON `error`
before movement.

Before the base tilt is fitted, a sync at least 90° on the azimuth axis from a sync
of the current zero-point epoch joins that epoch and fits the base tilt when the tilt
it fits is at most 6°, and is otherwise taken as a slip; the tilt alone decides it.
Any other sync more than 2.5° from the model's prediction, or 0.5° once the base tilt
is fitted, opens a new zero-point epoch, as does the first solve after a push by hand
while Track runs, at a tilt spot too. A live solve whose field lies more than 5% outside
the range of the database in use is not taken as a sync. Two syncs fit the base tilt
and the zero points exactly, so a slip between them is taken as tilt: take the first
sync between 30° and 60° up when the sky allows, and press the second sync at once,
with the telescope untouched, before the first far GoTo. If a tree blocks the second
sync's spot, a GoTo to a clear target at least 90° round on the azimuth axis fits the
base tilt by the same rule.

Resetting `night` clears the night's syncs, zero points and base tilt, retaining
the fixed terms. Resetting `fixed` clears those hardware terms, retaining the
night's model. Resets are persisted across restarts and command no motion.
Invalid reset bodies answer 400 with a JSON `error`; a missing JSON content type
answers 415. A foreign Origin on either model route answers 403 with a JSON
`error`, leaving both the model and axes unchanged.


### The observer's hands

Only with `--simulate`, `GET` and `POST /api/sim/finder-focus` read and turn the
finder camera's focuser with `{"focus_error":3}`: −100 to 100, with 0 in focus.
The imaging camera's focuser remains at `/api/sim/focus`, and the telescope's
hand pushes remain at `/api/sim/telescope`.

`GET` and `POST /api/sim/ring-screws` read and turn the finder camera's ring
screws with `{"eyepiece_px":{"x":700,"y":420}}`. Any finite pixel is allowed,
including one off the frame: it is where the eyepiece, and the imaging camera's
centre, lie in the finder camera's frame. Turning the screws moves only the
finder camera's view; the eyepiece's true direction stays within 1″ and both
axis counts stay. With Track off, run the finder alignment while turning them
to bring the imaging camera's centre into the middle.

`GET` and `POST /api/sim/light-path` read and set the telescope's cover and flat
panel. Send `{"cover":true}` for darks, then
`{"cover":false,"flat_panel":{"electrons_per_s":20000,"colour":[1,1,1]}}`
for flats; the flats wait for their darks under the cover. `flat_panel:null`
removes the panel. Panel rates and the three colour values must be finite and
not negative. The corner light and dust stay as they were. These routes use the
same origin checks and JSON rejections as the other simulator controls; without
`--simulate` they answer 404.

Under the cover no photo can be matched to the sky and no star can be measured, so
`{"cover":true}` during a run is also what clouds do to it. The finder camera has its own cover:
`POST /api/sim/frames` with `{"running":false}`.

`GET` and `POST /api/sim/answers` read and set what of the simulated telescope
answers. `{"link":false,"mount":true,"camera":true}` is a network that has dropped
out: nothing on it is answered or refused, and once it is back the connections from before
are gone. `"mount":false` is a mount whose cable is out, and `"camera":false` an
imaging camera that is unplugged: asking it is refused, and so is a photo that was being
taken. All three stay so until they are set again. A console that was started
without a link of its own answers 409 to `"link":false`. There is no MCP tool for this route.

`POST /api/sim/mount/power-cycle` cuts and restores the simulated mount's power:
both axis counts become zero and the tube's true direction stays. It reports a
mount reset through the scope link, just as the real mount does, and answers
`{"counts":[0,0]}` with the counts read back through that link. The checklist's
first solve re-opens with "The mount was power-cycled: sync again first"; GoTo
and Track refuse with those words until a new live solve supplies a sync.
This route uses the same origin checks and answers 404 without `--simulate`.

Under `--simulate`, the MCP tools `sim_get_telescope` and `sim_push_telescope`
pass through `GET` and `POST /api/sim/telescope`, `sim_set_finder_focus` through
`POST /api/sim/finder-focus`, `sim_set_imaging_focus` through `POST /api/sim/focus`,
`sim_turn_ring_screws` through `POST /api/sim/ring-screws`, `sim_set_light_path`
through `POST /api/sim/light-path` and `sim_power_cycle_mount` through
`POST /api/sim/mount/power-cycle`; they move nothing by motor and take no move limit.

Start with `--simulate --sim-visual` for a scope node with no imaging camera.
`--simulate --sim-night` starts the real-rate virtual clock now if the Sun is
already at least 18° down, otherwise at its next setting through −18° at the
saved site, or (40°, −75°) without one. If the Sun stays above −18° for 24 h,
it starts at the next solar lower transit. Both flags require `--simulate`;
`--sim-night` conflicts with `--sim-start` and can be combined with `--sim-visual`.

`--simulate --with dew-heaters` plugs simulated dew heaters into the scope node
(§ Accessories): on automatic at 40 %, in air at 4.0 °C that forms dew at 2.2 °C.
`--with` requires `--simulate`, and without it nothing is plugged in.

## Drawn sky on the real mount

Run the console against the paired scope node with `--mount-sky --tube-alt 30` and
the tube's altitude from a level. The console then draws each frame's stars from the
mount's encoders instead of the camera: the first frame's mid-exposure counts read as
azimuth 180° and the altitude you passed, and every later frame carries the catalog
stars at the pointing its counts give, at its mid-exposure console time. Syncs, the
model, GoTo, tracking and the MCP tools run unchanged on those frames, and every motor
command goes to the real mount. Each frame's preview is dropped.

Without `--state`, the mode keeps its session in `mount-sky/session.json` under the
default state folder, and the node is paired there once; the night's real `session.json`
is never read or written. Every guard is unchanged: the Sun guard, the minimum
altitude, Stop and the watchdog behave as without the mode, and a GoTo still needs a
sync. `GET /api/session` reports `mount_sky` with `tube_alt_deg` and `zero_counts`.

Do not push the tube by hand in this mode. With the board's encoders off, a push moves
the tube and not the counts, so the drawn sky stops matching the tube and nothing
detects it. After a power cycle (the node's reset count changes) the drawn sky stops
for good, and `mount_sky` carries `power_cycled: true`: restart the console with a
fresh `--tube-alt` and reset the night then. Check the tube is level before long moves.

To run the same test in daylight, with the mirror's cover and the finder's cap on,
start with `--mount-sky-night UTC --covers-on`: the console then runs on a night
clock from that UTC and prints `night clock from <UTC>: the Sun guard checks a
pretend Sun; keep the mirror cover and the finder cap on`. The Sun guard checks
that clock's Sun, so a GoTo works in daylight, and every other guard is unchanged.
`mount_sky` carries `night_utc` then. The covers are the observer's own act:
`--covers-on` only confirms it, and the warning repeats it.

What the drawn sky cannot test: slip, gear backlash after the encoder, the base's tilt,
and the 2 to 3% shortfall seen on the sky in the real board's 1° moves.


## Nudging the telescope

A nudge moves the telescope one step on the sky: fine is 30″, coarse is 4′. Its
direction is read in one of three views. `mount`, the one the page's arrows use: up
is higher altitude and right a clockwise turn. `finder_camera`: up, right, down
and left as the finder camera's frame shows them, turned by the session's
`chart_rotation_deg`; it needs a live pointing. `imaging_camera`: as the imaging
camera's frame shows them, from the latest imaging solve that solved; it needs
one. Without them the press is refused with `the finder camera has no live pointing yet`
or `the imaging camera has not solved a frame yet`.

Each axis a step moves goes 0.5° past its end and comes back, so its gears end
on a known side. With Track off a nudge is a direct axis move of both axes: it
needs a sync and passes every guard a GoTo passes, and each moved axis comes up
from below as a GoTo's does. From 88° altitude up a nudge is refused: there a
step's turn of azimuth no longer keeps its size. With Track on the place Track
holds moves by the step and Track makes it, each moved axis coming back the way
Track drives it; a press is refused with `a push by hand is still settling: press
again in a few seconds` while a push by hand is still being read. A nudge
is never read as a push and never a sync: the next solve syncs as usual.
Turning Track on after nudges made with Track off goes back to the target, as
Track on always does: centre with Track on.


## Centring from an imaging solve

A centring brings a place to the sensor's centre from the latest imaging solve
alone: the session's target, or a pixel of the solved frame, such as a point
picked on its picture. It needs no live pointing, so it works when the
finder camera cannot solve. Take an imaging frame and solve it with Track on,
then centre within a minute: the place Track holds becomes that place and Track
makes the step, as a nudge's. The solve's frame must be the latest frame, or the
centring is refused with `a newer imaging frame was taken after frame N`. Track
must have been steady since that frame began, or it is refused with
`the telescope moved after imaging frame N: take another and solve it`. Track
knows of its own settling and steps, and of a push only while the finder camera
solves. A centring is never a sync. The finder camera's first solve within a
minute after it takes the aim point from the place centred while the relation
has measured no aim point, so Track holds the target where the centring put it,
and a later GoTo lands there too; once the relation has measured one, the
centring leaves it as it is, and Track corrects a step that fell short at the
measured centre. A centring is refused with `the aim point moved after imaging
frame N: take another and solve it` when the aim point changed after that frame
began. An imaging run centres the same way when a solve measures no new aim
point. Without the finder camera's solves Track holds the place on the mount's
rates alone and may drift: take another frame and centre again, or let a stack's
steering hold it.

## Recording a night

Send `POST /api/record` with `{"on":true}` to save the star frames the console
receives, every live solve of those frames, and their previews. Send `{"on":false}`
to stop. A repeated start keeps the recording already on; the next start after a
stop makes a new folder. The route follows the same-origin rule; invalid JSON
bodies answer 400 and a body without a JSON content type answers 415, each with a
JSON `error` and no change.

Each recording lives in `recordings/<UTC start>/` in the state folder (by default
`simulate/recordings/` under `--simulate`). Names are `YYYY-MM-DDTHH-MM-SSZ`, with
`-2`, `-3` and so on for starts in an already used second. The files are:

- `recording.json`: format `finder-recording/1`, the finder version, console start
  time as Unix seconds and UTC, and the session's site, aim point, camera settings,
  pointing model and camera. At the end it gains the stop time, reason and counts.
- `frames.jsonl`: one JSON line for each star frame read after the start, holding
  `id`, `start_s`, `end_s`, `width`, `height`, `exposure_ms`, `gain`, `settings`,
  `centroids` as ordered `[x, y, brightness]` triples, `axis_start`, `axis_end`,
  console `received_at` and the link's `offset_s` (node time less console time).
  Settings hold nullable `exposure_ms`, `gain` and `detection`; detection holds
  `sigma`, `binning`, `normalize_rows` and `detect_hot_pixels`. Each axis position
  holds `azimuth` and `altitude`. Absent settings, axes or offset are null.
  A preview-bearing line also has `preview`, naming its JPEG file. Frames replaced
  on the newest-frame channel before the recorder reads them appear as gaps in ids.
- `solves.jsonl`: the same JSON as the live events, only for recorded star frames.
- `preview-<id>.jpg`: the scope node's preview bytes unchanged, written before the
  corresponding frame line.

A recording ends at 3,600 star frames. Its `ended_reason` is `stopped`, `limit`,
`write_failed` or `node_restarted`. An id that does not rise, as after a scope node
restart or pairing with another node, ends it with `node_restarted` before writing
that star frame or its preview. Start a new recording afterwards. A failed write
ends it without making a deleted folder again. No lines follow a stop's answer.
The session's `recording` holds the folder, start time, counts and end reason from
the first start until the console exits; it is run-only and never saved in
`session.json`. Every console start begins without a recording.

While recording, `POST /api/record/raw` with `{"frames":N}`, a whole number from
1 to 10, saves the next N star frames' raw frames as lossless 8-bit gray PNGs,
`raw-<id>.png`, beside their frame lines. Each PNG is written under a `.part` name
and renamed when complete. Rebuild the scope node with 025 before using this route.
The session's `recording.raw` holds `wanted`, `saved` and an optional `error`:
`this scope node cannot send raw frames`, `no raw frame arrived within 15 s`,
`the raw frame request failed` or `the mount started moving`. A request ends at its
first failure, or with its recording, retaining its progress without adding an
error when the recording ends. Only one raw-frame request runs at a time.
Raw frames are refused with `wait until the mount is still` while an axis move,
GoTo or Track runs, or the mount reports movement. Once a move starts, a running
request stops before its next raw frame with `the mount started moving`; one
already on its way can finish. A raw reply shares the scope link's connection
with the heartbeat: on slow Wi-Fi a transfer can delay the heartbeat past one
second, and the scope node then stops the mount.

A recording holds the site, times and solves, never the node's address or token.
Review one before committing it to this public repository (owner decision 9).
Tests can replay frame lines through `Live::start` with their saved clock offset
and receipt time, as `crates/finder/tests/console/live/loop_.rs` feeds frames.

## Imaging frames

The console follows the imaging camera the paired scope node relays (030) on a
second connection of its own, for the imaging service alone, so imaging bytes
never share the heartbeat's connection. The connection is opened from the link's
own pairing, which under `--simulate` is private; no heartbeat, star frame, mount
call or raw frame ever crosses it.

`GET /api/imaging` answers the imaging view: `state`, and with `ready` the
camera's description, its status and the settings in force. While the link is
connected the console describes the camera, reads the settings in force and its
status every 2 s; in the states `no_service`, `no_camera` and `error` it asks again
every 5 s, and no sooner because a heartbeat was answered. When the link drops the
state is `no_link` within 3 s and the camera's settings are read again on return:
the camera keeps them, and so do the console's own three.

The console keeps three settings of its own, for one run of the console and never
in `session.json`: `exposure_ms` (1000 ms until set, kept within the camera's
range), `forward_kib_per_s` (a whole number from 64 to 1048576 KiB a second, sent
with each exposure as the forwarding limit, or no limit) and `save_at_node`. Only
an imaging plan under way brings them back (§ An imaging plan). Every
other setting is the camera's, changed through `PUT /api/imaging/settings` and
read back from the camera: an edit sends only the fields it names, `roi: null`
asks for the whole sensor, and the node's answer is what the view shows.

Frames are saved under the imaging folder, `imaging/` in the state folder or the
folder `--imaging-dir` names. `POST /api/imaging/frame` takes one: the node
exposes the camera for the settings' `exposure_ms`, the console receives the
samples on the imaging connection while the mount keeps tracking, and the frame
is saved untouched. The view's `frame` follows it: `id`, `state` (one of
`exposing`, `receiving`, `saved`, `shown` (a preview frame's end, below),
`failed` and `aborted`), `purpose`,
`exposure_ms`, `requested_at` and `roi`; with the cooler on, `set_temp_c`, the
temperature the file's `SET-TEMP` card is written from; from the frame's header
on, `width`, `height`, `bits`, `bayer`, `gain`, `offset`, `binning`, `temp_c`,
`start`, `date_obs`, `bytes` and `received`, and with `save_at_node` the node's
own copy as `node_file`, or the reason there is none as `node_save_error`; once
the last byte is in hand, `received_at`, and when saved, `saved_at` and `file`;
a shown preview frame has no `file` but a `crop` (§ Preview frames).
`roi` starts as the region the console's settings held and is replaced by the
header's when the header carries one, so a region moved by another client is
stamped as it really was.

While a frame is `exposing` or `receiving`, a second `POST /api/imaging/frame`
answers 409 `an exposure is already in progress` and a settings change 409
`an exposure is in progress`, and `POST /api/imaging/abort` ends it: the node's
exposure is stopped through `AbortExposure`, or a frame still being received is
stopped at the console, and the frame ends `aborted`, no file written for it.
A node that does not answer `AbortExposure` within 5 s, as over a link that has gone
quiet, is given up on: the console ends the frame `aborted` itself and drops the
call. The node's exposure may then run on to its end, and a frame asked for before
that fails with `the exposure failed: an exposure is already in progress`.
An abort with nothing in progress changes nothing. The view's `status.exposing`
is the console's own: true while its latest frame is `exposing`, false
otherwise. With `save_at_node` the node also keeps a copy of each frame under
its `[imaging] save_dir` folder, written before the frame's header leaves it,
so a frame lost on the link is not lost there.

Each whole frame is saved as `frames/<UTC date of the exposure's
start>/<id, six digits>.fits` under the imaging folder, written under a
`.part` name and renamed. The id is the console's own count, which starts after
the largest id in the date's folder and rises with every frame asked for, saved
or not. An imaging frame is never rewritten or replaced: when the name is
already taken the frame ends `failed` with
`could not save the imaging frame: <file> already exists` and the file there is
left as it is.

The file is one FITS image with the samples untouched, 16-bit samples stored
with `BZERO` 32768 and 8-bit samples as they are. Its cards, in order:
`DATE-OBS` (the exposure's start as UTC to the millisecond), `EXPTIME`, `GAIN`,
`OFFSET`, `XBINNING` and `YBINNING`, `XORGSUBF` and `YORGSUBF` (the frame's
region's origin in binned pixels), `CCD-TEMP`, `SET-TEMP` (when the cooler was
on with a set temperature), `BAYERPAT`, `INSTRUME`, `SERIALNO` (when the camera
has a serial), `IMAGETYP` (`LIGHT`, `DARK` for the purpose `dark` or `FLAT` for
`flat`), `ROWORDER`, `FRAMEID` and `PURPOSE`. `GAIN`, `OFFSET`, `CCD-TEMP` and
`BAYERPAT` are left out when the frame has none.

The time a frame took to reach the console is read from the view:
`received_at − start − exposure_ms/1000`, the time from the end of the exposure
to the last byte in hand, which is what the forwarding limit paces; that less
the scope node's own probe figure for the link is the link alone.

Each saved frame, and each shown preview frame, is also given a small colour
preview, in memory only and kept for the last eight frames given one, its
route shown as the frame's `preview`. It is made from the frame's samples as
they were received: each whole 2 × 2 cell of
the camera's mosaic becomes one pixel, red and blue their samples and green the
mean of its two, a mono frame one pixel a sample in all three channels; the
picture is then box-averaged by a whole factor until its longer side is at most
1280 pixels; and each channel is stretched from its median over the largest of
its 99.9th percentile's distance and thirty times its noise, mapped by
`255·asinh(10·t)/asinh(10)` with `t` the value's place in that span, so faint
stars show. The result is encoded as a JPEG of quality 85 and served by
`GET /api/imaging/frames/<id>/preview.jpg`, `image/jpeg`, while the frame is
among the last eight given one; a preview that cannot be made — a frame with no
pixels, such as a mosaic with no whole 2 × 2 cell — does not fail the frame,
whose view then carries no `preview`.

**One holder.** A part of the console that takes imaging frames one after
another holds the imaging camera while it runs. Meanwhile `PUT
/api/imaging/settings` and `POST /api/imaging/frame` answer 409, and
`set_imaging_camera` and `take_imaging_frame` a tool error, with `the imaging
camera is held by` and the holder's name. `GET /api/imaging`, the previews,
`POST /api/imaging/abort` and `get_imaging_camera` stay open to anyone, so an
exposure can always be stopped, except while an imaging plan runs: then the
abort and the stack's stop (`DELETE /api/imaging/stack`, `set_stacking` off)
answer 409 `an imaging plan is running: stop it first`, and Stop ends the plan
and its run. A single imaging frame from the page or an MCP
client holds no lease: while it is in flight a second one is refused with `an
exposure is already in progress`, as before. Preview frames are single frames
too, also when a client takes one after another: nothing holds the camera
between two of them, so a holder can start in the gap (§ Preview frames).

## Preview frames

A preview frame is an imaging frame taken only to be looked at: to focus the
imaging camera by eye on a bright star or a planet, or to frame a target. It is
taken at the settings in force, as `POST /api/imaging/frame` takes one, and is
refused with the same words, but nothing of it is saved: no file under the
imaging folder, no copy at the scope node whatever `save_at_node` says, and so
no solve. `POST /api/imaging/preview` takes one, and so does MCP's
`take_preview_frame`; the page takes none. Its `frame` in the view has
the purpose `preview` and ends `shown`, with its `preview` and its `crop`, or
`failed` or `aborted` as any frame does. Its id is the console's same count, so
the next saved frame's id comes after it.

A preview frame taken by one client shows to every client: all of them read the
same imaging view.

The crop is 200 × 200 cells of the frame around its brightest part, one picture
pixel a cell, a cell being a 2 × 2 cell of the mosaic or one sample of a mono
frame (or as many as the frame holds). The frame is cut from its top-left into
whole boxes of 32 × 32 samples, and the crop is centred on the box whose
samples sum the highest, the first in row order on a tie and the frame's own
centre when it holds no whole box, then moved in to lie within the frame, its
first column and row rounded down to a whole cell. A box's sum outweighs one
hot sample, so the crop follows a planet that drifts across the frame or the
bright star being focused on. It is turned into colour and stretched as the
preview is, but over its own samples and with no box average.
`GET /api/imaging/frames/<id>/crop.jpg` answers it as `image/jpeg` while the
frame is among the last eight preview frames, and 404 `the console no longer
holds that crop` after; its preview is kept among the last eight previews, as a
saved frame's is. For a picture that keeps up with the focuser, ask for the next
frame as soon as the last is `shown`. However short the exposure, a frame comes no
sooner than the camera's read-out, its download and the console's preview allow.

Nothing holds the camera between two preview frames. While one is in flight a
holder's start (the focus aid, darks or flats, the stack, an imaging run or the
finder alignment) is refused with `an exposure is in progress`, and once a holder
has started in a gap the next preview frame is refused with the holder's name.
Before anything else takes the imaging camera, ask for no more of them and wait
until the last preview frame is no longer in flight. This holds for an imaging
run that is to go on unchecked after a focus pause: the run takes the camera
back at once and ends `camera_failed` if a preview frame is still in flight.
The settings in force are the night's: put back the exposure and gain the
night's subs use before starting a stack or a run.

## Solving imaging frames

An imaging solve asks an imaging solver where a saved imaging frame points: the
place of its centre, the angle of its up axis east of north, its scale in
arcseconds a pixel, whether it is mirrored, and the number of stars matched. The
imaging solver is ASTAP's command-line program `astap_cli`, a free program
(MPL-2.0) the owner installs, together with one of its star databases; the
databases are built from ESA's Gaia mission, whose data asks for the credit
"ESA/Gaia/DPAC". The three flags name it: `--astap PROGRAM` is its program,
`--astap-db-name NAME` its database (required with `--astap`) and
`--astap-db FOLDER` the database's folder when ASTAP does not find it by itself.
`--astap` cannot be combined with `--simulate`; a desk console solves with the
simulated solver adapter, which answers from the simulator's truth instead.

`POST /api/imaging/solve` solves the latest saved imaging frame. It answers 200
at once with the imaging view, whose `solve` carries `frame_id`, `state`
(`solving`, then `solved` or `failed`), `requested_at`, `solver` and `hint`;
once the solve has ended, `took_ms` and `file`, and, solved, `ra_deg`,
`dec_deg`, `up_east_of_north_deg`, `arcsec_per_px`, `mirrored`, `cd_deg`,
`stars` and `warning`, or, failed, `reason`, `error` and `detail`. It answers
409 while the camera is not `ready`, when the console has no imaging solver,
while a solve is running, before any frame has been taken, while the latest
frame is still arriving, or when the latest frame was not saved. A solve that
has ended as failed is never asked for again by the console.

ASTAP is given a prepared copy of the frame, never the saved file itself: each
call makes a work folder `solver/` under the imaging folder, writes the copy
into it and removes the folder afterwards; leftovers from a console that exited
mid-solve may be deleted by hand. The solve's answer is written beside the
frame as a solve sidecar, `frames/<UTC date>/<id>.solve.json`, written whole
under a `.part` name and renamed over any earlier one, with `format`, `frame`,
`solver`, `requested_at`, `hint`, `solved`, `took_ms` and the solve's numbers or
the failure's `reason`, `error` and `detail`. The imaging frame's file is never
touched.

When ASTAP finds no solution and the hint has both a place and a field height,
the same solve asks ASTAP twice more before it ends, within the same time limit:
with 0.8 of the field height, first with ASTAP's own 2 × 2 averaging (`-z 2`),
then without. A short exposure of a dusty field shows only a few dozen stars,
and ASTAP reads only about as many from its catalogue. Told a smaller height it
reads fainter ones, which such a photo does show. An answer of these two tries
counts only when the field height it finds is within 1% of the hint's; if
neither counts, the solve fails with what the first try said. A frame that
solves the first time is asked about once.

A failed ASTAP solve keeps the imaging solver's standard output, error output
and `.ini` beside the imaging frame as `frames/<UTC date>/<id>.solve.log`, a few
kilobytes each, until a later solve of that frame or until removed by hand. It
holds every try, each later one under a line such as `again with -fov 0.3992 -z
2:`.
The log stays even when the console removes the imaging frame. Each solve first
removes that frame's old log; a solved solve, or a failure before the program
starts, leaves no new log. A failed solve's view and sidecar carry `log`, its
path relative to the imaging folder, when the log exists. Read it there or call
`solve_imaging_frame` through MCP to receive it after the solve's error words.

The five reasons a solve fails, with the `error` of each:
`not_solved`, `the imaging solver found no solution`; `too_few_stars`, `the
imaging solver found too few stars in the imaging frame`; `no_database`, `the
imaging solver has no star database it can read`; `timed_out`, `the imaging
solver gave no answer within <N> s`; and `failed`, with the words of the fault
itself. Each solve is limited in time: 120 s for a solve whose hint names a
place, 600 s for a search of the whole sky — a search of the whole sky may run
out its 600 s without an answer — and 30 s for a star measure.

A solve is told where to look by a hint, which names its source. The sources,
in the order they are taken: `pointing`, the session's latest live pointing
when its time is no more than 30 s before the exposure's start or after its
end; `last_solve`, the centre of the last imaging frame solved since the
console started, which stops counting once the session's target changes;
`target`, the session's target; and `none`, a search of the whole sky with no
place. A solve takes the first source that exists, and its radius is 3° for
`pointing`, `last_solve` and `target`, and 180° for `none`. A failed solve is
not asked for again: after three misses in a row — a miss is a solve that ended
`not_solved` or `timed_out` — the next solve takes the next source that
exists, ending at the search of the whole sky, and a solved solve starts
again from the first.

The hint's field height is the frame's rows times its binning times a scale,
over 3600. The scale has up to three sources, in this order: the kept scale;
`206264.806 × pixel size in mm / focal length in mm`, when a focal length is
set; and none, which leaves the field height out for the solver to find by
itself. Three misses in a row move from one source to the next that exists,
and from the last back to the first, so a kept scale that has stopped being
true is passed over and tried again later, and nothing has to be deleted by
hand; a solved solve starts again from the first. After a change of optics
nothing needs to be done: the next solves turn through the sources by
themselves, or give `--focal-length-mm` its new figure when the frame is under
0.3° high, the smallest height ASTAP searches for by itself.

Every solved imaging frame stores its scale, per sensor pixel, with its frame
id and time, in `relation.json` in the imaging folder, replacing the one
kept, and the imaging view carries it as `relation.scale`. The file names the
camera's model, serial, size and pixel size; a file made for another camera is
ignored. `--focal-length-mm FOCAL_LENGTH_MM` sets the focal length in
millimetres, shown as `relation.focal_length_mm`, and must be a number above
0; it sizes a solve's field until a scale is measured.

Beside the scale the console keeps how the camera is turned against the tube,
shown as `relation.turn_deg`, from 0° to below 360°: the frame's up less the
tube's up, degrees east of north. The tube's up is the way the middle of the
picture moves when the tube is tilted up on its mount: the vertical at the
place, turned by the lean of the base that the pointing model has fitted. Each
solved imaging frame that stores the scale, and each photo that a stack has
solved, whether it is then stacked or not, measures it at the solved place and
the middle of the exposure, when a site is set; without a site the turn kept
before stays. A stack's photo never changes the scale. Forgetting the scale
forgets the turn. It is not `relation.angle_deg`, which is the imaging camera
against the finder camera.

### The measured aim point

The console measures where the imaging camera's centre falls in the finder
camera's frame whenever it solves a whole-sensor imaging frame: it fits a
straight line, by least squares in each axis, through the finder camera's live
solves from 10 s before the exposure to 10 s after it, and reads the line at the
middle of the exposure; the imaging angle is the imaging frame's up east of
north less the finder frame's up seen there. A later spec that solves frames of
its own may offer each solve the same reading through `Imaging::note_solve`.

Three things take no aim reading instead, and the imaging view names which of
the six outcomes happened last, as `relation.last`: `no_live_pointing`, when no
live solve falls inside the exposure or fewer than three fall in its reach;
`moving`, when the telescope travels more than 60″ during the exposure beyond
the line's own error, or when the fixes scatter more than 90″ about the line;
and `off_frame`, when the imaging centre falls outside the finder camera's
frame.

The readings are smoothed (FR-024 to FR-027): the console holds the last five
aim readings and answers with the medians of their x, their y and their imaging
angle taken around the circle. With three or more held, a reading more than
120″ on the sky from the median aim point, more than 1° from the median angle
or of the other mirror sense is set aside and moves nothing, shown as
`relation.set_aside`; a reading that is none of those clears the ones set
aside. The third set aside in a row replaces what is held with the three, which
is how a camera turned in the focuser takes over without a control. The
session's aim point is set from the medians only when none is in force, when
the one in force was tapped, or when the medians have moved more than 10″ from
it: a tap or a reset is obeyed, and replaced at the next aim reading. An aim
reading made in a finder frame of another size drops everything held, since
its pixels mean something else.

An aim reading made at a finder camera scale more than 5% from the newest one
held drops everything held and hands its aim point to the session whatever its
distance. `line_up` is not done while the finder camera's scale differs by more
than 5% from the scale the aim point was set at.

A measured aim point within 5′ of the one in force is in force from the next
live solve, Track on or off; with Track on, Track then brings the target to it
gradually, at no more than 10″/s on the sky, and a push by hand is read as before.
One farther away waits while Track is on, shown as `relation.held`, until the
first live solve after Track is off or a Track on that starts Track again; a
restart forgets a held one. If the mount faults while Track is still bringing the
target to a newly measured aim point, or an aim point is measured while Track
restarts, the restart can take that move for a push and hold where the telescope
points; Track on brings the target back, as does the page's **Back to** button.

Once the session's aim point is the measured one and a kept scale sizes the
solve's field, a hint from a live pointing is narrowed to the sensor's diagonal
on the sky — the camera's whole width and height, whatever region the frame
covers, since the hint's place is the sensor's centre and a frame of a region
may lie anywhere on the sensor — never under 0.2° or over 3°. The live pointing
the hint uses is the finder camera's live solve nearest the exposure's own
middle.

`relation.json` in the imaging folder keeps the kept scale with the turn, as
`turn_deg`, and the time it was measured, as `turn_at`, and the aim readings
held and those set aside, each with the size of the finder frame it was made
in; they are read at start, and dropped when the camera differs. A turn alone
rewrites the file only when it differs by 0.1° or more from the one there. The
aim point itself is the session's, in `session.json`, marked `aim_measured`
while it was measured; a session whose aim point is not the measured one drops
the readings at its first solve.


## Focus

**Start focusing** on the page follows one focus star while the observer turns the
focuser: `POST /api/imaging/focus` with `{"star": true}`, which needs an imaging
solver. Its frames are 1 s long unless `exposure_ms` says otherwise; the page takes
5 s where 1 s shows nothing. Its first stage is Rough (`rough`): it takes
whole-sensor frames at binning 2 when the camera offers it, each with its
preview and its brightest spot's close-up. The pick favours the brightest
compact, unsaturated star near the middle that fits comfortably in the window;
with none there it looks farther out. Rings too far out of focus are not
measured: shrink them by eye, with a longer exposure or more gain if needed,
until a star can be picked. Rough keeps looking rather than ending.

While it follows a focus star, the console keeps the telescope following the sky
where it points, so that the star stays in the picture. Once `POST
/api/imaging/focus` or `set_focus_aid` has started an aid with `star`, and until
that aid ends, the console asks for Track at the place the finder camera's
latest live solve gives, at once and then once a second until Track is wanted,
through the same guards as `POST /api/track` with `here` true. It sends no GoTo,
the start does not wait for it, and the focus aid runs whether or not Track
starts. It does not ask while a GoTo runs or the mount is moving, nor in the
first 10 s after a Track it saw running has ended by itself. A Track already on
is left as it is, and Track stays on when the aid ends. A Stop while focusing
keeps Track off: the console asks no more until somebody turns Track on, or
focusing is started again. The aid's `focus.aid.follow` says how this stands:
`following`; `waiting`, with the `reason` once one is known; or `off` after a
Stop. An aid without `star` and a focus check turn no Track on and have no
`follow`. The journal has `focus: not following the sky: <reason>` once for each
different reason of one aid, and `focus: following the sky` the first time it is
followed.

With a star picked, the second stage, Fine (`fine`), follows it in a window 256
sensor pixels across, at the camera's smallest binning. The star's size is the
middle of the last five measured window frames, in sensor pixels, with
arcseconds alongside when the scale is known. Beside it stand the best so far
and the pass through focus: turn past the smallest size until it rises, then
come back. This number is never judged and never the focus record. It commonly
runs under the imaging solver's size for small stars, and for a star in the
middle compared with stars off the middle, where coma makes them larger; compare
it with its own best, not the record. Three window frames in a row that lose the
star, find it too large or find it too far from its last place go back to Rough.
**Another star** (`POST /api/imaging/focus/pick` with `{}`) picks another from a
new whole frame and starts its size history and best again; use it for a nebula
knot or an unhelpful star.

An observer's stop while Fine, **Done** on the page, waits for the field read: one
search of the whole sensor for the sharpest tile, then that focus region read
until five readings are held, each settled reading judged against the focus
record and the median of the five noted in it, as the focus aid notes it. It
takes at most fifteen frames, and ends sooner at a frame that cannot be
measured. With five never held by the fifteenth, it shows the last settled
reading with that reading's verdict and notes nothing, and reads `unmeasurable`
only when no reading settled. On a sparse field with no suitable tile, a
measurable whole frame is shown with its size and star count, with no verdict,
record or region kept; far-out tiles give no reading. The field read ends `done` and puts the
camera's settings back. A stop while Rough reads no field and ends `stopped`;
a second stop during the field read stops it. An imaging run's focus pause
also follows a focus star, but closing that pause reads no field and changes
no region: the run's own focus check reads again after the pause.

A focus reading is the size of the stars in an imaging frame, measured by the
same imaging solver that solves the frames: the median half-flux diameter, in
sensor pixels, of the stars in the region the console read. Once a scale is
known — an imaging solve's, or the focal length's — the console shows the
reading in arcseconds; until then it is in sensor pixels, which compare exactly
for one camera on one telescope. A frame with fewer than five stars says
nothing, and one whose stars are larger than 20 frame pixels is far out of
focus: the imaging solver's own limit, beyond which its star sizes stop being
trustworthy. Focus readings in the imaging view's `focus`, and in the imaging
run's `focus`, are in the `unit` beside them: `arcsec`, or `px`, sensor pixels.
The focus star's sizes and the sparse field's `whole.px` are always in sensor
pixels. At binning 1 and 0.55″ a sensor pixel, the far-out limit is about 11″.

The sensor's nine tiles — a third each way — are the candidates for the focus
region, the part of the sensor the console reads while focusing: the optical
axis rarely lands in the middle of the sensor, and the stars are smallest
where it lands. Without `star`, `POST /api/imaging/focus` with `find`, or with
no focus region kept, takes one whole-sensor imaging frame, measures the nine tiles and keeps
the sharpest; `tile` (`{col, row}`, each 0 to 2) reads that tile for this run only
and changes nothing kept: no whole-sensor frame, no region, no record and no setup
evidence, its readings judged and shown. The found region is kept in `focus.json`
and reused by the next start. Far out of focus, where no tile can be measured,
the aid reads the far-out tile with the smallest size for the time being and shows its rough
size, keeps no region, and looks for the sharpest tile again at its first
settled reading; sizes above the limit are rough, so such a tile is only a
place to read a number to turn the focuser by.

The focus record in `focus.json` is this camera's own history: tonight's
smallest reading noted, and the smallest of the earlier nights'. It is noted
from the median of the last five readings held, once five are held: five since
the last turn of the focuser, all of one tile. A night is 12 hours, counted
from the night's first reading noted, so it needs no site and no time zone.
Only the open focus aid sets the record, including the field read after
following a star, which takes at most fifteen frames: a check's own reading
sets nothing, because the smallest of many single frames is biased low, and a
check that set the record would be judged against itself the next time.
Tonight's part judges every reading whenever tonight has one, and the earlier
nights' part only before tonight's first reading noted: an earlier record may
belong to other optics, and tonight's is what tonight's sky and optics allow.
A pass through focus on the focus aid or the focus star marks tonight's part
passed, which the setup checklist counts. The record is kept with the scale an
imaging solve measured, and a record made at a measured scale more than 5% from
the one in force is another telescope's and judges nothing; a record made
before any imaging solve carries no scale, so if the camera is moved to
another telescope before either was solved on, remove `focus.json` to start
again.

Every settled reading is judged against the record: `good` within 10% of it
(and any reading smaller than it), `slightly_soft` within 30%, `clearly_out`
beyond that, `unmeasurable` on a frame that measures nothing, and `no_record`
while this camera has none. No verdict says focus is good in absolute terms:
seeing, collimation, a mirror still cooling and tube currents enlarge stars
just as a focus error does, which is why the reading is judged against this
camera's own record and never against a fixed number.

Seeing also grows with the air a star is seen through: the part of a star's size
that seeing makes grows as the airmass to the power 0.6, the airmass being the
secant of the zenith distance. While Track is tracking and a site is set, each
reading carries the geometric altitude of Track's target at the middle of its
exposure, and the record keeps the altitude of the reading that made it. A
reading is then judged against the record carried to its own altitude: its size
times the ratio of the two airmasses to the power 0.6, that factor never by less
than 1 or more than 1.30, so the air never makes the record stricter and never
lets a low target off by more than a slightly soft focus. A record of 4.6″ read
at 74° judges a reading at 37° as a record of 5.98″ would. The record's own parts
are compared with each other as read. With either altitude unknown (Track not
tracking, no site, or a record made before the console kept altitudes) the record
judges as it is. The record's parts show their `alt_deg`, the latest reading its
`alt_deg`, and a carried reference shows `carried`: the record's own size `from`,
its `from_alt_deg` and the reading's `alt_deg`.

The aid runs under the imaging camera's lease, held as `the focus aid` from
its start until the settings are back. It remembers the camera's exposure,
binning, region of interest and save setting, and sets its own focus exposure.
Without `star`, it uses the smallest binning and reads the focus region alone,
one frame after another; with `star`, it uses Rough's whole frames and Fine's
window as above. Its imaging frames are saved like any others under the
purpose label `focus` and removed once the next is saved, but for the last one, and but for
one an imaging solve was running on. While it runs, an imaging frame or a
settings change asked for meanwhile is refused with `the focus aid` in the
words, and a start is refused the same way while something else holds the
camera. However it ends — `stopped`, by a stop without a field read; `done`,
by a check or a field read; `failed`, by a fault; or `no_region`, when no tile
had five stars to measure — it puts
the settings back and releases the camera. A camera still stopping an aborted
exposure can refuse the settings for a moment, so a put-back the scope node
refuses while the camera is ready is tried again once a second for up to 5 s,
and a stop answers that much later. One that never takes is the aid's
`restore_error`. The exposure and `save_at_node`, which are the console's own,
come back all the same, but the camera keeps the aid's region and binning until they are changed
by hand: **Use all of it**, on the page under **Camera**, or `PUT /api/imaging/settings`
with `{"roi":null}`. Until then the region is named as the aid's, even after a
later check, and the next aid or check puts the whole sensor back rather than
keep it.

From the readings alone the aid works out what to tell a hand on the
focuser: the median of the last three readings, the median of the last five
for the focus record, a reading more than 15% from the median of the three as a
turn of the focuser, the two frames set aside after each turn while
the telescope stops shaking, the trend of the last turn, the best of the last
600 settled readings, and `found` once the reading has been far from the
best, near it, far and near again. Turn the focuser one way until the reading
has passed its lowest and risen again, then come back to the lowest.

The focus check, `POST /api/imaging/focus` with `check`, is the aid that stops by
itself, and notes nothing in the record. A focus check without `exposure_ms`
takes its frames at 1 s, as the focus aid does, so wind that widens the stars of
a long frame does not pass for a slipped focus. If its region holds too few
stars, it reads the whole sensor instead, keeping the region unchanged; a search
with no suitable tile but a measurable whole frame also checks the whole sensor.
The whole sensor's stars may be 10% wider than the region's before they are
judged, and the reference shown stays the record's. Only when the whole sensor
shows too few stars at 1 s does it take frames at the imaging camera's exposure,
at most 10 s, when that is longer than 1 s; a search's whole frame with too few
stars does the same, while a far-out one ends the check with `no_region`. A
check whose frames are longer than 1 s, those or ones its `exposure_ms` asks
for, can warn but never reads `clearly_out`: what would read so reads
`slightly_soft` against a record and `no_record` without one, and such a check
changes nothing in the setup checklist. The region, the whole sensor and the
longer frames each start with no readings. A check ends at its first settled
reading with that reading's verdict, at its first unmeasurable frame with that
frame's, or after nine imaging frames with the verdict of the middle one of
their sizes, shown as its median.

All of this is in the imaging view's `focus` object, and is kept in `focus.json`
in the imaging folder: the camera, the focus region and the focus record,
removed only by hand. Track a field of stars first, away from any bright nebula;
a sparse field, such as one far from the Milky Way, may leave a tile with fewer
than five stars at the default focus exposure, and the cure is a longer one
(`exposure_ms`) or focusing on a richer field nearby first and coming back.
`cadence_ms` is how long one reading takes, and a forwarding limit makes it much
longer, so clear the limit while focusing. Once focus is close, the field read
finds the sharpest tile again.
The API's `find` also searches again after a change of telescope or collimation.

## Finder alignment

While the observer turns the finder camera's ring screws, the finder alignment
shows where the imaging camera's centre lies from the finder camera's centre, as
the finder camera sees it, also when that is off the finder camera's frame, and
is done once that centre has held in the middle of the frame for two frames in a
row. It moves nothing. On the page it is **Line up the finder**, under **Finder
camera** behind the dots.

`POST /api/imaging/align` starts it, with the body `{}` or `{"exposure_ms": N}`.
It holds the imaging camera's lease as `the finder alignment`, remembers the
exposure, the region of interest and the save setting, and takes one
whole-sensor imaging frame after another at 500 ms or `exposure_ms`, under the
purpose label `align`, without a node copy; the binning stays as it is, and
2 × 2 sends a quarter of the bytes. With Track off the sky drifts 15.041″ a
second at the celestial equator, the more slowly the nearer the pole, so an
alignment frame may trail at most 8.8″ of sky (16 sensor pixels at 0.547″ a
pixel). It shortens a longer ask to the limit in whole milliseconds rounded
down, and for as long as that run's view stands its `align` carries `asked_ms`,
the exposure asked, and `warning`, `asked <asked> ms, used <used> ms: in <asked>
ms the stars trail about <trail>″ with Track off, over the 8.8″ an alignment
frame may trail`, the trail to one decimal. An ask within the limit, and the
500 ms default, run as asked with neither key. Each frame's file and solve sidecar go once
the next frame is saved, but for the last, and not while an imaging solve asked
for meanwhile reads it. Each frame is paired with the finder camera's live solve
nearest the middle of its exposure, no more than 5 s from it; with none, its
`outcome` is `no_live_solve` and it is not solved. Otherwise it is solved with
a hint that names that live solve's centre, a 10° radius and the field height
an imaging solve would be given; a frame that does not solve says so with the
solver's words, and the next frame looks again. `align` in the imaging view
carries `state` (`running` or `ended`), `since`, `exposure_ms`, `frames`, `last`
and, once ended, `ended` (`stopped` or `failed`) and `error`. A measured frame's
`last.centre` carries `x` and `y` in the finder camera's pixels, outside the
frame when the centre is, `right_deg` and `up_deg` along the frame's own rows
and columns (the chart rotation is not applied), `separation_deg` on the sky,
`on_frame` and `middle` (within a quarter of the frame's width and height of its
centre); a frame that did not solve carries `last.unsolved`, how many frames in
a row have not. `last.done` is true once this frame and the one before it each
put the centre in the middle. Each solve is offered to the measured aim point as
`Imaging::note_solve` offers any, and `last.aim` is what that made of it,
`relation.last.outcome`'s word: `measured` or `replaced` when the aim point took
this frame's reading, and `set_aside`, `moving`, `no_live_pointing` or
`off_frame` when it did not, in which case a later imaging solve measures it.
`DELETE /api/imaging/align` stops it, puts the three settings back and frees
the camera; it waits for a solve in flight, which ASTAP's limit holds to 120 s.
It is refused while the camera is not ready, without an imaging solver, while
it already runs, while Track is on, without a field height, when the finder
camera has had no live solve for 30 s, during an exposure no lease holds, for an
exposure outside the camera's range, and while another procedure holds the
camera, with that procedure's name. Track turned on while it runs ends it,
`failed`.

Turn Track off first, and back on after: a turned screw moves the pointing the
console reads, and Track would follow it or drive the mount back. Point the
telescope at a field of stars both cameras solve. Give the imaging camera's
field height first: `--focal-length-mm`, or a scale kept by an imaging solve.
After a change of optics, solve imaging frames (§ Solving imaging frames)
until one solves before aligning: the alignment's frames that do not solve
count no misses, so they never move the field height to its next source, while
an imaging solve asked for during a run counts as it always does.

## Collimation

The collimation check says how far the main mirror's axis misses the middle of
the picture, and whether the last turn of a knob helped. It judges the main
mirror only: set the secondary with a red dot laser first. It never names a knob,
never moves the telescope and never turns tracking on or off. It needs both
`--aperture-mm` and `--focal-length-mm`, and an imaging camera; not an imaging
solver. The star is a small artificial one about 100 m away, out of focus so that
it shows as a ring, and pointed at by hand.

### The formulas

Places are in mm on the sensor from its middle, x to the right and y down in the
photo. `F` is the focal length over the aperture. `p` is the middle of the circle
fitted to the ring's outer rim and `w` the ring's width; `s` is the middle of the
circle fitted to its inner shadow, `e` the shadow's radius over the rim's, and
`L` the middle of the ring's light.

- The axis as the shadow shows it: `b = p − (p − s) · 16F² / (3 · (1 − e²))`.
- The axis as the light shows it: `a = p − (p − L) · 16F² / (2 − e²)`.
- The opening's own faults (the shadow off the middle, uneven light, a cut rim)
  grow with the ring's width and turn round on the other side of focus, and coma
  does neither. With `b₁`, `w₁` on the first side and `b₂`, `w₂` on the other,
  the lean is `k = (b₁ − b₂) / (w₁ + w₂)`, and on the other side the mirror's
  axis is `b + k · w`. The light has a lean of its own, from `a`.
- How far off the mirror is: the distance of the axis from the sensor's middle.

### The photos

The check holds the camera as `the collimation check` and takes whole-sensor
photos, binned 2 when the camera offers it and its pixels are under 6 µm. It
starts at 100 ms; a ring too bright or above 60% of full scale halves the next
exposure, and no star or a ring under 25% doubles it, up to 2000 ms. Exposure,
binning, region and `save_at_node` are put back when it ends. Only the last
photo's file stays.

### When there is no reading

In this order: `no_star`, nothing stands out; `too_small`, the rim's radius is
under 12 cells (a cell is the 2 × 2 samples of a colour sensor); `too_large`, the
ring is over 1.6 mm across; `edge`, it lies within 1.3 rim radii of the photo's
edge; `too_bright`, over 2% of it is saturated; `unclear`, too few directions
have a rim or a shadow.

### Settled, both sides, steps and advice

- **Settled.** Of the last five rings since the star last moved, at least three,
  all with `p` within 0.15 mm of the median `p` and `w` within a tenth of the
  median `w`. The settled values are their medians. A photo with no reading, or a
  ring over 0.3 mm from the median `p` or over a tenth from the median `w`, empties
  the list. `moving` is six rings in a row, none settled, more than 0.3 mm apart.
- **Both sides.** `side` is `first` until a `too_small` photo after a settled ring
  (`other`: the focuser is going through focus). The next settled ring works out
  the leans (`both`). A `too_small` photo at `both` forgets everything measured and
  starts over. The console can't see which way the focuser was turned, so go on
  through the sharp point and do not turn back.
- **Steps.** `now` follows the settled axis. When it settles again after the list
  was emptied, 0.3 mm or more from `now`, the old `now` becomes `before`. A push of
  the telescope moves the star and not the axis, so it is no step.
- **Good and advice.** A reading is `uneven` when the corrected `a` and `b` lie
  more than 1.0 mm apart. The mirror is good when the axis is at most 1.0 mm off
  and the reading is not uneven. With `d = now − before`, `u = d/|d|` and
  `t = −now · u`, the first case that fits is `through` (`side` is `first`),
  `centre` (the star is further from the middle than half the sensor's shorter
  half side), `uneven`, `lock` (good), `turn` (no `before`), `other` (`|t|` under a
  quarter of `|now|`), `on` (`t > 0`, `times` is `t/|d|`) or `back` (`times` is
  `−t/|d|`).

### The view

`GET /api/imaging`, and every route that answers the imaging view, carries
`collimation` only while the camera is `ready` and the console has both
`--aperture-mm` and `--focal-length-mm`. Until the first start it is
`{"state": "idle"}`. After that:

```json
{"state": "running", "since": 1798750000.0, "exposure_ms": 100.0, "photos": 7, "frame_id": 41,
 "reading": "settled", "side": "both", "star": {"x_mm": 0.4, "y_mm": -0.2, "across_mm": 0.72},
 "axis": {"x_mm": 1.3, "y_mm": -0.9}, "off_mm": 1.58, "good": false, "good_within_mm": 1.0,
 "advice": {"do": "on", "times": 1.4}}
```

- `state` is `running` or `ended`, and `since` is when it was started, in console
  Unix seconds.
- `exposure_ms` is the exposure the check is at, and `photos` how many have been
  read. `frame_id` is the latest of them, absent before the first.
- `reading` is `starting` before the first photo has been read, then `settled`,
  `settling`, `moving` or one of the reasons above for there being no reading.
- `side` is `first`, `other` or `both`.
- `star` is the latest photo's ring (`p`, and `w` as `across_mm`), absent when
  that photo had none.
- `axis`, `off_mm` and `good` are those of the last settled reading since the
  start. They are absent until `side` has become `both`, and again when it goes
  back to `first`. `good_within_mm` is the limit of `good`.
- `advice` is there only while `reading` is `settled`. Its `do` is one of the
  cases above, and `on` and `back` have `times`.
- An ended check keeps its last values and adds `ended_reason`, `stopped` or
  `failed`, with `error` for the latter, and `restore_error` when the settings
  could not be put back. A new start clears all of it.

### Limits

The limits of 1.0 mm, 0.3 mm and 0.15 mm come from computation and the scatter of
thirty photos, and are not yet proven on the telescope. A reading scatters by
about 0.5 mm from photo to photo on the real sky, and reads a few percent low for
an off mirror. With the star displaced from the middle the error grows with its
distance from the axis. The check can't tell a tilted secondary from a main mirror
that is off. `POST /api/imaging/abort` ends a check as `stopped`; a failed photo,
or a camera no longer ready, as `failed`.

## Focusing the finder camera

The finder camera has a focus aid of its own, apart from the imaging camera's
(§ Focus): `POST /api/finder-camera/focus` starts it, `DELETE` stops it, and
`GET` reads it. On the page it is **Focus it**, under **Finder camera** behind the
dots.

The aid holds the finder camera's automatic exposure and gain while it runs,
then returns them to automatic. A run ends `failed` when the observer changes
either during it: the scope node's automatic exposure steps whenever the star
count leaves 25 to 40, which turning the focuser does, and the star count beside
the reading means something only at one exposure.

It asks the scope node for one raw frame after another (the raw frames of
recordings, one star frame's pixels each, `width × height` bytes on the scope
link) and measures each at the stars the node found in that frame: the median
half-flux diameter, in the finder camera's pixels, of at most 15 of the
brightest stars whose box of 33 pixels lies inside the frame and holds no
other star, and whose own pixels are all under 250. Each star's light is
summed in circles round its centre a fifth of a pixel at a time, so the
reading follows a star smaller than two pixels and does not jump as a star
moves across the pixel grid. A frame with fewer than five such stars says
nothing (`too_few_stars`), and one whose median is above 20 pixels is far out
(`far_out`), as for the imaging camera. The readings go through the imaging
camera's own arithmetic: the median of the last three since the last change,
a reading more than 15% from it as a turn of the focuser, the trend, the best
so far and `found` once the reading has been far from the best, near it, far
and near again. Beside the reading, `last.detected` says how many stars the node
detected in that frame.

It does not stop the live solve, which goes on with the same frames; Track
may stay on, and keeps the stars still. Each reading costs one raw frame on
the scope link, 1,228,800 bytes for the finder camera's 1280 × 960, so run
the console beside the scope node on the Raspberry Pi, as the field kit does: over a
slower link, such as a phone's hotspot, one raw frame can hold up the link's
heartbeat until the link drops. It ends `stopped` by a stop, or `failed` with
the words when the scope node is not connected, cannot send raw frames, sends
none for 15 s, or changes exposure or gain. Far out of focus the scope node
finds no stars at all, and the aid says so: turn the focuser slowly through
its range, watching the live preview, until stars show, then use the aid.

At its sharpest a star may be small enough for the scope node's detection to
take it for a hot pixel, as cedar-detect itself warns. If the detected count
falls as the reading reaches its lowest, come back to where the count is
highest within a tenth of the best: the live solve needs the stars more than
the last tenth of sharpness. After a change of optics (a spacer, a reducer)
stop the aid and start it again, since the best so far is the old optic's.
Sizes are in the finder camera's pixels, which compare exactly for one camera
behind one optic.

## Calibration frames

A master dark records the sensor's own signal, including its offset and fixed
pattern. A master flat, with its own dark subtracted and each colour normalised
by its median, removes vignetting and dust shadows. A bad-pixel map names sensor
samples to repair from good neighbours of the same colour. The calibration
function works on the sub's mosaic: subtract the master dark first, divide by
the master flat next, then repair bad pixels, all before any colour processing.
It keeps values below zero. Its report says `applied` or `missing` for `dark`
and `flat`, and `map` or `sub` for `bad_pixels`: without a map, hot pixels are
found in the sub itself. It also counts `repaired`, `not_repaired` and `low_flat`
samples; a flat sample below 0.1 is repaired instead of divided by.

A master dark's bad-pixel map lists, row by row from the top, every sample
that is not finite or reads more than 3.5 spreads above its median. The spread
is the median less the 16th percentile, at least one count; a fixed column
pattern therefore widens the spread instead of being mapped. The map is kept
beside the dark as `darks/<id>.badpixels.json`, format `finder-bad-pixels/1`,
with `width`, `height`, `level`, `spread`, `sigmas` (3.5) and `pixels` (x, y
pairs); its size is the master's `bad_pixels`. More than 1 percent of the
samples is too many: no map is written and the search in the sub stands in
for it. A master only added to the library has no map until one is attached.
An unreadable map, an unknown format or a size that differs from the sub also
falls back to that search, with the reason in `problems`.

Without a map, a hot sample must pass three tests: it stands more than eight
of its colour's noises above its largest same-colour neighbour along the row
or column; its height above its colour's median exceeds five times that
neighbour's height; and at most one touching sample is lit. A touching sample
is lit only above both three of its own colour's noises and a tenth of the
candidate's height above its median. Noise is the colour's median less its
16th percentile, at least one count. Same-colour neighbours are two samples
away on a Bayer mosaic, one on mono. Repairs take the median of the good
neighbours, leaving other bad samples out. This search can take the cores of
stars under 1.4 samples across at half height, or whose peaks stand under
about 30 noises above their median. Three hot pixels that touch can be left
unrepaired; in nebulosity a hot pixel must stand more than ten times the
nebulosity's height above the median to be found.

The library lives in `calibration/` under the imaging folder (`imaging/` in
the state folder, or `--imaging-dir`). Its files are `index.json`, format
`finder-calibration/1`; `darks/<id>.fits`; `darks/<id>.badpixels.json` for a
dark's map; and `flats/<id>.fits`. Masters are 32-bit real FITS images, so a
mean finer than one count is retained. An id is `dark-` or `flat-` followed by
the UTC second as `YYYYMMDDTHHMMSSZ`, with `-2`, `-3` and so on for collisions.
Writes use a `.part` file and rename it, and never replace a master. An
unreadable index yields an empty list and `error`; the next addition moves it
to `index.json.unreadable` before writing a new index. The library is separate
from `session.json`.

Each master's entry lists all these keys, with absent values written as null:

- `id`, `kind`, `made_at` (console Unix seconds), `frames` and `checked`
  (whether the dark test judged the contributing darks).
- `model`, `serial`, `width`, `height`, `origin_x`, `origin_y` (origin in binned
  pixels), `bits`, `bayer`, `gain`, `offset` and `binning`.
- `set_temp_c`, `temp_c` (mean sensor temperature) and `exposure_ms`.
- `level` (a dark's median), `bad_pixels` (its map's size), `label` (a flat's
  label), `imaging_angle_deg`, `level_share` and `dark_frames` (the flat's darks).
- `file`, relative to `calibration/`.

The index also keeps `optics_changed_at`, the console Unix seconds of the last
*I changed the optics*, absent before the first. A master flat made before it is
never selected. The API lists that flat with one more key, `"set_aside": true`,
which no other master has; its entry and its file stay as they are.

The FITS structural cards are `SIMPLE`, `BITPIX` (-32), `NAXIS`, `NAXIS1` and
`NAXIS2`. After them come `IMAGETYP` (`MASTER DARK` or `MASTER FLAT`), `CALID`,
`NFRAMES`, `NDARKS` (flats only), `DARKTEST`, `EXPTIME` (seconds), `GAIN`,
`OFFSET`, `XBINNING`, `YBINNING`, `XORGSUBF`, `YORGSUBF`, `CCD-TEMP`,
`SET-TEMP`, `BAYERPAT`, `INSTRUME`, `SERIALNO`, `ROWORDER` (`TOP-DOWN`) and
`DATE`; flats also carry `FLATLBL` and, when known, `IMGANGLE`. Optional
camera settings and temperatures are omitted when unknown. `DARKTEST` is
false when the dark test was skipped.

Every matching master must have the same camera model and serial, delivered
width and height, binned origin, bit depth, Bayer pattern and binning as the
imaging frame. A dark also needs gain and offset both absent or equal within
0.001, and exposure within 1 ms. With set temperatures, both must have one
and differ by at most 1.0 °C. With neither set, sensor temperatures must be
within 8.0 °C, or one may be unknown. The nearest temperature wins, then the
newest `made_at`, then the greatest id. A flat needs only the camera, size,
origin, bits, pattern and binning: its gain, offset, set temperature, exposure
and sensor temperature do not restrict its match. A requested flat label
restricts it to that label; otherwise the newest flat wins, then the greatest
id. A flat from before the optics changed is never one of them. Masters are
listed oldest first, by `made_at` then id.

A camera turn of more than 1.0° since the selected flat produces
`flat_turned_deg`; the flat is still selected. The imaging angle is known only
while the aim point is the measured one. Take new flats after turning the
camera. These five tolerances — 0.001 for settings, 1 ms for exposure, 1.0 °C
for set temperature, 8.0 °C for sensor temperature and 1.0° for the turn
warning — are independent of any camera model.

`GET /api/imaging/calibration` always answers 200 with the library object,
exactly `{"masters":[]}` on a console that takes no imaging frames. While the
camera is ready, that same object is `calibration` in the imaging view and in
the session's `imaging`, including those returned by MCP. `match` describes
the latest imaging frame seen saved whose purpose is neither `dark`, `flat`,
the focus aid's `focus`, the finder alignment's `align` nor the collimation
check's `collimation`, using that imaging frame's own set temperature.
It is absent until such an imaging frame is seen and stays through later
exposures, darks, flats, focus frames and the photos of the finder alignment
and the collimation check. It names the imaging frame's id as
`frame`, the selected `dark` and `flat`, the dark's `bad_pixels`, and lists
what is `missing` in dark, flat, bad-pixels order.

`DELETE /api/imaging/calibration/{id}` removes a master and its files and
answers 200 with the updated calibration object. An unknown or malformed id
answers 404 with `no master or set has the id <id>`; malformed ids touch no
files. A console without imaging answers 409 with `this console takes no
imaging frames`. Same-origin writes apply first, so a foreign Origin answers
403 even without imaging. Masters and their files are kept until this DELETE
route removes them; there is no automatic expiry.


Cover the telescope, then send `POST /api/imaging/calibration/darks` with
`{"count":20}` to take darks at the exposure, gain, offset, binning and set
temperature in force. The answer is immediate: `set` names the latest set's
`id`, `kind`, `state`, `wanted`, `taken` and `exposure_ms`; as measurements
arrive it adds `offset_level`, `level`, and on failure `error`. The set first
reads an **offset frame**, a dark at the camera's shortest exposure. Its
median is the **offset level**; its noise is that median less the 16th
percentile, with a floor of one count. Then it takes the requested number
of darks, averages their samples, saves the master dark and attaches its
bad-pixel map. The offset frame is excluded from that mean and from the
master's mean sensor temperature.

The dark test refuses in this order:

- An offset level above 20 percent of full scale:
  `the camera is not covered: its shortest exposure reads <level> of <full scale>`.
- Any dark's median more than twice the offset frame's noise above the offset
  level: `the darks are not dark: one reads <level> against an offset level of <offset level>; cover the telescope`.
- Any dark with more than eight bright samples, and more than one in 10,000
  of its samples, beyond those the offset frame holds. In each dark the count
  takes the samples brighter than that dark's own median by more than 8 times
  the offset frame's noise, colour by colour and excluding hot pixels, less
  those the offset frame holds:
  `the darks are not dark: one holds <n> more bright samples than the offset frame; cover the telescope`.

These failures add no master and put `not_dark: true` in `set`. A covered
warm sensor, a long exposure or sensor glow can read above the line; a
field with almost no stars can pass despite being uncovered. The third
refusal's count was measured on capped darks up to 12.5 s. Sensor glow in
a longer dark can still be refused: it was not measured. A very short
exposure of an uncovered telescope can still pass. Only when the
telescope is covered, `{"count":20,"anyway":true}` takes and averages the
darks whatever these three tests say. The resulting master's `checked` is
false and its FITS card `DARKTEST` is F; otherwise they are true and T.
A sensor more than 1.0 °C from its set temperature fails even with `anyway`:
`the sensor is at <t> °C, not yet at its set temperature <s> °C`.
Every saved imaging frame's own settings and exposure must agree throughout
the set; a camera changing them fails with
`the imaging settings changed during the set`.

Every dark, including the offset frame, is kept as an ordinary imaging
frame under `frames/`, with purpose `dark` and `IMAGETYP` DARK. At the
worked example's 4944 × 3284 size, 20 darks cost about 650 MB of saved
imaging frames and their master about 65 MB. They are not automatically
deleted. Stop a running set with `DELETE /api/imaging/calibration/<id>` or
by aborting its exposure with `POST /api/imaging/abort`. The final state
is `done`, `failed` or `stopped`; before publishing it, the console puts
the original exposure back and releases the imaging camera. The
exposure comes back also when the camera or the link is away.

A set holds the imaging camera from acceptance until its end: an imaging
frame, a settings change, the focus aid or a stack asked for meanwhile is
refused with `a set of darks or flats` in the words. A set asked for while
another holds the camera is refused with that holder's name. A request
while a single imaging frame is in flight answers `an exposure is in progress`;
a request while another set runs answers
`a set of darks or flats is already being taken`. A single imaging frame
started on another thread just before the set acquires the camera can
make the set's first settings change fail, before any dark is taken.


With a flat panel lit, send `POST /api/imaging/calibration/flats` with
`{"count":20,"label":"desk"}`. The count is from 3 to 64. A **flat label**
is the short name for flats taken through one optical train, kept with their
master flat: 1 to 32 characters of `a` to `z`, `0` to `9` and `-`, starting
with a letter or digit. Use a label to distinguish optical trains; take new
flats when the camera is turned.

The first step starts in `search`: it finds an exposure whose largest colour
median is 40 to 50 percent of full scale (2^bits − 1). It starts at the
exposure in force, within the camera's range and at most 30 seconds. A level
at least 90 percent sends the search to one eighth of that exposure;
otherwise it doubles a dim first exposure or halves a bright one. Once two
unsaturated readings are available, their straight line predicts the exposure
for 45 percent. Each exposure is rounded to 0.001 ms, with at most eight
search frames. The failures describe what to fix:

- `the flat's level does not rise with the exposure: <a> ms and <b> ms read <A> and <B>`.
- `the flat is too dim: <e> ms reads <p>% of full scale; is the panel lit?`.
- `the flat is too bright: <e> ms reads <p>% of full scale; dim the panel`.
- `no exposure put the flat between 40 and 50% of full scale in 8 tries; the last, <e> ms, read <p>%`.
- After the search, a flat outside the window fails with
  `a flat reads <p>% of full scale, outside 40 to 50; is the panel steady?`.

The console then takes the requested flats in `frames`, excluding the search
frames, and holds their sum in `needs_darks`. The view adds `label` and the
flats' mean `level_share` of full scale. Cover the telescope and send
`{"darks":true}` to the same route. This second step is `flat_darks`, with
`darks_taken` counting its darks while `taken` still counts the flats. It
reads one offset frame and then the same number of darks at the flats'
exposure, using the three dark tests above. `{"darks":true,"anyway":true}`
passes those tests and records `checked` false and `DARKTEST` F. Settings
and set-temperature checks still apply. Failure returns to `needs_darks`
with `error` and, when the dark test refused it, `not_dark`, so it can be
retried with the flats still in hand.

The master flat is the mean of the flats less the mean of their darks,
normalised by each colour's median, with samples not above zero set to zero.
Its entry and FITS cards keep the flat label, counts of flats and darks,
exposure and the flats' sensor temperature. Each search exposure, flat and
dark is kept under `frames/` as an ordinary imaging frame, with purpose
`flat` or `dark`. The master is saved under `calibration/flats/`.

Each step holds the imaging camera while it runs, restores the exposure that
was in force before that step, and releases the camera before publishing
`needs_darks`, `done`, `failed` or `stopped`. Waiting flats hold no lease:
the camera is free for imaging frames and settings changes between the two
steps, but the settings must agree again when their darks are taken.
While flats wait, requests for new darks or flats answer
`flats are waiting for their darks: take those or drop them first`.
`DELETE /api/imaging/calibration/<id>` drops waiting flats at once, or stops
a running step. Flats in hand live only in memory and are lost when the
console restarts.

## Live stack

A stack builds one picture from subs taken one after another: each is
calibrated, turned into colour, placed on the reference sub's grid and
averaged, with outliers rejected. It runs on whatever the imaging camera
points at. Do a GoTo and turn Track on first. Stacking does not move the
telescope or start Track for you. A trailed sub that solves is stacked
unless the focus gate finds it soft; there is no separate trailing test.

Start with `POST /api/imaging/stack` and `{}`, or MCP `set_stacking` with
`{"on":true}`; the page starts one to photograph a spot from where the
telescope stands. The stack holds the imaging camera from its start until its
taking task returns as the stack ends, releasing it before the final files are
written. Single imaging frames, the focus aid and a set of darks or flats are
refused while it holds the camera, with `the imaging camera is held by the
stack`. A stack requested while another holder has the camera is refused with
that holder's name. A single imaging frame already in flight also refuses a
start. The finder camera continues solving while the imaging camera stacks.

Subs are handled in this order: check the saved frame and its settings
against the reference sub, choose a hint, solve, take and judge a focus
reading when the focus gate is on, check its placement, read and calibrate
its mosaic through the calibration library, turn it into colour, match its
background and add it with rejection. The first accepted sub is the
reference sub. Missing masters do not stop stacking; `missing` says which
of `dark`, `flat` and `bad_pixels` were absent for the latest calibrated sub.

A sub's hint comes first from live pointing carried through the aim point,
then from the stack's last solved sub, then from the session's target, or
from no position. The initial hint and the fallback after three successive
solve misses use the imaging solver's usual hint selection, which can also
use a previous imaging solve. A live pointing always takes precedence.
The stack's own hint uses its last solved centre and this sub's diagonal
on the sky as its radius; after three misses it is set aside until a sub
solves. A focus gate refusal does not count as a solve miss. The live
pointing's hint is narrow only once the aim point is measured and an
imaging scale is kept; otherwise its radius is 3°. Each stacked sub's solve
keeps the aim point measured while the finder camera solves too, but keeps
no scale and does not replace the imaging view's `solve`. Solving a single
imaging frame before stacking can keep that scale.

The reference and sub's imaging solves place the sub: their full matrices
map between the two sky projections, carrying shift, rotation, scale and
shear. The linear map is checked at all four corners of the reference grid
and refused if it differs from those projections by more than 0.5 px.
The imaging solver must therefore give consistent centres and matrices to
a fraction of a pixel; a solved position alone is insufficient. A mirror
or an area scale differing by more than 2% is refused, as is a centre
shift beyond half the reference grid's shorter side. Each pixel's own
weight counts the subs that reached it, so uncovered edges stay honest.

Rejection is on by default to remove satellite streaks and other outliers.
Each pixel learns from its first eight subs. Thereafter a sample more than
three running standard deviations from its mean, with a floor of one
count for the deviation, is left out in all three channels when any one
channel fails. The deviation uses the sample variance, divided by the
weight less one. A streak in the learning subs remains at a fraction of
its strength and fades as more subs arrive. Background matching first
adds a separate offset to each channel to match the reference sub's
median, so changing sky brightness does not itself become an outlier.

The twelve dropped-sub reasons are:

- `not_solved`: the imaging solver found no solution.
- `too_few_stars`: the imaging solve found too few stars.
- `solver_failed`: the solver, focus measure or solve-sidecar write failed.
- `soft`: the focus reading was far out, or more than 30% above the median of at least five stacked subs' readings; it is taken in the console's kept focus region when that region lies inside the sub and holds enough stars to measure, otherwise over the whole sub. A sub with too few stars to measure even over the whole sub has no focus reading and is stacked as with the gate off; it is not one of the readings the median counts.
- `off_field`: the placing map failed its corner check, or the centre shifted too far.
- `solve_differs`: the placing map has a wrong area scale, a mirror or no inverse.
- `settings`: size, depth, Bayer pattern, binning, region, gain, offset or exposure differs from the reference sub's settings.
- `frame_failed`: the imaging frame could not be received or saved.
- `unreadable`: a saved sub lacks needed metadata or its FITS file could not be read.
- `behind`: the waiting queue was full, so the oldest waiting sub was dropped.
- `unprocessed`: the stack ended before the sub could be processed.
- `not_steady`: the tracker was not steady during the sub, which was dropped before its solve (040).

The camera is never kept waiting for processing. At most four saved subs
wait; `behind` means processing did not keep up, and the newest subs are
kept in preference to the oldest. Three failed imaging frames in a row end
the stack with reason `camera` and the frame's error. Stopping on the
page, with `DELETE /api/imaging/stack` or `set_stacking` with `{"on":false}`
aborts an exposure in flight and waits for processing to end and files to
be written. The latest stack and picture remain readable after it ends,
until the next start. Neither stacking tool writes a call-log line or is
a moving tool.

The imaging view, the session's `imaging` and MCP `get_stack` carry these
stack keys (optional keys are absent until known):

- `state` (`stacking` or `ended`), `id`, `started_at` and `options`.
- `taken`, `stacked`, `queued`, `dropped` (every reason above) and `exposure_s`, the sum of the stacked subs' exposures in seconds.
- `reference`: its `frame_id`, `width`, `height`, `ra_deg`, `dec_deg`, `up_east_of_north_deg`, `arcsec_per_px` and `exposure_ms`.
- `last`: the last sub reaching the solver, with `frame_id`, `outcome`, `took_ms`, and when known `turn_deg`, `shift_px` (x, y), `rejected_px` and `focus_arcsec`.
- `missing`, `focus_median_arcsec` and `preview`, the latest picture's URL with a counter that changes whenever a picture is made.
- `ended_at`, `ended_reason` (`stopped`, `camera` or `count`), `error`, `files` and `save_error`.
- `paused`, only while a stack waits for Track restarting or ended after a fault: `{"reason":"mount_error","words":"Track ended: the mount stopped answering (mount not connected). Turn Track on to go on."}`. The same words appear through `get_stack`.

A stack whose last sub went with Track waits through a fault, restart, and a
later Track-on GoTo until Track tracks steadily again. During a restart its
words are `Track is restarting after <why>.`; after an end they are
`Track ended: <why>.` with the advice for going on. For a lost scope link,
`<why>` is `the scope link was lost`; for a mount error it names the mount's
answer as above. A power cycle advises `Sync again, then turn Track on to go on.`;
the Sun and minimum altitude have no advice. No new sub is taken while it
waits; a sub exposed across the fault is dropped `not_steady`. A restart
resumes by itself. After a fault ends Track, follow its advice:
`Turn Track on to go on.` Turning Track off yourself lets a plain stack go on untracked,
with no `paused` key. A stack started without Track can go on without it.

Before a stack exists the imaging and session views omit `stack`;
`get_stack` answers `{"state":"none"}`. Its picture, when kept, is a second
MCP content block containing a colour JPEG at most 1024 wide. The page's
JPEG is at most 1920 wide.

For display, whole blocks reduce the sums and weights directly; each
channel has a fitted background plane taken away, then the observer's
gains are applied. One span shared by all three channels and an `asinh`
curve produce the picture. A pixel whose brightest channel passes half of that span
reaches the top of the range only at the stack's brightest value, keeping its colour,
so star cores and a bright nebula's core are not clipped to white; every other pixel
is as the `asinh` curve alone makes it. These display steps change nothing saved in
the FITS samples. Gains default to `[1,1,1]` and each may be from 0.1 to
10; stretch defaults to 10 and may be from 1 to 1000. A start can also set
`reject` and `focus_gate`, both true by default. On a running stack only
gains and stretch can change; stop first to change either gate. Changing
gains or stretch remakes the picture immediately when one is kept. No
colour matrix is applied, so gains may need adjustment for the camera.

Everything is under the console's imaging folder, in `runs/<id>/`. The
id is the UTC start with colons made dashes, then `Z` and, when the session
has a target, its label (for example `2026-01-16T02-00-00Z-M42`); a clash
adds `-2`, `-3` and so on. Labels keep ASCII letters and digits and replace
each other character with a dash. Every sub, including a dropped one,
is saved as `subs/<frame id, six digits>.fits`, with its solve sidecar
beside it when a solve was attempted. Every other imaging frame stays
under `frames/`.

The start writes `stack.json`. The end writes `stack.fits`, `stack.png` and
`stack.jpg` when at least one sub was stacked, then finishes `stack.json`. A stack
with no stacked sub writes only JSON. Files are written through `.part`
and renamed whole; `files` names those written after a successful save,
and a failure reports `save_error`. If the console exits mid-stack,
nothing but the start's `stack.json` is saved for the stack itself; the
subs and sidecars already saved remain. Nothing of a stack is kept in
`session.json`.

`stack.fits` holds three full-size planes of 32-bit reals, red, green and
blue, row by row from the top: the calibrated mean before display. Its
structural cards are `SIMPLE`, `BITPIX` (-32), `NAXIS` (3), `NAXIS1`,
`NAXIS2` and `NAXIS3`. Following them are `IMAGETYP` (`STACK`), `STACKID`,
`NSUBS`, `EXPTIME` (total seconds), `SUBEXP` (reference sub seconds),
`DATE-OBS`, `INSTRUME`, `XBINNING`, `YBINNING`, `ROWORDER` (`TOP-DOWN`),
`CTYPE1` (`RA---TAN`), `CTYPE2` (`DEC--TAN`), `CRPIX1`, `CRPIX2`, `CRVAL1`,
`CRVAL2`, `CD1_1`, `CD1_2`, `CD2_1` and `CD2_2`. The celestial cards come
from the reference sub's imaging solve; the FITS reference pixel is
(width/2 + 0.5, height/2 + 0.5). `stack.png` is the full-size 8-bit RGB
picture with the final gains, background removal and stretch, its brightest
values kept as the page's are. `stack.jpg` is the page's own picture, at most
1920 wide, which `GET /api/imaging/runs/{folder}/picture.jpg` serves from then
on. A stack is saved without it when it alone cannot be written.

`stack.json` records `format` (`finder-stack/1`), `finder` (version), `id`,
`started_at`, `started_utc`, `target`, `options` and `camera` (model and
serial). At the end it adds `ended_at`, `ended_reason`, `error` when there
is one, `taken`, `stacked`, `dropped`, `exposure_s`, `reference` and `subs`.
The reference is the view's reference with `cd_deg` and `file`, or null
without a stacked sub. Every taken sub is listed in order with `frame_id`,
`file` and `outcome`; stacked subs also have `turn_deg`, `shift_px` and
`rejected_px`, and a measured sub has `focus_arcsec`. A sub that never
arrived has a null `file`. All file names here are relative to this run
folder, such as `subs/000001.fits`, so the folder opens on its own in
another program.

Memory grows with the delivered camera size: three planes of sums, one
plane of weights and, with rejection, three planes of running squared
deviations, plus the sub's mosaic and three colour planes while processing.
The picture is made from a reduction, with no full-size mean in between;
a full-size mean is made only when saving the FITS at the end. At
4944 × 3284 the stack alone is about 455 MB, the sub in hand adds about
260 MB, and saving needs further working buffers for the mean, FITS bytes
and full-size PNG. Binning 2 × 2 quarters the pixel storage and work.

At bring-up, compare `last.took_ms` with the sub length. It measures real
milliseconds from taking the sub off the queue through its outcome,
including solving and calibration. The picture the worker makes after
that sub is not included. Read `behind` too: it exposes processing that
cannot keep pace with the camera.

### A count

A start with `subs`, a whole number from 1 to 100000, ends the stack by
itself once that many subs are stacked, with `ended_reason` `count`, and
saves it as a stop does. A dropped sub does not count. The sub being
exposed then is aborted and a sub still waiting is `unprocessed`, so
`taken` can be a few more than `subs`. On a running stack `subs` sets the
count, or changes it; a count at or below the subs already stacked, or
sent once the stack is ending, is refused with
`the stack already holds {n} subs`. The view's and `stack.json`'s
`options` carry `subs` only when a count was given; without one the stack
runs until it is stopped. An imaging run keeps its own `subs`, which it
checks each time it reads the stack.

### The longest exposure a stack keeps to

A stack's subs are held to the longest exposure over the field rotation of the stack's
own span, its count of subs times the exposure asked, or of the hour ahead for a stack
with no count, at the steering's corner smear, `smear_px`, 6 px unless set (see Tracking
steered by the subs), measured from the set point to the farthest corner of the
region read out, at its binning. A longer exposure is halved when the
stack starts, the stack waits while the limit now is under half its
exposure, and `over_limit` is true while the limit now is under it.
Track's `Longest exposure (1 px smear)`, `longest_exposure_s` in its readout,
is the same field rotation for one pixel at half the sensor's diagonal. For a
full frame at binning 1 with the set point at the centre the two differ only
by their smears, a ratio of 6 at the default; a region, a binning or a set
point off the centre changes that ratio. So a sub longer than Track's reading
can still be within the stack's limit: its corners smear by more than a pixel,
and by less than `smear_px`. On the field kit's imaging camera, at 0.5475″ a
pixel, 6 px is about 3.3″, two thirds of the stars' width on a field night. To
hold subs to Track's reading, set `smear_px` to 1 before starting.

When the steering shortens the subs, the stack's view carries `shortened`,
`{"asked_s":…,"taken_s":…}`, to the stack's end and after it.

Both limits are field rotation alone: neither limit measures drift during
a sub, from tracking error or wind. On a field night of 5 s subs, stars
were elongated by 1.17 to 1.25 alike at the centre and the corners, which
field rotation does not do. The focus gate is the one check that drops a
sub for its stars, and it drops only a sub it judges soft.

## Tracking steered by the subs

On a mount whose field turns as it tracks, a stack with Track on uses each
accepted sub's tracking error at the set point to correct the tracker. The
subs steer instead of the finder camera; the finder camera still feeds the
pointing model. Corrections happen only in the gap between exposures. A gap
steps out half the error when it is two counts or more, and takes 0.3 of the
drift rate out of the rate. The settings `step_share` and `rate_share` tune
those shares in the field. An error arrives a sub or more late, so the
tracker judges it against corrections made since it was measured. One gap
changes a rate by at most 0.1″/s; a pair of subs with a large step between
them changes it by nothing. A gap steps at most 30″ on the sky. A correction
never reverses an axis. A step against its motion is at most its own rate
times half a second per gap, so an error in that direction leaves slowly.

The tracker's own corrections steer again when the stack stops, when the
switch is turned off (at once, during a stack too), after eight gaps in a
row without an accepted sub, while the tracker is not steady, or when the
stack began more than 3′ from the set point. After eight empty gaps its
own corrections keep steering until a sub is accepted, applied only as
steps in the stack's gaps; the rate stays as the subs left it, so no
correction changes the rate during an exposure. Every gap without an
accepted sub counts, whether a sub was dropped as `behind`, `settings`,
`frame_failed`, `unreadable` or `solver_failed`, or is still being solved.
A console needing more than eight sub lengths to accept one sub therefore
takes no drift out of the rate. Turning the switch off lets the finder
camera correct as before, during exposures too.

A stack whose first tracking error exceeds 3′ is not steered at all. The
finder camera's aim point and the sensor's centre disagree by more than
Track's own push threshold: steering the subs could look like a push
nobody made. Centre the target, or turn Track off and on to apply the
measured aim point, then start a new stack.

The cap keeps corner stars within the chosen smear, 6 px by default. Before
the first sub, the shortest limit in the hour ahead decides the exposure:
the observer's setting is halved until it fits, never below 1 s or the
camera's shortest exposure. That exposure is held because all subs of a
stack share one exposure and a master dark matches one. The stack sets the
console's exposure setting through its own camera lease; the setting
cannot be edited while the stack holds the camera. It puts the observer's
setting back before releasing the camera as it ends. If the initial change
is refused, the stack ends with reason `camera` without taking a sub. The
observer's setting comes back also when the camera or the link is away.

`over_limit` means the current limit has fallen below the exposure held.
The stack keeps running until that limit falls under half the held
exposure; then it waits, letting the tracker steer on its own, until the
limit rises again. `would_take_s` says what a stack started now would
hold. A stack begun while the limit was low may hold much less than that.

Before every exposure the stack also waits for the tracker to be steady.
It is not steady before its first rates, during a take-up, during a first
reversal's backlash measurement and the keyhole pass, and for 2 s of
settling after the first rates, a take-up and the keyhole pass. It is also
not steady while the telescope is moved by hand, until Track follows the
push or it comes back, for the second in which the tracker finds an axis
stopped, and after tracking ends. A sub that crosses such a time is dropped
as `not_steady` before its solve. The scope node stops both axes when a
rate command fails and logs `mount command failed`. The console is not
told of this failure; the tracker can only notice a second later.

The imaging view's `steering` part carries these keys; optional keys are
absent until known:

- `source`: `subs` while tracking errors steer, `tracker` while the tracker's own corrections do (no stack, switch off, a stack begun too far out, or no sub accepted in the last eight gaps), or `none` while nothing tracks.
- `subs`: tracking errors used since the tracker was last let go.
- `last`: the newest tracking error, with `east_arcsec`, `north_arcsec` and `time` in Unix seconds at the sub's mid-exposure.
- `holding`: a stack holds the steering. With `source` `tracker`, `on` true and no `far_arcsec`, no sub has been accepted lately.
- `far_arcsec`: present while a stack is not steered because it began this far from its set point.
- `smear_px`: the corner smear setting, from 0.1 to 20 px, default 6.
- `on`: whether the subs steer, default true. Off still caps, pauses and drops subs that cross a time not steady.
- `step_share`: the share of an error stepped out in a gap, from 0 to 1, default 0.5.
- `rate_share`: the share of drift taken out of the rate, from 0 to 1, default 0.3.
- `exposure_s`: the exposure the stack holds, in seconds.
- `limited`: whether that exposure was shortened when the stack began.
- `longest_exposure_s`: the longest exposure that keeps corner stars within the smear now, or `no limit`; absent while nothing tracks.
- `over_limit`: whether the current limit is under the exposure held.
- `would_take_s`: the exposure a stack started now would hold.
- `steady`: false when the stack waits for the tracker to be steady.
- `waiting`: true while the stack waits before an exposure, for the tracker or its limit.
- `pause`: while waiting, the tracker's reason in one word: `starting`, `reversing`, `measuring`, `overhead`, `pushed`, `stalled`, or `limit` while waiting for the longest exposure to rise. Other trackers may give other words.
- `dropped_not_steady`: this stack's subs dropped because the tracker was not steady during them, equal to `stack.dropped.not_steady`; retained after stop and reset for the next stack.
- `error_rms_arcsec`: root mean square of the last ten tracking errors, in arcseconds; present once two errors have been handed over since the tracker was last let go.
- `error_rms_px`: the same tracking error RMS in delivered pixels, at the latest solve's scale.
- `drift_arcsec`: root mean square of the drifts between those errors, in arcseconds per sub, after taking out the gaps' steps; present with the error RMS.
- `drift_px`: the same drift RMS in delivered pixels, at the latest solve's scale.

`stack.dropped` counts dropped subs by reason: the solving, focus,
placement, settings, frame, queue and processing reasons listed under
Live stack, plus `not_steady` for a sub taken across a pause or another
time the tracker was not steady. Such a sub costs no solve and does not
replace the stack's last solved sub.

Drift per sub includes the scatter between two solves, so it does not read
0 on a real sky. All four steering settings are run-only, set with
`PUT /api/imaging/steering`; restarting the console restores 6 px, on,
0.5 and 0.3. Guiding from the imaging camera, deferred in 015, is now part
of tracking through the accepted subs.

## An imaging run

An imaging run goes to the observing session's target with GoTo, waits for
tracking to settle, takes a first imaging frame, checks focus, centres the
target on the imaging camera's sensor by solving imaging frames and asking
Track again, then stacks subs until stopped or a limit is reached. Choose the
target first, then start the run: with **Photograph** and the target's name on
the page, with `POST /api/imaging/run`, or from an MCP client with
`start_imaging_run` after `set_target`. The camera and the imaging solver must
be ready, and Track must accept the move under its usual guards.

The imaging camera is held throughout, by the run, the focus aid or the stack
in turn. A single imaging frame, a focus aid, a set of darks or flats, or a
stack asked for meanwhile is refused with the holder's name. The run moves
the mount only by asking Track. It stops the mount only when the run itself
is stopped while it still slews, or while it slews back after a push by hand
and is stopped or reaches its 10 minutes; after a run, Track is still on
unless a guard or Stop ended the motion. A run cannot outlast Track.

The state words are the same in the imaging view's `run` and over MCP, and each
comes with a `message`; the page says the same in words of its own. In the
messages below, angle brackets stand for the target or a reading.

| State | What is happening, and its message |
|-------|------------------------------------|
| `slewing` | GoTo is bringing the target to the aim point: `Slewing to <target>.` |
| `tracking` | Track is on; the run waits for steady motion: `Tracking <target>. Waiting for the mount to settle; nothing to do.` |
| `first_frame` | A first imaging frame is being taken: `Taking a first imaging frame.` |
| `focus_check` | The focus check is taking its readings: `Checking focus.` |
| `focus_pause` | Focus needs the observer, or the check could not finish. The message gives the verdict and advice, and the focus aid is open until the pause is answered. |
| `solving` | Another imaging frame is taken and solved to measure the target's offset and the aim point: `Solving an imaging frame.` |
| `centring` | Track is asked again using the measured aim point: `Centring <target>: <offset> from the sensor's centre, try <n> of 3.` Without a new aim point it says `no new aim point yet.` |
| `stacking` | The stack takes subs: `Stacking <target>: <n> stacked, <n> dropped.` |
| `paused_by_tracker` | The stack waits for steady tracking or a usable exposure limit: `Exposures paused: <n> stacked so far. They resume by themselves.` After Track ends for a link or mount fault: `Exposures paused: Track ended: <why>. <advice> <n> stacked so far.` Turn Track on to go on; the same run resumes once Track tracks steadily again. |
| `going_back` | A push by hand took the telescope off the target; no exposure starts. `The telescope was pushed by hand. It goes back to <target> by itself once it has been still for 1 minute. <n> stacked so far.` Then `Going back to <target> after a push by hand. <n> stacked so far.`, or, when Track ended: `The telescope was pushed by hand and could not go back to <target> by itself. Turn Track on to go back. <n> stacked so far.` |
| `ended` | The run is over. Its message says why, its `ended` whether the stack was saved, and `folder` where. A new run starts from the beginning. |

At a focus pause, turn the focuser while watching the aid, then answer with
**Check, then photograph** on the page, or call `continue_imaging_run` with
`anyway` false. **Photograph anyway**, or `anyway` true, goes on without another
check and keeps a warning. Only the first answer to a pause counts. The pause can
last at most 15 minutes, until `pause_ends_at`. The page that began the run
answers by itself when the camera was focused tonight and only too few stars, or
a nebula's glow, keep the focus from being judged. Every answer, and a Stop,
closes the aid, which puts the camera's settings back as `## Focus` says, and
the run then holds the camera again. When the aid could not put them back, the
run ends `camera_failed` with the camera's own words after
`the focus aid could not put the imaging camera's settings back:`. Clear the
region with **Use all of it**, on the page under **Camera**, and start again.
The check is judged against the record carried to the target's altitude, so a
record made high in the sky does not call a low target's stars out of focus
for the air alone; the pause's words and the run's `focus.record` give that
carried size.

The ending's `reason` is one of the words below. The mount column describes
the motion at the ending, before a later Stop or guard. Check whether Track is
on, and the mount itself, especially after a lost link.

| Ending | Meaning | Mount afterwards | What to do next |
|--------|---------|------------------|-----------------|
| `stopped` | Four sentences distinguish the source: `Imaging run stopped. Track is still on.` is the run's own stop; `Stopped: the mount was stopped.` is the console's Stop or a stop of the run with Track already off; `Ended: the stack was stopped.` is a stack stopped through its own route or an aborted sub; `Ended: the focus check was stopped.` is a focus check stopped through its own route. | In the same order: Track on; at rest (including a run stopped while slewing, or after a guard or lost link ended Track); Track on; Track on. | Nothing if finished; start a new run to take more. Call `stop` if Track is still on and the mount should rest. |
| `count_limit` | The requested number of subs has been stacked. | Track on. | Nothing, or start another run; call `stop` to rest the mount. |
| `duration_limit` | The stacking time limit has been reached. | Track on. | Nothing, or start another run; call `stop` to rest the mount. |
| `too_low` | The target fell below the minimum altitude. | Track off; mount at rest. | Choose a pointable target and start again. |
| `sun_up` | The Sun guard ended Track. | Track off; mount at rest. | Wait until the Sun is down before starting again. |
| `link_lost` | The mount or scope link stopped answering. A stacking run pauses instead and resumes with the same run when Track tracks again; an independent camera failure still ends it `camera_failed`. | Track off; the node's watchdog stops the mount when the link is lost. Check that it is at rest. | Check the scope node and the mount's cable, then start again. |
| `mount_failed` | Track or GoTo ended for a reason of its own, a guard's among them; the message carries its words. A stacking run pauses instead for a mount fault and resumes with the same run once Track tracks steadily again; Sun, minimum-altitude and observer stops still end it. | Track ended; after a re-centre that Track refused, Track is off. | Check the mount and the reason in the message, then start again. |
| `target_changed` | The observing session's target changed during the run. | Track may still be on; it is off when the target changed during a re-centre. | Start a new run for the new target; call `stop` first if the mount should rest. |
| `pushed_away` | The run was not back from a push within 10 minutes, or ended before it was. | Track follows where the telescope is left; a mount still slewing back is stopped. A guard or Stop that ended it leaves Track off. | Start a new run to return to the target, or call `stop`. |
| `camera_failed` | The imaging camera failed; the message gives its words. A link lost while stacking may read this or `link_lost`. | Track on unless the lost link or another guard ended it. | Check the camera and scope link, then start again; call `stop` if necessary. |
| `solver_unavailable` | The imaging solver cannot run. | Track on. | Check ASTAP and its database, then start again; call `stop` to rest the mount. |
| `solver_failing` | Three imaging frames in a row could not be solved. | Track on. | Check for cloud, dew and focus, then start again; call `stop` if finished. |
| `save_failed` | The console could not save to its imaging folder or reserve room for the stack's save. | Track unchanged. | Check the disk and saved subs before starting again; call `stop` to rest the mount. |
| `focus_timeout` | The focus pause was left unanswered for 15 minutes. | Track on. | Check focus and start again when ready, or call `stop`. |
| `not_centred` | The target is still too far from the sensor's centre after three tries, or four solves in a row gave the relation an aim reading and measured no new aim point, or four gave it none. The four is the session's `centre_idle`, 4 unless set. | Track on. | Check the aim point and exposure settings, then start again; call `stop` if finished. |
| `subs_failing` | No sub was stacked for 10 minutes of stacking with failed subs. The message lists the reasons. | Track on. | Check the sky for cloud, dew or a tree, then start again; call `stop` if finished. |
| `stack_failed` | The stack stopped with a failure whose words the message carries. | Track on. | Check the message and saved subs, then start again; call `stop` if finished. |

The page shows the picture as saved only when the save succeeded and at least one
sub was stacked; otherwise it says that nothing was saved, or that the picture
could not be saved, with the subs' folder. An ending can carry warnings about a
check skipped, a target stacked off centre, a save that failed or subs kept.
The ending's `track_on` turns false once Track ends; in the saved record it is
the value at the ending.

`subs` is an optional whole number from 1 to 100000, counting subs stacked,
not exposures taken. `duration_s` is from 1 to 43200 seconds and defaults to
7200 s (two hours). The first limit reached ends the run. Stacking time counts
on the clock from the start of stacking, including tracker pauses; the run's
`elapsed_s` counts from its start. `keep_subs` defaults to true.

The run allows three failed takes in a row of its own imaging frames, with
5 s between retries, and three failed solves in a row. It asks at most three
centring tries, or gives up after four solves in a row that give the relation
an aim reading and measure no new aim point, or four in a row that give it
none. After the relation sets aside one of the run's own aim readings, the run
makes no step and solves again until the relation replaces the aim point or
holds one of its readings; a reading set aside before the run does not count.
The four is the session's `centre_idle`: set it from 2 to 12 with
`PUT /api/session` or with MCP's `set_session`; a running run uses a new value
from its next solve, and a restart restores 4.
Ten minutes of stacking with failed subs and none stacked ends
the run; a pause by the tracker and subs the console was too far behind to
process (`behind` and `unprocessed`) do not count towards that failure rule.
A re-centre waits up to 5 s after its Track off for a fresh finder camera
pointing. Before every imaging frame of its own, the run waits for the tracker
to have been steady for 10 s or the imaging exposure, whichever is longer.

During an imaging run, after a push by hand the telescope goes back to the
target by itself once it has been still for 1 minute. It is always so: there
is no setting. A push is what Track follows, more than 5′, or a move that
lasts 10 s. The run holds its stack's exposures, asks Track for the target
once for each push, when Track is steady and the finder camera has solved in
the last 5 s, and then goes on with the same stack; a run that was not yet
stacking begins its steps again with its first frame. It has 10 minutes from
the push: a run not back by then, stopped before it is back, refused by Track
or ended by the mount or the stack ends `pushed_away`, keeping any cause as a
warning; only the console's Stop and a changed target keep their own ending.
Its duration and sub limits wait until it is back.

Set the imaging exposure at least as long as the finder camera's exposure,
so that a finder solve falls inside each imaging frame; without that overlap
an imaging solve can measure no new aim point. Centring's tolerance is 5% of
the imaging frame's shorter side at the solved scale, with a floor of 90″.
If the frame is no longer the current one, the tolerance and the allowed
near distance both fall back to 90″. After three tries, or after the four
solves in a row that give the relation an aim reading and measure no new aim
point, or the four that give it none, a target within a quarter of the frame's
shorter side is stacked with a warning: within 3′ of the centre the stack's
steering will bring it in; otherwise it is stacked where it is. A target
farther out ends the run as `not_centred`.

The run's own imaging frames are taken at the camera's exposure setting.
Only the stack's subs are capped by the tracker's exposure limit. On an
alt-az mount, a long setting can therefore trail the corner stars of the
imaging frames the run solves, even when the stack's subs are short enough.
Inspect those frames as well as the stack during the first night's checks.

The three routes are `POST /api/imaging/run`, `DELETE /api/imaging/run` and
`POST /api/imaging/run/continue`. Their MCP tools are `start_imaging_run`,
`stop_imaging_run` and `continue_imaging_run`; `get_imaging_run` reads the
latest run or null before the first one. The start takes optional `subs`,
`duration_s` and `keep_subs`; the continue takes `anyway`, false to check again
or true to go on unchecked. Read the imaging view or the MCP read tool to
follow progress; starts answer at once, stops answer after the save.

**End and save** on the page, `DELETE /api/imaging/run` and `stop_imaging_run`
save the stack and leave Track alone except while the run still slews. A
stopped run cannot be resumed. **Stop** on the page, `POST /api/stop` and the
MCP `stop` stop the mount at any time and end the run too; the run then saves
its stack. A stop during a re-centre also waits for the Track off/on
hand-over, up to about 7 s in addition to saving.
An exposure somebody aborts is a failed take when it is the run's own
imaging frame; when it is a sub it ends the stack and the run as `stopped`.

`run.json` is in the stack's folder, `runs/<stack id>/` under the console's
imaging folder, or in `runs/<run id>/` when the run ends before stacking.
It records `format` (`imaging-run/1`), `finder` (version), `id`, `by` (`page`, `mcp` or `plan`), `target`, for one panel of an imaging plan's mosaic `mosaic` (the name of what that is of), `started_at`, `started_utc`, `settings`, `state`,
`events` (each state's `at` and `state`), `subs` (stacked and dropped by
reason), and, when present, `focus`, `centring`, `warnings` and `ended`.
The ending holds `reason`, `at`, `message`, `saved` and `track_on`. The
record omits the live view's message and elapsed time and contains no site,
node address or token. It is refreshed at state changes, at most once a
minute as the stacked count rises, and at the ending.

The stack's folder holds a `.reserve` file while the run stacks, as large
as the stacked picture's files can be: 15 bytes per binned pixel plus
16 MiB, about 260 MB for the worked camera's 4944 × 3284 full frame.
The run removes it before saving the stack. With `keep_subs` false, a
successful save removes the subs listed in `stack.json` and their solve
sidecars; it removes nothing when no sub was stacked or the stack ended by
itself. Copy the stack before leaving the console.

The stacked picture is written only when the stack ends. A console that
exits mid-run leaves the saved subs in `subs/`, a `run.json` with no `ended`
that is at most a minute old while stacking, and no stacked picture. The
imaging view then names the folder of the run that did not finish as
`unfinished_run`, and the page says that it was cut short. The old run cannot be
resumed; keep its files and start a new one.

### Field checklist: the first imaging run

1. Before dark, put the imaging camera on the focuser, start the scope node and
   the console, pair them and set the site, and check that every part on
   **Start** has a full dot; write down the camera and telescope used.
2. After dark, wait for the first sync; write down the pointing model's RMS
   (`model.rms_arcsec` in `GET /api/session`).
3. Choose a bright target well above the minimum altitude, turn Track on for
   it and leave it for 30 minutes. Write down whether Track ended and with what
   reason, since an imaging run cannot outlast Track.
4. Set the imaging exposure at least as long as the finder camera's exposure, so
   that a finder solve falls inside each imaging frame, then take one imaging
   frame by hand and solve it by hand (`POST /api/imaging/frame`, then
   `POST /api/imaging/solve`). Write down how long the imaging frame took to
   arrive, the scale and the time the solve took.
5. Start imaging run 1 with 20 subs asked for (`POST /api/imaging/run` with
   `{"subs":20}`; the page asks for minutes, not subs); write down the start
   time.
6. Write down the time from the start to `tracking`, and GoTo's last error.
7. At the focus check, write down the verdict, the focus reading and the focus
   record; if the run pauses, the page shows a star up close: turn the focuser,
   then tap **Check, then photograph**.
8. At centring, write down each try's offset and tolerance, how many tries it
   took, and whether the telescope stayed still between the first imaging
   solve and the first re-centre's Track off: a newly measured aim point more
   than 5′ from the one in force waits until Track is off. Open the last imaging
   frame the run solved and write down whether its corner stars are trailed,
   since the run's own imaging frames are not capped as subs are.
9. While stacking, write down the subs stacked and dropped by reason after
   5 minutes, and whether the run was ever paused by the tracker.
10. Let the run end at its 20 subs; check that Track is still on and the folder
    holds `run.json` and the stack, and that the subs it lists are on disk.
    Write down the ending, saved file names and Track state.
11. Start a second run and press the page's **Stop** while it still slews;
    check that the mount is at rest and stays there, and that the run ended
    `stopped`, and write down the message and mount state.
12. Start a third run and, while it stacks, tap the tube lightly; write down
    whether the run went on and what the page said.
13. Still in the third run, hold a hand over the front of the tube for a
    minute; write down the subs dropped by reason and whether the run went on.
14. Press **Stop the telescope**, behind the dots, while the third run stacks;
    check that the mount is at rest and stays there, and that the run ended
    `stopped`, and write down the message and saved files.
15. From an MCP client, call `set_target`, then `start_imaging_run` with
    `duration_s` set to 300; read `get_imaging_run` until it ends. Write down
    the ending and saved files, and check that the page said it was asked for in
    the chat.
16. Defocus the telescope on purpose and start a fifth run from the MCP
    client; at the focus pause, refocus and go on with `continue_imaging_run`
    and `anyway` false. Write down the verdict before and after.
17. End the fifth run with `stop_imaging_run` while it stacks; check that
    Track is still on, and write down the ending, Track state and saved files.
18. Copy the five `run.json` files and this filled-in list into the night's
    field note, with the paths of the saved stacks.

## An imaging plan

An imaging plan is a list of up to 20 imaging targets for one night, each
with a share and `keep_subs`, that starts one imaging run at a time and
ends the night with the telescope rested. A share is `duration_s` (300 to
43,200 seconds), `until_set` (true) or `subs` (1 to 100,000), exactly one
per item. Set the list and start it; from then the plan asks one rule what
to do.

The rule: a target is up when its altitude is at or above the lowest
altitude, the session's minimum altitude plus GoTo's reach margin of 1°.
A target can run when its share is not spent and a span of it still to come,
and the night, let a start stack at least 5 minutes (300 s), or all that is
left of its time share when that is less, once a 4-minute allowance (240 s)
before stacking is counted. A time share is spent when what is left of it is
less than 5 minutes and less than half of it, so a target with one is not done
until at least half of its time has been spent.
A target under way is not `done` until its run has ended, however much of its
share it has had; the rule itself goes by the share, as above.
When several can run, it starts the one that sets soonest, ties taken in
the order typed. A panel of a mosaic without a typed step may have to end before it sets,
and such panels count as ending together (§ A mosaic).
A target whose run failed waits until every other target that can run has had a turn.
Such a panel waits for the other panels of its mosaic only (§ A mosaic).
When none can run, the plan waits for the next rise at which one can, or
ends when none comes before the night's end. A `too_low` ending closes
the span that run was in at the ending's time, so the target runs again
only from a later rise.

A run's stacking time and stacked subs count toward its share however the
run was stopped. A run that saved no stack and did not end `too_low`
counts failed. A run that ends `stopped` or `target_changed` without the
plan asking is the observer's act: the plan ends with reason `observer`,
saying which ending it saw, and rests as it is set to. A run that ends
`pushed_away` without the plan asking means someone is at the telescope:
the plan ends with reason `pushed_away`, turns Track and the cooler off
and moves nothing, whatever `rest_at_end` says, and the run is not failed.
A run goes back from a push by itself, so this is a push it was not back from
in 10 minutes (§ An imaging run).
A push read while the plan waits for its own stopped run to save, before
the rest, ends it the same way. The ending says `The plan ended because
the telescope was pushed by hand. It has not been rested: cap it before
sunrise.`, then `The cooler could not be turned off: <words>.` when that
failed. A start the parts
refuse, as while a photo is being taken or the camera is away, is tried
again every minute; meanwhile `message` says what was refused and
`next.at` when it is tried again. A run that starts, or a wait
for a target to rise, ends that. Five
minutes after the first refusal the plan ends with reason `refused` and
the refusal's words. A run
that ends `too_low` closes its span and counts neither failed nor toward
the breaker. A run that ends too low never counts as failed.

Nobody at the telescope: when the run enters `focus_pause`, the plan adds
a `focus_pause` alert and answers the pause itself: it waits 5 minutes, then goes on anyway.
When Track ends and the run waits for Track, the plan adds a
`waiting_for_track` alert; a run still paused with Track off after 10 minutes is stopped, saving its stack, and counts failed.
When two runs in a row save no stack, the plan turns Track off and pauses
with a `plan_paused` alert, trying again every 15 minutes for up to 90 minutes.
A retry that saves a stack ends the pause; when the 90 minutes pass
without one, the plan ends with reason `failing` and the words `No run
saved a stack for 90 minutes: the imaging plan ended.`
Once a retry has stacked a photo, a paused list reads `running` with the
message `Photos are coming in again.` and no `next`, on the page and from every
route and tool. Only what is read changes: the list stays paused, and its tries
are counted as before, until the retry saves a stack.

A move that went wrong gets one more try. When a run of a list that isn't paused
ends `mount_failed` without a saved stack, the plan starts the same target again
at once, as long as the rule could start it, and Track stays on. The first of the
two counts among the target's runs, but not toward the pause, not as a failure of
the target and not as its turn; the second counts like any run. There is one such
try until a run saves a stack again, so a mount that is really stuck costs one
more try and then pauses the list. No target is started again at once during a
pause, whose retries keep their 15-minute marks. When the rule can't start the
target again, as when it has sunk too low, the try is used up all the same. A
list that is started or carried on has its try again; a console restart keeps it
as it was saved.

At astronomical dawn the plan stops the run in progress (saving its
stack), turns Track off, moves the telescope to its rest and turns the
cooler off. The rest goes toward the visible pole, 1° above the minimum altitude:
due north at a site at or north of the equator, due south south of it.
GoTo makes no correction on a rest, so a rest is as true as the pointing
model; with one sync and no base tilt fitted it can land a degree or two
off. A second sync makes the rest land where it aims. A rest that fails
says `The rest move failed: <words>. Cap the tube before sunrise.` and
adds a `rest_failed` alert, which also carries `The cooler could not be turned off: <words>.` when the cooler failed too, and the ending's message ends with the same words.
The rest lies over 35° from the Sun's path
either way and needs no second sync.

The rest choice: the plan carries `rest_at_end`, true for a new plan and
kept when its list is set again on a ready plan or when a ready plan is started;
a list set on an ended plan, or a start of an ended plan, starts with it true again, so each night starts resting.
With it false the end steps skip the rest move: they stop the run, turn Track off
and turn the cooler off.
A plan set not to rest ends its night with Track and the cooler off and the telescope where it is,
and the ending says to cap the tube. When its cooler could not be turned off, the ending says only that Track is off and the telescope was not moved, then `The cooler could not be turned off: <words>.` The plan's own stop follows its own
`rest`, whatever `rest_at_end` says.

The stops and the ending's words:
Only the console's Stop, or the plan's own stop without the rest, ends a plan set to rest with nothing moved. A push by hand also ends it with nothing moved; counting all three, the full rule is: Only the console's Stop, a push by hand, or the plan's own stop without the rest, ends a plan set to rest with nothing moved.
The console's Stop halts the mount at once, waits for the run in progress
to finish saving (30 s at most), turns the cooler off and ends the plan
with `Stop: the imaging plan ended and moved nothing. Cap the tube before
sunrise.` When the console's Stop and the plan's own stop come together, before the end steps begin, the plan ends `stopped`, in either order, with nothing moved and only the cooler turned off; once the end steps have begun the reason already set stays.
The plan's own stop saves the run's stack and turns Track off;
with `rest` true it rests the telescope and turns the cooler off, and
with `rest` false it leaves the cooler as it was.
A run that has not ended 30 s after it was stopped is counted as it stands, with a `run_not_ended` alert, and the end steps go on: the run counts once, not failed, and is never read again. Every ending adds a
`plan_ended` alert carrying its message; the message begins with the
ending's own sentence and, after the end steps, says where the telescope
is: rested due north or south at the lowest altitude with the cooler off,
or the rest's failure and the words to cap the tube. A plan that ends
`done` starts
`Every target has had its share, or none can run again tonight: the imaging plan ended.`
A plan set not to rest ends with
`The plan was set not to rest the telescope: Track and the cooler are off, and the telescope was not moved. Cap the tube before sunrise.`

A cooler that could not be turned off is asked again every minute after the ending, also after a
console restart, until it is off: a plan that ends without the link or the camera cannot reach it,
and it would cool until somebody notices. `ended.cooler_due` is true meanwhile. Then a `cooler_off`
alert says `The cooler is off now.` and the ending's message no longer says that it could not be
turned off. It is let be once somebody has switched it, or has begun a photograph, a stack, darks
or a plan; single photos are nothing of that kind.

The disk need is an estimate from the expected night: each expected run's
subs at the imaging camera's exposure setting, each the size of the whole
sensor's 16-bit pixels at the binning, counted for items that keep their
subs, plus each run's stacked files (the run's reserve, 15 bytes per binned
pixel plus 16 MiB, about 260 MB for the worked camera's 4944 × 3284 full
frame), plus the largest run's subs among items that keep none. A tracker
that shortens subs makes more of them, so the estimate is low near the
zenith on an alt-az mount. The copy a scope node keeps is not counted. The
need is an estimate and reserves no room; a full disk still ends runs
`save_failed`, which counts as failed.

The console keeps the plan in `imaging-plan.json` in its state folder, with GoTo's cable wind.
After a console restart the plan carries on by itself: before its night's sunrise it resumes
where it left off, counting the interrupted run's time and waiting 60 s before its first new
run; after sunrise it comes up ended, reason `interrupted`, and moves nothing.
The file also holds how the camera was set for the list, as it was when no run was on: exposure,
gain, offset, binning, region, cooler, and the console's own `forward_kib_per_s` and
`save_at_node`. A plan that carries on sets the camera like that again as soon as the camera is
ready, in those 60 s too, so that it cools meanwhile; the camera is sent only what differs. What
somebody has set since the restart stays as they set it. It does the same after each of its runs,
as a run that loses the link in the middle cannot leave the camera as it found it, and when the
camera was away between two runs, as it may come back at settings of its own. A run that is due
before that counts as a refused start. After a Stop or an ending nothing is put back, until the
plan is carried on (§ Carrying on).
A plan whose console Stop was saved comes back ending with nothing moved and only the cooler turned off.
Starting a plan again clears its alerts; setting its list again keeps them. A plan cleared
with an empty list removes its file. `PUT /api/imaging/plan/rest_at_end` changes the rest
choice while a plan is set, and is refused while the plan is ending or has ended.

### A mosaic

A mosaic is one item that becomes a grid of panels around a catalog object, for a picture
larger than one imaging frame. The item takes `mosaic`, over the route or MCP's
`set_imaging_plan` alike:

```json
{"items":[{"target":"M42","mosaic":{"columns":2,"rows":2,"nights":2,"half":[2],
  "stars_only":[3],"leave_out":[4]},"duration_s":1200,"keep_subs":false}]}
```

- `columns` and `rows` are whole numbers from 1 to 20, with at least 2 panels between them.
- The item's `duration_s` or `subs` is each panel's share in a night; `until_set` is refused.
  `half` lists the panels that take half of it (a count of subs rounded up, a time still at
  least 300 s), `stars_only` those for stars only, which take a quarter of the share, at least
  5 minutes (of subs, a quarter rounded up, with no least), and `leave_out` the panels not
  imaged. A number is in one of the three lists, once.
- `nights`, a whole number from 1 to 20 and 1 when left out, is on how many nights every
  panel gets its share.
- `grid` or `step_arcmin`, not both, say where the panels lie. With neither, the console
  lays them.
- The target is a catalog object, not a planet or a sky position.

Each panel kept becomes one target of the plan, a sky position such as `M42 13.6' E 14.7' S`
(§ Sky positions), the middle panel of an odd grid being the object itself. The limit of 20
counts the panels kept, every other rule of the plan applies to a panel as to any target but
for what is said below, and each panel's run has its own focus check and saves its own stack.

**The grid** is an angle and two steps. The angle is the way, in degrees east of north, in
which the upper row lies; the steps are the arcminutes between neighbouring panels, across
and down. The panels' centres are those steps apart on the plane that touches the sky at the
object, centred on it, and each panel's own piece of the grid, as wide and high as the steps,
is its cell. The panels are numbered along each row from the upper left of the camera's
picture, the upper row first.

**Laid by the console.** The panels lie along the camera's frame as it will lie while they are
photographed. Every solved imaging photo tells how the camera is turned against the tube
(§ Solving imaging frames), and the mount's part adds how the tube lies at a place and time,
so nothing is typed. The time the panels take begins with the first start the plan expects
for them and lasts as long as they need one after another, each 240 s and what it gets in a
night, not past the night's end or the time the object sinks too low. The angle is midway
between the least and the greatest that the frame's up has in that time. A cell is the largest
rectangle that stays inside the frame, its sides less twice the run's centring tolerance
(1/20 of the shorter side, at least 90″), while the frame turns by half that difference and
3° more either way, 45° at most; its sides are rounded down to 0.1′ and are at least 1′. The
longer the panels take, the more the frame turns, the smaller the cells and the more the
panels overlap. While the angle is not known, or when no panel is expected before the night's
end, the angle is 0 and the cells are those of 45°: squares, spaced so that they meet
whatever angle the frame is at, 19.1′ a side for a 45.3′ × 30.1′ frame. Until an imaging
frame has been solved the frame's size (the sensor times the measured scale) is not known,
and such a mosaic is refused with `the imaging frame's size is not known yet: solve one
imaging frame, or give step_arcmin`.

**The first photo.** A grid the console lays may move until the first stacked photo of one of
its panels. Until then it is laid anew at every start and carrying on, and whenever one of
its panels is about to be started. While a run has stacked nothing, the plan compares the
grid's angle with what comes out now for the time it was laid for; where they are more than
2° apart, as when a solve shows that the camera has been turned, or the angle was unknown and
is known now, it stops the run, lays the grid anew and starts the next panel at once, at most
three times without a photo. With the first stacked photo the grid is fixed: carrying on keeps it, and a
start from zero lays it anew.

**A typed `grid`**, as `{"angle_deg":30,"step_arcmin":[40,24]}`, is fixed from the start:
`angle_deg` from 0 to below 360, and `step_arcmin` two numbers from 1 to 600, across and
down.

**A typed `step_arcmin`**, a whole number from 1 to 60, sets the panels that far apart both
ways with north up, as before a grid followed the frame. The panels are numbered from the
north-east corner: along each row from east to west, the north row first, as the sky is drawn
with north up and east to the left. They are photographed at any hour, nothing is kept for
them, each sets when it sinks too low, and the step is kept with the mosaic.

**Its hours.** On a grid that is fixed and was not typed as a step, a panel is photographed
only while its cell lies inside the frame with twice the centring tolerance to spare. It is
started only when it is high enough itself and the cells of all the mosaic's panels still to
be had lie so, each read at its own place, by the angle last measured. So the panels left
for another night go on at about the same hours, when the frame lies along them again. In
the night the list is in, all of the time until its end counts; of a later night the time
from sunset. While no angle is known, height alone counts. A run whose own cell no longer
lies inside the frame, by an angle measured since the list was started or carried on, is
stopped, and its stack saved. While the list waits for this, its message says `Waiting for
the camera's frame to lie along the panels of M42.`

Where nothing on the list can be started, and the angle has not been measured since the list
was last started or carried on, a panel that is high enough is started all the same, so that
its first solve measures the angle. Such a run that ends without one counts neither as a run
nor as failed nor toward the pause, and the next one begins a quarter of an hour after its
end at the earliest.
One that ends `mount_failed` without an angle, in a list that isn't paused, has the one more
try of a move that went wrong (§ An imaging plan): the next one begins at once, as the same
kind of start, and the quarter of an hour begins at its end when it too ends without an angle.

**The order** is the list's: the target whose time ends first goes first. The time of a
panel held to its mosaic's hours ends with them, and the panels of a mosaic without a typed
step count as ending together, when the first of those that can be started does; among them they go by
number. When the hours of a mosaic with a fixed grid begin while another target is being
photographed, the plan asks the order again, and when that now starts another target, the
one under way is stopped, its stack saved, and goes on later; one that has had its share
goes on to its own end. A panel of such a mosaic whose run failed waits for the other panels
of its mosaic only, until two of the mosaic's runs in a row have failed.

What the panels of a mosaic without a typed step still need, 300 s and what each still gets
that night, is kept for them at the end of their hours, and the night is planned around its
hours: no other target is started in what is kept, or goes on into it. A target that sinks
early goes first and ends in time for the panels, and one that is up all night is
photographed before and after them. Before the first photo a mosaic's hours are the longest
unbroken time in which its panels are high enough. After two failed runs of a mosaic in a
row nothing is kept for it. The view's `expected` shows all of this before the start.

**Nights.** With `nights`, every night takes every panel, each for its share, so the hours of
one night set how large the picture gets and each further night adds light, and a night that
never comes leaves no hole. A night in which a panel's share is done by the rule above counts
in full, another with the part it brought, and where less than a night is left of its
`nights` a panel gets that part. A start, or a carrying on, whose night ends no more than 12
hours after the end of the last one goes on with that night, any other begins the next. Of a
mosaic without a typed step the panels that had the fewest nights before this one go first,
so that a panel that was begun is finished first in the same night. A panel's item has `nights_had` and `left_s` or
`left_subs`, what it still gets in this night or, once that is over, in the next, from its
first stacked photo on, and it is `done` when it has had all its nights.

**Two alerts** say, once in a start for each mosaic, that a panel is high enough tonight but
the frame no longer lies along it. Its kind is `mosaic_waits`, with `The sky has turned the
camera's frame out of the grid of M42. Carry the list on another night at about the same
hours.`, when the mosaic has a `window`, else `camera_turned`, with `The camera's frame lies
along the panels of M42 at no hour of the next night: the camera has been turned since they
were laid, or their season is over. Turn it back, or lay the mosaic anew.`

With a grid the console lays, no gap is left between panels centred within the run's
tolerance. A panel that could not be centred can leave a gap: a run that cannot do better
still stacks up to a quarter of the shorter side away, with a warning. Neighbouring panels
overlap, but the outer rim of the picture is mostly on one, so choose the share by the depth
wanted at the edges, or add a ring of panels and crop. A panel left out leaves a hole in the
joined picture; a panel for stars only puts something there for less time.

A mosaic is refused with `nights must be a whole number from 1 to 20`; with `grid takes
angle_deg from 0 to below 360, and step_arcmin, two numbers from 1 to 600`; with `give grid
or step_arcmin, not both`; or, when a panel kept could lie more than 600′ from the object,
with `a mosaic's panels must lie within 600′ of its object`.

**How it would lie.** `GET /api/imaging/plan/mosaic?target=M42&columns=2&rows=1&from=<t>`
answers, before anything is set, what was asked, the `grid` the console would lay for it and
`covers_arcmin`, and changes nothing. With `until=<t>` the grid is laid for the time from
`from` to `until`, as far as the object is high enough and before the night's end. Without
it the console takes the longest whole number of minutes, from the first time at or after
`from` that the object is high enough, in which the frame turns no more than 20°, up to the
night's end and at most 12 hours, and answers that time's `from` and `until`. For an object
that is not high enough before the night's end the angle is 0, there is no `turn_deg`, and
`until` is `from`; so it is, too, when there is no night to go by, as without a site or
between astronomical dawn and sunrise. It refuses with 400 `a mosaic takes columns and rows from 1 to 20, and at
least 2 panels`, `a mosaic's target must be a catalog object`, `from and until take console
Unix seconds, until after from`, `the imaging frame's size is not known yet: solve one
imaging frame, or give step_arcmin`, or `unknown key <key>`, and with 409 `this console runs
no imaging plan`.

The view of a plan with a mosaic gives each of its panels' items `panel` (`mosaic`, the
entry's index, and `number`) and lists `mosaics`, each with `name`, `columns`, `rows`,
`grid` (`angle_deg`, `step_arcmin`, `fixed`, and `turn_deg`, how far the frame was forecast
to turn while the panels are photographed, where known), `step_arcmin` where it was typed,
`covers_arcmin` (columns and rows times the steps, across and down), `window` (the present or
next time, begun within 24 hours, at which one of its panels that are not done could be
photographed, for a mosaic held to its hours), `panels` (each number's index in `items`, null
for one left out) and `request`, which carries the grid once it is fixed. To set a list
again, send a mosaic once, as its `request`, never as its panels.

The console does not join the panels. An item's `saved_runs` are the ids of its runs that
ended with a saved stack; that stack is in the folder under `runs/` whose `run.json` has
the `id`. Its `cut_runs` are runs counted with no ending seen, such as one a console restart
interrupted: the subs are kept but there may be no stack, so a panel can be done with a stack
missing. Over several nights a panel has a stack of each. Join the stacks outside the
console, for example in Siril, which has not been tried with them yet.

### Carrying on

A start begins every target from zero, but for what a mosaic set again on its own grid keeps.
`POST /api/imaging/plan/start` with
`{"carry_on":true}`, or MCP's `start_imaging_plan` with `carry_on` true, instead starts an
ended plan again with what each target has already stacked, so only what is left is imaged:
a mosaic too large for one night is finished on another. Each target keeps its stacked time,
stacked subs, run count, `saved_runs` and `cut_runs`; failures, alerts and any pause begin
anew, and `rest_at_end` is true again, as for any start of an ended plan.
The camera is set as it was for the list, cooler included, as after a console restart, but for
what somebody has set since the plan ended.
Changing the list starts the count again, though every saved stack stays on disk, so put
every target of a campaign on one list before the first start. A mosaic that is set again on
its own grid keeps what it has: set as its `request`, or with the same target, `columns`,
`rows` and `grid`, each panel keeps its stacked time and subs, its nights and its runs, and
the start of that list goes on from there. With another `duration_s` or `subs` a night had
stays a night. A start from zero of a list that has ended drops them, and a mosaic with a
typed step begins with nothing.

Carrying on is refused with 409, changing nothing, with the first of these that applies:

- `no imaging plan is set`;
- `an imaging plan is running: stop it first`;
- `there is no ended imaging plan to carry on`, for a plan that has not ended;
- `every target has had its share: plan the list again`;
- `every target has had its time for this night: carry the list on another night`;
- the refusals of any start.

A start of a list that was set again, and keeps what its mosaics had, is refused with the
same two words when that leaves it nothing to do.

A `carry_on` that is not true or false is refused with `carry_on must be true or false`.
