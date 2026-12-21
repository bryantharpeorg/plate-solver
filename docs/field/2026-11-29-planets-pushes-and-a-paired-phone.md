# Planets, pushes and a paired phone

29 November 2026, the Raspberry Pi 5 rig's second night on the driveway in town, and the first
with the fixes that followed 26 November (specs 052 to 060). Saturn became a target by name, a
paired phone opened the console, and Track followed pushes by hand. The imaging run still could
not start. This report leaves out the site, addresses, network names and the pairing token.

It rests on the night's own log, written as the night went, and on four reviews of its problems
written the next day. Where the log and the reviews disagree, this report follows the reviews.

## The rig that night

| Part | What was used |
|---|---|
| Telescope and mount | The Sky-Watcher 400P, as on 26 November. At about 9:50 PM the owner moved it to reach M42, and levelled it again. |
| Telescope's computer | The Raspberry Pi 5, running the scope node and the console. It now booted from its NVMe SSD in the UPS board's M.2 slot, no longer a USB enclosure, inside a metal case ([hardware](../hardware.md#raspberry-pi-5-rig)). On mains power all night. |
| Finder camera | ZWO ASI120MM Mini behind the SV165 guide scope, 1.616° wide, at 1 s and gain 80. The focal reducer planned for it was put off to a later night. |
| Imaging camera | ZWO ASI071MC Pro at 1,800 mm, cooler off. Gain 0 for focusing, then gain 90 and offset 8 from 9:13 PM. |
| Console | `finder`, the build of 29 November, with specs 052 to 060. A laptop opened the page through an SSH tunnel, and the owner's phone, once paired, over the house network. Moves were made on the owner's go. |
| Network | The house Wi-Fi, through a TP-Link USB adapter. The Raspberry Pi 5's own Wi-Fi stayed connected as a backup. |

The night ran from about 7:50 PM to 11:05 PM.

## What worked

| Check | Result |
|---|---|
| Finder camera solving | The first frames, at 7:58 PM, all solved, with 52 to 66 stars at 1 s. |
| Second sync (spec 053) | At 8:18 PM it fitted a base tilt of 2.65°, with no "slip". Through the evening the model read between 41.4″ and 109.5″ RMS, against 784″ and 2,282″ on 26 November. After the move, a second sync fitted 1.95°. |
| M42 at the aim point (052) | 64 of 64 frames solved at 1 s, with 78 to 98 stars, and 53 of 53 at 1.5 s. On 26 November none did. |
| A planet by name (060) | Saturn was picked from the search, and its GoTo ended 51.4″ off. Track held it for 10 minutes within ±7″ in the imaging camera's picture; the console's own reading of Track's error was 2.6 to 8.5″ RMS. |
| GoTo | Within 1′: Saturn 51.4″; the Pleiades 44.8″, 48.2″, 36.6″ and 40.8″; M77 35.2″ and 48.5″; M42 53.5″. Corrections and endings named the finder camera frame they used. One GoTo failed (below). |
| Nudge arrows (055) | Fine steps moved the stars 31 to 37″ and coarse steps 237 to 242″, in all three views, with Track holding each new place. An arrow moves the aim, so in the imaging camera's picture the target moves the other way, as designed. |
| Centre (057) | From an imaging solve, in one step each: the Pleiades from 117.6″ to 17.7″ off the centre, a tapped star from 406.8″ to 41.6″, and M42 from 69.3″ to 44.2″. |
| Push by hand (038) | Pushes of about 26′ and 14′. Track followed within 4 to 7 s and held the new place within about 10″. **Recenter** went back within 20 s. |
| Counted stack (059) | 20 × 5 s on the Pleiades: 20 stacked, 0 dropped, and the block read "Stopped at the 20 subs asked for." |
| Preview frames (058) | 163 preview frames saved no file. |
| Paired phone (056) | The owner paired a phone, and it showed the console's Stack block. |
| Imaging focus | Focused by eye. Measured on a raw frame afterwards, the stars were 5.0 sensor pixels across at half maximum, 2.76″, and round. |
| Darks | 40 × 5 s at gain 90 passed the dark check. They read a level of 52 against the offset's 40, so no light leaked in. |
| Finder camera noise | Over 69 pointings on the Pleiades with Track holding: 1.0″ in RA and 0.7″ in Dec from frame to frame, RMS. |
| Power | `get_throttled` read 0x50000 at the start and the end: the one under-voltage at boot, and no new ones. No mount reset in 3 h 17 min. |

M42 went into four stacks, all at gain 90 with Track holding. The 5 s sets used the night's 5 s
master dark.

| Set | Subs | Stacked of taken | Exposure stacked | Dropped |
|---|---|---|---|---|
| First 5 s set, 10:18 to 10:32 PM | 5 s | 120 of 123 | 600 s | 2 `not_solved`, 1 `soft` |
| Core, 10:32 PM | 0.5 s | 6 of 23 | 3 s | 17 `too_few_stars`; stopped after 54 s |
| Core, from 10:38 PM | 1 s | 90 of 138 | 90 × 1 s | 40 `behind`, 4 `unprocessed` |
| Second 5 s set, ended 11:04 PM | 5 s | 157 of 157 | 785 s | none |

The subs steered the tracker (spec 036), which turned out to run in a plain stack as well as in a
run. The console's own reading of that steering error was 2.9 to 5.3″ RMS.
Measured later from the shifts between subs, the field wandered 3.7″ in the first 5 s set, 3.0″
in the second and 4.4″ at 1 s. The altitude sawtooth of 26 November was gone. Each stack opened
32 to 55″ off, and the steering pulled it in over 3 to 4 subs.

## Problems found, and what has happened since

| Found | Since |
|---|---|
| The imaging run ended at its own focus check, 2 starts of 2: `camera_failed`, "the imaging camera has a region of interest set". This time there was no pause and no **Go anyway**. | The review found that the scope node's INDI adapter took the camera's echo of the old region as the answer to the put-back (about 90 % sure). Spec 065 (the scope node answers the region it set) landed on 1 December. Re-tested on 7 December: the check left the whole sensor, and a run went on from the focus pause to stacking. |
| The imaging focus aid could not start on the Pleiades, 4 tries of 4, nor earlier on Saturn: "no tile of the imaging frame had five stars to measure". Preview frames took 2.6 s each and showed no star size, so focusing used a helper page made for the night. | The review found that the aid needs 5 stars in one of nine tiles, and these frames held at most 4 in any tile. Spec 066 (one Focus button follows a star) landed on 2 December. Re-tested on 7 December and passed. |
| GoTo corrections stalled 60 to 80″ out. M77 ended "failed after 5 corrections" at 63.7″. | The review, confident of the mechanism: each correction aimed at where the target would be when the move ended, but the mount then stood still, and the frame that judged it came 4 to 5 s later, after the sky had carried the target 60 to 75″. Spec 067 (a GoTo lands where it measures) landed on 1 December. Re-tested on 7 December and passed. |
| After the move, the azimuth wheel caught on something. GoTo corrections did not turn the telescope, a second sync turned only 14° and was "taken as a slip", and the console never said the telescope was not moving. | A setup fault, found and freed by the owner. Spec 067 also makes a GoTo say when an axis turned but the telescope did not follow. That warning appeared at the telescope on 15 December. |
| At 0.5 s, 17 of 23 subs were dropped as `too_few_stars`. | The review found all 23 solved. The stack's focus gate counted stars in a focus tile kept from 26 November, and found 4 where it wanted 5. Spec 068 (the stack keeps solved subs) landed on 1 December. Re-tested on 7 December and passed. |
| Preview frames run from the laptop's page did not show on the owner's phone, so the owner pressed Take frame to focus: 26 full frames, 844 MB. | Spec 066 shows preview frames on every page and says what Take frame costs. Not yet re-tested at the telescope. |
| Track's readout, taken from the finder camera, read about 44″ while the subs held M42 within about 3″. | The review found it measured the gap between Track's aim pixel, set by a centring that fell short, and the imaging camera's centre: an offset, not tracking error. Spec 074 (Track holds the imaging camera's centre) landed on 10 December. Re-tested on 15 December and passed. |
| GoTo with Track on was refused, "the mount is already moving", though the mount was holding still. | Spec 067 lets the page's GoTo hand Track the new target. Re-tested on 7 December and passed. |
| No live mount position showed during a slew. | Spec 067 serves where the motor counts put the mount. Re-tested on 7 December and passed. |
| At 1 s, 40 of 138 subs were dropped as `behind`: the queue of 4 waiting subs overflowed. | Open. |
| With the wheel snagged, one "right" nudge in the mount's view turned the telescope to lower azimuth, against the arrow. | Read as the snag: the code turns "right" clockwise. Not yet re-tested at the telescope. |
| The owner judged the base's slant at 6 to 8° by eye; the fit read 2.65°. | The review read 6 to 8° as the slope seen by eye, not the tilt of the azimuth axis. Re-tested on 7 December with a phone inclinometer on the base. |

## Not tested

- the focal reducer on the finder camera, put off to a later night;
- a whole imaging run, **Go anyway**, the run's own centring, a count refused during a run, and
  steering on against off: all waited on the run starting;
- Track correcting a push under 5′: a 3′ push is about 1 mm at the top of the tube, hard by hand;
- the aim-point round trip, and a GoTo to M1, both skipped at the owner's word;
- the focus picture staying on the page while the aid runs, and a new focus record: both waited
  on the aid;
- the phone's pairing prompt, and a Stop from an unpaired device;
- a nudge's size with Track off, since the field drifts 15″ a second;
- flats, the camera's cooler, and darks for the 0.5 s and 1 s sets.
