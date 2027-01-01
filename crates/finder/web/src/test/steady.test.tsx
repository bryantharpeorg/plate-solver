// The first photo after a move waits for a steady aim. The telescope here arrives three seconds after it is told to follow, and its
// aim is whatever the test says it is.
import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fresh, night, open, type Body } from "./page";

fresh();
afterEach(() => {
  vi.useRealTimers();
});

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const MOVE_MS = 3000;
const PHOTO = "POST /api/imaging/frame";

/** Somebody has just sent the telescope to M42. `aim`: how far off it says it is, or nothing where it gives no number. */
async function sent(aim: number | undefined) {
  vi.useFakeTimers();
  const first = night("nextNight");
  const [began, T] = [Date.now(), first.session.time];
  const now = () => T + (Date.now() - began) / 1000;
  const there = night("there").session as unknown as Record<"target" | "goto" | "track", Body>;
  const it = { aim, run: undefined as unknown, arrived: false };
  let track: Body = { ...there.track, target: there.target };
  const session = () => ({
    ...first.session,
    time: now(),
    target: there.target,
    track: { ...track, readout: it.aim == null ? undefined : { rms_arcsec: 1, distance_arcsec: it.aim } },
    goto_refusal: null,
  });
  const view = () => ({ ...first.imaging, frame: undefined, ...(it.run != null && { run: it.run }) });
  const at = await open(first, {
    answer: {
      "/api/session": session,
      "/api/imaging": view,
      "PUT /api/session": session,
      "POST /api/track": () => {
        if (!/"on":true/.test(at.told.at(-1)!)) track = { ...track, wanted: false, state: "off" };
        else {
          track = { ...track, wanted: true, state: "armed" };
          setTimeout(() => {
            if (track["wanted"] !== true) return;
            track = { ...track, state: "tracking" };
            it.arrived = true;
          }, MOVE_MS);
        }
        return session();
      },
      "POST /api/stop": () => {
        track = { ...track, wanted: false, state: "off", ended_reason: "stopped" };
        return { stopped: true, acknowledged: true };
      },
    },
  });
  const { goTo } = await import("../actions");
  await pass(1000);
  await act(async () => void goTo("M42"));
  // As far as the arrival.
  for (let i = 0; i < 100 && !it.arrived; i += 1) await pass(100);
  expect(it.arrived).toBe(true);
  return Object.assign(it, { asked: () => at.told.filter((t) => t === PHOTO).length });
}

describe("the first photo after a move", () => {
  it("waits for an aim under 10 arcseconds, and is asked for within 2 s of it", async () => {
    const it = await sent(40);
    await pass(8000);
    expect(it.asked()).toBe(0);
    it.aim = 10;
    await pass(3000);
    expect(it.asked()).toBe(0);
    it.aim = 9;
    await pass(2000);
    expect(it.asked()).toBe(1);
  });

  it("is asked for 45 s after the arrival where the aim stays off", async () => {
    const it = await sent(30);
    await pass(44_000);
    expect(it.asked()).toBe(0);
    await pass(3000);
    expect(it.asked()).toBe(1);
  });

  it("waits 4 s where there is no number for the aim", async () => {
    const it = await sent(undefined);
    await pass(3000);
    expect(it.asked()).toBe(0);
    await pass(3000);
    expect(it.asked()).toBe(1);
  });

  /** It is waiting for the aim, and then something else comes. */
  async function cutShort(change: (it: Awaited<ReturnType<typeof sent>>) => Promise<void> | void) {
    const it = await sent(40);
    await pass(6000);
    await change(it);
    // Long enough for the page to have heard of it.
    await pass(10_000);
    it.aim = 3;
    await pass(60_000);
    expect(it.asked()).toBe(0);
  }

  // What the Stop button does.
  it("is not asked for after Stop", () =>
    cutShort(async () => {
      const { halt } = await import("../actions");
      await act(async () => void halt());
    }));

  it("is not asked for once a photograph has begun", () =>
    cutShort((it) => void (it.run = night("runSlewing").imaging["run"])));
});
