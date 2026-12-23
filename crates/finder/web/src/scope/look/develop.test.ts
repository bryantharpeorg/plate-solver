import { describe, expect, it } from "vitest";
import { curve, levels } from "./develop";

/** Pixels by grey: mostly sky, then a few stars. */
const picture = (sky: number, stars: [grey: number, pixels: number][]) => {
  const counts = new Array<number>(256).fill(0);
  counts[sky] = 300_000;
  for (const [grey, pixels] of stars) counts[grey]! += pixels;
  return counts;
};

describe("the finder camera's picture", () => {
  it("keeps the sky black and lifts a faint star until it shows", () => {
    const to = curve(
      levels(
        picture(4, [
          [12, 600],
          [250, 40],
        ]),
      ),
    );
    expect(to[4]).toBe(0);
    expect(to[5]).toBe(0);
    expect(to[12]).toBeGreaterThan(20);
    expect(to[250]).toBe(255);
  });

  it("does not blow up the noise of a picture with no stars in it", () => {
    const to = curve(levels(picture(9, [[11, 9000]])));
    expect(to[9]).toBe(0);
    expect(to[11]).toBeLessThan(20);
  });

  it("copes with a bright sky, as under the Moon", () => {
    const to = curve(levels(picture(90, [[200, 900]])));
    expect(to[90]).toBe(0);
    expect(to[120]).toBeGreaterThan(70);
    expect(to[200]).toBe(255);
  });
});
