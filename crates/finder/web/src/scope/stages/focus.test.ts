import { describe, expect, it } from "vitest";
import type { Night } from "../console";
import { sharpest } from "./Focus";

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
