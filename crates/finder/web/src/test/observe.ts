// Oracles: 069's shared definitions, 063's checklists and saved solver reports.
import { render } from "@testing-library/react";
import { createElement } from "react";
import { vi } from "vitest";
import { App } from "../App";
import type { Guidance, LiveReport, ObservingSession, SessionTrack } from "../api";
import { I, N, V } from "./frame";
import { ORION2, SIMILAR_M42 } from "./fixtures";
import track from "./fixtures/session-track.json";

export const TIME = Date.parse("2026-01-16T02:00:00Z") / 1000;
export const K: ObservingSession = {
  session_kind: "visual",
  site: { lat_deg: 40, lon_deg: -75 },
  min_alt_deg: 15,
  time: TIME,
  target: null,
  pointing: null,
  node: {
    address: "scope:50051",
    token_set: true,
    connected: true,
    last_frame_age_s: 0,
    offset_s: 0,
    camera: null,
    stars: 30,
    out_of_range: [],
  },
  mount: { connected: true, board: null, firmware: null, moving: false },
};
export const withoutKind = { ...K };
delete withoutKind.session_kind;
export const withoutMount = { ...K };
delete withoutMount.mount;
export const M42 = track.base.target as ObservingSession["target"];
export const SAMPLES = [{ name: "orion2.jpg", label: "Orion2" }];
export const PUSH: Guidance = { class: "pointable", turn_deg: 2.71, tilt_deg: -1.43, separation_deg: 5.53 };
export const TRACKING: SessionTrack = {
  wanted: true,
  state: "tracking",
  target: M42!,
  readout: { rms_arcsec: 5.08, field_rotation_deg_per_min: 0.2496, longest_exposure_s: 3.67 },
};
export function aimed(guidance: Guidance): ObservingSession {
  return {
    ...K,
    target: M42,
    guidance,
    pointing: {
      seq: 7,
      time: TIME - 1,
      ra_deg: 83.82,
      dec_deg: -5.39,
      alt_deg: 43,
      az_deg: 161.8,
      source: "live",
      frame_id: 7,
    },
  };
}
export function live(session: ObservingSession): LiveReport {
  return {
    frame_id: 42,
    time: TIME,
    pointing_seq: 8,
    preview_seq: 42,
    stars: 67,
    report: { ...ORION2, name: null, pointing_seq: 8 },
    ...(session.guidance ? { guidance: session.guidance } : {}),
  };
}

export class LiveSource extends EventTarget {
  static made: LiveSource[] = [];
  constructor(public url: string) {
    super();
    LiveSource.made.push(this);
  }
  close = vi.fn();
  emit(report: LiveReport) {
    this.dispatchEvent(new MessageEvent("live", { data: JSON.stringify(report) }));
  }
}

type Answer = (method: string, body: RequestInit["body"]) => unknown | Response | Promise<unknown | Response>;
export function observe(session: ObservingSession, answers: Record<string, Answer> = {}, path = "/") {
  vi.useFakeTimers();
  vi.setSystemTime(TIME * 1000);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  window.history.replaceState(null, "", path);
  LiveSource.made = [];
  vi.stubGlobal("EventSource", LiveSource);
  const requests: { method: string; url: string; body: RequestInit["body"] }[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const path = url.split("?")[0]!;
    const method = init?.method ?? "GET";
    const body = init?.body;
    requests.push({ method, url, body });
    let answer: unknown;
    if (answers[path]) answer = await answers[path](method, body);
    else if (path === "/api/session" && (method === "GET" || method === "PUT")) answer = session;
    else if (method !== "GET") answer = {};
    else {
      const defaults: Record<string, unknown> = {
        "/api/setup": session.session_kind === "visual" ? V : session.session_kind === "imaging" ? I : N,
        "/api/imaging": { state: "off" },
        "/api/similar": SIMILAR_M42,
        "/api/activity": { activity: [] },
        "/api/samples": [],
        "/api/health": {
          status: "ok",
          version: "test",
          database: { catalog: "fixture", stars: 1, patterns: 1, min_fov: 10, max_fov: 30 },
          samples: 0,
        },
      };
      answer = defaults[path] ?? { version: "test" };
    }
    return answer instanceof Response ? answer : new Response(JSON.stringify(answer));
  });
  return { requests, setSession: (next: ObservingSession) => (session = next), ...render(createElement(App)) };
}
