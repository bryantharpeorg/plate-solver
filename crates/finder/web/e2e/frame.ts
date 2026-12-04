import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import type { StatusView } from "../src/api";

// 063's routed statuses: group states, rather than row counts, decide the bar's density.
export const T3: { status: StatusView } = {
  status: {
    state: "down",
    summary: "2 up · 1 to look at · 2 down",
    up: 2,
    look: 1,
    down: 2,
    groups: [
      { name: "Scope node", state: "up", rows: [] },
      { name: "Mount", state: "up", rows: [] },
      { name: "Finder camera", state: "look", short: "setting out of range", rows: [] },
      { name: "Imaging camera", state: "down", short: "not found", rows: [] },
      { name: "MCP", state: "down", short: "off", rows: [] },
    ],
  },
};
export const T2: { status: StatusView } = {
  status: {
    ...T3.status,
    summary: "3 up · 1 to look at · 1 down",
    up: 3,
    down: 1,
    groups: [...T3.status.groups.slice(0, 4), { name: "MCP", state: "up", rows: [] }],
  },
};

/** Night ink is #e00000: allow two red rounding levels, and no green or blue. */
export async function offRed(page: Page, png: Buffer): Promise<number> {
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

/** FR-015: no horizontal scrolling, measured against the viewport itself. */
export async function fits(page: Page) {
  const { width, scrollWidth } = await page.evaluate(() => ({
    width: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(width);
}

export async function enableNight(page: Page) {
  const toggle = page.getByRole("switch", { name: "Night mode: red and black" });
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
}

export async function setKind(request: APIRequestContext, kind: "visual" | "imaging") {
  test.setTimeout(120_000);
  expect((await request.put("/api/setup/kind", { data: { kind } })).ok()).toBe(true);
  // The setup console is simulated and solves live from startup. About 30 s of
  // steady solves make tonight's solving evidence (FR-043); from US13 a fresh
  // tab opens a typed page only once that evidence is in (FR-042).
  await expect
    .poll(async () => (await (await request.get("/api/setup")).json()).setup.solving_at, { timeout: 60_000 })
    .toEqual(expect.any(Number));
}
