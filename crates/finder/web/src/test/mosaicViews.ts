// Oracles: spec 095's view of a plan with a mosaic (`crates/finder/src/imaging/plan.rs`), with
// US1-S1's panel names for a 3 by 3 of M42 at a step of 19′ and US4-S4's covered sky.
// Browser tests may import this module too: its only runtime imports are browser-safe.
import type { PlanItem, PlanMosaic, PlanRequestItem, PlanView } from "../api";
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
