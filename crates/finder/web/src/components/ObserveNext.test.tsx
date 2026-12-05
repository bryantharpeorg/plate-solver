// Oracles: US8-S4 to US8-S8's actions, rows and requests.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { aimed, K, LiveSource, live, observe, PUSH, TRACKING } from "../test/observe";
import { ON, PUSHED } from "../test/observeTarget";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const target = () => screen.getByRole("region", { name: "Target M42" });
const nextTargets = () => screen.getByRole("region", { name: "What to look at next" });
const named = (name: string) => within(nextTargets()).getByRole("button", { name });
const rowOf = (name: string) => named(name).closest("li")!;
const writes = (requests: { method: string; url: string; body: RequestInit["body"] }[]) =>
  requests.filter((r) => r.method === "PUT" || (r.method === "POST" && r.url === "/api/goto"));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US8-S4: a push target has a closed Nudge and no Next target", async () => {
  observe(aimed(PUSH));
  await settle();
  const nudge = within(target()).getByRole("button", { name: "Nudge" });
  expect(nudge.getAttribute("aria-expanded")).toBe("false");
  expect(within(target()).queryByRole("button", { name: "Next target" })).toBeNull();
});

it("US8-S5: on target Nudge toggles, GoTo names M42, and Next target opens the sheet", async () => {
  const { requests } = observe({
    ...aimed(ON),
    track: TRACKING,
    imaging_camera: { width_mm: 23.5, height_mm: 15.6, pitch_um: 3.76 },
  });
  await settle();
  const region = target();
  const nudge = within(region).getByRole("button", { name: "Nudge" });
  expect(within(region).getByRole("button", { name: "Next target" })).toBeTruthy();
  expect(within(region).getByRole("button", { name: "GoTo M42" })).toBeTruthy();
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

  fireEvent.click(within(region).getByRole("button", { name: "GoTo M42" }));
  await settle();
  expect(requests.some((r) => r.method === "POST" && r.url === "/api/goto")).toBe(true);
  fireEvent.click(within(region).getByRole("button", { name: "Next target" }));
  expect(screen.getByRole("dialog", { name: "Choose a target" })).toBeTruthy();
});

it("US8-S6: a push by hand replaces Nudge with Recenter inside Track", async () => {
  observe({ ...aimed(ON), track: PUSHED });
  await settle();
  const track = within(target()).getByRole("region", { name: "Track" });
  expect(within(track).getByRole("button", { name: "Recenter M42" })).toBeTruthy();
  expect(within(target()).queryByRole("button", { name: "Nudge" })).toBeNull();
});

it("US8-S7: a row GoTo edits the target and then starts GoTo", async () => {
  const session = aimed(ON);
  const { requests } = observe(session);
  await settle();
  await act(async () => LiveSource.made[0]!.emit(live(session)));
  await settle();
  for (const name of ["GoTo M78", "Choose M8", "Choose M20", "Choose M17", "GoTo M79", "GoTo M50"]) {
    expect(named(name)).toBeTruthy();
    expect(rowOf(name).textContent).toMatch(new RegExp(`^${name.split(" ")[1]}`));
  }
  fireEvent.click(named("GoTo M78"));
  await settle();
  expect(writes(requests)).toMatchObject([
    { method: "PUT", url: "/api/session", body: JSON.stringify({ target: "M78" }) },
    { method: "POST", url: "/api/goto" },
  ]);
});

it("US8-S7: without a mount every row only chooses", async () => {
  const session = aimed(ON);
  const { mount: _mount, ...withoutMount } = session;
  const { requests } = observe(withoutMount);
  await settle();
  await act(async () => LiveSource.made[0]!.emit(live(withoutMount)));
  await settle();
  expect(named("Choose M78")).toBeTruthy();
  expect(named("Choose M79")).toBeTruthy();
  expect(
    within(nextTargets())
      .queryAllByRole("button")
      .some((b) => b.textContent?.startsWith("GoTo")),
  ).toBe(false);
  fireEvent.click(named("Choose M78"));
  await settle();
  expect(writes(requests)).toHaveLength(1);
  expect(writes(requests)[0]).toMatchObject({
    method: "PUT",
    url: "/api/session",
    body: JSON.stringify({ target: "M78" }),
  });
});

it("US8-S8: with no target Search every target follows the rows and opens the sheet", async () => {
  observe(K);
  await settle();
  await act(async () => LiveSource.made[0]!.emit(live(K)));
  await settle();
  const main = screen.getByRole("main");
  const search = within(main).getByRole("button", { name: "Search every target" });
  const rows = within(main).getByRole("region", { name: "What to look at next" });
  expect(rows.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(search);
  expect(screen.getByRole("dialog", { name: "Choose a target" })).toBeTruthy();
});
