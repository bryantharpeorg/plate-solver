// The telescope's parts: which there are tonight, how each of them is, and what to do with one's hands when one is not
// well. What the console says of them is for a log, so none of it is passed on: every row of its status has the page's
// own words here, and of what has none here nothing is said. Pure, like the guide.
import { planActive, type ImagingView, type PlanView, type StatusRow } from "./api";
import { dewDoor, dewLine, dewVanished } from "./dew";
import { SPOT } from "./framing";
import {
  called,
  calledHere,
  camera,
  engaged,
  focused,
  held,
  holding,
  inPixels,
  located,
  lost,
  moving,
  pushOnly,
  px,
  step,
  strangers,
  swings,
  type Act,
  type Facts,
} from "./guide";
import { altAz, sun } from "./sky/astro";
import { recording } from "./recording";
import { celsius, clock, count, degrees, join, onNight, sameNight, sentence, span, whole } from "./words";

/** The parts that have a page of their own behind the dots. Whatever else there is to say of the telescope is inside one of them. */
export type Part = "computer" | "mount" | "finder" | "camera" | "dew";

export interface Gear {
  /** The console's name for it. */
  key: string;
  /** Whose page tells more. */
  part: Part;
  name: string;
  /** `ahead` is the open mark: nothing is wrong with it, and it does nothing either. */
  state: "up" | "look" | "down" | "waiting" | "ahead";
  words: string;
  /** All of it in a few words, for the line of the part it is inside of. */
  brief?: string;
  /** What the first screen is called while it is down. */
  title?: string;
  /** What to do with your hands. */
  help?: string;
  /** What this part can be told to do from here. */
  act?: Act;
}

/** A part gets this long to wake before the page calls it a fault. */
const WAKE_S = 12;
/** One that had answered is gone once it has been silent for so long. A cable that is moved comes back sooner. */
const GONE_S = 20;
/** And a mount that has been silent for so long may be missing for the night. */
const WITHOUT_S = 30;

type Row = Pick<StatusRow, "key" | "state" | "words">;
/** What the console says of it. A part it has never seen has no row of its own and is only named among what is missing. */
function row(f: Facts, key: string): Row | undefined {
  const missing = step(f, "equipment")?.missing ?? [];
  const said = f.status?.groups.flatMap((g) => g.rows).find((r) => r.key === key);
  return said ?? (missing.includes(key) ? { key, state: "down", words: "" } : undefined);
}
const down = (f: Facts, key: string) => row(f, key)?.state === "down";
/** The console has not been told where the telescope's computer is. */
export const homeless = (f: Facts) =>
  f.session != null && f.session.node?.connected !== true && f.session.node?.address == null;
/** Nobody can say how anything on the telescope is while its computer says nothing. */
export const silent = (f: Facts) => down(f, "scope_node") || homeless(f);
/**
 * The program that runs the telescope is on the computer this page comes from, so that computer is on. The program gives
 * up and starts anew for as long as it finds no finder camera, and until then nothing on the telescope answers.
 */
export const blind = (f: Facts) =>
  down(f, "scope_node") && /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]):/.test(f.session?.node?.address ?? "");
/**
 * What there is to say while nothing on the telescope answers, and what might help, wherever that is in the way. The
 * console only names what an order wanted first, the mount or the camera, and there is nothing wrong with either.
 */
export function silence(f: Facts): { title: string; help: string } | null {
  const r = row(f, "scope_node");
  if (r?.state !== "down" || homeless(f)) return null;
  // So soon nobody can tell why. It may only be starting anew, and then it is back in a moment.
  if (!since(f, "scope_node", WAKE_S)) return { title: "The telescope doesn't answer", help: "Give it a few seconds." };
  const { title, help } = sayComputer(f, r);
  return { title: title!, help: help! };
}
/** What the console says where the mount, a camera or the telescope's computer was asked for something and didn't answer. */
const UNHEARD =
  /not connected|^no mount|lost link|link was lost|did not answer|doesn't answer|(not|stopped) answering/i;
