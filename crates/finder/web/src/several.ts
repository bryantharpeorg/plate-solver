// Several targets in one night. The console puts them in order and says when each will be. The page only
// proposes how to share the night out, so that nobody has to do sums in the dark. Pure, like the guide.
import type { ImagingCameraInfo, ImagingSettings, PlanItem, PlanRequestItem, PlanView } from "./api";
import { itself } from "./framing";
import type { Act, View } from "./guide";
import {
  asked as asMosaic,
  doneIn,
  eachIn,
  finished,
  GOING_S,
  gridOf,
  inOrder,
  itemsOf,
  lasts,
  LEAST_S,
  lessFor,
  longer,
  MOST_PANELS,
  MOST_S,
  numbers,
  panels,
  partOf,
  partOfNight,
  parts,
  pictured,
  placeOf,
  type Grid,
  type Had,
} from "./mosaic";
import { begunAt } from "./photographed";
import { plainly } from "./position";
import { listName } from "./sky/nearby";
import { capital, clock, count, join, sentence, span, whenKept } from "./words";

/** What one press adds to a target's time, and the least a target gets. */
export const STEP_S = 1800;

/** One of tonight's targets, on the list this phone is putting together. */
export interface Wanted {
  id: string;
  /** What the console calls it, where the list it comes from has it framed: "M42 6.2' W 2.1' N". */
  as?: string;
  /**
   * The time someone gave it: seconds, null for as long as it is up. Without one the page proposes it. For a mosaic
   * it is what each panel gets.
   */
  own?: number | null;
  /** Asked for elsewhere by its number of photos, for as long as nobody changes that here. */
  subs?: number;
  /** Whether to keep every photo of it, where that was said elsewhere. */
  keep?: boolean;
  /** It is a mosaic: several photographs side by side. */
  grid?: Grid;
  /** What another night left of that: the seconds each panel has that is not finished, by number. */
  had?: Had;
}

/** What a mosaic goes by on the list. A single photograph of the same target can be on it too. */
export const mosaicId = (around: string) => `${around} mosaic`;
/** The target itself, whichever way it is photographed. */
export const targetOf = (w: Pick<Wanted, "id" | "grid">) => w.grid?.around ?? itself(w.id);

export interface Want extends Wanted {
  /** When it is high enough, in the dark that is left. */
  from: number;
  until: number;
  /** The console has it from another night and goes on with it. A list that was changed it begins from nothing. */
  goesOn?: boolean;
}

/** A stretch of a night. */
export interface Span {
  start: number;
  end: number;
}

/** One target's part of the night. */
export interface Turn extends Omit<Want, "own" | "from" | "until"> {
  /** Null when there is no time for it. A mosaic can have others between its panels. */
  start: number | null;
  end: number | null;
  /** What it will come to, in seconds, with getting from one panel to the next. */
  seconds: number;
  /** What was asked for: seconds, or null for as long as it is up. */
  asked: number | null;
  /** Of a mosaic: what each panel gets, and how many of them there is time for. */
  each?: number;
  fit?: number;
  /** A run of it makes room for another mosaic's hours, or for the time kept for one. */
  broken?: true;
  /** Its times, two or more, where another target is photographed between them: `start` and `end` are the outer two. */
  parts?: Span[];
  /** A mosaic whose nights the console counts: every panel has had what it gets of this one. */
  nightDone?: true;
}

/** It was asked for longer than it is up, so it goes on for as long as it is. */
export const cut = (t: Turn) => t.start != null && t.asked != null && t.seconds < t.asked - 60;

/** What each panel gets of the time a mosaic is given, unless someone has said. */
const eachOf = (w: Want & { grid: Grid }, given: number) => w.own ?? eachIn(w.grid, given);
const many = <T extends Pick<Wanted, "grid">>(w: T): w is T & { grid: Grid } => w.grid != null;

/**
 * When one of the list can be photographed, of the times its object is high enough in the dark that is left. A mosaic
 * still to be laid is laid for the longest of them (101 FR-016), and one with hours is held to its window (FR-013). With
 * none for it, and the camera's turn known, its cells lie in the frame at no time.
 */
export function hoursOf(grid: Grid | undefined, ups: [number, number][], turned = false): [number, number] | undefined {
  if (grid == null || grid.step) return ups[0];
  const laid = grid.laid;
  if (!laid?.fixed) return [...ups].sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
  if (laid.window == null) return turned ? undefined : ups[0];
  const [opens, shuts] = laid.window;
  return ups.map(([a, b]): [number, number] => [Math.max(a, opens), Math.min(b, shuts)]).find(([a, b]) => a < b);
}

/**
 * A mosaic's panels as the console will have them, and what they have already where it goes on from there, or keeps
 * count on their grid.
 */
export function panelled({ grid, had, goesOn }: Pick<Want, "had" | "goesOn"> & { grid: Grid }, each: number) {
  if (had == null || goesOn || !grid.step || grid.counted) return { grid, had };
  const less = numbers(grid).map((i) => [i, lessFor(grid.less[i], each, had[i])] as const);
  return { grid: { ...grid, less: Object.fromEntries(less.filter(([, l]) => l != null)) as Grid["less"] } };
}

/** What is photographed of one that is given this long, in the console's order: all of it at once, or panel by panel. */
function pieces(w: Want, given: number): number[] {
  if (!many(w)) return [given];
  const each = eachOf(w, given);
  const { grid, had } = panelled(w, each);
  return parts(grid, each, had);
}
/** How long all of that takes, with getting from each to the next. */
const takes = (w: Want, given: number) =>
  Math.max(0, pieces(w, given).reduce((sum, s) => sum + s + GOING_S, 0) - GOING_S);

