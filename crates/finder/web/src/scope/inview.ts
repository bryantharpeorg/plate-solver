// What is in the finder camera's picture, where in it, and what of that is worth a name. The console says which sky
// lies in the middle of a picture and which way north is there. With that this phone finds its own sights in it, all
// of the console's own among them. Pure: degrees and pixels.
import type { LiveReport } from "../api";
import { NAMES, STARS } from "./sky/bright.data";
import type { Area } from "./sky/map";

const RAD = Math.PI / 180;

/** A picture that the console has matched with the sky. */
export interface Matched {
  /** What lies in its middle, in degrees. */
  ra: number;
  dec: number;
  /** Where north is in it, in degrees to the right of its top. */
  north: number;
  /** Arcseconds to one of its pixels, and how many of those it has. */
  scale: number;
  w: number;
  h: number;
}

export function matchedIn(live: LiveReport | null | undefined): Matched | null {
  const { pointing: p, width: w, height: h } = live?.report ?? {};
  if (p == null || w == null || h == null) return null;
  return { ra: p.ra_deg, dec: p.dec_deg, north: p.north_deg, scale: p.arcsec_per_px, w, h };
}

/**
 * Where a place in the sky is in that picture, in its pixels, whether they are on it or not. Null for what lies far
 * behind it. How the lens bends the picture is left out: that is a pixel or two in the corners.
 */
export function pixelOf(m: Matched, ra: number, dec: number): [number, number] | null {
  const away = (ra - m.ra) * RAD;
  const [sin, cos, sin0, cos0] = [dec, m.dec].flatMap((d) => [Math.sin(d * RAD), Math.cos(d * RAD)]) as [
    number,
    number,
    number,
    number,
  ];
  const ahead = sin * sin0 + cos * cos0 * Math.cos(away);
  if (ahead < 0.2) return null;
  const far = 3600 / RAD / m.scale / ahead;
  const [east, north] = [far * cos * Math.sin(away), far * (sin * cos0 - cos * sin0 * Math.cos(away))];
  const [s, c] = [Math.sin(m.north * RAD), Math.cos(m.north * RAD)];
  return [m.w / 2 + north * s - east * c, m.h / 2 - north * c - east * s];
}

/** How something lies in the picture, in its pixels, as the console says it of the target. */
export interface Lying {
  x: number;
  y: number;
  /** From its middle to its edge, the long way and across. */
  axes: [number, number];
  /** Which way its long side points, in degrees to the right of the picture's top. */
  angle: number;
}

/** `size` is in arcminutes, from edge to edge, and `pa` how far its long side is turned from north to east. */
export function lying(
  m: Matched,
  { ra, dec, size: [long, short], pa }: { ra: number; dec: number; size: [number, number]; pa: number | null },
): Lying | null {
  // North is another way in a corner of the picture than in its middle, and near the pole very much so.
  const [at, north] = [pixelOf(m, ra, dec), pixelOf(m, ra, dec + 0.01)];
  if (at == null || north == null) return null;
  const up = Math.atan2(north[0] - at[0], at[1] - north[1]) / RAD;
  return { x: at[0], y: at[1], axes: [(long * 30) / m.scale, (short * 30) / m.scale], angle: up - (pa ?? 0) };
}

/** The stars everybody can see, which are something to find one's way by. */
export const LANDMARKS = (() => {
  const packed = STARS.match(/\w{7}/g)!;
  return NAMES.flatMap(([star, , name]) => {
    const n = parseInt(packed[star]!, 36);
    // The brightest of the Pleiades stands for all of them, and has a name of its own.
    if ((n % 100) / 10 - 2 >= 3 || name === "Pleiades") return [];
    return [{ id: name, ra: Math.floor(n / 1e6) / 50, dec: (Math.floor(n / 100) % 1e4) / 50 - 90 }];
  });
})();

// ---------------------------------------------------------------- names beside their things

export interface Thing {
  id: string;
  x: number;
  y: number;
  /** How much it is worth a look, from 0 to 3. */
  look: number;
}

/** Which side of its mark a name stands on, the best one first, and which way across and down that is. */
const SIDES = {
  right: [1, 0],
  left: [-1, 0],
  below: [0, 1],
  above: [0, -1],
  "above right": [1, -1],
  "below right": [1, 1],
  "above left": [-1, -1],
  "below left": [-1, 1],
} as const;
type Side = keyof typeof SIDES;

