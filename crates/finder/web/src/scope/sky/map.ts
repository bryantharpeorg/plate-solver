// The sky as a picture: the stars anyone can see, the figures they make and the names people
// know, where they stand right now. It looks one way along the horizon, which is the straight
// line at the bottom. A canvas draws it up to thirty times a second while the telescope turns,
// so the sky is worked out once a minute and each frame only flattens it.
import { days, sidereal, type Site } from "./astro";
import { FIGURES, NAMES, STARS } from "./bright.data";

export interface Look {
  /** The direction in the middle, in degrees from north through east. */
  az: number;
  /** The box, in CSS pixels. */
  w: number;
  h: number;
  /** Pixels to a radian near the middle of the horizon. */
  scale: number;
}

const RAD = Math.PI / 180;

/**
 * Where a direction falls in the box. Stereographic: figures keep their shape from the horizon
 * to overhead, and the horizon is a straight line along the bottom edge.
 */
export function project(az: number, alt: number, look: Look): [number, number] {
  const turn = (az - look.az) * RAD;
  const ahead = Math.cos(alt * RAD) * Math.cos(turn);
  // Straight behind you is endlessly far off to the side, not in the middle.
  if (ahead < -1 + 1e-9) return [1e6, look.h];
  const k = (2 * look.scale) / (1 + ahead);
  return [look.w / 2 + k * Math.cos(alt * RAD) * Math.sin(turn), look.h - k * Math.sin(alt * RAD)];
}

// ---------------------------------------------------------------- the catalogue, unpacked

const packed = STARS.match(/\w{7}/g)!.map((digits) => parseInt(digits, 36));
const COUNT = packed.length;
const perStar = () => new Float64Array(COUNT);

/** Each star as a point on a ball of size one, on the year 2000's axes. */
const axes = { x: perStar(), y: perStar(), z: perStar() };
/** Each star's dot, from its middle to its edge, on a map the size of a phone's. */
const size = perStar();
packed.forEach((n, i) => {
  const ra = Math.floor(n / 1e6) / 50;
  const dec = (Math.floor(n / 100) % 1e4) / 50 - 90;
  const mag = (n % 100) / 10 - 2;
  axes.x[i] = Math.cos(dec * RAD) * Math.cos(ra * RAD);
  axes.y[i] = Math.cos(dec * RAD) * Math.sin(ra * RAD);
  axes.z[i] = Math.sin(dec * RAD);
  // The Pleiades stand so close together that dots of the usual size would run into one blob.
  const crowded = Math.abs(ra - 56.8) < 1 && Math.abs(dec - 24.1) < 1;
  size[i] = Math.min(4.6, Math.max(0.65, 3.5 - 0.62 * mag)) * (crowded ? 0.65 : 1);
});

/** Each figure's lines, as pairs of stars. */
const figures = Object.values(FIGURES).map((figure) =>
  figure.split(" ").flatMap((run) => {
    const stars = run.match(/\w\w/g)!.map((digits) => parseInt(digits, 36));
    return stars.slice(1).map((star, i) => [stars[i]!, star] as const);
  }),
);

// ---------------------------------------------------------------- once a minute

/** Where each star stands: how far east, north and up on a ball of size one. */
const stand = { east: perStar(), north: perStar(), up: perStar() };
let stood = "";

function turnSky(site: Site, unix: number) {
  const minute = Math.floor(unix / 60);
  const now = `${minute} ${site.lat} ${site.lon}`;
  if (now === stood) return;
  stood = now;
  const middle = minute * 60 + 30;
  // The pole has moved since the year 2000: 0.4° by 2026, two pixels here. The console allows
  // for it in every direction it gives, so the stars must too.
  const centuries = days(middle) / 36525;
  const m = 1.2812 * centuries * RAD;
  const n = 0.5567 * centuries * RAD;
  const overhead = sidereal(middle, site.lon) * RAD;
  const [sinT, cosT] = [Math.sin(overhead), Math.cos(overhead)];
  const [sinL, cosL] = [Math.sin(site.lat * RAD), Math.cos(site.lat * RAD)];
  for (let i = 0; i < COUNT; i += 1) {
    const x = axes.x[i]! - m * axes.y[i]! - n * axes.z[i]!;
    const y = axes.y[i]! + m * axes.x[i]!;
    const z = axes.z[i]! + n * axes.x[i]!;
    const south = x * cosT + y * sinT;
    stand.east[i] = y * cosT - x * sinT;
    stand.north[i] = z * cosL - south * sinL;
    stand.up[i] = z * sinL + south * cosL;
  }
}

