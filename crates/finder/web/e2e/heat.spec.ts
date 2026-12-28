// The dew heaters' heat, the whole way (099 US11-S7): a simulated box is plugged into the telescope's computer, somebody
// says what its heaters warm, heats the secondary mirror by hand, and gives it back. The console has the last word.
import type { APIRequestContext, Page } from "@playwright/test";
import type { Accessory } from "../src/api";
import { expect, open, screen, sheet, tap, test } from "./screen";

/** What the console says of the box: whether that runs by itself, and what each heater is called and how high it is. */
async function box(request: APIRequestContext) {
  const { accessories } = (await (await request.get("/api/accessories")).json()) as { accessories: Accessory[] };
  expect(accessories).toHaveLength(1);
  const { state, dew } = accessories[0]!;
  return [state, dew?.auto, dew?.heaters.map(({ name, percent }) => [name, percent])];
}
const pick = (page: Page, of: string, words: string) =>
  page.getByRole("group", { name: of }).getByRole("button", { name: words, exact: true });
const picked = (page: Page, of: string, words: string) =>
  expect(pick(page, of, words)).toHaveAttribute("aria-pressed", "true");

const AIR = "Air 4 °C, dew forms at 2 °C.";
const [ITSELF, BY_HAND] = ["They are on, as much as the air needs.", "By hand, until you set it back to automatic."];

test("somebody names both heaters, gives one of them full heat, and goes back to automatic", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const said = page.locator(".over h2 + p");
  const row = sheet(page, "More").getByRole("button", { name: /^Dew heaters/ });
  await open(page);
  await tap(page, "More");
  await expect(row).toContainText("New");
  await row.tap();

  // It is connected once the telescope has rested, and then it asks.
  await expect(said).toHaveText(`${ITSELF} ${AIR} What does each one warm?`, { timeout: 90_000 });
  expect(await box(request)).toEqual([
    "ready",
    true,
    [
      [undefined, 40],
      [undefined, 40],
    ],
  ]);
  await pick(page, "Socket A", "Secondary").tap();
  await expect(said).toHaveText(`${ITSELF} ${AIR}`);
  await picked(page, "Socket A", "Secondary");
  await picked(page, "Socket B", "Finder");
  const named = (a: number, b: number) => [
    ["Secondary mirror", a],
    ["Finder camera", b],
  ];
  expect(await box(request)).toEqual(["ready", true, named(40, 40)]);

  // To look at the levels sets none.
  await pick(page, "Heat", "By hand").tap();
  await expect(said).toHaveText(`Pick a level. Until then they stay automatic. ${AIR}`);
  await picked(page, "Secondary mirror", "40%");
  expect(await box(request)).toEqual(["ready", true, named(40, 40)]);

  await pick(page, "Secondary mirror", "Full").tap();
  await expect(said).toHaveText(`${BY_HAND} ${AIR}`);
  await picked(page, "Heat", "By hand");
  await picked(page, "Secondary mirror", "Full");
  await picked(page, "Finder camera", "40%");
  expect(await box(request)).toEqual(["ready", false, named(100, 40)]);
  await screen(page, "the heat, set by hand");
  await tap(page, "Done");
  await tap(page, "More");
  await expect(row).toHaveText(/^Dew heaters\s*By hand$/);
  await row.tap();
  await picked(page, "Secondary mirror", "Full");

  await pick(page, "Heat", "Automatic").tap();
  await expect(said).toHaveText(`${ITSELF} ${AIR}`);
  await picked(page, "Heat", "Automatic");
  await expect(page.getByRole("group", { name: "Secondary mirror" })).toHaveCount(0);
  await expect(page.locator(".over .settings > *").filter({ hasText: "Secondary mirror 40%" })).toBeVisible();
  expect(await box(request)).toEqual(["ready", true, named(40, 40)]);
  await screen(page, "the heat, back on automatic");
  await tap(page, "Done");
  await tap(page, "More");
  await expect(row).toHaveText(/^Dew heaters\s*Automatic, on$/);
});
