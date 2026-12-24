// A photograph cleaned up, here on the phone and from its JPEG alone: the glow of the sky goes, and the stars get their own
// colours back. The console could draw it another way only while it is being taken, and what lies on the telescope's
// computer stays as it is.

/** How it is to look, each from 0 to 1. */
export interface Look {
  bright: number;
  /**
   * From the middle on also what a smooth glow leaves behind, and the faintest of a large nebula with it. Where nobody
   * has said it, as dark as that picture can bear.
   */
  dark?: number;
}
/** What it begins with: as bright as a photograph is that somebody has finished by hand. */
export const BRIGHT = Math.log(5) / Math.log(20);

/** Red, green and blue of every pixel, as a canvas gives them out. */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

type Three<T> = [T, T, T];
const three = <T>(of: (c: 0 | 1 | 2) => T): Three<T> => [of(0), of(1), of(2)];

/** The console draws light, from 0 to 1, as asinh(s * light) / asinh(s): the larger `s`, the brighter all that is faint. */
const light = (v: number, s: number) => Math.sinh((v / 255) * Math.asinh(s)) / s;
const strength = (bright: number) => 10 * 20 ** bright;

/** What there is to know of a picture before it can be drawn another way. The glow is noted for each square of a mesh. */
export interface Found {
  /** How much of each colour to take, and what that makes of each of its 256 values. */
  gains: Three<number>;
  lit: Three<Float32Array>;
  cols: number;
  rows: number;
  /** Squares along the width of the picture. The last one may reach beyond its edge. */
  across: number;
  /** The smooth glow, and what is left of the sky once that is gone. */
  glow: Three<Float32Array>;
  rest: Three<Float32Array>;
  /** How dark its sky can be before anything goes that belongs to the target. */
  dark: number;
}

const ACROSS = 48;
/** What is so bright at the brightness it begins with is no rest of the sky. */
const FAINT = light(16, 50);

/** How far something has come on its way, from 0 to 1. */
const part = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));
/** The middle one of some values. */
const middle = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1] ?? 0;

/** The middle value of each square, for each colour, finer than whole steps. */
function middles({ data, width, height }: Pixels, size: number, cols: number, rows: number): Three<Float32Array> {
  const out = three(() => new Float32Array(cols * rows));
  const counts = three(() => new Uint32Array(256));
  for (let q = 0; q < rows; q += 1)
    for (let k = 0; k < cols; k += 1) {
      let half = 0;
      for (const of of counts) of.fill(0);
      for (let y = q * size; y < Math.min(height, (q + 1) * size); y += 2)
        for (let x = k * size; x < Math.min(width, (k + 1) * size); x += 2) {
          const i = 4 * (y * width + x);
          counts[0][data[i]!]! += 1;
          counts[1][data[i + 1]!]! += 1;
          counts[2][data[i + 2]!]! += 1;
          half += 0.5;
        }
      counts.forEach((of, c) => {
        let [v, seen] = [0, of[0]!];
        while (seen < half) seen += of[++v]!;
        out[c]![q * cols + k] = v === 0 ? 0 : v + 0.5 - (seen - half) / of[v]!;
      });
    }
  return out;
}

/** A surface of the third degree. */
const terms = (x: number, y: number) => [1, x, y, x * x, x * y, y * y, x * x * x, x * x * y, x * y * y, y * y * y];
const TERMS = 10;

/** So much of each term that all the sums come out right. */
function solve(sums: Float64Array[], b: Float64Array): Float64Array {
  for (let c = 0; c < TERMS; c += 1) {
    let best = c;
    for (let r = c + 1; r < TERMS; r += 1) if (Math.abs(sums[r]![c]!) > Math.abs(sums[best]![c]!)) best = r;
    [sums[c], sums[best]] = [sums[best]!, sums[c]!];
    [b[c], b[best]] = [b[best]!, b[c]!];
    for (let r = 0; r < TERMS; r += 1) {
      if (r === c) continue;
      const by = sums[r]![c]! / sums[c]![c]!;
      for (let j = c; j < TERMS; j += 1) sums[r]![j]! -= by * sums[c]![j]!;
      b[r]! -= by * b[c]!;
    }
  }
  return b.map((v, c) => v / sums[c]![c]!);
}

/**
 * The glow of the sky in each square: a smooth surface through the darkest of them. What lies above it is most likely a
 * nebula, and hardly counts. Where the console has cut the sky to black it may lie anywhere below.
 */
