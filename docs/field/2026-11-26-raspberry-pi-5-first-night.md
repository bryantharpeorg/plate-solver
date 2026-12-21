# The Raspberry Pi 5's first night: GoTo, Track and four stacks of M42

26 November 2026, the first night of the Raspberry Pi 5 rig at the telescope, on the driveway in
town. The finder camera solved, GoTo and Track ran, the imaging camera was focused and solved a
frame, and M42 went into four live stacks. The imaging run itself never got going. This report
leaves out the site, addresses, network names and tokens.

It rests on the night's own log, written as the night went, and on two reviews of its problems
against the code, written after the night. Where the log and the reviews disagree, this report
follows the reviews and says so.

## The rig that night

| Part | What was used |
|---|---|
| Telescope and mount | The Sky-Watcher 400P and its motor controller (firmware 2.09, board 0x99, 9600 baud), as on [20 November](2026-11-20-driveway-track.md#the-rig). |
| Telescope's computer | A Raspberry Pi 5, at the telescope for the first time ([hardware](../hardware.md#raspberry-pi-5-rig)). It ran the scope node and the console together. It booted from an NVMe SSD in a USB enclosure, at USB 2 speed on that night's cable, with the microSD card kept in as a fallback. |
| Finder camera | ZWO ASI120MM Mini over INDI, behind the 40 mm f/4 objective of an SV165 guide scope. Measured 1.615 to 1.617° wide and 4.55″ a pixel, solved with the narrow Tycho pattern database (1.60 to 1.85°). |
| Imaging camera | ZWO ASI071MC Pro over INDI, at the 400P's 1,800 mm focus, cooler off. Gain 150 and offset 8 for the stacks. |
| Imaging solver | ASTAP's `astap_cli` with its D50 star database, on the Raspberry Pi 5. |
| Console | `finder`, the build of 26 November, which added specs 050 and 051. It answered only on the Raspberry Pi 5 itself, so a laptop opened the page through an SSH tunnel. Commands went through its HTTP API and MCP tools, each on the owner's go. |
| Network | The house Wi-Fi, which reached the telescope that night. |

A 91 % lit Moon was up. The covers came off at 9:13 PM, and the night ended at 12:41 AM.

## What worked

- **Finder camera solving.** At 1 s and gain 30 the finder camera found 0 to 2 stars a frame,
  too few to solve. At 3 s and gain 80 it found 65 to 75 and solved live. At 3 s, crowded fields
  often gave `no_match`; at 1.5 s the Pleiades solved, one frame matching 30 of 64 stars with a
  residual of 1.3″.
- **GoTo.** The Pleiades ended 35″ from the target after one correction. M42 ended 39″ off at
  11:03 PM, and 52″ off after five corrections at 11:41 PM.
- **Track.** On the Pleiades the console's own reading of Track's error was 10″ RMS. Track then
  held M42 through all four stacks.
- **Imaging camera focus.** The stars began as donuts about 80 px across. The owner turned the
  focuser by eye until they were dots, and the focus aid then read down to a best of 4.6″ over
  235 readings. The night's log wrote this as "4.60 px". The review found that the console shows
  sizes in arcseconds once the focal length is set, so the record is 4.6″. Later the owner
  refocused by eye on Saturn, and the next stack's stars were visibly tighter.
- **Imaging solve.** Frame 725 (3 s, gain 200) solved with ASTAP in 9.5 s at 0.54748″ a pixel;
  1,800 mm predicts 0.5477″. From it the console placed the imaging camera's centre about 16′
  from the finder camera's centre.
- **Live stacks of M42**, all at gain 150 with Track holding:

| Stack | Subs | Stacked of taken | Exposure stacked | Dropped |
|---|---|---|---|---|
| 1, from 11:15 PM | 5 s | 24 of 24 | 120 s | none |
| 2, from 11:44 PM | 5 s | 21 of 26 | 105 s | 4 `not_solved`, 1 more at the end |
| 3, 11:52 PM to 12:15 AM | 5 s | 201 of 206 | 1,005 s | 4 `not_solved`, 1 `unprocessed` |
| 4, 12:16 to 12:28 AM | 0.5 s | 202 of 382 | 101 s | 175 `behind`, 5 `unprocessed` |

  These were plain live stacks, not imaging runs: no centring and no focus check. M42 sat about
  6.5′ off the centre of every one. The 0.5 s set was taken for the bright core.
- **Steadiness.** Measured later from the shifts between stack 3's subs, the field wandered 3.7″,
  with an altitude sawtooth: 19 snaps of 8.2″, about every 46 s.
- **Darks.** Master darks of 20 frames at 0.5 s and at 5 s, gain 150, cooler off.
- **Network.** A logger checked the link every 15 s from 5:12 to 11:12 PM. All 1,438 of its
  lines found the network's gateway.
- **Power.** The Raspberry Pi 5 logged one under-voltage about 11 s into boot, and none after it
  all night.

## Problems found, and what has happened since

| Found | Since |
|---|---|
| With M42 near the centre, the finder camera's solve gave `no_match` with 39 to 77 stars; crowded fields at 3 s failed the same way. So the console had no aim readings and could not centre M42. | The review found that the scope node's star detection dropped the brightest, saturated stars, which the patterns are built from. With the 8 missing stars added back, the M42 frame solved. Spec 052 (keep saturated stars) landed on 27 November. Re-tested on 29 November: with M42 at the aim point, 64 of 64 frames solved at 1 s. |
| GoTos missed by about 5°. The first, to M52, landed about 5.7° short and was stopped by hand, with a tree in the way. The first try at the Pleiades failed: "no frame solved after settling". After the second sync, the GoTo to M42 landed 5° off and failed the same way. The pointing model read 784″ RMS, and 2,282″ by the end of the night. | The night's log blamed a false solve. The review's reading, inferred and not proven: that solve was most likely true, and the M42 miss followed a second sync that mis-fitted the base tilt. It was taken as a "slip", so the slope of the driveway was never fitted. A tilt of about 3° fits the M42 and Pleiades misses, and M52 less well. Spec 053 (the second sync fits the base tilt) landed on 27 November. Re-tested on 29 November: the second sync fitted a 2.65° tilt with no slip, and that night's GoTo to M42 ended 53.5″ off, not 5°. |
| Both imaging runs stopped at the focus pause. The pause left the camera cropped to its focus tile, and **Go anyway** then ended the run with `camera_failed`: "the imaging camera has a region of interest set". | Spec 054 (the focus pause gives the camera back) landed on 27 November, but on 29 November a run still ended this way, at a plain start. Spec 065 (the scope node answers the region it set) landed on 1 December. Re-tested on 7 December: a run went on from the focus pause to stacking. |
| The focus pause called the focus "clearly out" at 6.7″ and 6.4″ against the 4.6″ record. The record came from the Pleiades, 37° higher in the sky than M42. | The review found the verdict took no account of altitude, as designed then. Spec 054 also keeps the record's altitude and judges at Track's altitude. Re-tested on 29 November: the run's checks read 5.14″ (slightly soft) and 4.93″ (good) against the 4.60″ record. |
| The focus aid refused the far-out donuts: "no tile of the imaging frame had five stars to measure". | As designed: the aid measures stars, so the first turns are by eye. Open. |
| The focus view kept losing its picture while the aid ran. The owner saw it; it was not confirmed that night. | The review found that the page drew a picture only while the newest frame had one, which most polls missed. Spec 054 keeps the picture and readings on the page. Not yet re-tested at the telescope. |
| A live view for focusing by eye, built for the night on the console's frame call, saved a 32 MB file for every frame: about 380 frames, 12 GB. | Spec 058 (preview frames save nothing) landed on 28 November. Re-tested on 29 November: 163 preview frames left no file. |
| The console answered only on the Raspberry Pi 5, so the owner's phone could not open it. | Spec 056 (the console opens to a paired phone) landed on 28 November. Re-tested on 29 November: the owner paired a phone, and it showed the console. |
| M42 could not be centred from an imaging solve, so it stayed about 6.5′ off centre. | Spec 057 (an imaging solve centres the target) landed on 28 November. Re-tested on 29 November: one Centre took M42 from 69.3″ to 44.2″ off. |
| Saturn was not in the catalogue. The GoTo went to IC 25 nearby, and Track there ended "failed after 5 corrections" on a field of 1 to 16 stars, so Saturn drifted. | Spec 060 (GoTo and Track follow a planet) landed on 29 November and was used that night. Track on a sparse field: open, not yet re-tested. |
| The 0.5 s darks failed the console's dark check twice: 1,649 and then 1,629 "bright samples that are not hot pixels". A covered frame showed a smooth glow along one edge, the look of amp glow (not confirmed). The set was taken anyway. | The review found this as designed: a smooth glow counts as light, and spec 034 says to take such darks anyway. Open. |
| At 0.5 s, 175 of 382 subs were dropped as `behind`: the stack could not keep up. | As designed: when four subs are waiting, the oldest is dropped. Open. |
| The session showed 2 mount resets, unexplained. | Cause not known; the under-voltage at boot is one candidate. None were logged on 29 November. |
| Wished for during the night: alt-az nudge arrows, a live stack that stops at a count, and tracking planets. | Specs 055 and 059 landed on 28 November, and 060 on 29 November. All three were used on 29 November. |

## Not tested

- the finder camera's focus aid and its night series: the owner skipped them, since the focus was
  good enough to solve and a focal reducer was due within days;
- lining up the finder camera with the imaging camera on the Tools page: skipped, since the aim
  point had already been measured from the imaging solve;
- the GoTo accuracy check after the second sync, since that GoTo landed 5° off;
- a whole imaging run, which never got past its focus pause;
- calibrating the night's subs with its darks, and flats;
- the imaging camera's cooler, which stayed off;
- following a push by hand, and **Recenter**.

Not on record: what powered the telescope's computer, and the focuser's position.
