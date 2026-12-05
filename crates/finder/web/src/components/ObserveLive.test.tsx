// Oracles: US5-S5–S6, the saved Orion report and Chart's two-frame live hold.
// Names and requests are exact; the test supplies the clock.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ORION2 } from "../test/fixtures";
import { K, LiveSource, PUSH, aimed, live, observe } from "../test/observe";
import { unsolved } from "../test/observeLive";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("US5-S5: never restores a sample on Observe", async () => {
  localStorage.setItem("finder.frame", JSON.stringify("orion2.jpg"));
  const { requests } = observe(K, { "/api/solve": () => ORION2 });
  await act(() => vi.advanceTimersByTimeAsync(0));
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(requests.filter((r) => r.method === "POST" && r.url === "/api/solve")).toEqual([]);
  const main = within(screen.getByRole("main"));
  expect(main.getByRole("heading", { name: "Observe", level: 1 })).toBeTruthy();
  expect(main.getByText("Waiting for the finder camera's first live solve.", { exact: true })).toBeTruthy();
  expect(main.queryByRole("img", { name: /^Chart of/ })).toBeNull();
});

it("US5-S6: holds the last live solve through a missed frame without Testing's retry or error", async () => {
  observe(K);
  await act(() => vi.advanceTimersByTimeAsync(0));
  act(() => LiveSource.made[0]!.emit(live(K)));
  expect(screen.getByRole("img", { name: "Chart of Live frame 42 with the solution drawn on it" })).toBeTruthy();
  act(() => LiveSource.made[0]!.emit(unsolved));
  expect(screen.getByRole("img", { name: "Chart of Live frame 43 with the solution drawn on it" })).toBeTruthy();
  expect(screen.queryByRole("img", { name: "Frame Live frame 43" })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Try again/ })).toBeNull();
  expect(screen.queryByText("That frame did not go through.")).toBeNull();
});

it.each([
  [undefined, "8"],
  [4, "4"],
] as const)("FR-008: the live header uses camera sigma %s with no retry", async (sigma, text) => {
  observe({
    ...aimed(PUSH),
    ...(sigma !== undefined && { camera_settings: { exposure_ms: "auto", gain: "auto", sigma } }),
  });
  await act(() => vi.advanceTimersByTimeAsync(0));
  act(() => LiveSource.made[0]!.emit(unsolved));
  fireEvent.click(screen.getByRole("button", { name: "More" }));
  const header = within(screen.getByRole("region", { name: "No match" }));
  expect(header.getByText(new RegExp(`stars detected at ${text}σ`))).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Try again/ })).toBeNull();
});