/**
 * The same in one line, for an order that came to nothing. It may stand there for a while after the telescope is back.
 * What came to nothing for any other `reason` than that something didn't answer is not explained by it.
 */
export function unheard(f: Facts, reason?: string): string | null {
  const all = reason == null || UNHEARD.test(reason) ? silence(f) : null;
  return all && `${all.title}. ${since(f, "scope_node", WAKE_S) ? all.help : "Try again in a few seconds."}`;
}
/** For so many seconds now, and not only while it wakes up or has its cable moved. Either clock may be put right meanwhile. */
const since = (f: Facts, key: string, s: number) => Math.abs(f.now - (f.missed?.[key] ?? 0)) >= s;

/** It had answered: of a part that never did the console speaks otherwise. */
const HAD: Record<string, RegExp> = {
  mount: /^Not answering/,
  imaging_camera: /^Not answering/,
  finder_camera: /^No frame for/,
};
/** It had answered, and has not for a while. */
export const gone = (f: Facts, key: string) =>
  !homeless(f) && down(f, key) && (HAD[key]?.test(row(f, key)!.words) ?? true) && since(f, key, GONE_S);

/** One of them has been silent for so short a time that nobody can tell yet whether it is gone. */
export const unsure = (f: Facts) => Object.values(f.missed ?? {}).some((since) => f.now - since <= GONE_S);

/** The way on for a night without its motors. */
export const byHandTonight = (f: Facts, after = WITHOUT_S): Act[] =>
  !silent(f) && !pushOnly(f) && down(f, "mount") && since(f, "mount", after)
    ? [{ deed: "mount.byhand", label: "Push it by hand tonight" }]
    : [];

// ---------------------------------------------------------------- the camera's temperature

/** What the camera's temperature was a minute or two ago, as far as this phone has seen, and what it was since. */
export interface Drift {
  then: [temp: number, at: number];
  last: [temp: number, at: number];
}
export function drifting(before: Drift | null | undefined, v: ImagingView, now: number): Drift | null {
  const temp = v.status?.temp_c;
  if (temp == null) return null;
  if (before == null || now < before.last[1]) return { then: [temp, now], last: [temp, now] };
  return now - before.last[1] < 60 ? before : { then: before.last, last: [temp, now] };
}

interface Cold {
  now: number;
  to: number;
  /** `warm` and `stuck` are faults. `limit` is a warm night: it is as cold as it gets, and stays there. */
  how: "going" | "cold" | "limit" | "warm" | "stuck";
}
/** How the camera is getting on with the cold it is to be kept at. The console says so once it has got no nearer for minutes. */
export function chilliness(f: Facts): Cold | null {
  const { status, settings } = f.imaging ?? {};
  const now = status?.temp_c;
  const to = status?.set_temp_c ?? settings?.set_temp_c;
  if (now == null || to == null || !settings?.cooler_on) return null;
  const says = row(f, "imaging_camera");
  if (says?.state !== "look" || !says.words.includes("not holding"))
    return { now, to, how: now > to + 1 ? "going" : "cold" };
  // Without its power it goes to the temperature of the air: far off, or still on its way there.
  const warming = f.drift != null && now - f.drift.then[0] > 0.5;
  return { now, to, how: now < to ? "stuck" : now > to + 10 || warming ? "warm" : "limit" };
}

