// Clean up: a photograph that looks another way on this phone, and is the same as before everywhere else.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { button, fresh, headline, later, night, poke, serve, tap, type Body, type Recorded } from "./page";

fresh();

const [W, H] = [64, 48];
const T = night("runEnded").session.time;

/** M42 with so many photos in it, under way or over. */
const m42 = (name: "runStacking" | "runEnded", stacked: number, options: Body = {}) =>
  night(name, (n) => {
    const stack = n.imaging["stack"] as Body;
    const preview = `/api/imaging/stack/preview.jpg?n=${stacked}`;
    Object.assign(stack, { stacked, exposure_s: 15 * stacked, preview });
    stack["options"] = { ...(stack["options"] as Body), ...options };
    Object.assign(n.imaging["run"] as Body, { subs: { stacked, dropped: {} } });
    (n.imaging["run"] as Body)["settings"] = { subs: null, duration_s: 7200, keep_subs: true };
  });

/** A list has gone on from there to M45: still on its way, or with its first photos. */
const onToM45 = (state: "slewing" | "stacking") => {
  const n = m42("runStacking", 3);
  const [id, stack] = ["2026-01-16T03-00-00Z-M45", "2026-01-16T03-01-00Z-M45"];
  Object.assign(n.imaging["run"] as Body, { id, by: "plan", state, folder: `runs/${stack}` });
  Object.assign((n.imaging["run"] as Body)["target"] as Body, { id: "M45", name: "M45" });
  Object.assign(n.imaging["stack"] as Body, { id: stack });
  Object.assign(n.session["target"] as Body, { id: "M45", messier: "M45", common_names: ["Pleiades"] });
  if (state === "slewing") {
    delete (n.imaging["run"] as Body)["folder"];
    n.imaging["stack"] = m42("runEnded", 100).imaging["stack"] as Body;
    n.session["mount"] = { ...(n.session["mount"] as Body), moving: true };
  }
  return n;
};
/** What is on a night's list, one after the other, and that it is at the last of it. */
const list = (names: string[], more: (i: number) => Body = () => ({})): Body => ({
  ...{ state: "running", by: "page", rest_at_end: true, disk: {}, message: "", alerts: [] },
  items: names.map((name, i) => ({
    ...{ target: name, name, keep_subs: true, duration_s: 1200, expected_s: 1200, stacked_s: 0, stacked_subs: 0 },
    ...{ runs: 0, failures: 0, done: false, short: false },
    ...more(i),
  })),
  current: { item: names.length - 1, target: names.at(-1), run: "r" },
  expected: names.map((_, i) => ({ item: i, start: T + 1440 * i, end: T + 1440 * (i + 1), until: "share" })),
});

/** What a picture is made of: a nebula on its left, and beside that a sky with a blue glow. */
const [COLOUR, SKY] = [
  [120, 90, 100],
  [30, 34, 60],
];
/**
 * How much of its width that nebula takes, how often somebody has looked into a picture, drawn one and made a small copy,
 * and what a slow link holds.
 */
const made = { part: 1 / 2, read: 0, drawn: 0, small: 0, held: null as HTMLImageElement[] | null };
const spots = new Map<HTMLCanvasElement, { w: number; h: number; data: Uint8ClampedArray }>();
const saved: { url: string; name: string; type: string; colour: number[] }[] = [];
const blobs = new Map<string, Blob & { colour?: number[] }>();

