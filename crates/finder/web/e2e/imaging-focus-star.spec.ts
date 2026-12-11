// US9-S3/S4. Oracles: the simulated focus star, the exact design words, the
// 412px viewport, and DESIGN.md's night ink counted as tools.spec.ts counts it.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// Kept local: importing tools.spec.ts would register its tests a second time.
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

test("US9-S3: Focus follows a star within a phone's width by day and by night", async ({ page }) => {
  test.setTimeout(120_000);
  try {
    await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
    await page.goto("/imaging");
    await page
      .getByRole("list", { name: "Image tools", exact: true })
      .getByRole("button", { name: "Focus", exact: true, expanded: false })
      .click();
    const focus = page.getByRole("region", { name: "Focus", exact: true });
    const start = focus.getByRole("button", { name: "Focus", exact: true });
    await expect(start).toBeVisible({ timeout: 15_000 });
    const preview = page.waitForResponse(
      (response) => /\/api\/imaging\/frames\/\d+\/preview\.jpg$/.test(response.url()) && response.ok(),
      { timeout: 30_000 },
    );
    await start.click({ timeout: 15_000 });
    const closeUp = focus.getByRole("img", { name: /^The focus star close up, imaging frame \d+$/ });
    await Promise.all([
      expect(focus.getByRole("status")).toHaveText(/^The focus star ·/, { timeout: 30_000 }),
      expect(focus.getByText(/^\d+\.\d{2} px$/)).toBeVisible({ timeout: 30_000 }),
      expect(closeUp).toBeVisible({ timeout: 30_000 }),
    ]);
    await preview;
    await page.evaluate(() => document.fonts.ready);
    const day = await page.screenshot({ fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(412);
    expect(await offRed(page, day)).toBeGreaterThan(10_000);

    const night = page.getByRole("switch", { name: "Night mode: red and black" });
    await night.click();
    await expect(night).toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    const red = await page.screenshot({ fullPage: true, animations: "disabled" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(412);
    expect(await offRed(page, red)).toBe(0);
    await test.info().attach("focus-star-day", { body: day, contentType: "image/png" });
    await test.info().attach("focus-star-night", { body: red, contentType: "image/png" });

    await focus.getByRole("button", { name: "Stop focus aid" }).click();
    await expect(start).toBeVisible({ timeout: 60_000 });
  } finally {
    const stopped = await page.request.delete("/api/imaging/focus");
    expect(stopped.ok(), await stopped.text()).toBe(true);
  }
});

test("US9-S4: the design describes one Focus button, Rough and the focus star", () => {
  const joined = (text: string) => text.replace(/\s+/g, " ");
  const design = joined(readFileSync(new URL("../../../../DESIGN.md", import.meta.url), "utf8"));
  expect(design).toContain("The Focus block has one button, Focus, which follows one focus star");
  expect(design).not.toContain("Start focus aid");
  const system = JSON.parse(readFileSync(new URL("../../../../.impeccable/design.json", import.meta.url), "utf8"));
  const blocks = system.components as { name: string; description: string; html: string }[];
  const focus = blocks.find((block) => block.name === "Focus block");
  expect(focus).toBeDefined();
  const words = joined(JSON.stringify(focus));
  for (const word of ["one button", "Rough", "the focus star"]) expect(words).toContain(word);
});
