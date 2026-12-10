// The Centre block on the simulated console (057 US6-S5 and S6). Real finder --simulate, its
// API answers and rendered pixels: each imaging frame is taken and solved with the Imaging
// page's own buttons. Oracles: the answers and words the scenarios write out exactly, the
// session's own track, and DESIGN.md's #e00000 night ink. No responses are replaced. The
// session is put back as nudge.spec.ts puts it back.
import {
  expect,
  test,
  type APIRequestContext,
  type Locator,
  type Page,
  type Request,
  type Response,
} from "@playwright/test";
import type { ObservingSession } from "../src/api";

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });

async function session(request: APIRequestContext): Promise<ObservingSession> {
  const response = await request.get("/api/session");
  expect(response.ok()).toBe(true);
  return response.json();
}

async function post(request: APIRequestContext, path: string, data?: unknown) {
  const response = await request.post(path, { data });
  expect(response.ok(), await response.text()).toBe(true);
}

// 012's offRed helper, kept local because importing a spec would register its tests again.
// Zero green/blue; ink red (224) plus two rounding levels at most.
async function offRed(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const g = canvas.getContext("2d") as CanvasRenderingContext2D;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, canvas.width, canvas.height).data;
    let off = 0;
    for (let i = 0; i < d.length; i += 4) {
      if ((d[i] ?? 0) > 226 || (d[i + 1] ?? 0) > 0 || (d[i + 2] ?? 0) > 0) off++;
    }
    return off;
  }, png.toString("base64"));
}

const isCentreResponse = (response: Response) =>
  response.url().endsWith("/api/imaging/centre") && response.request().method() === "POST";
const isCentreRequest = (request: Request) =>
  request.url().endsWith("/api/imaging/centre") && request.method() === "POST";
const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Open the Imaging page by day and wait for the camera it relays. */
async function openImaging(page: Page) {
  await page.addInitScript(() => localStorage.setItem("finder.night", "false"));
  await page.goto("/imaging");
  const camera = page.getByRole("button", { name: "Camera & settings", exact: true });
  await expect(camera).toHaveAccessibleDescription("simulated imaging camera · 20.0 °C");
  await page.evaluate(() => document.fonts.ready);
}

/** The words a region's status reads now, or "" while it has none. */
async function statusOf(block: Locator): Promise<string> {
  return (await block.getByRole("status").allTextContents()).join("|");
}

/**
 * Take a frame with the Imaging frame's button and solve it with the Imaging solve's, reading
 * each region's status until it reads words other than before the click. Returns the solved id.
 */
async function takeAndSolve(page: Page): Promise<number> {
  const frame = region(page, "Imaging frame");
  const more = page.getByRole("button", { name: "More", exact: true });
  if ((await more.getAttribute("aria-expanded")) === "false") await more.click();
  const solving = region(page, "Imaging solve");

  const savedBefore = await statusOf(frame);
  await frame.getByRole("button", { name: "Take imaging frame" }).click();
  await expect
    .poll(
      async () => {
        const words = await statusOf(frame);
        return words !== savedBefore && words.startsWith("Saved ");
      },
      { timeout: 60_000 },
    )
    .toBe(true);

  const solvedBefore = await statusOf(solving);
  await solving.getByRole("button", { name: "Solve imaging frame" }).click();
  await expect
    .poll(
      async () => {
        const words = await statusOf(solving);
        return words !== solvedBefore && words.startsWith("Solved imaging frame ");
      },
      { timeout: 60_000 },
    )
    .toBe(true);
  const words = await statusOf(solving);
  return Number(/^Solved imaging frame (\d+):/.exec(words)?.[1]);
}

test.beforeAll(async ({ request }) => {
  await post(request, "/api/track", { on: false });
  const response = await request.put("/api/session", {
    data: {
      site: { lat_deg: 40, lon_deg: -75 },
      imaging_camera: { width_mm: 23.5, height_mm: 15.6, pitch_um: 3.76 },
      target: "M42",
      min_alt_deg: 15,
      camera_settings: { exposure_ms: 200, gain: 1 },
    },
  });
  expect(response.ok()).toBe(true);
  await post(request, "/api/sim/telescope", { alt_deg: 50, az_deg: 120 });
  await post(request, "/api/model/reset", { what: "night" });
  await post(request, "/api/sim/frames", { running: true });
  await expect.poll(async () => (await session(request)).model?.syncs, { timeout: 15_000 }).toBeGreaterThan(0);
});

test.beforeEach(async ({ page }) => {
  test.setTimeout(240_000);
  await openImaging(page);
});

test.afterEach(async ({ request }) => {
  await post(request, "/api/track", { on: false });
  // A session that never started Track has no track key at all: that is off too.
  await expect.poll(async () => (await session(request)).track?.state ?? "off").toBe("off");
  await expect.poll(async () => (await session(request)).mount?.moving).toBe(false);
});

