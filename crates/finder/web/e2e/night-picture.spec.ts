// US3-S3/S4. Oracle: FR-007's worked red bytes (within 3 for Chromium's
// filter rounding); by day the input greys remain unchanged (within 1).
import { expect, test, type Page } from "@playwright/test";

const greys = [0, 4, 16, 32, 48, 96, 160, 255];
const redBytes = [0, 0, 41, 70, 90, 133, 175, 223];

test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });

async function photographPixels(page: Page, night: boolean): Promise<number[][]> {
  await page.addInitScript((night) => localStorage.setItem("finder.night", JSON.stringify(night)), night);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", night ? "night" : "day");
  await page.evaluate((greys) => {
    const row = document.createElement("div");
    row.id = "night-picture-row";
    Object.assign(row.style, {
      position: "fixed",
      top: "0",
      left: "0",
      zIndex: "2147483647",
      display: "flex",
      width: "192px",
      height: "24px",
      margin: "0",
      padding: "0",
    });
    for (const grey of greys) {
      const square = document.createElement("div");
      square.className = "photo";
      Object.assign(square.style, {
        width: "24px",
        height: "24px",
        flex: "none",
        background: `rgb(${grey} ${grey} ${grey})`,
      });
      row.append(square);
    }
    document.body.append(row);
  }, greys);
  const png = await page.locator("#night-picture-row").screenshot({ scale: "css" });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    return Array.from({ length: 8 }, (_, i) =>
      Array.from(context.getImageData(i * 24 + 12, 12, 1, 1).data).slice(0, 3),
    );
  }, png.toString("base64"));
}

test("night photographs show the faint half in red while the sky stays black", async ({ page }) => {
  const pixels = await photographPixels(page, true);
  expect(pixels).toHaveLength(greys.length);
  for (const [i, pixel] of pixels.entries()) {
    expect(pixel.slice(1), `grey ${greys[i]}: green and blue`).toEqual([0, 0]);
    expect(Math.abs(pixel[0]! - redBytes[i]!), `grey ${greys[i]}: red`).toBeLessThanOrEqual(3);
  }
});

test("day photographs keep all three channels of every grey", async ({ page }) => {
  const pixels = await photographPixels(page, false);
  expect(pixels).toHaveLength(greys.length);
  for (const [i, pixel] of pixels.entries()) {
    expect(pixel).toHaveLength(3);
    for (const channel of pixel) {
      expect(Math.abs(channel - greys[i]!), `grey ${greys[i]}`).toBeLessThanOrEqual(1);
    }
  }
});
