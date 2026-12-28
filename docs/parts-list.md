# Parts lists

There are two builds: a budget build for GoTo and tracking, and an imaging build. Each list says
what to buy and what has been proven, and shows how the parts go together.
[Known-good configurations](hardware.md) has the evidence behind each status, and the limits.

| Build | For | Status | Parts, about |
|---|---|---|---|
| [Budget: GoTo and tracking](#budget-goto-and-tracking) | The live finder, push-to, GoTo and Track, for visual observing | Proven at the telescope, except GoTo: no GoTo on record on this rig | $255–320 |
| [Imaging](#imaging) | Everything above, plus an imaging camera: focus aid, darks and flats, a live stack and one-button imaging runs. The console runs on the telescope. | Built, and at the telescope since 26 November 2026, with whole imaging runs since 7 December. | $1,770–2,060, about half of it the imaging camera |

**Prices** are rough US retail prices checked on 2026-11-21 (the guide scope's on 2026-11-29),
rounded. Several came from search listings rather than a store page, and Raspberry Pi and SSD
prices were moving, so check before you buy. The totals leave out the telescope, a laptop or
phone, and anything marked "not counted" or "not priced".

## What either build needs

- **A Sky-Watcher alt-az GoTo mount** whose motor board speaks Sky-Watcher's motor-controller
  protocol. A 400P (16-inch) collapsible GoTo Dobsonian is the one tested. Other SynScan GoTo
  Dobsonians should work ([why](hardware.md#what-should-work-beyond-these-parts)). Equatorial
  mounts are not supported yet: the pointing model is alt-az.
- **A browser** on a phone or laptop, for the page.
- **The software**, all free:
  - this repository;
  - Raspberry Pi OS Lite (64-bit) with `rpicam-apps`;
  - for imaging, INDI (`indi-bin`, `indi-asi`) and ASTAP's `astap_cli` with its D50 star
    database.
- **Optionally, an MCP client** such as Claude Code, to steer by asking (see the
  [README](../README.md#use-it-with-an-ai-assistant)).

## Budget: GoTo and tracking

This is the rig every field night up to 20 November used, without the imaging camera. A
Raspberry Pi on the telescope runs the finder camera and the mount. The console runs on a
laptop beside it.

| Part | What to buy | About | Notes |
|---|---|---|---|
| Scope node | Raspberry Pi 3 Model B+ | $45 | Rides on the telescope. A Pi 5 also reads this camera (spec 046), though not yet at the telescope. |
| Pi power | A 5 V 2.5 A micro-USB supply, or a power bank and a short, thick cable | $10 | A weak cable undervolts the Raspberry Pi. |
| Storage | SanDisk Max Endurance microSD, 64 GB | $45–60 | One card has failed at the telescope. Keep a flashed spare (not counted). |
| Finder camera | Arducam B0032 (OmniVision OV5647, CS mount) | $25–30 | Set its stock lens aside: its field, about 50°, is too wide for the default database. |
| Finder lens | Arducam 16 mm f/1.4 C-mount lens, with its C-to-CS ring | $65–110 | 13.0° × 9.75° on this camera, measured. That is inside the default database's 10–30°. |
| Mount cable | Sky-Watcher SynScan USB Adapter (S30107) | $30 | Plugs into the motor box's 6-pin RJ-12 hand-control jack. Not an RJ-45 "EQDIR" cable. |
| Housing | A plastic project box, about 160 × 110 × 90 mm (for example a LeMotech ABS box) | $35 | Plastic, because a metal box blocks the Raspberry Pi's Wi-Fi. |
| Shoe foot | A Synta-style finder dovetail foot (an Astromania plate was used) | — | Slides into the telescope's finder shoe. Not priced. |
| Mount power | The mount's 12 V supply. A 12 V 5 A lithium power pack was used. | not counted | $220–260 if you need one. |
| Console | A laptop running Linux, or Windows with WSL2 | not counted | Runs `finder`. |

**Putting it together:**

1. **Fit the lens.** Thread the 16 mm lens, on its C-to-CS ring, onto the camera board.
2. **Box the camera and the Raspberry Pi.**
   - Put the camera at the front of the box, with the lens out through the front wall.
   - Support the lens at its mount, not by the camera board: it weighs about 130 g.
   - Lay the Raspberry Pi flat behind the camera, joined by the ribbon cable.
3. **Fit the foot.** Bolt the dovetail foot through the box floor, with wide washers, and slide it
   into the finder shoe.
   - You don't need adjusting screws. The console does the alignment in software: centre a star
     in the eyepiece, then tap that same star in the picture on the page.
4. **Connect the mount.** Run the SynScan USB adapter from the Raspberry Pi to the motor box's hand-control
   jack. The mount keeps its own 12 V supply.
5. **Focus on stars.** At night, focus the lens on stars and lock its ring. The page says which
   way to turn: the dots, **Finder camera**, **Focus it**.

Then put the software on the Raspberry Pi with the [scope node manual](guide/scope-node.md), and follow the
[first-night checklist](guide/first-night.md).

## Imaging

The imaging build moves both programs onto a Raspberry Pi 5 on the telescope. That keeps full
imaging frames off the Wi-Fi, and a UPS board rides out a bumped power cable.
[Architecture](architecture.md#the-raspberry-pi-5-rig) shows the layout.

**Status.** Built, and at the telescope since 26 November 2026
([what it has done](hardware.md#raspberry-pi-5-rig)).

- **Field-proven:** the finder camera behind its guide scope, GoTo, Track, focusing the imaging
  camera, imaging solves on the Raspberry Pi, live stacks, a paired phone, the metal case with the USB
  Wi-Fi adapter, and, since 7 December, whole imaging runs. The longest so far stacked for
  2 h 20 min.
- **Not yet at the telescope:** the imaging plan, which works through several targets in one
  night, and the dew heaters, which were tried on a bench.
- **Not built yet:**
  - the power-loss service;
  - the install tooling.

**On another telescope.** The imaging side isn't tied to the 400P.

- It reads the camera's sensor, gain, binning and cooler from the camera itself.
- It solves each sub for its scale and rotation.
- It needs the focal length only until a scale is measured, and only when the imaging frame is
  under 0.3° tall, the smallest field ASTAP searches for by itself. Give it then with
  `--focal-length-mm`.

The mount is what limits the choice: it must be a Sky-Watcher alt-az GoTo mount, as above. On an
alt-az mount the field turns during an exposure, so each sub is short. The live stack turns each
sub back before adding it, and the page says so when a photo would be too long to stay sharp.

| Part | What to buy | About | Notes |
|---|---|---|---|
| Computer | Raspberry Pi 5, 8 GB | $175–200 | Runs the scope node and the console. 8 GB leaves room for a full-frame stack. |
| Pi supply | Raspberry Pi 27 W USB-C power supply | $15–20 | Plugs into the UPS board, not the Raspberry Pi. |
| Cooling | Raspberry Pi Active Cooler | $15 | The case below takes this cooler only. |
| UPS and SSD board | Geekworm X1208 | $50–60 | One 21700 cell, an M.2 NVMe slot, a power-loss signal, and power-on by itself. |
| Battery cell | Samsung 50E 21700, flat top, unprotected | $6–9 | For the X1208. |
| SSD | An M.2 2280 NVMe SSD, 500 GB or more | $100–150 | The Raspberry Pi boots from it, and frames go to it. A full ASI071 sub is about 32 MB. Fit it with the steps below. |
| Case | Geekworm X1207-C1 metal case | $15 | For a Pi 5 with the X1208. |
| Wi-Fi | TP-Link Archer T3U Plus USB adapter | $28–32 | In case the metal case weakens the Raspberry Pi's own antenna, which held on 26 November before the case. Linux's own driver (`rtw88`) runs it on the Pi 5, and it has carried the traffic at the telescope since 29 November. |
| Finder camera | ZWO ASI120MM Mini | $180–200 | Mono, 1280 × 960, USB 2, through INDI. Behind the guide scope it sees 1.62° × 1.21° at 4.55″ per pixel, measured. Since 7 December a 0.5× reducer (not priced) widens that to 2.61° at 7.34″ per pixel. |
| Finder optic | SVBONY SV165, a 40 mm f/4 guide scope | $60–70 | Holds the camera at its focus, and slides into the telescope's finder shoe on its own foot. No separate holder is needed. |
| Pattern database | A 1.6–1.85° database built from the Tycho catalog, or a 2.6–3.8° one with the reducer | free | The default 10–30° database is far too wide for this field. See the [console manual](guide/console.md#a-pattern-database-for-your-finder). |
| Imaging camera | ZWO ASI071MC Pro, or any INDI camera that sends FITS | $900–1,000 | Cooled colour camera. Use a USB 3 cable: the first one used linked at USB 2. |
| 12 V power | A 12 V lithium pack for the mount and the camera's cooler | $220–260 | A Celestron PowerTank Lithium Pro was used. On 19 December a 538 Wh portable power station ran them instead. |
| Pi power in the field | A 12 V to 5 V 5 A USB-C PD converter | $10–25 | Not chosen yet. It must offer 5 A over USB-C PD, or the Raspberry Pi limits its USB ports. |
| Dew heaters' box | Pegasus Astro Pocket Powerbox Micro | — | Optional, not priced. It runs two heaters by itself, from its own air sensor, and needs 12 V. Tried on one of the Raspberry Pi's own USB ports, without a hub, on a bench on 25 December 2026, and not yet at the telescope. |
| Dew heaters | A Kendrick 2029-L ring for the secondary mirror, and an AstroZap AZ-701 strap for the finder camera | — | Optional, not priced. Tried with the box. Take the sizes that fit your own mirror and guide scope. |

**How it goes together:**

- **The Raspberry Pi** rides on the telescope in its case. USB cables run to the imaging camera and the
  finder camera, and the mount cable goes to the motor box.
- **The finder camera** sits behind the guide scope in the finder shoe. Focus it on stars with
  the guide scope's own focus. Once the imaging camera has taken a photo of the stars, line the
  finder up with it: on the page, the dots, **Finder camera**, **Line up the finder**. Turn the
  guide scope's ring screws until the page says "They meet", then press **Done**.
- **The 12 V pack** powers the mount and the camera's cooler. Connect the camera's 12 V before
  its USB. The converter feeds the X1208, and the cell carries the Raspberry Pi through a bumped cable.

<img src="images/page-finder-screws-phone.png" alt="The page on a phone while the finder is lined up: a cross in the middle of the finder camera's view, the frame of the imaging camera's view beside it, and the words 0.5° apart, turn its screws until the two meet" width="300">

*Lining up the finder, on the simulator. The cross is the finder's middle, and the frame is what
the imaging camera sees.*

**Fitting the X1208 and its SSD:**

1. **Power off fully first.** After a shutdown the X1208 keeps the Raspberry Pi and its M.2 slot powered
   from the cell. Unplug the charger **and** take out the 21700 before you touch the ribbon or
   the drive.
2. **Check the ribbon's X1208 end** (the "PIP" end). Its contacts must face the connector's
   contacts. Inserted the other way, the slot never powers: the SSD's light stays dark and the
   Pi's log says `link down`. Flip that end.
3. **PCIe speed.** Gen 2 is what Raspberry Pi supports on the Pi 5's PCIe connector.
   `dtparam=pciex1_gen=3` in `/boot/firmware/config.txt` selects Gen 3, which is an option and
   is not officially supported.

Install tooling for the Raspberry Pi isn't in this repository yet. The
[scope node manual](guide/scope-node.md) covers the node by hand, and the
[console manual](guide/console.md) covers the console and ASTAP.
