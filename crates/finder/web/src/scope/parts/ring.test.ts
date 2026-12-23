import { describe, expect, it } from "vitest";
import { findRing, starWidth } from "./ring";

/** A picture of rings on a noisy sky that brightens to one side, as the camera's do. */
function sky(w: number, h: number, rings: { x: number; y: number; width: number; light: number; hole?: number }[]) {
  const grey = new Float32Array(w * h);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      let v = 20 + 10 * (1 - x / w) + 5 * (random() + random() + random() - 1.5);
      for (const ring of rings) {
        const r = Math.hypot(x + 0.5 - ring.x, y + 0.5 - ring.y);
        if (r <= ring.width / 2 && r >= ((ring.hole ?? 0.3) * ring.width) / 2) v += ring.light;
      }
      grey[y * w + x] = Math.min(255, v);
    }
  return grey;
}

describe("a star far out of focus", () => {
  it.each([60, 34, 18, 9])("is measured to a pixel or two when %i px wide", (width) => {
    const ring = findRing(sky(412, 273, [{ x: 165, y: 150, width, light: 90 }]), 412, 273)!;
    expect(Math.abs(ring.width - width)).toBeLessThanOrEqual(2);
    expect(Math.hypot(ring.x - 165, ring.y - 150)).toBeLessThan(1.5);
  });

  it("picks the brightest of several", () => {
    const grey = sky(412, 273, [
      { x: 90, y: 80, width: 30, light: 40 },
      { x: 280, y: 180, width: 30, light: 110 },
    ]);
    expect(findRing(grey, 412, 273)!.x).toBeCloseTo(280, -1);
  });

  it("says nothing about an empty sky, or a ring the edge cuts", () => {
    expect(findRing(sky(412, 273, []), 412, 273)).toBeNull();
    expect(findRing(sky(412, 273, [{ x: 6, y: 120, width: 40, light: 90 }]), 412, 273)).toBeNull();
  });
});

describe("a star close up", () => {
  /** A soft round star, blown out in the middle as a bright one is, in a square 96 across. */
  const star = (spread: number, light: number, hole = 0) =>
    Float32Array.from({ length: 96 * 96 }, (_, i) => {
      const r = Math.hypot((i % 96) + 0.5 - 48, Math.floor(i / 96) + 0.5 - 48);
      return Math.min(255, 14 + (r < hole ? 0 : light * Math.exp(-(r * r) / (2 * spread * spread))));
    });

  it("is measured where it falls to half its brightness", () => {
    expect(starWidth(star(8, 200), 96)).toBeCloseTo(2 * 8 * Math.sqrt(2 * Math.LN2), -0.5);
  });

  it("looks wider the more it is blown out, and its hole does not count", () => {
    expect(starWidth(star(8, 2000), 96)!).toBeGreaterThan(30);
    expect(starWidth(star(14, 220, 6), 96)!).toBeGreaterThan(24);
  });

  it("is nothing on an empty sky", () => {
    expect(starWidth(new Float32Array(96 * 96).fill(20), 96)).toBeNull();
  });
});