/**
 * One photograph of the console's list: whose it is, when that can be had, and how far it has got. A panel of a mosaic
 * with no typed step says which mosaic's (its place among the targets), and whether that one's grid is fixed.
 */
interface Photo {
  of: number;
  from: number;
  until: number;
  share: number;
  got: number;
  panel?: { mosaic: number; fixed: boolean } | undefined;
}

/** What the console has on its list for one that is given this long: a mosaic's panels one by one, in its order. */
function photos(w: Want, given: number, of: number): Photo[] {
  const when = { of, from: w.from, until: w.until };
  if (!many(w)) return [{ ...when, share: given, got: 0 }];
  const each = eachOf(w, given);
  const { grid, had } = panelled(w, each);
  const panel = grid.step ? undefined : { mosaic: of, fixed: grid.laid?.fixed ?? false };
  return inOrder(grid).flatMap((n) => {
    const all = partOf(grid.less[n], each);
    if (all <= 0) return [];
    // One that has had all of its nights counts as one that has its time.
    const night = partOfNight(grid, n);
    let [share, got] = night > 0 ? [all * night, had?.[n] ?? 0] : [all, all];
    // What the console says a panel still lacks of a night, it does not count as done: of the last part of a night the
    // share is smaller than the page can tell, and with it what is near enough.
    const rest = share - got;
    if (grid.counted && rest > 0 && rest < Math.min(LEAST_S, share / 2)) [share, got] = [2 * rest, rest];
    return [{ ...when, share, got, panel }];
  });
}

// What follows is the console's own rule (rule.rs), for what a night of its list will come to.

const left = (p: Photo) => p.share - p.got;
const over = (p: Photo) => left(p) < Math.min(LEAST_S, p.share / 2);
/** There is time for it before `until`, once the telescope has got there. */
const fits = (p: Photo, at: number, until: number) => !over(p) && until - at - GOING_S >= Math.min(LEAST_S, left(p));

/**
 * What is kept from `at` on for each mosaic with no typed step: the last part of its time, in pieces where need be, for
 * what its panels still get. The one that sinks first takes first (101 FR-016).
 */
function kept(list: Photo[], at: number): [mosaic: number, from: number, to: number][] {
  const mosaics = new Map<number, { from: number; to: number; need: number; least: number; some: boolean }>();
  for (const p of list) {
    if (p.panel == null || over(p)) continue;
    const from = Math.max(p.from, at);
    const m = mosaics.get(p.panel.mosaic) ?? { from, to: p.until, need: 0, least: Infinity, some: false };
    mosaics.set(p.panel.mosaic, m);
    // A minute beside the way there, for what a stop and a start take.
    m.need += GOING_S + 60 + left(p);
    m.least = Math.min(m.least, GOING_S + Math.min(LEAST_S, left(p)));
    m.some ||= fits(p, from, p.until);
  }
  const found: [number, number, number][] = [];
  const order = [...mosaics].filter(([, m]) => m.some).sort(([, x], [, y]) => x.to - y.to);
  for (const [mosaic, m] of order) {
    let need = m.need;
    let free: [number, number][] = [[m.from, m.to]];
    for (const [, a, b] of found)
      free = free
        .flatMap(([from, to]): [number, number][] => [
          [from, Math.min(to, a)],
          [Math.max(from, b), to],
        ])
        .filter(([from, to]) => from < to);
    for (const [from, to] of free.reverse()) {
      if (need < 1) break;
      const start = Math.max(from, to - Math.max(need, m.least));
      need -= to - start;
      found.push([mosaic, start, to]);
    }
  }
  return found;
}

/**
 * What the order has at `at`: of those that are up the one that sinks first, and of two that sink together the one
 * ranked first. `under`: the one under way, which only has to be up. Without one, when there will be something.
 */
function chosen(
  list: Photo[],
  at: number,
  rank: (p: Photo) => number,
  under?: number,
): { start: number } | { wait: number } | undefined {
  const held = kept(list, at);
  // What is no panel has to stay out of what is kept.
  const until = (p: Photo, t: number) =>
    p.panel != null
      ? p.until
      : Math.min(p.until, ...held.filter(([, , to]) => t < to).map(([, from]) => Math.max(from, t)));
  const up = [...list.keys()].filter((i) => {
    const p = list[i]!;
    return p.from <= at && at < p.until && (i === under || fits(p, at, until(p, at)));
  });
  const [first] = up.sort((a, b) => list[a]!.until - list[b]!.until || rank(list[a]!) - rank(list[b]!) || a - b);
  if (first != null) return { start: first };
  const ends = held.map(([, , to]) => to);
  const whens = list.flatMap((p) =>
    [p.from, ...ends.filter((end) => p.from < end)].filter((t) => t > at && fits(p, t, until(p, t))),
  );
  return whens.length > 0 ? { wait: Math.min(...whens) } : undefined;
}

