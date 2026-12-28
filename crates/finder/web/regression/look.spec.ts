// Checks that only look. Nothing is asked of the telescope here, so they can run at any time, on the real one too, also
// while it is photographing: every order that a page would give is held back at a door, and is a fault by itself.
import type { APIRequestContext, BrowserContext, Page } from "@playwright/test";
import type { ObservingSession, StatusView } from "../src/api";
import { misfits, open, tap, title } from "../e2e/screen";
import { chat, tools } from "./chat";
import { expect, measure, TELESCOPE, test } from "./measure";
import { on, ready } from "./night";

const SCREENS = {
  phone: { width: 448, height: 838 },
  "phone on its side": { width: 998, height: 344 },
  laptop: { width: 1440, height: 800 },
};
const PLACES = [
  "",
  ...["#start", "#focus", "#align", "#choose", "#choose/M42", "#choose/M31", "#choose/Saturn", "#mosaic/M31"],
  ...["#add", "#night", "#move", "#look", "#aim", "#shoot", "#darks"],
];
const SOON = { timeout: 3000, intervals: [50, 100, 250] };

/** Reading goes through. What would do anything is noted, and told that it can't be done. */
async function door(context: BrowserContext, own: string) {
  const [orders, elsewhere, faults]: [string[], string[], string[]] = [[], [], []];
  await context.route("**/*", (route) => {
    const asked = route.request();
    const { host, pathname, protocol } = new URL(asked.url());
    if (/^http/.test(protocol) && host !== new URL(own).host) {
      elsewhere.push(asked.url());
      return route.abort();
    }
    if (asked.method() === "GET" && pathname !== "/mcp") return route.continue();
    orders.push(`${asked.method()} ${pathname}`);
    return route.fulfill({ status: 409, json: { error: "held back by the check" } });
  });
  context.on("weberror", (fault) => faults.push(String(fault.error())));
  return { orders, elsewhere, faults };
}

const read = async <T>(request: APIRequestContext, path: string) => {
  const answer = await request.get(path);
  expect(answer.status(), path).toBe(200);
  return (await answer.json()) as T;
};

test.describe("the page", () => {
  // Before an evening is ready, most places lead to the same question. The real telescope is looked at as it is.
  test.beforeEach(async ({ request }) => {
    test.setTimeout(240_000);
    if (TELESCOPE == null) await ready(request);
  });

  for (const [name, viewport] of Object.entries(SCREENS))
    test(`every screen opens on a ${name}, whole, and asks nothing of the telescope by itself`, async ({
      browser,
      baseURL,
    }, info) => {
      const context = await browser.newContext({ baseURL, viewport, hasTouch: true, serviceWorkers: "block" });
      try {
        const { orders, elsewhere, faults } = await door(context, baseURL!);
        const whole = async (page: Page, what: string) => {
          await expect.soft(page.getByText("This page has broken")).toHaveCount(0);
          await expect.soft.poll(() => misfits(page), { message: `${what}: what doesn't fit`, ...SOON }).toEqual([]);
        };
        /** On a page of its own each time: another place in the address alone would leave an open one as it is. */
        const at = async (place: string, look: (page: Page) => Promise<void>) => {
          const page = await context.newPage();
          await open(page, `/${place}`);
          await look(page);
          await page.close();
        };
        const before = Date.now();
        await at("", async () => {});
        measure(info, "the first screen is there after", (Date.now() - before) / 1000, { atMost: 5, unit: "s" });

        const titles = new Map<string, string>();
        for (const place of PLACES)
          await test.step(place, () =>
            at(place, async (page) => {
              await whole(page, place);
              titles.set(place, (await title(page).textContent())!);
            }),
          );
        info.annotations.push({ type: "note", description: [...titles].map((it) => it.join(" ")).join("; ") });
        measure(info, "of them different ones", new Set(titles.values()).size, { atLeast: 7, unit: "screens" });

        let parts = 1;
        for (let i = 0; i < parts; i += 1)
          await at("", async (page) => {
            const more = page.getByRole("dialog", { name: "More", exact: true });
            await tap(page, "More");
            const doors = more.locator("button.door");
            if (i === 0) await whole(page, "More");
            parts = await doors.count();
            const [part] = (await doors.nth(i).innerText()).split("\n");
            await doors.nth(i).tap();
            await expect(more).toHaveCount(0);
            await expect(page.getByRole("dialog")).toBeVisible();
            await whole(page, part!);
          });
        measure(info, "parts behind the dots", parts, { atLeast: on(4, 3), unit: "parts" });
        // To show how a target lies in it, the page may want a photo by itself. That moves nothing and sets nothing. Nor
        // does the note that somebody has seen a new accessory.
        const own = /^(POST \/api\/imaging\/frame|PUT \/api\/accessories\/[^/]+)$/;
        const wanted = orders.filter((it) => !own.test(it));
        expect.soft(wanted, "asked of the telescope by itself").toEqual([]);
        expect.soft(elsewhere, "asked of another computer").toEqual([]);
        expect.soft(faults, "faults in the page").toEqual([]);
      } finally {
        await context.close();
      }
    });
});

