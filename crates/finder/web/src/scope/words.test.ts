import { describe, expect, it } from "vitest";
import { celsius, clock, coordinate, figure, hour, minutes, onNight, sentence, shutter, tied, whenKept } from "./words";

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

  it("is said of what happened in it too, with its year once it could be taken for one of this winter", () => {
    const now = at(22, 19);
    expect(
      [at(22, 18), at(21, 20), at(19, 20), at(2, 20), at(2, 20) - 365 * 86_400].map((t) => onNight(t, now)),
    ).toEqual(["earlier tonight", "last night", "on Saturday", "on December 2", "on December 2, 2025"]);
  });
});

describe("a sentence from the server", () => {
  it.each([
    ["the scope node is not connected", "The telescope's computer is not connected."],
    ["this scope node has no imaging camera", "The telescope's computer has no imaging camera."],
    ["the imaging camera is not answering: timed out", "The camera is silent. Check its USB cable and its 12 V."],
    ["the imaging camera is held by the focus aid", "Something else has the camera just now. Let that finish first."],
    [
      "no path keeps clear of the Sun guard, minimum altitude and cable wind",
      "That would twist its cable or pass too near the Sun. Turn it back round by hand first.",
    ],
    ["approach would go below the minimum altitude", "That's lower than it goes. The limit is set with your place."],
    ["target is below the minimum altitude at arrival", "That's lower than it goes. The limit is set with your place."],
    [
      "the telescope is too near the zenith: nudges stop at 88° altitude",
      "That's too near straight up for a small step.",
    ],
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
    ["1/2", 0.5],
    ["1/10 s", 0.1],
    ["1 / 4", 0.25],
    ["", null],
    ["soon", null],
    ["1/0", null],
  ])("%s", (typed, is) => expect(figure(typed)).toBe(is));
});

describe("an hour, as somebody types it", () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 22, h, m).getTime() / 1000;
  const NOW = at(20, 55);

  it.each([
    // The pad for numbers has digits and a point.
    ["1105", at(23, 5)],
    ["150", at(25, 50)],
    ["2", at(26)],
    ["11.05", at(23, 5)],
    ["11,05", at(23, 5)],
    // A keyboard has everything.
    ["11:05", at(23, 5)],
    ["2305", at(23, 5)],
    ["1:50 am", at(25, 50)],
    ["11 p.m.", at(23)],
    ["0:30", at(24, 30)],
    ["24", at(24)],
    // Eight o'clock is past, and the next one is in the morning.
    ["8", at(32)],
    ["8 pm", at(44)],
    // Half typed, it says already what it is going to be.
    ["11:", at(23)],
    ["11:0", at(23)],
    ["11:3", at(23, 30)],
  ])("%s", (typed, is) => expect(hour(typed, NOW)).toBe(is));

  it.each(["", "25", "1175", "soon", "13 pm", "-2", "11:055"])("%s is none", (typed) =>
    expect(hour(typed, NOW)).toBeNull(),
  );

  it("is the next one to come, also late in the night", () => {
    expect(clock(hour("150", at(25))!)).toMatch(/^1:50.AM$/);
    expect(hour("150", at(25))).toBe(at(25, 50));
    expect(hour("150", at(26))).toBe(at(37, 50));
  });
});

describe("how long a photo is open", () => {
  it.each([
    [0.5, "1/2 s"],
    [0.1, "1/10 s"],
    [1 / 3, "1/3 s"],
    // No photographer would call it a part of a second.
    [0.3, "0.3 s"],
    [1, "1 s"],
    [7.5, "7.5 s"],
    [1.875, "1.88 s"],
    [12.5, "12.5 s"],
  ])("%s", (seconds, said) => expect(shutter(seconds)).toBe(said));
});

it("a line never breaks between a number and its unit", () =>
  expect(tied("You have them for 3 and 12.5 s photos, at −10 °C.")).toBe(
    "You have them for 3 and 12.5\u00a0s photos, at −10\u00a0°C.",
  ));

it("a temperature has a real minus sign", () => expect([celsius(-9.7), celsius(4)]).toEqual(["−10 °C", "4 °C"]));

describe("a length of time as somebody types it", () => {
  it.each([
    ["90", 90],
    ["90 min", 90],
    ["1 h 30", 90],
    ["1h30m", 90],
    ["1:30", 90],
    ["1.5 h", 90],
    ["1,5 h", 90],
    ["2 h", 120],
    ["2 hours", 120],
    ["", null],
    ["until dawn", null],
  ])("%s", (typed, is) => expect(minutes(typed)).toBe(is));
});
