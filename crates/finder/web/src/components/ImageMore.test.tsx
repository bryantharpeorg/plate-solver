// Oracles: 070 US3-S1/S2 and its READY/PAIRED fixtures; names, order and values are exact.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import track from "../test/fixtures/session-track.json";
import { image } from "../test/image";
import { PAIRED, READY } from "../test/imageViews";

afterEach(() => vi.unstubAllGlobals());

it("US3-S1: opens the three tools in More after Image tools, then closes them", async () => {
  // Operator-approved S1 setup: PAIRED with the saved tracking session's connected imaging camera.
  image(READY, { session: { ...PAIRED, imaging_camera: track.sessions.tracking.imaging_camera } });
  const tools = await screen.findByRole("list", { name: "Image tools" });
  const button = screen.getByRole("button", { name: "More" });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(tools.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole("main").lastElementChild!.contains(button)).toBe(true);
  for (const name of ["More", "Nudge", "Imaging solve", "Tracking from the subs"]) {
    expect(screen.queryByRole("region", { name })).toBeNull();
  }

  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const region = screen.getByRole("region", { name: "More" });
  expect(region.id).toBe(button.getAttribute("aria-controls"));
  expect(button.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const more = within(region);
  const nudge = more.getByRole("region", { name: "Nudge" });
  const solve = more.getByRole("region", { name: "Imaging solve" });
  const tracking = more.getByRole("region", { name: "Tracking from the subs" });
  expect((within(nudge).getByRole("combobox", { name: "Arrows follow" }) as HTMLSelectElement).value).toBe(
    "imaging_camera",
  );
  expect(nudge.compareDocumentPosition(solve) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(solve.compareDocumentPosition(tracking) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("false");
  for (const name of ["More", "Nudge", "Imaging solve", "Tracking from the subs"]) {
    expect(screen.queryByRole("region", { name })).toBeNull();
  }
});

it("US3-S2: opens Nudge in More while the scope node is off", async () => {
  image({ state: "off" }, { session: PAIRED });
  const button = screen.getByRole("button", { name: "More" });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("region", { name: "More" })).toBeNull();
  await screen.findByText("The scope node is not connected.");
  expect(screen.getByRole("main").lastElementChild!.contains(button)).toBe(true);
  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const more = within(screen.getByRole("region", { name: "More" }));
  expect(more.getByRole("region", { name: "Nudge" })).toBeTruthy();
  expect(more.queryByRole("region", { name: "Imaging solve" })).toBeNull();
  expect(more.queryByRole("region", { name: "Tracking from the subs" })).toBeNull();
});