/** The cooler was seen on then, and kept the camera at this. */
export interface Cooled {
  at: number;
  to: number;
}
/** The console switches the cooler off when a list ends, and says so within so many seconds. */
const ENDS_S = 120;
/** The list has just switched it off, or still means to: with the camera away at its end that comes later. */
function byList(p: PlanView | null | undefined, now: number): boolean {
  const off = [p?.ended, ...(p?.alerts ?? []).filter((a) => a.kind === "cooler_off")];
  return planActive(p) || p?.ended?.cooler_due === true || off.some((e) => now - (e?.at ?? 0) < ENDS_S);
}
/** One more answer about the camera, after what was known until then. */
export function keptCold(f: Facts, { settings: s }: ImagingView): Cooled | null {
  const [before, now] = [f.cooled, f.now];
  if (!s?.cooler_on || s.set_temp_c == null) {
    const listed = byList(f.plan, now) || byList(f.alone, now);
    // Anywhere else it was somebody's hand, on another device or in the chat, and stays off.
    const byHand = s?.cooler_on === false && f.imaging?.settings?.cooler_on === true && !listed;
    return byHand ? null : (before ?? null);
  }
  return before?.to === s.set_temp_c && now - before.at < 600 ? before : { at: now, to: s.set_temp_c };
}
/** A night is no longer than this, and what was wanted before it says nothing about it. */
const TONIGHT_S = 12 * 3600;
/**
 * What the camera is to be cooled to again. A push, a Stop and giving up switch its cooler off without a word, and
 * neither a photograph nor a list that goes on switches it on. Null where it is on, or was not on tonight.
 */
export const toCool = (f: Facts): number | null =>
  warm(f) && f.cooled != null && f.now - f.cooled.at < TONIGHT_S ? f.cooled.to : null;

/** It has been switched on again for a photograph, and that begins all the same. */
export function coolingAgain(f: Facts): string | undefined {
  const cold = f.again != null && f.now - f.again < 3600 ? chilliness(f) : null;
  return cold?.how === "going" ? `Cooling again: ${celsius(cold.now)}, going to ${celsius(cold.to)}.` : undefined;
}

/** The camera has a cooler and it is off. */
export const warm = (f: Facts) =>
  camera(f) && f.imaging?.camera?.cooler === true && f.imaging.settings?.cooler_on === false;
/** The temperature it was last kept at, or the usual one. */
export const chill = (f: Facts) => whole(f.imaging?.settings?.set_temp_c ?? -10);

/** The mount and the camera's cooler hang on the same 12 V: where both are gone there is one cause, and not two. */
export const unpowered = (f: Facts) => camera(f) && down(f, "mount") && chilliness(f)?.how === "warm";

// ---------------------------------------------------------------- what is set by hand

/** The finder camera sets itself. What somebody has set instead stays for weeks, and spoils other nights. */
export function byHand(f: Facts): { setting: string; words: string }[] {
  const { exposure_ms = "auto", gain = "auto", sigma = 8 } = f.session?.camera_settings ?? {};
  return [
    ...(exposure_ms !== "auto" ? [{ setting: "finder_camera.exposure_ms", words: `exposure ${exposure_ms} ms` }] : []),
    ...(gain !== "auto" ? [{ setting: "finder_camera.gain", words: `gain ${gain}` }] : []),
    ...(sigma !== 8 ? [{ setting: "finder_camera.sigma", words: `threshold ${sigma}` }] : []),
  ];
}

// ---------------------------------------------------------------- the computer's own state

/** What the camera takes for a photo besides the time it is open, in seconds. */
const BESIDES_S = 2;
/** For how much longer it can photograph before its disk is full, in seconds, at the length the camera is set to. */
export function room(f: Facts): number | null {
  const [words, each] = [row(f, "storage")?.words, f.imaging?.settings?.exposure_ms];
  if (!camera(f) || words == null || each == null) return null;
  const photos = /(\d+) frames?\b/.exec(words)?.[1] ?? (words.includes("no room") ? "0" : null);
  return photos != null ? Number(photos) * (each / 1000 + BESIDES_S) : null;
}
/** Nobody counts the minutes of what lasts for hours, and there is never less than it says. */
export const roughly = (seconds: number) => (seconds >= 3 * 3600 ? `${Math.floor(seconds / 3600)} h` : span(seconds));

/** What the telescope's computer runs on, where it can tell. */
export function runsOn(f: Facts): { mains: boolean; left: number | null } | null {
  const words = row(f, "power_source")?.words;
  if (words == null) return null;
  const left = /(\d+) ?%/.exec(words)?.[1];
  return { mains: words.startsWith("On mains"), left: left != null ? Number(left) : null };
}
/** A battery with no more than this left, in percent, will not last. */
export const LOW = 20;
/** It gets too little power now, not at some time since it was switched on. */
const starved = (f: Facts) => /^low voltage\b.* now\b/i.test(row(f, "power")?.words ?? "");

