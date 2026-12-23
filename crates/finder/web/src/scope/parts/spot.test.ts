// How wide the finder's stars are read, on made-up pictures of a sky that is as uneven as the real one.
import { describe, expect, it } from "vitest";
import { clearly, even, pick, spots, type Spot } from "./spot";

const [W, H] = [640, 480];
interface Star {
  x: number;
  y: number;
  /** Across, in the picture's pixels: an even disc, as a lens draws a star that is out of focus. */
  width: number;
  /** In greys over the sky. */
  light: number;
  /** Bright in the middle and fading outwards, as a star is that is only a little soft. The width is at half of it. */
  fading?: boolean;
}

/** The same grain every time, so that a test that passes goes on passing. */
const GRAIN = (() => {
  let s = 7;
  const roll = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Float64Array.from({ length: W * H }, () => (roll() + roll() + roll() + roll() - 2) * 1.7);
})();

function sky(stars: Star[], { ground = 30, slope = 12, grain = 1.5, more = (_: number[]) => {} } = {}) {
  const light = Array.from({ length: W * H }, (_, i) => {
    const [x, y] = [i % W, Math.floor(i / W)];
    return ground + (slope * x) / W + (slope * y) / H / 2 + grain * GRAIN[i]!;
  });
  for (const s of stars) {
    const r = s.fading ? 1.6 * s.width : s.width / 2;
    const share = (d: number) => (s.fading ? 2 ** -(((2 * d) / s.width) ** 2) : Math.min(1, Math.max(0, r + 0.5 - d)));
    for (let y = Math.max(0, Math.floor(s.y - r - 1)); y <= Math.min(H - 1, s.y + r + 1); y += 1)
      for (let x = Math.max(0, Math.floor(s.x - r - 1)); x <= Math.min(W - 1, s.x + r + 1); x += 1)
        light[y * W + x]! += s.light * share(Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y));
  }
  more(light);
  return Uint8ClampedArray.from(light);
}

const found = (grey: Uint8ClampedArray, last: Spot | null = null) => pick(spots(even(grey, W, H), grey), last);
const at = (x: number, y: number, width: number, light: number): Star => ({ x, y, width, light });
const fading = (x: number, y: number, width: number, light: number): Star => ({
  ...at(x, y, width, light),
  fading: true,
});

describe("a soft star", () => {
  it("is measured from a few pixels across to a third of the picture", () => {
    for (const width of [8, 14, 30, 60, 110, 160]) {
      // The wider it is, the thinner its light.
      const s = found(sky([at(300, 230, width, Math.min(120, 5 + 9000 / width ** 2))]))!;
      expect(s.width / width).toBeGreaterThan(0.9);
      expect(s.width / width).toBeLessThan(1.12);
      expect(Math.hypot(s.x - 300, s.y - 230)).toBeLessThan(2 + width / 20);
    }
  });

  it("is found at three greys above a sky that is brighter to one side", () => {
    const s = found(sky([at(420, 160, 70, 3)], { slope: 40 }))!;
    expect(Math.abs(s.width - 70)).toBeLessThan(9);
  });

  it("is not seen where there is none", () => {
    expect(found(sky([]))).toBeNull();
    expect(found(sky([], { ground: 0, slope: 0, grain: 0 }))).toBeNull();
    // Single bright pixels are the sensor's own, and a branch or a wire is no star.
    const faults = (light: number[]) => {
      for (let i = 0; i < 60; i += 1) light[(i * 5077 + 333) % (W * H)]! += 90;
      for (let x = 40; x < 600; x += 1) for (let k = 0; k < 9; k += 1) light[(200 + (x >> 3) + k) * W + x]! += 60;
    };
    expect(found(sky([], { more: faults }))).toBeNull();
  });

  it("is not measured where the picture's edge cuts it, or as good as cuts it", () => {
    expect(found(sky([at(6, 240, 60, 40)]))).toBeNull();
    expect(found(sky([fading(W - 19, 240, 34, 90)]))).toBeNull();
    expect(found(sky([fading(W - 27, 240, 34, 90)]))!.width / 34).toBeCloseTo(1, 0);
  });

  it("is as wide when it is bright as when it is faint", () => {
    const widths = [110, 40, 12, 5].map((light) => found(sky([fading(300, 230, 40, light)]))!.width);
    expect(Math.max(...widths) / 40).toBeLessThan(1.15);
    expect(Math.min(...widths) / 40).toBeGreaterThan(0.95);
    expect(Math.max(...widths) / Math.min(...widths)).toBeLessThan(1.08);
  });
});

