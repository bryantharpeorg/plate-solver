# Scope node manual: a Raspberry Pi at the telescope

The scope node is the `scope-node` program on a small Linux computer that rides on the
telescope. It does four jobs:

- **Finder camera:** captures frames from the finder camera and finds the stars in them.
- **Mount:** drives the mount's two axes over a USB serial cable, and stops them if the
  console goes quiet.
- **Imaging camera:** runs the imaging camera through a local INDI server and relays its frames
  to the console.
- **Accessories:** runs what else is plugged in. So far that is the box of the dew heaters.

This manual takes a Raspberry Pi from a blank card to a running, paired node. The full
reference for every setting and log line is
[`crates/scope-node/README.md`](../../crates/scope-node/README.md).

> **Before you start:** read [safety and security](../safety-and-security.md). Stopping the
> `scope-node` service stops a moving mount first, but a crash or a power cut to the Raspberry Pi does
> not.

## What you need

- **A Raspberry Pi with a 64-bit OS.** The node is proven on a Pi 3 Model B+ running 64-bit
  Raspberry Pi OS Lite (Debian 13, trixie), and on a Pi 5. See
  [known-good configurations](../hardware.md).
- **A good 5 V supply and cable.** A weak micro-USB cable undervolts a Pi 3B+. Check with
  `vcgencmd get_throttled`, where `throttled=0x0` is good.
- **A finder camera:** a CSI camera module that `rpicam-hello --list-cameras` lists, or a mono
  INDI camera such as ZWO's ASI120MM Mini. Its field, through your lens or guide scope, must be
  inside one of your pattern databases' ranges (10–30° for the default database).
- **For the mount:** a USB serial adapter for your mount's hand-control jack. On a Sky-Watcher
  GoTo Dobsonian this is the 6-pin RJ-12 jack, not the RJ-45 "Az Motor" jack.
- **For the imaging camera:** INDI and the camera's driver, and the camera's own 12 V supply if
  it is cooled.
- **For the dew heaters:** a Pegasus Astro Pocket Powerbox Micro, with 12 V for it and a free USB
  port.
- **On a separate build computer:** Rust 1.96 or later and `protoc`.

You can start with none of the hardware: the node has a simulated finder camera and a
simulated imaging camera.

## 1. Prepare the Raspberry Pi

1. Flash 64-bit Raspberry Pi OS Lite. Turn on SSH, and set a user and an SSH key in the imager.
2. Boot the Raspberry Pi, log in over SSH and update it:

   ```sh
   sudo apt update && sudo apt full-upgrade
   ```

3. Install the camera tools for a CSI finder camera:

   ```sh
   sudo apt install rpicam-apps   # or rpicam-apps-lite
   rpicam-hello --list-cameras -v
   ```

   The second command must list your camera and its modes.

4. **For an imaging camera or an INDI finder camera**, install INDI and the driver:
   - Enable the `contrib` and `non-free` components in the apt sources: `indi-asi` is in
     contrib and `libasi` in non-free.
   - Install the packages **before you plug the camera in**:

     ```sh
     sudo apt install indi-bin indi-asi libasi
     ```

   - `libasi` installs a udev rule that raises the USB buffer limit when a ZWO camera is
     plugged in. Linux's 16 MB default is smaller than one full 16-bit frame. Check it with
     `cat /sys/module/usbcore/parameters/usbfs_memory_mb`. It should read 64 or more once the
     camera is in.
   - Tested: INDI 1.9.9 and indi-asi 2.2 on the Raspberry Pi, and libasi 1.27 on a bench.

5. **For an accessory**, such as the dew heaters' box, install INDI's drivers. If you have just
   installed them for an INDI camera, they are there:

   ```sh
   sudo apt install indi-bin
   ```

   An accessory needs the package `indi-bin`, and the node's user the group `dialout`, which the
   unit in step 4 already gives it. It needs nothing else: no service, no port and no line in the
   config. The node knows it by its USB name and runs its driver itself.

