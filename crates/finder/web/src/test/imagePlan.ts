// The Image plan rig (079): the shared frame rig's stub() answering the plan's route,
// with Image rendered over it. Real timers; writes answer with the plan unless given.
import { render } from "@testing-library/react";
import { createElement } from "react";
import { vi } from "vitest";
import type { ImagingView, ObservingSession, SetupView } from "../api";
import { ImagingPage } from "../components/ImagingPage";
import { stub, type Answer } from "./frame";
import { READY } from "./imageViews";

export interface PlanRigOptions {
  /** The status `GET /api/imaging/plan` answers `plan` at (200). */
  planStatus?: number;
  /** A sequence of answers for `GET /api/imaging/plan`; its last is repeated. */
  plans?: Answer[];
  /** The imaging view `GET /api/imaging` answers (READY). */
  view?: ImagingView;
  /** The checklist `GET /api/setup` answers; the frame rig's own, with no kind, when absent. */
  setup?: SetupView;
  session?: ObservingSession;
  /** Every other answer, as the frame rig takes them. */
  answers?: Record<string, Answer | Answer[]>;
  /** One write, `<method> <path>`, whose answer waits for `release()`. */
  held?: string;
}

const WRITES = [
  "PUT /api/imaging/plan",
  "PUT /api/imaging/plan/rest_at_end",
  "POST /api/imaging/plan/start",
  "POST /api/imaging/plan/stop",
];

export function imagePlan(plan: unknown, options: PlanRigOptions = {}) {
  const answers: Record<string, Answer | Answer[]> = {
    "GET /api/imaging/plan": options.plans ?? { body: plan, status: options.planStatus ?? 200 },
    ...Object.fromEntries(WRITES.map((key) => [key, { body: plan }])),
    ...options.answers,
  };
  const api = stub({
    imaging: options.view ?? READY,
    ...(options.setup ? { setup: { setup: options.setup } } : {}),
    answers,
  });
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${String(input).split("?")[0]}`;
    if (key === options.held) await gate;
    return api.fetch(input, init);
  });
  vi.stubGlobal("fetch", fetch);
  return {
    ...render(createElement(ImagingPage, { night: false, onBack: () => {}, session: options.session })),
    fetch,
    release: () => release(),
  };
}
