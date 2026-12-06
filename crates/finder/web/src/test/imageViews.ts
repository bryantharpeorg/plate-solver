// Oracles: spec 070's shared definitions, 031's camera and the saved Track session.
// Browser tests import this module too: keep its only runtime import browser-safe.
import type {
  CalibrationMaster,
  ImagingRun,
  ImagingSteering,
  ImagingView,
  ObservingSession,
  StackDropped,
  StackView,
} from "../api";
import track from "./fixtures/session-track.json" with { type: "json" };

export const TIME = Date.parse("2026-01-16T02:00:00Z") / 1000;
export const READY: ImagingView = {
  state: "ready",
  camera: {
    model: "simulated imaging camera",
    serial: "SIM-0001",
    width: 1236,
    height: 822,
    pixel_um: 19.12,
    bits: 16,
    bayer: "RGGB",
    exposure_ms: { min: 1, max: 3600000 },
    gain: { min: 0, max: 300 },
    offset: { min: 0, max: 100 },
    binnings: [1, 2],
    cooler: true,
  },
  status: { temp_c: 20.0, cooler_power: 0.0, set_temp_c: null, exposing: false },
  settings: {
    exposure_ms: 1000,
    gain: 120,
    offset: 10,
    binning: 1,
    roi: { x: 0, y: 0, width: 1236, height: 822 },
    cooler_on: false,
    set_temp_c: null,
    forward_kib_per_s: null,
    save_at_node: false,
  },
};
export const FOCUSED: ImagingView = {
  ...READY,
  focus: { unit: "px", record: { tonight: { value: 2.41, at: TIME - 1200 } } },
};
export const DARK: CalibrationMaster = {
  id: "dark-1",
  kind: "dark",
  made_at: TIME - 3600,
  frames: 20,
  checked: true,
  gain: 120,
  offset: 10,
  binning: 1,
  set_temp_c: null,
  temp_c: 20,
  exposure_ms: 5000,
  bad_pixels: 12,
  label: null,
  imaging_angle_deg: null,
};
export const SOLVED: ImagingView = {
  ...READY,
  frame: {
    id: 3,
    state: "saved",
    purpose: "frame",
    exposure_ms: 2000,
    width: 1236,
    height: 822,
    preview: "/api/imaging/frames/3/preview.jpg",
  },
  solve: {
    frame_id: 3,
    state: "solved",
    requested_at: TIME,
    solver: "astap",
    hint: { source: "target", radius_deg: 2 },
    ra_deg: 83.82,
    dec_deg: -5.39,
  },
};
export const ROWS: ImagingView = { ...SOLVED, focus: FOCUSED.focus, calibration: { masters: [DARK] } };

const base = track.base as unknown as ObservingSession;
export const PAIRED: ObservingSession = { ...base, mount: { ...base.mount!, moving: false } };
export const UNTARGETED: ObservingSession = { ...PAIRED, target: null };
delete UNTARGETED.track;

export const RUN: Omit<ImagingRun, "state" | "message"> = {
  id: "2026-01-16T02-00-00Z-M42",
  by: "page",
  target: { id: "NGC 1976", name: "M42", ra_deg: 83.82, dec_deg: -5.39 },
  started_at: TIME,
  elapsed_s: 130,
  settings: { subs: null, duration_s: 7200, keep_subs: false },
  subs: { stacked: 0, dropped: {} },
};
export const SLEWING: ImagingRun = { ...RUN, state: "slewing", message: "Going to M42." };
export const CENTRING: ImagingRun = {
  ...RUN,
  state: "centring",
  focus: { verdict: "good", reading: 2.41, record: 2.38, unit: "px" },
  centring: { tries: 2, offset_arcsec: 41.3, tolerance_arcsec: 20 },
  message: "Centring M42: 41.3″ off, correction 2.",
};
export const PAUSED: ImagingRun = {
  ...RUN,
  state: "focus_pause",
  elapsed_s: 1560,
  subs: { stacked: 312, dropped: {} },
  focus: { verdict: "clearly_out", reading: 3.12, record: 2.41, unit: "px" },
  pause_ends_at: TIME + 1650,
  message:
    "Focus is clearly out: stars are 3.1 px across against a record of 2.4 px. Turn the focuser while watching the focus aid below, then check focus again or go on anyway.",
};
export const STACKING: ImagingRun = {
  ...RUN,
  state: "stacking",
  elapsed_s: 3360,
  stacking_since: TIME + 120,
  subs: { stacked: 648, dropped: { not_solved: 8, soft: 4 } },
  focus: { verdict: "good", reading: 2.5, record: 2.41, unit: "px" },
  message: "Stacking M42: 648 stacked, 12 dropped.",
};
export const ENDED: ImagingRun = {
  ...RUN,
  state: "ended",
  elapsed_s: 7320,
  subs: { stacked: 1396, dropped: { not_solved: 30, soft: 14 } },
  folder: "runs/2026-01-16T02-00-00Z-M42",
  ended: {
    reason: "duration_limit",
    at: TIME + 7320,
    message: "Imaging run done: the two hours are up.",
    saved: true,
    track_on: true,
  },
  message: "Imaging run done: the two hours are up.",
};

export const DROPS: StackDropped = {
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
  not_steady: 0,
};
export const LIVE: StackView = {
  state: "stacking",
  id: "2026-01-16T02-00-00Z-M42",
  started_at: TIME + 120,
  options: { reject: true, focus_gate: true, gains: [1, 1, 1], stretch: 10 },
  taken: 660,
  stacked: 648,
  queued: 0,
  dropped: { ...DROPS, not_solved: 8, soft: 4 },
  exposure_s: 3240,
  preview: "/api/imaging/stack/preview.jpg?n=648",
};
export const DONE: StackView = {
  ...LIVE,
  state: "ended",
  stacked: 1396,
  dropped: { ...DROPS, not_solved: 30, soft: 14 },
  exposure_s: 6980,
  preview: "/api/imaging/stack/preview.jpg?n=1396",
  ended_reason: "stopped",
  files: {
    fits: "runs/2026-01-16T02-00-00Z-M42/stack.fits",
    png: "runs/2026-01-16T02-00-00Z-M42/stack.png",
    json: "runs/2026-01-16T02-00-00Z-M42/stack.json",
  },
};
export const ALONE: StackView = {
  ...DONE,
  id: "2026-01-16T03-00-00Z",
  files: {
    fits: "runs/2026-01-16T03-00-00Z/stack.fits",
    png: "runs/2026-01-16T03-00-00Z/stack.png",
    json: "runs/2026-01-16T03-00-00Z/stack.json",
  },
};
export const STEER: ImagingSteering = {
  smear_px: 1,
  on: true,
  step_share: 0.5,
  rate_share: 0.5,
  source: "subs",
  holding: true,
  steady: true,
  waiting: false,
  subs: 648,
  dropped_not_steady: 0,
  limited: false,
  over_limit: false,
  error_rms_arcsec: 3.24,
};
export const V_SLEWING: ImagingView = { ...READY, run: SLEWING };
export const V_CENTRING: ImagingView = { ...READY, run: CENTRING };
export const V_PAUSED: ImagingView = { ...FOCUSED, run: PAUSED };
export const V_STACKING: ImagingView = {
  ...READY,
  status: { temp_c: -10, cooler_power: 40, set_temp_c: -10, exposing: true },
  run: STACKING,
  stack: LIVE,
  steering: STEER,
};
export const V_ENDED: ImagingView = { ...READY, run: ENDED, stack: DONE };
export const V_STACKED: ImagingView = { ...READY, stack: ALONE };
