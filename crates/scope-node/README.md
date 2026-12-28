# Scope node

The scope node captures 8-bit gray frames through a camera port and finds stars with
`star-detection`, using the finder console's cedar settings. It links `scope-link`
and `star-detection`; the solver and pattern database are test-only dependencies.
The system clock reads `CLOCK_MONOTONIC` through safe `rustix` calls, sharing the
sensor timestamp's epoch. `rustix` also creates the private metadata FIFO; `toml`
parses the strict config, and `serde_json` reads incremental camera metadata.

The operator's [camera bring-up notes and saved captures](../../fixtures/scope-node/README.md)
record modes, row stride, timestamps, detection timing and network throughput. Those
files are independent test oracles and must stay unchanged by this crate.

## Static build from WSL

Install an AArch64 musl cross toolchain providing `aarch64-linux-musl-gcc`, plus
`protoc`, then install the Rust target and build with the target and flags explicitly
on the command line:

```sh
rustup target add aarch64-unknown-linux-musl
CC_aarch64_unknown_linux_musl=aarch64-linux-musl-gcc \
CARGO_TARGET_AARCH64_UNKNOWN_LINUX_MUSL_LINKER=aarch64-linux-musl-gcc \
RUSTFLAGS='-C target-feature=+crt-static' \
cargo build --release --locked -p scope-node --target aarch64-unknown-linux-musl
file target/aarch64-unknown-linux-musl/release/scope-node
```

The binary should be statically linked. Install it at `/usr/local/bin/scope-node`.
On the scope node, install Raspberry Pi OS's `rpicam-apps` and ensure `rpicam-hello`
and `rpicam-vid` are on the service's PATH. No repository `.cargo/config.toml` is
needed: keep cross-compilation settings on the command line.

## Config and systemd

Create a dedicated system user and add it to the camera's `video` group:

```sh
sudo useradd --system --no-create-home --groups video scope-node
sudo install -d -o scope-node -g scope-node -m 0700 /etc/scope-node
sudo install -o scope-node -g scope-node -m 0600 config.toml /etc/scope-node/config.toml
```

The config contains the pairing token and must have mode **0600**. Use a token of your
own for an observing session. This example's low-entropy token is only for testing:

```toml
listen = "0.0.0.0:50051"
token = "test-token"
adapter = "rpicam" # or "simulated": seeded stars, no catalog or camera required
mode = "auto" # or a WIDTHxHEIGHT sensor mode from rpicam-hello --list-cameras
exposure_ms = "auto" # or a positive number of milliseconds
gain = "auto" # or a positive number

[detection]
sigma = 8.0
binning = 2
normalize_rows = true
detect_hot_pixels = true
```

Check before starting:

```sh
sudo -u scope-node /usr/local/bin/scope-node --config /etc/scope-node/config.toml --check-config
```

This prints every setting with the token replaced by `****`, then exits. Unknown
keys and invalid values are errors naming the offending key. Fixed camera controls
outside the camera's reported ranges are refused rather than clamped.

Install `/etc/systemd/system/scope-node.service`:

```ini
[Unit]
Description=Scope node camera capture
After=network.target

[Service]
Type=simple
User=scope-node
Group=scope-node
SupplementaryGroups=video
ExecStart=/usr/local/bin/scope-node --config /etc/scope-node/config.toml
Restart=always
RestartSec=1
TimeoutStopSec=10
UMask=0077

[Install]
WantedBy=multi-user.target
```

Run `sudo systemctl daemon-reload` and `sudo systemctl enable --now scope-node`.
A node with a `[mount]` table also needs the serial device's `dialout` group: add it to
`--groups` and to `SupplementaryGroups`.

On SIGTERM or SIGINT (`systemctl stop`, `poweroff`, a restart, Ctrl-C) the node stops
the mount before it exits. It takes no new call, refuses every move, sends the stop to
both axes and waits up to 8 s for the mount to confirm it. Its last line on standard
error says how the stop ended, one of:

- `scope-node: SIGTERM: the mount confirmed the stop`;
- `scope-node: SIGTERM: the mount did not confirm the stop`;
- `scope-node: SIGTERM: the mount did not confirm the stop within 8 s`;
- `scope-node: SIGTERM: no mount to stop`.

SIGINT's line names SIGINT. The node exits 0 when the stop was confirmed or there is no
mount, and 1 otherwise. A second signal during the stop changes nothing. The unit's
`TimeoutStopSec=10` leaves systemd's SIGKILL 2 s after the node's bound; without it
systemd waits 90 s. A crash, `kill -9` or a power cut still ends the node without a stop.

