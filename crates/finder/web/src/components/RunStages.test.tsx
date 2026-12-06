// Oracles: spec 070 US5's literal words and US1's supplied views; comparisons are exact.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { image } from "../test/image";
import { PAIRED, READY, V_CENTRING, V_PAUSED, V_SLEWING, V_STACKING } from "../test/imageViews";

afterEach(() => vi.unstubAllGlobals());

function after(first: HTMLElement, second: HTMLElement) {
  expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
}

describe("Imaging run details", () => {
  it("US5-S1: says the current settings and whether every sub will be kept", async () => {
    image(READY);
    const run = within(await screen.findByRole("region", { name: "Imaging run" }));
    const keep = run.getByRole<HTMLInputElement>("checkbox", { name: "Keep every sub" });
    expect(keep.checked).toBe(true);
    after(keep.closest("label")!, run.getByText("1 s subs · gain 120 · sensor 20.0 °C · keeps every sub"));
    fireEvent.click(keep);
    expect(keep.checked).toBe(false);
    after(
      keep.closest("label")!,
      run.getByText("1 s subs · gain 120 · sensor 20.0 °C · keeps the stack, not each sub"),
    );
    expect(run.queryByRole("status")).toBeNull();
    expect(run.queryByRole("alert")).toBeNull();
  });

  it("US5-S2: shows completed, current and upcoming stages for centring and slewing", async () => {
    const centring = image(V_CENTRING);
    let region = await screen.findByRole("region", { name: "Imaging run" });
    let run = within(region);
    expect(run.getAllByRole("status").map((node) => node.textContent)).toEqual([
      "Centring M42: 41.3″ off, correction 2.",
    ]);
    let stages = run.getByRole("list", { name: "Run stages" });
    expect(stages.tagName).toBe("OL");
    after(run.getByRole("status"), stages);
    let items = within(stages).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "✓ GoTo",
      "✓ Track on",
      "✓ Focus check · 2.4 px · fine",
      "→ Centre M42 · correction 2",
      "· Stack",
    ]);
    expect(items.map((item) => item.getAttribute("aria-current"))).toEqual([null, null, null, "step", null]);
    expect(within(stages).queryByRole("status")).toBeNull();
    expect(within(stages).queryByRole("alert")).toBeNull();

    centring.unmount();
    image(V_SLEWING);
    region = await screen.findByRole("region", { name: "Imaging run" });
    run = within(region);
    stages = run.getByRole("list", { name: "Run stages" });
    items = within(stages).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "→ GoTo",
      "· Track on",
      "· Focus check",
      "· Centre M42",
      "· Stack",
    ]);
    expect(items.map((item) => item.getAttribute("aria-current"))).toEqual(["step", null, null, null, null]);
  });

  it("US5-S3: puts the focusing last inside the pause after its three run controls", async () => {
    image(V_PAUSED);
    const region = await screen.findByRole("region", { name: "Imaging run" });
    const run = within(region);
    expect(run.queryByRole("list", { name: "Run stages" })).toBeNull();
    run.getByText("Stars 3.1 px · best tonight 2.4 px");
    const check = run.getByRole("button", { name: "Check focus again" });
    const anyway = run.getByRole("button", { name: "Go anyway" });
    const stop = run.getByRole("button", { name: "Stop imaging run" });
    after(check, anyway);
    after(anyway, stop);
    const focus = run.getByRole("region", { name: "Focus" });
    after(stop, focus);
    expect(region.lastElementChild).toBe(focus);
    expect(within(focus).getByRole("button", { name: "Focus" })).toBeTruthy();
    expect(
      within(screen.getByRole("list", { name: "Image tools" })).queryByRole("button", { name: "Focus" }),
    ).toBeNull();
  });

  it("US5-S5: shows tracking, focus and sensor numbers after the stack counts with one status", async () => {
    image(V_STACKING, { session: PAIRED });
    const region = await screen.findByRole("region", { name: "Imaging run" });
    const run = within(region);
    const counts = run.getByText("648 stacked · 12 dropped (not solved 8, soft 4)");
    const terms = run.getAllByRole("term");
    expect(terms.map((term) => term.textContent)).toEqual(["Tracking", "Focus", "Sensor"]);
    expect(run.getAllByRole("definition").map((value) => value.textContent)).toEqual(["3.2″", "2.5 px", "-10.0 °C"]);
    for (const term of terms) {
      after(counts, term);
      expect(term.parentElement?.tagName).toBe("DL");
      expect(term.nextElementSibling?.tagName).toBe("DD");
    }
    expect(run.getAllByRole("status").map((node) => node.textContent)).toEqual([
      "Stacking M42: 648 stacked, 12 dropped.",
    ]);
    expect(run.queryByRole("list", { name: "Run stages" })).toBeNull();
  });
});
