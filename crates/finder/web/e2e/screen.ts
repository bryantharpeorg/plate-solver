// What every screen has to be, wherever a test has got to: whole on three phones and a laptop, with the wide button where
// it always is, and in red light nothing but red. And how a test gets from one to the next: by what is written there.
import { expect, test as base, type Page } from "@playwright/test";

export { expect };

/** At the telescope there is no other host than the console. So in every test the page may ask none, and may not fail. */
export const test = base.extend<{ own: void }>({
  own: [
    async ({ context, baseURL }, use) => {
      const [elsewhere, faults]: [string[], string[]] = [[], []];
      context.on("request", (asked) => {
        const { protocol, host, href } = new URL(asked.url());
        if (/^(http|ws)/.test(protocol) && host !== new URL(baseURL!).host) elsewhere.push(href);
      });
      context.on("weberror", (fault) => faults.push(String(fault.error())));
      await use();
      expect(elsewhere, "asked of another host").toEqual([]);
      expect(faults, "faults in the page").toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * The first is as small as one gets with the browser's own bars on it, the last has a screen to touch. `wide`: how far
 * the wide button is from the left, from the right and from the bottom of each.
 */
const SIZES = [
  { width: 360, height: 640, wide: [18, 18, 18] },
  { width: 390, height: 844, wide: [18, 18, 18] },
  { width: 412, height: 915, wide: [18, 18, 18] },
  { width: 1368, height: 912, wide: [986, 28, 28] },
];

// ---------------------------------------------------------------- getting about

export const title = (page: Page) => page.locator("h1");
/** What lies over the page: the menu, a part of the telescope, a question. */
export const sheet = (page: Page, name: string | RegExp) => page.getByRole("dialog", { name });

/** Open the page, in red light unless it is to be in daylight, and wait until it knows how things are. */
export async function open(page: Page, address = "/", light: "red" | "day" = "red") {
  await page.addInitScript((light) => {
    if (light === "red") localStorage.setItem("finder.night", "true");
    else localStorage.setItem("finder.light", "light");
  }, light);
  await page.goto(address);
  await expect(page.locator("html")).toHaveAttribute("data-theme", light === "red" ? "red" : "light");
  await expect(title(page)).not.toHaveText(/^(Starting up|Looking for the telescope|)$/);
}

/** For a moment after the wide button has taken another's place it takes no tap, and none while it is at it. */
const READY = ":not([data-late], [aria-busy])";
/** The wide button, once it goes by this name. */
export async function press(page: Page, name: string | RegExp) {
  await page.locator(`.act button${READY}`).filter({ hasText: name }).tap();
}
/** Any button, unless something lies over it. */
export const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true }).and(page.locator(":not([inert] *)"));
export const tap = (page: Page, name: string | RegExp) => button(page, name).and(page.locator(READY)).tap();

// ---------------------------------------------------------------- what a screen has to be

/** The page has seen how large it is and is drawn for that, and whatever began to move then has come to rest. */
const still = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 3; i += 1) await new Promise(requestAnimationFrame);
    // Some things never rest, and on its way the telescope is moved on again before it has.
    const moving = document
      .getAnimations()
      .filter((it) => it.playState === "running" && it.effect?.getTiming().iterations !== Infinity);
    await Promise.allSettled(moving.map((it) => it.finished));
  });

