// US10-S1–S3: the spec's first-screen controls, answered run views and red-only
// night edition at the two phone sizes. No geometric or pixel tolerance is added.
import { expect, test } from "@playwright/test";
import {
  aboveBar,
  answerImaging,
  enableNight,
  fits,
  offRed,
  setInBrowser,
  V_CENTRING,
  V_PAUSED,
  V_STACKING,
  V_ENDED,
} from "./image";

const phones = [
  { width: 390, height: 844 },
  { width: 412, height: 915 },
];

test("US10-S1: ready holds the heading, target and start above the page bar on both phones", async ({
  page,
  request,
}) => {
  for (const viewport of phones) {
    await test.step(`${viewport.width} × ${viewport.height}`, async () => {
      await page.setViewportSize(viewport);
      await setInBrowser(page, request);
      await aboveBar(page, page.getByRole("heading", { name: "Imaging", level: 1, exact: true }));
      await aboveBar(page, page.getByRole("heading", { name: "M42 · Great Orion Nebula", level: 2, exact: true }));
      await aboveBar(page, page.getByRole("button", { name: "Start imaging run", exact: true }));
      await fits(page);
    });
  }
});

test("US10-S2: each run stage holds its actions or picture and count on both phones", async ({ page, request }) => {
  for (const viewport of phones) {
    await page.setViewportSize(viewport);
    for (const [index, view] of [V_CENTRING, V_PAUSED, V_STACKING, V_ENDED].entries()) {
      await test.step(`${viewport.width} × ${viewport.height}: ${view.run!.state}`, async () => {
        await answerImaging(page, view);
        if (index === 0) await setInBrowser(page, request);
        else await page.reload();
        const run = page.getByRole("region", { name: "Imaging run", exact: true });
        if (view === V_CENTRING) {
          const stages = run.getByRole("list", { name: "Run stages", exact: true });
          await expect(stages).toBeVisible();
          await page.evaluate(() => document.fonts.ready);
          await aboveBar(page, stages);
          await aboveBar(page, run.getByRole("button", { name: "Stop imaging run", exact: true }));
        } else if (view === V_PAUSED) {
          const check = run.getByRole("button", { name: "Check focus again", exact: true });
          await expect(check).toBeVisible();
          await page.evaluate(() => document.fonts.ready);
          await aboveBar(page, check);
          await aboveBar(page, run.getByRole("button", { name: "Go anyway", exact: true }));
        } else if (view === V_STACKING) {
          const picture = page.getByRole("figure", { name: "Stack picture", exact: true }).getByRole("img");
          await expect(picture).toBeVisible();
          await picture.evaluate((img: HTMLImageElement) => img.decode());
          await page.evaluate(() => document.fonts.ready);
          await aboveBar(page, picture);
          await aboveBar(page, run.getByText("648 stacked · 12 dropped (not solved 8, soft 4)", { exact: true }));
        } else {
          const save = run.getByRole("link", { name: "Save picture", exact: true });
          await expect(save).toBeVisible();
          await page.evaluate(() => document.fonts.ready);
          await aboveBar(page, save);
        }
        await fits(page);
      });
    }
  }
});

test("US10-S3: the stacking page is red at night except while its picture is held", async ({ page, request }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await answerImaging(page, V_STACKING);
  await setInBrowser(page, request);
  const figure = page.getByRole("figure", { name: "Stack picture", exact: true });
  await expect(figure).toBeVisible();
  await figure.getByRole("img").evaluate((img: HTMLImageElement) => img.decode());
  expect(await offRed(page, await page.screenshot({ fullPage: true }))).toBeGreaterThan(10_000);
  await enableNight(page);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);

  const hold = figure.getByRole("button", { name: "Hold to see colour", exact: true });
  await hold.scrollIntoViewIfNeeded();
  const box = (await hold.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(hold).toHaveAttribute("aria-pressed", "true");
  expect(await offRed(page, await figure.screenshot())).toBeGreaterThan(0);
  await page.mouse.up();
  await expect(hold).toHaveAttribute("aria-pressed", "false");
  expect(await offRed(page, await figure.screenshot())).toBe(0);
  expect(await offRed(page, await page.screenshot({ fullPage: true }))).toBe(0);
});
