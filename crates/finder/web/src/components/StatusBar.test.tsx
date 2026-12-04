// Oracles: 063 US6-S1/S2 and FR-028, over US22's S fixture. Exact words,
// group order and data-state values; summary row counts never stand for group counts.
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { S, V, paired, rig } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const banner = () => within(screen.getAllByRole("banner")[0]!);
const items = (bar: HTMLElement) =>
  [...bar.querySelectorAll("[data-state]")].map((item) => [
    item.getAttribute("data-state"),
    item.textContent?.replace(/\s+/g, " ").trim(),
  ]);

it("US6-S1: reads the status once into the banner, preserving group order and short reasons", async () => {
  const api = rig("/", { session: paired, setup: V, status: S });
  const bar = await banner().findByRole("button", { name: "Status: 6 up · 1 to look at · 1 down" });
  expect(api.fetch.mock.calls.filter(([url]) => String(url).startsWith("/api/status?"))).toHaveLength(1);
  expect(items(bar)).toEqual([
    ["up", "Scope node"],
    ["up", "Mount"],
    ["look", "Finder camera setting out of range"],
    ["down", "Imaging camera not found"],
    ["up", "MCP"],
    ["up", "3 up"],
  ]);
  expect(within(bar).queryByText("Console", { exact: true })).toBeNull();
});

it.each([false, true])("US6-S2: shows All up, and includes Console only when it needs a look (%s)", async (look) => {
  const status = structuredClone(S);
  status.status.state = look ? "look" : "up";
  status.status.summary = look ? "7 up · 1 to look at · 0 down" : "8 up · 0 to look at · 0 down";
  status.status.up = look ? 7 : 8;
  status.status.look = look ? 1 : 0;
  status.status.down = 0;
  for (const group of status.status.groups) {
    group.state = "up";
    delete group.short;
    for (const row of group.rows) {
      row.state = "up";
      delete row.short;
    }
    if (look && group.name === "Console") {
      group.state = "look";
      group.short = "site not set";
    }
  }
  rig("/", { session: paired, setup: V, status });
  const bar = await banner().findByRole("button", { name: `Status: ${status.status.summary}` });
  const expected = ["Scope node", "Mount", "Finder camera", "Imaging camera", "MCP"].map((name) => ["up", name]);
  expect(items(bar)).toEqual([
    ...expected,
    ...(look ? [["look", "Console site not set"]] : []),
    ["up", look ? "5 up" : "All up"],
  ]);
  expect(items(bar).filter(([, text]) => text?.endsWith(" up"))).toEqual([["up", look ? "5 up" : "All up"]]);
});

it("FR-028: reads Status alone before a good read, on every page", async () => {
  for (const path of ["/", "/start", "/imaging", "/setup", "/tools"]) {
    rig(path, { session: paired, setup: V });
    await act(async () => {});
    const bar = banner().getByRole("button", { name: "Status" });
    expect(bar.textContent).toBe("Status");
    expect(items(bar)).toEqual([]);
    cleanup();
  }
});
