// Oracles: US18-S6 to US18-S8: Cancel's stop and read, the corrections the
// page keeps, and the chart's pause while Observe's GoTo slews.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LiveSource, live, observe } from "../test/observe";
import { CORRECT, DONE, SECOND_SYNC, SLEW } from "../test/observeGoTo";
import { SATURN } from "../test/observeTarget";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
// Fake timers: flush the fetches' promise chains instead of Testing Library's polling.
const flush = () =>
  act(async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
const target = () => screen.getByRole("region", { name: "Target M42" });
const card = () => screen.getByRole("region", { name: "GoTo" });
const names = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US18-S6: Cancel GoTo stops the mount with no body and reads the session again", async () => {
  const { requests } = observe(SLEW);
  await settle();
  fireEvent.click(within(card()).getByRole("button", { name: "Cancel GoTo" }));
  await flush();
  const stop = requests.findIndex((r) => r.method === "POST" && r.url === "/api/stop");
  expect(stop).toBeGreaterThanOrEqual(0);
  expect(requests[stop]!.body).toBeUndefined();
  expect(requests.slice(stop + 1).some((r) => r.method === "GET" && r.url === "/api/session")).toBe(true);
});

it("US18-S7: each correction is listed once, the done line keeps them, a new start empties them", async () => {
  const rig = observe(SLEW);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(SLEW)));
  rig.setSession(CORRECT);
  await wait(1000);
  let goTo = card();
  expect(within(goTo).getByRole("status").textContent).toBe("Correction 1 · Planning correction… · 250.4″");
  const current = within(goTo)
    .getAllByRole("listitem")
    .filter((item) => item.getAttribute("aria-current") === "step")
    .map((item) => item.textContent);
  expect(current).toEqual(["Correct"]);
  expect(names(within(goTo).getByRole("list", { name: "GoTo corrections" }))).toEqual(["Arrived 250″ off"]);
  expect(within(goTo).queryByText(/to go$/)).toBeNull();
  expect(
    within(screen.getByRole("main")).getByRole("img", {
      name: "Chart of Live frame 42 with the solution drawn on it",
    }),
  ).toBeTruthy();

  rig.setSession(DONE);
  act(() => LiveSource.made[0]!.emit(live(DONE)));
  await wait(1000);
  expect(screen.queryByRole("region", { name: "GoTo" })).toBeNull();
  const region = target();
  expect(within(region).getByRole("status").textContent).toBe("Correction 1 · On target · 21.3″");
  expect(within(region).getByText("On target · 14″")).toBeTruthy();
  expect(names(within(region).getByRole("list", { name: "GoTo corrections" }))).toEqual([
    "Arrived 250″ off",
    "Correction 1 · 21″ off",
  ]);
  expect(within(region).getByRole("button", { name: "GoTo again" })).toBeTruthy();
  expect(within(region).queryByRole("button", { name: "GoTo M42" })).toBeNull();

  rig.setSession(SLEW);
  await wait(1000);
  goTo = card();
  expect(within(goTo).queryByRole("list", { name: "GoTo corrections" })).toBeNull();

  rig.setSession({ ...CORRECT, target: SATURN.target });
  await wait(1000);
  const saturn = screen.getByRole("region", { name: "Target Saturn" });
  goTo = within(saturn).getByRole("region", { name: "GoTo" });
  expect(within(goTo).queryByRole("list", { name: "GoTo corrections" })).toBeNull();
});

it("US18-S8: the chart steps aside only for Observe's own slew", async () => {
  observe(SLEW);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(SLEW)));
  let main = screen.getByRole("main");
  expect(within(main).getByText("The chart comes back when the mount stops.")).toBeTruthy();
  expect(within(main).queryByRole("img", { name: /^Chart of/ })).toBeNull();
  expect(within(main).queryByText(/^In the field:/)).toBeNull();

  cleanup();
  observe(SECOND_SYNC);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(SECOND_SYNC)));
  main = screen.getByRole("main");
  expect(within(main).queryByRole("list", { name: "GoTo corrections" })).toBeNull();
  expect(within(main).queryByText("The chart comes back when the mount stops.")).toBeNull();
  expect(within(main).getByRole("img", { name: "Chart of Live frame 42 with the solution drawn on it" })).toBeTruthy();
});
