// Whether a target has had its share, read from its own time, photos and nights: the console's rule.
import { describe, expect, it } from "vitest";
import type { PlanItem, PlanView } from "./api";
import { hadItsShare } from "./mosaic";

const item = (more: Partial<PlanItem>) =>
  ({ duration_s: 1200, stacked_s: 0, stacked_subs: 0, done: false, ...more }) as PlanItem;
const list = (nights?: number) =>
  ({ mosaics: [{ request: { mosaic: { columns: 2, rows: 1, ...(nights != null && { nights }) } } }] }) as PlanView;
const panel = { mosaic: 0, number: 1 };

describe("whether a target has had its share", () => {
  it("is so with less than five minutes left of its time, and less than half of it", () => {
    expect(hadItsShare(list(), item({ duration_s: 3600, stacked_s: 3300 }))).toBe(false);
    expect(hadItsShare(list(), item({ duration_s: 3600, stacked_s: 3301 }))).toBe(true);
    // Of a short share, half of it.
    expect(hadItsShare(list(), item({ duration_s: 300, stacked_s: 150 }))).toBe(false);
    expect(hadItsShare(list(), item({ duration_s: 300, stacked_s: 151 }))).toBe(true);
  });

  it("is so with all of its photos", () => {
    const thirty = (stacked_subs: number) => item({ duration_s: null, subs: 30, stacked_subs });
    expect(hadItsShare(list(), thirty(29))).toBe(false);
    expect(hadItsShare(list(), thirty(30))).toBe(true);
  });

  it("goes by the night's share for a mosaic of one night", () => {
    expect(hadItsShare(list(), item({ panel, stacked_s: 1200 }))).toBe(true);
    expect(hadItsShare(list(1), item({ panel, stacked_s: 600 }))).toBe(false);
  });

  it("goes by the nights it had for a mosaic of one night that is carried on, as its first night counts", () => {
    // 900 s of the night before, and tonight's: the console's own numbers, with less than five minutes left throughout.
    const carried = (tonight: number, nights_had: number) => item({ panel, stacked_s: 900 + tonight, nights_had });
    expect(hadItsShare(list(), carried(30, 0.78))).toBe(false);
    expect(hadItsShare(list(), carried(140, 0.87))).toBe(false);
    expect(hadItsShare(list(), carried(160, 1))).toBe(true);
  });

  it("is not so while a photo is left, though the nights it had are rounded up to all of them", () => {
    // The console rounds them to a hundredth: of 300 photos, the last one is less than that.
    const counted = (nights_had: number, left_subs: number, subs = 300) =>
      item({
        panel,
        duration_s: null,
        subs,
        stacked_subs: subs * Math.ceil(nights_had) - left_subs,
        nights_had,
        left_subs,
      });
    expect(hadItsShare(list(), counted(1, 1))).toBe(false);
    expect(hadItsShare(list(), counted(1, 5, 1000))).toBe(false);
    expect(hadItsShare(list(), counted(1, 0))).toBe(true);
    expect(hadItsShare(list(2), counted(2, 1))).toBe(false);
    expect(hadItsShare(list(2), counted(2, 0))).toBe(true);
    // The night's photos are all in, and another night is still to come.
    expect(hadItsShare(list(2), counted(1, 0))).toBe(false);
  });

  it("goes by the nights it had for a mosaic of more than one, not by tonight's time", () => {
    expect(hadItsShare(list(2), item({ panel, stacked_s: 1200 }))).toBe(false);
    expect(hadItsShare(list(2), item({ panel, stacked_s: 1200, nights_had: 1 }))).toBe(false);
    expect(hadItsShare(list(2), item({ panel, stacked_s: 2400, nights_had: 2 }))).toBe(true);
  });
});
