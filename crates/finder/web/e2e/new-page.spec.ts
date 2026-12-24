// The new page on a phone, on recorded answers: what only a browser can tell. A tap that comes too soon after another,
// as the second of a double one does, must not press what has only just come to lie under it. And there has to be room
// for every button.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const nights = JSON.parse(readFileSync(new URL("../src/scope/test/nights.json", import.meta.url), "utf8"));

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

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
  // An address that differs in its last part alone would not open the page anew.
  await page.goto("about:blank");
  const asked = ["setup", "status", "session", "imaging", "finder-camera/focus"].map((what) =>
    page.waitForResponse((answer) => new URL(answer.url()).pathname === `/api/${what}`),
  );
  await page.goto(`/new.html${stage}`);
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
    ["any", "focused", "#choose/M42"],
    ["tall", "nextNight", "#start"],
    ["pair", "runSlewing", ""],
    ["any", "runStacking", "", two],
    ["more", "runStacking", "#choose/M42"],
    ["more", "there", ""],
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
