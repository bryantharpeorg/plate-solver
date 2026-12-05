// The default server has no scope node: opening the console must leave no stream
// request in flight, including while the first five-second session poll runs.
import { expect, test } from "@playwright/test";

test("a console with no scope node opens no live stream and reaches network idle", async ({ page }) => {
  const streams: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/live") streams.push(request.url());
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole("heading", { name: "Start", level: 1, exact: true })).toBeVisible();
  await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Observe", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole("main").getByText("Waiting for the finder camera's first live solve.", { exact: true }),
  ).toBeVisible();
  const response = await page.request.get("/api/session");
  expect(response.ok()).toBe(true);
  expect((await response.json()).node).toBeUndefined();
  const setup = await page.request.get("/api/setup");
  expect(setup.ok()).toBe(true);
  expect((await setup.json()).setup.solving_at).toBeUndefined();
  await page.waitForResponse((r) => new URL(r.url()).pathname === "/api/session");
  await page.waitForLoadState("networkidle");
  expect(streams).toEqual([]);
});
