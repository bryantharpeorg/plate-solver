// Darks and flats: photos with the telescope covered, and photos of an even light. They show only what the camera and
// the telescope put into a picture themselves, specks, glow, dust and dark corners, and the console takes that out of
// every photo they suit. Here is which of them do, how far a set of them has got, and what is said of both. Pure, like
// the guide.
import type { CalibrationMaster, CalibrationSet, ImagingSettingsEdit, ImagingView } from "./api";
import {
  after,
  atWork,
  collimating,
  engaged,
  focusing,
  lately,
  madeOf,
  running,
  runName,
  taking,
  turnedBy,
  uncovered,
  type Act,
  type Chilling,
  type Facts,
  type Pace,
  type View,
} from "./guide";
import { aligning } from "./finderline";
import { chill, warm } from "./gear";
import { celsius, degrees, join, sentence, shutter, span, whenKept } from "./words";

export type Side = CalibrationMaster["kind"];

/** How many photos go into one of them. */
export const PHOTOS = 20;
/** What the camera takes for one besides the time it is open, in seconds, until this phone has seen how long it is. */
const OVERHEAD_S = 2.5;

// ---------------------------------------------------------------- which of them suit

const same = (a: number | null | undefined, b: number | null | undefined, within: number) =>
  a == null || b == null ? a == b : Math.abs(a - b) <= within;
/** Where a camera does not give one of them, neither do its masters. */
const alike = (a: string | null | undefined, b: string | null | undefined) => (a ?? null) === (b ?? null);

/** Made with this camera, read out as it is now. A flat needs no more than that. */
function ofCamera({ camera, settings }: ImagingView, m: CalibrationMaster): boolean {
  if (camera == null || settings == null) return false;
  const { binning, roi } = settings;
  const read = (px: number) => Math.floor(px / binning);
  return (
    m.model === camera.model &&
    alike(m.serial, camera.serial) &&
    m.bits === camera.bits &&
    alike(m.bayer, camera.bayer) &&
    m.binning === binning &&
    m.width === read(roi.width) &&
    m.height === read(roi.height) &&
    m.origin_x === read(roi.x) &&
    m.origin_y === read(roi.y)
  );
}

/** The temperature the camera is kept at, or null while nothing cools it. */
const goal = ({ settings: s }: ImagingView) => (s?.cooler_on ? s.set_temp_c : null);

/** How far a dark's temperature is from the camera's, in degrees. Null where that is too far to go by. */
function colder(v: ImagingView, m: CalibrationMaster): number | null {
  const kept = goal(v);
  const now = v.status?.temp_c;
  if (kept != null || m.set_temp_c != null)
    return kept != null && m.set_temp_c != null && same(kept, m.set_temp_c, 1) ? Math.abs(kept - m.set_temp_c) : null;
  if (now == null || m.temp_c == null) return 0;
  return same(now, m.temp_c, 8) ? Math.abs(now - m.temp_c) : null;
}

const newest = (a: CalibrationMaster, b: CalibrationMaster) => b.made_at - a.made_at || (a.id < b.id ? 1 : -1);
const all = (v: ImagingView, kind: Side) => (v.calibration?.masters ?? []).filter((m) => m.kind === kind);

/** The darks for photos of this length, or of the length the camera is set to, by the console's own rule. */
export function darkFor(v: ImagingView, exposure_ms = v.settings?.exposure_ms): CalibrationMaster | null {
  return (
    all(v, "dark")
      .filter((m) => ofCamera(v, m) && same(m.exposure_ms, exposure_ms, 1))
      .filter((m) => same(m.gain, v.settings?.gain, 0.001) && same(m.offset, v.settings?.offset, 0.001))
      .filter((m) => colder(v, m) != null)
      .sort((a, b) => colder(v, a)! - colder(v, b)! || newest(a, b))[0] ?? null
  );
}

const flatsOf = (v: ImagingView, aside: boolean): CalibrationMaster | null =>
  all(v, "flat")
    .filter((m) => ofCamera(v, m) && (m.set_aside ?? false) === aside)
    .sort(newest)[0] ?? null;
