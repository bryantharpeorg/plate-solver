// What each target of a night's list has got, while that goes on and in the morning, when it is read by somebody who was
// asleep. The console counts the time that went by, and it goes by under cloud as well. Here a target has what there is
// a picture of. Pure, like the guide.
import type { PlanAlert, PlanItem, PlanView } from "./api";
import { cap } from "./done";
import { plainly } from "./position";
import { chilliness, warm } from "./gear";
import { NIGHT_S, type Facts, type Part } from "./guide";
import { finished, itemsOf, nightsOf, pictured, tally } from "./mosaic";
import { begunAt } from "./photographed";
import { between, ranOut, spanOf, sum, targetOf, wholes } from "./several";
import { listName } from "./sky/nearby";
import { capital, clock, count, join, reason, span } from "./words";

/** The second length in a line, which says what it counts in: "25 min of 1 h 30". */
const brief = (seconds: number) => span(seconds).replace(/(h \d+) min$/, "$1");
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const both = (...said: (string | null)[]) => said.filter(Boolean).join(", ");

type Had = Pick<Part, "state" | "words">;

/** How often it was tried, where nothing at all came of it. Null: it never had a turn. */
function nothing(items: PlanItem[]): Had | null {
  if (items.every((i) => i.runs === 0)) return null;
  const loose = items.filter((i) => (i.cut_runs?.length ?? 0) > 0);
  const photos = sum(loose, "stacked_subs");
  // The power was cut in the middle of it. The photos are there, and in no picture.
  if (photos > 0) return { state: "none", words: `${count(photos, "photo")}, not stacked` };
  const tries = items.reduce((n, i) => n + i.failures, 0);
  return { state: "none", words: tries > 0 ? `No picture, tried ${times(tries)}` : "No picture" };
}

function photograph(plan: PlanView, item: PlanItem): Had | null {
  if (!pictured(item)) return nothing([item]);
  const { stacked_s: s, stacked_subs, duration_s, subs, until_set } = item;
  const time = s >= 60 ? span(s) : null;
  const photos = count(stacked_subs, "photo");
  // As long as it was up is all there was, unless the night was broken off.
  const all = finished(item) || (until_set === true && (plan.state !== "ended" || ranOut(plan)));
  const less = duration_s != null ? `${time ?? photos} of ${brief(duration_s)}` : null;
  const fewer = subs != null ? `${stacked_subs} of ${count(subs, "photo")}` : null;
  return { state: all ? "done" : "ahead", words: (all ? null : (less ?? fewer)) ?? both(time, photos) };
}

function panels(plan: PlanView, at: number, items: PlanItem[], grown: boolean): Had | null {
  const { done, all } = tally(plan, at);
  if (done === 0 && !items.some(pictured)) return nothing(items);
  if (done < all) {
    const { nights = 1 } = plan.mosaics![at]!.request.mosaic!;
    if (nights === 1) return { state: "ahead", words: `${done} of ${count(all, "panel")}` };
    // Over more nights than one, after the first of them none is finished, and yet none is missing (101 US10-S6).
    const { night, missing } = nightsOf(plan, at);
    const words =
      missing === 0
        ? `${night} of ${count(nights, "night")}`
        : `Night ${night}, ${all - missing} of ${count(all, "panel")}`;
    return { state: "ahead", words };
  }
  // What the panels got that an earlier list had is not in this one, and their time alone would say too little.
  const s = sum(items, "stacked_s");
  return { state: "done", words: both(count(all, "panel"), grown || s < 60 ? null : span(s)) };
}

