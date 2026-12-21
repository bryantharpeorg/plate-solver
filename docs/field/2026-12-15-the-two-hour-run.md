# The two-hour run: M42 on its own clock

15 December 2026, from about 6 PM to 6:41 the next morning, on the driveway in town. An imaging
run on M42 ran its full 2 h 20 min and stacked every sub, five other targets shared the night, and
at 3:24 AM the laptop restarted itself for a Windows update. An AI assistant on a laptop, over MCP,
drove much of the night through the console; this report leaves out addresses, network names, the
site and tokens.

It rests on the night's own log and on the after-action note written the next morning. Where the
two differ, it follows the after-action note.

## The rig that night

| Part | What was used |
|---|---|
| Telescope and mount | Sky-Watcher 400P (16-inch) SynScan GoTo Dobsonian, motor controller firmware 2.09. A coma corrector was on from setup until 7:02 PM, and nothing was measured through it. The rest of the night was on the bare 400P. |
| Telescope's computer | Raspberry Pi 5 running the scope node and the console together ([hardware](../hardware.md#raspberry-pi-5-rig)), on the build of 12 December: specs 073 to 076. Nothing new was installed that night. |
| Finder camera | ZWO ASI120MM Mini behind a 40 mm guide scope with a 0.5x reducer: a 2.61° field. Exposure and gain on auto. |
| Imaging camera | ZWO ASI071MC Pro at the 400P's 1,800 mm, 0.5475″ a pixel. 5 s subs at gain 90 unless a line says otherwise. |
| Control | An AI assistant on a laptop, over MCP. The owner was at the telescope for the evening, then indoors until the morning. |

## What worked

### The two-hour run on M42

- **It ran to its limit.** It started at 9:19 PM with 2 h 20 min on its own clock, ended itself on
  that time limit at 11:40 PM, and saved its stack. It took 48 s from the call to the start of
  stacking.
- **Every sub stacked.** 1,194 of 1,194 five-second subs, none dropped: 5,970 s, just under
  1 h 40 min of light.
- **Nothing stopped it.** No pause, no drop of Track, and no hand at the telescope.
- **Track.** The console's own reading of the distance from the target was typically 3.3″, 90 % of
  the time under 8.5″, and 12.9″ at worst. M42 did not cross due south during the run.
- **Focus.** The run's focus check at the start read 6.79″, slightly soft, and the run went on by
  itself. The stack's median focus was 5.69″; the last sub read 4.93″.
- **The finder camera** saw 35 stars at the start, 33 after an hour and 32 at the end. The field
  turned 30.6° during the run.
- **The telescope's computer** read 51.6 °C at 9:45 PM and was not throttled.

It needed a second start. The first start ended itself before its first sub, saying the telescope
had been pushed away from M42. Nobody is known to have touched it. Its first imaging solve was 614″
off, and the after-action note's best guess is that the run's own centring move was taken for a
push; that path through the code was not proven. Once three agreeing imaging solves had replaced
the aim point and Track was turned off, the same call ran as above.

### What was imaged

5 s subs at gain 90 unless noted. "Stacked" is the console's own count; "taken" includes the subs
it dropped. Each run was started on its own: the imaging plan (spec 077) was not built yet.

| When | Target | Stacked / taken | Stacked light |
|---|---|---|---|
| 7:40 to 7:43 PM | M77, 25 s subs | 6 / 7 | 2 min 30 s |
| 7:47 to 8:10 PM | M77 | 192 / 195 | 16 min |
| 8:26 to 8:57 PM | M74 | 259 / 260 | 21 min 35 s |
| 9:19 to 11:40 PM | M42 | 1,194 / 1,194 | 1 h 39 min 30 s |
| 11:40 to 11:43 PM | Flame Nebula (NGC 2024) | none: three starts failed | none |
| 11:45 PM to 1:32 AM | M78 | 187 / 939 | 15 min 35 s |
| 1:33 to 3:59 AM | Thor's Helmet (NGC 2359) | 1,087 / 1,242 | 1 h 30 min 35 s |

Three short M74 tests between 8:21 and 8:25 PM are left out. After the M42 run, with the owner's
agreement and nobody at the telescope, the assistant moved the telescope from target to target.
M78 was its own substitute for the Flame Nebula, started before it asked the owner. It stopped M78
about 15 minutes early, after only 19 subs had stacked in half an hour (see the wobble below).
Thor's Helmet ended itself on its time limit at 3:58:59 AM, after the laptop's restart had cut the
assistant off (below).

### Other checks that passed

- With the aim point measured on M74, the first frame on M77 was 251″ off centre. After three
  agreeing imaging solves the aim point was replaced, and Track glided from 254″ to 6″ off in about
  80 s, with no snap. The next frame was 1″ off. Centre was never used.
- On M77, 25 s subs each ran their full 25 s, and 6 of 7 stacked.
- When a frame washed out, the finder camera's auto gain halved its gain, four times, and it solved
  again within a minute of reaching open sky.