/** The flats for photos with this camera. Whatever they were taken with, the newest since the optics changed count. */
export const flatFor = (v: ImagingView) => flatsOf(v, false);
/** Those from before that, where there are none since. The photos go without. */
export const asideFor = (v: ImagingView) => (flatFor(v) == null ? flatsOf(v, true) : null);

/** The darks that will suit the photos once the camera is as cold as it is usually kept. */
const onceCold = (v: ImagingView): CalibrationMaster | null =>
  v.settings == null
    ? null
    : darkFor({ ...v, settings: { ...v.settings, cooler_on: true, set_temp_c: v.settings.set_temp_c ?? -10 } });

const seconds = (ms: number) => shutter(ms / 1000);

/** What it is about the photos that there are no darks for yet: the first of these that is new. */
function noneFor(v: ImagingView): string {
  const { exposure_ms = 0, gain } = v.settings ?? {};
  const long = all(v, "dark").filter((m) => ofCamera(v, m) && same(m.exposure_ms, exposure_ms, 1));
  if (long.length === 0) return `for ${seconds(exposure_ms)} photos`;
  if (gain != null && !long.some((m) => same(m.gain, gain, 0.001))) return `at gain ${gain}`;
  if (long.some((m) => colder(v, m) != null)) return "for these settings";
  const at = goal(v) ?? (long.some((m) => m.set_temp_c == null) ? v.status?.temp_c : null);
  return at != null ? `at ${celsius(at)}` : "without cooling";
}

/** The other lengths there are darks for, as the camera is set otherwise. */
function others(v: ImagingView): string {
  const lengths = [...new Set(all(v, "dark").map((m) => m.exposure_ms))]
    .filter((ms) => darkFor(v, ms) != null)
    .sort((a, b) => a - b)
    .map((ms) => seconds(ms).replace(/ s$/, ""));
  const list = [lengths.slice(0, -1).join(", "), lengths.at(-1)].filter(Boolean).join(" and ");
  return list && ` You have them for ${list} s photos.`;
}

/** What to know about darks and flats while someone sets the camera. Whoever takes none is not told of them. */
export function darksNote(v: ImagingView, alike?: Alike | null): string | undefined {
  // Said as soon as it is changed, not when the darks fail.
  const back = setBack(v, alike);
  if (back != null) return `The flats still need their darks, and those have to be taken ${takenAt(back)}.`;
  if (all(v, "dark").length === 0 || darkFor(v) != null) return undefined;
  return `There are no darks ${noneFor(v)} yet.${others(v)}`;
}

/**
 * How long the photos of the last photograph were, where the camera is set to another length now and there are no darks
 * for theirs. When the sky turns too fast for them the console halves them by itself, and nobody has to know.
 */
export function lastLength(f: Facts): number | null {
  const { stack, settings } = f.imaging ?? {};
  if (stack == null || settings == null || stack.stacked === 0 || f.now - stack.started_at > 12 * 3600) return null;
  const each = Math.round((stack.exposure_s / stack.stacked) * 1000);
  return same(each, settings.exposure_ms, 1) || darkFor(f.imaging!, each) != null ? null : each;
}

/** The camera as it takes its photos while they go into a picture: where the sky turns too fast, shorter than it is set. */
export function asTaken(v: ImagingView): ImagingView {
  const short = v.stack?.state === "stacking" ? v.stack.shortened : undefined;
  if (short == null || v.settings == null) return v;
  return { ...v, settings: { ...v.settings, exposure_ms: short.taken_s * 1000 } };
}

/** The camera was set to the length of the last photos to take darks for them: to what, and what it was before. */
export interface Before {
  was: number;
  is: number;
}

/** What flats were taken with. Their darks have to be taken with the same, and the console does not say what that was. */
export interface Alike {
  /** The set of flats. */
  id: string;
  gain: number | null;
  offset: number | null;
  /** The temperature the camera was kept at, or null where nothing cooled it. */
  set_temp_c: number | null;
}
export const alikeFor = (v: ImagingView, { id }: CalibrationSet): Alike => ({
  id,
  gain: v.settings?.gain ?? null,
  offset: v.settings?.offset ?? null,
  set_temp_c: goal(v),
});

