// Spec 070's "set in the browser" and "answered V". All other reads and writes
// reach the simulate console; only the imaging view and its stack picture are answered.
import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import type { ImagingView } from "../src/api";

export { V_CENTRING, V_PAUSED, V_STACKING, V_ENDED } from "../src/test/imageViews";
export { offRed, enableNight, fits } from "./frame";

export async function setInBrowser(page: Page, request: APIRequestContext) {
  const response = await request.put("/api/session", {
    data: { site: { lat_deg: 40, lon_deg: -75 }, target: "M42", min_alt_deg: 15 },
  });
  expect(response.ok(), await response.text()).toBe(true);
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
  await page.goto("/imaging");
  await page.evaluate(() => document.fonts.ready);
}

const imaging = /\/api\/imaging$/;
const preview = /\/api\/imaging\/stack\/preview\.jpg(?:\?.*)?$/;

export async function answerImaging(page: Page, view: ImagingView) {
  await page.unroute(imaging);
  await page.unroute(preview);
  await page.route(imaging, (route) =>
    route.request().method() === "GET" ? route.fulfill({ json: view }) : route.fallback(),
  );
  await page.route(preview, (route) =>
    route.request().method() === "GET"
      ? route.fulfill({
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="1236" height="822"><path fill="#808080" d="M0 0h1236v822H0z"/><circle cx="618" cy="411" r="100" fill="white"/></svg>',
        })
      : route.fallback(),
  );
}

/** FR-019: measure without scrolling an element into view. No overlap is allowed. */
export async function aboveBar(page: Page, locator: Locator) {
  await expect(locator).toBeVisible();
  const bounds = await locator.boundingBox();
  const bar = await page.getByRole("navigation", { name: "Pages", exact: true }).boundingBox();
  expect(bounds).not.toBeNull();
  expect(bar).not.toBeNull();
  const measurement = `${await locator.textContent()}: top ${bounds!.y}, height ${bounds!.height}, bottom ${bounds!.y + bounds!.height}; page bar top ${bar!.y}`;
  expect.soft(bounds!.y, measurement).toBeGreaterThanOrEqual(0);
  expect.soft(bounds!.y + bounds!.height, measurement).toBeLessThanOrEqual(bar!.y);
}
