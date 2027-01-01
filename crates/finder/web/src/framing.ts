// From a finger on a photo to a place in the sky, and what such a place is called. A photo that was matched tells where
// each of its pixels points. So the place that was dragged to the middle comes from that photo alone, and is right
// however old it is and however the camera sat in another one. The console takes such a place as a target of its own,
// by what it lies beside: "M42 6.2' W 2.1' N". To whoever has framed it that is still M42. Pure, like the guide.
import type { Target } from "./api";
import { sameNight } from "./words";

/** A place in the sky, in degrees. */
export interface Spot {
  ra_deg: number;
  dec_deg: number;
}

/** What the match of a photo says: where its middle points, and how far east and north a pixel takes one, in degrees. */
export interface Match extends Spot {
  /** Of one pixel to the right and of one pixel down: [[east, east], [north, north]]. */
  cd_deg: number[][];
}

const RAD = Math.PI / 180;

/** The place that lies `x` east and `y` north of another, on the plane that touches the sky there. */
function beside({ ra_deg, dec_deg }: Spot, x: number, y: number): Spot {
  const dec = dec_deg * RAD;
  const d = Math.cos(dec) - y * Math.sin(dec);
  const ra = ra_deg + Math.atan2(x, d) / RAD;
  return {
    ra_deg: ((ra % 360) + 360) % 360,
    dec_deg: Math.atan2(Math.sin(dec) + y * Math.cos(dec), Math.hypot(x, d)) / RAD,
  };
}

/** The other way round: how far east and north of one place another lies, on that same plane. */
function between(from: Spot, to: Spot): [x: number, y: number] {
  const [a, b, turn] = [from.dec_deg * RAD, to.dec_deg * RAD, (to.ra_deg - from.ra_deg) * RAD];
  const q = Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(turn);
  // A quarter of the sky away or more there is no such plane.
  if (q <= 0) return [Infinity, Infinity];
  return [
    (Math.cos(b) * Math.sin(turn)) / q,
    (Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(turn)) / q,
  ];
}

/** How a photo lies on the screen. */
export interface Lie {
  /** How many pixels of the screen one of its own takes: of the photo itself, not of the smaller one that is shown. */
  scale: number;
  /** Turned a quarter, as on a phone: to the right, unless `over` says otherwise. */
  turned: boolean;
  /** Turned round from there, so that it lies a quarter to the left. */
  over?: boolean;
}

/** So far to the right and down. */
export type Way = readonly [right: number, down: number];

/** A way across the screen as the photo that lies there has it: to its own right and down, in its own pixels. */
export const onPhoto = ([right, down]: Way, { scale, turned, over }: Lie): Way => {
  if (!turned) return [right / scale, down / scale];
  return over ? [-down / scale, right / scale] : [down / scale, -right / scale];
};

/** And a way across the photo as it is seen on the screen. */
export const onScreen = ([right, down]: Way, { scale, turned, over }: Lie): Way => {
  if (!turned) return [right * scale, down * scale];
  return over ? [down * scale, -right * scale] : [-down * scale, right * scale];
};

/**
 * Where the middle of the photo points once it was dragged so far to its own right and down. The picture goes with the
 * finger, so what comes to the middle lay on the other side of it.
 */
export function dragged(match: Match, [right, down]: Way): Spot {
  const [east, north] = match.cd_deg as [[number, number], [number, number]];
  return beside(match, -(east[0] * right + east[1] * down) * RAD, -(north[0] * right + north[1] * down) * RAD);
}

/** How far to its own right and down the photo has to be dragged for a place to come to its middle. */
export function toMiddle(match: Match, place: Spot): Way {
  const [x, y] = between(match, place).map((v) => v / RAD) as [number, number];
  const [[a, b], [c, d]] = match.cd_deg as [[number, number], [number, number]];
  const det = a * d - b * c;
  return [-(d * x - b * y) / det, -(a * y - c * x) / det];
}

// ---------------------------------------------------------------- what it is called

/** The console counts how far beside a target a place is in tenths of an arcminute, and up to ten degrees of them. */
const [TENTHS, MOST_TENTHS] = [600, 6000];
const tenths = (x: number) => Math.round((Math.atan(x) / RAD) * TENTHS);

/**
 * The console's name for a place, counted from a target of its catalogue: "M42 6.2' W 2.1' N". So close that nothing
 * is left of it, it is the target itself. None where the console has none, too far away.
 */
export function named(of: string, from: Spot, to: Spot): string | null {
  const [east, north] = between(from, to).map(tenths) as [number, number];
  if (!(Math.max(Math.abs(east), Math.abs(north)) <= MOST_TENTHS)) return null;
  const part = (n: number, plus: string, minus: string) =>
    n === 0 ? "" : ` ${Math.abs(n) / 10}' ${n > 0 ? plus : minus}`;
  return `${of}${part(east, "E", "W")}${part(north, "N", "S")}`;
}

const two = (n: number) => String(n).padStart(2, "0");