export interface Row extends Part {
  /** It has had its turn, or gets none. */
  past: boolean;
  /** The mosaic's own name, where it is one: there is a map of that. */
  mosaic?: string;
  /** The runs that each left a picture of it. Those of a mosaic are of one panel, and none is of the whole of it. */
  runs?: string[];
  /** When the first of them began. */
  since?: number;
}
/** A night's list at work, or over: what each of its targets has got, which one is on, and when the others come. */
export function tonightsRows(plan: PlanView): Row[] {
  const over = plan.state === "ended";
  const rows = wholes(plan).map(({ want, items }) => {
    const all = items.map((i) => plan.items[i]!);
    const run = over ? undefined : spanOf(plan, items);
    const on = !over && plan.current != null && items.includes(plan.current.item);
    const at = all[0]!.panel?.mosaic;
    const mosaic = at != null ? plan.mosaics?.[at]?.name : undefined;
    const saved = all.flatMap((i) => i.saved_runs ?? []);
    const runs = at == null ? saved : [];
    const since = Math.min(...saved.map(begunAt).filter((t) => t > 0));
    const it = {
      name: capital(plainly(want.id)),
      of: targetOf(want),
      past: false,
      ...(mosaic != null && { mosaic }),
      ...(runs.length > 0 && { runs }),
      ...(since < Infinity && { since }),
    };
    if (on) {
      // With another target between two of its times, the one it is on ends first.
      const [first, next] = run?.parts ?? [];
      const until = run && `Until ${clock((first ?? run).end)}${next ? `, then from ${clock(next.start)}` : ""}`;
      return { row: { ...it, state: "now" as const, words: until ?? "" }, at: run?.start ?? 0 };
    }
    if (run != null) {
      // While it waits for the clouds the console counts from this minute, and it won't begin before it tries again.
      const start = Math.max(run.start, plan.next?.at ?? 0);
      const [first, ...rest] = run.parts ?? [run];
      const words = [{ start, end: Math.max(start, first!.end) }, ...rest]
        .map((part) => between(part.start, part.end))
        .join(", then ");
      return { row: { ...it, state: "ahead" as const, words }, at: start };
    }
    const had = at == null ? photograph(plan, all[0]!) : panels(plan, at, all, want.grid?.finished != null);
    const none: Had = { state: "ahead", words: over ? "Nothing" : "No time left" };
    return { row: { ...it, ...(had ?? none), past: true }, at: had != null ? 0 : Infinity };
  });
  // What is behind comes first, then what is on, then the others as they come.
  return (over ? rows : rows.sort((a, b) => a.at - b.at)).map(({ row }) => row);
}

/**
 * Of a list that has ended, what is said of each mosaic held to its hours that is not done: when it can go on, or that
 * the camera has been turned too far for that (101 US10-S8).
 */
export function goesOnFrom(plan: PlanView | null | undefined, now: number): string[] {
  if (plan?.state !== "ended") return [];
  return (plan.mosaics ?? []).flatMap(({ name, grid, step_arcmin, window }, at) => {
    if (!grid?.fixed || step_arcmin != null || itemsOf(plan, at).every((i) => finished(plan.items[i]!))) return [];
    const turned = plan.alerts?.some(
      (a) => a.kind === "camera_turned" && a.message.includes(`panels of ${name} at no`),
    );
    if (turned)
      return [
        `The camera's frame lies along the panels of ${name} at no hour of the next night. Turn the camera back, or lay the mosaic anew.`,
      ];
    return window != null && window[0] > now ? [`${name} can go on from about ${clock(window[0])}.`] : [];
  });
}

// ---------------------------------------------------------------- what an earlier list has got

/** The console has said once more what its list is at. It forgets an ended one as soon as there is another. */
export function keptOf(before: Row[], plan: PlanView, now: number): Row[] {
  const has = tonightsRows(plan).filter((row) => row.past && row.since != null);
  const known = new Map([...before, ...has].map(({ mosaic: _, ...row }) => [`${row.name} ${row.since}`, row]));
  const tonight = [...known.values()].filter(({ since }) => Math.abs(now - since!) < NIGHT_S);
  return JSON.stringify(tonight) === JSON.stringify(before) ? before : tonight;
}

/** All that was photographed in tonight's lists. What was done before this one was changed is not on it any more. */
export function allRows(kept: Row[] | undefined, plan: PlanView): Row[] {
  const rows = tonightsRows(plan);
  const names = new Set(rows.map(({ name }) => name));
  const beside = (kept ?? []).filter(({ name }) => !names.has(name));
  // One that two of them had is there with what it got last.
  const last = new Map(beside.map((row) => [row.name, row]));
  return [...[...last.values()].sort((a, b) => a.since! - b.since!), ...rows];
}