// ---------------------------------------------------------------- the rows

/** What the motors follow, or null while they follow nothing. */
export function follows(f: Facts): string | null {
  const name = calledHere(f, held(f)) || SPOT;
  // What has no name is only the sky as it goes round.
  return !holding(f) ? null : name === SPOT ? "the sky" : name;
}
/** What the motors are at: going somewhere, following something, or null for neither. */
function motors(f: Facts): string | null {
  if (moving(f))
    return swings(f) ? "Swinging across the sky" : `Moving to ${called(f, f.session?.target) || "the target"}`;
  const target = follows(f);
  return target != null ? `Following ${target}` : f.session?.mount?.moving ? "Moving" : null;
}

const HANDS = {
  computer: "Is it switched on? It keeps trying.",
  // The same whether it had ever answered or not: the power was the cause each time, so it is asked first.
  mount: "Is its 12 V on? Then check the USB cable. It keeps trying by itself.",
  finder: "Check its cable.",
  // Whether a cable came off, or it was switched on after the computer and is not looked for any more, nobody can tell.
  camera: "Check its cable. If it stays away, start the telescope's computer again.",
  newCamera: "Give it its power first, then start the telescope's computer again.",
  // The heaters' box has taken the computer's USB with it.
  vanished: "Restart the telescope's computer.",
};

type Said = Omit<Gear, "key" | "part">;
/** What is said of each row, or null where there is nothing to say. */
const ROWS: Record<string, [Part, (f: Facts, r: Row) => Said | null]> = {
  scope_node: ["computer", sayComputer],
  mount: ["mount", sayMount],
  // The cameras' own program: without it both of them are missing, and no cable will bring them back.
  indi: [
    "computer",
    (_, r) =>
      r.state !== "down"
        ? null
        : {
            name: "Camera software",
            state: "down",
            words: "Not running",
            brief: "No camera software",
            title: "The camera software isn't running",
            help: "Switch the telescope's computer off and on again.",
          },
  ],
  finder_camera: ["finder", sayFinder],
  imaging_camera: ["camera", (f, r) => (camera(f) ? sayCamera(f, r) : null)],
  star_database: ["finder", sayStars],
  imaging_solver: [
    "computer",
    (f, r) =>
      r.state === "up" || !camera(f)
        ? null
        : {
            name: "Picture solver",
            state: r.state,
            words: "Missing",
            title: "The picture solver is missing",
            help: "Without it no photo can be matched with the stars, and no target is centred.",
            brief: "No picture solver",
          },
  ],
  storage: ["computer", sayDisk],
  clock: ["computer", (_, r) => sayClock(r)],
  power: [
    "computer",
    (f) =>
      starved(f)
        ? {
            name: "Power",
            state: "look",
            words: "Too little",
            brief: "Too little power",
            help: "Try another plug or cable.",
          }
        : null,
  ],
};
/** The rows that are a part themselves. The others are inside of one. */
const DOORS = new Set(["scope_node", "mount", "finder_camera", "imaging_camera"]);

function sayComputer(f: Facts, r: Row): Said {
  const name = "Telescope computer";
  if (homeless(f)) return { name, state: "down", words: "No address yet" };
  if (blind(f))
    return {
      name,
      state: "down",
      words: "No finder camera",
      title: "Can't find the finder camera",
      help: HANDS.camera,
    };
  if (r.state === "down")
    return {
      name,
      state: "down",
      words: "Not answering",
      title: "Can't reach the telescope's computer",
      help: HANDS.computer,
    };
  const { mains, left } = runsOn(f) ?? { mains: true, left: null };
  if (mains) return { name, state: "up", words: "Ready" };
  return left == null
    ? { name, state: "up", words: "On battery" }
    : { name, state: left <= LOW ? "look" : "up", words: `On battery, ${left}%` };
}

