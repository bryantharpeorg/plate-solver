import { describe, expect, it } from "vitest";
import { coordinate, figure, sentence, whenKept } from "./words";

describe("reading a place as people type it", () => {
  it.each([
    ["40.7", 40.7],
    [" -74 ", -74],
    ["−74.0", -74],
    ["74 W", -74],
    ["74.5° w", -74.5],
    ["-74 W", -74],
    ["33,9 S", -33.9],
    ["+12.25E", 12.25],
  ])("%s", (text, degrees) => expect(coordinate(text, 180)).toBeCloseTo(degrees, 6));

  it("takes nothing for an answer when it is not one", () => {
    for (const text of ["", "north", "40.7.1", "40 42 51", "-", "181"]) expect(coordinate(text, 180)).toBeNull();
    expect(coordinate("91", 90)).toBeNull();
  });
});

describe("the night something was kept from", () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 30).getTime() / 1000;
  it.each([
    [at(22, 19), at(22, 23), "earlier tonight"],
    // The small hours belong to the evening before, and so does the breakfast after them.
    [at(22, 19), at(23, 4), "earlier tonight"],
    [at(22, 6), at(22, 17), "last night"],
    [at(21, 20), at(22, 19), "last night"],
    [at(19, 20), at(22, 19), "Saturday"],
    [at(2, 20), at(22, 19), "Dec 2"],
  ])("%#", (from, now, when) => {
    expect(whenKept(from, now)).toBe(when);
  });
});

describe("a sentence from the server", () => {
  it.each([
    ["the scope node is not connected", "The telescope's computer is not connected."],
    ["this scope node has no imaging camera", "The telescope's computer has no imaging camera."],
    ["the imaging camera is not answering: timed out", "The camera is silent. Check its USB cable and its 12 V."],
    ["the imaging camera is held by the focus aid", "Something else has the camera just now. Let that finish first."],
    ["The Sun is up.", "The Sun is up."],
    ["  ", ""],
  ])("%s", (said, shown) => expect(sentence(said)).toBe(shown));
});

describe("a number as somebody types it", () => {
  it.each([
    ["12.5", 12.5],
    ["12,5 s", 12.5],
    [" 45 min", 45],
    [".5", 0.5],
    ["\u221210 °C", -10],
    ["-10", -10],
    ["", null],
    ["soon", null],
  ])("%s", (typed, is) => expect(figure(typed)).toBe(is));
});
