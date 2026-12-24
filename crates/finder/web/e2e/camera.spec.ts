// A night with the camera, from a console that nobody has used before to a photograph that is done. The telescope is the
// simulated one, everything else is real. What a test needs of the night it asks the console for itself.
import type { Locator, Page } from "@playwright/test";
import type { ImagingView } from "../src/api";
import { button, expect, offRed, open, press, screen, sheet, tap, test, title } from "./screen";
import { apart, camera, carry, evening, M42, MIDDLE, proven, session, tell, truth, type Place } from "./telescope";

/** An hour as the page writes it, for people in New York. */
const clock = (time: number) =>
  new Date(time * 1000)
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })
    .replace(/\s/, " ");

test("the first evening: it asks what it has to know, and the laptop knows it, too", async ({
  page,
  browser,
  baseURL,
  request,
}) => {
  test.setTimeout(120_000);
  await open(page);
  await expect(title(page)).toHaveText("What's in the focuser?");
  await screen(page, "what is in the focuser");
  await tap(page, /^A camera/);
  await expect(title(page)).toHaveText("Where are you observing from?");
  await screen(page, "where from");
  await page.getByLabel("Latitude").fill("40");
  await page.getByLabel("Longitude").fill("75 W");
  await press(page, "Save this place");
  await expect(title(page)).toHaveText("Everything's up", { timeout: 60_000 });
  await expect(page.locator(".act button")).toHaveText("Focus the camera");
  await screen(page, "the start of a night");

  // It is the console that keeps it, and everybody asks there.
  expect((await session(request)).site).toEqual({ lat_deg: 40, lon_deg: -75 });
  const laptop = await browser.newContext({ baseURL, viewport: { width: 1368, height: 912 }, hasTouch: true });
  try {
    const other = await laptop.newPage();
    await open(other);
    await expect(title(other)).toHaveText("Everything's up");
    await tap(other, "More");
    await tap(other, /^Mount/);
    await tap(other, /^Place/);
    await expect(sheet(other, "Place").getByLabel("Latitude")).toHaveValue("40 N");
    await expect(sheet(other, "Place").getByLabel("Longitude")).toHaveValue("75 W");
    expect(await other.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/site|place|lat|lon/i);
  } finally {
    await laptop.close();
  }
});

test("a star up close follows the focuser, and says when it is as small as it gets", async ({ page, request }) => {
  test.setTimeout(180_000);
  await evening(request, "imaging");
  // In the middle stands Saiph, bright and all by itself, and it goes on rising for as long as this night lasts.
  await carry(request, { alt_deg: 38, az_deg: 155 }, { eyepiece_on_star: true });
  /** How wide the star is, in pixels, by the big figure on the page. */
  const wide = async () => parseFloat((await page.getByLabel(/pixels wide$/).getAttribute("aria-label")) ?? "");
  const turn = (focus_error: number) => tell(request, "post", "/api/sim/focus", { focus_error });
  await turn(8);
  await open(page, "/#focus");
  await tap(page, /^(Start focusing|Focus again)$/);
  await expect.poll(wide, { timeout: 60_000 }).toBeGreaterThan(12);
  await expect(page.getByRole("img", { name: "The star being focused, close up" })).toBeVisible();
  await screen(page, "a star that is not sharp");
  // A link that somebody has kept for the camera leads to whatever it is doing.
  await open(page, "/imaging");
  await expect.poll(wide).toBeGreaterThan(12);
  await turn(0);
  await expect.poll(wide).toBeLessThan(6);
  // The air makes the star swing, so it takes some photos to know how small it gets.
  const seen = async () => (await camera(request)).focus!.aid!.readings;
  const enough = (await seen()) + 10;
  await expect.poll(seen, { timeout: 30_000 }).toBeGreaterThan(enough);
  // Beyond it the page says how far back to go.
  await turn(-8);
  await expect(title(page)).toHaveText(/^Back to \d\.\d px$/);
  const best = parseFloat((await title(page).textContent())!.replace("Back to ", ""));
  expect(Math.abs(best - (await camera(request)).focus!.aid!.star!.best_px!)).toBeLessThan(0.5);
  await expect.poll(wide).toBeGreaterThan(12);
  await turn(0);
  await expect(title(page)).toHaveText("In focus");
  expect(await wide()).toBeLessThan(best + 1);
  await screen(page, "in focus");
  await press(page, "Done");
  await expect(title(page)).toHaveText("One last look over the whole field");
  await expect(page.locator(".act button")).toHaveText("Choose a target", { timeout: 60_000 });
  expect((await camera(request)).focus?.record?.tonight).toBeDefined();
});