/** What has to be set back before the flats that wait can have their darks. Null where nothing is known to have changed. */
export function setBack(v: ImagingView, had: Alike | null | undefined): ImagingSettingsEdit | null {
  const { settings, calibration } = v;
  if (had == null || settings == null || calibration?.set?.state !== "needs_darks" || calibration.set.id !== had.id)
    return null;
  const { gain, offset, set_temp_c } = had;
  const back: ImagingSettingsEdit = {
    ...(gain != null && !same(gain, settings.gain, 0.001) && { gain }),
    ...(offset != null && !same(offset, settings.offset, 0.001) && { offset }),
    ...(!same(set_temp_c, goal(v), 0.001) &&
      (set_temp_c != null ? { cooler_on: true, set_temp_c } : { cooler_on: false })),
  };
  return Object.keys(back).length > 0 ? back : null;
}
/** "at gain 120 and without cooling" */
const takenAt = ({ gain, offset, cooler_on, set_temp_c }: ImagingSettingsEdit) =>
  [
    gain != null && `at gain ${gain}`,
    offset != null && `at offset ${offset}`,
    set_temp_c != null && `at ${celsius(set_temp_c)}`,
    cooler_on === false && "without cooling",
  ]
    .filter(Boolean)
    .join(" and ");

// ---------------------------------------------------------------- a set of them, while it is taken

/** How many photos of the part that is being taken are in. */
const taken = (set: CalibrationSet) => (set.state === "flat_darks" ? (set.darks_taken ?? 0) : set.taken);
/** All of them. The console is putting them together, and there is nothing left to stop. */
export const allIn = (set: CalibrationSet) => set.state !== "search" && taken(set) >= set.wanted;

/** One more look at a set, and what is known then of how fast its photos come in. */
export function paced(before: Pace | null | undefined, set: CalibrationSet | undefined, now: number): Pace | null {
  if (set == null || atWork(set) == null || set.state === "search") return null;
  // The one photo that tells how dark it is comes before the others, and belongs with them.
  const of = `${set.id}${set.state === "flat_darks" ? " darks" : ""}`;
  const last: Pace["last"] = [taken(set), now];
  if (before?.of !== of) return { of, first: last, last };
  return last[0] > before.last[0] ? { ...before, last } : before;
}

/** From when until when the photos of a set are taken, by how fast they have come in so far. */
export function course(f: Facts): { from: number; to: number } | null {
  const set = taking(f);
  const pace = paced(f.pace, set ?? undefined, f.now);
  if (set == null || pace == null) return null;
  const guess = set.exposure_ms / 1000 + OVERHEAD_S;
  const [n, at] = pace.last;
  // Two photos' worth of the guess, so that the first few are not taken for the rule.
  const each = (2 * guess + at - pace.first[1]) / (2 + n - pace.first[0]);
  const rest = set.wanted - n;
  const left = Math.max(0, (rest - 1) * each, rest * each - (f.now - at));
  return { from: at - n * each, to: f.now + left };
}

/** How many photos the console keeps the pictures of. */
const KEPT = 8;

export interface Pictured {
  id: number;
  src: string;
  purpose: string;
}

/**
 * The camera's last photo that there is a picture of, where `before` is what it was a moment ago. During a set the
 * console names only the one it is taking, and the last one is the one before that. Of a star that is being focused it
 * has none to give, only the promise of one.
 */
export function pictured(f: Facts, before: Pictured | null): Pictured | null {
  const { frame } = f.imaging ?? {};
  const set = taking(f);
  if (frame == null) return null;
  const { id, preview, purpose } = frame;
  if (preview != null && focusing(f, false) == null) return { id, src: preview, purpose };
  if (preview == null && set != null && set.state !== "search" && taken(set) > 0)
    return { id: id - 1, src: `/api/imaging/frames/${id - 1}/preview.jpg`, purpose };
  return before != null && id >= before.id && id - before.id < KEPT ? before : null;
}

/** For how long the camera may get no nearer to its temperature before it is taken for as cold as it gets. */
const STUCK_S = 120;

/** It has not come any nearer to it for so long that it will not. */
export const stuck = ({ chilling: c }: Facts) => c != null && c.now - c.last[1] > STUCK_S;

