// 094 US3-S5/S6. Oracles: the offset as typed, which is its own canonical text (FR-004),
// the phone's width, FR-010's colour group (a planet's) and DESIGN.md's red-only night
// pixels: offRed counts those with some green or blue, or red above 226.
import { expect, test } from "@playwright/test";
import { enableNight, offRed } from "./frame";

const ID = "M42 34' W 20' N";
const REGION = /^Target M42 34' W 20' N/;

test.use({ viewport: { width: 390, height: 844 } });

test("an offset from M42 is typed, chosen and shown in day and red-only night", async ({ page, request }) => {
  const before = await (await request.get("/api/session")).json();
  try {
    const site = await request.put("/api/session", { data: { site: { lat_deg: 40, lon_deg: -75 }, target: null } });
    expect(site.status(), await site.text()).toBe(200);
    await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole("button", { name: "Choose target", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Choose a target" });
    await sheet.getByRole("searchbox", { name: "Search catalog" }).fill(ID);
    const first = sheet.getByRole("list", { name: "Matching targets" }).getByRole("button").first();
    await expect(first).toContainText(ID);
    await expect(first).toContainText("Sky position");
    await expect(first.locator("svg.icon-position path")).toHaveAttribute("d", "M-8 0H8M0 -8V8");
    // A position takes the colour of stars and planets, in lists and on the chart.
    const colour = (name: string) =>
      page.evaluate((name) => {
        const probe = document.createElement("span");
        probe.className = name;
        document.body.append(probe);
        const value = getComputedStyle(probe).color;
        probe.remove();
        return value;
      }, name);
    for (const group of ["icon", "object"]) {
      expect(await colour(`${group}-position`)).toBe(await colour(`${group}-planet`));
      expect(await colour(`${group}-position`)).not.toBe(await colour(""));
    }
    await first.click();
    await expect(sheet).not.toBeVisible();
    await expect(page.getByRole("region", { name: REGION })).toBeVisible();
    const session = await (await request.get("/api/session")).json();
    expect(session.target.id).toBe(ID);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const day = await page.screenshot({ fullPage: true });
    expect(await offRed(page, day)).toBeGreaterThan(10_000);
    await enableNight(page);
    await expect(page.getByRole("region", { name: REGION })).toBeVisible();
    const night = await page.screenshot({ fullPage: true, animations: "disabled" });
    expect(await offRed(page, night)).toBe(0);
    await test.info().attach("sky-position-day", { body: day, contentType: "image/png" });
    await test.info().attach("sky-position-night", { body: night, contentType: "image/png" });
  } finally {
    // Put back the site and target the test found, id or none.
    const restored = await request.put("/api/session", {
      data: { site: before.site, target: before.target === null ? null : before.target.id },
    });
    expect(restored.status(), await restored.text()).toBe(200);
  }
});
