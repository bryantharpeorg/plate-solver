// A night at the eyepiece: lined up on one star, taken to what is asked for, stopped at a press whoever sent it off, and
// moved a little way with the arrows. The telescope is the simulated one, and only it knows where it really points.
import type { APIRequestContext, Page } from "@playwright/test";
import { button, expect, open, press, screen, sheet, tap, test, title } from "./screen";
import {
  apart,
  carry,
  chat,
  evening,
  EYEPIECE,
  linedUp,
  M42,
  onPoleStar,
  session,
  step,
  tell,
  truth,
} from "./telescope";

/** How large the finder camera's photos are. */
const [WIDE, HIGH] = [1456, 1088];
/** How much of the sky one of its pixels sees, in arcseconds: twelve degrees across the whole photo. */
const PIXEL = (2 * Math.tan((6 * Math.PI) / 180) * 180 * 3600) / Math.PI / WIDE;

interface Point {
  x: number;
  y: number;
}
const live = (page: Page) => page.getByRole("img", { name: "What the finder camera sees, live" });
/** Where on the screen a pixel of the finder camera's photo is. */
const onScreen = (page: Page, { x, y }: Point): Promise<Point> =>
  live(page).evaluate(
    (photo: HTMLElement, [across, down]) => {
      const it = photo.closest<HTMLElement>(".photo") ?? photo;
      const at = { x: across * it.offsetWidth, y: down * it.offsetHeight };
      const p = new DOMMatrix(getComputedStyle(it).transform).transformPoint(at);
      const window = it.closest(".window")!.getBoundingClientRect();
      return { x: window.left + p.x, y: window.top + p.y };
    },
    [x / WIDE, y / HIGH] as const,
  );
/** Whether the page shows a star just there, in the photo's own pixels. */
const starAt = (page: Page, at: Point): Promise<boolean> =>
  live(page).evaluate(
    (photo: HTMLElement, [wide, high, at]) => {
      const pen = new OffscreenCanvas(wide, high).getContext("2d", { willReadFrequently: true })!;
      pen.drawImage(photo.firstElementChild as HTMLCanvasElement, 0, 0, wide, high);
      const [reach, half] = [8, 6];
      const [left, top, size] = [
        Math.round(at.x) - reach - half,
        Math.round(at.y) - reach - half,
        2 * (reach + half) + 1,
      ];
      const { data } = pen.getImageData(left, top, size, size);
      // The middle of the one with the most light, so near to it.
      let [most, away] = [0, Infinity];
      for (let y = half; y < size - half; y += 1)
        for (let x = half; x < size - half; x += 1) {
          if (data[4 * (y * size + x)]! < 200) continue;
          let [all, right, down] = [0, 0, 0];
          for (let dy = -half; dy <= half; dy += 1)
            for (let dx = -half; dx <= half; dx += 1) {
              const light = data[4 * ((y + dy) * size + x + dx)]!;
              [all, right, down] = [all + light, right + light * dx, down + light * dy];
            }
          if (all > most) [most, away] = [all, Math.hypot(left + x + right / all - at.x, top + y + down / all - at.y)];
        }
      return away < 3;
    },
    [WIDE, HIGH, at] as const,
  );

const moving = async (request: APIRequestContext) => (await session(request)).mount?.moving;
/** How far it has really moved since, in arcseconds, by its height and direction: the sky goes on turning. */
async function moved(request: APIRequestContext, since: { alt: number; az: number }) {
  const { alt, az } = (await truth(request)).eyepiece;
  return apart({ ra: az, dec: alt }, { ra: since.az, dec: since.alt });
}

