// A short night under the stars, as somebody with a phone has it: with the simulated telescope on any day, and with the
// real one once it is dark, it sees the sky and its camera is focused. Everything is done by the page, or in the chat with
// the page open, and what the telescope did then is measured.
import { open, press, tap, title } from "../e2e/screen";
import { order } from "./chat";
import { expect, measure, TELESCOPE } from "./measure";
import {
  allowed,
  camera,
  isFor,
  listing,
  mayList,
  miss,
  on,
  take,
  plan,
  ready,
  session,
  settled,
  sights,
  tell,
  test,
} from "./night";

test.skip(!allowed("MAY_MOVE"), "the telescope moves: MAY_MOVE=yes allows it, with somebody beside it");
// `alone` is named, so that it isn't done when the telescope wasn't free: it would end what it is at.
test.beforeEach(({ alone: _, request }) => ready(request));

const seconds = (since: number) => (Date.now() - since) / 1000;
const median = (all: number[]) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)]!;
const sleep = (s: number) => new Promise((soon) => setTimeout(soon, s * 1000));

test("the camera is focused, by its own check", async ({ request }, info) => {
  const data = await order<{ aid?: { verdict?: string } }>(request, "set_focus_aid", { on: true, check: true });
  const { focus } = await camera(request);
  info.annotations.push({ type: "note", description: `the check says ${focus?.aid?.verdict ?? data.aid?.verdict}` });
  expect(["good", "slightly_soft"]).toContain(focus?.aid?.verdict);
  const { value } = focus!.aid!.median ?? { value: NaN };
  measure(info, "how wide the stars are", value, { atMost: 8, unit: focus!.unit });
});

for (const which of [0, 1] as const)
  test(`it goes to the ${which === 0 ? "first" : "second"} target from the page, brings it into the middle, and holds it there`, async ({
    page,
    request,
  }, info) => {
    test.setTimeout(900_000);
    const sight = (await sights(request))[which];
    await open(page, `/#choose/${sight.id}`);
    const since = Date.now();
    await tap(page, "Go there first");
    // It keeps the last one's, till this one has begun.
    await expect.poll(async () => isFor(sight, await session(request)), { timeout: 15_000 }).toBe(true);
    await expect
      .poll(async () => (await session(request)).goto?.state, { timeout: 180_000 })
      .toMatch(/^(done|failed|halted)$/);
    const { goto } = await session(request);
    expect(goto, `the way to ${sight.id}`).toMatchObject({ state: "done" });
    measure(info, "there after", seconds(since), { atMost: on(60, 150), unit: "s" });
    measure(info, "off, by the finder", goto!.error_arcsec!, { atMost: 60, unit: "″" });
    await expect(title(page)).toHaveText(`On ${sight.id}`, { timeout: 240_000 });
    await expect(page.locator(".say")).toContainText("Drag the picture to frame it.", { timeout: 60_000 });
    measure(info, "in the middle after", seconds(since), { atMost: on(150, 300), unit: "s" });
    measure(info, "it has come to rest there after", await settled(request), { atMost: on(150, 180), unit: "s" });
    // Where that is, by the console's own catalogue: the list of these checks is only good enough to choose from.
    const { target } = await session(request);
    const there = { ra: target!.ra_deg, dec: target!.dec_deg };
    measure(info, "off, by the camera", await miss(request, there), { atMost: on(30, 180), unit: "″" });

    const [off, scatter]: [number[], number[]] = [[], []];
    for (const end = Date.now() + take(15, 180) * 1000; Date.now() < end; await sleep(5)) {
      const { track } = await session(request);
      expect(track?.state, "holding it").toBe("tracking");
      off.push(track!.readout?.distance_arcsec ?? 0);
      scatter.push(track!.readout?.scatter_arcsec ?? 0);
    }
    measure(info, "held within, mostly", median(off), { atMost: on(10, 15), unit: "″" });
    measure(info, "held within, at worst", Math.max(...off), { atMost: on(20, 40), unit: "″" });
    measure(info, "it swings by", median(scatter), { atMost: on(10, 20), unit: "″" });
  });

