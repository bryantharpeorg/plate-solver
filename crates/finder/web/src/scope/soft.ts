// The finder camera's stars while its own focuser is turned. Far out they are too soft for the
// console to find, and this page reads their width from the pictures, one every five seconds. Closer
// in the console measures them in every frame, and what it says goes first. Either way it is one line
// of widths, from where it began to where it is now.
import type { FinderFocus } from "../api";
import { course, evened, heading, narrowest, swing, type Way, type Widths } from "./width";

/**
 * What a line of widths comes to: the way it goes; `came` down to the sharpest so far; `past` that; on its way `back`,
 * or `away` although it was told to turn; past it `again`; or `there`.
 */
export type So = Way | "came" | "past" | "back" | "away" | "again" | "there" | null;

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
  /** How many of those at its end are the console's own. */
  own: number;
  /** The best of those, each the middle of three frames. */
  best: number;
  /** What all of them come to. */
  so: So;
  /** Every width since it was last told to turn, or since it has done so. */
  told: number[];
  /** How wide a picture has shown them since the console last measured any, if too wide for it. It may have lost them. */
  late: number | null;
  /** How many stars the console found at the time of each of the last three pictures, if that showed no soft one. */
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
  own: 0,
  best: Infinity,
  so: null,
  told: [],
  late: null,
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

/** Each of these asks for a turn. */
const TURN: So[] = ["past", "away", "again", "bigger"];

/** Too wide for the console: once that can measure them again, they are on their way back, whatever was said before. */
const tooWide = (was: Turned, width: number): Turned => ({
  ...was,
  all: longer(was.all, [width]),
  own: 0,
  so: "back",
  told: [],
  late: null,
});

/** What the console says, taken in. Another run starts afresh, unless it is this page that let go and began `again`. */
export function byConsole(was: Turned, aid: FinderFocus, again = false): Turned {
  const { since, readings: frames, history, last, cadence_ms = 1000 } = aid;
  if (since === was.since && frames === was.frames) return was;
  const same = since === was.since;
  const before = same || again ? was : UNTURNED;
  const fresh = same ? Math.min(history.length, frames - was.frames) : history.length;
  const good = (last?.stars ?? 0) >= 5;
  const more = bySecond(history.slice(history.length - fresh), cadence_ms);
  const all = longer(before.all, more);
  const own = Math.min(all.length, before.own + more.length);
  // The console calls no width its best before three frames agree on it, and while a hand keeps turning they never do.
  const best = aid.best ?? narrowest({}, evened(all.slice(all.length - own))) ?? Infinity;
  const turned = {
    ...before,
    since,
    frames,
    all,
    own,
    best: Math.min(before.best, best),
    late: same && more.length === 0 ? before.late : null,
    glare: !good && (last?.detected ?? 0) > 40 ? before.glare + 1 : 0,
    blind: good ? 0 : before.blind,
    tries: good ? 0 : before.tries + (again && !same ? 1 : 0),
  };
  if (more.length === 0) {
    if (measured(aid) != null) return turned;
    if (turned.late != null) return tooWide(turned, turned.late);
    // One frame that is so much wider may be a knock, but then they would not be gone. A quick hand took them out.
    const out = own > 0 && all.at(-1)! > 1.5 * Math.min(...all.slice(-Math.min(5, own)));
    if (!out || turned.best === Infinity || TURN.includes(turned.so)) return turned;
    return { ...turned, so: turned.so === "back" ? "again" : "past", told: all.slice(-1) };
  }
  // Until there is a best the page says none of this, and what it did not say nobody was told.
  return turned.best < Infinity ? { ...turned, ...comesTo(turned, cadence_ms) } : turned;
}

/** Fainter than this, in greys above the sky, a star hardly shows. */
const FAINT = 3;
/** Up to here a picture says little of how wide a star is: a sharp one that is blown out looks 11 px wide, and one of 10 looks 12. */
export const SMALL = 15;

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
  // Whoever finds a lost star again has turned back, or points at another: what was before tells no way then. Nor does
  // it where the console has measured them much sharper since.
  const sharper = width != null && was.own > 0 && Math.min(...was.all.slice(-was.own)) < 0.8 * width;
  const from = width != null && !held && (sharper || softest(was.soft) == null) ? was.soft.length : -59;
  const turned = {
    ...was,
    picture,
    soft: [...was.soft.slice(from), width],
    light: [...was.light.slice(from), light],
    late: was.glare > 0 ? null : width != null && width > SMALL ? width : was.late,
    counts: [...was.counts.slice(-2), width == null ? stars : 0],
    blind: dim && stars < 3 ? was.blind + 1 : 0,
  };
  return width != null && was.glare === 0 && !measures ? tooWide(turned, width) : turned;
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

/**
 * The width to go by. Where the console has lost the stars they are wider than it can measure, or there is a cloud, and
 * the next pictures show which. That takes up to ten seconds, and until then what it last said of them holds.
 */
export function widthNow({ own }: Turned, run: Run): number | null {
  const width = measured(run);
  if (width != null || own === 0) return width;
  const { history = [], cadence_ms = 1000 } = run;
  return seen(history.slice(-Math.ceil(10_000 / cadence_ms))).at(-1) ?? null;
}

