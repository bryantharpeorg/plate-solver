// Oracle: US6-S5's exact words and rounding of the saved TRACKING readout.
// The rig supplies time; turn and tilt disappear after the live pointing is stale.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LiveSource, PUSH, TRACKING, aimed, live, observe } from "../test/observe";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("US6-S5: keeps turn, tilt and Track's readout in More, with only live fresh directions", async () => {
  const session = {
    ...aimed(PUSH),
    track: TRACKING,
    imaging_camera: { width_mm: 23.5, height_mm: 15.6, pitch_um: 3.76 },
  };
  const view = observe(session);
  await act(() => vi.advanceTimersByTimeAsync(0));
  act(() => LiveSource.made[0]!.emit(live(session)));
  fireEvent.click(screen.getByRole("button", { name: "More" }));
  const more = within(screen.getByRole("region", { name: "More" }));
  const turn = more.getByText("turn clockwise 3° · tilt down 1°", { exact: true });
  const header = more.getByRole("region", { name: "Orion" });
  expect(header.compareDocumentPosition(turn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  for (const [term, value] of [
    ["Tracking error (RMS, last minute)", "5″"],
    ["Field rotation", "0.25°/min"],
    ["Longest exposure (1 px smear)", "3.7 s"],
  ]) {
    // Match each term with its own definition, rather than any value elsewhere.
    const dt = more.getByText(term!, { exact: true });
    expect(dt.tagName).toBe("DT");
    expect(dt.nextElementSibling?.textContent).toBe(value);
  }
  const readout = more.getByText("Tracking error (RMS, last minute)").closest("dl")!;
  expect(turn.compareDocumentPosition(readout) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(
    readout.compareDocumentPosition(more.getByRole("heading", { name: "In the field" })) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    within(screen.getByRole("region", { name: "Track" })).queryByText("Tracking error (RMS, last minute)"),
  ).toBeNull();
  expect(within(screen.getByRole("region", { name: "Target M42" })).queryByText(/^turn /)).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(6000));
  expect(more.queryByText(/^turn /)).toBeNull();
  view.unmount();

  observe({ ...session, pointing: { ...session.pointing!, source: "upload" } });
  await act(() => vi.advanceTimersByTimeAsync(0));
  fireEvent.click(screen.getByRole("button", { name: "More" }));
  expect(within(screen.getByRole("region", { name: "More" })).queryByText(/^turn /)).toBeNull();
});
