// Oracles: 070 US6-S1–S3 and US1's supplied views. Words, order and attributes are exact;
// the colour hold lasts 10,000 ms on the test's clock.
import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { image } from "../test/image";
import { PAIRED, V_STACKED, V_STACKING } from "../test/imageViews";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("US6-S1: leads an active run with its only stack picture and puts Stack in More", async () => {
  image(V_STACKING, { session: PAIRED });
  const tools = await screen.findByRole("list", { name: "Image tools" });
  const figure = screen.getByRole("figure", { name: "Stack picture" });
  expect(figure.tagName).toBe("FIGURE");
  const target = screen.getByRole("region", { name: "Target M42" });
  const run = screen.getByRole("region", { name: "Imaging run" });
  expect(target.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(figure.compareDocumentPosition(run) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const picture = within(figure).getByRole("img", { name: "Stack of 648 subs" });
  expect(picture.getAttribute("src")).toBe("/api/imaging/stack/preview.jpg?n=648");
  expect(picture.classList.contains("photo")).toBe(true);
  expect(within(figure).getByText("Stack of 648 subs · 54 min 0 s of exposure").tagName).toBe("FIGCAPTION");
  expect(screen.getAllByRole("img")).toEqual([picture]);
  expect(screen.queryByRole("region", { name: "Imaging frame" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Preview frames" })).toBeNull();
  expect(within(tools).getByRole("button", { name: "Camera & settings" })).toBeTruthy();
  expect(within(tools).queryByRole("button", { name: "Centre" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Stack" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "More" }));
  const more = screen.getByRole("region", { name: "More" });
  const stack = within(more).getByRole("region", { name: "Stack" });
  expect(more.lastElementChild).toBe(stack);
  expect(within(stack).queryByRole("img")).toBeNull();
  expect(screen.getAllByRole("figure", { name: "Stack picture" })).toEqual([figure]);
  expect(screen.getAllByRole("img")).toEqual([picture]);
});

it("US6-S2: holds the figure's colour at night for at most ten seconds", async () => {
  vi.useFakeTimers();
  image(V_STACKING, { night: true });
  await act(() => vi.advanceTimersByTimeAsync(0));
  const figure = within(screen.getByRole("figure", { name: "Stack picture" }));
  const picture = figure.getByRole("img", { name: "Stack of 648 subs" });
  const hold = figure.getByRole("button", { name: "Hold to see colour" });
  figure.getByText("The picture is red at night. Hold the control to see its colours for up to 10 seconds.");
  expect(hold.getAttribute("aria-pressed")).toBe("false");
  expect(picture.classList.contains("photo")).toBe(true);
  fireEvent.pointerDown(hold);
  expect(hold.getAttribute("aria-pressed")).toBe("true");
  expect(picture.classList.contains("photo")).toBe(false);
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(picture.classList.contains("photo")).toBe(true);
  expect(hold.getAttribute("aria-pressed")).toBe("false");
});

it("US6-S3: puts the standalone stack's picture after its Stack region", async () => {
  image(V_STACKED);
  const stack = await screen.findByRole("region", { name: "Stack" });
  expect(within(stack).getByRole("status").textContent).toMatch(/^Stack 2026-01-16T03-00-00Z: 1396 subs stacked/);
  expect(within(stack).queryByRole("img")).toBeNull();
  const figure = screen.getByRole("figure", { name: "Stack picture" });
  expect(stack.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(figure).getByRole("img", { name: "Stack of 1396 subs" })).toBeTruthy();
  expect(within(figure).queryByRole("button", { name: "Hold to see colour" })).toBeNull();
});
