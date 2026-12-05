// Oracles: US8-S4 to US8-S8's words, button names, order, dialog and requests.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { aimed, K, live, LiveSource, observe, TRACKING } from "../test/observe";
import { ON, PUSH, PUSHED } from "../test/observeTarget";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const target = () => screen.getByRole("region", { name: "Target M42" });
const next = () => screen.getByRole("region", { name: "What to look at next" });
const row = (id: string) =>
  within(next())
    .getAllByRole("listitem")
    .find((item) => item.textContent?.startsWith(id))!;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US8-S4: Nudge starts closed, and Next target waits until on target", async () => {
  observe(aimed(PUSH));
  await settle();
  const region = target();
  expect(within(region).getByRole("button", { name: "Nudge" }).getAttribute("aria-expanded")).toBe("false");
  expect(within(region).queryByRole("button", { name: "Next target" })).toBeNull();
});

it("US8-S5: Nudge opens below Track and closes again; GoTo names its target; Next target opens the sheet", async () => {
  const { requests } = observe({
    ...aimed(ON),
    track: TRACKING,
    imaging_camera: { width_mm: 23.5, height_mm: 15.6, pitch_um: 3.76 },
  });
  await settle();
  const region = target();
  const nudge = within(region).getByRole("button", { name: "Nudge" });
  expect(within(region).getByRole("button", { name: "Next target" })).toBeTruthy();
  const go = within(region).getByRole("button", { name: "GoTo M42" });
  expect(within(region).queryByRole("button", { name: "GoTo again" })).toBeNull();
  expect(within(region).queryByText("or push the tube there")).toBeNull();
  const track = within(region).getByRole("region", { name: "Track" });
  expect(within(track).getByRole("status").textContent).toBe("Tracking M42");
  expect(track.compareDocumentPosition(nudge) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  fireEvent.click(nudge);
  expect(nudge.getAttribute("aria-expanded")).toBe("true");
  const block = within(region).getByRole("region", { name: "Nudge" });
  for (const way of ["up", "right", "down", "left"]) {
    expect(within(block).getByRole("button", { name: `Nudge ${way}` })).toBeTruthy();
  }
  expect(track.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  fireEvent.click(nudge);
  expect(nudge.getAttribute("aria-expanded")).toBe("false");
  expect(within(region).queryByRole("region", { name: "Nudge" })).toBeNull();

  fireEvent.click(go);
  await settle();
  expect(requests.some((r) => r.method === "POST" && r.url === "/api/goto")).toBe(true);

  fireEvent.click(within(region).getByRole("button", { name: "Next target" }));
  expect(screen.getByRole("dialog", { name: "Choose a target" })).toBeTruthy();
});

it("US8-S6: a push by hand puts Recenter in Track and takes Nudge away", async () => {
  observe({ ...aimed(ON), track: PUSHED });
  await settle();
  const region = target();
  const track = within(region).getByRole("region", { name: "Track" });
  expect(within(track).getByRole("button", { name: "Recenter M42" })).toBeTruthy();
  expect(within(region).queryByRole("button", { name: "Nudge" })).toBeNull();
});

it("US8-S7: the rows' GoTo sets the target and then starts the GoTo; without a mount they only choose", async () => {
  const first = observe(aimed(ON));
  await settle();
  await act(async () => LiveSource.made[0]!.emit(live(aimed(ON))));
  await settle();
  for (const [id, name] of [
    ["M78", "GoTo M78"],
    ["M8", "Choose M8"],
    ["M20", "Choose M20"],
    ["M17", "Choose M17"],
    ["M79", "GoTo M79"],
    ["M50", "GoTo M50"],
  ] as const) {
    expect(within(row(id)).getByRole("button", { name })).toBeTruthy();
  }
  fireEvent.click(within(row("M78")).getByRole("button", { name: "GoTo M78" }));
  await settle();
  const put = first.requests.find((r) => r.method === "PUT" && r.url === "/api/session");
  expect(put).toBeTruthy();
  expect(JSON.parse(String(put!.body))).toEqual({ target: "M78" });
  const putAt = first.requests.indexOf(put!);
  const gotoAt = first.requests.findIndex((r) => r.method === "POST" && r.url === "/api/goto");
  expect(gotoAt).toBeGreaterThan(putAt);
  first.unmount();

  const { mount: _mount, ...withoutMount } = aimed(ON);
  const second = observe(withoutMount);
  await settle();
  await act(async () => LiveSource.made[0]!.emit(live(withoutMount)));
  await settle();
  expect(within(row("M78")).getByRole("button", { name: "Choose M78" })).toBeTruthy();
  expect(within(row("M79")).getByRole("button", { name: "Choose M79" })).toBeTruthy();
  expect(within(next()).queryByRole("button", { name: /^GoTo/ })).toBeNull();
  fireEvent.click(within(row("M78")).getByRole("button", { name: "Choose M78" }));
  await settle();
  const choose = second.requests.find((r) => r.method === "PUT" && r.url === "/api/session");
  expect(JSON.parse(String(choose!.body))).toEqual({ target: "M78" });
  expect(second.requests.some((r) => r.method === "POST" && r.url === "/api/goto")).toBe(false);
});

it("US8-S8: with no target, Search every target follows the rows and opens the sheet", async () => {
  observe(K);
  await settle();
  await act(async () => LiveSource.made[0]!.emit(live(K)));
  await settle();
  const main = screen.getByRole("main");
  const rows = within(main).getByRole("region", { name: "What to look at next" });
  const search = within(main).getByRole("button", { name: "Search every target" });
  expect(rows.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(search);
  expect(screen.getByRole("dialog", { name: "Choose a target" })).toBeTruthy();
});
