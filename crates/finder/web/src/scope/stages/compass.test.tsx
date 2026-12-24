// The points of the compass under the map: as many of their names as there is room for.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Compass } from "./Move";

/** The names from left to right, each with half the room it takes in the size the page writes them in. */
function names(az: number, scale: number, w = 390) {
  const box = { w, h: 200, strip: 30, m: 18, wide: false, beside: false };
  // As plain text: this is drawn a thousand times over, and a page for each would take too long.
  const drawn = renderToStaticMarkup(<Compass box={box} look={{ az, w, h: 200, scale }} />);
  return [...drawn.matchAll(/<text[^>]* x="([^"]+)"[^>]*>([^<]+)</g)]
    .map(([, x, name]) => ({ name: name!, x: Number(x), half: name!.length * 3.7 }))
    .sort((a, b) => a.x - b.x);
}
const said = (az: number, scale: number) => names(az, scale).map((n) => n.name);

it.each([390, 360, 320])("runs no two names into each other, however low the map, on a phone %i wide", (w) => {
  const close: string[] = [];
  // Half a turn further the names are other ones, but as long as these.
  for (let az = 0; az < 180; az += 15)
    for (let scale = 12; scale < 300; scale += 4)
      names(az, scale, w).forEach((b, i, all) => {
        const a = all[i - 1];
        if (a != null && b.x - b.half - (a.x + a.half) < 4)
          close.push(`${a.name}, ${b.name}: looking ${az}°, ${scale}`);
      });
  expect(close).toEqual([]);
});

it("names the four between as well where there is room", () => {
  expect(said(180, 100)).toEqual(["Southeast", "South", "Southwest"]);
  expect(said(180, 78)).toEqual(["East", "Southeast", "South", "Southwest", "West"]);
});

it("leaves those out on a low map, and on the lowest names one", () => {
  expect(said(180, 60)).toEqual(["East", "South", "West"]);
  expect(said(180, 20)).toEqual(["South"]);
  expect(said(90, 20)).toEqual(["North", "South"]);
});
