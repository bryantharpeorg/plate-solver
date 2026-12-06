// US11: phone first screens, the wide two columns and the night. Oracles: the
// scenarios' words and measures, the saved similar-m42.json capture, the
// simulate console's frame shape, and 063's e2e/frame.ts scanners.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { enableNight } from "./frame";
import type { SimilarReport } from "../src/api";
import similarM42 from "../src/test/fixtures/similar-m42.json" with { type: "json" };
import { afterAim, aim, aimByTrack, fits, offRed } from "./observe";

test.setTimeout(240_000);
test.afterEach(async ({ request }) => {
  await afterAim(request);
});

type Box = { x: number; y: number; width: number; height: number };

async function box(locator: Locator): Promise<Box> {
  const bounds = await locator.boundingBox();
  expect(bounds).not.toBeNull();
  return bounds!;
}

function inViewport(bounds: Box, width: number, height: number) {
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
}

function inside(inner: Box, outer: Box) {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - 1);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - 1);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height + 1);
}

async function open(page: Page) {
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole("img", { name: /^Chart of/ })).toBeVisible({ timeout: 60_000 });
}

function target(page: Page) {
  return page.getByRole("region", { name: "Target M42", exact: true });
}

function chart(page: Page) {
  return page.getByRole("img", { name: /^Chart of/ });
}

const phones = [
  [448, 838],
  [390, 844],
  [412, 915],
] as const;

for (const [width, height] of phones) {
  test(`US11-S1: with M42, the heading, Track and chart fit the first screen, ${width} × ${height}`, async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width, height });
    await aim(request, "M42");
    await open(page);
    const heading = target(page).getByRole("heading", { name: "M42 · Great Orion Nebula", exact: true });
    const track = target(page).getByRole("region", { name: "Track", exact: true });
    const image = chart(page);
    const pages = page.getByRole("navigation", { name: "Pages" });
    let bottom = 0;
    for (const locator of [heading, track, image]) {
      await expect(locator).toBeInViewport({ ratio: 1 });
      const bounds = await box(locator);
      inViewport(bounds, width, height);
      expect(bounds.y).toBeGreaterThanOrEqual(bottom);
      bottom = bounds.y + bounds.height;
    }
    inside(await box(page.getByRole("button", { name: "Layers", exact: true })), await box(image));
    await expect(page.getByRole("group", { name: "Show on the chart" })).toBeHidden();
    expect(bottom).toBeLessThanOrEqual((await box(pages)).y);
    await fits(page);
  });
}

test("US11-S2: More fits by day and is read only red at night", async ({ page, request }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await aim(request, "M42");
  await open(page);
  await page.getByRole("button", { name: "More", exact: true }).click();
  await expect(page.getByRole("region", { name: "More", exact: true })).toBeVisible();
  await fits(page);
  expect(await offRed(page, await page.screenshot({ fullPage: true }))).toBeGreaterThan(10_000);
  await enableNight(page);
  await page.waitForTimeout(1500); // the chart's ink-in animation
  await fits(page);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
});

for (const [width, height] of [
  [1280, 800],
  [1440, 900],
] as const) {
  test(`US11-S3: the chart sits beside the target with even margins, ${width} × ${height}`, async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width, height });
    await aim(request, "M42");
    await open(page);
    const region = target(page);
    const image = chart(page);
    const before = await box(region);
    const picture = await box(image);
    // The chart is the right-hand column, level with the target line.
    expect(picture.x).toBeGreaterThan(before.x + before.width);
    expect(before.y).toBeGreaterThanOrEqual(0);
    expect(before.y).toBeLessThanOrEqual(300);
    expect(picture.y).toBeGreaterThanOrEqual(0);
    expect(picture.y).toBeLessThanOrEqual(300);
    const leftMargin = before.x;
    const rightMargin = width - (picture.x + picture.width);
    expect(leftMargin).toBeGreaterThanOrEqual(40);
    expect(rightMargin).toBeGreaterThanOrEqual(40);
    expect(Math.abs(leftMargin - rightMargin)).toBeLessThanOrEqual(32);
    await expect(image).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    // The chart column is sticky, so the image is still wholly in view.
    await expect(image).toBeInViewport({ ratio: 1 });
    await fits(page);
  });
}

