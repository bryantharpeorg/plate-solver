// A whole evening with nothing but taps, on a telescope that nobody has used before: what is in the focuser and where it
// stands, the focus, a target, its photograph, and the next one. And an evening that the chat and two hands share.
import type { APIRequestContext, Page } from "@playwright/test";
import { rmSync } from "node:fs";
import { open, press, tap, title } from "../e2e/screen";
import { carry } from "../e2e/telescope";
import { order } from "./chat";
import { Simulated } from "./console";
import { expect, measure, TELESCOPE, test as base } from "./measure";
import { camera, endAndSave, plan, ready, session, tell } from "./night";

const test = base.extend<{ it: Simulated }>({
  it: async ({}, use, info) => {
    const it = await Simulated.start("evening");
    await use(it);
    await it.off();
    if (info.status === info.expectedStatus) rmSync(it.folder, { recursive: true });
  },
  baseURL: async ({ it }, use) => use(it.url),
});
test.skip(TELESCOPE != null, "an evening like this is for the hands of somebody at the telescope");

const run = async (request: APIRequestContext) => (await camera(request)).run;

/** Till some of its photos are stacked, and then it is ended and saved by hand. */
async function someOf(page: Page, request: APIRequestContext, id: string) {
  await expect(title(page)).toHaveText(/ left$/, { timeout: 150_000 });
  await expect.poll(async () => (await run(request))?.subs.stacked, { timeout: 60_000 }).toBeGreaterThan(4);
  await endAndSave(page);
  await expect(title(page)).toHaveText(new RegExp(`^\\d+ photos of ${id}$`), { timeout: 60_000 });
  await expect.poll(async () => (await run(request))?.ended, { timeout: 60_000 }).toMatchObject({ saved: true });
}

test("with nothing but taps, from the first question to the second photograph", async ({ page, request }, info) => {
  test.setTimeout(600_000);
  const turn = (focus_error: number) => tell(request, "post", "/api/sim/focus", { focus_error });
  await open(page);
  await tap(page, /^A camera/);
  await page.getByLabel("Latitude").fill("40");
  await page.getByLabel("Longitude").fill("75 W");
  const since = Date.now();
  await press(page, "Save this place");
  await expect(title(page)).toHaveText("Everything's up", { timeout: 60_000 });
  measure(info, "everything is up after", (Date.now() - since) / 1000, { atMost: 30, unit: "s" });

  await turn(6);
  // Somebody points it at a bright star, and turns the focuser.
  await carry(request, { alt_deg: 38, az_deg: 155 }, { eyepiece_on_star: true });
  await press(page, "Focus the camera");
  const wide = async () => parseFloat((await page.getByLabel(/pixels wide$/).getAttribute("aria-label")) ?? "");
  await expect.poll(wide, { timeout: 60_000 }).toBeGreaterThan(9);
  const readings = async () => (await camera(request)).focus?.aid?.readings ?? 0;
  for (const to of [3, 0, -6, 0]) {
    await turn(to);
    const enough = (await readings()) + 8;
    await expect.poll(readings, { timeout: 60_000 }).toBeGreaterThan(enough);
  }
  await expect(title(page)).toHaveText("In focus", { timeout: 30_000 });
  await press(page, "Done");

  await press(page, "Choose a target");
  await tap(page, /^Orion Nebula/);
  await press(page, "Choose M42");
  await press(page, /^Photograph/);
  await someOf(page, request, "M42");
  await tap(page, "Next target");
  await tap(page, /^M78/);
  await press(page, "Choose M78");
  await press(page, /^Photograph/);
  await someOf(page, request, "M78");

  const { runs } = (await (await request.get("/api/imaging/runs")).json()) as { runs: { target?: string }[] };
  expect(runs.map((it) => it.target)).toEqual(expect.arrayContaining(["M42", "M78"]));
  expect((await session(request)).track?.state, "still on the last one").toBe("tracking");
});

test("the list that the chat makes is on the open page, and what is changed on the page is what the chat reads", async ({
  page,
  request,
}) => {
  await ready(request);
  await open(page, "/#night");
  const items = ["M42", "M78"].map((target) => ({ target, subs: 3, keep_subs: false }));
  await order(request, "set_imaging_plan", { items });
  await expect(page.locator("body")).toContainText("M78", { timeout: 20_000 });
  await order(request, "set_imaging_plan", { items: items.slice(0, 1) });
  await expect(page.locator("body")).not.toContainText("M78", { timeout: 20_000 });
  expect((await plan(request))?.items.map((it) => it.target)).toEqual(["M42"]);
});
