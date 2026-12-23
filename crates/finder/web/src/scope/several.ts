// Several targets in one night. The console puts them in order and says when each will be. The page only
// proposes how to share the night out, so that nobody has to do sums in the dark. Pure, like the guide.
import type { ImagingCameraInfo, ImagingSettings, PlanItem, PlanRequestItem, PlanView } from "../api";
import type { Act, Part, View } from "./guide";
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
  longer,
  MOST_PANELS,
  MOST_S,
  panels,
  placeOf,
  tally,
  type Grid,
} from "./mosaic";
import { clock, count, span } from "./words";

/** What one press adds to a target's time, and the least a target gets. */
export const STEP_S = 1800;

/** One of tonight's targets, on the list this phone is putting together. */
export interface Wanted {
  id: string;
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
}

/** What a mosaic goes by on the list. A single photograph of the same target can be on it too. */
export const mosaicId = (around: string) => `${around} mosaic`;
/** The target itself, whichever way it is photographed. */
export const targetOf = (w: Pick<Wanted, "id" | "grid">) => w.grid?.around ?? w.id;

export interface Want extends Wanted {
  /** When it is high enough, in the dark that is left. */
  from: number;
  until: number;
}

/** One target's part of the night. */
export interface Turn extends Omit<Wanted, "own"> {
  /** Null when there is no time for it. */
  start: number | null;
  end: number | null;
  /** What it will come to, in seconds. */
  seconds: number;
  /** What was asked for: seconds, or null for as long as it is up. */
  asked: number | null;
  /** Of a mosaic: what each panel gets, and how many of them there is time for. */
  each?: number;
  fit?: number;
}

/** It was asked for longer than it is up, so it goes on for as long as it is. */
const cut = (t: Turn) => t.start != null && t.asked != null && t.seconds < t.asked - 60;

/** What each panel gets of the time a mosaic is given, unless someone has said. */
const eachOf = (w: Want & { grid: Grid }, given: number) => w.own ?? eachIn(w.grid, given);
const many = <T extends Wanted>(w: T): w is T & { grid: Grid } => w.grid != null;
/** How long one takes when it is given this long: a mosaic, until all of its panels are done. */
const takes = (w: Want, given: number) => (many(w) ? lasts(w.grid, eachOf(w, given)) : given);

/** One target's part of the night, when it is given this long and its turn comes then. */
function turnOf(w: Want, given: number, start: number | null): Turn {
  const { from: _, until, own: __, ...rest } = w;
  const asked = takes(w, given);
  const seconds = start == null ? 0 : Math.min(asked, until - start - GOING_S);
  const each = many(w) ? eachOf(w, given) : undefined;
  return {
    ...rest,
    start,
    end: start == null ? null : start + GOING_S + seconds,
    seconds,
    asked: asked === Infinity ? null : asked,
    ...(many(w) && { each, fit: fitting(w.grid, each!, seconds) }),
  };
}

/** The night by the console's own rule: of the targets that are up, the one that sinks first, for as long as it takes. */
function play(wants: Want[], given: number[], now: number): Turn[] {
  const asked = wants.map((w, i) => takes(w, given[i]!));
  const waiting = new Set(wants.keys());
  const turns: Turn[] = [];
  /** How long it can still be photographed for, once the telescope has got there. */
  const room = (i: number, at: number) => wants[i]!.until - at - GOING_S;
  const fits = (i: number, at: number) => room(i, at) >= Math.min(LEAST_S, asked[i]!);
  for (let t = now; waiting.size > 0;) {
    const up = [...waiting].filter((i) => wants[i]!.from <= t && fits(i, t));
    if (up.length === 0) {
      const rises = [...waiting].map((i) => ({ i, at: wants[i]!.from })).filter(({ i, at }) => at > t && fits(i, at));
      if (rises.length === 0) break;
      t = Math.min(...rises.map(({ at }) => at));
      continue;
    }
    const i = up.reduce((a, b) => (wants[b]!.until < wants[a]!.until ? b : a));
    turns.push(turnOf(wants[i]!, given[i]!, t));
    waiting.delete(i);
    t = turns.at(-1)!.end!;
  }
  return [...turns, ...[...waiting].map((i) => turnOf(wants[i]!, given[i]!, null))];
}

/**
 * Share the night out. Everyone without a time of their own gets the same, the most there is for that in half
 * hours, or all of the time they are up when that is less. The last one goes on for as long as it can.
 */
