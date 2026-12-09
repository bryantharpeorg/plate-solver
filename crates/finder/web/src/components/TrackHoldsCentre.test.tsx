// US7-S1–S3 (074). Oracle: plan.md § The page's literal words and rounding.
// The recorded `tracking` session is an unedited simulator/API capture, so it
// shows what the page adds only once the readout or stack view carries the keys.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ObservingSession, StackDropped, StackView } from "../api";
import recorded from "../test/fixtures/session-track";
import { StackBlock } from "./StackBlock";
import { TrackControl } from "./TrackControl";

afterEach(cleanup);

const session = (name: keyof typeof recorded) => recorded[name] as ObservingSession;
const trackRegion = () => within(screen.getByRole("region", { name: "Track" }));

describe("US7-S1: distance and scatter beside the RMS", () => {
  it("shows each to one decimal with ″ when the readout carries the keys", () => {
    const base = session("tracking");
    const withReadout: ObservingSession = {
      ...base,
      track: {
        ...base.track!,
        readout: {
          rms_arcsec: 5.076255008384328,
          field_rotation_deg_per_min: 0.24959114802233465,
          distance_arcsec: 21.34,
          scatter_arcsec: 2.76,
        },
      },
    };
    render(<TrackControl session={withReadout} />);
    const track = trackRegion();
    expect(track.getByText("Distance (last minute)").nextElementSibling?.textContent).toBe("21.3″");
    expect(track.getByText("Scatter (last minute)").nextElementSibling?.textContent).toBe("2.8″");
    expect(track.getByText("Tracking error (RMS, last minute)")).toBeTruthy();
  });
});

describe("US7-S2: a readout with none of the new keys", () => {
  it("shows neither distance nor scatter on the recorded tracking session", () => {
    render(<TrackControl session={session("tracking")} />);
    const track = trackRegion();
    expect(track.getByText("Tracking error (RMS, last minute)")).toBeTruthy();
    expect(track.queryByText("Distance (last minute)")).toBeNull();
    expect(track.queryByText("Scatter (last minute)")).toBeNull();
  });
});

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

const STACK: StackView = {
  state: "stacking",
  id: "2026-12-07T20-00-00Z-M42",
  started_at: 1796692800,
  options: { reject: true, focus_gate: true, gains: [1, 1, 1], stretch: 10 },
  taken: 2,
  stacked: 1,
  queued: 0,
  dropped: ZERO,
  exposure_s: 15,
};

describe("US7-S3: a stack whose subs were shortened", () => {
  it("says by how much, and says nothing without the key", () => {
    const stack: StackView = { ...STACK, shortened: { asked_s: 15, taken_s: 7.5 } };
    const view = (next: StackView) => (
      <StackBlock view={{ state: "ready", stack: next }} night={false} onChange={vi.fn()} />
    );
    const { rerender } = render(view(stack));
    const block = within(screen.getByRole("region", { name: "Stack" }));
    expect(block.getByText("Subs 7.5 s, shorter than the 15 s asked, to keep corner stars round")).toBeTruthy();
    rerender(view(STACK));
    expect(block.queryByText(/shorter than/)).toBeNull();
  });
});
