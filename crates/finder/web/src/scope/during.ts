// What is said while it photographs: how much light there is so far and that all is well, or the one thing that is not.
// The console counts its photos from the start, so a cloud of an hour ago and one of just now look alike in its numbers.
// This keeps an eye on the last thirty of them. Pure, like the guide.
import type { ImagingRun, StackDropped, StackView } from "../api";
import { savedBefore } from "./alone";
import { SPOT } from "./framing";
import { warm } from "./gear";
import { judged, lost, progress, stackOf, type Act, type Facts } from "./guide";
import { apart, celsius, count, sentence, span } from "./words";

// ---------------------------------------------------------------- photos that were not used

/** Photos the computer had no time for. Nothing was wrong with them, and nobody can do anything about it. */
const UNUSED = new Set(["behind", "unprocessed"]);
/** Those that were no good, by what was wrong with them, and how many of each. */
export const refused = (dropped: Partial<StackDropped> | Record<string, number> = {}): [why: string, n: number][] =>
  Object.entries(dropped).filter(([why, n]) => n > 0 && !UNUSED.has(why));

const DROPS: Record<string, string> = {
  not_solved: "stars not matched",
  too_few_stars: "too few stars",
  solver_failed: "not matched",
  soft: "soft",
  off_field: "off target",
  solve_differs: "off target",
  settings: "wrong settings",
  frame_failed: "camera fault",
  unreadable: "unreadable",
  not_steady: "telescope moving",
};
const said = (why: string) => DROPS[why] ?? why.replaceAll("_", " ");
const sum = (all: [string, number][]) => all.reduce((n, [, of]) => n + of, 0);

/** Why photos were thrown away, most common first: "3 thrown away (soft)". */
export function thrown(dropped: Record<string, number> | undefined): string {
  const all = refused(dropped).sort((a, b) => b[1] - a[1]);
  if (all.length === 0) return "none thrown away";
  return `${sum(all)} thrown away (${all.length > 1 ? "mostly " : ""}${said(all[0]![0])})`;
}

/** What one stack had each time that changed, as far as this phone has seen, the newest last. */
export interface Recent {
  of: string;
  counts: { kept: number; refused: [why: string, n: number][] }[];
  /** So many of the last ones were no good that somebody should know. */
  bad: boolean;
}

/** How many photos back it looks, and how many it has to have seen before it says anything. */
const [LAST, ENOUGH] = [30, 10];
const total = ({ kept, refused }: Recent["counts"][number]) => kept + sum(refused);

/** What came of the last photos: how many there were, and how many of those were no good for which reason. */
export function lastOnes({ counts }: Pick<Recent, "counts">): { of: number; lost: [why: string, n: number][] } {
  const [first, now] = [counts[0]!, counts.at(-1)!];
  const before = new Map(first.refused);
  const lost = now.refused.map(([why, n]): [string, number] => [why, n - (before.get(why) ?? 0)]);
  return { of: total(now) - total(first), lost: lost.filter(([, n]) => n > 0) };
}

/** One more answer. It is bad from a third of them on, and until it is fewer than a tenth. */
export function seen(before: Recent | null | undefined, stack: StackView | null | undefined): Recent | null {
  if (stack?.state !== "stacking") return null;
  const now = { kept: stack.stacked, refused: refused(stack.dropped) };
  const same = before?.of === stack.id ? before : null;
  if (same != null && total(same.counts.at(-1)!) === total(now)) return same;
  const all = [...(same?.counts ?? []), now];
  // The one from just before the last thirty stays: they are counted from there.
  const from = all.filter((c) => total(now) - total(c) >= LAST).length - 1;
  const counts = all.slice(Math.max(0, from));
  const { of, lost } = lastOnes({ counts });
  const bad = of >= ENOUGH && (same?.bad ? sum(lost) >= of / 10 : sum(lost) > of / 3);
  return { of: stack.id, counts, bad };
}

// ---------------------------------------------------------------- the one thing that is wrong

/** The finder sees stars it knows, so there is no cloud. */
export const matching = (f: Facts) => f.now - (f.session?.pointing?.time ?? 0) < 60;

/** What to do about it. How long its photos are, a night's list says for all of its targets at once. */
const REFOCUS: Act = { deed: "focus.start", label: "Focus again" };
const longer = ({ by }: ImagingRun): Act =>
  by === "plan" ? { deed: "plan.change", label: "Change" } : { deed: "run.longer", label: "Longer photos" };

