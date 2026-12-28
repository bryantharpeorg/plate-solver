# Safety and security

This software moves a heavy telescope and can open network ports. This page says plainly what
protects you and what does not.

## What stops the mount

| What happens | What the mount does |
|---|---|
| You press **Stop** on the page | Both axes stop. The red **Stop** is there while the telescope moves, and **Stop the telescope** is behind the dots at any time. The console retries the stop for up to two seconds. If the scope node never confirms it, the page says "It may still be moving": press Stop again, and switch off the mount's power if it keeps moving. |
| An MCP client calls `stop` or `stop_all` | The same stop. These tools are accepted before any other check. |
| Anything calls `POST /api/stop` | The same stop. It takes any origin and no body, so a phone or a script can always reach it. |
| The console goes quiet for one second (it crashes, Wi-Fi drops, the laptop sleeps) | The scope node's watchdog stops both axes. It then refuses moves until the console's heartbeat returns. A returning heartbeat never resumes a move. |
| The node is stopped or restarted, the Raspberry Pi reboots or shuts down, or Ctrl-C (SIGTERM or SIGINT) | The node refuses new moves, stops both axes and waits up to 8 s for the mount to confirm, then exits. Its last log line says whether the mount confirmed the stop. |
| A move fails at the mount | The node stops both axes. |
| Track hits the Sun guard, the minimum altitude or a lost link | Track ends, the mount stops, and the page says why. |

Every move from the page or MCP passes the same guards:

- **Sun guard.** Always on, with no override.
- **Minimum altitude.** 15° by default. On the page it is behind the dots, under **Mount**,
  **Place**: **Goes no lower than**.
- **Cable wind and axis range.** Moves that would wind the cables or leave the axes' range are
  refused.
- **A sync tonight.** Needed before GoTo, Track or a direct axis move.
- **MCP rate limit.** Moving tools are limited to two calls a second, and each one is logged to
  the console's standard error.

## What does not stop the mount yet

> **If the `scope-node` process dies without warning, the mount may keep moving.**

A clean stop is covered (spec 044). On `systemctl stop` or `restart`, a reboot or shutdown, and
Ctrl-C, the node stops the mount before it exits:

- It refuses new moves, sends the stop to both axes and waits up to 8 s for the mount to
  confirm it.
- Its last line on standard error, in `journalctl -u scope-node`, says how the stop ended, for
  example `scope-node: SIGTERM: the mount confirmed the stop`.
