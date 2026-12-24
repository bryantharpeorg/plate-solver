// Where things are in the sky, to the few hundredths of a degree a list and a curve
// need. The console plans every move with its own maths; nothing here points anything, but for
// the Moon, which the console doesn't know (moon.ts). Low-precision Sun from the Astronomical
// Almanac; angles in degrees, times in Unix seconds.
import { lunar } from "./lunar";

export interface Site {
  lat: number;
  lon: number;
}

export interface AltAz {
  alt: number;
  az: number;
}

/** A place among the stars, in degrees. */
export interface Place {
  ra: number;
  dec: number;
}

const RAD = Math.PI / 180;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);
const wrap = (d: number) => ((d % 360) + 360) % 360;

/** Days from J2000.0. */
export const days = (unix: number) => unix / 86400 + 2440587.5 - 2451545;

/** The right ascension on the meridian at a place. */
export const sidereal = (unix: number, lon: number) => wrap(280.46061837 + 360.98564736629 * days(unix) + lon);

export function altAz(ra: number, dec: number, site: Site, unix: number): AltAz {
  const h = sidereal(unix, site.lon) - ra;
  const up = sin(dec) * sin(site.lat) + cos(dec) * cos(site.lat) * cos(h);
  const east = -cos(dec) * sin(h);
  const north = sin(dec) * cos(site.lat) - cos(dec) * sin(site.lat) * cos(h);
  return { alt: Math.asin(Math.max(-1, Math.min(1, up))) / RAD, az: wrap(Math.atan2(east, north) / RAD) };
}

/** The angle between two places in the sky. */
export function separation(ra1: number, dec1: number, ra2: number, dec2: number): number {
  const x = sin(dec1) * sin(dec2) + cos(dec1) * cos(dec2) * cos(ra1 - ra2);
  return Math.acos(Math.max(-1, Math.min(1, x))) / RAD;
}

/** Where something stands that lies so far along each of the three axes. */
export const direction = (x: number, y: number, z: number): Place => ({
  ra: wrap(Math.atan2(y, x) / RAD),
  dec: Math.asin(z / Math.hypot(x, y, z)) / RAD,
});

const TILT = 23.4393;
const fromEcliptic = (lon: number, lat: number) => {
  const x = cos(lat) * cos(lon);
  const y = cos(TILT) * cos(lat) * sin(lon) - sin(TILT) * sin(lat);
  const z = sin(TILT) * cos(lat) * sin(lon) + cos(TILT) * sin(lat);
  return direction(x, y, z);
};

/**
 * A place given on the day's own axes, on those of the year 2000, which the console and every list go by. The pole has
 * moved a third of a degree since then. map.ts goes the other way.
 */
export function year2000({ ra, dec }: Place, unix: number): Place {
  const centuries = days(unix) / 36525;
  const [m, n] = [1.2812 * centuries * RAD, 0.5567 * centuries * RAD];
  const [x, y, z] = [cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec)];
  return direction(x + m * y + n * z, y - m * x, z - n * x);
}

const sunLongitude = (unix: number) => {
  const n = days(unix);
  const g = 357.528 + 0.9856003 * n;
  return wrap(280.46 + 0.9856474 * n + 1.915 * sin(g) + 0.02 * sin(2 * g));
};

export const sun = (unix: number) => fromEcliptic(sunLongitude(unix), 0);

/** The Moon's place as seen from the middle of the Earth, how much of it is lit from 0 to 1, and how many kilometres off it is. */
export function moon(unix: number): { ra: number; dec: number; lit: number; far: number } {
  const { lon, lat, far } = lunar(unix);
  const lit = (1 - cos(lat) * cos(lon - sunLongitude(unix))) / 2;
  return { ...fromEcliptic(lon, lat), lit, far };
}

export interface Night {
  /** Sunset and sunrise. */
  set: number;
  rise: number;
  /** When the sky is dark enough to photograph: the Sun more than 12° down. */
  dark: number;
  light: number;
  /** The first light before dawn, with the Sun 18° down. A night plan ends there. */
  dawn: number;
}

const sunAlt = (site: Site, unix: number) => {
  const { ra, dec } = sun(unix);
  return altAz(ra, dec, site, unix).alt;
};

/** The first time from `from` toward `to` that the Sun's height crosses `alt`, to a few seconds. */
function crossing(site: Site, alt: number, from: number, to: number): number | null {
  const step = (to > from ? 1 : -1) * 600;
  const above = (t: number) => sunAlt(site, t) > alt;
  const start = above(from);
  for (let t = from; Math.abs(t - from) < Math.abs(to - from); t += step) {
    if (above(t + step) === start) continue;
    let a = t;
    let b = t + step;
    for (let i = 0; i < 12; i += 1) {
      const m = (a + b) / 2;
      if (above(m) === start) a = m;
      else b = m;
    }
    return b;
  }
  return null;
}

/** The night in progress, or the next one; null where the Sun does not set or rise. */
export function nightOf(site: Site, unix: number): Night | null {
  const DAY = 86400;
  const down = sunAlt(site, unix) <= -0.833;
  const set = down ? crossing(site, -0.833, unix, unix - DAY) : crossing(site, -0.833, unix, unix + DAY);
  if (set == null) return null;
  const rise = crossing(site, -0.833, set + 1200, set + 1200 + DAY);
  if (rise == null) return null;
  // The Sun's lowest point splits the night: before it the sky darkens, after it brightens.
  const middle = (set + rise) / 2;
  const dark = crossing(site, -12, set + 60, middle) ?? middle;
  const light = crossing(site, -12, middle, rise) ?? middle;
  const dawn = crossing(site, -18, middle, light) ?? middle;
  return { set, rise, dark, light, dawn };
}

/** A place's height through a stretch of time, one reading each `step` seconds. The Moon is at another for each. */
export function heights(
  of: Place | ((unix: number) => Place),
  site: Site,
  from: number,
  to: number,
  step = 600,
): number[] {
  const out: number[] = [];
  for (let t = from; t <= to + 1; t += step) {
    const { ra, dec } = typeof of === "function" ? of(t) : of;
    out.push(altAz(ra, dec, site, t).alt);
  }
  return out;
}

/** How fast the picture turns in a camera on an up-down, left-right mount: degrees a minute. */
export function turning(ra: number, dec: number, site: Site, unix: number): number {
  const { alt, az } = altAz(ra, dec, site, unix);
  return Math.abs((0.2506845 * cos(site.lat) * cos(az)) / Math.max(0.02, cos(alt)));
}
