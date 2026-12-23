import { describe, expect, it } from "vitest";
import { nearest } from "./Align";

describe("the star that was tapped", () => {
  const stars: [number, number][] = [
    [100, 100],
    [130, 100],
    [400, 300],
  ];
  it("is the nearest one within a finger of the tap", () => {
    expect(nearest(stars, 112, 101, 40)).toEqual([100, 100]);
    expect(nearest(stars, 118, 101, 40)).toEqual([130, 100]);
  });
  it("is none when the finger missed", () => {
    expect(nearest(stars, 250, 200, 40)).toBeNull();
    expect(nearest([], 100, 100, 40)).toBeNull();
  });
});
