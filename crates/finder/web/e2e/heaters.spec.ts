// The dew heaters on every screen (099 US9-S8, US10-S8, US11-S8): their row behind the dots, their panel with all it
// offers, and Start with one row more, on phones upright and on their side and on a laptop, by day and in red light. On
// recorded answers, so that the box can be in any state.
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, misfits, offRed, sheet, test } from "./screen";

const nights = JSON.parse(readFileSync(new URL("../src/test/nights.json", import.meta.url), "utf8"));
const SIZES = [
  [448, 838],
  [390, 844],
  [360, 640],
  [320, 568],
  [998, 344],
  [844, 390],
  [740, 360],
  [667, 375],
  [1440, 800],
] as const;
const LIGHTS = [
  ["red light", "finder.night", "true"],
  ["daylight", "finder.light", "light"],
] as const;

test.use({ hasTouch: true });
// None of them needs another one, and together they are done in a fraction of the time.
test.describe.configure({ mode: "parallel" });

interface Change {
  names?: string[];
  levels?: number[];
  auto?: boolean;
  likely?: boolean;
  air?: boolean;
}
/** A named box that has been seen: in this state, with this problem and this reading, if it has any. */
function box(state: string, problem?: string, sockets?: string, change: Change = {}) {
  const { names = ["Secondary mirror", "Finder camera"], levels = [0, 0], auto = true, likely = false } = change;
  const heaters = ["A", "B"].map((socket, i) => ({ socket, name: names[i], percent: levels[i], amps: 0 }));
  const air = change.air === false ? {} : { air_c: -4, humidity: 88, dew_point_c: -6.2 };
  return {
    ...{ id: "one", kind: "dew_heaters", model: "A box", state, seen: true },
    ...(problem != null && { problem: { kind: problem, ...(sockets != null && { sockets: [...sockets] }) } }),
    ...(state === "ready" && { dew: { auto, likely, heaters, ...air } }),
  };
}
/** Each line of what the panel can say, by how that begins. The longest words are those of the heaters' own names. */
const STATES: [says: string, box: object][] = [
  ["They come on by themselves", box("ready")],
  ["Dew is near, but", box("ready", undefined, undefined, { likely: true })],
  ["They are on", box("ready", undefined, undefined, { levels: [40, 100] })],
  ["By hand", box("ready", undefined, undefined, { auto: false, levels: [50, 0] })],
  ["Nothing is plugged into", box("ready", undefined, undefined, { names: ["", ""] })],
  ["The box has power. Its heaters", box("waiting")],
  ["It is being connected", box("starting")],
  ["The box is not plugged in", box("not_plugged_in")],
  ["How they are can't be read", box("no_link")],
  ["The box doesn't answer. Is its lamp", box("not_plugged_in", "gone")],
  ["The box has power, but it doesn't", box("not_answering", "gone")],
  ["The box has power, but it doesn't answer", box("not_answering", "no_answer")],
  ["The box has power, but it isn't", box("not_answering", "held")],
  ["The box went away", box("not_plugged_in", "vanished")],
  ["The program for it is missing", box("not_answering", "no_driver")],
  ["The air sensor is missing, so automatic", box("ready", "no_air", undefined, { air: false })],
  ["The air sensor is missing, so nobody", box("ready", "no_air", undefined, { air: false, auto: false })],
  ["The heater on the secondary mirror", box("ready", "no_current", "A", { levels: [100, 100] })],
  ["Heater A gets no current", box("ready", "no_current", "A", { levels: [100, 100], names: [] })],
  ["The heaters get no current. Check their plugs. Air", box("ready", "no_current", "AB", { levels: [60, 60] })],
  ["The heater on the secondary mirror", box("ready", "no_current", "A", { levels: [25, 100] })],
  ["The heaters get no current. Check their plugs. Then", box("ready", "no_current", "AB", { levels: [25, 25] })],
  ["Dew is likely, and the finder camera", box("ready", "off", "B", { auto: false, likely: true, levels: [50, 0] })],
  ["Dew is likely, and heater B", box("ready", "off", "B", { auto: false, likely: true, levels: [50, 0], names: [] })],
  ["Dew is likely, and nothing", box("ready", "off", "AB", { auto: false, likely: true })],
];

