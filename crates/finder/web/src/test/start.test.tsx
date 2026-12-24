// The first screen of a night: what is written over the Moon's path, on a window that is tall and on one that is low, and
// where the telescope stands.
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Box } from "../look/edge";
import { labels } from "../stages/Start";
import { fresh, night, open, passes, tap, type Body, type Recorded } from "./page";

fresh();
beforeEach(() => vi.stubGlobal("scrollTo", () => {}));
afterEach(() => void vi.restoreAllMocks());

/** With the picture this high, which is as much as jsdom can be told of a layout. */
async function openAt(high: number) {
  cleanup();
  history.replaceState(null, "", "/#start");
  const Watch = class {
    observe() {}
    disconnect() {}
  };
  vi.stubGlobal("ResizeObserver", Watch);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(high);
  // Early in the evening the Moon is still far from its highest, where its name goes.
  const early = (n: Recorded) => void (n.session["site"] = { lat_deg: 35, lon_deg: -105 });
  await open(night("siteSet", early));
}

it("names the Moon over its path, and not where that would run into the words at the top", async () => {
  await openAt(400);
  expect(screen.getByText(/Moon/)).toBeTruthy();
  await openAt(118);
  expect(screen.getByText(/^Dark/)).toBeTruthy();
  expect(screen.queryByText(/Moon/)).toBeNull();
});

it("writes the Moon's name and the dark's hours whole, neither over the other, wherever the Moon is highest", () => {
  const boxes: Box[] = [
    { w: 278, h: 320, strip: 0, m: 18, wide: false, beside: true },
    { w: 320, h: 196, strip: 30, m: 18, wide: false, beside: false },
    { w: 390, h: 452, strip: 30, m: 18, wide: false, beside: false },
    { w: 958, h: 880, strip: 40, m: 28, wide: true, beside: true },
  ];
  const placed = new Set<string>();
  for (const box of boxes)
    for (const high of [15, 40, 120])
      for (let at = 0; at <= 1; at += 0.05) {
        const highest = box.m + at * (box.w - 2 * box.m);
        // Up for ten hours of the twelve that the picture shows.
        const lift = (x: number) => Math.max(0, high * Math.cos(((x - highest) / (box.w - 2 * box.m)) * 3.8));
        const { moon, dark } = labels(box, lift, highest);
        placed.add(dark.from);
        // As wide as they are on the page at the most, which is in red light wherever that has its own letters.
        const [name, hours] = box.w < 340 ? [98, 160] : [105, 171];
        const from = { start: dark.x, middle: dark.x - hours / 2, end: dark.x - hours }[dark.from];
        const where = JSON.stringify({ w: box.w, high, at, moon, dark });
        for (const [left, wide] of [
          [moon.x - name / 2, name],
          [from, hours],
        ] as const) {
          expect(left, where).toBeGreaterThanOrEqual(box.m - 1);
          expect(left + wide, where).toBeLessThanOrEqual(box.w - box.m + 1);
        }
        const apart = Math.abs(moon.x - (from + hours / 2)) >= (name + hours) / 2;
        expect(apart || Math.abs(moon.y - dark.y) >= 16, where).toBe(true);
      }
  // Under the path where it is high enough there, and otherwise on the side that is free.
  expect([...placed].sort()).toEqual(["end", "middle", "start"]);
});

/** The console says here whether the place is from tonight. */
const equipment = (n: Recorded) => (n.setup["steps"] as Body[]).find((s) => s["id"] === "equipment")!;
/** The row of the place, as somebody reads it. */
const place = () => screen.queryByRole("button", { name: /^Place/ })?.textContent ?? null;
const fields = () => [...document.querySelectorAll<HTMLInputElement>(".over .fields input")];

it("says which night the place is from, and changes it from there", async () => {
  const old = night("nextNight", (n) => void (equipment(n)["kept"] = { what: "site", from: null }));
  const at = await open(old, { begun: false });
  await waitFor(() => expect(place()).toMatch(/^Place\s*As on an earlier night$/));
  await tap(/^Place/);
  expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("Place");
  expect(fields().map((f) => f.value)).toEqual(["40 N", "75 W"]);
  await act(async () => void fireEvent.change(fields()[0]!, { target: { value: "41.5 N" } }));
  await tap("Save this place");
  expect(at.told).toEqual(['PUT /api/session {"site":{"lat_deg":41.5,"lon_deg":-75}}']);
  // Back where it was pressed, and with nothing left to say once the console has it from tonight.
  expect(screen.queryByRole("dialog")).toBeNull();
  await passes(at, 5, (n) => {
    n.session["site"] = { lat_deg: 41.5, lon_deg: -75 };
    equipment(n)["kept"] = null;
  });
  expect(place()).toBeNull();
});

it("doesn't speak of the place before the telescope's computer has been found", async () => {
  await open(
    night("nextNight", (n) => void (n.session["node"] = null)),
    { begun: false },
  );
  await waitFor(() => expect(screen.getAllByRole("textbox").length).toBeGreaterThan(0));
  expect(place()).toBeNull();
});
