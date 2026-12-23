#!/usr/bin/env python3
"""Fill in the numbers of the scope page's sights, and pack a star field for each one.

Usage:
    python3 scripts/data/sky-extract.py <Tycho star database.npz> [<Hipparcos one.npz>]

Rewrites two files in crates/finder/web/src/scope/sky/: the rows of sights.ts, whose first
five columns are written by hand and kept, and all of fields.data.ts. The README.md there
says where the data comes from and how to make the star database. Needs numpy. The output is
the same for the same input.
"""

from __future__ import annotations

import base64
import csv
import json
import re
import sys
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[2]
TABLE = REPO / "crates/finder/data/openngc.csv"
SKY = REPO / "crates/finder/web/src/scope/sky"
HIPPARCOS = REPO / "reference-solutions/cedar-solve/tetra3/data/default_database.npz"

KINDS = {
    "galaxy": ("G", "GPair", "GTrpl", "GGroup"),
    "nebula": ("Neb", "HII", "EmN", "RfN", "DrkN", "Cl+N"),
    "cluster": ("OCl", "*Ass"),
    "globular": ("GCl",),
    "planetary": ("PN",),
    "remnant": ("SNR",),
    "star": ("**", "Other"),
}
KIND_OF = {code: kind for kind, codes in KINDS.items() for code in codes}

# What the table lacks or plainly has wrong, by id: first the widths of clusters, in arcminutes.
# It gives their crowded middles, under four fifths of the accepted width. Counted in Tycho, the
# open ones stand out from the sky around them about this far across or farther, where they have
# enough stars to count.
WIDTHS = {
    # Open clusters. The table's ring around NGC 457 leaves the Owl's eyes outside.
    "M6": 25, "M7": 80, "M11": 14, "M18": 9, "M21": 13, "M23": 27, "M25": 32, "M26": 15, "M29": 7,
    "M34": 35, "M36": 12, "M37": 24, "M38": 21, "M39": 32, "M41": 38, "M46": 27, "M47": 30, "M48": 54,
    "M52": 13, "M93": 22, "M103": 6, "NGC 457": 20, "NGC 663": 16, "NGC 752": 75, "NGC 7789": 25,
    # Globular clusters.
    "M2": 12.9, "M9": 9.3, "M10": 15.1, "M12": 14.5, "M19": 13.5, "M22": 24, "M28": 11.2, "M53": 12.6,
    "M54": 9.1, "M55": 19, "M62": 14.1, "M68": 12, "M72": 5.9, "M75": 6, "M80": 8.9, "M107": 10,
}

# Visual magnitudes, where the table has none or one that is out by half a magnitude or more. It
# falls back on blue ones, which run fainter.
MAGNITUDES = {
    "M9": 7.7, "M10": 6.6, "M12": 6.7, "M14": 7.6, "M19": 6.8, "M22": 5.1, "M26": 8, "M35": 5.1,
    "M58": 9.7, "M61": 9.7, "M62": 6.5, "M69": 7.6, "M70": 7.9, "M71": 8.2, "M84": 9.1, "M88": 9.6,
    "M91": 10.2, "M98": 10.1, "M106": 8.4, "M107": 7.9, "NGC 253": 7.2, "NGC 1365": 9.6,
    "NGC 2261": 9, "NGC 2362": 4.1, "NGC 4438": 10.2, "NGC 4565": 9.6, "NGC 6543": 8.1,
    "NGC 6826": 8.8, "IC 342": 8.4,
    # Groups with no magnitude of their own: these take that of the brightest in each.
    "C 14": "NGC 869", "HCG 92": "NGC 7320",
    # None for these nebulae. The table has that of the cluster or the star inside, or of light
    # spread so thin that a number says nothing of how bright it looks.
    **dict.fromkeys((
        "NGC 1499", "NGC 2239", "NGC 6888", "NGC 6960", "NGC 6992", "NGC 7000", "NGC 7023", "NGC 7380",
        "NGC 7635", "IC 405", "IC 443", "IC 1805", "IC 1848", "IC 5070", "IC 5146",
    )),
}

