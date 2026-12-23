// Darks and flats: photos with the telescope covered, and photos of an even light. They show only what the camera and
// the telescope put into a picture themselves, specks, glow, dust and dark corners, and the console takes that out of
// every photo they suit. Here is which of them do, how far a set of them has got, and what is said of both. Pure, like
// the guide.
import type { CalibrationMaster, CalibrationSet, ImagingView } from "../api";
import {
  atWork,
  chill,
  focusing,
  lately,
  next,
  taking,
  warm,
  type Act,
  type Facts,
  type Pace,
  type View,
} from "./guide";
import { degrees, sentence, span, whenKept } from "./words";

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

/** The flats for photos with this camera. Whatever they were taken with, the newest ones count. */
export const flatFor = (v: ImagingView): CalibrationMaster | null =>
  all(v, "flat")
    .filter((m) => ofCamera(v, m))
    .sort(newest)[0] ?? null;

const seconds = (ms: number) => `${ms / 1000} s`;
const celsius = (t: number) => `${Math.round(t)} °C`.replace("-", "−");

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

/** What to know about darks while someone sets the camera. Whoever takes none is not told of them. */
export function darksNote(v: ImagingView): string | undefined {
  if (all(v, "dark").length === 0 || darkFor(v) != null) return undefined;
  const others = [...new Set(all(v, "dark").map((m) => m.exposure_ms))]
    .filter((ms) => darkFor(v, ms) != null)
    .sort((a, b) => a - b)
    .map((ms) => String(ms / 1000));
  const list = [others.slice(0, -1).join(", "), others.at(-1)].filter(Boolean).join(" and ");
  return `There are no darks ${noneFor(v)} yet.${list ? ` You have them for ${list} s photos.` : ""}`;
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

// ---------------------------------------------------------------- a set of them, while it is taken

/** How many photos of the part that is being taken are in. */
const taken = (set: CalibrationSet) => (set.state === "flat_darks" ? (set.darks_taken ?? 0) : set.taken);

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

/** The camera is on its way to the temperature it is kept at. Until then the console takes neither. */
function cooling(v: ImagingView): { now: string; to: string } | null {
  const [now, to] = [v.status?.temp_c, goal(v)];
  return now != null && to != null && !same(now, to, 1) ? { now: celsius(now), to: celsius(to) } : null;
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

/** That of those that suit, for the foot of the screen. */
export function standing(m: CalibrationMaster | null, now: number): string {
  if (m == null) return "None yet";
  const when = whenTaken(m, now);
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
  const [n, on] = [taken(set), course(f)!];
  const what = set.state === "flat_darks" ? "darks for the flats" : set.kind === "dark" ? "darks" : "flats";
  if (n >= set.wanted) return { title: "Putting them together", line: `All ${n} are in.`, tone: "busy", more };
  const many = n > 0 ? `${n} of ${set.wanted} ${what}.` : `Taking the first of ${set.wanted} ${what}.`;
  return {
    title: `${span(Math.max(1, on.to - f.now))} left`,
    line: `${many} ${what === "flats" ? "The light is right, so leave it as it is." : "Keep it covered."}`,
    tone: "good",
    more,
  };
}

const LEAK = "Light is getting in";
/** −8.4 for "-8.4", −10 for "-10.0". */
const tidied = (t: string) => String(Number(t)).replace("-", "−");

/** Why a set came to nothing, and what to do with your hands. $1 and $2 are the temperatures it names. */
const TROUBLE: [reason: RegExp, title: string, line: string][] = [
  [/is not covered/, "The telescope isn't covered", "Put the cover on, then try again."],
  [
    /are not dark/,
    LEAK,
    "Check the cover, and any lamp nearby. If it sits tight, this is the camera's own glow, and you can take them anyway.",
  ],
  [
    /at (-?[\d.]+) °C, not yet at its set temperature (-?[\d.]+)/,
    "The camera wasn't cold enough",
    "It was at $1 °C and has to stay within a degree of $2 °C.",
  ],
  [/settings changed/, "The camera's settings changed", "All of them have to be taken alike. Try again."],
  [/too dim/, "Not enough light", "Point it at a brighter part of the sky, or turn the panel up."],
  [/too bright/, "Too much light", "Put another cloth over the tube, or turn the panel down."],
  [/not rise with|no exposure put|panel steady/, "The light isn't steady", "It has to stay as it is for a minute."],
];

const troubled = (set: CalibrationSet): { title: string; line: string } => {
  for (const [reason, title, line] of TROUBLE) {
    const told = reason.exec(set.error ?? "");
    if (told != null) return { title, line: line.replace(/\$(\d)/g, (_, i: string) => tidied(told[Number(i)]!)) };
  }
  const title = set.kind === "dark" ? "The darks came to nothing" : "The flats came to nothing";
  return { title, line: sentence(set.error ?? "The camera did not answer") };
};

/**
 * All of it. `side` is which of the two is on show, and `before` how long the camera's photos were until they were set to
 * the length of the last ones.
 */
export function darksView(f: Facts, side: Side, before: number | null = null): View {
  const v = f.imaging;
  if (v?.state !== "ready" || v.settings == null)
    return { title: "Camera not ready", ...(v?.error && { line: sentence(v.error) }), tone: "warn", more: [] };
  const on = taking(f);
  if (on != null) return takingView(f, on);
  const set = v.calibration?.set;
  const cold = cooling(v);
  // While it is still cooling the console would take none, so there is nothing to press yet.
  const ready = ({ main, more, ...view }: View): View => ({
    ...view,
    ...(main != null && cold == null && { main }),
    more: cold == null ? more : more.filter(({ deed }) => !deed.endsWith(".anyway")),
  });
  const wait = cold != null ? `The camera is at ${cold.now} and has to be at ${cold.to} first.` : undefined;

  if (set?.state === "needs_darks") {
    const drop: Act = { deed: "flats.drop", label: "Drop these flats" };
    if (set.error != null) {
      const why = troubled(set);
      const anyway: Act[] = why.title === LEAK ? [{ deed: "flats.anyway", label: "Take them anyway" }] : [];
      const again: Act = { deed: "flats.darks", label: "Try again" };
      return ready({ ...why, line: wait ?? why.line, tone: "warn", main: again, more: [...anyway, drop] });
    }
    const all = span(set.wanted * (set.exposure_ms / 1000 + OVERHEAD_S));
    return ready({
      title: "Now cover the telescope",
      line: wait ?? `The flats need ${set.wanted} dark photos of their own. That takes about ${all}.`,
      tone: "plain",
      main: { deed: "flats.darks", label: "Take their darks" },
      more: [drop],
    });
  }

  if (set?.state === "failed" && set.kind === side && lately(f, set) && !(cold && /set temp/.test(set.error ?? ""))) {
    const why = troubled(set);
    const anyway: Act[] = why.title === LEAK ? [{ deed: "darks.anyway", label: "Take them anyway" }] : [];
    const again: Act = { deed: side === "dark" ? "darks.take" : "flats.take", label: "Try again" };
    return ready({ ...why, line: wait ?? why.line, tone: "warn", main: again, more: anyway });
  }

  const have = side === "dark" ? darkFor(v) : flatFor(v);
  const just = have != null && set?.state === "done" && set.id === have.id && lately(f, set);
  return ready(side === "dark" ? darkView(f, v, have, just, wait, before) : flatView(f, v, have, just, wait));
}

function darkView(
  f: Facts,
  v: ImagingView,
  have: CalibrationMaster | null,
  just: boolean,
  wait: string | undefined,
  before: number | null,
): View {
  const { exposure_ms, gain } = v.settings!;
  const photos = `${seconds(exposure_ms)} photos`;
  const last = lastLength(f);
  const lastOnes = last != null ? ` There are none for your last photos, of ${seconds(last)}.` : "";
  const more: Act[] =
    last != null
      ? [{ deed: "darks.match", label: `For ${seconds(last)} photos` }]
      : before != null && !same(before, exposure_ms, 1)
        ? [{ deed: "darks.match", label: `Back to ${seconds(before)}` }]
        : [];
  if (just)
    return {
      title: "Darks are done",
      line: `Your ${photos} use them from now on. The cover can come off.`,
      tone: "good",
      main: next(f),
      more,
    };
  if (have != null) {
    const kept = [gain != null && `gain ${gain}`, have.set_temp_c != null && celsius(have.set_temp_c)].filter(Boolean);
    const light = have.checked ? "" : " Light was getting in while they were taken, or so it seemed.";
    return {
      title: `Darks from ${whenTaken(have, f.now)}`,
      line: `For ${photos}${kept.length > 0 ? ` at ${kept.join(" and ")}` : ""}.${light}${lastOnes}`,
      tone: "plain",
      main: { deed: "darks.take", label: "Take new darks" },
      mild: true,
      more: [...more, { deed: "darks.remove", label: "Remove them" }],
    };
  }
  const title = `No darks ${noneFor(v)}`;
  if (warm(f))
    return {
      title,
      line: `They have to be as cold as the photos they are for.${lastOnes}`,
      tone: "plain",
      main: { deed: "camera.cool", label: `Cool to ${chill(f)} °C` },
      more: [...more, { deed: "darks.take", label: "Take them warm" }],
    };
  const all = span(PHOTOS * (exposure_ms / 1000 + OVERHEAD_S));
  return {
    title,
    line: `${
      wait != null
        ? `${wait} Cover the telescope meanwhile.`
        : `Cover the telescope. ${PHOTOS} dark photos take about ${all}.`
    }${lastOnes}`,
    tone: wait != null ? "busy" : "plain",
    main: { deed: "darks.take", label: "Take darks" },
    more,
  };
}

function flatView(f: Facts, v: ImagingView, have: CalibrationMaster | null, just: boolean, wait?: string): View {
  if (just) {
    const line = "Every photo uses them from now on.";
    // It is covered, and the camera is as cold as it was. There is no better moment.
    return darkFor(v) == null
      ? {
          title: "Flats are done",
          line: `${line} Leave it covered: there are no darks ${noneFor(v)} yet.`,
          tone: "good",
          main: { deed: "darks.take", label: "Take darks too" },
          more: [],
        }
      : { title: "Flats are done", line: `${line} The cover can come off.`, tone: "good", main: next(f), more: [] };
  }
  const take: Act = { deed: "flats.take", label: have != null ? "Take new flats" : "Take flats" };
  const remove: Act = { deed: "flats.remove", label: "Remove them" };
  const { flat, flat_turned_deg: turned } = v.calibration?.match ?? {};
  if (have != null && turned != null && flat === have.id)
    return {
      title: `The camera has turned ${degrees(turned)}`,
      line: "Its flats were taken before that, and no longer fit.",
      tone: "warn",
      main: take,
      more: [remove],
    };
  if (have != null)
    return {
      title: `Flats from ${whenTaken(have, f.now)}`,
      line: "They fit until the camera is turned or taken out, or its filter is changed.",
      tone: "plain",
      main: take,
      mild: true,
      more: [remove],
    };
  return {
    title: "No flats yet",
    line:
      wait ??
      "Stretch a white cloth over the open tube and point it at an even light: the sky at dusk or dawn, away from the Sun, or a panel.",
    tone: wait != null ? "busy" : "plain",
    main: take,
    more: [],
  };
}

/** What became of the last set, and what it is known by. For an hour that is news to whoever was not there. */
export function setNews(f: Facts): { id: string; words: string } | null {
  const set = f.imaging?.calibration?.set;
  if (set == null || !lately(f, set)) return null;
  const id = `${set.id} ${set.state}`;
  const what = set.kind === "dark" ? "Darks" : "Flats";
  if (set.state === "done") return { id, words: `${what} are done` };
  if (set.state !== "failed") return null;
  const { title } = troubled(set);
  return { id, words: /nothing$/.test(title) ? title : `${what}: ${title[0]!.toLowerCase()}${title.slice(1)}` };
}