function surface(values: Float32Array, at: number[][]): Float32Array {
  const weights = new Float64Array(values.length).fill(1);
  const on = new Float32Array(values.length);
  for (let round = 0; round < 40; round += 1) {
    const sums = Array.from({ length: TERMS }, () => new Float64Array(TERMS));
    const b = new Float64Array(TERMS);
    at.forEach((t, n) => {
      const weight = weights[n]!;
      for (let i = 0; i < TERMS; i += 1) {
        const by = weight * t[i]!;
        b[i]! += by * values[n]!;
        for (let j = 0; j < TERMS; j += 1) sums[i]![j]! += by * t[j]!;
      }
    });
    // Rather flat than bent by a few.
    for (let i = 1; i < TERMS; i += 1) sums[i]![i]! += 1e-3 * values.length;
    const much = solve(sums, b);
    let moved = 0;
    at.forEach((t, n) => {
      on[n] = t.reduce((sum, v, i) => sum + v * much[i]!, 0);
      const above = values[n]! > on[n]!;
      const to = values[n]! > 0 ? (above ? 0.05 : 1) : on[n]! < 0 ? 0 : 1;
      moved += Math.abs(to - weights[n]!) / 2;
      weights[n] = (weights[n]! + to) / 2;
    });
    if (moved < 0.01 * values.length) break;
  }
  return on;
}

/** How much of red and of blue makes the middle one of its stars white. Of those that are not burnt out, and stand alone. */
function colours({ data, width, height }: Pixels, back: Float32Array): Three<number> {
  const at = (i: number, c: number) => back[data[i + c]!]!;
  const least = back.findIndex((v) => v >= 0.03);
  const most = back.findIndex((v) => v > 0.45);
  const [red, blue]: [number[], number[]] = [[], []];
  for (let y = 9; y < height - 9; y += 1)
    for (let x = 9; x < width - 9; x += 1) {
      const i = 4 * (y * width + x);
      const top = data[i + 1]!;
      if (top < least || top >= most || data[i]! >= most || data[i + 2]! >= most) continue;
      let highest = true;
      for (let dy = -4; dy <= 4 && highest; dy += 1)
        for (let dx = -4; dx <= 4; dx += 1) if (data[i + 4 * (dy * width + dx) + 1]! > top) highest = false;
      if (!highest) continue;
      const ring = three((c) =>
        Array.from({ length: 16 }, (_, a) => {
          const [dy, dx] = [Math.round(8 * Math.sin((a * Math.PI) / 8)), Math.round(8 * Math.cos((a * Math.PI) / 8))];
          return at(i + 4 * (dy * width + dx), c);
        }),
      );
      // It stands in a nebula, or is a piece of an aircraft's trail.
      if (Math.max(...ring[1]) > 0.4 * back[top]!) continue;
      const sum = three((c) => {
        const round = middle(ring[c]);
        let all = 0;
        for (let dy = -3; dy <= 3; dy += 1)
          for (let dx = -3; dx <= 3; dx += 1) all += at(i + 4 * (dy * width + dx), c) - round;
        return all;
      });
      if (Math.min(...sum) <= 0) continue;
      red.push(sum[0] / sum[1]);
      blue.push(sum[2] / sum[1]);
    }
  // A nebula and its dust colour the stars as well, and that is theirs.
  const clamp = (v: number, from: number) => Math.min(1.25, Math.max(from, v));
  return red.length < 20 ? [1, 1, 1] : [clamp(1 / middle(red), 0.8), 1, clamp(1 / middle(blue), 0.7)];
}

