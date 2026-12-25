// An evening for the checks: the same one with the simulated telescope and with the real one. What is different between
// the two is here. The real one is found as somebody has made it ready, and is left as it was found.
import type { APIRequestContext, Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { ImagingSettings, ImagingView, PlanRequestItem, PlanView } from "../src/api";
import { planActive } from "../src/api";
import { altAz, separation } from "../src/sky/astro";
import {
  apart,
  camera,
  evening as fresh,
  plan,
  proven,
  session,
  setup,
  tell,
  truth,
  type Place,
} from "../e2e/telescope";
import { tap } from "../e2e/screen";
import { order } from "./chat";
import { expect, TELESCOPE, test as base } from "./measure";

export { apart, camera, plan, session, setup, tell };
/** An evening with the simulated telescope, that nothing has been done in. The real one has its own. */
export const evening = (request: APIRequestContext) =>
  TELESCOPE == null ? fresh(request, "imaging") : atRest(request);

const said = (name: string) => process.env[name]?.trim() || null;
/** What somebody at the telescope has allowed, by its name in the environment. */
export const allowed = (name: "MAY_MOVE" | "MAY_REST") => TELESCOPE == null || said(name) === "yes";
/** What is good enough. The simulated telescope has no wind, no dew and no play in its bearings. */
export const on = <T>(simulator: T, telescope: T): T => (TELESCOPE == null ? simulator : telescope);
/** For how long, or how many. A rehearsal is only to show that the checks themselves work. */
export const take = (simulator: number, telescope: number) =>
  TELESCOPE == null || process.env["REHEARSE"] != null ? simulator : telescope;

// ---------------------------------------------------------------- as it was found

interface Kept {
  /** By day the stars are drawn, and that console keeps a list and settings of its own. */
  drawn: boolean;
  target: string | null;
  settings?: ImagingSettings;
  list: { items: PlanRequestItem[]; rest: boolean } | null;
  /** The targets of the list that a check has put in its place. */
  made?: string[];
}
/** For each telescope one of its own: what one was set to is nothing for another. */
const KEPT = resolve(
  import.meta.dirname,
  `../regression-results/as-it-was-${(TELESCOPE ?? "").replace(/\W+/g, "-")}.json`,
);
const kept = () => JSON.parse(readFileSync(KEPT, "utf8")) as Kept;

/** What it is at, if anything. Nobody's photograph is ended for a check. */
export async function atWork(request: APIRequestContext): Promise<string | null> {
  const [{ mount, goto, track }, { run, stack, focus, align, frame, calibration }, list] = await Promise.all([
    session(request),
    camera(request),
    plan(request),
  ]);
  if (planActive(list)) return "a list is on its way";
  if (run != null && run.state !== "ended") return "it is photographing";
  if (stack?.state === "stacking") return "it is photographing";
  if (["offset", "frames", "search", "flat_darks"].includes(calibration?.set?.state ?? ""))
    return "it is taking darks or flats";
  if (focus?.aid != null && focus.aid.state !== "ended") return "the camera is being focused";
  if (align?.state === "running") return "the finder is being lined up";
  if (frame?.state === "exposing" || frame?.state === "receiving") return "it is taking a photo";
  if (["slewing", "solving", "correcting"].includes(goto?.state ?? "")) return "it is on its way somewhere";
  if (track?.wanted === true) return `it is following ${track.target?.messier ?? track.target?.id ?? "something"}`;
  if (mount?.moving === true) return "it is moving";
  return null;
}

/** The list as it was asked for, to be sent back. Null when that would lose something: what has been photographed of it. */
function asked(list: PlanView | null): Kept["list"] {
  if (list == null) return { items: [], rest: true };
  const { items: all, mosaics = [], rest_at_end: rest } = list;
  if (all.some(({ runs, stacked_subs }) => runs > 0 || stacked_subs > 0)) return null;
  const items = all.flatMap(({ target, keep_subs, duration_s, until_set, subs, panel }, place): PlanRequestItem[] => {
    // A mosaic is one again, where its first panel stands.
    if (panel != null)
      return all.findIndex((it) => it.panel?.mosaic === panel.mosaic) === place ? [mosaics[panel.mosaic]!.request] : [];
    if (subs != null) return [{ target, keep_subs, subs }];
    return until_set === true ? [{ target, keep_subs, until_set }] : [{ target, keep_subs, duration_s: duration_s! }];
  });
  return { items, rest };
}

/** Once, before anything is moved: note how it was found. */
export async function note(request: APIRequestContext) {
  const busy = await atWork(request);
  if (busy != null) throw new Error(`These checks need the telescope to themselves, and ${busy}.`);
  if (existsSync(KEPT)) {
    // Somebody may have set it otherwise since then, and photographed. That is not to be undone without a word.
    const how = said("LEFT_OVER");
    if (how !== "restore" && how !== "forget")
      throw new Error(
        `The last checks were cut short. How they had found the telescope is in ${KEPT}. ` +
          "LEFT_OVER=restore puts that back first, LEFT_OVER=forget leaves all as it is now.",
      );
    if (how === "restore") await putBack(request);
    else unlinkSync(KEPT);
  }
  const [{ target, mount_sky }, { settings }, list] = await Promise.all([
    session(request),
    camera(request),
    plan(request),
  ]);
  mkdirSync(dirname(KEPT), { recursive: true });
  keep({ drawn: mount_sky != null, target: target?.id ?? null, settings, list: asked(list) });
}
const keep = (it: Kept) => writeFileSync(KEPT, JSON.stringify(it));

/** Whether a list may be made for a check. */
export const mayList = () => TELESCOPE == null || kept().list != null;
/** Before it is: from here on there is something to put back. */
export function listing(targets: string[]) {
  if (TELESCOPE != null) keep({ ...kept(), made: targets });
}

/** Once, at the end: whatever is still on is ended, the telescope stands still, and all is set as it was. */
export async function putBack(request: APIRequestContext) {
  const wrong: string[] = [];
  /** One that goes wrong leaves the others their turn. */
  const part = async (what: string, does: () => Promise<unknown>) => {
    try {
      await does();
    } catch (error) {
      wrong.push(`${what}: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`);
    }
  };
  await part("it doesn't stand still", () => atRest(request));
  const { drawn, target, settings, list, made } = kept();
  const same = () => session(request).then(({ mount_sky }) => expect(mount_sky != null, "the same sky").toBe(drawn));
  await part("it is another console", same);
  if (wrong.length === 0) {
    if (settings != null)
      await part("the camera's settings", async () => {
        await expect.poll(async () => (await camera(request)).status?.exposing, { timeout: 60_000 }).toBe(false);
        const { roi: _, forward_kib_per_s, ...all } = settings;
        // What had no value can't be left without one again.
        const had = Object.fromEntries(Object.entries(all).filter(([, value]) => value != null));
        await tell(request, "put", "/api/imaging/settings", { ...had, forward_kib_per_s });
        expect((await camera(request)).settings, "set as it was").toMatchObject(had);
      });
    await part("the target", () => tell(request, "put", "/api/session", { target }));
    if (list != null && made != null)
      await part("the list", async () => {
        // Another one than the check's is somebody's own.
        if (`${(await plan(request))?.items.map((it) => it.target)}` !== `${made}`) return;
        await tell(request, "put", "/api/imaging/plan", { items: list.items });
        if (list.items.length > 0)
          await tell(request, "put", "/api/imaging/plan/rest_at_end", { rest_at_end: list.rest });
      });
  }
  if (wrong.length > 0) throw new Error(`The telescope isn't as it was found. ${wrong.join(". ")}. See ${KEPT}`);
  unlinkSync(KEPT);
}

/** Checks that use the telescope: they have it to themselves, and it is left as it was, also after one that failed. */
export const test = base.extend<object, { alone: void }>({
  alone: [
    async ({ playwright }, use) => {
      if (TELESCOPE == null) return use();
      const request = await playwright.request.newContext({ baseURL: TELESCOPE });
      if (allowed("MAY_MOVE")) await note(request);
      await use();
      if (allowed("MAY_MOVE")) await putBack(request);
      await request.dispose();
    },
    // A photograph that is ended has its picture saved first.
    { scope: "worker", auto: true, timeout: 420_000 },
  ],
});

// ---------------------------------------------------------------- ready for a check

/** With the camera, seeing the sky, focused, and at rest. The real one isn't focused here: that takes a hand. */
export async function ready(request: APIRequestContext) {
  if (TELESCOPE == null) {
    await fresh(request, "imaging");
    return proven(request);
  }
  // Another choice here would have it want a new focus.
  expect((await setup(request)).kind, "Camera is what is chosen on the first screen").toBe("imaging");
  await atRest(request);
  await sees(request);
  await expect.poll(async () => (await camera(request)).state, { timeout: 60_000 }).toBe("ready");
}
/**
 * Nothing is on, and nothing turns. Stop comes first, and once more when all else is ended: a photograph that is ended leaves
 * the telescope following. None of these keeps the next from being sent.
 */
export async function atRest(request: APIRequestContext) {
  const send = async (how: "post" | "delete", path: string, s: number, data?: object) => {
    try {
      const answer = await request[how](path, { data, timeout: s * 1000 });
      // What isn't on can't be ended, and the console says so.
      return answer.ok() ? ((await answer.json()) as { acknowledged?: boolean } | null) : null;
    } catch {
      return null;
    }
  };
  await send("post", "/api/stop", 10);
  await send("post", "/api/imaging/plan/stop", 10, { rest: false });
  await send("delete", "/api/imaging/run", 120);
  for (const what of ["focus", "stack", "align"]) await send("delete", `/api/imaging/${what}`, 30);
  await expect(async () => {
    // The mount has to say that it has heard it. That it was sent isn't enough.
    expect((await send("post", "/api/stop", 10))?.acknowledged, "Stop, confirmed by the mount").toBe(true);
    const { mount, track } = await session(request);
    expect(mount?.moving ?? false, "moving").toBe(false);
    expect(track?.wanted ?? false, "following").toBe(false);
    // The end of a list switches the cooler off. Till then nothing that is set stays.
    expect(planActive(await plan(request)), "a list").toBe(false);
  }, "The telescope may still be moving: press Stop, or switch the mount off").toPass({ timeout: 60_000 });
}
/** The finder camera's photos show where the telescope points. */
export async function sees(request: APIRequestContext) {
  await expect
    .poll(async () => age(await session(request)), { message: "a finder photo that shows the sky", timeout: 60_000 })
    .toBeLessThan(10);
  // From the first of them on, the console can tell from the motors alone where it points.
  await expect
    .poll(async () => (await session(request)).mount?.counted != null, { message: "a sync", timeout: 60_000 })
    .toBe(true);
}
/** Where the two axes stand, in degrees: by the motors' own counts, which nothing but turning them changes. */
export async function axes(request: APIRequestContext): Promise<[az: number, alt: number]> {
  const [is, has] = await Promise.all([
    order<{ axes: { position: number }[] }>(request, "get_axis_state"),
    order<{ axes: { counts_per_revolution: number }[] }>(request, "describe_axes"),
  ]);
  const at = (i: 0 | 1) => (360 * is.axes[i]!.position) / has.axes[i]!.counts_per_revolution;
  return [at(0), at(1)];
}
/** How old the last finder photo is that has shown where the telescope points, in seconds. */
export const age = ({ time, pointing }: Awaited<ReturnType<typeof session>>) =>
  time != null && pointing != null ? time - pointing.time : Infinity;

// ---------------------------------------------------------------- where to

/** Well known, bright enough for a short photo with many stars, and at every hour of the year some of them are up. */
const SIGHTS: Record<string, [ra: number, dec: number]> = {
  M31: [10.68, 41.27],
  M33: [23.46, 30.66],
  "NGC 869": [34.75, 57.13],
  M34: [40.5, 42.76],
  M45: [56.6, 24.11],
  M38: [82.17, 35.85],
  M42: [83.82, -5.39],
  M35: [92.25, 24.34],
  M41: [101.5, -20.72],
  M46: [115.45, -14.81],
  M44: [130.05, 19.62],
  M67: [132.85, 11.81],
  M81: [148.89, 69.07],
  M65: [169.73, 13.09],
  M51: [202.47, 47.2],
  M3: [205.55, 28.38],
  M5: [229.64, 2.08],
  M13: [250.42, 36.46],
  M8: [270.9, -24.39],
  M11: [282.77, -6.27],
  M57: [283.4, 33.03],
  M27: [299.9, 22.72],
  M39: [322.95, 48.43],
  M15: [322.49, 12.17],
  M52: [351.2, 61.59],
};
export interface Sight extends Place {
  id: string;
}

/**
 * Two targets for this hour, neither low nor overhead, and far enough apart for a real move. TARGETS=M42,M45 names them.
 * AZIMUTHS=60-190 keeps to where no tree is.
 */
export async function sights(request: APIRequestContext): Promise<[Sight, Sight]> {
  const named = said("TARGETS")?.split(",").map((it) => it.trim()); // prettier-ignore
  const { site, time } = await session(request);
  expect(site, "a place to observe from").not.toBeNull();
  const [from, to] = (said("AZIMUTHS") ?? "0-360").split("-").map(Number) as [number, number];
  const all = Object.entries(SIGHTS).map(([id, [ra, dec]]) => ({
    id,
    ra,
    dec,
    // It must stay so for as long as the checks last.
    high: [0, 3600].map((later) => altAz(ra, dec, { lat: site!.lat_deg, lon: site!.lon_deg }, time! + later)),
  }));
  const good = all
    .filter(({ id, high }) =>
      named != null
        ? named.includes(id)
        : high.every(
            ({ alt, az }) => alt > 30 && alt < 70 && (from <= to ? az >= from && az <= to : az >= from || az <= to),
          ),
    )
    .sort((a, b) => b.high[0]!.alt - a.high[0]!.alt);
  for (const a of good) for (const b of good) if (separation(a.ra, a.dec, b.ra, b.dec) > 15) return [a, b];
  throw new Error("no two targets are well placed now: name two with TARGETS=M42,M45");
}

/**
 * It follows the target and has come to rest on it, and how long that took, in seconds. At first it is close to it by the
 * few photos there are, and then it finds out how much play its gears have. So it has to stay close for a while.
 */
export async function settled(request: APIRequestContext) {
  const since = Date.now();
  for (let close = Date.now(); Date.now() - close < 20_000; await new Promise((soon) => setTimeout(soon, 500))) {
    expect((Date.now() - since) / 1000, "seconds till it has come to rest on the target").toBeLessThan(240);
    const { track } = await session(request);
    const { distance_arcsec: off = Infinity, scatter_arcsec: swing = Infinity } = track?.readout ?? {};
    if (track?.state !== "tracking" || Math.max(off, swing) > on(10, 20)) close = Date.now();
  }
  return (Date.now() - since) / 1000;
}

/** A photograph's own button, and the question after it. */
export async function endAndSave(page: Page) {
  await tap(page, "End and save");
  await expect(page.getByRole("dialog")).toBeVisible();
  await tap(page, "End and save");
}

/** Whether the way it is on, or was last, is to there. The console has names of its own. */
export const isFor = ({ id }: Sight, { goto, target }: Awaited<ReturnType<typeof session>>) =>
  target != null && [target.id, target.messier].includes(id) && goto?.target_id === target.id;

/**
 * How far from there the telescope points, in arcseconds. The simulator knows it. The real one is asked for a photo with
 * the camera, and where its middle is on the sky.
 */
export async function miss(request: APIRequestContext, wanted: Place): Promise<number> {
  if (TELESCOPE == null) return apart((await truth(request)).eyepiece, wanted);
  const { ra_deg, dec_deg } = await matched(request);
  return apart({ ra: ra_deg!, dec: dec_deg! }, wanted);
}
/** A photo with the camera, and what its stars say. */
export async function matched(request: APIRequestContext) {
  const { frame } = await tell<ImagingView>(request, "post", "/api/imaging/frame");
  const now = () => camera(request);
  const long = frame!.exposure_ms + 60_000;
  await expect.poll(async () => (await now()).frame?.state, { message: "a photo", timeout: long }).toBe("saved");
  await tell(request, "post", "/api/imaging/solve");
  const solve = async () => (await now()).solve!;
  await expect.poll(async () => (await solve()).state, { message: "a match", timeout: 90_000 }).not.toBe("solving");
  const it = await solve();
  expect(it.state, `the photo's match: ${it.error ?? it.reason ?? ""}`).toBe("solved");
  return it;
}
