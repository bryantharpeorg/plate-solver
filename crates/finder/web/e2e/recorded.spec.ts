// The page on a phone, on recorded answers: what only a browser can tell. A tap that comes too soon after another,
// as the second of a double one does, must not press what has only just come to lie under it. And there has to be room
// for every button, at every moment of a night, also those that the simulated telescope is through with in a second.
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, misfits, offRed, pixels, screen, sheet, test } from "./screen";

const nights = JSON.parse(readFileSync(new URL("../src/test/nights.json", import.meta.url), "utf8"));

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

let opened = 0;
/** The page on a recorded night, a little different perhaps, and the orders it gives. */
async function open(page: Page, name: string, stage = "", change: object = {}) {
  const { session, setup, status, imaging, plan } = { ...nights[name], plan: null, ...change };
  const orders: string[] = [];
  await page.addInitScript((begun) => localStorage.setItem("finder.begun", begun), String(session.time));
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() !== "GET") orders.push(path);
    if (path === "/api/live") return route.fulfill({ contentType: "text/event-stream", body: "retry: 60000\n\n" });
    if (path.startsWith("/api/live/")) return route.fulfill({ status: 404 });
    if (path.startsWith("/api/setup")) return route.fulfill({ json: { setup } });
    if (path === "/api/status") return route.fulfill({ json: status });
    if (path === "/api/imaging/plan") return route.fulfill({ json: plan });
    if (path.startsWith("/api/imaging")) return route.fulfill({ json: imaging });
    if (path.startsWith("/api/finder-camera/focus")) return route.fulfill({ json: { focus: null } });
    if (path.startsWith("/api/targets")) return route.fulfill({ json: [] });
    return route.fulfill({ json: session });
  });
  const asked = ["setup", "status", "session", "imaging", "finder-camera/focus"].map((what) =>
    page.waitForResponse((answer) => new URL(answer.url()).pathname === `/api/${what}`),
  );
  // An address that differs in its last part alone would not open the page anew.
  await page.goto(`/?${(opened += 1)}${stage}`);
  // It fills up as the answers come, and only then does it look as it will.
  await Promise.all(asked);
  await page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn, 100))));
  return orders;
}

/**
 * One thing is pressed. How long after that a finger finds each of the others, in the middle of where it is, in
 * milliseconds: on a slow machine later than here, but never sooner. Buttons go by their words, the rest by its class.
 */
const ready = (page: Page, press: string, others: string[]) =>
  page.evaluate(
    ([press, others]) => {
      const named = (name: string) =>
        name.startsWith(".")
          ? document.querySelector<HTMLElement>(name)
          : [...document.querySelectorAll("button")].filter((b) => b.innerText.trim().startsWith(name)).at(-1);
      const found = (name: string) => {
        const { left, top, width, height } = named(name)?.getBoundingClientRect() ?? new DOMRect(-9, -9);
        return document.elementFromPoint(left + width / 2, top + height / 2)?.closest("button, .touch") === named(name);
      };
      const from = performance.now();
      const at: Record<string, number> = {};
      named(press)!.click();
      return new Promise<typeof at>((done) => {
        const look = () => {
          for (const name of others) if (named(name) != null && found(name)) at[name] ??= performance.now() - from;
          if (others.every((name) => at[name] != null) || performance.now() - from > 5000) done(at);
          else requestAnimationFrame(look);
        };
        look();
      });
    },
    [press, others] as const,
  );