export interface Named {
  id: string;
  /** Its mark. */
  x: number;
  y: number;
  side: Side;
  /** Where the letters of its name are. */
  words: Area;
}

/** From the middle of a mark to the letters beside it, how tall those are, and what a finger needs. */
const [GAP, TALL, FINGER] = [10, 18, 44];
/** What is this close to the target's own middle can't be told from it. */
const ONE = 14;
/** From the middle of the ring to the ends of the lines there. */
const CROSS = 20;
/** The sky drifts by less than this from one picture to the next. What is farther on has been moved there. */
const DRIFT = 40;

/** About as wide as a name is, where a letter is so tall. */
export const widthOf = (name: string, size: number) => name.length * size * 0.62;

const meet = (a: Area, b: Area) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const grown = (a: Area, by: number): Area => ({
  left: a.left - by,
  top: a.top - by,
  right: a.right + by,
  bottom: a.bottom + by,
});
const dot = (x: number, y: number, by: number): Area => grown({ left: x, right: x, top: y, bottom: y }, by);

function beside(x: number, y: number, wide: number, side: Side): Area {
  const [across, down] = SIDES[side];
  const left = across === 0 ? x - wide / 2 : across > 0 ? x + GAP : x - GAP - wide;
  const top = down === 0 ? y - TALL / 2 : down > 0 ? y + GAP - 2 : y - GAP + 2 - TALL;
  return { left, top, right: left + wide, bottom: top + TALL };
}

/** What a finger finds a name by: its letters and its mark, and never less than a fingertip. */
export function reach({ x, y, words }: Named): Area {
  const mark = dot(x, y, 8);
  const [left, right] = [Math.min(words.left, mark.left), Math.max(words.right, mark.right)];
  const [top, bottom] = [Math.min(words.top, mark.top), Math.max(words.bottom, mark.bottom)];
  const [w, h] = [right - left, bottom - top].map((size) => Math.max(0, FINGER - size) / 2) as [number, number];
  return { left: left - w, right: right + w, top: top - h, bottom: bottom + h };
}

/** The line round something in the window. */
export interface Outline {
  x: number;
  y: number;
  /** From its middle to its edge, the long way and across. */
  long: number;
  thin: number;
  /** Degrees to the right that its long side is turned, from lying flat. */
  lies: number;
}
interface Ring {
  x: number;
  y: number;
  r: number;
}
export const round = ({ x, y, r }: Ring): Outline => ({ x, y, long: r, thin: r, lies: 0 });

/** Whether that line runs through so much room. What lies wholly within it, or beside it, is clear of it. */
export function struck({ left, top, right, bottom }: Area, { x, y, long, thin, lies }: Outline): boolean {
  const [s, c] = [Math.sin(lies * RAD), Math.cos(lies * RAD)];
  const within = (px: number, py: number) => {
    const [dx, dy] = [px - x, py - y];
    return Math.hypot((dx * c + dy * s) / long, (dy * c - dx * s) / thin) < 1;
  };
  // Round the edge of it in short steps, or the end of a thin one slips in between.
  const steps = Array.from({ length: 9 }, (_, i) => i / 8);
  const edge = steps.flatMap((k) => {
    const [px, py] = [left + (right - left) * k, top + (bottom - top) * k];
    return [within(px, top), within(px, bottom), within(left, py), within(right, py)];
  });
  return edge.some((is) => is !== edge[0]);
}

/**
 * Where the target's own name stands: over it and the ring where those are together, else over the target alone. Under
 * them where there is no room over them, or where one of `lines` would run through the letters. With no room there
 * either, the title still says it.
 */
