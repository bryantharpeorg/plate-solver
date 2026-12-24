// A target's real star field, drawn like a finder chart, for when there is no photograph of it
// yet. The stars come with the page, so this needs no internet, but in a file of their own that
// is only fetched when the first chart is wanted.
import { drawMoon } from "./face";
import type { Kind, Sight } from "./sights";

export interface StarField {
  /** From the middle of the square to its edge, in degrees. */
  half: number;
  /** -1 to 1 across the square, brightest first. North is up (y 1) and east is left (x -1). */
  stars: { x: number; y: number; mag: number }[];
}

/** The stars around a sight. Null for what has none: a planet, or something found by searching. */
export async function fieldOf(id: string): Promise<StarField | null> {
  const { FIELDS } = await import("./fields.data");
  const packed = FIELDS[id];
  return packed == null ? null : { half: packed[0], stars: unpack(packed[1]) };
}

/** Four bytes a star: 12 bits across, 12 bits up, then the magnitude in sixteenths, from -2. */
function unpack(stars: string): StarField["stars"] {
  const bytes = Uint8Array.from(atob(stars), (c) => c.charCodeAt(0));
  const words = new DataView(bytes.buffer);
  return Array.from({ length: bytes.length / 4 }, (_, i) => {
    const star = words.getUint32(4 * i);
    return { x: (star >>> 20) / 2047.5 - 1, y: ((star >>> 8) & 4095) / 2047.5 - 1, mag: (star & 255) / 16 - 2 };
  });
}

/**
 * How each kind of thing glows: layers of light, each with its width beside the thing's own,
 * how much of that is evenly lit before it fades, and how strong it is.
 */
const GLOW: Record<Kind, [width: number, even: number, strength: number][]> = {
  galaxy: [
    [1.15, 0, 0.6],
    [0.4, 0, 0.7],
  ],
  globular: [
    [1.2, 0, 0.6],
    [0.5, 0, 0.7],
  ],
  // A cloud's real shape is not in the table, so it gets a faint light and a dashed outline of its size.
  nebula: [],
  remnant: [],
  planetary: [
    [1.2, 0.5, 0.2],
    [0.9, 0, 0.35],
  ],
  planet: [[1, 0.96, 1]],
  moon: [],
  cluster: [],
  star: [],
};

/** Half the width of a sight's chart, in degrees. The Moon outshines the stars around it, so it has most of the room. */
export const halfOf = (sight: Sight, field: StarField | null) =>
  field?.half ?? (sight.phase != null ? 0.4 : Math.max(0.6, (1.1 * sight.size[0]) / 60));

/** Draws a square chart, north up and east left. What is under it is the caller's, and is left alone. */
export function drawField(
  ctx: CanvasRenderingContext2D,
  side: number,
  sight: Sight,
  field: StarField | null,
  style: {
    star: string;
    object: string;
    frame: string;
    /** The camera's frame in arcminutes, or null to leave it out. */
    box: [number, number] | null;
    /** Which way is up in the camera's picture: degrees from north through east. */
    angle: number;
  },
): void {
  const arcmin = side / (120 * halfOf(sight, field));
  ctx.save();
  ctx.translate(side / 2, side / 2);
  drawThing(ctx, side, sight, arcmin, style.object);
  drawStars(ctx, side, field?.stars ?? [], style.star);
  if (style.box != null) {
    const [w, h] = style.box.map((v) => v * arcmin) as [number, number];
    ctx.rotate((-style.angle * Math.PI) / 180);
    ctx.strokeStyle = style.frame;
    ctx.lineWidth = 1;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
  }
  ctx.restore();
}

/** The target itself, in the middle: a glow of its own shape, or a ring around a group of stars. */
function drawThing(ctx: CanvasRenderingContext2D, side: number, sight: Sight, arcmin: number, colour: string) {
  let [long, short] = sight.size.map((v) => (v / 2) * arcmin) as [number, number];
  // With no angle to go by, a long thing is drawn round, over the same area.
  if (sight.pa == null) long = short = Math.sqrt(long * short);
  // Too small to see at this scale, it is drawn as large as it takes.
  const ringed = sight.kind === "cluster" || sight.kind === "star";
  const cloud = sight.kind === "nebula" || sight.kind === "remnant";
  const grow = Math.max(1, (ringed ? 3 + side / 60 : 1.5 + side / 200) / long);
  ctx.save();
  ctx.rotate((-(sight.pa ?? 0) * Math.PI) / 180);
  ctx.scale(grow, grow);
  if (ringed || cloud) {
    ctx.beginPath();
    ctx.ellipse(0, 0, short, long, 0, 0, 2 * Math.PI);
    ctx.fillStyle = ctx.strokeStyle = colour;
    if (cloud) {
      const light = ctx.createRadialGradient(0, 0, 0, 0, 0, long);
      light.addColorStop(0, colour);
      light.addColorStop(1, "transparent");
      ctx.fillStyle = light;
      ctx.globalAlpha = 0.22;
      ctx.fill();
    }
    // A group's stars are the picture. The ring only says which ones they are.
    ctx.globalAlpha = cloud ? 0.5 : 0.25;
    ctx.lineWidth = Math.min(1, side / 150) / grow;
    if (cloud && side > 150) ctx.setLineDash([3 / grow, 4 / grow]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (sight.phase != null) drawMoon(ctx, long, sight.phase, colour);
  // How tightly its light is packed, beside the Andromeda Galaxy's: the Ring is bright, the Helix dim.
  const spread = 2.5 * Math.log10(sight.size[0] * sight.size[1]);
  const packed = sight.mag == null ? 1 : Math.max(0.7, 10 ** ((13.7 - sight.mag - spread) / 12));
  for (const [width, even, strength] of GLOW[sight.kind]) {
    ctx.save();
    ctx.scale(short * width, long * width);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, colour);
    light.addColorStop(even, colour);
    light.addColorStop(1, "transparent");
    ctx.globalAlpha = Math.min(1, strength * packed);
    ctx.fillStyle = light;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.restore();
}

/** Round dots. Each grows with every magnitude it outshines the faintest one here. */
function drawStars(ctx: CanvasRenderingContext2D, side: number, stars: StarField["stars"], colour: string) {
  const faintest = stars.at(-1)?.mag ?? 0;
  const least = Math.min(1.1, 0.55 * (side / 300) ** 0.6);
  ctx.fillStyle = colour;
  for (const { x, y, mag } of stars) {
    const above = faintest - mag;
    ctx.globalAlpha = Math.min(1, 0.5 + above / 6);
    ctx.beginPath();
    ctx.arc((x * side) / 2, (-y * side) / 2, least * (1 + above / 2), 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
