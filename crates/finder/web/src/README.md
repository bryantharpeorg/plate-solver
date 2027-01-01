# The console's page

What the console serves at `/`. It uses the console's API as it is, and `api.ts` is the one file
that knows its addresses.

## What it is for

Somebody comes outside with a phone, starts up, focuses, lines up the eyepiece only if that is
needed, and then photographs a target or looks at one. The page should be as easy as asking an
assistant over MCP, without one. So it works out what comes next by itself, says it in one line
and offers one button for it.

## How it is put together

| File                          | What it does                                                                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `guide.ts`                    | Decides everything that is said and offered. The console's answers go in, a line and a button come out. It asks nothing and draws nothing, so its tests need no browser. |
| `console.ts`                  | The one copy of the console's answers. It asks for each in turn, more often while something happens, and not at all while nobody is looking.                             |
| `actions.ts`                  | What each button does, one thing at a time. Stop never waits for anything.                                                                                               |
| `gear.ts`                     | The telescope's parts: how each of them is, what to do about it with your hands, and what was set by hand elsewhere.                                                     |
| `dew.ts`                      | The dew heaters: every word about them, from the row behind the dots to what to do with your hands when the box is silent.                                               |
| `trouble.ts`                  | The one line that comes up by itself when something goes wrong, and that somebody has heard it.                                                                          |
| `several.ts`, `plan.ts`       | A night of several targets, and what each one gets of it.                                                                                                                |
| `during.ts`, `done.ts`        | What is said of a photograph while it grows, with what is wrong with its photos, and once it is over.                                                                    |
| `got.ts`                      | What each target of a night's list has got, and what happened on the way.                                                                                                |
| `mosaic.ts`, `finished.ts`    | A mosaic: its panels, what each one gets, how far it has got, and which of them were finished on another night.                                                          |
| `laid.ts`                     | What the console says of how a mosaic would lie: what is asked, how it is drawn, and the size of the clean picture.                                                      |
| `each.ts`                     | How each photo is taken: which lengths suit it, what is said of one that doesn't, and how those of the last photograph were taken.                                       |
| `bare.ts`, `alone.ts`         | What is no photograph to the console: a few minutes from where it stands, and one that puts the telescope away at its end. The page gives both the shape of one.         |
| `viewfinder.ts`, `framing.ts` | What the camera sees, before a photograph: which of its photos that is, what is said of it, and which place in the sky a finger on it means.                             |
| `aiming.ts`                   | The camera has one owner here: whoever needs it waits for the photo that is on its way. Also the viewfinder's own photos, and what the telescope does about them.        |
| `position.ts`                 | What a target is called: a place in the sky in plain writing, and the Moon by its name.                                                                                  |
| `eyepiece.ts`                 | What is said to somebody at the eyepiece, and what they can do from there.                                                                                               |
| `been.ts`                     | What it has been on tonight. By eye one looks at one thing after another, so the next one offered is another one.                                                        |
| `push.ts`                     | A night without motors: how far it still has to be pushed, and when it is there.                                                                                         |
| `pushed.ts`                   | The words for a telescope that a hand has moved, or that has let go of its target. The same at the eyepiece and at the camera.                                           |
| `swing.ts`                    | Which way round the telescope turns. It goes the long way where the short one would wind its cable too far.                                                              |
| `faint.ts`, `lastlook.ts`     | How long each photo takes while the camera is focused, and the last look over the whole field that ends it.                                                              |
| `glow.ts`, `pause.ts`         | Focusing beside a nebula that is too bright for it, and what to tell a photograph that can't check its own focus.                                                        |
| `refocus.ts`                  | Carries out what those four decide. Some of it only on the phone that began the focusing or the photograph.                                                              |
| `photographed.ts`             | Whether anything was photographed tonight, on any phone. Then nobody is asked for the focus once more.                                                                   |
| `darks.ts`                    | Darks and flats: which of them suit the photos, how far a set has got, and what is said of both.                                                                         |
| `collimate.ts`                | The collimation check on an artificial star: what is said of its ring, and what the hands are to do.                                                                     |
| `recording.ts`                | What the finder camera sees, kept for testing at home: how far that has got, and where it is.                                                                            |
| `width.ts`                    | Reads the star being focused, photo by photo, and tells a hand from the air.                                                                                             |
| `soft.ts`                     | The same for the finder camera's own focuser, from stars too soft for the console to find to the sharpest they get.                                                      |
| `finderline.ts`               | Lining up the finder camera by its screws: where the camera looks in its picture, whether the two meet, and what is said meanwhile.                                      |
| `upright.ts`                  | Which way is up in the finder camera's picture, and what to go by while its stars match nothing.                                                                         |
| `inview.ts`                   | What else is in that picture and worth a look, and where its name stands so that it lies on nothing.                                                                     |
| `address.ts`                  | Links that are about one thing, as the chat hands them out: what each of them opens.                                                                                     |
| `Scope.tsx`                   | Picks the screen for right now. A tap on a step only looks elsewhere for a while.                                                                                        |
| `look/`                       | The one frame every screen fills, its colours, how photographs are drawn, moved and cleaned up, a tap beside a thumb that rests there, and which second tap is no order. |
| `stages/`, `sheets/`          | The screens, and what lies over them: the dots, a page for each part, questions.                                                                                         |
| `stages/Collimate.tsx`        | The screen of that check: the latest photo of the ring, with a mark where the mirror's axis meets it.                                                                    |
| `parts/`                      | What both are made of.                                                                                                                                                   |
| `parts/runs.ts`               | The finished photographs on the telescope's computer: the list of them, and what each is called.                                                                         |
| `parts/shots.ts`              | Copies of them on this phone, whole, for when that computer is off: of each target the one with the most light, and all of the last day.                                 |
| `sky/`                        | Its own small sky, so that it needs no internet. It has a README of its own.                                                                                             |
| `test/`                       | The whole page, against answers recorded from the simulator (`nights.json`). What only a browser can tell is in `e2e/`.                                                  |

