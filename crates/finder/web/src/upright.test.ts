import { describe, expect, it } from "vitest";
import { upright, type Up } from "./upright";

const from = (deg: number | null): Up => ({ deg, other: false });
/** Where up is taken to be after these reports, one after another. */
const after = (deg: number | null, reports: (number | undefined)[], height = 40) =>
  reports.reduce((up, said) => upright(up, said, height), from(deg)).deg;

describe("which way is up in the finder's picture", () => {
  it("is what the first match says, and what two in a row say that differ from it", () => {
    expect(after(null, [137])).toBe(137);
    expect(after(137, [139.5])).toBe(137);
    expect(after(137, [139.5, 139.6])).toBe(139.6);
    // One of them is not enough, however often that happens.
    expect(after(137, [40, 137, 40, 137.4, 40])).toBe(137);
  });

  it("stays while it is nearly the same, also across the picture's own top", () => {
    expect(after(137, [138.9, 138.9, 135.2, 135.2])).toBe(137);
    expect(after(359.2, [0.9, 0.9])).toBe(359.2);
    expect(after(359.2, [1.4, 1.4])).toBe(1.4);
  });

  it("stays while nothing matches", () => {
    expect(after(137, [undefined, undefined, undefined])).toBe(137);
    expect(after(null, [undefined])).toBeNull();
  });

  it("stays near overhead, where it turns with every touch", () => {
    expect(after(137, [220, 221, 222], 81)).toBe(137);
    expect(after(137, [220, 221, 222], 79)).toBe(221);
    // Anything is better than nothing.
    expect(after(null, [220], 85)).toBe(220);
  });
});
