// Oracles: US18's GoTos (spec.md's "The GoTos") on 067's fields and FR-030's
// target_id, which every GoTo names M42's id and a second sync does not name.
import type { GoToProgress, ObservingSession } from "../api";
import { aimed, K, TIME } from "./observe";
import { ON, PUSH } from "./observeTarget";

const still = K.mount;
const slewing: GoToProgress = {
  state: "slewing",
  correction: 0,
  error_arcsec: null,
  reason: null,
  destination: { alt_deg: 29.6, az_deg: 119.8, to_go_deg: 11.73 },
  target_id: "NGC 1976",
};

export const SLEW: ObservingSession = {
  ...aimed(PUSH),
  goto: slewing,
  mount: {
    connected: true,
    board: null,
    firmware: null,
    moving: true,
    counted: { source: "counts", alt_deg: 41.2, az_deg: 121.5, ra_deg: 80.1, dec_deg: 2.3, time: TIME },
  },
};

export const CORRECT: ObservingSession = {
  ...aimed(PUSH),
  goto: { state: "correcting", correction: 1, error_arcsec: 250.4, reason: null, target_id: "NGC 1976" },
  mount: still,
};

export const DONE: ObservingSession = {
  ...aimed(ON),
  goto: { state: "done", correction: 1, error_arcsec: 21.3, reason: null, target_id: "NGC 1976" },
  mount: still,
};

export const STOPPED: ObservingSession = {
  ...aimed(PUSH),
  goto: {
    state: "failed",
    correction: 0,
    error_arcsec: null,
    reason:
      "the azimuth axis turned 2.2° but the telescope moved 0.1′: check the mount for a snag or a slipping clutch",
    target_id: "NGC 1976",
  },
  mount: still,
};

export const HALTED: ObservingSession = {
  ...STOPPED,
  goto: { ...STOPPED.goto!, state: "halted", reason: "the observer stopped it" },
};

/** Start's second sync: the same move with no target named, and the page's motion. */
export const SECOND_SYNC: ObservingSession = {
  ...SLEW,
  goto: { ...SLEW.goto!, target_id: undefined },
  motion: { by: "page", tool: "second_sync", since: TIME },
};