// ---------------------------------------------------------------- every frame

/** Where each star falls in the box; not a number for one too far round to matter. */
const spot = { x: perStar(), y: perStar() };
/** What is on the map so far, for the names to keep clear of: x1, y1, x2, y2 a line; x, y, size a dot. */
const lines: number[] = [];
const dots: number[] = [];

function flatten({ az, w, h, scale }: Look) {
  const [sin, cos] = [Math.sin(az * RAD), Math.cos(az * RAD)];
  // As far as the corners show, and 30° more, because no line is longer. A star nearly behind
  // you lands endlessly far away and would pull its line right across the map.
  const corner = 2 * Math.atan(Math.hypot(w / 2, h) / (2 * scale));
  const far = Math.cos(Math.min(corner + 30 * RAD, 150 * RAD));
  for (let i = 0; i < COUNT; i += 1) {
    const ahead = stand.north[i]! * cos + stand.east[i]! * sin;
    const k = ahead < far ? NaN : (2 * scale) / (1 + ahead);
    spot.x[i] = w / 2 + k * (stand.east[i]! * cos - stand.north[i]! * sin);
    spot.y[i] = h - k * stand.up[i]!;
  }
}

function drawFigures(ctx: CanvasRenderingContext2D, { w, h }: Look) {
  lines.length = 0;
  for (const figure of figures) {
    ctx.beginPath();
    for (const [a, b] of figure) {
      let [x1, y1, x2, y2] = [spot.x[a]!, spot.y[a]!, spot.x[b]!, spot.y[b]!];
      if (y1 > y2) [x1, y1, x2, y2] = [x2, y2, x1, y1];
      if (!(y1 < h && y2 > 0 && Math.min(x1, x2) < w && Math.max(x1, x2) > 0)) continue;
      // A figure half risen is cut off at the horizon.
      if (y2 > h) [x2, y2] = [x1 + ((x2 - x1) * (h - y1)) / (y2 - y1), h];
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      lines.push(x1, y1, x2, y2);
    }
    ctx.stroke();
  }
}

function drawStars(ctx: CanvasRenderingContext2D, { w, h }: Look, zoom: number) {
  dots.length = 0;
  for (let i = 0; i < COUNT; i += 1) {
    const x = spot.x[i]!;
    const y = spot.y[i]!;
    const r = size[i]! * zoom;
    if (!(x > -r && x < w + r && y > -r && y < h - r)) continue;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
    dots.push(x, y, r);
  }
}

export interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const overlap = (a: Area, b: Area) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Whether a line passes through a box: then the box's corners do not all lie on one side of it. */
function crosses(x1: number, y1: number, x2: number, y2: number, box: Area): boolean {
  if (Math.max(x1, x2) < box.left || Math.min(x1, x2) > box.right) return false;
  if (Math.max(y1, y2) < box.top || Math.min(y1, y2) > box.bottom) return false;
  const side = (x: number, y: number) => (x2 - x1) * (y - y1) > (y2 - y1) * (x - x1);
  const one = side(box.left, box.top);
  return side(box.right, box.top) !== one || side(box.left, box.bottom) !== one || side(box.right, box.bottom) !== one;
}

/**
 * How bad a place is for the name of the star at (x0, y0), r0 from its middle to its edge. A
 * line through a name is worst. A faint star under it is lost, and one close beside it looks
 * like the star it names. Over a star nearly as bright as its own a name would be wrong, so it
 * never goes there.
 */
