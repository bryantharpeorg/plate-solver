// The size of a star that is far out of focus. Until the ring is small enough for the
// console to follow, its own readings are blank, and that is just when a person needs to
// know which way is better. This finds the brightest round thing in a picture and says how
// wide it is, from the pixels the phone has already been sent.

export interface Ring {
  /** The middle and the width, in the picture's own pixels. */
  x: number;
  y: number;
  width: number;
}

/** Smooth with a running mean along each row, then each column: noise goes, rings stay. */
function smooth(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const pass = (from: Float32Array, along: number, across: number, step: number, turn: number) => {
    const to = new Float32Array(from.length);
    for (let line = 0; line < across; line += 1) {
      let sum = 0;
      let n = 0;
      const at = (i: number) => from[line * turn + i * step]!;
      for (let i = 0; i < Math.min(r, along); i += 1) {
        sum += at(i);
        n += 1;
      }
      for (let i = 0; i < along; i += 1) {
        if (i + r < along) {
          sum += at(i + r);
          n += 1;
        }
        if (i - r - 1 >= 0) {
          sum -= at(i - r - 1);
          n -= 1;
        }
        to[line * turn + i * step] = sum / n;
      }
    }
    return to;
  };
  return pass(pass(src, w, h, 1, w), h, w, w, 1);
}

/** The brightest round thing in a grey picture, or null when nothing stands out. */
export function findRing(grey: Float32Array, w: number, h: number): Ring | null {
  const flat = smooth(grey, w, h, Math.max(1, Math.round(Math.min(w, h) / 120)));
  const sorted = Float32Array.from(flat).sort();
  const sky = sorted[Math.floor(sorted.length * 0.5)]!;
  // The dark half of the picture holds no stars, so its spread is the noise alone.
  const noise = Math.max(0.4, (sky - sorted[Math.floor(sorted.length * 0.16)]!) * 1.2);
  const floor = sky + 5 * noise;

  const mark = new Int32Array(flat.length);
  const stack: number[] = [];
  let best: { light: number; x: number; y: number; width: number } | null = null;
  for (let seed = 0; seed < flat.length; seed += 1) {
    if (mark[seed] !== 0 || flat[seed]! < floor) continue;
    let light = 0;
    const patch: number[] = [];
    stack.push(seed);
    mark[seed] = 1;
    while (stack.length > 0) {
      const p = stack.pop()!;
      const x = p % w;
      patch.push(p);
      light += flat[p]! - sky;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w])
        if (q >= 0 && q < flat.length && mark[q] === 0 && flat[q]! >= floor) {
          mark[q] = 1;
          stack.push(q);
        }
    }
    if (best != null && light <= best.light) continue;
    // Its edge is where it falls to half its own brightness, so a bright star is not read as a wide one.
    const values = patch.map((p) => flat[p]!).sort((a, b) => a - b);
    const half = sky + (values[values.length >> 1]! - sky) / 2;
    let [x0, x1, y0, y1] = [w, 0, h, 0];
    for (const p of patch) {
      if (flat[p]! < half) continue;
      const x = p % w;
      const y = (p - x) / w;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    const [across, down] = [x1 - x0 + 1, y1 - y0 + 1];
    // A ring cut by the picture's edge, a streak, or two rings run together would read wrong.
    const cut = x0 === 0 || y0 === 0 || x1 === w - 1 || y1 === h - 1;
    if (cut || Math.max(across, down) > 1.35 * Math.min(across, down)) continue;
    best = { light, x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2, width: (across + down) / 2 };
  }
  return best == null ? null : { x: best.x, y: best.y, width: best.width };
}

/**
 * Whether there is bright light beside the middle of a small square and none in the middle. The console measures
 * all light within `far` cells of there as one star, so then it is measuring two, and its width is not the focus.
 * A star far out of focus has light all round the middle, and one drawn out by the wind has it there too.
 */
export function between(grey: Float32Array, side: number, far: number): boolean {
  const mid = side / 2;
  const rim: number[] = [];
  for (let i = 0; i < side; i += 1)
    rim.push(grey[i]!, grey[(side - 1) * side + i]!, grey[i * side]!, grey[i * side + side - 1]!);
  const sky = rim.sort((a, b) => a - b)[rim.length >> 1]!;
  const rays: number[][] = [];
  for (let ray = 0; ray < 24; ray += 1) {
    const [dx, dy] = [Math.cos((ray * Math.PI) / 12), Math.sin((ray * Math.PI) / 12)];
    const along: number[] = [];
    for (let r = 0.5; r < Math.min(far, mid); r += 0.5)
      along.push(grey[Math.floor(mid + dy * r) * side + Math.floor(mid + dx * r)]!);
    rays.push(along);
  }
  const peak = Math.max(sky, ...rays.flat());
  if (peak - sky < 60) return false;
  const bright = sky + 0.4 * (peak - sky);
  const middle = rays.flatMap((along) => along.slice(0, 3));
  return (
    middle.reduce((a, b) => a + b, 0) / middle.length < bright &&
    rays.filter((along) => along.some((v) => v >= bright)).length <= 12
  );
}

/**
 * How wide a star looks in a small square cut from a picture with the star in its middle:
 * across, where it falls to half its brightness. Null when the square holds no star.
 */
export function starWidth(grey: Float32Array, side: number): number | null {
  const rim: number[] = [];
  for (let i = 0; i < side; i += 1) rim.push(grey[i]!, grey[(side - 1) * side + i]!, grey[i * side]!);
  const sky = rim.sort((a, b) => a - b)[rim.length >> 1]!;
  let peak = sky;
  for (const v of grey) peak = Math.max(peak, v);
  if (peak - sky < 12) return null;
  const half = sky + (peak - sky) / 2;
  const mid = side / 2;
  const reach: number[] = [];
  // From the outside in, so the hole in an unfocused star is not taken for its edge.
  for (let ray = 0; ray < 24; ray += 1) {
    const [dx, dy] = [Math.cos((ray * Math.PI) / 12), Math.sin((ray * Math.PI) / 12)];
    let r = mid - 1;
    while (r > 0 && grey[Math.floor(mid + dy * r) * side + Math.floor(mid + dx * r)]! < half) r -= 0.5;
    reach.push(r);
  }
  const width = 2 * reach.sort((a, b) => a - b)[12]!;
  return width > 0 ? width : null;
}