function sayMount(f: Facts, r: Row): Said {
  const name = "Mount";
  if (pushOnly(f)) return { name, state: "ahead", words: "No motors tonight" };
  if (r.state === "down")
    return HAD["mount"]!.test(r.words)
      ? { name, state: "down", words: "Not answering", title: "Mount not answering", help: HANDS.mount }
      : { name, state: "down", words: "Not found", title: "No mount answers", help: HANDS.mount };
  if (r.words.includes("sync again")) return { name, state: "look", words: "Finding itself again" };
  return { name, state: "up", words: motors(f) ?? "Ready" };
}

function sayFinder(f: Facts, r: Row): Said {
  const name = "Finder camera";
  if (r.state === "down")
    return { name, state: "down", words: "No pictures", title: "No pictures from the finder", help: HANDS.finder };
  if (byHand(f).length > 0) return { name, state: "look", words: "Set by hand" };
  if (recording(f)) return { name, state: "up", words: "Recording" };
  const stars = f.session?.node?.stars;
  return { name, state: "up", words: stars != null ? count(stars, "star") : "Live" };
}

function sayCamera(f: Facts, r: Row): Said {
  const name = "Camera";
  // One that is switched on after the computer is not looked for any more.
  if (r.state === "down" && r.words === "")
    return { name, state: "down", words: "Not found", title: "Camera not found", help: HANDS.newCamera };
  if (r.state === "down")
    return { name, state: "down", words: "Not answering", title: "Camera not answering", help: HANDS.camera };
  const cold = chilliness(f);
  if (cold == null) {
    const now = f.imaging?.status?.temp_c;
    const words = now == null ? "Ready" : `${celsius(now)}${warm(f) ? ", not cooled" : ""}`;
    const act: Act = { deed: "camera.cool", label: `Cool to ${chill(f)} °C` };
    return { name, state: "up", words, ...(warm(f) && !engaged(f) && { act }) };
  }
  const { now, to, how } = cold;
  if (how === "warm") return { name, state: "look", words: `Not cold: ${celsius(now)}` };
  if (how === "stuck") return { name, state: "look", words: `Stuck at ${celsius(now)}` };
  return { name, state: "up", words: how === "going" ? `${celsius(now)}, going to ${whole(to)}` : celsius(now) };
}

function sayStars(f: Facts, r: Row): Said | null {
  const name = "Stars";
  // No picture, no stars: the finder camera's own line says what to do.
  if (r.state === "up" || down(f, "finder_camera")) return null;
  if (/outside the range/.test(r.words)) return { name, state: "look", words: "The wrong list for this lens" };
  const dark = f.session?.field?.unsolved_s ?? 0;
  if (lost(f)) return { name, state: r.state, words: `No match${dark > 0 ? ` for ${span(dark)}` : ""}` };
  return located(f) ? null : { name, state: "waiting", words: "Looking for a match" };
}

function sayDisk(f: Facts, r: Row): Said | null {
  const name = "Disk";
  if (r.state === "down")
    return {
      name,
      state: "down",
      words: "Full",
      brief: "Its disk is full",
      title: "The disk is full",
      help: "There's no room for another photo. Clear some space on the telescope's computer.",
    };
  const left = room(f);
  if (left == null || left >= 3600) return null;
  const words = `Room for ${span(left)}`;
  return { name, state: "look", words, brief: words };
}

/** Away from the internet nothing keeps it right, and a few seconds harm nobody. Minutes put the sky elsewhere. */
function sayClock(r: Row): Said | null {
  // "Not synced · 30 min behind this device"
  const [, off] = /· (\d+ (?:min|h) .+)$/.exec(r.words) ?? [];
  if (r.state === "up" || off == null) return null;
  return {
    name: "Clock",
    state: "look",
    words: sentence(off.replace("device", "phone")).slice(0, -1),
    brief: "Its clock is wrong",
  };
}

