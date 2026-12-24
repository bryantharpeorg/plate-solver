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
  fitting,
  GOING_S,
  gridOf,
  itemsOf,
  lasts,
  LEAST_S,
  lessFor,
  longer,
  MOST_PANELS,
  MOST_S,
  numbers,
  panels,
  parts,
  pictured,
  placeOf,
  type Grid,
  type Had,
} from "./mosaic";
import { plainly } from "./position";
import { capital, clock, count, sentence, span, whenKept } from "./words";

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
}

/** It was asked for longer than it is up, so it goes on for as long as it is. */
export const cut = (t: Turn) => t.start != null && t.asked != null && t.seconds < t.asked - 60;

/** What each panel gets of the time a mosaic is given, unless someone has said. */
const eachOf = (w: Want & { grid: Grid }, given: number) => w.own ?? eachIn(w.grid, given);
const many = <T extends Pick<Wanted, "grid">>(w: T): w is T & { grid: Grid } => w.grid != null;

/** A mosaic's panels as the console will have them, and what they have already where it goes on from there. */
export function panelled({ grid, had, goesOn }: Pick<Want, "had" | "goesOn"> & { grid: Grid }, each: number) {
  if (had == null || goesOn) return { grid, had };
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
const takes = (w: Want, given: number) => pieces(w, given).reduce((sum, s) => sum + s + GOING_S, 0) - GOING_S;

/**
 * The night by the console's own rule: of the targets that are up, the one that sinks first, for as long as it takes.
 * After every panel of a mosaic it chooses again, so another one can come in between.
 */
function play(wants: Want[], given: number[], now: number): Turn[] {
  const all = [...wants.keys()];
  const left = all.map((i) => pieces(wants[i]!, given[i]!));
  const turns = new Map<number, { start: number; end: number; seconds: number }>();
  /** How long it can still be photographed for, once the telescope has got there. */
  const room = (i: number, at: number) => wants[i]!.until - at - GOING_S;
  /** The next panel there is time for: a later one can need less than the next in line. */
  const next = (i: number, at: number) => left[i]!.findIndex((s) => room(i, at) >= Math.min(LEAST_S, s));
  const fits = (i: number, at: number) => next(i, at) >= 0;
  for (let t = now; ;) {
    const up = all.filter((i) => wants[i]!.from <= t && fits(i, t));
    if (up.length === 0) {
      const rises = all.filter((i) => wants[i]!.from > t && fits(i, wants[i]!.from));
      if (rises.length === 0) break;
      t = Math.min(...rises.map((i) => wants[i]!.from));
      continue;
    }
    // Of two that sink together it takes the first on its list, and that has them in the order they begin.
    const i = [...turns.keys(), ...all]
      .filter((i) => up.includes(i))
      .reduce((a, b) => (wants[b]!.until < wants[a]!.until ? b : a));
    const seconds = Math.min(left[i]!.splice(next(i, t), 1)[0]!, room(i, t));
    const before = turns.get(i);
    const end = t + GOING_S + seconds;
    turns.set(i, { start: before?.start ?? t, end, seconds: (before ? before.seconds + GOING_S : 0) + seconds });
    t = end;
  }
  const none = { start: null, end: null, seconds: 0 };
  return [...turns.keys(), ...all.filter((i) => !turns.has(i))].map((i): Turn => {
    const w = wants[i]!;
    const { from: _, until: __, own: ___, ...rest } = w;
    const got = turns.get(i) ?? none;
    const asked = takes(w, given[i]!);
    const turn = { ...rest, ...got, asked: asked === Infinity ? null : asked };
    if (!many(w)) return turn;
    const each = eachOf(w, given[i]!);
    const { grid, had } = panelled(w, each);
    return { ...turn, each, fit: fitting(grid, each, got.seconds, had) };
  });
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
  return mosaic == null ? plainly(item.name) : `${mosaic.name}, ${placeOf(plan, item)}`;
}

/** One target can be on the list twice, framed in two ways. Then each goes by the name the console has for it. */
function idOf(plan: PlanView, name: string): string {
  const same = plan.items.filter((i) => i.panel == null && itself(i.name) === itself(name));
  return same.length > 1 ? name : itself(name);
}

/** What is on the console's list, the way people count it: a mosaic is one, however many panels it has. */
export function wholes(plan: PlanView): { want: Wanted; items: number[] }[] {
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
    const want: Wanted = {
      id,
      ...(mosaic == null && item.name !== id && { as: item.name }),
      ...(own !== undefined && { own }),
      ...(subs != null && { subs }),
      keep: item.keep_subs,
      ...(mosaic != null && { grid: gridOf(mosaic) }),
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
  plan.expected.length > 0 || plan.items.some((i) => i.done && !pictured(i));

/**
 * What is still to do on the console's list: all of it before it has begun, and later what a night did not get to. What
 * there is a picture of counts. Under cloud the time goes by as well, and the console takes that for done.
 */
function toDo(plan: PlanView): { want: Wanted; items: number[] }[] {
  if (plan.state !== "ended") return wholes(plan);
  return wholes(plan).flatMap(({ want, items }) => {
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
    const begun = left.map((i) => plan.items[i]!).filter((i) => !i.done && pictured(i));
    const rest: Wanted = {
      ...want,
      grid: { ...grid, less, ...(all.length > 0 && { finished: all }) },
      ...(begun.length > 0 && { had: Object.fromEntries(begun.map((i) => [i.panel!.number, i.stacked_s])) }),
    };
    return [{ want: rest, items: left }];
  });
}

/** A list the console has, as one that can be changed here. */
export const listOf = (plan: PlanView): Wanted[] => toDo(plan).map(({ want }) => want);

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
  const left = new Map(toDo(plan).map(({ want }) => [want.id, want]));
  const list = wholes(plan).map(({ want }) => left.get(want.id) ?? want);
  // The same target twice, framed in two ways, is still one name.
  const names = [...new Set(list.map((w) => plainly(w.id)))];
  return { name: nameFor(plan.ended.at, now), of: capital(named(names)), list };
}

/** The runs of these items that are still to come, as one: from the first to the last. */
export function spanOf(plan: PlanView, items: number[]): { start: number; end: number } | undefined {
  const runs = plan.expected.filter((r) => items.includes(r.item));
  if (runs.length === 0) return undefined;
  return { start: Math.min(...runs.map((r) => r.start)), end: Math.max(...runs.map((r) => r.end)) };
}

/** The night as the console expects it, in the order it will happen. */
export function expected(plan: PlanView): Turn[] {
  const turns = toDo(plan).map(({ want: { own = null, ...want }, items }): Turn => {
    const at = spanOf(plan, items);
    const all = items.map((i) => plan.items[i]!);
    const seconds = all.reduce((sum, i) => sum + i.expected_s - i.stacked_s, 0);
    const turn = { ...want, start: at?.start ?? null, end: at?.end ?? null, seconds, asked: own };
    if (want.grid == null) return turn;
    const each = own ?? Math.max(...all.map((i) => i.expected_s));
    return { ...turn, asked: lasts(want.grid, each), each, fit: all.filter((i) => !i.short).length };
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
    return had != null ? [`the ${id} has ${span(Object.values(had).reduce((a, b) => a + b, 0))} so far`] : [];
  });
  if (begun.length === 0) return undefined;
  return `${sentence(begun.join(" and "))} ${begun.length > 1 ? "They" : "It"} would have to start over.`;
}

/** How many of a night's places this list takes: every panel of a mosaic is one. */
export const places = (list: Pick<Wanted, "grid">[]) =>
  list.reduce((sum, { grid }) => sum + (grid != null ? panels(grid) : 1), 0);

/** A few names, and how many more there are. */
export const few = (names: string[], most = 2) =>
  `${names.slice(0, most).map(plainly).join(", ")}${names.length > most ? ` and ${names.length - most} more` : ""}`;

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
  const out = turns.filter((t) => t.start == null);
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
