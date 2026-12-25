// The motors, and the finder camera that tells where they have got to. Without the main camera: so the checks are the same
// with the simulated telescope, with the real one by day with its covers on (its stars are drawn then, from where the mount
// says it stands), and with the real one under the stars.
import type { APIRequestContext } from "@playwright/test";
import { button, open, tap, title } from "../e2e/screen";
import { chat, order } from "./chat";
import { expect, measure } from "./measure";
import {
  age,
  allowed,
  apart,
  atRest,
  axes,
  evening,
  isFor,
  on,
  sees,
  session,
  settled,
  sights,
  take,
  tell,
  test,
  type Sight,
} from "./night";

test.skip(!allowed("MAY_MOVE"), "the telescope moves: MAY_MOVE=yes allows it, with somebody beside it");
// `alone` is named, so that neither is done when the telescope wasn't free: they would end what it is at.
test.beforeEach(async ({ alone: _, request }) => {
  test.setTimeout(900_000);
  await evening(request);
  await sees(request);
});
test.afterEach(({ alone: _, request }) => atRest(request));

const seconds = (since: number) => (Date.now() - since) / 1000;
const median = (all: number[]) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)]!;
const sleep = (s: number) => new Promise((soon) => setTimeout(soon, s * 1000));
const moving = async (request: APIRequestContext) => (await session(request)).mount?.moving;

/** Off to a target, by an order in the chat. */
async function send(request: APIRequestContext, { id }: Sight) {
  await tell(request, "put", "/api/session", { target: id });
  await order(request, "goto_target", { anyway: true });
}
/** The same, till it is there. */
async function go(request: APIRequestContext, sight: Sight) {
  const slipped = "check the mount for a snag or a slipping clutch";
  for (let again = on(true, false); ; again = false) {
    await send(request, sight);
    await expect.poll(async () => isFor(sight, await session(request)), { timeout: 15_000 }).toBe(true);
    await expect
      .poll(async () => (await session(request)).goto?.state, { timeout: 240_000 })
      .toMatch(/^(done|failed|halted)$/);
    const { goto } = await session(request);
    // The simulated gears have 18′ of play, many times the real ones'. A correction that turns back can get lost in it,
    // and the console is right to say that something slips. People would send it off once more. The real one has no excuse.
    if (again && goto?.state === "failed" && goto.reason?.endsWith(slipped) === true) continue;
    expect(goto?.state, `the way to ${sight.id}: ${goto?.reason}`).toBe("done");
    return;
  }
}
async function follow(request: APIRequestContext) {
  await tell(request, "post", "/api/track", { on: true });
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 90_000 }).toBe("tracking");
}
/** Where it points, over some photos: a single one is out by a little. */
async function where(request: APIRequestContext) {
  const all: { ra: number; dec: number }[] = [];
  for (let seq = 0; all.length < 8; await sleep(0.5)) {
    const { pointing } = await session(request);
    if (pointing == null || pointing.seq === seq) continue;
    ({ seq } = pointing);
    all.push({ ra: pointing.ra_deg, dec: pointing.dec_deg });
  }
  return { ra: median(all.map((it) => it.ra)), dec: median(all.map((it) => it.dec)) };
}
/** Of the two targets the one that is farther away: it is to be on its way for a while. */
async function far(request: APIRequestContext) {
  const { ra_deg: ra, dec_deg: dec } = (await session(request)).pointing!;
  const [a, b] = await sights(request);
  return apart({ ra, dec }, a) > apart({ ra, dec }, b) ? a : b;
}

test("the finder sees the sky, and goes on seeing it", async ({ request }, info) => {
  const ages: number[] = [];
  for (const end = Date.now() + take(10, 60) * 1000; Date.now() < end; await sleep(1))
    ages.push(age(await session(request)));
  const { node, field } = await session(request);
  measure(info, "photos that show where it points", (100 * ages.filter((it) => it < 10).length) / ages.length, {
    atLeast: 90,
    unit: "%",
  });
  measure(info, "stars in the last one", node?.stars ?? 0, { atLeast: 8, unit: "stars" });
  measure(info, "since the last match", field?.unsolved_s ?? Infinity, { atMost: 10, unit: "s" });
});

test("it goes to one target and to another, each time close to it", async ({ request }, info) => {
  for (const sight of await sights(request)) {
    const since = Date.now();
    await go(request, sight);
    measure(info, `${sight.id}: there after`, seconds(since), { atMost: on(60, 150), unit: "s" });
    measure(info, `${sight.id}: off, by the finder`, (await session(request)).goto!.error_arcsec!, {
      atMost: 60,
      unit: "″",
    });
  }
});

