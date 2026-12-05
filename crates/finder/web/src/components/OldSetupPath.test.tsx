// Oracle: 063 US26-S1 and FR-032. Paths, headings and history calls are exact;
// the redirect precedes the first session request, with no timing tolerance.
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I, N, V, paired, rig } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it.each([
  ["without a kind", N],
  ["visual", V],
  ["imaging", I],
])("US26-S1: replaces the old Setup path immediately (%s)", async (_kind, setup) => {
  const replace = vi.spyOn(window.history, "replaceState");
  const push = vi.spyOn(window.history, "pushState");
  const api = rig("/setup?from=old#here", { session: paired, setup });

  // The rig's first call installs the initial URL; App must replace it at render.
  expect(replace.mock.calls).toEqual([
    [null, "", "/setup?from=old#here"],
    [null, "", "/start?from=old#here"],
  ]);
  expect(push).not.toHaveBeenCalled();
  const firstRead = api.fetch.mock.calls.findIndex(([url]) => url === "/api/session");
  expect(firstRead).toBeGreaterThanOrEqual(0);
  expect(replace.mock.invocationCallOrder[1]).toBeLessThan(api.fetch.mock.invocationCallOrder[firstRead]!);
  expect(window.location.pathname + window.location.search + window.location.hash).toBe("/start?from=old#here");
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();

  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  expect(window.location.pathname).toBe("/start");
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();

  window.history.replaceState(null, "", "/setup");
  replace.mockClear();
  act(() => window.dispatchEvent(new PopStateEvent("popstate")));
  expect(replace.mock.calls).toEqual([[null, "", "/start"]]);
  expect(push).not.toHaveBeenCalled();
  expect(window.location.pathname).toBe("/start");
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
});
