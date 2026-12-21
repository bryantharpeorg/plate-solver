# A crash test and a narrowband night

19 December 2026, from about 6:30 PM to 4 AM on the driveway in town, with calibration frames the
next morning. The night opened with a crash test of the scope node, then took imaging runs through
a narrowband filter on five targets, each started on its own by an AI assistant on a laptop, over
MCP. This report leaves out addresses, network names, the site and tokens.

It rests on the night's own log, whose final summary and list of new problems are the settled
account, and on the note written when the saved subs were processed afterwards.

## The rig that night

| Part | What was used |
|---|---|
| Telescope and mount | Sky-Watcher 400P (16-inch) SynScan GoTo Dobsonian, bare (no coma corrector), motor controller firmware 2.09. The mount and the imaging camera's cooler ran from a 538 Wh portable power station strapped to the rocker base. |
| Telescope's computer | Raspberry Pi 5 running the scope node and the console together ([hardware](../hardware.md#raspberry-pi-5-rig)), on the build of 12 December, as on 15 December. Nothing new was installed. |
| Finder camera | ZWO ASI120MM Mini behind the 40 mm guide scope and its 0.5x reducer, as on 15 December. |
| Imaging camera | ZWO ASI071MC Pro on 37.5 mm of ZWO spacers, behind an Optolong L-eXtreme filter (7 nm, hydrogen-alpha and oxygen III). Cooler set to -10 °C at 8:16 PM. 12.5 s subs at gain 90, offset 8. |
| Control | An AI assistant on a laptop, over MCP. Windows updates on the laptop were paused before the night began. |
| Sky | A Moon about three-quarters lit. |

## What worked

### The crash test

