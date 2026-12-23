import { describe, expect, it } from "vitest";
import { between, findRing, starWidth } from "./ring";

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

describe("where the console measures a star", () => {
  /** A square six star widths across, so a width is 16 cells, with the place the console gave in the middle. */
  const square = (light: (x: number, y: number) => number) =>
    Float32Array.from({ length: 96 * 96 }, (_, i) =>
      Math.min(255, 14 + ((i * 7919) % 9) + light((i % 96) + 0.5 - 48, Math.floor(i / 96) + 0.5 - 48)),
    );
  const star =
    (x: number, y: number, light: number, spread = 3) =>
    (X: number, Y: number) =>
      light * Math.exp(-((X - x) ** 2 + (Y - y) ** 2) / (2 * spread * spread));
  const all =
    (...lights: ((x: number, y: number) => number)[]) =>
    (x: number, y: number) =>
      lights.reduce((sum, light) => sum + light(x, y), 0);

  it.each([
    ["two alike", all(star(-8, 0, 200), star(8, 1, 190))],
    ["a bright one and its fainter neighbour", all(star(-7, 5, 230), star(12, -9, 130))],
    ["three", all(star(-9, 6, 200), star(10, 8, 150), star(3, -11, 170))],
  ])("can be between %s", (_, light) => {
    expect(between(square(light), 96, 24)).toBe(true);
  });

  const ring = (light: (turn: number) => number) => (x: number, y: number) => {
    const r = Math.hypot(x, y);
    return r > 4 && r < 12 ? light(Math.atan2(y, x)) : 0;
  };
  it.each([
    ["a sharp star", star(0, 0, 230, 4)],
    ["a soft one, a little off its place", star(3, -2, 160, 8)],
    ["a star far out of focus, with its hole", ring(() => 150)],
    ["one that is brighter to one side", ring((turn) => 130 + 80 * Math.cos(turn))],
    ["one that the wind drew out", (x: number, y: number) => (Math.abs(x) < 22 && Math.abs(y - x / 3) < 4 ? 180 : 0)],
    ["a galaxy", all(star(0, 0, 160, 2), star(0, 0, 60, 14))],
    ["a faint star, and a bright one too far off to be measured with it", all(star(0, 0, 80), star(33, 10, 240))],
    ["nothing but the sky", () => 0],
  ])("is not between two for %s", (_, light) => {
    expect(between(square(light), 96, 24)).toBe(false);
  });
});