Camera subprocess failures are reported with their stderr; capture retries after one
second inside the same service process. Settings changes reopen the rpicam subprocess.
Discovery uses `rpicam-hello --list-cameras -v` for modes and control ranges. Capture
uses the first listed mode unless `mode` names another; a size the camera does not list
is refused. It runs at up to 5 frames/s (slower for a longer shutter).

## Dark skies: the noise floor

On a dark night the node reported 200 detections a frame and none matched; by reading,
most were noise. A background clipped to 0 leaves too little noise for detection to
measure, so faint noise points pass its gates. Those counts also drive auto-exposure
darker: on the simulated dark sky, gain and exposure fell to their least and the live
solve never came.

`noise_floor` in `[detection]` sets the least noise detection assumes, in the 8-bit
levels of the frame detection reads (after binning). It is off unless set; when set,
it must be between 0.2 and 5, inclusive. Start with 0.5 at a dark site:

```toml
[detection]
noise_floor = 0.5
```

`scope-node --config scope-node.toml --check-config` prints it under `[detection]`,
after `sigma`. A floor below the sky's own noise changes nothing: on the drawn city
sky, floors of 0.5 and 1 left every centroid unchanged. A town sky's noise on the
finder camera has not been measured, so leave the floor out in town, or compare star
counts with and without it.

The finder camera's detection threshold, sigma, is the option beside the floor that needs
no config change: set it from the console with MCP's `set_override`
(`finder_camera.sigma`) or `PUT /api/session` (`camera_settings`). With no floor set, on a
background clipped to 0, as on the simulated dark sky, sigma 20 acts as a floor of 0.5 at
sigma 8, and sigma 40 as 1.0. Like a floor of 0.5, about 20 to 40 is a starting point at a
dark site. Raising sigma costs stars in town: the drawn city frame fell from 30 detections
at sigma 8 to 8 at sigma 20. Set it back to 8 there: the page does with **Automatic**,
under **Finder camera** behind the dots.

**The console and recordings.** The console's camera settings, set that way, are
exposure, gain and sigma, and leave the floor as the config set it. A star frame does
not report the floor, and neither does a raw recording's frame line. A recording
made with a floor set therefore does not say how its centroids were found: note the
floor beside the recording, or record with it unset.

**The exposure cap.** Auto-exposure on the node never goes above 200 ms with the
finder camera's 1296x972 mode: its cap is the node's frame interval, 200 ms, or the
camera mode's frame time when that is longer. On a dark sky with the floor set it
holds 200 ms and raises gain while it finds fewer than 25 stars, up to the camera's
top (63.9 on the OV5647). A 200 ms frame may still hold too few stars to solve. The
fallback is a fixed longer exposure set from the console, such as the 3000 ms at gain 16
that solved on a dark night. The drawn sky treats gain as noiseless; its star counts
are not a promise for a real camera.

**Washed-out frames.** A frame whose median sample is 192 or more is washed out.
The scope node reads the median of all 8-bit samples, the least value at or under
which at least half lie, before passing the pixels on. Whatever the star count,
automatic control halves gain first when it is above the camera's least; if gain
is fixed or already at its least, it halves automatic exposure instead. Neither
falls below the camera's least. Below 192, the usual star-count step holds the
25 to 40 band, raises exposure before gain, and lowers gain before exposure,
using (30 / star count) to the power 0.7, held to a quarter to four times (zero
stars counts as one). It raises neither control while the median is 128 or more,
and raises by at most 1.1 times a frame while the median is over 32.
Decreases follow the usual step whatever the background. Each answer uses only
that frame and the settings; no state is kept between frames. A value the console
fixed, including an observer's override or the finder camera's focus aid's hold,
is never moved, even if the frame was taken at a different value. Each halving
is journalled, for example `finder camera washed out: gain 100 -> 50` or
`finder camera washed out: exposure 1000 ms -> 500 ms`, with values rounded to a
tenth; a frame that moves nothing journals nothing. This median rule differs
from the white frame in § Bright stars, which counts saturated pixels to decide
whether to set aside the saturated-star pass; detection itself is unchanged.