/** One more look at how far the camera is from the temperature it is to be kept at. */
export function chilled(before: Chilling | null | undefined, v: ImagingView, now: number): Chilling | null {
  const [temp, to] = [v.status?.temp_c, goal(v)];
  if (temp == null || to == null) return null;
  const at: Chilling["last"] = [Math.abs(temp - to), now];
  if (before?.to !== to) return { to, first: at, last: at, now };
  return { ...before, last: at[0] <= before.last[0] - 0.5 ? at : before.last, now };
}

interface Cooling {
  line: string;
  /** It gets no nearer. Whoever waits would wait for ever. */
  stay?: Act;
}
/** Something goes on, and nobody has to do anything about it. */
const underWay = (cold: Cooling | null) => cold != null && cold.stay == null;

/** The camera is on its way to the temperature it is kept at. Until it is within a degree of that, the console takes neither. */
function cooling(f: Facts): Cooling | null {
  const [now, to] = [f.imaging?.status?.temp_c, f.imaging != null ? goal(f.imaging) : null];
  if (now == null || to == null || same(now, to, 1)) return null;
  if (stuck(f))
    return {
      line: `The camera has to be at ${celsius(to)} first, and gets no ${now > to ? "colder" : "warmer"} than ${celsius(now)}.`,
      stay: { deed: "camera.stay", label: `Stay at ${celsius(now)}` },
    };
  const c = f.chilling;
  // By two degrees it can be told how fast it goes. Towards the end it goes slower, so it is no more than a guess.
  const [by, over] = c != null ? [c.first[0] - c.last[0], c.last[1] - c.first[1]] : [0, 0];
  const left = by >= 2 ? ((c!.last[0] - 1) * over) / by - (f.now - c!.last[1]) : null;
  const guess = left != null ? ` That takes about ${span(Math.max(60, left))}.` : "";
  return { line: `The camera is at ${celsius(now)} and has to be at ${celsius(to)} first.${guess}` };
}

// ---------------------------------------------------------------- what is said of them

/** Which of the two to show: what is going on, else what is on show, else what there is news of, or what is missing. */
export function sideOf(f: Facts, picked: Side | null): Side {
  const v = f.imaging;
  const set = v?.calibration?.set;
  if (set != null && (taking(f) != null || set.state === "needs_darks")) return set.kind;
  if (picked != null) return picked;
  if (set != null && set.state !== "stopped" && lately(f, set)) return set.kind;
  return v != null && darkFor(v) != null && lastLength(f) == null && flatFor(v) == null ? "flat" : "dark";
}

/** When they were taken, as a person would say it. Unlike anything else that is kept they may be taken by day. */
function whenTaken({ made_at }: CalibrationMaster, now: number): string {
  const [then, today] = [new Date(made_at * 1000), new Date(now * 1000)];
  const byDay = then.getHours() >= 5 && then.getHours() < 17;
  return byDay && then.toDateString() === today.toDateString() ? "today" : whenKept(made_at, now);
}

/** Those the photos use now, or would once the camera is cold. */
const inUse = (f: Facts, v: ImagingView, side: Side) =>
  side === "flat" ? flatFor(v) : (darkFor(v) ?? (warm(f) ? onceCold(v) : null));

/** Both in a few words, for the camera's own page. */
export function haves(f: Facts): string {
  const v = f.imaging;
  if (v?.calibration?.error != null) return UNREADABLE.join(". ");
  if (v == null || all(v, "dark").length + all(v, "flat").length === 0) return "They take out specks and dark corners";
  const [dark, flat] = [inUse(f, v, "dark"), inUse(f, v, "flat")];
  const flats = flat != null ? "yes" : asideFor(v) != null ? "from before the optics changed" : "no";
  return `Darks ${dark != null ? "yes" : noneFor(v).replace(/^/, "none ")}, flats ${flats}`;
}
const UNREADABLE = ["The darks can't be read", "Is the disk all right?"] as const;

