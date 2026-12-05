// Oracles: US7-S5 to US7-S8's push words, on-target words and upload rule.
import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { aimed, observe, PUSH } from "../test/observe";
import { BARE, ON } from "../test/observeTarget";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const target = () => screen.getByRole("region", { name: "Target M42" });
const before = (a: Element, b: Element) =>
  expect(Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US7-S5: a pointable target reads its name, kind, push and away with age", async () => {
  observe(aimed(PUSH));
  await settle();
  const region = target();
  const heading = within(region).getByRole("heading", { level: 1, name: "M42 · Great Orion Nebula" });
  expect(within(region).getByText("Nebula with cluster · Pointable now")).toBeTruthy();
  const push = region.querySelector("[data-push]");
  expect(push?.textContent).toBe("right 2.7° · down 1.4°");
  before(heading, push!);
  expect(within(region).getByText("5.5° away · pointing 1 s ago")).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Pointing" })).toBeNull();
});

it("US7-S6: both axes rounding to zero read on target with whole arcseconds", async () => {
  observe(aimed(ON));
  await settle();
  const region = target();
  expect(region.textContent).toContain("On target · 14″");
  expect(region.querySelector("[data-push]")).toBeNull();
});

it("US7-S6: on target with no separation reads on target alone", async () => {
  observe(aimed({ class: "pointable", turn_deg: 0.04, tilt_deg: -0.03 }));
  await settle();
  const region = target();
  expect(region.textContent).toContain("On target");
  expect(region.textContent).not.toMatch(/On target ·/);
  expect(region.querySelector("[data-push]")).toBeNull();
});

it("US7-S7: pointable with no turn and tilt waits for a live solve", async () => {
  observe(aimed(BARE));
  await settle();
  const region = target();
  expect(within(region).getByText("Waiting for a live solve.")).toBeTruthy();
  expect(region.querySelector("[data-push]")).toBeNull();
});

it("US7-S8: a pointing solved on Tools gives no push, on-target or turn words", async () => {
  for (const guidance of [PUSH, ON]) {
    cleanup();
    const session = aimed(guidance);
    observe({ ...session, pointing: { ...session.pointing!, source: "upload" } });
    await settle();
    const region = target();
    expect(within(region).getByText("Waiting for a live solve.")).toBeTruthy();
    expect(region.querySelector("[data-push]")).toBeNull();
    expect(within(region).queryByText(/^On target/)).toBeNull();
    expect(within(region).queryByText(/^turn /)).toBeNull();
  }
});