**Finding the value.** On a dark night, tune on the Raspberry Pi the node will observe with,
and retune if that changes. Leave the floor unset, use the node's observing mode
(such as `mode = "1296x972"`; `auto` takes the camera's first listed mode), and keep
the mount still. With the console's
[`POST /api/record/raw`](../finder/README.md), record a few raw frames at a fixed
200 ms, the longest auto-exposure reaches, at each of gain 16, gain 32 and the
camera's top (63.9 on the OV5647), the gains auto-exposure may reach with the floor
set. Also record a few at a fixed 1000 ms and gain 1.

Replay each `raw-<id>.png` on the console's computer, over the database the console
reports it uses, trying a few floors:

```sh
cargo run --release --locked -p plate-solver --example solve_image -- \
  --db <the-database-the-console-reports> --noise-floor <F> <frame>
```

Take the least floor at which the 200 ms frames at gain 16 hold tens of stars,
not hundreds, and solve (on the simulated sky, 1215 with none and 46 at 0.5). If
they already do with no floor, leave it unset. Then check that the gain-32 and
top-gain frames, where the camera's own noise is greatest, still solve at that
floor; if they do not, take the next floor that solves all three. Write the value
as `[detection]` `noise_floor` in the node's config.

Last, check it live with exposure and gain on automatic: the node's exposure
holds 200 ms and its gain rises while it finds fewer than 25 stars. If gain reaches
its top with fewer than 25 stars or the live solve does not hold, lower the floor;
if the counts then climb back to hundreds, set a fixed longer exposure instead.

## Bright stars: saturated stars

A bright star saturates the finder camera: its brightest pixels read 250 or more, at or
near the most an 8-bit frame holds, and its top is flat. cedar-detect's gates take a flat
top only a few binned pixels wide and set a wider one aside, so the brightest stars of a
frame, the ones the star patterns are built from, went missing, and on a field night the
Orion Nebula's field gave `no_match` with tens of stars detected.

The node's detection keeps them. After cedar-detect's own pass it finds each region of
saturated pixels, and keeps one as a star when cedar-detect found no star in it and it is:

- at least 5 pixels, tetra3's smallest spot;
- round, its length at most 1.5 times its width: two stars run together are longer, and
  so is a trail, which is kept when at least 3 of the frame's long regions lie within 10
  degrees of their common direction, as every star's trail does while the mount is still;
- dark around it, the ring 3 pixels out from it averaging less than 0.5 of the way from
  the frame's median to 250: the bright core of a nebula is not;
- whole, that ring inside the frame.

A frame holding more than 24576 saturated pixels, the Moon, a white frame or a twilight
sky, is set aside whole, and the node sends cedar-detect's stars as before.

Each is centred on the mean of its saturated pixels, its brightness the sum of its box
inside the ring less the ring's mean, and placed before the first of cedar-detect's stars
that is fainter, so the list stays brightest first and cedar-detect's stars keep their own
order; the node keeps the first 200 as before. A star frame does not say which centroids
are saturated, nor how many regions were set aside.

The console detects an uploaded frame, sent to `POST /api/solve` or MCP's `solve_frame`, as
the node does. `solve_image` detects as cedar-detect does; to replay a raw frame as the
node detected it, here or when finding the noise floor's value, add `--saturated`, which
also prints how many saturated regions were kept and set aside, and why. It does not
combine with `--dark`: the node subtracts no dark.

```sh
cargo run --release --locked -p plate-solver --example solve_image -- \
  --db <the-database-the-console-reports> --saturated <frame>
```

On drawn frames at the finder camera's own 1.617 degrees over a narrow database of Tycho
stars around the Pleiades, untrailed and trailed 9 pixels, and on the simulator's Orion
Nebula and Pleiades fields at the finder camera's pixel grid at a 10.5 degree field, the
node's detection solves where cedar-detect's alone gives `no_match`. Whether a real finder
camera frame does is a field night's check.

## The mount link

With `[mount]` configured, the scope node starts and serves the camera even when
the mount is off or its serial device is missing. It opens the device and tries the
connect sequence in the background, waiting 2 seconds after each failed attempt.
Switch the mount on when ready; it connects automatically. A failure is logged as
`mount not connected: <error>`, once per changed error until a successful connect.

From its first open on, the node keeps the serial device to itself, also while the mount
is off.
Another program that opens the mount's serial device while the node runs gets "Device or resource busy".
That includes `scope-node --probe-mount`, so stop the node before a probe. A program run
as root is not kept out. Others get in again when the node ends, or when it fails to open
the device itself.

While disconnected, the mount describes no axes, axis reads and moves return
`mount not connected`, and star frames carry no axis counts. Before the link's first
connect, Stop answers unconfirmed at once and sends nothing; the watchdog also
sends nothing.

Each successful connect logs one line with the board's firmware, baud and each
axis's parameters, for example:

```text
mount connected: 3.40 (board 0x90) at 9600 baud; azimuth 1620000 counts/rev, timer 16000000 Hz, high-speed ratio 16, auxiliary encoders, :W sent; altitude 1620000 counts/rev, timer 16000000 Hz, high-speed ratio 16, auxiliary encoders, :W sent
```

An axis without auxiliary-encoder support reads `no auxiliary encoders, no :W`.
`:W sent` means the connect sequence disabled that axis's auxiliary encoders.
Any existing firmware warnings follow as `mount warning: <text>`, then any notes as
`mount info: <text>`. Firmware 2.09 instead journals
`mount info: motor firmware 2.09 is the newest firmware Sky-Watcher lists for Skyliner GoTo Dobsonian boards`
and no warning.

The node stops both axes on every connect, the first after start included, before
it offers the board to any other call: `:K` on both axes, then `:L` on any that did
not acknowledge. A stop on connect that is not acknowledged fails that connect,
which is tried again as any failed connect is; the reset it follows is counted
once, by the connect that succeeds.

The link recognises a power cycle when an axis's initialisation bit clears after
having read set, or when counts jump farther than 1.5 times the axis's top rate
over the elapsed time plus 1,000 counts (with the count difference wrapped at 24
bits). Three failed state reads in a row across the two axes lose the link and
log `mount link lost: 3 failed reads in a row`; any good read clears that streak.
The node then connects again automatically.

A detected reset runs the connect sequence again, including `:F3` and disabling
supported auxiliary encoders with `:W`, before accepting further moves. GoTo and
rate commands send nothing while connecting or initialising again. Stop and the
watchdog still reach both axes over the last successful connect's stream, making
any connect attempt under way give the device up first. While disconnected, Stop
sends `:K` on both axes before `:L` on either unacknowledged axis, once per command;
it confirms only when both axes acknowledge.

After 1 s without a heartbeat the watchdog stops the mount, as Stop does, and logs
one line for each stop:

```text
mount watchdog: no heartbeat for 1 s, both axes stopped
mount watchdog: no heartbeat for 1 s, the stop was not confirmed
```

The second line covers an unconfirmed stop, no board ever having connected among
its causes.

Each successful re-initialisation counts one reset, even when the same read found
both a cleared bit and a count jump. Reconnecting after link loss also counts one;
the first connect after node startup does not. Every axis state reports the node
process's total as `mount_resets`. After the connect line, the node logs:

```text
mount reset (<cause>): re-initialised <firmware> at <baud> baud
```

The cause is `not initialised`, `counts jumped on Azimuth` (or `Altitude`), or
`link lost`. A failed re-initialisation logs
`mount reset (<cause>): re-initialisation failed: <error>` and retries in the
background, keeping the cause to count once on success. A console restarted after
a power cycle needs a sync before GoTo.

Status (`:f`) and position (`:j`) reads share a budget of five transmissions for
timeouts, malformed frames and framed replies of the wrong length. Each
wrong-length framed reply is counted in `MountLink::health().invalid_replies`,
kept escaped as `last_invalid`, and logged with its command and bytes:

```text
mount reply invalid for :f1: =10\r
```

GoTo records the accepted path per axis in `health().goto_path`: `:S` for an
absolute position, or `:H/:M` for the relative fallback. A changed path logs once
per axis on each board, including its first GoTo:

```text
mount goto path on axis 1: :S
```

Health counts persist across reconnects and resets; the latest invalid bytes and
each axis's previous path remain until a new board reports replacements. A motion
start (`:J`) is always sent once, even when its acknowledgement is lost.

Before every transmission, including retries and Stop, the node reads out the
reply still owed by an exchange cut short by a timeout, an abandoned read or Stop.
It waits only for what remains of that exchange's own 300 ms, then discards input
that has already arrived without waiting. Stop pays the same bounded wait before
sending its first command. A retry behind an exchange whose read-out found no reply
stays open after reading a line, for one more reply to the retry's own 300 ms
deadline (FR-016). After a reply lost outright, whatever is sent next therefore
waits until 300 ms after the answered retry was sent, even though no second reply
will arrive. This extra wait is paid once; it does not keep the next exchange open.
Transmissions preceded by stale input are counted in
`MountLink::line_health().stale_replies`, summed across reconnects; `last_stale`
keeps the latest bytes in order, escaped, until replaced. Each event logs the
command about to be sent and those bytes:

```text
mount stale input before :j1: =111\r
```

A missing or garbled motion-start acknowledgement (including a framed reply that
carries data) is followed by one status read, using the usual five-transmission
read budget. If that axis is running, the start is accepted and nothing is stopped.
If it is at rest or its status cannot be read, the command fails and both axes
are sent the stop. The start itself is never sent again. A refusal or an I/O error
fails directly, without a status read. An unacknowledged start logs one of:

```text
mount start :J<axis> not acknowledged (<error>): the axis is running
mount start :J<axis> not acknowledged (<error>): the axis is not running
mount start :J<axis> not acknowledged (<error>): its status could not be read
```

`MountLink::line_health().unacknowledged_starts` counts these starts, whatever the
status read finds. `halted_moves` counts every failed rate or GoTo command that
causes the node to send the stop to both axes. Both counts persist across every
board the link has had, including reconnects and resets. Each failed move logs:

```text
mount <rate|goto> on axis <axis> failed (<error>): stopping both axes
```

`RateAxis` and `GotoAxis` still answer the console OK, including when the node has
handled a failed move by stopping both axes.

To try the node without a mount, there is an emulated board on a serial device of its own:

```sh
cargo run --release -p scope-node --example emulated_mount /tmp/mount
```

Name that path as `device` in `[mount]`. `off` and `on` on its standard input cut and restore its
power. `unplug` pulls its cable from the computer, `loosen` from the mount, and `plug` puts it back.
`counts` prints where its axes stand.
The [regression checks](../../docs/regression.md) run the node and the console on it as two
programs. Unlike a real device it doesn't keep other programs out for long, so that it can outlive a
node that was killed.

## The finder camera over INDI

`adapter = "indi"` takes the finder camera from an INDI server, as the imaging camera
does: a mono camera such as ZWO's ASI120MM Mini, through INDI's `indiserver` and the
camera's device program (`indi_asi_ccd`), which the owner installs and starts on the
scope node. The node is their client over a TCP socket and links none of them (INDI
core and the device programs are under LGPL-2.1-or-later). The finder camera and the
imaging camera may share one server and one device program; each has its own
connection and its own device.

```toml
adapter = "indi"
exposure_ms = 1000       # or "auto"
gain = 30                # in the camera's own units, or "auto"

[indi]
address = "127.0.0.1:7624"               # the INDI server; the default
device = "ZWO CCD ASI120MM Mini"         # the device's name as the server gives it
neutral = { "CCD_CONTROLS.Offset" = 10 } # optional, set on each connection
```

The `[indi]` table is optional and applies only to `adapter = "indi"`. With no `device`
the node takes the first device whose `DRIVER_INTERFACE` has the camera bit. When the
`[imaging]` table is also `indi` with the same `address`, both tables must name their
device and the two names must differ; the node refuses to start otherwise. The rule
compares the two addresses, not the server they reach, so give one server the same
`address` in both tables. `ZWO CCD ASI120MM Mini` is the name ZWO's device program is
expected to give the camera, from the `ZWO CCD <model>` it gave the ASI071; run
`indi_getprop -p 7624` on the scope node to read the name the server really gives it.
`neutral` sets each control it names on each connection, as `[imaging]`'s does; the
camera's `Offset` is the one way to lift the star frames' offset level, which the high
byte below can leave at 0.

The node describes the camera once, when it starts, from the device's own properties:
its model is the device's name, its one mode the sensor's size, its exposure range the
device's, and its gain range the device's `Gain` from 1 (the node takes no gain of 0).
`mode` is `auto` or that size. With the server down, the device missing or a colour
camera named, the node exits 1 with the reason, and systemd starts it again a second
later (`Restart=always`, `RestartSec=1`); the mount and the imaging camera are not
served meanwhile. By default systemd gives up on a unit started 5 times within 10 s,
so a server away for about 5 s would leave the node stopped until
`systemctl reset-failed scope-node`. Add this to the `[Unit]` section of the unit
under Config and systemd, so that systemd keeps starting it:

```ini
[Unit]
StartLimitIntervalSec=0
```

Each star frame is one exposure: the node asks for it, the device program takes it and
sends it as FITS, and detection reads its 8-bit gray pixels. A 16-bit sample gives its
high byte (the ASI120MM's 12 bits, shifted up, give their top 8); an 8-bit sample is
taken as it is. Faint stars are the camera's gain's to bring up: raise `gain`, or leave
it `auto`. With `exposure_ms = "auto"` the first exposure is 1000 ms and automatic
exposure goes no longer, the mode reporting 1 frame/s; a fixed exposure may be as long
as the camera allows. Automatic gain multiplies the camera's own gain, which on these
cameras is a logarithmic scale: its steps are fine near 1 and coarse near the top, and
with no star it takes four frames from 1 to 64. A star frame's start is the moment the
device reports the exposure under way, and its end that plus the exposure.

When the INDI server or the camera's device program restarts, an exposure in flight is
tried once more a second later on a new connection; when that fails too, the node logs
`camera capture failed: ` and the reason and tries again every second until the server
answers. The gain the node last sent is sent again on the new connection, before the
exposure (see [The imaging camera](#the-imaging-camera)). An exposure the camera still
took at another gain is not sent as a star frame: the node logs it the same way and
sends the gain again with the next exposure.

## The imaging camera

An `[imaging]` table adds a deep-sky camera beside the finder camera, for the imaging
console's exposures. The camera is reached through an INDI server, which the owner
installs and starts on the scope node: INDI's own `indiserver` and the camera's device
program (for a ZWO camera, `indi_asi_ccd`; INDI's camera simulator for testing,
`indi_simulator_ccd`). INDI core and the device programs are under LGPL-2.1-or-later;
this program is their client over a TCP socket and links none of them.

```toml
[imaging]
adapter = "indi"            # or "simulated": a small stand-in camera, no INDI needed
address = "127.0.0.1:7624"  # the INDI server; the default
device = "ZWO CCD ASI071MC Pro"  # optional
neutral = { "CCD_CONTROLS.WB_R" = 50, "CCD_CONTROLS.WB_B" = 50 }
save_dir = "/var/lib/scope-node/frames"  # keep a copy of every frame here
```

The adapter connects when the node is first asked about the camera, so the node starts
whether or not the INDI server is up. It asks the server for its properties and chooses
the device the table names or, with none named, the first whose `DRIVER_INTERFACE` has
the camera bit; connects it; and switches compression off, the transfer format to FITS
and upload to the client, for each the device defines. The camera's own ranges — gain,
offset, binning, exposure, temperature — are read from the camera at run time; nothing
is keyed to a camera model. After the table changes, the node must be rebuilt and
restarted, because its binary builds the adapter the table names.

On each connection the adapter sets the `neutral` controls and then, before any
exposure, sends again the settings the camera took since the node started and no longer
reports. So a device program that restarted, or a camera that was power-cycled, goes on
with the settings it had. A camera that refuses one of them, or does not answer, fails
the connection, so no exposure is taken at other settings. While it keeps refusing,
restart the scope node: that forgets the settings, and stops the mount. A camera with
another device name is sent none of these. A node that restarted has none to send, and
the camera stays at the settings its device program has. Set them once more for them to
be kept. The cooler starts again from the sensor's present temperature, and no exposure
waits for it. Switch the cooler off before you unplug a camera, or it cools again when
it is back.

`neutral` is how a camera's white balance is made neutral. On a camera whose
white-balance controls scale the raw samples, the table names them with their neutral
values — this example's camera's `CCD_CONTROLS.WB_R` and `WB_B` at 50 and 50 — and the
adapter sets them on every connection, one vector a property, every element of the
property at the value the device last reported. Every control neither the table nor a
settings change names stays as the device reports it, and no control is recorded with a
frame. A name the camera does not define fails the connection with
`the camera has no control <property>.<element>`, and a camera that refuses a vector
fails it with its own message; the console shows the camera's error either way.

A settings change sends the vectors for the settings it names (binning, region of
interest, gain and offset, cooler, and, while the cooler is on, set temperature, in that
order), each once the camera has answered the one before, and answers the settings the
camera then reports. The camera's answer to a vector is that property's last message
once it has sent none for 0.5 s, or when 5 s have passed since the vector: a device
program may first echo the vector with the state from before it, or re-send a property
it changed on the way (a ZWO camera re-sends the region of interest when the binning
changes), and it sends its verdict last. A camera that sends none within those 5 s fails
the change with `the camera did not answer <property> within 5 s`, and one whose answer
is `Alert` with `the camera refused <property>: <message>`.

An exposure that fails — the camera reports `Alert`, no frame arrives within the
exposure plus 60 s of the request, or the server closes the connection — is aborted
with `CCD_ABORT_EXPOSURE` where the connection still stands, waited out 1 s, and
tried once more, reconnecting first when the connection was lost, the frame type set
again before the second request. A second failure answers with the reason in
`the exposure failed twice: <reason>`. A BLOB the adapter cannot read — a format other
than `.fits`, or a FITS header or data it cannot parse — fails at once, with no abort
and no second try. The adapter adds only this to the device program's own handling: it
relies on that program starting an exposure up to three times and restarting a failed
exposure once, by itself, and it does not rely on that program's USB reset, which stays
off unless it is switched on.

`save_dir` in the table names the folder of the node's own copy of every frame taken
with `save`: `save_dir = "/var/lib/scope-node/frames"`. The folder is made when it is
missing. Each copy is one FITS file, `frame-<id>.fits` with the node's own count of
frames — `frame-000001.fits`, then `frame-000002.fits` — and a name already on the
disk gets `-2`, `-3` and so on, so a restart never replaces an earlier file. The copy
is written before the frame's header leaves the node, and the header names the file
and any failure to write it. The node never deletes these files.

Before the console is involved, one command on the scope node describes the camera
and times its downloads:

```sh
scope-node --probe-camera --probe-exposure-ms 1000
```

The probe builds the camera the `[imaging]` table names, prints its description and
takes three exposures of `--probe-exposure-ms` (1000 ms by default), each with the
purpose `probe`. For each it prints the frame's size and how long after the end of the
exposure the frame was in hand on the node — the download time the later budgets
assume. It times the camera and the scope node, and nothing past them: the hop from
the node to the console is read at the console, as the time from the end of an exposure
to the last byte in hand there, which less the probe's figure is the time across the
link. A camera error ends the probe with that error. With no `[imaging]` table the
probe exits with `no [imaging] table in the config`, and it cannot be combined with
`--check-config` or `--probe-mount`.

On the stand-in camera the output is:

```text
imaging camera: synthetic imaging camera
serial: none
sensor: 64 x 48 px, 4.78 um pixels, 16 bits, RGGB
exposure: 1 to 60000 ms
gain: 0 to 300
offset: 0 to 100
binnings: 1, 2
cooler: yes
exposure 1: 64 x 48, 6144 bytes, in hand 1 ms after the end of the exposure
exposure 2: 64 x 48, 6144 bytes, in hand 0 ms after the end of the exposure
exposure 3: 64 x 48, 6144 bytes, in hand 0 ms after the end of the exposure
```

The stand-in's 0 or 1 ms is the timer's step: in real time tokio's timer rounds the
stand-in's wait up to the millisecond, so the sample does not copy the 0 ms a paused
clock measures.

## Accessories

An accessory is what is plugged into the node's computer besides its cameras and the
mount; the first kind is a box that runs dew heaters. Plugging it in is all there is to
do, and the config has no line for it. The node knows it by its USB name, which is the
name of its link in `/dev/serial/by-id`, and compares how that name begins with its own
table of models:

| The name begins with | Kind | Model |
|---|---|---|
| `usb-Pegasus_Astro_PPBMicro` | `dew_heaters` | Pegasus Pocket Powerbox Micro |

The node runs INDI's driver for the box, `indi_pegasus_ppba` of the package `indi-bin`
(INDI, LGPL-2.1-or-later), as its own child program and speaks with it over the program's
own input and output. There is no INDI server in between, no network port and nothing to
set up. The driver opens the box's serial port as the node's user, so that user needs the
group `dialout`, as it does for a `[mount]`. Its `HOME` is `/nonexistent`: it finds no
settings of an earlier run and keeps none. It ends with the box, when the box is let go or
the node ends.

By itself the driver tries every other serial port when the box does not answer, the
mount's too. So the node first has it turn that search off, then gives it the box's own
port, `/dev/serial/by-id/` and the USB name, and lets it connect only when it has taken
both.

The box is ready once the driver has read its sensors and the box has answered a whole
poll; the driver polls about once a second. Without the air sensor the reading has no
air. When something is wrong the box is not answering, with one of these problems:

| Problem | When | The driver |
|---|---|---|
| `the driver could not be started` | the program is there, but does not run | |
| `the driver said nothing` | it did not say within 5 s what it is | let go |
| `the driver did not turn its port search off` | it refused, or did not do it within 5 s | let go |
| `the driver did not take the port` | it refused, or did not do it within 5 s | let go |
| `the box did not answer` | the driver could not connect to it, or not within 15 s | let go |
| `the box has not answered yet` | connected for 25 s, and not read yet | kept: the first reading makes it ready |
| `the box has said nothing for 30 s` | no poll was answered for so long | kept: the next one makes it ready |
| `the driver let the box go` | it disconnected by itself | let go |
| `the driver has ended` | the program ended | |

A driver that is not on this computer is a state of its own, not a problem in words.

Two services of the scope link carry accessories (099), both behind the node's token.
`ScopeNodeAccessories` is the same for every kind:

- `ListAccessories` answers what is plugged in, each with its `id`, kind, model and
  state: unused, starting, ready, not answering (with the problem in words) or without
  its driver. Listing opens and starts nothing. The `id` is the node's own; nothing is to
  be read into it.
- `UseAccessory` starts the one with that `id`. One that is starting or ready is left as it
  is; one that does not answer, or had no driver, is let go and started anew.

`ScopeNodeDew` is for the kind `dew_heaters`: `GetDew` reads whether the box is on
automatic, the air at its sensor, and each socket's level and current; `SetDew` sets it to
automatic or gives levels to the sockets it names, and answers the reading once the box
itself shows the change.

The node decides nothing here. It starts an accessory only when told to, tries nothing
again by itself and keeps no file. When one is due is the console's business. Every call
first looks at what is plugged in. A name that is gone, or that leads to another device
than when it was started because the box was out for a moment, ends what ran it, and the
box is unused when it is listed again.

| Refusal | When |
|---|---|
| `NOT_FOUND` | nothing with that `id` is plugged in |
| `FAILED_PRECONDITION` | the accessory is not in use, has no driver here, or is no dew heater |
| `UNAVAILABLE` | the box is still being started, or does not answer; the message says which |
| `INVALID_ARGUMENT` | `SetDew` names no change, no socket, one the box does not have or one twice, or a level outside 0 to 100 % |
| `INTERNAL` | the box did not take the setting |
| `UNIMPLEMENTED` | the node was built before 099 |

### Setting the Powerbox's heat

Settings are made one at a time, in the order asked. Automatic is one request, `AUTO_DEW` on.
Levels are two: `AUTO_DEW` off, and then one `DEW_PWM` with both sockets, because the driver
refuses one socket alone although it sets it. A socket that was not named keeps the level the box
last reported. It is sent rounded up to a hundredth of a percent, because the box keeps 256 steps
and the driver cuts down to them: 50 % reads back as 49.80 %.

What the driver answers is not believed. It says `Ok` with the numbers it was sent, whatever the
box does, and has said `Alert` to levels that the box had taken. So a request is done at the first
poll after its answer at which the box itself reports what was asked, a level within 0.5 of it.
Each request has 10 s for that from when it was sent. After that the setting fails as `INTERNAL`:

| Message | When |
|---|---|
| `the box did not answer` | the driver did not answer, or the box answered no poll after that |
| `the box stayed by hand` | the polls did not show automatic on |
| `the box stayed on automatic` | the polls did not show it off; no level was sent |
| `the box did not take the levels` | the polls did not show the levels |
| `the driver has ended` | the driver ended, or the box was let go, before the setting was done |

When levels fail on a box that was on automatic, the node turns automatic on again, once, and
answers when the box shows that, or after 10 s more. So a setting is over within 30 s, and one that
fails does not leave the heaters without automatic. Only when the driver ends in the middle can the
box stay by hand: nothing is sent again when it is next used. An answer that comes too late still
belongs to its own request and counts for no later one.

### Adding an accessory

A model of a kind the node knows is one more line in its table, `models` in
`src/accessories/mod.rs`: how its serial name begins (plug it in and list
`/dev/serial/by-id`), its kind, its model's name, and `run`, which starts the one with that
name. `run` returns at once and gives an `Accessory`:

- `state` says how it is now, from what the task or program behind it last found;
- `dew` gives its `Dew`, the readings and settings of `src/accessories/dew.rs`, when it is a
  box of dew heaters;
- dropping it ends whatever ran it, also in the middle of a setting.

A serial device that INDI has a driver for is run with `driver` and `connect` of
`src/accessories/program.rs`, as `src/accessories/powerbox.rs` does: they start the driver
as the node's child and keep it off every other port.

A new kind brings its own word, a file beside `dew.rs` with what it reads and does, a
method like `dew` on `Accessory`, and a service of its own in the scope link's proto. The
list and the order stay as they are, and a console that does not know the kind leaves it
out. A device without a serial port needs a second source of names: `Accessories::new` takes
any function that gives names, each with a number that is new at every plug-in.

`src/accessories/synthetic.rs` is the simulated box, which can fail in each way a real one
does, and `tests/accessories.rs` has a node with a second model in its table.

## The health service

The node answers the scope link's `ScopeNodeHealth` service (071) with its node
health: its uptime and, read when asked, together and each part within 2 s:

- the firmware's throttled bits, from `vcgencmd get_throttled` (the node's user is
  in the `video` group, § Config and systemd), and the same bits as first read when
  that reading came within a minute of the computer's boot (`CLOCK_BOOTTIME`);
- the temperature, from `/sys/class/thermal/thermal_zone0/temp`;
- whether the kernel's clock is synchronised, from
  `timedatectl show --property=NTPSynchronized --value`;
- the free space of the filesystem holding `[imaging] save_dir`, or `/` without one;
- the INDI servers the config names (`adapter = "indi"` and an `[imaging]` table on
  INDI), all asked at once for the `CONNECTION` property of each device the config
  names on them: whether each server answered, and how many of those devices did;
- a Geekworm X1208 UPS board's power-loss line, from `pinctrl get 6` (`hi` while
  its charger has power), and its fuel gauge's charge, from
  `i2cget -y 1 0x36 0x04 w`; the node's user needs the `gpio` and `i2c` groups.

The node runs each program as its own process and links none of them: `vcgencmd`
and `pinctrl` are the Raspberry Pi's utilities (BSD-3-Clause), `timedatectl` is
systemd's (LGPL-2.1-or-later), and `i2cget` is i2c-tools' (GPL-2.0-or-later).

A part the node cannot read is left out of the answer, and the console's status
leaves its row out. A node built before 071 answers `UNIMPLEMENTED`, and the
console's status shows the scope node as connected with none of these rows.
