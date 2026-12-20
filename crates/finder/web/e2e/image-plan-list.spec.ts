// US1-S11: the plan's list on the simulate console, answered PLAN_READY, by day and in night's
// red alone. 063's pixel scanner is the oracle; no geometric or pixel tolerance is added.
import { expect, test } from "@playwright/test";
import { answerPlan, enableNight, offRed, PLAN_READY, setInBrowser } from "./plan";

test("US1-S11: the open list has more than 10,000 pixels off night red by day and none at night", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await answerPlan(page, PLAN_READY);
  await setInBrowser(page, request);
  await page.getByRole("button", { name: "Imaging plan", exact: true }).click();
  const region = page.getByRole("region", { name: "Imaging plan", exact: true });
  await expect(region.getByRole("table", { name: "Targets", exact: true })).toBeVisible();
  await expect(region.getByRole("button", { name: "Remove M45", exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true }))).toBeGreaterThan(10_000);
  await enableNight(page);
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
});
