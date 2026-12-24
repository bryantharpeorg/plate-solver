// Choosing: what a target is called, how long there is for it, and what the list and its
// page say. Pure, like the guide.
import type { View } from "./guide";
import { LEAST_S } from "./mosaic";
import { plainly } from "./position";
import type { Again } from "./sky/again";
import { litWords } from "./sky/moon";
import type { Kind } from "./sky/sights";
import type { Tonight } from "./sky/tonight";
import { clock, compass, degrees, LOCALE } from "./words";

/** A target someone can pick. One found by searching may not be up at all tonight. */
export type Choice = Tonight & {
  out?: true;
  /** What is in its way for longer than tonight: it stands beside the Sun. */
  sunny?: true;
  /** Or from this place it never climbs this high, in degrees. */
  never?: number;
};

/** The short handle people say: M42, NGC 281, Saturn, the Moon. */
export const handle = (t: { id: string }) => plainly(t.id);

/** It has a number as well as a name. */
export const numbered = (t: Choice) => t.name !== "" && t.name !== t.id && t.phase == null;
/** Its name, and its number beside it when it has both. */
const called = (t: Choice) => (numbered(t) ? { title: t.name, tag: handle(t) } : { title: t.name || handle(t) });

/** It is high enough right now. A minute too soon the console would turn it down. */
export const isUp = (t: Choice, now: number) => !t.out && (t.from == null || t.from <= now);
/** It stands about as high as it will get, or is on its way down. */
const peaking = (t: Choice, now: number) => t.best <= now + 900;

/** Why it is out for tonight: it is in the west and going down, or it never gets high enough while it is dark. */
export function outOf(t: Choice): string {
  if (t.sunny) return "Too close to the Sun";
  if (t.never != null) return `Never ${degrees(t.never)} up from here`;
  return t.alt >= 1 && t.az > 180 ? `Too low now, ${degrees(t.alt)} up in the ${compass(t.az)}` : "Too low tonight";
}

const KINDS: Record<Kind, string> = {
  galaxy: "Galaxy",
  nebula: "Nebula",
  cluster: "Star cluster",
  globular: "Globular cluster",
  planetary: "Planetary nebula",
  remnant: "Supernova remnant",
  star: "Stars",
  planet: "Planet",
  moon: "Moon",
};
/** What it is, or of the Moon how much of it is lit. A bare place in the sky is nothing. */
const what = (t: Choice) => t.what ?? (t.phase != null ? litWords(t.phase.lit) : KINDS[t.kind]);

/** Whether it has a page of its own: only what can be photographed has. To anything else the telescope goes at once. */
export const paged = (t: Choice, camera: boolean) => camera && t.kind !== "moon";

/** What it is and where, in a few words for its row. Of what can be photographed, where it is and when it is best. */
export function when(t: Choice, now: number, camera: boolean): string {
  if (t.out) return outOf(t);
  // Nobody has written a line on what only the console knows, and few know what it is by its number.
  if (!paged(t, camera) || t.what != null) {
    const where = isUp(t, now) ? `${degrees(t.alt)} up, ${compass(t.az)}` : `Up at ${clock(t.from!)}`;
    return [what(t), where].filter(Boolean).join(". ");
  }
  if (!isUp(t, now)) return `Up at ${clock(t.from!)}. Best ${clock(t.best)}`;
  const place = `${degrees(t.alt)} up, ${compass(t.az)}`;
  // From its best on, what counts is how long it is still good for.
  if (peaking(t, now)) return `${place}. Good ${t.until != null ? `until ${clock(t.until)}` : "all night"}`;
  return `${place}. Best ${clock(t.best)}`;
}

/** When something is up again, as the end of a line: "on Thursday at 5:50 PM", "from 14 January", "in March, before dawn". */
function nextUp({ from, late }: Again, now: number): string {
  const said = (how: Intl.DateTimeFormatOptions) => new Date(from * 1000).toLocaleDateString(LOCALE, how);
  const days = (from - now) / 86400;
  if (days < 6) return `on ${said({ weekday: "long" })} at ${clock(from)}`;
  const day = days < 45 ? `from ${said({ day: "numeric", month: "long" })}` : `in ${said({ month: "long" })}`;
  return `${day}${late ? ", before dawn" : ""}`;
}

/**
 * What a second glance needs, for the one that is picked. By eye the telescope goes there from the list, so this is
 * where it says why, and how long there is for it. What is out for tonight says when it is up again.
 */
export function glance(t: Choice, now: number, camera: boolean, again: Again | null): string | null {
  if (t.out) return again != null ? `Up again ${nextUp(again, now)}.` : null;
  if (paged(t, camera)) return null;
  const left = t.until != null ? `Up until ${clock(t.until)}` : isUp(t, now) ? "Up all night" : "Up until dawn";
  return `${t.note !== "" ? `${t.note}. ` : ""}${left}.`;
}

const plain = (words: string) => words.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Whether this is what was typed, whole, and not only something that begins with it. */
export const meant = (query: string, names: (string | null | undefined)[]) =>
  names.some((name) => name != null && plain(name) === plain(query));

/**
 * What a list has by a name or number: whole names first, then beginnings of names, then anywhere in one. The
 * page's own list knows names the console does not, such as the Heart Nebula, and answers before it can.
 */