- It exits 0 when the mount confirmed the stop or there was no mount, and 1 otherwise.
- The unit in the [scope node manual](guide/scope-node.md#4-run-it-as-a-service) sets
  `TimeoutStopSec=10`, so systemd gives the node its 8 s and then 2 s more.

A crash, `kill -9` or a power cut to the Raspberry Pi still ends the node without a stop. The watchdog
lives inside the node, so it goes with it. A GoTo leg already sent runs to its end, and a rate
move carries on. So:

- Keep the mount's power switch within reach. It is the final backstop.
- Test Stop on a short move, before the first long one of a night.
- Before you update the node, press **Stop** anyway, and check that its last line says the
  mount confirmed the stop.

On the [Pi 5 rig](hardware.md#raspberry-pi-5-rig), the console runs on the same
Pi as the node, so a Wi-Fi drop no longer stops the mount: Track and an imaging plan carry on
under the console's own guards. An imaging plan carries on with no page connected: the console
keeps it in its state folder with GoTo's cable wind and resumes it after a restart.

During an imaging run the telescope goes back to its target by itself after a push by hand,
once it has been still for 1 minute. Stop the run before you move it by hand, or work at it.

On the page, **Start the night** starts an imaging plan, and so does a photograph that says
"Then it puts itself away."

A running imaging plan moves the telescope by itself: a GoTo for each run, and the rest at
dawn or after any ending but Stop and a push by hand, unless the plan is set not to rest.
Stop ends the plan with nothing moved. A push by hand also ends the plan with nothing moved
when the run is not back from it within 10 minutes, or ends before it is back. Track and the
cooler go off, and the ending says to cap the tube. A cooler that cannot be reached then is
turned off once it can be. A console restarted before
sunrise carries the plan on by itself: an ending under way goes on at once, its rest
included, and a running plan starts its next run about a minute later. It sets the camera as it
was before, cooler included. That needs no one at the console.

A plan set not to rest leaves the tube where it points at dawn: Track and the cooler go off
and nothing moves, and the ending says `The plan was set not to rest the telescope: Track and
the cooler are off, and the telescope was not moved. Cap the tube before sunrise.`

## The dew heaters

- **The box runs the heaters by itself**, from its own air sensor. Stopping the console or the scope
  node sends nothing to either heater. To be sure that they are cold, take the box's 12 V away.
- **No call of the console switches the box's 12 V outputs.** They switch all together, so one wrong
  tap could cut the power of whatever is plugged in. The scope node changes only two things on the
  box: automatic, and the levels of the two heaters.

## Network exposure

**The console asks every other device for a token, over plain HTTP.**

- By default it listens on `127.0.0.1:8080`, so only the same computer can reach it.
- With `--listen 0.0.0.0:8080`, it listens on every network its computer joins. Every device
  other than that computer must then present the console token, kept by a phone's browser as a
  cookie or sent by an MCP client as a bearer header, before the console answers it; a device
  that sends 10 wrong tokens within 60 s is answered 429. The crate reference's
  [console token](../crates/finder/README.md#the-console-token) section says where it is.
- **The token crosses the air in the clear** on every request, so anyone who can listen to the
  network can copy it. Only do this on a network you trust, such as a phone's own hotspot.
- **Any device, and any web page open in a browser on that network, can stop the mount.**
  `POST /api/stop` needs no token, no `Origin` and no allowed host.
- **Browser writes are protected against other websites.** A write must come from the console's
  own origin, and the `Host` header must be an IP address, `localhost` or a name you allowed with
  `--allow-host`. That blocks DNS rebinding.
- **Every request but Stop must name an allowed host,** from the console's own computer too, so
  a page on a rebound name cannot read the console either.
- **Requests with no `Origin` header are allowed.** A script such as `curl` is not a browser, so
  it is accepted.
- **`/mcp` takes the same token from another device.** It also requires the caller to be on the
  same machine or a private network address (loopback, RFC 1918, link-local, or IPv6 ULA).
  `--no-mcp` turns it off.

**The scope link uses a shared token, without encryption.**

- The console talks to the scope node over plaintext gRPC on port 50051. The node listens on
  every interface (`0.0.0.0:50051`) unless its config sets `listen`.
- Every call except the emergency stop must carry the node's token, which is compared in
  constant time.
- The token crosses the network in the clear. Use a long random one, for example
  `openssl rand -hex 32`, and keep the link on a network you trust.
- The node's config file holds the token. Keep it mode `0600`; the node does not check. The
  console stores its copy
  in its session file, written with mode `0600`, and never returns it over the API.
- On the Pi 5 rig the node listens on localhost only and the console reaches it there, so the
  token never leaves the Raspberry Pi.

**INDI has no authentication.**

- `indiserver` listens on port 7624 on all interfaces by default. Anyone who can reach it can
  drive the imaging camera.
- The scope node only needs it on localhost. Firewall port 7624, or keep the Raspberry Pi on a trusted
  network.

**An accessory's driver has no network port.**

- The scope node runs the driver of an accessory, such as the dew heaters' box, as its own child
  program and speaks with it over the program's own input and output. The driver ends with the node.
- Its readings and settings cross the scope link, behind the node's token.
- The node lets the driver connect only once it will open the accessory's own serial port and no
  other, so it stays off the mount's.

## Data and the internet

- The console works offline. The page loads nothing from another host, and its end-to-end
  test checks that.
- Imaging frames, stacks and session state stay on the console machine. A sub that is kept is
  never deleted automatically.

## Reporting a problem

If you find a safety or security problem, please open an issue on GitHub. If it is serious
enough that you'd rather not post the details publicly, say so in the issue and the
maintainer will arrange a private channel.
