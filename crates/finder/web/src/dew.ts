// The dew heaters: every word the page has for them, behind the dots, on Start, in the line that speaks up and in their
// panel. The box runs them by itself, so most of it is only how they are. The console has judged what is the matter with
// the box, and this only finds words for that. Pure, like the guide.
import type { Accessory, DewHeater, Problem } from "./api";
import { silent, type Gear } from "./gear";
import type { Facts } from "./guide";
import type { Trouble } from "./trouble";
import { capital, celsius, join } from "./words";

const NAME = "Dew heaters";
/** The page's own two names for what a heater warms, and what each is called where there is little room. */
const OWN = new Map([
  ["Secondary mirror", "secondary"],
  ["Finder camera", "finder"],
]);
/** A name from the chat has room there too, up to so many letters. */
const SHORT = 9;
/** From this level on every heater draws what the box can measure, in percent. */
const HALF = 45;

/** The box all of this is about: the first that is plugged in and not left out, or else the first with a problem. */
export function dewBox(f: Facts): Accessory | null {
  const boxes = (f.accessories ?? []).filter(({ kind }) => kind === "dew_heaters");
  const here = boxes.find(({ state }) => state !== "not_plugged_in" && state !== "left_out");
  return here ?? boxes.find(({ problem }) => problem != null) ?? boxes[0] ?? null;
}

// ---------------------------------------------------------------- its heaters, and what they are called

/** Those that somebody has. Nothing hangs on a socket whose name is empty. */
const heaters = (box: Accessory) => (box.dew?.heaters ?? []).filter(({ name }) => name !== "");
const letter = ({ socket }: DewHeater) => `Heater ${socket}`;
const called = (h: DewHeater) => h.name ?? letter(h);
/** The other one is called the same, so the name alone tells nobody which is meant. */
const twice = (box: Accessory, h: DewHeater) => heaters(box).some((o) => o !== h && called(o) === called(h));
/** The name somebody gave it, or null where it goes by its letter. */
const named = (box: Accessory, h: DewHeater) => (called(h) === letter(h) || twice(box, h) ? null : called(h));
/** The same where there is little room. */
function short(box: Accessory, h: DewHeater): string | null {
  const name = named(box, h);
  return name == null ? null : (OWN.get(name) ?? ([...name].length <= SHORT ? name : null));
}
const small = (words: string) => words.slice(0, 1).toLowerCase() + words.slice(1);

/** At least one of them is on. Where nothing hangs anywhere it goes by the sockets. */
function heats(box: Accessory): boolean {
  const own = heaters(box);
  return (own.length > 0 ? own : (box.dew?.heaters ?? [])).some(({ percent }) => percent > 0);
}

/** Each of them as it is now, for the panel. */
export function dewHeaters(f: Facts): { socket: string; name: string; percent: number; words: string }[] {
  const box = silent(f) ? null : dewBox(f);
  if (box == null) return [];
  const off = box.dew?.auto ? "Off for now" : "Off";
  return heaters(box).map((h) => ({
    socket: h.socket,
    name: twice(box, h) ? `${called(h)}, ${h.socket}` : called(h),
    percent: Math.round(h.percent),
    words: h.percent > 0 ? `${Math.round(h.percent)}%` : off,
  }));
}

/** What can be picked for a heater by hand, in percent. */
const LEVELS: [percent: number, words: string][] = [
  [0, "Off"],
  [25, "Low"],
  [50, "Half"],
  [100, "Full"],
];
/**
 * The same for one that is at `percent` now. Another level was set elsewhere, or is the box's own, and stands in place of
 * the nearest. That is never "Off", because the heater is on.
 */
export function levels(percent: number): [percent: string, words: string][] {
  const [, ...on] = LEVELS;
  const off = ([level]: [number, string]) => Math.abs(level - percent);
  const near = on.reduce((best, it) => (off(it) < off(best) ? it : best));
  const own = LEVELS.some((it) => off(it) === 0);
  return LEVELS.map((it) => (it === near && !own ? [`${percent}`, `${percent}%`] : [`${it[0]}`, it[1]]));
}

// ---------------------------------------------------------------- what is the matter with it

interface Matter {
  kind: Problem["kind"];
  /** The heaters it is about. */
  about: DewHeater[];
  /** The one of them to speak of, or null where it is about all of several. */
  one: DewHeater | null;
}
/** Once nothing hangs on the sockets it is about there is no problem, though the console may take a moment to see that. */
function matter(box: Accessory): Matter | null {
  const { kind, sockets } = box.problem ?? {};
  if (kind == null) return null;
  const all = heaters(box);
  const about = all.filter(({ socket }) => sockets?.includes(socket));
  if (sockets != null && about.length === 0) return null;
  return { kind, about, one: about.length > 1 && about.length === all.length ? null : (about[0] ?? null) };
}
/** The mount or a camera may have gone with it. */
export const dewVanished = (f: Facts) => dewBox(f)?.problem?.kind === "vanished";