test("the console answers all that the page asks, and quickly", async ({ request }, info) => {
  for (const path of [
    "health",
    "session",
    "setup",
    "status",
    "imaging",
    "imaging/plan",
    "imaging/runs",
    "imaging/calibration",
    "finder-camera/focus",
    "accessories",
    "overrides",
    "activity",
    "mcp",
    "targets?q=M42",
    "similar?id=M42",
  ]) {
    const before = performance.now();
    await read(request, `/api/${path}`);
    measure(info, `/api/${path.split("?")[0]} answers after`, Math.round(performance.now() - before), {
      atMost: 1000,
      unit: "ms",
    });
  }
});

test("every part is up", async ({ request }, info) => {
  const parts = async () => {
    const { groups } = (await read<{ status: StatusView }>(request, "/api/status")).status;
    return groups.flatMap((group) => group.rows.map((row) => ({ group: group.name, ...row })));
  };
  const down = async () =>
    (await parts()).filter(({ state }) => state === "down").map((it) => `${it.group}, ${it.name}: ${it.words}`);
  // A console that was just started has seen nothing yet.
  await expect.soft.poll(down, { timeout: 30_000 }).toEqual([]);
  const rows = await parts();
  // Without words that say more than a stranger should know: a row never names a network, an address or a host.
  for (const { group, name, state, words } of rows)
    info.annotations.push({ type: "part", description: `${group}, ${name}: ${state}. ${words}` });
  measure(info, "parts to look at", rows.filter(({ state }) => state === "look").length, { atMost: 1, unit: "parts" });
});

test("its clock is right", async ({ request }, info) => {
  test.skip(TELESCOPE == null, "the simulated telescope has a clock of its own");
  const before = Date.now() / 1000;
  const { time, mount_sky } = await read<ObservingSession>(request, "/api/session");
  test.skip(mount_sky?.night_utc != null || process.env["REHEARSE"] != null, "it was given another night's clock");
  measure(info, "the clock is off by", Math.abs(time! - (before + Date.now() / 1000) / 2), { atMost: 2, unit: "s" });
});

test("the chat finds all its tools, and each that only reads has an answer", async ({ request }, info) => {
  const all = await tools(request);
  measure(info, "tools for the chat", all.length, { atLeast: on(60, 50), unit: "tools" });
  const reading = all.filter(
    (tool) => tool.annotations?.readOnlyHint && (tool.inputSchema.required ?? []).length === 0,
  );
  measure(info, "of these only read", reading.length, { atLeast: 18, unit: "tools" });
  const failed: string[] = [];
  for (const { name } of reading) {
    const { isError, text } = await chat(request, name);
    // By day there may be none. That is an answer, too.
    if (isError && !text.includes("this console has no imaging solver")) failed.push(`${name}: ${text}`);
  }
  expect(failed).toEqual([]);
});

test("the picture of every finished photograph opens", async ({ request }, info) => {
  const { runs } = await read<{ runs: { picture?: string; target?: string }[] }>(request, "/api/imaging/runs");
  const missing: string[] = [];
  for (const { picture, target } of runs) {
    if (picture == null) continue;
    const answer = await request.get(`${picture}?width=128`);
    const body = await answer.body();
    // A JPEG begins with these two bytes.
    if (answer.status() !== 200 || body[0] !== 0xff || body[1] !== 0xd8) missing.push(`${target}: ${answer.status()}`);
  }
  expect(missing).toEqual([]);
  info.annotations.push({ type: "note", description: `${runs.length} photographs` });
});