/** When the run of `list[i]` that begins at `at` has to make room: for another mosaic's hours, or for what is kept. */
function room(list: Photo[], i: number, at: number, rank: (p: Photo) => number): number {
  const own = list[i]!.panel?.mosaic;
  // Asked when another mosaic's hours begin, the one under way taking part as long as it is up (101 FR-015).
  const takes = (t: number) => {
    const then = list.map((p, j) => (j === i ? { ...p, got: p.got + Math.max(0, t - at - GOING_S) } : p));
    if (over(then[i]!)) return false;
    const next = chosen(then, t, rank, i);
    if (next == null || !("start" in next) || next.start === i) return false;
    return own == null || then[next.start]!.panel?.mosaic !== own;
  };
  const hours = list
    .filter((p) => p.panel?.fixed && p.panel.mosaic !== own && fits(p, p.from, p.until))
    .map((p) => p.from)
    .filter((t) => t > at)
    .sort((a, b) => a - b)
    .find(takes);
  const mine = list[i]!.panel == null ? kept(list, at).map(([, from]) => from) : [];
  return Math.min(hours ?? Infinity, ...mine);
}

/**
 * The runs of a night with this list from `now` on, how far each of its photographs has got by the end, and its targets
 * in the order they begin. Of two that sink together the console takes the first on its list, and `order` says how that
 * stands for those that have not begun.
 */
function simulate(list: Photo[], now: number, order: number[]) {
  const begun: number[] = [];
  const rank = (p: Photo) => {
    const at = begun.indexOf(p.of);
    return at >= 0 ? at : order.length + order.indexOf(p.of);
  };
  const runs: { i: number; start: number; end: number; broken: boolean }[] = [];
  let then: number | undefined;
  for (let t = now; runs.length < 1000;) {
    // After a panel of a mosaic that is not fixed yet its next one goes next: that photo will fix the grid for it.
    const only = then;
    then = undefined;
    const own =
      only == null
        ? undefined
        : chosen(
            list.map((p) => (p.panel?.mosaic === only ? p : { ...p, from: Infinity })),
            t,
            rank,
          );
    const next = own != null && "start" in own ? own : chosen(list, t, rank);
    if (next == null) break;
    if ("wait" in next) {
      t = next.wait;
      continue;
    }
    const i = next.start;
    const p = list[i]!;
    const cut = room(list, i, t, rank);
    const end = Math.min(t + GOING_S + left(p), cut, p.until);
    list[i] = { ...p, got: p.got + Math.max(0, end - t - GOING_S) };
    runs.push({ i, start: t, end, broken: cut === end });
    if (!begun.includes(p.of)) begun.push(p.of);
    if (cut !== end && p.panel?.fixed === false) then = p.panel.mosaic;
    t = end;
  }
  return { runs, list, begun };
}

/** What each of them comes to in such a night, in the order of the list. */
function told(wants: Want[], given: number[], order: number[], { runs, list }: ReturnType<typeof simulate>): Turn[] {
  return order.map((of): Turn => {
    const w = wants[of]!;
    const { from: _, until: __, own: ___, ...rest } = w;
    const mine = runs.filter((r) => list[r.i]!.of === of);
    const apart = stretches(runs, (r) => list[r.i]!.of === of);
    const stacked = mine.reduce((sum, r) => sum + Math.max(0, r.end - r.start - GOING_S), 0);
    const asked = takes(w, given[of]!);
    const turn = {
      ...rest,
      start: mine[0]?.start ?? null,
      end: mine.at(-1)?.end ?? null,
      // With getting from each of a mosaic's panels to the next.
      seconds: stacked + Math.max(0, new Set(mine.map((r) => r.i)).size - 1) * GOING_S,
      asked: asked === Infinity ? null : asked,
      ...(mine.some((r) => r.broken) && { broken: true as const }),
      ...(apart.length > 1 && { parts: apart }),
    };
    if (!many(w)) return turn;
    return {
      ...turn,
      each: eachOf(w, given[of]!),
      fit: list.filter((p) => p.of === of && over(p)).length,
      ...(w.grid.counted && pieces(w, given[of]!).length === 0 && { nightDone: true as const }),
    };
  });
}

/**
 * The night by the console's own rule. After every panel of a mosaic it chooses again, so another one can come in
 * between, and a mosaic with no typed step has the last of its time kept for it.
 */
function play(wants: Want[], given: number[], now: number): Turn[] {
  const laid = wants.some((w) => w.grid != null && !w.grid.step);
  let order = [...wants.keys()];
  for (let tries = 1; ; tries += 1) {
    const list = order.flatMap((of) => photos(wants[of]!, given[of]!, of));
    const night = simulate(list, now, order);
    // The list has them in the order they begin.
    const next = [...night.begun, ...order.filter((of) => !night.begun.includes(of))];
    // What is kept for a mosaic goes by that order too, so the night is worked out again where it came out another one.
    if (!laid || tries === 4 || next.every((of, at) => of === order[at])) return told(wants, given, next, night);
    order = next;
  }
}

/**
 * Share the night out. Everyone without a time of their own gets the same, the most there is for that in half
 * hours, or all of the time they are up when that is less. The last one goes on for as long as it can.
 */
