// The names in a night of several, and the dot that marks now.
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { skyline, SkylineMarks, type Piece } from "./skyline";

const site = { lat: 40, lon: -75 };
const box = { w: 390, h: 300, strip: 30, m: 18, wide: false, beside: false };
const from = Date.UTC(2026, 11, 23, 1) / 1000;
const span: [number, number] = [from, from + 10 * 3600];
/** As high all night as it gets: the pole's own neighbour. */
const night = (hours: number): Piece[] => [
  { id: "NGC 7000", from, to: from + hours * 3600, at: { ra: 38, dec: 88 } },
  { id: "M81", from: from + hours * 3600, to: span[1], at: { ra: 38, dec: 88 } },
];
const drawn = (pieces: Piece[], picked: string, now = from) => {
  const { container } = render(
    <svg>
      <SkylineMarks
        box={box}
        span={span}
        pieces={pieces}
        edge={skyline(pieces, site, span)}
        picked={picked}
        now={now}
      />
    </svg>,
  );
  return container;
};
const names = (hours: number, picked: string) =>
  [...drawn(night(hours), picked).querySelectorAll("text")]
    .map((t) => t.textContent)
    .filter((t) => /^(NGC|M)\b|^M\d/.test(t!));

it("writes a name only where the whole of it fits", () => {
  // Eight letters at 13.5 px are 67 wide, and picked they are 73. An hour is 35.
  expect(names(3, "NGC 7000")).toEqual(["NGC 7000", "M81"]);
  expect(names(2.2, "M81")).toEqual(["NGC 7000", "M81"]);
  expect(names(2.2, "NGC 7000")).toEqual(["M81"]);
  expect(names(1.5, "M81")).toEqual(["M81"]);
});

it("has now on the line of what begins now, and at its foot while nothing does", () => {
  const height = (starts: number, now: number) => {
    const one: Piece = { id: "M81", from: starts, to: span[1], at: { ra: 38, dec: 88 } };
    return box.h - Number(drawn([one], "M81", now).querySelector(".now")!.getAttribute("cy"));
  };
  // The console says when a list begins that begins at once, and its clock may be a second ahead of the page's.
  const now = from + 3600;
  expect(height(now, now)).toBeGreaterThan(50);
  expect(height(now + 1.5, now)).toBe(height(now, now));
  expect(height(now + 3600, now)).toBe(0);
});