# The rest. Sizes are in arcminutes, long side first; the name of something else means its size.
FIXES: dict[str, dict] = {
    # Two stars 52" apart, and four within 3'. The table gives no size for either.
    "M40": {"size": (0.9, 0.9)},
    "M73": {"size": (2.8, 2.8)},
    # The accepted width, which holds nearly all its bright stars. The table's 150 is mostly sky.
    "M45": {"size": (110, 110), "pa": None},
    # The table lays it due east and west. Counted in Tycho, its crowd of stars leans this way.
    "M24": {"pa": 65},
    # Half again as wide as its light goes, which would make it larger than M87.
    "M89": {"size": (5.1, 4.7)},
    # Long nebulae the table gives no angle for, and one it makes too long.
    "M1": {"size": (6, 4), "pa": 125},
    "M8": {"pa": 90},
    "NGC 1499": {"pa": 115},
    "NGC 6888": {"pa": 45},
    # Nebulae the table gives as their cluster, their core or a sliver.
    "M16": {"size": (35, 28)},
    "M78": {"size": (8, 6)},
    "IC 1396": {"size": (170, 140)},
    "NGC 1977": {"size": (20, 10)},
    "NGC 2264": {"size": (40, 40)},
    "NGC 7000": {"size": (120, 100)},
    "NGC 6334": {"size": (35, 20), "kind": "nebula"},  # filed as a supernova remnant
    # Sharpless's widths, from section 2 of docs/research/2026-12-21-mosaics.md.
    "IC 1805": {"size": (150, 150)},
    "IC 1848": {"size": (120, 60), "pa": 90},
    # The table's own Rosette Nebula is NGC 2238, off to one side. NGC 2239 is the cluster in
    # the middle of it, which is the place to point.
    "NGC 2239": {"size": "NGC 2238"},
    # The Veil is a ring. The table files the whole ring's size under its western arc, which
    # runs north to south there; the eastern arc runs from NGC 6992 down to NGC 6995.
    "NGC 6960": {"size": (70, 15), "pa": 175},
    "NGC 6992": {"pa": 160},
    # Under half as long as they are in any picture.
    "M76": {"size": (2.7, 1.8)},
    "M108": {"size": (8.7, 2.2)},
    "NGC 6302": {"size": (3, 1)},
}

MOST_STARS = 140
ROWS = re.compile(r"(?<=const ROWS: Row\[\] = \[\n).*?(?=^\];$)", re.S | re.M)


def console_id(row: dict[str, str]) -> str:
    """What the console calls an object: M42, NGC 253, B 33."""
    return row["messier"] or re.sub(r"^([A-Za-z]+)0*", r"\1 ", row["name"])


def table() -> dict[str, dict[str, str]]:
    with TABLE.open(newline="", encoding="utf-8") as fh:
        return {console_id(row): row for row in csv.DictReader(fh, delimiter=";") if row["type"] != "Dup"}


def number(value: float | str | None) -> float | int | None:
    if value in (None, ""):
        return None
    value = round(float(value), 5)
    return int(value) if value.is_integer() else value


def size_of(row: dict[str, str]) -> tuple[float, float]:
    """Long side, then short. The table gives round things only one."""
    return float(row["major_arcmin"]), float(row["minor_arcmin"] or row["major_arcmin"])


def fill(row: list, objects: dict[str, dict[str, str]]) -> list:
    """One sight's row: its five columns written by hand, then the table's."""
    by_hand, id = row[:5], row[0]
    if id not in objects:
        raise SystemExit(f"{id}: not what the console calls anything in its table")
    found, fix = objects[id], FIXES.get(id, {})
    size = (WIDTHS[id], WIDTHS[id]) if id in WIDTHS else fix.get("size") or size_of(found)
    if isinstance(size, str):
        size = size_of(objects[size])
    mag = MAGNITUDES.get(id, found["mag"])
    if mag in objects:
        mag = objects[mag]["mag"]
    kind = fix.get("kind", KIND_OF[found["type"]])
    numbers = (found["ra_deg"], found["dec_deg"], *size, fix.get("pa", found["pa_deg"]), mag)
    return [*by_hand, kind, *map(number, numbers)]


