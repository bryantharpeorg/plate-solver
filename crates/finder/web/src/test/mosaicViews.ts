// Oracles: spec 095's view of a plan with a mosaic (`crates/finder/src/imaging/plan.rs`), with
// US1-S1's panel names for a 3 by 3 of M42 at a step of 19′, US4-S4's covered sky and US5's
// states of a running, ready and ended mosaic.
// Browser tests may import this module too: its only runtime imports are browser-safe.
import type { PlanExpectedRun, PlanItem, PlanMosaic, PlanRequestItem, PlanView, SetupView } from "../api";
import { TIME } from "./imageViews";
import { M45, PLAN_READY } from "./planViews";

const NAMES = [
  "M42 19' E 19' N",
  "M42 19' N",
  "M42 19' W 19' N",
  "M42 19' E",
  "M42",
  "M42 19' W",
  "M42 19' E 19' S",
  "M42 19' S",
  "M42 19' W 19' S",
];
const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function panel(number: number): PlanItem {
  const name = NAMES[number - 1]!;
  return {
    target: name,
    name,
    duration_s: 1200,
    keep_subs: false,
    stacked_s: 0,
    stacked_subs: 0,
    runs: 0,
    failures: 0,
    done: false,
    expected_s: 1200,
    short: false,
    panel: { mosaic: 0, number },
  };
}

/** The 3 by 3 M42 mosaic of 20 minutes a panel, its request's keys in the console's order. */
function m42(panels: (number | null)[], leaveOut: number[]): PlanMosaic {
  const request: PlanRequestItem = {
    duration_s: 1200,
    keep_subs: false,
    mosaic: { columns: 3, ...(leaveOut.length > 0 ? { leave_out: leaveOut } : {}), rows: 3, step_arcmin: 19 },
    target: "M42",
  };
  return { name: "M42", columns: 3, rows: 3, step_arcmin: 19, covers_arcmin: [57, 57], panels, request };
}

/** M45, then the mosaic with panel 7 left out: eight panels. */
export const PLAN_MOSAIC: PlanView = {
  ...PLAN_READY,
  items: [M45, ...NUMBERS.filter((number) => number !== 7).map(panel)],
  mosaics: [m42([1, 2, 3, 4, 5, 6, null, 7, 8], [7])],
  expected: PLAN_READY.expected.slice(0, 1),
};

const STOPPED = "The imaging plan was stopped. Track is off; the telescope was not moved. Cap the tube before sunrise.";

/** The whole mosaic alone, in a plan that has ended. */
export const PLAN_MOSAIC_ENDED: PlanView = {
  ...PLAN_READY,
  state: "ended",
  items: NUMBERS.map(panel),
  mosaics: [
    m42(
      NUMBERS.map((number) => number - 1),
      [],
    ),
  ],
  expected: [],
  ended: { reason: "plan_stopped", at: TIME + 5000, message: STOPPED, rested: false },
};

const STACKED = { stacked_s: 1200, stacked_subs: 120, runs: 1, done: true };
/** The panels of a 3 by 3 with none left out, each with what `change` gives its number. */
const nine = (change: (number: number) => Partial<PlanItem>) =>
  NUMBERS.map((number) => ({ ...panel(number), ...change(number) }));
/** The item each panel number has when none is left out. */
const ALL = NUMBERS.map((number) => number - 1);

/** US5-S1: running, panel 7 left out, panels 3 and 6 done, panel 9 imaged with 12 minutes stacked. */
export const PLAN_MOSAIC_RUNNING: PlanView = {
  ...PLAN_READY,
  state: "running",
  by: "page",
  message: "Imaging plan running.",
  items: NUMBERS.filter((number) => number !== 7).map((number) => ({
    ...panel(number),
    ...(number === 3 || number === 6 ? STACKED : {}),
    ...(number === 9 ? { stacked_s: 720, stacked_subs: 72 } : {}),
  })),
  mosaics: [m42([0, 1, 2, 3, 4, 5, null, 6, 7], [7])],
  current: { item: 7, target: "M42 19' W 19' S", run: "2026-01-16T03-04-00Z-M42", stacking_since: TIME + 4080 },
  expected: [{ item: 7, start: TIME, stacking_from: TIME + 240, end: TIME + 1440, until: "share" }],
};

/** US5-S2: panel 1 waiting after a failed run, panel 2 after a failed run and two cut off. */
export const PLAN_MOSAIC_RETRIES: PlanView = {
  ...PLAN_MOSAIC_RUNNING,
  items: nine((number) => {
    if (number === 1) return { runs: 1, failures: 1 };
    return number === 2 ? { runs: 3, failures: 1, cut_runs: ["run-2", "run-3"] } : {};
  }),
  mosaics: [m42(ALL, [])],
  current: { item: 2, target: "M42 19' W 19' N", run: "run-4", stacking_since: null },
  expected: [{ item: 2, start: TIME, stacking_from: TIME + 240, end: TIME + 1440, until: "share" }],
};

/**
 * US5-S3: ready, M45 and then the mosaic, `left` of its nine panels not finished by dawn. M45 is
 * imaged between the third and the fourth; the first panel left is cut short at dawn.
 */
export function mosaicNight(left: number): PlanView {
  const finishing = 9 - left;
  const expected: PlanExpectedRun[] = [];
  let at = TIME;
  const run = (item: number, seconds: number, until: PlanExpectedRun["until"]) => {
    expected.push({ item, start: at, stacking_from: at + 240, end: at + seconds, until });
    at += seconds;
  };
  for (let number = 1; number <= finishing; number++) {
    run(number, 1440, "share");
    if (number === 3) run(0, 3840, "share");
  }
  if (left > 0) run(finishing + 1, 840, "dawn");
  const panels = nine((number) => ({
    short: number > finishing,
    expected_s: number <= finishing ? 1200 : number === finishing + 1 ? 600 : 0,
  }));
  return {
    ...PLAN_READY,
    items: [M45, ...panels],
    mosaics: [m42(NUMBERS, [])],
    night: { end: at, sunrise: at + 5000 },
    expected,
  };
}

/** US5-S8: the ended mosaic with panel 2 done, one of its runs cut off. */
export const PLAN_MOSAIC_CUT: PlanView = {
  ...PLAN_MOSAIC_ENDED,
  items: nine((number) => (number === 2 ? { ...STACKED, cut_runs: ["run-2"] } : {})),
};

/** US5-S6: a checklist whose only step still to do is Line up. */
export const SETUP_UNLINED: SetupView = {
  kind: "imaging",
  needs_kind: false,
  simulated: true,
  steps: [{ id: "line_up", state: "not_done", reason: null, unavailable: null }],
  next: "line_up",
  counts: { done: 0, of: 1 },
  resets: [],
};
