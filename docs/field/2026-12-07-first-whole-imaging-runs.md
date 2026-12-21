# The first whole imaging runs

7 December 2026, an evening on the driveway in town with the Raspberry Pi 5 rig, a new reducer
on the finder camera and a coma corrector tried on the imaging camera. Two imaging runs went
from GoTo to a saved stack, and most of the problems the night found went into specs 073 to
076. This report leaves out the site, addresses, network names and the pairing token.

The rig ran outside from 6:37 PM until it was powered off at 10:50 PM. By 9:44 PM a high haze
had thickened.

## The rig that night

| Part | What was used |
|---|---|
| Telescope and mount | Sky-Watcher 400P (16-inch) SynScan GoTo Dobsonian. Motor controller firmware 2.09. |
| Telescope's computer | Raspberry Pi 5 running the scope node and the console together ([hardware](../hardware.md#raspberry-pi-5-rig)), on the build of 6 December: specs 062, 063 and 065 to 072. |
| Finder camera | ZWO ASI120MM Mini behind the 40 mm guide scope, plugged into the imaging camera's USB hub. |
| Finder camera reducer | **New: a 0.5x reducer.** Measured field 2.609° at 7.34″ a pixel, so it works out at about 0.62x. Its solves used the pattern database built for the reducer. |
| Imaging camera | ZWO ASI071MC Pro at 1,800 mm, cooler off. Most stacks used 5 s subs at gain 90. |
| Coma corrector | **Tried, then taken off.** A Baader MPCC Mark III (1.0x) in front of the imaging camera, at about 70 mm of back focus until about 8:14 PM, then with one spacer out, then off by 8:34 PM. After that the imaging camera was on the bare 400P, measured at 0.5474″ a pixel. |
| Imaging solver | ASTAP with its D50 star database, on the telescope's computer. |
| Control | The console's MCP tools, from a laptop over an SSH tunnel. The console's pages were open on the laptop and on a paired phone. |

## What worked

**The first whole imaging runs.**

- **M77, from 8:54 PM.** 20 subs of 5 s asked. The run slewed, checked focus, centred (9.4″ off,
  inside its 90″ tolerance) and stacked all 20 with none dropped. It finished by itself at the
  count, about 2 min 30 s after the start, and saved its stack. The stack's FITS file then
  downloaded from the console over HTTP at its full size, 194,837,760 bytes.
- **M42, from 9:44 PM.** 120 subs asked. The run's focus check paused it (see the focus checks
  under the problems below). On the owner's word, **Go anyway** took it on to the whole sensor
  and stacking, with no camera error. Centring took it from 298.7″ off to 23.0″ in one try. The
  subs steered Track, and the steering's error settled at 2.2 to 5.0″. Stopped at 9:57 PM with
  86 five-second subs stacked and none dropped. The stack shows the nebula, the Trapezium and
  M43.

**GoTo, once the finder camera was lined up with the imaging camera.** The line-up at 8:39 PM
(Track off, 500 ms frames) put the imaging camera's centre 0.112°, about 6.7′, from the finder
camera's centre. After it, the four GoTos of the night's GoTo check each took one correction:

| Target | Off the target at the end |
|---|---|
| M77 | 58.4″ |
| M45, sent from the phone with Track on | 38.6″ |
| M74 | 16.3″ |
| M77 again | 11.4″ |

Before the line-up, a GoTo to M74 had ended 59″ off after five corrections. Later, **Centre**
took M45 from 47.75″ off to 17.5″ from its centre.

**The finder camera with the reducer.** On M45, with Track holding and the gain pinned at 50
(see the problems below), it solved every frame in three two-minute windows, under a
light-polluted, hazy sky:

| Exposure | Frames solved | Stars per frame (lowest / median / highest) |
|---|---|---|
| 1 s | 70 of 70 | 55 / 69 / 76 |
| 3 s | 33 of 33 | 85 / 93 / 102 |
| 1 s again | 69 of 69 | 63 / 70 / 75 |

Its frame-to-frame noise in the last 1 s window was 1.13″ in RA and 0.65″ in Dec (2.27″ and
1.06″ in the first; 1.48″ and 0.93″ at 3 s).

