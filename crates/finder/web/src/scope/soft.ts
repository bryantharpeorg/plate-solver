// The finder camera's stars while its own focuser is turned. Far out they are too soft for the
// console to find, and this page reads their width from the pictures, one every five seconds. Closer
// in the console measures them in every frame, and what it says goes first. Either way it is one line
// of widths, from where it began to where it is now.
import type { FinderFocus } from "../api";
import { course, evened, heading, narrowest, swing, type Way, type Widths } from "./width";

export interface Turned {
  /** The console's run, and how many of its frames have been gone through. */
  since: number;
  frames: number;
  /** The picture that was read last. */
  picture: number | null;
  /** One width for each picture, and nothing for one that shows no soft star. In the finder camera's pixels. */
  soft: Widths;
  /** How bright each of those was, in greys above the sky. */
  light: number[];
  /** Every width so far, whoever read it. */
  all: number[];
  /** The best of the console's own, each the middle of three frames. */
  best: number;
  /** It has come back to its sharpest, and was not well outside since. */
  there: boolean;
  /** How many stars the console found at the time of each of the last three pictures. */
  counts: number[];
  /** How many answers in a row found many stars and could measure next to none: all blown out. */
  glare: number;
  /** How many pictures in a row showed nothing at all, or next to nothing. */
  blind: number;
  /** How many times the exposure was found afresh since the console last measured a star. */
  tries: number;
}
export const UNTURNED: Turned = {
  since: 0,
  frames: 0,
  picture: null,
  soft: [],
  light: [],
  all: [],
  best: Infinity,
  there: false,
  counts: [],
  glare: 0,
  blind: 0,
  tries: 0,
};

const seen = (widths: Widths) => widths.filter((v): v is number => v != null);
const middle = (widths: Widths): number | null => {
  const sorted = seen(widths).sort((a, b) => a - b);
  return sorted[sorted.length >> 1] ?? null;
};

/** Short exposures come several to the second. One width a second is enough, and the middle one is the steadiest. */
function bySecond(widths: Widths, cadence_ms: number): number[] {
  const n = Math.max(1, Math.round(900 / cadence_ms));
  const each: Widths = [];
  for (let i = 0; i < widths.length; i += n) each.push(middle(widths.slice(i, i + n)));
  return seen(each);
}

/** A long line gets coarser towards its beginning, which it keeps. */
const longer = (all: number[], more: number[]) => {
  const line = [...all, ...more];
  return line.length > 240 ? line.filter((_, i) => i % 2 === 0 || i >= 120) : line;
};

/** What the console says, taken in. Another run starts afresh, unless it is this page that let go and began `again`. */
export function byConsole(was: Turned, aid: FinderFocus, again = false): Turned {
  const { since, readings: frames, history, last, cadence_ms = 1000 } = aid;
  if (since === was.since && frames === was.frames) return was;
  const same = since === was.since;
  const before = same || again ? was : UNTURNED;
  const fresh = same ? Math.min(history.length, frames - was.frames) : history.length;
  const good = (last?.stars ?? 0) >= 5;
  const turned = {
    ...before,
    since,
    frames,
    all: longer(before.all, bySecond(history.slice(history.length - fresh), cadence_ms)),
    best: Math.min(before.best, aid.best ?? Infinity),
    glare: !good && (last?.detected ?? 0) > 40 ? before.glare + 1 : 0,
    blind: good ? 0 : before.blind,
    tries: good ? 0 : before.tries + (again && !same ? 1 : 0),
  };
  return { ...turned, there: comesTo(turned, cadence_ms) === "there" };
}

/** Fainter than this, in greys above the sky, a star hardly shows. */
const FAINT = 3;

/**
 * One picture more, and how many stars the console finds. While it measures them itself, or could, the line needs no
 * other. `held`: whoever turns it was told to hold still.
 */
export function byPicture(
  was: Turned,
  picture: number,
  width: number | null,
  stars: number,
  measures: boolean,
  light = Infinity,
  held = false,
): Turned {
  if (picture === was.picture) return was;
  // Whoever had them sharp and turned on has an exposure for sharp ones.
  const dim = width == null || (light < FAINT && was.best < Infinity);
  // Whoever finds a lost star again has turned back, or points at another: what was before tells no way then.
  const from = width != null && !held && softest(was.soft) == null ? was.soft.length : -59;
  return {
    ...was,
    picture,
    soft: [...was.soft.slice(from), width],
    light: [...was.light.slice(from), light],
    all: measures || was.glare > 0 || width == null ? was.all : longer(was.all, [width]),
    counts: [...was.counts.slice(-2), stars],
    blind: dim && stars < 3 ? was.blind + 1 : 0,
  };
}

/**
 * Whether the exposure has to be found afresh. The console holds the one it has when it begins. That is a long one if
 * the stars were soft, and blows them all out once they are sharp; it is a short one if they were sharp, and shows
 * nothing once they are soft. Left alone, the camera sets it for 25 to 40 stars, or as long as it goes.
 */
