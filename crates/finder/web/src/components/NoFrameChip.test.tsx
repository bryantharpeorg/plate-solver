// Oracle: US3-S4 / FR-006; exact controls on every page, including a live frame at /.
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { K, live, LiveSource, observe } from "../test/observe";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it.each(["/", "/start", "/settings", "/tools", "/imaging"])(
  "US3-S4: the banner at %s has Choose target and no frame chip",
  async (path) => {
    observe(K, {}, path);
    await act(() => vi.advanceTimersByTimeAsync(0));
    if (path === "/") {
      await act(async () => LiveSource.made[0]!.emit(live(K)));
      expect(screen.getByRole("img", { name: "Chart of Live frame 42 with the solution drawn on it" })).toBeTruthy();
    }
    const banner = within(screen.getAllByRole("banner")[0]!);
    expect(banner.getByRole("button", { name: "Choose target" })).toBeTruthy();
    expect(banner.queryByRole("button", { name: "Frames" })).toBeNull();
    expect(banner.queryByRole("button", { name: /^Live frame/ })).toBeNull();
  },
);
