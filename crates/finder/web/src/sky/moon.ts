// The Moon as something to point at. The console doesn't know it, so this page works out where it stands among the
// stars and sends the telescope there, as it would to any other place in the sky.
import { direction, moon, separation, sidereal, sun, year2000, type Place, type Site } from "./astro";
import type { Sight } from "./sights";

/** What it goes by on this page. The console is told its place. */
export const MOON = "Moon";

const RAD = Math.PI / 180;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);
const wrap = (d: number) => ((d % 360) + 360) % 360;

const EARTH_KM = 6378;

/**
 * Where it stands for somebody at this place, on the axes the console goes by. It is so near that it looks up to a
 * degree lower from here than it would from the middle of the Earth.
 */
export function moonFrom(site: Site, unix: number): Place {
  const { ra, dec, far } = moon(unix);
  const overhead = sidereal(unix, site.lon);
  const seen = direction(
    far * cos(dec) * cos(ra) - EARTH_KM * cos(site.lat) * cos(overhead),
    far * cos(dec) * sin(ra) - EARTH_KM * cos(site.lat) * sin(overhead),
    far * sin(dec) - EARTH_KM * sin(site.lat),
  );
  return year2000(seen, unix);
}

/** From here on there is no line between light and dark to look along. */
const FULL = 0.97;
/** How much of it is lit, for its row: "63% lit". */
export const litWords = (lit: number) => (lit > FULL ? "Full" : `${Math.round(lit * 100)}% lit`);

/** Which way one place lies from another: degrees from north through east. */
const toward = (from: Place, to: Place) =>
  wrap(
    Math.atan2(
      cos(to.dec) * sin(to.ra - from.ra),
      sin(to.dec) * cos(from.dec) - cos(to.dec) * sin(from.dec) * cos(to.ra - from.ra),
    ) / RAD,
  );
/** Straight above the Sun's way through the sky. The Moon stands almost upright on that. */
const TOP: Place = { ra: 270, dec: 66.56 };
const MOON_KM = 1737.4;

/** The Moon as one of the sights. */
export function theMoon(site: Site, unix: number): Sight {
  const now = moon(unix);
  const across = (2 * MOON_KM * 60) / now.far / RAD;
  return {
    id: MOON,
    name: "The Moon",
    kind: "moon",
    ...moonFrom(site, unix),
    size: [across, across],
    pa: null,
    mag: -12,
    look: 3,
    shoot: 0,
    note:
      now.lit > FULL
        ? "Without shadows now. Look for the bright rays around Tycho"
        : "Look along the line between light and dark for its craters",
    moves: (at) => moonFrom(site, at),
    phase: { lit: now.lit, side: toward(now, sun(unix)), north: toward(now, TOP) },
  };
}

/** A place that the Moon has stood at goes by its name for as long as a night lasts. */
const NIGHT_S = 12 * 3600;
/** It goes half a degree in an hour, so within ten minutes it is never farther than this from where it was. */
const [STEP_S, NEAR_DEG] = [600, 0.1];

/**
 * Whether this is where the Moon stands, or has stood tonight. Any phone may have sent the telescope there, and the
 * console only says to which place. So nobody keeps a note of it: every page works it out again from the place.
 */
export function wasMoon({ ra, dec }: Place, site: Site, now: number): boolean {
  const off = (at: Place) => separation(ra, dec, at.ra, at.dec);
  // Most places are nowhere near the way it has come.
  if (off(moonFrom(site, now)) > 10) return false;
  for (let back = 0; back <= NIGHT_S; back += STEP_S) if (off(moonFrom(site, now - back)) < NEAR_DEG) return true;
  return false;
}