/** As much of a canvas as the page asks of it. */
beforeEach(() => {
  spots.clear();
  blobs.clear();
  saved.length = 0;
  Object.assign(made, { part: 1 / 2, read: 0, drawn: 0, small: 0, held: null });
  const raw = (w: number, h: number) => {
    const data = new Uint8ClampedArray(4 * w * h).fill(255);
    for (let i = 0; i < w * h; i += 1) data.set(i % w < w * made.part ? COLOUR! : SKY!, 4 * i);
    return data;
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    // The page draws its sky on one as well, and does without where there is none.
    if (this.className !== "") return null;
    const put = (data: Uint8ClampedArray) => void spots.set(this, { w: this.width, h: this.height, data });
    return {
      // A small copy of a canvas has its colour, and that is all there is to know of it here.
      drawImage: (from: HTMLElement) => {
        const had = spots.get(from as HTMLCanvasElement);
        const data = raw(this.width, this.height);
        if (had != null) for (let i = 0; i < data.length; i += 4) data.set(had.data.subarray(0, 3), i);
        put(data);
      },
      getImageData: () => {
        made.read += 1;
        return { ...spots.get(this)!, width: this.width, height: this.height };
      },
      createImageData: (width: number, height: number) => ({
        width,
        height,
        data: new Uint8ClampedArray(4 * width * height),
      }),
      putImageData: ({ data }: ImageData) => {
        made.drawn += 1;
        put(data);
      },
    } as never;
  } as never);
  const first = (canvas: HTMLCanvasElement) => [...spots.get(canvas)!.data.subarray(0, 3)];
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(function (this: HTMLCanvasElement) {
    made.small += 1;
    return `data:image/jpeg,${first(this).join("-")}`;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, then, type) {
    then(Object.assign(new Blob(["seen"], { type }), { colour: first(this) }));
  });
  let last = 0;
  URL.createObjectURL = (what) => {
    blobs.set(`blob:${(last += 1)}`, what as Blob);
    return `blob:${last}`;
  };
  URL.revokeObjectURL = (url) => void blobs.delete(url);
  // What the browser would put among the downloads.
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    const { type, colour } = blobs.get(this.href)!;
    saved.push({ url: this.href, name: this.download, type, colour: colour! });
  });
  vi.stubGlobal("Image", function () {
    const img = document.createElement("img");
    Object.defineProperties(img, { naturalWidth: { value: W }, naturalHeight: { value: H } });
    queueMicrotask(() => {
      if (made.held != null && img.src.includes("preview.jpg")) made.held.push(img);
      else img.dispatchEvent(new Event("load"));
    });
    return img;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** The whole page, on a console that draws the picture above. */
async function open(first: Recorded, place = "") {
  const at = serve(first);
  const plain = fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) =>
    String(input).includes("preview.jpg")
      ? new Response(new Uint8Array(4), { headers: { "content-type": "image/jpeg" } })
      : plain(input, init),
  );
  localStorage.setItem("finder.begun", String(first.session.time));
  history.replaceState(null, "", `/${place}`);
  vi.resetModules();
  const [{ Scope }, { refresh }] = await Promise.all([import("../Scope"), import("../console")]);
  await act(async () => void render(<Scope />));
  const next = (now: Recorded) =>
    act(async () => {
      at.now = now;
      refresh();
    });
  return { at, next };
}
/** The same phone, later: the page is opened anew. */
const again = async (first: Recorded) => {
  cleanup();
  return open(first);
};

const photo = () => screen.getByRole("dialog", { name: "The photo up close" });
/** The colour that is seen there: the nebula's, in the picture that came or in what was made of it. */
const seen = (where: Element) => {
  const canvas = where.querySelector<HTMLCanvasElement>(".photo canvas");
  return canvas != null ? [...spots.get(canvas)!.data.subarray(0, 3)] : where.querySelector(".photo img") && COLOUR;
};
const close = () => seen(photo());
const window_ = () => seen(document.querySelector(".window .layer:not([data-gone])")!);
const wide = () => photo().querySelector<HTMLCanvasElement>(".photo canvas")?.width;
const press_ = (name: string) => within(photo()).getByRole("button", { name });
const line = (name: string) => within(photo()).queryByRole<HTMLInputElement>("slider", { name });
const slide = (name: string, to: number) =>
  act(async () => void fireEvent.input(line(name)!, { target: { value: to } }));
