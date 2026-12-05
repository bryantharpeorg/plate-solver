// Oracle: 063 US24-S1, FR-014 and FR-035. The right column starts strictly
// beyond the left column; overflow and off-red night pixels have zero tolerance.
import { expect, test, type Locator } from "@playwright/test";
import { enableNight, fits, offRed, setKind } from "./frame";

async function sideBySide(left: Locator, right: Locator) {
  await expect(left).toBeVisible();
  await expect(right).toBeVisible();
  const first = (await left.boundingBox())!;
  const second = (await right.boundingBox())!;
  expect.soft(second.x).toBeGreaterThan(first.x + first.width);
}

test("US24-S1: Settings, Start and Tools fit in two columns on a laptop", async ({ page, request }, testInfo) => {
  await setKind(request, "visual");
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("/settings");
  const settings = async () => {
    await expect(page.getByRole("heading", { name: "Settings", exact: true, level: 1 })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Latitude", exact: true })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Scope node and camera", exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await fits(page);
  };
  await settings();
  const day = await page.screenshot({
    path: testInfo.outputPath("settings-day.png"),
    fullPage: true,
    animations: "disabled",
  });
  // The day edition is the red-only scanner's negative control.
  expect(await offRed(page, day)).toBeGreaterThan(100_000);
  await enableNight(page);
  await settings();
  const night = await page.screenshot({
    path: testInfo.outputPath("settings-night.png"),
    fullPage: true,
    animations: "disabled",
  });
  expect(await offRed(page, night)).toBe(0);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/settings");
  await settings();
  await sideBySide(
    page.getByRole("region", { name: "Minimum altitude", exact: true }),
    page.getByRole("region", { name: "Chart rotation", exact: true }),
  );

  await page.goto("/start");
  await expect(page.getByRole("heading", { name: "Start", exact: true, level: 1 })).toBeVisible();
  const foot = page.getByRole("navigation", { name: "Start's foot", exact: true });
  await sideBySide(
    page.getByRole("region", { name: "Setup checklist", exact: true }),
    foot.getByRole("link", { name: "Tools", exact: true }),
  );
  await fits(page);

  await page.goto("/tools");
  await expect(page.getByRole("heading", { name: "Tools", exact: true, level: 1 })).toBeVisible();
  await sideBySide(
    page.getByRole("region", { name: "Align the finder camera", exact: true }),
    page.getByRole("region", { name: "Focus a camera", exact: true }),
  );
  await fits(page);

  await page.goto("/setup");
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole("heading", { name: "Start", exact: true, level: 1 })).toBeVisible();
  await fits(page);
});