/** What there is of them, for the foot of the screen: when those that suit were taken, or what there are none for. */
export function standing(f: Facts, side: Side): string {
  const v = asTaken(f.imaging!);
  const have = inUse(f, v, side);
  if (side === "flat" && asideFor(v) != null) return "No longer fit";
  // "None for 5 s": there is no room for more.
  if (have == null)
    return side === "dark" && all(v, side).length > 0 ? `None ${noneFor(v).replace(" photos", "")}` : "None yet";
  const when = whenTaken(have, f.now);
  return when[0]!.toUpperCase() + when.slice(1);
}

/** Going on, in one line: for whoever is looking at something else, too. */
export function takingWords(set: CalibrationSet): string {
  if (set.state === "search") return "Taking flats";
  const what =
    set.state === "flat_darks" ? "Darks for the flats" : set.kind === "dark" ? "Taking darks" : "Taking flats";
  return `${what}, ${taken(set)} of ${set.wanted}`;
}

function takingView(f: Facts, set: CalibrationSet): View {
  const more: Act[] = [{ deed: "set.stop", label: "Cancel" }];
  if (set.state === "search") {
    // It tries up to half a minute where there is next to no light, and that is a long time to be told nothing.
    const trying = (f.imaging?.frame?.exposure_ms ?? 0) / 1000;
    return {
      title: "Measuring the light",
      line: trying > 5 ? `There isn't much here, so it tries ${Math.round(trying)} s.` : "Keep it even and steady.",
      tone: "busy",
      more,
    };
  }
  const n = taken(set);
  if (allIn(set)) return { title: "Putting them together", line: `All ${n} are in.`, tone: "busy", more: [] };
  const what = set.state === "flat_darks" ? "darks for the flats" : set.kind === "dark" ? "darks" : "flats";
  const many = n > 0 ? `${n} of ${set.wanted} ${what}.` : `Taking the first of ${set.wanted} ${what}.`;
  return {
    title: `${span(Math.max(1, course(f)!.to - f.now))} left`,
    line: `${many} ${what === "flats" ? "The light is right, so leave it as it is." : "Keep it covered."}`,
    tone: "good",
    more,
  };
}

const LEAK = "Light is getting in";
const OPEN = "The telescope isn't covered";
/** So much of all the light the camera can take is no glow of its own any more, however warm it is. */
const BRIGHT = 0.01;
/** −8.4 for "-8.4", −10 for "-10.0". */
const tidied = (t: string) => String(Number(t)).replace("-", "−");

/** Why a set came to nothing, and what to do with your hands. $1 and $2 are the temperatures it names. */
const TROUBLE: [reason: RegExp, title: string, line: string][] = [
  [/is not covered/, OPEN, "Put the cover on, then try again."],
  [
    /are not dark/,
    LEAK,
    "Check the cover, and any lamp nearby. If it sits tight, these are only the camera's own specks and glow, and you can take them anyway.",
  ],
  [
    /at (-?[\d.]+) °C, not yet at its set temperature (-?[\d.]+)/,
    "The camera wasn't cold enough",
    "It was at $1 °C and has to stay within a degree of $2 °C.",
  ],
  [
    /settings changed/,
    "The camera's settings changed",
    "All of them have to be taken alike, with the same gain and cooling.",
  ],
  [/too dim/, "Not enough light", "It takes daylight, or a brighter panel."],
  [/too bright/, "Too much light", "Put another cloth over the tube, or turn the panel down."],
  [
    /not rise with|no exposure put|panel steady/,
    "The light isn't steady",
    "It has to stay the same for a minute or two. At dusk and dawn the sky changes too fast for that.",
  ],
];

/** The cover was left off by day, or under a lamp. What is taken all the same then would spoil every photo after that. */
function wideOpen(error: string, v: ImagingView | null): boolean {
  const [, level, dark] = /one reads ([\d.]+) against an offset level of ([\d.]+)/.exec(error) ?? [];
  return Number(level) - Number(dark) > BRIGHT * 2 ** (v?.camera?.bits ?? 16);
}

function troubled({ kind, error = "The camera did not answer" }: CalibrationSet, v: ImagingView | null) {
  const why = wideOpen(error, v) ? "it is not covered" : error;
  for (const [reason, title, line] of TROUBLE) {
    const told = reason.exec(why);
    if (told != null) return { title, line: line.replace(/\$(\d)/g, (_, i: string) => tidied(told[Number(i)]!)) };
  }
  return { title: `The ${kind}s came to nothing`, line: sentence(error) };
}

