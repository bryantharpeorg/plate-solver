// US3-S1 and US3-S2 (FR-007). Oracle: the literal requests, views and words of spec.md
// § User Scenarios and FR-007. Every query is held to the region Stack.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ImagingView, StackDropped, StackView } from "../api";
import { StackBlock } from "./StackBlock";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// 031's ready view, with no stack or calibration.
const READY: ImagingView = {
  state: "ready",
  camera: {
    model: "simulated imaging camera",
    serial: "SIM-0001",
    width: 1236,
    height: 822,
    pixel_um: 19.12,
    bits: 16,
    bayer: "RGGB",
    exposure_ms: { min: 1, max: 3600000 },
    gain: { min: 0, max: 300 },
    offset: { min: 0, max: 100 },
    binnings: [1, 2],
    cooler: true,
  },
  status: { temp_c: 20, cooler_power: 0, set_temp_c: null, exposing: false },
  settings: {
    exposure_ms: 1000,
    gain: 120,
    offset: 10,
    binning: 1,
    roi: { x: 0, y: 0, width: 1236, height: 822 },
    cooler_on: false,
    set_temp_c: null,
    forward_kib_per_s: null,
    save_at_node: false,
  },
};
const ZERO: StackDropped = {
  not_solved: 0,
  too_few_stars: 0,
  solver_failed: 0,
  soft: 0,
  off_field: 0,
  solve_differs: 0,
  settings: 0,
  frame_failed: 0,
  unreadable: 0,
  behind: 0,
  unprocessed: 0,
};
const ID = "2026-01-16T02-00-05Z-M42";
const FILES = `Saved runs/${ID}/stack.fits and stack.png.`;
const STACK: StackView = {
  state: "stacking",
  id: ID,
  started_at: 1768528805,
  options: { reject: true, focus_gate: true, gains: [1, 1, 1], stretch: 10 },
  taken: 14,
  stacked: 9,
  queued: 0,
  dropped: ZERO,
  exposure_s: 90,
};
const ENDED: StackView = {
  ...STACK,
  state: "ended",
  ended_reason: "stopped",
  dropped: { ...ZERO, not_solved: 2, behind: 2, unprocessed: 1 },
  files: {
    fits: `runs/${ID}/stack.fits`,
    png: `runs/${ID}/stack.png`,
    json: `runs/${ID}/stack.json`,
  },
};
// A stack that runs to its count of 20.
const COUNTED: StackView = { ...STACK, options: { ...STACK.options, subs: 20 } };
const COUNTED_END: StackView = {
  ...ENDED,
  ended_reason: "count",
  options: { ...ENDED.options, subs: 20 },
  stacked: 20,
  taken: 23,
  dropped: { ...ZERO, not_solved: 1, behind: 2 },
};
// A stack the observer stopped before its count of 20.
const STOPPED_END: StackView = {
  ...ENDED,
  options: { ...ENDED.options, subs: 20 },
  stacked: 12,
  taken: 14,
  dropped: { ...ZERO, not_solved: 2 },
};
const POST = { method: "POST", headers: { "Content-Type": "application/json" } };

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
function serve(body: unknown, status = 200) {
  const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => response(body, status));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
// One block, re-rendered in place with each view the scenario names.
function block(stack?: StackView) {
  const onChange = vi.fn();
  const view = (next?: StackView) => <StackBlock view={{ ...READY, stack: next }} night={false} onChange={onChange} />;
  const { rerender } = render(view(stack));
  return { onChange, show: (next: StackView) => rerender(view(next)) };
}
const region = () => within(screen.getByRole("region", { name: "Stack" }));
const field = () => region().getByRole("spinbutton", { name: "Stop after (subs)" }) as HTMLInputElement;
const start = () => region().getByRole("button", { name: "Start stacking" });

describe("US3-S1: the count is sent and the field empties once a start is accepted", () => {
  it("starts with the field empty, then posts the count and empties the field", async () => {
    const fetch = serve(READY);
    const { onChange } = block();
    expect(field().value).toBe("");
    fireEvent.click(start());
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    fireEvent.change(field(), { target: { value: "20" } });
    fireEvent.click(start());
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenNthCalledWith(1, "/api/imaging/stack", {
      ...POST,
      body: '{"gains":[1,1,1],"stretch":10}',
    });
    expect(fetch).toHaveBeenNthCalledWith(2, "/api/imaging/stack", {
      ...POST,
      body: '{"gains":[1,1,1],"stretch":10,"subs":20}',
    });
    await waitFor(() => expect(field().value).toBe(""));
  });
});

describe("US3-S1: the counted view and the counted end", () => {
  it("reads Stops at the count while it runs, offering no field, then the counted end's lines", () => {
    const { show } = block(COUNTED);
    expect(region().getByText("Stops at 20 stacked subs.").textContent).toBe("Stops at 20 stacked subs.");
    expect(region().queryByRole("spinbutton", { name: "Stop after (subs)" })).toBeNull();
    show(COUNTED_END);
    expect(region().getByRole("status").textContent).toBe(`Stack ${ID}: 20 subs stacked, 3 dropped. ${FILES}`);
    expect(region().getByText("Stopped at the 20 subs asked for.").textContent).toBe(
      "Stopped at the 20 subs asked for.",
    );
    expect(region().queryByText("Stops at 20 stacked subs.")).toBeNull();
    expect(field().value).toBe("");
  });
});

describe("US3-S2: a refused count and the stopped end", () => {
  it("shows the refusal, keeps the field, calls no change, then renders the stopped end", async () => {
    const fetch = serve({ error: "subs must be a whole number from 1 to 100000" }, 400);
    const { onChange, show } = block();
    fireEvent.change(field(), { target: { value: "0" } });
    fireEvent.click(start());
    expect((await region().findByRole("alert")).textContent).toBe("subs must be a whole number from 1 to 100000");
    expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/imaging/stack", {
      ...POST,
      body: '{"gains":[1,1,1],"stretch":10,"subs":0}',
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(field().value).toBe("0");
    show(STOPPED_END);
    expect(region().getByRole("status").textContent).toBe(`Stack ${ID}: 12 subs stacked, 2 dropped. ${FILES}`);
    expect(region().queryByText(/^Stopped at the/)).toBeNull();
    expect(region().queryByText(/^Stops at/)).toBeNull();
  });

  it("shows neither count line for a stack stopped before its count, or one that runs with none", () => {
    const { show } = block(STOPPED_END);
    expect(region().queryByText(/^Stopped at the/)).toBeNull();
    expect(region().queryByText(/^Stops at/)).toBeNull();
    show(STACK);
    expect(region().queryByText(/^Stops at/)).toBeNull();
  });
});
