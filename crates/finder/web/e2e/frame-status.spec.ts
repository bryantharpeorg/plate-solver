// Oracles: 063 US6-S3/S4, FR-028's 32px bar and 80rem breakpoint,
// and DESIGN.md's red-only night ink. Geometry permits 1px height rounding;
// viewport overflow and off-red night pixels permit none.
import { expect, test } from "@playwright/test";
import { T2, T3, enableNight, fits, offRed, setKind } from "./frame";

test.beforeEach(async ({ page, request }) => {
  await setKind(request, "visual");
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
});

test("US6-S3: the banner holds the status below its row, red at night and named wide", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Chart a frame", exact: true })).toBeVisible();
  const banner = page.getByRole("banner").first();
  const bar = banner.getByRole("button", { name: /^Status: \d+ up · / });
  await expect(bar).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const bounds = (await bar.boundingBox())!;
  expect(bounds.y).toBeGreaterThanOrEqual((await banner.boundingBox())!.y + 56);
  await fits(page);
  const day = await page.screenshot({ fullPage: true, animations: "disabled" });
  await testInfo.attach("status-day", { body: day, contentType: "image/png" });
  expect(await offRed(page, day)).toBeGreaterThan(100_000);
  await enableNight(page);
  await fits(page);
  const night = await page.screenshot({ fullPage: true, animations: "disabled" });
  await testInfo.attach("status-night", { body: night, contentType: "image/png" });
  expect(await offRed(page, night)).toBe(0);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  for (const name of ["Scope node", "Mount", "Finder camera", "Imaging camera", "MCP"]) {
    await expect(bar.getByText(name, { exact: true })).toBeVisible();
  }
  await expect(bar.locator("[data-state]").filter({ hasText: /^(\d+ up|All up)$/ })).toBeHidden();
  await fits(page);
});

test("US6-S4: two problems retain their names, three use shapes and the up count", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let answer = T2;
  await page.route(/\/api\/status(?:\?.*)?$/, async (route) => {
    expect(route.request().method()).toBe("GET");
    await route.fulfill({ json: answer });
  });
  for (const status of [T2, T3]) {
    answer = status;
    await page.goto("/");
    const bar = page
      .getByRole("banner")
      .first()
      .getByRole("button", { name: `Status: ${status.status.summary}`, exact: true });
    await expect(bar).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const problems = bar.locator('[data-state]:not([data-state="up"])');
    await expect(problems).toHaveCount(status === T2 ? 2 : 3);
    expect(await problems.evaluateAll((items) => items.map((item) => item.getAttribute("data-state")))).toEqual(
      status === T2 ? ["look", "down"] : ["look", "down", "down"],
    );
    for (const item of await problems.all()) await expect(item).toBeVisible();
    for (const name of status === T2
      ? ["Finder camera", "Imaging camera"]
      : ["Finder camera", "Imaging camera", "MCP"]) {
      if (status === T2) await expect(bar.getByText(name, { exact: true })).toBeVisible();
      else await expect(bar.getByText(name, { exact: true })).toBeHidden();
    }
    await expect(bar.getByText(status === T2 ? "3 up" : "2 up", { exact: true })).toBeVisible();
    await expect(bar.getByText("Scope node", { exact: true })).toBeHidden();
    await expect(bar.getByText("Mount", { exact: true })).toBeHidden();
    await expect(bar.getByText("setting out of range", { exact: true })).toBeHidden();
    await expect(bar.getByText("not found", { exact: true })).toBeHidden();
    const bounds = (await bar.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
    expect(Math.abs(bounds.height - 32)).toBeLessThanOrEqual(1);
    expect(await bar.evaluate((button) => button.scrollWidth <= button.clientWidth)).toBe(true);
    await fits(page);
  }
});
