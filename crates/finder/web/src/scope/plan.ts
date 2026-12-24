// Choosing: what a target is called, how long there is for it, and what the list and its
// page say. Pure, like the guide.
import type { View } from "./guide";
import type { Tonight } from "./sky/tonight";
import { clock, compass, degrees } from "./words";

/** A target someone can pick. One found by searching may not be up at all tonight. */
export type Choice = Tonight & { out?: true };

/** The short handle people say: M42, NGC 281, Saturn. */
export const handle = (t: { id: string }) => t.id;

const named = (t: Choice) => t.name !== "" && t.name !== t.id;
/** Its name, and its number beside it when it has both. */
const called = (t: Choice) => (named(t) ? { title: t.name, tag: handle(t) } : { title: t.id });

/** It is high enough right now. A minute too soon the console would turn it down. */
export const isUp = (t: Choice, now: number) => !t.out && (t.from == null || t.from <= now);
/** It stands about as high as it will get, or is on its way down. */
const peaking = (t: Choice, now: number) => t.best <= now + 900;

/** Why it is out for tonight: it is in the west and going down, or it never gets high enough while it is dark. */
export const outOf = (t: Choice) =>
  t.alt > 0 && t.az > 180 ? `Too low now, ${degrees(t.alt)} up in the ${compass(t.az)}` : "Too low tonight";

/** Where it is and when it is best, in a few words for its row. */
export function when(t: Choice, now: number): string {
  if (t.out) return outOf(t);
  if (!isUp(t, now)) return `Up at ${clock(t.from!)}. Best ${clock(t.best)}`;
  const place = `${degrees(t.alt)} up, ${compass(t.az)}`;
  // From its best on, what counts is how long it is still good for.
  if (peaking(t, now)) return `${place}. Good ${t.until != null ? `until ${clock(t.until)}` : "all night"}`;
  return `${place}. Best ${clock(t.best)}`;
}

const plain = (words: string) => words.toLowerCase().replace(/[^a-z0-9]/g, "");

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
  return until > now + 300 ? [...fit, atHour(full, now, typed)] : fit;
}

/** The length to offer first: the last one used if it still fits, else the longest up to two hours. */
export function suggest(options: Length[], last: number | null | undefined): Length | undefined {
  const same = last === undefined ? undefined : options.find((o) => o.seconds === last);
  return same ?? options.filter((o) => o.seconds != null).at(-1) ?? options.at(-1);
}

/** The list says what is picked; the button goes on with it. On an eyepiece night it already goes there. */
export function chooseView(t: Choice | null, now: number, camera: boolean): View {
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
    ...((camera ? !t.out : isUp(t, now)) && {
      main: { deed: "go.choose" as const, label: camera ? `Choose ${handle(t)}` : `Go to ${handle(t)}` },
    }),
    more: [],
  };
}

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
      t.out || listing == null
        ? null
        : { first: "Plan it for tonight", add: "Add to the list", on: "Tonight's list" }[listing];
    return {
      ...called(t),
      line: t.out
        ? `${outOf(t)}. It doesn't get high enough again before morning.`
        : `Not up yet. High enough at ${clock(t.from ?? t.best)}, best at ${clock(t.best)}.`,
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
