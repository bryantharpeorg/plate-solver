// Several targets in one night. The console puts them in order and says when each will be. The page only
// proposes how to share the night out, so that nobody has to do sums in the dark. Pure, like the guide.
import type { PlanRequestItem, PlanView } from "../api";
import type { Act, Part, View } from "./guide";
import { clock, count, span } from "./words";

/** What one press adds to a target's time, and the least a target gets. */
export const STEP_S = 1800;
/** What the console allows for getting to a target, and the shortest photograph it still starts, in seconds. */
const [GOING_S, LEAST_S] = [240, 300];
/** The longest and shortest time the console takes for one target. */
const [MOST_S, FEWEST_S] = [43_200, 300];

/** One of tonight's targets, on the list this phone is putting together. */
export interface Wanted {
  id: string;
  /** The time someone gave it: seconds, null for as long as it is up. Without one the page proposes it. */
  own?: number | null;
  /** Asked for elsewhere by its number of photos, for as long as nobody changes that here. */
  subs?: number;
  /** Whether to keep every photo of it, where that was said elsewhere. */
  keep?: boolean;
  /** A piece of a mosaic. That was put together elsewhere, and is changed there. */
  piece?: true;
}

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
}

/** It was asked for longer than it is up, so it goes on for as long as it is. */
const cut = (t: Turn) => t.start != null && t.asked != null && t.seconds < t.asked - 60;

/** The night by the console's own rule: of the targets that are up, the one that sinks first, for as long as was asked. */
function play(wants: Want[], asked: number[], now: number): Turn[] {
  const waiting = new Set(wants.keys());
  const turns: Turn[] = [];
  const turn = (i: number, start: number | null, seconds: number): Turn => {
    const { from: _, until: __, own: ___, ...rest } = wants[i]!;
    const end = start == null ? null : start + GOING_S + seconds;
    return { ...rest, start, end, seconds, asked: asked[i] === Infinity ? null : asked[i]! };
  };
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
    const seconds = Math.min(asked[i]!, room(i, t));
    turns.push(turn(i, t, seconds));
    waiting.delete(i);
    t += GOING_S + seconds;
  }
  return [...turns, ...[...waiting].map((i) => turn(i, null, 0))];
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
      return turns.find((t) => t.id === w.id)!.seconds >= Math.min(w.own ?? each, most) - 1;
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
      const { id, until } = wants[i]!;
      const had = turns.find((t) => t.id === id)!;
      const next = times[i]! + STEP_S;
      if (had.start == null || next > MOST_S) return false;
      const longer = times.map((s, j) => (j !== i ? s : next >= until - had.start! - GOING_S ? Infinity : next));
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
    return { ...t, asked: null, end: want.until, seconds: want.until - t.start - GOING_S };
  });
}

/** Dawn comes before anything could be photographed. */
export const tooLate = (now: number, dawn: number) => dawn - now < GOING_S + LEAST_S;

/** Those that are too low for the rest of the night, whatever the others are given. */
export const sunk = (wants: Want[], now: number): string[] =>
  wants.filter((w) => tooLate(Math.max(now, w.from), w.until)).map((w) => w.id);

/** The list as the console takes it, in the order they come: of two that sink together it takes the first. */
export const asking = (turns: Turn[], keep: boolean): PlanRequestItem[] =>
  turns
    .filter((t) => !t.piece)
    .map(({ id, asked, subs, keep: own }) => ({
      target: id,
      keep_subs: own ?? keep,
      ...(subs != null
        ? { subs }
        : asked == null
          ? { until_set: true as const }
          : { duration_s: Math.min(MOST_S, Math.max(FEWEST_S, asked)) }),
    }));

/** Whether something on a list is a piece of this mosaic. */
export const pieceOf = (mosaic: { name: string }, id: string) => id.startsWith(`${mosaic.name}, panel `);

/** The mosaics on a list, as they were asked for: whatever else the page changes, only whether every photo is kept. */
export const mosaicsOf = (plan: PlanView | null, list: Wanted[] = [], keep = true): PlanRequestItem[] =>
  (plan?.mosaics ?? []).map((m) => {
    const piece = list.find((w) => pieceOf(m, w.id));
    return piece == null ? m.request : { ...m.request, keep_subs: piece.keep ?? keep };
  });