test("it holds a target", async ({ request }, info) => {
  const [sight] = await sights(request);
  await go(request, sight);
  await follow(request);
  measure(info, "it has come to rest there after", await settled(request), { atMost: on(150, 180), unit: "s" });
  // From the finder's photos and the target's place, whatever the console makes of the two.
  const { target } = await session(request);
  expect([target?.id, target?.messier]).toContain(sight.id);
  const there = apart(await where(request), { ra: target!.ra_deg, dec: target!.dec_deg });
  measure(info, "off, by the finder's photos", there, { atMost: on(20, 40), unit: "″" });
  const [off, scatter]: [number[], number[]] = [[], []];
  for (const end = Date.now() + take(30, 300) * 1000; Date.now() < end; await sleep(5)) {
    const { track } = await session(request);
    expect(track?.state, "holding it").toBe("tracking");
    off.push(track!.readout?.distance_arcsec ?? 0);
    scatter.push(track!.readout?.scatter_arcsec ?? 0);
  }
  measure(info, "off, mostly", median(off), { atMost: on(10, 15), unit: "″" });
  measure(info, "off, at worst", Math.max(...off), { atMost: on(20, 40), unit: "″" });
  measure(info, "it swings by", median(scatter), { atMost: on(10, 20), unit: "″" });
});

for (const [who, begin] of [
  [
    "it is on its way to a target",
    async (request) => {
      await send(request, await far(request));
    },
  ],
  [
    "the chat turns one of its axes",
    async (request) => {
      await order(request, "move_axis", { axis: "azimuth", deg_per_s: 1, duration_s: 20 });
    },
  ],
  [
    "it follows a target",
    async (request) => {
      await go(request, (await sights(request))[0]);
      await follow(request);
    },
  ],
] satisfies [string, (request: APIRequestContext) => Promise<void>][])
  test(`Stop on the page while ${who}: it stands still at once, and stays so`, async ({ page, request }, info) => {
    await open(page);
    await begin(request);
    const following = (await session(request)).track?.wanted === true;
    if (!following) await expect.poll(() => moving(request), { timeout: 30_000, intervals: [100] }).toBe(true);
    // While it moves there is a button for it at the edge. Otherwise it is behind the dots.
    if (following) await tap(page, "More");
    const stop = button(page, /^Stop the telescope/);
    await expect(stop).toBeVisible({ timeout: 15_000 });
    await sleep(1.5);
    const since = Date.now();
    await stop.tap();
    const still = async () => !(await moving(request)) && (await session(request)).track?.wanted !== true;
    await expect.poll(still, { timeout: 15_000, intervals: [100] }).toBe(true);
    measure(info, "it stands still after", seconds(since), { atMost: 4, unit: "s" });
    const at = await axes(request);
    await sleep(take(4, 10));
    const then = await axes(request);
    expect(await still()).toBe(true);
    const moved = 3600 * Math.hypot(then[0] - at[0], then[1] - at[1]);
    measure(info, "it has moved since by", moved, { atMost: 1, unit: "″" });
    await expect(title(page)).not.toHaveText(/^Moving/);
  });

test("an arrow moves it one step", async ({ request }, info) => {
  // It takes no step till it has found out how much play its gears have, and the mount's own counts never show it any.
  test.skip((await session(request)).mount_sky != null, "the sky is drawn from the mount's counts");
  const [sight] = await sights(request);
  await go(request, sight);
  await follow(request);
  await settled(request);
  const before = await where(request);
  // When it has just begun to follow, it first finds out how much play its gears have, and takes no step till then.
  await expect(async () => {
    await tell(request, "post", "/api/mount/nudge", { direction: "up", step: "coarse", view: "mount" });
  }).toPass({ timeout: 90_000, intervals: [1000] });
  await sleep(take(10, 25));
  // Four minutes of arc.
  const step = apart(before, await where(request));
  measure(info, "a bigger step is", step, { atLeast: 240 - on(15, 40), atMost: 240 + on(15, 40), unit: "″" });
});

test("it is refused to go below the horizon, from the chat and from the page, and doesn't move", async ({
  request,
}, info) => {
  // Never up where people live who read this, or never down: one of the two is refused.
  const { site } = await session(request);
  await tell(request, "put", "/api/session", { target: site!.lat_deg > 0 ? "NGC 104" : "M81" });
  const from = await axes(request);
  const chatted = await chat(request, "goto_target", { anyway: true });
  expect(chatted.isError, chatted.text).toBe(true);
  expect(chatted.text).toMatch(/horizon|altitude|low|limit/i);
  const page = await request.post("/api/goto");
  expect(page.ok()).toBe(false);
  expect(await page.text()).toMatch(/horizon|altitude|low|limit/i);
  await sleep(2);
  expect(await moving(request)).toBe(false);
  const to = await axes(request);
  measure(info, "it has moved by", 3600 * Math.hypot(to[0] - from[0], to[1] - from[1]), { atMost: 1, unit: "″" });
});
