// Oracles: spec 079's US1 fixtures, written from 077's view (`crates/finder/src/imaging/plan.rs`).
// Browser tests import this module too: its only runtime import is browser-safe.
import type { ImagingView, PlanItem, PlanView } from "../api";
import { TIME, V_STACKING } from "./imageViews";

const NONE = { stacked_s: 0, stacked_subs: 0, runs: 0, failures: 0, done: false };

export const M45: PlanItem = {
  target: "M45",
  name: "M45",
  duration_s: 3600,
  keep_subs: true,
  ...NONE,
  expected_s: 3600,
  short: false,
};
export const M42: PlanItem = {
  target: "M42",
  name: "M42",
  until_set: true,
  keep_subs: false,
  ...NONE,
  expected_s: 12000,
  short: false,
};
export const NGC: PlanItem = {
  target: "NGC 752",
  name: "NGC 752",
  subs: 200,
  keep_subs: true,
  ...NONE,
  expected_s: 1500,
  short: true,
};

export const PLAN_READY: PlanView = {
  state: "ready",
  by: null,
  items: [M45, M42, NGC],
  current: null,
  rest: { alt_deg: 16, az_deg: 0 },
  rest_at_end: true,
  next: null,
  night: { end: TIME + 31446, sunrise: TIME + 37171 },
  expected: [
    { item: 0, start: TIME, stacking_from: TIME + 240, end: TIME + 3840, until: "share" },
    { item: 1, start: TIME + 3840, stacking_from: TIME + 4080, end: TIME + 16080, until: "set" },
    { item: 2, start: TIME + 16080, stacking_from: TIME + 16320, end: TIME + 17820, until: "set" },
  ],
  disk: { need_bytes: 22024000000, free_bytes: 950300000000 },
  alerts: [],
  message: "Imaging plan ready.",
  ended: null,
};
export const PLAN_ONE: PlanView = { ...PLAN_READY, items: [M45], expected: PLAN_READY.expected.slice(0, 1) };
export const PLAN_RUNNING: PlanView = {
  ...PLAN_READY,
  state: "running",
  by: "page",
  message: "Imaging plan running.",
  items: [
    { ...M45, stacked_s: 3600, stacked_subs: 360, runs: 1, done: true },
    { ...M42, stacked_s: 1800, stacked_subs: 180 },
    NGC,
  ],
  current: { item: 1, target: "M42", run: "2026-01-16T03-04-00Z-M42", stacking_since: TIME + 4080 },
  expected: PLAN_READY.expected.slice(1),
  alerts: [{ kind: "focus_pause", at: TIME + 3960, message: "Focus needs you on M42: going on anyway in 5 minutes." }],
};
export const V_PLAN_STACKING: ImagingView = { ...V_STACKING, run: { ...V_STACKING.run!, by: "plan" } };
