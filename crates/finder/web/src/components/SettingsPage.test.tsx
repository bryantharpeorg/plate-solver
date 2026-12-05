// Oracle: 063 US7-S1–S2 and FR-031; names, paths and history calls are exact.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { N, V, paired, rig } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it.each([
  ["without a kind", N],
  ["visual", V],
])("US7-S1: opens Settings directly with the paired session (%s)", async (_kind, setup) => {
  const api = rig("/settings", {
    session: paired,
    setup,
    answers: { "GET /api/mcp": { body: { enabled: false, urls: [] } } },
  });
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  expect(window.location.pathname).toBe("/settings");
  expect(screen.getByRole("heading", { name: "Settings", level: 1 })).toBeTruthy();
  const settings = within(screen.getAllByRole("banner")[0]!).getByRole("link", { name: "Settings" });
  expect(settings.getAttribute("href")).toBe("/settings");
  expect(settings.getAttribute("aria-current")).toBe("page");
  expect(screen.queryByRole("link", { name: "Setup" })).toBeNull();
  const main = within(screen.getByRole("main"));
  expect(main.getByRole("textbox", { name: "Minimum altitude" })).toBeTruthy();
  expect(main.getByRole("textbox", { name: "Chart rotation" })).toBeTruthy();
  expect(main.getByRole("region", { name: "Scope node and camera" })).toBeTruthy();
  expect(main.getByRole("link", { name: "Tools" }).getAttribute("href")).toBe("/tools");
  expect(main.getByRole("link", { name: "Back to console" }).getAttribute("href")).toBe("/");
  expect(main.queryByRole("textbox", { name: "Latitude" })).toBeNull();
  expect(main.queryByRole("region", { name: "Mount and pointing model" })).toBeNull();
  expect(main.queryByRole("region", { name: "Aim point" })).toBeNull();
  expect(main.queryByText("Database range: 10–30°")).toBeNull();
  expect(api.fetch.mock.calls.filter(([url]) => url === "/api/mcp")).toHaveLength(1);
  expect(main.getByRole("region", { name: "MCP" }).textContent).toContain("MCP is off.");
});

it("US7-S2: Settings and Back to console each push their own path", async () => {
  const api = rig("/", { session: paired, setup: V });
  await act(async () => {});
  expect(api.fetch).toHaveBeenCalledWith("/api/session");
  expect(
    within(screen.getByRole("main")).getByText("Waiting for the finder camera's first live solve.", { exact: true }),
  ).toBeTruthy();
  const push = vi.spyOn(window.history, "pushState");
  const replace = vi.spyOn(window.history, "replaceState");

  await act(async () =>
    fireEvent.click(within(screen.getAllByRole("banner")[0]!).getByRole("link", { name: "Settings" })),
  );
  expect(window.location.pathname).toBe("/settings");
  expect(screen.getByRole("heading", { name: "Settings", level: 1 })).toBeTruthy();
  expect(push.mock.calls).toEqual([[null, "", "/settings"]]);

  await act(async () => fireEvent.click(screen.getByRole("link", { name: "Back to console" })));
  expect(window.location.pathname).toBe("/");
  expect(
    within(screen.getByRole("main")).getByText("Waiting for the finder camera's first live solve.", { exact: true }),
  ).toBeTruthy();
  expect(push.mock.calls).toEqual([
    [null, "", "/settings"],
    [null, "", "/"],
  ]);
  expect(push.mock.calls.some(([, , path]) => path === "/setup")).toBe(false);
  expect(replace).not.toHaveBeenCalled();
});
