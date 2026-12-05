// Oracles: US7-S1, US7-S2 and US7-S3's words, times and presses.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { aimed, K, M42, observe } from "../test/observe";
import { BELOW, LOW, NEVER, NOSITE, SUN } from "../test/observeTarget";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const target = () => screen.getByRole("region", { name: "Target M42" });
const times = () => [...target().querySelectorAll("time")];

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US7-S1: a stale live pointing says how long there has been no solve", async () => {
  observe(aimed({ class: "pointable", turn_deg: 2.71, tilt_deg: -1.43, separation_deg: 5.53 }));
  await settle();
  await act(() => vi.advanceTimersByTimeAsync(6000));
  const region = target();
  expect(region.textContent).toContain("Pointing stale");
  expect(region.textContent).toContain("no solve for 7 s");
  expect(region.querySelector("[data-push]")).toBeNull();
});

it("US7-S2: below the horizon reads its class, its words and the three times", async () => {
  observe(aimed(BELOW));
  await settle();
  const region = target();
  expect(within(region).getByText("Nebula with cluster · Below the horizon")).toBeTruthy();
  expect(within(region).getByText("M42 · below the horizon")).toBeTruthy();
  expect(times().map((t) => t.dateTime)).toEqual([
    "2026-01-16T09:30:00.000Z",
    "2026-01-16T12:00:00.000Z",
    "2026-01-16T16:00:00.000Z",
  ]);
  expect(times().map((t) => t.parentElement?.textContent?.split(/\s/)[0])).toEqual(["Rises", "Transits", "Sets"]);
});

it("US7-S2: too low reads its words and the same three times", async () => {
  observe(aimed(LOW));
  await settle();
  const region = target();
  expect(within(region).getByText("M42 · too low")).toBeTruthy();
  expect(within(region).getByText("under your 15°")).toBeTruthy();
  expect(times().map((t) => t.dateTime)).toEqual([
    "2026-01-16T09:30:00.000Z",
    "2026-01-16T12:00:00.000Z",
    "2026-01-16T16:00:00.000Z",
  ]);
});

it("US7-S2: a target that never reaches the minimum says so with only its transit", async () => {
  observe(aimed(NEVER));
  await settle();
  const region = target();
  expect(within(region).getByText("M42 · too low")).toBeTruthy();
  expect(within(region).getByText("It never reaches 15° at this site.")).toBeTruthy();
  expect(times().map((t) => t.dateTime)).toEqual(["2026-01-16T12:00:00.000Z"]);
  expect(times()[0]?.parentElement?.textContent?.split(/\s/)[0]).toBe("Transits");
});

it("US7-S2: the Sun guard gives its words", async () => {
  observe(aimed(SUN));
  await settle();
  const region = target();
  expect(within(region).getByText("M42 · inside the Sun guard")).toBeTruthy();
  expect(within(region).getByText("The console will not point within 15° of the Sun.")).toBeTruthy();
});

it("US7-S2: no site asks for one and the link pushes Start", async () => {
  observe(aimed(NOSITE));
  await settle();
  const region = target();
  expect(region.textContent).toContain("A site is needed. Set your site on Start.");
  const link = within(region).getByRole("link", { name: "Set your site" });
  expect(link.getAttribute("href")).toBe("/start");
  const push = vi.spyOn(window.history, "pushState");
  fireEvent.click(link);
  expect(push).toHaveBeenCalledWith(null, "", "/start");
  expect(window.location.pathname).toBe("/start");
});

it("US7-S3: a target with no guidance yet reads its name and loading", async () => {
  observe({ ...K, target: M42 });
  await settle();
  const region = target();
  expect(within(region).getByRole("heading", { level: 1, name: "M42 · Great Orion Nebula" })).toBeTruthy();
  expect(within(region).getByText("Nebula with cluster")).toBeTruthy();
  expect(within(region).getByText("Loading guidance…")).toBeTruthy();
  expect(within(region).queryByText("Pointable now")).toBeNull();
});