To try it without a telescope, run `npm run build`, then `cargo run -p finder -- --simulate`,
and open the address it prints.

## How it should look

- The picture comes first: the live view, the star, the photograph as it builds up. One sheet
  lies under it, and the sheet's top edge is a graph of what matters now.
- Ordinary type in ordinary sizes. No headlines, icons, tiles, badges or gradients.
- One wide button for what comes next, always in the same place. Everything else is small and
  grey. Red is for Stop, which is there while something moves or waits to: on every screen, and
  beside **Done** on whatever lies over it.
- Yellow marks what is live, and only that.
- Say what is happening in the words of somebody standing at the telescope, not the program's.
- Red light means only red, and nothing brighter than `#e00000`. A photograph has to be
  readable in it too, and shows its colors while **Color** is on.
- It is made for a phone held in one hand, down to 320 pixels wide, then for a laptop.

## A night's list

The console keeps one list, for every phone and for the chat, and nothing about it changes while
it is on. So **Change** and **Focus** hold it up: the photograph that is on ends with its picture
saved, the telescope stays where it is, and what is missing goes back on the list. **Carry on with
the night** goes on from there, after focusing by itself.

## Cleaning up a photograph

**Clean up**, on the photograph up close, takes the glow out of its sky and gives the stars their
own colours, and two lines set how bright it is and how dark its sky. The phone does all of it, from
the picture it already has. The console could draw that another way only while it is being taken, and
asked just as a photograph ends it would begin a new one, so the page never asks. How somebody wants
to see a target is kept on this phone, and a new target begins as the last one was left. The window,
the small copies and **Save picture** follow it, and what lies on the telescope's computer stays as
it is.

## What it leaves to others

The console can do more than this page shows, and the chat and the command line reach all of it:
solving a picture of your own, the numbers the steering goes by, a camera's inner workings,
figures that nobody at the telescope acts on. What goes beyond **Clean up** is done on a computer,
from the photos that are kept.
