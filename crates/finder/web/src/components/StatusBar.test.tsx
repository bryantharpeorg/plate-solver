// Oracles: spec 063 US6-S1/S2 and S, exact words, states and document order.
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { S, V, paired, rig } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function items(name: string) {
  return [...within(screen.getByRole("banner")).getByRole("button", { name }).querySelectorAll("[data-state]")].map(
    (item) => [item.getAttribute("data-state"), item.textContent?.replace(/\s+/g, " ").trim()],
  );
}

it("US6-S1: reads the status into ordered groups, omitting Console while up", async () => {
  rig("/", { session: paired, setup: V, status: S });
  await screen.findByRole("button", { name: "Status: 6 up · 1 to look at · 1 down" });
  expect(items("Status: 6 up · 1 to look at · 1 down")).toEqual([
    ["up", "Scope node"],
    ["up", "Mount"],
    ["look", "Finder camera setting out of range"],
    ["down", "Imaging camera not found"],
    ["up", "MCP"],
    ["up", "3 up"],
  ]);
});

it("US6-S2: counts shown groups and shows Console only when it needs attention", async () => {
  const good = structuredClone(S);
  good.status = { ...good.status, state: "up", summary: "8 up · 0 to look at · 0 down", up: 8, look: 0, down: 0 };
  for (const group of good.status.groups) {
    group.state = "up";
    delete group.short;
    for (const row of group.rows) {
      row.state = "up";
      delete row.short;
    }
  }
  const first = rig("/", { session: paired, setup: V, status: good });
  await screen.findByRole("button", { name: `Status: ${good.status.summary}` });
  const five = [
    ["up", "Scope node"],
    ["up", "Mount"],
    ["up", "Finder camera"],
    ["up", "Imaging camera"],
    ["up", "MCP"],
  ];
  expect(items(`Status: ${good.status.summary}`)).toEqual([...five, ["up", "All up"]]);
  first.unmount();
  const look = structuredClone(good);
  look.status.groups[5]!.state = "look";
  look.status.groups[5]!.short = "site not set";
  look.status = { ...look.status, state: "look", summary: "7 up · 1 to look at · 0 down", up: 7, look: 1 };
  rig("/", { session: paired, setup: V, status: look });
  await screen.findByRole("button", { name: `Status: ${look.status.summary}` });
  expect(items(`Status: ${look.status.summary}`)).toEqual([...five, ["look", "Console site not set"], ["up", "5 up"]]);
});

it("FR-028: reads Status alone before the first good read", async () => {
  rig("/", { setup: V });
  await act(async () => {});
  const button = within(screen.getByRole("banner")).getByRole("button", { name: "Status" });
  expect(button.textContent).toBe("Status");
  expect(button.querySelectorAll("[data-state]")).toHaveLength(0);
});
