// Oracles: 063 US12-S1, FR-029/030 and fixture S's server readings.
// Words, order and whole seconds are exact; the injected clock never reaches a poll.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { paired, rig, S, V } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("US12-S1: opens the same nonmodal Status panel from the bar and Equipment & site", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-16T02:00:00Z"));
  const modal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
  rig("/start", { session: paired, setup: V, status: S });
  await act(async () => {});
  expect(screen.queryByRole("dialog", { name: "Status" })).toBeNull();
  const banner = screen.getByRole("link", { name: "Finder home" }).closest("header")!;
  const opener = within(banner).getByRole("button", { name: "Status: 6 up · 1 to look at · 1 down" });
  expect(opener.getAttribute("aria-haspopup")).toBe("dialog");
  await act(async () => fireEvent.click(opener));
  const dialog = screen.getByRole("dialog", { name: "Status" });
  const panel = within(dialog);
  expect(dialog.hasAttribute("open")).toBe(true);
  expect(dialog.getAttribute("aria-modal")).not.toBe("true");
  expect(modal).not.toHaveBeenCalled();
  for (const control of [
    within(banner).getByRole("button", { name: "Stop" }),
    within(banner).getByRole("switch", { name: "Night mode: red and black" }),
  ]) {
    expect(control.closest('dialog, [inert], [aria-hidden="true"]')).toBeNull();
  }
  expect(panel.getByText("6 up · 1 to look at · 1 down · 0 s ago")).toBeTruthy();
  await act(async () => vi.advanceTimersByTime(999));
  expect(panel.getByText("6 up · 1 to look at · 1 down · 0 s ago")).toBeTruthy();
  await act(async () => vi.advanceTimersByTime(1));
  expect(panel.getByText("6 up · 1 to look at · 1 down · 1 s ago")).toBeTruthy();
  await act(async () => vi.advanceTimersByTime(2000));
  expect(panel.getByText("6 up · 1 to look at · 1 down · 3 s ago")).toBeTruthy();
  expect(panel.getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
    "Status",
    "Scope node",
    "Mount",
    "Finder camera",
    "Imaging camera",
    "MCP",
    "Console",
  ]);
  const expected = [
    ["Scope node", [["Up", "Scope node", "Up 2 h 5 min"]]],
    ["Mount", [["Up", "Mount", "Connected"]]],
    [
      "Finder camera",
      [
        [
          "Look at this",
          "Finder camera · ZWO ASI120MM Mini",
          "Live · 31 stars · a setting outside its range, sent as automatic",
        ],
      ],
    ],
    ["Imaging camera", [["Down", "Imaging camera", "Not found"]]],
    ["MCP", [["Up", "MCP", "On · no call yet"]]],
    [
      "Console",
      [
        ["Up", "This device", "38 ms round trip"],
        ["Up", "Site", "Set"],
        ["Up", "Console", "Up 3 h 10 min · version 0.1.0"],
      ],
    ],
  ] as const;
  for (const [group, readings] of expected) {
    const rows = within(panel.getByRole("heading", { name: group }).parentElement!).getAllByRole("listitem");
    expect(rows).toHaveLength(readings.length);
    readings.forEach(([shape, name, words], index) => {
      const row = within(rows[index]!);
      expect(row.getByRole("img", { name: shape })).toBeTruthy();
      expect(row.getByText(name, { exact: true })).toBeTruthy();
      expect(row.getByText(words, { exact: true })).toBeTruthy();
    });
  }
  await act(async () => fireEvent.click(panel.getByRole("button", { name: "Close" })));
  expect(screen.queryByRole("dialog", { name: "Status" })).toBeNull();
  const equipment = within(screen.getByRole("region", { name: "Equipment & site" }));
  await act(async () => fireEvent.click(equipment.getByRole("button", { name: "Equipment & site" })));
  await act(async () => fireEvent.click(equipment.getByRole("button", { name: "Open Status" })));
  expect(
    within(screen.getByRole("dialog", { name: "Status" })).getByText("6 up · 1 to look at · 1 down · 3 s ago"),
  ).toBeTruthy();
  await act(async () => fireEvent.keyDown(document, { key: "Escape" }));
  expect(screen.queryByRole("dialog", { name: "Status" })).toBeNull();
});
