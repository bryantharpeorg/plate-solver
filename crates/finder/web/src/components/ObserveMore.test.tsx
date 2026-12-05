// Oracles: US6-S1–S3 and Orion's saved solve. Words, roles and order are exact.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { K, LiveSource, PUSH, aimed, live, observe } from "../test/observe";
import { unsolved } from "../test/observeLive";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("US6-S1: opens the live chart header, field list and preview in More", async () => {
  const session = aimed(PUSH);
  observe(session);
  await act(() => vi.advanceTimersByTimeAsync(0));
  act(() => LiveSource.made[0]!.emit(live(session)));
  const button = screen.getByRole("button", { name: "More" });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("region", { name: "More" })).toBeNull();
  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const region = screen.getByRole("region", { name: "More" });
  expect(region.id).toBe(button.getAttribute("aria-controls"));
  const more = within(region);
  const header = more.getByRole("region", { name: "Orion" });
  expect(within(header).getByRole("heading", { name: "Orion", level: 2 })).toBeTruthy();
  expect(within(header).getByText("30 of 67 stars matched", { exact: true })).toBeTruthy();
  const field = more.getByRole("heading", { name: "In the field" });
  const preview = more.getByRole("img", { name: "Live preview, frame 42" });
  expect(header.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(field.compareDocumentPosition(preview) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getAllByRole("heading", { name: "Orion" })).toHaveLength(1);
  expect(more.queryByRole("button", { name: /^Try again/ })).toBeNull();
  expect(screen.getByRole("main").lastElementChild!.contains(button)).toBe(true);
});

it("US6-S2: closes More and removes its preview", async () => {
  const session = aimed(PUSH);
  observe(session);
  await act(() => vi.advanceTimersByTimeAsync(0));
  act(() => LiveSource.made[0]!.emit(live(session)));
  const button = screen.getByRole("button", { name: "More" });
  fireEvent.click(button);
  expect(screen.getByRole("region", { name: "More" })).toBeTruthy();
  fireEvent.click(button);
  expect(screen.queryByRole("region", { name: "More" })).toBeNull();
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("img", { name: /^Live preview/ })).toBeNull();
});

it("US6-S3: opens More without a live report or directions", async () => {
  observe(K);
  await act(() => vi.advanceTimersByTimeAsync(0));
  fireEvent.click(screen.getByRole("button", { name: "More" }));
  const more = within(screen.getByRole("region", { name: "More" }));
  expect(more.queryByRole("heading", { level: 2 })).toBeNull();
  expect(more.queryByText(/^turn /)).toBeNull();
});

it.each([undefined, 6])("FR-011: uses the live solve's threshold (%s) without offering a retry", async (sigma) => {
  observe({ ...K, ...(sigma !== undefined && { camera_settings: { exposure_ms: 200, gain: 1, sigma } }) });
  await act(() => vi.advanceTimersByTimeAsync(0));
  act(() => LiveSource.made[0]!.emit(unsolved));
  fireEvent.click(screen.getByRole("button", { name: "More" }));
  const more = within(screen.getByRole("region", { name: "More" }));
  const header = within(more.getByRole("region", { name: "No match" }));
  expect(header.getByRole("heading", { name: "No match", level: 2 })).toBeTruthy();
  expect(header.getByText(new RegExp(`stars detected at ${sigma ?? 8}σ`))).toBeTruthy();
  expect(more.queryByRole("button", { name: /^Try again/ })).toBeNull();
  expect(more.queryByRole("heading", { name: "In the field" })).toBeNull();
});