/** The orders that take photos, which the console would refuse until the camera is as cold as it is to be. */
const SHOTS = /^(darks|flats)\.(take|anyway|darks)$/;
/** What a view is left with until then. */
const patient = ({ main, more, ...view }: View): View => ({
  ...view,
  ...(main != null && !SHOTS.test(main.deed) && { main }),
  more: more.filter(({ deed }) => !SHOTS.test(deed)),
});

/** What only this phone knows of them. */
export interface Known {
  before?: Before | null;
  alike?: Alike | null;
  /** What became of the last set, as `setNews` names it, once that has been looked at. */
  sideSeen?: string | null;
}

/** All of it. `side` is which of the two is on show. */
export function darksView(f: Facts, side: Side, known: Known = {}): View {
  const v = f.imaging;
  if (v?.state !== "ready" || v.settings == null)
    return { title: "Camera not ready", ...(v?.error && { line: sentence(v.error) }), tone: "warn", more: [] };
  const on = taking(f);
  if (on != null) return takingView(f, on);
  if (engaged(f)) return aligning(f) ?? meanwhile(f, asTaken(v), side);
  const cold = cooling(f);
  const free = freeView(f, v, side, cold, known);
  // New ones can be taken all the same.
  const view: View =
    v.calibration?.error == null
      ? free
      : { ...free, title: UNREADABLE[0], line: join(UNREADABLE[1], free.line), tone: "warn" };
  return cold == null ? view : patient(view);
}

/** A photograph or a night's list has the camera. Nothing is taken now, so nobody is told to cover the telescope. */
function meanwhile(f: Facts, v: ImagingView, side: Side): View {
  const run = running(f);
  const what = collimating(f)
    ? "the collimation check"
    : run != null && run.by !== "plan"
      ? runName(f, run)
      : "tonight's list";
  const until = `can wait until ${what} is done`;
  if (uncovered(f) != null)
    return {
      title: "The flats need their darks",
      line: `That ${until}. The telescope has to be covered for it.`,
      tone: "plain",
      more: [],
    };
  if (side === "dark") {
    const have = darkFor(v);
    return have != null
      ? { ...darksOf(f, v, have), tone: "plain", more: [] }
      : {
          title: `No darks ${noneFor(v)}`,
          line: `They ${until}. The telescope has to be covered for them.`,
          tone: "plain",
          more: [],
        };
  }
  const have = flatFor(v);
  if (have == null)
    return asideFor(v) != null
      ? { title: OUTWORN[0], line: `${OUTWORN[1]} New ones ${until}.`, tone: "plain", more: [] }
      : { title: "No flats yet", line: `They ${until}.`, tone: "plain", more: [] };
  const { main: _, mild: __, ...view } = flatView(f, v, null, null);
  return { ...view, more: turnedFor(f, have) != null ? view.more : [] };
}

