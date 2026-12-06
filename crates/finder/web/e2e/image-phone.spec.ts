// US10-S1–S3. Oracles: spec 070's first-screen words and shared run fixtures,
// exact bounds against Pages (zero overlap), and 063's night pixel scanner.
import { expect, test } from "@playwright/test";
import {
  V_CENTRING,
  V_PAUSED,
  V_STACKING,
  V_ENDED,
  aboveBar,
  answerImaging,
  enableNight,
  fits,
  offRed,
  setInBrowser,
} from "./image";

const phones = [
  { width: 390, height: 844 },
  { width: 412, height: 915 },
];

test("US10-S1: ready holds Imaging, M42 and Start above the phone's page bar", async ({ page, request }) => {
  for (const viewport of phones) {
    await test.step(`${viewport.width} × ${viewport.height}`, async () => {
      await page.setViewportSize(viewport);
      await setInBrowser(page, request);
      await expect(page.getByRole("button", { name: "Camera & settings", exact: true })).toHaveAccessibleDescription(
        /^simulated imaging camera/,
      );
      await aboveBar(page, page.getByRole("heading", { name: "Imaging", level: 1, exact: true }));
      await aboveBar(page, page.getByRole("heading", { name: "M42 · Great Orion Nebula", level: 2, exact: true }));
      await aboveBar(page, page.getByRole("button", { name: "Start imaging run", exact: true }));
      await fits(page);
    });
  }
});

test("US10-S2: each run stage holds its first-screen actions and picture on both phones", async ({ page, request }) => {
  for (const viewport of phones) {
    await page.setViewportSize(viewport);
    await setInBrowser(page, request);
    for (const view of [V_CENTRING, V_PAUSED, V_STACKING, V_ENDED]) {
      await test.step(`${viewport.width} × ${viewport.height}, ${view.run!.state}`, async () => {
        await answerImaging(page, view);
        await page.reload();
        await page.evaluate(() => document.fonts.ready);
        const run = page.getByRole("region", { name: "Imaging run", exact: true });
        const figure = page.getByRole("figure", { name: "Stack picture", exact: true });
        const firstScreen =
          view === V_CENTRING
            ? [
                run.getByRole("list", { name: "Run stages", exact: true }),
                run.getByRole("button", { name: "Stop imaging run", exact: true }),
              ]
            : view === V_PAUSED
              ? [
                  run.getByRole("button", { name: "Check focus again", exact: true }),
                  run.getByRole("button", { name: "Go anyway", exact: true }),
                ]
              : view === V_STACKING
                ? [
                    figure.getByRole("img", { name: "Stack of 648 subs", exact: true }),
                    run.getByText("648 stacked · 12 dropped (not solved 8, soft 4)", { exact: true }),
                  ]
                : [run.getByRole("link", { name: "Save picture", exact: true })];
        await expect(firstScreen[0]!).toBeVisible();
        if (view === V_STACKING) {
          await expect.poll(() => firstScreen[0]!.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1236);
        }
        for (const element of firstScreen) await aboveBar(page, element);
        await fits(page);
      });
    }
  }
});

test("US10-S3: the phone stack is red by day and red at night as defined, with held colour", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await answerImaging(page, V_STACKING);
  await setInBrowser(page, request);
  const figure = page.getByRole("figure", { name: "Stack picture", exact: true });
  const image = figure.getByRole("img", { name: "Stack of 648 subs", exact: true });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1236);
  // specs/070-image-holds-the-run-first/spec.md, "User Scenarios & Testing",
  // "Above the page bar" definition, explicitly defines
  // "Red by day" and "red at night" as pixels off night red: more than 10,000
  // by day, none with Night mode on. These terms in US10-S3 name that pair of
  // scanner checks; daytime keeps DESIGN.md's paper and ink as the negative control.
  await test.step('"Red by day": more than 10,000 pixels off night red (spec 070 definition)', async () => {
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    await expect(page.getByRole("switch", { name: "Night mode: red and black", exact: true })).not.toBeChecked();
    const day = await page.screenshot({ fullPage: true, animations: "disabled" });
    expect(await offRed(page, day)).toBeGreaterThan(10_000);
  });
  await test.step('"Red at night": no pixels off night red (spec 070 definition)', async () => {
    await enableNight(page);
    const night = await page.screenshot({ fullPage: true, animations: "disabled" });
    expect(await offRed(page, night)).toBe(0);
  });
  const hold = figure.getByRole("button", { name: "Hold to see colour", exact: true });
  await hold.scrollIntoViewIfNeeded();
  const bounds = (await hold.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await expect(hold).toHaveAttribute("aria-pressed", "true");
  expect(await offRed(page, await figure.screenshot({ animations: "disabled" }))).toBeGreaterThan(0);
  expect(
    await offRed(
      page,
      await page.screenshot({ fullPage: true, mask: [image], maskColor: "#000000", animations: "disabled" }),
    ),
  ).toBe(0);
  await page.mouse.up();
  await expect(hold).toHaveAttribute("aria-pressed", "false");
  expect(await offRed(page, await figure.screenshot({ animations: "disabled" }))).toBe(0);
  expect(await offRed(page, await page.screenshot({ fullPage: true, animations: "disabled" }))).toBe(0);
});
