// 069 US11: Observe's first screen on a phone, its two columns on a laptop, and
// red by day and night. Oracles: US11-S1 to US11-S6, the saved M42 suggestions,
// and DESIGN.md's #e00000 night ink. The simulate console is aimed by e2e/observe.ts.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { enableNight } from "./frame";
import { afterAim, aim, aimByTrack, fits, offRed } from "./observe";
import similarM42 from "../src/test/fixtures/similar-m42.json" with { type: "json" };
import type { SimilarReport } from "../src/api";

const A2 = {
  seq: 2,
  tool: "goto_target",
  words: "An MCP client started a GoTo to M42",
  target: "M42",
  at: 1768528803,
};

async function box(locator: Locator) {
  const bounds = await locator.boundingBox();
  expect(bounds).not.toBeNull();
  return bounds!;
}

function inside(inner: Awaited<ReturnType<typeof box>>, outer: Awaited<ReturnType<typeof box>>) {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - 1);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - 1);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height + 1);
}

async function open(page: Page, night = false) {
  await page.addInitScript((value) => localStorage.setItem("finder.night", JSON.stringify(value)), night);
  await page.goto("/");
  await expect(page.getByRole("img", { name: /^Chart of/ })).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
}

test.beforeEach(() => {
  test.setTimeout(120_000);
});

test.afterEach(async ({ request }) => {
  await afterAim(request);
});

for (const [width, height] of [
  [448, 838],
  [390, 844],
  [412, 915],
] as const) {
  test.describe(`with a target on a phone, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: 2 });

    test("US11-S1: the target, Track and the chart fit the first screen", async ({ page, request }) => {
      await aim(request, "M42");
      await open(page);
      const target = page.getByRole("region", { name: "Target M42", exact: true });
      const heading = target.getByRole("heading", { name: "M42 · Great Orion Nebula", exact: true });
      const track = target.getByRole("region", { name: "Track", exact: true });
      const chart = page.getByRole("img", { name: /^Chart of/ });
      const pages = page.getByRole("navigation", { name: "Pages" });
      let bottom = 0;
      for (const locator of [heading, track, chart]) {
        await expect(locator).toBeInViewport({ ratio: 1 });
        const bounds = await box(locator);
        expect(bounds.width).toBeGreaterThan(0);
        expect(bounds.height).toBeGreaterThan(0);
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
        expect(bounds.y).toBeGreaterThanOrEqual(bottom);
        bottom = bounds.y + bounds.height;
        expect(bottom).toBeLessThanOrEqual(height);
      }
      const layers = page.getByRole("button", { name: "Layers", exact: true });
      await expect(layers).toBeInViewport({ ratio: 1 });
      inside(await box(layers), await box(chart));
      expect((await box(chart)).y + (await box(chart)).height).toBeLessThanOrEqual((await box(pages)).y);
      await expect(page.getByRole("group", { name: "Show on the chart" })).toBeHidden();
      await fits(page);
    });
  });
}

test.describe("with More open on a phone, 412 × 915", () => {
  test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });

  test("US11-S2: More fits by day and by night, red by day and red at night", async ({ page, request }) => {
    await aim(request, "M42");
    await open(page);
    await page.getByRole("button", { name: "More", exact: true }).click();
    const more = page.getByRole("region", { name: "More", exact: true });
    await expect(more).toBeVisible();
    await fits(page);
    await expect(page.getByRole("switch", { name: "Night mode: red and black" })).not.toBeChecked();
    const day = await page.screenshot({ fullPage: true, animations: "disabled" });
    await enableNight(page);
    await page.waitForTimeout(1500); // the chart's ink-in animation
    const night = await page.screenshot({ fullPage: true, animations: "disabled" });
    await expect(more).toBeVisible();
    expect(await offRed(page, day)).toBe(0);
    expect(await offRed(page, night)).toBe(0);
    await fits(page);

    // Observe stays red when Night is turned off again. The preference still
    // controls the other pages; Start also keeps the pixel scanner's day control.
    const toggle = page.getByRole("switch", { name: "Night mode: red and black" });
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
    await page
      .getByRole("navigation", { name: "Pages" })
      .getByRole("link", { name: /^Start/ })
      .click();
    await expect(page.getByRole("heading", { name: "Start", exact: true, level: 1 })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBeGreaterThan(
      10_000,
    );
  });
});

for (const [width, height] of [
  [1280, 800],
  [1440, 900],
] as const) {
  test.describe(`on a laptop, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height } });

    test("US11-S3: the chart sits beside the target and stays in view", async ({ page, request }) => {
      await aim(request, "M42");
      await open(page);
      const target = page.getByRole("region", { name: "Target M42", exact: true });
      const chart = page.getByRole("img", { name: /^Chart of/ });
      const t = await box(target);
      const c = await box(chart);
      expect(c.x).toBeGreaterThan(t.x + t.width);
      expect(t.y).toBeLessThanOrEqual(300);
      expect(c.y).toBeLessThanOrEqual(300);
      expect(t.x).toBeGreaterThanOrEqual(40);
      const right = width - (c.x + c.width);
      expect(right).toBeGreaterThanOrEqual(40);
      expect(Math.abs(right - t.x)).toBeLessThanOrEqual(32);
      await expect(target).toBeInViewport({ ratio: 1 });
      await expect(chart).toBeInViewport({ ratio: 1 });
      await fits(page);

      // Reading down the left column, the chart stays put.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect(chart).toBeInViewport({ ratio: 1 });
      await fits(page);
    });
  });
}

