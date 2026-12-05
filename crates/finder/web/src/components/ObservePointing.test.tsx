// Oracles: US5-S1–S4, S8; Orion's saved solve and 072's here-place fields.
// Words, levels, order and switch state are exact; the rig supplies the clock.
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { K, LiveSource, PUSH, TIME, TRACKING, aimed, live, observe } from "../test/observe";
import { HERE, unsolved } from "../test/observeLive";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const before = (a: Element, b: Element) =>
  expect(Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("US5-S1: leads with where the finder camera points, then the chart and field line", async () => {
  observe(K);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(K)));
  const pointing = screen.getByRole("region", { name: "Pointing" });
  expect(screen.getByRole("main").firstElementChild).toBe(pointing);
  expect(within(pointing).getByText("Pointing at", { exact: true })).toBeTruthy();
  expect(within(pointing).getByRole("heading", { name: "Orion", level: 1 })).toBeTruthy();
  expect(within(pointing).getByText("05h 40m 46s · −04° 14′ 46″ · solved 0 s ago", { exact: true })).toBeTruthy();
  const chart = screen.getByRole("img", { name: "Chart of Live frame 42 with the solution drawn on it" });
  const field = screen.getByText("In the field: M42 · M78 · M43 · 67 stars", { exact: true });
  before(pointing, chart);
  before(chart, field);
  expect(screen.getAllByRole("heading", { name: "Orion" })).toHaveLength(1);
  expect(screen.queryByText("Waiting for the finder camera's first live solve.")).toBeNull();
});

it("US5-S2: names an unsolved live frame without a field line", async () => {
  observe(K);
  await settle();
  act(() => LiveSource.made[0]!.emit(unsolved));
  const pointing = within(screen.getByRole("region", { name: "Pointing" }));
  expect(pointing.getByRole("heading", { name: "No match", level: 1 })).toBeTruthy();
  expect(pointing.getByText("12 stars in the last frame", { exact: true })).toBeTruthy();
  expect(screen.getByRole("img", { name: "Frame Live frame 43" })).toBeTruthy();
  expect(screen.queryByText(/^In the field:/)).toBeNull();
});

it("US5-S3: waits in Pointing without a target and after the target region with one", async () => {
  const first = observe(K);
  await settle();
  const pointing = within(screen.getByRole("region", { name: "Pointing" }));
  expect(pointing.getByRole("heading", { name: "Observe", level: 1 })).toBeTruthy();
  expect(pointing.getByText("Waiting for the finder camera's first live solve.", { exact: true })).toBeTruthy();
  first.unmount();
  observe(aimed(PUSH));
  await settle();
  expect(screen.queryByRole("region", { name: "Pointing" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Observe" })).toBeNull();
  before(
    screen.getByRole("region", { name: /^Target/ }),
    screen.getByText("Waiting for the finder camera's first live solve.", { exact: true }),
  );
});

it("US5-S4: keeps the field line after the live chart with a target", async () => {
  const session = aimed(PUSH);
  observe(session);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(session)));
  expect(screen.queryByRole("region", { name: "Pointing" })).toBeNull();
  before(
    screen.getByRole("img", { name: "Chart of Live frame 42 with the solution drawn on it" }),
    screen.getByText("In the field: M42 · M78 · M43 · 67 stars", { exact: true }),
  );
});

it("US5-S8: offers Track in Pointing only while holding here, naming the place before its target", async () => {
  for (const track of [HERE, undefined, { ...HERE, wanted: false, state: "off" as const }, TRACKING]) {
    const session = { ...K, track };
    const view = observe(session);
    await settle();
    act(() => LiveSource.made[0]!.emit(live(session)));
    const pointing = within(screen.getByRole("region", { name: "Pointing" }));
    if (track === HERE) {
      const control = within(pointing.getByRole("region", { name: "Track" }));
      expect(control.getByRole("switch", { name: "Track", checked: true })).toBeTruthy();
      expect(control.getByRole("status").textContent).toBe("Tracking 05h 36m 24s −03° 36′ 00″ · Orion");
    } else {
      expect(screen.queryByRole("region", { name: "Track" })).toBeNull();
    }
    expect(screen.queryByRole("region", { name: /^Target/ })).toBeNull();
    view.unmount();
  }
});

// FR-009 uses the same age words as guidance; the clock is independent of the report.
it.each([
  [59, "59 s"],
  [60, "1 min"],
  [3599, "59 min"],
  [3660, "1 h 1 min"],
] as const)("FR-009: formats a live pointing %s seconds old as %s", async (seconds, words) => {
  observe(K);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(K)));
  vi.setSystemTime((TIME + seconds) * 1000);
  await act(() => vi.advanceTimersByTimeAsync(250));
  const pointing = within(screen.getByRole("region", { name: "Pointing" }));
  expect(pointing.getByText(`05h 40m 46s · −04° 14′ 46″ · solved ${words} ago`, { exact: true })).toBeTruthy();
});

it("FR-010: a solved field with no catalog object still names the live star count", async () => {
  observe(K);
  await settle();
  const frame = live(K);
  act(() => LiveSource.made[0]!.emit({ ...frame, report: { ...frame.report, objects: [] } }));
  before(
    screen.getByRole("img", { name: "Chart of Live frame 42 with the solution drawn on it" }),
    screen.getByText("In the field: 67 stars", { exact: true }),
  );
});
