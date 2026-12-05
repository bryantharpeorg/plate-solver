// Oracles: US3-S1–S2 and FR-007; words, heading levels, order and paths are exact.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { K, M42, observe } from "../test/observe";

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

it.each([false, true])("US3-S1: waits for the finder camera with target=%s", async (target) => {
  const { requests } = observe(target ? { ...K, target: M42 } : K);
  await settle();
  const main = screen.getByRole("main");
  const waiting = within(main).getByText("Waiting for the finder camera's first live solve.", { exact: true });
  const start = within(main).getByRole("link", { name: "Open Start" });
  expect(start.getAttribute("href")).toBe("/start");
  if (target) {
    const region = within(main).getByRole("region", { name: /^Target/ });
    before(region, waiting);
    before(region, start);
    expect(screen.queryByRole("heading", { name: "Observe" })).toBeNull();
  } else {
    before(within(main).getByRole("heading", { name: "Observe", level: 1 }), waiting);
  }
  expect(main.querySelector("footer")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Chart a frame" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Chart the Orion sample" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Open your own frame" })).toBeNull();
  expect(requests.some((request) => request.url === "/api/health")).toBe(false);
});

it("US3-S2: Open Start pushes /start and opens Start", async () => {
  observe(K);
  await settle();
  const push = vi.spyOn(window.history, "pushState");
  fireEvent.click(within(screen.getByRole("main")).getByRole("link", { name: "Open Start" }));
  await settle();
  expect(push.mock.calls).toEqual([[null, "", "/start"]]);
  expect(window.location.pathname).toBe("/start");
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
});