test("a photograph that the chat begins: the page follows it, and has its picture", async ({ page, request }, info) => {
  test.setTimeout(900_000);
  const [sight] = await sights(request);
  const before = (await camera(request)).settings!;
  await open(page);
  await tell(request, "put", "/api/session", { target: sight.id });
  const subs = take(4, 12);
  await order(request, "start_imaging_run", { subs, keep_subs: false, anyway: true });
  const since = Date.now();
  const run = async () => (await camera(request)).run;
  await expect.poll(async () => (await run())?.state, { timeout: 420_000 }).toMatch(/^(stacking|ended)$/);
  measure(info, "the first photo counts after", seconds(since), { atMost: on(150, 300), unit: "s" });
  await expect(title(page)).toHaveText(/ left$/, { timeout: 60_000 });
  await expect.poll(async () => (await run())?.state, { timeout: 420_000 }).toBe("ended");
  const { ended, subs: got, centring } = (await run())!;
  expect(ended).toMatchObject({ reason: "count_limit", saved: true });
  const dropped = Object.values(got.dropped).reduce((all, n) => all + n, 0);
  measure(info, "photos kept", (100 * got.stacked) / (got.stacked + dropped), { atLeast: on(100, 80), unit: "%" });
  if (centring != null)
    measure(info, "off when it began", centring.offset_arcsec, { atMost: centring.tolerance_arcsec, unit: "″" });
  await expect(title(page)).toHaveText(`${sight.id} is done`, { timeout: 60_000 });
  await expect
    .poll(() =>
      page
        .locator(".window img")
        .last()
        .evaluate((it: HTMLImageElement) => it.naturalWidth),
    ) // prettier-ignore
    .toBeGreaterThan(0);
  expect((await camera(request)).settings, "the camera's settings").toEqual(before);
});

test("a list of two: from one to the next by itself, and both pictures are there", async ({ page, request }, info) => {
  test.setTimeout(1_800_000);
  test.skip(!mayList(), "there is a list with photographs of its own, which stays as it is");
  const rest = allowed("MAY_REST");
  const both = await sights(request);
  const subs = take(2, 6);
  // So that there is something to switch off at the end. The real one's is as somebody wants it tonight.
  if (TELESCOPE == null) await tell(request, "put", "/api/imaging/settings", { cooler_on: true, set_temp_c: -5 });
  listing(both.map(({ id }) => id));
  await order(request, "set_imaging_plan", {
    items: both.map(({ id }) => ({ target: id, subs, keep_subs: false })),
  });
  await tell(request, "put", "/api/imaging/plan/rest_at_end", { rest_at_end: rest });
  await open(page, "/#night");
  const since = Date.now();
  await press(page, "Start the night");
  await expect.poll(async () => (await plan(request))?.state, { timeout: 1_500_000, intervals: [1000] }).toBe("ended");
  measure(info, "both after", seconds(since) / 60, { atMost: on(5, 25), unit: "min" });
  const { ended, items, rest: place } = (await plan(request))!;
  expect(ended).toMatchObject({ reason: "done", rested: rest });
  expect(items.map((it) => [it.target, it.stacked_subs, it.saved_runs?.length])).toEqual(
    both.map(({ id }) => [id, subs, 1]),
  );
  await expect(title(page)).toHaveText("The night is done", { timeout: 30_000 });
  const { runs } = (await (await request.get("/api/imaging/runs")).json()) as {
    runs: { target?: string; picture?: string }[];
  };
  for (const { id } of both) {
    const picture = runs.find((it) => it.target === id)?.picture;
    expect(picture, `the picture of ${id}`).toBeDefined();
    expect((await request.get(picture!)).status()).toBe(200);
  }
  const { settings } = await camera(request);
  expect(settings!.cooler_on, "the cooler").toBe(false);
  if (!rest) return;
  const { counted } = (await session(request)).mount!;
  const turn = ((((counted!.az_deg - place.az_deg) % 360) + 540) % 360) - 180;
  measure(info, "put away, off by", Math.hypot(counted!.alt_deg - place.alt_deg, turn), { atMost: 3, unit: "°" });
});
