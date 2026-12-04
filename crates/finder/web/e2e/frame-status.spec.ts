// Oracles: FR-028 and spec 063's T2/T3. Geometry permits 1 CSS px; overflow
// and night off-red pixels permit none. Day is the pixel scanner's negative control.
import { expect, test } from "@playwright/test";
import { enableNight, fits, offRed, setKind, T2, T3 } from "./frame";

test.beforeEach(async ({ page, request }) => {
  await setKind(request, "visual");
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
});

test("US6-S3: the status sits below the top row, fits, and uses red-only night ink", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("/");
  const banner = page.getByRole("banner").first();
  const status = banner.getByRole("button", { name: /^Status: \d+ up · / });
  await expect(status).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const header = (await banner.boundingBox())!;
  const bar = (await status.boundingBox())!;
  expect(bar.y).toBeGreaterThanOrEqual(header.y + 56);
  expect(bar.y + bar.height).toBeLessThanOrEqual(header.y + header.height);
  await fits(page);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBeGreaterThan(
    100_000,
  );
  await enableNight(page);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const name of ["Scope node", "Mount", "Finder camera", "Imaging camera", "MCP"])
    await expect(status.getByText(name, { exact: true })).toBeVisible();
  await fits(page);
});

test("US6-S4: two problems show names; three show only their shapes at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const fixture of [T2, T3]) {
    await page.route(/\/api\/status(?:\?.*)?$/, (route) => route.fulfill({ json: fixture }));
    await page.goto("/");
    const status = page
      .getByRole("banner")
      .first()
      .getByRole("button", { name: `Status: ${fixture.status.summary}` });
    await expect(status).toBeVisible();
    if (fixture === T2) {
      for (const name of ["Finder camera", "Imaging camera"])
        await expect(status.getByText(name, { exact: true })).toBeVisible();
    } else {
      const visible = status.locator("[data-state]:visible");
      await expect(visible).toHaveCount(4);
      expect(await visible.evaluateAll((items) => items.map((item) => item.getAttribute("data-state")))).toEqual([
        "look",
        "down",
        "down",
        "up",
      ]);
      for (const name of ["Finder camera", "Imaging camera", "MCP"])
        await expect(status.getByText(name, { exact: true })).toBeHidden();
      await expect(status.getByText("2 up", { exact: true })).toBeVisible();
    }
    const bounds = (await status.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
    expect(Math.abs(bounds.height - 32)).toBeLessThanOrEqual(1);
    await fits(page);
    await page.unroute(/\/api\/status(?:\?.*)?$/);
  }
});
