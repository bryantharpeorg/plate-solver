// US10-S4–S5. Oracles: FR-021's right column (zero overlap), viewport bounds,
// the V_STACKING fixture and 063's red-only scanner (zero off-red pixels).
import { expect, test } from "@playwright/test";
import { V_STACKING, answerImaging, enableNight, fits, offRed, setInBrowser } from "./image";

test("US10-S4: the imaging frame sits beside the run at laptop widths", async ({ page, request }) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
  ]) {
    await test.step(`${viewport.width} × ${viewport.height}`, async () => {
      await page.setViewportSize(viewport);
      await setInBrowser(page, request);
      await expect(page.getByRole("button", { name: "Camera & settings", exact: true })).toHaveAccessibleDescription(
        /^simulated imaging camera/,
      );
      const run = (await page.getByRole("region", { name: "Imaging run", exact: true }).boundingBox())!;
      const frame = (await page.getByRole("region", { name: "Imaging frame", exact: true }).boundingBox())!;
      expect(frame.x).toBeGreaterThanOrEqual(run.x + run.width);
      expect(frame.y).toBeLessThan(viewport.height);
      await fits(page);
    });
  }
});

test("US10-S5: the wide stack sits beside and no lower than the run, red at night", async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await answerImaging(page, V_STACKING);
  await setInBrowser(page, request);
  const figure = page.getByRole("figure", { name: "Stack picture", exact: true });
  await expect(figure).toBeVisible();
  const image = figure.getByRole("img", { name: "Stack of 648 subs", exact: true });
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1236);
  await enableNight(page);
  const night = await page.screenshot({ fullPage: true, animations: "disabled" });
  const run = (await page.getByRole("region", { name: "Imaging run", exact: true }).boundingBox())!;
  const picture = (await figure.boundingBox())!;
  expect(picture.x).toBeGreaterThanOrEqual(run.x + run.width);
  expect(picture.y).toBeLessThanOrEqual(run.y);
  await fits(page);
  expect(await offRed(page, night)).toBe(0);
});