test("a tap on the star in the eyepiece lines it up", async ({ page, request }) => {
  test.setTimeout(120_000);
  await evening(request, "visual");
  await tell(request, "post", "/api/setup/reset", { what: "aim_point" });
  await onPoleStar(request);
  await open(page, "/#start");
  await expect(title(page)).toHaveText("Everything's up");
  await screen(page, "the start of a night at the eyepiece");
  await press(page, "Line up the eyepiece");
  await expect(title(page)).toHaveText("Line up the eyepiece");
  // So does a link that somebody has kept for all that comes before a night, for as long as this is due.
  await open(page, "/setup");
  await expect(title(page)).toHaveText("Line up the eyepiece");
  await expect(live(page)).toBeVisible();
  // Once the photo on the page is of that place. A finger may land a little beside the star.
  await expect.poll(() => starAt(page, EYEPIECE)).toBe(true);
  await screen(page, "lining up the eyepiece");
  const { x, y } = await onScreen(page, { x: EYEPIECE.x + 6, y: EYEPIECE.y });
  await page.touchscreen.tap(x, y);
  await expect(title(page)).toHaveText("This star?");
  await screen(page, "the star that was tapped");
  await press(page, "Line up on this star");
  await expect.poll(() => step(request, "line_up")).toBe("done");
  const { aim } = await session(request);
  expect(Math.abs(aim!.x - EYEPIECE.x)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(aim!.y - EYEPIECE.y)).toBeLessThanOrEqual(0.5);
  await expect
    .poll(async () => {
      const { ra_deg, dec_deg } = (await session(request)).pointing!;
      return apart({ ra: ra_deg, dec: dec_deg }, (await truth(request)).eyepiece);
    })
    .toBeLessThan(30);
  await open(page, "/setup");
  await expect(title(page)).toHaveText("Everything's up");
});

test("a link to a target opens that one, whatever is best tonight", async ({ page, request }) => {
  await evening(request, "visual");
  await linedUp(request);
  for (const [id, name] of [
    ["M42", "Orion Nebula M42"],
    ["M31", "Andromeda Galaxy M31"],
  ]) {
    await open(page, `/new.html#choose/${id}`);
    await expect(title(page)).toHaveText(name!);
  }
});

