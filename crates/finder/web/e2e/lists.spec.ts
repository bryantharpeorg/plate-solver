// Nights of more than one target: made with a few taps, run from one to the next, and over by themselves. The telescope is
// the simulated one, everything else is real.
import type { APIRequestContext, Page } from "@playwright/test";
import { button, expect, open, press, screen, tap, test, title } from "./screen";
import { evening, plan, proven, tell } from "./telescope";

/**
 * Ten minutes is the least that the page gives a target. Elsewhere, as in the chat, it can be two photos. The page shows
 * what has become of the list, and only then can it be started here.
 */
async function shorten(page: Page, request: APIRequestContext, items: object[]) {
  const before = (await title(page).textContent())!;
  const two = items.map((it) => ({ ...it, subs: 2, keep_subs: true }));
  await tell(request, "put", "/api/imaging/plan", { items: two });
  await expect(title(page)).not.toHaveText(before);
}

/** What the console has to say of a night's list that has ended: how, and what came of each of its targets. */
async function result(request: APIRequestContext) {
  const { ended, items } = (await plan(request))!;
  return { ...ended, items: items.map((it) => [it.target, it.stacked_subs, it.done]) };
}

test("a list with a mosaic: both panels are photographed, and the telescope stays there", async ({ page, request }) => {
  test.setTimeout(300_000);
  await evening(request, "imaging");
  await proven(request);
  await open(page, "/#choose/M42");
  await tap(page, /^Mosaic/);
  await screen(page, "a mosaic");
  // As few panels as a mosaic can have.
  for (const less of ["One row less", "One column less"])
    while (await button(page, less).isEnabled()) await tap(page, less);
  await expect(page.locator(".plate")).toContainText("Mosaic of 2 panels, at least");
  await press(page, "Plan it for tonight");
  await expect(title(page)).toHaveText(/^M42 mosaic, until /);
  await screen(page, "a list with a mosaic");
  await tap(page, "Leave it");
  const { mosaic } = (await plan(request))!.mosaics![0]!.request;
  expect(mosaic).toMatchObject({ columns: 2, rows: 1 });
  await shorten(page, request, [{ target: "M42", mosaic }]);
  await press(page, "Start the night");
  await expect(title(page)).toHaveText(/M42, panel 1 of 2/, { timeout: 60_000 });
  await expect(title(page)).toHaveText(/panel 2 of 2/, { timeout: 120_000 });
  await expect(title(page)).toHaveText("The night is done", { timeout: 120_000 });
  expect(await result(request)).toMatchObject({ reason: "done", rested: false });
  await screen(page, "a mosaic that is done");
  // A phone that has seen neither of them come opens both all the same.
  await tap(page, /^M42 mosaic/);
  const panels = page.getByRole("group", { name: "Panels" }).getByRole("button");
  await expect(panels).toHaveCount(2);
  // Only where its words don't run into anything, and the panels are large enough for a finger.
  const [size, hint] = [page.viewportSize()!, page.getByText("Tap a panel to look closer.")];
  await expect(hint).toBeVisible();
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(hint).toBeHidden();
  await page.setViewportSize(size);
  // The console's own last picture is of the second.
  await tap(page, /^Panel 1 of 2, /);
  await expect(page.getByRole("dialog", { name: "The photo up close" })).toContainText(/^M42, panel 1 of 2, from /);
  await tap(page, "Close");
});

test("a list: made with a few taps, one taken off again, run, and put away by itself", async ({ page, request }) => {
  test.setTimeout(300_000);
  await evening(request, "imaging");
  await proven(request);
  await open(page, "/#choose");
  await tap(page, "Pick several");
  await tap(page, /^Orion Nebula/);
  await tap(page, /^Flame Nebula/);
  await tap(page, /^Pleiades/);
  await expect(title(page)).toHaveText("3 targets tonight");
  await screen(page, "picking several");
  await press(page, "Plan 3 targets");
  await expect(title(page)).toHaveText(/^3 targets, until /);
  await tap(page, /^Pleiades/);
  await screen(page, "tonight's list");
  await tap(page, "Remove");
  await expect(title(page)).toHaveText(/^2 targets, until /);
  await expect.poll(async () => (await plan(request))?.items.map((it) => it.target)).toEqual(["M42", "NGC 2024"]);
  await shorten(page, request, [{ target: "M42" }, { target: "NGC 2024" }]);
  await press(page, "Start the night");
  await expect(title(page)).toHaveText(/M42/, { timeout: 60_000 });
  await expect(title(page)).toHaveText(/NGC 2024/, { timeout: 120_000 });
  await expect(title(page)).toHaveText("Putting the telescope away", { timeout: 120_000 });
  await screen(page, "putting the telescope away");
  await expect(title(page)).toHaveText("The night is done", { timeout: 120_000 });
  expect(await result(request)).toMatchObject({
    reason: "done",
    rested: true,
    items: [
      ["M42", 2, true],
      ["NGC 2024", 2, true],
    ],
  });
  await screen(page, "a night that is done");
  await tap(page, /^M42/);
  await expect(page.getByRole("dialog", { name: "The photo up close" })).toContainText("Orion Nebula, M42, from ");
  await expect(page.getByRole("link", { name: "Save picture" })).toHaveAttribute("href", /^blob:/);
  await tap(page, "Close");
  await tap(page, /^More/);
  await tap(page, /^Telescope computer/);
  await tap(page, "Photographs");
  await expect(
    page
      .getByRole("dialog")
      .getByRole("button", { name: /^Flame Nebula/ })
      .first(),
  ).toBeVisible();
  await screen(page, "every photograph there is");
  await tap(page, "Done");
});