export function lookUp<T extends { id: string; name: string }>(query: string, list: T[]): T[] {
  const q = plain(query);
  if (q === "") return [];
  const rank = ({ id, name }: T): number | null => {
    const number = plain(id);
    const words = name.split(" ").map(plain);
    if (number === q || plain(name) === q || words[0] === q) return 0;
    if (words.includes(q)) return 1;
    if (words.some((w) => w.startsWith(q)) || plain(name).startsWith(q)) return 2;
    if (/^\d+$/.test(q) && number.endsWith(q)) return 2;
    return number.startsWith(q) || (q.length > 2 && plain(name).includes(q)) ? 3 : null;
  };
  return list
    .flatMap((t) => {
      const r = rank(t);
      return r == null ? [] : [{ t, r }];
    })
    .sort((a, b) => a.r - b.r)
    .map(({ t }) => t);
}

export interface Length {
  /** Null for the one that is an hour: when it sinks or the sky lightens, or sooner if somebody has said when. */
  seconds: number | null;
  label: string;
  ends: number;
  /** What the hour is as long as nobody types another one, which is also the latest there is, and what it is called then. */
  full?: { label: string; ends: number };
}

const LENGTHS = [
  { seconds: 300, label: "5 min" },
  { seconds: 3600, label: "1 h" },
  { seconds: 7200, label: "2 h" },
];

/** The last of them is an hour. One that comes after it is low, or that has gone by, is taken back to that. */
const atHour = (full: { label: string; ends: number }, now: number, typed: number | null): Length => ({
  seconds: null,
  ...(typed != null && typed > now && typed < full.ends ? { label: "Until", ends: typed } : full),
  full,
});

/** The same in the middle of a sentence: "2 h", "until it's low", "until 11:05 PM". */
export const spoken = ({ label, ends }: Length) =>
  label === "Until" ? `until ${clock(ends)}` : label[0]!.toLowerCase() + label.slice(1);

/** How long it can be photographed for: the usual lengths that fit, then for as long as it is up, or until `typed`. */
export function lengths(t: Choice, now: number, dawn: number, typed: number | null = null): Length[] {
  if (!isUp(t, now)) return [];
  const until = t.until ?? dawn;
  const fit = LENGTHS.filter(({ seconds }) => now + seconds < until - 600).map(({ seconds, label }) => ({
    seconds,
    label,
    ends: now + seconds,
  }));
  const full = { label: t.until != null ? "Until it's low" : "All night", ends: until };
  return until > now + LEAST_S ? [...fit, atHour(full, now, typed)] : fit;
}

/** The length to offer first: the last one used if it still fits, else the longest up to two hours. */
export function suggest(options: Length[], last: number | null | undefined): Length | undefined {
  const same = last === undefined ? undefined : options.find((o) => o.seconds === last);
  return same ?? options.filter((o) => o.seconds != null).at(-1) ?? options.at(-1);
}

/**
 * The list says what is picked; the button goes on with it. On an eyepiece night it already goes there, or `byHand`
 * says which way to push.
 */
export function chooseView(t: Choice | null, now: number, camera: boolean, byHand = false): View {
  if (t == null)
    return {
      title: "Nothing good is up yet",
      line: "Search for anything by its name or number.",
      tone: "plain",
      more: [],
    };
  return {
    ...called(t),
    quiet: true,
    tone: "plain",
    ...((paged(t, camera) ? !t.out : isUp(t, now)) && {
      main: {
        deed: "go.choose" as const,
        label: `${paged(t, camera) ? "Choose" : byHand ? "Push it to" : "Go to"} ${handle(t)}`,
      },
    }),
    more: [],
  };
}

/** It is up, and a photograph would come to nothing any more. */
export const overFor = (why: "low" | "light") =>
  why === "low" ? "In a few minutes it's too low to photograph." : "It's too light to photograph it now.";

/** What can be done about tonight's list from a target's page, if anything can. */
export type Listing = "first" | "add" | "on" | null;

/** A target's own page on a camera night. */
export function targetView(
  t: Choice,
  picked: Length | undefined,
  frame: [number, number] | null,
  listing: Listing = null,
): View {
  if (picked == null) {
    const other = { deed: "go.choose" as const, label: "Another target" };
    // What comes up later can be waited for, by the telescope and not by a person.
    const later =
      t.out || t.from == null || listing == null
        ? null
        : { first: "Plan it for tonight", add: "Add to the list", on: "Tonight's list" }[listing];
    return {
      ...called(t),
      line: t.out
        ? `${outOf(t)}.${t.sunny || t.never != null ? "" : " It doesn't get high enough again before morning."}`
        : t.from == null
          ? overFor(t.until != null ? "low" : "light")
          : `Not up yet. High enough at ${clock(t.from)}, best at ${clock(t.best)}.`,
      tone: "plain",
      main: later != null ? { deed: "run.start", label: later } : other,
      more: later != null ? [other] : [],
    };
  }
  const wide = frame != null && Math.max(...t.size) > Math.max(...frame) * 1.05;
  const said = [
    t.note !== "" ? t.note : `${degrees(t.alt)} up in the ${compass(t.az)}`,
    wide ? "Bigger than the camera's frame" : null,
    t.moon != null ? "The Moon is close, so the sky will be grey" : null,
  ].filter(Boolean);
  return {
    ...called(t),
    line: `${said.join(". ")}.`,
    tone: "plain",
    main: { deed: "run.start", label: `Photograph ${handle(t)}` },
    more: [],
  };
}
