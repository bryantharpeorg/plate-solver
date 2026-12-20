// US3-S13: the running and the ended plan on the simulate console at 390 by 844, by day and in night's
// red alone. The fixtures and 063's pixel scanner are the oracles; no pixel or geometric tolerance is added.
import { expect, test } from "@playwright/test";
import { PLAN_CAP, V_PLAN_ENDED } from "../src/test/planRunViews";
import {
  answerImaging,
  answerPlan,
  enableNight,
  fits,
  offRed,
  PLAN_RUNNING,
  setInBrowser,
  V_PLAN_STACKING,
} from "./plan";

test("US3-S13: the plan following a run and its ending fit a 390px phone, with none off night red at night", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await answerPlan(page, PLAN_RUNNING);
  await answerImaging(page, V_PLAN_STACKING);
  await setInBrowser(page, request);
  await expect(page.getByRole("button", { name: "Stop imaging plan", exact: true })).toBeVisible();
  await fits(page);
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true }))).toBeGreaterThan(10_000);

  await enableNight(page);
  await fits(page);
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);

  await answerPlan(page, PLAN_CAP);
  await answerImaging(page, V_PLAN_ENDED);
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: "Cap the tube before sunrise." }).first()).toBeVisible();
  await enableNight(page);
  await fits(page);
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
});
