// The size of the stars in the finder camera's picture while they are too soft for the console
// to find. This camera has a lens and not a mirror, so a star out of focus is a pale round spot
// and not a ring, spread so thin that it may be two greys brighter than the sky, on a sky that is
// never quite even. What helps is that every star in one picture is blurred alike.

export interface Spot {
  /** The middle and the width, in the picture's own pixels. */
  x: number;
  y: number;
  width: number;
  /** How much brighter than the sky it is, in greys. */
  light: number;
  /** As bright as the picture goes, so it looks wider than it is. */
  full: boolean;
}

/** A picture without its sky: any square's mean, by its middle and half its side. */
export interface Even {
  w: number;
  h: number;
  mean: (x: number, y: number, r: number) => number;
}

// Typed arrays put themselves in order several times faster than plain ones, and there are thousands of numbers here.
const inOrder = (v: ArrayLike<number>) => new Float64Array(v).sort();
const middle = (v: ArrayLike<number>) => inOrder(v)[v.length >> 1] ?? 0;

/** What the sky adds to each row and each column. It grows brighter towards a side, a corner or the middle. */
function sky(grey: ArrayLike<number>, w: number, h: number): [Float32Array, Float32Array] {
  const [across, down] = [16, 12];
  const from = (i: number, n: number, size: number) => Math.round((i * size) / n);
  const left = Array.from({ length: down }, (_, j) =>
    Array.from({ length: across }, (_, i) => {
      const v: number[] = [];
      for (let y = from(j, down, h); y < from(j + 1, down, h); y += 3)
        for (let x = from(i, across, w); x < from(i + 1, across, w); x += 2) v.push(grey[y * w + x]!);
      // The middle half of them, averaged: greys are whole numbers, and the sky's steps are smaller.
      const half = inOrder(v).subarray(v.length >> 2, v.length - (v.length >> 2));
      return half.reduce((a, b) => a + b, 0) / half.length;
    }),
  );
  const [rows, columns] = [new Array<number>(down).fill(0), new Array<number>(across).fill(0)];
  for (let turn = 0; turn < 4; turn += 1) {
    left.forEach((row, j) => {
      const m = middle(row);
      rows[j]! += m;
      row.forEach((_, i) => (row[i]! -= m));
    });
    columns.forEach((_, i) => {
      const m = middle(left.map((row) => row[i]!));
      columns[i]! += m;
      left.forEach((row) => (row[i]! -= m));
    });
  }
  const spread = (parts: number[], size: number) =>
    Float32Array.from({ length: size }, (_, i) => {
      const at = Math.min(parts.length - 1, Math.max(0, ((i + 0.5) / size) * parts.length - 0.5));
      const [a, b] = [parts[Math.floor(at)]!, parts[Math.ceil(at)]!];
      return a + (b - a) * (at % 1);
    });
  return [spread(rows, h), spread(columns, w)];
}

/** The mean of any square, from the sum of all there is above and to the left of each pixel: it is four of them. */
function squares(light: Float64Array, w: number, h: number): Even["mean"] {
  const s = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y += 1) {
    let row = 0;
    for (let x = 0; x < w; x += 1) {
      row += light[y * w + x]!;
      s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1]! + row;
    }
  }
  return (x, y, r) => {
    const x0 = x > r ? x - r : 0;
    const x1 = x + r < w ? x + r + 1 : w;
    const y0 = y > r ? y - r : 0;
    const y1 = y + r < h ? y + r + 1 : h;
    const [top, foot] = [y0 * (w + 1), y1 * (w + 1)];
    return (s[foot + x1]! - s[top + x1]! - s[foot + x0]! + s[top + x0]!) / ((x1 - x0) * (y1 - y0));
  };
}

export function even(grey: ArrayLike<number>, w: number, h: number): Even {
  const [rows, columns] = sky(grey, w, h);
  const light = new Float64Array(w * h);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      let v = grey[p]!;
      // One pixel brighter than all around it is a fault of the sensor's, not a star.
      if (x > 0 && y > 0 && x < w - 1 && y < h - 1)
        v = Math.min(
          v,
          Math.max(grey[p - 1]!, grey[p + 1]!, grey[p - w]!, grey[p + w]!, grey[p - w - 1]!, grey[p + w + 1]!),
        );
      light[p] = v - rows[y]! - columns[x]!;
    }
  return { w, h, mean: squares(light, w, h) };
}

/** Half the side of the squares it looks with, from a spot of a few pixels to one that fills half the picture. */
const SIDES = [1, 2, 4, 7, 12, 20, 32, 50];

interface Peak {
  x: number;
  y: number;
  r: number;
  /** How far above the band around it, in times what is usual for a square this size. */
  over: number;
}

