// What goes wrong in a night, done on purpose. Only the simulated telescope takes that: each check has one of its own, and
// the page is open all the while, as it is on a phone in somebody's pocket.
import type { APIRequestContext, Page } from "@playwright/test";
import { rmSync } from "node:fs";
import type { PlanView } from "../src/api";
import { open, press, tap, title } from "../e2e/screen";
import { M42, truth } from "../e2e/telescope";
import { order } from "./chat";
import { Simulated } from "./console";
import { expect, measure, TELESCOPE, test as base } from "./measure";
import { apart, camera, endAndSave, miss, plan, ready, session, tell } from "./night";

const test = base.extend<{ it: Simulated }>({
  it: async ({}, use, info) => {
    const it = await Simulated.start("fault");
    await use(it);
    await it.off();
    // What it has kept and said is worth reading only after a fault that nobody meant.
    if (info.status === info.expectedStatus) rmSync(it.folder, { recursive: true });
    else info.annotations.push({ type: "note", description: `what it kept: ${it.folder}` });
  },
  baseURL: async ({ it }, use) => use(it.url),
});
test.skip(TELESCOPE != null, "only the simulated telescope takes that");
test.beforeEach(({ request }) => ready(request));

const sleep = (s: number) => new Promise((soon) => setTimeout(soon, s * 1000));
const seconds = (since: number) => (Date.now() - since) / 1000;
const run = async (request: APIRequestContext) => (await camera(request)).run;
/** The console may be away. */
const list = (request: APIRequestContext): Promise<PlanView | null> => plan(request).catch(() => null);

/** A list from the chat, begun on the page. */
async function begin(page: Page, request: APIRequestContext, targets: string[], subs: number) {
  const items = targets.map((target) => ({ target, subs, keep_subs: false }));
  await order(request, "set_imaging_plan", { items });
  await open(page, "/#night");
  await press(page, "Start the night");
}
/** One photograph, from the chat. It is under way when this is over. */
async function photograph(page: Page, request: APIRequestContext, target: string, subs: number) {
  await tell(request, "put", "/api/session", { target });
  await open(page);
  await order(request, "start_imaging_run", { subs, keep_subs: false, anyway: true });
  await expect.poll(async () => (await run(request))?.state, { timeout: 120_000 }).toBe("stacking");
  await expect(title(page)).toHaveText(/ left$/);
}
const ended = (request: APIRequestContext) =>
  expect.poll(async () => (await run(request))?.state, { timeout: 240_000 }).toBe("ended");
const stacked = async (request: APIRequestContext) => (await run(request))!.subs.stacked;

test("a power cut in the middle of a list: it goes on by itself, set as before, and no picture is lost", async ({
  page,
  request,
  it,
}, info) => {
  test.setTimeout(600_000);
  const set = { exposure_ms: 3000, gain: 200, cooler_on: true, set_temp_c: -5 };
  await tell(request, "put", "/api/imaging/settings", set);
  await begin(page, request, ["M42", "M78"], 3);
  // The first is done, and the second has its first photos.
  await expect.poll(async () => (await list(request))?.items[0]?.done, { timeout: 180_000 }).toBe(true);
  await expect
    .poll(async () => (await list(request))?.items[1]?.stacked_subs, { timeout: 180_000, intervals: [200] })
    .toBeGreaterThan(0);
  await it.off("SIGKILL");
  await expect(title(page)).toHaveText("Can't reach the telescope", { timeout: 30_000 });
  await sleep(5);
  await it.on();
  const since = Date.now();
  await expect(title(page)).not.toHaveText("Can't reach the telescope", { timeout: 30_000 });
  measure(info, "the page is back after", seconds(since), { atMost: 15, unit: "s" });
  await expect.poll(async () => (await camera(request)).settings, { timeout: 60_000 }).toMatchObject(set);
  measure(info, "the camera is set as before after", seconds(since), { atMost: 60, unit: "s" });
  await expect.poll(async () => (await list(request))?.state, { timeout: 420_000, intervals: [1000] }).toBe("ended");
  const { ended, items } = (await list(request))!;
  expect(ended).toMatchObject({ reason: "done", rested: true });
  expect(items.map(({ target, done }) => [target, done])).toEqual([
    ["M42", true],
    ["M78", true],
  ]);
  await expect(title(page)).toHaveText("The night is done", { timeout: 30_000 });
  const { runs } = (await (await request.get("/api/imaging/runs")).json()) as { runs: { target?: string }[] };
  expect(runs.map((it) => it.target)).toEqual(expect.arrayContaining(["M42", "M78"]));
  expect((await camera(request)).settings!.cooler_on).toBe(false);
});

