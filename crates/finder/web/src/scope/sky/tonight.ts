// What to point at, best first, for someone standing outside right now. Everything here gets
// high enough before the night ends. The order weighs how good a thing is to look at or to
// photograph, how high it stands and how long it has left, then whether the camera's frame
// suits it and how much of it a bright Moon would drown.
import { altAz, moon, separation, sidereal, type Night, type Site } from "./astro";
import type { Sight } from "./sights";

export interface Tonight extends Sight {
  /** Where it is now, in degrees, and whether it is still climbing. */
  alt: number;
  az: number;
  rising: boolean;
  /** When it stands highest in the dark that is left, and how high. */
  best: number;
  bestAlt: number;
  /** When it first gets high enough, or null when it already is. */
  from: number | null;
  /** When it sinks too low again, or null when it stays up until the night ends. */
  until: number | null;
  /** A bright Moon is close enough to it at the time to spoil the view. */
  moon: "close" | null;
  /** For putting them in order, and nothing else. */
  score: number;
}

interface Terms {
  site: Site;
  now: number;
  night: Night | null;
  /** The lowest useful height, in degrees. */
  minAlt: number;
  kind: "camera" | "eyepiece";
  /** The camera's frame in arcminutes, long side first, once a photograph has measured it. */
  frame: [number, number] | null;
}

const RAD = Math.PI / 180;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);
const HOUR = 3600;
/** The frame the camera's ranks were given for, in arcminutes: sights.ts. */
const RANKED: [number, number] = [46, 31];
/** Seconds the sky takes to turn one degree. */
const DEGREE = 86400 / 360.98564736629;

/** Tonight's sights, best first. One not worth trying comes last, not nowhere: it is still up there. */
export function tonight(sights: Sight[], at: Terms): Tonight[] {
  return sights
    .map((s) => place(s, at))
    .filter((t) => t != null)
    .sort((a, b) => b.score - a.score);
}

/** Whether it can be seen this minute, or has to be waited for. */
export const group = (t: Tonight, now: number): "now" | "later" => (t.from == null || t.from <= now ? "now" : "later");

function place(s: Sight, at: Terms): Tonight | null {
  const { site, now } = at;
  const up = whenUp(s, at);
  if (up == null) return null;
  const here = altAz(s.ra, s.dec, site, now);
  const waiting = up.from > now;
  const bestAlt = altAz(s.ra, s.dec, site, up.best).alt;
  const camera = at.kind === "camera";
  // A bright Moon greys the whole sky, which costs faint things most, and glares around itself.
  const away = s.kind === "planet" ? null : brightMoon(s, site, waiting ? up.best : now);
  const close = away != null && away < (faint(s) ? 35 : 10);
  // A camera's filter can take moonlight out of a nebula, which glows in a few colours only.
  const washed = away != null && faint(s) && (!camera || s.kind === "galaxy");
  const left = up.to - Math.max(now, up.from);
  const need = camera ? HOUR : HOUR / 2;
  // A planetary nebula packs its light into a small disc, and looks far brighter than its number.
  // What has no number is nothing bright.
  const mag = s.kind === "planetary" ? 6.5 : (s.mag ?? 9);
  // Its rank counts most, then its brightness and its height. What is about to set, and what has
  // yet to rise, falls behind everything as good that is up for a while.
  const score =
    [0.05, 0.3, 0.6, 1][camera ? s.shoot : s.look]! *
    (1 + 0.6 * between(0, (9 - mag) / 5, 1)) *
    height(waiting ? bestAlt : here.alt) *
    (left < need ? (0.5 * left) / need : 1) *
    (waiting ? 0.5 - (up.from - now) / (48 * HOUR) : 1) *
    (camera && at.frame != null ? fit(s.size, at.frame) / fit(s.size, RANKED) : 1) *
    (washed ? 0.6 : 1) *
    (close ? 0.5 : 1);
  return {
    ...s,
    ...here,
    rising: here.az < 180,
    best: up.best,
    bestAlt,
    from: waiting ? up.from : null,
    until: up.to < up.end ? up.to : null,
    moon: close ? "close" : null,
    score,
  };
}

const between = (low: number, v: number, high: number) => Math.min(high, Math.max(low, v));

/**
 * The next stretch of time when it is high enough and the sky is dark, if there is one before the
 * night ends. The sky turns evenly, so the times follow from the angles with no searching.
 */
function whenUp(s: Sight, { site, now, night, minAlt }: Terms) {
  // Nothing is up by day, and most things want the dark.
  const start = Math.max(now, night?.set ?? now);
  let [dark, end] = night == null ? [start, now + 12 * HOUR] : [Math.max(start, night.dark), night.light];
  // A planet shows from sunset to sunrise. When the dark is over or never comes, so does the rest.
  if (night != null && (s.kind === "planet" || dark >= end)) [dark, end] = [start, night.rise];

  const reach = (sin(minAlt) - sin(site.lat) * sin(s.dec)) / (cos(site.lat) * cos(s.dec));
  if (reach >= 1) return null;
  /** From high enough to its highest, in seconds. For ever, if it never sinks that low. */
  const climb = reach <= -1 ? Infinity : (Math.acos(reach) / RAD) * DEGREE;
  // It is at its highest once near the middle of the dark, and a turn of the sky before and after.
  const middle = (dark + end) / 2;
  const past = ((sidereal(middle, site.lon) - s.ra + 540) % 360) - 180;
  for (const turn of climb === Infinity ? [0] : [-360, 0, 360]) {
    const top = middle + (turn - past) * DEGREE;
    const from = Math.max(start, top - climb);
    const to = Math.min(end, top + climb);
    const first = Math.max(from, dark);
    if (first < to) return { from, to, end, best: between(first, top, to) };
  }
  return null;
}

/** Nearly as good from 35° up as overhead; below that the thick air takes more and more. */
const height = (alt: number) => Math.min(1, sin(alt) / sin(35)) * (0.9 + 0.1 * sin(alt));

/** How a thing suits the camera's frame: worse when it is lost in it, or several times too big. */
function fit(size: [number, number], frame: [number, number]): number {
  const filled = Math.max(size[0] / frame[0], size[1] / frame[1]);
  return Math.min(1, (filled / 0.15) ** 0.3, (2 / filled) ** 0.5);
}

/** Dim and spread out. The Orion Nebula and its like shine through anything, but no galaxy does. */
const faint = (s: Sight) =>
  s.kind === "galaxy" ||
  ((s.kind === "nebula" || s.kind === "remnant") && !(s.look === 3 && s.mag != null && s.mag < 6));

/** How far off a Moon over half lit stands, in degrees, or null when none is up. */
function brightMoon(s: Sight, site: Site, unix: number): number | null {
  const m = moon(unix);
  if (m.lit <= 0.5 || altAz(m.ra, m.dec, site, unix).alt <= 0) return null;
  return separation(s.ra, s.dec, m.ra, m.dec);
}
