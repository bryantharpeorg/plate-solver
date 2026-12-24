// A console that knows no telescope yet, as on the first day: it opens quietly and needs nobody but itself, and a phone
// that it doesn't know has to give its code.
import { expect, open, screen, tap, test, title } from "./screen";
import { session, setup } from "./telescope";

test("it opens quietly, without a telescope and without any other host", async ({ page, request, baseURL }) => {
  const asked: URL[] = [];
  page.on("request", (it) => asked.push(new URL(it.url())));
  await open(page);
  await expect(title(page)).toHaveText("What's in the focuser?");
  await tap(page, /^A camera/);
  await expect(title(page)).toHaveText("Where is the telescope's computer?");
  await screen(page, "asking for the telescope's computer");
  // It goes on asking how things are, and between that it is quiet.
  await page.waitForResponse((answer) => new URL(answer.url()).pathname === "/api/session");
  await page.waitForLoadState("networkidle");
  expect(new Set(asked.map((it) => it.host))).toEqual(new Set([new URL(baseURL!).host]));
  expect(asked.filter((it) => it.pathname.startsWith("/api/live"))).toEqual([]);
  expect((await session(request)).node).toBeUndefined();
  expect((await setup(request)).solving_at).toBeUndefined();
  await tap(page, "More");
  await screen(page, "behind the dots, without a telescope");
  await tap(page, /^Telescope computer/);
  await screen(page, "a telescope's computer without an address");
  await tap(page, /^Its address or code has changed/);
  await screen(page, "its address");
});

test("the prompt that pairs a phone is red, and takes no other code", async ({ page }) => {
  expect((await page.goto("/pair"))!.status()).toBe(200);
  const heading = page.getByRole("heading", { name: "Pair with the finder console", exact: true });
  const code = page.getByLabel("Console token", { exact: true });
  const pair = page.getByRole("button", { name: "Pair", exact: true });
  await expect(heading).toBeVisible();
  await code.focus();
  // Every colour there is, whether anything shows it or not.
  const colours = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll("body, body *")]
      .flatMap((it) => {
        const { color, backgroundColor, borderTopColor, borderBottomColor, outlineColor, caretColor } =
          getComputedStyle(it);
        return [color, backgroundColor, borderTopColor, borderBottomColor, outlineColor, caretColor];
      })
      .filter((colour) => colour !== "rgba(0, 0, 0, 0)"),
  );
  expect(colours.length).toBeGreaterThan(10);
  for (const colour of colours) expect(colour).toMatch(/^rgba?\(\d+, 0, 0(, [\d.]+)?\)$/);
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(code).toHaveCSS("outline-color", "rgb(224, 0, 0)");
  await screen(page, "pairing a phone");
  for (const it of [code, pair]) expect((await it.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await code.fill("NOPE-NOPE-NOPE");
  await pair.tap();
  await expect(heading).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("That is not the console token.");
  await screen(page, "not its code");
});