The [safety page](../safety-and-security.md#what-does-not-stop-the-mount-yet) warns that a
`kill -9` ends the scope node without a stop. This test checked what happens next on the Raspberry
Pi 5, where systemd restarts the node after 1 s, with no limit on restarts. The covers were on,
Track was off and the owner had a hand on the mount's power switch.

| Clock | What happened |
|---|---|
| 6:36:23.3 PM (laptop) | An azimuth move at 0.5°/s for 20 s started. |
| 6:36:27.288 PM (telescope's computer, from here on) | `kill -9` of the scope node, about 4 s into the move. |
| 6:36:28.385 PM | The node was running again: 1.1 s after the kill. |
| 6:36:29.090 PM | The mount was connected again. |
| 6:36:29.893 PM | The node's watchdog: no heartbeat for 1 s, both axes stopped. 2.6 s after the kill. |

The owner saw the tube stop by itself, with no power cut. About 2.5° of azimuth was travelled in all, and
both axes were still afterwards. The stop came from the restarted node's watchdog, not from a
separate stop when the mount connected. Passing this test was the condition for leaving runs to
themselves that night.

### Donut frames and focus

- **Donut frames.** 30 saved frames of the star 52 Cygni, in the Veil's field, for a planned
  collimation check: 10 each at 2 s, 1 s and 0.5 s, gain 90, with the filter in and Track on. The
  out-of-focus ring was about 190 to 210 px across. Nothing has been judged from them yet.
- **Focus through the filter.** With the focus aid in star mode on 52 Cygni, the owner reached a
  best of 6.43 px, 3.52″. The kept focus tile held only 2 or 3 stars through the filter, so a new tile
  was found at the centre, and that night's focus record was set at 4.16″ from 5 s frames.

### The runs

Every run took 12.5 s subs at gain 90 through the filter, except two short runs for M42's bright
core. The imaging plan was not used: each run was started on its own. Each went on past the
console's warning that the subs would stack uncalibrated, on the owner's yes. Later in the night the
owner also agreed to go on past focus checks that stalled while the finder camera saw plenty of
stars.

| When | Run | Stacked / dropped | Stacked light | How it ended |
|---|---|---|---|---|
| 8:26 to 9:22 PM | Pacman (NGC 281) | 223 / 6 | 2,787.5 s | Its time limit |
| 9:42 to 10:36 PM | Heart (IC 1805), first | 207 / 15 | 2,587.5 s | Ended itself as pushed away (below) |
| 10:48 to 10:57 PM | Heart, second | 30 / 6 | 375 s | Stopped for a refocus |
| 11:23 to 11:30 PM | Soul (IC 1848) | 25 / 2 | 312.5 s | Stopped: no nebulosity in the frame |
| 12:00 to 1:00 AM | Heart, fourth | 239 / 4 | 2,987.5 s | Its time limit |
| 1:00 to 1:03 AM | M42 core, 1 s subs | nothing stacked | none | Ended itself: 3 frames in a row would not solve |
| 1:08 to 2:55 AM | M42 | 412 / 29 | 5,150 s | Stopped as planned |
| 2:55 to 3:08 AM | M42 core, 3 s subs | 79 / 71 | 237 s | Its time limit |
| 3:13 to 3:56 AM | Rosette core (NGC 2244) | 162 / 14 | 2,025 s | Its time limit |

"Stacked" and "dropped" are the console's own counts. The Heart's three runs with subs stacked
about 476 in all, 99 min of light; a third start was stopped during its focus check with nothing
stacked. Pacman's run asked for 25 s subs, and the steering shortened them to 12.5 s; the owner
then chose 12.5 s for the rest of the night. Pacman ran its 55.7-minute limit to the end.

### Power

The power station read 94 % at 8:29 PM, 82 % at 10:52 PM and 46 % at 7:19 the next morning. There
is no reading after that. Its DC output, which fed the mount and the cooler, had switched itself off
by 8:57 AM (below).

### What the subs became

The finished pictures were made afterwards with Siril and GraXpert, not by the console. The morning
flats were not usable: they showed condensation spots and a dark centre. A flat modelled from 240
of the night's own subs, from four targets, was used instead. The processing kept fewer subs than
the console stacked, because it cut them by star shape.

| Picture | Subs used | Exposure |
|---|---|---|
| Heart core (IC 1805), from 3 runs | 315 of 501 | 66 min |
| Pacman (NGC 281) | 206 of 229 | 43 min |
| Rosette core (NGC 2244) | 126 of 176 | 26 min |
| Soul (IC 1848) | 15 of 27 | 3 min, thin |
| M42: 15 December's stack with this night's narrowband added | 1,040 + 366 | 87 + 76 min |

## Problems found, and what has happened since

The telescope's computer took a new build on 20 December, its first since 12 December. That
build has not had a night under the sky, so nothing merged after 12 December has been tried at
the telescope.

| Found | Since |
|---|---|
| **The first Heart run ended itself as pushed away** at 10:36 PM, 1.47° off target. The owner was not at the telescope, and the mount's own counts agreed with the finder camera's solve, so the motors had moved it there. The pointing model gained a sync during the run. The cause is not known. | Open. Spec 093, landed on 20 December, was written for the 15 December run that ended the same way, not for this one. |
| **Each run ended with Track still on.** Once, Track was turned off about 5 minutes late. | Open for single runs. The imaging plan of specs 077 and 092, landed on 18 and 20 December, turns Track off at its own end. Not yet tried under the sky. |
| **Focus checks stalled on six runs**, on too few stars or reading clearly out, while the finder camera, where its count was noted, saw 30 to 35 stars. Each needed a go-on-anyway. | Open. |
| **A focus aid reading on M35 replaced that night's focus record**, 4.16″ to 3.72″, without Keep. One reading in good seeing then set the bar for every later check. | Open. |
| **Keep on the imaging focus step was refused** once the optics were marked changed (`only tonight's result closes imaging_focus now`), yet the page still offers the button. | Open. Spec 091 (the optics reset keeps the focus record) landed on 20 December; it has not been tried under the sky, and not checked against this. |
| **The first run asked for 25 s subs and took 12.5 s ones**, at the steering's limit, as on 15 December. | Open. |
| **1 s subs through the filter do not plate-solve**, and a run needs every sub to solve, so the 1 s core run ended with nothing stacked. At 3 s, 59 of 150 subs were dropped as `behind`. | Open. |
| **The focus aid cannot focus on M42 itself**: the nebula swells the centre tile, and the corners show coma on the bare 400P. A nearby cluster, M35, worked. | Open. |
| **A new finder-to-imaging relation moved Track at once**, during an exposure, and trailed that frame. | Open. |
| **The finder camera saw 1 to 4 stars and stopped solving** for up to about 4 minutes from 10:08 PM, with nobody at the telescope. The imaging subs went on, with none dropped as not steady. Cause not known. | Open. |
| **The pointing model's fit went from 23″ at 7 syncs to 260 to 270″ at 8**, right after a GoTo, though that GoTo still landed 34″ off. | Open. |
| **From boot, the scope node restarted 139 times**, once a second, until the finder camera came up. Harmless that night, but it hides real restarts in the count. | Open. |
| **52 Cygni's out-of-focus ring was cut flat on one edge** while the ring was large: something clips the beam, and the planned collimation check refuses clipped rings. A flat edge was also seen, off axis, on 15 December. | Open. |
| **The 45′ × 30′ frame is too small** for the whole of the Heart, the Soul, the Rosette, and M42 with its outer loops. These need mosaics. | Open. |
| **By dawn dew covered the secondary mirror**, which has no heater. The flats waited for it to clear. | Open: a secondary heater is planned. |
| **The power station's DC output switched itself off** by 8:57 AM, so the mount and the cooler lost 12 V. The console went on showing 10.1 °C at 100 % cooler power. | Open. |
| **When the 12 V came back, the cooler ran at 100 % past its -10 °C set point** to -24.2 °C, and its reading froze. The console showed the camera as Ready and never flagged the frozen reading. The camera needed a power cycle. | Open. |
| **The calibration light test failed even on a capped camera.** It failed three times for the flat darks (2,451, 3,976 and 3,910 bright samples; the last two with the camera off the telescope and capped) and once for the 12.5 s darks (4,213), while a 12.5 s frame from the capped camera showed no light. The 12.5 s master dark flags 142,752 bad pixels, 0.9 % of the sensor. This is probably this project's own check, tuned on simulator frames rather than real ones. | Open. |

## Not tested

Some of these were skipped on purpose; others are not on record:

- **The imaging plan** (spec 077) and everything merged after 12 December, including specs 079,
  091, 092 and 093: none of it was on the telescope's computer.
- **Balance**, skipped, to be done in daylight.
- **The finder-to-imaging line-up**, skipped. One check solve put the imaging camera's centre
  about 3.2′ from the finder camera's aim point.
- **The donut frames' verdict.** They are saved, not judged. The optional focus-knob test was
  skipped.
- **When the tube stopped in the crash test.** The owner gave no clock time.
- **Why the pointing model took a sync during the first Heart run**, and what moved the telescope.
- **Usable flats.**