interface Point {
  x: number;
  y: number;
}
/** A picture is there once it has a size. */
const shown = (picture: Locator) =>
  expect.poll(() => picture.evaluate((it: HTMLImageElement) => it.naturalWidth)).toBeGreaterThan(0);
/** What the camera sees, as it lies in the window. */
const photo = (page: Page) => page.getByRole("img", { name: "What the camera sees", exact: true });
/** Where in the window the middle of the photo is. */
const middle = (page: Page) =>
  photo(page).evaluate((it: HTMLElement): Point => {
    const { x, y } = new DOMMatrix(getComputedStyle(it).transform).transformPoint({
      x: it.offsetWidth / 2,
      y: it.offsetHeight / 2,
    });
    return { x, y };
  });
/** What of the sky is on the photo at one place in the window, by the console's own match of it. */
async function sky(page: Page, at: Point, { solve, frame }: ImagingView): Promise<Place> {
  const [right, down] = await photo(page).evaluate((it: HTMLElement, at) => {
    const p = new DOMMatrix(getComputedStyle(it).transform).inverse().transformPoint(at);
    return [p.x / it.offsetWidth - 0.5, p.y / it.offsetHeight - 0.5] as const;
  }, at);
  const [col, row] = [right * frame!.width!, down * frame!.height!];
  const rad = Math.PI / 180;
  const [xi, eta] = solve!.cd_deg!.map(([a, b]) => (a! * col + b! * row) * rad) as [number, number];
  const [ra, dec] = [solve!.ra_deg! * rad, solve!.dec_deg! * rad];
  const down1 = Math.cos(dec) - eta * Math.sin(dec);
  return {
    ra: (ra + Math.atan2(xi, down1)) / rad,
    dec: Math.atan2(Math.sin(dec) + eta * Math.cos(dec), Math.hypot(xi, down1)) / rad,
  };
}