describe("the star to go by", () => {
  it("is one that is not blown out, which looks wider than it is", () => {
    const s = found(sky([at(200, 200, 34, 300), at(420, 120, 24, 90), at(480, 330, 24, 70), at(110, 380, 24, 50)]))!;
    expect(Math.abs(s.width - 24)).toBeLessThan(2);
    expect(s.full).toBe(false);
  });

  it("is not a blown out one a second time, measured round its foot", () => {
    for (const light of [500, 900, 2000]) {
      const stars = [
        fading(185, 400, 20, light),
        fading(60, 60, 20, 45),
        fading(420, 120, 20, 30),
        fading(480, 330, 20, 24),
      ];
      const all = spots(even(sky(stars), W, H), sky(stars));
      expect(all.filter((s) => Math.hypot(s.x - 185, s.y - 400) < 30)).toHaveLength(1);
      expect(Math.abs(pick(all, null)!.width - 20)).toBeLessThan(3);
    }
  });

  it("is not two that have run together, unless they are hardly wider than one", () => {
    for (const [dx, dy] of [
      [10, 4],
      [22, 12],
      [34, 8],
    ] as const) {
      const pair = [at(200, 200, 40, 60), at(200 + dx, 200 + dy, 40, 60)];
      const s = found(sky([...pair, at(420, 120, 40, 40), at(480, 330, 40, 30)]))!;
      expect(s.width / 40).toBeGreaterThan(0.9);
      expect(s.width / 40).toBeLessThan(1.2);
    }
  });

  it("is the one that rises higher, where two have about as much light: the other is several run together", () => {
    const three = [fading(420, 200, 50, 4), fading(455, 212, 50, 4), fading(430, 235, 50, 3)];
    const s = found(sky([fading(180, 240, 50, 9), ...three], { slope: 4 }))!;
    expect(s.x).toBeLessThan(200);
    expect(Math.abs(s.width / 50 - 1)).toBeLessThan(0.12);
  });

  it("is not left for a wider one that nothing else agrees with", () => {
    const [one, two] = [
      [160, 240],
      [440, 200],
    ] as const;
    const single = (light: number) => fading(...one, 40, light);
    const pair = (light: number) => [fading(...two, 40, light), fading(two[0] + 26, two[1] + 14, 40, light)];
    const first = found(sky([single(9), ...pair(3)]))!;
    expect(first.x).toBeLessThan(180);
    // The two run together shine up, and are now the brightest there is.
    expect(found(sky([single(6), ...pair(6)]), first)!.x).toBeLessThan(180);
    // Others that agree on another width are worth more.
    const agree = [at(300, 90, 26, 30), at(300, 400, 26, 28), at(560, 330, 26, 26)];
    expect(Math.abs(found(sky([single(6), ...agree]), first)!.width - 26)).toBeLessThan(2);
  });

  it("stays the same one while others come out as bright", () => {
    const first = found(sky([at(200, 200, 30, 60), at(420, 120, 30, 40)]))!;
    expect(first.x).toBeLessThan(210);
    // It has drifted a little, and thin cloud has taken some of its light.
    const next = found(sky([at(209, 204, 26, 45), at(429, 124, 26, 55)]), first)!;
    expect(Math.abs(next.x - 209)).toBeLessThan(3);
    // Once it has gone, the brightest is as good as any.
    expect(Math.abs(found(sky([at(429, 124, 26, 55)]), next)!.x - 429)).toBeLessThan(3);
  });
});

it("reads one width for the whole field while its brightest star drifts out and nobody turns", () => {
  let last: Spot | null = null;
  // On its way the picture's edge cuts first its foot, and then what its width is measured by.
  const widths = [606, 614, 616, 622, 628].map((x) => {
    const field = [fading(x, 440, 35, 60), fading(x - 160, 40, 35, 9), fading(x - 40, 130, 35, 5)];
    last = found(sky([...field, fading(x - 330, 410, 35, 5)]), last)!;
    return last.width;
  });
  expect(Math.max(...widths) / Math.min(...widths)).toBeLessThan(1.12);
});

describe("the picture that is shown", () => {
  it("has a star of three greys stand out on a black sky", () => {
    const grey = sky([at(300, 230, 70, 3)], { slope: 30 });
    const level = even(grey, W, H);
    const shown = clearly(level, pick(spots(level, grey), null));
    expect(shown[230 * W + 300]).toBeGreaterThan(170);
    const beside = [at(60, 60, 0, 0), at(560, 60, 0, 0), at(60, 420, 0, 0), at(560, 420, 0, 0)];
    for (const { x, y } of beside) expect(shown[y * W + x]).toBeLessThan(40);
  });

  it("has no grain and no stripes in a star that is hardly there", () => {
    const grey = sky([fading(300, 230, 60, 2)]);
    const level = even(grey, W, H);
    const shown = clearly(level, pick(spots(level, grey), null));
    const inside = Array.from({ length: 40 * 40 }, (_, i) => (210 + Math.floor(i / 40)) * W + 280 + (i % 40));
    const steps = inside.map((p) => Math.abs(shown[p - 1]! + shown[p + 1]! - 2 * shown[p]!));
    expect(Math.min(...inside.map((p) => shown[p]!))).toBeGreaterThan(60);
    expect(steps.reduce((a, b) => a + b, 0) / steps.length).toBeLessThan(1);
  });

  it("is dark, and not a snow of grain, where no star is found", () => {
    const grey = sky([]);
    const shown = clearly(even(grey, W, H), null);
    expect(shown.reduce((a, b) => a + b, 0) / shown.length).toBeLessThan(6);
  });
});
