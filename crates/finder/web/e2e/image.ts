// Spec 070's browser setup and answered views; geometry allows no overflow or
// page-bar overlap. The fixture and 063's pixel scanner are independent oracles.
import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import type { ImagingView } from "../src/api";

export { V_CENTRING, V_PAUSED, V_STACKING, V_ENDED } from "../src/test/imageViews";
export { offRed, enableNight, fits } from "./frame";

/** Set only the shared site and target; leave Track, frames and telescope alone. */
export async function setInBrowser(page: Page, request: APIRequestContext) {
  const response = await request.put("/api/session", {
    data: { site: { lat_deg: 40, lon_deg: -75 }, target: "M42", min_alt_deg: 15 },
  });
  expect(response.ok(), await response.text()).toBe(true);
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
  await page.goto("/imaging");
  await expect(page.getByRole("button", { name: "Camera & settings", exact: true })).toHaveAccessibleDescription(
    /^simulated imaging camera/,
  );
  await page.evaluate(() => document.fonts.ready);
}

/** Only these two GETs are answered; the rest reach the simulate console. */
export async function answerImaging(page: Page, view: ImagingView) {
  const imaging = "**/api/imaging";
  const preview = /\/api\/imaging\/stack\/preview\.jpg(?:\?.*)?$/;
  await page.unroute(imaging);
  await page.unroute(preview);
  await page.route(imaging, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await route.fulfill({ json: view });
  });
  await page.route(preview, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1236" height="822"><rect width="1236" height="822" fill="#808080"/><circle cx="618" cy="411" r="120" fill="white"/></svg>',
    });
  });
}

/** Measure without scrolling: this must be on the stage's first screen. */
export async function aboveBar(page: Page, locator: Locator) {
  await expect(locator).toBeVisible();
  const element = (await locator.boundingBox())!;
  const bar = (await page.getByRole("navigation", { name: "Pages", exact: true }).boundingBox())!;
  expect(element.y + element.height, JSON.stringify({ element, bar })).toBeLessThanOrEqual(bar.y);
}
