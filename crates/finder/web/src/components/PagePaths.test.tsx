// Oracles: 063 US9-S1–S2 and FR-039's paths, headings and History API contract.
// Paths, query/hash preservation and request counts are exact (no tolerance).
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I, N, V, paired, rig, unpaired } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it.each([
  ["/", "/start", "Start"],
  ["/imaging?from=old#here", "/start?from=old#here", "Start"],
  ["/elsewhere", "/start", "Start"],
  ["/tools", "/tools", "Tools"],
])("US9-S1: without a kind, %s opens %s after the session read", async (path, destination, heading) => {
  const replace = vi.spyOn(window.history, "replaceState");
  const push = vi.spyOn(window.history, "pushState");
  const api = rig(path!, { session: unpaired, setup: N });
  replace.mockClear(); // The rig sets the initial URL before App's first read.
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  expect(screen.getByRole("heading", { name: heading!, level: 1 })).toBeTruthy();
  expect(window.location.pathname).toBe(destination!.split("?")[0]);
  expect(window.location.pathname + window.location.search + window.location.hash).toBe(destination);
  if (heading === "Start") expect(replace.mock.calls).toEqual([[null, "", destination]]);
  else expect(replace).not.toHaveBeenCalled();
  expect(push).not.toHaveBeenCalled();
});

it.each(
  [V, I].flatMap((setup) =>
    [
      ["/", "Observe"],
      ["/imaging", "Imaging"],
      ["/elsewhere", "Observe"],
    ].map(([path, heading]) => ({ setup, kind: setup.setup.kind, path: path!, heading: heading! })),
  ),
)("US9-S2: with $kind, $path keeps its path and opens $heading", async ({ setup, path, heading }) => {
  const replace = vi.spyOn(window.history, "replaceState");
  const push = vi.spyOn(window.history, "pushState");
  const api = rig(path, { session: paired, setup });
  replace.mockClear();
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  if (heading === "Observe")
    expect(
      within(screen.getByRole("main")).getByText("Waiting for the finder camera's first live solve.", { exact: true }),
    ).toBeTruthy();
  else expect(screen.getByRole("heading", { name: heading, level: 1 })).toBeTruthy();
  expect(window.location.pathname).toBe(path);
  expect(replace).not.toHaveBeenCalled();
  expect(push).not.toHaveBeenCalled();
});

it("FR-039: replaces an untyped page's return to a typed path, and a popped typed path", async () => {
  rig("/tools", { session: unpaired, setup: N });
  await act(async () => {});
  const replace = vi.spyOn(window.history, "replaceState");
  const push = vi.spyOn(window.history, "pushState");
  await act(async () => fireEvent.click(screen.getByRole("link", { name: "Back to console" })));
  expect(push.mock.calls).toEqual([[null, "", "/"]]);
  expect(replace.mock.calls).toEqual([[null, "", "/start"]]);
  expect(window.location.pathname).toBe("/start");
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();

  window.history.replaceState(null, "", "/imaging?from=old#here");
  replace.mockClear();
  push.mockClear();
  await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
  expect(replace.mock.calls).toEqual([[null, "", "/start?from=old#here"]]);
  expect(push).not.toHaveBeenCalled();
  expect(window.location.pathname + window.location.search + window.location.hash).toBe("/start?from=old#here");
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
});
