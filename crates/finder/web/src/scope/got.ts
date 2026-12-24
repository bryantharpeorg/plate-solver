// What each target of a night's list has got, while that goes on and in the morning, when it is read by somebody who was
// asleep. The console counts the time that went by, and it goes by under cloud as well. Here a target has what there is
// a picture of. Pure, like the guide.
import type { PlanAlert, PlanItem, PlanView } from "../api";
import { cap } from "./done";
import { plainly } from "./framing";
import { chilliness, warm } from "./gear";
import type { Facts, Part } from "./guide";
import { finished, pictured, tally } from "./mosaic";
import { between, ranOut, spanOf, sum, targetOf, wholes } from "./several";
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
  if (done < all) return { state: "ahead", words: `${done} of ${count(all, "panel")}` };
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
    const runs = at == null ? all.flatMap((i) => i.saved_runs ?? []) : [];
    const it = {
      name: capital(plainly(want.id)),
      of: targetOf(want),
      past: false,
      ...(mosaic != null && { mosaic }),
      ...(runs.length > 0 && { runs }),
    };
    if (on)
      return {
        row: { ...it, state: "now" as const, words: run ? `Until ${clock(run.end)}` : "" },
        at: run?.start ?? 0,
      };
    if (run != null) {
      // While it waits for the clouds the console counts from this minute, and it won't begin before it tries again.
      const start = Math.max(run.start, plan.next?.at ?? 0);
      return { row: { ...it, state: "ahead" as const, words: between(start, Math.max(start, run.end)) }, at: start };
    }
    const had = at == null ? photograph(plan, all[0]!) : panels(plan, at, all, want.grid?.finished != null);
    const none: Had = { state: "ahead", words: over ? "Nothing" : "No time left" };
    return { row: { ...it, ...(had ?? none), past: true }, at: had != null ? 0 : Infinity };
  });
  // What is behind comes first, then what is on, then the others as they come.
  return (over ? rows : rows.sort((a, b) => a.at - b.at)).map(({ row }) => row);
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
  return around ?? (name != null ? plainly(name) : "it");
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

/** Where a list that is over has left the telescope, and what is still to be done about it. */
export function leftAt(f: Facts, plan: PlanView): { line: string; failed: boolean } {
  const cooled = chilliness(f) != null;
  if (plan.ended?.rested) {
    const known = !cooled || f.now - plan.ended.at > LATER_S;
    const cold = !known ? "" : cooled ? ", but the cooler is still on" : warm(f) ? " and the cooler is off" : "";
    return { line: `It has put itself away${cold}.`, failed: false };
  }
  const words = plan.alerts.find((a) => a.kind === "rest_failed")?.message;
  const why = words != null && reason(/failed: (.+?)\.? Cap the tube/.exec(words)?.[1] ?? "");
  return {
    line: join(
      words != null && "It couldn't put itself away.",
      why,
      // A Stop has switched it off without a word.
      plan.ended?.reason === "stopped" && warm(f) && "The cooler is off too.",
      cap(plan.night?.sunrise, f.now),
    ),
    failed: words != null,
  };
}
