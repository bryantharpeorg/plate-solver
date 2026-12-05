// Oracles: US8-S4 to US8-S8's Nudge, Next target, rows and Search every target.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ObservingSession } from "../api";
import { K, LiveSource, TRACKING, aimed, live, observe } from "../test/observe";
import { ON, PUSH, PUSHED } from "../test/observeTarget";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
// Fake timers: flush the fetches' promise chains instead of Testing Library's polling.
const flush = () =>
  act(async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
const target = () => screen.getByRole("region", { name: "Target M42" });
const before = (a: Element, b: Element) =>
  expect(Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
const camera = { width_mm: 23.5, height_mm: 15.6, pitch_um: 3.76 };
const nudgeButton = (region: HTMLElement) => within(region).getByRole("button", { name: "Nudge" });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US8-S4: Nudge opens behind its button and Next target waits for on target", async () => {
  observe(aimed(PUSH));
  await settle();
  const region = target();
  expect(nudgeButton(region).getAttribute("aria-expanded")).toBe("false");
  expect(within(region).queryByRole("button", { name: "Next target" })).toBeNull();
});

it("US8-S5: on target Nudge toggles its block, GoTo names M42 and Next target opens the sheet", async () => {
  const { requests } = observe({ ...aimed(ON), track: TRACKING, imaging_camera: camera });
  await settle();
  const region = target();
  const nudge = nudgeButton(region);
  const next = within(region).getByRole("button", { name: "Next target" });
  const go = within(region).getByRole("button", { name: "GoTo M42" });
  expect(within(region).queryByRole("button", { name: "GoTo again" })).toBeNull();
  expect(within(region).queryByText("or push the tube there")).toBeNull();
  const track = within(region).getByRole("region", { name: "Track" });
  expect(within(track).getByRole("status").textContent).toBe("Tracking M42");
  before(track, nudge);

  fireEvent.click(nudge);
  expect(nudge.getAttribute("aria-expanded")).toBe("true");
  const block = within(region).getByRole("region", { name: "Nudge" });
  for (const way of ["up", "right", "down", "left"]) {
    expect(within(block).getByRole("button", { name: `Nudge ${way}` })).toBeTruthy();
  }
  before(track, block);
  fireEvent.click(nudge);
  expect(within(region).queryByRole("region", { name: "Nudge" })).toBeNull();

  fireEvent.click(go);
  expect(requests.some((r) => r.method === "POST" && r.url === "/api/goto")).toBe(true);
  fireEvent.click(next);
  expect(screen.getByRole("dialog", { name: "Choose a target" })).toBeTruthy();
});

it("US8-S6: a push Track holds offers Recenter and no Nudge", async () => {
  observe({ ...aimed(ON), track: PUSHED });
  await settle();
  const region = target();
  const track = within(region).getByRole("region", { name: "Track" });
  expect(within(track).getByRole("button", { name: "Recenter M42" })).toBeTruthy();
  expect(within(region).queryByRole("button", { name: "Nudge" })).toBeNull();
});

it("US8-S7: each row takes a GoTo when a mount can go, and a Choose alone without one", async () => {
  const session = aimed(ON);
  const first = observe(session);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(session)));
  await flush();
  const next = screen.getByRole("region", { name: "What to look at next" });
  expect(screen.getByText("Like M42: other diffuse nebulae")).toBeTruthy();
  const row = (id: string) =>
    within(next)
      .getAllByRole("listitem")
      .find((item) => item.textContent?.startsWith(id));
  for (const [id, name] of [
    ["M78", "GoTo M78"],
    ["M8", "Choose M8"],
    ["M20", "Choose M20"],
    ["M17", "Choose M17"],
    ["M79", "GoTo M79"],
    ["M50", "GoTo M50"],
  ] as const) {
    const item = row(id);
    expect(item, id).toBeTruthy();
    expect(within(item!).getByRole("button", { name })).toBeTruthy();
  }
  fireEvent.click(within(row("M78")!).getByRole("button", { name: "GoTo M78" }));
  await flush();
  expect(first.requests.some((r) => r.method === "POST" && r.url === "/api/goto")).toBe(true);
  const put = first.requests.findIndex(
    (r) => r.method === "PUT" && r.url === "/api/session" && r.body === JSON.stringify({ target: "M78" }),
  );
  const goTo = first.requests.findIndex((r) => r.method === "POST" && r.url === "/api/goto");
  expect(put).toBeGreaterThanOrEqual(0);
  expect(goTo).toBeGreaterThan(put);

  cleanup();
  const withoutMount: ObservingSession = { ...session };
  delete withoutMount.mount;
  const second = observe(withoutMount);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(withoutMount)));
  await flush();
  const nextWithoutMount = screen.getByRole("region", { name: "What to look at next" });
  expect(screen.getByText("Like M42: other diffuse nebulae")).toBeTruthy();
  expect(within(nextWithoutMount).getByRole("button", { name: "Choose M78" })).toBeTruthy();
  expect(within(nextWithoutMount).getByRole("button", { name: "Choose M79" })).toBeTruthy();
  expect(within(nextWithoutMount).queryByRole("button", { name: /^GoTo/ })).toBeNull();
  fireEvent.click(within(nextWithoutMount).getByRole("button", { name: "Choose M78" }));
  await flush();
  expect(
    second.requests.some(
      (r) => r.method === "PUT" && r.url === "/api/session" && r.body === JSON.stringify({ target: "M78" }),
    ),
  ).toBe(true);
  expect(second.requests.some((r) => r.method === "POST" && r.url === "/api/goto")).toBe(false);
});

it("US8-S8: with no target, Search every target follows the rows and opens the sheet", async () => {
  observe(K);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(K)));
  await flush();
  const next = screen.getByRole("region", { name: "What to look at next" });
  const search = screen.getByRole("button", { name: "Search every target" });
  expect(within(screen.getByRole("main")).getByRole("button", { name: "Search every target" })).toBe(search);
  before(next, search);
  fireEvent.click(search);
  expect(screen.getByRole("dialog", { name: "Choose a target" })).toBeTruthy();
});
