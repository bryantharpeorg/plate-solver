// 095 US5-S7: a running mosaic's progress on the simulate console at 390 by 844, by day and in
// night's red alone. The answered view of test/mosaicViews.ts and 063's pixel scanner are the
// oracles; no pixel or geometric tolerance is added.
import { expect, test } from "@playwright/test";
import { PLAN_MOSAIC_RUNNING } from "../src/test/mosaicViews";
import { answerImaging, answerPlan, enableNight, fits, offRed, setInBrowser, V_PLAN_STACKING } from "./plan";

test("US5-S7: a running mosaic's map fits a 390px phone, with none off night red at night", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await answerPlan(page, PLAN_MOSAIC_RUNNING);
  await answerImaging(page, V_PLAN_STACKING);
  await setInBrowser(page, request);
  const panels = page.getByRole("list", { name: "Panels of M42", exact: true }).getByRole("listitem");
  await expect(panels).toHaveCount(9);
  await expect(panels.last()).toHaveText("9: imaging now, 12 of 20 min");
  // Every cell is large enough to read, and its words stay inside it.
  for (const cell of await panels.all()) {
    const box = (await cell.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(await cell.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
  await fits(page);
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true }))).toBeGreaterThan(10_000);

  await enableNight(page);
  await expect(panels).toHaveCount(9);
  for (const cell of await panels.all()) {
    expect(await cell.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
  await fits(page);
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
});
