// Oracles: US2-S1–S3, the saved ORION2 report, and FR-004's radius rule.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SolveReport } from "../api";
import { ORION2 } from "../test/fixtures";
import { K, live, LiveSource, observe } from "../test/observe";
import { Chart, DEFAULT_LAYERS } from "./Chart";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const dots = (container: HTMLElement) => [...container.querySelectorAll<SVGCircleElement>("figure circle.dot")];
const radius = (container: HTMLElement, id: string) =>
  Number(container.querySelector(`circle.dot[data-dot="${id}"]`)!.getAttribute("r"));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the steady chart", () => {
  it("US2-S1: keeps every catalog star's dot through a live frame's changed matches", () => {
    const first = render(
      <Chart
        report={ORION2}
        imageUrl="/frame.jpg"
        label="Live frame 42"
        busy={false}
        layers={DEFAULT_LAYERS}
        onLayers={() => {}}
        live
      />,
    );
    const before = new Map(dots(first.container).map((dot) => [dot.getAttribute("data-dot"), dot]));
    expect(before.size).toBe(55);
    expect([...before.keys()].sort()).toEqual(ORION2.stars.map((s) => s.id).sort());
    const ratio = radius(first.container, "HIP 26727") / radius(first.container, "HIP 28413");
    expect(Math.abs(ratio / ((3 - 0.3 * 1.74) / (3 - 0.3 * 4.53)) - 1)).toBeLessThan(0.01);
    expect(first.container.querySelectorAll(".mark-matched")).toHaveLength(30);
    expect(first.container.querySelectorAll(".mark-expected")).toHaveLength(25);

    // The next frame solves the same stars, but none is matched or detected.
    const stars = ORION2.stars.map(({ detected: _detected, ...star }) => ({ ...star, matched: false }));
    const next: SolveReport = { ...ORION2, stars };
    first.rerender(
      <Chart
        report={next}
        imageUrl="/frame.jpg"
        label="Live frame 42"
        busy={false}
        layers={DEFAULT_LAYERS}
        onLayers={() => {}}
        live
      />,
    );
    const after = new Map(dots(first.container).map((dot) => [dot.getAttribute("data-dot"), dot]));
    expect(after.size).toBe(55);
    for (const [id, dot] of before) {
      expect(after.get(id)).toBe(dot);
      expect(Number(after.get(id)!.getAttribute("r"))).toBe(Number(dot.getAttribute("r")));
    }
    expect(first.container.querySelectorAll(".mark-matched")).toHaveLength(0);
    expect(first.container.querySelectorAll(".mark-expected")).toHaveLength(55);
  });

  it("US2-S2: keeps every dot when the legend's Matched and Unseen chips are off", () => {
    function Harness() {
      const [layers, setLayers] = useState(DEFAULT_LAYERS);
      return (
        <Chart report={ORION2} imageUrl="/frame.jpg" label="frame" busy={false} layers={layers} onLayers={setLayers} />
      );
    }
    const { container } = render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /^Matched/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Unseen/ }));
    expect(container.querySelectorAll("[data-star]")).toHaveLength(0);
    expect(container.querySelectorAll("figure circle.dot")).toHaveLength(55);
  });

  it("US2-S3: Observe charts live with no sky survey", async () => {
    observe(K);
    await settle();
    await act(async () => LiveSource.made[0]!.emit(live(K)));
    await settle();
    expect(screen.getByRole("img", { name: "Chart of Live frame 42 with the solution drawn on it" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Show the survey image" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "The same field in a sky survey" })).toBeNull();
  });
});
