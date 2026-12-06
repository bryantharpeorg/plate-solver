// US10-S4–S5: FR-021 places the frame and stack beside the run from 64rem.
// Box comparisons and 063's night pixel scanner allow no overlap or off-red pixel.
import { expect, test } from "@playwright/test";
import { answerImaging, enableNight, fits, offRed, setInBrowser, V_STACKING } from "./image";

test("US10-S4: the ready frame is beside the run and starts on screen at both laptop sizes", async ({
  page,
  request,
}) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
  ]) {
    await test.step(`${viewport.width} × ${viewport.height}`, async () => {
      await page.setViewportSize(viewport);
      await setInBrowser(page, request);
      const frame = (await page.getByRole("region", { name: "Imaging frame", exact: true }).boundingBox())!;
      const run = (await page.getByRole("region", { name: "Imaging run", exact: true }).boundingBox())!;
      expect(frame.x, JSON.stringify({ frame, run })).toBeGreaterThanOrEqual(run.x + run.width);
      expect(frame.y).toBeLessThan(viewport.height);
      await fits(page);
    });
  }
});

test("US10-S5: the stack picture is beside the run, at least as high, and red at night", async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await answerImaging(page, V_STACKING);
  await setInBrowser(page, request);
  const figure = page.getByRole("figure", { name: "Stack picture", exact: true });
  await expect(figure).toBeVisible();
  await figure.getByRole("img").evaluate((img: HTMLImageElement) => img.decode());
  await enableNight(page);
  const picture = (await figure.boundingBox())!;
  const run = (await page.getByRole("region", { name: "Imaging run", exact: true }).boundingBox())!;
  expect(picture.x, JSON.stringify({ picture, run })).toBeGreaterThanOrEqual(run.x + run.width);
  expect(picture.y).toBeLessThanOrEqual(run.y);
  await fits(page);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
});
