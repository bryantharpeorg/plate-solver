# Regression test plan

What shows that the whole system still does what it is for: the console, its page, the chat's
tools, the scope node, the mount and the cameras, together, through a night. It is meant to be
repeated, after a large change to the page or the console, before a new version goes to the
telescope, and once more when it is there.

The tests that every change has to pass ([ENVIRONMENT.md](../ENVIRONMENT.md)) look at one part at
a time, or at several of them for seconds. These checks take minutes. They use the page as a
finger does and the chat's tools as the chat does, they pull the plugs a night pulls, and they
measure: how close, how long, how many. Every figure has a limit, and is shown beside the one
from the run before.

## In short

| Where | What it needs | How long | Command |
|---|---|---|---|
| Simulated telescope, and the bench | Nothing | 15 minutes, once it is built | `scripts/regression.sh` |
| The telescope, only looked at | It is switched on | 2 minutes | `scripts/regression.sh --telescope ADDRESS` |
| The telescope by day, covers on | Somebody beside it | 20 minutes | `MAY_MOVE=yes scripts/regression.sh --telescope ADDRESS look motion` |
| The telescope under the stars | Somebody beside it, a clear sky | 1 hour | `MAY_MOVE=yes MAY_REST=yes scripts/regression.sh --telescope ADDRESS` |
| By hand | You | Beside the last one | [The list below](#by-hand) |

The checks are in [`crates/finder/web/regression`](../crates/finder/web/regression). The first run
on a computer needs what the page's browser tests need: Node.js, `npm ci` in `crates/finder/web`,
and Playwright's Chromium.

A run ends with a table: each check, good or bad, with its figures and limits. It is kept as text
and as data in `crates/finder/web/regression-results`, which isn't committed, and the next run on
the same telescope is compared with it. `REGRESSION_RESULTS=DIR` keeps it somewhere else.
What a check that went wrong saw is in `crates/finder/web/test-results/regression`: the page,
step by step, and what the console said.

## What proves what

Five layers, each nearer to a real night than the one before. What an earlier one can show isn't
left to a later one: a clear night is too short for that.

| Layer | Real in it | Not real |
|---|---|---|
| 1. Tests on every change | Each part's rules | Nearly everything around that part |
| 2. Simulated telescope | Console, page, chat, solver, scope node's service, all motor commands | Sky, optics, both cameras, time that a night takes |
| 3. Bench | Console and scope node as two programs, and a serial line between them and the mount's board | The board, which is emulated; the sky, which is drawn |
| 4. The telescope by day, covers on | The mount, its motors, the network, the computer it all runs on | The sky, which is drawn from where the mount says it stands |
| 5. The telescope under the stars | Everything | |

| What has to work | 1 | 2 | 3 | 4 | 5 | Checks |
|---|---|---|---|---|---|---|
| Every screen opens on a phone, upright and sideways, and on a laptop; nothing is cut off, no light but red, no order given by itself | ● | ● | | ● | ● | `look` |
| The console answers all that the page asks, quickly; all parts are up; its clock is right | ● | ● | | ● | ● | `look` |
| The chat has all its tools, and those that only read have an answer | ● | ● | | ● | ● | `look` |
| Finished photographs open | ● | ● | | ● | ● | `look` |
| A first evening with nothing but taps: place, focus, target, photograph, next target | ● | ● | | | by hand | `evening` |
| What the chat does is on the open page, and the other way round | ● | ● | | | ● | `evening`, `stars` |
| The finder camera sees the sky, and goes on seeing it | ● | ● | ● | ● | ● | `motion` |
| It goes to a target and ends close to it | ● | ● | ● | ● | ● | `motion`, `stars` |
| It holds a target | ● | ● | ● | ● | ● | `motion`, `stars` |
| Stop: on the way, while it follows, while the chat turns an axis | ● | ● | ● | ● | ● | `motion` |
| An arrow moves it one step | ● | ● | | | ● | `motion` |
| It refuses what is too low | ● | ● | ● | ● | ● | `motion` |
| The camera is focused, and the check says so | ● | ● | | | ● | `stars` |
| It brings a target into the middle of the photo | ● | ● | | | ● | `stars` |
| A photograph, from the order to the saved picture | ● | ● | | | ● | `stars` |
| A list: from one target to the next, both pictures saved, the telescope put away | ● | ● | | | ● | `stars` |
| It gets light: the picture is saved, the telescope put away, the cooler off | ● | ● | | | by hand | `faults` |
| Pushed by hand: it goes back in a photograph, and otherwise holds the new place | ● | ● | | | by hand | `faults` |
| Clouds; a camera out of focus | ● | ● | | | | `faults` |
| Two devices at once; a phone that loses the network | ● | ● | | | by hand | `faults` |
| The console's power is cut in the middle of a list | ● | ● | | | | `faults` |
| The imaging camera is unplugged; it is busy when a list begins | ● | ● | | | | `faults` |
| The link to the scope node, or the mount, is silent for 6 seconds: it goes on by itself | ● | ● | | | | `faults` |
| The link is gone for 20 seconds: it says so, and one press goes on | ● | ● | | | | `faults` |
| The mount loses its power | ● | ● | ● | | | `faults`, `programs` |
| The cable is out of the mount for a few seconds: it goes on by itself | ● | | ● | | | `programs` |
| The cable is out of the computer: it stops, and says so | ● | | ● | | by hand | `programs` |
| The console is killed while the mount turns: the mount stops | ● | | ● | | | `programs` |
| The scope node is killed, or told to end, while the mount turns | ● | | ● | | | `programs` |
| These checks themselves: they only look unless told otherwise, leave a busy telescope alone, end with Stop, and leave all as it was | | ● | | | | `manners` |

## On the simulated telescope and the bench

```sh
scripts/regression.sh
```

It builds this source first, page included. Each fault has a console and a telescope of its own,
and what they kept is removed if the check was good. Several run side by side; if they are slow,
the figures that are times get worse, so leave the computer some room. Part of it runs by its
name, and `-g` picks one check:

```sh
scripts/regression.sh faults -g "power cut"
```

## On the telescope

The telescope is never moved without being told that it may be:

| Setting | What it allows |
|---|---|
| none | Looking only. No order is sent, and the page is stopped from sending any. |
| `MAY_MOVE=yes` | It goes to two targets, follows them, takes an arrow's step, is stopped, and photographs. |
| `MAY_REST=yes` | At the end of the list it is put away, where a list always puts it. |

- `ADDRESS` is the one the page is opened with. If the console wants a device to be paired first,
  go to it through a tunnel, as `http://127.0.0.1:PORT`:
  `ssh -N -L 18080:127.0.0.1:8080 USER@HOST`.
- The checks refuse to begin while the telescope is doing something, following a target included,
  and end nobody's photograph.
- They note what it was set to, and put that back: the target, the camera's settings, the list. A
  list with photographs of its own isn't touched, and the check of a list is left out then.
- The first check that goes wrong is the last one. It may be a cable that has caught, or somebody
  who has pressed Stop: nothing moves again before you have looked. Then go on with the others by
  their names.
- If the checks themselves are killed, or lose the console, nothing is put back, and the telescope may
  still be following: press Stop. The next run that may move it says so and doesn't begin, as you
  may have set it otherwise since. `LEFT_OVER=restore` puts back what the first one found, and
  `LEFT_OVER=forget` leaves all as it is.
- They never set what would cost a new focus or a new line-up. If one is missing, make it first.
- The two targets are chosen by the hour, between 30° and 70° up and at least 15° apart.
  `TARGETS=M42,M45` names them. `AZIMUTHS=90-200` keeps them out of the trees: from which
  direction to which, clockwise.

**Stop it at any time** with the page's Stop on a phone, or the mount's switch: the check that is
on goes wrong, and with that the run ends. `Ctrl-C` ends it as well. Either way the telescope is
stopped and set back on the way out.

`scripts/regression.sh manners` shows that these promises are kept. It lets the same checks loose on
a simulated telescope that they take for a real one.

### By day, with the covers on

It shows that motors, network and computer do what they should, before a night depends on it.
The stars are drawn from where the mount says it stands
([Drawn sky](../crates/finder/README.md#drawn-sky-on-the-real-mount)).

1. Mirror cover and finder cap on. They stay on until the end: the console believes that it is
   night, so **the covers are the only thing between the mirror and the Sun**.
2. Room for the tube to turn, and nobody pushes it: a push isn't seen in this mode.
3. Set the tube level with a level, or read its altitude.
4. End the console that runs at the telescope. Two at once would each keep the other from
   stopping the mount.
5. Start it with a sky of its own; the hour is one at which your two targets are up:
   `finder --mount-sky --tube-alt 45 --mount-sky-night 2026-01-16T02:00:00Z --covers-on`.
   It keeps its own session, and is paired with the scope node once.
6. `MAY_MOVE=yes scripts/regression.sh --telescope ADDRESS look motion`
7. End it, and start the usual console again. The page has to say where the telescope points only
   once it has seen the sky.

### Under the stars

Once the telescope is lined up and focused, as on any evening, with somebody beside it:

```sh
MAY_MOVE=yes MAY_REST=yes scripts/regression.sh --telescope ADDRESS
```

### By hand

What only a hand can do, or what nobody should do to a telescope by itself. A tick and the figure
beside it are enough.

| | Do | It is right if |
|---|---|---|
| 1 | Begin the evening on the phone, with nothing but taps, up to a photograph | Every step says what to do next, and you never need the chat |
| 2 | Push the tube two degrees while it follows | It follows from the new place, and says so |
| 3 | Push it during a photograph | It goes back by itself within two minutes and photographs on |
| 4 | Pull the mount's USB cable out of the computer for five seconds while it follows, and plug it in | It stands still and says that the mount stopped answering, or that it lost power and came back. Once it has seen the stars, one press has it follow again |
| 5 | Put the phone in flight mode for a minute during a photograph | The page says that it can't reach the telescope, and is right again by itself |
| 6 | Walk to the end of the garden with the phone, and press Stop there | The telescope stands still at once |
| 7 | Leave a list on till the end of the night | In the morning the pictures are there, the telescope is put away and the cooler is off |

## Before a new version goes to the telescope

1. Its pull requests are merged, so layer 1 has passed.
2. `scripts/regression.sh` on that version, all good. A figure that is much worse than the time
   before is looked into, even if it is within its limit.
3. Install it, and look at it: `scripts/regression.sh --telescope ADDRESS`.
4. If it changes anything that moves the mount: by day with the covers on.
5. On the first clear night the checks under the stars, before the night's own targets.

After a change of the size of the redesign, all five, and the list by hand.

## The limits

A check is good if its figures are. For the simulated telescope the limits are close to what it
always does, so that a small step back shows. For the real one they come from real nights
([November and December 2026](README.md#start-here)):

| What | Real nights | Limit |
|---|---|---|
| Off the target after a GoTo, by the finder | 5–57″ | 60″ |
| Off the target after centring, by the camera | | 180″ |
| Off the target while it follows, mostly | 2–5″ | 15″ |
| It swings by, while it follows | 2–5″ | 20″ |
| Still after Stop | within 4 s | 4 s |
| Photos kept, of 12 | 80–100 % | 80 % |
| Stars, by the focus check | 4.4–6.7″ | 8″ |
| Finder photos that show where it points | | 90 % |

The limits stand beside each figure in the checks. Change one only for a reason that you can
write beside it, never to turn a check good.

The simulated mount's gears have eighteen minutes of arc of play, many times what the real ones
have. A correction can get lost in it, and the console then says that something slips. There the
checks send it off once more; on the real one that is a fault.

## Whether the checks notice

A check that can't fail proves nothing. When these were written, faults were put into a copy of the
program, or of the checks, on purpose, one at a time:

| Put in | Caught by |
|---|---|
| Stop does nothing, in the console or on the page | `motion`: Stop while it follows |
| It goes 6′ beside every target, and says that it is there | `motion`: it holds a target; `stars`: into the middle |
| The scope node doesn't miss a console that is gone | `programs`: the console is killed |
| Following isn't taken up again after a short outage | `programs`: the cable is out of the mount |
| A list isn't taken up again after a power cut; the camera isn't set as before | `faults`: a power cut |
| The telescope isn't put away; the cooler stays on; the picture is missing | `stars`: a list of two |
| A list goes on into the light | `faults`: it gets light |
| The press that goes back to the target does nothing | `faults`: the link is gone for 20 seconds |
| The page doesn't ask again once its network is back | `faults`: a phone without a network |
| One screen breaks | `look` |
| The checks move the telescope unasked, end somebody's photograph, go on after Stop, or don't put back the target or the list | `manners` |

Two of them weren't noticed at first, the wrong place and the cooler, and those checks now measure it.
One changed nothing: with the first guard against going too low taken out, the ones behind it
still refused. Do the same with a new check: see it go wrong once.

## What it doesn't show yet

- **A whole night.** The longest check takes twelve minutes. What grows over hours, such as memory,
  the disk and the log, isn't looked at.
- **The solver for the main camera on real photos.** The simulated telescope answers for ASTAP.
  Only layer 5 uses it.
- **Two versions on one folder.** That an older console still opens what a newer one has kept, when
  you have to go back, is tried by hand.
- **The page's own recorded answers.** Its unit tests use answers of the console that were recorded
  once. Nothing notices when the console says something in other words since.
- **Going on by itself after a longer outage.** Following is given up when the link or the mount is
  gone for more than ten seconds, or when the mount was switched off. A photograph then waits for a
  press, and a list goes on to its next target after ten minutes.
- **Darks and flats from the page,** a full disk, the Moon and the planets, and a base that was
  moved during the night.
- **A photo that shows good stars.** These checks count what was kept, and measure where it points.
  Whether the picture is a good one, somebody has to see.
