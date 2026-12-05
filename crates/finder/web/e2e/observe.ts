// 069 US11's browser helpers: the simulate console aimed, by Track, and left as
// tracking.spec.ts leaves it. `offRed` and `fits` stay 063's, one copy each.
import { expect, type APIRequestContext } from "@playwright/test";
import type { ObservingSession } from "../src/api";
import { fits, offRed } from "./frame";

export { fits, offRed };

async function session(request: APIRequestContext): Promise<ObservingSession> {
  const response = await request.get("/api/session");
  expect(response.ok()).toBe(true);
  return response.json();
}

async function post(request: APIRequestContext, path: string, data?: unknown) {
  const response = await request.post(path, { data });
  expect(response.ok(), await response.text()).toBe(true);
}

/**
 * Aimed in the browser (spec.md's definition): Track off, no target first so a
 * GoTo an earlier file finished starts no card (FR-030), then the site, the
 * target and the simulated sky, with the frames running until a live pointing.
 */
export async function aim(request: APIRequestContext, target: string | null) {
  await post(request, "/api/track", { on: false });
  expect((await request.put("/api/session", { data: { target: null } })).ok()).toBe(true);
  const response = await request.put("/api/session", {
    data: {
      site: { lat_deg: 40, lon_deg: -75 },
      target,
      min_alt_deg: 15,
      camera_settings: { exposure_ms: 200, gain: 1 },
    },
  });
  expect(response.ok()).toBe(true);
  await post(request, "/api/sim/telescope", { alt_deg: 50, az_deg: 120 });
  await post(request, "/api/sim/frames", { running: true });
  await expect.poll(async () => (await session(request)).pointing?.source, { timeout: 60_000 }).toBe("live");
}

/** Aimed by Track: M42 centred, so it is the rows' reference. */
export async function aimByTrack(request: APIRequestContext) {
  await aim(request, "M42");
  await post(request, "/api/track", { on: true });
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 120_000 }).toBe("tracking");
}

/** Leave the console as tracking.spec.ts leaves it: Track off, frames running. */
export async function afterAim(request: APIRequestContext) {
  await post(request, "/api/track", { on: false });
  await post(request, "/api/sim/frames", { running: true });
  await expect.poll(async () => (await session(request)).track?.state ?? "off").toBe("off");
  await expect.poll(async () => (await session(request)).mount?.moving ?? false).toBe(false);
}