/** Nobody has looked at it yet, and there is something to look at. */
const isNew = (box: Accessory) => !box.seen && ["waiting", "starting", "ready"].includes(box.state);
/** The new one that somebody who has the panel open has now seen: it can be read, and nothing is wrong with it. */
export function dewSeen(f: Facts): string | null {
  const box = silent(f) ? null : dewBox(f);
  return box != null && !box.seen && box.state === "ready" && matter(box) == null ? box.id : null;
}

// ---------------------------------------------------------------- what each socket warms

/** Those that nobody has said anything about yet. Beside a fault, or while somebody heats by hand, it isn't asked. */
export function unnamed(box: Accessory): string[] {
  if (box.dew?.auto !== true || matter(box) != null) return [];
  return box.dew.heaters.filter(({ name }) => name == null).map(({ socket }) => socket);
}
/** It is asked by itself only once: after the first answer, what is still open stands under the levels in small. */
export const asks = (box: Accessory) => unnamed(box).length > 0 && unnamed(box).length === box.dew!.heaters.length;

/** What can be said of a socket: the name its heater gets by that, and what the answer is called. */
export const answers = (h: DewHeater): [name: string, words: string][] => [
  ...[...OWN].map(([name, words]): [string, string] => [name, capital(words)]),
  [letter(h), "Other"],
  ["", "Nothing"],
];

/**
 * The names that change once this socket was said to warm that. With one of the page's own two the other socket has the
 * other one, unless somebody has said something else of it: `pressed` are the sockets answered since the panel was opened.
 */
export function renamed(box: Accessory, socket: string, name: string, pressed: ReadonlySet<string>) {
  const all = box.dew?.heaters ?? [];
  const others = all.filter((h) => h.socket !== socket);
  const free = (h: DewHeater) => h.name == null || (h.name === name && !pressed.has(h.socket));
  const rest = [...OWN.keys()].find((own) => own !== name);
  const names: Record<string, string> = {};
  for (const h of all) {
    const now = h.socket === socket ? name : OWN.has(name) && others.length === 1 && free(h) ? rest : h.name;
    if (now != null && now !== h.name) names[h.socket] = now;
  }
  return names;
}

function warms(h: DewHeater): string {
  if (h.name == null) return "not named yet";
  if (h.name === "") return "nothing";
  if (h.name === letter(h)) return "something else";
  return OWN.has(h.name) ? small(h.name) : h.name;
}
/** All of that in small. */
export const warmed = (box: Accessory) => (box.dew?.heaters ?? []).map((h) => `${h.socket}: ${warms(h)}`).join(", ");

// ---------------------------------------------------------------- what helps with a box that is silent

/** When another try is made, or null where none would help. */
export function retried(box: Accessory): string | null {
  if (box.state !== "not_answering") return null;
  return box.problem?.kind === "no_driver" ? "Once it is there" : "Once nothing is followed or photographed";
}
/** One that isn't here may have been sold. One that went away under the console's hands will be back. */
export const canForget = (box: Accessory) => box.state === "not_plugged_in" && box.problem?.kind !== "vanished";
/** There may be something to say about them tonight that somebody doesn't want to hear. */
export const canLeave = (box: Accessory) =>
  ["waiting", "ready", "not_answering"].includes(box.state) ||
  (box.state === "not_plugged_in" && box.problem?.kind === "gone");

// ---------------------------------------------------------------- its row

type How = Pick<Gear, "state" | "words">;
const up = (words: string): How => ({ state: "up", words });
const look = (words: string): How => ({ state: "look", words });
const ahead = (words: string): How => ({ state: "ahead", words });

function troubled(box: Accessory, { kind, one }: Matter): How {
  switch (kind) {
    case "held":
      return ahead("Not connected");
    case "no_air":
      return look("No air sensor");
    case "no_current":
      return look(one != null ? `Check socket ${one.socket}` : "Not heating");
    case "off": {
      if (one == null) return look("Not heating");
      const name = short(box, one);
      return look(name != null ? `${capital(name)} not heated` : `${letter(one)} is off`);
    }
    default:
      return look("Not answering");
  }
}

function how(box: Accessory): How {
  const it = matter(box);
  if (it != null) return troubled(box, it);
  if (box.state === "left_out") return ahead("Not tonight");
  if (box.state === "not_plugged_in") return ahead("Not plugged in");
  if (isNew(box)) return up("New");
  if (box.state === "waiting" || box.state === "starting") return up("Plugged in");
  if (box.dew == null) return ahead("");
  if (box.dew.auto) return up(heats(box) ? "Automatic, on" : "Automatic");
  return up(heats(box) ? "By hand" : "Off, by hand");
}

/** The row behind the dots. Without the telescope's computer nobody can tell how they are. */
export function dewDoor(f: Facts): Gear | null {
  const box = dewBox(f);
  if (box == null) return null;
  return { key: "dew_heaters", part: "dew", name: NAME, ...(silent(f) ? ahead("") : how(box)) };
}

/** The same on Start, where it is only while there is something to know, or while somebody has set them by hand. */
export function dewAtStart(f: Facts): Gear | null {
  const box = silent(f) ? null : dewBox(f);
  if (box == null) return null;
  const tells = matter(box) != null || isNew(box) || box.state === "not_plugged_in" || box.dew?.auto === false;
  return tells ? dewDoor(f) : null;
}

