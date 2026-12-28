# Known-good configurations

This page lists the hardware plate-solver has actually run on, what each part was shown to do,
and where it falls short. Status words are strict:

- **Field-proven**: recorded working at the telescope under the sky.
- **Bench-proven**: recorded working on real hardware indoors.
- **Simulated**: covered by the simulator and the test suite only.
- **Planned**: chosen but not yet run.

To buy parts for a build, start from the [parts lists](parts-list.md).

## At a glance

| Configuration | Status | Use it for |
|---|---|---|
| [Budget rig: Raspberry Pi 3B+ and an Arducam OV5647](#budget-rig-raspberry-pi-3b-and-arducam-ov5647) | Supported. The finder, push-to and mount link are field-proven; the imaging camera is bench-proven, with limits. | Finder, push-to, GoTo and Track. Imaging works, but slowly. |
| [Raspberry Pi 5 rig](#raspberry-pi-5-rig) | Supported. The finder camera, GoTo, Track, imaging focus, imaging solves and live stacks are field-proven since 26 November, and whole imaging runs since 7 December. The imaging plan has not run at the telescope yet. | Everything, with the console on the telescope and full frames kept local. |
| [No hardware: `finder --simulate`](guide/quick-start.md#2-the-whole-system-simulated) | Simulated. Runs in CI on every pull request. | Trying the console, development, testing. |

## Budget rig: Raspberry Pi 3B+ and Arducam OV5647

This is the configuration every field night up to 20 November used. It is supported: the
finder and push-to are field-proven on it, the mount link and its moves are field-proven, and
Track has been used in the field. No field GoTo is on record on this rig; the
[Pi 5 rig](#raspberry-pi-5-rig) has them. The
[first-light report](field/2026-11-13-first-light.md) records the first three nights, and the
[20 November report](field/2026-11-20-driveway-track.md) the first Track. The imaging camera
works on it too, but USB 2 and the Pi 3B+'s Wi-Fi make full-size imaging frames slow. See
[limits](#limits-of-the-budget-rig).

| Part | What was used | How it connects | Configured by | Status |
|---|---|---|---|---|
| Scope node | Raspberry Pi 3 Model B+, 64-bit Debian 13 (trixie) / Raspberry Pi OS Lite | Rides on the telescope; micro-USB power | the `scope-node` static aarch64 binary | Field-proven |
| Finder camera | Arducam B0032 (OmniVision OV5647), CS mount | CSI ribbon; `rpicam-vid` | `adapter = "rpicam"`, `mode = "1296x972"` | Field-proven |
| Finder lens | Arducam 16 mm f/1.4 C-mount, on a C-to-CS ring | — | — | Field-proven: measured 13.0° × 9.75°, 36″ per pixel |
| Mount | Sky-Watcher 400P (16-inch) collapsible GoTo Dobsonian, motor firmware 2.09 | USB serial adapter (Prolific chip) into the motor box's 6-pin RJ-12 hand-control jack. No hand controller. | `[mount] device = "/dev/serial/by-id/…"` | Connect and 1° moves field-proven; Track used in the field; no GoTo recorded on this rig |
| Mount power | 12 V 5 A lithium power pack | The mount's 12 V input | — | Used in the field |
| Imaging camera | ZWO ASI071MC Pro (4944 × 3284, colour RGGB, cooled) | USB into the Raspberry Pi (USB 2 on a 3B+). The cooler needs its own 12 V. | `[imaging] adapter = "indi"`, with `indiserver` + `indi_asi_ccd` | The node's probe passed on the Raspberry Pi; the camera's other checks passed on a desktop bench; see limits |
| Console | `finder` on a Windows-on-ARM laptop under WSL2 | Wi-Fi to the scope node | `finder` flags | Field-proven |
| Pattern database | cedar's default database (10–30° fields), shipped in `reference-solutions/` | — | `--db` (the default) | Field-proven with the 13° finder field |
| Imaging solver | ASTAP's `astap_cli` with its D50 star database | Run by the console | `--astap`, `--astap-db-name d50`, and `--astap-db /opt/astap` for the Ubuntu packages | Tested on recorded ASTAP output; no field solve on this rig (field-proven on the Pi 5 rig) |

The stock lens that comes with the OV5647 board (about 3.9 mm) is **not** supported. Its field,
about 50° × 38°, is far outside the default database's 10–30°.

### What it has been shown to do

- **Finder solving, city sky.** At gain 8 and f/1.4, 1 s exposures solved 6 of 6 frames with
  14–20 matched stars. 0.5 s solved 5 of 6, and 12 of 12 with the detection threshold lowered
  from 8σ to 6σ. 0.25 s solves at most 2 of 6, at any threshold.
- **Finder solving, dark site.** 3 s exposures at gain 16 solved every frame. 1 s frames failed
  there: the sky background was so low that the noise estimate collapsed.
- **Star detection on the Raspberry Pi.** Detection takes about 3% of each update at a 1 s exposure. The
  exposure is the other 97%.
- **Mount.** The node read the board and drove both axes. Eight test moves of up to 1°, slow
  and fast, on both axes, each stopped by itself within 26 encoder counts of its target, about
  17″ ([the moves](field/2026-11-13-first-light.md#what-worked)).
- **Finder solve rate.** On 20 November, 500 ms exposures solved about two a second, as fast
  as the exposures came.
- **Tracking.** On 20 November, Track ran for about 13 minutes, and the console's tracking error
  read 14–24″ RMS throughout ([the report](field/2026-11-20-driveway-track.md)).
- **Imaging camera.** On the Raspberry Pi, the node's camera probe described the camera and received full
  frames through INDI, three of three, twice. Exposure, darks, cooling (with 12 V), colour order
  and the probe also passed on a desktop bench, through the same INDI driver.

### Limits of the budget rig

| Limit | Effect | What helps |
|---|---|---|
| **The OV5647's binned mode caps exposure at about 3 s** | Enough for the finder, but there's no headroom at a dark site. | Use 1 s in town and 3 s at gain 16 at a dark site. Lower `sigma` to 6 for short exposures. |
| **The node's default camera mode is 640 × 480** | Nearly the full field, but at a quarter of the resolution. | Set `mode = "1296x972"`, the mode every field night has used. |
| **Auto exposure stops at 200 ms** | Too short at night. | [Fix exposure and gain in the console](guide/console.md#pair-a-scope-node). It applies them every time it connects. |
| **USB 2 for the imaging camera** | A full ASI071 frame is about 31 MiB and takes about 3.5 s to reach the node after the exposure ends. | Bin 2 × 2 (a quarter of the data), or use a region of interest. |
| **Every imaging frame is relayed whole over Wi-Fi** | Each full frame also has to cross the Pi 3B+'s Wi-Fi to the console. | Bin, or pace the relay with the forwarding limit, `forward_kib_per_s` over the API or MCP. `save_at_node` there keeps a copy at the node, but still relays. |
| **Saving at the node writes to the microSD card** | Each save adds time and wears the card. | Leave `save_at_node` off on this rig, as it is by default. |
| **Power** | A weak micro-USB cable undervolts the Raspberry Pi. Plugging the ASI071 into the Raspberry Pi caused a short undervoltage. | Use a good 5 V supply and cable. Connect the camera's 12 V before its USB. |
| **microSD cards** | One card's controller failed. Power at the telescope is the suspected cause. | Keep a spare, flashed card. The Pi 5 rig boots from an SSD instead. |
| **On-board Wi-Fi range** | From a driveway the Pi 3B+ could not reach a house network that a phone beside it could ([20 November](field/2026-11-20-driveway-track.md#problems-found-and-what-has-happened-since)). | Use a phone hotspot, or a closer access point. A link drop stops the mount after one second, by design. |
| **No stacking on the node** | By design ([ADR-0002](adr/0002-imaging-cameras-through-indi-frames-relayed-console-stacks.md)): the Pi 3B+ has under 1 GB of memory. | Stacking runs on the console. |

The imaging camera on this rig is best kept to binned frames and modest sub counts. Full-frame
runs work, but each sub waits on USB 2 and then on the Wi-Fi relay.

## Raspberry Pi 5 rig

This rig replaces the Pi 3B+ and puts the console on the telescope as well. It went to the
telescope for the first time on 26 November 2026, and this page records its nights up to
19 December.
The [architecture page](architecture.md#the-raspberry-pi-5-rig) shows how the pieces fit.

| Part | What was used | How it connects | Configured by | Status |
|---|---|---|---|---|
| Computer | Raspberry Pi 5, 8 GB, with the official active cooler | Rides on the telescope | the `scope-node` and `finder` aarch64 binaries | Field-proven |
| Power and storage | Geekworm X1208: a UPS board with one 21700 cell and an M.2 NVMe slot. The Raspberry Pi boots from an NVMe SSD. | USB-C power into the X1208, not the Raspberry Pi. On 26 November the SSD sat in a USB enclosure; since 29 November it is in the X1208's slot. | — | Field-proven, with the SSD on USB and then in the M.2 slot |
| Finder camera | ZWO ASI120MM Mini (mono, 1280 × 960, USB 2) | USB into the Raspberry Pi; INDI's `indi_asi_ccd` | `adapter = "indi"`, `[indi] device = "ZWO CCD ASI120MM Mini"` | Field-proven |
| Finder optic | SVBONY SV165, a 40 mm f/4 guide scope, in the telescope's finder shoe. Since 7 December, a 0.5× reducer in front of the camera. | The camera at the guide scope's focus | — | Field-proven: measured 1.62° wide, 4.55″ per pixel; with the reducer 2.61° wide, 7.34″ per pixel |
| Pattern databases | A 1.6–1.85° database built from Tycho, and a 2.6–3.8° one for the reducer, beside cedar's default 10–30° | — | `--db` once for each; the console uses the one that fits | Field-proven with the 1.62° and the 2.61° field |
| Mount | The same 400P and USB serial adapter as the budget rig | As above | As above | GoTo and Track field-proven |
| Imaging camera | The same ZWO ASI071MC Pro | USB into one of the Raspberry Pi's USB 3 ports | `[imaging] adapter = "indi"`, on the same `indiserver` | Field-proven: focused, solved, live-stacked and taken through whole imaging runs; cooled to −10 °C on 19 December |
| Imaging solver | ASTAP's `astap_cli` with its D50 star database, on the Raspberry Pi | Run by the console | `--astap`, `--astap-db-name d50`, `--astap-db`, `--focal-length-mm 1800` | Field-proven |
| Console | `finder` on the Raspberry Pi, beside the node | A laptop over an SSH tunnel; with `--listen 0.0.0.0:8080`, a paired phone over the network | `finder` flags | Field-proven over the SSH tunnel, and from a paired phone since 29 November |
| Wi-Fi | The Raspberry Pi's own, and a TP-Link Archer T3U Plus USB adapter | USB adapter in a USB 2 port | — | The Raspberry Pi's own held through the six hours logged on 26 November, before the metal case. Linux's own driver (`rtw88`) runs the adapter, which has carried the traffic since 29 November with the Raspberry Pi's own Wi-Fi as the backup. |
| Case | Geekworm X1207-C1 metal case | — | — | Fitted on 29 November. Its effect on the Raspberry Pi's own Wi-Fi at the telescope is not measured yet. |
| 12 V power | A 538 Wh portable power station on the telescope's base | 12 V to the mount and the imaging camera's cooler | — | Used on 19 December: 94% as the first run began, 46% the next morning. Its 12 V output switched itself off once that morning. |
| Dew heaters | Pegasus Astro Pocket Powerbox Micro, a box with an air sensor. On its socket A a Kendrick 2029-L ring for the secondary mirror, on B an AstroZap AZ-701 strap for the finder camera. | The box by USB, and to 12 V | Nothing to set. The node knows the box by its USB name and runs INDI's `indi_pegasus_ppba` for it. | Bench-proven: tried on one of the Raspberry Pi's own USB ports, without a hub, on a bench on 25 December 2026, and not yet at the telescope |

### What it has been shown to do

**On 26 November 2026, the first night:**

- **Finder solving.** At 3 s and gain 80, frames solved with 65–75 stars detected. Later in the
  night 1 to 1.5 s solved most fields. Crowded fields, and M42 near the centre, gave
  `no_match`: the node's detection dropped the brightest, saturated stars. Spec 052 since keeps
  them.
- **GoTo.** M45 finished 35″ from the target after one correction, and M42 39″. A GoTo after
  the second sync landed 5° off; spec 053 since changed how the second sync fits the base tilt
  and which solves become syncs.
- **Tracking.** Track held M45 to about 10″ RMS.
- **Imaging focus.** The focus aid refused the first, far-out stars, so the focuser was turned
  by eye first. From there the aid read down to a best of 4.6″, about 8.4 px.
- **Imaging solves.** ASTAP solved the ASI071's frames on the Raspberry Pi at 0.5475″ per pixel.
- **Live stacks of M42.** Four, with Track holding throughout: 24 and 21 subs of 5 s, then 201
  of 5 s, then 202 of 0.5 s for the bright core.
- **Darks** at 0.5 s and 5 s, 20 frames each.
- **Power.** The Raspberry Pi logs one under-voltage early in most boots, even with nothing plugged in.
  None followed it that night.
- **Storage.** Since 29 November the Raspberry Pi boots from the SSD in the X1208's M.2 slot.
- **Imaging runs.** Neither finished. Both ended when they went on from the focus pause without
  focusing, because the pause left the camera cropped.

**Since then:**

- **29 November.**
  - With saturated stars kept, the finder camera solved every frame at M42: 64 of 64 at 1 s
    and 53 of 53 at 1.5 s.
  - GoTo finished 51″ from Saturn, chosen by name, and 54″ from M42. Track held Saturn for ten
    minutes within about 7″.
  - Two pushes by hand, of about 26′ and 14′, were followed, and the telescope went back when
    it was told to, each time.
  - A stack asked for 20 subs stopped itself at 20. On M42, 157 of 157 five-second subs were
    stacked while the subs steered the tracking.
  - A phone was paired and showed the console.
  - Both imaging runs again ended at their focus check.
- **7 December.**
  - With the reducer, the finder camera solved every frame on the Pleiades: 70 of 70 at 1 s
    and 33 of 33 at 3 s.
  - After the finder camera was lined up with the imaging camera, four GoTos finished 58″,
    39″, 16″ and 11″ from their targets, each after one correction.
  - The first whole imaging runs. On M77, 20 of 20 five-second subs, ended by its count. On
    M42, which went on from the focus pause without focusing, 86 subs stacked and none dropped
    before it was stopped by hand.
  - With steering from the subs on, 170 of 171 subs stacked and the field wandered 2.4″ on the
    sensor (standard deviation). With it off, it wandered 4.3″ to 5.1″.
  - A coma corrector at the wrong spacing left too few sharp stars: ASTAP solved no imaging
    frame through it. With it off, the next frame solved.
- **15 December.**
  - An imaging run on M42 stacked for 2 h 20 min and ended on its own time limit, with 1,194
    of 1,194 five-second subs stacked and no hand at the telescope.
  - A second timed run, on Thor's Helmet (NGC 2359), ended itself with 1,087 of 1,242 subs
    stacked.
  - Subs of 25 s ran their full length: 6 of 7 stacked.
- **19 December.**
  - A crash test. With the mount moving, the scope node was ended with `kill -9`. The service
    restarted it in 1.1 s, and its watchdog stopped both axes 2.6 s after the kill.
  - The imaging camera, cooled to −10 °C behind a dual-band narrowband filter, stacked 12.5 s
    subs on five targets, among them 223 of 229 on the Pacman nebula and 412 of 441 on M42.
- **25 December, on a bench.** The dew heaters' box, read and set through INDI's driver.
  - The driver was started by a script, the way the scope node starts it. The node itself has run
    against a scripted driver only.
  - Both heaters got warm. At full heat the ring drew 0.7 A and the strap 0.2 A, at 13.1 V. The box
    measures in steps of 0.1 A, so the strap reads 0.0 A at 30% and less.
  - The room was dry and automatic kept both at 0%. That it heats when dew is near has not been
    seen yet.

### Limits of the Pi 5 rig

| Limit | Effect | What helps |
|---|---|---|
| **Track wobbles after a target crosses due south** | On 15 December Track went 30″ to 80″ off on all three targets that crossed, starting six to seven minutes after the crossing and never before it. | Start a target early, and change to another before it crosses. A fix was merged on 20 December. It is on the telescope's computer and has not been tried under the sky. |
| **The imaging plan has not run at the telescope** | Every run so far was started one at a time, from the page or over MCP. | Start each run yourself. |
| **A run leaves Track on when it ends** | The telescope goes on following the target. On 15 December, with nobody connected, it followed one down to the minimum altitude, where Track ended itself. | On the page, a photograph that goes on **Until it's low** says what comes after: with "Then it puts itself away." the telescope rests at the end. So it does after an imaging plan. After any other run, press **Stop the telescope**. |
| **The dark check can read sensor glow as light** | Its count of bright samples was measured on capped darks up to 12.5 s. Sensor glow in a longer dark can still be refused: it was not measured. | **Take them anyway**, with the telescope covered. |
| **A narrowband filter starves the focus check** | On 19 December the focus check paused for too few stars on four runs, and subs of 1 s did not plate-solve at all. | Use longer subs. **Photograph anyway** when the finder camera shows plenty of stars. |
| **Short subs fall behind** | At 0.5 s, 175 of 382 subs were dropped as `behind`. | Use subs of a few seconds, or accept the drops. |
| **The finder camera's field is narrow** | At 1.62° × 1.21° without the reducer, the imaging camera's centre leaves the finder camera's frame once the two cameras point about 0.6–0.8° apart. | Line the finder camera up with the imaging camera: on the page, the dots, **Finder camera**, **Line up the finder**. The reducer widens the field to 2.61°. |
| **The dew heaters' box can take USB ports down** | Connecting the dew heaters' box once cost the Raspberry Pi 5 two of its USB ports until it was restarted: its USB controller stopped, with everything on it. That was one of 66 connections on the bench, and why is not known. | Restart the Raspberry Pi. Keep the Wi-Fi adapter off the box's USB controller: `lsusb -t` shows which ports share one. |
| **The X1208 keeps power on after a shutdown** | Its cell keeps the halted Pi and the M.2 slot powered. | Before you touch the ribbon or the drive, unplug the charger **and** take out the cell ([parts lists](parts-list.md#imaging)). |

**Not built yet:**

- A power-loss service that presses Stop and then shuts the Raspberry Pi down.
- Install and deploy tooling for the Raspberry Pi in this repository.

## What should work beyond these parts

These are reasoned from the code, not tested.

**Mounts**

- **Should work:** other Sky-Watcher alt-az GoTo mounts on the same motor-controller
  protocol, such as other collapsible and SynScan GoTo Dobsonians.
  - The node tries both 9600 and 115200 baud.
  - It reads each axis's counts per revolution, timer and high-speed ratio from the board, so nothing
    is fixed to the 400P.
  - It warns about firmware older than 3.39, whose slow rates may not be smooth.
    Firmware 2.09 draws a note instead:
    2.09 is the newest firmware Sky-Watcher lists for Skyliner GoTo Dobsonian boards.
- **Not supported:**
  - equatorial mounts, because the pointing model is alt-az;
  - the mount's own Wi-Fi, because the node opens serial devices only;
  - any "go to RA/Dec" mount interface, by design.
- **Cable warning:** a Sky-Watcher Dob's motor box takes a 6-pin RJ-12 hand-control plug. An
  RJ-45 "EQDIR" cable made for equatorial mounts does not fit. Never plug it into the RJ-45 jack
  marked "Az Motor".

**Imaging cameras**

- **Should work:**
  - other ZWO cameras on `indi_asi_ccd`;
  - any INDI camera driver that delivers FITS. The node reads gain, offset, binning, exposure
    range and cooler from the camera at run time, and nothing is keyed to a model.
- **Mono cameras** have run only against INDI's CCD simulator.
- **A camera driver that sends anything other than FITS** is refused.

**Finder cameras**

- **Should work:**
  - other libcamera CSI sensors with YUV420 modes, whose field with your lens is inside your
    pattern database's range;
  - other mono INDI cameras, through `adapter = "indi"`. The node reads the sensor size,
    exposure range and gain from the camera.
- **A colour INDI camera** as the finder is refused.
- **For a narrower field** (a longer lens, or a guide scope), build a matching database with
  `database-generation` (see [the solver](solver.md#build-a-pattern-database)), and give the
  console `--db` once for each database.

**Computers**

- **Scope node:** proven on a Pi 3B+ and a Pi 5 (64-bit OS). It needs `rpicam-apps` for a CSI
  finder and an INDI server for INDI cameras. A CSI finder camera on a Pi 5 is covered by
  tests on a recorded Pi 5 capture (spec 046), but has not been used at the telescope.
- **Console:** proven on Linux under WSL2 and on a Pi 5, and CI runs it on x86-64 Linux.