function peaks({ w, h, mean }: Even): Peak[] {
  const found: Peak[] = [];
  for (const r of SIDES) {
    const step = r < 6 ? 2 : r >> 1;
    const [nx, ny] = [Math.floor((w - 2 * r - 1) / step) + 1, Math.floor((h - 2 * r - 1) / step) + 1];
    const [side, band] = [2 * r + 1, 4 * r + 3];
    const over = new Float32Array(nx * ny);
    const some = new Float64Array(Math.ceil(over.length / 5));
    for (let i = 0; i < over.length; i += 1) {
      const [x, y] = [r + (i % nx) * step, r + Math.floor(i / nx) * step];
      over[i] = (mean(x, y, r) - mean(x, y, 2 * r + 1)) / (1 - (side / band) ** 2);
      if (i % 5 === 0) some[i / 5] = Math.abs(over[i]!);
    }
    // Whole greys and the packing of the picture hide some of the noise.
    const usual = 1.4826 * middle(some) + 0.5 / side + 0.03;
    // Of many small squares a few stand out by chance.
    const least = 1.15 * Math.sqrt(2 * Math.log((w * h) / side ** 2)) * usual;
    const at = (p: number, q: number) => (p < 0 || q < 0 || p >= nx || q >= ny ? -Infinity : over[q * nx + p]!);
    for (let i = 0; i < over.length; i += 1) {
      const v = over[i]!;
      if (v < least) continue;
      const [p, q] = [i % nx, Math.floor(i / nx)];
      const around = Math.max(at(p - 1, q - 1), at(p, q - 1), at(p + 1, q - 1), at(p - 1, q), at(p + 1, q));
      if (v >= Math.max(around, at(p - 1, q + 1), at(p, q + 1), at(p + 1, q + 1)))
        found.push({ x: r + p * step, y: r + q * step, r, over: v / usual });
    }
  }
  return found.sort((a, b) => b.over - a.over);
}

/** Every round spot there is, the plainest first. */
export function spots(picture: Even, grey: ArrayLike<number>): Spot[] {
  const { w, h, mean } = picture;
  const mark = new Int32Array(w * h);
  const out: Spot[] = [];
  const tried = peaks(picture).slice(0, 60);
  // A roof or a branch is a hundred large spots. The page has a finger to answer to, so it looks at only so much.
  let left = 3 * w * h;
  tried.forEach((peak, i) => {
    if (left <= 0) return;
    if (out.some((s) => Math.hypot(s.x - peak.x, s.y - peak.y) < 0.6 * s.width)) return;
    const blur = peak.r >> 2;
    const top = mean(peak.x, peak.y, Math.max(blur, peak.r >> 1));
    let [beside, uneven] = [0, 0];
    let patch = 0;
    let [x0, x1, y0, y1] = [0, 0, 0, 0];
    // Its edge is where it falls to half its own brightness. The sky beside it is known once its size is.
    for (let turn = 1; turn <= 3; turn += 1) {
      const [edge, own] = [(top + beside) / 2, i * 3 + turn];
      const stack = [peak.y * w + peak.x];
      mark[stack[0]!] = own;
      patch = 0;
      [x0, x1, y0, y1] = [w, 0, h, 0];
      while (stack.length > 0 && patch < (w * h) / 5) {
        const p = stack.pop()!;
        left -= 1;
        const x = p % w;
        const y = (p - x) / w;
        if (mean(x, y, blur) < edge) continue;
        patch += 1;
        [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
        for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
          if (q >= 0 && q < mark.length && mark[q] !== own) {
            mark[q] = own;
            stack.push(q);
          }
      }
      const [cx, cy, r] = [(x0 + x1) / 2, (y0 + y1) / 2, 1.25 * Math.max(x1 - x0, y1 - y0) + 2 + blur];
      const ring: number[] = [];
      for (let a = 0; a < 2 * Math.PI; a += Math.PI / 12) {
        const [x, y] = [Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))];
        if (x >= 0 && y >= 0 && x < w && y < h) ring.push(mean(x, y, blur));
      }
      beside = middle(ring);
      uneven = 1.4826 * middle(ring.map((v) => Math.abs(v - beside))) + 0.1;
    }
    const [across, down] = [x1 - x0 + 1, y1 - y0 + 1];
    // Cut by the picture's edge, a streak, a branch, or two run together: its width would read wrong.
    if (Math.min(x0, y0, w - 1 - x1, h - 1 - y1) < 0.2 * Math.max(across, down)) return;
    if (Math.max(across, down) > 1.35 * Math.min(across, down) || patch < 0.62 * across * down) return;
    const [width, light] = [2 * Math.sqrt(patch / Math.PI), top - beside];
    // A small spot has to be plainer than a large one: the noise in it is not averaged away.
    if (light < 4 * uneven || light * width < 36) return;
    const [x, y, full] = [(x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2, grey[peak.y * w + peak.x]! >= 245];
    // The foot of a bright star leads back to that star, measured so low down that it looks twice as wide.
    if (out.some((s) => Math.hypot(s.x - x, s.y - y) < 0.6 * s.width)) return;
    out.push({ x, y, width, light, full });
  });
  return out;
}