/** The parts that matter tonight, in the order they wake. What only matters when something is wrong with it stays hidden. */
export function gear(f: Facts): Gear[] {
  const out: Gear[] = [];
  for (const [key, [part, say]] of Object.entries(ROWS)) {
    const nowhere = key === "scope_node" && homeless(f) ? { key, state: "down" as const, words: "" } : undefined;
    const r = row(f, key) ?? nowhere;
    const said = r != null ? say(f, r) : null;
    if (said == null) continue;
    // Without the telescope's computer nobody can tell how they are, and that is no fault of theirs.
    if (silent(f) && part !== "computer") {
      if (DOORS.has(key)) out.push({ key, part, name: said.name, state: "ahead", words: "" });
    } else if (said.state === "down" && !homeless(f) && !since(f, key, WAKE_S))
      out.push({ key, part, name: said.name, state: "waiting", words: "Waiting for it" });
    else if (said.state === "down" && part !== "computer" && DOORS.has(key) && dewVanished(f))
      out.push({ key, part, ...said, help: HANDS.vanished });
    else out.push({ key, part, ...said });
  }
  return out;
}

/** What needs a look about the telescope's computer, besides whether it answers. */
export const inside = (f: Facts) => gear(f).filter((g) => g.part === "computer" && !DOORS.has(g.key));

const WORSE: Gear["state"][] = ["up", "ahead", "waiting", "look", "down"];
/** The parts that have a page, and each speaks for what is inside it. */
export function doors(f: Facts): Gear[] {
  const own = gear(f)
    .filter((g) => DOORS.has(g.key))
    .map((door) => {
      const within = door.part === "computer" ? inside(f) : [];
      const worst = within.reduce((a, b) => (WORSE.indexOf(b.state) > WORSE.indexOf(a.state) ? b : a), door);
      return worst === door ? door : { ...door, state: worst.state, words: worst.brief ?? worst.words };
    });
  const dew = dewDoor(f);
  return dew != null ? [...own, dew] : own;
}

/** What to do with one's hands about a part that does not answer, wherever that is in the way of something. */
export const helpWith = (f: Facts, key: "mount" | "imaging_camera"): string =>
  gear(f).find((g) => g.key === key)?.help ?? (key === "mount" ? HANDS.mount : HANDS.camera);

/**
 * Everything the night's kind needs is there. The console counts a sky it cannot match among the
 * equipment, but that is dusk, a tree or a cloud: nothing to fix, and no reason to lose one's place.
 */
export const gearUp = (f: Facts) => {
  const s = step(f, "equipment");
  if (s?.state === "done") return true;
  return s?.missing != null && s.missing.length > 0 && s.missing.every((key) => key === "star_database");
};

// ---------------------------------------------------------------- what stands at the head of each part's page

const NOBODY = "Nobody can tell while the telescope's computer doesn't answer.";
const NOT_YET = "Nobody can tell before the finder camera is found.";
const ONE_CAUSE =
  "The mount doesn't answer and the camera isn't cold. Both hang on the same 12 V. Is the power station on?";

/** How high the Sun stands, and whether it is on its way up. Unknown without a place. */
export function sunlight(f: Facts): { alt: number; rising: boolean } | null {
  const site = f.session?.site;
  if (site == null) return null;
  const { ra, dec } = sun(f.now);
  const { alt, az } = altAz(ra, dec, { lat: site.lat_deg, lon: site.lon_deg }, f.now);
  return { alt, rising: az < 180 };
}
/** From here on the finder camera has nothing but the sky to keep it from its stars. */
export const DARK_DEG = -12;

/**
 * Which night the place is from, while that isn't tonight. The console speaks of it once the Sun has been highest since
 * it was saved, and nothing here can tell whether somebody has driven elsewhere in the meantime. Of a place that was
 * saved long ago it doesn't know when that was.
 */
export function placedAs(f: Facts): string | null {
  const kept = step(f, "equipment")?.kept;
  if (kept?.what !== "site") return null;
  if (kept.from == null) return "As on an earlier night";
  const saved = new Date(kept.from * 1000);
  // Saved in the morning it was for the night to come, not for the one that had just ended.
  const morning = saved.getHours() >= 6 && saved.getHours() < 12;
  const night = morning ? kept.from + 6 * 3600 : kept.from;
  if (!sameNight(night, f.now)) return night > f.now ? null : `As ${onNight(night, f.now)}`;
  if (!morning) return null;
  return saved.toDateString() === new Date(f.now * 1000).toDateString() ? "As this morning" : "As yesterday morning";
}

