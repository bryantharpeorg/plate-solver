// Reading the width of the star being focused. The air alone makes it swing by up to a tenth from one
// photo to the next, so nothing goes by one photo; and whoever has a hand on the focuser wants to know
// within a few seconds, so nothing waits for more photos than it has to.
import type { FocusStar, ImagingFocusAid } from "../api";

/** One width for each photo, oldest first, and nothing for a photo that missed the star. */
export type Widths = (number | null)[];
export type Way = "smaller" | "bigger";

/** The star being focused as this page last saw it, with its width in every photo so far. */
interface Seen {
  since: number;
  picks: number;
  frame: number;
  photos: number;
  x: number;
  y: number;
  /** How many photos in a row were passed over. */
  passed: number;
  widths: Widths;
}
export const UNSEEN: Seen = { since: 0, picks: 0, frame: 0, photos: 0, x: 0, y: 0, passed: 0, widths: [] };

/**
 * One photo more, if there is one. Another star, or one found again, starts afresh. A knock draws the star out into
 * a line, which says nothing of the focus: such a photo is passed over, but no more than two in a row, or a hand that
 * never rests would leave nothing to go by.
 */
export function photoByPhoto(was: Seen, aid: Pick<ImagingFocusAid, "since" | "state" | "star"> | undefined): Seen {
  const star = aid?.state !== "ended" ? aid?.star : undefined;
  if (aid == null || star?.frame_id == null) return UNSEEN;
  const { since } = aid;
  const [picks, frame, photos] = [star.picks, star.frame_id, star.history.length];
  const same = since === was.since && picks === was.picks && photos >= was.photos;
  if (same && frame === was.frame) return was;
  const before = same ? was.widths : [];
  const width = star.lost > 0 ? null : (star.last_px ?? null);
  const last = seen(before).at(-1);
  const knocked =
    width != null &&
    last != null &&
    was.passed < 2 &&
    width > 1.15 * last &&
    Math.hypot(star.x - was.x, star.y - was.y) > Math.max(12, 2 * last);
  const widths = [...before.slice(-599), knocked ? null : width];
  return { since, picks, frame, photos, x: star.x, y: star.y, passed: knocked ? was.passed + 1 : 0, widths };
}

const seen = (widths: Widths) => widths.filter((v): v is number => v != null);
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const middle = (v: number[]) => {
  const sorted = [...v].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half]! : (sorted[half - 1]! + sorted[half]!) / 2;
};

/** What the console says of the star up to where this page's own count of it begins, and that count: three photos at least. */
function parts({ history }: Pick<FocusStar, "history">, own: Widths): [Widths, Widths] {
  const mine = own.length < 3 ? [] : own;
  return [history.slice(0, Math.max(0, history.length - mine.length)), mine];
}

/**
 * The star's widths. The console's own are each the middle of five photos, good for how it began and late for
 * what a hand is doing now, so the ones this page has read itself take the place of the last of those.
 */
export const widthsOf = (star: Pick<FocusStar, "history">, own: Widths = []): Widths => parts(star, own).flat();

/** The same for the screen, where one photo's gust would only be in the way. */
export function shownOf(star: Pick<FocusStar, "history">, own: Widths = []): Widths {
  const [theirs, mine] = parts(star, own);
  const lead = theirs.slice(-2);
  return [...theirs, ...evened([...lead, ...mine]).slice(lead.length)];
}

/** Each width evened out with the two before it, or with more of them. */
export function evened(widths: Widths, over = 3): Widths {
  const last: number[] = [];
  return widths.map((v) => {
    if (v == null) return null;
    last.push(v);
    return middle(last.slice(-over));
  });
}

/** The narrowest the star has been, on this screen or by the console, which has seen more of it but goes by five photos at a time. */
export function narrowest(star: Pick<FocusStar, "best_px">, shown: Widths): number | undefined {
  const least = Math.min(star.best_px ?? Infinity, ...seen(shown).slice(2));
  return least < Infinity ? least : undefined;
}

/** What the air does to a width from one photo to the next, as a share of it, until tonight's photos have told. */
const AIR = 0.05;

