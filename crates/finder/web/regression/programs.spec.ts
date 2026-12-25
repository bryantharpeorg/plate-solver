// The console and the scope node as two programs, and a mount's board on a serial device: what the mount does when one of
// them is gone, and that all is well again by itself. The mount is asked itself where it stands.
import type { APIRequestContext } from "@playwright/test";
import { rmSync } from "node:fs";
import { open, title } from "../e2e/screen";
import { Bench } from "./bench";
import { expect, measure, TELESCOPE, test as base } from "./measure";
import { session, tell } from "./night";

const test = base.extend<{ it: Bench }>({
  it: async ({}, use, info) => {
    const it = await Bench.start("bench");
    await use(it);
    await it.off();
    if (info.status === info.expectedStatus) rmSync(it.folder, { recursive: true });
    else info.annotations.push({ type: "note", description: `what they said: ${it.folder}` });
  },
  baseURL: async ({ it }, use) => use(it.url),
});
test.skip(TELESCOPE != null, "only the bench takes that");
test.beforeEach(async ({ request, it }) => {
  test.setTimeout(240_000);
  await expect
    .poll(async () => (await session(request)).pointing != null, { message: "it finds itself", timeout: 60_000 })
    .toBe(true);
  expect(await it.mount.axes()).toHaveLength(2);
});

const sleep = (s: number) => new Promise((soon) => setTimeout(soon, s * 1000));
const seconds = (since: number) => (Date.now() - since) / 1000;
const apart = ([a, b]: number[], [c, d]: number[]) => Math.hypot(a! - c!, b! - d!);

/** Off to a target a long way from here, and under way. */
async function under(request: APIRequestContext, it: Bench) {
  await tell(request, "put", "/api/session", { target: "M31" });
  const from = await it.mount.axes();
  await tell(request, "post", "/api/goto");
  await expect
    .poll(async () => apart(from, await it.mount.axes()), { timeout: 30_000, intervals: [100] })
    .toBeGreaterThan(3);
}
/** How long it takes from now till the mount stands still, and how far it has turned since. */
async function standstill(it: Bench) {
  const [since, from] = [Date.now(), await it.mount.axes()];
  let last = from;
  let still = Date.now();
  while (Date.now() - still < 2000) {
    if (seconds(since) > 60) return { after: Infinity, by: Infinity };
    await sleep(0.05);
    const now = await it.mount.axes();
    if (apart(now, last) > 0.001) [last, still] = [now, Date.now()];
  }
  return { after: (still - since) / 1000, by: apart(from, last) };
}

test("the two find each other, and it goes to a target and holds it", async ({ request, it }, info) => {
  await under(request, it);
  await expect.poll(async () => (await session(request)).goto?.state, { timeout: 120_000 }).toBe("done");
  measure(info, "off, by the finder", (await session(request)).goto!.error_arcsec!, { atMost: 60, unit: "″" });
  await tell(request, "post", "/api/track", { on: true });
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 60_000 }).toBe("tracking");
  await sleep(10);
  expect((await session(request)).track?.state).toBe("tracking");
});

test("the console is killed while the mount turns: it stops by itself", async ({ request, it }, info) => {
  await under(request, it);
  await it.finder.off("SIGKILL");
  const { after, by } = await standstill(it);
  measure(info, "it stands still after", after, { atMost: 4, unit: "s" });
  measure(info, "it has turned since by", by, { atMost: 12, unit: "°" });
  it.finder.on();
  await expect(async () => expect((await request.get("/api/health")).ok()).toBe(true)).toPass({ timeout: 60_000 });
  const at = await it.mount.axes();
  await sleep(5);
  measure(info, "it moves by itself once the console is back by", apart(at, await it.mount.axes()), {
    atMost: 0.001,
    unit: "°",
  });
});

test("the scope node is killed while the mount turns: once it is back the mount stops", async ({
  page,
  request,
  it,
}, info) => {
  await open(page);
  await under(request, it);
  await it.node.off("SIGKILL");
  // On the telescope it is started again after a second.
  await sleep(1);
  it.node.on();
  const { after, by } = await standstill(it);
  measure(info, "it stands still after", after, { atMost: 6, unit: "s" });
  measure(info, "it has turned since by", by, { atMost: 20, unit: "°" });
  await expect.poll(async () => (await session(request)).node?.connected, { timeout: 30_000 }).toBe(true);
  await expect.poll(async () => (await session(request)).mount?.connected, { timeout: 30_000 }).toBe(true);
  await expect(title(page)).not.toHaveText(/Can't|doesn't/, { timeout: 30_000 });
});

