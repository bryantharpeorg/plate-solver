// Oracles: 063 US21-S1/S2 and FR-023, with the specification's V and O fixtures.
// Words, units, hrefs and request sequences are exact; no numerical tolerance applies.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I, O, V, paired, rig } from "../test/frame";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function firstSolve() {
  const card = within(screen.getByRole("region", { name: "First solve" }));
  expect(card.getByRole("button", { name: "First solve" }).getAttribute("aria-expanded")).toBe("true");
  return card;
}

function calls(api: ReturnType<typeof rig>) {
  return api.fetch.mock.calls.filter(([url]) => String(url).startsWith("/api/overrides"));
}

it("US21-S1: shows the field warning and only the observer's settings, then restores exposure and reads again", async () => {
  vi.useFakeTimers();
  const restored = structuredClone(O);
  restored.overrides[0] = { ...restored.overrides[0]!, override: false };
  const api = rig("/start", {
    session: paired,
    setup: V,
    overrides: O,
    answers: { "GET /api/overrides": [{ body: O }, { body: restored }] },
  });
  await act(async () => {});
  const card = firstSolve();
  expect(card.getByRole("link", { name: "Open Observe to watch it" }).getAttribute("href")).toBe("/");
  expect(card.getByText("Exposure 1000 ms · yours · recommended 400 ms")).toBeTruthy();
  expect(card.getByText("Detection threshold 5 σ · yours · recommended 8 σ")).toBeTruthy();
  expect(card.queryByText(/^Gain/)).toBeNull();
  expect(card.getByText("Database range: 10–30°")).toBeTruthy();
  expect(card.getByRole("button", { name: "Use recommended detection threshold" })).toBeTruthy();
  expect(calls(api)).toEqual([["/api/overrides"]]);
  await act(async () => fireEvent.click(card.getByRole("button", { name: "Use recommended exposure" })));
  expect(calls(api)).toEqual([
    ["/api/overrides"],
    ["/api/overrides/finder_camera.exposure_ms", { method: "DELETE" }],
    ["/api/overrides"],
  ]);
  expect(card.queryByText(/^Exposure/)).toBeNull();
  expect(card.getByText("Detection threshold 5 σ · yours · recommended 8 σ")).toBeTruthy();
});

it("US21-S2: uses automatic without auto_now and safely ignores a non-list overrides answer", async () => {
  vi.useFakeTimers();
  const first = rig("/start", {
    session: paired,
    setup: V,
    overrides: {
      overrides: [{ setting: "finder_camera.exposure_ms", value: 1000, recommended: "auto", override: true }],
    },
  });
  await act(async () => {});
  expect(firstSolve().getByText("Exposure 1000 ms · yours · recommended automatic")).toBeTruthy();
  first.unmount();

  const second = rig("/start", { session: paired, setup: V, overrides: { overrides: "none" } });
  await act(async () => {});
  const card = firstSolve();
  expect(calls(second)).toEqual([["/api/overrides"]]);
  expect(card.queryByText(/^Exposure/)).toBeNull();
  expect(card.queryByText(/^Gain/)).toBeNull();
  expect(card.queryByText(/^Detection threshold/)).toBeNull();
  expect(card.getByRole("link", { name: "Open Observe to watch it" })).toBeTruthy();
});

it("reads only while First solve is open and restores gain and threshold through their own routes", async () => {
  vi.useFakeTimers();
  const api = rig("/start", {
    session: paired,
    setup: I,
    overrides: {
      overrides: [
        { setting: "finder_camera.gain", value: 12, recommended: "auto", auto_now: 0, override: true },
        { setting: "finder_camera.sigma", value: 5, recommended: 8, override: true },
      ],
    },
  });
  await act(async () => {});
  expect(calls(api)).toEqual([]);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "First solve" })));
  const card = firstSolve();
  expect(card.getByText("Gain 12 · yours · recommended 0")).toBeTruthy();
  for (const name of ["gain", "detection threshold"]) {
    await act(async () => fireEvent.click(card.getByRole("button", { name: `Use recommended ${name}` })));
  }
  await act(async () => fireEvent.click(card.getByRole("button", { name: "First solve" })));
  await act(async () => vi.advanceTimersByTimeAsync(5000));
  expect(calls(api)).toHaveLength(5);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "First solve" })));
  expect(calls(api)).toEqual([
    ["/api/overrides"],
    ["/api/overrides/finder_camera.gain", { method: "DELETE" }],
    ["/api/overrides"],
    ["/api/overrides/finder_camera.sigma", { method: "DELETE" }],
    ["/api/overrides"],
    ["/api/overrides"],
  ]);
});

it("keeps a refused restore readable inside the card and leaves the setting in place", async () => {
  vi.useFakeTimers();
  const api = rig("/start", {
    session: paired,
    setup: V,
    overrides: O,
    answers: {
      "DELETE /api/overrides/finder_camera.exposure_ms": {
        status: 409,
        body: { error: "The focus aid holds the camera settings." },
      },
    },
  });
  await act(async () => {});
  const card = firstSolve();
  await act(async () => fireEvent.click(card.getByRole("button", { name: "Use recommended exposure" })));
  expect(card.getByRole("alert").textContent).toBe("The focus aid holds the camera settings.");
  expect(card.getByText("Exposure 1000 ms · yours · recommended 400 ms")).toBeTruthy();
  expect(calls(api)).toHaveLength(2);
});