test.describe("with an MCP client on a phone, 390 × 844", () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

  test("US11-S4: the activity banner fits and is red at night", async ({ page, request }) => {
    let reads = 0;
    await page.route("**/api/activity", async (route) => {
      reads++;
      await route.fulfill({ json: { activity: reads === 1 ? [] : [A2] } });
    });
    await aim(request, "M42");
    await open(page, true);
    const banner = page.getByRole("region", { name: "MCP activity", exact: true });
    await expect(banner).toBeVisible({ timeout: 15_000 });
    await expect(banner).toContainText("An MCP client started a GoTo to M42");
    await expect(banner.getByRole("button", { name: "Close", exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await fits(page);
    expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
  });
});

test.describe("aimed by Track on a laptop, 1440 × 900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("US11-S5: the rows rank as the console ranks them", async ({ page, request }) => {
    test.setTimeout(180_000);
    await aimByTrack(request);
    // Only the browser's clock is fixed; the real server keeps its own. This saved
    // capture is for 40 N, 75 W on 2026-01-16 at 02:00 UT.
    await page.clock.setFixedTime(new Date(similarM42.observer.time * 1000));
    const response = page.waitForResponse((r) => {
      const url = new URL(r.url());
      return url.pathname === "/api/similar" && url.searchParams.get("lat") === "40";
    });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const ranked = await response;
    expect(ranked.status()).toBe(200);
    expect(new URL(ranked.url()).searchParams.get("lon")).toBe("-75");
    const report = (await ranked.json()) as SimilarReport;
    expect(report.observer).toEqual(similarM42.observer);
    expect(report.reference.id).toBe("M42");
    const expectedIds = [...similarM42.suggestions.map((s) => s.id), "M16"];
    expect(report.suggestions.map((s) => s.id)).toEqual(expectedIds);
    for (const [i, saved] of similarM42.suggestions.entries()) {
      expect(report.suggestions[i]!.up).toBe(saved.up);
      expect(report.suggestions[i]!.alt_deg).toBeCloseTo(saved.alt_deg, 6); // ±0.000001°
    }

    const next = page.getByRole("region", { name: "What to look at next", exact: true });
    const suggestions = next
      .getByRole("heading", { name: "Like M42: other diffuse nebulae", exact: true })
      .locator("..");
    const rows = suggestions.getByRole("listitem");
    await expect(rows).toHaveCount(expectedIds.length);
    for (const [i, id] of expectedIds.entries()) {
      await expect(rows.nth(i).locator("span.italic")).toHaveText(id);
      await expect(rows.nth(i)).toContainText(i === 0 ? "47° up" : "below 15°");
      await expect(
        rows.nth(i).getByRole("button", { name: i === 0 ? `GoTo ${id}` : `Choose ${id}`, exact: true }),
      ).toBeVisible();
    }
    await expect(suggestions.getByRole("button", { name: "Set your site" })).toHaveCount(0);
  });
});

for (const [width, height] of [
  [448, 838],
  [390, 844],
  [412, 915],
] as const) {
  test.describe(`with no target on a phone, ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: 2 });

    test("US11-S6: Pointing and the chart fit the first screen", async ({ page, request }) => {
      await aim(request, null);
      await open(page);
      const pointing = page.getByRole("region", { name: "Pointing", exact: true });
      const heading = pointing.getByRole("heading", { level: 1 });
      const chart = page.getByRole("img", { name: /^Chart of/ });
      const pages = page.getByRole("navigation", { name: "Pages" });
      let bottom = 0;
      for (const locator of [heading, chart]) {
        await expect(locator).toBeInViewport({ ratio: 1 });
        const bounds = await box(locator);
        expect(bounds.width).toBeGreaterThan(0);
        expect(bounds.height).toBeGreaterThan(0);
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
        expect(bounds.y).toBeGreaterThanOrEqual(bottom);
        bottom = bounds.y + bounds.height;
        expect(bottom).toBeLessThanOrEqual(height);
      }
      const layers = page.getByRole("button", { name: "Layers", exact: true });
      await expect(layers).toBeInViewport({ ratio: 1 });
      inside(await box(layers), await box(chart));
      expect((await box(chart)).y + (await box(chart)).height).toBeLessThanOrEqual((await box(pages)).y);
      await expect(page.getByRole("region", { name: /^Target/ })).toHaveCount(0);
      await fits(page);
    });
  });
}