def flat(stars: np.ndarray, ra: float, dec: float, half: float) -> np.ndarray:
    """The stars around a place: how far east and north of it in degrees, and their magnitudes."""
    ra, dec = np.radians(ra), np.radians(dec)
    middle = np.array([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)])
    east = np.array([-np.sin(ra), np.cos(ra), 0])
    around = stars[stars[:, 2:5] @ middle > np.cos(np.radians(1.6 * half))].astype(float)
    x, y, toward = np.stack([east, np.cross(middle, east), middle]) @ around[:, 2:5].T
    return np.stack([np.degrees(x / toward), np.degrees(y / toward), around[:, 5]])


def field(ra: float, dec: float, half: float, bright: np.ndarray, faint: np.ndarray) -> bytes:
    """The brightest stars of a square field in four bytes each: 12 bits across, 12 up, 8 of magnitude."""
    bright, faint = flat(bright, ra, dec, half), flat(faint, ra, dec, half)
    # A star in both is taken from Hipparcos. A quick one can stand three arcminutes apart in
    # the two, because Tycho leaves it where it was in 1991, but its magnitude gives it away.
    apart = 3600 * np.hypot(*(faint[:2, :, None] - bright[:2, None, :]))
    alike = abs(faint[2, :, None] - bright[2, None, :]) < 0.1
    both = ((apart < 10) | (apart < 200) & alike).any(axis=1)
    x, y, mag = np.concatenate([bright, faint[:, ~both]], axis=1)
    inside = np.flatnonzero((abs(x) <= half) & (abs(y) <= half))
    chosen = inside[np.argsort(mag[inside], kind="stable")][:MOST_STARS]
    across, up = (np.round((v[chosen] / half + 1) * 2047.5).astype(np.uint32) for v in (-x, y))
    faintness = np.round((mag[chosen] + 2) * 16).astype(np.uint32)
    return (across << 20 | up << 8 | faintness).astype(">u4").tobytes()


def main(tycho: Path, hipparcos: Path = HIPPARCOS) -> int:
    objects = table()
    source = (SKY / "sights.ts").read_text(encoding="utf-8")
    rows = [json.loads(line.strip().rstrip(",")) for line in ROWS.search(source)[0].splitlines()]
    rows = [fill(row, objects) for row in rows]
    lines = "".join(f"  {json.dumps(row, ensure_ascii=False)},\n" for row in rows)
    (SKY / "sights.ts").write_text(ROWS.sub(lambda _: lines, source), encoding="utf-8")

    # Hipparcos has every bright star, and in the right place. Tycho goes deeper, but thins out
    # past magnitude 11.5: the odd star beyond 12 would only upset a field's scale.
    bright, faint = (np.load(path)["star_table"] for path in (hipparcos, tycho))
    bright, faint = bright[bright[:, 5] < 7], faint[faint[:, 5] < 12]
    out = [
        "// The stars around each sight, packed by scripts/data/sky-extract.py: not to be edited by hand.",
        "// For each, half the width of its square field in degrees, then its brightest stars in base64,",
        "// four bytes a star. fields.ts unpacks them; README.md says where they come from.",
        "",
        "// prettier-ignore",
        "export const FIELDS: Record<string, [half: number, stars: string]> = {",
    ]
    count = 0
    for id, _, _, _, _, _, ra, dec, long, *_ in rows:
        half = number(round(max(0.6, 1.1 * long / 60), 3))
        packed = field(ra, dec, half, bright, faint)
        count += len(packed) // 4
        out.append(f'  "{id}": [{half}, "{base64.b64encode(packed).decode()}"],')
    (SKY / "fields.data.ts").write_text("\n".join([*out, "};", ""]), encoding="utf-8")
    print(f"sky-extract: {len(rows)} sights, {count} stars", file=sys.stderr)
    return 0


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3):
        raise SystemExit(__doc__)
    raise SystemExit(main(*map(Path, sys.argv[1:])))