export function overIt(name: string, on: Outline, ring: Ring, lines: Outline[], room: Area): Area | null {
  // How far its outline reaches above its middle, lying as it does. The name of a very large one stays near that.
  const far = Math.hypot(on.long * Math.sin(on.lies * RAD), on.thin * Math.cos(on.lies * RAD));
  const together = Math.hypot(on.x - ring.x, on.y - ring.y) < ring.r + Math.min(on.long, ring.r / 2);
  const [high, low] = together ? [ring.y - ring.r, ring.y + ring.r] : [on.y, on.y];
  const middle = Math.min(room.right - 42, Math.max(room.left + 42, together ? ring.x : on.x));
  const half = name.length * 5;
  const places = [Math.min(room.bottom * 0.16, far), far]
    .flatMap((tall) => [Math.min(high, on.y - tall) - 26, Math.max(low, on.y + tall) + 8])
    .filter((top) => top + 3 >= room.top && top + 17 <= room.bottom)
    .map((top) => ({ left: middle - half, right: middle + half, top, bottom: top + 20 }));
  const all = [round(ring), on, ...lines];
  return places.find((at) => !all.some((line) => struck(at, line))) ?? places[0] ?? null;
}

/**
 * Where the name of what lies beyond the edge of the picture stands: on the way there, short of the arrow, and shorter
 * yet where a line would run through the letters. `way`: across and down, one long together. In the middle of the
 * letters.
 */
export function shortOf(
  [x, y]: [number, number],
  [across, down]: [number, number],
  wide: number,
  lines: Outline[],
): [number, number] {
  const at = (far: number): [number, number] => [x - across * (far + wide / 2), y - down * (far + TALL / 2)];
  const words = ([mx, my]: [number, number]): Area => beside(mx - wide / 2 - GAP, my, wide, "right");
  const all = Array.from({ length: 16 }, (_, i) => at(18 + 8 * i));
  return all.find((p) => !lines.some((line) => struck(words(p), line))) ?? all[0]!;
}

export const inside = (room: Area, { x, y }: { x: number; y: number }) =>
  x > room.left && x < room.right && y > room.top && y < room.bottom;

/**
 * Names for what is in the view, each beside its thing and clear of all the others. What has had one keeps it for as
 * long as it is there, on the same side while the sky only drifts by, and the best of the rest get what is left of so
 * many. One that would lie on another is left out, and with `clear` one that would lie on a line, too.
 */
export function named(
  things: Thing[],
  was: readonly Named[],
  most: number,
  {
    room,
    size,
    taken,
    ring,
    outlines = [],
    target,
    clear = false,
  }: {
    room: Area;
    size: number;
    taken: Area[];
    ring: Ring;
    outlines?: Outline[];
    target?: [number, number] | null;
    clear?: boolean;
  },
): Named[] {
  const had = (id: string) => was.find((n) => n.id === id);
  const kept = (t: Thing) => (had(t.id) != null ? 1 : 0);
  const out: Named[] = [];
  const lines = [round(ring), ...outlines];
  const cross = [
    { left: ring.x - CROSS, right: ring.x + CROSS, top: ring.y - 2, bottom: ring.y + 2 },
    { left: ring.x - 2, right: ring.x + 2, top: ring.y - CROSS, bottom: ring.y + CROSS },
  ];
  /** How many lines run through a name there. */
  const crossed = ({ words }: Named) =>
    lines.filter((line) => struck(words, line)).length + cross.filter((line) => meet(line, words)).length;
  const here = things.filter((t) => inside(room, t));
  for (const { id, x, y } of here.sort((a, b) => kept(b) - kept(a) || b.look - a.look)) {
    if (out.length === most) break;
    if (target != null && Math.hypot(target[0] - x, target[1] - y) < ONE) continue;
    const places = (Object.keys(SIDES) as Side[])
      .map((side): Named => ({ id, x, y, side, words: beside(x, y, widthOf(id, size), side) }))
      .filter(
        ({ words }) =>
          words.left >= room.left &&
          words.right <= room.right &&
          words.top >= room.top &&
          words.bottom <= room.bottom &&
          !taken.some((a) => meet(a, words) || meet(a, dot(x, y, 4))) &&
          !out.some((n) => meet(n.words, words) || meet(dot(n.x, n.y, 6), words) || meet(n.words, dot(x, y, 6))),
      )
      .sort((a, b) => crossed(a) - crossed(b));
    const last = had(id);
    const stays = last != null && Math.hypot(last.x - x, last.y - y) < DRIFT ? last.side : null;
    const at = places.find((p) => p.side === stays) ?? places.find((p) => !clear || crossed(p) === 0);
    if (at != null && !out.some((n) => meet(reach(n), reach(at)))) out.push(at);
  }
  return out;
}
