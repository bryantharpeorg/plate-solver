// US1's oracles are spec 070's literal views and state words; comparisons are exact.
import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { image } from "../test/image";
import { PAUSED, PAIRED, READY, ROWS, STACKING } from "../test/imageViews";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function description(button: HTMLElement) {
  return document.getElementById(button.getAttribute("aria-describedby")!)!;
}

describe("Image tools", () => {
  it("US1-S1: follows Stack with three closed rows and their state lines", async () => {
    image(ROWS, { session: PAIRED });
    const tools = await screen.findByRole("list", { name: "Image tools" });
    expect(
      screen.getByRole("region", { name: "Stack" }).compareDocumentPosition(tools) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const items = within(tools).getAllByRole("listitem");
    const buttons = items.slice(0, 3).map((item) => within(item).getByRole("button"));
    for (const [index, name] of ["Focus", "Centre", "Calibration"].entries()) {
      expect(within(items[index]!).getByRole("button", { name, expanded: false })).toBe(buttons[index]);
      expect(screen.queryByRole("region", { name })).toBeNull();
    }
    expect(description(buttons[0]!).textContent).toMatch(/^2\.4 px · /);
    const time = description(buttons[0]!).querySelector("time")!;
    expect(time.dateTime).toBe("2026-01-16T01:40:00.000Z");
    expect(time.textContent).toBe(
      new Date("2026-01-16T01:40:00.000Z").toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
    );
    expect(description(buttons[1]!).textContent).toBe("M42 · frame 3 solved");
    expect(description(buttons[2]!).textContent).toBe("1 dark · no flats");
  });

  it("US1-S2: opens Centre, replaces it with Focus and closes Focus on its second press", async () => {
    image(ROWS, { session: PAIRED });
    const tools = within(await screen.findByRole("list", { name: "Image tools" }));
    const centre = tools.getByRole("button", { name: "Centre", expanded: false });
    fireEvent.click(centre);
    expect(tools.getByRole("button", { name: "Centre", expanded: true })).toBe(centre);
    const centreRegion = within(centre.closest("li")!).getByRole("region", { name: "Centre" });
    expect(within(centreRegion).getByRole("button", { name: "Centre M42" })).toBeTruthy();
    fireEvent.click(tools.getByRole("button", { name: "Focus", expanded: false }));
    expect(tools.getByRole("button", { name: "Centre", expanded: false })).toBe(centre);
    expect(screen.queryByRole("region", { name: "Centre" })).toBeNull();
    const focus = tools.getByRole("button", { name: "Focus", expanded: true });
    const focusRegion = within(focus.closest("li")!).getByRole("region", { name: "Focus" });
    expect(within(focusRegion).getByRole("button", { name: "Focus" })).toBeTruthy();
    fireEvent.click(tools.getByRole("button", { name: "Focus", expanded: true }));
    expect(screen.queryByRole("region", { name: "Focus" })).toBeNull();
    for (const name of ["Focus", "Centre", "Calibration"]) {
      expect(tools.getByRole("button", { name, expanded: false })).toBeTruthy();
    }
  });

  it("US1-S3: starts with Centre alone when focus and calibration are absent", async () => {
    for (const [session, expected] of [
      [PAIRED, "M42"],
      [undefined, "no target"],
    ] as const) {
      const rendered = image(READY, { session });
      const tools = within(await screen.findByRole("list", { name: "Image tools" }));
      const centre = tools.getAllByRole("button")[0]!;
      expect(tools.getByRole("button", { name: "Centre", expanded: false })).toBe(centre);
      expect(description(centre).textContent).toBe(expected);
      expect(tools.queryByRole("button", { name: "Focus" })).toBeNull();
      expect(tools.queryByRole("button", { name: "Calibration" })).toBeNull();
      rendered.unmount();
    }
  });

  it("US1-S5: a run hides Centre and its focus pause also hides Focus", async () => {
    for (const run of [PAUSED, STACKING]) {
      const rendered = image({ ...ROWS, run });
      const tools = within(await screen.findByRole("list", { name: "Image tools" }));
      expect(tools.getByRole("button", { name: "Calibration", expanded: false })).toBeTruthy();
      expect(tools.queryByRole("button", { name: "Centre" })).toBeNull();
      if (run === PAUSED) {
        expect(tools.queryByRole("button", { name: "Focus" })).toBeNull();
      } else {
        const focus = tools.getByRole("button", { name: "Focus", expanded: false });
        const calibration = tools.getByRole("button", { name: "Calibration", expanded: false });
        expect(focus.compareDocumentPosition(calibration) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      }
      rendered.unmount();
    }
  });

  it("keeps a row open through reads, but closes it when a run hides it", async () => {
    vi.useFakeTimers();
    image(ROWS, { views: [ROWS, ROWS, { ...ROWS, run: PAUSED }, ROWS, { ...ROWS, run: STACKING }, ROWS] });
    await act(() => vi.advanceTimersByTimeAsync(0));
    const tools = within(screen.getByRole("list", { name: "Image tools" }));
    fireEvent.click(tools.getByRole("button", { name: "Focus", expanded: false }));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(tools.getByRole("button", { name: "Focus", expanded: true })).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(tools.queryByRole("button", { name: "Focus" })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(tools.getByRole("button", { name: "Focus", expanded: false })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Focus" })).toBeNull();
    fireEvent.click(tools.getByRole("button", { name: "Centre", expanded: false }));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(tools.queryByRole("button", { name: "Centre" })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(tools.getByRole("button", { name: "Centre", expanded: false })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Centre" })).toBeNull();
  });
});