export function share(all: Want[], now: number): Turn[] {
  // Of two that are up till dawn the console takes the first on its list, and one with no limit would keep the other
  // out. So would a mosaic, late in the night, and that can wait for another one.
  const wants = [...all].sort(
    (a, b) => Number(a.own === null) - Number(b.own === null) || Number(many(a)) - Number(many(b)),
  );
  /** All there is of one that begins then. */
  const most = (w: Want, start = Math.max(now, w.from)) => w.until - start - GOING_S;
  // What a mosaic is given is for all of its panels, so it can be no more than it is up for.
  const even = (w: Want, each: number) => (many(w) ? Math.min(each, most(w)) : each);
  const given = (each: number) => wants.map((w) => (w.own === undefined ? even(w, each) : (w.own ?? Infinity)));
  const fair = (each: number) => {
    const turns = play(wants, given(each), now);
    // One that sinks before it could be begun gets nothing, whatever the others are given.
    return wants.every(
      (w) =>
        most(w) < LEAST_S ||
        turns.find((t) => t.id === w.id)!.seconds >= Math.min(takes(w, w.own ?? even(w, each)), most(w)) - 1,
    );
  };
  let each = MOST_S;
  if (wants.some((w) => w.own == null)) while (each > STEP_S && !fair(each)) each -= STEP_S;
  let times = given(each);
  let turns = play(wants, times, now);
  // The one that goes on the longest: another can have come in between its panels.
  const last = turns.reduce<Turn | undefined>((a, b) => ((b.end ?? 0) > (a?.end ?? 0) ? b : a), undefined)?.id;
  // Before one that rises late there can be hours to spare. Whoever comes before it has those as well, half an hour
  // each in turn, as far as that takes nothing from the others.
  let more = wants.flatMap((w, i) => (w.own === undefined && w.id !== last ? [i] : []));
  while (more.length > 0)
    more = more.filter((i) => {
      const { id, until, grid } = wants[i]!;
      const had = turns.find((t) => t.id === id)!;
      const next = times[i]! + STEP_S;
      if (had.start == null || next > MOST_S) return false;
      const all = until - had.start - GOING_S;
      const longer = times.map((s, j) => (j !== i ? s : next < all ? next : grid == null ? Infinity : all));
      const then = play(wants, longer, now);
      const fits = turns.every((t) => {
        const now = then.find((other) => other.id === t.id)!;
        // Half an hour among many panels can be too little to make any of them longer. The next one may do.
        if (t === had) return now.seconds > t.seconds + 60 || (grid != null && next < all);
        return now.seconds >= t.seconds && (t.id !== last || now.start === t.start);
      });
      if (fits) [times, turns] = [longer, then];
      return fits;
    });
  /** What each is given when the last one gets this much more. One that was given too much gets all there is of it. */
  const whole = (spare: number) =>
    wants.map((w, i) => {
      const t = turns.find((t) => t.id === w.id)!;
      if (w.own !== undefined || t.start == null || (t.id !== last && !cut(t))) return times[i]!;
      if (w.grid == null) return Infinity;
      return Math.min(Math.max(times[i]!, t.seconds) + (t.id === last ? spare : 0), most(w, t.start));
    });
  let spare = last == null ? 0 : wants.find((w) => w.id === last)!.until - turns.find((t) => t.id === last)!.end!;
  let then = play(wants, whole(spare), now);
  // Longer panels push back whoever comes in between them. That may cost a few minutes, and no panel or whole target.
  const loses = (t: Turn) => {
    const now = then.find((other) => other.id === t.id)!;
    return now.seconds < Math.max(t.seconds - 600, Math.min(t.seconds, LEAST_S)) || (now.fit ?? 0) < (t.fit ?? 0);
  };
  while (spare > 0 && turns.some(loses)) {
    spare = Math.max(0, spare - 600);
    then = play(wants, whole(spare), now);
  }
  return then;
}

/** Dawn comes before anything could be photographed. */
export const tooLate = (now: number, dawn: number) => dawn - now < GOING_S + LEAST_S;

/** Those that are too low for the rest of the night, whatever the others are given. */
export const sunk = (wants: Want[], now: number): string[] =>
  wants.filter((w) => tooLate(Math.max(now, w.from), w.until)).map((w) => w.id);

/**
 * The list as the console takes it, in the order they come: of two that sink together it takes the first. `placed` says
 * how a target was framed tonight, if it was: the list goes there as well.
 */
export const asking = (
  turns: Turn[],
  keep: boolean,
  placed: (id: string) => string | null = () => null,
): PlanRequestItem[] =>
  turns.map(({ id, as = id, grid, had, asked, each = asked, subs, keep: own }) => ({
    target: grid?.around ?? placed(id) ?? as,
    ...(grid != null && { mosaic: asMosaic(panelled({ grid, had }, each ?? MOST_S).grid) }),
    keep_subs: own ?? keep,
    ...(subs != null
      ? { subs }
      : each == null
        ? { until_set: true as const }
        : { duration_s: Math.min(MOST_S, Math.max(LEAST_S, each)) }),
  }));

/** What to call one of the photographs of a night: a mosaic's by how many of them there are. */
export function nameOf(plan: PlanView, i: number): string {
  const item = plan.items[i]!;
  const mosaic = item.panel && plan.mosaics?.[item.panel.mosaic];
  return mosaic == null ? listName(item.name) : `${mosaic.name}, ${placeOf(plan, item)}`;
}

/** One target can be on the list twice, framed in two ways. Then each goes by the name the console has for it. */
function idOf(plan: PlanView, name: string): string {
  const same = plan.items.filter((i) => i.panel == null && itself(i.name) === itself(name));
  return same.length > 1 ? name : itself(name);
}

/** What is said to be had of a panel that gets nothing more tonight: more seconds than any panel is given. */
const SPENT = MOST_S;

/** A night's runs begin no earlier than this before its end: it is from one evening to the next morning. */
const NIGHT_S = 72_000;

/**
 * What the console says of the panels of a mosaic whose nights it counts (101 FR-020): by number the nights each had
 * before the one the list is looked at in, what it has of that one, and what it has of all of them. `own`: the time each
 * panel was asked for, where the console gives a count of photos.
 */
