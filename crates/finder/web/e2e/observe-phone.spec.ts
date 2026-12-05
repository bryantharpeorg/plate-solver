// Oracles: US6-S5/S6, the saved 4:3 finder frame, and FR-048/049.
// All geometry allows at most 1 CSS px; off-red pixels and overflow allow none.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { enableNight, fits, offRed } from "./frame";

test.use({ viewport: { width: 448, height: 838 } });

async function box(locator: Locator) {
  const bounds = await locator.boundingBox();
  expect(bounds).not.toBeNull();
  return bounds!;
}

async function open(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("finder.night", "false");
    localStorage.setItem("finder.frame", JSON.stringify("jan1_g90_e100ms.jpg"));
    localStorage.setItem("finder.site", JSON.stringify({ lat: 40, lon: -75 }));
  });
  await page.goto("/tools");
  await expect(page.getByRole("region", { name: "Testing", exact: true }).getByText(/stars matched/)).toBeVisible({
    timeout: 30_000,
  });
  await page.evaluate(() => document.fonts.ready);
}

function inside(inner: Awaited<ReturnType<typeof box>>, outer: Awaited<ReturnType<typeof box>>) {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - 1);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - 1);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height + 1);
}

test("US6-S5: Testing, scrolled to, keeps the shorter card, 4:3 chart and Layers above Pages", async ({ page }) => {
  await open(page);
  const card = page
    .getByRole("region", { name: "Testing", exact: true })
    .getByRole("region", { name: "Taurus", exact: true });
  await card.evaluate((element) => {
    element.scrollIntoView();
    // scrollIntoView honours the page's sticky-header padding; this check names
    // the viewport's physical top, so complete that scroll explicitly.
    window.scrollBy(0, element.getBoundingClientRect().top);
  });
  expect(Math.abs((await box(card)).y)).toBeLessThanOrEqual(1);
  const testing = page.getByRole("region", { name: "Testing", exact: true });
  const chart = testing.getByRole("img", { name: /^Chart of/ });
  const layers = testing.getByRole("button", { name: "Layers", exact: true });
  const pages = await box(page.getByRole("navigation", { name: "Pages" }));
  for (const locator of [testing.getByRole("region", { name: "Taurus", exact: true }), chart, layers]) {
    await expect(locator).toBeInViewport({ ratio: 1 });
    const bounds = await box(locator);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(pages.y);
  }
  inside(await box(layers), await box(chart));
  await expect(layers).toHaveAttribute("aria-expanded", "false");
  for (const text of [/^Field /, /^roll /, /^Solved in/])
    await expect(testing.getByRole("region", { name: "Taurus", exact: true }).getByText(text)).toBeHidden();
  await expect(page.getByRole("region", { name: "Testing", exact: true }).getByText(/stars matched/)).toBeVisible();
  await expect(testing.getByText(/RMS/)).toBeVisible();
  await expect(testing.getByRole("group", { name: "Show on the chart" })).toBeHidden();
  await fits(page);
});

test("US6-S6: Layers overlays the chart, toggles chips, closes with Escape, and stays red at night", async ({
  page,
}) => {
  await open(page);
  const testing = page.getByRole("region", { name: "Testing", exact: true });
  const chart = testing.getByRole("img", { name: /^Chart of/ });
  const layers = testing.getByRole("button", { name: "Layers", exact: true });
  const group = testing.getByRole("group", { name: "Show on the chart" });
  await chart.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const before = await box(chart);
  await layers.click();
  await expect(layers).toHaveAttribute("aria-expanded", "true");
  await expect(group).toBeVisible();
  expect(await layers.getAttribute("aria-controls")).toBe(await group.getAttribute("id"));
  inside(await box(group), before);
  const menu = await box(group);
  expect(menu.y + menu.height).toBeLessThanOrEqual((await box(page.getByRole("navigation", { name: "Pages" }))).y);
  await expect(group.getByRole("heading", { name: "Show on the chart", exact: true })).toBeVisible();
  const rows = await group.getByRole("button").all();
  expect(rows.length).toBeGreaterThan(0);
  const bounds = await Promise.all(rows.map(box));
  const widest = Math.max(...bounds.map((b) => b.width));
  for (const b of bounds) {
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(widest - b.width).toBeLessThanOrEqual(1);
  }
  const after = await box(chart);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.y + after.height - before.y - before.height)).toBeLessThanOrEqual(1);
  const centroids = group.getByRole("button", { name: /^Centroids/ });
  const pressed = await centroids.getAttribute("aria-pressed");
  await centroids.click();
  await expect(centroids).toHaveAttribute("aria-pressed", String(pressed !== "true"));
  await page.keyboard.press("Escape");
  await expect(group).toBeHidden();
  await expect(layers).toHaveAttribute("aria-expanded", "false");
  expect(await offRed(page, await page.screenshot({ animations: "disabled" }))).toBeGreaterThan(100_000);
  await enableNight(page);
  await layers.click();
  await expect(group).toBeVisible();
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
  await layers.click();
  await expect(group).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/tools");
  await expect(page.getByRole("region", { name: "Testing", exact: true }).getByText(/stars matched/)).toBeVisible({
    timeout: 30_000,
  });
  await expect(layers).toBeHidden();
  await expect(group).toBeVisible();
  await expect(testing.getByRole("region", { name: "Taurus", exact: true }).getByText(/^Field /)).toBeVisible();
  await expect(testing.getByText(/^Solved in/)).toBeVisible();
  await fits(page);
});
