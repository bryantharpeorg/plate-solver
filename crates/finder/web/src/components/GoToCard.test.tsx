// Oracles: US18-S1 to US18-S4's card, progress words, steps, counted pointing,
// destination, done line and the GoTos of 067's captured failure.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ObservingSession } from "../api";
import { LiveSource, live, observe } from "../test/observe";
import { CORRECT, DONE, HALTED, SECOND_SYNC, SLEW, STOPPED } from "../test/observeGoTo";
import { SATURN } from "../test/observeTarget";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const target = () => screen.getByRole("region", { name: "Target M42" });
const card = () => screen.getByRole("region", { name: "GoTo" });
const items = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
const current = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .filter((item) => item.getAttribute("aria-current") === "step")
    .map((item) => item.textContent);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US18-S1: the card counts the slew down, its steps and where the mount points", async () => {
  observe(SLEW);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(SLEW)));
  const region = target();
  const goTo = within(region).getByRole("region", { name: "GoTo" });
  expect(within(goTo).getByRole("status").textContent).toBe("Slewing…");
  expect(within(goTo).getByText("11.7° to go")).toBeTruthy();
  const steps = within(goTo).getByRole("list", { name: "GoTo steps" });
  expect(items(steps)).toEqual(["Slew", "Solve", "Correct", "On target"]);
  expect(current(steps)).toEqual(["Slew"]);
  expect(within(goTo).getByText("Counted pointing: alt 41.2° · az 121.5°")).toBeTruthy();
  expect(within(goTo).getByText("Going to alt 29.6° · az 119.8°")).toBeTruthy();
  expect(region.querySelector("[data-push]")).toBeNull();
  expect(within(region).queryByRole("button", { name: "GoTo M42" })).toBeNull();
  expect(within(region).queryByRole("button", { name: "GoTo again" })).toBeNull();
});

it("US18-S2: a correction runs, then the done line and GoTo again stay on the target", async () => {
  const rig = observe(SLEW);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(SLEW)));
  rig.setSession(CORRECT);
  await wait(1000);
  const goTo = card();
  expect(within(goTo).getByRole("status").textContent).toBe("Correction 1 · Planning correction… · 250.4″");
  const steps = within(goTo).getByRole("list", { name: "GoTo steps" });
  expect(current(steps)).toEqual(["Correct"]);
  expect(within(goTo).queryByText(/to go$/)).toBeNull();

  rig.setSession(DONE);
  act(() => LiveSource.made[0]!.emit(live(DONE)));
  await wait(1000);
  expect(screen.queryByRole("region", { name: "GoTo" })).toBeNull();
  const region = target();
  expect(within(region).getByRole("status").textContent).toBe("Correction 1 · On target · 21.3″");
  expect(within(region).getByText("On target · 14″")).toBeTruthy();
  expect(within(region).getByRole("button", { name: "GoTo again" })).toBeTruthy();
  expect(within(region).queryByRole("button", { name: "GoTo M42" })).toBeNull();
});

it("US18-S3: a stopped GoTo keeps its failure and GoTo again, and a halted one its reason", async () => {
  const first = observe(STOPPED);
  await settle();
  let region = target();
  let goTo = within(region).getByRole("region", { name: "GoTo" });
  expect(within(goTo).getByRole("status").textContent).toBe(
    "GoTo failed · the azimuth axis turned 2.2° but the telescope moved 0.1′: check the mount for a snag or a slipping clutch",
  );
  expect(within(goTo).getByRole("button", { name: "GoTo again" })).toBeTruthy();
  expect(region.querySelector("[data-push]")).not.toBeNull();
  expect(within(region).queryByRole("button", { name: "GoTo M42" })).toBeNull();
  fireEvent.click(within(goTo).getByRole("button", { name: "GoTo again" }));
  expect(first.requests.some((r) => r.method === "POST" && r.url === "/api/goto")).toBe(true);

  cleanup();
  observe(HALTED);
  await settle();
  region = target();
  goTo = within(region).getByRole("region", { name: "GoTo" });
  expect(within(goTo).getByRole("status").textContent).toBe("Halted · the observer stopped it");
  expect(within(goTo).getByRole("button", { name: "GoTo again" })).toBeTruthy();
});

it("US18-S4: another target's finished GoTo and a second sync show no card", async () => {
  const saturn: ObservingSession = { ...STOPPED, target: SATURN.target };
  observe(saturn);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(saturn)));
  const region = screen.getByRole("region", { name: "Target Saturn" });
  expect(within(region).queryByRole("region", { name: "GoTo" })).toBeNull();
  expect(within(region).queryByText(/^GoTo failed/)).toBeNull();
  expect((within(region).getByRole("button", { name: "GoTo Saturn" }) as HTMLButtonElement).disabled).toBe(false);

  cleanup();
  observe(SECOND_SYNC);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(SECOND_SYNC)));
  expect(screen.queryByRole("region", { name: "GoTo" })).toBeNull();
  expect((screen.getByRole("button", { name: "GoTo M42" }) as HTMLButtonElement).disabled).toBe(true);
});