function counted(plan: PlanView, items: number[], nights: number, own?: number | null, now?: number) {
  if (items.every((i) => plan.items[i]!.nights_had == null)) return undefined;
  const night = plan.night?.end;
  const before: Record<number, number> = {};
  const had: Had = {};
  const sofar: Had = {};
  for (const i of items) {
    const item = plan.items[i]!;
    const { panel, nights_had, left_s, left_subs, duration_s, subs, saved_runs = [], cut_runs = [] } = item;
    if (nights_had == null) continue;
    const number = panel!.number;
    if (item.stacked_s > 0) sofar[number] = item.stacked_s;
    const [still, whole] = left_s != null ? [left_s, duration_s] : [left_subs, subs];
    /** The share of a whole night that it still gets. */
    const rest = still != null && whole ? still / whole : undefined;
    // Looked at after the list's own night, or with no photo from it: then the console counts from the next one.
    const runs = [...saved_runs, ...cut_runs];
    const later =
      night != null &&
      ((now != null && now >= night) || (runs.length > 0 && runs.every((run) => begunAt(run) < night - NIGHT_S)));
    // `nights_had` has this night's part in it: a whole night less what is still to come.
    const past = rest == null ? nights_had : !later ? nights_had + rest - 1 : rest < 1 ? nights - rest : nights_had;
    // To a hundredth, as the console orders by it.
    const near = Math.round(past);
    before[number] = Math.max(0, Math.abs(past - near) < 0.011 ? near : Math.round(past * 100) / 100);
    if (rest == null || later) continue;
    const seconds = duration_s ?? own ?? 0;
    const got = rest === 0 ? SPENT : Math.round(seconds * (Math.min(1, nights - before[number]) - rest));
    if (got > 0) had[number] = got;
  }
  return { grid: { counted: true, before, sofar }, had };
}

/** What is on the console's list, the way people count it: a mosaic is one, however many panels it has. */
export function wholes(plan: PlanView, now?: number): { want: Wanted; items: number[] }[] {
  // Of what was asked for by its number of photos the console says how long it will take, but not once the night is
  // over. How long they took so far is as good, and with none so far it gets its share like the others.
  const photos = sum(plan.items, "stacked_subs");
  const each = photos > 0 ? sum(plan.items, "stacked_s") / photos : undefined;
  const takes = (subs: number | null, items: number[]) => {
    if (plan.state !== "ended" || subs == null) return Math.max(...items.map((i) => plan.items[i]!.expected_s));
    return each ? Math.round(subs * each) : undefined;
  };
  return plan.items.flatMap((item, i) => {
    const mosaic = item.panel && plan.mosaics?.[item.panel.mosaic];
    const items = mosaic == null ? [i] : itemsOf(plan, item.panel!.mosaic);
    if (items[0] !== i) return [];
    const share = mosaic?.request ?? item;
    const { subs = null } = share as { subs?: number | null };
    const { duration_s = null } = share as { duration_s?: number | null };
    const own = item.until_set ? null : (duration_s ?? takes(subs, items));
    const id = mosaic == null ? idOf(plan, item.name) : mosaicId(mosaic.name);
    const grid = mosaic == null ? undefined : gridOf(mosaic);
    const nights = grid && counted(plan, items, grid.nights ?? 1, own, now);
    const want: Wanted = {
      id,
      ...(mosaic == null && item.name !== id && { as: item.name }),
      ...(own !== undefined && { own }),
      ...(subs != null && { subs }),
      keep: item.keep_subs,
      ...(grid != null && { grid: { ...grid, ...nights?.grid } }),
      ...(nights != null && Object.keys(nights.had).length > 0 && { had: nights.had }),
    };
    return [{ want, items }];
  });
}

/** It is still the night that this list was for: until dawn, or where nobody knows when that is for half a day. */
export const tonights = (plan: PlanView, now: number) => now < (plan.night?.end ?? (plan.ended?.at ?? 0) + 43_200);

/** Every one of them has had its turn, or none can be photographed any more that night. */
export const ranOut = ({ ended }: Pick<PlanView, "ended">) => /^(done|night_end)$/.test(ended?.reason ?? "");

/**
 * A list that has ended and is still offered. The same night that is one with anything missing that can still be had: a
 * list that ran out has nothing left that is up, but a target whose time went by without a picture may be. A mosaic that
 * is not finished stays on it for as many nights as it takes.
 */
const offered = (plan: PlanView, now: number): boolean =>
  plan.state === "ended" &&
  plan.items.some((i) =>
    i.panel != null ? !finished(i) : tonights(plan, now) && (i.done ? !pictured(i) : !ranOut(plan)),
  );
export const unfinished = (plan: PlanView | null | undefined, now: number): plan is PlanView =>
  plan != null && offered(plan, now);
/**
 * Something of it can still be had tonight. Of what is too low until dawn the console expects nothing. Nor does it of
 * what has had its time and no picture, but that goes on a list of its own.
 */
export const goesFurther = (plan: PlanView) =>
  (plan.expected.length > 0 || plan.items.some((i) => i.done && !pictured(i))) && !plan.items.every(spent);
/** It gets nothing more in the night the console looks at it in: it has all of its time, or all of this night's. */
const spent = (item: PlanItem) => finished(item) || item.left_s === 0 || item.left_subs === 0;
/** Whether carrying on a list would photograph anything: of this night something is left, or the next one has begun. */
export const somethingLeft = (plan: PlanView, now: number) => !tonights(plan, now) || !plan.items.every(spent);

/**
 * What is still to do on the console's list: all of it before it has begun, and later what a night did not get to. What
 * there is a picture of counts. Under cloud the time goes by as well, and the console takes that for done.
 */