/** Start on a recorded night, with what `plugged` answers for the accessories at each moment. */
async function start(
  page: Page,
  light: (typeof LIGHTS)[number],
  night: Record<string, unknown>,
  plugged: () => object[],
) {
  const { session, setup, status, imaging } = night;
  await page.addInitScript(
    ([begun, key, value]) => {
      localStorage.setItem("finder.begun", begun);
      localStorage.setItem(key, value);
    },
    [String((session as { time: number }).time), light[1], light[2]] as const,
  );
  await page.route("**/api/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/live") return route.fulfill({ contentType: "text/event-stream", body: "retry: 60000\n\n" });
    const answers: [string, object | null][] = [
      ["/api/accessories", { accessories: plugged() }],
      ["/api/setup", { setup }],
      ["/api/status", status as object],
      ["/api/imaging/plan", null],
      ["/api/imaging", imaging as object],
      ["/api/finder-camera/focus", { focus: null }],
      ["/api/session", session as object],
    ];
    const answer = answers.find(([path]) => pathname.startsWith(path));
    return answer != null ? route.fulfill({ json: answer[1] }) : route.fulfill({ status: 404, json: {} });
  });
  await page.goto("/#start");
  await expect(page.locator(".gear > li").first()).toBeVisible();
}

/** The page asks everything anew, as when a phone comes out of the pocket, and has been told of the box. */
const asks = (page: Page) =>
  Promise.all([
    page.waitForResponse((answer) => answer.url().endsWith("/api/accessories")),
    page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange"))),
  ]);
/** What began to move has come to rest, and the page has seen how large it is. */
const still = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 2; i += 1) await new Promise(requestAnimationFrame);
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((it) => it.effect?.getTiming().iterations !== Infinity)
        .map((it) => it.finished),
    );
  });

/** Nothing is cut off or can only be scrolled to, a finger finds this button, and red light is red. */
async function whole(page: Page, light: string, what: string, button: string) {
  await still(page);
  const soft = expect.configure({ soft: true });
  await soft.poll(() => misfits(page), { message: `${what}: what doesn't fit`, timeout: 3000 }).toEqual([]);
  const found = await page.evaluate((name) => {
    const it = [...document.querySelectorAll("button")].filter((b) => b.textContent!.startsWith(name)).at(-1);
    const { left, right, top, bottom } = it?.getBoundingClientRect() ?? new DOMRect(-9, -9);
    const inside = left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
    return inside && document.elementFromPoint((left + right) / 2, (top + bottom) / 2)?.closest("button") === it;
  }, button);
  soft(found, `${what}: ${button}`).toBe(true);
  if (light === "red light") soft(await offRed(page), `${what}: pixels that aren't red`).toBe(0);
}

test.describe("at rest", () => {
  // What stands behind a sheet glides on with every other state. It comes to rest at the same place without that, and
  // there are fifty of them to wait for on each screen.
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  for (const light of LIGHTS)
    for (const [width, height] of SIZES)
      test(`the dots and the panel fit at ${width} by ${height} in ${light[0]}, in every state`, async ({ page }) => {
        test.setTimeout(120_000);
        await page.setViewportSize({ width, height });
        let now = STATES[0]![1];
        await start(page, light, nights["focused"], () => [now]);
        for (const [lies, on, off] of [
          ["More", "More", "Stop the telescope"],
          ["Dew heaters", /^Dew heaters/, "Done"],
        ] as const) {
          const inside =
            lies === "More" ? page.locator(".dots") : sheet(page, "More").getByRole("button", { name: on });
          await inside.tap();
          for (const [says, it] of STATES) {
            now = it;
            await asks(page);
            const row = page.locator(".over .door").last();
            if (lies === "More") await expect(row).toContainText("Dew heaters");
            else await expect(page.locator(".over h2 + p")).toContainText(says);
            await whole(page, light[0], `${lies}, ${says}`, off);
          }
        }
      });
});

/** The first screen at its fullest, as in recorded.spec.ts: no match yet, and place and focus are from the night before. */
function fullest() {
  const { session, setup, status, imaging } = structuredClone(nights["nextNight"]);
  session.pointing = null;
  setup.steps.find((step: { id: string }) => step.id === "first_solve").state = "not_done";
  status.groups[0].rows.push({ key: "star_database", name: "Stars", state: "look", words: "Not solved yet" });
  return { session, setup, status, imaging };
}

for (const light of LIGHTS)
  test(`the first screen at its fullest fits with a seventh row, in ${light[0]}`, async ({ page }) => {
    await start(page, light, fullest(), () => [box("not_plugged_in", "gone")]);
    await expect(page.locator(".gear > li")).toHaveCount(7);
    await expect(page.locator(".gear > li").nth(5)).toContainText(/Dew heaters\s*Not answering/);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await whole(page, light[0], `the fullest first screen, ${width} by ${height}`, "Use last time's focus");
    }
  });