**Steering from the subs, on and off.** Two halves on M42, 5 s subs at gain 90, no Centre first:

| | Steering on, 10:05 to 10:25 PM | Steering off, 10:25 to 10:41 PM |
|---|---|---|
| Subs stacked | 170 of 171 | 140 of 145, until Track ended (see the problems) |
| Dropped as soft | 1 | 5 |
| Spread of the subs' positions, sd (x / y) | 2.4″ / 2.4″ | 4.3″ / 5.1″ |
| Median step from one sub to the next | 2.1″ | 1.6″ |
| Largest step from one sub to the next | 6.3″ | 12.8″ |

With steering off, the finder camera saw a sawtooth: the pointing crept 10 to 15″, mostly in
altitude, over 60 to 120 s, then jumped back in under 5 s, and three of the soft subs fell on
the jumps. With steering on, the stack was held on its first frame, 19″ in altitude and 8″ in
azimuth from M42's catalogue place, because no Centre was made first. The console's own Track
reading (18 to 24″ with steering on, 3 to 10″ off) followed that steady offset, not the jitter.

**Smaller checks.**

- Second sync: the base tilt it fitted was 2.56°; a phone inclinometer on the base read about
  2.38°.
- Short subs: 0.5 s on M42's core, 40 stacked of 62 and none dropped for too few stars. The
  Trapezium's four stars stand apart. (18 were dropped as `behind`: see the problems.)
- Star size on the bare 400P, in tiles about 17′ from the centre: the corners read 1.32x to
  1.50x the centre (the 1.50x from a single reading).
- Status at the start: 14 parts up, nothing to look at. The pages shared one frame, and
  Observe showed one target first.
- On the phone, GoTo with Track on moved Track to the new target at once.
- No under-voltage was flagged at the start or the end (`get_throttled` read 0x0).

## Problems found, and what has happened since

Specs 073 to 076 all landed by 12 December and went onto the telescope with the build of
12 December. "Re-tested on 15 December" means that night's log records a pass.