// A phone that is set to less motion cuts every animation short, but not this wait.
for (const reducedMotion of ["no-preference", "reduce"] as const)
  test.describe(`motion: ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } });

    test("what has only just come up takes no tap, and neither does what comes back from under it", async ({
      page,
    }) => {
      const orders = await open(page, "swung", "#choose");
      const go = page.getByRole("button", { name: /^Go to/ });
      await expect(go).toBeVisible();
      await page.getByRole("button", { name: "More" }).tap();
      await page.getByRole("button", { name: /^Finder camera/ }).tap();
      expect((await ready(page, "Record", ["On"]))["On"]).toBeGreaterThan(350);
      // "Done" lies right over the button that sends the telescope off.
      const [over, under] = [await page.getByRole("button", { name: "Done" }).boundingBox(), await go.boundingBox()];
      expect(Math.abs(over!.y - under!.y)).toBeLessThan(over!.height / 2);
      expect((await ready(page, "Done", ["Go to"]))["Go to"]).toBeGreaterThan(350);
      expect(orders).toEqual([]);
      await go.tap();
      await expect.poll(() => orders).toContain("/api/goto");
    });

    test("a second tap beside a sheet picks no star behind it", async ({ page }) => {
      await open(page, "swung", "#align");
      await page.getByRole("button", { name: "More" }).tap();
      await expect(page.getByRole("dialog")).toBeVisible();
      expect((await ready(page, ".veil", [".touch"]))[".touch"]).toBeGreaterThan(350);
      await expect(page.getByRole("dialog")).toBeHidden();
    });
  });

test("Stop is ready before anything else is", async ({ page }) => {
  await open(page, "going");
  await expect(page.getByRole("button", { name: "Stop the telescope" })).toBeVisible();
  const menu = await ready(page, ".dots", ["Stop the telescope", "Finder camera"]);
  expect(menu["Finder camera"]! - menu["Stop the telescope"]!).toBeGreaterThan(300);
  await page.getByRole("button", { name: /^Finder camera/ }).tap();
  const at = await ready(page, "Done", ["Stop", "Choose"]);
  expect(at["Choose"]! - at["Stop"]!).toBeGreaterThan(300);
});

test("a line above the sheet takes no button away", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const item = { keep_subs: true, duration_s: 3600, stacked_s: 0, stacked_subs: 0, done: false };
  const { session, imaging } = nights["runStacking"];
  const at = { start: session.time - 600, stacking_from: session.time - 300, end: session.time + 3300 };
  const two = {
    imaging: { ...imaging, run: { ...imaging.run, by: "plan" } },
    plan: {
      state: "running",
      items: ["M42", "M81"].map((target) => ({ ...item, target, name: target })),
      expected: [0, 3600].map((s, i) => ({
        item: i,
        start: at.start + s,
        stacking_from: at.stacking_from + s,
        end: at.end + s,
      })),
      current: { item: 0, target: "M42", run: imaging.run.id, stacking_since: at.stacking_from },
      alerts: [],
      message: "",
    },
  };
  // Each kind of sheet has a height of its own with that line.
  for (const [kind, name, stage, change] of [
    ["low", "noKind", ""],
    ["more", "focused", "#choose/M42"],
    ["tall", "nextNight", "#start"],
    ["pair", "runSlewing", ""],
    ["any", "runStacking", "", two],
    ["more", "runStacking", "#choose/M42"],
    ["any", "there", ""],
    ["rows sides", "runStacking", "#mosaic/M42"],
  ] as const) {
    const night = nights[name].session;
    const recording = { on: false, ended_reason: "limit", folder: "one", since: night.time - 3600, frames: 3600 };
    await open(page, name, stage, { session: { ...night, recording }, ...change });
    const sheet = () =>
      page.evaluate(() => {
        const [app, work] = [document.querySelector<HTMLElement>(".app")!, document.querySelector(".work")];
        const sides = document.querySelector(".sides") != null ? " sides" : "";
        const line = document.querySelector(".away") != null;
        const hidden = work != null ? work.scrollHeight - work.clientHeight : -1;
        return { line, kind: `${app.dataset["sheet"] ?? "any"}${sides}`, hidden: hidden === 1 ? 0 : hidden };
      });
    await expect.poll(sheet, `${name}${stage}`).toEqual({ line: true, kind, hidden: 0 });
  }
});

test("a photograph stays on the phone, whole, when the console has it no more", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  const photo = await page.screenshot({ type: "jpeg" });
  await page.setViewportSize({ width: 390, height: 844 });
  // `open` answers everything under /api by itself, so this one goes by another address.
  await page.route("**/photo.jpg*", (route) => route.fulfill({ contentType: "image/jpeg", body: photo }));
  await page.addInitScript(() => localStorage.setItem("finder.night", "true"));
  const { imaging } = nights["runEnded"];
  const stack = { ...imaging.stack, stacked: 412, exposure_s: 6180, preview: "/photo.jpg?n=412" };
  await open(page, "runEnded", "", { imaging: { ...imaging, stack } });
  // It is kept twice: small, for the list, and as it came.
  await expect.poll(() => page.evaluate(() => localStorage.getItem("finder.album"))).toContain('"w":720');
  const whole = () =>
    page.evaluate(
      () =>
        new Promise<number>((said) => {
          const opening = indexedDB.open("finder");
          opening.onsuccess = () => {
            const asked = opening.result.transaction("shots").objectStore("shots").count();
            asked.onsuccess = () => said(asked.result);
            opening.result.close();
          };
        }),
    );
  await expect.poll(whole).toBe(1);

  await open(page, "nextNight", "#choose/M42");
  await page.getByRole("button", { name: "Look closer" }).tap();
  const closer = page.getByRole("dialog");
  await expect(closer).toContainText("412 photos, 1 h 43 min of light.");
  const picture = closer.locator("img");
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(900);
  // In red light it is red, but for as long as a finger rests on the button.
  const colours = () => picture.evaluate((img) => getComputedStyle(img).filter);
  expect(await colours()).toContain("#red-light");
  const hold = closer.getByRole("button", { name: "Hold for colour" });
  await hold.hover();
  await page.mouse.down();
  expect(await colours()).toBe("none");
  await page.mouse.up();
  expect(await colours()).toContain("#red-light");
});

/**
 * The first screen at its fullest: the finder camera looks for its first match, the place is from the night before, and
 * so is a focus that can be used again.
 */
const fullest = () => {
  const { session, setup, status } = structuredClone(nights["nextNight"]);
  session.pointing = null;
  setup.steps.find((step: { id: string }) => step.id === "first_solve").state = "not_done";
  status.groups[0].rows.push({ key: "star_database", name: "Stars", state: "look", words: "Not solved yet" });
  return { session, setup, status };
};

test("the first screen at its fullest fits, also on a phone held sideways", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("finder.night", "true"));
  await open(page, "nextNight", "#start", fullest());
  await expect(page.locator(".gear > li")).toHaveCount(6);
  await expect(page.getByRole("button", { name: "Use last time's focus" })).toBeVisible();
  await screen(page, "the fullest first screen");
  for (const [width, height] of [
    [844, 390],
    [844, 340],
    [640, 360],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => misfits(page), `${width} by ${height}`).toEqual([]);
  }
});

/**
 * The page of the telescope's computer at its fullest: the program on it finds no finder camera and so answers nothing,
 * photographs lie there, and a chat can be told where it is.
 */
const unanswered = () => {
  const { session, status, imaging } = structuredClone(nights["focused"]);
  session.node = { ...session.node, connected: false, address: "127.0.0.1:50051", token_set: true };
  for (const { rows } of status.groups)
    for (const row of rows) if (row.key === "scope_node") Object.assign(row, { state: "down", words: "Not connected" });
  const [started_at, ended_at] = [session.time - 7200, session.time - 3600];
  const run = { folder: "one", target: "M42", started_at, ended_at, stacked: 10, exposure_s: 250, keep_subs: true };
  // Whatever is asked about the camera gets the same answer here, and so does the list of photographs.
  return { session, status, imaging: { ...imaging, runs: [{ ...run, picture: "/api/imaging/runs/one/picture" }] } };
};

for (const [light, key, value] of [
  ["red light", "finder.night", "true"],
  ["daylight", "finder.light", "light"],
] as const)
  test(`the telescope's computer fits on a phone held sideways while it is silent, in ${light}`, async ({ page }) => {
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [key, value] as const);
    await open(page, "focused", "#start", unanswered());
    const urls = ["http://localhost:8080/mcp", "http://192.168.222.222:8080/mcp"];
    await page.route("**/api/mcp", (route) => route.fulfill({ json: { enabled: true, local_only: false, urls } }));
    await page.getByRole("button", { name: "More", exact: true }).tap();
    await sheet(page, "More")
      .getByRole("button", { name: /^Telescope computer/ })
      .tap();
    const it = sheet(page, "Telescope computer");
    await expect(it.getByText("can't find the finder camera")).toBeVisible();
    await expect(it.getByText(urls[1]!)).toBeVisible();
    // While it still rises it can't be seen yet, and nothing would be found wrong with it.
    await it.evaluate((sheet) => Promise.all(sheet.getAnimations().map((rise) => rise.finished)));
    for (const [width, height] of [
      [998, 344],
      [844, 390],
      [740, 360],
      [667, 375],
    ] as const) {
      await page.setViewportSize({ width, height });
      const here = `${width} by ${height}`;
      await expect.poll(() => misfits(page), here).toEqual([]);
      // Nothing was left out for that, and a finger still finds all of it.
      for (const name of ["Photographs", "Its address or code has changed", "Done"]) {
        const button = it.getByRole("button", { name, exact: true });
        await expect(button, `${name}, ${here}`).toBeInViewport({ ratio: 1 });
        expect((await button.boundingBox())!.height, `${name}, ${here}`).toBeGreaterThanOrEqual(44);
      }
    }
  });