/** One finger, put down on the picture, moved and lifted. */
async function finger(page: Page, from: Point, by: Point) {
  const hand = await page.context().newCDPSession(page);
  const at = (share: number) => [{ x: from.x + by.x * share, y: from.y + by.y * share }];
  await hand.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let share = 0.05; share <= 1; share += 0.05)
    await hand.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(share) });
  await hand.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("a photograph: there, framed with a finger, looked at up close, and over by itself", async ({ page, request }) => {
  test.setTimeout(300_000);
  await evening(request, "imaging");
  await proven(request);
  await open(page, "/#choose");
  await tap(page, /^Orion Nebula/);
  await press(page, "Choose M42");
  await expect(title(page)).toHaveText(/M42$/);
  await screen(page, "one target");
  await tap(page, "Go there first");
  await expect(title(page)).toHaveText("On M42", { timeout: 120_000 });
  await expect(page.locator(".say")).toContainText("Drag the picture to frame it.", { timeout: 60_000 });
  expect(apart((await truth(request)).eyepiece, M42)).toBeLessThan(60);
  await screen(page, "what the camera sees");

  // What a finger has brought to the middle is where the telescope goes then, and what it follows. Four of the photo's
  // pixels are 16 arcseconds.
  const [there, before] = [await middle(page), await camera(request)];
  await finger(page, { x: 200, y: 200 }, { x: 60, y: 90 });
  await expect(title(page)).toHaveText("Like this?");
  const moved = await middle(page);
  expect(moved.x - there.x).toBeGreaterThan(30);
  expect(moved.y - there.y).toBeGreaterThan(45);
  const wanted = await sky(page, there, before);
  await screen(page, "framed another way");
  await press(page, "Move it there");
  await expect(title(page)).toHaveText("M42, as you framed it", { timeout: 120_000 });
  const { target, track } = await session(request);
  const ordered = { ra: target!.ra_deg, dec: target!.dec_deg };
  expect(apart(ordered, wanted)).toBeLessThan(16);
  expect(apart(ordered, M42)).toBeGreaterThan(300);
  expect(track?.state).toBe("tracking");

  // An hour can be typed, to the minute. It ends by itself then.
  const until = page.getByLabel("Until what hour");
  await tap(page, /^Until it's low/);
  // The second tap of a double one opens no field.
  await expect(async () => {
    await tap(page, /^Until it's low/);
    await expect(until).toBeVisible({ timeout: 500 });
  }).toPass();
  const hour = clock(Math.ceil(((await session(request)).time! + 25) / 60) * 60);
  await until.fill(hour);
  await until.press("Enter");
  await expect(button(page, `Until ${hour}. Type another hour`)).toBeVisible();
  await press(page, /^Photograph/);
  // It begins as soon as the telescope stands still on that spot, and waits a minute for it at most.
  await expect(title(page)).toHaveText(/ left$/, { timeout: 90_000 });
  expect(apart((await truth(request)).eyepiece, ordered)).toBeLessThan(30);
  await expect(page.locator(".say")).toContainText(/^.* left\d+ photo/);
  await screen(page, "a photograph under way");

  // A photograph alone shows its colours in red light, and only while a finger rests on the button.
  await tap(page, "Look closer");
  const close = sheet(page, "The photo up close");
  await shown(close.locator("img"));
  await screen(page, "the photo up close");
  await button(page, "Hold for colour").hover();
  await page.mouse.down();
  expect(await offRed(page)).toBeGreaterThan(100);
  expect(await offRed(page, ".closer .photo")).toBe(0);
  await page.mouse.up();
  expect(await offRed(page)).toBe(0);
  await tap(page, "Close");

  await expect(title(page)).toHaveText("M42 is done", { timeout: 90_000 });
  const { stack } = await camera(request);
  expect(stack).toMatchObject({ state: "ended" });
  expect(stack!.stacked).toBeGreaterThan(1);
  await shown(page.locator(".window img").last());
  await screen(page, "a photograph that is done");
});

test("links that people have kept open what they are about", async ({ page, request }) => {
  test.setTimeout(180_000);
  await evening(request, "imaging");
  await proven(request);
  await tell(request, "put", "/api/session", { target: "M42" });
  await tell(request, "post", "/api/imaging/run", { duration_s: 3600 });
  await expect.poll(async () => (await camera(request)).run?.state, { timeout: 120_000 }).toBe("stacking");
  const photograph = () => expect(title(page)).toHaveText(/ left$/);
  const start = () => expect(title(page)).toHaveText("Everything's up");
  for (const [address, opens] of [
    ["/", photograph],
    ["/?pair_retry=1", photograph],
    ["/imaging", photograph],
    ["/start", start],
    ["/setup", start],
    ["/settings", () => expect(sheet(page, "More")).toBeVisible()],
    ["/tools", () => expect(sheet(page, "Finder camera")).toBeVisible()],
    ["/new.html#choose/M42", () => expect(title(page)).toHaveText("Orion Nebula M42")],
  ] as const)
    await test.step(address, async () => {
      await open(page, address);
      await opens();
      // Whatever it was opened with, the page has one address.
      expect(new URL(page.url()).pathname).toBe("/");
    });
});

test("everything behind the dots fits, and is red", async ({ page, request }) => {
  test.setTimeout(120_000);
  await evening(request, "imaging");
  await proven(request);
  await open(page);
  await tap(page, "More");
  await screen(page, "behind the dots");
  for (const [part, ...pages] of [
    ["Telescope computer"],
    ["Mount", "Place", "I moved the base"],
    ["Finder camera", "Record"],
    ["Camera", "Each photo", "I changed the optics"],
  ] as const) {
    await tap(page, new RegExp(`^${part}`));
    await screen(page, part);
    for (const name of pages) {
      await tap(page, new RegExp(`^${name}`));
      await screen(page, `${part}: ${name}`);
      await page.keyboard.press("Escape");
    }
    await page.keyboard.press("Escape");
  }
  await tap(page, /^Camera/);
  await tap(page, /^Darks and flats/);
  await screen(page, "darks and flats");
});

test("when no more pictures come from the finder the page says so, and only for as long", async ({ page, request }) => {
  test.setTimeout(120_000);
  await evening(request, "imaging");
  await open(page, "/start");
  await expect(title(page)).toHaveText("Everything's up");
  await tell(request, "post", "/api/sim/frames", { running: false });
  // The last one is still there. How old it is stands beside it.
  await expect(page.locator(".plate")).toHaveText(/^Finder camera, \d+ s ago/, { timeout: 30_000 });
  await expect(title(page)).toHaveText("No pictures from the finder", { timeout: 30_000 });
  await screen(page, "no pictures from the finder");
  await tell(request, "post", "/api/sim/frames", { running: true });
  await expect(title(page)).toHaveText("Everything's up");
  await expect(page.locator(".plate")).not.toContainText("ago");
});

test("it swings across the sky when it may, and knows then how its base leans", async ({ page, request }) => {
  test.setTimeout(120_000);
  await evening(request, "imaging");
  await carry(request, { alt_deg: 43, az_deg: 150 });
  expect((await session(request)).model).not.toHaveProperty("base_tilt");
  const before = (await truth(request)).eyepiece;
  await open(page);
  const mount = async () => {
    await tap(page, "More");
    await tap(page, /^Mount/);
    return button(page, /^Sharpen GoTo/);
  };
  await (await mount()).tap();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Swing across the sky?" })).toBeVisible();
  await screen(page, "asking before it swings");
  await tap(page, "Swing");
  await expect(title(page)).toHaveText("Moving across the sky");
  await expect(button(page, "Stop the telescope")).toBeVisible();
  await expect.poll(async () => (await session(request)).goto?.state, { timeout: 60_000 }).toBe("done");
  expect(apart((await truth(request)).eyepiece, before)).toBeGreaterThan(20 * 3600);
  const { model, mount: motors } = await session(request);
  expect(model!.syncs).toBeGreaterThan(1);
  expect(motors!.moving).toBe(false);
  await expect(await mount()).toContainText(`The base leans ${Number(model!.base_tilt!.deg.toFixed(1))}°.`);
  await screen(page, "how the base leans");
});

test("the finder's screws are turned until it looks where the camera does", async ({ page, request }) => {
  test.setTimeout(120_000);
  await evening(request, "imaging");
  await proven(request);
  await open(page, "/tools");
  await tap(page, /^Line up the finder/);
  const lining = sheet(page, "Line up the finder");
  await expect(lining.getByRole("heading")).toHaveText(/ apart$/);
  await screen(page, "the finder looks beside the camera");
  await tell(request, "post", "/api/sim/ring-screws", { eyepiece_px: MIDDLE });
  await expect(lining.getByRole("heading")).toHaveText("They meet");
  await screen(page, "the finder looks where the camera does");
  await tap(page, "Done");
  await expect.poll(async () => (await camera(request)).align?.state).toBe("ended");
});
