// What the page asks the console about how a mosaic would lie, the size it says, and how many panels it proposes.
import { describe, expect, it } from "vitest";
import type { MosaicAnswer } from "./api";
import { latest, proposal, question, sizeOf } from "./laid";
import { gridFor, type Grid } from "./mosaic";
import { SIGHTS } from "./sky/sights";

/** Arcminutes across and down, as the camera of the console's tests frames them. */
const FRAME: [number, number] = [45.1, 30.1];
const sight = (id: string) => SIGHTS.find((s) => s.id === id)!;
const sides = (id: string, angle: number, step: [number, number], frame = FRAME) => {
  const { columns, rows } = gridFor(sight(id), { angle, step, fixed: false }, frame);
  return [columns, rows];
};

describe("the size of a mosaic", () => {
  it("is in arcminutes below two degrees, and both sides in degrees from there on", () => {
    expect(sizeOf([80.2, 23.3])).toBe("80′ × 23′");
    expect(sizeOf([57, 57])).toBe("57′ × 57′");
    expect(sizeOf([160.4, 69.9])).toBe("2.7° × 1.2°");
    // By the longer side, whichever that is.
    expect(sizeOf([69.9, 160.4])).toBe("1.2° × 2.7°");
    expect(sizeOf([119.4, 30])).toBe("119′ × 30′");
  });
});

describe("how many panels a target takes", () => {
  it("is what it was for the squares of 19′ that are laid while the angle is unknown", () => {
    expect(["M42", "M1", "M33", "M8"].map((id) => sides(id, 0, [19, 19]))).toEqual([
      [3, 3],
      [3, 3],
      [2, 3],
      [2, 1],
    ]);
    // Every one of them, against the page's rule of before this: n × 19′ and what a square's diagonal adds.
    const before = (size: number) => Math.min(4, Math.max(1, Math.ceil((size * 0.88) / 19 - (Math.SQRT2 - 1))));
    for (const s of SIGHTS) {
      const turn = ((s.pa ?? 0) * Math.PI) / 180;
      const round = s.pa == null ? Math.sqrt(s.size[0] * s.size[1]) : null;
      const across = before(round ?? Math.hypot(s.size[0] * Math.sin(turn), s.size[1] * Math.cos(turn)));
      const down = before(round ?? Math.hypot(s.size[0] * Math.cos(turn), s.size[1] * Math.sin(turn)));
      expect(sides(s.id, 0, [19, 19], [45, 30]), s.id).toEqual(across * down < 2 ? [3, 3] : [across, down]);
    }
  });

  it("goes by the cell along the frame's own sides", () => {
    // Across 38.8′ and down 18.7′, the frame's up at 45°.
    expect(sides("M42", 45, [38.8, 18.7])).toEqual([2, 3]);
    // It fits one frame, so it gets its surroundings.
    expect(sides("M1", 45, [38.8, 18.7])).toEqual([3, 3]);
    // Long and lying along the frame's down side at 23°, then along its across side a quarter turn on.
    expect(sides("M33", 23, [19, 19])).toEqual([2, 3]);
    expect(sides("M33", 113, [19, 19])).toEqual([3, 2]);
  });
});

describe("what the console is asked", () => {
  const grid: Grid = { around: "IC 1396A", columns: 2, rows: 3, less: {}, step: 0 };
  const T = 1_797_990_000;

  it("names the mosaic and its times, to five minutes", () => {
    expect(question(grid, T + 149, T + 3600 + 151)).toBe(
      `/api/imaging/plan/mosaic?target=IC%201396A&columns=2&rows=3&from=${T}&until=${T + 3900}`,
    );
    expect(question(grid, T + 150)).toBe(`/api/imaging/plan/mosaic?target=IC%201396A&columns=2&rows=3&from=${T + 300}`);
    // The console takes no time that ends where it begins.
    expect(question(grid, T, T + 60)).toContain(`&from=${T}&until=${T + 300}`);
  });

  const answer = (columns: number, rows: number, step: number, more: Partial<MosaicAnswer> = {}): MosaicAnswer => ({
    target: "M42",
    columns,
    rows,
    from: T,
    until: T + 3600,
    grid: { angle_deg: 40, step_arcmin: [step, step], fixed: false },
    covers_arcmin: [columns * step, rows * step],
    ...more,
  });
  const m42 = (columns: number, rows: number): Grid => ({ around: "M42", columns, rows, less: {}, step: 0 });

  it("is answered by the latest of each kind", () => {
    const kept = {
      [question(m42(2, 1), T)]: answer(2, 1, 30),
      [question(m42(3, 3), T, T + 3600)]: answer(3, 3, 20),
      [question(m42(2, 1), T, T + 600)]: answer(2, 1, 25),
      [question({ ...m42(2, 1), around: "M31" }, T)]: answer(2, 1, 10, { target: "M31" }),
    };
    // Without an end it is the one the panels are counted from.
    expect(proposal(kept, "M42")?.grid.step_arcmin).toEqual([30, 30]);
    expect(proposal(kept, "M51")).toBeUndefined();
    // For a size, only one that was given for a grid of those columns and rows.
    expect(latest(kept, m42(2, 1))?.grid.step_arcmin).toEqual([25, 25]);
    expect(latest(kept, m42(3, 3))?.grid.step_arcmin).toEqual([20, 20]);
    expect(latest(kept, m42(3, 2))).toBeUndefined();
  });
});