| Found | Since |
|---|---|
| **The coma corrector.** At about 70 mm of back focus by the owner's estimate (it is made for 55 mm), stars toward every edge were comets. ASTAP found no solution in any imaging frame through it, detecting 6 to 37 stars where an older frame from the same camera, rerun as a control, gave 147 and solved. One spacer out did not cure the coma, and the corrector came off. The first frame tried on the bare 400P solved in 281 ms. | Open: a hardware question. On 15 December the corrector came off before any solve was tried, so its spacing is still untested. The console had deleted ASTAP's log, so the diagnosis needed a rerun by hand; spec 076 keeps the log when an imaging solve fails. Re-tested on 15 December. |
| **The finder camera blinded itself.** On a sparse field its automatic gain ran up to 100 and the frame washed out white: about 15 minutes with no finder camera solves. Pinning the gain at 50 brought back 58 to 69 stars within seconds; it stayed pinned all night. | Spec 076 landed: the gain backs off a washed-out frame. Re-tested on 15 December: the log shows the gain halved four times. |
| **Hands on cables.** Replugging the finder camera dropped both cameras. A spacer change dropped both cameras and the mount's USB-serial adapter, and when the mount's link came back the mount kept moving with Track off until a Stop was sent. | Spec 073 landed: the scope node stops the mount on every connect. Seen in part on 15 December (the mount stayed still when its power came back); the cable-drop drill was not run. Keep hands off the USB cables while anything runs. |
| A hand push probably tugged the mount's serial cable: the adapter left the USB bus for under a second, and the link came back by itself. | Open, hardware: strain relief on the cable. |
| With the mount switched off, the status showed none of the scope node's rows and read "nothing down". | Spec 073 landed. Re-tested on 15 December: the mount's row read down, and the node's rows were up at once. |
| After a mount reset and a fresh sync, the Mount row still asked for a sync. | Spec 073 landed. Not yet re-tested at the telescope. |
| **Into the trees.** The second sync and one GoTo both headed for trees and had to be stopped; nothing keeps a slew out of a blocked part of the sky. Stop's reply also lacked the `acknowledged` field its description promises. | Keeping out of the trees: open, no spec yet; on 15 December the second sync again swung into the trees. Stop's reply: spec 076 landed, re-tested on 15 December. |
| The line-up wants Track off, but at 1,800 mm a 2 s frame trails about 55 px: 12 of 12 frames did not solve. 500 ms frames worked. | Spec 076 landed: the line-up shortens a frame that would trail, and says so. Re-tested on 15 December (2000 ms asked, 607 ms used). |
| With both optics new, the setup checklist ticked focus and the line-up at once from records kept from earlier nights. | Spec 075 landed. Re-tested on 15 December: both steps reopened, saying the optics changed. |
| **Focus checks.** The check compared with an older record, not the night's own, and ran at 1 s whatever the camera was set to. A corner tile picked for a one-off reading was still the focus region when the M42 run began; the run's check read 6.35″ and paused the run. | Spec 075 landed. Re-tested on 15 December: the run's check read at 5 s against that night's record, and a corner tile changed nothing kept. |
| The Tools page's star zoom was hard to focus by. | Spec 075 landed with a focus view. Re-tested on 15 December: the owner focused with it. |
| Steering cut 15 s subs to 7.5 s, to hold field rotation over the hour ahead, while the page and the tools said `limited` false. | Spec 074 landed: a stack says when its subs are shortened, and judges the limit over its own span. Re-tested on 15 December: 25 s subs ran full length, though one readout still showed 12.5 s. |
| **Track ended by itself at 10:41 PM, mid-stack,** with the reason `link_lost`. The stack ran on untracked for 4 minutes: 38 subs, of which 2 stacked, 9 did not solve and 27 had too few stars. The journal had no line about it, and nothing told the observer. One mount exchange that stalled for about a second is probable, not proven. | Spec 073 landed: Track rides out a short mount fault, names every ending, and pauses a stack while it is down. Not yet re-tested at the telescope: the fault drills were not run on 15 December. |
| With steering off, soft subs fell on the sawtooth's jumps. The review read the jumps as probably Track's 10″ dead zone at work. | Spec 074 landed: the dead zone follows the finder camera's measured noise (2.51″ on 15 December). No like-for-like re-test is recorded. |
| In the exposure ladder's last step the console's own Track reading jumped to 104″, and a sub sat about 130″ from the stack's first frame. A later review traced it to Track holding an aim point that no longer matched the imaging camera's centre as M45 climbed. | Spec 074 landed: Track holds the imaging camera's measured centre. Re-tested on 15 December: Track took a new aim and glided from 254″ to 6″ in about 80 s. |
| At 0.5 s, 18 of 62 subs were dropped as `behind`: each took about 3.5 s to process. | Known; no change planned: keep to 5 s subs. |
| The Image page's Focus row showed the focus record to 15 decimals. | A page fix that rounds it merged on 9 December. |
| Every mount connect warned that firmware below 3.39 may not track smoothly, though 2.09 is the newest Sky-Watcher lists for this kind of board. | Spec 076 landed: a note, not a warning. Re-tested on 15 December. |
| A hand push did not move the console's counted position. | By design: the mount's own encoders are off, and Track follows a push by solving. No change. |

## Not on record

- **The exposure ladder's result.** On M45, steps from 5 s to 30 s showed stars trailed one way
  across the frame at 25 and 30 s, mostly along altitude. Only one sub per step was measured,
  and most of the softening at 15 and 20 s was probably the haze arriving. A later review also
  found that the subs, not the finder camera, were steering through every step, under a stale
  aim point. What caused the trails is not settled.
- **Which path ended Track at 10:41 PM.** Two paths in the code end Track with the same reason,
  and neither wrote a journal line.
- **Track's rate commands.** The journal records none.
- **Flats and vignetting.** No flats were taken, with or without the corrector.
- **The corrector at its intended spacing**, and the tube's balance with it.
- **Not run:** preview frames on another page, **Track here** on the Image page, and the
  phone's night colour check.
