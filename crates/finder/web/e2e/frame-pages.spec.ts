// US19's oracles: FR-011's 3.5rem bar and 44px links, FR-012's sheet bounds,
// FR-015's viewport widths, and DESIGN.md's red-only night ink. Geometry allows
// 1px rounding at the frame edges; horizontal overflow and off-red pixels allow none.
import { expect, test, type Page } from "@playwright/test";
import { enableNight, fits, offRed, setKind } from "./frame";

test.beforeEach(async ({ page, request }) => {
  await setKind(request, "visual");
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
});

async function open(page: Page, path: string) {
  await page.goto(path);
  if (path === "/") {
    await expect(
      page.getByRole("navigation", { name: "Pages", exact: true }).getByRole("link", { name: "Observe", exact: true }),
    ).toHaveAttribute("aria-current", "page");
  } else {
    const heading = path === "/start" ? "Start" : path === "/imaging" ? "Imaging" : "Tools";
    await expect(page.getByRole("heading", { name: heading, exact: true, level: 1 })).toBeVisible();
  }
  await expect(
    page.getByRole("navigation", { name: "Pages", exact: true }).getByRole("link", { name: "Observe", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

for (const [width, height] of [
  [390, 844],
  [412, 915],
] as const) {
  test(`US19-S1: pages clear the bottom bar at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const path of width === 390 ? ["/start", "/"] : ["/start", "/", "/imaging", "/tools"]) {
      await open(page, path);
      if (path === "/start") await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const pages = page.getByRole("navigation", { name: "Pages", exact: true });
      const bar = (await pages.boundingBox())!;
      expect(Math.abs(bar.y + bar.height - height)).toBeLessThanOrEqual(1);
      expect(Math.abs(bar.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(bar.width - width)).toBeLessThanOrEqual(1);
      expect(Math.abs(bar.height - 56)).toBeLessThanOrEqual(1);
      for (const link of await pages.getByRole("link").all()) {
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      const current = pages.locator('[aria-current="page"]');
      if (path === "/start" || path === "/") {
        await expect(current).toHaveCount(1);
        await expect(
          pages.getByRole("link", { name: path === "/start" ? "Start" : "Observe", exact: true }),
        ).toHaveAttribute("aria-current", "page");
      } else await expect(current).toHaveCount(0);
      await expect(pages.getByRole("link", { name: "Image", exact: true })).toHaveCount(0);
      await fits(page);
      if (path === "/start") {
        const tools = (await page
          .getByRole("navigation", { name: "Start's foot", exact: true })
          .getByRole("link", { name: "Tools", exact: true })
          .boundingBox())!;
        expect(tools.y + tools.height).toBeLessThanOrEqual(bar.y);
      }
    }
  });
}

for (const [width, height] of [
  [1280, 800],
  [1440, 900],
] as const) {
  test(`US19-S2: the page bar shares the top row at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const path of ["/start", "/"]) {
      await open(page, path);
      const banner = (await page.getByRole("banner").first().boundingBox())!;
      const bar = (await page.getByRole("navigation", { name: "Pages", exact: true }).boundingBox())!;
      const night = (await page.getByRole("switch", { name: "Night mode: red and black" }).boundingBox())!;
      expect(bar.y).toBeGreaterThanOrEqual(banner.y);
      expect(bar.y + bar.height).toBeLessThanOrEqual(banner.y + 64);
      expect(bar.x).toBeGreaterThanOrEqual(banner.x);
      expect(bar.x + bar.width).toBeLessThanOrEqual(night.x);
      await fits(page);
    }
  });
}

test("US19-S3: a sheet clears the bar, and Start with its frame is red at night", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  // The current Observe link waits for the session's first read, so mount telemetry makes
  // this the nonmodal sheet, which must leave Stop and the page bar interactive.
  await open(page, "/");
  await page.getByRole("button", { name: "Choose target", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Choose a target", exact: true });
  await expect(sheet).toBeVisible();
  await sheet.evaluate(async (dialog) => {
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
  });
  const dialog = (await sheet.boundingBox())!;
  const bar = (await page.getByRole("navigation", { name: "Pages", exact: true }).boundingBox())!;
  expect(dialog.y + dialog.height).toBeLessThanOrEqual(bar.y);
  await sheet.getByRole("button", { name: "Close", exact: true }).click();
  await expect(sheet).not.toBeVisible();
  await open(page, "/start");
  // The day edition is a negative control for the same pixel scanner.
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBeGreaterThan(
    100_000,
  );
  await enableNight(page);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
});