function toDo(plan: PlanView, now?: number): { want: Wanted; items: number[] }[] {
  if (plan.state !== "ended") return wholes(plan, now);
  return wholes(plan, now).flatMap(({ want, items }) => {
    const { grid, own, subs } = want;
    if (grid == null) {
      const item = plan.items[items[0]!]!;
      if (finished(item)) return [];
      if (!pictured(item)) return [{ want, items }];
      const rest: Wanted = {
        ...want,
        ...(own != null && { own: Math.max(LEAST_S, own - item.stacked_s) }),
        ...(subs != null && { subs: Math.max(1, subs - item.stacked_subs) }),
      };
      return [{ want: rest, items }];
    }
    const left = items.filter((i) => !finished(plan.items[i]!));
    if (left.length === 0) return [];
    const done = items.filter((i) => !left.includes(i)).map((i) => plan.items[i]!.panel!.number);
    const less = { ...grid.less, ...Object.fromEntries(done.map((i) => [i, "done" as const])) };
    const all = [...(grid.finished ?? []), ...done];
    // Where nights are counted, one night more brings a finished panel back.
    const marks = grid.counted && done.length > 0 ? { marks: grid.less } : {};
    const rest: Wanted = { ...want, grid: { ...grid, less, ...(all.length > 0 && { finished: all }), ...marks } };
    // Of a mosaic whose nights the console counts that is said already. Else it keeps count of what every panel has on
    // its own grid.
    const begun = items
      .map((i) => plan.items[i]!)
      .filter((i) => !grid.counted && (grid.step ? !i.done && pictured(i) : i.stacked_s > 0));
    if (begun.length > 0) rest.had = Object.fromEntries(begun.map((i) => [i.panel!.number, i.stacked_s]));
    return [{ want: rest, items: left }];
  });
}

/** A list the console has, as one that can be changed here. */
export const listOf = (plan: PlanView, now?: number): Wanted[] => toDo(plan, now).map(({ want }) => want);

/** Names in a row, and how many more there are: "M42, M81 and IC 1805", "M42, M81 and 3 more". */
function named(names: string[], most = 3): string {
  const all = names.length > most ? [...names.slice(0, most - 1), `${names.length - most + 1} more`] : names;
  return [all.slice(0, -1).join(", "), all.at(-1)].filter(Boolean).join(" and ");
}

/** What a list that is over is called on another night: after two cloudy ones it isn't last night's any more. */
function nameFor(at: number, now: number): string {
  const when = whenKept(at, now);
  if (/night$/.test(when)) return "Last night's list";
  return /\d/.test(when) ? `The list of ${when}` : `${when}'s list`;
}

/**
 * The console's list of another night, to be done again: what isn't finished for what is missing, what is finished for
 * the same again. None while it is still tonight's, or on offer by itself for what it has not finished.
 */
export function lastList(plan: PlanView | null | undefined, now: number) {
  if (plan?.state !== "ended" || plan.ended == null || plan.items.length === 0) return null;
  if (tonights(plan, now) || offered(plan, now)) return null;
  const left = new Map(toDo(plan, now).map(({ want }) => [want.id, want]));
  // A mosaic on its grid that is finished gets a night more: the console has count of the others (101 FR-027). Of one
  // that is finished it gives no window, so until it has the list again that one is taken to be open.
  const again = (w: Wanted) => {
    if (w.grid == null || w.grid.step) return w;
    const laid = w.grid.laid && { ...w.grid.laid, window: [0, Number.MAX_SAFE_INTEGER] as [number, number] };
    return { ...w, grid: { ...w.grid, ...(laid && { laid }), nights: (w.grid.nights ?? 1) + 1 } };
  };
  const list = wholes(plan, now).map(({ want }) => left.get(want.id) ?? again(want));
  // The same target twice, framed in two ways, is still one name.
  const names = [...new Set(list.map((w) => listName(w.id)))];
  return { name: nameFor(plan.ended.at, now), of: capital(named(names)), list };
}

/**
 * The times of one target among the runs of a night, which `mine` tells it by: one, unless another target's run lies
 * between two of them (101 US10-S9).
 */
function stretches<T extends Span>(runs: T[], mine: (run: T) => boolean): Span[] {
  const all: Span[] = [];
  let on = false;
  for (const run of [...runs].sort((a, b) => a.start - b.start)) {
    if (mine(run) && on) all.at(-1)!.end = Math.max(all.at(-1)!.end, run.end);
    else if (mine(run)) all.push({ start: run.start, end: run.end });
    on = mine(run);
  }
  return all;
}

/** From the first of its times to the last, and each of them where there are two or more. */
function spread(all: Span[]): (Span & { parts?: Span[] }) | undefined {
  if (all.length === 0) return undefined;
  return { start: all[0]!.start, end: all.at(-1)!.end, ...(all.length > 1 && { parts: all }) };
}

/** The runs of these items that are still to come. */
export const spanOf = (plan: PlanView, items: number[]) =>
  spread(stretches(plan.expected, (r) => items.includes(r.item)));

/** The night as the console expects it, in the order it will happen. */
export function expected(plan: PlanView): Turn[] {
  const turns = toDo(plan).map(({ want: { own = null, ...want }, items }): Turn => {
    const at = spanOf(plan, items);
    const all = items.map((i) => plan.items[i]!);
    const seconds = all.reduce((sum, i) => sum + i.expected_s - i.stacked_s, 0);
    const turn = { ...want, ...(at ?? { start: null, end: null }), seconds, asked: own };
    if (want.grid == null) return turn;
    const each = own ?? Math.max(...all.map((i) => i.expected_s));
    return {
      ...turn,
      asked: lasts(want.grid, each),
      each,
      fit: all.filter((i) => !i.short).length,
      ...(want.grid.counted && parts(want.grid, each, want.had).length === 0 && { nightDone: true as const }),
    };
  });
  return turns.sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity));
}

