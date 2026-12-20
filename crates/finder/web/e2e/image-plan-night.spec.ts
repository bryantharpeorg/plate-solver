// US2-S10: the night ahead on the simulate console, answered PLAN_FULL, at 390 by 844, by day and
// in night's red alone. 063's pixel scanner is the oracle; no geometric or pixel tolerance is added.
import { expect, test } from "@playwright/test";
import { PLAN_FULL } from "../src/test/planNightViews";
import { answerPlan, enableNight, fits, offRed, setInBrowser } from "./plan";

test("US2-S10: the night ahead fits a phone, has more than 10,000 pixels off night red by day and none at night", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await answerPlan(page, PLAN_FULL);
  await setInBrowser(page, request);
  await page.getByRole("button", { name: "Imaging plan", exact: true }).click();
  const region = page.getByRole("region", { name: "Imaging plan", exact: true });
  await expect(region.getByRole("list", { name: "The night ahead", exact: true })).toBeVisible();
  await expect(region.getByRole("button", { name: "Start imaging plan", exact: true })).toBeVisible();
  await fits(page);
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true }))).toBeGreaterThan(10_000);
  await enableNight(page);
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
});