- Stop over MCP was acknowledged, and the mount was still 4 s later.
- A line-up frame asked for at 2,000 ms ran at 607 ms, and the reply said why: at 2,000 ms the stars
  would trail too far with Track off.
- A failed imaging solve now names the solver's log and gives its text.
- Focus checks were judged against that night's own focus record. The owner focused the imaging
  camera with the focus close-up, to a best of 6.5 to 6.9 px (3.6 to 3.8″).
- With the mount switched off, its status row said so at once: `Not answering · check its power
  and its cable`.

### The checklist

Of the night's 24 checks, 15 passed, none failed, 2 were seen in part and 7 were not run.

| Result | Checks |
|---|---|
| Passed (15) | The two-hour run. The missing-mount check (spec 073). Track holding the imaging camera's centre, its readout and 25 s subs (074). Four focus and optics checks (075). Five small-fault checks (076). The second sync, on its second try. |
| Seen in part (2) | The stop when the mount reconnects (073): the mount stayed still when its power came back, but there was no replug test and the stop has no journal line of its own. One optics check (075). |
| Not run (7) | Four cable-pull drills (073), skipped on the owner's call. The balance check. Darks and an offset frame. The crash test. |

## Problems found, and what has happened since

The telescope's computer took a new build on 20 December, its first since 12 December. That
build has not had a night under the sky, so nothing merged after 12 December has been tried at
the telescope.

| Found | Since |
|---|---|
| **Track wobbled after due south.** On all three targets that crossed due south, Track wandered 30 to 80″ off target, by the console's own reading, starting 6 to 7 minutes after the crossing. Before the crossing, none of 243 minute readings was over 20″. On M78 the wobble kept coming back until the run was stopped, and cost most of that run's second hour. The cause is not proven: nobody has reproduced it off the rig. | Spec 093 (reversal and doubted aim), written for this, landed on 20 December. Not yet tried under the sky. |
| **The first M42 start ended itself as pushed**, before its first sub, with nobody known to have touched the telescope (above). | Spec 093 landed on 20 December: a run does not step on an aim it doubts. Not yet tried under the sky. |
| **Nobody could park the telescope.** At 3:24 AM a Windows update restarted the laptop and cut the assistant off. The Raspberry Pi 5 finished Thor's Helmet alone, but Track stayed on after the run and followed the target down until it ended itself at the 15° minimum altitude, between 6:14 and 6:15 AM. The owner parked the telescope at about 6:40 AM. | Windows updates on the laptop were paused before the 19 December night. Spec 077, an imaging plan that rests the telescope with Track off at the end of the night, landed on 18 December, and 092, its safety and endings, on 20 December. Neither is at the telescope yet; on 19 December single runs still ended with Track on. |
| **Three starts on the Flame Nebula failed** with `no frame solved after settling`. Alnitak was a saturated disc in the finder camera's frame. Frames solved again within about 10 s of each failure, so the GoTo gave up a little early. M78, 2.5° from Alnitak, worked first time. | Open. |
| **The altitude axis slipped driving down**, moving 62 % and 78 % of the commanded move, and held driving up. The tube had not been rebalanced after the coma corrector came off. | Fixed at the telescope that night: tightening the altitude bearing brought both ways to 99 to 100 %. The balance itself was not checked, then or on 19 December. |
| **The finder camera's aim point moved with altitude.** It agreed within about 30″ at M42 and M77, and sat about 10′ away at M74, high up. | Open. Spec 093 makes a run wait rather than act on an aim it doubts; the shift itself is not explained. |
| **M78 lost 744 of 939 subs** as not solved: its dust probably leaves too few stars in a 5 s sub. Stacking needs every sub to solve, with no fallback such as matching stars against the reference. | Open. |
| **The first try at the second sync swung 124° the wrong way**, into trees, and failed. | Open. |
| **Asking for 10 s subs gave 5 s ones**, although the steering's limit was 9.7 s. | Open. Seen again on 19 December: 25 s asked, 12.5 s taken. |
| **With the imaging camera unplugged**, its status row still said `Ready`. | Open. |
| **A tree in the finder camera's view** reads only as `no frame solved`. | Open. |
| **The steering's `would_take_s` said 12.5 s** while the 25 s subs ran their full length. | Open. |
| **The MCP message bar** takes a full row, and Close hides only the current message. The owner asked for it smaller, and for a way to hide it for good. | Open. |

## Not on record

- **The cable-pull drills** of spec 073, skipped on the owner's call. Recovery from a pulled cable
  is still unproven at the telescope.
- **The crash test.** It was run, and passed, on 19 December.
- **The tube's balance** after the coma corrector came off.
- **Darks, an offset frame and flats.** The camera came off the telescope the next morning, so the
  night has no flats.
- **Dew**, which was never checked by eye. From 3:47 AM, with the telescope lower, the finder
  camera's star count came and went: trees or dew, not known.
- **Track through due south with no stack running**, which the after-action note asks for next, to
  narrow the wobble down.