/** What most of the photos that were no good had in common. */
export const DROPS_CAUSE: Record<string, "soft" | "stars" | "steady"> = {
  soft: "soft",
  not_solved: "stars",
  too_few_stars: "stars",
  solver_failed: "stars",
  not_steady: "steady",
};

interface Amiss {
  line: string;
  more?: Act;
  /** Nothing is wrong. It is only good to know. */
  news?: true;
}

function losing(f: Facts, run: ImagingRun, recent: Recent): Amiss {
  const { of, lost } = lastOnes(recent);
  const by = new Map<string, number>();
  for (const [why, n] of lost) by.set(DROPS_CAUSE[why] ?? why, (by.get(DROPS_CAUSE[why] ?? why) ?? 0) + n);
  const [why, n] = [...by].reduce((a, b) => (b[1] > a[1] ? b : a));
  const so = `${n} of the last ${of}`;
  const were = n > 1 ? "were" : "was";
  switch (why) {
    case "soft":
      return { line: `${so} ${were} soft. Check the focus.`, more: REFOCUS };
    case "stars":
      return matching(f)
        ? { line: `${so} had too few stars.`, more: longer(run) }
        : { line: `${so} had no stars. Cloud or dew?` };
    case "steady":
      return { line: `${so} ${n > 1 ? "weren't" : "wasn't"} steady. Wind, or a cable?` };
    default:
      return { line: `${so} ${were} no use: ${said(why)}.` };
  }
}

/** Why no photo is taken just now, in the console's word for it, and what somebody at the telescope makes of that. */
const WAITS: Record<string, string> = {
  starting: "It is still settling on its target.",
  overhead: "It is passing overhead, where this mount can't follow. It goes on by itself.",
  measuring: "The mount is measuring its gears, once, for a few minutes.",
  limit: "The sky turns too fast here for photos this long. It goes on by itself.",
  mount_trouble: "The mount doesn't answer just now.",
  stalled: "The mount stopped and is being started again.",
};
/** Photos wait for a moment again and again, whenever the mount turns back. That is nothing to say anything about. */
const PATIENCE_S = 20;
/** Since when they wait. */
export const waits = (before: number | null | undefined, run: ImagingRun | null | undefined, now: number) =>
  run?.state === "paused_by_tracker" ? (before ?? now) : null;
export const longWait = (f: Facts) => f.waits != null && f.now - f.waits > PATIENCE_S;

/**
 * The photos' stars have grown well past what the run's own check found. The console throws away what is softer than
 * the photos before it, so a focuser that slipped right after the check shows nowhere else. On real nights the photos
 * came to between 0.8 and 1.3 times the check.
 */
export function slipped(f: Facts, run: ImagingRun): boolean {
  const now = stackOf(f)?.focus_median_arcsec;
  const { reading, unit } = run.focus ?? {};
  const scale = unit === "px" ? f.imaging?.focus?.arcsec_per_px : 1;
  return now != null && reading != null && scale != null && now > 1.4 * reading * scale;
}

/** What nobody can change any more is worth knowing at the beginning, and after that only in the way. */
const NEWS_S = 300;
/** Nearer to the middle than this nobody sees that it is not in it, in arcseconds. */
const MIDDLE = 30;

/** How wide the stars were when it checked the focus, after what is said of them. */
function inPx(f: Facts, run: ImagingRun): string {
  const { reading, unit } = run.focus ?? {};
  const px = reading != null && unit === "arcsec" ? reading / (f.imaging?.focus?.arcsec_per_px ?? NaN) : reading;
  return px != null && Number.isFinite(px) ? `, ${px.toFixed(1)} px` : "";
}
const outOfFocus = (f: Facts, run: ImagingRun): Amiss => ({ line: `Focus is out${inPx(f, run)}.`, more: REFOCUS });