/** What it does tonight. A hand changes the width steadily and the air does not, so whatever is not steady is the air. */
function unsteady(logs: number[], usual = AIR): number {
  const jolts = logs.slice(2).map((v, i) => Math.abs(v - 2 * logs[i + 1]! + logs[i]!));
  if (jolts.length < 3) return usual;
  const own = (1.4826 * middle(jolts)) / Math.sqrt(6);
  // A few photos say little yet: the usual counts for four of them.
  return Math.max(0.02, Math.sqrt((4 * usual ** 2 + jolts.length * own ** 2) / (4 + jolts.length)));
}

/** How much these widths swing by themselves, as a share of them. By a few it can seem less than it is. */
export const swing = (widths: Widths, over = 30) => unsteady(seen(widths).slice(-over).map(Math.log));

/** How plain it has to be. Sending someone the other way for nothing costs more than being late with a "keep going". */
const [UP, DOWN] = [3, 2];

/** Which way these widths go, if that is more than the air's doing. A big step shows in three photos, a small one in up to seven. */
function slope(logs: number[], air: number): Way | null {
  for (let n = 3; n <= Math.min(7, logs.length); n += 1) {
    const last = logs.slice(-n);
    const level = mean(last);
    const lean = last.reduce((sum, v, i) => sum + (i - (n - 1) / 2) * (v - level), 0);
    const plain = lean / Math.sqrt((n * (n * n - 1)) / 12) / air;
    // Two photos have to agree on it, each by more than the air. A gust spoils one.
    const began = mean(last.slice(0, -2));
    const [a, b] = [last[n - 2]!, last[n - 1]!];
    if (plain > UP && Math.min(a, b) > began + 0.8 * air) return "bigger";
    if (plain < -DOWN && Math.max(a, b) < began - 0.8 * air) return "smaller";
  }
  return null;
}

/**
 * Which way the focuser is taking the star, and how many photos ago that was last plain. Whoever is told to turn
 * the other way does so at once. So from then on only what comes after it counts, or they would be sent back again
 * by what they have already put right.
 */
export function heading(widths: Widths, usual?: number): { way: Way | null; ago: number } {
  const logs = seen(widths).map(Math.log);
  let [from, at, way] = [0, 0, null as Way | null];
  for (let i = 2; i < logs.length; i += 1) {
    const air = unsteady(logs.slice(Math.max(0, i - 13), i + 1), usual);
    const now = slope(logs.slice(Math.max(from, i - 6), i + 1), air);
    if (now == null) continue;
    [at, way] = [i, now];
    if (now === "bigger") from = i;
  }
  return { way, ago: logs.length - 1 - at };
}

/** Within a tenth of the best is as good as the best, and a fifth above it is past it: the console's own two limits. */
const [NEAR, FAR] = [1.1, 1.2];

/**
 * How far a star has come: down to its best from outside, then out again on the other side and
 * back. Once it is home it stays home until it is well outside, however its width swings.
 * A quick hand on its way back can slip past the best once more with no photo of it.
 * `back`: it went past, and has been turned back since.
 * Where each width comes from many stars, `air` says how much they swing: it can be far less than one star does, and
 * then less tells.
 */
export function course(
  shown: Widths,
  widths: Widths,
  best: number,
  air?: number,
): { came: boolean; past: boolean; back: boolean; home: boolean; again: boolean; out: boolean } {
  // In bad air the best is a lucky one, and what is as good as it is harder to tell.
  const own = air ?? swing(widths);
  const worse = 1.5 * Math.max(air == null ? 0 : -0.03, own - 0.045);
  const [near, far] = [best * (NEAR + worse), best * (FAR + (worse < 0 ? 2.4 : 1.3) * worse)];
  // Fallen by this much it was turned back, and grown by this much from there it is on its way out again.
  const [fallen, grown] = [0.95 - 1.2 * own, 1.06 + 2 * own];
  let [legs, high, low, again] = [0, 0, null as number | null, false];
  for (const v of seen(shown)) {
    if (legs === 4) legs = v >= far ? 3 : 4;
    else if (legs % 2 === 0 ? v >= far : v <= near) legs += 1;
    if (legs !== 3) [high, low, again] = [0, null, false];
    else if (low == null) {
      high = Math.max(high, v);
      if (v < fallen * high) [low, again] = [v, false];
    } else {
      low = Math.min(low, v);
      if (v > grown * low) [high, low, again] = [v, null, true];
    }
  }
  const out = (seen(shown).at(-1) ?? 0) >= far;
  return { came: legs >= 2, past: legs === 3, back: low != null, home: legs === 4, again, out };
}