test("US11-S4: an MCP activity banner is red at night on a phone", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await aim(request, "M42");
  const A2 = {
    seq: 2,
    tool: "goto_target",
    words: "An MCP client started a GoTo to M42",
    target: "M42",
    at: 1768528803,
  };
  let reads = 0;
  await page.route("**/api/activity", async (route) => {
    reads++;
    await route.fulfill({ json: { activity: reads === 1 ? [] : [A2] } });
  });
  await open(page);
  const banner = page.getByRole("region", { name: "MCP activity", exact: true });
  await expect(banner).toBeVisible({ timeout: 15_000 });
  await enableNight(page);
  await page.waitForTimeout(1500);
  const night = await page.screenshot({ fullPage: true, animations: "disabled" });
  await expect(banner).toContainText("An MCP client started a GoTo to M42");
  await expect(banner.getByRole("button", { name: "Close", exact: true })).toBeVisible();
  await fits(page);
  expect(await offRed(page, night)).toBe(0);
});

test("US11-S5: the saved ranking, at the fixture's site and fixed browser time", async ({ page, request }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await aimByTrack(request);
  const saved = similarM42 as unknown as SimilarReport;
  await page.clock.setFixedTime(new Date(saved.observer!.time * 1000));
  const answered = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === "/api/similar" && url.searchParams.get("lat") === "40";
  });
  await open(page);
  const response = await answered;
  expect(response.status()).toBe(200);
  expect(new URL(response.url()).searchParams.get("lon")).toBe("-75");
  const report = (await response.json()) as SimilarReport;
  expect(report.observer).toEqual(saved.observer);
  expect(report.reference.id).toBe("M42");
  // The saved capture holds four rows; the page asks for six and receives M16 too.
  const expectedIds = [...saved.suggestions.map((s) => s.id), "M16"];
  expect(report.suggestions.map((s) => s.id)).toEqual(expectedIds);
  for (const [i, row] of saved.suggestions.entries()) {
    expect(report.suggestions[i]!.up).toBe(row.up);
    expect(report.suggestions[i]!.alt_deg).toBeCloseTo(row.alt_deg!, 6);
  }
  const next = page.getByRole("region", { name: "What to look at next", exact: true });
  const like = next.getByRole("heading", { name: "Like M42: other diffuse nebulae", exact: true });
  const suggestions = like.locator("..");
  const rows = suggestions.getByRole("listitem");
  await expect(rows).toHaveCount(expectedIds.length);
  for (const [i, id] of expectedIds.entries()) {
    await expect(rows.nth(i).locator("span.italic")).toHaveText(id);
    await expect(rows.nth(i)).toContainText(i === 0 ? "47° up" : "below 15°");
    await expect(
      rows.nth(i).getByRole("button", { name: i === 0 ? `GoTo ${id}` : `Choose ${id}`, exact: true }),
    ).toBeVisible();
  }
  await expect(next.getByRole("button", { name: "Set your site", exact: true })).toHaveCount(0);
});

for (const [width, height] of phones) {
  test(`US11-S6: with no target, Pointing and the chart fit the first screen, ${width} × ${height}`, async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width, height });
    await aim(request, null);
    await open(page);
    const pointing = page.getByRole("region", { name: "Pointing", exact: true });
    const heading = pointing.getByRole("heading", { level: 1 });
    const image = chart(page);
    const pages = page.getByRole("navigation", { name: "Pages" });
    let bottom = 0;
    for (const locator of [heading, image]) {
      await expect(locator).toBeInViewport({ ratio: 1 });
      const bounds = await box(locator);
      inViewport(bounds, width, height);
      expect(bounds.y).toBeGreaterThanOrEqual(bottom);
      bottom = bounds.y + bounds.height;
    }
    inside(await box(page.getByRole("button", { name: "Layers", exact: true })), await box(image));
    await expect(page.getByRole("group", { name: "Show on the chart" })).toBeHidden();
    expect(bottom).toBeLessThanOrEqual((await box(pages)).y);
    await expect(page.getByRole("region", { name: /^Target/ })).toHaveCount(0);
    await fits(page);
  });
}
