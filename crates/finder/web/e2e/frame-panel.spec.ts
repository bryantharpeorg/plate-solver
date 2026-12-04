// Oracle: 063 US12-S2 and FR-029/030. Frame clearance permits 1 CSS px;
// overflow and off-red night pixels permit none. Day is the scanner's negative control.
import { expect, test } from "@playwright/test";
import { enableNight, fits, offRed, setKind } from "./frame";

test("US12-S2: Status fits between the banner and Pages and stays red at night", async ({
  page,
  request,
}, testInfo) => {
  await setKind(request, "visual");
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("/");
  const banner = page.getByRole("banner").first();
  const opener = banner.getByRole("button", { name: /^Status: / });
  await expect(opener).toHaveAttribute("aria-haspopup", "dialog");
  await opener.click();
  const panel = page.getByRole("dialog", { name: "Status", exact: true });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("heading")).toHaveText([
    "Status",
    "Scope node",
    "Mount",
    "Finder camera",
    "Imaging camera",
    "MCP",
    "Console",
  ]);
  expect(await panel.evaluate((dialog) => dialog.matches(":modal"))).toBe(false);
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(async () => panel.evaluate((dialog) => dialog.getAnimations().length)).toBe(0);
  const pages = page.getByRole("navigation", { name: "Pages", exact: true });
  const bounds = (await panel.boundingBox())!;
  const bar = (await pages.boundingBox())!;
  const top = (await banner.boundingBox())!;
  expect(bounds.y).toBeGreaterThanOrEqual(top.y + top.height - 1);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(bar.y + 1);
  await fits(page);
  expect(
    await offRed(
      page,
      await page.screenshot({ path: testInfo.outputPath("status-day.png"), fullPage: true, animations: "disabled" }),
    ),
  ).toBeGreaterThan(100_000);
  await enableNight(page);
  await expect(panel).toBeVisible();
  await fits(page);
  expect(
    await offRed(
      page,
      await page.screenshot({ path: testInfo.outputPath("status-night.png"), fullPage: true, animations: "disabled" }),
    ),
  ).toBe(0);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});
