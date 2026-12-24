// How large the camera's frame, or a mosaic's panels, are drawn on the map.
import { expect, it } from "vitest";
import { placed } from "./Chart";

it.each([
  ["nothing larger behind it", 0],
  ["a large target behind it", 200],
])("is drawn as large as the map lets it, and on the lowest not at all, with %s", (_, behind) => {
  const high = (h: number) => {
    const box = { w: 320, h, strip: 30, m: 18, wide: false, beside: false };
    return placed(box, 50, [90, 60], behind, (full) => full * 0.36).h;
  };
  expect([60, 100, 132].map(high)).toEqual([0, 0, 0]);
  expect(high(152)).toBeGreaterThan(0);
  expect(high(200)).toBeGreaterThan(high(152));
});