// ---------------------------------------------------------------- its panel

const POWERED =
  "The box has power, but it doesn't answer. When no photograph runs, try again, or pull its USB cable out and put it back.";

function wrong(box: Accessory, { kind, about, one }: Matter): string {
  const name = one != null ? named(box, one) : null;
  const what = name != null && OWN.has(name) ? small(name) : name;
  switch (kind) {
    case "gone":
      return box.state === "not_plugged_in"
        ? "The box doesn't answer. Is its lamp steady red? Then it has its 12 V, so check its USB cable. If it flashes or is dark, check its 12 V."
        : POWERED;
    case "no_answer":
      return POWERED;
    case "held":
      return "The box has power, but it isn't connected by itself any more. Try again when no photograph is due: the mount or a camera may go with it.";
    case "vanished":
      return "The box went away while it was being connected. Check its cables. If it stays away, restart the telescope's computer: the mount or a camera may have gone with it.";
    case "no_driver":
      return "The program for it is missing on the telescope's computer. Install indi-bin there, then try again.";
    case "no_air":
      return box.dew?.auto === false
        ? "The air sensor is missing, so nobody can tell when dew is near. Check its plug."
        : "The air sensor is missing, so automatic can't tell. Check its plug, or set the heat by hand.";
    case "no_current":
      return join(
        one == null
          ? "The heaters get no current. Check their plugs."
          : what != null
            ? `The heater on the ${what} gets no current. Check its plug in socket ${one.socket}.`
            : `${letter(one)} gets no current. Check its plug.`,
        // At so little the box can't measure what a small heater draws.
        about.every(({ percent }) => percent < HALF) && "Then try half heat.",
      );
    case "off":
      if (one == null) return "Dew is likely, and nothing is heated. Set the heat to automatic.";
      return `Dew is likely, and ${what != null ? `the ${what} isn't heated` : `${small(letter(one))} is off`}. Pick a level for it, or go back to automatic.`;
  }
}

function says(box: Accessory): string {
  const it = matter(box);
  if (it != null) return wrong(box, it);
  if (box.state === "left_out")
    return "You left them out for tonight, so nothing is said about them. That turns nothing off: with its 12 V the box goes on as it was.";
  if (box.state === "waiting")
    return "The box has power. Its heaters can be read and set once nothing is followed or photographed and no list is on.";
  if (box.state === "starting") return "It is being connected. One moment.";
  if (box.state === "not_plugged_in")
    return "The box is not plugged in here. On automatic it needs only its 12 V, but nobody can see how it is.";
  if (box.dew == null) return "How they are can't be read now.";
  if (heaters(box).length === 0) return "Nothing is plugged into its sockets.";
  if (!box.dew.auto) return "By hand, until you set it back to automatic.";
  if (heats(box)) return "They are on, as much as the air needs.";
  return box.dew.likely
    ? "Dew is near, but the box hasn't turned them on yet. You can heat by hand."
    : "They come on by themselves when dew is near.";
}

function air(box: Accessory): string | false {
  const { air_c: air, dew_point_c: dew } = box.dew ?? {};
  return air != null && dew != null && `Air ${celsius(air)}, dew forms at ${celsius(dew)}.`;
}

/** How they are, and what to do about it with one's hands. */
export function dewLine(f: Facts): string {
  const box = dewBox(f);
  return box == null ? "" : join(says(box), air(box));
}

/** The same, and what there is to answer. */
export const dewAsks = (f: Facts) => join(dewLine(f), "What does each one warm?");
/** While somebody only looks at the levels. */
export const dewPick = (box: Accessory) => join("Pick a level. Until then they stay automatic.", air(box));

// ---------------------------------------------------------------- what speaks up by itself

/**
 * The one line there is about them, if any. In the `morning` only what matters for the flats is said. A line is known by
 * its id once it was pressed, so that holds which heater it is about: another one is news.
 */
export function dewTroubles(f: Facts, morning: boolean): Trouble[] {
  const box = silent(f) ? null : dewBox(f);
  if (box == null) return [];
  const say = (id: string, words: string, mark?: string): Trouble[] => [
    {
      id: `dew.${id}`,
      words,
      part: "dew",
      ...(mark != null && { mark: { state: "look" as const, words: `${NAME}: ${mark}` } }),
      told: /dew heaters/i,
    },
  ];
  const it = matter(box);
  if (it?.kind === "no_current" || it?.kind === "off") {
    if (box.dew?.likely !== true) return [];
    const id = `cold.${it.about.map(({ socket }) => socket).join("")}`;
    if (it.one == null) return say(id, "Dew likely: nothing is heated", "not heating");
    const name = short(box, it.one) ?? small(letter(it.one));
    return say(id, `Dew likely: ${name} is cold`, `${name} not heated`);
  }
  if (morning) return [];
  if (it == null) return isNew(box) ? say("new", "New: dew heaters") : [];
  if (it.kind === "gone" || it.kind === "vanished")
    return say(it.kind, "The dew heaters don't answer", "not answering");
  return it.kind === "no_air" ? say("no_air", "The dew sensor is missing", "no air sensor") : [];
}