test.afterAll(async ({ request }) => {
  await post(request, "/api/track", { on: false });
  const response = await request.put("/api/session", { data: { imaging_camera: null, target: null } });
  expect(response.ok()).toBe(true);
});

test("a solved frame centres M42, and a tap on its picture centres the tapped point (US6-S5)", async ({
  page,
  request,
}) => {
  // Calibrate through a whole-sensor solve with Track off, so this test
  // starts with its own aim rather than one left by an earlier browser test.
  // Two seconds spans several live finder frames for the relation's reading.
  const settings = await request.put("/api/imaging/settings", { data: { exposure_ms: 2000 } });
  expect(settings.ok(), await settings.text()).toBe(true);
  await takeAndSolve(page);
  expect((await session(request)).aim, "Track-off imaging solve did not calibrate the aim point").toBeDefined();
  await post(request, "/api/model/reset", { what: "night" });
  await expect.poll(async () => (await session(request)).model?.syncs).toBeGreaterThan(0);
  await post(request, "/api/track", { on: true });
  await expect.poll(async () => (await session(request)).track?.state, { timeout: 120_000 }).toBe("tracking");
  // Track's settle: a frame begun at once after Track turns on is refused as moved.
  await page.waitForTimeout(12_000);

  const centre = region(page, "Centre");
  // A frame that changes the aim cannot also centre. Use the latest of at
  // most three solves, stopping once a solve leaves the aim exactly unchanged.
  const first = await (async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const before = (await session(request)).aim;
      const frame = await takeAndSolve(page);
      const after = (await session(request)).aim;
      if (before && after && before.x === after.x && before.y === after.y && before.source === after.source)
        return frame;
    }
    throw new Error("Aim point did not settle within three imaging solves before Centre M42");
  })();
  await page
    .getByRole("list", { name: "Image tools", exact: true })
    .getByRole("button", { name: "Centre", exact: true, expanded: false })
    .click();
  const answered = page.waitForResponse(isCentreResponse);
  await centre.getByRole("button", { name: "Centre M42" }).click();
  const answer = await answered;
  expect(answer.status()).toBe(200);
  expect(await answer.json()).toMatchObject({ frame_id: first, moved: "track" });
  await expect(centre.getByRole("status")).toHaveText(
    "Centred M42 · Track holds it. Take another imaging frame to check.",
    { timeout: 20_000 },
  );
  expect((await session(request)).track?.state).toBe("tracking");

  // Twelve seconds of Track after the step, then a frame begun in them: a tap is then in reach.
  await page.waitForTimeout(12_000);
  const second = await takeAndSolve(page);
  expect(second).toBeGreaterThan(first);
  const picture = centre.getByRole("img", { name: `Solved imaging frame ${second}: tap a point to centre it` });
  await expect(picture).toBeVisible();
  const box = (await picture.boundingBox())!;

  const tapped = page.waitForRequest(isCentreRequest);
  const tapAnswered = page.waitForResponse(isCentreResponse);
  await picture.click({ position: { x: box.width / 4, y: box.height / 2 } });
  const body = (await tapped).postDataJSON() as Record<string, number>;
  expect(Object.keys(body).sort()).toEqual(["frame_id", "x", "y"]);
  expect(body.frame_id).toBe(second);
  expect(Math.abs(body.x! - 309)).toBeLessThanOrEqual(4);
  expect(Math.abs(body.y! - 411)).toBeLessThanOrEqual(4);
  expect((await tapAnswered).status()).toBe(200);
  await expect(centre.getByRole("status")).toHaveText(
    "Centred the tapped point · Track holds it. Take another imaging frame to check.",
    { timeout: 20_000 },
  );
  expect((await session(request)).track?.state).toBe("tracking");
});

test("the Centre block follows the red-only night rule with its picture shown (US6-S6)", async ({ page }) => {
  await takeAndSolve(page);
  await page
    .getByRole("list", { name: "Image tools", exact: true })
    .getByRole("button", { name: "Centre", exact: true, expanded: false })
    .click();
  const centre = region(page, "Centre");
  await expect(centre.getByRole("img", { name: /^Solved imaging frame \d+: tap a point to centre it$/ })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await offRed(page, await centre.screenshot({ animations: "disabled" }))).toBeGreaterThan(1_000);

  const night = page.getByRole("switch", { name: "Night mode: red and black" });
  await night.click();
  await expect(night).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
  await page.waitForTimeout(1500); // 012's allowance for the ink-in animation.
  expect(await offRed(page, await centre.screenshot({ animations: "disabled" }))).toBe(0);
});