/** Nothing else has the camera. */
function freeView(f: Facts, v: ImagingView, side: Side, cold: Cooling | null, known: Known): View {
  const set = v.calibration?.set;
  // What became of a set is told once. Whoever comes back later finds what there is, and can begin afresh.
  const news = set != null && lately(f, set) && known.sideSeen !== setNews(f)?.id ? set : null;

  if (set?.state === "needs_darks") {
    const drop: Act = { deed: "flats.drop", label: "Drop these flats" };
    const back = setBack(v, known.alike);
    if (back != null)
      return {
        title: "The camera is set differently now",
        line: `The flats were taken ${takenAt(back)}. Their darks have to be, too.`,
        tone: "warn",
        main: { deed: "flats.back", label: "Set it back" },
        more: [drop],
      };
    if (news != null && set.error != null) {
      const why = troubled(set, v);
      const anyway: Act[] = why.title === LEAK ? [{ deed: "flats.anyway", label: "Take them anyway" }] : [];
      const again: Act = { deed: "flats.darks", label: "Try again" };
      return { ...why, line: cold?.line ?? why.line, tone: "warn", main: again, more: [...anyway, drop] };
    }
    const all = span(set.wanted * (set.exposure_ms / 1000 + OVERHEAD_S));
    return {
      title: "Now cover the telescope",
      line: cold?.line ?? `The flats need ${set.wanted} dark photos of their own. That takes about ${all}.`,
      tone: "plain",
      main: { deed: "flats.darks", label: "Take their darks" },
      more: [drop],
    };
  }

  // Of darks for photos of another length it says nothing about these.
  const about = side === "flat" || (news != null && same(news.exposure_ms, v.settings!.exposure_ms, 1));
  const colder = cold != null && /set temp/.test(news?.error ?? "");
  if (news?.state === "failed" && news.kind === side && about && !colder) {
    const why = troubled(news, v);
    const anyway: Act[] = why.title === LEAK ? [{ deed: "darks.anyway", label: "Take them anyway" }] : [];
    const again: Act = { deed: side === "dark" ? "darks.take" : "flats.take", label: "Try again" };
    return { ...why, line: cold?.line ?? why.line, tone: "warn", main: cold?.stay ?? again, more: anyway };
  }

  const made = news?.state === "done" && news.kind === side ? madeOf(f, news) : null;
  return side === "dark" ? darkView(f, v, made, cold, known.before) : flatView(f, v, made, cold);
}

/** What comes after them, by what is left to do tonight. With the cover still on, nothing is begun by itself. */
function onward(f: Facts): Act {
  const act = after(f);
  return act.deed === "focus.start" ? { ...act, deed: "go.focus" } : act;
}

/** Darks there are: when they were taken, and for what. */
function darksOf(f: Facts, v: ImagingView, have: CalibrationMaster): { title: string; line: string } {
  const { exposure_ms, gain } = v.settings!;
  const at = [gain != null && `gain ${gain}`, have.set_temp_c != null && celsius(have.set_temp_c)].filter(Boolean);
  const light = have.checked ? "" : " Light seemed to get in while they were taken.";
  return {
    title: `Darks from ${whenTaken(have, f.now)}`,
    line: `For ${seconds(exposure_ms)} photos${at.length > 0 ? ` at ${at.join(" and ")}` : ""}.${light}`,
  };
}

/** `made`: those that have just been taken, while that is news. */
function darkView(
  f: Facts,
  v: ImagingView,
  made: CalibrationMaster | null,
  cold: Cooling | null,
  before: Before | null | undefined,
): View {
  const { exposure_ms } = v.settings!;
  const photos = `${seconds(exposure_ms)} photos`;
  const have = darkFor(v);
  const last = lastLength(f);
  const lastOnes = last != null ? ` There are none for your last photos, of ${seconds(last)}.` : "";
  const length: Act[] =
    last != null
      ? [{ deed: "darks.match", label: `For ${seconds(last)} photos` }]
      : before != null && same(before.is, exposure_ms, 1)
        ? [{ deed: "darks.match", label: `Back to ${seconds(before.was)}` }]
        : [];
  const again: Act = { deed: "darks.take", label: "Take new darks" };
  const remove: Act = { deed: "darks.remove", label: "Remove them" };
  if (made != null && have != null && darkFor({ ...v, calibration: { masters: [made] } }) != null) {
    const used = made === have;
    return {
      title: "Darks are done",
      line: `${
        used
          ? `Your ${photos} use them from now on.`
          : `Your ${photos} still use the ones from ${whenTaken(have, f.now)}: the camera is nearer to their temperature now.`
      } The cover can come off.`,
      tone: "good",
      main: onward(f),
      more: [...length, again, ...(used ? [remove] : [])],
    };
  }
  if (have != null) {
    const { title, line } = darksOf(f, v, have);
    return { title, line: `${line}${lastOnes}`, tone: "plain", main: again, mild: true, more: [...length, remove] };
  }
  const title = `No darks ${noneFor(v)}`;
  if (warm(f)) {
    const cool: Act = { deed: "camera.cool", label: `Cool to ${chill(f)} °C` };
    const fit = onceCold(v);
    if (fit != null) {
      const { title, line } = darksOf(f, v, fit);
      const warmly: Act = { deed: "darks.take", label: "Take warm ones" };
      return {
        title,
        line: `${line} They fit once the camera is that cold.`,
        tone: "plain",
        main: cool,
        more: [...length, warmly],
      };
    }
    return {
      title,
      line: `They have to be as cold as the photos they are for.${lastOnes}`,
      tone: "plain",
      main: cool,
      more: [...length, { deed: "darks.take", label: "Take them warm" }],
    };
  }
  const all = span(PHOTOS * (exposure_ms / 1000 + OVERHEAD_S));
  return {
    title,
    line: `${
      cold != null
        ? `${cold.line}${underWay(cold) ? " Cover the telescope meanwhile." : ""}`
        : `Cover the telescope. ${PHOTOS} dark photos take about ${all}.`
    }${lastOnes || others(v)}`,
    tone: underWay(cold) ? "busy" : "plain",
    main: cold?.stay ?? { deed: "darks.take", label: "Take darks" },
    more: length,
  };
}