test("it finds what is asked for, mending its way by what it sees, and the arrows move it on", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await evening(request, "visual");
  await linedUp(request);
  await carry(request, { alt_deg: 43, az_deg: 150 });
  await open(page, "/#choose");
  await tap(page, /^Search/);
  const wanted = page.getByRole("searchbox");
  await wanted.fill("jupiter");
  await expect(title(page)).toHaveText("Jupiter");
  await wanted.fill("orion neb");
  await expect(title(page)).toHaveText(/M42$/);
  await screen(page, "searching for a target");
  expect(apart((await truth(request)).eyepiece, M42)).toBeGreaterThan(3600);
  // The telescope is knocked while it looks where it has landed, so there is something to mend.
  const knocked = (async () => {
    await expect
      .poll(async () => (await session(request)).goto?.state, { timeout: 60_000, intervals: [25] })
      .toBe("solving");
    await tell(request, "post", "/api/sim/telescope", { turn_deg: 0.15, tilt_deg: 0 });
  })();
  /** Every title there has been. */
  await page.evaluate(() => {
    const said = ((window as { said?: string[] }).said = [] as string[]);
    new MutationObserver(() => {
      const now = document.querySelector("h1")!.textContent!;
      if (said.at(-1) !== now) said.push(now);
    }).observe(document.querySelector("h1")!.closest(".sheet")!, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  await press(page, "Go to M42");
  await expect(title(page)).toHaveText("Moving to M42");
  await expect(button(page, "Stop the telescope")).toBeVisible();
  await knocked;
  await expect.poll(async () => (await session(request)).goto?.state, { timeout: 120_000 }).toBe("done");
  const { goto } = await session(request);
  expect(goto!.error_arcsec).toBeLessThan(60);
  expect(goto!.correction).toBeGreaterThanOrEqual(1);
  expect(goto!.correction).toBeLessThanOrEqual(5);
  expect(apart((await truth(request)).eyepiece, M42)).toBeLessThan(60);
  await expect(title(page)).toHaveText("Orion Nebula M42");
  const said = await page.evaluate(() => (window as { said?: string[] }).said!);
  expect(said).toEqual(expect.arrayContaining(["Checking where it landed", "Centring M42"]));
  await screen(page, "at the eyepiece");

  // Up is up, and what lies under the ring goes down for it: here that is the star in the middle of M42, once the photo
  // on the page is one of there. A step of the bigger ones is 4′.
  await expect.poll(() => starAt(page, EYEPIECE)).toBe(true);
  const from = (await truth(request)).eyepiece;
  const lower = { x: EYEPIECE.x, y: EYEPIECE.y + 720 / PIXEL };
  expect(await starAt(page, lower)).toBe(false);
  await tap(page, "Bigger steps");
  for (let i = 0; i < 3; i += 1) await tap(page, "Move up");
  /** How far up it has come. On its way it goes a little below that first, as it does at the end of every move. */
  const gone = async () => {
    const { eyepiece } = await truth(request);
    return Math.sign(eyepiece.alt - from.alt) * apart(eyepiece, from);
  };
  await expect.poll(async () => Math.abs((await gone()) - 720), { timeout: 60_000 }).toBeLessThan(15);
  await expect.poll(() => starAt(page, lower)).toBe(true);
  await screen(page, "moved a little way");
  expect(Math.abs((await gone()) - 720)).toBeLessThan(15);
  expect((await session(request)).track?.state).toBe("tracking");

  // Where nothing is followed the sky is held first, or it would have drifted away before the step is made.
  await tap(page, "Smaller steps");
  await tap(page, "Stop following");
  await expect(title(page)).toHaveText("Not following M42");
  const loose = (await truth(request)).eyepiece;
  await tap(page, "Move left");
  await expect(title(page)).toHaveText("Holding this spot");
  await expect
    .poll(async () => {
      const { alt, az } = (await truth(request)).eyepiece;
      return (loose.az - az) * Math.cos((alt * Math.PI) / 180) * 3600;
    })
    .toBeGreaterThan(5);
});

test("Stop halts it at once, also when the chat has sent it off", async ({ page, request }) => {
  test.setTimeout(120_000);
  /** It stands still within three seconds, and goes on standing still. */
  const halted = async () => {
    await expect.poll(() => moving(request), { timeout: 3000, intervals: [50] }).toBe(false);
    expect((await session(request)).goto).toMatchObject({ state: "halted", reason: "the observer stopped it" });
    const rest = (await truth(request)).eyepiece;
    await page.waitForTimeout(1500);
    expect(await moved(request, rest)).toBeLessThan(1e-4);
    expect(await moving(request)).toBe(false);
  };
  await evening(request, "visual");
  await linedUp(request);
  await open(page, "/#choose");
  // Whichever of the two is a long way from here, so that there is time to look at everything.
  const before = (await truth(request)).eyepiece;
  const [id, name] = before.az > 230 ? (["M42", /^Orion Nebula/] as const) : (["M31", /^Andromeda Galaxy/] as const);
  await tap(page, name);
  await press(page, `Go to ${id}`);
  await expect(title(page)).toHaveText(`Moving to ${id}`);
  await expect.poll(() => moved(request, before)).toBeGreaterThan(60);
  await screen(page, "on its way");
  await tap(page, "Stop the telescope");
  await halted();
  await expect(title(page)).toHaveText("Stopped");
  await screen(page, "stopped");

  const there = (await truth(request)).eyepiece;
  expect(await chat(request, "goto_target")).toEqual({ started: true });
  await expect(page.locator(".say")).toContainText("Asked for in the chat.", { timeout: 1000 });
  await expect(button(page, "Stop the telescope")).toHaveCount(1);
  await expect.poll(() => moved(request, there)).toBeGreaterThan(60);
  await tap(page, "Stop the telescope");
  await halted();
  await expect(title(page)).toHaveText("Stopped");
  await expect(page.locator(".say")).not.toContainText("Asked for in the chat.");
});

test("the finder camera is focused by the figure it shows", async ({ page, request }) => {
  test.setTimeout(120_000);
  await evening(request, "visual");
  const turn = (focus_error: number) => tell(request, "post", "/api/sim/finder-focus", { focus_error });
  /** The big figure. Of stars that are too soft for the console the page itself says about how wide they are. */
  const figure = async () => Number(/[\d.]+/.exec((await page.locator(".figure").getAttribute("aria-label")) ?? ""));
  await open(page, "/tools");
  const finder = sheet(page, "Finder camera");
  await expect(finder).toBeVisible();
  await screen(page, "the finder camera's page");
  await finder.getByRole("button", { name: /^Focus it/ }).tap();
  await expect.poll(figure, { timeout: 30_000 }).toBeGreaterThan(0);
  const sharp = await figure();
  await turn(6);
  await expect.poll(figure).toBeGreaterThan(1.5 * sharp);
  await screen(page, "the finder camera out of focus");
  // The same link leads to that now.
  await open(page, "/tools");
  await expect(finder).toBeHidden();
  await expect.poll(figure).toBeGreaterThan(1.5 * sharp);
  await turn(0);
  await expect.poll(figure).toBeLessThan(1.2 * sharp);
  await press(page, /^(Done|Stop focusing)$/);
  await expect
    .poll(async () => (await (await request.get("/api/finder-camera/focus")).json()).focus?.state)
    .toBe("ended");
});
