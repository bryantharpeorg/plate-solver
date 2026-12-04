// Oracle: 063 US20-S4/FR-008 and the live checklist's next step. Order and
// attributes are exact; overflow and off-red night pixels have zero tolerance.
import { expect, test } from "@playwright/test";
import { enableNight, fits, offRed, setKind } from "./frame";

test("US20-S4: Start fits a phone by day and in red-only night mode", async ({ page, request }, testInfo) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await setKind(request, "visual");
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
  await page.goto("/start");
  await expect(page.getByRole("heading", { name: "Start", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Visual session", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const response = await request.get("/api/setup");
  expect(response.ok()).toBe(true);
  const { setup } = await response.json();
  const checklist = page.getByRole("region", { name: "Setup checklist", exact: true });
  const steps = [
    ["equipment", "Equipment & site"],
    ["finder_focus", "Focus the finder camera"],
    ["first_solve", "First solve"],
    ["improve_goto", "Improve GoTo"],
    ["line_up", "Line up"],
  ] as const;
  let previous = -1;
  let expanded = 0;
  for (const [id, name] of steps) {
    const region = checklist.getByRole("region", { name, exact: true });
    const position = await region.evaluate((element) =>
      Array.from(document.querySelectorAll<Element>("section")).indexOf(element),
    );
    expect(position).toBeGreaterThan(previous);
    previous = position;
    const header = region.getByRole("button", { name, exact: true });
    await expect(header).toHaveAttribute("aria-expanded", String(id === setup.next));
    if ((await header.getAttribute("aria-expanded")) === "true") {
      expanded++;
      await expect(header).toHaveAccessibleDescription("Next");
    }
  }
  expect(expanded).toBe(1);
  const foot = page.getByRole("navigation", { name: "Start's foot", exact: true });
  await expect(foot.getByRole("link", { name: "Observe", exact: true })).toHaveAttribute("href", "/");
  await expect(foot.getByRole("link", { name: "Tools", exact: true })).toHaveAttribute("href", "/tools");
  await page.evaluate(() => document.fonts.ready);
  await fits(page);
  const day = await page.screenshot({
    path: testInfo.outputPath("start-day.png"),
    fullPage: true,
    animations: "disabled",
  });
  // The day edition is a negative control for the red-only scanner.
  expect(await offRed(page, day)).toBeGreaterThan(100_000);
  await enableNight(page);
  await fits(page);
  const night = await page.screenshot({
    path: testInfo.outputPath("start-night.png"),
    fullPage: true,
    animations: "disabled",
  });
  expect(await offRed(page, night)).toBe(0);
});
