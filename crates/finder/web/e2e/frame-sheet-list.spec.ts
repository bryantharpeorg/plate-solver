// Runs in the "setup" project (frame-*.spec.ts): its own console, which sets the visual kind.
// A long match list in the nonmodal target sheet scrolls fully above the page bar: its
// last row can be brought into view without sitting under the bar (a field-night finding).
// Oracles: the page bar's own box and the last row's box after scrolling; 1px rounding allowed.
import { expect, test } from "@playwright/test";
import { setKind } from "./frame";

for (const [width, height] of [
  [800, 900],
  [800, 400],
  [412, 915],
] as const) {
  test(`the sheet's last match clears the page bar at ${width} × ${height}`, async ({ page, request }) => {
    await setKind(request, "visual");
    await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.getByRole("button", { name: "Choose target", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Choose a target", exact: true });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("searchbox", { name: "Search catalog" }).fill("m");
    const rows = sheet.getByRole("list", { name: "Matching targets" }).getByRole("button");
    await expect(rows.nth(9)).toBeVisible();
    await sheet.evaluate(async (dialog) => {
      await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
    });
    const last = rows.last();
    await last.scrollIntoViewIfNeeded();
    const row = (await last.boundingBox())!;
    const bar = (await page.getByRole("navigation", { name: "Pages", exact: true }).boundingBox())!;
    expect(row.y + row.height).toBeLessThanOrEqual(bar.y + 1);
    const box = (await sheet.boundingBox())!;
    expect(row.y).toBeGreaterThanOrEqual(box.y);
  });
}
