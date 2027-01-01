// How the page says numbers: hours, sizes in the sky, directions. Pure, so every
// screen says the same thing the same way.

/** The page is in English wherever it is read. What a phone does decide is whether noon is 12 PM or 12:00. */
export const LOCALE = new Intl.DateTimeFormat([], { hour: "numeric" }).resolvedOptions().hour12 ? "en-US" : "en-GB";

// Made once: a phone takes its time over setting one of these up, and the list has a hundred rows.
const CLOCK = new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit" });

/** A time of day on this device's clock, as "10:48 PM", which is never broken across two lines. */
export const clock = (unix: number) => CLOCK.format(unix * 1000).replace(/\s/, "\u00a0");

/** A length of time in the largest two units that matter: "1 h 49 min", "11 min", "40 s". */
export function span(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  const minutes = Math.round(s / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Whole degrees from ten up, one decimal below: "41°", "2.6°". */
export function degrees(deg: number): string {
  const d = Math.abs(deg);
  return d >= 9.95 ? `${Math.round(d)}°` : `${d.toFixed(1)}°`;
}

/** A whole number with a real minus sign: "−10". */
export const whole = (n: number) => String(Math.round(n)).replace("-", "−");
/** A temperature: "−10 °C". */
export const celsius = (deg: number) => `${whole(deg)} °C`;

/** How long a photo is open, the way photographers write it: "1/2 s", "7.5 s". */
export function shutter(seconds: number): string {
  const part = Math.round(1 / seconds);
  if (seconds < 0.9 && Math.abs(part * seconds - 1) < 0.002) return `1/${part} s`;
  return `${Number(seconds.toFixed(seconds < 1 ? 3 : 2))} s`;
}

/** Numbers that keep their unit beside them, wherever the line breaks. */
export const tied = (text: string) => text.replace(/(\d) (?=(?:s|min|h|°C)\b)/g, "$1\u00a0");

/** A small distance in the sky, given in arcseconds: "8″", "10′", "2.6°". */
export function apart(arcsec: number): string {
  const a = Math.abs(arcsec);
  if (a < 99.5) return `${Math.round(a)}″`;
  if (a < 3570) return `${Math.round(a / 60)}′`;
  return degrees(a / 3600);
}

const POINTS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];

/** Degrees as people write them: 35.1, −95.5, 95,5° W. None when it is not a number, or past the limit. */
export function coordinate(text: string, limit: number): number | null {
  const said = /^\s*([+\-\u2212]?)\s*(\d+(?:[.,]\d+)?)\s*°?\s*([NSEW]?)\s*$/i.exec(text);
  if (said == null) return null;
  const size = Number(said[2]!.replace(",", "."));
  const minus = said[1] === "-" || said[1] === "\u2212" || /[SW]/i.test(said[3]!);
  return size > limit ? null : minus ? -size : size;
}

/**
 * A number as somebody types it, with a comma or a point, as a part of one, and with its unit or without: "12,5",
 * "1/2", "45 min", "−10".
 */
export function figure(text: string): number | null {
  const said = /^\s*([-\u2212]?)\s*(\d+(?:[.,]\d*)?|[.,]\d+)(?:\s*\/\s*(\d+))?\s*(?:°|[a-z]*)/i.exec(text);
  if (said == null) return null;
  const size = Number(said[2]!.replace(",", ".")) / Number(said[3] ?? 1);
  return !Number.isFinite(size) ? null : said[1] === "" ? size : -size;
}

/**
 * An hour as somebody types it, mostly on a pad that has only digits and a point, and the next one like it to come:
 * "1105", "11:05" and "11.05" are five past eleven, "150" is ten to two and "2" is two o'clock. Up to twelve that can be
 * by day or by night, unless "am" or "pm" is said with it.
 */
export function hour(text: string, now: number): number | null {
  const said = /^(\d{1,2}?)(?:[:.,](\d{0,2})|(\d\d))?(?:([ap])\.?m?\.?)?$/i.exec(text.replace(/\s/g, ""));
  if (said == null) return null;
  // In the middle of typing 11:05 it is 11:0 for a moment.
  const [h, m, half] = [Number(said[1]), Number((said[2] ?? said[3] ?? "").padEnd(2, "0")), said[4]?.toLowerCase()];
  const twelve = h >= 1 && h <= 12;
  if (h > 24 || m > 59 || (half != null && !twelve)) return null;
  const hours = !twelve ? [h % 24] : [h % 12, (h % 12) + 12].filter((at) => half == null || (half === "p") === at > 11);
  const next = [0, 1].flatMap((days) =>
    hours.map((at) => {
      const day = new Date(now * 1000);
      day.setDate(day.getDate() + days);
      return day.setHours(at, m, 0, 0) / 1000;
    }),
  );
  return Math.min(...next.filter((at) => at > now));
}

/** A length of time as somebody types it, in minutes: "90", "90 min", "1 h 30", "1:30" and "1,5 h" are all the same. */
export function minutes(text: string): number | null {
  const said = /^\s*(\d+(?:[.,]\d+)?)\s*(?:h[a-z]*|:)\s*(\d{1,2})?\s*(?:m[a-z]*)?\s*$/i.exec(text);
  if (said == null) return figure(text);
  return Math.round(figure(said[1]!)! * 60) + Number(said[2] ?? 0);
}

/** Whether it says which side of the line it is on, by a sign or a letter: "74 W" and "−74" do, "74" does not. */
export const sided = (text: string) => /^\s*[+\-\u2212]|[NSEW]\s*$/i.test(text);

/** A saved place as people write one: "40.7 N", "74 W". */
export const written = (deg: number, [plus, minus]: "NS" | "EW", places: number) =>
  `${Number(Math.abs(deg).toFixed(places))} ${deg < 0 ? minus : plus}`;

/** The nearest of the eight compass points to an azimuth from north through east. */
export function compass(az: number): string {
  return POINTS[Math.round((((az % 360) + 360) % 360) / 45) % 8]!;
}

/** Which way to turn and tilt the tube, always in that order: "right 41°, down 3°". */
export function way(turnDeg: number, tiltDeg: number): string {
  const say = (deg: number, more: string, less: string) =>
    Math.abs(deg) >= 0.05 ? [`${deg >= 0 ? more : less} ${degrees(deg)}`] : [];
  return [...say(turnDeg, "right", "left"), ...say(tiltDeg, "up", "down")].join(", ");
}

/** The evening a moment belongs to: the small hours are still the night before. */
function evening(unix: number): Date {
  const day = new Date(unix * 1000);
  if (day.getHours() < 12) day.setDate(day.getDate() - 1);
  day.setHours(12, 0, 0, 0);
  return day;
}

/** Whether two moments belong to the same night. */
export const sameNight = (one: number, other: number) => evening(one).getTime() === evening(other).getTime();

const nightsAgo = (from: number, now: number) =>
  Math.round((evening(now).getTime() - evening(from).getTime()) / 86_400_000);

/** The night something was kept from, as a person would say it: "earlier tonight", "last night", "Saturday", "2 Dec". */
export function whenKept(from: number | null | undefined, now: number): string {
  if (from == null) return "an earlier night";
  const nights = nightsAgo(from, now);
  if (nights < 1) return "earlier tonight";
  if (nights === 1) return "last night";
  const how = nights < 7 ? { weekday: "long" as const } : { day: "numeric" as const, month: "short" as const };
  return evening(from).toLocaleDateString(LOCALE, how);
}

/** The night something happened in: "earlier tonight", "last night", "on Saturday", "on 12 November". */
export function onNight(at: number, now: number): string {
  const nights = nightsAgo(at, now);
  if (nights < 7) return nights < 2 ? whenKept(at, now) : `on ${whenKept(at, now)}`;
  // Without its year, a day of last winter would be taken for one of this.
  const year = nights > 300 ? { year: "numeric" as const } : {};
  return `on ${evening(at).toLocaleDateString(LOCALE, { day: "numeric", month: "long", ...year })}`;
}

/** That night as a heading: "Tonight", "Last night", "Saturday", "12 November". */
export const theNight = (at: number, now: number) => capital(onNight(at, now).replace(/^(on|earlier) /, ""));

/** A few sentences, of those that there are. */
export const join = (...said: (string | false | null | undefined)[]) => said.filter(Boolean).join(" ");

/** All of them, where there is more than one. */
export const every = (n: number, what: string) => (n === 2 ? `Both ${what}s` : `All ${n} ${what}s`);

/** A count and its noun: "1 photo", "100 photos". */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString(LOCALE)} ${n === 1 ? one : many}`;
}

/** What the console gives as the reason when a move comes to nothing, for somebody who has never read its code. */
const PLAINLY: [reason: RegExp, plain: string][] = [
  [
    /^(no frame solved after settling|solve did not yield an aim point)$/,
    "It can't see enough stars there. Cloud, dew or a tree, most likely.",
  ],
  // Right after it has turned back, for one: how much play its gears have it still has to learn.
  [
    /^frame \d+ solved but was not taken as a sync$/,
    "It saw the stars, but isn't sure of its aim yet. Another try usually gets there.",
  ],
  [/^failed after \d+ corrections$/, "It couldn't get any closer."],
  [/^mount did not answer$/, "The mount stopped answering."],
  [/^mount refused the slew$/, "The mount refused to move."],
  [/^(the )?mount (was )?power-cycled/, "The mount lost power and came back."],
  [/^the night has no sync yet$/, "It has to see the stars once before it can find its way."],
  [/^taken as a slip/, "The mount seems to have slipped on the way, so nothing came of it."],
  [/^tracking ended$/, "The telescope stopped following it."],
  [/^cannot make the recording folder/, "It can't be saved. Check that the disk has room."],
  [/^the imaging camera is not answering/, "The camera is silent. Check its USB cable and its 12 V."],
  [/the collimation check(?! (needs|is already))/, "The collimation check has the camera. End that first."],
  [/^the imaging camera is held by/, "Something else has the camera just now. Let that finish first."],
  [/^no path keeps clear of/, "That would twist its cable or pass too near the Sun. Turn it back round by hand first."],
  [
    /^that would turn the telescope more than once round its cable$/,
    "That would turn it more than once round its cable.",
  ],
  [/below the minimum altitude/, "That's lower than it goes. The limit is set with your place."],
  [/^the telescope is too near the zenith/, "That's too near straight up for a small step."],
  [
    /^cannot plan the high altitude path$/,
    "It can't find a way there, so near straight up. Try again in a few minutes.",
  ],
];

/** At the start of a sentence: "This spot is done". */
export const capital = (words: string) => words.slice(0, 1).toUpperCase() + words.slice(1);

/** That reason in this page's words, or none for one that the page has no words for. */
export const reason = (text: string) => PLAINLY.find(([said]) => said.test(text.trim()))?.[1];

/** A sentence from the server, in this page's words, made to start with a capital and end with a full stop. */
export function sentence(text: string): string {
  const plain = reason(text);
  if (plain != null) return plain;
  const t = text
    .trim()
    .replace(/\b(the|this) scope node\b/gi, "the telescope's computer")
    .replace(/\bscope node\b/g, "telescope computer");
  if (t === "") return t;
  const s = capital(t);
  return /[.!?]$/.test(s) ? s : `${s}.`;
}
