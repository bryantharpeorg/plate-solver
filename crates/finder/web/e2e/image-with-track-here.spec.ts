// US14-S4: the simulate console's own here hold supplies the heading and status.
// Geometry permits no page-bar overlap; 063's scanner permits no off-red pixel.
import { expect, test } from "@playwright/test";
import type { ObservingSession } from "../src/api";
import { enableNight, fits, offRed } from "./frame";
import { aboveBar } from "./image";

test("US14-S4: Track here holds the finder pointing on both phones, by day and at night", async ({ page, request }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
  try {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 412, height: 915 },
    ]) {
      await test.step(`${viewport.width} × ${viewport.height}`, async () => {
        await page.setViewportSize(viewport);
        expect((await request.post("/api/track", { data: { on: false } })).ok()).toBe(true);
        expect(
          (
            await request.put("/api/session", {
              data: {
                site: { lat_deg: 40, lon_deg: -75 },
                target: null,
                min_alt_deg: 15,
                camera_settings: { exposure_ms: 200, gain: 1 },
              },
            })
          ).ok(),
        ).toBe(true);
        expect((await request.post("/api/sim/telescope", { data: { alt_deg: 50, az_deg: 120 } })).ok()).toBe(true);
        expect((await request.post("/api/sim/frames", { data: { running: true } })).ok()).toBe(true);
        await expect
          .poll(
            async () => {
              const response = await request.get("/api/session");
              expect(response.ok()).toBe(true);
              const session: ObservingSession = await response.json();
              return (session.model?.syncs ?? 0) > 0 && session.pointing?.source === "live";
            },
            { timeout: 60_000 },
          )
          .toBe(true);

        await page.goto("/imaging");
        await page.evaluate(() => document.fonts.ready);
        const button = page
          .getByRole("region", { name: "Stack", exact: true })
          .getByRole("button", { name: "Track here", exact: true });
        await button.scrollIntoViewIfNeeded();
        const box = (await button.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(0);
        await aboveBar(page, button);
        const tracking = page.waitForResponse(
          async (response) => {
            if (!response.url().endsWith("/api/session") || response.request().method() !== "GET" || !response.ok()) {
              return false;
            }
            const session: ObservingSession = await response.json();
            return session.track?.state === "tracking" && session.track.here !== undefined;
          },
          { timeout: 60_000 },
        );
        await button.click();
        const session: ObservingSession = await (await tracking).json();
        const here = session.track!.here!;
        await page.evaluate(() => window.scrollTo(0, 0));
        const target = page.getByRole("region", { name: "No target", exact: true });
        const heading = target.getByRole("heading", {
          level: 2,
          name: `No target · pointing at ${here.constellation.name}`,
          exact: true,
        });
        await aboveBar(page, heading);
        await expect(target.getByRole("region", { name: "Track", exact: true }).getByRole("status")).toHaveText(
          `Tracking ${here.ra_text} ${here.dec_text} · ${here.constellation.name}`,
        );
        await expect(page.getByRole("button", { name: "Track here", exact: true })).toHaveCount(0);
        await fits(page);
        if (viewport.width === 412) {
          expect(await offRed(page, await page.screenshot({ fullPage: true }))).toBeGreaterThan(10_000);
          await enableNight(page);
          expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
        }
      });
    }
  } finally {
    expect((await request.post("/api/track", { data: { on: false } })).ok()).toBe(true);
    await expect.poll(async () => (await (await request.get("/api/session")).json()).track?.state).toBe("off");
  }
});