const print = () => (JSON.parse(localStorage.getItem("finder.album") ?? "{}") as Record<string, Body>)["M42"];
/** Its small copy, by the colour that it has. */
const copy = (colour: unknown) => `data:image/jpeg,${(colour as number[]).join("-")}`;
/** Another way than it came. */
const changed = async (what: () => unknown) => waitFor(() => expect(what()).not.toEqual(COLOUR));
/** Cleaned up, and brighter than any target begins: how it is seen in the window from then on. */
async function brighter() {
  await tap("Look closer");
  await tap("Clean up");
  await changed(close);
  const first = close();
  await waitFor(() => expect(window_()).toEqual(first));
  await slide("Brightness", 90);
  await waitFor(() => expect(window_()).not.toEqual(first));
  await tap("Close");
  return window_();
}
/** What this phone has noted down for a target. */
const noted = (target: string) =>
  (JSON.parse(localStorage.getItem("finder.looks") ?? "{}") as { of?: Record<string, Body> }).of?.[target];
/** From here on time goes by only when a test says so. */
function slowly() {
  const those = ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame"] as const;
  vi.useFakeTimers({ toFake: [...those] });
  return (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
}

describe("cleaning up a photograph", () => {
  it("is one press up close, says that it deletes nothing, and is undone by another", async () => {
    await open(m42("runEnded", 100));
    await tap("Look closer");
    expect(photo().textContent).toContain("Changes how it looks. Deletes nothing.");
    expect(press_("Clean up").getAttribute("aria-pressed")).toBe("false");
    expect([line("Brightness"), line("Darker sky"), close()]).toEqual([null, null, COLOUR]);
    await tap("Clean up");
    expect(press_("Clean up").getAttribute("aria-pressed")).toBe("true");
    await changed(close);
    // The two lines take the place of those words.
    expect(photo().textContent).not.toContain("Deletes nothing");
    expect([line("Brightness")!.value, line("Darker sky")!.value]).toEqual(["54", "0"]);
    // Whole and half: the window behind it has the same picture, and looks into it no second time.
    await waitFor(() => expect(window_()).toEqual(close()));
    expect(made.read).toBe(2);
    await tap("Clean up");
    await waitFor(() => expect(close()).toEqual(COLOUR));
    expect(line("Brightness")).toBeNull();
  });

  it("asks nothing of the console, whatever is pressed or set, and whether the photograph is on or over", async () => {
    for (const first of [m42("runStacking", 100), m42("runEnded", 100)]) {
      const { at } = await open(first);
      await tap("Look closer");
      await tap("Clean up");
      await changed(close);
      await slide("Brightness", 90);
      await slide("Darker sky", 10);
      await waitFor(() => expect(localStorage.getItem("finder.looks")).toContain("0.1"));
      await act(async () => void fireEvent.click(within(photo()).getByText("Save picture")));
      await tap("Clean up");
      await tap("Close");
      expect(at.told).toEqual([]);
      cleanup();
      localStorage.clear();
    }
  });

  it("follows a finger quickly on half the picture, and draws all of it once that rests", async () => {
    await open(m42("runEnded", 100));
    await tap("Look closer");
    await tap("Clean up");
    await changed(close);
    await waitFor(() => expect(print()).toBeDefined());
    const [before, copies] = [close(), made.small];
    expect(wide()).toBe(W);
    const pass = slowly();
    const steps: unknown[] = [];
    for (const to of [70, 90]) {
      await slide("Brightness", to);
      await pass(100);
      expect(wide()).toBe(W / 2);
      steps.push(close());
    }
    await slide("Darker sky", 100);
    await pass(100);
    expect(wide()).toBe(W / 2);
    steps.push(close());
    // Each step is seen at once. The page behind it and the note of it wait until it is settled.
    expect(new Set([before, ...steps].map(String)).size).toBe(4);
    expect(window_()).toEqual(before);
    expect(noted("M42")).toEqual({ on: true });
    // Of several that come before one has been drawn, that is only the last.
    const { drawn } = made;
    for (const to of [50, 70, 90]) await slide("Brightness", to);
    await pass(100);
    expect(made.drawn).toBe(drawn + 1);
    await pass(700);
    expect(wide()).toBe(W);
    expect(window_()).toEqual(close());
    expect(noted("M42")).toEqual({ on: true, bright: 0.9, dark: 1 });
    // The small copy waits until somebody is done with it.
    expect(made.small).toBe(copies);
    const last = close();
    await poke(press_("Close"));
    await pass(400);
    expect(made.small).toBe(copies + 1);
    expect(print()).toMatchObject({ url: copy(last), look: { bright: 0.9, dark: 1 } });
  });

  it("begins as dark as that picture can bear, and one line leaves the other as it is", async () => {
    made.part = 1 / 32;
    await open(m42("runEnded", 100));
    await tap("Look closer");
    await tap("Clean up");
    await changed(close);
    const sky = () => [...spots.get(photo().querySelector<HTMLCanvasElement>(".photo canvas")!)!.data.subarray(-4, -1)];
    expect([line("Brightness")!.value, line("Darker sky")!.value]).toEqual(["54", "100"]);
    expect(Math.max(...sky())).toBeLessThan(5);
    await slide("Brightness", 90);
    // How dark that is goes by each picture, for as long as nobody has said it.
    await waitFor(() => expect(noted("M42")).toEqual({ on: true, bright: 0.9 }));
    expect(line("Darker sky")!.value).toBe("100");
    await slide("Darker sky", 30);
    await waitFor(() => expect(noted("M42")).toEqual({ on: true, bright: 0.9, dark: 0.3 }));
    expect([line("Brightness")!.value, line("Darker sky")!.value]).toEqual(["90", "30"]);
    await waitFor(() => expect(Math.min(...sky())).toBeGreaterThan(20));
    await slide("Brightness", 70);
    await waitFor(() => expect(noted("M42")).toEqual({ on: true, bright: 0.7, dark: 0.3 }));
  });

  it("goes off with one press while a line still moves, and stays off", async () => {
    await open(m42("runEnded", 100));
    await tap("Look closer");
    await tap("Clean up");
    await changed(close);
    const pass = slowly();
    await slide("Brightness", 90);
    await poke(press_("Clean up"));
    await pass(1000);
    expect(press_("Clean up").getAttribute("aria-pressed")).toBe("false");
    expect(close()).toEqual(COLOUR);
    // Where it was left is where it is the next time.
    await poke(press_("Clean up"));
    expect(line("Brightness")!.value).toBe("90");
  });

  it("is seen on the photograph's own screen as well, in its small copy, and on each new picture", async () => {
    const { next } = await open(m42("runStacking", 64));
    await waitFor(() => expect(print()).toMatchObject({ photos: 64, url: copy(COLOUR) }));
    await tap("Look closer");
    await tap("Clean up");
    await changed(close);
    const look = close();
    await tap("Close");
    expect(window_()).toEqual(look);
    await waitFor(() => expect(print()).toMatchObject({ photos: 64, url: copy(look) }));
    await next(m42("runStacking", 128));
    await waitFor(() => expect(print()).toMatchObject({ photos: 128, url: copy(look) }));
    expect(window_()).toEqual(look);
    // It is that way already, and nobody makes it again for a second look.
    const before = made.small;
    await tap("Look closer");
    await waitFor(() => expect(close()).toEqual(look));
    await tap("Close");
    await later(400);
    expect(made.small).toBe(before);
    // Undone, the small copy is as it came as well.
    await tap("Look closer");
    await tap("Clean up");
    await tap("Close");
    await waitFor(() => expect(print()!["url"]).toBe(copy(COLOUR)));
  });

  it("goes for its small copy where that is of another photograph as well, and leaves it the better one", async () => {
    localStorage.setItem("finder.looks", JSON.stringify({ on: false, of: { M45: { on: true } } }));
    const { next } = await open(m42("runEnded", 30));
    await waitFor(() => expect(print()).toMatchObject({ photos: 30, light: 450, url: copy(COLOUR) }));
    const { url, ...best } = print()!;
    // It has more light in it, and too few photos to be kept as yet.
    const other = m42("runStacking", 10);
    const [id, stack] = ["2026-01-16T09-00-00Z-M42", "2026-01-16T09-00-30Z-M42"];
    Object.assign(other.imaging["run"] as Body, { id, folder: `runs/${stack}` });
    Object.assign(other.imaging["stack"] as Body, { id: stack, exposure_s: 1000 });
    await next(other);
    const { small } = made;
    const pass = slowly();
    await poke(button("Look closer")!);
    await poke(button("Clean up")!);
    await pass(1000);
    // While it is up close it has the phone to itself.
    expect(made.small).toBe(small);
    // Closed at once, before a line that moves has come to rest.
    await slide("Brightness", 90);
    await poke(button("Close")!);
    await pass(1000);
    expect(print()).toMatchObject({ ...best, look: { bright: 0.9 } });
    expect(print()!["url"]).not.toBe(url);
  });

  it("is saved as it is seen, and as it came where nothing was done to it", async () => {
    await open(m42("runEnded", 100));
    await tap("Look closer");
    const save = () => within(photo()).getByRole<HTMLAnchorElement>("link", { name: "Save picture" });
    expect(fireEvent.click(save())).toBe(true);
    expect(save().getAttribute("href")).toMatch(/preview\.jpg/);
    expect(saved).toEqual([]);
    await tap("Clean up");
    await changed(close);
    const before = close();
    const pass = slowly();
    await slide("Brightness", 90);
    // At once, before it has been drawn finely.
    expect(fireEvent.click(save())).toBe(false);
    const file = { url: expect.any(String), name: "Orion-Nebula-M42.jpg", type: "image/jpeg", colour: close() };
    expect(saved).toEqual([file]);
    expect(wide()).toBe(W);
    expect(close()).not.toEqual(before);
    // The browser takes a moment to have it, and after that nobody holds on to it.
    await pass(30_000);
    expect(blobs.has(saved[0]!.url)).toBe(true);
    await pass(30_000);
    expect(blobs.has(saved[0]!.url)).toBe(false);
  });

  it("is not saved as it came while only its small copy is there, which looks another way", async () => {
    await open(m42("runEnded", 100));
    const look = await brighter();
    await waitFor(() => expect(print()!["url"]).toBe(copy(look)));
    made.held = [];
    await again(m42("runEnded", 100));
    made.held = [];
    await tap("Look closer");
    const save = () => within(photo()).getByText("Save picture");
    expect(photo().querySelector(".photo img")!.getAttribute("src")).toBe(copy(look));
    expect(save().hasAttribute("href")).toBe(false);
    fireEvent.click(save());
    expect(saved).toEqual([]);
    await act(async () => made.held!.splice(0).forEach((img) => img.dispatchEvent(new Event("load"))));
    await waitFor(() => expect(close()).toEqual(look));
    fireEvent.click(save());
    expect(saved).toMatchObject([{ name: "Orion-Nebula-M42.jpg", colour: look }]);
  });

  it("is kept by target, and a new one begins as the last one was left", async () => {
    await open(m42("runEnded", 100));
    await tap("Look closer");
    await tap("Clean up");
    await slide("Brightness", 20);
    // Closed before it has come to rest.
    await tap("Close");
    await again(m42("runEnded", 100));
    await changed(window_);
    await tap("Look closer");
    expect(line("Brightness")!.value).toBe("20");
    await tap("Clean up");
    await tap("Clean up");
    expect(line("Brightness")!.value).toBe("20");
    const m31 = m42("runEnded", 100);
    Object.assign((m31.imaging["run"] as Body)["target"] as Body, { id: "NGC 224", name: "M31" });
    Object.assign(m31.session["target"] as Body, { id: "NGC 224", messier: "M31", common_names: ["Andromeda Galaxy"] });
    await again(m31);
    await changed(window_);
    await tap("Look closer");
    expect(line("Brightness")!.value).toBe("54");
    await slide("Brightness", 80);
    await tap("Close");
    await again(m42("runEnded", 100));
    await changed(window_);
    await tap("Look closer");
    expect(line("Brightness")!.value).toBe("20");
  });

  it("stays as a target began, whatever is pressed for another one after that", async () => {
    const { next } = await open(m42("runEnded", 100));
    await tap("Look closer");
    await tap("Clean up");
    await changed(close);
    await tap("Close");
    const { run } = print() as { run: string };
    await next(onToM45("stacking"));
    await changed(window_);
    const { lookCloser } = await import("../parts/Closer");
    await act(async () => lookCloser("M42", run));
    await changed(close);
    await tap("Clean up");
    await waitFor(() => expect(close()).toEqual(COLOUR));
    await tap("Close");
    await later(150);
    expect(window_()).not.toEqual(COLOUR);
    expect([noted("M42"), noted("M45")]).toEqual([{ on: false }, { on: true }]);
  });

  it("is there from a new target's first moment on, before that is noted down", async () => {
    localStorage.setItem("finder.looks", JSON.stringify({ on: true, of: { M42: { on: true, bright: 0.9 } } }));
    vi.resetModules();
    const { lookOf } = await import("../parts/looks");
    expect(lookOf("M42")).toEqual({ bright: 0.9 });
    // With its own light, and not that of the other one.
    expect(lookOf("M45")!.bright).toBeLessThan(0.6);
    expect(noted("M45")).toBeUndefined();
  });

  it("begins for a target also while another page is up", async () => {
    localStorage.setItem("finder.looks", JSON.stringify({ on: true, of: {} }));
    await open(m42("runStacking", 64), "#choose");
    await waitFor(() => expect(print()).toMatchObject({ photos: 64 }));
    expect(document.querySelector(".window .photo canvas")).toBeNull();
    expect(noted("M42")).toEqual({ on: true });
    expect(print()!["url"]).not.toBe(copy(COLOUR));
  });

  it("leaves what the page has noted down in another tab meanwhile", async () => {
    vi.resetModules();
    const { set, turn } = await import("../parts/looks");
    set("M42", { bright: 0.2 });
    const other = { on: true, bright: 0.3 };
    localStorage.setItem("finder.looks", JSON.stringify({ on: true, of: { M42: noted("M42"), M45: other } }));
    turn("M42", false);
    expect([noted("M42"), noted("M45")]).toEqual([{ on: false, bright: 0.2 }, other]);
  });

  it("is one look for a target, whatever a panel or a framed photo of it is called", async () => {
    const { lookOf, set, turn } = await import("../parts/looks");
    set("M42 9.5' E", { bright: 0.2 });
    for (const name of ["M42", "M42 9.5' W", "M42 6.2' W 2.1' N"]) expect(lookOf(name)).toEqual({ bright: 0.2 });
    turn("M42 9.5' W", false);
    expect(lookOf("M42")).toBeNull();
  });

  describe("on a list with a mosaic", () => {
    const names = ["M42", "M42 19' W", "M45"];
    const mosaic = { columns: 3, rows: 1, step_arcmin: 19 };
    const request = { target: "M42", duration_s: 1200, keep_subs: true, mosaic };
    const plan = (item: number) => ({
      ...list(names, (i) => (i < 2 ? { panel: { mosaic: 0, number: i + 2 } } : {})),
      mosaics: [{ name: "M42", ...mosaic, covers_arcmin: [76, 38], panels: [0, 1], request }],
      current: { item, target: names[item], run: `r${item}` },
    });
    /** One of them is photographed, or the telescope is still on its way there and the console has the last one's picture. */
    const on = (item: number, photos: number, before?: Recorded) => {
      const n = m42("runStacking", photos);
      const [run, target] = [n.imaging["run"] as Body, { id: names[item], name: names[item] }];
      const stack = `2026-01-16T0${item}-00-00Z-${names[item]!.replaceAll(/[^A-Za-z0-9]/g, "-")}`;
      Object.assign(run, { id: `r${item}`, by: "plan", folder: `runs/${stack}` });
      Object.assign(run["target"] as Body, target);
      Object.assign(n.imaging["stack"] as Body, { id: stack });
      Object.assign(n.session["target"] as Body, { ...target, messier: null, common_names: [] });
      if (before != null) {
        delete run["folder"];
        Object.assign(run, { state: "slewing" });
        n.imaging["stack"] = { ...(before.imaging["stack"] as Body), state: "ended" };
        n.session["mount"] = { ...(n.session["mount"] as Body), moving: true };
      }
      return n;
    };
    const corner = () => seen(screen.getByRole("button", { name: "Show the picture" }));

    it("goes for all of the mosaic, and for the panel that is just finished", async () => {
      const { at, next } = await open(on(0, 100));
      at.answer["/api/imaging/plan"] = () => plan(0);
      await next(on(0, 100));
      await waitFor(() => expect(button("Show all panels")).toBeTruthy());
      const look = await brighter();
      await tap("Show all panels");
      await waitFor(() => expect(corner()).toEqual(look));
      await tap("Show the picture");
      at.answer["/api/imaging/plan"] = () => plan(1);
      await next(on(1, 3, on(0, 100)));
      await waitFor(() => expect(screen.getByRole("img", { name: "M42, panel 1 of 2, just finished" })).toBeTruthy());
      await later(150);
      expect(window_()).toEqual(look);
      await tap("Look closer");
      await waitFor(() => expect(close()).toEqual(look));
      await tap("Close");
      await next(on(1, 40));
      await waitFor(() => expect(screen.getByRole("img", { name: /so far/ })).toBeTruthy());
      await waitFor(() => expect(window_()).toEqual(look));
      expect(Object.keys((JSON.parse(localStorage.getItem("finder.looks")!) as { of: Body }).of)).toEqual(["M42"]);
    });

    it("goes by whose picture there is in the corner of its panels", async () => {
      const { at, next } = await open(on(0, 100));
      at.answer["/api/imaging/plan"] = () => plan(0);
      await next(on(0, 100));
      const look = await brighter();
      at.answer["/api/imaging/plan"] = () => plan(2);
      const { setUi } = await import("../ui");
      await act(async () => setUi({ panels: { of: "M42", run: "r2" } }));
      // The next target has none yet.
      await next(on(2, 3, on(0, 100)));
      await waitFor(() => expect(headline()).toBe("Moving to M45"));
      await later(150);
      expect(corner()).toEqual(look);
      await next(on(2, 100));
      await waitFor(() => expect([COLOUR, look]).not.toContainEqual(corner()));
      const own = corner();
      await tap("Show the picture");
      await waitFor(() => expect(screen.getByRole("img", { name: /^M45 so far/ })).toBeTruthy());
      await waitFor(() => expect(window_()).toEqual(own));
    });
  });

  it("stays on the one that a list has just finished, while that goes on to the next", async () => {
    const { at, next } = await open(m42("runEnded", 100));
    const look = await brighter();
    at.answer["/api/imaging/plan"] = () => list(["M42", "M45"]);
    await next(onToM45("slewing"));
    await waitFor(() => expect(screen.getByRole("img", { name: "M42, just finished" })).toBeTruthy());
    // Another look would take a moment to be drawn.
    await later(150);
    expect(window_()).toEqual(look);
  });

  it("knows how bright the console had drawn it, also where only the phone still has it", async () => {
    await open(m42("runEnded", 100));
    await tap("Look closer");
    await tap("Clean up");
    await changed(close);
    const usual = close()!;
    localStorage.clear();
    const { next } = await again(m42("runEnded", 100, { stretch: 90 }));
    await tap("Look closer");
    await tap("Clean up");
    await changed(close);
    const strong = close()!;
    // The same bytes mean less light then.
    expect(strong[2]).toBeLessThan(usual[2]!);
    await tap("Close");
    await waitFor(() => expect(print()!["url"]).toBe(copy(strong)));
    const { run } = JSON.parse(JSON.stringify(print())) as { run: string };
    await next(onToM45("stacking"));
    const [{ lookCloser }, { getShots }] = await Promise.all([import("../parts/Closer"), import("../parts/shots")]);
    await waitFor(() => expect(getShots()).toContain(run));
    await act(async () => lookCloser("M42", run));
    await waitFor(() => expect(photo().querySelector(".photo canvas")).not.toBeNull());
    expect(close()).toEqual(strong);
  });

  it("goes by the first word on that: a new strength is named a moment before there is a picture for it", async () => {
    const { drawnWith, redrawable } = await import("../look/redraw");
    for (const [url, s] of [
      ["/a", 10],
      ["/a", 90],
      ["/b", 10],
      ["/c", 90],
    ] as const)
      drawnWith(url, s);
    const [a, b, c] = ["/a", "/b", "/c"].map((src) => {
      const it = redrawable(Object.assign(new Image(), { src }))!;
      it.draw({ bright: 0.5 });
      return [...spots.get(it.shown() as HTMLCanvasElement)!.data.subarray(0, 3)];
    });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("keeps two pictures at most ready to be drawn, as each of them takes much room", async () => {
    const { drawnWith, redrawable } = await import("../look/redraw");
    for (const [src, read] of [
      ["/k", 2],
      ["/l", 4],
      ["/k", 4],
      ["/m", 6],
      ["/k", 8],
    ] as const) {
      drawnWith(src, 10);
      redrawable(Object.assign(new Image(), { src }))!.draw({ bright: 0.5 });
      // Whole and half.
      expect(made.read).toBe(read);
    }
  });

  it("is not offered for a small copy, which is all there is of some", async () => {
    localStorage.setItem(
      "finder.album",
      JSON.stringify({ M42: { url: "data:,M42", w: 720, h: 478, at: T - 86_400, photos: 90, run: "2026-01-15" } }),
    );
    localStorage.setItem("finder.looks", JSON.stringify({ on: true, of: {} }));
    history.replaceState(null, "", "/#choose");
    await open(night("focused"));
    const { lookCloser } = await import("../parts/Closer");
    await act(async () => lookCloser("M42", "2026-01-15"));
    expect(photo().textContent).toContain("Only this small copy is left.");
    expect(within(photo()).queryByRole("button", { name: "Clean up" })).toBeNull();
    // It looks already the way it was left.
    expect(close()).toEqual(COLOUR);
  });

  it("is no finger on the picture: a line moves, and the photo stays", async () => {
    await open(m42("runEnded", 100));
    await tap("Look closer");
    await tap("Clean up");
    const plane = () => photo().querySelector<HTMLElement>(".photo")!.style.transform;
    // Closer in it can go every way.
    const whole = plane();
    fireEvent.doubleClick(photo(), { clientX: 200, clientY: 200 });
    await waitFor(() => expect(plane()).not.toBe(whole));
    const before = plane();
    const on = line("Brightness")!;
    fireEvent.pointerDown(on, { pointerId: 1, isPrimary: true, clientX: 300, clientY: 500, buttons: 1 });
    fireEvent.pointerMove(on, { pointerId: 1, isPrimary: true, clientX: 200, clientY: 400, buttons: 1 });
    fireEvent.pointerUp(on, { pointerId: 1, isPrimary: true, clientX: 200, clientY: 400 });
    fireEvent.doubleClick(on, { clientX: 200, clientY: 400 });
    expect(plane()).toBe(before);
  });
});