function asItBegan(f: Facts, run: ImagingRun): Amiss | null {
  const { steering } = f.imaging ?? {};
  const short = stackOf(f)?.shortened;
  if (short != null) return { line: `${Number(short.taken_s.toFixed(2))} s each, or the corners smear.`, news: true };
  if (run.focus?.verdict === "slightly_soft") return { line: `A little soft${inPx(f, run)}.`, news: true };
  if (judged(f, run) === "clearly_out") return { ...outOfFocus(f, run), news: true };
  // One of a bare spot has nothing that ought to be in the middle.
  if (steering?.far_arcsec != null && run.target.name !== SPOT)
    return { line: `${apart(steering.far_arcsec)} off the middle, and it stays there.`, news: true };
  const { centring } = run;
  const last = steering?.last;
  const off = last != null ? Math.hypot(last.east_arcsec, last.north_arcsec) : (centring?.offset_arcsec ?? 0);
  return centring != null && centring.offset_arcsec > centring.tolerance_arcsec && off > MIDDLE
    ? { line: `${apart(off)} off the middle. It comes in by itself.`, news: true }
    : null;
}

/** The first of these that is so, worst first. */
export function amiss(f: Facts, run: ImagingRun): Amiss | null {
  const stack = stackOf(f);
  if (stack != null && f.recent?.of === stack.id && f.recent.bad) return losing(f, run, f.recent);
  if (longWait(f)) {
    const why = f.imaging?.steering?.pause ?? "";
    return { line: WAITS[why] ?? "It waits until the telescope is steady again." };
  }
  if (slipped(f, run)) return { line: "The stars have gone soft since it began.", more: REFOCUS };
  // A list goes on by itself when nobody sees to that, and all of its photos would be like this.
  if (run.by === "plan" && judged(f, run) === "clearly_out") return outOfFocus(f, run);
  return run.stacking_since != null && f.now - run.stacking_since < NEWS_S ? asItBegan(f, run) : null;
}

// ---------------------------------------------------------------- the line

/** How much light there is so far: an hour of photographing is a good deal less of that. */
export const light = (stack: Pick<StackView, "exposure_s"> | null) =>
  stack != null && stack.exposure_s >= 1 ? `${span(stack.exposure_s)} of light` : null;

/** Up to this long the next photo is there before the last one has been dealt with, and some are never used. */
const SHORT_S = 3;
function tooMany(f: Facts): boolean {
  const { exposure_ms = Infinity } = f.imaging?.settings ?? {};
  const { stacked = 0, dropped } = stackOf(f) ?? {};
  const behind = dropped?.behind ?? 0;
  return exposure_ms <= SHORT_S * 1000 && behind > (stacked + behind) / 10;
}

/** What would be worth knowing if it went wrong, said while it is going right. */
function well(f: Facts, run: ImagingRun): string | undefined {
  const temp = f.imaging?.settings?.cooler_on ? f.imaging.status?.temp_c : null;
  const focus = { good: "focus sharp", slightly_soft: "focus a little soft", clearly_out: "focus is out" }[
    judged(f, run) as string
  ];
  // Read before the first photo, the focus says nothing once photos are being thrown away as soft. And with no
  // stars matched for a while the console's error is a nought, which is not the same as steady.
  const soft = (run.subs.dropped.soft ?? 0) > 0;
  const rms = lost(f) ? null : f.session?.track?.readout?.rms_arcsec;
  const all = [
    soft ? null : focus,
    rms ? (rms < 6 ? "tracking steady" : "tracking a little loose") : null,
    temp != null ? `camera at ${celsius(temp)}` : warm(f) ? "camera not cooled" : null,
  ].filter(Boolean);
  return all.length > 0 ? sentence(all.join(", ")) : undefined;
}

/** What it has so far, and how it is getting on. `wrong`: it is not as it should be. */
export function soFar(f: Facts, run: ImagingRun): { line: string; more: Act[]; wrong: boolean } {
  const { stacked } = progress(f, run);
  const bad = amiss(f, run);
  const more = bad?.more != null ? [bad.more] : [];
  if (stacked === 0) {
    const none = refused(run.subs.dropped).length === 0;
    const line = none ? "Taking the first photo." : `No photo kept yet, ${thrown(run.subs.dropped)}.`;
    return { line: bad != null && longWait(f) ? bad.line : line, more, wrong: bad != null && !bad.news };
  }
  const got = [count(stacked, "photo"), light(stackOf(f))].filter(Boolean).join(", ");
  if (bad != null) return { line: `${got}. ${bad.line}`, more, wrong: !bad.news };
  const then = tooMany(f) ? "So short, it can't use them all." : (savedBefore(f) ?? well(f, run));
  return { line: [`${got}, ${thrown(run.subs.dropped)}.`, then].filter(Boolean).join(" "), more, wrong: false };
}