test("a part whose words need two lines has a row as tall as they are", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("finder.night", "true"));
  await page.setViewportSize({ width: 640, height: 360 });
  const { session, setup, status } = structuredClone(nights["nextNight"]);
  const words = "Not synced · 30 min behind this device";
  status.groups[0].rows.push({ key: "clock", name: "Clock", state: "look", words });
  await open(page, "nextNight", "#start", { session, setup, status });
  await expect(page.getByRole("button", { name: "Use last time's focus" })).toBeVisible();
  const row = page.locator(".gear > li", { hasText: /Clock\s*30 min behind this/ });
  // The rows give way here, so every other one is lower than two lines are.
  await expect.poll(async () => (await row.boundingBox())!.height).toBeGreaterThan(36);
  await expect.poll(() => misfits(page)).toEqual([]);
  // A row that is lower than its words would be found.
  await page.addStyleTag({ content: ".gear > li { flex: 0 0 26px !important; min-height: 0 !important }" });
  expect((await misfits(page)).join()).toContain("by their own row");
});

test("every moment of a night fits, and is red in red light", async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => localStorage.setItem("finder.night", "true"));
  for (const name of Object.keys(nights)) {
    await open(page, name);
    await screen(page, name);
  }
  // Each step of both kinds of night can be looked at while something else goes on.
  for (const [name, stages] of [
    ["runStacking", ["start", "focus", "choose", "shoot", "choose/M42", "mosaic/M42", "night", "add", "darks"]],
    ["there", ["start", "align", "choose", "look", "choose/M42"]],
    ["nextNight", ["start"]],
  ] as const)
    for (const stage of stages) {
      await open(page, name, `#${stage}`);
      await screen(page, `${name}#${stage}`);
    }
});

