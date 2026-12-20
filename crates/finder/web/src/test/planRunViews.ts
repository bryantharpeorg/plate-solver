// Oracles: spec 079's US3 fixtures, written from 077's view and the words of its endings
// (`crates/finder/src/imaging/plan.rs`). Browser tests import this module too.
import type { ImagingView, PlanAlert, PlanView } from "../api";
import { READY, STACKING, TIME, V_PAUSED } from "./imageViews";
import { PLAN_RUNNING } from "./planViews";

export const PLAN_SOUTH: PlanView = { ...PLAN_RUNNING, rest: { alt_deg: 16, az_deg: 180 } };
export const PLAN_RESTARTED: PlanView = {
  ...PLAN_RUNNING,
  alerts: [
    ...PLAN_RUNNING.alerts,
    { kind: "restarted", at: TIME + 6000, message: "The console restarted while the imaging plan ran; it carries on." },
  ],
};
export const PLAN_WAITING: PlanView = {
  ...PLAN_RUNNING,
  state: "waiting",
  current: null,
  items: PLAN_RUNNING.items.map((item, index) =>
    index === 1 ? { ...item, stacked_s: 12000, runs: 2, failures: 1 } : item,
  ),
  next: { at: TIME + 16200 },
  expected: [{ item: 2, start: TIME + 16200, stacking_from: TIME + 16440, end: TIME + 17820, until: "set" }],
};
export const PLAN_NO_CURRENT: PlanView = { ...PLAN_RUNNING, current: null };
export const PLAN_PAUSED: PlanView = {
  ...PLAN_WAITING,
  state: "paused",
  next: { at: TIME + 9900 },
  alerts: [
    ...PLAN_WAITING.alerts,
    {
      kind: "plan_paused",
      at: TIME + 9000,
      message:
        "Two runs in a row saved no stack: Track is off, and the plan tries again every 15 minutes for up to 90 minutes.",
    },
  ],
};
export const PLAN_RESTING: PlanView = { ...PLAN_WAITING, state: "resting", next: null };

const DAWN = "Astronomical dawn: the imaging plan ended. The telescope rests due north at 16°, with the cooler off.";
export const PLAN_DONE: PlanView = {
  ...PLAN_WAITING,
  state: "ended",
  next: null,
  expected: [],
  ended: { reason: "night_end", at: TIME + 31446, message: DAWN, rested: true },
  alerts: [...PLAN_WAITING.alerts, { kind: "plan_ended", at: TIME + 31446, message: DAWN }],
};

const SHARE =
  "Every target has had its share, or none can run again tonight: the imaging plan ended. The rest move failed: the night has no sync yet. Cap the tube before sunrise.";
const REST_FAILED: PlanAlert = {
  kind: "rest_failed",
  at: TIME + 17900,
  message: "The rest move failed: the night has no sync yet. Cap the tube before sunrise.",
};
export const PLAN_CAP: PlanView = {
  ...PLAN_DONE,
  ended: { reason: "done", at: TIME + 17900, message: SHARE, rested: false },
  alerts: [PLAN_WAITING.alerts[0]!, { kind: "plan_ended", at: TIME + 17900, message: SHARE }, REST_FAILED],
};

const INTERRUPTED =
  "The console restarted after the imaging plan's night; the plan was not resumed and nothing moved. Cap the tube.";
export const PLAN_INTERRUPTED: PlanView = {
  ...PLAN_DONE,
  ended: { reason: "interrupted", at: TIME + 40000, message: INTERRUPTED, rested: false },
  alerts: [PLAN_WAITING.alerts[0]!, { kind: "restarted", at: TIME + 40000, message: INTERRUPTED }],
};

export const V_PLAN_ENDED: ImagingView = {
  ...READY,
  run: {
    ...STACKING,
    state: "ended",
    by: "plan",
    message: "Imaging run ended: M42 is too low.",
    folder: "runs/2026-01-16T03-04-00Z-M42",
    ended: {
      reason: "too_low",
      at: TIME + 16080,
      message: "Imaging run ended: M42 is too low.",
      saved: true,
      track_on: true,
    },
  },
};
export const V_PLAN_PAUSED: ImagingView = { ...V_PAUSED, run: { ...V_PAUSED.run!, by: "plan" } };
export const V_UNFINISHED: ImagingView = { ...READY, unfinished_run: "runs/2026-01-16T03-04-00Z-M42" };