test("the scope node is told to end while the mount turns: it stops the mount first", async ({ request, it }, info) => {
  await under(request, it);
  const since = Date.now();
  await it.node.off("SIGTERM");
  measure(info, "it has ended after", seconds(since), { atMost: 9, unit: "s" });
  // It was told to stop, and slows down from full speed.
  const { after, by } = await standstill(it);
  measure(info, "then the mount stands still after", after, { atMost: 2, unit: "s" });
  measure(info, "it has turned since by", by, { atMost: 2.5, unit: "°" });
});

/** On its way there, there, and following it. */
async function followed(request: APIRequestContext, it: Bench) {
  await under(request, it);
  await expect.poll(async () => (await session(request)).goto?.state, { timeout: 120_000 }).toBe("done");
  await tell(request, "post", "/api/track", { on: true });
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 60_000 }).toBe("tracking");
  await sleep(8);
}

for (const long of [3, 8])
  test(`the cable is out of the mount for ${long} s while it follows a target: it goes on following`, async ({
    request,
    it,
  }, info) => {
    await followed(request, it);
    await it.mount.tell("loosen");
    const [out, noticed] = [Date.now(), new Set<string>()];
    while (seconds(out) < long) {
      const { track, mount } = await session(request);
      if (mount?.connected === false) noticed.add("no mount");
      if (track?.state !== "tracking") noticed.add(`${track?.state}`);
      await sleep(0.1);
    }
    info.annotations.push({ type: "note", description: `meanwhile it said: ${[...noticed].join(", ") || "nothing"}` });
    if (long > 5) expect([...noticed], "what it said meanwhile").toContain("no mount");
    await it.mount.tell("plug");
    const since = Date.now();
    await sleep(2);
    const following = async () => (await session(request)).track?.state;
    await expect.poll(following, { timeout: 60_000 }).toBe("tracking");
    measure(info, "it follows again after", seconds(since), { atMost: 40, unit: "s" });
    const from = await it.mount.axes();
    await sleep(15);
    const { track } = await session(request);
    expect(track, "a while later").toMatchObject({ state: "tracking", wanted: true });
    // The sky turns by a quarter of a degree a minute, and the mount with it.
    measure(info, "the mount has turned since by", apart(from, await it.mount.axes()), { atLeast: 0.02, atMost: 0.3, unit: "°" }); // prettier-ignore
  });

// The scope node can't know what became of the mount meanwhile. It takes the mount for one that was switched off, so that
// its counts are not trusted till the stars were seen again, and nothing drives it till then.
test("the cable is out of the computer for 3 s while it follows a target: it stops, and says so", async ({
  page,
  request,
  it,
}, info) => {
  await tell(request, "put", "/api/setup/kind", { kind: "visual", stop: true });
  await followed(request, it);
  await open(page);
  await it.mount.tell("unplug");
  await sleep(3);
  await it.mount.tell("plug");
  const since = Date.now();
  await expect.poll(async () => (await session(request)).mount?.connected, { timeout: 30_000 }).toBe(true);
  measure(info, "the mount is back after", seconds(since), { atMost: 15, unit: "s" });
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 30_000 }).toBe("off");
  // Which of the two it says depends on how soon the mount has been found again.
  const words = page.getByText(/The mount (lost power and came back|stopped answering)\./).first();
  await expect(words).toBeVisible({ timeout: 30_000 });
  const { after, by } = await standstill(it);
  measure(info, "it stands still after", after, { atMost: 4, unit: "s" });
  measure(info, "it has turned since by", by, { atMost: 0.1, unit: "°" });
});

// The drawn stars stop for good when the mount has been off, as its counts say nothing of where it stands then. So what comes
// after they are seen again is checked with the simulated telescope.
test("the mount loses its 12 V: it is sent nowhere, neither without them nor after, as no star was seen since", async ({
  page,
  request,
  it,
}) => {
  await tell(request, "put", "/api/setup/kind", { kind: "visual", stop: true });
  await followed(request, it);
  await open(page);
  await it.mount.tell("off");
  await expect.poll(async () => (await session(request)).mount?.connected, { timeout: 30_000 }).toBe(false);
  expect((await request.post("/api/goto")).ok(), "sent off without a mount").toBe(false);
  await it.mount.tell("on");
  await expect.poll(async () => (await session(request)).mount?.connected, { timeout: 60_000 }).toBe(true);
  await expect(page.getByText("The mount lost power and came back.").first()).toBeVisible({ timeout: 30_000 });
  const from = await it.mount.axes();
  const refused = await request.post("/api/goto");
  expect(refused.ok(), "sent off with counts that are worth nothing").toBe(false);
  expect(await refused.text()).toMatch(/sync/);
  await sleep(2);
  expect(await it.mount.axes(), "where it stands").toEqual(from);
});
