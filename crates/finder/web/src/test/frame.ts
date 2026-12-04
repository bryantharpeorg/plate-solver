// Page-test oracles: spec 063's shared definitions and the saved Track session.
import { render } from "@testing-library/react";
import { createElement } from "react";
import { vi } from "vitest";
import { App } from "../App";
import type { ImagingView, ObservingSession, SetupReset, SetupView, StatusView } from "../api";
import { SIMILAR_M42 } from "./fixtures";
import track from "./fixtures/session-track.json";

const base = track.base as unknown as ObservingSession;
export const paired: ObservingSession = { ...base, mount: { ...base.mount!, moving: false } };
export const unpaired: ObservingSession = { site: { lat_deg: 40, lon_deg: -75 }, min_alt_deg: 15, target: null };

// 063's imaging views: 031 US1-S1's READY, as saved in CalibrationBlock's
// compatibility fixture, then with the focus and calibration views present.
export const bareImaging: ImagingView = {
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
  status: { temp_c: 20, cooler_power: 0, set_temp_c: null, exposing: false },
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
export const readyImaging: ImagingView = {
  ...bareImaging,
  focus: { unit: "arcsec", arcsec_per_px: 2.19 },
  calibration: { masters: [] },
};

export const O = {
  overrides: [
    { setting: "finder_camera.exposure_ms", value: 1000, recommended: "auto", override: true, auto_now: 400 },
    { setting: "finder_camera.gain", value: "auto", recommended: "auto", override: false },
    { setting: "finder_camera.sigma", value: 5, recommended: 8, override: true },
  ],
  held: null,
};

export const S: { status: StatusView } = {
  status: {
    state: "down",
    summary: "6 up · 1 to look at · 1 down",
    up: 6,
    look: 1,
    down: 1,
    groups: [
      {
        name: "Scope node",
        state: "up",
        rows: [{ key: "scope_node", name: "Scope node", state: "up", words: "Up 2 h 5 min" }],
      },
      { name: "Mount", state: "up", rows: [{ key: "mount", name: "Mount", state: "up", words: "Connected" }] },
      {
        name: "Finder camera",
        state: "look",
        short: "setting out of range",
        rows: [
          {
            key: "finder_camera",
            name: "Finder camera",
            model: "ZWO ASI120MM Mini",
            state: "look",
            words: "Live · 31 stars · a setting outside its range, sent as automatic",
            short: "setting out of range",
          },
        ],
      },
      {
        name: "Imaging camera",
        state: "down",
        short: "not found",
        rows: [
          { key: "imaging_camera", name: "Imaging camera", state: "down", words: "Not found", short: "not found" },
        ],
      },
      { name: "MCP", state: "up", rows: [{ key: "mcp", name: "MCP", state: "up", words: "On · no call yet" }] },
      {
        name: "Console",
        state: "up",
        rows: [
          { key: "device", name: "This device", state: "up", words: "38 ms round trip" },
          { key: "site", name: "Site", state: "up", words: "Set" },
          { key: "console", name: "Console", state: "up", words: "Up 3 h 10 min · version 0.1.0" },
        ],
      },
    ],
  },
};

export const R: SetupReset[] = [
  { what: "setup", name: "Start setup again", clears: "Re-opens every step. Clears nothing." },
  { what: "aim_point", name: "Forget aim point", clears: "Clears the aim point and its aim readings." },
  { what: "night", name: "Reset night's model", clears: "Clears tonight's syncs, zero points and base tilt." },
  { what: "fixed", name: "Reset fixed terms", clears: "Clears the mount's fixed terms and backlash." },
];
export const V: { setup: SetupView } = {
  setup: {
    kind: "visual",
    kind_set_at: 1768528800,
    needs_kind: false,
    simulated: false,
    steps: [
      {
        id: "equipment",
        state: "done",
        reason: null,
        unavailable: null,
        kept: { what: "site", from: 1768305600 },
        checks: ["Covers off", "Level the base", "12 V before USB"],
      },
      {
        id: "finder_focus",
        state: "done",
        reason: null,
        unavailable: "Solves may fail.",
        note: "Good enough · focus anyway?",
      },
      { id: "first_solve", state: "not_done", reason: "No push-to; no GoTo.", unavailable: "No push-to; no GoTo." },
      {
        id: "improve_goto",
        state: "not_done",
        reason: "GoTos land a few degrees off before they correct.",
        unavailable: "GoTos land a few degrees off before they correct.",
      },
      {
        id: "line_up",
        state: "skipped",
        reason: "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.",
        unavailable: "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.",
      },
    ],
    next: "first_solve",
    counts: { done: 2, of: 5 },
    resets: R,
    solving_at: 1768528830,
  },
};
export const I: { setup: SetupView } = {
  setup: {
    kind: "imaging",
    kind_set_at: 1768528800,
    needs_kind: false,
    simulated: true,
    steps: [
      {
        id: "equipment",
        state: "not_done",
        reason: "Not paired · pair it in Settings",
        unavailable: "Not paired · pair it in Settings",
        missing: ["scope_node"],
        checks: ["Covers off", "Level the base", "12 V before USB", "Imaging camera on before INDI starts"],
      },
      ...V.setup.steps.slice(1, 4),
      {
        id: "imaging_focus",
        state: "done",
        reason: null,
        unavailable: "The imaging run's focus check will pause.",
        kept: { what: "focus_record", from: 1768305600 },
      },
      { ...V.setup.steps[4]!, state: "not_done" },
      {
        id: "darks_flats",
        state: "not_done",
        optional: true,
        reason: "Subs stack uncalibrated.",
        unavailable: "Subs stack uncalibrated.",
        flats: "missing",
      },
    ],
    next: "equipment",
    counts: { done: 2, of: 6 },
    resets: R,
    solving_at: 1768528830,
  },
};
export const N: { setup: SetupView } = {
  setup: { needs_kind: true, simulated: false, steps: [], next: null, counts: { done: 0, of: 0 }, resets: R },
};

export const V0 = structuredClone(V);
delete V0.setup.solving_at;
V0.setup.steps[1] = {
  id: "finder_focus",
  state: "not_done",
  reason: "Solves may fail.",
  unavailable: "Solves may fail.",
};
V0.setup.next = "finder_focus";
V0.setup.counts = { done: 1, of: 5 };
export const I0 = structuredClone(I);
delete I0.setup.solving_at;
I0.setup.steps[1] = { ...V0.setup.steps[1]! };
I0.setup.counts = { done: 1, of: 6 };

// An answer sequence repeats its last entry. Errors reject the request, rather
// than answering JSON, so tests can exercise both network and HTTP failures.
export type Answer = { body: unknown; status?: number } | Error;
interface FrameOptions {
  session?: ObservingSession & { session_kind?: "visual" | "imaging" };
  setup?: { setup: SetupView };
  answers?: Record<string, Answer | Answer[]>;
  status?: unknown;
  overrides?: unknown;
  imaging?: unknown;
}

function checklist(answer: Answer): SetupView | null {
  if (answer instanceof Error || (answer.status ?? 200) !== 200) return null;
  const body = answer.body as { setup?: unknown } | null;
  return body?.setup != null && typeof body.setup === "object" && !Array.isArray(body.setup)
    ? (body.setup as SetupView)
    : null;
}

export function stub({ session = paired, setup = N, answers = {}, status, overrides, imaging }: FrameOptions = {}) {
  const queues = new Map(
    Object.entries(answers).map(([key, answer]) => [key, Array.isArray(answer) ? [...answer] : [answer]]),
  );
  const upcoming = queues.get("GET /api/setup") ?? [{ body: setup }];
  // Before App reads the checklist, even its first session must carry the first
  // checklist's kind, looking past HTTP failures, rejections and unrelated JSON.
  let current = upcoming.map(checklist).find((view) => view !== null) ?? null;
  let written = false;
  let savedSession = session;
  const sources: { url: string }[] = [];
  vi.stubGlobal(
    "EventSource",
    class {
      constructor(public url: string) {
        sources.push(this);
      }
      addEventListener() {}
      removeEventListener() {}
      close() {}
    },
  );
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const path = url.split("?")[0]!;
    const method = init?.method ?? "GET";
    const setupWrite =
      (method === "PUT" && path === "/api/setup/kind") ||
      (method === "POST" && (path.startsWith("/api/setup/steps/") || path === "/api/setup/reset"));
    const queue = queues.get(`${method} ${url}`) ?? queues.get(`${method} ${path}`);
    let answer: Answer;
    if (method === "GET" && path === "/api/setup" && written) answer = { body: { setup: current } };
    else if (queue?.length) answer = queue.length > 1 ? queue.shift()! : queue[0]!;
    else if (setupWrite) answer = { body: setup };
    else if (method === "DELETE" && path.startsWith("/api/overrides/"))
      answer = { body: overrides ?? { overrides: [] } };
    else if (method !== "GET") {
      if (method === "PUT" && path === "/api/session")
        savedSession = { ...savedSession, ...JSON.parse(String(init?.body)) };
      answer = { body: {} };
    } else {
      const defaults: Record<string, unknown> = {
        "/api/session": savedSession,
        "/api/setup": setup,
        "/api/status": status ?? {},
        "/api/overrides": overrides ?? { overrides: [] },
        "/api/imaging": imaging ?? { state: "off" },
        "/api/finder-camera/focus": { focus: null },
        "/api/samples": [],
        "/api/health": { version: "test", database: { catalog: "fixture", stars: 1 } },
        "/api/similar": SIMILAR_M42,
      };
      answer = { body: defaults[path] ?? { version: "test" } };
    }
    if (answer instanceof Error) throw answer;
    const view = checklist(answer);
    if (view && ((method === "GET" && path === "/api/setup") || setupWrite)) {
      current = view;
      if (setupWrite) written = true;
    }
    let body = answer.body;
    if (
      method === "GET" &&
      path === "/api/session" &&
      (answer.status ?? 200) === 200 &&
      body &&
      typeof body === "object"
    ) {
      body = { ...(current?.kind ? { session_kind: current.kind } : {}), ...body };
    }
    return new Response(JSON.stringify(body), { status: answer.status ?? 200 });
  });
  vi.stubGlobal("fetch", fetch);
  return { fetch, sources };
}

export function rig(path: string, options: FrameOptions = {}) {
  const api = stub(options);
  window.history.replaceState(null, "", path);
  return { ...api, ...render(createElement(App)) };
}