test("held sideways, five parts stand beside the light and Stop, and four under it as before", async ({ page }) => {
  let plugged = [box("ready")];
  await start(page, LIGHTS[1], nights["focused"], () => plugged);
  await page.locator(".dots").tap();
  /** Where each of its rows begins and ends, as a part of how wide the sheet is. */
  const rows = (of: string) =>
    page.locator(`.over .settings > ${of}`).evaluateAll((them) =>
      them.map((it) => {
        const [r, all] = [it.getBoundingClientRect(), it.closest(".over")!.getBoundingClientRect()];
        return { from: (r.left - all.left) / all.width, to: (r.right - all.left) / all.width };
      }),
    );
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await still(page);
    const here = `${width} by ${height}`;
    const sideways = height < 560 && width > height;
    plugged = [box("ready")];
    await asks(page);
    await expect(page.locator(".over .door")).toHaveCount(5);
    const [left, right] = [await rows(":not(.door)"), await rows(".door")];
    expect(left, here).toHaveLength(3);
    for (const { to } of left) expect(to <= 0.5, here).toBe(sideways);
    for (const { from } of right) expect(from >= 0.5, here).toBe(sideways);
    plugged = [];
    await asks(page);
    await expect(page.locator(".over .door")).toHaveCount(4);
    for (const { from, to } of await rows("*")) expect([from < 0.1, to > 0.9], here).toEqual([true, true]);
  }
});

/** What its panel offers in each state: how its paragraph begins, what is pressed there first, and what is on show then. */
const OFFERS: [says: string, box: object, press: string | null, shows: string[]][] = [
  ["They come on by themselves", box("ready", undefined, undefined, { names: [] }), null, ["Socket A", "Socket B"]],
  ["Dew is near, but", box("ready", undefined, undefined, { names: [], likely: true }), null, ["Socket A", "Socket B"]],
  ["They come on by themselves", box("ready"), null, ["What they warm", "Not tonight"]],
  ["By hand", box("ready", undefined, undefined, { auto: false }), null, ["What they warm", "Not tonight"]],
  [
    "The heater on the secondary mirror",
    box("ready", "no_current", "A", { levels: [25, 100] }),
    null,
    ["What they warm", "Not tonight"],
  ],
  ["They come on by themselves", box("ready"), "What they warm", ["Socket A", "Socket B"]],
  [
    "The heater on the secondary mirror",
    box("ready", "no_current", "A", { levels: [25, 100] }),
    "What they warm",
    ["Socket A", "Socket B"],
  ],
  [
    "Dew is likely, and the finder camera",
    box("ready", "off", "B", { auto: false, likely: true, levels: [50, 0] }),
    "What they warm",
    ["Socket A", "Socket B"],
  ],
  ["The box has power. Its heaters", box("waiting"), null, ["Not tonight"]],
  ["The box has power, but it doesn't", box("not_answering", "gone"), null, ["Try again", "Not tonight"]],
  ["The box has power, but it isn't", box("not_answering", "held"), null, ["Try again", "Not tonight"]],
  ["The program for it is missing", box("not_answering", "no_driver"), null, ["Try again", "Not tonight"]],
  ["The box is not plugged in", box("not_plugged_in"), null, ["Forget it"]],
  ["The box doesn't answer. Is its lamp", box("not_plugged_in", "gone"), null, ["Not tonight", "Forget it"]],
  ["You left them out for tonight", box("left_out"), null, ["Use them tonight"]],
  ["The box went away", box("left_out", "vanished"), null, ["Use them tonight"]],
];

/** Where the panel's rows are, by their names, and in those of the sockets where the answers are. */
const rowsOf = (page: Page) =>
  page.locator(".over .settings > *").evaluateAll((them) =>
    them.map((it) => {
      const { left, right, top } = it.getBoundingClientRect();
      const answers = it.querySelector(".choice");
      // The name of a socket is all that stands before them, and each line of it is at a height of its own.
      const name = document.createRange();
      name.selectNodeContents(it);
      if (answers != null) name.setEndBefore(answers);
      return {
        name: it.textContent!.trim(),
        ...{ left, right, top },
        lines: new Set([...name.getClientRects()].map((r) => Math.round(r.top))).size,
        answers: answers?.getBoundingClientRect().right,
        small: it.querySelector("small")?.checkVisibility(),
      };
    }),
  );

