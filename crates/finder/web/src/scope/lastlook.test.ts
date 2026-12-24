import { describe, expect, it } from "vitest";
import type { ImagingFocusAid } from "../api";
import type { Facts } from "./guide";
import { lastLook, lastLookView, looking, overField } from "./lastlook";

const NOW = 1_797_990_000;
const facts = (aid: Partial<ImagingFocusAid>, more: Partial<Facts> = {}) =>
  ({
    now: NOW,
    imaging: { focus: { aid: { state: "running", since: 1, exposure_ms: 1000, ...aid } } },
    ...more,
  }) as Facts;

describe("the last look over the whole field", () => {
  it("counts down by how long the photos are, and says so when it takes longer", () => {
    const says = (exposure_ms: number, after: number) =>
      lastLookView({ of: 1, from: NOW }, exposure_ms, NOW + after).line;
    expect([0, 0.9, 2, 9, 11].map((after) => says(1000, after))).toEqual([
      "About 10 s.",
      "About 10 s.",
      "About 5 s.",
      "About 5 s.",
      "It takes a few more photos.",
    ]);
    expect([0, 4, 6, 16, 26, 33, 40].map((after) => says(5000, after))).toEqual([
      "About 30 s.",
      "About 30 s.",
      "About 25 s.",
      "About 15 s.",
      "About 5 s.",
      "About 5 s.",
      "It takes a few more photos.",
    ]);
  });

  it("says where a night's list goes on after it", () => {
    const line = (after: number) => lastLookView({ of: 1, from: NOW, here: true, on: true }, 1000, NOW + after).line;
    expect([line(0), line(11)]).toEqual([
      "About 10 s. Then the night goes on.",
      "It takes a few more photos. Then the night goes on.",
    ]);
  });

  it("begins when the star is let go of, before the console has said a word about it", () => {
    const look = { of: 1, from: NOW };
    expect(lastLook(facts({ stage: "fine" }))).toBeNull();
    expect(lastLook(facts({ stage: "fine" }, { look }))).toEqual(look);
    // Without a star there is nothing to look back on, and it ends at once.
    expect(lastLook(facts({ stage: "rough" }, { look }))).toBeNull();
    expect(lastLook(facts({ state: "ended", field: true }, { look }))).toBeNull();
  });

  it("is seen on a phone that has not let go of anything, and counted from when it first heard of it", () => {
    const at = facts({ field: true });
    expect([overField(at), lastLook(at)]).toEqual([true, { of: 1, from: NOW }]);
    const later = { ...at, look: looking(at), now: NOW + 8 };
    expect(looking(later)).toEqual({ of: 1, from: NOW });
    expect(looking(facts({ state: "ended", field: true }, { look: later.look }))).toBeNull();
    // Another focusing is another matter.
    expect(looking(facts({ since: 2 }, { look: later.look }))).toBeNull();
  });
});
