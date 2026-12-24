// The console and its simulated telescope, asked directly: what the page is measured by, and what only a hand on the
// telescope can do.
import { expect, type APIRequestContext } from "@playwright/test";
import type { ImagingView, ObservingSession, PlanView, SetupView } from "../src/api";

/** M42 is well up from here when the simulated evening begins. */
export const SITE = { lat_deg: 40, lon_deg: -75 };
export const M42 = { ra: 83.81867, dec: -5.38967 };
/** Where in the finder camera's photos the eyepiece looks, and the camera in its place, and where their middle is. */
export const EYEPIECE = { x: 700, y: 420 };
export const MIDDLE = { x: 728, y: 544 };

export interface Place {
  ra: number;
  dec: number;
}
/** Where the telescope really points, which only the simulator knows. */
interface Truth {
  camera: Place;
  eyepiece: Place & { alt: number; az: number };
}

async function ask<T>(request: APIRequestContext, path: string): Promise<T> {
  const answer = await request.get(path);
  expect(answer.ok(), `${path}: ${answer.status()}`).toBe(true);
  return (await answer.json()) as T;
}
/** An order to the console. One that is refused ends the test. */
export async function tell<T>(
  request: APIRequestContext,
  how: "post" | "put" | "delete",
  path: string,
  data?: object,
): Promise<T> {
  const answer = await request[how](path, { data });
  expect(answer.ok(), `${path}: ${await answer.text()}`).toBe(true);
  return (await answer.json()) as T;
}

export const session = (request: APIRequestContext) => ask<ObservingSession>(request, "/api/session");
export const camera = (request: APIRequestContext) => ask<ImagingView>(request, "/api/imaging");
export const plan = (request: APIRequestContext) => ask<PlanView | null>(request, "/api/imaging/plan");
export const truth = (request: APIRequestContext) => ask<Truth>(request, "/api/sim/telescope");
export const setup = async (request: APIRequestContext) =>
  (await ask<{ setup: SetupView }>(request, "/api/setup")).setup;
/** How far one of the steps before a night is. */
export const step = async (request: APIRequestContext, id: string) =>
  (await setup(request)).steps?.find((s) => s.id === id)?.state;

/** How far two places in the sky are apart, in arcseconds: 2 asin(d / 2), with d the way straight through the globe. */
export function apart(a: Place, b: Place): number {
  const [from, to] = [a, b].map(({ ra, dec }) => {
    const [r, d] = [(ra * Math.PI) / 180, (dec * Math.PI) / 180];
    return [Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d)];
  }) as [number[], number[]];
  const chord = Math.hypot(...from.map((v, i) => v - to[i]!));
  return (2 * Math.asin(Math.min(1, chord / 2)) * 180 * 3600) / Math.PI;
}

/**
 * A hand puts the telescope somewhere else, and the finder camera sees where. What the night has learned of the motors
 * begins anew then, as after "I moved the base". Like there, both turn a little way forwards before that: of one that
 * has last turned back the console learns nothing.
 */
export async function carry(request: APIRequestContext, ...places: object[]) {
  const learned = () => expect.poll(async () => (await session(request)).model?.syncs ?? 0).toBeGreaterThan(0);
  await learned();
  for (const direction of ["up", "right"]) {
    await tell(request, "post", "/api/mount/nudge", { direction, step: "coarse", view: "mount" });
    await expect.poll(async () => (await session(request)).axis_move?.state).toBe("done");
  }
  for (const place of places) await tell(request, "post", "/api/sim/telescope", place);
  const then = (await session(request)).time!;
  // A photo that was under way still shows the place before.
  await expect.poll(async () => ((await session(request)).pointing?.time ?? 0) - 0.3 > then).toBe(true);
  await tell(request, "post", "/api/model/reset", { what: "night" });
  await learned();
}

/**
 * An evening that is ready to begin, with the camera or at the eyepiece. Whatever a test before this one has left on is
 * over, and the telescope has found itself.
 */
export async function evening(request: APIRequestContext, kind: "imaging" | "visual") {
  // What isn't on can't be ended, and the console says so.
  await request.post("/api/imaging/plan/stop", { data: { rest: false } });
  for (const what of ["imaging/run", "imaging/focus", "imaging/align", "finder-camera/focus"])
    await request.delete(`/api/${what}`);
  await tell(request, "post", "/api/stop");
  await tell(request, "put", "/api/setup/kind", { kind, stop: true });
  await tell(request, "put", "/api/session", { site: SITE, target: null });
  await tell(request, "put", "/api/imaging/plan", { items: [] });
  for (const what of ["focus", "finder-focus"]) await tell(request, "post", `/api/sim/${what}`, { focus_error: 0 });
  await tell(request, "post", "/api/sim/ring-screws", { eyepiece_px: EYEPIECE });
  await tell(request, "post", "/api/sim/frames", { running: true });
  await expect.poll(async () => (await session(request)).pointing != null, { timeout: 60_000 }).toBe(true);
  if (kind === "imaging")
    await expect.poll(async () => (await camera(request)).state, { timeout: 60_000 }).toBe("ready");
}

/** The Pole Star is put in the eyepiece. It stays there while nothing follows the sky. */
export const onPoleStar = (request: APIRequestContext) =>
  carry(request, { alt_deg: SITE.lat_deg, az_deg: 0 }, { eyepiece_on_star: true });
/** The eyepiece has been lined up. */
export async function linedUp(request: APIRequestContext) {
  if ((await session(request)).aim != null) return;
  await onPoleStar(request);
  // The console keeps one photo in many, and it has to be one of those.
  await expect(async () => {
    const { frame_id } = (await session(request)).pointing!;
    await tell(request, "post", "/api/aim", { frame_id, ...EYEPIECE });
  }).toPass({ timeout: 30_000, intervals: [50] });
}

/** The camera has been focused tonight, and one of its photos has shown how much of the sky it sees. */
export async function proven(request: APIRequestContext) {
  const now = () => camera(request);
  // The first time tells how small the stars are tonight, and by that the console can say of the next that they still are.
  for (let times = 0; (await step(request, "imaging_focus")) !== "done"; times += 1) {
    expect(times, "how often the camera was focused").toBeLessThan(3);
    await tell(request, "post", "/api/imaging/focus", { star: true });
    await expect.poll(async () => (await now()).focus?.aid?.star?.px, { timeout: 60_000 }).toBeDefined();
    await tell(request, "delete", "/api/imaging/focus");
    await expect.poll(async () => (await now()).focus?.aid?.state, { timeout: 30_000 }).toBe("ended");
  }
  if ((await now()).relation?.field == null) {
    await tell(request, "post", "/api/imaging/frame");
    await expect.poll(async () => (await now()).frame?.state, { timeout: 30_000 }).toBe("saved");
    await tell(request, "post", "/api/imaging/solve");
    await expect.poll(async () => (await now()).relation?.field, { timeout: 30_000 }).toBeDefined();
  }
}

/** An order that is given in the chat, over MCP. */
export async function chat(request: APIRequestContext, name: string, args: object = {}): Promise<unknown> {
  const answer = await request.post("/mcp", {
    headers: { Accept: "application/json, text/event-stream", "MCP-Protocol-Version": "2025-06-18" },
    data: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } },
  });
  expect(answer.ok(), await answer.text()).toBe(true);
  return ((await answer.json()) as { result: { structuredContent: unknown } }).result.structuredContent;
}