test("a list is begun while somebody takes a long photo: it waits, and goes on", async ({ page, request }) => {
  test.setTimeout(420_000);
  await tell(request, "put", "/api/imaging/settings", { exposure_ms: 12_000 });
  await tell(request, "post", "/api/imaging/frame");
  await order(request, "set_imaging_plan", { items: [{ target: "M42", subs: 2, keep_subs: false }] });
  await open(page, "/#night");
  await order(request, "start_imaging_plan", { anyway: true });
  await expect.poll(async () => (await list(request))?.message, { timeout: 30_000 }).toContain("tried again");
  await expect.poll(async () => (await list(request))?.items[0]?.done, { timeout: 300_000 }).toBe(true);
  await expect.poll(async () => (await list(request))?.ended?.reason, { timeout: 120_000 }).toBe("done");
  expect((await list(request))!.items[0]).toMatchObject({ stacked_subs: 2 });
});

test("pushed in the middle of a photograph, it goes back by itself and photographs on", async ({
  page,
  request,
}, info) => {
  test.setTimeout(420_000);
  await photograph(page, request, "M42", 25);
  await sleep(4);
  await tell(request, "post", "/api/sim/telescope", { turn_deg: 3, tilt_deg: 2 });
  await expect.poll(async () => (await run(request))?.state, { timeout: 60_000 }).toBe("going_back");
  const since = Date.now();
  const before = await stacked(request);
  await expect.poll(async () => (await run(request))?.state, { timeout: 180_000 }).toBe("stacking");
  measure(info, "it photographs again after", seconds(since), { atMost: 120, unit: "s" });
  measure(info, "back within", await miss(request, M42), { atMost: 60, unit: "″" });
  await expect.poll(() => stacked(request), { timeout: 60_000 }).toBeGreaterThan(before);
  await ended(request);
  expect((await run(request))!.ended).toMatchObject({ reason: "count_limit", saved: true });
});

test("pushed while it follows, it holds the new place and says so", async ({ page, request }, info) => {
  test.setTimeout(240_000);
  await tell(request, "put", "/api/session", { target: "M42" });
  await tell(request, "post", "/api/track", { on: true });
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 120_000 }).toBe("tracking");
  await open(page);
  await sleep(5);
  await tell(request, "post", "/api/sim/telescope", { turn_deg: 2, tilt_deg: 1 });
  const pushed = async () => (await session(request)).track?.push;
  await expect.poll(async () => (await pushed())?.state, { timeout: 60_000 }).toBe("following");
  await expect(page.getByText("Holding where you left it").first()).toBeVisible({ timeout: 30_000 });
  const push = await pushed();
  const place = push?.state === "following" ? { ra: push.ra_deg, dec: push.dec_deg } : M42;
  measure(info, "the new place is off M42 by", apart(place, M42) / 3600, { atLeast: 1, unit: "°" });
  await sleep(20);
  measure(info, "and held within", await miss(request, place), { atMost: 60, unit: "″" });
});

test("the mount loses its power: the page says it isn't followed any more, and going again works", async ({
  page,
  request,
}, info) => {
  test.setTimeout(240_000);
  await tell(request, "put", "/api/session", { target: "M42" });
  await tell(request, "post", "/api/track", { on: true });
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 120_000 }).toBe("tracking");
  await open(page);
  await tell(request, "post", "/api/sim/mount/power-cycle");
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 60_000 }).toBe("off");
  await expect(page.getByText("The mount lost power and came back.").first()).toBeVisible({ timeout: 30_000 });
  await sleep(5);
  await tell(request, "post", "/api/track", { on: true });
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 120_000 }).toBe("tracking");
  await sleep(10);
  measure(info, "back on M42 within", await miss(request, M42), { atMost: 60, unit: "″" });
});

