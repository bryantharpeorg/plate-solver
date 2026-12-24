// A place in the sky that has no name of its own. The console calls such a target by a way of writing it, to the
// second: 05h33m00.0s -05d03m00s. For people it is written shorter here, and the Moon goes by its name, although the
// telescope is only ever sent to where it stands. Pure, like the guide.
import type { SessionSite } from "../api";
import { framed, SPOT } from "./framing";
import { separation, type Place } from "./sky/astro";
import { litWords, MOON, moonFrom, wasMoon } from "./sky/moon";
import { degrees } from "./words";

const WRITTEN = /^(\d\d)h(\d\d)m(\d\d\.\d)s ([+-])(\d\d)d(\d\d)m(\d\d)s$/;

/** The place that a target's name stands for, or null when it is a name like any other. */
export function positionOf(name: string): Place | null {
  const said = WRITTEN.exec(name);
  if (said == null) return null;
  const [h, m, s, , deg, min, sec] = said.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const down = said[4] === "-" ? -1 : 1;
  return { ra: 15 * (h + m / 60 + s / 3600), dec: down * (deg + min / 60 + sec / 3600) };
}

const two = (n: number) => String(n).padStart(2, "0");

/** A place the way the console writes it, which is how it is told to go to one. */
export function toConsole({ ra, dec }: Place): string {
  // Counted in the smallest step, so that what is rounded up carries over: never 60 seconds.
  const tenths = Math.round((ra / 15) * 36000) % 864000;
  const seconds = Math.round(Math.abs(dec) * 3600);
  const rest = tenths % 600;
  return (
    `${two(Math.floor(tenths / 36000))}h${two(Math.floor(tenths / 600) % 60)}m${two(Math.floor(rest / 10))}.${rest % 10}s ` +
    `${dec < 0 ? "-" : "+"}${two(Math.floor(seconds / 3600))}d${two(Math.floor(seconds / 60) % 60)}m${two(seconds % 60)}s`
  );
}

/** The same for people: "05h 33m, −5° 03′". */
export function inWords({ ra, dec }: Place): string {
  const across = Math.round(ra * 4) % 1440;
  const up = Math.round(Math.abs(dec) * 60);
  // None of the gaps breaks, or half a place would start a new line.
  return `${two(Math.floor(across / 60))}h\u00a0${two(across % 60)}m, ${dec < 0 && up > 0 ? "\u2212" : "+"}${Math.floor(up / 60)}°\u00a0${two(up % 60)}′`;
}

/** Whether this is where the Moon stands, or has stood tonight. That takes knowing where the telescope is, and when. */
export function isMoon(name: string, site?: SessionSite | null, now?: number): boolean {
  if (name === MOON) return true;
  const at = positionOf(name);
  return at != null && site != null && now != null && wasMoon(at, { lat: site.lat_deg, lon: site.lon_deg }, now);
}

/**
 * What a target is called within a line, whatever the console calls it: "M42", also where that was framed, "the Moon",
 * "05h 33m, −5° 03′".
 */
export function plainly(name: string): string {
  if (name === MOON) return "the Moon";
  const at = positionOf(name);
  if (at != null) return inWords(at);
  const beside = framed(name);
  // Told to hold wherever it was pointing, the telescope is at a place that nobody wrote down.
  return beside == null ? name : (beside.of ?? SPOT);
}

/** The same of what the telescope stands on. A place without a name is where it looks then, and needs no numbers. */
export const underfoot = (name: string) => (framed(name)?.of === null ? SPOT : plainly(name));

/** How far the Moon can go on from where the telescope was sent before that is worth a word: most of its own width. */
const CREPT_DEG = 0.4;

/**
 * The line under "The Moon", once the telescope is there. It goes half a degree on in every hour while the telescope
 * follows the stars, so after a while it is no longer in the middle.
 */
export function moonLine(name: string, lit: number, where: string | null, site: SessionSite, now: number): string {
  const [at, by] = [positionOf(name), moonFrom({ lat: site.lat_deg, lon: site.lon_deg }, now)];
  const off = at != null ? separation(at.ra, at.dec, by.ra, by.dec) : 0;
  if (off > CREPT_DEG) return `It has moved on by ${degrees(off)} since.`;
  return `${litWords(lit)}${where != null ? `, ${where}` : ""}.`;
}