/**
 * One step longer or shorter: each of a mosaic's panels by a few minutes, anything else in whole half hours. Longer
 * than it is up is as long as it is up.
 */
export function stepped(t: Turn, up: boolean, until: number): number | null | undefined {
  if (t.grid != null) return longer(t.grid, t.each ?? LEAST_S, up);
  const all = t.asked == null || cut(t);
  const now = all ? t.seconds : t.asked!;
  if (up) {
    if (all) return undefined;
    const next = (Math.floor(now / STEP_S + 0.01) + 1) * STEP_S;
    return next > MOST_S || (t.start != null && next >= until - t.start - GOING_S) ? null : next;
  }
  const next = (Math.ceil(now / STEP_S - 0.01) - 1) * STEP_S;
  return next >= STEP_S ? next : undefined;
}

/** From when to when, saying morning or evening once where once is enough: "9:01 to 11:01 PM". */
export function between(from: number, to: number): string {
  const [a, b] = [clock(from), clock(to)];
  const half = /\s?[AP]M$/i;
  return a.match(half)?.[0] === b.match(half)?.[0] ? `${a.replace(half, "")} to ${b}` : `${a} to ${b}`;
}

/** How long one gets, for its row. */
export const lasting = (t: Turn) => span(Math.round(t.seconds / 60) * 60);

/** What it comes to: how long, or that it is not what was asked for. Of a mosaic, how many panels there is time for. */
export const comesTo = (t: Turn): string =>
  t.grid != null ? panelsOf(t) : cut(t) ? `not ${span(Math.round(t.asked! / 60) * 60)}` : lasting(t);

/** How many of a mosaic's panels there are to photograph, and how many of those there is time for. */
export function panelsOf(t: Pick<Turn, "grid" | "fit">): string {
  const all = panels(t.grid!);
  const left = doneIn(t.grid!) > 0;
  if (t.fit == null || t.fit >= all) return `${count(all, "panel")}${left ? " left" : ""}`;
  return left ? `${t.fit || "none"} of the ${all} left` : `${t.fit} of ${count(all, "panel")}`;
}

/** What would be lost if these came off the list: how far a mosaic has got that is not finished yet. */
export function loss(gone: Pick<Wanted, "id" | "grid" | "had">[]): string | undefined {
  const begun = gone.flatMap(({ id, grid, had }) => {
    const done = grid != null ? doneIn(grid) : 0;
    if (done > 0) return [`${done} of the ${id}'s ${done + panels(grid!)} panels ${done > 1 ? "are" : "is"} done`];
    // Where nights are counted, what each panel has of all of them.
    const got = grid?.counted ? Object.values(grid.sofar ?? {}) : Object.values(had ?? {});
    return got.length > 0 ? [`the ${id} has ${span(got.reduce((a, b) => a + b, 0))} so far`] : [];
  });
  if (begun.length === 0) return undefined;
  return `${sentence(begun.join(" and "))} ${begun.length > 1 ? "They" : "It"} would have to start over.`;
}

/** How many of a night's places this list takes: every panel of a mosaic is one. */
export const places = (list: Pick<Wanted, "grid">[]) =>
  list.reduce((sum, { grid }) => sum + (grid != null ? panels(grid) : 1), 0);

/** A few names, and how many more there are. */
export const few = (names: string[], most = 2) =>
  `${names.slice(0, most).map(listName).join(", ")}${names.length > most ? ` and ${names.length - most} more` : ""}`;

/**
 * What a list takes of the disk: every stacked picture, the photos that are to be kept, and for a while those of one
 * more target. The console says so itself, but of a list that another night has left only once it goes on, and
 * whoever could make room may be gone then.
 */
export function needOf(
  turns: Turn[],
  keep: boolean,
  { width, height }: Pick<ImagingCameraInfo, "width" | "height">,
  { binning, exposure_ms }: Pick<ImagingSettings, "binning" | "exposure_ms">,
): number {
  const [w, h] = [width, height].map((side) => side / Math.max(1, binning)) as [number, number];
  const stack = 15 * Math.ceil(w) * Math.ceil(h) + 2 ** 24;
  const photos = (seconds: number) => Math.ceil((seconds * 1000) / exposure_ms) * 2 * Math.floor(w) * Math.floor(h);
  let [need, spare] = [0, 0];
  for (const { grid, fit = 0, each = 0, seconds, start, keep: own } of turns) {
    if (start == null) continue;
    // Of those that don't fit any more one is begun all the same. Nothing is photographed on the way to the next.
    const runs = grid != null ? Math.min(panels(grid), fit + 1) : 1;
    const all = photos(seconds - (runs - 1) * GOING_S);
    need += runs * stack;
    if (own ?? keep) need += all;
    else spare = Math.max(spare, grid != null ? Math.min(all, photos(each)) : all);
  }
  return need + spare;
}

/** What the list says while targets are being added to it. */
export function addView(ids: string[]): View {
  const [one] = ids;
  return {
    title:
      ids.length > 1
        ? `${ids.length} targets tonight`
        : one != null
          ? `${capital(plainly(one))}, and what else?`
          : "Pick tonight's targets",
    line: "Tap one to add it, or to take it off.",
    tone: "plain",
    ...(one != null && { main: { deed: "go.choose" as const, label: `Plan ${count(ids.length, "target")}` } }),
    more: [],
  };
}