test("in red light a photograph is red, faint light and all, and in daylight it is as it was taken", async ({
  page,
}) => {
  await open(page, "focused");
  const greys = [0, 4, 16, 32, 48, 96, 160, 255];
  /** What becomes of each of them where a photograph is shown. */
  const shown = async (light: string) => {
    await page.evaluate(
      ([light, greys]) => {
        document.documentElement.dataset["theme"] = light;
        const picture = document.createElement("div");
        picture.className = "layer strip";
        picture.style.cssText = "position: fixed; inset: 0 auto auto 0; z-index: 99; display: flex; opacity: 1";
        picture.innerHTML = greys
          .map((g) => `<i style="width: 24px; height: 24px; background: rgb(${g} ${g} ${g})">`)
          .join("</i>");
        document.querySelector(".strip")?.remove();
        document.body.append(picture);
      },
      [light, greys] as const,
    );
    const clip = { x: 0, y: 0, width: 24 * greys.length, height: 24 };
    return pixels(
      page,
      await page.screenshot({ clip, scale: "css" }),
      greys.map((_, i) => [24 * i + 12, 12]),
    );
  };
  // Faint light is lifted, or nobody could tell it from the black of the sky.
  const red = [0, 11, 30, 50, 67, 110, 160, 223];
  for (const [i, [r, g, b]] of (await shown("red")).entries()) {
    expect(Math.abs(r! - red[i]!), `grey ${greys[i]}`).toBeLessThanOrEqual(3);
    expect([g, b], `grey ${greys[i]}`).toEqual([0, 0]);
  }
  for (const [i, colour] of (await shown("light")).entries())
    for (const part of colour) expect(Math.abs(part - greys[i]!), `grey ${greys[i]}`).toBeLessThanOrEqual(1);
});

test("what these tests look for they would find", async ({ page }) => {
  await open(page, "focused", "#choose/M42");
  expect(await misfits(page)).toEqual([]);
  // In daylight the page is far from red.
  await page.evaluate(() => (document.documentElement.dataset["theme"] = "light"));
  expect(await offRed(page)).toBeGreaterThan(100_000);
  await page.addStyleTag({ content: "h1 { white-space: nowrap !important; font-size: 90px !important }" });
  expect((await misfits(page)).join()).toContain("words cut off");
});
