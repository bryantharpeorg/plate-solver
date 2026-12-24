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

/** A number as somebody types it, with a comma or a point, and with its unit or without: "12,5", "45 min", "−10". */
export function figure(text: string): number | null {
  const said = /^\s*([-\u2212]?)\s*(\d+(?:[.,]\d*)?|[.,]\d+)\s*(?:°|[a-z]*)/i.exec(text);
  return said == null ? null : Number(`${said[1] === "" ? "" : "-"}${said[2]!.replace(",", ".")}`);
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

/** The night something was kept from, as a person would say it: "earlier tonight", "last night", "Saturday", "2 Dec". */
export function whenKept(from: number | null | undefined, now: number): string {
  if (from == null) return "an earlier night";
  const day = evening(from);
  const nights = Math.round((evening(now).getTime() - day.getTime()) / 86_400_000);
  if (nights < 1) return "earlier tonight";
  if (nights === 1) return "last night";
  return day.toLocaleDateString(LOCALE, nights < 7 ? { weekday: "long" } : { day: "numeric", month: "short" });
}

/** A few sentences, of those that there are. */
export const join = (...said: (string | false | null | undefined)[]) => said.filter(Boolean).join(" ");

/** A count and its noun: "1 photo", "100 photos". */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString(LOCALE)} ${n === 1 ? one : many}`;
}

/** What the console gives as the reason when a move comes to nothing, for somebody who has never read its code. */
const PLAINLY: [reason: RegExp, plain: string][] = [
  [
    /^(no frame solved after settling|frame \d+ solved but was not taken as a sync|solve did not yield an aim point)$/,
    "It can't see enough stars there. Cloud, dew or a tree, most likely.",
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
  [/^the imaging camera is held by/, "Something else has the camera just now. Let that finish first."],
  [
    /^no path keeps clear of/,
    "There's no way there that keeps clear of the Sun and the horizon without twisting its cable.",
  ],
];

/** At the start of a sentence: "This spot is done". */
export const capital = (words: string) => (words === "" ? words : words[0]!.toUpperCase() + words.slice(1));

/** A sentence from the server, in this page's words, made to start with a capital and end with a full stop. */
export function sentence(text: string): string {
  const plain = PLAINLY.find(([reason]) => reason.test(text.trim()))?.[1];
  if (plain != null) return plain;
  const t = text
    .trim()
    .replace(/\b(the|this) scope node\b/gi, "the telescope's computer")
    .replace(/\bscope node\b/g, "telescope computer");
  if (t === "") return t;
  const s = capital(t);
  return /[.!?]$/.test(s) ? s : `${s}.`;
}
