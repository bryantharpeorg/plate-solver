import { describe, expect, it } from "vitest";
import { getNight, noteLook, type Night } from "../console";
import nights from "../test/nights.json";
import { focusSlots, rise, sharpest } from "./Focus";

const with_ = (focus: object) => sharpest({ imaging: { focus } } as unknown as Night);

describe("how sharp the camera was before", () => {
  it("is in the sensor's pixels, whatever the console gives it in", () => {
    expect(with_({ unit: "px", record: { earlier: { value: 6.4, at: 0 } } })).toEqual({
      px: 6.4,
      words: "Your best",
    });
    expect(with_({ unit: "arcsec", arcsec_per_px: 0.5, record: { earlier: { value: 4.6, at: 0 } } })?.px).toBeCloseTo(
      9.2,
    );
  });
  it("prefers tonight's own", () => {
    const record = { tonight: { value: 7, at: 1 }, earlier: { value: 6.4, at: 0 } };
    expect(with_({ unit: "px", record })).toEqual({ px: 7, words: "Earlier tonight" });
  });
  it("is not guessed", () => {
    expect(with_({ unit: "px" })).toBeNull();
    expect(with_({ unit: "arcsec", record: { earlier: { value: 4.6, at: 0 } } })).toBeNull();
  });
});

describe("the ground under the star", () => {
  // The words are written 17 under the line, or 22 in a wide window, and letters hang down another 4.
  it.each([
    ["a phone", { w: 390, h: 464, wide: false }, 17 + 4],
    ["a phone on its side", { w: 490, h: 390, wide: false }, 17 + 4],
    ["a small one on its side", { w: 330, h: 270, wide: false }, 17 + 4],
    ["a laptop", { w: 980, h: 900, wide: true }, 22 + 4],
  ])("leaves room for the words about the best so far, however sharp it gets: %s", (_, box, need) => {
    for (const from of [4, 9, 33, 400])
      expect(rise([from, 3.4], 3.4, null, { ...box, strip: 30, m: 18, beside: false })(3.4)).toBeGreaterThan(need);
  });
});

describe("two stars measured as one", () => {
  const seen = (star: string, ...two: boolean[]) => {
    for (const each of two) noteLook(star, 20, each);
    return getNight().two === star;
  };
  it("takes three pictures of the last six, and then it stays so", () => {
    expect(seen("a", true, true, false, false, false, false)).toBe(false);
    expect(seen("a", true, true)).toBe(false);
    expect(seen("a", true)).toBe(true);
    expect(seen("a", false, false, false, false, false, false)).toBe(true);
  });
  it("is forgotten with another star", () => {
    expect(seen("b", true, true)).toBe(false);
    expect(seen("c", true)).toBe(false);
    expect(seen("b", true, false, true)).toBe(false);
  });
});

describe("the last look over the whole field", () => {
  it("keeps its first photo on show, for the ones after it are of one part and have none to show", () => {
    const { imaging, ...rest } = structuredClone(nights.star) as unknown as Night;
    const scene = (aid: object, preview?: string) => {
      const focus = { ...imaging!.focus, aid: { ...imaging!.focus!.aid, ...aid } };
      const frame = { ...imaging!.frame, preview };
      const n = { ...getNight(), ...rest, now: rest.session!.time, imaging: { ...imaging, focus, frame } } as Night;
      return focusSlots(n).scene;
    };
    const field = { field: true, stage: undefined, star: undefined };
    expect([
      scene({}),
      scene(field),
      scene(field, "/1.jpg"),
      scene(field),
      scene({ ...field, state: "ended" }),
    ]).toEqual(["star", "star", "whole", "whole", "whole"]);
  });
});