// ---------------------------------------------------------------- what happened on the way

/** What the console called out in the night, as what was: it never takes anything back. The first here say the most. */
const HAPPENED: [kind: string, one: (of: string) => string, many: (n: number) => string][] = [
  ["plan_paused", () => "Two tries without a picture", (n) => `${n} times two tries without a picture`],
  ["restarted", () => "The computer restarted", (n) => `The computer restarted ${times(n)}`],
  ["waiting_for_track", (of) => `It stopped following ${of}`, (n) => `It stopped following ${times(n)}`],
  ["focus_pause", (of) => `Waited at ${of}'s focus check`, (n) => `Waited at ${n} focus checks`],
];
const MOST = 3;
/** So long it can still be going on, and what goes on just now is said above the list. */
const LASTS_S = 600;

/** Which target it was about: the console has its name in the sentence. */
function whose(plan: PlanView, { message }: PlanAlert): string {
  const name = /^(?:Focus needs you|Track ended) on (.+?): /.exec(message)?.[1];
  const item = plan.items.find((i) => i.name === name);
  const { name: around } = (item?.panel && plan.mosaics?.[item.panel.mosaic]) ?? {};
  return around ?? (name != null ? listName(name) : "it");
}

/** What somebody who slept through it would ask about, with the hour, and only if it happened. */
export function happened(plan: PlanView, now: number): { words: string; when: string }[] {
  const over = plan.state === "ended";
  return HAPPENED.flatMap(([kind, one, many]) => {
    const all = plan.alerts.filter(
      (a) =>
        a.kind === kind &&
        // It would have gone on by itself, and was told not to. That is no second time.
        !a.message.startsWith("Going on anyway") &&
        (over || (kind === "plan_paused" ? plan.state !== "paused" : now - a.at > LASTS_S)),
    );
    const [first, last] = [all[0], all.at(-1)];
    if (first == null || last == null) return [];
    return first === last
      ? [{ words: one(whose(plan, first)), when: clock(first.at), at: first.at }]
      : [{ words: many(all.length), when: between(first.at, last.at), at: first.at }];
  })
    .slice(0, MOST)
    .sort((a, b) => a.at - b.at)
    .map(({ words, when }) => ({ words, when }));
}

// ---------------------------------------------------------------- where it was left

/** That the cooler is off now the console says a moment after it has said that the list is over. In seconds. */
const LATER_S = 3;

/** That it couldn't put itself away, and why, as far as there are words for that here. */
export function strayed(plan: PlanView): string | null {
  const words = plan.alerts?.find((a) => a.kind === "rest_failed")?.message;
  if (words == null) return null;
  return join("It couldn't put itself away.", reason(/failed: (.+?)\.? Cap the tube/.exec(words)?.[1] ?? ""));
}

/** Where a list that is over has left the telescope, and what is still to be done about it. */
export function leftAt(f: Facts, plan: PlanView): { line: string; failed: boolean } {
  const { reason, rested, at = 0 } = plan.ended ?? {};
  const cooled = chilliness(f) != null && f.now - at > LATER_S;
  // Without the camera there is nothing to see of it, but the console knows that it could not tell it.
  const due = plan.ended?.cooler_due === true && f.imaging?.settings == null;
  if (rested) {
    const cold = cooled
      ? ", but the cooler is still on"
      : due
        ? ", but couldn't switch the cooler off"
        : warm(f)
          ? " and the cooler is off"
          : "";
    return { line: `It has put itself away${cold}.`, failed: false };
  }
  const failed = strayed(plan);
  const on = cooled ? "The cooler is still on." : due && "The cooler couldn't be switched off.";
  const off = warm(f) && reason === "stopped" && "The cooler is off too.";
  return { line: join(failed, on || off, cap(plan.night?.sunrise, f.now)), failed: failed != null };
}