/** How long ago the finder camera last matched its stars, in seconds, or null while it has not yet. */
export function unmatched(f: Facts): number | null {
  const { time, pointing } = f.session ?? {};
  return time != null && pointing != null ? Math.max(0, time - pointing.time) : null;
}
/** For how long it has found none although nothing but the sky was in the way. */
export const starless = (f: Facts): number =>
  Math.min(unmatched(f) ?? 0, f.clearSince != null ? Math.max(0, f.now - f.clearSince) : Infinity);
/** For how long that may be a leaf, a gust or a passing cloud. */
export const NO_STARS_S = 180;

const LINES: Record<Part, (f: Facts) => string> = {
  computer(f) {
    if (homeless(f)) return "It has to be told where that is.";
    if (blind(f)) return `It is on, but can't find the finder camera. ${HANDS.camera}`;
    if (down(f, "scope_node")) return `It doesn't answer. ${HANDS.computer}`;
    if (starved(f)) return "It gets too little power. Try another plug or cable.";
    const [on, left] = [runsOn(f), room(f)];
    const battery = on?.left != null ? `On battery, ${on.left}%.` : "On battery.";
    const power = on == null ? null : on.mains ? "On mains power." : battery;
    const disk = left != null && left > 0 ? `Room for ${roughly(left)} of photos.` : null;
    return join(power, disk) || "It is up and running.";
  },
  mount(f) {
    if (unpowered(f)) return ONE_CAUSE;
    const { state, words, help } = gear(f).find((g) => g.key === "mount") ?? {};
    if (state === "ahead") return "No motors tonight. It is pushed by hand.";
    if (state === "down") return `${words === "Not found" ? "No mount answers." : "It doesn't answer."} ${help}`;
    if (state === "waiting") return "Waiting for it.";
    if (state === "look") return "It lost its power for a moment. It is finding itself again.";
    return `${motors(f) ?? "Standing still"}.`;
  },
  finder(f) {
    const it = row(f, "finder_camera");
    const help = gear(f).find((g) => g.key === "finder_camera")?.help ?? HANDS.finder;
    if (it?.state === "down") return `No pictures. ${help}`;
    if (it?.words.includes("outside its range")) return "It is set by hand to what this camera can't do.";
    if (/outside the range/.test(row(f, "star_database")?.words ?? ""))
      return "Its list of stars is for another lens, so few of them match.";
    const [stars, ago] = [f.session?.node?.stars, unmatched(f)];
    if ((ago ?? Infinity) >= NO_STARS_S && (sunlight(f)?.alt ?? -90) > DARK_DEG)
      return "The sky is too bright for stars.";
    if (starless(f) >= NO_STARS_S) return `No stars for ${span(starless(f))}. A cloud, or dew on its lens?`;
    if (strangers(f) != null) return `${strangers(f)}, and none match. Its list of stars may be for another lens.`;
    const seen = stars != null ? count(stars, "star") : "Live";
    const when = ago == null ? "not matched yet" : ago < 5 ? "matched just now" : `matched ${span(ago)} ago`;
    return `${seen}, ${when}.`;
  },
  camera(f) {
    const it = gear(f).find((g) => g.key === "imaging_camera");
    if (it?.state === "down") return `${it.words === "Not found" ? "Not found." : "It doesn't answer."} ${it.help}`;
    if (it?.state === "waiting") return "Waiting for it.";
    const { now, to, how } = chilliness(f) ?? { now: 0, to: 0, how: null };
    if (how === "warm") return unpowered(f) ? ONE_CAUSE : `${celsius(now)}, not ${whole(to)}. Is its 12 V plug in?`;
    if (how === "stuck") return `Stuck at ${celsius(now)}. Unplug both its cables, then plug them in again.`;
    if (how === "limit") return `At full power it gets no colder than ${celsius(now)}.`;
    const tonight = f.imaging?.focus?.record?.tonight;
    const wide = tonight != null ? inPixels(f, tonight.value) : null;
    const since = tonight != null && `In focus since ${clock(tonight.at)}${wide != null ? `, ${px(wide)}` : ""}.`;
    // The best of tonight says nothing of now, once it was judged to be out or the focusing was given up.
    const out = tonight != null ? "Not in focus." : "Not focused tonight.";
    return join(it != null && `${it.words}.`, focused(f) ? since : out);
  },
  dew: dewLine,
};
/** How a part is, in one line, and what to do about it. */
export function lineOf(f: Facts, part: Part): string {
  if (part === "computer" || !silent(f)) return LINES[part](f);
  if (!blind(f)) return NOBODY;
  return part === "finder" ? `Not found. ${HANDS.finder}` : NOT_YET;
}