/** The sharpest so far, and the first frames of all already have one. */
export const bestOf = ({ best }: Turned, run: { best?: number }, width: number) => Math.min(best, run.best ?? width);

/** Whether the console can match the stars. Where it only just can, one frame matches and the next does not. */
export const matches = (
  f: { live?: { time: number } | null; matched?: number | null },
  run: Run | null,
  within_s = 3,
): boolean =>
  f.live != null &&
  f.matched != null &&
  f.live.time - f.matched < Math.max(within_s, (4 * (run?.cadence_ms ?? 0)) / 1000);

/**
 * It could match them just now and has only begun to measure them: in a moment it says how wide they are. For as long
 * as that takes it goes by one match, or the page would say one thing and another in turn.
 */
export const settling = (f: Parameters<typeof matches>[0], run: Run) =>
  (run.readings ?? Infinity) * (run.cadence_ms ?? 1000) < 4000 && matches(f, run, 8);

/**
 * What the line of widths comes to, once the console has measured some of it. A frame of the finder's may have only
 * five stars to go by, and then its width swings by a tenth from one to the next. So this goes by the whole line, and
 * by the rules of the camera's own focuser. How near to the sharpest is `there` hangs on the air, so what was said once
 * holds until it is well out.
 *
 * Whoever does just what the page says turns round each time it says so, and cannot know that two of its sentences mean
 * the same turn. So a star that has come down to its best and grows is no reason to turn yet: soon it is `past` it.
 */
function comesTo({ all, own, so: was, told }: Turned, cadence_ms: number): Pick<Turned, "so" | "told"> {
  const air = Math.max(swing(all), swing(all, 120));
  const shown = evened(all, air > 0.03 ? 5 : 3);
  const best = narrowest({}, shown);
  if (best == null) return { so: null, told };
  // A quick hand is far past it before the middle of the last few is. Two in a row so much wider are not the air's doing.
  const two = Math.min(...all.slice(-2));
  const now = Math.max(shown.at(-1)!, two > (1.4 + 2 * air) * best ? two : 0);
  const { came, past, home, out } = course([...shown, now], all, best, air);
  const plain = heading(all);
  // One that the console has got back from the pictures has come in, until it plainly goes another way.
  const { way, ago } = plain.ago < own ? plain : { way: "smaller" as const, ago: own };
  const deeper = way === "smaller" && ago < 1 && now < 0.96 * (narrowest({}, shown.slice(0, -5)) ?? 0);
  if ((home || (was === "there" && !out)) && !deeper) return { so: "there", told: [] };
  if (told.length > 0 && !deeper) return follows(was, [...told.slice(-240), now], air);
  if (past) return { so: was === "back" ? "back" : "past", told: [now] };
  const lately = (ago * Math.max(900, cadence_ms)) / 1000 < (way === "smaller" ? 6 : 4);
  return { so: came && !(way === "smaller" && lately) ? "came" : lately ? way : null, told: [] };
}

/**
 * Whoever was told to turn is told nothing else until the star has followed, and is told once more where it plainly
 * goes on growing. The limits for all that was before move a little as the air does, and to go by them here would ask
 * for the same turn twice.
 */
function follows(was: So, told: number[], air: number): Pick<Turned, "so" | "told"> {
  const [now, low, high] = [told.at(-1)!, Math.min(...told), Math.max(...told)];
  if (was === "back") return now > (1.06 + 2 * air) * low ? { so: "again", told: [now] } : { so: was, told };
  if (now < (0.95 - 1.2 * air) * high) return { so: "back", told: [now] };
  const goesOn = told.length > 8 && now === high && now > 1.3 * told[0]!;
  return goesOn ? { so: was === "away" ? "past" : "away", told: [now] } : { so: was, told };
}

/** How wide the last pictures show them. One picture without a star says nothing yet. */
export const softest = (soft: Widths): number | null => seen(soft.slice(-2)).at(-1) ?? null;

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

/**
 * Which way the pictures say it goes, and how many of them ago that was. They are far apart, so two have to do. One may
 * show the faint stars where the ones before and after show no more than a bright one, blown out and looking twice as
 * wide. So each is held against the last that counted of about as much light in all, and only if none has, against any.
 */
export function between(soft: Widths, light: number[] = []): { way: Way | null; ago: number } {
  let [way, told] = [null as Way | null, soft.findIndex((v) => v != null)];
  const counted: number[] = [];
  const inAll = (i: number) => Math.log((light[i] ?? SURE) * soft[i]! ** 2);
  soft.forEach((v, i) => {
    if (v == null) return;
    const alike = counted.filter((k) => Math.abs(inAll(k) - inAll(i)) < Math.log(4)).at(-1);
    const from = alike ?? counted.at(-1) ?? i;
    const fainter = Math.min(light[from] ?? SURE, light[i] ?? SURE);
    const by = Math.log(v / soft[from]!) * counts(fainter);
    const plain = by <= -LESS || by >= MORE;
    if (plain) [way, told] = [by < 0 ? "smaller" : "bigger", i];
    if (plain || alike == null) counted.push(i);
  });
  return { way, ago: soft.length - 1 - told };
}
