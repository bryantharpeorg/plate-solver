// Oracles: US10-S1–S4 and FR-025/026; exact wire words, paths and request counts.
// The Observe rig supplies the clock; every polling step is exactly 5 s.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { K, observe, withoutKind } from "../test/observe";
import { A1, A2, A3, A4 } from "../test/observeActivity";

const errors = vi.fn();
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const poll = () => act(() => vi.advanceTimersByTimeAsync(5000));
const banner = () => screen.queryByRole("region", { name: "MCP activity" });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.removeEventListener("error", errors);
  window.removeEventListener("unhandledrejection", errors);
  errors.mockClear();
  window.history.replaceState(null, "", "/");
});

it("US10-S1: ignores the first list and keeps a closed activity hidden on the next read", async () => {
  let reads = 0;
  observe(K, { "/api/activity": () => ({ activity: ++reads === 1 ? [A1] : [A1, A2] }) });
  await settle();
  const push = vi.spyOn(window.history, "pushState");
  expect(reads).toBe(1);
  expect(banner()).toBeNull();
  await poll();
  const region = screen.getByRole("region", { name: "MCP activity" });
  const activity = within(region);
  expect(activity.getByText("An MCP client started a GoTo to M42")).toBeTruthy();
  expect(activity.queryByRole("link", { name: "Watch" })).toBeNull();
  expect(screen.getByRole("banner").contains(region)).toBe(false);
  expect(screen.getByRole("main").contains(region)).toBe(false);
  expect(screen.getByRole("banner").compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(region.compareDocumentPosition(screen.getByRole("main")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(window.location.pathname).toBe("/");
  expect(push).not.toHaveBeenCalled();
  fireEvent.click(activity.getByRole("button", { name: "Close" }));
  expect(banner()).toBeNull();
  await poll();
  expect(reads).toBe(3);
  expect(banner()).toBeNull();
});

it("US10-S2: Watch pushes Imaging and keeps the activity visible without its current-page link", async () => {
  let reads = 0;
  observe(K, {
    "/api/activity": () => ({ activity: ++reads === 1 ? [A1] : [A1, A2, A3] }),
    "/api/imaging": () => ({ state: "off" }),
  });
  await settle();
  expect(banner()).toBeNull();
  const push = vi.spyOn(window.history, "pushState");
  await poll();
  const activity = within(screen.getByRole("region", { name: "MCP activity" }));
  expect(activity.getByText("An MCP client started an imaging run on M42")).toBeTruthy();
  const watch = activity.getByRole("link", { name: "Watch" });
  expect(watch.getAttribute("href")).toBe("/imaging");
  expect(window.location.pathname).toBe("/");
  expect(push).not.toHaveBeenCalled();
  await act(async () => fireEvent.click(watch));
  expect(push.mock.calls).toEqual([[null, "", "/imaging"]]);
  expect(window.location.pathname).toBe("/imaging");
  expect(screen.getByRole("heading", { name: "Imaging", level: 1 })).toBeTruthy();
  expect(activity.getByText("An MCP client started an imaging run on M42")).toBeTruthy();
  expect(activity.queryByRole("link", { name: "Watch" })).toBeNull();
});

it("US10-S3: reads activity on Start before a session kind is set", async () => {
  let reads = 0;
  observe(withoutKind, { "/api/activity": () => ({ activity: ++reads === 1 ? [A1] : [A1, A4] }) }, "/start");
  await settle();
  expect(banner()).toBeNull();
  await poll();
  expect(screen.getByRole("heading", { name: "Start", level: 1 })).toBeTruthy();
  expect(
    within(screen.getByRole("region", { name: "MCP activity" })).getByText("An MCP client made this a visual session"),
  ).toBeTruthy();
  expect(window.location.pathname).toBe("/start");
});

it("US10-S4: junk and 500 answers do not count as the first read or throw", async () => {
  window.addEventListener("error", errors);
  window.addEventListener("unhandledrejection", errors);
  const answers = [
    { status: "ok" },
    new Response(JSON.stringify({ error: "down" }), { status: 500 }),
    { activity: [A1, A2] },
    { activity: [A1, A2, A3] },
  ];
  const { requests } = observe(K, { "/api/activity": () => answers.shift() });
  await settle();
  expect(banner()).toBeNull();
  await poll();
  expect(banner()).toBeNull();
  await poll();
  expect(banner()).toBeNull();
  await poll();
  expect(requests.filter((r) => r.method === "GET" && r.url === "/api/activity")).toHaveLength(4);
  expect(
    within(screen.getByRole("region", { name: "MCP activity" })).getByText(
      "An MCP client started an imaging run on M42",
    ),
  ).toBeTruthy();
  expect(errors).not.toHaveBeenCalled();
});

it.each(["visual", "imaging"] as const)("keeps activity available on every page with the %s kind", async (kind) => {
  for (const path of ["/", "/start", "/tools", "/settings", "/imaging"]) {
    let reads = 0;
    const rig = observe(
      { ...K, session_kind: kind },
      { "/api/activity": () => ({ activity: ++reads === 1 ? [] : [A2] }) },
      path,
    );
    await settle();
    expect(banner()).toBeNull();
    await poll();
    expect(within(screen.getByRole("region", { name: "MCP activity" })).getByText(A2.words)).toBeTruthy();
    expect(window.location.pathname).toBe(path);
    rig.unmount();
  }
});

it("polls only while visible and accepts a newer entry after Close, regardless of list order", async () => {
  let entries = [A3, A1];
  const { requests } = observe(K, { "/api/activity": () => ({ activity: entries }) });
  await settle();
  expect(banner()).toBeNull();
  entries = [A1, A2];
  await poll();
  expect(banner()).toBeNull(); // The first list's highest seq was 3.
  entries = [A1, { ...A2, seq: 4 }, A3];
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  await poll();
  expect(requests.filter((r) => r.url === "/api/activity")).toHaveLength(2);
  expect(banner()).toBeNull();
  visibility.mockReturnValue("visible");
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  let activity = within(screen.getByRole("region", { name: "MCP activity" }));
  expect(activity.getByText(A2.words)).toBeTruthy();
  fireEvent.click(activity.getByRole("button", { name: "Close" }));
  await poll();
  expect(banner()).toBeNull();
  entries = [{ ...A3, seq: 5 }, A1, { ...A2, seq: 4 }];
  await poll();
  activity = within(screen.getByRole("region", { name: "MCP activity" }));
  expect(activity.getByText(A3.words)).toBeTruthy();
});

it("keeps the current banner through failed requests, malformed JSON and non-200 lists", async () => {
  const answers = [
    () => ({ activity: [] }),
    () => ({ activity: [A2] }),
    () => {
      throw new Error("offline");
    },
    () => new Response("not JSON"),
    () => new Response(JSON.stringify({ activity: [A3] }), { status: 201 }),
    () => ({ activity: null }),
    () => ({ activity: [A1, A2] }),
  ];
  observe(K, { "/api/activity": () => answers.shift()!() });
  await settle();
  expect(banner()).toBeNull();
  for (let step = 0; step < 6; step++) {
    await poll();
    expect(within(screen.getByRole("region", { name: "MCP activity" })).getByText(A2.words)).toBeTruthy();
  }
});