test.describe("what the panel offers", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  for (const light of LIGHTS)
    for (const [width, height] of SIZES)
      test(`fits at ${width} by ${height} in ${light[0]}`, async ({ page }) => {
        const soft = expect.configure({ soft: true });
        const sideways = height < 560 && width > height;
        await page.setViewportSize({ width, height });
        let now = OFFERS[0]![1];
        await start(page, light, nights["focused"], () => [now]);
        await page.locator(".dots").tap();
        const row = sheet(page, "More").getByRole("button", { name: /^Dew heaters/ });
        await row.tap();
        for (const [i, [says, it, first, shows]] of OFFERS.entries()) {
          const what = `${says}${first != null ? `, ${first}` : ""}, ${shows.join(" and ")}`;
          // Each is another box, for which the panel begins afresh as if it had just been opened.
          now = { ...it, id: `box ${i}` };
          await asks(page);
          await expect(page.locator(".over h2 + p")).toContainText(says);
          if (first != null) await page.locator(".over .settings").getByRole("button", { name: first }).tap();
          for (const name of shows)
            await expect(page.locator(".over .settings > *").filter({ hasText: name }), what).toHaveCount(1);
          await whole(page, light[0], what, "Done");
          const rows = await rowsOf(page);
          const [a, b] = shows.map((name) => rows.find((row) => row.name.startsWith(name))!);
          if (shows[0] === "Socket A")
            for (const { lines, right, answers } of [a!, b!]) {
              soft(lines, `${what}: lines of its name`).toBe(1);
              soft(Math.abs(answers! - right), `${what}: from its answers to the end of the row`).toBeLessThan(1);
            }
          else {
            // Two of them share a line on a phone held sideways, by their names alone.
            const share = shows[0] === "What they warm" && sideways;
            for (const row of [a, b]) if (row != null) soft(row.small, `${what}: in small`).toBe(!share);
            if (b != null) soft(a!.top === b.top && a!.right < b.left, `${what}: beside each other`).toBe(share);
          }
        }
      });
});

/** The heat as it can be on show: what is changed about the box, what is pressed there first, and what is said then. */
const HEATS: [change: Change, press: string | null, says: string, picked: string[]][] = [
  [{}, null, "They come on by themselves", ["Automatic"]],
  [{ levels: [40, 100] }, null, "They are on", ["Automatic"]],
  [{}, "By hand", "Pick a level", ["By hand", "Off", "Off"]],
  [{ auto: false, levels: [100, 0] }, null, "By hand", ["By hand", "Full", "Off"]],
  [{ auto: false, levels: [60, 45] }, null, "By hand", ["By hand", "60%", "45%"]],
  [{ auto: false, levels: [12, 88] }, null, "By hand", ["By hand", "12%", "88%"]],
];
/** In a few words, in as many letters as a name can have, and with all of them in one word. */
const NAMES = [
  ["Secondary mirror", "Finder camera"],
  ["Main mirror, warm Newton", "Guide camera, new mounts"],
  ["Hauptspiegelheizungsband", "Hauptspiegelheizungsband"],
];

/** Of each row with something to pick from: whether its words and its buttons lie in it, apart, and on how many lines. */
const picksOf = (page: Page) =>
  page.locator(".over .settings > *:has(> .choice)").evaluateAll((them) =>
    them.map((it) => {
      const [row, choice] = [it.getBoundingClientRect(), it.querySelector(".choice")!.getBoundingClientRect()];
      const name = document.createRange();
      name.selectNodeContents(it);
      name.setEndBefore(it.querySelector(".choice")!);
      const words = name.getBoundingClientRect();
      const lines = [...it.querySelectorAll("button")].map((button) => {
        const on = document.createRange();
        on.selectNodeContents(button);
        return new Set([...on.getClientRects()].map((r) => Math.round(r.top))).size;
      });
      return {
        apart: words.right <= choice.left && Math.abs(choice.right - row.right) < 1,
        inside:
          words.top >= row.top && words.bottom <= row.bottom && choice.top >= row.top && choice.bottom <= row.bottom,
        lines: Math.max(...lines),
      };
    }),
  );

test.describe("the heat", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  for (const light of LIGHTS)
    for (const [width, height] of SIZES)
      test(`fits by itself and by hand at ${width} by ${height} in ${light[0]}, whatever the heaters are called`, async ({
        page,
      }) => {
        test.setTimeout(120_000);
        const soft = expect.configure({ soft: true });
        await page.setViewportSize({ width, height });
        let now = box("ready");
        await start(page, light, nights["focused"], () => [now]);
        await page.locator(".dots").tap();
        await sheet(page, "More")
          .getByRole("button", { name: /^Dew heaters/ })
          .tap();
        for (const names of NAMES)
          for (const [change, first, says, picked] of HEATS) {
            const what = `${first ?? says}, ${picked.join(" and ")}, ${names[0]}`;
            // Each is another box, for which the panel begins afresh as if it had just been opened.
            now = { ...box("ready", undefined, undefined, { ...change, names }), id: what };
            await asks(page);
            const heat = page.getByRole("group", { name: "Heat" });
            await expect(heat.getByRole("button", { name: "Automatic" })).toHaveAttribute(
              "aria-pressed",
              `${change.auto !== false}`,
            );
            if (first != null) await heat.getByRole("button", { name: first }).tap();
            await expect(page.locator(".over h2 + p")).toContainText(says);
            await expect(page.locator('.over .choice [aria-pressed="true"]'), what).toHaveText(picked);
            await whole(page, light[0], what, "Done");
            for (const row of await picksOf(page)) soft(row, what).toEqual({ apart: true, inside: true, lines: 1 });
          }
      });
});
