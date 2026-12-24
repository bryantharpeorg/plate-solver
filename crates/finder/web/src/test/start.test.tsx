// The first screen of a night, on a window that is tall and on one that is low.
import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { fresh, night, open, type Recorded } from "./page";

fresh();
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
