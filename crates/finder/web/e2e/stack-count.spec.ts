// US3-S3. Oracle: the status and words of spec.md FR-007 and DESIGN.md's night ink. The
// scanner is stack.spec.ts's: a day page holds more than 100 pixels off red as the
// negative control, and the night page holds none with the stack's picture shown.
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

test("a count of 2 stops the simulated stack by itself, and the page shows it by day and at night", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
  await page.goto("/imaging");
  const region = page.getByRole("region", { name: "Stack", exact: true });
  try {
    await region.getByRole("spinbutton", { name: "Stop after (subs)" }).fill("2");
    await region.getByRole("button", { name: "Start stacking" }).click();
    await expect(region.getByRole("status")).toHaveText(
      /^Stack \S+: 2 subs stacked, \d+ dropped\. Saved runs\/\S+\/stack\.fits and stack\.png\.$/,
      { timeout: 45_000 },
    );
    await expect(region.getByText("Stopped at the 2 subs asked for.")).toBeVisible();
    await expect(region.getByRole("spinbutton", { name: "Stop after (subs)" })).toBeVisible();
    const picture = page
      .getByRole("figure", { name: "Stack picture", exact: true })
      .getByRole("img", { name: /^Stack of / });
    await expect(picture).toBeVisible();
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await page.evaluate(() => document.fonts.ready);
    expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBeGreaterThan(100);

    const night = page.getByRole("switch", { name: "Night mode: red and black" });
    await night.click();
    await expect(night).toBeChecked();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await expect(picture).toBeVisible();
    expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
  } finally {
    expect((await page.request.delete("/api/imaging/stack")).ok()).toBe(true);
  }
});