export function unfit({ picture, glare, blind, tries }: Turned): "shorter" | "longer" | null {
  // Only where the pictures are on show: one page sees to it, not every one that is open. And it may not help.
  if (picture == null) return null;
  return glare > 3 && tries < 2 ? "shorter" : blind > 1 && tries < 1 ? "longer" : null;
}

type Run = Partial<Pick<FinderFocus, "history" | "readings" | "cadence_ms">> & {
  median?: { value: number };
  last?: { detected: number };
};

/**
 * How wide the console finds the stars. Where there are few it misses them in frame after frame, which is no news. It
 * is once none are left: somebody has turned it far out.
 */
export function measured({ median, history = [], last }: Run): number | null {
  if (median != null) return median.value;
  if (last != null && last.detected < 3 && seen(history.slice(-4)).length === 0) return null;
  return middle(seen(history.slice(-10)).slice(-3));
}

/** The sharpest so far, and the first frames of all already have one. */
export const bestOf = ({ best }: Turned, run: { best?: number }, width: number) => Math.min(best, run.best ?? width);

/** Whether the console can match the stars. Where it only just can, one frame matches and the next does not. */
export const matches = (f: { live?: { time: number } | null; matched?: number | null }, run: Run | null) =>
  f.live != null && f.matched != null && f.live.time - f.matched < Math.max(3, (4 * (run?.cadence_ms ?? 0)) / 1000);

/** It can match them and has only just begun to measure them: in a moment it says how wide they are. */
export const settling = (f: Parameters<typeof matches>[0], run: Run) =>
  (run.readings ?? Infinity) * (run.cadence_ms ?? 1000) < 4000 && matches(f, run);

/**
 * What the line of widths comes to, once the console has measured some of it. A frame of the finder's may have only
 * five stars to go by, and then its width swings by a tenth from one to the next. So this goes by the whole line, and
 * by the rules of the camera's own focuser: the way it goes, if that was plain a moment ago; `came`, down to the
 * sharpest so far; `past` that; on its way `back`; past it `again`; or `there`. How near that is hangs on the air, so
 * what was said once holds until it is well out.
 *
 * Whoever does just what the page says turns round each time it says so, and cannot know that two different words mean
 * the same turn. So a star that has come down to its best and grows is no reason to turn yet: soon it is `past` it.
 */
export function comesTo(
  { all, there }: Turned,
  cadence_ms: number,
): Way | "came" | "past" | "back" | "again" | "there" | null {
  const air = Math.max(swing(all), swing(all, 120));
  const shown = evened(all, air > 0.03 ? 5 : 3);
  const best = narrowest({}, shown);
  if (best == null) return null;
  const { came, past, back, home, again, out } = course(shown, all, best, air);
  const { way, ago } = heading(all);
  const deeper = way === "smaller" && ago < 1 && shown.at(-1)! < 0.96 * (narrowest({}, shown.slice(0, -5)) ?? 0);
  if ((home || (there && !out)) && !deeper) return "there";
  if (past) return again ? "again" : back ? "back" : "past";
  const lately = (ago * Math.max(900, cadence_ms)) / 1000 < (way === "smaller" ? 6 : 4);
  if (came && !(way === "smaller" && lately)) return "came";
  return lately ? way : null;
}

/** How wide the last pictures show them. One picture without a star says nothing yet. */
export const softest = (soft: Widths): number | null => seen(soft.slice(-2)).at(-1) ?? null;

/** Too far out for the console, which can neither measure the stars nor match them, while a picture shows how wide they are. */
export const isFarOut = (f: Parameters<typeof matches>[0], soft: Widths, run: Run) =>
  softest(soft) != null && measured(run) == null && !matches(f, run);

/**
 * How much has to change, as a share of it. Left alone the stars read up to a tenth wider or narrower from one picture
 * to the next, and to send someone the other way for nothing costs more than to be late with a "keep going".
 */
const [LESS, MORE] = [0.15, 0.2];
/**
 * This many greys above the sky a star's width is as sure as most. A fainter one has to change more, but not so much
 * more that one that grows, and gets fainter by it, is lost before the page has said a word. A very bright one hardly
 * wavers, so two thirds of it will do; and where it is blown out it reads too wide, and changes less than it should.
 */
const SURE = 6;
const counts = (light: number) => (light < SURE ? Math.max(0.6, light / SURE) : Math.min(1.5, 1 + (light - SURE) / 48));

/** Which way the pictures say it goes, and how many of them ago that was. They are far apart, so two have to do. */
export function between(soft: Widths, light: number[] = []): { way: Way | null; ago: number } {
  let [way, at] = [null as Way | null, soft.findIndex((v) => v != null)];
  soft.forEach((v, i) => {
    if (v == null) return;
    const fainter = Math.min(light[at] ?? SURE, light[i] ?? SURE);
    const by = Math.log(v / soft[at]!) * counts(fainter);
    if (by > -LESS && by < MORE) return;
    [way, at] = [by < 0 ? "smaller" : "bigger", i];
  });
  return { way, ago: soft.length - 1 - at };
}