export function share(all: Want[], now: number): Turn[] {
  // Of two that are up till dawn the console takes the first on its list, and one with no limit would keep the other out.
  const wants = [...all].sort((a, b) => Number(a.own === null) - Number(b.own === null));
  const given = (each: number) => wants.map((w) => (w.own === undefined ? each : (w.own ?? Infinity)));
  const fair = (each: number) => {
    const turns = play(wants, given(each), now);
    return wants.every((w) => {
      const most = w.until - Math.max(now, w.from) - GOING_S;
      return turns.find((t) => t.id === w.id)!.seconds >= Math.min(takes(w, w.own ?? each), most) - 1;
    });
  };
  let each = MOST_S;
  if (wants.some((w) => w.own == null)) while (each > STEP_S && !fair(each)) each -= STEP_S;
  let times = given(each);
  let turns = play(wants, times, now);
  const last = turns.filter((t) => t.start != null).at(-1);
  // Before one that rises late there can be hours to spare. Whoever comes before it has those as well, half an hour
  // each in turn, as far as that takes nothing from the others.
  let more = wants.flatMap((w, i) => (w.own === undefined && w.id !== last?.id ? [i] : []));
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
        return t === had
          ? now.seconds > t.seconds + 60
          : t.id === last?.id
            ? now.start === t.start
            : now.seconds >= t.seconds;
      });
      if (fits) [times, turns] = [longer, then];
      return fits;
    });
  return turns.map((t) => {
    const want = wants.find((w) => w.id === t.id)!;
    if (want.own !== undefined || t.start == null || (t.id !== last?.id && !cut(t))) return t;
    const all = want.until - t.start - GOING_S;
    return turnOf(want, want.grid == null ? Infinity : all, t.start);
  });
}

/** Dawn comes before anything could be photographed. */
export const tooLate = (now: number, dawn: number) => dawn - now < GOING_S + LEAST_S;

/** Those that are too low for the rest of the night, whatever the others are given. */
export const sunk = (wants: Want[], now: number): string[] =>
  wants.filter((w) => tooLate(Math.max(now, w.from), w.until)).map((w) => w.id);

/** The list as the console takes it, in the order they come: of two that sink together it takes the first. */
export const asking = (turns: Turn[], keep: boolean): PlanRequestItem[] =>
  turns.map(({ id, grid, asked, each = asked, subs, keep: own }) => ({
    target: targetOf({ id, grid }),
    ...(grid != null && { mosaic: asMosaic(grid) }),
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
  return mosaic == null ? item.name : `${mosaic.name}, ${placeOf(plan, item)}`;
}

/** What is on the console's list, the way people count it: a mosaic is one, however many panels it has. */
function wholes(plan: PlanView): { want: Wanted; items: number[] }[] {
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
    const want: Wanted = {
      id: mosaic == null ? item.name : mosaicId(mosaic.name),
      ...(own !== undefined && { own }),
      ...(subs != null && { subs }),
      keep: item.keep_subs,
      ...(mosaic != null && { grid: gridOf(mosaic) }),
    };
    return [{ want, items }];
  });
}

/** A mosaic that is not finished stays on the list, for as many nights as it takes. */
export const unfinished = (plan: PlanView | null | undefined): plan is PlanView =>
  plan?.state === "ended" && plan.items.some((i) => i.panel != null && !finished(i));

/** What is still to do on the console's list: all of it before it has begun, and later what a night did not get to. */
function toDo(plan: PlanView): { want: Wanted; items: number[] }[] {
  if (plan.state !== "ended") return wholes(plan);
  return wholes(plan).flatMap(({ want, items }) => {
    const { grid, own, subs } = want;
    if (grid == null) {
      const { done, stacked_s, stacked_subs } = plan.items[items[0]!]!;
      if (done) return [];
      const rest: Wanted = {
        ...want,
        ...(own != null && { own: Math.max(LEAST_S, own - stacked_s) }),
        ...(subs != null && { subs: Math.max(1, subs - stacked_subs) }),
      };
      return [{ want: rest, items }];
    }
    const left = items.filter((i) => !finished(plan.items[i]!));
    if (left.length === 0) return [];
    const done = items.filter((i) => !left.includes(i)).map((i) => plan.items[i]!.panel!.number);
    const less = { ...grid.less, ...Object.fromEntries(done.map((i) => [i, "done" as const])) };
    const all = [...(grid.finished ?? []), ...done];
    return [{ want: { ...want, grid: { ...grid, less, ...(all.length > 0 && { finished: all }) } }, items: left }];
  });
}