/** What is on a list, the way people count it: a mosaic is one target, however many pieces it has. */
export function counted(list: { id: string }[], plan: PlanView | null | undefined): string[] {
  const whole = list.map(({ id }) => plan?.mosaics?.find((m) => pieceOf(m, id))?.name);
  return list.flatMap(({ id }, i) => (whole[i] == null ? id : whole.indexOf(whole[i]) === i ? whole[i] : []));
}

/** What to call one of a night's targets: a piece of a mosaic goes by the mosaic's name. */
export function nameOf(plan: PlanView, i: number): string {
  const { name, panel } = plan.items[i]!;
  if (panel == null) return name;
  return `${plan.mosaics?.[panel.mosaic]?.name ?? name}, panel ${panel.number}`;
}

/** A list the console has, as one that can be changed here. */
export const listOf = (plan: PlanView): Wanted[] =>
  plan.items.map((item, i) => ({
    id: nameOf(plan, i),
    own: item.until_set ? null : (item.duration_s ?? item.expected_s),
    ...(item.subs != null && { subs: item.subs }),
    keep: item.keep_subs,
    ...(item.panel != null && { piece: true as const }),
  }));

/** The night as the console expects it, in the order it will happen. */
export function expected(plan: PlanView): Turn[] {
  const turns = listOf(plan).map(({ own, ...want }, i): Turn => {
    const run = plan.expected.find((r) => r.item === i);
    return {
      ...want,
      start: run?.start ?? null,
      end: run?.end ?? null,
      seconds: plan.items[i]!.expected_s,
      asked: own ?? null,
    };
  });
  return turns.sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity));
}

/** One step longer or shorter, in whole half hours. Longer than it is up is as long as it is up. */
export function stepped(t: Turn, up: boolean, until: number): number | null | undefined {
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

/** A few names, and how many more there are. */
export const few = (names: string[], most = 2) =>
  `${names.slice(0, most).join(", ")}${names.length > most ? ` and ${names.length - most} more` : ""}`;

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
    names = turns.map((t) => t.id),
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
    /** The targets as people count them. */
    names?: string[];
  },
): View {
  const several = names.length > 1;
  const end = Math.max(0, ...turns.map((t) => t.end ?? 0));
  const title = `${several ? count(names.length, "target") : names[0]}${end > 0 ? `, until ${clock(end)}` : ""}`;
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
  const out = turns.filter((t) => t.start == null).map((t) => t.id);
  const gone = out.filter((id) => low.includes(id));
  if (gone.length > 0) {
    const [are, them] = gone.length > 1 ? ["are", "them"] : ["is", "it"];
    return say(`${few(gone)} ${are} too low for the rest of tonight. Take ${them} off the list.`, "warn");
  }
  if (out.length > 0) {
    const spare = turns.some((t) => t.start != null && !t.piece && stepped(t, false, 0) !== undefined);
    return say(`No time left for ${few(out)}.${spare ? " Give another target less time." : ""}`, "warn");
  }
  if (sunset != null) return say(`It can start after sunset, at ${clock(sunset)}.`);
  const then = several ? "Whichever sets first goes first. After the last one" : "Then";
  return say(
    away
      ? `${then} the telescope puts itself away.`
      : `${then} it stays where it points, so cap the tube before sunrise.`,
  );
}

/** A night plan at work, or over: what each of its targets has got, which one is on, and when the others come. */
export function tonightsRows(plan: PlanView): Part[] {
  const over = plan.state === "ended";
  const rows = plan.items.map((item, i) => {
    const run = over ? undefined : plan.expected.find((r) => r.item === i);
    const on = !over && plan.current?.item === i;
    const got =
      item.stacked_s >= 60 ? span(item.stacked_s) : item.stacked_subs > 0 ? count(item.stacked_subs, "photo") : null;
    const part: Part = {
      name: nameOf(plan, i),
      state: on
        ? "now"
        : over
          ? item.done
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
    return { part, at: run?.start ?? (got != null || item.done ? 0 : Infinity) };
  });
  return (over ? rows : rows.sort((a, b) => a.at - b.at)).map(({ part }) => part);
}