function clutter(box: Area, x0: number, y0: number, r0: number): number {
  let sum = 0;
  for (let i = 0; i < lines.length; i += 4)
    if (crosses(lines[i]!, lines[i + 1]!, lines[i + 2]!, lines[i + 3]!, box)) sum += 4;
  for (let i = 0; i < dots.length; i += 3) {
    const x = dots[i]!;
    const y = dots[i + 1]!;
    if (x === x0 && y === y0) continue;
    const r = dots[i + 2]!;
    const off = Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom)) - r;
    if (off < 0 && r > 0.6 * r0) return Infinity;
    if (off < 4) sum += off < 0 ? r + 2 : r;
  }
  return sum;
}

/** Where a name can stand, as steps across and down from its star. The first wins when two are as clear. */
const PLACES = Object.entries({
  right: [1, 0],
  left: [-1, 0],
  below: [0, 1],
  above: [0, -1],
  "above right": [1, -1],
  "below right": [1, 1],
  "above left": [-1, -1],
  "below left": [-1, 1],
} as const);
/**
 * The place each name took last time. It keeps it until another is clearly better, so that
 * names do not hop to and fro while the map turns.
 */
const took = new Map<number, string>();

/** The brightest star's name first: a name with no good place left is not drawn. */
function drawNames(ctx: CanvasRenderingContext2D, { w, h }: Look, zoom: number, em: number, clear: Area[]) {
  const placed: Area[] = [...clear];
  for (const [star, best, name] of NAMES) {
    const x = spot.x[star]!;
    const y = spot.y[star]!;
    const r = size[star]! * zoom;
    const usual = took.get(star) ?? best;
    took.delete(star);
    if (!(x > 0 && x < w && y > 0 && y < h - r)) continue;
    const wide = ctx.measureText(name).width;
    let least = Infinity;
    let box: Area | null = null;
    for (const [place, [across, down]] of PLACES) {
      // 0.7 of the way across and 0.7 of the way down is as far off as all of it one way.
      const gap = (r + 5) * (across !== 0 && down !== 0 ? 0.7 : 1);
      const left = x + across * gap + ((across - 1) * wide) / 2;
      const base = down > 0 ? y + gap + 0.72 * em : down < 0 ? y - gap : y + 0.36 * em;
      const here = { left, top: base - 0.75 * em, right: left + wide, bottom: base + 0.22 * em };
      if (here.left < 4 || here.right > w - 4 || here.top < 2 || here.bottom > h - 2) continue;
      if (placed.some((other) => overlap(here, other))) continue;
      const cost = clutter(here, x, y, r) + (place === usual ? 0 : 2);
      if (cost >= least) continue;
      [least, box] = [cost, here];
      took.set(star, place);
    }
    if (box == null) continue;
    placed.push({ left: box.left - 4, top: box.top - 1, right: box.right + 4, bottom: box.bottom + 1 });
    ctx.fillText(name, box.left, box.bottom - 0.22 * em);
  }
}

/** Draws the sky over one place at one time. The caller has cleared the canvas and scaled it for the screen. */
export function drawMap(
  ctx: CanvasRenderingContext2D,
  look: Look,
  at: { site: Site; unix: number },
  style: { star: string; line: string; name: string; font: string },
  /** Places the page writes over the map itself, which no star's name may touch. */
  clear: Area[] = [],
): void {
  turnSky(at.site, at.unix);
  flatten(look);
  // A laptop's map is bigger than a phone's, and its dots and lines grow with it, but less.
  const zoom = Math.sqrt(look.scale / 320);
  ctx.save();
  ctx.strokeStyle = style.line;
  ctx.lineWidth = 1.25 * zoom;
  drawFigures(ctx, look);
  ctx.fillStyle = style.star;
  drawStars(ctx, look, zoom);
  ctx.fillStyle = style.name;
  ctx.font = style.font;
  drawNames(ctx, look, zoom, parseFloat(/[\d.]+(?=px)/.exec(style.font)?.[0] ?? "13"), clear);
  ctx.restore();
}
