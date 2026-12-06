// The simulate console's shared setup: the spec's "aimed in the browser", "aimed
// with no target" and "aimed by Track". The pixel and overflow oracles are 063's.
import { expect, type APIRequestContext } from "@playwright/test";
import type { ObservingSession } from "../src/api";

export { fits, offRed } from "./frame";

async function session(request: APIRequestContext): Promise<ObservingSession> {
  const response = await request.get("/api/session");
  expect(response.ok()).toBe(true);
  return response.json();
}

async function post(request: APIRequestContext, path: string, data: unknown) {
  const response = await request.post(path, { data });
  expect(response.ok(), await response.text()).toBe(true);
}

async function edit(request: APIRequestContext, data: unknown) {
  const response = await request.put("/api/session", { data });
  expect(response.ok(), await response.text()).toBe(true);
}

/**
 * Aim the simulate console in the browser: no Track, no target left (so an
 * earlier file's finished GoTo starts no card, FR-030), the shared site,
 * `target` (null for "aimed with no target"), the fixed frames running, and a
 * wait for a live pointing.
 */
export async function aim(request: APIRequestContext, target: string | null) {
  await post(request, "/api/track", { on: false });
  await edit(request, { target: null });
  await edit(request, {
    site: { lat_deg: 40, lon_deg: -75 },
    target,
    min_alt_deg: 15,
    camera_settings: { exposure_ms: 200, gain: 1 },
  });
  await post(request, "/api/sim/telescope", { alt_deg: 50, az_deg: 120 });
  await post(request, "/api/sim/frames", { running: true });
  await expect.poll(async () => (await session(request)).pointing?.source, { timeout: 60_000 }).toBe("live");
}

/** Aimed by Track: centre M42 and leave Track on for the test. */
export async function aimByTrack(request: APIRequestContext) {
  await aim(request, "M42");
  await post(request, "/api/track", { on: true });
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 120_000 }).toBe("tracking");
}

/** Leave the console as tracking.spec leaves it: Track off, the frames running. */
export async function afterAim(request: APIRequestContext) {
  await post(request, "/api/track", { on: false });
  await expect.poll(async () => (await session(request)).track?.state ?? "off", { timeout: 30_000 }).toBe("off");
  await post(request, "/api/sim/frames", { running: true });
}