/** Look at a picture that the console has drawn with so much `s`. */
export function study(picture: Pixels, s: number): Found {
  const { width, height } = picture;
  const back = Float32Array.from({ length: 256 }, (_, v) => light(v, s));
  const size = Math.max(1, Math.floor(width / ACROSS));
  const [cols, rows] = [Math.max(2, Math.ceil(width / size)), Math.max(2, Math.ceil(height / size))];
  const at = Array.from({ length: cols * rows }, (_, n) =>
    terms((((n % cols) + 0.5) * size * 2) / width - 1, ((Math.floor(n / cols) + 0.5) * size * 2) / height - 1),
  );
  const gains = colours(picture, back);
  const sky = middles(picture, size, cols, rows).map((of, c) => of.map((v) => gains[c]! * light(v, s)));
  const glow = three((c) => surface(sky[c]!, at).map((v) => Math.max(0, v)));
  // A star or a small galaxy is not what most of the squares around it have in common. A target is in the middle, because
  // the telescope was sent there, and there it goes by squares twice as far apart: some nebulae are as wide as they are faint.
  const left = three((c) =>
    Float32Array.from({ length: cols * rows }, (_, n) => {
      const [y, x] = [Math.floor(n / cols), n % cols];
      const by = Math.max(Math.abs((2 * x + 1) / cols - 1), Math.abs((2 * y + 1) / rows - 1)) < 0.45 ? 2 : 1;
      const near: number[] = [];
      for (let q = y - 3 * by; q <= y + 3 * by; q += by)
        for (let k = x - 3 * by; k <= x + 3 * by; k += by)
          if (q >= 0 && q < rows && k >= 0 && k < cols) near.push(sky[c]![q * cols + k]! - glow[c][q * cols + k]!);
      return Math.max(0, middle(near));
    }),
  );
  // The sky behind a target, and its own faint light, fade towards the sides. What a filter lets in there does not.
  const grey = glow[0].map((v, n) => Math.min(v, glow[1][n]!, glow[2][n]!));
  const side = Math.max(...grey.filter((_, n) => n % cols < 3 || n % cols >= cols - 3)) / Math.max(...grey, 1e-6);
  // No nebula has so little green for its blue, unless it is red. That goes at once, however much it is.
  let purple = 0;
  left[2].forEach((b, n) => {
    const [r, g] = [left[0][n]!, left[1][n]!];
    if (b === 0) return;
    const much = part(g / b, 0.6, 0.35) * part(b / r, 0.7, 1);
    if (b >= FAINT) purple += much / left[2].length;
    for (const c of [0, 2] as const) {
      const off = much * Math.max(0, left[c][n]! - g);
      glow[c][n]! += off;
      left[c][n]! -= off;
    }
  });
  const rest = three((c) => left[c].map((v) => Math.min(FAINT, v)));
  // Where more than a few squares have that much left, a large nebula fills them, and it would go with the sky.
  const full = rest[0].filter((_, n) => rest.some((of) => of[n]! >= FAINT)).length / rest[0].length;
  return {
    gains,
    // What is burnt out has lost its colour, and stays white.
    lit: three((c) => back.map((v) => v * (gains[c] + (1 - gains[c]) * Math.max(0, (v - 0.7) / 0.3)))),
    cols,
    rows,
    across: width / size,
    glow,
    rest,
    dark: Math.max(part(full, 0.055, 0.035), part(purple, 0.02, 0.06) * part(side, 0.2, 0.5)),
  };
}

/** Draw it so. The same picture may come in another size than the one that was studied. */
export function paint({ data, width, height }: Pixels, found: Found, look: Look, into: Uint8ClampedArray) {
  const { lit, cols, rows, across, glow, rest } = found;
  const dark = look.dark ?? found.dark;
  const [smooth, left] = [Math.min(1, 2 * dark), Math.max(0, 2 * dark - 1)];
  const off = three((c) =>
    // What all three colours have in common is a grey sky. What one has more of is its colour, and goes at once.
    glow[c].map((v, n) => {
      const least = Math.min(glow[0][n]!, glow[1][n]!, glow[2][n]!);
      return v - least + smooth * least + left * rest[c][n]!;
    }),
  );
  const s = strength(look.bright);
  const STEPS = 16_384;
  const curve = Uint8ClampedArray.from(
    { length: STEPS + 1 },
    (_, i) => (255 * Math.asinh((s * i) / STEPS)) / Math.asinh(s),
  );
  // Between the middles of the squares it goes evenly from one to the next.
  const per = across / width;
  const between = (v: number, most: number) => {
    const at = Math.min(most - 1, Math.max(0, v * per - 0.5));
    const from = Math.min(most - 2, Math.floor(at));
    return [from, at - from] as const;
  };
  const columns = Array.from({ length: width }, (_, x) => between(x + 0.5, cols));
  const [from, part] = [Uint16Array.from(columns, ([k]) => k), Float32Array.from(columns, ([, u]) => u)];
  const line = three(() => new Float32Array(cols));
  const [red, green, blue] = lit;
  for (let y = 0; y < height; y += 1) {
    const [q, v] = between(y + 0.5, rows);
    for (const c of [0, 1, 2] as const)
      for (let k = 0; k < cols; k += 1) line[c][k] = off[c][q * cols + k]! * (1 - v) + off[c][(q + 1) * cols + k]! * v;
    const [r0, g0, b0] = line;
    for (let x = 0; x < width; x += 1) {
      const i = 4 * (y * width + x);
      const [k, u] = [from[x]!, part[x]!];
      const r = red[data[i]!]! - r0[k]! - (r0[k + 1]! - r0[k]!) * u;
      const g = green[data[i + 1]!]! - g0[k]! - (g0[k + 1]! - g0[k]!) * u;
      const b = blue[data[i + 2]!]! - b0[k]! - (b0[k + 1]! - b0[k]!) * u;
      into[i] = curve[r > 0 ? (r * STEPS + 0.5) | 0 : 0]!;
      into[i + 1] = curve[g > 0 ? (g * STEPS + 0.5) | 0 : 0]!;
      into[i + 2] = curve[b > 0 ? (b * STEPS + 0.5) | 0 : 0]!;
      into[i + 3] = 255;
    }
  }
}
