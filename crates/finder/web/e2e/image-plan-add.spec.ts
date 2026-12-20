// US4-S9 and US4-S10: the Add form on the simulate console, by phone and by day and in night's
// red alone. The console's own answers and 063's pixel scanner are the oracles; no geometric or
// pixel tolerance is added.
import { expect, test } from "@playwright/test";
import { answerPlan, enableNight, fits, offRed, PLAN_READY, setInBrowser } from "./plan";

test("US4-S9: a target is added, a refusal is told and the last target is removed at 390 by 844", async ({
  page,
  request,
}) => {
  // A plan left by an earlier run would make the page's first row hold targets.
  expect((await request.put("/api/imaging/plan", { data: { items: [] } })).ok()).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await setInBrowser(page, request);
  await page.getByRole("button", { name: "Imaging plan", exact: true }).click();
  const region = page.getByRole("region", { name: "Imaging plan", exact: true });
  const target = region.getByRole("textbox", { name: "Target", exact: true });
  const add = region.getByRole("button", { name: "Add target", exact: true });
  await target.fill("M42");
  await region.getByRole("spinbutton", { name: "Minutes", exact: true }).fill("60");
  await add.click();

  const rows = region.getByRole("table", { name: "Targets", exact: true }).locator("tbody tr");
  await expect(rows).toHaveCount(1);
  const cells = rows.first().getByRole("cell");
  await expect(cells.nth(0)).toHaveText("M42");
  await expect(cells.nth(1)).toHaveText("1 h");
  await expect(cells.nth(2)).toHaveText("every sub");
  const plan = await (await request.get("/api/imaging/plan")).json();
  expect(plan.items[0]).toMatchObject({ target: "M42", duration_s: 3600 });

  await expect(target).toHaveValue("");
  await target.fill("M999");
  await add.click();
  await expect(region.getByRole("alert")).toHaveText('unknown target "M999"');
  await fits(page);

  await region.getByRole("button", { name: "Remove M42", exact: true }).click();
  await expect(region.getByRole("table", { name: "Targets", exact: true })).toHaveCount(0);
  expect(await (await request.get("/api/imaging/plan")).json()).toBeNull();
});

test("US4-S10: the Add form has more than 10,000 pixels off night red by day and none at night", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await answerPlan(page, PLAN_READY);
  await setInBrowser(page, request);
  await page.getByRole("button", { name: "Imaging plan", exact: true }).click();
  const region = page.getByRole("region", { name: "Imaging plan", exact: true });
  await expect(region.getByRole("textbox", { name: "Target", exact: true })).toBeVisible();
  await expect(region.getByRole("group", { name: "Share", exact: true })).toBeVisible();
  await expect(region.getByRole("button", { name: "Add target", exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true }))).toBeGreaterThan(10_000);
  await enableNight(page);
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
});
