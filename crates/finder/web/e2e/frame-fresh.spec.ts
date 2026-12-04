// US13-S8: the real checklist's solving_at admits typed pages in fresh tabs.
// The URL paths, headings and current-page attribute are exact (no tolerance).
import { expect, test } from "@playwright/test";
import { setKind } from "./frame";

test("US13-S8: fresh tabs open the requested page after tonight's evidence", async ({ context, request }) => {
  await setKind(request, "visual");
  for (const path of ["/", "/imaging"]) {
    const page = await context.newPage();
    try {
      await page.goto(path);
      if (path === "/") {
        await expect(
          page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Observe", exact: true }),
        ).toHaveAttribute("aria-current", "page");
      } else {
        await expect(page.getByRole("heading", { name: "Imaging", level: 1, exact: true })).toBeVisible();
      }
      expect(new URL(page.url()).pathname).toBe(path);
      await expect(page.getByRole("heading", { name: "Start", level: 1, exact: true })).toHaveCount(0);
    } finally {
      await page.close();
    }
  }
});