/** Narrower than this it is a sharp star, which the console finds by itself, or a speck of the grain. */
const SHARP = 4.6;

/** All the light of it, however far it is spread. One that is blown out looks wider than it is, so it counts for less. */
const flux = (s: Spot) => s.light * s.width ** 2 * (s.full ? 0.1 : 1);
const alike = (a: Spot, b: Spot) => Math.abs(Math.log(a.width / b.width)) < 0.17;

/**
 * The brightest of the ones that agree on a width. Two stars run together agree with nothing, and they have more light
 * than one, but spread wider: where two widths have about as much, the one that rises higher is the truer.
 */
function leading(some: Spot[]): Spot {
  const sums = some.map((s) => some.reduce((sum, t) => sum + (alike(s, t) ? flux(t) : 0), 0));
  const rise = (s: Spot) => flux(s) / s.width ** 2;
  const first = some.filter((_, i) => sums[i]! > Math.max(...sums) / 2).reduce((a, b) => (rise(b) > rise(a) ? b : a));
  return some.filter((s) => alike(s, first)).reduce((a, b) => (flux(b) > flux(a) ? b : a));
}

/** What they come to together: a faint one is known less well, and beyond some greys brighter is no better. */
function together(some: Spot[]): number {
  let [sum, all] = [0, 0];
  for (const { width, light } of some) {
    const sure = Math.min(light, 12) ** 2;
    sum += sure * Math.log(width);
    all += sure;
  }
  return Math.exp(sum / all);
}

/**
 * The star to go by, as wide as all that agree with it: all the stars in one picture are blurred alike. Where the
 * brightest is blown out it may be a sharp star's glare, and where it is like no other it may be several run together:
 * then the fainter ones tell. The one that was gone by in the last picture stays as long as no others agree on another
 * width: the view is on it.
 */
export function pick(all: Spot[], last: Spot | null): Spot | null {
  const found = all.filter((s) => s.width >= SHARP);
  if (found.length === 0) return null;
  const agreed = (s: Spot) => found.some((t) => t !== s && alike(s, t));
  let best = leading(found);
  for (let less = found; best.full || !agreed(best); best = leading(less)) {
    less = less.filter((s) => s.width < 0.7 * best.width && s.light > 15 && (best.full || agreed(s)));
    // A speck or two say nothing against a star.
    if (less.length < 2 || less.reduce((sum, s) => sum + flux(s), 0) < 0.05 * flux(best)) break;
  }
  if (best.full && all.length - found.length > 2) return null;
  const near = (s: Spot) => last != null && Math.hypot(s.x - last.x, s.y - last.y) < Math.max(30, last.width / 2);
  const stays = (s: Spot) => alike(s, best) || (!s.full && !agreed(best));
  const one = found.find((s) => near(s) && stays(s) && flux(s) > 0.3 * flux(best)) ?? best;
  const like = alike(one, best) ? best : one;
  return { ...one, width: together(found.filter((s) => alike(s, like) && (like.full || !s.full))) };
}

/**
 * The picture as an eye would like it: the sky black and level, and the star as bright as a sharp one would be,
 * however thin its light is spread. Grain finer than the star tells nothing, so it is smoothed away.
 */
export function clearly({ w, h, mean }: Even, star: Spot | null): Uint8ClampedArray<ArrayBuffer> {
  // The thinner its light, the more of it is grain.
  const r = star != null ? Math.min(15, Math.round(star.width / (3.3 + 1.25 * Math.sqrt(star.light)))) : 3;
  // Twice, because once would press the corners of its squares into everything.
  const once = new Float64Array(w * h);
  for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 1) once[i] = mean(x, y, r);
  const twice = squares(once, w, h);
  // With no star to go by, something a few greys above the sky should just show.
  const [black, white] = star != null ? [0.22 * star.light, 1.05 * star.light] : [1, 14];
  const clear = new Uint8ClampedArray(w * h);
  for (let y = 0, i = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1, i += 1) {
      const share = (twice(x, y, r) - black) / (white - black);
      if (share > 0) clear[i] = 235 * Math.min(1, share) ** 0.8;
    }
  return clear;
}