## 2. Build the binary

Build on another computer and copy the result over. The binary is fully static, so it runs on
any 64-bit Pi OS with no Rust installed. CI does not build this target yet, so build it
yourself.

```sh
sudo apt install protobuf-compiler        # protoc, for the scope-link protocol
rustup target add aarch64-unknown-linux-musl
CARGO_TARGET_AARCH64_UNKNOWN_LINUX_MUSL_LINKER=rust-lld \
  cargo build --release --locked -p scope-node --target aarch64-unknown-linux-musl
file target/aarch64-unknown-linux-musl/release/scope-node   # "statically linked"
```

`rust-lld` comes with Rust, so no C cross-compiler is needed for the node.
[`crates/scope-node/README.md`](../../crates/scope-node/README.md#static-build-from-wsl) shows
the same build linked with `aarch64-linux-musl-gcc`, which also works.

Copy the binary to the Raspberry Pi and install it:

```sh
scp target/aarch64-unknown-linux-musl/release/scope-node <pi>:/tmp/
ssh <pi> sudo install -m 0755 /tmp/scope-node /usr/local/bin/scope-node
ssh <pi> scope-node --help
```

## 3. Create the user and the config

```sh
sudo useradd --system --no-create-home --groups video,dialout scope-node
sudo install -d -o scope-node -g scope-node -m 0700 /etc/scope-node
sudo install -d -o scope-node -g scope-node -m 0750 /var/lib/scope-node/frames
```

The groups grant access as follows:

- `video`: the CSI camera.
- `dialout`: the mount's serial adapter, and an accessory such as the dew heaters' box.

The node reaches the imaging camera only through `indiserver`. The INDI unit below adds
`plugdev`, and `libasi`'s udev rule already opens ZWO cameras to all users.

**Write `/etc/scope-node/config.toml`.** Start with the simulated camera, so you can test the
link before any hardware:

```toml
listen = "0.0.0.0:50051"     # "127.0.0.1:50051" if the console runs on this Pi
token = "<a long random token, e.g. from: openssl rand -hex 32>"
adapter = "simulated"        # then "rpicam" for a CSI finder camera, or "indi"
mode = "auto"                # for an OV5647, use "1296x972"
exposure_ms = "auto"
gain = "auto"

# Add when the mount is cabled:
# [mount]
# device = "/dev/serial/by-id/usb-<maker>_<serial>-if00-port0"

# Add when the imaging camera and indiserver are running:
# [imaging]
# adapter = "indi"           # or "simulated" (then leave device unset)
# device = "<INDI device name, e.g. ZWO CCD ASI071MC Pro>"  # optional: first camera found
# save_dir = "/var/lib/scope-node/frames"                    # optional: keep a copy here
```

**For an INDI finder camera**, set `adapter = "indi"` and name the device in an `[indi]`
table:

```toml
adapter = "indi"
exposure_ms = 1000
gain = 30

[indi]
address = "127.0.0.1:7624"
device = "ZWO CCD ASI120MM Mini"
```

The finder camera and the imaging camera can share one INDI server. Then both tables must name
their device, and the two names must differ. Run `indi_getprop -p 7624` to read the names the
server gives. The crate reference's
[finder camera over INDI](../../crates/scope-node/README.md#the-finder-camera-over-indi) section
has the rest.

Protect it, because it holds the token:

```sh
sudo chown scope-node:scope-node /etc/scope-node/config.toml
sudo chmod 0600 /etc/scope-node/config.toml
sudo -u scope-node scope-node --check-config
```

`--check-config` prints every setting with the token shown as `****`, then exits. The config is
strict: an unknown key or a bad value is an error that names the key.

Some things to know about the settings:

- **Exposure, gain and detection are start values only.** When the console pairs, it sends
  its own camera settings and they replace these. They are automatic until you fix them, over
  the API or with an AI assistant ([console manual](console.md#pair-a-scope-node)).
- **`mode = "auto"` takes the camera's first listed mode.** On an OV5647 that is 640 × 480:
  nearly the full field, but at a quarter of the resolution. Name `1296x972` instead, the mode
  every field night has used.
- **Auto exposure stops at 200 ms**, which is too short at night. Give a fixed exposure, in the
  console too.
- **Use the `/dev/serial/by-id/…` path for the mount**, not `/dev/ttyUSB0`, which can change
  between boots. Find it with `ls -l /dev/serial/by-id/`.

## 4. Run it as a service

**Write `/etc/systemd/system/scope-node.service`:**

```ini
[Unit]
Description=Scope node
After=network.target indiserver.service

[Service]
Type=simple
User=scope-node
Group=scope-node
SupplementaryGroups=video dialout
ExecStart=/usr/local/bin/scope-node --config /etc/scope-node/config.toml
Restart=always
RestartSec=1
TimeoutStopSec=10
UMask=0077

[Install]
WantedBy=multi-user.target
```

On `systemctl stop` or `restart`, a reboot or shutdown, the node stops the mount before it
exits. It waits up to 8 s for the mount to confirm, and `TimeoutStopSec=10` gives it that long
plus 2 s before systemd kills it. Without the line, systemd waits 90 s.

**For an imaging camera or an INDI finder camera, also write
`/etc/systemd/system/indiserver.service`:**

```ini
[Unit]
Description=INDI server for the imaging camera
After=network.target

[Service]
User=scope-node
Group=scope-node
SupplementaryGroups=video plugdev
ExecStart=/usr/bin/indiserver -p 7624 indi_asi_ccd
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
```

**Optionally, restart INDI when a ZWO camera is plugged in.** The ZWO driver finds cameras only
when it starts, so a camera plugged in later is invisible. This rule restarts INDI on plug-in:

```sh
echo 'ACTION=="add", SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="03c3", RUN+="/usr/bin/systemctl --no-block restart indiserver.service"' \
  | sudo tee /etc/udev/rules.d/99-asi-indiserver-restart.rules
sudo udevadm control --reload
```

With two ZWO cameras on one Raspberry Pi, plugging one in also drops the other. The node treats that as a
lost connection, reconnects and retries the exposure once.

**Start the services:**

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now indiserver scope-node   # leave out indiserver if unused
journalctl -u scope-node -f
```

A healthy node is silent: it logs only problems and mount events. Errors appear as
`scope-node: <error>`. If you change the config, restart the node with
`sudo systemctl restart scope-node`. Its last line before the restart says how the mount's
stop ended, for example `scope-node: SIGTERM: the mount confirmed the stop`.

INDI has no authentication, so keep port 7624 off untrusted networks. See
[network exposure](../safety-and-security.md#network-exposure).

## 5. Check each part, in this order

1. **The link.** With `adapter = "simulated"`, pair the console (step 6). On the page's **Start**,
   **Telescope computer** should read "Ready", and **Finder camera** a number of stars. The page
   then finds no match: the node's simulated stars are random and never solve.
2. **The finder camera.**
   - Set `adapter = "rpicam"` and `mode = "1296x972"` (or your camera's mode), restart, and
     watch the log.
   - `camera capture failed:` lines mean the camera isn't working.
   - For an INDI finder camera, set `adapter = "indi"` and check
     `systemctl is-active indiserver` first.
   - If the camera is missing altogether, the node exits at start and systemd restarts it in a
     loop. Until it starts, the mount and imaging camera are down too.
3. **The mount.** With the mount at rest, stop the service first, so that only one program
   opens the serial device. Then run a read-only probe:

   ```sh
   sudo systemctl stop scope-node
   sudo -u scope-node scope-node --probe-mount /dev/serial/by-id/usb-<maker>_<serial>-if00-port0
   ```

   - The probe sends read-only commands and prints the board version and baud. For one axis it
     also prints the counts per revolution, timer frequency, high-speed ratio,
     auxiliary-encoder support and position.
   - Add the `[mount]` table, start the service again, and look for one `mount connected: …`
     line.
   - The node starts even with the mount off, and connects when it is switched on.
4. **The imaging camera.** Connect the camera's 12 V first, then its USB. Check
   `systemctl is-active indiserver`, then run:

   ```sh
   sudo -u scope-node scope-node --probe-camera --probe-exposure-ms 1000
   ```

   - It prints the camera's description and takes three exposures, each with the time from
     the end of the exposure to the frame in hand.
   - To test with no camera, stop `indiserver.service`, leave `device` unset, and run INDI's
     simulator instead: `indiserver -p 7624 indi_simulator_ccd`.
   - Restart the node after adding or changing `[imaging]`.
5. **Stop.** On the first night, after the first sync, start a slow move and press **Stop**. The
   mount must halt. Use a short GoTo, or MCP's `move_axis`. See
   [first night](first-night.md#the-mount), step 7.

### The dew heaters' box

Give the box its 12 V and plug it into one of the Raspberry Pi's own USB ports. The node's
computer may lose the other port on the same USB controller with it
([limits](../hardware.md#limits-of-the-pi-5-rig)), so keep a Wi-Fi adapter you need off that one:
`lsusb -t` shows which ports go together.

**If it is not found**, look at these in turn:

1. **The lamp on the box.** Steady red means that it has power. Dark means that it has none, or
   that the lamp was switched off by software. Flashing twice a second means too high a voltage,
   and the box has shut its outputs down. Without 12 V the box is not on the USB at all.
2. **Its USB name.**

   ```sh
   ls -l /dev/serial/by-id/
   ```

   One name must begin with `usb-Pegasus_Astro_PPBMicro`. If none does, it is the 12 V, the cable
   or the port. If other USB devices are missing too, restart the Raspberry Pi.
3. **Its driver.** `command -v indi_pegasus_ppba` must print a path. If it prints nothing, install
   `indi-bin`.
4. **The group.** `systemctl show scope-node -p SupplementaryGroups` must print
   `SupplementaryGroups=video dialout`.
5. **Another program on its port.** The driver opens the port for itself alone, so take
   `indi_pegasus_ppba` out of an `indiserver` that runs it.

What the node says of a box it found but cannot read is in the crate reference, under
[accessories](../../crates/scope-node/README.md#accessories).

## 6. Pair the console

Open the console's page. The first time, **Start** asks "Where is the telescope's computer?":

1. **Address**: the Raspberry Pi's, such as `192.168.1.20`.
2. **Code**: the `token` from `/etc/scope-node/config.toml`.
3. Press **Connect**.

If one of them changes later, the page has **Its address or code has changed** under **Telescope
computer**, behind the dots at its top right, for as long as the node doesn't answer. The console
stores the token write-only, with mode `0600`, and never shows it again.

On the [Pi 5 rig](../architecture.md#the-raspberry-pi-5-rig), the console runs on the same Raspberry Pi:
give the node `listen = "127.0.0.1:50051"` and pair it as `127.0.0.1:50051`.

## Known quirks

- **Fresh exposure range.** The first `--probe-camera` after INDI starts can print an exposure
  range of `0 to 3600000 ms` rather than the camera's real range. The node's INDI client misses
  ranges sent in property updates.
- **Cooler power with no 12 V.** A ZWO camera's reported cooler power still climbs when the
  camera has no 12 V. Only the sensor temperature shows whether the cooler works.
- **Cooler after shutdown.** The node never turns the cooler off by itself, so the camera
  keeps its last setting when the console or the node goes away.
- **Saved frames.** Copies in `save_dir` are never deleted. On a microSD card, leave
  `save_dir` off or watch the free space.
- **No version flag.** The binary has no `--version`. Keep track of which commit you built.

## Not in this repository yet

- An install script or package. The steps above are the manual equivalent.
- An aarch64 build in CI.
