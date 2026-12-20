// Oracles: spec 079's US2 fixtures, written from 077's view (`crates/finder/src/imaging/plan.rs`).
// Browser tests import this module too: its only runtime import is browser-safe.
import type { PlanView, SetupView } from "../api";
import { TIME } from "./imageViews";
import { PLAN_READY } from "./planViews";

export const PLAN_FULL: PlanView = { ...PLAN_READY, disk: { ...PLAN_READY.disk, free_bytes: 12_000_000_000 } };
export const PLAN_NO_FREE: PlanView = { ...PLAN_READY, disk: { ...PLAN_READY.disk, free_bytes: null } };
export const PLAN_NO_NEED: PlanView = { ...PLAN_READY, disk: { ...PLAN_READY.disk, need_bytes: null } };
// A refused night: no expected runs, nothing to need, the console's own words.
export const PLAN_OVER: PlanView = {
  ...PLAN_READY,
  items: PLAN_READY.items.map((item) => ({ ...item, expected_s: 0, short: false })),
  night: null,
  expected: [],
  disk: { ...PLAN_READY.disk, need_bytes: 0 },
  message: "the night is over: astronomical dawn has passed",
};

const STOPPED = "The imaging plan was stopped. Track is off; the telescope was not moved. Cap the tube before sunrise.";
export const PLAN_ENDED: PlanView = {
  ...PLAN_READY,
  state: "ended",
  ended: { reason: "plan_stopped", at: TIME + 5000, message: STOPPED, rested: false },
  alerts: [{ kind: "plan_ended", at: TIME + 5000, message: STOPPED }],
};

export const SETUP_UNSET: SetupView = {
  needs_kind: true,
  simulated: true,
  steps: [],
  next: null,
  counts: { done: 0, of: 0 },
  resets: [],
};
const step = (id: string, state: "done" | "not_done") => ({ id, state, reason: null, unavailable: null });
export const SETUP_OPEN: SetupView = {
  kind: "imaging",
  needs_kind: false,
  simulated: true,
  steps: [step("imaging_focus", "not_done"), step("line_up", "done"), step("darks_flats", "not_done")],
  next: "imaging_focus",
  counts: { done: 1, of: 3 },
  resets: [],
};