/** The console's name for a place that is beside nothing it knows: "05h34m36.0s -05d18m28s". */
export function writtenOut({ ra_deg, dec_deg }: Spot): string {
  // Tenths of a second of time go once round the sky, and whole seconds of arc.
  const ra = Math.round(ra_deg * 2400) % 864_000;
  const dec = Math.round(Math.abs(dec_deg) * 3600);
  const time = `${two(Math.floor(ra / 36_000))}h${two(Math.floor(ra / 600) % 60)}m${two(Math.floor(ra / 10) % 60)}.${ra % 10}s`;
  const sign = dec_deg < 0 && dec > 0 ? "-" : "+";
  return `${time} ${sign}${two(Math.floor(dec / 3600))}d${two(Math.floor(dec / 60) % 60)}m${two(dec % 60)}s`;
}

/** What the name of a place says of it. */
export interface Framed {
  /** The target it lies beside. None for a bare spot in the sky. */
  of: string | null;
  /** How far, in arcminutes: west and south are less than nothing. */
  east: number;
  north: number;
}

/** A place beside a target, and the same as the name of a folder has it, where every mark is a gap: "M42 6 2  W 2". */
const [BESIDE, GAPS] = [/^(.+?)((?: [\d.]+' [EWNS]){1,2})$/, /^(\D*\d.*?)((?: \d+(?: \d)? {2}[EWNS]){1,2})$/];
const PART = /(\d+(?:[. ]\d+)?)(?:'| ) ([EWNS])/g;
/** What a place is called that has no name of its own. */
export const SPOT = "this spot";
/** A bare spot: written out in either way, held wherever the telescope was let go, or no more than a spot. */
const BARE = /^(\d\dh\d\dm\d\d[. ]\ds +[+-]?\d\dd\d\dm\d\ds|here|this spot)$/;

/**
 * Which target a place belongs to, and how far off it is, from its name alone. None for a target itself. A mosaic's
 * panels have such names as well: whether it is one of those, only the list it is on can say.
 */
export function framed(name: string): Framed | null {
  if (BARE.test(name)) return { of: null, east: 0, north: 0 };
  const said = BESIDE.exec(name) ?? GAPS.exec(name);
  if (said == null) return null;
  const off = { E: 0, W: 0, N: 0, S: 0 };
  for (const [, minutes, way] of said[2]!.matchAll(PART))
    off[way as keyof typeof off] = Number(minutes!.replace(" ", "."));
  return { of: said[1]!, east: off.E - off.W, north: off.N - off.S };
}

/** The target that a place belongs to: whatever is kept or looked up by name goes by that. A bare spot has only its own. */
export const itself = (name: string): string => framed(name)?.of ?? name;

/** Whatever carries a target's name: the target itself, and a photograph's word for what it is of. */
export interface Named {
  id: string;
  messier?: string | null;
}

/** The name that the console has for a target, and takes for one: with how far beside it that is, where it is framed. */
export const exactly = (target: Named) => target.messier ?? target.id;

/** Where the target itself is that a framed place is counted from. None where the name alone doesn't tell. */
export function countedFrom({ east, north }: Framed, at: Spot): Spot | null {
  // With the pole nearer than the target there are two places that this one could be counted from, or none.
  if (Math.hypot(east, north) / 60 >= 90 - Math.abs(at.dec_deg)) return null;
  const [x, y] = [east, north].map((minutes) => Math.tan((minutes / 60) * RAD)) as [number, number];
  let from = at;
  // Going there from a first guess ends beside it, and by as much the guess was wrong.
  for (let i = 0; i < 20; i += 1) {
    const to = beside(from, x, y);
    const turn = ((at.ra_deg - to.ra_deg + 540) % 360) - 180;
    from = { ra_deg: (from.ra_deg + turn + 360) % 360, dec_deg: from.dec_deg + at.dec_deg - to.dec_deg };
  }
  const [e, n] = between(from, at).map(tenths) as [number, number];
  return Math.abs(e - east * 10) < 1 && Math.abs(n - north * 10) < 1 ? from : null;
}

/** Where the target itself is, also when it was framed. A bare spot belongs to none. */
export function homeOf(target: Target): Spot | null {
  const at = framed(exactly(target));
  return at == null ? target : at.of != null ? countedFrom(at, target) : null;
}

/**
 * What the console is to be sent to for a place that was dragged to the middle while it was at `target`. It counts from
 * the target itself, also when that was framed before. From a planet, which moves on, and from a bare spot it counts
 * nothing: that place is a bare spot too.
 */
export function placeFor(target: Target | null, to: Spot): string {
  const home = target == null || target.body != null ? null : homeOf(target);
  return (home != null ? named(itself(exactly(target!)), home, to) : null) ?? writtenOut(to);
}

// ---------------------------------------------------------------- kept until morning

/** How each target was framed, by its name, and when. */
export type Framings = Record<string, { as: string; at: number }>;

/** How a target was framed tonight, if it was: whatever leads to it goes there. Tomorrow it is in the middle again. */
export function asFramed(kept: Framings, target: string, now: number): string | null {
  const it = kept[target];
  return it != null && sameNight(it.at, now) ? it.as : null;
}

/** One more. What was framed on other nights is of no use any more. To have it in the middle again is a framing too. */
export function framing(kept: Framings, as: string, now: number): Framings {
  const tonight = Object.entries(kept).filter(([, { at }]) => sameNight(at, now));
  // A bare spot is no target that anything else could lead to.
  const of = framed(as) == null ? as : framed(as)!.of;
  return Object.fromEntries(of == null ? tonight : [...tonight, [of, { as, at: now }]]);
}
