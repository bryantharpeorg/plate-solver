// US6-S1–S5: the page says why Track and the stack stopped.
// Oracle: spec.md's literal session, stack and steering views and its exact words;
// the queries are the roles the observer's assistive technology sees.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ImagingSteering, ImagingView, ObservingSession, SessionTrack, StackView, Target } from "../api";
import { StackBlock } from "./StackBlock";
import { SteeringBlock } from "./SteeringBlock";
import { TrackControl } from "./TrackControl";

const M42 = { id: "M42", messier: "M42" } as Target;
const MOUNT = { board: "scope", firmware: "1", moving: false };

function session(track: SessionTrack, connected: boolean): ObservingSession {
  return {
    site: null,
    target: M42,
    mount: { ...MOUNT, connected },
    track: { ...track, target: M42 },
  };
}

function trackRegion() {
  return within(screen.getByRole("region", { name: "Track" }));
}

describe("US6-S1: an ending named by the mount", () => {
  it("says why Track ended", () => {
    render(
      <TrackControl
        session={session(
          {
            wanted: false,
            state: "off",
            ended_reason: "mount_error",
            ended_detail: "mount not connected",
          },
          true,
        )}
      />,
    );
    expect(trackRegion().getByRole("status").textContent).toBe(
      "Tracking ended: the mount stopped answering (mount not connected).",
    );
  });
});

describe("US6-S2: the mount does not answer", () => {
  it("shows the ended or restarting line without a switch, and nothing when there is no line", () => {
    const ended: SessionTrack = {
      wanted: false,
      state: "off",
      ended_reason: "mount_error",
      ended_detail: "mount not connected",
    };
    const { rerender } = render(<TrackControl session={session(ended, false)} />);
    expect(trackRegion().getByRole("status").textContent).toBe(
      "Tracking ended: the mount stopped answering (mount not connected).",
    );
    expect(screen.queryByRole("switch")).toBeNull();

    rerender(
      <TrackControl
        session={session(
          {
            wanted: true,
            state: "restarting",
            ended_reason: "mount_error",
            ended_detail: "mount not connected",
          },
          false,
        )}
      />,
    );
    expect(trackRegion().getByRole("status").textContent).toBe(
      "Track restarting after the mount stopped answering (mount not connected)",
    );
    expect(screen.queryByRole("switch")).toBeNull();

    rerender(<TrackControl session={session({ wanted: true, state: "tracking" }, false)} />);
    expect(screen.queryByRole("region", { name: "Track" })).toBeNull();
  });
});

describe("US6-S3: Track restarting after a lost link", () => {
  it("says so and keeps the switch on", () => {
    render(<TrackControl session={session({ wanted: true, state: "restarting", ended_reason: "link_lost" }, true)} />);
    expect(trackRegion().getByRole("status").textContent).toBe("Track restarting after the scope link was lost");
    expect(trackRegion().getByRole("switch", { name: "Track" }).getAttribute("aria-checked")).toBe("true");
  });
});

describe("US6-S4: a stack paused by Track", () => {
  it("shows the stack's paused words as a status", () => {
    const paused = {
      reason: "mount_error",
      words: "Track ended: the mount stopped answering (mount not connected). Turn Track on to go on.",
    };
    const stack: StackView = {
      state: "stacking",
      id: "2026-12-07T20-00-00Z-M42",
      started_at: 1796692800,
      options: { reject: true, focus_gate: true, gains: [1, 1, 1], stretch: 10 },
      taken: 3,
      stacked: 2,
      queued: 0,
      dropped: {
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
      },
      exposure_s: 120,
      paused,
    };
    render(<StackBlock view={{ state: "ready", stack }} night={false} onChange={vi.fn()} />);
    const statuses = within(screen.getByRole("region", { name: "Stack" }))
      .getAllByRole("status")
      .map((element) => element.textContent);
    expect(statuses).toContain(paused.words);
  });
});

describe("US6-S5: the tracker's pause words", () => {
  it("gives each new pause its own line", () => {
    const view = (pause: string): ImagingView => {
      const steering: ImagingSteering = {
        smear_px: 6,
        on: true,
        step_share: 0.5,
        rate_share: 0.3,
        source: "tracker",
        holding: true,
        steady: false,
        waiting: true,
        pause,
        subs: 0,
        dropped_not_steady: 0,
        limited: false,
        over_limit: false,
      };
      return { state: "ready", steering };
    };
    const { rerender } = render(<SteeringBlock view={view("mount_trouble")} />);
    expect(screen.getByRole("status").textContent).toBe("Exposures paused for a moment: the mount is not answering");
    rerender(<SteeringBlock view={view("restarting")} />);
    expect(screen.getByRole("status").textContent).toBe("Exposures paused: Track is restarting");
    rerender(<SteeringBlock view={view("waiting_for_track")} />);
    expect(screen.getByRole("status").textContent).toBe("Exposures paused: waiting for Track to track again");
  });
});