export const BEGIN = "Start the night";

/** What the night's own page says above its list. */
export function nightView(
  turns: Turn[],
  {
    away,
    sunset,
    disk,
    keeps = false,
    sharp = true,
    late = false,
    low = [],
    sunrise = null,
    begin = BEGIN,
    waits = [],
  }: {
    /** The telescope puts itself away at the end. */
    away: boolean;
    /** Until then it cannot start. Null once the Sun is down. */
    sunset: number | null;
    disk?: PlanView["disk"];
    /** Every photo of at least one of them is to be kept, and those take by far the most room. */
    keeps?: boolean;
    /** The camera has been focused tonight. */
    sharp?: boolean;
    /** It is as good as dawn. */
    late?: boolean;
    /** Those that are too low for the rest of the night. */
    low?: string[];
    sunrise?: number | null;
    /** What the button says: of a night that was under way already, that it goes on. */
    begin?: string;
    /** When the mosaics on it can go on, where that is to be said. */
    waits?: string[];
  },
): View {
  const several = turns.length > 1;
  const end = Math.max(0, ...turns.map((t) => t.end ?? 0));
  const only = capital(plainly(turns[0]!.id));
  const title = `${several ? count(turns.length, "target") : only}${end > 0 ? `, until ${clock(end)}` : ""}`;
  const over = places(turns) - MOST_PANELS;
  if (over > 0) {
    const each = turns.some((t) => t.grid != null) ? ", and every panel is one" : "";
    return {
      title,
      line: `There is room for ${MOST_PANELS} on one night's list${each}. Take ${over} off.`,
      tone: "warn",
      more: [],
    };
  }
  if (late)
    return {
      title,
      line: "It's too close to dawn to begin. The list keeps until the evening.",
      tone: "plain",
      more: [],
    };
  const ready = sunset == null && end > 0;
  const start: Act = { deed: "go.choose", label: begin };
  const anyway: Act = { ...start, label: begin === BEGIN ? "Start anyway" : "Carry on anyway" };
  const { need_bytes: need, free_bytes: free } = disk ?? {};
  if (need != null && free != null && need > free) {
    const [takes, has] = [need, free].map((bytes) => `${Math.round(bytes / 1e9)}\u00a0GB`);
    // To do without the single photos, or without the end of the night: neither is for the page to recommend.
    return {
      title,
      line: keeps
        ? `Every photo would take ${takes} and the disk has ${has} left.`
        : `The pictures need ${takes} and the disk has ${has} left. Make room on it first.`,
      tone: "warn",
      ...(ready && { main: anyway, mild: true }),
      more: keeps ? [{ deed: "night.trim", label: "Keep only the stacked pictures" }] : [],
    };
  }
  // Nobody will be there later to put it right, so that comes first, and to start all the same is the small button.
  if (ready && !sharp)
    return {
      title,
      line: "The camera hasn't been focused tonight.",
      tone: "warn",
      main: { deed: "focus.start", label: "Focus first" },
      more: [anyway],
    };
  const say = (line: string, tone: View["tone"] = "plain"): View => ({
    title,
    line,
    tone,
    ...(ready && { main: start }),
    more: [],
  });
  // A mosaic that has had this night's part has nothing missing.
  const out = turns.filter((t) => t.start == null && !t.nightDone);
  // Where a mosaic's hours are yet to come, that says more than anything about tonight.
  if (waits.length > 0 && out.every((t) => t.grid != null)) return say(join(...waits));
  const had = turns.filter((t) => t.nightDone);
  if (out.length === 0 && had.length > 0 && end === 0) {
    const names = few(had.map((t) => t.grid!.around));
    return say(`${names} ${had.length > 1 ? "have had their" : "has had its"} time for tonight.`);
  }
  const gone = out.filter((t) => low.includes(t.id));
  // A mosaic is for as many nights as it takes, so that stays on the list.
  const single = gone.filter((t) => t.grid == null);
  const sunken = single.length > 0 ? single : gone;
  if (sunken.length > 0) {
    const [are, them, they] = sunken.length > 1 ? ["are", "them", "They wait"] : ["is", "it", "It waits"];
    const then = sunken === single ? `Take ${them} off the list.` : `${they} for another night.`;
    const tone = sunken === single ? "warn" : "plain";
    return say(`${capital(few(sunken.map((t) => t.id)))} ${are} too low for the rest of tonight. ${then}`, tone);
  }
  if (out.length > 0) {
    const spare = turns.some((t) => t.start != null && stepped(t, false, 0) !== undefined);
    const names = few(out.map((t) => t.id));
    return say(`No time left for ${names}.${spare ? " Give another target less time." : ""}`, "warn");
  }
  if (sunset != null) return say(`It can start after sunset, at ${clock(sunset)}.`);
  const later = turns.reduce((sum, t) => sum + (t.fit != null ? panels(t.grid!) - t.fit : 0), 0);
  const first =
    later > 0
      ? `${count(later, "panel")} ${later > 1 ? "are" : "is"} left for another night. `
      : several
        ? "Whichever sets first goes first. "
        : "";
  const then = `${first}${several ? "After the last one" : "Then"}`;
  return say(
    away
      ? `${then} the telescope puts itself away.`
      : `${then} it stays where it points, so cap the tube before sunrise${sunrise != null ? `, ${clock(sunrise)}` : ""}.`,
  );
}

export const sum = (items: PlanItem[], of: "stacked_s" | "stacked_subs") => items.reduce((all, i) => all + i[of], 0);
