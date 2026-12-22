// 095 US4-S6: a mosaic registered by phone on the simulate console, which has a solved imaging
// frame to space its panels by. The console's own answers are the oracle; the width is exact.
import { expect, test } from "@playwright/test";
import type { ImagingView } from "../src/api";
import { fits, setInBrowser } from "./plan";

test("US4-S6: a 2 by 1 mosaic of M42 is added at 390 by 844", async ({ page, request }) => {
  const empty = async () => expect((await request.put("/api/imaging/plan", { data: { items: [] } })).ok()).toBe(true);
  await empty();

  // Solve one imaging frame, which keeps the scale the panels are spaced by.
  const imaging = async (): Promise<ImagingView> => {
    const response = await request.get("/api/imaging");
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const track = await request.post("/api/track", { data: { on: false } });
  expect(track.ok(), await track.text()).toBe(true);
  await expect.poll(async () => (await imaging()).state, { timeout: 10_000 }).toBe("ready");
  const settings = await request.put("/api/imaging/settings", { data: { exposure_ms: 500 } });
  expect(settings.ok(), await settings.text()).toBe(true);
  const take = await request.post("/api/imaging/frame");
  expect(take.ok(), await take.text()).toBe(true);
  await expect.poll(async () => (await imaging()).frame?.state, { timeout: 10_000 }).toBe("saved");
  const solve = await request.post("/api/imaging/solve");
  expect(solve.ok(), await solve.text()).toBe(true);
  await expect.poll(async () => (await imaging()).solve?.state, { timeout: 10_000 }).toBe("solved");

  await page.setViewportSize({ width: 390, height: 844 });
  await setInBrowser(page, request);
  try {
    await page.getByRole("button", { name: "Imaging plan", exact: true }).click();
    const region = page.getByRole("region", { name: "Imaging plan", exact: true });
    await region.getByRole("textbox", { name: "Target", exact: true }).fill("M42");
    await region.getByRole("button", { name: "Mosaic", exact: true }).click();
    await region.getByRole("spinbutton", { name: "Columns", exact: true }).fill("2");
    await region.getByRole("spinbutton", { name: "Rows", exact: true }).fill("1");
    await expect(region.getByRole("group", { name: "Panels", exact: true }).getByRole("button")).toHaveCount(2);
    await region.getByRole("spinbutton", { name: "Minutes", exact: true }).fill("20");
    await fits(page);
    await region.getByRole("button", { name: "Add target", exact: true }).click();

    const table = region.getByRole("table", { name: "Targets", exact: true });
    await expect(table.getByText("M42 mosaic, 2 × 1", { exact: true })).toBeVisible();
    await expect(table.locator("tbody tr")).toHaveCount(1);
    const plan = await (await request.get("/api/imaging/plan")).json();
    expect(plan.items).toHaveLength(2);
    await fits(page);

    // The widest grid scrolls inside its own box; the page stays as wide as the phone.
    await region.getByRole("spinbutton", { name: "Columns", exact: true }).fill("20");
    const panels = region.getByRole("group", { name: "Panels", exact: true }).getByRole("button");
    await expect(panels).toHaveCount(20);
    const cell = (await panels.first().boundingBox())!;
    expect(cell.width).toBeGreaterThanOrEqual(44);
    expect(cell.height).toBeGreaterThanOrEqual(44);
    await fits(page);
  } finally {
    await empty();
  }
});