// ---------------------------------------------------------------- moving the base, and the chat's address

/** How long ago the finder may have matched its stars for it to do so again at once. */
const FRESH_S = 5;
/** The base may be taken for moved: nothing is followed, moves or is photographed, and the stars it will go by are in view. */
export function movable(f: Facts): boolean {
  const { mount, track, axis_move } = f.session ?? {};
  const rests = mount?.connected === true && !mount.moving && !moving(f) && axis_move?.state !== "moving";
  return rests && !engaged(f) && (track == null || track.state === "off") && (unmatched(f) ?? Infinity) <= FRESH_S;
}

/** What one swing across the sky would do, or has done tonight. */
export function leaning(f: Facts): string {
  const lean = f.session?.model?.base_tilt?.deg;
  if (step(f, "improve_goto")?.state !== "done") return "Swings across the sky, about a minute";
  return `Done tonight.${lean != null && lean >= 0.05 ? ` The base leans ${degrees(lean)}.` : ""}`;
}

/** What is said of focusing the finder camera, once that has come to an end that nobody made. */
export function focusFell(ended: { ended?: string; error?: string } | null): string | undefined {
  if (ended?.ended !== "failed") return undefined;
  const why = FELL.find(([reason]) => reason.test(ended.error ?? ""))?.[1] ?? "it got no pictures";
  return `It ended by itself: ${why}`;
}
const FELL: [reason: RegExp, words: string][] = [
  [/changed during the run/, "its exposure was changed"],
  [/not connected/, "the telescope stopped answering"],
  [/cannot send raw frames/, "the telescope's computer is too old a version for it"],
];

/** A mount that answers can be told to swing across the sky, though not away from what is being photographed. */
export const swinging = (f: Facts) =>
  f.session?.mount?.connected === true && step(f, "improve_goto") !== undefined && located(f) && !engaged(f);

/** Which program it is, for whoever asks for help. */
export const version = (f: Facts): string | null =>
  /\b((?:version|kit) \S+)/.exec(row(f, "console")?.words ?? "")?.[1] ?? null;

/** Where a chat finds the telescope: its address, or null while only one on the telescope's computer itself does. */
export function chatAt(
  said: { enabled?: boolean; local_only?: boolean; urls?: string[] } | null,
): string | null | undefined {
  if (said?.enabled !== true) return undefined;
  // The first of them is always the computer's own.
  return said.local_only ? null : (said.urls?.find((u) => !/\/\/(localhost|127\.|\[::1\])/.test(u)) ?? null);
}

const PORT = "50051";
/** An address as it is shown: nobody has to know of the usual port. */
export const plainly = (address: string | null | undefined) => address?.replace(`:${PORT}`, "") ?? "";
/** An address as somebody types it, made into what the console takes: a name or a number, and the usual port. */
export function address(typed: string): string | null {
  const plain = typed
    .trim()
    .replace(/^[a-z]+:\/\//i, "")
    .replace(/\/.*$/, "");
  const [, host, port = PORT] = /^(\[[0-9a-f:]+\]|[^\s:/@]+)(?::(\d{1,5}))?$/i.exec(plain) ?? [];
  return host == null || Number(port) < 1 || Number(port) > 65535 ? null : `${host}:${port}`;
}
