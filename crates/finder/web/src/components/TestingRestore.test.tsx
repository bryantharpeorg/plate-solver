// Oracle: US1-S5 restores the stored sample in Testing (exact heading and request).
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ORION2 } from "../test/fixtures";
import { K, observe } from "../test/observe";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US1-S5: brings the last sample back in Testing when Tools opens", async () => {
  localStorage.setItem("finder.frame", JSON.stringify("orion2.jpg"));
  const { requests } = observe(K, { "/api/solve": () => ORION2 }, "/tools");
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(requests.some((r) => r.method === "POST" && r.url === "/api/solve")).toBe(true);
  const section = within(screen.getByRole("region", { name: "Testing" }));
  expect(section.getByRole("heading", { name: "Orion", level: 3 })).toBeTruthy();
});
