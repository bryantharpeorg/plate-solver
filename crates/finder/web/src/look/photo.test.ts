import { describe, expect, it } from "vitest";
import { cover, onto, transform, under } from "./Photo";

const PHONE = { w: 390, h: 452, wide: false };
const LAPTOP = { w: 1000, h: 900, wide: true };
/** The finder camera's, in its own pixels. */
const [W, H] = [1456, 1088];
const ANGLES = [0, 90, 137, -60, 180, 23];

describe("a picture that is turned the right way up", () => {
  it.each(ANGLES)("fills the window to its corners at %s°, wherever its point is", (angle) => {
    for (const box of [PHONE, LAPTOP])
      for (const zoom of [1, 1.35])
        for (const point of [
          [0.5, 0.5],
          [0.1, 0.9],
          [0.98, 0.02],
        ] as [number, number][]) {
          const at = cover(box, { angle, zoom, point })(W, H);
          for (const [x, y] of [
            [0, 0],
            [box.w, 0],
            [0, box.h],
            [box.w, box.h],
          ] as const) {
            const [px, py] = under(at, x, y);
            expect(px).toBeGreaterThan(-0.01);
            expect(px).toBeLessThan(W + 0.01);
            expect(py).toBeGreaterThan(-0.01);
            expect(py).toBeLessThan(H + 0.01);
          }
        }
  });

  it("is no larger than that takes", () => {
    expect(cover(PHONE, {})(W, H).s).toBeCloseTo(452 / 1088, 6);
    expect(cover(PHONE, { angle: 90 })(W, H).s).toBeCloseTo(390 / 1088, 6);
    expect(cover(PHONE, { angle: 137 })(W, H).s).toBeCloseTo((390 * 0.682 + 452 * 0.7314) / 1088, 3);
  });

  it.each(ANGLES)("keeps its point where it is wanted at %s°", (angle) => {
    const at = cover(PHONE, { angle, zoom: 1.35, point: [0.52, 0.47] })(W, H);
    const [x, y] = onto(at, 0.52 * W, 0.47 * H);
    // The middle of what is left under the steps.
    expect([x, y]).toEqual([expect.closeTo(195, 6), expect.closeTo(60 + 392 / 2, 6)]);
  });

  it("is turned about its own corner, as the browser does it", () => {
    // A quarter turn to the right: what was on top is on the right now, and what was on the left is on top.
    const at = cover(PHONE, { angle: 90 })(W, H);
    expect(transform(at)).toMatch(/^translate\(.*px\) rotate\(90deg\) scale\(.*\)$/);
    const [middle, top, left] = [onto(at, W / 2, H / 2), onto(at, W / 2, 0), onto(at, 0, H / 2)];
    expect([top[0] - middle[0], top[1] - middle[1]]).toEqual([expect.closeTo(195, 6), expect.closeTo(0, 6)]);
    expect(left[0] - middle[0]).toBeCloseTo(0, 6);
    expect(left[1]).toBeLessThan(middle[1]);
  });

  it("lies as it did where nobody turned it", () => {
    const at = cover(PHONE, { zoom: 1.35, point: [0.3, 0.6] })(W, H);
    expect(transform(at)).not.toContain("rotate");
    expect(onto(at, 100, 200)).toEqual([expect.closeTo(at.x + 100 * at.s, 6), expect.closeTo(at.y + 200 * at.s, 6)]);
  });
});
