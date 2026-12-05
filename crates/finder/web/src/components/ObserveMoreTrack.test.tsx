// Oracle: US6-S5's exact words and rounded TRACKING values; the rig supplies time.
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { aimed, live, LiveSource, observe, PUSH, TRACKING } from "../test/observe";

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const more = () => screen.getByRole("region", { name: "More" });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("US6-S5: More holds fresh turn and tilt and Track's readout, suppressing stale and upload directions", async () => {
  const session = {
    ...aimed(PUSH),
    track: TRACKING,
    imaging_camera: { width_mm: 23.5, height_mm: 15.6, pitch_um: 3.76 },
  };
  const view = observe(session);
  await settle();
  act(() => LiveSource.made[0]!.emit(live(session)));
  fireEvent.click(screen.getByRole("button", { name: "More" }));
  const turn = within(more()).getByText("turn clockwise 3° · tilt down 1°", { exact: true });
  expect(within(screen.getByRole("region", { name: "Target M42" })).queryByText(/^turn /)).toBeNull();
  const header = within(more()).getByRole("region", { name: "Orion" });
  expect(Boolean(header.compareDocumentPosition(turn) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  for (const [term, value] of [
    ["Tracking error (RMS, last minute)", "5″"],
    ["Field rotation", "0.25°/min"],
    ["Longest exposure (1 px smear)", "3.7 s"],
  ]) {
    const label = within(more()).getByText(term!, { exact: true });
    expect(label.tagName).toBe("DT");
    expect(label.nextElementSibling?.textContent).toBe(value);
    expect(Boolean(turn.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(
      Boolean(
        label.compareDocumentPosition(within(more()).getByRole("heading", { name: "In the field" })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  }
  const track = within(screen.getByRole("region", { name: "Track" }));
  expect(track.queryByText("Tracking error (RMS, last minute)", { exact: true })).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(6000));
  expect(within(more()).queryByText(/^turn /)).toBeNull();
  view.unmount();
  observe({ ...session, pointing: { ...session.pointing!, source: "upload" } });
  await settle();
  fireEvent.click(screen.getByRole("button", { name: "More" }));
  expect(within(more()).queryByText(/^turn /)).toBeNull();
});