test("clouds for a minute: what they spoil is left out, and the photograph goes on", async ({ page, request }) => {
  test.setTimeout(420_000);
  await photograph(page, request, "M42", 12);
  const clouds = async (cover: boolean) => {
    await tell(request, "post", "/api/sim/light-path", { cover, flat_panel: null });
    await tell(request, "post", "/api/sim/frames", { running: !cover });
  };
  await expect.poll(() => stacked(request), { timeout: 60_000 }).toBeGreaterThan(2);
  await clouds(true);
  await sleep(5);
  const during = await stacked(request);
  await sleep(50);
  expect(await stacked(request), "photos of the clouds").toBe(during);
  expect((await run(request))!.state).not.toBe("ended");
  await clouds(false);
  await expect.poll(() => stacked(request), { timeout: 120_000 }).toBeGreaterThan(during);
  await ended(request);
  const { ended: how, subs } = (await run(request))!;
  expect(how).toMatchObject({ reason: "count_limit", saved: true });
  expect(Object.values(subs.dropped).reduce((all, n) => all + n, 0)).toBeGreaterThan(0);
});

/** What answers. Everything does, but what is named. */
const silent = (request: APIRequestContext, ...what: ("link" | "mount" | "camera")[]) =>
  tell(request, "post", "/api/sim/answers", {
    link: !what.includes("link"),
    mount: !what.includes("mount"),
    camera: !what.includes("camera"),
  });

for (const what of ["link", "mount"] as const)
  test(`the ${what} doesn't answer for 6 seconds: the photograph goes on by itself`, async ({
    page,
    request,
  }, info) => {
    test.setTimeout(420_000);
    await photograph(page, request, "M42", 25);
    await expect.poll(() => stacked(request), { timeout: 60_000 }).toBeGreaterThan(2);
    const { id } = (await run(request))!;
    await silent(request, what);
    await sleep(6);
    await silent(request);
    const [since, during] = [Date.now(), await stacked(request)];
    await expect.poll(() => stacked(request), { timeout: 120_000 }).toBeGreaterThan(during);
    measure(info, "it photographs again after", seconds(since), { atMost: 60, unit: "s" });
    await ended(request);
    const now = (await run(request))!;
    expect([now.id, now.ended]).toMatchObject([id, { reason: "count_limit", saved: true }]);
    measure(info, "on M42 within", await miss(request, M42), { atMost: 60, unit: "″" });
  });

// After ten seconds it no longer trusts that the telescope is where it was, and leaves it to somebody (073).
test("the link is gone for 20 seconds: it stops following, says so, and one press has the same photograph go on", async ({
  page,
  request,
}, info) => {
  test.setTimeout(420_000);
  await photograph(page, request, "M42", 25);
  await expect.poll(() => stacked(request), { timeout: 60_000 }).toBeGreaterThan(2);
  const { id } = (await run(request))!;
  await silent(request, "link");
  await sleep(20);
  await silent(request);
  await expect(title(page)).toHaveText("It stopped following M42", { timeout: 30_000 });
  const during = await stacked(request);
  // Nobody is as quick as this: pressed at the same moment, it is told that there is no mount yet.
  await expect.poll(async () => (await session(request)).mount?.connected, { timeout: 15_000 }).toBe(true);
  await press(page, "Go back to M42");
  const since = Date.now();
  await expect.poll(() => stacked(request), { timeout: 120_000 }).toBeGreaterThan(during);
  measure(info, "it photographs again after", seconds(since), { atMost: 90, unit: "s" });
  await ended(request);
  const now = (await run(request))!;
  expect([now.id, now.ended]).toMatchObject([id, { reason: "count_limit", saved: true }]);
  measure(info, "on M42 within", await miss(request, M42), { atMost: 60, unit: "″" });
});

test("the camera is unplugged for a minute in a list: it is named, and the list goes on, set as before", async ({
  page,
  request,
}) => {
  test.setTimeout(600_000);
  const set = { exposure_ms: 2000, gain: 200, cooler_on: true, set_temp_c: -5 };
  await tell(request, "put", "/api/imaging/settings", set);
  await begin(page, request, ["M42"], 8);
  await expect
    .poll(async () => (await list(request))?.items[0]?.stacked_subs, { timeout: 180_000, intervals: [200] })
    .toBeGreaterThan(1);
  await silent(request, "camera");
  await expect.poll(async () => (await camera(request)).state, { timeout: 30_000 }).not.toBe("ready");
  await expect(page.locator("body")).toContainText(/[Cc]amera/, { timeout: 30_000 });
  await sleep(50);
  await silent(request);
  await expect.poll(async () => (await list(request))?.items[0]?.done, { timeout: 400_000 }).toBe(true);
  await expect.poll(async () => (await list(request))?.ended?.reason, { timeout: 120_000 }).toBe("done");
  const { cooler_on: _, ...rest } = set;
  expect((await camera(request)).settings).toMatchObject(rest);
});

