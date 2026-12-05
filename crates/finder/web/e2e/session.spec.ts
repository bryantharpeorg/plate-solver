// Real session writes belong on the session project's separate server. Oracles: the
// shared site readback and DESIGN.md's #e00000 night ink.
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ request }) => {
  const response = await request.put("/api/session", {
    data: { site: null, min_alt_deg: 15, target: null },
  });
  expect(response.ok()).toBe(true);
});

/** Any green or blue is forbidden; red may exceed ink (224) by only two rounding levels. */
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

async function enableNight(page: Page) {
  const toggle = page.getByRole("switch", { name: "Night mode: red and black" });
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
}

test("a site saved on the phone reaches a separate laptop", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("/start");
  await expect(page.getByRole("heading", { name: "Start", exact: true })).toBeVisible();
  const equipment = page.getByRole("region", { name: "Equipment & site", exact: true });
  const header = equipment.getByRole("button", { name: "Equipment & site", exact: true });
  await expect(header).toHaveAttribute("aria-expanded", /true|false/);
  if ((await header.getAttribute("aria-expanded")) === "false") await header.click();
  await equipment.getByRole("textbox", { name: "Latitude", exact: true }).fill("40");
  await equipment.getByRole("textbox", { name: "Longitude", exact: true }).fill("-75");
  await equipment.getByRole("button", { name: "Save site", exact: true }).click();
  await expect(equipment.getByRole("status")).toHaveText("Site saved.");

  const laptop = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
  try {
    const other = await laptop.newPage();
    await other.goto("/");
    await other.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Observe", exact: true }).click();
    await expect(other).toHaveURL(/\/$/);
    await expect(
      other.getByRole("main").getByText("Waiting for the finder camera's first live solve.", { exact: true }),
    ).toBeVisible();
    expect(await other.evaluate(() => localStorage.getItem("finder.site"))).toBeNull();

    // The second device reads both coordinates from the shared observing session.
    await other.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Start", exact: true }).click();
    const savedEquipment = other.getByRole("region", { name: "Equipment & site", exact: true });
    const savedHeader = savedEquipment.getByRole("button", { name: "Equipment & site", exact: true });
    await expect(savedHeader).toHaveAttribute("aria-expanded", /true|false/);
    if ((await savedHeader.getAttribute("aria-expanded")) === "false") await savedHeader.click();
    await expect(savedEquipment.getByRole("textbox", { name: "Latitude", exact: true })).toHaveValue("40");
    await expect(savedEquipment.getByRole("textbox", { name: "Longitude", exact: true })).toHaveValue("-75");
  } finally {
    await laptop.close();
  }
});

test("opening /settings directly renders Settings through the server's page fallback", async ({ page }) => {
  const response = await page.goto("/settings");
  expect(response?.status()).toBe(200);
  expect(response?.headers()["content-type"]).toContain("text/html");
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Chart rotation", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Scope node address", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Minimum altitude", exact: true })).toHaveValue("15");
  await expect(page.getByRole("link", { name: "Back to console" })).toBeVisible();
});

test.describe("red-only night on a phone", () => {
  test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });

  test("Settings has no off-red pixel", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await offRed(page, await page.screenshot({ fullPage: true }))).toBeGreaterThan(100_000);
    await enableNight(page);
    expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
  });
});
