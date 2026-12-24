# What is worth pointing at

The page brings its own list of targets and the stars around each one, so it needs no
internet. It uses them to suggest and to draw. The console still does the pointing, from its
own table.

| File             | What is in it                                                                           |
| ---------------- | --------------------------------------------------------------------------------------- |
| `sights.ts`      | The list: all 110 Messier objects and 64 others that climb at least 15° from 35° north. |
| `fields.data.ts` | Up to 140 of the brightest stars around each of them, packed.                           |
| `fields.ts`      | Unpacks a star field and draws it.                                                      |
| `planets.ts`     | Where the planets are, how bright and how large.                                        |
| `moon.ts`        | The Moon as a target: where it stands as seen from the telescope, and how much is lit.  |
| `lunar.ts`       | The sum behind that, as seen from the middle of the Earth.                              |
| `face.ts`        | Draws the Moon the way it looks tonight.                                                |
| `tonight.ts`     | Puts the list in order for a place, a time and a camera or an eyepiece.                 |
| `again.ts`       | When something that is out for tonight is up again.                                     |

`bright.data.ts` is made by another script, `crates/finder/web/scripts/make-bright.py`.

## The list

The choice of targets, their names, the two ranks (`look` and `shoot`) and the notes are
written by hand. The ranks are a judgement, not a measurement. `shoot` already allows for how a
thing fills a frame of 46 by 31 arcminutes, and `tonight.ts` makes up for a camera with another.
The console does not know every name used here, such as the Heart Nebula, so always send it the id.
`GLOWING` is written by hand too: the few with a middle so bright that the camera is better
focused beside them.

The rest comes from `crates/finder/data/openngc.csv` by script: the id, which is always what
the console itself calls the object, then its kind, place, size, position angle and
magnitude. The Rosette Nebula goes by NGC 2239, the cluster in the middle of it, because that
is where to point, and because the console answers NGC 2244 with that name too.

The table lacks some of these values, and others are plainly wrong for this use. It gives most
clusters the width of their crowded middle, and some nebulae the size of the cluster in them.
Where it has no visual magnitude it falls back on a blue one, which runs fainter. A little over
a hundred values are changed for that. `WIDTHS`, `MAGNITUDES` and `FIXES`, in
`scripts/data/sky-extract.py`, list each one and say why. The new widths and magnitudes are the
ones handbooks give, checked against the catalogues that come with Siril.

A magnitude is `null` when no number says how bright a thing looks: for a nebula whose light is
spread over degrees of sky, or where the table has only that of the cluster inside. The ranking
counts it as faint.

## The star fields

Each field is a square with the target in its middle, reaching 0.6° or 1.1 times the target's
long side to each edge, whichever is more. Stars brighter than magnitude 7 come from
Hipparcos, where it has them, and the rest from Tycho, which ends near magnitude 11.5. Away
from the Milky Way that leaves a field few stars: some have only eight.

A star is four bytes: 12 bits across, 12 bits up and 8 bits of magnitude in sixteenths, from
-2. The fields are a file of their own so that the page can start without them.

## The Moon

The console does not know the Moon. So the page works out where it stands and sends the telescope
to that place, and whenever the console names a place the Moon has stood at tonight, the page
calls it the Moon. Nothing has to be remembered for that, and every phone says the same.

`lunar.ts` adds up the largest terms of the usual series. Seen from the telescope the Moon is up
to a degree from where it is seen from the middle of the Earth, and `moon.ts` allows for that.
What is left is mostly less than an arcminute, a thirtieth of the Moon's own width. The Moon
moves on by half a degree in an hour, so the telescope is sent there again rather than told to
follow it.

## Making them again

`docs/solver.md` says where to get `tyc_main.dat`. With it, from the top of the repository:

```sh
cargo run --release -p database-generation -- tyc_main.dat tyc_1p6_1p85.npz \
    --min-fov 1.6 --max-fov 1.85 --epoch-proper-motion 2026.9
python3 scripts/data/sky-extract.py tyc_1p6_1p85.npz
```

Only the star table inside that database is used, but the narrow field matters: a database
for a wider one leaves out more of the faint stars. The Hipparcos stars are in the database
that comes with cedar-solve, under `reference-solutions/`.

To add a target, write a row in `sights.ts` with its first five columns and run the second
command. It fills in the others and packs the star field. Then run the tests:
`npx vitest run src/scope/sky`, from `crates/finder/web`.

## Credits and licences

- **Object data** is from OpenNGC by Mattia Verga (github.com/mattiaverga/OpenNGC), which is
  licensed under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). The list in
  `sights.ts`, with the changes described above, is shared under the same licence. OpenNGC
  itself credits NED, HyperLEDA, SIMBAD and the other sources listed in its README.
- **Star places and magnitudes** are from the Hipparcos and Tycho Catalogues (ESA, 1997). The
  Tycho here is the first catalogue of that name, not Tycho-2.
- **The Moon**: the terms are the largest of those in chapter 47 of _Astronomical Algorithms_ by
  Jean Meeus, which are taken from the theory ELP-2000/82 by M. Chapront-Touzé and J. Chapront.
- **Planets**: the orbits are JPL's approximate elements for 1800 to 2050, and the magnitudes
  follow the Astronomical Almanac's formulas.