test("out of focus, it waits for somebody, and goes on once it is sharp", async ({ page, request }) => {
  test.setTimeout(420_000);
  await tell(request, "put", "/api/session", { target: "M42" });
  await tell(request, "post", "/api/sim/focus", { focus_error: 12 });
  await open(page);
  await order(request, "start_imaging_run", { subs: 3, keep_subs: false, anyway: true });
  await expect.poll(async () => (await run(request))?.state, { timeout: 120_000 }).toBe("focus_pause");
  await tell(request, "post", "/api/sim/focus", { focus_error: 0 });
  await press(page, "Check, then photograph");
  await ended(request);
  expect((await run(request))!.ended).toMatchObject({ reason: "count_limit", saved: true });
});

test("a phone without a network for 20 seconds: it says so, and is right again by itself", async ({
  page,
  request,
  context,
}, info) => {
  test.setTimeout(300_000);
  await photograph(page, request, "M42", 400);
  await context.setOffline(true);
  await expect(title(page)).toHaveText("Can't reach the telescope", { timeout: 30_000 });
  await sleep(20);
  const during = await stacked(request);
  await context.setOffline(false);
  const since = Date.now();
  await expect(title(page)).toHaveText(/ left$/, { timeout: 30_000 });
  measure(info, "it is right again after", seconds(since), { atMost: 15, unit: "s" });
  expect(await stacked(request)).toBeGreaterThanOrEqual(during);
  await endAndSave(page);
  await ended(request);
  expect((await run(request))!.ended).toMatchObject({ reason: "stopped", saved: true });
});

test("it gets light while a list is on: the picture is saved, the telescope is put away and the cooler is off", async ({
  playwright,
}, info) => {
  test.setTimeout(1_200_000);
  // This one has a morning of its own: ten minutes before the end of the night, and it begins nothing in less than nine.
  const it = await Simulated.start("dawn", Date.UTC(2026, 0, 16, 10, 33, 30) / 1000);
  const request = await playwright.request.newContext({ baseURL: it.url });
  let good = false;
  try {
    await ready(request);
    await tell(request, "put", "/api/imaging/settings", { cooler_on: true, set_temp_c: -5 });
    await order(request, "set_imaging_plan", { items: [{ target: "M3", until_set: true, keep_subs: false }] });
    await order(request, "start_imaging_plan", { anyway: true });
    const { night } = (await list(request))!;
    await expect.poll(async () => (await run(request))?.state, { timeout: 180_000 }).toBe("stacking");
    await expect.poll(async () => (await list(request))?.state, { timeout: 900_000, intervals: [1000] }).toBe("ended");
    const { ended: how, rest, items } = (await list(request))!;
    measure(info, "ended after the night's end", (how!.at - night!.end) / 60, { atLeast: -1, atMost: 5, unit: "min" });
    expect(how).toMatchObject({ reason: "night_end", rested: true });
    expect(items[0]!.saved_runs).toHaveLength(1);
    const { track, mount } = await session(request);
    expect(track?.wanted ?? false, "following something").toBe(false);
    expect((await camera(request)).settings!.cooler_on, "the cooler").toBe(false);
    const { alt, az } = (await truth(request)).eyepiece;
    const turn = ((((az - rest.az_deg) % 360) + 540) % 360) - 180;
    measure(info, "put away, off by", Math.hypot(alt - rest.alt_deg, turn), { atMost: 3, unit: "°" });
    expect(mount?.moving).toBe(false);
    good = info.errors.length === 0;
  } finally {
    await request.dispose();
    await it.off();
    if (good) rmSync(it.folder, { recursive: true });
  }
});

test("two at once: what is begun on the phone is on the laptop, and Stop there is heard on the phone", async ({
  page,
  request,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(240_000);
  await open(page, "/#choose/M42");
  const laptop = await browser.newContext({ baseURL, viewport: { width: 1368, height: 912 }, hasTouch: true });
  try {
    const other = await laptop.newPage();
    await open(other);
    await tap(page, "Go there first");
    await expect(title(other)).toHaveText("Moving to M42", { timeout: 15_000 });
    const since = Date.now();
    await other.getByRole("button", { name: "Stop the telescope", exact: true }).tap();
    await expect.poll(async () => (await session(request)).mount?.moving, { timeout: 15_000 }).toBe(false);
    await expect(title(page)).not.toHaveText("Moving to M42", { timeout: 15_000 });
    measure(info, "the phone knows after", seconds(since), { atMost: 6, unit: "s" });
  } finally {
    await laptop.close();
  }
});
