// US4-S6. Oracles: the route's own answer for Jupiter, the phone's width, and
// DESIGN.md's red-only night pixels, with the same count as tools-focus.spec.ts.
import { expect, test, type Page } from "@playwright/test";

async function offRed(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let off = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i]! > 226 || pixels[i + 1]! > 0 || pixels[i + 2]! > 0) off++;
    }
    return off;
  }, png.toString("base64"));
}

test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });

test("a planet is chosen by name in day and red-only night", async ({ page, request }) => {
  const before = await (await request.get("/api/session")).json();
  try {
    const site = await request.put("/api/session", { data: { site: { lat_deg: 40, lon_deg: -75 } } });
    expect(site.status(), await site.text()).toBe(200);
    await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole("button", { name: "Choose target", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Choose a target" });
    await sheet.getByRole("searchbox", { name: "Search catalog" }).fill("jup");
    const first = sheet.getByRole("list", { name: "Matching targets" }).getByRole("button").first();
    await expect(first).toContainText("Jupiter");
    await expect(first).toContainText("Planet · Pointable");
    const icon = first.locator("svg.icon-planet");
    await expect(icon).toBeVisible();
    await expect(icon.locator("path")).toHaveAttribute("d", "M-8 2.4L8 -2.4");
    await first.click();
    await expect(sheet).not.toBeVisible();
    await expect(page.getByRole("region", { name: /^Target Jupiter/ })).toBeVisible();
    const session = await (await request.get("/api/session")).json();
    expect(session.target.id).toBe("Jupiter");
    expect(session.target.body).toBe("jupiter");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(412);
    const day = await page.screenshot({ fullPage: true });
    expect(await offRed(page, day)).toBeGreaterThan(10_000);
    const night = page.getByRole("switch", { name: "Night mode: red and black" });
    await night.click();
    await expect(night).toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    const red = await page.screenshot({ fullPage: true, animations: "disabled" });
    expect(await offRed(page, red)).toBe(0);
    await test.info().attach("planets-day", { body: day, contentType: "image/png" });
    await test.info().attach("planets-night", { body: red, contentType: "image/png" });
  } finally {
    // Put back the site and target the test found, id or none.
    await request.put("/api/session", {
      data: { site: before.site, target: before.target === null ? null : before.target.id },
    });
  }
});