/** By how much the camera has turned since these flats, or null while it has not, or nobody can tell. */
const turnedFor = (f: Facts, flats: CalibrationMaster) =>
  f.imaging?.calibration?.match?.flat === flats.id ? turnedBy(f) : null;

/** Whatever has cast its shadow on them may be out of the light since. */
const OUTWORN = [
  "These flats no longer fit",
  "They are from before the optics changed, so photos go without.",
] as const;

function flatView(f: Facts, v: ImagingView, made: CalibrationMaster | null, cold: Cooling | null): View {
  const have = flatFor(v);
  const old = asideFor(v) != null;
  const take: Act = { deed: "flats.take", label: have != null || old ? "Take new flats" : "Take flats" };
  const remove: Act = { deed: "flats.remove", label: "Remove them" };
  if (have == null)
    return {
      title: old ? OUTWORN[0] : "No flats yet",
      line: join(
        old && OUTWORN[1],
        cold?.line ??
          "Stretch a white cloth over the open tube and point it at an even, steady light: the sky by day, away from the Sun, or a panel. Right after that it needs the cover.",
      ),
      tone: underWay(cold) ? "busy" : "plain",
      main: cold?.stay ?? take,
      more: old ? [remove] : [],
    };
  const turned = turnedFor(f, have);
  if (turned != null)
    return {
      title: `The camera has turned ${degrees(turned)}`,
      line: "Its flats were taken before that and no longer fit. Photos still use them until there are new ones, or these are removed.",
      tone: "warn",
      main: take,
      more: [remove],
    };
  if (made === have) {
    const more = [take, remove];
    const line = "Every photo uses them from now on.";
    if (darkFor(v) != null || (warm(f) && onceCold(v) != null))
      return { title: "Flats are done", line: `${line} The cover can come off.`, tone: "good", main: onward(f), more };
    return {
      title: "Flats are done",
      line: `${line} Leave it covered: there are no darks ${noneFor(v)} yet.`,
      tone: "good",
      // It is covered, and mostly the camera is as cold as it was. There is no better moment.
      main:
        warm(f) || cold != null
          ? { deed: "go.darks", label: "Go on to darks" }
          : { deed: "darks.take", label: "Take darks too" },
      more,
    };
  }
  return {
    title: `Flats from ${whenTaken(have, f.now)}`,
    line: `They fit until the camera is turned or taken out, or its filter is changed.${
      have.checked ? "" : " Light seemed to get in while their darks were taken."
    }`,
    tone: "plain",
    main: take,
    mild: true,
    more: [remove],
  };
}

/** What became of the last set, and what it is known by. For an hour that is news to whoever was not there. */
export function setNews(f: Facts): { id: string; words: string } | null {
  const set = f.imaging?.calibration?.set;
  if (set == null || !lately(f, set)) return null;
  const made = madeOf(f, set);
  const words = {
    needs_darks: "The flats need their darks",
    // Removed since, or from before the optics changed, they are nobody's news.
    done:
      made != null &&
      !made.set_aside &&
      `The ${set.kind === "dark" ? `${seconds(set.exposure_ms)} darks` : "flats"} are done`,
    failed: `The ${set.kind}s came to nothing`,
  }[set.state as string];
  return words ? { id: `${set.id} ${set.state}`, words } : null;
}