/** What doesn't fit: the page can be scrolled sideways, or words and buttons are cut off by something or by the edge. */
export const misfits = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const { scrollWidth } = document.documentElement;
    if (scrollWidth > innerWidth) out.push(`the page is ${scrollWidth} px wide`);
    const seen = (e: Element) =>
      e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.closest(".sr") == null;
    /** By how much. What can be scrolled down to isn't cut off. */
    const cut = (r: DOMRect, by: Element | null) => {
      let [lost, scrolls] = [Math.max(-r.left, r.right - innerWidth), false];
      for (let p = by; p != null; p = p.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(p);
        const q = p.getBoundingClientRect();
        if (overflowX !== "visible") lost = Math.max(lost, q.left - r.left, r.right - q.right);
        if (overflowY === "auto" || overflowY === "scroll") scrolls = true;
        else if (overflowY !== "visible" && !scrolls) lost = Math.max(lost, q.top - r.top, r.bottom - q.bottom);
      }
      return Math.round(scrolls ? lost : Math.max(lost, -r.top, r.bottom - innerHeight));
    };
    const say = (what: string, lost: number, words: string) => {
      if (lost > 1) out.push(`${what} cut off by ${lost} px: ${words.trim().replace(/\s+/g, " ").slice(0, 50)}`);
    };
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = texts.nextNode(); node != null; node = texts.nextNode()) {
      const [words, on] = [node.textContent ?? "", node.parentElement!];
      if (words.trim() === "" || on.closest("script, style") != null || !seen(on)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      // What finds no room on such a line is left out as a whole.
      const line = on.closest(".oneline")?.getBoundingClientRect().bottom ?? Infinity;
      for (const r of range.getClientRects()) if (r.top < line - 1) say("words", cut(r, on), words);
      // Words that need a second line make their row taller, and don't run into the next one.
      const row = on.closest(".gear > li")?.getBoundingClientRect();
      const { top, bottom } = range.getBoundingClientRect();
      if (row != null) say("words, by their own row,", Math.round(Math.max(row.top - top, bottom - row.bottom)), words);
    }
    for (const b of document.querySelectorAll("button, a, input"))
      if (seen(b)) say("button", cut(b.getBoundingClientRect(), b.parentElement), b.ariaLabel ?? b.textContent ?? "");
    // A list is there to be scrolled. Of anything else nobody would see that there is more, nor of the telescope's parts.
    for (const e of document.querySelectorAll(".work, .over, .gear:not(.night)"))
      if (e.querySelector(".list") == null && seen(e) && e.scrollHeight > e.clientHeight + 1)
        out.push(`${e.scrollHeight - e.clientHeight} px of .${e.className} can only be scrolled to`);
    return [...new Set(out)];
  });

/** The colours of a picture, as it is drawn: of these places, each its red, green and blue. */
export const pixels = (page: Page, png: Buffer, places: number[][]): Promise<number[][]> =>
  page.evaluate(
    async ([data, places]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const pen = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      pen.drawImage(image, 0, 0);
      return places.map(([x, y]) => [...pen.getImageData(x!, y!, 1, 1).data].slice(0, 3));
    },
    [png.toString("base64"), places] as const,
  );

/**
 * How many pixels have any green or blue in them, or are brighter than the page's own red, which rounding may lift by
 * two. `without` a photograph that somebody is holding for its colours, if need be.
 */
export async function offRed(page: Page, without?: string): Promise<number> {
  const png = await page.screenshot({
    animations: "disabled",
    style: without != null ? `${without} { visibility: hidden !important }` : undefined,
  });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const { width, height } = image;
    const pen = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
    pen.drawImage(image, 0, 0);
    const pixels = pen.getImageData(0, 0, width, height).data;
    let off = 0;
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i]! > 224 + 2 || pixels[i + 1]! > 0 || pixels[i + 2]! > 0) off += 1;
    return off;
  }, png.toString("base64"));
}

/** What is wrong is noted, and the night goes on. */
const noted = expect.configure({ soft: true });
/** For a moment after a change the page is still being drawn anew. What counts is what stays. */
const SOON = { timeout: 3000 };

/** One screen of the page, as it is now, on every size of phone and on the laptop. */
export async function screen(page: Page, what: string) {
  const before = page.viewportSize()!;
  // What the server makes by itself is always red.
  const red = ((await page.locator("html").getAttribute("data-theme")) ?? "red") === "red";
  for (const { width, height, wide } of SIZES) {
    await page.setViewportSize({ width, height });
    await still(page);
    const here = `${what}, ${width} wide`;
    await noted.poll(() => misfits(page), { message: `${here}: what doesn't fit`, ...SOON }).toEqual([]);
    const right = { place: wide, tall: true };
    /** Not every screen has one, and under a page that lies over this one it may have made room. */
    const button = () =>
      page.locator(".act button:not([inert] *)").evaluateAll(([it]) => {
        const { left, right, bottom, height } = it?.getBoundingClientRect() ?? {};
        const place = [left!, innerWidth - right!, innerHeight - bottom!].map(Math.round);
        return it != null ? { place, tall: height! >= 44 } : null;
      });
    await noted
      .poll(async () => (await button()) ?? right, { message: `${here}: the wide button's place`, ...SOON })
      .toEqual(right);
    if (red) noted(await offRed(page), `${here}: pixels that aren't red`).toBe(0);
  }
  await page.setViewportSize(before);
  await still(page);
}