/** A list the console has, as one that can be changed here. */
export const listOf = (plan: PlanView): Wanted[] => toDo(plan).map(({ want }) => want);

/** The runs of these items that are still to come, as one: from the first to the last. */
function spanOf(plan: PlanView, items: number[]): { start: number; end: number } | undefined {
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

/** How many of a mosaic's panels there are to photograph, and how many of those there is time for. */
export function panelsOf(t: Pick<Turn, "grid" | "fit">): string {
  const all = panels(t.grid!);
  const left = Object.values(t.grid!.less).includes("done") ? " left" : "";
  return t.fit != null && t.fit < all ? `${t.fit} of ${count(all, "panel")}${left}` : `${count(all, "panel")}${left}`;
}

/** What would be lost if these came off the list: how far a mosaic has got that is not finished yet. */
export function loss(gone: Pick<Wanted, "id" | "grid">[]): string | undefined {
  const begun = gone.flatMap(({ id, grid }) => {
    const done = grid != null ? doneIn(grid) : 0;
    return done > 0 ? [`${done} of the ${id}'s ${done + panels(grid!)} panels ${done > 1 ? "are" : "is"} done`] : [];
  });
  if (begun.length === 0) return undefined;
  return `${begun.join(" and ")}. ${begun.length > 1 ? "They" : "It"} would have to start over.`;
}

/** How many of a night's places this list takes: every panel of a mosaic is one. */
export const places = (list: Pick<Wanted, "grid">[]) =>
  list.reduce((sum, { grid }) => sum + (grid != null ? panels(grid) : 1), 0);

/** A few names, and how many more there are. */
export const few = (names: string[], most = 2) =>
  `${names.slice(0, most).join(", ")}${names.length > most ? ` and ${names.length - most} more` : ""}`;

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
          ? `${one}, and what else?`
          : "Pick tonight's targets",
    line: "Tap one to add it, or to take it off.",
    tone: "plain",
    ...(one != null && { main: { deed: "go.choose" as const, label: `Plan ${count(ids.length, "target")}` } }),
    more: [],
  };
}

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
  },
): View {
  const several = turns.length > 1;
  const end = Math.max(0, ...turns.map((t) => t.end ?? 0));
  const title = `${several ? count(turns.length, "target") : turns[0]!.id}${end > 0 ? `, until ${clock(end)}` : ""}`;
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
  const start: Act = { deed: "go.choose", label: "Start the night" };
  const anyway: Act = { ...start, label: "Start anyway" };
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
    return say(`${few(sunken.map((t) => t.id))} ${are} too low for the rest of tonight. ${then}`, tone);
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
      : `${then} it stays where it points, so cap the tube before sunrise.`,
  );
}

/** A night plan at work, or over: what each of its targets has got, which one is on, and when the others come. */
export function tonightsRows(plan: PlanView): Part[] {
  const over = plan.state === "ended";
  const rows = wholes(plan).map(({ want, items }) => {
    const all = items.map((i) => plan.items[i]!);
    const run = over ? undefined : spanOf(plan, items);
    const on = !over && plan.current != null && items.includes(plan.current.item);
    const { panel, done: ready } = all[0]!;
    const { done, all: of } = panel != null ? tally(plan, panel.mosaic) : { done: Number(ready), all: 1 };
    const [seconds, photos] = [sum(all, "stacked_s"), sum(all, "stacked_subs")];
    const time = seconds >= 60 ? span(seconds) : photos > 0 ? count(photos, "photo") : null;
    const got =
      panel == null
        ? time
        : done === of
          ? [count(of, "panel"), time].filter(Boolean).join(", ")
          : done > 0 || time != null
            ? `${done} of ${count(of, "panel")}`
            : null;
    const part: Part = {
      name: want.id,
      of: targetOf(want),
      state: on
        ? "now"
        : over
          ? done === of
            ? "done"
            : got != null
              ? "now"
              : "ahead"
          : run != null
            ? "ahead"
            : got != null
              ? "done"
              : "ahead",
      words: on
        ? run != null
          ? `Until ${clock(run.end)}`
          : ""
        : run != null
          ? between(run.start, run.end)
          : (got ?? (over ? "Nothing" : "No time left")),
    };
    // What is behind comes first, then what is on, then the others as they come.
    return { part, at: run?.start ?? (got != null || done === of ? 0 : Infinity) };
  });
  return (over ? rows : rows.sort((a, b) => a.at - b.at)).map(({ part }) => part);
}

const sum = (items: PlanItem[], of: "stacked_s" | "stacked_subs") => items.reduce((all, i) => all + i[of], 0);
