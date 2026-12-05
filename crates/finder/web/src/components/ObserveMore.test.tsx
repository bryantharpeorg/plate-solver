// Oracles: US6-S1–S3 and the saved Orion solve. Words, levels and order are exact.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { aimed, K, live, LiveSource, observe, PUSH } from "../test/observe";
import { unsolved } from "../test/observeLive";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const moreButton = () => screen.getByRole("button", { name: "More" });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US6-S1: More opens the chart header, field list and live photo below its button", async () => {
  const session = aimed(PUSH);
  observe(session);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(session)));
  const button = moreButton();
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("region", { name: "More" })).toBeNull();
  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const more = screen.getByRole("region", { name: "More" });
  expect(button.getAttribute("aria-controls")).toBe(more.id);
  const header = within(more).getByRole("region", { name: "Orion" });
  expect(within(header).getByRole("heading", { name: "Orion", level: 2 })).toBeTruthy();
  expect(within(header).getByText("30 of 67 stars matched", { exact: true })).toBeTruthy();
  const field = within(more).getByRole("heading", { name: "In the field" });
  const photo = within(more).getByRole("img", { name: "Live preview, frame 42" });
  for (const [first, next] of [
    [button, header],
    [header, field],
    [field, photo],
  ] as const) {
    expect(Boolean(first.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  }
  expect(screen.getAllByRole("heading", { name: "Orion" })).toHaveLength(1);
  expect(within(more).queryByRole("button", { name: /^Try again/ })).toBeNull();
  expect(screen.getByRole("main").lastElementChild?.contains(more)).toBe(true);
});

it("US6-S2: closing More removes its region and photo", async () => {
  const session = aimed(PUSH);
  observe(session);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(session)));
  fireEvent.click(moreButton());
  expect(screen.getByRole("region", { name: "More" })).toBeTruthy();
  fireEvent.click(moreButton());
  expect(moreButton().getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("region", { name: "More" })).toBeNull();
  expect(screen.queryByRole("img", { name: /^Live preview/ })).toBeNull();
});

it("US6-S3: More without a live report or guidance has no chart header or turn line", async () => {
  observe(K);
  await settle();
  fireEvent.click(moreButton());
  const more = within(screen.getByRole("region", { name: "More" }));
  expect(more.queryByRole("heading", { level: 2 })).toBeNull();
  expect(more.queryByText(/^turn /)).toBeNull();
});

it.each([undefined, 12])("FR-011: the live header uses sigma %s and offers no retry", async (sigma) => {
  observe({ ...K, camera_settings: sigma === undefined ? undefined : { exposure_ms: 200, gain: 1, sigma } });
  await settle();
  act(() => LiveSource.made[0]!.emit(unsolved));
  fireEvent.click(moreButton());
  const more = within(screen.getByRole("region", { name: "More" }));
  const header = more.getByRole("region", { name: "No match" });
  expect(within(header).getByRole("heading", { name: "No match", level: 2 })).toBeTruthy();
  expect(header.textContent).toContain(`5 stars detected at ${sigma ?? 8}σ`);
  expect(more.queryByRole("button", { name: /^Try again/ })).toBeNull();
  expect(more.queryByRole("heading", { name: "In the field" })).toBeNull();
});
